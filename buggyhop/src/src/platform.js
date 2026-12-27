// YouTube Playables bridge (window.ytgame). Everything is a no-op on the normal website.
// The Playgama shell provides the same interface.
const yt = () => window.ytgame;
let shown = false;
let ready = false;
let timer = 0;

export async function pullSave(key) {
  try {
    const s = await yt()?.game.loadData();
    if (s) localStorage.setItem(key, s);
  } catch { /* fall back to the local save */ }
}
export function pushSave(text) {
  if (!yt()) return;
  clearTimeout(timer);
  timer = setTimeout(() => yt().game.saveData(text)?.catch?.(() => {}), 800);
}
export function firstFrame() {
  if (shown) return;
  shown = true;
  yt()?.game.firstFrameReady();
}
export function gameReady() {
  if (ready || !shown) return;
  ready = true;
  yt()?.game.gameReady();
}
export const sendScore = (value) => yt()?.engagement?.sendScore({ value })?.catch?.(() => {});
export function connect({ pause, audio }) {
  const s = yt()?.system;
  if (!s) return;
  s.onPause(() => pause(true));
  s.onResume(() => pause(false));
  audio(s.isAudioEnabled());
  s.onAudioEnabledChange(audio);
}
