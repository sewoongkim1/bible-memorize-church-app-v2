// 못 보낸 기록 다시 보내기(2026-12-24 친구 「앞으로 빠지지 않으면 됩니다」) — preflight 가 건다
//
//   node --test tests/save-outbox.test.cjs
//
// 사고: 12/24 아침 한 분이 51구절을 다 쓰셨는데 11·12·16번이 서버에 없었다(진도 progress · 기록 challenge_log 둘 다).
//   앱이 저장을 한 번만 시도하고, 실패하면 그 기록을 그대로 잃었다(기기에는 「마침」으로 남아 화면은 멀쩡하다).
// 고침: ① 앱 — 실패한 저장을 기기의 「못 보낸 기록」(save-outbox:v1)에 두고 다시 보낸다
//       ② 서버 — 기록마다 고유 번호(cid)를 받아 두 번 넣지 않고, 다시 온 기록은 쓴 시각(at)으로 넣는다(이틀 안의 것만 · 이레까지는 도착한 날로 받는다)
// app.js·index.ts 는 require() 할 수 없어 두 표식 사이만 잘라 vm 에서 돌린다(본보기 tests/board-report.test.cjs).
// 읽을 것: docs/notes/save-outbox.md
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n');
function cut(source, start, end, where) {
  const s = source.indexOf(start);
  const e = source.indexOf(end);
  assert.ok(s >= 0, where + ' 에서 시작 표식을 못 찾았다 — 이 검사가 낡았다: ' + start);
  assert.ok(e > s, where + ' 에서 끝 표식이 시작보다 뒤에 없다 — 이 검사가 낡았다: ' + end);
  return source.slice(s, e);
}
const J = (x) => JSON.parse(JSON.stringify(x));
const fnBody = (src, head) => {
  const i = src.indexOf(head);
  assert.ok(i >= 0, head + ' 를 못 찾았다 — 이 검사가 낡았다');
  const j = src.indexOf('\n}\n', i);
  assert.ok(j > i, head + ' 의 끝을 못 찾았다');
  return src.slice(i, j + 3);
};

const APP = read('app.js');
const API = read('js/api.js');
const TS = read('supabase/functions/api/index.ts');
const SQL = read('supabase/challenge_log_cid.sql');
const START = '// ── 못 보낸 기록 — 순수 함수 (여기부터) ──';
const END = '// ── 못 보낸 기록 — 순수 함수 (여기까지) ──';

// ── 서버(index.ts) ──
const tsSlice = cut(TS, START, END, 'index.ts');
assert.ok(!/:\s*(any|string|number|boolean|Record|Set)\b/.test(tsSlice),
  'index.ts 못 보낸 기록 순수 구간에 타입 표기가 들어왔다 — node:vm 이 못 돌린다');
const srv = vm.runInContext(tsSlice + '\n;({ SAVE_LATE_MAX_MS, SAVE_LATE_BACK_MS, SAVE_LATE_AHEAD_MS, saveCidOf, saveLateOf, saveWhyOf, saveIsCidDup })', vm.createContext({}));

// ── 앱(app.js) ──
const appSlice = cut(APP, START, END, 'app.js');
const app = vm.runInContext(appSlice +
  '\n;({ SAVE_OUTBOX_KEY, SAVE_OUTBOX_KEEP_MS, SAVE_OUTBOX_MAX, SAVE_OUTBOX_REJECTS, SAVE_RETRY_STEPS, SAVE_SENDING_MS,' +
  ' saveNewCid, saveOutboxTrim, saveFailWhy, saveRetryDelay, saveGotAnswer, saveIsReject, saveOutboxDue })', vm.createContext({}));

const NOW = Date.parse('2026-12-24T08:00:00+09:00');
const iso = (ms) => new Date(ms).toISOString();

test('서버 — 고유 번호(cid)는 글자·숫자·_- 8~40자만 받는다', () => {
  assert.equal(srv.saveCidOf({ cid: 'mj2k3l4m-0a1b2c3d' }), 'mj2k3l4m-0a1b2c3d');
  for (const bad of [undefined, null, '', 'short', 'x'.repeat(41), 'has space 123', "a'; drop table--", 12345678, {}]) {
    assert.equal(srv.saveCidOf({ cid: bad }), null, JSON.stringify(bad) + ' 는 받지 않는다');
  }
  assert.equal(srv.saveCidOf(null), null);
});

