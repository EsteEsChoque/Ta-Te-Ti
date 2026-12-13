// Perfiles, ranking e historial. Se guardan en un archivo JSON (DATA_DIR, por defecto ./data).
// Sin cuentas: cada navegador genera un id y una clave secreta; el servidor guarda solo el hash de la clave.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const NAME_MIN = 2, NAME_MAX = 14;
const AVATAR_MAX = 14000;           // largo máximo de una imagen subida (data URL ya reducida por el cliente)
const HISTORY_MAX = 30;
const START_RATING = 1000, K = 32;
const NAME_RE = /^[\p{L}\p{N}][\p{L}\p{N} _.\-]*$/u;
const IMG_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const EMOJI_MAX = 8;

const hash = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');

function createStore(dir) {
  const file = path.join(dir, 'players.json');
  let players = {};
  try { players = JSON.parse(fs.readFileSync(file, 'utf8')).players || {}; } catch { players = {}; }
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
  function cleanAvatar(a) {
    if (!a || typeof a !== 'object') return null;
    const color = typeof a.c === 'string' && /^#[0-9a-fA-F]{6}$/.test(a.c) ? a.c : '#4dd0e1';
    if (typeof a.img === 'string') {
      if (a.img.length > AVATAR_MAX || !IMG_RE.test(a.img)) return null;
      return { img: a.img, c: color };
    }
    if (typeof a.e === 'string' && a.e && [...a.e].length <= EMOJI_MAX) return { e: a.e, c: color };
    return null;
  }

  const auth = (pid, key) => {
    const p = typeof pid === 'string' && /^[0-9a-f]{16,64}$/.test(pid) ? players[pid] : null;
    return p && typeof key === 'string' && p.key === hash(key) ? p : null;
  };

  const pub = (p) => ({ name: p.name, avatar: p.avatar, rating: Math.round(p.rating) });
  const own = (p) => ({ ...pub(p), w: p.w, l: p.l, d: p.d, history: p.history });

  return {
    auth, pub, own, flush, byPid: (pid) => players[pid],
    // Crea (si no existe) o edita el perfil. Devuelve { ok, profile } o { ok:false, error }.
    save(pid, key, nameRaw, avatarRaw) {
      if (typeof pid !== 'string' || !/^[0-9a-f]{16,64}$/.test(pid) || typeof key !== 'string' || key.length < 16 || key.length > 80) return { ok: false, error: 'PROFILE_INVALID' };
      const name = cleanName(nameRaw), avatar = cleanAvatar(avatarRaw);
      if (!name) return { ok: false, error: 'NAME_INVALID' };
      if (!avatar) return { ok: false, error: 'AVATAR_INVALID' };
      let p = players[pid];
      if (p && p.key !== hash(key)) return { ok: false, error: 'PROFILE_INVALID' };
      if (nameTaken(name, pid)) return { ok: false, error: 'NAME_TAKEN' };
      if (!p) p = players[pid] = { key: hash(key), rating: START_RATING, w: 0, l: 0, d: 0, history: [], created: Date.now() };
      p.name = name; p.avatar = avatar;
      save();
      return { ok: true, profile: p };
    },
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
