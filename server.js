const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const { newGame, play, playTimeout, viewFor, shiftBoard } = require('./public/game');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml',
};

const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  const file = path.normalize(path.join(PUBLIC, url === '/' ? 'index.html' : url));
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('No encontrado'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server });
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
const otherSym = (s) => (s === 'X' ? 'O' : 'X');
const isOver = (g) => !!(g.winner || g.draw);
// Marcador de la sesión por persona (anfitrión / invitado), porque al revancha se cambian los lados.
function settle(room) {
  const g = room.game;
  if (room.counted === g || !isOver(g)) return;
  room.counted = g;
  if (g.draw) room.tally.draws++;
  else room.tally[g.winner === room.hostSym ? 'host' : 'guest']++;
}
const isOpen = (room) => !room.players.X || !room.players.O;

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
  for (const sym of ['X', 'O']) {
    send(room.players[sym], {
      type: 'state',
      you: sym,
      code: room.code,
      game: viewFor(room.game, sym), // sin la info oculta del rival (minas)
      opponentConnected: !!room.players[otherSym(sym)],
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

function leaveRoom(ws) {
  const room = ws.room;
  if (!room) return;
  room.players[ws.symbol] = null;
  ws.room = null;
  const left = ws.symbol;
  ws.symbol = null;
  const remaining = otherSym(left);
  clearTimer(room);
  if (!room.players[remaining]) return void rooms.delete(room.code);
  // El que queda pasa a ser host (si no lo era) y la sala se reinicia, abierta a otro rival.
  room.hostSym = remaining;
  room.game = newGame(room.config);
  room.rematch.clear();
  room.tally = { host: 0, guest: 0, draws: 0 };   // rival nuevo: marcador en cero
  broadcast(room, { [remaining]: 'RIVAL_LEFT' });
}

wss.on('connection', (ws) => {
  ws.room = null;
  ws.symbol = null;

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }

    if (msg.type === 'list') return send(ws, { type: 'rooms', rooms: openRooms() });

    if (msg.type === 'create' && !ws.room) {
      const code = makeCode();
      const game = newGame(cfgFrom(msg));
      const config = { mode: game.mode, size: game.size, time: game.timeLimit };
      const room = { code, config, public: msg.public !== false, hostSym: 'X',
                     players: { X: ws, O: null }, game, rematch: new Set(), timer: null, timerEnds: null, startAt: null,
                     tally: { host: 0, guest: 0, draws: 0 }, counted: null };
      rooms.set(code, room);
      ws.room = room; ws.symbol = 'X';
      return broadcast(room);
    }

    if (msg.type === 'join' && !ws.room) {
      const room = rooms.get(String(msg.code || '').replace(/\s/g, '').toUpperCase());
      if (!room) return send(ws, { type: 'error', error: 'ROOM_NOT_FOUND' });
      if (!isOpen(room)) return send(ws, { type: 'error', error: 'ROOM_FULL' });
      const free = !room.players.X ? 'X' : 'O';
      room.players[free] = ws;
      ws.room = room; ws.symbol = free;
      armTimer(room);
      return broadcast(room);
    }

    const room = ws.room;
    if (!room) return;

    if (msg.type === 'move') {
      if (!room.players.X || !room.players.O) return send(ws, { type: 'error', error: 'WAIT_OPPONENT' });
      if (room.startAt && Date.now() < room.startAt) return send(ws, { type: 'error', error: 'NOT_STARTED' });
      const r = play(room.game, ws.symbol, msg);
      if (!r.ok) return send(ws, { type: 'error', error: r.error });
      armTimer(room);
      return broadcast(room);
    }

    if (msg.type === 'shift') {
      if (!room.players.X || !room.players.O) return send(ws, { type: 'error', error: 'WAIT_OPPONENT' });
      if (room.startAt && Date.now() < room.startAt) return send(ws, { type: 'error', error: 'NOT_STARTED' });
      const r = shiftBoard(room.game, ws.symbol, msg.dir);
      if (!r.ok) return send(ws, { type: 'error', error: r.error });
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
        armTimer(room);
        return broadcast(room, { X: 'SWAPPED', O: 'SWAPPED' });
      }
      return broadcast(room);
    }

    // Solo el host, y solo si la partida terminó o aún no hay rival: cambiar modo/tamaño.
    if (msg.type === 'reconfig') {
      if (room.hostSym !== ws.symbol) return send(ws, { type: 'error', error: 'HOST_ONLY' });
      const over = room.game.winner || room.game.draw;
      if (!over && room.players.X && room.players.O) return send(ws, { type: 'error', error: 'WAIT_GAME_END' });
      const game = newGame(cfgFrom(msg));
      room.config = { mode: game.mode, size: game.size, time: game.timeLimit };
      room.game = game;
      room.rematch.clear();
      armTimer(room);
      const other = otherSym(ws.symbol);
      return broadcast(room, room.players[other] ? { [other]: 'HOST_CHANGED' } : {});
    }
  });

  ws.on('close', () => leaveRoom(ws));
});

server.listen(PORT, () => console.log(`Tateti en http://localhost:${PORT}`));
