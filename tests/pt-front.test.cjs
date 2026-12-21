// 📿 나의 기도제목 2027 — 화면 쪽 시험(2026-12-21 · 설계 docs/superpowers/specs/2026-12-21-prayer-topics-2027-design.md)
//
//   node --test tests/pt-front.test.cjs
//
// ⚠️ 꾸러미를 쓰지 않는다(node:test·node:assert·node:fs·node:path·node:vm 뿐) — tools/preflight.py 가 배포 앞 그물에 건다.
//
// 무엇을 지키나
//   ① app.js 배선 — 지연 파일 · 문 갱신 · 첫 화면 단추 · 「내 기록」 · 줄 아이콘 · 누름(열람 기록 · 확인 번호 문) · typeof
//   ② 문 — "on" 모두 · "test" 🧪 시험 참여자만 · 그 밖(빈 값 · 없음 · 문자열 "true" · 모르는 값 · 막힌 저장소)은 닫힘 · 못 받으면 캐시 그대로 · 바뀌고 첫 화면이면 그 자리에서 다시 그린다
//   ③ js/api.js 메서드 넷 — 액션 이름 · body 칸(계획서 이름표 그대로) · 엉뚱한 칸은 보내지 않는다
//   ④ (Task 7) js/pray-topics.js 순수 함수 — 상한 숫자(서버 PT_LIMITS 와 같다) · 오류 말 · 요일 · 나누기 · 요약
//   ⑤ (Task 7) HTML 조각 — 서버 글자는 막아서 그린다 · 주간 7칸 · 단추(data-act) 열둘이 처리와 같다 · 입력 칸 길이
//   ⑥ (Task 7) 파일 꼴 — 맨 위 이름 · 다른 파일과 안 겹침 · 기기에 글을 남기지 않는다
//   ⑦ (Task 7) style.css — 구간 · 새 글자색마다 .dark 짝 · 큰 글씨
//   ⑧ (Task 7) 동작 — 가짜 api · 가짜 DOM 으로 누름 → 서버 부르기 → 다시 그리기 · 오류 · 늦은 답
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const read = (...f) => fs.readFileSync(path.join(__dirname, '..', ...f), 'utf8').replace(/\r\n/g, '\n');   // 윈도 체크아웃의 CRLF — 줄 끝 정규식이 빗나가지 않게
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
const memStore = (init) => {
  const m = new Map(Object.entries(init || {}));
  return { map: m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};

test('① 앱 배선 — 지연 파일 · 문 갱신 · 첫 화면 단추 · 「매일 기도-묵상」 · 줄 아이콘 · NEW 가드 · 누름(열람 기록 · 확인 번호 문) · typeof', () => {
  assert.match(APP, /\n  prayTopics: \{ src: "js\/pray-topics\.js", fn: "renderPtHome" \},/, 'LAZY_JS 에 prayTopics 가 없다');
  assert.match(APP, /\nconst PT_KEY = "prayerTopicsOpen:v1";\n/);
  const RA = fnSrc('routeAfterLoad');
  assert.match(RA, /refreshRelayOpen\(\);[^\n]*\n\s*refreshPtOpen\(\);/, 'refreshPtOpen 이 refreshRelayOpen 바로 뒤에 없다');
  const RS = fnSrc('renderSummary');
  assert.match(RS, /id="open-album">[^\n]*\n\s*\$\{ptVisible\(\) \? `<button class="summary-help" id="open-pray-topics">📿 나의 기도제목 2027\$\{newBadge\("pt"\)\}<\/button>` : ""\}\n\s*<button class="summary-help" id="open-ranking">/, '첫 화면 단추가 앨범과 순위 사이에 없다');
  assert.match(APP, /\{ title: "매일 기도-묵상", ids: \["open-sermon-chat", "open-meditation", "open-pray-topics"\] \}/, '「매일 기도-묵상」 맨 아래에 open-pray-topics 가 없다(친구 2026-12-22)');
  assert.match(APP, /\{ title: "내 기록", ids: \["open-event-list", "open-album", "open-ranking"\] \}/, '「내 기록」 묶음이 바뀌었다 — open-pray-topics 는 거기 없어야 한다');
  assert.match(APP, /\n  "open-pray-topics": "bookmark",/, 'HA_ROW_ICON 에 없다');
  assert.match(APP, /\n  bookmark: "M/, 'HA_ICON 에 bookmark 가 없다');
  assert.match(fnSrc('newestNewFeat'), /if \(k === "pt" && !ptVisible\(\)\) return;/, 'NEW 배지는 문이 열렸을 때만');
  // FEAT_SINCE.pt 는 여는 날 적는다(Task 11) — 있으면 날짜 꼴이어야
  const fsm = /const FEAT_SINCE = \{([\s\S]*?)\n\};/.exec(APP);
  assert.ok(fsm, 'FEAT_SINCE 를 못 찾았다 — 이 검사가 낡았다');
  const since = /\n\s*pt: ("[^"]*")/.exec(fsm[1]);
  if (since) assert.match(since[1], /^"\d{4}-\d{2}-\d{2}"$/, 'FEAT_SINCE.pt 는 날짜(YYYY-MM-DD)');
  const b0 = APP.indexOf('const b = document.getElementById("open-pray-topics");'), b1 = APP.indexOf('const b = document.getElementById("open-duty");', b0);
  assert.ok(b0 > 0 && b1 > b0, '누름 배선이 없다(open-duty 블록 바로 앞이어야 한다)');
  const click = APP.slice(b0, b1);
  assert.ok(click.includes('markFeatSeen("pt");'), 'NEW 배지를 본 것으로 적는다');
  assert.ok(click.includes('logFeature("pray-topics", 1);'), '열기 기록(feature_log pray-topics · item 1)');
  assert.ok(click.includes('loadLazyJs("prayTopics").catch(() => {});'), '확인 번호 문을 묻는 동안 화면 코드를 함께 받는다');
  assert.ok(click.includes('lifeEnter(() => withLazyJs("prayTopics", () => {') && click.includes('if (typeof renderPtHome === "function") renderPtHome();') && click.includes('appAlert('), '확인 번호 문 · 지연 · typeof · 못 불러오면 한 줄');
  assert.ok(!click.includes('lazyJsSoon'), '미리 받지 않는다 — 누를 때만(개인 기록 화면)');
  const m = /function refreshPtOpen\(\) \{[\s\S]*?\n\}/.exec(APP);
  assert.ok(m && /d\.value === "on" \|\| d\.value === "test"/.test(m[0]) && /renderSummary\(\);/.test(m[0]), 'refreshPtOpen — on/test 만 담고, 값이 바뀌었고 첫 화면이면 다시 그린다');
  assert.ok(!/js\/pray-topics\.js/.test(read('index.html')), 'index.html 이 지연 파일을 처음부터 받는다 — 지연이어야 한다(docs/notes/lazy-load.md)');
  // js/pray-topics.js 의 화면 함수는 app.js 가 typeof 로만 부른다(첫 화면에서는 아직 없다)
  const code = codeOnly(APP).split('\n');
  for (const nm of ['renderPtHome'])
    for (const l of code) if (wordRe(nm).test(l) && !l.includes('fn: "' + nm + '"'))
      assert.ok(l.includes('typeof ' + nm + ' === "function"'), nm + ' — typeof 로 지키지 않았다: ' + l.trim());
});

// 문 — ptCached · refreshPtOpen · ptVisible 을 떼어 가짜 저장소 · 가짜 api 로
function gateCtx(stored, tester, home) {
  const ls = memStore(stored === undefined ? {} : { 'prayerTopicsOpen:v1': stored });
  const ctx = { localStorage: ls, ministryTesterCached: () => tester, renders: 0,
    document: { querySelector: (s) => (home && s === '.todo-go' ? {} : null) } };   // 첫 화면이 떠 있나(refreshPtOpen 이 본다)
  ctx.renderSummary = () => { ctx.renders++; };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(constLine('PT_KEY') + '\n' + fnSrc('ptCached') + '\n' + fnSrc('refreshPtOpen') + '\n' + fnSrc('ptVisible'), ctx);
  return { ctx, ls };
}

test('② 문 — "on" 모두 · "test" 🧪 시험 참여자만 · 그 밖(빈 값 · 없음 · 문자열 "true" · 모르는 값 · 막힌 저장소)은 닫힘', () => {
  const vis = (stored, tester) => gateCtx(stored, tester).ctx.ptVisible();
  assert.equal(vis('on', false), true);
  assert.equal(vis('test', true), true);
  assert.equal(vis('test', false), false, '시험 참여자가 아니면 닫힘');
  for (const v of [undefined, '', 'true', 'ON', 'open', '1']) assert.equal(vis(v, true), false, String(v) + ' — 닫힘이어야');
  const { ctx } = gateCtx('on', true);
  ctx.localStorage.getItem = () => { throw new Error('blocked'); };
  assert.equal(ctx.ptVisible(), false, '저장소가 막혔으면(모름) 닫힘');
});

test('② refreshPtOpen — "on"/"test" 만 담는다 · 못 받으면 캐시 그대로 · 값이 바뀌었고 첫 화면이면 그 자리에서 다시 그린다', async () => {
  const run = async (stored, reply, home) => {
    const { ctx, ls } = gateCtx(stored, false, home);
    ctx.api = { getConfig: (k) => { assert.equal(k, 'prayerTopicsOpen'); return reply(); } };
    ctx.refreshPtOpen();
    await new Promise((r) => setImmediate(r));
    return [ls.map.has('prayerTopicsOpen:v1') ? ls.map.get('prayerTopicsOpen:v1') : null, ctx.renders];
  };
  assert.deepEqual(await run(undefined, () => Promise.resolve({ value: 'test' })), ['test', 0]);
  assert.deepEqual(await run('test', () => Promise.resolve({ value: 'on' })), ['on', 0]);
  assert.deepEqual(await run('on', () => Promise.resolve({ value: 'true' })), ['', 0], '문자열 "true" 는 닫힘');
  assert.deepEqual(await run('on', () => Promise.resolve({ value: null })), ['', 0], '값이 없으면 닫힘');
  assert.deepEqual(await run('on', () => Promise.reject(new Error('net'))), ['on', 0], '못 받으면 캐시를 그대로 둔다');
  // 여는 날 첫 실행 — 캐시가 없던 기기가 첫 화면을 그린 뒤 "on" 을 받았다 → 그 자리에서 다시 그린다(refreshRelayOpen 과 같은 꼴)
  assert.deepEqual(await run(undefined, () => Promise.resolve({ value: 'on' }), true), ['on', 1], '값이 바뀌었고 첫 화면이면 다시 그린다');
  assert.deepEqual(await run('on', () => Promise.resolve({ value: 'on' }), true), ['on', 0], '값이 그대로면 다시 그리지 않는다');
  assert.deepEqual(await run('on', () => Promise.resolve({ value: '' }), true), ['', 1], '닫힐 때도 첫 화면이면 다시 그린다(단추를 걷는다)');
});

test('③ js/api.js — 기도제목 메서드 넷(액션 이름 · body 칸 = 계획서 이름표 · 정해 둔 칸만 싣는다)', () => {
  const s = API.indexOf('const api = {'), e = API.indexOf('\n};', s);
  assert.ok(s >= 0 && e > s, 'api 객체를 못 찾았다 — 이 검사가 낡았다');
  const api = vm.runInNewContext('(' + API.slice(s + 'const api = '.length, e + 2) + ')', { supaCall: (a, p) => [a, p] });
  const C = (x) => J(x);   // undefined 칸은 JSON 에서 빠진다(fetch 본문과 같다)
  assert.deepEqual(C(api.ptList('u1')), ['ptList', { user_id: 'u1' }]);
  assert.deepEqual(C(api.ptSave('u1', 'add', { title: '평안', note: '메모' })), ['ptSave', { user_id: 'u1', op: 'add', title: '평안', note: '메모' }]);
  assert.deepEqual(C(api.ptSave('u1', 'edit', { id: 'p1', title: '새 제목', note: '' })), ['ptSave', { user_id: 'u1', op: 'edit', id: 'p1', title: '새 제목', note: '' }], '빈 메모("")는 그대로 싣는다 — 서버가 지운다');
  assert.deepEqual(C(api.ptSave('u1', 'answer', { id: 'p1', answerNote: '감사' })), ['ptSave', { user_id: 'u1', op: 'answer', id: 'p1', answerNote: '감사' }]);
  assert.deepEqual(C(api.ptSave('u1', 'reopen', { id: 'p1' })), ['ptSave', { user_id: 'u1', op: 'reopen', id: 'p1' }]);
  assert.deepEqual(C(api.ptSave('u1', 'reopen')), ['ptSave', { user_id: 'u1', op: 'reopen' }], 'f 없이도 던지지 않는다');
  assert.deepEqual(C(api.ptSave('u1', 'add', { title: 't', user_id: 'evil', status: 'answered', days: 99 })), ['ptSave', { user_id: 'u1', op: 'add', title: 't' }], '정해 둔 칸(id · title · note · answerNote)만 싣는다');
  assert.deepEqual(C(api.ptDelete('u1', 'p1')), ['ptDelete', { user_id: 'u1', id: 'p1' }]);
  assert.deepEqual(C(api.ptDay('u1', 'p1', true)), ['ptDay', { user_id: 'u1', id: 'p1', on: true }], '메모를 안 주면 칸 없이(서버가 옛 메모를 그대로 둔다)');
  assert.deepEqual(C(api.ptDay('u1', 'p1', true, '')), ['ptDay', { user_id: 'u1', id: 'p1', on: true, note: '' }], '빈 글("")은 싣는다 — 메모만 지운다');
  assert.deepEqual(C(api.ptDay('u1', 'p1', false)), ['ptDay', { user_id: 'u1', id: 'p1', on: false }]);
  assert.deepEqual(C(api.ptDay('u1', 'p1', 'true')), ['ptDay', { user_id: 'u1', id: 'p1', on: false }], 'on 은 true 일 때만 참(그 밖은 취소 쪽 — 뜻밖의 기록을 안 만든다)');
});

// ── 여기부터 Task 7 ──────────────────────────────────────────────────────────
// ── Task 7 · js/pray-topics.js 순수 함수 ───────────────────────────────────
let _pt = null;
function pt() {   // js/pray-topics.js 의 표식 사이를 한 번만 떼어 vm 에(화면 코드는 그 아래라 들어오지 않는다)
  if (_pt) return _pt;
  const src = read('js', 'pray-topics.js');
  const a = src.indexOf('// ── 나의 기도제목 순수 함수 (여기부터) ──'), b = src.indexOf('// ── 나의 기도제목 순수 함수 (여기까지) ──');
  assert.ok(a >= 0 && b > a, 'js/pray-topics.js 순수 구간 표식을 못 찾았다');
  const ctx = {}; vm.createContext(ctx); vm.runInContext(src.slice(a, b), ctx);
  _pt = ctx;
  return ctx;
}
// 서버 pray-topics.ts 의 순수 구간(Task 3) — export 를 떼고 vm 에(tests/pt-api.test.cjs 와 같은 꼴)
let _srv = null;
function srv() {
  if (_srv) return _srv;
  const SRC = read('supabase', 'functions', 'api', 'pray-topics.ts');
  const s = SRC.indexOf('// ── 나의 기도제목 — 순수 함수 (여기부터) ──'), e = SRC.indexOf('// ── 나의 기도제목 — 순수 함수 (여기까지) ──');
  assert.ok(s >= 0 && e > s, 'pray-topics.ts 순수 구간 표식을 못 찾았다(Task 3 이 먼저다)');
  _srv = vm.runInContext(SRC.slice(s, e).replace(/^export /gm, '') + '\n;({ PT_LIMITS })', vm.createContext({}));
  return _srv;
}
const EVIL = '<img src=x onerror=alert(1)>"\'&';
const EVIL_ESC = '&lt;img src=x onerror=alert(1)&gt;&quot;&#39;&amp;';
const ERR_CODES = ['closed', 'no-user', 'guardian', 'pin-needed', 'pin-locked', 'bad-op', 'bad-title', 'bad-note', 'limit', 'limit-total', 'not-found', 'not-praying', 'db'];

test('④ ptEsc · 상한 숫자(서버 PT_LIMITS 와 같다) · 오류 말 열셋(존댓말 · 「요.」로 끝) · 모르는 코드는 기본 말', () => {
  const c = pt(), DEF = '잠시 뒤 다시 해 주세요.';
  assert.equal(c.ptEsc(EVIL), EVIL_ESC);
  assert.deepEqual([c.ptEsc(null), c.ptEsc(undefined), c.ptEsc(0)], ['', '', '0']);
  assert.deepEqual(J(c.PT_LIMITS), J(srv().PT_LIMITS), '화면의 상한 숫자는 서버 PT_LIMITS 와 같다(지키는 것은 서버 · 여기는 입력 칸 길이와 말)');
  assert.equal(ERR_CODES.length, 13);
  for (const code of ERR_CODES) {
    const m = c.ptErrMsg(code);
    assert.ok(typeof m === 'string' && m && m !== DEF, code + ' — 기본 말이다');
    assert.match(m, /요\.$/, code + ' — 「요.」로 끝나지 않는다');
    assert.doesNotMatch(m, /undefined|NaN|null/, code);
  }
  const L = srv().PT_LIMITS;
  assert.ok(c.ptErrMsg('limit').includes(L.active + '개'), 'limit');
  assert.ok(c.ptErrMsg('limit-total').includes(L.total + '개'), 'limit-total');
  assert.ok(c.ptErrMsg('bad-title').includes(L.title + '자'), 'bad-title');
  for (const x of ['x', '', null, undefined, 'constructor', '__proto__', 'toString']) assert.equal(c.ptErrMsg(x), DEF, String(x));
  const e1 = new Error('limit'); e1.data = { error: 'limit' };
  assert.equal(c.ptErrMsg(e1), c.ptErrMsg('limit'), 'supaCall 이 던진 Error(e.data.error)');
  assert.equal(c.ptErrMsg(new Error('limit-total')), c.ptErrMsg('limit-total'), 'e.message = 코드');
  assert.equal(c.ptErrMsg(new Error('HTTP 500')), DEF);
  assert.deepEqual([c.ptCode(e1), c.ptCode(new Error('x')), c.ptCode(null), c.ptCode({ data: { error: 5 } })], ['limit', '', '', '']);
});

test('④ ptWeekLabels · ptMdText — 서버가 준 오늘로만 센다(맨 끝 = 오늘 · 윤일을 건너도)', () => {
  const c = pt();
  assert.deepEqual(J(c.ptWeekLabels('2027-01-06')), ['목', '금', '토', '일', '월', '화', '수']);
  assert.deepEqual(J(c.ptWeekLabels('2027-01-03')), ['월', '화', '수', '목', '금', '토', '일']);
  assert.deepEqual(J(c.ptWeekLabels('2028-03-01')), ['목', '금', '토', '일', '월', '화', '수'], '2028-02-29 를 건넌다');
  for (const bad of ['', null, undefined, '2027-1-6', 'x']) assert.deepEqual(J(c.ptWeekLabels(bad)), ['', '', '', '', '', '', ''], String(bad));
  assert.deepEqual([c.ptMdText('2027-01-05'), c.ptMdText('2027-01-05T03:00:00Z'), c.ptMdText('2027-12-31'), c.ptMdText(''), c.ptMdText(null), c.ptMdText('x')], ['1/5', '1/5', '12/31', '', '', '']);
});

test('④ ptSplit · ptSummary · ptSumHtml — 기도 중은 서버 차례 · 응답받은 기도는 응답일이 가까운 것부터 · 오늘 요약은 기도 중만 센다', () => {
  const c = pt();
  const T = (id, status, at, done) => ({ id, status, answeredAt: at || null, todayDone: done === true });
  const list = [T('a', 'praying', null, true), T('b', 'answered', '2027-02-01', true), T('c', 'praying'), T('d', 'answered', '2027-03-01'), null, T('e', 'answered', '2027-03-01'), T('f', 'answered', '2027-01-15'), T('g', 'praying', null, true), { id: 'h', status: 'praying', todayDone: 'true' }];
  const s = J(c.ptSplit(list));
  assert.deepEqual(s.praying.map((t) => t.id), ['a', 'c', 'g', 'h']);
  assert.deepEqual(s.answered.map((t) => t.id), ['d', 'e', 'b', 'f'], '응답받은 날이 가까운 것부터 · 같은 날은 서버 차례');
  assert.deepEqual(J(c.ptSplit(null)), { praying: [], answered: [] });
  assert.deepEqual(J(c.ptSummary(list)), { done: 2, total: 4 }, '응답받은 기도(b)는 안 센다 · 「true」 글자는 참이 아니다');
  assert.match(c.ptSumHtml({ done: 0, total: 0 }), /기도제목을 적어 보세요/);
  assert.ok(c.ptSumHtml({ done: 2, total: 3 }).includes('<b>2/3</b>') && !c.ptSumHtml({ done: 2, total: 3 }).includes('pt-sum-ok'));
  assert.ok(c.ptSumHtml({ done: 3, total: 3 }).includes('pt-sum-ok') && c.ptSumHtml({ done: 3, total: 3 }).includes('오늘 모두 기도하셨어요'));
  assert.ok(!/undefined|NaN/.test(c.ptSumHtml(undefined)));
});

const T1 = () => ({ id: 'i"d', title: EVIL, note: EVIL, status: 'praying', answeredAt: null, answerNote: '', days: 3, week: [true, false, true, false, true, false, true], todayDone: true, todayNote: EVIL });

test('⑤ 카드 · 응답받은 카드 · 칸 — 서버 글자는 막아서 그린다 · 숫자는 틀 안에서만', () => {
  const c = pt(), t = T1(), labels = c.ptWeekLabels('2027-01-06');
  const card = c.ptCardHtml(t, labels);
  assert.ok(!card.includes('<img'), '서버 글자가 그대로 들어갔다');
  assert.ok((card.split(EVIL_ESC).length - 1) >= 3, '제목 · 메모 · 오늘 메모가 막혀 들어간다');
  assert.ok(card.includes('data-id="i&quot;d"'));
  assert.ok(card.includes('기도한 날 <b>3일</b>') && card.includes('✓ 오늘 기도했어요') && card.includes('aria-pressed="true"') && card.includes('메모 고치기'));
  const off = c.ptCardHtml(Object.assign(T1(), { todayDone: false, todayNote: '', days: 0 }), labels);
  assert.ok(off.includes('aria-pressed="false"') && off.includes('>오늘 기도했어요<') && off.includes('한 줄 메모') && !off.includes('pt-tnote'), '오늘 아직 안 한 카드');
  const bad = c.ptCardHtml({ id: 'x', title: 't', note: '', week: null, days: 'abc', todayDone: false }, null);
  assert.ok(!/undefined|NaN|null/.test(bad), '꼴이 틀린 줄에도 낱말이 새지 않는다');
  const a = Object.assign(T1(), { status: 'answered', answeredAt: '2027-02-03', answerNote: EVIL, days: 12 });
  const ans = c.ptAnsweredHtml(a);
  assert.ok(!ans.includes('<img') && ans.includes('🙌 2/3 응답받았어요 · 기도한 날 <b>12일</b>') && (ans.split(EVIL_ESC).length - 1) >= 3);
  assert.ok(c.ptAnsweredHtml(Object.assign({}, a, { answeredAt: null })).includes('🙌 응답받았어요'), '날짜가 없어도 말이 된다');
  const ed = c.ptEditHtml(t);
  assert.ok(ed.includes('value="' + EVIL_ESC + '"') && ed.includes('>' + EVIL_ESC + '</textarea>') && !ed.includes('<img'), '고치기 칸');
  assert.ok(ed.includes('maxlength="60"') && ed.includes('maxlength="500"'), '제목 60 · 메모 500');
  const dn = c.ptDayNoteHtml(t);
  assert.ok(dn.includes('value="' + EVIL_ESC + '"') && dn.includes('maxlength="200"') && !dn.includes('저장하면 오늘 기도한 것으로 표시돼요.'), '오늘 메모 칸(이미 한 날 — 안내 없음)');
  const dn2 = c.ptDayNoteHtml(Object.assign(T1(), { todayDone: false }));
  assert.ok(dn2.includes('value=""') && dn2.includes('저장하면 오늘 기도한 것으로 표시돼요.'), '아직 안 한 날 — 칸은 비고 안내가 있다');
  const an = c.ptAnswerHtml(t);
  assert.ok(an.includes('maxlength="300"') && an.includes('「' + EVIL_ESC + '」') && !an.includes('<img'), '응답 칸');
});

test('⑤ 주간 7칸 · 틀 — 칸 일곱 · 오늘 표시 · 읽는 말 · 틀의 칸 id · 입력 길이', () => {
  const c = pt();
  const w = c.ptWeekHtml([true, false, true, false, true, false, true], c.ptWeekLabels('2027-01-06'));
  assert.equal((w.match(/class="pt-d/g) || []).length, 7);
  assert.equal((w.match(/pt-d on/g) || []).length, 4);
  assert.equal((w.match(/ today"/g) || []).length, 1);
  assert.ok(w.includes('aria-label="오늘 기도했어요"') && w.includes('aria-label="6일 전 기도했어요"') && w.includes('aria-label="5일 전 기록이 없어요"'));
  assert.ok(w.includes('<b>목</b>') && w.includes('<b>수</b>'));
  assert.equal((c.ptWeekHtml(null, null).match(/class="pt-d/g) || []).length, 7, '꼴이 틀려도 일곱 칸');
  const f = c.ptFrameHtml();
  for (const id of ['pt-sum', 'pt-say', 'pt-new-title', 'pt-new-note-box', 'pt-new-note', 'pt-n1', 'pt-list', 'pt-done']) assert.ok(f.includes('id="' + id + '"'), id);
  assert.ok(f.includes('maxlength="60"') && f.includes('maxlength="500"') && f.includes('이 기록은 나만 볼 수 있어요.'));
  assert.ok(/id="pt-new-note-box" hidden>/.test(f), '메모 칸은 접어 둔다');
});

test('⑤ data-act — 그리는 단추 열둘과 ptAct 가 받는 이름이 같다', () => {
  const c = pt(), made = new Set();
  const grab = (h) => { for (const m of h.matchAll(/data-act="([a-z-]+)"/g)) made.add(m[1]); };
  const t = T1(), a = Object.assign(T1(), { status: 'answered', answeredAt: '2027-02-03', answerNote: 'x' });
  grab(c.ptCardHtml(t, c.ptWeekLabels('2027-01-06'))); grab(c.ptAnsweredHtml(a)); grab(c.ptEditHtml(t)); grab(c.ptDayNoteHtml(t)); grab(c.ptAnswerHtml(t)); grab(c.ptFrameHtml());
  const m = /\nfunction ptAct\(act, id\) \{[\s\S]*?\n\}/.exec(read('js', 'pray-topics.js'));
  assert.ok(m, 'ptAct 를 못 찾았다');
  const handled = new Set([...m[0].matchAll(/act === '([a-z-]+)'/g)].map((x) => x[1]));
  assert.deepEqual([...made].sort(), [...handled].sort());
  assert.equal(made.size, 12);
});

test('⑥ js/pray-topics.js — 맨 위 이름은 모두 pt · PT_ · renderPt · app.js · 다른 js 와 안 겹침 · 기기에 글을 남기지 않는다', () => {
  const src = read('js', 'pray-topics.js');
  const names = (src.match(/^(?:async )?function [A-Za-z0-9_$]+|^(?:var|let|const|class) [A-Za-z0-9_$]+/gm) || []).map((x) => x.split(' ').pop());
  assert.ok(names.includes('ptEsc') && names.includes('PT_LIMITS') && names.includes('renderPtHome'), '이름을 못 읽었다 — 이 검사가 낡았다');
  assert.deepEqual(names.filter((n) => !/^(pt[A-Z]\w*|PT_[A-Z0-9_]+|renderPt[A-Z]\w*)$/.test(n)), [], '머리글자가 다른 맨 위 이름');
  assert.equal(new Set(names).size, names.length, '같은 이름을 두 번 선언했다');
  const top = (s) => new Set([...s.matchAll(/^(?:var|let|const|function|async function|class)\s+([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]));
  const mine = top(src), dir = path.join(__dirname, '..', 'js');
  const others = ['app.js'].concat(fs.readdirSync(dir).filter((f) => f.endsWith('.js') && f !== 'pray-topics.js').map((f) => 'js/' + f));
  const hit = [];
  for (const f of others) { const t = top(read(...f.split('/'))); for (const n of mine) if (t.has(n)) hit.push(f + ':' + n); }
  assert.deepEqual(hit, [], '다른 파일과 이름이 겹친다(지연 파일은 받는 순간 SyntaxError)');
  // 기기에 글을 남기지 않는다 — 문 캐시를 비우는 한 줄뿐(공용 기기 · 개인 글)
  const store = codeOnly(src).split('\n').filter((l) => /localStorage|sessionStorage|indexedDB|document\.cookie/.test(l));
  assert.equal(store.length, 1, '기기에 쓰는 줄은 하나뿐이어야 한다: ' + store.join(' | '));
  assert.ok(store[0].includes("localStorage.setItem(PT_KEY, '')"), '그 한 줄은 문 캐시를 비우는 줄이다');
});

test('⑦ style.css — 📿 구간 · 필수 선택자 · 새 글자색마다 .dark 짝 · 큰 글씨', () => {
  const CSS = read('style.css');
  const a = CSS.indexOf('/* ── 📿 나의 기도제목 2027 ── */');
  assert.ok(a >= 0, '구간 머리가 없다');
  const e = CSS.indexOf('/* ── 📿 나의 기도제목 2027 (끝) ── */', a);
  assert.ok(e > a, '구간 끝 표지가 없다');
  const sec = CSS.slice(a, e);
  for (const s of ['.pt-wrap', '.pt-h ', '.pt-sum', '.pt-say', '.pt-add', '.pt-field', '.pt-btn', '.pt-card', '.pt-title', '.pt-memo', '.pt-meta', '.pt-week', '.pt-d ', '.pt-inline', '.pt-tnote', '.pt-anote']) assert.ok(sec.includes(s), s + ' 규칙이 없다');
  // 글자색을 쓴 규칙마다 같은 선택자의 .dark 규칙이 있어야 한다(토큰 색은 어두운 모드에서 안 바뀐다 — CLAUDE.md 프론트 체크리스트)
  const missing = [];
  for (const [, sel, body] of sec.matchAll(/^([^{}@\n][^{}\n]*)\{([^}]*)\}/gm)) {
    const s = sel.trim();
    if (/^(\.dark|html|from|to)\b/.test(s)) continue;
    if (!/(^|[;{\s])color:\s*(#|rgba?\(|var\(--(navy|gold|green|error|white)\))/.test(body)) continue;
    for (const one of s.split(',').map((x) => x.trim())) if (!sec.includes('.dark ' + one)) missing.push(one);
  }
  assert.deepEqual(missing, [], '.dark 짝이 없는 글자색');
  for (const s of ['html[data-fs="lg"] .pt-title', 'html[data-fs="xl"] .pt-title', 'html[data-fs="lg"] .pt-field', 'html[data-fs="xl"] .pt-field']) assert.ok(sec.includes(s), s);
  assert.ok(!sec.includes('test-ref-sticky'), '구절 띠에는 아무것도 넣지 않는다(아이폰 앱이 읽는다)');
});

// ── 동작 시험 — js/pray-topics.js 파일 전체를 가짜 api · 가짜 DOM 으로 ──
const tick = () => new Promise((r) => setImmediate(r));
const LIST = (mut) => {
  const r = { ok: true, today: '2027-01-06', limits: { active: 20, total: 300 }, topics: [
    { id: 't1', title: '가정 평안', note: '', status: 'praying', answeredAt: null, answerNote: '', days: 2, week: [false, false, false, false, true, true, false], todayDone: false, todayNote: '' },
    { id: 't2', title: '<건강>', note: '자세히', status: 'praying', answeredAt: null, answerNote: '', days: 5, week: [true, true, true, true, true, true, true], todayDone: true, todayNote: '감사' },
    { id: 't3', title: '취업', note: '', status: 'answered', answeredAt: '2027-01-04', answerNote: '합격했어요', days: 9, week: [false, false, false, false, false, false, false], todayDone: false, todayNote: '' },
  ] };
  if (mut) mut(r);
  return r;
};
function ptEnv(over) {
  const c = {}; vm.createContext(c);
  const els = {}, alerts = [], calls = [];
  const mk = (id) => ({ id, innerHTML: '', textContent: '', value: '', hidden: false, attrs: {}, classList: { toggle() {}, add() {}, remove() {} },
    setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }, addEventListener() {}, focus() {} });
  const wrap = { innerHTML: '', onclick: null, classList: { toggle() {}, add() {}, remove() {} }, contains: () => true };
  c.window = c;
  c.document = { getElementById: (id) => (els[id] = els[id] || mk(id)), querySelector: (q) => (q === '.pt-wrap' ? wrap : null), querySelectorAll: () => [] };
  c.scrollTo = () => {};
  c.loadUser = () => ({ user_id: 'u1' });
  c.homeFabLabel = () => '🏠';
  c.renderSummary = () => { calls.push('summary'); };
  c.renderEntryScreen = () => { calls.push('entry'); };
  c.appAlert = (m) => { alerts.push(m); return Promise.resolve(); };
  c.appConfirm = () => Promise.resolve(c._yes !== false);
  c.localStorage = memStore();
  vm.runInContext('const PT_KEY = "prayerTopicsOpen:v1";', c);
  vm.runInContext(read('js', 'pray-topics.js'), c);   // 맨 위 코드가 DOM 을 건드리면 여기서 던진다
  c.api = Object.assign({ ptList: () => Promise.resolve(LIST()) }, over || {});
  return { c, els, wrap, alerts, calls };
}
function click(env, act, id) {   // 틀 위의 한 곳(w.onclick)으로 들어오는 누름 — 카드 안이면 id 를 준다
  const card = { getAttribute: (k) => (k === 'data-id' ? id : null) };
  const btn = { getAttribute: (k) => (k === 'data-act' ? act : null), closest: (s) => (s === '[data-act]' ? btn : s === '.pt-card' ? (id ? card : null) : null) };
  env.wrap.onclick({ target: btn });
}
const errOf = (code) => { const e = new Error(code); e.data = { error: code }; return e; };

test('⑧ renderPtHome — 목록을 받아 요약 · 기도 중 · 응답받은 기도를 그린다(서버 글자는 막아서) · 로그인 전이면 처음 화면으로', async () => {
  const E = ptEnv();
  E.c.renderPtHome(); await tick();
  assert.match(E.els['pt-sum'].innerHTML, /<b>1\/2<\/b>/);
  assert.equal(E.els['pt-n1'].textContent, '2/20');
  const list = E.els['pt-list'].innerHTML;
  assert.ok(list.includes('data-id="t1"') && list.includes('&lt;건강&gt;') && !list.includes('<건강>'));
  assert.ok(E.els['pt-done'].innerHTML.includes('취업') && E.els['pt-done'].innerHTML.includes('🙌 1/4 응답받았어요'));
  assert.equal(typeof E.wrap.onclick, 'function');
  const N = ptEnv(); N.c.loadUser = () => null;
  N.c.renderPtHome();
  assert.deepEqual(N.calls, ['entry'], '로그인 전에는 서버를 부르지 않는다');
});

test('⑧ 오늘 기도했어요 — 두 번 눌러도 서버는 한 번 · 받은 목록으로 다시 그린다 · 다시 누르면 취소(on:false)', async () => {
  const sent = []; let reply;
  const E = ptEnv({ ptDay: (u, id, on, note) => { sent.push([u, id, on, note]); return new Promise((r) => { reply = r; }); } });
  E.c.renderPtHome(); await tick();
  click(E, 'day', 't1'); click(E, 'day', 't1');
  assert.deepEqual(J(sent), [['u1', 't1', true, null]], '먼저 누른 것이 끝나기 전의 두 번째 누름은 받지 않는다');
  reply(LIST((r) => { r.topics[0].todayDone = true; r.topics[0].days = 3; }));
  await tick();
  assert.match(E.els['pt-sum'].innerHTML, /<b>2\/2<\/b>/);
  assert.ok(E.els['pt-sum'].innerHTML.includes('pt-sum-ok'), '오늘 모두 기도하셨어요');
  assert.equal(E.els['pt-say'].textContent, '오늘 기도하셨어요. 🙏');
  click(E, 'day', 't1');
  assert.deepEqual(J(sent[1]), ['u1', 't1', false, null], '오늘 이미 했으면 누름 = 취소');
});

test('⑧ 기도제목 더하기 — 빈 제목은 보내지 않는다 · 보내면 ptSave(add) · 성공하면 칸을 비우고 한 줄 알림', async () => {
  const sent = [];
  const E = ptEnv({ ptSave: (u, op, f) => { sent.push([u, op, f]); return Promise.resolve(LIST()); } });
  E.c.renderPtHome(); await tick();
  E.els['pt-new-title'].value = '   ';
  click(E, 'add');
  assert.deepEqual([sent.length, E.alerts.length], [0, 1], '빈 제목은 보내지 않고 알린다');
  E.els['pt-new-title'].value = ' 새 제목 '; E.els['pt-new-note'].value = '메모';
  click(E, 'add'); await tick();
  assert.deepEqual(J(sent), [['u1', 'add', { title: ' 새 제목 ', note: '메모' }]], '글은 그대로 보낸다(다듬는 것은 서버)');
  assert.deepEqual([E.els['pt-new-title'].value, E.els['pt-new-note'].value], ['', '']);
  assert.equal(E.els['pt-say'].textContent, '기도제목을 더했어요. 🙏');
});

test('⑧ 오류 — not-found 는 한 줄 알림 + 목록을 다시 받는다 · closed 는 문 캐시를 비운다 · 통신이 끊기면 기본 말', async () => {
  let lists = 0, mode = 'not-found';
  const E = ptEnv({ ptList: () => { lists++; return Promise.resolve(LIST()); }, ptDay: () => (mode === 'net' ? Promise.reject(new Error('Failed to fetch')) : Promise.reject(errOf(mode))) });
  E.c.renderPtHome(); await tick();
  assert.equal(lists, 1);
  click(E, 'day', 't1'); await tick();
  assert.equal(E.alerts[0], E.c.ptEsc(E.c.ptErrMsg('not-found')));
  assert.equal(lists, 2, '다른 기기에서 지워졌을 수 있다 — 목록을 다시 받는다');
  mode = 'closed'; E.c.localStorage.setItem('prayerTopicsOpen:v1', 'on');
  click(E, 'day', 't1'); await tick();
  assert.equal(E.alerts[1], E.c.ptEsc(E.c.ptErrMsg('closed')));
  assert.equal(E.c.localStorage.getItem('prayerTopicsOpen:v1'), '', '닫혔다는 답이면 문 캐시를 비운다');
  assert.equal(lists, 2, 'closed 는 목록을 다시 받지 않는다');
  mode = 'net';
  click(E, 'day', 't1'); await tick();
  assert.equal(E.alerts[2], '잠시 뒤 다시 해 주세요.');
});

test('⑧ 늦게 온 답 — 화면을 다시 열었으면 먼저 부른 목록 답은 버린다', async () => {
  const replies = [];
  const E = ptEnv({ ptList: () => new Promise((r) => { replies.push(r); }) });
  E.c.renderPtHome(); E.c.renderPtHome();
  replies[0](LIST()); await tick();
  assert.equal((E.els['pt-list'] || {}).innerHTML || '', '', '옛 답은 그리지 않는다');
  replies[1](LIST()); await tick();
  assert.ok(E.els['pt-list'].innerHTML.includes('data-id="t1"'));
});

test('⑧ 지우기 · 다시 기도 중으로 — 확인 창에서 취소하면 부르지 않는다 · 확인하면 ptDelete / ptSave(reopen)', async () => {
  const sent = [];
  const E = ptEnv({ ptDelete: (u, id) => { sent.push(['del', u, id]); return Promise.resolve(LIST()); }, ptSave: (u, op, f) => { sent.push(['save', u, op, f]); return Promise.resolve(LIST()); } });
  E.c.renderPtHome(); await tick();
  E.c._yes = false;
  click(E, 'delete', 't1'); click(E, 'reopen', 't3'); await tick();
  assert.deepEqual(sent, [], '취소하면 서버를 부르지 않는다');
  E.c._yes = true;
  click(E, 'delete', 't1'); await tick();
  click(E, 'reopen', 't3'); await tick();
  assert.deepEqual(J(sent), [['del', 'u1', 't1'], ['save', 'u1', 'reopen', { id: 't3' }]]);
});

test('⑧ 응답받았어요 · 한 줄 메모 — 칸의 글을 그대로 싣는다(서버가 다듬는다) · 메모를 비워 저장하면 note "" 로 메모만 지운다', async () => {
  const sent = [];
  const E = ptEnv({ ptSave: (u, op, f) => { sent.push(['save', op, f]); return Promise.resolve(LIST()); }, ptDay: (u, id, on, note) => { sent.push(['day', id, on, note]); return Promise.resolve(LIST()); } });
  E.c.renderPtHome(); await tick();
  E.els['pt-an'] = { value: '합격했어요' };
  click(E, 'answer-save', 't1'); await tick();
  E.els['pt-dn'] = { value: '' };
  click(E, 'daynote-save', 't2'); await tick();
  E.els['pt-et'] = { value: '새 제목' }; E.els['pt-en'] = { value: '' };
  click(E, 'edit-save', 't2'); await tick();
  assert.deepEqual(J(sent), [['save', 'answer', { id: 't1', answerNote: '합격했어요' }], ['day', 't2', true, ''], ['save', 'edit', { id: 't2', title: '새 제목', note: '' }]]);
});

test('⑧ 한 줄 알림 — 다른 동작을 하면 옛 알림은 지운다(실패해도 남기지 않는다) · 이미 기도한 제목의 메모를 비워 저장하면 「메모를 지웠어요」 · 아직이면 「기록했어요」', async () => {
  const E = ptEnv({ ptSave: () => Promise.resolve(LIST()), ptDay: () => Promise.resolve(LIST()) });
  E.c.renderPtHome(); await tick();
  click(E, 'day', 't1'); await tick();
  assert.equal(E.els['pt-say'].textContent, '오늘 기도하셨어요. 🙏');
  E.els['pt-an'] = { value: '' };
  click(E, 'answer-save', 't1'); await tick();
  assert.equal(E.els['pt-say'].textContent, '', '응답받음은 알림 창이 따로 뜬다 — 옛 한 줄 알림은 남기지 않는다');
  E.els['pt-dn'] = { value: '   ' };
  click(E, 'daynote-save', 't2'); await tick();
  assert.equal(E.els['pt-say'].textContent, '메모를 지웠어요.', 't2 는 오늘 이미 기도했다 — 메모만 지운 것');
  E.els['pt-dn'] = { value: '' };
  click(E, 'daynote-save', 't1'); await tick();
  assert.equal(E.els['pt-say'].textContent, '오늘 기도를 기록했어요. 🙏', 't1 은 오늘 아직이었다 — 비워 저장해도 오늘 기도한 것으로 표시된다');
  E.c.api.ptDay = () => Promise.reject(errOf('db'));
  click(E, 'day', 't1'); await tick();
  assert.equal(E.els['pt-say'].textContent, '', '실패하면 옛 알림도 남기지 않는다(오류 말은 알림 창으로)');
  assert.equal(E.alerts.length, 2, '응답받음 알림 하나 + 오류 알림 하나');
});
