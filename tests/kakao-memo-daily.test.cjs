// 💬 카톡으로 묵상 받기 — 매일 회차 kmDaily(가짜 시계 · 가짜 db · 가짜 카카오)(2026-12-24 · docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md 「매일 회차」 · 「카카오 결과 나누기」)
//
//   node --test tests/kakao-memo-daily.test.cjs
//
// ⚠️ 꾸러미를 쓰지 않는다(node:test·node:assert·node:fs·node:path·node:vm·node:crypto 뿐) — tools/preflight.py 가 배포 앞 그물에 건다.
//
// 무엇을 지키나
//   ① 정리는 늘 먼저 · 문 닫힘 · 못 읽음 · run 표시 · push_log 한 줄
//   ② 문 "on" 은 모두 · "test" 는 명단만(p_only) · 빈 명단 no-testers · 명단 못 읽음 tester-read-fail
//   ③ no-key · not-ready · 묵상 못 읽음
//   ④ 성공 — 카드 · sent_on · claimed_at 비움 · 한 사람 갱신 한 번 · 같은 날 두 번 안 감 · 20명 넘으면 잡기를 되풀이
//   ⑤ 새 refresh token 은 보내기 전에 먼저 저장 · 저장 두 번 실패 savefail · 그사이 꺼짐 changed · 옛 판 줄은 새 토큰 없이도 지금 판으로
//   ⑥ 결과 나누기 — 사람 끊김(token · scope · not-talk-user) · 일시 잡힌 채 · 모름 = 보냄 · 그 밖 줄 그대로 · 갱신이 됐으면 last_ok_at
//   ⑦ 시스템 오류 — 회차 멈춤 · 토큰 그대로 · system: · 보낸 뒤 sent_on 을 못 적음 sent-write
//   ⑧ 차단기 — 처음 10명 가운데 5명 이상 끊김이면 표시하지 않고 멈춤
//   ⑨ 시간 한도 — 한 분을 시작하기 전마다 · 남은 분은 remaining(잡힌 채)
//   ⑩ 어린 부서가 됐으면 철회 + 줄 삭제
//   ⑪ 기록 · 파일 꼴 — push_log 에 uuid · 토큰 없음 · mode kakao-daily · dailyPushContent · latestVerse 를 부르지 않는다
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), nodeCrypto = require('node:crypto');

const DIR = path.resolve(__dirname, '..', 'supabase', 'functions', 'api');
const SRC = fs.readFileSync(path.join(DIR, 'kakao-memo.ts'), 'utf8').replace(/\r\n/g, '\n');
const CODE = SRC.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');   // 주석 줄을 뺀 코드 — 주석은 「부르지 않는다」고 금지 낱말을 적을 수 있다
const J = (x) => JSON.parse(JSON.stringify(x));
const CTX = () => vm.createContext({ crypto: globalThis.crypto, TextEncoder, TextDecoder, atob, btoa, AbortSignal, URLSearchParams });
const F = vm.runInContext(SRC.replace(/^export /gm, '') + '\n;({ kmDaily, kmConf, kmSealToken, kmOpenToken, kmNoteGet, KM_BATCH, KM_RUN_BUDGET_MS, KM_BREAKER })', CTX());
const KAUTH = 'https://kauth.kakao.com', KAPI = 'https://kapi.kakao.com';

