// Tateti: lógica del cliente (pantallas, conexión, tablero, ajustes).
const t = (k, v) => I18N.t(k, v);
const TIMES = (window.Game && Game.TIMES) || [0, 1, 2, 3, 4, 5];
const AI_DIFFS = (window.Game && Game.AI_DIFFS) || ['easy', 'normal', 'impossible'];

// ---------- Preferencias guardadas en el navegador ----------
const THEMES = ['dark', 'neon', 'paper', 'roman', 'medieval'];
const prefs = {
  lang: store.get('lang', I18N.detect()),
  theme: store.get('theme', 'dark'),
  vol: store.get('vol', 50),
  sfx: store.get('sfx', 70),
  muted: store.get('muted', false),
};
if (!I18N.has(prefs.lang)) prefs.lang = 'es';
if (!THEMES.includes(prefs.theme)) prefs.theme = 'dark';

const isSuperGame = g => !!(g && (g.isSuper || g.size === 'super' || g.mode === 'super'));
const gridSizeOf = g => (g && g.gridSize) || (typeof g?.size === 'number' ? g.size : 3);
const sizeLabel = (mode, size) => (size === 'super' || mode === 'super') ? '3x3x3' : `${size}x${size}`;
const modeName = key => String(key).split('+').map(k => t('mode.' + k)).join(' + ');
const modeDesc = (key, size) => { const n = typeof size === 'number' ? size : 3; return String(key).split('+').map(k => t('rule.' + k, { k: Game.winLenFor(n), n: n + 1 })).join(' '); };
const hasMode = (g, m) => (g.modes || String(g.mode).split('+')).includes(m);
const otherSym = s => (s === 'X' ? 'O' : 'X');
const errText = code => { const s = t('err.' + code); return s === 'err.' + code ? code : s; };

const BOARD_CHOICES = [3, 4, 5, 'super'];
const GRID_MODE_KEYS = ((window.Game && Game.MODES) || ['classic', 'gravity', 'limit', 'mine', 'blocks', 'earthquake'])
  .filter(m => m !== 'super');

// ---------- Helpers compartidos de UI y estado ----------
let ws = null, you = null, last = null, inRoom = false;
let local = false, lg = null, localCfg = null;
let aiMode = false, aiSide = 'O', aiDiff = 'impossible', aiTimer = null, aiSwapped = false, aiToken = 0, aiPly = 0;
let tally = { me: 0, rival: 0, draws: 0 }, tallyGame = null;   // marcador de la sesión (local / máquina)
let placing = null, pending = {};   // acciones extra (mina, bloque, fuego): cuál se está eligiendo / casillas ya elegidas por modo
let listTimer = null, roomsCache = null;
let builtKey = null;
const cells = [];

// Acción extra opcional junto a la jugada: campo del mensaje, emoji de la casilla elegida y de qué ficha se trata.
const EXTRA = { mine: { field: 'mine', icon: '💣', k: 'mine' }, fire: { field: 'ignite', icon: '', k: 'fire' }, blocks: { field: 'block', icon: '🧱', k: 'block' } };
function clearAction() { placing = null; pending = {}; }
const extrasOf = g => (g.modes || String(g.mode).split('+')).filter(m => EXTRA[m]);
function rerender() {
  if (local) renderLocal();
  else if (last) render(last);
}
function fillButtons(box, items, htmlFn, isOn, onSelect) {
  fill(box, items.map(item => el('button', { html: htmlFn(item), class: isOn(item) ? 'on' : '', onclick: () => onSelect(item) })));
}

// ---------- Pantallas ----------
const SCREENS = ['home', 'setup', 'joinScr', 'game', 'profileScr', 'rankScr'];
let currentScreen = null;
function show(name) {
  if (name === currentScreen) return;
  currentScreen = name;
  SCREENS.forEach(n => $(n).classList.toggle('hidden', n !== name));
  document.body.classList.toggle('ingame', name === 'game');
  document.body.dataset.screen = name;
  window.scrollTo(0, 0);
  Background.setActive(name !== 'game');
  showError('');
}

function showError(text, sticky) {
  $('error').textContent = text || '';
  if (text && !sticky) setTimeout(() => { if ($('error').textContent === text) $('error').textContent = ''; }, 3500);
}
window.addEventListener('error', e => showError(t('net.generic', { m: e.message }), true));
window.addEventListener('unhandledrejection', e => showError(t('net.generic', { m: (e.reason && e.reason.message) || e.reason }), true));

// ---------- Selector de modo / tamaño / tiempo / IA ----------
let pick = Object.assign({ mode: 'classic', size: 3, time: 0, aiDiff: 'impossible' }, store.get('pick', {}));
if (pick.mode === 'super') { pick.size = 'super'; pick.mode = 'classic'; }
pick.mode = Game.normModes(pick.mode).join('+');
let lastToggled = pick.mode.split('+')[0];   // modo cuya regla se muestra al elegir
if (!BOARD_CHOICES.includes(pick.size)) pick.size = 3;
if (!TIMES.includes(pick.time)) pick.time = 0;
if (!AI_DIFFS.includes(pick.aiDiff)) pick.aiDiff = 'impossible';
let setupFor = 'online'; // 'online' | 'local' | 'ai' | 'reconfig'

