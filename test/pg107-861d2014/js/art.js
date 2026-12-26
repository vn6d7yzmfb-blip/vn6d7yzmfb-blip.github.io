/* Panda Go — procedural art: satan-like spiked demons, spinning items, backgrounds, props.
   Style: black silhouettes, white angry eyes, red horns/spikes/accents (the Panda Go palette). */
(function () {
  'use strict';
  const RED = '#d71920', BLACK = '#0b0b0b', WHITE = '#ffffff';
  const Art = { images: {}, ready: false };

  const POSES = ['idle', 'walk', 'run', 'dash', 'jump', 'jumpatk', 'fall', 'land', 'yell', 'cheer', 'sad', 'defeated', 'stunned', 'stance', 'ready', 'guard', 'happy', 'dodge', 'slide', 'roll'];
  Art.load = function (cb) {
    let left = POSES.length + 2;
    const done = () => { if (--left === 0) { Art.ready = true; cb && cb(); } };
    POSES.concat(['title_logo', 'hero_panda']).forEach(k => {
      const im = new Image(); im.onload = done; im.onerror = done; im.src = 'assets/' + k + '.png'; Art.images[k] = im;
    });
  };

  /* ---------- Skins: recolour the red headband / belt of every pose (bought in the shop) ---------- */
  Art.skin = null; Art.skinImgs = {};
  function recolor(im, hex) {
    if (!im || !im.naturalWidth) return null;
    const tr = parseInt(hex.slice(1, 3), 16), tg = parseInt(hex.slice(3, 5), 16), tb = parseInt(hex.slice(5, 7), 16);
    try {
      const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const x = c.getContext('2d'); x.drawImage(im, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height), px = d.data;
      for (let i = 0; i < px.length; i += 4) {
        const r = px[i], g = px[i + 1], b = px[i + 2];
        if (px[i + 3] > 0 && r > 110 && r - g > 55 && r - b > 55) {        // red-ish pixel → skin colour, keep its shading
          const f = Math.min(1.25, r / 215);
          px[i] = Math.min(255, tr * f); px[i + 1] = Math.min(255, tg * f); px[i + 2] = Math.min(255, tb * f);
        }
      }
      x.putImageData(d, 0, 0); return c;
    } catch (e) { return null; }   // canvas tainted (file://): keep the default red
  }
  Art.setSkin = function (hex) {
    Art.skin = hex || null; Art.skinImgs = {};
    if (!hex) return;
    for (const k of POSES) { const c = recolor(Art.images[k], hex); if (c) Art.skinImgs[k] = c; }
  };
  /** Samurai katana, hilt at the origin, blade pointing up (−y). k = scale. */
  Art.katana = function (g, k) {
    g.save(); g.scale(k, k);
    g.fillStyle = '#eef2f6'; g.strokeStyle = '#111'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(-2.6, -6); g.quadraticCurveTo(-4.5, -24, 1.5, -40); g.quadraticCurveTo(1.6, -23, 2.6, -6); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#97a8b8'; g.lineWidth = 1; g.beginPath(); g.moveTo(0.2, -8); g.quadraticCurveTo(-2, -24, 1, -36); g.stroke();   // hamon line
    g.fillStyle = '#d4a017'; g.strokeStyle = '#111'; g.lineWidth = 2; g.beginPath(); g.ellipse(0, -5, 8, 3, 0, 0, Math.PI * 2); g.fill(); g.stroke();  // tsuba
    g.fillStyle = '#111'; g.fillRect(-2.8, -3, 5.6, 17);                                                                                         // tsuka
    g.fillStyle = '#d71920';
    for (let i = 0; i < 4; i++) { const y = i * 4; g.beginPath(); g.moveTo(0, -1 + y); g.lineTo(2.6, 1 + y); g.lineTo(0, 3 + y); g.lineTo(-2.6, 1 + y); g.closePath(); g.fill(); }
    g.restore();
  };
  /** Shop preview: a data URL of a pose in a given headband colour (null = original). */
  Art.preview = function (pose, hex) {
    const im = Art.images[pose]; if (!im || !im.naturalWidth) return 'assets/' + pose + '.png';
    if (!hex) return im.src;
    const c = recolor(im, hex); try { return c ? c.toDataURL() : im.src; } catch (e) { return im.src; }
  };

  /* ---------- Panda ---------- */
  // Scale so the idle pose is ~76 px tall in game units.
  Art.drawPanda = function (g, pose, cx, feetY, facing, opt) {
    opt = opt || {};
    let im = Art.images[pose] && Art.images[pose].naturalWidth ? Art.images[pose] : Art.images.idle;
    if (Art.skin && opt.skin !== false) im = Art.skinImgs[pose] || Art.skinImgs.idle || im;
    if (!im || !(im.naturalWidth || im.width)) { g.fillStyle = BLACK; g.fillRect(cx - 15, feetY - 60, 30, 60); return; }
    const s = 76 / 152 * (opt.scale || 1);
    const w = (im.naturalWidth || im.width) * s * (opt.sx || 1), h = (im.naturalHeight || im.height) * s * (opt.sy || 1);
    g.save();
    g.translate(cx, feetY);
    if (opt.rot) g.rotate(opt.rot);
    g.scale(facing < 0 ? -1 : 1, 1);
    g.globalAlpha = opt.alpha == null ? 1 : opt.alpha;
    g.drawImage(im, -w / 2, -h + (opt.dy || 0), w, h);
    g.restore();
  };

  /* ---------- Demons: satan-like (upright body, big curved horns, pointed ears, sickle spikes on the
     back ridge / shoulders / elbows / tail, arrow-tipped tail, fangs). NOT a round "hedgehog" ball. ---------- */
  const DEMON = {
    imp:     { ridge: 3, horn: 1.0, shoulder: 0, elbow: 0, wings: 0, arms: 1 },
    spiky:   { ridge: 7, horn: 1.15, shoulder: 1, elbow: 1, wings: 0, arms: 1, tailSpikes: 1, knee: 1 },
    charger: { ridge: 5, horn: 1.3, shoulder: 1, elbow: 0, wings: 0, arms: 0, bull: 1, knee: 1 },
    diver:   { ridge: 4, horn: 1.0, shoulder: 0, elbow: 1, wings: 1, arms: 1 },
    spitter: { ridge: 5, horn: 1.1, shoulder: 1, elbow: 0, wings: 0, arms: 1, fire: 1 },
    brute:   { ridge: 8, horn: 1.1, shoulder: 2, elbow: 1, wings: 0, arms: 1, tailSpikes: 1, knee: 1 },
    bat:     { ridge: 2, horn: 0.85, shoulder: 0, elbow: 0, wings: 2, arms: 0 },
    hopper:  { ridge: 4, horn: 1.25, shoulder: 0, elbow: 1, wings: 0, arms: 1, knee: 1, tailSpikes: 1 },
    boss:    { ridge: 9, horn: 1.35, shoulder: 2, elbow: 1, wings: 1, arms: 1, tailSpikes: 1, knee: 1, crown: 1 },
  };
  function qpt(p0, p1, p2, t) { const u = 1 - t; return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]; }
  /** Tapered curved horn along a quadratic centreline; the tip third is red. */
  function taperHorn(g, p0, p1, p2, w0, tipColor) {
    const N = 12, L = [], R = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, a = qpt(p0, p1, p2, t), b = qpt(p0, p1, p2, Math.min(1, t + 0.01)), c = qpt(p0, p1, p2, Math.max(0, t - 0.01));
      let dx = b[0] - c[0], dy = b[1] - c[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
      const w = w0 * (1 - t) * 0.5 + 0.15;
      L.push([a[0] - dy * w, a[1] + dx * w]); R.push([a[0] + dy * w, a[1] - dx * w]);
    }
    const seg = (i0, i1, col) => { g.beginPath(); g.moveTo(L[i0][0], L[i0][1]); for (let i = i0 + 1; i <= i1; i++) g.lineTo(L[i][0], L[i][1]); for (let i = i1; i >= i0; i--) g.lineTo(R[i][0], R[i][1]); g.closePath(); g.fillStyle = col; g.fill(); };
    seg(0, 8, BLACK); seg(7, N, tipColor || RED);
  }
  /** Sickle spike: base (x1,y1)-(x2,y2), tip at (tx,ty), curved. */
  function sickle(g, x1, y1, x2, y2, tx, ty, bend) {
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    g.moveTo(x1, y1);
    g.quadraticCurveTo(mx + (tx - mx) * 0.5 + bend, my + (ty - my) * 0.5 - Math.abs(bend), tx, ty);
    g.quadraticCurveTo(mx + (tx - mx) * 0.3 + bend * 0.3, my + (ty - my) * 0.6, x2, y2);
  }
  Art.drawDemon = function (g, e, t, dark) {
    const type = e.type, D = DEMON[type] || DEMON.spiky;
    const X = e.x + e.w / 2, Y = e.y + e.h, dir = e.dir || 1;
    const walk = e.onGround ? Math.sin((e.anim || 0) * 0.35) : (e.fly ? 0 : 0.6);
    g.save();
    if (e.flash > 0 && Math.floor(e.flash / 3) % 2) g.globalAlpha = 0.45;
    let shake = (e.state === 'windup' && (type === 'charger' || type === 'boss')) ? Math.sin(t * 2.2) * 1.5 : 0;
    g.translate(X + shake, Y);
    g.scale(dir * e.w / 40, e.h / 44);            // reference demon: 40 wide, 44 tall, facing +x, feet at 0
    const lean = e.state === 'charge' || e.state === 'dive' || e.state === 'swoop' ? 0.18 : 0;
    g.rotate(lean);
    const bob = -Math.abs(walk) * 1.5;
    g.translate(0, bob);
    const ol = dark ? RED : null;

    // --- wings (behind) ---
    if (D.wings) {
      const flap = Math.sin(t * (e.state === 'dive' || e.fly ? 0.7 : 0.22)) * (D.wings > 1 ? 0.75 : 0.45);
      for (const side of [-1, 1]) {
        g.save(); g.translate(-4, -32); g.rotate(side > 0 ? -0.5 - flap : -2.6 + flap); g.scale(D.wings > 1 ? 1.7 : 1, side * (D.wings > 1 ? 1.5 : 1));
        g.beginPath(); g.moveTo(0, 0); g.lineTo(10, -14); g.lineTo(30, -10); g.lineTo(26, -2); g.lineTo(20, -6); g.lineTo(17, 2); g.lineTo(11, -2); g.lineTo(6, 5); g.closePath();
        g.fillStyle = BLACK; g.fill(); if (ol) { g.strokeStyle = ol; g.lineWidth = 0.8; g.stroke(); }
        g.fillStyle = RED; g.beginPath(); g.moveTo(30, -10); g.lineTo(34, -12); g.lineTo(29, -7); g.fill();
        g.restore();
      }
    }
    // --- tail with arrow (spade) tip ---
    const sway = Math.sin(t * 0.12 + (e.seed || 0)) * 4;
    g.strokeStyle = BLACK; g.lineWidth = 3.2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-12, -12); g.bezierCurveTo(-26, -8, -30, -20 + sway, -27, -32 + sway); g.stroke();
    if (D.tailSpikes) { g.fillStyle = BLACK; g.beginPath(); sickle(g, -22, -12, -25, -14, -27, -6, -1); sickle(g, -28, -20 + sway * 0.6, -29, -23 + sway * 0.6, -35, -20 + sway, 0); g.fill(); }
    g.fillStyle = RED; g.beginPath(); g.moveTo(-27, -40 + sway); g.lineTo(-22, -30 + sway); g.lineTo(-27, -32 + sway); g.lineTo(-32, -30 + sway); g.closePath(); g.fill();
    // --- legs (digitigrade) with claws ---
    for (const side of [-1, 1]) {
      const lx = side * 7 + walk * side * 2.5;
      g.fillStyle = BLACK; g.beginPath(); g.moveTo(lx - 5, -14); g.lineTo(lx + 4, -14); g.lineTo(lx + 3, -6); g.lineTo(lx + 5, 0); g.lineTo(lx - 5, 0); g.lineTo(lx - 3, -7); g.closePath(); g.fill();
      g.fillStyle = WHITE; g.beginPath(); g.moveTo(lx + 4, 0); g.lineTo(lx + 9, 0.5); g.lineTo(lx + 4, -3); g.fill();
      if (D.knee) { g.fillStyle = BLACK; g.beginPath(); sickle(g, lx + 2, -11, lx + 4, -8, lx + 9, -12, 0); g.fill(); }
    }
    // --- back ridge: big sickle spikes running down the BACK (not around the head); red tips alternate ---
    const n = D.ridge, ridge = [];
    for (let i = 0; i < n; i++) {
      const k = i / Math.max(1, n - 1);
      const bx = -5 - k * 11, by = -41 + k * 27;
      const len = (i % 2 ? 10 : 16) * (1 - k * 0.3) * (type === 'imp' ? 0.75 : 1);
      ridge.push([bx + 3, by - 4, bx - 1, by + 4, bx - len, by - len * 0.5]);
    }
    g.fillStyle = BLACK; g.beginPath(); for (const r of ridge) sickle(g, r[0], r[1], r[2], r[3], r[4], r[5], -2); g.fill();
    if (ol) { g.strokeStyle = ol; g.lineWidth = 0.7; g.stroke(); }
    g.fillStyle = RED; g.beginPath();
    ridge.forEach((r, i) => { if (i % 2 === 0) { const tx = r[4], ty = r[5], bx = (r[0] + r[2]) / 2, by = (r[1] + r[3]) / 2; sickle(g, bx + (tx - bx) * 0.62 + 1, by + (ty - by) * 0.62 - 1.2, bx + (tx - bx) * 0.62 - 0.6, by + (ty - by) * 0.62 + 1.4, tx, ty, -0.8); } });
    g.fill();
    // --- torso + head: upright, slightly pear-shaped ---
    g.beginPath();
    g.moveTo(-13, -12);
    g.bezierCurveTo(-17, -22, -15, -34, -9, -40);
    g.bezierCurveTo(-3, -45, 9, -45, 13, -38);
    g.bezierCurveTo(18, -30, 17, -18, 13, -12);
    g.bezierCurveTo(6, -8, -6, -8, -13, -12);
    g.closePath(); g.fillStyle = BLACK; g.fill();
    if (ol) { g.strokeStyle = ol; g.lineWidth = 1; g.stroke(); }
    // pointed ears
    g.beginPath(); g.moveTo(-10, -36); g.lineTo(-19, -41); g.lineTo(-11, -31); g.closePath();
    g.moveTo(13, -36); g.lineTo(20, -42); g.lineTo(15, -31); g.closePath(); g.fill();
    // shoulder spikes (pauldrons)
    if (D.shoulder) {
      g.beginPath();
      sickle(g, 9, -28, 13, -25, 22 + D.shoulder * 2, -34 - D.shoulder * 2, 1);
      sickle(g, -10, -28, -14, -24, -22 - D.shoulder * 2, -32 - D.shoulder * 2, -1);
      if (D.shoulder > 1) sickle(g, 11, -24, 15, -21, 24, -26, 1);
      g.fill();
    }
    // --- horns: big, curved, red-tipped ---
    const hs = D.horn;
    if (D.bull) {
      taperHorn(g, [6, -41], [16 * hs, -48 * hs], [24 * hs, -38 * hs], 6);
      taperHorn(g, [-4, -42], [4 * hs, -52 * hs], [14 * hs, -48 * hs], 5);
    } else {
      taperHorn(g, [8, -40], [17 * hs, -46], [13 * hs, -58 * hs], 6);
      taperHorn(g, [-5, -41], [-14 * hs, -48], [-11 * hs, -60 * hs], 6);
    }
    if (D.crown) { for (let k = -1; k <= 1; k++) taperHorn(g, [k * 5 + 2, -43], [k * 7 + 2, -52], [k * 9 + 2, -60 - (k === 0 ? 6 : 0)], 3.5); }
    // --- face (front side) ---
    const glow = e.state === 'windup' || e.state === 'charge' || e.state === 'dive' || e.aggroOn;
    // angry red brows
    g.strokeStyle = RED; g.lineWidth = 1.8; g.lineCap = 'round';
    g.beginPath(); g.moveTo(1, -37); g.lineTo(7, -33.5); g.moveTo(15, -37.5); g.lineTo(10, -33.5); g.stroke();
    // slanted white eyes, red pupils
    g.fillStyle = WHITE;
    g.beginPath(); g.moveTo(1, -34); g.lineTo(8, -31); g.lineTo(7, -28.5); g.lineTo(2, -29.5); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(15.5, -34); g.lineTo(10, -31); g.lineTo(11, -28.5); g.lineTo(15, -29.5); g.closePath(); g.fill();
    g.fillStyle = glow ? '#ff2a2a' : RED;
    g.beginPath(); g.arc(6, -30.3, 1.3, 0, Math.PI * 2); g.arc(12.2, -30.3, 1.3, 0, Math.PI * 2); g.fill();
    // wide grin with fangs
    const open = (D.fire && e.state === 'windup') || e.state === 'charge' || type === 'boss';
    g.fillStyle = open ? RED : '#3a0000';
    g.beginPath(); g.moveTo(2, -24); g.quadraticCurveTo(9, open ? -17 : -21, 16, -25); g.quadraticCurveTo(9, -23, 2, -24); g.fill();
    g.fillStyle = WHITE; g.beginPath();
    for (let i = 0; i < 4; i++) { const fx = 3.5 + i * 3.4; g.moveTo(fx - 1.2, -24.2 + i * -0.15); g.lineTo(fx, -21.2); g.lineTo(fx + 1.2, -24.4 + i * -0.15); }
    g.fill();
    // goatee spike
    g.fillStyle = BLACK; g.beginPath(); g.moveTo(8, -20); g.lineTo(13, -21); g.lineTo(12, -14); g.closePath(); g.fill();
    if (D.fire && e.state === 'windup') {
      g.fillStyle = 'rgba(255,120,0,' + (0.5 + 0.3 * Math.sin(t * 0.9)) + ')';
      g.beginPath(); g.arc(19, -22, 3.5 + Math.sin(t) * 0.8, 0, Math.PI * 2); g.fill();
    }
    // --- front arm with claws (raised, menacing) ---
    if (D.arms) {
      const raise = Math.sin(t * 0.15 + (e.seed || 0)) * 2;
      g.strokeStyle = BLACK; g.lineWidth = 4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(9, -24); g.lineTo(17, -22 + raise); g.lineTo(21, -28 + raise); g.stroke();
      g.fillStyle = WHITE; g.beginPath();
      for (let k = 0; k < 3; k++) { const a = -1.2 + k * 0.45; g.moveTo(21, -28 + raise); g.lineTo(21 + Math.cos(a) * 5, -28 + raise + Math.sin(a) * 5); g.lineTo(21.8, -27 + raise); }
      g.fill();
      if (D.elbow) { g.fillStyle = BLACK; g.beginPath(); sickle(g, 15, -23 + raise, 17, -21 + raise, 18, -14 + raise, 1); g.fill(); }
    }
    // --- boss trident ---
    if (type === 'boss') {
      g.strokeStyle = BLACK; g.lineWidth = 2.6; g.beginPath(); g.moveTo(22, 2); g.lineTo(22, -60); g.stroke();
      g.fillStyle = RED; g.beginPath();
      g.moveTo(20, -60); g.lineTo(22, -72); g.lineTo(24, -60);
      g.moveTo(15, -58); g.lineTo(16, -68); g.lineTo(18, -59);
      g.moveTo(26, -59); g.lineTo(28, -68); g.lineTo(29, -58); g.fill();
      g.fillRect(15, -60, 14, 2.5);
    }
    g.restore();
    // HP bar (boss) and warnings — drawn unscaled
    const top = Y - e.h - e.h * 0.35;
    if (type === 'boss') {
      const hpw = 120;
      g.fillStyle = BLACK; g.fillRect(X - hpw / 2 - 2, top - 24, hpw + 4, 12);
      g.fillStyle = RED; g.fillRect(X - hpw / 2, top - 22, hpw * Math.max(0, e.hp) / e.maxHp, 8);
    }
    if (e.state === 'windup' || e.alertT > 0) {
      g.fillStyle = RED; g.font = 'bold 22px Arial Black, Arial'; g.textAlign = 'center';
      g.fillText('!', X, top);
      g.strokeStyle = RED; g.lineWidth = 3; g.beginPath();
      g.moveTo(X + 10, top - 12); g.lineTo(X + 19, top - 20); g.moveTo(X + 13, top - 4); g.lineTo(X + 24, top - 8); g.stroke();
    }
  };

  /* ---------- Items (spin around their vertical axis + bob) ---------- */
  Art.drawItem = function (g, it, t, dark) {
    const spin = Math.cos(t * 0.09 + it.phase);
    const sx = Math.max(0.12, Math.abs(spin));
    const bob = Math.sin(t * 0.07 + it.phase) * 4;
    const x = it.x, y = it.y + bob;
    // glow halo
    if (it.type !== 'coin') {
      g.fillStyle = it.lucky ? 'rgba(255,215,0,0.35)' : 'rgba(215,25,32,0.14)';
      g.beginPath(); g.arc(x, y, 22 + Math.sin(t * 0.15) * 3, 0, Math.PI * 2); g.fill();
    }
    if (it.lucky) {
      g.save(); g.translate(x, y); g.rotate(t * 0.03);
      g.strokeStyle = 'rgba(255,190,0,0.8)'; g.lineWidth = 2;
      for (let i = 0; i < 8; i++) { g.rotate(Math.PI / 4); g.beginPath(); g.moveTo(26, 0); g.lineTo(34, 0); g.stroke(); }
      g.restore();
    }
    g.save(); g.translate(x, y); g.scale(sx, 1);
    const back = spin < 0;
    switch (it.type) {
      case 'heart':
        g.fillStyle = back ? '#a01015' : RED; g.beginPath();
        g.moveTo(0, 12); g.bezierCurveTo(-26, -6, -12, -22, 0, -9); g.bezierCurveTo(12, -22, 26, -6, 0, 12); g.fill();
        g.strokeStyle = BLACK; g.lineWidth = 2.5; g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.ellipse(-8, -8, 4, 3, -0.5, 0, Math.PI * 2); g.fill();
        break;
      case 'ammo':
        Art.shuriken(g, 0, 0, 14, t * 0.2, back ? '#333' : BLACK);
        g.fillStyle = RED; g.font = 'bold 12px Arial'; g.textAlign = 'center'; g.fillText('+', 15, -10);
        break;
      case 'coin':
        g.fillStyle = back ? '#c99a00' : '#ffcc00'; g.beginPath(); g.arc(0, 0, 11, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#7a5a00'; g.lineWidth = 2; g.stroke();
        g.fillStyle = '#7a5a00'; g.beginPath(); g.arc(-4, -2, 2, 0, Math.PI * 2); g.arc(4, -2, 2, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(0, 3, 2.5, 0, Math.PI); g.fill();
        break;
      case 'armor': // ninja chest-plate
        g.fillStyle = back ? '#7a0d10' : RED; g.strokeStyle = BLACK; g.lineWidth = 3;
        g.beginPath(); g.moveTo(-14, -14); g.lineTo(14, -14); g.lineTo(17, 2); g.lineTo(0, 16); g.lineTo(-17, 2); g.closePath(); g.fill(); g.stroke();
        g.strokeStyle = WHITE; g.lineWidth = 2; g.beginPath(); g.moveTo(-10, -6); g.lineTo(10, -6); g.moveTo(-9, 1); g.lineTo(9, 1); g.stroke();
        break;
      case 'shield':
        g.fillStyle = back ? '#ddd' : WHITE; g.strokeStyle = BLACK; g.lineWidth = 3;
        g.beginPath(); g.arc(0, 0, 16, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = RED; g.beginPath(); g.arc(0, 0, 9, 0, Math.PI * 2); g.fill();
        g.fillStyle = WHITE; g.beginPath(); g.arc(0, 0, 3.5, 0, Math.PI * 2); g.fill();
        break;
      case 'sword':     // Samurai katana: curved steel blade, gold tsuba, black handle with red diamond wrap
        g.rotate(-0.75);
        Art.katana(g, 1);
        break;
      case 'mystery':   // Xmas gift box
        g.fillStyle = back ? '#9e1016' : RED; g.strokeStyle = BLACK; g.lineWidth = 2.5;
        g.fillRect(-15, -12, 30, 27); g.strokeRect(-15, -12, 30, 27);
        g.fillStyle = '#1f8a3a'; g.fillRect(-4, -12, 8, 27); g.fillRect(-15, -2, 30, 7);
        g.fillStyle = '#ffd34d'; g.beginPath(); g.ellipse(-7, -16, 7, 4, -0.5, 0, Math.PI * 2); g.ellipse(7, -16, 7, 4, 0.5, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = WHITE; g.font = 'bold 15px Arial Black, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 0, 3);
        break;
      case 'leaf': case 'stem': case 'shoot': if (Art.extraItem) Art.extraItem(g, it.type); break;   // v64 bamboo foods (wild.js)
    }
    g.restore();
    if (it.lucky) { g.fillStyle = '#c99a00'; g.font = 'bold 12px Arial'; g.textAlign = 'center'; g.fillText('LUCKY!', x, y - 30); }
  };

  /** Spring pad (red/white Xmas colours). squash > 0 right after a bounce. */
  Art.drawSpring = function (g, x, y, w, h, squash) {
    const k = squash > 0 ? 0.45 + 0.55 * (1 - squash / 12) : 1, hh = h * k, top = y + h - hh;
    g.fillStyle = '#333'; g.fillRect(x + 4, y + h - 3, w - 8, 3);
    g.strokeStyle = '#111'; g.lineWidth = 2;
    for (let i = 0; i < 3; i++) { const yy = top + 4 + (hh - 6) * i / 3; g.fillStyle = i % 2 ? '#fff' : RED; g.fillRect(x + 8, yy, w - 16, Math.max(2, (hh - 6) / 3)); }
    g.fillStyle = RED; g.fillRect(x, top - 4, w, 6); g.strokeRect(x, top - 4, w, 6);
  };

  Art.shuriken = function (g, x, y, r, rot, color) {
    g.save(); g.translate(x, y); g.rotate(rot);
    g.fillStyle = color || BLACK; g.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      g.moveTo(Math.cos(a + 0.5) * r * 0.32, Math.sin(a + 0.5) * r * 0.32);
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      g.lineTo(Math.cos(a - 0.5) * r * 0.32, Math.sin(a - 0.5) * r * 0.32);
    }
    g.fill();
    g.fillStyle = WHITE; g.beginPath(); g.arc(0, 0, r * 0.18, 0, Math.PI * 2); g.fill();
    g.restore();
  };

  /* ---------- Backgrounds ---------- */
  const THEMES = {
    day: { sky0: '#ffffff', sky1: '#f1f1f1', sun: RED, far: '#e4e4e4', near: '#d2d2d2', solid: '#111', top: '#111', bamboo: '#d9d9d9', dark: false },
    dusk: { sky0: '#fff1e4', sky1: '#ffd6bc', sun: '#e2472b', far: '#ecc2b0', near: '#d9a690', solid: '#111', top: '#111', bamboo: '#e2b8a4', dark: false },
    hell: { sky0: '#1c0707', sky1: '#4a0f0f', sun: '#ff3b2f', far: '#2b0a0a', near: '#220707', solid: '#0b0b0b', top: RED, bamboo: '#2a0b0b', dark: true },
    bonus: { sky0: '#fffbe6', sky1: '#e6fff0', sun: '#ffc400', far: '#d6efdc', near: '#bfe3c8', solid: '#111', top: '#111', bamboo: '#bfe3c8', dark: false },
    // Xmas worlds
    snow: { sky0: '#eef6ff', sky1: '#cfe3f7', sun: RED, far: '#c3d6ea', near: '#aec6df', solid: '#1a2433', top: '#ffffff', bamboo: '#8fa9c4', trees: 'pine', snow: true, dark: false },
    candy: { sky0: '#fff3f7', sky1: '#ffdbe6', sun: '#ff4d6d', far: '#ffd0dc', near: '#ffb8c9', solid: '#3a1220', top: '#ffffff', bamboo: RED, trees: 'cane', snow: true, dark: false },
    night: { sky0: '#0d1430', sky1: '#24306a', sun: '#f4f1d0', far: '#1a2245', near: '#141a38', solid: '#05070f', top: '#dfeaff', bamboo: '#26315c', trees: 'pine', snow: true, dark: true, embers: false },
    ice: { sky0: '#e9fcff', sky1: '#b9ebf7', sun: '#3fb6dc', far: '#a8dff0', near: '#8fd0e6', solid: '#0f3448', top: '#c8f6ff', bamboo: '#7cc3dc', trees: 'pine', snow: true, dark: false },
    lava: { sky0: '#260b00', sky1: '#5a1a00', sun: '#ff8a00', far: '#3a1000', near: '#2a0b00', solid: '#0b0b0b', top: '#ff6a00', bamboo: '#3a1200', dark: true },
    xmashell: { sky0: '#12060a', sky1: '#3d0b16', sun: '#ff2b2b', far: '#2a0c14', near: '#1d070d', solid: '#0b0b0b', top: '#ffffff', bamboo: '#3a0d18', trees: 'pine', snow: true, dark: true },
  };
  Art.theme = (k) => THEMES[k] || THEMES.day;

  Art.drawBackground = function (g, theme, camX, W, H, t) {
    const th = Art.theme(theme);
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, th.sky0); grd.addColorStop(1, th.sky1);
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    // sun / moon
    g.fillStyle = th.sun; g.globalAlpha = th.dark ? 0.85 : 0.9;
    g.beginPath(); g.arc(W * 0.72 - camX * 0.02, 120, 54, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    // far mountains (parallax 0.15)
    g.fillStyle = th.far;
    mountains(g, camX * 0.15, W, 330, 120, 260, 11);
    // near hills (parallax 0.35)
    g.fillStyle = th.near;
    mountains(g, camX * 0.35, W, 400, 70, 180, 23);
    // trees (parallax 0.55): bamboo, snowy pines or candy canes
    g.strokeStyle = th.bamboo; g.lineWidth = 7;
    const off = camX * 0.55, sp = 150;
    for (let i = Math.floor(off / sp) - 1; i < Math.floor((off + W) / sp) + 2; i++) {
      const bx = i * sp - off + ((i * 37) % 50);
      const top = 200 + ((i * 53) % 80);
      if (th.trees === 'pine') {
        g.fillStyle = th.bamboo;
        for (let k = 0; k < 3; k++) { const ty = top + k * 62, hw = 34 + k * 16; g.beginPath(); g.moveTo(bx, ty); g.lineTo(bx - hw, ty + 92); g.lineTo(bx + hw, ty + 92); g.closePath(); g.fill(); }
        g.fillRect(bx - 6, top + 216, 12, 260 - top);
        if (th.snow) { g.fillStyle = 'rgba(255,255,255,0.85)'; for (let k = 0; k < 3; k++) { const ty = top + k * 62; g.beginPath(); g.moveTo(bx, ty); g.lineTo(bx - 12, ty + 20); g.lineTo(bx + 12, ty + 20); g.closePath(); g.fill(); } }
      } else if (th.trees === 'cane') {
        g.lineWidth = 10; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(bx, 470); g.lineTo(bx, top + 30); g.arc(bx + 22, top + 30, 22, Math.PI, 0); g.stroke();
        g.strokeStyle = th.bamboo; g.lineWidth = 10; g.setLineDash([10, 12]); g.lineDashOffset = -i * 7; g.stroke(); g.setLineDash([]);
        g.strokeStyle = th.bamboo; g.lineWidth = 7;
      } else {
        g.beginPath(); g.moveTo(bx, 470); g.lineTo(bx + 4, top); g.stroke();
        for (let k = top + 40; k < 460; k += 50) { g.beginPath(); g.moveTo(bx - 4, k); g.lineTo(bx + 8, k); g.stroke(); }
      }
    }
    if (th.snow) { // falling snow
      g.fillStyle = 'rgba(255,255,255,0.9)';
      for (let i = 0; i < 46; i++) {
        const sx = ((i * 89 + t * (0.3 + (i % 4) * 0.15) - camX * 0.2) % (W + 40) + W + 40) % (W + 40) - 20 + Math.sin(t * 0.03 + i) * 8;
        const sy = (t * (0.7 + (i % 5) * 0.18) + i * 53) % H;
        g.beginPath(); g.arc(sx, sy, 1.5 + (i % 3), 0, Math.PI * 2); g.fill();
      }
    }
    if (th.dark && th.embers !== false) { // drifting embers
      g.fillStyle = 'rgba(255,80,40,0.6)';
      for (let i = 0; i < 26; i++) {
        const ex = ((i * 97 + t * (0.4 + (i % 3) * 0.2)) % (W + 40)) - 20;
        const ey = H - ((t * (0.6 + (i % 5) * 0.15) + i * 61) % H);
        g.fillRect(ex, ey, 2, 2);
      }
    }
  };
  function mountains(g, off, W, base, minH, maxH, seed) {
    const sp = 220;
    g.beginPath(); g.moveTo(-10, 540);
    for (let i = Math.floor(off / sp) - 1; i < Math.floor((off + W) / sp) + 3; i++) {
      const h = minH + (((i * seed * 9301 + 49297) % 233280) / 233280) * (maxH - minH);
      const x = i * sp - off;
      g.lineTo(x, base); g.lineTo(x + sp / 2, base - h); g.lineTo(x + sp, base);
    }
    g.lineTo(W + 10, 540); g.closePath(); g.fill();
  }

  Art.drawSolid = function (g, s, theme, camX) {
    const th = Art.theme(theme);
    const x = s.x - camX;
    let y = s.y;
    if (s.crumble && s.state === 'shake') { g.save(); g.translate(Math.sin(s.t * 1.7) * 2, 0); }
    g.fillStyle = th.solid;
    if (s.kind === 'ground') {
      g.fillRect(x, y, s.w, 540 - y + 10);
      g.fillStyle = th.top; g.fillRect(x, y, s.w, 4);
      // grass tufts
      g.fillStyle = th.snow ? 'rgba(255,255,255,0.9)' : th.dark ? '#5a0f0f' : '#333';
      for (let gx = Math.ceil(s.x / 46) * 46; gx < s.x + s.w - 8; gx += 46) { const px = gx - camX; g.fillRect(px, y - 5, 3, 5); g.fillRect(px + 5, y - 3, 3, 3); }
    } else if (s.kind === 'col') {
      g.fillRect(x, y, s.w, s.h);
      g.fillStyle = th.top; g.fillRect(x - 4, y, s.w + 8, 8);
      g.fillStyle = th.dark ? '#300' : '#2a2a2a'; for (let k = y + 20; k < y + s.h - 6; k += 22) g.fillRect(x + 4, k, s.w - 8, 3);
    } else if (s.kind === 'gate') {
      g.fillStyle = '#1b1b1b'; g.fillRect(x, y, s.w, s.h);
      g.fillStyle = RED; for (let k = 6; k < s.w; k += 14) g.fillRect(x + k, y, 5, s.h);
    } else {
      // floating platform: stone with red trim (crumbling ones are cracked)
      g.fillRect(x, y, s.w, s.h);
      g.fillStyle = s.crumble ? '#8a5a2b' : th.top; g.fillRect(x, y, s.w, 4);
      if (s.crumble) {
        g.strokeStyle = '#8a5a2b'; g.lineWidth = 2; g.beginPath();
        for (let k = 18; k < s.w; k += 24) { g.moveTo(x + k, y + 4); g.lineTo(x + k - 6, y + 12); g.lineTo(x + k + 2, y + s.h); }
        g.stroke();
      }
    }
    if (s.crumble && s.state === 'shake') g.restore();
  };

  Art.drawGate = function (g, x, camX, open, dark) {
    const gx = x - camX, gy = 460;
    g.fillStyle = RED;
    g.fillRect(gx - 50, gy - 150, 14, 150); g.fillRect(gx + 36, gy - 150, 14, 150);
    g.fillRect(gx - 72, gy - 168, 144, 16); g.fillRect(gx - 60, gy - 140, 120, 10);
    g.fillStyle = BLACK; g.fillRect(gx - 80, gy - 176, 160, 9);
    g.fillStyle = dark ? '#fff' : BLACK; g.font = 'bold 16px Arial'; g.textAlign = 'center';
    g.fillText(open ? 'GOAL' : 'LOCKED', gx, gy - 108);
    if (!open) { g.fillStyle = 'rgba(0,0,0,0.75)'; for (let k = -36; k < 36; k += 12) g.fillRect(gx + k, gy - 130, 5, 130); }
  };

  Art.drawCheckpoint = function (g, cp, camX, t) {
    const x = cp.x - camX, y = cp.y;
    g.fillStyle = '#111'; g.fillRect(x - 2, y - 70, 4, 70);
    g.fillStyle = cp.on ? RED : '#888';
    g.beginPath(); g.ellipse(x, y - 76, 11, 14, 0, 0, Math.PI * 2); g.fill();
    if (cp.on) { g.fillStyle = 'rgba(255,200,0,' + (0.4 + 0.3 * Math.sin(t * 0.2)) + ')'; g.beginPath(); g.arc(x, y - 76, 18, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#111'; g.fillRect(x - 8, y - 92, 16, 4); g.fillRect(x - 8, y - 62, 16, 4);
  };

  Art.drawSign = function (g, s, camX, text, dark) {
    const x = s.x - camX, y = 460;
    g.fillStyle = '#6b4a2b'; g.fillRect(x - 3, y - 64, 6, 64);
    const lines = text.split('\n');
    // Long translations (DE/FR/ES): shrink the font so the board stays readable
    let fs = 14; g.font = 'bold 14px Arial';
    const widest = () => Math.max(...lines.map(l => g.measureText(l).width));
    while (fs > 11 && widest() > 300) { fs--; g.font = 'bold ' + fs + 'px Arial'; }
    g.textAlign = 'center';
    const lh = fs + 6, w = widest() + 22, h = lh * lines.length + 12;
    // Keep the board on screen near the left edge (the post stays where it is)
    const bx = Math.max(x - w / 2, Math.min(6, x - 20)), mid = bx + w / 2;
    g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 3;
    g.fillRect(bx, y - 64 - h, w, h); g.strokeRect(bx, y - 64 - h, w, h);
    g.fillStyle = RED; g.fillRect(bx, y - 64 - h, w, 4);
    g.fillStyle = '#111';
    lines.forEach((l, i) => g.fillText(l, mid, y - 64 - h + 10 + lh * (i + 1) - 4));
  };

  window.PYArt = Art;
})();
