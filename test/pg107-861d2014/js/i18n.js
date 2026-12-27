/* Panda Go — English / Vietnamese strings (Spanish, French, German in i18n_eu.js) */
(function () {
  'use strict';
  const S = {
    en: {
      tagline: 'Shout or tap to fight!', tapStart: 'TAP TO START',
      accountTitle: 'WHO IS PLAYING?', guest: 'PLAY AS GUEST', codeHint: 'Account code (optional)', enter: 'ENTER',
      badCode: 'Unknown code — playing as Guest.', guestInfo: 'Guest: unlock levels in order. Panda can be defeated.',
      devInfo: 'TESTER: all levels open · Panda is immortal · tap 👻 to turn invisible.',
      modeTitle: 'CHOOSE YOUR CONTROL', voice: 'VOICE', tap: 'TAP',
      voiceDesc: 'Talk or hum quietly → walk right · keep talking → SPRINT\nSHOUT → jump (louder = higher)\nYell “SIU!” → attack · wear armor & shield',
      tapDesc: '◀ ▶ move · 🏃 RUN = sprint · JUMP (hold = higher)\nSIU button → attack · wear armor & shield',
      levels: 'LEVELS', bonus: 'BONUS', stars: 'stars', play: 'PLAY',
      records: 'RECORDS', daily: 'DAILY', settings: 'SETTINGS', switchAcc: 'ACCOUNT', mode: 'MODE',
      pause: 'PAUSED', resume: 'RESUME', restart: 'RESTART', map: 'LEVEL MAP',
      clear: 'LEVEL CLEAR!', next: 'NEXT LEVEL', replay: 'REPLAY', share: 'SHARE SCORE CARD', save: 'SAVE IMAGE',
      gameOver: 'GAME OVER', retry: 'TRY AGAIN', goTip: ['Panda believes in you!', 'So close! One more try?', 'Every master was once a beginner.', 'Tip: hold JUMP to leap higher.', 'Tip: jump on small imps — but never on spiky demons!'],
      score: 'Score', kills: 'Demons defeated', combo: 'Best combo', near: 'Near-miss dodges', time: 'Time', yell: 'Loudest yell',
      star1: 'Clear the level', star2: 'Defeat 60% of demons', star3: 'Lose no life', star4: 'Defeat every demon', star5: 'Beat the par time',
      locked: 'Clear the previous level first!',
      calibTitle: 'VOICE SETUP', calibQuiet: 'Stay quiet for a moment…', calibLoud: 'Now SHOUT “SIUUU!” as loud as you can!', calibDone: 'Done! Try it: talk = walk, shout = jump, “SIU” = attack.',
      calibStart: 'START', calibSkip: 'USE DEFAULTS', calibOk: 'LET’S GO!', micDenied: 'Microphone unavailable. Voice mode needs mic permission (and HTTPS in Safari). Switched to TAP mode.',
      walk: 'WALK', jumpW: 'JUMP', siu: 'SIU!', sens: 'Voice sensitivity', sfx: 'Sound effects', music: 'Music', lang: 'Language', vibe: 'Vibration',
      on: 'ON', off: 'OFF', close: 'CLOSE', recalib: 'RE-CALIBRATE VOICE',
      dailyTitle: 'DAILY MISSION', streak: 'day streak', done: 'COMPLETED!',
      missions: { kills: 'Defeat {n} demons today', combo: 'Reach a ×{n} combo', nodmg: 'Clear any level without losing a life', coins: 'Collect {n} coins today' },
      rotate: 'Rotate your phone to landscape for the best experience',
      world: "WORLD",
      boss: "BOSS",
      t_triple: "TRIPLE!",
      t_wind: "WIND!",
      sign_hp: "Big demons take 2–3 hits!\nWatch the red dots ●●●",
      sign_triple: "TAP: hold SIUUU = 3 shuriken\nVOICE: long “SIUUUU!”",
      sign_ice: "ICE! Slippery ground\nStart and stop early",
      sign_wind: "WIND! Gusts push Panda\nJump when it calms down",
      sign_spring: "SPRING! Land on it\nto bounce super high",
      tripleTap: "Hold SIUUU → 3 shuriken at once",
      tripleVoice: "Long “SIUUUU!” → 3 shuriken at once",
      worlds: ["Bamboo Forest", "Snowy Pines", "Candy Cane Valley", "Dusk Temple", "Frozen Lake", "Gingerbread Town", "Lava Cave", "Windy Peaks", "Krampus Woods", "Ice Palace", "Volcano", "Satan's North Pole"],
      run: 'RUN', runHint: 'Hold RUN: Panda sprints the way it is facing',
      g_title: 'HOW TO JUMP VERY HIGH & FAR', g_skip: 'Got it',
      g_tap: ['Hold 🏃 RUN (or ◀ ▶ + RUN) to build speed — Panda runs the way it faces', 'While running, press and HOLD ⤒ JUMP → very high & very far', 'Jump right at the pit edge. Release early = short hop'],
      g_voice: ['Keep talking “aaaa…” for 1 second → Panda SPRINTS right ➜', 'While sprinting, SHOUT LONG “HAAAAA!” → very high & very far', 'Louder + longer shout = higher. Shout right at the pit edge!'],
      g_tag: 'You can play while this guide is open', g_left: '{s}s', levelW: 'LEVEL', immortal: 'IMMORTAL', micOff: 'MIC OFF', newBest: 'NEW BEST!',
      sign_move: 'TAP: ◀ ▶ walk · hold 🏃 RUN to sprint\nVOICE: talk to walk → keep talking to sprint', sign_jump: 'TAP: JUMP (hold = higher)\nVOICE: SHOUT to jump!',
      sign_siu: 'TAP: SIUUU to throw shuriken\nVOICE: yell “SIU!”', sign_stomp: 'Jump on small imps!\nNever stomp spiky demons!',
      sign_pit: 'Bottomless pits!\nDemons die if they fall in', sign_hold: 'Far jump → RUN, then hold JUMP\nor keep talking, then SHOUT LONG',
      sign_spiky: 'Spiky demons hurt!\nUse shuriken or katana', sign_items: 'Armor & shield: press SIUUU\nto wear them',
      t_lucky: 'LUCKY!', t_ambush: 'AMBUSH!', t_check: 'CHECKPOINT', t_combo: 'COMBO ×', t_armor: 'ARMOR ON!', t_shield: 'SHIELD UP!',
      t_sword: 'KATANA! SIUUU = close-range slash', t_heart: '+1 LIFE', t_ammo: '+SHURIKEN', t_badluck: 'BAD LUCK!', t_ready: 'READY — press SIUUU!',
      t_miss: 'ALMOST!', t_noammo: 'NO SHURIKEN', t_boss: 'SATAN KING!', t_bossdown: 'SATAN KING DEFEATED!', t_gate: 'Defeat the Satan King to open the gate!',
      t_unstop: 'UNSTOPPABLE!', t_rocks: 'FALLING ROCKS!', t_pitko: 'PIT K.O.!', t_stomp: 'STOMP!', t_near: 'CLOSE CALL!',
      dev: 'TESTER', guestBadge: 'GUEST', invisible: 'INVISIBLE',
      shareText: 'I scored {s} on Level {l} in Panda Go: Shout or Tap to Fight! 🐼🔥 Can you beat me? #PandaGo #SIUUU',
      recordsBody: 'Levels cleared: {c}/{tl} · Stars: {st}/{ts}\nDemons defeated: {k} · Best combo: ×{bc}\nLoudest yell: {y}% · Day streak: {sd}',
    },
    vi: {
      tagline: 'Hét hoặc chạm để chiến đấu!', tapStart: 'CHẠM ĐỂ BẮT ĐẦU',
      accountTitle: 'AI ĐANG CHƠI?', guest: 'CHƠI VỚI TƯ CÁCH KHÁCH', codeHint: 'Mã tài khoản (không bắt buộc)', enter: 'VÀO',
      badCode: 'Mã không đúng — chơi với tư cách Khách.', guestInfo: 'Khách: mở khoá level theo thứ tự. Panda có thể bị hạ gục.',
      devInfo: 'TESTER: mở tất cả level · Panda bất tử · chạm 👻 để tàng hình.',
      modeTitle: 'CHỌN CÁCH ĐIỀU KHIỂN', voice: 'GIỌNG NÓI', tap: 'CHẠM',
      voiceDesc: 'Nói / ngân nhỏ → đi sang phải · nói liên tục → CHẠY NHANH\nHÉT → nhảy (hét càng to nhảy càng cao)\nHét “SIU!” → tấn công · mặc giáp & khiên',
      tapDesc: '◀ ▶ di chuyển · 🏃 CHẠY = chạy nhanh · NHẢY (giữ = cao hơn)\nNút SIUUU → tấn công · mặc giáp & khiên',
      levels: 'MÀN CHƠI', bonus: 'THƯỞNG', stars: 'sao', play: 'CHƠI',
      records: 'THÀNH TÍCH', daily: 'NHIỆM VỤ', settings: 'CÀI ĐẶT', switchAcc: 'TÀI KHOẢN', mode: 'ĐIỀU KHIỂN',
      pause: 'TẠM DỪNG', resume: 'TIẾP TỤC', restart: 'CHƠI LẠI', map: 'BẢN ĐỒ',
      clear: 'QUA MÀN!', next: 'MÀN TIẾP', replay: 'CHƠI LẠI', share: 'CHIA SẺ ĐIỂM', save: 'LƯU ẢNH',
      gameOver: 'THUA RỒI', retry: 'THỬ LẠI', goTip: ['Panda tin bạn làm được!', 'Suýt nữa thôi! Thử lại nhé?', 'Cao thủ nào cũng từng là người mới.', 'Mẹo: giữ NHẢY để nhảy cao hơn.', 'Mẹo: giẫm lên quỷ con — nhưng đừng giẫm quỷ gai!'],
      score: 'Điểm', kills: 'Quỷ bị hạ', combo: 'Combo cao nhất', near: 'Né sát nút', time: 'Thời gian', yell: 'Tiếng hét to nhất',
      star1: 'Qua màn', star2: 'Hạ 60% quỷ', star3: 'Không mất mạng nào', star4: 'Hạ hết quỷ', star5: 'Về đích kịp giờ chuẩn',
      locked: 'Hãy qua màn trước đã!',
      calibTitle: 'CÀI ĐẶT GIỌNG', calibQuiet: 'Giữ im lặng một chút…', calibLoud: 'Giờ HÉT “SIUUU!” thật to!', calibDone: 'Xong! Thử nhé: nói = đi, hét = nhảy, “SIU” = tấn công.',
      calibStart: 'BẮT ĐẦU', calibSkip: 'DÙNG MẶC ĐỊNH', calibOk: 'CHIẾN THÔI!', micDenied: 'Không dùng được micro. Chế độ giọng cần quyền micro (và HTTPS trên Safari). Đã chuyển sang chế độ CHẠM.',
      walk: 'ĐI', jumpW: 'NHẢY', siu: 'SIU!', sens: 'Độ nhạy giọng', sfx: 'Hiệu ứng âm thanh', music: 'Nhạc nền', lang: 'Ngôn ngữ', vibe: 'Rung',
      on: 'BẬT', off: 'TẮT', close: 'ĐÓNG', recalib: 'CÀI LẠI GIỌNG',
      dailyTitle: 'NHIỆM VỤ HÔM NAY', streak: 'ngày liên tiếp', done: 'HOÀN THÀNH!',
      missions: { kills: 'Hạ {n} con quỷ hôm nay', combo: 'Đạt combo ×{n}', nodmg: 'Qua 1 màn không mất mạng', coins: 'Nhặt {n} đồng xu hôm nay' },
      rotate: 'Xoay ngang điện thoại để chơi tốt nhất',
      world: "THẾ GIỚI",
      boss: "TRÙM",
      t_triple: "BA PHI TIÊU!",
      t_wind: "GIÓ!",
      sign_hp: "Quỷ lớn cần 2–3 phát!\nNhìn chấm đỏ ●●●",
      sign_triple: "CHẠM: giữ SIUUU = 3 phi tiêu\nGIỌNG: hét dài “SIUUUU!”",
      sign_ice: "BĂNG! Mặt đất trơn\nChạy và dừng sớm",
      sign_wind: "GIÓ! Gió đẩy Panda\nNhảy khi gió lặng",
      sign_spring: "LÒ XO! Đáp lên\nđể bật thật cao",
      tripleTap: "Giữ SIUUU → 3 phi tiêu cùng lúc",
      tripleVoice: "Hét dài “SIUUUU!” → 3 phi tiêu cùng lúc",
      worlds: ["Rừng Tre", "Rừng Thông Tuyết", "Thung Lũng Kẹo Gậy", "Đền Hoàng Hôn", "Hồ Băng", "Phố Bánh Gừng", "Hang Dung Nham", "Đỉnh Gió", "Rừng Krampus", "Cung Điện Băng", "Núi Lửa", "Bắc Cực Của Satan"],
      run: 'CHẠY', runHint: 'Giữ CHẠY: Panda chạy nhanh về hướng đang nhìn',
      g_title: 'CÁCH NHẢY THẬT CAO & XA QUA VỰC', g_skip: 'Đã hiểu',
      g_tap: ['Giữ 🏃 CHẠY (hoặc ◀ ▶ + CHẠY) để lấy đà — Panda nhìn hướng nào chạy hướng ấy', 'Đang chạy, bấm và GIỮ ⤒ NHẢY → nhảy rất cao & rất xa', 'Nhún ngay mép vực. Thả nút sớm = nhảy thấp'],
      g_voice: ['Nói liên tục “aaaa…” 1 giây → Panda CHẠY NHANH sang phải ➜', 'Đang chạy, HÉT DÀI “HAAAAA!” → nhảy rất cao & rất xa', 'Hét càng to, càng lâu = càng cao. Hét ngay mép vực!'],
      g_tag: 'Bạn vẫn điều khiển Panda khi hướng dẫn đang hiện', g_left: '{s}s', levelW: 'MÀN', immortal: 'BẤT TỬ', micOff: 'TẮT MIC', newBest: 'KỶ LỤC MỚI!',
      sign_move: 'CHẠM: ◀ ▶ đi · giữ 🏃 CHẠY để chạy nhanh\nGIỌNG: nói để đi → nói liên tục để chạy nhanh', sign_jump: 'CHẠM: NHẢY (giữ = cao)\nGIỌNG: HÉT để nhảy!',
      sign_siu: 'CHẠM: SIUUU để phóng phi tiêu\nGIỌNG: hét “SIU!”', sign_stomp: 'Giẫm lên quỷ con!\nĐừng giẫm quỷ gai!',
      sign_pit: 'Vực không đáy!\nQuỷ rơi xuống là chết', sign_hold: 'Nhảy xa → CHẠY rồi giữ NHẢY\nhoặc nói liên tục rồi HÉT DÀI',
      sign_spiky: 'Quỷ gai rất nguy hiểm!\nDùng phi tiêu hoặc katana', sign_items: 'Giáp & khiên: bấm SIUUU\nđể mặc vào',
      t_lucky: 'MAY MẮN!', t_ambush: 'PHỤC KÍCH!', t_check: 'ĐIỂM LƯU', t_combo: 'COMBO ×', t_armor: 'MẶC GIÁP!', t_shield: 'GIƠ KHIÊN!',
      t_sword: 'KATANA! SIUUU = chém cận chiến', t_heart: '+1 MẠNG', t_ammo: '+PHI TIÊU', t_badluck: 'XUI QUÁ!', t_ready: 'SẴN SÀNG — bấm SIUUU!',
      t_miss: 'TRƯỢT RỒI!', t_noammo: 'HẾT PHI TIÊU', t_boss: 'QUỶ VƯƠNG!', t_bossdown: 'HẠ QUỶ VƯƠNG!', t_gate: 'Hạ Quỷ Vương để mở cổng!',
      t_unstop: 'KHÔNG THỂ CẢN!', t_rocks: 'ĐÁ RƠI!', t_pitko: 'RƠI VỰC!', t_stomp: 'GIẪM!', t_near: 'SÁT NÚT!',
      dev: 'TESTER', guestBadge: 'KHÁCH', invisible: 'TÀNG HÌNH',
      shareText: 'Mình được {s} điểm ở Màn {l} trong Panda Go: Shout or Tap to Fight! 🐼🔥 Bạn có vượt được không? #PandaGo #SIUUU',
      recordsBody: 'Màn đã qua: {c}/{tl} · Sao: {st}/{ts}\nQuỷ đã hạ: {k} · Combo cao nhất: ×{bc}\nHét to nhất: {y}% · Chuỗi ngày: {sd}',
    }
  };
  const I = { lang: 'en', S: S, LANGS: ['en', 'vi', 'es', 'fr', 'de', 'pt'] };
  I.t = function (key, vars) {
    let s = (S[I.lang] && S[I.lang][key]);
    if (s === undefined) s = S.en[key];
    if (s === undefined) return key;
    if (vars && typeof s === 'string') s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
    return s;
  };
  I.mission = function (k, n) { const m = (S[I.lang].missions || S.en.missions)[k]; return m.replace('{n}', n); };
  /** Level name in the current language (cfg.name = English, cfg.vi = Vietnamese, others from i18n_eu.js). */
  I.worldName = function (w) { const a = I.t('worlds'); return (Array.isArray(a) && a[w - 1]) || ('World ' + w); };
  I.levelName = function (n, cfg) {
    if (cfg.endless) return I.t('endless') + ' · ' + I.t('stageW') + ' ' + cfg.stage;
    if (n > 11) {   // levels 12–120 are named after their world
      const wn = I.worldName(cfg.world);
      return cfg.bonus ? I.t('bonus') + ': ' + wn : cfg.boss ? wn + ' · ' + I.t('boss') : wn + ' ' + cfg.world + '-' + cfg.k;
    }
    if (I.lang === 'vi') return cfg.vi;
    const list = S[I.lang] && S[I.lang].levelNames;
    return (list && list[n - 1]) || cfg.name;
  };
  /** Short label for a level tile on the map. */
  I.tileName = function (n, cfg) { return n <= 11 ? I.levelName(n, cfg) : cfg.bonus ? I.t('bonus') : cfg.boss ? I.t('boss') : cfg.world + '-' + cfg.k; };
  /** Game language for a device language tag. Traditional Chinese (Taiwan, Hong Kong, Macau) → zh-TW, other Chinese → zh-CN; Norwegian → nb; Vietnamese is tester-only; others → English. */
  I.detect = function (tag) {
    const t = String(tag || 'en').replace(/_/g, '-').toLowerCase(), l = t.split('-')[0];
    if (l === 'zh') return /hant|-tw|-hk|-mo/.test(t) && !/hans/.test(t) ? 'zh-TW' : 'zh-CN';
    if (l === 'no' || l === 'nn' || l === 'nb') return 'nb';
    if (l === 'tl' || l === 'fil') return 'fil';   // v65: Filipino / Tagalog
    return l !== 'vi' && I.LANGS.indexOf(l) >= 0 ? l : 'en';
  };
  window.PYI18n = I;
})();
