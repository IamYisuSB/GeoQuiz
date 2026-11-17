# CLAUDE.md — Mundo Vivo

Guía técnica del proyecto para Claude y para cualquier desarrollador. El plan y las fases están en [ROADMAP.md](ROADMAP.md).

## Resumen
Es un juego web de geografía en 3D. Un planeta low-poly que se puede girar, un avión que vuela a los destinos y misiones con forma de carta. Cada acierto hace florecer la región. Público: todas las edades, idioma principal **español**.

## Comandos
```bash
npm install       # instalar dependencias
npm run dev       # servidor de desarrollo (Vite)
npm run build     # build de producción en /dist
npm run preview   # previsualizar el build
npm run build:countries -- <ne_110m.geojson> src/data/countries.geojson  # regenerar el mapa
npm run build:flags       # copiar las banderas (flag-icons, MIT) de countries.json a public/flags/
```

## Stack
- Three.js para el 3D, Vite como bundler y JS vanilla con ES Modules.
- El HUD y los menús se hacen con HTML y CSS encima del canvas (no se usa un framework de UI).
- Datos en JSON y GeoJSON dentro de `src/data/`.
- Jugadores en `localStorage['mundovivo.profiles.v1']` y la partida de cada uno en `mundovivo.save.v1.<idJugador>`.

