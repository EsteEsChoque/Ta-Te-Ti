// Catálogo de cosméticos del perfil (lo usan el servidor y el navegador).
// Cada ítem: id, precio en monedas (0 = gratis) y, según el tipo, cómo se dibuja. Nombres: [es, en, pt, fr].
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Catalog = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const FREE_EMOJIS = ['🦊', '🐱', '🐶', '🐼', '🐸', '🦁', '🐯', '🐵', '🦄', '🐙', '🐢', '🦉', '🐧', '🐻', '🐰', '🦖'];
  // Íconos bloqueados: se compran con monedas (precio según rareza).
  const PREMIUM_EMOJIS = [
    ['👾', 60], ['🤖', 60], ['👻', 60], ['💀', 80], ['🔥', 80], ['⭐', 80], ['🌵', 60], ['🍕', 60],
    ['⚡', 100], ['🎲', 100], ['🎯', 100], ['🚀', 120], ['🌙', 120], ['🍀', 120], ['🎸', 120], ['🎃', 120],
    ['🐺', 160], ['🦅', 160], ['🦈', 160], ['🦋', 160], ['👽', 200], ['🧙', 200], ['🥷', 240], ['🧛', 240],
    ['👑', 300], ['🐉', 360], ['🤴', 360], ['🏆', 400], ['💎', 500], ['🌈', 500], ['☄️', 600], ['🪐', 600],
  ];

  // Marcos: se dibujan como borde del avatar (clase CSS `fr-<id>`).
  const FRAMES = [
    ['bronze', 80, ['Bronce', 'Bronze', 'Bronze', 'Bronze']],
    ['silver', 140, ['Plata', 'Silver', 'Prata', 'Argent']],
    ['gold', 260, ['Oro', 'Gold', 'Ouro', 'Or']],
    ['pixel', 180, ['Píxeles', 'Pixels', 'Pixels', 'Pixels']],
    ['neon', 300, ['Neón', 'Neon', 'Neon', 'Néon']],
    ['ice', 320, ['Hielo', 'Ice', 'Gelo', 'Glace']],
    ['fire', 420, ['Fuego', 'Fire', 'Fogo', 'Feu']],
    ['rainbow', 520, ['Arcoíris', 'Rainbow', 'Arco-íris', 'Arc-en-ciel']],
    ['royal', 700, ['Real', 'Royal', 'Real', 'Royal']],
  ].map(([id, price, n]) => ({ id, price, n }));

  // Decoraciones del nombre: símbolos antes/después y/o estilo del texto (clase CSS `dc-<id>`).
  const DECOS = [
    ['stars', 90, '✦ ', ' ✦', ['Estrellas', 'Stars', 'Estrelas', 'Étoiles']],
    ['sparkle', 120, '✨ ', ' ✨', ['Destellos', 'Sparkles', 'Brilhos', 'Étincelles']],
    ['swords', 160, '⚔️ ', ' ⚔️', ['Espadas', 'Swords', 'Espadas', 'Épées']],
    ['flames', 200, '🔥 ', ' 🔥', ['Llamas', 'Flames', 'Chamas', 'Flammes']],
    ['crown', 260, '👑 ', '', ['Corona', 'Crown', 'Coroa', 'Couronne']],
    ['gold', 220, '', '', ['Texto dorado', 'Golden text', 'Texto dourado', 'Texte doré']],
    ['neon', 280, '', '', ['Texto neón', 'Neon text', 'Texto neon', 'Texte néon']],
    ['rainbow', 380, '', '', ['Texto arcoíris', 'Rainbow text', 'Texto arco-íris', 'Texte arc-en-ciel']],
  ].map(([id, price, pre, post, n]) => ({ id, price, pre, post, n }));

  // Estandartes: cinta de color detrás del nombre, con un emblema al final (clase CSS `bn-<id>`).
  const BANNERS = [
    ['sunset', 200, '🌅', ['Atardecer', 'Sunset', 'Pôr do sol', 'Crépuscule']],
    ['ocean', 200, '🌊', ['Océano', 'Ocean', 'Oceano', 'Océan']],
    ['forest', 240, '🌲', ['Bosque', 'Forest', 'Floresta', 'Forêt']],
    ['checker', 300, '✖️', ['Tablero', 'Checkerboard', 'Tabuleiro', 'Damier']],
    ['pirate', 380, '☠️', ['Pirata', 'Pirate', 'Pirata', 'Pirate']],
    ['royal', 480, '⚜️', ['Realeza', 'Royalty', 'Realeza', 'Royauté']],
    ['dragon', 560, '🐉', ['Dragón', 'Dragon', 'Dragão', 'Dragon']],
    ['galaxy', 700, '🌌', ['Galaxia', 'Galaxy', 'Galáxia', 'Galaxie']],
  ].map(([id, price, emblem, n]) => ({ id, price, emblem, n }));

  const TYPES = {
    emoji: [...FREE_EMOJIS.map((id) => ({ id, price: 0 })), ...PREMIUM_EMOJIS.map(([id, price]) => ({ id, price }))],
    frame: FRAMES, deco: DECOS, banner: BANNERS,
  };
  const find = (type, id) => (TYPES[type] || []).find((it) => it.id === id) || null;
  // Id único de inventario: 'emoji:🐉', 'frame:gold'...
  const key = (type, id) => type + ':' + id;
  // ¿Puede usarlo quien tiene este inventario? (los gratis y el "sin ítem" siempre)
  const usable = (type, id, owned) => id == null || (!!find(type, id) && (find(type, id).price === 0 || owned.includes(key(type, id))));

  const REWARD = { win: 20, draw: 8, loss: 5, opponentLeft: 15 };   // monedas por partida online con perfil
  return { TYPES, find, key, usable, REWARD, START_COINS: 50 };
});
