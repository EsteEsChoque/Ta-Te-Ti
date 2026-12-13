// Prueba rápida: dos clientes juegan una partida completa contra el servidor.
const WebSocket = require('ws');
const assert = require('assert');
const { spawn } = require('child_process');

const srv = spawn('node', ['server.js'], { env: { ...process.env, PORT: 3456 } });
setTimeout(async () => {
  const mk = () => new Promise(r => { const w = new WebSocket('ws://localhost:3456'); w.msgs = []; w.on('message', d => w.msgs.push(JSON.parse(d))); w.on('open', () => r(w)); });
  const wait = () => new Promise(r => setTimeout(r, 80));
  const last = w => w.msgs[w.msgs.length - 1];
  const a = await mk(), b = await mk();
  a.send(JSON.stringify({ type: 'create' })); await wait();
  const code = last(a).code;
  assert.strictEqual(last(a).you, 'X');
  b.send(JSON.stringify({ type: 'join', code })); await wait();
  assert.strictEqual(last(b).you, 'O');
  assert(last(a).opponentConnected);

  // O intenta jugar fuera de turno
  b.send(JSON.stringify({ type: 'move', index: 0 })); await wait();
  assert.strictEqual(last(b).error, 'NOT_YOUR_TURN');

  // X gana por la fila superior: X0 O3 X1 O4 X2
  const seq = [[a, 0], [b, 3], [a, 1], [b, 4], [a, 2]];
  for (const [w, i] of seq) { w.send(JSON.stringify({ type: 'move', index: i })); await wait(); }
  assert.strictEqual(last(a).game.winner, 'X');
  assert.deepStrictEqual(last(a).game.line, [0, 1, 2]);

  // casilla ocupada / partida terminada
  b.send(JSON.stringify({ type: 'move', index: 5 })); await wait();
  assert.strictEqual(last(b).error, 'GAME_OVER');

  // revancha
  a.send(JSON.stringify({ type: 'rematch' })); b.send(JSON.stringify({ type: 'rematch' })); await wait();
  assert.strictEqual(last(a).game.winner, null);
  assert(last(a).game.board.every(x => x === null));
  assert.strictEqual(last(a).you, 'O'); assert.strictEqual(last(b).you, 'X');   // la revancha cambia de lado

  // sala inexistente y sala llena
  const c = await mk();
  c.send(JSON.stringify({ type: 'join', code: 'ZZZZ' })); await wait();
  assert.strictEqual(last(c).error, 'ROOM_NOT_FOUND');
  c.send(JSON.stringify({ type: 'join', code })); await wait();
  assert.strictEqual(last(c).error, 'ROOM_FULL');

  // desconexión de a (ahora O): b queda esperando y un nuevo jugador toma el lugar libre
  a.send(JSON.stringify({ type: 'leave' })); a.close(); await wait();
  assert.strictEqual(last(b).opponentConnected, false);
  c.send(JSON.stringify({ type: 'join', code })); await wait();
  assert.strictEqual(last(c).you, 'O');

  console.log('TODO OK');
  srv.kill(); process.exit(0);
}, 600);
