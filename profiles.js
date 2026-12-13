// Perfiles, ranking e historial. Se guardan en un archivo JSON (DATA_DIR, por defecto ./data).
// Sin cuentas: cada navegador genera un id y una clave secreta; el servidor guarda solo el hash de la clave.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Catalog = require('./public/catalog');

const NAME_MIN = 2, NAME_MAX = 14;
const HISTORY_MAX = 30;
const START_RATING = 1000, K = 32;
const NAME_RE = /^[\p{L}\p{N}][\p{L}\p{N} _.\-]*$/u;
const EQUIP_TYPES = ['frame', 'deco', 'banner'];

const hash = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');

function createStore(dir) {
  const file = path.join(dir, 'players.json');
  let players = {};
  try { players = JSON.parse(fs.readFileSync(file, 'utf8')).players || {}; } catch { players = {}; }
  // Perfiles guardados con versiones anteriores: monedas de arranque, inventario vacío y sin fotos subidas.
  for (const p of Object.values(players)) {
    if (typeof p.coins !== 'number') p.coins = Catalog.START_COINS;
    if (!Array.isArray(p.owned)) p.owned = [];
    if (!p.equip) p.equip = {};
    if (p.avatar && p.avatar.img) p.avatar = { e: '🦊', c: p.avatar.c || '#4dd0e1' };
    const cur = p.avatar && Catalog.find('emoji', p.avatar.e);       // si ya usaba un ícono que ahora es de pago, se lo queda
    if (cur && cur.price > 0 && !p.owned.includes(Catalog.key('emoji', p.avatar.e))) p.owned.push(Catalog.key('emoji', p.avatar.e));
  }
  let timer = null;

  function flush() {
    clearTimeout(timer); timer = null;
    try {
      fs.mkdirSync(dir, { recursive: true });
      const tmp = file + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify({ players }));
      fs.renameSync(tmp, file);
    } catch (e) { console.error('No se pudo guardar perfiles:', e.message); }
  }
  const save = () => { if (!timer) { timer = setTimeout(flush, 400); timer.unref && timer.unref(); } };

  const nameTaken = (name, exceptPid) =>
    Object.entries(players).some(([pid, p]) => pid !== exceptPid && p.name.toLowerCase() === name.toLowerCase());

  function cleanName(raw) {
    const name = String(raw == null ? '' : raw).normalize('NFC').replace(/\s+/g, ' ').trim();
    const len = [...name].length;
    if (len < NAME_MIN || len > NAME_MAX || !NAME_RE.test(name)) return null;
    return name;
  }
  function cleanColor(c) { return typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c) ? c : '#4dd0e1'; }
  // Avatar = ícono del catálogo + color. Devuelve null si no existe o todavía no lo tiene.
  function cleanAvatar(a, owned) {
    if (!a || typeof a !== 'object' || !Catalog.find('emoji', a.e)) return null;
    return Catalog.usable('emoji', a.e, owned) ? { e: a.e, c: cleanColor(a.c) } : null;
  }
  // Marco, decoración y estandarte equipados (null = ninguno). Devuelve null si alguno no está disponible.
  function cleanEquip(e, owned) {
    const out = {};
    for (const type of EQUIP_TYPES) {
      const id = e && e[type] != null ? e[type] : null;
      if (id !== null && (typeof id !== 'string' || !Catalog.usable(type, id, owned))) return null;
      out[type] = id;
    }
    return out;
  }

  const auth = (pid, key) => {
    const p = typeof pid === 'string' && /^[0-9a-f]{16,64}$/.test(pid) ? players[pid] : null;
    return p && typeof key === 'string' && p.key === hash(key) ? p : null;
  };

  const pub = (p) => ({ name: p.name, avatar: p.avatar, equip: p.equip, rating: Math.round(p.rating) });
  const own = (p) => ({ ...pub(p), w: p.w, l: p.l, d: p.d, history: p.history, coins: p.coins, owned: p.owned });

  return {
    auth, pub, own, flush, byPid: (pid) => players[pid],
    // Crea (si no existe) o edita el perfil. Devuelve { ok, profile } o { ok:false, error }.
    save(pid, key, nameRaw, avatarRaw, equipRaw) {
      if (typeof pid !== 'string' || !/^[0-9a-f]{16,64}$/.test(pid) || typeof key !== 'string' || key.length < 16 || key.length > 80) return { ok: false, error: 'PROFILE_INVALID' };
      let p = players[pid];
      if (p && p.key !== hash(key)) return { ok: false, error: 'PROFILE_INVALID' };
      const owned = p ? p.owned : [];
      const name = cleanName(nameRaw), avatar = cleanAvatar(avatarRaw, owned), equip = cleanEquip(equipRaw, owned);
      if (!name) return { ok: false, error: 'NAME_INVALID' };
      if (!avatar || !equip) return { ok: false, error: 'ITEM_LOCKED' };
      if (nameTaken(name, pid)) return { ok: false, error: 'NAME_TAKEN' };
      if (!p) p = players[pid] = { key: hash(key), rating: START_RATING, w: 0, l: 0, d: 0, history: [], created: Date.now(), coins: Catalog.START_COINS, owned: [] };
      p.name = name; p.avatar = avatar; p.equip = equip;
      save();
      return { ok: true, profile: p };
    },
    // Compra un ítem con monedas. Devuelve { ok, profile } o { ok:false, error }.
    buy(pid, type, id) {
      const p = players[pid], it = Catalog.find(type, id);
      if (!p || !it || it.price === 0) return { ok: false, error: 'ITEM_INVALID' };
      if (p.owned.includes(Catalog.key(type, id))) return { ok: false, error: 'ALREADY_OWNED' };
      if (p.coins < it.price) return { ok: false, error: 'NOT_ENOUGH_COINS' };
      p.coins -= it.price; p.owned.push(Catalog.key(type, id));
      save();
      return { ok: true, profile: p };
    },
    reward(pid, n) { const p = players[pid]; if (p && n > 0) { p.coins += n; save(); } },
    // Anota el resultado de una partida entre dos perfiles. result: 'X' (gana a), 'O' (gana b) o 'D'.
    record(aPid, bPid, result, info) {
      const a = players[aPid], b = players[bPid];
      if (!a || !b || aPid === bPid) return null;
      const ea = 1 / (1 + Math.pow(10, (b.rating - a.rating) / 400));
      const sa = result === 'D' ? 0.5 : result === 'X' ? 1 : 0;
      const da = Math.round(K * (sa - ea)), db = -da;
      const t = Date.now();
      for (const [p, o, d, s] of [[a, b, da, sa], [b, a, db, 1 - sa]]) {
        p.rating += d;
        if (s === 1) p.w++; else if (s === 0) p.l++; else p.d++;
        p.history.unshift({ t, opp: o.name, res: s === 1 ? 'W' : s === 0 ? 'L' : 'D', delta: d, mode: info.mode, size: info.size, ab: !!info.abandoned });
        p.history.length = Math.min(p.history.length, HISTORY_MAX);
      }
      save();
      return { a: da, b: db };
    },
    leaderboard(limit = 20) {
      return Object.values(players)
        .filter((p) => p.w + p.l + p.d > 0)
        .sort((x, y) => y.rating - x.rating || (y.w - x.w))
        .slice(0, limit)
        .map((p) => ({ ...pub(p), w: p.w, l: p.l, d: p.d }));
    },
    rankOf(pid) {
      const p = players[pid];
      if (!p || p.w + p.l + p.d === 0) return null;
      return 1 + Object.values(players).filter((q) => q.w + q.l + q.d > 0 && (q.rating > p.rating)).length;
    },
  };
}

module.exports = { createStore, NAME_MAX, NAME_MIN };
