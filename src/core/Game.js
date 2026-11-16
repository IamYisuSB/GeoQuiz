import * as THREE from 'three';
import { createRenderer } from './renderer.js';
import { createCamera, applyAspect, fitDistance, updateView } from './camera.js';
import { Globe } from '../globe/Globe.js';
import { Picker } from '../globe/picking.js';
import { latLonToVector3, vector3ToLatLon } from '../globe/geo.js';
import { createClouds } from '../world/sky.js';
import { Bloom } from '../world/Bloom.js';
import { Plane } from '../player/Plane.js';
import { createHud } from '../ui/hud.js';
import { createMenu } from '../ui/menu.js';
import { createAlbum } from '../ui/album.js';
import { evaluateAchievements, unlockNew } from './achievements.js';
import missionsData from '../data/missions.json';
import { events } from './events.js';
import { settings, setSetting, onSettings } from './settings.js';
import { initSound } from '../audio/sound.js';
import { applyMeta } from '../data/meta.js';
import { loadSave, writeSave, clearSave } from './save.js';
import { loadProfiles, saveProfiles, currentProfile, createProfile, deleteProfile, PROFILE_KINDS } from './profiles.js';
import { createMainMode } from '../modes/mainMode.js';
import { createQuizMode } from '../modes/quiz.js';
import { createStudyMode } from '../modes/study.js';
import { createAnimalRescueMode } from '../modes/animalRescue.js';
import { createCourierMode } from '../modes/courier.js';
import { createDetectiveMode } from '../modes/detective.js';
import { createDailyMode } from '../modes/daily.js';
import { createPartyMode } from '../modes/party.js';
import { createTeacher } from '../ui/teacher.js';
import countriesMeta from '../data/countries.json';
import countriesUrl from '../data/countries.geojson?url';

const IDLE_AUTOROTATE_MS = 9000;
const CLICK_MAX_MOVE = 6;
export const START_COUNTRY = 'ESP';
const FOLLOW_DISTANCE = 2.6;
const FOLLOW_MAX_LAT = 70;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

/**
 * Núcleo del juego: planeta, cámaras, avión, entrada, bucle, jugadores y cambio de modo.
 * Cada juego (Mundo Vivo, Quiz, Estudio…) es un modo de src/modes/ con start()/stop().
 */
export class Game {
  constructor(container) {
    this.container = container;
    const { renderer, scene } = createRenderer(container);
    this.renderer = renderer;
    this.scene = scene;
    const { camera, view, controls } = createCamera(renderer.domElement, scene);
    this.camera = camera; // virtual (controles y animaciones)
    this.view = view; // la que se dibuja y se usa para el picking
    this.controls = controls;
    this.clock = new THREE.Clock();
    this.hud = createHud();
    this.fly = null; // animación de cámara "ir a" en curso
    this.mode = null;
    this.modes = {};

    // Resolución adaptativa: empezamos en la del dispositivo (con tope) y bajamos si va justo de potencia.
    const coarse = window.matchMedia?.('(pointer: coarse)').matches;
    const maxRatio = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
    this.perf = { ratio: maxRatio, time: 0, frames: 0, bad: 0, warmup: 4 };
    renderer.setPixelRatio(maxRatio);
  }

