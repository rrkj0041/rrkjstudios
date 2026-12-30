// Think Sideways — where the game runs. One game, three homes, chosen by <html data-build="...">:
//   youtube   YouTube Playables SDK: cloud save, YouTube ads, YouTube's own sound switch.
//             Opened outside YouTube (GitHub Pages, localhost) it shows a stand-in ad and saves in memory.
//   playgama  Playgama Bridge SDK: storage, ads, pause, sound and language all come from the Bridge.
//   web       rrkjstudios.com: no ads, hints are free, progress stays in this browser.
'use strict';

const Platform = (() => {
  const kind = document.documentElement.dataset.build || 'web';
  const KEY = 'think-sideways';
  const quiet = (fn, fallback) => {
    try {
      const v = fn();
      return v && v.catch ? v.catch(() => fallback) : v;
    } catch (e) { return fallback; }
  };
  const nothing = () => {};
  let cb = { pause: nothing, audio: nothing };

  // ---------- rrkjstudios.com ----------
  const web = {
    canMute: true, escCloses: true, language: 'en',
    async init() { this.language = navigator.language || 'en'; },
    async load() { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } },
    save(text) { try { localStorage.setItem(KEY, text); } catch (e) { /* private mode: play on */ } },
    connect() { document.addEventListener('visibilitychange', () => cb.pause(document.hidden)); },
    rewardLabel: () => false,
    rewarded: async () => true,
    interstitial: async () => {},
  };

  // ---------- YouTube Playables ----------
  const yt = window.ytgame;
  const inYT = !!(yt && yt.IN_PLAYABLES_ENV);
  let memorySave = '';
  function fakeAd(title) {   // local stand-in for an ad
    return new Promise((resolve) => {
      const box = document.getElementById('fake-ad'), count = document.getElementById('fake-ad-count');
      document.getElementById('fake-ad-title').textContent = title;
      let n = 2;
      count.textContent = n;
      box.hidden = false;
      const timer = setInterval(() => {
        count.textContent = --n;
        if (n <= 0) { clearInterval(timer); box.hidden = true; resolve(true); }
      }, 700);
    });
  }
  const youtube = {
    canMute: !inYT, escCloses: true, language: 'en',
    async init() {
      this.language = inYT ? (await quiet(() => yt.system.getLanguage(), 'en')) || 'en' : navigator.language || 'en';
    },
    firstFrame() { if (yt) quiet(() => yt.game.firstFrameReady()); },
    ready() { if (yt) quiet(() => yt.game.gameReady()); },
    async load() { return inYT ? (await quiet(() => yt.game.loadData(), '')) || '' : memorySave; },
    save(text) { if (inYT) quiet(() => yt.game.saveData(text)); else memorySave = text; },
    connect() {
      if (!yt) return;
      quiet(() => yt.system.onPause(() => cb.pause(true)));
      quiet(() => yt.system.onResume(() => cb.pause(false)));
      cb.audio(quiet(() => yt.system.isAudioEnabled(), true) !== false);
      quiet(() => yt.system.onAudioEnabledChange((on) => cb.audio(on)));
    },
    score(value) { if (inYT) quiet(() => yt.engagement.sendScore({ value })); },
    rewardLabel: () => true,
    async rewarded(id) {
      if (!inYT) return fakeAd('Rewarded ad');
      return !!(await quiet(() => yt.ads.requestRewardedAd(id), false));
    },
    wins: 0,
    async interstitial() {
      if (++this.wins % 3) return;   // after every third solved level
      if (!inYT) { await fakeAd('Interstitial ad'); return; }
      await quiet(() => yt.ads.requestInterstitialAd());
    },
    error() { if (inYT) quiet(() => yt.health.logError()); },
  };

  // ---------- Playgama ----------
  let pg = null;
  // Shows an ad and waits until it is over. Resolves true only when the reward was earned.
  function bridgeAd(eventName, show) {
    return new Promise((resolve) => {
      let earned = false, opened = false, over = false;
      const done = (v) => {
        if (over) return;
        over = true;
        clearTimeout(timer);
        quiet(() => pg.advertisement.off(eventName, onState));
        resolve(v);
      };
      const onState = (state) => {
        if (state === 'opened') opened = true;
        else if (state === 'rewarded') earned = true;   // the only state that grants a reward
        else if (state === 'closed') done(earned);
        else if (state === 'failed') done(false);
      };
      // If the ad never opens the game must go on.
      const timer = setTimeout(() => { if (!opened) done(false); }, 12000);
      pg.advertisement.on(eventName, onState);
      try {
        const p = show();
        if (p && p.catch) p.catch(() => done(false));
      } catch (e) { done(false); }
    });
  }
  const playgama = {
    canMute: true, escCloses: false, language: 'en',
    async init() {
      try {
        await window.bridge.initialize();
        pg = window.bridge;
        this.language = pg.platform.language || 'en';
      } catch (e) { console.warn('Playgama Bridge did not start; playing without saves'); }
    },
    progress(p) { if (pg) quiet(() => pg.setGameLoadingProgress(Math.round(p))); },
    ready() { if (pg) quiet(() => pg.platform.sendMessage('game_ready')); },
    async load() {
      if (!pg) return '';
      const v = await quiet(() => pg.storage.get([KEY]), null);
      const first = v && v[0];
      return first ? (typeof first === 'string' ? first : JSON.stringify(first)) : '';
    },
    save(text) { if (pg) quiet(() => pg.storage.set([KEY], [text])); },
    connect() {
      if (!pg) return;
      pg.platform.on(pg.EVENT_NAME.PAUSE_STATE_CHANGED, (p) => cb.pause(!!p));
      cb.audio(pg.platform.isAudioEnabled !== false);
      pg.platform.on(pg.EVENT_NAME.AUDIO_STATE_CHANGED, (on) => cb.audio(!!on));
    },
    message(name, level) { if (pg) quiet(() => pg.platform.sendMessage(name, { world: 'main', level: String(level) })); },
    rewardLabel: () => !!(pg && pg.advertisement.isRewardedSupported),
    async rewarded(id) {
      if (!this.rewardLabel()) return true;   // no ads on this platform: the hint is simply free
      return bridgeAd(pg.EVENT_NAME.REWARDED_STATE_CHANGED, () => pg.advertisement.showRewarded(id));
    },
    async interstitial(level) {
      if (!pg || level < 3 || !pg.advertisement.isInterstitialSupported) return;   // the first levels stay ad-free
      await bridgeAd(pg.EVENT_NAME.INTERSTITIAL_STATE_CHANGED, () => pg.advertisement.showInterstitial('level_completed'));
    },
  };

  const base = {
    progress: nothing, firstFrame: nothing, ready: nothing, message: nothing, score: nothing, error: nothing,
    listen(callbacks) { cb = callbacks; this.connect(); },
  };
  return Object.assign({}, base, { web, youtube, playgama }[kind], { kind });
})();
