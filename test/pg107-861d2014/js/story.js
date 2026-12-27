/* Panda Go: Shout or Tap to Fight — story panels (v63, iOS 1.0.6): five short panels before levels 1, 2, 3, 4 and 11, shown once,
   with a Skip button, in every game language. Pictures are drawn in code (same panels as the Android 1.2 edition).
   The fire wolves and the marten only appear in these pictures for now; they join the game in 1.0.7. */
(function () {
  'use strict';
  const Art = PYArt, Au = PYAudio, I = PYI18n;
  const RED = '#d71920', BLACK = '#0b0b0b';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const X = window.PYStory = {};
  const W = {   // s1 s2 s3 s4 s11 skip
    da: ['Siu vil bare spise bambus i fred og ro…', '…men dæmoner og monstre buldrer ind og vækker hele skoven!', 'Gulstrubet mår og ildulvene stjal bambusskuddene fra tasken!', 'Lille, men stærk! Siu råber HØJEST i hele skoven!', 'Tyvene løb op på det snedækkede bjerg… Efter dem, Siu!', 'Spring over'],
    de: ['Siu will nur in Ruhe Bambus futtern …', '… doch Dämonen und Monster stürmen lärmend in den Wald!', 'Der Buntmarder und die Feuerwölfe haben die Bambussprossen aus der Tasche gestohlen!', 'Klein, aber oho! Siu brüllt am LAUTESTEN im ganzen Wald!', 'Die Diebe fliehen auf den Schneeberg … Hinterher, Siu!', 'Überspringen'],
    en: ['Siu only wants to munch bamboo in peace…', '…but demons and monsters come crashing in and wake the whole forest!', 'The Yellow-throated Marten and the Fire Wolves grabbed the bamboo shoots from the bag!', 'Small but mighty! Siu is the LOUDEST in the forest!', 'The thieves ran up the snowy mountain… After them, Siu!', 'Skip'],
    es: ['Siu solo quiere comer bambú en paz…', '…¡pero llegan demonios y monstruos y arman un escándalo en el bosque!', '¡La marta de garganta amarilla y los lobos de fuego robaron los brotes de la bolsa!', '¡Pequeño pero poderoso! ¡Siu es quien grita MÁS FUERTE del bosque!', 'Los ladrones huyeron a la montaña nevada… ¡Tras ellos, Siu!', 'Saltar'],
    fi: ['Siu haluaa vain syödä bambua rauhassa…', '…mutta demonit ja hirviöt rynnivät metsään ja pitävät kauheaa meteliä!', 'Keltakurkkunäätä ja tulisudet varastivat bambunversot laukusta!', 'Pieni mutta pippurinen! Siu huutaa metsän KOVIMMIN!', 'Varkaat juoksivat lumiselle vuorelle… Perään, Siu!', 'Ohita'],
    fr: ['Siu veut juste manger son bambou en paix…', '…mais des démons et des monstres débarquent en faisant un vacarme fou !', 'La martre à gorge jaune et les loups de feu ont volé les pousses de bambou du sac !', 'Petit mais costaud ! Siu crie LE PLUS FORT de la forêt !', 'Les voleurs filent vers la montagne enneigée… Rattrape-les, Siu !', 'Passer'],
    hi: ['सिउ बस शांति से बाँस खाना चाहता है…', '…लेकिन राक्षस और दैत्य आकर पूरे जंगल में शोर मचा देते हैं!', 'पीले गले वाला मार्टन और आग के भेड़िये थैले से सारे बाँस के अंकुर चुरा ले गए!', 'छोटा पर दमदार! सिउ जंगल में सबसे ज़ोर से चिल्लाता है!', 'चोर बर्फ़ीले पहाड़ पर भाग गए… पीछा करो, सिउ!', 'छोड़ें'],
    id: ['Siu cuma ingin makan bambu dengan tenang…', '…tapi iblis dan monster datang bikin gaduh di hutan!', 'Musang leher kuning dan Serigala Api mencuri semua rebung dari tas!', 'Kecil tapi hebat! Teriakan Siu PALING KERAS di hutan!', 'Para pencuri lari ke gunung salju… Kejar, Siu!', 'Lewati'],
    it: ['Siu vuole solo mangiare bambù in pace…', '…ma demoni e mostri arrivano e fanno un gran baccano nella foresta!', 'La martora dalla gola gialla e i lupi di fuoco hanno rubato i germogli dalla borsa!', 'Piccolo ma tosto! Siu ha l’urlo PIÙ FORTE della foresta!', 'I ladri scappano sulla montagna innevata… Inseguili, Siu!', 'Salta'],
    ja: ['シウは静かに竹を食べたいだけ…', '…なのに鬼と怪物が押しかけて、森は大さわぎ！', 'キエリテンと炎オオカミが、バッグのタケノコをぜんぶ盗んだ！', '小さくても強い！シウの叫びは森でいちばん大きい！', 'どろぼうは雪山へ逃げた…追いかけろ、シウ！', 'スキップ'],
    ko: ['시우는 그저 조용히 대나무를 먹고 싶을 뿐…', '…그런데 악마와 괴물이 몰려와 숲이 시끌벅적!', '노란목도리담비와 불꽃 늑대가 가방 속 죽순을 몽땅 훔쳐 갔어!', '작지만 강하다! 시우는 숲에서 가장 크게 외친다!', '도둑들이 눈 덮인 산으로 도망갔어… 쫓아가자, 시우!', '건너뛰기'],
    ms: ['Siu cuma mahu makan buluh dengan tenang…', '…tetapi syaitan dan raksasa datang membuat bising di hutan!', 'Mengkira leher kuning dan Serigala Api mencuri semua rebung dari beg!', 'Kecil-kecil cili padi! Jeritan Siu PALING KUAT di hutan!', 'Pencuri-pencuri lari ke gunung salji… Kejar mereka, Siu!', 'Langkau'],
    nb: ['Siu vil bare spise bambus i fred og ro…', '…men demoner og monstre braker inn og vekker hele skogen!', 'Gulstrupemåren og ildulvene stjal bambusskuddene fra vesken!', 'Liten, men tøff! Siu roper HØYEST i hele skogen!', 'Tyvene løp opp på det snødekte fjellet… Etter dem, Siu!', 'Hopp over'],
    nl: ['Siu wil alleen maar rustig bamboe eten…', '…maar demonen en monsters stormen lawaaiig het bos in!', 'De geelkeelmarter en de vuurwolven hebben de bamboescheuten uit de tas gestolen!', 'Klein maar dapper! Siu schreeuwt het HARDST van het hele bos!', 'De dieven renden de besneeuwde berg op… Achter ze aan, Siu!', 'Overslaan'],
    pt: ['Siu só quer comer bambu em paz…', '…mas demônios e monstros chegam fazendo barulho na floresta!', 'A marta-de-garganta-amarela e os lobos de fogo roubaram os brotos de bambu da bolsa!', 'Pequeno mas poderoso! Siu tem o grito MAIS ALTO da floresta!', 'Os ladrões fugiram para a montanha nevada… Atrás deles, Siu!', 'Pular'],
    sv: ['Siu vill bara äta bambu i lugn och ro…', '…men demoner och monster stormar in och väcker hela skogen!', 'Gulstrupig mård och eldvargarna stal bambuskotten ur väskan!', 'Liten men stark! Siu skriker HÖGST i hela skogen!', 'Tjuvarna sprang upp på det snöiga berget… Efter dem, Siu!', 'Hoppa över'],
    ur: ['سیو بس سکون سے بانس کھانا چاہتا ہے…', '…لیکن شیطان اور عفریت آ کر پورے جنگل میں شور مچا دیتے ہیں!', 'پیلی گردن والا نیولا اور آگ کے بھیڑیے تھیلے سے بانس کی کونپلیں چرا لے گئے!', 'چھوٹا مگر طاقتور! سیو جنگل میں سب سے زور سے چیختا ہے!', 'چور برفیلے پہاڑ کی طرف بھاگ گئے… پیچھا کرو، سیو!', 'چھوڑیں'],
    vi: ['Siu chỉ muốn yên tĩnh ăn tre trúc…', '…nhưng lũ quỷ và quái kéo tới, ồn ào phá rừng!', 'Chồn Họng Vàng, Sói Lửa trộm sạch măng non trong túi!', 'Nhỏ mà có võ! Siu HÉT to nhất rừng!', 'Lũ trộm chạy lên núi tuyết… Siu đuổi theo!', 'Bỏ qua'],
    'zh-CN': ['小Siu只想安安静静地吃竹子……', '……可是恶魔和怪物冲了进来，把整片森林吵翻了！', '黄喉貂和火狼把背包里的竹笋全偷走了！', '个子小，本事大！Siu是森林里喊得最响的！', '小偷逃上了雪山……Siu，快追！', '跳过'],
    ru: ['Сиу просто хочет спокойно жевать бамбук…', '…но демоны и чудища с шумом врываются и будят весь лес!', 'Желтогорлая куница и огненные волки украли из сумки бамбуковые побеги!', 'Мал, да удал! Сиу кричит ГРОМЧЕ всех в лесу!', 'Воры убежали на снежную гору… За ними, Сиу!', 'Пропустить'],
    th: ['ซิวแค่อยากนั่งกินไผ่อย่างสงบ…', '…แต่ปีศาจและสัตว์ประหลาดบุกเข้ามา ส่งเสียงดังจนป่าตื่นหมด!', 'เพียงพอนคอเหลืองกับหมาป่าไฟขโมยหน่อไม้ไปจากย่ามหมดเลย!', 'ตัวเล็กแต่ใจใหญ่! ซิวตะโกนดังที่สุดในป่า!', 'พวกขโมยหนีขึ้นภูเขาหิมะ… ตามไปเลย ซิว!', 'ข้าม'],
    ar: ['سيو يريد فقط أن يأكل الخيزران بهدوء…', '…لكن الشياطين والوحوش تقتحم الغابة بضجيج يوقظها كلها!', 'سرق الدلق أصفر الحلق والذئاب النارية براعم الخيزران من الحقيبة!', 'صغير لكنه قوي! صرخة سيو هي الأعلى في الغابة!', 'هرب اللصوص إلى الجبل الثلجي… الحق بهم يا سيو!', 'تخطَّ'],
    tr: ['Siu sadece huzur içinde bambu yemek istiyor…', '…ama iblisler ve canavarlar gürültüyle gelip bütün ormanı uyandırıyor!', 'Sarı boğazlı sansar ve ateş kurtları çantadaki bambu filizlerini çaldı!', 'Ufak ama yaman! Ormanda en YÜKSEK sesle Siu bağırır!', 'Hırsızlar karlı dağa kaçtı… Peşlerinden, Siu!', 'Geç'],
    fil: ['Gusto lang ni Siu na kumain ng kawayan nang tahimik…', '…pero dumating ang mga demonyo at halimaw at ginising ang buong gubat sa ingay!', 'Ninakaw ng Yellow-throated Marten at ng mga Fire Wolf ang mga labong sa bag!', 'Maliit pero matapang! Si Siu ang may PINAKAMALAKAS na sigaw sa gubat!', 'Tumakas ang mga magnanakaw sa maniyebeng bundok… Habulin sila, Siu!', 'Laktawan'],
    'zh-TW': ['小Siu只想安靜地吃竹子……', '……但惡魔和怪物衝了進來，吵翻整座森林！', '黃喉貂和火狼把背包裡的竹筍全偷走了！', '個子小，力氣大！Siu是森林裡喊得最大聲的！', '小偷逃上雪山了……Siu，快追！', '略過'],
  };
  const KEYS = ['s1', 's2', 's3', 's4', 's11', 'skip'];
  const T = X.T = (k) => (W[I.lang] || W.en)[KEYS.indexOf(k)];
  X.words = W;

  /* ================= foods, wolves, the marten (pictures only) ================= */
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


  /* ================= wolves and the marten ================= */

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

  function draw(g, e, t) {
    const f = e.type === 'wolf' ? wolf : e.type === 'marten' ? marten : null;
    if (!f) return false;
    g.save(); g.translate(e.x + e.w / 2, e.y + e.h); g.scale(e.dir || 1, 1); f(g, e, t); g.restore();
    return true;
  }

  /* ================= story panels (first play only) ================= */
  const KEY = 'pandago_story', STORY = { 1: 's1', 2: 's2', 3: 's3', 4: 's4', 11: 's11' };
  const seen = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
  const css = document.createElement('style');
  css.textContent = '.story{position:fixed;inset:0;z-index:92;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.72);padding:10px}' +
    '.story>div{position:relative;width:min(94vw,680px,calc((100dvh - 110px)*2.4));background:#fff;border:4px solid #111;border-radius:16px;overflow:hidden}.story canvas{display:block;width:100%}' +
    '.story p{margin:0;padding:12px 16px 14px;font:800 clamp(14px,2.4vw,20px)/1.3 system-ui,Arial;color:#111;text-align:center}' +
    '.story button{position:absolute;top:8px;right:8px;min-height:44px;padding:0 16px;border:3px solid #111;border-radius:22px;background:#fff;color:#111;font:800 15px system-ui,Arial}';
  document.head.appendChild(css);
  let close = null;
  X.closeStory = () => { if (!close) return false; close(); return true; };
  X.hasStory = (n) => !!STORY[n] && !seen()[n];
  /** v65: the whole story again, panel after panel (📖 on the home screen). */
  X.replay = async function () { for (const n of Object.keys(STORY).map(Number)) { await X.story(n, true); if (X._skipAll) break; } X._skipAll = false; };
  X.story = function (n, again) {
    const key = STORY[n], s = seen(); if (!key || (s[n] && !again)) return Promise.resolve();
    return new Promise(res => {
      const el = document.createElement('div'); el.className = 'story'; el.setAttribute('role', 'dialog');
      el.innerHTML = '<div><canvas width="960" height="400"></canvas><p></p><button></button></div>';
      el.querySelector('p').textContent = T(key); el.querySelector('p').dir = 'auto'; el.querySelector('button').textContent = T('skip') + ' ▶';
      document.body.appendChild(el);
      const g = el.querySelector('canvas').getContext('2d'); let t = 0, raf = 0, last = 0;
      const frame = (now) => { raf = requestAnimationFrame(frame); if (now - last < 15) return; last = now; t++; scene(g, n, t); };
      raf = requestAnimationFrame(frame);
      const timer = setTimeout(() => X.closeStory(), 9000), t0 = Date.now();
      close = () => { close = null; clearTimeout(timer); cancelAnimationFrame(raf); el.remove(); s[n] = 1; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { } Au.play('ui'); res(); };
      el.addEventListener('click', (ev) => { if (ev.target.tagName === 'BUTTON') { if (again) X._skipAll = true; X.closeStory(); } else if (Date.now() - t0 > 1500) X.closeStory(); });   // v65: a panel stays 1.5 s before a tap moves on
    });
  };
  function scene(g, n, t) {
    const foe = (type, x, extra) => { const e = Object.assign({ type, w: 40, h: 44, dir: 1, seed: x, anim: t * 5, onGround: true, state: 'patrol', flash: 0, alertT: 0, vy: 0 }, extra); g.save(); g.translate(x, 356); g.scale(2, 2); e.x = -e.w / 2; e.y = -e.h; if (!draw(g, e, t)) Art.drawDemon(g, e, t, false); g.restore(); };
    const siu = (pose, x, f, o) => Art.drawPanda(g, pose, x, 358, f, Object.assign({ scale: 2.4 }, o));
    const food = (k, x, y, s) => { g.save(); g.translate(x, y); g.scale(s, s); drawFood(g, k); g.restore(); };
    g.save(); g.beginPath(); g.rect(0, 0, 960, 400); g.clip();
    g.save(); g.translate(0, -140); Art.drawBackground(g, n === 11 ? 'snow' : 'day', t * (n === 11 ? 3 : 0.2), 960, 540, t); g.restore();
    g.fillStyle = n === 11 ? '#fff' : '#1a1a1a'; g.fillRect(0, 356, 960, 44);
    if (n === 1) { siu('happy', 480, 1, { dy: -Math.abs(Math.sin(t * 0.12)) * 4 }); food('stem', 512, 286 + Math.sin(t * 0.25) * 5, 1.8); food('leaf', 330, 334, 1.6); food('shoot', 640, 328, 1.7); }
    else if (n === 2) { siu('stance', 230, 1); [560, 690, 820].forEach((x, i) => foe(['imp', 'spiky', 'imp'][i], x - Math.min(t, 60) * 0.8, { dir: -1, aggroOn: true })); }
    else if (n === 3) { siu('sad', 190, 1); const r = Math.min(t * 1.6, 150); foe('marten', 420 + r, { w: 44, h: 26, loot: true }); [610, 710, 810].forEach(x => foe('wolf', x + r * 0.6, { w: 46, h: 34 })); food('shoot', 330, 330, 1.4); }
    else if (n === 4) { siu('yell', 330, 1, { scale: 3, dy: Math.sin(t * 0.9) * 2 }); g.strokeStyle = RED; g.lineWidth = 9; for (let i = 0; i < 3; i++) { const r = 60 + ((t * 5 + i * 70) % 210); g.globalAlpha = 1 - r / 280; g.beginPath(); g.arc(420, 230, r, -0.7, 0.7); g.stroke(); } g.globalAlpha = 1; foe('imp', 760 + Math.min(t, 90), { dir: -1, state: 'drop', onGround: false }); }
    else { siu('dash', 280, 1, { dy: -Math.abs(Math.sin(t * 0.3)) * 8 }); foe('marten', 640 + Math.sin(t * 0.05) * 30, { w: 44, h: 26, loot: true }); foe('wolf', 800, { w: 46, h: 34 }); }
    g.restore();
  }
})();
