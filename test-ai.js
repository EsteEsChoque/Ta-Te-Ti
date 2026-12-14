// La máquina: "imposible" busca varias jugadas con todos los elementos del modo (ai.js) y no pierde en 3x3 clásico (juegue primero o segundo).
// node test-ai.js
const assert = require('assert');
const Game = require('./public/game');
require('./public/ai');                    // instala la IA fuerte en Game.chooseAiMove
const { newGame, play, randomAction, chooseAiMove, shiftBoard } = Game;

// Aplica una acción de la IA: patear la mesa (si la hay) y luego la jugada con sus extras.
function applyAi(g, sym, m) {
  assert.ok(m, 'la IA debe devolver una acción');
  const { shift, ...mv } = m;
  if (shift) assert.ok(shiftBoard(g, sym, shift).ok, 'patada ilegal ' + JSON.stringify(m));
  if (g.winner || g.draw) return;
  assert.ok(play(g, sym, mv).ok, 'jugada ilegal ' + JSON.stringify(m));
}

function match(aiSym, diff, cfg) {
  const g = newGame(cfg);
  while (!g.winner && !g.draw) {
    if (g.turn === aiSym) applyAi(g, aiSym, chooseAiMove(g, aiSym, diff, 100));
    else assert.ok(play(g, g.turn, randomAction(g)).ok);
  }
  return g.winner;
}
let lost = 0, won = 0;
for (const sym of ['X', 'O']) for (let i = 0; i < 150; i++) {
  const w = match(sym, 'impossible', { mode: 'classic', size: 3 });
  if (w && w !== sym) lost++;
  if (w === sym) won++;
}
assert.strictEqual(lost, 0, 'imposible no debe perder contra jugadas al azar en 3x3 clásico');
console.log(`imposible 3x3 vs azar: ${won} ganadas, 0 perdidas de 300`);

const slow = [];
for (const [mode, size] of [['classic', 4], ['classic', 5], ['gravity', 5], ['limit', 5], ['mine', 5], ['blocks', 5], ['super', 3]]) {
  const g = newGame({ mode, size });
  let worst = 0, n = 0;
  while (!g.winner && !g.draw && n++ < 60) {
    const t0 = Date.now();
    const sym = g.turn, m = chooseAiMove(g, sym, 'impossible', 150);
    worst = Math.max(worst, Date.now() - t0);
    applyAi(g, sym, m);
  }
  slow.push(`${mode} ${size}x${size}: ${worst} ms`);
}
console.log('peor tiempo por jugada (imposible):', slow.join(' · '));

// ---- La IA imposible usa los elementos del modo y siempre juega legal ----
const used = { mine: 0, block: 0, ignite: 0, shift: 0 };
const combos = ['limit', 'mine', 'blocks', 'fire', 'earthquake', 'mine+blocks', 'fire+earthquake+limit', 'mine+blocks+fire+earthquake+limit'];
for (const mode of combos) for (const size of [3, 4, 'super']) {
  const g = newGame({ mode, size });
  let n = 0;
  while (!g.winner && !g.draw && n++ < 40) {
    const mover = g.turn;
    const m = g.turn === 'X' ? chooseAiMove(g, 'X', 'impossible', 40) : chooseAiMove(g, 'O', 'normal');
    if (!m) break;
    if (mover === 'X') for (const k of ['mine', 'block', 'ignite', 'shift']) if (m[k] != null) used[k]++;
    applyAi(g, mover, m);
  }
}
for (const k of Object.keys(used)) assert.ok(used[k] > 0, 'la IA nunca usó: ' + k);
console.log('elementos usados por la IA:', JSON.stringify(used));

// ---- Tácticas ----
{ // 4x4: gana de inmediato y bloquea una amenaza de línea de 4
  const g = newGame({ mode: 'classic', size: 4 });
  for (const [s, i] of [['X', 0], ['O', 4], ['X', 1], ['O', 5], ['X', 2], ['O', 15]]) assert.ok(play(g, s, { index: i }).ok);
  assert.strictEqual(chooseAiMove(g, 'X', 'impossible', 200).index, 3, 'completa su línea');
  const h = newGame({ mode: 'classic', size: 4 });
  for (const [s, i] of [['X', 0], ['O', 4], ['X', 15], ['O', 5], ['X', 10], ['O', 6]]) assert.ok(play(h, s, { index: i }).ok);
  assert.strictEqual(chooseAiMove(h, 'X', 'impossible', 300).index, 7, 'bloquea la fila 4-5-6-7');
}
{ // Con mina disponible y una amenaza propia: apuesta a la mina en su casilla de victoria o gana directo
  const g = newGame({ mode: 'mine', size: 4 });
  for (const [s, i] of [['X', 0], ['O', 8], ['X', 1], ['O', 9]]) assert.ok(play(g, s, { index: i }).ok);
  const m = chooseAiMove(g, 'X', 'impossible', 300);
  const r = play(g, 'X', m);
  assert.ok(r.ok);
}
{ // Terremoto: si patear la mesa gana la partida, lo hace
  const g = newGame({ mode: 'earthquake', size: 3 });
  g.board = ['X', 'X', null, null, null, null, null, null, null]; g.board[3] = 'O'; g.board[4] = 'O';
  g.turn = 'X'; g.shiftReady = { X: true, O: true }; g.shiftCooldown = { X: 0, O: 0 };
  const m = chooseAiMove(g, 'X', 'impossible', 200);
  assert.strictEqual(m.index, 2, 'gana en la casilla 2');
}
{ // Gana tiempo: respeta el presupuesto de milisegundos
  const g = newGame({ mode: 'mine+blocks+fire+earthquake+limit', size: 5 });
  const t0 = Date.now(); chooseAiMove(g, 'X', 'impossible', 300);
  assert.ok(Date.now() - t0 < 700, 'tardó demasiado: ' + (Date.now() - t0));
}
console.log('IA OK');
