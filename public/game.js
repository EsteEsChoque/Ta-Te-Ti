// Reglas del tateti. Sin dependencias de red: el servidor solo llama a newGame / play / viewFor.
//
// Modos:
//   classic    : elegís una casilla.
//   gravity    : elegís una columna y la pieza cae hasta la casilla libre más baja.
//   limit      : máximo (size + 1) piezas por jugador; al poner una más, desaparece la más vieja.
//   mine       : una vez por partida podés esconder una mina junto a tu jugada (en super tateti se recupera cada 5 turnos).
//   blocks     : podés colocar un bloqueo 🧱 junto a tu jugada; se recupera tras N turnos propios y dura M turnos según el tablero.
//   fire       : cada 5 turnos propios podés prender fuego una ficha rival (junto a tu jugada): a los 2 turnos se quema y desaparece.
//   earthquake : patear la mesa — a partir de la 2.ª jugada (y cada 3 jugadas), se habilita desplazar todo el tablero;
//                si lo desplazás en tu turno, entra en enfriamiento por 3 turnos tuyos. Lo que sale desaparece.
//                En super tateti, los subtableros ya resueltos no se mueven y lo que cae en ellos desaparece.
//
// Tableros: 3x3, 4x4, 5x5 o 'super' (9 subtableros de 3x3, combinable con cualquiera de los modos anteriores).
//
// Posiciones: en una grilla son un número (índice); en el super tateti son { board, index }.
// Todo el código es común: solo las funciones de "posición" de abajo distinguen un caso del otro.

(function () {
'use strict';

const BASE_MODES = ['classic', 'gravity'];                                  // se juegan solos
const MODIFIERS = ['limit', 'mine', 'blocks', 'earthquake', 'fire'];         // se pueden combinar entre sí
const MODES = [...BASE_MODES, ...MODIFIERS];
const SIZES = [3, 4, 5];
const TIMES = [0, 1, 2, 3, 4, 5];
const AI_DIFFS = ['easy', 'normal', 'impossible'];

const BLOCK_LIFE_TURNS = 3;
const BLOCK_COOLDOWN_TURNS = 2;
const EARTHQUAKE_EVERY = 3;
const EARTHQUAKE_FIRST_MOVE = 2;
const SHIFT_COOLDOWN_TURNS = 3;
const EARTHQUAKE_DIRS = ['up', 'down', 'left', 'right'];
const SUPER_MINE_COOLDOWN_TURNS = 5;
const FIRE_BURN_TURNS = 2;       // jugadas (de cualquiera) hasta que la ficha se quema
const FIRE_EVERY_TURNS = 5;      // el fuego se puede usar en el 5.º turno propio después del último
const DIR_DELTA = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };

function blockConfigFor(game) {
  if (game.isSuper) return { cooldown: BLOCK_COOLDOWN_TURNS, life: BLOCK_LIFE_TURNS };
  if (game.gridSize <= 3) return { cooldown: 3, life: 2 };
  if (game.gridSize >= 5) return { cooldown: 2, life: 4 };
  return { cooldown: BLOCK_COOLDOWN_TURNS, life: BLOCK_LIFE_TURNS };
}

// Modos de una partida: 'limit+mine', ['limit','mine'] o un modo suelto. Clásico y gravedad van solos; sin nada válido, clásico.
function normModes(raw) {
  const list = (Array.isArray(raw) ? raw : String(raw == null ? '' : raw).split('+')).map((m) => (m === 'super' ? 'classic' : m));
  if (list.includes('gravity')) return ['gravity'];
  const mods = MODIFIERS.filter((m) => list.includes(m));
  return mods.length ? mods : ['classic'];
}
const has = (g, m) => g.modes.includes(m);

const winLenFor = (size) => (size === 5 ? 4 : size);
const other = (s) => (s === 'X' ? 'O' : 'X');
const err = (error) => ({ ok: false, error });
const OK = { ok: true };
const isIdx = (n, max) => Number.isInteger(n) && n >= 0 && n < max;
const isObj = (p) => p !== null && typeof p === 'object';
const range = (n) => Array.from({ length: n }, (_, i) => i);
const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];
const SYMS = ['X', 'O'];
const both = (v) => ({ X: v, O: v });                                       // un valor para cada jugador
const copyAll = (src, dst, keys) => { for (const k of keys) if (src[k]) dst[k] = { ...src[k] }; };

