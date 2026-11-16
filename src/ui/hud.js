const CONTINENTS_ES = {
  Africa: 'África',
  Asia: 'Asia',
  Europe: 'Europa',
  'North America': 'América del Norte',
  'South America': 'América del Sur',
  Oceania: 'Oceanía',
  Antarctica: 'Antártida',
  'Seven seas (open ocean)': 'Océano',
};

export const continentName = (c) => CONTINENTS_ES[c] ?? c;

export function createHud() {
  const $ = (id) => document.getElementById(id);
  const tooltip = $('tooltip');
  const card = $('country-card');
  const cardName = $('country-name');
  const cardContinent = $('country-continent');
  const hint = $('controls-hint');
  const flyBtn = $('btn-fly');
  const toast = $('toast');
  let toastTimer = null;

  return {
    hideLoading() {
      const el = $('loading');
      el.classList.add('hidden');
      setTimeout(() => el.remove(), 600);
    },
    showTooltip(text, x, y) {
      tooltip.textContent = text;
      tooltip.style.transform = `translate(${x + 14}px, ${y - 10}px)`;
      tooltip.classList.add('visible');
    },
    hideTooltip() {
      tooltip.classList.remove('visible');
    },
    /** Muestra la tarjeta del país. `here` = el avión ya está en ese país. */
    showCountry(country, { here = false } = {}) {
      cardName.textContent = country.name;
      cardContinent.textContent = continentName(country.continent);
      flyBtn.disabled = here;
      flyBtn.textContent = here ? '📍 ¡Estás aquí!' : '✈️ ¡Volar aquí!';
      card.classList.remove('visible');
      void card.offsetWidth; // reinicia la animación de entrada
      card.classList.add('visible');
      hint.classList.add('faded');
    },
    hideCountry() {
      card.classList.remove('visible');
    },
    onCloseCountry(fn) {
      $('country-close').addEventListener('click', fn);
    },
    onHome(fn) {
      $('btn-home').addEventListener('click', fn);
    },
    onFly(fn) {
      flyBtn.addEventListener('click', fn);
    },
    /** Mensaje grande y breve en la parte superior. */
    toast(text, ms = 2600) {
      toast.textContent = text;
      toast.classList.remove('visible');
      void toast.offsetWidth;
      toast.classList.add('visible');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove('visible'), ms);
    },
  };
}
