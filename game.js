// Reglas del tateti. Sin dependencias de red: el servidor solo llama a newGame / play / timeout / viewFor.
//
// Modos:
//   classic : elegís una casilla.
//   gravity : elegís una columna y la pieza cae hasta la casilla libre más baja.
//   limit   : máximo (size + 1) piezas por jugador; al poner una más, desaparece la más vieja.
//   mine    : una vez por partida podés esconder una mina junto a tu jugada.
//   super   : 9 tableros de 3x3 (tateti definitivo).
//   block   : no podés jugar en casillas adyacentes (8-dir) a la última jugada del rival.
//   mirror  : al colocar, si la casilla espejo está libre, se coloca también (misma pieza).
//   double  : cada 3 piezas que colocás, tenés un turno extra (doble turno).
//   chaos   : después de cada jugada, ~35% de chance de que una casilla vacía quede bloqueada para siempre.
//
// Tiempo por turno (opcional, se aplica a todos los modos): 0 = sin límite, 1–5 segundos.
// Si se agota el tiempo, se pierde el turno (sin colocar pieza).
//
// Tamaños: 3x3, 4x4, 5x5. Cantidad de piezas en línea para ganar: ver winLenFor.

(function () {
'use strict';

const MODES = ['classic', 'gravity', 'limit', 'mine', 'super', 'block', 'mirror', 'double', 'chaos'];
const SIZES = [3, 4, 5];
const TIMES = [0, 1, 2, 3, 4, 5]; // 0 = sin límite

// 3x3 -> 3 en línea, 4x4 -> 4 en línea, 5x5 -> 4 en línea (con 5 casi siempre empata).
function winLenFor(size) { return size === 5 ? 4 : size; }

const other = (s) => (s === 'X' ? 'O' : 'X');
const err = (error) => ({ ok: false, error });
const isIdx = (n, max) => Number.isInteger(n) && n >= 0 && n < max;

const lineCache = new Map();
function getLines(size, k) {
  const key = size + ':' + k;
  if (lineCache.has(key)) return lineCache.get(key);
  const lines = [];
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      for (const [dr, dc] of dirs) {
        const er = r + (k - 1) * dr, ec = c + (k - 1) * dc;
        if (er < 0 || er >= size || ec < 0 || ec >= size) continue;
        lines.push(Array.from({ length: k }, (_, i) => (r + i * dr) * size + (c + i * dc)));
      }
    }
  }
  lineCache.set(key, lines);
  return lines;
}

function findWin(cells, size, k, sym) {
  return getLines(size, k).find((l) => l.every((i) => cells[i] === sym)) || null;
}

function isAdjacent(a, b, size) {
  if (a === null || b === null || a === b) return false;
  const ar = Math.floor(a / size), ac = a % size;
  const br = Math.floor(b / size), bc = b % size;
  return Math.abs(ar - br) <= 1 && Math.abs(ac - bc) <= 1;
}

function mirrorIndex(idx, size) {
  const r = Math.floor(idx / size), c = idx % size;
  return (size - 1 - r) * size + (size - 1 - c);
}

function newGame(config = {}) {
  const mode = MODES.includes(config.mode) ? config.mode : 'classic';
  let size = SIZES.includes(config.size) ? config.size : 3;
  if (mode === 'super') size = 3;
  const time = TIMES.includes(config.time) ? config.time : 0;

  const g = {
    mode, size, winLen: winLenFor(size), time,
    turn: 'X', winner: null, line: null, draw: false, reason: null,
    lastMove: null,   // índice (o {board, index} en super)
    lastEvent: null,  // {type:'explosion'|'timeout'|'block'|'mirror'|'chaos', ...}
  };

  if (mode === 'super') {
    g.subs = Array.from({ length: 9 }, () => Array(9).fill(null));
    g.subWinner = Array(9).fill(null); // 'X' | 'O' | 'D' (empate)
    g.active = 4;                      // tablero donde se debe jugar (null = libre)
  } else {
    g.board = Array(size * size).fill(null);
  }
  if (mode === 'limit') {
    g.limit = size + 1;
    g.order = { X: [], O: [] };        // casillas de cada jugador, de la más vieja a la más nueva
  }
  if (mode === 'mine') {
    g.mines = { X: null, O: null };    // PRIVADO: nunca se envía completo (ver viewFor)
    g.minesLeft = { X: true, O: true };
  }
  if (mode === 'double') {
    g.placed = { X: 0, O: 0 };         // piezas colocadas por jugador
    g.extraTurn = false;               // si el turno actual es el extra
  }
  if (mode === 'chaos') {
    g.blocked = [];                    // índices permanentemente bloqueados
  }
  if (mode === 'block') {
    // usa lastMove del rival para validar
  }
  return g;
}