test('서버 — 다시 온 기록(late · cid 있음)만 늦은 기록으로 본다 · 쓴 시각은 이틀 안만 · 앞선 시계는 5분까지 지금으로', () => {
  const C = 'mj2k3l4m-0a1b2c3d';
  const L = (at, more) => srv.saveLateOf({ late: 1, cid: C, at, ...(more || {}) }, NOW);
  // 처음 보낸 것은 서버 시각 그대로(기기 시계로 날짜를 옮기지 못하게)
  assert.equal(srv.saveLateOf({ cid: C, at: iso(NOW - 60000) }, NOW), null, 'late 가 없으면 받지 않는다');
  assert.equal(srv.saveLateOf({ late: 1, at: iso(NOW - 60000) }, NOW), null, 'cid 없이 late 만 붙여서는 쓴 시각을 받지 않는다');
  assert.equal(srv.saveLateOf({ late: 1, cid: 'bad cid', at: iso(NOW - 60000) }, NOW), null);
  assert.deepEqual(J(L(iso(NOW - 90 * 60000))), { at: iso(NOW - 90 * 60000), lateMin: 90 });
  // 이틀 경계 — 안쪽은 쓴 시각으로, 넘으면 도착한 날로 세되 얼마나 늦었는지는 남긴다
  assert.equal(L(iso(NOW - srv.SAVE_LATE_BACK_MS)).at, iso(NOW - srv.SAVE_LATE_BACK_MS), '꼭 이틀 전은 쓴 시각으로');
  assert.deepEqual(J(L(iso(NOW - srv.SAVE_LATE_BACK_MS - 60000))), { at: null, lateMin: 2881 }, '이틀이 넘으면 서버 시각으로(at null)');
  assert.ok(srv.SAVE_LATE_BACK_MS <= 2 * 86400000, '쓴 시각을 받아 주는 폭을 넓히지 말 것 — 지난 날 채우기가 그만큼 쉬워진다(노트 「⚠️ 손댈 때」)');
  // 이레 경계
  assert.ok(L(iso(NOW - srv.SAVE_LATE_MAX_MS)), '꼭 이레 전까지는 늦은 기록');
  assert.equal(L(iso(NOW - srv.SAVE_LATE_MAX_MS - 1000)), null, '이레가 넘으면 늦은 기록으로 보지 않는다');
  assert.equal(L(iso(NOW - srv.SAVE_LATE_MAX_MS + 1000)).lateMin, 10080, 'late_min 은 smallint 안(이레 = 10080분)');
  // 기기 시계가 조금 앞서면 지금으로 맞춘다 · 많이 앞서면 받지 않는다
  assert.deepEqual(J(L(iso(NOW + 30000))), { at: iso(NOW), lateMin: 0 });
  assert.equal(L(iso(NOW + srv.SAVE_LATE_AHEAD_MS + 1000)), null);
  for (const bad of [undefined, '', 'yesterday', 20261224, null]) assert.equal(L(bad), null, JSON.stringify(bad) + ' 는 시각이 아니다');
});

test('서버 — 실패 까닭(why)은 소문자·숫자 12자까지만(로그에 남의 글이 들어가지 않게)', () => {
  assert.equal(srv.saveWhyOf({ why: 'http503' }), 'http503');
  assert.equal(srv.saveWhyOf({ why: 'net' }), 'net');
  for (const bad of ['Has Space', 'x'.repeat(13), '<b>', 5, undefined]) assert.equal(srv.saveWhyOf({ why: bad }), '');
});

