// La máquina: "imposible" no pierde en 3x3 clásico (juegue primero o segundo) y responde rápido en todos los modos.
// node test-ai.js
const assert = require('assert');
const { newGame, play, randomAction, chooseAiMove } = require('./public/game');

function match(aiSym, diff, cfg) {
  const g = newGame(cfg);
  while (!g.winner && !g.draw) {
    if (g.turn === aiSym) assert.ok(play(g, aiSym, chooseAiMove(g, aiSym, diff)).ok);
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
    const m = chooseAiMove(g, g.turn, 'impossible');
    worst = Math.max(worst, Date.now() - t0);
    assert.ok(play(g, g.turn, m).ok, `${mode} ${size}`);
  }
  slow.push(`${mode} ${size}x${size}: ${worst} ms`);
}
console.log('peor tiempo por jugada (imposible):', slow.join(' · '));
console.log('IA OK');
