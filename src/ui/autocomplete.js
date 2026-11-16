import { suggest } from '../learn/answers.js';

/**
 * Autocompletado accesible para un <input>: flechas para moverse, Enter para elegir o enviar, Esc para cerrar.
 * onSubmit(texto) se llama al pulsar Enter (con la sugerencia resaltada si la hay).
 */
export function attachAutocomplete(input, listEl, { getLabels, onSubmit, enabled = () => true }) {
  let items = [];
  let active = -1;

  function render() {
    listEl.innerHTML = items
      .map((t, i) => `<li role="option" id="ac-${i}" class="${i === active ? 'active' : ''}" aria-selected="${i === active}">${t}</li>`)
      .join('');
    listEl.hidden = !items.length;
    input.setAttribute('aria-expanded', String(items.length > 0));
    if (active >= 0) input.setAttribute('aria-activedescendant', `ac-${active}`);
    else input.removeAttribute('aria-activedescendant');
  }

  function close() {
    items = [];
    active = -1;
    render();
  }

  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  listEl.setAttribute('role', 'listbox');

  input.addEventListener('input', () => {
    items = enabled() ? suggest(input.value, getLabels()) : [];
    active = items.length ? 0 : -1;
    render();
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' && items.length) {
      active = (active + 1) % items.length;
      render();
      e.preventDefault();
    } else if (e.key === 'ArrowUp' && items.length) {
      active = (active - 1 + items.length) % items.length;
      render();
      e.preventDefault();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      const text = active >= 0 && items[active] ? items[active] : input.value;
      close();
      onSubmit(text);
    } else if (e.key === 'Escape' && items.length) {
      e.stopPropagation();
      close();
    }
  });

  listEl.addEventListener('mousedown', (e) => {
    const li = e.target.closest('li');
    if (!li) return;
    e.preventDefault();
    const text = li.textContent;
    close();
    onSubmit(text);
  });

  input.addEventListener('blur', () => setTimeout(close, 100));

  return { close };
}
