/* Panda Go — level design.
   Rule: "easy to learn, hard to master". Layouts are seeded (same layout every attempt, so players can
   learn and master them); luck events (lucky drops, mystery boxes, falling rocks) are random each run.
   Every level is independent: lives, shuriken, weapons and items NEVER carry over between levels. */
(function () {
  'use strict';
  const GROUND = 460;          // y of the ground surface
  const PH = 60;               // panda hitbox height
  // Reachability limits (see physics in game.js): held jump ≈ 165 px high, tap jump ≈ 90 px.
  const TIER1 = [GROUND - 136, GROUND - 104];   // top of a first-tier platform (always walkable underneath)
  const TIER_STEP = [100, 118];                 // height difference between tiers

  const L = [null,
    { name: 'Bamboo Path', vi: 'Đường Tre', theme: 'day', length: 2900, lives: 5, ammo: -1,
      chunks: { flat: 5, steps: 2, high: 2 }, pit: [0, 0], col: [0, 0],
      roster: { imp: 5 }, speed: 0.75, aggro: 0, items: { heart: 1, ammo: 0, coin: 16 }, specials: ['shield'],
      luck: 0.85, mystery: 1, bad: 0, crumble: 0, rocks: null, ambush: 0, checkpoints: 0, par: 70, tutorial: 1 },
    { name: 'First Pits', vi: 'Vực Đầu Tiên', theme: 'day', length: 3300, lives: 4, ammo: 12,
      chunks: { flat: 4, pit: 3, steps: 2, high: 2 }, pit: [70, 112], col: [0, 0],
      roster: { imp: 6, spiky: 2 }, speed: 0.85, aggro: 0, items: { heart: 1, ammo: 2, coin: 16 }, specials: ['sword'],
      luck: 0.75, mystery: 1, bad: 0, crumble: 0, rocks: null, ambush: 0, checkpoints: 0, par: 80, tutorial: 2 },
    { name: 'Spike Garden', vi: 'Vườn Quỷ Gai', theme: 'day', length: 3600, lives: 3, ammo: 10,
      chunks: { flat: 3, pit: 3, steps: 2, high: 2, column: 3 }, pit: [80, 128], col: [55, 95],
      roster: { imp: 4, spiky: 6 }, speed: 0.95, aggro: 0, items: { heart: 1, ammo: 2, coin: 14 }, specials: ['shield', 'armor'],
      luck: 0.65, mystery: 1, bad: 0, crumble: 0, rocks: null, ambush: 0, checkpoints: 1, par: 90, tutorial: 3 },
    { name: 'Sky Steps', vi: 'Bậc Thang Trời', theme: 'dusk', length: 3900, lives: 3, ammo: 10,
      chunks: { flat: 3, pit: 3, steps: 3, high: 3, column: 2 }, pit: [90, 140], col: [60, 105],
      roster: { imp: 3, spiky: 7, diver: 3 }, speed: 1.05, aggro: 0.25, items: { heart: 1, ammo: 2, coin: 12 }, specials: ['sword'],
      luck: 0.55, mystery: 2, bad: 0.1, crumble: 0, rocks: null, ambush: 0, checkpoints: 1, par: 100 },
    { name: 'Fire Cave', vi: 'Hang Lửa', theme: 'dusk', length: 4200, lives: 3, ammo: 10,
      chunks: { flat: 3, pit: 3, steps: 2, high: 3, column: 2, island: 1 }, pit: [90, 150], col: [60, 110],
      roster: { imp: 2, spiky: 7, diver: 2, spitter: 3 }, speed: 1.1, aggro: 0.3, items: { heart: 1, ammo: 3, coin: 12 }, specials: ['shield'],
      luck: 0.45, mystery: 2, bad: 0.15, crumble: 0, rocks: null, ambush: 0, checkpoints: 1, par: 110 },
    { name: 'Horn Rush', vi: 'Quỷ Sừng Lao Tới', theme: 'dusk', length: 4500, lives: 3, ammo: 9,
      chunks: { flat: 3, pit: 4, steps: 2, high: 2, column: 2, island: 1 }, pit: [100, 160], col: [60, 115],
      roster: { imp: 2, spiky: 9, charger: 3, diver: 2, spitter: 2 }, speed: 1.15, aggro: 0.4, items: { heart: 1, ammo: 3, coin: 10 }, specials: ['armor'],
      luck: 0.3, mystery: 2, bad: 0.25, crumble: 0, rocks: null, ambush: 0, checkpoints: 1, par: 120 },
    { name: 'Crumbling Bridge', vi: 'Cầu Sụp', theme: 'hell', length: 4800, lives: 3, ammo: 9,
      chunks: { flat: 2, pit: 3, bridge: 3, steps: 2, high: 2, column: 2, island: 1 }, pit: [110, 168], col: [65, 118],
      roster: { spiky: 10, charger: 3, diver: 3, spitter: 3, hopper: 2 }, speed: 1.2, aggro: 0.5, items: { heart: 1, ammo: 3, coin: 10 }, specials: ['shield'],
      luck: 0.2, mystery: 2, bad: 0.35, crumble: 0.6, rocks: null, ambush: 1, checkpoints: 1, par: 130, hard: true },
    { name: 'Demon Rain', vi: 'Mưa Quỷ', theme: 'hell', length: 5100, lives: 3, ammo: 8,
      chunks: { flat: 2, pit: 4, bridge: 2, steps: 2, high: 3, column: 2, island: 1 }, pit: [110, 172], col: [65, 120],
      roster: { spiky: 12, charger: 4, diver: 3, spitter: 3, brute: 1, bat: 2, hopper: 1 }, speed: 1.25, aggro: 0.6, items: { heart: 1, ammo: 3, coin: 8 }, specials: ['sword'],
      luck: 0.15, mystery: 2, bad: 0.4, crumble: 0.5, rocks: [250, 420], ambush: 1, checkpoints: 2, par: 140, hard: true },
    { name: 'Hell Gauntlet', vi: 'Cửa Ải Địa Ngục', theme: 'hell', length: 5500, lives: 3, ammo: 8,
      chunks: { flat: 2, pit: 4, bridge: 3, steps: 2, high: 3, column: 3, island: 2 }, pit: [115, 176], col: [70, 122],
      roster: { spiky: 13, charger: 4, diver: 3, spitter: 4, brute: 2, bat: 2, hopper: 2 }, speed: 1.3, aggro: 0.7, items: { heart: 1, ammo: 3, coin: 8 }, specials: ['armor'],
      luck: 0.1, mystery: 3, bad: 0.5, crumble: 0.6, rocks: [220, 360], ambush: 2, checkpoints: 2, par: 150, hard: true },
    { name: "Satan's Throne", vi: 'Ngai Vàng Quỷ Vương', theme: 'hell', length: 5900, lives: 3, ammo: 9,
      chunks: { flat: 2, pit: 4, bridge: 3, steps: 2, high: 3, column: 3, island: 2 }, pit: [115, 178], col: [70, 124],
      roster: { spiky: 15, charger: 5, diver: 3, spitter: 4, brute: 3, bat: 3, hopper: 2 }, speed: 1.35, aggro: 0.8, items: { heart: 2, ammo: 4, coin: 8 }, specials: ['shield', 'sword'],
      luck: 0.1, mystery: 3, bad: 0.5, crumble: 0.6, rocks: [200, 330], ambush: 2, checkpoints: 2, par: 170, boss: true, hard: true },
    { name: 'BONUS: Bamboo Party', vi: 'THƯỞNG: Tiệc Tre', theme: 'bonus', length: 3200, lives: 5, ammo: 25,
      chunks: { flat: 4, steps: 3, high: 3, pit: 1 }, pit: [60, 90], col: [0, 0],
      roster: { imp: 6 }, speed: 0.7, aggro: 0, items: { heart: 3, ammo: 3, coin: 46 }, specials: ['sword', 'armor', 'shield'],
      luck: 1, mystery: 4, bad: 0, crumble: 0, rocks: null, ambush: 0, checkpoints: 0, par: 80, bonus: true },
  ];


  /* ---------- 120 levels: 12 worlds × 10 levels ----------
     World 1 = the hand-made levels 1–10 above (level 10 = boss). Level 11 = bonus (first level of world 2).
     In every world: level 1 = easy bonus warm-up, levels 2–9 ramp up, level 10 = boss.
     Each world has its own look and one signature trap (springs, ice, wind, crumbling bridges, rocks, ambush). */
  const WORLDS = [null,
    { theme: 'day' },
    { theme: 'snow', springs: 2 },
    { theme: 'candy', crumble: 0.5 },
    { theme: 'dusk', rocks: true },
    { theme: 'ice', ice: true },
    { theme: 'night', springs: 2, ambush: 1 },
    { theme: 'lava', rocks: true },
    { theme: 'snow', wind: 1 },
    { theme: 'night', ambush: 2, aggro: 0.15 },
    { theme: 'ice', ice: true, crumble: 0.5 },
    { theme: 'lava', rocks: true, crumble: 0.5, wind: 0.7 },
    { theme: 'xmashell', ice: true, wind: 0.8, rocks: true, springs: 2 },
  ];
  const TOTAL = 120, PER_WORLD = 10;
  const SPECIALS = [['shield'], ['sword'], ['armor'], ['shield', 'sword'], ['armor', 'sword'], ['shield', 'armor']];
  const rd = Math.round, cl = (v, a, b) => Math.max(a, Math.min(b, v));
  /** Level parameters for difficulty d (0 = easy … 1 = hardest) in world W. */
  function genCfg(d, W, n, boss, base) {
    const trap = { ice: !!W.ice, wind: W.wind || 0, springs: W.springs || 0 };
    return {
      name: '', vi: '', theme: W.theme, length: rd(3400 + 1900 * d + 200 * (base || 0) + (boss ? 500 : 0)), lives: d > 0.3 ? 3 : 4, ammo: rd(10 - 2 * d),
      chunks: { flat: 4 - 2 * d, pit: 2 + 2 * d, bridge: d > 0.4 ? 3 * d : 0, steps: 2, high: 2 + d, column: 1 + 2 * d, island: d > 0.35 ? 1 + d : 0 },
      pit: [rd(80 + 35 * d), rd(125 + 53 * d)], col: [rd(55 + 15 * d), rd(95 + 28 * d)],
      roster: { imp: Math.max(0, rd(5 - 6 * d)), spiky: rd(4 + 11 * d), charger: d > 0.3 ? rd(1 + 4 * d) : 0, diver: rd(1 + 3 * d), spitter: d > 0.2 ? rd(1 + 3 * d) : 0, brute: d > 0.6 ? rd(3 * (d - 0.45)) : 0, bat: d > 0.3 ? rd(1 + 2 * d) : 0, hopper: d > 0.2 ? rd(1 + 2 * d) : 0 },
      speed: 0.95 + 0.4 * d, aggro: cl(0.15 + 0.6 * d + (W.aggro || 0), 0, 0.9),
      items: { heart: d > 0.8 || boss ? 2 : 1, ammo: rd(2 + 2 * d), coin: rd(14 - 6 * d) }, specials: SPECIALS[n % SPECIALS.length],
      luck: cl(0.6 - 0.5 * d, 0.1, 1), mystery: rd(1 + 2 * d), bad: Math.max(0, d - 0.1) * 0.55,
      crumble: W.crumble ? W.crumble + 0.3 * d : (d > 0.5 ? 0.3 : 0),
      rocks: W.rocks ? [rd(400 - 170 * d), rd(580 - 220 * d)] : (d > 0.7 ? [260, 420] : null),
      ambush: (d > 0.6 ? (d > 0.85 ? 2 : 1) : 0) + (W.ambush || 0), checkpoints: d > 0.6 ? 2 : 1, par: rd(80 + 90 * d + (boss ? 30 : 0)),
      boss, ice: trap.ice, wind: trap.wind * (0.6 + 0.6 * d), springs: trap.springs,
    };
  }

  /** ENDLESS mode (v49): one non-stop run made of stretches that get harder, cycling through all 12 worlds.
   *  It starts at the difficulty of Level 3 (no tutorial stretches) and keeps climbing. */
  function endlessCfg(stage) {
    const d = cl(0.2 + 0.06 * (stage - 1), 0, 1);
    const W = WORLDS[((stage - 1) % 12) + 1];
    const c = genCfg(d, W, stage, false, 0);
    Object.assign(c, { length: rd(2600 + 900 * d), checkpoints: 1, endless: true, stage, hard: d >= 0.5, world: ((stage - 1) % 12) + 1, k: 0, seed: 424242 + stage * 7907 });
    return c;
  }

  for (let w = 2; w <= 12; w++) {
    const W = WORLDS[w], base = (w - 2) / 10;
    for (let k = 1; k <= PER_WORLD; k++) {
      const n = (w - 1) * PER_WORLD + k;
      if (n === 11) { Object.assign(L[11], { world: 2, k: 1 }); continue; }   // keep the original bonus level
      const trap = { ice: !!W.ice, wind: W.wind || 0, springs: W.springs || 0 };
      if (k === 1) {   // bonus warm-up level in the new world (shows the world's trap gently)
        L[n] = Object.assign({ name: 'BONUS', vi: 'THƯỞNG', theme: W.theme, length: 3200, lives: 5, ammo: 25,
          chunks: { flat: 4, steps: 3, high: 3, pit: 1 }, pit: [60, 90], col: [0, 0],
          roster: { imp: 5, spiky: w > 6 ? 2 : 0 }, speed: 0.75, aggro: 0, items: { heart: 3, ammo: 3, coin: 46 }, specials: ['sword', 'armor', 'shield'],
          luck: 1, mystery: 4, bad: 0, crumble: 0, rocks: null, ambush: 0, checkpoints: 0, par: 80, bonus: true }, trap, { wind: trap.wind * 0.6 });
        L[n].world = w; L[n].k = k; L[n].introTrap = true;
        continue;
      }
      const kk = Math.min(k, 9);
      const d = cl(0.1 + 0.45 * base + (0.35 + 0.1 * base) * (kk - 2) / 7, 0, 1);
      const boss = k === PER_WORLD;
      const c = genCfg(d, W, n, boss, base);
      Object.assign(c, { hard: d >= 0.5 || boss, bossHp: boss ? rd(14 + (w - 1) * 0.9) : 0, world: w, k, introTrap: k === 2 });
      if (boss) { c.chunks.bridge = Math.min(c.chunks.bridge, 2); }
      L[n] = c;
    }
  }
  for (let n = 1; n <= 10; n++) { L[n].world = 1; L[n].k = n; }
  // v65: levels 8 and 99 were the two big walls in play tests - a very light touch: one demon less, a breath slower, one more shuriken
  for (const n of [8, 99]) { const c = L[n]; c.roster.spiky--; c.speed = +(c.speed * 0.97).toFixed(3); c.aggro = +(c.aggro * 0.95).toFixed(3); c.ammo++; if (n === 99) c.ambush = 1; }

  /** Hit points of a demon. Hard levels: spiky demons take 2 hits, chargers and brutes 3. */
  function hpOf(type, cfg) {
    const hard = !!(cfg && cfg.hard);
    switch (type) {
      case 'spiky': return hard ? 2 : 1;
      case 'charger': return hard ? 3 : 2;
      case 'brute': return 3;
      case 'boss': return (cfg && cfg.bossHp) || 14;
      default: return 1;
    }
  }

  function rng(seed) {
    let s = seed >>> 0;
    return function () { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  /** Builds the static layout for level n. Returns a world description used by game.js. */
  function build(n, override) {
    const cfg = override || L[n];
    const R = rng(override && override.seed ? override.seed : n * 7919 + 1301);
    const r = (a, b) => a + R() * (b - a);
    const ri = (a, b) => Math.floor(r(a, b + 1));
    const pick = (w) => { let tot = 0; for (const k in w) tot += w[k]; let x = R() * tot; for (const k in w) { x -= w[k]; if (x <= 0) return k; } return Object.keys(w)[0]; };

    const solids = [], pits = [], groundSpots = [], platSpots = [], itemSpots = [], signs = [];
    let groundStart = 0;
    let x = 560;                                    // safe flat start zone
    const endZone = cfg.boss ? 1150 : 650;
    const goal = cfg.length - 220;
    const addGroundSpot = (a, b) => { if (b - a > 70) groundSpots.push({ a: a + 30, b: b - 30 }); };
    const plat = (px, py, pw, extra) => { const s = Object.assign({ x: Math.round(px), y: Math.round(py), w: Math.round(pw), h: 20, kind: 'plat' }, extra || {}); solids.push(s); return s; };
    const endGround = (at) => { solids.push({ x: groundStart, y: GROUND, w: at - groundStart, h: 260, kind: 'ground' }); };
    let lastType = 'flat';
    groundSpots.push({ a: 620, b: 560 }); // placeholder (removed below)

    while (x < cfg.length - endZone) {
      let type = pick(cfg.chunks);
      if ((type === 'pit' || type === 'bridge' || type === 'island') && (lastType === 'pit' || lastType === 'bridge' || lastType === 'island')) type = 'flat';
      if (type === 'column' && lastType === 'column') type = 'flat';
      // Safe run-up: after raised platforms, leave extra ground before any pit so a jump
      // off the platform never lands straight in a bottomless pit.
      const afterRaised = lastType === 'high' || lastType === 'steps' || lastType === 'column';
      if (afterRaised && (type === 'pit' || type === 'bridge' || type === 'island')) { const w = r(150, 210); addGroundSpot(x, x + w); x += w; }
      lastType = type;
      if (type === 'flat') {
        const w = r(240, 400); addGroundSpot(x, x + w); x += w;
      } else if (type === 'pit') {
        const lead = r(90, 150); addGroundSpot(x, x + lead); x += lead;
        // v64: from mid difficulty on, some pits are quite big (still well inside a running jump, ≈ 330 px)
        const pw = cfg.pit[1] >= 140 && R() < 0.25 ? r(190, 228) : r(cfg.pit[0], cfg.pit[1]);
        endGround(x); pits.push({ x, w: pw }); x += pw; groundStart = x;
        const tail = r(110, 170); addGroundSpot(x, x + tail); x += tail;
      } else if (type === 'bridge') {
        // Wide pit with a floating stepping-stone (crumbles on hard levels: bad luck!)
        const lead = r(90, 140); addGroundSpot(x, x + lead); x += lead;
        const pw = r(210, 255); endGround(x); pits.push({ x, w: pw });
        const bw = r(110, 136);
        const crumble = R() < cfg.crumble;
        plat(x + pw / 2 - bw / 2, GROUND - r(30, 56), bw, crumble ? { crumble: true } : null);
        x += pw; groundStart = x;
        const tail = r(120, 170); addGroundSpot(x, x + tail); x += tail;
      } else if (type === 'island') {
        // Two pits separated by a small island of ground
        const lead = r(90, 130); addGroundSpot(x, x + lead); x += lead;
        const p1 = r(cfg.pit[0] * 0.8, cfg.pit[1] * 0.85); endGround(x); pits.push({ x, w: p1 }); x += p1; groundStart = x;
        const iw = r(110, 150); x += iw;
        const p2 = r(cfg.pit[0] * 0.8, cfg.pit[1] * 0.85); endGround(x); pits.push({ x, w: p2 }); x += p2; groundStart = x;
        const tail = r(110, 160); addGroundSpot(x, x + tail); x += tail;
      } else if (type === 'column') {
        const lead = r(150, 220); addGroundSpot(x, x + lead); x += lead;
        const cw = r(34, 46), ch = r(cfg.col[0] || 60, cfg.col[1] || 90);
        solids.push({ x: Math.round(x), y: Math.round(GROUND - ch), w: Math.round(cw), h: Math.round(ch) + 2, kind: 'col' });
        itemSpots.push({ x: x + cw / 2, y: GROUND - ch - 34, tier: 1 });
        x += cw;
        const tail = r(150, 220); addGroundSpot(x, x + tail); x += tail;
      } else if (type === 'high') {
        const lead = r(70, 120); x += lead;
        const pw = r(120, 200), py = r(TIER1[0], TIER1[1]);
        const p = plat(x, py, pw);
        platSpots.push({ a: p.x + 18, b: p.x + p.w - 18, y: p.y, tier: 1, s: p });
        itemSpots.push({ x: p.x + p.w / 2, y: p.y - 32, tier: 1 });
        addGroundSpot(x - lead, x + pw + 60);
        x += pw + r(80, 130);
      } else if (type === 'steps') {
        const lead = r(70, 110); x += lead;
        const w1 = r(110, 150), y1 = r(TIER1[0], TIER1[1]);
        const p1 = plat(x, y1, w1);
        platSpots.push({ a: p1.x + 18, b: p1.x + p1.w - 18, y: p1.y, tier: 1, s: p1 });
        const gap = r(30, 70), w2 = r(110, 160), y2 = y1 - r(TIER_STEP[0], TIER_STEP[1]);
        const p2 = plat(x + w1 + gap, y2, w2);
        platSpots.push({ a: p2.x + 18, b: p2.x + p2.w - 18, y: p2.y, tier: 2, s: p2 });
        itemSpots.push({ x: p2.x + p2.w / 2, y: p2.y - 32, tier: 2 });
        itemSpots.push({ x: p1.x + p1.w / 2, y: p1.y - 32, tier: 1 });
        addGroundSpot(x - lead, x + w1 + gap + w2 + 60);
        x += w1 + gap + w2 + r(90, 140);
      }
    }
    // End zone (flat; boss arena on Level 10)
    const end = cfg.length + 400;
    solids.push({ x: groundStart, y: GROUND, w: end - groundStart, h: 260, kind: 'ground' });
    addGroundSpot(x, goal - 260);
    groundSpots.shift();

    // Checkpoints (lanterns) on solid ground
    const checkpoints = [];
    for (let i = 1; i <= cfg.checkpoints; i++) {
      const target = cfg.length * i / (cfg.checkpoints + 1);
      const spot = nearestGround(groundSpots, target);
      if (spot) checkpoints.push({ x: spot, y: GROUND, on: false });
    }

    // ---- Enemies ----
    const enemies = [];
    const taken = [];
    const okDist = (ex) => ex > 700 && taken.every(t => Math.abs(t - ex) > 95) && ex < goal - 120;
    const roster = [];
    for (const k in cfg.roster) for (let i = 0; i < cfg.roster[k]; i++) roster.push(k);
    // shuffle deterministically
    for (let i = roster.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [roster[i], roster[j]] = [roster[j], roster[i]]; }
    for (const type of roster) {
      let placed = false;
      for (let tries = 0; tries < 40 && !placed; tries++) {
        let ex, ey, perch = false;
        const wantPlat = type === 'diver' || (type === 'spitter' && R() < 0.6) || (type === 'spiky' && R() < 0.25) || (type === 'imp' && R() < 0.25);
        if (wantPlat && platSpots.length) {
          const cands = type === 'diver' ? platSpots.filter(p => p.tier === 2).concat(platSpots) : platSpots;
          const ps = cands[Math.floor(R() * cands.length)];
          if (ps.b - ps.a < 40 || (ps.s && ps.s.crumble)) continue;
          ex = r(ps.a, ps.b); ey = ps.y; perch = true;
        } else {
          if (!groundSpots.length) break;
          const gs = groundSpots[Math.floor(R() * groundSpots.length)];
          ex = r(gs.a, gs.b); ey = GROUND;
        }
        if (!okDist(ex)) continue;
        taken.push(ex);
        enemies.push({ type, x: ex, y: ey, perch, aggro: R() < cfg.aggro });
        placed = true;
      }
    }
    if (cfg.boss) enemies.push({ type: 'boss', x: goal - 420, y: GROUND, perch: false, aggro: true });

    // ---- Items (spinning collectibles, mostly on high platforms) ----
    const items = [];
    const spots = itemSpots.slice();
    for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
    const takeSpot = (pref) => {
      let idx = spots.findIndex(s => !pref || s.tier >= pref);
      if (idx < 0) idx = 0;
      return spots.length ? spots.splice(idx, 1)[0] : null;
    };
    const groundItem = () => { const gx = nearestGround(groundSpots, r(700, goal - 200)); return gx ? { x: gx, y: GROUND - 40 } : null; };
    const addItem = (type, pref) => { const s = takeSpot(pref) || groundItem(); if (s) items.push({ type, x: s.x, y: s.y }); };
    cfg.specials.forEach(t => addItem(t, 2));
    for (let i = 0; i < cfg.items.heart; i++) addItem('heart', 1);
    for (let i = 0; i < cfg.items.ammo; i++) addItem('ammo', 1);
    for (let i = 0; i < cfg.mystery; i++) addItem('mystery', 1);
    // Coins: arcs above the ground and on remaining platform spots
    let coins = cfg.items.coin;
    while (coins > 0 && spots.length) { const s = spots.shift(); items.push({ type: 'coin', x: s.x, y: s.y }); coins--; }
    for (const gs of groundSpots) {
      if (coins <= 0) break;
      if (gs.b - gs.a < 120) continue;
      const cx = (gs.a + gs.b) / 2;
      for (let k = -1; k <= 1 && coins > 0; k++, coins--) items.push({ type: 'coin', x: cx + k * 34, y: GROUND - 70 - (k === 0 ? 26 : 0) });
    }

    // ---- Spring pads (bounce very high) on ground spots ----
    const springs = [];
    for (let i = 0; i < (cfg.springs || 0) * 2; i++) {
      const sx = nearestGround(groundSpots, r(900, goal - (cfg.boss ? 1250 : 300)));
      if (sx && springs.every(sp => Math.abs(sp.x - sx) > 300) && taken.every(t => Math.abs(t - sx) > 60)) springs.push({ x: Math.round(sx) - 22, y: GROUND - 14, w: 44, h: 14 });
    }
    // ---- Enough shuriken for multi-hit demons on hard levels ----
    if (cfg.ammo >= 0) {
      let hpSum = 0; for (const e of enemies) if (e.type !== 'boss') hpSum += hpOf(e.type, cfg);
      cfg.ammoStart = Math.max(cfg.ammo, Math.ceil(hpSum * (cfg.hard ? 0.45 : 0.35)));
    } else cfg.ammoStart = -1;

    // ---- Tutorial signs (levels 1–3) ----
    if (cfg.tutorial === 1) { signs.push({ x: 180, key: 'sign_move' }, { x: 520, key: 'sign_jump' }, { x: 900, key: 'sign_siu' }, { x: 1350, key: 'sign_stomp' }); }
    if (cfg.tutorial === 2) { signs.push({ x: 200, key: 'sign_pit' }, { x: 560, key: 'sign_hold' }); }
    if (cfg.tutorial === 3) { signs.push({ x: 200, key: 'sign_spiky' }, { x: 520, key: 'sign_items' }); }
    if (n === 7) signs.push({ x: 200, key: 'sign_hp' }, { x: 520, key: 'sign_triple' });
    if (cfg.introTrap) {
      const key = cfg.ice ? 'sign_ice' : cfg.wind ? 'sign_wind' : cfg.springs ? 'sign_spring' : null;
      if (key) signs.push({ x: 220, key });
    }

    return { n, cfg, solids, pits, enemies, items, checkpoints, signs, springs, goal, length: cfg.length, groundSpots };
  }

  function nearestGround(spots, target) {
    let best = null, bd = 1e9;
    for (const s of spots) {
      const x = Math.max(s.a, Math.min(s.b, target));
      const d = Math.abs(x - target);
      if (d < bd) { bd = d; best = x; }
    }
    return best;
  }

  window.PYLevels = { LEVELS: L, WORLDS, build, buildEndless: (stage) => build(0, endlessCfg(stage)), hpOf, GROUND, PH, count: TOTAL, perWorld: PER_WORLD, worldOf: (n) => Math.ceil(n / PER_WORLD) };
})();
