// 📿 나의 기도제목 2027 — 화면 쪽 시험(2026-12-21 · 12-22 고침 · 설계 docs/superpowers/specs/2026-12-21-prayer-topics-2027-design.md 끝의 「2026-12-22 고침」)
//
//   node --test tests/pt-front.test.cjs
//
// ⚠️ 꾸러미를 쓰지 않는다(node:test·node:assert·node:fs·node:path·node:vm 뿐) — tools/preflight.py 가 배포 앞 그물에 건다.
//
// 무엇을 지키나
//   ① app.js 배선 — 지연 파일 · 문 갱신 · 첫 화면 단추 · 「매일 기도-묵상」 · 줄 아이콘 · 누름(열람 기록 · 확인 번호 문) · typeof
//   ② 문 — "on" 모두 · "test" 🧪 시험 참여자만 · 그 밖(빈 값 · 없음 · 문자열 "true" · 모르는 값 · 막힌 저장소)은 닫힘 · 못 받으면 캐시 그대로 · 바뀌고 첫 화면이면 그 자리에서 다시 그린다
//   ③ js/api.js 메서드 다섯 — 액션 이름 · body 칸 · 엉뚱한 칸은 보내지 않는다 · 기도한 날(ptDay)은 기도제목 번호가 없다
//   ④ js/pray-topics.js 순수 함수 — 상한 숫자 · 분류 여섯(서버 · DB 와 같다) · 오류 말(서버의 오류 코드를 빠짐없이) · 주일(0)부터의 요일 · 날짜 · 나누기 · 분류 거르기
//   ⑤ HTML 조각 — 서버 글자는 막아서 그린다 · 기도한 날 → 주일~토요일 → 오늘 기도했어요 순서 · 입력한 날 · 기도문 · 팝업(분류 · 3줄 · 기도중/응답/지움) · 단추(data-act) 열다섯이 처리와 같다
//   ⑥ 파일 꼴 — 맨 위 이름 · 다른 파일과 안 겹침 · 기기에 글을 남기지 않는다
//   ⑦ style.css — 구간 · 새 글자색마다 .dark 짝 · 큰 글씨 · 팝업은 확인 창보다 아래
//   ⑧ 동작 — 가짜 api · 가짜 DOM 으로 누름 → 서버 부르기 → 다시 그리기 · 팝업 · 오류 · 늦은 답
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
  assert.match(RS, /id="open-album">[^\n]*\n\s*\$\{ptVisible\(\) \? `<button class="summary-help" id="open-pray-topics">📿 나의 기도노트\$\{newBadge\("pt"\)\}<\/button>` : ""\}\n\s*<button class="summary-help" id="open-ranking">/, '첫 화면 단추가 앨범과 순위 사이에 없다');
  assert.match(APP, /\{ title: "매일 기도-묵상", ids: \["open-pray-topics", "open-sermon-chat", "open-meditation"\] \}/, '「매일 기도-묵상」 맨 앞에 open-pray-topics 가 없다(친구 2026-12-22 「매일 기도-묵상에 기도노트 옮겨주세요 · 첫번째로」)');
  assert.doesNotMatch(APP, /const HA_NEWS = \[[^\]]*"open-pray-topics"/, '「새 소식」에는 open-pray-topics 가 없어야 한다(같은 날 「매일 기도-묵상」 맨 앞으로 옮겼다 — 두 묶음에 있으면 앞 묶음이 빈 줄로 남는다)');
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
  assert.ok(APP.slice(b0, b1).includes('if (b) b.addEventListener("click", openPrayTopics);'), '누름은 openPrayTopics 한 길로(안내 팝업의 「지금 적기」와 같은 길 · 2026-12-24)');
  const click = fnSrc('openPrayTopics');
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

test('③ js/api.js — 기도제목 메서드 다섯(액션 이름 · body 칸 · 정해 둔 칸만 싣는다 · 하루 한 줄은 기도제목 번호가 없다)', () => {
  const s = API.indexOf('const api = {'), e = API.indexOf('\n};', s);
  assert.ok(s >= 0 && e > s, 'api 객체를 못 찾았다 — 이 검사가 낡았다');
  const api = vm.runInNewContext('(' + API.slice(s + 'const api = '.length, e + 2) + ')', { supaCall: (a, p) => [a, p] });
  const C = (x) => J(x);   // undefined 칸은 JSON 에서 빠진다(fetch 본문과 같다)
  assert.deepEqual(C(api.ptList('u1')), ['ptList', { user_id: 'u1' }]);
  assert.deepEqual(C(api.ptSave('u1', 'add', { title: '평안', note: '메모', category: 'family' })), ['ptSave', { user_id: 'u1', op: 'add', title: '평안', note: '메모', category: 'family' }]);
  assert.deepEqual(C(api.ptSave('u1', 'edit', { id: 'p1', title: '새 제목', note: '', category: 'church', status: 'answered', answerNote: '감사' })),
    ['ptSave', { user_id: 'u1', op: 'edit', id: 'p1', title: '새 제목', note: '', category: 'church', status: 'answered', answerNote: '감사' }], '빈 메모("")는 그대로 싣는다 — 서버가 지운다');
  assert.deepEqual(C(api.ptSave('u1', 'edit', { id: 'p1', title: 't' })), ['ptSave', { user_id: 'u1', op: 'edit', id: 'p1', title: 't' }], '안 준 칸(분류 · 상태 · 감사 메모)은 싣지 않는다 — 서버가 그대로 둔다');
  assert.deepEqual(C(api.ptSave('u1', 'edit')), ['ptSave', { user_id: 'u1', op: 'edit' }], 'f 없이도 던지지 않는다');
  assert.deepEqual(C(api.ptSave('u1', 'add', { title: 't', user_id: 'evil', days: 99, week: [1] })), ['ptSave', { user_id: 'u1', op: 'add', title: 't' }], '정해 둔 칸(id · title · note · category · status · answerNote)만 싣는다');
  assert.deepEqual(C(api.ptDelete('u1', 'p1')), ['ptDelete', { user_id: 'u1', id: 'p1' }]);
  assert.deepEqual(C(api.ptDay('u1', true)), ['ptDay', { user_id: 'u1', on: true }], '메모를 안 주면 칸 없이(서버가 옛 메모를 그대로 둔다) · 기도제목 번호는 없다');
  assert.deepEqual(C(api.ptDay('u1', true, '')), ['ptDay', { user_id: 'u1', on: true, note: '' }], '빈 글("")은 싣는다 — 메모만 지운다');
  assert.deepEqual(C(api.ptDay('u1', false)), ['ptDay', { user_id: 'u1', on: false }]);
  assert.deepEqual(C(api.ptDay('u1', 'true')), ['ptDay', { user_id: 'u1', on: false }], 'on 은 true 일 때만 참(그 밖은 취소 쪽 — 뜻밖의 기록을 안 만든다)');
  assert.deepEqual(C(api.ptPrayer('u1', 'make')), ['ptPrayer', { user_id: 'u1', op: 'make' }]);
  assert.deepEqual(C(api.ptPrayer('u1', 'delete')), ['ptPrayer', { user_id: 'u1', op: 'delete' }]);
});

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
// 서버 pray-topics.ts 의 순수 구간 — export 를 떼고 vm 에(tests/pt-api.test.cjs 와 같은 꼴)
let _srv = null;
function srv() {
  if (_srv) return _srv;
  const SRC = read('supabase', 'functions', 'api', 'pray-topics.ts');
  const s = SRC.indexOf('// ── 나의 기도제목 — 순수 함수 (여기부터) ──'), e = SRC.indexOf('// ── 나의 기도제목 — 순수 함수 (여기까지) ──');
  assert.ok(s >= 0 && e > s, 'pray-topics.ts 순수 구간 표식을 못 찾았다');
  _srv = vm.runInContext(SRC.slice(s, e).replace(/^export /gm, '') + '\n;({ PT_LIMITS, PT_CATEGORIES, PT_CATEGORY_LABELS })', vm.createContext({}));
  _srv.codes = [...new Set([...SRC.matchAll(/error: "([a-z-]+)"/g)].map((m) => m[1]))];   // 서버가 돌려주는 오류 코드 전부
  return _srv;
}
const EVIL = '<img src=x onerror=alert(1)>"\'&';
const EVIL_ESC = '&lt;img src=x onerror=alert(1)&gt;&quot;&#39;&amp;';
const ERR_CODES = ['closed', 'no-user', 'guardian', 'pin-needed', 'pin-locked', 'bad-op', 'bad-title', 'bad-note', 'bad-category', 'limit', 'limit-total', 'not-found', 'no-topics', 'unchanged', 'limit-day', 'ai-failed', 'bad-body', 'no-prayer', 'db'];

test('④ ptEsc · 상한 숫자 · 분류(서버 · DB 와 같다) · 오류 말 열아홉(존댓말 · 「요.」로 끝) · 서버의 오류 코드를 빠짐없이 안다', () => {
  const c = pt(), DEF = '잠시 뒤 다시 해 주세요.';
  assert.equal(c.ptEsc(EVIL), EVIL_ESC);
  assert.deepEqual([c.ptEsc(null), c.ptEsc(undefined), c.ptEsc(0)], ['', '', '0']);
  assert.deepEqual(J(c.PT_LIMITS), J(srv().PT_LIMITS), '화면의 상한 숫자는 서버 PT_LIMITS 와 같다(지키는 것은 서버 · 여기는 입력 칸 길이와 말)');
  assert.deepEqual(J(c.PT_CATS), J(srv().PT_CATEGORIES), '분류 코드는 화면 · 서버 · DB CHECK 가 같다(세 곳)');
  assert.deepEqual(J(c.PT_CAT_LABELS), J(srv().PT_CATEGORY_LABELS), '분류 이름');
  assert.deepEqual(Object.values(J(c.PT_CAT_LABELS)), ['나의 기도', '교회', '선교', '가족', '친구', '직장/학교', '기타'], '친구가 정한 여섯(2026-12-22)');
  assert.deepEqual(J(c.PT_DOW), ['주일', '월', '화', '수', '목', '금', '토'], '요일은 주일(일) ~ 토요일로 통일(친구 2026-12-22)');
  assert.deepEqual(J(c.PT_STATUS_LABELS), { praying: '기도중', answered: '응답', delete: '지움' });
  assert.equal(ERR_CODES.length, 19);
  assert.deepEqual(Object.keys(J(c.PT_ERR)).sort(), ERR_CODES.slice().sort(), '오류 말 표의 코드가 이 시험의 목록과 같다');
  for (const code of ERR_CODES) {
    const m = c.ptErrMsg(code);
    assert.ok(typeof m === 'string' && m && m !== DEF, code + ' — 기본 말이다');
    assert.match(m, /요\.$/, code + ' — 「요.」로 끝나지 않는다');
    assert.doesNotMatch(m, /undefined|NaN|null/, code);
  }
  const miss = srv().codes.filter((x) => !ERR_CODES.includes(x));
  assert.deepEqual(miss, [], '서버가 돌려주는 오류 코드를 화면이 모른다(기본 말로 뭉개진다): ' + miss.join(', '));
  const L = srv().PT_LIMITS;
  assert.ok(c.ptErrMsg('limit').includes(L.active + '개'), 'limit');
  assert.ok(c.ptErrMsg('limit-total').includes(L.total + '개'), 'limit-total');
  assert.ok(c.ptErrMsg('bad-title').includes(L.title + '자'), 'bad-title');
  assert.ok(c.ptErrMsg('limit-day').includes('내일'), 'limit-day');
  assert.doesNotMatch(c.ptErrMsg('ai-failed'), /횟수/, 'ai-failed — 횟수를 돌려줬다고 약속하지 않는다(돌려주기가 실패하면 쓴 채로 남는다 — 사실이 아닐 수 있다)');
  for (const x of ['x', '', null, undefined, 'constructor', '__proto__', 'toString']) assert.equal(c.ptErrMsg(x), DEF, String(x));
  const e1 = new Error('limit'); e1.data = { error: 'limit' };
  assert.equal(c.ptErrMsg(e1), c.ptErrMsg('limit'), 'supaCall 이 던진 Error(e.data.error)');
  assert.equal(c.ptErrMsg(new Error('limit-total')), c.ptErrMsg('limit-total'), 'e.message = 코드');
  assert.equal(c.ptErrMsg(new Error('HTTP 500')), DEF);
  assert.deepEqual([c.ptCode(e1), c.ptCode(new Error('x')), c.ptCode(null), c.ptCode({ data: { error: 5 } })], ['limit', '', '', '']);
});