## Estructura
```
index.html
src/
  main.js              # punto de entrada: crea el Game y arranca (+ ?reset / ?pais de depuración)
  style.css            # estilos base y de Mundo Vivo
  modes.css            # estilos del menú, jugadores, Quiz y Modo Estudio (temas study / study-dark)
  album.css            # estilos del álbum (postales, pegatinas, logros)
  polish.css           # tutorial, ajustes, carta plegable, texto grande, táctil y foco de teclado
  games.css            # estilos de los minijuegos, desafío diario, En familia y modo profesor
  mobile.css           # ajustes para móvil (≤600 px). Se importa el último: tiene prioridad
  core/
    Game.js            # núcleo: planeta, cámaras, avión, entrada, bucle, jugadores y setMode()
    renderer.js        # WebGLRenderer, escena, luces, resize
    camera.js          # cámara virtual + cámara de render inclinada, OrbitControls
    events.js          # bus de eventos simple (on/emit)
    profiles.js        # jugadores del dispositivo y PROFILE_KINDS (peques, exploradores, aventureros, estudio)
    save.js            # cargar/guardar la partida de cada jugador
    achievements.js    # logros: evaluateAchievements(save, ctx) y unlockNew() (sin DOM)
    settings.js        # ajustes del dispositivo: muted, sfx, music, bigText, voice
    custom.js          # cartas del modo profesor: crear, validar, exportar/importar, mezclar con las del juego
    pwa.js             # registro del service worker (solo en producción) y botón «Instalar la app»
  globe/
    Globe.js           # esfera del océano + capa de países
    countries.js       # carga GeoJSON → meshes/texturas por país
    picking.js         # raycast → país bajo el puntero
    geo.js             # utilidades: latLonToVector3, distancia, etc.
    neighbors.js       # países vecinos (por cercanía de fronteras, con caché) y rumbo entre dos puntos
  player/
    Plane.js           # modelo low-poly, estados reposo (círculo) / vuelo, sombra
    flight.js          # trayectoria en arco por círculo máximo entre dos puntos
    trail.js           # estela de nubecitas (InstancedMesh con pool)
  missions/
    MissionManager.js  # elegir misión, validar, pistas, estrellas
    hints.js           # generador de pistas progresivas
  world/
    sky.js             # nubes low-poly que orbitan
    biomes.js          # bioma de cada país (regla por latitud + excepciones), color y mezcla de detalles
    models.js          # geometrías de detalles (árbol, palmera…) y DECOR: monumentos/animales por postal
    props.js           # muestreo de puntos dentro del país, InstancedMesh de detalles, RNG con semilla
    Bloom.js           # florecer: color, rebote, destellos, crecimiento y animaciones de la decoración
  ui/
    hud.js             # tooltip, tarjeta del país, toast, botones
    letter.js          # carta de misión, pistas, pantalla de resultado, confeti, marcador ⭐
    progress.js        # botón ⭐/🌱 y panel de progreso por continente
    menu.js            # menú principal (selector de juegos) y pantallas de jugadores
    autocomplete.js    # autocompletado accesible para las respuestas escritas
    voice.js           # lectura en voz alta (Web Speech API)
    album.js           # 📮 álbum: postales, pegatinas (banderas y amigos) y logros
    thumbs.js          # miniaturas 3D de las postales (renderer pequeño → data URL, con caché)
    tutorial.js        # tutorial de Mundo Vivo guiado por Coco 🦜
    teacher.js         # 🧑‍🏫 pantalla del modo profesor
  audio/
    sound.js           # efectos y música generados con Web Audio (sin archivos), enganchados a los eventos
  modes/               # cada juego es un módulo con start()/stop()
    mainMode.js        # 🌱 Mundo Vivo: cartas, vuelos, pistas, florecer
    quiz.js            # ❓ Quiz: rondas cortas adaptadas a la edad
    study.js           # 🎓 Modo Estudio: SRS, 3 formas de responder, práctica/sprint/examen, estadísticas
    animalRescue.js    # 🐾 Rescate de Animales: llevar cada animal a un país donde vive (mapa de biomas)
    courier.js         # 📦 Mensajero del Mundo: entregas contrarreloj, rachas, monedas y mejoras del avión
    detective.js       # 🔍 Detective Geográfico: seguir a Zigzag el mapache con pistas de testigos
    daily.js           # 📅 Desafío diario: 7 preguntas con semilla por fecha, un intento, racha
    party.js           # 🎉 En familia: 2–4 jugadores por turnos en el mismo dispositivo
    runner.js          # «preguntador» reutilizable (pregunta → respuesta → solución) para Diario y En familia
    shared.js          # utilidades de los minijuegos: panel, estrellas, fila «país elegido + volar», estadísticas
  learn/               # motor compartido por Quiz y Estudio (sin DOM)
    questions.js       # mazos (locate, identify, capital, flag), preguntas, distractores, área de toque
    answers.js         # normalizar, comparar con erratas, sugerencias
    srs.js             # repetición espaciada (Leitner)
  data/
    countries.geojson  # Natural Earth 1:110m
    countries.json     # metadatos por ISO-3: iso2 (bandera), kind, name, aliases, capital, capitalAliases
    meta.js            # applyMeta() los mezcla en los países · flagUrl()
    missions.json      # personajes y misiones
    animals.json       # 28 animales: emoji, pista en primera persona, hábitat, países donde viven y dato curioso
    clues.json         # idioma y comida típica de 47 países (pistas del Detective)
tools/
  build-countries.mjs  # limpia el GeoJSON de Natural Earth (iso = ADM0_A3, name = NAME_ES, continent)
  copy-flags.mjs       # copia las banderas SVG necesarias a public/flags/
public/
  flags/               # 175 banderas SVG (flag-icons, licencia MIT)
  manifest.webmanifest # app instalable (PWA)
  icon.svg · icon-192.png · icon-512.png  # iconos de la app
vite.config.js         # base relativa + plugin que genera dist/sw.js con la lista real de archivos
```

## Cómo funciona

### Planeta
- Esfera de radio `R = 1`. Los países se proyectan sobre la esfera desde el GeoJSON.
- Cada país tiene un **id ISO-3** (`ESP`, `FRA`...), que es la clave común entre el GeoJSON, `countries.json`, las misiones y el guardado.
- Picking: un raycast contra la esfera da un punto, que se convierte a lat/lon, y se busca el país que contiene ese punto (point-in-polygon). Otra opción es usar una textura de IDs por colores.
- `geo.latLonToVector3(lat, lon, r)` es la función base para colocar cualquier cosa en el planeta.