const PRESETS = [
  { id: 'chaos', mode: 'limit+mine+blocks+earthquake+fire' },
  { id: 'tactic', mode: 'mine+blocks' },
  { id: 'fire', mode: 'limit+fire' },
  { id: 'quake', mode: 'mine+earthquake' },
  { id: 'trap', mode: 'blocks+fire' },
];
function renderSetup() {
  const showAi = setupFor === 'ai' || (setupFor === 'reconfig' && aiMode);
  const aiRow = $('aiDiffs');
  const aiLabel = aiRow ? aiRow.previousElementSibling : null;
  if (aiRow) aiRow.classList.toggle('hidden', !showAi);
  if (aiLabel) aiLabel.classList.toggle('hidden', !showAi);
  if (aiRow && showAi) {
    fillButtons(aiRow, AI_DIFFS, d => t('ai.' + d), d => pick.aiDiff === d, d => { pick.aiDiff = d; savePick(); renderSetup(); });
  }

  const sizesEl = $('sizes');
  sizesEl.classList.remove('disabled');
  fillButtons(
    sizesEl,
    BOARD_CHOICES,
    c => c === 'super' ? modeName('super') : `${c}x${c}`,
    c => pick.size === c,
    c => { pick.size = c; savePick(); renderSetup(); }
  );

  const displaySize = pick.size === 'super' ? 3 : pick.size;
  // Atajos: combinaciones listas para usar.
  const presetsEl = $('presets');
  fill(presetsEl, PRESETS.map(p => el('button', {
    type: 'button', class: 'pill', title: modeName(p.mode), 'aria-pressed': String(pick.mode === p.mode),
    onclick: () => { pick.mode = p.mode; lastToggled = p.mode.split('+')[0]; savePick(); renderSetup(); },
  }, t('preset.' + p.id))));
  const modesEl = $('modes');
  modesEl.classList.remove('disabled');
  fillButtons(
    modesEl,
    GRID_MODE_KEYS,
    k => modeName(k),
    k => pick.mode.split('+').includes(k),
    k => {
      // Clásico y gravedad van solos; el resto se combina (si no queda ninguno, vuelve a clásico).
      let cur = pick.mode.split('+');
      if (Game.BASE_MODES.includes(k)) cur = [k];
      else {
        cur = cur.filter(m => !Game.BASE_MODES.includes(m));
        cur = cur.includes(k) ? cur.filter(m => m !== k) : [...cur, k];
      }
      pick.mode = Game.normModes(cur).join('+');
      lastToggled = pick.mode.includes(k) ? k : pick.mode.split('+')[0];
      savePick(); renderSetup();
    }
  );

  if (!pick.mode.split('+').includes(lastToggled)) lastToggled = pick.mode.split('+')[0];
  const pre = PRESETS.find(p => p.mode === pick.mode);
  $('modeDesc').textContent = pre ? modeName(pre.mode) : modeDesc(lastToggled, displaySize);

  fillButtons(
    $('times'),
    TIMES,
    n => n === 0 ? t('time.none') : t('time.n', { n }),
    n => pick.time === n,
    n => { pick.time = n; savePick(); renderSetup(); }
  );

  $('setupTitle').textContent = t('setup.t.' + setupFor);
  $('setupGo').textContent = t('setup.go.' + setupFor);
}
const savePick = () => store.set('pick', pick);

function openSetup(kind) {
  setupFor = kind;
  if (kind === 'reconfig' && last) {
    const wasSuper = isSuperGame(last.game);
    pick = {
      mode: Game.normModes(last.game.mode).join('+'),
      size: wasSuper ? 'super' : gridSizeOf(last.game),
      time: last.game.timeLimit || 0,
      aiDiff: aiMode ? aiDiff : pick.aiDiff,
    };
  }
  $('pubRow').classList.toggle('hidden', kind !== 'online');
  renderSetup();
  show('setup');
}

// ---------- Conexión (online) ----------
function clearAiTimer() { aiToken++; if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; } }
function stopListing() { clearInterval(listTimer); listTimer = null; }
function closeSocket() {
  clearAiTimer();
  stopListing();
  if (ws) { ws.onclose = null; ws.onerror = null; try { ws.close(); } catch { /* ya cerrado */ } }
  ws = null; inRoom = false;
}

// ---------- Reconexión: si se cae la conexión o se cierra la pestaña, se puede volver a la misma partida ----------
const SESS = 'tateti.session';
const getSession = () => { try { return JSON.parse(sessionStorage.getItem(SESS)); } catch { return null; } };
const setSession = v => { try { if (v) sessionStorage.setItem(SESS, JSON.stringify(v)); else sessionStorage.removeItem(SESS); } catch { /* sin almacenamiento */ } };
let resuming = false, resumeTimer = null, resumeSince = 0, awayEnd = 0;
function resumeSession() {
  const sess = getSession();
  if (!sess) { resuming = false; return; }
  if (!resuming) { resuming = true; resumeSince = Date.now(); }
  showError(t('net.resuming'), true);
  connect(() => sendMsg({ type: 'resume', code: sess.code, token: sess.token }));
}
function giveUpResume() {
  clearTimeout(resumeTimer);
  leaveGame();
  showError(t('err.RESUME_FAILED'));
}
function retryResume() {
  clearTimeout(resumeTimer);
  if (Date.now() - resumeSince > 65000) return giveUpResume();   // el servidor espera 60 s
  resumeTimer = setTimeout(resumeSession, 2000);
}

// Dirección del servidor online: ?server=... (se recuerda) > Ajustes > config.js > el mismo sitio de la página.
// Acepta https://x, wss://x, http://x, ws://x o solo "x".
function wsUrl(raw) {
  const s = String(raw || '').trim().replace(/\/+$/, '');
  if (!s) return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`;
  if (/^wss?:\/\//i.test(s)) return s;
  if (/^https?:\/\//i.test(s)) return s.replace(/^http/i, 'ws');
  return `${location.protocol === 'http:' ? 'ws' : 'wss'}://${s}`;
}
const queryServer = new URLSearchParams(location.search).get('server');
if (queryServer !== null) { store.set('server', queryServer); history.replaceState(null, '', location.pathname); }
const serverAddress = () => store.get('server', '') || (window.TATETI && TATETI.server) || '';

function connect(onOpen) {
  closeSocket();
  if (location.protocol === 'file:') return showError(t('net.file'), true);
  const sock = new WebSocket(wsUrl(serverAddress()));
  ws = sock;
  let opened = false;
  sock.onopen = () => { opened = true; if (window.Profile) Profile.hello(); onOpen(); };
  sock.onmessage = e => handle(JSON.parse(e.data));
  sock.onclose = () => {
    if (ws !== sock) return;
    if (!local && getSession() && (inRoom || resuming)) {     // conexión perdida en plena partida: reintentar
      if (!resuming) { resuming = true; resumeSince = Date.now(); }
      showError(t('net.resuming'), true);
      inRoom = false;
      return retryResume();
    }
    showError(t(opened ? 'net.lost' : 'net.fail'));
  };
}
function withSocket(fn) { if (ws && ws.readyState === 1) fn(); else connect(fn); }
const sendMsg = m => ws && ws.readyState === 1 && ws.send(JSON.stringify(m));