  async start() {
    const geojson = await fetch(countriesUrl).then((r) => r.json());
    this.globe = new Globe(geojson);
    applyMeta(this.globe.countries, countriesMeta);
    this.clouds = createClouds();
    this.plane = new Plane(this.globe);
    this.bloom = new Bloom(this.globe);
    this.scene.add(this.globe.group, this.clouds.group, this.plane.group, this.bloom.group);
    this.picker = new Picker(this.view, this.globe.countries);

    this.modes = {
      mundo: createMainMode(this),
      quiz: createQuizMode(this),
      study: createStudyMode(this),
      rescate: createAnimalRescueMode(this),
      mensajero: createCourierMode(this),
      detective: createDetectiveMode(this),
      diario: createDailyMode(this),
      familia: createPartyMode(this),
    };
    // Pase lo que pase en el modo, al aterrizar se devuelven los controles al jugador.
    events.on('flight:end', () => (this.controls.enabled = true));
    this.menu = createMenu(this);
    this.album = createAlbum(this, missionsData);
    this.teacher = createTeacher(this, missionsData);
    document.getElementById('btn-album').addEventListener('click', () => this.album.show());

    this.#bindSettings();
    this.#bindInput();
    window.addEventListener('resize', () => this.#resize());
    this.renderer.setAnimationLoop(() => this.#tick());
    this.hud.hideLoading();

    this.profiles = loadProfiles();
    const p = currentProfile(this.profiles);
    if (p) {
      this.loadProfile(p.id);
      this.openMenu();
    } else {
      this.menu.showProfiles({ firstTime: true });
    }
  }

  // ---------- Jugadores ----------

  /** ¿Leer en voz alta? Lo decide el ajuste del dispositivo o, si no se ha tocado, el perfil. */
  get voiceOn() {
    return settings.voice ?? this.kind.voice;
  }

  get kind() {
    return PROFILE_KINDS[this.profile?.kind] ?? PROFILE_KINDS.exploradores;
  }

  newProfile(data) {
    const id = createProfile(this.profiles, data);
    this.loadProfile(id);
    return id;
  }

  removeProfile(id) {
    deleteProfile(this.profiles, id);
    if (this.profile?.id === id) {
      this.profile = null;
      const next = currentProfile(this.profiles);
      if (next) this.loadProfile(next.id);
    }
  }

  /** Cambia de jugador: carga su partida y reconstruye su Mundo Vivo. */
  loadProfile(id) {
    this.setMode(null);
    this.profiles.current = id;
    saveProfiles(this.profiles);
    this.profile = currentProfile(this.profiles);
    this.save = loadSave(id);

    this.bloom.reset();
    if (!Object.keys(this.save.alive).length && !Object.keys(this.save.completed).length) {
      this.save.alive[START_COUNTRY] = 1; // el país de salida ya está vivo, para enseñar la idea
    }
    for (const [iso, level] of Object.entries(this.save.alive)) {
      const c = this.globe.byIso.get(iso);
      if (c) for (let l = 1; l <= level; l++) this.bloom.revive(c, { level: l, animate: false });
    }
    for (const { key, iso } of this.save.decor) {
      const c = this.globe.byIso.get(iso);
      if (c) this.bloom.addDecor(c, key, { animate: false });
    }

    const home = this.globe.byIso.get(this.save.location) ?? this.globe.byIso.get(START_COUNTRY);
    this.plane.setLocation(home);
    this.camera.position.copy(latLonToVector3(home.center.lat - 12, home.center.lon - 18, fitDistance(this.camera.aspect)));
    this.camera.lookAt(0, 0, 0);

    // Los logros que ya tenía se anotan sin avisar.
    unlockNew(this.save, this.#achievements());
    this.updateAlbumBadge();
  }

  // ---------- Álbum y logros ----------

  #achievements() {
    return evaluateAchievements(this.save, {
      countries: this.globe.countries,
      missions: missionsData.missions,
      difficulties: this.kind.difficulties,
    });
  }

  /** Comprueba si hay logros nuevos, los guarda y avisa con un mensaje. */
  checkAchievements() {
    if (!this.profile) return [];
    const fresh = unlockNew(this.save, this.#achievements());
    if (fresh.length) {
      const more = fresh.length > 1 ? ` (+${fresh.length - 1})` : '';
      this.hud.toast(`🏅 ¡Logro conseguido! ${fresh[0].icon} ${fresh[0].title}${more}`, 3600);
      events.emit('achievement', fresh);
      this.saveNow();
    }
    return fresh;
  }

  /** Globo rojo del botón 📮 con las postales nuevas sin mirar. */
  updateAlbumBadge() {
    const badge = document.getElementById('album-badge');
    const n = this.profile ? this.album.newCount() : 0;
    badge.textContent = n;
    badge.hidden = n === 0;
  }

  resetProgress() {
    clearSave(this.profile.id);
    this.loadProfile(this.profile.id);
  }

  saveNow() {
    if (this.profile) writeSave(this.profile.id, this.save);
  }

  // ---------- Modos ----------

  openMenu() {
    this.menu.show();
  }

  /** Para el modo actual y arranca otro (o ninguno: solo el menú). */
  setMode(id) {
    if (this.mode) this.mode.stop();
    this.mode = id ? this.modes[id] : null;
    document.body.dataset.mode = id ?? 'menu';

    // Estado visual neutro: cada modo pone lo suyo en start().
    this.globe.setPalette(null);
    this.globe.setMarks([]);
    this.globe.setHinted([]);
    this.globe.setSelected(null);
    this.globe.setDecorVisible(true);
    this.plane.group.visible = true;
    this.clouds.group.visible = true;
    this.hud.hideCountry();
    this.hud.hideTooltip();
    this.controls.enabled = true;
    this.controls.autoRotate = !this.mode || this.mode.autoRotate !== false;
    this.setViewShift(0, 0);
    this.setWorldVisible(true);
    delete document.documentElement.dataset.theme;

    this.mode?.start();
  }

  // ---------- Encuadre (lo usan los modos) ----------

  /**
   * Desplaza lo que se ve (px; dx > 0 → a la derecha, dy > 0 → hacia abajo) sin mover la cámara,
   * para centrar el planeta en la zona que dejan libre los paneles. El picking sigue siendo exacto
   * porque usa la misma proyección.
   */
  setViewShift(dx, dy) {
    this.viewShift = { dx, dy };
    this.#applyViewShift();
  }

  /** Centra lo que se ve en el hueco que deja libre un panel pegado a un lado ('top' | 'left' | 'bottom'). */
  fitViewBeside(panel, side) {
    const r = panel.getBoundingClientRect();
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (side === 'top') this.setViewShift(0, Math.max(0, r.bottom) / 2);
    else if (side === 'left') this.setViewShift(Math.max(0, r.right) / 2, 0);
    else if (side === 'bottom') this.setViewShift(0, -Math.max(0, h - r.top) / 2);
    else this.setViewShift(0, 0);
    return { w, h };
  }

  #applyViewShift() {
    const { dx = 0, dy = 0 } = this.viewShift ?? {};
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!dx && !dy) this.view.clearViewOffset();
    else this.view.setViewOffset(w, h, -dx, -dy, w, h);
  }

  /** Oculta el planeta y deja de dibujarlo (p. ej. el Quiz de banderas): ahorra GPU y batería. */
  setWorldVisible(visible) {
    this.worldHidden = !visible;
    this.renderer.domElement.style.visibility = visible ? '' : 'hidden';
  }

  // ---------- Cámara y vuelo (lo usan los modos) ----------

  flyTo(country, speed = 1) {
    if (!this.plane.flyTo(country, speed)) return false;
    this.hud.hideCountry();
    this.fly = null;
    this.controls.autoRotate = false;
    this.controls.enabled = false;
    return true;
  }

  /** Gira la cámara suavemente hasta mirar a (lat, lon). */
  focusOn(lat, lon, distance, duration = 1.1) {
    const from = this.camera.position.clone();
    const d0 = from.length();
    const to = latLonToVector3(THREE.MathUtils.clamp(lat, -65, 72), lon, 1).normalize();
    this.fly = {
      t: 0,
      duration,
      fromDir: from.clone().normalize(),
      q: new THREE.Quaternion().setFromUnitVectors(from.clone().normalize(), to),
      d0,
      d1: distance ?? Math.min(d0, 2.9),
    };
    this.controls.autoRotate = false;
  }

  focusCountry(country, distance) {
    this.focusOn(country.center.lat, country.center.lon, distance);
  }

  home() {
    if (this.plane.flying) return;
    this.mode?.onHome?.();
    this.focusOn(25, 10, fitDistance(this.camera.aspect));
  }

  // ---------- Ajustes y rendimiento ----------

  #bindSettings() {
    initSound(events);
    const mute = document.getElementById('btn-mute');
    const apply = () => {
      mute.textContent = settings.muted ? '🔇' : '🔊';
      mute.setAttribute('aria-pressed', String(settings.muted));
      document.body.classList.toggle('big-text', settings.bigText);
    };
    mute.addEventListener('click', () => setSetting('muted', !settings.muted));
    onSettings(apply);
    apply();
  }

