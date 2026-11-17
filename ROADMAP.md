# 🌍 Mundo Vivo — Roadmap

> Juego de geografía en 3D para todas las edades. Pilotas un avioncito alrededor de un planeta de juguete, cumples misiones de los personajes y, con cada acierto, esa parte del mundo **cobra vida**.

---

## 🎯 Visión

- **Amigable y bonito**: un planeta low-poly con colores pastel, animaciones suaves y sonidos alegres.
- **Para todas las edades**: los niños juegan con continentes y animales, y los adultos con capitales, ríos y montañas.
- **Sin castigos**: si fallas, recibes una pista, no pierdes.
- **Progreso visible**: el planeta empieza gris y se va llenando de color, árboles, monumentos y animales.
- **Coleccionable**: un álbum de postales y pegatinas que se desbloquean al jugar.
- **Funciona en cualquier sitio**: en el navegador del ordenador o del móvil, sin instalar nada.

---

## 🧩 Concepto base (Ideas 1 + 4)

| Elemento | Descripción |
|---|---|
| 🎈 **Viaje** (Idea 1) | Un avión o globo vuela sobre el planeta. Los personajes te envían cartas con misiones ("¡Quiero ver la torre más famosa de Europa!"). |
| 🌱 **Mundo Vivo** (Idea 4) | Cada país empieza gris. Al completar misiones allí, florece con color, vegetación, monumentos en miniatura y animales. |
| 📮 **Postales** | Cada misión completada te da una postal con un dato curioso. |
| ⭐ **Progreso** | Hay porcentaje de mundo vivo por continente y estrellas por misión. |

### Bucle de juego
```
Recibir carta → Leer pista → Girar planeta / volar → Elegir destino
   → ✅ Acierto: animación + región florece + postal
   → ❌ Fallo: pista extra (más cerca/lejos, continente, bandera...)
→ Siguiente carta
```

---

## 🛠️ Stack técnico

- **Three.js** para el render 3D.
- **Vite** como servidor de desarrollo y para el build.
- **JavaScript (ES Modules)**, sin framework de UI: HTML y CSS para el HUD.
- **GeoJSON de Natural Earth** (escala 1:110m, ligero) para las fronteras de los países.
- **localStorage** para guardar la partida.
- **Howler.js** (opcional) para el audio.
- **Hosting estático**: GitHub Pages, Netlify o Vercel.

---

## 🗺️ Fases

### Fase 0 — Preparación ✅
- [x] Crear el proyecto con Vite e instalar Three.js
- [x] Definir la estructura de carpetas (ver `CLAUDE.md`)
- [x] Descargar y simplificar el GeoJSON de países
- [x] Definir la paleta de colores y el estilo visual

### Fase 1 — Planeta interactivo (MVP visual) ✅
- [x] Globo 3D con océano animado y suave
- [x] Países dibujados sobre la esfera (en gris al inicio)
- [x] Girar con el ratón o el dedo y hacer zoom con inercia
- [x] Resaltar el país al pasar el ratón por encima o tocarlo
- [x] Mostrar el nombre del país al seleccionarlo
- [x] Cielo con nubes low-poly flotando alrededor

### Fase 2 — Avión y vuelo ✅
- [x] Modelo del avioncito (low-poly, creado por código o en GLB)
- [x] El avión vuela en arco hasta el país elegido
- [x] La cámara sigue el vuelo suavemente
- [x] Estela y pequeñas animaciones (balanceo, hélice)

### Fase 3 — Misiones ✅
- [x] Sistema de cartas: un personaje, un texto y un objetivo
- [x] Tipos de misión: país, capital, monumento, animal y continente
- [x] Datos de misiones en JSON, fáciles de ampliar
- [x] Validar el acierto y el fallo
- [x] Sistema de pistas progresivas
- [x] Puntuación de estrellas (1 a 3 según las pistas usadas)

### Fase 4 — Mundo Vivo 🌱 ✅
- [x] Transición animada de gris a color en el país acertado
- [x] Generador de detalles por bioma (árboles, cactus, nieve, palmeras)
- [x] Monumentos en miniatura en sus coordenadas reales
- [x] Animalitos con animaciones simples
- [x] Barra de progreso por continente y del mundo entero

### Fase 5 — Menú principal, perfiles por edad y Modo Estudio 🎓 ✅
Esta fase convierte Mundo Vivo en una **plataforma de juegos de geografía** con distintos públicos.

#### 5.1 Menú principal (selector de juegos)
- [x] Una pantalla de inicio sobre el planeta girando, con el logo y un botón grande de **Jugar**
- [x] Una cuadrícula de **tarjetas de juegos**, cada una con su icono, nombre, descripción corta y progreso:
  - 🌱 **Mundo Vivo**: la aventura con cartas (el juego actual)
  - ❓ **Quiz**: preguntas rápidas de países, capitales y banderas
  - 🎓 **Modo Estudio**: práctica para aprender (ver 5.3)
  - 🐾 Rescate de Animales, 📦 Mensajero y 🔍 Detective (Fase 8), que aparecen como "Próximamente" hasta que estén listos