test('④ ptDateText · ptDowIndex · ptDayName · ptShort — 서버가 준 오늘로만 센다(주일 = 0) · 날짜는 YYYY.MM.DD', () => {
  const c = pt();
  assert.deepEqual([c.ptDateText('2027-01-05'), c.ptDateText('2027-01-05T03:00:00Z'), c.ptDateText('2027-12-31'), c.ptDateText(''), c.ptDateText(null), c.ptDateText('x'), c.ptDateText('2027-1-5')], ['2027.01.05', '2027.01.05', '2027.12.31', '', '', '', '']);
  assert.deepEqual(['2027-01-10', '2027-01-11', '2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15', '2027-01-16', '2027-01-17'].map((d) => c.ptDowIndex(d)), [0, 1, 2, 3, 4, 5, 6, 0], '일요일(주일)이 0 · 토요일이 6 · 다음 주일은 다시 0');
  assert.equal(c.ptDowIndex('2028-02-29'), 2, '윤일(화요일)');
  for (const bad of ['', null, undefined, '2027-1-6', 'x', '2027-01-10T00:00:00Z']) assert.equal(c.ptDowIndex(bad), -1, String(bad));
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map((i) => c.ptDayName(i)), ['주일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일']);
  assert.equal(c.ptShort('  가  나\n다 ', 30), '가 나 다');
  assert.equal(c.ptShort('가'.repeat(40), 30), '가'.repeat(30) + '…');
  assert.equal(c.ptShort('🙏'.repeat(31), 30), '🙏'.repeat(30) + '…', '이모지 하나도 한 글자로 센다');
  assert.equal(c.ptShort(null, 30), '');
});

test('④ ptSplit — 기도 중은 서버 차례 · 응답받은 기도는 응답일이 가까운 것부터 · 분류로 고른다(모르는 분류는 「나의 기도」)', () => {
  const c = pt();
  const T = (id, status, at, cat) => ({ id, status, answeredAt: at || null, category: cat });
  const list = [T('a', 'praying', null, 'me'), T('b', 'answered', '2027-02-01', 'family'), T('c', 'praying', null, 'family'), T('d', 'answered', '2027-03-01', 'me'), null,
    T('e', 'answered', '2027-03-01', 'family'), T('f', 'answered', '2027-01-15', 'me'), T('g', 'praying', null, 'zzz'), { id: 'h', status: 'praying' }];
  const ids = (x) => x.map((t) => t.id);
  const all = J(c.ptSplit(list));
  assert.deepEqual(ids(all.praying), ['a', 'c', 'g', 'h']);
  assert.deepEqual(ids(all.answered), ['d', 'e', 'b', 'f'], '응답받은 날이 가까운 것부터 · 같은 날은 서버 차례');
  assert.deepEqual([ids(J(c.ptSplit(list, 'all')).praying), ids(J(c.ptSplit(list, '')).praying)], [['a', 'c', 'g', 'h'], ['a', 'c', 'g', 'h']]);
  const fam = J(c.ptSplit(list, 'family'));
  assert.deepEqual([ids(fam.praying), ids(fam.answered)], [['c'], ['e', 'b']]);
  const me = J(c.ptSplit(list, 'me'));
  assert.deepEqual([ids(me.praying), ids(me.answered)], [['a', 'g', 'h'], ['d', 'f']], '분류가 없거나 모르는 줄은 「나의 기도」');
  assert.deepEqual(J(c.ptSplit(list, 'church')), { praying: [], answered: [] });
  assert.deepEqual(J(c.ptSplit(null)), { praying: [], answered: [] });
});

