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
//   ⑤b 보호자 확인 판 — guardian-renew 면 판(보관 다섯) → 「보호자(부모님)가 확인했어요」 → guardian 을 실어 한 번만 다시(T20c)
//   ⑤c 간편로그인(T22b) — 두 번째 판 · 「카카오톡 열기」 손길 안 Kakao.Auth.authorize · SDK 없으면 서버 주소 · 닫기 · 판 글 · 주소 풀기
//   ⑥ 끄기 확인 판 → 끄기(T18)
//   ⑦ 자리 셋 그리기 — 묵상 창 · 설정 · 첫 화면 띠(T19)
//   ⑧ 자리 셋 배선 — 템플릿 · 받이 · SET_LABEL_ICON(T19)
//   ⑨ style.css — .km-* · .dark 짝 · 첫 화면 차례(T19)
//   ⑩ 연결 자리는 ⚙️ 설정 하나(T22c · 친구 12-24) — KM_ENTRY_HOME · KM_ENTRY_MED = false · 설정 칸은 늘 그리고 hidden · 문이 오면 그 자리에서 보임
//   ⑪ T22b 작은 고침 · 두 번째 판 첫 줄(T22c) — SDK 없을 때 판 · kmSdkWait clearTimeout · kmSdkLoad 거절 없음 · .km-alt 44px
//   ⑫ T22c 고침 2 — 설정 칸 맞추기 한 함수 kmSyncSettingBox(문 · 🧪 명단 · 끝내 모르면 「확인할 수 없어요」) · 주소 못 풀면 카카오 화면 꼴 · 연결 판 만 14세 줄(친구 12-24 「가」)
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
//   o: door(getConfig 값) · doorFail · link(kmStatus 값) · statusFail · onStatus(cur) · tester · user(null = 로그인 전 · kid:true = 어린 부서 · kidOk:true = 보호자 확인을 마침) · home(첫 화면) · ls(기기 저장)
//      entry(T22c) — true 면 KM_ENTRY_HOME · KM_ENTRY_MED 를 true 로 둔 문맥(첫 화면 띠 · 묵상 창 단추를 되살릴 때의 동작 — ⑦) · 없으면 app.js 의 실제 줄(지금 false — ⑩)
const KM_FNS = ['kmCached', 'refreshKakaoMemoOpen', 'kmVisible', 'kmState', 'kmSlotShown', 'kmSetState', 'refreshKmState', 'kmSyncSettingBox', 'kmOpen'];
const KM_CONSTS = ['KM_KEY', 'KM_STATE_KEY', 'KM_NUDGE_KEY', 'KM_ENTRY_HOME', 'KM_ENTRY_MED'];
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
  c.guardianOk = (p) => !!(p && p.kidOk);   // app.js guardianOk 의 대역 — 보호자 확인을 마친 분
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
  const consts = KM_CONSTS.map((n) => (o.entry && /^KM_ENTRY_/.test(n) ? 'const ' + n + ' = true;' : constLine(n)));
  vm.runInContext(consts.join('\n') + '\n' + KM_FNS.concat(extraFns || []).map(fnSrc).join('\n'), c);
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
  assert.ok(APP.includes('\ndocument.addEventListener("visibilitychange", () => { if (!document.hidden && loadUser() && (KM_ENTRY_HOME || KM_ENTRY_MED || document.getElementById("km-setting")) && kmSlotShown()) refreshKmState(); });'),
    '다시 보일 때 — 로그인 · 상태를 쓰는 자리(첫 화면 띠 · 묵상 창 단추 · 열린 설정)가 있고 칸이 보일 때만(아이폰 앱은 동의가 사파리에서 끝난다 · 최종 검토 고침 B 검토 반영 front-4)');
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
  assert.equal(vis({ ls: { 'kakaoMemoOpen:v1': 'on' }, user: { user_id: 'u1', name: '가', kid: true } }), false, '보호자 확인 안 한 어린 부서는 문이 열려도 안 보인다');
  assert.equal(vis({ ls: { 'kakaoMemoOpen:v1': 'on' }, user: { user_id: 'u1', name: '가', kid: true, kidOk: true } }), true, '보호자 확인을 마친 어린 부서는 보인다');
  assert.match(read('app.js').match(/function kmVisible\(\) \{[\s\S]*?\n\}/)[0], /needsGuardian\(u\) \|\| guardianOk\(u\)/, 'kmVisible 이 guardianOk 를 본다');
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

test('③ js/api.js — kmStatus · kmStart(user_id, env, guardian) · kmOff · 끝내기는 api.js 에 두지 않는다(콜백 페이지가 fetch 로 직접)', async () => {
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
  // 보호자 확인 판에서 확인했을 때만 guardian:true(T20c) — 그 밖에는 칸 자체가 없다
  sent.length = 0;
  await A.kmStart('u1', 'kakao', true); await A.kmStart('u1', 'kakao', false); await A.kmStart('u1', 'kakao');
  assert.deepEqual(J(sent), [['kmStart', { user_id: 'u1', env: 'kakao', guardian: true }], ['kmStart', { user_id: 'u1', env: 'kakao' }], ['kmStart', { user_id: 'u1', env: 'kakao' }]]);
  assert.doesNotMatch(codeOnly(API), /kmFinish/, 'kakao/kakao.js 가 fetch 로 직접 부른다(api.js 는 그 페이지에 안 실린다)');
});