// ── 가짜 db — 처리 함수가 쓰는 만큼만(from: select/eq/in/is/order/limit/maybeSingle/insert/update(+select)/delete · rpc 셋) ──
const UID = '11111111-1111-4111-8111-111111111111';
const UID2 = '22222222-2222-4222-8222-222222222222';
const UID3 = '33333333-3333-4333-8333-333333333333';   // users 에 없는 계정
const STORE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const storeUid = (v) => { const s = String(v == null ? '' : v).trim().toLowerCase(); return STORE_UUID.test(s) ? s : ''; };   // index.ts storeUid 와 같다
const UUID_ANY = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const T0 = Date.parse('2027-01-10T20:00:00Z');   // 2027-01-11 05:00 KST
const ENV = {
  KAKAO_MEMO_REST_KEY: 'rest-key-test', KAKAO_MEMO_CLIENT_SECRET: 'client-secret-test',
  KAKAO_MEMO_REDIRECT: 'http://localhost:8765/kakao/', KAKAO_MEMO_ENC_KEY: nodeCrypto.randomBytes(32).toString('base64'), KAKAO_MEMO_KEY_VER: '1',
};
const KAKAO_ID = 4199999999;   // 가짜 /v2/user/me 의 회원번호 — 어떤 응답에도 나오면 안 된다
function mkSt(extra) {
  const user = (id, more) => Object.assign({ id, type: '교구', bu: '', grade: '', guardian_ok_at: null }, more || {});
  return Object.assign({
    t: T0, step: 0, env: Object.assign({}, ENV), pin: null, testers: [], testersThrow: false, dbFail: null, rpcFail: {},
    tables: { app_config: [{ key: 'kakaoMemoOpen', value: 'on' }], users: [user(UID), user(UID2)], kakao_memo_links: [], push_log: [] },
    dblog: [], updates: [], fetches: [], kakao: {}, medArgs: [], claimArgs: [], cleanArgs: null, cleaned: 0,
    med: { ok: true, ready: true, date: '2027-01-11', dayLabel: '월', heading: '말씀 앞에 서는 아침', message: '묵상 글', question: '오늘 무엇을 내려놓을까요?', sermonTitle: '시험 설교', usingPrev: false },
  }, extra || {});
}
const envOf = (st) => (k) => (st.env[k] == null ? '' : String(st.env[k]));
function setDoor(st, v) {
  st.tables.app_config = st.tables.app_config.filter((r) => r.key !== 'kakaoMemoOpen');
  if (v !== undefined) st.tables.app_config.push({ key: 'kakaoMemoOpen', value: v });
}
function mkDb(st) {
  const T = st.tables;
  const hit = (row, f) => f.every(([op, c, v]) => (op === 'eq' ? row[c] === v : op === 'in' ? v.includes(row[c]) : (row[c] == null ? null : row[c]) === v));
  const run = (q) => {
    if (st.dbFail && st.dbFail(q)) return { data: null, error: { message: 'boom' } };
    const rows = T[q.table];
    if (!rows) throw new Error('가짜 db 가 모르는 표: ' + q.table);
    if (q.op === 'select') {
      let out = rows.filter((r) => hit(r, q.f));
      if (q.order) out = out.slice().sort((a, b) => (String(a[q.order]) < String(b[q.order]) ? -1 : 1));
      if (q.limit != null) out = out.slice(0, q.limit);
      if (q.head) return { data: null, error: null, count: out.length };
      const cols = q.cols === '*' ? null : q.cols.split(',');
      const pick = (r) => (cols ? Object.fromEntries(cols.map((c) => [c, r[c] === undefined ? null : r[c]])) : J(r));
      if (q.single) return { data: out[0] ? pick(out[0]) : null, error: null };
      return { data: out.map(pick), error: null };
    }
    st.dblog.push(q.table + '.' + q.op);
    if (q.op === 'insert') { rows.push(J(q.row)); return { data: null, error: null }; }
    if (q.op === 'update') {
      const got = rows.filter((r) => hit(r, q.f));
      st.updates.push({ table: q.table, keys: Object.keys(q.patch).sort(), n: got.length, fetchesBefore: st.fetches.length });
      for (const r of got) Object.assign(r, J(q.patch));
      return { data: q.ret ? got.map((r) => ({ user_id: r.user_id })) : null, error: null };
    }
    if (q.op === 'delete') {
      const keep = rows.filter((r) => !hit(r, q.f));
      rows.splice(0, rows.length, ...keep);
      return { data: null, error: null };
    }
    throw new Error('가짜 db 가 모르는 질의: ' + JSON.stringify(q));
  };
  const from = (table) => {
    const q = { table, op: 'select', cols: '*', f: [], single: false };
    const b = {
      select(cols, opts) { if (q.op === 'select') { q.cols = cols || '*'; if (opts && opts.head) q.head = true; } else q.ret = true; return b; },
      insert(row) { q.op = 'insert'; q.row = row; return b; },
      update(patch) { q.op = 'update'; q.patch = patch; return b; },
      delete() { q.op = 'delete'; return b; },
      eq(c, v) { q.f.push(['eq', c, v]); return b; },
      in(c, v) { q.f.push(['in', c, v]); return b; },
      is(c, v) { q.f.push(['is', c, v]); return b; },
      order(c) { q.order = c; return b; },
      limit(n) { q.limit = n; return b; },
      maybeSingle() { q.single = true; return Promise.resolve().then(() => run(q)); },
      then(res, rej) { return Promise.resolve().then(() => run(q)).then(res, rej); },
    };
    return b;
  };
  // SQL 함수 셋을 같은 말로 흉내 낸다(supabase/kakao_memo.sql — 규칙 자체는 개발 SQL 시험이 본다)
  const rpc = async (name, raw) => {
    const args = J(raw);
    st.dblog.push('rpc.' + name);
    if (st.rpcFail[name]) return { data: null, error: { message: 'boom' } };
    const L = T.kakao_memo_links, now = new Date(st.t).toISOString();
    if (name === 'kakao_memo_link') {
      st.linkArgs = args;
      if (L.some((r) => r.kakao_id === args.p_kakao_id && r.user_id !== args.p_user)) return { data: 'linked-elsewhere', error: null };
      const cur = L.find((r) => r.user_id === args.p_user);
      const set = { kakao_id: args.p_kakao_id, token_enc: args.p_enc, token_iv: args.p_iv, key_ver: args.p_ver, connected_at: now, last_ok_at: now, updated_at: now, broken_at: null, broken_reason: null, claimed_at: null };
      if (cur) Object.assign(cur, set);   // sent_on 은 그대로(스펙과 다른 점 2)
      else L.push(Object.assign({ user_id: args.p_user, sent_on: null }, set));
      return { data: 'ok', error: null };
    }
    if (name === 'kakao_memo_claim') {
      st.claimArgs.push(args);
      const cut = st.t - 600000;
      const got = L.filter((r) => r.broken_at == null && r.sent_on !== args.p_day && (r.claimed_at == null || Date.parse(r.claimed_at) < cut) &&
        (args.p_all === true || (args.p_only || []).includes(r.user_id))).slice(0, args.p_limit);
      for (const r of got) r.claimed_at = now;
      return { data: got.map((r) => r.user_id), error: null };
    }
    if (name === 'kakao_memo_cleanup') { st.cleanArgs = args; return { data: st.cleaned, error: null }; }
    throw new Error('가짜 db 가 모르는 rpc: ' + name);
  };
  return { from, rpc };
}
// ── 가짜 카카오 — 주소별 응답 · 부른 차례 기록 · st.step 만큼 시계를 민다 ──
//   응답 { status, body } · 던지기 { throw: 'timeout' | 'network' }. 토큰 글자: refresh 'rt_…' → access 'at_rt_…'.
const KAKAO = () => ({
  refresh: (rt) => ({ status: 200, body: { token_type: 'bearer', access_token: 'at_' + rt, expires_in: 21599 } }),
  exchange: () => ({ status: 200, body: { token_type: 'bearer', access_token: 'at_new', refresh_token: 'rt_new', scope: 'talk_message', expires_in: 21599, refresh_token_expires_in: 5183999 } }),
  me: () => ({ status: 200, body: { id: KAKAO_ID, has_signed_up: true } }),
  send: () => ({ status: 200, body: { result_code: 0 } }),
  revoke: () => ({ status: 200, body: { id: KAKAO_ID, scopes: [{ id: 'talk_message', agreed: false }] } }),
});
function mkFetch(st) {
  return async (url, init) => {
    const u = String(url), body = init && init.body != null ? String(init.body) : '';
    const auth = init && init.headers && init.headers.Authorization ? String(init.headers.Authorization) : '';
    st.fetches.push({ url: u, method: (init && init.method) || 'GET', body, auth, signal: !!(init && init.signal) });
    st.t += st.step;
    const h = Object.assign(KAKAO(), st.kakao);
    let r;
    if (u === KAUTH + '/oauth/token') {
      const p = new URLSearchParams(body);
      r = p.get('grant_type') === 'refresh_token' ? h.refresh(p.get('refresh_token'), p) : h.exchange(p.get('code'), p);
    } else if (u.startsWith(KAPI + '/v2/user/me')) r = h.me(auth, u);
    else if (u === KAPI + '/v2/api/talk/memo/default/send') r = h.send(auth, new URLSearchParams(body).get('template_object'));
    else if (u === KAPI + '/v2/user/revoke/scopes') r = h.revoke(auth, body);
    else throw new Error('가짜 fetch 가 모르는 주소: ' + u);
    if (r && r.throw) { const e = new Error(r.throw); e.name = r.throw === 'timeout' ? 'TimeoutError' : 'TypeError'; throw e; }
    if (r && r.bodyTimeout) return { status: r.status || 200, json: async () => { const e = new Error('body'); e.name = 'TimeoutError'; throw e; } };   // 응답 머리는 왔고 본문을 읽다 한도가 다함
    return { status: r.status || 200, json: async () => J(r.body || {}) };
  };
}
function mkDeps(st, over) {
  return Object.assign({
    db: mkDb(st), storeUid,
    needsGuardian: (p) => !!(p && p.type === '교회학교'),   // index.ts needsGuardian 의 대역 — 교회학교면 어린 부서로 본다(guardian_ok_at 은 일부러 안 본다)
    lifeError: async () => st.pin,
    ministryTesterIds: async () => { if (st.testersThrow) throw new Error('x'); return new Set(st.testers); },
    getTodayMeditation: async (b) => { st.medArgs.push(J(b)); if (st.medThrow) throw new Error('x'); return J(st.med); },
    fetch: mkFetch(st), env: envOf(st), now: () => st.t,
    kstDay: (iso) => new Date(new Date(iso).getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10),
  }, over || {});
}
// 연결 줄 하나 — refresh token 을 모듈의 kmSealToken 으로 봉해 넣는다(받는 쪽이 정말 풀 수 있어야 한다)
async function mkLink(st, uid, refresh, more) {
  const conf = await F.kmConf(envOf(st));
  const t = J(await F.kmSealToken(refresh, uid, conf.ke));
  const iso = new Date(st.t - 86400000).toISOString();
  const row = Object.assign({ user_id: uid, kakao_id: 4100000001 + st.tables.kakao_memo_links.length, token_enc: t.enc, token_iv: t.iv, key_ver: t.ver,
    connected_at: iso, last_ok_at: iso, claimed_at: null, sent_on: null, broken_at: null, broken_reason: null, updated_at: iso }, more || {});
  st.tables.kakao_memo_links.push(row);
  return row;
}
// 응답에 새면 안 되는 것 — uuid 꼴 · user_id 칸 · 토큰 글자 · 카카오 회원번호
function clean(x, what) {
  const s = JSON.stringify(x);
  assert.ok(!UUID_ANY.test(s), what + ' — 응답에 uuid 꼴: ' + s);
  for (const w of ['user_id', 'rt_', 'at_', 'token', 'kakao_id', String(KAKAO_ID), '41000000']) assert.ok(!s.includes(w), what + ' — 응답에 ' + w + ': ' + s);
}
// 카카오 연결 끊기 · 로그아웃 주소를 부른 적이 없다
const noUnlink = (st) => assert.ok(st.fetches.every((f) => !f.url.includes('/v1/user/unlink') && !f.url.includes('/v1/user/logout')), '끊기 · 로그아웃을 불렀다');
const act = (st, name, body, over) => F.kmAction(name, body, mkDeps(st, over));


