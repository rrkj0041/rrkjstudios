// Keyboard, touch buttons and gamepad.
export class Input {
  keys = new Set();
  touch = new Map(); // pointerId -> button
  constructor() {
    addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && !(e.target instanceof HTMLButtonElement)) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    // A key held while the window loses focus never sends keyup.
    addEventListener('blur', () => this.clear());
    for (const id of ['left', 'right', 'gas', 'brake', 'boost']) {
      const el = document.getElementById(id);
      const off = (e) => {
        this.touch.delete(e.pointerId);
        el.classList.toggle('on', [...this.touch.values()].includes(id));
      };
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.touch.set(e.pointerId, id);
        el.classList.add('on');
      });
      for (const t of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(t, off);
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    }
  }
  clear() {
    this.keys.clear();
    this.touch.clear();
    document.querySelectorAll('.pedal.on').forEach((e) => e.classList.remove('on'));
  }
  read() {
    const held = [...this.touch.values()];
    const down = (id, ...codes) => held.includes(id) || codes.some((c) => this.keys.has(c));
    const pad = [...(navigator.getGamepads?.() ?? [])].find((p) => p?.connected);
    const axis = pad && Math.abs(pad.axes[0]) > 0.25 ? pad.axes[0] : 0;
    const btn = (i) => (pad?.buttons[i]?.value ?? 0) > 0.3;
    const gas = down('gas', 'KeyW', 'ArrowUp') || btn(7);
    const brake = down('brake', 'KeyS', 'ArrowDown') || btn(6);
    const steer = (down('right', 'KeyD', 'ArrowRight') ? 1 : 0) - (down('left', 'KeyA', 'ArrowLeft') ? 1 : 0);
    return { steer: steer || axis, gas: +gas, brake: +brake, boost: down('boost', 'Space', 'ShiftLeft', 'ShiftRight') || btn(0), tilt: +brake - +gas };
  }
}
