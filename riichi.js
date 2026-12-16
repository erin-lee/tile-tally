/* Tile Tally — Riichi engine (no DOM). Attaches to window.MJ.riichi, or module.exports in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.MJ = root.MJ || {}; root.MJ.riichi = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var WINDS = ['East', 'South', 'West', 'North'];
  var DEFAULTS = {
    startPoints: 25000,
    returnPoints: 30000,
    uma: [20, 10, -10, -20],
    moneyPer1000: 0,
    currency: '$',
    length: 'hanchan',          // hanchan = East + South, tonpuu = East only
    honbaValue: 300,
    riichiStick: 1000,
    notenTotal: 3000,
    kiriage: false,             // 4 han 30 fu / 3 han 60 fu count as mangan
    kazoe: true,                // 13+ han counts as yakuman
    daisuushiiDouble: true,
    doubleWindPair4: true,
    leftoverSticksToTop: true
  };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function round2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }
  function ceil100(n) { return Math.ceil(n / 100 - 1e-9) * 100; }
  function mergeSettings(s) {
    var d = clone(DEFAULTS);
    if (!s) return d;
    Object.keys(d).forEach(function (k) { if (s[k] !== undefined) d[k] = s[k]; });
    if (!Array.isArray(d.uma) || d.uma.length !== 4) d.uma = DEFAULTS.uma.slice();
    return d;
  }

  /* ---------- yaku ---------- */
  // c = han when closed, o = han when open (null = closed hand only)
  var YAKU = [
    { id: 'pinfu', label: 'Pinfu', en: 'All chi, no fu', jp: '平和', c: 1, o: null, g: '1' },
    { id: 'iipeikou', label: 'Iipeikou', en: 'Pure double chi', jp: '一盃口', c: 1, o: null, g: '1' },
    { id: 'tanyao', label: 'Tanyao', en: 'All simples', jp: '斷么九', c: 1, o: 1, g: '1' },
    { id: 'yakuhaiSeat', label: 'Seat wind', en: 'Jikaze', jp: '自風', c: 1, o: 1, g: '1', dyn: 'seat' },
    { id: 'yakuhaiRound', label: 'Round wind', en: 'Bakaze', jp: '場風', c: 1, o: 1, g: '1', dyn: 'round' },
    { id: 'yakuhaiWhite', label: 'Haku', en: 'White dragon', jp: '白', c: 1, o: 1, g: '1' },
    { id: 'yakuhaiGreen', label: 'Hatsu', en: 'Green dragon', jp: '發', c: 1, o: 1, g: '1' },
    { id: 'yakuhaiRed', label: 'Chun', en: 'Red dragon', jp: '中', c: 1, o: 1, g: '1' },
    { id: 'haitei', label: 'Haitei', en: 'Last tile draw', jp: '海底摸月', c: 1, o: 1, g: 's', win: 'tsumo' },
    { id: 'houtei', label: 'Houtei', en: 'Last discard', jp: '河底撈魚', c: 1, o: 1, g: 's', win: 'ron' },
    { id: 'rinshan', label: 'Rinshan', en: 'After a kan', jp: '嶺上開花', c: 1, o: 1, g: 's', win: 'tsumo' },
    { id: 'chankan', label: 'Chankan', en: 'Robbing a kan', jp: '搶槓', c: 1, o: 1, g: 's', win: 'ron' },
    { id: 'chiitoitsu', label: 'Chiitoitsu', en: 'Seven pairs', jp: '七對子', c: 2, o: null, g: '2' },
    { id: 'sanshokuDoujun', label: 'Sanshoku doujun', en: 'Mixed triple chi', jp: '三色同順', c: 2, o: 1, g: '2' },
    { id: 'ittsu', label: 'Ittsu', en: 'Pure straight', jp: '一氣通貫', c: 2, o: 1, g: '2' },
    { id: 'toitoi', label: 'Toitoi', en: 'All pons', jp: '對々和', c: 2, o: 2, g: '2' },
    { id: 'sanankou', label: 'Sanankou', en: 'Three closed pons', jp: '三暗刻', c: 2, o: 2, g: '2' },
    { id: 'sanshokuDoukou', label: 'Sanshoku doukou', en: 'Triple pon', jp: '三色同刻', c: 2, o: 2, g: '2' },
    { id: 'sankantsu', label: 'Sankantsu', en: 'Three kans', jp: '三槓子', c: 2, o: 2, g: '2' },
    { id: 'honroutou', label: 'Honroutou', en: 'All terminals & honors', jp: '混老頭', c: 2, o: 2, g: '2' },
    { id: 'shousangen', label: 'Shousangen', en: 'Little three dragons', jp: '小三元', c: 2, o: 2, g: '2' },
    { id: 'chanta', label: 'Chanta', en: 'Terminal or honor in every set', jp: '混全帶么九', c: 2, o: 1, g: '2' },
    { id: 'honitsu', label: 'Honitsu', en: 'Half flush', jp: '混一色', c: 3, o: 2, g: '3' },
    { id: 'junchan', label: 'Junchan', en: 'Terminal in every set', jp: '純全帶么九', c: 3, o: 2, g: '3' },
    { id: 'ryanpeikou', label: 'Ryanpeikou', en: 'Twice pure double chi', jp: '二盃口', c: 3, o: null, g: '3' },
    { id: 'chinitsu', label: 'Chinitsu', en: 'Full flush', jp: '清一色', c: 6, o: 5, g: '3' }
  ];
  var YAKU_BY_ID = {}; YAKU.forEach(function (y) { YAKU_BY_ID[y.id] = y; });

  var YAKUMAN = [
    { id: 'kokushi', label: 'Kokushi musou', en: 'Thirteen orphans', jp: '國士無雙', m: 1, closed: true },
    { id: 'suuankou', label: 'Suuankou', en: 'Four closed pons', jp: '四暗刻', m: 1, closed: true },
    { id: 'daisangen', label: 'Daisangen', en: 'Big three dragons', jp: '大三元', m: 1 },
    { id: 'shousuushii', label: 'Shousuushii', en: 'Little four winds', jp: '小四喜', m: 1 },
    { id: 'daisuushii', label: 'Daisuushii', en: 'Big four winds', jp: '大四喜', m: 2 },
    { id: 'tsuuiisou', label: 'Tsuuiisou', en: 'All honors', jp: '字一色', m: 1 },
    { id: 'chinroutou', label: 'Chinroutou', en: 'All terminals', jp: '清老頭', m: 1 },
    { id: 'ryuuiisou', label: 'Ryuuiisou', en: 'All green', jp: '綠一色', m: 1 },
    { id: 'chuuren', label: 'Chuuren poutou', en: 'Nine gates', jp: '九蓮寶燈', m: 1, closed: true },
    { id: 'suukantsu', label: 'Suukantsu', en: 'Four kans', jp: '四槓子', m: 1 },
    { id: 'tenhou', label: 'Tenhou', en: 'Blessing of heaven', jp: '天和', m: 1, closed: true },
    { id: 'chiihou', label: 'Chiihou', en: 'Blessing of earth', jp: '地和', m: 1, closed: true }
  ];
  var YAKUMAN_BY_ID = {}; YAKUMAN.forEach(function (y) { YAKUMAN_BY_ID[y.id] = y; });

  var YAKUHAI = ['yakuhaiSeat', 'yakuhaiRound', 'yakuhaiWhite', 'yakuhaiGreen', 'yakuhaiRed'];
  var CONFLICTS = [
    ['ryanpeikou', 'iipeikou'], ['honitsu', 'chinitsu'], ['chanta', 'junchan'], ['chanta', 'honroutou'], ['junchan', 'honroutou'],
    ['haitei', 'rinshan'], ['houtei', 'chankan'],
    ['tanyao', 'chanta'], ['tanyao', 'junchan'], ['tanyao', 'honroutou'], ['tanyao', 'honitsu'], ['tanyao', 'ittsu'], ['tanyao', 'shousangen'],
    ['toitoi', 'iipeikou'], ['toitoi', 'ryanpeikou'], ['toitoi', 'ittsu'], ['toitoi', 'sanshokuDoujun'], ['toitoi', 'chanta'], ['toitoi', 'junchan'],
    ['pinfu', 'toitoi'], ['pinfu', 'sanankou'], ['pinfu', 'sanshokuDoukou'], ['pinfu', 'sankantsu'], ['pinfu', 'honroutou'], ['pinfu', 'shousangen'], ['pinfu', 'chiitoitsu']
  ];
  YAKUHAI.forEach(function (y) { CONFLICTS.push(['tanyao', y], ['pinfu', y], ['chiitoitsu', y]); });
  ['pinfu', 'iipeikou', 'ryanpeikou', 'toitoi', 'sanankou', 'sanshokuDoujun', 'ittsu', 'sanshokuDoukou', 'sankantsu', 'chanta', 'junchan', 'shousangen'].forEach(function (y) {
    CONFLICTS.push(['chiitoitsu', y]);
  });

  function blankFuIn() {
    return { wait: 'none', pair: 'none', sets: { openSimple: 0, openTH: 0, closedSimple: 0, closedTH: 0, openKongSimple: 0, openKongTH: 0, closedKongSimple: 0, closedKongTH: 0 } };
  }
  function blankInput() {
    return { open: false, yaku: [], yakuman: [], extraYakuman: 0, dora: 0, doubleRiichi: false, ippatsu: false, fu: 'auto', fuIn: blankFuIn() };
  }

  /* ---------- fu ---------- */
  var SET_FU = { openSimple: 2, openTH: 4, closedSimple: 4, closedTH: 8, openKongSimple: 8, openKongTH: 16, closedKongSimple: 16, closedKongTH: 32 };
  var SET_LABEL = { openSimple: 'Open pon (2–8)', openTH: 'Open pon (1, 9, honor)', closedSimple: 'Closed pon (2–8)', closedTH: 'Closed pon (1, 9, honor)',
    openKongSimple: 'Open kan (2–8)', openKongTH: 'Open kan (1, 9, honor)', closedKongSimple: 'Closed kan (2–8)', closedKongTH: 'Closed kan (1, 9, honor)' };

  function calcFu(fuIn, o, S) {
    var fi = fuIn || blankFuIn(), parts = [['Base', 20]], errs = [], total = 20, nsets = 0, k;
    for (k in SET_FU) nsets += fi.sets[k] || 0;
    if (nsets > 4) errs.push('That’s more than four sets.');
    if (o.pinfu) {
      if (fi.wait !== 'none' || fi.pair !== 'none' || nsets > 0) errs.push('Pinfu has no pons or kans, no yakuhai pair and a two-sided wait — clear the fu helper.');
      total = o.tsumo ? 20 : 30;
      parts = [['Pinfu', total]];
    } else {
      if (!o.open && !o.tsumo) { parts.push(['Closed ron', 10]); total += 10; }
      if (o.tsumo) { parts.push(['Tsumo', 2]); total += 2; }
      if (fi.wait === 'kanchan' || fi.wait === 'penchan' || fi.wait === 'tanki') { parts.push(['Wait', 2]); total += 2; }
      var pf = { none: 0, dragon: 2, seat: 2, round: 2, both: S.doubleWindPair4 ? 4 : 2 }[fi.pair] || 0;
      if (pf) { parts.push(['Yakuhai pair', pf]); total += pf; }
      for (k in SET_FU) { var n = fi.sets[k] || 0; if (n) { parts.push([SET_LABEL[k] + ' ×' + n, n * SET_FU[k]]); total += n * SET_FU[k]; } }
    }
    if (o.open && !o.tsumo && total === 20) { parts.push(['Open-hand minimum', 10]); total = 30; }
    var fu = Math.ceil(total / 10) * 10;
    if (fu !== total) parts.push(['Round up', fu - total]);
    return { fu: fu, parts: parts, errors: errs };
  }

  /* ---------- points ---------- */
  function basicPoints(han, fu, yakuman, S) {
    if (yakuman > 0) return { base: 8000 * yakuman, limit: ['', 'Yakuman', 'Double yakuman', 'Triple yakuman'][yakuman] || yakuman + '× yakuman' };
    if (han >= 13) return S.kazoe ? { base: 8000, limit: 'Kazoe yakuman' } : { base: 6000, limit: 'Sanbaiman' };
    if (han >= 11) return { base: 6000, limit: 'Sanbaiman' };
    if (han >= 8) return { base: 4000, limit: 'Baiman' };
    if (han >= 6) return { base: 3000, limit: 'Haneman' };
    if (han >= 5) return { base: 2000, limit: 'Mangan' };
    var b = fu * Math.pow(2, han + 2);
    if (b >= 2000 || (S.kiriage && ((han === 4 && fu === 30) || (han === 3 && fu === 60)))) return { base: 2000, limit: 'Mangan' };
    return { base: b, limit: null };
  }

  function scoreHand(rec, ctx, S) {
    var inp = rec.input || blankInput(), errors = [], notes = [], yaku = [];
    var tsumo = rec.winType === 'selfDraw', open = !!inp.open;
    var seatIdx = rec.winner == null ? 0 : (rec.winner - ctx.dealer + 4) % 4;
    var isDealer = rec.winner === ctx.dealer;
    var declared = rec.winner != null && !!(rec.riichiBy && rec.riichiBy[rec.winner]);

    if (rec.winner == null) errors.push('Pick the winner.');
    if (!tsumo) {
      if (rec.discarder == null) errors.push('Pick who discarded.');
      else if (rec.discarder === rec.winner) errors.push('The discarder can’t also be the winner.');
    }
    if (declared && open) errors.push('Riichi needs a closed hand.');
    if (inp.ippatsu && !declared) errors.push('Ippatsu needs the winner to have declared riichi.');
    if (inp.doubleRiichi && !declared) errors.push('Double riichi needs the winner to have declared riichi.');

    // Yakuman
    var sel = (inp.yakuman || []).filter(function (id) { return YAKUMAN_BY_ID[id]; });
    var ym = 0;
    sel.forEach(function (id) {
      var y = YAKUMAN_BY_ID[id];
      ym += (id === 'daisuushii' && !S.daisuushiiDouble) ? 1 : y.m;
      if (y.closed && open) errors.push(y.label + ' needs a closed hand.');
    });
    if (sel.length) ym += inp.extraYakuman || 0;
    if (sel.indexOf('tenhou') >= 0 && (!isDealer || !tsumo)) errors.push('Tenhou is the dealer’s tsumo on the first turn.');
    if (sel.indexOf('chiihou') >= 0 && (isDealer || !tsumo)) errors.push('Chiihou is a non-dealer’s tsumo on the first turn.');

    var fuNote = null, han, fu = 0, fuParts = [], dora = Math.max(0, inp.dora || 0);
    if (ym > 0) {
      yaku = sel.map(function (id) { var y = YAKUMAN_BY_ID[id]; return { id: id, label: y.label, jp: y.jp, han: 'Yakuman' }; });
      if (inp.yaku && inp.yaku.length) notes.push('Yakuman scores on its own — other yaku and dora don’t add.');
      han = 13;
    } else {
      var active = {}, yakuHan = 0;
      (inp.yaku || []).forEach(function (id) {
        var y = YAKU_BY_ID[id]; if (!y) return;
        active[id] = true;
        var hn = open ? y.o : y.c;
        if (hn == null) { errors.push(y.label + ' needs a closed hand.'); hn = y.c; }
        if (y.win === 'tsumo' && !tsumo) errors.push(y.label + ' is a tsumo win.');
        if (y.win === 'ron' && tsumo) errors.push(y.label + ' is a ron win.');
        yaku.push({ id: id, label: y.label, jp: y.jp, han: hn }); yakuHan += hn;
      });
      if (declared && !open) {
        if (inp.doubleRiichi) { yaku.unshift({ id: 'doubleRiichi', label: 'Double riichi', jp: '雙立直', han: 2 }); yakuHan += 2; }
        else { yaku.unshift({ id: 'riichi', label: 'Riichi', jp: '立直', han: 1 }); yakuHan += 1; }
        if (inp.ippatsu) { yaku.push({ id: 'ippatsu', label: 'Ippatsu', jp: '一發', han: 1 }); yakuHan += 1; }
      }
      if (!open && tsumo) { yaku.push({ id: 'menzenTsumo', label: 'Menzen tsumo', en: 'Closed self-draw', jp: '門前清自摸和', han: 1 }); yakuHan += 1; }
      CONFLICTS.forEach(function (c) {
        if (active[c[0]] && active[c[1]]) errors.push(YAKU_BY_ID[c[0]].label + ' can’t be combined with ' + YAKU_BY_ID[c[1]].label + '.');
      });
      if (yakuHan === 0 && rec.winner != null) errors.push('No yaku — dora alone can’t win.');
      han = yakuHan + (yakuHan > 0 ? dora : 0);
      // fu
      if (active.chiitoitsu) { fu = 25; fuParts = [['Chiitoitsu', 25]]; }
      else if (inp.fu === 'auto') {
        var f = calcFu(inp.fuIn, { tsumo: tsumo, open: open, pinfu: !!active.pinfu }, S);
        fu = f.fu; fuParts = f.parts; f.errors.forEach(function (m) { errors.push(m); });
      } else { fu = Number(inp.fu) || 30; fuParts = [['Chosen', fu]]; }
      if (han < 5) {
        if (fu === 25 && !active.chiitoitsu) errors.push('25 fu is only for chiitoitsu (seven pairs).');
        if (fu < 30 && !tsumo && !active.chiitoitsu) errors.push('A ron win is at least 30 fu.');
      } else fuNote = 'Fu doesn’t change a 5+ han hand.';
    }

    var bp = basicPoints(han, fu, ym, S);
    var res = { valid: errors.length === 0, errors: errors, notes: notes, yaku: yaku, dora: ym > 0 ? 0 : dora, han: han, fu: fu, fuParts: fuParts, fuNote: fuNote,
      yakuman: ym, limit: bp.limit, base: bp.base, seatIdx: seatIdx, isDealer: isDealer };
    if (!yaku.length && !errors.length) res.valid = false;
    return res;
  }

  function settleWin(rec, sc, ctx, S) {
    var base = sc.base, h = ctx.honba, hv = S.honbaValue, d = ctx.dealer, w = rec.winner, deltas = [0, 0, 0, 0], pays = [];
    function pay(from, amt) { deltas[from] -= amt; deltas[w] += amt; pays.push({ from: from, to: w, amt: amt }); }
    if (rec.winType === 'discard') {
      pay(rec.discarder, ceil100(base * (w === d ? 6 : 4)) + h * hv);
    } else {
      var per = Math.round(h * hv / 3);
      for (var i = 0; i < 4; i++) if (i !== w) pay(i, (w === d || i === d ? ceil100(base * 2) : ceil100(base)) + per);
    }
    return { deltas: deltas, pays: pays };
  }

  function settleDraw(rec, S) {
    var deltas = [0, 0, 0, 0];
    if (rec.drawType === 'abortive') return deltas;
    var t = (rec.tenpai || []).map(Boolean), n = t.filter(Boolean).length;
    if (n === 0 || n === 4) return deltas;
    var pay = S.notenTotal / (4 - n), get = S.notenTotal / n;
    t.forEach(function (isT, i) { deltas[i] = isT ? get : -pay; });
    return deltas.map(round2);
  }

  /* ---------- game replay ---------- */
  function replay(session) {
    var G = session.settings, rounds = G.length === 'tonpuu' ? 1 : 2;
    var st = { dealer: session.startDealer || 0, roundWind: 0, rotation: 0, honba: 0, pot: 0, handNo: 1, matchOver: false };
    var totals = [G.startPoints, G.startPoints, G.startPoints, G.startPoints], entries = [];
    session.hands.forEach(function (rec) {
      var ctx = { dealer: st.dealer, roundWind: st.roundWind, rotation: st.rotation, honba: st.honba, pot: st.pot, handNo: st.handNo, matchOver: st.matchOver };
      var entry = { rec: rec, ctx: ctx, deltas: [0, 0, 0, 0], valid: true, errors: [] };
      function done() { entry.totalsAfter = totals.slice(); entries.push(entry); }
      if (rec.type === 'end') { entry.kind = 'end'; st.matchOver = true; return done(); }
      var rs = mergeSettings(rec.settings), by = (rec.riichiBy || []).map(Boolean), nR = by.filter(Boolean).length, advance = false;
      var deltas = [0, 0, 0, 0];
      if (rec.type === 'draw') {
        entry.kind = 'draw';
        if (rec.drawType !== 'abortive') {
          var tp = (rec.tenpai || []).map(Boolean); by.forEach(function (b, i) { if (b) tp[i] = true; });
          deltas = settleDraw({ drawType: 'exhaustive', tenpai: tp }, rs);
          advance = !tp[st.dealer];
        }
        by.forEach(function (b, i) { if (b) deltas[i] -= rs.riichiStick; });
        st.pot += nR; st.honba++;
      } else {
        entry.kind = 'win';
        var sc = scoreHand(rec, ctx, rs);
        entry.sc = sc; entry.valid = sc.valid; entry.errors = sc.errors;
        if (!sc.valid) { entry.deltas = [0, 0, 0, 0]; st.handNo++; return done(); }   // invalid hand changes nothing
        var p = settleWin(rec, sc, ctx, rs); entry.pay = p;
        deltas = p.deltas.slice();
        by.forEach(function (b, i) { if (b) deltas[i] -= rs.riichiStick; });
        entry.sticksWon = ctx.pot + nR;
        deltas[rec.winner] += entry.sticksWon * rs.riichiStick;
        st.pot = 0;
        if (rec.winner === st.dealer) st.honba++; else { advance = true; st.honba = 0; }
      }
      entry.deltas = deltas.map(round2);
      entry.deltas.forEach(function (d, i) { totals[i] = round2(totals[i] + d); });
      if (advance) {
        st.dealer = (st.dealer + 1) % 4; st.rotation++;
        if (st.rotation === 4) { st.rotation = 0; st.roundWind++; if (st.roundWind >= rounds) { st.roundWind = rounds - 1; st.matchOver = true; } }
      }
      st.handNo++;
      done();
    });
    return { state: st, totals: totals, entries: entries };
  }

  // Final standings with oka/uma and optional money. Leftover sticks go to first place.
  function finalScores(totals, session, pot) {
    var G = session.settings, start = session.startDealer || 0;
    var pts = totals.slice();
    var order = [0, 1, 2, 3].sort(function (a, b) { return pts[b] - pts[a] || ((a - start + 4) % 4) - ((b - start + 4) % 4); });
    if (G.leftoverSticksToTop && pot) pts[order[0]] += pot * G.riichiStick;
    order = [0, 1, 2, 3].sort(function (a, b) { return pts[b] - pts[a] || ((a - start + 4) % 4) - ((b - start + 4) % 4); });
    var oka = (G.returnPoints - G.startPoints) * 4 / 1000, out = [];
    order.forEach(function (idx, r) {
      var score = round2((pts[idx] - G.returnPoints) / 1000 + G.uma[r] + (r === 0 ? oka : 0));
      out[idx] = { idx: idx, rank: r + 1, points: pts[idx], score: score, money: round2(score * G.moneyPer1000) };
    });
    return out;
  }

  return {
    WINDS: WINDS, DEFAULTS: DEFAULTS, YAKU: YAKU, YAKU_BY_ID: YAKU_BY_ID, YAKUMAN: YAKUMAN, YAKUMAN_BY_ID: YAKUMAN_BY_ID,
    SET_FU: SET_FU, SET_LABEL: SET_LABEL, clone: clone, mergeSettings: mergeSettings, blankInput: blankInput, blankFuIn: blankFuIn,
    calcFu: calcFu, basicPoints: basicPoints, scoreHand: scoreHand, settleWin: settleWin, settleDraw: settleDraw, replay: replay, finalScores: finalScores
  };
});
