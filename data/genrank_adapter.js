/*!
 * genrank_adapter.js — GenRank.com 데이터 어댑터
 * 청구부터 묻는다 / CLAIM FIRST
 *
 *  · 기본: 저장된 스냅샷(data/genrank_snapshot.json → window.GENRANK_SNAPSHOT)을 씁니다.
 *    (GenRank.com 공개 페이지 2026-52 에디션, 2026-12-20 측정, 방법론 v7.2)
 *  · 라이브: 서버(server.py 또는 배포 환경)가 환경변수 GENRANK_API_KEY 를 읽어
 *    /config.js 에 window.__GENRANK_CONFIG__ = { live: true, endpoint: '/api/genrank/snapshot' } 를
 *    내려 주면, 페이지는 그 엔드포인트에서 갱신된 스냅샷을 받아 씁니다.
 *    GenRank.com API v2 는 CORS 헤더가 없어 브라우저에서 직접 부를 수 없으므로
 *    키는 항상 서버에만 둡니다(이 파일에는 키를 넣지 않습니다).
 *  · 서버에서 라이브 갱신할 때 쓰는 API 경로는 scripts/fetch_genrank.py 상단 주석 참고.
 */
(function (global) {
  'use strict';

  var API_BASE = 'https://www.genrank.com/api/v2';
  var ATTRIBUTION = '출처: GenRank.com';
  var CATEGORY_URL = 'https://www.genrank.com/ko-kr/c/services-financial-insurance';

  var state = {
    snapshot: null,
    live: false,
    source: 'snapshot',
    error: null,
    endpoint: null
  };

  function getConfig() {
    return global.__GENRANK_CONFIG__ || null;
  }

  function normalize(data) {
    if (!data || !Array.isArray(data.questions) || !Array.isArray(data.insurers)) return null;
    return data;
  }

  /**
   * 스냅샷을 엽니다. 라이브 설정이 있으면 서버 엔드포인트를 먼저 읽고,
   * 실패하면(빈 결과·느린 응답·API 오류) 저장된 스냅샷으로 조용히 내려앉습니다.
   */
  function load() {
    if (state.snapshot) return Promise.resolve(state.snapshot);
    var cached = normalize(global.GENRANK_SNAPSHOT);
    var cfg = getConfig();

    if (!cfg || !cfg.live || !cfg.endpoint) {
      state.snapshot = cached;
      state.source = 'snapshot';
      return Promise.resolve(cached);
    }

    state.endpoint = cfg.endpoint;
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, 9000) : null;

    return fetch(cfg.endpoint, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: controller ? controller.signal : undefined
    }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(function (data) {
      var snap = normalize(data);
      if (!snap) throw new Error('invalid snapshot payload');
      state.snapshot = snap;
      state.live = true;
      state.source = 'live-api';
      return snap;
    }).catch(function (err) {
      state.error = (err && err.message) ? err.message : String(err);
      state.snapshot = cached;
      state.source = 'snapshot-fallback';
      return cached;
    }).then(function (snap) {
      if (timer) clearTimeout(timer);
      return snap;
    });
  }

  function snapshot() { return state.snapshot || normalize(global.GENRANK_SNAPSHOT); }

  function categoryUrl() {
    var s = snapshot();
    return (s && s.meta && s.meta.category_url) || CATEGORY_URL;
  }

  function questionUrl(q) {
    if (!q) return categoryUrl();
    return q.genrank_url || (q.slug ? 'https://www.genrank.com/ko-kr/q/' + encodeURIComponent(q.slug) : categoryUrl());
  }

  function entityUrl(name) {
    return 'https://www.genrank.com/ko-kr/e/' + encodeURIComponent(name);
  }

  function editionLabel() {
    var s = snapshot();
    var m = (s && s.meta) || {};
    if (m.edition) return '에디션 ' + m.edition + (m.week_start ? ' · ' + m.week_start + ' 측정' : '');
    if (m.week_start) return m.week_start + ' 측정';
    return '측정 주 미확인';
  }

  function findQuestion(snap, id) {
    return (snap && snap.questions || []).filter(function (q) { return q.id === id; })[0] || null;
  }

  function findInsurer(snap, id) {
    return (snap && snap.insurers || []).filter(function (i) { return i.id === id; })[0] || null;
  }

  function insurerByName(snap, name) {
    return (snap && snap.insurers || []).filter(function (i) { return i.name === name; })[0] || null;
  }

  global.GenRankAdapter = {
    API_BASE: API_BASE,
    ATTRIBUTION: ATTRIBUTION,
    load: load,
    snapshot: snapshot,
    state: state,
    isLive: function () { return state.live; },
    categoryUrl: categoryUrl,
    questionUrl: questionUrl,
    entityUrl: entityUrl,
    editionLabel: editionLabel,
    findQuestion: findQuestion,
    findInsurer: findInsurer,
    insurerByName: insurerByName
  };
})(window);
