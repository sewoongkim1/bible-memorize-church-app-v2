// 💬 카톡으로 묵상 받기 — 앱 화면(2026-12-24 · docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md)
//
//   node --test tests/kakao-memo-front.test.cjs
//
// ⚠️ 꾸러미를 쓰지 않는다(node:test·node:assert·node:fs·node:path·node:vm 뿐) — tools/preflight.py 가 배포 앞 그물에 건다.
// ⚠️ 이 파일은 Write · Edit 도구로 고친다 — 정규식에 역빗금이 든다(Bash heredoc 은 「역빗금 두 개 + n」을 개행으로 바꾼다).
//
// 무엇을 지키나
//   ① app.js 배선 — LAZY_JS · 문 갱신 줄(refreshEventOpen 다음 · 맨 끝) · ?w=kmed(위젯 묵상과 같은 몸) · 열람 기록 meditation-kakao · 공용 기기 지우기 · 로그인 뒤 · 다시 보일 때(T17)
//   ② 문 · 상태 캐시 · 칸 판정 — 「모름」은 닫힘 · 어린 부서 · 연결한 분은 문이 닫혀도 칸 · 문이 닫혀 있으면 서버에 안 묻는다 · 늦은 남의 응답 · 다시 그리기(T17)
//   ③ js/api.js 메서드 셋(T17)
//   ④ js/kakao-memo.js 꼴 · 순수(KM_ERR · kmErrMsg · kmEsc · kmPanelHtml) · copy-truth(T18)
//   ⑤ 연결 판 → 시작(확인 번호 · 문 닫힘 · 카카오 주소만 · 두 번 눌림)(T18)
//   ⑥ 끄기 확인 판 → 끄기(T18)
//   ⑦ 자리 셋 그리기 — 묵상 창 · 설정 · 첫 화면 띠(T19)
//   ⑧ 자리 셋 배선 — 템플릿 · 받이 · SET_LABEL_ICON(T19)
//   ⑨ style.css — .km-* · .dark 짝 · 첫 화면 차례(T19)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const read = (...f) => fs.readFileSync(path.join(__dirname, '..', ...f), 'utf8').replace(/\r\n/g, '\n');   // 윈도 체크아웃의 CRLF
const readOr = (...f) => { try { return read(...f); } catch (e) { return ''; } };   // 없으면 빈 글 — 시험마다 따로 빨개지게
const APP = read('app.js');
const API = read('js', 'api.js');
const J = (x) => JSON.parse(JSON.stringify(x));   // 다른 realm(vm) 의 객체를 견줄 때
const tick = () => new Promise((r) => setImmediate(r));
async function settle() { for (let i = 0; i < 8; i++) await tick(); }
const codeOnly = (t) => t.split('\n').map((l) => l.replace(/(^|\s)\/\/.*$/, '')).join('\n');
const BAN = ['카톡 알림', '카카오톡 알림', '알려 드려요', '알려드려요', '내일 새벽 5시부터', '위쪽에 있어요', '카카오 연결까지 지워요'];
function fnSrc(name) {
  const m = new RegExp('\\n((?:async )?function ' + name + '\\([^)]*\\) \\{[\\s\\S]*?\\n\\})').exec(APP);
  assert.ok(m, name + ' 를 app.js 에서 못 찾았다');
  return m[1];
}
function constLine(name) {
  const m = new RegExp('\\nconst ' + name + ' = [^\\n]*;').exec(APP);
  assert.ok(m, 'const ' + name + ' 를 app.js 에서 못 찾았다');
  return m[0].slice(1);
}
const memStore = (init) => {
  const m = new Map(Object.entries(init || {}));
  return { map: m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } };
};

