// Menus and cards. Talks to the game only through the callbacks passed to createUI.
import * as audio from './audio.js';
import { LEVELS, WORLDS } from './levels.js';
import * as store from './save.js';
import { THEMES } from './themes.js';

export const $ = (id) => document.getElementById(id);
const SCREENS = ['home', 'levels', 'garage', 'panel', 'pause', 'result'];

export function el(tag, cls, ...kids) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  n.append(...kids.filter((k) => k != null));
  return n;
}
export function icon(name, cls) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  if (cls) s.setAttribute('class', cls);
  const u = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  u.setAttribute('href', `#i-${name}`);
  s.append(u);
  return s;
}
const price = (n) => el('span', 'price', icon('coin'), String(n));
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

export function createUI(save, game) {
  const click = (node, fn) => node.addEventListener('click', () => {
    audio.unlock();
    audio.sfx.click();
    fn();
  });
  const ui = { screen: null };

  ui.show = (name) => {
    ui.screen = name;
    if (!name) document.activeElement?.blur(); // or Space, the boost key, would press the last clicked button
    for (const s of SCREENS) $(s).hidden = s !== name;
    for (const w of document.querySelectorAll('.wallet')) {
      w.replaceChildren(el('div', 'chip', icon('star', 'st'), el('b', '', String(store.starCount()))), el('div', 'chip', icon('coin'), el('b', '', String(save.coins))));
    }
  };
  const nextLevel = () => LEVELS.find((l) => store.unlocked(l.id) && !(save.stars[l.id] > 0)) ?? LEVELS[LEVELS.length - 1];

  // ---- Home ----
  ui.home = () => {
    ui.show('home');
    const n = nextLevel();
    $('playsub').textContent = `Level ${n.id} · ${n.name}`;
    $('dailydot').hidden = store.dailyIndex() < 0;
    $('tasksdot').hidden = !store.tasksToday().some((t) => !t.claimed && t.progress >= store.taskById(t.id).target);
    game.showcase(n);
  };
  click($('playbtn'), () => game.play(nextLevel().id));
  click($('levelsbtn'), () => ui.levels());
  click($('garagebtn'), () => ui.garage());
  click($('dailybtn'), () => ui.daily());
  click($('tasksbtn'), () => ui.tasks());
  click($('chbtn'), () => ui.challenges());
  click($('roambtn'), () => game.roam());
  click($('settingsbtn'), () => ui.settings());
  for (const b of document.querySelectorAll('[data-home]')) click(b, () => ui.home());

  // ---- Levels ----
  ui.levels = (worldId = nextLevel().biome) => {
    ui.show('levels');
    const next = nextLevel().id;
    $('tabs').replaceChildren(...WORLDS.map((w) => {
      const mine = LEVELS.filter((l) => l.biome === w.id);
      const got = mine.reduce((n, l) => n + (save.stars[l.id] ?? 0), 0);
      const open = store.unlocked(mine[0].id);
      const t = el('button', `tab${w.id === worldId ? ' on' : ''}`, w.name, el('small', '', icon(open ? 'star' : 'lock'), open ? `${got}/${mine.length * 3}` : `Level ${mine[0].id}`));
      t.style.setProperty('--a', THEMES[w.id].ui[0]);
      t.style.setProperty('--b', THEMES[w.id].ui[1]);
      click(t, () => ui.levels(w.id));
      return t;
    }));
    $('tabs').querySelector('.on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
    $('grid').replaceChildren(...LEVELS.filter((l) => l.biome === worldId).map((l) => {
      const open = store.unlocked(l.id);
      const stars = save.stars[l.id] ?? 0;
      const b = el('button', `lv${l.id === next ? ' next' : ''}`, el('b', '', String(l.id)),
        open ? el('span', 'st', ...[0, 1, 2].map((i) => icon('star', i < stars ? '' : 'off'))) : icon('lock'));
      b.style.setProperty('--a', THEMES[worldId].ui[0]);
      b.style.setProperty('--b', THEMES[worldId].ui[1]);
      b.disabled = !open;
      b.setAttribute('aria-label', open ? `Level ${l.id}, ${stars} of 3 stars` : `Level ${l.id}, locked`);
      click(b, () => game.play(l.id));
      return b;
    }));
  };

  // ---- Garage ---- (looking at a car you do not own yet is allowed; driving it is not)
  let viewing = save.selected;
  ui.garage = (id = save.selected) => {
    viewing = id;
    ui.show('garage');
    const car = store.carById(viewing);
    const owned = save.owned.includes(car.id);
    const paint = save.paint[car.id] ?? store.PAINTS[0];
    game.preview(car, paint);
    $('carname').textContent = car.name;
    const buy = $('carbuy');
    buy.hidden = owned;
    buy.replaceChildren('Buy', price(car.price));
    buy.disabled = save.coins < car.price;
    const up = store.upgradesOf(car.id);
    $('upg').replaceChildren(...store.UPGRADES.map((k) => {
      const cost = store.upgradeCost(up[k]);
      const max = up[k] >= store.MAX_UPGRADE;
      const b = el('button', 'btn small', max ? 'Max' : price(cost));
      b.disabled = max || !owned || save.coins < cost;
      b.setAttribute('aria-label', `Upgrade ${k}`);
      click(b, () => {
        store.buyUpgrade(car.id, k);
        ui.garage(viewing);
      });
      return el('div', 'up', k, el('div', 'pips', ...Array.from({ length: store.MAX_UPGRADE }, (_, i) => el('i', i < up[k] ? 'on' : ''))), b);
    }));
    $('paints').replaceChildren(...store.PAINTS.map((c) => {
      const b = el('button', c === paint ? 'on' : '');
      b.style.background = hex(c);
      b.setAttribute('aria-label', `Paint ${hex(c)}`);
      click(b, () => {
        save.paint[car.id] = c;
        store.persist();
        ui.garage(viewing);
      });
      return b;
    }));
    $('cars').replaceChildren(...store.CARS.map((c) => {
      const mine = save.owned.includes(c.id);
      const art = el('i');
      art.style.setProperty('--c', hex(c.cab));
      art.style.setProperty('--p', hex(save.paint[c.id] ?? store.PAINTS[0]));
      const b = el('button', c.id === viewing ? 'on' : '', art, c.name, mine ? null : price(c.price));
      click(b, () => {
        if (mine) {
          save.selected = c.id;
          store.persist();
        }
        ui.garage(c.id);
      });
      return b;
    }));
  };
  click($('carbuy'), () => {
    const car = store.carById(viewing);
    if (!store.buyCar(car)) return;
    save.selected = car.id;
    store.persist();
    audio.sfx.win();
    ui.garage(car.id);
  });

  // ---- Lists ----
  const list = (title, rows) => {
    ui.show('panel');
    $('ptitle').textContent = title;
    $('prows').replaceChildren(...rows);
  };
  const button = (label, fn, off = false) => {
    const b = el('button', 'btn small', label);
    b.disabled = off;
    click(b, fn);
    return b;
  };
  ui.daily = () => {
    const at = store.dailyIndex();
    const done = store.daysClaimed();
    list('Daily reward', store.DAILY.map((n, i) => {
      const claimed = at < 0 ? i < done : i < at;
      return el('div', `prow${i === at ? ' now' : claimed ? ' done' : ''}`, `Day ${i + 1}`, el('div', 'right', price(n), i === at ? button('Claim', () => {
        store.claimDaily();
        audio.sfx.win();
        ui.daily();
      }) : claimed ? icon('check') : null));
    }).concat(at < 0 ? [el('p', '', 'Claimed for today. Come back tomorrow for the next one.')] : []));
  };
  ui.tasks = () => list('Daily tasks', store.tasksToday().map((t) => {
    const def = store.taskById(t.id);
    const full = t.progress >= def.target;
    const bar = el('i');
    bar.style.width = `${(t.progress / def.target) * 100}%`;
    return el('div', `prow${full && !t.claimed ? ' now' : t.claimed ? ' done' : ''}`,
      el('div', '', def.text, el('small', '', `${t.progress} of ${def.target}`), el('div', 'meter', bar)),
      el('div', 'right', t.claimed ? icon('check') : price(def.reward), t.claimed ? null : button('Claim', () => {
        store.claimTask(t.id);
        audio.sfx.win();
        ui.tasks();
      }, !full)));
  }));
  ui.challenges = () => {
    if (!store.challengesOpen()) {
      const n = Object.values(save.stars).filter((s) => s > 0).length;
      list('Challenges', [el('div', 'prow', el('div', '', 'Finish 5 levels to unlock challenges', el('small', '', `${n} of 5 done`)), icon('lock'))]);
      return;
    }
    list('Challenges', store.CHALLENGES.map((c) => el('div', 'prow', el('div', '', c.name, el('small', '', `${c.text}, on level ${c.track}`)),
      el('div', 'right', save.done.includes(c.id) ? icon('check') : price(c.reward), button('Play', () => game.challenge(c))))));
  };

  // ---- Pause and settings share one card ----
  const syncOptions = () => {
    $('optsound').checked = !audio.isMuted();
    $('optmusic').checked = save.settings.music;
    for (const b of $('optq').children) b.classList.toggle('on', b.dataset.q === save.settings.quality);
  };
  const card = (title, inGame) => {
    syncOptions();
    $('pausetitle').textContent = title;
    $('prow').hidden = !inGame;
    $('resume').replaceChildren(icon(inGame ? 'play' : 'check'), inGame ? 'Resume' : 'Done');
    ui.show('pause');
  };
  ui.pause = () => card('Paused', true);
  ui.settings = () => card('Settings', false);
  click($('resume'), () => ($('prow').hidden ? ui.home() : game.resume()));
  click($('presto'), () => game.restart());
  click($('plevels'), () => game.quit());
  $('optsound').addEventListener('change', (e) => {
    audio.setMuted(!e.target.checked);
    audio.unlock();
    syncOptions();
  });
  $('optmusic').addEventListener('change', (e) => {
    save.settings.music = e.target.checked;
    audio.setMusic(e.target.checked);
    store.persist();
  });
  for (const b of $('optq').children) click(b, () => {
    save.settings.quality = b.dataset.q;
    store.persist();
    game.quality(b.dataset.q);
    syncOptions();
  });
  click($('pausebtn'), () => game.pause());
  click($('restart'), () => game.restart());

  // ---- Result card ----
  // actions: [{label, icon, alt, go}]; the first one is the default for Enter. auto = seconds until
  // it is pressed for you, shown as the button filling up.
  let token = 0;
  ui.result = ({ title, stars = -1, stats = [], text = '', news = '', actions, auto = 0 }) => {
    const mine = ++token;
    ui.show('result');
    $('rtitle').textContent = title;
    $('rstars').hidden = stars < 0;
    $('rstars').replaceChildren(...[0, 1, 2].map(() => icon('star')));
    for (let i = 0; i < stars; i++) setTimeout(() => {
      if (mine !== token || ui.screen !== 'result') return;
      $('rstars').children[i].setAttribute('class', 'on');
      audio.sfx.star(i);
    }, 280 + i * 300);
    $('rstats').hidden = !stats.length;
    $('rstats').replaceChildren(...stats.map(([v, l]) => el('div', '', el('b', '', v), l)));
    $('rtext').hidden = !text && !news;
    $('rtext').replaceChildren(...(news ? [el('span', 'new', news)] : []), text);
    const fill = el('i', 'fill');
    const nodes = actions.map((a, i) => {
      const b = el('button', `btn${a.alt ? ' alt' : ''}`, i === 0 && auto ? fill : null, a.icon ? icon(a.icon) : null, el('span', '', a.label));
      click(b, () => {
        token++;
        a.go();
      });
      return b;
    });
    const [main, ...rest] = nodes;
    $('rbtns').replaceChildren(main, ...(rest.length ? [el('div', 'row', ...rest)] : []));
    if (!auto) return;
    let left = auto;
    let last = performance.now();
    const run = (now) => {
      if (mine !== token || ui.screen !== 'result') return;
      if (!game.held?.()) left -= Math.min(0.1, (now - last) / 1000); // an ad or a hidden tab stops the clock
      last = now;
      fill.style.width = `${(1 - left / auto) * 100}%`;
      if (left <= 0) {
        token++;
        actions[0].go();
      } else requestAnimationFrame(run);
    };
    requestAnimationFrame(run);
  };
  addEventListener('keydown', (e) => {
    if (ui.screen === 'result' && e.code === 'Enter' && !e.repeat && !(document.activeElement instanceof HTMLButtonElement)) $('rbtns').querySelector('button')?.click();
  });
  return ui;
}
