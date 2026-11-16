import { events } from '../core/events.js';
import { MissionManager } from '../missions/MissionManager.js';
import { createLetterUi } from '../ui/letter.js';
import { createProgressUi } from '../ui/progress.js';
import { DECOR } from '../world/models.js';
import { totalStars } from '../core/save.js';
import { speak, stopSpeaking } from '../ui/voice.js';
import { getThumb } from '../ui/thumbs.js';
import { createTutorial } from '../ui/tutorial.js';
import { loadCustom, mergeMissions } from '../core/custom.js';
import missionsData from '../data/missions.json';

/** 🌱 Mundo Vivo: cartas de personajes, vuelos, pistas y países que florecen. */
export function createMainMode(game) {
  const { hud } = game;
  const letter = createLetterUi();
  const progress = createProgressUi();
  let missions = null;
  let active = false;
  let offFlight = null;
  let resultTimer = null;

  const tutorial = createTutorial(game);
  const letterEl = document.getElementById('letter');
  const cardEl = document.getElementById('country-card');

  const say = (text) => game.voiceOn && speak(text);

  /**
   * En el móvil la carta ocupa la parte de arriba y la tarjeta del país la de abajo:
   * centramos el planeta en el hueco que queda entre las dos.
   */
  function fitView() {
    if (!active) return;
    if (window.innerWidth > 600) return game.setViewShift(0, 0);
    const top = letterEl.classList.contains('visible') ? letterEl.getBoundingClientRect().bottom : 0;
    const bottom = cardEl.classList.contains('visible') ? cardEl.offsetHeight + 28 : 0;
    game.setViewShift(0, (top - bottom) / 2);
  }
  const fitSoon = () => setTimeout(fitView, 60);

  function nextMission() {
    if (!active) return;
    game.globe.setHinted([]);
    const mission = missions.next(game.plane.location);
    if (!mission) {
      letter.showAllDone();
      fitSoon();
      return;
    }
    letter.showMission(mission, missions.character(), missions.stars);
    fitSoon();
    say(`${missions.character().name} dice: ${mission.text}`);
  }

  function revealHint() {
    const hint = missions.revealHint(game.plane.location);
    if (!hint) return;
    letter.addHint(hint, missions.stars, missions.hasMoreHints);
    fitSoon();
    say(hint.text);
    if (hint.highlight) {
      const targets = missions.targets();
      game.globe.setHinted(targets);
      if (targets.length === 1) game.focusCountry(targets[0]);
    }
  }

  function select(country) {
    game.globe.setSelected(country);
    if (country) {
      hud.showCountry(country, { here: country === game.plane.location });
      game.focusCountry(country);
      events.emit('country:select', country);
      say(country.name);
    } else {
      hud.hideCountry();
    }
    fitSoon();
  }

  function bloomCountry(country, mission) {
    const { save } = game;
    const level = Math.min(2, (save.alive[country.iso] ?? 0) + 1);
    const grew = level !== save.alive[country.iso];
    save.alive[country.iso] = level;
    if (grew) game.bloom.revive(country, { level });
    const key = mission.postcard;
    if (DECOR[key] && !save.decor.some((d) => d.key === key)) {
      save.decor.push({ key, iso: country.iso });
      game.bloom.addDecor(country, key);
    }
    hud.toast(`🌱 ¡${country.name} cobra vida!`, 2000);
    progress.update(game.globe.countries, save.alive);
  }

  function onLanded(country) {
    game.controls.enabled = true;
    if (game.globe.selected === country) hud.showCountry(country, { here: true });
    game.save.location = country.iso;
    const res = missions.validate(country);

    if (!res) {
      hud.toast(`¡Bienvenido a ${country.name}! 🎉`);
    } else if (res.success) {
      game.globe.setHinted([]);
      game.globe.setSelected(null); // sin el amarillo de selección, para ver el color del bioma
      letter.hide();
      hud.hideCountry();
      fitSoon();
      letter.setScore(totalStars(game.save), true);
      bloomCountry(country, res.mission);
      game.updateAlbumBadge();
      say('¡Lo conseguiste!');
      // Dejamos ver cómo florece el país antes de la pantalla de resultado.
      resultTimer = setTimeout(() => {
        letter
          .showResult({
            mission: res.mission,
            character: missions.character(res.mission),
            stars: res.stars,
            country,
            postcard: getThumb(res.mission.postcard),
          })
          .then(() => {
            select(null);
            game.checkAchievements();
            nextMission();
          });
      }, 2200);
    } else {
      hud.toast(`¡Uy! Esto es ${country.name} 🤔`);
      revealHint();
    }
    game.saveNow();
  }

  // Botones de la interfaz de Mundo Vivo (se enlazan una sola vez).
  hud.onCloseCountry(() => active && select(null));
  hud.onFly(() => active && game.globe.selected && game.flyTo(game.globe.selected, game.kind.flightSpeed));
  letter.onHint(() => active && revealHint());
  letter.onSpeak(() => missions?.current && speak(missions.current.text));
  letter.onToggle(fitSoon);

  return {
    id: 'mundo',
    start() {
      active = true;
      // Las cartas del modo profesor se suman a las del juego (o las sustituyen).
      const data = { ...missionsData, missions: mergeMissions(missionsData.missions, loadCustom()) };
      missions = new MissionManager({ data, globe: game.globe, save: game.save, profile: game.kind });
      letter.setScore(totalStars(game.save));
      progress.update(game.globe.countries, game.save.alive);
      offFlight = events.on('flight:end', onLanded);
      setTimeout(nextMission, 700);
      if (!game.save.tutorialDone) tutorial.start();
    },
    stop() {
      active = false;
      tutorial.stop();
      offFlight?.();
      clearTimeout(resultTimer);
      letter.hide();
      letter.hideResult();
      progress.close();
      hud.hideCountry();
      stopSpeaking();
    },
    onPick(hit) {
      select(hit?.country ?? null);
    },
    onHome() {
      select(null);
    },
    onResize: () => fitView(),
    update: () => tutorial.update(),
    /** Vuelve a enseñar el tutorial (desde el menú). */
    replayTutorial: () => tutorial.start(),
    /** Resumen para la tarjeta del menú. */
    summary(save) {
      const done = Object.keys(save.completed).length;
      const alive = Object.keys(save.alive).length;
      return done ? `${done} cartas · ${alive} países vivos` : '¡Empieza la aventura!';
    },
  };
}