// ---------- Líneas ganadoras ----------
const lineCache = new Map();
function getLines(size, k) {
  const key = size + ':' + k;
  if (lineCache.has(key)) return lineCache.get(key);
  const lines = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
        const er = r + (k - 1) * dr, ec = c + (k - 1) * dc;
        if (er < 0 || er >= size || ec < 0 || ec >= size) continue;
        lines.push(range(k).map((i) => (r + i * dr) * size + (c + i * dc)));
      }
    }
  }
  lineCache.set(key, lines);
  return lines;
}
const findWin = (cells, size, k, sym) => getLines(size, k).find((l) => l.every((i) => cells[i] === sym)) || null;

function dropIndex(cells, size, idx) {
  const col = idx % size;
  for (let r = size - 1; r >= 0; r--) if (cells[r * size + col] === null) return r * size + col;
  return -1;
}

// ---------- Posiciones (grilla: número · super: { board, index }) ----------
const makePos = (g, board, index) => (g.isSuper ? { board, index } : index);
const asObj = (p) => (isObj(p) ? p : { index: p });                 // formato de bloques y eventos
const cellsAt = (g, p) => (g.isSuper ? g.subs[p.board] : g.board);
const idxOf = (g, p) => (g.isSuper ? p.index : p);
const getCell = (g, p) => cellsAt(g, p)[idxOf(g, p)];
const setCell = (g, p, v) => { cellsAt(g, p)[idxOf(g, p)] = v; };
const samePos = (a, b) => {
  if (a == null || b == null) return false;
  return isObj(a) || isObj(b) ? (a.board === b.board && a.index === b.index) : a === b;
};
const isBlocked = (g, pos) => !!g.blocks && g.blocks.some((b) => samePos(b, asObj(pos)));

// Coordenadas globales (fila, columna) de una posición, para desplazar al patear la mesa.
const sideOf = (g) => (g.isSuper ? 9 : g.gridSize);
function toRC(g, p) {
  if (!g.isSuper) return [Math.floor(p / g.gridSize), p % g.gridSize];
  return [Math.floor(p.board / 3) * 3 + Math.floor(p.index / 3), (p.board % 3) * 3 + (p.index % 3)];
}
function fromRC(g, r, c) {
  if (!g.isSuper) return r * g.gridSize + c;
  return { board: Math.floor(r / 3) * 3 + Math.floor(c / 3), index: (r % 3) * 3 + (c % 3) };
}
function shiftPos(g, p, dir) {
  const [r, c] = toRC(g, p), [dr, dc] = DIR_DELTA[dir], n = sideOf(g);
  const nr = r + dr, nc = c + dc;
  return nr < 0 || nr >= n || nc < 0 || nc >= n ? null : fromRC(g, nr, nc);
}
// Destino al patear la mesa. En super tateti los subtableros ya resueltos (ganados o empatados) no se mueven,
// y lo que intenta entrar en uno de ellos desaparece (destino null).
function shiftDest(g, p, dir) {
  if (g.isSuper && g.subWinner[p.board]) return p;
  const d = shiftPos(g, p, dir);
  return d !== null && g.isSuper && g.subWinner[d.board] ? null : d;
}
// Todas las posiciones, en orden de fila/columna (invertido si el desplazamiento va hacia abajo/derecha).
function allPositions(g, dir) {
  const seq = range(sideOf(g));
  const rows = dir === 'down' ? [...seq].reverse() : seq, cols = dir === 'right' ? [...seq].reverse() : seq;
  return rows.flatMap((r) => cols.map((c) => fromRC(g, r, c)));
}