### Misiones (`missions.json`)
El archivo tiene dos claves: `characters` (`{ id: { name, emoji } }`) y `missions`.
```json
{
  "id": "m001",
  "type": "landmark",            // country | capital | landmark | animal | continent
  "target": "FRA",               // ISO-3 del país correcto…
  "continent": "Africa",         // …o, en lugar de target, un continente (vale cualquier país suyo; nombres en inglés de Natural Earth)
  "character": "abuela_rosa",
  "text": "¡Quiero ver la torre más famosa de Europa!",
  "difficulty": 1,               // 1 Peque · 2 Explorador · 3 Experto
  "hint": "Allí se hacen cruasanes…",   // pista propia (opcional, pero recomendable)
  "fact": "La Torre Eiffel mide unos 330 metros.",
  "thanks": "¡Gracias!",         // opcional; si falta: "¡Muchísimas gracias! 💖"
  "postcard": "eiffel",          // clave de DECOR (modelo 3D) y de la postal del álbum
  "title": "Torre Eiffel"        // título de la postal
}
```
- Flujo: `MissionManager.next(location)` → la carta aparece → el jugador elige un país → vuela → en `flight:end` se llama a `validate(country)`.
- `next()` elige primero las misiones de menor dificultad (al azar dentro de cada nivel) y descarta las que se cumplirían sin volar.
- Si acierta: emite `mission:success` ({mission, stars, country}) y guarda las estrellas en `save.completed[id]`. Después el país florece (`Game.#bloomCountry`) y, 2,2 s más tarde, sale la pantalla de resultado con confeti.
- Si falla: emite `mission:fail`, muestra el toast "¡Uy! Esto es X" y revela la siguiente pista automáticamente.
- Pistas (`hints.js`), en este orden y saltando las que no aplican: 🧭 dirección y distancia desde donde está el avión → 💡 `hint` → 🌍 continente → ✨ el país objetivo parpadea en rosa (`Globe.setHinted`).
- Estrellas = `max(1, 3 − pistas mostradas)`. Cuentan tanto las pistas pedidas con el botón como las que salen al fallar.
- Para añadir misiones basta con editar el JSON. Hay que comprobar que el ISO existe en `countries.geojson`, porque la escala 1:110m no incluye microestados como Malta, Singapur o el Vaticano.

### Mundo Vivo
- Cada país tiene un nivel: 0 = gris, 1 = vivo, 2 = rebosante (más detalles y color más intenso). Se guarda en `save.alive[iso]`.
- Cada acierto sube un nivel el país donde aterrizas (en las misiones de continente, el país concreto que elegiste).
- España empieza viva en una partida nueva, para enseñar la idea.
- `Bloom.revive(country, { level, animate })`:
  - Pasa el color de gris al del bioma (`BIOMES[biome].color`) en 1,6 s, con rebote (`country.bounce`) y destellos.
  - Crea un lote de detalles por nivel, que crecen con un efecto elástico.
  - Los detalles son **hijos de `country.mesh`**, así que suben con el país al seleccionarlo.
- Biomas (`biomes.js`): forest, taiga, tropical, desert, savanna, grassland, mountain, ice. Se asignan por latitud del centro (<23,5° → tropical, >56° → taiga, y bosque en el resto) más una tabla de excepciones por ISO.
- Detalles:
  - Su número es `4 + √área·1,6`, entre 4 y 55.
  - Se colocan con muestreo por rechazo dentro de los polígonos y con separación mínima.
  - Usan un `InstancedMesh` por tipo, con colores de vértice y un material compartido.
  - El RNG tiene semilla por `iso:nivel`, así que el país siempre florece igual al recargar.
- Decoración (`DECOR` en `models.js`):
  - Hay un monumento o animal por `postcard` de misión, situado en `at: [lat, lon]` reales (o en el centro del país si es `null`, en las misiones de continente).
  - Si el punto cae fuera del polígono 1:110m, `insidePoint` lo reubica.
  - Al colocarla, se quitan los árboles en un radio de 1,6°.
  - Animaciones en `userData.anim`: hop (animales), float (globo), geyser y sway.
  - Se guarda en `save.decor = [{ key, iso }]`.
- Progreso (`ui/progress.js`): países vivos dividido entre países, en total y por continente. "Seven seas" no cuenta, así que el total es 176.

### Cámara (dos cámaras)
- `camera` es la virtual. La mueven OrbitControls, `focusOn` y el seguimiento del avión, y siempre mira al centro.
- `view` es la que se dibuja **y la que usa el picking**. `updateView()` la coloca a partir de la virtual: al acercarse (d < 2,7) se desplaza hacia el sur y mira al punto del suelo, con una inclinación de hasta 0,6 rad, para que los monumentos se vean de perfil.
- El sol es hijo de `view`.
- Mientras la cámara virtual no se toque fuera de los controles, OrbitControls no acumula desvíos.