// ── 매일 회차 도우미 ──
const TODAY = '2027-01-11';   // T0 = 2027-01-11 05:00 KST
const pid = (i) => 'bbbbbbbb-0000-4000-8000-' + String(i).padStart(12, '0');
async function people(st, n, more) {   // 성도님 n 분 — users 줄 + 연결 줄(refresh token 'rt_{i}')
  for (let i = 1; i <= n; i++) {
    st.tables.users.push({ id: pid(i), type: '교구', bu: '', grade: '', guardian_ok_at: null });
    await mkLink(st, pid(i), 'rt_' + i, more);
  }
}
const daily = (st, body) => F.kmDaily(body === undefined ? { run: 'a' } : body, mkDeps(st));
const note = (r, k) => F.kmNoteGet(r.note, k);
const sends = (st) => st.fetches.filter((f) => f.url === KAPI + '/v2/api/talk/memo/default/send');
const refreshes = (st) => st.fetches.filter((f) => f.url === KAUTH + '/oauth/token').map((f) => new URLSearchParams(f.body).get('refresh_token'));
const row = (st, uid) => st.tables.kakao_memo_links.find((x) => x.user_id === uid);

test('① 정리는 늘 먼저 · 문 닫힘 · 못 읽음은 closed(못 읽음은 system:door-read) · run 표시 · push_log 한 줄', async () => {
  for (const v of [undefined, '', 'true', true, 'off', 'ON']) {
    const st = mkSt({ cleaned: 2 }); setDoor(st, v);
    await people(st, 2);
    const r = J(await daily(st));
    assert.equal(r.state, 'closed', JSON.stringify(v));
    assert.equal(r.ok, true);
    assert.equal(r.total, 0);
    assert.equal(st.dblog[0], 'rpc.kakao_memo_cleanup', '정리가 맨 먼저(문과 상관없이)');
    assert.deepEqual(st.cleanArgs, { p_today: TODAY });
    assert.ok(!st.dblog.includes('rpc.kakao_memo_claim'), '닫히면 잡지 않는다');
    assert.deepEqual(st.medArgs, [], '닫히면 묵상도 안 읽는다');
    assert.deepEqual(st.fetches, []);
    assert.equal(st.tables.push_log.length, 1, '닫힌 회차도 한 줄');
    assert.equal(st.tables.push_log[0].mode, 'kakao-daily');
    assert.equal(note(r, 'state'), 'closed');
    assert.equal(note(r, 'cleaned'), '2');
    assert.equal(note(r, 'run'), 'a');
    assert.equal(note(r, 'system'), '');
  }
  let st = mkSt({ dbFail: (q) => q.table === 'app_config' });
  let r = J(await daily(st));
  assert.equal(r.state, 'closed');
  assert.equal(r.ok, false, '문을 못 읽은 것은 경보 길로');
  assert.equal(note(r, 'system'), 'door-read');
  st = mkSt({ rpcFail: { kakao_memo_cleanup: true } }); setDoor(st, '');
  r = J(await daily(st, { run: 'b' }));
  assert.equal(r.state, 'closed');
  assert.equal(r.run, 'b');
  assert.equal(note(r, 'cleaned'), '0', '정리 실패는 회차를 멈추지 않는다');
  st = mkSt(); setDoor(st, '');
  assert.equal(J(await daily(st, { run: 'zzz' })).run, 'a', '모르는 회차 표시는 a');
  st = mkSt(); setDoor(st, '');
  assert.equal(J(await daily(st, null)).run, 'a');
});