function handle(m) {
  if (m.type === 'error') {
    if (m.error === 'RESUME_FAILED') return giveUpResume();
    showError(errText(m.error));
    if (!inRoom) sendMsg({ type: 'list' });
    return;
  }
  if (m.type === 'profile' || m.type === 'leaderboard') return window.Profile && Profile.handle(m);
  if (m.type === 'chat') return window.Chat && Chat.receive(m);
  if (m.type === 'rooms') { roomsCache = m.rooms; return renderRooms(m.rooms); }
  if (m.type === 'state') {
    inRoom = true; stopListing(); m.recvAt = performance.now();
    if (m.token && m.code) setSession({ code: m.code, token: m.token });
    if (resuming) { resuming = false; showError(''); }
    render(m);
  }
}

// ---------- Lista de salas abiertas ----------
function renderRooms(list) {
  const box = $('roomList');
  if (!list || !list.length) return fill(box, el('p', null, t(list ? 'join.none' : 'join.searching')));
  fill(box, list.map(r => {
    const sup = r.size === 'super' || r.mode === 'super';
    const win = sup ? '' : ` · ${t('meta.line', { s: '', k: r.winLen }).replace(/^\s*·\s*/, '')}`;
    const time = r.time ? ` · ⏱ ${t('time.n', { n: r.time })}` : '';
    return el('button', { onclick: () => joinRoom(r.code) },
      `${modeName(r.mode)} ${sizeLabel(r.mode, r.size)}${win}${time}`, el('small', null, modeDesc(r.mode, sup ? 3 : r.size)));
  }));
}
function openJoin() {
  $('joinCode').value = '';
  roomsCache = null; renderRooms(null);
  show('joinScr');
  local = false; aiMode = false;
  withSocket(() => sendMsg({ type: 'list' }));
  stopListing();
  listTimer = setInterval(() => sendMsg({ type: 'list' }), 3000);
}
function joinRoom(code) { local = false; aiMode = false; withSocket(() => sendMsg({ type: 'join', code })); }

// ---------- Tiempo por turno ----------
let deadline = null, timerLimit = 0;
// Cuenta regresiva 3-2-1-OX al empezar una partida con tiempo (el servidor usa la misma duración).
const COUNT_MS = 3200;
let startAt = 0, cdShown = '';          // startAt: instante (performance.now) en que termina; 0 = sin cuenta
const counting = () => startAt > performance.now();
function setDeadline(ms, limit) {
  deadline = ms == null ? null : performance.now() + ms;
  timerLimit = limit || 0;
  updateTimer();
}
function updateTimer() {
  const box = $('timer');
  const hasClock = !!(last && last.game && last.game.timeLimit);
  if (!hasClock) { box.classList.add('hidden'); box.style.visibility = ''; return; }
  box.classList.remove('hidden');
  if (deadline == null || !timerLimit) { box.style.visibility = 'hidden'; return; }
  box.style.visibility = 'visible';
  const rem = Math.min(timerLimit * 1000, Math.max(0, deadline - performance.now()));   // durante la cuenta se ve el tiempo completo
  $('timerBar').style.width = Math.min(100, (rem / (timerLimit * 1000)) * 100) + '%';
  $('timerText').textContent = `⏱ ${(rem / 1000).toFixed(1)}s`;
  box.classList.toggle('low', rem <= timerLimit * 340);
}
function updateCountdown() {
  const box = $('countdown'), r = startAt - performance.now();
  if (r <= 0 || $('game').classList.contains('hidden')) {
    if (cdShown) { cdShown = ''; box.classList.add('hidden'); if (last && !$('game').classList.contains('hidden')) rerender(); }
    return;
  }
  const step = r > 2400 ? '3' : r > 1600 ? '2' : r > 800 ? '1' : 'OX';
  if (step === cdShown) return;
  cdShown = step;
  box.innerHTML = step === 'OX' ? '<span class="o">O</span><span class="x">X</span>' : step;
  box.classList.toggle('ox', step === 'OX');
  box.classList.remove('hidden', 'pop'); void box.offsetWidth; box.classList.add('pop');
  Sfx.play(step === 'OX' ? 'go' : 'tick');
}
function updateAway() {
  if (!awayEnd) return;
  const txt = t('status.rivalAway', { n: Math.max(0, Math.ceil((awayEnd - performance.now()) / 1000)) });
  if ($('status').textContent !== txt) $('status').textContent = txt;
}
setInterval(() => {
  updateTimer();
  updateCountdown();
  updateAway();
  if (local && deadline != null && performance.now() >= deadline) localTimeout();
}, 50);

function localTimeout() {
  deadline = null;
  if (!lg || lg.winner || lg.draw || (aiMode && lg.turn === aiSide)) return;
  Game.playTimeout(lg);
  clearAction();
  afterLocalMove();
}

// ---------- Acciones (online, local o vs. máquina) ----------
const isAiTurn = () => !!(local && aiMode && lg && !lg.winner && !lg.draw && lg.turn === aiSide);

// Cuánto se "piensa" la máquina (ms). Con tiempo por turno: (límite - 1) s, o sea 0 con 1 s, 1 s con 2 s, 2 s con 3 s…
// Sin tiempo: al azar entre 1 y 2 s, y a medida que avanza la partida tarda un poco más.
function aiDelay() {
  const wait = Math.max(0, startAt - performance.now());   // si sigue la cuenta regresiva, espera a que termine
  if (lg.timeLimit) return wait + (lg.timeLimit - 1) * 1000;
  const grow = Math.min(2, Math.max(0, aiPly - 3) * 0.2);
  return wait + Math.round((1 + Math.random() + grow) * 10) * 100;
}

// Tiempo máximo que la máquina puede dedicar a pensar: casi todo el tiempo que va a esperar igual (sin pasarse).
function aiThinkMs() {
  if (lg.timeLimit) return Math.max(120, (lg.timeLimit - 1) * 700);
  return 1100;
}