### Eventos (bus en `core/events.js`)
Implementados: `country:select`, `flight:start`, `flight:end`, `mission:start`, `mission:hint`, `mission:success`, `mission:fail`, `country:bloom` ({country, level, animate}), `achievement`, `answer` ({ok}, de Quiz y Estudio) y `round:end` ({good}).
Los módulos se comunican por eventos y no se importan entre sí cuando no es necesario.

### Modos de juego y menú
- Cada modo es `createXMode(game)` y devuelve `{ id, start(), stop(), onPick(hit), onHome?(), update?(dt, t), summary(save), tooltip?, hover?, autoRotate? }`.
- Se registra en `Game.modes` y en la lista `GAMES` de `ui/menu.js` (con `soon: true` saldría como "Próximamente").
- `Game.setMode(id)`:
  - Para el modo anterior y deja el planeta en un estado neutro (sin paleta, marcas, selección ni tema, con el avión y las nubes visibles).
  - Después llama a `start()`. Cada modo oculta o muestra lo suyo.
  - `body[data-mode]` oculta con CSS los elementos `.mundo-only`.
- `hit` de `onPick` es `{ country, lat, lon } | null`. El núcleo ignora los clics mientras el avión vuela.
- Herramientas del planeta para los modos:
  - `globe.setPalette(fn)`: colores propios del modo.
  - `globe.setMarks([[país, color]])`: marcas temporales.
  - `globe.setHinted([...])`: parpadeo.
  - `globe.setDecorVisible(bool)`: detalles de Mundo Vivo.
- `tooltip: false` en Quiz y Estudio, porque enseñar el nombre al pasar el ratón sería dar la respuesta.

### Jugadores (perfiles por edad)
- `PROFILE_KINDS` (`core/profiles.js`) ajusta los juegos. Cada tipo define:
  - `difficulties`: el orden de las misiones, y las que no aparecen no salen.
  - `hintOrder`: el orden de las pistas (0 brújula, 1 propia, 2 continente, 3 marcar).
  - `flightSpeed`: la velocidad del avión.
  - `voice`: leer en voz alta.
  - `quiz`: los tipos de pregunta, el grupo de países (easy, famous o all) y cuántas preguntas.
  - `startMode`: el perfil Estudio abre directamente el Modo Estudio.
- `Game.loadProfile(id)` carga la partida, hace `bloom.reset()` y reconstruye su Mundo Vivo. Cada jugador tiene su propio planeta.
- Migración: la partida antigua (`mundovivo.save.v1`, sin perfiles) pasa al primer jugador que se crea.

### Quiz y Modo Estudio (`learn/`)
- Hay 4 mazos:
  - `locate`: se responde tocando el mapa. En los países pequeños vale tocar a menos de 250 km.
  - `identify`: el país sale marcado en azul y hay que decir su nombre.
  - `capital`.
  - `flag`.
- `countries.json`:
  - `kind` puede ser `country`, `territory` (Groenlandia, Malvinas, Puerto Rico, Nueva Caledonia, Sáhara Occidental) o `hidden` (Antártida, Tierras Australes, Chipre del Norte, Somalilandia).
  - Los territorios solo salen en locate e identify.
  - Israel y Palestina no tienen pregunta de capital, porque es un tema en disputa.
- Respuestas escritas: se comparan sin tildes ni mayúsculas y con alias. Una errata pequeña cuenta como "casi" y vale como acierto.
- Distractores: 2 del mismo continente y 1 de otro.
- Repetición espaciada (`srs.js`):
  - Hay 6 cajas con intervalos de 20 s, 2 min, 15 min, 1 día, 4 días y 12 días.
  - Acertar sube una caja y fallar vuelve a la 0. Se considera "dominado" desde la caja 3.
  - `nextCard` elige primero las vencidas, luego una nueva (si hay menos de 6 aprendiéndose) y si no, la que vence antes. Nunca repite la anterior.
- Estudio:
  - `save.study = { cards: { mazo: { iso: tarjeta } }, sessions: [últimas 100], prefs }`.
  - El mapa de dominio usa los colores nuevo (gris), a repasar (rojo), aprendiendo (ámbar) y dominado (verde).
  - El tema es `data-theme="study"` o `"study-dark"`, y la preferencia se guarda en `mundovivo.studyTheme`.
  - Atajos: 1–4, Enter, Espacio y Esc.
