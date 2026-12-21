/* Tile Tally — UI */
(function () {
  'use strict';
  var E = window.MJ;
  var KEY = 'faantally.session.v1';
  var ROSTER_KEY = 'faantally.roster.v1';
  var LAST_KEY = 'faantally.lastseats.v1';
  var EMOJI_KEY = 'faantally.emoji.v1';
  var MODE_KEY = 'faantally.rollmode.v1';
  var S = load();
  var roster = loadRoster();
  if (!roster.length && S) { roster = S.players.slice(); saveRoster(); }
  var ui = { player: null, ren: null, tab: 'table', sheet: null, confirm: null, setup: null, installEvt: null, copied: false, bk: null, bkRestore: null, histView: 'games', statsRules: null, resOpen: false, resCache: null };

  /* ---------- helpers ---------- */
  function h(tag, props) {
    var el = document.createElement(tag), kids = Array.prototype.slice.call(arguments, 2);
    for (var k in (props || {})) {
      var v = props[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'value' || k === 'checked' || k === 'disabled') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    (function add(list) {
      list.forEach(function (c) {
        if (c == null || c === false) return;
        if (Array.isArray(c)) return add(c);
        el.append(c.nodeType ? c : document.createTextNode(String(c)));
      });
    })(kids);
    return el;
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  /* ---------- practice games: random artist names, nothing saved ---------- */
  var ARTISTS = ['Frida Kahlo', 'Georgia O’Keeffe', 'Mary Cassatt', 'Berthe Morisot', 'Hilma af Klint', 'Lempicka', 'Vigée Le Brun', 'Gentileschi', 'Lee Krasner', 'Frankenthaler', 'Joan Mitchell', 'Agnes Martin',
    'Yayoi Kusama', 'Paula Rego', 'Alma Thomas', 'Faith Ringgold', 'Jenny Saville', 'Cecily Brown', 'Marlene Dumas', 'Kara Walker', 'Amrita Sher-Gil', 'Remedios Varo', 'Carrington', 'Dorothea Tanning',
    'Anguissola', 'Rosa Bonheur', 'Judith Leyster', 'Rachel Ruysch', 'Kauffman', 'Suzanne Valadon', 'Gabriele Münter', 'Sonia Delaunay', 'Goncharova', 'Lavinia Fontana', 'Clara Peeters', 'Emily Carr',
    'Grace Hartigan', 'de Kooning', 'Joan Brown', 'Vanessa Bell', 'Gwen John', 'Laura Knight', 'Bridget Riley', 'Amy Sherald', 'Yiadom-Boakye', 'Akunyili Crosby', 'Kngwarreye', 'Maria Prymachenko'];
  var TV_NAMES = ['Rachel Green', 'Monica Geller', 'Phoebe Buffay', 'Elaine Benes', 'Pam Beesly', 'Angela Martin', 'Phyllis Vance', 'Kelly Kapoor', 'Meredith Palmer', 'Erin Hannon',
    'Leslie Knope', 'April Ludgate', 'Ann Perkins', 'Donna Meagle', 'Carrie Bradshaw', 'Samantha Jones', 'Charlotte York', 'Miranda Hobbes'];
  var PSETS = [['painters', '🎨 Painters'], ['tv', '📺 TV'], ['mix', '🎲 Mix']];
  var practiceSet = (function () { try { var v = localStorage.getItem('faantally.practiceset.v1'); return v === 'tv' || v === 'mix' ? v : 'painters'; } catch (e) { return 'painters'; } })();
  function setPracticeSet(v) { practiceSet = v; try { localStorage.setItem('faantally.practiceset.v1', v); } catch (e) { /* ignore */ } }
  function practicePool() { return practiceSet === 'tv' ? TV_NAMES : practiceSet === 'mix' ? ARTISTS.concat(TV_NAMES) : ARTISTS; }
  function isArtist(n) { return ARTISTS.indexOf(n) >= 0 || TV_NAMES.indexOf(n) >= 0; }
  function artistSeats(seats, reroll) {
    var out = seats.slice(), taken = out.filter(function (n, i) { return n && !(reroll && isArtist(n)); });
    var pool = practicePool().filter(function (n) { return taken.indexOf(n) < 0; });
    for (var i = 0; i < 4; i++) {
      if (out[i] && !(reroll && isArtist(out[i]))) continue;
      var k = Math.floor(Math.random() * pool.length); out[i] = pool.splice(k, 1)[0];
    }
    return out;
  }
  function setPractice(st, on) {
    if (on) { st.realSeats = st.seats.slice(); st.seats = artistSeats(['', '', '', ''], false); st.practice = true; }
    else { st.seats = (st.realSeats || ['', '', '', '']).slice(); st.realSeats = null; st.practice = false; }
    st.roll = null; st.wall = null; render();
  }

  /* ---------- Hong Kong hands cheat sheet (full-page modal) ---------- */
  var CHEAT_HK = [
    { title: 'Hand type', note: 'Pick the one that fits. A hand is four sets and a pair.', rows: [
      ['allChow', 'Four chows (runs) and a pair. No pungs.'],
      ['allPung', 'Four pungs or kongs and a pair.'],
      ['mixedOne', 'One suit plus honors (winds and dragons).'],
      ['pureOne', 'One suit only. No honors.'] ] },
    { title: 'Winds and dragons', rows: [
      ['seatWind', 'A pung or kong of your own seat wind.'],
      ['roundWind', 'A pung or kong of the current round wind. Dealer in the East round with an East pung gets both.'],
      ['dragonPung', 'A pung or kong of any dragon. Each one scores.'],
      ['minorDragons', 'Two dragon pungs and a pair of the third dragon.'],
      ['threeGreatDragons', 'Pungs or kongs of all three dragons.'],
      ['minorWinds', 'Three wind pungs and a pair of the fourth wind.'],
      ['fourGreatWinds', 'Pungs or kongs of all four winds.', null, 'hot'] ] },
    { title: 'Flowers', note: 'Seat numbers: East 1, South 2, West 3, North 4.', rows: [
      ['noFlower', 'You have no flower or season tiles at all.'],
      ['correctFlower', 'A flower or season whose number matches your seat. Plum or Spring 1, Orchid or Summer 2, Chrysanthemum or Autumn 3, Bamboo or Winter 4. Each scores.'],
      ['flowerSet', 'All four flowers, or all four seasons. A full set scores as the set, not as a correct flower.'] ] },
    { title: 'How you won', note: 'Add these on top of the hand.', rows: [
      ['selfDrawn', 'You drew the winning tile yourself.'],
      ['allConcealed', 'No exposed sets. Concealed kongs are fine.'],
      ['lastTile', 'You drew the very last tile of the wall.'],
      ['lastDiscard', 'You won on the very last discard.'],
      ['robbingKong', 'You won on the tile someone else added to an exposed pung to make a kong.'],
      ['kongReplacement', 'You won on the replacement tile drawn after declaring a kong.'] ] },
    { title: 'Seven pairs and seven flowers', purple: true, icon: '🌸', note: 'These score on their own.', rows: [
      ['sevenPairs', 'Seven different pairs.'],
      ['sevenFlowers', 'You collect seven flower tiles. Wins at once.'],
      ['eightFlowers', 'Seven flowers, and the eighth arrives as the replacement tile.', 'Eight flowers'] ] },
    { title: 'Special hands', gold: true, note: 'These score on their own.', rows: [
      ['allConcealedPung', 'Four concealed pungs or kongs and a pair.'],
      ['allHonors', 'Only winds and dragons.'],
      ['allOnesNines', 'Only ones and nines of the suits. No honors.'],
      ['fourGreatWinds', 'Pungs or kongs of all four winds.'],
      ['fourKongs', 'Four kongs and a pair.'],
      ['nineGates', 'One suit as 1 1 1 2 3 4 5 6 7 8 9 9 9, plus any tile of that suit.'],
      ['thirteenOrphans', 'One each of the ones and nines of all three suits, the four winds and the three dragons, plus a copy of any one of them.'],
      ['heaven', 'The dealer wins with the starting hand.'],
      ['earth', 'A non-dealer wins on the dealer’s first discard.'] ] }
  ];
  /* ---------- Riichi hands cheat sheet ---------- */
  var RII_DESC = {
    pinfu: 'Four chi and a pair that isn’t yakuhai, won on a two-sided wait.',
    iipeikou: 'Two identical chi in the same suit.',
    tanyao: 'Only 2 through 8. No terminals or honors.',
    yakuhaiSeat: 'Pon or kan of your own seat wind.',
    yakuhaiRound: 'Pon or kan of the round wind.',
    yakuhaiWhite: 'Pon or kan of this dragon.',
    yakuhaiGreen: 'Pon or kan of this dragon.',
    yakuhaiRed: 'Pon or kan of this dragon.',
    haitei: 'Win by tsumo on the final tile of the wall.',
    houtei: 'Win by ron on the final discard.',
    rinshan: 'Win on the replacement tile you draw.',
    chankan: 'Win on a tile another player adds to a pon to make a kan.',
    chiitoitsu: 'Every tile is in a different pair. Always 25 fu.',
    sanshokuDoujun: 'The same chi in all three suits.',
    ittsu: '1-2-3, 4-5-6 and 7-8-9 in one suit.',
    toitoi: 'Four pons or kans and a pair.',
    sanankou: 'Three pons or kans with no calls on them.',
    sanshokuDoukou: 'The same pon in all three suits.',
    sankantsu: 'Three sets declared as kans.',
    honroutou: 'Every tile is a 1, a 9 or an honor.',
    shousangen: 'Two dragon pons and a pair of the third dragon.',
    chanta: 'Includes at least one chi and at least one honor.',
    honitsu: 'One suit plus honors.',
    junchan: 'The pair counts too. No honors.',
    ryanpeikou: 'Two pairs of identical chi. Counts instead of iipeikou.',
    chinitsu: 'One suit only. No honors.'
  };
  var RII_YM_DESC = {
    kokushi: 'One of each terminal and honor, plus a copy of any one of them.',
    suuankou: 'Four pons or kans, none of them called.',
    daisangen: 'Red, green and white dragon pons or kans.',
    shousuushii: 'Three wind pons and a pair of the fourth wind.',
    daisuushii: 'East, South, West and North pons or kans.',
    tsuuiisou: 'Every tile is a wind or a dragon.',
    chinroutou: 'Only ones and nines. No honors.',
    ryuuiisou: 'Only green tiles: bamboo 2, 3, 4, 6, 8 and the green dragon.',
    chuuren: 'One suit as 1 1 1 2 3 4 5 6 7 8 9 9 9, plus any tile of that suit.',
    suukantsu: 'Four sets declared as kans.',
    tenhou: 'The dealer wins on the starting hand.',
    chiihou: 'A non-dealer wins on their first draw, with no calls before it.'
  };
  function cheatSettings() {
    return (S && S.rules === 'riichi' && S.settings) || E.riichi.mergeSettings(ui.keepRules === 'riichi' ? ui.keepSettings : null);
  }
  function stickCheatRows(G) {
    var f = function (n) { return Number(n).toLocaleString('en-US'); };
    var bet = 'A riichi bet is one ' + f(G.riichiStick || 1000) + ' stick.', honba = 'Each honba counter adds ' + f(G.honbaValue || 300) + ' to the winner.';
    return {
      colored: [
        [10000, 'Red, nine dots with a big one at each end.'],
        [5000, 'Yellow, five dots like a die.'],
        [1000, 'Blue, one dot. ' + bet],
        [500, 'Green, five dots in a row.'],
        [100, 'White, eight dots. ' + honba]
      ], classic: [
        [10000, 'Big red dot.'],
        [5000, 'Five red dots.'],
        [1000, 'One black dot. ' + bet],
        [100, 'Eight small dots. ' + honba]
      ]
    };
  }
  function cheatSticks(G) {
    var f = function (n) { return Number(n).toLocaleString('en-US'); };
    var sr = stickCheatRows(G), colored = sr.colored, classic = sr.classic;
    function group(title, rows, draw, active) {
      return h('div', { class: 'stickgroup' },
        h('div', { class: 'small cnote stickhead' }, title + (active ? ' · showing on the table' : '')),
        h('div', { class: 'cheatrows' }, rows.map(function (r) {
          var pic = h('div', { class: 'cstick', 'aria-hidden': 'true' }); pic.innerHTML = draw(r[0]);
          return h('div', { class: 'crow stickrow' }, pic,
            h('div', null, h('div', { class: 'ctop' }, h('span', { class: 'cname' }, f(r[0]) + ' points')), h('div', { class: 'cdesc' }, r[1])));
        })));
    }
    var isCol = stickStyle === 'colored';
    var groups = [group('Classic sticks', classic, classicStickSvg, !isCol), group('Colored set', colored, coloredStickSvg, isCol)];
    if (isCol) groups.reverse();
    return h('div', { class: 'sec cheatsec' },
      h('h3', null, 'Point sticks'),
      h('div', { class: 'small cnote' }, 'Everyone starts with ' + f(G.startPoints || 25000) + ' points. Sticks are marked by their dots. Your set may be either style.'),
      groups);
  }
  function cheatRii(G) {
    var R = E.riichi, f = function (n) { return Number(n).toLocaleString('en-US'); };
    function c100(n) { return Math.ceil(n / 100 - 1e-9) * 100; }
    function yrow(y) {
      var tag = y.o == null ? 'Closed only' : (y.o < y.c ? 'Open: ' + y.o + ' han' : null);
      return { n: y.label, en: y.en, b: y.c + ' han', v: y.c, t: tag, d: RII_DESC[y.id] };
    }
    function ys(g) { return R.YAKU.filter(function (y) { return y.g === g; }).map(yrow); }
    function lim(name, han, range, extra) {
      var base = R.basicPoints(han, 30, 0, G).base;
      return { n: name, b: range, d: 'Dealer ' + f(c100(base * 6)) + ' · others ' + f(c100(base * 4)) + ' on a ron.' + (extra ? ' ' + extra : '') };
    }
    var ymBase = R.basicPoints(0, 0, 1, G).base;
    var limits = [
      lim('Mangan', 5, '5 han', '4 han at 40 fu or more and 3 han at 70 fu or more also count' + (G.kiriage ? ', and so do 4 han 30 fu and 3 han 60 fu.' : '.')),
      lim('Haneman', 6, '6–7 han'),
      lim('Baiman', 8, '8–10 han'),
      lim('Sanbaiman', 11, G.kazoe ? '11–12 han' : '11+ han'),
      { n: 'Yakuman', b: G.kazoe ? '13+ han' : 'Hands', d: 'Dealer ' + f(c100(ymBase * 6)) + ' · others ' + f(c100(ymBase * 4)) + ' on a ron.' + (G.kazoe ? ' 13 han or more counts, and so do the hands below.' : ' Only the hands below.') }
    ];
    var fuRows = [
      { n: 'Base', b: '20 fu', d: 'Every hand starts here.' },
      { n: 'Closed ron', b: '+10 fu', d: 'Win off a discard with a closed hand.' },
      { n: 'Tsumo', b: '+2 fu', d: 'Win on your own draw. Not added to pinfu.' },
      { n: 'Yakuhai pair', b: '+2 fu', d: 'A pair of dragons, your seat wind or the round wind.' + (G.doubleWindPair4 ? ' A pair of a wind that is both gives +4.' : '') },
      { n: 'Tricky wait', b: '+2 fu', d: 'Middle of a run, edge of a run, or a single tile.' },
      { n: 'Seven pairs', b: '25 fu', d: 'Always 25 fu, with nothing added.' },
      { n: 'Pinfu', b: '20 / 30 fu', d: 'Tsumo is 20 fu. Ron is 30 fu.' },
      { n: 'Open hand', b: '30 fu min', d: 'An open hand won by ron that adds up to 20 fu counts as 30.' }
    ];
    var setRows = Object.keys(R.SET_FU).map(function (k) { return { n: R.SET_LABEL[k], b: '+' + R.SET_FU[k] + ' fu' }; });
    return [
      { title: 'Riichi and winning', note: 'These come from how you play, not the shape of the hand.', rows: [
        { n: 'Riichi', b: '1 han', v: 1, t: 'Closed only', d: 'Say riichi when one tile from winning with a closed hand, and bet one ' + f(G.riichiStick || 1000) + ' stick.' },
        { n: 'Ippatsu', b: '1 han', v: 1, d: 'Win within one turn around the table after declaring riichi, with no calls in between.' },
        { n: 'Double riichi', b: '2 han', v: 2, d: 'Declare riichi on your very first discard, before any call.' },
        { n: 'Menzen tsumo', b: '1 han', v: 1, t: 'Closed only', en: 'Closed self-draw', d: 'Win on your own draw with a closed hand.' } ] },
      { title: 'Dora', note: 'Extra han. They only count if the hand already has a yaku.', rows: [
        { n: 'Dora', b: '+1 han', v: 1, d: 'Each tile that is the next one after the dora indicator. Winds go East, South, West, North, East. Dragons go White, Green, Red, White. 9 goes to 1.' },
        { n: 'Ura dora', b: '+1 han', v: 1, d: 'The tiles under the dora indicators, turned over after a riichi win.' },
        { n: 'Red five', b: '+1 han', v: 1, d: 'Each red 5 counts as a dora, if your set has them.' } ] },
      { title: '1 han', note: 'Open hands keep these unless marked closed only.', rows: ys('1') },
      { title: 'Situational · 1 han', note: 'Depends on when and how you win.', rows: ys('s') },
      { title: '2 han', rows: ys('2') },
      { title: '3 han and up', rows: ys('3') },
      { title: 'Scoring limits', note: 'Fu stops mattering from mangan up.', rows: limits },
      { title: 'Fu', note: 'Add the parts, then round up to the next 10.', rows: fuRows },
      { title: 'Fu for pons and kans', note: 'Terminals and honors are worth double. Closed is worth double open. Kans are worth four pons.', rows: setRows },
      { title: 'Yakuman', icon: '👑', gold: true, note: 'These score on their own. Dora and other yaku don’t add.', rows: R.YAKUMAN.map(function (y) {
        var dbl = y.m === 2 && G.daisuushiiDouble !== false;
        return { n: y.label, en: y.en, b: dbl ? 'Double' : 'Yakuman', t: y.closed ? 'Closed only' : null, d: RII_YM_DESC[y.id] };
      }) }
    ];
  }
  /* Tile reference: toggle on the cheat sheet. When on, it also goes into the shared image. */
  var TILEREF = {
    nums: [['一', 1], ['二', 2], ['三', 3], ['四', 4], ['五', 5], ['六', 6], ['七', 7], ['八', 8], ['九', 9]],
    winds: [['東', 'East', 'Ton'], ['南', 'South', 'Nan'], ['西', 'West', 'Shaa'], ['北', 'North', 'Pei']],
    dragons: [['中', 'Red', 'Chun', '#c8102e'], ['發', 'Green', 'Hatsu', '#1a8a3c'], ['白', 'White', 'Haku', '']],
    note: 'The black character is the number. The red 萬 means the Characters suit.'
  };
  var TILEREF_KEY = 'faantally.tileref.v1';
  var cheatTiles = (function () { try { return localStorage.getItem(TILEREF_KEY) === '1'; } catch (e) { return false; } })();
  function setCheatTiles(v) { cheatTiles = !!v; try { localStorage.setItem(TILEREF_KEY, v ? '1' : '0'); } catch (e) { /* ignore */ } }
  function tileRefCard(rii) {
    function tile(face, cls) { return h('div', { class: 'ctile' + (cls ? ' ' + cls : '') }, face); }
    function lab(en, jp) { return h('div', { class: 'tlab' }, en, rii ? h('span', { class: 'tjp' }, jp) : null); }
    var wrap = h('div', { class: 'sec cheatsec tileref' });
    wrap.appendChild(h('div', { class: 'switch' },
      h('input', { type: 'checkbox', id: 'tileref', checked: cheatTiles, onchange: function (e) { setCheatTiles(e.target.checked); var n = tileRefCard(rii); wrap.replaceWith(n); var el = document.getElementById('tileref'); if (el) el.focus(); } }),
      h('label', { for: 'tileref' }, 'Tile reference')));
    if (cheatTiles) {
      wrap.appendChild(h('div', { class: 'tsec' }, h('h4', null, 'Numbers · Characters suit'), h('div', { class: 'tnote' }, TILEREF.note),
        h('div', { class: 'tgrid' }, TILEREF.nums.map(function (n, i) { return h('div', { style: 'grid-column:' + (i + 1) }, tile([h('span', { class: 'tdig' }, String(n[1])), h('span', { class: 'tnum' }, n[0]), h('span', { class: 'tman' }, '萬')])); }))));
      wrap.appendChild(h('div', { class: 'tsec' },
        h('div', { class: 'tgrid' }, h('h4', { style: 'grid-column:1 / 5' }, 'Winds'), h('h4', { style: 'grid-column:6 / 9' }, 'Dragons')),
        h('div', { class: 'tgrid' },
          TILEREF.winds.map(function (x, i) { return h('div', { style: 'grid-column:' + (i + 1) }, tile(h('span', { class: 'tnum' }, x[0])), lab(x[1], x[2])); }),
          TILEREF.dragons.map(function (x, i) {
            return h('div', { style: 'grid-column:' + (i + 6) }, tile(x[3] ? h('span', { class: 'tnum', style: 'color:' + x[3] }, x[0]) : h('span', { class: 'tframe' })), lab(x[1], x[2]));
          }))));
    }
    return wrap;
  }
  function cheatRow(sec, r) {
    var o = { name: '', badge: '', desc: '', tag: null, en: null, val: null, hot: false, shade: null };
    if (Array.isArray(r)) {
      var it = E.ITEMS[r[0]];
      o.name = r[2] || it.label; o.badge = it.pts + (it.pts === 1 ? ' pt' : ' pts'); o.desc = r[1]; o.val = it.pts; o.hot = r[3] === 'hot';
    } else { o.name = r.n; o.badge = r.b; o.desc = r.d; o.tag = r.t; o.en = r.en; o.val = r.v != null ? r.v : null; }
    o.shade = !sec.gold && !sec.purple && o.val != null ? Math.round((0.55 + 0.45 * Math.min(o.val, sec.cap || 8) / (sec.cap || 8)) * 100) / 100 : null;
    return o;
  }
  function cheatCard(sec) {
    return h('div', { class: 'sec cheatsec' + (sec.gold ? ' gold' : '') + (sec.purple ? ' purple' : '') },
      h('h3', null, (sec.gold ? (sec.icon || '🌟') + ' ' : sec.purple ? sec.icon + ' ' : '') + sec.title + (sec.gold ? ' ✨' : '')),
      sec.note ? h('div', { class: 'small cnote' }, sec.note) : null,
      h('div', { class: 'cheatrows' }, sec.rows.map(function (r) {
        var o = cheatRow(sec, r);
        return h('div', { class: 'crow' },
          h('div', { class: 'ctop' },
            h('span', { class: 'cname' }, o.name),
            o.tag ? h('span', { class: 'ctag' }, o.tag) : null,
            h('span', o.hot ? { class: 'cpts hot' } : o.shade != null ? { class: 'cpts scaled', style: '--a:' + o.shade } : { class: 'cpts' }, o.badge)),
          o.desc || o.en ? h('div', { class: 'cdesc' }, o.en ? h('span', { class: 'cen' }, o.en + (o.desc ? '. ' : '')) : null, o.desc || null) : null);
      })));
  }
  /* ---------- cheat sheet as an image ---------- */
  var CHEAT_THEME = {
    hk: { bg: '#fdf5ee', card: '#ffffff', ink: '#12331c', mute: '#52705a', line: '#cfe6d5', on: [28, 125, 54], band: '#2fb34e', title: '#15803d' },
    ri: { bg: '#fff2f8', card: '#ffffff', ink: '#3b0d24', mute: '#8c4a69', line: '#f8c4dc', on: [224, 18, 127], band: '#ff2d95', title: '#15803d' }
  };
  var CHEAT_SKIN = {
    plain: null,
    gold: { stops: ['#fff8d9', '#ffe8a0', '#fff4c4', '#ffd763'], border: '#d9a21b', title: '#8a5a00', desc: '#6b4c08', name: '#2b1d00', en: '#4a3200', sep: 'rgba(138,100,16,.25)', badge: ['#e8a90c', '#b8860b'], tag: 'rgba(138,100,16,.4)' },
    purple: { stops: ['#f6edff', '#e8d6fb', '#f3e8ff', '#d9bff5'], border: '#8e5cc9', title: '#6a2fb0', desc: '#4f2b7d', name: '#2a1245', en: '#3d1d68', sep: 'rgba(91,45,145,.22)', badge: ['#9b5de5', '#6a2fb0'], tag: 'rgba(91,45,145,.4)' }
  };
  function cheatModel(kind) {
    var rii = kind === 'riichi', G = rii ? cheatSettings() : null;
    var secs = (rii ? cheatRii(G).map(function (x) { x.cap = 6; return x; }) : CHEAT_HK).map(function (sec) {
      return { title: sec.title, note: sec.note || '', skin: sec.gold ? 'gold' : sec.purple ? 'purple' : 'plain',
        icon: sec.gold ? (sec.icon || '🌟') : sec.purple ? sec.icon : '', rows: sec.rows.map(function (r) { return cheatRow(sec, r); }) };
    });
    var sticks = null;
    if (rii) {
      var sr = stickCheatRows(G), f = function (n) { return Number(n).toLocaleString('en-US'); };
      sticks = { note: 'Everyone starts with ' + f(G.startPoints || 25000) + ' points. Sticks are marked by their dots. Your set may be either style.',
        groups: [{ title: 'Classic sticks', rows: sr.classic, draw: classicStickSvg, vw: 38, vh: 10 }, { title: 'Colored set', rows: sr.colored, draw: coloredStickSvg, vw: 64, vh: 11 }] };
    }
    return { rii: rii, theme: CHEAT_THEME[rii ? 'ri' : 'hk'], secs: secs, sticks: sticks, tiles: cheatTiles ? { rii: rii } : null,
      title: (rii ? 'Riichi' : 'Hong Kong') + ' hands cheat sheet',
      intro: rii ? 'Han add up. You need at least one yaku to win. Dora alone can’t win.' : 'Points add up. A hand needs the minimum set for the game before you can declare it.' };
  }
  function loadSvgImage(svg, vw, vh) {
    return new Promise(function (resolve) {
      var big = svg.replace(/width="[^"]*" height="[^"]*"/, 'width="' + vw * 12 + '" height="' + vh * 12 + '"').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
      var im = new Image();
      im.onload = function () { resolve(im); };
      im.onerror = function () { resolve(null); };
      im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(big);
    });
  }
  function drawCheatImage(kind) {
    var M = cheatModel(kind), T = M.theme;
    var FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "PingFang HK", "Noto Sans HK", "Microsoft JhengHei", sans-serif';
    var Z = 0.78, W = Math.round(1080 / Z), pad = 48, inner = 32, cw = W - pad * 2, tw = cw - inner * 2;   // laid out wide, then drawn at 78% so the picture is compact
    var imgJobs = [];
    if (M.sticks) M.sticks.groups.forEach(function (gr) { gr.rows.forEach(function (r) { imgJobs.push(loadSvgImage(gr.draw(r[0]), gr.vw, gr.vh).then(function (im) { r.img = im; })); }); });
    return Promise.all(imgJobs).then(function () {
      var mc = document.createElement('canvas'), m = mc.getContext('2d');
      function fnt(w, px) { return w + ' ' + px + 'px ' + FONT; }
      // wrap runs of [text, bold] into lines of [{t, bold, x}] fitting maxW
      function flow(runs, maxW, px) {
        var lines = [[]], x = 0, words = [];
        runs.forEach(function (r) { String(r[0]).split(/(\s+)/).forEach(function (w) { if (w) words.push({ t: w, b: r[1] }); }); });
        words.forEach(function (w) {
          m.font = fnt(w.b ? 800 : 500, px);
          var wd = m.measureText(w.t).width, sp = /^\s+$/.test(w.t);
          if (sp && x === 0) return;
          if (!sp && x + wd > maxW && x > 0) { lines.push([]); x = 0; }
          lines[lines.length - 1].push({ t: w.t, b: w.b, x: x, w: wd }); x += wd;
        });
        return lines;
      }
      function wrapPlain(text, maxW, px, weight) {
        m.font = fnt(weight, px); var out = [], cur = '';
        String(text).split(' ').forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (m.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t; });
        if (cur) out.push(cur); return out;
      }
      var LH = 36, DESC = 26, NAME = 31;
      function layRow(o) {
        m.font = fnt(800, 25);
        var badgeW = Math.ceil(m.measureText(o.badge).width) + 36;
        m.font = fnt(700, 21); var tagW = o.tag ? Math.ceil(m.measureText(o.tag).width) + 24 : 0;
        var nameMax = tw - badgeW - 20;
        var nl = wrapPlain(o.name, nameMax, NAME, 700);
        m.font = fnt(700, NAME); var lastW = m.measureText(nl[nl.length - 1]).width;
        var tagInline = o.tag && lastW + 14 + tagW <= nameMax;
        var h = 14 + nl.length * 40 + (o.tag && !tagInline ? 38 : 0);
        var dl = null;
        if (o.desc || o.en) { dl = flow(o.en ? [[o.en + (o.desc ? '. ' : ''), true], [o.desc || '', false]] : [[o.desc, false]], tw, DESC); h += 4 + dl.length * LH; }
        return { o: o, nl: nl, dl: dl, badgeW: badgeW, tagW: tagW, tagInline: tagInline, lastW: lastW, h: h + 12 };
      }
      var blocks = [];
      var TK = Math.min(1.2, (tw - 8 * 12) / 9 / 88), TW = Math.round(88 * TK), TH = Math.round(118 * TK), TG = 12, TOFF = Math.round((tw - (9 * TW + 8 * TG)) / 2);
      if (M.tiles) {
        var tnl = wrapPlain(TILEREF.note, tw, 22, 500), labH = 6 + 24 + (M.rii ? 22 : 0);
        var subs = [{ nl: tnl, gh: TH }, { nl: [], gh: TH + labH }];
        subs.forEach(function (sb) { sb.h = 2 + 16 + 28 + (sb.nl.length ? sb.nl.length * 28 + 6 : 4) + sb.gh + 12; });
        blocks.push({ tiles: true, nl: [], head: 24 + 34 + 10, subs: subs, h: 24 + 34 + 10 + subs.reduce(function (a2, sb) { return a2 + sb.h; }, 0) + 12 });
      }
      M.secs.forEach(function (sec) {
        var rows = sec.rows.map(layRow), nl = sec.note ? wrapPlain(sec.note, tw, 24, 500) : [];
        var head = 24 + 34 + (nl.length ? 8 + nl.length * 32 : 0) + 10;
        var h = head + rows.reduce(function (a, r) { return a + r.h; }, 0) + 12;
        blocks.push({ sec: sec, rows: rows, nl: nl, head: head, h: h });
      });
      if (M.sticks) {
        var sn = wrapPlain(M.sticks.note, tw, 24, 500), sh = 24 + 34 + 8 + sn.length * 32 + 10, groups = [];
        M.sticks.groups.forEach(function (gr) {
          var imgW = 190, tx = imgW + 28, rows = gr.rows.map(function (r) {
            var dl = wrapPlain(r[1], tw - tx, DESC, 500); return { r: r, dl: dl, h: Math.max(22 + 40 + dl.length * LH + 18, 100) };
          });
          groups.push({ gr: gr, rows: rows, h: 46 + rows.reduce(function (a, r) { return a + r.h; }, 0) });
        });
        blocks.push({ sticks: true, nl: sn, head: sh, groups: groups, h: sh + groups.reduce(function (a, g) { return a + g.h; }, 0) + 12 });
      }
      var titlePx = 64; m.font = fnt(800, titlePx); while (titlePx > 36 && m.measureText(M.title).width > cw) { titlePx -= 2; m.font = fnt(800, titlePx); }
      var introL = wrapPlain(M.intro, cw, 30, 600);
      var topH = 72 + 40 + 84 + 20 + introL.length * 42 + 28;
      var H = topH + blocks.reduce(function (a, b) { return a + b.h + 14; }, 0) + 96;
      var scale = Math.min(1, Math.sqrt(15000000 / (W * H * Z * Z)));
      var c = document.createElement('canvas'); c.width = Math.round(W * Z * scale); c.height = Math.round(H * Z * scale);
      var g = c.getContext('2d'); g.scale(Z * scale, Z * scale); g.textBaseline = 'alphabetic';
      function rr(x, y, w, hh, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + hh, r); g.arcTo(x + w, y + hh, x, y + hh, r); g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
      function rgba(a, al) { return 'rgba(' + a[0] + ',' + a[1] + ',' + a[2] + ',' + al + ')'; }
      g.fillStyle = T.bg; g.fillRect(0, 0, W, H);
      var sq = 36;
      for (var yy = 0; yy < 2; yy++) for (var xx = 0; xx * sq < W; xx++) { g.fillStyle = (xx + yy) % 2 ? T.bg : T.band; g.fillRect(xx * sq, yy * sq, sq, sq); }
      g.fillStyle = T.ink; g.font = fnt(800, titlePx); g.fillText(M.title, pad, 172);
      g.fillStyle = T.mute; g.font = fnt(600, 30);
      introL.forEach(function (l, i) { g.fillText(l, pad, 226 + i * 42); });
      var y = topH;
      blocks.forEach(function (b) {
        var sec = b.sec, sk = sec ? CHEAT_SKIN[sec.skin] : null;
        // card
        if (sk) { var gr = g.createLinearGradient(pad, y, pad + cw, y + b.h); sk.stops.forEach(function (c2, i) { gr.addColorStop(i / (sk.stops.length - 1), c2); }); g.fillStyle = gr; }
        else g.fillStyle = T.card;
        rr(pad, y, cw, b.h, 26); g.fill();
        g.strokeStyle = sk ? sk.border : T.line; g.lineWidth = 3; rr(pad, y, cw, b.h, 26); g.stroke();
        var x0 = pad + inner, cy = y + 24;
        g.fillStyle = sk ? sk.title : T.title; g.font = fnt(800, 26);
        if ('letterSpacing' in g) g.letterSpacing = '1.5px';
        var ttl = (sec ? (sec.icon ? sec.icon + ' ' : '') + sec.title + (sec.skin === 'gold' ? ' ✨' : '') : b.tiles ? 'Tile reference' : 'Point sticks').toUpperCase();
        g.fillText(ttl, x0, cy + 28);
        if ('letterSpacing' in g) g.letterSpacing = '0px';
        cy += 34;
        g.fillStyle = sk ? sk.desc : T.mute; g.font = fnt(500, 24);
        if (b.nl.length) { cy += 8; b.nl.forEach(function (l, i) { g.fillText(l, x0, cy + 24 + i * 32); }); cy += b.nl.length * 32; }
        cy += 10;
        if (sec) {
          b.rows.forEach(function (r, i) {
            var o = r.o, ry = cy;
            if (i > 0) { g.fillStyle = sk ? sk.sep : T.line; g.fillRect(x0, ry, tw, 2); }
            ry += 14;
            g.font = fnt(700, NAME); g.fillStyle = sk ? sk.name : T.ink;
            r.nl.forEach(function (l, k) { g.fillText(l, x0, ry + 30 + k * 40); });
            var lastY = ry + 30 + (r.nl.length - 1) * 40;
            if (o.tag) {
              var tx = r.tagInline ? x0 + r.lastW + 14 : x0, ty = r.tagInline ? lastY : lastY + 38;
              g.strokeStyle = sk ? sk.tag : T.line; g.lineWidth = 2; rr(tx, ty - 25, r.tagW, 34, 17); g.stroke();
              g.font = fnt(700, 21); g.fillStyle = sk ? sk.desc : T.mute; g.fillText(o.tag, tx + 12, ty - 2);
            }
            // badge pill, aligned to the first name line
            var bx = x0 + tw - r.badgeW, by = ry + 2;
            if (sk) { var bg = g.createLinearGradient(bx, by, bx + r.badgeW, by + 40); bg.addColorStop(0, sk.badge[0]); bg.addColorStop(1, sk.badge[1]); g.fillStyle = bg; }
            else g.fillStyle = o.hot ? '#e0a100' : o.shade != null ? rgba(T.on, o.shade) : rgba(T.on, 1);
            rr(bx, by, r.badgeW, 40, 20); g.fill();
            g.fillStyle = '#fff'; g.font = fnt(800, 25); g.textAlign = 'center'; g.fillText(o.badge, bx + r.badgeW / 2, by + 28); g.textAlign = 'left';
            if (r.dl) {
              var dy = ry + r.nl.length * 40 + (o.tag && !r.tagInline ? 38 : 0) + 4;
              r.dl.forEach(function (ln, k) {
                ln.forEach(function (w) {
                  g.font = fnt(w.b ? 800 : 500, DESC); g.fillStyle = w.b ? (sk ? sk.en : T.ink) : (sk ? sk.desc : T.mute);
                  g.fillText(w.t, x0 + w.x, dy + 26 + k * LH);
                });
              });
            }
            cy += r.h;
          });
        } else if (b.tiles) {
          var FN = '"PingFang HK", "Noto Sans HK", "Microsoft JhengHei", "Hiragino Sans", system-ui, sans-serif';
          function tile(x, ty, face) {
            var fh = TH - 6;
            g.fillStyle = '#b9a96e'; rr(x, ty, TW, TH, 10); g.fill();
            g.fillStyle = '#f7f2e1'; rr(x, ty, TW, fh, 10); g.fill();
            g.strokeStyle = '#cdbf93'; g.lineWidth = 2; rr(x, ty, TW, fh, 10); g.stroke();
            g.textAlign = 'center'; g.textBaseline = 'middle';
            if (face.num) {
              g.fillStyle = '#1b1b1b'; g.font = '700 ' + Math.round(40 * TK) + 'px ' + FN; g.fillText(face.num, x + TW / 2, ty + fh * 0.36);
              g.fillStyle = '#c8102e'; g.font = '700 ' + Math.round(36 * TK) + 'px ' + FN; g.fillText('萬', x + TW / 2, ty + fh * 0.72);
              g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.font = '600 18px ' + FONT; g.fillText(String(face.dig), x + TW - 7, ty + 22);
            } else if (face.ch) {
              g.fillStyle = face.color || '#1b1b1b'; g.font = '700 ' + Math.round(48 * TK) + 'px ' + FN; g.fillText(face.ch, x + TW / 2, ty + fh * 0.52);
            } else if (face.frame) {
              g.strokeStyle = '#1f55d0'; g.lineWidth = 4.5; rr(x + TW * 0.16, ty + fh * 0.14, TW * 0.68, fh * 0.72, 5); g.stroke();
            }
            g.textAlign = 'left'; g.textBaseline = 'alphabetic';
          }
          function tlabel(x, ty, en, jp) {
            g.textAlign = 'center'; g.fillStyle = T.ink; g.font = fnt(600, 20); g.fillText(en, x + TW / 2, ty + TH + 6 + 18);
            if (M.rii) { g.fillStyle = T.mute; g.font = fnt(500, 17); g.fillText(jp, x + TW / 2, ty + TH + 6 + 18 + 21); }
            g.textAlign = 'left';
          }
          function tcol(i) { return x0 + TOFF + i * (TW + TG); }
          function thead(x, text) { g.fillStyle = T.title; g.font = fnt(800, 22); if ('letterSpacing' in g) g.letterSpacing = '1.5px'; g.fillText(text.toUpperCase(), x, cy + 22); if ('letterSpacing' in g) g.letterSpacing = '0px'; }
          b.subs.forEach(function (sb, si) {
            g.fillStyle = T.line; g.fillRect(x0, cy, tw, 2); cy += 18;
            if (si === 0) thead(x0, 'Numbers · Characters suit'); else { thead(tcol(0), 'Winds'); thead(tcol(5), 'Dragons'); }
            cy += 28;
            if (sb.nl.length) { g.fillStyle = T.mute; g.font = fnt(500, 22); sb.nl.forEach(function (l, i) { g.fillText(l, x0, cy + 20 + i * 28); }); cy += sb.nl.length * 28 + 6; } else cy += 4;
            if (si === 0) TILEREF.nums.forEach(function (n, i) { tile(tcol(i), cy, { num: n[0], dig: n[1] }); });
            else {
              TILEREF.winds.forEach(function (w, i) { tile(tcol(i), cy, { ch: w[0] }); tlabel(tcol(i), cy, w[1], w[2]); });
              TILEREF.dragons.forEach(function (d, i) { tile(tcol(i + 5), cy, d[3] ? { ch: d[0], color: d[3] } : { frame: true }); tlabel(tcol(i + 5), cy, d[1], d[2]); });
            }
            cy += sb.gh + 12;
          });
        } else {
          b.groups.forEach(function (gp) {
            g.fillStyle = T.ink; g.font = fnt(800, 28); g.fillText(gp.gr.title, x0, cy + 38); cy += 46;
            gp.rows.forEach(function (r, i) {
              var ry = cy;
              if (i > 0) { g.fillStyle = T.line; g.fillRect(x0, ry, tw, 2); }
              var im = r.r.img, iw = 190, ih = iw * gp.gr.vh / gp.gr.vw;
              if (im) { g.save(); g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowOffsetY = 2; g.drawImage(im, x0, ry + r.h / 2 - ih / 2, iw, ih); g.restore(); }
              var tx = x0 + 190 + 28;
              g.fillStyle = T.ink; g.font = fnt(700, NAME); g.fillText(Number(r.r[0]).toLocaleString('en-US') + ' points', tx, ry + 22 + 30);
              g.fillStyle = T.mute; g.font = fnt(500, DESC);
              r.dl.forEach(function (l, k) { g.fillText(l, tx, ry + 22 + 40 + 26 + k * LH); });
              cy += r.h;
            });
          });
        }
        y += b.h + 14;
      });
      g.fillStyle = T.mute; g.font = fnt(600, 26); g.textAlign = 'left';
      var ft = 'Tile Tally · Made by Erin', ftw = m.measureText ? (m.font = fnt(600, 26), m.measureText(ft).width) : 300, hs = 14, fx = (W - (ftw + 12 + hs * 2)) / 2;
      g.fillText(ft, fx, H - 44);
      var hx = fx + ftw + 12 + hs, hy = H - 44 - 8;
      g.fillStyle = '#e0245e'; g.beginPath(); g.moveTo(hx, hy + hs * 0.95);
      g.bezierCurveTo(hx - hs * 1.6, hy - hs * 0.1, hx - hs * 0.9, hy - hs * 1.3, hx, hy - hs * 0.45);
      g.bezierCurveTo(hx + hs * 0.9, hy - hs * 1.3, hx + hs * 1.6, hy - hs * 0.1, hx, hy + hs * 0.95); g.fill();
      return c;
    });
  }
  var ICON_PATHS = {
    share: '<path d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>',
    download: '<path d="M12 3v12M8 11l4 4 4-4M5 20h14"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>'
  };
  function iconBtn(id, label, icon, onclick, cls) {
    var b = h('button', { class: 'ibtn' + (cls ? ' ' + cls : ''), id: id, type: 'button', 'aria-label': label, title: label, onclick: onclick });
    b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON_PATHS[icon] + '</svg>';
    return b;
  }
  function closeCheatImg() {
    var el = document.getElementById('cheatimg'); if (!el) return;
    var im = el.querySelector('img'); if (im && im.src) { try { URL.revokeObjectURL(im.src); } catch (e) { /* ignore */ } }
    el.remove();
    var b = document.getElementById('cheatshare'); if (b) b.focus();
  }
  function showCheatImage(blob, fname) {
    if (document.getElementById('cheatimg')) closeCheatImg();
    var url = URL.createObjectURL(blob);
    var el = h('div', { class: 'sheet', id: 'cheatimg', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Cheat sheet image' },
      h('div', { class: 'sheet-h' }, h('strong', null, 'Cheat sheet image'),
        h('div', { class: 'hbtns' }, iconBtn('cheatimgdl', 'Download image', 'download', function () { downloadBlob(blob, fname); }), iconBtn('cheatimgclose', 'Close image', 'close', closeCheatImg))),
      h('div', { class: 'sheet-b' }, h('div', { class: 'small cintro' }, 'Sharing isn’t available here. Press and hold the picture to save it, or use the download icon.'),
        h('img', { class: 'cheatpic', src: url, alt: 'Hands cheat sheet' })));
    document.body.appendChild(el);
    document.getElementById('cheatimgclose').focus();
  }
  var cheatBusy = false;
  function cheatImage(kind, mode) {
    if (cheatBusy) return; cheatBusy = true;
    var btns = [document.getElementById('cheatshare'), document.getElementById('cheatdl')];
    btns.forEach(function (b) { if (b) { b.disabled = true; b.classList.add('busy'); } });
    function done() { cheatBusy = false; btns.forEach(function (b) { if (b) { b.disabled = false; b.classList.remove('busy'); } }); }
    var fname = 'tile-tally-' + (kind === 'riichi' ? 'riichi' : 'hong-kong') + '-cheat-sheet.png';
    drawCheatImage(kind).then(function (c) {
      c.toBlob(function (blob) {
        if (!blob) { done(); toast('Couldn’t make the image on this device.'); return; }
        if (mode === 'download') { done(); downloadBlob(blob, fname); return; }
        try {
          var f = new File([blob], fname, { type: 'image/png' });
          if (navigator.canShare && navigator.canShare({ files: [f] })) {
            navigator.share({ files: [f], title: (kind === 'riichi' ? 'Riichi' : 'Hong Kong') + ' hands cheat sheet' })
              .then(done, function (e) { done(); if (!e || e.name !== 'AbortError') showCheatImage(blob, fname); });
            return;
          }
        } catch (e) { /* show the picture instead */ }
        done(); showCheatImage(blob, fname);
      }, 'image/png');
    }, function () { done(); toast('Couldn’t make the image on this device.'); });
  }
  var cheatFrom = null;
  function closeCheat() {
    closeCheatImg();
    var el = document.getElementById('cheat'); if (el) el.remove();
    document.body.style.overflow = '';
    document.removeEventListener('keydown', cheatKey);
    if (cheatFrom && document.contains(cheatFrom)) cheatFrom.focus(); cheatFrom = null;
  }
  function cheatKey(e) { if (e.key === 'Escape') { if (document.getElementById('cheatimg')) closeCheatImg(); else closeCheat(); } }
  function openCheat(kind) {
    if (document.getElementById('cheat')) return;
    cheatFrom = document.activeElement;
    var rii = kind === 'riichi', G = rii ? cheatSettings() : null;
    var body = h('div', { class: 'sheet-b' },
      rii ? cheatSticks(G) : null,
      h('div', { class: 'small cintro' }, rii ? 'Han add up. You need at least one yaku to win. Dora alone can’t win.' : 'Points add up. A hand needs the minimum set for the game before you can declare it.'),
      tileRefCard(rii),
      (rii ? cheatRii(G).map(function (x) { x.cap = 6; return x; }) : CHEAT_HK).map(cheatCard));
    var el = h('div', { class: 'sheet', id: 'cheat', role: 'dialog', 'aria-modal': 'true', 'aria-label': (rii ? 'Riichi' : 'Hong Kong') + ' hands cheat sheet' },
      h('div', { class: 'sheet-h' }, h('strong', null, '🀄 Hands cheat sheet'),
        h('div', { class: 'hbtns' }, iconBtn('cheatshare', 'Share cheat sheet as an image', 'share', function () { cheatImage(kind, 'share'); }, 'primary'), iconBtn('cheatdl', 'Download cheat sheet image', 'download', function () { cheatImage(kind, 'download'); }), iconBtn('cheatclose', 'Close cheat sheet', 'close', closeCheat))),
      body);
    document.body.appendChild(el);
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', cheatKey);
    document.getElementById('cheatclose').focus();
  }
  function dragon(cls, red, onTap) {
    var props = { class: 'dragon ' + (cls || '') + (onTap ? ' tappable' : ''), src: red ? 'icons/dragon.png' : 'icons/dragon-green.png', draggable: 'false' };
    if (onTap) {
      props.alt = 'Open the hands cheat sheet'; props.role = 'button'; props.tabindex = '0';
      props.onclick = onTap; props.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap(); } };
    } else { props.alt = ''; props['aria-hidden'] = 'true'; }
    return h('img', props);
  }
  /* ---------- player emoji ---------- */
  var EMOJI_POOL = ['🦊', '🐼', '🐯', '🦁', '🐸', '🐙', '🦄', '🐳', '🦉', '🐧', '🐨', '🐰', '🐻', '🐵', '🦋', '🐢', '🦖', '🐝', '🦀', '🐞', '🦒', '🦩', '🐬', '🦔', '🦥', '🐮', '🐷', '🐔', '🦆', '🦈'];
  var emojiMap = (function () { try { var m = JSON.parse(localStorage.getItem(EMOJI_KEY)); return m && typeof m === 'object' && !Array.isArray(m) ? m : {}; } catch (e) { return {}; } })();
  function saveEmoji() { try { localStorage.setItem(EMOJI_KEY, JSON.stringify(emojiMap)); } catch (e) { /* ignore */ } }
  var tmpEmoji = {};
  function pickEmoji(exclude) {
    var free = EMOJI_POOL.filter(function (e) { return Object.keys(emojiMap).every(function (k) { return emojiMap[k] !== e; }) && Object.keys(tmpEmoji).every(function (k) { return tmpEmoji[k] !== e; }) && e !== exclude; });
    if (!free.length) free = EMOJI_POOL.filter(function (e) { return e !== exclude; });
    return free[Math.floor(Math.random() * free.length)];
  }
  function emojiFor(name) {
    var k = String(name || '').toLowerCase();
    if (!k) return '';
    if (emojiMap[k]) return emojiMap[k];
    if (isArtist(name) && roster.indexOf(name) < 0) { if (!tmpEmoji[k]) tmpEmoji[k] = pickEmoji(); return tmpEmoji[k]; }
    emojiMap[k] = pickEmoji(); saveEmoji();
    return emojiMap[k];
  }
  function rerollEmoji(name) { emojiMap[String(name).toLowerCase()] = pickEmoji(emojiMap[String(name).toLowerCase()]); saveEmoji(); }
  function pe(name) { return name ? emojiFor(name) + ' ' + name : ''; }
  function nm(i) { return S && S.players[i] ? pe(S.players[i]) : 'Player ' + (i + 1); }
  /* the name that sat in seat i when a hand was played (players can be swapped mid-game) */
  function nmAt(en, i) { var n = en && en.names ? en.names[i] : (S && S.players[i]); return n ? pe(n) : 'Player ' + (i + 1); }
  function sessionNames(sess) {
    var out = [];
    function add(n) { if (n && out.indexOf(n) < 0) out.push(n); }
    (sess.players || []).forEach(add);
    (sess.hands || []).forEach(function (r) { if (r && r.type === 'swap') { add(r.from); add(r.to); } });
    return out;
  }
  function leavePen(set) { return set && set.leavePenalty != null ? set.leavePenalty : 2; }
  /* remove a hand; taking back a swap puts the earlier player back in the seat */
  function dropHand(idx) {
    var rec = S.hands[idx];
    if (rec && rec.type === 'swap') S.players[rec.seat] = rec.from;
    S.hands.splice(idx, 1);
  }
  function money(v, signed, cur) {
    cur = '$'; // the currency is always dollars
    var a = Math.abs(v), s = a.toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');
    var sign = v > 0.004 ? (signed ? '+' : '') : v < -0.004 ? '−' : '';
    return sign + cur + s;
  }
  function hkAmt(v, signed, unit, sess) {
    var SS = sess || S;
    if (SS && SS.settings.useMoney) return money(v, signed, SS.settings.currency);
    var a = Math.abs(v), t = a.toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');
    return (v > 0.004 ? (signed ? '+' : '') : v < -0.004 ? '−' : '') + t + (unit ? ' pts' : '');
  }
  function cls(v) { return v > 0.004 ? 'pos' : v < -0.004 ? 'neg' : 'zero'; }
  function toast(msg) {
    var host = document.getElementById('toast-host');
    host.replaceChildren(h('div', { class: 'toast', role: 'status' }, msg));
    clearTimeout(toast.t);
    toast.t = setTimeout(function () { host.replaceChildren(); }, 2800);
  }

  /* ---------- storage ---------- */
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (!s || !Array.isArray(s.players) || !Array.isArray(s.hands)) return null;
      s.rules = s.rules === 'riichi' ? 'riichi' : 'hk';
      if (s.rules === 'hk' && s.settings && s.settings.useMoney === undefined) s.settings.useMoney = true;
      var mg = s.rules === 'riichi' ? E.riichi.mergeSettings : E.mergeSettings;
      s.settings = mg(s.settings);
      s.hands.forEach(function (r) { if (r.type !== 'newMatch' && r.type !== 'end') r.settings = mg(r.settings); });
      return s;
    } catch (e) { return null; }
  }
  function save() { if (S && S.practice) return; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage unavailable: still works this visit */ } }

  /* ---------- root render ---------- */
  function replayAny() { return S.rules === 'riichi' ? E.riichi.replay(S) : E.replay(S); }
  function applyTheme() {
    var r = S ? S.rules === 'riichi' : !!(ui.setup && ui.setup.rules === 'riichi');
    document.body.classList.toggle('riichi', r);
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', r ? '#ff2d95' : '#2fb34e');
  }
  function render() {
    applyTheme();
    var y = window.scrollY, app = document.getElementById('app');
    app.replaceChildren();
    if (!S) app.append(ui.tab === 'history' || ui.tab === 'settings' ? viewNoGame(ui.tab) : viewSetup(), nav());
    else {
      var R = replayAny();
      var rii = S.rules === 'riichi';
      app.append(rii ? headerR(R) : header(R),
        ui.tab === 'table' ? (rii ? viewTableR(R) : viewTable(R)) : ui.tab === 'history' ? ((ui.arch && viewArchive(ui.arch)) || (ui.player && viewPlayer(ui.player)) || (rii ? viewHistoryR(R) : viewHistory(R))) : viewSettings(R), nav());
    }
    window.scrollTo(0, y);
    if (document.getElementById('mlist')) renderManageList();
    syncWakeLock();
  }
  function header(R) {
    var st = R.state;
    return h('div', { class: 'hdrwrap' },
      h('div', { class: 'hdr' },
        h('small', null, E.WINDS[st.roundWind] + ' round · hand ' + st.handNo)),
      h('div', { class: 'checker', 'aria-hidden': 'true' }),
      dragon('mini', false, function () { openCheat('hk'); }));
  }
  function nav() {
    function b(id, label) { return h('button', { class: ui.tab === id ? 'on' : '', 'aria-current': ui.tab === id ? 'page' : null, onclick: function () { ui.tab = id; ui.arch = null; ui.player = null; ui.ren = null; render(); window.scrollTo(0, 0); } }, label); }
    return h('nav', { class: 'nav' }, h('div', null, b('table', S ? 'Table' : 'Setup'), b('history', 'History'), b('settings', 'Settings')));
  }

  /* ---------- player list (roster) ---------- */
  function loadRoster() {
    try {
      var r = JSON.parse(localStorage.getItem(ROSTER_KEY));
      if (Array.isArray(r)) return r.filter(function (n) { return typeof n === 'string' && n; });
    } catch (e) { /* none saved */ }
    return [];
  }
  function lastSeats() {
    try { var a = JSON.parse(localStorage.getItem(LAST_KEY)); if (Array.isArray(a) && a.length === 4 && a.every(function (n) { return typeof n === 'string' && n; })) return a; } catch (e) { /* ignore */ }
    return null;
  }
  function saveRoster() { try { localStorage.setItem(ROSTER_KEY, JSON.stringify(roster)); } catch (e) { /* ignore */ } }
  function addPlayer(raw) {
    var name = String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 16);
    if (!name) return null;
    var ex = roster.filter(function (n) { return n.toLowerCase() === name.toLowerCase(); })[0];
    if (ex) return { name: ex, dup: true };
    roster.push(name); saveRoster(); emojiFor(name);
    return { name: name, dup: false };
  }
  // seated: array of names in seats (setup) or null (settings). onPick(name): tap a name to seat/unseat.
  function rosterEditor(seated, onPick, opts) {
    opts = opts || {};
    var fq = String(opts.filter || '').trim().toLowerCase();
    var input = h('input', { type: 'text', id: 'newp', maxlength: 16, placeholder: 'Add a player', autocomplete: 'off', enterkeyhint: 'done',
      'aria-label': 'New player name', onkeydown: function (e) { if (e.key === 'Enter') { e.preventDefault(); add(); } } });
    function refocus() { var el = document.getElementById('newp'); if (el) el.focus(); }
    function add() {
      var r = addPlayer(input.value);
      if (!r) return;
      if (r.dup) toast(r.name + ' is already in your list.');
      if (onPick && seated.indexOf(r.name) < 0) { onPick(r.name, true); } else render();
      refocus();
    }
    function remove(name) {
      roster = roster.filter(function (n) { return n !== name; }); saveRoster();
      if (seated) { var k = seated.indexOf(name); if (k >= 0) { seated[k] = ''; if (ui.setup) ui.setup.roll = null; } }
      render();
    }
    return h('div', { class: 'stack' },
      opts.addFirst ? h('div', { class: 'row' }, input, h('button', { class: 'btn', onclick: add }, 'Add')) : null,
      roster.length
        ? h('div', { class: 'chips' }, roster.filter(function (n) { return !fq || n.toLowerCase().indexOf(fq) >= 0; }).map(function (name) {
          var on = seated && seated.indexOf(name) >= 0;
          return h('span', { class: 'rchip' + (on ? ' on' : '') },
            h('button', { class: 'remoji', title: 'Tap to change emoji', 'aria-label': 'Change emoji for ' + name, onclick: function () { rerollEmoji(name); render(); } }, emojiFor(name)),
            onPick ? h('button', { class: 'rname', 'aria-pressed': on ? 'true' : 'false', onclick: function () { onPick(name); } }, name) : h('span', { class: 'rname' }, name),
            h('button', { class: 'rren', 'aria-label': 'Rename ' + name, title: 'Rename', onclick: function () { startRename(name); } }, '✎'),
            h('button', { class: 'rdel', 'aria-label': 'Remove ' + name + ' from the list', onclick: function () { remove(name); } }, '×'));
        }))
        : h('div', { class: 'note' }, 'No players yet. Add the people you play with — they’re saved for next time.'),
      renameBlock(),
      opts.addFirst ? null : h('div', { class: 'row' }, input, h('button', { class: 'btn', onclick: add }, 'Add')));
  }

  /* ---------- player picker (bottom sheet) ---------- */
  var pk = null;
  function recentNames() {
    var out = [];
    function add(n) { if (n && roster.indexOf(n) >= 0 && out.indexOf(n) < 0) out.push(n); }
    if (S) sessionNames(S).forEach(add);
    (lastSeats() || []).forEach(add);
    loadArchive().forEach(function (g) { (g.session ? sessionNames(g.session) : (g.players || [])).forEach(add); });
    return out;
  }
  function ciSort(a, b) { return a.toLowerCase() < b.toLowerCase() ? -1 : a.toLowerCase() > b.toLowerCase() ? 1 : 0; }
  /* o: { title, taken: [names that can't be chosen], takenLabel, onPick(name) } */
  function openPicker(o) {
    closePicker();
    pk = { o: o, q: '', from: document.activeElement };
    var el = h('div', { id: 'picker', class: 'pk', role: 'dialog', 'aria-modal': 'true', 'aria-label': o.title },
      h('div', { class: 'pk-scrim', onclick: closePicker }),
      h('div', { class: 'pk-panel' },
        h('div', { class: 'pk-h' }, h('strong', null, o.title), h('button', { class: 'txtbtn', onclick: closePicker }, 'Cancel')),
        h('div', { id: 'pklist', class: 'pk-list' })));
    document.body.appendChild(el);
    document.addEventListener('keydown', pickerKey);
    renderPickerList();
  }
  function pickerKey(e) { if (e.key === 'Escape') closePicker(); }
  function closePicker() {
    var el = document.getElementById('picker'); if (el) el.remove();
    document.removeEventListener('keydown', pickerKey);
    var f = pk && pk.from; pk = null;
    if (f && document.contains(f) && f.focus) { try { f.focus(); } catch (e) { /* ignore */ } }
  }
  function renderPickerList() {
    var box = document.getElementById('pklist'); if (!box || !pk) return;
    var o = pk.o, taken = (o.taken || []).filter(Boolean).map(function (n) { return n.toLowerCase(); }), kids = [];
    function choose(n) { var cb = o.onPick; closePicker(); cb(n); }
    function row(n) {
      var t = taken.indexOf(n.toLowerCase()) >= 0;
      return h('button', { class: 'pk-row', disabled: t, onclick: function () { choose(n); } },
        h('span', { class: 'pk-n' }, pe(n)), t ? h('span', { class: 'small mute' }, o.takenLabel || 'Seated') : null);
    }
    function doAdd() {
      var el = document.getElementById('pkadd'), r = addPlayer(el && el.value);
      if (!r) { if (el) el.focus(); return; }
      if (taken.indexOf(r.name.toLowerCase()) >= 0) { pk.err = r.name + (o.takenLabel === 'Played here' ? ' has already played in this game.' : ' is already seated.'); renderPickerList(); return; }
      choose(r.name);
    }
    if (pk.adding) kids.push(h('div', { class: 'stack', style: 'gap:6px' },
      h('div', { class: 'row' },
        h('input', { type: 'text', id: 'pkadd', maxlength: 16, placeholder: 'New player name', autocomplete: 'off', enterkeyhint: 'done', 'aria-label': 'New player name',
          onkeydown: function (e) { if (e.key === 'Enter') { e.preventDefault(); doAdd(); } } }),
        h('button', { class: 'btn', onclick: doAdd }, 'Add')),
      pk.err ? h('div', { class: 'err' }, pk.err) : null));
    else kids.push(h('button', { class: 'pk-row pk-add', onclick: function () { pk.adding = true; pk.err = ''; renderPickerList(); var el = document.getElementById('pkadd'); if (el) el.focus(); } }, h('span', { class: 'pk-n' }, '+ Add new player')));
    var rec = roster.length > 8 ? recentNames().filter(function (n) { return taken.indexOf(n.toLowerCase()) < 0; }).slice(0, 8) : [];
    if (rec.length) kids.push(h('div', { class: 'pk-sec' }, 'Recent'), rec.map(row));
    var rest = roster.filter(function (n) { return rec.indexOf(n) < 0; }).sort(ciSort);
    if (rest.length) kids.push(h('div', { class: 'pk-sec' }, rec.length ? 'Everyone else' : 'Players'), rest.map(row));
    else if (!rec.length) kids.push(h('div', { class: 'note' }, 'No players yet. Add the first one above.'));
    box.replaceChildren.apply(box, [].concat.apply([], kids));
  }

  /* ---------- manage players (full-screen list) ---------- */
  var manageQ = '', manageFrom = null;
  function openManage() {
    if (document.getElementById('manage')) return;
    manageQ = ''; manageFrom = document.activeElement;
    var el = h('div', { class: 'sheet', id: 'manage', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Manage players' },
      h('div', { class: 'sheet-h' }, h('strong', null, 'Manage players'), h('button', { class: 'btn small', id: 'manageclose', onclick: closeManage }, 'Done')),
      h('div', { class: 'sheet-b stack' },
        h('input', { type: 'search', id: 'mq', class: 'pk-q', placeholder: 'Search players', autocomplete: 'off', 'aria-label': 'Search players', oninput: function (e) { manageQ = e.target.value; renderManageList(); } }),
        h('div', { id: 'mlist' })));
    document.body.appendChild(el); document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', manageKey);
    renderManageList();
  }
  function renderManageList() {
    var m = document.getElementById('mlist'); if (!m) return;
    m.replaceChildren(rosterEditor(null, null, { filter: manageQ, addFirst: true }));
  }
  function manageKey(e) { if (e.key === 'Escape') closeManage(); }
  function closeManage() {
    var el = document.getElementById('manage'); if (el) el.remove();
    document.body.style.overflow = '';
    document.removeEventListener('keydown', manageKey);
    ui.ren = null;
    if (manageFrom && document.contains(manageFrom)) manageFrom.focus(); manageFrom = null;
  }
  function playerListCard(blurb) {
    return h('div', { class: 'card stack' }, h('div', { class: 'note', style: 'margin-top:0' }, blurb),
      h('div', { class: 'row between' }, h('span', { class: 'small' }, pl(roster.length, 'player')), h('button', { class: 'btn small', onclick: openManage }, 'Manage players')));
  }

  /* ---------- dice + wall ---------- */
  var PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  function dieEl(v, idle, r) {
    var d = h('div', { class: 'die' + (idle ? ' idle' : ''), 'data-v': String(v), style: '--r:' + (r || 0) + 'deg' });
    for (var j = 0; j < 9; j++) d.append(h('i', { class: PIPS[v].indexOf(j) >= 0 ? 'on' : '' }));
    return d;
  }
  function setFace(d, v) { d.setAttribute('data-v', String(v)); [].forEach.call(d.children, function (c, j) { c.className = PIPS[v].indexOf(j) >= 0 ? 'on' : ''; }); }
  function trayEl(kind, vals, tilts, n) {
    var t = h('div', { class: 'tray', id: 'tray-' + kind, role: 'img', 'aria-label': vals ? 'Dice showing ' + vals.join(', ') : (n === 2 ? 'Two' : 'Three') + ' dice' });
    for (var i = 0; i < n; i++) t.append(dieEl(vals ? vals[i] : [2, 5, 3][i], !vals, tilts ? tilts[i] : 0));
    return t;
  }
  function animateRoll(kind, final, done) {
    var tray = document.getElementById('tray-' + kind);
    if (!tray || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) { done(); return; }
    var dice = [].slice.call(tray.querySelectorAll('.die'));
    dice.forEach(function (d, i) { d.classList.remove('idle'); d.style.animationDelay = (i * 80) + 'ms'; d.classList.add('rolling'); });
    var tick = setInterval(function () { dice.forEach(function (d) { setFace(d, 1 + Math.floor(Math.random() * 6)); }); }, 85);
    setTimeout(function () { clearInterval(tick); dice.forEach(function (d, i) { setFace(d, final[i]); }); }, 1000);
    setTimeout(done, 1450);
  }
  function rollModes() {
    if (!ui.rollModes) {
      var m = { dealer: 'app', wall: 'app' };
      try {
        var raw = localStorage.getItem(MODE_KEY);
        if (raw === 'manual') m = { dealer: 'manual', wall: 'manual' };
        else if (raw && raw.charAt(0) === '{') { var o = JSON.parse(raw); if (o.dealer === 'manual') m.dealer = 'manual'; if (o.wall === 'manual') m.wall = 'manual'; }
      } catch (e) { /* ignore */ }
      ui.rollModes = m;
    }
    return ui.rollModes;
  }
  function rollMode(kind) { return rollModes()[kind === 'dealer' ? 'dealer' : 'wall']; }
  function setRollMode(kind, m) { rollModes()[kind === 'dealer' ? 'dealer' : 'wall'] = m; try { localStorage.setItem(MODE_KEY, JSON.stringify(ui.rollModes)); } catch (e) { /* ignore */ } render(); }
  function doRoll(kind, st) {
    if (ui.rolling || !st || !st.seats.every(Boolean)) return;
    var rnd = function () { return 1 + Math.floor(Math.random() * 6); };
    var nd = st.rules === 'riichi' ? 2 : 3, d = [], r = [], sum = 0;
    for (var q = 0; q < nd; q++) { d.push(rnd()); r.push(Math.round(Math.random() * 20 - 10)); sum += d[q]; }
    ui.rolling = true;
    [].forEach.call(document.querySelectorAll('.card .btn.small'), function (b) { if (/^Roll/.test(b.textContent)) b.disabled = true; });
    animateRoll(kind, d, function () {
      ui.rolling = false;
      if (ui.setup !== st && ui.tw !== st) return;
      if (kind === 'dealer') { st.dealer = (sum - 1) % 4; st.roll = { d: d, sum: sum, r: r }; st.wall = null; }
      else st.wall = { d: d, sum: sum, r: r };
      render();
    });
  }
  /* a physical roll: the person types in the total, the app works out the seat or the cut */
  function enterTotal(kind, st, sum) {
    if (kind === 'dealer') { st.dealer = (sum - 1) % 4; st.roll = { d: null, sum: sum, manual: true }; st.wall = null; }
    else st.wall = { d: null, sum: sum, manual: true };
    render();
  }
  function modeSeg(kind) {
    var m = rollMode(kind);
    return h('div', { class: 'seg two', role: 'group', 'aria-label': 'How the dice are rolled' },
      h('button', { class: m === 'app' ? 'on' : '', 'aria-pressed': m === 'app' ? 'true' : 'false', onclick: function () { setRollMode(kind, 'app'); } }, '🎲 Roll in app'),
      h('button', { class: m === 'manual' ? 'on' : '', 'aria-pressed': m === 'manual' ? 'true' : 'false', onclick: function () { setRollMode(kind, 'manual'); } }, '✍️ I rolled real dice'));
  }
  /* either the in-app tray + button, or a grid of totals to tap */
  function diceBlock(kind, st, full) {
    var rii = st.rules === 'riichi', nd = rii ? 2 : 3, ndw = rii ? 'two' : 'three', cur = st[kind === 'dealer' ? 'roll' : 'wall'];
    if (rollMode(kind) === 'manual') {
      var tot = []; for (var t = nd; t <= nd * 6; t++) tot.push(t);
      return h('div', { class: 'stack', style: 'gap:8px' },
        h('div', { class: 'small mute' }, 'Add up your ' + ndw + ' dice and tap the total.'),
        h('div', { class: 'totals', role: 'group', 'aria-label': 'Dice total' }, tot.map(function (t) {
          return h('button', { class: cur && cur.sum === t ? 'on' : '', 'aria-pressed': cur && cur.sum === t ? 'true' : 'false', disabled: !full, onclick: function () { enterTotal(kind, st, t); } }, String(t));
        })));
    }
    return h('div', { class: 'stack', style: 'gap:8px' },
      trayEl(kind, cur && cur.d, cur && cur.r, nd),
      h('div', { class: 'row' }, h('button', { class: 'btn small', disabled: !full, onclick: function () { doRoll(kind, st); } }, cur ? 'Roll again' : (kind === 'dealer' ? 'Roll ' + ndw + ' dice' : 'Roll for the wall'))));
  }
  /* the wall cut: used on the setup screen and, every hand, on the Table tab */
  function wallCard(st, full, intro) {
    var rii = st.rules === 'riichi';
    return h('div', { class: 'card stack' },
      h('strong', null, '✂ Cut the wall'),
      h('div', { class: 'note', style: 'margin-top:0' }, intro),
      modeSeg('wall'),
      diceBlock('wall', st, full),
      st.wall && full ? wallView(st, rii) : null);
  }
  /* wall-cut state for the Table tab; a new one each hand */
  function tableCtx(dealer) {
    var key = S.hands.length + ':' + dealer;
    if (!ui.tw || ui.tw.key !== key) { ui.tw = { key: key, seats: S.players, dealer: dealer, rules: S.rules, wall: null, open: false }; }
    return ui.tw;
  }
  function wallEntry(dealer) {
    var tw = tableCtx(dealer);
    if (!tw.open) return h('button', { class: 'btn', onclick: function () { tw.open = true; render(); } }, '✂ Cut the wall');
    return h('div', { class: 'stack' },
      wallCard(tw, true, pe(S.players[dealer]) + ' is dealer (seat 1). The total of the dice picks whose wall is opened and how many stacks to count.'),
      h('button', { class: 'btn small', onclick: function () { tw.open = false; render(); } }, 'Close'));
  }
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function wallView(st, rii, preview) {
    var N = rii ? 17 : 18, sum = preview ? 0 : st.wall.sum, from = 'right';
    var owner = preview ? -1 : (st.dealer + sum - 1) % 4, spill = sum > N, c1 = Math.min(sum, N), c2 = sum - N;
    var spillSeat = from === 'right' ? (owner + 3) % 4 : (owner + 1) % 4;
    var marks = {}; if (!preview) { marks[owner] = c1; if (spill) marks[spillSeat] = c2; }
    var cutSeat = preview ? -1 : spill ? spillSeat : owner, cutK = spill ? c2 : c1;
    var cutNote = null, step = 11, w = 9, C = 190, Y0 = 293, tot = N * step - 2, x0 = C - tot / 2, ang = [0, -90, -180, -270], svg = '', i, k;
    for (i = 0; i < 4; i++) {
      svg += '<g transform="rotate(' + ang[i] + ' ' + C + ' ' + C + ')">';
      for (k = 1; k <= N; k++) {
        var x = from === 'right' ? x0 + (N - k) * step : x0 + (k - 1) * step;
        svg += '<rect class="' + (marks[i] && k <= marks[i] ? 'wh' : 'ws') + '" x="' + x + '" y="' + Y0 + '" width="' + w + '" height="10" rx="2"/>';
      }
      if (i === cutSeat) {
        var bx = from === 'right' ? x0 + (N - cutK) * step - 1 : x0 + cutK * step - 1, dir = from === 'right' ? -1 : 1, ay = Y0 - 14;
        svg += '<line class="wc" x1="' + bx + '" y1="' + (Y0 - 8) + '" x2="' + bx + '" y2="' + (Y0 + 19) + '"/>';
        svg += '<polygon class="wa" points="' + (bx + dir * 2) + ',' + (ay - 3) + ' ' + (bx + dir * 14) + ',' + (ay - 3) + ' ' + (bx + dir * 14) + ',' + (ay - 7) + ' ' + (bx + dir * 22) + ',' + ay + ' ' + (bx + dir * 14) + ',' + (ay + 7) + ' ' + (bx + dir * 14) + ',' + (ay + 3) + ' ' + (bx + dir * 2) + ',' + (ay + 3) + '"/>';
        var sx = bx - dir * 13;
        svg += '<text class="ws2" x="' + sx + '" y="' + (ay + 5) + '" text-anchor="middle" transform="rotate(' + (-ang[i]) + ' ' + sx + ' ' + ay + ')">✂</text>';
        cutNote = { a: ang[i] * Math.PI / 180, x: bx + dir * 8, y: ay };
      }
      svg += '</g>';
    }
    if (cutNote) {   // upright label beside the arrow, on the table side of the wall
      var ca = Math.cos(cutNote.a), sa = Math.sin(cutNote.a), dx = cutNote.x - C, dy = cutNote.y - C,
        px = C + dx * ca - dy * sa, py = C + dx * sa + dy * ca,
        nx = Math.round(sa), ny = Math.round(-ca);   // inward normal of this wall
      var anc = nx < 0 ? 'end' : nx > 0 ? 'start' : 'middle', lx = px + nx * 14, l1, l2;
      if (nx) { l1 = py - 3; l2 = py + 9; } else if (ny < 0) { l1 = py - 27; l2 = py - 15; } else { l1 = py + 21; l2 = py + 33; }
      svg += '<text class="wnote" x="' + lx + '" y="' + l1 + '" text-anchor="' + anc + '" font-size="10.5">Dealer takes</text>' +
        '<text class="wnote" x="' + lx + '" y="' + l2 + '" text-anchor="' + anc + '" font-size="10.5">tiles from here</text>';
    }
    var pos = [[C, C + 158], [C + 158, C + 2], [C, C - 148], [C - 158, C + 2]];
    for (i = 0; i < 4; i++) {
      var nmv = !st.seats[i] ? 'Seat ' + (i + 1) : st.seats[i].length > 9 ? st.seats[i].slice(0, 8) + '…' : st.seats[i], wz = E.WIND_ZH[(i - st.dealer + 4) % 4];
      svg += '<text class="wt ' + (i === st.dealer ? 'dealer' : '') + '" x="' + pos[i][0] + '" y="' + (pos[i][1] - 2) + '" text-anchor="middle" font-size="18">' + wz + '</text>' +
        '<text class="wn' + (i === owner ? ' owner' : '') + '" x="' + pos[i][0] + '" y="' + (pos[i][1] + 14) + '" text-anchor="middle" font-size="12">' + esc(nmv) + '</text>';
    }
    if (preview) {
      var pel = h('div', { class: 'wallbox', role: 'img', 'aria-label': 'Seating: ' + [0, 1, 2, 3].map(function (q) { return (st.seats[q] ? pe(st.seats[q]) : 'empty') + ' ' + E.WIND_ZH[(q - st.dealer + 4) % 4]; }).join(', ') });
      pel.innerHTML = '<svg viewBox="0 0 380 380" width="100%" style="max-width:280px;display:block;margin:0 auto" aria-hidden="true">' + svg + '</svg>';
      return pel;
    }
    svg += '<text class="wsum" x="' + C + '" y="' + (C + 14) + '" text-anchor="middle" font-size="44">' + sum + '</text><text class="wn" x="' + C + '" y="' + (C + 34) + '" text-anchor="middle" font-size="11">stacks</text>';
    var el = h('div', { class: 'stack', style: 'gap:8px' });
    var cap = 'Dice total ' + sum + ' (' + pe(st.seats[st.dealer]) + ' = 1) → ' + pe(st.seats[owner]) + '’s wall. Count ' + c1 + ' stacks from its ' + from + ' end' + (spill ? ', then ' + c2 + ' more onto ' + pe(st.seats[spillSeat]) + '’s wall' : '') + ' and cut there ✂. ' + (rii ? '17' : '18') + ' stacks per wall.';
    el.append(h('div', { class: 'wallbox', role: 'img', 'aria-label': cap }), h('div', { class: 'small' }, cap), h('div', { class: 'note', style: 'margin-top:0' }, 'Highlighted stacks are the ones you count, from the wall owner’s right end. ' + (rii ? 'The seven stacks to the right of the cut become the dead wall (wanpai).' : 'Dealing starts at the cut.')));
    el.firstChild.innerHTML = '<svg viewBox="0 0 380 380" width="100%" style="max-width:380px;display:block;margin:0 auto" aria-hidden="true">' + svg + '</svg>';
    return el;
  }

  /* ---------- setup ---------- */
  /* ---------- reorder seats (drag the handle) ---------- */
  function moveSeat(st, from, to) {
    if (from === to || from < 0 || to < 0 || from > 3 || to > 3) return false;
    var idx = [0, 1, 2, 3], old = st.seats.slice(), m = idx.splice(from, 1)[0];
    idx.splice(to, 0, m);
    st.seats = idx.map(function (i) { return old[i]; });
    st.dealer = idx.indexOf(st.dealer);   // the dealer moves with their player
    st.roll = null; st.wall = null;
    return true;
  }
  function seatKey(e, st, i) {
    var to = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : -1;
    if (to < 0 || to > 3) return;
    e.preventDefault();
    if (moveSeat(st, i, to)) { render(); setTimeout(function () { var b = document.querySelector('.slot[data-seat="' + to + '"] .shandle'); if (b) b.focus(); }, 0); }
  }
  function seatDrag(e, st, from) {
    if (e.button > 0) return;
    e.preventDefault();
    var handle = e.currentTarget, row = handle.closest('.slot'), rows = Array.prototype.slice.call(row.parentNode.children),
      pitch = rows.length > 1 ? rows[1].getBoundingClientRect().top - rows[0].getBoundingClientRect().top : row.offsetHeight + 6,
      startY = e.clientY, target = from;
    try { handle.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ }
    row.classList.add('dragging');
    rows.forEach(function (r) { if (r !== row) r.classList.add('shift'); });
    function move(ev) {
      var dy = Math.max(-from * pitch, Math.min((3 - from) * pitch, ev.clientY - startY));
      row.style.transform = 'translateY(' + dy + 'px)';
      target = Math.max(0, Math.min(3, Math.round(from + dy / pitch)));
      rows.forEach(function (r, i) {
        if (i === from) return;
        var sh = 0;
        if (from < target && i > from && i <= target) sh = -pitch;
        if (from > target && i < from && i >= target) sh = pitch;
        r.style.transform = sh ? 'translateY(' + sh + 'px)' : '';
      });
    }
    function end(ev) {
      handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      if (ev.type !== 'pointercancel') moveSeat(st, from, target);
      render();
    }
    handle.addEventListener('pointermove', move); handle.addEventListener('pointerup', end); handle.addEventListener('pointercancel', end);
  }
  function viewSetup() {
    var st = ui.setup || (ui.setup = { seats: lastSeats() || ['', '', '', ''], dealer: 0, roll: null, rules: ui.keepRules || 'hk' });
    var rii = st.rules === 'riichi', keep = ui.keepRules === st.rules ? ui.keepSettings : null;
    var set = rii ? E.riichi.mergeSettings(keep) : E.mergeSettings(keep);
    var minPts = st.minToWin != null ? st.minToWin : set.minToWin;
    var full = st.seats.every(Boolean), nd = rii ? 2 : 3, ndw = rii ? 'two' : 'three';
    function chooseSeat(i) {
      openPicker({ title: 'Seat ' + (i + 1), taken: st.seats.filter(function (n, k) { return k !== i; }), takenLabel: 'Seated',
        onPick: function (name) { st.seats[i] = name; st.roll = null; st.wall = null; render(); } });
    }
    return h('div', { class: 'stack' },
      h('div', { class: 'checker', 'aria-hidden': 'true' }),
      h('div', { class: 'card stack rulescard' },
        dragon('corner', rii, function () { openCheat(rii ? 'riichi' : 'hk'); }),
        h('div', { class: 'seg rulesseg' },
          h('button', { class: !rii ? 'on' : '', onclick: function () { if (st.rules !== 'hk') { st.roll = null; st.wall = null; } st.rules = 'hk'; render(); } }, 'Hong Kong', h('span', { class: 'sub' }, 'faan · points')),
          h('button', { class: rii ? 'on' : '', onclick: function () { if (st.rules !== 'riichi') { st.roll = null; st.wall = null; } st.rules = 'riichi'; render(); } }, 'Riichi', h('span', { class: 'sub' }, 'han/fu · 25,000 points'))),
        !rii ? h('div', { class: 'row between' },
          h('div', { class: 'grow' }, 'Minimum points to win' + (minPts === 0 ? ' 🐔' : '')),
          stepper(minPts, 0, 13, function (v) { st.minToWin = v; render(); }, 'minimum points')) : null,
        h('div', { class: 'switch smallsw' },
          h('input', { type: 'checkbox', id: 'practice', checked: !!st.practice, onchange: function (e) { setPractice(st, e.target.checked); } }),
          h('label', { for: 'practice' }, 'Practice game')),
        st.practice ? h('div', { class: 'seg' }, PSETS.map(function (o) {
          return h('button', { class: practiceSet === o[0] ? 'on' : '', onclick: function () { setPracticeSet(o[0]); st.seats = artistSeats(st.seats, true); st.roll = null; st.wall = null; render(); } }, o[1]);
        })) : null,
        st.practice ? h('button', { class: 'btn small', onclick: function () { st.seats = artistSeats(st.seats, true); st.roll = null; st.wall = null; render(); } }, '🎲 Shuffle names') : null),
      h('div', { class: 'card stack' },
        h('div', null, h('strong', null, 'Seats'), h('div', { class: 'note' }, 'Tap a seat to choose a player. Fill the four seats in order, counterclockwise, and drag ⠿ to change the order.')),
        h('div', { class: 'stack', style: 'gap:6px' }, [0, 1, 2, 3].map(function (i) {
          var n = st.seats[i];
          return h('div', { class: 'slot' + (n ? ' filled' : ''), 'data-seat': i },
            n ? h('button', { class: 'shandle', type: 'button', 'aria-label': 'Move ' + n + ' from seat ' + (i + 1) + ' (drag, or use the up and down arrow keys)',
              onpointerdown: function (e) { seatDrag(e, st, i); },
              onkeydown: function (e) { seatKey(e, st, i); } }, '⠿') : h('span', { class: 'shandle ghost', 'aria-hidden': 'true' }),
            h('span', { class: 'slotn' }, 'Seat ' + (i + 1)),
            st.practice ? (n ? h('strong', { class: 'grow' }, pe(n)) : h('span', { class: 'grow mute small' }, 'Empty'))
              : h('button', { class: 'slotpick grow' + (n ? ' has' : ''), type: 'button', 'aria-label': (n ? 'Change player in seat ' : 'Choose player for seat ') + (i + 1), onclick: function () { chooseSeat(i); } }, n ? pe(n) : 'Tap to choose'),
            n ? h('button', { class: 'btn small', 'aria-label': 'Remove ' + n + ' from seat ' + (i + 1), onclick: function () { st.seats[i] = ''; st.roll = null; st.wall = null; render(); } }, 'Remove') : null);
        })),
        h('div', { class: 'note', style: 'margin:6px 0 0' }, 'Table view — the dealer’s wind is highlighted.'),
        wallView(st, rii, true)),
      h('div', { class: 'card stack' },
        h('strong', null, 'Starting dealer (East)'),
        h('div', { class: 'seg' }, [0, 1, 2, 3].map(function (i) {
          var n = st.seats[i];
          return h('button', { class: st.dealer === i ? 'on' : '', disabled: !n, onclick: function () { st.dealer = i; st.roll = null; st.wall = null; render(); } }, n ? pe(n) : 'Seat ' + (i + 1));
        })),
        st.roll ? h('div', { class: 'small mute' }, (st.roll.d ? st.roll.d.join(' + ') + ' = ' : 'Total ') + st.roll.sum + ' → ' + pe(st.seats[st.dealer])) : null,
        h('button', { class: 'btn small', 'aria-expanded': ui.ddOpen ? 'true' : 'false', onclick: function () { ui.ddOpen = !ui.ddOpen; render(); } }, ui.ddOpen ? 'Hide dice' : '🎲 Decide by dice'),
        ui.ddOpen ? h('div', { class: 'stack', style: 'gap:8px' },
          h('div', { class: 'note', style: 'margin-top:0' }, 'The total counts counterclockwise from seat 1.'),
          modeSeg('dealer'), diceBlock('dealer', st, full)) : null),
      wallCard(st, full, (full ? pe(st.seats[st.dealer]) : 'The dealer') + ' rolls ' + ndw + ' dice. The total picks whose wall is opened (counting counterclockwise, dealer = 1) and how many stacks to count.'),
      h('div', { class: 'card small mute' }, rii
        ? 'Rules to start: ' + (set.length === 'tonpuu' ? 'East only' : 'East + South') + ', ' + set.startPoints.toLocaleString('en-US') + ' start / ' + set.returnPoints.toLocaleString('en-US') + ' return, uma ' + set.uma.join('/') + (set.moneyPer1000 ? ', $' + set.moneyPer1000 + ' per 1,000' : ', points only') + '. Change any of it later in Settings.'
        : 'Rules to start: ' + (minPts ? 'minimum ' + minPts + ' pts' : 'no minimum') + ', cap ' + set.cap + ', ' + (!set.useMoney ? 'scored in points' : set.pay.mode === 'linear' ? '$' + set.pay.unit + ' per point' : set.pay.mode === 'doubling' ? 'doubling from $' + set.pay.base : 'custom table') + ', dealer ×' + set.dealerMult + '. Change any of it later in Settings.'),
      h('button', { class: 'btn primary big', disabled: !full, onclick: startGame }, full ? 'Start game' : 'Seat four players to start'));
  }
  function viewNoGame(tab) {
    var installed = window.matchMedia && matchMedia('(display-mode: standalone)').matches;
    var head = [h('div', { class: 'checker', 'aria-hidden': 'true' })];
    if (tab === 'history') return (ui.arch && viewArchive(ui.arch)) || (ui.player && viewPlayer(ui.player)) || h('div', { class: 'stack' }, head,
      h('div', { class: 'card stack' }, h('strong', null, 'No game yet'), h('div', { class: 'small mute' }, 'Hands, standings and exports show up here once a game is running.'),
        h('button', { class: 'btn primary', onclick: function () { ui.tab = 'table'; render(); window.scrollTo(0, 0); } }, 'Set up a game')),
      pastGamesCard());
    return h('div', { class: 'stack' }, head,
      h('h2', null, 'Player list'),
      playerListCard('Saved on this device. Rename, change emoji or remove players here. You pick them from the seats when you set up a game.'),
      h('h2', null, 'Backup'),
      backupCard(),
      h('div', { class: 'note' }, 'Game rules and scoring options are in Settings once a game has started.'));
  }
  function startGame() {
    var st = ui.setup;
    if (!st.seats.every(Boolean)) return;
    if (!st.practice) {
      st.seats.forEach(addPlayer);
      try { localStorage.setItem(LAST_KEY, JSON.stringify(st.seats)); } catch (e) { /* ignore */ }
    }
    var rules = st.rules === 'riichi' ? 'riichi' : 'hk', keep = ui.keepRules === rules ? ui.keepSettings : null;
    S = { v: 2, startedAt: Date.now(), rules: rules, players: st.seats.slice(), startDealer: st.dealer, settings: rules === 'riichi' ? E.riichi.mergeSettings(keep) : E.mergeSettings(keep), hands: [] };
    if (st.practice) S.practice = true;
    if (rules === 'hk' && st.minToWin != null) S.settings.minToWin = st.minToWin;
    ui.tab = 'table'; ui.setup = null; ui.swap = null; ui.keepSettings = null; ui.keepRules = null; save(); render(); window.scrollTo(0, 0);
  }

  /* ---------- table tab ---------- */
  function viewTable(R) {
    var st = R.state, last = null;
    for (var i = R.entries.length - 1; i >= 0; i--) if (R.entries[i].kind !== 'match') { last = i; break; }
    return h('div', { class: 'stack' },
      h('div', { class: 'status' },
        h('span', { class: 'pill' }, E.WIND_ZH[st.roundWind] + ' ' + E.WINDS[st.roundWind] + ' round'),
        h('span', { class: 'pill' }, 'Dealer: ' + nm(st.dealer)),
        st.repeats ? h('span', { class: 'pill pink' }, 'Repeat ×' + st.repeats) : null,
        st.matchNo > 1 ? h('span', { class: 'pill' }, 'Match ' + st.matchNo) : null,
        S.practice ? h('span', { class: 'pill pink' }, '🎨 Practice · not saved') : null),
      h('div', { class: 'players' }, [0, 1, 2, 3].map(function (i) {
        var seat = (i - st.dealer + 4) % 4;
        return h('div', { class: 'pc' + (seat === 0 ? ' dealer' : '') },
          seat === 0 ? h('span', { class: 'dl zh', title: 'Dealer' }, '莊') : null,
          h('div', { class: 'wind zh' }, E.WIND_ZH[seat]),
          h('div', { class: 'nm' }, nm(i)),
          h('div', { class: 'bal ' + cls(R.totals[i]) }, hkAmt(R.totals[i], true)),
          st.matchOver ? null : h('button', { class: 'pswap', 'aria-label': 'Change player at ' + E.WINDS[seat] + ' seat (' + (S.players[i] || '') + ')', onclick: function () { openSwap(i); } }, 'Change player'));
      })),
      leftNote(R),
      ui.swap && !st.matchOver ? swapCard(R) : null,
      st.matchOver ? null : wallEntry(st.dealer),
      st.matchOver
        ? h('div', { class: 'stack' },
          h('div', { class: 'banner' }, 'Match complete — four rounds played.'),
          resultsCard(S, R),
          h('button', { class: 'btn primary big', onclick: function () { S.hands.push({ id: uid(), type: 'newMatch', at: Date.now() }); save(); render(); } }, 'Start next match'),
          h('button', { class: 'btn', onclick: function () { ui.tab = 'history'; render(); window.scrollTo(0, 0); } }, 'See settle-up'))
        : h('div', { class: 'stack' },
          h('button', { class: 'btn primary big', onclick: function () { openSheet(null); } }, 'Add winning hand'),
          h('button', { class: 'btn', onclick: function () {
            S.hands.push({ id: uid(), type: 'draw', settings: E.clone(S.settings), at: Date.now() }); save(); render(); toast('Draw recorded — ' + nm(st.dealer) + ' stays dealer.');
          } }, 'Draw hand (no winner)')),
      last != null ? h('div', { class: 'card' }, h('div', { class: 'row between' },
        h('div', { class: 'grow small' }, h('span', { class: 'mute' }, 'Last hand: '), summary(R.entries[last])),
        h('button', { class: 'btn small', onclick: function () { var sw = S.hands[last] && S.hands[last].type === 'swap'; dropHand(last); ui.swap = null; save(); render(); toast(sw ? 'Player change undone.' : 'Last hand removed.'); } }, 'Undo'))) : null);
  }
  function leftNote(R) {
    var gone = (R.people || []).filter(function (p) { return p.left; });
    if (!gone.length) return null;
    return h('div', { class: 'leftnote' }, gone.map(function (p) {
      return h('div', { class: 'row between' }, h('span', { class: 'small mute' }, 'Left: ' + pe(p.name) + (p.afterHand != null ? ' (after hand ' + p.afterHand + ')' : '')), h('strong', { class: 'small ' + cls(p.total) }, hkAmt(p.total, true, true)));
    }));
  }
  function openSwap(seat) {
    if (ui.swap && ui.swap.seat === seat) { ui.swap = null; render(); return; }
    ui.swap = { seat: seat, pick: '', typed: '', pen: leavePen(S.settings), err: '' };
    render();
    setTimeout(function () { var el = document.getElementById('swapcard'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 30);
  }
  function swapCard(R) {
    var sw = ui.swap, seat = sw.seat, taken = (R.people || []).map(function (p) { return p.name.toLowerCase(); });
    var pen = Math.max(0, Number(leavePen(S.settings)) || 0), V = S.settings.useMoney ? E.pointValue(pen, S.settings) : pen;
    var chosen = sw.pick;
    function setErr(m) { sw.err = m; render(); }
    function confirm() {
      var name = sw.pick;
      if (!name) return setErr('Choose who is joining.');
      if (taken.indexOf(name.toLowerCase()) >= 0) return setErr(name + ' has already played in this game.');
      var rec = { id: uid(), type: 'swap', seat: seat, from: S.players[seat], to: name, penalty: pen, settings: E.clone(S.settings), at: Date.now() };
      S.players[seat] = name; S.hands.push(rec); ui.swap = null; save(); render();
      toast(pe(rec.from) + ' left, ' + pe(name) + ' joined' + (V ? ' · penalty ' + hkAmt(V * 3, false, true) : '') + '.');
    }
    return h('div', { class: 'card stack swapcard', id: 'swapcard' },
      h('div', { class: 'row between' }, h('strong', null, 'Change player'), h('button', { class: 'txtbtn', onclick: function () { ui.swap = null; render(); } }, 'Cancel')),
      h('div', { class: 'small' }, pe(S.players[seat]) + ' leaves the ' + E.WINDS[(seat - R.state.dealer + 4) % 4].toLowerCase() + ' seat with ' + hkAmt(R.totals[seat], true, true) + ', which is kept as their final score. The new player starts at 0 and keeps the seat’s wind and dealer turn.'),
      h('div', null, h('label', { class: 'f' }, 'Who is joining'),
        h('button', { class: 'slotpick has', id: 'swappick', type: 'button', onclick: function () {
          openPicker({ title: 'Who is joining?', taken: (R.people || []).map(function (p) { return p.name; }), takenLabel: 'Played here',
            onPick: function (name) { sw.pick = name; sw.err = ''; render(); } });
        } }, sw.pick ? pe(sw.pick) : 'Tap to choose')),
      h('div', { class: 'note', style: 'margin-top:0' }, V ? pe(S.players[seat]) + ' pays ' + hkAmt(V * 3, false, true) + ' in total; each of the other three players receives ' + hkAmt(V, false, true) + '. Change the penalty in Settings.' : 'No leaving penalty. You can set one in Settings.'),
      sw.err ? h('div', { class: 'err' }, sw.err) : null,
      h('button', { class: 'btn primary', id: 'swapgo', onclick: confirm }, chosen ? 'Swap in ' + chosen : 'Swap in player'));
  }
  function summary(en) {
    if (en.kind === 'swap') return pe(en.rec.from) + ' → ' + pe(en.rec.to);
    if (en.kind === 'draw') return 'Draw';
    if (!en.valid) return nm(en.rec.winner) + ' — needs fixing';
    return nm(en.rec.winner) + ' won ' + en.sc.total + ' pts' + (en.rec.winType === 'selfDraw' ? ' (self-draw)' : ' off ' + nm(en.rec.discarder));
  }

  /* ---------- history tab ---------- */
  /* who owes whom across everyone who played, including players who left */
  function settleList(R) {
    var ppl = R.people || [0, 1, 2, 3].map(function (i) { return { name: S.players[i], total: R.totals[i] }; });
    return { ppl: ppl, tr: E.settleUp(ppl.map(function (p) { return p.total; })) };
  }
  function swapSummary(en, sess) {
    var V = en.penaltyEach || 0, others = [0, 1, 2, 3].filter(function (i) { return i !== en.rec.seat; });
    return 'After hand ' + (en.ctx.handNo - 1) + (V ? ' · penalty ' + hkAmt(V * 3, false, true, sess) + ' (' + others.map(function (i) { return pe(en.names[i]) + ' ' + hkAmt(V, true, false, sess); }).join(', ') + ')' : ' · no penalty');
  }
  function swapRow(en, idx, R, nmF, live) {
    var lastIdx = -1; if (live) for (var k = R.entries.length - 1; k >= 0; k--) if (R.entries[k].kind !== 'match') { lastIdx = k; break; }
    return h('div', { class: 'hrow swaprow' },
      h('div', { class: 't' }, '⇄ ' + pe(en.rec.from) + ' left, ' + pe(en.rec.to) + ' joined'),
      h('div', { class: 'small mute' }, E.WINDS[en.ctx.roundWind] + ' round · ' + E.WIND_ZH[(en.rec.seat - en.ctx.dealer + 4) % 4] + ' seat' + whenSuffix(en.rec)),
      h('div', { class: 'small' }, swapSummary(en, live ? S : null)),
      live && idx === lastIdx ? h('button', { class: 'txtbtn', onclick: function () { dropHand(idx); ui.swap = null; save(); render(); toast('Player change undone.'); } }, 'Undo player change') : null);
  }
  function viewHistory(R) {
    var sl = settleList(R), tr = sl.tr, n = 0;
    var rows = R.entries.map(function (en, idx) { return { en: en, idx: idx }; }).reverse().map(function (x) {
      var en = x.en;
      if (en.kind === 'match') return h('div', { class: 'divider' }, 'Match ' + (en.ctx.matchNo + 1) + ' begins' + whenSuffix(en.rec));
      if (en.kind === 'swap') return swapRow(en, x.idx, R, nmAt, true);
      var wind = E.WINDS[en.ctx.roundWind] + ' round · dealer ' + nmAt(en, en.ctx.dealer);
      var title, sub;
      if (en.kind === 'draw') { title = 'Draw'; sub = 'No payment'; }
      else if (!en.valid) { title = nmAt(en, en.rec.winner) + ' — needs fixing'; sub = en.errors[0] || ''; }
      else {
        title = nmAt(en, en.rec.winner) + ' won ' + en.sc.total + ' pts' + (en.sc.capped ? ' (capped)' : '');
        sub = (en.rec.winType === 'selfDraw' ? 'Self-draw' : 'Off ' + nmAt(en, en.rec.discarder)) + ' · ' + en.sc.items.slice(0, 3).map(function (i) { return i.label; }).join(', ') + (en.sc.items.length > 3 ? ' +' + (en.sc.items.length - 3) : '');
      }
      return h('button', { class: 'hrow' + (en.valid ? '' : ' bad'), onclick: function () { openSheet(x.idx); } },
        h('div', { class: 't' }, title),
        h('div', { class: 'small mute' }, wind + whenSuffix(en.rec)),
        sub ? h('div', { class: 'small' }, sub) : null,
        en.kind === 'win' && en.valid ? h('div', { class: 'deltas' }, en.deltas.map(function (d, i) { return d ? h('span', { class: cls(d) }, nmAt(en, i) + ' ' + hkAmt(d, true)) : null; })) : null);
    });
    return h('div', null,
      h('h2', null, 'Settle up'),
      h('div', { class: 'card stack' },
        h('div', null, sl.ppl.map(function (p) {
          return h('div', { class: 'row between' }, h('span', null, pe(p.name) + (p.left ? ' (left)' : '')), h('strong', { class: cls(p.total) }, hkAmt(p.total, true, true)));
        })),
        tr.length ? h('div', { class: 'small' }, tr.map(function (t) { return h('div', null, pe(sl.ppl[t.from].name) + ' pays ' + pe(sl.ppl[t.to].name) + ' ' + hkAmt(t.amt, false, true)); })) : h('div', { class: 'small mute' }, 'Everyone is even.'),
        h('button', { class: 'btn small', onclick: function () { copySummary(R, tr); } }, ui.copied ? 'Copied' : 'Copy summary'),
        resToggleBtn()),
      ui.resOpen ? resultsCard(S, R) : null,
      h('h2', null, 'Hands'),
      S.startedAt ? h('div', { class: 'small mute', style: 'margin:-4px 2px 8px' }, 'Game started ' + fmtWhen(S.startedAt, true)) : null,
      R.entries.length ? groupHistory(R, rows, false) : h('div', { class: 'card mute' }, 'No hands yet. Add one from the Table tab.'),
      pastGamesCard(),
      exportCard(R));
  }
  function copySummary(R, tr) {
    var ppl = settleList(R).ppl;
    var lines = ['Mahjong tally'].concat(ppl.map(function (p) { return pe(p.name) + (p.left ? ' (left)' : '') + ': ' + hkAmt(p.total, true, true); }));
    if (tr.length) lines.push('', 'Settle up:'), tr.forEach(function (t) { lines.push(pe(ppl[t.from].name) + ' pays ' + pe(ppl[t.to].name) + ' ' + hkAmt(t.amt, false, true)); });
    var txt = lines.join('\n');
    try {
      navigator.clipboard.writeText(txt).then(function () { ui.copied = true; render(); setTimeout(function () { ui.copied = false; render(); }, 1600); },
        function () { toast('Couldn’t copy — select and copy manually.'); });
    } catch (e) { toast('Couldn’t copy on this device.'); }
  }

  /* ---------- settings tab ---------- */
  function numField(label, value, min, max, step, onch, hint) {
    return h('div', null, h('label', { class: 'f' }, label),
      h('input', { type: 'number', inputmode: 'decimal', min: min, max: max, step: step, value: value,
        onchange: function (e) { var v = parseFloat(e.target.value); if (isNaN(v)) v = value; v = Math.min(max, Math.max(min, v)); onch(v); save(); render(); } }),
      hint ? h('div', { class: 'note' }, hint) : null);
  }
  function viewSettings(R) {
    if (S.rules === 'riichi') return viewSettingsR();
    var set = S.settings, pay = set.pay;
    function mode(id, label) { return h('button', { class: pay.mode === id ? 'on' : '', onclick: function () { setMode(id); } }, label); }
    function setMode(id) {
      if (id === 'table' && !Object.keys(pay.table).length) {
        for (var p = 0; p <= set.cap; p++) pay.table[p] = E.pointValue(p, set);
      }
      pay.mode = id; save(); render();
    }
    var payFields;
    if (pay.mode === 'linear') payFields = numField('Money per point', pay.unit, 0, 1000, 0.05, function (v) { pay.unit = v; }, 'A 5-point hand is worth ' + money(5 * pay.unit, false, set.currency) + '.');
    else if (pay.mode === 'doubling') payFields = h('div', { class: 'stack' },
      numField('Value of a 1-point hand', pay.base, 0, 1000, 0.05, function (v) { pay.base = v; }),
      numField('Doubles every … points', pay.every, 1, 5, 1, function (v) { pay.every = v; }, 'Examples: 3 pts = ' + money(E.pointValue(3, set), false, set.currency) + ', 5 pts = ' + money(E.pointValue(5, set), false, set.currency) + ', ' + set.cap + ' pts = ' + money(E.pointValue(set.cap, set), false, set.currency) + '.'));
    else {
      var rows = [];
      for (var p = 0; p <= set.cap; p++) (function (p) {
        rows.push(h('div', null, h('label', { class: 'f', for: 'tb' + p }, p + (p === 1 ? ' pt' : ' pts')),
          h('input', { type: 'number', inputmode: 'decimal', id: 'tb' + p, min: 0, step: 0.05, value: pay.table[p] != null ? pay.table[p] : 0,
            onchange: function (e) { var v = parseFloat(e.target.value); pay.table[p] = isNaN(v) || v < 0 ? 0 : v; save(); } })));
      })(p);
      payFields = h('div', { class: 'stack' }, h('div', { class: 'tbl' }, rows),
        h('div', { class: 'row wrap' },
          h('button', { class: 'btn small', onclick: function () { fillTable('linear'); } }, 'Fill from linear'),
          h('button', { class: 'btn small', onclick: function () { fillTable('doubling'); } }, 'Fill from doubling')));
    }
    function fillTable(m) { for (var p = 0; p <= set.cap; p++) pay.table[p] = E.valueWith(m, p, set); save(); render(); }

    var installed = window.matchMedia && matchMedia('(display-mode: standalone)').matches;
    return h('div', { class: 'stack' },
      h('h2', null, 'Rules'),
      h('div', { class: 'card stack' },
        numField('Minimum points to win' + (set.minToWin === 0 ? ' 🐔' : ''), set.minToWin, 0, 30, 1, function (v) { set.minToWin = v; }, 'Hands below this can’t be declared. Seven flowers always wins.'),
        numField('Point cap (limit)', set.cap, 1, 30, 1, function (v) { set.cap = v; }, 'Hands worth more are paid as this many points.'),
        h('div', { class: 'switch' },
          h('input', { type: 'checkbox', id: 'gip', checked: set.groupIncludesPungs, onchange: function (e) { set.groupIncludesPungs = e.target.checked; save(); render(); } }),
          h('label', { for: 'gip' }, 'Wind and dragon group hands already include their pung points'))),
      h('h2', null, 'Payment'),
      h('div', { class: 'card stack' },
        switchRow('usemoney', 'Track money as well as points', !!set.useMoney, function (v) { set.useMoney = v; }),
        set.useMoney ? h('div', { class: 'stack' }, h('div', { class: 'seg' }, mode('linear', 'Linear'), mode('doubling', 'Doubling'), mode('table', 'Custom table')), payFields) : h('div', { class: 'note', style: 'margin-top:0' }, 'Balances are kept in points: the winner collects the hand’s points. Turn this on to pay by money instead; it applies to every hand in this game.'),
        numField('Dealer multiplier', set.dealerMult, 1, 4, 0.5, function (v) { set.dealerMult = v; }, 'The dealer pays and collects this many times the normal amount.'),
        numField('Leaving penalty', leavePen(set), 0, 30, 0.5, function (v) { set.leavePenalty = v; }, 'Points a player pays each of the other three when they are swapped out mid-game (' + hkAmt(leavePen(set) * 3, false, true) + ' in total). You can change it for each swap. Set 0 for no penalty.'),
        h('div', { class: 'note' }, 'Self-drawn: all three pay. Discard: the discarder pays. New rules apply to new hands; past hands keep the rules they were played under.')),
      settingsTail());
  }

  function settingsTail() {
    var installed = window.matchMedia && matchMedia('(display-mode: standalone)').matches;
    return [
      h('h2', null, 'Players'),
      h('div', { class: 'card stack' }, [0, 1, 2, 3].map(function (i) {
        return h('div', null, h('label', { class: 'f', for: 'rn' + i }, 'Seat ' + (i + 1)),
          h('input', { type: 'text', id: 'rn' + i, maxlength: 16, value: S.players[i], onchange: function (e) { S.players[i] = e.target.value.trim() || 'Player ' + (i + 1); save(); render(); } }));
      })),
      h('h2', null, 'Player list'),
      playerListCard('Saved on this device. Rename, change emoji or remove players here. You pick them from the seats when you start a new game.'),
      h('h2', null, 'Screen'),
      wakeCard(),
      h('h2', null, 'Backup'),
      backupCard(),
      h('h2', null, 'Game'),
      h('div', { class: 'card stack' },
        ui.confirm === 'reset'
          ? h('div', { class: 'stack' }, h('div', { class: 'err' }, (S.practice ? 'Discard this practice game and go back to setup?' : S.hands.length ? 'Save this game to Past games and start a new one?' : 'Start a new game?')),
            h('div', { class: 'row' },
              h('button', { class: 'btn danger', onclick: doReset }, S.practice ? 'Yes, discard' : 'Yes, start new game'),
              h('button', { class: 'btn', onclick: function () { ui.confirm = null; render(); } }, 'Cancel')))
          : h('button', { class: 'btn danger', onclick: function () { ui.confirm = 'reset'; render(); } }, S.practice ? 'End practice game' : 'New game'),
        S.practice ? h('div', { class: 'note', style: 'margin-top:0' }, 'This is a practice game. Nothing is saved: no history, no Past games, and your player list is untouched. Closing the app discards it.') : null)
    ];
  }

  /* ---------- hand sheet ---------- */
  function openSheet(idx) {
    if (S.rules === 'riichi') return openSheetR(idx);
    var R = replayAny();
    if (idx == null) {
      if (R.state.matchOver) { toast('Match complete — start the next match first.'); return; }
      ui.sheet = { mode: 'new', ctx: R.state, confirmDelete: false, draft: { type: 'win', winner: null, winType: 'discard', discarder: null, input: E.blankInput(), settings: E.clone(S.settings) } };
    } else {
      var en = R.entries[idx];
      var d = Object.assign({ type: 'win', winner: null, winType: 'discard', discarder: null, input: E.blankInput() }, E.clone(en.rec));
      ui.sheet = { mode: 'edit', idx: idx, ctx: en.ctx, names: en.names, confirmDelete: false, draft: d };
    }
    renderSheet();
  }
  function closeSheet() {
    ui.sheet = null;
    var el = document.getElementById('sheet'); if (el) el.remove();
    render();
  }
  function snm(i) { var n = ui.sheet && ui.sheet.names ? ui.sheet.names[i] : null; return n ? pe(n) : nm(i); }
  function score() { var s = ui.sheet; return E.scoreHand(s.draft, s.ctx, s.draft.settings); }
  function blockedReason(mutate) {
    var s = ui.sheet, base = E.scoreHand(s.draft, s.ctx, s.draft.settings).errors;
    var t = E.clone(s.draft); mutate(t);
    var e = E.scoreHand(t, s.ctx, t.settings).errors.filter(function (x) { return base.indexOf(x) < 0 && !/^(Pick|Needs at least)/.test(x); });
    return e[0] || null;
  }
  function upd(fn) { fn(ui.sheet.draft); renderSheet(); }

  function renderSheet() {
    if (S.rules === 'riichi') return renderSheetR();
    var s = ui.sheet; if (!s) return;
    var d = s.draft, ctx = s.ctx, inp = d.input, sc = d.type === 'win' ? score() : null;
    var old = document.getElementById('sheet'), body = old && old.querySelector('.sheet-b'), top = body ? body.scrollTop : 0;
    var seatIdx = d.winner == null ? null : (d.winner - ctx.dealer + 4) % 4;

    function seg(opts, cur, on) {
      return h('div', { class: 'seg' }, opts.map(function (o) {
        return h('button', { class: cur === o.id ? 'on' : '', onclick: function () { on(o.id); } }, o.label, o.sub ? h('span', { class: 'sub' }, o.sub) : null);
      }));
    }
    function section(title, pts, kids) { return h('div', { class: 'sec' }, h('h3', null, title, pts ? h('span', { class: 'pts' }, pts) : null), kids); }
    function chip(id, on, reason, onclick) {
      var it = E.ITEMS[id];
      return h('button', { class: 'chip' + (on ? ' on' : '') + (reason && !on ? ' dim' : ''), 'aria-pressed': on ? 'true' : 'false',
        onclick: function () { if (!on && reason) toast(reason); else onclick(); } },
        it.label, h('span', { class: 'sub' }, it.pts + ' pt' + (it.pts === 1 ? '' : 's')));
    }

    var kids = [];
    kids.push(seg([{ id: 'win', label: 'Someone won' }, { id: 'draw', label: 'Draw' }], d.type, function (v) { upd(function (x) { x.type = v; }); }));

    if (d.type === 'draw') {
      kids.push(h('div', { class: 'card sec' }, 'Drawn hands pay nothing and the dealer stays.'));
    } else {
      kids.push(section('Winner', null, h('div', { class: 'seg' }, [0, 1, 2, 3].map(function (i) {
        var seat = (i - ctx.dealer + 4) % 4;
        return h('button', { class: d.winner === i ? 'on' : '', onclick: function () { upd(function (x) { x.winner = i; if (x.discarder === i) x.discarder = null; }); } },
          snm(i), h('span', { class: 'sub zh' }, E.WIND_ZH[seat] + (seat === 0 ? ' · 莊 dealer' : '')));
      }))));
      kids.push(section('How', null, seg([{ id: 'discard', label: 'Off a discard' }, { id: 'selfDraw', label: 'Self-draw' }], d.winType, function (v) {
        upd(function (x) {
          x.winType = v;
          if (v === 'selfDraw') { x.discarder = null; x.input.win.lastDiscard = false; x.input.win.robbingKong = false; x.input.specials = x.input.specials.filter(function (i) { return i !== 'earth'; }); }
          else { x.input.win.lastTile = false; x.input.win.kongReplacement = false; x.input.specials = x.input.specials.filter(function (i) { return i !== 'heaven'; }); }
        });
      })));
      if (d.winType === 'discard') {
        kids.push(section('Who discarded?', null, h('div', { class: 'seg' }, [0, 1, 2, 3].filter(function (i) { return i !== d.winner; }).map(function (i) {
          return h('button', { class: d.discarder === i ? 'on' : '', onclick: function () { upd(function (x) { x.discarder = i; }); } }, snm(i));
        }))));
      }

      kids.push(section('Suits', null, seg([
        { id: 'mixed', label: 'Mixed suits', sub: '+0' }, { id: 'mixedOne', label: 'Mixed one suit', sub: '+3' }, { id: 'pureOne', label: 'Pure one suit', sub: '+7' }
      ], inp.suit, function (v) { upd(function (x) { x.input.suit = v; }); })));
      kids.push(section('Sets', null, seg([
        { id: 'mixed', label: 'Chows & pungs', sub: '+0' }, { id: 'chow', label: 'All chow', sub: '+1' }, { id: 'pung', label: 'All pung', sub: '+3' }
      ], inp.sets, function (v) { upd(function (x) { x.input.sets = v; }); })));

      // honors
      var wc = inp.windPungs.filter(Boolean).length, dc = inp.dragonPungs.filter(Boolean).length;
      function fixPair(x) {
        var w = x.input.windPungs.filter(Boolean).length, g = x.input.dragonPungs.filter(Boolean).length;
        if ((x.input.pairHonor === 'wind' && w !== 3) || (x.input.pairHonor === 'dragon' && g !== 2)) x.input.pairHonor = 'none';
      }
      kids.push(section('Honor pungs or kongs', 'tap each one you have', [
        h('div', { class: 'tiles' }, E.WINDS.map(function (w, i) {
          var tags = [];
          if (seatIdx === i) tags.push('seat'); if (ctx.roundWind === i) tags.push('round');
          return h('button', { class: 'tile' + (inp.windPungs[i] ? ' on' : ''), 'aria-pressed': inp.windPungs[i] ? 'true' : 'false',
            onclick: function () { upd(function (x) { x.input.windPungs[i] = !x.input.windPungs[i]; fixPair(x); }); } },
            tags.length ? h('span', { class: 'tag' }, tags.join(' + ')) : null,
            h('span', { class: 'big zh' }, E.WIND_ZH[i]), h('span', { class: 'sub' }, w));
        })),
        h('div', { class: 'tiles', style: 'margin-top:6px' }, E.DRAGONS.map(function (g, i) {
          return h('button', { class: 'tile' + (inp.dragonPungs[i] ? ' on' : ''), 'aria-pressed': inp.dragonPungs[i] ? 'true' : 'false',
            onclick: function () { upd(function (x) { x.input.dragonPungs[i] = !x.input.dragonPungs[i]; fixPair(x); }); } },
            h('span', { class: 'big zh dr' + i }, E.DRAGON_ZH[i]), h('span', { class: 'sub' }, g));
        })),
        (wc === 3 || dc === 2) ? h('div', { class: 'card', style: 'margin-top:8px' },
          h('div', { class: 'small', style: 'margin-bottom:6px' }, wc === 3 ? 'Is your pair also a wind? (makes Minor winds)' : 'Is your pair also a dragon? (makes Minor dragons)'),
          seg([{ id: 'no', label: 'No' }, { id: 'yes', label: 'Yes' }], inp.pairHonor === 'none' ? 'no' : 'yes', function (v) {
            upd(function (x) { x.input.pairHonor = v === 'yes' ? (wc === 3 ? 'wind' : 'dragon') : 'none'; });
          })) : null
      ]));

      // flowers
      var fcount = inp.flowers.filter(Boolean).length;
      kids.push(section('Flowers', seatIdx == null ? 'pick the winner to see their flower' : 'pink outline = your correct flower', [
        E.FLOWER_ROWS.map(function (row, t) {
          return h('div', { class: 'tiles', style: t ? 'margin-top:6px' : '' }, row.tiles.map(function (name, i) {
            var k = t * 4 + i;
            return h('button', { class: 'tile' + (inp.flowers[k] ? ' on' : '') + (seatIdx === i ? ' mine' : ''), 'aria-pressed': inp.flowers[k] ? 'true' : 'false',
              onclick: function () { upd(function (x) { x.input.flowers[k] = !x.input.flowers[k]; if (x.input.flowers.filter(Boolean).length < 7) x.input.sevenFlowers = false; }); } },
              h('span', { class: 'num' }, String(i + 1)),
              h('span', { class: 'big zh' }, row.zh[i]), h('span', { class: 'sub' }, name));
          }));
        }),
        fcount >= 7 ? h('div', { class: 'switch', style: 'margin-top:10px' },
          h('input', { type: 'checkbox', id: 'sf', checked: inp.sevenFlowers, onchange: function (e) { var v = e.target.checked; upd(function (x) { x.input.sevenFlowers = v; }); } }),
          h('label', { for: 'sf' }, 'Win by seven flowers (instant win' + (fcount === 8 ? ', eighth as replacement = 8 pts' : ', 3 pts') + ')')) : null
      ]));

      if (!inp.sevenFlowers) {
        kids.push(h('div', { class: 'sec gold' }, h('h3', null, '🌟 Special hands ✨', h('span', { class: 'pts' }, 'limit hands')), h('div', { class: 'chips' }, E.SPECIALS.map(function (id) {
          var on = inp.specials.indexOf(id) >= 0;
          return chip(id, on, on ? null : blockedReason(function (t) { t.input.specials.push(id); }), function () {
            upd(function (x) { var a = x.input.specials, k = a.indexOf(id); if (k >= 0) a.splice(k, 1); else a.push(id); });
          });
        }))));
        kids.push(section('Win conditions', null, h('div', { class: 'chips' }, E.WIN_FLAGS.map(function (id) {
          var on = !!inp.win[id];
          return chip(id, on, on ? null : blockedReason(function (t) { t.input.win[id] = true; }), function () { upd(function (x) { x.input.win[id] = !x.input.win[id]; }); });
        }))));
      } else kids.push(h('div', { class: 'card sec small mute' }, 'Seven flowers wins on its own — the rest of the hand doesn’t count.'));
    }

    if (s.mode === 'edit' && JSON.stringify(d.settings) !== JSON.stringify(S.settings)) {
      kids.push(h('div', { class: 'card sec small' }, 'This hand uses the rules it was played under. ',
        h('button', { class: 'btn small', onclick: function () { upd(function (x) { x.settings = E.clone(S.settings); }); } }, 'Re-score with current rules')));
    }

    // footer
    var foot = [];
    var pay = sc && sc.valid ? E.settle(d, sc.total, ctx, Object.assign({}, d.settings, { useMoney: !!S.settings.useMoney })) : null;
    if (d.type === 'draw') foot.push(h('div', { class: 'small mute' }, 'No payment · dealer stays'));
    else {
      foot.push(h('div', { class: 'row between' },
        h('div', null, h('span', { class: 'tot' }, sc.total + ' pt' + (sc.total === 1 ? '' : 's')), sc.capped ? h('span', { class: 'small mute' }, ' capped from ' + sc.sum) : null),
        pay ? h('div', { class: 'small', style: 'text-align:right' }, (S.settings.useMoney ? 'Hand value ' : 'Pays '), h('strong', null, hkAmt(pay.value, false, !S.settings.useMoney))) : null));
      if (sc.items.length) foot.push(h('div', { class: 'small mute clip' }, sc.items.map(function (i) { return i.label + ' ' + i.pts; }).join(' · ')));
      sc.errors.slice(0, 2).forEach(function (m) { foot.push(h('div', { class: 'err', role: 'alert' }, m)); });
      if (!sc.errors.length) sc.notes.forEach(function (m) { foot.push(h('div', { class: 'note' }, m)); });
      if (pay) foot.push(h('div', { class: 'deltas' }, pay.deltas.map(function (v, i) { return v ? h('span', { class: cls(v) }, snm(i) + ' ' + hkAmt(v, true)) : null; })));
    }
    var canSave = d.type === 'draw' || (sc && sc.valid);
    foot.push(h('div', { class: 'row', style: 'margin-top:10px' },
      h('button', { class: 'btn primary grow', disabled: !canSave, onclick: saveSheet }, s.mode === 'edit' ? 'Save changes' : 'Save hand'),
      s.mode === 'edit' ? (s.confirmDelete
        ? h('button', { class: 'btn danger', onclick: function () { S.hands.splice(s.idx, 1); save(); closeSheet(); toast('Hand deleted.'); } }, 'Confirm delete')
        : h('button', { class: 'btn danger', onclick: function () { s.confirmDelete = true; renderSheet(); } }, 'Delete')) : null));

    var sheet = h('div', { class: 'sheet', id: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Hand' },
      h('div', { class: 'sheet-h' },
        h('button', { class: 'btn small', onclick: closeSheet }, 'Cancel'),
        h('strong', null, s.mode === 'edit' ? 'Edit hand ' + (s.ctx.handNo) : 'Hand ' + ctx.handNo + ' · ' + E.WINDS[ctx.roundWind] + ' round'),
        h('span', { class: 'small mute' }, 'Dealer: ' + snm(ctx.dealer))),
      h('div', { class: 'sheet-b' }, kids),
      h('div', { class: 'sheet-f' }, h('div', { class: 'in' }, foot)));
    if (old) old.replaceWith(sheet); else document.body.append(sheet);
    var nb = sheet.querySelector('.sheet-b'); if (nb) nb.scrollTop = top;
  }

  function saveSheet() {
    if (S.rules === 'riichi') return saveSheetR();
    var s = ui.sheet, d = s.draft, rec;
    if (d.type === 'draw') rec = { id: d.id || uid(), type: 'draw', settings: d.settings };
    else {
      if (!score().valid) return;
      rec = { id: d.id || uid(), type: 'win', winner: d.winner, winType: d.winType, discarder: d.winType === 'discard' ? d.discarder : null, input: d.input, settings: d.settings };
    }
    rec.at = (s.mode === 'edit' && S.hands[s.idx] && S.hands[s.idx].at) || Date.now();
    if (s.mode === 'edit') S.hands[s.idx] = rec; else S.hands.push(rec);
    save();
    var R = replayAny(), en = R.entries[s.mode === 'edit' ? s.idx : R.entries.length - 1];
    var msg = rec.type === 'draw' ? 'Draw recorded.' : nm(rec.winner) + ' won ' + en.sc.total + ' pts.';
    closeSheet(); toast(msg);
  }

  /* ================= RIICHI ================= */
  var RI = E.riichi;
  function pf(n, signed) { var a = Math.abs(Math.round(n)).toLocaleString('en-US'); return (n < 0 ? '−' : (signed && n > 0 ? '+' : '')) + a; }
  function roundLabel(c) { return RI.WINDS[c.roundWind] + ' ' + (c.rotation + 1); }
  function handName(sc) { return sc.limit ? sc.limit : sc.han + ' han ' + sc.fu + ' fu'; }
  function fmtScore(v) { return (v < 0 ? '−' : '+') + Math.abs(v).toFixed(1); }
  function doReset() {
    var saved = archiveCurrent();
    ui.keepSettings = E.clone(S.settings); ui.keepRules = S.rules;
    var prac = !!S.practice;
    ui.setup = { seats: prac ? (lastSeats() || ['', '', '', '']) : S.players.slice(), dealer: prac ? 0 : S.startDealer, roll: null, rules: S.rules };
    S = null; if (!prac) { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } }
    ui.confirm = null; ui.tab = 'table'; ui.arch = null; ui.player = null; render(); window.scrollTo(0, 0);
    if (saved) toast('Game saved to Past games.'); else if (prac) toast('Practice game discarded.');
  }
  function stepper(val, min, max, on, label) {
    return h('div', { class: 'step' },
      h('button', { class: 'btn small', 'aria-label': 'Decrease ' + (label || ''), disabled: val <= min, onclick: function () { on(val - 1); } }, '−'),
      h('span', { class: 'sv', 'aria-live': 'polite' }, String(val)),
      h('button', { class: 'btn small', 'aria-label': 'Increase ' + (label || ''), disabled: val >= max, onclick: function () { on(val + 1); } }, '+'));
  }
  function switchRow(id, label, checked, onch) {
    return h('div', { class: 'switch' }, h('input', { type: 'checkbox', id: id, checked: checked, onchange: function (e) { onch(e.target.checked); save(); render(); } }), h('label', { for: id }, label));
  }

  /* ----- point sticks ----- */
  var STICK_DEFS = [[10000, 'r1'], [5000, 'r5'], [1000, 'k1'], [100, 'k8']];
  var STICK_DEFS_COLORED = [[10000], [5000], [1000], [500], [100]];
  var STICK_STYLE_KEY = 'faantally.stickstyle.v1';
  var stickStyle = (function () { try { return localStorage.getItem(STICK_STYLE_KEY) === 'colored' ? 'colored' : 'classic'; } catch (e) { return 'classic'; } })();
  function setStickStyle(v) { stickStyle = v; try { localStorage.setItem(STICK_STYLE_KEY, v); } catch (e) { /* ignore */ } render(); }
  function stickValues() { return stickStyle === 'colored' ? [10000, 5000, 1000, 500, 100] : [10000, 5000, 1000, 100]; }
  function stickSvg(v) { return stickStyle === 'colored' ? coloredStickSvg(v) : classicStickSvg(v); }
  /* Colored set: red 10,000 (nine dots), yellow 5,000 (five like a die), blue 1,000 (one dot), green 500 (five in a row), white 100 (eight dots) */
  var STICK_COLORS = { 10000: ['#d6232b', '#9f151b'], 5000: ['#f2c317', '#b98f06'], 1000: ['#1f55d0', '#143a94'], 500: ['#35b36b', '#22804a'], 100: ['#f7f7f4', '#a9a9a0'] };
  function coloredStickSvg(v) {
    var c = STICK_COLORS[v] || STICK_COLORS[100], white = v === 100, dot = white ? '#222' : '#fff', d = '', i;
    function dt(x, y, r) { d += '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + dot + '"/>'; }
    if (v === 10000) {
      dt(20, 5.5, 1.9); dt(24.6, 5.5, 1.2); dt(27.6, 3.8, 1.2); dt(28.3, 7.2, 1.2); dt(32.1, 5.5, 1.5);
      dt(35.7, 3.8, 1.2); dt(36.6, 7.2, 1.2); dt(39.6, 5.5, 1.2); dt(44, 5.5, 1.9);
    } else if (v === 5000) {
      dt(28.6, 3.3, 1.15); dt(35.4, 3.3, 1.15); dt(32, 5.5, 1.3); dt(28.6, 7.7, 1.15); dt(35.4, 7.7, 1.15);
    } else if (v === 1000) dt(32, 5.5, 1.8);
    else if (v === 500) for (i = 0; i < 5; i++) dt(32 + (i - 2) * 4.4, 5.5, 1.25);
    else for (i = 0; i < 4; i++) { dt(32 + (i - 1.5) * 3.8, 3.7, 1.15); dt(32 + (i - 1.5) * 3.8, 7.3, 1.15); }
    var ink = white ? '#555' : '#fff';
    return '<svg viewBox="0 0 64 11" width="60" height="10.3" aria-hidden="true"><rect x=".5" y=".5" width="63" height="10" rx="2.6" fill="' + c[0] + '" stroke="' + c[1] + '" stroke-width=".8"/>'
      + (white ? '' : '<rect x="1.6" y="1.2" width="60.8" height="2.4" rx="1.2" fill="#fff" opacity=".2"/>')
      + '<path d="M8.6 3.7 6.3 5.5 8.6 7.3M55.4 3.7 57.7 5.5 55.4 7.3" fill="none" stroke="' + ink + '" stroke-width=".9" stroke-linecap="round" stroke-linejoin="round"/>' + d + '</svg>';
  }
  function classicStickSvg(v) {
    var dots = '', i;
    if (v === 100) for (i = 0; i < 8; i++) dots += '<circle cx="' + (5 + i * 4.3) + '" cy="5" r="1" fill="#555"/>';
    else if (v === 1000) dots = '<circle cx="19" cy="5" r="2.3" fill="#1d1d1d"/>';
    else if (v === 5000) for (i = 0; i < 5; i++) dots += '<circle cx="' + (6 + i * 4.7) + '" cy="5" r="1.5" fill="#d3202f"/>';
    else dots = '<circle cx="19" cy="5" r="3" fill="#d3202f"/><circle cx="19" cy="5" r="3.6" fill="none" stroke="#d3202f" stroke-width=".5"/>';
    return '<svg viewBox="0 0 38 10" width="40" height="10.5" aria-hidden="true"><rect x=".5" y=".5" width="37" height="9" rx="2.5" fill="#fffdf6" stroke="#9a9a8a" stroke-width="1"/>' + dots + '</svg>';
  }
  function sticksFor(points) {
    var left = Math.max(0, Math.floor(points / 100) * 100), out = [];
    (stickStyle === 'colored' ? STICK_DEFS_COLORED : STICK_DEFS).forEach(function (d) { var n = Math.floor(left / d[0]); left -= n * d[0]; for (var i = 0; i < n; i++) out.push(d[0]); });
    return out;
  }
  function sticksEl(points, label) {
    var list = sticksFor(points), el = h('div', { class: 'sticks', role: 'img', 'aria-label': label || (points.toLocaleString('en-US') + ' points in sticks') });
    el.innerHTML = list.map(function (v) { return '<span class="stick">' + stickSvg(v) + '</span>'; }).join('');
    return el;
  }
  function stickStyleControl() {
    function b(val, label) { return h('button', { class: stickStyle === val ? 'on' : '', 'aria-pressed': stickStyle === val ? 'true' : 'false', onclick: function () { setStickStyle(val); } }, label); }
    return h('div', { class: 'stack' },
      h('div', { class: 'small mute' }, 'Stick style'),
      h('div', { class: 'seg two', role: 'group', 'aria-label': 'Stick style' }, b('classic', 'Classic'), b('colored', 'Colored set')),
      stickLegend());
  }
  function stickLegend() {
    var el = h('div', { class: 'legend small mute' });
    el.innerHTML = stickValues().map(function (v) { return '<span class="lg">' + stickSvg(v) + ' ' + v.toLocaleString('en-US') + '</span>'; }).join('');
    return el;
  }
  function centerSticks(st) {
    if (!st.pot && !st.honba) return null;
    var G = S.settings, pot = [], hon = [];
    for (var i = 0; i < st.pot; i++) pot.push(G.riichiStick || 1000);
    for (var j = 0; j < st.honba; j++) hon.push(100);
    var wrap = h('div', { class: 'card stack' });
    function line(title, vals, note) {
      var box = h('div', { class: 'sticks' });
      box.innerHTML = vals.map(function (v) { return '<span class="stick">' + stickSvg(v === 100 || v === 1000 ? v : 1000) + '</span>'; }).join('');
      return h('div', null, h('div', { class: 'row between' }, h('strong', { class: 'small' }, title), h('span', { class: 'small mute' }, note)), box);
    }
    if (st.pot) wrap.append(line('Riichi sticks on the table', pot, st.pot + ' × ' + (G.riichiStick || 1000).toLocaleString('en-US') + ' = ' + (st.pot * (G.riichiStick || 1000)).toLocaleString('en-US')));
    if (st.honba) wrap.append(line('Honba counters', hon, st.honba + ' × ' + (G.honbaValue || 300) + ' per hand'));
    return wrap;
  }

  /* ----- table ----- */
  function headerR(R) {
    var st = R.state;
    return h('div', { class: 'hdrwrap' },
      h('div', { class: 'hdr' }, h('small', null, roundLabel(st) + (st.honba ? ' · ' + st.honba + ' honba' : ''))),
      h('div', { class: 'checker', 'aria-hidden': 'true' }),
      dragon('mini', true, function () { openCheat('riichi'); }));
  }
  function summaryR(en) {
    if (en.kind === 'draw') return en.rec.drawType === 'abortive' ? 'Abortive draw' : 'Draw';
    if (!en.valid) return nm(en.rec.winner) + ' — needs fixing';
    return nm(en.rec.winner) + ' won ' + handName(en.sc) + (en.rec.winType === 'selfDraw' ? ' (tsumo)' : ' off ' + nm(en.rec.discarder));
  }
  function viewTableR(R) {
    var st = R.state, G = S.settings, last = null;
    for (var i = R.entries.length - 1; i >= 0; i--) if (R.entries[i].kind !== 'end') { last = i; break; }
    return h('div', { class: 'stack' },
      h('div', { class: 'status' },
        h('span', { class: 'pill' }, E.WIND_ZH[st.roundWind] + ' ' + roundLabel(st)),
        h('span', { class: 'pill' }, 'Dealer: ' + nm(st.dealer)),
        st.honba ? h('span', { class: 'pill pink' }, st.honba + ' honba') : null,
        st.pot ? h('span', { class: 'pill pink' }, st.pot + ' riichi stick' + (st.pot === 1 ? '' : 's')) : null,
        S.practice ? h('span', { class: 'pill pink' }, '🎨 Practice · not saved') : null),
      h('div', { class: 'players' }, [0, 1, 2, 3].map(function (i) {
        var seat = (i - st.dealer + 4) % 4, diff = R.totals[i] - G.startPoints;
        return h('div', { class: 'pc' + (seat === 0 ? ' dealer' : '') },
          seat === 0 ? h('span', { class: 'dl zh', title: 'Dealer' }, '莊') : null,
          h('div', { class: 'wind zh' }, E.WIND_ZH[seat]),
          h('div', { class: 'nm' }, nm(i)),
          h('div', { class: 'bal' }, pf(R.totals[i])),
          h('div', { class: 'small ' + cls(diff) }, pf(diff, true)),
          S.sticks === false ? null : (R.totals[i] > 0 ? sticksEl(R.totals[i]) : h('div', { class: 'small neg', style: 'margin-top:6px' }, 'Out of points')));
      })),
      S.sticks === false ? null : centerSticks(st),
      S.sticks === false ? null : stickLegend(),
      st.matchOver ? null : wallEntry(st.dealer),
      st.matchOver
        ? h('div', { class: 'stack' },
          h('div', { class: 'banner' }, 'Game over.'),
          resultsCard(S, R),
          h('button', { class: 'btn primary big', onclick: function () { ui.tab = 'history'; render(); window.scrollTo(0, 0); } }, 'See final standings'),
          ui.confirm === 'reset'
            ? h('div', { class: 'card stack' }, h('div', { class: 'err' }, S.practice ? 'Discard this practice game and go back to setup?' : 'Save this game to Past games and start a new one?'),
              h('div', { class: 'row' }, h('button', { class: 'btn danger', onclick: doReset }, S.practice ? 'Yes, discard' : 'Yes, start new game'), h('button', { class: 'btn', onclick: function () { ui.confirm = null; render(); } }, 'Cancel')))
            : h('button', { class: 'btn', onclick: function () { ui.confirm = 'reset'; render(); } }, S.practice ? 'Back to setup' : 'Start a new game'))
        : h('div', { class: 'stack' },
          h('button', { class: 'btn primary big', onclick: function () { openSheet(null); } }, 'Add hand'),
          ui.confirm === 'end'
            ? h('div', { class: 'card stack' }, h('div', { class: 'err' }, 'End the game now and go to final standings?'),
              h('div', { class: 'row' },
                h('button', { class: 'btn danger', onclick: function () { S.hands.push({ id: uid(), type: 'end', at: Date.now() }); ui.confirm = null; save(); render(); } }, 'Yes, end game'),
                h('button', { class: 'btn', onclick: function () { ui.confirm = null; render(); } }, 'Cancel')))
            : h('button', { class: 'btn', onclick: function () { ui.confirm = 'end'; render(); } }, 'End game now')),
      last != null ? h('div', { class: 'card' }, h('div', { class: 'row between' },
        h('div', { class: 'grow small' }, h('span', { class: 'mute' }, 'Last hand: '), summaryR(R.entries[last])),
        st.matchOver && R.entries[R.entries.length - 1].kind === 'end' ? null : h('button', { class: 'btn small', onclick: function () { S.hands.splice(last, 1); save(); render(); toast('Last hand removed.'); } }, 'Undo'))) : null,
      R.entries.length && R.entries[R.entries.length - 1].kind === 'end' ? h('button', { class: 'btn small', onclick: function () { S.hands.pop(); save(); render(); toast('Game reopened.'); } }, 'Reopen game') : null);
  }

  /* ----- history ----- */
  function viewHistoryR(R) {
    var G = S.settings, fs = RI.finalScores(R.totals, S, R.state.pot), order = fs.slice().sort(function (a, b) { return a.rank - b.rank; });
    var tr = G.moneyPer1000 ? E.settleUp(fs.map(function (f) { return f.money; })) : [];
    var rows = R.entries.map(function (en, idx) { return { en: en, idx: idx }; }).reverse().map(function (x) {
      var en = x.en;
      if (en.kind === 'end') return h('div', { class: 'divider' }, 'Game ended' + whenSuffix(en.rec));
      var title, sub = '';
      if (en.kind === 'draw') { title = en.rec.drawType === 'abortive' ? 'Abortive draw' : 'Draw'; sub = en.rec.drawType === 'abortive' ? 'No payment' : (en.rec.tenpai || []).filter(Boolean).length + ' tenpai'; }
      else if (!en.valid) { title = nm(en.rec.winner) + ' — needs fixing'; sub = en.errors[0] || ''; }
      else {
        title = nm(en.rec.winner) + ' won · ' + handName(en.sc);
        sub = (en.rec.winType === 'selfDraw' ? 'Tsumo' : 'Ron off ' + nm(en.rec.discarder)) + ' · ' + en.sc.yaku.slice(0, 3).map(function (y) { return y.label; }).join(', ') + (en.sc.yaku.length > 3 ? ' +' + (en.sc.yaku.length - 3) : '') + (en.sc.dora ? ' · dora ' + en.sc.dora : '');
      }
      return h('button', { class: 'hrow' + (en.valid ? '' : ' bad'), onclick: function () { openSheet(x.idx); } },
        h('div', { class: 't' }, title),
        h('div', { class: 'small mute' }, roundLabel(en.ctx) + (en.ctx.honba ? ' · ' + en.ctx.honba + ' honba' : '') + ' · dealer ' + nm(en.ctx.dealer) + whenSuffix(en.rec)),
        sub ? h('div', { class: 'small' }, sub) : null,
        en.valid ? h('div', { class: 'deltas' }, en.deltas.map(function (d, i) { return d ? h('span', { class: cls(d) }, nm(i) + ' ' + pf(d, true)) : null; })) : null);
    });
    return h('div', null,
      h('h2', null, R.state.matchOver ? 'Final standings' : 'Standings'),
      h('div', { class: 'card stack' },
        order.map(function (f) {
          return h('div', { class: 'row between' },
            h('span', null, f.rank + '. ' + nm(f.idx)),
            h('span', { class: 'small' }, h('strong', null, pf(f.points)), ' pts · ' + fmtScore(f.score) + (G.moneyPer1000 ? ' · ' : ''), G.moneyPer1000 ? h('strong', { class: cls(f.money) }, money(f.money, true, G.currency)) : null));
        }),
        h('div', { class: 'note' }, 'Score = (points − ' + pf(G.returnPoints) + ') ÷ 1,000 + uma' + (G.returnPoints > G.startPoints ? ' + oka for 1st' : '') + '.' + (R.state.pot && G.leftoverSticksToTop ? ' ' + R.state.pot + ' stick(s) on the table go to 1st.' : '')),
        tr.length ? h('div', { class: 'small' }, tr.map(function (t) { return h('div', null, nm(t.from) + ' pays ' + nm(t.to) + ' ' + money(t.amt, false, G.currency)); })) : null,
        h('button', { class: 'btn small', onclick: function () { copySummaryR(order, tr); } }, ui.copied ? 'Copied' : 'Copy summary'),
        resToggleBtn()),
      ui.resOpen ? resultsCard(S, R) : null,
      h('h2', null, 'Hands'),
      S.startedAt ? h('div', { class: 'small mute', style: 'margin:-4px 2px 8px' }, 'Game started ' + fmtWhen(S.startedAt, true)) : null,
      R.entries.length ? groupHistory(R, rows, true) : h('div', { class: 'card mute' }, 'No hands yet. Add one from the Table tab.'),
      pastGamesCard(),
      exportCard(R));
  }
  function copySummaryR(order, tr) {
    var G = S.settings;
    var lines = ['Riichi result'].concat(order.map(function (f) { return f.rank + '. ' + nm(f.idx) + ' ' + pf(f.points) + ' (' + fmtScore(f.score) + (G.moneyPer1000 ? ', ' + money(f.money, true, G.currency) : '') + ')'; }));
    if (tr.length) { lines.push('', 'Settle up:'); tr.forEach(function (t) { lines.push(nm(t.from) + ' pays ' + nm(t.to) + ' ' + money(t.amt, false, G.currency)); }); }
    try {
      navigator.clipboard.writeText(lines.join('\n')).then(function () { ui.copied = true; render(); setTimeout(function () { ui.copied = false; render(); }, 1600); },
        function () { toast('Couldn’t copy — select and copy manually.'); });
    } catch (e) { toast('Couldn’t copy on this device.'); }
  }

  /* ----- settings ----- */
  function viewSettingsR() {
    var G = S.settings;
    var umaRow = [0, 1, 2, 3].map(function (i) {
      return h('div', null, h('label', { class: 'f', for: 'uma' + i }, ['1st', '2nd', '3rd', '4th'][i]),
        h('input', { type: 'number', inputmode: 'decimal', id: 'uma' + i, step: 1, value: G.uma[i], onchange: function (e) { var v = parseFloat(e.target.value); G.uma[i] = isNaN(v) ? G.uma[i] : v; save(); render(); } }));
    });
    return h('div', { class: 'stack' },
      h('h2', null, 'Game'),
      h('div', { class: 'card stack' },
        h('div', null, h('label', { class: 'f' }, 'Length'),
          h('div', { class: 'seg' },
            h('button', { class: G.length === 'hanchan' ? 'on' : '', onclick: function () { G.length = 'hanchan'; save(); render(); } }, 'Hanchan', h('span', { class: 'sub' }, 'East + South')),
            h('button', { class: G.length === 'tonpuu' ? 'on' : '', onclick: function () { G.length = 'tonpuu'; save(); render(); } }, 'Tonpuusen', h('span', { class: 'sub' }, 'East only')))),
        numField('Starting points', G.startPoints, 1000, 100000, 1000, function (v) { G.startPoints = v; }),
        numField('Return points (oka target)', G.returnPoints, 0, 100000, 1000, function (v) { G.returnPoints = v; }, 'First place gets the difference to the starting points as oka.')),
      h('h2', null, 'Display'),
      h('div', { class: 'card stack' }, switchRow('stx', 'Show point sticks on the table', S.sticks !== false, function (v) { S.sticks = v; }),
        S.sticks === false ? null : stickStyleControl()),
      h('h2', null, 'Scoring'),
      h('div', { class: 'card stack' },
        numField('Honba value', G.honbaValue, 0, 3000, 100, function (v) { G.honbaValue = v; }, 'Added per honba: paid by the discarder on ron, split three ways on tsumo.'),
        numField('Riichi stick', G.riichiStick, 0, 5000, 100, function (v) { G.riichiStick = v; }),
        numField('Noten penalty (total)', G.notenTotal, 0, 10000, 500, function (v) { G.notenTotal = v; }, 'Shared between tenpai and noten players on an exhausted wall.'),
        switchRow('kir', 'Kiriage mangan (4 han 30 fu and 3 han 60 fu count as mangan)', G.kiriage, function (v) { G.kiriage = v; }),
        switchRow('kaz', '13+ han counts as yakuman (kazoe)', G.kazoe, function (v) { G.kazoe = v; }),
        switchRow('dsh', 'Big four winds is a double yakuman', G.daisuushiiDouble, function (v) { G.daisuushiiDouble = v; }),
        switchRow('dwp', 'Double wind pair scores 4 fu (otherwise 2)', G.doubleWindPair4, function (v) { G.doubleWindPair4 = v; }),
        h('div', { class: 'note' }, 'Scoring options apply to new hands. Starting points, length and the end-of-game settings apply to the whole game.')),
      h('h2', null, 'End of game'),
      h('div', { class: 'card stack' },
        h('div', null, h('label', { class: 'f' }, 'Uma'), h('div', { class: 'tbl', style: 'grid-template-columns:repeat(4,1fr)' }, umaRow)),
        numField('Money per 1,000 points', G.moneyPer1000, 0, 1000, 0.05, function (v) { G.moneyPer1000 = v; }, '0 keeps it points-only. Otherwise each player’s final score × this rate is settled in money.'),
        switchRow('lst', 'Sticks left on the table at the end go to first place', G.leftoverSticksToTop, function (v) { G.leftoverSticksToTop = v; })),
      settingsTail());
  }

  /* ----- hand sheet ----- */
  function scoreR(d) { d = d || ui.sheet.draft; return RI.scoreHand(d, ui.sheet.ctx, RI.mergeSettings(d.settings)); }
  function blockedReasonR(mutate) {
    var s = ui.sheet, base = scoreR(s.draft).errors, t = E.clone(s.draft); mutate(t);
    var e = scoreR(t).errors.filter(function (x) { return base.indexOf(x) < 0 && !/^(Pick|No yaku)/.test(x); });
    return e[0] || null;
  }
  function openSheetR(idx) {
    var R = replayAny();
    function base() { return { type: 'win', winner: null, winType: 'discard', discarder: null, riichiBy: [false, false, false, false], drawType: 'exhaustive', tenpai: [false, false, false, false], input: RI.blankInput() }; }
    if (idx == null) {
      if (R.state.matchOver) { toast('Game over — start a new game first.'); return; }
      var d = base(); d.settings = E.clone(S.settings);
      ui.sheet = { mode: 'new', ctx: R.state, confirmDelete: false, draft: d };
    } else {
      var en = R.entries[idx], dd = Object.assign(base(), E.clone(en.rec));
      dd.input = Object.assign(RI.blankInput(), dd.input);
      ui.sheet = { mode: 'edit', idx: idx, ctx: en.ctx, confirmDelete: false, draft: dd };
    }
    renderSheetR();
  }

  function renderSheetR() {
    var s = ui.sheet; if (!s) return;
    var d = s.draft, ctx = s.ctx, inp = d.input, G = RI.mergeSettings(d.settings);
    var old = document.getElementById('sheet'), body = old && old.querySelector('.sheet-b'), top = body ? body.scrollTop : 0;
    var sc = d.type === 'win' ? scoreR() : null;
    var seatIdx = d.winner == null ? null : (d.winner - ctx.dealer + 4) % 4;
    var declared = d.winner != null && d.riichiBy[d.winner];
    var nR = d.riichiBy.filter(Boolean).length;

    function seg(opts, cur, on) {
      return h('div', { class: 'seg' }, opts.map(function (o) {
        return h('button', { class: cur === o.id ? 'on' : '', onclick: function () { on(o.id); } }, o.label, o.sub ? h('span', { class: 'sub' }, o.sub) : null);
      }));
    }
    function section(title, hint, kids) { return h('div', { class: 'sec' }, h('h3', null, title, hint ? h('span', { class: 'pts' }, hint) : null), kids); }
    function fold(id, title, hint, count, defOpen, kids) {
      ui.fold = ui.fold || {};
      var open = ui.fold[id] === undefined ? defOpen : ui.fold[id];
      return h('div', { class: 'sec fold' + (open ? ' open' : '') + (id === 'yakuman' ? ' gold' : '') },
        h('button', { class: 'foldh', 'aria-expanded': open ? 'true' : 'false', onclick: function () { ui.fold[id] = !open; renderSheetR(); } },
          h('span', { class: 'chev' }, open ? '▾' : '▸'), h('span', { class: 'ft' }, title),
          hint ? h('span', { class: 'pts' }, hint) : null,
          count ? h('span', { class: 'cnt' }, count + ' picked') : null),
        open ? kids : null);
    }
    function chip(label, sub, on, reason, onclick) {
      return h('button', { class: 'chip' + (on ? ' on' : '') + (reason && !on ? ' dim' : ''), 'aria-pressed': on ? 'true' : 'false',
        onclick: function () { if (!on && reason) toast(reason); else onclick(); } }, label, sub ? h('span', { class: 'sub zh' }, sub) : null);
    }
    function toggleIn(list, id) { var k = list.indexOf(id); if (k >= 0) list.splice(k, 1); else list.push(id); }

    var kids = [];
    kids.push(seg([{ id: 'win', label: 'Someone won' }, { id: 'draw', label: 'Draw' }], d.type, function (v) { upd(function (x) { x.type = v; }); }));

    // who declared riichi (both win and draw)
    var riichiSection = section('Riichi declared by', 'each puts in a 1,000 stick', h('div', { class: 'seg' }, [0, 1, 2, 3].map(function (i) {
      return h('button', { class: d.riichiBy[i] ? 'on' : '', 'aria-pressed': d.riichiBy[i] ? 'true' : 'false', onclick: function () {
        upd(function (x) { x.riichiBy[i] = !x.riichiBy[i]; if (x.winner != null && !x.riichiBy[x.winner]) { x.input.doubleRiichi = false; x.input.ippatsu = false; } });
      } }, nm(i));
    })));

    if (d.type === 'draw') {
      kids.push(section('Type of draw', null, seg([{ id: 'exhaustive', label: 'Wall ran out', sub: 'ryuukyoku' }, { id: 'abortive', label: 'Abortive', sub: 'no payment' }], d.drawType, function (v) { upd(function (x) { x.drawType = v; }); })));
      kids.push(riichiSection);
      if (d.drawType === 'exhaustive') {
        kids.push(section('Tenpai at the end', 'players in riichi count automatically', h('div', { class: 'seg' }, [0, 1, 2, 3].map(function (i) {
          var on = d.tenpai[i] || d.riichiBy[i];
          return h('button', { class: on ? 'on' : '', 'aria-pressed': on ? 'true' : 'false', onclick: function () { if (d.riichiBy[i]) toast(nm(i) + ' declared riichi, so counts as tenpai.'); else upd(function (x) { x.tenpai[i] = !x.tenpai[i]; }); } }, nm(i));
        }))));
      }
      kids.push(h('div', { class: 'card sec small mute' }, d.drawType === 'abortive' ? 'The dealer stays and the honba count goes up. Riichi sticks stay on the table.' : 'Noten players pay tenpai players. The dealer stays only if they were tenpai. Honba goes up either way.'));
    } else {
      kids.push(section('Winner', null, h('div', { class: 'seg' }, [0, 1, 2, 3].map(function (i) {
        var seat = (i - ctx.dealer + 4) % 4;
        return h('button', { class: d.winner === i ? 'on' : '', onclick: function () { upd(function (x) { x.winner = i; if (x.discarder === i) x.discarder = null; if (!x.riichiBy[i]) { x.input.doubleRiichi = false; x.input.ippatsu = false; } }); } },
          nm(i), h('span', { class: 'sub zh' }, E.WIND_ZH[seat] + (seat === 0 ? ' · 莊 dealer' : '')));
      }))));
      kids.push(section('How', null, seg([{ id: 'discard', label: 'Ron', sub: 'off a discard' }, { id: 'selfDraw', label: 'Tsumo', sub: 'self-draw' }], d.winType, function (v) {
        upd(function (x) {
          x.winType = v;
          if (v === 'selfDraw') { x.discarder = null; x.input.yaku = x.input.yaku.filter(function (i) { return i !== 'houtei' && i !== 'chankan'; }); }
          else { x.input.yaku = x.input.yaku.filter(function (i) { return i !== 'haitei' && i !== 'rinshan'; }); x.input.yakuman = x.input.yakuman.filter(function (i) { return i !== 'tenhou' && i !== 'chiihou'; }); }
        });
      })));
      if (d.winType === 'discard') {
        kids.push(section('Who discarded?', null, h('div', { class: 'seg' }, [0, 1, 2, 3].filter(function (i) { return i !== d.winner; }).map(function (i) {
          return h('button', { class: d.discarder === i ? 'on' : '', onclick: function () { upd(function (x) { x.discarder = i; }); } }, nm(i));
        }))));
      }
      kids.push(riichiSection);
      if (declared) {
        kids.push(h('div', { class: 'chips', style: 'margin-top:8px' },
          chip('Double riichi', '2 han', inp.doubleRiichi, null, function () { upd(function (x) { x.input.doubleRiichi = !x.input.doubleRiichi; }); }),
          chip('Ippatsu', '1 han', inp.ippatsu, null, function () { upd(function (x) { x.input.ippatsu = !x.input.ippatsu; }); })));
      }
      kids.push(section('Hand', null, seg([{ id: 'closed', label: 'Closed', sub: 'no calls (closed kans ok)' }, { id: 'open', label: 'Open', sub: 'called a chi, pon or kan' }], inp.open ? 'open' : 'closed', function (v) { upd(function (x) { x.input.open = v === 'open'; }); })));

      var yakumanOn = inp.yakuman.length > 0;
      if (!yakumanOn) {
        kids.push(section('Dora', 'dora + red fives + ura-dora', stepper(inp.dora, 0, 30, function (v) { upd(function (x) { x.input.dora = v; }); }, 'dora')));
        var groups = [['1', '1 han'], ['s', 'Situational · 1 han'], ['2', '2 han'], ['3', '3+ han']];
        groups.forEach(function (g, gi) {
          var ys = RI.YAKU.filter(function (y) { return y.g === g[0]; });
          var picked = ys.filter(function (y) { return inp.yaku.indexOf(y.id) >= 0; }).length;
          kids.push(fold('yaku' + g[0], 'Yaku — ' + g[1], null, picked, gi === 0, h('div', { class: 'chips' }, ys.map(function (y) {
            var on = inp.yaku.indexOf(y.id) >= 0;
            var label = y.label + (y.dyn === 'seat' && seatIdx != null ? ' (' + RI.WINDS[seatIdx] + ')' : y.dyn === 'round' ? ' (' + RI.WINDS[ctx.roundWind] + ')' : '');
            var han = y.c + ' han' + (y.o == null ? ' · closed only' : y.o !== y.c ? ' (open ' + y.o + ')' : '');
            return chip(label, (y.en ? y.en + ' · ' : '') + han, on, on ? null : blockedReasonR(function (t) { t.input.yaku.push(y.id); }), function () { upd(function (x) { toggleIn(x.input.yaku, y.id); }); });
          }))));
        });
      }
      kids.push(fold('yakuman', '👑 Yakuman ✨', yakumanOn ? 'scores on its own' : null, inp.yakuman.length, yakumanOn, [
        h('div', { class: 'chips' }, RI.YAKUMAN.map(function (y) {
          var on = inp.yakuman.indexOf(y.id) >= 0;
          var mult = (y.id === 'daisuushii' && G.daisuushiiDouble) ? ' ×2' : '';
          return chip(y.label, (y.en ? y.en + ' · ' : '') + 'yakuman' + mult, on, on ? null : blockedReasonR(function (t) { t.input.yakuman.push(y.id); }), function () { upd(function (x) { toggleIn(x.input.yakuman, y.id); if (!x.input.yakuman.length) x.input.extraYakuman = 0; }); });
        })),
        yakumanOn ? h('div', { class: 'row between', style: 'margin-top:8px' }, h('span', { class: 'small' }, 'Extra yakuman multiples (double-yakuman cases)'),
          stepper(inp.extraYakuman, 0, 3, function (v) { upd(function (x) { x.input.extraYakuman = v; }); }, 'extra yakuman')) : null
      ]));

      // fu
      var chiitoi = inp.yaku.indexOf('chiitoitsu') >= 0;
      if (!yakumanOn && !chiitoi) {
        var fuOpts = [{ id: 'auto', label: 'Work it out' }].concat([20, 30, 40, 50, 60, 70, 80, 90, 100, 110].map(function (v) { return { id: String(v), label: String(v) }; }));
        var fi = inp.fuIn, fuKids = [seg(fuOpts, inp.fu === 'auto' ? 'auto' : String(inp.fu), function (v) { upd(function (x) { x.input.fu = v === 'auto' ? 'auto' : Number(v); }); })];
        if (inp.fu === 'auto') {
          function setGrid(title, keys) {
            function cell(k, nm) {
              return h('div', { class: 'scell' }, stepper(fi.sets[k] || 0, 0, 4, function (v) { upd(function (x) { x.input.fuIn.sets[k] = v; }); }, nm),
                h('span', { class: 'sfu' }, '+' + RI.SET_FU[k] + ' fu'));
            }
            return h('div', { class: 'setgrp ' + (title === 'Pons' ? 'pon' : 'kan') },
              h('div', { class: 'sgh' }, title),
              h('div', { class: 'sgrid' },
                h('span'), h('span', { class: 'sgc' }, '2–8'), h('span', { class: 'sgc' }, '1, 9, honor'),
                h('span', { class: 'sgr' }, 'Open'), cell(keys[0], 'open ' + title + ' 2 to 8'), cell(keys[1], 'open ' + title + ' terminal or honor'),
                h('span', { class: 'sgr' }, 'Closed'), cell(keys[2], 'closed ' + title + ' 2 to 8'), cell(keys[3], 'closed ' + title + ' terminal or honor')));
          }
          var setRows = [
            setGrid('Pons', ['openSimple', 'openTH', 'closedSimple', 'closedTH']),
            setGrid('Kans', ['openKongSimple', 'openKongTH', 'closedKongSimple', 'closedKongTH'])
          ];
          fuKids.push(h('div', { class: 'card stack', style: 'margin-top:8px' },
            h('div', null, h('div', { class: 'small', style: 'margin-bottom:4px' }, 'Winning wait'),
              seg([{ id: 'none', label: 'Two-sided / pon wait' }, { id: 'kanchan', label: 'Middle', sub: '+2' }, { id: 'penchan', label: 'Edge', sub: '+2' }, { id: 'tanki', label: 'Pair wait', sub: '+2' }], fi.wait, function (v) { upd(function (x) { x.input.fuIn.wait = v; }); })),
            h('div', null, h('div', { class: 'small', style: 'margin-bottom:4px' }, 'Pair'),
              seg([{ id: 'none', label: 'Plain' }, { id: 'dragon', label: 'Dragon', sub: '+2' }, { id: 'seat', label: 'Seat wind', sub: '+2' }, { id: 'round', label: 'Round wind', sub: '+2' }, { id: 'both', label: 'Seat + round', sub: '+' + (G.doubleWindPair4 ? 4 : 2) }], fi.pair, function (v) { upd(function (x) { x.input.fuIn.pair = v; }); })),
            h('div', { class: 'stack', style: 'gap:10px' }, h('div', { class: 'small' }, 'Pons and kans (a pon won on a discard counts as open)'), setRows)));
          if (sc && sc.fuParts.length) fuKids.push(h('div', { class: 'note' }, sc.fuParts.map(function (p) { return p[0] + ' ' + p[1]; }).join(' + ') + ' → ' + sc.fu + ' fu'));
        }
        kids.push(section('Fu', sc && sc.han >= 5 ? 'doesn’t matter at 5+ han' : null, fuKids));
      } else if (chiitoi) kids.push(h('div', { class: 'card sec small mute' }, 'Chiitoitsu (seven pairs) is always 25 fu.'));
    }

    if (s.mode === 'edit' && JSON.stringify(d.settings) !== JSON.stringify(S.settings)) {
      kids.push(h('div', { class: 'card sec small' }, 'This hand uses the rules it was played under. ',
        h('button', { class: 'btn small', onclick: function () { upd(function (x) { x.settings = E.clone(S.settings); }); } }, 'Re-score with current rules')));
    }

    // footer
    var foot = [], canSave = true;
    if (d.type === 'draw') {
      foot.push(h('div', { class: 'small mute' }, d.drawType === 'abortive' ? 'No payment · dealer stays · +1 honba' : 'Noten payments settle · +1 honba'));
    } else {
      var named = sc.yaku.length > 0;
      foot.push(h('div', { class: 'row between' },
        h('span', { class: 'tot' }, named ? handName(sc) : 'Pick yaku'),
        named && sc.valid ? h('span', { class: 'small' }, d.winType === 'discard' ? 'Ron ' : 'Tsumo ', h('strong', null, pf(RI.settleWin(d, sc, ctx, G).pays.reduce(function (a, p) { return a + p.amt; }, 0)))) : null));
      if (named) foot.push(h('div', { class: 'small mute clip' }, sc.yaku.map(function (y) { return y.label + ' ' + y.han; }).join(' · ') + (sc.dora ? ' · Dora ' + sc.dora : '')));
      sc.errors.slice(0, 2).forEach(function (m) { foot.push(h('div', { class: 'err', role: 'alert' }, m)); });
      if (!sc.errors.length) sc.notes.forEach(function (m) { foot.push(h('div', { class: 'note' }, m)); });
      if (sc.valid) {
        var p = RI.settleWin(d, sc, ctx, G), dl = p.deltas.slice();
        d.riichiBy.forEach(function (b, i) { if (b) dl[i] -= G.riichiStick; });
        dl[d.winner] += (ctx.pot + nR) * G.riichiStick;
        foot.push(h('div', { class: 'deltas' }, dl.map(function (v, i) { return v ? h('span', { class: cls(v) }, nm(i) + ' ' + pf(v, true)) : null; })));
        var extra = []; if (ctx.honba) extra.push(ctx.honba + ' honba'); if (ctx.pot + nR) extra.push((ctx.pot + nR) + ' riichi stick' + (ctx.pot + nR === 1 ? '' : 's'));
        if (extra.length) foot.push(h('div', { class: 'note' }, 'Includes ' + extra.join(' and ') + '.'));
      }
      canSave = sc.valid;
    }
    foot.push(h('div', { class: 'row', style: 'margin-top:10px' },
      h('button', { class: 'btn primary grow', disabled: !canSave, onclick: saveSheetR }, s.mode === 'edit' ? 'Save changes' : 'Save hand'),
      s.mode === 'edit' ? (s.confirmDelete
        ? h('button', { class: 'btn danger', onclick: function () { S.hands.splice(s.idx, 1); save(); closeSheet(); toast('Hand deleted.'); } }, 'Confirm delete')
        : h('button', { class: 'btn danger', onclick: function () { s.confirmDelete = true; renderSheetR(); } }, 'Delete')) : null));

    var sheet = h('div', { class: 'sheet', id: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Hand' },
      h('div', { class: 'sheet-h' },
        h('button', { class: 'btn small', onclick: closeSheet }, 'Cancel'),
        h('strong', null, (s.mode === 'edit' ? 'Edit · ' : '') + roundLabel(ctx) + (ctx.honba ? ' · ' + ctx.honba + ' honba' : '')),
        h('span', { class: 'small mute' }, 'Dealer: ' + nm(ctx.dealer))),
      h('div', { class: 'sheet-b' }, kids),
      h('div', { class: 'sheet-f' }, h('div', { class: 'in' }, foot)));
    if (old) old.replaceWith(sheet); else document.body.append(sheet);
    var nb = sheet.querySelector('.sheet-b'); if (nb) nb.scrollTop = top;
  }

  function saveSheetR() {
    var s = ui.sheet, d = s.draft, rec;
    if (d.type === 'draw') {
      rec = { id: d.id || uid(), type: 'draw', drawType: d.drawType, tenpai: d.tenpai.map(function (v, i) { return v || d.riichiBy[i]; }), riichiBy: d.riichiBy, settings: d.settings };
    } else {
      if (!scoreR().valid) return;
      rec = { id: d.id || uid(), type: 'win', winner: d.winner, winType: d.winType, discarder: d.winType === 'discard' ? d.discarder : null, riichiBy: d.riichiBy, input: d.input, settings: d.settings };
    }
    rec.at = (s.mode === 'edit' && S.hands[s.idx] && S.hands[s.idx].at) || Date.now();
    if (s.mode === 'edit') S.hands[s.idx] = rec; else S.hands.push(rec);
    save();
    var R = replayAny(), en = R.entries[s.mode === 'edit' ? s.idx : R.entries.length - 1];
    var msg = rec.type === 'draw' ? 'Draw recorded.' : nm(rec.winner) + ' won ' + (en.sc ? handName(en.sc) : '') + '.';
    closeSheet(); toast(msg);
  }

  /* ---------- past games archive ---------- */
  var ARCH_KEY = 'faantally.archive.v1';
  function loadArchive() { try { var a = JSON.parse(localStorage.getItem(ARCH_KEY)); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function saveArchive(list) {
    list = list.slice(0, 60);
    for (;;) {
      try { localStorage.setItem(ARCH_KEY, JSON.stringify(list)); return true; }
      catch (e) { if (list.length <= 1) return false; list.pop(); }
    }
  }
  function replayFor(sess) { return sess.rules === 'riichi' ? E.riichi.replay(sess) : E.replay(sess); }
  function archiveCurrent() {
    var rec = currentRecord(); if (!rec) return false;
    rec.id = uid(); delete rec.inProgress;
    return saveArchive([rec].concat(loadArchive()));
  }
  /* the game in progress, shaped like a saved game (not stored); null for practice or no hands */
  function currentRecord() {
    if (!S || S.practice || !S.hands.length) return null;
    var R = replayAny(), rii = S.rules === 'riichi', G = S.settings, st;
    if (rii) {
      st = RI.finalScores(R.totals, S, R.state.pot).slice().sort(function (a, b) { return a.rank - b.rank; }).map(function (f) {
        return { name: S.players[f.idx], a: pf(f.points) + ' pts', b: fmtScore(f.score) + (G.moneyPer1000 ? ' · ' + money(f.money, true, G.currency) : '') };
      });
    } else {
      st = [0, 1, 2, 3].sort(function (a, b) { return R.totals[b] - R.totals[a]; }).map(function (i) { return { name: S.players[i], a: hkAmt(R.totals[i], true, true), b: '' }; });
    }
    var stamps = S.hands.map(function (x) { return x.at; }).filter(Boolean), now = Date.now();
    var rec = { id: uid(), archivedAt: now, rules: S.rules, startedAt: S.startedAt || stamps[0] || now, endedAt: stamps.length ? stamps[stamps.length - 1] : now,
      players: rii ? S.players.slice() : (R.people || []).filter(function (p) { return p.hands > 0 || !p.left; }).map(function (p) { return p.name; }), hands: R.entries.filter(function (e) { return e.kind === 'win' || e.kind === 'draw'; }).length,
      over: !!R.state.matchOver, standings: st, session: JSON.parse(JSON.stringify(S)) };
    if (!rii && R.people && R.people.some(function (p) { return p.left; })) rec.left = R.people.filter(function (p) { return p.left; }).map(function (p) { return { name: p.name, a: hkAmt(p.total, true, true) }; });
    rec.id = 'current'; rec.inProgress = true;
    return rec;
  }
  function statsList() { var c = currentRecord(); return loadArchive().concat(c ? [c] : []); }
  function pastGamesCard() {
    var list = loadArchive(), inprog = currentRecord();
    if (!list.length && !inprog) return null;
    var view = ui.histView === 'stats' ? 'stats' : 'games';
    function tab(id, label) { return h('button', { class: view === id ? 'on' : '', 'aria-pressed': view === id ? 'true' : 'false', onclick: function () { ui.histView = id; render(); } }, label); }
    return h('div', { class: 'stack' }, h('h2', null, view === 'stats' ? 'Player stats' : 'Past games'),
      h('div', { class: 'seg two', role: 'group', 'aria-label': 'Past games view' }, tab('games', 'Games'), tab('stats', 'Player stats')),
      view === 'stats' ? statsView(statsList()) : !list.length ? h('div', { class: 'card small mute' }, 'No saved games yet. A game is saved when you start a new one.') : h('div', null, list.map(function (g) {
      return h('button', { class: 'gcard', onclick: function () { ui.arch = g.id; ui.exp = null; render(); window.scrollTo(0, 0); } },
        h('div', { class: 'row between' }, h('strong', null, fmtWhen(g.startedAt, true)), h('span', { class: 'pill' }, g.rules === 'riichi' ? 'Riichi' : 'Hong Kong')),
        h('div', { class: 'small mute' }, g.players.map(pe).join(' · ') + ' · ' + pl(g.hands, 'hand') + (g.over ? ' · finished' : '')),
        h('div', { class: 'gst' }, g.standings.map(function (x, i) { return h('span', null, (i + 1) + '. ' + pe(x.name) + ' ', h('b', null, x.a), x.b ? ' ' + x.b : ''); })));
    })));
  }
  function archRow(en, sess) {
    var rii = sess.rules === 'riichi', P = (en.names || sess.players).map(pe), title, sub = '';
    if (en.kind === 'swap') return swapRow(en, 0, null, null, false);
    if (en.kind === 'match') return h('div', { class: 'divider' }, 'Match ' + (en.ctx.matchNo + 1) + ' begins' + whenSuffix(en.rec));
    if (en.kind === 'end') return h('div', { class: 'divider' }, 'Game ended' + whenSuffix(en.rec));
    var fm = function (d) { return rii ? pf(d, true) : hkAmt(d, true, false, sess); };
    if (en.kind === 'draw') { title = rii && en.rec.drawType === 'abortive' ? 'Abortive draw' : 'Draw'; sub = 'No winner'; }
    else if (!en.valid) { title = P[en.rec.winner] + ' — needs fixing'; }
    else if (rii) {
      title = P[en.rec.winner] + ' won · ' + handName(en.sc);
      sub = (en.rec.winType === 'selfDraw' ? 'Tsumo' : 'Ron off ' + P[en.rec.discarder]) + ' · ' + en.sc.yaku.slice(0, 3).map(function (y) { return y.label; }).join(', ');
    } else {
      title = P[en.rec.winner] + ' won ' + en.sc.total + ' pts' + (en.sc.capped ? ' (capped)' : '');
      sub = (en.rec.winType === 'selfDraw' ? 'Self-draw' : 'Off ' + P[en.rec.discarder]) + ' · ' + en.sc.items.slice(0, 3).map(function (i) { return i.label; }).join(', ');
    }
    var wind = rii ? roundLabel(en.ctx) + (en.ctx.honba ? ' · ' + en.ctx.honba + ' honba' : '') : E.WINDS[en.ctx.roundWind] + ' round';
    return h('div', { class: 'hrow' },
      h('div', { class: 't' }, title),
      h('div', { class: 'small mute' }, wind + ' · dealer ' + P[en.ctx.dealer] + whenSuffix(en.rec)),
      sub ? h('div', { class: 'small' }, sub) : null,
      en.valid && en.kind === 'win' ? h('div', { class: 'deltas' }, en.deltas.map(function (d, i) { return d ? h('span', { class: cls(d) }, P[i] + ' ' + fm(d)) : null; })) : null);
  }
  function viewArchive(id) {
    var g = loadArchive().filter(function (x) { return x.id === id; })[0];
    if (!g) { ui.arch = null; return null; }
    var sess = g.session, rii = sess.rules === 'riichi', R = replayFor(sess);
    var els = R.entries.slice().reverse().map(function (en) { return archRow(en, sess); });
    return h('div', { class: 'stack' },
      h('div', { class: 'hdr' }, h('small', null, 'Past game')),
      h('div', { class: 'checker', 'aria-hidden': 'true' }),
      h('button', { class: 'btn small', onclick: function () { ui.arch = null; ui.exp = null; ui.delArch = null; render(); window.scrollTo(0, 0); } }, ui.player ? '← ' + ui.player : '← All games'),
      h('div', { class: 'card stack' },
        h('div', { class: 'row between' }, h('strong', null, fmtWhen(g.startedAt, true)), h('span', { class: 'pill' }, rii ? 'Riichi' : 'Hong Kong')),
        h('div', { class: 'small mute' }, g.players.map(pe).join(' · ') + ' · ' + pl(g.hands, 'hand') + (g.over ? ' · finished' : '')),
        g.standings.map(function (x, i) { return h('div', { class: 'row between' }, h('span', null, (i + 1) + '. ' + pe(x.name)), h('span', { class: 'small' }, h('strong', null, x.a), x.b ? ' ' + x.b : '')); }),
        (g.left || []).map(function (x) { return h('div', { class: 'row between' }, h('span', { class: 'mute' }, 'Left: ' + pe(x.name)), h('span', { class: 'small' }, h('strong', null, x.a))); })),
      resToggleBtn(),
      ui.resOpen ? resultsCard(sess, R) : null,
      h('h2', null, 'Hands'),
      R.entries.length ? groupHistory(R, els, rii) : h('div', { class: 'card mute' }, 'No hands in this game.'),
      ui.delArch === id
        ? h('div', { class: 'card stack' }, h('div', { class: 'err' }, 'Delete this saved game? This can’t be undone.'),
          h('div', { class: 'row', style: 'gap:16px' },
            h('button', { class: 'txtbtn danger', onclick: function () { saveArchive(loadArchive().filter(function (x) { return x.id !== id; })); ui.arch = null; ui.delArch = null; ui.exp = null; render(); window.scrollTo(0, 0); toast('Game deleted.'); } }, 'Delete'),
            h('button', { class: 'txtbtn', onclick: function () { ui.delArch = null; render(); } }, 'Cancel')))
        : h('div', { class: 'txtrow' }, h('button', { class: 'txtbtn danger', onclick: function () { ui.delArch = id; render(); } }, 'Delete this game')));
  }

  /* ---------- dates + export ---------- */
  function fmtWhen(ts, withYear) {
    if (!ts) return '';
    try { return new Date(ts).toLocaleString(undefined, { month: 'short', day: 'numeric', year: withYear ? 'numeric' : undefined, hour: 'numeric', minute: '2-digit' }); }
    catch (e) { return new Date(ts).toISOString(); }
  }
  function whenSuffix(rec) { return rec && rec.at ? ' · ' + new Date(rec.at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : ''; }
  function dateKey(ts) { return ts ? new Date(ts).toDateString() : 'none'; }
  function dateLabel(ts) {
    if (!ts) return 'Earlier (no date)';
    var d = new Date(ts), t = d.toDateString() === new Date().toDateString() ? 'Today · ' : '';
    return t + d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  }
  function roundName(en, rii) {
    var w = (rii ? E.riichi.WINDS : E.WINDS)[en.ctx.roundWind] + ' round';
    return !rii && en.ctx.matchNo > 1 ? 'Match ' + en.ctx.matchNo + ' · ' + w : w;
  }
  function pl(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function groupHistory(R, els, rii) {
    var ents = R.entries.slice().reverse(), groups = [], g = null, r = null;
    ents.forEach(function (en, i) {
      var dk = dateKey(en.rec.at), marker = en.kind === 'match' || en.kind === 'end';
      if (!g || g.key !== dk) { g = { key: dk, at: en.rec.at, rounds: [], n: 0 }; groups.push(g); r = null; }
      if (!marker) { var rl = roundName(en, rii); if (!r || r.label !== rl) { r = { label: rl, els: [], n: 0 }; g.rounds.push(r); } }
      else if (!r) { r = { label: '', els: [], n: 0 }; g.rounds.push(r); }
      r.els.push(els[i]);
      if (!marker) { r.n++; g.n++; }
    });
    return h('div', { class: 'hgroups' }, groups.map(function (gr) {
      return h('section', { class: 'hg' },
        h('h3', { class: 'hdate' }, dateLabel(gr.at), h('span', { class: 'cnt' }, pl(gr.n, 'hand'))),
        gr.rounds.map(function (rd) {
          return h('div', { class: 'hround' },
            rd.label ? h('div', { class: 'hrl' }, rd.label, h('span', { class: 'cnt' }, pl(rd.n, 'hand'))) : null,
            h('div', { class: 'hist' }, rd.els));
        }));
    }));
  }
  function csvCell(v) { v = v == null ? '' : String(v); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function isoLocal(ts) { if (!ts) return ['', '']; var d = new Date(ts), p = function (n) { return (n < 10 ? '0' : '') + n; }; return [d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()), p(d.getHours()) + ':' + p(d.getMinutes())]; }
  function buildCSV(R, SS) {
    var nm = function (i, en) { return en && en.names ? en.names[i] : SS.players[i]; };
    var rii = SS.rules === 'riichi', P = SS.players.map(function (n, i) { var all = (R.people || []).filter(function (x) { return x.seat === i; }).map(function (x) { return x.name; }); return all.length > 1 ? all.join(' / ') : n; }), run = [rii ? SS.settings.startPoints : 0, 0, 0, 0];
    if (rii) run = [1, 2, 3, 4].map(function () { return SS.settings.startPoints; }); else run = [0, 0, 0, 0];
    var head = ['date', 'time', 'hand', 'round', 'dealer', 'result', 'winner', 'how', 'discarder', 'score', 'detail'];
    P.forEach(function (n) { head.push(n + ' change'); }); P.forEach(function (n) { head.push(n + ' total'); });
    var rows = [head], no = 0;
    R.entries.forEach(function (en) {
      var rec = en.rec, dt = isoLocal(rec.at), round, res = '', win = '', how = '', disc = '', score = '', detail = '';
      if (en.kind === 'match' || en.kind === 'end') {
        rows.push([dt[0], dt[1], '', '', '', en.kind === 'end' ? 'game ended' : 'new match'].concat(['', '', '', '', '']).concat(['', '', '', '']).concat(run.map(function (v) { return v; })));
        return;
      }
      if (en.kind === 'swap') {
        run = en.totalsAfter.slice();
        rows.push([dt[0], dt[1], '', E.WINDS[en.ctx.roundWind] + ' round', '', 'player change', '', '', '', '', en.rec.from + ' left, ' + en.rec.to + ' joined' + (en.penaltyEach ? ' · penalty ' + (en.penaltyEach * 3) : '')].concat(en.deltas).concat(run));
        return;
      }
      no++;
      round = rii ? roundLabel(en.ctx) + (en.ctx.honba ? ' +' + en.ctx.honba : '') : E.WINDS[en.ctx.roundWind] + ' round';
      if (en.kind === 'draw') { res = rii && rec.drawType === 'abortive' ? 'abortive draw' : 'draw'; }
      else {
        res = en.valid ? 'win' : 'invalid';
        win = nm(rec.winner, en); how = rec.winType === 'selfDraw' ? (rii ? 'tsumo' : 'self-draw') : (rii ? 'ron' : 'discard'); disc = rec.discarder != null ? nm(rec.discarder, en) : '';
        if (en.valid) {
          if (rii) { score = en.sc.limit ? en.sc.limit : en.sc.han + ' han ' + en.sc.fu + ' fu'; detail = en.sc.yaku.map(function (y) { return y.label + ' ' + y.han; }).join('; ') + (en.sc.dora ? '; dora ' + en.sc.dora : ''); }
          else { score = en.sc.total + ' pts'; detail = en.sc.items.map(function (i) { return i.label; }).join('; '); }
        } else detail = en.errors[0] || '';
      }
      en.deltas.forEach(function (d, i) { run[i] = Math.round((run[i] + d) * 100) / 100; });
      rows.push([dt[0], dt[1], no, round, nm(en.ctx.dealer, en), res, win, how, disc, score, detail].concat(en.deltas).concat(run));
    });
    return rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n') + '\r\n';
  }
  function buildJSON(R, SS) {
    return JSON.stringify({
      app: 'Tile Tally', format: 1, exportedAt: new Date().toISOString(), rules: SS.rules,
      startedAt: SS.startedAt ? new Date(SS.startedAt).toISOString() : null,
      players: SS.players, startDealer: SS.startDealer, settings: SS.settings,
      totals: R.totals, hands: SS.hands.map(function (r) { return Object.assign({}, r, { at: r.at ? new Date(r.at).toISOString() : null }); })
    }, null, 2);
  }
  function exportCard(R, sess) {
    var SS = sess || S, kind = ui.exp, kids = [];
    kids.push(h('div', { class: 'expbar' },
      h('span', { class: 'small mute' }, 'Export this game'),
      h('button', { class: 'btn small' + (kind === 'csv' ? ' on' : ''), onclick: function () { ui.exp = kind === 'csv' ? null : 'csv'; render(); } }, 'CSV'),
      h('button', { class: 'btn small' + (kind === 'json' ? ' on' : ''), onclick: function () { ui.exp = kind === 'json' ? null : 'json'; render(); } }, 'JSON')));
    if (kind) {
      var text = kind === 'csv' ? buildCSV(R, SS) : buildJSON(R, SS), fname = 'tile-tally-' + isoLocal(SS.startedAt || Date.now())[0] + '.' + kind;
      kids.push(h('div', { class: 'note' }, kind === 'csv' ? 'One row per hand with date, result, scores and running totals. Opens in Excel or Sheets.' : 'Full record, including every setting. Good for backup.'));
      kids.push(h('textarea', { class: 'exp', readonly: true, rows: 5, 'aria-label': 'Export text', onfocus: function (e) { e.target.select(); } }, text));
      kids.push(h('div', { class: 'row wrap' },
        h('button', { class: 'btn small', onclick: function () {
          try {
            var a = document.createElement('a');
            a.href = URL.createObjectURL(new Blob([kind === 'csv' ? '﻿' + text : text], { type: kind === 'csv' ? 'text/csv;charset=utf-8' : 'application/json' }));
            a.download = fname; document.body.append(a); a.click(); a.remove();
            toast('Download started. If nothing happens, use Copy.');
          } catch (e) { toast('Download isn’t available here — use Copy.'); }
        } }, 'Download'),
        h('button', { class: 'btn small', onclick: function () {
          var ta = document.querySelector('textarea.exp');
          function fallback() { try { ta.focus(); ta.select(); document.execCommand('copy'); toast('Copied.'); } catch (e) { toast('Select the text and copy it.'); } }
          try { navigator.clipboard.writeText(text).then(function () { toast('Copied.'); }, fallback); } catch (e) { fallback(); }
        } }, 'Copy')));
    }
    return h('div', { class: 'expwrap' + (kind ? ' open' : '') }, kids);
  }

  /* ---------- full backup / restore ---------- */
  var BACKUP_AT_KEY = 'faantally.lastbackup.v1';
  function backupKeys() { return [KEY, ROSTER_KEY, LAST_KEY, EMOJI_KEY, MODE_KEY, ARCH_KEY]; }
  function buildBackup() {
    var data = {};
    backupKeys().forEach(function (k) {
      try { var raw = localStorage.getItem(k); if (raw != null) data[k] = JSON.parse(raw); } catch (e) { /* skip anything unreadable */ }
    });
    return JSON.stringify({ app: 'Tile Tally', type: 'backup', format: 1, exportedAt: new Date().toISOString(), data: data }, null, 1);
  }
  function checkBackup(text) {
    var o;
    try { o = JSON.parse(text); } catch (e) { return { error: 'That isn’t a valid backup (it couldn’t be read as JSON).' }; }
    if (!o || o.app !== 'Tile Tally' || o.type !== 'backup' || !o.data || typeof o.data !== 'object' || Array.isArray(o.data))
      return { error: 'That isn’t a Tile Tally backup. Per-game CSV/JSON exports can’t be restored; use a backup saved from this section.' };
    if (o.format !== 1) return { error: 'This backup uses a format this version doesn’t understand.' };
    function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
    var rules = {};
    rules[KEY] = function (v) { return isObj(v) && !v.practice && Array.isArray(v.players) && Array.isArray(v.hands); };
    rules[ARCH_KEY] = Array.isArray;
    rules[ROSTER_KEY] = Array.isArray;
    rules[LAST_KEY] = Array.isArray;
    rules[EMOJI_KEY] = isObj;
    rules[MODE_KEY] = isObj;
    var ok = {}, skipped = 0;
    Object.keys(o.data).forEach(function (k) {
      if (!Object.prototype.hasOwnProperty.call(rules, k)) return;
      if (rules[k](o.data[k])) ok[k] = o.data[k]; else skipped++;
    });
    if (ok[ARCH_KEY]) ok[ARCH_KEY] = ok[ARCH_KEY].slice(0, 60);
    if (!Object.keys(ok).length) return { error: 'This backup has nothing usable in it.' };
    return {
      ok: ok, skipped: skipped, exportedAt: o.exportedAt || null,
      games: ok[ARCH_KEY] ? ok[ARCH_KEY].length : 0,
      current: ok[KEY] ? ok[KEY].hands.length : null,
      players: ok[ROSTER_KEY] ? ok[ROSTER_KEY].length : 0
    };
  }
  function applyBackup(chk) {
    var keys = backupKeys(), old = {};
    keys.forEach(function (k) { try { old[k] = localStorage.getItem(k); } catch (e) { old[k] = null; } });
    try {
      keys.forEach(function (k) {
        if (chk.ok[k] !== undefined) localStorage.setItem(k, JSON.stringify(chk.ok[k])); else localStorage.removeItem(k);
      });
    } catch (e) {
      keys.forEach(function (k) { try { if (old[k] == null) localStorage.removeItem(k); else localStorage.setItem(k, old[k]); } catch (e2) { /* nothing more to do */ } });
      toast('Couldn’t restore: this device’s storage refused it. Nothing was changed.');
      return false;
    }
    try { location.reload(); } catch (e) { toast('Restored. Close and reopen the app.'); }
    return true;
  }
  function lastBackupAt() { try { var t = Number(localStorage.getItem(BACKUP_AT_KEY)); return t > 0 ? t : 0; } catch (e) { return 0; } }
  function markBackup() { try { localStorage.setItem(BACKUP_AT_KEY, String(Date.now())); } catch (e) { /* ignore */ } }
  function saveBackupFile() {
    var text = buildBackup(), fname = 'tile-tally-backup-' + isoLocal(Date.now())[0] + '.json';
    function download() {
      try {
        var a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
        a.download = fname; document.body.append(a); a.click(); a.remove();
        markBackup(); toast('Backup download started. If nothing happens, use Show text and copy it.');
      } catch (e) { ui.bk = 'text'; render(); toast('Download isn’t available here. Copy the text instead.'); }
    }
    try {
      var f = new File([text], fname, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) {
        navigator.share({ files: [f], title: 'Tile Tally backup' }).then(function () { markBackup(); render(); }, function (e) { if (!e || e.name !== 'AbortError') download(); });
        return;
      }
    } catch (e) { /* fall back to a plain download */ }
    download();
  }
  function stageRestore(text) { ui.bkRestore = checkBackup(String(text || '')); render(); }
  function backupCard() {
    var last = lastBackupAt(), kids = [];
    kids.push(h('div', { class: 'note', style: 'margin-top:0' }, 'Your games, past games and player list live only on this device. Save a backup to move to a new phone or recover if the browser clears its data.'));
    kids.push(h('div', { class: 'small mute' }, last ? 'Last backup saved: ' + new Date(last).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : 'No backup saved yet.'));
    kids.push(h('div', { class: 'row wrap' },
      h('button', { class: 'btn small primary', onclick: saveBackupFile }, 'Save backup'),
      h('button', { class: 'btn small' + (ui.bk === 'text' ? ' on' : ''), onclick: function () { ui.bk = ui.bk === 'text' ? null : 'text'; render(); } }, 'Show text')));
    if (ui.bk === 'text') {
      var text = buildBackup();
      kids.push(h('textarea', { class: 'exp', readonly: true, rows: 5, 'aria-label': 'Backup text', onfocus: function (e) { e.target.select(); } }, text));
      kids.push(h('button', { class: 'btn small', onclick: function () {
        var ta = document.querySelector('textarea.exp');
        function fallback() { try { ta.focus(); ta.select(); document.execCommand('copy'); markBackup(); toast('Copied.'); } catch (e) { toast('Select the text and copy it.'); } }
        try { navigator.clipboard.writeText(text).then(function () { markBackup(); toast('Copied.'); }, fallback); } catch (e) { fallback(); }
      } }, 'Copy'));
    }
    kids.push(h('label', { class: 'f', for: 'bkfile' }, 'Restore from a backup file'));
    kids.push(h('input', { type: 'file', id: 'bkfile', accept: '.json,application/json', onchange: function (e) {
      var f = e.target.files && e.target.files[0]; if (!f) return;
      if (f.size > 5000000) { toast('That file is too large to be a Tile Tally backup.'); return; }
      var r = new FileReader();
      r.onload = function () { stageRestore(r.result); };
      r.onerror = function () { toast('Couldn’t read that file.'); };
      r.readAsText(f);
    } }));
    kids.push(h('label', { class: 'f', for: 'bkpaste' }, 'Or paste backup text'));
    kids.push(h('textarea', { id: 'bkpaste', rows: 3, placeholder: 'Paste backup text here' }));
    kids.push(h('button', { class: 'btn small', onclick: function () { stageRestore(document.getElementById('bkpaste').value); } }, 'Check backup'));
    var chk = ui.bkRestore;
    if (chk && chk.error) {
      kids.push(h('div', { class: 'err' }, chk.error));
      kids.push(h('button', { class: 'btn small', onclick: function () { ui.bkRestore = null; render(); } }, 'Dismiss'));
    } else if (chk) {
      var parts = [];
      if (chk.current != null) parts.push('a game in progress (' + chk.current + ' hand' + (chk.current === 1 ? '' : 's') + ')');
      parts.push(chk.games + ' past game' + (chk.games === 1 ? '' : 's'));
      parts.push(chk.players + ' saved player' + (chk.players === 1 ? '' : 's'));
      kids.push(h('div', { class: 'stack' },
        h('div', { class: 'err' }, 'This backup has ' + parts.join(', ') + '. Restoring replaces everything on this device' + (S && S.hands.length ? ', including the game you’re playing now' : '') + '.' + (chk.skipped ? ' ' + chk.skipped + ' damaged item' + (chk.skipped === 1 ? ' was' : 's were') + ' left out.' : '')),
        h('div', { class: 'row' },
          h('button', { class: 'btn danger', onclick: function () { var c = ui.bkRestore; ui.bkRestore = null; if (!applyBackup(c)) render(); } }, 'Yes, restore'),
          h('button', { class: 'btn', onclick: function () { ui.bkRestore = null; render(); } }, 'Cancel'))));
    }
    return h('div', { class: 'card stack' }, kids);
  }

  /* ---------- player stats (from saved past games) ---------- */
  function computeStats(list, replayFn) {
    var out = { hk: { games: 0, by: {}, pairs: {} }, riichi: { games: 0, by: {}, pairs: {} } };
    list.forEach(function (g) {
      var sess = g && g.session;
      if (!sess || !Array.isArray(sess.players) || !Array.isArray(sess.hands)) return;
      var rii = g.rules === 'riichi', bucket = out[rii ? 'riichi' : 'hk'], R;
      try { R = replayFn(sess); } catch (e) { return; }
      var played = R.entries.filter(function (en) { return en.kind === 'draw' || (en.kind === 'win' && en.valid && en.sc); });
      if (!played.length) return;
      bucket.games++;
      var seatedNames = R.people ? R.people.filter(function (x) { return x.hands > 0; }).map(function (x) { return x.name; }) : sess.players.slice();
      function P(i, en) { return PN(en && en.names ? en.names[i] : sess.players[i]); }
      function PN(name) {
        if (!name) return null;
        return bucket.by[name] || (bucket.by[name] = { name: name, games: 0, firsts: 0, finishSum: 0, ranked: 0, hands: 0, wins: 0, selfDraws: 0, dealtIn: 0, best: null, places: [0, 0, 0, 0], log: [], kinds: {}, opp: {} });
      }
      var seen = {};
      seatedNames.forEach(function (nameI) {
        var p = PN(nameI); if (!p || seen[p.name]) return; seen[p.name] = true;
        p.games++;
        var rank = -1;
        (g.standings || []).some(function (x, r) { if (x && x.name === p.name) { rank = r + 1; return true; } return false; });
        if (rank > 0) { p.ranked++; p.finishSum += rank; if (rank === 1) p.firsts++; if (rank <= 4) p.places[rank - 1]++; }
        var stn = (g.standings || []).filter(function (x) { return x && x.name === p.name; })[0] || {};
        p.log.push({ id: g.id, at: g.startedAt || g.archivedAt || 0, rank: rank, a: stn.a || '', b: stn.b || '', over: !!g.over, rules: g.rules, inProg: !!g.inProgress });
        seatedNames.forEach(function (o) {
          if (!o || o === p.name) return;
          var ro = -1; (g.standings || []).some(function (x, r) { if (x && x.name === o) { ro = r + 1; return true; } return false; });
          var e = p.opp[o] || (p.opp[o] = { name: o, games: 0, ahead: 0, behind: 0 });
          e.games++; if (rank > 0 && ro > 0) { if (rank < ro) e.ahead++; else if (rank > ro) e.behind++; }
        });
      });
      played.forEach(function (en) {
        [0, 1, 2, 3].forEach(function (i) { var p = P(i, en); if (p) p.hands++; });
        if (en.kind !== 'win') return;
        var w = P(en.rec.winner, en); if (!w) return;
        w.wins++;
        if (en.rec.winType === 'discard') {
          var d = P(en.rec.discarder, en);
          if (d) { d.dealtIn++; var pk = JSON.stringify([d.name, w.name]); bucket.pairs[pk] = (bucket.pairs[pk] || 0) + 1; }
        } else w.selfDraws++;
        var sc = en.sc, val, label;
        if (rii) {
          val = sc.base || 0;
          label = handName(sc) + (sc.yaku && sc.yaku.length ? ' · ' + sc.yaku.slice(0, 2).map(function (y) { return y.label; }).join(', ') : '');
        } else {
          val = sc.total || 0;
          label = sc.total + ' pts' + (sc.capped ? ' (capped)' : '') + (sc.items && sc.items.length ? ' · ' + sc.items.slice().sort(function (a, b) { return b.pts - a.pts; }).slice(0, 2).map(function (x) { return x.label; }).join(', ') : '');
        }
        if (!w.best || val > w.best.val) w.best = { val: val, label: label };
        var skip = rii ? ['riichi', 'ippatsu', 'menzenTsumo', 'haitei', 'houtei', 'rinshan', 'chankan'] : ['selfDrawn', 'allConcealed', 'lastTile', 'lastDiscard', 'robbingKong', 'kongReplacement', 'noFlower', 'correctFlower', 'seatWind', 'roundWind'];
        (rii ? sc.yaku : sc.items || []).forEach(function (y) {
          if (!y || skip.indexOf(y.id) >= 0) return;
          var lab = String(y.label || '').replace(/ ×\d+$/, ''); if (lab) w.kinds[lab] = (w.kinds[lab] || 0) + 1;
        });
      });
    });
    return out;
  }
  /* ---------- rename a player everywhere ---------- */
  function cleanName(raw) { return String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 16); }
  function allKnownNames(list) {
    var out = roster.slice();
    function add(n) { if (n && out.indexOf(n) < 0) out.push(n); }
    if (S) sessionNames(S).forEach(add);
    list.forEach(function (g) { (g.players || []).forEach(add); (g.session ? sessionNames(g.session) : []).forEach(add); });
    return out;
  }
  // returns { ok, name } | { error } | { needMerge, target }
  function renamePlayer(from, rawTo, confirmMerge) {
    var to = cleanName(rawTo);
    if (!to) return { error: 'Enter a name.' };
    if (to === from) return { ok: true, name: from, same: true };
    var list = loadArchive(), known = allKnownNames(list);
    var target = known.filter(function (n) { return n !== from && n.toLowerCase() === to.toLowerCase(); })[0];
    var caseOnly = from.toLowerCase() === to.toLowerCase();
    var final = target || to;
    if (target && !caseOnly) {
      var clash = list.some(function (g) { var pl2 = g.session ? sessionNames(g.session) : (g.players || []); return pl2.indexOf(from) >= 0 && pl2.indexOf(target) >= 0; })
        || (S && sessionNames(S).indexOf(from) >= 0 && sessionNames(S).indexOf(target) >= 0)
        || (ui.setup && ui.setup.seats && ui.setup.seats.indexOf(from) >= 0 && ui.setup.seats.indexOf(target) >= 0);
      if (clash) return { error: from + ' and ' + target + ' have played in the same game, so they can’t be merged.' };
      if (!confirmMerge) return { needMerge: true, target: target };
    }
    function f(n) { return n === from ? final : n; }
    var seen = {}, nr = [];
    roster.map(f).forEach(function (n) { var k = n.toLowerCase(); if (!seen[k]) { seen[k] = 1; nr.push(n); } });
    roster = nr; saveRoster();
    var fk = from.toLowerCase(), tk = final.toLowerCase();
    if (fk !== tk) { if (!emojiMap[tk] && emojiMap[fk]) emojiMap[tk] = emojiMap[fk]; delete emojiMap[fk]; saveEmoji(); }
    var ls = lastSeats(); if (ls) { try { localStorage.setItem(LAST_KEY, JSON.stringify(ls.map(f))); } catch (e) { /* ignore */ } }
    function fixSwaps(sess) { (sess.hands || []).forEach(function (r) { if (r && r.type === 'swap') { r.from = f(r.from); r.to = f(r.to); } }); }
    if (S) { S.players = S.players.map(f); fixSwaps(S); save(); }
    if (ui.setup) { if (ui.setup.seats) ui.setup.seats = ui.setup.seats.map(f); if (ui.setup.realSeats) ui.setup.realSeats = ui.setup.realSeats.map(f); }
    list.forEach(function (g) {
      if (g.players) g.players = g.players.map(f);
      if (g.session && g.session.players) { g.session.players = g.session.players.map(f); fixSwaps(g.session); }
      if (g.left) g.left.forEach(function (x) { if (x && x.name === from) x.name = final; });
      if (g.standings) g.standings.forEach(function (x) { if (x && x.name === from) x.name = final; });
    });
    if (list.length) saveArchive(list);
    if (ui.player === from) ui.player = final;
    ui.tw = null; ui.resCache = null; ui.ren = null;
    return { ok: true, name: final, merged: !!(target && !caseOnly) };
  }
  function startRename(name) { ui.ren = { from: name, val: name, err: '', merge: null }; render(); setTimeout(function () { var i = document.getElementById('renin'); if (i) { i.focus(); i.select(); } }, 0); }
  function renameBlock() {
    var r = ui.ren; if (!r) return null;
    function go(confirmMerge) {
      var res = renamePlayer(r.from, r.val, confirmMerge);
      if (res.error) { r.err = res.error; r.merge = null; render(); return; }
      if (res.needMerge) { r.merge = res.target; r.err = ''; render(); return; }
      ui.ren = null; render(); toast(res.same ? 'No change.' : res.merged ? 'Merged into ' + res.name + '.' : 'Renamed to ' + res.name + '.');
    }
    var input = h('input', { type: 'text', id: 'renin', maxlength: 16, value: r.val, 'aria-label': 'New name for ' + r.from, autocomplete: 'off', enterkeyhint: 'done',
      oninput: function (e) { r.val = e.target.value; r.merge = null; r.err = ''; },
      onkeydown: function (e) { if (e.key === 'Enter') { e.preventDefault(); go(false); } else if (e.key === 'Escape') { ui.ren = null; render(); } } });
    return h('div', { class: 'card stack renamebox' },
      h('strong', null, 'Rename ' + pe(r.from)),
      h('div', { class: 'note', style: 'margin-top:0' }, 'The new name also replaces the old one in your saved games.'),
      input,
      r.err ? h('div', { class: 'err' }, r.err) : null,
      r.merge ? h('div', { class: 'err' }, '“' + r.merge + '” already exists. Merge ' + r.from + ' into ' + r.merge + '? Their stats will be combined.') : null,
      h('div', { class: 'row', style: 'gap:8px' },
        r.merge ? h('button', { class: 'btn small danger', onclick: function () { go(true); } }, 'Merge') : h('button', { class: 'btn small', onclick: function () { go(false); } }, 'Save'),
        h('button', { class: 'btn small', onclick: function () { ui.ren = null; render(); } }, 'Cancel')));
  }

  /* ---------- player page ---------- */
  function viewPlayer(name) {
    var list = statsList(), all = computeStats(list, replayFor);
    var kinds = [['hk', 'Hong Kong'], ['riichi', 'Riichi']].filter(function (k) { return all[k[0]].by[name]; });
    var back = h('button', { class: 'btn small', onclick: function () { ui.player = null; ui.ren = null; render(); window.scrollTo(0, 0); } }, '← All players');
    var head = h('div', { class: 'card row between' },
      h('div', null, h('strong', { style: 'font-size:19px' }, pe(name))),
      h('button', { class: 'btn small', 'aria-label': 'Rename ' + name, onclick: function () { startRename(name); } }, '✎ Rename'));
    if (!kinds.length) return h('div', { class: 'stack' }, back, head, renameBlock(), h('div', { class: 'card small mute' }, 'No games with ' + name + ' yet. Stats appear once a game they played has at least one hand.'));
    var cur = kinds.some(function (k) { return k[0] === ui.statsRules; }) ? ui.statsRules : kinds.slice().sort(function (a, b) { return all[b[0]].by[name].games - all[a[0]].by[name].games; })[0][0];
    var bucket = all[cur], p = bucket.by[name], rii = cur === 'riichi';
    function pct(n, d) { return d ? Math.round(100 * n / d) + '%' : '—'; }
    var ord = ['1st', '2nd', '3rd', '4th'], colors = ['var(--g)', '#8fd19e', '#f0c36d', '#e58a6b'];
    var bar = p.ranked ? h('div', { class: 'stack', style: 'gap:6px' },
      h('div', { class: 'pbar', role: 'img', 'aria-label': 'Finishes: ' + p.places.map(function (n, i) { return ord[i] + ' ' + n; }).join(', ') },
        p.places.map(function (n, i) { return n ? h('span', { style: 'flex:' + n + ';background:' + colors[i] }, n) : null; })),
      h('div', { class: 'row between small mute' }, p.places.map(function (n, i) { return h('span', null, ord[i] + ' ' + n); }))) : null;
    var log = p.log.slice().sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
    var form = log.slice(0, 8).map(function (x) { return x.rank > 0 ? h('span', { class: 'fchip r' + x.rank }, String(x.rank)) : h('span', { class: 'fchip' }, '·'); });
    var fav = Object.keys(p.kinds).map(function (k) { return [k, p.kinds[k]]; }).sort(function (a, b) { return b[1] - a[1] || a[0].localeCompare(b[0]); }).slice(0, 5);
    var opps = Object.keys(p.opp).map(function (k) { return p.opp[k]; }).sort(function (a, b) { return b.games - a.games || a.name.localeCompare(b.name); });
    function pc(from, to) { return bucket.pairs[JSON.stringify([from, to])] || 0; }
    var dates = log.map(function (x) { return x.at; }).filter(Boolean);
    return h('div', { class: 'stack' }, back, head, renameBlock(),
      kinds.length > 1 ? h('div', { class: 'seg two', role: 'group', 'aria-label': 'Ruleset' }, kinds.map(function (k) {
        return h('button', { class: cur === k[0] ? 'on' : '', 'aria-pressed': cur === k[0] ? 'true' : 'false', onclick: function () { ui.statsRules = k[0]; render(); } }, k[1]);
      })) : null,
      h('div', { class: 'card stack' },
        h('div', { class: 'row between' }, h('strong', null, 'Overview'), h('span', { class: 'pill' }, pl(p.games, 'game'))),
        h('div', { class: 'small' }, 'Finished 1st ' + pl(p.firsts, 'time') + (p.ranked ? ' (' + pct(p.firsts, p.ranked) + ') · average finish ' + (p.finishSum / p.ranked).toFixed(1) : '')),
        bar,
        h('div', { class: 'small' }, 'Won ' + p.wins + ' of ' + pl(p.hands, 'hand') + ' (' + pct(p.wins, p.hands) + ') · self-drawn ' + pct(p.selfDraws, p.wins) + ' of wins'),
        h('div', { class: 'small' }, 'Dealt in ' + pl(p.dealtIn, 'time') + ' (' + pct(p.dealtIn, p.hands) + ' of hands)'),
        p.best ? h('div', { class: 'small' }, 'Best hand: ' + p.best.label) : null,
        dates.length ? h('div', { class: 'small mute' }, 'Played ' + fmtWhen(Math.min.apply(null, dates), true).replace(/,\s*\d+:\d+.*$/, '') + ' – ' + fmtWhen(Math.max.apply(null, dates), true).replace(/,\s*\d+:\d+.*$/, '')) : null),
      form.length ? h('div', { class: 'card stack' }, h('strong', null, 'Recent form'), h('div', { class: 'row', style: 'gap:6px;flex-wrap:wrap' }, form), h('div', { class: 'small mute' }, 'Finishing place in the last ' + pl(form.length, 'game') + ', newest first')) : null,
      fav.length ? h('div', { class: 'card stack' }, h('strong', null, 'Favorite hands'),
        fav.map(function (x) { return h('div', { class: 'row between' }, h('span', null, x[0]), h('b', null, pl(x[1], 'win'))); })) : null,
      opps.length ? h('div', { class: 'card stack' }, h('strong', null, 'Head to head'),
        opps.map(function (o) {
          return h('div', { class: 'stack', style: 'gap:2px' },
            h('div', { class: 'row between' }, h('span', null, 'vs ' + pe(o.name)), h('span', { class: 'small mute' }, pl(o.games, 'game') + ' together')),
            h('div', { class: 'small' }, 'Finished ahead ' + o.ahead + ' · behind ' + o.behind + ' · dealt in to ' + nameOnly(o.name) + ' ' + pc(name, o.name) + '× · ' + nameOnly(o.name) + ' dealt in ' + pc(o.name, name) + '×'));
        })) : null,
      h('div', { class: 'card stack' }, h('strong', null, 'Games'),
        log.slice(0, 12).map(function (x) {
          return h('button', { class: 'plog', onclick: function () { if (x.inProg) { ui.player = null; ui.tab = 'table'; } else { ui.arch = x.id; ui.exp = null; } render(); window.scrollTo(0, 0); } },
            h('span', null, fmtWhen(x.at, true).replace(/,\s*\d+:\d+.*$/, '') + (x.inProg ? ' · in progress' : '')),
            h('span', { class: 'small mute' }, (x.rank > 0 ? ord[x.rank - 1] : '—') + (x.inProg ? ' so far' : '') + ' · ' + x.a + (x.over ? ' · finished' : '')));
        }),
        log.length > 12 ? h('div', { class: 'small mute' }, 'Showing the latest 12 of ' + log.length + '.') : null),
      h('div', { class: 'note' }, 'Counts saved games (the latest 60 are kept) and the game in progress.'));
  }
  function nameOnly(n) { return n; }
  function statsView(list) {
    var all = computeStats(list, replayFor);
    var kinds = [['hk', 'Hong Kong'], ['riichi', 'Riichi']].filter(function (k) { return all[k[0]].games > 0; });
    if (!kinds.length) return h('div', { class: 'card small mute' }, 'Stats appear once a game has at least one hand.');
    var cur = kinds.some(function (k) { return k[0] === ui.statsRules; }) ? ui.statsRules
      : kinds.slice().sort(function (a, b) { return all[b[0]].games - all[a[0]].games; })[0][0];
    var b = all[cur];
    function pct(n, d) { return d ? Math.round(100 * n / d) + '%' : '—'; }
    var people = Object.keys(b.by).map(function (k) { return b.by[k]; }).sort(function (x, y) { return y.games - x.games || y.wins - x.wins || x.name.localeCompare(y.name); });
    var pairs = Object.keys(b.pairs).map(function (k) { var x = JSON.parse(k); return { from: x[0], to: x[1], n: b.pairs[k] }; })
      .sort(function (x, y) { return y.n - x.n || x.from.localeCompare(y.from) || x.to.localeCompare(y.to); }).slice(0, 6);
    return h('div', { class: 'stack' },
      kinds.length > 1 ? h('div', { class: 'seg two', role: 'group', 'aria-label': 'Ruleset' }, kinds.map(function (k) {
        return h('button', { class: cur === k[0] ? 'on' : '', 'aria-pressed': cur === k[0] ? 'true' : 'false', onclick: function () { ui.statsRules = k[0]; render(); } }, k[1]);
      })) : null,
      pairs.length ? h('div', { class: 'card stack' },
        h('strong', null, 'Head to head'),
        h('div', { class: 'small mute' }, 'Who dealt in to whom the most (wins off a discard)'),
        pairs.map(function (x) { return h('div', { class: 'row between' }, h('span', null, pe(x.from) + ' → ' + pe(x.to)), h('b', null, pl(x.n, 'time'))); })) : null,
      people.map(function (p) {
        return h('div', { class: 'card stack' },
          h('div', { class: 'row between' }, h('button', { class: 'plink', onclick: function () { ui.player = p.name; render(); window.scrollTo(0, 0); } }, pe(p.name) + ' ›'), h('span', { class: 'pill' }, pl(p.games, 'game'))),
          h('div', { class: 'small' }, 'Finished 1st ' + pl(p.firsts, 'time') + (p.ranked ? ' · average finish ' + (p.finishSum / p.ranked).toFixed(1) : '')),
          h('div', { class: 'small' }, 'Won ' + p.wins + ' of ' + pl(p.hands, 'hand') + ' (' + pct(p.wins, p.hands) + ') · self-drawn ' + pct(p.selfDraws, p.wins) + ' of wins'),
          h('div', { class: 'small' }, 'Dealt in ' + pl(p.dealtIn, 'time') + ' (' + pct(p.dealtIn, p.hands) + ' of hands)'),
          p.best ? h('div', { class: 'small mute' }, 'Best hand: ' + p.best.label) : null);
      }),
      h('div', { class: 'note' }, 'Counts your ' + pl(b.games, (cur === 'hk' ? 'Hong Kong' : 'Riichi') + ' game') + ' — saved games (the latest 60 are kept) plus the game in progress.'));
  }

  /* ---------- keep the screen on during a game ---------- */
  var WAKE_KEY = 'faantally.wakelock.v1';
  var wake = { sentinel: null, busy: false, failed: false, wanted: (function () { try { return localStorage.getItem(WAKE_KEY) !== 'off'; } catch (e) { return true; } })() };
  function wakeSupported() { return !!(navigator.wakeLock && navigator.wakeLock.request); }
  function syncWakeLock() {
    var want = wake.wanted && !!S && document.visibilityState === 'visible' && wakeSupported();
    if (!want) {
      if (wake.sentinel) { var old = wake.sentinel; wake.sentinel = null; try { old.release().catch(function () { /* already released */ }); } catch (e) { /* ignore */ } }
      return;
    }
    if (wake.sentinel || wake.busy || wake.failed) return;
    wake.busy = true;
    navigator.wakeLock.request('screen').then(function (s) {
      wake.busy = false; wake.sentinel = s;
      s.addEventListener('release', function () { if (wake.sentinel === s) wake.sentinel = null; });
      if (!(wake.wanted && S)) syncWakeLock();
    }, function () {
      wake.busy = false; wake.failed = true;
      if (S && ui.tab === 'settings' && !ui.sheet) render();
    });
  }
  function setWake(on) {
    wake.wanted = on; wake.failed = false;
    try { localStorage.setItem(WAKE_KEY, on ? 'on' : 'off'); } catch (e) { /* ignore */ }
    syncWakeLock(); render();
  }
  document.addEventListener('visibilitychange', function () { wake.failed = false; syncWakeLock(); });
  function wakeCard() {
    var sup = wakeSupported(), on = wake.wanted;
    function b(val, label) { return h('button', { class: on === val ? 'on' : '', 'aria-pressed': on === val ? 'true' : 'false', onclick: function () { setWake(val); } }, label); }
    return h('div', { class: 'card stack' },
      h('div', { class: 'note', style: 'margin-top:0' }, sup ? 'Stops the screen dimming and locking while a game is open. It lets go when you switch apps or lock the phone.' : 'This browser can’t keep the screen on. Raise the auto-lock time in your phone’s settings instead.'),
      sup ? h('div', { class: 'seg two', role: 'group', 'aria-label': 'Keep screen on' }, b(true, 'Keep screen on'), b(false, 'Let it sleep')) : null,
      sup && on && wake.failed ? h('div', { class: 'err' }, 'The browser wouldn’t allow it just now (battery saver or an embedded preview can block it). Switching the option off and on tries again.') : null);
  }

  /* ---------- shareable results card ---------- */
  function resultsData(sess, R) {
    var rii = sess.rules === 'riichi', G = sess.settings, rows = [], settle = [];
    function P(i) { return pe(sess.players[i]); }
    if (rii) {
      var fs = RI.finalScores(R.totals, sess, R.state.pot);
      rows = fs.slice().sort(function (a, b) { return a.rank - b.rank; }).map(function (f) {
        return { rank: f.rank, name: P(f.idx), main: pf(f.points) + ' pts', sub: fmtScore(f.score) + (G.moneyPer1000 ? ' · ' + money(f.money, true, G.currency) : ''), val: f.score };
      });
      if (G.moneyPer1000) settle = E.settleUp(fs.map(function (f) { return f.money; })).map(function (t) { return P(t.from) + ' pays ' + P(t.to) + ' ' + money(t.amt, false, G.currency); });
    } else {
      rows = [0, 1, 2, 3].sort(function (a, b) { return R.totals[b] - R.totals[a]; }).map(function (i, r) {
        return { rank: r + 1, name: P(i), main: hkAmt(R.totals[i], true, true, sess), sub: '', val: R.totals[i] };
      });
      var ppl = R.people || [0, 1, 2, 3].map(function (i) { return { name: sess.players[i], total: R.totals[i] }; });
      ppl.forEach(function (p) { if (p.left) rows.push({ rank: '–', name: pe(p.name) + ' (left)', main: hkAmt(p.total, true, true, sess), sub: '', val: p.total }); });
      settle = E.settleUp(ppl.map(function (p) { return p.total; })).map(function (t) { return pe(ppl[t.from].name) + ' pays ' + pe(ppl[t.to].name) + ' ' + hkAmt(t.amt, false, true, sess); });
    }
    var when = sess.startedAt || Date.now(), date;
    try { date = new Date(when).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }); } catch (e) { date = ''; }
    return {
      riichi: rii, rules: rii ? 'Riichi' : 'Hong Kong', date: date, over: !!R.state.matchOver,
      hands: R.entries.filter(function (en) { return en.kind === 'win' || en.kind === 'draw'; }).length, rows: rows, settle: settle
    };
  }
  function resultsText(d) {
    var lines = ['Tile Tally · ' + d.rules, d.date + ' · ' + pl(d.hands, 'hand') + (d.over ? ' · final' : ''), ''];
    d.rows.forEach(function (r) { lines.push(r.rank + '. ' + r.name + '  ' + r.main + (r.sub ? ' (' + r.sub + ')' : '')); });
    if (d.settle.length) { lines.push('', 'Settle up:'); d.settle.forEach(function (l) { lines.push('• ' + l); }); }
    return lines.join('\n');
  }
  function drawResults(d) {
    var W = 1080, pad = 64, rowH = 124, top = 300, settleH = d.settle.length ? 96 + d.settle.length * 54 : 0;
    var H = top + d.rows.length * rowH + settleH + 130;
    var T = d.riichi ? { bg: '#fff3f9', card: '#ffffff', ink: '#3a1028', mute: '#8a5a72', accent: '#ff2d95', line: '#f4c7dd' }
                     : { bg: '#fbf7e8', card: '#fffdf6', ink: '#1d3a24', mute: '#5f7a66', accent: '#2fb34e', line: '#d6e4c9' };
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d'), FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    g.fillStyle = T.bg; g.fillRect(0, 0, W, H);
    // checkerboard band
    var sq = 36;
    for (var y = 0; y < 2; y++) for (var x = 0; x * sq < W; x++) { g.fillStyle = (x + y) % 2 ? T.bg : T.accent; g.fillRect(x * sq, y * sq, sq, sq); }
    function fit(text, maxW, font) { g.font = font; if (g.measureText(text).width <= maxW) return text; while (text.length > 1 && g.measureText(text + '…').width > maxW) text = text.slice(0, -1); return text + '…'; }
    function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
    g.textBaseline = 'alphabetic';
    g.fillStyle = T.ink; g.font = '800 76px ' + FONT; g.fillText('Tile Tally', pad, 176);
    g.fillStyle = T.mute; g.font = '600 34px ' + FONT;
    g.fillText(d.rules + ' · ' + d.date + ' · ' + pl(d.hands, 'hand'), pad, 230);
    if (d.over) {
      g.font = '700 28px ' + FONT; var tag = d.riichi ? 'FINAL' : 'MATCH COMPLETE', tw = g.measureText(tag).width + 36;
      g.fillStyle = T.accent; rr(W - pad - tw, 128, tw, 52, 26); g.fill();
      g.fillStyle = '#fff'; g.fillText(tag, W - pad - tw + 18, 164);
    }
    var y0 = top;
    d.rows.forEach(function (r, i) {
      var y = y0 + i * rowH;
      g.fillStyle = T.card; rr(pad, y, W - pad * 2, rowH - 18, 24); g.fill();
      g.strokeStyle = i === 0 ? T.accent : T.line; g.lineWidth = i === 0 ? 4 : 2; rr(pad, y, W - pad * 2, rowH - 18, 24); g.stroke();
      g.fillStyle = i === 0 ? T.accent : T.line; g.beginPath(); g.arc(pad + 54, y + (rowH - 18) / 2, 32, 0, Math.PI * 2); g.fill();
      g.fillStyle = i === 0 ? '#fff' : T.ink; g.font = '800 34px ' + FONT; g.textAlign = 'center'; g.fillText(String(r.rank), pad + 54, y + (rowH - 18) / 2 + 12);
      g.textAlign = 'left';
      var colour = r.val > 0.004 ? '#1f9d3f' : r.val < -0.004 ? '#d6403a' : T.ink;
      g.font = '800 42px ' + FONT; g.textAlign = 'right'; g.fillStyle = colour;
      var mainW = g.measureText(r.main).width;
      g.fillText(r.main, W - pad - 32, y + (r.sub ? 52 : 66));
      if (r.sub) { g.font = '600 28px ' + FONT; g.fillStyle = T.mute; g.fillText(r.sub, W - pad - 32, y + 86); mainW = Math.max(mainW, g.measureText(r.sub).width); }
      g.textAlign = 'left'; g.fillStyle = T.ink;
      var nameMax = W - pad * 2 - 120 - mainW - 64;
      g.fillText(fit(r.name, nameMax, '700 42px ' + FONT), pad + 110, y + 66);
    });
    var yy = y0 + d.rows.length * rowH + 16;
    if (d.settle.length) {
      g.fillStyle = T.mute; g.font = '700 28px ' + FONT; g.fillText('SETTLE UP', pad, yy + 30);
      g.fillStyle = T.ink; g.font = '600 36px ' + FONT;
      d.settle.forEach(function (l, i) { g.fillText(fit(l, W - pad * 2, '600 36px ' + FONT), pad, yy + 84 + i * 54); });
      yy += settleH;
    }
    g.fillStyle = T.mute; g.font = '600 26px ' + FONT; g.textAlign = 'center'; g.fillText('Scored with Tile Tally', W / 2, H - 52);
    return c;
  }
  function downloadBlob(blob, fname) {
    try {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = fname; document.body.append(a); a.click(); a.remove();
      toast('Image download started. If nothing happens, press and hold the picture to save it.');
    } catch (e) { toast('Press and hold the picture to save it.'); }
  }
  function shareResultsImage(d, text) {
    var c; try { c = drawResults(d); } catch (e) { toast('Couldn’t make the image on this device.'); return; }
    c.toBlob(function (blob) {
      if (!blob) { toast('Couldn’t make the image on this device.'); return; }
      var fname = 'tile-tally-result-' + isoLocal(Date.now())[0] + '.png';
      try {
        var f = new File([blob], fname, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [f] })) {
          navigator.share({ files: [f], title: 'Tile Tally result', text: text }).catch(function (e) { if (!e || e.name !== 'AbortError') downloadBlob(blob, fname); });
          return;
        }
      } catch (e) { /* fall back to a download */ }
      downloadBlob(blob, fname);
    }, 'image/png');
  }
  function copyText(text, done) {
    function fallback() {
      try { var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast(done || 'Copied.'); }
      catch (e) { toast('Couldn’t copy on this device.'); }
    }
    try { navigator.clipboard.writeText(text).then(function () { toast(done || 'Copied.'); }, fallback); } catch (e) { fallback(); }
  }
  function shareResultsText(text) {
    try { if (navigator.share) { navigator.share({ text: text }).catch(function (e) { if (!e || e.name !== 'AbortError') copyText(text, 'Copied. Paste it into a message.'); }); return; } } catch (e) { /* copy instead */ }
    copyText(text, 'Copied. Paste it into a message.');
  }
  function resultsCard(sess, R) {
    var d = resultsData(sess, R), key = JSON.stringify(d), text = resultsText(d);
    if (!ui.resCache || ui.resCache.key !== key) {
      var url = null; try { url = drawResults(d).toDataURL('image/png'); } catch (e) { /* no canvas: text only */ }
      ui.resCache = { key: key, url: url };
    }
    return h('div', { class: 'card stack' },
      h('strong', null, d.over ? 'Share the final result' : 'Share the standings'),
      ui.resCache.url ? h('img', { class: 'rescard', src: ui.resCache.url, alt: 'Results card. ' + text.replace(/\n+/g, '. '), style: 'width:100%;height:auto;border-radius:12px;border:1.5px solid var(--line)' }) : null,
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn small primary', onclick: function () { shareResultsImage(d, text); } }, 'Share image'),
        h('button', { class: 'btn small', onclick: function () { shareResultsText(text); } }, 'Share text'),
        h('button', { class: 'btn small', onclick: function () { copyText(text); } }, 'Copy text')));
  }
  function resToggleBtn() {
    return h('button', { class: 'btn small' + (ui.resOpen ? ' on' : ''), 'aria-expanded': ui.resOpen ? 'true' : 'false', onclick: function () { ui.resOpen = !ui.resOpen; render(); } }, ui.resOpen ? 'Hide results card' : 'Results card');
  }

  /* ---------- PWA bits ---------- */
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); ui.installEvt = e; if (S && ui.tab === 'settings' && !ui.sheet) render(); });
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !window.__NO_SW__) {
    window.addEventListener('load', function () { try { navigator.serviceWorker.register('sw.js').catch(function () { /* blocked in preview frames */ }); } catch (e) { /* ignore */ } });
  }

  render();
})();
