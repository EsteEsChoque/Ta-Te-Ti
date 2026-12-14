// IA "imposible": busca varias jugadas hacia adelante (minimax con poda alfa-beta y profundización por tiempo) usando
// TODOS los elementos de la partida: minas, bloques, fuego, terremoto y piezas limitadas. Una "acción" es una jugada
// completa: opcionalmente patear la mesa, la casilla elegida y los extras (mina / bloque / fuego) de ese turno.
// No hace trampa: no mira la mina escondida del rival.
// Se usa como  Game.chooseAiMove(game, símbolo, 'impossible', milisegundos).
(function () {
'use strict';
const Game = typeof module === 'object' && module.exports ? require('./game') : (typeof window !== 'undefined' ? window : self).Game;
const I = Game.internals;
const { cloneState, legalMoves, getLines, getCell, samePos, isBlocked, isBurning, asObj, canShiftNow, makePos, other, has } = I;
const baseChoose = Game.chooseAiMove;

const OPT = (Game._opts = { vanishW: false, vanishThreat: true, threats: true });   // interruptores para experimentos
const WIN = 100000;
const DIRS = ['up', 'down', 'left', 'right'];
const TIMEOUT = { timeout: true };
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// ---------- Utilidades de tablero ----------
const linesCache = new Map();
function linesByCell(n, k) {                       // para cada casilla, las líneas ganadoras que pasan por ella
  const key = n + '/' + k;
  if (!linesCache.has(key)) {
    const by = Array.from({ length: n * n }, () => []);
    for (const line of getLines(n, k)) for (const i of line) by[i].push(line);
    linesCache.set(key, by);
  }
  return linesCache.get(key);
}
const allLinesCache = new Map();
const allLines = (n, k) => { const key = n + '/' + k; if (!allLinesCache.has(key)) allLinesCache.set(key, getLines(n, k)); return allLinesCache.get(key); };
const cellsOf = (g, pos) => (g.isSuper ? g.subs[pos.board] : g.board);
const idxOf = (g, pos) => (g.isSuper ? pos.index : pos);
const sizeK = (g) => (g.isSuper ? [3, 3] : [g.gridSize, g.winLen]);
const allCells = (g) => (g.isSuper
  ? Array.from({ length: 81 }, (_, k) => ({ board: Math.floor(k / 9), index: k % 9 }))
  : Array.from({ length: g.board.length }, (_, i) => i));

// Dónde cae realmente la pieza de una jugada (en gravedad cae a la casilla libre más baja).
function landing(g, m) {
  const cells = g.isSuper ? g.subs[m.board] : g.board;
  const idx = has(g, 'gravity') ? I.dropIndex(cells, g.gridSize, m.index) : m.index;
  return makePos(g, m.board, idx);
}

// Cuánto "vale" una casilla para `who`: suma de 10^(fichas suyas) de las líneas abiertas que pasan por ella.
function cellValue(g, pos, who) {
  const [n, k] = sizeK(g), cells = cellsOf(g, pos), opp = other(who);
  let v = 0;
  for (const line of linesByCell(n, k)[idxOf(g, pos)]) {
    let mine = 0, bad = false;
    for (const i of line) { if (cells[i] === who) mine++; else if (cells[i] === opp) { bad = true; break; } }
    if (!bad) v += Math.pow(10, mine);
  }
  return v;
}

// ---------- Evaluación estática (positivo = bien para la IA) ----------
function evalLines(cells, n, k, g, ai, weights, deadCells, vanA, vanO) {
  const opp = other(ai), toMove = g.turn, gravity = has(g, 'gravity');
  let score = 0;
  const threatsAi = new Set(), threatsOpp = new Set();
  for (const line of allLines(n, k)) {
    let a = 0, o = 0, wa = 0, wo = 0, empty = -1, dead = false, a2 = 0, o2 = 0;
    for (const i of line) {
      const c = cells[i];
      if (c === ai) { a++; wa += weights[i]; if (i !== vanA || !OPT.vanishThreat) a2++; } else if (c === opp) { o++; wo += weights[i]; if (i !== vanO || !OPT.vanishThreat) o2++; } else { empty = i; }
      if (deadCells && deadCells[i]) dead = true;
    }
    if (a && o) continue;
    const f = dead ? 0.25 : 1;
    if (a) score += f * Math.pow(10, wa); else if (o) score -= f * 1.1 * Math.pow(10, wo);
    // Piezas limitadas: la pieza más vieja desaparece al poner otra, así que no cuenta para completar la línea.
    if (!dead && a2 === k - 1 && o === 0 && empty >= 0) threatsAi.add(empty);
    if (!dead && o2 === k - 1 && a === 0 && empty >= 0) threatsOpp.add(empty);
  }
  // Amenazas inmediatas: según a quién le toca. En gravedad solo cuenta si la casilla ya se puede jugar.
  const playable = (i) => !gravity || i + n >= n * n || !!cells[i + n];
  if (!OPT.threats) return score;
  const live = (set) => [...set].filter(playable).length;
  const la = live(threatsAi), lo = live(threatsOpp);
  if (toMove === ai) { if (la) score += 9000; else if (lo >= 2) score -= 6000; else if (lo === 1) score -= 400; }
  else if (lo) score -= 9000; else if (la >= 2) score += 6000; else if (la === 1) score += 400;
  score += 20 * (threatsAi.size - threatsOpp.size);
  return score;
}

function evalGrid(g, ai) {
  const n = g.gridSize, w = g.board.map((v) => (v ? 1 : 0));
  // Las fichas que se están quemando o que desaparecerán pronto (piezas limitadas) valen menos.
  if (g.burning) for (const f of g.burning) w[f.index] = 0.35;
  if (OPT.vanishW && g.order) for (const sym of ['X', 'O']) if (g.order[sym].length >= g.limit) w[asObj(g.order[sym][0]).index] = Math.min(w[asObj(g.order[sym][0]).index], 0.55);
  const vanishing = (sym) => (g.order && g.order[sym].length >= g.limit ? asObj(g.order[sym][0]).index : -1);
  let dead = null;
  if (g.blocks && g.blocks.length) { dead = new Array(g.board.length).fill(false); for (const b of g.blocks) if (b.turnsLeft >= 2) dead[b.index] = true; }
  const center = Math.floor(n / 2);
  const bonus = n % 2 === 1 ? (g.board[center * n + center] === ai ? 40 : g.board[center * n + center] === other(ai) ? -40 : 0) : 0;
  return bonus + evalLines(g.board, n, g.winLen, g, ai, w, dead, vanishing(ai), vanishing(other(ai)));
}

function evalSuper(g, ai) {
  const opp = other(ai);
  let score = 0;
  g.subWinner.forEach((w, b) => { if (w === ai || w === opp) score += (w === ai ? 1 : -1) * (b === 4 ? 350 : 250); });
  for (const line of getLines(3, 3)) {
    const a = line.filter((i) => g.subWinner[i] === ai).length;
    const o = line.filter((i) => g.subWinner[i] === opp).length;
    if (a > 0 && o === 0) score += a * a * 120 + (a === 2 && line.some((i) => !g.subWinner[i]) ? 200 : 0);
    if (o > 0 && a === 0) score -= o * o * 120 + (o === 2 && line.some((i) => !g.subWinner[i]) ? 200 : 0);
  }
  // Dentro de cada subtablero abierto: ventaja local (pesa menos que ganar subtableros).
  const ones = new Array(9).fill(1);
  for (let b = 0; b < 9; b++) {
    if (g.subWinner[b]) continue;
    const cells = g.subs[b];
    for (const line of getLines(3, 3)) {
      let a = 0, o = 0;
      for (const i of line) { if (cells[i] === ai) a++; else if (cells[i] === opp) o++; }
      if (a && !o) score += 0.12 * Math.pow(10, a) * (b === 4 ? 1.4 : 1);
      else if (o && !a) score -= 0.14 * Math.pow(10, o) * (b === 4 ? 1.4 : 1);
    }
    if (cells[4] === ai) score += 6; else if (cells[4] === opp) score -= 6;
  }
  void ones;
  return score;
}

// Puntos por tener (o haber gastado) cada elemento del modo.
function evalElements(g, ai) {
  const opp = other(ai);
  let v = 0;
  if (has(g, 'mine')) {
    if (g.mines[ai]) v += 14; if (g.mines[opp]) v -= 14;
    if (g.minesLeft[ai]) v += 8; if (g.minesLeft[opp]) v -= 8;
  }
  if (has(g, 'blocks') && g.blockReady) {
    if (g.blockReady[ai] && !g.blockCooldown[ai]) v += 10; if (g.blockReady[opp] && !g.blockCooldown[opp]) v -= 10;
  }
  if (has(g, 'fire') && g.fireCd) { if (g.fireCd[ai] === 0) v += 14; if (g.fireCd[opp] === 0) v -= 14; }
  if (has(g, 'earthquake') && g.shiftReady) {
    if (g.shiftReady[ai] && !g.shiftCooldown[ai]) v += 8; if (g.shiftReady[opp] && !g.shiftCooldown[opp]) v -= 8;
  }
  return v;
}
const evalState = (g, ai) => (g.isSuper ? evalSuper(g, ai) : evalGrid(g, ai)) + evalElements(g, ai);

// ---------- Generación de acciones ----------
// Una acción es { shift?, index, board?, mine?, block?, ignite? }. `shift` sin `index` = la patada ya decide la partida.
function applyAction(g, sym, act) {
  const s = cloneState(g);
  if (act.shift) { if (!Game.shiftBoard(s, sym, act.shift).ok) return null; if (s.winner || s.draw) return s; }
  if (act.index === undefined) return null;
  const { shift, ...move } = act; void shift;
  return Game.play(s, sym, move).ok ? s : null;
}
function playFrom(s, sym, move) {            // `s` ya es una copia (p. ej. después de patear la mesa)
  const c = cloneState(s);
  return Game.play(c, sym, move).ok ? c : null;
}

// Mejores casillas candidatas para cada extra. `landed` = donde cae la pieza de esta jugada.
function topTargets(items, k) { return items.sort((a, b) => b.v - a.v).slice(0, k).map((x) => x.p); }

function extraTargets(g, sym, m, landed, k) {
  const opp = other(sym), res = {};
  const forced = g.isSuper ? m.index : -1;                         // en super el rival debe jugar en este subtablero
  const emptyCells = allCells(g).filter((p) => !getCell(g, p) && !isBlocked(g, p) && !samePos(p, landed) && !(g.isSuper && g.subWinner[p.board]));
  const boost = (p) => (g.isSuper && p.board === forced ? 3 : 1);
  if (has(g, 'mine') && g.minesLeft[sym]) {
    // Mina: sobre la casilla que el rival necesita... o sobre mi casilla de victoria (si la pisa para bloquear, pierde el turno).
    res.mine = topTargets(emptyCells.map((p) => ({ p, v: boost(p) * (cellValue(g, p, opp) + 1.2 * cellValue(g, p, sym)) })), k);
  }
  if (has(g, 'blocks') && g.blockReady && g.blockReady[sym] && !g.blockCooldown[sym]) {
    const own = g.mines && g.mines[sym];
    res.block = topTargets(emptyCells.filter((p) => !(own && samePos(own, p)))
      .map((p) => ({ p, v: boost(p) * (cellValue(g, p, opp) - 0.5 * cellValue(g, p, sym)) })), k);
  }
  if (has(g, 'fire') && g.fireCd && g.fireCd[sym] === 0) {
    const targets = allCells(g).filter((p) => getCell(g, p) === opp && !isBurning(g, p));
    res.ignite = topTargets(targets.map((p) => ({ p, v: cellValue(g, p, opp) })), k);
  }
  return res;
}

// Todas las combinaciones (ninguno / mejor candidato / segundo...) de los extras disponibles.
function extraCombos(targets) {
  let combos = [{}];
  for (const [key, list] of Object.entries(targets)) {
    if (!list.length) continue;
    const next = [];
    for (const c of combos) { next.push(c); for (const p of list) next.push({ ...c, [key]: p }); }
    combos = next;
  }
  return combos;
}

function expandFrom(state, sym, shiftDir, nBase, nExtra, kExtra, ctx, out) {
  const moves = legalMoves(state);
  const base = [];
  for (const m of moves) {
    const next = playFrom(state, sym, m);
    if (!next) continue;
    base.push({ m, next, v: next.winner || next.draw ? terminal(next, ctx.ai, 0) : evalState(next, ctx.ai) });
    if (++ctx.nodes % 64 === 0) ctx.check();
  }
  const maxi = sym === ctx.ai;
  base.sort((a, b) => (maxi ? b.v - a.v : a.v - b.v));
  base.slice(0, nBase).forEach((b, rank) => {
    const act = shiftDir ? { shift: shiftDir, ...b.m } : { ...b.m };
    out.push({ act, next: b.next, v: b.v });
    if (rank >= nExtra || b.next.winner || b.next.draw) return;
    const landed = landing(state, b.m);
    const combos = extraCombos(extraTargets(state, sym, b.m, landed, kExtra)).filter((c) => Object.keys(c).length);
    for (const c of combos) {
      const mv = { ...b.m, ...c };
      const next = playFrom(state, sym, mv);
      if (!next) continue;
      out.push({ act: shiftDir ? { shift: shiftDir, ...mv } : mv, next, v: next.winner || next.draw ? terminal(next, ctx.ai, 0) : evalState(next, ctx.ai) });
      if (++ctx.nodes % 64 === 0) ctx.check();
    }
  });
}

function terminal(g, ai, ply) {
  if (g.winner) return g.winner === ai ? WIN - ply : -WIN + ply;
  return 0;
}

// Acciones ordenadas (mejores primero para quien juega) con límites de ancho según la profundidad.
function expand(state, sym, ply, ctx) {
  const out = [];
  const wide = ctx.simple;                                        // sin extras: se puede mirar más ancho
  const nBase = wide ? 99 : ply === 0 ? 14 : ply === 1 ? 8 : 5;      // sin extras: ancho completo (exacto); con extras: haz de mejores
  const nExtra = ply === 0 ? 5 : ply === 1 ? 3 : 2;
  const kExtra = ctx.extrasKinds >= 2 ? 1 : 2;
  expandFrom(state, sym, null, nBase, nExtra, kExtra, ctx, out);
  if (has(state, 'earthquake') && canShiftNow(state, sym)) {
    const variants = [];
    for (const dir of DIRS) {
      const s = cloneState(state);
      if (!Game.shiftBoard(s, sym, dir).ok) continue;
      if (s.winner) { if (s.winner === sym) { out.push({ act: { shift: dir }, next: s, v: terminal(s, ctx.ai, 0) }); } continue; }
      if (s.draw) continue;
      variants.push({ dir, s, v: evalState(s, ctx.ai) });
    }
    const maxi = sym === ctx.ai;
    variants.sort((a, b) => (maxi ? b.v - a.v : a.v - b.v));
    for (const v of variants.slice(0, ply <= 1 ? 2 : 1)) expandFrom(v.s, sym, v.dir, ply === 0 ? 6 : 3, ply === 0 ? 3 : 1, 1, ctx, out);
  }
  const maxi = sym === ctx.ai;
  out.sort((a, b) => (maxi ? b.v - a.v : a.v - b.v));
  return out;
}

// ---------- Búsqueda ----------
function search(s, depth, alpha, beta, ply, ctx) {
  if (s.winner || s.draw) return terminal(s, ctx.ai, ply);
  if (depth === 0) return evalState(s, ctx.ai);
  ctx.check();
  const sym = s.turn, maxi = sym === ctx.ai;
  const list = expand(s, sym, ply, ctx);
  if (!list.length) return 0;
  let best = maxi ? -Infinity : Infinity;
  for (const c of list) {
    const v = c.next.winner || c.next.draw ? terminal(c.next, ctx.ai, ply + 1) : search(c.next, depth - 1, alpha, beta, ply + 1, ctx);
    if (maxi) { if (v > best) best = v; if (best > alpha) alpha = best; } else { if (v < best) best = v; if (best < beta) beta = best; }
    if (beta <= alpha) break;
  }
  return best;
}

function chooseImpossible(game, ai, ms) {
  const root = cloneState(game);
  if (root.mines) root.mines[other(ai)] = null;                    // sin trampa: la mina del rival es secreta
  const kinds = ['mine', 'blocks', 'fire'].filter((m) => has(root, m)).length;
  const deadline = Date.now() + ms;
  const ctx = {
    ai, nodes: 0, extrasKinds: kinds,
    simple: !['mine', 'blocks', 'fire', 'earthquake'].some((m) => has(root, m)),
    check() { if (Date.now() > deadline) throw TIMEOUT; },
  };
  let best = null;
  try {
    let list = expand(root, ai, 0, ctx);
    if (!list.length) return null;
    best = list[0].act;
    const instant = list.find((c) => c.next.winner === ai);
    if (instant) return instant.act;                                // victoria inmediata
    for (let depth = 2; depth <= 14; depth++) {
      // Ventana (mejor - ε, ∞): lo que empata con la mejor jugada sale exacto, y lo peor solo como cota inferior inocua.
      let bestV = -Infinity;
      const scored = [];
      for (const c of list) {
        const v = c.next.winner || c.next.draw ? terminal(c.next, ai, 1) : search(c.next, depth - 1, bestV - 1e-6, Infinity, 1, ctx);
        scored.push({ c, v });
        if (v > bestV) bestV = v;
      }
      scored.sort((a, b) => b.v - a.v);
      const top = scored[0].v; ctx.top = top;
      best = pick(scored.filter((x) => x.v === top).map((x) => x.c.act));
      list = scored.map((x) => x.c);                                // la próxima vuelta empieza por lo mejor
      if (top >= WIN - 50 || top <= -WIN + 50) break;              // ganada (o perdida): no hace falta mirar más
      ctx.reached = depth;
      if (ctx.simple && !root.isSuper && depth >= root.board.length) break;
    }
  } catch (e) { if (e !== TIMEOUT) throw e; }
  Game._lastAi = { depth: ctx.reached, nodes: ctx.nodes, top: ctx.top };    // para diagnóstico
  return best;
}

// 3x3 clásico y sin extras: la búsqueda exacta anterior (no pierde nunca).
const isSolved = (g) => !g.isSuper && g.gridSize === 3 && g.modes.length === 1 && g.modes[0] === 'classic';

Game.chooseAiMove = function (game, symbol, difficulty = 'impossible', ms = 900) {
  if (difficulty !== 'impossible' || isSolved(game)) return baseChoose(game, symbol, difficulty);
  if (!legalMoves(game).length && !(has(game, 'earthquake') && canShiftNow(game, symbol))) return null;
  return chooseImpossible(game, symbol, Math.max(60, ms));
};
})();
