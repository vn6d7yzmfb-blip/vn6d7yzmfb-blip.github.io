/* Panda Go — Siu's moods on the home screen (v65, iOS 1.0.7).
   The hero picture changes with what is going on, with an emoji bubble (no words, so it works in every language):
     • back after a day or more → happy 💕 (Siu missed you)      • a streak of 3+ days → cheer 🔥n
     • late at night (22:00–05:00) → sleepy 😴 (a gentle nudge to rest, never a nag)
     • the last level was lost → sad for a moment, then ready 💪  • left alone ~10 s → idle 🎋
     • poke Siu → giggle 😆 · keep poking → yell SIU! · poke fast five times → dizzy 💫 */
(function () {
  'use strict';
  const KEY = 'pandago_mood', IMG = { hero: 'hero_panda', happy: 'happy', cheer: 'cheer', sad: 'sad', ready: 'ready', idle: 'idle', yell: 'yell', stunned: 'stunned' };
  const M = window.PYMood = {};
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const save = (d) => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { } };
  let el, bub, timer = 0, idle = 0, pokes = [], back = 0;
  function setup() {
    el = document.getElementById('homeHero'); if (!el || bub) return !!el;
    bub = document.createElement('span'); bub.className = 'moodBubble hidden'; bub.setAttribute('aria-hidden', 'true');
    el.parentNode.insertBefore(bub, el.nextSibling);
    const st = document.createElement('style');
    st.textContent = '.homeCenter{position:relative}.moodBubble{position:absolute;left:calc(50% + min(24%,95px) - 8px);top:var(--mbTop,96px);transform:translateY(-100%);' +
      'background:#fff;border:3px solid #111;border-radius:16px;padding:2px 10px;font:800 20px/1.3 system-ui,Arial;color:#111;box-shadow:0 3px 0 rgba(0,0,0,.2);' +
      'pointer-events:none;animation:mbIn .3s cubic-bezier(.2,1.6,.4,1);z-index:3;white-space:nowrap}.moodBubble.hidden{display:none}' +
      '@keyframes mbIn{from{transform:translateY(-100%) scale(.2)}to{transform:translateY(-100%) scale(1)}}' +
      '#homeHero{cursor:pointer;-webkit-tap-highlight-color:transparent}#homeHero.wiggle{animation:hWig .45s ease-in-out}' +
      '@keyframes hWig{0%,100%{transform:rotate(0)}25%{transform:rotate(-8deg) scale(1.05)}75%{transform:rotate(8deg) scale(1.05)}}';
    document.head.appendChild(st);
    el.addEventListener('click', poke);
    return true;
  }
  function face(k, say, ms) {
    if (!setup()) return;
    el.src = 'assets/' + (IMG[k] || IMG.hero) + '.png';
    clearTimeout(timer);
    if (say) { bub.textContent = say; bub.classList.remove('hidden'); bub.style.setProperty('--mbTop', Math.max(30, el.offsetTop + 18) + 'px'); }
    else bub.classList.add('hidden');
    if (ms) timer = setTimeout(() => { bub.classList.add('hidden'); if (back) { const b = back; back = 0; face(b[0], b[1], b[2]); } else el.src = 'assets/hero_panda.png'; }, ms);
  }
  function poke(ev) {
    ev.stopPropagation(); idle = 0;
    const now = Date.now(); pokes = pokes.filter(t => now - t < 1600); pokes.push(now);
    el.classList.remove('wiggle'); void el.offsetWidth; el.classList.add('wiggle');
    if (window.PYAudio) PYAudio.init && PYAudio.init();
    if (pokes.length >= 5) { pokes = []; face('stunned', '💫', 1800); PYAudio && PYAudio.play('miss'); return; }
    if (pokes.length >= 3) { face('yell', 'SIU!', 1100); PYAudio && PYAudio.play('combo', 3); return; }
    face('happy', '😆', 1200); PYAudio && PYAudio.play('giggle');
  }
  /** Called each time the home screen shows. streak = days in a row, lost = the last level was lost. */
  M.home = function (streak) {
    if (!setup()) return;
    const d = load(), now = Date.now(), h = new Date().getHours(), away = d.seen ? (now - d.seen) / 864e5 : 0;
    d.seen = now; save(d); idle = 0;
    if (d.lost) { d.lost = false; save(d); back = ['ready', '💪', 2600]; face('sad', '…', 1300); return; }
    if (away >= 1) { face('happy', '💕', 3200); return; }
    if (h >= 22 || h < 5) { face('idle', '😴💤', 3500); return; }
    if (streak >= 3) { face('cheer', '🔥' + streak, 2800); return; }
    face('hero');
  };
  M.result = function (win) { const d = load(); d.lost = !win; save(d); };
  setInterval(() => {   // left alone on the home screen
    if (!el || !el.offsetParent || document.hidden) { idle = 0; return; }
    if (++idle === 10) face('idle', '🎋', 2500);
  }, 1000);
})();