// El cálculo corre en un Worker (si el navegador lo permite) para no frenar el audio.
let aiWorker = null, aiWorkerOk = typeof Worker !== 'undefined', aiReq = 0;
function thinkAi(game, sym, diff, ms, done) {
  if (aiWorkerOk) {
    try {
      if (!aiWorker) {
        aiWorker = new Worker('aiworker.js');
        aiWorker.onerror = () => { aiWorkerOk = false; aiWorker = null; };
      }
      const id = ++aiReq;
      aiWorker.onmessage = e => { if (e.data.id === id) done(e.data.move); };
      aiWorker.postMessage({ id, game, sym, diff, ms });
      return;
    } catch { aiWorkerOk = false; }
  }
  setTimeout(() => done(Game.chooseAiMove(game, sym, diff, ms)), 0);
}

function scheduleAiMove() {
  clearAiTimer();
  if (!isAiTurn() || typeof Game.chooseAiMove !== 'function') return;
  const token = ++aiToken, game = lg;
  let move, ready = false, waited = false;
  const apply = () => {
    if (!ready || !waited || token !== aiToken || lg !== game || !isAiTurn()) return;
    if (!move) return;
    // La máquina puede patear la mesa antes de jugar (modo terremoto) y usar mina / bloque / fuego junto a la pieza.
    const { shift, ...mv } = move;
    if (shift && !Game.shiftBoard(lg, aiSide, shift).ok) return;
    if (lg.winner || lg.draw || (mv.index !== undefined && Game.play(lg, aiSide, mv).ok)) {
      aiPly++;
      clearAction();
      afterLocalMove();
    }
  };
  aiTimer = setTimeout(() => { aiTimer = null; waited = true; apply(); }, aiDelay());
  thinkAi(JSON.parse(JSON.stringify(lg)), aiSide, aiDiff, aiThinkMs(), m => { move = m; ready = true; apply(); });
}

function initLocalGame(config) {
  lg = Game.newGame(config);
  aiPly = 0;
  startAt = lg.timeLimit ? performance.now() + COUNT_MS : 0;
  localCfg = { mode: lg.mode, size: lg.size, boardType: lg.isSuper ? 'super' : 'grid', time: lg.timeLimit };
  clearAction();
  builtKey = null;
  afterLocalMove();
}

function act(msg) {
  if (!local) return sendMsg(msg);
  if ((msg.type === 'move' || msg.type === 'shift') && counting()) return;
  if (msg.type === 'move') {
    if (isAiTurn()) return;
    const r = Game.play(lg, lg.turn, msg);
    if (!r.ok) return showError(errText(r.error));
    afterLocalMove();
  } else if (msg.type === 'shift') {
    if (isAiTurn()) return;
    const r = Game.shiftBoard(lg, lg.turn, msg.dir);
    if (!r.ok) return showError(errText(r.error));
    renderLocal();
  } else if (msg.type === 'rematch') {
    clearAiTimer();
    if (aiMode) { aiSide = otherSym(aiSide); aiSwapped = true; }   // revancha cambiando de lado
    initLocalGame(localCfg);
  }
}
function afterLocalMove() {
  clearAiTimer();
  if (lg.timeLimit && !lg.winner && !lg.draw && !isAiTurn()) setDeadline(Math.max(0, startAt - performance.now()) + lg.timeLimit * 1000, lg.timeLimit);
  else setDeadline(null, 0);
  renderLocal();
  scheduleAiMove();
}
function countLocal() {
  if (!lg || !(lg.winner || lg.draw) || tallyGame === lg) return;
  tallyGame = lg;
  if (lg.draw) tally.draws++;
  else if (aiMode ? lg.winner !== aiSide : lg.winner === 'X') tally.me++;
  else tally.rival++;
}
function renderLocal() {
  countLocal();
  const viewer = aiMode ? otherSym(aiSide) : lg.turn;
  const g = Game.viewFor(lg, viewer);
  if (!aiMode) g.myMine = null;
  render({ you: viewer, code: null, game: g, opponentConnected: true, isHost: true, public: false, timer: null,
    notice: aiMode && aiSwapped && (lg.board || lg.subs.flat()).filter(Boolean).length <= 1 ? 'SWAPPED' : null, tally: { ...tally } });
}
function startLocal(config, opts = {}) {
  if (typeof Game === 'undefined') return showError(t('net.nogame'), true);
  closeSocket();
  local = true;
  aiMode = !!opts.ai;
  aiSide = opts.aiSide || 'O';
  aiSwapped = false;
  if (!opts.keepTally) { tally = { me: 0, rival: 0, draws: 0 }; tallyGame = null; }
  aiDiff = AI_DIFFS.includes(opts.aiDiff) ? opts.aiDiff : 'impossible';
  initLocalGame(config);
}
function tryLeave() {
  leaveGame();
}
function leaveGame() {
  if (inRoom) sendMsg({ type: 'leave' });   // salir a propósito: el rival no espera que vuelvas
  setSession(null); resuming = false; clearTimeout(resumeTimer);
  closeSocket();
  local = false; aiMode = false; lg = null; last = null; builtKey = null; sfxPrev = null; Music.setPace(0); startAt = 0;
  tally = { me: 0, rival: 0, draws: 0 }; tallyGame = null;
  clearAction(); setDeadline(null, 0);
  if (window.Stage) Stage.reset();
  show('home');
}

// ---------- Tablero ----------
function makeCellButton(mode, onClick, onHover) {
  const hover = mode === 'gravity' && onHover;
  return el('button', { class: 'cell', onclick: onClick, onmouseenter: hover && (() => onHover(true)), onmouseleave: hover && (() => onHover(false)) });
}

function build(game) {
  const sup = isSuperGame(game);
  const gSize = gridSizeOf(game);
  const key = `${sup ? 'super' : 'grid'}:${game.mode}:${gSize}`;
  if (key === builtKey) return;
  builtKey = key;
  const board = $('board');
  board.innerHTML = '';
  cells.length = 0;
  board.className = sup ? 'super' : '';

  if (sup) {
    board.style.gridTemplateColumns = 'repeat(3, minmax(0, 1fr))';
    board.style.setProperty('--n', 9);
    for (let b = 0; b < 9; b++) {
      const sub = el('div', { class: 'sub' });
      cells[b] = [];
      for (let i = 0; i < 9; i++) {
        const c = makeCellButton(game.mode, () => onCell(i, b), on => hoverCol(i % 3, on, b));
        sub.appendChild(c);
        cells[b][i] = c;
      }
      board.appendChild(sub);
    }
  } else {
    board.style.gridTemplateColumns = `repeat(${gSize}, minmax(0, 1fr))`;
    board.style.setProperty('--n', gSize);
    for (let i = 0; i < gSize * gSize; i++) {
      const c = makeCellButton(game.mode, () => onCell(i), on => hoverCol(i % gSize, on));
      board.appendChild(c);
      cells[i] = c;
    }
  }
}