test('서버 — saveProgress · challenge 가 같은 넣기 함수(challengeLogInsert)를 쓰고, 다시 온 기록은 먼저 있는지 본다', () => {
  const sp = fnBody(TS, 'async function saveProgress(b: any) {');
  const ch = fnBody(TS, 'async function challenge(b: any) {');
  for (const [name, f] of [['saveProgress', sp], ['challenge', ch]]) {
    assert.match(f, /challengeLogInsert\(/, name + ' 가 challengeLogInsert 를 쓰지 않는다');
    assert.match(f, /challengeLogHas\(/, name + ' 가 다시 온 기록이 이미 있는지 보지 않는다');
    assert.ok(!/from\("challenge_log"\)\s*\.insert/.test(f), name + ' 가 challenge_log 에 직접 넣는다 — cid 확인을 지나친다');
  }
  // 다시 온 기록이 진도를 낮추면 안 된다(2단계 저장이 3단계 저장보다 늦게 도착하는 경우)
  assert.match(sp, /if \(b\.late\)[\s\S]*?from\("progress"\)\.select\("stage"\)/, 'saveProgress 가 늦게 온 기록으로 진도를 낮출 수 있다');
  const ins = fnBody(TS, 'async function challengeLogInsert(');
  assert.match(ins, /23505/, '같은 cid 가 동시에 두 번 와도(탭 둘) 한 줄만 — 고유 색인 위반은 「이미 있음」');
  // 「이미 있음」은 cid 색인에서 난 23505 만 — 다른 제약 위반까지 삼키면 안 들어간 기록에 ok 가 나간다
  assert.match(ins, /const isCidDup = \(e: any\) => saveIsCidDup\(e, cur\.cid\);/);
  assert.match(ins, /if \(isCidDup\(error\)\) return "dup";\n  if \(error && \(error as any\)\.code !== "23505" && fallbackMode/, '23505 는 방식 되돌리기 길로 보내지 않는다');
  assert.ok(!/code === "23505"\) return "dup"/.test(ins), '23505 를 제약 구분 없이 「이미 있음」으로 답한다');
  const dupMsg = 'duplicate key value violates unique constraint "challenge_log_user_cid_uq"';
  assert.equal(srv.saveIsCidDup({ code: '23505', message: dupMsg }, 'c1234567'), true);
  assert.equal(srv.saveIsCidDup({ code: '23505', message: 'x', details: 'challenge_log_user_cid_uq' }, 'c1234567'), true);
  assert.equal(srv.saveIsCidDup({ code: '23505', message: 'duplicate key value violates unique constraint "challenge_log_pkey"' }, 'c1234567'), false, '기본키 충돌은 「이미 있음」이 아니다');
  assert.equal(srv.saveIsCidDup({ code: '23505', message: dupMsg }, undefined), false, 'cid 를 싣지 않은 줄은 cid 색인에 걸릴 수 없다');
  assert.equal(srv.saveIsCidDup({ code: '23514', message: dupMsg }, 'c1234567'), false);
  assert.equal(srv.saveIsCidDup(null, 'c1234567'), false);
  // 이틀~이레 늦은 암송 줄(late.at = null)이 progress.updated_at(not null)에 null 을 넣으면 500 → 이레 뒤 버려진다
  assert.match(sp, /updated_at: late && late\.at \? late\.at : new Date\(\)\.toISOString\(\)/, 'saveProgress 가 이틀 넘게 늦은 기록의 진도 시각을 비워 넣는다');
  assert.match(ins, /if \(late\.at\) cur\.created_at = late\.at/, '이틀 넘게 늦은 기록은 created_at 을 싣지 않는다(서버 시각)');
  assert.match(ins, /delete cur\.cid/, '칸(cid · late_min)이 아직 없는 DB 에서도 기록은 들어가야 한다');
  assert.ok(!/user_id|cid/.test((/console\.log\("late-save"[^\n]*/.exec(TS) || [''])[0].replace('"late-save"', '')),
    '늦은 기록 로그에 계정 번호·고유 번호를 찍지 않는다');
});

test('SQL — 칸 둘은 비워 둘 수 있고, 고유 색인은 (user_id, cid) · cid 가 있는 줄만', () => {
  assert.match(SQL, /add column if not exists cid text;/);
  assert.match(SQL, /add column if not exists late_min smallint;/);
  assert.match(SQL, /create unique index if not exists challenge_log_user_cid_uq\s+on public\.challenge_log \(user_id, cid\) where cid is not null;/);
  assert.ok(!/not null default|grant |to authenticated|to anon/i.test(SQL), '권한을 열거나 옛 줄을 채우지 않는다');
});

test('앱 — 고유 번호는 서버가 받는 꼴이고 매번 다르다', () => {
  const a = app.saveNewCid(NOW, 0.123456789), b = app.saveNewCid(NOW, 0.987654321);
  assert.notEqual(a, b);
  for (const c of [a, b, app.saveNewCid(0, 0), app.saveNewCid(NOW, 0.999999999999)]) {
    assert.equal(srv.saveCidOf({ cid: c }), c, c + ' 를 서버가 받지 않는다');
  }
});

test('앱 — 못 보낸 기록함: 이레 넘은 것 · 깨진 것은 버리고, 가득 차면 오래된 것부터', () => {
  const rec = (i, ago) => ({ cid: 'c' + String(i).padStart(8, '0'), u: 'u1', a: 'saveProgress', p: { verse_no: i }, at: iso(NOW - ago) });
  const list = [rec(1, app.SAVE_OUTBOX_KEEP_MS + 1000), rec(2, 60000), null, { cid: 'x' }, rec(3, 1000)];
  assert.deepEqual(J(app.saveOutboxTrim(list, NOW)).map((r) => r.p.verse_no), [2, 3]);
  const many = Array.from({ length: app.SAVE_OUTBOX_MAX + 5 }, (_, i) => rec(i, 1000));
  const kept = app.saveOutboxTrim(many, NOW);
  assert.equal(kept.length, app.SAVE_OUTBOX_MAX);
  assert.equal(kept[0].p.verse_no, 5, '오래된 앞쪽 다섯을 버린다');
  assert.deepEqual(J(app.saveOutboxTrim('garbage', NOW)), []);
  assert.equal(app.SAVE_OUTBOX_KEEP_MS, srv.SAVE_LATE_MAX_MS, '앱이 두는 기간 = 서버가 늦은 기록으로 받아 주는 기간');
});

test('앱 — 실패 까닭: 시간 초과 · 서버 응답(http + 번호) · 통신 끊김', () => {
  assert.equal(app.saveFailWhy({ timeout: true }), 'timeout');
  assert.equal(app.saveFailWhy({ status: 503 }), 'http503');
  assert.equal(app.saveFailWhy(new TypeError('Failed to fetch')), 'net');
  assert.equal(app.saveFailWhy(undefined), 'net');
  for (const w of ['timeout', 'http503', 'net']) assert.equal(srv.saveWhyOf({ why: w }), w, w + ' 를 서버가 받지 않는다');
});

test('앱 — 버리는 셈은 4xx 거절만(408 · 429 빼고) · 서버 오류와 통신 끊김은 세지 않는다', () => {
  for (const w of ['http400', 'http404', 'http422']) assert.equal(app.saveIsReject(w), true, w);
  for (const w of ['http500', 'http502', 'http503', 'http546', 'http408', 'http429', 'net', 'timeout', '', undefined]) {
    assert.equal(app.saveIsReject(w), false, w + ' 를 거절로 세면 서버가 아픈 동안 기록을 버린다');
  }
  for (const w of ['http500', 'http400']) assert.equal(app.saveGotAnswer(w), true);
  for (const w of ['net', 'timeout', '']) assert.equal(app.saveGotAnswer(w), false);
});

test('앱 — 지금 보낼 줄: 그분의 줄만 · 방금 보내기 시작한 줄(답을 기다리는 중)은 뺀다', () => {
  const r = (cid, u, s) => ({ cid, u, a: 'saveProgress', p: {}, at: iso(NOW), s });
  const list = [r('a', 'u1', 0), r('b', 'u1', NOW - 5000), r('c', 'u1', NOW - app.SAVE_SENDING_MS), r('d', 'u2', 0), r('e', 'u1', NOW + 60000)];
  assert.deepEqual(J(app.saveOutboxDue(list, 'u1', NOW)).map((x) => x.cid), ['a', 'c', 'e'], '시계가 뒤로 간 기기(s 가 앞날)는 빼지 않는다');
});

test('앱 — 다시 보내는 간격은 점점 길어지다 마지막 값에 머문다', () => {
  const s = J(app.SAVE_RETRY_STEPS);
  assert.ok(s.length >= 3 && s.every((v, i) => i === 0 || v > s[i - 1]), '간격이 길어지지 않는다');
  assert.ok(s[0] >= 3000 && s[s.length - 1] <= 10 * 60000);
  assert.equal(app.saveRetryDelay(0), s[0]);
  assert.equal(app.saveRetryDelay(99), s[s.length - 1]);
});

test('앱 — 암송(postProgress) · 도전(postChallenge) 저장이 실패하면 기록함에 넣고, 성공하면 밀린 것을 보낸다', () => {
  for (const head of ['function postProgress(no, stage, mode, lang) {', 'function postChallenge(verse, mode) {']) {
    const f = fnBody(APP, head);
    assert.match(f, /saveRecNew\(/, head + ' 가 고유 번호를 만들지 않는다');
    assert.match(f, /\{ cid: rec\.cid \}/, head + ' 가 고유 번호를 보내지 않는다');
    assert.match(f, /saveOutboxAdd\(rec\);[\s\S]*?api\.(saveProgress|challenge)\(/, head + ' 가 보내기 전에 먼저 적지 않는다 — 답이 오기 전에 앱이 닫히면 잃는다');
    assert.match(f, /\.then\(\(d\) => \{\s*saveOutboxDone\(rec\.cid\);/, head + ' 가 성공한 줄을 맨 먼저 지우지 않는다');
    assert.match(f, /\.catch\(\(e\) => \{[\s\S]*?saveOutboxPut\(rec, e\)/, head + ' 가 실패한 기록에 까닭을 적지 않는다');
    assert.match(f, /\.then\(\(d\) => \{[\s\S]*?saveOutboxFlushSoon\(/, head + ' 가 성공한 뒤 밀린 기록을 보내지 않는다');
  }
  const flush = fnBody(APP, 'async function saveOutboxFlush() {');
  assert.match(flush, /late: 1/, '다시 보낼 때 late 를 싣지 않으면 서버가 쓴 시각을 받지 않는다');
  assert.match(flush, /r\.u === u\.user_id/, '지금 로그인한 분의 기록만 보낸다');
  assert.ok(!/maybeShowDailyMilestone/.test(flush), '밀린 기록으로 「오늘 N회」 축하 창을 띄우지 않는다');
  assert.match(APP, /addEventListener\("online", \(\) => saveOutboxWake\(/, '통신이 돌아오면 바로 보낸다(간격도 처음부터)');
  assert.match(APP, /addEventListener\("visibilitychange", \(\) => \{ if \(!document\.hidden\) saveOutboxWake\(/, '앱으로 돌아오면 바로 보낸다(간격도 처음부터)');
});

test('앱 — 저장 부름은 20초에 끊고(멈춘 요청이 기록을 붙잡지 않게), 오류에 응답 번호를 싣는다', () => {
  const f = fnBody(API, 'async function supaCall(action, payload = {}, opts) {');
  assert.match(f, /e\.status = res\.status/);
  assert.match(f, /e\.timeout = true/);
  assert.match(API, /const SAVE_CALL_OPTS = \{ timeoutMs: 20000, keepalive: true \};/);
  assert.match(f, /keepalive: true/, '화면이 닫혀도 보내던 저장은 끝까지 가게');
  assert.match(f, /Promise\.race\(/, 'AbortController 가 없는 옛 기기도 기다리기를 그만둔다(안 그러면 다시 보내기가 멈춘다)');
  assert.ok(app.SAVE_SENDING_MS > 20000, '「보내는 중」으로 보는 시간이 저장 부름의 시간 제한(20초)보다 길어야 같은 줄을 겹쳐 보내지 않는다');
  // 다시 보내기(late)는 keepalive 없이 — 처음 보내기가 keepalive 때문에 실패하는 옛 브라우저도 이 길로는 들어간다
  assert.match(API, /const SAVE_RETRY_OPTS = \{ timeoutMs: 20000 \};/);
  assert.match(API, /saveProgress: \(user_id, verse_no, stage, mode, lang, x\) => supaCall\("saveProgress", \{ user_id, verse_no, stage, mode, lang, \.\.\.\(x \|\| \{\}\) \}, x && x\.late \? SAVE_RETRY_OPTS : SAVE_CALL_OPTS\)/);
  assert.match(API, /challenge: \(user_id, verse_no, mode, score, x\) => supaCall\("challenge", \{ user_id, verse_no, mode, score, \.\.\.\(x \|\| \{\}\) \}, x \? \(x\.late \? SAVE_RETRY_OPTS : SAVE_CALL_OPTS\) : undefined\)/);
});

// ── 보내기 흐름 — 기록함 구간 전체를 가짜 통신 · 가짜 저장소로 돌린다 ──
function harness(userId) {
  const src = cut(APP, START, '\n// ------------------------------------------------------------\n// 모달 확인', 'app.js');   // 순수 함수부터 맨 끝 saveOutboxFlushSoon(6000) 까지
  assert.match(src, /saveOutboxFlushSoon\(6000\);\s*$/, '구간 끝이 달라졌다 — 이 검사가 낡았다');
  const store = new Map();
  const calls = [];
  const h = {
    store, calls, timers: [], status: [], todayReloads: 0, user: userId,
    behave: () => ({ ok: true }),   // (action, x, args) → 값 또는 던질 오류
  };
  const call = (action) => (...args) => {
    const x = args[args.length - 1];
    calls.push({ action, verse: args[1], x });
    try { return Promise.resolve(h.behave(action, x, args)); } catch (e) { return Promise.reject(e); }
  };
  const ctx = vm.createContext({
    window: { addEventListener() {}, api: {} },
    document: { addEventListener() {}, hidden: false },
    localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => { store.set(k, String(v)); } },
    setTimeout: (fn, ms) => { h.timers.push(ms); return h.timers.length; },
    clearTimeout() {},
    loadUser: () => (h.user ? { user_id: h.user } : null),
    saveSyncStatus: (state, msg) => h.status.push([state, msg]),
    loadTodayCount: () => { h.todayReloads++; },
    api: { saveProgress: call('saveProgress'), challenge: call('challenge') },
  });
  h.fn = vm.runInContext(src + '\n;({ saveRecNew, saveOutboxAdd, saveOutboxDone, saveOutboxPut, saveOutboxRehome, saveOutboxFlush, saveOutboxWake, saveOutboxLoad, SAVE_OUTBOX_KEY })', ctx);
  h.list = () => J(h.fn.saveOutboxLoad());
  // 다른 분이 남긴 줄을 기록함에 심는다(saveOutboxPut 은 지금 로그인한 분의 줄만 새로 넣는다)
  h.seed = (u, verse, a) => {
    const r = { ...h.fn.saveRecNew(u, a || 'saveProgress', a === 'challenge' ? { verse_no: verse, mode: 'typing' } : { verse_no: verse, stage: 3, mode: 'typing', lang: 'ko' }), why: 'net', s: 0 };
    store.set(h.fn.SAVE_OUTBOX_KEY, JSON.stringify(h.fn.saveOutboxLoad().concat([r])));
    return r;
  };
  return h;
}
const netErr = () => new TypeError('Failed to fetch');
const httpErr = (s) => Object.assign(new Error('HTTP ' + s), { status: s });

test('흐름 — 실패한 두 건이 쓴 차례대로 late · 쓴 시각 · 같은 고유 번호로 다시 간다', async () => {
  const h = harness('u1');
  const a = h.fn.saveRecNew('u1', 'saveProgress', { verse_no: 11, stage: 3, mode: 'typing', lang: 'ko' });
  const b = h.fn.saveRecNew('u1', 'challenge', { verse_no: 12, mode: 'typing' });
  assert.equal(h.fn.saveOutboxPut(a, netErr()), true);
  assert.equal(h.fn.saveOutboxPut(b, Object.assign(new Error('timeout'), { timeout: true })), true);
  assert.equal(h.list().length, 2);
  await h.fn.saveOutboxFlush();
  assert.deepEqual(h.calls.map((c) => [c.action, c.verse]), [['saveProgress', 11], ['challenge', 12]]);
  assert.deepEqual(J(h.calls[0].x), { cid: a.cid, at: a.at, late: 1, why: 'net' });
  assert.equal(h.calls[1].x.why, 'timeout');
  assert.equal(h.list().length, 0, '보낸 줄은 기록함에서 뺀다');
  assert.equal(h.todayReloads, 1, '「오늘 N회」를 서버 수로 다시 맞춘다');
  assert.match(h.status[h.status.length - 1][1], /2건/);
});

test('흐름 — 통신이 끊겨 있으면 첫 줄에서 멈추고 모두 남긴다(다음 때를 잡는다)', async () => {
  const h = harness('u1');
  h.fn.saveOutboxPut(h.fn.saveRecNew('u1', 'saveProgress', { verse_no: 11, stage: 3, mode: 'typing', lang: 'ko' }), netErr());
  h.fn.saveOutboxPut(h.fn.saveRecNew('u1', 'saveProgress', { verse_no: 12, stage: 3, mode: 'typing', lang: 'ko' }), netErr());
  h.behave = () => { throw netErr(); };
  const before = h.timers.length;
  await h.fn.saveOutboxFlush();
  assert.equal(h.calls.length, 1, '둘째는 보내 보지 않는다');
  assert.equal(h.list().length, 2);
  assert.ok(h.timers.length > before, '다음에 다시 보낼 때를 잡지 않았다');
  assert.equal(h.todayReloads, 0);
});

test('흐름 — 통신이 돌아오면(앱으로 돌아오면) 늘어난 간격을 버리고 8초 · 30초부터 다시 센다', async () => {
  const h = harness('u1');
  h.seed('u1', 51);
  h.behave = () => { throw netErr(); };
  for (let i = 0; i < 6; i++) await h.fn.saveOutboxFlush();   // 끊겨 있는 동안 — 간격이 끝까지 늘어난다
  const s = app.SAVE_RETRY_STEPS;
  assert.equal(h.timers[h.timers.length - 1], s[s.length - 1], '끊겨 있는 동안 간격이 마지막 값(5분)까지 늘어나지 않았다 — 이 검사가 낡았다');
  h.fn.saveOutboxWake(1000);                                   // 통신이 돌아왔다
  assert.equal(h.timers[h.timers.length - 1], 1000);
  await h.fn.saveOutboxFlush();                                // 통신이 아직 덜 잡혀 그 한 번이 실패
  assert.equal(h.timers[h.timers.length - 1], s[0], '통신이 돌아온 직후의 실패 뒤에 5분을 기다린다(안 들어온 것처럼 보인다)');
  await h.fn.saveOutboxFlush();
  assert.equal(h.timers[h.timers.length - 1], s[1]);
  h.behave = () => ({ ok: true });
  await h.fn.saveOutboxFlush();
  assert.equal(h.list().length, 0);
});

test('흐름 — 서버 오류(500)는 몇 번이 와도 버리지 않고, 뒤의 줄은 간다', async () => {
  const h = harness('u1');
  h.fn.saveOutboxPut(h.fn.saveRecNew('u1', 'saveProgress', { verse_no: 11, stage: 3, mode: 'typing', lang: 'ko' }), netErr());
  h.fn.saveOutboxPut(h.fn.saveRecNew('u1', 'saveProgress', { verse_no: 12, stage: 3, mode: 'typing', lang: 'ko' }), netErr());
  h.behave = (action, x, args) => { if (args[1] === 11) throw httpErr(500); return { ok: true }; };
  await h.fn.saveOutboxFlush();
  assert.deepEqual(h.calls.map((c) => c.verse), [11, 12]);
  assert.deepEqual(h.list().map((r) => [r.p.verse_no, r.rej, r.why]), [[11, 0, 'http500']]);
  for (let i = 0; i < 20; i++) await h.fn.saveOutboxFlush();
  assert.deepEqual(h.list().map((r) => [r.p.verse_no, r.rej]), [[11, 0]], '서버가 아픈 동안에는 버리지 않는다(2026-12-24 검토 — 28분 장애에 다 버렸다)');
  h.behave = () => ({ ok: true });
  await h.fn.saveOutboxFlush();
  assert.equal(h.list().length, 0, '서버가 나으면 들어간다');
});

test('흐름 — 서버가 「안 받는다」(400)고 여덟 번 답한 줄만 버린다', async () => {
  const h = harness('u1');
  h.fn.saveOutboxPut(h.fn.saveRecNew('u1', 'saveProgress', { verse_no: 11, stage: 3, mode: 'typing', lang: 'ko' }), netErr());
  h.behave = () => { throw httpErr(400); };
  for (let i = 0; i < 7; i++) await h.fn.saveOutboxFlush();
  assert.equal(h.list()[0].rej, 7);
  await h.fn.saveOutboxFlush();
  assert.equal(h.list().length, 0, '여덟 번째 거절에서 버린다');
});

test('흐름 — 보내기 전에 먼저 적는다: 답을 기다리는 줄은 건드리지 않고, 답 없이 남은 줄은 다음에 다시 보낸다', async () => {
  const h = harness('u1');
  const a = h.fn.saveRecNew('u1', 'saveProgress', { verse_no: 11, stage: 3, mode: 'typing', lang: 'ko' });
  assert.equal(h.fn.saveOutboxAdd(a), true);
  assert.equal(h.list().length, 1, '보내기 전에 이미 기록함에 있다');
  const before = h.timers.length;
  await h.fn.saveOutboxFlush();
  assert.equal(h.calls.length, 0, '방금 보내기 시작한 줄을 겹쳐 보내지 않는다');
  assert.ok(h.timers.length > before, '답이 왔는지 나중에 보도록 때를 잡는다');
  // 답이 오기 전에 앱이 닫혔다 — 다음에 열었을 때(보내기 시작한 지 오래됨) 다시 보낸다
  const stale = h.list().map((r) => ({ ...r, s: r.s - 60000 }));
  h.store.set(h.fn.SAVE_OUTBOX_KEY, JSON.stringify(stale));
  await h.fn.saveOutboxFlush();
  assert.deepEqual(h.calls.map((c) => [c.verse, c.x.late, c.x.cid]), [[11, 1, a.cid]]);
  assert.equal(h.list().length, 0);
  // 성공하면 지운다 · 실패하면 같은 줄에 까닭을 적는다(줄이 둘이 되지 않는다)
  const b = h.fn.saveRecNew('u1', 'challenge', { verse_no: 12, mode: 'typing' });
  h.fn.saveOutboxAdd(b); h.fn.saveOutboxDone(b.cid);
  assert.equal(h.list().length, 0);
  const c = h.fn.saveRecNew('u1', 'challenge', { verse_no: 13, mode: 'typing' });
  h.fn.saveOutboxAdd(c); h.fn.saveOutboxPut(c, netErr());
  assert.deepEqual(h.list().map((r) => [r.p.verse_no, r.why, r.s]), [[13, 'net', 0]]);
});

test('흐름 — 이레 넘은 줄은 누구 것이든 보낼 때 실제로 지운다 · 회원 합치기로 번호가 바뀌면 줄도 옮긴다', async () => {
  const h = harness('u2');
  const old = h.fn.saveRecNew('u1', 'saveProgress', { verse_no: 11, stage: 3, mode: 'typing', lang: 'ko' });
  old.at = new Date(Date.now() - 8 * 86400000).toISOString();
  const mine = h.fn.saveRecNew('u2', 'saveProgress', { verse_no: 12, stage: 3, mode: 'typing', lang: 'ko' });
  h.store.set(h.fn.SAVE_OUTBOX_KEY, JSON.stringify([old, mine]));
  await h.fn.saveOutboxFlush();
  assert.equal(h.list().length, 0, '앞사람의 낡은 줄(계정 번호가 든 줄)이 기기에 남았다');
  assert.deepEqual(h.calls.map((c) => c.verse), [12]);
  const m = harness('new');
  m.seed('old', 11); m.seed('other', 12);
  m.timers.length = 0;
  m.fn.saveOutboxRehome('old', 'new');
  assert.deepEqual(m.list().map((r) => r.u), ['new', 'other'], '다른 분의 줄은 건드리지 않는다');
  assert.deepEqual(m.timers, [1000], '옮긴 줄을 곧 보내게 때를 잡는다');
  await m.fn.saveOutboxFlush();
  assert.deepEqual(m.calls.map((c) => c.verse), [11]);
  // 보내는 도중에 번호가 바뀌었다(느린 로그인 답) — 끝에서 「남았나」를 새 번호로 세어 다음 때를 잡는다
  const g = harness('old');
  g.seed('old', 11);
  g.behave = () => { g.user = 'new'; g.fn.saveOutboxRehome('old', 'new'); throw httpErr(500); };   // 옛 번호는 서버가 500(없는 계정)
  g.timers.length = 0;
  await g.fn.saveOutboxFlush();
  assert.deepEqual(g.list().map((r) => r.u), ['new'], '옮긴 번호가 보내기 뒤처리에서 되돌아갔다');
  assert.ok(g.timers.length >= 2 && g.timers[g.timers.length - 1] > 0, '합치기 도중이던 줄의 다음 보내기 때가 안 잡혔다');
  assert.match(fnBody(APP, 'function applyServerUser(previous, data) {'), /data\.merged_from === previous\.user_id &&\s*typeof saveOutboxRehome === "function"\) saveOutboxRehome\(previous\.user_id, data\.user_id\)/);
});

test('「내 정보 지우기」가 기록함을 지운다(줄마다 계정 번호가 들어 있다)', () => {
  const f = fnBody(APP, 'function clearPersonalData() {');
  assert.match(f, new RegExp('"' + app.SAVE_OUTBOX_KEY + '"'), 'clearPersonalData 의 지울 목록에 기록함 키가 없다');
  // 지운 뒤에, 가고 있던 저장이 뒤늦게 실패해도 줄을 되살리지 않는다(앞사람 계정 번호가 기기에 다시 남는다)
  const h = harness('u1');
  const rec = h.fn.saveRecNew('u1', 'saveProgress', { verse_no: 11, stage: 3, mode: 'typing', lang: 'ko' });
  h.fn.saveOutboxAdd(rec);
  h.store.delete(h.fn.SAVE_OUTBOX_KEY); h.user = null;          // 「내 정보 지우기」
  assert.equal(h.fn.saveOutboxPut(rec, netErr()), false);
  assert.equal(h.list().length, 0, '지운 기록함에 앞사람 줄이 되살아났다');
  h.user = 'u2';                                                 // 다음 분이 로그인한 뒤에 실패가 도착해도 같다
  assert.equal(h.fn.saveOutboxPut(rec, netErr()), false);
  assert.equal(h.list().length, 0);
  // 먼저 적기를 못 했던(저장소가 잠깐 막힌) 내 줄은 실패했을 때 넣는다
  h.user = 'u1';
  assert.equal(h.fn.saveOutboxPut(rec, netErr()), true);
  assert.deepEqual(h.list().map((r) => r.u), ['u1']);
});

test('흐름 — 다른 분의 기록은 보내지 않고 남겨 둔다 · 로그인 전에는 아무것도 하지 않는다', async () => {
  const h = harness('u2');
  h.seed('u1', 11);
  await h.fn.saveOutboxFlush();
  assert.equal(h.calls.length, 0);
  assert.equal(h.list().length, 1);
  const out = harness(null);
  out.seed('u1', 11);
  await out.fn.saveOutboxFlush();
  assert.equal(out.calls.length, 0);
});
