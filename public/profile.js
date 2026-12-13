// Perfil de jugador (nombre + imagen), ranking e historial. El servidor guarda todo; aquí solo la interfaz.
(function () {
  const EMOJIS = ['🦊', '🐱', '🐶', '🐼', '🐸', '🦁', '🐯', '🐵', '🦄', '🐙', '🐢', '🦉', '🐧', '🐻', '🐰', '🦖',
                  '👾', '🤖', '👻', '💀', '🔥', '⭐', '🌵', '🍕', '⚡', '🎲', '🎯', '👑', '🚀', '🌙', '🍀', '🎸'];
  const COLORS = ['#4dd0e1', '#ff6b6b', '#ffd166', '#43d17a', '#b388ff', '#ff8fab', '#ff9f43', '#8d99ae'];
  let ident = store.get('id', null);          // { pid, key }: identifica a este navegador ante el servidor
  let me = store.get('profile', null);        // copia local del perfil (para mostrarlo sin conexión)
  let draft = null;                           // avatar que se está editando
  let rankMsg = null, profFull = null;

  const hex = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join('');

  // Círculo con la imagen subida o el emoji sobre un color.
  function avatarEl(av, cls) {
    const el = document.createElement('span');
    el.className = 'avatar' + (cls ? ' ' + cls : '');
    el.style.setProperty('--c', (av && /^#[0-9a-fA-F]{6}$/.test(av.c)) ? av.c : '#4dd0e1');
    if (av && av.img && /^data:image\//.test(av.img)) { const i = document.createElement('img'); i.src = av.img; i.alt = ''; el.appendChild(i); }
    else el.textContent = (av && av.e) || '🙂';
    return el;
  }

  function renderChip() {
    const chip = $('profChip');
    chip.innerHTML = '';
    if (me) { chip.appendChild(avatarEl(me.avatar, 'sm')); chip.appendChild(document.createTextNode(me.name)); }
    else chip.textContent = '👤 ' + t('prof.create');
  }

  function hello() { if (ident) sendMsg({ type: 'hello', pid: ident.pid, key: ident.key }); }

  function setMe(p, rank) {
    profFull = p; me = p ? { name: p.name, avatar: p.avatar } : null;
    store.set('profile', me);
    renderChip();
    if (currentScreen === 'profileScr') renderProfile(rank);
  }

  function handle(m) {
    if (m.type === 'profile') {
      if (!m.profile && ident && !m.saved) { /* id desconocido en este servidor: se conserva para poder crear el perfil */ }
      setMe(m.profile, m.rank);
      if (m.saved) showError(t('prof.saved'));
    } else if (m.type === 'leaderboard') { rankMsg = m; renderRank(); }
  }

  // ---- Editor ----
  function drawPreview() {
    const box = $('profPreview');
    box.innerHTML = '';
    box.appendChild(avatarEl(draft, 'lg'));
    $('emojiGrid').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(!draft.img && b.textContent === draft.e)));
    $('swatches').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.c === draft.c)));
  }
  function buildPickers() {
    const eg = $('emojiGrid'), sw = $('swatches');
    eg.innerHTML = ''; sw.innerHTML = '';
    EMOJIS.forEach(e => { const b = document.createElement('button'); b.type = 'button'; b.textContent = e; b.onclick = () => { draft = { e, c: draft.c }; drawPreview(); }; eg.appendChild(b); });
    COLORS.forEach(c => { const b = document.createElement('button'); b.type = 'button'; b.dataset.c = c; b.style.setProperty('--c', c); b.setAttribute('aria-label', c); b.onclick = () => { draft = { ...draft, c }; drawPreview(); }; sw.appendChild(b); });
  }

  function renderProfile() {
    $('profGuest').classList.toggle('hidden', !!me);
    const st = $('profStats');
    st.classList.toggle('hidden', !profFull);
    if (!profFull) return;
    $('profRating').textContent = t('prof.rating', { n: profFull.rating });
    $('profWL').textContent = t('prof.stats', { w: profFull.w, l: profFull.l, d: profFull.d });
    const ul = $('profHist');
    ul.innerHTML = '';
    if (!profFull.history.length) { const li = document.createElement('li'); li.textContent = t('prof.noHistory'); ul.appendChild(li); return; }
    for (const h of profFull.history) {
      const li = document.createElement('li');
      const r = document.createElement('b'); r.className = h.res; r.textContent = h.res === 'W' ? '✔' : h.res === 'L' ? '✘' : '＝';
      const g = document.createElement('span'); g.className = 'grow';
      g.textContent = `${h.opp} · ${modeName(h.mode)} ${typeof h.size === 'number' ? h.size + '×' + h.size : t('mode.super')}${h.ab ? ' · ' + t('prof.ab') : ''}`;
      const d = document.createElement('span'); d.textContent = (h.delta > 0 ? '+' : '') + h.delta;
      li.append(r, g, d); ul.appendChild(li);
    }
  }

  function openProfile() {
    draft = me ? { ...me.avatar } : { e: EMOJIS[0], c: COLORS[0] };
    $('profName').value = me ? me.name : '';
    buildPickers(); drawPreview();
    show('profileScr');
    renderProfile();
    withSocket(hello);
  }

  // Reduce la foto a 64×64 (recortada al centro) para que ocupe pocos KB.
  function loadPhoto(file) {
    if (!file) return;
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const cv = document.createElement('canvas'); cv.width = cv.height = 64;
      const side = Math.min(img.width, img.height);
      cv.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 64, 64);
      let q = 0.8, data = cv.toDataURL('image/jpeg', q);
      while (data.length > 13000 && q > 0.3) { q -= 0.1; data = cv.toDataURL('image/jpeg', q); }
      draft = { img: data, c: draft.c };
      drawPreview();
    };
    img.onerror = () => { URL.revokeObjectURL(url); showError(t('err.AVATAR_INVALID')); };
    img.src = url;
  }

  function save() {
    const name = $('profName').value.replace(/\s+/g, ' ').trim();
    if ([...name].length < 2) return showError(t('err.NAME_INVALID'));
    if (!ident) { ident = { pid: hex(16), key: hex(24) }; store.set('id', ident); }
    withSocket(() => sendMsg({ type: 'saveProfile', pid: ident.pid, key: ident.key, name, avatar: draft }));
  }

  // ---- Ranking ----
  function renderRank() {
    const ol = $('rankList');
    ol.innerHTML = '';
    if (!rankMsg || !rankMsg.top.length) { const li = document.createElement('li'); li.textContent = rankMsg ? t('rank.empty') : '…'; ol.appendChild(li); return; }
    rankMsg.top.forEach((p, i) => {
      const li = document.createElement('li');
      if (me && p.name === me.name) li.className = 'me';
      const pos = document.createElement('span'); pos.className = 'pos'; pos.textContent = i + 1;
      const nm = document.createElement('span'); nm.className = 'grow'; nm.textContent = p.name;
      const st = document.createElement('small'); st.textContent = `${p.w}-${p.l}-${p.d}`;
      const r = document.createElement('b'); r.textContent = p.rating;
      li.append(pos, avatarEl(p.avatar, 'sm'), nm, st, r); ol.appendChild(li);
    });
  }
  function openRank() {
    rankMsg = null; renderRank(); show('rankScr');
    withSocket(() => { hello(); sendMsg({ type: 'leaderboard' }); });
  }

  // ---- Nombres e imágenes dentro de la partida online ----
  function setCastName(id, prof, fallbackKey) {
    const el = $(id).querySelector('.cast-name');
    if (!el) return;
    el.innerHTML = '';
    if (prof) { el.removeAttribute('data-i18n'); el.appendChild(avatarEl(prof.avatar, 'sm')); el.appendChild(document.createTextNode(prof.name)); }
    else { el.dataset.i18n = fallbackKey; el.textContent = t(fallbackKey); }
  }
  function names(state) {
    setCastName('castSelf', state && state.me, 'char.you');
    setCastName('castRival', state && state.rival, 'char.rival');
  }

  $('profChip').onclick = openProfile;
  $('goRank').onclick = openRank;
  $('profUpload').onclick = () => $('profFile').click();
  $('profFile').onchange = e => { loadPhoto(e.target.files[0]); e.target.value = ''; };
  $('profSave').onclick = save;
  renderChip();
  window.Profile = { hello, handle, names };
})();