function hoverCol(col, on, sub) {
  const arr = sub === undefined ? cells : cells[sub];
  const n = sub === undefined ? gridSizeOf(last.game) : 3;
  if (arr) for (let r = 0; r < n; r++) arr[r * n + col].classList.toggle('colhover', on);
}

function onCell(i, sub) {
  if (isAiTurn()) return;
  const pos = sub !== undefined ? { board: sub, index: i } : i;
  if (placing) { pending[placing] = pos; placing = null; return rerender(); }
  const msg = { type: 'move', index: i };
  if (sub !== undefined) msg.board = sub;
  for (const [m, p] of Object.entries(pending)) msg[EXTRA[m].field] = p;
  pending = {};
  act(msg);
}

function metaText(game) {
  const sup = isSuperGame(game);
  const gSize = gridSizeOf(game);
  const parts = [sup ? t('meta.super') : t('meta.line', { s: `${gSize}x${gSize}`, k: game.winLen })];
  if (sup && game.mode && game.mode !== 'classic') parts.push(modeName(game.mode));
  if (aiMode) parts.push(t('ai.' + aiDiff));
  if (game.timeLimit) parts.push(t('meta.time', { n: game.timeLimit }));
  return parts.join(' · ');
}

function statusText(state, xs, os, aiThinking, myTurn) {
  const { game, opponentConnected } = state;
  const sup = isSuperGame(game);
  const byCount = game.reason === 'count';
  if (!opponentConnected) return state.awayMs > 0 ? t('status.rivalAway', { n: Math.ceil(state.awayMs / 1000) }) : t(state.public ? 'status.waitPublic' : 'status.waitCode');
  if (game.winner) {
    if (!local || aiMode) return t(game.winner === you ? (byCount ? 'status.wonCount' : 'status.won') : (byCount ? 'status.lostCount' : 'status.lost'), { x: xs, o: os });
    return t(byCount ? 'status.localWonCount' : 'status.localWon', { p: game.winner, x: xs, o: os });
  }
  if (game.draw) return sup ? t('status.drawSuper', { x: xs, o: os }) : t('status.draw');
  if (aiThinking) return t('status.turnAi');
  if (game.turn !== you) return t('status.turnRival');
  let s = local ? t('status.turnOf', { p: you }) : t('status.turnYou', { p: you });
  if (sup) s += t(game.active === null ? 'status.pickAny' : 'status.pickSub');
  if (game.mode === 'gravity') s += t('status.pickCol');
  return s;
}

function eventText(game) {
  const ev = game.lastEvent, evs = [];
  if (ev) {
    if (ev.type === 'earthquake') evs.push(t('event.earthquake', { dir: t('dir.' + ev.dir) }));
    else if (ev.type === 'burned') evs.push(t('event.burned'));
    else if (ev.type === 'ignite') evs.push(local && !aiMode ? t('event.igniteLocal', { p: ev.victim }) : t(ev.victim === you ? 'event.igniteRival' : 'event.igniteMe'));
    else if (aiMode) evs.push(t(ev.victim === you ? 'event.boomMe' : 'event.boomRival'));
    else evs.push(local ? t('event.boomLocal', { p: ev.victim }) : t(ev.victim === you ? 'event.boomMe' : 'event.boomRival'));
  }
  if (game.timedOut) evs.push(local ? t('event.timeoutLocal', { p: game.timedOut }) : t(game.timedOut === you ? 'event.timeoutMe' : 'event.timeoutRival'));
  return evs.join(' ');
}

function paintCell(c, { val, isMine, isPending, pendIcon, isBoom, isWin, isLast, isOld, blk, fire, free, canAct, n }) {
  let txt = val || '';
  let cls = 'cell' + (val ? ' ' + val : '');
  if (!val) {
    if (isMine) { txt = '💣'; cls += ' mine'; }
    else if (isPending) { txt = pendIcon; cls += ' pending'; }
    if (isBoom) { txt = '💥'; cls += ' boom'; }
    if (blk) { txt = '🧱'; cls += ' blocked' + (blk.turnsLeft <= 1 ? ' fading' : ''); }
  }
  if (isPending && val) cls += ' target';
  if (fire) cls += ' burning b' + fire.turnsLeft;
  if (isWin) cls += ' win';
  if (isLast && val) cls += ' last';
  if (isOld) cls += ' old';
  c.textContent = txt;
  if (n) c.appendChild(el('i', { class: 'cnt' }, n));
  c.className = cls;
  c.disabled = !(canAct && free);
}

// ---------- Efectos de sonido: se deducen de lo que cambió entre un estado y el siguiente ----------
let sfxPrev = null;
function sfxCue(game) {
  const mv = game.lastMove == null ? '' : JSON.stringify(game.lastMove);
  const ev = game.lastEvent ? JSON.stringify(game.lastEvent) : '';
  const over = game.winner ? game.winner : game.draw ? 'D' : '';
  const cur = { mv, ev, over, blocks: (game.blocks || []).length };
  const prev = sfxPrev;
  sfxPrev = cur;
  if (!prev || !mv || (prev.mv === mv && prev.ev === ev && prev.over === over)) return;   // sin cambios o partida nueva
  const moved = prev.mv !== mv, evType = game.lastEvent && ev !== prev.ev ? game.lastEvent.type : null;
  const mover = over ? game.turn : otherSym(game.turn);
  if (moved && evType !== 'explosion') Sfx.play('place' + mover);
  if (evType) Sfx.play({ explosion: 'explosion', ignite: 'ignite', burned: 'burned', earthquake: 'quake' }[evType], moved && evType !== 'explosion' ? 0.12 : 0);
  if (moved && cur.blocks > prev.blocks) Sfx.play('block', 0.08);
  if (over && prev.over !== over) {
    Sfx.play(over === 'D' ? 'draw' : (local && !aiMode) || over === you ? 'win' : 'lose', 0.25);
  }
}

