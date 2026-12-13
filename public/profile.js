// Perfil de jugador (nombre, ícono, marco, decoración, estandarte), tienda con monedas, ranking e historial.
// El servidor guarda y valida todo; aquí solo la interfaz.
(function () {
  const COLORS = ['#4dd0e1', '#ff6b6b', '#ffd166', '#43d17a', '#b388ff', '#ff8fab', '#ff9f43', '#8d99ae'];
  const TABS = ['emoji', 'frame', 'deco', 'banner'];
  let ident = store.get('id', null);          // { pid, key }: identifica a este navegador ante el servidor
  let me = store.get('profile', null);        // copia local del perfil (para mostrarlo sin conexión)
  let draft = null;                           // { avatar: {e, c}, equip: {frame, deco, banner} } que se está editando
  let tab = 'emoji';
  let rankMsg = null, profFull = null;

  const ownedList = () => (profFull ? profFull.owned : []);
  const langIdx = () => I18N.LANGS.findIndex(([c]) => c === I18N.lang);
  const itemName = it => (it.n ? it.n[langIdx()] : it.id);
  const usable = (type, id) => Catalog.usable(type, id, ownedList());
  const hex = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join('');

  // ---- Piezas visuales (se usan también en el ranking y dentro de la partida) ----
  // Círculo con el ícono sobre un color, con el marco equipado.
  function avatarEl(av, cls, frame) {
    const e = el('span', { class: ['avatar', cls, frame && 'fr-' + frame].filter(Boolean).join(' ') }, (av && av.e) || '🙂');
    e.style.setProperty('--c', (av && /^#[0-9a-fA-F]{6}$/.test(av.c)) ? av.c : '#4dd0e1');
    return e;
  }
  // Nombre con su decoración (símbolos y/o estilo de texto).
  function nameEl(name, deco) {
    const d = Catalog.find('deco', deco);
    return el('span', { class: 'pname' }, d && d.pre, el('span', { class: d ? 'dc-' + d.id : '' }, name), d && d.post);
  }
  // Ficha completa de un jugador: ícono + marco + nombre decorado, sobre su estandarte.
  function tagEl(p, cls) {
    const eq = p.equip || {}, b = Catalog.find('banner', eq.banner);
    return el('span', { class: ['tag', cls, b && 'bn-' + b.id].filter(Boolean).join(' ') },
      avatarEl(p.avatar, 'sm', eq.frame), nameEl(p.name, eq.deco), b && el('span', { class: 'emb' }, b.emblem));
  }

  const meCache = p => (p ? { name: p.name, avatar: p.avatar, equip: p.equip || {}, coins: p.coins } : null);

  function renderChip() {
    fill($('profChip'), me ? [tagEl(me), el('small', { class: 'coins' }, '🪙 ' + (me.coins || 0))] : '👤 ' + t('prof.create'));
  }

  function hello() { if (ident) sendMsg({ type: 'hello', pid: ident.pid, key: ident.key }); }

  function setMe(p, rank) {
    profFull = p; me = meCache(p);
    store.set('profile', me);
    renderChip();
    if (currentScreen === 'profileScr') { renderProfile(rank); drawShop(); }
  }

  function handle(m) {
    if (m.type === 'profile') {
      setMe(m.profile, m.rank);
      if (m.saved) showError(t('prof.saved'));
      if (m.bought) showError(t('shop.bought'));
    } else if (m.type === 'leaderboard') { rankMsg = m; renderRank(); }
  }

  // ---- Editor y tienda ----
  const draftItem = type => (type === 'emoji' ? draft.avatar.e : draft.equip[type]);
  function pickItem(type, id) {
    if (type === 'emoji') draft.avatar = { ...draft.avatar, e: id };
    else draft.equip = { ...draft.equip, [type]: id };
    drawShop();
  }

  // Vista previa de cada ítem dentro de la cuadrícula.
  function sample(type, it) {
    if (type === 'emoji') return it.id;
    if (type === 'frame') return avatarEl(draft.avatar, 'sm', it.id);
    if (type === 'deco') return nameEl('Abc', it.id);
    return el('span', { class: 'tag bn-' + it.id }, 'Abc', el('span', { class: 'emb' }, it.emblem));
  }

  function drawShop() {
    if (!draft) return;
    const name = $('profName').value.replace(/\s+/g, ' ').trim() || '…';
    fill($('profPreview'), tagEl({ name, avatar: draft.avatar, equip: draft.equip }, 'lgtag'));
    $('profCoins').textContent = profFull ? t('prof.coins', { n: profFull.coins }) : t('shop.needProfile');
    fill($('shopTabs'), TABS.map(k => el('button', { type: 'button', class: k === tab ? 'on' : '', onclick: () => { tab = k; drawShop(); } }, t('shop.tab.' + k))));
    const items = [...(tab === 'emoji' ? [] : [{ id: null, price: 0 }]), ...Catalog.TYPES[tab]];
    fill($('shopGrid'), items.map(it => {
      const free = usable(tab, it.id);
      return el('button', {
        type: 'button', class: 'shopitem' + (free ? '' : ' locked'), title: it.id === null ? t('shop.none') : itemName(it),
        'aria-pressed': String(draftItem(tab) === it.id || (it.id === null && draftItem(tab) == null)),
        onclick: () => pickItem(tab, it.id),
      }, it.id === null ? el('small', null, t('shop.none')) : sample(tab, it), !free && el('small', { class: 'price' }, '🔒 ' + it.price));
    }));
    $('swatches').classList.toggle('hidden', tab !== 'emoji');
    fill($('swatches'), COLORS.map(c => el('button', { type: 'button', 'aria-label': c, 'aria-pressed': String(c === draft.avatar.c), style: { '--c': c }, onclick: () => { draft.avatar = { ...draft.avatar, c }; drawShop(); } })));
    // Compra del ítem seleccionado si todavía no es tuyo.
    const id = draftItem(tab), it = Catalog.find(tab, id), buy = $('buyRow');
    if (!it || usable(tab, id)) return buy.classList.add('hidden');
    buy.classList.remove('hidden');
    const missing = profFull ? it.price - profFull.coins : 0;
    fill(buy, el('button', {
      class: 'primary', disabled: !profFull || missing > 0,
      onclick: () => sendMsg({ type: 'buy', itemType: tab, id }),
    }, !profFull ? t('shop.needProfile') : missing > 0 ? t('shop.missing', { n: missing }) : t('shop.buy', { n: it.price })), el('span', null, itemName(it)));
  }

  function renderProfile() {
    $('profGuest').classList.toggle('hidden', !!me);
    $('profStats').classList.toggle('hidden', !profFull);
    if (!profFull) return;
    $('profRating').textContent = t('prof.rating', { n: profFull.rating });
    $('profWL').textContent = t('prof.stats', { w: profFull.w, l: profFull.l, d: profFull.d });
    fill($('profHist'), profFull.history.length ? profFull.history.map(h => el('li', null,
      el('b', { class: h.res }, h.res === 'W' ? '✔' : h.res === 'L' ? '✘' : '＝'),
      el('span', { class: 'grow' }, `${h.opp} · ${modeName(h.mode)} ${typeof h.size === 'number' ? h.size + '×' + h.size : t('mode.super')}${h.ab ? ' · ' + t('prof.ab') : ''}`),
      el('span', null, signed(h.delta))))
      : el('li', null, t('prof.noHistory')));
  }

  function openProfile() {
    draft = me ? { avatar: { ...me.avatar }, equip: { ...me.equip } } : { avatar: { e: Catalog.TYPES.emoji[0].id, c: COLORS[0] }, equip: {} };
    $('profName').value = me ? me.name : '';
    tab = 'emoji';
    show('profileScr');
    renderProfile(); drawShop();
    withSocket(hello);
  }

  function save() {
    const name = $('profName').value.replace(/\s+/g, ' ').trim();
    if ([...name].length < 2) return showError(t('err.NAME_INVALID'));
    if (!ident) { ident = { pid: hex(16), key: hex(24) }; store.set('id', ident); }
    withSocket(() => sendMsg({ type: 'saveProfile', pid: ident.pid, key: ident.key, name, avatar: draft.avatar, equip: draft.equip }));
  }

  // ---- Ranking ----
  function renderRank() {
    const top = rankMsg ? rankMsg.top : null;
    fill($('rankList'), top && top.length ? top.map((p, i) => el('li', { class: me && p.name === me.name ? 'me' : '' },
      el('span', { class: 'pos' }, i + 1), el('span', { class: 'grow' }, tagEl(p)),
      el('small', null, `${p.w}-${p.l}-${p.d}`), el('b', null, p.rating)))
      : el('li', null, rankMsg ? t('rank.empty') : '…'));
  }
  function openRank() {
    rankMsg = null; renderRank(); show('rankScr');
    withSocket(() => { hello(); sendMsg({ type: 'leaderboard' }); });
  }

  // ---- Nombres dentro de la partida online ----
  function setCastName(id, prof, fallbackKey) {
    const box = $(id).querySelector('.cast-name');
    if (!box) return;
    if (prof) { box.removeAttribute('data-i18n'); fill(box, tagEl(prof)); }
    else { box.dataset.i18n = fallbackKey; box.textContent = t(fallbackKey); }
  }
  function names(state) {
    setCastName('castSelf', state && state.me, 'char.you');
    setCastName('castRival', state && state.rival, 'char.rival');
  }

  $('profChip').onclick = openProfile;
  $('goRank').onclick = openRank;
  $('profName').oninput = () => draft && drawShop();
  $('profSave').onclick = save;
  renderChip();
  window.Profile = { hello, handle, names };
})();