// ---------- Partida nueva ----------
function newGame(config = {}) {
  const isSuper = config.size === 'super' || config.boardType === 'super' || config.mode === 'super';
  const modes = normModes(config.modes || config.mode);
  const mode = modes.join('+');
  const gridSize = isSuper ? 3 : (SIZES.includes(config.size) ? config.size : 3);

  const g = {
    mode, modes, isSuper,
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
    g.subs = range(9).map(() => Array(9).fill(null));
    g.subWinner = Array(9).fill(null);
    g.active = 4;
  } else {
    g.board = Array(gridSize * gridSize).fill(null);
  }

  if (modes.includes('limit')) { g.limit = gridSize + 1; g.order = { X: [], O: [] }; }
  if (modes.includes('blocks')) ensureBlockState(g);
  if (modes.includes('earthquake')) { g.moveCount = 0; g._shiftedThisTurn = false; ensureShiftState(g); }
  if (modes.includes('fire')) { g.burning = []; g.fireCd = both(0); }
  if (modes.includes('mine')) {
    g.mines = both(null);
    g.minesLeft = both(true);
    if (isSuper) { g.mineCooldown = both(0); g.mineCooldownMax = SUPER_MINE_COOLDOWN_TURNS; }
  }
  return g;
}

// ---------- Final de partida ----------
function recomputeSuperWinners(game) {
  game.subs.forEach((cells, b) => {
    game.subWinner[b] = findWin(cells, 3, 3, 'X') ? 'X' : findWin(cells, 3, 3, 'O') ? 'O' : cells.every(Boolean) ? 'D' : null;
  });

  for (const sym of SYMS) {
    const line = findWin(game.subWinner, 3, 3, sym);
    if (line) { Object.assign(game, { winner: sym, line, reason: 'line', draw: false }); return true; }
  }
  if (game.subWinner.every(Boolean)) {
    const xs = game.subWinner.filter((w) => w === 'X').length;
    const os = game.subWinner.filter((w) => w === 'O').length;
    if (xs === os) Object.assign(game, { draw: true, winner: null, line: null });
    else Object.assign(game, { winner: xs > os ? 'X' : 'O', reason: 'count', line: null, draw: false });
    return true;
  }
  Object.assign(game, { winner: null, line: null, draw: false });
  return false;
}

// Devuelve true si la jugada terminó la partida (gana alguien o hay empate).
function checkGridEnd(game, symbol) {
  for (const who of [symbol, other(symbol)]) {
    const line = findWin(game.board, game.gridSize, game.winLen, who);
    if (line) { game.winner = who; game.line = line; return true; }
  }
  if (game.board.every(Boolean)) { game.draw = true; return true; }
  return false;
}

function tickSuperMineCooldown(game, symbol, placedMineThisTurn) {
  if (!game.isSuper || !has(game, 'mine') || placedMineThisTurn) return;
  if (!game.mineCooldown) game.mineCooldown = both(0);
  if (!game.minesLeft[symbol] && game.mineCooldown[symbol] > 0 && --game.mineCooldown[symbol] === 0) {
    game.minesLeft[symbol] = true;
  }
}

// ---------- Bloques colocables por jugador ----------
function ensureBlockState(game) {
  const bCfg = blockConfigFor(game);
  if (!Array.isArray(game.blocks)) game.blocks = [];
  if (!game.blockReady) game.blockReady = both(true);
  if (!game.blockCooldown) game.blockCooldown = both(0);
  if (!game.blockCooldownMax) game.blockCooldownMax = bCfg.cooldown;
  if (!game.blockLife) game.blockLife = bCfg.life;
}

function stepBlocks(game, symbol, placedBlockThisTurn) {
  if (!has(game, 'blocks')) return false;
  ensureBlockState(game);
  let changed = false;

  if (!game.winner && !game.draw && game.blocks.length > 0) {
    game.blocks.forEach((b) => b.turnsLeft--);
    const remaining = game.blocks.filter((b) => b.turnsLeft > 0);
    if (remaining.length !== game.blocks.length) {
      game.blocks = remaining;
      changed = true;
    }
  }

  if (placedBlockThisTurn) {
    game.blockReady[symbol] = false;
    game.blockCooldown[symbol] = game.blockCooldownMax;
    changed = true;
  } else if (!game.blockReady[symbol] && game.blockCooldown[symbol] > 0) {
    game.blockCooldown[symbol]--;
    if (game.blockCooldown[symbol] === 0) {
      game.blockReady[symbol] = true;
    }
    changed = true;
  }
  return changed;
}

