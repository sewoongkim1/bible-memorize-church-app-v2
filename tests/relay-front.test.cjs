// ✍️ 릴레이 성경쓰기 — 화면 쪽 시험(2026-12-02 · 설계 docs/superpowers/specs/2026-12-02-relay-bible-writing-design.md)
//
//   node --test tests/relay-front.test.cjs
//
// ⚠️ 꾸러미를 쓰지 않는다(node:test·node:assert·node:fs·node:path·node:vm 뿐) — tools/preflight.py 가 배포 앞 그물에 건다.
//
// 무엇을 지키나
//   ① app.js 배선 — 지연 파일 · 문 갱신 · 첫 화면 단추 · 「함께」 묶음 · 줄 아이콘 · 누름(열람 기록 · 확인 번호 문 없음) · typeof
//   ② 문 — "on" 모두 · "test" 🧪 만 · 그 밖(빈 값 · 없음 · "true" · 모르는 값 · 막힌 저장소)은 닫힘 · 못 받으면 캐시 그대로
//   ③ 초대 링크 — ?relay= 를 routeAfterLoad 맨 앞(readPushMark 바로 뒤)에서 다듬어 담고 그 칸만 지운다 · 다듬기 = 서버 relayCodeNorm
//   ④ 초대 열기 — 로그인 · 문 · 첫 화면일 때만 · 한 번만 · 못 불러오면 한 줄
//   ⑤ 카톡 안 브라우저 넘김이 ?relay= 를 지킨다
//   ⑥ js/api.js 메서드 열 — 액션 이름 · body 칸(계획서 이름 표 그대로)
//   ⑦ (Task 9) js/relay.js 순수 함수 — 따라 치기 표시 · 서버 relayNorm/relayMatch 와 같은 결과 · 오류 말 · 상한 숫자
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const read = (...f) => fs.readFileSync(path.join(__dirname, '..', ...f), 'utf8').replace(/\r\n/g, '\n');
const APP = read('app.js');
const API = read('js', 'api.js');
const J = (x) => JSON.parse(JSON.stringify(x));   // 다른 realm(vm) 의 객체를 견줄 때
// 주석을 뗀 코드 — 줄 맨 앞 「//」 · 빈칸 뒤 「//」 만(「https://」 는 앞이 빈칸이 아니라 남는다 · tests/lazy-load.test.cjs 와 같은 꼴)
const codeOnly = (t) => t.split('\n').map((l) => l.replace(/(^|\s)\/\/.*$/, '')).join('\n');
const wordRe = (n) => new RegExp('(?<![A-Za-z0-9_$."\'])' + n + '(?![A-Za-z0-9_$:"\'])');
// app.js 에서 함수 하나를 떼어 온다 — 줄 맨 앞 「function 이름(」부터 줄 맨 앞 「}」까지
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
// 서버 relay.ts 의 순수 구간(Task 1) — export 를 떼고 vm 에서(tests/relay.test.cjs 와 같은 꼴)
let _srv = null;
function srv() {
  if (_srv) return _srv;
  const SRC = read('supabase', 'functions', 'api', 'relay.ts');
  const s = SRC.indexOf('// ── 릴레이 성경쓰기 — 순수 함수 (여기부터) ──'), e = SRC.indexOf('// ── 릴레이 성경쓰기 — 순수 함수 (여기까지) ──');
  assert.ok(s >= 0 && e > s, 'relay.ts 순수 구간 표식을 못 찾았다(Task 1 이 먼저다)');
  _srv = vm.runInContext(SRC.slice(s, e).replace(/^export /gm, '') +
    '\n;({ relayNorm, relayMatch, relayCodeNorm, relayCodeShow, RELAY_LIMITS, RELAY_CODE_LEN })', vm.createContext({}));
  return _srv;
}
const memStore = (init) => {
  const m = new Map(Object.entries(init || {}));
  return { map: m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};

test('① 앱 배선 — 지연 파일 · 문 갱신 · 첫 화면 단추 · 「함께」 · 줄 아이콘 · 누름(열람 기록 · 확인 번호 문 없음) · typeof', () => {
  assert.match(APP, /\n  relay: \{ src: "js\/relay\.js", fn: "renderRelayHome" \},/, 'LAZY_JS 에 relay 가 없다');
  assert.match(APP, /\nconst RELAY_KEY = "relayOpen:v1";\n/);
  const RA = fnSrc('routeAfterLoad');
  assert.match(RA, /refreshMinistryView\(\);[^\n]*\n\s*refreshRelayOpen\(\);/, 'refreshRelayOpen 이 refreshMinistryView 옆에 없다');
  const RS = fnSrc('renderSummary');
  assert.match(RS, /id="open-pilsa">[^\n]*\n\s*\$\{relayVisible\(\) \? '<button class="summary-help" id="open-relay">✍️ 릴레이 성경쓰기<\/button>' : ""\}/, '첫 화면 단추가 필사 옆에 없다');
  assert.match(RS, /maybeAutumnPopup\(\);[^\n]*\n\s*relayInviteMaybeOpen\(\);[^\n]*\n\}$/, '첫 화면을 그린 끝에서 초대를 보지 않는다');
  assert.match(APP, /\{ title: "함께", ids: \["open-board", "open-cards", "open-prayer", "open-pilsa", "open-relay"(?:, "open-people")?\] \}/, '「함께」 끝에 open-relay 가 없다(맨 앞은 💌 말씀카드 — 2026-12-22 친구 「함께 첫메뉴로」)');
  assert.match(APP, /\n  "open-relay": "keyboard",/, 'HA_ROW_ICON 에 없다');
  assert.match(APP, /\n  keyboard: "M/, 'HA_ICON 에 keyboard 가 없다');
  const b0 = APP.indexOf('const b = document.getElementById("open-relay");'), b1 = APP.indexOf('lazyJsSoon("relay");', b0);
  assert.ok(b0 > 0 && b1 > b0, '누름 배선(또는 미리 받기)이 없다');
  const click = APP.slice(b0, b1);
  assert.ok(click.includes('logFeature("relay", 1);'), '열기 기록(feature_log relay · item 1)');
  assert.ok(click.includes('withLazyJs("relay", () => {') && click.includes('if (typeof renderRelayHome === "function") renderRelayHome();') && click.includes('appAlert('), '지연 · typeof · 못 불러오면 한 줄');
  assert.ok(!click.includes('lifeEnter'), '확인 번호 문은 걸지 않는다(연락처를 받지 않는 「함께」 기능)');
  const m = /function refreshRelayOpen\(\) \{[\s\S]*?\n\}/.exec(APP);
  assert.ok(m && /d\.value === "on" \|\| d\.value === "test"/.test(m[0]) && /relayInviteMaybeOpen\(\);/.test(m[0]) && /renderSummary\(\);/.test(m[0]), 'refreshRelayOpen — on/test 만 담고, 값이 바뀌었고 첫 화면이면 다시 그린다 · 아니면 초대를 한 번 더 본다');
  assert.ok(!/js\/relay\.js/.test(read('index.html')), 'index.html 이 지연 파일을 처음부터 받는다 — 지연이어야 한다(docs/notes/lazy-load.md)');
  // js/relay.js 의 화면 함수는 app.js 가 typeof 로만 부른다(첫 화면에서는 아직 없다)
  const code = codeOnly(APP).split('\n');
  for (const nm of ['renderRelayHome', 'openRelayJoin', 'renderRelayCreate', 'openRelayInvite', 'renderRelayGroup', 'renderRelayManage', 'renderRelayWrite', 'renderRelayDone'])
    for (const l of code) if (wordRe(nm).test(l) && !l.includes('fn: "' + nm + '"'))
      assert.ok(l.includes('typeof ' + nm + ' === "function"'), nm + ' — typeof 로 지키지 않았다: ' + l.trim());
});

// 문 — relayCached · refreshRelayOpen · relayVisible 을 떼어 가짜 저장소 · 가짜 api 로
function gateCtx(stored, tester, home) {
  const ls = memStore(stored === undefined ? {} : { 'relayOpen:v1': stored });
  const ctx = { localStorage: ls, ministryTesterCached: () => tester, calls: 0, renders: 0,
    document: { querySelector: (s) => (home && s === '.todo-go' ? {} : null) } };   // 첫 화면이 떠 있나(refreshRelayOpen 이 본다)
  ctx.relayInviteMaybeOpen = () => { ctx.calls++; };
  ctx.renderSummary = () => { ctx.renders++; };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(constLine('RELAY_KEY') + '\n' + fnSrc('relayCached') + '\n' + fnSrc('refreshRelayOpen') + '\n' + fnSrc('relayVisible'), ctx);
  return { ctx, ls };
}

test('② 문 — "on" 모두 · "test"(2026-12-28 부터 시험 참여자도 닫힘) · 그 밖(빈 값 · 없음 · 문자열 "true" · 모르는 값 · 막힌 저장소)은 닫힘', () => {
  const vis = (stored, tester) => gateCtx(stored, tester).ctx.relayVisible();
  assert.equal(vis('on', false), true);
  assert.equal(vis('test', true), false, '시험 참여자에게도 안 보인다');
  assert.equal(vis('test', false), false, '시험 참여자가 아니면 닫힘');
  for (const v of [undefined, '', 'true', 'ON', 'open', '1']) assert.equal(vis(v, true), false, String(v) + ' — 닫힘이어야');
  const { ctx } = gateCtx('on', true);
  ctx.localStorage.getItem = () => { throw new Error('blocked'); };
  assert.equal(ctx.relayVisible(), false, '저장소가 막혔으면(모름) 닫힘');
});

test('② refreshRelayOpen — "on"/"test" 만 담는다 · 못 받으면 캐시 그대로 · 값이 바뀌었고 첫 화면이면 그 자리에서 다시 그린다 · 아니면 초대 열기를 한 번 더 본다', async () => {
  const run = async (stored, reply, home) => {
    const { ctx, ls } = gateCtx(stored, false, home);
    ctx.api = { getConfig: (k) => { assert.equal(k, 'relayOpen'); return reply(); } };
    ctx.refreshRelayOpen();
    await new Promise((r) => setImmediate(r));
    return [ls.map.has('relayOpen:v1') ? ls.map.get('relayOpen:v1') : null, ctx.calls, ctx.renders];
  };
  assert.deepEqual(await run(undefined, () => Promise.resolve({ value: 'test' })), ['test', 1, 0]);
  assert.deepEqual(await run('test', () => Promise.resolve({ value: 'on' })), ['on', 1, 0]);
  assert.deepEqual(await run('on', () => Promise.resolve({ value: 'true' })), ['', 1, 0], '문자열 "true" 는 닫힘');
  assert.deepEqual(await run('on', () => Promise.resolve({ value: null })), ['', 1, 0], '값이 없으면 닫힘');
  assert.deepEqual(await run('on', () => Promise.reject(new Error('net'))), ['on', 0, 0], '못 받으면 캐시를 그대로 둔다');
  // 여는 날 첫 실행 — 캐시가 없던 기기가 첫 화면을 그린 뒤 "on" 을 받았다 → 그 자리에서 다시 그린다(renderSummary 끝이 초대도 본다 · refreshNaviOpen 과 같은 꼴)
  assert.deepEqual(await run(undefined, () => Promise.resolve({ value: 'on' }), true), ['on', 0, 1], '값이 바뀌었고 첫 화면이면 다시 그린다');
  assert.deepEqual(await run('on', () => Promise.resolve({ value: 'on' }), true), ['on', 1, 0], '값이 그대로면 다시 그리지 않고 초대만 본다');
  assert.deepEqual(await run('on', () => Promise.resolve({ value: '' }), true), ['', 0, 1], '닫힐 때도 첫 화면이면 다시 그린다(단추를 걷는다)');
});

// 초대 링크 — relayCodeNormClient · relayTakeInvite 를 떼어 가짜 주소 · 가짜 sessionStorage 로
function inviteCtx(href) {
  const ss = memStore(), replaced = [];
  const ctx = { URL, location: { href }, history: { replaceState: (a, b, u) => replaced.push(u) }, sessionStorage: ss };
  vm.createContext(ctx);
  vm.runInContext(constLine('RELAY_INVITE_KEY') + '\n' + fnSrc('relayCodeNormClient') + '\n' + fnSrc('relayTakeInvite'), ctx);
  return { ctx, ss, replaced };
}

test('③ relayTakeInvite — routeAfterLoad 맨 앞(readPushMark 바로 뒤) · ?relay= 를 다듬어 담고 그 칸만 지운다', () => {
  const RA = fnSrc('routeAfterLoad');
  assert.match(RA, /\n  readPushMark\(\);\n  relayTakeInvite\(\);/, 'relayTakeInvite 가 readPushMark 바로 뒤가 아니다');
  const at = RA.indexOf('relayTakeInvite();');
  for (const w of ['readHomePreviewParam()', 'getNaviPreview()', 'getPassagesPreview()', 'getPsalmPreview()', 'getSongPreview()', 'getDeepLinkVerseNo()', 'getWidgetTarget()', 'getPreviewKind()', 'maybeShowIntro('])
    if (RA.includes(w)) assert.ok(RA.indexOf(w) > at, w + ' 가 주소를 먼저 지운다');
  let r = inviteCtx('https://gocheok.onlybible.kr/?relay=k7mp-3qxa&x=1#top');
  r.ctx.relayTakeInvite();
  assert.equal(r.ss.map.get('relay-invite'), 'K7MP3QXA');
  assert.deepEqual(r.replaced, ['/?x=1#top'], '다른 칸 · # 는 그대로');
  r = inviteCtx('https://gocheok.onlybible.kr/?relay=BAD');
  r.ctx.relayTakeInvite();
  assert.equal(r.ss.map.has('relay-invite'), false, '꼴이 틀린 코드는 담지 않는다');
  assert.deepEqual(r.replaced, ['/'], '틀린 코드도 주소에서는 지운다');
  r = inviteCtx('https://gocheok.onlybible.kr/?v=38');
  r.ctx.relayTakeInvite();
  assert.deepEqual([r.ss.map.size, r.replaced.length], [0, 0], '?relay= 가 없으면 아무것도 안 한다');
});

test('③ relayCodeNormClient — 서버 relayCodeNorm 과 같다(대시 · 빈칸 · 소문자 · 0·O·1·I 는 글자표에 없다 · 8자가 아니면 빈 값)', () => {
  const norm = vm.runInNewContext(fnSrc('relayCodeNormClient') + '\n;relayCodeNormClient');
  const S = srv();
  const cases = [['k7mp-3qxa', 'K7MP3QXA'], ['K7MP 3QXA', 'K7MP3QXA'], [' k7mp3qxa ', 'K7MP3QXA'], ['K7MP-3QXA-0', 'K7MP3QXA'],
    ['K7MP-3QX', ''], ['K7MO-3QXA', ''], ['K7M0-3QXA', ''], ['K7M1-3QXA', ''], ['K7MI-3QXA', ''], ['', ''],
    ['https://gocheok.onlybible.kr/?relay=K7MP3QXA', '']];
  for (const [raw, want] of cases) {
    assert.equal(norm(raw), want, '앱 ' + raw);
    assert.equal(S.relayCodeNorm(raw), want, '서버 ' + raw);
  }
});

// 초대 열기 — relayInviteMaybeOpen 을 떼어 가짜 로그인 · 문 · 첫 화면 · 지연 받기로
function maybeCtx({ code, user, visible, home, loaded, leave }) {
  const ss = memStore(code ? { 'relay-invite': code } : {});
  const seen = { opened: [], alerts: [], lazy: [] }, on = { home };
  const ctx = {
    sessionStorage: ss,
    loadUser: () => (user ? { user_id: 'u1' } : null),
    relayVisible: () => visible,
    document: { querySelector: (s) => (on.home && s === '.todo-go' ? {} : null) },
    withLazyJs: (name, fn) => { seen.lazy.push(name); if (leave) on.home = false; fn(); },   // leave = 화면 파일을 받는 동안 다른 화면으로 갔다
    appAlert: (m) => seen.alerts.push(m),
  };
  if (loaded) ctx.openRelayJoin = (c) => seen.opened.push(c);
  vm.createContext(ctx);
  vm.runInContext(constLine('RELAY_INVITE_KEY') + '\n' + fnSrc('relayInviteMaybeOpen'), ctx);
  return { ctx, ss, seen };
}

test('④ relayInviteMaybeOpen — 로그인 · 문 · 첫 화면일 때만 연다 · 한 번만 · 그 밖에는 코드를 둔 채 · 받는 동안 화면이 바뀌면 덮지 않는다 · 못 불러오면 한 줄', () => {
  const ok = { code: 'K7MP3QXA', user: true, visible: true, home: true, loaded: true };
  let r = maybeCtx(ok);
  r.ctx.relayInviteMaybeOpen();
  assert.deepEqual(r.seen.opened, ['K7MP3QXA']);
  assert.deepEqual(r.seen.lazy, ['relay']);
  assert.equal(r.ss.map.has('relay-invite'), false, '연 코드는 지운다');
  r.ctx.relayInviteMaybeOpen();
  assert.equal(r.seen.opened.length, 1, '두 번 열지 않는다(첫 화면 끝 · 문 값 받은 뒤가 겹쳐도)');
  for (const [k, why] of [['user', '로그인 전'], ['visible', '문이 닫혔거나 모름'], ['home', '첫 화면이 아님']]) {
    r = maybeCtx({ ...ok, [k]: false });
    r.ctx.relayInviteMaybeOpen();
    assert.deepEqual([r.seen.opened.length, r.ss.map.get('relay-invite')], [0, 'K7MP3QXA'], why + ' — 열지 않고 코드를 둔다');
  }
  r = maybeCtx({ ...ok, code: '' });
  r.ctx.relayInviteMaybeOpen();
  assert.deepEqual([r.seen.opened.length, r.seen.lazy.length], [0, 0], '담긴 코드가 없으면 아무것도 안 한다');
  r = maybeCtx({ ...ok, loaded: false });
  r.ctx.relayInviteMaybeOpen();
  assert.equal(r.seen.alerts.length, 1, '화면 파일을 못 받았으면 한 줄');
  assert.match(r.seen.alerts[0], /초대 링크를 한 번 더 눌러 주세요/);
  r = maybeCtx({ ...ok, leave: true });
  r.ctx.relayInviteMaybeOpen();
  assert.deepEqual([r.seen.opened.length, r.seen.alerts.length, r.ss.map.get('relay-invite')], [0, 0, 'K7MP3QXA'], '받는 동안 다른 화면으로 갔다 — 덮지 않고 코드를 되돌려 둔다(다음 첫 화면에서 다시 본다)');
});

test('⑤ 카톡 안 브라우저 넘김(promptOpenExternal) — 넘기는 주소에 ?relay= 가 그대로 남는다(안드로이드 앱 intent · 아이폰 openExternal)', () => {
  const run = (ua) => {
    const el = () => ({ className: '', innerHTML: '', querySelector: () => ({ addEventListener() {} }) });
    const ctx = { URL, navigator: { userAgent: ua }, location: { href: 'https://gocheok.onlybible.kr/?relay=K7MP3QXA' },
      history: { replaceState() {} }, setTimeout() {}, sessionStorage: memStore(),
      document: { visibilityState: 'visible', addEventListener() {}, removeEventListener() {}, createElement: el, body: { prepend() {} } } };
    vm.createContext(ctx);
    vm.runInContext(constLine('PLAY_APP_ID') + '\n' + fnSrc('kakaoCloseWhenHidden') + '\n' + fnSrc('promptOpenExternal') + '\n;promptOpenExternal();', ctx);
    return ctx.location.href;
  };
  assert.ok(run('Mozilla/5.0 (Linux; Android 14; SM-S918N) KAKAOTALK 10.8.0')
    .startsWith('intent://gocheok.onlybible.kr/?relay=K7MP3QXA#Intent;scheme=https;package=kr.onlybible.gocheok;'), '안드로이드 — 플레이 앱 intent 에 ?relay= 가 없다');
  assert.equal(run('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) KAKAOTALK 10.8.0'),
    'kakaotalk://web/openExternal?url=' + encodeURIComponent('https://gocheok.onlybible.kr/?relay=K7MP3QXA'), '아이폰 — openExternal 주소에 ?relay= 가 없다');
  // 이 넘김은 loadVerses(→ routeAfterLoad → relayTakeInvite 가 주소에서 지운다)보다 먼저 돈다
  assert.match(APP, /\nif \(!routeKakaoCard\(\)\) promptOpenExternal\(\);[^\n]*\nloadVerses\(\);/);
});

test('⑥ js/api.js — 릴레이 메서드 열(액션 이름 · body 칸 = 계획서 이름 표)', () => {
  const s = API.indexOf('const api = {'), e = API.indexOf('\n};', s);
  assert.ok(s >= 0 && e > s, 'api 객체를 못 찾았다 — 이 검사가 낡았다');
  const api = vm.runInNewContext('(' + API.slice(s + 'const api = '.length, e + 2) + ')', { supaCall: (a, p) => [a, p] });
  const C = (x) => J(x);   // undefined 칸은 JSON 에서 빠진다(fetch 본문과 같다)
  assert.deepEqual(C(api.relayHome('u1')), ['relayHome', { user_id: 'u1' }]);
  assert.deepEqual(C(api.relayBooks('u1')), ['relayBooks', { user_id: 'u1' }], '사람을 싣는다 — 문이 "test" 일 때 서버가 시험 참여자를 가른다(없으면 closed)');
  assert.deepEqual(C(api.relayCreate('u1', '사랑방', 'phil')), ['relayCreate', { user_id: 'u1', name: '사랑방', book: 'phil' }]);
  assert.deepEqual(C(api.relayPeek('u1', 'K7MP3QXA')), ['relayPeek', { user_id: 'u1', code: 'K7MP3QXA' }]);
  assert.deepEqual(C(api.relayPeek(undefined, 'K7MP3QXA')), ['relayPeek', { code: 'K7MP3QXA' }], '로그인 전 — user_id 칸 없이');
  assert.deepEqual(C(api.relayJoin('u1', 'K7MP3QXA')), ['relayJoin', { user_id: 'u1', code: 'K7MP3QXA' }]);
  assert.deepEqual(C(api.relayLeave('u1', 'g1')), ['relayLeave', { user_id: 'u1', group: 'g1' }]);
  assert.deepEqual(C(api.relayClaim('u1', 'g1')), ['relayClaim', { user_id: 'u1', group: 'g1' }]);
  assert.deepEqual(C(api.relayWrite('u1', 'g1', 'r1', 7, '모든 성경은')), ['relayWrite', { user_id: 'u1', group: 'g1', runId: 'r1', idx: 7, typed: '모든 성경은' }]);
  assert.deepEqual(C(api.relayNext('u1', 'g1', 'jas')), ['relayNext', { user_id: 'u1', group: 'g1', book: 'jas' }]);
  assert.deepEqual(C(api.relayManage('u1', 'g1', 'rename', { name: '새 이름' })), ['relayManage', { user_id: 'u1', group: 'g1', op: 'rename', name: '새 이름' }]);
  assert.deepEqual(C(api.relayManage('u1', 'g1', 'kick', { mid: 12 })), ['relayManage', { user_id: 'u1', group: 'g1', op: 'kick', mid: 12 }]);
  assert.deepEqual(C(api.relayManage('u1', 'g1', 'recode')), ['relayManage', { user_id: 'u1', group: 'g1', op: 'recode' }]);
  assert.deepEqual(C(api.relayManage('u1', 'g1', 'close', { user_id: 'evil', group: 'g9', mid: 3 })), ['relayManage', { user_id: 'u1', group: 'g1', op: 'close', mid: 3 }], 'extra 는 name · mid 만 싣는다');
});

// ── Task 9 · js/relay.js 순수 함수 ──────────────────────────────────────────
let _rl = null;
function rl() {   // js/relay.js 의 표식 사이를 한 번만 떼어 vm 에(화면 코드는 그 아래라 들어오지 않는다)
  if (_rl) return _rl;
  const src = read('js', 'relay.js');
  const a = src.indexOf('// ── 릴레이 성경쓰기 순수 함수 (여기부터) ──'), b = src.indexOf('// ── 릴레이 성경쓰기 순수 함수 (여기까지) ──');
  assert.ok(a >= 0 && b > a, 'js/relay.js 순수 구간 표식을 못 찾았다');
  const ctx = {}; vm.createContext(ctx); vm.runInContext(src.slice(a, b), ctx);
  _rl = ctx;
  return ctx;
}
const [O, B, T, S, P] = ['ok', 'bad', 'todo', 'skip', 'pending'];
const BODY = '모든 성경은, 하나님의.';   // 글자 13 · 셀 글자 9(모든성경은하나님의) · 안 보는 자리 2 · 6 · 7 · 12
const M = (typed, composing, body) => J(rl().rlMarks(typed, body == null ? BODY : body, !!composing));
const ERR_CODES = ['closed', 'no-user', 'guardian', 'bad-name', 'bad-code', 'book', 'limit-own', 'limit-join', 'full', 'no-code', 'closed-group', 'kicked',
  'not-member', 'not-owner', 'self', 'taken', 'finished', 'active', 'mismatch', 'no-run', 'no-cell', 'bad-op', 'no-member', 'code-taken', 'db'];   // 계획서 이름 표 「공통 오류 코드」

test('⑦ rlEsc — 서버 글자는 막아서 그린다', () => {
  const c = rl();
  assert.equal(c.rlEsc('<b>"&\''), '&lt;b&gt;&quot;&amp;&#39;');
  assert.equal(c.rlEsc(null), '');
  assert.equal(c.rlEsc(0), '0');
});

test('⑧ rlNorm — NFC · 소문자 · 한글 음절 · 영문 · 숫자만(띄어쓰기 · 문장부호 · 자모 · 이모지 · 전각은 버림)', () => {
  const c = rl();
  assert.equal(c.rlNorm('모든 성경은 하나님의 감동으로 된 것으로,'), '모든성경은하나님의감동으로된것으로');
  assert.equal(c.rlNorm('모든 성경은'.normalize('NFD')), '모든성경은', 'NFD 로 와도 같다');
  assert.equal(c.rlNorm('Jesus Christ 2026'), 'jesuschrist2026');
  assert.equal(c.rlNorm('ㅁ모ㄷ ㄱㄴ'), '모', '자모는 버린다');
  assert.equal(c.rlNorm('ＡＢＣ１２３ 가'), '가', 'NFC 이지 NFKC 가 아니다 — 전각은 버린다');
  assert.equal(c.rlNorm('말씀😀읽기'), '말씀읽기');
  assert.equal(c.rlNorm(null), '');
  assert.equal(c.rlNorm(undefined), '');
});

test('⑨ rlNorm 은 서버 relayNorm 과 같은 결과(표본 열)', () => {
  const c = rl(), S_ = srv();
  const SAMPLES = ['모든 성경은 하나님의 감동으로 된 것으로,', '모든 성경은 하나님의 감동으로 된 것으로'.normalize('NFD'),
    '「여호와는 나의 목자시니」 내게 부족함이 없으리로다!', 'Jesus Christ 2026', '  \t띄어\n쓰기  ', 'ㅁ모ㄷ ㄱㄴ',
    '(1) 첫째, 둘째; 셋째: 넷째? …', 'ＡＢＣ１２３ 가', '말씀😀읽기', ''];
  assert.equal(SAMPLES.length, 10);
  for (const s of SAMPLES) assert.equal(c.rlNorm(s), S_.relayNorm(s), JSON.stringify(s));
});

test('⑩ rlMarks — 본문 글자마다 하나 · 띄어쓰기 · 문장부호는 skip · 다 맞으면 done(띄어쓰기 · 문장부호 · NFD 상관없이)', () => {
  const EMPTY = [T, T, S, T, T, T, S, S, T, T, T, T, S], ALL = [O, O, S, O, O, O, S, S, O, O, O, O, S];
  assert.deepEqual(M(''), { marks: EMPTY, done: false });
  assert.deepEqual(M(BODY), { marks: ALL, done: true });
  assert.deepEqual(M('모든성경은하나님의'), { marks: ALL, done: true }, '띄어쓰기 · 문장부호 없이');
  assert.deepEqual(M('  모 든 성경은 !! 하나님 의 '), { marks: ALL, done: true }, '띄어쓰기를 다르게');
  assert.deepEqual(M(BODY.normalize('NFD')), { marks: ALL, done: true }, 'NFD 로 들어와도');
  assert.deepEqual(M('모든 성경'), { marks: [O, O, S, O, O, T, S, S, T, T, T, T, S], done: false }, '아직 못 친 자리는 todo');
  assert.deepEqual(M('jesus2말씀', false, 'Jesus 2 말씀'), { marks: [O, O, O, O, O, S, O, S, O, O], done: true }, '영문은 대소문자 상관없이 · 숫자');
  assert.equal(M('', false, '').done, false, '셀 글자가 없는 본문은 done 이 아니다');
  assert.equal(M(BODY).marks.length, Array.from(BODY).length, '표시 수 = 본문 글자 수');
});

test('⑪ rlMarks — 조합 중이면 친 글의 마지막 셀 글자는 같든 다르든 pending(빨강 금지) · done 은 거짓', () => {
  // 두벌식 「모든 성경」: ㅁ → 모 → 몯 → 모드 → 모든 … — 어느 순간에도 bad 가 없다
  for (const s of ['ㅁ', '모', '몯', '모드', '모든', '모든 ㅅ', '모든 서', '모든 성', '모든 성ㄱ', '모든 성겨', '모든 성경'])
    assert.ok(!M(s, true).marks.includes(B), s + ' — 조합 중인데 빨강');
  assert.deepEqual(M('ㅁ', true), { marks: [T, T, S, T, T, T, S, S, T, T, T, T, S], done: false }, '자모만 — 셀 글자가 없어 pending 도 없다');
  assert.deepEqual(M('모ㄷ', true), { marks: [P, T, S, T, T, T, S, S, T, T, T, T, S], done: false }, '「모ㄷ」 — 자모는 버리고 마지막 셀 글자 「모」가 pending');
  assert.deepEqual(M('몯', true).marks.slice(0, 2), [P, T], '「몯」 — 본문 「모」와 달라도 조합 중이면 pending');
  assert.deepEqual(M('몯', false).marks.slice(0, 2), [B, T], '조합이 끝났으면 bad');
  assert.deepEqual(M('모드', true).marks.slice(0, 2), [O, P]);
  // 천지인 자판은 「모ㅅ」처럼 앞 음절까지 조합 칸에 둔다 — 「못」이 될 「모」를 빨갛게 칠하지 않는다
  assert.deepEqual(M('모ㅅ', true, '못 박혀').marks, [P, S, T, T]);
  assert.deepEqual(M('모ㅅ', false, '못 박혀').marks, [B, S, T, T]);
  // 끝까지 맞게 쳤는데 마지막 글자가 아직 조합 중 — done 은 거짓 · composing=false 로 다시 보면 참(화면의 「띄어쓰기 한 번」 안내에 쓴다)
  assert.deepEqual(M('모든 성경은, 하나님의', true), { marks: [O, O, S, O, O, O, S, S, O, O, O, P, S], done: false });
  assert.equal(M('모든 성경은, 하나님의', false).done, true);
});

test('⑫ rlMarks — 틀린 글자 한 곳은 그 자리만 bad · 넘치면(본문보다 길면) done 이 거짓', () => {
  const wrong = M('모든 성경는 하나님의');
  assert.deepEqual(wrong, { marks: [O, O, S, O, O, B, S, S, O, O, O, O, S], done: false });
  const over = M('모든 성경은 하나님의 말씀');
  assert.deepEqual(over, { marks: [O, O, S, O, O, O, S, S, O, O, O, O, S], done: false }, '넘친 글자는 그릴 자리가 없고 done 이 아니다');
  assert.equal(M('모든 성경은 하나님의 말씀', true).done, false);
});

test('⑬ rlMarks(…, false).done 은 서버 relayMatch 와 같다 — 화면의 ✓ 와 서버의 받음이 갈리지 않는다', () => {
  const c = rl(), S_ = srv();
  const pairs = [[BODY, BODY], ['모든성경은하나님의', BODY], ['모든 성경는 하나님의', BODY], ['모든 성경은 하나님의 말씀', BODY], ['', BODY],
    [BODY.normalize('NFD'), BODY], ['모든 성경은', BODY], ['JESUS 2 말씀', 'Jesus 2 말씀'], ['  모든   성경은 ,,, 하나님의 ...  ', BODY], ['ㅁ모든성경은하나님의ㅇ', BODY]];
  for (const [typed, body] of pairs) assert.equal(c.rlMarks(typed, body, false).done, S_.relayMatch(typed, body), JSON.stringify([typed, body]));
});

test('⑭ rlRef · rlCodeShow — 「빌 3:12」 · 「K7MP-3QXA」(서버 relayCodeShow 와 같다)', () => {
  const c = rl(), S_ = srv();
  assert.equal(c.rlRef('빌', 3, 12), '빌 3:12');
  assert.equal(c.rlRef('요일', 1, 9), '요일 1:9');
  assert.equal(c.rlCodeShow('K7MP3QXA'), 'K7MP-3QXA');
  assert.equal(c.rlCodeShow('k7mp-3qxa'), 'K7MP-3QXA', '이미 나눈 것 · 소문자도');
  assert.equal(c.rlCodeShow('K7MP3QXA'), S_.relayCodeShow('K7MP3QXA'));
  assert.equal(c.rlCodeShow(''), '');
  assert.equal(c.rlCodeShow(null), '');
});

test('⑮ rlBatonText — 오늘 · 어제 · 그 전(날짜) · 아직 없음(KST 날로 가른다)', () => {
  const c = rl();
  const Bt = (at) => ({ name: '김세웅', ch: 3, vs: 12, at });
  const now = Date.parse('2026-12-02T14:00:00Z');   // KST 12/2 23:00
  assert.equal(c.rlBatonText(Bt('2026-12-02T01:00:00Z'), now), '오늘 바통: 김세웅님이 3:12까지');
  assert.equal(c.rlBatonText(Bt('2026-12-01T15:00:00Z'), now), '오늘 바통: 김세웅님이 3:12까지', 'KST 12/2 00:00 — 오늘');
  assert.equal(c.rlBatonText(Bt('2026-12-01T14:59:00Z'), now), '어제 바통: 김세웅님이 3:12까지', 'KST 12/1 23:59 — 어제');
  assert.equal(c.rlBatonText(Bt('2026-11-27T16:00:00Z'), now), '마지막 바통: 김세웅님이 3:12까지 (11/28)');
  assert.equal(c.rlBatonText(Bt('이상한 값'), now), '마지막 바통: 김세웅님이 3:12까지', '시각을 못 읽으면 날짜 없이');
  assert.equal(c.rlBatonText(null, now), '아직 아무도 안 썼어요. 첫 바통을 잡아 주세요.');
  assert.equal(c.rlBatonText({ name: '' }, now), '아직 아무도 안 썼어요. 첫 바통을 잡아 주세요.', '자리(ch)가 없으면 아직 아무도');
  assert.equal(c.rlBatonText({ name: null, ch: 3, vs: 12, at: '2026-12-02T01:00:00Z' }, now), '오늘 바통: 함께했던 분이 3:12까지', '쓴 분이 나갔거나 계정을 지움 — 이름 없이');
  assert.equal(c.rlBatonText(Bt(new Date().toISOString())), '오늘 바통: 김세웅님이 3:12까지', 'now 를 안 주면 지금');
});

test('⑯ rlEtaText — 「5명이 하루 5절이면 약 N일」 · 올림 · 사람 · 절 0 은 1로 · 절 수 0 은 빈 글', () => {
  const c = rl();
  assert.equal(c.rlEtaText(104, 5, 5), '5명이 하루 5절이면 약 5일');    // 104/25 = 4.16 → 5
  assert.equal(c.rlEtaText(104, 0, 3), '1명이 하루 3절이면 약 35일');   // 사람 0 → 1 · 104/3 = 34.7 → 35
  assert.equal(c.rlEtaText(100, 5, 5), '5명이 하루 5절이면 약 4일');    // 나눠떨어지면 그대로
  assert.equal(c.rlEtaText(10, 5, 5), '5명이 하루 5절이면 약 1일');
  assert.equal(c.rlEtaText(678, 1, 0), '1명이 하루 1절이면 약 678일');  // 하루 0 → 1
  assert.equal(c.rlEtaText(0, 5, 5), '');
  assert.equal(c.rlEtaText(null, 5, 5), '');
});

test('⑰ rlPct — 0~100 정수 · 1절이라도 썼으면 1 이상 · 다 쓰기 전에는 99 이하', () => {
  const c = rl();
  assert.deepEqual([[0, 104], [1, 104], [52, 104], [103, 104], [104, 104], [5, 0], [200, 104], [-3, 10], ['7', '10']].map(([w, t]) => c.rlPct(w, t)),
    [0, 1, 50, 99, 100, 0, 100, 0, 70]);
});

test('⑱ rlErrMsg — 공통 오류 코드 모두 제 말(존댓말 · 「요.」로 끝) · 모르는 코드는 기본 말 · supaCall 의 Error 도 받는다', () => {
  const c = rl(), DEF = '잠시 뒤 다시 해 주세요.';
  assert.equal(ERR_CODES.length, 25);
  for (const code of ERR_CODES) {
    const m = c.rlErrMsg(code);
    assert.ok(typeof m === 'string' && m && m !== DEF, code + ' — 기본 말이다');
    assert.match(m, /요\.$/, code + ' — 「요.」로 끝나지 않는다');
    assert.doesNotMatch(m, /undefined|NaN|null/, code);
  }
  assert.equal(c.rlErrMsg('limit-join'), '들어갈 수 있는 모임은 5개까지예요. 다른 모임을 나간 뒤 다시 해 주세요.');
  assert.equal(c.rlErrMsg('no-user'), '계정을 찾지 못했어요. 로그아웃한 뒤 다시 로그인해 주세요.', 'no-user — 앱은 로그인한 뒤에만 부른다(기기에 담긴 계정을 서버가 못 찾았다)');
  for (const x of ['x', '', null, undefined, 'constructor', '__proto__', 'toString']) assert.equal(c.rlErrMsg(x), DEF, String(x));
  assert.equal(c.rlErrMsg(new Error('limit-join')), c.rlErrMsg('limit-join'), 'supaCall 이 던진 Error(e.message = 코드)');
  assert.equal(c.rlErrMsg(new Error('HTTP 500')), DEF);
});

test('⑲ 상한 숫자 — RL_LIMITS 는 서버 RELAY_LIMITS 와 같고, 말에 그 숫자가 든다', () => {
  const c = rl(), S_ = srv(), L = S_.RELAY_LIMITS;
  assert.deepEqual(J(c.RL_LIMITS), J(L));
  assert.ok(c.rlErrMsg('full').includes(L.members + '명'), 'full');
  assert.ok(c.rlErrMsg('limit-own').includes(L.own + '개'), 'limit-own');
  assert.ok(c.rlErrMsg('limit-join').includes(L.join + '개'), 'limit-join');
  assert.ok(c.rlErrMsg('bad-name').includes(L.name + '자'), 'bad-name');
  assert.ok(c.rlErrMsg('taken').includes(L.minutes + '분'), 'taken');
  assert.ok(c.rlErrMsg('bad-code').includes(S_.RELAY_CODE_LEN + '자'), 'bad-code');
});

test('⑳ js/relay.js — 맨 위 이름은 모두 rl · RL_ · render/open…Relay…(전역 스크립트 — 겹치면 파일이 통째로 안 실린다)', () => {
  const src = read('js', 'relay.js');
  const names = (src.match(/^(?:async )?function [A-Za-z0-9_$]+|^(?:var|let|const|class) [A-Za-z0-9_$]+/gm) || []).map((x) => x.split(' ').pop());
  assert.ok(names.includes('rlMarks') && names.includes('RL_LIMITS'), '이름을 못 읽었다 — 이 검사가 낡았다');
  assert.deepEqual(names.filter((n) => !/^(rl[A-Z]\w*|RL_[A-Z0-9_]+|(render|open)Relay[A-Z]\w*)$/.test(n)), [], '머리글자가 다른 맨 위 이름');
});

// ── 화면(Task 10~12) — js/relay.js 파일 전체를 DOM 없이 싣고 HTML 조각 함수를 부른다 · 글자 검사 ──
//   ⚠️ 위쪽 시험(Task 8 · 9)의 이름과 겹치지 않게 여기 이름은 모두 S_ 로 시작한다.
const S_fs = require('node:fs'), S_path = require('node:path'), S_vm = require('node:vm');
const S_test = require('node:test').test, S_ok = require('node:assert/strict');
const S_read = (...f) => S_fs.readFileSync(S_path.join(__dirname, '..', ...f), 'utf8').replace(/\r\n/g, '\n');   // 윈도 체크아웃의 CRLF — 줄 끝 정규식이 빗나가지 않게
const S_SRC = S_read('js', 'relay.js');
const S_END = '// ── 릴레이 성경쓰기 순수 함수 (여기까지) ──';
const S_SCREEN = S_SRC.slice(S_SRC.indexOf(S_END) + S_END.length);   // 화면 구간(순수 구간 아래 전부)
const S_CODE = S_SRC.split('\n').map((l) => l.replace(/(^|\s)\/\/.*$/, '')).join('\n');   // 주석을 뗀 코드(파일 머리 주석이 「쓰지 말 것」으로 그 이름을 적어 둔다)
function S_load() { const c = {}; S_vm.createContext(c); S_vm.runInContext(S_SRC, c); return c; }   // 맨 위 코드가 DOM 을 건드리면 여기서 던진다
const S_G = () => ({
  id: 'g"1', name: '<img src=x onerror=alert(1)>', code: 'K7MP-3QXA', owner: true, created_at: '2026-12-01T01:00:00Z',
  run: {
    id: 'r-1', book: 'phil', title: '<b>빌립보서</b>', short: '빌', total: 104, written: 62, started_at: '2026-12-01T01:00:00Z',
    chapters: [{ ch: 1, total: 30, written: 30 }, { ch: 2, total: 30, written: 24 }, { ch: 3, total: 21, written: 8 }, { ch: 4, total: 23, written: 0 }],
    baton: { name: '<i>가상</i>', ch: 3, vs: 8, at: '2026-12-02T03:00:00Z' },
  },
  finished: [{ run_id: 'r-0', book: 'jonah', title: '요나', started_at: '2026-11-20T01:00:00Z', finished_at: '2026-11-28T09:00:00Z', total: 48 }],
  members: [
    { mid: 1, name: '첫째분', label: '첫째분', count: 5, today: true, me: true },
    { mid: 2, name: '둘째분', label: '둘째분', count: 30, today: true, me: false },
    { mid: 3, name: '<s>셋째분</s>', label: '<s>셋째분</s>(화평)', count: 12, today: false, me: false },
  ],
});

S_test('화면 함수 여섯은 전역 함수 — 파일 전체를 DOM 없이 실어도 던지지 않는다', () => {
  const c = S_load();
  for (const n of ['renderRelayHome', 'renderRelayCreate', 'openRelayInvite', 'openRelayJoin', 'renderRelayGroup', 'renderRelayManage', 'rlKakaoLoad']) {
    S_ok.equal(typeof c[n], 'function', n + ' 이 없다');
  }
  S_ok.deepEqual(JSON.parse(JSON.stringify(c.rlState)), { groups: [], books: [], cur: null });
});

S_test('rlCardHtml — 서버 글자는 막아서 그린다 · 진행 막대 · 바통 · 다 쓴 모임은 다음 책', () => {
  const c = S_load(), g = S_G();
  const h = c.rlCardHtml(g);
  S_ok.ok(!h.includes('<img') && !h.includes('<b>빌') && !h.includes('<i>가상'), '서버 글자가 그대로 들어갔다');
  S_ok.ok(h.includes('&lt;img') && h.includes('g&quot;1'));
  S_ok.match(h, /<span style="width:\d{1,3}%">/);
  S_ok.match(h, /data-write="g&quot;1"/);
  S_ok.ok(h.includes('62/104절'));
  g.run = null;
  const h2 = c.rlCardHtml(g);
  S_ok.match(h2, /data-next="g&quot;1"/);
  S_ok.ok(!h2.includes('data-write'));
});

S_test('rlMembersHtml — 들어온 차례 그대로(쓴 절 수로 늘어놓지 않는다) · 오늘 ✍️ · 나', () => {
  const c = S_load(), h = c.rlMembersHtml(S_G().members);
  const a = h.indexOf('첫째분'), b = h.indexOf('둘째분'), d = h.indexOf('셋째분');
  S_ok.ok(a >= 0 && a < b && b < d, '들어온 차례가 아니다');
  S_ok.equal((h.match(/✍️/g) || []).length, 2);
  S_ok.equal((h.match(/class="rl-me"/g) || []).length, 1);
  S_ok.ok(!h.includes('<s>') && h.includes('&lt;s&gt;'));
  S_ok.ok(h.includes('30절') && h.includes('12절'));
});

S_test('rlMapHtml — 장마다 칸 하나 · 다 쓴 장은 full · 채운 만큼 --p', () => {
  const c = S_load(), h = c.rlMapHtml(S_G().run.chapters);
  S_ok.equal((h.match(/class="rl-ch/g) || []).length, 4);
  S_ok.equal((h.match(/rl-ch full/g) || []).length, 1);
  S_ok.match(h, /style="--p:\d{1,3}%"/);
  S_ok.equal(c.rlMapHtml(null), '<div class="rl-map"></div>');
});

S_test('rlBooksHtml — 고른 책 하나 · 절 수 · 이름 막기', () => {
  const c = S_load();
  const h = c.rlBooksHtml([{ book: 'phil', title: '<b>빌</b>', short: '빌', verseCount: 104 }, { book: 'jas', title: '야고보서', short: '약', verseCount: 108 }], 'jas', 5);
  S_ok.equal((h.match(/aria-checked="true"/g) || []).length, 1);
  S_ok.match(h, /class="rl-book on" role="radio" aria-checked="true" data-book="jas"/);
  S_ok.ok(h.includes('104절') && h.includes('108절'));
  S_ok.ok(!h.includes('<b>빌'));
});

S_test('초대 링크 · 카톡 글 — 코드 8자 · 카드 표 없음 · 200자 안', () => {
  const c = S_load();
  S_ok.equal(c.rlInviteUrl('k7mp-3qxa'), 'https://gocheok.onlybible.kr/?relay=K7MP3QXA');
  const g = S_G(); g.name = '가'.repeat(20); g.run.title = '데살로니가후서';
  const t = c.rlInviteText(g);
  S_ok.ok(Array.from(t).length <= 200, '카톡 글 템플릿은 200자까지');
  S_ok.ok(t.includes(c.rlCodeShow('K7MP3QXA')), '코드가 없다');
  S_ok.ok(!t.includes('kk=') && !c.rlInviteUrl('K7MP3QXA').includes('kk='));
});

S_test('rlDayText — 한국 날짜 · 틀린 값은 빈 글', () => {
  const c = S_load();
  S_ok.equal(c.rlDayText('2026-12-01T16:00:00Z'), '2026.12.02');
  S_ok.equal(c.rlDayText('x'), '');
  S_ok.equal(c.rlDayText(null), '');
});

S_test('rlUnseenDone — 끝난 지 14일 안 · 아직 안 본 완주만', () => {
  const c = S_load(), gs = [S_G()], now = Date.parse('2026-12-02T00:00:00Z');
  const d = c.rlUnseenDone(gs, now, () => false);
  S_ok.equal(d && d.run.run_id, 'r-0');
  S_ok.equal(c.rlUnseenDone(gs, now, () => true), null);
  S_ok.equal(c.rlUnseenDone(gs, Date.parse('2026-12-20T00:00:00Z'), () => false), null);
  S_ok.equal(c.rlUnseenDone([], now, () => false), null);
});

S_test('rlCode — 서버 코드만 · 통신 오류는 빈 글', () => {
  const c = S_load();
  S_ok.equal(c.rlCode({ data: { error: 'full' } }), 'full');
  S_ok.equal(c.rlCode(new Error('Failed to fetch')), '');
  S_ok.equal(c.rlCode(null), '');
});

S_test('rlCodeFromInput — 링크나 초대 글을 통째로 붙여 넣어도 relay= 뒤만 · 그다음 코드 다듬기', () => {
  const c = S_load();
  S_ok.equal(c.rlCodeFromInput('https://gocheok.onlybible.kr/?relay=K7MP3QXA'), 'K7MP3QXA');
  S_ok.equal(c.rlCodeFromInput('✍️ 릴레이 성경쓰기 초대 「사랑방」 모임 · 빌립보서 초대 코드 K7MP-3QXA 앱의 「✍️ 릴레이 성경쓰기」 https://gocheok.onlybible.kr/?relay=K7MP3QXA&x=1'), 'K7MP3QXA', '초대 글 전체(「링크 복사」로 보낸 글)');
  S_ok.equal(c.rlCodeFromInput(' k7mp-3qxa '), 'K7MP3QXA');
  S_ok.equal(c.rlCodeFromInput('K7MP-3QX'), '');
  S_ok.equal(c.rlCodeFromInput(null), '');
});

S_test('늦게 온 응답은 다른 화면을 덮지 않는다 — 나가기(요청 앞에서 잡은 rlTick 과 견준다)', async () => {
  const c = S_load(), seen = { home: 0, alerts: 0 };
  let res;
  c.document = { querySelector: (s) => (s === '.rl-wrap' ? {} : null), getElementById: () => null };
  c.loadUser = () => ({ user_id: 'u1' });
  c.renderRelayHome = () => { seen.home++; };
  c.appConfirm = () => Promise.resolve(true);
  c.appAlert = () => { seen.alerts++; };
  c.api = { relayLeave: () => new Promise((r) => { res = r; }) };
  c.rlLeave({ user_id: 'u1' }, { id: 'g1', owner: false, members: [{ mid: 1 }, { mid: 2 }] });
  await new Promise((r) => setImmediate(r));
  S_ok.equal(typeof res, 'function', '나가기를 보내지 않았다');
  c.rlTick++;   // 그사이 다른 화면으로 갔다
  res({ ok: true });
  await new Promise((r) => setImmediate(r));
  S_ok.deepEqual(seen, { home: 0, alerts: 0 }, '늦게 온 나가기 답이 다른 화면을 릴레이 첫 화면으로 덮었다');
});

S_test('글자 검사 — HTML 줄에 서버 글자를 rlEsc 없이 넣지 않는다 · 위 띠 클래스 · 카드 표 · 측정 2·3 · 카카오 글 템플릿', () => {
  const html = S_SCREEN.split('\n').filter((l) => /['"]</.test(l));
  const raw = html.filter((l) => /\+\s*[A-Za-z_$][\w$.]*\.(name|title|label|short|code|text|book|id)\s*\+/.test(l));
  S_ok.deepEqual(raw, [], 'rlEsc 없이 서버 글자를 넣는 줄');
  S_ok.ok(!S_CODE.includes('test-ref-sticky'), '아이폰 앱이 읽는 위 띠 클래스를 쓰면 안 된다');
  S_ok.ok(!S_CODE.includes('kk=1'), '초대 링크에 카드 표를 붙이면 routeKakaoCard 가 주소를 버린다');
  S_ok.match(S_SCREEN, /logFeature\('relay', 2\)/);
  S_ok.match(S_SCREEN, /logFeature\('relay', 3\)/);
  S_ok.match(S_SCREEN, /objectType: 'text'/);
  S_ok.match(S_SCREEN, /buttonTitle: '모임에 들어가기'/);
  S_ok.match(S_SCREEN, /api\.relayBooks\(\(u && u\.user_id\) \|\| ''\)/, '책 목록도 사람을 싣는다(🧪 기간 — 서버가 시험 참여자를 가른다)');
  S_ok.ok(!/rlBooks\(\)/.test(S_CODE), 'rlBooks(u) 로 부른다');
  S_ok.match(S_SCREEN, /if \(then && rlWrap\(\)\) then\(g\);/, '관리 뒤 판(새 코드 초대 판)은 화면이 그대로일 때만');
  S_ok.ok(S_SCREEN.includes('받은 분이 링크를 누르면 들어갈지 묻는 화면이 떠요.') && !S_SCREEN.includes('바로 들어올 수 있어요'), '초대 판 말 — 링크를 누르면 묻는 화면이 뜬다(바로 들어오지 않는다)');
  S_ok.ok(!/maxlength="12"/.test(S_SCREEN), '초대 코드 칸 — 링크를 통째로 붙여 넣으면 잘린다');
});

S_test('카카오 SDK — pray-share 의 KAKAO_SDK 와 같은 주소 · 같은 SRI', () => {
  const PSH = S_read('js', 'pray-share.js');
  const want = /const KAKAO_SDK = \{ src: "([^"]+)", integrity: "([^"]+)" \}/.exec(PSH);
  const got = /var RL_KAKAO_SDK = \{ src: '([^']+)', integrity: '([^']+)' \}/.exec(S_SRC);
  S_ok.ok(want && got, '둘 중 하나를 못 찾았다');
  S_ok.equal(got[1], want[1]);
  S_ok.equal(got[2], want[2]);
});

S_test('맨 위 이름이 app.js · 다른 js 파일과 겹치지 않는다(지연 파일은 받는 순간 SyntaxError)', () => {
  const top = (s) => new Set([...s.matchAll(/^(?:var|let|const|function|async function|class)\s+([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]));
  const mine = top(S_SRC);
  const dir = S_path.join(__dirname, '..', 'js');
  const others = [S_path.join(__dirname, '..', 'app.js')].concat(S_fs.readdirSync(dir).filter((f) => f.endsWith('.js') && f !== 'relay.js').map((f) => S_path.join(dir, f)));
  const hit = [];
  for (const f of others) { const t = top(S_fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n')); for (const n of mine) if (t.has(n)) hit.push(S_path.basename(f) + ':' + n); }
  S_ok.deepEqual(hit, []);
});

S_test('따라 치기 · 완주 화면 함수 둘도 전역 함수', () => {
  const c = S_load();
  for (const n of ['renderRelayWrite', 'renderRelayDone', 'rlVerseHtml', 'rlDoneText']) S_ok.equal(typeof c[n], 'function', n + ' 이 없다');
});

S_test('rlVerseHtml — 글자마다 칸 하나 · rlMarks 의 표시를 그대로 칠한다 · 글자 막기', () => {
  const c = S_load();
  const body = '가나<다, 라';
  const m = c.rlMarks('가나<', body, false);
  const h = c.rlVerseHtml(body, m.marks);
  S_ok.equal((h.match(/<span class="rl-c /g) || []).length, Array.from(body).length);
  for (const k of ['ok', 'bad', 'todo', 'skip', 'pending']) {
    S_ok.equal((h.match(new RegExp('rl-' + k + '"', 'g')) || []).length, m.marks.filter((x) => x === k).length, k);
  }
  S_ok.ok(h.includes('&lt;') && !h.includes('<다'));
  S_ok.ok(c.rlVerseHtml('가', []).includes('rl-todo'), '표시가 모자라면 남은 글자(todo)로');
});

S_test('rlDoneText — 200자 안 · 다른 분 이름을 싣지 않는다 · 날짜 · 절 수 · 카드 표 없음', () => {
  const c = S_load(), g = S_G();
  g.name = '가'.repeat(20);
  const t = c.rlDoneText(g, g.finished[0]);
  S_ok.ok(Array.from(t).length <= 200);
  S_ok.ok(!t.includes('둘째분') && !t.includes('셋째분'), '카톡으로 나가는 글에 다른 분 이름');
  S_ok.ok(t.includes('2026.11.20') && t.includes('2026.11.28') && t.includes('48절') && t.includes('모임 3명'));
  S_ok.ok(!t.includes('kk='));
});

S_test('자판 위에 맞추기(2026-12-04) — 본문 칸 높이 · 두 줄 바닥 · 입력칸 두 줄 · 칠할 때마다 맞춤 · 카드에는 overflow 없음', () => {
  const c = S_load(), CSS = S_read('style.css');
  S_ok.equal(c.rlFitMax(448, 230, 47), 188);    // 보이는 448 − 나머지 230 − 틈 20 = 198 → 온 줄 넷(47 × 4)
  S_ok.equal(c.rlFitMax(448, 230, 47.25), 189); // 줄 높이가 소수여도 넷째 줄이 잘리지 않게 올림
  S_ok.equal(c.rlFitMax(300, 290, 40), 80);     // 모자라도 두 줄(40 × 2)은 보인다
  S_ok.equal(c.rlFitMax(300, 290, 40.5), 81);
  S_ok.match(S_SCREEN, /<textarea[^>]*class="rl-input" rows="2"/);
  S_ok.match(S_SCREEN, /rlFit\(false\);\s*rlFollow\(body\);/);
  S_ok.match(S_SCREEN, /addEventListener\('focus', function \(\) \{ rlFit\(true\); \}\)/);
  S_ok.ok(!/\.rl-wcard \{[^}]*overflow/.test(CSS), '.rl-wcard 에 overflow 를 주면 ✓ 표시가 본문과 함께 굴러 안 보인다');
  S_ok.match(CSS, /\.rl-body \{[^}]*overflow-y: auto/);
});

S_test('자판이 내려가면 입력칸을 늘린다(2026-12-04 친구) — 자판 알아보기 · 떠 있으면 두 줄 · 손잡이 없음 · 떠날 때는 늦춰서', () => {
  const c = S_load(), CSS = S_read('style.css');
  S_ok.equal(c.rlKbIs(450, 860, 860), true);    // 보이는 높이만 줄었다 — 안드로이드 크롬 · 아이폰
  S_ok.equal(c.rlKbIs(860, 860, 860), false);   // 자판 없음
  S_ok.equal(c.rlKbIs(450, 450, 860), true);    // 창까지 줄어드는 기기
  S_ok.equal(c.rlKbIs(800, 800, 860), false);   // 주소창이 숨고 나오는 정도(7%)는 자판이 아니다
  S_ok.equal(c.rlKbIs(860, 860, 0), false);     // 아직 잰 적 없음
  S_ok.match(S_SCREEN, /var up = rlKbUp\(ta\);\s*rlGrow\(ta, !up\);/);
  S_ok.match(CSS, /\.rl-input \{[^}]*resize: none/);
  S_ok.match(S_SCREEN, /addEventListener\('blur', function \(\) \{ setTimeout\(/, '떠날 때 바로 늘리면 누른 단추가 밀려 눌림이 빗나간다');
});

S_test('입력칸 줄바꿈 = 본문 줄바꿈(2026-12-04 친구 — 글씨 크기가 달라 줄이 엇갈렸다) · 크기 · 줄 간격 · 끊는 법 · 글자 폭', () => {
  const flat = S_read('style.css').split('\r').join('');
  const rule = (sel) => { const k = flat.indexOf('\n' + sel + ' {'); S_ok.ok(k >= 0, sel + ' 규칙이 없다'); const s = flat.indexOf('{', k) + 1; return flat.slice(s, flat.indexOf('}', s)); };
  const val = (body, prop) => { const hit = body.split(';').map(x => x.trim()).find(x => x.startsWith(prop + ':')); return hit ? hit.slice(prop.length + 1).trim() : null; };
  const b = rule('.rl-body'), i = rule('.rl-input'), c = rule('.rl-wcard');
  for (const p of ['font-size', 'line-height', 'word-break', 'overflow-wrap']) S_ok.equal(val(i, p), val(b, p), '입력칸 ' + p + ' 이 본문과 다르다');
  S_ok.equal(val(i, 'border'), val(c, 'border'), '입력칸 테두리 = 카드 테두리(1.5px 은 크롬이 1px 로 깎아 폭이 엇갈린다)');
  S_ok.equal(val(i, 'padding').split(' ')[1], val(c, 'padding'), '입력칸 좌우 안쪽 = 카드 안쪽');
  for (const fs of ['lg', 'xl']) S_ok.ok(flat.includes('html[data-fs="' + fs + '"] .rl-body, html[data-fs="' + fs + '"] .rl-input { font-size'), fs + ' 에서도 같은 크기');
  S_ok.ok(!flat.split('\n').some(l => /^html\[data-fs="(lg|xl)"\] \.rl-input \{ font-size/.test(l)), '입력칸만 따로 크기를 주지 않는다');
});

S_test('글자 검사 — 입력칸 속성 넷 · 조합 이벤트 둘 · rlMarks · 위 띠 .rl-ref · 측정 4·5 · 완주 표시', () => {
  const ta = /<textarea[^>]*class="rl-input"[^>]*>/.exec(S_SCREEN);
  S_ok.ok(ta, 'rl-input 입력칸이 없다');
  for (const a of ['autocomplete="off"', 'autocorrect="off"', 'autocapitalize="off"', 'spellcheck="false"']) S_ok.ok(ta[0].includes(a), a);
  S_ok.match(S_SCREEN, /addEventListener\('compositionstart'/);
  S_ok.match(S_SCREEN, /addEventListener\('compositionend'/);
  S_ok.match(S_SCREEN, /rlMarks\(/);
  S_ok.match(S_SCREEN, /class="rl-ref"/);
  S_ok.match(S_SCREEN, /logFeature\('relay', 4\)/);
  S_ok.match(S_SCREEN, /logFeature\('relay', 5\)/);
  S_ok.match(S_SCREEN, /'relay-seen:'/);
  S_ok.match(S_SCREEN, /api\.relayClaim\(/);
  S_ok.match(S_SCREEN, /api\.relayWrite\(/);
  S_ok.doesNotMatch(S_SCREEN, /rlReclaim\([^)]*rlErrMsg\(/, 'taken 도 rlErrMsg 말을 새 절 옆에 띄우지 않는다');
  S_ok.doesNotMatch(S_CODE, /readOnly\s*=|rlLock/, 'readOnly 를 걸지 않는다');
  S_ok.doesNotMatch(S_SCREEN, /rlReclaim\([^)]*rlErrMsg\(c\)/, '새 절로 넘어간 화면에 no-run · no-cell 말(「모임 화면을 다시 열어 주세요」)을 띄우지 않는다');
  const note = S_load().RL_RECLAIM_NOTE;
  S_ok.ok(typeof note === 'string' && note && !/다시 열어/.test(note), 'RL_RECLAIM_NOTE');
});

S_test('rlPaint — 본문보다 더 치면 「끝에 더 친 글자」 안내(done 이 영영 안 서는 까닭을 보인다)', () => {
  const c = S_load();
  const els = { 'rl-in': { value: '' }, 'rl-body': { innerHTML: '' }, 'rl-hint': { textContent: '' } };
  c.document = { getElementById: (id) => els[id] || null, querySelector: () => null };
  c.rlW = { gid: 'g1', runId: 'r1', short: '빌', verses: [{ idx: 1, ch: 1, vs: 1, text: '모든 성경은' }], i: 0, composing: false, sending: false, wrote: 0 };
  const OVER = '끝에 더 치신 글자가 있어요. 마지막 글자를 지워 주세요.';
  els['rl-in'].value = '모든 성경은 하나';
  c.rlPaint();
  S_ok.equal(els['rl-hint'].textContent, OVER);
  c.rlW.composing = true; els['rl-in'].value = '모든 성경은 하';
  c.rlPaint();
  S_ok.equal(els['rl-hint'].textContent, OVER, '조합 중이어도');
  els['rl-in'].value = '모든 성경은';
  c.rlPaint();
  S_ok.equal(els['rl-hint'].textContent, '띄어쓰기를 한 번 누르면 다음 절로 넘어가요.', '다 맞았는데 마지막 글자만 조합 중');
  c.rlW.composing = false; els['rl-in'].value = '모든 성';
  c.rlPaint();
  S_ok.equal(els['rl-hint'].textContent, '띄어쓰기 · 문장부호는 안 봐요. 끝까지 맞으면 다음 절로 넘어가요.');
});

S_test('rlSend — 보내는 동안 readOnly 를 걸지 않는다 · 20초가 넘으면 풀고 「다시 보내기」 · 늦게 온 답은 버린다', async () => {
  const c = S_load(), timers = [];
  let reply;
  const els = { 'rl-in': { value: '모든 성경은', readOnly: false }, 'rl-body': { innerHTML: '' }, 'rl-hint': { textContent: '' }, 'rl-say': { textContent: '', innerHTML: '' } };
  c.document = { getElementById: (id) => els[id] || null, querySelector: (s) => (s === '.rl-wrap' ? {} : null) };
  c.setTimeout = (fn, ms) => { timers.push({ fn, ms }); return timers.length; };
  c.clearTimeout = () => {};
  c.loadUser = () => ({ user_id: 'u1' });
  c.logFeature = () => {};
  c.api = { relayWrite: () => new Promise((r) => { reply = r; }) };
  c.rlW = { gid: 'g1', runId: 'r1', short: '빌', verses: [{ idx: 1, ch: 1, vs: 1, text: '모든 성경은' }, { idx: 2, ch: 1, vs: 2, text: '하나님의' }], i: 0, composing: false, sending: false, wrote: 0 };
  c.rlSend();
  S_ok.deepEqual([c.rlW.sending, els['rl-in'].readOnly], [true, false], '보내는 동안 readOnly 는 걸지 않는다(자판이 내려간다)');
  S_ok.equal(els['rl-say'].textContent, '보내는 중…');
  const lim = timers.find((t) => t.ms === 20000);
  S_ok.ok(lim && c.RL_SEND_LIMIT === 20000, '20초 시한');
  lim.fn();
  S_ok.equal(c.rlW.sending, false, '시한이 지나면 푼다');
  S_ok.ok(els['rl-say'].innerHTML.includes('id="rl-resend"'), '「다시 보내기」');
  reply({ ok: true, finished: false, written: 1, total: 2 });
  await new Promise((r) => setImmediate(r));
  S_ok.deepEqual([c.rlW.wrote, c.rlW.i], [0, 0], '시한이 지나 버린 답은 버린다');
});

// ── Task 11 검토 뒤 — 동작 시험(가짜 api · 가짜 DOM) ──
function S_env(over) {
  const c = S_load(), els = { 'rl-in': { value: '모든 성경은', readOnly: false, focus() {}, blur() {} }, 'rl-body': { innerHTML: '' }, 'rl-hint': { textContent: '' }, 'rl-say': { textContent: '', innerHTML: '' }, 'rl-ok': { classList: { add() {}, remove() {} } }, 'rl-ref': { textContent: '' }, 'rl-step': { textContent: '' } };
  const logs = [], fails = [];
  c.document = { getElementById: (id) => els[id] || null, querySelector: (q) => (q === '.rl-wrap' ? {} : null) };
  c.setTimeout = (fn, ms) => { if (ms === 550) fn(); return 1; };
  c.clearTimeout = () => {};
  c.loadUser = () => ({ user_id: 'u1' });
  c.logFeature = (a, b) => logs.push([a, b]);
  c.rlGoDone = () => logs.push('done');
  c.rlFail = (m) => fails.push(m);
  c.api = Object.assign({ relayWrite: () => Promise.resolve({ ok: true, finished: false }), relayClaim: () => Promise.resolve({ runId: 'r1', verses: [{ idx: 9, ch: 1, vs: 9, text: '새 절이에요' }] }) }, over || {});
  c.rlW = { gid: 'g1', runId: 'r1', short: '빌', verses: [{ idx: 1, ch: 1, vs: 1, text: '모든 성경은' }, { idx: 2, ch: 1, vs: 2, text: '하나님의' }], i: 0, composing: false, sending: false, clearAfterCompose: false, wrote: 0 };
  return { c, els, logs, fails };
}
const S_tick = () => new Promise((r) => setImmediate(r));
const S_err = (code) => { const e = new Error(code); e.data = { error: code }; return e; };

S_test('rlSend — finished:true 면 측정 4 와 5', async () => {
  const { c, logs } = S_env({ relayWrite: () => Promise.resolve({ ok: true, finished: true }) });
  c.rlSend(); await S_tick();
  S_ok.deepEqual(logs, [['relay', 4], ['relay', 5], 'done']);
});

S_test('rlSend — mismatch 면 칸이 비고 처음부터 다시 쳐 달라는 말', async () => {
  const { c, els } = S_env({ relayWrite: () => Promise.reject(S_err('mismatch')) });
  c.rlSend(); await S_tick();
  S_ok.equal(els['rl-in'].value, '');
  S_ok.equal(els['rl-say'].textContent, '서버에서 확인해 보니 다른 곳이 있었어요. 이 절을 처음부터 다시 쳐 주세요.');
});

S_test('rlSend — 통신 오류(코드 없음)면 친 글 그대로 · 「다시 보내기」 · 다 안 맞으면 다시 보내기는 안 보낸다', async () => {
  let n = 0;
  const { c, els } = S_env({ relayWrite: () => { n++; return Promise.reject(new Error('Failed to fetch')); } });
  c.rlSend(); await S_tick();
  S_ok.equal(els['rl-in'].value, '모든 성경은');
  S_ok.ok(els['rl-say'].innerHTML.includes('id="rl-resend"'));
  S_ok.equal(n, 1);
});

S_test('rlSend — taken 뒤 새 절 옆의 말은 RL_TAKEN_NOTE(넘어갔다는 rlErrMsg 가 아니다)', async () => {
  const { c, els } = S_env({ relayWrite: () => Promise.reject(S_err('taken')) });
  c.rlSend(); await S_tick(); await S_tick();
  S_ok.equal(els['rl-say'].textContent, c.RL_TAKEN_NOTE);
  S_ok.notEqual(els['rl-say'].textContent, c.rlErrMsg('taken'));
  S_ok.equal(c.rlW.verses[0].idx, 9);
});

S_test('rlSend — 묶음 끝 뒤 rlPaint 를 불러도 같은 절을 또 보내지 않는다', async () => {
  let n = 0;
  const { c, els } = S_env({ relayWrite: () => { n++; return Promise.resolve({ ok: true, finished: false }); } });
  c.rlW.verses = [c.rlW.verses[0]];
  c.rlSend(); await S_tick();
  S_ok.equal([c.rlW.wrote, n].join(), '1,1');
  S_ok.equal(els['rl-say'].textContent, '', '묶음을 마친 화면에 「보내는 중…」이 남지 않는다');
  els['rl-in'].value = '모든 성경은'; c.rlPaint(); await S_tick();
  S_ok.equal(n, 1);
});

S_test('다시 보내기 — 다 맞을 때만 보낸다(동작)', async () => {
  let n = 0, click = null;
  const { c, els } = S_env({ relayWrite: () => { n++; return Promise.reject(new Error('Failed to fetch')); } });
  els['rl-resend'] = { addEventListener: (ev, fn) => { click = fn; } };
  c.rlSend(); await S_tick();
  S_ok.equal(n, 1); S_ok.ok(click, '다시 보내기 단추');
  els['rl-in'].value = '모든 성경'; click(); await S_tick();
  S_ok.equal(n, 1, '다 안 맞으면 보내지 않는다');
  els['rl-in'].value = '모든 성경은'; click(); await S_tick();
  S_ok.equal(n, 2, '다 맞으면 한 번 보낸다');
});

S_test('조합 중 비우기 — 비우기를 미룬 동안 새 절 본문이 옛 글과 같아도 보내지 않는다', async () => {
  let n = 0;
  const { c, els } = S_env({ relayWrite: () => { n++; return Promise.resolve({ ok: true, finished: false }); } });
  c.rlW.verses[1].text = '모든 성경은';
  c.rlW.composing = true; c.rlW.sending = true;
  c.rlW.i = 1; c.rlShowVerse();
  c.rlW.sending = false; c.rlW.composing = false; c.rlPaint(); await S_tick();
  S_ok.equal(n, 0, '미룬 동안 rlPaint 는 옛 글을 보내지 않는다');
});

S_test('조합 중 비우기 — 다음 절로 넘어갈 때 조합 중이면 compositionend 뒤에 비운다 · 보내는 동안 input 은 무시', async () => {
  const { c, els } = S_env();
  c.rlW.composing = true; c.rlW.sending = true;
  c.rlW.i = 1; c.rlShowVerse();
  S_ok.equal(els['rl-in'].value, '모든 성경은', '조합 중에는 바로 비우지 않는다');
  c.rlW.sending = false; c.rlPaint();   // 옛 글은 새 절에 견주지도 보내지도 않는다
  c.rlComposeEnd();
  S_ok.equal(els['rl-in'].value, '');
  S_ok.equal(c.rlW.clearAfterCompose, false);
});

S_test('rlReclaim — 받는 중 한 줄 · rlGoDone 은 그대로, 빈 verses 면 RL_ALL_TAKEN', async () => {
  const { c, els, fails } = S_env({ relayClaim: () => Promise.resolve({ runId: 'r1', verses: [] }) });
  c.rlReclaim(c.rlW, 'x');
  S_ok.equal(els['rl-say'].textContent, '새 절을 받는 중…');
  S_ok.equal(c.rlW.sending, true);
  await S_tick();
  S_ok.deepEqual(fails, [c.RL_ALL_TAKEN]);
});

S_test('rlKakaoSend — 실패 말을 넘길 수 있다(기본은 「링크 복사」) · 완주 화면은 링크 복사를 말하지 않는다', () => {
  S_ok.match(S_SCREEN, /rlKakaoSend\(\{[^]*?'rl-say', '카카오톡을 열지 못했어요\. 잠시 뒤 다시 눌러 주세요\.'\)/);
  S_ok.match(S_SCREEN, /function rlKakaoSend\(tpl, sayId, failMsg\)/);
});

S_test('style.css — ✍️ 릴레이 구간 · 새 글자색마다 .dark 짝 · 큰 글씨 · 말씀 글꼴', () => {
  const CSS = S_read('style.css');
  const a = CSS.indexOf('/* ── ✍️ 릴레이 성경쓰기 ── */');
  S_ok.ok(a >= 0, '구간 머리가 없다');
  const sec = CSS.slice(a);
  for (const s of ['.rl-wrap', '.rl-card', '.rl-bar', '.rl-map', '.rl-ch', '.rl-mem', '.rl-ref', '.rl-body', '.rl-input',
    '.rl-ok', '.rl-bad', '.rl-todo', '.rl-pending', '.rl-skip', '.rl-sheet', '.rl-donecard', '.rl-code']) S_ok.ok(sec.includes(s + ' '), s + ' 규칙이 없다');
  // 글자색을 쓴 규칙마다 같은 선택자의 .dark 규칙이 있어야 한다(토큰 색은 어두운 모드에서 안 바뀐다 — CLAUDE.md 프론트 체크리스트)
  const missing = [];
  for (const [, sel, body] of sec.matchAll(/^([^{}@\n][^{}\n]*)\{([^}]*)\}/gm)) {
    const s = sel.trim();
    if (/^(\.dark|html|from|to)\b/.test(s)) continue;
    if (!/(^|[;{\s])color:\s*(#|rgba?\(|var\(--(navy|gold|green|error|white)\))/.test(body)) continue;
    for (const one of s.split(',').map((x) => x.trim())) if (!sec.includes('.dark ' + one)) missing.push(one);
  }
  S_ok.deepEqual(missing, [], '.dark 짝이 없는 글자색');
  for (const s of ['html[data-fs="lg"] .rl-body', 'html[data-fs="xl"] .rl-body', 'html[data-fs="xl"] .rl-input',
    'html[data-wf="gb"] .rl-body', 'html[data-wf="mj"] .rl-input', 'html:not([data-wf="gb"]):not([data-wf="mj"]) .rl-body']) S_ok.ok(sec.includes(s), s);
  S_ok.ok(!sec.includes('test-ref-sticky'));
});

S_test('style.css — 따라 칠 본문(.rl-todo · .rl-skip) 글자색 대비 4.5 이상(라이트 흰 카드 · 어두운 카드 #1b2233)', () => {
  const CSS = S_read('style.css');
  const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const col = (re) => { const m = CSS.match(re); S_ok.ok(m, String(re)); return m[1]; };
  const light = col(/\n\.rl-todo \{ color: (#[0-9a-f]{6});/i), dark = col(/\n\.dark \.rl-todo, \.dark \.rl-skip \{ color: (#[0-9a-f]{6});/i);
  S_ok.ok(CSS.includes('.rl-skip { color: ' + light + ';'), '.rl-skip 도 같은 색');
  S_ok.ok(ratio(light, '#ffffff') >= 4.5, 'light ' + ratio(light, '#ffffff'));
  S_ok.ok(ratio(dark, '#1b2233') >= 4.5, 'dark ' + ratio(dark, '#1b2233'));
});

S_test('따라 치기 — 붙여 넣기 · 끌어 놓기는 막는다(paste · drop · beforeinput) · 보통 글자는 막지 않는다', () => {
  const c = S_load(), L = {};
  const els = { 'rl-in': { value: '모든', addEventListener: (n, f) => { L[n] = f; }, focus() {} }, 'rl-body': { innerHTML: '' }, 'rl-hint': { textContent: '' }, 'rl-say': { textContent: '', innerHTML: '' }, 'rl-ref': { textContent: '' }, 'rl-step': { textContent: '' } };
  const wrap = { innerHTML: '' };
  let wrapOn = true;
  c.document = { getElementById: (id) => els[id] || null, querySelector: (s) => (s === '.rl-wrap' && wrapOn ? wrap : null) };
  c.setTimeout = () => 1; c.clearTimeout = () => {};
  c.loadUser = () => ({ user_id: 'u1' }); c.logFeature = () => {};
  let wrote = 0;
  c.api = { relayWrite: () => { wrote++; return new Promise(() => {}); } };
  c.rlW = { gid: 'g1', runId: 'r1', short: '빌', verses: [{ idx: 1, ch: 1, vs: 1, text: '모든 성경은' }], i: 0, composing: false, sending: false, wrote: 0 };
  c.rlDrawWrite();
  for (const n of ['paste', 'drop', 'beforeinput']) S_ok.equal(typeof L[n], 'function', n + ' 듣개');
  const ev = (o) => { const e = Object.assign({ prevented: 0, preventDefault() { this.prevented++; } }, o); return e; };
  for (const n of ['paste', 'drop']) {
    els['rl-say'].textContent = ''; els['rl-in'].value = '모든';
    const e = ev({}); L[n](e);
    S_ok.equal(e.prevented, 1, n); S_ok.equal(els['rl-in'].value, '모든');
    S_ok.equal(els['rl-say'].textContent, c.RL_NO_PASTE);
  }
  for (const t of ['insertFromPaste', 'insertFromDrop', 'insertFromPasteAsQuotation']) {
    els['rl-say'].textContent = ''; const e = ev({ inputType: t }); L.beforeinput(e);
    S_ok.equal(e.prevented, 1, t); S_ok.equal(els['rl-say'].textContent, c.RL_NO_PASTE);
  }
  for (const t of ['insertText', 'insertCompositionText']) {
    els['rl-say'].textContent = ''; const e = ev({ inputType: t }); L.beforeinput(e);
    S_ok.equal(e.prevented, 0, t); S_ok.equal(els['rl-say'].textContent, '');
  }
  S_ok.equal(wrote, 0, 'relayWrite 는 불리지 않는다');
  wrapOn = false; els['rl-say'].textContent = ''; const late = ev({}); L.paste(late);
  S_ok.equal(late.prevented, 0, '화면이 바뀐 뒤엔 아무것도 안 한다'); S_ok.equal(els['rl-say'].textContent, '');
});
