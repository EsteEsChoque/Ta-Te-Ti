// Escenario de los personajes: uno a cada lado del tablero, como en un combate.
// - Solo se mueve el sprite ENTERO (desplazar, inclinar, escalar). Nunca se anima la imagen por dentro.
// - win / lose aparecen únicamente cuando termina la partida (gana uno, pierde el otro).
// - Las caras de turno (idle / obvious / confused) cambian después de cada jugada.
// - Capas: .cast-hit (estocadas, retrocesos, saltos) > .cast-move (postura) > .cast-breath (respiración, CSS) > <img>
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  if (!$('castSelf') || !$('castRival')) { window.Stage = { sync() {}, reset() {}, refreshText() {} }; return; }

  const reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const FACES = [['idle', 5], ['obvious', 2], ['confused', 2]];
  // Frases de los globos: say.<tipo>.<n>. Cada expresión usa su grupo; 'think' sale a veces con la cara tranquila.
  const POOL = { obvious: 6, confused: 6, think: 6, win: 5, lose: 5 };
  const rand = (a, b) => a + Math.random() * (b - a);
  const tr = (k) => (window.I18N ? I18N.t(k) : k);

  function mk(side, id) {
    const root = $('cast' + id);
    return {
      side, dir: side === 'self' ? 1 : -1,
      root, hit: root.querySelector('.cast-hit'), move: root.querySelector('.cast-move'),
      holder: $('sprite' + id), bubble: $('spray' + id),
      expr: null, active: false, ended: null, loop: null, say: null, lastN: {},
    };
  }
  const S = { self: mk('self', 'Self'), rival: mk('rival', 'Rival') };
  const both = [S.self, S.rival];
  let prev = null, token = 0;

  // Elige una frase al azar del grupo, sin repetir la anterior.
  function pickSay(s, kind) {
    let n;
    do { n = 1 + Math.floor(Math.random() * POOL[kind]); } while (n === s.lastN[kind] && POOL[kind] > 1);
    s.lastN[kind] = n;
    return { kind, n };
  }

  function syncBubble(s) {
    const text = s.say ? tr(`say.${s.say.kind}.${s.say.n}`) : '';
    if (s.bubble.textContent !== text) s.bubble.textContent = text;
    s.bubble.classList.toggle('show', !!text);
  }

  function setExpr(s, expr, think) {
    if (s.expr !== expr) {
      s.expr = expr;
      s.say = POOL[expr] ? pickSay(s, expr) : think ? pickSay(s, 'think') : null;
      if (window.Sprites) s.holder.innerHTML = Sprites.getSprite(null, s.side, expr);
      s.root.dataset.expr = expr;
    }
    syncBubble(s);
  }

  function pickFace(avoid) {
    const pool = FACES.filter(([f]) => f !== avoid);
    let r = Math.random() * pool.reduce((a, [, w]) => a + w, 0);
    for (const [f, w] of pool) { if ((r -= w) <= 0) return f; }
    return 'idle';
  }

  function stance(s) {
    if (s.ended === 'lose') {
      s.move.style.transform = `translate(${-s.dir * 6}px, 16px) rotate(${-s.dir * 7}deg) scale(.96)`;
      return;
    }
    if (s.ended === 'win') {
      s.move.style.transform = 'translate(0,-4px) scale(1.06)';
      return;
    }
    const fwd = s.active ? rand(14, 26) : rand(-8, 4);
    const x = s.dir * fwd + rand(-3, 3);
    const y = rand(-6, 2);
    const rot = s.dir * (s.active ? rand(1, 5) : rand(-4, 1));
    const sc = s.active ? rand(1.03, 1.08) : rand(0.96, 1.0);
    s.move.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${rot.toFixed(1)}deg) scale(${sc.toFixed(3)})`;
  }

  function strike(attacker) {
    if (reduced || !attacker.hit.animate) return;
    const victim = attacker === S.self ? S.rival : S.self;
    const d = attacker.dir, v = victim.dir;
    attacker.hit.animate([
      { transform: 'translate(0,0) scale(1)' },
      { transform: `translate(${-d * 14}px,0) scale(.98)`, offset: 0.2 },
      { transform: `translate(${d * 56}px,-6px) scale(1.1) rotate(${d * 4}deg)`, offset: 0.45 },
      { transform: 'translate(0,0) scale(1)' },
    ], { duration: 560, easing: 'ease-out' });
    victim.hit.animate([
      { transform: 'translate(0,0) rotate(0)' },
      { transform: `translate(${-v * 22}px,2px) rotate(${-v * 6}deg)`, offset: 0.3 },
      { transform: `translate(${-v * 12}px,0) rotate(${-v * 3}deg)`, offset: 0.5 },
      { transform: `translate(${-v * 16}px,1px) rotate(${-v * 4}deg)`, offset: 0.62 },
      { transform: 'translate(0,0) rotate(0)' },
    ], { duration: 640, delay: 220, easing: 'ease-out' });
  }

  function endFx(s, kind) {
    s.ended = kind;
    s.root.classList.toggle('won', kind === 'win');
    s.root.classList.toggle('lost', kind === 'lose');
    stance(s);
    if (kind === 'win' && !reduced && s.hit.animate) {
      s.loop = s.hit.animate([
        { transform: 'translateY(0)' },
        { transform: 'translateY(-26px) scale(1.04)', offset: 0.45 },
        { transform: 'translateY(0)' },
      ], { duration: 900, iterations: Infinity, easing: 'ease-in-out' });
    }
  }

  function clearEnd(s) {
    s.ended = null;
    s.root.classList.remove('won', 'lost');
    if (s.loop) { s.loop.cancel(); s.loop = null; }
    if (s.hit.getAnimations) s.hit.getAnimations().forEach((a) => a.cancel());
    both.forEach((p) => { if (!p.expr) setExpr(p, 'idle'); });
    stance(s);
  }

  const resetBoth = () => both.forEach((s) => { clearEnd(s); setExpr(s, 'idle'); });

  function sync(state, ctx = {}) {
    const g = state.game;
    const viewer = (ctx.local && !ctx.aiMode) ? 'X' : (state.you || 'X');
    const over = !!(g.winner || g.draw);
    const moveKey = g.lastMove == null ? null : JSON.stringify(g.lastMove);
    const sig = JSON.stringify([moveKey, g.turn, !!g.winner, !!g.draw]);
    const activeSide = (!state.opponentConnected || over) ? null : (g.turn === viewer ? 'self' : 'rival');

    S.self.active = activeSide === 'self';
    S.rival.active = activeSide === 'rival';
    both.forEach((s) => s.root.classList.toggle('active', s.active));

    const hasNewMove = !!(prev && prev.moveKey !== moveKey && moveKey !== null);

    if (prev && prev.sig !== sig) {
      const reset = moveKey === null;
      if (reset) {
        token++;
        resetBoth();
      } else {
        if (prev.turn && !prev.over && hasNewMove) strike(prev.turn === viewer ? S.self : S.rival);
        if (!reduced) both.forEach(stance);
      }
    }

    if (prev && prev.over && !over) {
      token++;
      resetBoth();
    }

    if (over && !(S.self.ended || S.rival.ended)) {
      const mine = g.winner ? (g.winner === viewer ? ['win', 'lose'] : ['lose', 'win']) : ['confused', 'confused'];
      const my = ++token;
      const delay = (prev && prev.sig !== sig && !reduced) ? 700 : 0;
      setExpr(S.self, mine[0]);
      setExpr(S.rival, mine[1]);
      const apply = () => {
        if (my !== token || !g.winner) return;
        endFx(S.self, mine[0]);
        endFx(S.rival, mine[1]);
      };
      if (delay) setTimeout(apply, delay);
      else apply();
    } else if (over) {
      refreshText();
    } else if (hasNewMove) {
      both.forEach((s) => { const f = pickFace(s.expr); setExpr(s, f, f === 'idle' && Math.random() < 0.5); });
    }

    prev = { sig, moveKey, turn: g.turn, over };
  }

  function refreshText() { both.forEach(syncBubble); }
  function reset() { token++; prev = null; resetBoth(); }

  both.forEach((s) => { setExpr(s, 'idle'); stance(s); });
  window.Stage = { sync, reset, refreshText };
})();