// Modo piezas limitadas: olvida que una pieza (ya desaparecida o quemada) estuvo puesta.
function dropFromOrder(game, pos) {
  if (game.order) for (const sym of SYMS) game.order[sym] = game.order[sym].filter((p) => !samePos(asObj(p), asObj(pos)));
}

// ---------- Fuego ----------
const isBurning = (g, pos) => !!g.burning && g.burning.some((f) => samePos(f, asObj(pos)));

// Tras cada jugada: las fichas en llamas pierden un turno (y se queman al llegar a 0),
// se prende la nueva ficha (si hubo) y se actualiza la recarga de quien jugó.
function stepFire(game, symbol, ignitePos) {
  let burned = false;
  game.burning = game.burning.filter((f) => {
    if (--f.turnsLeft > 0) return true;
    setCell(game, game.isSuper ? f : f.index, null);
    dropFromOrder(game, f);
    burned = true;
    return false;
  });
  if (ignitePos !== null) {
    game.fireCd[symbol] = FIRE_EVERY_TURNS - 1;
    if (getCell(game, ignitePos) === other(symbol)) {      // (puede haber desaparecido en esta misma jugada, p. ej. por piezas limitadas)
      game.burning.push({ ...asObj(ignitePos), turnsLeft: FIRE_BURN_TURNS });
      game.lastEvent = { type: 'ignite', ...asObj(ignitePos), victim: other(symbol) };
    }
  } else {
    if (game.fireCd[symbol] > 0) game.fireCd[symbol]--;
    if (burned) game.lastEvent = { type: 'burned' };
  }
}

// ---------- Patear la mesa (earthquake) ----------
function ensureShiftState(game) {
  if (!game.shiftCooldown) game.shiftCooldown = both(0);
  if (!game.shiftReady) game.shiftReady = both(false);
}

function canShiftNow(game, symbol) {
  if (!has(game, 'earthquake')) return false;
  ensureShiftState(game);
  return game.shiftCooldown[symbol] === 0 && !!game.shiftReady[symbol] && !game._shiftedThisTurn;
}

function shiftEntities(game, dir) {
  // Bloques y fichas en llamas se mueven con la mesa; los que salen (o caen en un subtablero resuelto) desaparecen.
  const moved = (list) => list
    .map((e) => {
      const dest = shiftDest(game, game.isSuper ? e : e.index, dir);
      return dest === null ? null : { ...e, ...asObj(dest) };
    })
    .filter(Boolean);
  if (game.blocks) game.blocks = moved(game.blocks);
  if (game.burning) game.burning = moved(game.burning);
  if (game.mines) {
    for (const sym of SYMS) {
      const m = game.mines[sym];
      if (m == null) continue;
      const dest = shiftDest(game, m, dir);
      game.mines[sym] = (dest !== null && !getCell(game, dest)) ? dest : null;
    }
  }
  if (game.order) {
    for (const sym of SYMS) {
      game.order[sym] = game.order[sym]
        .map((p) => shiftDest(game, p, dir))
        .filter((dest) => dest !== null && getCell(game, dest) === sym);
    }
  }
}

function applyShift(game, dir, symbol = null) {
  ensureShiftState(game);
  const lost = [];
  const next = game.isSuper
    ? { isSuper: true, subs: range(9).map(() => Array(9).fill(null)) }
    : { isSuper: false, board: Array(game.board.length).fill(null) };

  for (const pos of allPositions(game, dir)) {
    const val = getCell(game, pos);
    if (!val) continue;
    const dest = shiftDest(game, pos, dir);
    if (dest === null) lost.push({ ...asObj(pos), symbol: val });
    else setCell(next, dest, val);
  }
  if (game.isSuper) game.subs = next.subs; else game.board = next.board;
  shiftEntities(game, dir);

  if (symbol) {
    game.shiftCooldown[symbol] = SHIFT_COOLDOWN_TURNS;
    game.shiftReady[symbol] = false;
  }
  game.lastEvent = { type: 'earthquake', dir, by: symbol, lost };
}