function render(state) {
  last = state;
  const { code, game, opponentConnected } = state;
  const sup = isSuperGame(game);
  const gSize = gridSizeOf(game);
  you = state.you;
  awayEnd = state.awayMs > 0 ? (state.recvAt || performance.now()) + state.awayMs : 0;
  if (!local) startAt = state.timer && state.timer.startsInMs > 0 ? (state.recvAt || performance.now()) + state.timer.startsInMs : 0;
  Music.setPace(game.timeLimit);
  sfxCue(game);
  const over = !!(game.winner || game.draw);
  const aiThinking = isAiTurn();
  const myTurn = opponentConnected && !over && !aiThinking && !counting() && game.turn === you;

  const cdEl = $('mineCooldown');
  if (cdEl) {
    const cdLeft = (game.mineCooldown && game.mineCooldown[you]) || 0;
    const showCd = hasMode(game, 'mine') && sup;
    cdEl.classList.toggle('hidden', !showCd);
    cdEl.textContent = showCd
      ? (cdLeft > 0 ? t('mine.cooldown', { n: cdLeft }) : t('mine.available'))
      : '';
  }

  show('game');
  if (!local) {
    const age = performance.now() - (state.recvAt || performance.now());
    setDeadline(state.timer ? state.timer.remainingMs - age : null, state.timer ? state.timer.limit : 0);
  }
  $('codeLabel').textContent = local ? (aiMode ? t('room.ai') : t('room.local')) : t('room.label');
  $('codeText').textContent = local ? '' : code;
  $('codeExtra').textContent = local ? '' : `· ${t(state.public ? 'room.open' : 'room.private')}${state.isHost ? ' · ' + t('room.host') : ''}`;
  if (!state.tick) $('notice').textContent = state.notice ? t('notice.' + state.notice, { s: state.you }) : '';
  $('game').dataset.mode = game.mode;
  $('game').dataset.modes = (game.modes || [game.mode]).join(' ');
  $('game').dataset.board = sup ? 'super' : 'grid';
  build(game);

  renderExtras(game, myTurn);

  $('modeName').textContent = sup ? `${modeName('super')} · ${modeName(game.mode)}` : modeName(game.mode);
  $('modeName').style.fontSize = game.modes && game.modes.length > 2 ? '14px' : (game.modes && game.modes.length > 1 ? '16px' : '');
  $('modeMeta').textContent = metaText(game);
  $('rules').textContent = modeDesc(game.mode, gSize) + (sup ? ' ' + t('rule.super') + (hasMode(game, 'earthquake') ? ' ' + t('rule.quakeSuper') : '') : '') + (local && !aiMode && hasMode(game, 'mine') ? ' ' + t('mine.localNote') : '');
  $('helpBtn').setAttribute('aria-label', t('rules.title'));
  const tl = state.tally, total = tl ? tl.me + tl.rival + tl.draws : 0;
  const [n1, n2] = local && !aiMode ? ['X', 'O'] : [t('tally.you'), t(local ? 'tally.machine' : 'tally.rival')];
  const dl = !local && typeof state.delta === 'number' ? t('prof.delta', { d: signed(state.delta) }) + (state.coins ? ` · +${state.coins} 🪙` : '') : '';
  $('tally').textContent = [total ? `${n1} ${tl.me} · ${t('tally.draws')} ${tl.draws} · ${n2} ${tl.rival}` : '', dl].filter(Boolean).join(' · ');
  if (window.Profile) Profile.names(local ? null : state);
  if (window.Chat) Chat.toggle(!local && opponentConnected);

  const xs = sup ? game.subWinner.filter(w => w === 'X').length : 0;
  const os = sup ? game.subWinner.filter(w => w === 'O').length : 0;
  $('score').textContent = sup ? t('score', { x: xs, o: os }) : '';
  $('status').textContent = statusText(state, xs, os, aiThinking, myTurn);
  $('event').textContent = eventText(game);

  renderBoard(game, myTurn);

  renderShift(game, myTurn);

  $('rematch').classList.toggle('hidden', !over);
  $('reconfig').classList.toggle('hidden', !(local ? over : (state.isHost && (over || !opponentConnected) && !(state.awayMs > 0))));
  $('hostHint').classList.toggle('off', local || state.isHost || !over);
  const playing = !over && (local || opponentConnected);
  $('leave').textContent = t(playing ? 'btn.abandon' : 'btn.menu');
  $('leave').classList.toggle('danger', playing);
  if (window.Stage) Stage.sync(state, { local, aiMode });
}

// Chip gris redondeado con la cuenta regresiva (o ✓ si ya no se puede usar más).
// Etiqueta gris de una acción en espera: nombre + número de turnos que faltan (sin número si n es '').
const cdLabel = (name, n) => `<span>${name}</span>${n === '' ? '' : `<b class="chip">${n}</b>`}`;

// Estado de cada acción extra para quien juega: bloqueada (con la cuenta de turnos que faltan) o disponible.
function extraStatus(game, m) {
  const me = you;
  if (m === 'mine') {
    const used = !(game.minesLeft && game.minesLeft[me]), cd = (game.mineCooldown && game.mineCooldown[me]) || 0;
    return { locked: used || cd > 0, chip: used && !cd ? '✓' : cd };
  }
  if (m === 'blocks') {
    const cd = (game.blockCooldown && game.blockCooldown[me]) || 0;
    return { locked: cd > 0 || !game.blockReady[me], chip: cd || 1 };
  }
  const cd = (game.fireCd && game.fireCd[me]) || 0;       // fuego
  return { locked: cd > 0 || igniteTargets(game, me).size === 0, chip: cd || '' };
}

