import { PROFILE_KINDS, AVATARS } from '../core/profiles.js';
import { settings, setSetting } from '../core/settings.js';
import { canInstall, promptInstall, onInstallChange } from '../core/pwa.js';

const GAMES = [
  { id: 'mundo', icon: '🌱', name: 'Mundo Vivo', desc: 'Cartas de personajes, vuelos y un planeta que cobra vida.' },
  { id: 'quiz', icon: '❓', name: 'Quiz', desc: 'Rondas rápidas de países, capitales y banderas.' },
  { id: 'study', icon: '🎓', name: 'Modo Estudio', desc: 'Aprende de verdad con repetición espaciada y estadísticas.' },
  { id: 'diario', icon: '📅', name: 'Desafío diario', desc: '7 preguntas nuevas cada día. ¡Mantén tu racha!' },
  { id: 'familia', icon: '🎉', name: 'En familia', desc: 'De 2 a 4 jugadores por turnos en el mismo dispositivo.' },
  { id: 'rescate', icon: '🐾', name: 'Rescate de Animales', desc: 'Lleva volando a cada animal al lugar donde vive.' },
  { id: 'mensajero', icon: '📦', name: 'Mensajero del Mundo', desc: 'Entregas contrarreloj y mejoras para tu avión.' },
  { id: 'detective', icon: '🔍', name: 'Detective Geográfico', desc: 'Sigue las pistas de un mapache muy travieso.' },
];

const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

