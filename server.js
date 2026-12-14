const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const { newGame, play, playTimeout, viewFor, shiftBoard } = require('./public/game');
const { createStore } = require('./profiles');
const Catalog = require('./public/catalog');
const store = createStore(process.env.DATA_DIR || path.join(__dirname, 'data'));

const PORT = process.env.PORT || 3000;
const CHAT_IDS = new Set(['gl', 'gj', 'wow', 'oops', 'think', 'rush', 'rematch', 'gg',
  '😀', '😂', '😎', '😮', '😭', '😡', '👍', '👏', '🔥', '🤔', '🙏', '💀']);
const PUBLIC = path.join(__dirname, 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json',
};

const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/health') { res.writeHead(200, { 'Content-Type': 'text/plain', 'Access-Control-Allow-Origin': '*' }); return res.end('ok'); }
  const file = path.normalize(path.join(PUBLIC, url === '/' ? 'index.html' : url));
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('No encontrado'); }
    const h = { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' };
    if (path.basename(file) === 'sw.js') h['Cache-Control'] = 'no-cache';
    res.writeHead(200, h);
    res.end(data);
  });
});

// ALLOWED_ORIGINS="https://mi-app.vercel.app,http://localhost:3000" limita qué páginas pueden conectarse (vacío = todas).
const ALLOWED = (process.env.ALLOWED_ORIGINS || '').split(',').map((o) => o.trim().replace(/\/+$/, '')).filter(Boolean);
const wss = new WebSocketServer({
  server,
  maxPayload: 64 * 1024,
  verifyClient: ({ origin }) => !ALLOWED.length || !origin || ALLOWED.includes(origin),
});
// code -> { code, config, public, hostSym, players: {X, O}, game, rematch: Set }
const rooms = new Map();

function makeCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let c;
  do { c = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join(''); }
  while (rooms.has(c));
  return c;
}

const send = (ws, msg) => ws && ws.readyState === 1 && ws.send(JSON.stringify(msg));
const fail = (ws, error) => send(ws, { type: 'error', error });
const SYMS = ['X', 'O'];
const pubOf = (pid) => (pid ? store.pub(store.byPid(pid)) : null);   // perfil público de un jugador (o null si es invitado)
const otherSym = (s) => (s === 'X' ? 'O' : 'X');
const isOver = (g) => !!(g.winner || g.draw);
// Marcador de la sesión por persona (anfitrión / invitado), porque al revancha se cambian los lados.
function settle(room) {
  const g = room.game;
  if (room.counted === g || !isOver(g)) return;
  room.counted = g;
  if (g.draw) room.tally.draws++;
  else room.tally[g.winner === room.hostSym ? 'host' : 'guest']++;
  rate(room, g.draw ? 'D' : g.winner, false);
}
// Puntaje (Elo) e historial: solo si los dos jugadores tienen perfil. result: 'X', 'O' (quién ganó) o 'D'.
function rate(room, result, abandoned) {
  const { X, O } = room.pids;
  if (!X || !O) return;
  const d = store.record(X, O, result, { mode: room.game.mode, size: room.game.size, abandoned });
  if (!d) return;
  // Monedas: ganar > empatar > perder; si el rival abandonó, quien se queda cobra su premio y quien se va, nada.
  const R = Catalog.REWARD;
  const coins = {};
  for (const sym of SYMS) coins[sym] = abandoned ? (sym === result ? R.opponentLeft : 0) : result === 'D' ? R.draw : sym === result ? R.win : R.loss;
  for (const sym of SYMS) store.reward(room.pids[sym], coins[sym]);
  room.delta = { X: d.a, O: d.b }; room.coins = coins; room.deltaGame = room.game;
}
// Un lugar está libre si nadie lo ocupa ni lo tiene reservado un jugador desconectado (que puede volver).
const slotFree = (room, sym) => !room.players[sym] && !room.away[sym];
const isOpen = (room) => slotFree(room, 'X') || slotFree(room, 'O');
const makeToken = () => require('crypto').randomBytes(12).toString('hex');
const AWAY_MS = Number(process.env.AWAY_MS) || 60000;   // tiempo que se espera a que un jugador desconectado vuelva