test('② 문 "on" 은 모두 · "test" 는 시험 참여자만(p_only) · 빈 명단 no-testers · 명단 못 읽음 tester-read-fail', async () => {
  let st = mkSt(); await people(st, 3);
  let r = J(await daily(st));
  assert.deepEqual(st.claimArgs[0], { p_day: TODAY, p_limit: 20, p_all: true, p_only: null });
  assert.equal(r.sent, 3);
  st = mkSt({ testers: [pid(2)] }); setDoor(st, 'test'); await people(st, 3);
  r = J(await daily(st));
  assert.deepEqual(st.claimArgs[0], { p_day: TODAY, p_limit: 20, p_all: false, p_only: [pid(2)] });
  assert.equal(r.total, 1);
  assert.equal(r.sent, 1);
  assert.equal(row(st, pid(2)).sent_on, TODAY);
  assert.equal(row(st, pid(1)).sent_on, null, '명단 밖은 안 간다');
  st = mkSt({ testers: [] }); setDoor(st, 'test'); await people(st, 3);
  r = J(await daily(st));
  assert.equal(r.state, 'no-testers');
  assert.equal(r.ok, true);
  assert.ok(!st.dblog.includes('rpc.kakao_memo_claim'), '빈 명단은 「아무도 없음」 — 모두에게 가지 않는다');
  st = mkSt({ testers: [pid(1)], testersThrow: true }); setDoor(st, 'test'); await people(st, 3);
  r = J(await daily(st));
  assert.equal(r.state, 'tester-read-fail');
  assert.equal(r.ok, false);
  assert.equal(note(r, 'system'), '', 'system 은 비운다 — 감시는 state 로 알린다(두 번 울리지 않게)');
  assert.ok(!st.dblog.includes('rpc.kakao_memo_claim'));
  assert.deepEqual(st.fetches, []);
});