/** Menú principal (selector de juegos) y pantalla «¿Quién va a jugar?». */
export function createMenu(game) {
  const root = document.createElement('div');
  root.id = 'menu-root';
  document.body.appendChild(root);

  let screen = null; // 'menu' | 'profiles' | 'new'

  function close() {
    screen = null;
    root.innerHTML = '';
    root.className = '';
  }

  function render(html) {
    root.className = 'screen';
    root.innerHTML = `<div class="screen-card">${html}</div>`;
  }

  function showMenu() {
    if (!game.profile) return showProfiles({ firstTime: true });
    screen = 'menu';
    if (!game.mode) game.controls.autoRotate = true;
    const p = game.profile;
    const kind = PROFILE_KINDS[p.kind];
    const save = game.save;
    render(`
      <header class="menu-head">
        <div class="menu-logo">🌍</div>
        <div class="menu-title">
          <h1>Mundo Vivo</h1>
          <p>Juegos de geografía para toda la familia</p>
        </div>
        ${game.mode ? '<button class="close-btn" data-act="close" aria-label="Volver al juego">✕</button>' : ''}
      </header>
      <button class="profile-chip" data-act="profiles">
        <span class="chip-avatar">${p.avatar}</span>
        <span class="chip-text"><b>${esc(p.name)}</b><small>${kind.emoji} ${kind.label} · ${kind.ages}</small></span>
        <span class="chip-change">Cambiar</span>
      </button>
      <div class="games-grid">
        ${GAMES.map((g) => {
          const mode = game.modes[g.id];
          const summary = g.soon ? 'Próximamente' : (mode?.summary?.(save) ?? '');
          const rec = kind.startMode === g.id ? '<span class="badge">Recomendado</span>' : '';
          const current = game.mode?.id === g.id ? '<span class="badge badge-play">Jugando</span>' : '';
          return `<button class="game-card${g.soon ? ' soon' : ''}" data-game="${g.id}" ${g.soon ? 'disabled' : ''}>
            <span class="game-icon">${g.icon}</span>
            <span class="game-name">${g.name}${rec}${current}</span>
            <span class="game-desc">${g.desc}</span>
            <span class="game-meta">${esc(summary)}</span>
          </button>`;
        }).join('')}
      </div>
      <div class="settings-row" role="group" aria-label="Ajustes">
        ${[
          ['sfx', '🔔 Efectos', settings.sfx],
          ['music', '🎵 Música', settings.music],
          ['voice', '🗣️ Leer en voz alta', game.voiceOn],
          ['bigText', '🔠 Texto grande', settings.bigText],
        ].map(([k, label, on]) => `<button class="chip${on ? ' on' : ''}" data-set="${k}" aria-pressed="${on}">${label}</button>`).join('')}
      </div>
      <footer class="menu-foot">
        <button class="small-btn" data-act="album">📮 Mi álbum</button>
        <button class="small-btn" data-act="tutorial">🦜 Ver el tutorial</button>
        <button class="small-btn" data-act="teacher">🧑‍🏫 Modo profesor</button>
        ${canInstall() ? '<button class="small-btn" data-act="install">📲 Instalar la app</button>' : ''}
        <button class="link-btn" data-act="reset">🗑️ Borrar el progreso de ${esc(p.name)}</button>
      </footer>`);
  }

  function showProfiles({ firstTime = false } = {}) {
    if (firstTime && !game.profiles.list.length) return showNew({ firstTime: true });
    screen = 'profiles';
    render(`
      <header class="menu-head">
        <div class="menu-logo">👋</div>
        <div class="menu-title"><h1>¿Quién va a jugar?</h1><p>Cada jugador tiene su propio mundo y su progreso.</p></div>
        ${game.profile ? '<button class="close-btn" data-act="menu" aria-label="Volver">✕</button>' : ''}
      </header>
      <div class="profile-list">
        ${game.profiles.list.map((p) => {
          const k = PROFILE_KINDS[p.kind];
          return `<div class="profile-row">
            <button class="profile-btn" data-profile="${p.id}">
              <span class="chip-avatar big">${p.avatar}</span>
              <span class="chip-text"><b>${esc(p.name)}</b><small>${k.emoji} ${k.label}</small></span>
            </button>
            <button class="icon-btn" data-delete="${p.id}" aria-label="Eliminar a ${esc(p.name)}" title="Eliminar">🗑️</button>
          </div>`;
        }).join('')}
        <button class="profile-btn add" data-act="new"><span class="chip-avatar big">➕</span><span class="chip-text"><b>Nuevo jugador</b></span></button>
      </div>`);
  }

  function showNew({ firstTime = false } = {}) {
    screen = 'new';
    let kind = 'exploradores';
    let avatar = AVATARS[Math.floor(Math.random() * AVATARS.length)];
    render(`
      <header class="menu-head">
        <div class="menu-logo">${firstTime ? '🌍' : '✨'}</div>
        <div class="menu-title">
          <h1>${firstTime ? '¡Bienvenido a Mundo Vivo!' : 'Nuevo jugador'}</h1>
          <p>Elige quién va a jugar para adaptar el juego.</p>
        </div>
        ${firstTime ? '' : '<button class="close-btn" data-act="profiles" aria-label="Volver">✕</button>'}
      </header>
      <label class="field-label" for="new-name">¿Cómo te llamas?</label>
      <input id="new-name" class="text-input" maxlength="18" placeholder="Tu nombre" autocomplete="off" />
      <div class="field-label">¿Qué tipo de jugador eres?</div>
      <div class="kind-grid">
        ${Object.entries(PROFILE_KINDS).map(([id, k]) => `
          <button class="kind-card${id === kind ? ' selected' : ''}" data-kind="${id}" aria-pressed="${id === kind}">
            <span class="kind-emoji">${k.emoji}</span>
            <span class="kind-label">${k.label}</span>
            <span class="kind-ages">${k.ages}</span>
            <span class="kind-desc">${k.desc}</span>
          </button>`).join('')}
      </div>
      <div class="field-label">Elige tu avatar</div>
      <div class="avatar-grid">
        ${AVATARS.map((a) => `<button class="avatar-btn${a === avatar ? ' selected' : ''}" data-avatar="${a}">${a}</button>`).join('')}
      </div>
      <button class="big-btn" data-act="create">¡A jugar! 🚀</button>`);

    root.querySelectorAll('[data-kind]').forEach((b) =>
      b.addEventListener('click', () => {
        kind = b.dataset.kind;
        root.querySelectorAll('[data-kind]').forEach((x) => {
          x.classList.toggle('selected', x === b);
          x.setAttribute('aria-pressed', String(x === b));
        });
      })
    );
    root.querySelectorAll('[data-avatar]').forEach((b) =>
      b.addEventListener('click', () => {
        avatar = b.dataset.avatar;
        root.querySelectorAll('[data-avatar]').forEach((x) => x.classList.toggle('selected', x === b));
      })
    );
    root.querySelector('[data-act="create"]').addEventListener('click', () => {
      game.newProfile({ name: root.querySelector('#new-name').value, kind, avatar });
      afterProfileChosen();
    });
  }

  function afterProfileChosen() {
    const start = game.kind.startMode;
    if (start) {
      close();
      game.setMode(start);
    } else showMenu();
  }

  root.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t || t.disabled) return;
    const act = t.dataset.act;
    if (t.dataset.game) {
      close();
      if (game.mode?.id !== t.dataset.game) game.setMode(t.dataset.game);
    } else if (t.dataset.profile) {
      game.loadProfile(t.dataset.profile);
      afterProfileChosen();
    } else if (t.dataset.delete) {
      const p = game.profiles.list.find((x) => x.id === t.dataset.delete);
      if (p && confirm(`¿Eliminar a ${p.name} y todo su progreso?`)) {
        game.removeProfile(p.id);
        showProfiles({ firstTime: true });
      }
    } else if (act === 'close') close();
    else if (act === 'menu') showMenu();
    else if (act === 'profiles') showProfiles();
    else if (act === 'new') showNew();
    else if (t.dataset.set) {
      const k = t.dataset.set;
      setSetting(k, k === 'voice' ? !game.voiceOn : !settings[k]);
      showMenu();
    } else if (act === 'tutorial') {
      close();
      if (game.mode?.id !== 'mundo') game.setMode('mundo');
      game.modes.mundo.replayTutorial();
    } else if (act === 'teacher') {
      close();
      game.teacher.show();
    } else if (act === 'install') {
      promptInstall().then(showMenu);
    } else if (act === 'album') {
      close();
      game.album.show();
    }
    else if (act === 'reset') {
      if (confirm(`¿Seguro que quieres borrar todo el progreso de ${game.profile.name}? No se puede deshacer.`)) {
        game.resetProgress();
        showMenu();
      }
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && screen === 'menu' && game.mode) close();
  });

  // Si el navegador ofrece instalar la app mientras el menú está abierto, aparece el botón.
  onInstallChange(() => screen === 'menu' && showMenu());

  return {
    show: showMenu,
    showProfiles,
    close,
    get open() {
      return screen !== null;
    },
  };
}