- Quiz:
  - Primero se elige una categoría: 🎲 Mezcla (los `quiz.types` del perfil), 🚩 Banderas, 🏛️ Capitales, 📍 ¿Dónde está? o 🗺️ ¿Qué país es?. Los Peques solo ven ¿Dónde está? y Banderas (`quiz.categories`).
  - Las rondas son de 8–10 preguntas. Los peques tienen 2 intentos (tras fallar, se ilumina el continente).
  - Récords en `save.quiz = { best, played, bestBy: { categoría: aciertos }, last }`.
  - Las categorías con `world: false` (Banderas) ocultan el planeta y **no lo dibujan** (`game.setWorldVisible(false)`). El panel se centra en pantalla (`.quiz-panel.solo`).

### Minijuegos (Fase 8)
- Los tres usan el panel superior del Quiz (`createPanel` en `modes/shared.js`), vuelan con `game.flyTo(país, velocidad)` y validan en `flight:end`.
- El núcleo devuelve siempre los controles al aterrizar, aunque el modo ya haya terminado.
- Guardan sus estadísticas en `save.games = { rescue, courier, detective }`.
- 🐾 Rescate de Animales (`animalRescue.js`, datos en `animals.json`):
  - Las rondas son de 6 animales (5 para Peques). Cualquier país de `countries` del animal vale como acierto.
  - La paleta del planeta son los **biomas** (`BIOMES[biomeOf(c)].color`), para poder razonar la respuesta.
  - Ayudas: tras el primer fallo se muestra el hábitat, y tras el segundo parpadean los países válidos y la cámara gira hacia ellos.
  - Estrellas por animal: 3 menos los fallos, con un mínimo de 1.
- 📦 Mensajero del Mundo (`courier.js`):
  - El reparto dura 75 s (mejorable). El destino se dice por su nombre y su bandera.
  - Tocar el país correcto lanza el vuelo, y **el tiempo sigue corriendo mientras vuela**. Por eso el motor importa.
  - Puntos por entrega: `10 + 2·racha`. Fallar solo rompe la racha.
  - Monedas ganadas: puntos / 5. Las mejoras están en `UPGRADES`: motor (velocidad), reloj (tiempo) y radar (ilumina el continente tras 6 s sin acertar).
- 🔍 Detective Geográfico (`detective.js`, datos en `clues.json`):
  - La ruta tiene 4 países, elegidos entre los que tienen idioma y comida en `clues.json`. Hay 7 vuelos de combustible.
  - En cada parada hay 3 pistas, de vaga a clara:
    - Vaga: rumbo, lo que mete en la maleta según el bioma, o continente.
    - Media: comida, idioma o país vecino.
    - Clara: bandera o capital.
  - Empieza con 1 pista visible. Se pueden pedir más, y un vuelo equivocado añade una.
  - Estrellas según los vuelos equivocados: 0 → 3 estrellas, hasta 2 → 2 estrellas, más → 1.
  - Los vecinos salen de `neighborsOf` (`globe/neighbors.js`) y se filtran al mismo continente, para evitar casos como Francia–Brasil por la Guayana.
- Para añadir animales o países con pistas basta con editar los JSON. Hay que comprobar que los ISO existen en el mapa.

### Fase 9: desafío diario, En familia, modo profesor y app instalable
- 📅 Desafío diario (`modes/daily.js`):
  - Son 7 preguntas que salen de `rng('diario:' + fecha + ':' + pool)`, así que todos los jugadores del mismo nivel tienen las mismas ese día.
  - Hay un solo intento al día. Se guarda en `save.daily = { date, marks, streak, bestStreak }`. La racha sigue si el último desafío fue ayer.
  - "Copiar mi resultado" copia al portapapeles unos cuadraditos 🟩🟥, sin revelar las respuestas.
- 🎉 En familia (`modes/party.js`):
  - De 2 a 4 jugadores, que se proponen a partir de los jugadores del dispositivo. Se elige la categoría, el nivel y el número de preguntas por jugador.
  - Los turnos se alternan con una pantalla de "Turno de X" en medio, para pasarse el móvil.
  - No guarda nada: es una partida suelta.
