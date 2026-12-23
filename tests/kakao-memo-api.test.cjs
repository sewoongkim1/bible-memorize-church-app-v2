// 💬 카톡으로 묵상 받기 — 서버 처리 함수(가짜 db · 가짜 카카오) · index.ts 이음(2026-12-24 · docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md)
//
//   node --test tests/kakao-memo-api.test.cjs
//
// ⚠️ 꾸러미를 쓰지 않는다(node:test·node:assert·node:fs·node:path·node:vm·node:crypto 뿐) — tools/preflight.py 가 배포 앞 그물에 건다.
//
// 무엇을 지키나
//   ⑩ 액션 열 · 앞단 — kmStatus · kmOff 는 문과 상관없이 · kmStart 는 문 · 어린 부서(guardian_ok_at 과 상관없이) · 확인 번호 · 시크릿
//   ⑪ kmStart — 인가 주소에 늘 scope=talk_message · state 를 풀면 uid · env · iat · 주소에 uid 가 안 보인다 · 카카오를 부르지 않는다
//   ⑫ kmStatus · kmOff — on/off/broken · 표가 없으면 off · 끄기 = 갱신 → talk_message 철회 → 줄 삭제(실패해도 지움 · 결과는 안 돌려줌)
//   ⑬ kmPurge — 한 분 · 모두(20명씩 · 시간 한도 → remaining) · 건수만
//   ⑭~⑯ kmFinish(Task 11) · ⑰ index.ts 이음(Task 13)
//   모든 응답 · 카카오 부름 — uuid · 토큰 · 카카오 회원번호 없음 · 연결 끊기 · 로그아웃 주소를 부르지 않는다
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), nodeCrypto = require('node:crypto');

const DIR = path.resolve(__dirname, '..', 'supabase', 'functions', 'api');
const SRC = fs.readFileSync(path.join(DIR, 'kakao-memo.ts'), 'utf8').replace(/\r\n/g, '\n');
const CODE = SRC.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');   // 주석 줄을 뺀 코드 — 주석은 「부르지 않는다」고 금지 낱말을 적을 수 있다
const INDEX = fs.readFileSync(path.join(DIR, 'index.ts'), 'utf8').replace(/\r\n/g, '\n');
const J = (x) => JSON.parse(JSON.stringify(x));   // vm 쪽 객체 → 이쪽 객체
// 빈 vm 맥락에는 crypto · TextEncoder · atob · AbortSignal 이 없다 — 이름표 「시험 vm 맥락」 그대로 넣어 준다
const CTX = () => vm.createContext({ crypto: globalThis.crypto, TextEncoder, TextDecoder, atob, btoa, AbortSignal, URLSearchParams });
const F = vm.runInContext(SRC.replace(/^export /gm, '') + '\n;({ kmAction, kmPurge, KM_ACTION_NAMES, KM_HANDLERS, KM_FRONT, kmConf, kmSealState, kmOpenState, kmSealToken, kmOpenToken, KM_BATCH, KM_RUN_BUDGET_MS })', CTX());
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

