// Reglas del juego (game.js): cada bloque prueba un modo. Ejecutar: node test-game.js
const assert = require('assert');
const G = require('./public/game');

const ok = (g, sym, a) => { const r = G.play(g, sym, a); assert.ok(r.ok, JSON.stringify([a, r])); return r; };
const bad = (g, sym, a, code) => assert.strictEqual(G.play(g, sym, a).error, code, JSON.stringify(a));
const seq = (g, moves) => moves.forEach(([s, a]) => ok(g, s, typeof a === 'number' ? { index: a } : a));

// --- Clásico: victoria, turnos y empate ---
let g = G.newGame({ mode: 'classic', size: 3 });
seq(g, [['X', 0], ['O', 3], ['X', 1], ['O', 4], ['X', 2]]);
assert.strictEqual(g.winner, 'X'); assert.deepStrictEqual(g.line, [0, 1, 2]);
bad(g, 'O', { index: 8 }, 'GAME_OVER');
g = G.newGame({ size: 3 });
bad(g, 'O', { index: 0 }, 'NOT_YOUR_TURN'); bad(g, 'X', { index: 9 }, 'INVALID_CELL');
ok(g, 'X', { index: 0 }); bad(g, 'O', { index: 0 }, 'CELL_TAKEN');
g = G.newGame({ size: 3 });
seq(g, [['X', 0], ['O', 1], ['X', 2], ['O', 4], ['X', 3], ['O', 5], ['X', 7], ['O', 6], ['X', 8]]);
assert.ok(g.draw && !g.winner);
g = G.newGame({ size: 5 }); assert.strictEqual(g.winLen, 4, '5x5 se gana con 4');
seq(g, [['X', 0], ['O', 5], ['X', 1], ['O', 6], ['X', 2], ['O', 7], ['X', 3]]); assert.strictEqual(g.winner, 'X');

// --- Gravedad: la pieza cae a la casilla libre más baja ---
g = G.newGame({ mode: 'gravity', size: 4 });
seq(g, [['X', 1], ['O', 1]]);
assert.strictEqual(g.board[13], 'X'); assert.strictEqual(g.board[9], 'O');
seq(g, [['X', 1], ['O', 1]]); bad(g, 'X', { index: 1 }, 'COLUMN_FULL');

// --- Piezas limitadas: al pasar el límite desaparece la más vieja ---
g = G.newGame({ mode: 'limit', size: 3 }); assert.strictEqual(g.limit, 4);
seq(g, [['X', 0], ['O', 1], ['X', 2], ['O', 4], ['X', 7], ['O', 8], ['X', 5], ['O', 3]]);
assert.strictEqual(g.board[0], 'X'); ok(g, 'X', { index: 6 });
assert.strictEqual(g.board.filter((v) => v === 'X').length, 4);
assert.strictEqual(g.board[0], null, 'se fue la pieza más vieja de X');

// --- Minas: explota la pieza del rival; una por partida; el rival no ve la tuya ---
g = G.newGame({ mode: 'mine', size: 3 });
ok(g, 'X', { index: 0, mine: 4 });
assert.strictEqual(G.viewFor(g, 'O').myMine, null); assert.strictEqual(G.viewFor(g, 'X').myMine, 4);
assert.strictEqual(G.viewFor(g, 'O').mines, undefined);
bad(g, 'O', { index: 1, mine: 1 }, 'MINE_SAME_CELL'); bad(g, 'O', { index: 1, mine: 0 }, 'MINE_INVALID');
ok(g, 'O', { index: 4 });
assert.strictEqual(g.board[4], null); assert.strictEqual(g.lastEvent.type, 'explosion'); assert.strictEqual(g.lastEvent.victim, 'O');
assert.strictEqual(g.turn, 'X', 'el que pisó la mina pierde el turno');
bad(g, 'X', { index: 1, mine: 2 }, 'MINE_USED');

// --- Bloques: el jugador pone uno junto a su jugada; dura unos turnos y tiene recarga ---
g = G.newGame({ mode: 'blocks', size: 3 });
ok(g, 'X', { index: 0, block: 4 });
assert.deepStrictEqual(g.blocks.map((b) => b.index), [4]); assert.strictEqual(g.blockReady.X, false);
bad(g, 'O', { index: 4 }, 'CELL_BLOCKED');
bad(g, 'O', { index: 1, block: 0 }, 'BLOCK_INVALID');           // casilla ocupada
ok(g, 'O', { index: 1 });
bad(g, 'X', { index: 2, block: 7 }, 'BLOCK_COOLDOWN');
assert.ok(!G.randomAction(g) || g.blocks.every((b) => b.index !== G.randomAction(g).index));
for (let i = 0; i < 6 && g.blocks.length; i++) { const m = G.randomAction(g); ok(g, g.turn, m); if (g.winner || g.draw) break; }
assert.ok(g.winner || g.draw || g.blocks.length === 0, 'el bloque desaparece');
g = G.newGame({ mode: 'blocks', size: 'super' });
ok(g, 'X', { board: 4, index: 0, block: { board: 2, index: 2 } });
assert.strictEqual(g.blocks[0].board, 2); assert.strictEqual(g.blocks[0].index, 2);