function shiftBoard(game, symbol, dir) {
  if (game.winner || game.draw) return err('GAME_OVER');
  if (symbol !== game.turn) return err('NOT_YOUR_TURN');
  if (!has(game, 'earthquake')) return err('SHIFT_UNAVAILABLE');
  if (!EARTHQUAKE_DIRS.includes(dir)) return err('INVALID_DIR');
  if (game._shiftedThisTurn) return err('SHIFT_ALREADY_USED');
  if (!canShiftNow(game, symbol)) return err('SHIFT_COOLDOWN');

  applyShift(game, dir, symbol);
  game._shiftedThisTurn = true;
  if (game.isSuper ? recomputeSuperWinners(game) : checkGridEnd(game, symbol)) {
    game._shiftedThisTurn = false;
  }
  unstick(game);
  return OK;
}

function advanceEarthquakeCycle(game, symbol) {
  if (!has(game, 'earthquake')) return;
  ensureShiftState(game);

  const alreadyShifted = !!game._shiftedThisTurn;
  game._shiftedThisTurn = false;

  if (!alreadyShifted && game.shiftCooldown[symbol] > 0) {
    game.shiftCooldown[symbol]--;
  }

  game.moveCount = (game.moveCount || 0) + 1;
  if (
    game.moveCount === EARTHQUAKE_FIRST_MOVE ||
    (game.moveCount > EARTHQUAKE_FIRST_MOVE && (game.moveCount - EARTHQUAKE_FIRST_MOVE) % EARTHQUAKE_EVERY === 0)
  ) {
    game.shiftReady.X = true;
    game.shiftReady.O = true;
  }
}

// ---------- Jugada ----------
function play(game, symbol, action = {}) {
  if (game.winner || game.draw) return err('GAME_OVER');
  if (symbol !== game.turn) return err('NOT_YOUR_TURN');
  const r = playMove(game, symbol, action);
  if (r.ok) {
    game.timedOut = null;
    unstick(game);
  }
  return r;
}

// Si los bloques tapan todas las casillas libres, nadie podría jugar: se deshacen.
function unstick(game) {
  if (has(game, 'blocks') && game.blocks && game.blocks.length && !game.winner && !game.draw && !legalMoves(game).length) {
    game.blocks = [];
    game.lastEvent = { type: 'blocksCleared' };
  }
}

// Casilla de una acción extra ya validada y normalizada, o null. En super, un número suelto vale como índice del
// subtablero `defBoard` (si se indica).
function parseTarget(g, raw, defBoard) {
  const p = g.isSuper && !isObj(raw) && defBoard != null ? { board: defBoard, index: raw } : raw;
  if (g.isSuper) return isObj(p) && isIdx(p.board, 9) && isIdx(p.index, 9) ? { board: p.board, index: p.index } : null;
  return isIdx(p, g.gridSize * g.gridSize) ? p : null;
}

