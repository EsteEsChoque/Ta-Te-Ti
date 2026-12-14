# Tateti multijugador

Requisitos: Node.js 18+.

    npm install
    npm start

Abrí http://localhost:3000. Desde el inicio podés:
- Crear sala online: elegís tamaño y modo. Por defecto es una sala abierta (aparece en la lista para desconocidos); si la desmarcás, solo entra quien tenga el código de 4 letras.
- Unirte a una sala: con el código (botón o Enter) o eligiendo una de las salas abiertas de la lista, sin código.
- Jugar local: dos jugadores en el mismo dispositivo, sin servidor.
- Jugar contra la máquina: fácil, normal o imposible (en 3x3 clásico "imposible" no pierde; en tableros grandes busca pocas jugadas adelante para no trabar la pestaña).

Para probar online solo, abrí dos pestañas. Si cambiás el código del servidor, reinicialo (Ctrl+C y `npm start`).

## Modos
Los modos **límite, mina, bloques, terremoto y fuego se pueden combinar** (cualquier subconjunto, p. ej. `limit+fire`); **clásico y gravedad** van solos. Cada botón de extra (mina/bloque/fuego) es independiente y se puede usar en la misma jugada.
Atajos de combinaciones en la configuración: Caos total, Táctico, Incendio, Sismo y Trampero (se editan en `PRESETS` de `public/app.js`).

- Clásico: elegís una casilla.
- Gravedad: elegís una columna y la pieza cae.
- Piezas limitadas: máximo (tamaño + 1) piezas por jugador; al poner una más, desaparece tu más vieja.
- Minas: una vez por partida escondés una mina junto a tu jugada. Si el rival pone ahí, su pieza explota y pierde el turno.
- Bloques: junto a tu jugada podés poner un bloque 🧱 en una casilla vacía; dura unos turnos y tiene recarga (según el tamaño). Constantes en `game.js`.
- Terremoto: cada pocas jugadas se habilita patear la mesa: en tu turno elegís una dirección (↑↓←→) y todo se desplaza; lo que sale desaparece.
- Fuego: junto a tu jugada podés prender fuego una ficha del rival (cada 5 turnos propios); a los 2 turnos (cuenta cada jugada) se quema y desaparece. Mientras arde sigue contando para ganar. La máquina también lo usa. Constantes: `FIRE_BURN_TURNS`, `FIRE_EVERY_TURNS`.
- Super tateti: 9 tableros de 3x3. Donde jugás define el tablero del rival; si ese tablero ya terminó, elige libre. Gana quien haga 3 tableros en línea; si nadie lo logra, quien ganó más tableros; si igualan, empate.

Tamaños 3x3 / 4x4 / 5x5. En línea para ganar: 3, 4 y 4 (cambiar en `winLenFor` de game.js).

## Tiempo por turno
Al crear una partida (online, local o al cambiarla) elegís: sin tiempo, 1s, 2s, 3s, 4s o 5s por turno. Funciona con todos los modos y tamaños. Si se acaba el tiempo, se juega una casilla al azar por quien tenía el turno. Online lo controla el servidor (con 300 ms de margen por la latencia de red).

## Ajustes (botón ⚙ arriba a la derecha)
- Idioma: Español, English, Português, Français (se detecta el del navegador la primera vez).
- Estilo: Oscuro, Neón, Papel y lápiz, Romano (templo: columnas, estatuas, mármol, números romanos grabados) y Medieval (castillo: muro de piedra, dragones, estandartes, pergamino quemado en los bordes, letra gótica; X = arco y flecha, O = escudo), cada uno con su música. La letra gótica se carga de Google Fonts (necesita internet; sin conexión se usa una letra de respaldo).
- Música: volumen y silencio. Es música generada en el navegador (sin archivos de audio) y cambia de carácter según el estilo. Empieza con el primer clic, porque los navegadores no permiten audio antes.
- Todo se guarda en el navegador. Además, en el menú de fondo aparecen X y O que se desplazan y se desvanecen.

## Personajes
Uno a cada lado del tablero (en pantallas chicas, arriba en las esquinas). Los PNG van en `public/sprites/` con estos nombres: `self-` y `rival-` + `idle`, `win`, `lose`, `obvious`, `confused`, `regret` (`.png`). `win` y `lose` solo salen al terminar la partida (gana uno, pierde el otro); durante el juego las caras cambian al azar. Solo se mueve el sprite entero (respira, cambia de postura, avanza cuando es su turno, estocada al jugar, salta el ganador); las imágenes no se animan por dentro. La lógica está en `public/stage.js` y los estilos en la sección "Arena" de `style.css`.

## Durante la partida
- Arriba siempre figura el tipo de partida (modo, tamaño y cuántas en línea).
- El host (quien creó la sala) puede cambiar modo y tamaño cuando termina la partida o mientras espera rival.
- "Abandonar partida" (con confirmación) o "Volver al menú". Si el rival se va, el que queda pasa a ser host y la sala se reabre.

## Archivos
- public/game.js -> reglas de todos los modos (para agregar un modo nuevo, empezá acá); lo usan el servidor y el modo local del navegador
- server.js -> HTTP + WebSockets, salas; profiles.js -> perfiles, puntaje e historial (archivo JSON)
- public/index.html + style.css + app.js -> cliente web (style.css define los estilos; para agregar uno nuevo, copiá un bloque `[data-theme=...]`)
- public/util.js -> helpers compartidos del cliente (`$`, `el()` para crear elementos, `fill()`, `store`, `signed()`); profile.js (perfil y ranking), chat.js (chat rápido), sw.js (app instalable)
- public/i18n.js -> traducciones (para agregar un idioma, copiá un bloque y sumalo a LANGS)
- public/audio.js (música) y public/bg.js (fondo animado)
- public/stage.js + public/sprites.js (personajes)
- tests: `node test-game.js && node test.js && node test-rooms.js && node test-ai.js && node test-profiles.js && node test-i18n.js` (`test-helpers.js` tiene las utilidades comunes de las pruebas con servidor)

