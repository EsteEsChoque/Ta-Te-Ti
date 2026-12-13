// Salas abiertas, host, cambio de partida y abandono: node test-rooms.js
const WebSocket = require('ws');
const assert = require('assert');
const { spawn } = require('child_process');
const srv = spawn('node', ['server.js'], { env: { ...process.env, PORT: 3470, AWAY_MS: 900 } });
const wait = (ms = 80) => new Promise(r => setTimeout(r, ms));
const mk = () => new Promise(r => { const w = new WebSocket('ws://localhost:3470'); w.msgs = []; w.on('message', d => w.msgs.push(JSON.parse(d))); w.on('open', () => r(w)); });
const last = (w, type) => [...w.msgs].reverse().find(m => !type || m.type === type);
const tx = (w, m) => w.send(JSON.stringify(m));
const bye = (w) => { tx(w, { type: 'leave' }); w.close(); };   // salir a propósito (sin reserva de lugar)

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

  // Chat rápido: solo ids de la lista, le llega al rival y no a quien lo envía
  tx(host, { type: 'chat', id: 'gj' }); await wait(700);
  assert.strictEqual(last(guest, 'chat').id, 'gj'); assert.strictEqual(last(host, 'chat'), undefined);
  tx(host, { type: 'chat', id: '😎' }); await wait(700);
  assert.strictEqual(last(guest, 'chat').id, '😎');
  tx(host, { type: 'chat', id: 'texto libre' }); await wait(700);
  assert.strictEqual(last(guest, 'chat').id, '😎');                      // ignorado
  tx(guest, { type: 'chat', id: 'gl' }); tx(guest, { type: 'chat', id: 'gg' }); await wait();
  assert.strictEqual(last(host, 'chat').id, 'gl');                      // el segundo, seguido, se descarta

  // Cambiar partida: no durante la partida; no el invitado; sí el host al terminar
  tx(host, { type: 'reconfig', mode: 'classic', size: 3 }); await wait();
  assert.strictEqual(last(host, 'error').error, 'WAIT_GAME_END');
  // gravedad 4x4: X gana en horizontal abajo (columnas 0..3), O juega arriba de X
  for (const [w, i] of [[host,0],[guest,0],[host,1],[guest,1],[host,2],[guest,2],[host,3]]) { tx(w, { type: 'move', index: i }); await wait(); }
  assert.strictEqual(last(host, 'state').game.winner, 'X');
  tx(guest, { type: 'reconfig', mode: 'mine', size: 5 }); await wait();
  assert.strictEqual(last(guest, 'error').error, 'HOST_ONLY');
  tx(host, { type: 'reconfig', mode: 'classic', size: 'super' }); await wait();
  let st = last(guest, 'state');
  assert.strictEqual(st.game.isSuper, true); assert.strictEqual(st.game.size, 'super'); assert.strictEqual(st.notice, 'HOST_CHANGED');
  assert.strictEqual(last(host, 'state').game.winner, null);
  // la revancha conserva la nueva configuración
  tx(host, { type: 'move', board: 4, index: 0 }); await wait();
  assert.strictEqual(last(host, 'state').game.subs[4][0], 'X');

  // El host abandona: el invitado recibe aviso, pasa a ser host y la sala vuelve a estar abierta
  bye(host); await wait();
  st = last(guest, 'state');
  assert.strictEqual(st.notice, 'RIVAL_LEFT');
  assert.strictEqual(st.isHost, true); assert.strictEqual(st.opponentConnected, false);
  assert.strictEqual(st.game.isSuper, true); assert.strictEqual(st.game.subs[4][0], null);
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
  assert.ok(ts.timer && ts.timer.limit === 1 && ts.timer.startsInMs > 2500 && ts.timer.remainingMs > 3700 && ts.timer.remainingMs <= 4200, JSON.stringify(ts.timer));   // 3,2,1,OX y después 1 s
  tx(a, { type: 'move', index: 0 }); await wait();
  assert.strictEqual(last(a, 'error').error, 'NOT_STARTED', 'no se juega durante la cuenta regresiva');
  tx(viewer, { type: 'list' }); await wait();
  await wait(3200 + 1500);                                            // cuenta regresiva y luego X no juega: se acaba el tiempo
  ts = last(a, 'state');
  assert.strictEqual(ts.game.board.filter(x => x === 'X').length, 1, 'jugada automática de X');
  assert.strictEqual(ts.game.timedOut, 'X'); assert.strictEqual(ts.game.turn, 'O');
  assert.ok(ts.timer && ts.timer.remainingMs > 600, 'el reloj arranca de nuevo para O');
  const xi = ts.game.board.indexOf('X');
  const free = ts.game.board.findIndex(v => v === null);
  tx(c, { type: 'move', index: free }); await wait();                 // O juega a tiempo: se limpia la marca
  ts = last(a, 'state'); assert.strictEqual(ts.game.timedOut, null); assert.strictEqual(ts.game.turn, 'X');
  // si alguien sale, el reloj se detiene
  bye(c); await wait();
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

  // --- Bloques colocados por el jugador y terremoto por el servidor ---
  const bh = await mk(), bg = await mk();
  tx(bh, { type: 'create', mode: 'blocks', size: 4 }); await wait();
  tx(bg, { type: 'join', code: last(bh, 'state').code }); await wait();
  tx(bh, { type: 'move', index: 0, block: 5 }); await wait();
  assert.deepStrictEqual(last(bh, 'state').game.blocks.map(x => x.index), [5]);
  tx(bg, { type: 'move', index: 5 }); await wait();
  assert.strictEqual(last(bg, 'error').error, 'CELL_BLOCKED');
  const qh = await mk(), qg = await mk();
  tx(qh, { type: 'create', mode: 'earthquake', size: 3 }); await wait();
  tx(qg, { type: 'join', code: last(qh, 'state').code }); await wait();
  tx(qh, { type: 'shift', dir: 'up' }); await wait();
  assert.strictEqual(last(qh, 'error').error, 'SHIFT_COOLDOWN');
  for (const [w, i] of [[qh, 3], [qg, 4]]) { tx(w, { type: 'move', index: i }); await wait(); }
  tx(qh, { type: 'shift', dir: 'up' }); await wait();
  assert.strictEqual(last(qg, 'state').game.lastEvent.type, 'earthquake');

  // --- Revancha cambiando de lado y marcador de la sesión ---
  const sh = await mk(), sg = await mk();
  tx(sh, { type: 'create', mode: 'classic', size: 3 }); await wait();
  tx(sg, { type: 'join', code: last(sh, 'state').code }); await wait();
  assert.deepStrictEqual(last(sh, 'state').tally, { me: 0, rival: 0, draws: 0 });
  for (const [w, i] of [[sh, 0], [sg, 3], [sh, 1], [sg, 4], [sh, 2]]) { tx(w, { type: 'move', index: i }); await wait(); }   // gana el anfitrión (X)
  assert.deepStrictEqual(last(sh, 'state').tally, { me: 1, rival: 0, draws: 0 });
  assert.deepStrictEqual(last(sg, 'state').tally, { me: 0, rival: 1, draws: 0 });
  tx(sh, { type: 'rematch' }); tx(sg, { type: 'rematch' }); await wait();
  assert.strictEqual(last(sh, 'state').you, 'O'); assert.strictEqual(last(sg, 'state').you, 'X');
  assert.strictEqual(last(sh, 'state').isHost, true, 'el anfitrión sigue siendo el anfitrión');
  assert.strictEqual(last(sg, 'state').notice, 'SWAPPED');
  assert.deepStrictEqual(last(sh, 'state').tally, { me: 1, rival: 0, draws: 0 }, 'el marcador sobrevive a la revancha');
  tx(sg, { type: 'move', index: 0 }); await wait();                      // ahora el invitado es X y empieza
  assert.strictEqual(last(sh, 'state').game.board[0], 'X');
  for (const [w, i] of [[sh, 3], [sg, 1], [sh, 4], [sg, 8], [sh, 5]]) { tx(w, { type: 'move', index: i }); await wait(); }   // gana el anfitrión (O)
  assert.deepStrictEqual(last(sh, 'state').tally, { me: 2, rival: 0, draws: 0 });
  bye(sg); await wait();
  assert.deepStrictEqual(last(sh, 'state').tally, { me: 0, rival: 0, draws: 0 }, 'rival nuevo: marcador en cero');

  // --- Reconexión: una conexión caída reserva el lugar; volver con el token retoma la misma partida ---
  const rh = await mk(), rg = await mk();
  tx(rh, { type: 'create', mode: 'classic', size: 3 }); await wait();
  const rcode = last(rh, 'state').code; const htoken = last(rh, 'state').token;
  tx(rg, { type: 'join', code: rcode }); await wait();
  const gtoken = last(rg, 'state').token;
  assert.ok(htoken && gtoken && htoken !== gtoken, 'cada jugador recibe su token');
  tx(rh, { type: 'move', index: 4 }); await wait();
  rg.terminate(); await wait();                                           // se cae la conexión del invitado
  let rs = last(rh, 'state');
  assert.strictEqual(rs.opponentConnected, false); assert.ok(rs.awayMs > 0 && rs.awayMs <= 900, 'se espera a que vuelva');
  tx(viewer, { type: 'list' }); await wait();
  assert.ok(!last(viewer, 'rooms').rooms.some((r) => r.code === rcode), 'el lugar reservado no aparece como libre');
  tx(late, { type: 'join', code: rcode }); await wait();
  assert.strictEqual(last(late, 'error').error, 'ROOM_FULL');
  tx(rh, { type: 'reconfig', mode: 'classic', size: 3 }); await wait();
  assert.strictEqual(last(rh, 'error').error, 'RIVAL_AWAY');
  const rg2 = await mk();
  tx(rg2, { type: 'resume', code: rcode, token: 'inventado' }); await wait();
  assert.strictEqual(last(rg2, 'error').error, 'RESUME_FAILED');
  tx(rg2, { type: 'resume', code: rcode, token: gtoken }); await wait();
  assert.strictEqual(last(rg2, 'state').you, 'O'); assert.strictEqual(last(rg2, 'state').game.board[4], 'X', 'la partida sigue donde estaba');
  assert.strictEqual(last(rh, 'state').opponentConnected, true); assert.strictEqual(last(rh, 'state').notice, 'RIVAL_BACK');
  tx(rg2, { type: 'move', index: 0 }); await wait();
  assert.strictEqual(last(rh, 'state').game.board[0], 'O');
  // si no vuelve a tiempo, el lugar se libera y el que queda sigue como anfitrión
  rg2.terminate(); await wait(1300);
  rs = last(rh, 'state');
  assert.strictEqual(rs.notice, 'RIVAL_LEFT'); assert.strictEqual(rs.awayMs, 0); assert.strictEqual(rs.game.board.filter(Boolean).length, 0);
  const rg3 = await mk(); tx(rg3, { type: 'resume', code: rcode, token: gtoken }); await wait();
  assert.strictEqual(last(rg3, 'error').error, 'RESUME_FAILED', 'token vencido');
  // salir a propósito libera el lugar de inmediato
  tx(rg3, { type: 'join', code: rcode }); await wait();
  bye(rg3); await wait();
  assert.strictEqual(last(rh, 'state').notice, 'RIVAL_LEFT'); assert.strictEqual(last(rh, 'state').awayMs, 0);

  console.log('SALAS OK');
  srv.kill(); process.exit(0);
}, 600);