function playMove(game, symbol, a) {
  const sup = game.isSuper, n = game.gridSize, opp = other(symbol);
  const b = sup ? a.board : 0;
  if ((sup && !isIdx(b, 9)) || !isIdx(a.index, sup ? 9 : n * n)) return err('INVALID_CELL');
  if (sup) {
    if (game.subWinner[b]) return err('SUB_DONE');
    if (game.active !== null && b !== game.active) return err('WRONG_SUB');
  }

  const cells = sup ? game.subs[b] : game.board;
  let idx = a.index;
  if (has(game, 'gravity')) {
    idx = dropIndex(cells, n, idx);
    if (idx < 0) return err('COLUMN_FULL');
  } else if (cells[idx]) {
    return err('CELL_TAKEN');
  }
  const pos = makePos(game, b, idx);
  if (isBlocked(game, pos)) return err('CELL_BLOCKED');

  // Mina opcional junto a la jugada. En super puede ser { board, index } o solo un índice (mismo subtablero).
  let minePos = null;
  if (has(game, 'mine') && a.mine != null) {
    if (!game.minesLeft[symbol]) return err('MINE_USED');
    const m = parseTarget(game, a.mine, b);
    if (m === null || getCell(game, m) || isBlocked(game, m)) return err('MINE_INVALID');
    if (samePos(m, pos)) return err('MINE_SAME_CELL');
    minePos = m;
  }

  // Bloqueo opcional junto a la jugada (mismo formato que la mina).
  let blockPos = null;
  if (has(game, 'blocks') && a.block != null) {
    ensureBlockState(game);
    if (!game.blockReady[symbol] || game.blockCooldown[symbol] > 0) return err('BLOCK_COOLDOWN');
    const blk = parseTarget(game, a.block, b);
    if (blk === null || getCell(game, blk) || isBlocked(game, blk)) return err('BLOCK_INVALID');
    if (samePos(blk, pos)) return err('BLOCK_SAME_CELL');
    if (samePos(blk, minePos) || (game.mines && samePos(game.mines[symbol], blk))) return err('BLOCK_INVALID');   // no tapar tu propia mina
    blockPos = blk;
  }

  // Fuego opcional junto a la jugada: apunta a una ficha rival que todavía no se esté quemando (en super, siempre { board, index }).
  let ignitePos = null;
  if (has(game, 'fire') && a.ignite != null) {
    if (game.fireCd[symbol] > 0) return err('FIRE_COOLDOWN');
    const t = parseTarget(game, a.ignite, null);
    if (t === null || getCell(game, t) !== opp || isBurning(game, t)) return err('FIRE_INVALID');
    ignitePos = t;
  }

  const keepEarthquakeEvent = has(game, 'earthquake') && game._shiftedThisTurn && game.lastEvent && game.lastEvent.type === 'earthquake';
  if (!keepEarthquakeEvent) game.lastEvent = null;
  game.lastMove = pos;
  game.plies = (game.plies || 0) + 1;
  let exploded = false;

  if (has(game, 'mine')) {
    if (samePos(game.mines[opp], pos)) {
      game.mines[opp] = null;
      game.lastEvent = { type: 'explosion', ...(sup ? { board: b } : {}), index: idx, victim: symbol };
      exploded = true;
    } else if (samePos(game.mines[symbol], pos)) {
      game.mines[symbol] = null;
    }
    if (minePos !== null) {
      game.mines[symbol] = minePos;
      game.minesLeft[symbol] = false;
      if (sup) {
        if (!game.mineCooldown) game.mineCooldown = both(0);
        game.mineCooldown[symbol] = SUPER_MINE_COOLDOWN_TURNS;
      }
    }
  }
  tickSuperMineCooldown(game, symbol, minePos !== null);

  const nextActive = () => { if (sup) game.active = game.subWinner[idx] ? null : idx; };
  if (exploded) {
    if (has(game, 'earthquake')) advanceEarthquakeCycle(game, symbol);
    if (has(game, 'blocks')) stepBlocks(game, symbol, false);
    if (has(game, 'fire')) stepFire(game, symbol, ignitePos);
    game.turn = opp;
    nextActive();
    return OK;
  }

  setCell(game, pos, symbol);
  if (has(game, 'limit')) {
    game.order[symbol].push(pos);
    if (game.order[symbol].length > game.limit) {
      const old = game.order[symbol].shift();
      setCell(game, old, null);
      if (game.burning) game.burning = game.burning.filter((f) => !samePos(f, asObj(old)));   // si ardía, ya no hay nada que quemar
    }
  }
  if (has(game, 'earthquake')) advanceEarthquakeCycle(game, symbol);
  if (has(game, 'fire')) stepFire(game, symbol, ignitePos);

  const ended = sup ? recomputeSuperWinners(game) : checkGridEnd(game, symbol);
  if (blockPos !== null && !ended) {
    ensureBlockState(game);
    game.blocks.push({ ...asObj(blockPos), turnsLeft: game.blockLife });
  }
  if (has(game, 'blocks')) {
    stepBlocks(game, symbol, blockPos !== null);
  }

  if (ended) return OK;
  game.turn = opp;
  nextActive();
  return OK;
}

