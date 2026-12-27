/* Panda Go — synthesized audio (Web Audio API, fully offline).
   Every sound is generated in code: no downloads, works inside the iOS app and Safari. */
(function () {
  'use strict';
  const A = {
    ctx: null, master: null, sfxBus: null, musicBus: null, comp: null,
    sfxOn: true, musicOn: true, sfxVolume: 0.9, musicVolume: 0.35,
    /** Time (performance.now ms) until which our own sounds are playing — the voice
        detector uses this to avoid reacting to the game's own sound effects. */
    busyUntil: 0,
    _noise: null, _music: null,
  };

  A.init = function () {
    if (A.ctx) { A.kick('gesture'); return; }
    build();
    startWatchdog();
  };

  function build() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    // Safari 17+: play game sounds even when the iPhone silent switch is on (web build only;
    // the native app configures AVAudioSession itself).
    if (navigator.audioSession && !window.PANDA_NATIVE_APP) { try { navigator.audioSession.type = 'playback'; } catch (e) { } }
    try { A.ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { A.ctx = new AC(); }
    const c = A.ctx;
    A.comp = c.createDynamicsCompressor();
    A.comp.threshold.value = -14; A.comp.knee.value = 10; A.comp.ratio.value = 6;
    A.comp.attack.value = 0.004; A.comp.release.value = 0.2;
    A.master = c.createGain(); A.master.gain.value = 1;
    A.sfxBus = c.createGain(); A.sfxBus.gain.value = A.sfxVolume;
    A.musicBus = c.createGain(); A.musicBus.gain.value = A.musicVolume;
    A.sfxBus.connect(A.comp); A.musicBus.connect(A.comp); A.comp.connect(A.master); A.master.connect(c.destination);
    const len = Math.floor(c.sampleRate * 1.0);
    A._noise = c.createBuffer(1, len, c.sampleRate);
    const d = A._noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // iOS: play a silent blip inside the user gesture to unlock output
    const o = c.createOscillator(), g = c.createGain(); g.gain.value = 0.0001;
    o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + 0.02);
    if (c.state !== 'running') c.resume().catch(() => {});
  }

  /* v54: iOS "interrupts" the page's audio (notification sound, call, Siri, Control Center, lock, app switch,
     a change of the audio session…). Before, only the 'suspended' state was handled, so one interruption
     silenced music and effects for good. kick() resumes the context, and rebuilds it if it stays dead. */
  let lastT = -1, stalls = 0, failed = 0, rebuilding = false;
  function micUsesCtx() { return !!(window.PYVoice && PYVoice.running && PYVoice.source === 'web'); }
  function rebuild() {
    if (rebuilding || micUsesCtx()) return;
    rebuilding = true;
    const old = A.ctx, music = A._musicArgs;
    A.stopMusic();
    try { old && old.close && old.close().catch(() => {}); } catch (e) { }
    A.ctx = null; build(); lastT = -1; stalls = 0; failed = 0;
    if (music && A.musicOn) A.startMusic(music[0], music[1]);
    rebuilding = false;
  }
  A.kick = function (why) {
    const c = A.ctx;
    if (!c) return;
    if (c.state !== 'running') {
      c.resume().then(() => { failed = 0; }).catch(() => {});
      // Still not running a moment later (a context closed or broken by iOS): start a fresh one
      setTimeout(() => { if (A.ctx === c && c.state !== 'running' && (why === 'gesture' || why === 'native' || ++failed >= 2)) rebuild(); }, 700);
    }
  };
  function startWatchdog() {
    if (A._dog) return;
    A._dog = setInterval(() => {
      const c = A.ctx;
      if (!c || document.hidden) { lastT = -1; return; }
      if (c.state !== 'running') { A.kick('watchdog'); lastT = -1; return; }
      // 'running' but the clock does not move: the output is dead (seen on iOS after interruptions)
      if (lastT >= 0 && c.currentTime === lastT) { if (++stalls >= 2) rebuild(); } else stalls = 0;
      lastT = c.currentTime;
    }, 1000);
    const touch = () => { if (A.ctx && A.ctx.state !== 'running') A.kick('gesture'); };
    ['pointerdown', 'touchend', 'keydown'].forEach(ev => window.addEventListener(ev, touch, { capture: true, passive: true }));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) A.kick('gesture'); });
    window.addEventListener('pageshow', () => A.kick('gesture'));
  }

  A.setSfx = function (on) { A.sfxOn = on; };
  A.setSfxVolume = function (v) { A.sfxVolume = v; if (A.sfxBus) A.sfxBus.gain.value = v; };
  A.setMusic = function (on) { A.musicOn = on; if (!on) A.stopMusic(); };

  function now() { return A.ctx.currentTime; }
  function mark(sec) { A.busyUntil = Math.max(A.busyUntil, performance.now() + sec * 1000 + 120); }

  function tone(freq, dur, opt) {
    opt = opt || {};
    const c = A.ctx, t = now() + (opt.delay || 0);
    const o = c.createOscillator(), g = c.createGain();
    o.type = opt.type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (opt.to) o.frequency.exponentialRampToValueAtTime(Math.max(20, opt.to), t + dur);
    if (opt.vibrato) {
      const l = c.createOscillator(), lg = c.createGain();
      l.frequency.value = opt.vibrato; lg.gain.value = freq * 0.025;
      l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.05);
    }
    const peak = opt.gain || 0.2, atk = opt.attack || 0.008;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + atk);
    if (opt.sustain) g.gain.setValueAtTime(peak, t + dur * opt.sustain);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (opt.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = opt.lp; o.connect(f); node = f; }
    node.connect(g); g.connect(opt.bus || A.sfxBus);
    o.start(t); o.stop(t + dur + 0.03);
    return t + dur;
  }

  function noise(dur, opt) {
    opt = opt || {};
    const c = A.ctx, t = now() + (opt.delay || 0);
    const s = c.createBufferSource(); s.buffer = A._noise;
    s.playbackRate.value = opt.rate || 1;
    const f = c.createBiquadFilter(); f.type = opt.filter || 'bandpass';
    f.frequency.setValueAtTime(opt.freq || 1500, t);
    if (opt.freqTo) f.frequency.exponentialRampToValueAtTime(opt.freqTo, t + dur);
    f.Q.value = opt.q || 1;
    const g = c.createGain(), peak = opt.gain || 0.2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + (opt.attack || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(opt.bus || A.sfxBus);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.03);
  }

  function clap(delay, gain) {
    noise(0.07 + Math.random() * 0.03, { delay, freq: 1100 + Math.random() * 900, q: 0.9, gain: gain || 0.25, attack: 0.002 });
  }
  function applause(dur, density, gain) {
    const n = Math.floor(dur * density);
    for (let i = 0; i < n; i++) clap(Math.random() * dur, (gain || 0.18) * (0.6 + Math.random() * 0.6) * (1 - 0.5 * Math.random()));
  }
  function whoop(delay, gain) {
    const f0 = 300 + Math.random() * 180, d = 0.35 + Math.random() * 0.4;
    tone(f0, d, { delay, type: 'triangle', to: f0 * (1.7 + Math.random() * 0.5), gain: gain || 0.05, lp: 1800, vibrato: 7 });
  }

  const SFX = {
    // v65: "rộp rộp" - two or three crisp bamboo crunches (short bright noise bursts with a woody knock underneath)
    crunch: (n) => {
      const k = n || 2 + Math.floor(Math.random() * 2);
      for (let i = 0; i < k; i++) {
        const d = i * (0.15 + Math.random() * 0.04);
        noise(0.05, { delay: d, freq: 2600 + Math.random() * 1400, q: 1.4, gain: 0.32, attack: 0.002 });
        noise(0.035, { delay: d + 0.018, freq: 5200, q: 2, gain: 0.14, attack: 0.001 });
        tone(170 + Math.random() * 40, 0.05, { delay: d, type: 'triangle', gain: 0.12, to: 120 });
      }
      return k * 0.17;
    },
    // a short happy giggle when Siu is poked on the home screen
    giggle: () => { for (let i = 0; i < 3; i++) tone(660 + i * 70, 0.07, { delay: i * 0.09, type: 'sine', gain: 0.12, to: 820 + i * 70 }); return 0.3; },
    ui() { tone(880, 0.06, { type: 'triangle', gain: 0.12 }); return 0.06; },
    // Jump: soft, slightly descending "hup" — gentle and low-key as requested.
    jump(power) {
      const p = power || 1;
      tone(560 + 60 * p, 0.16, { type: 'sine', to: 420, gain: 0.12 });
      noise(0.08, { freq: 900, freqTo: 400, q: 0.7, gain: 0.04 });
      return 0.16;
    },
    land() { noise(0.06, { freq: 300, q: 0.8, gain: 0.08, filter: 'lowpass' }); return 0.06; },
    throw() { noise(0.14, { freq: 2600, freqTo: 5200, q: 2, gain: 0.12 }); tone(1500, 0.05, { type: 'square', gain: 0.025, delay: 0.02 }); return 0.14; },
    sword() {
      noise(0.22, { freq: 900, freqTo: 4200, q: 1.4, gain: 0.18 });
      tone(1320, 0.35, { type: 'triangle', gain: 0.06, delay: 0.05, to: 1250 });
      tone(1980, 0.3, { type: 'sine', gain: 0.04, delay: 0.06 });
      return 0.35;
    },
    // Monster defeated — upbeat ding + happy claps (Duolingo-style reward)
    kill(combo) {
      const c = Math.min(combo || 1, 8), base = 660 * Math.pow(1.0595, c * 2);
      tone(140, 0.12, { type: 'sine', to: 60, gain: 0.25 });
      tone(base, 0.12, { type: 'triangle', gain: 0.16, delay: 0.02 });
      tone(base * 1.26, 0.14, { type: 'triangle', gain: 0.14, delay: 0.09 });
      tone(base * 1.5, 0.22, { type: 'sine', gain: 0.14, delay: 0.16 });
      for (let i = 0; i < 7 + c; i++) clap(0.05 + Math.random() * 0.4, 0.16);
      return 0.5;
    },
    stomp() { tone(220, 0.1, { type: 'square', to: 90, gain: 0.12, lp: 1200 }); SFX.kill(1); return 0.5; },
    // Item collected — sparkle chime + small applause
    pickup() {
      [988, 1319, 1568, 1976].forEach((f, i) => tone(f, 0.16, { type: 'sine', gain: 0.12, delay: i * 0.055 }));
      applause(0.6, 22, 0.13);
      return 0.6;
    },
    coin() { tone(1319, 0.06, { type: 'square', gain: 0.05, lp: 4000 }); tone(1760, 0.14, { type: 'square', gain: 0.05, delay: 0.06, lp: 4000 }); return 0.2; },
    lucky() {
      [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.18, { type: 'triangle', gain: 0.12, delay: i * 0.07 }));
      applause(1.2, 30, 0.15); whoop(0.15, 0.05); return 1.2;
    },
    armor() { [523, 784, 1047, 1568].forEach((f, i) => tone(f, 0.5, { type: 'sine', gain: 0.08, delay: i * 0.04, vibrato: 6 })); return 0.6; },
    block() { tone(1400, 0.08, { type: 'square', gain: 0.05, lp: 3000 }); tone(2100, 0.12, { type: 'sine', gain: 0.08, delay: 0.03 }); return 0.15; },
    // Missed shot — mild, slightly disappointed "aww"
    miss() { tone(392, 0.16, { type: 'triangle', gain: 0.07 }); tone(330, 0.26, { type: 'triangle', gain: 0.07, delay: 0.13, to: 300 }); return 0.4; },
    noAmmo() { tone(200, 0.12, { type: 'square', gain: 0.05, lp: 900 }); return 0.12; },
    hurt() {
      tone(180, 0.18, { type: 'sawtooth', to: 90, gain: 0.12, lp: 900 });
      tone(330, 0.22, { type: 'triangle', to: 220, gain: 0.08, delay: 0.08 });
      return 0.3;
    },
    fall() { tone(900, 0.9, { type: 'sine', to: 120, gain: 0.1 }); SFX.miss(); return 0.9; },
    fireball() { noise(0.35, { freq: 500, freqTo: 220, q: 0.8, gain: 0.12, filter: 'lowpass' }); return 0.35; },
    charge() { tone(110, 0.4, { type: 'sawtooth', to: 70, gain: 0.08, lp: 700, vibrato: 12 }); return 0.4; },
    rockWarn() { tone(1200, 0.07, { type: 'square', gain: 0.035 }); tone(1200, 0.07, { type: 'square', gain: 0.035, delay: 0.12 }); return 0.2; },
    rock() { noise(0.35, { freq: 200, q: 0.6, gain: 0.25, filter: 'lowpass' }); return 0.35; },
    crumble() { noise(0.4, { freq: 350, q: 0.5, gain: 0.12, filter: 'lowpass' }); return 0.4; },
    bossRoar() { tone(90, 1.0, { type: 'sawtooth', to: 55, gain: 0.18, lp: 500, vibrato: 9 }); noise(0.9, { freq: 260, q: 0.5, gain: 0.1, filter: 'lowpass' }); return 1.0; },
    checkpoint() { [659, 880, 1175].forEach((f, i) => tone(f, 0.2, { type: 'triangle', gain: 0.1, delay: i * 0.08 })); applause(0.5, 20, 0.1); return 0.5; },
    combo(n) { const f = 523 * Math.pow(1.0595, Math.min(n, 12) * 2); tone(f, 0.1, { type: 'square', gain: 0.05, lp: 3500 }); tone(f * 1.5, 0.18, { type: 'square', gain: 0.05, delay: 0.08, lp: 3500 }); return 0.25; },
    // Level clear — triumphant fanfare + 5 seconds of cheering crowd applause
    win() {
      const notes = [523, 659, 784, 1047, 784, 1047, 1319];
      notes.forEach((f, i) => { tone(f, i === notes.length - 1 ? 0.7 : 0.16, { type: 'square', gain: 0.07, delay: i * 0.12, lp: 3200, sustain: 0.6 }); tone(f / 2, 0.16, { type: 'triangle', gain: 0.08, delay: i * 0.12 }); });
      tone(130, 0.2, { type: 'sine', to: 60, gain: 0.3, delay: 0 }); tone(130, 0.2, { type: 'sine', to: 60, gain: 0.3, delay: 0.48 });
      applause(5.0, 70, 0.2);
      for (let i = 0; i < 10; i++) whoop(0.3 + Math.random() * 3.8, 0.055);
      return 5.2;
    },
    star(i) { const f = [784, 988, 1175][i] || 1175; tone(f, 0.3, { type: 'triangle', gain: 0.16 }); tone(f * 2, 0.25, { type: 'sine', gain: 0.06, delay: 0.03 }); return 0.3; },
    // Game over — sad trombone "wah wah wah wahhh"
    gameOver() {
      const notes = [[392, 0.38], [370, 0.38], [349, 0.38], [330, 1.3]];
      let d = 0.05;
      notes.forEach(([f, len], i) => {
        tone(f, len, { type: 'sawtooth', gain: 0.11, delay: d, lp: 1100, sustain: 0.7, vibrato: i === 3 ? 5.5 : 0, to: i === 3 ? f * 0.94 : 0 });
        d += len * (i === 3 ? 1 : 0.95);
      });
      return 2.6;
    },
    invisible(on) { tone(on ? 600 : 1200, 0.3, { type: 'sine', to: on ? 1200 : 600, gain: 0.08 }); return 0.3; },
  };

  A.play = function (name, arg) {
    if (!A.ctx || !A.sfxOn || !SFX[name]) return;
    if (A.ctx.state !== 'running') A.kick('play');
    try { const d = SFX[name](arg); mark(d || 0.3); } catch (e) { /* ignore */ }
  };

  /* -------- Lightweight procedural music: taiko + shaker + pentatonic pluck -------- */
  const SCALES = { day: [0, 2, 4, 7, 9], dusk: [0, 3, 5, 7, 10], hell: [0, 1, 5, 7, 8], bonus: [0, 2, 4, 7, 9] };
  const MUSIC_THEME = { snow: 'bonus', candy: 'bonus', ice: 'day', night: 'dusk', lava: 'hell', xmashell: 'hell' };
  A.startMusic = function (theme, seed) {
    const xmas = /snow|candy|ice|night|xmashell/.test(theme || '');
    theme = MUSIC_THEME[theme] || theme;
    A.stopMusic();
    if (!A.ctx || !A.musicOn) return;
    A._musicArgs = [arguments[0], seed];   // to restart the same music after a rebuild
    const c = A.ctx, bpm = theme === 'hell' ? 132 : theme === 'bonus' ? 128 : 116, step = 60 / bpm / 4;
    let s = (seed || 1) >>> 0; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const scale = SCALES[theme] || SCALES.day, root = theme === 'hell' ? 146.8 : 196;
    const melody = [];
    for (let i = 0; i < 32; i++) melody.push(rnd() < (i % 4 === 0 ? 0.85 : 0.4) ? scale[Math.floor(rnd() * scale.length)] + (rnd() < 0.3 ? 12 : 0) : null);
    let next = c.currentTime + 0.1, idx = 0;
    const m = { timer: null };
    const tick = () => {
      while (next < c.currentTime + 0.25) {
        const i = idx % 32, t0 = next - c.currentTime;
        if (i % 8 === 0 || (theme === 'hell' && i % 8 === 6)) tone(80, 0.25, { type: 'sine', to: 45, gain: 0.45, delay: t0, bus: A.musicBus });
        if (i % 16 === 12) tone(120, 0.18, { type: 'sine', to: 70, gain: 0.3, delay: t0, bus: A.musicBus });
        if (i % 2 === 1) noise(0.04, { freq: 7000, q: 1.5, gain: 0.05, delay: t0, filter: 'highpass', bus: A.musicBus });
        if (xmas && i % 4 === 2) { noise(0.09, { freq: 9500, q: 6, gain: 0.07, delay: t0, filter: 'bandpass', bus: A.musicBus }); tone(2637, 0.08, { type: 'sine', gain: 0.025, delay: t0, bus: A.musicBus }); }  // sleigh bells
        const n = melody[i];
        if (n !== null && n !== undefined) tone(root * Math.pow(2, n / 12), step * 1.8, { type: 'triangle', gain: 0.07, delay: t0, lp: 2400, bus: A.musicBus });
        if (i % 8 === 0) tone(root / 2 * Math.pow(2, scale[(idx >> 3) % scale.length] / 12), step * 7, { type: 'sine', gain: 0.09, delay: t0, bus: A.musicBus });
        next += step; idx++;
      }
    };
    m.timer = setInterval(tick, 60); tick();
    A._music = m;
  };
  A.stopMusic = function () { if (A._music) { clearInterval(A._music.timer); A._music = null; } A._musicArgs = null; };

  window.PYAudio = A;
})();
