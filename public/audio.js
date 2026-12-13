// Música generativa con Web Audio: no usa archivos, así que no hay nada que descargar.
// Cada estilo visual tiene su propio carácter. Los navegadores solo dejan sonar audio después
// de un clic o toque, por eso start() se llama con el primer gesto de la persona.
(function () {
  'use strict';

  // bassHit: qué corcheas del compás (0..7) disparan el bajo · noteDurMult: multiplicador de duración de nota
  const STYLES = {
    dark:     { wave: 'triangle', bass: 'sine',     bpm: 76,  root: 110,    scale: [0, 2, 4, 7, 9],        prog: [0, -3, -5, -2], cutoff: 1500, level: 0.55, dens: 0.75, bassHit: [0],    noteDurMult: 1.6 },
    neon:     { wave: 'sawtooth', bass: 'square',   bpm: 112, root: 110,    scale: [0, 3, 5, 7, 10],       prog: [0, -4, -2, -7], cutoff: 2600, level: 0.30, dens: 0.90, bassHit: [0, 4], noteDurMult: 1.6 },
    paper:    { wave: 'sine',     bass: 'triangle', bpm: 92,  root: 196,    scale: [0, 2, 4, 7, 9],        prog: [0, 5, -3, 2],   cutoff: 2200, level: 0.65, dens: 0.60, bassHit: [0],    noteDurMult: 2.2 },
    roman:    { wave: 'triangle', bass: 'sine',     bpm: 88,  root: 146.83, scale: [0, 2, 3, 5, 7, 9, 10], prog: [0, -2, 3, -2],  cutoff: 2000, level: 0.62, dens: 0.70, bassHit: [0],    noteDurMult: 1.6 },
    medieval: { wave: 'sawtooth', bass: 'triangle', bpm: 66,  root: 130.81, scale: [0, 2, 3, 7, 9],        prog: [0, 0, -2, -5],  cutoff: 1100, level: 0.42, dens: 0.60, bassHit: [0],    noteDurMult: 1.6 },
  };
  const PATTERN = [0, 2, 3, 2, 4, 3, 2, 1]; // índices dentro de la escala, un compás = 8 corcheas

  let ctx = null, master = null, filt = null, analyser = null, timer = null, sfxGain = null, noiseBuf = null;
  let nextTime = 0, step = 0, bar = 0;
  let volume = 0.35, muted = false, styleName = 'dark', sfxVol = 0.7;

  const sfxLevel = () => sfxVol * sfxVol * 1.4;
  const gainFor = () => (muted ? 0 : volume * volume * 1.6);
  // Ritmo según el tiempo por turno: sin límite = tempo normal; cuanto menos tiempo, más BPM se suman (1 s = el más rápido).
  const PACE_BPM = { 5: 10, 4: 20, 3: 32, 2: 46, 1: 62 };
  let pace = 0, curBpm = null;
  const targetBpm = () => STYLES[styleName].bpm + (PACE_BPM[pace] || 0);
  const eighthSec = () => 60 / (curBpm == null ? targetBpm() : curBpm) / 2;

  function applyGain() {
    if (master && ctx) master.gain.setTargetAtTime(gainFor(), ctx.currentTime, 0.05);
  }

  function resumeCtx() {
    if (!ctx) return;
    if (ctx.state === 'suspended') return ctx.resume().then(() => { nextTime = Math.max(nextTime, ctx.currentTime + 0.05); });
    nextTime = Math.max(nextTime, ctx.currentTime + 0.05);
  }

  function note(freq, when, dur, wave, peak) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = wave;
    o.frequency.setValueAtTime(freq, when);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(peak, when + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(g);
    g.connect(filt);
    o.start(when);
    o.stop(when + dur + 0.05);
  }

  function schedule(s, when) {
    const st = STYLES[styleName];
    const spb = eighthSec();
    const shift = st.prog[bar % st.prog.length];
    const hz = (semi) => st.root * Math.pow(2, (semi + shift) / 12);

    if (st.bassHit.includes(s % 8)) {
      const isMainBeat = s % 8 === 0;
      note(hz(-12), when, spb * (isMainBeat ? 7.5 : 1.5), st.bass, (isMainBeat ? 0.32 : 0.2) * st.level);
    }
    if (Math.random() < st.dens) {
      const idx = PATTERN[s % 8] + (Math.random() < 0.18 ? 1 : 0);
      const oct = Math.floor(idx / st.scale.length);
      const semi = st.scale[idx % st.scale.length] + 12 * (oct + 1);
      note(hz(semi), when, spb * st.noteDurMult, st.wave, 0.22 * st.level);
    }
    if (s % 8 === 7) bar++;
  }

  function tick() {
    if (!ctx || ctx.state !== 'running') return;
    curBpm = (curBpm == null ? targetBpm() : curBpm) + (targetBpm() - (curBpm == null ? targetBpm() : curBpm)) * 0.08;   // cambia de a poco, sin saltos
    const spb = eighthSec();
    while (nextTime < ctx.currentTime + 1.2) {   // margen amplio: si la página se ocupa un momento, la música sigue
      schedule(step, nextTime);
      nextTime += spb;
      step = (step + 1) % 8;
    }
  }


  // ---------- Efectos de sonido (sintetizados, sin archivos) ----------
  function tone(f, t0, dur, type, peak, f2) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(sfxGain);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function noise(t0, dur, type, f1, peak, f2) {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; fl.type = type;
    fl.frequency.setValueAtTime(f1, t0);
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(fl); fl.connect(g); g.connect(sfxGain);
    src.start(t0, Math.random() * 0.5); src.stop(t0 + dur + 0.05);
  }
  const arp = (notes, t, gap, type, peak) => notes.forEach((f, i) => tone(f, t + i * gap, 0.22, type, peak));
  const SFX = {
    placeX: (t) => tone(620, t, 0.09, 'triangle', 0.5, 420),
    placeO: (t) => tone(440, t, 0.11, 'sine', 0.55, 300),
    block: (t) => { tone(140, t, 0.18, 'square', 0.3, 50); noise(t, 0.12, 'lowpass', 400, 0.4); },
    explosion: (t) => { noise(t, 0.6, 'lowpass', 1800, 0.9, 120); tone(90, t, 0.4, 'sawtooth', 0.5, 35); },
    ignite: (t) => { for (let i = 0; i < 8; i++) noise(t + i * 0.06, 0.05, 'highpass', 3000, 0.12 + Math.random() * 0.25); },
    burned: (t) => { noise(t, 0.35, 'lowpass', 900, 0.5, 200); tone(200, t, 0.25, 'triangle', 0.3, 90); },
    quake: (t) => { tone(55, t, 0.7, 'sawtooth', 0.6, 38); noise(t, 0.7, 'lowpass', 200, 0.8); },
    win: (t) => arp([523, 659, 784, 1047], t, 0.11, 'triangle', 0.5),
    lose: (t) => arp([392, 330, 262], t, 0.16, 'sine', 0.45),
    draw: (t) => arp([392, 349], t, 0.15, 'sine', 0.4),
    chat: (t) => { tone(880, t, 0.08, 'sine', 0.3, 1320); },
    tick: (t) => tone(660, t, 0.14, 'sine', 0.45),
    go: (t) => arp([784, 988, 1319], t, 0.07, 'triangle', 0.5),
  };

  function start() {
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = gainFor();
        filt = ctx.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.value = STYLES[styleName].cutoff;
        filt.Q.value = 0.7;
        analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.ratio.value = 6;
        comp.attack.value = 0.005;
        comp.release.value = 0.2;
        sfxGain = ctx.createGain();
        sfxGain.gain.value = sfxLevel();
        sfxGain.connect(comp);
        filt.connect(master);
        master.connect(comp);
        comp.connect(analyser);
        analyser.connect(ctx.destination);
        nextTime = ctx.currentTime + 0.1;
      }
      resumeCtx();
      if (!timer) timer = setInterval(tick, 90);
      return true;
    } catch {
      return false;
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend();
    else resumeCtx();
  });

  window.Sfx = {
    play(name, delay = 0) {
      if (!SFX[name] || sfxVol <= 0) return;
      if (!ctx) start();
      if (!ctx || !sfxGain) return;
      if (ctx.state === 'suspended') ctx.resume();
      try { SFX[name](ctx.currentTime + 0.01 + delay); } catch { /* sin audio */ }
    },
    setVolume(v) { sfxVol = Math.min(1, Math.max(0, v)); if (sfxGain) sfxGain.gain.setTargetAtTime(sfxLevel(), ctx.currentTime, 0.03); },
  };

  window.Music = {
    start,
    setVolume(v) { volume = Math.min(1, Math.max(0, v)); applyGain(); },
    setMuted(m) { muted = !!m; applyGain(); },
    setPace(limitSeconds) { pace = Number(limitSeconds) || 0; },
    setStyle(name) {
      if (!STYLES[name]) return;
      styleName = name;
      bar = 0;
      if (filt && ctx) filt.frequency.setTargetAtTime(STYLES[name].cutoff, ctx.currentTime, 0.1);
    },
    info() {
      let rms = 0;
      if (analyser) {
        const buf = new Float32Array(analyser.fftSize);
        analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        rms = Math.sqrt(sum / buf.length);
      }
      return { state: ctx ? ctx.state : 'none', gain: master ? master.gain.value : null, target: gainFor(), style: styleName, rms, bpm: curBpm };
    },
  };
})();
