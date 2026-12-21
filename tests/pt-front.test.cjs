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

test('① 앱 배선 — 지연 파일 · 문 갱신 · 첫 화면 단추 · 「내 기록」 · 줄 아이콘 · NEW 가드 · 누름(열람 기록 · 확인 번호 문) · typeof', () => {
  assert.match(APP, /\n  prayTopics: \{ src: "js\/pray-topics\.js", fn: "renderPtHome" \},/, 'LAZY_JS 에 prayTopics 가 없다');
  assert.match(APP, /\nconst PT_KEY = "prayerTopicsOpen:v1";\n/);
  const RA = fnSrc('routeAfterLoad');
  assert.match(RA, /refreshRelayOpen\(\);[^\n]*\n\s*refreshPtOpen\(\);/, 'refreshPtOpen 이 refreshRelayOpen 바로 뒤에 없다');
  const RS = fnSrc('renderSummary');
  assert.match(RS, /id="open-album">[^\n]*\n\s*\$\{ptVisible\(\) \? `<button class="summary-help" id="open-pray-topics">📿 나의 기도제목 2027\$\{newBadge\("pt"\)\}<\/button>` : ""\}\n\s*<button class="summary-help" id="open-ranking">/, '첫 화면 단추가 앨범과 순위 사이에 없다');
  assert.match(APP, /\{ title: "내 기록", ids: \["open-event-list", "open-album", "open-pray-topics", "open-ranking"\] \}/, '「내 기록」에 open-pray-topics 가 없다');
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