// app.js 의 문 · 상태 · 칸 함수만 잘라 가짜 세상에서 돌린다
//   o: door(getConfig 값) · doorFail · link(kmStatus 값) · statusFail · onStatus(cur) · tester · user(null = 로그인 전 · kid:true = 어린 부서) · home(첫 화면) · ls(기기 저장)
const KM_FNS = ['kmCached', 'refreshKakaoMemoOpen', 'kmVisible', 'kmState', 'kmSlotShown', 'kmSetState', 'refreshKmState', 'kmOpen'];
function kmCtx(o, extraFns) {
  o = o || {};
  const c = {}; vm.createContext(c);
  const calls = [], els = {};
  const cur = { user: o.user === undefined ? { user_id: 'u1', name: '가' } : o.user };
  c.window = c;
  c.localStorage = memStore(o.ls);
  c.document = { querySelector: (q) => (o.home && q === '.todo-go' ? {} : null), getElementById: (id) => els[id] || null };
  c.loadUser = () => cur.user;
  c.needsGuardian = (p) => !!(p && p.kid);
  c.ministryTesterCached = () => !!o.tester;
  c.renderSummary = () => { calls.push('summary'); };
  c.appAlert = (m) => { calls.push(['alert', m]); return Promise.resolve(); };
  c.withLazyJs = (name, fn) => { calls.push(['lazy', name]); fn(); };
  c.Date = Date;
  c.api = {
    getConfig: (k) => { calls.push(['getConfig', k]); return o.doorFail ? Promise.reject(new Error('net')) : Promise.resolve({ ok: true, value: o.door }); },
    kmStatus: (uid) => {
      calls.push(['kmStatus', uid]);
      if (o.onStatus) o.onStatus(cur);
      return o.statusFail ? Promise.reject(new Error('net')) : Promise.resolve({ ok: true, link: o.link });
    },
  };
  vm.runInContext(['KM_KEY', 'KM_STATE_KEY', 'KM_NUDGE_KEY'].map(constLine).join('\n') + '\n' + KM_FNS.concat(extraFns || []).map(fnSrc).join('\n'), c);
  return { c, calls, els, cur };
}

test('① app.js 배선 — LAZY_JS · 문 갱신 줄 · ?w=kmed · 열람 기록 · 공용 기기 · 로그인 뒤 · 다시 보일 때', () => {
  assert.match(APP, /\n  kakaoMemo: \{ src: "js\/kakao-memo\.js", fn: "renderKmPanel" \},/, 'LAZY_JS 에 kakaoMemo 가 없다');
  for (const n of ['KM_KEY = "kakaoMemoOpen:v1"', 'KM_STATE_KEY = "km-state::"', 'KM_NUDGE_KEY = "km-nudge-snooze"'])
    assert.match(APP, new RegExp('\\nconst ' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ';'), n);
  const RA = fnSrc('routeAfterLoad');
  assert.match(RA, /\n  refreshEventOpen\(\);\n  refreshKakaoMemoOpen\(\);/, 'refreshKakaoMemoOpen 이 refreshEventOpen 바로 다음 줄(맨 끝)에 없다 — relay-front · pt-front 의 붙은 줄 검사를 건드리지 않게');
  const iK = RA.indexOf('if (widgetTo === "kmed") {'), iM = RA.indexOf('if (widgetTo === "meditation") {');
  assert.ok(iK > 0 && iM > iK, 'kmed 갈래가 meditation 갈래 앞에 없다');
  const kBody = RA.slice(iK, iM);
  assert.ok(kBody.includes('_skipAutoDaily = true; enterAfterLogin(); _skipAutoDaily = false;'), '하루 한 번 자동 묵상과 겹치지 않게(위젯 묵상과 같은 몸)');
  assert.match(kBody, /maybeShowWeeklyMeditation\(true, true, "kakao"\);\n\s*return;/);
  const gw = (search) => {
    const c = { URLSearchParams, location: { search, pathname: '/' }, n: 0 };
    c.history = { replaceState: () => { c.n++; } };
    vm.createContext(c); vm.runInContext(fnSrc('getWidgetTarget'), c);
    return [c.getWidgetTarget(), c.n];
  };
  assert.deepEqual(gw('?w=kmed'), ['kmed', 1], '?w=kmed 를 받고 주소를 지운다');
  assert.deepEqual(gw('?w=meditation'), ['meditation', 1]);
  assert.deepEqual(gw('?w=kmedx'), [null, 0]);
  assert.match(fnSrc('maybeShowWeeklyMeditation'),
    /logFeature\(source === "widget" \? "meditation-widget"\n\s*: source === "kakao" \? "meditation-kakao"[^\n]*\n\s*: \(force \? "meditation" : "meditation-auto"\), info\.verse\.no\);/,
    '카톡 카드로 연 묵상은 meditation-kakao 로 따로 센다');
  assert.match(APP, /k\.indexOf\("board-rules::"\) === 0 \|\| k\.indexOf\(KM_STATE_KEY\) === 0 \|\|\n\s+k\.indexOf\(MIN_TESTER_KEY\) === 0/,
    '공용 기기 — 「내 정보 지우기」가 km-state::<user_id> 도 지운다(키에 앞사람 user_id 가 남는다)');
  assert.match(fnSrc('enterAfterLogin'), /syncPushOwner\(\);\n  refreshKmState\(\);/, '앱 시작(로그인 뒤)에 한 번 상태를 묻는다');
  assert.ok(APP.includes('\ndocument.addEventListener("visibilitychange", () => { if (!document.hidden && loadUser() && kmSlotShown()) refreshKmState(); });'),
    '다시 보일 때 — 로그인 · 칸이 보일 때만(아이폰 앱은 동의가 사파리에서 끝난다)');
});

