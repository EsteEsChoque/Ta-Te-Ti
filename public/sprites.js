// public/sprites.js
// Carga los PNG recortados desde public/sprites/<side>-<expr>.png
// Estados: 'idle' | 'win' | 'lose' | 'obvious' | 'confused' | 'regret'

(function () {
  'use strict';

  const VALID = ['idle', 'win', 'lose', 'obvious', 'confused', 'regret'];

  function getSprite(theme, who, expr = 'idle') {
    const side = who === 'rival' ? 'rival' : 'self';
    const face = VALID.includes(expr) ? expr : 'idle';
    const src = `sprites/${side}-${face}.png`;
    return `<img src="${src}" alt="${side} ${face}" loading="eager" draggable="false" onerror="this.style.visibility='hidden'">`;
  }

  window.Sprites = { getSprite };
})();