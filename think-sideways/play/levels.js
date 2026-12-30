// Think Sideways — the puzzles.
// Positions are in a square play area: x and y go from 0 (left/top) to 1 (right/bottom).
// s = size, w/h = width/height, all as a share of the play area.
// Each level: q (question), hint, setup(L). Call L.win() when solved, L.fail(obj) when wrong.
'use strict';

(() => {
  const E = (id, art, x, y, s, more) => Object.assign({ id, kind: 'art', art, x, y, s }, more);
  const TX = (id, text, x, y, s, more) => Object.assign({ id, kind: 'text', text, x, y, s }, more);
  const B = (id, label, x, y, w, h, more) => Object.assign({ id, kind: 'button', label, x, y, w, h }, more);
  const wrong = (L, o) => L.fail(o);

  // Answer buttons in a row at the bottom of the play area.
  function answerRow(L, labels, correct, y = 0.9) {
    const n = labels.length;
    const w = Math.min(0.2, 0.9 / n - 0.03);
    labels.forEach((label, i) => {
      const x = 0.5 + (i - (n - 1) / 2) * (w + 0.04);
      L.add(B('ans' + i, label, x, y, w, 0.12, {
        onTap: (L2, o) => (i === correct ? L2.win() : L2.fail(o)),
      }));
    });
  }

  // Answer buttons stacked in a column.
  function answerColumn(L, labels, correct, y0 = 0.5) {
    labels.forEach((label, i) => {
      L.add(B('ans' + i, label, 0.5, y0 + i * 0.16, 0.62, 0.12, {
        onTap: (L2, o) => (i === correct ? L2.win() : L2.fail(o)),
      }));
    });
  }

  const LEVELS = [
    // 1 ─ real size, not picture size
    {
      q: { en: 'Tap the biggest animal', hi: 'सबसे बड़े जानवर पर टैप करो' },
      hint: { en: 'Think about real life, not the picture size.', hi: 'तस्वीर नहीं, असली दुनिया के बारे में सोचो।' },
      setup(L) {
        L.add(E('mouse', 'mouse', 0.3, 0.33, 0.34, { onTap: wrong }));
        L.add(E('cat', 'cat', 0.75, 0.3, 0.2, { onTap: wrong }));
        L.add(E('ant', 'ant', 0.3, 0.78, 0.18, { onTap: wrong }));
        L.add(E('elephant', 'elephant', 0.76, 0.76, 0.1, { onTap: (L2) => L2.win({ en: 'Elephants are huge, even when drawn small!', hi: 'हाथी असल में सबसे बड़ा है!' }) }));
      },
    },

    // 2 ─ an apple hides under the box
    {
      q: { en: 'How many apples are there?', hi: 'कितने सेब हैं?' },
      hint: { en: 'Something might be hiding under the box.', hi: 'डिब्बे के नीचे कुछ छिपा हो सकता है।' },
      setup(L) {
        [0.2, 0.5, 0.8].forEach((x, i) => L.add(E('apple' + i, 'apple', x, 0.28, 0.16)));
        L.add(E('apple3', 'apple', 0.5, 0.58, 0.15, { z: 0 }));
        L.add(E('box', 'box', 0.5, 0.58, 0.28, { z: 2, draggable: true }));
        answerRow(L, ['2', '3', '4', '5'], 2);
      },
    },

    // 3 ─ use the alarm clock
    {
      q: { en: 'Wake up the cat', hi: 'बिल्ली को जगाओ' },
      hint: { en: 'Try something loud.', hi: 'कुछ ज़ोरदार आज़माओ।' },
      setup(L) {
        const cat = L.add(E('cat', 'catSleep', 0.5, 0.58, 0.36, {
          onTap: (L2, o) => L2.fail(o, { en: 'Purr… still sleeping.', hi: 'घुर्र… अभी भी सो रही है।' }),
        }));
        L.add(TX('zzz', 'z z z', 0.72, 0.36, 0.08, { color: '#4d96ff' }));
        L.add(E('alarm', 'alarm', 0.16, 0.14, 0.16, {
          draggable: true, z: 3,
          onDrop: (L2, o) => {
            if (L2.dist(o, cat) < 0.28) {
              cat.art = 'catWow';
              L2.remove('zzz');
              L2.pop(cat);
              L2.after(0.5, () => L2.win());
            }
          },
        }));
      },
    },

    // 4 ─ the smallest number is hiding in the corner
    {
      q: { en: 'Tap the smallest number', hi: 'सबसे छोटी संख्या पर टैप करो' },
      hint: { en: 'Look at the corners.', hi: 'कोनों में देखो।' },
      setup(L) {
        [['7', 0.25, 0.3], ['5', 0.72, 0.34], ['8', 0.3, 0.72], ['6', 0.72, 0.72]].forEach(([n, x, y]) =>
          L.add(TX('n' + n, n, x, y, 0.24, { onTap: wrong })));
        L.add(TX('n2', '2', 0.95, 0.97, 0.05, { onTap: (L2) => L2.win() }));
      },
    },

    // 5 ─ the moon is covering the sun
    {
      q: { en: 'Make it daytime', hi: 'दिन कर दो' },
      hint: { en: 'The moon is hiding something.', hi: 'चाँद कुछ छिपा रहा है।' },
      setup(L) {
        L.setBg(['#0b1340', '#24346b', true]);
        [[0.12, 0.12], [0.85, 0.2], [0.2, 0.5], [0.9, 0.55]].forEach(([x, y], i) =>
          L.add(E('star' + i, 'star', x, y, 0.06)));
        L.add(E('sun', 'sun', 0.5, 0.34, 0.3, { z: 0 }));
        L.add(E('moon', 'moon', 0.5, 0.34, 0.32, {
          z: 2, draggable: true, back: '#16204f',
          onTap: (L2, o) => L2.fail(o, { en: 'The moon is shy.', hi: 'चाँद शर्मा रहा है।' }),
          onDrop: (L2, o) => {
            if (L2.dist(o, { x: 0.5, y: 0.34 }) > 0.3) {
              L2.setBg(['#bde0fe', '#fff1c1']);
              for (let i = 0; i < 4; i++) L2.remove('star' + i);
              L2.remove('moon');
              L2.pop(L2.get('sun'));
              L2.after(0.5, () => L2.win({ en: 'Good morning!', hi: 'सुप्रभात!' }));
            }
          },
        }));
        L.add(E('house1', 'house', 0.3, 0.8, 0.2));
        L.add(E('house2', 'tree', 0.7, 0.8, 0.2));
      },
    },

    // 6 ─ one fish faces the other way
    {
      q: { en: 'Find the fish swimming the other way', hi: 'उलटी दिशा में तैरती मछली ढूंढो' },
      hint: { en: 'Look at which way their faces point.', hi: 'देखो उनके मुँह किस तरफ़ हैं।' },
      setup(L) {
        for (let i = 0; i < 16; i++) {
          const odd = i === 9;
          L.add(E('fish' + i, 'fish', 0.14 + (i % 4) * 0.24, 0.14 + Math.floor(i / 4) * 0.24, 0.15, {
            flipX: odd,
            onTap: odd ? (L2) => L2.win() : wrong,
          }));
        }
      },
    },

    // 7 ─ bring the cloud over the glass
    {
      q: { en: 'Fill the glass with water', hi: 'गिलास में पानी भरो' },
      hint: { en: 'Clouds bring rain.', hi: 'बादल बारिश लाते हैं।' },
      setup(L) {
        L.state.fill = 0;
        L.state.raining = false;
        const glass = L.add({
          id: 'glass', kind: 'custom', x: 0.55, y: 0.72, w: 0.3, h: 0.38,
          onTap: (L2, o) => L2.fail(o, { en: 'Tapping won’t fill it.', hi: 'टैप करने से नहीं भरेगा।' }),
          draw(c, k) {
            const w = k.w, h = k.h;
            const fillH = h * 0.9 * k.state.fill;
            c.fillStyle = 'rgba(77,150,255,0.75)';
            c.beginPath();
            const topHalf = w * (0.38 + 0.12 * (fillH / h));   // glass gets wider going up
            c.moveTo(-topHalf, h / 2 - fillH);
            c.lineTo(topHalf, h / 2 - fillH);
            c.lineTo(w * 0.38, h / 2);
            c.lineTo(-w * 0.38, h / 2);
            c.closePath();
            if (fillH > 0) c.fill();
            c.strokeStyle = '#2b2d42';
            c.lineWidth = Math.max(3, w * 0.04);
            c.beginPath();
            c.moveTo(-w / 2, -h / 2);
            c.lineTo(-w * 0.38, h / 2);
            c.lineTo(w * 0.38, h / 2);
            c.lineTo(w / 2, -h / 2);
            c.stroke();
          },
        });
        const cloud = L.add(E('cloud', 'cloud', 0.18, 0.16, 0.26, {
          draggable: true, z: 3,
          onDrop: (L2, o) => {
            if (!L2.state.raining && Math.abs(o.x - glass.x) < 0.18 && o.y < glass.y - 0.15) {
              L2.state.raining = true;
              o.draggable = false;
            }
          },
        }));
        // Rain: falling streaks drawn under the cloud while it rains.
        L.add({
          id: 'rain', kind: 'custom', x: 0.5, y: 0.5, w: 1, h: 1, z: 2, noHit: true,
          draw(c, k) {
            if (!k.state.raining) return;
            const cx = (cloud.x - 0.5) * k.m, top = (cloud.y - 0.5) * k.m + k.m * 0.08;
            const bottom = (glass.y - 0.5) * k.m;
            c.strokeStyle = 'rgba(77,150,255,0.8)';
            c.lineWidth = Math.max(2, k.m * 0.008);
            c.lineCap = 'round';
            for (let i = 0; i < 9; i++) {
              const x = cx + (i - 4) * k.m * 0.022;
              const span = bottom - top;
              const y = top + ((k.t * 1.6 + i * 0.37) % 1) * span;
              c.beginPath();
              c.moveTo(x, y);
              c.lineTo(x, y + k.m * 0.03);
              c.stroke();
            }
          },
        });
        L.update = (L2, dt) => {
          if (!L2.state.raining) return;
          L2.state.fill = Math.min(1, L2.state.fill + dt * 0.5);
          if (L2.state.fill >= 1 && !L2.state.done) {
            L2.state.done = true;
            L2.after(0.3, () => L2.win({ en: 'Thanks, cloud!', hi: 'धन्यवाद, बादल!' }));
          }
        };
      },
    },

    // 8 ─ 1 kg is 1 kg
    {
      q: { en: 'Which is heavier: 1 kg of cotton or 1 kg of iron?', hi: 'भारी कौन: 1 किलो रुई या 1 किलो लोहा?' },
      hint: { en: 'Read the weights again.', hi: 'वज़न फिर से पढ़ो।' },
      setup(L) {
        L.add(E('cotton', 'cotton', 0.28, 0.3, 0.24));
        L.add(TX('kg1', '1 kg', 0.28, 0.5, 0.08));
        L.add(E('iron', 'bolt', 0.72, 0.3, 0.24));
        L.add(TX('kg2', '1 kg', 0.72, 0.5, 0.08));
        answerRow(L, [{ en: 'Cotton', hi: 'रुई' }, { en: 'Iron', hi: 'लोहा' }, { en: 'Same', hi: 'बराबर' }], 2, 0.82);
      },
    },

    // 9 ─ count the big triangle too
    {
      q: { en: 'How many triangles can you see?', hi: 'कितने त्रिभुज दिख रहे हैं?' },
      hint: { en: 'Don’t forget the big one.', hi: 'बड़े वाले को मत भूलो।' },
      setup(L) {
        L.add({
          id: 'figure', kind: 'custom', x: 0.5, y: 0.42, w: 0.76, h: 0.6, noHit: true,
          draw(c, k) {
            const w = k.w, h = k.h;
            c.strokeStyle = '#2b2d42';
            c.lineWidth = Math.max(3, w * 0.012);
            c.lineJoin = 'round';
            c.beginPath();
            c.moveTo(0, -h / 2);
            c.lineTo(w / 2, h / 2);
            c.lineTo(-w / 2, h / 2);
            c.closePath();
            c.moveTo(0, -h / 2);
            c.lineTo(0, h / 2);
            c.stroke();
          },
        });
        answerRow(L, ['1', '2', '3', '4'], 2);
      },
    },

    // 10 ─ keep tapping
    {
      q: { en: 'Help the chick come out', hi: 'चूज़े को बाहर निकालो' },
      hint: { en: 'Keep tapping the egg!', hi: 'अंडे पर टैप करते रहो!' },
      setup(L) {
        L.state.taps = 0;
        const egg = L.add(E('egg', 'egg', 0.5, 0.5, 0.42, {
          onTap: (L2, o) => {
            L2.state.taps += 1;
            L2.pop(o);
            o.rot = (L2.state.taps % 2 ? 1 : -1) * 0.12;
            if (L2.state.taps >= 5) {
              o.art = 'hatch';
              o.rot = 0;
              o.onTap = null;
              L2.after(0.5, () => L2.win({ en: 'Hello, little one!', hi: 'नमस्ते, छोटू!' }));
            }
          },
        }));
        L.add({
          id: 'cracks', kind: 'custom', x: 0.5, y: 0.5, w: 0.3, h: 0.3, z: 2, noHit: true,
          draw(c, k) {
            const n = Math.min(4, k.state.taps);
            if (!n || egg.art !== 'egg') return;
            c.strokeStyle = '#5c4033';
            c.lineWidth = Math.max(2, k.w * 0.02);
            c.beginPath();
            const pts = [[-0.3, -0.1], [-0.15, 0.05], [0, -0.1], [0.15, 0.05], [0.3, -0.1]];
            c.moveTo(pts[0][0] * k.w, pts[0][1] * k.h);
            for (let i = 1; i <= n; i++) c.lineTo(pts[i][0] * k.w, pts[i][1] * k.h);
            c.stroke();
          },
        });
      },
    },

    // 11 ─ combine two numbers
    {
      q: { en: 'Make 10', hi: '10 बनाओ' },
      hint: { en: 'Drag one number onto another.', hi: 'एक संख्या को दूसरी पर खींचो।' },
      setup(L) {
        const tiles = [['4', 0.25, 0.3], ['6', 0.75, 0.3], ['3', 0.25, 0.7], ['9', 0.75, 0.7]].map(([n, x, y]) =>
          L.add({
            id: 't' + n, kind: 'tile', label: n, value: +n, x, y, w: 0.22, h: 0.22, z: 1, draggable: true,
            onTap: (L2, o) => L2.fail(o, { en: 'Try moving it.', hi: 'इसे खिसका कर देखो।' }),
            onDrop: (L2, o) => {
              const target = tiles.find((t) => t !== o && !t.hidden && L2.dist(o, t) < 0.17);
              if (!target) return;
              if (o.value + target.value === 10) {
                o.hidden = true;
                target.label = '10';
                target.color = '#2ec4b6';
                target.textColor = '#fff';
                L2.pop(target);
                L2.after(0.5, () => L2.win());
              } else {
                L2.fail(target, { en: `${o.value} + ${target.value} = ${o.value + target.value}`, hi: `${o.value} + ${target.value} = ${o.value + target.value}` });
                L2.snap(o);
              }
            },
          }));
      },
    },

    // 12 ─ move the cow off the road
    {
      q: { en: 'Let the bus go', hi: 'बस को जाने दो' },
      hint: { en: 'Something is in the way.', hi: 'रास्ते में कुछ है।' },
      setup(L) {
        L.add({
          id: 'road', kind: 'custom', x: 0.5, y: 0.6, w: 1.0, h: 0.2, z: 0, noHit: true,
          draw(c, k) {
            c.fillStyle = '#6c757d';
            c.fillRect(-k.w / 2, -k.h / 2, k.w, k.h);
            c.strokeStyle = '#fff';
            c.lineWidth = Math.max(2, k.h * 0.05);
            c.setLineDash([k.w * 0.05, k.w * 0.04]);
            c.beginPath();
            c.moveTo(-k.w / 2, 0);
            c.lineTo(k.w / 2, 0);
            c.stroke();
          },
        });
        L.add(E('tree', 'tree', 0.15, 0.25, 0.2));
        L.add(E('tree2', 'tree', 0.85, 0.85, 0.18));
        const bus = L.add(E('bus', 'bus', 0.82, 0.57, 0.24, {
          z: 2,
          onTap: (L2, o) => L2.fail(o, { en: 'Beep beep! The road is blocked.', hi: 'पीं पीं! रास्ता बंद है।' }),
        }));
        L.add(E('cow', 'cow', 0.42, 0.57, 0.22, {
          z: 3, draggable: true,
          onTap: (L2, o) => L2.fail(o, { en: 'Moo!', hi: 'मूँ!' }),
          onDrop: (L2, o) => {
            if (Math.abs(o.y - 0.6) > 0.15 || o.x < -0.05 || o.x > 1.05) {
              L2.state.go = true;
              bus.onTap = null;
            } else {
              L2.snap(o);
            }
          },
        }));
        L.update = (L2, dt) => {
          if (!L2.state.go) return;
          bus.x -= dt * 0.7;
          if (bus.x < -0.3 && !L2.state.done) {
            L2.state.done = true;
            L2.win({ en: 'Bye bye, bus!', hi: 'टाटा, बस!' });
          }
        };
      },
    },

    // 13 ─ every month has 28 days
    {
      q: { en: 'Which month has 28 days?', hi: 'किस महीने में 28 दिन होते हैं?' },
      hint: { en: 'Does any month have fewer than 28 days?', hi: 'क्या किसी महीने में 28 से कम दिन होते हैं?' },
      setup(L) {
        L.add(E('cal', 'cal', 0.5, 0.2, 0.24));
        answerColumn(L, [{ en: 'February', hi: 'फ़रवरी' }, { en: 'All of them', hi: 'सभी महीने' }, { en: 'None', hi: 'कोई नहीं' }], 1, 0.5);
      },
    },

    // 14 ─ the fifth star is in the question
    {
      q: { en: 'Make 5 stars {s5}', hi: '5 तारे बनाओ {s5}' },
      hint: { en: 'Look closely at the question itself.', hi: 'सवाल को ही ध्यान से देखो।' },
      setup(L) {
        [0.14, 0.32, 0.5, 0.68].forEach((x, i) => L.add(E('st' + i, 'star', x, 0.5, 0.15, { onTap: wrong })));
        L.add({
          id: 'slot', kind: 'custom', x: 0.86, y: 0.5, w: 0.15, h: 0.15, z: 0, noHit: true,
          draw(c, k) {
            c.strokeStyle = 'rgba(43,45,66,0.35)';
            c.lineWidth = 3;
            c.setLineDash([6, 6]);
            c.beginPath();
            c.arc(0, 0, k.w / 2, 0, Math.PI * 2);
            c.stroke();
          },
        });
        L.add(E('s5', 'star', 0.9, -0.1, 0.07, {
          anchor: 'q', draggable: true, z: 5, big: 0.15,
          onTap: (L2, o) => L2.pop(o),
          onDrop: (L2, o) => {
            if (o.y > 0.2 && o.y < 0.8) {
              o.x = 0.86; o.y = 0.5; o.s = 0.15;
              o.draggable = false;
              L2.pop(o);
              L2.after(0.4, () => L2.win());
            } else {
              o.anchor = 'q';
            }
          },
        }));
      },
    },

    // 15 ─ open, put in, close
    {
      q: { en: 'Put the elephant in the fridge', hi: 'हाथी को फ्रिज में रखो' },
      hint: { en: 'Open the door, put it in, close the door.', hi: 'दरवाज़ा खोलो, अंदर रखो, दरवाज़ा बंद करो।' },
      setup(L) {
        L.state.open = false;
        L.state.inside = false;
        const fridge = L.add({
          id: 'fridge', kind: 'custom', x: 0.7, y: 0.55, w: 0.36, h: 0.66, z: 1,
          onTap: (L2) => {
            L2.state.open = !L2.state.open;
            L2.sound('click');
            if (!L2.state.open && L2.state.inside) L2.after(0.3, () => L2.win({ en: 'Classic!', hi: 'बहुत बढ़िया!' }));
          },
          draw(c, k) {
            const w = k.w, h = k.h;
            c.fillStyle = '#e9ecef';
            c.strokeStyle = '#2b2d42';
            c.lineWidth = Math.max(3, w * 0.03);
            c.fillRect(-w / 2, -h / 2, w, h);
            c.strokeRect(-w / 2, -h / 2, w, h);
            if (k.state.open) {
              c.fillStyle = '#cfe8ff';
              c.fillRect(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12);
              c.strokeStyle = '#adb5bd';
              c.beginPath();
              c.moveTo(-w / 2 + 6, -h * 0.1);
              c.lineTo(w / 2 - 6, -h * 0.1);
              c.stroke();
              c.fillStyle = '#dee2e6';
              c.strokeStyle = '#2b2d42';
              c.fillRect(-w / 2 - w * 0.55, -h / 2, w * 0.5, h);
              c.strokeRect(-w / 2 - w * 0.55, -h / 2, w * 0.5, h);
            } else {
              c.beginPath();
              c.moveTo(-w / 2, -h * 0.15);
              c.lineTo(w / 2, -h * 0.15);
              c.stroke();
              c.fillStyle = '#2b2d42';
              c.fillRect(w * 0.32, -h * 0.4, w * 0.05, h * 0.18);
              c.fillRect(w * 0.32, -h * 0.05, w * 0.05, h * 0.18);
            }
          },
        });
        L.add(E('elephant', 'elephant', 0.2, 0.7, 0.26, {
          draggable: true, z: 2,
          onDrop: (L2, o) => {
            const inFridge = Math.abs(o.x - fridge.x) < 0.18 && Math.abs(o.y - fridge.y) < 0.3;
            if (!inFridge) return;
            if (!L2.state.open) { L2.fail(fridge, { en: 'The door is closed!', hi: 'दरवाज़ा बंद है!' }); L2.snap(o); return; }
            L2.state.inside = true;
            o.x = fridge.x; o.y = fridge.y + 0.12; o.s = 0.2; o.z = 0.5;
            o.draggable = false;
            L2.say({ en: 'Now close the door.', hi: 'अब दरवाज़ा बंद करो।' });
          },
        }));
      },
    },

    // 16 ─ the key is under the rug
    {
      q: { en: 'Find the key', hi: 'चाबी ढूंढो' },
      hint: { en: 'Look under things.', hi: 'चीज़ों के नीचे देखो।' },
      setup(L) {
        L.add(E('door', 'door', 0.5, 0.22, 0.3, { onTap: (L2, o) => L2.fail(o, { en: 'It’s locked.', hi: 'ताला लगा है।' }) }));
        L.add(E('plant', 'cactus', 0.14, 0.66, 0.18, { onTap: wrong }));
        L.add(E('books', 'books', 0.86, 0.66, 0.18, { onTap: wrong }));
        L.add(E('key', 'key', 0.5, 0.74, 0.12, { z: 0, onTap: (L2) => L2.win({ en: 'Found it!', hi: 'मिल गई!' }) }));
        L.add({
          id: 'rug', kind: 'custom', x: 0.5, y: 0.74, w: 0.5, h: 0.18, z: 2, draggable: true,
          draw(c, k) {
            c.fillStyle = '#c1121f';
            c.fillRect(-k.w / 2, -k.h / 2, k.w, k.h);
            c.fillStyle = '#ffd166';
            for (let i = 1; i < 5; i++) c.fillRect(-k.w / 2 + (k.w * i) / 5 - 3, -k.h / 2, 6, k.h);
            c.strokeStyle = '#780000';
            c.lineWidth = 3;
            c.strokeRect(-k.w / 2, -k.h / 2, k.w, k.h);
          },
        });
      },
    },

    // 17 ─ multiply before adding
    {
      q: { en: 'What is 2 + 2 × 2 ?', hi: '2 + 2 × 2 कितना होगा?' },
      hint: { en: 'Multiply first, then add.', hi: 'पहले गुणा, फिर जोड़।' },
      setup(L) {
        L.add(TX('sum', '2 + 2 × 2', 0.5, 0.35, 0.16));
        answerRow(L, ['4', '6', '8', '10'], 1, 0.75);
      },
    },

    // 18 ─ take out the battery
    {
      q: { en: 'Stop the clock', hi: 'घड़ी रोको' },
      hint: { en: 'What gives the clock its power?', hi: 'घड़ी को ताकत कौन देता है?' },
      setup(L) {
        L.state.stopped = false;
        L.add({
          id: 'clock', kind: 'custom', x: 0.5, y: 0.36, w: 0.46, h: 0.46, z: 1,
          onTap: (L2, o) => L2.fail(o, { en: 'Tick tock…', hi: 'टिक टिक…' }),
          draw(c, k) {
            const r = k.w / 2;
            c.fillStyle = '#ffffff';
            c.strokeStyle = '#2b2d42';
            c.lineWidth = Math.max(3, r * 0.06);
            c.beginPath();
            c.arc(0, 0, r, 0, Math.PI * 2);
            c.fill();
            c.stroke();
            for (let i = 0; i < 12; i++) {
              const a = (i / 12) * Math.PI * 2;
              c.beginPath();
              c.moveTo(Math.sin(a) * r * 0.8, -Math.cos(a) * r * 0.8);
              c.lineTo(Math.sin(a) * r * 0.9, -Math.cos(a) * r * 0.9);
              c.stroke();
            }
            if (!k.state.stopped) k.state.angle = k.t * 2;
            const a = k.state.angle || 0;
            c.strokeStyle = '#ff6b6b';
            c.beginPath();
            c.moveTo(0, 0);
            c.lineTo(Math.sin(a) * r * 0.75, -Math.cos(a) * r * 0.75);
            c.stroke();
            c.strokeStyle = '#2b2d42';
            c.beginPath();
            c.moveTo(0, 0);
            c.lineTo(Math.sin(a / 12) * r * 0.5, -Math.cos(a / 12) * r * 0.5);
            c.stroke();
          },
        });
        L.add({
          id: 'slot', kind: 'custom', x: 0.5, y: 0.76, w: 0.3, h: 0.16, z: 0, noHit: true,
          draw(c, k) {
            c.strokeStyle = '#2b2d42';
            c.lineWidth = 3;
            c.strokeRect(-k.w / 2, -k.h / 2, k.w, k.h);
            c.beginPath();
            c.moveTo(0, -k.h / 2);
            c.lineTo(0, -k.h * 1.4);
            c.stroke();
          },
        });
        L.add(E('battery', 'battery', 0.5, 0.76, 0.13, {
          draggable: true, z: 2,
          onDrop: (L2, o) => {
            if (L2.dist(o, { x: 0.5, y: 0.76 }) > 0.18 && !L2.state.stopped) {
              L2.state.stopped = true;
              L2.after(0.4, () => L2.win({ en: 'Time stands still!', hi: 'समय रुक गया!' }));
            } else if (!L2.state.stopped) {
              L2.snap(o);
            }
          },
        }));
      },
    },

    // 19 ─ the Z is in "z z z"
    {
      q: { en: 'Tap the letter Z', hi: 'अक्षर Z पर टैप करो' },
      hint: { en: 'Someone nearby is sleeping.', hi: 'पास में कोई सो रहा है।' },
      setup(L) {
        [['A', 0.2, 0.22], ['K', 0.5, 0.16], ['M', 0.8, 0.26], ['S', 0.22, 0.5], ['X', 0.78, 0.54]].forEach(([ch, x, y]) =>
          L.add(TX('l' + ch, ch, x, y, 0.16, { onTap: wrong })));
        L.add(E('sleepy', 'sleepy', 0.46, 0.8, 0.22, { onTap: (L2, o) => L2.fail(o, { en: 'Shh… let them sleep.', hi: 'श्श… सोने दो।' }) }));
        L.add(TX('zzz', 'z z z', 0.68, 0.66, 0.07, { color: '#4d96ff', onTap: (L2) => L2.win({ en: 'Z for zzz!', hi: 'Z मतलब zzz!' }) }));
      },
    },

    // 20 ─ the shy button
    {
      q: { en: 'Tap the button to finish!', hi: 'खत्म करने के लिए बटन दबाओ!' },
      hint: { en: 'Don’t give up!', hi: 'हार मत मानो!' },
      setup(L) {
        L.state.tries = 0;
        const spots = [[0.22, 0.2], [0.78, 0.8], [0.78, 0.22], [0.22, 0.78]];
        const lines = [
          { en: 'Too slow!', hi: 'बहुत धीमे!' },
          { en: 'Missed me!', hi: 'छू नहीं पाए!' },
          { en: 'Over here!', hi: 'इधर!' },
          { en: 'Almost…', hi: 'लगभग…' },
        ];
        L.add(B('finish', { en: 'FINISH', hi: 'खत्म' }, 0.5, 0.5, 0.36, 0.14, {
          color: '#ff6b6b',
          onTap: (L2, o) => {
            const n = L2.state.tries++;
            if (n < spots.length) {
              [o.x, o.y] = spots[n];
              L2.say(lines[n]);
              L2.sound('click');
            } else {
              L2.win({ en: 'Okay, okay, you win!', hi: 'ठीक है, तुम जीत गए!' });
            }
          },
        }));
      },
    },
  ];

  // Answers, used only by tools/test-levels.html to play every level.
  // ['tap', id], ['drag', id, x, y] or ['wait', seconds].
  const tap = (id) => ['tap', id], drag = (id, x, y) => ['drag', id, x, y];
  const ANSWERS = [
    [tap('elephant')], [tap('ans2')], [drag('alarm', 0.5, 0.58)], [tap('n2')], [drag('moon', 0.5, 0.85)],
    [tap('fish9')], [drag('cloud', 0.55, 0.32), ['wait', 3]], [tap('ans2')], [tap('ans2')], Array(5).fill(tap('egg')),
    [drag('t4', 0.75, 0.3)], [drag('cow', 0.42, 0.25), ['wait', 3]], [tap('ans1')], [drag('s5', 0.86, 0.5)],
    [tap('fridge'), drag('elephant', 0.7, 0.55), tap('fridge')], [drag('rug', 0.5, 0.35), tap('key')], [tap('ans1')],
    [drag('battery', 0.15, 0.85)], [tap('zzz')], Array(5).fill(tap('finish')),
  ];
  LEVELS.forEach((level, i) => { level.sol = ANSWERS[i]; level.kind = 'first' + (i + 1); });
  LEVELS[0].coach = { id: 'cat' };
  LEVELS[1].coach = { id: 'box', dx: 0.28 };

  window.TS_LEVELS = LEVELS;
})();