test('⑩ 액션 열 · 앞단 — kmStatus · kmOff 는 문과 상관없이 · kmStart 는 문 · 어린 부서 · 확인 번호 · 시크릿', async () => {
  assert.deepEqual(J(F.KM_ACTION_NAMES), ['kmStatus', 'kmStart', 'kmFinish', 'kmOff']);
  assert.deepEqual(Object.keys(F.KM_HANDLERS), J(F.KM_ACTION_NAMES), 'KM_HANDLERS 는 KM_ACTION_NAMES 와 같은 열');
  assert.deepEqual(Object.keys(F.KM_FRONT).sort(), J(F.KM_ACTION_NAMES).sort(), 'KM_FRONT 는 액션마다 하나');
  let st = mkSt();
  assert.deepEqual(J(await act(st, 'kmNope', { user_id: UID })), { ok: false, error: 'bad-op' });
  assert.deepEqual(J(await act(st, 'internalKakaoMemoDaily', {})), { ok: false, error: 'bad-op' }, '내부 둘은 kmAction 으로 못 부른다');
  assert.deepEqual(J(await act(st, 'internalKakaoMemoPurge', { all: true })), { ok: false, error: 'bad-op' });
  for (const n of ['kmStatus', 'kmStart', 'kmOff']) {
    assert.deepEqual(J(await act(st, n, {})), { ok: false, error: 'no-user' }, n + ' user_id 없음');
    assert.deepEqual(J(await act(st, n, { user_id: 'not-a-uuid' })), { ok: false, error: 'no-user' }, n + ' 꼴 틀림');
    assert.deepEqual(J(await act(st, n, { user_id: UID3 })), { ok: false, error: 'no-user' }, n + ' 없는 계정');
  }
  assert.ok(!st.dblog.length && !st.fetches.length, 'no-user · bad-op 는 쓰지도 부르지도 않는다');
  // 문 — kmStart 만 본다(닫힘 · 모르는 값 · 못 읽음 · 시험 참여자 아님 · 명단 못 읽음)
  const start = (s) => act(s, 'kmStart', { user_id: UID, env: 'kakao' });
  for (const v of [undefined, '', 'true', true, 'off', 'ON', null]) {
    st = mkSt(); setDoor(st, v);
    assert.deepEqual(J(await start(st)), { ok: false, error: 'closed' }, JSON.stringify(v) + ' → closed');
    assert.deepEqual(J(await act(st, 'kmStatus', { user_id: UID })), { ok: true, link: 'off' }, 'kmStatus 는 문과 상관없이');
    assert.deepEqual(J(await act(st, 'kmOff', { user_id: UID })), { ok: true }, 'kmOff 는 문과 상관없이');
  }
  st = mkSt({ dbFail: (q) => q.table === 'app_config' });
  assert.equal(J(await start(st)).error, 'closed', '문을 못 읽으면 닫힘');
  st = mkSt(); setDoor(st, 'test');
  assert.equal(J(await start(st)).error, 'closed', '시험 참여자가 아니면 닫힘');
  st = mkSt({ testers: [UID] }); setDoor(st, 'test');
  assert.equal(J(await start(st)).ok, true, '시험 참여자는 열림');
  st = mkSt({ testers: [UID], testersThrow: true }); setDoor(st, 'test');
  assert.equal(J(await start(st)).error, 'closed', '명단을 못 읽으면 닫힘');
  // 어린 부서 — guardian_ok_at 이 있어도 막는다(기도노트 ptFront 와 다름) · kmStatus · kmOff 는 막지 않는다
  const child = { id: UID, type: '교회학교', bu: '유년부', grade: '1', guardian_ok_at: '2026-12-01T00:00:00Z' };
  st = mkSt(); st.tables.users = [child];
  assert.deepEqual(J(await start(st)), { ok: false, error: 'guardian' }, '보호자 확인을 마친 어린 부서도 막는다');
  assert.equal(J(await act(st, 'kmStatus', { user_id: UID })).ok, true);
  assert.equal(J(await act(st, 'kmOff', { user_id: UID })).ok, true);
  st = mkSt({ pin: 'pin-needed' }); st.tables.users = [child];
  assert.equal(J(await start(st)).error, 'guardian', '어린 부서가 확인 번호보다 먼저');
  // 확인 번호 — kmStart 만
  for (const pin of ['pin-needed', 'pin-locked']) {
    st = mkSt({ pin });
    assert.deepEqual(J(await start(st)), { ok: false, error: pin });
    assert.equal(J(await act(st, 'kmStatus', { user_id: UID })).ok, true, 'kmStatus 는 확인 번호를 안 본다');
    assert.equal(J(await act(st, 'kmOff', { user_id: UID })).ok, true, 'kmOff 는 확인 번호를 안 본다');
  }
  st = mkSt({ pin: 'pin-needed' }); setDoor(st, '');
  assert.equal(J(await start(st)).error, 'closed', '문이 확인 번호보다 먼저');
  // 시크릿 — 넷 중 하나라도 없으면 no-key(확인 번호 뒤)
  for (const k of ['KAKAO_MEMO_REST_KEY', 'KAKAO_MEMO_CLIENT_SECRET', 'KAKAO_MEMO_REDIRECT', 'KAKAO_MEMO_ENC_KEY']) {
    st = mkSt(); delete st.env[k];
    assert.deepEqual(J(await start(st)), { ok: false, error: 'no-key' }, k + ' 없음');
  }
  st = mkSt({ pin: 'pin-needed' }); delete st.env.KAKAO_MEMO_ENC_KEY;
  assert.equal(J(await start(st)).error, 'pin-needed', '확인 번호가 시크릿보다 먼저');
});