// action: { index, board?, mine? }
function play(game, symbol, action = {}) {
  if (game.winner || game.draw) return err('La partida terminó');
  if (symbol !== game.turn) return err('No es tu turno');
  return game.mode === 'super' ? playSuper(game, symbol, action) : playGrid(game, symbol, action);
}

function playGrid(game, symbol, a) {
  const { size, board } = game;
  const opp = other(symbol);
  let idx = a.index;
  if (!isIdx(idx, size * size)) return err('Casilla inválida');

  // Casillas bloqueadas (chaos)
  if (game.mode === 'chaos' && game.blocked.includes(idx)) {
    return err('Casilla bloqueada');
  }

  if (game.mode === 'gravity') {
    const col = idx % size;
    let found = -1;
    for (let r = size - 1; r >= 0; r--) {
      const i = r * size + col;
      if (board[i] === null && !(game.blocked && game.blocked.includes(i))) {
        found = i;
        break;
      }
    }
    if (found < 0) return err('Columna llena');
    idx = found;
  } else if (board[idx]) {
    return err('Casilla ocupada');
  }

  // Bloqueo: no adyacente a la última jugada del rival
  if (game.mode === 'block' && game.lastMove !== null && isAdjacent(idx, game.lastMove, size)) {
    return err('No podés jugar junto a la última jugada del rival');
  }

  // Validar la mina antes de tocar el estado
  let mineIdx = null;
  if (game.mode === 'mine' && a.mine !== undefined && a.mine !== null) {
    if (!game.minesLeft[symbol]) return err('Ya usaste tu mina');
    if (!isIdx(a.mine, size * size) || board[a.mine]) return err('Casilla inválida para la mina');
    if (a.mine === idx) return err('La mina y la pieza no pueden ir en la misma casilla');
    mineIdx = a.mine;
  }

  game.lastEvent = null;
  game.lastMove = idx;
  let exploded = false;

  if (game.mode === 'mine') {
    if (game.mines[opp] === idx) {            // pisó la mina del rival
      game.mines[opp] = null;
      game.lastEvent = { type: 'explosion', index: idx, victim: symbol };
      exploded = true;
    } else if (game.mines[symbol] === idx) {  // pisó su propia mina: la desactiva
      game.mines[symbol] = null;
    }
    if (mineIdx !== null) {
      game.mines[symbol] = mineIdx;
      game.minesLeft[symbol] = false;
    }
  }

  if (exploded) {                              // la pieza no queda y se pierde el turno
    game.turn = opp;
    return { ok: true };
  }

  // Colocar pieza principal
  board[idx] = symbol;

  // Espejo: colocar también en la casilla espejo si está libre y es distinta
  let mirrorPlaced = null;
  if (game.mode === 'mirror') {
    const m = mirrorIndex(idx, size);
    if (m !== idx && board[m] === null) {
      board[m] = symbol;
      mirrorPlaced = m;
      game.lastEvent = { type: 'mirror', index: idx, mirror: m };
    }
  }

  if (game.mode === 'limit') {
    game.order[symbol].push(idx);
    if (mirrorPlaced !== null) game.order[symbol].push(mirrorPlaced);
    while (game.order[symbol].length > game.limit) {
      const old = game.order[symbol].shift();
      board[old] = null;
    }
  }

  // Doble turno: cada 3 piezas colocadas → turno extra
  let keepTurn = false;
  if (game.mode === 'double') {
    game.placed[symbol]++;
    if (!game.extraTurn && game.placed[symbol] % 3 === 0) {
      keepTurn = true;
      game.extraTurn = true;
      game.lastEvent = { type: 'double', symbol };
    } else {
      game.extraTurn = false;
    }
  }

  // Caos: chance de bloquear una casilla vacía
  if (game.mode === 'chaos') {
    const empties = [];
    for (let i = 0; i < board.length; i++) {
      if (board[i] === null && !game.blocked.includes(i)) empties.push(i);
    }
    if (empties.length > 0 && Math.random() < 0.35) {
      const b = empties[Math.floor(Math.random() * empties.length)];
      game.blocked.push(b);
      game.lastEvent = { type: 'chaos', index: b };
    }
  }

  // ¿Ganó con la pieza principal o con el espejo?
  let line = findWin(board, size, game.winLen, symbol);
  if (line) {
    game.winner = symbol;
    game.line = line;
    return { ok: true };
  }

  // Empate: no hay casillas libres (considerando bloqueadas)
  const freeLeft = board.some((v, i) => v === null && !(game.blocked && game.blocked.includes(i)));
  if (!freeLeft) {
    game.draw = true;
    return { ok: true };
  }

  if (!keepTurn) game.turn = opp;
  return { ok: true };
}