test('③ 시크릿 없음 no-key · 묵상 준비 중 not-ready · 묵상을 못 읽음 system — 아무에게도 안 보낸다', async () => {
  let st = mkSt(); await people(st, 2); delete st.env.KAKAO_MEMO_CLIENT_SECRET;
  let r = J(await daily(st));
  assert.equal(r.state, 'no-key');
  assert.equal(r.ok, false);
  assert.equal(note(r, 'system'), '', 'system 은 비운다 — 감시는 state no-key 로 알린다');
  assert.deepEqual(st.medArgs, [], '시크릿이 묵상보다 먼저');
  st = mkSt(); await people(st, 2); st.med = Object.assign({}, st.med, { ready: false, heading: '' });
  r = J(await daily(st));
  assert.equal(r.state, 'not-ready');
  assert.equal(r.ok, true);
  assert.equal(note(r, 'system'), '');
  assert.deepEqual(st.medArgs, [{}], 'getTodayMeditation({}) — 날짜 없이 = 오늘 KST(앱 묵상 창 · 위젯과 같은 규칙)');
  assert.ok(!st.dblog.includes('rpc.kakao_memo_claim'));
  assert.deepEqual(sends(st), []);
  st = mkSt({ medThrow: true }); await people(st, 2);
  r = J(await daily(st));
  assert.equal(r.state, 'system');
  assert.equal(note(r, 'system'), 'med');
  assert.deepEqual(sends(st), []);
});

test('④ 성공 — 카드 · sent_on · claimed_at 비움 · 한 사람 갱신 한 번 · 같은 날 두 번 안 감 · 20명 넘으면 잡기를 되풀이', async () => {
  let st = mkSt(); await people(st, 3);
  let r = J(await daily(st));
  assert.deepEqual({ ok: r.ok, run: r.run, state: r.state, total: r.total, sent: r.sent, failed: r.failed }, { ok: true, run: 'a', state: 'ran', total: 3, sent: 3, failed: 0 });
  for (let i = 1; i <= 3; i++) {
    const x = row(st, pid(i));
    assert.equal(x.sent_on, TODAY);
    assert.equal(x.claimed_at, null);
    assert.equal(x.last_ok_at, new Date(T0).toISOString());
    assert.equal(x.broken_at, null);
  }
  assert.equal(sends(st).length, 3);
  const tpl = JSON.parse(new URLSearchParams(sends(st)[0].body).get('template_object'));
  assert.equal(tpl.object_type, 'feed');
  assert.ok(String(tpl.content.title).includes('말씀 앞에 서는 아침'), '제목은 오늘 묵상 제목');
  assert.ok(sends(st).every((f) => f.auth.startsWith('Bearer at_rt_')), '갱신한 access token 으로 보낸다');
  const rs = refreshes(st);
  assert.equal(new Set(rs).size, rs.length, '한 회차에 한 사람 갱신 한 번');
  for (const f of sends(st)) assert.ok(!UUID_ANY.test(decodeURIComponent(f.body)), '카드에 user_id 가 없다');
  r = J(await daily(st, { run: 'b' }));   // 같은 날 다시(05:20) — 아무도 안 잡힌다
  assert.equal(r.total, 0);
  assert.equal(r.sent, 0);
  assert.equal(sends(st).length, 3);
  assert.equal(st.tables.push_log.length, 2, '회차마다 한 줄');
  st = mkSt(); await people(st, 25);   // 20 + 5 로 두 번 잡는다
  r = J(await daily(st));
  assert.equal(r.total, 25);
  assert.equal(r.sent, 25);
  assert.deepEqual(st.claimArgs.map((a) => a.p_limit), [20, 20], '덜 찬 묶음이 오면 멈춘다');
  noUnlink(st);
});

