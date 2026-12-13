// Utilidades comunes de las pruebas con servidor: arrancarlo, abrir clientes WebSocket y esperar mensajes.
const WebSocket = require('ws');
const { spawn } = require('child_process');

const wait = (ms = 80) => new Promise((r) => setTimeout(r, ms));
const startServer = (port, env = {}) => spawn('node', ['server.js'], { env: { ...process.env, PORT: port, ...env } });
// Cliente que guarda todos los mensajes recibidos en w.msgs.
const mk = (port) => new Promise((r) => {
  const w = new WebSocket('ws://localhost:' + port);
  w.msgs = [];
  w.on('message', (d) => w.msgs.push(JSON.parse(d)));
  w.on('open', () => r(w));
});
const last = (w, type) => [...w.msgs].reverse().find((m) => !type || m.type === type);   // último mensaje (opcionalmente de un tipo)
const tx = (w, m) => w.send(JSON.stringify(m));
const bye = (w) => { tx(w, { type: 'leave' }); w.close(); };                             // salir a propósito (sin reserva de lugar)

module.exports = { wait, startServer, mk, last, tx, bye };
