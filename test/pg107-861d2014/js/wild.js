/* Panda Go — the wild side of Siu (1.0.7, from the Android 1.2 draft): bamboo foods (leaf, young bamboo stem, rare
   bamboo shoot), fire wolf packs, the bamboo-stealing yellow-throated marten and the snow leopard boss (level 50).
   Siu also snacks from the bamboo bag when standing still. The story panels live in story.js.
   game.js calls it through G.X; everything it draws is procedural. */
(function () {
  'use strict';
  const G = PYGame, A = G._api, Art = PYArt, FX = PYFX, Au = PYAudio, V = PYVoice, I = PYI18n, LV = PYLevels;
  const GROUND = LV.GROUND, RED = '#d71920', BLACK = '#0b0b0b';
  const { clamp, cx, cy, ledgeAhead } = A;
  const X = G.X = {};

  /* ================= words ================= */
  const W = {   // wolves stolen back leo leoDown full hmph mine
    en: ["FIRE WOLVES!", "Hey! My bamboo!", "Got it back!", "SNOW LEOPARD!", "THE SNOW LEOPARD RAN AWAY!", "ALL HEARTS!", "Hmph!", "Mine!"],
    ru: ["ОГНЕННЫЕ ВОЛКИ!", "Эй! Мой бамбук!", "Вернул!", "СНЕЖНЫЙ БАРС!", "СНЕЖНЫЙ БАРС СБЕЖАЛ!", "ВСЕ СЕРДЦА!", "Хмф!", "Моё!"],
    th: ["หมาป่าไฟ!", "เฮ้! ไผ่ของฉัน!", "เอาคืนมาได้แล้ว!", "เสือดาวหิมะ!", "เสือดาวหิมะหนีไปแล้ว!", "หัวใจเต็ม!", "ฮึ่ม!", "ของฉัน!"],
    ar: ["ذئاب نارية!", "مهلًا! خيزراني!", "استعدته!", "نمر الثلج!", "هرب نمر الثلج!", "كل القلوب!", "همف!", "لي!"],
    tr: ["ATEŞ KURTLARI!", "Hey! Bambum!", "Geri aldım!", "KAR LEOPARI!", "KAR LEOPARI KAÇTI!", "TÜM KALPLER!", "Hıh!", "Benim!"],
    fil: ["MGA FIRE WOLF!", "Hoy! Kawayan ko!", "Nabawi ko!", "SNOW LEOPARD!", "TUMAKAS ANG SNOW LEOPARD!", "PUNO ANG PUSO!", "Hmp!", "Akin ’to!"],
    vi: ["SÓI LỬA!", "Ê! Tre của tớ!", "Lấy lại được rồi!", "BÁO TUYẾT!", "BÁO TUYẾT CHẠY MẤT RỒI!", "ĐẦY TIM!", "Hứ!", "Của tớ!"],
    es: ["¡LOBOS DE FUEGO!", "¡Eh! ¡Mi bambú!", "¡Recuperado!", "¡LEOPARDO DE LAS NIEVES!", "¡EL LEOPARDO SE FUE CORRIENDO!", "¡CORAZONES LLENOS!", "¡Hum!", "¡Es mío!"],
    fr: ["LOUPS DE FEU !", "Hé ! Mon bambou !", "Récupéré !", "PANTHÈRE DES NEIGES !", "LA PANTHÈRE S’EST ENFUIE !", "CŒURS PLEINS !", "Hmpf !", "À moi !"],
    de: ["FEUERWÖLFE!", "He! Mein Bambus!", "Zurückgeholt!", "SCHNEELEOPARD!", "DER SCHNEELEOPARD IST WEGGELAUFEN!", "ALLE HERZEN!", "Hmpf!", "Meins!"],
    pt: ["LOBOS DE FOGO!", "Ei! Meu bambu!", "Recuperado!", "LEOPARDO-DAS-NEVES!", "O LEOPARDO FUGIU!", "CORAÇÕES CHEIOS!", "Hunf!", "É meu!"],
    ja: ["炎オオカミ！", "あっ！ぼくの竹！", "取り返した！", "ユキヒョウ！", "ユキヒョウは逃げていった！", "ハート満タン！", "ふんっ！", "ぼくの！"],
    ko: ["불꽃 늑대!", "앗! 내 대나무!", "되찾았다!", "눈표범!", "눈표범이 달아났다!", "하트 가득!", "흥!", "내 거야!"],
    id: ["SERIGALA API!", "Hei! Bambuku!", "Dapat kembali!", "MACAN TUTUL SALJU!", "MACAN TUTUL SALJU KABUR!", "HATI PENUH!", "Huh!", "Punyaku!"],
    "zh-TW": ["火狼來了！", "喂！我的竹子！", "搶回來了！", "雪豹！", "雪豹逃走了！", "愛心全滿！", "哼！", "我的！"],
    it: ["LUPI DI FUOCO!", "Ehi! Il mio bambù!", "Ripreso!", "LEOPARDO DELLE NEVI!", "IL LEOPARDO È SCAPPATO!", "CUORI PIENI!", "Hmpf!", "È mio!"],
    hi: ["आग के भेड़िये!", "अरे! मेरा बाँस!", "वापस मिल गया!", "हिम तेंदुआ!", "हिम तेंदुआ भाग गया!", "सभी दिल भरे!", "हुँह!", "मेरा है!"],
    nl: ["VUURWOLVEN!", "Hé! Mijn bamboe!", "Teruggepakt!", "SNEEUWLUIPAARD!", "HET SNEEUWLUIPAARD IS GEVLUCHT!", "ALLE HARTJES VOL!", "Hmpf!", "Van mij!"],
    da: ["ILDULVE!", "Hey! Min bambus!", "Fik den tilbage!", "SNELEOPARD!", "SNELEOPARDEN LØB SIN VEJ!", "ALLE HJERTER FULDE!", "Hmpf!", "Min!"],
    sv: ["ELDVARGAR!", "Hallå! Min bambu!", "Tillbaka!", "SNÖLEOPARD!", "SNÖLEOPARDEN SPRANG SIN VÄG!", "ALLA HJÄRTAN FULLA!", "Hmpf!", "Min!"],
    nb: ["ILDULVER!", "Hei! Bambusen min!", "Fikk den tilbake!", "SNØLEOPARD!", "SNØLEOPARDEN LØP SIN VEI!", "ALLE HJERTER FULLE!", "Hmpf!", "Min!"],
    fi: ["TULISUDET!", "Hei! Minun bambuni!", "Sain sen takaisin!", "LUMILEOPARDI!", "LUMILEOPARDI KARKASI!", "KAIKKI SYDÄMET TÄYNNÄ!", "Hmph!", "Minun!"],
    "zh-CN": ["火狼来了！", "喂！我的竹子！", "抢回来了！", "雪豹！", "雪豹逃走了！", "爱心全满！", "哼！", "我的！"],
    ur: ["آتشی بھیڑیے!", "ارے! میرا بانس!", "واپس مل گیا!", "برفانی چیتا!", "برفانی چیتا بھاگ گیا!", "سارے دل بھر گئے!", "ہنہ!", "میرا ہے!"],
    ms: ["SERIGALA API!", "Hei! Buluh saya!", "Dapat balik!", "HARIMAU BINTANG SALJI!", "HARIMAU BINTANG SALJI LARI!", "SEMUA HATI PENUH!", "Hmph!", "Saya punya!"],
  };
  const KEYS = ['wolves', 'stolen', 'back', 'leo', 'leoDown', 'full', 'hmph', 'mine'];
  const T = X.T = (k) => (W[I.lang] || W.en)[KEYS.indexOf(k)];
  X.words = W;

  /* ================= level content ================= */
  function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  /** Pandas eat with the seasons: shoots in spring, leaves in summer and autumn, stems in winter (snowy worlds: always winter). */
  X.season = (theme, month) => /snow|ice|night|candy|xmas/.test(theme) ? 'winter' : month >= 2 && month <= 5 ? 'spring' : month >= 6 && month <= 10 ? 'summer' : 'winter';
  /** Adds the foods and swaps some demons for wolves / a marten. Same layout at every try (seeded), like the level itself. */
  X.layout = function (w, id, stage) {
    const cfg = w.cfg, R = rng(id * 7919 + 77), spots = w.groundSpots.filter(s => s.a > 640 && s.b < w.goal - 200 && s.b - s.a > 60);
    const at = () => { const s = spots[Math.floor(R() * spots.length)]; return s.a + R() * (s.b - s.a); };
    w.items.forEach(it => { if (it.type === 'heart') it.type = 'stem'; });
    if (!spots.length) return;
    const season = X.season(cfg.theme, new Date().getMonth());
    const leaves = 1 + Math.floor(R() * 2) + (season === 'summer' && R() < 0.5 ? 1 : 0);   // v65: a little fewer foods (1-2, summer up to 3)
    for (let i = 0; i < leaves; i++) w.items.push({ type: i === 0 && season === 'winter' ? 'stem' : 'leaf', x: at(), y: GROUND - 38 });
    if (id === 3 || R() < (cfg.bonus ? 0.6 : cfg.boss ? 0.4 : season === 'spring' ? 0.28 : 0.11)) {
      const hi = w.items.filter(it => it.type === 'coin' && it.y < GROUND - 100);          // the rare shoot grows high up
      if (hi.length) hi[Math.floor(R() * hi.length)].type = 'shoot'; else w.items.push({ type: 'shoot', x: at(), y: GROUND - 38 });
    }
    if (cfg.bonus || (!stage && id < 3)) return;
    const drop = (n) => { for (let i = w.enemies.length - 1; i >= 0 && n > 0; i--) if (/imp|spiky/.test(w.enemies[i].type) && !w.enemies[i].perch) { w.enemies.splice(i, 1); n--; } };
    drop(Math.round(w.enemies.filter(e => /imp|spiky/.test(e.type) && !e.perch).length * 0.1));   // v64: a few fewer demons (a light trim)
    const wide = spots.filter(s => s.b - s.a > 150);
    let packs = stage ? (stage > 1 ? 1 : 0) : id === 3 ? 0 : id < 11 ? (id === 4 ? 0 : 1) : (id % 2 ? 0 : 1) + (cfg.hard && id % 5 === 0 ? 1 : 0) + (cfg.theme === 'lava' ? 1 : 0);
    const marten = stage ? 1 : cfg.boss ? 0 : id < 11 ? id !== 6 : id % 2 === 1 || id % 3 === 0;
    for (let k = 0; k < packs && wide.length; k++) {
      const s = wide.splice(Math.floor(R() * wide.length), 1)[0], n = cfg.hard ? 4 : 3, mid = (s.a + s.b) / 2;
      drop(2);
      for (let j = 0; j < n; j++) w.enemies.push({ type: 'wolf', x: clamp(mid + (j - (n - 1) / 2) * 44, s.a, s.b), y: GROUND, pack: id * 10 + k, slot: j });
      if (cfg.ammoStart >= 0) cfg.ammoStart += 1;
    }
    if (marten) { drop(1); w.enemies.push({ type: 'marten', x: clamp(at(), 1000, w.goal - 500), y: GROUND }); }
  };

  /* ================= level start / update ================= */
  const q = X.q = { idle: 0, act: null, t: 0, pokes: 0, pokeT: 0, loud: 0, nib: 0 };
  X.start = function () {
    Object.assign(q, { idle: 0, act: null, t: 0, pokes: 0, pokeT: 0, loud: 0, nib: 0, seen: false });
    const p = G.p; p.bag = 1; p.leaf = 0;
    if (!G.endless && G.level === 50) for (const e of G.enemies) if (e.type === 'boss') { e.cat = true; e.w = 128; e.h = 84; e.x -= 9; e.y = GROUND - 84; }
  };
  const LEN = { scratch: 80, yawn: 90, munch: 150, nibble: 70, startle: 30, sulk: 60, hug: 70, turn: 120, dance: 130 };
  const act = (k) => {
    q.act = k; q.t = 0;
    if (k === 'munch') { Au.play('crunch', 3); setTimeout(() => { if (q.act === 'munch') Au.play('crunch', 2); }, 1300); }   // v65: rộp rộp
    else if (k === 'nibble') Au.play('crunch', 2);
  };
  const say = (k, c) => FX.text(cx(G.p), G.p.y - 24, k, c || '#111', 20);
  const calm = () => /scratch|yawn|munch|nibble/.test(q.act || '');
  X.loud = () => { if (Math.random() < 0.5) q.loud = 110; };              // sometimes Siu gets a fright from Siu's own shout

  X.update = function (p) {
    const inp = G.input;
    const still = p.onGround && !p.pose && !p.rollT && Math.abs(p.vx) < 0.4 && !inp.left && !inp.right && !inp.run && !inp.jump && !inp.down && !p.atkPose && !p.yellPose && !(G.mode === 'voice' && V.moving);
    if (q.act) { q.t++; if (q.t >= LEN[q.act]) finish(p); }
    if (q.pokeT > 0 && --q.pokeT === 0) q.pokes = 0;
    if (q.loud > 0) q.loud--; if (q.nib > 0) q.nib--;
    if (G.frost > 0) { G.frost--; if (G.t % 5 === 0) FX.sparkle(p.x + Math.random() * 500 - 250, GROUND - 2, 1, '#bff3ff'); }
    if (!still) { q.idle = 0; if (q.act && !/dance|startle/.test(q.act)) q.act = null; return; }
    if (q.act === 'dance') return;
    const danger = G.enemies.some(e => e.alive && e.state !== 'lurk' && e.state !== 'sleep' && Math.abs(cx(e) - cx(p)) < 240 && Math.abs(cy(e) - cy(p)) < 130) || G.eshots.some(f => Math.abs(f.x - cx(p)) < 200);
    if (danger) { if (calm()) { act('startle'); Au.play('miss'); say('!', RED); } q.idle = 0; return; }
    if (q.loud > 0 && !q.act) { q.loud = 0; act('startle'); say('?!', RED); return; }
    q.idle++;
    if (q.act) return;
    if (q.nib > 0 && q.idle > 40) { q.nib = 0; act('nibble'); return; }     // a quick bite in the middle of a fight
    const voice = G.mode === 'voice', i = q.idle;
    if (i === 180) act('scratch');
    else if (i === 300) act(voice ? 'munch' : 'yawn');
    else if (i === 480) act(voice ? 'yawn' : 'munch');
    else if (i > 480 && i % 300 === 0) act(i % 600 ? 'scratch' : 'yawn');
    if (q.act === 'munch' && !p.bag && !p.fed) act('sulk');                  // the marten has the bamboo
  };
  function finish(p) {
    const k = q.act; q.act = null;
    if (k === 'munch' && p.bag && p.lives < p.maxLives) {                     // one heart per level at most
      p.bag = 0; p.fed = true; p.lives++; say('+1 ♥', RED); Au.play('pickup'); G.hud();
    }
    if (k === 'turn') q.pokes = 0;
  }

  /** Tap on Siu's body while Siu stands still: sulks, after 3 pokes turns away; while eating, hugs the food. No reward. */
  X.poke = function (wx, wy) {
    const p = G.p;
    if (G.state !== 'play' || !p || p.dead || q.idle < 6 && !q.act) return false;
    if (Math.abs(wx - cx(p)) > 24 || wy > p.y + p.h + 2 || wy < p.y + p.h - 74) return false;
    if (q.act === 'turn' || q.act === 'dance') return true;
    if (/munch|nibble|hug/.test(q.act || '')) { act('hug'); say(T('mine')); Au.play('ui'); return true; }
    q.pokes++; q.pokeT = 150;
    act(q.pokes >= 3 ? 'turn' : 'sulk'); say(T('hmph')); Au.play('ui'); G.haptic('light');
    return true;
  };

  /* ================= foods ================= */
  /** leaf = half a heart · stem = one heart · shoot (rare) = every heart, and a happy dance. */
  X.food = function (type) {
    const p = G.p; Au.play('crunch', type === 'leaf' ? 1 : 2);
    if (type === 'leaf') {
      if (p.lives >= p.maxLives) return '+50';
      if (++p.leaf < 2) return '+½ ♥';
      p.leaf = 0; p.lives++; return '+1 ♥';
    }
    if (type === 'stem') { p.lives = Math.min(p.maxLives + 2, p.lives + 1); return '+1 ♥'; }
    p.lives = p.lives < p.maxLives ? p.maxLives : Math.min(p.maxLives + 2, p.lives + 1);
    p.inv = Math.max(p.inv, LEN.dance); act('dance');
    FX.banner(T('full'), '#2a9d3f'); FX.confettiBurst(cx(p), p.y, 60, null, 8); Au.play('lucky');
    return '';
  };
  function drawFood(g, type) {
    g.lineJoin = 'round'; g.strokeStyle = BLACK; g.lineWidth = 2.2;
    if (type === 'leaf') {
      for (const a of [-0.9, 0, 0.9]) { g.save(); g.rotate(a); g.fillStyle = a ? '#3fae49' : '#5fce5a'; g.beginPath(); g.moveTo(0, 11); g.quadraticCurveTo(-8, -3, 0, -17); g.quadraticCurveTo(8, -3, 0, 11); g.fill(); g.stroke(); g.restore(); }
    } else if (type === 'stem') {
      g.save(); g.rotate(0.5); g.fillStyle = '#63bf3f'; g.fillRect(-5, -17, 10, 34); g.strokeRect(-5, -17, 10, 34);
      g.fillStyle = '#a7e07a'; g.fillRect(-3, -15, 2.5, 30);
      g.fillStyle = '#2f7d2a'; for (const y of [-7, 5]) g.fillRect(-6.5, y, 13, 3);
      g.fillStyle = '#3fae49'; g.beginPath(); g.moveTo(5, -6); g.quadraticCurveTo(14, -15, 18, -10); g.quadraticCurveTo(13, -4, 5, -6); g.fill(); g.stroke(); g.restore();
    } else {
      g.fillStyle = '#c98a3c'; g.beginPath(); g.moveTo(-12, 14); g.quadraticCurveTo(-13, -6, 0, -20); g.quadraticCurveTo(13, -6, 12, 14); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#e9b867'; g.beginPath(); g.moveTo(-12, 14); g.quadraticCurveTo(-8, 1, 3, -5); g.quadraticCurveTo(4, 5, 2, 14); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#8bc34a'; g.beginPath(); g.moveTo(-4, -12); g.quadraticCurveTo(-3, -20, 0, -23); g.quadraticCurveTo(4, -19, 5, -12); g.closePath(); g.fill(); g.stroke();
    }
  }
  Art.extraItem = drawFood;

  /* ================= wolves and the marten ================= */
  X.ai = function (e, dx, adx, dy, visible) {
    const p = G.p, k = Math.sqrt(G.cfg.speed) * (G.mode === 'voice' ? 0.72 : 1);
    const leap = (vy) => { if (e.onGround && (ledgeAhead(e, Math.sign(e.vx) || e.dir) || e.hitWallPrev)) { e.vy = vy; e.onGround = false; } };
    if (e.type === 'wolf') {
      if (e.state === 'windup') { e.vx = 0; if (--e.timer <= 0) { e.state = 'charge'; e.timer = 80; } return false; }
      if (e.state === 'charge') {
        e.vx = e.dir * 5 * k; leap(-9);
        if (G.t % 4 === 0) FX.embers(cx(e) - e.dir * 18, e.y + 12, 1);
        if (--e.timer <= 0) { e.state = 'stun'; e.timer = 45; }
        return true;
      }
      if (e.state === 'stun') { e.vx = 0; if (--e.timer <= 0) { e.state = 'patrol'; e.cd = 130; } return false; }
      e.vx = e.dir * e.speed; if (Math.abs(cx(e) - e.home) > 70) e.dir = Math.sign(e.home - cx(e));
      if (visible && e.cd <= 0 && adx < 430 && Math.abs(dy) < 120) {
        for (const o of G.enemies) if (o.alive && o.pack === e.pack && o.type === 'wolf' && o.state === 'patrol') { o.state = 'windup'; o.timer = 36 + (o.slot || 0) * 7; o.dir = Math.sign(cx(p) - cx(o)) || 1; o.alertT = 30; }
        Au.play('charge'); if (!q.seen) { q.seen = true; FX.banner(T('wolves'), '#ff7a00', '', 70); }
      }
      return false;
    }
    // marten: hides, grabs the bamboo from the bag, runs ahead twice, then gets tired and waits for a hit
    if (e.state === 'patrol') { e.state = 'lurk'; e.runs = 0; }
    if (e.state === 'lurk') { e.vx = 0; e.dir = Math.sign(dx) || 1; if (visible && adx < 330 && Math.abs(dy) < 130) { e.state = 'sneak'; e.timer = 220; e.alertT = 24; } return false; }
    if (e.state === 'sneak') { e.dir = Math.sign(dx) || e.dir; e.vx = e.dir * 3.9 * k; leap(-11.5); if (--e.timer <= 0) { e.state = 'flee'; e.runs = 1; } return true; }
    if (e.state === 'flee') {
      e.dir = 1; e.vx = 5.4 * k; leap(-11.5);
      if (cx(e) > G.world.goal - 180 && !G.endless) { e.x = G.world.goal - 180 - e.w; e.runs = 9; }
      if (dx < -380 || e.runs === 9) { e.state = 'tired'; } return true;
    }
    if (e.onGround) e.vx = 0; e.dir = Math.sign(dx) || -1;
    if (e.runs < 2 && adx < 190) { e.runs++; e.state = 'flee'; }
    return false;
  };
  X.steal = function (e) {
    if (e.state !== 'sneak') return;
    const p = G.p; e.state = 'flee'; e.runs = 1; p.vx = -2.5 * (Math.sign(cx(e) - cx(p)) || 1);
    if (p.bag) { p.bag = 0; e.loot = true; say(T('stolen'), RED); act('startle'); Au.play('miss'); G.haptic('medium'); G.hud(); }
    else say('?', '#777');
  };
  X.killed = function (e, how) {
    q.nib = 200;
    if (e.type !== 'marten') return;
    if (e.loot && how === 'pit') { G.p.bag = 1; say(T('back'), '#2a9d3f'); return; }
    if (how !== 'pit') { G.items.push({ type: e.loot ? 'stem' : 'leaf', x: cx(e), y: e.y + e.h - 34, phase: 0, got: false, drop: true }); if (e.loot) say(T('back'), '#2a9d3f'); }
  };

  /* ================= snow leopard (boss of level 50) ================= */
  X.cat = function (e, dx) {
    const p = G.p, k = G.mode === 'voice' ? 0.8 : 1, angry = e.hp < e.maxHp / 2;
    switch (e.state) {
      case 'walk': e.vx = e.dir * e.speed * 1.5 * k; if (--e.timer <= 0) { e.state = 'windup'; e.timer = 38; e.turn = (e.turn || 0) + 1; } break;
      case 'windup': e.vx = 0; if (--e.timer <= 0) {
        if (e.turn % 3 === 0) { e.state = 'roar'; e.timer = 46; }
        else { e.state = 'pounce'; e.vy = -10.5; e.onGround = false; e.vx = clamp(dx / 34, -8.5, 8.5) * k; Au.play('charge'); }
      } break;
      case 'pounce': if (e.onGround) { e.state = 'slide'; e.timer = 55; FX.addShake(7); FX.debris(cx(e), GROUND, 10, '#dff8ff'); } break;
      case 'slide': e.vx *= 0.965; if (G.t % 3 === 0) FX.sparkle(cx(e), GROUND - 3, 2, '#bff3ff'); if (--e.timer <= 0) { e.state = 'slip'; e.timer = 48; } break;
      case 'slip': e.vx = 0; if (--e.timer <= 0) { e.state = 'walk'; e.timer = angry ? 55 : 90; } break;
      case 'roar': e.vx = 0;
        if (e.timer === 34) { Au.play('bossRoar'); FX.addShake(8); G.frost = 240; }
        if (e.timer === 34 || (angry && e.timer === 4)) G.eshots.push({ x: cx(e) + e.dir * 70, y: GROUND - 14, vx: e.dir * 4.6 * k, vy: 0, life: 200, r: 12, near: false, ice: true });
        if (--e.timer <= 0) { e.state = 'walk'; e.timer = 80; } break;
      default: e.state = 'walk'; e.timer = 60;
    }
    if (p.dead) e.vx = 0;
  };
  X.wave = function (g, f, x) {
    g.save(); g.translate(x, f.y + 14); g.scale(Math.sign(f.vx), 1); g.lineWidth = 2; g.strokeStyle = '#1b6f93';
    [[-20, 14], [-8, 24], [6, 34]].forEach((s, i) => { g.fillStyle = i % 2 ? '#e6fbff' : '#8fdcf5'; g.beginPath(); g.moveTo(s[0] - 7, 0); g.lineTo(s[0] + 5, -s[1]); g.lineTo(s[0] + 9, 0); g.closePath(); g.fill(); g.stroke(); });
    g.restore();
  };

  /* ================= drawing the animals (facing +x, feet at 0) ================= */
  const oval = (g, x, y, a, b, r, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, r || 0, 0, Math.PI * 2); g.fill(); };
  const poly = (g, c, pts) => { g.fillStyle = c; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); };
  function legs(g, xs, y, len, w, c, walk) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; xs.forEach((x, i) => { const s = Math.sin(walk + i * 2.1) * len * 0.45; g.beginPath(); g.moveTo(x, y); g.lineTo(x + s, -w / 2); g.stroke(); }); }
  function wolf(g, e, t) {
    const f = Math.sin(t * 0.4 + e.seed) * 3, run = e.anim * 0.4;
    for (const [c, s] of [['#ff7a00', 1], ['#ffd34d', 0.55]]) poly(g, c, [[-16, -22], [-26 * s - 10, -40 * s - 4 + f], [-22 * s - 6, -24], [-34 * s - 6, -26 + f], [-16, -14]]);       // flame tail
    legs(g, [-13, -8, 9, 14], -12, 12, 5, '#3a1208', run);
    oval(g, 0, -19, 19, 9, -0.05, '#7a1f0c');
    for (const [c, s] of [['#ff7a00', 1], ['#ffd34d', 0.55]]) poly(g, c, [[-12, -24], [-8, -26 - 10 * s - f], [-3, -25], [2, -27 - 12 * s + f], [7, -26], [11, -28 - 10 * s - f], [14, -22]]);  // burning mane
    oval(g, 18, -25, 9, 8, 0, '#7a1f0c'); poly(g, '#7a1f0c', [[20, -29], [33, -23], [31, -18], [18, -18]]); oval(g, 32, -22.5, 2, 1.8, 0, BLACK);
    poly(g, '#7a1f0c', [[11, -30], [12, -40], [18, -32]]); poly(g, '#3a1208', [[17, -31], [20, -40], [24, -30]]);
    poly(g, '#ffe066', [[19, -28], [25, -26], [20, -24.5]]);
    if (e.state === 'charge' || e.state === 'windup') poly(g, '#fff', [[23, -19], [25, -15], [27, -19], [29, -16], [30, -19]]);
  }
  function marten(g, e, t) {
    const run = e.anim * 0.45, y = e.state === 'lurk' ? 3 : 0, sw = Math.sin(t * 0.12) * 4;
    g.strokeStyle = '#2b1a12'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(-18, -13 + y); g.quadraticCurveTo(-32, -12, -36, -26 + sw); g.stroke();   // bushy tail
    legs(g, [-14, -9, 9, 13], -8 + y, 8 - y, 4.5, '#2b1a12', run);
    oval(g, -2, -14 + y, 20, 7.5, 0, '#8a5a2c'); oval(g, -14, -13 + y, 9, 7.5, 0, '#5a3820');
    oval(g, 12, -15 + y, 8, 8, 0, '#ffc928');                                                                       // yellow throat
    oval(g, 18, -22 + y, 8, 6.5, 0.1, '#2b1a12'); oval(g, 20, -18.5 + y, 6, 3, 0.1, '#fff3cf'); oval(g, 26, -21 + y, 1.8, 1.6, 0, BLACK);
    oval(g, 13, -28 + y, 3, 3, 0, '#2b1a12'); oval(g, 19, -28.5 + y, 3, 3, 0, '#2b1a12');
    oval(g, 20, -23.5 + y, 1.9, 1.9, 0, '#fff'); oval(g, 20.6, -23.5 + y, 1, 1, 0, BLACK);
    if (e.loot) { g.save(); g.translate(27, -15 + y); g.scale(0.62, 0.62); g.rotate(0.9); drawFood(g, 'stem'); g.restore(); }
  }
  function leopard(g, e, t) {
    const roar = e.state === 'roar', dizzy = e.state === 'slip', crouch = e.state === 'windup' ? 8 : dizzy ? 14 : 0, run = e.state === 'slide' ? 1 : e.anim * 0.16;
    const sw = Math.sin(t * 0.07) * 12, C = '#e8edf2', D = '#5d6b78';
    g.strokeStyle = D; g.lineWidth = 17; g.lineCap = 'round'; const tail = () => { g.beginPath(); g.moveTo(-50, -42 + crouch); g.bezierCurveTo(-82, -30, -92, -58, -80, -84 + sw); g.stroke(); };
    tail(); g.strokeStyle = C; g.lineWidth = 13; tail(); g.setLineDash([5, 13]); g.lineCap = 'butt'; g.strokeStyle = D; tail(); g.setLineDash([]);
    legs(g, [-40, 30], -32 + crouch, 32 - crouch, 16, '#b9c4ce', run + 1.5);
    oval(g, -4, -46 + crouch, 56, 25, -0.04, D); oval(g, -4, -46 + crouch, 54, 23, -0.04, C); oval(g, -2, -34 + crouch, 42, 9, 0, '#fff');
    legs(g, [-30, 40], -30 + crouch, 30 - crouch, 16, C, run);
    g.strokeStyle = D; g.lineWidth = 3.2; [[-42, -52], [-27, -60], [-26, -43], [-10, -56], [6, -62], [4, -45], [20, -54], [-44, -38], [-12, -38]].forEach((r, i) => { g.beginPath(); g.arc(r[0], r[1] + crouch, 5, i, i + 4.7); g.stroke(); });
    const hy = -64 + crouch;                                                                                        // head
    oval(g, 36, hy - 19, 8, 8, 0, D); oval(g, 58, hy - 20, 8, 8, 0, D); oval(g, 36, hy - 18, 4.5, 4.5, 0, '#f4c7cf'); oval(g, 58, hy - 19, 4.5, 4.5, 0, '#f4c7cf');
    oval(g, 48, hy, 24, 21, 0, D); oval(g, 48, hy, 22, 19, 0, C); oval(g, 55, hy + 8, 13, 9, 0, '#fff');
    if (dizzy) { g.strokeStyle = BLACK; g.lineWidth = 2.5; for (const x of [42, 58]) { g.beginPath(); g.moveTo(x - 4, hy - 6); g.lineTo(x + 4, hy + 2); g.moveTo(x + 4, hy - 6); g.lineTo(x - 4, hy + 2); g.stroke(); } }
    else { for (const x of [42, 59]) { oval(g, x, hy - 3, 5.5, 5, 0, '#5ad1ff'); oval(g, x + 1, hy - 3, 2, 4, 0, BLACK); } g.strokeStyle = BLACK; g.lineWidth = 3; g.beginPath(); g.moveTo(35, hy - 12); g.lineTo(47, hy - 7); g.moveTo(66, hy - 12); g.lineTo(55, hy - 7); g.stroke(); }
    poly(g, '#e2788a', [[52, hy + 3], [62, hy + 3], [57, hy + 8]]);
    if (roar) { oval(g, 57, hy + 15, 9, 8, 0, '#7a0f1c'); poly(g, '#fff', [[50, hy + 10], [52, hy + 16], [54, hy + 10]]); poly(g, '#fff', [[60, hy + 10], [62, hy + 16], [64, hy + 10]]); }
    else { g.strokeStyle = BLACK; g.lineWidth = 2; g.beginPath(); g.arc(52.5, hy + 9, 4.5, 0.2, 2.6); g.arc(61.5, hy + 9, 4.5, 0.5, 2.9); g.stroke(); }
    [[40, hy - 12], [48, hy - 15], [56, hy - 13]].forEach(s => oval(g, s[0], s[1], 2, 2.6, 0, D));
  }
  /** Returns true when the animal was drawn here (every other enemy stays with Art.drawDemon). */
  X.draw = function (g, e, t) {
    const f = e.type === 'wolf' ? wolf : e.type === 'marten' ? marten : e.cat ? leopard : null;
    if (!f) return false;
    const x = e.x + e.w / 2, y = e.y + e.h, top = e.y - (e.cat ? 26 : 12);
    g.save(); if (e.flash > 0 && Math.floor(e.flash / 3) % 2) g.globalAlpha = 0.45;
    g.translate(x + (e.state === 'windup' ? Math.sin(t * 2.2) * 1.5 : 0), y); g.scale(e.dir || 1, 1);
    if (e.state === 'pounce') g.rotate(clamp(e.vy * 0.03, -0.3, 0.3));
    f(g, e, t); g.restore();
    if (e.cat && e.state !== 'sleep') { g.fillStyle = BLACK; g.fillRect(x - 62, top - 10, 124, 12); g.fillStyle = RED; g.fillRect(x - 60, top - 8, 120 * Math.max(0, e.hp) / e.maxHp, 8); }
    if (e.state === 'windup' || e.alertT > 0) { g.fillStyle = RED; g.font = 'bold 22px Arial Black, Arial'; g.textAlign = 'center'; g.fillText('!', x, top - 14); }
    if (e.state === 'tired' || e.state === 'slip') { g.fillStyle = '#3a7bd5'; g.font = 'bold 15px Arial'; g.textAlign = 'center'; g.fillText('💦', x, top); }
    return true;
  };


  /* ================= Siu's habits ================= */
  function paw(g, x0, y0, x1, y1) {   // v65: a gloved ninja paw (tekko): black arm, red wrist wrap, round black mitt - no claws
    g.lineCap = 'round'; g.strokeStyle = '#fff'; g.lineWidth = 11; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    g.strokeStyle = BLACK; g.lineWidth = 9; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    const d = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / d, uy = (y1 - y0) / d;
    g.strokeStyle = RED; g.lineWidth = 9.5; g.lineCap = 'butt'; g.beginPath(); g.moveTo(x1 - ux * 6.5, y1 - uy * 6.5); g.lineTo(x1 - ux * 3, y1 - uy * 3); g.stroke(); g.lineCap = 'round';
    g.fillStyle = BLACK; g.beginPath(); g.arc(x1 + ux * 1.5, y1 + uy * 1.5, 5.4, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 1.2; g.beginPath(); g.arc(x1 + ux * 1.5, y1 + uy * 1.5, 5.4, 0, Math.PI * 2); g.stroke();
  }
  function backView(g, t) {                                  // turned away, arms crossed
    const col = Art.skin || RED;
    oval(g, -16, -69, 9, 9, 0, BLACK); oval(g, 16, -69, 9, 9, 0, BLACK);
    g.strokeStyle = BLACK; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.moveTo(-9, -10); g.lineTo(-11, -4); g.moveTo(9, -10); g.lineTo(11, -4); g.stroke();
    oval(g, -17, -23, 7, 8, 0.5, BLACK); oval(g, 17, -23, 7, 8, -0.5, BLACK); oval(g, 0, -20, 18, 16, 0, BLACK);
    g.fillStyle = '#fff'; g.fillRect(-17, -17, 34, 4); oval(g, 0, -9, 4.5, 4, 0, '#fff');
    oval(g, 0, -50, 25, 21, 0, BLACK); oval(g, 0, -50, 23.2, 19.3, 0, '#fff');
    g.save(); g.beginPath(); g.ellipse(0, -50, 23.2, 19.3, 0, 0, Math.PI * 2); g.clip(); g.fillStyle = col; g.fillRect(-26, -60, 52, 9); g.restore();
    const s = Math.sin(t * 0.1) * 2; poly(g, col, [[-2, -57], [-13 + s, -42], [-5 + s, -38]]); poly(g, col, [[2, -57], [12 + s, -40], [4 + s, -36]]); oval(g, 0, -55.5, 5, 5, 0, col);
  }
  X.body = function (g, p, pose, x, feet, opt) {
    const k = q.act, t = q.t; if (!k || p.dead || p.cheer) return false;
    const o = Object.assign({}, opt), sit = /munch|nibble|hug/.test(k);
    if (k === 'dance') {
      if (Math.abs(p.vx) > 0.6 || !p.onGround) return false;
      o.dy = -Math.abs(Math.sin(t * 0.22)) * 14; o.rot = Math.sin(t * 0.22) * 0.16; o.alpha = 1;
      Art.drawPanda(g, Math.floor(t / 28) % 2 ? 'happy' : 'cheer', x, feet, Math.floor(t / 28) % 4 < 2 ? 1 : -1, o);
      g.fillStyle = '#2a9d3f'; g.font = 'bold 20px Arial'; g.textAlign = 'center'; g.fillText('♪', x - 34, feet - 60 - (t % 30)); g.fillText('♫', x + 34, feet - 50 - ((t + 15) % 30));
      return true;
    }
    if (pose !== 'idle') return false;
    if (k === 'turn') { g.save(); g.translate(x, feet); backView(g, t); g.restore(); return true; }
    if (k === 'startle') { o.dy = -Math.abs(Math.sin(t / 30 * Math.PI)) * 16; o.sx = 1.08; o.sy = 1.06; Art.drawPanda(g, 'dodge', x, feet, -p.facing, o); return true; }
    if (k === 'sulk') { o.rot = Math.sin(t * 0.5) * 0.04 * (1 - t / 60); Art.drawPanda(g, 'sad', x, feet, p.facing, o); return true; }
    if (sit && k !== 'hug') o.dy = -Math.abs(Math.sin(t * 0.25)) * 1.5;
    if (k === 'yawn') o.sy = 1 + Math.sin(t / 90 * Math.PI) * 0.05;
    Art.drawPanda(g, sit ? 'happy' : 'idle', x, feet, p.facing, o);
    g.save(); g.translate(x, feet); g.scale(p.facing, 1);
    if (k === 'scratch') {
      const s = Math.sin(t * 0.7) * 5; paw(g, 22, -27, 12 + s, -17);
      g.strokeStyle = '#fff'; g.lineWidth = 1.8; for (const d of [-4, 0, 4]) { g.beginPath(); g.moveTo(9 + s + d, -11); g.lineTo(6 + s + d, -5); g.stroke(); }
    } else if (k === 'yawn') {
      const m = Math.sin(t / 90 * Math.PI); oval(g, 18, -33, 5, 6 * m + 1, 0, '#7a0f1c'); paw(g, 24, -22, 21, -28 - 4 * m);
      g.fillStyle = '#3a7bd5'; g.font = 'bold ' + (12 + t / 12) + 'px Arial'; g.save(); g.translate(32 + t / 9, -56 - t / 6); g.scale(p.facing, 1); g.fillText('z', 0, 0); g.restore();
    } else {
      const hug = k === 'hug', b = hug ? 0 : Math.sin(t * 0.25) * 3, food = k === 'munch' ? 'stem' : 'leaf';
      if (k === 'munch') { g.strokeStyle = '#8a5a2c'; g.lineWidth = 3; g.beginPath(); g.moveTo(-10, -22); g.lineTo(10, -6); g.stroke(); oval(g, 12, -5, 8, 6.5, 0, '#a86f3a'); }   // cross-body bag
      g.save(); g.translate(hug ? 6 : 13, (hug ? -15 : -23) + b); g.scale(0.72, 0.72); g.rotate(hug ? 1.2 : 0.5); drawFood(g, food); g.restore();
      if (hug) { paw(g, -8, -18, 6, -11); paw(g, 20, -18, 8, -13); }
      else if (t % 14 === 0) FX.debris(cx(p) + p.facing * 6, feet - 26, 1, '#7ac74f');
    }
    g.restore();
    return true;
  };
  /** Small HUD chips: the snack in the bag and a half heart. */
  X.hud = function (g, ix) {
    const p = G.p, chip = (s) => { g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(ix, 50, 40, 24); g.strokeStyle = '#111'; g.lineWidth = 2; g.strokeRect(ix, 50, 40, 24); g.save(); g.translate(ix + 12, 62); g.scale(0.5, 0.5); drawFood(g, s); g.restore(); g.fillStyle = '#111'; g.font = 'bold 13px Arial'; g.fillText(s === 'leaf' ? '½' : '1', ix + 25, 67); ix += 48; };
    if (p.bag) chip('stem'); if (p.leaf) chip('leaf');
    return ix;
  };

  X._draw = { wolf, marten, leopard, drawFood };
})();
