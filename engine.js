/* Tile Tally — scoring + payment engine (no DOM). Works in browser (window.MJ) and Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MJ = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var WINDS = ['East', 'South', 'West', 'North'];
  var WIND_ZH = ['東', '南', '西', '北'];
  var DRAGONS = ['Red', 'Green', 'White'];
  var DRAGON_ZH = ['中', '發', '白'];
  var FLOWER_ROWS = [
    { name: 'Flowers', tiles: ['Plum', 'Orchid', 'Chrysanthemum', 'Bamboo'], zh: ['梅', '蘭', '菊', '竹'] },
    { name: 'Seasons', tiles: ['Spring', 'Summer', 'Autumn', 'Winter'], zh: ['春', '夏', '秋', '冬'] }
  ];

  var ITEMS = {
    allChow: { label: 'All chow', zh: '平糊', pts: 1 },
    allPung: { label: 'All pung', zh: '對對糊', pts: 3 },
    mixedOne: { label: 'Mixed one suit', zh: '混一色', pts: 3 },
    pureOne: { label: 'Pure one suit', zh: '清一色', pts: 7 },
    seatWind: { label: 'Correct seat wind', zh: '門風', pts: 1 },
    roundWind: { label: 'Correct round wind', zh: '圈風', pts: 1 },
    minorWinds: { label: 'Minor winds', zh: '小四喜', pts: 6 },
    fourGreatWinds: { label: 'Four great winds', zh: '大四喜', pts: 13 },
    dragonPung: { label: 'Dragon pung', zh: '三元牌', pts: 1 },
    minorDragons: { label: 'Minor dragons', zh: '小三元', pts: 5 },
    threeGreatDragons: { label: 'Three great dragons', zh: '大三元', pts: 8 },
    noFlower: { label: 'No flower', zh: '無花', pts: 1 },
    correctFlower: { label: 'Correct flower', zh: '正花', pts: 1 },
    flowerSet: { label: 'Complete flower set', zh: '一臺花', pts: 2 },
    selfDrawn: { label: 'Self-drawn win', zh: '自摸', pts: 1 },
    allConcealed: { label: 'All concealed win', zh: '門前清', pts: 1 },
    lastTile: { label: 'Win on last tile', zh: '海底撈月', pts: 1 },
    lastDiscard: { label: 'Win on last discard', zh: '河底撈魚', pts: 1 },
    robbingKong: { label: 'Robbing a kong', zh: '搶槓', pts: 1 },
    kongReplacement: { label: 'Kong replacement win', zh: '槓上開花', pts: 2 },
    sevenFlowers: { label: 'Seven flowers', zh: '七花', pts: 3 },
    eightFlowers: { label: 'Seven flowers + eighth as replacement', zh: '八仙過海', pts: 8 },
    sevenPairs: { label: 'Seven pairs', zh: '七對子', pts: 4 },
    allConcealedPung: { label: 'All concealed pung', zh: '坎坎糊', pts: 10 },
    allHonors: { label: 'All honors', zh: '字一色', pts: 10 },
    allOnesNines: { label: 'All ones & nines', zh: '清幺九', pts: 10 },
    fourKongs: { label: 'Four kongs', zh: '十八羅漢', pts: 13 },
    nineGates: { label: 'Nine gates', zh: '九子連環', pts: 13 },
    thirteenOrphans: { label: 'Thirteen orphans', zh: '十三么', pts: 13 },
    heaven: { label: 'Blessing of heaven', zh: '天糊', pts: 13 },
    earth: { label: 'Blessing of earth', zh: '地糊', pts: 13 }
  };

  var SPECIALS = ['sevenPairs', 'allConcealedPung', 'allHonors', 'allOnesNines', 'fourKongs', 'nineGates', 'thirteenOrphans', 'heaven', 'earth'];
  var WIN_FLAGS = ['allConcealed', 'lastTile', 'lastDiscard', 'robbingKong', 'kongReplacement'];

  // Pairs that can't be scored together (from the sheet's "does not stack" notes + simple logic).
  var CONFLICTS = [
    ['allConcealedPung', 'allConcealed'], ['allConcealedPung', 'allPung'], ['allConcealedPung', 'allChow'],
    ['allHonors', 'allPung'], ['allHonors', 'mixedOne'], ['allHonors', 'pureOne'], ['allHonors', 'allChow'], ['allHonors', 'allOnesNines'],
    ['allOnesNines', 'allPung'], ['allOnesNines', 'allChow'], ['allOnesNines', 'pureOne'],
    ['fourKongs', 'allPung'], ['fourKongs', 'allChow'], ['fourKongs', 'sevenPairs'],
    ['nineGates', 'allConcealed'], ['nineGates', 'pureOne'], ['nineGates', 'mixedOne'], ['nineGates', 'allPung'],
    ['nineGates', 'allHonors'], ['nineGates', 'allOnesNines'],
    ['thirteenOrphans', 'allConcealed'],
    ['heaven', 'allConcealed'], ['earth', 'allConcealed'], ['heaven', 'earth'],
    ['sevenPairs', 'allConcealed'], ['sevenPairs', 'allPung'], ['sevenPairs', 'allChow'],
    ['sevenPairs', 'allConcealedPung'], ['sevenPairs', 'allOnesNines'], ['sevenPairs', 'nineGates']
  ];
  var ORPHAN_NO = ['mixedOne', 'pureOne', 'allChow', 'allPung', 'sevenPairs', 'allConcealedPung', 'allHonors',
    'allOnesNines', 'fourKongs', 'nineGates'];

  var DEFAULT_SETTINGS = {
    minToWin: 3,
    cap: 13,
    dealerMult: 2,
    groupIncludesPungs: true,
    currency: '$',
    useMoney: false,
    leavePenalty: 2,
    pay: { mode: 'linear', unit: 1, base: 1, every: 1, table: {} }
  };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function round2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }
  function labelOf(id) { return ITEMS[id] ? ITEMS[id].label : id; }

  function blankInput() {
    return {
      suit: 'mixed',            // mixed | mixedOne | pureOne
      sets: 'mixed',            // mixed | chow | pung
      windPungs: [false, false, false, false],
      dragonPungs: [false, false, false],
      pairHonor: 'none',        // none | wind | dragon
      flowers: [false, false, false, false, false, false, false, false],
      sevenFlowers: false,
      specials: [],
      win: { allConcealed: false, lastTile: false, lastDiscard: false, robbingKong: false, kongReplacement: false }
    };
  }

  function mergeSettings(s) {
    var d = clone(DEFAULT_SETTINGS);
    if (!s) return d;
    Object.keys(d).forEach(function (k) {
      if (k === 'pay') { d.pay = Object.assign(d.pay, s.pay || {}); d.pay.table = Object.assign({}, (s.pay && s.pay.table) || {}); }
      else if (s[k] !== undefined) d[k] = s[k];
    });
    return d;
  }

  /* ---------- scoring ---------- */
  function scoreHand(rec, ctx, S) {
    var inp = rec.input || blankInput();
    var errors = [], notes = [], items = [], active = {};
    function put(id, n, label) {
      n = n || 1;
      var it = ITEMS[id];
      items.push({ id: id, label: (label || it.label) + (n > 1 ? ' ×' + n : ''), zh: it.zh, pts: it.pts * n, n: n });
      active[id] = true;
    }
    function has(id) { return !!active[id]; }
    function conflict(a, b) { if (has(a) && has(b)) errors.push(labelOf(a) + ' can’t be combined with ' + labelOf(b) + '.'); }
    function finish(auto) {
      var sum = items.reduce(function (a, b) { return a + b.pts; }, 0);
      var total = Math.min(sum, S.cap);
      var belowMin = !auto && sum < S.minToWin;
      if (rec.winner != null && belowMin) errors.push('Needs at least ' + S.minToWin + ' pts to win — this hand has ' + sum + '.');
      return { items: items, sum: sum, total: total, capped: sum > S.cap, errors: errors, notes: notes, belowMin: belowMin, valid: errors.length === 0, seatIdx: seatIdx };
    }

    if (rec.winner == null) errors.push('Pick the winner.');
    if (rec.winType === 'discard') {
      if (rec.discarder == null) errors.push('Pick who discarded.');
      else if (rec.discarder === rec.winner) errors.push('The discarder can’t also be the winner.');
    }
    var seatIdx = rec.winner == null ? 0 : (rec.winner - ctx.dealer + 4) % 4;
    var fl = inp.flowers, fcount = fl.filter(Boolean).length;

    // Seven flowers: wins automatically, standalone.
    if (inp.sevenFlowers) {
      if (fcount < 7) errors.push('Seven flowers needs 7 or 8 flower tiles ticked.');
      put(fcount === 8 ? 'eightFlowers' : 'sevenFlowers');
      return finish(true);
    }
    if (fcount >= 7) notes.push('You ticked ' + fcount + ' flowers — turn on “Win by seven flowers” if you won that way.');

    // Base hand
    if (inp.suit === 'mixedOne') put('mixedOne');
    if (inp.suit === 'pureOne') put('pureOne');
    if (inp.sets === 'chow') put('allChow');
    if (inp.sets === 'pung') put('allPung');

    // Winds
    var wp = inp.windPungs, wc = wp.filter(Boolean).length;
    var dp = inp.dragonPungs, dc = dp.filter(Boolean).length;
    if (wc + dc > 4) errors.push('That’s more than four pungs/kongs.');
    var windGroup = null;
    if (wc === 4) windGroup = 'fourGreatWinds';
    else if (wc === 3 && inp.pairHonor === 'wind') windGroup = 'minorWinds';
    if (windGroup) put(windGroup);
    if (!windGroup || !S.groupIncludesPungs) {
      if (wp[seatIdx]) put('seatWind');
      if (wp[ctx.roundWind]) put('roundWind');
    }
    // Dragons
    var dragonGroup = null;
    if (dc === 3) dragonGroup = 'threeGreatDragons';
    else if (dc === 2 && inp.pairHonor === 'dragon') dragonGroup = 'minorDragons';
    if (dragonGroup) put(dragonGroup);
    if ((!dragonGroup || !S.groupIncludesPungs) && dc > 0) put('dragonPung', dc);

    // Flowers
    var complete = [0, 1].map(function (t) { return [0, 1, 2, 3].every(function (i) { return fl[t * 4 + i]; }); });
    if (fcount === 0) put('noFlower');
    var correct = 0;
    [0, 1].forEach(function (t) { if (!complete[t] && fl[t * 4 + seatIdx]) correct++; });
    if (correct) put('correctFlower', correct);
    var nSets = complete.filter(Boolean).length;
    if (nSets) put('flowerSet', nSets);

    // Specials + win conditions
    (inp.specials || []).forEach(function (id) { if (ITEMS[id]) put(id); });
    var w = inp.win || {};
    WIN_FLAGS.forEach(function (id) { if (w[id]) put(id); });
    if (rec.winType === 'selfDraw' && !w.kongReplacement) put('selfDrawn');

    // Conflicts
    CONFLICTS.forEach(function (c) { conflict(c[0], c[1]); });
    if (has('thirteenOrphans')) ORPHAN_NO.forEach(function (x) { conflict('thirteenOrphans', x); });
    var honorPungs = wc + dc > 0;
    if (honorPungs) {
      if (inp.sets === 'chow') errors.push('Honor pungs can’t be in an all-chow hand.');
      if (inp.suit === 'pureOne') errors.push('Honor pungs can’t be in a pure one suit hand.');
      ['sevenPairs', 'thirteenOrphans', 'nineGates', 'allOnesNines'].forEach(function (id) {
        if (has(id)) errors.push(labelOf(id) + ' can’t include honor pungs.');
      });
    }
    // Win-type checks
    if (w.kongReplacement && rec.winType !== 'selfDraw') errors.push('Kong replacement win is a self-draw.');
    if (w.lastTile && rec.winType !== 'selfDraw') errors.push('Win on last tile is a self-draw.');
    if (w.lastDiscard && rec.winType !== 'discard') errors.push('Win on last discard is a win off a discard.');
    if (w.robbingKong && rec.winType !== 'discard') errors.push('Robbing a kong is a win off a discard.');
    if (has('heaven')) {
      if (rec.winner !== ctx.dealer) errors.push('Blessing of heaven is the dealer winning with the opening hand.');
      if (rec.winType !== 'selfDraw') errors.push('Blessing of heaven is a self-draw.');
    }
    if (has('earth')) {
      if (rec.winner === ctx.dealer) errors.push('Blessing of earth is won by a non-dealer.');
      if (rec.winType !== 'discard' || rec.discarder !== ctx.dealer) errors.push('Blessing of earth is a win off the dealer’s first discard.');
    }
    return finish(false);
  }

  /* ---------- payments ---------- */
  function pointValue(p, S) {
    var pay = S.pay;
    if (pay.mode === 'doubling') {
      if (p <= 1) return round2(pay.base);
      return round2(pay.base * Math.pow(2, Math.floor((p - 1) / Math.max(1, pay.every))));
    }
    if (pay.mode === 'table') return round2(Number(pay.table[p]) || 0);
    return round2(p * pay.unit);
  }
  function valueWith(mode, p, S) { var t = clone(S); t.pay.mode = mode; return pointValue(p, t); }

  function settle(rec, pts, ctx, S) {
    var V = S.useMoney ? pointValue(pts, S) : round2(pts), m = S.dealerMult || 1, d = ctx.dealer;
    var deltas = [0, 0, 0, 0], transfers = [];
    function xfer(from, to) {
      var amt = round2(V * ((from === d || to === d) ? m : 1));
      deltas[from] -= amt; deltas[to] += amt;
      transfers.push({ from: from, to: to, amt: amt });
    }
    if (rec.winType === 'selfDraw') { for (var i = 0; i < 4; i++) if (i !== rec.winner) xfer(i, rec.winner); }
    else xfer(rec.discarder, rec.winner);
    return { value: V, deltas: deltas.map(round2), transfers: transfers };
  }

  /* ---------- game state replay ---------- */
  function replay(session) {
    var st = { dealer: session.startDealer || 0, roundWind: 0, rotation: 0, handNo: 1, repeats: 0, matchOver: false, matchNo: 1 };
    var totals = [0, 0, 0, 0], entries = [];
    /* who sat where at the start: a seat that was later swapped started with the player who left it */
    var names = [0, 1, 2, 3].map(function (i) {
      var sw = session.hands.filter(function (r) { return r.type === 'swap' && r.seat === i; })[0];
      return sw ? sw.from : (session.players || [])[i];
    });
    var people = names.map(function (n, i) { return { name: n, seat: i, total: 0, hands: 0, wins: 0, left: false }; });
    var cur = people.slice();
    session.hands.forEach(function (rec) {
      var ctx = { dealer: st.dealer, roundWind: st.roundWind, handNo: st.handNo, repeats: st.repeats, matchNo: st.matchNo, matchOver: st.matchOver };
      var entry = { rec: rec, ctx: ctx, deltas: [0, 0, 0, 0], valid: true, errors: [], names: cur.map(function (p) { return p.name; }) };
      if (rec.type === 'swap') {
        entry.kind = 'swap';
        var set = Object.assign({}, rec.settings || session.settings || DEFAULT_SETTINGS, { useMoney: !!(session.settings && session.settings.useMoney) });
        var P = Math.max(0, Number(rec.penalty) || 0), V = set.useMoney ? pointValue(P, set) : round2(P), sd = rec.seat;
        var d = [V, V, V, V]; d[sd] = round2(-3 * V);
        entry.deltas = d; entry.penaltyEach = V;
        d.forEach(function (x, i) { totals[i] = round2(totals[i] + x); });
        var gone = cur[sd]; gone.total = totals[sd]; gone.left = true; gone.afterHand = st.handNo - 1;
        var fresh = { name: rec.to, seat: sd, total: 0, hands: 0, wins: 0, left: false };
        people.push(fresh); cur[sd] = fresh; totals[sd] = 0;
        entry.totalsAfter = totals.slice();
        entries.push(entry);
        return;
      }
      if (rec.type === 'newMatch') {
        entry.kind = 'match';
        st.roundWind = 0; st.rotation = 0; st.repeats = 0; st.matchOver = false; st.matchNo++;
        entry.totalsAfter = totals.slice();
        entries.push(entry);
        return;
      }
      var advance = false;
      if (rec.type === 'draw') { entry.kind = 'draw'; }
      else {
        entry.kind = 'win';
        var sc = scoreHand(rec, ctx, rec.settings);
        entry.sc = sc; entry.valid = sc.valid; entry.errors = sc.errors;
        if (sc.valid) {
          entry.pay = settle(rec, sc.total, ctx, Object.assign({}, rec.settings, { useMoney: !!(session.settings && session.settings.useMoney) }));
          entry.deltas = entry.pay.deltas;
        }
        advance = rec.winner !== st.dealer;
      }
      entry.deltas.forEach(function (d, i) { totals[i] = round2(totals[i] + d); });
      entry.totalsAfter = totals.slice();
      entry.advanced = advance;
      if (rec.type === 'draw' || entry.valid) {
        cur.forEach(function (p) { p.hands++; });
        if (rec.type !== 'draw' && cur[rec.winner]) cur[rec.winner].wins++;
      }
      if (advance) {
        st.dealer = (st.dealer + 1) % 4; st.rotation++; st.repeats = 0;
        if (st.rotation === 4) {
          st.rotation = 0; st.roundWind++;
          if (st.roundWind === 4) { st.roundWind = 3; st.matchOver = true; }
        }
      } else st.repeats++;
      st.handNo++;
      entries.push(entry);
    });
    cur.forEach(function (p, i) { p.total = totals[i]; });
    return { state: st, totals: totals, entries: entries, people: people };
  }

  function settleUp(totals) {
    var cr = [], db = [], out = [];
    totals.forEach(function (v, i) {
      if (v > 0.004) cr.push({ i: i, v: v }); else if (v < -0.004) db.push({ i: i, v: -v });
    });
    cr.sort(function (a, b) { return b.v - a.v; }); db.sort(function (a, b) { return b.v - a.v; });
    while (cr.length && db.length) {
      var amt = round2(Math.min(cr[0].v, db[0].v));
      out.push({ from: db[0].i, to: cr[0].i, amt: amt });
      cr[0].v = round2(cr[0].v - amt); db[0].v = round2(db[0].v - amt);
      if (cr[0].v <= 0.004) cr.shift();
      if (db.length && db[0].v <= 0.004) db.shift();
    }
    return out;
  }

  return {
    WINDS: WINDS, WIND_ZH: WIND_ZH, DRAGONS: DRAGONS, DRAGON_ZH: DRAGON_ZH, FLOWER_ROWS: FLOWER_ROWS,
    ITEMS: ITEMS, SPECIALS: SPECIALS, WIN_FLAGS: WIN_FLAGS, DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    clone: clone, round2: round2, blankInput: blankInput, mergeSettings: mergeSettings,
    scoreHand: scoreHand, pointValue: pointValue, valueWith: valueWith, settle: settle, replay: replay, settleUp: settleUp
  };
});
