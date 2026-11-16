import { evaluateAchievements } from '../core/achievements.js';
import { flagUrl } from '../data/meta.js';
import { continentName } from './hud.js';
import { getThumb } from './thumbs.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
const starsHtml = (n) => [1, 2, 3].map((i) => `<span class="star ${i <= n ? 'on' : 'off'}">⭐</span>`).join('');

/**
 * 📮 Álbum del jugador: postales (una por carta completada), pegatinas (banderas de los países vivos
 * y personajes conocidos) y logros. Es una pantalla independiente del modo de juego.
 */
export function createAlbum(game, missionsData) {
  const root = document.createElement('div');
  root.id = 'album-root';
  document.body.appendChild(root);

  const { missions, characters } = missionsData;
  let tab = 'postcards';
  let detail = null; // misión abierta

  const save = () => game.save;
  const seen = () => (save().albumSeen ??= []);

  /** País donde está la postal: el objetivo o, en misiones de continente, donde aterrizó el jugador. */
  function placeOf(m) {
    const placed = save().decor.find((d) => d.key === m.postcard);
    return game.globe.byIso.get(placed?.iso ?? m.target) ?? null;
  }

  function achievements() {
    return evaluateAchievements(save(), { countries: game.globe.countries, missions, difficulties: game.kind.difficulties });
  }

  // ---------- Pestañas ----------

  function postcardsHtml() {
    const order = [...missions].sort((a, b) => (b.id in save().completed) - (a.id in save().completed));
    return `<div class="pc-grid">${order
      .map((m) => {
        const got = m.id in save().completed;
        if (!got) {
          return `<div class="pc locked" title="Completa esta carta para conseguir la postal">
            <div class="pc-img"><span class="pc-lock">❔</span></div>
            <div class="pc-title">???</div>
          </div>`;
        }
        const img = getThumb(m.postcard);
        const isNew = !seen().includes(m.id);
        return `<button class="pc" data-postcard="${m.id}">
          <div class="pc-img">${img ? `<img src="${img}" alt="" />` : `<span class="pc-lock">${characters[m.character]?.emoji ?? '📮'}</span>`}</div>
          <div class="pc-title">${esc(m.title)}</div>
          ${isNew ? '<span class="pc-new">¡Nueva!</span>' : ''}
        </button>`;
      })
      .join('')}</div>`;
  }

  function detailHtml(m) {
    const country = placeOf(m);
    const ch = characters[m.character] ?? { name: '', emoji: '📮' };
    const img = getThumb(m.postcard);
    const flag = country && flagUrl(country);
    return `
      <button class="link-btn pc-back" data-act="back">← Volver a las postales</button>
      <div class="pc-detail">
        <div class="pc-big">
          ${img ? `<img src="${img}" alt="${esc(m.title)}" />` : ''}
          ${flag ? `<img class="pc-stamp" src="${flag}" alt="Bandera de ${esc(country.name)}" />` : ''}
        </div>
        <div class="pc-info">
          <h2>${esc(m.title)}</h2>
          ${country ? `<p class="pc-place">📍 ${esc(country.name)} · ${continentName(country.continent)}</p>` : ''}
          <div class="pc-stars">${starsHtml(save().completed[m.id] ?? 0)}</div>
          <div class="result-fact-box">
            <span class="result-fact-label">💡 ¿Sabías que…?</span>
            <p>${esc(m.fact)}</p>
          </div>
          <p class="pc-from">${ch.emoji} Con cariño, ${esc(ch.name)}</p>
          ${country ? '<button class="small-btn" data-act="goto">🌍 Verlo en el planeta</button>' : ''}
        </div>
      </div>`;
  }

  function stickersHtml() {
    const alive = game.globe.countries.filter((c) => save().alive[c.iso] && c.iso2).sort((a, b) => a.name.localeCompare(b.name, 'es'));
    const total = game.globe.countries.filter((c) => c.iso2 && c.kind !== 'hidden').length;
    const met = new Set(missions.filter((m) => m.id in save().completed).map((m) => m.character));
    return `
      <h3 class="album-sub">🚩 Banderas <small>${alive.length} de ${total}</small></h3>
      <p class="album-hint">Cada país que cobra vida te regala su bandera.</p>
      <div class="sticker-grid">
        ${alive.map((c, i) => `<figure class="sticker" style="--r:${((i * 37) % 9) - 4}deg">
          <img src="${flagUrl(c)}" alt="" loading="lazy" /><figcaption>${esc(c.name)}</figcaption>
        </figure>`).join('') || '<p class="album-empty">Todavía no tienes banderas. ¡Completa una carta!</p>'}
      </div>
      <h3 class="album-sub">💛 Amigos <small>${met.size} de ${Object.keys(characters).length}</small></h3>
      <p class="album-hint">Los personajes a los que ya has ayudado.</p>
      <div class="sticker-grid">
        ${Object.entries(characters).map(([id, ch], i) => `<figure class="sticker friend${met.has(id) ? '' : ' locked'}" style="--r:${((i * 53) % 9) - 4}deg">
          <span class="friend-emoji">${met.has(id) ? ch.emoji : '❔'}</span><figcaption>${met.has(id) ? esc(ch.name) : '???'}</figcaption>
        </figure>`).join('')}
      </div>`;
  }

  function achievementsHtml(list) {
    return `<ul class="ach-list">${list
      .map((a) => `<li class="ach${a.done ? ' done' : ''}">
        <span class="ach-icon">${a.done ? a.icon : '🔒'}</span>
        <div class="ach-body">
          <b>${a.title}</b><span>${a.desc}</span>
          <div class="prog-bar"><span style="width:${(a.value / (a.goal || 1)) * 100}%"></span></div>
        </div>
        <span class="ach-count">${a.done ? '✔' : `${a.value}/${a.goal}`}</span>
      </li>`)
      .join('')}</ul>`;
  }

  // ---------- Pantalla ----------

  function render() {
    const list = achievements();
    const nPost = missions.filter((m) => m.id in save().completed).length;
    const nAch = list.filter((a) => a.done).length;
    const tabs = [
      ['postcards', `📮 Postales <small>${nPost}/${missions.length}</small>`],
      ['stickers', '🚩 Pegatinas'],
      ['achievements', `🏅 Logros <small>${nAch}/${list.length}</small>`],
    ];
    const body =
      tab === 'postcards' ? (detail ? detailHtml(detail) : postcardsHtml()) : tab === 'stickers' ? stickersHtml() : achievementsHtml(list);
    root.className = 'screen';
    root.innerHTML = `<div class="screen-card album-card">
      <header class="menu-head">
        <div class="menu-logo">📮</div>
        <div class="menu-title"><h1>Álbum de ${esc(game.profile.name)}</h1><p>Tus postales, pegatinas y logros.</p></div>
        <button class="close-btn" data-act="close" aria-label="Cerrar el álbum">✕</button>
      </header>
      <div class="album-tabs" role="tablist">
        ${tabs.map(([id, label]) => `<button role="tab" aria-selected="${id === tab}" class="${id === tab ? 'on' : ''}" data-tab="${id}">${label}</button>`).join('')}
      </div>
      <div class="album-body">${body}</div>
    </div>`;
  }

  function close() {
    root.className = '';
    root.innerHTML = '';
    detail = null;
  }

  root.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.tab) {
      tab = t.dataset.tab;
      detail = null;
      render();
    } else if (t.dataset.postcard) {
      detail = missions.find((m) => m.id === t.dataset.postcard);
      if (!seen().includes(detail.id)) {
        seen().push(detail.id);
        game.saveNow();
      }
      render();
    } else if (t.dataset.act === 'back') {
      detail = null;
      render();
    } else if (t.dataset.act === 'goto') {
      const country = placeOf(detail);
      close();
      if (country && !game.worldHidden) game.focusCountry(country, 1.9);
    } else if (t.dataset.act === 'close') close();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && root.className) close();
  });

  return {
    show(which = 'postcards') {
      if (!game.profile) return;
      tab = which;
      detail = null;
      render();
    },
    close,
    get open() {
      return !!root.className;
    },
    /** Cuántas postales nuevas hay sin mirar (para el globo del botón). */
    newCount: () => missions.filter((m) => m.id in save().completed && !seen().includes(m.id)).length,
  };
}
