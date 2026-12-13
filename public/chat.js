// Chat rápido: frases y emojis predefinidos entre los dos jugadores de una partida online.
(function () {
  const PHRASES = ['gl', 'gj', 'wow', 'oops', 'think', 'rush', 'rematch', 'gg'];
  const EMOJIS = ['😀', '😂', '😎', '😮', '😭', '😡', '👍', '👏', '🔥', '🤔', '🙏', '💀'];
  let muted = store.get('chatMuted', false);
  const panel = $('chatPanel'), feed = $('chatFeed');

  function say(text, big, who) {
    const el = document.createElement('div');
    el.className = 'msg' + (big ? ' big' : '');
    if (who) { const w = document.createElement('small'); w.textContent = who; w.style.opacity = '.7'; el.appendChild(w); }
    el.appendChild(document.createTextNode(text));
    feed.appendChild(el);
    while (feed.children.length > 3) feed.firstChild.remove();
    setTimeout(() => el.classList.add('out'), 2600);
    setTimeout(() => el.remove(), 3200);
  }
  const label = id => EMOJIS.includes(id) ? id : t('chat.' + id);

  function build() {
    panel.innerHTML = '';
    const ph = document.createElement('div'); ph.className = 'phr';
    PHRASES.forEach(id => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label(id); b.onclick = () => send(id); ph.appendChild(b); });
    const em = document.createElement('div'); em.className = 'emo';
    EMOJIS.forEach(id => { const b = document.createElement('button'); b.type = 'button'; b.textContent = id; b.onclick = () => send(id); em.appendChild(b); });
    const mu = document.createElement('button'); mu.type = 'button'; mu.textContent = t(muted ? 'chat.unmute' : 'chat.mute');
    mu.onclick = () => { muted = !muted; store.set('chatMuted', muted); build(); };
    panel.append(ph, em, mu);
  }
  function send(id) {
    sendMsg({ type: 'chat', id });
    say(label(id), EMOJIS.includes(id), '');
    panel.classList.add('hidden');
  }
  $('chatBtn').onclick = e => { e.stopPropagation(); if (panel.classList.contains('hidden')) { build(); panel.classList.remove('hidden'); } else panel.classList.add('hidden'); };
  document.addEventListener('click', e => { if (!panel.contains(e.target)) panel.classList.add('hidden'); });

  window.Chat = {
    receive(m) {
      if (muted || !(PHRASES.includes(m.id) || EMOJIS.includes(m.id))) return;
      const rv = typeof last !== 'undefined' && last ? last.rival : null;
      say(label(m.id), EMOJIS.includes(m.id), (rv ? rv.name : t('char.rival')) + ': ');
      if (window.Sfx) Sfx.play('chat');
    },
    // El botón solo aparece en partidas online con rival conectado.
    toggle(show) { $('chatBtn').classList.toggle('hidden', !show); if (!show) panel.classList.add('hidden'); },
  };
})();