// ---- Tiempo por turno: lo controla el servidor (el cliente solo muestra la cuenta regresiva) ----
const COUNTDOWN_MS = 3200; // cuenta regresiva 3-2-1-OX antes de la primera jugada de una partida con tiempo
const GRACE_MS = 300; // margen por la latencia de red, sobre todo con 1 s por turno

function clearTimer(room) {
  clearTimeout(room.timer);
  room.timer = null;
  room.timerEnds = null;
  room.startAt = null;
}

function armTimer(room) {
  clearTimer(room);
  const g = room.game;
  if (!g.timeLimit || g.winner || g.draw || !room.players.X || !room.players.O) return;
  const ms = g.timeLimit * 1000;
  const delay = g.lastMove == null ? COUNTDOWN_MS : 0;   // partida recién empezada: primero la cuenta regresiva
  room.startAt = delay ? Date.now() + delay : null;
  room.timerEnds = Date.now() + delay + ms;
  room.timer = setTimeout(() => {
    room.timer = null;
    if (!playTimeout(room.game).ok) return;
    armTimer(room);
    broadcast(room);
  }, delay + ms + GRACE_MS);
}

// notices: { X: 'texto', O: 'texto' } avisos puntuales para cada jugador
function broadcast(room, notices = {}) {
  settle(room);
  for (const sym of SYMS) {
    send(room.players[sym], {
      type: 'state',
      you: sym,
      code: room.code,
      game: viewFor(room.game, sym), // sin la info oculta del rival (minas)
      opponentConnected: !!room.players[otherSym(sym)],
      awayMs: room.away[otherSym(sym)] ? Math.max(0, room.away[otherSym(sym)].endsAt - Date.now()) : 0,
      token: room.tokens[sym],
      me: pubOf(room.pids[sym]),
      rival: pubOf(room.pids[otherSym(sym)]),
      delta: room.deltaGame === room.game && room.delta ? room.delta[sym] : null,
      coins: room.deltaGame === room.game && room.coins ? room.coins[sym] : null,
      isHost: room.hostSym === sym,
      public: room.public,
      timer: room.timerEnds ? { limit: room.game.timeLimit, remainingMs: Math.max(0, room.timerEnds - Date.now()), startsInMs: Math.max(0, (room.startAt || 0) - Date.now()) } : null,
      tally: { me: room.tally[room.hostSym === sym ? 'host' : 'guest'], rival: room.tally[room.hostSym === sym ? 'guest' : 'host'], draws: room.tally.draws },
      notice: notices[sym] || null,
    });
  }
}

// Config de partida a partir del mensaje del cliente (size puede ser 3, 4, 5 o 'super')
const cfgFrom = (m) => ({ mode: m.mode, size: m.size === 'super' ? 'super' : Number(m.size), time: Number(m.time) });

function openRooms() {
  return [...rooms.values()]
    .filter((r) => r.public && isOpen(r))
    .map((r) => ({ code: r.code, mode: r.config.mode, size: r.config.size, time: r.config.time, winLen: r.game.winLen }));
}

// Quita definitivamente a un jugador (salió a propósito o venció su espera de reconexión).
function removeSeat(room, left) {
  // Irse (o no volver) en plena partida cuenta como derrota para quien se fue.
  const remaining0 = otherSym(left);
  if (room.counted !== room.game && !isOver(room.game) && (room.game.plies || 0) >= 2 && (room.players[remaining0] || room.away[remaining0])) {
    room.counted = room.game;
    rate(room, remaining0, true);
  }
  room.pids[left] = null;
  room.players[left] = null;
  room.tokens[left] = null;
  if (room.away[left]) { clearTimeout(room.away[left].timer); room.away[left] = null; }
  clearTimer(room);
  const remaining = otherSym(left);
  if (!room.players[remaining] && !room.away[remaining]) return void rooms.delete(room.code);
  // El que queda pasa a ser host (si no lo era) y la sala se reinicia, abierta a otro rival.
  room.hostSym = remaining;
  room.game = newGame(room.config);
  room.rematch.clear();
  room.tally = { host: 0, guest: 0, draws: 0 };   // rival nuevo: marcador en cero
  broadcast(room, { [remaining]: 'RIVAL_LEFT' });
}

