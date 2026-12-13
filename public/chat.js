// Chat rápido: frases y emojis predefinidos entre los dos jugadores de una partida online.
(function () {
  const PHRASES = ['gl', 'gj', 'wow', 'oops', 'think', 'rush', 'rematch', 'gg'];
  const EMOJIS = ['😀', '😂', '😎', '😮', '😭', '😡', '👍', '👏', '🔥', '🤔', '🙏', '💀'];
  let muted = store.get('chatMuted', false);
  const panel = $('chatPanel'), feed = $('chatFeed');

  function say(text, big, who) {
    const msg = el('div', { class: 'msg' + (big ? ' big' : '') }, who && el('small', { style: { opacity: '.7' } }, who), text);
    feed.appendChild(msg);
    while (feed.children.length > 3) feed.firstChild.remove();
    setTimeout(() => msg.classList.add('out'), 2600);
    setTimeout(() => msg.remove(), 3200);
  }
  const label = id => EMOJIS.includes(id) ? id : t('chat.' + id);

  function build() {
    const btn = id => el('button', { type: 'button', onclick: () => send(id) }, label(id));
    fill(panel,
      el('div', { class: 'phr' }, PHRASES.map(btn)),
      el('div', { class: 'emo' }, EMOJIS.map(btn)),
      el('button', { type: 'button', onclick: () => { muted = !muted; store.set('chatMuted', muted); build(); } }, t(muted ? 'chat.unmute' : 'chat.mute')));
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
