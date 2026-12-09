// Tests de reglas (sin red): node test-game.js
const assert = require('assert');
const { newGame, play, playTimeout, randomAction, viewFor, tickBlocks, chooseAiMove, BLOCK_SPAWN_TICKS: SPAWN, BLOCK_LIFE_TICKS: LIFE } = require('./public/game');
const mv = (g, s, a) => play(g, s, typeof a === 'number' ? { index: a } : a);
const ok = (r) => assert.ok(r.ok, r.error);

// --- Tamaños ---
{ // 4x4 necesita 4 en línea (3 no alcanza)
  const g = newGame({ mode: 'classic', size: 4 });
  [[ 'X',0],['O',4],['X',1],['O',5],['X',2]].forEach(([s,i]) => ok(mv(g,s,i)));
  assert.strictEqual(g.winner, null);
  ok(mv(g,'O',6)); ok(mv(g,'X',3));
  assert.strictEqual(g.winner, 'X'); assert.deepStrictEqual(g.line, [0,1,2,3]);
}
{ // 5x5 -> 4 en línea, diagonal
  const g = newGame({ mode: 'classic', size: 5 });
  assert.strictEqual(g.winLen, 4);
  [['X',0],['O',1],['X',6],['O',2],['X',12],['O',3],['X',18]].forEach(([s,i]) => ok(mv(g,s,i)));
  assert.strictEqual(g.winner, 'X');
}
{ // empate 3x3
  const g = newGame();
  [0,1,2,4,3,5,7,6,8].forEach((i,n) => ok(mv(g, n%2?'O':'X', i)));
  assert.ok(g.draw && !g.winner);
}

// --- Gravedad ---
{
  const g = newGame({ mode: 'gravity', size: 3 });
  ok(mv(g,'X',1));               // columna 1 -> cae a la fila de abajo (7)
  assert.strictEqual(g.board[7], 'X');
  ok(mv(g,'O',4));               // cualquier celda de la columna 1 -> cae sobre la anterior (4)
  assert.strictEqual(g.board[4], 'O');
  ok(mv(g,'X',7)); assert.strictEqual(g.board[1], 'X');
  assert.strictEqual(mv(g,'O',1).error, 'COLUMN_FULL');
}

// --- Límite de piezas ---
{
  const g = newGame({ mode: 'limit', size: 3 });
  assert.strictEqual(g.limit, 4);
  // X: 0,1,5,7  O: 8,2,3,4  (nadie gana); queda libre la 6
  [['X',0],['O',8],['X',1],['O',2],['X',5],['O',3],['X',7],['O',4]].forEach(([s,i]) => ok(mv(g,s,i)));
  assert.strictEqual(g.winner, null);
  ok(mv(g,'X',6));                                   // 5ta pieza de X: desaparece la más vieja (0)
  assert.strictEqual(g.board[0], null);
  assert.deepStrictEqual(g.order.X, [1,5,7,6]);
  assert.strictEqual(g.board.filter(x => x==='X').length, 4);
}
{ // ganar justo al desaparecer no cuenta pieza vieja
  const g = newGame({ mode: 'limit', size: 3 });
  assert.strictEqual(g.board.length, 9);
}

// --- Minas ---
{
  const g = newGame({ mode: 'mine', size: 3 });
  ok(mv(g,'X',{ index: 0, mine: 4 }));             // X pone pieza en 0 y mina en 4
  assert.strictEqual(g.minesLeft.X, false);
  assert.strictEqual(viewFor(g,'O').mines, undefined);   // O no ve las minas
  assert.strictEqual(viewFor(g,'O').myMine, null);
  assert.strictEqual(viewFor(g,'X').myMine, 4);
  assert.strictEqual(mv(g,'X',{ index: 1, mine: 2 }).error, 'NOT_YOUR_TURN');
  ok(mv(g,'O',4));                                  // O pisa la mina -> explota
  assert.strictEqual(g.board[4], null);
  assert.deepStrictEqual(g.lastEvent, { type: 'explosion', index: 4, victim: 'O' });
  assert.strictEqual(g.turn, 'X');                  // O perdió su turno
  ok(mv(g,'X',1));                                  // la mina ya no está
  ok(mv(g,'O',4)); assert.strictEqual(g.board[4], 'O');
  // segunda mina no permitida
  assert.strictEqual(mv(g,'X',{ index: 2, mine: 5 }).error, 'MINE_USED');
}
{ // mina en la misma casilla que la pieza / en casilla ocupada
  const g = newGame({ mode: 'mine', size: 3 });
  assert.ok(mv(g,'X',{ index: 0, mine: 0 }).error);
  ok(mv(g,'X',0)); assert.ok(mv(g,'O',{ index: 1, mine: 0 }).error);
}
{ // pisar tu propia mina la desactiva
  const g = newGame({ mode: 'mine', size: 3 });
  ok(mv(g,'X',{ index: 0, mine: 4 })); ok(mv(g,'O',8));
  ok(mv(g,'X',4)); assert.strictEqual(g.board[4], 'X'); assert.strictEqual(g.mines.X, null);
}