- `modes/runner.js`: dibuja una pregunta de `learn/questions.js`, recoge la respuesta (botones o `pick(hit)` del mapa), enseña la solución y resuelve una promesa con true o false. Para reutilizarlo en otro modo: `const ok = await runner.ask(slot, pregunta)`.
- 🧑‍🏫 Modo profesor (`core/custom.js` + `ui/teacher.js`):
  - Las cartas propias son del **dispositivo** (`mundovivo.custom.v1`), no de un jugador. Siempre son de tipo `country` con un país objetivo.
  - `mergeMissions` las suma a las del juego, o las usa solas si se marca "Jugar solo con mis cartas".
  - Se exportan e importan como JSON (`format: 'mundovivo-cartas'`). **Al importar, cada carta se valida otra vez**, porque el archivo viene de fuera: país existente, texto con mínimo y máximo, personaje válido y dificultad entre 1 y 3. Los textos se muestran siempre escapados.
- 📲 App instalable y sin conexión:
  - `vite.config.js` genera `dist/sw.js` al compilar, con la lista de los 183 archivos del build y un nombre de caché nuevo en cada build (así se actualiza sola).
  - Sirve primero de la caché, con `ignoreVary: true`: algunos servidores mandan `Vary: Origin` y sin esto los módulos no coincidían. Las fuentes de Google se guardan aparte.
  - El service worker solo se registra en producción (`import.meta.env.PROD`). Para probarlo: `npm run build && npm run preview`.
  - El botón "📲 Instalar la app" del menú aparece cuando el navegador lanza `beforeinstallprompt`.
- 🌐 Varios idiomas: **no está hecho**. Supone sacar todos los textos de la interfaz y de los JSON de datos a archivos por idioma (`src/i18n/`).
- Publicación: con `base: './'` el build funciona en cualquier carpeta. Ahora está en Vercel.

### Móvil
- `src/mobile.css` (≤600 px) concentra los ajustes del móvil:
  - Cabeceras sin icono, juegos y categorías del Quiz en 2 columnas, y la carta con altura máxima y desplazamiento propio.
  - Ayuda de controles por encima de los botones, tienda en dos filas y sugerencias del Estudio dentro del panel.
- `.overlay` usa `grid-template-columns: minmax(0, 1fr)`. Con una columna `auto`, una tarjeta de ancho fijo se salía de la pantalla.
- El viewport lleva `interactive-widget=resizes-content`, para que los paneles de abajo suban con el teclado.
- Revisión automática: un script por CDP emula un móvil de 360×780 con pantalla táctil, recorre unas 30 pantallas, saca capturas y avisa de los elementos que se salen por los lados.
  - La carta de Mundo Vivo da un falso aviso mientras entra con su animación.
  - Las capturas normales con `--window-size` no bajan de unos 500 px de ancho, así que no sirven para el móvil.

### Álbum y logros
- `game.album.show(tab)` abre el álbum. Se llega desde el botón 📮 (abajo a la izquierda, solo en Mundo Vivo) y desde el menú.
- Postales:
  - Hay una por misión completada (`save.completed`).
  - La imagen es `getThumb(postcard)`, que dibuja el modelo de `DECOR` una sola vez con un `WebGLRenderer` propio de 320×240 y la guarda en memoria.
  - `save.albumSeen` guarda las postales ya abiertas. Las demás llevan la etiqueta "¡Nueva!" y cuentan en el globo rojo del botón (`game.updateAlbumBadge()`).
  - La pantalla de resultado enseña la postal recién ganada.
- Pegatinas: las banderas de los países con `save.alive` y los personajes de las misiones completadas.
- Logros (`core/achievements.js`):
  - Son 21, calculados siempre a partir de la partida. `save.achievements = { id: fecha }` solo sirve para saber cuáles son nuevos.
  - `game.checkAchievements()` avisa con un toast. Se llama al cerrar el resultado de una misión, al acabar un Quiz y al terminar una sesión de Estudio.
  - Al cargar un jugador, los logros que ya tenía se anotan sin avisar.
  - "Todas las cartas" y "Amigo de los animales" cuentan solo las misiones que puede jugar el perfil.
  - Para añadir un logro basta con una fila más en la lista de `evaluateAchievements`.