test('⑪ kmStart — 인가 주소에 늘 scope=talk_message · state 를 풀면 uid · env · iat · 주소에 uid 가 안 보인다 · 모르는 env 는 pc', async () => {
  const st = mkSt();
  const r = J(await act(st, 'kmStart', { user_id: UID, env: 'kakao', device: 'dev-1' }));
  assert.equal(r.ok, true);
  assert.deepEqual(Object.keys(r).sort(), ['ok', 'url']);
  const u = new URL(r.url);
  assert.equal(u.origin + u.pathname, KAUTH + '/oauth/authorize');
  assert.equal(u.searchParams.get('scope'), 'talk_message');
  assert.equal(u.searchParams.get('response_type'), 'code');
  assert.equal(u.searchParams.get('client_id'), ENV.KAKAO_MEMO_REST_KEY);
  assert.equal(u.searchParams.get('redirect_uri'), ENV.KAKAO_MEMO_REDIRECT);
  assert.ok(!r.url.includes(UID) && !r.url.includes(UID.split('-').join('')), 'state 는 암호문 — 주소에 uid 가 보이면 안 된다');
  assert.ok(!r.url.includes(ENV.KAKAO_MEMO_CLIENT_SECRET), '클라이언트 시크릿은 인가 주소에 싣지 않는다');
  const conf = await F.kmConf(envOf(st));
  const s = J(await F.kmOpenState(u.searchParams.get('state'), conf.ke, st.t));
  assert.equal(s.uid, UID);
  assert.equal(s.env, 'kakao');
  assert.equal(s.iat, T0);
  for (const [given, want] of [['weird', 'pc'], [undefined, 'pc'], ['ios-app', 'ios-app'], ['android-app', 'android-app']]) {
    const r2 = J(await act(st, 'kmStart', { user_id: UID, env: given }));
    assert.equal(J(await F.kmOpenState(new URL(r2.url).searchParams.get('state'), conf.ke, st.t)).env, want, JSON.stringify(given));
  }
  assert.deepEqual(st.fetches, [], 'kmStart 는 카카오를 부르지 않는다');
  assert.equal(st.tables.kakao_memo_links.length, 0, '연결 전에는 줄이 없다');
  assert.deepEqual(st.dblog, [], 'kmStart 는 쓰지 않는다');
});

test('⑫ kmStatus — on · off · broken · 표가 없거나 못 읽으면 off · 응답은 { ok, link } 만', async () => {
  const st = mkSt();
  const s = async () => J(await act(st, 'kmStatus', { user_id: UID }));
  assert.deepEqual(await s(), { ok: true, link: 'off' });
  await mkLink(st, UID, 'rt_a');
  assert.deepEqual(await s(), { ok: true, link: 'on' });
  st.tables.kakao_memo_links[0].broken_at = new Date(T0).toISOString();
  assert.deepEqual(await s(), { ok: true, link: 'broken' });
  st.dbFail = (q) => q.table === 'kakao_memo_links';
  assert.deepEqual(await s(), { ok: true, link: 'off' }, '표가 없는 DB(코드만 먼저 나감)에서도 조용히 off');
  assert.deepEqual(st.fetches, []);
});

