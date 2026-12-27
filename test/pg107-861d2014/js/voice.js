/* Panda Go — voice control.
   Sources: (a) native iOS bridge (AVAudioEngine, see VoiceEngine.swift) or (b) browser getUserMedia.
   Each source produces frames of {rms, zcr, hfr}:
     rms = loudness, zcr = zero-crossing rate, hfr = high-frequency ratio (energy of the
     first difference / signal energy). "S" sounds (sibilants) have high zcr+hfr; vowels are low.
   Classification (instant, offline, language-independent):
     • quiet voice / humming (above MOVE threshold)  -> walk forward (louder = faster)
     • loud shout (above SHOUT threshold)             -> jump (louder = higher, keep shouting = float higher)
     • "SIU!" = sibilant "S" burst followed by a strong vowel -> attack / wear armor & shield     */
(function () {
  'use strict';
  const V = {
    source: null,            // 'native' | 'web' | null
    running: false,
    level: 0,                // normalised loudness 0..1.2 (0 = calibrated floor, 1 = calibrated shout peak)
    db: -90, floorDb: -58, peakDb: -14, sensitivity: 1.0,
    moving: false, shouting: false, sibilant: false,
    peakLevel: 0,            // loudest normalised level reached during the current level (for share card)
    onJump: null, onSiu: null, onState: null,
    _lastSib: -1e9, _sibFrames: 0, _siuLock: false, _lastJump: -1e9, _lastSiu: -1e9, _moveHang: 0, _prevLevel: 0,
    _stream: null, _ctx: null, _an: null, _buf: null, _raf: null, _calib: null,
  };

  /* v54 — easier, steadier voice control (the usual complaints about scream games: you must scream,
     a noisy room breaks it, the game's own sounds trigger it, quiet devices never jump):
       • adaptive noise floor: follows the room (noisy bus or quiet bedroom) instead of one calibration
       • adaptive shout level: if you never reach your calibrated shout, the jump level comes down (max 6 dB)
       • punchy jump: a short sharp "HUP!" (+12 dB in ~0.1 s) jumps without screaming                    */
  V._resetAdaptive = function () { V._nf = undefined; V._pk = undefined; V._hist = []; V._lastT = 0; V._bgHist = []; V._bgMed = undefined; V._bz = undefined; V._shF = 0; };
  V.thresholds = function () {
    const s = Math.max(0.4, Math.min(2.0, V.sensitivity));
    return { move: 0.13 / s, shout: 0.52 / s, siu: 0.45 / s };
  };
  V.isNativeAvailable = function () {
    return !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.panda);
  };
  V.isWebAvailable = function () {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && (window.isSecureContext !== false);
  };
  V.available = function () { return V.isNativeAvailable() || V.isWebAvailable(); };

  V.start = async function () {
    if (V.running) return true;
    V._lastT = 0; V._hist = [];   // the learned room and voice are kept between levels
    if (V.isNativeAvailable()) {
      // v50: wait for the app's answer (permission granted + mic running, or denied) instead of assuming success
      V.source = 'native';
      if (V._pend) return V._pendP;
      V._pendP = new Promise(res => { V._pend = res; });
      window.webkit.messageHandlers.panda.postMessage({ cmd: 'voiceStart' });
      return V._pendP;
    }
    if (!V.isWebAvailable()) { V.lastErr = 'unsupported'; V._state(false, 'unsupported'); return false; }
    try {
      if (navigator.audioSession) { try { navigator.audioSession.type = 'play-and-record'; } catch (e) { } }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false, channelCount: 1 }
      });
      const AC = window.AudioContext || window.webkitAudioContext;
      // Reuse the game's audio context when possible (iOS allows few contexts)
      const ctx = (window.PYAudio && PYAudio.ctx) || new AC();
      if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
      const src = ctx.createMediaStreamSource(stream);
      const an = ctx.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = 0;
      src.connect(an);
      V._stream = stream; V._ctx = ctx; V._an = an; V._src = src;
      V._buf = new Float32Array(an.fftSize);
      V.source = 'web'; V.running = true;
      const loop = () => {
        if (!V.running || V.source !== 'web') return;
        V._an.getFloatTimeDomainData(V._buf);
        const f = V.analyse(V._buf);
        V.frame(f.rms, f.zcr, f.hfr);
        V._raf = requestAnimationFrame(loop);
      };
      loop();
      V._state(true);
      return true;
    } catch (e) {
      V._state(false, (e && e.name) || 'error');
      return false;
    }
  };

  /** Leaving Voice mode for good: the app can give the audio session back to playback only. */
  V.release = function () {
    V.stop();
    if (V.isNativeAvailable()) { try { window.webkit.messageHandlers.panda.postMessage({ cmd: 'voiceRelease' }); } catch (e) {} }
  };

  V.stop = function () {
    if (!V.running) return;
    V.running = false;
    if (V.source === 'native') { try { window.webkit.messageHandlers.panda.postMessage({ cmd: 'voiceStop' }); } catch (e) {} }
    if (V._raf) cancelAnimationFrame(V._raf);
    if (V._stream) V._stream.getTracks().forEach(t => t.stop());
    if (V._src) try { V._src.disconnect(); } catch (e) {}
    V._stream = null; V._an = null; V._src = null;
    if (navigator.audioSession && !window.PANDA_NATIVE_APP) { try { navigator.audioSession.type = 'playback'; } catch (e) { } }
    V.moving = V.shouting = V.sibilant = V.sprint = false; V.level = 0;
  };

  V._state = function (ok, err) { if (V.onState) V.onState(ok, err); };

  /** Feature extraction shared with the Swift implementation. */
  V.analyse = function (buf) {
    let e = 0, d = 0, z = 0, prev = buf[0];
    for (let i = 0; i < buf.length; i++) {
      const x = buf[i]; e += x * x;
      if (i > 0) { const df = x - prev; d += df * df; if ((x >= 0) !== (prev >= 0)) z++; }
      prev = x;
    }
    const n = buf.length;
    return { rms: Math.sqrt(e / n), zcr: z / n, hfr: e > 1e-12 ? d / e : 0 };
  };

  /** One analysis frame (~16–23 ms). */
  V.frame = function (rms, zcr, hfr) {
    const t = performance.now();
    const db = 20 * Math.log10(rms + 1e-9);
    V.db = db;
    const dt = V._lastT ? Math.min(0.1, (t - V._lastT) / 1000) : 0.02; V._lastT = t;
    // Adaptive noise floor = quietest moment of the last ~8 s (speech always has small pauses, a room does not).
    // It falls at once and rises at most 3 dB/s, so humming to walk keeps working.
    if (V._nf === undefined) { V._nf = V.floorDb - 3; V._blk = []; V._blkT = t; V._blkMin = db; V._nfT0 = t; }
    V._blkMin = Math.min(V._blkMin, db);
    if (t - V._blkT > 1000) { V._blk.push(V._blkMin); if (V._blk.length > 8) V._blk.shift(); V._blkMin = db; V._blkT = t; }
    const winMin = Math.min(V._blkMin, ...V._blk);
    if (winMin < V._nf) V._nf = winMin;
    else V._nf = Math.min(winMin, V._nf + (t - (V._nfT0 || t) < 2500 ? 20 : 3) * dt);   // settles fast in the first 2.5 s
    let floor = Math.min(V.peakDb - 16, Math.max(V.floorDb - 8, V._nf + 4));
    // v65: busy background (TV, radio, people talking nearby, traffic): its typical level over the last ~6 s lifts the
    // floor, up to 12 dB, so far-away talk no longer walks or jumps Siu. A player's own SIU / HUP are short bursts and
    // barely move the median; steady humming close to the phone stays well above the lift.
    const BG = V._bgHist || (V._bgHist = []);
    if (!V._bgT || t - V._bgT > 100) { V._bgT = t; BG.push(db); if (BG.length > 60) BG.shift(); if (BG.length >= 20) { const so = BG.slice().sort((a, b) => a - b); V._bgMed = so[Math.floor(so.length * 0.65)];
      // talk on a TV / in the street flickers with its syllables (3-5 per second); a held hum or a fan does not
      const mid = so[Math.floor(so.length * 0.5)]; let c = 0; for (let i = 1; i < BG.length; i++) if ((BG[i] > mid + 2) !== (BG[i - 1] > mid + 2)) c++;
      V._bgBusy = Math.max(0, Math.min(1, (c / (BG.length * 0.1) - 1.0) / 0.8)); } }
    const lift = V._bgMed === undefined ? 0 : Math.max(0, Math.min(12, V._bgMed - floor - 1)) * (V._bgBusy || 0);
    floor = Math.min(V.peakDb - 16, floor + lift); V.bgLift = lift;
    // Adaptive shout level: your loudest recent voice, decaying 0.5 dB/s, may lower the calibrated peak by 6 dB
    if (V._pk === undefined) V._pk = V.peakDb;
    V._pk = Math.max(V._pk - 0.5 * dt, db > floor + 10 ? db : -200);
    const peak = Math.max(floor + 16, Math.max(V.peakDb - 6, Math.min(V.peakDb, V._pk + 2)));
    V.floorNow = floor; V.peakNow = peak;
    const span = Math.max(14, peak - floor);
    const L = Math.max(0, Math.min(1.25, (db - floor) / span));
    // Short history (~0.13 s) for the punchy jump
    const H = V._hist || (V._hist = []); H.push(db); if (H.length > 6) H.shift();
    const onset = db - Math.min.apply(null, H);
    V.level = L;
    if (V._calib) V._calib.push(db);
    const th = V.thresholds();
    // While the game's own sound effects play, be stricter (avoid self-triggering via the speaker)
    const busy = window.PYAudio && performance.now() < PYAudio.busyUntil;
    const gate = busy ? 0.14 : 0;

    // v65: the "S" must stand out from the room's own hiss (fans, air-con, wind and traffic sound like a long "sss")
    if (V._bz === undefined) { V._bz = 0.1; V._bh = 0.2; }
    if (L < th.move * 0.6) { V._bz += (zcr - V._bz) * 0.03; V._bh += (hfr - V._bh) * 0.03; }
    const isSib = !busy && zcr > Math.max(0.16, V._bz + 0.08) && hfr > Math.max(0.32, V._bh + 0.15) && L > th.move * 0.55;
    const isVoiced = hfr < 0.22 && L > th.move;
    V.sibilant = isSib;
    if (isSib) { V._sibFrames++; V._lastSib = t; }
    else if (t - V._lastSib > 300) V._sibFrames = 0;

    // SIU: "S" burst (>= 2 frames) then a vowel loud enough within 320 ms
    if (!V._siuLock && isVoiced && L > th.siu + gate && V._sibFrames >= 2 && t - V._lastSib < 320 && t - V._lastSiu > 380) {
      V._lastSiu = t; V._siuLock = true; V._sibFrames = 0;
      V._siuT0 = t; V._siuLong = false;
      if (V.onSiu) V.onSiu(L);
    }
    // Long "SIUUUUU" (vowel held ≥ 0.42 s) → triple shuriken
    if (V._siuLock && !V._siuLong && L > th.move && t - V._siuT0 > 420) { V._siuLong = true; if (V.onSiuLong) V.onSiuLong(L); }
    // Release the SIU lock once the voice drops (the vowel of "SIUUU" must not also jump)
    if (V._siuLock && L < th.move * 0.9) V._siuLock = false;

    // Shout -> jump on rising edge
    const shoutRaw = L > th.shout + gate || (onset >= 12 && L > th.shout * 0.72 + gate) || (V._shF > 0 && L > (th.shout + gate) * 0.8);   // hysteresis: one shout = one jump
    V._shF = shoutRaw ? (V._shF || 0) + 1 : 0;
    const shoutNow = V._shF >= 3;
    if (V._shF === 3 && !V._siuLock && t - V._lastJump > 260 && t - V._lastSib > 140) {
      V._lastJump = t;
      if (V.onJump) V.onJump(L);
    }
    V.shouting = L > (th.shout + gate) * 0.8 && !V._siuLock;

    // Walk with a short hangover so natural speech gaps do not stutter
    if (L > th.move + gate * 0.5 + (V.bgLift || 0) * 0.012) V._moveHang = t + 150;   // v65: a noisy room needs a clearer voice to walk
    const wasMoving = V.moving;
    V.moving = t < V._moveHang;
    if (V.moving && !wasMoving) V._moveStart = t;
    // Keep talking ~0.7 s without a pause -> sprint (shouting keeps the sprint going)
    V.sprint = V.moving && t - (V._moveStart || t) > 700;
    if (L > V.peakLevel) V.peakLevel = L;
    V._prevLevel = L;
  };

  /* Calibration: record dB values for ms, return stats */
  V.record = function (ms) {
    return new Promise(res => {
      V._calib = [];
      setTimeout(() => { const a = V._calib || []; V._calib = null; res(a); }, ms);
    });
  };
  V.applyCalibration = function (quietArr, loudArr) {
    const sortq = quietArr.slice().sort((a, b) => a - b), sortl = loudArr.slice().sort((a, b) => a - b);
    if (sortq.length) V.floorDb = Math.max(-80, Math.min(-25, sortq[Math.floor(sortq.length * 0.7)] + 3));
    if (sortl.length) V.peakDb = Math.max(V.floorDb + 18, Math.min(0, sortl[Math.floor(sortl.length * 0.92)]));
    V._resetAdaptive();
    return { floor: V.floorDb, peak: V.peakDb };
  };

  // Called by the native iOS bridge
  window.PandaNative = window.PandaNative || {};
  window.PandaNative.onVoice = function (rms, zcr, hfr) { if (V.running && V.source === 'native') V.frame(rms, zcr, hfr); };
  window.PandaNative.onVoiceState = function (ok, err) {
    V.running = !!ok; V.lastErr = ok ? '' : (err || 'denied');
    if (V._pend) { const r = V._pend; V._pend = null; V._pendP = null; r(!!ok); return; }   // answer to V.start()
    V._state(ok, err);
  };

  window.PYVoice = V;
})();
