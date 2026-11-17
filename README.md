# 🌍 Mundo Vivo

**Mundo Vivo** es un juego de geografía en 3D para toda la familia que funciona en el navegador. Giras un planeta low-poly de juguete, vuelas en un avioncito a ayudar a los personajes que te escriben cartas y, con cada acierto, ese país **cobra vida**: se llena de color, árboles, monumentos y animales.

Funciona en el ordenador y en el móvil, se puede instalar como app y se juega sin conexión.

## 🎮 Juegos

| | Juego | De qué va |
|---|---|---|
| 🌱 | **Mundo Vivo** | Cartas de personajes con pistas, vuelos por el planeta y países que florecen. |
| ❓ | **Quiz** | Rondas rápidas por categorías: banderas, capitales, "¿dónde está?" y "¿qué país es?". |
| 🎓 | **Modo Estudio** | Práctica para aprender de verdad, con repetición espaciada, estadísticas y mapa de dominio. |
| 📅 | **Desafío diario** | 7 preguntas nuevas cada día, iguales para todos. ¡Mantén tu racha! |
| 🎉 | **En familia** | De 2 a 4 jugadores por turnos en el mismo dispositivo. |
| 🐾 | **Rescate de Animales** | Lleva volando a cada animal perdido al lugar donde vive. |
| 📦 | **Mensajero del Mundo** | Entregas contrarreloj, rachas y mejoras para el avión. |
| 🔍 | **Detective Geográfico** | Sigue las pistas de un mapache muy travieso por medio mundo. |

Y además:

- **Perfiles por edad**: 🐣 Peques (4–7), 🧭 Exploradores (8–12), 🚀 Aventureros (13+) y 🎓 Estudio. Cada jugador tiene su propio mundo y su progreso.
- **Álbum** con postales en 3D, pegatinas de banderas y personajes, y logros.
- **Modo profesor** para crear cartas propias y compartirlas con un archivo.
- **Accesibilidad**: lectura en voz alta, texto grande y control por teclado.
- **Sonido y música** generados por código.
- **Sin castigos**: fallar solo hace ganar alguna estrella menos.

## 🚀 Cómo arrancarlo

Necesitas [Node.js](https://nodejs.org/) 20 o superior.

```bash
npm install
npm run dev
```

Después abre la dirección que aparece en la terminal (normalmente `http://localhost:5173`).

| Comando | Para qué sirve |
|---|---|
| `npm run dev` | Servidor de desarrollo con recarga automática |
| `npm run build` | Versión final en `dist/` (incluye el service worker para jugar sin conexión) |
| `npm run preview` | Probar la versión final en local |
| `npm run build:flags` | Copiar las banderas a `public/flags/` |

Truco: añade `?reset=1` a la dirección para borrar los jugadores y empezar de cero.

## 🌐 Publicarlo

`npm run build` genera una web estática en `dist/` que se puede subir a cualquier sitio: Vercel, Netlify, GitHub Pages…

Las rutas son relativas, así que funciona también dentro de una subcarpeta. En Vercel basta con importar el repositorio: detecta Vite solo (comando `npm run build`, carpeta `dist`).

## 🛠️ Tecnología

- [Three.js](https://threejs.org/) para el planeta 3D. Todos los modelos (avión, árboles, monumentos y animales) están hechos por código con figuras simples, sin archivos externos.
- [Vite](https://vite.dev/) como empaquetador.
- JavaScript, HTML y CSS, sin frameworks de interfaz.
- Web Audio para el sonido y Web Speech para la lectura en voz alta.
- El progreso se guarda en el propio navegador (`localStorage`). No hay servidor ni cuentas.

```
src/
  core/      núcleo del juego: planeta, cámaras, jugadores, guardado, logros, ajustes
  globe/     países en 3D, detección del país tocado, vecinos
  player/    el avión y sus vuelos
  world/     biomas, vegetación, monumentos y animales
  modes/     un archivo por juego
  learn/     preguntas, respuestas y repetición espaciada
  missions/  cartas y pistas de Mundo Vivo
  ui/        menús, álbum, carta, tutorial, profesor…
  audio/     efectos y música
  data/      países, capitales, misiones, animales y pistas (JSON)
```

## 📜 Datos y licencias

- Fronteras de los países: [Natural Earth](https://www.naturalearthdata.com/), escala 1:110m, de dominio público.
- Banderas: [flag-icons](https://github.com/lipis/flag-icons), con licencia MIT.
- [Three.js](https://github.com/mrdoob/three.js) y [Vite](https://github.com/vitejs/vite), con licencia MIT.
- Tipografías [Fredoka](https://fonts.google.com/specimen/Fredoka) e [Inter](https://fonts.google.com/specimen/Inter), de Google Fonts, con licencia OFL.

A esta escala del mapa no aparecen los microestados (Malta, Singapur, el Vaticano…), así que no salen en el juego.
