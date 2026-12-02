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
  assert.match(APP, /\{ title: "함께", ids: \["open-board", "open-prayer", "open-pilsa", "open-relay"\] \}/, '「함께」 끝에 open-relay 가 없다');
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

test('② 문 — "on" 모두 · "test" 🧪 시험 참여자만 · 그 밖(빈 값 · 없음 · 문자열 "true" · 모르는 값 · 막힌 저장소)은 닫힘', () => {
  const vis = (stored, tester) => gateCtx(stored, tester).ctx.relayVisible();
  assert.equal(vis('on', false), true);
  assert.equal(vis('test', true), true);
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