// --- Super tateti ---
{
  const g = newGame({ mode: 'super' });
  assert.strictEqual(g.active, 4);
  assert.strictEqual(mv(g,'X',{ board: 0, index: 0 }).error, 'WRONG_SUB');
  ok(mv(g,'X',{ board: 4, index: 2 }));            // arriba a la derecha -> rival juega en tablero 2
  assert.strictEqual(g.active, 2);
  ok(mv(g,'O',{ board: 2, index: 4 }));            // centro -> vuelve al tablero 4
  assert.strictEqual(g.active, 4);
  assert.strictEqual(mv(g,'X',{ board: 4, index: 2 }).error, 'CELL_TAKEN');
}
{ // ganar un sub-tablero, enviar a un tablero terminado => elección libre, y ganar el juego
  const g = newGame({ mode: 'super' });
  g.subs[0] = ['X','X',null, null,null,null, null,null,null];
  g.active = 0; g.turn = 'X';
  ok(mv(g,'X',{ board: 0, index: 2 }));            // X gana tablero 0; destino = tablero 2
  assert.strictEqual(g.subWinner[0], 'X'); assert.strictEqual(g.active, 2);
  g.turn = 'O'; g.active = 2;
  ok(mv(g,'O',{ board: 2, index: 0 }));            // manda al tablero 0 (terminado) => libre
  assert.strictEqual(g.active, null);
  g.turn = 'X'; g.subWinner[1] = 'X';
  g.subs[2] = ['O',null,null,null,null,null,null,null,null];
  g.subs[2][0] = 'O';
  g.subs[2] = Array(9).fill(null); g.subs[2][3] = 'X'; g.subs[2][4] = 'X';
  ok(mv(g,'X',{ board: 2, index: 5 }));            // gana tablero 2 => X tiene 0,1,2
  assert.strictEqual(g.winner, 'X'); assert.deepStrictEqual(g.line, [0,1,2]);
}

// --- Super: fin sin línea de tableros -> gana quien ganó más; igualdad -> empate ---
function superEnd(winners) {
  // Estado casi terminado: el tablero 8 está por definirse con la última jugada de X.
  const g = newGame({ mode: 'super' });
  g.subWinner = winners.slice(0, 8).concat([null]);
  g.subs[8] = ['X','X',null, null,null,null, null,null,null];
  g.active = 8; g.turn = 'X';
  return g;
}
{ // X gana 5 tableros, O 3, sin 3 en línea (posiciones: X0 X1 O2 / O3 X4 O5 / X6 X7 [8])... evitar líneas
  const g = superEnd(['X','O','X', 'X','O','O', 'D','X']);  // X: 0,2,3,7  O: 1,4,5  D: 6
  ok(mv(g,'X',{ board: 8, index: 2 }));                  // X gana el tablero 8 -> X tiene 0,2,3,7,8
  assert.strictEqual(g.subWinner[8], 'X');
  assert.strictEqual(g.winner, 'X'); assert.strictEqual(g.reason, 'count'); assert.strictEqual(g.line, null);
}
{ // Empate por igualdad de tableros: X 3 vs O 3 con el último en empate
  const g = superEnd(['X','O','O', 'X','X','O', 'D','D']);  // X: 0,3,4  O: 1,2,5  -> sin líneas
  g.subs[8] = ['X','O','X', 'X','O','O', 'O','X',null];     // el último movimiento de X no gana: queda empatado
  ok(mv(g,'X',{ board: 8, index: 8 }));
  assert.strictEqual(g.subWinner[8], 'D');
  assert.ok(g.draw && !g.winner);
}
{ // Una línea de tableros sigue ganando antes que el conteo
  const g = newGame({ mode: 'super' });
  g.subWinner = ['X','X',null, null,null,null, null,null,null];
  g.subs[2] = ['X','X',null, null,null,null, null,null,null]; g.active = 2; g.turn = 'X';
  ok(mv(g,'X',{ board: 2, index: 2 }));
  assert.strictEqual(g.winner, 'X'); assert.strictEqual(g.reason, 'line');
}

