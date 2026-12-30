// Think Sideways — levels 21 to 300.
// Each family below is one kind of trick; its data lists the levels, easy ones first.
// At the end the families are shuffled together evenly, so the same trick never comes twice in a row.
// Positions, sizes and L are explained in levels.js. sol = the answer, used only by the tests.
'use strict';

(() => {
  const t = (en, hi) => ({ en, hi });
  const A = (id, art, x, y, s, more) => Object.assign({ id, kind: 'art', art, x, y, s }, more);
  const TX = (id, text, x, y, s, more) => Object.assign({ id, kind: 'text', text, x, y, s }, more);
  const TILE = (id, label, x, y, w, h, more) => Object.assign({ id, kind: 'tile', label, x, y, w, h }, more);
  const BTN = (id, label, x, y, w, h, more) => Object.assign({ id, kind: 'button', label, x, y, w, h }, more);
  const no = (L, o) => L.fail(o);
  const near = (o, x, y, d = 0.17) => Math.hypot(o.x - x, o.y - y) < d;
  const tap = (id) => ['tap', id], drag = (id, x, y) => ['drag', id, x, y], wait = (s) => ['wait', s];

  // Same shuffle every time, so a level always looks the same.
  const rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const mix = (list, seed) => {
    const a = list.slice(), r = rng(seed * 7919 + 13);
    for (let i = 0; i < 5; i++) r();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const row = (n, y, gap = 0.9 / n) => Array.from({ length: n }, (_, i) => [0.5 + (i - (n - 1) / 2) * gap, y]);
  const SPOTS = {
    3: [[0.24, 0.3], [0.74, 0.38], [0.44, 0.76]],
    4: [[0.27, 0.27], [0.74, 0.25], [0.26, 0.74], [0.75, 0.74]],
    5: [[0.2, 0.22], [0.76, 0.2], [0.5, 0.5], [0.2, 0.8], [0.78, 0.8]],
    6: [[0.2, 0.2], [0.52, 0.26], [0.83, 0.2], [0.2, 0.74], [0.5, 0.8], [0.82, 0.74]],
    7: [[0.18, 0.18], [0.5, 0.16], [0.82, 0.2], [0.34, 0.5], [0.7, 0.52], [0.2, 0.84], [0.62, 0.86]],
    8: [[0.16, 0.18], [0.44, 0.16], [0.76, 0.2], [0.24, 0.5], [0.56, 0.48], [0.86, 0.54], [0.3, 0.84], [0.68, 0.84]],
  };
  const answers = (L, labels, good, y = 0.91, msg) => {
    const w = Math.min(0.26, 0.94 / labels.length - 0.03);
    row(labels.length, y, w + 0.035).forEach(([x], i) => L.add(BTN('ans' + i, String(labels[i]), x, y, w, 0.13, {
      onTap: (L2, o) => (i === good ? L2.win(msg) : L2.fail(o)),
    })));
  };

  const NAME = {
    mouse: t('mouse', 'चूहा'), cat: t('cat', 'बिल्ली'), dog: t('dog', 'कुत्ता'), rabbit: t('rabbit', 'खरगोश'), elephant: t('elephant', 'हाथी'),
    lion: t('lion', 'शेर'), pig: t('pig', 'सूअर'), cow: t('cow', 'गाय'), frog: t('frog', 'मेंढक'), turtle: t('turtle', 'कछुआ'), snail: t('snail', 'घोंघा'),
    ant: t('ant', 'चींटी'), bee: t('bee', 'मधुमक्खी'), spider: t('spider', 'मकड़ी'), bird: t('bird', 'चिड़िया'), duck: t('duck', 'बत्तख'), chick: t('chick', 'चूज़ा'),
    fish: t('fish', 'मछली'), whale: t('whale', 'व्हेल'), apple: t('apple', 'सेब'), banana: t('banana', 'केला'), carrot: t('carrot', 'गाजर'), lemon: t('lemon', 'नींबू'),
    berry: t('strawberry', 'स्ट्रॉबेरी'), cake: t('cake', 'केक'), cheese: t('cheese', 'पनीर'), bone: t('bone', 'हड्डी'), key: t('key', 'चाबी'), star: t('star', 'तारा'),
    ball: t('ball', 'गेंद'), sock: t('sock', 'मोज़ा'), hat: t('hat', 'टोपी'), nail: t('nail', 'कील'), leaf: t('leaf', 'पत्ता'), glasses: t('glasses', 'चश्मा'), egg: t('egg', 'अंडा'),
    feather: t('feather', 'पंख'), pencil: t('pencil', 'पेंसिल'), scissors: t('scissors', 'कैंची'), mushroom: t('mushroom', 'मशरूम'), car: t('car', 'कार'), bulb: t('bulb', 'बल्ब'),
    boat: t('boat', 'नाव'), rocket: t('rocket', 'रॉकेट'), snowman: t('snowman', 'स्नोमैन'), umbrella: t('umbrella', 'छाता'), hammer: t('hammer', 'हथौड़ा'), bike: t('bicycle', 'साइकिल'),
    plane: t('plane', 'हवाई जहाज़'), balloon: t('balloon', 'गुब्बारा'), candle: t('candle', 'मोमबत्ती'), honey: t('honey', 'शहद'), magnet: t('magnet', 'चुंबक'), cactus: t('cactus', 'कैक्टस'),
  };
  const find = (n) => t(`Find the ${NAME[n].en}`, `ढूंढो: ${NAME[n].hi}`);

  const F = {};   // family name -> its levels

  // ---- 1. Real life beats the picture ----
  F.real = [
    [t('Which one is the heaviest?', 'सबसे भारी कौन है?'), 'whale', ['feather', 'ball', 'cat'], t('Whales are heavier than anything here!', 'व्हेल सबसे भारी होती है!')],
    [t('Which one is the fastest?', 'सबसे तेज़ कौन है?'), 'plane', ['snail', 'turtle', 'rabbit'], null],
    [t('Which one is the hottest?', 'सबसे गरम क्या है?'), 'sun', ['candle', 'fire', 'lamp'], t('Nothing here beats the Sun.', 'सूरज से गरम यहाँ कुछ नहीं।')],
    [t('Which one is the slowest?', 'सबसे धीमा कौन है?'), 'snail', ['car', 'dog', 'rabbit', 'bike'], null],
    [t('Which one is the tallest?', 'सबसे ऊँचा क्या है?'), 'tree', ['flower', 'mushroom', 'dog', 'cup'], null],
    [t('Which one is the loudest?', 'सबसे ज़्यादा शोर कौन करता है?'), 'alarm', ['snail', 'fish', 'flower', 'books'], t('Rrring!', 'ट्रिन ट्रिन!')],
    [t('Which one cannot fly?', 'कौन उड़ नहीं सकता?'), 'fish', ['bird', 'bee', 'plane', 'rocket'], null],
    [t('Which one is alive?', 'इनमें ज़िंदा कौन है?'), 'tree', ['ball', 'car', 'balloon', 'snowman'], t('Trees breathe, eat and grow.', 'पेड़ साँस लेते हैं और बढ़ते हैं।')],
    [t('Which one is the coldest?', 'सबसे ठंडा क्या है?'), 'ice', ['sun', 'fire', 'candle', 'cat'], null],
    [t('Which one is the sourest?', 'सबसे खट्टा क्या है?'), 'lemon', ['cake', 'honey', 'icecream', 'berry'], null],
    [t('Which one has the most legs?', 'सबसे ज़्यादा पैर किसके हैं?'), 'spider', ['cow', 'ant', 'bird', 'elephant'], t('Eight legs!', 'आठ पैर!')],
    [t('Which one has no legs?', 'किसके पैर नहीं होते?'), 'fish', ['bird', 'spider', 'cat', 'frog', 'ant'], null],
    [t('Which one is the farthest away?', 'सबसे दूर क्या है?'), 'star', ['moon', 'sun', 'cloud', 'plane'], t('Other stars are far beyond the Sun.', 'तारे सूरज से भी बहुत दूर हैं।')],
    [t('Which one is the lightest?', 'सबसे हल्का क्या है?'), 'feather', ['elephant', 'whale', 'car', 'cow', 'rock'], t('The big feather still weighs almost nothing.', 'बड़ा पंख भी लगभग कुछ नहीं तौलता।')],
  ].map(([q, good, bad, msg], n) => {
    const heavyTrick = good === 'feather';
    const items = mix([good, ...bad], n + 3);
    return {
      q, sig: good + bad, hint: t('Think about real life, not the size of the picture.', 'तस्वीर का आकार नहीं, असली दुनिया सोचो।'), sol: [tap(good)],
      setup(L) {
        SPOTS[items.length].forEach(([x, y], i) => {
          const a = items[i], right = a === good;
          const s = right === heavyTrick ? 0.29 : 0.13 + (i % 2) * 0.03;
          L.add(A(a, a, x, y, right !== heavyTrick && right ? 0.12 : s, { onTap: right ? (L2) => L2.win(msg) : no }));
        });
      },
    };
  });

  // ---- 2. Count what you cannot see yet ----
  F.count = [
    ['egg', t('How many eggs are there?', 'कुल कितने अंडे हैं?'), 2, ['hat+', 'box']],
    ['star', t('How many stars are there?', 'कुल कितने तारे हैं?'), 3, ['cloud+', 'cloud']],
    ['fish', t('How many fish are there?', 'कुल कितनी मछलियाँ हैं?'), 4, ['boat+', 'rock+']],
    ['bee', t('How many bees are there?', 'कुल कितनी मधुमक्खियाँ हैं?'), 3, ['tree', 'cloud+', 'tree+']],
    ['ball', t('How many balls are there?', 'कुल कितनी गेंदें हैं?'), 1, ['box+', 'gift+', 'hat+']],
    ['frog', t('How many frogs are there?', 'कुल कितने मेंढक हैं?'), 5, ['box', 'tree']],
    ['mushroom', t('How many mushrooms are there?', 'कुल कितने मशरूम हैं?'), 2, ['tree+', 'tree', 'tree+']],
    ['mouse', t('How many mice are there?', 'कुल कितने चूहे हैं?'), 0, ['cheese+', 'hat+', 'box']],
    ['cake', t('How many cakes are there?', 'कुल कितने केक हैं?'), 4, ['gift+', 'gift', 'gift+']],
    ['berry', t('How many strawberries are there?', 'कुल कितनी स्ट्रॉबेरी हैं?'), 5, ['box+', 'cup+', 'hat+']],
    ['key', t('How many keys are there?', 'कुल कितनी चाबियाँ हैं?'), 3, ['books+', 'hat', 'box+', 'gift']],
    ['duck', t('How many ducks are there?', 'कुल कितनी बत्तखें हैं?'), 6, ['tree+', 'cloud', 'box+', 'umbrella+']],
  ].map(([a, q, seen, covers], n) => {
    const hidden = covers.filter((c) => c.endsWith('+')).length, all = seen + hidden;
    const first = Math.max(0, all - 1 - (n % 3)), labels = [0, 1, 2, 3].map((i) => first + i), good = labels.indexOf(all);
    return {
      q, sig: a + seen + covers, hint: t('Move things. Something may be hiding.', 'चीज़ें हटाओ। कुछ छिपा हो सकता है।'), sol: [tap('ans' + good)],
      setup(L) {
        const perRow = seen > 4 ? 3 : 4;
        for (let i = 0; i < seen; i++) {
          const r = Math.floor(i / perRow), inRow = Math.min(perRow, seen - r * perRow);
          const [x, y] = row(inRow, 0.12 + r * 0.19, 0.21)[i % perRow];
          L.add(A('seen' + i, a, x, y, 0.16));
        }
        row(covers.length, 0.6, Math.min(0.32, 0.94 / covers.length)).forEach(([x, y], i) => {
          const c = covers[i].replace('+', '');
          if (covers[i].endsWith('+')) L.add(A('hid' + i, a, x, y + 0.01, 0.1, { z: 0 }));
          L.add(A('cover' + i, c, x, y, 0.23, { z: 2, draggable: true }));
        });
        answers(L, labels, good, 0.91, hidden ? null : t('Nothing was hiding this time!', 'इस बार कुछ नहीं छिपा था!'));
      },
    };
  });

  // ---- 3. Bring the right thing ----
  // [question, who, what helps, what does not, picture afterwards, offset where the thing stays]
  F.bring = [
    [t('The dog is hungry', 'कुत्ते को भूख लगी है'), 'dog', 'bone', ['lemon', 'key']],
    [t('The mouse is hungry', 'चूहे को भूख लगी है'), 'mouse', 'cheese', ['ball', 'sock']],
    [t('Light the candle', 'मोमबत्ती जलाओ'), 'candleOff', 'fire', ['ice', 'bulb'], 'candle'],
    [t('Open the lock', 'ताला खोलो'), 'lock', 'key', ['nail', 'feather', 'pencil'], 'lockOpen'],
    [t('Melt the ice', 'बर्फ़ पिघलाओ'), 'ice', 'sun', ['snowflake', 'moon', 'leaf'], 'drop'],
    [t('The flower is thirsty', 'फूल को प्यास लगी है'), 'wilt', 'drop', ['cake', 'honey', 'candle'], 'flower'],
    [t('Pick up the nail without touching it', 'कील को बिना छुए उठाओ'), 'nail', 'magnet', ['scissors', 'pencil', 'sock'], 'nail', [0, -0.2]],
    [t('He cannot see clearly', 'इसे साफ़ नहीं दिखता'), 'face', 'glasses', ['hat', 'banana', 'bulb'], 'face', [0, 0.01, 0.27]],
    [t('The lamp does not work', 'लैंप नहीं जल रहा'), 'lampOff', 'bulb', ['candle', 'lemon', 'hammer'], 'lamp'],
    [t('Keep the cat dry in the rain', 'बिल्ली को बारिश से बचाओ'), 'cat', 'umbrella', ['drop', 'cloud', 'fish'], 'cat', [0, -0.21, 0.36]],
    [t('Put out the fire', 'आग बुझाओ'), 'fire', 'drop', ['leaf', 'candle', 'feather'], 'cloud'],
    [t('The snowman wants to look smart', 'स्नोमैन को सजना है'), 'snowman', 'hat', ['sun', 'fire', 'candle'], 'snowman', [0, -0.2, 0.2]],
    [t('Help the turtle win the race', 'कछुए को दौड़ जिताओ'), 'turtle', 'rocket', ['snail', 'rock', 'books'], 'rocket'],
    [t('Meet the chick today, not next week', 'चूज़े से अभी मिलो, अगले हफ़्ते नहीं'), 'egg', 'hammer', ['cal', 'cake', 'feather'], 'hatch'],
    [t('Make the room bright, there is no power', 'बिजली नहीं है, कमरे में रोशनी करो'), 'houseDark', 'candle', ['lampOff', 'bulb', 'battery'], 'houseLit'],
    [t('Someone wants to write a story', 'किसी को कहानी लिखनी है'), 'books', 'pencil', ['carrot', 'candle', 'nail', 'bone'], 'books', [0.08, -0.14, 0.24]],
  ].map(([q, who, good, bad, after, stay], n) => {
    const items = mix([good, ...bad], n + 11), art = who === 'houseDark' ? 'house' : who;
    return {
      q, sig: who + good, hint: t('Drag something from below onto the picture.', 'नीचे से सही चीज़ खींचकर तस्वीर पर रखो।'), sol: [drag(good, 0.5, 0.36), wait(1)],
      setup(L) {
        if (who === 'houseDark') L.setBg(['#1d1a44', '#332c6b', true]);
        const target = L.add(A('target', art, 0.5, 0.36, 0.42, { onTap: (L2, o) => L2.fail(o, t('It needs something.', 'इसे कुछ चाहिए।')) }));
        row(items.length, 0.86, Math.min(0.23, 0.98 / items.length)).forEach(([x, y], i) => {
          const right = items[i] === good;
          L.add(A(items[i], items[i], x, y, 0.18, {
            z: 3, draggable: true, onTap: (L2, o) => L2.pop(o),
            onDrop(L2, o) {
              if (!near(o, 0.5, 0.36, 0.26)) return;
              if (!right) { L2.fail(target); L2.snap(o); return; }
              o.draggable = false;
              if (stay) { o.x = 0.5 + stay[0]; o.y = 0.36 + stay[1]; if (stay[2]) o.s = stay[2]; } else L2.remove(o.id);
              if (after) target.art = after;
              if (who === 'houseDark') L2.setBg(null);
              L2.pop(target);
              L2.after(0.7, () => L2.win());
            },
          }));
        });
      },
    };
  });

  // ---- 4. Numbers that lie ----
  F.number = [
    [t('Tap the biggest number', 'सबसे बड़ी संख्या पर टैप करो'), [['9', 0.26], ['7', 0.3], ['8', 0.22]], '12', 'corner', t('Look at the edges.', 'किनारों पर देखो।')],
    [t('Tap the smallest number', 'सबसे छोटी संख्या पर टैप करो'), [['3', 0.22], ['5', 0.3], ['8', 0.26]], '1', 'under', t('Could a number hide behind another?', 'क्या कोई संख्या दूसरी के पीछे छिपी है?')],
    [t('Tap the smallest number', 'सबसे छोटी संख्या पर टैप करो'), [['0', 0.1], ['1', 0.14], ['3', 0.2]], '-5', 'open', t('Below zero is smaller still.', 'शून्य से नीचे और भी छोटा होता है।')],
    [t('Tap the biggest number', 'सबसे बड़ी संख्या पर टैप करो'), [['0.5', 0.16], ['0.10', 0.2], ['0.25', 0.18]], '0.9', 'open', t('More digits do not make it bigger.', 'ज़्यादा अंक होने से संख्या बड़ी नहीं होती।')],
    [t('Tap the smallest number', 'सबसे छोटी संख्या पर टैप करो'), [['1/2', 0.16], ['1/3', 0.16], ['1/4', 0.16]], '1/8', 'open', t('Think of slices of one cake.', 'एक केक के टुकड़ों के बारे में सोचो।')],
    [t('Tap the biggest number', 'सबसे बड़ी संख्या पर टैप करो'), [['99', 0.24], ['89', 0.26], ['98', 0.22]], '100', 'under', t('Move the numbers around.', 'संख्याओं को हिलाकर देखो।')],
  ].map(([q, list, good, where, hint], n) => ({
    q, hint, sig: good + where, sol: where === 'under' ? [drag('big2', 0.5, 0.92), tap('good')] : [tap('good')],
    setup(L) {
      const spots = [[0.25, 0.25], [0.74, 0.3], [0.34, 0.68], [0.76, 0.76]];
      const win = (L2) => L2.win();
      if (where === 'under') {
        list.forEach(([v], i) => L.add(TILE('big' + i, v, ...[[0.22, 0.25], [0.77, 0.25], [0.5, 0.58]][i], 0.27, 0.27, { z: 2, draggable: true, onTap: no })));
        L.add(TX('good', good, 0.5, 0.58, 0.12, { z: 0, onTap: win }));
      } else {
        list.forEach(([v, s], i) => L.add(TX('big' + i, v, ...spots[i], s, { onTap: no })));
        if (where === 'corner') L.add(TX('good', good, 0.95, 0.03, 0.05, { rot: 0.4, onTap: win }));
        else L.add(TX('good', good, ...spots[3], 0.16, { onTap: win }));
      }
    },
  }));

  // ---- 5. Odd one out ----
  // [picture, columns, rows, odd place, how it differs, value]
  F.odd = [
    ['bird', 3, 3, 5, 'flip'], ['apple', 4, 3, 2, 'color', '#ff8a5d'], ['cat', 4, 3, 10, 'art', 'catWow'], ['snail', 4, 4, 6, 'flip'],
    ['key', 4, 4, 13, 'turn', Math.PI], ['ball', 4, 4, 3, 'color', '#8f6bff'], ['house', 4, 4, 9, 'art', 'houseLit'], ['duck', 5, 4, 12, 'flip'],
    ['candle', 5, 4, 7, 'art', 'candleOff'], ['leaf', 5, 4, 18, 'color', '#a8dc3c'], ['car', 5, 5, 16, 'flip'], ['mushroom', 5, 5, 8, 'color', '#ff8a4a'],
    ['lock', 5, 5, 21, 'art', 'lockOpen'], ['balloon', 5, 5, 11, 'color', '#e07ad6'],
  ].map(([a, cols, rows, odd, how, v]) => ({
    q: { flip: t('Who faces the other way?', 'कौन दूसरी तरफ़ देख रहा है?'), color: t('One colour is a little different', 'एक का रंग थोड़ा अलग है'), art: t('One of them is not like the others', 'इनमें से एक अलग है'), turn: t('One is upside down', 'एक उलटा है') }[how],
    hint: t('Go row by row, slowly.', 'एक-एक लाइन धीरे-धीरे देखो।'), sig: a + how, sol: [tap('i' + odd)],
    setup(L) {
      const g = 0.96 / Math.max(cols, rows);
      for (let i = 0; i < cols * rows; i++) {
        const is = i === odd, x = 0.5 + ((i % cols) - (cols - 1) / 2) * g, y = 0.5 + (Math.floor(i / cols) - (rows - 1) / 2) * g;
        L.add(A('i' + i, is && how === 'art' ? v : a, x, y, g * 0.76, {
          flipX: is && how === 'flip', color: is && how === 'color' ? v : undefined, rot: is && how === 'turn' ? v : 0,
          onTap: is ? (L2) => L2.win() : no,
        }));
      }
    },
  }));

  // ---- 6. Riddles ----
  // [picture, question, answers, right one, hint, message]
  F.riddle = [
    ['snail', t('What is full of holes but still holds water?', 'क्या छेदों से भरा है, फिर भी पानी रोकता है?'), [t('A net', 'जाल'), t('A sponge', 'स्पंज'), t('A bucket', 'बाल्टी')], 1, t('You use it for washing.', 'इससे सफ़ाई करते हैं।')],
    ['apple', t('There are 3 apples. You take 2. How many do you have?', '3 सेब हैं। तुमने 2 ले लिए। तुम्हारे पास कितने हैं?'), ['1', '2', '3'], 1, t('How many did you take?', 'तुमने कितने लिए?')],
    ['bird', t('A rooster lays an egg on the roof. Where does it roll?', 'मुर्गे ने छत पर अंडा दिया। वह किधर लुढ़केगा?'), [t('Left', 'बाएँ'), t('Right', 'दाएँ'), t('There is no egg', 'अंडा है ही नहीं')], 2, t('A rooster is a boy.', 'मुर्गा नर होता है।'), t('Roosters do not lay eggs!', 'मुर्गा अंडे नहीं देता!')],
    ['rabbit', t('You pass the runner in 2nd place. What place are you in?', 'दौड़ में तुमने दूसरे नंबर वाले को पीछे छोड़ा। अब तुम किस नंबर पर हो?'), [t('1st', 'पहले'), t('2nd', 'दूसरे'), t('3rd', 'तीसरे')], 1, t('You take their place.', 'तुम उसकी जगह ले लेते हो।')],
    ['alarm', t('What has hands but cannot clap?', 'किसकी सुइयाँ चलती हैं, पर वह खुद नहीं चलती?'), [t('A clock', 'घड़ी'), t('A chair', 'कुर्सी'), t('A river', 'नदी')], 0, t('Look at the picture.', 'तस्वीर देखो।')],
    ['sock', t('What gets wetter the more it dries?', 'क्या दूसरों को सुखाते-सुखाते खुद गीला हो जाता है?'), [t('The sun', 'सूरज'), t('A towel', 'तौलिया'), t('A fan', 'पंखा')], 1, t('You need it after a bath.', 'नहाने के बाद काम आता है।')],
    ['cow', t('A farmer has 17 cows. All but 9 run away. How many stay?', 'किसान की 17 गायें थीं। 9 को छोड़कर सब भाग गईं। कितनी बचीं?'), ['8', '9', '17'], 1, t('Read "all but 9" again.', '"9 को छोड़कर" फिर से पढ़ो।')],
    ['cal', t('How many months have at least 30 days?', 'कितने महीनों में कम से कम 30 दिन होते हैं?'), ['4', '7', '11'], 2, t('Only one month is shorter.', 'सिर्फ़ एक महीना इससे छोटा है।')],
    ['balloon', t('What goes up and never comes down?', 'क्या हमेशा बढ़ती है, कभी घटती नहीं?'), [t('A balloon', 'गुब्बारा'), t('Your age', 'उम्र'), t('A plane', 'जहाज़')], 1, t('It changes on your birthday.', 'जन्मदिन पर बदलती है।')],
    ['books', t('What breaks when you say its name?', 'नाम लेते ही क्या टूट जाता है?'), [t('Glass', 'काँच'), t('Silence', 'ख़ामोशी'), t('An egg', 'अंडा')], 1, t('Shhh…', 'श्श्श…')],
    ['rock', t('How much soil is in a hole 2 metres deep?', '2 मीटर गहरे गड्ढे में कितनी मिट्टी है?'), [t('A lot', 'बहुत'), t('A little', 'थोड़ी'), t('None', 'बिल्कुल नहीं')], 2, t('What makes a hole a hole?', 'गड्ढा खाली क्यों होता है?')],
    ['mouse', t('What has teeth but cannot bite?', 'किसके दाँत हैं पर काटता नहीं?'), [t('A comb', 'कंघा'), t('A mouse', 'चूहा'), t('A lion', 'शेर')], 0, t('It is for your hair.', 'बालों के काम आता है।')],
    ['egg', t('One egg boils in 5 minutes. How long for 3 eggs in one pot?', '1 अंडा 5 मिनट में उबलता है। एक बर्तन में 3 अंडे कितनी देर में उबलेंगे?'), [t('5 minutes', '5 मिनट'), t('10 minutes', '10 मिनट'), t('15 minutes', '15 मिनट')], 0, t('They boil together.', 'सब एक साथ उबलते हैं।')],
    ['nail', t('What has one eye but cannot see?', 'किसकी एक आँख है पर देख नहीं सकती?'), [t('A fish', 'मछली'), t('A needle', 'सुई'), t('A storm lamp', 'लालटेन')], 1, t('Thread goes through it.', 'उसमें धागा जाता है।')],
    ['bird', t('5 birds sit on a wire. A loud bang! How many stay?', 'तार पर 5 चिड़ियाँ बैठी हैं। ज़ोर का धमाका हुआ! कितनी बैठी रहीं?'), ['5', '4', '0'], 2, t('Birds do not like loud noise.', 'चिड़ियाँ शोर से डरती हैं।'), t('They all flew away.', 'सब उड़ गईं।')],
    ['house', t('What belongs to you, but others use it more?', 'चीज़ तुम्हारी है, पर इस्तेमाल दूसरे ज़्यादा करते हैं?'), [t('Your bed', 'बिस्तर'), t('Your name', 'नाम'), t('Your shoes', 'जूते')], 1, t('Your friends call it out.', 'दोस्त इसे पुकारते हैं।')],
    ['candleOff', t('You have one match, a candle and a lamp. What do you light first?', 'एक तीली, एक मोमबत्ती और एक लालटेन है। पहले क्या जलाओगे?'), [t('The candle', 'मोमबत्ती'), t('The lamp', 'लालटेन'), t('The match', 'तीली')], 2, t('What do you need for the others?', 'बाकी जलाने के लिए क्या चाहिए?')],
    ['moon', t('In which month do people sleep the least?', 'लोग किस महीने में सबसे कम सोते हैं?'), [t('June', 'जून'), t('February', 'फ़रवरी'), t('December', 'दिसंबर')], 1, t('Which month has the fewest nights?', 'किस महीने में रातें सबसे कम हैं?')],
    ['lemon', t('A doctor gives you 3 pills, one every half hour. How long do they last?', 'डॉक्टर ने 3 गोलियाँ दीं, हर आधे घंटे में एक। कितनी देर चलेंगी?'), [t('1 hour', '1 घंटा'), t('1½ hours', '1½ घंटे'), t('2 hours', '2 घंटे')], 0, t('The first one is right now.', 'पहली गोली अभी लेनी है।')],
    ['mushroom', t('What gets bigger the more you take away from it?', 'जितना निकालो उतना बड़ा होता है। क्या?'), [t('A cake', 'केक'), t('A hole', 'गड्ढा'), t('A cloud', 'बादल')], 1, t('You need a shovel.', 'फावड़ा चाहिए।')],
    ['face', t('Two fathers and two sons eat 3 apples, one each. How many people?', 'दो पिता और दो बेटे 3 सेब खाते हैं, हर एक ने एक। कितने लोग हैं?'), ['2', '3', '4'], 1, t('A grandfather is a father too.', 'दादा भी तो पिता हैं।'), t('Grandfather, father and son.', 'दादा, पिता और बेटा।')],
    ['cat', t('Which side of a cat has the most fur?', 'बिल्ली के किस तरफ़ सबसे ज़्यादा बाल होते हैं?'), [t('Left', 'बाएँ'), t('Right', 'दाएँ'), t('Outside', 'बाहर')], 2, t('Not left, not right.', 'न बाएँ, न दाएँ।')],
    ['cal', t('What is always coming but never arrives?', 'क्या हमेशा आने वाला होता है पर कभी आता नहीं?'), [t('The bus', 'बस'), t('Tomorrow', 'कल'), t('Summer', 'गर्मी')], 1, t('When it comes, it has a new name.', 'आते ही उसका नाम बदल जाता है।')],
    ['bulb', t('What fills a whole room but takes no space?', 'क्या पूरा कमरा भर देती है पर जगह नहीं घेरती?'), [t('Light', 'रोशनी'), t('A sofa', 'सोफ़ा'), t('Water', 'पानी')], 0, t('Look at the picture.', 'तस्वीर देखो।')],
    ['pencil', t('What has keys but opens no lock?', 'किसमें बहुत सारी "की" होती हैं पर ताला एक भी नहीं खुलता?'), [t('A door', 'दरवाज़ा'), t('A piano', 'पियानो'), t('A chest', 'संदूक')], 1, t('It makes music.', 'उससे संगीत बजता है।')],
    ['snail', t('A wall is 5 m. A snail climbs 3 m each day and slips 2 m each night. On which day is it on top?', 'दीवार 5 मीटर है। घोंघा दिन में 3 मीटर चढ़ता है, रात में 2 फिसलता है। किस दिन ऊपर पहुँचेगा?'), [t('Day 3', 'तीसरे'), t('Day 4', 'चौथे'), t('Day 5', 'पाँचवें')], 0, t('At the top it does not slip any more.', 'ऊपर पहुँचकर वह फिसलता नहीं।')],
    ['car', t('What can go around the world and stay in a corner?', 'क्या कोने में रहकर भी दुनिया घूम लेता है?'), [t('A car', 'कार'), t('A stamp', 'डाक टिकट'), t('A spider', 'मकड़ी')], 1, t('Look at an envelope.', 'लिफ़ाफ़ा देखो।')],
    ['duck', t('If yesterday was Monday, what is the day after tomorrow?', 'अगर बीता कल सोमवार था, तो आने वाला परसों क्या होगा?'), [t('Wednesday', 'बुधवार'), t('Thursday', 'गुरुवार'), t('Friday', 'शुक्रवार')], 1, t('First find out what today is.', 'पहले पता करो आज क्या है।')],
    ['sleepy', t('What can you catch but never throw?', 'क्या पकड़ लेता है पर फेंका नहीं जा सकता?'), [t('A ball', 'गेंद'), t('A cold', 'ज़ुकाम'), t('A fish', 'मछली')], 1, t('Achoo!', 'आछीं!')],
    ['apple', t('How many times can you take 5 away from 25?', '25 में से 5 कितनी बार घटा सकते हो?'), [t('Once', 'एक बार'), t('5 times', '5 बार'), t('25 times', '25 बार')], 0, t('After the first time, is it still 25?', 'पहली बार के बाद क्या वह 25 ही रहा?'), t('After that it is 20, not 25.', 'उसके बाद वह 20 है, 25 नहीं।')],
    ['drop', t('What runs all day but never gets tired?', 'क्या दिन भर बहती है पर थकती नहीं?'), [t('A cat', 'बिल्ली'), t('A river', 'नदी'), t('A girl', 'लड़की')], 1, t('It ends in the sea.', 'वह समुद्र में मिलती है।')],
    ['ball', t('5 machines make 5 toys in 5 minutes. How long do 100 machines need for 100 toys?', '5 मशीनें 5 मिनट में 5 खिलौने बनाती हैं। 100 मशीनों को 100 खिलौने बनाने में कितना समय लगेगा?'), [t('5 minutes', '5 मिनट'), t('20 minutes', '20 मिनट'), t('100 minutes', '100 मिनट')], 0, t('One machine, one toy: how long?', 'एक मशीन, एक खिलौना: कितना समय?')],
    ['flower', t("Ria's mother has 3 girls: Lala, Lulu and…?", 'रिया की माँ की 3 बेटियाँ हैं: लाला, लुलु और…?'), [t('Lili', 'लिली'), t('Lola', 'लोला'), t('Ria', 'रिया')], 2, t('Read the first word again.', 'पहला शब्द फिर से पढ़ो।')],
    ['ant', t('The more you take, the more you leave behind. What?', 'जितने आगे बढ़ो, उतने पीछे छूटते हैं। क्या?'), [t('Footprints', 'पैरों के निशान'), t('Sweets', 'मिठाई'), t('Photos', 'फ़ोटो')], 0, t('Look behind you on the sand.', 'रेत पर पीछे मुड़कर देखो।')],
    ['feather', t('What is lighter than a feather, yet nobody can hold it for an hour?', 'पंख से हल्की, फिर भी कोई घंटे भर रोक नहीं सकता। क्या?'), [t('A rock', 'चट्टान'), t('Your breath', 'साँस'), t('A hand', 'हथेली')], 1, t('In… and out…', 'अंदर… और बाहर…')],
    ['bone', t('What has legs but never walks?', 'किसके पैर हैं पर चलती नहीं?'), [t('A table', 'मेज़'), t('A duck', 'बत्तख'), t('An ant', 'चींटी')], 0, t('You eat at it.', 'उस पर खाना खाते हैं।')],
    ['cat', t('3 cats catch 3 mice in 3 minutes. How many cats catch 100 mice in 100 minutes?', '3 बिल्लियाँ 3 मिनट में 3 चूहे पकड़ती हैं। 100 मिनट में 100 चूहे कितनी बिल्लियाँ पकड़ेंगी?'), ['3', '33', '100'], 0, t('Three cats catch one mouse a minute.', '3 बिल्लियाँ हर मिनट 1 चूहा पकड़ती हैं।')],
    ['cake', t('Divide 10 by a half, then add 5', '10 को आधे (½) से भाग दो, फिर 5 जोड़ो'), ['10', '15', '25'], 2, t('How many halves fit into 10?', '10 में कितने आधे होते हैं?')],
    ['hat', t('What has a neck but no head?', 'किसकी गर्दन है पर सिर नहीं?'), [t('A bottle', 'बोतल'), t('A lion', 'शेर'), t('A hat', 'टोपी')], 0, t('You drink from it.', 'उससे पानी पीते हैं।')],
    ['ball', t('A bat and a ball cost 11 coins. The bat costs 10 more than the ball. The ball costs…', 'बल्ला और गेंद 11 सिक्कों के हैं। बल्ला गेंद से 10 सिक्के महँगा है। गेंद कितने की है?'), ['½', '1', '10'], 0, t('If the ball were 1, the bat would be 11.', 'गेंद 1 की होती तो बल्ला 11 का होता।'), t('10½ + ½ = 11', '10½ + ½ = 11')],
  ].map(([pic, q, list, good, hint, msg]) => ({
    q, hint, sig: q.en, sol: [tap('ans' + good)],
    setup(L) {
      L.add(A('pic', pic, 0.5, 0.2, 0.32));
      list.forEach((label, i) => L.add(BTN('ans' + i, label, 0.5, 0.5 + i * 0.18, 0.74, 0.14, {
        onTap: (L2, o) => (i === good ? L2.win(msg) : L2.fail(o)),
      })));
    },
  }));

  // ---- 7. The answer is inside the question ----
  F.inside = [
    [t('Give the dog a bone {thing}', 'कुत्ते को हड्डी दो {thing}'), 'dog', 'bone', null],
    [t('The rabbit wants a carrot {thing} but the garden is empty', 'खरगोश को गाजर {thing} चाहिए, पर बगीचा खाली है'), 'rabbit', 'carrot', null],
    [t('The door is locked and there is no key {thing} here', 'दरवाज़ा बंद है और यहाँ कोई चाबी {thing} नहीं है'), 'door', 'key', 'doorOpen'],
    [t('The bee is looking for a flower {thing}', 'मधुमक्खी फूल {thing} ढूंढ रही है'), 'bee', 'flower', null],
    [t('No sun {thing} means no summer', 'सूरज {thing} नहीं तो गर्मी नहीं'), 'snowman', 'sun', 'drop'],
    [t('Who took the light bulb {thing} from this house?', 'इस घर का बल्ब {thing} किसने लिया?'), 'houseDark', 'bulb', 'houseLit'],
    [t('A boat with no water {thing} goes nowhere', 'पानी {thing} के बिना नाव कहीं नहीं जाती'), 'boat', 'drop', null],
    [t('Pop it! No needles, no nails {thing}', 'इसे फोड़ो! न सुई, न कील {thing}'), 'balloon', 'nail', 'drop'],
  ].map(([q, who, thing, after]) => ({
    q, sig: who + thing, hint: t('You can pick up the picture in the question.', 'सवाल के अंदर बनी तस्वीर उठाई जा सकती है।'), sol: [drag('thing', 0.5, 0.5), wait(1)],
    setup(L) {
      if (who === 'houseDark') L.setBg(['#1d1a44', '#332c6b', true]);
      const target = L.add(A('target', who === 'houseDark' ? 'house' : who, 0.5, 0.5, 0.46, { onTap: no }));
      L.add(A('thing', thing, 0.5, -0.1, 0.1, {
        anchor: 'q', big: 0.2, draggable: true, z: 5, onTap: (L2, o) => L2.pop(o),
        onDrop(L2, o) {
          if (!near(o, 0.5, 0.5, 0.3)) { o.anchor = 'q'; return; }
          o.draggable = false;
          if (after) { target.art = after; L2.remove('thing'); } else { o.x = 0.72; o.y = 0.68; }
          if (who === 'houseDark') L2.setBg(null);
          L2.pop(target);
          L2.after(0.7, () => L2.win(t('It was in the question all along.', 'जवाब सवाल में ही था।')));
        },
      }));
    },
  }));

  // ---- 8. Tap a lot, tap exactly, or do not tap at all ----
  const tapMany = (q, a, times, after, hint) => ({
    q, hint, sig: a + times, sol: [...Array(times).fill(tap('it')), wait(1)],
    setup(L) {
      let n = 0;
      L.add(A('it', a, 0.5, 0.5, 0.34, {
        onTap(L2, o) {
          n += 1;
          L2.pop(o);
          o.rot = n % 2 ? 0.1 : -0.1;
          o.s = 0.34 + (0.2 * n) / times;
          if (n < times) return;
          o.art = after; o.rot = 0; o.onTap = null;
          L2.after(0.6, () => L2.win());
        },
      }));
    },
  });
  const tapExact = (n, q, label) => ({
    q, sig: 'exact' + n, hint: t('Count, then stop. Do nothing more.', 'गिनो, फिर रुक जाओ। और कुछ मत करो।'), sol: [...Array(n).fill(tap('it')), wait(2.5)],
    setup(L) {
      let c = 0, last = 0;
      L.add(BTN('it', label, 0.5, 0.5, 0.56, 0.3, {
        color: '#ff5d6c',
        onTap(L2, o) {
          c += 1; last = L2.t;
          L2.pop(o);
          if (c > n) { L2.fail(o, t('Too many! Start again.', 'ज़्यादा हो गया! फिर से गिनो।')); c = 0; }
        },
      }));
      L.update = (L2) => {
        if (c && L2.t - last > 1.8) {
          if (c === n) L2.win(t('Exactly right.', 'बिल्कुल सही।'));
          else { L2.fail(L2.get('it'), t('Not enough. Start again.', 'कम रह गए। फिर से गिनो।')); c = 0; }
        }
      };
    },
  });
  const beStill = (q, a, after, seconds, tempt, fail, msg) => ({
    q, sig: 'still' + a, hint: t('Sometimes the best move is no move.', 'कभी-कभी कुछ न करना ही सही होता है।'), sol: [wait(seconds + 1.5)],
    onEmpty: (L) => L.state.touch(null),
    setup(L) {
      let from = L.t;
      const touch = (o) => { from = L.t; L.fail(o, fail); };
      L.state.touch = touch;
      const it = L.add(A('it', a, 0.5, 0.42, 0.46, { onTap: (L2, o) => touch(o) }));
      if (tempt) L.add(BTN('tempt', tempt, 0.5, 0.86, 0.6, 0.15, { color: '#2fb894', onTap: (L2, o) => touch(o) }));
      let done = false;
      L.update = (L2) => {
        const k = (L2.t - from) / seconds;
        if (a === 'ice') it.s = 0.46 - 0.2 * Math.min(1, k);
        if (k >= 1 && !done) { done = true; it.art = after; it.s = 0.46; it.onTap = null; L2.pop(it); L2.after(0.7, () => L2.win(msg)); }
      };
    },
  });
  F.touch = [
    tapMany(t('Pop the balloon', 'गुब्बारा फोड़ो'), 'balloon', 7, 'drop', t('Keep going!', 'लगे रहो!')),
    beStill(t('Do not touch anything', 'कुछ मत छुओ'), 'mascot', 'mascot', 5, t('Tap me!', 'मुझे दबाओ!'), t('I said nothing!', 'कहा था, कुछ नहीं!'), t('Well done, you did nothing.', 'शाबाश, तुमने कुछ नहीं किया।')),
    tapExact(3, t('Tap the button exactly 3 times', 'बटन को ठीक 3 बार दबाओ'), t('Tap', 'दबाओ')),
    beStill(t('Let the ice melt', 'बर्फ़ पिघलने दो'), 'ice', 'drop', 6, null, t('Cold fingers! It froze again.', 'ठंडी उँगलियाँ! फिर जम गई।'), null),
    {
      q: t('Get an apple', 'एक सेब लाओ'), sig: 'shake', hint: t('Shake the tree.', 'पेड़ हिलाओ।'), sol: [...Array(5).fill(tap('tree')), wait(1.2), tap('apple')],
      setup(L) {
        let n = 0, fall = 0;
        const apple = L.add(A('apple', 'apple', 0.52, 0.22, 0.1, { z: 2, noHit: true, hidden: true, onTap: (L2) => L2.win() }));
        L.add(A('tree', 'tree', 0.5, 0.42, 0.7, { onTap(L2, o) { n += 1; o.shakeT = L2.t; L2.sound('bump'); if (n === 5) { apple.hidden = false; fall = 1; } } }));
        L.update = (L2, dt) => { if (fall) { apple.y = Math.min(0.88, apple.y + dt * 0.9); if (apple.y >= 0.88) { apple.noHit = false; apple.x = 0.7; } } };
      },
    },
    tapExact(7, t('Tap exactly 7 times. The button will not help you count', 'ठीक 7 बार दबाओ। बटन गिनने में मदद नहीं करेगा'), t('Again!', 'और!')),
    beStill(t('Let the baby bird come out by itself', 'चूज़े को खुद बाहर आने दो'), 'egg', 'hatch', 7, t('Help it', 'मदद करो'), t('Shh, it needs time.', 'श्श, उसे समय चाहिए।'), t('Patience wins.', 'सब्र का फल मीठा।')),
    tapMany(t('What is inside the rock?', 'पत्थर के अंदर क्या है?'), 'rock', 12, 'star', t('Rocks are hard. Tap a lot.', 'पत्थर सख़्त है। बहुत बार टैप करो।')),
    beStill(t('Let him sleep', 'इसे सोने दो'), 'sleepy', 'sun', 8, t('Wake up!', 'उठो!'), t('Hey! Five more minutes…', 'अरे! बस पाँच मिनट और…'), t('Good morning!', 'सुप्रभात!')),
    tapExact(12, t('Tap one dozen times', 'एक दर्जन बार दबाओ'), t('Tap me 10 times', 'मुझे 10 बार दबाओ')),
  ];

  // ---- 9. Build a number ----
  // [target, tiles, mode, how many joins]
  F.build = [
    ['12', [1, 2, 5, 9], 'join', 1], ['15', [7, 8, 4, 9], 'sum', 1], ['21', [1, 2, 7, 9], 'join', 1], ['17', [8, 9, 3, 5], 'sum', 1],
    ['20', [5, 6, 9, 8], 'sum', 2], ['45', [5, 4, 8, 2], 'join', 1], ['24', [6, 4, 7, 9], 'times', 1], ['100', [0, 1, 0, 6], 'join', 2],
    ['36', [4, 9, 5, 7], 'times', 1], ['18', [3, 8, 7, 9], 'sum', 2], ['321', [1, 2, 3, 6], 'join', 2], ['60', [5, 4, 3, 7], 'times', 2],
  ].map(([goal, list, mode, joins], n) => {
    const calc = (a, b) => (mode === 'sum' ? String(+a + +b) : mode === 'times' ? String(+a * +b) : String(a) + String(b));
    // Find an answer by trying every order.
    let best = null;
    const go = (val, used, order) => {
      if (best) return;
      if (used.length === joins + 1) { if (val === goal) best = order; return; }
      list.forEach((v, i) => { if (!used.includes(i)) go(calc(val, v), [...used, i], [...order, i]); });
    };
    list.forEach((v, i) => go(String(v), [i], [i]));
    const spots = SPOTS[4], sol = [];
    const [sx, sy] = spots[best[0]];
    // The first tile stays; each next one lands on its right side.
    best.slice(1).forEach((i) => sol.push(drag('n' + i, sx + 0.06, sy)));
    return {
      q: { sum: t(`Add up to ${goal}`, `जोड़कर ${goal} बनाओ`), times: t(`Multiply to get ${goal}`, `गुणा करके ${goal} बनाओ`), join: t(`Make ${goal}. Adding will not work`, `${goal} बनाओ। जोड़ने से नहीं बनेगा`) }[mode],
      hint: mode === 'join' ? t('Put the digits side by side.', 'अंकों को पास-पास रखो।') : joins > 1 ? t('You need three of the tiles.', 'तीन टाइलें लगेंगी।') : t('Drag one tile onto another.', 'एक टाइल को दूसरी पर रखो।'),
      sig: goal + mode, sol: [...sol, wait(1)],
      setup(L) {
        let left = joins;
        const tiles = list.map((v, i) => L.add(TILE('n' + i, String(v), ...spots[i], 0.22, 0.22, {
          draggable: true, z: 1, onTap: (L2, o) => L2.pop(o),
          onDrop(L2, o) {
            const to = tiles.find((x) => x !== o && !x.hidden && near(o, x.x, x.y, 0.18));
            if (!to) return;
            to.label = o.x < to.x ? calc(o.label, to.label) : calc(to.label, o.label);
            to.w = Math.max(0.22, 0.1 + to.label.length * 0.08);
            o.hidden = true;
            left -= 1;
            L2.pop(to);
            if (to.label === goal && left === 0) { to.color = '#2fb894'; to.textColor = '#fff'; L2.after(0.5, () => L2.win()); }
            else if (left === 0) { L2.fail(to, t(`That makes ${to.label}`, `यह ${to.label} बन गया`)); L2.after(1, () => L2.reset()); left = -1; }
          },
        })));
      },
    };
  });

  // ---- 10. Turn a card to fix the sum ----
  F.fix = [
    [['2', '+', '3', '=', '6'], [1]], [['3', '+', '6', '=', '12'], [2]], [['4', '×', '5', '=', '9'], [1]], [['9', '+', '1', '=', '7'], [0]],
    [['6', '+', '6', '=', '18'], [0, 2]], [['7', '+', '2', '=', '14'], [1]], [['9', '×', '4', '=', '10'], [0, 1]], [['6', '×', '2', '=', '11'], [0, 1]],
    [['2', '+', '6', '=', '18'], [1, 2]], [['9', '+', '6', '=', '81'], [1, 2]],
  ].map(([cards, fix]) => {
    const flip = { 6: '9', 9: '6', '+': '×', '×': '+' };
    const ok = (c) => (c[1] === '+' ? +c[0] + +c[2] : +c[0] * +c[2]) === +c[4];
    return {
      q: t('Make this true', 'इसे सही बनाओ'), sig: cards.join(''), hint: t('Some signs and numbers change when you turn them.', 'कुछ अंक और निशान घुमाने पर बदल जाते हैं।'), sol: [...fix.map((i) => tap('c' + i)), wait(1)],
      setup(L) {
        const now = cards.slice();
        row(5, 0.45, 0.19).forEach(([x, y], i) => {
          const c = cards[i];
          if (c === '=') { L.add(TX('c' + i, '=', x, y, 0.16)); return; }
          L.add(TILE('c' + i, c, x, y, 0.17, 0.25, {
            onTap(L2, o) {
              if (!flip[now[i]]) { L2.fail(o, t('This one stays the same.', 'यह नहीं बदलता।')); return; }
              now[i] = flip[now[i]];
              o.label = now[i];
              L2.pop(o);
              if (ok(now)) { for (let j = 0; j < 5; j++) { const q = L2.get('c' + j); q.onTap = null; if (q.kind === 'tile') q.color = '#b9f0dd'; } L2.after(0.6, () => L2.win()); }
            },
          }));
        });
      },
    };
  });

  // ---- 11. In the right order ----
  // Items are listed in the correct order. "!" marks one that must not be tapped.
  F.order = [
    [t('Tap 1 to 5 in order', '1 से 5 तक क्रम से टैप करो'), ['1', '2', '3', '4', '5'], null],
    [t('From small to big, in real life', 'असली दुनिया में छोटे से बड़े'), ['ant', 'mouse', 'cow', 'whale'], null],
    [t('From slowest to fastest', 'सबसे धीमे से सबसे तेज़'), ['snail', 'bike', 'car', 'plane'], null],
    [t('From biggest number to smallest', 'बड़ी संख्या से छोटी संख्या'), ['31', '30', '13', '3'], null],
    [t('How does a chick grow up?', 'चूज़ा कैसे बड़ा होता है?'), ['egg', 'hatch', 'chick', 'duck!'], t('It is not a duck.', 'वह बत्तख नहीं है।')],
    [t('Only even numbers, small to big', 'सिर्फ़ सम संख्याएँ, छोटी से बड़ी'), ['2', '4', '6', '8', '5!', '7!'], t('Even numbers split into two equal halves.', 'सम संख्या दो बराबर हिस्सों में बँटती है।')],
    [t('From lightest to heaviest', 'सबसे हल्के से सबसे भारी'), ['feather', 'apple', 'dog', 'car', 'whale'], null],
    [t('Count down from 3 to -1', '3 से -1 तक उल्टी गिनती'), ['3', '2', '1', '0', '-1', '-3!'], t('Zero comes after one.', 'एक के बाद शून्य आता है।')],
    [t('Fewest legs first', 'पहले सबसे कम पैर वाला'), ['fish', 'bird', 'cow', 'ant', 'spider'], t('Fish 0, bird 2, cow 4, ant 6, spider 8.', 'मछली 0, चिड़िया 2, गाय 4, चींटी 6, मकड़ी 8।')],
    [t('From near to far', 'पास से दूर'), ['tree', 'cloud', 'moon', 'sun', 'star'], t('The Moon is closer than the Sun.', 'चाँद सूरज से पास है।')],
    [t('From smallest part to biggest', 'सबसे छोटे हिस्से से सबसे बड़े'), ['1/8', '1/4', '1/2', '1', '2'], null],
    [t('Only odd numbers, big to small', 'सिर्फ़ विषम संख्याएँ, बड़ी से छोटी'), ['19', '15', '9', '7', '3', '12!', '18!', '6!'], null],
  ].map(([q, list, hint], n) => {
    const seq = list.filter((x) => !x.endsWith('!')), all = list.map((x) => x.replace('!', '')), isNum = /^[-\d/]+$/.test(all[0]);
    const place = mix(all, n + 21);
    return {
      q, sig: list.join(), hint: hint || t('Find the first one, then the next.', 'पहले वाला ढूंढो, फिर अगला।'), sol: [...seq.map((_, i) => tap('o' + i)), wait(1)],
      setup(L) {
        let at = 0;
        const objs = place.map((v, i) => {
          const [x, y] = SPOTS[place.length][i], k = seq.indexOf(v), id = k >= 0 ? 'o' + k : 'x' + i;
          const size = 0.27 - (all.indexOf(v) % 5) * 0.025;
          return L.add(Object.assign(isNum ? TILE(id, v, x, y, 0.2, 0.2) : A(id, v, x, y, all.length > 5 ? 0.18 : size), {
            onTap(L2, o) {
              if (k !== at) { L2.fail(o); at = 0; objs.forEach((z) => { z.alpha = 1; z.noHit = false; }); return; }
              at += 1; o.alpha = 0.3; o.noHit = true;
              L2.pop(o);
              if (at === seq.length) L2.after(0.4, () => L2.win());
            },
          }));
        });
      },
    };
  });

  // ---- 12. Wipe the foggy window ----
  F.fog = [
    ['cat', ['dog']], ['key', ['nail', 'bone']], ['fish', ['leaf', 'banana']], ['frog', ['turtle', 'cactus']], ['bee', ['bird', 'plane', 'ant']],
    ['lemon', ['egg', 'ball', 'balloon']], ['spider', ['ant', 'snail', 'mouse']], ['hat', ['cup', 'bulb', 'gift', 'cake']], ['carrot', ['pencil', 'rocket', 'nail', 'candle']], ['star', ['flower', 'snowflake', 'sun', 'leaf']],
  ].map(([good, bad], n) => {
    const items = mix([good, ...bad], n + 31), N = 12;
    const spots = items.length === 2 ? [[0.27, 0.4], [0.72, 0.46]] : SPOTS[items.length].map(([x, y]) => [x, y * 0.82]);
    const [gx, gy] = spots[items.indexOf(good)];
    return {
      q: t(`The window is foggy. Find the ${NAME[good].en}`, `खिड़की धुंधली है। ढूंढो: ${NAME[good].hi}`), sig: good + bad, hint: t('Wipe the glass with the sock.', 'मोज़े से शीशा साफ़ करो।'),
      sol: [drag('wipe', gx, gy), drag('wipe', 0.9, 0.93), tap(good)],
      setup(L) {
        const clear = new Set(), cell = (x, y) => Math.floor(x * N) + ',' + Math.floor(y * N);
        L.add({ id: 'frame', kind: 'custom', x: 0.5, y: 0.41, w: 0.98, h: 0.82, z: 0, noHit: true, draw(c, k) { k.sticker(-k.w / 2, -k.h / 2, k.w, k.h, k.m * 0.05, '#bfe3ff', 0, k.m * 0.02); } });
        items.forEach((a, i) => L.add(A(a, a, ...spots[i], 0.2, {
          z: 1, onTap(L2, o) {
            if (!clear.has(cell(o.x, o.y))) { L2.fail(null, t('Too foggy to be sure.', 'धुंध में साफ़ नहीं दिख रहा।')); return; }
            if (a === good) L2.win(); else L2.fail(o);
          },
        })));
        L.add({ id: 'fog', kind: 'custom', x: 0.5, y: 0.5, w: 1, h: 1, z: 2, noHit: true, draw(c, k) {
          c.beginPath(); c.roundRect(-0.48 * k.w, -0.49 * k.h, 0.96 * k.w, 0.8 * k.h, k.m * 0.04); c.clip();
          c.fillStyle = '#dbe9f3';
          c.beginPath();
          for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
            if (clear.has(i + ',' + j)) continue;
            const x = Math.floor((i / N - 0.5) * k.w), y = Math.floor((j / N - 0.5) * k.h);
            c.rect(x, y, Math.floor(((i + 1) / N - 0.5) * k.w) - x, Math.floor(((j + 1) / N - 0.5) * k.h) - y);
          }
          c.fill();
          c.fillStyle = '#eef6fb'; c.globalAlpha = 0.5;
          for (const [x, y, r] of [[-0.25, -0.28, 0.1], [0.22, -0.1, 0.13], [-0.12, 0.12, 0.11]]) {
            if (clear.has(cell(x + 0.5, y + 0.5))) continue;
            c.beginPath(); c.arc(x * k.w, y * k.h, r * k.m, 0, 7); c.fill();
          }
        } });
        L.add(A('wipe', 'sock', 0.5, 0.93, 0.2, {
          z: 3, draggable: true, onTap: (L2, o) => L2.pop(o),
          onDrag(L2, o) { for (let dx = -0.12; dx <= 0.121; dx += 0.06) for (let dy = -0.12; dy <= 0.121; dy += 0.06) if (dx * dx + dy * dy < 0.017) clear.add(cell(o.x + dx, o.y + dy)); },
        }));
      },
    };
  });

  // ---- 13. Dark room ----
  F.dark = [
    ['cat', ['dog', 'mouse']], ['key', ['nail', 'pencil', 'bone']], ['apple', ['ball', 'lemon', 'balloon']], ['mouse', ['cat', 'rabbit', 'frog', 'dog']],
    ['snail', ['turtle', 'ant', 'spider', 'mushroom']], ['glasses', ['bike', 'scissors', 'key', 'bone', 'fish']], ['chick', ['duck', 'bird', 'lemon', 'star', 'bee', 'cheese']], ['ant', ['spider', 'bee', 'snail', 'nail', 'feather', 'leaf', 'key']],
  ].map(([good, bad], n) => {
    const items = mix([good, ...bad], n + 41), spots = SPOTS[items.length], [gx, gy] = spots[items.indexOf(good)];
    return {
      q: t(`The lights are out. Find the ${NAME[good].en}`, `बत्ती गुल है। ढूंढो: ${NAME[good].hi}`), sig: good + bad, hint: t('Carry the candle around.', 'मोमबत्ती लेकर घूमो।'),
      sol: [drag('light', gx + (gx > 0.5 ? -0.13 : 0.13), gy + (gy > 0.5 ? -0.05 : 0.05)), tap(good)],
      setup(L) {
        L.setBg(['#1b1740', '#1b1740', true]);
        const light = L.add(A('light', 'candle', 0.5, 0.96, 0.16, { z: 4, draggable: true, onTap: (L2, o) => L2.pop(o) }));
        items.forEach((a, i) => L.add(A(a, a, ...spots[i], n > 4 ? 0.15 : 0.18, {
          onTap(L2, o) {
            if (L2.dist(o, light) > 0.27) { L2.fail(null, t('Too dark to tell.', 'अँधेरे में कुछ नहीं दिखता।')); return; }
            if (a === good) L2.win(); else L2.fail(o);
          },
        })));
        L.add({ id: 'night', kind: 'custom', x: 0.5, y: 0.5, w: 1, h: 1, z: 3, noHit: true, draw(c, k) {
          const x = (light.x - 0.5) * k.m, y = (light.y - 0.5) * k.m, R = k.m * (0.25 + Math.sin(k.t * 7) * 0.006), far = k.m * 1.1;
          c.beginPath();
          c.rect(-far, -far, far * 2, far * 2);
          c.arc(x, y, R, 0, Math.PI * 2, true);
          c.save(); c.clip('evenodd'); c.fillStyle = '#1b1740'; c.fillRect(-k.m / 2, -k.m / 2, k.m, k.m); c.restore();
          c.beginPath(); c.arc(x, y, R, 0, 7);
          c.fillStyle = 'rgba(255,220,120,0.16)'; c.fill();
        } });
      },
    };
  });

  // ---- 14. Too quick for a finger ----
  F.catch = [
    [t('Catch the bee', 'मधुमक्खी पकड़ो'), 'bee', 'jar', 0.22], [t('Catch the mouse', 'चूहा पकड़ो'), 'mouse', 'box', 0.26], [t('Catch the frog', 'मेंढक पकड़ो'), 'frog', 'hat', 0.3],
    [t('Catch the bird', 'चिड़िया पकड़ो'), 'bird', 'box', 0.34], [t('Catch the spider', 'मकड़ी पकड़ो'), 'spider', 'cup', 0.38], [t('Catch the falling star', 'टूटता तारा पकड़ो'), 'star', 'jar', 0.44],
  ].map(([q, who, tool, speed], n) => ({
    q, sig: who, hint: t('Fingers are too slow. Cover it with something.', 'उँगली से नहीं होगा। किसी चीज़ से ढक दो।'), sol: [['dragTo', 'tool', 'it'], wait(1)],
    setup(L) {
      if (who === 'star') L.setBg(['#1d1a44', '#3c357e', true]);
      let caught = false, phase = n;
      const it = L.add(A('it', who, 0.5, 0.3, 0.15, { onTap(L2, o) { phase += 2.1; L2.fail(o, t('Too quick!', 'बहुत तेज़ है!')); } }));
      L.add(A('tool', tool, 0.5, 0.86, 0.26, {
        z: 3, draggable: true, onTap: (L2, o) => L2.pop(o),
        onDrop(L2, o) {
          if (L2.dist(o, it) > 0.16) return;
          caught = true; o.draggable = false; it.x = o.x; it.y = o.y; it.onTap = null;
          L2.pop(o);
          L2.after(0.6, () => L2.win(t('Got it! Now let it go again.', 'पकड़ लिया! अब इसे छोड़ दो।')));
        },
      }));
      L.update = (L2, dt) => {
        if (caught) return;
        phase += dt * speed * 5;
        it.x = 0.5 + Math.sin(phase * 0.9) * 0.36;
        it.y = 0.33 + Math.sin(phase * 1.7 + 1) * 0.2;
        it.flipX = Math.cos(phase * 0.9) > 0;
      };
    },
  }));

  // ---- 15. Look behind everything ----
  F.behind = [
    ['key', ['box', 'hat', 'books'], 1], ['ball', ['tree', 'house', 'bus'], 2], ['bone', ['gift', 'box', 'umbrella', 'cactus'], 0], ['cheese', ['books', 'cup', 'hat', 'box'], 3],
    ['egg', ['tree', 'tree', 'tree', 'house'], 1], ['ant', ['elephant', 'cow', 'lion', 'pig'], 0], ['mouse', ['cheese', 'cat', 'box', 'gift', 'books'], 1], ['sock', ['house', 'bus', 'gift', 'cloud', 'tree'], 3],
    ['star', ['cloud', 'moon', 'cloud', 'cloud', 'balloon'], 4], ['leaf', ['turtle', 'frog', 'cactus', 'tree', 'snail'], 0], ['nail', ['hammer', 'box', 'magnet', 'door', 'books', 'hat'], 2], ['bee', ['tree', 'bus', 'cloud', 'cake', 'umbrella', 'honey'], 5],
  ].map(([thing, covers, at]) => {
    const spots = SPOTS[covers.length], [x, y] = spots[at];
    return {
      q: find(thing), sig: thing + covers, hint: t('Move things out of the way.', 'चीज़ें हटाकर देखो।'), sol: [drag('c' + at, x > 0.5 ? x - 0.3 : x + 0.3, y > 0.5 ? y - 0.25 : y + 0.25), tap('thing')],
      setup(L) {
        L.add(A('thing', thing, x, y, 0.1, { z: 0, onTap: (L2) => L2.win() }));
        covers.forEach((c, i) => L.add(A('c' + i, c, ...spots[i], covers.length > 4 ? 0.26 : 0.31, { z: 2 + i, draggable: true, onTap: (L2, o) => L2.fail(o, t('Not here on top.', 'ऊपर तो नहीं है।')) })));
      },
    };
  });

  // ---- 16. Trust the scales, not your eyes ----
  // Each pair: left is heavier. The order of names is heavy to light.
  F.scale = [
    [['mouse', 'elephant'], ['elephant', 'whale'], 'heavy', 'mouse'], [['ball', 'car'], ['feather', 'ball'], 'heavy', 'feather'],
    [['apple', 'melon'], ['melon', 'cake'], 'light', 'cake'], [['ant', 'cow'], ['cow', 'lion'], 'light', 'lion'],
    [['duck', 'bus'], ['chick', 'duck'], 'heavy', 'chick'], [['rock', 'snail'], ['balloon', 'rock'], 'light', 'snail'],
    [['bee', 'pig'], ['egg', 'bee'], ['pig', 'boat'], 'light', 'boat'], [['key', 'house'], ['house', 'tree'], ['bone', 'key'], 'heavy', 'bone'],
  ].map((d, n) => {
    const good = d[d.length - 1], ask = d[d.length - 2], pairs = d.slice(0, -2), items = mix([...new Set(pairs.flat())], n + 51);
    return {
      q: ask === 'heavy' ? t('Here, which one is the heaviest?', 'यहाँ सबसे भारी कौन है?') : t('Here, which one is the lightest?', 'यहाँ सबसे हल्का कौन है?'),
      sig: d.join(), hint: t('The heavy side goes down. Compare the scales.', 'भारी वाला नीचे जाता है। तराज़ू मिलाकर देखो।'), sol: [tap('p_' + good)],
      setup(L) {
        pairs.forEach(([a, b], i) => L.add({
          id: 'scale' + i, kind: 'custom', x: pairs.length === 3 ? [0.26, 0.74, 0.5][i] : 0.26 + i * 0.48, y: pairs.length === 3 ? [0.2, 0.2, 0.55][i] : 0.36, w: 0.46, h: 0.3, noHit: true,
          draw(c, k) {
            const side = (i + n) % 2 ? 1 : -1, w = k.w * 0.32, tilt = k.h * 0.14, s = k.w * 0.38;
            c.strokeStyle = k.INK; c.lineWidth = k.m * 0.012;
            c.fillStyle = '#6c63b5';
            c.beginPath(); c.moveTo(0, k.h * 0.12); c.lineTo(k.w * 0.09, k.h * 0.46); c.lineTo(-k.w * 0.09, k.h * 0.46); c.closePath(); c.fill(); c.stroke();
            c.lineWidth = k.m * 0.022;
            c.beginPath(); c.moveTo(side * w * 1.35, k.h * 0.12 + tilt * 1.35); c.lineTo(-side * w * 1.35, k.h * 0.12 - tilt * 1.35); c.stroke();
            [[a, side], [b, -side]].forEach(([p, sd]) => { c.save(); c.translate(sd * w, k.h * 0.12 + sd * side * tilt - s * 0.5); TS_ART.draw(c, p, s, { dpr: k.dpr }); c.restore(); });
          },
        }));
        row(items.length, 0.87, 0.24).forEach(([x, y], i) => {
          L.add(TILE('p_' + items[i], '', x, y, 0.21, 0.21, { face: items[i], onTap: items[i] === good ? (L2) => L2.win(t('The scales never lie.', 'तराज़ू झूठ नहीं बोलता।')) : no }));
        });
      },
    };
  });

  // ---- 17. Count the shapes ----
  // tri: lines from the top corner, floors. grid: columns, rows.
  F.shapes = [
    ['tri', 2, 2], ['squares', 2, 2], ['boxes', 3, 1], ['tri', 3, 1], ['boxes', 2, 2], ['tri', 3, 2], ['squares', 3, 3], ['tri', 4, 1], ['boxes', 3, 2], ['tri', 3, 3],
  ].map(([kind, a, b]) => {
    const sum = (n) => (n * (n + 1)) / 2;
    const total = kind === 'tri' ? sum(a) * b : kind === 'boxes' ? sum(a) * sum(b) : Array.from({ length: Math.min(a, b) }, (_, i) => (a - i) * (b - i)).reduce((p, q) => p + q);
    const labels = [...new Set([a * b, total - 1, total, total + 2, total + 3])].slice(0, 4), good = labels.indexOf(total);
    return {
      q: { tri: t('How many triangles are there?', 'कुल कितने त्रिभुज हैं?'), squares: t('How many squares are there?', 'कुल कितने वर्ग हैं?'), boxes: t('How many rectangles are there? Squares count too', 'कुल कितने आयत हैं? वर्ग भी गिनो') }[kind],
      hint: t('Small ones, then the ones made of several pieces.', 'पहले छोटे गिनो, फिर कई टुकड़ों से बने बड़े।'), sig: kind + a + b, sol: [tap('ans' + good)],
      setup(L) {
        L.add({ id: 'fig', kind: 'custom', x: 0.5, y: 0.4, w: kind === 'tri' ? 0.84 : a === b ? 0.62 : 0.84, h: kind === 'tri' || a === b ? 0.64 : (0.84 / a) * b, noHit: true, draw(c, k) {
          const w = k.w, h = k.h;
          c.strokeStyle = k.INK; c.fillStyle = '#fffaf0'; c.lineWidth = k.m * 0.016;
          c.beginPath();
          if (kind === 'tri') {
            c.moveTo(0, -h / 2); c.lineTo(w / 2, h / 2); c.lineTo(-w / 2, h / 2); c.closePath(); c.fill(); c.stroke();
            c.beginPath();
            for (let i = 1; i < a; i++) { c.moveTo(0, -h / 2); c.lineTo(-w / 2 + (w * i) / a, h / 2); }
            for (let i = 1; i < b; i++) { const f = i / b; c.moveTo((-w / 2) * f, -h / 2 + h * f); c.lineTo((w / 2) * f, -h / 2 + h * f); }
          } else {
            c.rect(-w / 2, -h / 2, w, h); c.fill();
            for (let i = 1; i < a; i++) { const x = -w / 2 + (w * i) / a; c.moveTo(x, -h / 2); c.lineTo(x, h / 2); }
            for (let i = 1; i < b; i++) { const y = -h / 2 + (h * i) / b; c.moveTo(-w / 2, y); c.lineTo(w / 2, y); }
          }
          c.stroke();
        } });
        answers(L, labels, good);
      },
    };
  });

  // ---- 18. What comes next ----
  F.next = [
    [['sun', 'moon', 'sun', 'moon'], 'sun', ['star', 'moon'], t('It takes turns.', 'बारी-बारी से आता है।')],
    [[2, 4, 6, 8], 10, [9, 12, 16], t('Two more each time.', 'हर बार 2 ज़्यादा।')],
    [[10, 8, 6, 4], 2, [0, 3, 5], t('It goes down.', 'घटता जा रहा है।')],
    [['egg', 'chick', 'chick', 'egg', 'chick'], 'chick', ['egg', 'duck'], t('One egg, two chicks, one egg…', 'एक अंडा, दो चूज़े, एक अंडा…')],
    [[1, 2, 4, 8], 16, [10, 12, 14], t('It doubles.', 'दोगुना होता है।')],
    [[1, 3, 6, 10], 15, [12, 14, 20], t('Add 2, then 3, then 4…', '2 जोड़ो, फिर 3, फिर 4…')],
    [[81, 27, 9], 3, [0, 1, 6], t('Share by three.', '3 से भाग दो।')],
    [[1, 4, 9, 16], 25, [20, 24, 32], t('1×1, 2×2, 3×3…', '1×1, 2×2, 3×3…')],
    [[1, 1, 2, 3, 5], 8, [6, 7, 10], t('Add the last two.', 'आख़िरी दो को जोड़ो।')],
    [[2, 3, 5, 7, 11], 13, [12, 14, 15], t('These numbers cannot be shared evenly.', 'ये संख्याएँ किसी से बराबर नहीं बँटतीं।')],
  ].map(([seq, good, bad, hint], n) => {
    const opts = typeof good === 'number' ? [good, ...bad].sort((a, b) => a - b) : mix([good, ...bad], n + 61), g = opts.indexOf(good), pic = typeof good !== 'number';
    return {
      q: t('What comes next?', 'आगे क्या आएगा?'), sig: seq.join(), hint, sol: [tap('ans' + g)],
      setup(L) {
        const w = Math.min(0.19, 0.96 / (seq.length + 1) - 0.02);
        row(seq.length + 1, 0.38, w + 0.02).forEach(([x, y], i) => L.add(TILE('s' + i, i < seq.length ? String(seq[i]) : '?', x, y, w, 0.24, i === seq.length ? { color: '#ffd23f' } : pic ? { face: seq[i] } : {})));
        row(opts.length, 0.8, 0.24).forEach(([x, y], i) => L.add(TILE('ans' + i, String(opts[i]), x, y, 0.21, 0.19, Object.assign({ color: pic ? '#fff' : '#4d96ff', textColor: '#fff', onTap: i === g ? (L2) => L2.win() : no }, pic ? { face: opts[i] } : {}))));
      },
    };
  });

  // ---- 19. Read it, or look at it? ----
  const INKS = { red: '#e63946', blue: '#2979ff', green: '#1f9d55', purple: '#8e44ec', orange: '#ef7d00' };
  const WORD = { red: t('RED', 'लाल'), blue: t('BLUE', 'नीला'), green: t('GREEN', 'हरा'), purple: t('PURPLE', 'बैंगनी'), orange: t('ORANGE', 'नारंगी') };
  F.words = [
    ['word', 'red', 'red:blue blue:red green:green'], ['ink', 'blue', 'green:blue blue:red red:green'], ['word', 'green', 'blue:green green:red red:blue orange:orange'],
    ['ink', 'red', 'red:purple blue:red green:blue purple:green'], ['match', '', 'red:blue green:green blue:orange purple:red'], ['ink', 'orange', 'orange:red purple:blue red:orange blue:purple green:green'],
    ['word', 'purple', 'red:purple blue:orange purple:green orange:blue green:red'], ['match', '', 'orange:red blue:green purple:purple red:orange green:blue'],
    ['ink', 'green', 'green:red red:blue blue:orange purple:green orange:purple'], ['clash', '', 'red:red blue:blue green:purple orange:orange purple:purple'],
  ].map(([mode, want, list]) => {
    const items = list.split(' ').map((x) => x.split(':'));
    const right = items.findIndex(([w, i]) => (mode === 'word' ? w === want : mode === 'ink' ? i === want : mode === 'match' ? w === i : w !== i));
    return {
      q: { word: () => t(`Tap the word that says ${WORD[want].en}`, `जिस पर "${WORD[want].hi}" लिखा है उसे दबाओ`), ink: () => t(`Tap the word painted in ${WORD[want].en.toLowerCase()} ink`, `जो ${WORD[want].hi.replace('ीला', 'ीले').replace('हरा', 'हरे')} रंग से लिखा है उसे दबाओ`), match: () => t('Which word tells the truth about its colour?', 'कौन सा शब्द अपने रंग के बारे में सच बोलता है?'), clash: () => t('Which word lies about its colour?', 'कौन सा शब्द अपने रंग के बारे में झूठ बोलता है?') }[mode](),
      hint: mode === 'word' ? t('Read it. Ignore the colour.', 'पढ़ो। रंग पर ध्यान मत दो।') : mode === 'ink' ? t('Look at the colour. Ignore the word.', 'रंग देखो। शब्द पर ध्यान मत दो।') : t('Compare each word with its colour.', 'हर शब्द को उसके रंग से मिलाओ।'),
      sig: mode + list, sol: [tap('w' + right)],
      setup(L) {
        const g = 0.94 / items.length;
        items.forEach(([w, i], k) => L.add(TILE('w' + k, WORD[w], 0.5, 0.04 + g * (k + 0.5), 0.7, g - 0.04, { textColor: INKS[i], onTap: k === right ? (L2) => L2.win() : no })));
      },
    };
  });

  // ---- 20. Clear the way ----
  F.way = [
    [t('Let the car pass', 'कार को जाने दो'), 'car', ['rock', 'cow'], '#7d789c'], [t('Let the boat sail', 'नाव को जाने दो'), 'boat', ['log', 'duck'], '#5bb8ff'], [t('Let the plane fly', 'जहाज़ को उड़ने दो'), 'plane', ['cloud', 'balloon', 'bird'], '#bfe3ff'],
    [t('Let the snail go home', 'घोंघे को घर जाने दो'), 'snail', ['leaf', 'mushroom', 'rock'], '#a9dd93'], [t('Let the bus go', 'बस को जाने दो'), 'bus', ['pig', 'log', 'box', 'cat'], '#7d789c'], [t('Let the fish swim', 'मछली को तैरने दो'), 'fish', ['whale', 'log', 'bubble', 'rock'], '#5bb8ff'],
  ].map(([q, who, stops, color]) => ({
    q, sig: who + stops, hint: t('Take everything out of the lane.', 'रास्ते से सब कुछ हटा दो।'), sol: [...stops.map((_, i) => drag('s' + i, 0.15 + i * 0.22, i % 2 ? 0.12 : 0.9)), wait(3)],
    setup(L) {
      L.add({ id: 'lane', kind: 'custom', x: 0.5, y: 0.5, w: 1, h: 0.3, z: 0, noHit: true, draw(c, k) { k.sticker(-k.w / 2, -k.h / 2, k.w, k.h, k.m * 0.04, color, 0, k.m * 0.01); } });
      const it = L.add(A('it', who, 0.86, 0.5, 0.22, { z: 1, onTap: (L2, o) => L2.fail(o, t('The way is blocked.', 'रास्ता बंद है।')) }));
      let go = false, done = false;
      const objs = stops.map((a, i) => L.add(A('s' + i, a, 0.12 + (i * 0.5) / Math.max(1, stops.length - 1), 0.5, 0.18, {
        z: 2 + i, draggable: true, onTap: (L2, o) => L2.pop(o),
        onDrop(L2) { if (objs.every((o) => Math.abs(o.y - 0.5) > 0.19)) { go = true; it.onTap = null; objs.forEach((o) => { o.draggable = false; }); } },
      })));
      L.update = (L2, dt) => { if (go) { it.x -= dt * 0.6; if (it.x < -0.15 && !done) { done = true; L2.win(); } } };
    },
  }));

  // ---- 21. More fridge problems ----
  F.fridge = [
    [t('Now put the lion in the fridge', 'अब शेर को फ्रिज में रखो'), ['elephant'], ['lion'], ['lion'], t('Is somebody already in there?', 'क्या अंदर पहले से कोई है?'), t('The elephant had to leave first!', 'पहले हाथी को निकालना पड़ा!')],
    [t('Only cold food in the fridge, please', 'फ्रिज में सिर्फ़ ठंडी खाने की चीज़ रखो'), ['alarm', 'sock'], ['icecream'], ['icecream'], t('Take out what does not belong.', 'जो नहीं होना चाहिए उसे निकालो।'), null],
    [t('Empty the fridge and close it', 'फ्रिज खाली करो और बंद करो'), ['cake', 'fish', 'melon'], [], [], t('Do not forget the door.', 'दरवाज़ा मत भूलना।'), null],
    [t('It is hot. Let all three cool down', 'गर्मी है। तीनों को ठंडक दो'), ['candle'], ['snowman', 'pig', 'dog'], ['dog', 'pig', 'snowman'], t('All three, and nothing hot.', 'तीनों, और कोई गरम चीज़ नहीं।'), null],
  ].map(([q, inn, out, want, hint, msg]) => {
    const shelf = [[0.7, 0.22], [0.7, 0.47], [0.7, 0.72]], floor = [[0.14, 0.88], [0.36, 0.88], [0.14, 0.6]], all = [...inn, ...out];
    const outSpots = [[0.12, 0.14], [0.12, 0.38], [0.33, 0.14]];
    return {
      q, hint, sig: inn + '|' + want, sol: [tap('door'), ...inn.map((a, i) => drag(a, ...outSpots[i])), ...want.map((a) => drag(a, ...shelf[want.indexOf(a)])), tap('close'), wait(1)],
      setup(L) {
        let open = false;
        const isIn = (o) => Math.abs(o.x - 0.7) < 0.2 && o.y > 0.03 && o.y < 0.95;
        const refresh = () => {
          door.hidden = open; close.hidden = !open;
          all.forEach((a) => { const o = L.get(a); o.hidden = !open && isIn(o); });
        };
        L.add({ id: 'body', kind: 'custom', x: 0.7, y: 0.49, w: 0.44, h: 0.94, z: 0, noHit: true, draw(c, k) {
          k.sticker(-k.w / 2, -k.h / 2, k.w, k.h, k.m * 0.05, '#d6efff', 0, k.m * 0.014);
          c.strokeStyle = '#8fb8d6'; c.lineWidth = k.m * 0.01;
          c.beginPath(); for (const y of [-0.17, 0.12]) { c.moveTo(-k.w * 0.44, y * k.m); c.lineTo(k.w * 0.44, y * k.m); } c.stroke();
        } });
        const door = L.add({ id: 'door', kind: 'custom', x: 0.7, y: 0.49, w: 0.44, h: 0.94, z: 6, draw(c, k) {
          k.sticker(-k.w / 2, -k.h / 2, k.w, k.h, k.m * 0.05, '#f4f1ff', 0, k.m * 0.014);
          c.strokeStyle = k.INK; c.lineWidth = k.m * 0.014;
          c.beginPath(); c.moveTo(-k.w / 2, -k.h * 0.2); c.lineTo(k.w / 2, -k.h * 0.2); c.stroke();
          c.lineWidth = k.m * 0.026;
          c.beginPath(); c.moveTo(-k.w * 0.36, -k.h * 0.4); c.lineTo(-k.w * 0.36, -k.h * 0.27); c.moveTo(-k.w * 0.36, -k.h * 0.12); c.lineTo(-k.w * 0.36, k.h * 0.1); c.stroke();
        }, onTap(L2) { open = true; L2.sound('slide'); refresh(); } });
        const close = L.add(BTN('close', t('Close', 'बंद'), 0.26, 0.36, 0.24, 0.11, { z: 0, hidden: true, onTap(L2, o) {
          open = false; L2.sound('bump');
          const now = all.filter((a) => isIn(L2.get(a))).sort().join();
          refresh();
          if (now === want.slice().sort().join()) L2.after(0.5, () => L2.win(msg));
          else L2.fail(door);
        } }));
        all.forEach((a, i) => {
          const [x, y] = i < inn.length ? shelf[i] : floor[i - inn.length];
          L.add(A(a, a, x, y, 0.19, { z: 3, draggable: true, onTap: (L2, o) => L2.pop(o), onDrop(L2, o) { if (!open && isIn(o)) { L2.fail(door, t('The door is closed.', 'दरवाज़ा बंद है।')); L2.snap(o); } } }));
        });
        refresh();
      },
    };
  });

  // ---- 22. Remember ----
  F.memory = [
    ['where', ['cat', 'ball', 'cake'], 1, 3], ['gone', ['apple', 'banana', 'lemon'], 2, 3], ['where', ['dog', 'fish', 'star', 'key'], 3, 3.5], ['where', ['frog', 'duck', 'pig', 'cow'], 0, 3.5],
    ['gone', ['car', 'bike', 'boat', 'plane'], 1, 3.5], ['where', ['hat', 'sock', 'bone', 'egg', 'leaf'], 2, 4], ['gone', ['mouse', 'rabbit', 'snail', 'turtle', 'ant'], 3, 4], ['where', ['bulb', 'nail', 'hammer', 'pencil', 'scissors'], 4, 4],
    ['gone', ['star', 'balloon', 'candle', 'umbrella', 'honey'], 0, 4], ['where', ['bee', 'ant', 'spider', 'snail', 'frog', 'mouse'], 1, 4.5], ['gone', ['cheese', 'carrot', 'berry', 'cake', 'egg', 'apple'], 4, 4.5], ['where', ['lion', 'cat', 'dog', 'pig', 'rabbit', 'mouse'], 5, 4],
  ].map(([mode, items, at, secs], n) => {
    const spots = SPOTS[items.length], good = items[at];
    return {
      q: t('Look carefully…', 'ध्यान से देखो…'), sig: mode + items, hint: mode === 'where' ? t('Restart and say the places out loud.', 'फिर से शुरू करो और जगहें बोलकर याद करो।') : t('Restart and name them one by one.', 'फिर से शुरू करो और एक-एक का नाम लो।'),
      sol: [wait(secs + 0.5), mode === 'where' ? tap('m' + at) : tap('good')],
      setup(L) {
        const objs = items.map((a, i) => L.add(TILE('m' + i, '?', ...spots[i], 0.23, 0.23, { face: a })));
        L.after(secs, () => {
          L.sound('slide');
          if (mode === 'where') {
            L.setQ(t(`Where was the ${NAME[good].en}?`, `कहाँ है: ${NAME[good].hi}?`));
            objs.forEach((o, i) => { o.face = null; o.color = '#ffd23f'; o.onTap = i === at ? (L2, z) => { z.face = good; L2.win(); } : (L2, z) => { L2.fail(z); }; });
          } else {
            L.setQ(t('Which one is gone?', 'कौन सी चीज़ गायब है?'));
            const rest = mix(items.filter((a) => a !== good), n + 5), extra = ['mushroom', 'cactus'].filter((x) => !items.includes(x));
            objs.forEach((o, i) => { if (i < rest.length) { o.face = rest[i]; [o.x, o.y] = row(rest.length, 0.3, Math.min(0.24, 0.98 / rest.length))[i]; o.w = o.h = Math.min(0.21, 0.94 / rest.length); } else o.hidden = true; });
            mix([good, ...extra], n + 7).forEach((a, i) => L.add(TILE(a === good ? 'good' : 'no' + i, '', 0.24 + i * 0.26, 0.76, 0.22, 0.22, { face: a, color: '#ffe9a8', onTap: a === good ? (L2) => L2.win() : no })));
          }
        });
      },
    };
  });

  // ---- 23. Follow the cup ----
  F.cups = [[3, 0.62, 'ball'], [4, 0.5, 'egg'], [5, 0.42, 'mouse'], [6, 0.36, 'berry'], [8, 0.3, 'star'], [10, 0.25, 'key']].map(([swaps, pace, thing], n) => ({
    q: t(`Follow the ${NAME[thing].en}`, `नज़र रखो: ${NAME[thing].hi}`), sig: thing + swaps, hint: t('Keep your eyes on one cup only.', 'सिर्फ़ एक कप पर नज़र रखो।'), sol: [wait(1.8 + swaps * (pace + 0.1) + 0.6), tap('cup1')],
    setup(L) {
      const X = [0.18, 0.5, 0.82], r = rng(n * 97 + 5), order = [0, 1, 2];   // order[place] = cup
      const cups = [0, 1, 2].map((i) => L.add(A('cup' + i, 'cup', X[i], i === 1 ? 0.3 : 0.56, 0.3, { z: 2 })));
      const it = L.add(A('it', thing, 0.5, 0.6, 0.15, { z: 1 }));
      let time = 0, k = -1, from = [], swap = [0, 1];
      L.update = (L2, dt) => {
        time += dt;
        if (time < 1.2) return;
        if (time < 1.7) { cups[1].y = Math.min(0.56, cups[1].y + dt * 0.8); return; }
        cups[1].y = 0.56; it.hidden = true;
        const p = (time - 1.8) / (pace + 0.1), i = Math.floor(p);
        if (p < 0) return;
        if (i !== k) {
          order.forEach((c, at) => { cups[c].x = X[at]; cups[c].y = 0.56; });
          k = i;
          if (i >= swaps) {
            L.update = null;
            L2.setQ(t(`Where is the ${NAME[thing].en}?`, `कहाँ है: ${NAME[thing].hi}?`));
            cups.forEach((c, j) => { c.onTap = (L3, o) => { if (j !== 1) { L3.fail(o); o.onTap = null; o.alpha = 0.45; return; } it.hidden = false; it.x = o.x; o.y = 0.3; o.onTap = null; L3.after(0.6, () => L3.win()); }; });
            return;
          }
          swap = [[0, 1], [1, 2], [0, 2]][Math.floor(r() * 3)];
          from = [order[swap[0]], order[swap[1]]];
          [order[swap[0]], order[swap[1]]] = [order[swap[1]], order[swap[0]]];
          L2.sound('slide');
        }
        const f = Math.min(1, (p - i) * 1.12), e = f * f * (3 - 2 * f), a = X[swap[0]], b = X[swap[1]];
        cups[from[0]].x = a + (b - a) * e; cups[from[0]].y = 0.56 - Math.sin(e * Math.PI) * 0.12;
        cups[from[1]].x = b + (a - b) * e; cups[from[1]].y = 0.56 + Math.sin(e * Math.PI) * 0.12;
      };
    },
  }));

  // ---- 24. Everybody up ----
  F.upright = [
    ['cat:1 tree:2 cup:0'], ['house:2 dog:1 car:3 boat:0'], ['snowman:3 cactus:1 rocket:2 cow:2'], ['lamp:1 frog:2 bus:3 flower:1 door:0'], ['mushroom:2 pig:1 candle:3 cake:2 elephant:1'], ['duck:3 bike:1 lion:2 lock:3 umbrella:2 bird:0'],
  ].map(([list]) => {
    const items = list.split(' ').map((x) => x.split(':'));
    return {
      q: t('Turn everyone the right way up', 'सबको सीधा खड़ा करो'), sig: list, hint: t('One tap is a quarter turn. Leave the good ones alone.', 'एक टैप में चौथाई घूमता है। जो सीधा है उसे मत छुओ।'),
      sol: [...items.flatMap(([, r], i) => Array((4 - r) % 4).fill(tap('u' + i))), wait(1)],
      setup(L) {
        const turn = items.map(([, r]) => +r);
        let done = false;
        items.forEach(([a, r], i) => L.add(A('u' + i, a, ...SPOTS[items.length][i], 0.27, {
          rot: (+r * Math.PI) / 2,
          onTap(L2, o) {
            turn[i] += 1;
            L2.sound('click');
            if (!done && turn.every((v) => v % 4 === 0)) { done = true; L2.objs.forEach((z) => { z.onTap = null; }); L2.after(0.5, () => L2.win()); }
          },
        })));
        L.update = (L2, dt) => items.forEach((_, i) => { const o = L2.get('u' + i), to = (turn[i] * Math.PI) / 2; o.rot += (to - o.rot) * Math.min(1, dt * 14); });
      },
    };
  });

  // ---- 25. Everything that fits, nothing else ----
  F.sort = [
    [t('Tap everything except the cat', 'बिल्ली को छोड़कर सब पर टैप करो'), 'dog mouse frog', 'cat'], [t('Tap everything you can eat', 'जो खा सकते हो उन सब पर टैप करो'), 'apple cake cheese', 'sock hammer'],
    [t('Tap everything that can fly', 'जो उड़ सकते हैं उन सब पर टैप करो'), 'bird bee plane', 'fish cow'], [t('Tap everything with wheels', 'जिनके पहिये हैं उन सब पर टैप करो'), 'bus car bike', 'boat rocket snail'],
    [t('Tap everything that gives light', 'जो रोशनी देते हैं उन सब पर टैप करो'), 'sun candle lamp fire', 'hat ice'], [t('Tap everything that is yellow', 'जो पीले हैं उन सब पर टैप करो'), 'banana lemon chick star', 'apple leaf frog'],
    [t('Tap everything that lays eggs', 'जो अंडे देते हैं उन सब पर टैप करो'), 'bird turtle frog fish', 'dog cow rabbit'], [t('Tap everything that is not alive', 'जो ज़िंदा नहीं हैं उन सब पर टैप करो'), 'rock snowman key cloud', 'tree cactus snail'],
  ].map(([q, good, bad], n) => {
    const g = good.split(' '), all = mix([...g, ...bad.split(' ')], n + 71);
    return {
      q, sig: good, hint: t('Check them one by one. More than one is right.', 'एक-एक को जाँचो। सही जवाब एक से ज़्यादा हैं।'), sol: [...g.map((a) => tap(a)), wait(1)],
      setup(L) {
        let left = g.length;
        all.forEach((a, i) => L.add(A(a, a, ...SPOTS[all.length][i], all.length > 5 ? 0.21 : 0.25, {
          onTap(L2, o) {
            if (!g.includes(a)) { L2.fail(o); left = g.length; L2.objs.forEach((z) => { z.alpha = 1; z.noHit = false; }); return; }
            o.alpha = 0.25; o.noHit = true; left -= 1;
            L2.pop(o);
            if (!left) L2.after(0.4, () => L2.win());
          },
        })));
      },
    };
  });

  // ---- 26. Shadows ----
  F.shadow = [
    ['rabbit', ['cat', 'mouse'], 0], ['duck', ['bird', 'fish'], 0], ['key', ['bone', 'hammer', 'pencil'], 0], ['cactus', ['tree', 'flower', 'mushroom'], 0], ['turtle', ['snail', 'car', 'hat'], 1],
    ['umbrella', ['mushroom', 'balloon', 'lamp'], 2], ['spider', ['ant', 'snowflake', 'sun'], 1], ['scissors', ['bike', 'glasses', 'key'], 2], ['rocket', ['pencil', 'candle', 'fish'], 1], ['bird', ['duck', 'fish', 'whale'], 3],
  ].map(([good, bad, turn], n) => {
    const items = mix([good, ...bad], n + 81);
    return {
      q: turn ? t('Whose shadow fell over?', 'यह गिरी हुई परछाईं किसकी है?') : t('Whose shadow is this?', 'यह किसकी परछाईं है?'), sig: good, hint: turn ? t('Tilt your head.', 'सिर टेढ़ा करके देखो।') : t('Look at the outline.', 'किनारे का आकार देखो।'), sol: [tap('p_' + good)],
      setup(L) {
        L.add(A('shadow', good, 0.5, 0.34, 0.54, { sil: '#3d3563', rot: (turn * Math.PI) / 2 }));
        row(items.length, 0.85, 0.24).forEach(([x, y], i) => L.add(TILE('p_' + items[i], '', x, y, 0.21, 0.21, { face: items[i], onTap: items[i] === good ? (L2) => L2.win() : no })));
      },
    };
  });

  // ---------- Put them in order ----------
  // Every family is spread evenly over levels 21 to 300, so tricks alternate and slowly get harder.
  const all = [];
  Object.entries(F).forEach(([kind, list], f) => list.forEach((level, i) => {
    level.kind = kind;
    all.push({ level, at: (i + 0.5 + ((f * 7) % 26) / 260) / list.length });
  }));
  all.sort((a, b) => a.at - b.at);
  const out = all.map((x) => x.level);
  for (let i = 1; i < out.length; i++) {   // never the same trick twice in a row
    if (out[i].kind !== out[i - 1].kind) continue;
    let j = i + 1;
    while (j < out.length && out[j].kind === out[i].kind) j += 1;
    if (j < out.length) [out[i], out[j]] = [out[j], out[i]];
  }
  window.TS_LEVELS.push(...out);
})();
