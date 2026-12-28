// Host platforms. Website: everything here is a no-op. YouTube Playables: window.ytgame.
// Playgama build (vite --mode playgama): the Playgama Bridge, loaded by index.html before the game.
import { PLAYGAMA, storage, useBackend } from './storage.js';

const KEYS = ['skyhop-v1', 'skyhop-muted'];
const yt = () => window.ytgame;
let pg = null;
let shown = false;
let ready = false;
let timer = 0;

const quiet = (f) => {
  try {
    return Promise.resolve(f()).catch(() => {});
  } catch {
    return Promise.resolve();
  }
};

// Runs before anything else of the game is drawn. Loads the save and decides touch controls.
export async function init() {
  let touch = matchMedia('(pointer:coarse)').matches;
  if (PLAYGAMA) {
    const b = window.bridge;
    try {
      await b.initialize();
      pg = b;
    } catch (e) {
      console.warn('Playgama Bridge did not start; playing without saves', e);
    }
    if (pg) {
      void pg.platform.language; // the game is English only; the Bridge asks for it to be read here
      try {
        const type = pg.device.type;
        if (type) touch = type === 'mobile' || type === 'tablet';
      } catch { /* keep the guess */ }
      progress(10);
      let vals = [];
      try {
        vals = (await pg.storage.get(KEYS)) ?? [];
      } catch { /* start fresh */ }
      // All keys changed close together go to the Bridge in one call.
      const pending = new Map();
      let t = 0;
      useBackend(Object.fromEntries(KEYS.map((k, i) => [k, vals[i]])), (k, v) => {
        pending.set(k, v);
        clearTimeout(t);
        t = setTimeout(() => {
          const ks = [...pending.keys()];
          const vs = ks.map((x) => pending.get(x));
          pending.clear();
          quiet(() => pg.storage.set(ks, vs));
        }, 400);
      });
      progress(25);
    } else useBackend({}, null);
  } else if (yt()) {
    try {
      const s = await yt().game.loadData();
      if (s) storage.set(KEYS[0], s);
    } catch { /* fall back to the local save */ }
  }
  document.body.classList.toggle('touch', touch);
}

export const progress = (p) => pg && quiet(() => pg.setGameLoadingProgress(Math.round(p)));

export function pushSave(text) {
  if (!yt() || PLAYGAMA) return;
  clearTimeout(timer);
  timer = setTimeout(() => yt().game.saveData(text)?.catch?.(() => {}), 800);
}
export function firstFrame() {
  if (shown) return;
  shown = true;
  progress(100);
  if (!PLAYGAMA) yt()?.game.firstFrameReady();
}
export function gameReady() {
  if (ready || !shown) return;
  ready = true;
  if (pg) quiet(() => pg.platform.sendMessage('game_ready'));
  else if (!PLAYGAMA) yt()?.game.gameReady();
}
export const sendScore = (value) => !PLAYGAMA && yt()?.engagement?.sendScore({ value })?.catch?.(() => {});

// pause(on): the host wants the game and its sound stopped (tab hidden, ad open...).
// audio(on): the host allows sound.
export function connect({ pause, audio }) {
  if (pg) {
    let host = false;
    let ad = false;
    const apply = () => pause(host || ad);
    const E = pg.EVENT_NAME;
    pg.platform.on(E.PAUSE_STATE_CHANGED, (p) => {
      host = !!p;
      apply();
    });
    // Only an ad on screen holds the game. 'loading' also fires for the preload at start-up and can
    // last long, so it must not freeze play; the Bridge sends PAUSE_STATE_CHANGED for ads as well.
    pg.advertisement.on(E.INTERSTITIAL_STATE_CHANGED, (s) => {
      ad = s === 'opened';
      apply();
    });
    ad = pg.advertisement.interstitialState === 'opened';
    apply();
    audio(pg.platform.isAudioEnabled !== false);
    pg.platform.on(E.AUDIO_STATE_CHANGED, (on) => audio(!!on));
    return;
  }
  const s = !PLAYGAMA && yt()?.system;
  if (!s) return;
  s.onPause(() => pause(true));
  s.onResume(() => pause(false));
  audio(s.isAudioEnabled());
  s.onAudioEnabledChange(audio);
}

// End of a run (finish or fall): a natural break for an interstitial. The Bridge decides how often.
export function runEnd(kind, levelId) {
  if (!pg || (kind === 'career' && levelId <= 2)) return; // the first two levels stay ad-free
  if (pg.advertisement.isInterstitialSupported) quiet(() => pg.advertisement.showInterstitial());
}