### Sonido, ajustes y accesibilidad
- Ajustes (`core/settings.js`):
  - Son del dispositivo, no del jugador, y se guardan en `mundovivo.settings.v1`.
  - Se cambian con `setSetting(clave, valor)` y se escuchan con `onSettings(fn)`.
  - El menú tiene los interruptores y el botón 🔊 (abajo a la derecha) alterna `muted`.
- Sonido (`audio/sound.js`):
  - Todo se genera con Web Audio, sin archivos: osciladores con envolvente y ruido filtrado.
  - `play(nombre)` lanza un efecto. `initSound(events)` engancha los efectos a los eventos del bus y al clic de cualquier `<button>`.
  - El `AudioContext` no se crea hasta el primer gesto del usuario, por la política de autoplay.
  - La música es generativa: acordes lentos (Do, La menor, Fa, Sol) y una melodía pentatónica al azar. Está **apagada por defecto**.
  - Para añadir un efecto basta con una entrada en `SFX` y un `events.on`.
- Voz: `game.voiceOn` vale `settings.voice ?? kind.voice`. Los Peques la tienen por defecto y cualquiera puede activarla en el menú.
- Texto grande: `body.big-text` aplica `zoom: 1.18` a los paneles. Los tamaños están en px, por eso se usa zoom y no rem.
- Táctil: con `@media (pointer: coarse)` los botones miden al menos 44 px. Hay `:focus-visible` global para el teclado.
- Tutorial (`ui/tutorial.js`):
  - Tiene 6 pasos y se muestra la primera vez que cada jugador entra en Mundo Vivo (`save.tutorialDone`).
  - Avanza con el botón o solo, al hacer lo que pide (girar, hacer zoom o volar).
  - Se puede repetir desde el menú con `modes.mundo.replayTutorial()`.
- Móvil en Mundo Vivo: `fitView()` de `mainMode` centra el planeta entre la carta (arriba) y la tarjeta del país (abajo). La carta se puede plegar con ▴/▾.
- Rendimiento (`Game.#adaptResolution`):
  - El pixel ratio empieza en el del dispositivo, con un tope de 2 (1,5 en táctil).
  - Si los fps bajan de 40 en dos mediciones seguidas de 1,5 s, baja 0,25, hasta un mínimo de 0,75. No vuelve a subir, para que no oscile.
  - Los primeros 4 s no cuentan.
  - En las capturas headless (software) siempre baja, así que salen algo menos nítidas.

### Encuadre junto a los paneles
- `game.setViewShift(dx, dy)` desplaza lo que se ve con `view.setViewOffset`, sin mover la cámara. El picking sigue siendo exacto porque usa la misma proyección.
- `game.fitViewBeside(panel, 'top' | 'left' | 'bottom')` centra el planeta en el hueco que deja libre un panel:
  - El Quiz la llama tras cada pregunta (panel arriba).
  - El Estudio la usa con el panel a la izquierda, o abajo en el móvil.
  - Así el país marcado no queda tapado.
- Los modos pueden tener `onResize()`. `setMode` deja el desplazamiento a 0 y el planeta visible.

## Convenciones
- Los textos visibles van en español. El código y los nombres de variables van en inglés.
- Todos los textos se guardan en un futuro `src/i18n/es.json`. Hasta entonces, van juntos en los JSON de datos.
- Estilo visual: low-poly, colores pastel y `MeshToonMaterial` o `MeshStandardMaterial` con flatShading. Nada de colores agresivos.
- No hay castigos: no se pierden vidas ni puntos, solo se ganan menos estrellas.
- Rendimiento: reutilizar geometrías y materiales, usar `InstancedMesh` para árboles y animales, y mantener los modelos por debajo de 5k triángulos.
- Diseñar pensando primero en el móvil: botones de al menos 48px y gestos táctiles.

