/* Panda Go — UI flow, accounts, progress, controls, sharing, native bridge glue. */
(function () {
  'use strict';
  const G = PYGame, V = PYVoice, Au = PYAudio, FX = PYFX, I = PYI18n, Art = PYArt, LV = PYLevels;
  const $ = (id) => document.getElementById(id);
  // v59: the tester code is never stored in plain text — only a salted, iterated SHA-256 hash (20 000 rounds).
  const DEV_HASH = 'ec11f9995f52246af86b165e2dff93ed2658d8a93a3e3f7e43b9978295ca6b1b';
  /** Tiny SHA-256 on bytes (works without crypto.subtle, e.g. in file:// web views). */
  function sha256(m) {
    const K = [], H = [1779033703, -1150833019, 1013904242, -1521486534, 1359893119, -1694144372, 528734635, 1541459225];
    for (let n = 2, c = 0; c < 64; n++) { let pr = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) { pr = false; break; } if (pr) K[c++] = (Math.pow(n, 1 / 3) % 1) * 4294967296 | 0; }
    const l = m.length, nb = ((l + 9 + 63) >> 6) << 6, b = new Uint8Array(nb); b.set(m); b[l] = 0x80;
    const bits = l * 8; b[nb - 4] = bits >>> 24; b[nb - 3] = bits >>> 16; b[nb - 2] = bits >>> 8; b[nb - 1] = bits;
    const W = new Int32Array(64), r = (x, n) => (x >>> n) | (x << (32 - n));
    for (let o = 0; o < nb; o += 64) {
      for (let i = 0; i < 16; i++) W[i] = (b[o + 4 * i] << 24) | (b[o + 4 * i + 1] << 16) | (b[o + 4 * i + 2] << 8) | b[o + 4 * i + 3];
      for (let i = 16; i < 64; i++) { const a = W[i - 15], c = W[i - 2]; W[i] = (W[i - 16] + (r(a, 7) ^ r(a, 18) ^ (a >>> 3)) + W[i - 7] + (r(c, 17) ^ r(c, 19) ^ (c >>> 10))) | 0; }
      let [A, B, C, D, E, F, G2, Hh] = H;
      for (let i = 0; i < 64; i++) {
        const t1 = (Hh + (r(E, 6) ^ r(E, 11) ^ r(E, 25)) + ((E & F) ^ (~E & G2)) + K[i] + W[i]) | 0, t2 = ((r(A, 2) ^ r(A, 13) ^ r(A, 22)) + ((A & B) ^ (A & C) ^ (B & C))) | 0;
        Hh = G2; G2 = F; F = E; E = (D + t1) | 0; D = C; C = B; B = A; A = (t1 + t2) | 0;
      }
      H[0] = (H[0] + A) | 0; H[1] = (H[1] + B) | 0; H[2] = (H[2] + C) | 0; H[3] = (H[3] + D) | 0; H[4] = (H[4] + E) | 0; H[5] = (H[5] + F) | 0; H[6] = (H[6] + G2) | 0; H[7] = (H[7] + Hh) | 0;
    }
    const out = new Uint8Array(32); H.forEach((v, i) => { out[4 * i] = v >>> 24; out[4 * i + 1] = v >>> 16; out[4 * i + 2] = v >>> 8; out[4 * i + 3] = v; });
    return out;
  }
  function isDevCode(code) {
    let h = new TextEncoder().encode('pgo-v59|' + code);
    for (let i = 0; i < 20000; i++) h = sha256(h);
    return Array.from(h, x => x.toString(16).padStart(2, '0')).join('') === DEV_HASH;
  }
  // Single-control editions: window.PANDA_EDITION = 'voice' | 'tap' (set in index.html of each build). Unset = both modes.
  const ED = window.PANDA_EDITION === 'voice' || window.PANDA_EDITION === 'tap' ? window.PANDA_EDITION : null;
  const KEY = 'pandaYell_v36';
  const isNative = () => !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.panda);
  // v45: App Store builds (Release) are Game Center–only — no Guest, no tester code. Debug builds and the web trial keep Guest.
  // v47: Guest (trial) and the tester code exist ONLY in tester builds; every public build is sign-in only.
  const TESTER = window.PANDA_ACCOUNT_MODE === 'tester';
  const GC_ONLY = !TESTER && isNative();   // v50: Game Center only inside the apps — never on Safari / web pages
  const adsOn = () => isNative() && window.PANDA_ADS !== false;   // v52: the iOS app sets PANDA_ADS=false while it ships without an ad SDK
  const native = (msg) => { try { if (isNative()) window.webkit.messageHandlers.panda.postMessage(msg); } catch (e) { } };
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };

  /* ---------------- persistence ---------------- */
  const DEF = { v: 1, lang: I.detect(navigator.language), mode: 'tap', sfx: true, music: true, vibrate: true, sens: 1, calib: null,
    guest: { unlocked: 1, stars: {}, best: {} }, dev: { stars: {}, best: {} },
    totals: { kills: 0, bestCombo: 0, yell: 0, coins: 0, clears: 0, reviewAsked: false },
    daily: { day: '', k: '', n: 0, prog: 0, done: false }, streak: { last: '', days: 0 },
    // v40 shop: soft currency, coin purchases, booster inventory, cosmetics, endless record, ad pacing, verified IAP entitlements
    wallet: 300, owned: {}, inv: { heart: 0, ammo: 0, armor: 0, shield: 0, sword: 0 }, autoBoost: false, skin: 'red', trail: '',
    endlessBest: 0, endlessScore: 0, adCount: 0, iap: {}, freeAds: { day: '', n: 0 }, gcOwner: '',
    itemStreak: 0, milestones: {}, starterDone: false };
  // One saved profile per Game Center player (iOS / iPadOS / macOS); the web build uses the device profile (KEY).
  let curKey = KEY;
  function loadState(key) {
    let st; try { st = Object.assign({}, DEF, JSON.parse(localStorage.getItem(key) || '{}')); } catch (e) { st = Object.assign({}, DEF); }
    ['guest', 'dev', 'totals', 'daily', 'streak', 'owned', 'inv', 'iap', 'freeAds', 'milestones'].forEach(k => st[k] = Object.assign({}, DEF[k], st[k] || {}));
    // v43: best RATING (0–1000) per level, kept separately for Voice and Tap; best Endless stage per mode
    ['guest', 'dev'].forEach(a => { const r = st[a].rt = Object.assign({}, st[a].rt); r.voice = Object.assign({}, r.voice); r.tap = Object.assign({}, r.tap); });
    st.endlessM = Object.assign({ voice: 0, tap: 0 }, st.endlessM);
    return st;
  }
  let S = loadState(KEY);
  // v42: saved rewards are now spent in the pause menu, so boosters are no longer used automatically
  function migrate(st) { if ((st.v || 1) < 2) { st.autoBoost = false; st.v = 2; }
    // v62: zh-TW, it and hi are new — players on such a phone had English by default until now (once; they can change it back)
    if (st.v < 3) { if (st.lang === 'en' && ['zh-TW', 'it', 'hi'].includes(DEF.lang)) st.lang = DEF.lang; st.v = 3; }
    // v63: nl, da, sv, nb, fi, zh-CN, ur and ms are new — same one-time switch from English
    if (st.v < 4) { if (st.lang === 'en' && ['nl', 'da', 'sv', 'nb', 'fi', 'zh-CN', 'ur', 'ms'].includes(DEF.lang)) st.lang = DEF.lang; st.v = 4; }
    if (st.v < 5) { if (st.lang === 'en' && ['ru', 'th', 'ar', 'tr', 'fil'].includes(DEF.lang)) st.lang = DEF.lang; st.v = 5; }   // v65: five new languages
    if (st.v < 6) { if (st.lang === 'en' && DEF.lang === 'vi') st.lang = 'vi'; st.v = 6; }   // v66: Vietnamese opened to everyone
    return st; }
  S = migrate(S);
  const save = () => { try { localStorage.setItem(curKey, JSON.stringify(S)); } catch (e) { } };
  let gcPlayer = null;   // { id, name } once Game Center has signed the player in
  let account = 'guest';
  const prog = () => account === 'dev' ? S.dev : S.guest;
  const TOTAL = LV.count, PERW = LV.perWorld, WORLDS = TOTAL / PERW;
  const unlocked = () => account === 'dev' ? TOTAL : Math.max(1, Math.min(TOTAL, S.guest.unlocked || 1));
  /* ---- v43 fair ranking: totals per mode, rank titles, Xmas season ---- */
  const nf = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const RANKS = [0, 5000, 20000, 45000, 75000, 105000];             // max total = 120 levels × 1000
  function modeTotal(m, pr) { const r = (pr || prog()).rt[m] || {}; let t = 0; for (const k in r) t += r[k]; return t; }
  function rankOf(t) { let i = 0; while (i < RANKS.length - 1 && t >= RANKS[i + 1]) i++; return i; }
  const rankName = (t) => I.t('rank' + rankOf(t));
  function nextRankText(t) { const i = rankOf(t); return i >= RANKS.length - 1 ? I.t('topRank') : I.t('nextRank', { n: nf(RANKS[i + 1] - t), r: I.t('rank' + (i + 1)) }); }
  const modeLbl = (m) => m === 'voice' ? '🎤 VOICE' : '👆 TAP';
  // Xmas season: the game leaves the App Store soon after New Year 2027 — change this date if the plan changes.
  const SEASON_END = new Date(2027, 0, 3, 23, 59, 59);
  function seasonText() { const ms = SEASON_END - Date.now(); if (ms <= 0) return ''; const d = Math.ceil(ms / 86400000); return d <= 1 ? I.t('seasonLast') : I.t('seasonLeft', { d }); }
  let mapWorld = 0;   // world shown on the level map (0 = auto: the world of the next level to play)

  /* ---------------- i18n ---------------- */
  // v66: Vietnamese is open to every player (until v65 it was for the tester account only)
  const langOK = () => true;
  function applyLang() {
    if (!langOK(S.lang)) { S.lang = 'en'; save(); }
    I.lang = S.lang;
    document.documentElement.lang = S.lang;
    document.querySelectorAll('[data-i]').forEach(el => { el.textContent = I.t(el.getAttribute('data-i')); el.dir = S.lang === 'ur' || S.lang === 'ar' ? 'auto' : ''; });
    document.querySelectorAll('.langBtn').forEach(b => b.classList.toggle('on', b.dataset.lang === S.lang));
    const ls = $('langSel');
    if (ls) { ls.value = S.lang; }
    $('codeInput').placeholder = I.t('codeHint');
    $('rotateHint').textContent = I.t('rotate');
  }
  if ($('langSel')) $('langSel').addEventListener('change', () => {
    const b = document.querySelector('.langBtn[data-lang="' + $('langSel').value + '"]'); if (b) b.click();
  });
  document.querySelectorAll('.langBtn').forEach(b => b.addEventListener('click', () => { if (!langOK(b.dataset.lang)) return; S.lang = b.dataset.lang; save(); applyLang(); if (!$('map').classList.contains('hidden')) renderMap(); if (!$('shopScr').classList.contains('hidden')) renderShop(); updateHome(); Au.play('ui'); }));

  /* ---------------- screen helper ---------------- */
  const SCREENS = ['splash', 'gcGate', 'account', 'modeSel', 'calib', 'map', 'pauseScr', 'clearScr', 'overScr', 'infoScr', 'settingsScr', 'shopScr'];
  let back = null;
  function show(id) {
    SCREENS.forEach(s => $(s).classList.toggle('hidden', s !== id));
    const inGame = !id;
    $('hudButtons').classList.toggle('hidden', !inGame);
    $('touchControls').classList.toggle('hidden', !inGame);
    $('ghostBtn').classList.toggle('hidden', !(inGame && account === 'dev'));
    $('touchControls').classList.toggle('voice', G.mode === 'voice');
    checkRotate();
    bannerSync(id);
  }
  // v53: AdMob banner under the menus only (never while playing, never with No Ads / VIP)
  const BANNER_ON = ['splash', 'map', 'modeSel', 'shopScr', 'clearScr', 'overScr', 'settingsScr', 'infoScr'];
  let bannerShown = null, curScreen = 'splash';
  function bannerSync(id) {
    if (id !== undefined) curScreen = id;
    if (!adsOn()) return;
    const want = BANNER_ON.includes(curScreen) && !has('noads') && account !== 'dev';
    if (want !== bannerShown) { bannerShown = want; native({ cmd: 'banner', show: want }); }
  }
  function toast(msg, ms) { const t = $('toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.add('hidden'), ms || 2600); }
  function checkRotate() {
    const portrait = innerHeight > innerWidth && ('ontouchstart' in window);
    $('rotateHint').classList.toggle('hidden', !(portrait && $('touchControls') && !$('touchControls').classList.contains('hidden')));
  }
  window.addEventListener('resize', checkRotate);

  /* ---------------- boot ---------------- */
  function boot() {
    applyLang();
    Au.setSfx(S.sfx); Au.setMusic(S.music);
    G.settings.vibrate = S.vibrate;
    V.sensitivity = S.sens;
    if (S.calib) { V.floorDb = S.calib.floor; V.peakDb = S.calib.peak; }
    if (ED) S.mode = ED;
    G.mode = S.mode;
    if (ED) document.documentElement.classList.add('ed-' + ED);
    applyCosmetics(); updateHome();
    if (isNative()) { native({ cmd: 'products', ids: PRODUCT_IDS }); native({ cmd: 'entitlements' }); }
    FX.initOverlay($('fxOverlay'));
    G.init($('game'));
    // Attract mode: a demo level runs behind the menus
    G.account = 'guest'; G.start(1); G.state = 'menu'; Au.stopMusic();
    show('splash'); if (window.PYMood) setTimeout(() => PYMood.home(streakNow()), 600);
    if (updateStreakChip()) setTimeout(() => toast(I.t('streakKeep', { n: streakNow() }), 3200), 1200);
    native({ cmd: 'ready' });
  }

  // PLAY: a Game Center player is signed in automatically (their own profile); others choose guest / code.
  // v45: App Store builds (Release) are Game Center–only — no Guest, no tester code. Debug builds and the web trial keep Guest.
  let gateWaiting = false;
  function showGate(msg) {
    gateWaiting = true; $('gcGateMsg').textContent = msg || (isNative() ? '' : I.t('gcGateWeb'));
    $('gcSignBtn').classList.toggle('hidden', !isNative());          // a public web page has no Game Center
    show('gcGate');
  }
  $('gcSignBtn').addEventListener('click', () => { Au.init(); Au.play('ui'); $('gcGateMsg').textContent = '…'; native({ cmd: 'gcLogin' }); });
  $('gcGateBack').addEventListener('click', () => { Au.play('ui'); gateWaiting = false; goHome(); });
  $('startBtn').addEventListener('click', () => { Au.init(); Au.play('ui'); if (gcPlayer || (!TESTER && !isNative())) { setAccount('guest'); showMode(); } else if (GC_ONLY) showGate(); else showAccount(); });   // web: play at once, saved in this browser

  /* ---------------- account (guest / tester code) ---------------- */
  function showAccount() { if (GC_ONLY) { showGate(); return; } $('codeInput').value = ''; $('accountMsg').textContent = ''; show('account'); }
  $('guestBtn').addEventListener('click', () => { Au.init(); Au.play('ui'); setAccount('guest'); showMode(); });
  const tryCode = () => {
    Au.init();
    const code = ($('codeInput').value || '').trim().toLowerCase();
    if (!code || code === 'guest') { setAccount('guest'); showMode(); return; }
    if (isDevCode(code)) { setAccount('dev'); Au.play('lucky'); FX.celebrate(1.5); toast(I.t('devInfo'), 3500); showMode(); return; }
    setAccount('guest'); $('accountMsg').textContent = I.t('badCode'); Au.play('miss');
    setTimeout(showMode, 1200);
  };
  $('codeBtn').addEventListener('click', tryCode);
  $('codeInput').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('codeInput').blur(); tryCode(); } });
  function setAccount(a) {
    const was = account; account = a; G.account = a; mapWorld = 0; if (G.p) G.p.invisible = false;
    if (a === 'dev' && was !== 'dev') S.lang = 'vi';   // tester account opens in Vietnamese
    applyLang();
  }

  /* ---------------- control mode ---------------- */
  function showMode() {
    if (ED === 'tap') { setMode('tap'); V.stop(); afterMode(); return; }
    if (ED === 'voice') { chooseVoice(); return; }
    $('modeVoice').classList.toggle('sel', S.mode === 'voice');
    $('modeTap').classList.toggle('sel', S.mode === 'tap');
    show('modeSel');
  }
  $('modeTap').addEventListener('click', () => { Au.play('ui'); setMode('tap'); V.stop(); afterMode(); });
  let pendingEndless = false, endless = 0, coinsPaid = 0;   // endless = current endless stage (0 = normal level)
  function afterMode() { if (pendingEndless) { pendingEndless = false; startEndless(1); } else showMap(); }
  $('modeVoice').addEventListener('click', chooseVoice);
  async function chooseVoice() {
    Au.init(); Au.play('ui');
    const ok = await ensureMic();
    if (!ok) { setMode('tap'); toast(I.t('micToTap'), 4000); afterMode(); return; }
    setMode('voice');
    if (!S.calib) showCalib(true); else afterMode();
  }
  function setMode(m) { if (m !== 'voice' && G.mode === 'voice' && window.PYVoice) PYVoice.release(); S.mode = m; G.mode = m; save(); Au.setMusic(m === 'voice' ? false : S.music); Au.setSfxVolume(m === 'voice' ? 0.55 : 0.9); }

  /* ---------------- voice calibration ---------------- */
  let calibRaf = null, calibThenMap = true;
  function showCalib(thenMap) {
    calibThenMap = thenMap;
    $('calibMsg').textContent = I.t('calibQuiet').replace('…', '') + ' → ' + I.t('calibLoud');
    $('calibStart').classList.remove('hidden'); $('calibSkip').classList.remove('hidden'); $('calibOk').classList.add('hidden');
    show('calib');
    if (!V.running) V.start();
    const live = () => {
      const th = V.thresholds();
      $('calibBar').style.width = Math.min(100, V.level / 1.1 * 100) + '%';
      $('calibBar').style.background = V.shouting ? '#d71920' : '#111';
      $('mMove').style.left = Math.min(100, th.move / 1.1 * 100) + '%';
      $('mShout').style.left = Math.min(100, th.shout / 1.1 * 100) + '%';
      $('lvWalk').classList.toggle('on', V.moving);
      calibRaf = requestAnimationFrame(live);
    };
    cancelAnimationFrame(calibRaf); live();
    V.onJump = () => flash('lvJump'); V.onSiu = () => { flash('lvSiu'); $('calibPanda').src = 'assets/jumpatk.png'; setTimeout(() => $('calibPanda').src = 'assets/yell.png', 500); };
  }
  function flash(id) { const el = $(id); el.classList.add('on'); setTimeout(() => el.classList.remove('on'), 450); }
  $('calibStart').addEventListener('click', async () => {
    $('calibStart').classList.add('hidden'); $('calibSkip').classList.add('hidden');
    $('calibMsg').textContent = I.t('calibQuiet');
    const quiet = await V.record(1600);
    $('calibMsg').textContent = I.t('calibLoud'); $('calibPanda').src = 'assets/yell.png';
    const loud = await V.record(2600);
    const c = V.applyCalibration(quiet, loud);
    S.calib = { floor: c.floor, peak: c.peak }; save();
    $('calibMsg').textContent = I.t('calibDone');
    $('calibOk').classList.remove('hidden');
    Au.play('pickup');
  });
  $('calibSkip').addEventListener('click', () => { V.floorDb = -58; V.peakDb = -14; S.calib = { floor: -58, peak: -14 }; save(); endCalib(); });
  $('calibOk').addEventListener('click', endCalib);
  function endCalib() { cancelAnimationFrame(calibRaf); bindVoiceToGame(); Au.play('ui'); if (calibThenMap) afterMode(); else show('settingsScr'); }
  function bindVoiceToGame() {
    V.onJump = (L) => { if (G.state === 'play' && G.mode === 'voice') G.queueJump(L); };
    V.onSiu = () => { if (G.state === 'play' && G.mode === 'voice') G.siu(); };
    V.onSiuLong = () => { if (G.state === 'play' && G.mode === 'voice') G.siuBurst(); };
  }
  V.onState = (ok, err) => {   // mic lost or refused later (e.g. on resume): switch to TAP so the game stays playable
    if (ok || G.mode !== 'voice') return;
    setMode('tap'); toast('🎤 ' + I.t('micToTap'), 4000); if (G.state === 'play') G.hud();
  };
  /* v50: "Turn on the mic?" — our own explanation BEFORE the system permission prompt; if refused, a button to open
     Settings (apps) or how-to text (web), and TAP mode as the way out. Microphone only: no speech recognition. */
  function micPop(kind) {
    return new Promise(res => {
      const ask = kind === 'ask', yes = $('micYes'), tap = $('micTap');
      $('micIcon').textContent = ask ? '🎤' : '🔇';
      $('micTitle').textContent = I.t(ask ? 'micAskT' : 'micDenT');
      $('micBody').textContent = I.t(ask ? 'micAskB' : isNative() ? 'micDenB' : 'micDenWeb');
      yes.textContent = I.t(ask ? 'micAskYes' : 'micOpenSet');
      yes.classList.toggle('hidden', !ask && !isNative());
      tap.textContent = I.t('micUseTap');
      $('micPop').classList.remove('hidden');
      const done = v => { $('micPop').classList.add('hidden'); yes.onclick = tap.onclick = null; res(v); };
      yes.onclick = () => { Au.play('ui'); if (!ask) native({ cmd: 'openSettings' }); done(ask ? 'yes' : 'settings'); };
      tap.onclick = () => { Au.play('ui'); done('tap'); };
    });
  }
  async function ensureMic() {
    if (V.running) return true;
    if (!S.micOk && (await micPop('ask')) !== 'yes') return false;
    const ok = await V.start();
    S.micOk = ok; save();
    if (!ok) await micPop('denied');
    return ok;
  }
  bindVoiceToGame();

  /* ---------------- level map ---------------- */
  function showMap() {
    G.quit(); G.state = 'menu';
    if (G.mode === 'voice') V.stop();
    renderMap(); show('map');
  }
  const gradeOf = (v) => v >= 900 ? 'S' : v >= 750 ? 'A' : v >= 550 ? 'B' : 'C';
  function totalStars() { let n = 0; const st = prog().stars; for (const k in st) n += st[k]; return n; }
  function renderMap() {
    rollDaily();
    $('accBadge').textContent = account === 'dev' ? '⚡ ' + I.t('dev') : gcPlayer ? '🎮 ' + gcPlayer.name : '👤 ' + I.t('guestBadge');
    $('accBadge').classList.toggle('dev', account === 'dev');
    $('streakBadge').textContent = '🔥 ' + streakNow() + ' ' + I.t('streak');
    $('starBadge').textContent = '★ ' + totalStars() + '/' + TOTAL * 5 + ' · 🏆 ' + nf(modeTotal(G.mode));
    $('modeToggle').textContent = (G.mode === 'voice' ? '🎤 ' + I.t('voice') : '👆 ' + I.t('tap')) + ' ⇄';
    const un = unlocked();
    if (!mapWorld) mapWorld = account === 'dev' ? 1 : Math.min(WORLDS, Math.ceil(Math.min(un, TOTAL) / PERW));
    const w = mapWorld, wStars = (() => { let t = 0; for (let n = (w - 1) * PERW + 1; n <= w * PERW; n++) t += prog().stars[n] || 0; return t; })();
    $('worldName').textContent = I.t('world') + ' ' + w + ' · ' + I.worldName(w);
    $('worldStars').textContent = '★ ' + wStars + '/' + PERW * 5;
    $('worldPrev').disabled = w <= 1; $('worldNext').disabled = w >= WORLDS;
    $('worldDots').innerHTML = Array.from({ length: WORLDS }, (_, i) => '<i class="' + (i + 1 === w ? 'on' : '') + ((i * PERW + 1) > un ? ' lk' : '') + '"></i>').join('');
    const grid = $('levelGrid'); grid.innerHTML = '';
    for (let n = (w - 1) * PERW + 1; n <= w * PERW; n++) {
      const cfg = LV.LEVELS[n], b = document.createElement('button');
      const st = prog().stars[n] || 0, locked = n > un;
      b.className = 'lvl' + (locked ? ' locked' : '') + (cfg.bonus ? ' bonus' : '') + (cfg.boss ? ' boss' : '') + (cfg.hard && !cfg.boss && !locked ? ' hard' : '') + (!locked && n === un && account === 'guest' && !st ? ' next' : '');
      b.innerHTML = '<div class="num">' + (locked ? '🔒' : (cfg.bonus ? '★' : cfg.boss ? '👹' : n)) + '</div><span class="nm">' + I.tileName(n, cfg) + '</span><div class="stars">' +
        [0, 1, 2, 3, 4].map(i => i < st ? '<b>★</b>' : '☆').join('') + '</div>' + (() => { const v = prog().rt[G.mode][n]; return v && !locked ? '<i class="lvGrade g' + gradeOf(v) + '">' + gradeOf(v) + '</i>' : ''; })();
      b.addEventListener('click', () => { if (locked) { Au.play('noAmmo'); toast(I.t('locked')); return; } Au.play('ui'); startLevel(n); });
      grid.appendChild(b);
    }
  }
  $('worldPrev').addEventListener('click', () => { if (mapWorld > 1) { mapWorld--; Au.play('ui'); renderMap(); } });
  $('worldNext').addEventListener('click', () => { if (mapWorld < WORLDS) { mapWorld++; Au.play('ui'); renderMap(); } });
  $('modeToggle').addEventListener('click', () => { Au.play('ui'); showMode(); });
  if (ED) $('modeToggle').classList.add('hidden');
  $('accountBtn').addEventListener('click', () => { Au.play('ui'); showAccount(); });

  /* ---------------- play ---------------- */
  let currentLevel = 1;
  async function startLevel(n) {
    currentLevel = n; mapWorld = Math.ceil(n / PERW); endless = 0; coinsPaid = 0; chestsThisRun = 0; pxUsed = {}; $('toast').classList.add('hidden');
    if (G.mode === 'voice' && !V.running) { const ok = await ensureMic(); if (!ok) { toast(I.t('micToTap'), 4000); setMode('tap'); } }
    if (window.PYStory && PYStory.hasStory(n)) await PYStory.story(n);   // v63: story panels, first play only
    bindVoiceToGame();
    G.account = account;
    G.start(n, { boost: takeBoost(LV.LEVELS[n]) });
    show(null);
    G.hud();
    if (window.PYRecon && PYRecon.has(n)) { G.state = 'recon'; await PYRecon.show(n); if (G.state === 'recon') G.state = 'play'; }   // v65
    if (n <= 3) { GUIDE_MS = [0, 12000, 8000, 5000][n]; showGuide(); } else hideGuide();
  }

  /* ---------------- jump guide (levels 1–3) — the game keeps running underneath. v65: shorter, 12 s → 8 s → 5 s ---------------- */
  let GUIDE_MS = 12000;
  let guideLeft = 0, guideLast = 0, guideRaf = 0;
  function showGuide() {
    const voice = G.mode === 'voice';
    $('guide').classList.toggle('voice', voice);
    $('gTitle').textContent = I.t('g_title');
    $('gSteps').innerHTML = I.t(voice ? 'g_voice' : 'g_tap').map(x => '<li>' + x + '</li>').join('');
    $('gTag').textContent = I.t('g_tag');
    guideLeft = GUIDE_MS; guideLast = performance.now();
    $('guide').classList.remove('hidden'); $('guide').style.visibility = '';
    cancelAnimationFrame(guideRaf); guideTick();
  }
  function guideTick() {
    const now = performance.now(), dt = Math.min(100, now - guideLast); guideLast = now;
    if (G.state === 'play') guideLeft -= dt;               // time freezes while paused
    else if (G.state !== 'paused') { hideGuide(); return; }  // level ended / quit
    if (guideLeft <= 0) { hideGuide(); return; }
    $('guide').style.visibility = G.state === 'paused' ? 'hidden' : '';
    $('gFill').style.width = (guideLeft / GUIDE_MS * 100).toFixed(1) + '%';
    $('gTime').textContent = I.t('g_left', { s: Math.ceil(guideLeft / 1000) });
    guideRaf = requestAnimationFrame(guideTick);
  }
  function hideGuide() { cancelAnimationFrame(guideRaf); $('guide').classList.add('hidden'); }
  $('gClose').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); Au.play('ui'); hideGuide(); });
  G.on.hud = () => { };
  G.on.kill = () => { S.totals.kills++; dailyProgress('kills', 1); if (G.stats.combo > S.totals.bestCombo) S.totals.bestCombo = G.stats.combo; dailyProgress('combo', G.stats.combo, true); };
  G.on.coin = () => { S.totals.coins++; dailyProgress('coins', 1); };

  G.on.clear = (r) => {
    // Progress (levels are independent; nothing carries over)
    const pr = prog(); if (window.PYMood) PYMood.result(true);
    pr.stars[r.level] = Math.max(pr.stars[r.level] || 0, r.stars);
    pr.best[r.level] = Math.max(pr.best[r.level] || 0, r.score);
    const m = G.mode, prevRt = pr.rt[m][r.level] || 0, newBest = r.rating > prevRt;
    if (newBest) pr.rt[m][r.level] = r.rating;
    const tot = modeTotal(m);
    if (account === 'guest') S.guest.unlocked = Math.max(S.guest.unlocked, Math.min(TOTAL, r.level + 1));
    S.totals.clears++; S.totals.yell = Math.max(S.totals.yell, r.yell);
    if (r.damage === 0) dailyProgress('nodmg', 1);
    const earned = earn((r.coins - coinsPaid) * 5 + r.stars * 15);
    S.adCount++;
    save();
    touchStreak(); levelMilestone(r.level);
    lastResult = r;
    // Duolingo-style celebration
    $('clearScore').textContent = '0';
    $('nextBtn').classList.toggle('hidden', r.level >= TOTAL);
    $('starReq').textContent = '★ ' + I.t('star1') + ' · ★ ' + I.t('star2') + ' · ★ ' + I.t('star3') + ' · ★ ' + I.t('star4') + ' · ★ ' + I.t('star5');
    const stats = [[I.t('matchScore'), nf(r.score)], [I.t('kills'), r.kills + '/' + r.total], [I.t('combo'), '×' + r.maxCombo], [I.t('time'), Math.round(r.time / 60) + 's']];
    if (G.mode === 'voice') stats.push([I.t('yell'), r.yell + '%']);
    if (earned) stats.push(['🪙', '+' + earned]);
    if (chestsThisRun) stats.push(['🎁 ' + I.t('chestsW'), '×' + chestsThisRun]);
    $('clearStats').innerHTML = stats.map(s => '<div class="stat"><b>' + s[1] + '</b><span>' + s[0] + '</span></div>').join('');
    document.querySelectorAll('#starRow .st').forEach(s => s.classList.remove('on'));
    show('clearScr');
    FX.celebrate(4.5);
    r.starFlags.forEach((on, i) => { if (on) setTimeout(() => { document.querySelectorAll('#starRow .st')[i].classList.add('on'); Au.play('star', i); G.haptic('light'); }, 450 + i * 420); });
    countUp($('clearScore'), r.rating, 1400);
    $('clearGrade').textContent = r.grade; $('clearGrade').className = 'grade g' + r.grade;
    $('clearParts').innerHTML = ['kills', 'lives', 'speed', 'combo', 'skill'].map(k => {
      const mx = { kills: 400, lives: 200, speed: 150, combo: 150, skill: 100 }[k], v = r.parts[k];
      return '<div class="pt"><i style="width:' + Math.round(v / mx * 100) + '%"></i><span>' + I.t('part_' + k) + '</span><b>' + v + '/' + mx + '</b></div>';
    }).join('');
    $('clearTotal').innerHTML = I.t('totalLine', { m: modeLbl(m), t: nf(tot), r: rankName(tot) }) + '<small>' + nextRankText(tot) + (newBest && prevRt ? ' · +' + (r.rating - prevRt) : '') + '</small>';
    $('clearAssist').classList.toggle('hidden', !r.assisted);
    if (newBest && prevRt) setTimeout(() => toast(I.t('newRating'), 1800), 1800);
    if (rankOf(tot) > rankOf(tot - (r.rating - prevRt) * (newBest ? 1 : 0))) setTimeout(() => { FX.celebrate(3); toast('🏆 ' + rankName(tot) + '!', 2600); Au.play('star', 2); }, 2600);
    if (account === 'guest') submitScores();
    if (S.totals.clears >= 3 && !S.totals.reviewAsked && isNative()) { S.totals.reviewAsked = true; save(); setTimeout(() => native({ cmd: 'review' }), 3500); }
  };
  G.on.over = (r) => {
    lastResult = r; if (window.PYMood) PYMood.result(false); if (window.PYRecon && !G.endless) PYRecon.lost(G.level);
    const tips = I.t('goTip');
    $('overTip').textContent = tips[Math.floor(Math.random() * tips.length)];
    const earned = earn((r.coins - coinsPaid) * 5); coinsPaid = r.coins;   // a revive must not pay the same coins twice
    if (!G.revived) S.adCount++;
    let stats = [[I.t('score'), r.score], [I.t('kills'), r.kills + '/' + r.total]];
    if (r.endless) {
      S.endlessM[G.mode] = Math.max(S.endlessM[G.mode] || 0, r.endless);
      const best = r.score > (S.endlessScore || 0); S.endlessBest = Math.max(S.endlessBest, r.endless); S.endlessScore = Math.max(S.endlessScore || 0, r.score);
      stats = [[I.t('score'), r.score], [I.t('stageW'), r.endless], [I.t('bestStage'), S.endlessBest]];
      if (chestsThisRun) stats.push(['🎁', '×' + chestsThisRun]);
      if (best && r.score > 0) setTimeout(() => toast(I.t('endlessNew'), 2200), 900);
    }
    if (earned) stats.push(['🪙', '+' + earned]);
    save();
    if (r.endless) submitScores();
    $('overTitle').textContent = I.t(r.endless ? 'endlessOver' : 'gameOver');
    $('overShareBtn').classList.toggle('hidden', !(r.endless > 1));   // brag about a long Endless run
    $('overStats').innerHTML = stats.map(s => '<div class="stat"><b>' + s[1] + '</b><span>' + s[0] + '</span></div>').join('');
    setupContinue();
    show('overScr');
    FX.sadRain(3.5);
  };
  let lastResult = null;
  function countUp(el, to, ms) { const t0 = performance.now(); const step = (t) => { const k = Math.min(1, (t - t0) / ms); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }

  // Interstitial ads (iOS app only, never with No Ads) are shown only between levels, never during play.
  $('nextBtn').addEventListener('click', () => { Au.play('ui'); maybeAd(() => { if (currentLevel < TOTAL && currentLevel + 1 <= unlocked()) startLevel(currentLevel + 1); else showMap(); }); });
  $('replayBtn').addEventListener('click', () => { Au.play('ui'); maybeAd(() => startLevel(currentLevel)); });
  $('retryBtn').addEventListener('click', () => { Au.play('ui'); maybeAd(() => { if (lastResult && lastResult.endless) startEndless(1); else startLevel(currentLevel); }); });
  $('clearMapBtn').addEventListener('click', () => { Au.play('ui'); maybeAd(showMap); });
  $('overMapBtn').addEventListener('click', () => { Au.play('ui'); maybeAd(showMap); });

  /* pause */
  function pauseGame() { if (G.state !== 'play') return; G.pause(); renderPx(); show('pauseScr'); }
  // v60: react on pointerdown — on iPhone a 'click' is never fired if the finger moves a little (touchmove is blocked
  // during play) or while another finger holds a control, so the pause button seemed dead.
  function tapBtn(id, fn) { $(id).addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fn(); }); }
  tapBtn('pauseBtn', () => { Au.play('ui'); pauseGame(); });
  $('resumeBtn').addEventListener('click', () => { Au.play('ui'); show(null); G.resume(); });
  $('restartBtn').addEventListener('click', () => { Au.play('ui'); if (endless) startEndless(1); else startLevel(currentLevel); });
  $('mapBtn').addEventListener('click', () => { Au.play('ui'); showMap(); });
  tapBtn('ghostBtn', () => { G.toggleInvisible(); $('ghostBtn').classList.toggle('on', !!(G.p && G.p.invisible)); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
  window.PandaNative = window.PandaNative || {};
  window.PandaNative.onPause = () => pauseGame();
  window.PandaNative.onShareDone = (ok) => { if (ok) toast('✓'); };
  // Android Back button: pause during a level, otherwise go back one screen; false on Home = leave the app.
  window.PandaNative.onBack = () => {
    if (window.PYStory && PYStory.closeStory()) return true;
    const vis = SCREENS.find(s => !$(s).classList.contains('hidden'));
    const click = (id) => { const b = $(id); if (b) b.click(); return true; };
    if (!vis) { if (G.state === 'play') { pauseGame(); return true; } return false; }
    switch (vis) {
      case 'splash': return false;
      case 'pauseScr': return click('resumeBtn');
      case 'settingsScr': return click('settingsClose');
      case 'shopScr': return click('shopClose');
      case 'infoScr': return click('infoClose');
      case 'gcGate': return click('gcGateBack');
      case 'map': return click('homeBtn');
      default: goHome(); return true;
    }
  };

  /* ---------------- settings ---------------- */
  let settingsFrom = 'map';
  function showSettings(from) {
    settingsFrom = from;
    const tg = (id, on) => { $(id).classList.toggle('on', on); $(id).textContent = on ? I.t('on') : I.t('off'); };
    tg('setSfx', S.sfx); tg('setMusic', S.music); tg('setVibe', S.vibrate);
    $('setSens').value = S.sens;
    show('settingsScr');
  }
  $('settingsBtn').addEventListener('click', () => { Au.play('ui'); showSettings('map'); });
  $('pSettingsBtn').addEventListener('click', () => { Au.play('ui'); showSettings('pauseScr'); });
  $('setSfx').addEventListener('click', () => { S.sfx = !S.sfx; Au.setSfx(S.sfx); save(); showSettings(settingsFrom); Au.play('ui'); });
  $('setMusic').addEventListener('click', () => { S.music = !S.music; Au.setMusic(S.music && G.mode !== 'voice'); save(); showSettings(settingsFrom); Au.play('ui'); });
  $('setVibe').addEventListener('click', () => { S.vibrate = !S.vibrate; G.settings.vibrate = S.vibrate; save(); showSettings(settingsFrom); G.haptic('medium'); });
  $('setSens').addEventListener('input', () => { S.sens = parseFloat($('setSens').value); V.sensitivity = S.sens; save(); });
  $('recalibBtn').addEventListener('click', async () => { Au.play('ui'); const ok = await ensureMic(); if (!ok) return; showCalib(false); });
  $('settingsClose').addEventListener('click', () => { Au.play('ui'); if (G.mode !== 'voice' && settingsFrom === 'map') V.stop(); if (settingsFrom === 'pauseScr') show('pauseScr'); else if (settingsFrom === 'splash') goHome(); else showMap(); });

  /* ---------------- records & daily mission (retention) ---------------- */
  let infoFrom = 'map';
  function showRecords(from) {
    infoFrom = from || 'map';
    let c = 0; for (const k in prog().stars) if (prog().stars[k] > 0) c++;
    $('infoImg').src = 'assets/stance.png';
    $('infoTitle').textContent = I.t('records');
    $('infoBody').textContent = I.t('recordsBody', { c, tl: TOTAL, ts: TOTAL * 5, st: totalStars(), k: S.totals.kills, bc: S.totals.bestCombo, y: S.totals.yell, sd: streakNow() }) +
      I.t('recordsTotals', { v: nf(modeTotal('voice')), rv: rankName(modeTotal('voice')), t: nf(modeTotal('tap')), rtap: rankName(modeTotal('tap')), ev: S.endlessBest || 0, es: nf(S.endlessScore || 0) }) + '\n\n⚖️ ' + I.t('fairHint') + '\n🥷 ' + I.t('secretsW') + ': ' + G.secretBadge();
    show('infoScr');
  }
  $('recordsBtn').addEventListener('click', () => { Au.play('ui'); showRecords('map'); });
  $('dailyBtn').addEventListener('click', () => {
    Au.play('ui'); rollDaily(); infoFrom = 'map';
    const d = S.daily;
    $('infoImg').src = d.done ? 'assets/cheer.png' : 'assets/thinking.png';
    $('infoImg').onerror = () => { $('infoImg').src = 'assets/ready.png'; };
    $('infoTitle').textContent = I.t('dailyTitle');
    $('infoBody').textContent = I.mission(d.k, d.n) + '\n' + (d.done ? '✅ ' + I.t('done') : Math.min(d.prog, d.n) + ' / ' + d.n) + '\n\n🔥 ' + streakNow() + ' ' + I.t('streak');
    show('infoScr');
    if (d.done) FX.celebrate(1.5);
  });
  $('infoClose').addEventListener('click', () => { Au.play('ui'); if (infoFrom === 'splash') goHome(); else showMap(); });
  function rollDaily() {
    const day = today();
    if (S.daily.day === day) return;
    let h = 0; for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const opts = [['kills', 15], ['kills', 25], ['combo', 4], ['combo', 5], ['nodmg', 1], ['coins', 30]];
    const o = opts[h % opts.length];
    S.daily = { day, k: o[0], n: o[1], prog: 0, done: false }; save();
  }
  function dailyProgress(kind, v, isMax) {
    rollDaily();
    const d = S.daily; if (d.done || d.k !== kind) return;
    d.prog = isMax ? Math.max(d.prog, v) : d.prog + v;
    if (d.prog >= d.n) {
      d.done = true;
      const c = earn(150);                                // the daily streak itself now counts days played (see touchStreak)
      FX.banner('✅ ' + I.t('done'), '#ff9600', c ? I.t('dailyCoins', { n: c }) : I.t('dailyTitle'), 120); Au.play('lucky');
    }
    save();
  }

  /* ---------------- share score card (viral loop) ---------------- */
  function makeCard(r) {
    const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1350; const x = cv.getContext('2d');
    x.fillStyle = '#111'; x.fillRect(0, 0, 1080, 1350);
    x.fillStyle = '#fff'; x.fillRect(28, 28, 1024, 1294);
    x.fillStyle = '#d71920'; x.fillRect(28, 28, 1024, 22);
    // diagonal speed stripes
    x.fillStyle = '#f4f4f4'; for (let i = -1400; i < 1400; i += 70) { x.beginPath(); x.moveTo(i, 1350); x.lineTo(i + 30, 1350); x.lineTo(i + 1380, 0); x.lineTo(i + 1350, 0); x.fill(); }
    const logo = Art.images.title_logo, cheer = Art.images.cheer;
    if (logo && logo.naturalWidth) x.drawImage(logo, 540 - 330, 70, 660, 660 * logo.naturalHeight / logo.naturalWidth);
    if (cheer && cheer.naturalWidth) { const h = 380, w = h * cheer.naturalWidth / cheer.naturalHeight; x.drawImage(cheer, 540 - w / 2, 330, w, h); }
    x.textAlign = 'center';
    const m = G.mode, tot = modeTotal(m), cfg = LV.LEVELS[r.level];
    // mode ribbon (Voice and Tap have separate leaderboards)
    x.fillStyle = m === 'voice' ? '#d71920' : '#111'; x.fillRect(28, 64, 182, 56);
    x.fillStyle = '#fff'; x.font = '900 27px Arial Black, Arial'; x.fillText(modeLbl(m), 119, 102);
    x.fillStyle = '#111'; x.font = '900 46px Arial Black, Arial';
    x.fillText(r.endless ? '♾ ENDLESS · STAGE ' + r.endless : ((cfg && cfg.bonus) ? 'BONUS LEVEL' : 'LEVEL ' + r.level) + (r.win ? ' CLEAR!' : ''), 540, 780);
    if (r.endless) {
      x.fillStyle = '#d71920'; x.font = '900 150px Arial Black, Arial'; x.fillText(String(r.endless), 540, 960);
      x.fillStyle = '#111'; x.font = '900 40px Arial Black, Arial'; x.fillText(nf(r.score) + ' PTS', 540, 1030);
    } else {
      x.font = '900 72px Arial'; x.fillStyle = '#ffbf00';
      x.fillText([0, 1, 2, 3, 4].map(i => r.starFlags[i] ? '★' : '☆').join(' '), 540, 855);
      // grade badge + rating
      const gc = { S: '#ffbf00', A: '#d71920', B: '#1f6fd1', C: '#777' }[r.grade] || '#777';
      x.fillStyle = gc; x.beginPath(); x.arc(250, 950, 82, 0, 7); x.fill(); x.lineWidth = 8; x.strokeStyle = '#111'; x.stroke();
      x.fillStyle = '#fff'; x.font = '900 110px Arial Black, Arial'; x.fillText(r.grade, 250, 990);
      x.fillStyle = '#d71920'; x.font = '900 128px Arial Black, Arial'; x.fillText(String(r.rating), 620, 990);
      x.fillStyle = '#111'; x.font = '900 34px Arial Black, Arial'; x.fillText('/ 1000', 860, 990);
    }
    const st = [['🏆 ' + m.toUpperCase() + ' TOTAL', nf(tot)], ['RANK', rankName(tot)], ['BEST COMBO', '×' + r.maxCombo]];
    st.forEach((a, i) => { const cx = 220 + i * 320; x.fillStyle = '#fff'; x.fillRect(cx - 145, 1060, 290, 120); x.strokeStyle = '#111'; x.lineWidth = 5; x.strokeRect(cx - 145, 1060, 290, 120); x.fillStyle = '#555'; x.font = 'bold 24px Arial'; x.fillText(a[0], cx, 1100); x.fillStyle = '#111'; x.font = '900 40px Arial Black, Arial'; x.fillText(a[1], cx, 1155); });
    x.fillStyle = '#111'; x.font = '900 46px Arial Black, Arial'; x.fillText('CAN YOU BEAT ME? 🐼', 540, 1235);
    const se = seasonText();
    x.fillStyle = '#d71920'; x.font = '900 28px Arial'; x.fillText(se ? se.replace(/ —.*$/, '') : '#PandaGo  #SIUUU  #ShoutOrTap', 540, 1285);
    return cv;
  }
  async function share() {
    if (!lastResult) return;
    const r = lastResult, tot = modeTotal(G.mode), ml = G.mode === 'voice' ? 'VOICE' : 'TAP';
    const text0 = r.endless ? I.t('shareText', { s: nf(r.score), l: '♾ ' + r.endless })
      : I.t('shareRate', { g: r.grade, r: r.rating, l: r.level, m: ml, t: nf(tot), k: rankName(tot) });
    const text = text0 + (G.secrets.length ? '\n🥷 ' + G.secretBadge() + ' #PandaGoSecret' : '');
    const cv = makeCard(lastResult);
    if (isNative()) { native({ cmd: 'share', text, image: cv.toDataURL('image/png') }); return; }
    try {
      const blob = await new Promise(res => cv.toBlob(res, 'image/png'));
      const file = new File([blob], 'PandaGo_Score.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text, title: 'Panda Go' }); return; }
      const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'PandaGo_Score.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
      if (navigator.clipboard) await navigator.clipboard.writeText(text).catch(() => { });
      toast('✓ PNG');
    } catch (e) { if (navigator.share) navigator.share({ text }).catch(() => { }); }
  }
  $('shareBtn').addEventListener('click', () => { Au.play('ui'); share(); });
  $('overShareBtn').addEventListener('click', () => { Au.play('ui'); share(); });

  /* ---------------- touch controls (multi-touch) ---------------- */
  function hold(id, on, off) {
    const el = $(id);
    const down = (e) => { e.preventDefault(); el.classList.add('on'); try { el.setPointerCapture(e.pointerId); } catch (x) { } on(); };
    const up = (e) => { el.classList.remove('on'); off && off(); };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  hold('ctlLeft', () => G.input.left = true, () => G.input.left = false);
  hold('ctlRight', () => G.input.right = true, () => G.input.right = false);
  hold('ctlRun', () => G.input.run = true, () => G.input.run = false);
  hold('ctlJump', () => { G.input.jump = true; G.queueJump(1); G.jumpTap(); }, () => G.input.jump = false);
  let siuHold = null;
  hold('ctlSiu', () => { G.siu(); clearTimeout(siuHold); siuHold = setTimeout(() => G.siuBurst(), 420); }, () => clearTimeout(siuHold));

  /* Secrets on the game area (none of them has a button or a tutorial):
     · tap Siu's body while Siu stands still → poke (Siu sulks; 3 pokes: turns away)
     · no weapon left: a tap punches
     · swipe down → crouch (keep the finger down: prone; lift it: stand up)
     · two fingers, double tap → Kawarimi (log substitution) */
  const touches = new Map();
  let lastTwoTap = 0;
  $('game').addEventListener('pointerdown', (e) => {
    if (G.state !== 'play' || !G.p || G.p.dead) return;
    try { $('game').setPointerCapture(e.pointerId); } catch (x) { }
    const now = performance.now();
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY, t: now, low: false });
    if (touches.size === 2) {
      const [a, b] = [...touches.values()];
      if (Math.abs(a.t - b.t) < 220) { if (now - lastTwoTap < 450) { lastTwoTap = 0; G.swap(); } else lastTwoTap = now; }
      return;
    }
    if (touches.size > 1) return;
    const r = $('game').getBoundingClientRect();
    if (G.X && G.X.poke((e.clientX - r.left - G.ox) / G.scale + Math.round(G.cam.x), (e.clientY - r.top - G.oy) / G.scale)) return;
    if (!G.p.sword && G.p.ammo === 0) G.siu();
  });
  $('game').addEventListener('pointermove', (e) => {
    const tc = touches.get(e.pointerId); if (!tc) return;
    tc.dy = e.clientY - tc.y;
    if (touches.size >= 3) {
      return;
    }
    if (touches.size === 1 && !tc.low && tc.dy > 34 && Math.abs(e.clientX - tc.x) < tc.dy) { tc.low = true; G.input.down = true; }
  });
  const swipeEnd = (e) => { const tc = touches.get(e.pointerId); if (!tc) return; if (tc.low) G.input.down = false; touches.delete(e.pointerId); };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => $('game').addEventListener(t, swipeEnd));

  /* keyboard (macOS Safari / iPad keyboard) */
  const held = new Set();
  window.addEventListener('keydown', (e) => {
    if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (!e.repeat && G.state === 'play') {   // secret key pair: Q+E = Kawarimi
      if ((k === 'q' && held.has('e')) || (k === 'e' && held.has('q'))) G.swap();
    }
    held.add(k);
    if (k === 'arrowleft' || k === 'a') G.input.left = true;
    else if (k === 'arrowright' || k === 'd') G.input.right = true;
    else if (k === 'shift' || k === 'l') G.input.run = true;
    else if (k === ' ' || k === 'arrowup' || k === 'w') { if (!e.repeat) { G.input.jump = true; G.queueJump(1); G.jumpTap(); } e.preventDefault(); }
    else if (k === 'arrowdown' || k === 's') { G.input.down = true; e.preventDefault(); }   // v63 secret: crouch / prone / roll
    else if (k === 'q' && !e.repeat) { if (G.state === 'play') G.siu(); }   // v63 secret: Q = SIU / punch
    else if ((k === 'j' || k === 'k' || k === 'enter' || k === 'x') && !e.repeat) { if (G.state === 'play') { G.siu(); clearTimeout(siuHold); siuHold = setTimeout(() => G.siuBurst(), 420); } }
    else if (k === 'escape' || k === 'p') { if (G.state === 'play') pauseGame(); else if (G.state === 'paused') { show(null); G.resume(); } }
    else if (k === 'i' && account === 'dev') G.toggleInvisible();
  });
  window.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase(); held.delete(k);
    if (k === 'arrowleft' || k === 'a') G.input.left = false;
    else if (k === 'arrowright' || k === 'd') G.input.right = false;
    else if (k === 'shift' || k === 'l') G.input.run = false;
    else if (k === 'j' || k === 'k' || k === 'enter' || k === 'x') clearTimeout(siuHold);
    else if (k === ' ' || k === 'arrowup' || k === 'w') G.input.jump = false;
    else if (k === 'arrowdown' || k === 's') G.input.down = false;
  });
  window.addEventListener('blur', () => { held.clear(); G.input.left = G.input.right = G.input.run = G.input.jump = G.input.down = false; });
  // Prevent iOS double-tap zoom & scroll bounce during play
  document.addEventListener('touchmove', e => { if (!$('touchControls').classList.contains('hidden')) e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', e => e.preventDefault());

  /* ================= SHOP · ENDLESS · CONTINUE · ADS · IAP (v40) ================= */
  const IAP_PREFIX = 'com.sonbin.pandago.';
  // v46 price ladder (US prices; the iOS app shows the App Store's localized price for each country):
  //   $0.99 entry offers (Starter Pack once, 1,000 coins) → $1.99 unlocks → $2.49 Endless (real money only, v49)
  //   → $2.99 No Ads → $5.99 VIP (all 4 unlocks: $9.46 → −37%)
  //   → $4.99 / $9.99 coin packs with +20% / +50% bonus. Non-consumables (nc) never grant coins, so Restore can't farm them.
  const PREMIUM = [
    { id: 'starter', ic: '🎁', price: '$0.99', once: true, grant: 1500, box: 1, skin: 'blue' },
    { id: 'vip', ic: '👑', price: '$5.99', nc: true, best: true, save: 37 },
    { id: 'noads', ic: '🚫', price: '$2.99', nc: true, hot: true },
    { id: 'endless', ic: '♾️', price: '$2.49', nc: true },
    { id: 'double', ic: '✖️2', price: '$1.99', nc: true },
    { id: 'skins', ic: '🎨', price: '$1.99', nc: true },
    { id: 'boosters', ic: '🧰', price: '$1.99', box: 3 },
    { id: 'coins1000', ic: '🪙', price: '$0.99', grant: 1000 },
    { id: 'coins6000', ic: '💰', price: '$4.99', grant: 6000, bonus: 20 },
    { id: 'coins15000', ic: '🏦', price: '$9.99', grant: 15000, bonus: 50, best: true },
  ];
  const VIP_HAS = ['noads', 'endless', 'double', 'skins'];
  const PRODUCT_IDS = PREMIUM.map(p => IAP_PREFIX + p.id);
  /* v66: SIU STORM charges, bought with coins only by players who already found the secret move.
     One is spent only when the level's own charges are used up. Emoji texts: the same in every language. */
  const STORM = { id: 'storm', ic: '🌪️', cost: 300 };
  G.useStormBank = () => { if (!((S.inv.storm || 0) > 0)) return false; S.inv.storm--; save(); return true; };
  const ITEMS = [{ id: 'heart', ic: '❤️', cost: 150 }, { id: 'ammo', ic: '✴️', cost: 100 }, { id: 'armor', ic: '🥋', cost: 200 }, { id: 'shield', ic: '🛡️', cost: 200 }, { id: 'sword', ic: '🗡️', cost: 250 }];
  const SKINS = [{ id: 'red', hex: null, cost: 0 }, { id: 'blue', hex: '#1e6fe8', cost: 500 }, { id: 'green', hex: '#1f8a3a', cost: 500 },
    { id: 'purple', hex: '#7b2fd0', cost: 800 }, { id: 'pink', hex: '#ff4d8d', cost: 800 }, { id: 'gold', hex: '#e0a800', cost: 2000 }];
  const TRAILS = [{ id: 'snow', cost: 400, css: 'linear-gradient(90deg,#fff,#a8dcff,#fff)' }, { id: 'fire', cost: 600, css: 'linear-gradient(90deg,#ffd000,#ff7a00,#d71920)' },
    { id: 'rainbow', cost: 1200, css: 'linear-gradient(90deg,red,orange,yellow,lime,cyan,blue,violet)' }];
  const prices = {};   // product id → localized price string from StoreKit
  const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  /** Owned: bought with coins, a verified App Store purchase, or part of the Style Pack (every headband + trail). */
  function has(id) {
    const vip = !!S.iap.vip;
    return !!(S.owned[id] || S.iap[id] || (vip && VIP_HAS.indexOf(id) >= 0) || (/^(skin|trail)_/.test(id) && (S.iap.skins || vip)));
  }
  let shopTab = 'premium', shopFrom = 'splash';

  function updateCoins(bump) {
    ['splashCoins', 'mapCoins', 'shopCoins'].forEach(id => { const el = $(id); if (!el) return; el.textContent = '🪙 ' + fmt(S.wallet); if (bump) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); } });
    $('endLock').classList.toggle('hidden', has('endless'));
    $('splashNoAds').classList.toggle('hidden', has('noads') || (isNative() && !adsOn()));
    bannerSync();
    $('noAdsPrice').textContent = prices.noads || '$2.99';
    const st = !S.starterDone && isNative();                         // one-time Starter Pack badge on the Shop button
    $('shopBadge').textContent = '🎁 ' + (prices.starter || '$0.99'); $('shopBadge').classList.toggle('hidden', !st);
  }
  /** Coins for gameplay (the tester account earns none: it is immortal and must not farm currency). */
  function earn(base) {
    if (account === 'dev' || base <= 0) return 0;
    const add = Math.round(base * (has('double') ? 2 : 1));
    S.wallet += add; updateCoins(true); return add;
  }
  function applyCosmetics() {
    if (S.skin !== 'red' && !has('skin_' + S.skin)) S.skin = 'red';
    const sk = SKINS.find(x => x.id === S.skin) || SKINS[0];
    Art.setSkin(sk.hex);
    if (S.trail && !has('trail_' + S.trail)) S.trail = '';
    G.trail = S.trail || '';
  }
  /** Boosters from the inventory, used once at the start of a level (not on bonus levels). */
  function takeBoost(cfg) {
    if (!S.autoBoost || (cfg && cfg.bonus)) return null;
    const b = {}, used = [];
    ITEMS.forEach(it => {
      if ((S.inv[it.id] || 0) <= 0) return;
      if (it.id === 'ammo' && cfg && cfg.ammo < 0) return;     // unlimited-shuriken level: keep the pack
      if (it.id === 'sword' && G.mode === 'voice') return;      // voice mode has no katana
      b[it.id] = 1; S.inv[it.id]--; used.push(it.ic);
    });
    if (!used.length) return null;
    save(); setTimeout(() => toast(I.t('boostUsed', { s: used.join(' ') }), 2200), 700);
    return b;
  }

  /* ---- Endless (v49): ONE non-stop run — no level breaks. Hearts, lives, shuriken, katana, armor, shield,
         coins, chests and score all carry on; the road just keeps coming, a little harder each stage. ---- */
  async function startEndless() {
    endless = 1; coinsPaid = 0; pxUsed = {}; chestsThisRun = 0;
    if (G.mode === 'voice' && !V.running) { const ok = await ensureMic(); if (!ok) { toast(I.t('micToTap'), 4000); setMode('tap'); } }
    bindVoiceToGame();
    G.account = account;
    G.start(0, { endless: 1, boost: takeBoost(null) });
    show(null); hideGuide(); G.hud();
  }
  /** A stage of the run was passed (the game keeps running): pay its coins, milestone gold every 10 stages. */
  G.on.endlessStage = (stage) => {
    endless = stage + 1;
    const earned = earn((G.stats.coins - coinsPaid) * 5 + 20 + 5 * stage); coinsPaid = G.stats.coins;
    S.endlessM[G.mode] = Math.max(S.endlessM[G.mode] || 0, stage);
    S.endlessBest = Math.max(S.endlessBest, stage); save();
    touchStreak();
    if (!endlessMilestone(stage) && earned) FX.text(G.p.x + 20, G.p.y - 40, '+' + earned + ' 🪙', '#c99a00', 18);
    Au.play('pickup');
  };
  const endlessReady = () => account === 'dev' || unlocked() >= 3;   // Endless starts at Level 3: clear Levels 1–2 first
  function openEndless() {
    Au.init(); Au.play('ui');
    if (!has('endless')) { toast(I.t('endlessLocked'), 2600); openShop('premium'); return; }
    if (!endlessReady()) { toast(I.t('endlessNeedL3'), 3000); return; }
    if ($('map').classList.contains('hidden')) { pendingEndless = true; showAccount(); } else startEndless(1);
  }
  $('splashEndless').addEventListener('click', openEndless);
  $('mapEndless').addEventListener('click', openEndless);

  /* ---- Continue after game over: free (No Ads), rewarded ad (iOS app), or coins ---- */
  const contCost = () => 200 * (G.revived + 1);
  function setupContinue() {
    const maxRev = endless ? 2 : 1, can = G.revived < maxRev && account !== 'dev';
    $('contBox').classList.toggle('hidden', !can);
    if (!can) return;
    const free = has('noads') && G.revived === 0;
    $('contFree').classList.toggle('hidden', !free);
    $('contFree').textContent = I.t('continueFree');
    $('contAd').classList.toggle('hidden', !adsOn() || free);
    $('contAd').textContent = I.t('continueAd');
    $('contCoins').textContent = I.t('continueCoins', { n: contCost() });
    $('contCoins').classList.toggle('ghost', S.wallet < contCost());
  }
  function doRevive() {
    FX.clear();
    if (!G.revive()) return;
    if (G.mode === 'voice' && !V.running) V.start();
    bindVoiceToGame(); show(null); G.hud(); Au.play('lucky');
  }
  $('contFree').addEventListener('click', () => { if (has('noads') && G.revived === 0) doRevive(); });
  $('contAd').addEventListener('click', () => { Au.play('ui'); showAd('rewarded', (ok) => { if (ok) doRevive(); else toast(I.t('adFail')); }); });
  $('contCoins').addEventListener('click', () => {
    const c = contCost();
    if (S.wallet < c) { Au.play('noAmmo'); toast(I.t('notEnough')); return; }
    S.wallet -= c; save(); updateCoins(true); doRevive();
  });

  /* ---- Ads (AdMob in the iOS app; the web build shows none) ---- */
  let adSeq = 0; const adCbs = {};
  function showAd(kind, cb) {
    if (!adsOn()) { cb(false); return; }
    const id = ++adSeq, veil = document.createElement('div');
    veil.className = 'adVeil'; veil.textContent = kind === 'rewarded' ? I.t('adLoading') : I.t('adBreak'); document.body.appendChild(veil);
    let t = 0;
    const done = (ok) => { if (!adCbs[id]) return; delete adCbs[id]; clearTimeout(t); veil.remove(); cb(!!ok); };
    t = setTimeout(() => done(false), 90000);
    adCbs[id] = done;
    native({ cmd: 'ad', kind, id });
  }
  function maybeAd(then) {
    if (!adsOn() || has('noads') || account === 'dev' || S.totals.clears < 3 || S.adCount < 3) { then(); return; }
    S.adCount = 0; save();
    showAd('interstitial', () => then());
  }

  /* ---- In-app purchases (StoreKit 2 in the iOS app) ---- */
  function grantIAP(pid) {
    const P = PREMIUM.find(x => x.id === pid); if (!P) return;
    if (P.grant) S.wallet += P.grant;
    if (P.box) ITEMS.forEach(it => { S.inv[it.id] = (S.inv[it.id] || 0) + P.box; });
    if (P.skin) { S.owned['skin_' + P.skin] = true; if (S.skin === 'red') S.skin = P.skin; }
    if (P.once) S.starterDone = true;
    if (P.nc) S.iap[pid] = true;
    if ((pid === 'skins' || pid === 'vip') && (S.skin === 'red' || S.skin === 'blue')) S.skin = 'gold';
    save(); applyCosmetics(); updateCoins(true);
  }
  function celebrateBuy() { FX.celebrate(1.6); Au.play('lucky'); G.haptic('success'); toast('🎉 ' + I.t('bought'), 1800); }
  window.PandaNative.onProducts = (list) => { (list || []).forEach(p => { prices[String(p.id).replace(IAP_PREFIX, '')] = p.price; }); updateCoins(); if (!$('shopScr').classList.contains('hidden')) renderShop(); };
  window.PandaNative.onIAP = (res) => {
    const pid = String(res && res.id || '').replace(IAP_PREFIX, '');
    if (res && res.ok) { grantIAP(pid); celebrateBuy(); }
    else if (res && res.err && res.err !== 'cancelled') toast('⚠️ ' + res.err, 3000);
    if (!$('shopScr').classList.contains('hidden')) renderShop();
  };
  window.PandaNative.onEntitlements = (ids, restored) => {
    const keep = {}; (ids || []).forEach(id => { keep[String(id).replace(IAP_PREFIX, '')] = true; });
    S.iap = keep; save(); applyCosmetics(); updateCoins();
    if (restored) toast('✓ ' + I.t('restored'), 2200);
    if (!$('shopScr').classList.contains('hidden')) renderShop();
  };
  window.PandaNative.onAd = (id, ok) => { if (adCbs[id]) adCbs[id](ok); };

  /* ---- Shop screen ---- */
  function openShop(tab, from) {
    Au.init();
    shopFrom = from || (!$('map').classList.contains('hidden') ? 'map' : !$('overScr').classList.contains('hidden') ? 'overScr' : 'splash');
    if (tab) shopTab = tab;
    if (isNative() && PRODUCT_IDS.some(id => !prices[id.replace(IAP_PREFIX, '')])) native({ cmd: 'products', ids: PRODUCT_IDS });   // v61: retry prices missed at launch (offline)
    renderShop(); show('shopScr');
  }
  function closeShop() {
    Au.play('ui');
    if (shopFrom === 'map') showMap();
    else if (shopFrom === 'overScr') { setupContinue(); show('overScr'); }
    else show('splash');
    updateCoins();
  }
  const previews = {};
  function card(o) {
    const btns = o.btns.map(b => '<button class="btn ' + (b.cls || '') + '"' + (b.act ? ' data-act="' + b.act + '" data-arg="' + (b.arg || '') + '"' : '') + '>' + b.label + '</button>').join('');
    return '<div class="card' + (o.cls ? ' ' + o.cls : '') + '">' + (o.ribbon ? '<span class="ribbon">' + o.ribbon + '</span>' : '') + (o.cnt !== undefined ? '<span class="cnt">×' + o.cnt + '</span>' : '') +
      '<div class="ic">' + o.ic + '</div><b>' + o.name + '</b><div class="d">' + o.desc + '</div><div class="buyRow">' + btns + '</div></div>';
  }
  function premiumCard(P) {
    const owned = P.nc && has(P.id), btns = [];
    if (P.once && S.starterDone) return '';
    if (P.id === 'noads' && isNative() && !adsOn() && !owned) return '';   // no ads in this build: nothing to remove           // Starter Pack: one purchase per player
    if (owned) btns.push({ label: '✓ ' + I.t('owned'), cls: 'okd' });
    else {
      btns.push(isNative() ? { label: prices[P.id] || P.price, cls: 'iap', act: 'iap', arg: P.id } : { label: I.t('iapOnlyApp'), cls: 'ghost', act: 'iapweb' });
      if (P.coins) btns.push({ label: '🪙 ' + fmt(P.coins), cls: 'coinBuy', act: 'coinsP', arg: P.id });
    }
    const coinPack = /^coins/.test(P.id);
    const name = coinPack ? I.t('coinsN', { n: fmt(P.grant) }) : I.t('p_' + P.id);
    let desc = coinPack ? I.t('p_coins_d') + (P.bonus ? ' · +' + P.bonus + '% ' + I.t('bonusW') : '') : I.t('p_' + P.id + '_d');
    if (P.id === 'vip' && isNative() && !adsOn()) desc = desc.replace(/^[^+]*\+\s*/, '');   // drop the "No ads" part
    const ribbon = owned ? '' : P.once ? '⏳ ' + I.t('oneTime') : P.save ? '🔥 ' + I.t('saveN', { n: P.save }) : P.best ? '⭐ ' + I.t('bestValue') : P.hot ? '❤️ ' + I.t('popular') : '';
    return card({ ic: P.ic, name, desc, btns, cls: owned ? 'own' : (P.hot || P.best || P.once) ? 'hot' : '', ribbon });
  }
  function renderShop() {
    document.querySelectorAll('#shopScr .tab').forEach(t => t.classList.toggle('on', t.dataset.tab === shopTab));
    updateCoins();
    let h = '';
    if (shopTab === 'premium') PREMIUM.forEach(P => { h += premiumCard(P); });
    else if (shopTab === 'items') {
      h += '<div class="setRow inShop"><span>' + I.t('autoBoost') + '</span><button class="toggle' + (S.autoBoost ? ' on' : '') + '" data-act="auto">' + I.t(S.autoBoost ? 'on' : 'off') + '</button></div>';
      ITEMS.forEach(it => { h += card({ ic: it.ic, name: I.t('i_' + it.id), desc: I.t('i_' + it.id + '_d'), cnt: S.inv[it.id] || 0, btns: [{ label: '🪙 ' + fmt(it.cost), cls: 'coinBuy', act: 'item', arg: it.id }] }); });
      if (G.secrets.includes('leap')) h += card({ ic: STORM.ic, name: 'SIU! SIU! SIU!', desc: '🥷 ⇆ ✴️ · 🚀 +1', cnt: S.inv.storm || 0, btns: [{ label: '🪙 ' + fmt(STORM.cost), cls: 'coinBuy', act: 'storm' }] });
    } else if (shopTab === 'skins') {
      SKINS.forEach(sk => {
        if (!previews[sk.id]) previews[sk.id] = Art.preview('idle', sk.hex);
        const owned = sk.id === 'red' || has('skin_' + sk.id), on = S.skin === sk.id;
        const btns = on ? [{ label: '✓ ' + I.t('equipped'), cls: 'okd' }] : owned ? [{ label: I.t('equip'), cls: 'primary', act: 'skin', arg: sk.id }] : [{ label: '🪙 ' + fmt(sk.cost), cls: 'coinBuy', act: 'buySkin', arg: sk.id }];
        h += card({ ic: '<img src="' + previews[sk.id] + '" alt="">', name: '<i class="swatch" style="background:' + (sk.hex || '#d71920') + '"></i>' + I.t('s_' + sk.id), desc: sk.cost ? '🎨 ' + I.t('inPack') : I.t('free'), btns, cls: owned ? 'own' : '' });
      });
    } else {
      TRAILS.forEach(tr => {
        const owned = has('trail_' + tr.id), on = S.trail === tr.id;
        const btns = on ? [{ label: '✓ ' + I.t('equipped'), cls: 'okd', act: 'trailOff' }] : owned ? [{ label: I.t('equip'), cls: 'primary', act: 'trail', arg: tr.id }] : [{ label: '🪙 ' + fmt(tr.cost), cls: 'coinBuy', act: 'buyTrail', arg: tr.id }];
        h += card({ ic: '<div class="trailDemo" style="background:' + tr.css + '"></div>', name: I.t('f_' + tr.id), desc: I.t('f_trail_d'), btns, cls: owned ? 'own' : '' });
      });
      h += ['skins', 'double', 'endless'].map(id => premiumCard(PREMIUM.find(x => x.id === id))).join('');
    }
    $('shopList').innerHTML = h;
    $('shopNote').textContent = isNative() ? '' : I.t('webNote');
    const fa = S.freeAds.day === today() ? S.freeAds.n : 0;
    $('freeCoinsBtn').classList.toggle('hidden', !adsOn() || fa >= 5);
    $('freeCoinsBtn').textContent = I.t('freeCoins', { n: 100 }) + ' · ' + I.t('freeCoinsLeft', { n: 5 - fa });
  }
  function spend(cost, ok) {
    if (S.wallet < cost) { Au.play('noAmmo'); G.haptic('error'); toast(I.t('notEnough')); return false; }
    S.wallet -= cost; ok(); save(); applyCosmetics(); updateCoins(true); celebrateBuy(); renderShop(); return true;
  }
  $('shopList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act, arg = b.dataset.arg;
    Au.play('ui');
    if (act === 'iap') { if (!isNative()) return; toast(I.t('adLoading'), 1500); native({ cmd: 'buy', id: IAP_PREFIX + arg }); }
    else if (act === 'iapweb') toast(I.t('iapOnlyApp'));
    else if (act === 'coinsP') { const P = PREMIUM.find(x => x.id === arg); spend(P.coins, () => { S.owned[arg] = true; }); }
    else if (act === 'storm') spend(STORM.cost, () => { S.inv.storm = (S.inv.storm || 0) + 1; });
    else if (act === 'item') { const it = ITEMS.find(x => x.id === arg); spend(it.cost, () => { S.inv[arg] = (S.inv[arg] || 0) + 1; }); }
    else if (act === 'buySkin') { const sk = SKINS.find(x => x.id === arg); spend(sk.cost, () => { S.owned['skin_' + arg] = true; S.skin = arg; }); }
    else if (act === 'skin') { S.skin = arg; save(); applyCosmetics(); renderShop(); }
    else if (act === 'buyTrail') { const tr = TRAILS.find(x => x.id === arg); spend(tr.cost, () => { S.owned['trail_' + arg] = true; S.trail = arg; }); }
    else if (act === 'trail') { S.trail = arg; save(); applyCosmetics(); renderShop(); }
    else if (act === 'trailOff') { S.trail = ''; save(); applyCosmetics(); renderShop(); }
    else if (act === 'auto') { S.autoBoost = !S.autoBoost; save(); renderShop(); }
  });
  document.querySelectorAll('#shopScr .tab').forEach(t => t.addEventListener('click', () => { Au.play('ui'); shopTab = t.dataset.tab; renderShop(); }));
  $('shopClose').addEventListener('click', closeShop);
  $('restoreBtn').addEventListener('click', () => { Au.play('ui'); if (isNative()) native({ cmd: 'restore' }); else toast(I.t('iapOnlyApp')); });
  $('freeCoinsBtn').addEventListener('click', () => {
    Au.play('ui');
    showAd('rewarded', (ok) => {
      if (!ok) { toast(I.t('adFail')); return; }
      if (S.freeAds.day !== today()) S.freeAds = { day: today(), n: 0 };
      S.freeAds.n++; S.wallet += 100; save(); updateCoins(true); celebrateBuy(); renderShop();
    });
  });
  $('splashShop').addEventListener('click', () => { Au.play('ui'); openShop(null, 'splash'); });
  $('mapShop').addEventListener('click', () => { Au.play('ui'); openShop(null, 'map'); });
  $('mapCoins').addEventListener('click', () => { Au.play('ui'); openShop('premium', 'map'); });

  /* ================= REWARDS (v41): level milestones · treasure chests · daily streak ================= */
  const ymd = (d) => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  const yesterday = () => ymd(new Date(Date.now() - 86400000));
  // Treasure chests: one every 5 items collected in a row without getting hurt (5 wood, 10 silver, 15 gold, 20 diamond, 25+ legendary).
  const CHESTS = [{ id: 'wood', ic: '📦', coins: 150, boost: 1 }, { id: 'silver', ic: '🎁', coins: 300, boost: 2 }, { id: 'gold', ic: '👑', coins: 600, boost: 3 },
    { id: 'diamond', ic: '💎', coins: 1000, boost: 4 }, { id: 'legend', ic: '🏆', coins: 1500, boost: 5 }];
  /** Opens a chest of tier 1–5 into the wallet / booster inventory. Returns what was inside. */
  function openChest(tier) {
    const c = CHESTS[Math.max(1, Math.min(5, tier)) - 1];
    const coins = Math.round(c.coins * (0.8 + Math.random() * 0.4) / 10) * 10, items = [];
    for (let i = 0; i < c.boost; i++) { const it = ITEMS[Math.floor(Math.random() * ITEMS.length)]; S.inv[it.id] = (S.inv[it.id] || 0) + 1; items.push(it.ic); }
    S.wallet += coins; S.totals.chests = (S.totals.chests || 0) + 1; save(); updateCoins(true);
    return { chest: c, coins, items };
  }
  let chestsThisRun = 0;
  G.itemStreak = 0;
  G.on.item = () => {
    if (account === 'dev') return;                       // the immortal test account earns no rewards
    S.itemStreak = (S.itemStreak || 0) + 1; G.itemStreak = S.itemStreak;
    if (S.itemStreak % 5 === 0) {
      const r = openChest(S.itemStreak / 5); chestsThisRun++;
      FX.banner(r.chest.ic + ' ' + I.t('chest_' + r.chest.id), '#c99a00', '+' + r.coins + ' 🪙  ' + r.items.join(' '), 150);
      FX.celebrate(1.4); Au.play('lucky'); G.haptic('success');
    }
    save();
  };
  G.on.hurt = () => { if (S.itemStreak) { S.itemStreak = 0; G.itemStreak = 0; save(); } };

  /* ---- reward pop-up queue (shown on menus, never over gameplay) ---- */
  const rewardQ = [];
  function queueReward(r) { rewardQ.push(r); setTimeout(nextReward, r.delay || 600); }
  function nextReward() {
    if (!$('rewardPop').classList.contains('hidden') || !rewardQ.length) return;
    if (G.state === 'play' || G.state === 'paused' || G.state === 'dying' || G.state === 'cleared') { setTimeout(nextReward, 800); return; }
    const r = rewardQ.shift();
    $('rwIcon').textContent = r.icon; $('rwTitle').textContent = r.title; $('rwBody').textContent = r.body || '';
    $('rwPrize').innerHTML = r.prize || ''; $('rwWeek').innerHTML = r.week || '';
    $('rwClaim').textContent = I.t('claim');
    $('rewardPop').classList.remove('hidden');
    Au.play('star', 2); G.haptic('success');
  }
  $('rwClaim').addEventListener('click', () => {
    $('rewardPop').classList.add('hidden');
    FX.celebrate(2.2); Au.play('lucky'); updateCoins(true); updateHome();
    if (!$('map').classList.contains('hidden')) renderMap();
    setTimeout(nextReward, 500);
  });

  /* ---- milestone gold: every 10th level (once each) and every 10th Endless stage (every run) ---- */
  function levelMilestone(n) {
    if (account !== 'guest' || n % 10 || S.milestones[n]) return;
    const c = 500 + 50 * n;                              // L10 1,000 · L20 1,500 · … · L120 6,500
    S.milestones[n] = 1; S.wallet += c; save();
    queueReward({ icon: '💰', title: I.t('milestoneTitle'), body: I.t('milestoneBody', { n }), prize: '+' + fmt(c) + ' 🪙', delay: 2600 });
  }
  function endlessMilestone(stage) {
    if (account !== 'guest' || stage % 10) return 0;
    const c = 50 * stage;                                // stage 10: 500 · 20: 1,000 · 30: 1,500 …
    S.wallet += c; save(); updateCoins(true);
    FX.banner('💰 ' + I.t('endlessMilestone', { n: stage, c: fmt(c) }), '#c99a00', '', 160); FX.celebrate(2);
    return c;
  }

  /* ---- daily streak (Duolingo style): any level cleared counts for the day; rewards from 2 days (v65) ---- */
  function streakNow() { const st = S.streak; return st.last === today() || st.last === yesterday() ? (st.days || 0) : 0; }
  function weekHtml() {
    const hist = S.streak.hist || [], out = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000), key = ymd(d);
      let wd = ''; try { wd = d.toLocaleDateString(I.lang, { weekday: 'narrow' }); } catch (e) { wd = 'SMTWTFS'[d.getDay()]; }
      out.push('<span class="' + (hist.indexOf(key) >= 0 ? 'on' : '') + (i === 0 ? ' now' : '') + '"><i>' + (hist.indexOf(key) >= 0 ? '🔥' : '') + '</i>' + wd + '</span>');
    }
    return out.join('');
  }
  const STREAK_CHEST = { 2: 1, 3: 1, 5: 2, 7: 2, 10: 3, 14: 3, 21: 4, 30: 4 };
  /** The road of streak chests: reached ones lit, the next one pulsing (no words: works in every language). */
  function streakRoad(n) {
    const next = Object.keys(STREAK_CHEST).map(Number).find(d => d > n);
    return '<small class="sRoad">' + Object.keys(STREAK_CHEST).map(d => +d <= n ? '<b>🎁' + d + '</b>' : +d === next ? '<i>🎁' + d + '</i>' : '<u>' + d + '</u>').join(' · ') + '</small>';
  }
  function touchStreak() {
    if (account !== 'guest') return;
    const st = S.streak, t = today();
    if (st.last === t) return;
    st.days = st.last === yesterday() ? (st.days || 0) + 1 : 1; st.last = t;
    st.best = Math.max(st.best || 0, st.days);
    st.hist = (st.hist || []).concat([t]).slice(-7);
    const n = st.days;
    let prize = '';
    if (n >= 2) {   // v65: rewards from day 2, with chests on days 2, 3, 5, 7, 10, 14, 21, 30 and every 50
      const c = n === 2 ? 60 : Math.min(1000, 100 * n); S.wallet += c; prize = '+' + fmt(c) + ' 🪙';
      const tier = STREAK_CHEST[n] || (n % 50 === 0 ? 5 : 0);
      if (tier) { const r = openChest(tier); prize += '<small>' + r.chest.ic + ' ' + I.t('chest_' + r.chest.id) + ': +' + r.coins + ' 🪙 ' + r.items.join(' ') + '</small>'; }
    }
    save();
    queueReward({ icon: '🔥', title: I.t('streakTitle', { n }), body: n >= 2 ? I.t('streakBody', { n }) : I.t('streakSoon', { k: 2 - n }),
      prize: prize + streakRoad(n) + '<small>' + I.t('streakBest', { n: st.best }) + '</small>', week: weekHtml(), delay: 2600 });
  }
  function updateStreakChip() {
    const n = streakNow(), risk = n > 0 && S.streak.last !== today();
    $('homeStreakN').textContent = n;
    $('homeStreak').classList.toggle('cold', n === 0);
    $('homeStreak').classList.toggle('risk', risk);
    return risk;
  }
  $('homeStreak').addEventListener('click', () => {
    Au.init(); Au.play('ui');
    const n = streakNow();
    queueReward({ icon: '🔥', title: I.t('streakTitle', { n }), body: n >= 2 ? I.t('streakBody', { n }) : I.t('streakSoon', { k: 2 - n }),
      prize: streakRoad(n) + '<small>' + I.t('streakBest', { n: S.streak.best || n }) + '</small>', week: weekHtml(), delay: 10 });
  });

  /* ---- Pause menu: spend saved rewards (coins + chest items) on health, an extra life or shuriken ----
     Like Duolingo's heart refill: the rewards are kept across levels and play sessions, but lives, health and
     weapons inside a level never carry over. Each coin price rises 50% per use in the same level. */
  let pxUsed = {};
  const PX = [
    { id: 'heal', ic: '❤️', inv: 'heart', base: 100 },
    { id: 'life', ic: '💖', base: 250, max: 2 },
    { id: 'ammo', ic: '✴️', inv: 'ammo', base: 60 },
    { id: 'armor', ic: '🥋', inv: 'armor', invOnly: true },
    { id: 'shield', ic: '🛡️', inv: 'shield', invOnly: true },
    { id: 'katana', ic: '🗡️', inv: 'sword', invOnly: true, tapOnly: true },
  ];
  const pxCost = (o) => Math.round(o.base * (1 + 0.5 * (pxUsed[o.id] || 0)) / 10) * 10;
  function pxState(o) {
    const p = G.p;
    if (!p) return 'off';
    if (o.id === 'heal' && p.lives >= p.maxLives) return 'full';
    if (o.id === 'life' && (pxUsed.life || 0) >= o.max) return 'max';
    if (o.id === 'ammo' && p.ammo < 0) return 'full';
    if (o.id === 'armor' && (p.stored.armor || p.armor > 0)) return 'full';
    if (o.id === 'shield' && (p.stored.shield || p.shield > 0)) return 'full';
    if (o.id === 'katana' && p.sword) return 'full';
    return 'ok';
  }
  function renderPx() {
    const box = $('pxBox');
    box.classList.toggle('hidden', account === 'dev' || !G.p);
    if (account === 'dev' || !G.p) return;
    $('pxCoins').textContent = '🪙 ' + fmt(S.wallet);
    const nx = Math.ceil(((S.itemStreak || 0) + 1) / 5) * 5;
    $('pxStreaks').textContent = I.t('pxStreaks', { a: S.itemStreak || 0, b: nx, d: streakNow() });
    let h = '';
    PX.forEach(o => {
      if (o.tapOnly && G.mode === 'voice') return;
      const have = o.inv ? (S.inv[o.inv] || 0) : 0;
      if (o.invOnly && !have) return;                      // chest-only items appear when you own some
      const st = pxState(o);
      let btn;
      if (st === 'full') btn = '<button class="btn">' + I.t('pxFull') + '</button>';
      else if (st === 'max') btn = '<button class="btn">' + I.t('pxMax') + '</button>';
      else if (have) btn = '<button class="btn use" data-px="' + o.id + '" data-how="inv">' + I.t('pxUse', { n: have }) + '</button>';
      else btn = '<button class="btn coinBuy" data-px="' + o.id + '" data-how="coins">🪙 ' + pxCost(o) + '</button>';
      h += '<div class="pxRow' + (st === 'ok' ? '' : ' off') + '"><i>' + o.ic + '</i><span>' + I.t('px_' + o.id) + '<small>' + I.t('px_' + o.id + '_d') + '</small></span>' + btn + '</div>';
    });
    $('pxList').innerHTML = h;
  }
  $('pxList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-px]'); if (!b || !G.p) return;
    const o = PX.find(x => x.id === b.dataset.px), p = G.p;
    if (pxState(o) !== 'ok') return;
    if (b.dataset.how === 'inv') { if (!(S.inv[o.inv] > 0)) return; S.inv[o.inv]--; }
    else {
      const c = pxCost(o);
      if (S.wallet < c) { Au.play('noAmmo'); G.haptic('error'); toast(I.t('notEnough')); return; }
      S.wallet -= c;
    }
    pxUsed[o.id] = (pxUsed[o.id] || 0) + 1;
    G.stats.assisted = true;                                   // v43: helped runs keep playing but never earn bought points
    if (o.id === 'heal' || o.id === 'life') G.stats.bought++;
    if (o.id === 'heal') p.lives = Math.min(p.maxLives, p.lives + 1);
    else if (o.id === 'life') { p.maxLives++; p.lives++; }
    else if (o.id === 'ammo') p.ammo += b.dataset.how === 'inv' ? 10 : 5;
    else if (o.id === 'armor') p.stored.armor = true;
    else if (o.id === 'shield') p.stored.shield = true;
    else if (o.id === 'katana') p.sword = true;
    if (G.mode === 'voice' && (o.id === 'armor' || o.id === 'shield')) G.equip();
    save(); updateCoins(true); G.hud();
    Au.play('pickup'); G.haptic('success'); FX.celebrate(0.8);
    toast(o.ic + ' ' + I.t('px_' + o.id) + ' ✓', 1400);
    renderPx();
  });

  /* ---- Home screen (first greeting screen) ---- */
  function updateHome() {
    $('playerName').textContent = gcPlayer ? gcPlayer.name : GC_ONLY ? I.t('gcSignIn') : I.t('guestName');
    $('profileIcon').textContent = gcPlayer ? '🎮' : '👤';
    $('profileChip').classList.toggle('gc', !!gcPlayer);
    updateCoins();
    G.itemStreak = account === 'dev' ? 0 : (S.itemStreak || 0);
    const tm = S.mode || 'tap', tt = modeTotal(tm, S.guest);
    $('homeTotalN').textContent = nf(tt); $('homeTotal').title = modeLbl(tm) + ' · ' + rankName(tt);
    $('homeRank').textContent = rankName(tt);
    const se = seasonText(); $('seasonChip').textContent = se; $('seasonChip').classList.toggle('hidden', !se);
    return updateStreakChip();
  }
  function goHome() {
    G.quit(); hideGuide();
    if (G.mode === 'voice') V.stop();
    G.account = 'guest'; G.start(1); G.state = 'menu'; Au.stopMusic();   // attract demo behind the menu
    show('splash'); if (window.PYMood) PYMood.home(streakNow()); if (updateHome()) toast(I.t('streakKeep', { n: streakNow() }), 3000);
  }
  $('homeBtn').addEventListener('click', () => { Au.play('ui'); goHome(); });
  $('pHomeBtn').addEventListener('click', () => { Au.play('ui'); goHome(); });
  $('splashSettings').addEventListener('click', () => { Au.init(); Au.play('ui'); showSettings('splash'); });
  $('splashStory').addEventListener('click', () => { Au.init(); Au.play('ui'); if (window.PYStory) PYStory.replay(); });
  $('splashCoins').addEventListener('click', () => { Au.init(); Au.play('ui'); openShop('premium', 'splash'); });
  $('profileChip').addEventListener('click', () => { Au.init(); Au.play('ui'); if (gcPlayer && isNative()) native({ cmd: 'gcDashboard' }); else if (GC_ONLY) { showGate(); native({ cmd: 'gcLogin' }); } else showAccount(); });
  $('splashNoAds').addEventListener('click', () => {
    Au.init(); Au.play('ui');
    if (isNative()) { toast(I.t('adLoading'), 1500); native({ cmd: 'buy', id: IAP_PREFIX + 'noads' }); } else openShop('premium', 'splash');
  });
  // RATE: the iOS app opens the App Store "Write a Review" page (Apple's rule: no custom star pop-ups).
  $('splashRate').addEventListener('click', () => { Au.init(); Au.play('ui'); if (isNative()) native({ cmd: 'rate' }); else toast(I.t('rateWeb'), 3800); });
  $('homeTotal').addEventListener('click', () => { Au.init(); Au.play('ui'); showRecords('splash'); });
  $('splashRank').addEventListener('click', () => { Au.init(); Au.play('ui'); if (gcPlayer && isNative()) native({ cmd: 'gcBoard', board: 'total_' + (S.mode || 'tap') }); else showRecords('splash'); });

  /* ---- Game Center (iOS / iPadOS / macOS): automatic sign-in with the device's player, leaderboards ---- */
  const hashId = (t) => { let h = 2166136261; for (const ch of String(t)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); };
  window.PandaNative.onPlayer = (pl) => {
    if (!pl || !pl.ok || !pl.id) {
      gcPlayer = null; updateHome();
      if (GC_ONLY && gateWaiting) $('gcGateMsg').textContent = I.t('gcGateHint');
      return;
    }
    const key = KEY + '_gc_' + hashId(pl.id);
    if (curKey !== key) {
      if (localStorage.getItem(key)) S = migrate(loadState(key));                    // returning player on this device
      else if (!S.gcOwner || S.gcOwner === pl.id) S.gcOwner = pl.id;       // first player: takes over the local progress
      else {                                                               // another player on the same device: fresh profile
        const keepDev = { v: S.v, lang: S.lang, sfx: S.sfx, music: S.music, vibrate: S.vibrate, sens: S.sens, calib: S.calib, mode: S.mode, iap: S.iap };
        S = Object.assign(loadState('__none__'), keepDev, { gcOwner: pl.id });
      }
      curKey = key; save();
      applyLang(); applyCosmetics(); native({ cmd: 'entitlements' });
    }
    const first = !gcPlayer;
    gcPlayer = { id: pl.id, name: pl.name || 'Player' };
    updateHome();
    if (first) toast(I.t('gcHello', { n: gcPlayer.name }), 2600);
    if (gateWaiting && !$('gcGate').classList.contains('hidden')) { gateWaiting = false; setAccount('guest'); showMode(); }
    submitScores();
  };
  function submitScores() {
    if (!gcPlayer) return;
    // v49: 3 leaderboards — Voice total, Tap total (same 0–1000 per level scale) and Endless (best non-stop run score)
    ['voice', 'tap'].forEach(m => { const t = modeTotal(m, S.guest); if (t) native({ cmd: 'gcScore', board: 'total_' + m, value: t }); });
    if (S.endlessScore) native({ cmd: 'gcScore', board: 'endless', value: S.endlessScore });
  }

  window.PYUI = { show, startLevel, showMap, state: () => S, setAccount, setMode, openShop, startEndless, has, save };
  Art.load(boot);
})();