const randomAction = (game) => pickRandom(legalMoves(game));

function playTimeout(game) {
  if (game.winner || game.draw) return err('GAME_OVER');
  const sym = game.turn;
  const r = play(game, sym, randomAction(game));
  if (r.ok) game.timedOut = sym;
  return r;
}

function viewFor(game, symbol) {
  const v = cloneState(game);
  if (v.mines) { v.myMine = v.mines[symbol]; delete v.mines; }
  return v;
}

// ---------- IA vs Máquina ('easy' | 'normal' | 'impossible') ----------
const clonePos = (p) => (isObj(p) ? { ...p } : p);

function cloneState(g) {
  const c = { ...g };
  if (g.board) c.board = g.board.slice();
  if (g.subs) c.subs = g.subs.map((s) => s.slice());
  if (g.subWinner) c.subWinner = g.subWinner.slice();
  if (g.line) c.line = g.line.slice();
  if (g.order) c.order = { X: g.order.X.map(clonePos), O: g.order.O.map(clonePos) };
  if (g.blocks) c.blocks = g.blocks.map((b) => ({ ...b }));
  if (g.mines) c.mines = { X: clonePos(g.mines.X), O: clonePos(g.mines.O) };
  if (g.burning) c.burning = g.burning.map((b) => ({ ...b }));
  copyAll(g, c, ['blockReady', 'blockCooldown', 'fireCd', 'minesLeft', 'mineCooldown', 'shiftCooldown', 'shiftReady']);
  if (g.lastMove) c.lastMove = clonePos(g.lastMove);
  if (g.lastEvent) c.lastEvent = { ...g.lastEvent };
  return c;
}

function legalMoves(game) {
  if (game.winner || game.draw) return [];
  const sup = game.isSuper, n = game.gridSize, moves = [];
  const boards = sup ? range(9).filter((b) => !game.subWinner[b] && (game.active === null || game.active === b)) : [0];
  for (const b of boards) {
    const cells = sup ? game.subs[b] : game.board;
    const mv = (index) => (sup ? { board: b, index } : { index });
    if (has(game, 'gravity')) range(n).forEach((col) => { if (cells[col] === null) moves.push(mv(col)); });
    else cells.forEach((v, i) => { if (v === null && !isBlocked(game, makePos(game, b, i))) moves.push(mv(i)); });
  }
  return moves;
}

function evalBoard(sim, aiSym) {
  const opp = other(aiSym);
  if (sim.winner === aiSym) return 100000;
  if (sim.winner === opp) return -100000;
  if (sim.draw) return 0;

  let score = 0;
  if (sim.isSuper) {
    sim.subWinner.forEach((w, b) => { if (w === aiSym || w === opp) score += (w === aiSym ? 1 : -1) * (b === 4 ? 350 : 250); });
    for (const line of getLines(3, 3)) {
      const a = line.filter((i) => sim.subWinner[i] === aiSym).length;
      const o = line.filter((i) => sim.subWinner[i] === opp).length;
      if (a > 0 && o === 0) score += a * a * 120;
      if (o > 0 && a === 0) score -= o * o * 120;
    }
    return score;
  }

  const n = sim.gridSize, center = Math.floor(n / 2);
  if (n % 2 === 1 && sim.board[center * n + center] === aiSym) score += 40;
  for (const line of getLines(n, sim.winLen)) {
    const a = line.filter((i) => sim.board[i] === aiSym).length;
    const o = line.filter((i) => sim.board[i] === opp).length;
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
    const next = simulate(sim, sym, m);
    if (!next) continue;
    const val = minimax(next, depth + 1, maxDepth, alpha, beta, !maximizing, aiSym);
    if (maximizing) { best = Math.max(best, val); alpha = Math.max(alpha, best); }
    else { best = Math.min(best, val); beta = Math.min(beta, best); }
    if (beta <= alpha) break;
  }
  return best;
}