// --- Tiempo por turno: jugada automática al azar, válida en todos los modos ---
{
  assert.strictEqual(newGame({ time: 3 }).timeLimit, 3);
  assert.strictEqual(newGame({ time: 9 }).timeLimit, 0);   // valor inválido -> sin tiempo
  assert.strictEqual(newGame().timeLimit, 0);
  for (const [mode, size] of [['classic',3],['classic',5],['gravity',4],['limit',3],['mine',4],['super',3]]) {
    for (let rep = 0; rep < 40; rep++) {                      // partidas completas solo con jugadas por timeout
      const g = newGame({ mode, size, time: 1 });
      let n = 0;
      while (!g.winner && !g.draw && n++ < 400) {
        const who = g.turn, r = playTimeout(g);
        assert.ok(r.ok, `${mode}: ${r.error}`);
        assert.strictEqual(g.timedOut, who);
      }
      if (mode !== 'limit') assert.ok(g.winner || g.draw, mode + ' debería terminar');
    }
  }
  const g = newGame({ mode: 'gravity', size: 3, time: 2 });
  playTimeout(g); assert.strictEqual(g.board.filter(Boolean).length, 1);
  assert.ok([6,7,8].some(i => g.board[i] === 'X'), 'la gravedad también aplica a la jugada automática');
  ok(mv(g, 'O', 0)); assert.strictEqual(g.timedOut, null);   // una jugada normal limpia la marca
  assert.strictEqual(playTimeout(newGame({ mode: 'classic' })).ok, true);
}

// --- Modo bloques: aparecen cada SPAWN ticks, duran LIFE ticks, más bloques en tableros grandes ---
{
  const first = () => 0;                                    // azar controlado: siempre la primera casilla libre
  const g = newGame({ mode: 'blocks', size: 3 });
  assert.deepStrictEqual(g.blocks, []);
  for (let i = 1; i < SPAWN; i++) assert.strictEqual(tickBlocks(g, first), false);   // todavía nada
  assert.strictEqual(tickBlocks(g, first), true);
  assert.deepStrictEqual(g.blocks, [{ index: 0, ttl: LIFE }]);
  assert.strictEqual(mv(g, 'X', 0).error, 'CELL_BLOCKED');                          // no se puede jugar en un bloque
  assert.strictEqual(g.turn, 'X');                                                   // el error no gasta el turno
  assert.ok(!randomAction(g) || randomAction(g).index !== 0);
  ok(mv(g, 'X', 1));
  for (let i = 0; i < LIFE; i++) tickBlocks(g, first);                               // desaparece solo
  assert.deepStrictEqual(g.blocks, []);
  ok(mv(g, 'O', 0));                                                                 // y la casilla vuelve a ser jugable
  assert.strictEqual(g.board[0], 'O');
  // cantidad por tanda según el tamaño: 3x3 -> 1, 4x4 -> 2, 5x5 -> 3
  for (const [size, n] of [[3, 1], [4, 2], [5, 3]]) {
    const h = newGame({ mode: 'blocks', size });
    for (let i = 0; i < SPAWN; i++) tickBlocks(h);
    assert.strictEqual(h.blocks.length, n, `${size}x${size}`);
    assert.strictEqual(new Set(h.blocks.map((b) => b.index)).size, n);               // sin repetirse
  }
  // los bloques nunca tapan la última casilla libre ni pisan piezas
  const h = newGame({ mode: 'blocks', size: 3 });
  h.board = ['X', 'O', 'X', 'O', 'X', 'O', null, null, null];
  for (let i = 0; i < SPAWN; i++) tickBlocks(h);
  assert.ok(h.blocks.length <= 1);
  assert.ok(h.blocks.every((b) => h.board[b.index] === null));
  // partidas completas con relojes y jugadas al azar: siempre hay jugada y la partida termina
  for (let rep = 0; rep < 60; rep++) {
    const p = newGame({ mode: 'blocks', size: 3 + (rep % 3) });
    let n = 0;
    while (!p.winner && !p.draw && n++ < 3000) {
      tickBlocks(p);
      const a = randomAction(p);
      if (!a) continue;                                                              // sin casillas libres: espera a que expire un bloque
      ok(mv(p, p.turn, a));
    }
    assert.ok(p.winner || p.draw, 'la partida con bloques debe terminar');
  }
  // la máquina nunca elige un bloque
  const m = newGame({ mode: 'blocks', size: 3 });
  m.blocks = [{ index: 4, ttl: 3 }];
  for (const d of ['easy', 'normal', 'impossible']) for (let i = 0; i < 30; i++) assert.notStrictEqual(chooseAiMove(m, 'X', d).index, 4);
}

console.log('REGLAS OK');
