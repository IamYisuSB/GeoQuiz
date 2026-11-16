import { continentName } from './hud.js';

const ORDER = ['Europe', 'Asia', 'Africa', 'North America', 'South America', 'Oceania', 'Antarctica'];
const ICONS = {
  Europe: '🏰',
  Asia: '🏯',
  Africa: '🦁',
  'North America': '🦅',
  'South America': '🦜',
  Oceania: '🐨',
  Antarctica: '🐧',
};

/** Porcentaje de países vivos, en total y por continente. */
export function computeProgress(countries, alive) {
  const per = Object.fromEntries(ORDER.map((c) => [c, { total: 0, alive: 0 }]));
  for (const c of countries) {
    const p = per[c.continent];
    if (!p) continue; // "Seven seas" (islas del océano) no cuenta
    p.total++;
    if (alive[c.iso]) p.alive++;
  }
  const total = ORDER.reduce((a, c) => a + per[c].total, 0);
  const done = ORDER.reduce((a, c) => a + per[c].alive, 0);
  return { world: total ? done / total : 0, done, total, per };
}

const pct = (x) => `${Math.round(x * 100)}%`;

export function createProgressUi() {
  const btn = document.getElementById('score');
  const value = document.getElementById('progress-value');
  const panel = document.getElementById('progress-panel');
  const list = document.getElementById('progress-list');
  const summary = document.getElementById('progress-summary');

  const toggle = (open = panel.hidden) => {
    panel.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
  };
  btn.addEventListener('click', () => toggle());
  document.getElementById('progress-close').addEventListener('click', () => toggle(false));

  return {
    close: () => toggle(false),
    update(countries, alive) {
      const p = computeProgress(countries, alive);
      value.textContent = pct(p.world);
      summary.textContent = `${p.done} de ${p.total} países han cobrado vida`;
      list.innerHTML = ORDER.map((c) => {
        const { total, alive: a } = p.per[c];
        const f = total ? a / total : 0;
        return `<li>
          <span class="prog-name">${ICONS[c]} ${continentName(c)}</span>
          <span class="prog-count">${a}/${total}</span>
          <span class="prog-bar"><span style="width:${(f * 100).toFixed(1)}%"></span></span>
        </li>`;
      }).join('');
    },
  };
}