function leaveRoom(ws) {
  const room = ws.room;
  if (!room) return;
  const left = ws.symbol;
  ws.room = null;
  ws.symbol = null;
  removeSeat(room, left);
}

// Conexión caída sin avisar (cerró la pestaña, se cortó internet): se reserva el lugar un rato.
function dropConnection(ws) {
  const room = ws.room;
  if (!room) return;
  const sym = ws.symbol;
  ws.room = null;
  ws.symbol = null;
  if (room.players[sym] !== ws) return;
  room.players[sym] = null;
  clearTimer(room);
  room.away[sym] = { endsAt: Date.now() + AWAY_MS, timer: setTimeout(() => removeSeat(room, sym), AWAY_MS) };
  broadcast(room);
}

wss.on('connection', (ws) => {
  ws.room = null;
  ws.symbol = null;

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }

    if (msg.type === 'list') return send(ws, { type: 'rooms', rooms: openRooms() });

    // ---- Perfil y ranking ----
    if (msg.type === 'hello') {          // identificarse con el id y la clave guardados en el navegador
      const p = store.auth(msg.pid, msg.key);
      ws.pid = p ? msg.pid : null;
      return send(ws, { type: 'profile', profile: p ? store.own(p) : null, rank: p ? store.rankOf(msg.pid) : null });
    }
    if (msg.type === 'saveProfile') {
      if (Date.now() - (ws.lastSave || 0) < 800) return fail(ws, 'TOO_FAST');
      ws.lastSave = Date.now();
      const r = store.save(msg.pid, msg.key, msg.name, msg.avatar, msg.equip);
      if (!r.ok) return fail(ws, r.error);
      ws.pid = msg.pid;
      if (ws.room && ws.room.pids[ws.symbol] === null) ws.room.pids[ws.symbol] = ws.pid;
      if (ws.room) broadcast(ws.room);
      return send(ws, { type: 'profile', profile: store.own(r.profile), rank: store.rankOf(msg.pid), saved: true });
    }
    if (msg.type === 'buy') {           // comprar un ítem del catálogo con monedas
      if (!ws.pid) return fail(ws, 'PROFILE_INVALID');
      const r = store.buy(ws.pid, msg.itemType, msg.id);
      if (!r.ok) return fail(ws, r.error);
      return send(ws, { type: 'profile', profile: store.own(r.profile), rank: store.rankOf(ws.pid), bought: true });
    }
    if (msg.type === 'leaderboard') return send(ws, { type: 'leaderboard', top: store.leaderboard(20), rank: ws.pid ? store.rankOf(ws.pid) : null, me: pubOf(ws.pid) });

    if (msg.type === 'create' && !ws.room) {
      const code = makeCode();
      const game = newGame(cfgFrom(msg));
      const config = { mode: game.mode, size: game.size, time: game.timeLimit };
      const room = { code, config, public: msg.public !== false, hostSym: 'X',
                     players: { X: ws, O: null }, game, rematch: new Set(), timer: null, timerEnds: null, startAt: null,
                     tally: { host: 0, guest: 0, draws: 0 }, counted: null,
                     tokens: { X: makeToken(), O: null }, away: { X: null, O: null },
                     pids: { X: ws.pid || null, O: null }, delta: null, deltaGame: null, coins: null };
      rooms.set(code, room);
      ws.room = room; ws.symbol = 'X';
      return broadcast(room);
    }

    // Volver a la partida tras una desconexión, con el código y el token guardados por el cliente.
    if (msg.type === 'resume' && !ws.room) {
      const room = rooms.get(String(msg.code || '').replace(/\s/g, '').toUpperCase());
      const sym = room && msg.token && SYMS.find((x) => room.tokens[x] === msg.token);
      if (!sym) return fail(ws, 'RESUME_FAILED');
      const old = room.players[sym];
      if (old && old !== ws) { old.room = null; old.symbol = null; old.close(); }   // la misma sesión abierta en otro lado
      if (room.away[sym]) { clearTimeout(room.away[sym].timer); room.away[sym] = null; }
      room.players[sym] = ws;
      ws.room = room; ws.symbol = sym;
      armTimer(room);
      const other = otherSym(sym);
      return broadcast(room, room.players[other] ? { [other]: 'RIVAL_BACK' } : {});
    }

    if (msg.type === 'join' && !ws.room) {
      const room = rooms.get(String(msg.code || '').replace(/\s/g, '').toUpperCase());
      if (!room) return fail(ws, 'ROOM_NOT_FOUND');
      if (!isOpen(room)) return fail(ws, 'ROOM_FULL');
      const free = slotFree(room, 'X') ? 'X' : 'O';
      room.players[free] = ws;
      room.tokens[free] = makeToken();
      room.pids[free] = ws.pid || null;
      ws.room = room; ws.symbol = free;
      armTimer(room);
      return broadcast(room);
    }

    const room = ws.room;
    if (!room) return;

    // Chat rápido: solo frases y emojis de una lista fija (no hay texto libre), con límite de ritmo.
    if (msg.type === 'chat') {
      if (!CHAT_IDS.has(msg.id)) return;
      if (Date.now() - (ws.lastChat || 0) < 600) return;
      ws.lastChat = Date.now();
      return send(room.players[otherSym(ws.symbol)], { type: 'chat', id: msg.id });
    }

    if (msg.type === 'leave') return leaveRoom(ws);   // salir a propósito: no se reserva el lugar

    if (msg.type === 'move') {
      if (!room.players.X || !room.players.O) return fail(ws, 'WAIT_OPPONENT');
      if (room.startAt && Date.now() < room.startAt) return fail(ws, 'NOT_STARTED');
      const r = play(room.game, ws.symbol, msg);
      if (!r.ok) return fail(ws, r.error);
      armTimer(room);
      return broadcast(room);
    }

    if (msg.type === 'shift') {
      if (!room.players.X || !room.players.O) return fail(ws, 'WAIT_OPPONENT');
      if (room.startAt && Date.now() < room.startAt) return fail(ws, 'NOT_STARTED');
      const r = shiftBoard(room.game, ws.symbol, msg.dir);
      if (!r.ok) return fail(ws, r.error);
      armTimer(room);
      return broadcast(room);
    }

    if (msg.type === 'rematch') {
      if (!room.game.winner && !room.game.draw) return;
      room.rematch.add(ws.symbol);
      if (room.rematch.size === 2) {
        room.game = newGame(room.config);
        room.rematch.clear();
        // Revancha cambiando de lado: cada uno pasa a jugar con la otra ficha.
        const { X, O } = room.players;
        room.players = { X: O, O: X };
        if (X) X.symbol = 'O';
        if (O) O.symbol = 'X';
        room.hostSym = otherSym(room.hostSym);
        room.tokens = { X: room.tokens.O, O: room.tokens.X };
        room.pids = { X: room.pids.O, O: room.pids.X };
        armTimer(room);
        return broadcast(room, { X: 'SWAPPED', O: 'SWAPPED' });
      }
      return broadcast(room);
    }

    // Solo el host, y solo si la partida terminó o aún no hay rival: cambiar modo/tamaño.
    if (msg.type === 'reconfig') {
      if (room.hostSym !== ws.symbol) return fail(ws, 'HOST_ONLY');
      if (room.away[otherSym(ws.symbol)]) return fail(ws, 'RIVAL_AWAY');   // el rival puede volver
      const over = room.game.winner || room.game.draw;
      if (!over && room.players.X && room.players.O) return fail(ws, 'WAIT_GAME_END');
      const game = newGame(cfgFrom(msg));
      room.config = { mode: game.mode, size: game.size, time: game.timeLimit };
      room.game = game;
      room.rematch.clear();
      armTimer(room);
      const other = otherSym(ws.symbol);
      return broadcast(room, room.players[other] ? { [other]: 'HOST_CHANGED' } : {});
    }
  });

  ws.on('close', () => dropConnection(ws));
});

server.listen(PORT, () => console.log(`Tateti en http://localhost:${PORT}  (datos en ${process.env.DATA_DIR || path.join(__dirname, 'data')})`));