test('② 문 · 상태 캐시 · 칸 판정 — 「모름」은 닫힘 · 어린 부서 · 연결한 분은 문이 닫혀도 칸 · 늦은 응답 · 다시 그리기', async () => {
  // 문 — "on" · "test" 만 담는다
  for (const [door, want] of [['on', 'on'], ['test', 'test'], ['', ''], ['true', ''], [true, ''], ['ON', ''], ['off', ''], [undefined, ''], [null, '']]) {
    const E = kmCtx({ door, ls: { 'kakaoMemoOpen:v1': 'on' } });
    await E.c.refreshKakaoMemoOpen();
    await settle();
    assert.equal(E.c.localStorage.getItem('kakaoMemoOpen:v1'), want, 'door ' + String(door));
    assert.deepEqual(J(E.calls[0]), ['getConfig', 'kakaoMemoOpen']);
  }
  let E = kmCtx({ doorFail: true, ls: { 'kakaoMemoOpen:v1': 'test' } });
  await E.c.refreshKakaoMemoOpen(); await settle();
  assert.equal(E.c.localStorage.getItem('kakaoMemoOpen:v1'), 'test', '못 받으면 캐시를 바꾸지 않는다(통신이 끊긴 것을 「닫힘」으로 읽지 않게)');
  E = kmCtx({ door: 'on', link: 'off', home: true });
  await E.c.refreshKakaoMemoOpen(); await settle();
  assert.ok(E.calls.includes('summary'), '여는 날 — 첫 화면을 그 자리에서 다시 그린다');
  assert.ok(E.calls.some((x) => Array.isArray(x) && x[0] === 'kmStatus' && x[1] === 'u1'), '문이 열리면 상태를 묻는다');
  assert.equal(E.c.localStorage.getItem('km-state::u1'), 'off');
  E = kmCtx({ door: 'on', home: true, ls: { 'kakaoMemoOpen:v1': 'on' } });
  await E.c.refreshKakaoMemoOpen(); await settle();
  assert.deepEqual(J(E.calls), [['getConfig', 'kakaoMemoOpen']], '같은 값이면 다시 그리지도 묻지도 않는다');

  // 문 판정
  const vis = (o) => kmCtx(o).c.kmVisible();
  assert.equal(vis({ ls: { 'kakaoMemoOpen:v1': 'on' } }), true);
  assert.equal(vis({ ls: { 'kakaoMemoOpen:v1': 'test' }, tester: true }), true);
  assert.equal(vis({ ls: { 'kakaoMemoOpen:v1': 'test' } }), false, '🧪 명단 밖');
  for (const v of ['', 'true', 'yes', 'ON']) assert.equal(vis({ ls: { 'kakaoMemoOpen:v1': v } }), false, '닫힘: ' + v);
  assert.equal(vis({}), false, '캐시 없음 = 모름 = 닫힘');
  assert.equal(vis({ ls: { 'kakaoMemoOpen:v1': 'on' }, user: { user_id: 'u1', name: '가', kid: true } }), false, '어린 부서는 문이 열려도 안 보인다');
  assert.equal(vis({ ls: { 'kakaoMemoOpen:v1': 'on' }, user: null }), false, '로그인 전');

  // 상태 · 칸
  const st = (o) => { const x = kmCtx(o).c; return [x.kmState(), x.kmSlotShown()]; };
  assert.deepEqual(st({ ls: { 'km-state::u1': 'on' } }), ['on', true], '문이 닫혀도 연결한 분은 칸이 보인다(끌 수 있게)');
  assert.deepEqual(st({ ls: { 'km-state::u1': 'broken' } }), ['broken', true]);
  assert.deepEqual(st({ ls: { 'km-state::u1': 'off' } }), ['off', false]);
  assert.deepEqual(st({ ls: { 'km-state::u1': 'yes' } }), ['', false], '모르는 값은 모름');
  assert.deepEqual(st({ ls: { 'km-state::u2': 'on' } }), ['', false], '남의 캐시는 안 본다');
  assert.deepEqual(st({ user: null, ls: { 'km-state::u1': 'on', 'kakaoMemoOpen:v1': 'on' } }), ['', false], '로그인 전');
  assert.deepEqual(st({ ls: { 'kakaoMemoOpen:v1': 'on' } }), ['', true], '문이 열렸으면 상태를 몰라도 칸(물어보려고) — 그리는 쪽이 모름이면 단추를 안 보인다');

  // 상태 담기 — on · off · broken 만 · 바뀌면 보이는 자리를 다시 그린다
  E = kmCtx({ ls: { 'kakaoMemoOpen:v1': 'on' } });
  const box = { hidden: true }, body = { innerHTML: '' }, med = { innerHTML: '' };
  Object.assign(E.els, { 'km-setting': box, 'km-set-body': body, 'km-med-slot': med });
  let nudges = 0;
  E.c.renderKmNudge = () => { nudges++; };
  E.c.kmSettingHtml = () => 'S:' + E.c.kmState();
  E.c.kmMedHtml = () => 'M:' + E.c.kmState();
  E.c.kmSetState('on');
  assert.equal(E.c.localStorage.getItem('km-state::u1'), 'on');
  assert.deepEqual([box.hidden, body.innerHTML, med.innerHTML, nudges], [false, 'S:on', 'M:on', 1]);
  E.c.kmSetState('on');
  assert.equal(nudges, 1, '같은 값이면 다시 그리지 않는다');
  for (const bad of ['', 'yes', null, undefined, 'ON']) {
    E.c.kmSetState(bad);
    assert.equal(E.c.localStorage.getItem('km-state::u1'), 'on', '모르는 값은 담지 않는다: ' + bad);
  }
  E.c.localStorage.setItem('kakaoMemoOpen:v1', '');
  E.c.kmSetState('off');
  assert.deepEqual([box.hidden, body.innerHTML, med.innerHTML, nudges], [true, 'S:off', 'M:off', 2], '문이 닫혔고 꺼짐이면 설정 칸을 숨긴다');

  // 상태 묻기 — 칸이 보일 때만 · on/off/broken 만 · 못 물으면 그대로 · 그사이 사람이 바뀌면 버린다
  E = kmCtx({ link: 'broken' });
  assert.equal(await E.c.refreshKmState(), '');
  assert.equal(E.calls.length, 0, '문이 닫혀 있고 연결한 적 없으면 서버에 묻지 않는다(코드만 먼저 나가도 아무 일 없게)');
  E = kmCtx({ link: 'broken', ls: { 'kakaoMemoOpen:v1': 'on' } });
  assert.equal(await E.c.refreshKmState(), 'broken');
  assert.deepEqual(J(E.calls), [['kmStatus', 'u1']]);
  E = kmCtx({ link: 'off', ls: { 'km-state::u1': 'on' } });
  assert.equal(await E.c.refreshKmState(), 'off', '문이 닫혀도 연결한 분은 묻는다');
  for (const link of ['', 'yes', undefined, 'ON']) {
    E = kmCtx({ link, ls: { 'kakaoMemoOpen:v1': 'on', 'km-state::u1': 'on' } });
    assert.equal(await E.c.refreshKmState(), 'on', '모르는 답은 담지 않는다: ' + link);
  }
  E = kmCtx({ statusFail: true, ls: { 'kakaoMemoOpen:v1': 'on', 'km-state::u1': 'broken' } });
  assert.equal(await E.c.refreshKmState(), 'broken', '못 물으면 캐시를 바꾸지 않는다');
  E = kmCtx({ link: 'on', ls: { 'kakaoMemoOpen:v1': 'on' }, onStatus: (cur) => { cur.user = { user_id: 'u2', name: '나' }; } });
  await E.c.refreshKmState();
  assert.equal(E.c.localStorage.getItem('km-state::u1'), null, '응답이 오기 전에 다른 분으로 바뀌면(공용 기기) 버린다');
  assert.equal(E.c.localStorage.getItem('km-state::u2'), null);
  E = kmCtx({ link: 'on', user: null, ls: { 'kakaoMemoOpen:v1': 'on' } });
  assert.equal(await E.c.refreshKmState(), '');
  assert.equal(E.calls.length, 0, '로그인 전엔 묻지 않는다');

  // 판 열기 — 지연 파일을 받은 뒤 renderKmPanel(from) · 못 받았으면 안내
  E = kmCtx({});
  const opened = [];
  E.c.renderKmPanel = (from) => { opened.push(from); };
  E.c.kmOpen('nudge');
  assert.deepEqual(opened, ['nudge']);
  assert.deepEqual(J(E.calls), [['lazy', 'kakaoMemo']]);
  E = kmCtx({});
  E.c.kmOpen('med');
  assert.equal(E.calls[1][0], 'alert');
  assert.match(String(E.calls[1][1]), /못 불러왔어요/, '판이 없으면(받기 실패) 안내');
});