test('⑫ kmOff — 갱신 → talk_message 철회 → 줄 삭제 · 갱신 · 철회가 실패해도 지운다 · 결과는 안 돌려준다 · 남의 줄은 그대로', async () => {
  // 평소
  let st = mkSt();
  await mkLink(st, UID2, 'rt_b');
  await mkLink(st, UID, 'rt_a');
  assert.deepEqual(J(await act(st, 'kmOff', { user_id: UID })), { ok: true });
  assert.deepEqual(st.tables.kakao_memo_links.map((x) => x.user_id), [UID2], '내 줄만 지워진다');
  assert.deepEqual(st.fetches.map((f) => f.url), [KAUTH + '/oauth/token', KAPI + '/v2/user/revoke/scopes']);
  const p = new URLSearchParams(st.fetches[0].body);
  assert.equal(p.get('grant_type'), 'refresh_token');
  assert.equal(p.get('refresh_token'), 'rt_a', '내 줄의 토큰을 풀어 갱신한다');
  assert.equal(p.get('client_secret'), ENV.KAKAO_MEMO_CLIENT_SECRET);
  assert.equal(st.fetches[1].body, 'scopes=' + encodeURIComponent('["talk_message"]'), '철회는 talk_message 하나뿐');
  assert.equal(st.fetches[1].auth, 'Bearer at_rt_a');
  assert.ok(st.fetches.every((f) => f.signal), '카카오 fetch 마다 시간 한도(AbortSignal)');
  noUnlink(st);
  // 갱신 실패(invalid_grant) · 시간 초과 · 망 오류 — 철회 없이 지운다
  for (const bad of [{ status: 400, body: { error: 'invalid_grant', error_code: 'KOE322' } }, { throw: 'timeout' }, { throw: 'network' }, { status: 401, body: { error: 'invalid_client', error_code: 'KOE010' } }]) {
    st = mkSt({ kakao: { refresh: () => bad } });
    await mkLink(st, UID, 'rt_a');
    assert.deepEqual(J(await act(st, 'kmOff', { user_id: UID })), { ok: true }, JSON.stringify(bad));
    assert.equal(st.tables.kakao_memo_links.length, 0);
    assert.deepEqual(st.fetches.map((f) => f.url), [KAUTH + '/oauth/token'], '갱신이 안 되면 철회를 부르지 않는다');
  }
  // 철회 실패(revocable=false 등) — 그래도 지우고 같은 응답
  st = mkSt({ kakao: { revoke: () => ({ status: 400, body: { msg: 'not revocable', code: -2 } }) } });
  await mkLink(st, UID, 'rt_a');
  assert.deepEqual(J(await act(st, 'kmOff', { user_id: UID })), { ok: true });
  assert.equal(st.tables.kakao_memo_links.length, 0);
  // 줄을 풀 수 없음(키가 바뀜) · 시크릿 없음 — 카카오를 못 불러도 지운다
  st = mkSt();
  await mkLink(st, UID, 'rt_a', { token_enc: 'AAAA' });
  assert.deepEqual(J(await act(st, 'kmOff', { user_id: UID })), { ok: true });
  assert.equal(st.tables.kakao_memo_links.length, 0);
  assert.deepEqual(st.fetches, []);
  st = mkSt();
  await mkLink(st, UID, 'rt_a');
  delete st.env.KAKAO_MEMO_REST_KEY;
  assert.deepEqual(J(await act(st, 'kmOff', { user_id: UID })), { ok: true });
  assert.equal(st.tables.kakao_memo_links.length, 0);
  assert.deepEqual(st.fetches, []);
  // 줄이 없으면 그냥 ok · 카카오를 안 부른다
  st = mkSt();
  assert.deepEqual(J(await act(st, 'kmOff', { user_id: UID })), { ok: true });
  assert.deepEqual(st.fetches, []);
  // 줄을 못 읽거나 못 지우면 db — 지웠다고 말하지 않는다
  st = mkSt({ dbFail: (q) => q.table === 'kakao_memo_links' && q.op === 'select' });
  assert.deepEqual(J(await act(st, 'kmOff', { user_id: UID })), { ok: false, error: 'db' });
  st = mkSt({ dbFail: (q) => q.table === 'kakao_memo_links' && q.op === 'delete' });
  await mkLink(st, UID, 'rt_a');
  assert.deepEqual(J(await act(st, 'kmOff', { user_id: UID })), { ok: false, error: 'db' });
});