test('⑤ 새 refresh token 은 보내기 전에 먼저 저장 · 저장 두 번 실패면 savefail(보내지 않음) · 그사이 꺼짐(0줄)은 changed', async () => {
  const rot = { refresh: (rt) => ({ status: 200, body: { access_token: 'at_' + rt, refresh_token: rt + '_2', expires_in: 21599 } }) };
  let st = mkSt({ kakao: rot }); await people(st, 1);
  const iv0 = row(st, pid(1)).token_iv;
  let r = J(await daily(st));
  assert.equal(r.sent, 1);
  const save = st.updates.find((u) => u.keys.includes('token_enc'));
  assert.ok(save, '새 토큰을 저장했다');
  assert.equal(save.n, 1);
  const sendAt = st.fetches.findIndex((f) => f.url === KAPI + '/v2/api/talk/memo/default/send');
  assert.ok(sendAt >= 0 && save.fetchesBefore <= sendAt, '저장이 보내기보다 먼저');
  const conf = await F.kmConf(envOf(st));
  assert.equal(await F.kmOpenToken(row(st, pid(1)), pid(1), conf.ke), 'rt_1_2', '새 토큰으로 바뀌었다');
  assert.notEqual(row(st, pid(1)).token_iv, iv0);
  assert.equal(row(st, pid(1)).sent_on, TODAY, '바뀐 iv 로 sent_on 을 적었다(비교 후 바꾸기)');
  let tries = 0;
  st = mkSt({ kakao: rot, dbFail: (q) => { if (q.op === 'update' && q.patch && 'token_enc' in q.patch) { tries++; return true; } return false; } });
  await people(st, 1);
  r = J(await daily(st));
  assert.equal(tries, 2, '저장은 한 번 더 해 본다');
  assert.equal(r.sent, 0);
  assert.equal(note(r, 'savefail'), '1');
  assert.equal(r.failed, 1);
  assert.deepEqual(sends(st), [], '저장 못 한 토큰으로는 보내지 않는다');
  st = mkSt({ kakao: { refresh: (rt) => { st.tables.kakao_memo_links = []; return rot.refresh(rt); } } });   // 갱신하는 사이 성도님이 껐다
  await people(st, 1);
  r = J(await daily(st));
  assert.equal(r.sent, 0);
  assert.equal(note(r, 'changed'), '1');
  assert.equal(st.tables.kakao_memo_links.length, 0, '끈 줄을 되살리지 않는다(insert · upsert 없음)');
  assert.deepEqual(sends(st), []);
  // 옛 판(key_ver 1) 줄 — 카카오가 새 토큰을 주지 않아도 그 회차에 지금 판으로 다시 봉해 먼저 저장한다(스펙 ④ — 그래야 PREV 를 곧 지울 수 있다)
  st = mkSt(); await people(st, 1);   // 기본 가짜 갱신은 refresh_token 을 주지 않는다
  const keyA = st.env.KAKAO_MEMO_ENC_KEY, keyB = nodeCrypto.randomBytes(32).toString('base64');
  Object.assign(st.env, { KAKAO_MEMO_KEY_VER: '2', KAKAO_MEMO_ENC_KEY: keyB, KAKAO_MEMO_ENC_KEY_PREV: keyA });
  r = J(await daily(st));
  assert.equal(r.sent, 1);
  assert.equal(row(st, pid(1)).key_ver, 2, '옛 판 줄을 지금 판으로');
  assert.equal(await F.kmOpenToken(row(st, pid(1)), pid(1), { cur: keyB, ver: 2, prev: '' }), 'rt_1', '같은 토큰을 새 키로 봉했다(옛 키 없이 풀린다)');
  assert.equal(row(st, pid(1)).sent_on, TODAY, '바뀐 iv 로 sent_on 을 적었다');
});

test('⑥ 결과 나누기 — 끊김 token · scope · not-talk-user(broken_at) · 일시는 잡힌 채 · 모름은 보낸 것으로 · 그 밖은 줄 그대로', async () => {
  const byAuth = {
    'Bearer at_rt_2': { status: 403, body: { code: -402 } }, 'Bearer at_rt_3': { status: 403, body: { code: -501 } },
    'Bearer at_rt_4': { status: 400, body: { code: -10 } }, 'Bearer at_rt_5': { throw: 'timeout' },
    'Bearer at_rt_6': { status: 400, body: { code: -2 } }, 'Bearer at_rt_7': { throw: 'network' },
    'Bearer at_rt_9': { status: 200, bodyTimeout: true },   // 응답 머리는 왔고 본문을 읽다 한도 — 요청은 갔다 = 모름
  };
  const st = mkSt({ kakao: {
    refresh: (rt) => (rt === 'rt_1' ? { status: 400, body: { error: 'invalid_grant', error_code: 'KOE322' } } : { status: 200, body: { access_token: 'at_' + rt } }),
    send: (auth) => byAuth[auth] || { status: 200, body: { result_code: 0 } },
  } });
  await people(st, 9);
  const r = J(await daily(st));
  assert.equal(r.state, 'ran');
  assert.equal(r.ok, true);
  assert.equal(r.total, 9);
  assert.equal(r.sent, 1, '8번만 result_code 0');
  assert.equal(r.failed, 4, '끊김 셋 + 그 밖 하나');
  assert.deepEqual([note(r, 'broken'), note(r, 'temp'), note(r, 'unknown'), note(r, 'other')], ['3', '2', '2', '1']);
  assert.ok(String(r.note).includes('othercode:-2=1'), r.note);
  const b = (i) => row(st, pid(i));
  assert.deepEqual([b(1).broken_reason, b(2).broken_reason, b(3).broken_reason], ['token', 'scope', 'not-talk-user']);
  for (const i of [1, 2, 3]) {
    assert.ok(b(i).broken_at, i + ' 끊김');
    assert.equal(b(i).claimed_at, null);
    assert.ok(b(i).token_enc, '토큰은 바로 지우지 않는다(7일 뒤 정리 때 줄째)');
  }
  for (const i of [4, 7]) {
    assert.equal(b(i).sent_on, null);
    assert.ok(b(i).claimed_at, '일시 — 잡힌 채 둔다(05:20 회차)');
    assert.equal(b(i).broken_at, null);
  }
  assert.equal(b(5).sent_on, TODAY, '모름 — 보낸 것으로 친다(두 통 막기)');
  assert.equal(b(5).claimed_at, null);
  assert.equal(b(9).sent_on, TODAY, '본문을 읽다 한도가 다해도 모름 — 보낸 것으로(kmFetch 가 timeout 으로 돌려준다)');
  assert.equal(b(6).sent_on, null);
  assert.ok(b(6).claimed_at, '그 밖 — 줄 그대로');
  assert.equal(b(6).broken_at, null);
  assert.equal(b(8).sent_on, TODAY);
  const okIso = new Date(T0).toISOString();
  for (const i of [2, 3, 4, 6, 7]) assert.equal(b(i).last_ok_at, okIso, i + ' 갱신은 됐다 — 보내기가 안 돼도 last_ok_at(스펙 「마지막으로 토큰 갱신에 성공한 때」)');
  assert.notEqual(b(1).last_ok_at, okIso, '갱신이 안 된 분은 last_ok_at 그대로');
});

