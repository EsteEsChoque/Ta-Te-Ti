// Salas abiertas, host, cambio de partida y abandono: node test-rooms.js
const WebSocket = require('ws');
const assert = require('assert');
const { spawn } = require('child_process');
const srv = spawn('node', ['server.js'], { env: { ...process.env, PORT: 3470, TATETI_BLOCK_TICK_MS: 40 } });
const wait = (ms = 80) => new Promise(r => setTimeout(r, ms));
const mk = () => new Promise(r => { const w = new WebSocket('ws://localhost:3470'); w.msgs = []; w.on('message', d => w.msgs.push(JSON.parse(d))); w.on('open', () => r(w)); });
const last = (w, type) => [...w.msgs].reverse().find(m => !type || m.type === type);
const tx = (w, m) => w.send(JSON.stringify(m));

setTimeout(async () => {
  const host = await mk(), guest = await mk(), viewer = await mk(), late = await mk();

  tx(host, { type: 'create', mode: 'gravity', size: 4 }); await wait();           // abierta por defecto
  const code = last(host, 'state').code;
  assert.strictEqual(last(host, 'state').isHost, true);
  assert.strictEqual(last(host, 'state').public, true);

  tx(viewer, { type: 'list' }); await wait();
  let rooms = last(viewer, 'rooms').rooms;
  assert.deepStrictEqual(rooms, [{ code, mode: 'gravity', size: 4, time: 0, winLen: 4 }]);  // aparece en la lista

  tx(guest, { type: 'join', code }); await wait();                                  // se une desde la lista
  assert.strictEqual(last(guest, 'state').isHost, false);
  tx(viewer, { type: 'list' }); await wait();
  assert.strictEqual(last(viewer, 'rooms').rooms.length, 0);                        // llena: ya no aparece
  tx(late, { type: 'join', code }); await wait();
  assert.strictEqual(last(late, 'error').error, 'ROOM_FULL');

  // Sala privada: no aparece en la lista, pero se une con código
  const priv = await mk(); tx(priv, { type: 'create', mode: 'classic', size: 3, public: false }); await wait();
  tx(viewer, { type: 'list' }); await wait();
  assert.strictEqual(last(viewer, 'rooms').rooms.length, 0);
  const pcode = last(priv, 'state').code;
  tx(viewer, { type: 'join', code: pcode }); await wait();
  assert.strictEqual(last(viewer, 'state').you, 'O');

  // Cambiar partida: no durante la partida; no el invitado; sí el host al terminar
  tx(host, { type: 'reconfig', mode: 'classic', size: 3 }); await wait();
  assert.strictEqual(last(host, 'error').error, 'WAIT_GAME_END');
  // gravedad 4x4: X gana en horizontal abajo (columnas 0..3), O juega arriba de X
  for (const [w, i] of [[host,0],[guest,0],[host,1],[guest,1],[host,2],[guest,2],[host,3]]) { tx(w, { type: 'move', index: i }); await wait(); }
  assert.strictEqual(last(host, 'state').game.winner, 'X');
  tx(guest, { type: 'reconfig', mode: 'mine', size: 5 }); await wait();
  assert.strictEqual(last(guest, 'error').error, 'HOST_ONLY');
  tx(host, { type: 'reconfig', mode: 'super', size: 3 }); await wait();
  let st = last(guest, 'state');
  assert.strictEqual(st.game.mode, 'super'); assert.strictEqual(st.notice, 'HOST_CHANGED');
  assert.strictEqual(last(host, 'state').game.winner, null);
  // la revancha conserva la nueva configuración
  tx(host, { type: 'move', board: 4, index: 0 }); await wait();
  assert.strictEqual(last(host, 'state').game.subs[4][0], 'X');

  // El host abandona: el invitado recibe aviso, pasa a ser host y la sala vuelve a estar abierta
  host.close(); await wait();
  st = last(guest, 'state');
  assert.strictEqual(st.notice, 'RIVAL_LEFT');
  assert.strictEqual(st.isHost, true); assert.strictEqual(st.opponentConnected, false);
  assert.strictEqual(st.game.mode, 'super'); assert.strictEqual(st.game.subs[4][0], null);
  tx(late, { type: 'list' }); await wait();
  assert.deepStrictEqual(last(late, 'rooms').rooms.map(r => r.code), [code]);
  tx(late, { type: 'join', code }); await wait();
  assert.strictEqual(last(late, 'state').opponentConnected, true);

  // --- Tiempo por turno controlado por el servidor ---
  const a = await mk(), c = await mk();
  tx(a, { type: 'create', mode: 'classic', size: 3, time: 1 }); await wait();
  const tcode = last(a, 'state').code;
  assert.strictEqual(last(a, 'state').timer, null);                  // sin rival todavía: el reloj no corre
  tx(c, { type: 'join', code: tcode }); await wait();
  let ts = last(a, 'state');
  assert.ok(ts.timer && ts.timer.limit === 1 && ts.timer.remainingMs > 700 && ts.timer.remainingMs <= 1000, JSON.stringify(ts.timer));
  tx(viewer, { type: 'list' }); await wait();
  await wait(1500);                                                   // X no juega: se acaba el tiempo
  ts = last(a, 'state');
  assert.strictEqual(ts.game.board.filter(x => x === 'X').length, 1, 'jugada automática de X');
  assert.strictEqual(ts.game.timedOut, 'X'); assert.strictEqual(ts.game.turn, 'O');
  assert.ok(ts.timer && ts.timer.remainingMs > 600, 'el reloj arranca de nuevo para O');
  const xi = ts.game.board.indexOf('X');
  const free = ts.game.board.findIndex(v => v === null);
  tx(c, { type: 'move', index: free }); await wait();                 // O juega a tiempo: se limpia la marca
  ts = last(a, 'state'); assert.strictEqual(ts.game.timedOut, null); assert.strictEqual(ts.game.turn, 'X');
  // si alguien sale, el reloj se detiene
  c.close(); await wait();
  ts = last(a, 'state'); assert.strictEqual(ts.timer, null);
  assert.strictEqual(ts.game.board.filter(Boolean).length, 0, 'la sala se reinicia al irse el rival');
  await wait(1500);
  assert.strictEqual(last(a, 'state').game.board.filter(Boolean).length, 0, 'sin rival no se juega sola');
  // la configuración con tiempo se ve en la lista y sobrevive al cambio de partida del host
  tx(a, { type: 'reconfig', mode: 'limit', size: 4, time: 3 }); await wait();
  assert.strictEqual(last(a, 'state').game.timeLimit, 3);
  tx(viewer, { type: 'list' }); await wait();
  const lr = last(viewer, 'rooms').rooms.find(x => x.code === tcode);
  assert.deepStrictEqual([lr.mode, lr.size, lr.time], ['limit', 4, 3]);

  // --- Modo bloques: el servidor mueve el reloj y los bloques aparecen y desaparecen solos ---
  const bh = await mk(), bg = await mk();
  tx(bh, { type: 'create', mode: 'blocks', size: 4 }); await wait();
  await wait(500);
  assert.deepStrictEqual(last(bh, 'state').game.blocks, [], 'sin rival el reloj no corre');
  tx(bg, { type: 'join', code: last(bh, 'state').code }); await wait();
  let seen = 0, gone = false;
  for (let i = 0; i < 60 && !(seen && gone); i++) {
    await wait(40);
    const n = last(bh, 'state').game.blocks.length;
    if (n) seen = Math.max(seen, n); else if (seen) gone = true;
  }
  assert.strictEqual(seen, 2, '4x4 -> 2 bloques por tanda');
  assert.ok(gone, 'los bloques desaparecen solos');
  const bs = last(bh, 'state');
  assert.strictEqual(bs.tick, true);                                                  // los ticks no borran avisos del cliente
  // jugar encima de un bloque recién aparecido da error y no gasta el turno
  let st2 = null;
  for (let i = 0; i < 200 && !st2; i++) { await wait(15); const s = last(bh, 'state'); if (s.game.blocks.some((x) => x.ttl >= 4)) st2 = s; }
  assert.ok(st2, 'aparece otra tanda');
  const turnW = st2.game.turn === 'X' ? bh : bg;
  tx(turnW, { type: 'move', index: st2.game.blocks[0].index }); await wait(10);
  assert.strictEqual(last(turnW, 'error').error, 'CELL_BLOCKED');
  assert.strictEqual(last(bh, 'state').game.turn, st2.game.turn);

  console.log('SALAS OK');
  srv.kill(); process.exit(0);
}, 600);
