// Think Sideways — the engine: screens, drawing, tap and drag, hints, saving, sound.
// Pictures are in art.js, puzzles in levels.js and levels-more.js, ads and saves in platform.js.
(() => {
  'use strict';

  const GAME_NAME = 'Think Sideways';
  const SAVE_VERSION = 2;
  const PER_PAGE = 25;
  const INK = TS_ART.INK;
  const C = { red: '#ff5d6c', blue: '#4d96ff', gold: '#ffd23f', green: '#2fb894', violet: '#6c63b5', white: '#ffffff' };
  // Paper colour changes every 25 levels.
  const PAPERS = ['#fff1d6', '#e3f3ff', '#ffe6ea', '#e6f7e1', '#f0e8ff', '#fff6c9', '#dff6f3', '#ffe9d9', '#e8ebff', '#f6f1e3', '#fde4f5', '#e2f5ea'];
  const FONT = '"Rubik TS", "Noto Sans Devanagari", "Nirmala UI", system-ui, sans-serif';

  const STRINGS = {
    en: {
      level: 'Level', levels: 'Levels', hint: 'Hint', skip: 'Skip level', next: 'Next', close: 'Close', play: 'Play',
      watch: 'watch an ad', free: 'free', correct: 'Correct!', loading: 'Loading…',
      adFailed: 'No ad available right now', skipped: 'Skipped. You can come back any time.',
      allDone: 'You solved the last puzzle!', allDoneText: 'Now go for three stars on every level.',
      tag: 'The answer is never where you look first', fails: ['Not quite!', 'Try again!', 'Hmm, no.', 'Think sideways!'],
    },
    hi: {
      level: 'लेवल', levels: 'सारे लेवल', hint: 'संकेत', skip: 'लेवल छोड़ो', next: 'आगे', close: 'बंद करो', play: 'खेलो',
      watch: 'ऐड देखकर', free: 'मुफ़्त', correct: 'सही जवाब!', loading: 'लोड हो रहा है…',
      adFailed: 'अभी कोई ऐड उपलब्ध नहीं', skipped: 'छोड़ दिया। कभी भी वापस आ सकते हो।',
      allDone: 'आख़िरी पहेली भी हल!', allDoneText: 'अब हर लेवल पर तीन तारे लाओ।',
      tag: 'जवाब वहाँ नहीं होता जहाँ पहले देखो', fails: ['नहीं!', 'फिर से कोशिश करो!', 'हम्म, नहीं।', 'ज़रा हटके सोचो!'],
    },
  };
  let lang = 'en';
  let T = STRINGS.en;
  const tr = (v) => (v == null ? '' : typeof v === 'string' ? v : (v[lang] || v.en));
  const LEVELS = window.TS_LEVELS;
  const TOTAL = LEVELS.length;

  // ---------- Layout ----------
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1, wide = false;
  const PA = { x: 0, y: 0, m: 1 };              // the square where puzzles live
  const Q = { x: 0, y: 0, w: 1, h: 1 };         // the question
  const BAR = { x: 0, y: 8, w: 1, h: 40 };             // menu, level number, restart, sound
  const FOOT = { x: 0, y: 0, w: 1, h: 52 };     // hint and skip
  const TOAST = { x: 0, y: 0, w: 1 };

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(200, window.innerWidth);
    H = Math.max(200, window.innerHeight);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    wide = W > H * 1.15;
    const small = !wide && H < 460;             // little square screens: thinner bars, bigger puzzle
    Object.assign(BAR, small ? { y: 4, h: 34 } : { y: 8, h: 40 });
    FOOT.h = small ? 38 : 52;
    if (wide) {
      PA.m = Math.min(H - 20, W * 0.6);
      const side = Math.min(W - PA.m - 36, 440);
      const x = (W - side - PA.m - 16) / 2;
      Object.assign(BAR, { x, w: side });
      Object.assign(Q, { x, y: 58, w: side, h: Math.max(60, H - 58 - 112) });
      Object.assign(FOOT, { x, y: H - 64, w: side });
      Object.assign(TOAST, { x, y: H - 106, w: side });
      PA.x = x + side + 16;
      PA.y = (H - PA.m) / 2;
    } else {
      const side = Math.min(W - 20, 640), x = (W - side) / 2;
      const qh = small ? 46 : Math.max(66, Math.min(130, H * 0.15));
      Object.assign(BAR, { x, w: side });
      Object.assign(Q, { x, y: small ? 45 : 58, w: side, h: qh });
      Object.assign(FOOT, { x, y: H - FOOT.h - (small ? 7 : 12), w: side });
      const top = Q.y + qh + (small ? 1 : 4), bottom = FOOT.y - (small ? 3 : 44);
      PA.m = Math.min(W * 0.94, bottom - top);
      PA.x = (W - PA.m) / 2;
      PA.y = top + (bottom - top - PA.m) / 2;
      Object.assign(TOAST, { x, y: FOOT.y - 42, w: side });
    }
    paper.key = '';
  }
  const toPx = (o) => ({ x: PA.x + o.x * PA.m, y: PA.y + o.y * PA.m });

  // ---------- State ----------
  const S = {
    screen: 'home', level: 1, open: 1, stars: [], mute: false, page: 0,
    objs: [], state: {}, update: null, bg: null, def: null, q: '',
    won: false, winMsg: '', wonStars: 0, misses: 0, hintUsed: false, touched: false,
    hintOpen: false, paused: false, ready: false, adShowing: false,
    time: 0, start: 0, timers: [], toast: '', toastUntil: 0, drag: null, buttons: [], bits: [],
  };

  // ---------- What a level can do ----------
  const L = {
    get t() { return S.time; },
    get state() { return S.state; },
    get objs() { return S.objs; },
    tr,
    add(o) {
      const obj = Object.assign({ x: 0.5, y: 0.5, s: 0.15, z: 1, rot: 0, alpha: 1 }, o);
      obj.x0 = obj.x; obj.y0 = obj.y;
      S.objs.push(obj);
      return obj;
    },
    get: (id) => S.objs.find((o) => o.id === id),
    remove(id) { S.objs = S.objs.filter((o) => o.id !== id); },
    win(msg) {
      if (S.won) return;
      S.won = true;
      S.winMsg = tr(msg);
      S.wonStars = Math.max(1, 3 - Math.min(2, S.misses) - (S.hintUsed && !S.misses ? 1 : 0));
      S.stars[S.level - 1] = Math.max(S.stars[S.level - 1] || 0, S.wonStars);
      S.open = Math.min(TOTAL, Math.max(S.open, S.level + 1));
      Sound.play('win');
      burst();
      save();
      Platform.message('level_completed', S.level);
      Platform.score(S.stars.filter(Boolean).length);
    },
    fail(obj, msg) {
      if (S.won) return;
      if (obj) obj.shakeT = S.time;
      S.misses += 1;
      toast(msg ? tr(msg) : T.fails[Math.floor(Math.random() * T.fails.length)]);
      Sound.play('bump');
    },
    say(msg) { toast(tr(msg)); },
    setQ(q) { S.q = q; },
    pop(obj) { obj.popT = S.time; Sound.play('click'); },
    snap(obj) { obj.x = obj.x0; obj.y = obj.y0; if (obj.home) obj.anchor = obj.home; },
    dist: (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
    after(sec, fn) { S.timers.push({ at: S.time + sec, fn }); },
    setBg(colors) { S.bg = colors; },
    set update(fn) { S.update = fn; },
    reset() { setup(); },        // put the puzzle back after a wrong move
    sound: (name) => Sound.play(name),
  };

  function toast(msg) { S.toast = msg; S.toastUntil = S.time + 1.9; }

  function setup() {
    Object.assign(S, { objs: [], state: {}, update: null, bg: null, timers: [], drag: null, start: S.time });
    S.q = S.def.q;
    S.def.setup(L);
  }

  function loadLevel(n) {
    if (n) S.level = Math.max(1, Math.min(TOTAL, n));
    Object.assign(S, {
      screen: 'play', def: LEVELS[S.level - 1], won: false, winMsg: '', misses: 0, hintUsed: false, touched: false,
      hintOpen: false, bits: [], toastUntil: 0,
    });
    setup();
    Platform.message('level_started', S.level);
  }

  // ---------- Saving ----------
  function restore(raw) {
    if (!raw) return;
    try {
      const d = JSON.parse(raw);
      const n = (v) => (Number.isInteger(v) && v >= 1 ? Math.min(v, TOTAL) : 1);
      S.level = n(d.level);
      S.open = Math.max(n(d.open), S.level);
      if (d.v === 1) {   // the first release had 20 levels and no stars
        for (let i = 0; i < Math.min(20, d.best || 0); i++) S.stars[i] = 1;
      } else if (typeof d.stars === 'string') {
        S.stars = [...d.stars].slice(0, TOTAL).map((x) => Math.min(3, +x || 0));
      }
      S.mute = d.mute === true;
    } catch (e) { Platform.error(); }
  }
  function save() {
    const stars = Array.from({ length: S.open }, (_, i) => S.stars[i] || 0).join('');
    const level = S.won ? Math.min(TOTAL, S.level + 1) : S.level;
    Platform.save(JSON.stringify({ v: SAVE_VERSION, level, open: S.open, stars, mute: S.mute }));
  }

  // ---------- Sound: recorded files in audio/ (all CC0, see README) ----------
  const Sound = {
    ctx: null, host: true, bufs: {}, music: null, master: null,
    async loadAll() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.raw = {};
      await Promise.all(['click', 'bump', 'slide', 'win', 'music'].map(async (name) => {
        try { this.raw[name] = await (await fetch(`audio/${name}.mp3`)).arrayBuffer(); } catch (e) { /* silent */ }
        this.decode(name);
      }));
    },
    decode(name) {
      if (!this.ctx || !this.raw || !this.raw[name]) return;
      const data = this.raw[name];
      delete this.raw[name];
      this.ctx.decodeAudioData(data, (b) => { this.bufs[name] = b; if (name === 'music') this.startMusic(); }, () => {});
    },
    unlock() {   // browsers allow sound only after the first touch
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.connect(this.ctx.destination);
        Object.keys(this.raw || {}).forEach((n) => this.decode(n));
      }
      this.sync();
    },
    startMusic() {
      if (this.music) return;
      this.music = this.ctx.createBufferSource();
      this.music.buffer = this.bufs.music;
      this.music.loop = true;
      const g = this.ctx.createGain();
      g.gain.value = 0.3;
      this.music.connect(g).connect(this.master);
      this.music.start();
    },
    sync() {
      if (!this.ctx) return;
      const on = this.host && !S.mute && !S.paused && !S.adShowing;
      this.master.gain.value = on ? 1 : 0;
      (on ? this.ctx.resume() : this.ctx.suspend()).catch(() => {});
    },
    play(name) {
      if (!this.ctx || !this.bufs[name] || this.ctx.state !== 'running') return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.bufs[name];
      const g = this.ctx.createGain();
      g.gain.value = 0.8;
      src.connect(g).connect(this.master);
      src.start();
    },
  };

  // ---------- Touch and mouse ----------
  function hitBox(o) {
    const p = toPx(o);
    let w, h;
    if (o.w) { w = o.w * PA.m; h = o.h * PA.m; }
    else {
      w = h = o.s * PA.m;
      if (o.kind === 'text') w = Math.max(w, String(tr(o.text)).length * o.s * PA.m * 0.62);
    }
    const min = 34;   // comfortable for a finger even when the picture is tiny
    w = Math.max(w, min); h = Math.max(h, min);
    return { x: p.x - w / 2, y: p.y - h / 2, w, h };
  }
  const inside = (p, b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
  function topObjectAt(p) {
    return S.objs.filter((o) => !o.hidden && !o.noHit && (o.onTap || o.draggable) && inside(p, hitBox(o)))
      .sort((a, b) => b.z - a.z || S.objs.indexOf(b) - S.objs.indexOf(a))[0];
  }
  const pointer = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

  function onDown(e) {
    if (e.button > 0) return;
    Sound.unlock();
    if (!S.ready || S.paused || S.adShowing || S.drag) return;
    const p = pointer(e);
    for (let i = S.buttons.length - 1; i >= 0; i--) {
      const b = S.buttons[i];
      if (inside(p, b)) { if (b.action) { Sound.play('click'); b.action(); } return; }
    }
    if (S.screen !== 'play' || S.won || S.hintOpen) return;
    S.touched = true;
    const o = topObjectAt(p);
    if (!o) { if (S.def.onEmpty) S.def.onEmpty(L); return; }
    const op = toPx(o);
    S.drag = { o, id: e.pointerId, dx: op.x - p.x, dy: op.y - p.y, sx: p.x, sy: p.y, moved: false };
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* fine without */ }
  }
  function onMove(e) {
    const d = S.drag;
    if (!d || S.paused || e.pointerId !== d.id) return;
    const p = pointer(e);
    if (!d.moved && Math.hypot(p.x - d.sx, p.y - d.sy) > 8) d.moved = true;
    if (!d.moved || !d.o.draggable) return;
    d.o.anchor = null;
    d.o.x = (Math.max(0, Math.min(W, p.x + d.dx)) - PA.x) / PA.m;
    d.o.y = (Math.max(0, Math.min(H, p.y + d.dy)) - PA.y) / PA.m;
    if (d.o.onDrag) d.o.onDrag(L, d.o);
  }
  function onUp(e) {
    const d = S.drag;
    if (!d || e.pointerId !== d.id) return;
    S.drag = null;
    if (S.paused || S.won || S.screen !== 'play') return;
    if (d.moved && d.o.draggable) {
      Sound.play('slide');
      if (d.o.onDrop) d.o.onDrop(L, d.o);
    } else if (d.o.onTap) d.o.onTap(L, d.o);
  }
  function onCancel(e) {
    const d = S.drag;
    if (!d || e.pointerId !== d.id) return;
    S.drag = null;
    if (d.moved) L.snap(d.o);
  }

  // ---------- Buttons ----------
  async function withAd(fn) {
    S.adShowing = true;
    Sound.sync();
    try { return await fn(); } finally { S.adShowing = false; Sound.sync(); }
  }
  // The first three levels teach the game, so their hints never cost anything.
  const hintIsFree = () => S.hintUsed || S.level <= 3 || !Platform.rewardLabel();
  async function onHint() {
    if (!hintIsFree() && !(await withAd(() => Platform.rewarded('hint')))) { toast(T.adFailed); return; }
    S.hintUsed = true;
    S.hintOpen = true;
  }
  async function onSkip() {
    if (Platform.rewardLabel() && !(await withAd(() => Platform.rewarded('skip')))) { toast(T.adFailed); return; }
    S.open = Math.min(TOTAL, Math.max(S.open, S.level + 1));
    loadLevel(S.level + 1);
    save();
    toast(T.skipped);
  }
  async function onNext() {
    const done = S.level;
    await withAd(() => Platform.interstitial(done));
    if (done >= TOTAL) openLevels(); else loadLevel(done + 1);
  }
  function openLevels() { S.page = Math.floor((S.level - 1) / PER_PAGE); S.screen = 'levels'; }
  function toggleMute() { S.mute = !S.mute; Sound.sync(); save(); }

  // ---------- Drawing ----------
  const paper = { key: '', img: document.createElement('canvas') };
  function drawPaper() {
    const night = S.screen === 'play' && S.bg;
    const base = PAPERS[Math.floor((S.level - 1) / PER_PAGE) % PAPERS.length];
    const top = night ? S.bg[0] : base, bottom = night ? S.bg[1] : base;
    const key = [W, H, top, bottom].join();
    if (paper.key !== key) {
      paper.key = key;
      paper.img.width = canvas.width; paper.img.height = canvas.height;
      const g = paper.img.getContext('2d');
      g.scale(dpr, dpr);
      const fill = g.createLinearGradient(0, 0, 0, H);
      fill.addColorStop(0, top); fill.addColorStop(1, bottom);
      g.fillStyle = fill;
      g.fillRect(0, 0, W, H);
      g.fillStyle = night ? 'rgba(255,255,255,0.10)' : 'rgba(43,35,80,0.10)';
      for (let y = 14; y < H; y += 26) for (let x = 14; x < W; x += 26) { g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); }
    }
    ctx.drawImage(paper.img, 0, 0, W, H);
  }
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  // Every button and card is a paper sticker: flat shadow, ink outline.
  function sticker(x, y, w, h, r, fill, lift = 4, line = 3) {
    roundRect(x, y + lift, w, h, r);
    ctx.fillStyle = INK;
    ctx.fill();
    roundRect(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = line;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  const font = (size, weight = 700) => `${weight} ${size}px ${FONT}`;
  function text(str, x, y, size, color = INK, align = 'center', maxW = 0) {
    ctx.font = font(size);
    if (maxW) {
      const w = ctx.measureText(str).width;
      if (w > maxW) { size = Math.max(8, (size * maxW) / w); ctx.font = font(size); }
    }
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y + size * 0.05);
  }
  function wrap(str, maxW, size) {
    ctx.font = font(size);
    const lines = [];
    let line = '';
    for (const w of str.split(' ')) {
      const next = line ? `${line} ${w}` : w;
      if (line && ctx.measureText(next).width > maxW) { lines.push(line); line = w; } else line = next;
    }
    if (line) lines.push(line);
    return lines;
  }
  function art(name, x, y, size, opts = {}) {
    ctx.save();
    ctx.translate(x, y);
    if (opts.rot) ctx.rotate(opts.rot);
    TS_ART.draw(ctx, name, size, Object.assign({ dpr }, opts));
    ctx.restore();
  }
  function button(x, y, w, h, action, fill, r = 14) {
    S.buttons.push({ x, y, w, h: h + 4, action });
    sticker(x, y, w, h, r, fill);
  }
  function icon(kind, x, y, s) {   // small line icons for the top bar
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s / 24, s / 24);
    ctx.lineWidth = 3; ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = ctx.fillStyle = INK;
    const p = new Path2D({
      grid: 'M-8 -8h6v6h-6zM2 -8h6v6h-6zM-8 2h6v6h-6zM2 2h6v6h-6z',
      again: 'M7 -5A9 9 0 1 0 9 2M8 -11V-4H1',
      left: 'M4 -8L-4 0L4 8', right: 'M-4 -8L4 0L-4 8',
      sound: 'M-10 -3H-6L0 -8V8L-6 3H-10ZM4 -4Q7 0 4 4M7 -8Q13 0 7 8',
      mute: 'M-10 -3H-6L0 -8V8L-6 3H-10ZM4 -4L11 4M11 -4L4 4',
      play: 'M-6 -9L9 0L-6 9Z', x: 'M-7 -7L7 7M7 -7L-7 7',
    }[kind]);
    if (kind === 'play') ctx.fill(p);
    ctx.stroke(p);
    ctx.restore();
  }

  function drawObj(o) {
    if (o.hidden) return;
    const p = toPx(o), size = o.s * PA.m;
    let dx = 0, k = 1;
    if (o.shakeT != null && S.time - o.shakeT < 0.4) dx = Math.sin((S.time - o.shakeT) * 50) * Math.min(12, size * 0.1);
    if (o.popT != null && S.time - o.popT < 0.3) k = 1 + 0.2 * Math.sin(((S.time - o.popT) / 0.3) * Math.PI);
    if (S.drag && S.drag.o === o && S.drag.moved && !o.flat) k *= 1.08;
    ctx.save();
    ctx.globalAlpha = o.alpha;
    ctx.translate(p.x + dx, p.y);
    if (o.rot) ctx.rotate(o.rot);
    ctx.scale(o.flipX ? -k : k, k);
    if (o.kind === 'art') {
      if (o.back) { ctx.fillStyle = o.back; ctx.beginPath(); ctx.arc(0, 0, size * 0.52, 0, 7); ctx.fill(); }
      TS_ART.draw(ctx, o.art, size, { dpr, sil: o.sil, color: o.color });
    } else if (o.kind === 'text') {
      text(tr(o.text), 0, 0, size, o.color || (S.bg && S.bg[2] ? '#fff' : INK));
    } else if (o.kind === 'button' || o.kind === 'tile') {
      const w = o.w * PA.m, h = o.h * PA.m, tile = o.kind === 'tile';
      sticker(-w / 2, -h / 2, w, h, Math.min(w, h) * 0.24, o.color || (tile ? C.white : C.blue), Math.max(2, h * 0.06), Math.max(2, PA.m * 0.008));
      if (o.face) TS_ART.draw(ctx, o.face, Math.min(w, h) * 0.8, { dpr });
      else text(tr(o.label), 0, 0, Math.min(h * 0.5, w * 0.6), o.textColor || (tile ? INK : '#fff'), 'center', w * 0.88);
    } else if (o.kind === 'custom') {
      ctx.lineCap = ctx.lineJoin = 'round';
      o.draw(ctx, { m: PA.m, w: (o.w || o.s) * PA.m, h: (o.h || o.s) * PA.m, t: S.time, state: S.state, o, INK, dpr, sticker, text });
    }
    ctx.restore();
  }

  // The question may hold pictures or words you can pick up: "{id}" is the object with that id.
  function drawQuestion() {
    const ink = S.bg && S.bg[2] ? '#fff' : INK;
    const words = tr(S.q).split(' ').filter(Boolean);
    const objOf = (w) => { const m = /^\{(\w+)\}$/.exec(w); return m ? m[1] : null; };
    let size = Math.min(wide ? 32 : 30, Q.w * 0.078), lines;
    for (; ; size -= 1) {
      ctx.font = font(size);
      const gap = size * 0.28;
      lines = [];
      let line = { items: [], w: 0 };
      for (const w of words) {
        const id = objOf(w);
        const ww = id ? size * 1.7 : ctx.measureText(w).width;
        if (line.items.length && line.w + gap + ww > Q.w) { lines.push(line); line = { items: [], w: 0 }; }
        line.items.push({ w, id, ww });
        line.w += (line.items.length > 1 ? gap : 0) + ww;
      }
      lines.push(line);
      if ((lines.length * size * 1.28 <= Q.h - 4 && lines.every((x) => x.w <= Q.w)) || size <= 13) break;
    }
    const lh = size * 1.28;
    let y = Q.y + (Q.h - lh * lines.length) / 2 + lh / 2;
    for (const line of lines) {
      let x = Q.x + (Q.w - line.w) / 2;
      for (const it of line.items) {
        if (it.id) {
          const o = L.get(it.id);
          if (o && o.anchor === 'q') {
            o.x = (x + it.ww / 2 - PA.x) / PA.m;
            o.y = (y - PA.y) / PA.m;
            o.x0 = o.x; o.y0 = o.y; o.home = 'q';
            if (o.kind === 'text') o.s = size / PA.m; else o.s = (size * 1.5) / PA.m;
          } else if (o && o.home === 'q' && o.big) o.s = o.big;
        } else text(it.w, x, y, size, ink, 'left');
        x += it.ww + size * 0.28;
      }
      y += lh;
    }
  }

  function drawBar() {
    const s = BAR.h, y = BAR.y;
    button(BAR.x, y, s, s, openLevels, C.white, 11);
    icon('grid', BAR.x + s / 2, y + s / 2, 22);
    let x = BAR.x + BAR.w - s;
    if (Platform.canMute) {
      button(x, y, s, s, toggleMute, C.white, 11);
      icon(S.mute ? 'mute' : 'sound', x + s / 2 - 1, y + s / 2, 22);
      x -= s + 8;
    }
    button(x, y, s, s, () => loadLevel(S.level), C.white, 11);
    icon('again', x + s / 2, y + s / 2, 22);
    const mid = (BAR.x + s + x) / 2;
    text(`${T.level} ${S.level}`, mid, y + s / 2, 18, S.bg && S.bg[2] ? '#fff' : INK, 'center', x - BAR.x - s - 12);
  }

  function rewardButton(x, w, label, free, action, fill, picture) {
    button(x, FOOT.y, w, FOOT.h, action, fill);
    const k = FOOT.h / 52, y = FOOT.y, tx = x + 48 * k, tw = w - 56 * k;
    if (picture) art(picture, x + 27 * k, y + 26 * k, 34 * k); else icon('right', x + 27 * k, y + 26 * k, 26 * k);
    text(label, tx, y + (free ? 26 : 17) * k, Math.max(14, 17 * k), INK, 'left', tw);
    if (!free) text(T.watch, tx, y + 37 * k, Math.max(11, 13 * k), INK, 'left', tw);
  }
  function drawFooter() {
    const gap = 10, w = Math.min(190, (FOOT.w - gap) / 2), x = FOOT.x + (FOOT.w - w * 2 - gap) / 2;
    rewardButton(x, w, T.hint, hintIsFree(), onHint, C.gold, 'bulb');
    if (S.level < TOTAL) rewardButton(x + w + gap, w, T.skip, !Platform.rewardLabel(), onSkip, C.white, null);
  }

  function shade() {
    ctx.fillStyle = 'rgba(43,35,80,0.55)';
    ctx.fillRect(0, 0, W, H);
    S.buttons = [{ x: 0, y: 0, w: W, h: H, action: null }];   // nothing behind a card can be pressed
  }
  function star(x, y, r, on) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? r * 0.46 : r;
      ctx.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
    }
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(1.5, r * 0.16);
    ctx.fillStyle = on ? C.gold : '#ddd8ee';
    ctx.strokeStyle = INK;
    ctx.fill(); ctx.stroke();
  }
  function card(title, body, label, action, fill, stars) {
    shade();
    const w = Math.min(350, W - 24);
    const lines = body ? wrap(body, w - 44, 18) : [];
    const h = 84 + (stars != null ? 52 : 0) + lines.length * 24 + 74;
    const x = (W - w) / 2, y = Math.max(8, (H - h) / 2);
    sticker(x, y, w, h, 22, '#fffaf0', 6, 3.5);
    text(title, W / 2, y + 40, 28, INK, 'center', w - 40);
    let ty = y + 74;
    if (stars != null) { for (let i = 0; i < 3; i++) star(W / 2 + (i - 1) * 50, ty + 14, i === 1 ? 23 : 19, i < stars); ty += 54; }
    lines.forEach((l, i) => text(l, W / 2, ty + 12 + i * 24, 18));
    button(W / 2 - 84, y + h - 66, 168, 48, action, fill);
    text(label, W / 2, y + h - 42, 20, '#fff', 'center', 150);
  }

  function drawToast() {
    if (S.time > S.toastUntil || !S.toast) return;
    ctx.globalAlpha = Math.min(1, (S.toastUntil - S.time) * 3);
    ctx.font = font(16);
    const w = Math.min(TOAST.w, ctx.measureText(S.toast).width + 34), x = TOAST.x + (TOAST.w - w) / 2;
    roundRect(x, TOAST.y, w, 34, 17);
    ctx.fillStyle = INK;
    ctx.fill();
    text(S.toast, x + w / 2, TOAST.y + 17, 16, '#fff', 'center', w - 20);
    ctx.globalAlpha = 1;
  }

  // A hand shows how to play on the first levels, until the player touches something.
  function drawCoach() {
    const g = S.def.coach;
    if (!g || S.touched || S.time - S.start < 1.2) return;
    const o = L.get(g.id);
    if (!o) return;
    const k = (S.time * 0.6) % 1, p = toPx({ x: o.x + (g.dx || 0) * k, y: o.y + (g.dy || 0) * k });
    ctx.globalAlpha = 1 - Math.max(0, k - 0.75) * 4;
    art('hand', p.x + PA.m * 0.05, p.y + PA.m * 0.09 + (g.dx || g.dy ? 0 : Math.sin(k * 6.28) * 6), PA.m * 0.16);
    ctx.globalAlpha = 1;
  }

  function burst() {
    const colors = [C.red, C.blue, C.gold, C.green, C.violet];
    for (let i = 0; i < 70; i++) {
      S.bits.push({ x: W / 2, y: H * 0.4, vx: (Math.random() - 0.5) * 560, vy: -Math.random() * 520 - 120, c: colors[i % 5], life: 1.4 + Math.random(), s: 5 + Math.random() * 6, a: Math.random() * 6 });
    }
  }
  function drawBits(dt) {
    S.bits = S.bits.filter((p) => (p.life -= dt) > 0);
    for (const p of S.bits) {
      p.vy += 700 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += dt * 6;
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life);
      ctx.translate(p.x, p.y); ctx.rotate(p.a);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.66);
      ctx.restore();
    }
  }

  function logo(cx, cy, w) {   // THINK stands up, SIDEWAYS leans over
    ctx.save();
    ctx.translate(cx, cy);
    const s = w / 7.2;
    text('THINK', -s * 0.4, -s * 0.75, s * 1.5, INK);
    ctx.rotate(-0.07);
    sticker(-w / 2, s * 0.05, w, s * 1.45, s * 0.3, C.red, s * 0.12);
    // The first and last S lie on their side; the others only wobble.
    const letters = [...'SIDEWAYS'], turn = [-Math.PI / 2, 0.1, -0.1, 0.12, -0.08, 0.12, -0.1, -Math.PI / 2], size = s * 1.08, gap = size * 0.09;
    ctx.font = font(size);
    const widths = letters.map((ch, i) => (Math.abs(turn[i]) > 1 ? size * 0.72 : ctx.measureText(ch).width));
    let x = -(widths.reduce((p, q) => p + q) + gap * 7) / 2;
    letters.forEach((ch, i) => {
      ctx.save();
      ctx.translate(x + widths[i] / 2, s * 0.78);
      ctx.rotate(turn[i]);
      text(ch, 0, 0, size, '#fff');
      ctx.restore();
      x += widths[i] + gap;
    });
    ctx.restore();
  }

  function drawHome() {
    const w = Math.min(W * 0.82, H * 0.62, 460), cy = H * 0.35;
    art('mascot', W / 2 + w * 0.33, cy - w * 0.24, w * 0.3, { rot: Math.PI / 2 + Math.sin(S.time * 2) * 0.1 });
    logo(W / 2, cy, w);
    text(T.tag, W / 2, cy + w * 0.36, Math.min(18, Math.max(12, w * 0.05)), INK, 'center', W - 24);
    const bw = Math.min(240, W * 0.66), by = Math.min(H - 126, cy + w * 0.36 + 34);
    button(W / 2 - bw / 2, by, bw, 56, () => loadLevel(S.level), C.green, 18);
    text(`${T.play}  ·  ${T.level} ${S.level}`, W / 2, by + 28, 22, '#fff', 'center', bw - 24);
    button(W / 2 - bw / 2, by + 68, bw - 56, 44, openLevels, C.white);
    text(T.levels, W / 2 - 28, by + 90, 18, INK, 'center', bw - 70);
    if (Platform.canMute) {
      button(W / 2 + bw / 2 - 46, by + 68, 46, 44, toggleMute, C.white);
      icon(S.mute ? 'mute' : 'sound', W / 2 + bw / 2 - 24, by + 90, 24);
    }
  }

  function drawLevels() {
    const pages = Math.ceil(TOTAL / PER_PAGE), first = S.page * PER_PAGE;
    text(T.levels, W / 2, 30, 24, INK, 'center', W - 130);
    button(W - 54, 8, 42, 42, () => { if (S.def) S.screen = 'play'; else S.screen = 'home'; }, C.white, 11);
    icon('x', W - 33, 29, 22);
    star(26, 28, 13, true);
    text(String(S.stars.reduce((a, b) => a + (b || 0), 0)), 44, 29, 17, INK, 'left');
    const top = 60, bottom = H - 66;
    const fit = (c) => Math.min((W - 24) / c, (bottom - top) / Math.ceil(PER_PAGE / c), 92);
    const cols = [5, 7, 9].reduce((a, b) => (fit(b) > fit(a) + 1 ? b : a)), rows = Math.ceil(PER_PAGE / cols), cell = fit(cols);
    const gx = (W - cell * cols) / 2, gy = top + (bottom - top - cell * rows) / 2;
    for (let i = 0; i < PER_PAGE && first + i < TOTAL; i++) {
      const n = first + i + 1, open = n <= S.open, st = S.stars[n - 1] || 0;
      const x = gx + (i % cols) * cell + 4, y = gy + Math.floor(i / cols) * cell + 3, s = cell - 10;
      button(x, y, s, s, open ? () => loadLevel(n) : null, !open ? '#d9d4ea' : n === S.level ? C.gold : C.white, s * 0.24);
      if (!open) { art('lock', x + s / 2, y + s / 2, s * 0.5); continue; }
      text(String(n), x + s / 2, y + s * 0.4, s * 0.36);
      for (let j = 0; j < 3; j++) star(x + s / 2 + (j - 1) * s * 0.26, y + s * 0.76, s * 0.115, j < st);
    }
    const y = H - 58;
    const flip = (d) => () => { S.page = (S.page + d + pages) % pages; };
    button(W / 2 - 122, y, 52, 44, flip(-1), C.white); icon('left', W / 2 - 96, y + 22, 24);
    button(W / 2 + 70, y, 52, 44, flip(1), C.white); icon('right', W / 2 + 96, y + 22, 24);
    text(`${first + 1} – ${Math.min(TOTAL, first + PER_PAGE)}`, W / 2, y + 22, 18);
  }

  // ---------- Main loop ----------
  let raf = 0, last = 0;
  function tick(dt) {
    S.time += dt;
    if (S.screen !== 'play' || S.hintOpen) return;
    const due = S.timers.filter((t) => t.at <= S.time);
    S.timers = S.timers.filter((t) => t.at > S.time);
    due.forEach((t) => t.fn());
    if (S.update && !S.won) S.update(L, dt);
  }
  function render(dt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    S.buttons = [];
    drawPaper();
    if (S.screen === 'home') drawHome();
    else if (S.screen === 'levels') drawLevels();
    else {
      drawBar();
      drawQuestion();
      [...S.objs].sort((a, b) => a.z - b.z).forEach(drawObj);
      drawFooter();
      drawCoach();
      drawToast();
      if (S.hintOpen) card(T.hint, tr(S.def.hint), T.close, () => { S.hintOpen = false; }, C.blue);
      if (S.won) {
        const end = S.level === TOTAL;
        card(end ? T.allDone : T.correct, end ? T.allDoneText : S.winMsg, end ? T.levels : T.next, onNext, C.green, S.wonStars);
      }
    }
    drawBits(dt);
  }
  function frame(now) {
    raf = 0;
    if (S.paused) return;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (!S.adShowing) tick(dt);
    render(dt);
    raf = requestAnimationFrame(frame);
  }
  function startLoop() { if (!raf && !S.paused) { last = 0; raf = requestAnimationFrame(frame); } }

  // ---------- Start ----------
  async function boot() {
    await Platform.init();                 // nothing of the game is drawn before this
    Platform.progress(20);
    lang = String(Platform.language).toLowerCase().startsWith('hi') ? 'hi' : 'en';
    const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    const params = new URLSearchParams(local ? location.search : '');   // ?level=7&lang=hi, only while developing
    if (params.get('lang')) lang = params.get('lang') === 'hi' ? 'hi' : 'en';
    T = STRINGS[lang];
    document.documentElement.lang = lang;
    resize();
    drawPaper();
    text(T.loading, W / 2, H / 2, 20);
    Platform.firstFrame();
    restore(await Platform.load());        // always load before the first save
    Platform.progress(60);
    try { await Promise.race([document.fonts.load(font(20), 'Think'), new Promise((r) => setTimeout(r, 1500))]); } catch (e) { /* system font */ }
    Platform.progress(90);

    Platform.listen({
      pause(on) {
        S.paused = on;
        if (on) { if (S.drag) onCancel({ pointerId: S.drag.id }); cancelAnimationFrame(raf); raf = 0; }
        Sound.sync();
        startLoop();
      },
      audio(on) { Sound.host = on; Sound.sync(); },
    });
    window.addEventListener('resize', () => { resize(); if (S.ready && !S.paused) render(0); });
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && Platform.escCloses && S.hintOpen) S.hintOpen = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);

    const n = parseInt(params.get('level'), 10);
    if (n) { S.open = Math.max(S.open, Math.min(n, TOTAL)); loadLevel(n); }
    S.ready = true;
    render(0);
    startLoop();
    Platform.progress(100);
    Platform.ready();
    Sound.loadAll();
    if (local) window.__TS = { S, PA, Q, L, T: () => T, loadLevel, tick, render, resize, topObjectAt, toPx, hitBox, onDown, onMove, onUp, Sound, setLang(x) { lang = x; T = STRINGS[x]; }, levels: LEVELS };
  }
  boot().catch((e) => { console.error(e); Platform.error(); });
})();