// --- Terremoto: cada pocas jugadas se habilita patear la mesa; lo que sale desaparece ---
g = G.newGame({ mode: 'earthquake', size: 3 });
assert.strictEqual(G.shiftBoard(g, 'X', 'up').error, 'SHIFT_COOLDOWN');
seq(g, [['X', 0], ['O', 4]]);
assert.ok(g.shiftReady.X && g.shiftReady.O, 'tras la 2.ª jugada se habilita');
assert.strictEqual(G.shiftBoard(g, 'X', 'sideways').error, 'INVALID_DIR');
assert.strictEqual(G.shiftBoard(g, 'O', 'up').error, 'NOT_YOUR_TURN');
assert.ok(G.shiftBoard(g, 'X', 'up').ok);
assert.deepStrictEqual(g.lastEvent, { type: 'earthquake', dir: 'up', by: 'X', lost: [{ index: 0, symbol: 'X' }] });
assert.strictEqual(g.board[1], 'O'); assert.strictEqual(g.board[4], null);
assert.strictEqual(G.shiftBoard(g, 'X', 'up').error, 'SHIFT_ALREADY_USED');
ok(g, 'X', { index: 8 }); assert.strictEqual(g.shiftCooldown.X, G.SHIFT_COOLDOWN_TURNS);
g = G.newGame({ mode: 'earthquake', size: 'super' });
g.subs[0][0] = 'X'; g.subs[1][0] = 'O'; g.shiftReady = { X: true, O: true };
assert.ok(G.shiftBoard(g, 'X', 'left').ok);
assert.deepStrictEqual(g.lastEvent.lost, [{ board: 0, index: 0, symbol: 'X' }]);
assert.strictEqual(g.subs[0][2], 'O', 'cruza del subtablero 1 al 0');

// Super + terremoto: los subtableros ya resueltos no se mueven y lo que cae en ellos desaparece
g = G.newGame({ mode: 'earthquake', size: 'super' });
g.shiftReady = { X: true, O: true };
g.subs[4] = ['X', 'X', 'X', null, 'O', null, null, null, null]; g.subWinner[4] = 'X';   // resuelto: no se mueve
g.subs[5][0] = 'O';                                                                       // entra al tablero 4 hacia la izquierda: desaparece
g.subs[3][4] = 'O';                                                                       // sale del tablero 3 hacia el 3-izq: se mueve normal
assert.ok(G.shiftBoard(g, 'X', 'left').ok);
assert.deepStrictEqual(g.subs[4], ['X', 'X', 'X', null, 'O', null, null, null, null], 'el tablero ganado queda quieto');
assert.ok(g.lastEvent.lost.some((l) => l.board === 5 && l.index === 0 && l.symbol === 'O'), 'lo que cae en el tablero ganado se pierde');
assert.strictEqual(g.subs[3][3], 'O'); assert.strictEqual(g.subs[3][4], null);
assert.strictEqual(g.subs[5].filter(Boolean).length, 0);

// --- Super tateti: el subtablero lo marca la jugada anterior; gana por línea o por cantidad ---
g = G.newGame({ size: 'super' });
assert.ok(g.isSuper && g.active === 4);
bad(g, 'X', { board: 0, index: 0 }, 'WRONG_SUB');
ok(g, 'X', { board: 4, index: 2 }); assert.strictEqual(g.active, 2);
bad(g, 'O', { board: 4, index: 0 }, 'WRONG_SUB');
// helper: deja el subtablero b ya resuelto ('X', 'O' o 'D' = empate)
const FILL = { X: ['X', 'X', 'X', null, null, null, null, null, null], O: ['O', 'O', 'O', null, null, null, null, null, null],
               D: ['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X'] };
