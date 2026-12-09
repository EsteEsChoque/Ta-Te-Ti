// Fondo animado: X y O que aparecen, se desplazan, giran suavemente y desaparecen.
// Los colores y el tipo de letra salen de las variables CSS del tema activo.
(function () {
  'use strict';

  const cv = document.getElementById('bg');
  if (!cv || !cv.getContext) { window.Background = { setActive() {}, refresh() {} }; return; }
  const g = cv.getContext('2d');
  const reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const rand = (a, b) => a + Math.random() * (b - a);
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

  let W = 0, H = 0, dpr = 1, parts = [], raf = null, active = true, last = 0;
  let heraldic = false, colX = '#ff6b6b', colO = '#4dd0e1', alpha = 0.13, glow = false, font = 'sans-serif';

  function refresh() {
    colX = css('--x') || colX;
    colO = css('--o') || colO;
    const a = parseFloat(css('--glyph-alpha'));
    alpha = Number.isNaN(a) ? 0.13 : a;
    glow = css('--glow') === '1';
    font = css('--piece-font') || 'sans-serif';
    heraldic = css('--glyph-mode') === 'heraldic';
  }

  // Medieval: O = escudo, X = arco y flecha (dibujados con trazos, tamaño s)
  function drawHeraldic(ch, s) {
    const k = s * 0.5;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    if (ch === 'O') {
      g.lineWidth = s * 0.08;
      g.beginPath();
      g.moveTo(-k * 0.8, -k * 0.9);
      g.lineTo(k * 0.8, -k * 0.9);
      g.lineTo(k * 0.8, 0);
      g.bezierCurveTo(k * 0.8, k * 0.6, k * 0.3, k * 0.85, 0, k);
      g.bezierCurveTo(-k * 0.3, k * 0.85, -k * 0.8, k * 0.6, -k * 0.8, 0);
      g.closePath();
      g.moveTo(0, -k * 0.9);
      g.lineTo(0, k);
      g.moveTo(-k * 0.8, -k * 0.25);
      g.lineTo(k * 0.8, -k * 0.25);
      g.stroke();
    } else {
      g.lineWidth = s * 0.08;
      g.beginPath();
      g.moveTo(-k * 0.35, -k);
      g.bezierCurveTo(k * 1.1, -k * 0.5, k * 1.1, k * 0.5, -k * 0.35, k);
      g.stroke();

      g.lineWidth = s * 0.03;
      g.beginPath();
      g.moveTo(-k * 0.35, -k);
      g.lineTo(-k * 0.15, 0);
      g.lineTo(-k * 0.35, k);
      g.stroke();

      g.lineWidth = s * 0.06;
      g.beginPath();
      g.moveTo(-k, 0);
      g.lineTo(k * 1.05, 0);
      g.stroke();

      g.beginPath();
      g.moveTo(k * 1.1, 0);
      g.lineTo(k * 0.8, -k * 0.18);
      g.lineTo(k * 0.8, k * 0.18);
      g.closePath();
      g.fill();
    }
  }

  function spawn(randomAge) {
    const ang = rand(0, Math.PI * 2);
    const speed = reduced ? 0 : rand(10, 36);
    const life = rand(7, 15);
    return {
      ch: Math.random() < 0.5 ? 'X' : 'O',
      x: rand(0, W),
      y: rand(0, H),
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      rot: rand(-0.6, 0.6),
      vr: reduced ? 0 : rand(-0.175, 0.175),
      size: rand(28, 98),
      age: randomAge ? rand(0, life) : 0,
      life,
    };
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.max(12, Math.min(34, Math.round((W * H) / 45000)));
    while (parts.length < n) parts.push(spawn(true));
    parts.length = n;
  }

  function frame(ts) {
    raf = null;
    if (!active) return;
    const dt = Math.min(0.1, (ts - (last || ts)) / 1000);
    last = ts;
    g.clearRect(0, 0, W, H);
    g.textAlign = 'center';
    g.textBaseline = 'middle';

    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      p.age += dt;
      if (p.age >= p.life) { parts[i] = spawn(false); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;

      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      g.globalAlpha = Math.min(1, Math.sin(Math.PI * (p.age / p.life)) * alpha * 2.4);
      g.fillStyle = p.ch === 'X' ? colX : colO;
      if (glow) { g.shadowColor = g.fillStyle; g.shadowBlur = 18; }
      if (heraldic) { g.strokeStyle = g.fillStyle; drawHeraldic(p.ch, p.size); }
      else { g.font = `700 ${p.size}px ${font}`; g.fillText(p.ch, 0, 0); }
      g.restore();
    }
    raf = requestAnimationFrame(frame);
  }

  function setActive(on) {
    active = on;
    if (on && !raf) { last = 0; raf = requestAnimationFrame(frame); }
  }

  window.addEventListener('resize', resize);
  refresh();
  resize();
  raf = requestAnimationFrame(frame);
  window.Background = { setActive, refresh, count: () => parts.length };
})();