test('⑬ kmPurge — 한 분 · 모두(20명씩 · 시간 한도 → remaining) · 문과 상관없이 · 건수만', async () => {
  let st = mkSt(); setDoor(st, undefined);
  await mkLink(st, UID, 'rt_a');
  await mkLink(st, UID2, 'rt_b');
  assert.deepEqual(J(await F.kmPurge({ user_id: UID }, mkDeps(st))), { ok: true, removed: 1, revoked: 1, remaining: 0 }, '문이 닫혀 있어도 돈다');
  assert.deepEqual(st.tables.kakao_memo_links.map((x) => x.user_id), [UID2]);
  assert.equal(st.fetches[1].body, 'scopes=' + encodeURIComponent('["talk_message"]'));
  assert.deepEqual(J(await F.kmPurge({ user_id: UID }, mkDeps(st))), { ok: true, removed: 0, revoked: 0, remaining: 0 }, '없는 줄');
  for (const bad of [{}, { user_id: 'x' }, { all: 'true' }, { all: 1 }, null]) {
    assert.deepEqual(J(await F.kmPurge(bad, mkDeps(st))), { ok: false, error: 'bad-target' }, JSON.stringify(bad));
  }
  // 모두 — 21명 · 한 분에 카카오 두 번(갱신 · 철회) × 2.5초 = 5초 → 20명째가 끝나면 100초 → 21번째는 시작하지 않는다
  st = mkSt({ step: 2500 });
  for (let i = 1; i <= 21; i++) await mkLink(st, 'aaaaaaaa-0000-4000-8000-' + String(i).padStart(12, '0'), 'rt_' + i);
  let r = J(await F.kmPurge({ all: true }, mkDeps(st)));
  assert.deepEqual(r, { ok: true, removed: 20, revoked: 20, remaining: 1 });
  assert.equal(st.tables.kakao_memo_links.length, 1);
  clean(r, 'kmPurge');
  r = J(await F.kmPurge({ all: true }, mkDeps(st)));   // remaining 이 남으면 다시 부른다
  assert.deepEqual(r, { ok: true, removed: 1, revoked: 1, remaining: 0 });
  assert.equal(st.tables.kakao_memo_links.length, 0);
  // 철회 실패 · 시크릿 없음이어도 지운다(revoked 만 0)
  st = mkSt({ kakao: { revoke: () => ({ status: 500, body: {} }) } });
  await mkLink(st, UID, 'rt_a');
  assert.deepEqual(J(await F.kmPurge({ all: true }, mkDeps(st))), { ok: true, removed: 1, revoked: 0, remaining: 0 });
  st = mkSt(); await mkLink(st, UID, 'rt_a'); st.env = {};
  assert.deepEqual(J(await F.kmPurge({ user_id: UID }, mkDeps(st))), { ok: true, removed: 1, revoked: 0, remaining: 0 });
  assert.deepEqual(st.fetches, []);
  // 못 읽음 · 못 지움 → db
  st = mkSt({ dbFail: (q) => q.table === 'kakao_memo_links' && q.op === 'select' });
  assert.deepEqual(J(await F.kmPurge({ all: true }, mkDeps(st))), { ok: false, error: 'db' });
  st = mkSt({ dbFail: (q) => q.op === 'delete' }); await mkLink(st, UID, 'rt_a');
  assert.deepEqual(J(await F.kmPurge({ user_id: UID }, mkDeps(st))), { ok: false, error: 'db' });
  noUnlink(st);
});

test('⑬ 응답 · 카카오 부름 — 어떤 응답에도 uuid · 토큰 · 회원번호가 없다 · 끊기 · 로그아웃 없음 · 파일 꼴', async () => {
  const st = mkSt();
  await mkLink(st, UID, 'rt_a');
  const outs = [];
  outs.push(J(await act(st, 'kmStatus', { user_id: UID })));
  const start = J(await act(st, 'kmStart', { user_id: UID, env: 'kakao' }));
  outs.push(Object.assign({}, start, { url: '' }));   // 주소의 state 는 무작위 글자라 따로(⑪ 이 uid 없음을 본다)
  outs.push(J(await act(st, 'kmOff', { user_id: UID })));
  outs.push(J(await F.kmPurge({ user_id: UID2 }, mkDeps(st))));
  for (const o of outs) clean(o, JSON.stringify(o));
  noUnlink(st);
  // 파일 꼴(처리 구간까지 — 순수 구간 시험 tests/kakao-memo-pure.test.cjs 와 같은 규칙)
  assert.equal(SRC.indexOf(String.fromCharCode(92)), -1, '역슬래시가 있다');
  assert.ok(!/^import /m.test(SRC), 'import 가 있다');
  assert.ok(!SRC.includes('/v1/user/unlink') && !SRC.includes('/v1/user/logout'), '끊기 · 로그아웃 주소 글자가 있다');
  assert.ok(!CODE.includes('access_token_info'), '토큰 정보 주소로 바꾸지 않는다');
  new vm.Script(SRC.replace(/^export /gm, ''));
  const code = SRC.split('\n').map((l) => l.replace(/(^|[^:])[/][/].*$/, '$1')).join('\n');
  assert.ok(!/(^|[^.A-Za-z0-9_$])db[.]/m.test(code), '맨 이름 db 를 쓴다 — deps.db 로');
});
// ── (다음 Task 의 시험은 이 줄 위에 덧붙인다) ──