// Botones de las acciones extra: activos, o grises con un número que baja hasta poder usarlos de nuevo.
function renderExtras(game, myTurn) {
  const bar = $('minebar'), list = extrasOf(game);
  const sts = Object.fromEntries(list.map(m => [m, extraStatus(game, m)]));
  if (!myTurn) clearAction();
  for (const m of Object.keys(pending)) if (!sts[m] || sts[m].locked) delete pending[m];
  if (placing && (!sts[placing] || sts[placing].locked)) placing = null;
  bar.innerHTML = '';
  for (const m of list) {
    const st = sts[m], L = EXTRA[m].k, btn = document.createElement('button');
    btn.className = 'xbtn'; btn.dataset.k = m;
    if (st.locked) {
      btn.className += ' cd'; btn.disabled = true;
      btn.innerHTML = cdLabel(t(L + '.name'), st.chip);
    } else {
      const p = pending[m], pos = p == null ? null : typeof p === 'object' ? `${p.board + 1}-${p.index + 1}` : p + 1;
      btn.textContent = pos !== null ? t(L + '.ready', { n: pos }) : placing === m ? t(L + '.choose') : list.length > 1 ? t(L + '.name') : t(L + '.add');
      if (placing === m || pos !== null) btn.className += ' primary';
      btn.disabled = !myTurn;
    }
    bar.appendChild(btn);
  }
}
$('minebar').onclick = e => {
  const b = e.target.closest('.xbtn');
  if (!b || b.disabled) return;
  const m = b.dataset.k;
  if (pending[m] !== undefined) delete pending[m];
  else placing = placing === m ? null : m;
  rerender();
};

// Terremoto: botones para patear la mesa (se habilita cada pocas jugadas; después hay que esperar).
function renderShift(game, myTurn) {
  const on = hasMode(game, 'earthquake');
  $('shiftbar').classList.toggle('off', !on);
  if (!on) return;
  const cd = game.shiftCooldown[you] || 0, ready = !!game.shiftReady[you] && !cd && !game._shiftedThisTurn;
  // Jugadas que faltan para que se habilite (si no hay recarga propia pendiente).
  const mc = game.moveCount || 0, first = Game.EARTHQUAKE_FIRST_MOVE, every = Game.EARTHQUAKE_EVERY;
  const toReady = mc < first ? first - mc : every - ((mc - first) % every);
  const wait = cd || (game.shiftReady[you] ? 0 : toReady);
  $('shiftbar').classList.toggle('cd', wait > 0);
  $('shiftText').innerHTML = cdLabel(t(wait > 0 ? 'shift.name' : 'shift.label'), wait > 0 ? wait : '');
  document.querySelectorAll('#shiftbar [data-dir]').forEach(b => { b.disabled = !(myTurn && ready); });
}

// Claves ("i" o "tablero:i") de las fichas del rival que se pueden prender fuego (las que no están ya en llamas).
function igniteTargets(game, who) {
  const sup = isSuperGame(game);
  const key = (b, i) => (sup ? `${b}:${i}` : `${i}`);
  const burning = new Set((game.burning || []).map(f => key(f.board, f.index)));
  const out = new Set();
  const scan = (vals, b) => vals.forEach((v, i) => { if (v && v !== who && !burning.has(key(b, i))) out.add(key(b, i)); });
  if (sup) game.subs.forEach(scan); else scan(game.board, 0);
  return out;
}

// Pinta todas las casillas, sea grilla o super tateti. Las posiciones se comparan por clave: "i" o "tablero:i".
function renderBoard(game, myTurn) {
  const sup = isSuperGame(game), n = gridSizeOf(game), ev = game.lastEvent;
  const over = !!(game.winner || game.draw), isMineMode = hasMode(game, 'mine');
  const key = (b, i) => (sup ? `${b}:${i}` : `${i}`);
  const keyOf = p => (p == null ? null : typeof p === 'object' ? key(p.board, p.index) : key(0, p));

  // Piezas limitadas: jugadas propias que faltan para que cada ficha desaparezca (la más vieja sale con la próxima).
  const oldest = new Set(), life = new Map();
  if (hasMode(game, 'limit') && game.order) {
    ['X', 'O'].forEach(p => {
      const ord = game.order[p];
      if (ord.length === game.limit) oldest.add(keyOf(ord[0]));
      ord.forEach((pos, j) => life.set(keyOf(pos), game.limit - ord.length + j + 1));
    });
  }
  const blockOf = new Map((game.blocks || []).map(b => [key(b.board, b.index), b]));
  const mineKey = isMineMode ? keyOf(game.myMine) : null;
  const pendIcons = new Map(Object.entries(pending).map(([m, p]) => [keyOf(p), EXTRA[m].icon]));   // casillas ya elegidas
  const fireOf = new Map((game.burning || []).map(f => [key(f.board, f.index), f]));
  const targets = placing === 'fire' ? igniteTargets(game, you) : null;   // casillas que se pueden prender
  const lastKey = keyOf(game.lastMove);
  const boomKey = ev && ev.type === 'explosion' ? key(ev.board, ev.index) : null;

  for (let b = 0; b < (sup ? 9 : 1); b++) {
    const w = sup ? game.subWinner[b] : null;
    const playable = !sup || (!over && !w && (game.active === null || game.active === b));
    if (sup) {
      const sub = $('board').children[b];
      sub.className = 'sub' + (playable ? ' active' : '') + (game.line && game.line.includes(b) ? ' win' : '');
      if (w) sub.dataset.w = w; else delete sub.dataset.w;
    }
    const vals = sup ? game.subs[b] : game.board;
    (sup ? cells[b] : cells).forEach((c, i) => {
      const k = key(b, i), val = vals[i], blk = blockOf.get(k);
      let free = targets ? targets.has(k)
        : placing === 'blocks' ? !val && !blk
        : playable && (game.mode === 'gravity' ? !vals[i % n] : (!val && !blk));
      if (!placing && pendIcons.has(k)) free = false;
      paintCell(c, {
        val, blk, free, canAct: myTurn, fire: fireOf.get(k),
        isMine: mineKey === k, isPending: pendIcons.has(k), pendIcon: pendIcons.get(k), isBoom: boomKey === k, isLast: lastKey === k,
        isWin: !sup && !!(game.line && game.line.includes(i)), isOld: oldest.has(k),
        n: life.get(k) || (blk && blk.turnsLeft) || (fireOf.get(k) && fireOf.get(k).turnsLeft) || 0,
      });
    });
  }
}

