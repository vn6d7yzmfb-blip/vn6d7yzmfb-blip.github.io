/* Panda Go — core engine.
   Physics: axis-separated AABB collision against solid rectangles (ground, platforms, columns, gates).
   • Panda, demons, shuriken, sword waves, fireballs and rocks can NOT pass through any solid.
   • Panda cannot walk through the sides of raised platforms or jump up through their undersides.
   • Anti-stuck: corner correction when bumping a ledge corner + depenetration each frame +
     level generator guarantees walkable clearance under every platform. */
(function () {
  'use strict';
  const LV = PYLevels, Art = PYArt, FX = PYFX, Au = PYAudio, V = PYVoice, I = PYI18n;
  const GROUND = LV.GROUND, H = 540;
  const P = { voiceWalk: 1.25, grav: 0.62, gravHeld: 0.34, maxFall: 13.5, jumpV: 10.6, run: 4.3, dash: 7.0, accG: 0.9, accA: 0.55 };
  const ETYPES = {
    imp: { w: 30, h: 32, hp: 1, speed: 0.9, score: 100 },
    spiky: { w: 38, h: 42, hp: 1, speed: 1.1, score: 120 },
    charger: { w: 48, h: 44, hp: 2, speed: 0.75, score: 200 },
    diver: { w: 34, h: 34, hp: 1, speed: 1.2, score: 150 },
    spitter: { w: 38, h: 44, hp: 1, speed: 0.45, score: 150 },
    brute: { w: 56, h: 60, hp: 3, speed: 0.7, score: 300 },
    bat: { w: 36, h: 28, hp: 1, speed: 1.3, score: 180 },       // v58: flying demon bat (sine flight + swoop)
    hopper: { w: 34, h: 36, hp: 1, speed: 0.8, score: 160 },    // v58: hopping demon (leaps toward Panda)
    boss: { w: 110, h: 118, hp: 14, speed: 1.1, score: 3000 },
    wolf: { w: 46, h: 34, hp: 1, speed: 0.7, score: 140 },       // v64 (wild.js): fire wolf packs
    marten: { w: 44, h: 32, hp: 1, speed: 1, score: 200 },        // v64 (wild.js): the bamboo-stealing marten
  };

  const G = {
    canvas: null, g: null, W: 960, scale: 1, ox: 0, oy: 0, dpr: 1,
    state: 'menu', mode: 'tap', account: 'guest', level: 1,
    world: null, p: null, enemies: [], items: [], shots: [], eshots: [], rocks: [],
    cam: { x: 0 }, t: 0, cfg: null, stats: null,
    input: { left: false, right: false, run: false, jump: false, jumpQueued: 0, jumpPower: 1, siu: false },
    on: { hud: null, clear: null, over: null }, settings: { vibrate: true },
    _acc: 0, _last: 0, _raf: null, _missT: 0,
  };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const cx = e => e.x + e.w / 2, cy = e => e.y + e.h / 2;

  /* ================= setup ================= */
  G.init = function (canvas) {
    G.canvas = canvas; G.g = canvas.getContext('2d');
    G.resize(); window.addEventListener('resize', G.resize);
    window.addEventListener('orientationchange', () => setTimeout(G.resize, 250));
    G._last = performance.now();
    const loop = (now) => {
      let dt = Math.min(100, now - G._last); G._last = now;
      G._acc += dt;
      let n = 0;
      while (G._acc >= 1000 / 60 && n < 5) { G.update(); G._acc -= 1000 / 60; n++; }
      if (n === 5) G._acc = 0;
      G.render();
      G._raf = requestAnimationFrame(loop);
    };
    G._raf = requestAnimationFrame(loop);
  };

  let probe = null;
  function safeLeft() {
    if (!probe) { probe = document.createElement('div'); probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding-left:env(safe-area-inset-left)'; document.body.appendChild(probe); }
    return parseFloat(getComputedStyle(probe).paddingLeft) || 0;
  }
  G.resize = function () {
    const c = G.canvas, cw = c.clientWidth || innerWidth, ch = c.clientHeight || innerHeight;
    G.dpr = Math.min(2.5, window.devicePixelRatio || 1);
    c.width = Math.round(cw * G.dpr); c.height = Math.round(ch * G.dpr);
    let scale = ch / H, W = cw / scale, ox = 0, oy = 0;
    if (W < 780) { scale = cw / 780; W = 780; oy = (ch - H * scale) / 2; }
    if (W > 1400) { W = 1400; ox = (cw - W * scale) / 2; }
    G.scale = scale; G.W = W; G.ox = ox; G.oy = oy;
    // v62: closed iPhone Duo (almost square) has its camera in the top-left corner: hearts and shuriken move beside it
    G.hudX = cw / ch < 1.7 ? Math.max(0, (safeLeft() - ox) / scale - 14) : 0;
  };

  G.haptic = function (kind) {
    if (!G.settings.vibrate) return;
    try {
      if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.panda) window.webkit.messageHandlers.panda.postMessage({ cmd: 'haptic', kind });
      else if (navigator.vibrate) navigator.vibrate(kind === 'heavy' ? 60 : kind === 'medium' ? 30 : kind === 'success' ? [30, 40, 60] : kind === 'error' ? [60, 50, 90] : 14);
    } catch (e) { }
  };

  /* ================= level start ================= */
  /** opt: { endless: stage, carry: {lives, ammo, score}, boost: {heart, ammo, armor, shield, sword} } */
  G.start = function (n, opt) {
    opt = opt || {};
    // v57: in Voice mode, levels 1 and 2 have no pits (learn to walk and jump first); same layout seed otherwise
    const noPits = G.mode === 'voice' && !opt.endless && n <= 4 && LV.LEVELS[n];
    // v66: Voice levels have far fewer pits than Tap (about a third, no island pairs) and none of the big ones
    const fewPits = G.mode === 'voice' && !opt.endless && !noPits && LV.LEVELS[n] && !LV.LEVELS[n].bonus;
    const vc = fewPits && LV.LEVELS[n], ch = vc && vc.chunks;
    const w = opt.endless ? LV.buildEndless(opt.endless)
      : noPits ? LV.build(n, Object.assign({}, LV.LEVELS[n], { seed: n * 7919 + 1301, chunks: Object.assign({}, LV.LEVELS[n].chunks, { pit: 0, bridge: 0, island: 0 }) }))
      : fewPits ? LV.build(n, Object.assign({}, vc, { seed: n * 7919 + 1301, pit: [Math.min(vc.pit[0], 90), Math.min(vc.pit[1], 125)],
          chunks: Object.assign({}, ch, { pit: (ch.pit || 0) * 0.3, bridge: (ch.bridge || 0) * 0.3, island: 0, flat: (ch.flat || 0) + 1 }) }))
      : LV.build(n);
    if (noPits) w.signs = (w.signs || []).filter(sg => sg.key !== 'sign_pit');
    if (G.X) G.X.layout(w, opt.endless ? 1000 + opt.endless : n, opt.endless);
    G.world = w; G.cfg = w.cfg; G.level = n; G.endless = opt.endless || 0;
    // v49 ENDLESS = one non-stop run: new stretches of road are joined on ahead of the panda (no level breaks),
    // so hearts, lives, shuriken, katana, armor, shield, coins, chests and score simply carry on.
    G.segs = G.endless ? [{ start: 0, end: w.length, stage: G.endless, cfg: w.cfg }] : [];
    w.solids.forEach(s => { s.active = true; if (s.crumble) { s.state = 'idle'; s.t = 0; s.oy = s.y; } });
    if (w.cfg.boss) { w.gateSolid = { x: w.goal - 12, y: GROUND - 175, w: 24, h: 175, kind: 'gate', active: true }; w.solids.push(w.gateSolid); }
    G.enemies = w.enemies.map(makeEnemy);
    G.items = w.items.map(it => Object.assign({ phase: Math.random() * 6, got: false }, it));
    // Luck: early random drops on easy levels (heart, shuriken, armor, shield, long-range sword)
    const luckyPool = ['heart', 'ammo', 'armor', 'shield', 'sword', 'heart', 'ammo'];
    let rolls = w.cfg.luck > 0.6 ? 2 : 1;
    for (let i = 0; i < rolls; i++) {
      if (Math.random() < w.cfg.luck * (i ? 0.6 : 1)) {
        let type = luckyPool[Math.floor(Math.random() * luckyPool.length)];
        if (type === 'sword' && G.mode === 'voice') type = 'shield';
        if (type === 'ammo' && w.cfg.ammo < 0) continue;
        const x = groundNear(rnd(360, 900));
        if (x) G.items.push({ type, x, y: GROUND - 42, phase: 0, got: false, lucky: true });
      }
    }
    G.shots = []; G.eshots = []; G.rocks = []; G.nuts = []; G.bushes = []; G.logs = []; G.smoke = null; G.smokeDone = false;
    if (!w.cfg.bonus) placeBushes(0, w.length - (w.cfg.boss ? 1000 : 0), n * 131 + 7);
    G.p = {
      x: 80, y: GROUND - 58, w: 28, h: 58, vx: 0, vy: 0, onGround: true, ground: null, facing: 1,
      lives: w.cfg.lives, maxLives: w.cfg.lives, ammo: w.cfg.ammoStart, inv: 0, armor: 0, shield: 0,
      stored: { armor: false, shield: false }, sword: false, atkCd: 0, atkPose: 0, yellPose: 0, coyote: 0, held: false,
      landT: 0, dead: false, lastSafe: { x: 80, y: GROUND - 58 }, invisible: G.p ? G.p.invisible && G.account === 'dev' : false, airMaxY: GROUND, cheer: 0, pose: 0, rollT: 0, stillT: 0,
    };
    G.stats = { kills: 0, total: G.enemies.length, coins: 0, damage: 0, score: 0, combo: 0, comboT: 0, maxCombo: 0, near: 0, time: 0, items: 0, stomps: 0, bought: 0, assisted: false, startLives: w.cfg.lives };
    if (G.X) G.X.start();
    const p0 = G.p, c = opt.carry, b = opt.boost;
    if (G.mode === 'voice' && !w.cfg.bonus) voiceTune(w.cfg);
    if (b && Object.keys(b).some(k => b[k])) G.stats.assisted = true;   // v43: shop boosters = assisted run (no Perfect, no 3rd star)
    if (b) {   // boosters bought in the shop (used once, at the start of a level)
      if (b.heart) { p0.lives += b.heart; p0.maxLives = Math.max(p0.maxLives, p0.lives); }
      if (b.ammo && p0.ammo >= 0) p0.ammo += 10 * b.ammo;
      if (b.armor) p0.stored.armor = true;
      if (b.shield) p0.stored.shield = true;
      if (b.sword) p0.sword = true;
    }
    G.revived = 0;
    G.stormLeft = stormCharges(n, w.cfg, opt.endless);   // v66 secret SIU STORM
    G.input.jumpQueued = 0; G.input.left = G.input.right = G.input.run = G.input.jump = G.input.down = false;
    G.cam.x = 0; G.t = 0; G.state = 'play';
    G.ambush = []; for (let i = 0; i < (w.cfg.ambush || 0); i++) G.ambush.push({ x: w.length * (0.38 + 0.3 * i), done: false });
    if (G.mode === 'voice' && !w.cfg.bonus) G.ambush = G.ambush.slice(0, Math.floor(G.ambush.length / 2));
    G.nextRock = w.cfg.rocks ? rnd(w.cfg.rocks[0], w.cfg.rocks[1]) : 0;
    G.bossOn = false; G.checkpoint = null;
    G.wind = 0; G.windT = w.cfg.wind ? 240 : 0; G.windDir = -1;
    G.springs = (w.springs || []).map(sp => Object.assign({ squash: 0 }, sp));
    V.peakLevel = 0;
    FX.clear();
    FX.banner(w.cfg.endless ? '♾ ' + I.levelName(n, w.cfg).toUpperCase() : (w.cfg.bonus ? '★ ' : I.t('levelW') + ' ' + n + ' · ') + I.levelName(n, w.cfg).toUpperCase(), '#111', '', 120);
    Au.startMusic(w.cfg.theme, n * 97);
    G.hud();
  };

  function makeEnemy(spec, i) {
    const T = ETYPES[spec.type];
    const sp = G.cfg.speed;
    const e = {
      type: spec.type, w: T.w, h: T.h, x: spec.x - T.w / 2, y: spec.y - T.h, vx: 0, vy: 0, dir: -1,
      hp: LV.hpOf(spec.type, G.cfg), maxHp: LV.hpOf(spec.type, G.cfg), speed: T.speed * sp * rnd(0.85, 1.15), aggro: spec.aggro, home: spec.x,
      state: spec.type === 'diver' && spec.perch ? 'perch' : spec.type === 'bat' ? 'fly' : 'patrol', timer: 0, cd: rnd(60, 160), onGround: false,
      alive: true, flash: 0, anim: Math.random() * 10, seed: Math.random() * 6, alertT: 0, hitCd: 0, nearArmed: false, score: T.score,
    };
    if (e.type === 'boss') e.state = 'sleep';
    if (e.type === 'bat') { e.y -= 90 + Math.random() * 50; e.homeY = e.y; e.fly = true; }
    return e;
  }

  /** VOICE mode: as few weapons as possible. Shouting "SIU" again and again is tiring and less precise than a
      button, so voice levels are about walking & jumping: 40% fewer demons, every small demon dies in one hit
      (or one stomp), the boss has ~55% HP, no sword (only shuriken), armor & shield switch on by themselves,
      and the starting shuriken are counted for the demons that remain. */
  /** v56 voice jumps (like scream games): tier 1 = fairly loud (any sound) · 2 = louder · 3 = very loud.
      Holding the shout keeps the low gravity on the way up, so a long shout also flies higher and farther. */
  const VJ = [null, { pw: 0.86, vx: 2.5, held: 0.62 }, { pw: 1.0, vx: 3.8, held: 0.42 }, { pw: 1.1, vx: 5.6, held: 0.34 }];   // held = gravity going up while the shout lasts
  function voiceTier(L) { return L >= 0.92 ? 3 : L >= 0.72 ? 2 : 1; }
  /** Very loud shout: Panda braces — armor/shield in stock switch on, otherwise ~0.8 s of guard (no damage). */
  function voiceGuard(p) {
    if (!G.equip()) { p.inv = Math.max(p.inv, 48); FX.puff(cx(p), p.y + p.h / 2, 10, 'rgba(215,25,32,0.5)', 9); }
  }

  function voiceTune(cfg) {
    const keep = [];
    G.enemies.forEach((e, i) => { if (e.type === 'boss' || i % 5 === 0 || i % 5 === 2 || i % 5 === 4) keep.push(e); });
    G.enemies = keep;
    let small = 0, bossHp = 0;
    for (const e of G.enemies) {
      if (e.type === 'boss') { e.hp = e.maxHp = Math.max(6, Math.ceil(e.maxHp * 0.55)); bossHp = e.hp; }
      else { e.hp = e.maxHp = 1; small++; }
    }
    G.stats.total = G.enemies.length;
    G.items.forEach(it => { if (it.type === 'sword') it.type = 'shield'; });
    if (G.p.ammo >= 0) G.p.ammo = Math.max(3, Math.ceil(small * 0.7) + (bossHp ? bossHp + 2 : 0));
    G.p.sword = false;
  }

  function groundNear(x) {
    const s = G.world.solids.find(s => s.kind === 'ground' && x > s.x + 40 && x < s.x + s.w - 40);
    if (s) return x;
    const sp = G.world.groundSpots.find(gs => gs.b > x);
    return sp ? Math.max(sp.a, Math.min(sp.b, x)) : null;
  }

  /* ================= collision ================= */
  function solidsNear(e, m) { const a = e.x - m, b = e.x + e.w + m; return G.world.solids.filter(s => s.active && s.x < b && s.x + s.w > a); }
  function solidAt(x, y) { for (const s of G.world.solids) if (s.active && x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h) return s; return null; }

  function moveEntity(e, isPlayer) {
    const near = solidsNear(e, Math.abs(e.vx) + Math.abs(e.vy) + 48);
    e.hitWall = 0;
    let steps = Math.max(1, Math.ceil(Math.abs(e.vx) / 7)), dx = e.vx / steps;
    for (let i = 0; i < steps; i++) {
      e.x += dx; let hit = false;
      for (const s of near) {
        if (!overlap(e, s)) continue;
        if (dx > 0) e.x = Math.min(e.x, s.x - e.w); else if (dx < 0) e.x = Math.max(e.x, s.x + s.w);
        hit = true;
      }
      if (hit) { e.hitWall = Math.sign(dx); e.vx = 0; break; }
    }
    e.onGround = false; e.ground = null; e.bumped = false;
    steps = Math.max(1, Math.ceil(Math.abs(e.vy) / 7)); const dy = e.vy / steps;
    for (let i = 0; i < steps; i++) {
      e.y += dy;
      let hit = null;
      for (const s of near) if (overlap(e, s)) { if (!hit || (dy > 0 ? s.y < hit.y : s.y + s.h > hit.y + hit.h)) hit = s; }
      if (!hit) continue;
      if (dy > 0) { e.y = hit.y - e.h; e.onGround = true; e.ground = hit; e.vy = 0; break; }
      // moving up: corner correction (slide around a ledge corner instead of getting snagged)
      if (isPlayer) {
        const ol = (e.x + e.w) - hit.x, or = (hit.x + hit.w) - e.x, ox = e.x;
        if (ol <= 11) e.x = hit.x - e.w - 0.01; else if (or <= 11) e.x = hit.x + hit.w + 0.01;
        if (e.x !== ox) { if (near.some(s => overlap(e, s))) e.x = ox; else continue; }
      }
      e.y = hit.y + hit.h; e.vy = 0; e.bumped = true; break;
    }
  }

  /** Push an entity out of any solid it overlaps (prefers pushing up). Fixes rare "stuck in wall". */
  function depenetrate(e) {
    for (let k = 0; k < 3; k++) {
      let moved = false;
      for (const s of solidsNear(e, 8)) {
        if (!overlap(e, s)) continue;
        const up = (e.y + e.h) - s.y, down = (s.y + s.h) - e.y, left = (e.x + e.w) - s.x, right = (s.x + s.w) - e.x;
        const m = Math.min(up * 0.6, down, left, right);
        if (m === up * 0.6) { e.y = s.y - e.h; if (e.vy > 0) e.vy = 0; }
        else if (m === down) e.y = s.y + s.h;
        else if (m === left) e.x = s.x - e.w;
        else e.x = s.x + s.w;
        moved = true;
      }
      if (!moved) break;
    }
  }

  function lineOfSight(x1, y1, x2, y2) {
    const d = Math.hypot(x2 - x1, y2 - y1), n = Math.ceil(d / 14);
    for (let i = 1; i < n; i++) { if (solidAt(x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n)) return false; }
    return true;
  }
  function ledgeAhead(e, dir) {
    const px = dir > 0 ? e.x + e.w + 6 : e.x - 6, py = e.y + e.h + 8;
    return !solidAt(px, py);
  }

  /* ================= actions ================= */
  G.queueJump = function (power) { G.input.jumpQueued = 9; G.input.jumpPower = power == null ? 1 : power; G.input.jumpVoice = power != null; };

  G.siu = function () {
    if (G.state !== 'play') return;
    const p = G.p;
    uncloak(p);
    if (p.pose && !p.rollT && p.sword && p.atkCd <= 0 && emergency(p)) { throwKatana(p); return; }   // v65 secret
    if (p.pose && !p.rollT) { throwNut(p); return; }   // v64 secret: low Siu = a chestnut lobbed far ahead (decoy)
    p.yellPose = 16;
    const activated = G.equip();
    secretSiu(p);
    if (p.atkCd > 0) { G.hud(); return; }
    const dir = p.facing;
    attack(p, dir, activated);
  };
  /** Puts on stored armor / shield. Returns true if something was switched on. */
  G.equip = function () {
    const p = G.p; let activated = false;
    if (p.stored.armor && p.armor <= 0) { p.armor = 720; p.stored.armor = false; activated = true; FX.banner(I.t('t_armor'), '#d71920'); Au.play('armor'); FX.confettiBurst(cx(p), p.y, 24); G.haptic('medium'); }
    if (p.stored.shield && p.shield <= 0) { p.shield = 600; p.stored.shield = false; activated = true; FX.banner(I.t('t_shield'), '#d71920'); Au.play('armor'); FX.confettiBurst(cx(p), p.y, 24); G.haptic('medium'); }
    return activated;
  };
  function attack(p, dir, activated) {
    if (p.sword) {
      // v64 slash: reaches ≈ 3 × Panda's drawn body width (≈ 50 px): 10 + 9×12 + 30 ≈ 148 px from the centre
      G.shots.push({ k: 'wave', x: cx(p) + dir * 10, y: p.y + 24, vx: dir * 9, vy: 0, life: 12, r: 30, hitSet: new Set(), hit: false, melee: true });
      p.atkCd = 22; p.atkPose = 14; Au.play('sword'); G.haptic('light');
    } else if (p.ammo !== 0) {
      G.shots.push({ k: 'star', x: cx(p) + dir * 14, y: p.y + 22, vx: dir * 11.5, vy: 0, life: 90, r: 10, hit: false, rot: 0 });
      if (p.ammo > 0) p.ammo--;
      p.atkCd = 13; p.atkPose = 12; Au.play('throw'); G.haptic('light');
    } else if (!activated) {
      // v63 secret: no weapon left → Siu punches (short reach; one-hit KO from behind, Commandos style)
      G.shots.push({ k: 'wave', punch: true, x: cx(p) + dir * 16, y: p.y + 26, vx: dir * 5, vy: 0, life: 6, r: 20, hitSet: new Set(), hit: false, melee: true });
      p.atkCd = 15; p.atkPose = 12; Au.play('stomp'); G.haptic('light'); discover('punch');
    }
    G.hud();
  }

  /* ================= v63 secret moves (no tutorial: players find them) =================
     JUMP ×3 quickly → super jump (very high and far, lands on solid ground) · SIU ×3+ → SIU STORM (v66, see siuStorm).
     Voice SIU counts too, with a longer window (shouting is slower than tapping). */
  const taps = { jump: [], siu: [] };
  /* Secret-move badge: each move found for the first time pops "SECRET MOVE n/9" (kept on this device).
     Emoji only, so the badge reads the same in every language and players can compare it in forums. */
  const SECRETS = { punch: '👊', ko: '💫', super: '🦘', fire: '🔥', leap: '🚀', crouch: '🧎', prone: '🐍', roll: '🌀', dead: '😵', nut: '🌰', bush: '🎋', sneeze: '🤧', swap: '🪵', cloak: '🌫️', katana: '⚔️' };
  const SKEY = 'pandago_secrets';
  G.SECRETS = SECRETS;
  G.secrets = (() => { try { const a = JSON.parse(localStorage.getItem(SKEY) || '[]'); return Array.isArray(a) ? a.filter(k => SECRETS[k]) : []; } catch (e) { return []; } })();
  G.secretBadge = () => Object.keys(SECRETS).map(k => G.secrets.includes(k) ? SECRETS[k] : '❔').join('') + ' ' + G.secrets.length + '/' + Object.keys(SECRETS).length;
  function discover(id) {
    if (!SECRETS[id] || G.secrets.includes(id)) return;
    G.secrets.push(id); try { localStorage.setItem(SKEY, JSON.stringify(G.secrets)); } catch (e) { }
    const p = G.p;
    FX.banner('🥷 ' + I.t('t_secret') + ' ' + SECRETS[id], '#6a1b9a', G.secrets.length + ' / ' + Object.keys(SECRETS).length, 120);
    if (p) FX.confettiBurst(cx(p), p.y - 20, 26); Au.play('checkpoint'); G.haptic('medium');
  }
  /** A faint "...SIU?" now and then, only while the move is still unknown (a whisper, not a tutorial). */
  function whisper(p, str, id) {
    if (G.secrets.includes(id) || (G.whispers = G.whispers || {})[id] >= 2) return;
    G.whispers[id] = (G.whispers[id] || 0) + 1;
    FX.text(cx(p) + p.facing * 30, p.y - 30, str, 'rgba(70,70,70,0.42)', 13);
  }
  function countTap(k) {
    const now = performance.now(), a = taps[k], win = G.mode === 'voice' && k === 'siu' ? 1500 : 800;
    a.push(now); while (a.length && now - a[0] > win) a.shift();
    return a.length;
  }
  G.jumpTap = function () {
    if (G.state !== 'play' || !G.p || G.p.dead) return;
    if (countTap('jump') === 3) superJump(G.p);
  };
  function superJump(p) {
    if (p.superUsed || !setPose(p, 0)) return;
    p.superUsed = true; discover('super'); p.vy = Math.min(p.vy, -P.jumpV * 1.5); p.onGround = false; p.coyote = 0;
    p.leapDir = p.facing || 1;
    { const t = Math.round(2 * P.jumpV * 1.5 / P.grav), x0 = cx(p), tx = safeLandX(x0, p.leapDir, 330);   // v66: always lands on solid ground
      p.leapV = clamp(Math.abs(tx - x0) / t, 2.5, 11); p.leapT = Math.min(68, t); }
    Au.play('jump', 1.6); FX.puff(cx(p), p.y + p.h, 10, 'rgba(255,255,255,0.8)', 9); FX.text(cx(p), p.y - 16, 'SUPER!', '#1e6fe8', 20); G.haptic('medium');
  }
  function secretSiu(p) {
    if (p.dead) return;
    const bare = p.ammo === 0 && !p.sword;   // bare-handed: 3 Siu = K.O. punches, the 4th starts the storm
    const need = bare ? 4 : 3, n = countTap('siu');
    if (n === need - 1) whisper(p, '…SIU?', 'fire');
    else if (n >= need) { if (siuStorm(p)) taps.siu.length = 0; else if (n === 3 && !bare) fireBreath(p); }
  }
  /* v66 SIU STORM (100% secret, limited): 3+ SIU in a row → Siu's weapon flies BOTH ways at once, and ~1.2 s later
     an escape jump. Voice: very high and far, aimed so Siu lands on solid ground past the next pit (big ones too).
     Tap: very high and straight up (no sideways push), so Siu dodges bullets and the pack around him.
     Charges per level: none in the first easy levels of world 1-2, more at the end of each world and in later worlds;
     extra ones bought with coins in the Shop (shown only to players who found the move). */
  function stormCharges(n, cfg, endless) {
    if (endless) return 1 + Math.min(2, Math.floor(endless / 4));
    if (cfg.bonus) return 0;
    const w = cfg.world || Math.ceil(n / 10), k = cfg.k || ((n - 1) % 10) + 1;
    const c = (k <= 3 ? (w >= 3 ? 1 : 0) : k <= 7 ? 1 : 2) + (w >= 5 ? 1 : 0) + (w >= 9 ? 1 : 0);
    return Math.min(4, c);
  }
  G.stormCharges = stormCharges;
  function siuStorm(p) {
    if (p.stormT > 0) return true;
    if (!(G.stormLeft > 0) && !(G.useStormBank && G.useStormBank())) return false;
    if (G.stormLeft > 0) G.stormLeft--;
    p.stormT = 72; p.inv = Math.max(p.inv, 72 + 60); p.yellPose = 24; discover('fire');
    for (const dir of [-1, 1]) {
      if (p.sword) G.shots.push({ k: 'wave', x: cx(p) + dir * 10, y: p.y + 24, vx: dir * 9, vy: 0, life: 14, r: 34, hitSet: new Set(), hit: false, melee: true });
      else if (p.ammo !== 0) for (const vy of [-0.7, 0.4]) G.shots.push({ k: 'star', x: cx(p) + dir * 14, y: p.y + 22, vx: dir * 11.5, vy, life: 90, r: 10, hit: false, rot: 0 });
      else G.shots.push({ k: 'fire', x: cx(p) + dir * 18, y: p.y + 20, vx: dir * 8.5, vy: 0, life: 30, r: 18, hitSet: new Set(), hit: false, melee: true });
    }
    Au.play('fireball'); G.haptic('heavy'); FX.embers(cx(p), p.y + 20, 16);
    FX.text(cx(p), p.y - 24, '🌪️ SIU! SIU! SIU!', '#6a1b9a', 22);
    return true;
  }
  /** Where a leap that wants to go `want` px ahead can land on solid ground (past the next pit, never in one). */
  function safeLandX(x0, dir, want) {
    const pits = (G.world.pits || []).map(q => dir > 0 ? q : { x: 2 * x0 - (q.x + q.w), w: q.w });   // mirror for a leftward leap
    let tx = x0 + want;
    const pit = pits.filter(q => q.x + q.w > x0 + 10 && q.x < x0 + want + 220).sort((a, b) => a.x - b.x)[0];
    if (pit) tx = Math.max(tx, pit.x + pit.w + 70);
    for (let i = 0; i < 4; i++) { const q = pits.find(q => tx > q.x - 30 && tx < q.x + q.w + 50); if (!q) break; tx = q.x + q.w + 70; }
    return dir > 0 ? Math.min(tx, G.world.length - 120) : Math.max(2 * x0 - tx, 60);
  }
  function stormJump(p) {
    setPose(p, 0); p.rollT = 0;
    p.vy = -P.jumpV * 1.75; p.onGround = false; p.coyote = 0; p.yellPose = 24; p.inv = Math.max(p.inv, 80);
    const t = Math.round(2 * P.jumpV * 1.75 / P.grav);   // frames until Siu is back at the same height
    if (G.mode === 'voice') {
      const x0 = cx(p), tx = safeLandX(x0, 1, 300);
      p.leapDir = 1; p.leapV = clamp((tx - x0) / t, 2.5, 11); p.leapT = Math.min(68, t);
    } else { p.vx = 0; p.vertT = Math.round(t * 0.55); }   // Tap: straight up
    discover('leap');
    Au.play('jump', 1.7); FX.puff(cx(p), p.y + p.h, 14, 'rgba(255,255,255,0.85)', 11); FX.text(cx(p), p.y - 22, 'SIUUUU!', '#d71920', 26); G.haptic('heavy');
  }
  function fireBreath(p) {
    if (p.fireCd > 0) return;
    const dir = p.facing || 1; discover('fire');
    for (const vy of [-0.9, 0, 0.9]) G.shots.push({ k: 'fire', x: cx(p) + dir * 18, y: p.y + 20, vx: dir * 8.5, vy, life: 34, r: 16, hitSet: new Set(), hit: false, melee: true });
    p.fireCd = 90; p.yellPose = 22; Au.play('fireball'); FX.embers(cx(p) + dir * 20, p.y + 20, 14); G.haptic('heavy');
    FX.text(cx(p), p.y - 22, '🔥 SIUUU!', '#ff7a00', 22);
  }
  /* ---- v63 secret stances (Commandos-style): no button, no tutorial ----
     Down / S / swipe down → CROUCH (lower, slower; can creep under low ledges; tucked against a wall or under a
     ledge, demons lose sight of Panda). Keep holding ~0.6 s while still → PRONE (flat: level shots fly over,
     demons only notice Panda up close). Down while sprinting → ROLL (quick, nothing can hurt Panda for a moment).
     Lie still for 3 s while prone → PLAY DEAD (small demons sniff and walk past; then K.O. them from behind). */
  const HS = [58, 36, 22];
  function setPose(p, k) {
    p.pose = p.pose || 0;
    if (p.pose === k) return true;
    const nh = HS[k], oh = p.h;
    if (nh > oh) {   // getting up needs room overhead
      const test = { x: p.x + 2, y: p.y + oh - nh, w: p.w - 4, h: nh - oh };
      if (G.world.solids.some(s => s.active && overlap(test, s))) return false;
    }
    p.y += oh - nh; p.h = nh; p.pose = k; if (k !== 2) { p.stillT = 0; p.playDead = false; }
    return true;
  }
  function posture(p, inp) {
    if (p.rollT > 0) {
      p.rollT--; p.vx = p.rollDir * 7.4; p.facing = p.rollDir;
      if (p.rollT === 0 && !setPose(p, inp.down ? 1 : 0)) setPose(p, 1);
      return;
    }
    if (inp.down && p.onGround) {
      inp.downT = (inp.downT || 0) + 1;
      if (!p.pose) {
        if (Math.abs(p.vx) > 5.2) {
          setPose(p, 1); p.rollT = 26; p.rollDir = Math.sign(p.vx) || p.facing;
          Au.play('jump', 0.7); FX.puff(cx(p), p.y + p.h, 6, 'rgba(150,130,110,0.5)', 7); G.haptic('light'); discover('roll');
          return;
        }
        setPose(p, 1); discover('crouch');
      }
      if (p.pose === 1 && inp.downT > 36 && Math.abs(p.vx) < 1.5) { setPose(p, 2); discover('prone'); }
    } else {
      inp.downT = 0;
      if (p.pose && !setPose(p, 0) && p.pose === 2) setPose(p, 1);
    }
    if (p.pose === 2 && p.onGround && Math.abs(p.vx) < 0.3) { if (++p.stillT === 180) p.playDead = true; }
    else { p.stillT = 0; p.playDead = false; }
  }
  /** 0: seen normally · 1: crouched in cover (wall beside or ledge overhead) · 2: prone */
  function coverOf(p) {
    if (p.pose && inBush(p)) return { k: p.pose, bush: true };
    if (p.pose === 2) return { k: 2 };
    if (p.pose !== 1) return { k: 0 };
    const c = { k: 1, l: false, r: false, up: false };
    for (const s of solidsNear(p, 16)) {
      if (!s.active || s.y > p.y + 4 || s.y + s.h < p.y + p.h - 6) {
        if (s.active && s.y + s.h <= p.y + 1 && s.y + s.h > p.y - 28 && s.x < p.x + p.w && s.x + s.w > p.x) c.up = true;   // low ledge overhead
        continue;
      }
      if (s.x >= p.x + p.w - 2 && s.x - (p.x + p.w) < 14) c.r = true;
      if (s.x + s.w <= p.x + 2 && p.x - (s.x + s.w) < 14) c.l = true;
    }
    return c;
  }
  function seesPanda(e, c, adx, dx) {
    if (G.p.exposedT > 0) return true;
    if (c.bush && e.type !== 'boss') return false;
    if (e.lureT > 0) return adx < 50;
    if (G.p.playDead && e.type !== 'boss') return false;
    if (c.k === 2) return adx < 110;
    if (c.k === 1) return adx < 70 || !(c.up || (dx < 0 ? c.r : c.l));   // dx = Panda − demon: demon on the right → wall on the right hides
    return true;
  }

  /* ---- v64 secrets (1.0.7) ----
     CHESTNUT DECOY (Commandos thief style): Siu while crouched or prone lobs a chestnut far ahead; it lands with a
     "tock!" and demons nearby turn and go to sniff the noise for ~3 s (they ignore Panda unless bumping into her).
     BAMBOO BUSH: prone (or crouched) inside a bamboo clump = invisible, even to demons walking right past.
     SNEEZE (found only by accident): in Voice mode, shouting while prone makes Siu sneeze — every demon around
     turns, and Panda is seen for 2 s. */
  function throwNut(p) {
    if (p.nutCd > 0) return;
    const dir = p.facing || 1;
    G.nuts.push({ x: cx(p) + dir * 10, y: p.y + 4, vx: dir * 6.2, vy: -7.2, rot: 0 });
    p.nutCd = 60; p.atkPose = 8; Au.play('throw', 0.6); G.haptic('light');
  }
  function updateNuts() {
    for (const n of G.nuts) {
      n.vy = Math.min(P.maxFall, n.vy + 0.42); n.x += n.vx; n.y += n.vy; n.rot += 0.3;
      if (n.y > H + 40) { n.dead = true; continue; }
      if (solidAt(n.x, n.y + 5) || solidAt(n.x + Math.sign(n.vx) * 5, n.y)) {
        n.dead = true; Au.play('land'); FX.debris(n.x, n.y, 5, '#7a4a1e'); FX.text(n.x, n.y - 18, 'tock!', '#7a4a1e', 15);
        let lured = 0;
        for (const e of G.enemies) {
          if (!e.alive || e.type === 'boss' || e.fly || e.state === 'charge' || e.state === 'perch') continue;
          if (Math.abs(cx(e) - n.x) < 340 && Math.abs((e.y + e.h) - n.y) < 120) { e.lureX = n.x; e.lureT = 190; e.alertT = 24; e.aggroOn = false; lured++; }
        }
        if (lured) discover('nut');
      }
    }
    G.nuts = G.nuts.filter(n => !n.dead);
  }
  /** Bamboo clumps on wide flat ground, ~1 per 900 px (not near the start or the goal). */
  function placeBushes(from, to, seed) {
    let r = seed || 1; const rr = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (const gs of G.world.groundSpots) {
      if (gs.b < from || gs.a > to || gs.b - gs.a < 140) continue;
      for (let x = Math.max(gs.a + 50, from + 320); x < Math.min(gs.b - 50, to - 400); x += 700 + rr() * 500) {
        if (rr() < 0.55 && !G.bushes.some(b => Math.abs(b.x - x) < 400)) G.bushes.push({ x, w: 96, seed: rr() * 9 });
      }
    }
  }
  function inBush(p) { const c = cx(p); return p.pose && p.onGround && G.bushes.some(b => c > b.x - b.w / 2 + 8 && c < b.x + b.w / 2 - 8); }
  function sneeze(p) {
    p.exposedT = 120; p.playDead = false; p.stillT = 0;
    FX.text(cx(p), p.y - 26, 'HAT-CHOO!', '#111', 22); FX.puff(cx(p) + p.facing * 22, p.y + 6, 8, 'rgba(200,230,255,0.8)', 6); FX.addShake(3);
    Au.play('hurt', 1.4); G.haptic('medium');
    for (const e of G.enemies) if (e.alive && Math.abs(cx(e) - cx(p)) < 420) { e.alertT = 40; e.aggro = true; e.lureT = 0; e.dir = Math.sign(cx(p) - cx(e)) || e.dir; }
    discover('sneeze');
  }
  function drawBush(g, b, camX, front) {
    const x = b.x - camX, base = GROUND + 2;
    g.save();
    for (let k = 0; k < 9; k++) {
      const off = (k - 4) * (b.w / 9) + Math.sin(b.seed + k * 1.7) * 4, h = 70 + ((k * 37 + b.seed * 10) % 28) - (front ? 18 : 0);
      const sway = Math.sin(G.t * 0.03 + k + b.seed) * 2;
      g.strokeStyle = front ? (k % 2 ? '#2f7d32' : '#3f9a44') : (k % 2 ? '#256628' : '#33833a'); g.lineWidth = 6;
      g.beginPath(); g.moveTo(x + off, base); g.quadraticCurveTo(x + off + sway, base - h / 2, x + off + sway * 2, base - h); g.stroke();
      g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 6;
      for (let j = 1; j < 3; j++) { const yy = base - h * j / 3; g.beginPath(); g.moveTo(x + off + sway * j / 3 - 3, yy); g.lineTo(x + off + sway * j / 3 + 3, yy); g.stroke(); }
      g.fillStyle = front ? '#4caf50' : '#3b8f40';
      for (let j = 0; j < 2; j++) { const lx = x + off + sway * 2, ly = base - h + 8 + j * 14, d = (k + j) % 2 ? 1 : -1;
        g.beginPath(); g.ellipse(lx + d * 11, ly, 13, 4, d * 0.5, 0, Math.PI * 2); g.fill(); }
    }
    g.restore();
  }

  /* ---- v64 TOP-SECRET moves (no hint at all; found by accident or passed on between players) ----
     KAWARIMI (two-finger double tap on the game area · keys Q+E together): Siu leaves a bamboo log behind, every
       shot close by hits the log, and Siu reappears behind the nearest demon and knocks it out (a boss takes 2).
       Once per level, and only when a threat is near, so it always saves Siu in that moment.
     SMOKE ORB (v65, no button any more): on hard levels, when Siu is in real trouble (last heart, or cornered by a
       crowd), a barely visible wisp of smoke may drift up next to Siu - at most once per level. Touching it hides Siu
       for 3 s: no demon, shot or rock can touch Siu, pits still can, and attacking ends it.
     KATANA THROW (v65): in an emergency, crouching + attack with the katana hurls the whole blade forward. It cuts
       through every demon in its path (a boss loses 3), then sticks in the ground - Siu must go and pick it up again.
     Fair on the leaderboards: the same rules for everyone, in both Voice and Tap. */
  const ghost = (p) => p.invisible || p.cloakT > 0;
  G.swap = function () {
    const p = G.p; if (G.state !== 'play' || !p || p.dead) return;
    if (p.swapUsed) { FX.text(cx(p), p.y - 26, '…', 'rgba(70,70,70,0.5)', 16); return; }
    let tgt = null, best = 300;
    for (const e of G.enemies) { if (!e.alive || e.stunT > 0) continue; const d = Math.hypot(cx(e) - cx(p), cy(e) - cy(p)); if (d < best) { best = d; tgt = e; } }
    const shots = G.eshots.filter(f => Math.hypot(f.x - cx(p), f.y - cy(p)) < 220);
    if (!tgt && !shots.length && !G.rocks.some(r => !r.dead && Math.abs(r.x - cx(p)) < 160)) { FX.text(cx(p), p.y - 26, '…?', 'rgba(70,70,70,0.5)', 16); return; }
    p.swapUsed = true; setPose(p, 0) || setPose(p, 1);
    G.logs.push({ x: cx(p), y: p.y + p.h, t: 70 });
    FX.puff(cx(p), cy(p), 16, 'rgba(240,240,240,0.9)', 12); Au.play('invisible', true); G.haptic('heavy');
    for (const f of shots) { f.life = 0; FX.sparkle(f.x, f.y, 6, '#fff'); }
    p.swapT = 60; p.inv = 0;
    if (tgt) {
      const back = -(tgt.dir || 1), nx = back > 0 ? tgt.x + tgt.w + 4 : tgt.x - p.w - 4, ny = tgt.fly ? p.y : tgt.y + tgt.h - p.h;
      const test = { x: nx, y: ny, w: p.w, h: p.h };
      if (!G.world.solids.some(s => s.active && overlap(test, s)) && solidAt(nx + p.w / 2, ny + p.h + 6)) { p.x = nx; p.y = ny; p.vx = 0; p.vy = 0; }
      p.facing = Math.sign(cx(tgt) - cx(p)) || p.facing;
      FX.puff(cx(p), cy(p), 12, 'rgba(240,240,240,0.9)', 10);
      if (tgt.type === 'boss') hitEnemy(tgt, 2, 'sword', p.facing);
      else { tgt.stunT = 0; killEnemy(tgt, 'sword'); }
      p.atkPose = 14;
    }
    FX.banner('KAWARIMI!', '#111', '🪵', 80); discover('swap'); G.hud();
  };
  function cloak(p, frames) {
    p.cloakT = frames;
    FX.puff(cx(p), cy(p), 22, 'rgba(90,90,90,0.55)', 14); Au.play('invisible', true); G.haptic('medium');
    FX.banner('🌫️', '#555', Math.round(frames / 60) + ' s', 70); discover('cloak'); G.hud();
  }
  /** Siu is in an emergency: last heart, or 3+ demons close (2+ on hard levels). */
  function emergency(p) {
    let n = 0; for (const e of G.enemies) if (e.alive && !(e.stunT > 0) && Math.hypot(cx(e) - cx(p), cy(e) - cy(p)) < 260) n++;
    return p.lives <= 1 && n >= 1 || n >= (G.cfg.hard ? 2 : 3);
  }
  function smokeOrb(p) {   // at most once per level, hard levels only, rare
    const o = G.smoke;
    if (o) {
      o.t--; o.ph += 0.06;
      if (o.t <= 0) { G.smoke = null; return; }
      if (Math.abs(o.x - cx(p)) < 26 && Math.abs(o.y - cy(p)) < 34) { G.smoke = null; cloak(p, 180); }
      return;
    }
    if (G.smokeDone || !G.cfg.hard || G.cfg.bonus || G.endless || G.t % 30) return;
    if (!emergency(p)) return;
    G.smokeDone = true;
    if (Math.random() > 0.4) return;
    const x = cx(p) + p.facing * 70;
    if (!solidAt(x, p.y + p.h + 6) || solidAt(x, cy(p))) { G.smokeDone = false; return; }
    G.smoke = { x, y: cy(p) - 6, t: 360, ph: 0 };
  }
  /** The katana flies: pierces everything in its path, then lands - Siu has to fetch it. */
  function throwKatana(p) {
    p.sword = false; p.atkCd = 26; p.atkPose = 16;
    G.shots.push({ k: 'katana', x: cx(p) + p.facing * 16, y: p.y + 20, vx: p.facing * 13, vy: 0, life: 64, r: 26, hitSet: new Set(), hit: false, melee: true, rot: 0 });
    Au.play('sword'); Au.play('throw'); G.haptic('heavy'); FX.addShake(5);
    FX.banner('⚔️ KATANA!', '#111', '', 70); discover('katana'); G.hud();
  }
  function uncloak(p) { if (p.cloakT > 0) { p.cloakT = 0; FX.puff(cx(p), cy(p), 10, 'rgba(90,90,90,0.5)', 9); Au.play('invisible', false); } }

  /** Long "SIUUUU" (voice) or holding SIU (tap): two more shuriken fanned up & down = triple shot.
      With the sword: one big wide slash instead. */
  G.siuBurst = function () {
    if (G.state !== 'play') return;
    const p = G.p, dir = p.facing;
    if (p.pose) return;
    uncloak(p);
    if (p.sword) {
      G.shots.push({ k: 'wave', x: cx(p) + dir * 8, y: p.y + 24, vx: dir * 8, vy: 0, life: 13, r: 40, hitSet: new Set(), hit: false, big: true, melee: true });
      p.atkCd = 26; p.atkPose = 16; Au.play('sword');
    } else {
      let n = 0;
      for (const vy of [-1.05, 1.05]) {
        if (p.ammo === 0) break;
        G.shots.push({ k: 'star', x: cx(p) + dir * 14, y: p.y + 22, vx: dir * 11.2, vy, life: 90, r: 10, hit: false, rot: 0 });
        if (p.ammo > 0) p.ammo--; n++;
      }
      if (!n) return;
      p.atkCd = 16; p.atkPose = 14; Au.play('throw');
    }
    p.yellPose = 18; if (G.X) G.X.loud();
    FX.text(cx(p), p.y - 24, I.t('t_triple'), '#d71920', 18); G.haptic('medium'); G.hud();
  };

  G.toggleInvisible = function () {
    if (G.account !== 'dev' || !G.p) return;
    G.p.invisible = !G.p.invisible; Au.play('invisible', G.p.invisible);
    FX.banner(G.p.invisible ? I.t('invisible') + ' 👻' : '👁', '#555', '', 60); G.hud();
  };

  function damage(source) {
    const p = G.p;
    if (G.state !== 'play' || ghost(p) || p.inv > 0 || p.armor > 0 || p.rollT > 0 || p.swapT > 0) return false;
    if (G.account === 'dev') { p.inv = 30; FX.text(cx(p), p.y - 14, I.t('immortal'), '#999', 14); return false; }
    p.lives--; p.inv = 100; G.stats.damage++;
    G.stats.combo = 0; if (G.on.hurt) G.on.hurt();
    const away = source ? Math.sign(cx(p) - (source.x + (source.w || 0) / 2)) || -p.facing : -p.facing;
    p.vx = away * 6; p.vy = -6.5;
    FX.addShake(9); FX.puff(cx(p), cy(p), 8, 'rgba(215,25,32,0.5)'); Au.play('hurt'); G.haptic('heavy');
    FX.text(cx(p), p.y - 16, '−1 ♥', '#d71920', 22);
    if (p.lives <= 0) gameOver();
    G.hud();
    return true;
  }

  function fellInPit() {
    const p = G.p;
    Au.play('fall'); FX.addShake(6); G.haptic('heavy');
    if (G.account !== 'dev') {
      p.lives--; G.stats.damage++; G.stats.combo = 0; if (G.on.hurt) G.on.hurt();
      if (p.lives <= 0) { gameOver(); return; }
    }
    const spot = (G.checkpoint && G.checkpoint.x > p.lastSafe.x) ? { x: G.checkpoint.x - 14, y: GROUND - p.h } : p.lastSafe;
    p.x = spot.x; p.y = spot.y - 4; p.vx = 0; p.vy = 0; p.inv = 120;
    depenetrate(p);
    // give the player breathing room after respawn
    for (const e of G.enemies) if (e.alive && e.type !== 'boss' && Math.abs(cx(e) - cx(p)) < 170) { e.x += Math.sign(cx(e) - cx(p) || 1) * 120; e.state = e.state === 'perch' ? 'perch' : 'patrol'; e.vx = 0; depenetrate(e); }
    FX.text(cx(p), p.y - 16, G.account === 'dev' ? '↺' : '−1 ♥', '#d71920', 22);
    G.hud();
  }

  /** Damage a demon. Big demons on hard levels need 2–3 hits; stomp, shield and pits still kill at once. */
  /** v64: a punch only stuns (dizzy stars); punches in quick succession (3 within ~1.2 s) knock the demon out for good.
      From behind it counts double and the demon stays out cold longer. Bosses just take 1. */
  function punchHit(e, dirx, sh) {
    if (e.type === 'boss') { hitEnemy(e, 1, 'sword', dirx); FX.text(sh.x, sh.y - 16, 'POW!', '#111', 18); return; }
    const behind = Math.sign(e.dir || 0) === dirx;
    e.punchN = G.t - (e.punchT || -999) < 75 ? (e.punchN || 0) + (behind ? 2 : 1) : (behind ? 2 : 1); e.punchT = G.t;
    if (e.punchN >= 3) { e.stunT = 0; killEnemy(e, 'sword'); FX.text(sh.x, sh.y - 30, 'K.O.!', '#111', 22); discover('ko'); return; }
    e.stunT = behind ? 240 : 100; e.vx = dirx * 2.5; e.flash = 10; e.lureT = 0; e.pitLeapT = 0;
    e.state = e.type === 'bat' ? 'fly' : e.type === 'marten' ? 'tired' : e.type === 'diver' && e.state === 'perch' ? 'perch' : 'patrol';
    Au.play('block'); FX.sparkle(cx(e), e.y, 8, '#ffd23a'); FX.text(sh.x, sh.y - 16, behind ? 'BONK!' : 'POW!', '#111', 18);
  }
  function hitEnemy(e, dmg, how, dirx) {
    if (!e.alive) return;
    if (e.type === 'boss') { killEnemy(e, how); return; }          // the boss has its own HP + invulnerability window
    e.hp -= dmg;
    if (e.hp <= 0) { killEnemy(e, how); return; }
    e.flash = 14; e.hpShow = 120;
    e.vx = (dirx || 1) * 3.4; if (e.onGround) { e.vy = -3.5; e.onGround = false; }
    if (e.type === 'charger' && (e.state === 'charge' || e.state === 'windup')) { e.state = 'stun'; e.timer = 34; }
    Au.play('block'); FX.sparkle(cx(e), cy(e), 10, '#fff'); FX.addShake(2); G.haptic('light');
    FX.text(cx(e), e.y - 22, '−' + dmg, '#d71920', 16);
  }

  function killEnemy(e, how) {
    if (!e.alive) return;
    if (e.type === 'boss' && how !== 'pit') {
      if (e.hitCd > 0) return;
      e.hp--; e.flash = 24; e.hitCd = 12; FX.confettiBurst(cx(e), e.y + 20, 12); Au.play('block'); FX.addShake(4);
      if (e.hp > 0) { G.hud(); return; }
    }
    e.alive = false;
    const s = G.stats;
    s.kills++; if (how === 'stomp') s.stomps++; s.combo++; s.comboT = 300; s.maxCombo = Math.max(s.maxCombo, s.combo);
    const pts = (e.score || 100) + (s.combo > 1 ? s.combo * 25 : 0) + (how === 'stomp' ? 50 : 0) + (how === 'pit' ? -50 : 0);
    s.score += pts;
    FX.confettiBurst(cx(e), cy(e), e.type === 'boss' ? 120 : 30, null, e.type === 'boss' ? 9 : 6);
    FX.puff(cx(e), cy(e), 10, 'rgba(15,15,15,0.55)', 10); FX.embers(cx(e), cy(e), 10);
    FX.text(cx(e), e.y - 6, (how === 'stomp' ? I.t('t_stomp') + ' ' : how === 'pit' ? I.t('t_pitko') + ' ' : '') + '+' + pts, '#d71920', 20);
    Au.play(how === 'stomp' ? 'stomp' : 'kill', s.combo); G.haptic('medium');
    if (s.combo >= 3) { FX.banner(I.t('t_combo') + s.combo, '#d71920', s.combo >= 6 ? I.t('t_unstop') : ''); Au.play('combo', s.combo); }
    if (s.combo === 5 || s.combo === 10 || s.combo === 15) {   // v65: chained kills pay out coins
      const bonus = s.combo * 2; s.coins += bonus; s.score += bonus * 10; Au.play('coin');
      FX.text(cx(G.p), G.p.y - 34, '+' + bonus + ' 🪙', '#e0a800', 22);
    }
    // Big demons may drop shuriken (keeps multi-hit levels fair)
    if (e.maxHp > 1 && e.type !== 'boss' && how !== 'pit' && e.onGround && G.p.ammo >= 0 && Math.random() < 0.5)
      G.items.push({ type: 'ammo', x: cx(e), y: e.y + e.h - 34, phase: 0, got: false, drop: true });
    if (e.type === 'boss') {
      FX.banner(e.cat ? G.X.T('leoDown') : I.t('t_bossdown'), '#d71920', '', 150); FX.addShake(16);
      if (G.world.gateSolid) G.world.gateSolid.active = false;
      Au.play('win');
    }
    if (G.X) G.X.killed(e, how);
    if (G.on.kill) G.on.kill(e, how);
    G.hud();
  }

  function pickup(it) {
    const p = G.p, s = G.stats;
    it.got = true; s.items++;
    let label = '', big = false;
    const doType = (type) => {
      switch (type) {
        case 'heart': p.lives = Math.min(p.maxLives + 2, p.lives + 1); label = I.t('t_heart'); break;
        case 'ammo': if (p.ammo >= 0) p.ammo += G.cfg.hard ? 5 : 4; label = I.t('t_ammo'); break;
        case 'armor': p.stored.armor = true; label = I.t('t_ready'); big = true; if (G.mode === 'voice') G.equip(); else FX.banner('🛡 ' + I.t('t_ready'), '#d71920'); break;
        case 'shield': p.stored.shield = true; label = I.t('t_ready'); big = true; if (G.mode === 'voice') G.equip(); else FX.banner('◉ ' + I.t('t_ready'), '#d71920'); break;
        case 'leaf': case 'stem': case 'shoot': label = G.X.food(type); big = type === 'shoot'; break;
        case 'sword': if (G.mode === 'voice') { p.stored.shield = true; G.equip(); label = '◉'; break; } p.sword = true; label = '⚔'; big = true; FX.banner(I.t('t_sword'), '#d71920'); break;
      }
    };
    if (it.type === 'coin') {
      s.coins++; s.score += 20; Au.play('coin'); FX.sparkle(it.x, it.y, 8, '#ffcc00'); G.hud(); if (G.on.coin) G.on.coin(); return;
    }
    if (it.type === 'mystery') {
      FX.puff(it.x, it.y, 10, 'rgba(0,0,0,0.4)');
      if (Math.random() < G.cfg.bad) {
        // Bad luck! A spiked demon drops in, or a rock shower.
        FX.banner(I.t('t_badluck'), '#555'); Au.play('miss'); G.haptic('error');
        if (Math.random() < 0.6) spawnDropper(it.x + 140 * (Math.random() < 0.5 ? -1 : 1), 'spiky');
        else for (let k = 0; k < 3; k++) G.rocks.push({ x: p.x + rnd(-80, 220), y: -30 - k * 60, vy: 0, warn: 50 + k * 15, r: 15 });
        G.hud(); return;
      }
      const pool = ['heart', 'armor', 'shield'].concat(G.mode === 'voice' ? [] : ['sword']).concat(p.ammo >= 0 ? ['ammo', 'ammo'] : ['heart']);
      const type = pool[Math.floor(Math.random() * pool.length)];
      doType(type); s.score += 100;
      FX.banner(I.t('t_lucky'), '#c99a00', label); Au.play('lucky'); FX.confettiBurst(it.x, it.y, 50, null, 8); G.haptic('success');
      if (G.on.item) G.on.item(type);
      G.hud(); return;
    }
    doType(it.type);
    if (G.on.item) G.on.item(it.type);
    s.score += 50;
    if (it.lucky) { FX.banner(I.t('t_lucky'), '#c99a00', label); Au.play('lucky'); FX.confettiBurst(it.x, it.y, 50, null, 8); }
    else { Au.play('pickup'); FX.confettiBurst(it.x, it.y, big ? 36 : 22, null, 6); if (!big) FX.text(it.x, it.y - 18, label, '#d71920', 18); }
    FX.sparkle(it.x, it.y, 12, '#ffcc00'); G.haptic('success');
    G.hud();
  }

  function spawnDropper(x, type) {
    const T = ETYPES[type];
    const e = makeEnemy({ type, x, y: -20, aggro: true }, 0);
    e.y = -T.h - 20; e.vx = Math.sign(cx(G.p) - x) * 2.4; e.state = 'drop'; e.alertT = 60;
    G.enemies.push(e); G.stats.total++;
  }

  function gameOver() {
    const p = G.p; p.dead = true; G.state = 'dying'; p.vx = 0; p.vy = -9;
    Au.stopMusic(); Au.play('gameOver'); G.haptic('error');
    setTimeout(() => { G.state = 'over'; if (G.on.over) G.on.over(result(false)); }, 1400);
  }

  /** Continue after game over (rewarded ad, coins, or the free continue of the no-ads purchase). */
  G.revive = function () {
    if (G.state !== 'over' && G.state !== 'dying') return false;
    const p = G.p, safe = G.checkpoint || p.lastSafe;
    p.dead = false; p.lives = 1; p.x = safe.x; p.y = safe.y; p.vx = 0; p.vy = 0; p.inv = 180; p.onGround = false;
    G.revived++; G.state = 'play'; G.stats.assisted = true; G.stats.bought++;   // v43: a continue never adds rating points
    for (const e of G.enemies) if (e.alive && e.type !== 'boss' && Math.abs(e.x - p.x) < 260) e.x += Math.sign(e.x - p.x || 1) * 260;
    G.eshots = []; Au.startMusic(G.cfg.theme, G.level * 97); FX.banner('♥ +1', '#d71920', '', 70); FX.confettiBurst(cx(p), p.y, 40); G.hud();
    return true;
  };

  function levelClear() {
    G.state = 'cleared'; const p = G.p; p.cheer = 1; p.vx = 0; p.inv = 0;
    const s = G.stats;
    const timeBonus = Math.max(0, Math.round((G.cfg.par * 60 - s.time) / 60) * 10);
    // v43 fair play: hearts bought with coins / items / continues never score; Perfect needs a clean, unassisted run
    const ownLives = Math.max(0, Math.min(s.startLives, p.lives - s.bought));
    const lifeBonus = ownLives * 100, perfect = s.damage === 0 && !s.assisted ? 1000 : 0;
    s.timeBonus = timeBonus; s.lifeBonus = lifeBonus; s.perfect = perfect;
    s.score += timeBonus + lifeBonus + perfect;
    Au.stopMusic(); Au.play('win'); G.haptic('success');
    FX.confettiBurst(cx(p), p.y, 90, null, 10);
    setTimeout(() => { G.state = 'clear'; if (G.on.clear) G.on.clear(result(true)); }, 1100);
  }

  /** v43 RATING (0–1000 per level) — the same scale in Voice and Tap, whatever the number of demons:
   *  demons 400 (share defeated) · own hearts 200 (bought hearts don't count) · speed 150 (full at 70% of par)
   *  combo 150 (full at ×min(8, demons)) · skill 100 (near-misses + stomps, full at 6). S ≥ 900 · A ≥ 750 · B ≥ 550 · C. */
  G.rating = function () {
    const s = G.stats, p = G.p, cfg = G.cfg || {};
    const cl = (v) => Math.max(0, Math.min(1, v));
    const own = Math.max(0, Math.min(s.startLives, p.lives - s.bought));
    const parF = (cfg.par || 100) * 60 * 0.7;
    const parts = {
      kills: Math.round(400 * (s.total ? cl(s.kills / s.total) : 1)),
      lives: Math.round(200 * cl(own / Math.max(1, s.startLives))),
      speed: Math.round(150 * cl(parF / Math.max(1, s.time))),
      combo: Math.round(150 * (s.total ? cl(s.maxCombo / Math.max(2, Math.min(8, s.total))) : 1)),
      skill: Math.round(100 * cl((s.near + s.stomps) / 6)),
    };
    const total = parts.kills + parts.lives + parts.speed + parts.combo + parts.skill;
    return { total, parts, grade: total >= 900 ? 'S' : total >= 750 ? 'A' : total >= 550 ? 'B' : 'C' };
  };

  function result(win) {
    const s = G.stats;
    const clean = s.damage === 0 && !s.assisted;
    // v65: five stars - clear · 60% of demons · no life lost · every demon · inside the par time
    const starFlags = [win, win && s.kills >= Math.ceil(s.total * 0.6), clean && win, win && s.kills >= s.total, win && s.time <= (G.cfg.par || 100) * 60];
    const stars = starFlags.filter(Boolean).length;
    const rt = win && !G.endless ? G.rating() : null;
    return { rating: rt ? rt.total : 0, parts: rt ? rt.parts : null, grade: rt ? rt.grade : '', assisted: s.assisted, win, endless: G.endless, level: G.level, score: s.score, kills: s.kills, total: s.total, maxCombo: s.maxCombo, near: s.near, time: s.time, coins: s.coins, damage: s.damage, stars, starFlags, yell: Math.round(Math.min(1.25, V.peakLevel) * 80), timeBonus: s.timeBonus || 0, lifeBonus: s.lifeBonus || 0, perfect: s.perfect || 0 };
  }

  /* ================= update ================= */
  G.update = function () {
    FX.update();
    if (!G.world) return;
    G.t++;
    if (G.state === 'dying' || G.state === 'over') {
      const p = G.p; p.vy += 0.5; p.y += Math.min(p.vy, 10); return;
    }
    if (G.state === 'cleared' || G.state === 'clear') {
      const p = G.p; p.cheer++;
      if (G.t % 40 === 0) FX.confettiBurst(cx(p) + rnd(-200, 200), 120, 18, null, 4);
      return;
    }
    if (G.state !== 'play') return;
    const p = G.p, s = G.stats, inp = G.input, cfg = G.cfg;
    s.time++;
    if (s.comboT > 0 && --s.comboT === 0) { s.combo = 0; G.hud(); }

    depenetrate(p);
    // ----- horizontal intent -----
    let dir = 0, speed = P.run;
    if (G.mode === 'voice') {
      // Voice edition moves RIGHT only. v55: calm walking pace like classic scream games — Panda walks only
      // while you talk (a little faster when you talk louder), no automatic sprint; RUN button still sprints.
      // v56: slower, scream-game pace: silent = stand still, soft talk = slow walk (1.25), normal talk = 1.9 at most
      if (V.moving) {
        dir = 1;
        const th = V.thresholds();
        speed = P.voiceWalk + 0.65 * clamp((V.level - th.move) / Math.max(0.05, th.shout - th.move), 0, 1);
      }
      if (inp.right) { dir = 1; speed = Math.max(speed, P.run); }
      if (inp.run) { dir = 1; speed = P.dash; }
      if (!p.onGround && V.running && p.vx > 0.5) { speed = Math.max(dir ? speed : 0, Math.abs(p.vx)); dir = 1; } // keep the jump's momentum mid-air
    } else {
      dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      // RUN: sprint the way Panda is facing (or the way the arrow points)
      if (inp.run) { if (dir === 0) dir = p.facing || 1; speed = P.dash; }
    }
    p.sprinting = dir !== 0 && speed >= P.dash - 0.01 && Math.abs(p.vx) > P.run + 0.5;
    if (p.pose === 1 && !p.rollT) speed = Math.min(speed, 1.7); else if (p.pose === 2) speed = Math.min(speed, 0.8);   // creep / crawl
    const icy = cfg.ice && p.onGround;                       // ice worlds: slow to start, slow to stop
    const acc = p.onGround ? (icy ? 0.24 : P.accG) : P.accA;
    if (dir !== 0) { p.vx += clamp(dir * speed - p.vx, -acc, acc); p.facing = dir; }
    else p.vx *= p.onGround ? (icy ? 0.975 : 0.72) : 0.96;
    if (G.wind) p.vx += G.wind * (p.onGround ? 0.8 : 1.25);   // gusts push Panda (stronger in the air)
    if (Math.abs(p.vx) < 0.05) p.vx = 0;
    if (p.fireCd > 0) p.fireCd--; if (p.nutCd > 0) p.nutCd--; if (p.exposedT > 0) p.exposedT--; if (p.swapT > 0) p.swapT--;
    smokeOrb(p);
    if (p.cloakT > 0 && --p.cloakT === 0) { FX.puff(cx(p), cy(p), 10, 'rgba(90,90,90,0.5)', 9); Au.play('invisible', false); }
    if (p.stormT > 0 && --p.stormT === 0 && !p.dead) stormJump(p);
    if (p.vertT > 0) { p.vertT--; p.vx = 0; }
    if (p.leapT > 0) { p.leapT--; p.vx = p.leapDir * p.leapV; p.facing = p.leapDir; if (p.onGround && p.vy >= 0 && p.leapT < 70) p.leapT = 0; }
    else if (p.onGround) { p.superUsed = false; p.leapUsed = false; }
    posture(p, inp);

    // ----- jump -----
    if (inp.jumpQueued > 0) inp.jumpQueued--;
    if (inp.jumpQueued > 0 && p.pose === 2 && inp.jumpVoice && G.mode === 'voice') { inp.jumpQueued = 0; sneeze(p); }   // shouting while lying flat…
    if (inp.jumpQueued > 0 && p.pose) { p.rollT = 0; if (!setPose(p, 0)) inp.jumpQueued = 0; }   // no room to stand up: stay low
    if (inp.jumpQueued > 0 && (p.onGround || p.coyote > 0)) {
      const byVoice = G.mode === 'voice' && inp.jumpVoice;
      const tier = G.mode === 'voice' ? (byVoice ? voiceTier(inp.jumpPower) : 2) : 0;   // JUMP button = the middle jump
      const pw = G.mode === 'voice' ? VJ[tier].pw : 1;
      const fast = Math.abs(p.vx) > P.run + 0.8;              // running jump: a bit higher, carries speed far
      const boost = fast ? 1.08 : 1;
      if (fast) { p.vx = Math.sign(p.vx) * Math.max(Math.abs(p.vx), P.dash * 0.97); FX.puff(cx(p) - p.facing * 14, p.y + p.h, 6, 'rgba(255,255,255,0.7)', 7); }
      p.vy = -P.jumpV * pw * boost; p.onGround = false; p.coyote = 0; inp.jumpQueued = 0;
      Au.play('jump', pw); FX.puff(cx(p), p.y + p.h, 5, 'rgba(120,120,120,0.45)', 6); G.haptic('light');
      if (G.mode === 'voice') {
        p.yellPose = 10;
        // v56: three jumps by loudness — fairly loud: hop · louder: high & far · very loud: very far + guard
        if (!fast) p.vx = Math.max(p.vx, VJ[tier].vx);
        p.vjT = byVoice ? 10 : 0; p.vjTier = tier;                 // the shout keeps growing for ~0.17 s: the jump can still grow
        if (byVoice && tier === 3) { voiceGuard(p); if (G.X) G.X.loud(); }
      }
    }
    // The start of a shout is quieter than its peak: upgrade the jump if the voice gets louder right after take-off
    if (G.mode === 'voice' && p.vjT > 0) {
      p.vjT--;
      const nt = voiceTier(V.level);
      if (nt > p.vjTier && p.vy < 0) {
        p.vy -= P.jumpV * (VJ[nt].pw - VJ[p.vjTier].pw);
        p.vx = Math.max(p.vx, VJ[nt].vx);
        if (nt === 3) voiceGuard(p);
        p.vjTier = nt;
      }
    }
    p.held = G.mode === 'voice' ? (V.shouting || inp.jump) : inp.jump;
    const gHeld = G.mode === 'voice' && p.vjTier ? VJ[p.vjTier].held : P.gravHeld;   // v56: a small hop does not float
    p.vy = Math.min(P.maxFall, p.vy + ((p.vy < 0 && p.held) ? gHeld : P.grav));

    const wasAir = !p.onGround, fallStart = p.airMaxY;
    moveEntity(p, true);
    if (p.x < 0) { p.x = 0; p.vx = 0; }
    if (p.x > G.world.length + 260) p.x = G.world.length + 260;
    if (p.onGround) {
      p.coyote = 6;
      if (wasAir && p.y - fallStart > 70) { p.landT = 8; Au.play('land'); FX.puff(cx(p), p.y + p.h, 6, 'rgba(120,120,120,0.45)', 7); }
      p.airMaxY = p.y;
      const gs = p.ground;
      if (gs && gs.crumble && gs.state === 'idle') { gs.state = 'shake'; gs.t = 0; Au.play('crumble'); }
      if (gs && !gs.crumble && gs.kind !== 'gate' && p.x > gs.x + 24 && p.x + p.w < gs.x + gs.w - 24) p.lastSafe = { x: p.x, y: p.y };
    } else { p.coyote--; p.airMaxY = Math.min(p.airMaxY, p.y); }
    // Spring pads: land on one to bounce very high
    for (const sp of G.springs) {
      if (sp.squash > 0) sp.squash--;
      if (p.onGround && p.vy >= 0 && p.y + p.h >= sp.y + sp.h - 2 && p.x + p.w > sp.x + 6 && p.x < sp.x + sp.w - 6) {
        p.vy = -14.2; p.onGround = false; p.coyote = 0; sp.squash = 12;
        Au.play('jump', 1.3); FX.puff(sp.x + sp.w / 2, sp.y + sp.h, 8, 'rgba(255,255,255,0.8)', 8); G.haptic('medium');
      }
    }
    updateWind();
    if (p.y > H + 70) { fellInPit(); if (G.state !== 'play') return; }

    // timers
    if (p.inv > 0) p.inv--; if (p.armor > 0) p.armor--; if (p.shield > 0) p.shield--;
    if (p.atkCd > 0) p.atkCd--; if (p.atkPose > 0) p.atkPose--; if (p.yellPose > 0) p.yellPose--; if (p.landT > 0) p.landT--;
    if (p.armor === 1 || p.shield === 1) G.hud();
    if (G.trail && Math.abs(p.vx) > 2.2 && G.t % 2 === 0) {   // cosmetic trail bought in the shop
      const tx = cx(p) - p.facing * 12, ty = p.y + p.h - 10 - Math.random() * 30;
      const col = G.trail === 'fire' ? (Math.random() < 0.5 ? '#ff7a00' : '#ffd000') : G.trail === 'rainbow' ? 'hsl(' + ((G.t * 9) % 360) + ',95%,55%)' : '#a8dcff';
      FX.parts.push({ k: 'spark', x: tx, y: ty, vx: -p.facing * 0.6, vy: G.trail === 'fire' ? -0.8 : 0.2, life: 26, c: col, g: 0 });
    }

    updateCrumble();
    updateEnemies();
    if (G.state !== 'play') return;
    updateShots();
    updateNuts();
    updateHazards();
    if (G.state !== 'play') return;
    if (G.X) G.X.update(p);

    // items
    const pcx = cx(p), pcy = cy(p);
    for (const it of G.items) if (!it.got && Math.abs(it.x - pcx) < 30 && Math.abs(it.y - pcy) < 42) pickup(it);
    // checkpoints
    for (const cp of G.world.checkpoints) if (!cp.on && pcx > cp.x) { cp.on = true; G.checkpoint = cp; FX.banner(I.t('t_check'), '#111'); Au.play('checkpoint'); FX.confettiBurst(cp.x, cp.y - 80, 30); }
    // goal
    if (G.endless) { if (pcx > G.world.goal - 1600) extendEndless(); endlessStage(pcx); }
    else if (pcx > G.world.goal) levelClear();
    else if (G.world.gateSolid && G.world.gateSolid.active && pcx > G.world.goal - 140 && G.t % 120 === 0) FX.text(G.world.goal, GROUND - 200, I.t('t_gate'), '#d71920', 16);

    // camera
    const target = pcx - G.W * 0.36 + p.facing * 50 + p.vx * 6;
    G.cam.x += (target - G.cam.x) * 0.1;
    G.cam.x = clamp(G.cam.x, 0, G.world.length + 300 - G.W);
  };

  /** ENDLESS: join the next stretch of road (next stage, next world, a bit harder) onto the end of the world. */
  function extendEndless() {
    const last = G.segs[G.segs.length - 1], stage = last.stage + 1;
    const seg = LV.buildEndless(stage), off = G.world.length, w = G.world;
    if (G.X) G.X.layout(seg, 1000 + stage, stage);
    const sh = (o) => Object.assign({}, o, { x: o.x + off });
    seg.solids.forEach(so => { const n = sh(so); n.active = true; if (n.crumble) { n.state = 'idle'; n.t = 0; n.oy = n.y; } w.solids.push(n); });
    seg.pits.forEach(pt => w.pits.push(sh(pt)));
    seg.checkpoints.forEach(cp => w.checkpoints.push(sh(cp)));
    (seg.springs || []).forEach(sp => G.springs.push(Object.assign({ squash: 0 }, sh(sp))));
    seg.groundSpots.forEach(gs => w.groundSpots.push({ a: gs.a + off, b: gs.b + off }));
    placeBushes(off, off + seg.length, stage * 131 + 7);
    const keepCfg = G.cfg; G.cfg = seg.cfg;                       // demons get this stretch's speed and hit points
    let fresh = seg.enemies.filter(e => e.type !== 'boss').map(e => makeEnemy(sh(e)));
    let items = seg.items.map(it => Object.assign({ phase: Math.random() * 6, got: false }, sh(it)));
    G.cfg = keepCfg;
    if (G.mode === 'voice') {                                     // same lighter roster as voice levels
      fresh = fresh.filter((e, i) => i % 5 === 0 || i % 5 === 2 || i % 5 === 4); fresh.forEach(e => { e.hp = e.maxHp = 1; });
      items.forEach(it => { if (it.type === 'sword') it.type = 'shield'; });
    }
    G.enemies.push(...fresh); G.items.push(...items); G.stats.total += fresh.length;
    for (let i = 0; i < (seg.cfg.ambush || 0); i++) G.ambush.push({ x: off + seg.length * (0.38 + 0.3 * i), done: false });
    w.length = off + seg.length; w.goal = off + seg.goal;
    G.segs.push({ start: off, end: w.length, stage, cfg: seg.cfg });
    // forget what is far behind the camera, so a long run stays smooth
    const behind = G.cam.x - 2600;
    w.solids = w.solids.filter(so => so.x + so.w > behind || so === G.p.ground);
    w.pits = w.pits.filter(pt => pt.x + pt.w > behind);
    w.groundSpots = w.groundSpots.filter(gs => gs.b > behind);
    w.checkpoints = w.checkpoints.filter(cp => cp.x > behind || cp === G.checkpoint);
    G.enemies = G.enemies.filter(e => e.alive && e.x > behind);
    G.items = G.items.filter(it => !it.got && it.x > behind);
    G.springs = G.springs.filter(sp => sp.x > behind);
    G.bushes = G.bushes.filter(b => b.x > behind);
    G.ambush = G.ambush.filter(a => !a.done);
    if (G.segs.length > 4) G.segs.shift();
  }
  /** ENDLESS: crossing into the next stretch = next stage (new world look, music, a reward), without stopping. */
  function endlessStage(pcx) {
    const seg = G.segs.find(sg => pcx >= sg.start && pcx < sg.end);
    if (!seg || seg.stage <= G.endless) return;
    const done = G.endless, themeChanged = seg.cfg.theme !== G.cfg.theme;
    G.endless = seg.stage; G.cfg = seg.cfg;
    if (themeChanged) Au.startMusic(G.cfg.theme, G.endless * 97);
    FX.banner('♾ ' + I.levelName(0, G.cfg).toUpperCase(), '#6a1fd0', '', 90);
    if (G.on.endlessStage) G.on.endlessStage(done);
    G.hud();
  }

  function updateWind() {
    const wcfg = G.cfg.wind || 0;
    if (!wcfg) { G.wind = 0; return; }
    G.windT--;
    if (G.windT <= 0) {
      if (G.windOn) { G.windOn = false; G.windT = Math.round(rnd(260, 420)); }
      else if (!G.bossOn) { G.windOn = true; G.windT = Math.round(rnd(150, 230)); G.windDir = Math.random() < 0.75 ? -1 : 1; FX.banner(I.t('t_wind') + (G.windDir < 0 ? ' ←' : ' →'), '#3a7bd5', '', 60); Au.play('rockWarn'); }
    }
    const target = G.windOn && !G.bossOn ? G.windDir * 0.12 * wcfg : 0;   // no wind during the boss fight
    G.wind += (target - G.wind) * 0.05;
    if (Math.abs(G.wind) < 0.002) G.wind = 0;
  }

  function updateCrumble() {
    for (const s of G.world.solids) {
      if (!s.crumble) continue;
      if (s.state === 'shake') { s.t++; if (s.t > 38) { s.state = 'fall'; s.active = false; s.vy = 0; FX.debris(s.x + s.w / 2, s.y, 10, '#8a5a2b'); } }
      else if (s.state === 'fall') { s.vy += 0.5; s.y += s.vy; if (s.y > H + 40) { s.state = 'gone'; s.t = 0; } }
      else if (s.state === 'gone') {
        s.t++;
        if (s.t > 300) {
          const probe = { x: s.x, y: s.oy - 4, w: s.w, h: s.h + 8 };
          if (!overlap(probe, G.p) && !G.enemies.some(e => e.alive && overlap(probe, e))) { s.y = s.oy; s.state = 'idle'; s.active = true; FX.sparkle(s.x + s.w / 2, s.y, 10, '#8a5a2b'); }
        }
      }
    }
  }

  function updateEnemies() {
    const p = G.p, pcx = cx(p), touchable = !ghost(p), cov = coverOf(p);
    for (const e of G.enemies) {
      if (!e.alive) continue;
      const dx = pcx - cx(e), adx = Math.abs(dx), dy = (p.y + p.h) - (e.y + e.h);
      const visible = touchable && seesPanda(e, cov, adx, dx);
      if (adx > 1150 && e.state !== 'drop') continue;   // dormant far away
      e.anim += Math.abs(e.vx) > 0.1 ? Math.abs(e.vx) * 0.5 : 0.08;
      if (e.flash > 0) e.flash--; if (e.hitCd > 0) e.hitCd--; if (e.alertT > 0) e.alertT--; if (e.cd > 0) e.cd--;
      let ignoreLedges = false;
      if (e.stunT > 0) {   // v64: dizzy after a punch
        e.stunT--; e.vx *= 0.8; if (e.fly) e.vy = Math.min(3, (e.vy || 0) + 0.25);
        if (e.stunT === 0) e.alertT = 30;
      } else switch (e.type) {
        case 'imp': case 'spiky': case 'brute': {
          const chase = visible && e.aggro && adx < (e.type === 'brute' ? 380 : 300) && Math.abs(dy) < 100;
          if (chase) {
            if (!e.aggroOn) { e.aggroOn = true; e.alertT = 40; }
            e.dir = Math.sign(dx) || e.dir; e.vx = e.dir * e.speed * 1.7; ignoreLedges = true;
            if (e.type === 'brute' && e.onGround && e.hitWallPrev) e.vy = -9;
          } else {
            e.aggroOn = false; e.vx = e.dir * e.speed;
            if (Math.abs(cx(e) - e.home) > 230) e.dir = Math.sign(e.home - cx(e));
          }
          break;
        }
        case 'spitter': {
          if (e.state === 'windup') {
            e.vx = 0; e.timer--;
            if (e.timer <= 0) {
              e.state = 'patrol'; e.cd = rnd(130, 190) / Math.sqrt(G.cfg.speed);
              const sx = cx(e) + e.dir * 18, sy = e.y + e.h * 0.6, tx = pcx, ty = cy(p);
              const d = Math.hypot(tx - sx, ty - sy) || 1, v = 4.2 * Math.sqrt(G.cfg.speed);
              G.eshots.push({ x: sx, y: sy, vx: (tx - sx) / d * v, vy: (ty - sy) / d * v, life: 260, r: 9, near: false });
              Au.play('fireball');
            }
          } else {
            e.vx = e.dir * e.speed; if (Math.abs(cx(e) - e.home) > 120) e.dir = Math.sign(e.home - cx(e));
            if (visible && e.cd <= 0 && adx < 560 && adx > 50 && lineOfSight(cx(e), e.y + 10, pcx, cy(p))) { e.state = 'windup'; e.timer = 32; e.dir = Math.sign(dx) || 1; }
          }
          break;
        }
        case 'charger': {
          if (e.state === 'windup') { e.vx = 0; if (--e.timer <= 0) { e.state = 'charge'; e.timer = 85; Au.play('charge'); } }
          else if (e.state === 'charge') {
            e.vx = e.dir * 7.4 * Math.sqrt(G.cfg.speed); ignoreLedges = true;
            if (G.t % 4 === 0) FX.puff(cx(e) - e.dir * 20, e.y + e.h, 2, 'rgba(120,120,120,0.4)', 5);
            if (--e.timer <= 0 || e.hitWall) { e.state = 'stun'; e.timer = 50; if (e.hitWall) { FX.addShake(5); FX.debris(cx(e) + e.dir * 25, cy(e), 6); } }
          } else if (e.state === 'stun') { e.vx = 0; if (--e.timer <= 0) { e.state = 'patrol'; e.cd = 90; } }
          else {
            e.vx = e.dir * e.speed; if (Math.abs(cx(e) - e.home) > 200) e.dir = Math.sign(e.home - cx(e));
            if (visible && e.cd <= 0 && adx < 360 && Math.abs(dy) < 60 && lineOfSight(cx(e), cy(e), pcx, cy(p))) { e.state = 'windup'; e.timer = 34; e.dir = Math.sign(dx) || 1; e.alertT = 34; }
          }
          break;
        }
        case 'diver': {
          if (e.state === 'perch') {
            e.vx = 0; e.dir = Math.sign(dx) || -1;
            if (visible && adx < 320 && adx > 30 && dy > 30) { e.state = 'dive'; e.vx = Math.sign(dx) * 5.2; e.vy = -5.5; e.alertT = 30; Au.play('charge'); }
          } else if (e.state === 'dive') {
            ignoreLedges = true; e.vx = e.dir * 5.2;
            if (e.onGround) { e.state = 'patrol'; e.aggro = true; }
          } else {
            const chase = visible && adx < 340 && Math.abs(dy) < 90;
            e.dir = chase ? (Math.sign(dx) || e.dir) : e.dir; e.vx = e.dir * e.speed * (chase ? 1.6 : 1); ignoreLedges = chase;
          }
          break;
        }
        case 'bat': {   // v58: flies in a wavy line, swoops at Panda, then climbs back up
          ignoreLedges = true;
          if (e.state === 'swoop') {
            e.timer--; const ty = p.y + p.h * 0.4 - e.h / 2;
            e.vx = e.dir * 3.6 * Math.sqrt(G.cfg.speed); e.vy = clamp((ty - e.y) * 0.08, -3, 3.4);
            if (e.timer <= 0 || e.hitWall) { e.state = 'fly'; e.cd = rnd(110, 170); }
          } else {
            if (e.y > e.homeY + 4) e.vy = -1.6; else e.vy = Math.sin((G.t + e.seed * 40) * 0.06) * 1.1;
            e.vx = e.dir * e.speed; if (Math.abs(cx(e) - e.home) > 180) e.dir = Math.sign(e.home - cx(e));
            if (visible && e.cd <= 0 && adx < 300 && adx > 40 && dy > -40) { e.state = 'swoop'; e.timer = 70; e.dir = Math.sign(dx) || 1; e.alertT = 26; Au.play('charge'); }
          }
          break;
        }
        case 'hopper': {   // v58: crouches, then leaps toward Panda
          if (e.onGround) {
            e.vx *= 0.6;
            if (e.cd <= 0) {
              const near = visible && adx < 360 && Math.abs(dy) < 140;
              e.dir = near ? (Math.sign(dx) || e.dir) : (Math.abs(cx(e) - e.home) > 160 ? Math.sign(e.home - cx(e)) : e.dir);
              e.vy = near ? -9.5 : -6.5; e.vx = e.dir * (near ? 3.4 : 1.8) * Math.sqrt(G.cfg.speed); e.onGround = false;
              e.cd = near ? rnd(55, 85) : rnd(70, 110); if (near) e.alertT = 16;
            }
          } else ignoreLedges = true;
          break;
        }
        case 'wolf': case 'marten': ignoreLedges = G.X.ai(e, dx, adx, dy, visible); break;
        case 'boss': {
          const arenaA = G.world.goal - 900, arenaB = G.world.goal - 70;
          if (e.state === 'sleep') { e.vx = 0; if (adx < 620) { e.state = 'walk'; e.timer = 120; FX.banner(e.cat ? G.X.T('leo') : I.t('t_boss'), '#d71920', '', 130); Au.play('bossRoar'); FX.addShake(10); G.bossOn = true; } break; }
          e.dir = Math.sign(dx) || e.dir;
          // Fairness: never leave Panda without a way to hurt the boss (gate stays locked until he falls)
          if (p.ammo === 0 && !p.sword && p.shield <= 0 && !p.stored.shield && (G.t % 300 === 0) &&
              !G.items.some(i => !i.got && (i.type === 'ammo' || i.type === 'sword') && Math.abs(i.x - pcx) < 450)) {
            const ix = clamp(pcx - p.facing * 120, arenaA - 200, arenaB - 40);
            G.items.push({ type: Math.random() < 0.25 && G.mode !== 'voice' ? 'sword' : 'ammo', x: ix, y: GROUND - 42, phase: 0, got: false, lucky: true });
            FX.sparkle(ix, GROUND - 60, 20, '#ffcc00');
          }
          if (e.cat) G.X.cat(e, dx);
          else if (e.state === 'walk') { e.vx = visible ? e.dir * e.speed * (e.hp < 6 ? 1.5 : 1) : 0; if (--e.timer <= 0) { e.state = 'windup'; e.timer = 36; } }
          else if (e.state === 'windup') {
            e.vx = 0;
            if (--e.timer <= 0) {
              const n = e.hp < 7 ? 5 : 3, sx = cx(e) + e.dir * 40, sy = e.y + 50;
              for (let k = 0; k < n; k++) { const a = Math.atan2(cy(p) - sy, pcx - sx) + (k - (n - 1) / 2) * 0.22; G.eshots.push({ x: sx, y: sy, vx: Math.cos(a) * 4.6, vy: Math.sin(a) * 4.6, life: 240, r: 11, near: false }); }
              Au.play('fireball'); e.state = 'leap'; e.timer = 50;
            }
          } else if (e.state === 'leap') {
            if (e.onGround && e.timer === 50) { e.vy = -11; e.vx = e.dir * 4; Au.play('bossRoar'); }
            e.timer--; if (e.onGround && e.timer < 40) { FX.addShake(10); FX.debris(cx(e), e.y + e.h, 12); e.state = 'walk'; e.timer = 110; }
          }
          if (e.x < arenaA) { e.x = arenaA; e.vx = Math.max(0, e.vx); } if (e.x + e.w > arenaB) { e.x = arenaB - e.w; e.vx = Math.min(0, e.vx); }
          break;
        }
      }
      // v64: rarely (Tap mode, hard levels only) a demon jumps right over a pit to reach Panda
      if (G.mode === 'tap' && G.cfg.hard && !G.cfg.bonus && e.onGround && !e.pitTried && !(e.stunT > 0) && !(e.lureT > 0) && /imp|spiky|brute|hopper/.test(e.type)
          && visible && adx < 320 && Math.abs(dy) < 60 && ledgeAhead(e, Math.sign(dx) || 1)) {
        const d = Math.sign(dx) || 1; e.pitTried = true;
        const pit = G.world.pits.find(pt => d > 0 ? pt.x >= e.x + e.w - 12 && pt.x - (e.x + e.w) < 40 : pt.x + pt.w <= e.x + 12 && e.x - (pt.x + pt.w) < 40);
        if (pit && Math.random() < 0.3) {
          const land = d > 0 ? pit.x + pit.w + 24 : pit.x - 24 - e.w;
          e.vy = -11; e.onGround = false; e.leapVx = d * Math.min(9, Math.abs(land - e.x) / 34); e.pitLeapT = 60; e.dir = d; e.alertT = 30;
          FX.text(cx(e), e.y - 16, '!!', '#d71920', 20); Au.play('charge');
        }
      }
      if (e.pitLeapT > 0) { e.pitLeapT--; e.vx = e.leapVx; ignoreLedges = true; if (e.onGround && e.pitLeapT < 54) e.pitLeapT = 0; }
      if (e.lureT > 0 && e.type !== 'boss') {   // going to sniff the chestnut
        e.lureT--; const ld = e.lureX - cx(e);
        if (Math.abs(ld) > 14) { e.dir = Math.sign(ld); e.vx = e.dir * Math.max(1.2, e.speed * 1.3); }
        else { e.vx = 0; if (e.lureT % 60 === 0) FX.text(cx(e), e.y - 12, '?', '#777', 16); }
        ignoreLedges = false;
      }
      if (e.kbT > 0) { e.kbT--; e.vx = e.kbV; ignoreLedges = false; if (e.fly) e.vy = -1.5; }   // v58: armor push-back
      if (e.state === 'drop') { ignoreLedges = true; if (e.onGround) { e.state = 'patrol'; e.vx = 0; } }
      // ledge awareness while calmly patrolling (they turn around); chasing demons may fall into pits!
      if (!ignoreLedges && e.onGround && Math.abs(e.vx) > 0.01 && ledgeAhead(e, Math.sign(e.vx))) { e.dir = -Math.sign(e.vx); e.vx = 0; }
      if (!e.fly) e.vy = Math.min(P.maxFall, e.vy + P.grav);
      moveEntity(e, false);
      e.hitWallPrev = e.hitWall;
      if (e.hitWall && e.state !== 'charge') e.dir = -e.hitWall;
      if (e.y > H + 60) { killEnemy(e, 'pit'); continue; }   // demons that fall into a bottomless pit die and vanish

      // ----- contact with Panda -----
      if (!touchable || G.state !== 'play') continue;
      if (e.stunT > 0) continue;   // dizzy demons are harmless
      if (cov.bush && e.type !== 'boss' && !(p.exposedT > 0)) {   // hidden in the bamboo: they walk right past
        if (adx < 50 && !e.passed) { e.passed = true; discover('bush'); }
        continue;
      }
      if (p.playDead && e.type !== 'boss') {   // playing dead: small demons sniff and walk on by
        if (adx < 60 && !e.sniffed) { e.sniffed = true; FX.text(cx(e), e.y - 12, '?', '#777', 18); discover('dead'); }
        continue;
      }
      const pb = { x: p.x + 3, y: p.y + 4, w: p.w - 6, h: p.h - 6 }, eb = { x: e.x + 3, y: e.y + 4, w: e.w - 6, h: e.h - 4 };
      const shieldHit = p.shield > 0 && Math.hypot(cx(e) - pcx, cy(e) - cy(p)) < 60 + e.w * 0.4;
      if (shieldHit) { killEnemy(e, 'shield'); FX.sparkle(cx(e), cy(e), 14, '#fff'); if (e.alive) { e.x -= Math.sign(dx) * 60; depenetrate(e); } continue; }
      if (overlap(pb, eb)) {
        if (p.armor > 0) {   // v58: red armor only pushes demons back (Panda is safe, the demon is not hurt)
          const s = -(Math.sign(dx) || -p.facing);
          if (e.type === 'boss') { p.vx = -s * 6; e.x += s * 10; }
          else { e.x += s * 26; e.kbT = 16; e.kbV = s * 6.5; if (e.onGround) { e.vy = -4; e.onGround = false; } if (e.type === 'charger' && e.state !== 'patrol') { e.state = 'stun'; e.timer = 40; } }
          depenetrate(e); e.nearArmed = false;
          if (e.hitCd <= 0) { e.hitCd = 18; Au.play('block'); FX.sparkle(cx(e), cy(e), 12, '#fff'); FX.addShake(2); G.haptic('light'); }
          continue;
        }
        const stomp = (e.type === 'wolf' || e.type === 'marten' || e.type === 'imp' || e.type === 'hopper' || e.type === 'bat') && p.vy > 1 && (p.y + p.h) - e.y < 18;
        if (stomp) { killEnemy(e, 'stomp'); p.vy = -8.5; continue; }
        if (e.type === 'marten') { G.X.steal(e); continue; }
        if (e.type === 'wolf' && p.inv <= 0 && !p.rollT) FX.embers(pcx, cy(p), 16);
        if (damage(e)) { if (e.type !== 'boss') { e.vx = -Math.sign(dx) * 2; } e.nearArmed = false; }
        if (G.state !== 'play') return;
      } else {
        // near-miss: an enemy brushed past without touching Panda
        const grown = { x: p.x - 16, y: p.y - 14, w: p.w + 32, h: p.h + 20 };
        if (overlap(grown, eb)) { if (p.inv === 0) e.nearArmed = true; }
        else if (e.nearArmed) { e.nearArmed = false; G.stats.near++; G.stats.score += 15; FX.text(pcx, p.y - 12, I.t('t_near') + ' +15', '#111', 16); }
      }
    }
  }

  function updateShots() {
    const p = G.p;
    for (const sh of G.shots) {
      const steps = 2;
      for (let k = 0; k < steps && sh.life > 0; k++) {
        sh.x += sh.vx / steps; sh.y += sh.vy / steps;
        if (solidAt(sh.x, sh.y)) { sh.life = 0; FX.sparkle(sh.x - Math.sign(sh.vx) * 4, sh.y, 6, '#888'); if (sh.k === 'katana') sh.x -= sh.vx; break; }
        if (sh.k === 'star' && (sh.x < G.cam.x - 20 || sh.x > G.cam.x + G.W + 20)) { sh.life = 0; sh.reported = true; break; }   // v65: fair - never hits what the player cannot see
        for (const e of G.enemies) {
          if (!e.alive) continue;
          const hx = clamp(sh.x, e.x, e.x + e.w), hy = clamp(sh.y, e.y, e.y + e.h);
          if (Math.hypot(sh.x - hx, sh.y - hy) > sh.r) continue;
          if (sh.k === 'wave' || sh.k === 'fire' || sh.k === 'katana') {
            if (sh.hitSet.has(e)) continue; sh.hitSet.add(e); sh.hit = true;
            if (sh.k === 'katana') { if (e.type === 'boss') { for (let i = 0; i < 3 && e.alive; i++) { e.hitCd = 0; killEnemy(e, 'sword'); } } else { e.stunT = 0; killEnemy(e, 'sword'); } }
            else if (sh.punch) punchHit(e, Math.sign(sh.vx), sh); else hitEnemy(e, 2, sh.k === 'fire' ? 'star' : 'sword', Math.sign(sh.vx));
          }
          else {
            sh.hit = true; sh.life = 0;
            hitEnemy(e, 1, 'star', Math.sign(sh.vx));
            break;
          }
        }
      }
      sh.life--; if (sh.rot !== undefined) sh.rot += sh.k === 'katana' ? 0.6 : 0.45;
      if (sh.k === 'katana' && sh.life <= 0) {   // the blade lands: drop it on the nearest ground below
        let gy = sh.y; while (gy < H - 10 && !solidAt(sh.x, gy + 34)) gy += 8;
        if (gy < H - 10) G.items.push({ type: 'sword', x: sh.x, y: gy, phase: 0, got: false, drop: true });
      }
      if (sh.life <= 0 && !sh.hit && !sh.reported && !sh.melee) {
        sh.reported = true;
        if (G.t - G._missT > 50) { G._missT = G.t; Au.play('miss'); FX.text(sh.x, sh.y - 10, I.t('t_miss'), '#777', 15); }
      }
    }
    G.shots = G.shots.filter(s => s.life > 0);

    // enemy fireballs
    const pb = { x: p.x + 4, y: p.y + 6, w: p.w - 8, h: p.h - 8 };
    for (const f of G.eshots) {
      f.x += f.vx; f.y += f.vy; f.life--;
      if (G.t % 3 === 0) FX.parts.push({ k: 'spark', x: f.x, y: f.y, vx: 0, vy: -0.3, life: 14, c: f.ice ? '#9fe8ff' : '#ff7a00', g: 0 });
      if (solidAt(f.x, f.y)) { f.life = 0; FX.embers(f.x, f.y, 6); continue; }
      if (ghost(p)) continue;
      const dist = Math.hypot(f.x - cx(p), f.y - cy(p));
      if ((p.pose === 2 && Math.abs(f.vy) < 1.6) || p.rollT > 0) { if (dist < 48) f.near = true; else if (f.near && !f.nearDone && dist > 70) { f.nearDone = true; G.stats.near++; G.stats.score += 25; FX.text(cx(p), p.y - 12, I.t('t_near') + ' +25', '#111', 16); } continue; }
      if (p.shield > 0 && dist < 62) { f.life = 0; Au.play('block'); FX.sparkle(f.x, f.y, 10, '#fff'); continue; }
      const hx = clamp(f.x, pb.x, pb.x + pb.w), hy = clamp(f.y, pb.y, pb.y + pb.h);
      if (Math.hypot(f.x - hx, f.y - hy) < f.r) {
        f.life = 0;
        if (p.armor > 0) { Au.play('block'); FX.sparkle(f.x, f.y, 10, '#fff'); }
        else { damage(f); if (G.state !== 'play') return; }
        continue;
      }
      if (dist < 48) f.near = true;
      else if (f.near && !f.nearDone && dist > 70) { f.nearDone = true; G.stats.near++; G.stats.score += 25; FX.text(cx(p), p.y - 12, I.t('t_near') + ' +25', '#111', 16); }
    }
    G.eshots = G.eshots.filter(f => f.life > 0);
  }

  function updateHazards() {
    const p = G.p, cfg = G.cfg;
    // Falling rocks (bad luck on hard levels)
    if (cfg.rocks && p.x > 700 && p.x < G.world.goal - 500) {
      if (--G.nextRock <= 0) {
        G.nextRock = rnd(cfg.rocks[0], cfg.rocks[1]);
        const n = Math.random() < 0.3 ? 2 : 1;
        if (!G._rockMsg) { G._rockMsg = true; FX.banner(I.t('t_rocks'), '#d71920', '', 70); }
        for (let k = 0; k < n; k++) G.rocks.push({ x: cx(p) + p.vx * 30 + rnd(-40, 220) + k * 90, y: -30, vy: 0, warn: 62, r: 15 });
        Au.play('rockWarn');
      }
    }
    for (const r of G.rocks) {
      if (r.warn > 0) { r.warn--; continue; }
      r.vy = Math.min(14, r.vy + 0.45); r.y += r.vy; r.rot = (r.rot || 0) + 0.1;
      if (solidAt(r.x, r.y + r.r)) { r.dead = true; FX.debris(r.x, r.y, 10, '#444'); Au.play('rock'); FX.addShake(3); continue; }
      if (r.y > H + 40) { r.dead = true; continue; }
      for (const e of G.enemies) if (e.alive && e.type !== 'boss' && Math.hypot(clamp(r.x, e.x, e.x + e.w) - r.x, clamp(r.y, e.y, e.y + e.h) - r.y) < r.r) { killEnemy(e, 'rock'); r.dead = true; FX.debris(r.x, r.y, 8, '#444'); }
      if (!r.dead && !ghost(p) && Math.hypot(clamp(r.x, p.x, p.x + p.w) - r.x, clamp(r.y, p.y, p.y + p.h) - r.y) < r.r) {
        r.dead = true; FX.debris(r.x, r.y, 10, '#444');
        if (p.shield > 0 || p.armor > 0) Au.play('block'); else damage(r);
        if (G.state !== 'play') return;
      }
    }
    G.rocks = G.rocks.filter(r => !r.dead);
    // Ambush: demons drop from above
    for (const a of G.ambush) {
      if (!a.done && p.x > a.x) {
        a.done = true; FX.banner(I.t('t_ambush'), '#d71920'); Au.play('charge'); G.haptic('medium');
        spawnDropper(cx(p) + 260, Math.random() < 0.5 ? 'spiky' : 'imp');
        spawnDropper(cx(p) - 200, 'spiky');
      }
    }
  }

  /* ================= render ================= */
  G.render = function () {
    const g = G.g, c = G.canvas;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
    if (!G.world) return;
    const s = G.scale * G.dpr;
    const sh = FX.shake ? (Math.random() - 0.5) * FX.shake : 0, sv = FX.shake ? (Math.random() - 0.5) * FX.shake : 0;
    g.setTransform(s, 0, 0, s, (G.ox + sh) * G.dpr, (G.oy + sv) * G.dpr);
    g.save(); g.beginPath(); g.rect(0, 0, G.W, H); g.clip();
    const W = G.W, camX = Math.round(G.cam.x), theme = G.cfg.theme, dark = Art.theme(theme).dark;
    Art.drawBackground(g, theme, camX, W, H, G.t);
    // bottomless pits: darkness fading down
    for (const pt of G.world.pits) {
      if (pt.x + pt.w < camX || pt.x > camX + W) continue;
      const grd = g.createLinearGradient(0, GROUND, 0, H);
      grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(1, dark ? 'rgba(120,0,0,0.6)' : 'rgba(0,0,0,0.35)');
      g.fillStyle = grd; g.fillRect(pt.x - camX, GROUND, pt.w, H - GROUND);
    }
    const vis = (x, w) => x + w > camX - 60 && x < camX + W + 60;
    for (const sg of G.world.signs) if (vis(sg.x - 120, 240)) Art.drawSign(g, sg, camX, I.t(sg.key), dark);
    for (const cp of G.world.checkpoints) if (vis(cp.x, 10)) Art.drawCheckpoint(g, cp, camX, G.t);
    if (vis(G.world.goal - 90, 180)) Art.drawGate(g, G.world.goal, camX, !(G.world.gateSolid && G.world.gateSolid.active), dark);
    for (const so of G.world.solids) if (so.kind !== 'gate' && so.state !== 'gone' && vis(so.x, so.w)) Art.drawSolid(g, so, theme, camX);
    for (const it of G.items) if (!it.got && vis(it.x - 30, 60)) Art.drawItem(g, Object.assign({}, it, { x: it.x - camX }), G.t, dark);
    // rock warnings
    for (const r of G.rocks) {
      if (r.warn > 0) {
        g.fillStyle = 'rgba(215,25,32,' + (0.35 + 0.3 * Math.sin(G.t * 0.5)) + ')';
        g.beginPath(); g.ellipse(r.x - camX, GROUND - 2, 22, 6, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#d71920'; g.font = 'bold 22px Arial Black, Arial'; g.textAlign = 'center'; g.fillText('!', r.x - camX, 40);
      } else {
        g.save(); g.translate(r.x - camX, r.y); g.rotate(r.rot || 0);
        g.fillStyle = '#2b2b2b'; g.beginPath(); for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2, rr = r.r * (k % 2 ? 0.8 : 1.1); g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill();
        g.strokeStyle = '#d71920'; g.lineWidth = 2; g.stroke(); g.restore();
      }
    }
    for (const sp of G.springs) if (vis(sp.x, sp.w)) Art.drawSpring(g, sp.x - camX, sp.y, sp.w, sp.h, sp.squash);
    for (const e of G.enemies) if (e.alive && vis(e.x - 60, e.w + 120)) {
      const ee = Object.assign({}, e, { x: e.x - camX }); if (!(G.X && G.X.draw(g, ee, G.t))) Art.drawDemon(g, ee, G.t, dark);
      if (e.stunT > 0) {   // dizzy stars circling the head
        g.fillStyle = '#ffd23a'; g.strokeStyle = '#111'; g.lineWidth = 1.5; g.font = 'bold 14px Arial'; g.textAlign = 'center';
        for (let k = 0; k < 3; k++) { const a = G.t * 0.15 + k * 2.09; g.strokeText('★', e.x - camX + e.w / 2 + Math.cos(a) * 16, e.y - 8 + Math.sin(a) * 5); g.fillText('★', e.x - camX + e.w / 2 + Math.cos(a) * 16, e.y - 8 + Math.sin(a) * 5); }
      }
      if (e.maxHp > 1 && e.type !== 'boss') {                 // hit-point pips ●●● above big demons
        const px = e.x - camX + e.w / 2, py = e.y - 14, gap = 11;
        for (let k = 0; k < e.maxHp; k++) {
          const ox = px + (k - (e.maxHp - 1) / 2) * gap;
          g.beginPath(); g.arc(ox, py, 4.2, 0, Math.PI * 2);
          g.fillStyle = k < e.hp ? '#d71920' : (dark ? '#444' : '#ddd'); g.fill();
          g.lineWidth = 1.5; g.strokeStyle = dark ? '#fff' : '#111'; g.stroke();
        }
      }
    }
    for (const f of G.eshots) {
      const fx = f.x - camX;
      if (f.ice) { G.X.wave(g, f, fx); continue; }
      g.fillStyle = '#ff7a00'; g.beginPath(); g.arc(fx, f.y, f.r + 3, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#d71920'; g.beginPath(); g.arc(fx, f.y, f.r, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffe066'; g.beginPath(); g.arc(fx - f.vx * 0.4, f.y - f.vy * 0.4, f.r * 0.4, 0, Math.PI * 2); g.fill();
    }
    for (const lg of G.logs) {   // Kawarimi: the bamboo log left behind
      lg.t--; g.save(); g.globalAlpha = Math.min(1, lg.t / 20); g.translate(lg.x - camX, lg.y - 16); g.rotate(-0.15);
      g.fillStyle = '#c7a26a'; g.strokeStyle = '#5a3d16'; g.lineWidth = 2.5; g.fillRect(-14, -26, 28, 42); g.strokeRect(-14, -26, 28, 42);
      g.fillStyle = '#e9d3a6'; g.beginPath(); g.ellipse(0, -26, 14, 5, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.strokeStyle = '#8a6a33'; g.beginPath(); g.ellipse(0, -26, 7, 2.5, 0, 0, Math.PI * 2); g.stroke(); g.restore();
    }
    G.logs = G.logs.filter(lg => lg.t > 0);
    for (const b of G.bushes) if (vis(b.x - 60, 120)) drawBush(g, b, camX, false);
    drawPlayer(g, camX);
    for (const b of G.bushes) if (vis(b.x - 60, 120)) drawBush(g, b, camX, true);
    for (const nt of G.nuts) {
      g.save(); g.translate(nt.x - camX, nt.y); g.rotate(nt.rot);
      g.fillStyle = '#7a4a1e'; g.beginPath(); g.ellipse(0, 0, 7, 6, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#e8d3a8'; g.beginPath(); g.ellipse(0, 4, 6, 2.2, 0, 0, Math.PI * 2); g.fill(); g.restore();
    }
    if (G.wind) {                                             // wind streaks
      g.strokeStyle = dark ? 'rgba(255,255,255,0.35)' : 'rgba(58,123,213,0.35)'; g.lineWidth = 2;
      const n = Math.round(Math.abs(G.wind) * 160);
      for (let i = 0; i < n; i++) {
        const yy = 60 + ((i * 137) % 400), sp = 9 + (i % 4) * 3;
        const xx = ((i * 211 + G.t * sp * Math.sign(G.wind)) % (W + 200) + W + 200) % (W + 200) - 100;
        g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx - Math.sign(G.wind) * 46, yy); g.stroke();
      }
    }
    if (G.smoke) {   // v65: the barely visible wisp of smoke (secret)
      const o = G.smoke, a = Math.min(1, o.t / 60) * (0.16 + 0.07 * Math.sin(o.ph * 2));
      g.save(); g.globalAlpha = a; g.fillStyle = dark ? '#ddd' : '#555';
      for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(o.x - camX + Math.sin(o.ph + i * 1.7) * 7, o.y - i * 9 + Math.cos(o.ph * 1.3 + i) * 3, 10 - i * 1.6, 0, Math.PI * 2); g.fill(); }
      g.restore();
    }
    for (const sh of G.shots) {
      if (sh.k === 'katana') { g.save(); g.translate(sh.x - camX, sh.y); g.rotate(sh.rot * Math.sign(sh.vx)); Art.katana(g, 0.85); g.restore(); }
      else if (sh.k === 'star') Art.shuriken(g, sh.x - camX, sh.y, 11, sh.rot, dark ? '#eee' : '#111');
      else if (sh.k === 'fire') {
        const k = sh.life / 34, r = 10 + (1 - k) * 14;
        g.globalAlpha = Math.min(1, sh.life / 8);
        g.fillStyle = '#ff7a00'; g.beginPath(); g.arc(sh.x - camX, sh.y, r, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffd23a'; g.beginPath(); g.arc(sh.x - camX - Math.sign(sh.vx) * 3, sh.y, r * 0.55, 0, Math.PI * 2); g.fill();
        g.globalAlpha = 1;
      } else if (sh.punch) {
        const x = sh.x - camX, y = sh.y; g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 3;
        g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, rr = i % 2 ? 9 : 18; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); g.stroke();
      } else {
        g.save(); g.translate(sh.x - camX, sh.y); g.scale(Math.sign(sh.vx), 1);
        g.globalAlpha = Math.min(1, sh.life / 10);
        const wr = sh.big ? 40 : 30;   // katana slash: silver crescent with a red speed trail
        g.strokeStyle = 'rgba(215,25,32,0.55)'; g.lineWidth = sh.big ? 9 : 6; g.beginPath(); g.arc(-14, 0, wr, -1.25, 1.25); g.stroke();
        g.strokeStyle = '#f4f8ff'; g.lineWidth = sh.big ? 5 : 3.5; g.beginPath(); g.arc(-14, 0, wr - 2, -1.0, 1.0); g.stroke();
        g.strokeStyle = '#9fb3c8'; g.lineWidth = 1.2; g.beginPath(); g.arc(-14, 0, wr - 5, -0.8, 0.8); g.stroke();
        g.restore(); g.globalAlpha = 1;
      }
    }
    FX.drawWorld(g, camX);
    g.restore();
    drawHUD(g);
    FX.drawBanners(g, G.W);
  };

  function drawPlayer(g, camX) {
    const p = G.p, x = cx(p) - camX, feet = p.y + p.h;
    let pose = 'idle', opt = {};
    const t = G.t;
    if (p.dead) pose = 'defeated';
    else if (p.cheer) { pose = Math.floor(p.cheer / 20) % 2 ? 'cheer' : 'happy'; opt.dy = -Math.abs(Math.sin(p.cheer * 0.15)) * 16; }
    else if (p.inv > 70 && G.account !== 'dev') pose = 'stunned';
    else if (p.rollT > 0) { pose = 'roll'; opt.dy = 10; opt.rot = p.rollDir * (26 - p.rollT) * 0.24; }
    else if (p.pose === 2) { pose = 'slide'; opt.sy = 0.62; if (Math.abs(p.vx) > 0.3) opt.dy = -Math.abs(Math.sin(t * 0.2)) * 1.5; }
    else if (p.pose === 1) { pose = 'land'; opt.sy = 0.82; if (Math.abs(p.vx) > 0.3) opt.dy = -Math.abs(Math.sin(t * 0.25)) * 2; }
    else if (p.atkPose > 0) pose = p.onGround ? (p.sword ? 'guard' : 'ready') : 'jumpatk';
    else if (p.yellPose > 0 && p.onGround) pose = 'yell';
    else if (!p.onGround) pose = p.vy < -1 ? (p.yellPose > 0 ? 'yell' : 'jump') : 'fall';
    else if (p.landT > 0) pose = 'land';
    else if (Math.abs(p.vx) > 5.6) { pose = 'dash'; opt.dy = -Math.abs(Math.sin(t * 0.4)) * 3; opt.rot = p.facing * 0.06; if (t % 5 === 0) FX.puff(x + camX - p.facing * 18, feet, 2, 'rgba(150,130,110,0.45)', 5); }
    else if (Math.abs(p.vx) > 3.4) { pose = 'run'; opt.dy = -Math.abs(Math.sin(t * 0.32)) * 4; opt.rot = Math.sin(t * 0.32) * 0.05; }
    else if (Math.abs(p.vx) > 0.4) { pose = 'walk'; opt.dy = -Math.abs(Math.sin(t * 0.22)) * 3; }
    else { opt.sy = 1 + Math.sin(t * 0.08) * 0.015; }
    if (p.invisible) opt.alpha = 0.28 + 0.1 * Math.sin(t * 0.2);
    else if (p.cloakT > 0) opt.alpha = p.cloakT < 90 && Math.floor(p.cloakT / 6) % 2 ? 0.6 : 0.22 + 0.08 * Math.sin(t * 0.25);
    else if (p.playDead) { opt.alpha = 0.85; if (t % 50 === 0) FX.text(x + camX + 14, p.y - 6, 'z', '#888', 14); }
    else if (p.inv > 0 && Math.floor(p.inv / 5) % 2) opt.alpha = 0.4;
    // shadow
    if (p.onGround) { g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.ellipse(x, feet, 18, 4, 0, 0, Math.PI * 2); g.fill(); }
    // armor aura (behind)
    if (p.armor > 0) {
      const blink = p.armor < 120 && Math.floor(p.armor / 6) % 2;
      if (!blink) { g.fillStyle = 'rgba(184,115,51,0.2)'; g.beginPath(); g.ellipse(x, feet - 36, 34, 46, 0, 0, Math.PI * 2); g.fill(); }
    }
    if (!(G.X && !p.pose && !p.rollT && G.X.body(g, p, pose, x, feet + 2, opt))) Art.drawPanda(g, pose, x, feet + 2, p.facing, opt);
    if (p.armor > 0) {
      const blink = p.armor < 120 && Math.floor(p.armor / 6) % 2;
      if (!blink) {
        // v64: polished copper (Cu) shell instead of the red ring: thick metal rim, shine, rivets and a copper breastplate
        const cu = g.createLinearGradient(x - 34, feet - 84, x + 30, feet + 8);
        cu.addColorStop(0, '#ffd9b0'); cu.addColorStop(0.25, '#d9894a'); cu.addColorStop(0.5, '#9a4f22'); cu.addColorStop(0.72, '#e8a066'); cu.addColorStop(1, '#6e3514');
        g.strokeStyle = '#4a230c'; g.lineWidth = 8.5; g.beginPath(); g.ellipse(x, feet - 36, 34, 46, 0, 0, Math.PI * 2); g.stroke();
        g.strokeStyle = cu; g.lineWidth = 6; g.stroke();
        g.strokeStyle = 'rgba(255,236,214,0.75)'; g.lineWidth = 1.6; g.beginPath(); g.ellipse(x, feet - 36, 31, 43, 0, Math.PI * 1.05, Math.PI * 1.55); g.stroke();
        g.fillStyle = '#ffe2c4'; for (const a of [0.4, 1.57, 2.74, 3.9, 5.5]) { g.beginPath(); g.arc(x + Math.cos(a) * 34, feet - 36 + Math.sin(a) * 46, 1.8, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = cu; g.strokeStyle = '#4a230c'; g.lineWidth = 2; g.globalAlpha = 0.95;
        g.beginPath(); g.moveTo(x - 13, feet - 44); g.lineTo(x + 13, feet - 44); g.lineTo(x + 15, feet - 28); g.lineTo(x, feet - 18); g.lineTo(x - 15, feet - 28); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = 'rgba(255,236,214,0.6)'; g.fillRect(x - 9, feet - 42, 3, 12); g.globalAlpha = 1;
      }
    }
    if (p.shield > 0) {
      const blink = p.shield < 120 && Math.floor(p.shield / 6) % 2;
      if (!blink) {
        g.fillStyle = 'rgba(255,255,255,0.18)'; g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 3;
        g.beginPath(); g.arc(x, feet - 34, 58, 0, Math.PI * 2); g.fill(); g.stroke();
        g.strokeStyle = '#d71920'; g.lineWidth = 4;
        for (let k = 0; k < 3; k++) { const a = t * 0.06 + k * 2.09; g.beginPath(); g.arc(x, feet - 34, 58, a, a + 0.7); g.stroke(); }
      }
    }
    if (p.sword && !p.dead) {
      if (p.atkPose > 0) {   // katana drawn: swings from high to low in front of Panda
        const k = 1 - p.atkPose / 14;
        g.save(); g.translate(x + p.facing * 12, feet - 34); g.scale(p.facing, 1); g.rotate(-1.1 + k * 2.4);
        Art.katana(g, 1.05); g.restore();
      } else {               // katana sheathed on the back: black saya, gold tsuba, red-wrapped handle
        g.save(); g.translate(x - p.facing * 10, feet - 50); g.scale(p.facing, 1); g.rotate(-0.75);
        g.strokeStyle = '#111'; g.lineWidth = 5; g.lineCap = 'round';
        g.beginPath(); g.moveTo(0, -4); g.quadraticCurveTo(-3, -22, 2, -40); g.stroke(); g.lineCap = 'butt';
        g.fillStyle = '#d4a017'; g.fillRect(-4.5, -4, 9, 3);
        g.fillStyle = '#d71920'; g.fillRect(-2.5, -1, 5, 13);
        g.restore();
      }
    }
  }

  function heart(g, x, y, s, fill) {
    g.fillStyle = fill; g.beginPath(); g.moveTo(x, y + s * 0.35);
    g.bezierCurveTo(x - s, y - s * 0.35, x - s * 0.45, y - s, x, y - s * 0.45);
    g.bezierCurveTo(x + s * 0.45, y - s, x + s, y - s * 0.35, x, y + s * 0.35); g.fill();
    g.strokeStyle = '#111'; g.lineWidth = 2; g.stroke();
  }

  function drawHUD(g) {
    const p = G.p, W = G.W, dark = Art.theme(G.cfg.theme).dark, ink = dark ? '#fff' : '#111';
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    // lives
    const n = Math.max(p.lives, p.maxLives), hx = G.hudX || 0;
    for (let i = 0; i < n; i++) heart(g, hx + 26 + i * 30, 28, 12, i < p.lives ? '#d71920' : (dark ? '#444' : '#ddd'));
    // ammo
    Art.shuriken(g, hx + 30, 62, 11, 0, ink);
    g.fillStyle = ink; g.font = '900 20px Arial Black, Arial'; g.fillText('× ' + (p.ammo < 0 ? '∞' : p.ammo), hx + 46, 69);
    // stored / active items
    let ix = 120;
    g.save(); if (hx) g.translate(0, 34);   // one row lower when the hearts moved right
    const chip = (label, active, frames) => {
      g.fillStyle = active ? '#d71920' : (G.t % 40 < 20 ? '#111' : '#d71920');
      g.fillRect(ix, 50, 64, 24);
      g.fillStyle = '#fff'; g.font = 'bold 12px Arial'; g.fillText(label + (active ? ' ' + Math.ceil(frames / 60) + 's' : ' SIU!'), ix + 5, 66);
      ix += 70;
    };
    if (p.armor > 0) chip('🛡', true, p.armor); else if (p.stored.armor) chip('🛡', false);
    if (p.shield > 0) chip('◉', true, p.shield); else if (p.stored.shield) chip('◉', false);
    if (p.sword) { g.fillStyle = '#111'; g.fillRect(ix, 50, 34, 24); g.fillStyle = '#fff'; g.font = 'bold 15px Arial'; g.fillText('⚔', ix + 9, 68); ix += 40; }
    if (p.invisible) { g.fillStyle = '#777'; g.font = 'bold 14px Arial'; g.fillText('👻 ' + I.t('invisible'), ix, 67); ix += 110; }
    if (G.X) ix = G.X.hud(g, ix);
    // treasure-chest progress: items collected in a row without getting hurt (chest every 5)
    if (G.itemStreak > 0) {
      const nx = Math.ceil((G.itemStreak + 1) / 5) * 5;
      g.fillStyle = '#ffd000'; g.fillRect(ix, 50, 74, 24); g.strokeStyle = '#111'; g.lineWidth = 2; g.strokeRect(ix, 50, 74, 24);
      g.fillStyle = '#111'; g.font = 'bold 13px Arial'; g.fillText('🎁 ' + G.itemStreak + '/' + nx, ix + 6, 67);
    }
    g.restore();
    // title + progress bar
    const name = I.levelName(G.level, G.cfg);
    g.textAlign = 'center'; g.fillStyle = ink; g.font = '900 16px Arial Black, Arial';
    g.fillText((G.cfg.endless ? '♾ ' : G.cfg.bonus ? '★ ' : G.level + ' · ') + name.toUpperCase(), W / 2, 22);
    const sg = G.endless && G.segs.find(x => x.stage === G.endless);   // ENDLESS: progress through the current stage
    const p0x = sg ? sg.start : 0, p1x = sg ? sg.end - 220 : G.world.goal;
    const bw = 220, bx = W / 2 - bw / 2, prog = clamp((cx(p) - p0x) / Math.max(1, p1x - p0x), 0, 1);
    g.fillStyle = dark ? '#333' : '#e2e2e2'; g.fillRect(bx, 31, bw, 8);
    g.fillStyle = '#d71920'; g.fillRect(bx, 31, bw * prog, 8);
    g.strokeStyle = ink; g.lineWidth = 2; g.strokeRect(bx, 31, bw, 8);
    for (const cp of G.world.checkpoints) { if (cp.x < p0x || cp.x > p1x) continue; g.fillStyle = cp.on ? '#ffcc00' : ink; g.fillRect(bx + bw * (cp.x - p0x) / (p1x - p0x) - 2, 28, 4, 14); }
    // score (left of the HTML pause button)
    g.textAlign = 'center'; g.fillStyle = ink; g.font = '900 22px Arial Black, Arial';
    g.fillText(G.stats.score, W / 2, 66);
    if (G.stats.combo >= 2) { g.fillStyle = '#d71920'; g.font = '900 15px Arial Black, Arial'; g.fillText(I.t('t_combo') + G.stats.combo, W / 2, 86); }
    // voice meter
    if (G.mode === 'voice') {
      const mx = 16, my = 96, mh = 150, mw = 16, th = V.thresholds();
      g.fillStyle = dark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.08)'; g.fillRect(mx, my, mw, mh);
      const lv = clamp(V.level / 1.1, 0, 1);
      g.fillStyle = V.shouting ? '#d71920' : V.moving ? '#111' : '#999';
      if (dark && !V.shouting) g.fillStyle = V.moving ? '#fff' : '#777';
      g.fillRect(mx, my + mh * (1 - lv), mw, mh * lv);
      g.strokeStyle = ink; g.lineWidth = 2; g.strokeRect(mx, my, mw, mh);
      const mark = (v, label, col) => { const yy = my + mh * (1 - clamp(v / 1.1, 0, 1)); g.fillStyle = col; g.fillRect(mx - 3, yy - 1, mw + 6, 3); g.font = 'bold 10px Arial'; g.textAlign = 'left'; g.fillText(label, mx + mw + 4, yy + 4); };
      mark(th.move, I.t('walk'), ink); mark(th.shout, I.t('jumpW'), '#d71920');
      if (V.sibilant || (performance.now() - V._lastSiu < 400)) { g.fillStyle = '#d71920'; g.font = '900 14px Arial Black, Arial'; g.textAlign = 'left'; g.fillText('SIU!', mx, my + mh + 18); }
      if (!V.running) { g.fillStyle = '#d71920'; g.font = 'bold 11px Arial'; g.textAlign = 'left'; g.fillText(I.t('micOff'), mx, my + mh + 18); }
    }
  }

  G.hud = function () { if (G.on.hud) G.on.hud(); };
  G.pause = function () { if (G.state === 'play') { G.state = 'paused'; G.input.left = G.input.right = G.input.run = G.input.jump = false; Au.stopMusic(); } };
  G.resume = function () { if (G.state === 'paused') { G.state = 'play'; Au.startMusic(G.cfg.theme, G.level * 97); } };
  G.quit = function () { G.state = 'menu'; Au.stopMusic(); };

  // test / debug hooks (used by automated tests)
  G._api = { clamp, cx, cy, ledgeAhead };
  G._debug = { moveEntity, depenetrate, solidAt, overlap, P };
  window.PYGame = G;
})();