test('⑦ 시스템 오류 — 회차 멈춤 · 토큰 그대로 · system: · 남은 분은 remaining', async () => {
  let st = mkSt({ kakao: { refresh: () => ({ status: 401, body: { error: 'invalid_client', error_code: 'KOE010' } }) } });   // 시크릿이 틀림
  await people(st, 12);
  const snap = JSON.stringify(st.tables.kakao_memo_links.map((x) => [x.token_enc, x.token_iv, x.broken_at]));
  let r = J(await daily(st));
  assert.equal(r.state, 'system');
  assert.equal(r.ok, false);
  assert.ok(note(r, 'system').startsWith('refresh'), r.note);
  assert.equal(JSON.stringify(st.tables.kakao_memo_links.map((x) => [x.token_enc, x.token_iv, x.broken_at])), snap, '시크릿을 바꾼 날 모두를 지우지 않게 — 토큰 · 끊김 표시 그대로');
  assert.ok(Number(note(r, 'remaining')) >= 1, '멈춘 뒤 시작하지 않은 분이 남는다');
  assert.deepEqual(sends(st), []);
  st = mkSt({ kakao: { send: () => ({ status: 403, body: { code: -5 } }) } });   // 권한 없음 — 앱 단위 신호
  await people(st, 3);
  r = J(await daily(st));
  assert.equal(r.state, 'system');
  assert.equal(note(r, 'system'), 'send-5');
  assert.ok(st.tables.kakao_memo_links.every((x) => x.broken_at === null), '-5 는 사람 끊김이 아니다');
  st = mkSt(); await people(st, 2);
  row(st, pid(1)).token_enc = 'AAAA';   // 풀 수 없는 토큰(키가 바뀜)
  r = J(await daily(st));
  assert.equal(r.state, 'system');
  assert.equal(note(r, 'system'), 'decrypt');
  assert.equal(row(st, pid(1)).token_enc, 'AAAA');
  assert.equal(row(st, pid(1)).broken_at, null);
  st = mkSt({ rpcFail: { kakao_memo_claim: true } }); await people(st, 2);
  r = J(await daily(st));
  assert.equal(r.state, 'system');
  assert.equal(note(r, 'system'), 'claim');
  st = mkSt({ kakao: { send: () => ({ status: 400, body: { code: -2 } }) } }); await people(st, 3);   // 같은 그 밖 코드가 절반을 넘음
  r = J(await daily(st));
  assert.equal(r.ok, false);
  assert.equal(note(r, 'system'), 'other-2');
  let tries = 0;   // 보냈는데 sent_on 을 못 적음 — 한 번 더 · 그래도 못 적으면 회차를 멈추고 system:sent-write(05:20 회차가 다시 잡아 두 통이 될 수 있다 — 감시가 알린다)
  st = mkSt({ dbFail: (q) => { if (q.op === 'update' && q.patch && 'sent_on' in q.patch) { tries++; return true; } return false; } }); await people(st, 1);
  r = J(await daily(st));
  assert.equal(tries, 2, 'sent_on 쓰기는 한 번 더 해 본다');
  assert.equal(r.state, 'system');
  assert.equal(r.ok, false);
  assert.equal(note(r, 'system'), 'sent-write');
  st = mkSt(); await people(st, 2);   // 사람을 처리하다 뜻밖에 던짐 — 시스템 오류로 멈추고 push_log 한 줄은 남긴다
  r = J(await F.kmDaily({ run: 'a' }, mkDeps(st, { needsGuardian: () => { throw new Error('x'); } })));
  assert.equal(r.state, 'system');
  assert.equal(note(r, 'system'), 'throw');
  assert.equal(st.tables.push_log.length, 1, '던져도 회차 기록 한 줄');
});