  /**
   * Cada 1,5 s miramos los fotogramas por segundo. Si van por debajo de 40 dos veces seguidas,
   * bajamos la resolución un escalón (mínimo 0,75). No se vuelve a subir, para que no oscile.
   * Los primeros 4 s (carga, compilación de shaders) no cuentan.
   */
  #adaptResolution(dt) {
    const p = this.perf;
    if (document.hidden || p.ratio <= 0.75) return;
    if (p.warmup > 0) {
      p.warmup -= dt;
      return;
    }
    p.time += dt;
    p.frames++;
    if (p.time < 1.5) return;
    const fps = p.frames / p.time;
    p.time = 0;
    p.frames = 0;
    p.bad = fps < 40 ? p.bad + 1 : 0;
    if (p.bad < 2) return; // un tirón puntual no cuenta
    p.bad = 0;
    p.ratio = Math.max(0.75, p.ratio - 0.25);
    this.renderer.setPixelRatio(p.ratio);
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
  }

  // ---------- Entrada ----------

  #bindInput() {
    const el = this.renderer.domElement;
    let down = null;
    let idleTimer = null;

    this.controls.addEventListener('start', () => {
      this.controls.autoRotate = false;
      this.fly = null;
      clearTimeout(idleTimer);
    });
    this.controls.addEventListener('end', () => {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        if (!this.globe.selected && !this.plane.flying && this.mode?.autoRotate !== false) this.controls.autoRotate = true;
      }, IDLE_AUTOROTATE_MS);
    });

    el.addEventListener('pointerdown', (e) => {
      down = { x: e.clientX, y: e.clientY };
    });

    el.addEventListener('pointerup', (e) => {
      if (!down || this.plane.flying) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      down = null;
      if (moved > CLICK_MAX_MOVE) return;
      this.mode?.onPick?.(this.picker.pick(e.clientX, e.clientY, el));
    });

    el.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || e.buttons) return;
      const hit = this.picker.pick(e.clientX, e.clientY, el);
      const country = hit?.country ?? null;
      const interactive = this.mode?.hover !== false;
      this.globe.setHovered(interactive ? country : null);
      el.style.cursor = country && interactive ? 'pointer' : 'grab';
      // En Quiz y Estudio no se enseña el nombre: sería darte la respuesta.
      if (country && interactive && this.mode?.tooltip !== false) this.hud.showTooltip(country.name, e.clientX, e.clientY);
      else this.hud.hideTooltip();
    });

    el.addEventListener('pointerleave', () => {
      this.globe.setHovered(null);
      this.hud.hideTooltip();
    });

    this.hud.onHome(() => this.home());
    document.getElementById('btn-menu').addEventListener('click', () => this.openMenu());
  }

  #resize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    applyAspect([this.camera, this.view], this.controls, w / h);
    this.renderer.setSize(w, h);
    this.#applyViewShift();
    this.mode?.onResize?.();
  }

  // ---------- Cámara ----------

  #updateFocusAnimation(dt) {
    const f = this.fly;
    f.t = Math.min(1, f.t + dt / f.duration);
    const e = easeInOut(f.t);
    const q = new THREE.Quaternion().slerp(f.q, e);
    const dist = THREE.MathUtils.lerp(f.d0, f.d1, e);
    this.camera.position.copy(f.fromDir).applyQuaternion(q).multiplyScalar(dist);
    this.camera.lookAt(0, 0, 0);
    if (f.t >= 1) this.fly = null;
  }

  /** Durante el vuelo la cámara persigue al avión desde arriba, con retardo suave. */
  #followPlane(dt) {
    const target = this.plane.object.position.clone().normalize();
    // Limitamos la latitud para que la cámara no pase justo por encima de un polo (lookAt se vuelve inestable).
    const ll = vector3ToLatLon(target);
    if (Math.abs(ll.lat) > FOLLOW_MAX_LAT) latLonToVector3(Math.sign(ll.lat) * FOLLOW_MAX_LAT, ll.lon, 1, target);
    const dir = this.camera.position.clone().normalize().lerp(target, damp(2.5, dt)).normalize();
    const dist = THREE.MathUtils.lerp(this.camera.position.length(), FOLLOW_DISTANCE, damp(1.5, dt));
    this.camera.position.copy(dir).multiplyScalar(dist);
    this.camera.lookAt(0, 0, 0);
  }

  // ---------- Bucle ----------

  #tick() {
    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    const time = this.clock.elapsedTime;

    if (this.worldHidden) {
      this.mode?.update?.(dt, time);
      return; // sin planeta: no se actualiza ni se dibuja nada en 3D
    }

    if (this.plane.group.visible) this.plane.update(dt);

    if (this.plane.flying) this.#followPlane(dt);
    else {
      if (this.fly) this.#updateFocusAnimation(dt);
      this.controls.updateSpeed();
      this.controls.update(dt);
    }

    this.mode?.update?.(dt, time);
    this.bloom.update(dt, time);
    this.globe.update(dt, time);
    this.clouds.update(dt, this.camera.position.length());
    updateView(this.camera, this.view);
    this.renderer.render(this.scene, this.view);
    this.#adaptResolution(rawDt);
  }
}
