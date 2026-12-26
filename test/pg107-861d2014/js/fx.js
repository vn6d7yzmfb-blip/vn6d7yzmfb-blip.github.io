/* Panda Go — particles, floating texts, banners, and screen-space confetti (Duolingo-style). */
(function () {
  'use strict';
  const FX = { parts: [], texts: [], banners: [], shake: 0, overlay: null, oc: null, conf: [], ocRaf: null };
  const HAPPY = ['#d71920', '#ffcc00', '#2ecc71', '#1cb0f6', '#ff9600', '#ce82ff', '#ffffff', '#111111'];
  const SAD = ['#777', '#999', '#555', '#bbb', '#333'];

  /* ---------- world-space particles ---------- */
  FX.confettiBurst = function (x, y, n, palette, power) {
    const pal = palette || HAPPY, p = power || 6;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const v = p * (0.5 + Math.random());
      FX.parts.push({ k: 'conf', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.5, w: 4 + Math.random() * 4, h: 6 + Math.random() * 5, c: pal[i % pal.length], life: 70 + Math.random() * 40, g: 0.18 });
    }
  };
  FX.sparkle = function (x, y, n, color) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 1 + Math.random() * 3.5;
      FX.parts.push({ k: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 26 + Math.random() * 16, c: color || '#ffcc00', g: 0 });
    }
  };
  FX.puff = function (x, y, n, color, size) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 0.5 + Math.random() * 2;
      FX.parts.push({ k: 'puff', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.5, life: 30 + Math.random() * 20, r: (size || 8) * (0.6 + Math.random() * 0.8), c: color || 'rgba(20,20,20,0.6)', g: -0.02 });
    }
  };
  FX.embers = function (x, y, n) {
    for (let i = 0; i < n; i++) FX.parts.push({ k: 'spark', x, y, vx: (Math.random() - 0.5) * 5, vy: -Math.random() * 5, life: 30 + Math.random() * 25, c: Math.random() < 0.5 ? '#d71920' : '#ff8a00', g: 0.12 });
  };
  FX.debris = function (x, y, n, color) {
    for (let i = 0; i < n; i++) FX.parts.push({ k: 'conf', x, y, vx: (Math.random() - 0.5) * 6, vy: -Math.random() * 5, rot: 0, vr: (Math.random() - 0.5) * 0.4, w: 5 + Math.random() * 6, h: 5 + Math.random() * 6, c: color || '#111', life: 50, g: 0.35 });
  };
  FX.text = function (x, y, str, color, size) {
    FX.texts.push({ x, y, str, c: color || '#d71920', size: size || 20, life: 60, vy: -1.1 });
  };
  /** Centre-screen pop banner (combo, LUCKY!, AMBUSH!, CHECKPOINT...) */
  FX.banner = function (str, color, sub, frames) {
    FX.banners = FX.banners.filter(b => b.life > 10).slice(-1);
    FX.banners.push({ str, sub: sub || '', c: color || '#d71920', life: frames || 80, max: frames || 80 });
  };
  FX.addShake = function (v) { FX.shake = Math.max(FX.shake, v); };
  FX.clear = function () { FX.parts.length = 0; FX.texts.length = 0; FX.banners.length = 0; FX.shake = 0; };

  FX.update = function () {
    for (const p of FX.parts) {
      p.x += p.vx; p.y += p.vy; p.vy += p.g; p.life--;
      if (p.k === 'conf') { p.rot += p.vr; p.vx *= 0.985; if (p.vy > 2.5) p.vy = 2.5 + (p.vy - 2.5) * 0.5; }
      else p.vx *= 0.95;
    }
    FX.parts = FX.parts.filter(p => p.life > 0);
    for (const t of FX.texts) { t.y += t.vy; t.vy *= 0.97; t.life--; }
    FX.texts = FX.texts.filter(t => t.life > 0);
    for (const b of FX.banners) b.life--;
    FX.banners = FX.banners.filter(b => b.life > 0);
    FX.shake *= 0.85; if (FX.shake < 0.3) FX.shake = 0;
  };

  FX.drawWorld = function (g, camX) {
    for (const p of FX.parts) {
      const a = Math.min(1, p.life / 20);
      g.globalAlpha = a;
      if (p.k === 'conf') {
        g.save(); g.translate(p.x - camX, p.y); g.rotate(p.rot); g.scale(1, Math.abs(Math.cos(p.rot * 1.7)) * 0.8 + 0.2);
        g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore();
      } else if (p.k === 'spark') {
        g.fillStyle = p.c; g.fillRect(p.x - camX - 2, p.y - 2, 4, 4);
      } else {
        g.fillStyle = p.c; g.beginPath(); g.arc(p.x - camX, p.y, p.r * (1.4 - a * 0.4), 0, Math.PI * 2); g.fill();
      }
    }
    g.globalAlpha = 1;
    g.textAlign = 'center';
    for (const t of FX.texts) {
      g.globalAlpha = Math.min(1, t.life / 20);
      g.font = '900 ' + t.size + 'px Arial Black, Arial';
      g.lineWidth = 4; g.strokeStyle = '#fff'; g.strokeText(t.str, t.x - camX, t.y);
      g.fillStyle = t.c; g.fillText(t.str, t.x - camX, t.y);
    }
    g.globalAlpha = 1;
  };

  FX.drawBanners = function (g, W) {
    g.textAlign = 'center';
    for (const b of FX.banners) {
      const age = b.max - b.life;
      g.save(); g.font = '900 44px Arial Black, Arial';
      const fit = Math.min(1, (W - 40) / Math.max(1, g.measureText(b.str).width));   // v62: long titles shrink to the window
      const s = fit * (age < 10 ? 0.4 + age * 0.08 + (age > 6 ? -0.1 : 0) : 1);
      g.translate(W / 2, 170); g.scale(s, s);
      g.globalAlpha = Math.min(1, b.life / 15);
      g.lineJoin = 'round'; g.lineWidth = 10; g.strokeStyle = '#fff'; g.strokeText(b.str, 0, 0);
      g.lineWidth = 4; g.strokeStyle = '#111'; g.strokeText(b.str, 0, 0);
      g.fillStyle = b.c; g.fillText(b.str, 0, 0);
      if (b.sub) { g.font = '800 20px Arial'; g.lineWidth = 6; g.strokeStyle = '#fff'; g.strokeText(b.sub, 0, 34); g.fillStyle = '#111'; g.fillText(b.sub, 0, 34); }
      g.restore();
    }
    g.globalAlpha = 1;
  };

  /* ---------- Screen-space confetti on an overlay canvas (level clear / game over / menus) ---------- */
  FX.initOverlay = function (canvas) { FX.overlay = canvas; FX.oc = canvas.getContext('2d'); FX._resizeOverlay(); window.addEventListener('resize', FX._resizeOverlay); };
  FX._resizeOverlay = function () {
    if (!FX.overlay) return;
    const d = Math.min(2, window.devicePixelRatio || 1);
    FX.overlay.width = Math.round(innerWidth * d); FX.overlay.height = Math.round(innerHeight * d);
    FX.oc.setTransform(d, 0, 0, d, 0, 0);
  };
  /** Duolingo-like confetti cannons from both bottom corners + top rain. */
  FX.celebrate = function (seconds) {
    const W = innerWidth, H = innerHeight, end = performance.now() + (seconds || 3) * 1000;
    const fire = (x, dir) => {
      for (let i = 0; i < 70; i++) {
        const a = -Math.PI / 2 + dir * (0.25 + Math.random() * 0.55), v = 9 + Math.random() * 11;
        FX.conf.push({ x, y: H + 10, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, w: 6 + Math.random() * 6, h: 9 + Math.random() * 8, c: HAPPY[i % HAPPY.length], g: 0.28, drag: 0.985, until: end + 3000 });
      }
    };
    fire(0, 1); fire(W, -1);
    setTimeout(() => { fire(0, 1); fire(W, -1); }, 650);
    const rain = () => {
      if (performance.now() > end) return;
      for (let i = 0; i < 6; i++) FX.conf.push({ x: Math.random() * W, y: -12, vx: (Math.random() - 0.5) * 2, vy: 2 + Math.random() * 2, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, w: 6 + Math.random() * 5, h: 9 + Math.random() * 7, c: HAPPY[Math.floor(Math.random() * HAPPY.length)], g: 0.05, drag: 0.99, sway: Math.random() * 6 });
      setTimeout(rain, 90);
    };
    setTimeout(rain, 300);
    FX._runOverlay();
  };
  /** Game over: slow grey "sad" confetti drizzling down. */
  FX.sadRain = function (seconds) {
    const W = innerWidth, end = performance.now() + (seconds || 3) * 1000;
    const rain = () => {
      if (performance.now() > end) return;
      for (let i = 0; i < 3; i++) FX.conf.push({ x: Math.random() * W, y: -12, vx: (Math.random() - 0.5) * 0.6, vy: 1 + Math.random() * 1.2, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.08, w: 7, h: 10, c: SAD[Math.floor(Math.random() * SAD.length)], g: 0.01, drag: 0.995, sway: Math.random() * 6, drop: Math.random() < 0.35 });
      setTimeout(rain, 110);
    };
    rain(); FX._runOverlay();
  };
  FX._runOverlay = function () {
    if (FX.ocRaf) return;
    const step = () => {
      const g = FX.oc, H = innerHeight;
      g.clearRect(0, 0, innerWidth, H);
      for (const p of FX.conf) {
        p.vy += p.g; p.vx *= p.drag; p.vy *= p.drag; p.x += p.vx + (p.sway ? Math.sin((p.y + p.sway * 40) * 0.03) * 0.8 : 0); p.y += p.vy; p.rot += p.vr;
        g.save(); g.translate(p.x, p.y); g.rotate(p.rot);
        if (p.drop) { g.fillStyle = '#7aa7d8'; g.beginPath(); g.moveTo(0, -7); g.quadraticCurveTo(6, 3, 0, 6); g.quadraticCurveTo(-6, 3, 0, -7); g.fill(); }
        else { g.scale(1, Math.abs(Math.cos(p.rot * 1.3)) * 0.85 + 0.15); g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); }
        g.restore();
      }
      FX.conf = FX.conf.filter(p => p.y < H + 30 && p.x > -40 && p.x < innerWidth + 40);
      if (FX.conf.length > 1500) FX.conf.splice(0, FX.conf.length - 1500);
      if (FX.conf.length) FX.ocRaf = requestAnimationFrame(step);
      else { FX.ocRaf = null; g.clearRect(0, 0, innerWidth, H); }
    };
    FX.ocRaf = requestAnimationFrame(step);
  };
  FX.HAPPY = HAPPY; FX.SAD = SAD;
  window.PYFX = FX;
})();