// Simula la jugada m de sym sobre una copia; devuelve la copia si fue legal.
function simulate(game, sym, m, forceTurn) {
  const s = cloneState(game);
  if (forceTurn) s.turn = sym;
  return play(s, sym, m).ok ? s : null;
}

// En modo fuego la máquina, si puede, prende una ficha rival al azar (la mitad de las veces).
function withFire(game, symbol, move) {
  if (!move || !has(game, 'fire') || game.fireCd[symbol] > 0 || Math.random() < 0.5) return move;
  const targets = range(game.isSuper ? 81 : game.board.length)
    .map((k) => (game.isSuper ? { board: Math.floor(k / 9), index: k % 9 } : k))
    .filter((p) => getCell(game, p) === other(symbol) && !isBurning(game, p));
  return targets.length ? { ...move, ignite: pickRandom(targets) } : move;
}

function chooseAiMove(game, symbol, difficulty = 'impossible') {
  return withFire(game, symbol, chooseBaseMove(game, symbol, difficulty));
}

function chooseBaseMove(game, symbol, difficulty) {
  const diff = AI_DIFFS.includes(difficulty) ? difficulty : 'impossible';
  const moves = legalMoves(game);
  if (!moves.length) return null;

  // Nunca pisar la propia mina (si hay alternativa).
  const ownMine = has(game, 'mine') && game.mines ? game.mines[symbol] : null;
  const safeMoves = ownMine != null
    ? moves.filter((m) => !samePos(ownMine, game.isSuper ? { board: m.board, index: m.index } : m.index))
    : moves;
  const pool = safeMoves.length ? safeMoves : moves;

  if (diff === 'easy') return pickRandom(pool);

  if (diff === 'normal') {
    const opp = other(symbol);
    for (const [who, forceTurn] of [[symbol, false], [opp, true]]) {      // ganar ya, o bloquear al rival
      for (const m of pool) { const s = simulate(game, who, m, forceTurn); if (s && s.winner === who) return m; }
    }
    if (Math.random() < 0.35) return pickRandom(pool);
  }

  const maxDepth = (!game.isSuper && game.mode === 'classic' && game.gridSize === 3) ? 9
    : game.isSuper ? 3 : ({ 3: 6, 4: 4 }[game.gridSize] || 3);

  let bestScore = -Infinity, bestMoves = [];
  for (const m of pool) {
    const next = simulate(game, symbol, m);
    if (!next) continue;
    const score = minimax(next, 0, maxDepth, -Infinity, Infinity, false, symbol);
    if (score > bestScore) { bestScore = score; bestMoves = [m]; }
    else if (score === bestScore) bestMoves.push(m);
  }
  return bestMoves.length ? pickRandom(bestMoves) : pool[0];
}

// Piezas internas que usa la IA fuerte (ai.js); no son parte de la API para el servidor.
const internals = {
  cloneState, legalMoves, getLines, getCell, samePos, isBlocked, isBurning, asObj, canShiftNow, dropIndex, makePos,
  other, has, legacyChoose: chooseBaseMove,
};

const api = {
  internals, newGame, play, shiftBoard, playTimeout, randomAction, viewFor, stepBlocks,
  MODES, BASE_MODES, MODIFIERS, normModes, SIZES, TIMES, winLenFor, chooseAiMove, AI_DIFFS,
  BLOCK_LIFE_TURNS, BLOCK_COOLDOWN_TURNS, EARTHQUAKE_EVERY, EARTHQUAKE_FIRST_MOVE,
  SHIFT_COOLDOWN_TURNS, EARTHQUAKE_DIRS, SUPER_MINE_COOLDOWN_TURNS,
  FIRE_BURN_TURNS, FIRE_EVERY_TURNS,
};
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else (typeof window !== 'undefined' ? window : self).Game = api;   // navegador o Web Worker
})();