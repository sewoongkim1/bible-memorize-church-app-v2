// 💬 카톡 묵상 시험 공용 가짜(가짜 db · 가짜 카카오 fetch · deps · 연결 줄 만들기) — kakao-memo-api · kakao-memo-daily 시험이 require 한다.
// ⚠️ 이 파일은 시험이 아니다 — preflight 의 PURE_TESTS 에 올리지 않는다(.test.cjs 가 아니라 .cjs). 한쪽만 고치면 두 시험이 다른 세계를 보니 가짜는 여기 한 곳에서만 고친다.
// 쓰는 꼴: const K = require('./kakao-memo-fakes.cjs')(F, J);  — F = 시험 파일이 vm 에서 꺼낸 모듈 이름표(kmConf · kmSealToken 이 있어야 한다) · J = vm 객체를 이쪽 객체로 바꾸는 함수.
const assert = require('node:assert/strict');
const nodeCrypto = require('node:crypto');

module.exports = function makeFakes(F, J) {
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
      dblog: [], updates: [], fetches: [], kakao: {}, medArgs: [], claimArgs: [], cleanArgs: null, cleaned: 0, warns: [],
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
        // 같은 카카오가 다른 계정의 끊긴 줄에 있으면 그 줄을 지우고 새 연결 · 끊기지 않았으면 linked-elsewhere(최종 검토 server-4)
        const gone = L.filter((r) => !(r.kakao_id === args.p_kakao_id && r.user_id !== args.p_user && r.broken_at != null));
        L.splice(0, L.length, ...gone);
        if (L.some((r) => r.kakao_id === args.p_kakao_id && r.user_id !== args.p_user)) return { data: 'linked-elsewhere', error: null };
        const cur = L.find((r) => r.user_id === args.p_user);
        const set = { kakao_id: args.p_kakao_id, token_enc: args.p_enc, token_iv: args.p_iv, key_ver: args.p_ver, connected_at: now, last_ok_at: now, updated_at: now, broken_at: null, broken_reason: null, claimed_at: null };
        // 카톡 판 보호자 확인(T20c) — 새 줄은 p_guardian · 있는 줄은 greatest(줄 값, p_guardian) — SQL greatest 처럼 null 은 건너뛴다
        const pg = args.p_guardian == null ? null : args.p_guardian;
        const later = (x, y) => (x == null ? y : y == null ? x : (Date.parse(x) >= Date.parse(y) ? x : y));
        if (cur) Object.assign(cur, set, { guardian_ok_at: later(cur.guardian_ok_at == null ? null : cur.guardian_ok_at, pg) });   // sent_on 은 그대로(스펙과 다른 점 2)
        else L.push(Object.assign({ user_id: args.p_user, sent_on: null, guardian_ok_at: pg }, set));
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
  //   응답 { status, body } · 던지기 { throw: 'timeout' | 'network' | 'reset' (+ msg) }. 토큰 글자: refresh 'rt_…' → access 'at_rt_…'.
  //   던짐 글은 Deno fetch 꼴 — network = 연결 전(요청이 안 갔다) · reset = 요청을 보낸 뒤 끊김(도착을 모른다) · msg 를 주면 그 글(최종 검토 daily-2).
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
      if (r && r.throw) {
        const head = 'error sending request for url (' + u + '): ';
        const msg = r.msg || (r.throw === 'network' ? head + 'client error (Connect): tcp connect error: Connection refused (os error 111)'
          : r.throw === 'reset' ? head + 'client error (SendRequest): connection closed before message completed' : r.throw);
        const e = new Error(msg); e.name = r.throw === 'timeout' ? 'TimeoutError' : 'TypeError'; throw e;
      }
      if (r && r.bodyTimeout) return { status: r.status || 200, json: async () => { const e = new Error('body'); e.name = 'TimeoutError'; throw e; } };   // 응답 머리는 왔고 본문을 읽다 한도가 다함
      return { status: r.status || 200, json: async () => J(r.body || {}) };
    };
  }
  function mkDeps(st, over) {
    return Object.assign({
      db: mkDb(st), storeUid,
      needsGuardian: (p) => !!(p && p.type === '교회학교'),   // index.ts needsGuardian 의 대역 — 교회학교면 어린 부서로 본다(진짜처럼 부서만 · 보호자 확인 guardian_ok_at 은 kmGuardianBlocked 가 본다)
      lifeError: async () => st.pin,
      ministryTesterIds: async () => { if (st.testersThrow) throw new Error('x'); return new Set(st.testers); },
      getTodayMeditation: async (b) => { st.medArgs.push(J(b)); if (st.medThrow) throw new Error('x'); return J(st.med); },
      fetch: mkFetch(st), env: envOf(st), now: () => st.t,
      warn: (...a) => { st.warns.push(a.map(String).join(' ')); },   // 서버 로그(운영은 console.warn) — 시험이 로그에 새면 안 되는 것을 본다
      kstDay: (iso) => new Date(new Date(iso).getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10),
    }, over || {});
  }
  // 연결 줄 하나 — refresh token 을 모듈의 kmSealToken 으로 봉해 넣는다(받는 쪽이 정말 풀 수 있어야 한다)
  async function mkLink(st, uid, refresh, more) {
    const conf = await F.kmConf(envOf(st));
    const t = J(await F.kmSealToken(refresh, uid, conf.ke));
    const iso = new Date(st.t - 86400000).toISOString();
    const row = Object.assign({ user_id: uid, kakao_id: 4100000001 + st.tables.kakao_memo_links.length, token_enc: t.enc, token_iv: t.iv, key_ver: t.ver,
      connected_at: iso, last_ok_at: iso, claimed_at: null, sent_on: null, broken_at: null, broken_reason: null, guardian_ok_at: null, updated_at: iso }, more || {});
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

  return { UID, UID2, UID3, UUID_ANY, T0, ENV, KAKAO_ID, mkSt, envOf, setDoor, mkDb, mkFetch, mkDeps, mkLink, clean, noUnlink };
};