## Si algo no responde
- Cerrá el servidor viejo (Ctrl+C) y volvé a correr `npm start` después de reemplazar los archivos.
- Recargá la página con Ctrl+F5. Abajo de todo tiene que decir `v6`.
- Abrí siempre http://localhost:3000, no el archivo index.html (así solo anda el modo local).


## Publicidad
Se configura en `public/ads.js` (objeto `ADS`): `enabled`, `provider` (`'house'` con anuncios propios o `'adsense'` con `adsenseClient` y `slots`), `rotateMs`. Laterales en pantallas anchas, franja inferior en el resto; discretos (55 % de opacidad), con botón ✕ para ocultarlos en la sesión.
## Revancha, marcador, sonidos y reglas
- **Revancha cambiando de lado:** online y contra la máquina, al aceptar la revancha cada uno juega con la otra ficha (el anfitrión sigue siendo anfitrión).
- **Marcador de la sesión:** victorias / empates / derrotas contra el mismo rival. Se reinicia al entrar un rival nuevo o al volver al menú.
- **Efectos de sonido:** sintetizados en `audio.js` (objeto `Sfx`); volumen propio en Ajustes.
- **Botón "?":** en la partida, muestra la regla del modo en una línea (textos `rule.*` en `i18n.js`).

## Perfiles, ranking y tienda
Cada jugador crea un perfil (nombre de 2 a 14 caracteres, único) y elige su ícono y color. No hay cuentas: el navegador guarda un id y una clave secreta, y el servidor solo guarda el hash de la clave. Perfiles, monedas, inventario, puntaje (Elo, arranca en 1000), historial (últimas 30) y ranking se guardan en `data/players.json` (carpeta configurable con `DATA_DIR`). Solo puntúan las partidas online entre dos jugadores con perfil; irse en plena partida cuenta como derrota. **En hostings con disco efímero (Render gratis, etc.) el archivo se pierde al reiniciar**: usá un disco persistente o apuntá `DATA_DIR` a uno. Prueba: `node test-profiles.js`.

**Monedas y tienda:** se arranca con 50 🪙 y se ganan jugando online con perfil (20 por ganar, 8 por empatar, 5 por perder; 15 si el rival abandona). Con ellas se compran, en la pestaña de tienda del perfil, íconos bloqueados, **marcos** (borde del ícono), **decoraciones del nombre** (símbolos y estilos de texto) y **estandartes** (cinta de color detrás del nombre). Todo se ve también en el ranking y en la partida. El servidor valida cada compra y cada ítem equipado. El catálogo y los precios están en `public/catalog.js`, y las recompensas en `REWARD` del mismo archivo.

## IA "imposible"
Busca varias jugadas hacia adelante (minimax con poda alfa-beta y profundización por tiempo, `public/ai.js`) y **usa todos los elementos del modo**: patea la mesa (terremoto) cuando le conviene o gana con la patada, pone minas (también como trampa sobre su propia casilla de victoria), coloca bloqueos donde el rival necesita jugar, prende fuego a las fichas más valiosas del rival y tiene en cuenta que sus piezas más viejas desaparecen en el modo límite. No hace trampa: no mira tu mina escondida. En 3×3 clásico sigue siendo imbatible (búsqueda exacta). Piensa en un Worker hasta ~1,1 s (con tiempo por turno, hasta el 70 % de la espera) y siempre respeta ese presupuesto. Fácil y normal no cambiaron. Prueba: `node test-ai.js`.

## Chat rápido
En partidas online aparece el botón 💬: 8 frases y 12 emojis predefinidos (sin texto libre, así no hay insultos ni spam), traducidos al idioma de quien los recibe. El servidor solo reenvía ids de una lista fija y limita el ritmo (1 cada 0,6 s). Se puede silenciar al rival desde el mismo panel.

## App instalable (PWA)
La página se puede instalar como app: en Chrome/Edge/Android aparece "Instalar" (o "Agregar a pantalla de inicio"); en iPhone, Compartir → "Agregar a inicio". Funciona en pantalla completa y, sin conexión, permite jugar local y contra la máquina (el online necesita internet). Requiere HTTPS (o localhost). Archivos: `manifest.webmanifest`, `sw.js` (red primero, cache de respaldo; si cambiás archivos se actualizan solos) e `icons/`.

## Reconexión
Si un jugador pierde la conexión o cierra/recarga la página en plena partida online, el servidor le reserva el lugar 60 s (`AWAY_MS` en `server.js`) y el rival ve "esperando que vuelva". Al volver (la página lo reintenta sola) retoma la misma partida con un token guardado en esa pestaña. Si usa "Abandonar", el lugar se libera de inmediato.

## Servidor en tu PC con la página en Vercel
Ver `SERVIDOR-EN-MI-PC.md` (túneles, `?server=`, `ALLOWED_ORIGINS`, `/health`).

### Ver la base de datos
`node ver-datos.js` (resumen), `node ver-datos.js --vivo` (se actualiza solo) o `--json`. Nunca muestra las claves secretas.
