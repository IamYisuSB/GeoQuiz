import './style.css';
import './modes.css';
import './album.css';
import './polish.css';
import './games.css';
import './mobile.css'; // el último: ajustes para móvil
import { Game } from './core/Game.js';
import { initPwa } from './core/pwa.js';

initPwa();

// Depuración por URL: ?reset=1 borra jugadores y progreso · ?pais=ESP selecciona un país al cargar (Mundo Vivo).
const params = new URLSearchParams(location.search);
if (params.has('reset')) {
  try {
    Object.keys(localStorage).filter((k) => k.startsWith('mundovivo.')).forEach((k) => localStorage.removeItem(k));
  } catch {
    /* sin almacenamiento */
  }
}

const game = new Game(document.getElementById('app'));
game
  .start()
  .then(() => {
    const iso = params.get('pais');
    const c = iso && game.globe.byIso.get(iso.toUpperCase());
    if (c && game.mode?.id === 'mundo') game.mode.onPick({ country: c });
  })
  .catch((err) => {
    console.error(err);
    document.getElementById('loading-text').textContent = '¡Ups! No se pudo cargar el mundo 😢';
  });

// Útil para depurar desde la consola del navegador.
window.game = game;
