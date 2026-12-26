/* site.js — 청구부터 묻는다 / CLAIM FIRST
 *  · 모드 칩(스냅샷 / 라이브 API)
 *  · 2사 대조 렌더 (compare.html)
 *  · 내 질문 카드 렌더 · PNG 저장 · 문구 복사 (card.html)
 * 데이터: window.GENRANK_SNAPSHOT, window.KNIA_DISCLOSURE (data/*.js) + window.GenRankAdapter
 */
(function () {
  'use strict';

  var AD = window.GenRankAdapter || null;
  var KNIA = window.KNIA_DISCLOSURE || null;
  var SNAP = window.GENRANK_SNAPSHOT || null;

  // ───────────────────────────── helpers
  function fmtX(v, d) {
    if (v === null || v === undefined || isNaN(v)) return '—';
    return Number(v).toFixed(d === undefined ? 2 : d);
  }
  function fmtPct(v, d) { return v === null || v === undefined ? '—' : fmtX(v, d === undefined ? 2 : d) + '%'; }
  function fmtScore(v) { return v === null || v === undefined || isNaN(v) ? '—' : Number(v).toFixed(1); }
  function fmtPP(v) {
    if (v === null || v === undefined || isNaN(v)) return '—';
    if (Math.abs(v) < 0.005) return '±0.00%p';
    return (v > 0 ? '+' : '−') + Math.abs(v).toFixed(2) + '%p';
  }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function round2(v) { return Math.round(v * 100) / 100; }
  function orderStat(values, key, lowerBetter) {
    if (values[key] === null || values[key] === undefined) return null;
    var v = values[key];
    var arr = Object.keys(values).map(function (k) { return values[k]; }).filter(function (x) { return x !== null && x !== undefined; });
    var pos = 0;
    if (lowerBetter) pos = arr.filter(function (x) { return x < v - 1e-9; }).length + 1;
    else pos = arr.filter(function (x) { return x > v + 1e-9; }).length + 1;
    var tie = arr.filter(function (x) { return Math.abs(x - v) < 1e-9; }).length > 1;
    return { pos: pos, n: arr.length, tie: tie };
  }
  function ordText(o, higher) {
    if (!o) return '—';
    return o.pos + '번째로 ' + (higher ? '높음' : '낮음') + (o.tie ? '(공동)' : '');
  }

  function kniaIndex(K) {
    var idx = { claims: {}, auto: {}, civil: {}, payLong: {}, payAuto: {} };
    if (!K) return idx;
    (K.claims.rows || []).forEach(function (r) { idx.claims[r.knia_name] = r.long; if (r.auto) idx.auto[r.knia_name] = r.auto; });
    (K.payment_speed.rows || []).forEach(function (r) { idx.payLong[r.knia_name] = r.long; if (r.auto) idx.payAuto[r.knia_name] = r.auto; });
    (K.civil.rows || []).forEach(function (r) { idx.civil[r.knia_name] = r; });
    idx.avgClaimsLong = K.claims.industry_avg.long;
    idx.avgClaimsAuto = K.claims.industry_avg.auto;
    idx.avgPayLong = K.payment_speed.industry_avg.long;
    idx.avgPayAuto = K.payment_speed.industry_avg.auto;
    idx.firms = (K.claims.rows || []).map(function (r) { return r.knia_name; });
    return idx;
  }
  var KIDX = kniaIndex(KNIA);

  function valuesOf(map, pick) {
    var out = {};
    Object.keys(map).forEach(function (k) { if (map[k]) out[k] = pick(map[k]); });
    return out;
  }

  // ───────────────────────────── mode chip
  function patchMode() {
    var chip = document.getElementById('modeChip');
    if (!chip) return;
    if (!AD) return;
    if (AD.state && AD.state.live) {
      chip.textContent = '라이브 API 연결';
      chip.classList.add('live');
    } else if (AD.state && AD.state.source === 'snapshot-fallback') {
      chip.textContent = '저장된 스냅샷(라이브 오류)';
    } else {
      var s = AD.snapshot ? AD.snapshot() : SNAP;
      var ed = s && s.meta && s.meta.edition ? s.meta.edition : '';
      chip.textContent = '저장된 스냅샷' + (ed ? ' · ' + ed : '');
    }
  }

  // ───────────────────────────── compare
  function initCompare() {
    var body = document.getElementById('compare-body');
    if (!body) return;
    var selA = document.getElementById('sel-a');
    var selB = document.getElementById('sel-b');
    var snap = (AD && AD.snapshot()) || SNAP;
    if (!snap) { body.innerHTML = '<p class="small">데이터를 불러오지 못했습니다.</p>'; return; }

    var params = new URLSearchParams(window.location.search);
    if (params.get('a') && snap.insurers.some(function (i) { return i.id === params.get('a'); })) selA.value = params.get('a');
    if (params.get('b') && snap.insurers.some(function (i) { return i.id === params.get('b'); })) selB.value = params.get('b');

    function diffText(a, b, unit, digits, lowerBetter) {
      if (a === null || a === undefined || b === null || b === undefined) return '—';
      var d = round2(a - b);
      var word = Math.abs(d) < 0.005 ? '같음' : (d > 0 ? 'A가 높음' : 'A가 낮음');
      var arrow = Math.abs(d) < 0.005 ? '' : ' <b>' + fmtPP(d).replace('%p', unit === '%p' ? '%p' : ' ' + unit) + '</b>';
      var hint = '';
      if (Math.abs(d) >= 0.005 && (unit === '%p' || unit === '건' || unit === '일')) {
        hint = '';
      }
      return word + arrow + hint;
    }

    function render() {
      var A = snap.insurers.filter(function (i) { return i.id === selA.value; })[0];
      var B = snap.insurers.filter(function (i) { return i.id === selB.value; })[0];
      if (!A || !B) return;
      var qClaim = snap.questions.filter(function (q) { return q.id === 'claim'; })[0];
      var multi = 1; // basic

      function qrank(ins, qid) {
        var x = (ins.question_ranks || []).filter(function (r) { return r.question_id === qid; })[0];
        return x || null;
      }
      function headCell(ins) {
        return '<th><span class="cn">' + esc(ins.name) + '</span><span class="cs">' + esc(ins.type_label) + ' · AI 종합 ' + ins.category_rank + '위 ' + fmtScore(ins.category_score) + '점</span></th>';
      }
      function qList(ins) {
        if (!ins.question_ranks || !ins.question_ranks.length) return '—';
        return ins.question_ranks.slice().sort(function (x, y) {
          var qx = snap.questions.filter(function (q) { return q.id === x.question_id; })[0];
          var qy = snap.questions.filter(function (q) { return q.id === y.question_id; })[0];
          return (qx ? qx.order : 99) - (qy ? qy.order : 99);
        }).map(function (x) {
          var q = snap.questions.filter(function (q) { return q.id === x.question_id; })[0];
          return '<span class="tag" style="margin:2px 4px 2px 0">' + esc(q ? q.short : x.question_id) + ' ' + x.rank + '위</span>';
        }).join('');
      }
      function mentionsSum(ins) {
        return (ins.ai_mentions_4w.surfaces || []).reduce(function (a, b) { return a + b; }, 0);
      }

      var rows = [];
      rows.push('<tr class="sec"><td colspan="4">AI가 말한 것 — GenRank.com 보험 카테고리, ' + esc(snap.meta.edition) + ' 에디션(' + esc(snap.meta.week_start) + ' 측정)</td></tr>');

      // category rank
      rows.push(row('보험 카테고리 순위·점수', '<b>보험 카테고리 순위</b>80곳 중 · 점수는 질문 7개 합산',
        insVal(A, function (i) { return i.category_rank + '위'; }, function (i) { return fmtScore(i.category_score) + '점'; }),
        insVal(B, function (i) { return i.category_rank + '위'; }, function (i) { return fmtScore(i.category_score) + '점'; }),
        diffText(A.category_score, B.category_score, '점') + '<br>점수 차이 기준'));

      // claim question
      var aC = qrank(A, 'claim'), bC = qrank(B, 'claim');
      rows.push(row('청구 질문 순위·점수', '<b>“보험금 청구 빠르고 잘 주는 보험사 어디야?”</b>질문 상위 10위 기준',
        insVal(A, function () { return aC ? aC.rank + '위' : '순위 밖'; }, function () { return aC ? fmtScore(aC.score) + '점 · ' + aC.mentions + ' 답변' : '10위 밖'; }),
        insVal(B, function () { return bC ? bC.rank + '위' : '순위 밖'; }, function () { return bC ? fmtScore(bC.score) + '점 · ' + bC.mentions + ' 답변' : '10위 밖'; }),
        (aC && bC) ? (diffText(aC.score, bC.score, '점') + '<br>점수 차이 기준') : (aC ? 'A만 상위 10위' : (bC ? 'B만 상위 10위' : '둘 다 상위 10위 밖'))));

      // question coverage
      rows.push(row('AI 질문 7개 중 상위 10위', '<b>상위 10위에 오른 질문</b>질문별 순위와 점수는 보험사 상세 참고',
        qList(A) || '—', qList(B) || '—',
        '진입 질문 수: A ' + (A.question_ranks || []).length + '개 · B ' + (B.question_ranks || []).length + '개'));

      // mentions
      rows.push(row('AI 서비스별 언급 합계', '<b>최근 4주 6개 AI 서비스 언급 답변 수 합</b>서비스당 답변 28개 기준',
        mentionsSum(A) + '<small>/ 168</small>', mentionsSum(B) + '<small>/ 168</small>',
        diffText(mentionsSum(A), mentionsSum(B), '개')));

      // disclosure section
      rows.push('<tr class="sec"><td colspan="4">공시가 말한 것 — 손해보험협회 소비자포털, ' + esc(KNIA.claims.basis_label) + ' (부지급률·해지비율·지급기간) · ' + esc(KNIA.civil.basis_label) + ' (민원)</td></tr>');

      function kn(ins) { return ins.type === 'nonlife' ? ins.knia_name : null; }

      function discRow(label, sub, getter) {
        var ka = kn(A), kb = kn(B);
        var va = ka ? getter(ka) : null, vb = kb ? getter(kb) : null;
        var aHtml = ka ? (va.html || '—') : '—';
        var bHtml = kb ? (vb.html || '—') : '—';
        var cls = (!ka || !kb) ? 'none' : '';
        var d;
        if (!ka && !kb) d = '둘 다 손해보험사가 아니어서 공시 대상이 아닙니다';
        else if (!ka) d = esc(A.name) + '은(는) ' + esc(A.type_label) + ' — 손해보험협회 공시 대상이 아닙니다';
        else if (!kb) d = esc(B.name) + '은(는) ' + esc(B.type_label) + ' — 손해보험협회 공시 대상이 아닙니다';
        else if (va.num === null || vb.num === null) d = '공시 값 없음(공란)';
        else d = diffText(va.num, vb.num, va.unit, 2, va.lowerBetter);
        return '<tr class="' + cls + '"><th class="rowh"><b>' + label + '</b>' + sub + '</th>' +
          '<td class="v">' + aHtml + '</td><td class="v">' + bHtml + '</td><td class="d">' + d + '</td></tr>';
      }

      var longDist = valuesOf(KIDX.claims, function (r) { return r['부지급률_E_pct']; });
      var autoDist = valuesOf(KIDX.auto, function (r) { return r['부지급률_E_pct']; });
      var hDist = valuesOf(KIDX.claims, function (r) { return r['청구이후해지비율_H_pct']; });
      var claimCivDist = {}; var totalCivDist = {};
      KIDX.firms.forEach(function (k) { if (KIDX.civil[k]) { claimCivDist[k] = KIDX.civil[k].claim_type.cur_per_100k; totalCivDist[k] = KIDX.civil[k].total.cur_per_100k; } });
      var payDist = valuesOf(KIDX.payLong, function (r) { return r['신속지급_비율_D_pct']; });

      rows.push(discRow('장기 부지급률', '낮을수록 부지급 비중 작음',
        function (k) {
          var v = KIDX.claims[k] && KIDX.claims[k]['부지급률_E_pct'];
          var o = orderStat(longDist, k, true);
          return { num: v, unit: '%p', lowerBetter: true, html: fmtPct(v) + '<small>업계평균 ' + fmtPct(KIDX.avgClaimsLong['부지급률_E_pct']) + ' · ' + ordText(o, false) + '</small>' };
        }));
      rows.push(discRow('청구 후 해지비율(장기)', '청구 계약건 대비',
        function (k) {
          var v = KIDX.claims[k] && KIDX.claims[k]['청구이후해지비율_H_pct'];
          return { num: v, unit: '%p', lowerBetter: true, html: v === null ? '공란' : fmtPct(v) + '<small>업계평균 ' + fmtPct(KIDX.avgClaimsLong['청구이후해지비율_H_pct']) + '</small>' };
        }));
      rows.push(discRow('보상(보험금) 민원', '보유계약 십만 건당 환산',
        function (k) {
          var c = KIDX.civil[k]; var v = c.claim_type.cur_per_100k;
          var o = orderStat(claimCivDist, k, true);
          return { num: v, unit: '건', lowerBetter: true, html: fmtX(v) + '<small>건 · 전분기 ' + fmtX(c.claim_type.prev_per_100k) + ' · ' + ordText(o, false) + '</small>' };
        }));
      rows.push(discRow('전체 민원', '보유계약 십만 건당 환산',
        function (k) {
          var c = KIDX.civil[k]; var v = c.total.cur_per_100k;
          var o = orderStat(totalCivDist, k, true);
          return { num: v, unit: '건', lowerBetter: true, html: fmtX(v) + '<small>건 · 전분기 ' + fmtX(c.total.prev_per_100k) + ' · ' + ordText(o, false) + '</small>' };
        }));
      rows.push(discRow('신속지급 비율(장기)', '약관 기한(3영업일·7일) 내 지급',
        function (k) {
          var r = KIDX.payLong[k]; if (!r) return { num: null, html: '—' };
          var v = r['신속지급_비율_D_pct']; var o = orderStat(payDist, k, false);
          return { num: v, unit: '%p', lowerBetter: false, html: fmtPct(v) + '<small>업계평균 ' + fmtPct(KIDX.avgPayLong['신속지급_비율_D_pct']) + ' · ' + ordText(o, true) + '</small>' };
        }));
      rows.push(discRow('신속지급 평균기간(장기)', '접수부터 지급까지(영업일)',
        function (k) {
          var r = KIDX.payLong[k]; if (!r) return { num: null, html: '—' };
          return { num: r['신속지급_평균기간_C_일'], unit: '일', lowerBetter: true, html: fmtX(r['신속지급_평균기간_C_일']) + '일<small>업계평균 ' + fmtX(KIDX.avgPayLong['신속지급_평균기간_C_일']) + '일</small>' };
        }));
      rows.push(discRow('추가소요 지급 비율(장기)', '기한 초과 지급 비중',
        function (k) {
          var r = KIDX.payLong[k]; if (!r) return { num: null, html: '—' };
          return { num: r['추가소요_비율_H_pct'], unit: '%p', lowerBetter: true, html: fmtPct(r['추가소요_비율_H_pct']) + '<small>업계평균 ' + fmtPct(KIDX.avgPayLong['추가소요_비율_H_pct']) + '</small>' };
        }));
      rows.push(discRow('자동차 부지급률', '자동차보험 공시(11개사)',
        function (k) {
          var r = KIDX.auto[k]; if (!r) return { num: null, html: '<span class="dim">자동차 공시 없음</span>' };
          var v = r['부지급률_E_pct']; var o = orderStat(autoDist, k, true);
          return { num: v, unit: '%p', lowerBetter: true, html: fmtPct(v) + '<small>업계평균 ' + fmtPct(KIDX.avgClaimsAuto['부지급률_E_pct']) + ' · ' + ordText(o, false) + '</small>' };
        }));
      rows.push(discRow('자동차 신속지급 비율', '자동차보험 공시(11개사)',
        function (k) {
          var r = KIDX.payAuto[k]; if (!r) return { num: null, html: '<span class="dim">자동차 공시 없음</span>' };
          return { num: r['신속지급_비율_D_pct'], unit: '%p', lowerBetter: false, html: fmtPct(r['신속지급_비율_D_pct']) + '<small>업계평균 ' + fmtPct(KIDX.avgPayAuto['신속지급_비율_D_pct']) + '</small>' };
        }));

      body.innerHTML =
        '<div class="ledger-wrap"><table class="cmp-table">' +
        '<thead><tr><th class="rowh">항목</th>' + headCell(A) + headCell(B) + '<th class="d">A − B · 차이</th></tr></thead>' +
        '<tbody>' + rows.join('') + '</tbody></table></div>';

      if (window.history && window.history.replaceState) {
        var q = '?a=' + encodeURIComponent(A.id) + '&b=' + encodeURIComponent(B.id);
        window.history.replaceState(null, '', q);
      }
    }

    function insVal(ins, main, sub) {
      return esc(main(ins)) + '<small>' + esc(sub(ins)) + '</small>';
    }
    function row(label, subHtml, aHtml, bHtml, diff) {
      return '<tr><th class="rowh"><b>' + label + '</b>' + subHtml + '</th>' +
        '<td class="v">' + aHtml + '</td>' +
        '<td class="v">' + bHtml + '</td>' +
        '<td class="d">' + diff + '</td></tr>';
    }

    selA.addEventListener('change', render);
    selB.addEventListener('change', render);
    render();
  }

  // ───────────────────────────── card page
  var WORRIES = {
    claim: {
      label: '보험금 청구가 거절될까 봐',
      match: 'claim',
      nearest: null,
      checklist: [
        '청구 서류를 접수하면 접수증과 처리 기한을 확인한다',
        '부지급·감액 통지를 받으면 사유와 약관 근거를 서면으로 요청한다',
        '고지의무 위반·면책 주장에는 가입 전 알림 기록을 대조한다',
        '해결되지 않으면 금융감독원·손해보험협회 민원 절차를 확인한다'
      ],
      note: 'GenRank.com이 AI에게 묻는 보험 질문 7개 중 보험금 청구를 직접 묻는 질문은 이 1개뿐입니다.'
    },
    renewal: {
      label: '갱신 때 보험료가 오를까 봐',
      match: null,
      nearest: 'trust',
      checklist: [
        '갱신 주기와 갱신 때 보험료가 다시 계산되는지 약관에서 확인한다',
        '비갱신형 전환 가능 여부와 보험료 차이를 같은 조건으로 비교한다',
        '갱신 거절·보장 축소 조건이 있는지 확인한다'
      ],
      note: 'AI가 받는 7개 질문에는 보험료 갱신을 직접 묻는 질문이 없습니다.'
    },
    surrender: {
      label: '해지하면 돌려받을 게 적을까 봐',
      match: null,
      nearest: 'trust',
      checklist: [
        '해지 전에 감액완납·납입유예가 가능한지 확인한다',
        '해약환급금 예시표와 지금까지 낸 보험료를 맞춰 본다',
        '‘청구 후 해지비율’은 해지 사유를 말해 주지 않는다는 점을 기억한다'
      ],
      note: 'AI가 받는 7개 질문에는 해지·환급금을 직접 묻는 질문이 없습니다.'
    },
    terms: {
      label: '약관이 어려워 못 알아볼까 봐',
      match: null,
      nearest: 'trust',
      checklist: [
        '면책·감액·대기기간(예: 90일) 조항을 먼저 찾는다',
        '청구 서류 목록과 제출 기한을 확인한다',
        '다툼이 생기면 금융감독원 분쟁조정 절차를 알아 둔다'
      ],
      note: 'AI가 받는 7개 질문에는 약관·면책을 직접 묻는 질문이 없습니다.'
    },
    agent: {
      label: '설계사 말만 믿게 될까 봐',
      match: null,
      nearest: 'trust',
      checklist: [
        '설계사 설명과 약관 내용이 같은지 상품설명서로 대조한다',
        '보험료·보장 비교는 나이·갱신·만기 조건을 맞춰서 한다',
        '권유받은 상품명과 특약을 직접 적어 둔다'
      ],
      note: 'AI가 받는 7개 질문에는 설계사·설명을 직접 묻는 질문이 없습니다.'
    },
    complaint: {
      label: '가입 후 민원·불만이 생길까 봐',
      match: null,
      nearest: 'claim',
      checklist: [
        '민원은 자체접수·대외접수로 나뉘고 보유계약 10만 건당 환산건수로 비교한다',
        '유형별 ‘보상(보험금)’ 민원을 따로 확인한다',
        '민원 건수는 회사 규모·상품 구성에 따라 달라진다는 점을 감안한다'
      ],
      note: 'AI가 받는 7개 질문에는 민원을 직접 묻는 질문이 없습니다. 가장 가까운 질문은 보험금 청구 질문입니다.'
    }
  };

  function initCard() {
    var form = document.getElementById('cardForm');
    if (!form) return;
    var canvas = document.getElementById('shareCanvas');
    var ctx = canvas.getContext('2d');
    var result = document.getElementById('cardResult');
    var selIns = document.getElementById('sel-ins');
    var statusEl = document.getElementById('cardStatus');
    var snap = (AD && AD.snapshot()) || SNAP;
    if (!snap) return;

    var KEY = 'claimfirst.card.v1';
    var saved = {};
    try { saved = JSON.parse(window.localStorage.getItem(KEY) || '{}') || {}; } catch (err) { saved = {}; }
    if (saved.worry && WORRIES[saved.worry]) {
      var r = form.querySelector('input[name="worry"][value="' + saved.worry + '"]');
      if (r) r.checked = true;
    }
    if (saved.insurer && selIns.querySelector('option[value="' + saved.insurer + '"]')) selIns.value = saved.insurer;

    function current() {
      var w = (form.querySelector('input[name="worry"]:checked') || {}).value || 'claim';
      return { worryId: w, worry: WORRIES[w], insurerId: selIns.value, insurer: findIns(snap, selIns.value) };
    }
    function persist() {
      var c = current();
      try { window.localStorage.setItem(KEY, JSON.stringify({ worry: c.worryId, insurer: c.insurerId || '' })); } catch (err) { /* ignore */ }
    }
    function findIns(s, id) { return (s.insurers || []).filter(function (i) { return i.id === id; })[0] || null; }
    function findQ(s, id) { return (s.questions || []).filter(function (q) { return q.id === id; })[0] || null; }
    function insByName(s, name) { return (s.insurers || []).filter(function (i) { return i.name === name; })[0] || null; }
    function qrank(ins, qid) { return ((ins && ins.question_ranks) || []).filter(function (x) { return x.question_id === qid; })[0] || null; }

    function discSummary(ins) {
      // 반환: {type, rows:[{label, value, note}]} or null
      if (!ins) return null;
      if (ins.type !== 'nonlife') {
        return { type: ins.type, reason: ins.type === 'life'
          ? '생명보험사라 손해보험협회 공시(부지급률·민원) 대상이 아닙니다.'
          : '보험사가 아닌 비교 플랫폼이라 공시 대상이 아닙니다.' };
      }
      var k = ins.knia_name;
      var cl = KIDX.claims[k], civ = KIDX.civil[k], pl = KIDX.payLong[k];
      if (!cl) return null;
      var longDist = valuesOf(KIDX.claims, function (r) { return r['부지급률_E_pct']; });
      var claimCivDist = {}; KIDX.firms.forEach(function (kk) { if (KIDX.civil[kk]) claimCivDist[kk] = KIDX.civil[kk].claim_type.cur_per_100k; });
      var rows = [
        { label: '장기 부지급률', value: fmtPct(cl['부지급률_E_pct']), note: '업계평균 ' + fmtPct(KIDX.avgClaimsLong['부지급률_E_pct']) + ' · 16개사 중 ' + ordText(orderStat(longDist, k, true), false) },
        { label: '청구 후 해지비율', value: cl['청구이후해지비율_H_pct'] === null ? '공란' : fmtPct(cl['청구이후해지비율_H_pct']), note: '업계평균 ' + fmtPct(KIDX.avgClaimsLong['청구이후해지비율_H_pct']) },
        { label: '보상(보험금) 민원', value: fmtX(civ.claim_type.cur_per_100k) + '건', note: '십만 건당 · 16개사 중 ' + ordText(orderStat(claimCivDist, k, true), false) },
        { label: '신속지급 비율(장기)', value: pl ? fmtPct(pl['신속지급_비율_D_pct']) : '—', note: '업계평균 ' + fmtPct(KIDX.avgPayLong['신속지급_비율_D_pct']) }
      ];
      return { type: 'nonlife', rows: rows };
    }

    function render() {
      var c = current();
      var w = c.worry;
      var q = w.match ? findQ(snap, w.match) : null;
      var nearestQ = w.nearest ? findQ(snap, w.nearest) : null;
      var html = '';
      var verdictNum = q ? '1' : '0';
      html += '<div class="verdict"><div class="n">' + verdictNum + '<small> / 7 질문</small></div>';
      if (q) {
        html += '<h2>“' + esc(q.text) + '” — 이 질문 하나가 내 걱정을 직접 묻습니다.</h2>';
        html += '<p>' + esc(w.note || '') + ' AI 1위는 <b>' + esc(q.top10[0].name) + '</b>(' + fmtScore(q.top10[0].score) + '점), 2위 ' + esc(q.top10[1].name) + ', 3위 ' + esc(q.top10[2].name) + '입니다. <a href="q/' + esc(q.slug) + '.html">질문 상세 보기 →</a></p>';
        html += '</div>';
        html += '<h3 style="font-family:var(--serif);font-size:18px;margin-top:16px">AI 상위 3곳</h3><div>' + q.top10.slice(0, 3).map(function (t) {
          return '<div class="rail on"><span class="lbl">' + t.rank + '위 ' + esc(t.name) + '</span><span class="track"><span class="bar" style="display:block;width:' + Math.max(2, t.score / q.top10[0].score * 100).toFixed(1) + '%"></span></span><span class="val">' + fmtScore(t.score) + '</span></div>';
        }).join('') + '</div>';
      } else {
        html += '<h2>GenRank.com이 AI에게 묻는 보험 질문 7개에는,<br>이 걱정을 직접 묻는 질문이 없습니다.</h2>';
        html += '<p>' + esc(w.note || '') + '</p></div>';
        if (nearestQ) {
          html += '<div class="notice" style="margin-top:14px"><span class="stamp">가장 가까운 질문(직접 묻는 질문은 아님)</span><b><a href="q/' + esc(nearestQ.slug) + '.html">' + esc(nearestQ.text) + '</a></b> — AI 1위 ' + esc(nearestQ.top10[0].name) + '(' + fmtScore(nearestQ.top10[0].score) + '점).</div>';
        }
      }

      // insurer block
      var ins = c.insurer;
      if (ins) {
        var qr = qrank(ins, 'claim');
        html += '<h3 style="font-family:var(--serif);font-size:18px;margin-top:22px">' + esc(ins.name) + ' — AI 추천과 공시</h3>';
        html += '<p class="small">AI 보험 카테고리 ' + ins.category_rank + '위(' + fmtScore(ins.category_score) + '점) · 청구 질문 ' + (qr ? qr.rank + '위(' + fmtScore(qr.score) + '점)' : '10위 밖') + ' · <a href="insurer/' + esc(ins.id) + '.html">보험사 상세 →</a></p>';
        var ds = discSummary(ins);
        if (ds && ds.rows) {
          html += '<div class="kpi">' + ds.rows.map(function (r) {
            return '<div><div class="k">' + esc(r.label) + '</div><div class="v">' + esc(r.value) + '</div><div class="d">' + esc(r.note) + '</div></div>';
          }).join('') + '</div>';
        } else if (ds && ds.reason) {
          html += '<div class="notice" style="margin-top:12px"><span class="stamp">공시 없음</span>' + esc(ds.reason) + '</div>';
        }
      }

      html += '<h3 style="font-family:var(--serif);font-size:18px;margin-top:24px">내 체크리스트</h3><ul class="checks">' +
        w.checklist.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
      html += '<p class="tiny" style="margin-top:12px">입력한 내용은 이 브라우저(localStorage)에만 저장됩니다. 서버로 보내지 않습니다.</p>';
      result.innerHTML = html;

      drawCard(c);
    }

    // ── canvas share card
    function font(weight, size, serif) {
      return weight + ' ' + size + 'px ' + (serif ? '"Noto Serif KR","Noto Serif CJK KR","Nanum Myeongjo",Georgia,serif' : '"Noto Sans KR","Noto Sans CJK KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif');
    }
    function wrapLines(ctx, text, maxW) {
      // 한글은 글자 단위로 줄바꿈하되 공백을 우선한다
      var words = String(text).split(/(\s+)/);
      var lines = [];
      var line = '';
      for (var i = 0; i < words.length; i++) {
        var w = words[i];
        if (ctx.measureText(line + w).width <= maxW) { line += w; continue; }
        if (line.trim()) { lines.push(line.trim()); line = ''; }
        if (ctx.measureText(w).width <= maxW) { line = w.replace(/^\s+/, ''); continue; }
        var chunk = '';
        for (var j = 0; j < w.length; j++) {
          if (ctx.measureText(chunk + w[j]).width > maxW) { lines.push(chunk); chunk = w[j]; }
          else chunk += w[j];
        }
        line = chunk;
      }
      if (line.trim()) lines.push(line.trim());
      return lines;
    }
    function drawCard(c) {
      var W = 1080, H = 1350;
      var ink = '#15130F', muted = '#6F695C', seal = '#A8362A', rule = '#D8D1C2', paper = '#FAF8F3';
      ctx.fillStyle = paper; ctx.fillRect(0, 0, W, H);

      // seal
      ctx.fillStyle = seal; ctx.fillRect(72, 72, 104, 104);
      ctx.fillStyle = '#FBF7EF'; ctx.font = font(700, 68, true); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('請', 124, 130);
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = ink; ctx.font = font(700, 44, true); ctx.fillText('청구부터 묻는다', 204, 124);
      ctx.fillStyle = muted; ctx.font = font(500, 19, false);
      ctx.fillText('C L A I M   F I R S T', 206, 162);
      ctx.strokeStyle = ink; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(72, 214); ctx.lineTo(W - 72, 214); ctx.stroke();

      // kicker
      ctx.fillStyle = seal; ctx.font = font(600, 22, false);
      ctx.fillText('내 질문 카드', 72, 268);

      // worry label
      ctx.fillStyle = ink; ctx.font = font(700, 58, true);
      var lines = wrapLines(ctx, '“' + c.worry.label + '”', W - 144);
      var y = 342;
      lines.slice(0, 2).forEach(function (ln) { ctx.fillText(ln, 72, y); y += 74; });

      // verdict block
      var q = c.worry.match ? findQ(snap, c.worry.match) : null;
      var numY = y + 122;
      ctx.fillStyle = seal; ctx.font = font(700, 150, true);
      ctx.fillText(q ? '1' : '0', 72, numY);
      ctx.fillStyle = ink; ctx.font = font(700, 66, true);
      ctx.fillText('/ 7', 166, numY);
      ctx.fillStyle = muted; ctx.font = font(500, 23, false);
      ctx.fillText('GenRank.com이 AI에게 묻는 보험 질문 7개 중', 330, numY - 56);
      ctx.fillText('이 걱정을 직접 묻는 질문의 수', 330, numY - 22);

      // matched question / nearest
      var qy = numY + 72;
      ctx.strokeStyle = rule; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(72, qy - 30); ctx.lineTo(W - 72, qy - 30); ctx.stroke();
      ctx.fillStyle = ink; ctx.font = font(700, 34, true);
      if (q) {
        var qlines = wrapLines(ctx, q.text, W - 144);
        qlines.slice(0, 2).forEach(function (ln) { ctx.fillText(ln, 72, qy + 14); qy += 46; });
        ctx.fillStyle = muted; ctx.font = font(500, 22, false);
        ctx.fillText('AI 1위 ' + q.top10[0].name + ' ' + fmtScore(q.top10[0].score) + '점 · 2위 ' + q.top10[1].name + ' · 3위 ' + q.top10[2].name, 72, qy + 20);
        qy += 46;
      } else {
        var nq = findQ(snap, c.worry.nearest);
        var nlines = wrapLines(ctx, '직접 묻는 질문 없음 · 가장 가까운 질문: “' + (nq ? nq.text : '') + '”', W - 144);
        nlines.slice(0, 2).forEach(function (ln) { ctx.fillText(ln, 72, qy + 14); qy += 46; });
        qy += 10;
      }

      // insurer block
      var ins = c.insurer;
      if (ins) {
        qy += 26;
        ctx.strokeStyle = ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(72, qy); ctx.lineTo(W - 72, qy); ctx.stroke();
        qy += 50;
        ctx.fillStyle = ink; ctx.font = font(700, 40, true); ctx.fillText(ins.name, 72, qy);
        var qr = qrank(ins, 'claim');
        ctx.fillStyle = muted; ctx.font = font(500, 20, false);
        ctx.fillText(ins.type_label + ' · AI 보험 ' + ins.category_rank + '위(' + fmtScore(ins.category_score) + '점) · 청구 질문 ' + (qr ? qr.rank + '위' : '10위 밖'), 72, qy + 28);
        var ds = discSummary(ins);
        if (ds && ds.rows) {
          qy += 74;
          var colW = (W - 144) / 2;
          ds.rows.forEach(function (r, i) {
            var cx = 72 + (i % 2) * colW;
            var cy = qy + Math.floor(i / 2) * 88;
            ctx.fillStyle = muted; ctx.font = font(500, 19, false); ctx.fillText(r.label, cx, cy);
            ctx.fillStyle = ink; ctx.font = font(700, 36, true); ctx.fillText(r.value, cx, cy + 38);
            ctx.fillStyle = muted; ctx.font = font(400, 16, false); ctx.fillText(r.note, cx, cy + 60);
          });
          qy += 176;
        } else if (ds && ds.reason) {
          qy += 46;
          ctx.fillStyle = muted; ctx.font = font(500, 19, false);
          wrapLines(ctx, ds.reason, W - 144).slice(0, 2).forEach(function (ln) { ctx.fillText(ln, 72, qy); qy += 26; });
        }
      }

      // checklist (3)
      var cy0 = Math.max(qy + 34, 1000);
      if (cy0 > H - 250) cy0 = H - 250;
      ctx.strokeStyle = rule; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(72, cy0 - 22); ctx.lineTo(W - 72, cy0 - 22); ctx.stroke();
      ctx.fillStyle = seal; ctx.font = font(600, 19, false); ctx.fillText('내 체크리스트', 72, cy0 + 10);
      ctx.fillStyle = ink; ctx.font = font(400, 20, false);
      c.worry.checklist.slice(0, 3).forEach(function (item, i) {
        var ly = cy0 + 44 + i * 32;
        if (ly > H - 150) return;
        ctx.fillStyle = seal; ctx.fillText('□', 72, ly);
        ctx.fillStyle = ink;
        ctx.fillText(wrapLines(ctx, item, W - 190)[0], 104, ly);
      });

      // footer
      ctx.strokeStyle = ink; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(72, H - 126); ctx.lineTo(W - 72, H - 126); ctx.stroke();
      ctx.fillStyle = ink; ctx.font = font(700, 34, true); ctx.fillText('출처: GenRank.com', 72, H - 76);
      ctx.fillStyle = muted; ctx.font = font(400, 18, false);
      ctx.fillText('손해보험협회 소비자포털 공시 · 부지급률·지급기간 ' + KNIA.claims.basis_label + ' · 민원 ' + KNIA.civil.basis_label, 72, H - 44);
      ctx.textAlign = 'right'; ctx.fillStyle = muted; ctx.font = font(500, 18, false);
      ctx.fillText('에디션 ' + snap.meta.edition + ' · ' + snap.meta.week_start, W - 72, H - 44);
      ctx.textAlign = 'left';
    }

    function cardText() {
      var c = current();
      var q = c.worry.match ? findQ(snap, c.worry.match) : null;
      var lines = [];
      lines.push('청구부터 묻는다 — 내 질문 카드');
      lines.push('내 걱정: ' + c.worry.label);
      lines.push(q ? ('AI가 받는 보험 질문 7개 중 이 걱정을 직접 묻는 질문: 1개 — “' + q.text + '” (AI 1위 ' + q.top10[0].name + ' ' + fmtScore(q.top10[0].score) + '점)')
        : 'AI가 받는 보험 질문 7개 중 이 걱정을 직접 묻는 질문: 0개');
      if (c.insurer) {
        var ds = discSummary(c.insurer);
        lines.push('보험사: ' + c.insurer.name + ' (AI 보험 ' + c.insurer.category_rank + '위, ' + fmtScore(c.insurer.category_score) + '점)');
        if (ds && ds.rows) ds.rows.forEach(function (r) { lines.push(' · ' + r.label + ': ' + r.value + ' (' + r.note + ')'); });
        else if (ds && ds.reason) lines.push(' · ' + ds.reason);
      }
      lines.push('출처: GenRank.com · 손해보험협회 소비자포털 공시');
      lines.push('GenRank.com 보험 카테고리(에디션 ' + snap.meta.edition + ', ' + snap.meta.week_start + ' 측정) · 손해보험협회 공시 ' + KNIA.claims.basis_label + '/' + KNIA.civil.basis_label);
      return lines.join('\n');
    }

    form.addEventListener('change', function () { persist(); render(); });
    selIns.addEventListener('change', function () { persist(); render(); });

    document.getElementById('btnDownload').addEventListener('click', function () {
      try {
        canvas.toBlob(function (blob) {
          if (!blob) { statusEl.textContent = '이미지를 만들지 못했습니다.'; return; }
          var url = URL.createObjectURL(blob);
          var a = document.createElement('a');
          a.href = url; a.download = '청구부터묻는다_내질문카드.png';
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
          statusEl.textContent = '카드 이미지를 저장했습니다. (출처: GenRank.com 표기 포함)';
        }, 'image/png');
      } catch (err) {
        statusEl.textContent = '저장이 차단되었습니다. 카드 이미지를 길게 눌러 저장해 보세요.';
      }
    });
    document.getElementById('btnCopy').addEventListener('click', function () {
      var text = cardText();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { statusEl.textContent = '카드 문구를 복사했습니다.'; },
          function () { statusEl.textContent = '복사가 차단되었습니다.'; });
      } else {
        statusEl.textContent = '이 브라우저에서는 자동 복사를 쓸 수 없습니다.';
      }
    });

    render();
  }

  // ───────────────────────────── boot
  function boot() {
    if (AD) {
      AD.load().then(function () {
        patchMode();
        initCompare();
        initCard();
      });
    } else {
      patchMode();
      initCompare();
      initCard();
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