const resolve = (g, winners) => winners.forEach((w, b) => { if (w) g.subs[b] = FILL[w].slice(); });
g = G.newGame({ size: 'super' }); g.active = null;
resolve(g, ['X', 'X']);
g.subs[2] = ['X', 'X', null, null, 'O', null, 'O', null, null];
ok(g, 'X', { board: 2, index: 2 });
assert.strictEqual(g.winner, 'X'); assert.strictEqual(g.reason, 'line');
g = G.newGame({ size: 'super' });   // sin línea: gana quien tenga más subtableros
resolve(g, ['X', 'O', 'X', 'D', 'O', 'D', 'D', 'X']); g.active = 8;
g.subs[8] = ['X', 'O', 'X', 'O', 'X', 'O', 'O', 'X', null];
ok(g, 'X', { board: 8, index: 8 });
assert.strictEqual(g.reason, 'count'); assert.strictEqual(g.winner, 'X');
// mina en super: se recupera a los 5 turnos
g = G.newGame({ mode: 'mine', size: 'super' });
ok(g, 'X', { board: 4, index: 0, mine: { board: 1, index: 1 } });
assert.strictEqual(g.minesLeft.X, false); assert.strictEqual(g.mineCooldown.X, G.SUPER_MINE_COOLDOWN_TURNS);
for (let i = 0; i < 12 && !g.minesLeft.X; i++) ok(g, g.turn, G.randomAction(g));
assert.strictEqual(g.minesLeft.X, true, 'la mina vuelve');

// --- Modos combinados: clásico y gravedad van solos; el resto se puede mezclar ---
assert.deepStrictEqual(G.normModes('mine+limit'), ['limit', 'mine']);
assert.deepStrictEqual(G.normModes('gravity+mine'), ['gravity']); assert.deepStrictEqual(G.normModes('classic+fire'), ['fire']);
assert.deepStrictEqual(G.normModes('nada'), ['classic']);
g = G.newGame({ mode: 'limit+mine+fire+blocks+earthquake', size: 3 });
assert.strictEqual(g.mode, 'limit+mine+blocks+earthquake+fire');
assert.ok(g.order && g.mines && g.blocks && g.burning && g.shiftCooldown, 'cada modo inicializa su estado');
// varias acciones extra en una misma jugada
ok(g, 'X', { index: 0, mine: 4, block: 8 });
assert.strictEqual(g.minesLeft.X, false); assert.strictEqual(g.blocks.length, 1);
bad(g, 'O', { index: 8 }, 'CELL_BLOCKED');
ok(g, 'O', { index: 1 });
bad(g, 'X', { index: 2, block: 4 }, 'BLOCK_COOLDOWN');
g = G.newGame({ mode: 'mine+blocks', size: 3 });
bad(g, 'X', { index: 0, mine: 5, block: 5 }, 'BLOCK_INVALID');     // no tapar la propia mina
// limit + fire + terremoto en partidas al azar: ningún fuego ni "orden" apunta a una casilla vacía
for (let k = 0; k < 150; k++) {
  const t = G.newGame({ mode: 'limit+fire+earthquake+blocks', size: k % 2 ? 4 : 3 });
  for (let i = 0; i < 40 && !t.winner && !t.draw; i++) {
    if (t.shiftReady[t.turn] && !t.shiftCooldown[t.turn] && Math.random() < 0.3) G.shiftBoard(t, t.turn, G.EARTHQUAKE_DIRS[i % 4]);
    if (t.winner || t.draw) break;
    const m = G.randomAction(t);
    if (t.fireCd[t.turn] === 0 && Math.random() < 0.6) {
      const rival = t.turn === 'X' ? 'O' : 'X';
      const targets = t.board.map((v, j) => (v === rival && !t.burning.some((f) => f.index === j) ? j : -1)).filter((j) => j >= 0);
      if (targets.length) m.ignite = targets[Math.floor(Math.random() * targets.length)];
    }
    ok(t, t.turn, m);
    assert.ok(t.burning.every((f) => t.board[f.index]), 'fuego fantasma');
    for (const sym of ['X', 'O']) assert.ok(t.order[sym].every((p) => t.board[p] === sym), 'orden desfasado');
  }
}
// todos los modos combinados: la IA siempre juega legal
for (const mode of ['limit+mine', 'blocks+fire', 'mine+blocks+earthquake+fire+limit']) for (const size of [3, 4, 'super']) {
  const t = G.newGame({ mode, size });
  for (let i = 0; i < 14 && !t.winner && !t.draw; i++) ok(t, t.turn, G.chooseAiMove(t, t.turn, 'normal'));
}

// --- Tiempo: al agotarse se juega una casilla al azar ---
g = G.newGame({ size: 3, time: 2 });
assert.ok(G.playTimeout(g).ok); assert.strictEqual(g.timedOut, 'X'); assert.strictEqual(g.turn, 'O');
assert.strictEqual(G.newGame({ time: 9 }).timeLimit, 0, 'tiempo inválido -> sin tiempo');

// --- IA: siempre devuelve una jugada legal en todos los modos ---
for (const mode of G.MODES) for (const size of [3, 4, 'super']) for (const d of G.AI_DIFFS) {
  const t = G.newGame({ mode, size });
  for (let i = 0; i < 6 && !t.winner && !t.draw; i++) ok(t, t.turn, G.chooseAiMove(t, t.turn, d));
}
console.log('REGLAS OK');
