/* Panda Go — RECON map (v65, iOS 1.0.7), after Commandos (Pyro Studios): before levels 5, 7, 8 and 10 - the first
   time, and again after losing there - the whole level is shown as a small map with a suggested route and how to fight:
     🦘 jump the pit · 🧎 crouch under spit · 🌿 hide in the bamboo · ⚔️ / 🛡️ pick it up · 👊 stun from behind · 🏁 goal
   Pictures only, no words, so it reads the same in every language. Tap or ▶ to start (closes by itself after 9 s). */
(function () {
  'use strict';
  const G = PYGame, LV = PYLevels, Au = PYAudio;
  const LEVELS = [5, 7, 8, 10], KEY = 'pandago_recon';
  const R = window.PYRecon = {};
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const save = (d) => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { } };
  R.has = (n) => LEVELS.indexOf(n) >= 0 && !G.endless && (() => { const d = load(); return !d[n] || d[n] === 'lost'; })();
  R.lost = (n) => { if (LEVELS.indexOf(n) < 0) return; const d = load(); d[n] = 'lost'; save(d); };
  const css = document.createElement('style');
  css.textContent = '.recon{position:fixed;inset:0;z-index:92;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.74);padding:10px}' +
    '.recon>div{position:relative;width:min(96vw,1000px,calc((100dvh - 40px)*3.1));background:#fff;border:4px solid #111;border-radius:16px;overflow:hidden;animation:rcIn .35s ease-out}' +
    '.recon canvas{display:block;width:100%;height:auto}.recon button{position:absolute;top:8px;right:8px;min-width:54px;min-height:44px;border:3px solid #111;border-radius:22px;background:#d71920;color:#fff;font:900 20px system-ui,Arial;cursor:pointer}' +
    '@keyframes rcIn{from{transform:scale(.9);opacity:0}to{transform:scale(1);opacity:1}}';
  document.head.appendChild(css);

  R.show = function (n) {
    const w = G.world; if (!w) return Promise.resolve();
    const d = load(); d[n] = 1; save(d);
    return new Promise(res => {
      const el = document.createElement('div'); el.className = 'recon'; el.setAttribute('role', 'dialog');
      el.innerHTML = '<div><canvas width="1200" height="380"></canvas><button aria-label="Go">▶</button></div>';
      document.body.appendChild(el);
      const g = el.querySelector('canvas').getContext('2d'); let t = 0, raf = 0;
      const tick = () => { t++; draw(g, w, n, t); raf = requestAnimationFrame(tick); }; tick();
      const t0 = Date.now(), done = () => { cancelAnimationFrame(raf); clearTimeout(tm); el.remove(); Au.play('ui'); res(); };
      const tm = setTimeout(done, 9000);
      el.addEventListener('click', (ev) => { if (ev.target.tagName === 'BUTTON' || Date.now() - t0 > 900) done(); });
    });
  };

  function draw(g, w, n, t) {
    const W = 1200, H = 380, top = 58, mh = 290, x0 = 20, len = w.goal + 160, sx = (W - 40) / len, sy = mh / 540;
    const X = (x) => x0 + x * sx, Y = (y) => top + y * sy;
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#f4efe4'; g.fillRect(0, 0, W, H);
    // grid like a field map
    g.strokeStyle = 'rgba(0,0,0,0.05)'; g.lineWidth = 1;
    for (let gx = 0; gx < W; gx += 40) { g.beginPath(); g.moveTo(gx, top); g.lineTo(gx, H); g.stroke(); }
    g.fillStyle = '#111'; g.font = '900 30px Arial Black, Arial'; g.textAlign = 'left'; g.fillText('🗺️ RECON · ' + n, 18, 40);
    // terrain
    for (const s of w.solids) {
      if (s.active === false && !s.crumble) continue;
      g.fillStyle = s.kind === 'ground' ? '#3a3a3a' : s.kind === 'col' ? '#555' : '#777';
      g.fillRect(X(s.x), Y(s.y), Math.max(2, s.w * sx), Math.max(3, Math.min(s.h, 120) * sy));
    }
    // route: along the ground, arcs over pits and columns
    const surf = (x) => { let best = null; for (const s of w.solids) if (s.active !== false && (s.kind === 'ground' || s.kind === 'col') && x >= s.x && x <= s.x + s.w) best = best == null ? s.y : Math.min(best, s.y); return best; };
    const pts = []; for (let x = 120; x <= w.goal; x += 14) pts.push([x, surf(x)]);
    g.save(); g.setLineDash([10, 8]); g.lineDashOffset = -t * 0.8; g.strokeStyle = '#d71920'; g.lineWidth = 4; g.beginPath();
    let air = null, marks = [];
    pts.forEach(([x, y], i) => {
      if (y == null) { if (!air) air = { a: pts[i - 1] || [x, 450] }; return; }
      if (air) { const a = air.a, mx = (a[0] + x) / 2, my = Math.min(a[1], y) - 120; g.quadraticCurveTo(X(mx), Y(my), X(x), Y(y - 16)); marks.push(['🦘', mx, my + 20]); air = null; return; }
      const prev = pts[i - 1]; if (prev && prev[1] != null && prev[1] - y > 40) { g.quadraticCurveTo(X(x - 30), Y(y - 90), X(x), Y(y - 16)); marks.push(['🦘', x - 20, y - 80]); return; }
      if (i === 0) g.moveTo(X(x), Y(y - 16)); else g.lineTo(X(x), Y(y - 16));
    });
    g.stroke(); g.restore();
    // bushes, items, enemies
    const icon = (ch, x, y, size, bob) => { g.font = (size || 24) + 'px system-ui, Apple Color Emoji, Segoe UI Emoji'; g.textAlign = 'center'; g.fillText(ch, X(x), Y(y) + (bob ? Math.sin(t * 0.12 + x) * 3 : 0)); };
    for (const b of G.bushes || []) icon('🌿', b.x, LV.GROUND - 8, 22);
    const IT = { sword: '⚔️', armor: '🛡️', shield: '🛡️', stem: '🎋', shoot: '🌱', mystery: '🎁', ammo: '✴️' };
    for (const it of G.items) if (!it.got && IT[it.type]) icon(IT[it.type], it.x, it.y, 22, true);
    const ET = { spitter: '🧎', boss: '👹', wolf: '🐺', marten: '🦡', brute: '👊', charger: '⚠️' };
    let lastTip = -1e9;
    for (const e of G.enemies) {
      if (!e.alive) continue;
      g.fillStyle = e.type === 'boss' ? '#000' : '#d71920'; g.beginPath(); g.arc(X(e.x + e.w / 2), Y(e.y + e.h / 2), e.type === 'boss' ? 9 : 5, 0, Math.PI * 2); g.fill();
      const tip = ET[e.type]; if (tip && e.x - lastTip > 260) { lastTip = e.x; icon(tip, e.x + e.w / 2, e.y - 24, 22); }
    }
    for (const m of marks) icon(m[0], m[1], m[2], 20);
    // start and goal
    const p = G.p; icon('🐼', p.x + p.w / 2, p.y + p.h - 4, 30, true); icon('🏁', w.goal, 430, 34);
    // legend (pictures)
    g.fillStyle = '#111'; g.font = '22px system-ui, Apple Color Emoji, Segoe UI Emoji'; g.textAlign = 'right';
    g.fillText('🦘  🧎  🌿  ⚔️  👊  🏁', W - 90, 40);
  }
})();
