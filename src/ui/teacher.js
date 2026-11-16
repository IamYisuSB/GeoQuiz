import { loadCustom, saveCustom, makeCustomMission, exportCustom, importCustom } from '../core/custom.js';
import { normalize } from '../learn/answers.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
const LEVELS = { 1: 'Fácil (Peques)', 2: 'Normal', 3: 'Difícil' };

/**
 * 🧑‍🏫 Modo profesor: crear, editar, exportar e importar cartas propias para Mundo Vivo.
 */
export function createTeacher(game, missionsData) {
  const root = document.createElement('div');
  root.id = 'teacher-root';
  document.body.appendChild(root);

  const { characters } = missionsData;
  let custom = null;
  let editing = null; // misión que se está editando (o null = nueva)
  let message = '';
  let changed = false;

  const countries = () => game.globe.countries.filter((c) => c.kind !== 'hidden').sort((a, b) => a.name.localeCompare(b.name, 'es'));
  const findCountry = (name) => {
    const n = normalize(name);
    return countries().find((c) => normalize(c.name) === n || c.aliases.some((a) => normalize(a) === n)) ?? null;
  };

  function render() {
    const m = editing ?? {};
    const country = m.target ? game.globe.byIso.get(m.target) : null;
    root.className = 'screen';
    root.innerHTML = `<div class="screen-card teacher-card">
      <header class="menu-head">
        <div class="menu-logo">🧑‍🏫</div>
        <div class="menu-title"><h1>Modo profesor</h1><p>Crea tus propias cartas para Mundo Vivo y compártelas con tu clase.</p></div>
        <button class="close-btn" data-act="close" aria-label="Cerrar">✕</button>
      </header>

      <h3 class="album-sub">${editing ? '✏️ Editar carta' : '➕ Nueva carta'}</h3>
      <form class="teacher-form" autocomplete="off">
        <label class="field-label" for="t-text">Texto de la carta</label>
        <textarea id="t-text" class="text-input" rows="2" maxlength="220" placeholder="Ej.: ¿Sabes en qué país nace el río Ebro?">${esc(m.text)}</textarea>
        <div class="teacher-row">
          <div>
            <label class="field-label" for="t-country">País correcto</label>
            <input id="t-country" class="text-input" list="t-countries" placeholder="Escribe o elige un país" value="${esc(country?.name)}" />
            <datalist id="t-countries">${countries().map((c) => `<option value="${esc(c.name)}"></option>`).join('')}</datalist>
          </div>
          <div>
            <label class="field-label" for="t-character">Quién la envía</label>
            <select id="t-character" class="text-input">
              ${Object.entries(characters).map(([id, ch]) => `<option value="${id}" ${id === m.character ? 'selected' : ''}>${ch.emoji} ${esc(ch.name)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="field-label" for="t-level">Dificultad</label>
            <select id="t-level" class="text-input">
              ${Object.entries(LEVELS).map(([k, v]) => `<option value="${k}" ${+k === (m.difficulty ?? 1) ? 'selected' : ''}>${v}</option>`).join('')}
            </select>
          </div>
        </div>
        <label class="field-label" for="t-hint">Pista (opcional)</label>
        <input id="t-hint" class="text-input" maxlength="160" placeholder="Ej.: Está en el norte de la península ibérica" value="${esc(m.hint)}" />
        <label class="field-label" for="t-fact">Dato curioso al acertar (opcional)</label>
        <input id="t-fact" class="text-input" maxlength="220" placeholder="Ej.: El Ebro es el río más caudaloso de España" value="${esc(m.custom ? m.fact : '')}" />
        <div class="teacher-actions">
          <button type="submit" class="big-btn">${editing ? 'Guardar cambios' : 'Añadir carta'}</button>
          ${editing ? '<button type="button" class="small-btn" data-act="cancel">Cancelar</button>' : ''}
        </div>
        <p class="teacher-msg" aria-live="polite">${esc(message)}</p>
      </form>

      <h3 class="album-sub">📬 Mis cartas <small>${custom.missions.length}</small></h3>
      ${custom.missions.length ? `
        <label class="st-check teacher-only"><input type="checkbox" data-act="only" ${custom.only ? 'checked' : ''} /> Jugar solo con mis cartas (sin las del juego)</label>
        <ul class="teacher-list">
          ${custom.missions.map((x) => {
            const c = game.globe.byIso.get(x.target);
            const ch = characters[x.character];
            return `<li>
              <span class="teacher-who">${ch?.emoji ?? '📬'}</span>
              <span class="teacher-text"><b>${esc(x.text)}</b><small>📍 ${esc(c?.name ?? x.target)} · ${LEVELS[x.difficulty]}</small></span>
              <button class="icon-btn" data-edit="${x.id}" aria-label="Editar" title="Editar">✏️</button>
              <button class="icon-btn" data-del="${x.id}" aria-label="Borrar" title="Borrar">🗑️</button>
            </li>`;
          }).join('')}
        </ul>` : '<p class="album-hint">Todavía no has creado ninguna carta.</p>'}

      <div class="teacher-share">
        <button class="small-btn" data-act="export" ${custom.missions.length ? '' : 'disabled'}>⬇️ Exportar a un archivo</button>
        <label class="small-btn teacher-import">⬆️ Importar un archivo<input type="file" accept="application/json,.json" hidden /></label>
      </div>
    </div>`;
    message = '';
  }

  function persist() {
    saveCustom(custom);
    changed = true;
  }

  function close() {
    root.className = '';
    root.innerHTML = '';
    editing = null;
    // Si se está jugando a Mundo Vivo, se reinicia para que cargue las cartas nuevas.
    if (changed && game.mode?.id === 'mundo') game.setMode('mundo');
    changed = false;
  }

  root.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = (id) => root.querySelector(id).value;
    const country = findCountry(q('#t-country'));
    if (!country) {
      message = 'No encuentro ese país. Elige uno de la lista.';
      editing = { ...(editing ?? {}), text: q('#t-text'), hint: q('#t-hint'), fact: q('#t-fact'), character: q('#t-character'), difficulty: +q('#t-level'), custom: true };
      return render();
    }
    const input = { id: editing?.id, target: country.iso, text: q('#t-text'), hint: q('#t-hint'), fact: q('#t-fact'), character: q('#t-character'), difficulty: q('#t-level') };
    const { mission, error } = makeCustomMission(input, { byIso: game.globe.byIso, characters });
    if (error) {
      message = error;
      editing = { ...input, custom: true };
      return render();
    }
    const i = custom.missions.findIndex((x) => x.id === mission.id);
    if (i >= 0) custom.missions[i] = mission;
    else custom.missions.push(mission);
    persist();
    editing = null;
    message = '✅ Carta guardada.';
    render();
  });

  root.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.edit) {
      editing = custom.missions.find((x) => x.id === t.dataset.edit) ?? null;
      render();
      root.querySelector('#t-text').focus();
    } else if (t.dataset.del) {
      const x = custom.missions.find((y) => y.id === t.dataset.del);
      if (x && confirm('¿Borrar esta carta?')) {
        custom.missions = custom.missions.filter((y) => y !== x);
        if (!custom.missions.length) custom.only = false;
        persist();
        render();
      }
    } else if (t.dataset.act === 'cancel') {
      editing = null;
      render();
    } else if (t.dataset.act === 'close') close();
    else if (t.dataset.act === 'export') {
      const blob = new Blob([exportCustom(custom)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'mundo-vivo-cartas.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }
  });

  root.addEventListener('change', async (e) => {
    if (e.target.dataset?.act === 'only') {
      custom.only = e.target.checked;
      persist();
    } else if (e.target.type === 'file' && e.target.files[0]) {
      const text = await e.target.files[0].text();
      const res = importCustom(custom, text, { byIso: game.globe.byIso, characters });
      if (res.added) persist();
      message = res.error ?? `✅ ${res.added} cartas importadas${res.skipped ? ` (${res.skipped} repetidas o no válidas)` : ''}.`;
      render();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && root.className) close();
  });

  return {
    show() {
      custom = loadCustom();
      editing = null;
      message = '';
      render();
    },
    close,
  };
}