function playSuper(game, symbol, a) {
  const b = a.board, c = a.index;
  if (!isIdx(b, 9) || !isIdx(c, 9)) return err('Casilla inválida');
  if (game.subWinner[b]) return err('Ese tablero ya terminó');
  if (game.active !== null && b !== game.active) return err('Tenés que jugar en el tablero marcado');
  if (game.subs[b][c]) return err('Casilla ocupada');

  game.subs[b][c] = symbol;
  game.lastMove = { board: b, index: c };
  game.lastEvent = null;

  if (findWin(game.subs[b], 3, 3, symbol)) game.subWinner[b] = symbol;
  else if (game.subs[b].every(Boolean)) game.subWinner[b] = 'D';

  const line = findWin(game.subWinner, 3, 3, symbol);
  if (line) { game.winner = symbol; game.line = line; game.reason = 'line'; return { ok: true }; }
  if (game.subWinner.every(Boolean)) {
    // Nadie hizo 3 tableros en línea: gana quien ganó más tableros; si igualan, empate.
    const xs = game.subWinner.filter((w) => w === 'X').length;
    const os = game.subWinner.filter((w) => w === 'O').length;
    if (xs === os) game.draw = true;
    else { game.winner = xs > os ? 'X' : 'O'; game.reason = 'count'; }
    return { ok: true };
  }

  game.turn = other(symbol);
  game.active = game.subWinner[c] ? null : c; // si el tablero destino terminó, elige libre
  return { ok: true };
}

// Se agotó el tiempo del turno: se pierde el turno sin colocar pieza.
function timeout(game) {
  if (game.winner || game.draw) return err('La partida terminó');
  const victim = game.turn;
  game.lastEvent = { type: 'timeout', victim };
  game.lastMove = null;
  if (game.mode === 'double') game.extraTurn = false;
  game.turn = other(victim);
  return { ok: true };
}

// Copia del estado para un jugador, sin la información oculta del rival.
function viewFor(game, symbol) {
  const v = JSON.parse(JSON.stringify(game));
  if (v.mines) {
    v.myMine = v.mines[symbol];
    delete v.mines;
  }
  return v;
}

// Funciona en Node (require) y en el navegador (window.Game, usado por el modo local).
const api = { newGame, play, timeout, viewFor, MODES, SIZES, TIMES, winLenFor };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else window.Game = api;
})();
