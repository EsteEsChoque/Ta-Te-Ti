// Publicidad suave en los bordes: dos laterales (pantallas anchas) o una franja inferior (el resto).
// Sin sonido, sin animaciones llamativas, nunca encima del tablero. Se configura acá abajo.
(function () {
'use strict';

const ADS = {
  enabled: true,
  provider: 'house',          // 'house' = tus propios anuncios (abajo) · 'adsense' = Google AdSense
  adsenseClient: '',          // 'ca-pub-XXXXXXXXXXXXXXXX' (solo si provider = 'adsense')
  slots: { left: '', right: '', bottom: '' },   // ids de bloque de AdSense para cada borde
  rotateMs: 45000,            // cada cuánto cambia el anuncio propio
  // Anuncios propios: { es, en, pt, fr } (texto) y url (opcional; sin url el anuncio no es clicable).
  house: [
    { title: { es: 'Tu marca acá', en: 'Your brand here', pt: 'Sua marca aqui', fr: 'Votre marque ici' },
      text: { es: 'Espacio publicitario disponible', en: 'Ad space available', pt: 'Espaço publicitário disponível', fr: 'Espace publicitaire disponible' }, url: '' },
    { title: { es: 'Anunciá en Tateti', en: 'Advertise on Tateti', pt: 'Anuncie no Tateti', fr: 'Annoncez sur Tateti' },
      text: { es: 'Llegá a miles de jugadores', en: 'Reach thousands of players', pt: 'Alcance milhares de jogadores', fr: 'Touchez des milliers de joueurs' }, url: '' },
  ],
};

const SLOTS = ['left', 'right', 'bottom'];
const lang = () => (window.I18N && I18N.lang) || 'es';
const pick = (o) => (o && (o[lang()] || o.es)) || '';
const label = () => (window.I18N ? I18N.t('ads.label') : 'Publicidad');
let timer = null, idx = 0;

function hidden() { try { return sessionStorage.getItem('tateti.noads') === '1'; } catch { return false; } }

function houseHTML(ad) {
  const inner = `<b>${pick(ad.title)}</b><span>${pick(ad.text)}</span>`;
  return ad.url ? `<a href="${ad.url}" target="_blank" rel="sponsored noopener">${inner}</a>` : `<div class="ad-box">${inner}</div>`;
}

function fill() {
  const list = ADS.house;
  SLOTS.forEach((s, k) => {
    const el = document.querySelector(`#ads [data-slot="${s}"] .ad-body`);
    if (el && list.length) el.innerHTML = houseHTML(list[(idx + k) % list.length]);
  });
  document.querySelectorAll('#ads .ad-label').forEach((e) => { e.textContent = label(); });
}

function adsense() {
  if (!ADS.adsenseClient) return;
  const sc = document.createElement('script');
  sc.async = true; sc.crossOrigin = 'anonymous';
  sc.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + ADS.adsenseClient;
  document.head.appendChild(sc);
  SLOTS.forEach((s) => {
    const el = document.querySelector(`#ads [data-slot="${s}"] .ad-body`);
    if (!el || !ADS.slots[s]) return;
    el.innerHTML = `<ins class="adsbygoogle" style="display:block;width:100%;height:100%" data-ad-client="${ADS.adsenseClient}" data-ad-slot="${ADS.slots[s]}" data-ad-format="auto" data-full-width-responsive="false"></ins>`;
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch { /* sin anuncios */ }
  });
}

function init() {
  const root = document.getElementById('ads');
  if (!root) return;
  if (!ADS.enabled || hidden()) { root.remove(); return; }
  root.innerHTML = SLOTS.map((s) =>
    `<aside class="ad ad-${s}" data-slot="${s}"><span class="ad-label"></span><button class="ad-x" aria-label="✕">✕</button><div class="ad-body"></div></aside>`).join('');
  root.querySelectorAll('.ad-x').forEach((b) => b.addEventListener('click', () => {
    try { sessionStorage.setItem('tateti.noads', '1'); } catch { /* ok */ }
    clearInterval(timer); root.remove(); document.body.classList.remove('has-ads');
  }));
  document.body.classList.add('has-ads');
  if (ADS.provider === 'adsense' && ADS.adsenseClient) { fill(); adsense(); }
  else {
    fill();
    if (ADS.house.length > 1) timer = setInterval(() => {
      idx++; root.classList.add('swap');
      setTimeout(() => { fill(); root.classList.remove('swap'); }, 600);
    }, ADS.rotateMs);
  }
}

window.Ads = { refresh: fill, config: ADS };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