## Detalles de implementación (Fase 1)
- Países = losetas 3D: tapa a `LAND_TOP = 1.012`, paredes hasta 0.985 y océano a radio 1 con olas en el shader (`onBeforeCompile`).
- Triangulación: earcut (`ShapeUtils.triangulateShape`) en el plano lon/lat, y después **bisección por el lado más largo** hasta 5° para seguir la curvatura. Son unos 125k triángulos en total; no se debe bajar el umbral sin medir.
- Se omiten las paredes y las líneas en los bordes artificiales (antimeridiano y polo sur) para que Rusia, Fiyi y la Antártida no muestren costuras.
- Hover y selección: cada país sube con `mesh.scale` (centrado en el origen) y su color se interpola en `Globe.update`.
- La cámara gira con slerp de cuaternión (`Game.focusOn`). `fitDistance(aspect)` aleja la cámara en pantallas verticales.
- Depuración: `?pais=ESP` en la URL selecciona un país al cargar, y `window.game` está expuesto.
- El puerto 5173 lo usa otro proyecto del usuario. Este se lanza con `npm run dev -- --port 5199`.
- Para hacer capturas headless: Edge con `--headless=new --use-angle=swiftshader --enable-unsafe-swiftshader --screenshot`. Solo renderiza unos 6 fotogramas, así que las animaciones no se ven.

## Detalles de implementación (Fase 2)
- El avión empieza en `START_COUNTRY = "ESP"` (en `Game.js`). Su morro apunta a +Z en el modelo (convención de `Object3D.lookAt`) y `up` es la normal de la esfera.
- En reposo traza un círculo de radio `CIRCLE_R` alrededor del centro del país, a `ALT_IDLE = 1.075`, que queda por encima de un país levantado (≈1.038). Al aterrizar, el círculo arranca alineado con el rumbo de llegada y su radio crece desde 0, así que no hay saltos.
- `Flight`: slerp entre direcciones más un arco de altura `min(0.22, 0.03 + ω·0.1)`. La duración va de 1,6 a 6 s según la distancia.
- Durante el vuelo, `OrbitControls` se desactiva y `Game.#followPlane` persigue al avión, con la latitud limitada a ±70° para evitar la inestabilidad de `lookAt` en los polos. También se ignoran los clics.
- Eventos nuevos: `flight:start` ({from, to}) y `flight:end` (país). La Fase 3 validará las misiones en `flight:end`.
- Para probar en Node sin WebGL: `Globe` y `Plane` se pueden instanciar en Node y simular con `plane.update(1/60)`.

## Detalles de implementación (Fase 3)
- Guardado (`core/save.js`): `{ completed: { [missionId]: estrellas }, location: iso }`, con todos los accesos a localStorage envueltos en try/catch. El avión reaparece donde se quedó.
- `?reset=1` en la URL borra el progreso.
- `MissionManager` no toca el DOM, así que se puede probar en Node con los datos y un `Globe`.
- En las capturas headless las animaciones CSS salen a medias. Para ver el estado final, usa `--force-prefers-reduced-motion`, que desactiva las animaciones.

## Estado actual
- [x] Ideas y roadmap definidos
- [x] Fase 0: preparación (Vite, Three.js, GeoJSON)
- [x] Fase 1: planeta interactivo (girar, zoom, hover, selección, nubes, atmósfera, móvil)
- [x] Fase 2: avión y vuelo (arco, círculo en reposo, cámara que sigue, estela, sombra, botón "Volar aquí")
- [x] Fase 3: misiones (32 cartas, 13 personajes, pistas progresivas, estrellas, resultado con confeti, guardado)
- [x] Fase 4: Mundo Vivo (biomas, 10 tipos de detalles, 31 monumentos y animales, florecer animado, progreso por continente, cámara inclinada al acercarse). **MVP jugable completo.**
- [x] Fase 5: menú principal con selector de juegos, jugadores con perfiles por edad, Quiz, Modo Estudio (SRS, 4 mazos, 3 formas de responder, práctica/sprint/examen, estadísticas, mapa de dominio, tema oscuro, atajos) y voz para Peques
- [x] Fase 6: álbum (32 postales con miniatura 3D, pegatinas de banderas y amigos, 17 logros con aviso)
- [x] Fase 7: pulido (efectos y música por código, ajustes, tutorial con mascota, móvil, texto grande, voz opcional, resolución adaptativa)
- [x] Fase 8: minijuegos (🐾 Rescate de Animales, 📦 Mensajero del Mundo con mejoras, 🔍 Detective Geográfico) y 3 logros nuevos
- [x] Fase 9: 📅 desafío diario, 🎉 En familia, 🧑‍🏫 modo profesor y 📲 app instalable sin conexión (falta: varios idiomas)
- [x] Revisión completa del móvil (360 px)

> Actualiza esta sección y las casillas de `ROADMAP.md` al completar cada tarea.