test('④ 분류 칩 · 분류로 골라 보기 — 코드는 목록에서만 · 기도제목이 없으면 그리지 않는다 · 고른 것만 눌림', () => {
  const c = pt();
  const chip = c.ptChipHtml('family');
  assert.ok(chip.includes('pt-chip pt-c-family') && chip.includes('>가족<'));
  assert.ok(c.ptChipHtml('zzz').includes('pt-c-me') && c.ptChipHtml(undefined).includes('나의 기도') && c.ptChipHtml('"><img src=x>').includes('pt-c-me'), '모르는 분류는 「나의 기도」 — 서버 글자가 그대로 들어가지 않는다');
  assert.equal(c.ptFilterHtml([], 'all'), '');
  assert.equal(c.ptFilterHtml(null, 'all'), '');
  const f = c.ptFilterHtml([{ id: 'x' }], 'family');
  assert.equal((f.match(/data-act="filter"/g) || []).length, 8, '전체 + 일곱');
  assert.deepEqual([...f.matchAll(/data-cat="([a-z]+)"/g)].map((m) => m[1]), ['all', 'me', 'church', 'mission', 'family', 'friend', 'work', 'etc']);
  assert.deepEqual([...f.matchAll(/>([^<>]+)<\/button>/g)].map((m) => m[1]), ['전체', '나의 기도', '교회', '선교', '가족', '친구', '직장/학교', '기타']);
  assert.equal((f.match(/aria-pressed="true"/g) || []).length, 1);
  assert.ok(/pt-fchip on" data-act="filter" data-cat="family" aria-pressed="true"/.test(f), '고른 분류만 눌림');
  assert.ok(/pt-fchip on" data-act="filter" data-cat="all"/.test(c.ptFilterHtml([{ id: 'x' }], 'zzz')), '모르는 분류는 전체');
});

test('⑤ 맨 위 「기도한 날」 — 한 주 일곱 칸(주일 ~ 토요일) · 오늘 표시 · 아직 안 온 날 흐리게 · 기도한 날 → 주간 → 오늘 기도했어요 순서', () => {
  const c = pt();
  const w = c.ptWeekHtml([true, false, true, false, true, false, true], 2);   // 화요일
  assert.equal((w.match(/class="pt-d/g) || []).length, 7);
  assert.equal((w.match(/pt-d on/g) || []).length, 4);
  assert.equal((w.match(/pt-d[^"]* today"/g) || []).length, 1, '오늘은 하나');
  assert.equal((w.match(/pt-d[^"]* future"/g) || []).length, 4, '수 · 목 · 금 · 토는 아직 안 왔다');
  assert.deepEqual([...w.matchAll(/<b>([^<]+)<\/b>/g)].map((m) => m[1]), ['주일', '월', '화', '수', '목', '금', '토'], '맨 앞이 주일');
  assert.ok(w.includes('aria-label="주일 기도했어요"') && w.includes('aria-label="월요일 기록이 없어요"') && w.includes('aria-label="오늘 화요일 기도했어요"') && w.includes('aria-label="수요일 아직 오지 않았어요"') && w.includes('aria-label="토요일 기도했어요"'));
  assert.ok(w.includes('aria-label="이번 주 주일부터 토요일까지"'));
  const none = c.ptWeekHtml(null, -1);
  assert.equal((none.match(/class="pt-d/g) || []).length, 7, '꼴이 틀려도 일곱 칸');
  assert.ok(!/ today"| future"/.test(none), '오늘을 모르면 표시도 흐림도 없다');
  const sun = c.ptWeekHtml([false, false, false, false, false, false, false], 0);
  assert.equal((sun.match(/pt-d[^"]* future"/g) || []).length, 6, '주일이면 월 ~ 토가 흐리다');
  // 맨 위 카드
  const done = c.ptDaysHtml({ total: 12, week: [true, true, true, false, false, false, false], todayDone: true, todayNote: EVIL }, '2027-01-12');
  assert.ok(!done.includes('<img'), '서버 글자가 그대로 들어갔다');
  assert.ok(done.includes('기도한 날 <b>12일</b>') && done.includes('이번 주 · 주일(일) ~ 토요일') && done.includes('✓ 오늘 기도했어요') && done.includes('aria-pressed="true"') && !done.includes('메모 고치기') && !done.includes('data-act="daynote"') && !done.includes('pt-tnote') && done.includes('id="pt-day-inline"'), '한 줄 메모는 숨겼다(친구 2026-12-22 · PT_DAYNOTE_ON)');
  const order = ['pt-days-h', 'pt-days-cap', 'class="pt-week"', 'data-act="day"'].map((k) => done.indexOf(k));
  assert.ok(order.every((x) => x >= 0) && order.slice().sort((a, b) => a - b).join() === order.join(), '기도한 날 → 주일~토요일 → 오늘 기도했어요 순서(친구 2026-12-22): ' + order);
  assert.ok(!done.includes('data-id'), '하루 한 줄 — 기도제목마다의 단추가 아니다');
  const off = c.ptDaysHtml({ total: 0, week: [false, false, false, false, false, false, false], todayDone: false, todayNote: '' }, '2027-01-12');
  assert.ok(off.includes('기도한 날 <b>0일</b>') && off.includes('aria-pressed="false"') && off.includes('>오늘 기도했어요<') && !off.includes('한 줄 메모') && !off.includes('pt-tnote'));
  assert.ok(!/undefined|NaN|null/.test(c.ptDaysHtml(null, null)), '꼴이 틀려도 낱말이 새지 않는다');
  const dn = c.ptDayNoteHtml({ todayDone: true, todayNote: EVIL });
  assert.ok(dn.includes('value="' + EVIL_ESC + '"') && dn.includes('maxlength="200"') && dn.includes('id="pt-dn"') && !dn.includes('저장하면 오늘 기도한 것으로 표시돼요.') && !dn.includes('<img'));
  const dn2 = c.ptDayNoteHtml({ todayDone: false, todayNote: '' });
  assert.ok(dn2.includes('value=""') && dn2.includes('저장하면 오늘 기도한 것으로 표시돼요.'));
});

test('⑤ 기도제목 카드 · 응답받은 카드 — 분류 · 입력한 날 · 3줄 제목 · 서버 글자는 막아서 그린다 · 단추는 [고치기] 하나(상태 · 지움은 팝업 안에서)', () => {
  const c = pt();
  const t = { id: 'i"d', title: EVIL + '\n둘째 줄', note: EVIL, category: 'family', status: 'praying', createdAt: '2027-01-03', answeredAt: null, answerNote: '' };
  const card = c.ptCardHtml(t);
  assert.ok(!card.includes('<img'), '서버 글자가 그대로 들어갔다');
  assert.ok((card.split(EVIL_ESC).length - 1) >= 2, '제목 · 메모가 막혀 들어간다');
  assert.ok(card.includes('data-id="i&quot;d"') && card.includes('pt-chip pt-c-family') && card.includes('2027.01.03') && card.includes('\n둘째 줄'), '분류 · 입력한 날 · 줄바꿈');
  assert.deepEqual([...card.matchAll(/data-act="([a-z-]+)"/g)].map((m) => m[1]), ['edit']);
  const bad = c.ptCardHtml({ id: 'x', title: 't' });
  assert.ok(!/undefined|NaN|null/.test(bad) && bad.includes('나의 기도') && !bad.includes('입력한 날'), '꼴이 틀린 줄에도 낱말이 새지 않는다');
  const a = Object.assign({}, t, { status: 'answered', answeredAt: '2027-02-03', answerNote: EVIL });
  const ans = c.ptAnsweredHtml(a);
  assert.ok(!ans.includes('<img') && (ans.split(EVIL_ESC).length - 1) >= 3, '제목 · 메모 · 감사 메모');
  assert.ok(ans.includes('2027.01.03') && ans.includes('🙌 2027.02.03 응답받았어요'), '입력한 날과 응답받은 날을 둘 다 보인다(친구 2026-12-22)');
  assert.ok(c.ptAnsweredHtml(Object.assign({}, a, { answeredAt: null })).includes('🙌 응답받았어요'), '날짜가 없어도 말이 된다');
  assert.deepEqual([...ans.matchAll(/data-act="([a-z-]+)"/g)].map((m) => m[1]), ['edit']);
});

test('⑤ 기도문 — 단추 아래 안내는 서버 이유(reason · left)로만 · 카드는 접어 몇 줄만 · 펼치기 · 지우기 · 서버 글자는 막아서', () => {
  const c = pt();
  const P = (o) => Object.assign({ has: false, body: '', madeAt: null, fresh: false, left: 3, max: 3, canMake: true, reason: '' }, o);
  assert.equal(c.ptPrayerHint(P({ canMake: false, reason: 'no-topics' })), '기도제목에 맞는 기도문을 만들어 드려요.');
  assert.ok(c.ptPrayerHint(P({ has: true, canMake: false, reason: 'fresh', left: 2 })).includes('기도제목이나 상태가 바뀌면 다시 만들 수 있어요'));
  assert.ok(/오늘은 3번 모두 만들었어요\. 내일 다시 만들 수 있어요\./.test(c.ptPrayerHint(P({ has: true, canMake: false, reason: 'limit', left: 0 }))));
  assert.ok(c.ptPrayerHint(P()).includes('기도제목에 맞는 기도문을 만들어 드려요') && c.ptPrayerHint(P()).includes('오늘 3번 더 만들 수 있어요'));
  assert.ok(c.ptPrayerHint(P({ has: true, left: 1 })).includes('기도제목이 바뀌었어요') && c.ptPrayerHint(P({ has: true, left: 1 })).includes('오늘 1번 더 만들 수 있어요'));
  assert.equal(c.ptPrayerHint(null), '');
  // 머리 — 「기도 중 N/20」 · [＋ 새 기도제목] · [📝 기도문 작성](만들 수 있을 때만 켜진다)
  const hOff = c.ptPrayerHtml(P({ canMake: false, reason: 'fresh' }), false), hOn = c.ptPrayerHtml(P(), false);
  const hd = c.ptHeadHtml(2, P());
  assert.ok(hd.includes('기도 중 <span id="pt-n1">2개</span>') && !hd.includes('한도') && c.ptHeadHtml(18, null).includes('(한도 20개)') && hd.includes('data-act="add-open"') && !hd.includes('prayer-make'), '머리에는 기도문 단추가 없다(친구 2026-12-22 — 기도문 위로)');
  assert.ok(hOff.includes('data-act="prayer-make"') && hOff.includes('📝 기도문 작성') && hOff.indexOf('prayer-make') < hOff.indexOf('id="pt-hint"'), '단추가 기도문 영역 맨 위');
  assert.ok(/id="pt-make"[^>]* disabled>/.test(hOff) && !/id="pt-make"[^>]* disabled>/.test(hOn), '버튼은 canMake 일 때만 켜진다');
  assert.ok(/aria-describedby="pt-hint"/.test(hOff), '왜 꺼졌는지는 안내 줄이 읽어 준다');
  assert.ok(/id="pt-make"[^>]* disabled>/.test(c.ptPrayerHtml(null, false)), '모르면 꺼 둔다');
  // 카드
  const body = EVIL + '\n\n둘째 단락';
  const p = P({ has: true, body, madeAt: '2027-01-10', canMake: false, reason: 'fresh', left: 2 });
  const closed = c.ptPrayerHtml(p, false), open = c.ptPrayerHtml(p, true);
  assert.ok(!closed.includes('<img') && closed.includes(EVIL_ESC) && closed.includes('2027.01.10 만듦') && closed.includes('🙏 나의 기도문'));
  assert.ok(!/clamp/.test(closed) && !/clamp/.test(open) && !closed.includes('접기') && !closed.includes('펼쳐 읽기'), '접기 · 펼치기는 없다(친구 2026-12-22)');
  assert.deepEqual([...closed.matchAll(/data-act="([a-z-]+)"/g)].map((m) => m[1]), ['prayer-make', 'prayer-edit', 'prayer-delete', 'prayer-image', 'prayer-share', 'prayer-read'], '차례: 고치기 · 지우기 · 그림으로 보내기 · 글로 보내기');
  assert.ok(closed.includes('id="pt-hint"'), '안내 줄도 같이 그린다');
  const none = c.ptPrayerHtml(P({ canMake: false, reason: 'no-topics' }), false);
  assert.ok(none.includes('id="pt-hint"') && !none.includes('pt-prayer"'), '기도문이 없으면 안내 한 줄만');
  assert.ok(!c.ptPrayerHtml(P({ has: true, body: '' }), false).includes('pt-prayer"'), '글이 비었으면 카드를 안 그린다');
});

test('⑤ 팝업 — 분류 여섯 · 3줄 제목 · (고치기) 기도 상태 기도중 / 응답 / 지움 · 응답이면 감사 메모 · 지움이면 경고 · 서버 글자는 막아서', () => {
  const c = pt();
  const M = (o) => Object.assign({ mode: 'add', title: '', note: '', category: 'me', status: 'praying', origStatus: 'praying', answerNote: '', noteOpen: false }, o);
  const add = c.ptModalHtml(M({ category: 'friend' }));
  assert.ok(add.includes('role="dialog"') && add.includes('aria-modal="true"') && add.includes('새 기도제목') && add.includes('>더하기<'));
  assert.deepEqual([...add.matchAll(/data-act="m-cat" data-cat="([a-z]+)" aria-pressed="(true|false)"/g)].map((m) => m[1] + ':' + m[2]), ['me:false', 'church:false', 'mission:false', 'family:false', 'friend:true', 'work:false', 'etc:false']);
  assert.deepEqual([...add.matchAll(/pt-cat[^>]*>([^<]+)<\/button>/g)].map((m) => m[1]), ['나의 기도', '교회', '선교', '가족', '친구', '직장/학교', '기타']);
  assert.ok(/<textarea id="pt-m-title" class="pt-field pt-ta3" rows="3" maxlength="100"/.test(add), '제목은 3줄 칸 · 100자');
  assert.ok(!add.includes('m-status') && !add.includes('pt-m-an'), '더하기에는 기도 상태가 없다(늘 기도중)');
  assert.ok(add.includes('data-act="m-memo"') && !add.includes('id="pt-m-note"'), '자세히 쓰기는 접어 둔다');
  assert.ok(add.includes('data-act="m-save"') && add.includes('data-act="m-cancel"'));
  const ta = (html, id) => { const m = new RegExp('<textarea id="' + id + '"([^>]*)>\\n([\\s\\S]*?)</textarea>').exec(html); return m ? { attrs: m[1], text: m[2] } : null; };   // 칸 속 글 — 첫 줄바꿈은 파서가 버리니 한 줄을 얹어 둔다
  const edit = c.ptModalHtml(M({ mode: 'edit', title: EVIL, note: EVIL, noteOpen: true }));
  assert.ok(!edit.includes('<img') && edit.includes('기도제목 고치기') && edit.includes('>저장<'));
  assert.ok(ta(edit, 'pt-m-title') && ta(edit, 'pt-m-title').text === EVIL_ESC && ta(edit, 'pt-m-title').attrs.includes('maxlength="100"'), '제목 칸 — 첫 줄바꿈을 파서가 버려도 글이 그대로 돌아오게 한 줄을 얹는다');
  assert.ok(ta(edit, 'pt-m-note') && ta(edit, 'pt-m-note').text === EVIL_ESC && ta(edit, 'pt-m-note').attrs.includes('maxlength="500"') && !edit.includes('data-act="m-memo"'), '메모가 있으면 펴서 보인다');
  assert.equal(ta(c.ptModalHtml(M({ title: '\n앞에 줄바꿈' })), 'pt-m-title').text, '\n앞에 줄바꿈', '앞의 줄바꿈도 그대로(얹은 한 줄만 파서가 버린다)');
  assert.deepEqual([...edit.matchAll(/data-act="m-status" data-status="([a-z]+)" aria-pressed="(true|false)"/g)].map((m) => m[1] + ':' + m[2]), ['praying:true', 'answered:false', 'delete:false']);
  assert.deepEqual([...edit.matchAll(/pt-seg-b[^>]*>([^<]+)<\/button>/g)].map((m) => m[1]), ['기도중', '응답', '지움']);
  assert.ok(!edit.includes('id="pt-m-an"') && !edit.includes('다시 기도 중으로 돌아가요'), '기도 중에서 그대로면 안내도 없다');
  const toAns = c.ptModalHtml(M({ mode: 'edit', status: 'answered', answerNote: EVIL }));
  assert.ok(ta(toAns, 'pt-m-an') && ta(toAns, 'pt-m-an').text === EVIL_ESC && ta(toAns, 'pt-m-an').attrs.includes('maxlength="300"') && toAns.includes('저장하면 응답받은 기도로 옮겨져요') && !toAns.includes('<img'));
  assert.ok(/data-status="answered" aria-pressed="true"/.test(toAns));
  const stay = c.ptModalHtml(M({ mode: 'edit', status: 'answered', origStatus: 'answered' }));
  assert.ok(stay.includes('id="pt-m-an"') && !stay.includes('저장하면 응답받은 기도로 옮겨져요'), '이미 응답받은 줄은 감사 메모만');
  const back = c.ptModalHtml(M({ mode: 'edit', status: 'praying', origStatus: 'answered' }));
  assert.ok(back.includes('저장하면 다시 기도 중으로 돌아가요. 응답 날짜와 감사 메모는 지워져요.') && !back.includes('id="pt-m-an"'));
  const del = c.ptModalHtml(M({ mode: 'edit', status: 'delete' }));
  assert.ok(del.includes('저장하면 이 기도제목이 지워져요. 되돌릴 수 없어요.') && del.includes('danger-fill" data-act="m-save">지우기<') && /data-status="delete" aria-pressed="true"/.test(del));
  assert.ok(!/undefined|NaN|null/.test(c.ptModalHtml(null)) && c.ptModalHtml({ mode: 'edit', category: '"><x>', status: 'zzz' }).includes('data-status="praying" aria-pressed="true"'), '꼴이 틀려도 낱말이 새지 않고 · 모르는 값은 기본으로');
});

test('⑤ 틀 — 순서 = 기도한 날 → 알림 → 기도제목 머리 → 분류 → 목록 → 응답받은 기도 → 기도문 · 「나만 볼 수 있어요」 · AI 로 보내는 것을 알린다', () => {
  const c = pt(), f = c.ptFrameHtml();
  const ids = ['pt-days', 'pt-say', 'pt-head', 'pt-filter', 'pt-list', 'pt-done', 'pt-prayer', 'pt-modal-host'];
  const at = ids.map((id) => f.indexOf('id="' + id + '"'));
  assert.ok(at.every((x) => x >= 0), '틀의 칸 id: ' + ids.filter((id, i) => at[i] < 0));
  assert.equal(at.slice().sort((a, b) => a - b).join(), at.join(), '친구가 정한 순서(기도한 날 아래에 기도제목들 · 2026-12-22)');
  assert.ok(f.includes('role="status"') && f.includes('aria-live="polite"'));
  assert.ok(f.includes('기도제목은 나만 볼 수 있어요.'));
  assert.ok(!f.includes('Anthropic'), '화면 맨 아래 메모에는 AI 서비스 문구를 두지 않는다(친구 2026-12-22 · 개인정보 안내 세 자리가 말한다)');
});

test('⑤ data-act — 그리는 단추 스물여섯과 ptAct 가 받는 이름이 같다', () => {
  const c = pt(), made = new Set();
  const grab = (h) => { for (const m of h.matchAll(/data-act="([a-z-]+)"/g)) made.add(m[1]); };
  const t = { id: 'a', title: 't', note: '', category: 'me', status: 'praying', createdAt: '2027-01-03' };
  const M = (o) => Object.assign({ mode: 'add', title: '', note: '', category: 'me', status: 'praying', origStatus: 'praying', answerNote: '', noteOpen: false }, o);
  const P = { has: true, body: '글', madeAt: '2027-01-10', canMake: true, left: 2, max: 3, reason: '' };
  c.PT_DAYNOTE_ON = true; grab(c.ptDaysHtml({ total: 1, week: [], todayDone: true, todayNote: 'x' }, '2027-01-12')); c.PT_DAYNOTE_ON = false; grab(c.ptDayNoteHtml({ todayDone: false })); grab(c.ptHeadHtml(1, P));
  grab(c.ptPrayerHtml(P, false)); grab(c.ptPrayerHtml(P, false, true)); grab(c.ptFilterHtml([t], 'all')); grab(c.ptCardHtml(t)); grab(c.ptAnsweredHtml(Object.assign({}, t, { status: 'answered' })));
  grab(c.ptModalHtml(M())); grab(c.ptModalHtml(M({ mode: 'edit' }))); grab(c.ptCalHtml({ month: '2027-01', days: [3] }, '2027-01-12'));
  made.add('prayer-voice');   // 목소리 단추는 기기에 한국어 음성이 둘 이상일 때만 그려진다(이 시험 환경에는 음성이 없다)
  const m = /\nfunction ptAct\(act, id, b\) \{[\s\S]*?\n\}\n/.exec(read('js', 'pray-topics.js'));
  assert.ok(m, 'ptAct 를 못 찾았다');
  const handled = new Set([...m[0].matchAll(/act === '([a-z-]+)'/g)].map((x) => x[1]));
  assert.deepEqual([...made].sort(), [...handled].sort());
  assert.equal(made.size, 26);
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
  const store = codeOnly(src).split('\n').filter((l) => /localStorage|sessionStorage|indexedDB|document\.cookie/.test(l) && !/'pt-voice'/.test(l));   // 읽어주는 목소리 이름 하나는 예외(글이 아니다)
  assert.equal(store.length, 1, '기기에 쓰는 줄은 하나뿐이어야 한다: ' + store.join(' | '));
  assert.ok(store[0].includes("localStorage.setItem(PT_KEY, '')"), '그 한 줄은 문 캐시를 비우는 줄이다');
  assert.doesNotMatch(codeOnly(src), /\bconfirm\(|\balert\(|\bprompt\(/, '시스템 창을 쓰지 않는다 — appConfirm · appAlert');
});

test('⑦ style.css — 📿 구간 · 필수 선택자 · 새 글자색마다 .dark 짝 · 큰 글씨 · 팝업은 확인 창(.am-overlay)보다 아래', () => {
  const CSS = read('style.css');
  const a = CSS.indexOf('/* ── 📿 나의 기도제목 2027 ── */');
  assert.ok(a >= 0, '구간 머리가 없다');
  const e = CSS.indexOf('/* ── 📿 나의 기도제목 2027 (끝) ── */', a);
  assert.ok(e > a, '구간 끝 표지가 없다');
  const sec = CSS.slice(a, e);
  for (const s of ['.pt-wrap', '.pt-h ', '.pt-days', '.pt-days-h', '.pt-say', '.pt-field', '.pt-ta3', '.pt-btn', '.pt-card', '.pt-card-top', '.pt-title', '.pt-memo', '.pt-meta', '.pt-date', '.pt-chip', '.pt-week', '.pt-d ', '.pt-d.future', '.pt-d.today', '.pt-inline', '.pt-tnote', '.pt-anote',
    '.pt-list-h', '.pt-hint', '.pt-prayer', '.pt-prayer-body.clamp', '.pt-filter', '.pt-fchip', '.pt-modal', '.pt-m-card', '.pt-cat ', '.pt-seg', '.pt-seg-b', '.pt-m-warn']) assert.ok(sec.includes(s), s + ' 규칙이 없다');
  for (const k of ['church', 'family', 'friend', 'work', 'etc']) assert.ok(sec.includes('.pt-chip.pt-c-' + k + ' {') && sec.includes('.dark .pt-chip.pt-c-' + k + ' {'), k + ' 칩 색(밝은 · 어두운)');
  // 글자색을 쓴 규칙마다 같은 선택자의 .dark 규칙이 있어야 한다(토큰 색은 어두운 모드에서 안 바뀐다 — CLAUDE.md 프론트 체크리스트)
  const missing = [];
  for (const [, sel, body] of sec.matchAll(/^([^{}@\n][^{}\n]*)\{([^}]*)\}/gm)) {
    const s = sel.trim();
    if (/^(\.dark|html|from|to)\b/.test(s)) continue;
    if (!/(^|[;{\s])color:\s*(#|rgba?\(|var\(--(navy|gold|green|error|white)\))/.test(body)) continue;
    for (const one of s.split(',').map((x) => x.trim())) if (!sec.includes('.dark ' + one)) missing.push(one);
  }
  assert.deepEqual(missing, [], '.dark 짝이 없는 글자색');
  for (const s of ['html[data-fs="lg"] .pt-title', 'html[data-fs="xl"] .pt-title', 'html[data-fs="lg"] .pt-field', 'html[data-fs="xl"] .pt-field', 'html[data-fs="lg"] .pt-prayer-body', 'html[data-fs="xl"] .pt-prayer-body']) assert.ok(sec.includes(s), s);
  assert.ok(!sec.includes('test-ref-sticky'), '구절 띠에는 아무것도 넣지 않는다(아이폰 앱이 읽는다)');
  // 팝업 — 화면 전체를 덮고(fixed) · 확인 창(appConfirm → .am-overlay)보다 아래여야 팝업 위에 확인 창이 뜬다 · 「첫 화면으로」(.home-fab)보다는 위
  const z = (t, sel) => { const m = new RegExp(sel.replace(/[.]/g, '\\.') + '\\s*\\{[^}]*z-index:\\s*(\\d+)').exec(t); assert.ok(m, sel + ' 의 z-index 를 못 찾았다'); return Number(m[1]); };
  assert.match(sec, /\.pt-modal \{ position: fixed; inset: 0;/);
  assert.ok(z(sec, '.pt-modal') < z(CSS, '.am-overlay'), '팝업이 확인 창보다 위에 있으면 지움 확인이 팝업 뒤에 숨는다');
  assert.ok(z(sec, '.pt-modal') > z(CSS, '.home-fab'), '팝업이 「첫 화면으로」 단추보다 아래면 단추가 팝업 위로 올라온다');
  assert.match(sec, /\.pt-title \{[^}]*white-space: pre-wrap/, '3줄로 적은 줄바꿈이 그대로 보인다');
});

// ── 동작 시험 — js/pray-topics.js 파일 전체를 가짜 api · 가짜 DOM 으로 ──
const tick = () => new Promise((r) => setImmediate(r));
const PRAYER = (o) => Object.assign({ has: false, body: '', madeAt: null, fresh: false, left: 3, max: 3, canMake: true, reason: '' }, o || {});
const LIST = (mut) => {   // 2027-01-12 = 화요일
  const r = { ok: true, today: '2027-01-12', limits: { active: 20, total: 300 }, topics: [
    { id: 't1', title: '가정 평안', note: '', category: 'family', status: 'praying', createdAt: '2027-01-03', answeredAt: null, answerNote: '' },
    { id: 't2', title: '<건강>', note: '자세히', category: 'me', status: 'praying', createdAt: '2027-01-02', answeredAt: null, answerNote: '' },
    { id: 't3', title: '취업', note: '', category: 'work', status: 'answered', createdAt: '2026-12-20', answeredAt: '2027-01-04', answerNote: '합격했어요' },
  ], daily: { total: 5, week: [true, true, false, false, false, false, false], todayDone: false, todayNote: '' }, prayer: PRAYER() };
  if (mut) mut(r);
  return r;
};
function ptEnv(over) {
  const c = {}; vm.createContext(c);
  const els = {}, alerts = [], confirms = [], calls = [];
  const mk = (id) => ({ id, innerHTML: '', textContent: '', value: '', hidden: false, attrs: {}, classList: { toggle() {}, add() {}, remove() {} },
    setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }, addEventListener() {}, focus() {}, querySelectorAll() { return []; }, contains() { return true; } });
  const wrap = { innerHTML: '', onclick: null, onkeydown: null, classList: { toggle() {}, add() {}, remove() {} }, contains: () => true };
  // 팝업 자리 — 진짜 DOM 처럼 innerHTML 을 다시 쓰면 입력 칸(pt-m-title · pt-m-note · pt-m-an)이 새로 만들어져 HTML 속 처음 글로 돌아간다(첫 줄바꿈은 파서가 버린다)
  const unesc = (t) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  const hostEl = mk('pt-modal-host'); let hostHtml = '';
  Object.defineProperty(hostEl, 'innerHTML', { get: () => hostHtml, set: (v) => {
    hostHtml = v;
    for (const id of ['pt-m-title', 'pt-m-note', 'pt-m-an']) {
      const m = new RegExp('id="' + id + '"[^>]*>\\n([\\s\\S]*?)</textarea>').exec(v);
      if (m) { els[id] = mk(id); els[id].value = unesc(m[1]); } else delete els[id];
    }
  } });
  els['pt-modal-host'] = hostEl;
  c.window = c;
  c.document = { getElementById: (id) => (els[id] = els[id] || mk(id)), querySelector: (q) => (q === '.pt-wrap' ? wrap : null), querySelectorAll: () => [] };
  c.scrollTo = () => {};
  c.loadUser = () => ({ user_id: 'u1' });
  c.homeFabLabel = () => '🏠';
  c.renderSummary = () => { calls.push('summary'); };
  c.renderEntryScreen = () => { calls.push('entry'); };
  c.appAlert = (m) => { alerts.push(m); return Promise.resolve(); };
  c.appConfirm = (m, o) => { confirms.push([m, o]); return Promise.resolve(c._yes !== false); };
  c.localStorage = memStore();
  vm.runInContext('const PT_KEY = "prayerTopicsOpen:v1";', c);
  vm.runInContext(read('js', 'pray-topics.js'), c);   // 맨 위 코드가 DOM 을 건드리면 여기서 던진다
  c.api = Object.assign({ ptList: () => Promise.resolve(LIST()) }, over || {});
  return { c, els, wrap, alerts, confirms, calls };
}
function click(env, act, id, attrs) {   // 틀 위의 한 곳(w.onclick)으로 들어오는 누름 — 카드 안이면 id 를 주고 · 분류 · 상태 단추는 attrs 로 data-cat · data-status
  const card = { getAttribute: (k) => (k === 'data-id' ? id : null) };
  const a = Object.assign({ 'data-act': act }, attrs || {});
  const btn = { getAttribute: (k) => (k in a ? a[k] : null), closest: (s) => (s === '[data-act]' ? btn : s === '.pt-card' ? (id ? card : null) : null) };
  env.wrap.onclick({ target: btn });
}
const errOf = (code) => { const e = new Error(code); e.data = { error: code }; return e; };
const host = (E) => E.els['pt-modal-host'].innerHTML;

test('⑧ renderPtHome — 기도한 날 · 기도제목 머리 · 기도문 안내 · 분류 고르기 · 기도 중 · 응답받은 기도를 그린다(서버 글자는 막아서) · 로그인 전이면 처음 화면으로 · 옛 서버 꼴이면 오류 말', async () => {
  const E = ptEnv();
  E.c.renderPtHome(); await tick();
  assert.ok(E.els['pt-days'].innerHTML.includes('기도한 날 <b>5일</b>') && E.els['pt-days'].innerHTML.includes('class="pt-week"'));
  assert.ok(/pt-d[^"]* today"[^>]*aria-label="오늘 화요일 기록이 없어요"/.test(E.els['pt-days'].innerHTML), '서버가 준 오늘(화요일)이 표시된다');
  assert.ok(E.els['pt-head'].innerHTML.includes('기도 중 <span id="pt-n1">2개</span>'));
  assert.ok(!/id="pt-make"[^>]* disabled>/.test(E.els['pt-prayer'].innerHTML), '서버가 만들 수 있다고 했으니 켜진다');
  assert.ok(E.els['pt-prayer'].innerHTML.includes('기도제목에 맞는 기도문을 만들어 드려요. 오늘 3번 더 만들 수 있어요.'));
  assert.ok(E.els['pt-filter'].innerHTML.includes('data-cat="family"'));
  const list = E.els['pt-list'].innerHTML;
  assert.ok(list.includes('data-id="t1"') && list.includes('&lt;건강&gt;') && !list.includes('<건강>') && list.indexOf('t1') < list.indexOf('t2'), '서버 차례 그대로');
  assert.ok(list.includes('2027.01.03') && !list.includes('취업'));
  assert.ok(E.els['pt-done'].innerHTML.includes('취업') && E.els['pt-done'].innerHTML.includes('🙌 2027.01.04 응답받았어요') && E.els['pt-done'].innerHTML.includes('2026.12.20'));
  assert.equal(typeof E.wrap.onclick, 'function');
  assert.equal(typeof E.wrap.onkeydown, 'function');
  const N = ptEnv(); N.c.loadUser = () => null;
  N.c.renderPtHome();
  assert.deepEqual(N.calls, ['entry'], '로그인 전에는 서버를 부르지 않는다');
  const O = ptEnv({ ptList: () => Promise.resolve({ ok: true, today: '2027-01-12', topics: [] }) });   // 옛 서버 — daily · prayer 가 없다
  O.c.renderPtHome(); await tick();
  assert.ok(O.wrap.innerHTML.includes('서버에서 처리하지 못했어요') && O.wrap.innerHTML.includes('id="pt-retry"'), '옛 서버의 꼴은 「처리하지 못했어요」로 · 다시 열기');
});

test('⑧ 분류로 골라 보기 — 눌러 고르면 기도 중 · 응답받은 기도를 함께 거른다 · 머리의 개수는 전체 · 맞는 것이 없으면 한 줄 · 서버는 안 부른다', async () => {
  let lists = 0;
  const E = ptEnv({ ptList: () => { lists++; return Promise.resolve(LIST()); } });
  E.c.renderPtHome(); await tick();
  click(E, 'filter', '', { 'data-cat': 'family' });
  assert.ok(E.els['pt-list'].innerHTML.includes('data-id="t1"') && !E.els['pt-list'].innerHTML.includes('t2'));
  assert.equal(E.els['pt-done'].innerHTML, '', '직장/학교의 응답받은 기도는 가족 보기에서 빠진다');
  assert.ok(E.els['pt-head'].innerHTML.includes('2개'), '머리의 개수는 걸러도 전체 기도 중');
  assert.ok(/pt-fchip on" data-act="filter" data-cat="family"/.test(E.els['pt-filter'].innerHTML));
  click(E, 'filter', '', { 'data-cat': 'work' });
  assert.ok(E.els['pt-list'].innerHTML.includes('이 분류에는 기도 중인 제목이 없어요.') && E.els['pt-done'].innerHTML.includes('취업'));
  click(E, 'filter', '', { 'data-cat': 'zzz' });
  assert.ok(E.els['pt-list'].innerHTML.includes('data-id="t1"') && E.els['pt-list'].innerHTML.includes('data-id="t2"'), '모르는 분류는 전체');
  assert.equal(lists, 1, '고르기는 서버를 부르지 않는다');
  const A = ptEnv({ ptList: () => Promise.resolve(LIST((r) => { r.topics = r.topics.filter((t) => t.status === 'answered'); })) });   // 응답받은 기도만 있다
  A.c.renderPtHome(); await tick();
  assert.ok(A.els['pt-list'].innerHTML.includes('지금 기도 중인 제목이 없어요.') && !A.els['pt-list'].innerHTML.includes('이 분류에는'), '전체를 보는데 기도 중이 하나도 없으면 「이 분류에는」이라 하지 않는다');
});

test('⑧ 오늘 기도했어요 — 하루 한 줄(기도제목 번호 없이) · 두 번 눌러도 서버는 한 번 · 받은 목록으로 다시 그린다 · 다시 누르면 취소(on:false)', async () => {
  const sent = []; let reply;
  const E = ptEnv({ ptDay: (...a) => { sent.push(a); return new Promise((r) => { reply = r; }); } });
  E.c.renderPtHome(); await tick();
  click(E, 'day'); click(E, 'day');
  assert.deepEqual(J(sent), [['u1', true]], '먼저 누른 것이 끝나기 전의 두 번째 누름은 받지 않는다 · 기도제목 번호가 없다');
  reply(LIST((r) => { r.daily = { total: 6, week: [true, true, true, false, false, false, false], todayDone: true, todayNote: '' }; }));
  await tick();
  assert.ok(E.els['pt-days'].innerHTML.includes('기도한 날 <b>6일</b>') && E.els['pt-days'].innerHTML.includes('✓ 오늘 기도했어요'));
  assert.equal(E.els['pt-say'].textContent, '오늘 기도하셨어요. 🙏');
  click(E, 'day');
  assert.deepEqual(J(sent[1]), ['u1', false], '오늘 이미 했으면 누름 = 취소');
});

test('⑧ 오늘의 한 줄 메모 — 펴고 닫고 · 칸의 글을 그대로 싣는다(서버가 다듬는다) · 이미 기도한 날의 메모를 비워 저장하면 「메모를 지웠어요」 · 아직이면 「기록했어요」', async () => {
  const sent = []; let done = false;
  const E = ptEnv({ ptList: () => Promise.resolve(LIST((r) => { r.daily.todayDone = done; r.daily.todayNote = done ? '감사' : ''; })), ptDay: (...a) => { sent.push(a); return Promise.resolve(LIST((r) => { r.daily.todayDone = true; r.daily.todayNote = ''; })); } });
  E.c.renderPtHome(); await tick();
  click(E, 'daynote');
  assert.ok(E.els['pt-day-inline'].innerHTML.includes('id="pt-dn"') && E.els['pt-day-inline'].innerHTML.includes('저장하면 오늘 기도한 것으로 표시돼요.'));
  click(E, 'daynote');
  assert.equal(E.els['pt-day-inline'].innerHTML, '', '같은 단추를 다시 누르면 닫는다');
  click(E, 'daynote'); click(E, 'cancel');
  assert.equal(E.els['pt-day-inline'].innerHTML, '', '취소');
  E.els['pt-dn'] = { value: '  오늘 메모  ' };
  click(E, 'daynote-save'); await tick();
  assert.deepEqual(J(sent[0]), ['u1', true, '  오늘 메모  '], '글은 그대로 보낸다');
  assert.equal(E.els['pt-say'].textContent, '오늘 기도를 기록했어요. 🙏', '오늘 아직이었다 — 비워 저장해도 기도한 것으로 표시된다');
  E.els['pt-dn'] = { value: '   ' };
  click(E, 'daynote-save'); await tick();
  assert.deepEqual(J(sent[1]), ['u1', true, '   ']);
  assert.equal(E.els['pt-say'].textContent, '메모를 지웠어요.', '이미 기도한 날의 메모를 비웠다');
});

test('⑧ 팝업 더하기 — 빈 제목은 보내지 않는다 · 분류 · 자세히 쓰기를 바꿔도 적던 글이 남는다 · 보내면 ptSave(add · 분류) · 성공하면 팝업을 닫고 한 줄 알림 · 보던 분류에 없으면 전체로', async () => {
  const sent = [];
  const E = ptEnv({ ptSave: (...a) => { sent.push(a); return Promise.resolve(LIST()); } });
  E.c.renderPtHome(); await tick();
  assert.equal(host(E), '');
  click(E, 'filter', '', { 'data-cat': 'family' });
  click(E, 'add-open');
  assert.ok(host(E).includes('새 기도제목') && /data-cat="family" aria-pressed="true"/.test(host(E)), '보던 분류가 기본으로 골라진다');
  E.els['pt-m-title'].value = '   ';
  click(E, 'm-save');
  assert.deepEqual([sent.length, E.alerts.length], [0, 1], '빈 제목은 보내지 않고 알린다');
  E.els['pt-m-title'].value = ' 새 제목\n둘째 줄 ';
  click(E, 'm-cat', '', { 'data-cat': 'work' });
  assert.ok(host(E).includes('새 제목\n둘째 줄') && /data-cat="work" aria-pressed="true"/.test(host(E)) && /data-cat="family" aria-pressed="false"/.test(host(E)), '분류를 바꿔 다시 그려도 적던 글이 남는다');
  click(E, 'm-memo');
  assert.ok(host(E).includes('id="pt-m-note"') && host(E).includes('새 제목\n둘째 줄'));
  E.els['pt-m-note'].value = '메모';
  click(E, 'm-save'); await tick();
  assert.deepEqual(J(sent), [['u1', 'add', { title: ' 새 제목\n둘째 줄 ', note: '메모', category: 'work' }]], '글은 그대로 보낸다(다듬는 것은 서버)');
  assert.equal(host(E), '', '성공하면 팝업을 닫는다');
  assert.equal(E.els['pt-say'].textContent, '기도제목을 더했어요. 🙏');
  assert.equal(E.c.ptState.filter, 'all', '더한 제목(직장/학교)이 안 보이는 분류(가족)에 있지 않게 전체로');
  // 같은 분류로 더하면 보던 분류를 그대로 둔다 · 취소 · Esc
  click(E, 'filter', '', { 'data-cat': 'family' });
  click(E, 'add-open'); E.els['pt-m-title'].value = '또 하나'; click(E, 'm-save'); await tick();
  assert.equal(E.c.ptState.filter, 'family');
  click(E, 'add-open'); click(E, 'm-cancel');
  assert.equal(host(E), '', '취소');
  click(E, 'add-open'); E.wrap.onkeydown({ key: 'Escape', preventDefault() {} });
  assert.equal(host(E), '', 'Esc');
  E.wrap.onkeydown({ key: 'Escape' }); E.wrap.onkeydown({ key: 'Tab' });   // 팝업이 없으면 아무 일도 없다
});

test('⑧ 팝업 고치기 — 기도중 / 응답 / 지움: 바뀐 상태만 싣는다 · 응답이면 감사 메모 · 응답 → 기도중은 확인 · 안 바꾸면 status 를 안 싣는다', async () => {
  const sent = [];
  const E = ptEnv({ ptSave: (...a) => { sent.push(a); return Promise.resolve(LIST()); } });
  E.c.renderPtHome(); await tick();
  // ① 제목만 고친다 — 상태 · 감사 메모는 싣지 않는다
  click(E, 'edit', 't1');
  assert.ok(host(E).includes('기도제목 고치기') && host(E).includes('가정 평안') && /data-status="praying" aria-pressed="true"/.test(host(E)) && /data-cat="family" aria-pressed="true"/.test(host(E)));
  E.els['pt-m-title'].value = '가정 평안과 건강';
  click(E, 'm-save'); await tick();
  assert.deepEqual(J(sent[0]), ['u1', 'edit', { id: 't1', title: '가정 평안과 건강', note: '', category: 'family' }]);
  assert.equal(host(E), '');
  assert.equal(E.els['pt-say'].textContent, '고쳤어요.');
  // ② 기도중 → 응답 + 감사 메모
  click(E, 'edit', 't1');
  click(E, 'm-status', '', { 'data-status': 'answered' });
  assert.ok(host(E).includes('id="pt-m-an"') && host(E).includes('저장하면 응답받은 기도로 옮겨져요'));
  E.els['pt-m-an'].value = '응답 감사';
  click(E, 'm-save'); await tick();
  assert.deepEqual(J(sent[1]), ['u1', 'edit', { id: 't1', title: '가정 평안', note: '', category: 'family', status: 'answered', answerNote: '응답 감사' }]);
  assert.ok(E.alerts.some((a) => a.includes('응답받은 기도로 옮겼어요')) && host(E) === '');
  // ③ 이미 응답받은 줄 — 감사 메모만 고친다(status 를 안 싣는다)
  click(E, 'edit', 't3');
  assert.ok(/data-status="answered" aria-pressed="true"/.test(host(E)) && host(E).includes('합격했어요') && !host(E).includes('저장하면 응답받은 기도로 옮겨져요'));
  E.els['pt-m-an'].value = '합격했어요!';
  click(E, 'm-save'); await tick();
  assert.deepEqual(J(sent[2]), ['u1', 'edit', { id: 't3', title: '취업', note: '', category: 'work', answerNote: '합격했어요!' }]);
  // ④ 응답 → 기도중 — 확인 · 취소하면 보내지 않고 팝업도 그대로
  click(E, 'edit', 't3');
  click(E, 'm-status', '', { 'data-status': 'praying' });
  assert.ok(host(E).includes('저장하면 다시 기도 중으로 돌아가요'));
  E.c._yes = false;
  click(E, 'm-save'); await tick();
  assert.equal(sent.length, 3, '확인에서 취소하면 보내지 않는다');
  assert.ok(host(E).includes('기도제목 고치기'), '팝업은 그대로 열려 있다');
  assert.ok(E.confirms[0][0].includes('「취업」') && E.confirms[0][0].includes('응답 날짜와 감사 메모는 지워져요'));
  E.c._yes = true;
  click(E, 'm-save'); await tick();
  assert.deepEqual(J(sent[3]), ['u1', 'edit', { id: 't3', title: '취업', note: '', category: 'work', status: 'praying' }], '감사 메모는 싣지 않는다');
  assert.equal(E.els['pt-say'].textContent, '다시 기도 중으로 돌렸어요.');
  assert.equal(host(E), '');
  // ⑤ 분류를 바꾼다 · 빈 제목 · 서버 글자는 확인 창에도 막아서
  click(E, 'edit', 't1');
  click(E, 'm-cat', '', { 'data-cat': 'church' });
  E.els['pt-m-title'].value = '  ';
  click(E, 'm-save');
  assert.equal(sent.length, 4, '빈 제목은 안 보낸다');
  assert.ok(E.alerts[E.alerts.length - 1].includes('기도제목을 적어 주세요.'));
});

test('⑧ 팝업의 「지움」 — 확인을 거쳐 정말 지운다(되돌릴 수 없다는 말 · 기도한 날은 그대로) · 취소하면 부르지 않는다 · 빈 제목이어도 지울 수 있다', async () => {
  const sent = [];
  const E = ptEnv({ ptDelete: (...a) => { sent.push(a); return Promise.resolve(LIST((r) => { r.topics.splice(1, 1); })); } });
  E.c.renderPtHome(); await tick();
  click(E, 'edit', 't2');
  click(E, 'm-status', '', { 'data-status': 'delete' });
  assert.ok(host(E).includes('저장하면 이 기도제목이 지워져요') && host(E).includes('>지우기<'));
  E.els['pt-m-title'].value = '';
  E.c._yes = false;
  click(E, 'm-save'); await tick();
  assert.deepEqual([sent.length, E.alerts.length], [0, 0], '취소하면 서버를 부르지 않는다 · 제목 검사도 하지 않는다');
  assert.ok(host(E).includes('기도제목 고치기'), '팝업은 그대로');
  const [msg, opts] = E.confirms[0];
  assert.ok(msg.includes('「&lt;건강&gt;」') && !msg.includes('<건강>'), '서버 글자는 막아서(원래 제목 — 칸에 적던 것이 아니라)');
  assert.ok(msg.includes('되돌릴 수 없어요') && msg.includes('분류 · 메모 · 감사 메모') && msg.includes('기도한 날 기록은 그대로예요'));
  assert.deepEqual(J(opts), { okText: '지우기', danger: true });
  E.c._yes = true;
  click(E, 'm-save'); await tick();
  assert.deepEqual(J(sent), [['u1', 't2']]);
  assert.equal(host(E), '');
  assert.equal(E.els['pt-say'].textContent, '지웠어요.');
  assert.ok(!E.els['pt-list'].innerHTML.includes('t2'));
});

test('⑧ 기도문 — 서버가 켜 준 때만 · 만드는 동안 안내 · 이미 있으면 바뀐다고 묻는다 · 만들면 펼쳐 보인다 · 접기 · 지우기 확인 · 오류는 말 + 횟수를 서버 값으로 다시', async () => {
  const sent = []; let reply, lists = 0, state = PRAYER();
  const E = ptEnv({ ptList: () => { lists++; return Promise.resolve(LIST((r) => { r.prayer = state; })); }, ptPrayer: (...a) => { sent.push(a); return new Promise((r, j) => { reply = { r, j }; }); } });
  E.c.renderPtHome(); await tick();
  // ① 꺼져 있으면(서버가 canMake false) 눌러도 안 부른다
  state = PRAYER({ canMake: false, reason: 'fresh', has: true, body: '기도문 글', madeAt: '2027-01-12', fresh: true, left: 2 });
  E.c.renderPtHome(); await tick();
  assert.ok(/id="pt-make"[^>]* disabled>/.test(E.els['pt-prayer'].innerHTML));
  click(E, 'prayer-make'); await tick();
  assert.equal(sent.length, 0);
  assert.ok(!/pt-prayer-body clamp"/.test(E.els['pt-prayer'].innerHTML) && E.els['pt-prayer'].innerHTML.includes('기도문 글'), '처음부터 펼쳐서(친구 2026-12-22)');
  // ② 만들 수 있고 기도문이 이미 있다 — 바뀐다고 묻는다(취소하면 안 부른다)
  state = PRAYER({ has: true, body: '옛 기도문', madeAt: '2027-01-11', left: 2 });
  E.c.renderPtHome(); await tick();
  E.c._yes = false;
  click(E, 'prayer-make'); await tick();
  assert.equal(sent.length, 0);
  assert.ok(E.confirms[0][0].includes('지금 기도문이 새 글로 바뀌어요'));
  E.c._yes = true;
  click(E, 'prayer-make'); await tick();
  assert.deepEqual(J(sent), [['u1', 'make']]);
  assert.equal(E.els['pt-say'].textContent, '기도문을 쓰는 중이에요. 10~20초쯤 걸려요…', '만드는 동안 안내');
  click(E, 'prayer-make'); await tick();
  assert.equal(sent.length, 1, '만드는 동안 또 눌러도 한 번만');
  reply.r(LIST((r) => { r.prayer = PRAYER({ has: true, body: '새 기도문', madeAt: '2027-01-12', fresh: true, left: 1, canMake: false, reason: 'fresh' }); }));
  await tick();
  assert.ok(E.els['pt-prayer'].innerHTML.includes('새 기도문') && !/pt-prayer-body clamp"/.test(E.els['pt-prayer'].innerHTML), '만든 직후에는 펼쳐 보인다');
  assert.equal(E.els['pt-say'].textContent, '기도문을 만들었어요. 🙏');
  assert.ok(/id="pt-make"[^>]* disabled>/.test(E.els['pt-prayer'].innerHTML), '같은 내용이면 다시 꺼진다');
  // ③ 기도문이 없을 때는 묻지 않는다 · 실패하면 오류 말 + 목록을 다시 받는다(횟수는 서버 값)
  state = PRAYER({ left: 3 });
  E.c.renderPtHome(); await tick();
  const before = lists, nc = E.confirms.length;
  click(E, 'prayer-make'); await tick();
  assert.equal(E.confirms.length, nc, '처음 만들 때는 묻지 않는다');
  state = PRAYER({ left: 2 });
  reply.j(errOf('ai-failed')); await tick();
  assert.equal(E.alerts[E.alerts.length - 1], E.c.ptEsc(E.c.ptErrMsg('ai-failed')));
  assert.equal(E.els['pt-say'].textContent, '', '실패하면 만드는 중 안내를 남기지 않는다');
  assert.equal(lists, before + 1, '횟수를 서버 값으로 다시 본다');
  assert.ok(E.els['pt-prayer'].innerHTML.includes('오늘 2번 더 만들 수 있어요'));
  for (const code of ['limit-day', 'unchanged', 'no-topics']) {
    const l0 = lists;
    click(E, 'prayer-make'); await tick();
    reply.j(errOf(code)); await tick();
    assert.equal(E.alerts[E.alerts.length - 1], E.c.ptEsc(E.c.ptErrMsg(code)), code);
    assert.equal(lists, l0 + 1, code + ' — 다시 받는다');
  }
  // ④ 지우기 — 확인(횟수는 그대로라는 말) → ptPrayer(delete)
  state = PRAYER({ has: true, body: '글', madeAt: '2027-01-12', left: 1 });
  E.c.renderPtHome(); await tick();
  sent.length = 0; E.c._yes = false;
  click(E, 'prayer-delete'); await tick();
  assert.equal(sent.length, 0);
  E.c._yes = true;
  click(E, 'prayer-delete'); await tick();
  assert.deepEqual(J(sent), [['u1', 'delete']]);
  assert.ok(E.confirms[E.confirms.length - 1][0].includes('오늘 만든 횟수는 그대로예요') && E.confirms[E.confirms.length - 1][1].danger === true);
  reply.r(LIST((r) => { r.prayer = PRAYER({ left: 1 }); })); await tick();
  assert.equal(E.els['pt-say'].textContent, '기도문을 지웠어요.');
  assert.ok(!E.els['pt-prayer'].innerHTML.includes('pt-prayer"'));
});

test('⑧ 오류 — not-found 는 한 줄 알림 + 팝업을 닫고 목록을 다시 받는다 · closed 는 문 캐시를 비운다 · 통신이 끊기면 기본 말 · 팝업은 오류에도 그대로(고쳐서 다시)', async () => {
  let lists = 0, mode = 'not-found';
  const rej = () => (mode === 'net' ? Promise.reject(new Error('Failed to fetch')) : Promise.reject(errOf(mode)));
  const E = ptEnv({ ptList: () => { lists++; return Promise.resolve(LIST()); }, ptDay: rej, ptSave: rej });
  E.c.renderPtHome(); await tick();
  assert.equal(lists, 1);
  click(E, 'edit', 't1');
  click(E, 'm-save'); await tick();
  assert.equal(E.alerts[0], E.c.ptEsc(E.c.ptErrMsg('not-found')));
  assert.equal(host(E), '', '지워진 기도제목을 고치던 팝업은 닫는다');
  assert.equal(lists, 2, '다른 기기에서 지워졌을 수 있다 — 목록을 다시 받는다');
  mode = 'limit';
  click(E, 'add-open'); E.els['pt-m-title'].value = '넘침'; click(E, 'm-save'); await tick();
  assert.equal(E.alerts[1], E.c.ptEsc(E.c.ptErrMsg('limit')));
  assert.ok(host(E).includes('새 기도제목') && lists === 2, '개수 제한은 팝업을 그대로 둔다 — 다른 걸 정리하고 다시 눌러 볼 수 있다');
  click(E, 'm-cancel');
  mode = 'closed'; E.c.localStorage.setItem('prayerTopicsOpen:v1', 'on');
  click(E, 'day'); await tick();
  assert.equal(E.alerts[2], E.c.ptEsc(E.c.ptErrMsg('closed')));
  assert.equal(E.c.localStorage.getItem('prayerTopicsOpen:v1'), '', '닫혔다는 답이면 문 캐시를 비운다');
  assert.equal(lists, 2, 'closed 는 목록을 다시 받지 않는다');
  mode = 'net';
  click(E, 'day'); await tick();
  assert.equal(E.alerts[3], '잠시 뒤 다시 해 주세요.');
});

test('⑧ 늦게 온 답 — 화면을 다시 열었으면 먼저 부른 목록 답은 버린다 · 「첫 화면으로」는 팝업 상태도 걷는다', async () => {
  const replies = [];
  const E = ptEnv({ ptList: () => new Promise((r) => { replies.push(r); }) });
  E.c.renderPtHome(); E.c.renderPtHome();
  replies[0](LIST()); await tick();
  assert.equal((E.els['pt-list'] || {}).innerHTML || '', '', '옛 답은 그리지 않는다');
  replies[1](LIST()); await tick();
  assert.ok(E.els['pt-list'].innerHTML.includes('data-id="t1"'));
  click(E, 'add-open');
  assert.ok(host(E).includes('새 기도제목'));
  const t0 = E.c.ptTick;
  E.els['pt-home'].addEventListener = () => {};
  // 「첫 화면으로」 — ptOn 이 단 핸들러를 직접 부른다(가짜 DOM 은 addEventListener 를 버린다 · 아래 한 줄로 같은 일을 확인)
  vm.runInContext('ptTick++; ptState.modal = null;', E.c);
  assert.ok(E.c.ptTick > t0 && E.c.ptState.modal === null);
});

test('⑧ 한 줄 알림 — 다른 동작을 하면 옛 알림은 지운다(실패해도 남기지 않는다) · 하루 체크 → 기도제목 더하기 → 실패', async () => {
  const E = ptEnv({ ptSave: () => Promise.resolve(LIST()), ptDay: () => Promise.resolve(LIST()) });
  E.c.renderPtHome(); await tick();
  click(E, 'day'); await tick();
  assert.equal(E.els['pt-say'].textContent, '오늘 기도하셨어요. 🙏');
  click(E, 'add-open'); E.els['pt-m-title'].value = '새'; click(E, 'm-save'); await tick();
  assert.equal(E.els['pt-say'].textContent, '기도제목을 더했어요. 🙏');
  E.c.api.ptDay = () => Promise.reject(errOf('db'));
  click(E, 'day'); await tick();
  assert.equal(E.els['pt-say'].textContent, '', '실패하면 옛 알림도 남기지 않는다(오류 말은 알림 창으로)');
  assert.equal(E.alerts.length, 1);
});

test('⑯ 예시 기도제목 — 분류마다 셋 · 100자 이하 · 더하기 팝업에만', () => {
  const S = pt();
  for (const c of S.PT_CATS) {
    assert.equal(S.PT_SAMPLES[c].length, 3, c);
    for (const t of S.PT_SAMPLES[c]) assert.ok(t.length > 0 && t.length <= 100, t);
  }
  assert.ok(S.ptModalHtml({ mode: 'add', category: 'family' }).includes('data-act="m-sample"'));
  assert.ok(!S.ptModalHtml({ mode: 'edit', category: 'family', title: 'x' }).includes('m-sample'));
});

test('⑰ 기도문 공유 — 폰 공유 창이 있으면 그것으로 · 없으면 복사 · 서버로 안 보낸다', async () => {
  const state = PRAYER({ has: true, body: '기도문 글', madeAt: '2027-01-12', canMake: false, reason: 'fresh' });
  const E = ptEnv({ ptList: () => Promise.resolve(LIST((r) => { r.prayer = state; })) });
  E.c.renderPtHome(); await tick();
  assert.ok(E.els['pt-prayer'].innerHTML.includes('data-act="prayer-share"'));
  const sent = [];
  E.c.navigator = { share: (d) => { sent.push(d); return Promise.resolve(); } };
  click(E, 'prayer-share'); await tick();
  assert.equal(sent.length, 1);
  assert.ok(sent[0].text.startsWith('기도문 글') && sent[0].text.includes('나의 기도노트'));
  E.c.navigator = { clipboard: { writeText: (t) => { sent.push({ copied: t }); return Promise.resolve(); } } };
  click(E, 'prayer-share'); await tick();
  assert.ok(sent[1].copied.startsWith('기도문 글'), '공유 창이 없으면 복사');
});

// ── 📿 「적어 보세요」 안내 팝업(2026-12-24 · 친구 「로그인 시 팝업 · 적으러 갈 때까지 · 오늘부터」) ──
//   하루 한 번 · 📿 단추(또는 「지금 적기」)를 눌러 보신 기기에는 그친다 — 다만 이미 눌러 보신 분께도 한 번은 알린다(친구 같은 날 「이미 눌러 본 분께도 한 번은」) · 공지 → 오늘의 묵상 뒤에 · 「내게 주시는 말씀」 안내는 이제 안 띄운다(친구 같은 날)
function promoCtx(o) {
  o = Object.assign({ visible: true, seen: false, user: { user_id: 'u1' }, today: '2026-12-24', store: {}, home: true, overlay: false }, o || {});
  const ls = memStore(o.store), timers = [], opened = [], calls = [];
  const mkBtn = () => ({ handlers: {}, addEventListener(t, f) { this.handlers[t] = f; } });
  const ctx = { localStorage: ls,
    ptVisible: () => o.visible, featSeen: (k) => { assert.equal(k, 'pt'); return o.seen; }, loadUser: () => o.user, todayYmd: () => o.today,
    openPrayTopics: () => { calls.push('open'); },
    setTimeout: (f, ms) => { timers.push([f, ms]); }, requestAnimationFrame: (f) => f(),
    document: {
      querySelector: (s) => (s === '.cheer-overlay' ? (o.overlay ? {} : null) : s === '.todo-go' ? (o.home ? {} : null) : null),
      createElement: () => { const el = { id: '', className: '', innerHTML: '', handlers: {}, btns: {}, cls: new Set(), removed: false,
        classList: { add: (c) => el.cls.add(c), remove: (c) => el.cls.delete(c) },
        querySelector: (q) => (el.btns[q] = el.btns[q] || mkBtn()), addEventListener(t, f) { el.handlers[t] = f; }, remove() { el.removed = true; } }; return el; },
      body: { appendChild: (el) => opened.push(el) },
    } };
  vm.createContext(ctx);
  vm.runInContext('let _medModalPending = false;\n' + constLine('PT_PROMO_ON') + '\n' + constLine('PT_PROMO_DAY_KEY') + '\n' + constLine('PT_PROMO_AGAIN_FROM') + '\n' + fnSrc('ptPromoDue') + '\n' + fnSrc('maybeShowPtPromo'), ctx);
  const runTimers = () => { const t = timers.splice(0); t.forEach(([f]) => f()); return t.map(([, ms]) => ms); };
  return { ctx, o, ls, timers, opened, calls, runTimers };
}

test('⑱ ptPromoDue — 문이 열렸고 · 로그인했고 · 오늘 아직 안 띄웠을 때 · 📿 를 눌러 보신 기기에는 딱 한 번만 · 저장소가 막혔으면 안 띄운다', () => {
  assert.equal(constLine('PT_PROMO_ON'), 'const PT_PROMO_ON = true;', '되돌리기 상수(끄면 안내가 안 뜬다)');
  const due = (o) => promoCtx(o).ctx.ptPromoDue();
  assert.equal(due(), true);
  assert.equal(due({ visible: false }), false, '문이 닫혔으면 안 띄운다');
  assert.equal(due({ seen: true }), true, '📿 를 이미 눌러 보신 분께도 한 번은 알린다(친구 2026-12-24)');
  assert.equal(due({ seen: true, store: { 'pt-promo-day::u1': '2026-12-20' } }), false, '눌러 보셨고 한 번 보셨으면 그친다 — 날짜가 지나도');
  assert.equal(due({ seen: true, store: { 'pt-promo-day::u1': '2026-12-24' } }), false, '「지금 적기」를 누르신 날에도 다시 안 뜬다');
  assert.equal(due({ seen: true, store: { 'pt-promo-day::u2': '2026-12-20' } }), true, '한 번 본 표시도 사람마다');
  // 새해 첫날부터 모두에게 한 번 더(친구 2026-12-24 「1월 1일에 모두에게 한 번 더」) — 마지막으로 띄운 날이 그날 앞이면 다시 한 번
  assert.equal(constLine('PT_PROMO_AGAIN_FROM'), 'const PT_PROMO_AGAIN_FROM = "2027-01-01";');
  const again = (last, today, seen) => due({ seen: seen !== false, today, store: last ? { 'pt-promo-day::u1': last } : {} });
  assert.equal(again('2026-12-24', '2026-12-31'), false, '해가 바뀌기 전에는 그대로 그친다');
  assert.equal(again('2026-12-24', '2027-01-01'), true, '새해 첫날 — 눌러 보셨고 이미 보신 분께도 한 번 더');
  assert.equal(again('2026-12-24', '2027-01-05'), true, '새해 첫날에 안 여셨으면 처음 여시는 날에');
  assert.equal(again('2027-01-01', '2027-01-01'), false, '그날 한 번 뜬 뒤에는');
  assert.equal(again('2027-01-01', '2027-01-02'), false, '다음 날에도 다시 안 뜬다');
  assert.equal(again('2027-01-05', '2027-03-01'), false, '새해에 한 번 보셨으면 그친다');
  assert.equal(again('', '2027-01-01'), true, '한 번도 안 뜬 기기는 그날 한 번');
  assert.equal(again('2027-01-01', '2027-01-02', false), true, '안 눌러 보신 기기는 전처럼 날마다');
  assert.equal(due({ user: null }), false, '로그인 전');
  assert.equal(due({ user: {} }), false, 'user_id 없는 사람');
  assert.equal(due({ store: { 'pt-promo-day::u1': '2026-12-24' } }), false, '오늘 이미 띄웠다');
  assert.equal(due({ store: { 'pt-promo-day::u1': '2026-12-23' } }), true, '「나중에」 다음 날에는 다시');
  assert.equal(due({ store: { 'pt-promo-day::u2': '2026-12-24' } }), true, '날짜는 사람마다');
  const P = promoCtx(); P.ctx.localStorage.getItem = () => { throw new Error('blocked'); };
  assert.equal(P.ctx.ptPromoDue(), false, '저장소가 막혔으면(날짜를 못 적으니 열 때마다 뜬다) 안 띄운다');
});

test('⑱ maybeShowPtPromo — 뜨는 순간 오늘 날짜를 적는다 · 문구 · 「나중에」는 닫기만 · 「지금 적기」는 openPrayTopics(첫 화면 단추와 같은 길)', () => {
  const P = promoCtx(); P.ctx.maybeShowPtPromo();
  assert.equal(P.opened.length, 1);
  const w = P.opened[0];
  assert.equal(w.id, 'pt-promo'); assert.equal(w.className, 'cheer-overlay'); assert.ok(w.cls.has('show'));
  assert.equal(P.ls.map.get('pt-promo-day::u1'), '2026-12-24', '뜨는 순간 날짜를 적는다(하루 한 번)');
  for (const t of ['role="dialog"', '📿 나의 기도노트', '2027년 기도제목을 적어 보세요', '새해에 드릴 기도제목을 적어 두고, 기도한 날을 하루하루 남겨 보세요.', 'id="pt-promo-later">나중에<', 'id="pt-promo-go">지금 적기<'])
    assert.ok(w.innerHTML.includes(t), t + ' 가 없다');
  assert.doesNotMatch(w.innerHTML, /\$\{/, '팝업에 사람 글 · 서버 글을 끼우지 않는다(정해 둔 문구만)');
  // 「나중에」 — 닫기만(📿 를 본 것으로 적지 않는다 → 다음 날 다시)
  w.btns['#pt-promo-later'].handlers.click();
  assert.ok(!w.cls.has('show')); P.runTimers(); assert.ok(w.removed);
  assert.deepEqual(P.calls, [], '「나중에」는 기도노트를 열지 않는다');
  P.ctx.maybeShowPtPromo(); assert.equal(P.opened.length, 1, '같은 날 다시 부르면 안 뜬다');
  // 바깥을 누르면 닫는다 · 카드 안을 누르면 그대로
  const Q = promoCtx(); Q.ctx.maybeShowPtPromo(); const q = Q.opened[0];
  q.handlers.click({ target: {} }); assert.ok(q.cls.has('show'), '카드 안을 누른 것으로는 닫지 않는다');
  q.handlers.click({ target: q }); assert.ok(!q.cls.has('show'));
  // 「지금 적기」 — 닫고 나서 openPrayTopics
  const R = promoCtx(); R.ctx.maybeShowPtPromo(); const r = R.opened[0];
  r.btns['#pt-promo-go'].handlers.click();
  assert.ok(!r.cls.has('show')); assert.deepEqual(R.calls, [], '닫히는 동안에는 아직');
  R.runTimers(); assert.ok(r.removed); assert.deepEqual(R.calls, ['open']);
});

test('⑱ maybeShowPtPromo — 띄울 차례가 아니면 아무것도 안 한다 · 다른 팝업(공지 · 묵상) 뒤에서 기다린다 · 기다린 사이 다른 화면이면 쉬고 날짜를 안 적는다', () => {
  for (const o of [{ visible: false }, { seen: true, store: { 'pt-promo-day::u1': '2026-12-01' } }, { user: null }, { store: { 'pt-promo-day::u1': '2026-12-24' } }]) {
    const P = promoCtx(o); P.ctx.maybeShowPtPromo();
    assert.equal(P.opened.length, 0); assert.equal(P.timers.length, 0, '기다리지도 않는다');
  }
  // 다른 팝업이 떠 있으면 0.3초마다 다시 본다
  const A = promoCtx({ overlay: true }); A.ctx.maybeShowPtPromo();
  assert.equal(A.opened.length, 0); assert.deepEqual(A.runTimers(), [300]); assert.equal(A.opened.length, 0);
  assert.equal(A.ls.map.has('pt-promo-day::u1'), false, '아직 안 떴으면 날짜를 적지 않는다');
  A.o.overlay = false; A.runTimers(); assert.equal(A.opened.length, 1);
  // 오늘의 묵상이 공지 뒤에서 차례를 기다리는 동안(_medModalPending) — 묵상이 먼저다
  const B = promoCtx(); vm.runInContext('_medModalPending = true', B.ctx); B.ctx.maybeShowPtPromo();
  assert.equal(B.opened.length, 0); assert.deepEqual(B.runTimers(), [300]); assert.equal(B.opened.length, 0);
  vm.runInContext('_medModalPending = false', B.ctx); B.runTimers(); assert.equal(B.opened.length, 1);
  // 기다리는 사이 다른 화면으로 가셨다 — 덮지 않는다 · 날짜도 안 적는다(다음에 여실 때 다시)
  const C = promoCtx({ overlay: true }); C.ctx.maybeShowPtPromo();
  C.o.overlay = false; C.o.home = false; C.runTimers();
  assert.equal(C.opened.length, 0); assert.equal(C.timers.length, 0); assert.equal(C.ls.map.has('pt-promo-day::u1'), false);
  // 📿 를 이미 눌러 보신 기기 — 한 번은 뜨고(날짜를 적는다) · 「나중에」로 닫아도 그 뒤로는 안 뜬다
  const D = promoCtx({ seen: true }); D.ctx.maybeShowPtPromo();
  assert.equal(D.opened.length, 1); assert.equal(D.ls.map.get('pt-promo-day::u1'), '2026-12-24');
  D.opened[0].btns['#pt-promo-later'].handlers.click(); D.runTimers();
  D.o.today = '2026-12-25'; D.ctx.maybeShowPtPromo(); assert.equal(D.opened.length, 1, '다음 날에도 다시 안 뜬다');
  D.o.today = '2027-01-01'; D.ctx.maybeShowPtPromo(); assert.equal(D.opened.length, 2, '새해 첫날에는 한 번 더');
  assert.equal(D.ls.map.get('pt-promo-day::u1'), '2027-01-01');
  D.opened[1].btns['#pt-promo-later'].handlers.click(); D.runTimers();
  D.ctx.maybeShowPtPromo(); D.o.today = '2027-01-02'; D.ctx.maybeShowPtPromo(); assert.equal(D.opened.length, 2, '그 뒤로는 그친다');
  // 기다리는 사이 띄울 차례가 아니게 됐다(문이 닫혔다) — 안 띄운다
  const E2 = promoCtx({ overlay: true }); E2.ctx.maybeShowPtPromo();
  E2.o.overlay = false; E2.o.visible = false; E2.runTimers(); assert.equal(E2.opened.length, 0);
});

test('⑱ 차례 — 공지 → 오늘의 묵상 → 📿 안내 · 묵상이 뜰지 정해진 뒤에 부른다 · 「내게 주시는 말씀」 안내는 부르지 않는다', async () => {
  const DM = fnSrc('maybeShowDailyMessage');
  assert.equal((DM.match(/showAfterDailyMessage\(\);/g) || []).length, 2, '공지를 받았을 때 · 못 받았을 때 둘 다 같은 뒤 차례');
  assert.doesNotMatch(DM, /maybeShowWeeklyMeditation|maybeShowPtPromo/, '뒤 차례는 showAfterDailyMessage 한 곳에서');
  assert.equal((codeOnly(APP).match(/maybeShowSermonChatPromo\(/g) || []).length, 1, '「내게 주시는 말씀」 안내 팝업은 부르는 곳이 없어야 한다(친구 2026-12-24 「이제 띄우지 마세요」 — 남은 하나는 함수 선언)');
  const MW = fnSrc('maybeShowWeeklyMeditation');
  assert.ok(MW.includes('return loadSermons().then(') && MW.includes('return Promise.all([fetchPsalm, fetchSong, fetchBless]).then('), '묵상이 뜰지 정해졌을 때 끝나는 약속을 돌려준다');
  const MM = fnSrc('showMeditationModal');
  assert.match(MM, /_medModalPending = true;\n  const open = \(\) => \{\n    if \(document\.querySelector\("\.cheer-overlay"\)\) \{ setTimeout\(open, 300\); return; \}\n    _medModalPending = false;/, '묵상 창이 차례를 기다리는 동안 표시를 세우고 · 뜨는 순간 내린다');
  assert.match(APP, /\nlet _medModalPending = false;/);
  // 동작 — 묵상 쪽이 끝난 뒤에만 부른다 · 묵상이 없어(undefined) 도 · 실패해도 부른다
  const run = async (med) => {
    const calls = []; const ctx = { Promise, maybeShowWeeklyMeditation: () => { calls.push('med'); return med(calls); }, maybeShowPtPromo: () => { calls.push('pt'); } };
    vm.createContext(ctx); vm.runInContext(fnSrc('showAfterDailyMessage'), ctx);
    ctx.showAfterDailyMessage(); const first = calls.slice();
    await tick(); await tick();
    return [first, calls];
  };
  let release;
  const [first, calls] = await run(() => new Promise((r) => { release = r; }));
  assert.deepEqual(first, ['med']); assert.deepEqual(calls, ['med'], '묵상이 정해지기 전에는 부르지 않는다');
  release(); await tick(); await tick(); assert.deepEqual(calls, ['med', 'pt']);
  assert.deepEqual((await run(() => undefined))[1], ['med', 'pt'], '이번 주 말씀이 없어 묵상이 바로 끝나도');
  assert.deepEqual((await run(() => Promise.reject(new Error('x'))))[1], ['med', 'pt'], '묵상 쪽이 실패해도');
});