test('⑧ 차단기 — 처음 10명 가운데 5명 이상 끊김이면 끊김 표시를 하지 않고 멈춘다 · 그보다 적으면 표시한다', async () => {
  const dead = (n) => ({ refresh: (rt) => (Number(rt.slice(3)) <= n ? { status: 400, body: { error: 'invalid_grant', error_code: 'KOE322' } } : { status: 200, body: { access_token: 'at_' + rt } }) });
  let st = mkSt({ kakao: dead(6) }); await people(st, 12);
  let r = J(await daily(st));
  assert.equal(r.state, 'breaker');
  assert.equal(r.ok, false);
  assert.equal(note(r, 'breaker'), '1');
  assert.equal(note(r, 'system'), '', '차단기는 system 이 아니라 breaker:1 로만(감시가 두 번 울리지 않게)');
  assert.ok(st.tables.kakao_memo_links.every((x) => x.broken_at === null), '차단기가 걸리면 아무도 끊김으로 적지 않는다');
  st = mkSt({ kakao: dead(4) }); await people(st, 12);
  r = J(await daily(st));
  assert.equal(r.state, 'ran');
  assert.equal(note(r, 'breaker'), '');
  assert.equal(st.tables.kakao_memo_links.filter((x) => x.broken_at).length, 4, '창을 지나면 끊김을 적는다');
  assert.equal(r.sent, 8);
  st = mkSt({ kakao: dead(5) }); await people(st, 5);   // 처리한 분이 10명보다 적어도 같은 규칙
  r = J(await daily(st));
  assert.equal(r.state, 'breaker');
  assert.ok(st.tables.kakao_memo_links.every((x) => x.broken_at === null));
});

test('⑨ 시간 한도 — 한 분을 시작하기 전마다 본다 · 시작 못 한 분은 remaining(잡힌 채 · 다음 회차)', async () => {
  const st = mkSt({ step: 30000 }); await people(st, 12);   // 카카오 한 번에 30초 — 다섯 분이 갱신 · 보내기를 마치면 100초를 넘는다
  const r = J(await daily(st));
  const remaining = Number(note(r, 'remaining'));
  assert.equal(r.state, 'ran');
  assert.equal(r.total, 12);
  assert.ok(remaining > 0, r.note);
  assert.equal(r.sent + remaining, 12, '시작한 분은 끝까지 · 나머지는 남는다');
  const left = st.tables.kakao_memo_links.filter((x) => x.sent_on === null);
  assert.equal(left.length, remaining);
  assert.ok(left.every((x) => x.claimed_at), '남은 분은 잡힌 채(10분 뒤 05:20 회차가 다시 잡는다)');
  assert.equal(st.claimArgs.length, 1, '시간이 다하면 새로 잡지 않는다');
});

test('⑩ 어린 부서가 됐으면 talk_message 철회 + 줄 삭제(guardian) · 보내지 않음 · 연결 끊기 아님', async () => {
  const st = mkSt(); await people(st, 2);
  st.tables.users.find((u) => u.id === pid(1)).type = '교회학교';
  const r = J(await daily(st));
  assert.equal(note(r, 'guardian'), '1');
  assert.equal(r.sent, 1);
  assert.equal(r.failed, 0);
  assert.ok(!row(st, pid(1)), '줄을 지웠다');
  const rv = st.fetches.filter((f) => f.url === KAPI + '/v2/user/revoke/scopes');
  assert.equal(rv.length, 1);
  assert.equal(rv[0].auth, 'Bearer at_rt_1');
  assert.equal(rv[0].body, 'scopes=' + encodeURIComponent('["talk_message"]'));
  assert.ok(!sends(st).some((f) => f.auth === 'Bearer at_rt_1'), '어린 부서에는 보내지 않는다');
  noUnlink(st);
});

test('⑪ push_log 한 줄 — mode kakao-daily · 칸 · 건수만(uuid · 토큰 없음) · 기록 실패는 회차를 멈추지 않는다 · dailyPushContent · latestVerse 를 부르지 않는다', async () => {
  let st = mkSt(); await people(st, 3);
  const r = J(await daily(st));
  assert.equal(st.tables.push_log.length, 1);
  const p = st.tables.push_log[0];
  assert.deepEqual(Object.keys(p).sort(), ['failed', 'mode', 'note', 'ok', 'sent', 'title', 'total']);
  assert.equal(p.mode, 'kakao-daily');
  assert.equal(p.title, '말씀 앞에 서는 아침');
  assert.deepEqual([p.total, p.sent, p.failed, p.ok], [3, 3, 0, true]);
  assert.equal(p.note, r.note);
  assert.ok(p.note.length <= 300);
  for (const k of ['run', 'state', 'cleaned', 'broken', 'temp', 'unknown', 'other', 'guardian', 'changed', 'savefail', 'remaining']) assert.notEqual(F.kmNoteGet(p.note, k), '', 'note 에 ' + k);
  const s = JSON.stringify([p, r]);
  assert.ok(!UUID_ANY.test(s) && !s.includes('rt_') && !s.includes('at_') && !s.includes('user_id'), s);
  st = mkSt({ dbFail: (q) => q.table === 'push_log' }); await people(st, 1);
  assert.equal(J(await daily(st)).sent, 1, '기록을 못 남겨도 회차는 끝까지');
  assert.ok(!CODE.includes('dailyPushContent') && !CODE.includes('latestVerse'), '주일 전체발송 길을 부르지 않는다');
  assert.ok(!SRC.includes('mode: "daily"'), 'mode 는 kakao-daily 만');
});
