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

  let ctx = null, master = null, filt = null, analyser = null, timer = null;
  let nextTime = 0, step = 0, bar = 0;
  let volume = 0.35, muted = false, styleName = 'dark';

  const gainFor = () => (muted ? 0 : volume * volume * 1.6);
  const eighthSec = () => 60 / STYLES[styleName].bpm / 2;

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
    const spb = eighthSec();
    while (nextTime < ctx.currentTime + 0.3) {
      schedule(step, nextTime);
      nextTime += spb;
      step = (step + 1) % 8;
    }
  }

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

  window.Music = {
    start,
    setVolume(v) { volume = Math.min(1, Math.max(0, v)); applyGain(); },
    setMuted(m) { muted = !!m; applyGain(); },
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
      return { state: ctx ? ctx.state : 'none', gain: master ? master.gain.value : null, target: gainFor(), style: styleName, rms };
    },
  };
})();