test('③ js/api.js — kmStatus · kmStart(user_id, env) · kmOff · 끝내기는 api.js 에 두지 않는다(콜백 페이지가 fetch 로 직접)', async () => {
  const pick = (n) => {
    const m = new RegExp('\\n  ' + n + ': (\\([^)]*\\) => supaCall\\([^\\n]*?\\)),').exec(API);
    assert.ok(m, 'api.' + n + ' 가 없다');
    return m[1];
  };
  const sent = [];
  const c = { supaCall: (a, p) => { sent.push([a, p]); return Promise.resolve({ ok: true }); } };
  vm.createContext(c);
  const A = vm.runInContext('({ kmStatus: ' + pick('kmStatus') + ', kmStart: ' + pick('kmStart') + ', kmOff: ' + pick('kmOff') + ' })', c);
  await A.kmStatus('u1'); await A.kmStart('u1', 'ios-app'); await A.kmOff('u1');
  assert.deepEqual(J(sent), [['kmStatus', { user_id: 'u1' }], ['kmStart', { user_id: 'u1', env: 'ios-app' }], ['kmOff', { user_id: 'u1' }]],
    'device(확인 번호 기기 표식)는 supaCall 이 저절로 싣는다');
  assert.doesNotMatch(codeOnly(API), /kmFinish/, 'kakao/kakao.js 가 fetch 로 직접 부른다(api.js 는 그 페이지에 안 실린다)');
});

// ── 여기부터 Task 18 이 잇는다 ──