// ── js/kakao-memo.js(T18) ──
const KMJ = readOr('js', 'kakao-memo.js');
const SPEC = read('docs', 'superpowers', 'specs', '2026-12-24-kakao-memo-daily-meditation-design.md');
// 설계서 표 「결과 · 오류 → 화면 문구」에서 「어디」 칸에 where 가 든 줄 → { codes, msg }
function specRows(where) {
  const a = SPEC.indexOf('### 결과 · 오류 → 화면 문구');
  assert.ok(a >= 0, '설계서에서 「결과 · 오류 → 화면 문구」 표를 못 찾았다 — 이 시험이 낡았다');
  const rows = [];
  for (const line of SPEC.slice(a).split('\n').slice(1)) {
    if (!line.startsWith('|')) { if (rows.length) break; continue; }
    const cells = line.split('|').slice(1, -1).map((s) => s.trim());
    if (cells.length < 3 || /^-+$/.test(cells[0]) || cells[0] === '어디') continue;
    if (!cells[0].split(' · ').includes(where)) continue;
    rows.push({ codes: [...cells[1].matchAll(/`([^`]+)`/g)].map((m) => m[1]), msg: (/「(.*)」/.exec(cells[2]) || [])[1] || null });
  }
  return rows;
}
function kmPure() {
  const a = KMJ.indexOf('// ── 카톡 묵상 화면 — 순수 함수 (여기부터) ──'), b = KMJ.indexOf('// ── 카톡 묵상 화면 — 순수 함수 (여기까지) ──');
  assert.ok(a >= 0 && b > a, 'js/kakao-memo.js 의 순수 구간 표식');
  const c = {}; vm.createContext(c); vm.runInContext(KMJ.slice(a, b), c);
  return c;
}
// js/kakao-memo.js 를 통째로 가짜 세상에 싣는다
//   o: user(null = 로그인 전) · env(pushEnv 값) · yes(판에서 누른 것 — false = 닫기 · 배열이면 판마다 차례로 · 모자라면 예) · starts(kmStart 답 차례 — Error 면 그 message 로 거절) · pinOk(번호 판 통과) · offFail
//      sdk(T22b) — 없음 = pray-share.js 도 받기 함수도 없음(SDK 없음) · 'ok' = pshKakaoLoad 가 Kakao 를 줌 · 'fail' = pshKakaoLoad 가 거절(키 없음) ·
//      'throw' = authorize 가 던짐 · 'lazy' = loadLazyJs('prayShare') 를 부른 뒤에야 pshKakaoLoad 가 생김(pray-share.js 가 아직 안 실린 앱) ·
//      'hang' = pshKakaoLoad 가 영영 안 풀림(SDK 받기가 멈춤) · 'lazyhang' = loadLazyJs('prayShare') 가 영영 안 풀림(pray-share.js 받기가 멈춤 — app.js loadLazyJs 에는 한도가 없다)
//      'lazyfail' · 'lazythrow'(T22c) — loadLazyJs('prayShare') 뒤에 생긴 pshKakaoLoad 가 거절 · 그 자리에서 던짐(kmSdkLoad 는 거절하지 않는다)
//      syncTap(T22b) — appConfirm 이 진짜 appModal 처럼 누름 처리 안에서 바로 then 을 부른다 · 그동안만 켜지는 표시를 authorize 대역이 taps 에 적는다(기다림 없이 불렸는지)
//      cleared(T22c) — clearTimeout 이 받은 타이머 번호(setTimeout 대역은 1부터 센 번호를 준다)
function kmjEnv(o) {
  o = o || {};
  const c = {}; vm.createContext(c);
  const alerts = [], confirms = [], calls = [], timers = [], waits = [], auths = [], taps = [], lazies = [], sdkLoads = [], cleared = [];
  const starts = (o.starts || []).slice();
  const yeses = Array.isArray(o.yes) ? o.yes.slice() : null;
  let inTap = false;
  c.window = c;
  c.localStorage = memStore();
  c.location = { href: '' };
  c.setTimeout = (f, ms) => { timers.push(f); waits.push(ms); return timers.length; };   // waits = 기다린 ms(T22b — SDK 기다림 한도와 3초 풀기를 가른다)
  c.clearTimeout = (id) => { cleared.push(id); };
  c.loadUser = () => (o.user === undefined ? { user_id: 'u1', name: '가' } : o.user);
  c.pushEnv = () => (o.env === undefined ? 'android' : o.env);
  c.appAlert = (m) => { alerts.push(m); return Promise.resolve(); };
  c.appConfirm = (m, op) => {
    confirms.push([m, J(op)]);
    const v = yeses ? (yeses.length ? yeses.shift() : true) : o.yes !== false;
    if (!o.syncTap) return Promise.resolve(v);
    // syncTap — 누름 처리 안에서 바로(then(f) 가 그 자리에서 f(v) 를 부르고 그동안만 inTap 이 켜진다 · ⑤c 가 authorize 가 기다림 없이 불렸는지 본다)
    return { then: (f) => { inTap = true; try { return Promise.resolve(f ? f(v) : v); } finally { inTap = false; } } };
  };
  // 카카오 SDK 대역 — 진짜 SDK 도 시간 초과면 거절하고 redirectUri 로 넘긴다(화면이 거절을 삼키지 않으면 node 가 unhandled rejection 으로 떨어뜨린다)
  const K = { Auth: { authorize: (s) => { auths.push(J(s)); taps.push(inTap); if (o.sdk === 'throw') throw new Error('KakaoError'); return Promise.reject({ error: 'timeout' }); } } };
  const load = () => { sdkLoads.push(1); return o.sdk === 'fail' ? Promise.reject(new Error('kakao-key')) : o.sdk === 'hang' ? new Promise(() => {}) : Promise.resolve(K); };
  if (o.sdk === 'ok' || o.sdk === 'fail' || o.sdk === 'throw' || o.sdk === 'hang') c.pshKakaoLoad = load;
  if (o.sdk === 'lazy') c.loadLazyJs = (name) => { lazies.push(name); c.pshKakaoLoad = load; return Promise.resolve(); };
  if (o.sdk === 'lazyhang') c.loadLazyJs = (name) => { lazies.push(name); return new Promise(() => {}); };
  if (o.sdk === 'lazyfail') c.loadLazyJs = (name) => { lazies.push(name); c.pshKakaoLoad = () => { sdkLoads.push(1); return Promise.reject(new Error('kakao-key')); }; return Promise.resolve(); };
  if (o.sdk === 'lazythrow') c.loadLazyJs = (name) => { lazies.push(name); c.pshKakaoLoad = () => { sdkLoads.push(1); throw new Error('kakao-sync'); }; return Promise.resolve(); };
  c.lifeEnter = (next) => { calls.push('lifeEnter'); if (o.pinOk) next(); return Promise.resolve(); };
  c.refreshKakaoMemoOpen = () => { calls.push('refreshOpen'); };
  c.kmSetState = (v) => { calls.push(['setState', v]); };
  c.api = {
    kmStart: (uid, env, g) => {
      calls.push(g === undefined || g === false ? ['kmStart', uid, env] : ['kmStart', uid, env, g]);   // 셋째 인자(보호자 확인 · T20c)는 실렸을 때만 적는다
      const r = starts.length ? starts.shift() : { ok: true, url: 'https://kauth.kakao.com/oauth/authorize?client_id=k&state=s' };
      return r instanceof Error ? Promise.reject(r) : Promise.resolve(r);
    },
    kmOff: (uid) => { calls.push(['kmOff', uid]); return o.offFail ? Promise.reject(new Error('db')) : Promise.resolve({ ok: true }); },
  };
  vm.runInContext('const KM_NUDGE_KEY = "km-nudge-snooze";', c);   // app.js 가 둔다(T17)
  vm.runInContext(KMJ, c);
  return { c, alerts, confirms, calls, timers, waits, auths, taps, lazies, sdkLoads, cleared };
}
const ERR = (code) => new Error(code);   // supaCall 은 { ok:false, error } 를 Error(error) 로 던진다

test('④ js/kakao-memo.js 꼴 · 순수 — 맨 위 이름 · 창 alert 없음 · 연결 끊기 없음 · KM_ERR = 설계서 · kmEsc · 연결 판 글(copy-truth)', () => {
  assert.ok(KMJ, 'js/kakao-memo.js 가 없다');
  assert.doesNotThrow(() => new vm.Script(KMJ, { filename: 'js/kakao-memo.js' }));
  const code = codeOnly(KMJ);
  const TOP = /^(?:var|let|const|function|async function)\s+([A-Za-z_$][\w$]*)/gm;
  const tops = [...code.matchAll(TOP)].map((m) => m[1]);
  for (const n of tops) assert.match(n, /^(km|KM_|renderKm)/, n + ' — 맨 위 이름은 km · KM_ · renderKm 으로');
  for (const n of ['KM_ERR', 'kmEsc', 'kmErrMsg', 'kmPanelHtml', 'renderKmPanel', 'kmDoStart', 'kmConfirmOff', 'kmDoOff', 'kmGuardianHtml', 'renderKmGuardianPanel',
    'kmTalkHtml', 'kmAuthParts', 'kmAuthorizeOrGo', 'kmSdkLoad', 'KM_SDK_WAIT', 'kmSdkWait']) assert.ok(tops.includes(n), n + ' 가 없다(이름표)');
  const appTops = new Set([...codeOnly(APP).matchAll(TOP)].map((m) => m[1]));
  for (const n of tops) assert.ok(!appTops.has(n), n + ' — app.js 에도 있다(받는 순간 SyntaxError · 함수끼리면 조용히 덮는다)');
  assert.doesNotMatch(code, /(?<![A-Za-z0-9_$.])(alert|confirm|prompt)\(/, '창 alert · confirm 금지 — appAlert · appConfirm');
  assert.doesNotMatch(code, /unlink|\/v1\/user\/logout|innerHTML|insertAdjacentHTML/, '카카오 연결 끊기 · 로그아웃을 부르지 않는다 · 이 파일은 DOM 에 쓰지 않는다(판은 appConfirm)');
  assert.doesNotMatch(code, /kakao_js_sdk|kakaocdn|createElement|Kakao\.init|\.cleanup\(/, '카카오 SDK 는 js/pray-share.js pshKakaoLoad 한 곳에서만 싣고 init 한다(T22b · 두 번 싣지 않게)');
  // 오류 글 — 설계서 kmStart 줄 그대로 · 확인 번호 잠김은 기도노트와 같은 글 · 표 밖은 retry
  const P = kmPure();
  const E = J(P.KM_ERR);
  let n = 0;
  for (const r of specRows('kmStart')) {
    if (!r.msg) continue;   // pin-needed · pin-locked 줄은 「기존 확인 번호 판 · 기존 잠김 문구」
    for (const c of r.codes) { assert.equal(P.kmErrMsg(c), r.msg, c + ' 의 글이 설계서와 다르다'); n++; }
  }
  assert.ok(n >= 4, '설계서 kmStart 줄을 못 읽었다(' + n + ')');
  const PT = read('js', 'pray-topics.js');
  assert.equal(E['pin-locked'], (/\n  'pin-locked': '([^']+)',/.exec(PT) || [])[1], '잠김 글은 기도노트(js/pray-topics.js PT_ERR)와 같다');
  assert.equal(E['pin-needed'], '교회 생활 확인 번호를 먼저 넣어 주세요. 이 단추를 다시 눌러 주세요.');
  for (const c of ['', 'db', 'exchange', 'toString', '__proto__', null, undefined, 7]) assert.equal(P.kmErrMsg(c), '잠시 뒤 다시 해 주세요', String(c));
  assert.equal(P.kmEsc('<b a="1">&\'</b>'), '&lt;b a=&quot;1&quot;&gt;&amp;&#39;&lt;/b&gt;');
  assert.equal(P.kmEsc(null), '');
  // 연결 판 — 설계서 문장 넷 · PC 는 폰 줄 · 아이폰 앱 줄은 두 번째 판(kmTalkHtml)으로 옮겼다(T22b — SDK 길에서는 사파리가 아니라 카카오톡이 열릴 수 있다)
  const base = P.kmPanelHtml({ env: 'android', native: false, pc: false });
  for (const s of ['묵상이 준비된 날 새벽 5시 무렵, 오늘의 묵상 카드를 카카오톡 <b>「나와의 채팅」</b>으로 보내 드려요.', '알림 소리는 나지 않아요.',
    '카카오가 『카카오톡 메시지 전송』 동의를 물으면 동의해 주세요.', '끄기는 앱 설정에서 할 수 있어요.']) assert.ok(base.includes(s), s);
  assert.ok(!base.includes('언제든'), '「언제든」 끄기는 늘 참이 아니다 — 문이 닫히고 그 기기에 연결 상태 기억이 없으면 설정 칸이 숨는다(T23 고침 3 F5)');
  assert.ok(!base.includes('바로 돌아와요'), '「바로 돌아와요」는 SDK 길(카카오톡에서 동의 → 손수 돌아옴)에서 사실이 아니다(T22b)');
  assert.ok(!base.includes('km-panel-tip'), '안드로이드 · 그 밖은 덧붙이는 줄 없음');
  assert.ok(!P.kmPanelHtml({ env: 'ios-app', native: true }).includes('km-panel-tip'), '아이폰 앱 줄은 두 번째 판에(T22b)');
  assert.ok(!P.kmPanelHtml({ env: 'ios-app', native: true }).includes('사파리가 열려요'));
  assert.ok(P.kmPanelHtml({ env: 'pc', pc: true }).includes('<p class="km-panel-tip">폰에서 하시면 더 쉬워요.</p>'));
  // 두 번째 판 글도 copy-truth 대상(T22b)
  const TALK_URL = 'https://kauth.kakao.com/oauth/authorize?client_id=k&state=s';
  const talks = [P.kmTalkHtml({ env: 'android' }, TALK_URL), P.kmTalkHtml({ env: 'ios-app', native: true }, TALK_URL), P.kmTalkHtml({ env: 'pc', pc: true }, TALK_URL)];
  // copy-truth — 판 · 오류 글 · 코드 속 글자(주석 밖) 모두
  const words = Object.values(E).join('\n') + '\n' + [base, P.kmPanelHtml({ native: true }), P.kmPanelHtml({ pc: true })].concat(talks).join('\n') + '\n' + code;
  for (const w of BAN) assert.ok(!words.includes(w), '금지 낱말: ' + w);
  assert.doesNotMatch(words, /알림(?! 소리)/, '이 기능을 「알림」이라 부르지 않는다');
  for (const m of words.matchAll(/[^\n]*매일[^\n]*/g)) assert.match(m[0], /묵상이 준비된 날/, '「매일」에는 「묵상이 준비된 날」: ' + m[0]);
});

test('⑤ 연결 판 → 시작 — 판 글 · 카카오 주소만 · 두 번 눌림 · 확인 번호(한 번만 다시) · 문 닫힘 · 오류 글', async () => {
  // 판 — 제목 · 단추 · 기기별 한 줄 · 「닫기」면 아무것도 안 한다
  let E = kmjEnv({ env: 'ios-app', yes: false });
  await E.c.renderKmPanel('settings');
  assert.equal(E.confirms.length, 1);
  assert.deepEqual(E.confirms[0][1], { title: '💬 카톡으로 묵상 받기', okText: '카카오로 연결하기', cancelText: '닫기' });
  assert.ok(!E.confirms[0][0].includes('사파리가 열려요'), '아이폰 앱 줄은 두 번째 판으로(T22b)');
  assert.ok(E.confirms[0][0].includes('알림 소리는 나지 않아요'));
  assert.deepEqual(J(E.calls), []);
  E = kmjEnv({ env: 'pc', yes: false });
  await E.c.renderKmPanel('med');
  assert.ok(E.confirms[0][0].includes('폰에서 하시면 더 쉬워요.'));
  // 「카카오로 연결하기」 — env 를 실어 시작 → 두 번째 판 → SDK 가 없으면 카카오톡을 약속하지 않는 판(「카카오 화면 열기」 · T22c) → 카카오 동의 주소로(T22b)
  E = kmjEnv({ env: 'android-app' });
  await E.c.renderKmPanel('nudge');
  assert.deepEqual(J(E.calls), [['kmStart', 'u1', 'android-app']]);
  assert.equal(E.confirms.length, 2, '연결 판 → 두 번째 판');
  assert.deepEqual(E.confirms[1][1], { title: '💬 카카오에서 동의하기', okText: '카카오 화면 열기', cancelText: '닫기' }, 'SDK 없음 — 카카오톡을 약속하지 않는다(T22c)');
  assert.equal(E.c.location.href, 'https://kauth.kakao.com/oauth/authorize?client_id=k&state=s');
  assert.deepEqual(E.alerts, []);
  // 넘어가는 동안 다시 누르면 아무것도 안 한다 — 3초 뒤 풀린다(아이폰 앱은 사파리가 열리고 이 화면이 남는다)
  await E.c.kmDoStart(false);
  assert.equal(E.calls.length, 1);
  E.timers.forEach((f) => f());
  await E.c.kmDoStart(false);
  assert.equal(E.calls.length, 2, '3초 뒤에는 다시 누를 수 있다');
  // 서버가 카카오 동의 주소가 아닌 것을 주면 넘어가지 않는다 · 실패 뒤엔 바로 다시 누를 수 있다
  for (const r of [{ ok: true, url: 'https://evil.example/oauth/authorize?x' }, { ok: true, url: 'javascript:alert(1)' }, { ok: true, url: 'http://kauth.kakao.com/oauth/authorize?x' },
    { ok: true }, { ok: true, url: 5 }, null]) {
    E = kmjEnv({ starts: [r], sdk: 'ok' });
    await E.c.kmDoStart(false);
    assert.equal(E.c.location.href, '', JSON.stringify(r));
    assert.deepEqual(E.alerts, ['잠시 뒤 다시 해 주세요']);
    assert.deepEqual([E.confirms.length, E.auths.length], [0, 0], '두 번째 판도 SDK 도 없다(T22b): ' + JSON.stringify(r));
    await E.c.kmDoStart(false);
    assert.equal(E.calls.filter((x) => x[0] === 'kmStart').length, 2, JSON.stringify(r));
  }
  // 확인 번호 — 기존 판(lifeEnter)을 거쳐 한 번만 다시 · 잠김은 lifeEnter 가 잠김 판 · 다시도 막히면 글(끝없이 돌지 않게)
  E = kmjEnv({ starts: [ERR('pin-needed')], pinOk: true });
  await E.c.kmDoStart(false); await settle();
  assert.deepEqual(J(E.calls), [['kmStart', 'u1', 'android'], 'lifeEnter', ['kmStart', 'u1', 'android']]);
  assert.equal(E.c.location.href.indexOf('https://kauth.kakao.com/oauth/authorize?'), 0, '번호를 넣은 뒤 이어서 카카오로');
  E = kmjEnv({ starts: [ERR('pin-locked')] });
  await E.c.kmDoStart(false); await settle();
  assert.deepEqual(J(E.calls), [['kmStart', 'u1', 'android'], 'lifeEnter']);
  assert.deepEqual(E.alerts, []);
  E = kmjEnv({ starts: [ERR('pin-needed'), ERR('pin-needed')], pinOk: true });
  await E.c.kmDoStart(false); await settle();
  assert.deepEqual(E.alerts, ['교회 생활 확인 번호를 먼저 넣어 주세요. 이 단추를 다시 눌러 주세요.']);
  // 문 닫힘 — 문 캐시를 새로 받고 글 · 그 밖 오류 글(서버 글자는 쓰지 않는다)
  E = kmjEnv({ starts: [ERR('closed')] });
  await E.c.kmDoStart(false);
  assert.ok(E.calls.includes('refreshOpen'), 'closed — 문 캐시를 새로 받는다(다음에 칸이 사라진다)');
  assert.deepEqual(E.alerts, ['지금은 연결할 수 없어요']);
  for (const [code, want] of [['guardian', '보호자(부모님) 확인을 마친 뒤에 쓸 수 있어요'], ['no-key', '준비 중이에요. 잠시 뒤 다시 해 주세요'],
    ['HTTP 500', '잠시 뒤 다시 해 주세요'], ['<img src=x onerror=alert(1)>', '잠시 뒤 다시 해 주세요']]) {
    E = kmjEnv({ starts: [ERR(code)] });
    await E.c.kmDoStart(false);
    assert.deepEqual(E.alerts, [want], code);
  }
  // 로그인 전 · env 를 모를 때
  E = kmjEnv({ user: null });
  await E.c.kmDoStart(false);
  assert.deepEqual([E.calls.length, E.alerts], [0, ['지금은 연결할 수 없어요']]);
  E = kmjEnv({ env: '' });
  await E.c.kmDoStart(false);
  assert.deepEqual(J(E.calls[0]), ['kmStart', 'u1', 'pc'], 'env 를 모르면 pc');
});

test('⑤b 보호자 확인 판 — guardian-renew 면 판(보관 다섯) · 「보호자(부모님)가 확인했어요」 → guardian 을 실어 한 번만 다시 · 닫기면 그만 · 두 번째도 막히면 글(T20c)', async () => {
  // 판 글 — 고정 글 · 보관 다섯 글자 그대로 · 「알림」 없음 · 스크립트 없음
  const P = kmPure();
  assert.equal(typeof P.kmGuardianHtml, 'function', 'kmGuardianHtml 은 순수 구간에');
  const h = P.kmGuardianHtml();
  assert.equal(h.indexOf('<div class="km-panel">'), 0);
  for (const s of ['<p>카톡으로 묵상 받기를 켜면 교회가 아래를 보관해요.</p>',
    '<p><b>카카오 회원번호 · 메시지를 보내는 권한 토큰(암호화해 보관) · 연결한 때 · 보낸 날 · 끊긴 때와 그 까닭</b></p>',   // 방침 1항 · 6항과 같은 다섯(T23 고침 1)
    '<p>보호자(부모님)께서 확인하신 때도 함께 기록해요.</p>',   // 이 단추가 kakao_memo_links.guardian_ok_at 을 남긴다(kmFinish p_guardian)
    '<p>이름 · 소속은 카톡으로 보내지 않아요. 앱 설정에서 끌 수 있고, 끄면 교회 서버의 연결 정보를 바로 지워요.</p>',   // 「언제든」 없음(T23 고침 3 F5)
    '<p>보호자(부모님)께서 읽고 아래 단추를 눌러 주세요.</p>']) assert.ok(h.includes(s), s);
  assert.ok(h.includes('보호자(부모님)'));
  assert.ok(!h.includes('알림'), '이 기능을 「알림」이라 부르지 않는다');
  assert.ok(!h.includes('언제든'), '「언제든」 끄기는 늘 참이 아니다(T23 고침 3 F5)');
  assert.ok(!/<script/i.test(h), '스크립트 없음');
  for (const w of BAN) assert.ok(!h.includes(w), '금지 낱말: ' + w);
  assert.equal(P.kmErrMsg('guardian-renew'), '보호자(부모님) 확인을 마친 뒤에 쓸 수 있어요', '표 밖(retry)으로 새지 않는다 — guardian 과 같은 글');
  assert.equal(P.kmErrMsg('guardian-renew'), P.kmErrMsg('guardian'));
  // 서버가 guardian-renew → 판 한 번 → 「보호자(부모님)가 확인했어요」 → 셋째 인자 true 로 다시 → 카카오로
  let E = kmjEnv({ starts: [ERR('guardian-renew')] });
  await E.c.kmDoStart(false); await settle();
  assert.equal(E.confirms.length, 2, '보호자 판 한 번 → 두 번째 판(T22b)');
  assert.equal(E.confirms[1][1].title, '💬 카카오에서 동의하기', '이 대역은 SDK 가 없다 — 카카오 화면 꼴(T22c)');
  assert.deepEqual(E.confirms[0][1], { title: '💬 보호자(부모님) 확인', okText: '보호자(부모님)가 확인했어요', cancelText: '닫기' });
  assert.equal(E.confirms[0][0], P.kmGuardianHtml(), '판 글은 kmGuardianHtml 그대로');
  assert.deepEqual(J(E.calls), [['kmStart', 'u1', 'android'], ['kmStart', 'u1', 'android', true]], '두 번째 부름의 셋째 인자 true');
  assert.equal(E.c.location.href, 'https://kauth.kakao.com/oauth/authorize?client_id=k&state=s', '확인 뒤 이어서 카카오로');
  assert.deepEqual(E.alerts, []);
  // 「닫기」 — 두 번째 부름 없음 · 글도 없음
  E = kmjEnv({ starts: [ERR('guardian-renew')], yes: false });
  await E.c.kmDoStart(false); await settle();
  assert.equal(E.confirms.length, 1);
  assert.deepEqual(J(E.calls), [['kmStart', 'u1', 'android']], '닫으면 다시 부르지 않는다');
  assert.deepEqual(E.alerts, []);
  assert.equal(E.c.location.href, '');
  // 두 번째도 guardian-renew — 판을 또 띄우지 않고 글(끝없이 돌지 않게)
  E = kmjEnv({ starts: [ERR('guardian-renew'), ERR('guardian-renew')] });
  await E.c.kmDoStart(false); await settle();
  assert.equal(E.confirms.length, 1, '판은 한 번만');
  assert.equal(E.calls.filter((x) => x[0] === 'kmStart').length, 2);
  assert.deepEqual(E.alerts, ['보호자(부모님) 확인을 마친 뒤에 쓸 수 있어요']);
  // 판에서 확인했는데 서버가 guardian(옛 확인이 아니게 됨 등) — 같은 글
  E = kmjEnv({ starts: [ERR('guardian-renew'), ERR('guardian')] });
  await E.c.kmDoStart(false); await settle();
  assert.deepEqual(E.alerts, ['보호자(부모님) 확인을 마친 뒤에 쓸 수 있어요']);
  // 판 → 예 → 서버가 pin-needed(확인 번호가 없는 기기) — 확인 번호 판(lifeEnter)으로 가고, 그 뒤 부름에도 보호자 확인을 들고 간다(again · guardian 은 따로)
  E = kmjEnv({ starts: [ERR('guardian-renew'), ERR('pin-needed')], pinOk: true });
  await E.c.kmDoStart(false); await settle();
  assert.deepEqual(J(E.calls), [['kmStart', 'u1', 'android'], ['kmStart', 'u1', 'android', true], 'lifeEnter', ['kmStart', 'u1', 'android', true]],
    '판 뒤 pin-needed → lifeEnter → 콜백의 kmStart 셋째 인자 true');
  assert.equal(E.confirms.length, 2, '보호자 판은 한 번만 · 그 뒤 두 번째 판(T22b)');
  assert.equal(E.confirms[1][1].okText, '카카오 화면 열기', 'SDK 없음 — 카카오 화면 꼴(T22c)');
  assert.equal(E.c.location.href, 'https://kauth.kakao.com/oauth/authorize?client_id=k&state=s', '번호를 넣은 뒤 연결 판을 다시 열지 않아도 두 번째 판 → 카카오로');
  assert.deepEqual(E.alerts, []);
  // 판 → 예 → pin-locked — lifeEnter 가 잠김 판(글 없음)
  E = kmjEnv({ starts: [ERR('guardian-renew'), ERR('pin-locked')] });
  await E.c.kmDoStart(false); await settle();
  assert.deepEqual(J(E.calls), [['kmStart', 'u1', 'android'], ['kmStart', 'u1', 'android', true], 'lifeEnter']);
  assert.deepEqual(E.alerts, []);
  // 보통 시작은 셋째 인자를 싣지 않는다(⑤ 의 부름 꼴 그대로)
  E = kmjEnv({});
  await E.c.kmDoStart(false);
  assert.deepEqual(J(E.calls), [['kmStart', 'u1', 'android']]);
});

test('⑤c 간편로그인(T22b) — 두 번째 판 · 「카카오톡 열기」 그 손길에서 Kakao.Auth.authorize · SDK 없으면 서버 주소 · 닫기 · 판 글 · 주소 풀기', async () => {
  const P = kmPure();
  assert.equal(typeof P.kmTalkHtml, 'function', 'kmTalkHtml 은 순수 구간에');
  assert.equal(typeof P.kmAuthParts, 'function', 'kmAuthParts 는 순수 구간에');
  // ⓔ 두 번째 판 글 — 폰 · 아이폰 앱 · PC · 대체 링크(href = kmEsc(서버 주소) · 카카오 계정 로그인 길 · A안)
  const U = 'https://kauth.kakao.com/oauth/authorize?a=1&b="x"<y>';
  const phone = P.kmTalkHtml({ env: 'android', native: false, pc: false }, U);
  const ios = P.kmTalkHtml({ env: 'ios-app', native: true, pc: false }, U);
  const pc = P.kmTalkHtml({ env: 'pc', native: false, pc: true }, U);
  const ALT = '<p class="km-alt-row"><a class="km-alt" href="https://kauth.kakao.com/oauth/authorize?a=1&amp;b=&quot;x&quot;&lt;y&gt;">카카오톡이 안 열리면: 카카오 계정으로 로그인</a></p>';
  for (const h of [phone, ios, pc]) {
    assert.equal(h.indexOf('<div class="km-panel">'), 0);
    assert.ok(!/<script|\son[a-z]+=/i.test(h), '스크립트 · on*= 없음');
    assert.ok(!h.includes('바로 돌아와요'));
    for (const w of BAN) assert.ok(!h.includes(w), '금지 낱말: ' + w);
    assert.doesNotMatch(h, /알림|매일/, '「알림」 · 「매일」을 쓰지 않는다');
  }
  assert.ok(phone.includes(ALT) && ios.includes(ALT), '폰 · 아이폰 앱은 대체 링크(서버 주소 · kmEsc)');
  assert.ok(!pc.includes('km-alt'), 'PC 는 SDK 도 계정 로그인 화면이라 같은 길 — 링크를 두지 않는다');
  for (const s of ['<p>카카오톡이 열리면 동의해 주세요. 동의한 뒤 이 화면으로 돌아오지 않으면 직접 돌아와 주세요.</p>', '<p>10분 안에 마쳐 주세요.</p>',
    '<p>카카오톡이 없거나 안 열리면 카카오 계정 로그인 화면이 나올 수 있어요.</p>']) assert.ok(phone.includes(s), '폰: ' + s);
  for (const s of ['<p>카카오톡이 열리면 동의를 마친 뒤, 이 앱으로 직접 돌아와 주세요.</p>',
    '<p>카카오톡이 안 열리면 사파리가 열릴 수 있어요. 그때는 사파리에서 연결을 마친 뒤 『앱으로 돌아가기』를 눌러 주세요.</p>', '<p>10분 안에 마쳐 주세요.</p>']) assert.ok(ios.includes(s), '아이폰 앱: ' + s);
  assert.ok(pc.includes('<p>컴퓨터에서는 카카오 계정 로그인 화면이 나올 수 있어요. 그때는 카카오 계정과 비밀번호로 로그인해 주세요.</p>'), 'PC: 계정 로그인 안내');
  assert.ok(!pc.includes('폰에서 하시면'), 'PC 폰 줄은 연결 판 tip 에 이미 있다 — 두 판에 걸쳐 되풀이하지 않는다');
  assert.ok(!pc.includes('카카오톡이 열리면') && !pc.includes('10분'), 'PC 는 카카오톡을 약속하지 않는다(SDK isSupportEasyLogin = 폰만)');
  // 주소 풀기 — 접두 · redirect_uri · state · scope=talk_message · http(s) 만 · 깨진 % 글자
  const FULL = 'https://kauth.kakao.com/oauth/authorize?response_type=code&client_id=rest-k&redirect_uri=http%3A%2F%2Flocalhost%3A8765%2Fkakao%2F&scope=talk_message&state=1.iv_-x.ct-_y';
  assert.deepEqual(J(P.kmAuthParts(FULL)), { redirectUri: 'http://localhost:8765/kakao/', state: '1.iv_-x.ct-_y' });
  for (const bad of ['https://kauth.kakao.com/oauth/authorize?client_id=k&state=s', FULL.replace('scope=talk_message', 'scope=profile'), FULL.replace('state=1.iv_-x.ct-_y', 'state='),
    FULL.replace('http%3A%2F%2Flocalhost', 'javascript%3Aalert(1)%2F%2Flocalhost'), FULL.replace('%2Fkakao', '%E0%A4%A'),
    'https://evil.example/?redirect_uri=http%3A%2F%2Fx%2F&state=y&scope=talk_message', null, 5]) assert.equal(P.kmAuthParts(bad), null, String(bad));
  // ⓐ kmStart 성공 → 두 번째 판(제목 · 단추 · 글 = kmTalkHtml) → ⓑ 「카카오톡 열기」 → Kakao.Auth.authorize 한 번(주소에서 푼 값 그대로 · prompt · throughTalk 없음) · 서버 주소로는 안 간다
  let E = kmjEnv({ starts: [{ ok: true, url: FULL }], sdk: 'ok' });
  await E.c.renderKmPanel('settings'); await settle();
  assert.equal(E.confirms.length, 2);
  assert.deepEqual(E.confirms[1][1], { title: '💬 카카오톡에서 동의하기', okText: '카카오톡 열기', cancelText: '닫기' });
  assert.equal(E.confirms[1][0], P.kmTalkHtml({ env: 'android', native: false, pc: false }, FULL), '두 번째 판 글은 kmTalkHtml 그대로');
  assert.deepEqual(E.auths, [{ redirectUri: 'http://localhost:8765/kakao/', state: '1.iv_-x.ct-_y', scope: 'talk_message' }]);
  assert.equal(E.c.location.href, '', 'SDK 길이면 서버 주소로 가지 않는다');
  assert.deepEqual(E.alerts, []);
  assert.ok(E.sdkLoads.length >= 1, '연결 판을 열 때 SDK 를 미리 부른다');
  await E.c.kmDoStart(false);
  assert.equal(E.calls.length, 1, '넘어간 뒤 3초는 다시 눌러도 아무것도 안 한다');
  // ⓑ 그 손길 안 — appConfirm 대역이 누름 처리 안에서 바로 then 을 부르는 동안만 켜진 표시를 authorize 가 적는다(누름 뒤에 await · setTimeout · kmSdkLoad().then 을 끼우면 떨어진다)
  E = kmjEnv({ starts: [{ ok: true, url: FULL }], sdk: 'ok', syncTap: true });
  await E.c.kmDoStart(false); await settle();
  assert.deepEqual([E.confirms.length, E.taps], [1, [true]], '「카카오톡 열기」 누름 안에서 기다림 없이 authorize(크롬은 손길 밖에서 카카오톡을 열지 않는다)');
  // ⓒ SDK 없음(받기 함수도 없음) · 키 없음(거절) · authorize 가 던짐 · 주소를 못 풂 → 예전처럼 서버 주소로(두 번째 판은 그대로)
  for (const [o, url] of [[{}, FULL], [{ sdk: 'fail' }, FULL], [{ sdk: 'throw' }, FULL], [{ sdk: 'ok' }, 'https://kauth.kakao.com/oauth/authorize?client_id=k&state=s']]) {
    E = kmjEnv(Object.assign({ starts: [{ ok: true, url }] }, o));
    await E.c.kmDoStart(false); await settle();
    assert.equal(E.c.location.href, url, JSON.stringify(o));
    assert.equal(E.confirms.length, 1, '두 번째 판: ' + JSON.stringify(o));
    assert.deepEqual(E.alerts, [], JSON.stringify(o));
  }
  // SDK 받기가 멈춰도(pshKakaoLoad 20초 · loadLazyJs 는 한도 없음) 연결 단추는 멈추지 않는다 — KM_SDK_WAIT(5초 안) 뒤 두 번째 판 → 서버 주소로(연결은 늘 할 수 있다)
  for (const sdk of ['hang', 'lazyhang']) {
    E = kmjEnv({ starts: [{ ok: true, url: FULL }], sdk });
    const p = E.c.kmDoStart(false); await settle();
    assert.equal(E.confirms.length, 0, sdk + ' — 한도 전에는 판을 아직 안 연다');
    assert.ok(E.waits.length === 1 && E.waits[0] === E.c.KM_SDK_WAIT && E.c.KM_SDK_WAIT > 0 && E.c.KM_SDK_WAIT <= 5000, sdk + ' — 기다림 한도 하나(5초 안): ' + JSON.stringify(E.waits));
    E.timers.splice(0).forEach((f) => f()); await settle(); await p;
    assert.equal(E.confirms.length, 1, sdk + ' — 한도가 지나면 두 번째 판');
    assert.deepEqual([E.c.location.href, E.auths.length, E.alerts.length], [FULL, 0, 0], sdk + ' — 서버 주소로');
  }
  // pray-share.js 가 아직 안 실린 앱 — app.js loadLazyJs('prayShare') 로 받은 뒤 그 pshKakaoLoad(SDK 를 싣는 곳은 한 곳)
  E = kmjEnv({ starts: [{ ok: true, url: FULL }], sdk: 'lazy' });
  await E.c.renderKmPanel('med'); await settle();
  assert.ok(E.lazies.length >= 1 && E.lazies.every((n) => n === 'prayShare'), JSON.stringify(E.lazies));
  assert.equal(E.auths.length, 1);
  // ⓓ 「닫기」 — 이동 없음 · SDK 안 부름 · 3초 기다림 없이 바로 다시 누를 수 있다(SDK 기다림 한도 타이머는 따로 — waits 로 가른다)
  E = kmjEnv({ starts: [{ ok: true, url: FULL }], sdk: 'ok', yes: [true, false] });
  await E.c.renderKmPanel('nudge'); await settle();
  assert.deepEqual([E.c.location.href, E.auths.length, E.waits.filter((ms) => ms === 3000).length], ['', 0, 0]);
  await E.c.kmDoStart(false); await settle();
  assert.equal(E.calls.filter((x) => x[0] === 'kmStart').length, 2, '닫으면 바로 다시 누를 수 있다');
  // PC — SDK 도 카카오톡이 아니라 계정 로그인 화면 · 제목 · 단추가 카카오톡을 약속하지 않는다 · 교환 확인을 위해 SDK(JS 키) 길은 그대로(T22b-2)
  E = kmjEnv({ env: 'pc', starts: [{ ok: true, url: FULL }], sdk: 'ok' });
  await E.c.kmDoStart(false); await settle();
  assert.deepEqual(E.confirms[0][1], { title: '💬 카카오에서 동의하기', okText: '카카오 화면 열기', cancelText: '닫기' });
  assert.equal(E.confirms[0][0], P.kmTalkHtml({ env: 'pc', native: false, pc: true }, FULL));
  assert.equal(E.auths.length, 1);
  // 아이폰 앱 — 두 번째 판 글은 아이폰 앱 판
  E = kmjEnv({ env: 'ios-app', starts: [{ ok: true, url: FULL }], sdk: 'ok' });
  await E.c.kmDoStart(false); await settle();
  assert.equal(E.confirms[0][0], P.kmTalkHtml({ env: 'ios-app', native: true, pc: false }, FULL));
});

test('⑥ 끄기 확인 판 → 끄기 — 「그대로 두기」 · 끈 뒤 띠 30일 접기 · 상태 off · 실패하면 그대로', async () => {
  let E = kmjEnv({ yes: false });
  await E.c.kmConfirmOff();
  assert.equal(E.confirms.length, 1);
  assert.equal(E.confirms[0][0], '끄면 이제 카톡 「나와의 채팅」으로 묵상을 보내지 않아요. 교회 서버의 연결 정보도 바로 지워요.');
  assert.deepEqual(E.confirms[0][1], { title: '💬 카톡으로 묵상 받기 끄기', okText: '끄기', cancelText: '그대로 두기', danger: true });
  assert.deepEqual(J(E.calls), [], '「그대로 두기」면 아무것도 안 한다');
  E = kmjEnv({});
  const t0 = Date.now();
  await E.c.kmConfirmOff();
  assert.deepEqual(J(E.calls), [['kmOff', 'u1'], ['setState', 'off']]);
  const until = Number(E.c.localStorage.getItem('km-nudge-snooze'));
  assert.ok(until >= t0 + 30 * 86400000 - 1000 && until <= Date.now() + 30 * 86400000 + 1000, '끈 뒤 30일은 첫 화면 띠를 안 띄운다');
  assert.equal(E.alerts.length, 1);
  assert.ok(E.alerts[0].startsWith('껐어요. 이제 보내지 않아요(이미 보낸 메시지는 카톡에 남아요).'),
    '끈 뒤 첫 문장은 설계 「② 설정」 그대로(T22 관문 ① 결과에 따라 뒤에 한 문장이 붙을 수 있다 — 그래서 startsWith)');
  E = kmjEnv({ offFail: true });
  await E.c.kmConfirmOff();
  assert.deepEqual(J(E.calls), [['kmOff', 'u1']], '실패하면 상태를 바꾸지 않는다');
  assert.equal(E.c.localStorage.getItem('km-nudge-snooze'), null);
  assert.deepEqual(E.alerts, ['잠시 뒤 다시 해 주세요']);
  E = kmjEnv({ user: null });
  await E.c.kmDoOff();
  assert.deepEqual([E.calls.length, E.alerts], [0, ['잠시 뒤 다시 해 주세요']]);
});

// ── 자리 셋 · CSS(T19) ──
// ⚠️ T22c(친구 12-24 「우선 첫화면에는 숨겨주시고 설정화면에만」) — 묵상 창 단추 · 첫 화면 띠는 KM_ENTRY_MED · KM_ENTRY_HOME = false 로 숨겼다.
//   이 시험은 두 상수를 true 로 둔 문맥(kmCtx entry:true)에서 돈다 — 되살릴 때(true 한 줄)의 동작을 계속 지킨다. 지금 값(false)의 숨김은 ⑩.
test('⑦ 자리 셋 그리기 — 묵상 창 · 설정 칸 · 첫 화면 띠(모르면 안 그림 · 문 · 어린 부서 · 접기) · KM_ENTRY_* = true 문맥', () => {
  const draw = (o) => {
    const E = kmCtx(Object.assign({ entry: true }, o), ['kmMedHtml', 'kmSettingHtml', 'renderKmNudge']);
    const h = {};
    const mk = (id) => ({ id, hidden: true, innerHTML: '', addEventListener: (t, f) => { h[id] = f; } });
    for (const id of ['km-nudge', 'km-nudge-go', 'km-nudge-x']) E.els[id] = mk(id);
    E.c.renderKmNudge();
    return { E, h, med: E.c.kmMedHtml(), set: E.c.kmSettingHtml(), setFail: E.c.kmSettingHtml(true), nudge: E.els['km-nudge'] };
  };
  const ON = { 'kakaoMemoOpen:v1': 'on' };
  const withState = (s, base) => Object.assign({ 'km-state::u1': s }, base || {});
  // 모름 — 아무 단추도 없다(잘못된 「꺼짐」 안내를 하지 않게)
  let D = draw({ ls: ON });
  assert.equal(D.med, '');
  assert.match(D.set, /<div class="km-set-state">확인하는 중이에요…<\/div><div class="km-set-line">/);
  assert.match(D.setFail, /지금은 확인할 수 없어요\. 잠시 뒤 다시 열어 주세요/);
  assert.equal(D.nudge.hidden, true);
  // 꺼짐 — 묵상 창 단추 · 설정 「켜기」 · 첫 화면 띠
  D = draw({ ls: withState('off', ON) });
  assert.equal(D.med, '<button class="km-med-btn" id="med-km">💬 카톡으로 받기</button>', '「매일」을 붙이지 않는다 — 묵상이 없는 날은 보내지 않는다(최종 검토 고침 B privacy-5)');
  assert.match(D.set, /<div class="km-set-state">꺼져 있어요<\/div><div class="km-set-btns"><button class="km-set-btn" id="km-set-on">켜기<\/button><\/div>/);
  assert.equal(D.nudge.hidden, false);
  assert.match(D.nudge.innerHTML, /💬[\s\S]*오늘의 묵상을 카톡으로 받아 보세요[\s\S]*id="km-nudge-go">받기<[\s\S]*id="km-nudge-x" aria-label="30일 동안 안 보기">✕</);
  const opened = [];
  D.E.c.renderKmPanel = (from) => { opened.push(from); };
  D.h['km-nudge-go']();
  assert.deepEqual(opened, ['nudge'], '띠 「받기」 → 연결 판');
  const t0 = Date.now();
  D.h['km-nudge-x']();
  assert.equal(D.nudge.hidden, true);
  assert.ok(Number(D.E.c.localStorage.getItem('km-nudge-snooze')) >= t0 + 30 * 86400000 - 1000, '✕ — 30일 접기');
  D.E.c.renderKmNudge();
  assert.equal(D.nudge.hidden, true, '접은 동안은 다시 그려도 안 보인다');
  D = draw({ ls: Object.assign(withState('off', ON), { 'km-nudge-snooze': String(Date.now() - 1000) }) });
  assert.equal(D.nudge.hidden, false, '접기가 끝나면 다시');
  // 켜짐
  D = draw({ ls: withState('on', ON) });
  assert.equal(D.med, '<div class="km-med-on">✓ 카톡으로 받는 중</div>');
  assert.match(D.set, /<div class="km-set-state">켜져 있어요<\/div><div class="km-set-btns"><button class="km-set-btn km-set-off" id="km-set-off">끄기<\/button><\/div>/);
  assert.equal(D.nudge.hidden, true, '연결하면 띠는 사라진다');
  // 끊김
  D = draw({ ls: withState('broken', ON) });
  assert.equal(D.med, '<button class="km-med-btn km-broken" id="med-km">카톡 연결이 끊겼어요 · 다시 연결</button>');
  assert.match(D.set, /<div class="km-set-state km-broken">카톡 연결이 끊겼어요<\/div><div class="km-set-btns"><button class="km-set-btn" id="km-set-on">다시 연결<\/button><button class="km-set-btn km-set-off" id="km-set-off">끄기<\/button><\/div>/);
  assert.equal(D.nudge.hidden, true);
  // 문 닫힘 — 연결한 분은 설정에서 끄기만 · 묵상 창 · 띠 없음
  D = draw({ ls: withState('on') });
  assert.equal(D.med, '', '문이 닫히면 「받는 중」도 그리지 않는다');
  assert.match(D.set, /<div class="km-set-state">연결돼 있어요<\/div>[\s\S]*id="km-set-off"/);
  assert.doesNotMatch(D.set, /km-set-on/);
  D = draw({ ls: withState('broken') });
  assert.doesNotMatch(D.set, /km-set-on/, '문이 닫혔으면 「다시 연결」 없음(서버가 closed)');
  assert.match(D.set, /id="km-set-off"/);
  assert.equal(draw({ ls: withState('off') }).nudge.hidden, true);
  // 보호자 확인 안 한 어린 부서 — 문이 열려도 없다
  D = draw({ ls: withState('off', ON), user: { user_id: 'u1', name: '가', kid: true } });
  assert.deepEqual([D.med, D.nudge.hidden], ['', true]);
  assert.doesNotMatch(D.set, /km-set-on/);
  // 설정 한 줄 · copy-truth
  for (const s of ['on', 'off', 'broken', '']) {
    const x = draw({ ls: s ? withState(s, ON) : ON });
    assert.ok(x.set.includes('<div class="km-set-line">새벽 5시 무렵 · 나와의 채팅 · 알림 소리 없음</div>'), s);
    const all = x.med + x.set + x.setFail + x.nudge.innerHTML;
    for (const w of BAN) assert.ok(!all.includes(w), '금지 낱말: ' + w);
    // 「매일」에는 「묵상이 준비된 날」을 붙인다(copy-truth · global-constraints 15) — 묵상 창 단추(kmMedHtml)도 막힌 글 검사에(최종 검토 고침 B privacy-5)
    for (const [k, v] of [['kmMedHtml', x.med], ['kmSettingHtml', x.set + x.setFail], ['renderKmNudge', x.nudge.innerHTML]]) {
      assert.ok(!v.includes('매일') || v.includes('묵상이 준비된 날'), k + ' — 「매일」만 있고 「묵상이 준비된 날」이 없다: ' + s);
    }
    assert.doesNotMatch(all, /알림(?! 소리)/, '이 기능을 「알림」이라 부르지 않는다');
  }
});

test('⑧ 자리 셋 배선 — 첫 화면 자리 · 설정 칸(저녁 칸 다음 · isNativeApp 앞) · 묵상 창(#med-share 다음) · 받이 · SET_LABEL_ICON', () => {
  const RS = fnSrc('renderSummary');
  assert.match(RS, /<div id="store-nudge" hidden><\/div>\n\s*<div id="km-nudge" hidden><\/div>\n\s*<button class="todo-go/, '#store-nudge 다음 · .todo-go 앞');
  assert.match(RS, /renderStoreNudge\(\);[^\n]*\n\s*renderKmNudge\(\);/, 'renderStoreNudge 옆에서 채운다');
  const ST = fnSrc('renderSettings');
  assert.match(ST, /id="pushevening-msg"[\s\S]*?` : ""\}\n\s*<div class="setting-block" id="km-setting"\$\{kmSlotShown\(\) \? "" : " hidden"\}>\n\s*<div class="setting-label">💬 카톡으로 묵상 받기<\/div>\n\s*<div id="km-set-body">\$\{kmSettingHtml\(\)\}<\/div>\n\s*<\/div>\n\s*\$\{\(typeof isNativeApp === "function" && isNativeApp\(\)\) \? `/,
    '설정 칸 — 저녁 알림 칸 다음 · isNativeApp 갈래 앞(웹 · 아이폰 앱 같은 자리) · 늘 그리고 안 보일 때는 hidden(T22c)');
  const iT = ST.indexOf('document.getElementById("test-push").addEventListener("click"'), iK = ST.indexOf('document.getElementById("km-set-body")?.addEventListener("click"');
  assert.ok(iT > 0 && iK > iT, '설정 받이 — 칸 하나에 받이 하나(안의 단추는 다시 그려진다)');
  const kSet = ST.slice(iK, iK + 1400);
  assert.match(kSet, /if \(b\.id === "km-set-on"\) kmOpen\("settings"\);/);
  assert.match(kSet, /else if \(b\.id === "km-set-off"\) withLazyJs\("kakaoMemo", \(\) => \{\n\s*if \(typeof kmConfirmOff === "function"\) kmConfirmOff\(\);/);
  assert.match(kSet, /if \(kmSlotShown\(\)\) refreshKmState\(\)\.then\(\(s\) => \{/, '설정을 열 때 상태를 새로 받는다 — 칸이 보일 때만(숨은 칸에 「확인할 수 없어요」를 써 두지 않게 · T22c)');
  assert.match(APP, /\n  "tts-rate-row": "speaker", "pushhour-row": "clock", "pushevening-row": "moon", "km-set-body": "message" \};/, 'A안 — 칸 제목 선 아이콘');
  assert.match(APP, /\n  message: "M/, 'HA_ICON 에 message 가 있어야 한다');
  const MM = fnSrc('showMeditationModal');
  assert.match(MM, /id="med-share">[^\n]*\n\s*<div id="km-med-slot">\$\{kmMedHtml\(\)\}<\/div>\n\s*<div class="med-actions">/, '묵상 창 — #med-share 다음 · med-actions 앞');
  const iS = MM.indexOf('const kmSlot = wrap.querySelector("#km-med-slot");'), iB = MM.indexOf('const sBtn = wrap.querySelector("#med-sermon");');
  assert.ok(iS > 0 && iB > iS, '묵상 창 받이 — 요약 단추 받이 앞');
  const kMed = MM.slice(iS, iB);
  assert.match(kMed, /closest\("#med-km"\)/);
  assert.match(kMed, /b\.disabled = true;\n\s*done\(\);\n\s*setTimeout\(\(\) => kmOpen\("med"\), 260\);/, '이 창을 먼저 걷고 판을 연다(📤 보내기와 같은 까닭)');
  assert.match(kMed, /\n\s*if \(KM_ENTRY_MED\) refreshKmState\(\);/, '묵상 창을 열 때 상태를 새로 받는다 — 단추 자리가 살아 있을 때만(T22c)');
  assert.doesNotMatch(kMed, /\n\s*refreshKmState\(\);/, '자리가 없으면(KM_ENTRY_MED = false) 서버에 묻지 않는다(T22c)');
});

test('⑨ style.css — .km-* 구간 · 새 글자색의 .dark 짝 · 첫 화면 차례 · 빈 자리 숨김', () => {
  const CSS = read('style.css');
  const a = CSS.indexOf('/* ── 💬 카톡으로 묵상 받기('), b = CSS.indexOf('/* ── 💬 카톡으로 묵상 받기 (끝) ── */');
  assert.ok(a >= 0 && b > a, 'style.css 의 카톡 묵상 구간 표식');
  const sec = CSS.slice(a, b);
  for (const s of ['.km-panel', '.km-med-on', '.km-broken', '.km-nudge', '.km-set-']) assert.ok(sec.includes(s), s);
  assert.ok(sec.includes('#km-med-slot:empty { display: none; }'), '상태를 모르면 묵상 창에 빈 틈을 남기지 않는다');
  assert.ok(sec.includes('.home-b .summary-card > #km-nudge { order: 4; }'), '첫 화면 B안 — #store-nudge 와 같은 차례');
  const rules = [...sec.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));
  const darkSels = new Set(rules.filter((r) => /^\.dark /.test(r.sel)).flatMap((r) => r.sel.split(',').map((s) => s.trim().replace(/^\.dark /, ''))));
  let n = 0;
  for (const r of rules) {
    if (/^\.dark /.test(r.sel)) continue;
    if (!/(^|;|\s)color:\s*(#|var\(--(navy|gold|green|error|white)\))/.test(r.body)) continue;
    for (const s of r.sel.split(',').map((x) => x.trim())) { assert.ok(darkSels.has(s), s + ' — 새 글자색에 .dark 짝이 없다(CLAUDE.md)'); n++; }
  }
  assert.ok(n >= 8, '글자색 규칙을 못 읽었다(' + n + ') — 이 시험이 낡았다');
});

// ── 연결 자리는 설정 하나 · 작은 고침(T22c) ──
test('⑩ 연결 자리는 ⚙️ 설정 하나(T22c · 친구 12-24) — 상수 false · 묵상 창 · 첫 화면 띠 숨김 · 설정 칸은 늘 그리고 hidden · 문이 오면 그 자리에서', async () => {
  // 1. 상수 두 줄 — KM_NUDGE_KEY 바로 아래 · 값 false(true 한 줄로 되살린다 · 코드는 남긴다)
  const lines = APP.slice(APP.indexOf('\nconst KM_NUDGE_KEY = ') + 1).split('\n');
  assert.ok(lines[1].startsWith('const KM_ENTRY_HOME = false;'), '첫 화면 띠 숨김 상수(KM_NUDGE_KEY 바로 아래): ' + lines[1]);
  assert.ok(lines[2].startsWith('const KM_ENTRY_MED = false;'), '묵상 창 단추 숨김 상수(그다음 줄): ' + lines[2]);
  assert.ok(constLine('KM_ENTRY_HOME').startsWith('const KM_ENTRY_HOME = false;') && constLine('KM_ENTRY_MED').startsWith('const KM_ENTRY_MED = false;'));
  // 2. 지금 값(false) — 상태 · 문과 상관없이 묵상 창에는 아무것도 없고(「✓ 카톡으로 받는 중」도) 첫 화면 띠는 숨는다 · 설정 칸은 그대로
  for (const s of ['off', 'on', 'broken']) {
    const E = kmCtx({ door: 'on', ls: { 'kakaoMemoOpen:v1': 'on', 'km-state::u1': s } }, ['kmMedHtml', 'kmSettingHtml', 'renderKmNudge']);
    const nudge = { hidden: false, innerHTML: '<div class="km-nudge">옛 띠</div>', addEventListener: () => { throw new Error('띠 받이를 달면 안 된다'); } };
    E.els['km-nudge'] = nudge;
    E.c.renderKmNudge();
    assert.deepEqual([nudge.hidden, nudge.innerHTML], [true, ''], '첫 화면 띠 숨김: ' + s);
    assert.equal(E.c.kmMedHtml(), '', '묵상 창에는 아무것도 없다: ' + s);
    assert.equal(E.c.kmSlotShown(), true, '설정 칸은 보인다: ' + s);
  }
  assert.match(kmCtx({ ls: { 'kakaoMemoOpen:v1': 'on', 'km-state::u1': 'off' } }, ['kmSettingHtml']).c.kmSettingHtml(), /id="km-set-on">켜기</, '연결 자리 = 설정의 「켜기」');
  // 3. 묵상 창을 열 때 상태 묻기는 자리가 살아 있을 때만 · 앱 시작 · 다시 보일 때 · 설정을 열 때는 그대로(설정 칸이 그 캐시를 쓴다)
  assert.ok(fnSrc('showMeditationModal').includes('\n      if (KM_ENTRY_MED) refreshKmState();'), '묵상 창 상태 묻기 — if (KM_ENTRY_MED) refreshKmState();');
  assert.match(fnSrc('enterAfterLogin'), /\n  refreshKmState\(\);/);
  // 4. 설정 칸 — 늘 그리고 안 보일 때는 hidden · [hidden] 이 이기게 · 열 때 묻기는 보일 때만
  const ST = fnSrc('renderSettings');
  assert.ok(ST.includes('<div class="setting-block" id="km-setting"${kmSlotShown() ? "" : " hidden"}>'), '설정 칸은 늘 그린다(새 브라우저 첫 설정 — 문이 오면 그 자리에서 보이게)');
  assert.ok(!ST.includes('${kmSlotShown() ? `'), '칸을 통째로 빼는 옛 꼴이 남았다');
  assert.ok(ST.includes('if (kmSlotShown()) refreshKmState().then((s) => {'), '숨은 칸에 「확인할 수 없어요」를 써 두지 않게 · 서버에 묻지 않게');
  assert.match(read('style.css'), /\n#km-setting\[hidden\] \{ display: none; \}/, '#km-setting[hidden] — .setting-block 에 display 가 붙어도 숨김이 이기게');
  // 5. 새 브라우저 첫 설정(12-24 시험) — 문 캐시 없음 → "on" 도착 · 설정이 열려 있으면 칸을 그 자리에서 보이고 안을 새 문으로 다시 그린다
  const openSet = (o, body) => {
    const E = kmCtx(o, ['kmSettingHtml']);
    const box = { hidden: true }, b = { innerHTML: body === undefined ? '' : body };
    Object.assign(E.els, { 'km-setting': box, 'km-set-body': b });
    return { E, box, b };
  };
  let S = openSet({ door: 'on', link: 'off', ls: { 'km-state::u1': 'off' } });
  await S.E.c.refreshKakaoMemoOpen(); await settle();
  assert.equal(S.box.hidden, false, '문이 오면 칸이 보인다(첫 화면에 갔다 오지 않아도)');
  assert.match(S.b.innerHTML, /id="km-set-on">켜기</, '상태가 같아(off) kmSetState 가 일찍 돌아가도 「켜기」가 생긴다');
  S = openSet({ door: 'on', link: '' });   // 상태 모름 · 서버도 모르는 답
  await S.E.c.refreshKakaoMemoOpen(); await settle();
  assert.equal(S.box.hidden, false);
  assert.match(S.b.innerHTML, /지금은 확인할 수 없어요/, '끝내 모르면 「확인하는 중이에요…」로 두지 않는다(T22c 고침 2 · 설정을 열 때와 같다)');
  assert.doesNotMatch(S.b.innerHTML, /확인하는 중이에요…/);
  assert.doesNotMatch(S.b.innerHTML, /km-set-on|km-set-off/);
  assert.ok(S.E.calls.some((x) => Array.isArray(x) && x[0] === 'kmStatus'), '칸이 보이면 상태를 묻는다');
  S = openSet({ door: 'on', link: 'off', ls: { 'kakaoMemoOpen:v1': 'on', 'km-state::u1': 'off' } }, 'X');
  await S.E.c.refreshKakaoMemoOpen(); await settle();
  assert.deepEqual([S.box.hidden, S.b.innerHTML, J(S.E.calls)], [true, 'X', [['getConfig', 'kakaoMemoOpen']]], '문 값이 같으면 아무것도 안 바꾼다');
  S = openSet({ door: '', ls: { 'kakaoMemoOpen:v1': 'on', 'km-state::u1': 'off' } });
  S.box.hidden = false;
  await S.E.c.refreshKakaoMemoOpen(); await settle();
  assert.equal(S.box.hidden, true, '문이 닫히면(연결한 적 없음) 그 자리에서 숨긴다');
  assert.doesNotMatch(S.b.innerHTML, /km-set-on/);
  S = openSet({ doorFail: true });
  await S.E.c.refreshKakaoMemoOpen(); await settle();
  assert.deepEqual([S.box.hidden, S.b.innerHTML], [true, ''], '문 「모름」(못 받음 · 캐시 없음)은 닫힘 쪽 — 칸은 숨은 채');
});

test('⑪ T22b 작은 고침 · 두 번째 판 첫 줄(T22c) — SDK 없을 때 판 · kmSdkWait clearTimeout · kmSdkLoad 거절 없음 · .km-alt 44px', async () => {
  const P = kmPure();
  const FULL = 'https://kauth.kakao.com/oauth/authorize?response_type=code&client_id=rest-k&redirect_uri=http%3A%2F%2Flocalhost%3A8765%2Fkakao%2F&scope=talk_message&state=1.iv_-x.ct-_y';
  const ACCOUNT = '<p>카카오 계정 로그인 화면이 나올 수 있어요. 그때는 카카오 계정과 비밀번호로 로그인해 주세요.</p>';
  const SAFARI = '<p>사파리가 열릴 수 있어요. 그때는 사파리에서 연결을 마친 뒤 『앱으로 돌아가기』를 눌러 주세요.</p>';
  // ① SDK 없음(K = null) — 폰도 카카오톡을 약속하지 않는다 · 작은 링크 없음(단추가 곧 그 주소) · 아이폰 앱만 사파리 줄
  assert.equal(P.kmTalkHtml({ env: 'android', native: false, pc: false, noSdk: true }, FULL), '<div class="km-panel">' + ACCOUNT + '</div>');
  assert.equal(P.kmTalkHtml({ env: 'ios-app', native: true, pc: false, noSdk: true }, FULL), '<div class="km-panel">' + ACCOUNT + SAFARI + '</div>');
  for (const [o, want] of [[{ env: 'android' }, ACCOUNT], [{ env: 'android', sdk: 'fail' }, ACCOUNT], [{ env: 'android-app' }, ACCOUNT], [{ env: 'ios-app' }, ACCOUNT + SAFARI]]) {
    const E = kmjEnv(Object.assign({ starts: [{ ok: true, url: FULL }] }, o));
    await E.c.kmDoStart(false); await settle();
    const tag = JSON.stringify(o);
    assert.deepEqual(E.confirms[0][1], { title: '💬 카카오에서 동의하기', okText: '카카오 화면 열기', cancelText: '닫기' }, tag);
    const h = E.confirms[0][0];
    assert.equal(h, '<div class="km-panel">' + want + '</div>', tag);
    assert.ok(!h.includes('km-alt') && !h.includes('카카오톡이 열리면'), tag);
    assert.equal(E.c.location.href, FULL, '단추가 곧 서버 주소: ' + tag);
    for (const w of BAN) assert.ok(!h.includes(w), '금지 낱말: ' + w);
    assert.doesNotMatch(h, /알림|매일/);
  }
  let E = kmjEnv({ env: 'android', starts: [{ ok: true, url: FULL }], sdk: 'ok' });
  await E.c.kmDoStart(false); await settle();
  assert.deepEqual(E.confirms[0][1], { title: '💬 카카오톡에서 동의하기', okText: '카카오톡 열기', cancelText: '닫기' }, 'SDK 있음 · 폰 — 지금과 같다');
  assert.equal(E.confirms[0][0], P.kmTalkHtml({ env: 'android', native: false, pc: false }, FULL));
  assert.ok(E.confirms[0][0].includes('class="km-alt"'), '작은 링크 있음');
  E = kmjEnv({ env: 'pc', starts: [{ ok: true, url: FULL }] });
  await E.c.kmDoStart(false); await settle();
  assert.deepEqual(E.confirms[0][1], { title: '💬 카카오에서 동의하기', okText: '카카오 화면 열기', cancelText: '닫기' }, 'PC 는 SDK 가 없어도 PC 판 그대로');
  assert.equal(E.confirms[0][0], P.kmTalkHtml({ env: 'pc', native: false, pc: true }, FULL));
  // ③ kmSdkWait — SDK 가(또는 null 이) 먼저 오면 4초 타이머를 지운다 · 한도 그대로
  E = kmjEnv({ sdk: 'ok' });
  assert.equal(E.c.KM_SDK_WAIT, 4000);
  const K = await E.c.kmSdkWait();
  assert.ok(K && K.Auth, 'SDK 가 온다');
  assert.ok(E.waits.indexOf(4000) >= 0);
  assert.deepEqual(E.cleared, [E.waits.indexOf(4000) + 1], 'SDK 가 먼저 오면 그 타이머를 clearTimeout');
  E = kmjEnv({});
  assert.equal(await E.c.kmSdkWait(), null);
  assert.deepEqual(E.cleared, [E.waits.indexOf(4000) + 1], '못 받아(null) 먼저 풀려도 지운다');
  E = kmjEnv({ sdk: 'hang' });
  const pw = E.c.kmSdkWait(); await settle();
  assert.deepEqual(E.cleared, [], '아직 안 왔으면 타이머는 그대로');
  E.timers.splice(0).forEach((f) => f());
  assert.equal(await pw, null, '한도가 지나면 null');
  // ② kmSdkLoad — 지연 갈래(pray-share.js 를 받은 뒤 생긴 pshKakaoLoad)가 거절 · 그 자리에서 던져도 바깥으로 거절이 새지 않는다(늘 Kakao 또는 null)
  for (const sdk of ['lazyfail', 'lazythrow']) {
    E = kmjEnv({ sdk });
    const v = await E.c.kmSdkLoad().then((x) => x, (e) => 'REJECTED: ' + (e && e.message));
    assert.equal(v, null, sdk);
    assert.deepEqual([E.lazies, E.sdkLoads.length], [['prayShare'], 1], sdk);
  }
  // ④ .km-alt 누르는 자리 44px 이상 · 밑줄 · 색 그대로(새 글자색 없음)
  const alt = /\n\.km-alt \{([^}]*)\}/.exec(read('style.css'));
  assert.ok(alt, '.km-alt 규칙');
  const mh = /min-height:\s*(\d+)px/.exec(alt[1]);
  assert.ok(mh && Number(mh[1]) >= 44, '.km-alt min-height 44px 이상: ' + alt[1]);
  assert.match(alt[1], /display:\s*inline-flex/);
  assert.match(alt[1], /color:\s*inherit/);
  assert.match(alt[1], /text-decoration:\s*underline/);
  // A4 — 두 번째 판 폰 첫 줄(어느 기기에서도 사실 — 안드로이드는 저절로 돌아옴 확인 · 아이폰은 모름)
  const phone = P.kmTalkHtml({ env: 'android', native: false, pc: false }, FULL);
  assert.equal(phone.indexOf('<div class="km-panel"><p>카카오톡이 열리면 동의해 주세요. 동의한 뒤 이 화면으로 돌아오지 않으면 직접 돌아와 주세요.</p>'), 0, '폰 첫 줄');
  assert.ok(!KMJ.includes('(저절로 돌아오지 않을 수 있어요)'), '옛 줄이 남았다');
  assert.ok(P.kmTalkHtml({ env: 'ios-app', native: true }, FULL).includes('<p>카카오톡이 열리면 동의를 마친 뒤, 이 앱으로 직접 돌아와 주세요.</p>'), '아이폰 앱 갈래는 그대로');
});

test('⑫ T22c 고침 2 — 설정 칸 맞추기 한 함수(kmSyncSettingBox · 🧪 명단 늦게 와도 · 끝내 모르면 「확인할 수 없어요」) · 주소 못 풀면 카카오 화면 꼴 · 연결 판 만 14세 줄', async () => {
  const isStatus = (x) => Array.isArray(x) && x[0] === 'kmStatus';
  // (d) 배선 글자 — refreshKmState 정의 바로 뒤 · 문 갱신은 한 줄 · 🧪 명단 갱신은 renderSummary 바로 뒤 한 줄(typeof 로 — duty-front 는 그 함수 없이 잘라 돌린다)
  const KS = fnSrc('kmSyncSettingBox');
  const aRS = APP.indexOf('\nfunction refreshKmState() {');
  assert.ok(aRS > 0 && APP.indexOf('\nfunction kmSyncSettingBox() {') === APP.indexOf('\n}\n', aRS) + 2, 'kmSyncSettingBox 는 refreshKmState 정의 바로 뒤');
  assert.ok(KS.includes('if (!s && b && kmSlotShown()) b.innerHTML = kmSettingHtml(true);'), '끝내 모르면 「지금은 확인할 수 없어요」(보이는 칸에만)');
  const RO = fnSrc('refreshKakaoMemoOpen');
  assert.ok(RO.includes('\n      if (document.querySelector(".todo-go")) renderSummary();\n      kmSyncSettingBox();\n    }'), 'refreshKakaoMemoOpen — renderSummary 다음 kmSyncSettingBox(); 한 줄');
  assert.ok(!RO.includes('km-setting') && !RO.includes('km-set-body') && !RO.includes('refreshKmState'), 'refreshKakaoMemoOpen 에 옛 칸 블록 · 상태 묻기가 남았다');
  const RM = fnSrc('refreshMinistryTester');
  assert.ok(RM.includes('\n      if (document.querySelector(".todo-go")) renderSummary();\n      if (typeof kmSyncSettingBox === "function") kmSyncSettingBox();'), 'refreshMinistryTester — renderSummary 바로 뒤 kmSyncSettingBox()');
  assert.ok(RM.includes('\n      refreshEventOpen();\n    }') && RM.includes('dutyOpenIfWanted();'), 'refreshMinistryTester 의 다른 줄은 그대로');

  const openSet = (o) => {
    const E = kmCtx(o, ['kmSettingHtml']);
    const box = { hidden: true }, b = { innerHTML: '' };
    Object.assign(E.els, { 'km-setting': box, 'km-set-body': b });
    return { E, box, b };
  };
  // (a) 새 브라우저 첫 설정 — 문 캐시 없음 → "on" 도착 · 칸 hidden · 상태 묻기 실패(통신) → 칸 보임 · 「지금은 확인할 수 없어요」
  let S = openSet({ door: 'on', statusFail: true });
  await S.E.c.refreshKakaoMemoOpen(); await settle();
  assert.equal(S.box.hidden, false, '문이 오면 칸이 보인다');
  assert.match(S.b.innerHTML, /지금은 확인할 수 없어요\. 잠시 뒤 다시 열어 주세요/, '끝내 모르면 「확인하는 중이에요…」로 두지 않는다(copy-truth)');
  assert.doesNotMatch(S.b.innerHTML, /확인하는 중이에요…|km-set-on|km-set-off/);
  assert.ok(S.E.calls.some(isStatus), '칸이 보이면 상태를 묻는다');
  // (b) 문 "test" · 🧪 캐시 거짓 → 참(refreshMinistryTester 의 before !== now) · 열린 설정 칸 hidden → 보임 · 상태를 묻는다
  const tester = (o, isTester) => {
    const T = openSet(o);
    vm.runInContext(constLine('MIN_TESTER_KEY') + '\n' + fnSrc('ministryTesterCached') + '\n' + fnSrc('refreshMinistryTester'), T.E.c);   // 진짜 캐시 판정(기기 저장을 본다)
    T.E.c.dutyOpenIfWanted = () => {};
    T.E.c.refreshEventOpen = () => { T.E.calls.push('events'); };
    T.E.c.api.ministryTester = (uid) => { T.E.calls.push(['ministryTester', uid]); return Promise.resolve({ ok: true, tester: isTester }); };
    return T;
  };
  S = tester({ link: 'off', ls: { 'kakaoMemoOpen:v1': 'test', 'ministry-tester::u1': '0', 'km-state::u1': 'off' } }, true);
  assert.equal(S.E.c.kmSlotShown(), false, '시작 — 🧪 캐시가 거짓이라 칸은 숨김');
  S.E.c.refreshMinistryTester(); await settle();
  assert.equal(S.E.c.localStorage.getItem('ministry-tester::u1'), '1');
  assert.equal(S.box.hidden, false, '🧪 명단이 늦게 와도 열린 설정에 칸이 생긴다');
  assert.match(S.b.innerHTML, /id="km-set-on">켜기</, '새 명단으로 다시 그린다');
  assert.ok(S.E.calls.some(isStatus) && S.E.calls.includes('events'), '상태를 묻고 · 이벤트 목록 다시 받기는 그대로');
  S = tester({ link: 'off', ls: { 'kakaoMemoOpen:v1': 'test', 'ministry-tester::u1': '1', 'km-state::u1': 'off' } }, false);
  S.box.hidden = false;
  S.E.c.refreshMinistryTester(); await settle();
  assert.equal(S.box.hidden, true, '명단에서 빠지면 그 자리에서 숨긴다');
  assert.ok(!S.E.calls.some(isStatus), '숨은 칸은 서버를 부르지 않는다');
  S = tester({ link: 'off', ls: { 'kakaoMemoOpen:v1': 'test', 'ministry-tester::u1': '1', 'km-state::u1': 'off' } }, true);
  S.E.c.refreshMinistryTester(); await settle();
  assert.deepEqual([S.box.hidden, S.b.innerHTML, S.E.calls.some(isStatus)], [true, '', false], '명단 값이 같으면 칸을 건드리지 않는다');
  // (c) 칸이 없을 때(첫 화면) — DOM 에 쓰지 않고 칸이 보일 판정이면 상태만 묻는다 · 못 물어도 던지지 않는다 · 안 보일 판정이면 아무것도 안 한다
  let E = kmCtx({ link: 'on', ls: { 'kakaoMemoOpen:v1': 'on', 'km-state::u1': 'off' } });
  assert.equal(E.c.kmSyncSettingBox(), undefined);
  await settle();
  assert.deepEqual(J(E.calls), [['kmStatus', 'u1']], '상태만 묻는다');
  assert.equal(E.c.localStorage.getItem('km-state::u1'), 'on');
  E = kmCtx({ statusFail: true, ls: { 'kakaoMemoOpen:v1': 'on' } });
  E.c.kmSyncSettingBox(); await settle();
  assert.deepEqual(J(E.calls), [['kmStatus', 'u1']], '못 물어도 칸이 없으면 쓸 곳이 없다');
  E = kmCtx({ link: 'on', ls: { 'km-state::u1': 'off' } });
  E.c.kmSyncSettingBox(); await settle();
  assert.deepEqual(J(E.calls), [], '문 모름(닫힘) · 연결한 적 없음 — 묻지 않는다');

  // C2 — SDK 가 있어도 서버 주소를 못 풀면(redirect_uri · state 가 없음) 카카오 화면 꼴(카카오톡을 약속하지 않는다 · 작은 링크 없음)
  const P = kmPure();
  const FULL = 'https://kauth.kakao.com/oauth/authorize?response_type=code&client_id=rest-k&redirect_uri=http%3A%2F%2Flocalhost%3A8765%2Fkakao%2F&scope=talk_message&state=1.iv_-x.ct-_y';
  const HALF = ['https://kauth.kakao.com/oauth/authorize?client_id=k&state=s', FULL.replace('&state=1.iv_-x.ct-_y', '')];
  for (const url of HALF) {
    assert.equal(P.kmAuthParts(url), null, '못 푸는 주소: ' + url);
    for (const env of ['android', 'android-app', 'ios-app']) {
      const K = kmjEnv({ env, sdk: 'ok', starts: [{ ok: true, url }] });
      await K.c.kmDoStart(false); await settle();
      const tag = env + ' ' + url;
      assert.deepEqual(K.confirms[0][1], { title: '💬 카카오에서 동의하기', okText: '카카오 화면 열기', cancelText: '닫기' }, tag);
      assert.equal(K.confirms[0][0], P.kmTalkHtml({ env, native: env === 'ios-app', pc: false, noSdk: true }, url), tag);
      assert.ok(!K.confirms[0][0].includes('km-alt'), 'km-alt 없음: ' + tag);
      assert.deepEqual([K.c.location.href, K.auths.length], [url, 0], '단추가 곧 서버 주소: ' + tag);
    }
  }
  const K2 = kmjEnv({ env: 'android', sdk: 'ok', starts: [{ ok: true, url: FULL }] });
  await K2.c.kmDoStart(false); await settle();
  assert.equal(K2.confirms[0][1].okText, '카카오톡 열기', '풀리는 주소 · SDK 있음 · 폰은 그대로 카카오톡 꼴');
  assert.ok(!codeOnly(KMJ).includes('noSdk: !K &&'), '옛 판정(SDK 만 보고 주소는 안 봄)이 남았다');

  // C3 — 연결 판(모든 분 · 모든 env)에 만 14세 줄 · 「끄기는 …」 바로 뒤 · tip 앞(친구 12-24 「가」 — 앱은 나이를 묻지 않고 소속으로만 가린다)
  const AGE = '<p>만 14세 미만이면 보호자(부모님)와 함께 켜 주세요.</p>';
  for (const ctx of [{ env: 'pc', native: false, pc: true }, { env: 'android', native: false, pc: false }, { env: 'ios-app', native: true, pc: false }]) {
    const h = P.kmPanelHtml(ctx);
    const tag = ctx.env;
    assert.ok(h.includes('<p>끄기는 앱 설정에서 할 수 있어요.</p>' + AGE), '「끄기는 …」 바로 뒤: ' + tag);
    assert.equal(h.split(AGE).length, 2, '한 번만: ' + tag);
    if (ctx.pc) assert.ok(h.includes(AGE + '<p class="km-panel-tip">'), 'tip 앞: ' + tag);
    for (const w of BAN) assert.ok(!h.includes(w), '금지 낱말: ' + w + ' · ' + tag);
    assert.doesNotMatch(h, /알림(?! 소리)/, '「알림」 계열: ' + tag);
  }
});

// ── 최종 검토 고침 B(12-24 · .superpowers/sdd/final-fix-b-brief.md) ──
test('⑬ 최종 검토 고침 B — 어린 부서는 보호자 확인 전에 SDK 를 안 받음(privacy-2) · 설정 한 줄은 문이 열렸을 때만(front-3) · 보호자 판 보관 기간 · 거부 · 전체 안내(front-6) · 「준비하고 있어요」(front-7)', async () => {
  // (privacy-2) 어린 부서(needsGuardian) — 연결 판을 열 때 미리 받지 않고, kmStart 가 동의 주소를 준 뒤에만 SDK 를 기다린다(보호자 판 확인 → 다시 kmStart → 주소 → 그때)
  const KID = { user_id: 'u1', name: '가', kid: true };
  const env2 = (o) => {
    const E = kmjEnv(Object.assign({ sdk: 'ok' }, o));
    E.c.needsGuardian = (u) => !!(u && u.kid);   // app.js needsGuardian 의 대역(로그인 때 고른 소속)
    E.atStart = [];
    const start = E.c.api.kmStart;
    E.c.api.kmStart = (...a) => { E.atStart.push(E.sdkLoads.length); return start(...a); };   // kmStart 를 부를 때까지 SDK 를 받았나
    return E;
  };
  let E = env2({ yes: [false] });
  await E.c.renderKmPanel('settings'); await settle();
  assert.equal(E.sdkLoads.length, 1, '어른 — 연결 판을 열 때 미리 받는다(그대로)');
  E = env2({ yes: [true, false] });
  await E.c.renderKmPanel('settings'); await settle();
  assert.deepEqual(E.atStart, [1], '어른 — kmStart 와 함께 기다린다(그대로)');
  E = env2({ user: KID, yes: [false] });
  await E.c.renderKmPanel('settings'); await settle();
  assert.equal(E.sdkLoads.length, 0, '어린 부서 — 연결 판을 열기만 하면 카카오에 아무것도 안 간다');
  E = env2({ user: KID, starts: [ERR('guardian-renew')], yes: [true, true, false] });
  await E.c.renderKmPanel('settings'); await settle();
  assert.equal(E.confirms[1][1].title, '💬 보호자(부모님) 확인');
  assert.deepEqual(E.atStart, [0, 0], '보호자 판을 확인하고 다시 kmStart 를 부를 때까지 SDK 를 받지 않는다');
  assert.equal(E.sdkLoads.length, 1, '주소를 받은 뒤에 받는다');
  assert.equal(E.confirms.length, 3, '연결 판 → 보호자 판 → 두 번째 판');
  E = env2({ user: KID, starts: [ERR('guardian-renew')], yes: [true, false] });
  await E.c.renderKmPanel('settings'); await settle();
  assert.deepEqual([E.sdkLoads.length, E.atStart], [0, [0]], '보호자 판에서 「닫기」 — 카카오에 아무것도 안 갔다');
  for (const code of ['closed', 'pin-locked', 'guardian', 'no-key']) {
    E = env2({ user: KID, starts: [ERR(code)] });
    await E.c.kmDoStart(false); await settle();
    assert.equal(E.sdkLoads.length, 0, '주소를 못 받으면 받지 않는다: ' + code);
  }
  E = env2({ user: KID, starts: [{ ok: true, url: 'https://evil.example/oauth/authorize?x' }] });
  await E.c.kmDoStart(false); await settle();
  assert.deepEqual([E.sdkLoads.length, E.alerts], [0, ['잠시 뒤 다시 해 주세요']], '카카오 주소가 아니면 받지 않는다');
  E = env2({ user: KID });
  await E.c.kmDoStart(false); await settle();
  assert.deepEqual([E.atStart, E.sdkLoads.length, E.confirms.length], [[0], 1, 1], '새 보호자 확인을 마친 어린이 — 주소를 받은 뒤 SDK · 두 번째 판');
  assert.ok(codeOnly(KMJ).includes('needsGuardian(') && /typeof needsGuardian === 'function'/.test(KMJ), 'needsGuardian 은 typeof 로(app.js 함수)');

  // (front-3) 설정 칸 맨 아래 「새벽 5시 무렵 …」은 문이 이분께 열렸을 때(kmVisible)만 — 닫혔거나 🧪 명단 밖이면 「연결돼 있어요」가 받는 중처럼 읽히지 않게
  const LINE = '<div class="km-set-line">새벽 5시 무렵 · 나와의 채팅 · 알림 소리 없음</div>';
  const setH = (o) => kmCtx(o, ['kmSettingHtml']).c.kmSettingHtml();
  for (const s of ['on', 'off', 'broken']) {
    assert.ok(setH({ ls: { 'kakaoMemoOpen:v1': 'on', 'km-state::u1': s } }).includes(LINE), '문 열림: ' + s);
    assert.ok(setH({ ls: { 'kakaoMemoOpen:v1': 'test', 'km-state::u1': s }, tester: true }).includes(LINE), '🧪 명단 안: ' + s);
  }
  for (const [o, tag] of [[{ ls: { 'km-state::u1': 'on' } }, '문 닫힘 · 연결돼 있음'], [{ ls: { 'km-state::u1': 'broken' } }, '문 닫힘 · 끊김'],
    [{ ls: { 'kakaoMemoOpen:v1': 'test', 'km-state::u1': 'on' } }, '🧪 명단 밖 · 연결돼 있음'], [{ ls: { 'kakaoMemoOpen:v1': 'test', 'km-state::u1': 'broken' } }, '🧪 명단 밖 · 끊김'],
    [{ ls: { 'kakaoMemoOpen:v1': 'on', 'km-state::u1': 'on' }, user: { user_id: 'u1', name: '가', kid: true } }, '보호자 확인 전 어린 부서']]) {
    const h = setH(o);
    assert.ok(!h.includes('km-set-line') && !h.includes('새벽 5시'), '한 줄을 빼야 한다: ' + tag);
    assert.match(h, /id="km-set-off">끄기</, '끄기는 그대로: ' + tag);
  }

  // (front-6) 보호자 다시 받기 판 — 만 14세 미만의 동의를 받는 화면: 보관 기간 · 거부해도 되는 것 · 전체 안내(개인정보 보호법 — 목적 · 항목 · 보유 기간 · 거부 권리)
  //   날 수는 SQL 정리 셈(supabase/kakao_memo.sql kakao_memo_cleanup)에서 읽는다 — 방침 3항과 같은 셈(tests/kakao-memo-privacy.test.cjs ②)
  const SQL = read('supabase', 'kakao_memo.sql');
  const CLEAN = SQL.slice(SQL.indexOf('create or replace function public.kakao_memo_cleanup('));
  const STALE = Number((CLEAN.match(/greatest\(sent_on, [^;]*< p_today - ([0-9]+);/) || [])[1]);
  const BROKEN = Number((CLEAN.match(/broken_at < now\(\) - interval '([0-9]+) days'/) || [])[1]);
  assert.ok(STALE > 0 && BROKEN > 0, 'SQL 정리 셈을 못 읽었다 — 이 검사가 낡았다');
  const P = kmPure();
  const g = P.kmGuardianHtml();
  const KEEP = '<p>켜 두신 동안 보관해요. 끄면 바로, 연결이 끊기면 ' + BROKEN + '일 뒤, ' + STALE + '일 동안 한 번도 보내지 못하면 ' + (STALE + 1) + '일째에 저절로 지워요.</p>';
  const REFUSE = '<p>확인하지 않으셔도 앱의 다른 기능은 그대로 쓰실 수 있어요.</p>';
  const FULL = '<p class="km-alt-row"><a class="km-alt" href="privacy/">📄 전체 개인정보 안내 보기</a></p>';
  for (const s of [KEEP, REFUSE, FULL]) assert.ok(g.includes(s), '보호자 판에 없다: ' + s);
  assert.ok(g.indexOf('<p><b>카카오 회원번호') < g.indexOf(KEEP), '보관 기간은 보관 항목 다음');
  assert.ok(g.endsWith(FULL + '</div>'), '전체 안내는 판 맨 아래');
  assert.ok(g.includes('<p>보호자(부모님)께서 확인하신 때도 함께 기록해요.</p>') && g.includes('끌 수 있고') && !g.includes('언제든'), '기존 줄 · 「언제든」 없음 그대로');
  assert.ok(APP.includes('<a class="help-go privacy-full" href="privacy/">📄 전체 안내 보기'), '앱 안 「📄 전체 안내 보기」와 같은 꼴(같은 창 · privacy/ — 아이폰 앱도 웹뷰 안에서 같은 길)');
  assert.ok(!/target=/.test(g), '새 창(target)을 쓰지 않는다 — 앱 안 「📄 전체 안내 보기」와 같은 길');
  for (const w of BAN) assert.ok(!g.includes(w), '금지 낱말: ' + w);
  assert.ok(!g.includes('알림'), '이 기능을 「알림」이라 부르지 않는다');

  // (front-7) 「카카오로 연결하기」 뒤 두 번째 판(또는 오류 · 보호자 판 · 확인 번호 판)이 뜨기까지 앱의 공유 토스트(app.js showShareToast)로 「준비하고 있어요」 — 끝나면 걷는다(hideShareToast)
  const W = '카카오 연결을 준비하고 있어요…';
  const env3 = (o) => {
    const X = env2(o);
    X.toasts = [];
    X.c.showShareToast = (m, ms) => { X.toasts.push(['show', m, ms]); };
    X.c.hideShareToast = (m) => { X.toasts.push(['hide', m, X.confirms.length, X.alerts.length]); };
    return X;
  };
  E = env3({ yes: [false] });
  let pend = null;
  const start0 = E.c.api.kmStart;
  E.c.api.kmStart = (...a) => new Promise((res) => { pend = () => res(start0(...a)); });
  const run = E.c.kmDoStart(false);
  await settle();
  assert.deepEqual(J(E.toasts), [['show', W, 20000]], '서버를 기다리는 동안 토스트(저절로 사라지는 한도 20초 — 오래 걸려도 걷히게)');
  assert.equal(E.confirms.length, 0);
  pend(); await run; await settle();
  assert.deepEqual(J(E.toasts), [['show', W, 20000], ['hide', W, 0, 0]], '두 번째 판을 띄우기 전에 걷는다');
  assert.equal(E.confirms.length, 1);
  for (const [starts, tag] of [[[ERR('no-key')], '오류 글'], [[{ ok: true, url: 'https://evil.example/x' }], '카카오 주소 아님'], [[ERR('pin-locked')], '확인 번호 판']]) {
    E = env3({ starts });
    await E.c.kmDoStart(false); await settle();
    assert.deepEqual(J(E.toasts), [['show', W, 20000], ['hide', W, 0, 0]], '판 · 글을 띄우기 전에 걷는다: ' + tag);
  }
  E = env3({ user: KID, starts: [ERR('guardian-renew')], yes: [true, false] });
  await E.c.kmDoStart(false); await settle();
  assert.deepEqual(J(E.toasts), [['show', W, 20000], ['hide', W, 0, 0], ['show', W, 20000], ['hide', W, 1, 0]], '보호자 판 앞에서 걷고 · 확인 뒤 다시 띄우고 · 두 번째 판 앞에서 걷는다');
  E = env3({ user: null });
  await E.c.kmDoStart(false); await settle();
  assert.deepEqual(J(E.toasts), [], '로그인 전 — 띄우지 않는다');
  E = kmjEnv({});   // 토스트 함수가 없는 옛 판 화면 — 던지지 않는다
  await E.c.kmDoStart(false); await settle();
  assert.equal(E.confirms.length, 1);
  // app.js — showShareToast 의 둘째 인자(떠 있는 시간 · 없으면 2.8초 그대로) · hideShareToast(그 글일 때만 걷는다 — 그사이 다른 토스트가 떴으면 두기)
  assert.match(fnSrc('showShareToast'), /^function showShareToast\(msg, ms\) \{/);
  assert.ok(fnSrc('showShareToast').includes('}, ms > 0 ? ms : 2800);'), '둘째 인자가 없으면 2.8초(다른 부르는 곳 그대로)');
  const H = {}; vm.createContext(H);
  let el = { textContent: W, removed: 0, remove() { this.removed++; } };
  H.document = { getElementById: (id) => (id === 'share-toast' ? el : null) };
  vm.runInContext(fnSrc('hideShareToast'), H);
  H.hideShareToast('다른 글');
  assert.equal(el.removed, 0, '다른 토스트는 두기');
  H.hideShareToast(W);
  assert.equal(el.removed, 1, '그 글이면 걷는다');
  el = null;
  assert.doesNotThrow(() => H.hideShareToast(W), '토스트가 없어도 던지지 않는다');
  assert.ok(!codeOnly(KMJ).includes('share-toast'), 'js/kakao-memo.js 는 DOM 에 쓰지 않는다 — 토스트는 app.js 함수로');
});

test('⑭ 최종 검토 고침 B 검토 반영(front-4) — 다시 보일 때 상태 묻기는 상태를 쓰는 자리(첫 화면 띠 · 묵상 창 단추 · 열린 설정)가 있을 때만', async () => {
  // 아이폰 앱: 설정 → 켜기 → 사파리 동의 → 「앱으로 돌아가기」 — 앱은 설정 화면 그대로라 다시 보일 때 새로 받아야 「켜져 있어요」가 된다.
  // 첫 화면(띠 · 단추 자리가 숨어 있음 — KM_ENTRY_* = false)에서는 화면에 쓰이지 않으니 묻지 않는다.
  const m = /\ndocument\.addEventListener\("visibilitychange", \(\) => \{ if \(!document\.hidden && loadUser\(\) && \(KM_ENTRY_HOME \|\| KM_ENTRY_MED \|\| document\.getElementById\("km-setting"\)\) && kmSlotShown\(\)\) refreshKmState\(\); \}\);/.exec(APP);
  assert.ok(m, 'visibilitychange 상태 묻기 줄을 app.js 에서 못 찾았다');
  const fire = async (o, setup) => {
    const E = kmCtx(Object.assign({ ls: { 'kakaoMemoOpen:v1': 'on', 'km-state::u1': 'off' }, link: 'on' }, o));
    let h = null;
    E.c.document.hidden = !!o.hidden;
    E.c.document.addEventListener = (ev, fn) => { if (ev === 'visibilitychange') h = fn; };
    E.c.kmSettingHtml = () => 'S:' + E.c.kmState();
    if (setup) setup(E);
    vm.runInContext(m[0], E.c);
    assert.equal(typeof h, 'function', 'visibilitychange 받이를 걸지 않았다');
    h();
    await settle();
    return E;
  };
  const asked = (E) => E.calls.some((x) => Array.isArray(x) && x[0] === 'kmStatus');
  const openSettings = (E) => { Object.assign(E.els, { 'km-setting': { hidden: false }, 'km-set-body': { innerHTML: 'S:off' } }); };

  // 설정이 열려 있으면(사파리 동의 뒤 「앱으로 돌아가기」) 묻고 그 자리에서 다시 그린다
  let E = await fire({}, openSettings);
  assert.ok(asked(E), '설정이 열려 있으면 다시 보일 때 kmStatus 를 부른다');
  assert.equal(E.c.localStorage.getItem('km-state::u1'), 'on');
  assert.equal(E.els['km-set-body'].innerHTML, 'S:on', '「꺼져 있어요 [켜기]」가 남지 않게 그 자리에서 「켜져 있어요」로');

  // 첫 화면(설정 칸 없음 · KM_ENTRY_* = false)이면 묻지 않는다
  E = await fire({ home: true });
  assert.ok(!asked(E), '첫 화면이면 다시 보일 때 kmStatus 를 부르지 않는다(띠 · 단추 자리가 숨어 있다)');
  assert.equal(E.c.localStorage.getItem('km-state::u1'), 'off');

  // 띠 · 단추 자리를 되살리면(KM_ENTRY_* = true) 첫 화면에서도 묻는다
  E = await fire({ home: true, entry: true });
  assert.ok(asked(E), 'KM_ENTRY_* = true 면 첫 화면에서도 묻는다');

  // 그 밖의 조건은 그대로 — 가려질 때 · 로그인 전 · 칸이 안 보이면(문 닫힘 · 연결한 적 없음) 묻지 않는다
  E = await fire({ hidden: true }, openSettings);
  assert.ok(!asked(E), '가려질 때는 묻지 않는다');
  E = await fire({ user: null }, openSettings);
  assert.ok(!asked(E), '로그인 전에는 묻지 않는다');
  E = await fire({ ls: { 'kakaoMemoOpen:v1': '' } }, openSettings);
  assert.ok(!asked(E), '칸이 안 보이면(문 닫힘 · 상태 모름) 설정이 열려 있어도 묻지 않는다');
});
{
  // T26 설명서(앱 안 📖 MANUAL) 「매일 묵상」 장 — 문이 보일 때만(kmVisible) 「💬 카톡으로 묵상 받기」 한 줄 · 「알림」이라 부르지 않는다
  const { test: kmT26 } = require("node:test");
  const kmA26 = require("node:assert/strict");
  const kmFs26 = require("node:fs");
  const kmPath26 = require("node:path");
  const kmVm26 = require("node:vm");
  kmT26("T26 설명서 「매일 묵상」 — 문이 보일 때만 카톡 한 줄(km-manual)", () => {
    const src = kmFs26.readFileSync(kmPath26.join(__dirname, "..", "app.js"), "utf8");
    const head = 'icon: "🌿", title: "매일 묵상",';
    const a = src.indexOf(head);
    kmA26.ok(a > 0, "설명서 「매일 묵상」 장을 못 찾았다");
    const tail = 'tip: "짧아서 아침에 한 번 읽기 좋습니다.",';
    const b = src.indexOf(tail, a);
    kmA26.ok(b > a, "「매일 묵상」 장의 tip 을 못 찾았다");
    const body = "({" + src.slice(a, b + tail.length) + "})";
    const stepsWhen = (on) => kmVm26.runInNewContext(body, { kmVisible: () => on }).steps;
    const off = stepsWhen(false);
    const on = stepsWhen(true);
    kmA26.equal(off.length, 4, "문이 안 보일 때는 원래 네 줄");
    kmA26.equal(on.length, 5, "문이 보일 때만 한 줄 더");
    const line = on[4];
    for (const w of ["카톡으로 묵상 받기", "묵상이 준비된 날", "나와의 채팅", "알림 소리는 나지 않아요", "설정"]) kmA26.ok(line.includes(w), "설명서 카톡 줄에 「" + w + "」가 없다");
    for (const w of ["카톡 알림", "카카오톡 알림", "알려 드려요", "알려드려요", "내일 새벽 5시부터"]) kmA26.ok(!line.includes(w), "설명서 카톡 줄에 금지 낱말 「" + w + "」");
    kmA26.ok(!line.includes("카톡으로 매일 받기"), "설명서 카톡 줄이 숨긴 묵상 창 단추를 켜는 곳으로 말한다(12-24 — 켜는 곳은 ⚙️ 설정 하나)");
    kmA26.ok(src.slice(a - 400, b).includes("km-manual"), "라이브 표식 km-manual 이 없다");
  });
}
