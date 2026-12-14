// Muestra lo que hay guardado en la base de datos (data/players.json).
//   node ver-datos.js           -> resumen de jugadores y sus ultimas partidas
//   node ver-datos.js --vivo    -> se actualiza solo cada vez que el archivo cambia
//   node ver-datos.js --json    -> imprime el JSON completo (sin las claves secretas)
const fs = require('fs'), path = require('path');
const file = path.join(process.env.DATA_DIR || path.join(__dirname, 'data'), 'players.json');
const fecha = (t) => t ? new Date(t).toLocaleString('es-AR') : '-';

function mostrar() {
  let db;
  try { db = JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch { console.log('Todavia no hay datos en', file, '(se crea al guardar el primer perfil).'); return; }
  const lista = Object.entries(db.players || {}).map(([id, p]) => ({ id, ...p }));
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(lista.map(({ key, ...r }) => r), null, 2)); return;
  }
  console.log(`\nArchivo: ${file}\nJugadores: ${lista.length}   (${fecha(Date.now())})\n`);
  lista.sort((a, b) => b.rating - a.rating);
  console.table(lista.map((p) => ({
    nombre: p.name, avatar: p.avatar ? p.avatar.e : '', elo: Math.round(p.rating),
    G: p.w, P: p.l, E: p.d, monedas: p.coins, items: (p.owned || []).length,
    partidas: (p.history || []).length, creado: fecha(p.created),
  })));
  for (const p of lista) {
    if (!(p.history || []).length) continue;
    console.log(`Ultimas de ${p.name}:`);
    console.table(p.history.slice(0, 5).map((h) => ({
      fecha: fecha(h.t), rival: h.opp, res: h.res, elo: h.delta, modo: h.mode, tam: h.size, abandono: h.ab ? 'si' : '',
    })));
  }
}

mostrar();
if (process.argv.includes('--vivo')) {
  let t;
  fs.watchFile(file, { interval: 1000 }, () => { clearTimeout(t); t = setTimeout(() => { console.clear(); mostrar(); }, 200); });
  console.log('Modo vivo: esperando cambios (Ctrl+C para salir)...');
}