// ---------- Ajustes: idioma, estilo, música ----------
function applyTheme() {
  document.documentElement.dataset.theme = prefs.theme;
  Music.setStyle(prefs.theme);
  Background.refresh();
}
function renderSettings() {
  fillButtons($('langs'), I18N.LANGS, ([, name]) => name, ([code]) => prefs.lang === code, ([code]) => {
    prefs.lang = code; store.set('lang', code); refreshUI();
  });
  fillButtons(
    $('themes'),
    THEMES,
    th => `<span class="sw ${th}"></span>${t('theme.' + th)}`,
    th => prefs.theme === th,
    th => { prefs.theme = th; store.set('theme', th); applyTheme(); renderSettings(); }
  );
  const v = prefs.muted ? 0 : prefs.vol;
  $('vol').value = v;
  $('volLabel').textContent = t('settings.vol', { n: v });
  $('sfx').value = prefs.sfx;
  $('sfxLabel').textContent = t('settings.sfx', { n: prefs.sfx });
  $('muteBtn').textContent = (prefs.muted || prefs.vol === 0 ? '🔇 ' + t('settings.unmute') : '🔊 ' + t('settings.mute'));
}
function refreshUI() {
  I18N.setLang(prefs.lang);
  if (window.Stage) Stage.refreshText();
  if (window.Ads) Ads.refresh();
  renderSettings();
  renderSetup();
  if (!$('joinScr').classList.contains('hidden')) renderRooms(roomsCache);
  if (!$('game').classList.contains('hidden')) rerender();
}
function openSettings(on) { $('settings').classList.toggle('hidden', !on); }

$('settingsBtn').onclick = () => openSettings(true);
$('settingsClose').onclick = () => openSettings(false);
$('serverUrl').value = store.get('server', '');
$('serverUrl').onchange = e => { store.set('server', e.target.value.trim()); closeSocket(); showError(t('settings.serverSaved')); };
$('settings').addEventListener('click', e => { if (e.target === $('settings')) openSettings(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') openSettings(false); });

function syncAudioPrefs() {
  store.set('vol', prefs.vol); store.set('muted', prefs.muted);
  Music.setVolume(prefs.vol / 100); Music.setMuted(prefs.muted);
}
$('vol').oninput = e => {
  prefs.vol = Number(e.target.value);
  if (prefs.vol > 0) prefs.muted = false;
  syncAudioPrefs();
  renderSettings();
};
$('sfx').oninput = e => {
  prefs.sfx = Number(e.target.value);
  store.set('sfx', prefs.sfx);
  Sfx.setVolume(prefs.sfx / 100);
  renderSettings();
};
$('sfx').onchange = () => Sfx.play('placeX');
$('muteBtn').onclick = () => {
  if (prefs.vol === 0) { prefs.vol = 50; prefs.muted = false; } else prefs.muted = !prefs.muted;
  syncAudioPrefs();
  Music.start();
  renderSettings();
};

let gestured = false;
function firstGesture() {
  if (gestured) return;
  gestured = true;
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => document.removeEventListener(ev, firstGesture, true));
  Music.setVolume(prefs.vol / 100); Music.setMuted(prefs.muted); Music.setStyle(prefs.theme); Sfx.setVolume(prefs.sfx / 100);
  Music.start();
}
['pointerdown', 'keydown', 'touchstart'].forEach(ev => document.addEventListener(ev, firstGesture, true));

// ---------- Botones ----------
$('goCreate').onclick = () => openSetup('online');
if ($('goAi')) $('goAi').onclick = () => openSetup('ai');
$('goLocal').onclick = () => openSetup('local');
$('goJoin').onclick = openJoin;
$('refresh').onclick = () => withSocket(() => sendMsg({ type: 'list' }));
document.querySelectorAll('[data-back]').forEach(b => b.onclick = () => {
  if (setupFor === 'reconfig' && !$('setup').classList.contains('hidden')) return rerender();
  closeSocket(); show('home');
});

$('setupGo').onclick = () => {
  const isSuper = pick.size === 'super';
  const cfg = {
    mode: pick.mode,
    size: isSuper ? 'super' : pick.size,
    gridSize: isSuper ? 3 : pick.size,
    boardType: isSuper ? 'super' : 'grid',
    time: pick.time,
  };
  if (setupFor === 'ai') return startLocal(cfg, { ai: true, aiSide: 'O', aiDiff: pick.aiDiff });
  if (setupFor === 'local') return startLocal(cfg, { ai: false });
  if (setupFor === 'reconfig') {
    if (aiMode) { aiDiff = pick.aiDiff; return startLocal(cfg, { ai: true, aiSide, aiDiff: pick.aiDiff, keepTally: true }); }
    if (local) return initLocalGame(cfg);
    return sendMsg({ type: 'reconfig', ...cfg });
  }
  local = false; aiMode = false;
  connect(() => sendMsg({ type: 'create', ...cfg, public: $('pubChk').checked }));
};

function doJoin() {
  const code = $('joinCode').value.replace(/\s/g, '').toUpperCase();
  if (code.length !== 4) return showError(t('code.len'));
  joinRoom(code);
}
$('join').onclick = doJoin;
$('joinCode').addEventListener('keydown', e => { if (e.key === 'Enter') doJoin(); });

$('rematch').onclick = () => { act({ type: 'rematch' }); if (!local) $('status').textContent = t('status.waitRematch'); };
$('leave').onclick = tryLeave;
$('reconfig').onclick = () => openSetup('reconfig');
$('helpBtn').onclick = e => { e.stopPropagation(); $('rules').classList.toggle('hidden'); };
document.addEventListener('click', () => $('rules').classList.add('hidden'));

document.querySelectorAll('#shiftbar [data-dir]').forEach(b => { b.onclick = () => act({ type: 'shift', dir: b.dataset.dir }); });

// ---------- Arranque ----------
Sfx.setVolume(prefs.sfx / 100);
applyTheme();
refreshUI();
if (getSession()) resumeSession();   // se cerró o recargó la página en plena partida: volver

// ---------- App instalable (PWA) ----------
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { /* sin soporte: no pasa nada */ }));
}
