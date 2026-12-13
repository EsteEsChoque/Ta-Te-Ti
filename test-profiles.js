// Perfiles, ranking, historial y persistencia: node test-profiles.js
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const H = require('./test-helpers');
const { wait, mk, last, tx } = H;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tateti-'));
const start = (port) => H.startServer(port, { DATA_DIR: dir, AWAY_MS: 900 });
const A = { pid: 'a1'.repeat(8), key: 'secretkeyAAAAAAAAAAAA' }, B = { pid: 'b2'.repeat(8), key: 'secretkeyBBBBBBBBBBBB' };

(async () => {
  let srv = start(3471); await wait(700);
  let a = await mk(3471), b = await mk(3471), c = await mk(3471);

  tx(a, { type: 'hello', ...A }); await wait();
  assert.strictEqual(last(a, 'profile').profile, null);                       // todavía no existe
  tx(a, { type: 'saveProfile', ...A, name: '  Ana   María ', avatar: { e: '🦊', c: '#ff8800' } }); await wait();
  assert.strictEqual(last(a, 'profile').profile.name, 'Ana María');
  assert.strictEqual(last(a, 'profile').profile.rating, 1000);

  // Validaciones: nombre largo, caracteres raros, repetido, imagen inválida, clave ajena
  const bad = async (w, m, code) => { w.msgs.length = 0; tx(w, m); await wait(900); assert.strictEqual(last(w, 'error').error, code, code); };
  await bad(b, { type: 'saveProfile', ...B, name: 'x'.repeat(15), avatar: { e: '🐱' } }, 'NAME_INVALID');
  await bad(b, { type: 'saveProfile', ...B, name: '<script>', avatar: { e: '🐱' } }, 'NAME_INVALID');
  await bad(b, { type: 'saveProfile', ...B, name: 'a', avatar: { e: '🐱' } }, 'NAME_INVALID');
  await bad(b, { type: 'saveProfile', ...B, name: 'ana maría', avatar: { e: '🐱' } }, 'NAME_TAKEN');
  await bad(b, { type: 'saveProfile', ...B, name: 'Beto', avatar: { img: 'data:image/png;base64,AAAA' } }, 'ITEM_LOCKED');   // ya no se suben fotos
  await bad(b, { type: 'saveProfile', ...B, name: 'Beto', avatar: { e: '🐉' } }, 'ITEM_LOCKED');                                 // ícono de pago sin comprar
  await bad(b, { type: 'saveProfile', ...B, name: 'Beto', avatar: { e: '🐱' }, equip: { frame: 'gold' } }, 'ITEM_LOCKED');      // marco sin comprar
  await bad(b, { type: 'saveProfile', pid: A.pid, key: 'wrongwrongwrongwrong', name: 'Hack', avatar: { e: '🐱' } }, 'PROFILE_INVALID');          // clave equivocada para el id de A
  tx(b, { type: 'saveProfile', ...B, name: 'Beto', avatar: { e: '🐱', c: '#123456' } }); await wait();
  assert.strictEqual(last(b, 'profile').profile.avatar.e, '🐱'); assert.strictEqual(last(b, 'profile').profile.coins, 50);

  // Partida online entre dos perfiles: X (Ana) gana
  tx(a, { type: 'create', mode: 'classic', size: 3 }); await wait();
  const code = last(a, 'state').code;
  tx(b, { type: 'join', code }); await wait();
  assert.strictEqual(last(a, 'state').rival.name, 'Beto');
  assert.strictEqual(last(b, 'state').rival.name, 'Ana María');
  assert.strictEqual(last(a, 'state').me.name, 'Ana María');
  for (const [w, i] of [[a,0],[b,3],[a,1],[b,4],[a,2]]) { tx(w, { type: 'move', index: i }); await wait(); }
  assert.strictEqual(last(a, 'state').game.winner, 'X');
  assert.strictEqual(last(a, 'state').delta, 16); assert.strictEqual(last(b, 'state').delta, -16);
  // Monedas: ganar 20, perder 5. Con ellas se compra en la tienda.
  assert.strictEqual(last(a, 'state').coins, 20); assert.strictEqual(last(b, 'state').coins, 5);
  tx(a, { type: 'hello', ...A }); tx(b, { type: 'hello', ...B }); await wait();
  assert.strictEqual(last(a, 'profile').profile.coins, 70); assert.strictEqual(last(b, 'profile').profile.coins, 55);
  const shop = async (w, itemType, id, code) => { w.msgs.length = 0; tx(w, { type: 'buy', itemType, id }); await wait(); return code ? last(w, 'error').error : last(w, 'profile').profile; };
  assert.strictEqual(await shop(b, 'emoji', '🐉', true), 'NOT_ENOUGH_COINS');
  assert.strictEqual(await shop(b, 'emoji', '🦊', true), 'ITEM_INVALID');           // los gratis no se compran
  assert.strictEqual(await shop(b, 'frame', 'nope', true), 'ITEM_INVALID');
  let pa = await shop(a, 'emoji', '👾');
  assert.strictEqual(pa.coins, 10); assert.ok(pa.owned.includes('emoji:👾'));
  assert.strictEqual(await shop(a, 'emoji', '👾', true), 'ALREADY_OWNED');
  tx(a, { type: 'saveProfile', ...A, name: 'Ana María', avatar: { e: '👾', c: '#ff8800' }, equip: {} }); await wait(900);      // ahora sí puede usarlo
  assert.strictEqual(last(a, 'profile').profile.avatar.e, '👾');
  assert.strictEqual(last(a, 'state') && last(a, 'state').me.avatar.e, '👾');
  tx(a, { type: 'leaderboard' }); await wait();
  let lb = last(a, 'leaderboard');
  assert.deepStrictEqual(lb.top.map(p => [p.name, p.rating, p.w, p.l]), [['Ana María', 1016, 1, 0], ['Beto', 984, 0, 1]]);
  assert.strictEqual(lb.rank, 1);
  tx(a, { type: 'hello', ...A }); await wait();
  const hist = last(a, 'profile').profile.history;
  assert.strictEqual(hist.length, 1); assert.strictEqual(hist[0].opp, 'Beto'); assert.strictEqual(hist[0].res, 'W'); assert.ok(!('key' in last(a, 'profile').profile));

  // Revancha (cambian de lado): sigue contando por persona, no por ficha. Beto gana ahora siendo X.
  tx(a, { type: 'rematch' }); tx(b, { type: 'rematch' }); await wait();
  assert.strictEqual(last(b, 'state').you, 'X');
  for (const [w, i] of [[b,0],[a,3],[b,1],[a,4],[b,2]]) { tx(w, { type: 'move', index: i }); await wait(); }
  assert.strictEqual(last(b, 'state').game.winner, 'X');
  tx(a, { type: 'leaderboard' }); await wait();
  lb = last(a, 'leaderboard');
  assert.deepStrictEqual(lb.top.map(p => [p.name, p.w, p.l]).sort(), [['Ana María', 1, 1], ['Beto', 1, 1]]);

  // Abandonar en plena partida = derrota; un invitado sin perfil no puntúa
  tx(a, { type: 'rematch' }); tx(b, { type: 'rematch' }); await wait();
  tx(a, { type: 'move', index: 0 }); await wait(); tx(b, { type: 'move', index: 4 }); await wait();   // Ana jugó con O/X según el lado
  const mover = last(a, 'state').game.turn === last(a, 'state').you ? a : b;
  const before = lb.top.find(p => p.name === 'Ana María').rating;
  tx(a, { type: 'leave' }); a.close(); await wait();
  tx(b, { type: 'leaderboard' }); await wait();
  const after = last(b, 'leaderboard').top.find(p => p.name === 'Ana María');
  assert.ok(after.rating < before, 'abandonar resta puntos'); assert.strictEqual(after.l, 2);
  tx(b, { type: 'hello', ...B }); await wait();
  assert.strictEqual(last(b, 'profile').profile.history[0].ab, true);

  // Invitado sin perfil: no cambia el ranking
  tx(c, { type: 'join', code }); await wait();
  tx(b, { type: 'leaderboard' }); await wait();
  assert.strictEqual(last(b, 'leaderboard').top.length, 2);

  // Persistencia: se reinicia el servidor y los datos siguen
  b.close(); c.close(); await wait(700); srv.kill(); await wait(400);
  srv = start(3471); await wait(700);
  const a2 = await mk(3471); tx(a2, { type: 'hello', ...A }); await wait();
  assert.strictEqual(last(a2, 'profile').profile.name, 'Ana María'); assert.strictEqual(last(a2, 'profile').profile.l, 2);
  // Renombrar manteniendo el mismo id
  tx(a2, { type: 'saveProfile', ...A, name: 'Anita', avatar: { e: '🦊' } }); await wait();
  assert.strictEqual(last(a2, 'profile').profile.name, 'Anita');
  a2.close(); srv.kill(); fs.rmSync(dir, { recursive: true, force: true });
  console.log('PERFILES OK'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
