// Reglas del tateti. Sin dependencias de red: el servidor solo llama a newGame / play / viewFor.
//
// Modos:
//   classic    : elegís una casilla.
//   gravity    : elegís una columna y la pieza cae hasta la casilla libre más baja.
//   limit      : máximo (size + 1) piezas por jugador; al poner una más, desaparece la más vieja.
//   mine       : una vez por partida podés esconder una mina junto a tu jugada (en super tateti se recupera cada 5 turnos).
//   blocks     : aparecen bloques temporales por turnos que tapan casillas y luego desaparecen.
//   earthquake : cada cierta cantidad de jugadas desplaza todo hacia arriba, abajo, izquierda o derecha; lo que sale, desaparece.
//
// Tableros: 3x3, 4x4, 5x5 o 'super' (9 subtableros de 3x3, combinable con cualquiera de los modos anteriores).

(function () {
'use strict';

const MODES = ['classic', 'gravity', 'limit', 'mine', 'blocks', 'earthquake'];
const SIZES = [3, 4, 5];
const TIMES = [0, 1, 2, 3, 4, 5];
const AI_DIFFS = ['easy', 'normal', 'impossible'];

const BLOCK_SPAWN_TURNS = 3;
const BLOCK_LIFE_TURNS = 4;
const EARTHQUAKE_EVERY = 3;
const EARTHQUAKE_DIRS = ['up', 'down', 'left', 'right'];
const SUPER_MINE_COOLDOWN_TURNS = 5;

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

const findWin = (cells, size, k, sym) => getLines(size, k).find((l) => l.every((i) => cells[i] === sym)) || null;

function dropIndex(cells, size, idx) {
  const col = idx % size;
  for (let r = size - 1; r >= 0; r--) {
    const pos = r * size + col;
    if (cells[pos] === null) return pos;
  }
  return -1;
}

function newGame(config = {}) {
  const isSuper = config.size === 'super' || config.boardType === 'super' || config.mode === 'super';
  const rawMode = config.mode === 'super' ? 'classic' : config.mode;
  const mode = MODES.includes(rawMode) ? rawMode : 'classic';
  const gridSize = isSuper ? 3 : (SIZES.includes(config.size) ? config.size : 3);

  const g = {
    mode,
    isSuper,
    size: isSuper ? 'super' : gridSize,
    gridSize,
    winLen: winLenFor(gridSize),
    timeLimit: TIMES.includes(config.time) ? config.time : 0,
    timedOut: null,
    turn: 'X', winner: null, line: null, draw: false,
    lastMove: null,
    lastEvent: null,
  };

  if (isSuper) {
    g.subs = Array.from({ length: 9 }, () => Array(9).fill(null));
    g.subWinner = Array(9).fill(null);
    g.active = 4;
  } else {
    g.board = Array(gridSize * gridSize).fill(null);
  }

  if (mode === 'limit') { g.limit = gridSize + 1; g.order = { X: [], O: [] }; }
  if (mode === 'blocks') { g.blocks = []; g.blockTurnCount = 0; }
  if (mode === 'earthquake') { g.moveCount = 0; }
  if (mode === 'mine') {
    g.mines = { X: null, O: null };
    g.minesLeft = { X: true, O: true };
    if (isSuper) { g.mineCooldown = { X: 0, O: 0 }; g.mineCooldownMax = SUPER_MINE_COOLDOWN_TURNS; }
  }
  return g;
}

function samePos(a, b, isSuper) {
  if (!a || !b) return false;
  return isSuper ? (a.board === b.board && a.index === b.index) : (a === b);
}

function isBlocked(game, pos) {
  return Array.isArray(game.blocks) && game.blocks.some((b) => samePos(b, pos, game.isSuper));
}

function recomputeSuperWinners(game) {
  for (let b = 0; b < 9; b++) {
    const cells = game.subs[b];
    if (findWin(cells, 3, 3, 'X')) game.subWinner[b] = 'X';
    else if (findWin(cells, 3, 3, 'O')) game.subWinner[b] = 'O';
    else if (cells.every(Boolean)) game.subWinner[b] = 'D';
    else game.subWinner[b] = null;
  }

  for (const sym of ['X', 'O']) {
    const line = findWin(game.subWinner, 3, 3, sym);
    if (line) {
      game.winner = sym; game.line = line; game.reason = 'line'; game.draw = false;
      return true;
    }
  }

  if (game.subWinner.every(Boolean)) {
    const xs = game.subWinner.filter((w) => w === 'X').length;
    const os = game.subWinner.filter((w) => w === 'O').length;
    if (xs === os) { game.draw = true; game.winner = null; game.line = null; }
    else { game.winner = xs > os ? 'X' : 'O'; game.reason = 'count'; game.line = null; game.draw = false; }
    return true;
  }

  game.winner = null; game.line = null; game.draw = false;
  return false;
}

function tickSuperMineCooldown(game, symbol, placedMineThisTurn) {
  if (!game.isSuper || game.mode !== 'mine' || placedMineThisTurn) return;
  if (!game.mineCooldown) game.mineCooldown = { X: 0, O: 0 };
  if (!game.minesLeft[symbol] && game.mineCooldown[symbol] > 0) {
    game.mineCooldown[symbol]--;
    if (game.mineCooldown[symbol] <= 0) {
      game.mineCooldown[symbol] = 0;
      game.minesLeft[symbol] = true;
    }
  }
}

function spawnBlocksInFree(game, freeList, spawnCount, makePos, rng) {
  const k = Math.min(spawnCount, freeList.length - 1);
  let added = false;
  for (let c = 0; c < k; c++) {
    const j = Math.floor(rng() * freeList.length);
    const chosen = freeList.splice(j, 1)[0];
    game.blocks.push({ ...makePos(chosen), turnsLeft: BLOCK_LIFE_TURNS });
    added = true;
  }
  return added;
}

function stepBlocks(game, rng = Math.random) {
  if (game.mode !== 'blocks' || game.winner || game.draw) return false;
  if (!Array.isArray(game.blocks)) game.blocks = [];
  let changed = game.blocks.length > 0;
  game.blockTurnCount = (game.blockTurnCount || 0) + 1;

  for (const b of game.blocks) b.turnsLeft--;
  if (game.blocks.some((b) => b.turnsLeft <= 0)) {
    game.blocks = game.blocks.filter((b) => b.turnsLeft > 0);
    changed = true;
  }

  if (game.blockTurnCount % BLOCK_SPAWN_TURNS === 0) {
    const spawnCount = Math.max(1, game.gridSize - 2);
    if (game.isSuper) {
      for (let boardIdx = 0; boardIdx < 9; boardIdx++) {
        if (game.subWinner[boardIdx]) continue;
        const free = [];
        game.subs[boardIdx].forEach((v, i) => {
          if (v === null && !isBlocked(game, { board: boardIdx, index: i })) free.push(i);
        });
        if (spawnBlocksInFree(game, free, spawnCount, (i) => ({ board: boardIdx, index: i }), rng)) changed = true;
      }
    } else {
      const free = [];
      game.board.forEach((v, i) => { if (v === null && !isBlocked(game, i)) free.push(i); });
      if (spawnBlocksInFree(game, free, spawnCount, (i) => ({ index: i }), rng)) changed = true;
    }
  }
  return changed;
}

function shiftGridPos(idx, size, dir) {
  const dr = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
  const dc = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
  const nr = Math.floor(idx / size) + dr;
  const nc = (idx % size) + dc;
  return (nr < 0 || nr >= size || nc < 0 || nc >= size) ? null : nr * size + nc;
}

function shiftSuperPos(pos, dir) {
  if (!pos || pos.board === undefined || pos.index === undefined) return null;
  const dr = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
  const dc = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
  const ngr = Math.floor(pos.board / 3) * 3 + Math.floor(pos.index / 3) + dr;
  const ngc = (pos.board % 3) * 3 + (pos.index % 3) + dc;
  if (ngr < 0 || ngr >= 9 || ngc < 0 || ngc >= 9) return null;
  return { board: Math.floor(ngr / 3) * 3 + Math.floor(ngc / 3), index: (ngr % 3) * 3 + (ngc % 3) };
}

function shiftEntities(game, dir, isSuper) {
  const mapPos = (p) => (isSuper ? shiftSuperPos(p, dir) : shiftGridPos(p, game.gridSize, dir));
  const cellAt = (p) => (p && (isSuper ? game.subs[p.board][p.index] : game.board[p]));

  if (Array.isArray(game.blocks) && game.blocks.length) {
    game.blocks = game.blocks
      .map((blk) => {
        const dest = mapPos(blk);
        return dest === null ? null : { ...blk, ...dest };
      })
      .filter(Boolean);
  }
  if (game.mines) {
    for (const sym of ['X', 'O']) {
      const m = game.mines[sym];
      if (m === null || m === undefined) continue;
      const dest = mapPos(m);
      game.mines[sym] = (dest !== null && !cellAt(dest)) ? dest : null;
    }
  }
  if (game.order) {
    for (const sym of ['X', 'O']) {
      game.order[sym] = game.order[sym]
        .map(mapPos)
        .filter((dest) => dest !== null && cellAt(dest) === sym);
    }
  }
}

function triggerEarthquake(game, rng = Math.random) {
  const dir = EARTHQUAKE_DIRS[Math.floor(rng() * EARTHQUAKE_DIRS.length)];
  const lost = [];

  if (game.isSuper) {
    const nextSubs = Array.from({ length: 9 }, () => Array(9).fill(null));
    const rows = dir === 'down' ? [8, 7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7, 8];
    const cols = dir === 'right' ? [8, 7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7, 8];
    for (const gr of rows) {
      for (const gc of cols) {
        const b = Math.floor(gr / 3) * 3 + Math.floor(gc / 3);
        const idx = (gr % 3) * 3 + (gc % 3);
        const val = game.subs[b][idx];
        if (!val) continue;
        const dest = shiftSuperPos({ board: b, index: idx }, dir);
        if (!dest) lost.push({ board: b, index: idx, symbol: val });
        else nextSubs[dest.board][dest.index] = val;
      }
    }
    game.subs = nextSubs;
    shiftEntities(game, dir, true);
  } else {
    const size = game.gridSize;
    const nextCells = Array(size * size).fill(null);
    const seq = Array.from({ length: size }, (_, i) => i);
    const rows = dir === 'down' ? [...seq].reverse() : seq;
    const cols = dir === 'right' ? [...seq].reverse() : seq;
    for (const r of rows) {
      for (const c of cols) {
        const idx = r * size + c;
        const val = game.board[idx];
        if (!val) continue;
        const dest = shiftGridPos(idx, size, dir);
        if (dest === null) lost.push({ index: idx, symbol: val });
        else nextCells[dest] = val;
      }
    }
    game.board = nextCells;
    shiftEntities(game, dir, false);
  }

  game.lastEvent = { type: 'earthquake', dir, lost };
}

function maybeEarthquake(game) {
  if (game.mode !== 'earthquake') return;
  game.moveCount = (game.moveCount || 0) + 1;
  if (game.moveCount % EARTHQUAKE_EVERY === 0) triggerEarthquake(game);
}

function play(game, symbol, action = {}) {
  if (game.winner || game.draw) return err('GAME_OVER');
  if (symbol !== game.turn) return err('NOT_YOUR_TURN');
  const r = game.isSuper ? playSuper(game, symbol, action) : playGrid(game, symbol, action);
  if (r.ok) {
    game.timedOut = null;
    if (game.mode === 'blocks' && !game.winner && !game.draw) stepBlocks(game);
  }
  return r;
}

function randomAction(game) {
  const opts = legalMoves(game);
  return opts[Math.floor(Math.random() * opts.length)];
}

function playTimeout(game) {
  if (game.winner || game.draw) return err('GAME_OVER');
  const sym = game.turn;
  const r = play(game, sym, randomAction(game));
  if (r.ok) game.timedOut = sym;
  return r;
}

function playGrid(game, symbol, a) {
  const size = game.gridSize;
  const { board } = game;
  const opp = other(symbol);
  let idx = a.index;
  if (!isIdx(idx, size * size)) return err('INVALID_CELL');

  if (game.mode === 'gravity') {
    idx = dropIndex(board, size, idx);
    if (idx < 0) return err('COLUMN_FULL');
  } else if (board[idx]) {
    return err('CELL_TAKEN');
  }
  if (isBlocked(game, idx)) return err('CELL_BLOCKED');

  let mineIdx = null;
  if (game.mode === 'mine' && a.mine !== undefined && a.mine !== null) {
    if (!game.minesLeft[symbol]) return err('MINE_USED');
    if (!isIdx(a.mine, size * size) || board[a.mine]) return err('MINE_INVALID');
    if (a.mine === idx) return err('MINE_SAME_CELL');
    mineIdx = a.mine;
  }

  game.lastEvent = null;
  game.lastMove = idx;
  let exploded = false;

  if (game.mode === 'mine') {
    if (game.mines[opp] === idx) {
      game.mines[opp] = null;
      game.lastEvent = { type: 'explosion', index: idx, victim: symbol };
      exploded = true;
    } else if (game.mines[symbol] === idx) {
      game.mines[symbol] = null;
    }
    if (mineIdx !== null) { game.mines[symbol] = mineIdx; game.minesLeft[symbol] = false; }
  }

  if (exploded) { game.turn = opp; return { ok: true }; }

  game.board[idx] = symbol;
  if (game.mode === 'limit') {
    game.order[symbol].push(idx);
    if (game.order[symbol].length > game.limit) game.board[game.order[symbol].shift()] = null;
  }
  maybeEarthquake(game);

  for (const who of [symbol, opp]) {
    const line = findWin(game.board, size, game.winLen, who);
    if (line) { game.winner = who; game.line = line; return { ok: true }; }
  }

  if (game.board.every(Boolean)) game.draw = true;
  else game.turn = opp;
  return { ok: true };
}

function playSuper(game, symbol, a) {
  const b = a.board;
  let c = a.index;
  const opp = other(symbol);
  if (!isIdx(b, 9) || !isIdx(c, 9)) return err('INVALID_CELL');
  if (game.subWinner[b]) return err('SUB_DONE');
  if (game.active !== null && b !== game.active) return err('WRONG_SUB');

  const subCells = game.subs[b];
  if (game.mode === 'gravity') {
    c = dropIndex(subCells, 3, c);
    if (c < 0) return err('COLUMN_FULL');
  } else if (subCells[c]) {
    return err('CELL_TAKEN');
  }
  if (isBlocked(game, { board: b, index: c })) return err('CELL_BLOCKED');

  let minePos = null;
  if (game.mode === 'mine' && a.mine !== undefined && a.mine !== null) {
    if (!game.minesLeft[symbol]) return err('MINE_USED');
    const mBoard = (typeof a.mine === 'object' && a.mine !== null) ? a.mine.board : b;
    const mIdx = (typeof a.mine === 'object' && a.mine !== null) ? a.mine.index : a.mine;
    if (!isIdx(mBoard, 9) || !isIdx(mIdx, 9) || game.subs[mBoard][mIdx]) return err('MINE_INVALID');
    if (mBoard === b && mIdx === c) return err('MINE_SAME_CELL');
    minePos = { board: mBoard, index: mIdx };
  }

  game.lastEvent = null;
  game.lastMove = { board: b, index: c };
  let exploded = false;
  let placedMine = false;

  if (game.mode === 'mine') {
    if (samePos(game.mines[opp], { board: b, index: c }, true)) {
      game.mines[opp] = null;
      game.lastEvent = { type: 'explosion', board: b, index: c, victim: symbol };
      exploded = true;
    } else if (samePos(game.mines[symbol], { board: b, index: c }, true)) {
      game.mines[symbol] = null;
    }
    if (minePos !== null) {
      game.mines[symbol] = minePos;
      game.minesLeft[symbol] = false;
      if (!game.mineCooldown) game.mineCooldown = { X: 0, O: 0 };
      game.mineCooldown[symbol] = SUPER_MINE_COOLDOWN_TURNS;
      placedMine = true;
    }
  }

  tickSuperMineCooldown(game, symbol, placedMine);

  if (exploded) {
    game.turn = opp;
    game.active = game.subWinner[c] ? null : c;
    return { ok: true };
  }

  game.subs[b][c] = symbol;
  if (game.mode === 'limit') {
    game.order[symbol].push({ board: b, index: c });
    if (game.order[symbol].length > game.limit) {
      const old = game.order[symbol].shift();
      if (old) game.subs[old.board][old.index] = null;
    }
  }
  maybeEarthquake(game);

  if (recomputeSuperWinners(game)) return { ok: true };
  game.turn = opp;
  game.active = game.subWinner[c] ? null : c;
  return { ok: true };
}

function viewFor(game, symbol) {
  const v = cloneState(game);
  if (v.mines) { v.myMine = v.mines[symbol]; delete v.mines; }
  return v;
}

// ---------- IA vs Máquina ('easy' | 'normal' | 'impossible') ----------
const clonePos = (p) => (p && typeof p === 'object' ? { ...p } : p);

function cloneState(g) {
  const c = { ...g };
  if (g.board) c.board = g.board.slice();
  if (g.subs) c.subs = g.subs.map((s) => s.slice());
  if (g.subWinner) c.subWinner = g.subWinner.slice();
  if (g.line) c.line = g.line.slice();
  if (g.order) c.order = { X: g.order.X.map(clonePos), O: g.order.O.map(clonePos) };
  if (g.blocks) c.blocks = g.blocks.map((b) => ({ ...b }));
  if (g.mines) c.mines = { X: clonePos(g.mines.X), O: clonePos(g.mines.O) };
  if (g.minesLeft) c.minesLeft = { ...g.minesLeft };
  if (g.mineCooldown) c.mineCooldown = { ...g.mineCooldown };
  if (g.lastMove) c.lastMove = clonePos(g.lastMove);
  if (g.lastEvent) c.lastEvent = { ...g.lastEvent };
  return c;
}

function legalMoves(game) {
  const moves = [];
  if (game.winner || game.draw) return moves;
  if (game.isSuper) {
    for (let b = 0; b < 9; b++) {
      if (game.subWinner[b] || (game.active !== null && game.active !== b)) continue;
      if (game.mode === 'gravity') {
        for (let col = 0; col < 3; col++) if (game.subs[b][col] === null) moves.push({ board: b, index: col });
      } else {
        for (let i = 0; i < 9; i++) {
          if (game.subs[b][i] === null && !isBlocked(game, { board: b, index: i })) moves.push({ board: b, index: i });
        }
      }
    }
    return moves;
  }
  if (game.mode === 'gravity') {
    for (let c = 0; c < game.gridSize; c++) if (game.board[c] === null) moves.push({ index: c });
    return moves;
  }
  for (let i = 0; i < game.board.length; i++) {
    if (game.board[i] === null && !isBlocked(game, i)) moves.push({ index: i });
  }
  return moves;
}

function evalBoard(sim, aiSym) {
  const oppSym = other(aiSym);
  if (sim.winner === aiSym) return 100000;
  if (sim.winner === oppSym) return -100000;
  if (sim.draw) return 0;

  if (sim.isSuper) {
    let score = 0;
    for (let b = 0; b < 9; b++) {
      if (sim.subWinner[b] === aiSym) score += (b === 4 ? 350 : 250);
      else if (sim.subWinner[b] === oppSym) score -= (b === 4 ? 350 : 250);
    }
    for (const line of getLines(3, 3)) {
      const a = line.filter((i) => sim.subWinner[i] === aiSym).length;
      const o = line.filter((i) => sim.subWinner[i] === oppSym).length;
      if (a > 0 && o === 0) score += a * a * 120;
      if (o > 0 && a === 0) score -= o * o * 120;
    }
    return score;
  }

  let score = 0;
  const n = sim.gridSize;
  const center = Math.floor(n / 2);
  if (n % 2 === 1 && sim.board[center * n + center] === aiSym) score += 40;

  for (const line of getLines(n, sim.winLen)) {
    const a = line.filter((i) => sim.board[i] === aiSym).length;
    const o = line.filter((i) => sim.board[i] === oppSym).length;
    if (a > 0 && o === 0) score += Math.pow(10, a);
    else if (o > 0 && a === 0) score -= Math.pow(10, o) * 1.15;
  }
  return score;
}

function minimax(sim, depth, maxDepth, alpha, beta, maximizing, aiSym) {
  if (sim.winner || sim.draw || depth >= maxDepth) {
    const base = evalBoard(sim, aiSym);
    if (base > 50000) return base - depth * 10;
    if (base < -50000) return base + depth * 10;
    return base;
  }

  const moves = legalMoves(sim);
  if (!moves.length) return 0;

  const sym = maximizing ? aiSym : other(aiSym);
  let best = maximizing ? -Infinity : Infinity;
  for (const m of moves) {
    const next = cloneState(sim);
    if (!play(next, sym, m).ok) continue;
    const val = minimax(next, depth + 1, maxDepth, alpha, beta, !maximizing, aiSym);
    if (maximizing) {
      if (val > best) best = val;
      if (best > alpha) alpha = best;
    } else {
      if (val < best) best = val;
      if (best < beta) beta = best;
    }
    if (beta <= alpha) break;
  }
  return best;
}

function chooseAiMove(game, symbol, difficulty = 'impossible') {
  const diff = AI_DIFFS.includes(difficulty) ? difficulty : 'impossible';
  const moves = legalMoves(game);
  if (!moves.length) return null;

  const ownMine = game.mode === 'mine' && game.mines ? game.mines[symbol] : null;
  const safeMoves = ownMine != null
    ? moves.filter((m) => !samePos(ownMine, game.isSuper ? { board: m.board, index: m.index } : m.index, game.isSuper))
    : moves;
  const pool = safeMoves.length ? safeMoves : moves;
  const randPick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  if (diff === 'easy') return randPick(pool);

  if (diff === 'normal') {
    for (const m of pool) {
      const s = cloneState(game);
      if (play(s, symbol, m).ok && s.winner === symbol) return m;
    }
    const opp = other(symbol);
    for (const m of pool) {
      const s = cloneState(game);
      s.turn = opp;
      if (play(s, opp, m).ok && s.winner === opp) return m;
    }
    if (Math.random() < 0.35) return randPick(pool);
  }

  const isExactSmall = (!game.isSuper && game.mode === 'classic' && game.gridSize === 3);
  const maxDepth = isExactSmall ? 9 : (game.isSuper ? 3 : (game.gridSize === 3 ? 6 : game.gridSize === 4 ? 4 : 3));

  let bestScore = -Infinity;
  let bestMoves = [];
  for (const m of pool) {
    const next = cloneState(game);
    if (!play(next, symbol, m).ok) continue;
    const score = minimax(next, 0, maxDepth, -Infinity, Infinity, false, symbol);
    if (score > bestScore) { bestScore = score; bestMoves = [m]; }
    else if (score === bestScore) bestMoves.push(m);
  }

  return bestMoves.length ? randPick(bestMoves) : pool[0];
}

const api = {
  newGame, play, playTimeout, randomAction, viewFor, stepBlocks, triggerEarthquake,
  MODES, SIZES, TIMES, winLenFor, chooseAiMove, AI_DIFFS,
  BLOCK_SPAWN_TURNS, BLOCK_LIFE_TURNS, EARTHQUAKE_EVERY, EARTHQUAKE_DIRS,
  SUPER_MINE_COOLDOWN_TURNS,
};
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else window.Game = api;
})();