- [x] Un botón ☰ siempre visible en la partida para volver al menú y cambiar de juego sin recargar
- [x] Ajustes: cambiar de jugador y borrar el progreso (el sonido y el idioma, en las Fases 7 y 9)
- [x] Técnica: cada juego es un módulo de `src/modes/` con la forma `{ id, name, start(game), update(dt), stop() }`, y el menú solo llama a `stop()` / `start()`

#### 5.2 Selector de edad ("¿Quién va a jugar?")
Al empezar por primera vez se elige un perfil con 4 tarjetas grandes. Se puede cambiar desde el menú, y cada perfil guarda **su propio progreso**, así pueden jugar varias personas en el mismo dispositivo.

| Perfil | Edad | Contenido | Ayudas | Estilo |
|---|---|---|---|---|
| 🐣 **Peques** | 4–7 | Continentes, animales, países grandes (misiones de dificultad 1) | Voz que lee la carta, pistas automáticas, país marcado enseguida, sin km | Botones enormes, mínimo texto, iconos |
| 🧭 **Exploradores** | 8–12 | El juego actual (dificultad 1–2) | Pistas normales | Actual |
| 🚀 **Aventureros** | 13+ | Todas las misiones, empezando por las de dificultad 2–3 | Las pistas empiezan por la propia; la brújula llega más tarde | Más ágil (vuelo ×2) |
| 🎓 **Estudio** | Adultos / práctica | Abre directamente el Modo Estudio | Configurables | Sobrio y profesional |

#### 5.3 Modo Estudio: aprender de forma fluida y profesional
- [x] **Sin esperas**: la respuesta es instantánea y no hay avión (en Mundo Vivo, el perfil Estudio vuela ×3).
- [x] **Mazos**:
  - Países del mundo, Capitales y Banderas
  - Por continente
  - "Mis fallos"
- [x] **Formas de responder**:
  - Tocar en el mapa
  - Escribir el nombre, con autocompletado
  - Elegir entre 4 opciones
- [x] **Repetición espaciada** (sistema Leitner): lo que fallas vuelve pronto y lo que dominas aparece menos.
- [x] **Tipos de ronda**: Práctica libre (sin fin), Sprint (60 s) y Examen (10, 20 o todos los países, con nota final).
- [x] **Estadísticas**: precisión, racha, tiempo medio por respuesta, progreso por continente e historial.
- [x] **Mapa de dominio**: el planeta se colorea según lo que dominas (rojo → ámbar → verde). Es el "Mundo Vivo" del adulto, donde cada país dominado florece.
- [x] **Interfaz sobria**:
  - Paleta neutra, sin confeti ni personajes
  - Atajos de teclado (Enter para responder, 1–4 para las opciones, Espacio para seguir)
  - Modo oscuro
- [x] **Opciones**:
  - Mostrar u ocultar las fronteras
  - Mostrar los nombres después de responder
  - Un área de toque mayor para los países pequeños
- [x] **Datos necesarios** en `countries.json`:
  - La capital de cada país en español
  - El código ISO-2 para mostrar las banderas (SVG locales)
  - Alias para el autocompletado ("EE. UU." = "Estados Unidos")
  - ⏳ **Pendiente**: marcadores para los microestados (Malta, Singapur, etc.), que no salen en el mapa 1:110m

### Fase 6 — Álbum y colección 📮 ✅
- [x] Pantalla del álbum de postales
- [x] Pegatinas de banderas y animales
- [x] Datos curiosos en cada postal
- [x] Logros ("¡Completaste África!")

### Fase 7 — Pulido y accesibilidad ✨ ✅
- [x] Música y efectos de sonido, con botón de silencio
- [x] Controles táctiles optimizados para móvil (que la carta no tape el planeta)
- [x] Guardado automático de la partida (hecho en la Fase 3)
- [x] Tutorial guiado por un personaje mascota
- [x] Rendimiento: resolución adaptativa (⏳ falta medirlo en un móvil real)
- [x] Textos grandes, buen contraste y opción de leer en voz alta

### Fase 8 — Minijuegos extra 🎮 ✅
Se juegan sobre el mismo planeta, reutilizan su motor y se eligen en el menú principal (Fase 5).
- [x] **🐾 Rescate de Animales**: llevar cada animal a su hábitat (biomas y fauna)
- [x] **📦 Mensajero del Mundo**: entregas contrarreloj con rachas y mejoras del avión
- [x] **🔍 Detective Geográfico**: seguir a un ladrón simpático deduciendo pistas (bandera, idioma, comida, clima)

### Fase 9 — Ideas futuras 🚀
- [ ] Varios idiomas (español, inglés, ...) ⏳ pendiente: hay que extraer todos los textos
- [x] PWA instalable y jugable sin conexión
- [x] Multijugador local por turnos (para jugar en familia)
- [x] Desafío diario
- [x] Modo profesor: crear misiones propias (con exportar e importar)

---

## ✅ Definición de "MVP jugable"
Fases 1 a 4 completas, con al menos **30 misiones** repartidas por los 6 continentes. ✅ **Conseguido**: 32 misiones.
