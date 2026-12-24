// 💬 카톡으로 묵상 받기 — 서버 순수 부품(2026-12-24 · docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md)
//
//   node --test tests/kakao-memo-pure.test.cjs
//
// ⚠️ 꾸러미를 쓰지 않는다(node:test·node:assert·node:fs·node:path·node:vm 뿐) — tools/preflight.py 가 배포 앞 그물에 건다.
// ⚠️ 이 파일은 Write 도구로 고친다 — 정규식에 역빗금이 든다(Bash heredoc 은 「역빗금 두 개 + n」을 개행으로 바꾼다).
//
// 무엇을 지키나
//   ① 파일 꼴 — 역슬래시 없음 · import 없음 · 타입 없는 JS · 맨 db 없음 · 카카오 연결 끊기 · 로그아웃 주소 없음 · copy-truth 금지 낱말 없음
//   ② 상수(이름표 그대로) · 문(kmGate · kmDoor — 「모름」은 닫힘) · env(KM_ENVS = js/push.js pushEnv 아홉 · 밖이면 pc)
//   ③ 암호 — kmConf · base64 · state(15분 · 한 글자 · 다른 키) · 토큰(AAD 에 user_id · 용도 섞임 · 판 바꾸기)(T5)
//   ④ 카카오 글 — 인가 주소(늘 scope=talk_message) · 철회 본문(talk_message 하나) · 카드 · 60자 · 확인 메시지 · 그림 크기(T6)
//   ⑤ 결과 나누기(설계 표 한 줄 = 시험 한 줄) · 차단기 · push_log note(T7)
//   ⑥ 감시 판정 kmMonitorProblems ⑦ 이름표 — 구역 B 의 이름이 모두 export(T9)
//   ⑧ 어린 부서 보호자 확인 — kmGuardianBlocked · kmGuardianRenewable · KM_GUARDIAN_SINCE(카카오 정보가 든 방침 뒤의 확인만 · 친구 12-24 「한 번 더 받기」 · T20c)
//      · kmLatestIso(앱 전체 · 카톡 판 · state g 가운데 늦은 것) · state 의 g · users 는 읽기만(T20c 고친 판)
//   (kmDayBg ↔ app.js medDayLook 800일은 tests/kakao-memo-bg.test.cjs — T8)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const read = (...f) => fs.readFileSync(path.join(ROOT, ...f), 'utf8').replace(/\r\n/g, '\n');
const SRC = read('supabase', 'functions', 'api', 'kakao-memo.ts');
const S = SRC.indexOf('// ── 카톡 묵상 — 순수 함수 (여기부터) ──');
const E = SRC.indexOf('// ── 카톡 묵상 — 순수 함수 (여기까지) ──');
assert.ok(S >= 0 && E > S, 'kakao-memo.ts 에서 순수 구간 표식을 못 찾았다');
// 순수 구간이 export 하는 이름을 모두 꺼내 vm 에서 돌려받는다 — 뒤 Task 가 함수를 더해도 이 줄은 그대로다
const NAMES = [...SRC.slice(S, E).matchAll(/^export (?:async )?(?:function|const) ([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]);
// 빈 vm 맥락에는 crypto · TextEncoder · atob 같은 것이 없다 — Deno 에 있는 것만 넣어 준다(이름표 「시험 vm 맥락」)
const CTX = () => vm.createContext({ crypto: globalThis.crypto, TextEncoder, TextDecoder, atob, btoa, AbortSignal, URLSearchParams });
const P = vm.runInContext(SRC.slice(S, E).replace(/^export /gm, '') + '\n;({ ' + NAMES.join(', ') + ' })', CTX());
const J = (x) => JSON.parse(JSON.stringify(x));   // vm 쪽 객체 → 이쪽 객체

test('① 파일 꼴 — 역슬래시 · import 없음 · 타입 없는 JS · 맨 db 없음 · 연결 끊기 · 로그아웃 주소 없음 · 금지 낱말 없음', () => {
  assert.equal(SRC.indexOf(String.fromCharCode(92)), -1, 'kakao-memo.ts 에 역슬래시가 있다 — 글자 코드 · split/join 으로 바꿀 것');
  assert.doesNotMatch(SRC, /^import /m, 'import 하지 않는다 — 도우미는 KM_DEPS 로');
  assert.doesNotThrow(() => new vm.Script(SRC.replace(/^export /gm, '')), '파일 전체가 타입 표기 없는 JS 로 읽혀야 한다');
  assert.doesNotMatch(SRC.replace(/\/\/.*$/gm, ''), /(^|[^.\w])db\./m, '맨 이름 db 를 쓰지 않는다 — deps.db');
  for (const p of ['/v1/user/' + 'unlink', '/v1/user/' + 'logout'])
    assert.ok(!SRC.includes(p), p + ' — 카카오 연결 끊기 · 로그아웃은 그 사람의 이 앱 연결 전체(동의 · 회원 앱이 앞으로 쓸 카카오 기능까지)를 지운다. 동의 철회(revoke/scopes)만');
  for (const w of ['카톡 알림', '카카오톡 알림', '알려 드려요', '알려드려요', '내일 새벽 5시부터'])
    assert.ok(!SRC.includes(w), '「' + w + '」 — 이 기능은 알림이 아니다(copy-truth)');
  assert.ok(NAMES.length >= 15, '순수 구간의 export 를 못 읽었다 — 이 검사가 낡았다');
  // users 는 읽기만(친구 원칙 「새 시스템은 기존 표를 읽기만」 · T20c 고친 판) — 카톡 판 보호자 확인은 kakao_memo_links.guardian_ok_at 에
  assert.doesNotMatch(SRC, /from\(\s*["'`]users["'`]\s*\)\s*\.\s*(update|insert|upsert|delete)\b/, 'kakao-memo.ts 가 users 를 고친다 — 읽기만');
  assert.ok(!SRC.includes('deps.db.from("users").update'), 'deps.db.from("users").update 가 있다');
});

test('② 상수 — 이름표 그대로', () => {
  assert.equal(P.KM_CONFIG_KEY, 'kakaoMemoOpen');
  assert.equal(P.KM_BATCH, 20);
  assert.equal(P.KM_CONCURRENCY, 5);
  assert.equal(P.KM_FETCH_TIMEOUT_MS, 8000);
  assert.equal(P.KM_RUN_BUDGET_MS, 100000);
  assert.equal(P.KM_DESC_MAX, 60);
  assert.equal(P.KM_STATE_TTL_MS, 15 * 60 * 1000);
  assert.deepEqual(J(P.KM_BREAKER), { first: 10, person: 5 });
  assert.equal(P.KM_SITE, 'https://gocheok.onlybible.kr');
  assert.equal(P.KM_KAUTH, 'https://kauth.kakao.com');
  assert.equal(P.KM_KAPI, 'https://kapi.kakao.com');
});

test('② 문 — kmGate: "on" 모두 · "test" 시험 참여자만 · 그 밖은 닫힘 / kmDoor: "on" · "test" · ""', () => {
  assert.equal(P.kmGate('on', false), true);
  assert.equal(P.kmGate('test', true), true);
  assert.equal(P.kmGate('test', false), false);
  assert.equal(P.kmGate('test', undefined), false);
  assert.equal(P.kmGate('test', 'yes'), false, '시험 참여자 확인 값이 true 가 아니면 닫힘');
  for (const v of [undefined, null, '', 'true', true, 'ON', 'open', 'off', 1, {}, []]) {
    assert.equal(P.kmGate(v, true), false, JSON.stringify(v) + ' 는 닫힘 — 「모름」을 「열림」으로 뭉개지 않는다');
    assert.equal(P.kmDoor(v), '', JSON.stringify(v) + ' 는 닫힘');
  }
  assert.equal(P.kmDoor('on'), 'on');
  assert.equal(P.kmDoor('test'), 'test');
});

test('② env — KM_ENVS 는 js/push.js pushEnv() 의 아홉 값 그대로 · 밖이면 pc', () => {
  const PUSH = read('js', 'push.js');
  const a = PUSH.indexOf('function pushEnv() {');
  const b = PUSH.indexOf('\n}\n', a);
  assert.ok(a >= 0 && b > a, 'js/push.js 에서 pushEnv 를 못 찾았다 — 이 검사가 낡았다');
  const vals = [];
  for (const line of PUSH.slice(a, b).split('\n')) {
    const i = line.indexOf('return ');
    if (i < 0) continue;
    for (const m of line.slice(i).matchAll(/"([a-z-]+)"/g)) vals.push(m[1]);
  }
  assert.equal(vals.length, 9, 'pushEnv 의 돌려주는 값을 못 읽었다 — 이 검사가 낡았다');
  assert.deepEqual(J(P.KM_ENVS), vals, 'pushEnv 가 바뀌면 KM_ENVS 와 콜백 페이지 돌아가기 표(KMCB_BACK)를 같이 고친다');
  for (const v of vals) assert.equal(P.kmEnv(v), v);
  for (const v of [undefined, null, '', 'ios', 'PC', 'android-app ', 'javascript:alert(1)', 3, {}]) assert.equal(P.kmEnv(v), 'pc', JSON.stringify(v) + ' → pc');
});

// ── ③ 암호(T5) ──
const KEY_A = Buffer.alloc(32, 7).toString('base64');   // 시험용 키 — 진짜 키가 아니다
const KEY_B = Buffer.alloc(32, 9).toString('base64');
const UID = '11111111-2222-3333-4444-555555555555';
const UID2 = '66666666-7777-8888-9999-000000000000';
const envOf = (o) => (k) => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : '');
const FULL = { KAKAO_MEMO_REST_KEY: 'rest-key-x', KAKAO_MEMO_CLIENT_SECRET: 'secret-x', KAKAO_MEMO_REDIRECT: 'http://localhost:8765/kakao/', KAKAO_MEMO_ENC_KEY: KEY_A };
const T0 = 1766000000000;

test('③ kmConf — 넷이 다 있어야 · 암호화 키는 32바이트 · 판은 비면 1 · PREV 는 32바이트일 때만', () => {
  assert.deepEqual(J(P.kmConf(envOf(FULL))), { rest: 'rest-key-x', secret: 'secret-x', redirect: 'http://localhost:8765/kakao/', ke: { cur: KEY_A, ver: 1, prev: '' } });
  for (const k of Object.keys(FULL)) assert.equal(P.kmConf(envOf({ ...FULL, [k]: '' })), null, k + ' 가 비면 null(= no-key)');
  assert.equal(P.kmConf(envOf({ ...FULL, KAKAO_MEMO_ENC_KEY: Buffer.alloc(16, 1).toString('base64') })), null, '16바이트 키는 받지 않는다(32바이트 무작위 값의 base64)');
  assert.equal(P.kmConf(envOf({ ...FULL, KAKAO_MEMO_ENC_KEY: '이건-base64-가-아님' })), null);
  const two = J(P.kmConf(envOf({ ...FULL, KAKAO_MEMO_KEY_VER: '2', KAKAO_MEMO_ENC_KEY_PREV: KEY_B })));
  assert.equal(two.ke.ver, 2);
  assert.equal(two.ke.prev, KEY_B);
  assert.equal(J(P.kmConf(envOf({ ...FULL, KAKAO_MEMO_ENC_KEY_PREV: 'short' }))).ke.prev, '', '못 쓰는 PREV 는 버린다');
  for (const v of ['0', '-1', '1.5', 'x', '01', '40000']) assert.equal(P.kmConf(envOf({ ...FULL, KAKAO_MEMO_KEY_VER: v })), null, 'KEY_VER ' + v);
  assert.equal(P.kmConf(null), null);
});

test('③ base64 · base64url — 왕복 · url 꼴에는 + / = 가 없다', () => {
  const bytes = new Uint8Array(256);
  for (let i = 0; i < 256; i++) bytes[i] = i;
  assert.deepEqual([...P.kmUnB64(P.kmB64(bytes))], [...bytes]);
  const u = P.kmB64u(bytes);
  assert.ok(!/[+/=]/.test(u), 'base64url 에 + / = 가 있다');
  assert.deepEqual([...P.kmUnB64u(u)], [...bytes]);
  for (let n = 0; n < 6; n++) assert.deepEqual([...P.kmUnB64u(P.kmB64u(bytes.slice(0, n)))], [...bytes.slice(0, n)], n + '바이트(채움 길이가 다 다르다)');
});

test('③ state — 왕복 · 15분 · 한 글자 바꾸면 bad-state · 다른 키 · 주소에 user_id 가 안 보인다', async () => {
  const ke = { cur: KEY_A, ver: 1, prev: '' };
  const s = await P.kmSealState({ uid: UID, env: 'ios-app', iat: T0 }, ke);
  const parts = s.split('.');
  assert.equal(parts.length, 3);
  assert.equal(parts[0], '1', '판이 맨 앞');
  assert.ok(/^[A-Za-z0-9_-]+$/.test(parts[1] + parts[2]), 'base64url 글자만');
  assert.ok(!s.includes(UID) && !s.includes(UID.slice(0, 8)), 'state 에 user_id 가 보인다');
  assert.deepEqual(J(await P.kmOpenState(s, ke, T0)), { uid: UID, env: 'ios-app', iat: T0 });
  assert.deepEqual(J(await P.kmOpenState(s, ke, T0 + 14 * 60000 + 59000)), { uid: UID, env: 'ios-app', iat: T0 }, '14분 59초는 된다');
  assert.deepEqual(J(await P.kmOpenState(s, ke, T0 + 15 * 60000 + 1)), { error: 'expired', env: 'ios-app' }, '15분이 지나면 expired — env 만 싣는다(uid · iat 는 없다)');
  assert.deepEqual(J(await P.kmOpenState(s, ke, T0 - 120000)), { error: 'bad-state' }, '앞날의 iat 는 받지 않는다');
  const flip = (str, i) => str.slice(0, i) + (str[i] === 'A' ? 'B' : 'A') + str.slice(i + 1);
  for (const i of [2, 5, s.length - 3]) assert.deepEqual(J(await P.kmOpenState(flip(s, i), ke, T0)), { error: 'bad-state' }, i + '번째 글자를 바꾸면 bad-state');
  for (const bad of ['', 'abc', '1.2', '1..', '0.' + parts[1] + '.' + parts[2], '01.' + parts[1] + '.' + parts[2], null, 42, 'x'.repeat(3000)])
    assert.deepEqual(J(await P.kmOpenState(bad, ke, T0)), { error: 'bad-state' }, JSON.stringify(bad).slice(0, 30));
  assert.deepEqual(J(await P.kmOpenState(s, { cur: KEY_B, ver: 1, prev: '' }, T0)), { error: 'bad-state' }, '다른 키로는 못 푼다');
  assert.equal(J(await P.kmOpenState(await P.kmSealState({ uid: UID, env: 'nope', iat: T0 }, ke), ke, T0)).env, 'pc', 'env 는 봉할 때 아홉 값으로 거른다');
  const a = await P.kmSealState({ uid: UID, env: 'pc', iat: T0 }, ke);
  assert.notEqual(a, await P.kmSealState({ uid: UID, env: 'pc', iat: T0 }, ke), 'IV 가 매번 달라 같은 값도 다른 글자');
});

test('③ state 의 g — 시각 글이면 싣고 풀면 그대로 · 없거나 시각이 아니면 싣지 않는다 · 15분이 지나면 g 도 안 준다 · 주소에 안 보인다(T20c 고친 판)', async () => {
  const ke = { cur: KEY_A, ver: 1, prev: '' };
  const G = '2027-01-10T20:00:00.000Z';
  const s = await P.kmSealState({ uid: UID, env: 'kakao', iat: T0, g: G }, ke);
  assert.ok(!s.includes(G) && !s.includes('2027-01-10'), 'state 에 g 가 글자로 보인다');
  assert.deepEqual(J(await P.kmOpenState(s, ke, T0)), { uid: UID, env: 'kakao', iat: T0, g: G });
  assert.deepEqual(J(await P.kmOpenState(s, ke, T0 + 15 * 60000 + 1)), { error: 'expired', env: 'kakao' }, '15분이 지나면 env 만(g 도 없다)');
  for (const bad of [undefined, null, '', 'soon', 42, { x: 1 }]) {
    const t = await P.kmSealState({ uid: UID, env: 'kakao', iat: T0, g: bad }, ke);
    assert.deepEqual(J(await P.kmOpenState(t, ke, T0)), { uid: UID, env: 'kakao', iat: T0 }, JSON.stringify(bad) + ' — g 를 싣지 않는다');
  }
});

test('③ 토큰 — 왕복 · 다른 계정 줄 거절(AAD 에 user_id) · 용도 섞임 거절 · 판 2 + PREV 로 옛 줄 읽기 · 새로 봉할 때는 지금 판', async () => {
  const ke = { cur: KEY_A, ver: 1, prev: '' };
  const t = J(await P.kmSealToken('refresh-token-sample', UID, ke));
  assert.deepEqual(Object.keys(t).sort(), ['enc', 'iv', 'ver']);
  assert.equal(t.ver, 1);
  assert.equal(Buffer.from(t.iv, 'base64').length, 12, 'IV 12바이트');
  assert.ok(!t.enc.includes('refresh'), '평문이 보인다');
  const row = { token_enc: t.enc, token_iv: t.iv, key_ver: t.ver };
  assert.equal(await P.kmOpenToken(row, UID, ke), 'refresh-token-sample');
  await assert.rejects(P.kmOpenToken(row, UID2, ke), '다른 계정 줄로 옮겨 붙이면 풀리지 않는다(AAD 에 user_id)');
  await assert.rejects(P.kmOpenToken(row, UID, { cur: KEY_B, ver: 1, prev: '' }), '다른 키');
  await assert.rejects(P.kmOpenToken({ ...row, token_iv: Buffer.alloc(8).toString('base64') }, UID, ke), 'IV 가 12바이트가 아니면');
  await assert.rejects(P.kmSealToken('', UID, ke), '빈 토큰은 봉하지 않는다');
  // 용도 섞임 — 같은 원본 키 · 같은 판으로 봉한 state 를 토큰 자리에 넣어도 풀리지 않는다(HKDF info · AAD 가 다르다)
  const [, iv, ct] = (await P.kmSealState({ uid: UID, env: 'pc', iat: 1 }, ke)).split('.');
  const b64 = (u) => Buffer.from(u, 'base64url').toString('base64');
  await assert.rejects(P.kmOpenToken({ token_enc: b64(ct), token_iv: b64(iv), key_ver: 1 }, UID, ke), 'state 암호문이 토큰으로 풀린다 — 용도가 섞였다');
  // 키 바꾸기 — 판 2 로 올리고 옛 키를 PREV 에 두면 판 1 줄을 읽는다 · 새로 봉하면 판 2(PREV 없이도 풀린다) · PREV 가 없으면 옛 줄은 못 푼다
  const ke2 = { cur: KEY_B, ver: 2, prev: KEY_A };
  assert.equal(await P.kmOpenToken(row, UID, ke2), 'refresh-token-sample');
  const t2 = J(await P.kmSealToken('refresh-2', UID, ke2));
  assert.equal(t2.ver, 2);
  assert.equal(await P.kmOpenToken({ token_enc: t2.enc, token_iv: t2.iv, key_ver: 2 }, UID, { cur: KEY_B, ver: 2, prev: '' }), 'refresh-2', 'PREV 는 읽기에만 쓴다');
  await assert.rejects(P.kmOpenToken(row, UID, { cur: KEY_B, ver: 2, prev: '' }), 'PREV 없이 옛 판 줄');
  // state 도 같은 규칙 — 판을 바꾼 직후 15분 안의 판 1 state 는 PREV 로 풀린다
  const old = await P.kmSealState({ uid: UID, env: 'kakao', iat: T0 }, ke);
  assert.equal(J(await P.kmOpenState(old, ke2, T0)).uid, UID);
});

test('③ 설계 그대로 — HKDF(SHA-256 · salt 없음 · info km-{용도}-v{판}) · AES-GCM 256 · AAD 를 이쪽에서 따로 풀어 본다', async () => {
  const subtle = globalThis.crypto.subtle;
  const derive = async (info) => subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: new TextEncoder().encode(info) },
    await subtle.importKey('raw', Buffer.from(KEY_A, 'base64'), 'HKDF', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const ke = { cur: KEY_A, ver: 1, prev: '' };
  const t = J(await P.kmSealToken('refresh-x', UID, ke));
  const pt = await subtle.decrypt({ name: 'AES-GCM', iv: Buffer.from(t.iv, 'base64'), additionalData: new TextEncoder().encode('km-token|1|' + UID) },
    await derive('km-token-v1'), Buffer.from(t.enc, 'base64'));
  assert.equal(new TextDecoder().decode(pt), 'refresh-x');
  const [, iv, ct] = (await P.kmSealState({ uid: UID, env: 'pc', iat: 5 }, ke)).split('.');
  const pt2 = await subtle.decrypt({ name: 'AES-GCM', iv: Buffer.from(iv, 'base64url'), additionalData: new TextEncoder().encode('km-state|1') },
    await derive('km-state-v1'), Buffer.from(ct, 'base64url'));
  assert.deepEqual(JSON.parse(new TextDecoder().decode(pt2)), { uid: UID, env: 'pc', iat: 5 });
});

// ── ④ 카카오 글(T6) ──
const MED = { ok: true, ready: true, date: '2026-12-24', dayLabel: '목', heading: '빛으로 오신 주님', message: '오늘 묵상 글입니다.', question: '오늘 나는 누구에게 빛이 될 수 있을까요?', sermonTitle: '설교 제목', usingPrev: false };
const LINK = 'https://gocheok.onlybible.kr/?w=kmed';

test('④ 인가 주소 — 늘 scope=talk_message · response_type=code · client_id · redirect_uri 글자 그대로 · state · 다른 칸 없음', () => {
  const conf = J(P.kmConf(envOf(FULL)));
  const u = new URL(P.kmAuthUrl(conf, 'STATE.abc_-'));
  assert.equal(u.origin + u.pathname, 'https://kauth.kakao.com/oauth/authorize');
  assert.equal(u.searchParams.get('scope'), 'talk_message', '이 앱에서 talk_message 는 [이용 중 동의]라 빼면 메시지 동의를 묻지 않는다');
  assert.equal(u.searchParams.get('response_type'), 'code');
  assert.equal(u.searchParams.get('client_id'), 'rest-key-x');
  assert.equal(u.searchParams.get('redirect_uri'), 'http://localhost:8765/kakao/', 'code 교환 때와 글자까지 같아야 한다');
  assert.equal(u.searchParams.get('state'), 'STATE.abc_-');
  assert.deepEqual([...u.searchParams.keys()].sort(), ['client_id', 'redirect_uri', 'response_type', 'scope', 'state']);
});

test('④ 철회 본문 — scopes 하나에 talk_message 하나뿐', () => {
  const q = new URLSearchParams(P.kmRevokeForm());
  assert.deepEqual([...q.keys()], ['scopes']);
  assert.deepEqual(JSON.parse(q.get('scopes')), ['talk_message']);
});

test('④ 카드 — 제목 두 경우 · 설명은 질문(없으면 묵상 글) · 그림 폭 · 높이 · 링크 넷이 ?w=kmed · 이름 · 소속 없음', () => {
  const t = J(P.kmFeedTemplate({ ...MED, name: '홍길동', bu: '1교구', user_id: UID }, 'card-christmas-4'));
  assert.equal(t.object_type, 'feed');
  assert.equal(t.content.title, '🌿 오늘의 묵상 · 빛으로 오신 주님');
  assert.equal(t.content.description, MED.question);
  assert.equal(t.content.image_url, 'https://gocheok.onlybible.kr/img/share/card-christmas-4.webp');
  assert.equal(t.content.image_width, 1080);
  assert.equal(t.content.image_height, 1350);
  assert.deepEqual([t.content.link.web_url, t.content.link.mobile_web_url, t.buttons[0].link.web_url, t.buttons[0].link.mobile_web_url], [LINK, LINK, LINK, LINK],
    '카드 · 단추 모두 web_url · mobile_web_url 둘 다 ?w=kmed');
  assert.equal(t.buttons.length, 1);
  assert.equal(t.buttons[0].title, '묵상 펴 보기');
  const s = JSON.stringify(t);
  for (const x of ['홍길동', '1교구', UID, '설교 제목', 'user_id', '"name"', '"bu"']) assert.ok(!s.includes(x), x + ' 가 카드에 들어갔다 — 이름 · 소속은 넣지 않는다');
  assert.equal(J(P.kmFeedTemplate({ ...MED, heading: '  ' }, 'bg-dawn')).content.title, '🌿 오늘의 묵상', '제목이 비면 머리말만');
  assert.equal(J(P.kmFeedTemplate({ ...MED, heading: undefined }, 'bg-dawn')).content.title, '🌿 오늘의 묵상');
  assert.equal(J(P.kmFeedTemplate({ ...MED, question: '' }, 'bg-dawn')).content.description, MED.message, '질문이 없으면 묵상 글');
  assert.equal(J(P.kmFeedTemplate({ ...MED, heading: '첫 줄\n둘째 줄' }, 'bg-dawn')).content.title, '🌿 오늘의 묵상 · 첫 줄 둘째 줄', '줄바꿈은 빈칸');
});

test('④ kmDesc — 60자(코드 포인트)까지 그대로 · 넘으면 60자 + 「…」 · 줄바꿈 · 겹친 빈칸 정리', () => {
  assert.equal(P.kmDesc('가'.repeat(60)), '가'.repeat(60));
  assert.equal(P.kmDesc('가'.repeat(61)), '가'.repeat(60) + '…');
  assert.equal(P.kmDesc('🙏'.repeat(61)), '🙏'.repeat(60) + '…', '이모지 하나 = 한 글자(UTF-16 두 칸을 가르지 않는다)');
  assert.equal(P.kmDesc('첫째\n\n둘째   셋째 '), '첫째 둘째 셋째');
  assert.equal(P.kmDesc('가'.repeat(59) + ' 나다'), '가'.repeat(59) + '…', '자른 끝의 빈칸은 떼고 「…」');
  assert.equal(P.kmDesc(null), '');
  assert.equal(P.kmDesc(42), '');
});

test('④ 확인 메시지 — 설계 글 그대로 · 200자 안 · 「알림 소리는 나지 않아요」 · 「묵상이 준비된 날」 · 단추 「앱 열기」 /', () => {
  const w = J(P.kmWelcomeTemplate());
  assert.equal(w.object_type, 'text');
  assert.equal(w.text, '✅ 카톡으로 묵상 받기가 켜졌어요. 이제부터 묵상이 준비된 날 새벽 5시 무렵 오늘의 묵상이 이 『나와의 채팅』에 와요. 알림 소리는 나지 않아요. 끄기: 앱 설정 > 카톡으로 묵상 받기');
  assert.ok(Array.from(w.text).length <= 200, '텍스트 템플릿은 200자 안');
  assert.ok(w.text.includes('알림 소리는 나지 않아요'));
  assert.ok(w.text.includes('묵상이 준비된 날'), '「매일」을 말하면 「묵상이 준비된 날」을 붙인다');
  assert.equal(w.button_title, '앱 열기');
  assert.deepEqual(w.link, { web_url: 'https://gocheok.onlybible.kr/', mobile_web_url: 'https://gocheok.onlybible.kr/' });
});

// webp 머리에서 폭 · 높이(VP8 · VP8L · VP8X 세 꼴)
function webpSize(file) {
  const b = fs.readFileSync(file);
  assert.equal(b.toString('ascii', 0, 4) + b.toString('ascii', 8, 12), 'RIFFWEBP', file + ' 가 webp 가 아니다');
  const t = b.toString('ascii', 12, 16);
  if (t === 'VP8X') return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
  if (t === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
  if (t === 'VP8L') { const v = b.readUInt32LE(21); return { w: (v & 0x3fff) + 1, h: ((v >> 14) & 0x3fff) + 1 }; }
  assert.fail(file + ' 의 webp 꼴(' + t + ')을 모른다');
}

test('④ 그림 크기 — 묵상 그림(app.js MED_BG)이 모두 KM_IMG(카드가 싣는 폭 · 높이)와 같다', () => {
  const APP = read('app.js');
  const a = APP.indexOf('const MED_BG = {');
  const b = APP.indexOf('\n};\n', a);
  assert.ok(a >= 0 && b > a, 'app.js 에서 MED_BG 를 못 찾았다 — 이 검사가 낡았다');
  const box = {};
  vm.runInNewContext(APP.slice(a, b + 4) + '\nthis.MED_BG = MED_BG;', box);
  const ids = [...new Set(Object.values(box.MED_BG).flat())];
  assert.ok(ids.length >= 40, '그림 수가 이상하다 — 이 검사가 낡았다');
  assert.deepEqual(J(P.KM_IMG), { w: 1080, h: 1350 });
  for (const id of ids) assert.deepEqual(webpSize(path.join(ROOT, 'img', 'share', id + '.webp')), J(P.KM_IMG), id + '.webp 크기가 KM_IMG 와 다르다 — 그림마다 다르면 KM_IMG 를 표로 바꾼다');
});

// ── ⑤ 결과 나누기 · 차단기 · note(T7) ──
const R = (status, body, err) => ({ status, body, err: err || null });
const K = (x) => { const o = J(x); return o.kind + (o.reason ? '/' + o.reason : '') + (o.code ? ' ' + o.code : ''); };

test('⑤ 토큰 갱신 나누기 — 설계 표 한 줄 = 시험 한 줄 · HTTP 상태가 아니라 error · error_code 로', () => {
  const rows = [
    [R(200, { access_token: 'a', token_type: 'bearer', expires_in: 21599 }), 'ok'],
    [R(200, { access_token: 'a', refresh_token: 'r', refresh_token_expires_in: 5183999 }), 'ok'],
    [R(400, { error: 'invalid_grant', error_code: 'KOE322', error_description: 'x' }), 'person/token KOE322'],
    [R(400, { error: 'invalid_grant' }), 'person/token invalid_grant'],
    [R(400, { error_code: 'KOE322' }), 'person/token KOE322'],
    [R(401, { error: 'invalid_client', error_code: 'KOE010' }), 'system KOE010'],
    [R(401, { error: 'invalid_client', error_code: 'KOE101' }), 'system KOE101'],
    [R(400, { error: 'unauthorized_client' }), 'system unauthorized_client'],
    [R(400, { error: 'invalid_request', error_code: 'KOE004' }), 'system KOE004'],
    [R(400, { error: 'invalid_request', error_code: 'KOE999' }), 'system KOE999'],
    [R(400, { error: 'invalid_request', error_code: 'KOE237' }), 'temp KOE237'],
    [R(429, null), 'temp http429'],
    [R(500, null), 'temp http500'],
    [R(503, { error: 'server_error' }), 'temp server_error'],
    [R(0, null, 'timeout'), 'temp timeout'],
    [R(0, null, 'network'), 'temp network'],
    [R(0, null, 'lost'), 'temp lost'],   // 보낸 뒤 끊겼을 수 있는 던짐 — 갱신은 그대로 일시(최종 검토 daily-2)
    [R(200, {}), 'system http200'],
    [R(400, null), 'system http400'],
  ];
  for (const [r, want] of rows) assert.equal(K(P.kmClassifyRefresh(r)), want, JSON.stringify(r));
  assert.equal(K(P.kmClassifyRefresh(R(401, { error: 'invalid_grant', error_code: 'KOE322' }))), 'person/token KOE322', '401 이어도 error 가 invalid_grant 면 사람 끊김');
  assert.equal(K(P.kmClassifyRefresh(R(400, { error: 'invalid_client', error_code: 'KOE010' }))), 'system KOE010', '400 이어도 invalid_client 면 시스템 — 시크릿을 바꾼 날 모두를 끊김으로 표시하지 않게');
  assert.equal(K(P.kmClassifyRefresh(null)), 'system http0');
});

test('⑤ 보내기 나누기 — 설계 표 한 줄 = 시험 한 줄 · 보내기 전 망 오류는 일시 · 보낸 뒤 시간 초과는 모름', () => {
  const rows = [
    [R(200, { result_code: 0 }), 'ok'],
    [R(401, { msg: 'x', code: -401 }), 'person/token -401'],
    [R(403, { msg: 'x', code: -402 }), 'person/scope -402'],
    [R(400, { msg: 'x', code: -501 }), 'person/not-talk-user -501'],
    [R(403, { msg: 'x', code: -5 }), 'system -5'],
    [R(500, { code: -1 }), 'temp -1'],
    [R(400, { code: -7 }), 'temp -7'],
    [R(400, { code: -10 }), 'temp -10'],
    [R(400, { code: -603 }), 'temp -603'],
    [R(503, { code: -9798 }), 'temp -9798'],
    [R(502, null), 'temp http502'],
    [R(0, null, 'network'), 'temp network'],
    [R(0, null, 'lost'), 'unknown lost'],   // 연결 전이 확실하지 않은 던짐 — 도착을 모른다 = 보낸 것으로(두 통보다 하루 빠짐 · 최종 검토 daily-2)
    [R(0, null, 'timeout'), 'unknown timeout'],
    [R(400, { msg: 'template', code: -2 }), 'other -2'],
    [R(400, { code: -3 }), 'other -3'],
    [R(400, null), 'other http400'],
    [R(200, { result_code: 1 }), 'other http200'],
  ];
  for (const [r, want] of rows) assert.equal(K(P.kmClassifySend(r)), want, JSON.stringify(r));
  assert.equal(K(P.kmClassifySend(R(200, { code: -401 }))), 'person/token -401', 'HTTP 상태가 아니라 code 로');
  assert.equal(K(P.kmClassifySend(R(401, { code: -2 }))), 'other -2', '401 이어도 code 가 -2 면 끊김이 아니다');
  assert.equal(K(P.kmClassifySend(R(400, { code: '-402' }))), 'person/scope -402', '글자로 온 code 도 숫자로 읽는다');
});

test('⑤ fetch 던짐 나누기 kmThrowKind — 연결 전으로 확실한 꼴만 network · 한도는 timeout · 그 밖(보낸 뒤 끊김 · reset)은 lost(최종 검토 daily-2)', () => {
  const E = (name, message) => { const e = new Error(message); e.name = name; return e; };
  const head = 'error sending request for url (https://kapi.kakao.com/v2/api/talk/memo/default/send): ';
  assert.equal(P.kmThrowKind(E('TimeoutError', 'x')), 'timeout');
  assert.equal(P.kmThrowKind(E('AbortError', 'x')), 'timeout');
  for (const m of ['client error (Connect): tcp connect error: Connection refused (os error 111)',
    'client error (Connect): dns error: failed to lookup address information: Name or service not known',
    'error trying to connect: tcp connect error: Connection refused (os error 111)',
    'error trying to connect: dns error: failed to lookup address information: nodename nor servname provided',
    'Connection refused (os error 61)'])
    assert.equal(P.kmThrowKind(E('TypeError', head + m)), 'network', m);
  for (const m of ['client error (SendRequest): connection closed before message completed', 'connection error: connection reset',
    'connection error: Connection reset by peer (os error 104)', 'network', ''])
    assert.equal(P.kmThrowKind(E('TypeError', head + m)), 'lost', m || '(빈 글)');
  assert.equal(P.kmThrowKind(null), 'lost', '모르는 던짐은 lost');
  assert.equal(P.kmThrowKind('dns error'), 'network', '글자로 던져도 본다');
});

test('⑤ 차단기 — 처리한 분이 10명 이상일 때만 · 처음 10명 가운데 「사람 끊김」 5명 이상', () => {
  const k = (s) => s.split('').map((c) => (c === 'p' ? 'person' : c === 'o' ? 'ok' : 'temp'));
  assert.equal(P.kmBreaker(k('ppppoooooo')), false, '10명 중 4명');
  assert.equal(P.kmBreaker(k('pppppooooo')), true, '10명 중 5명');
  assert.equal(P.kmBreaker(k('oooooopppppppp')), false, '열한째부터는 세지 않는다 — 처음 10명 중 4명');
  assert.equal(P.kmBreaker(k('pppppo')), false, '10명이 안 되면 판정하지 않는다 — 6명 중 5명이어도');
  assert.equal(P.kmBreaker(k('ppppppppp')), false, '9명 모두 끊겨도 10명이 안 되면 판정하지 않는다');
  assert.equal(P.kmBreaker(k('pppp')), false, '4명뿐이면 넷 다 끊겨도 아니다');
  assert.equal(P.kmBreaker(k('ptptptptpt')), true, '사이에 일시가 섞여도 처음 10명 중 5명');
  assert.equal(P.kmBreaker([]), false);
  assert.equal(P.kmBreaker(null), false);
});

test('⑤ note — 키 열 그대로 · 있을 때만 system · breaker · othercode · 그 밖 코드가 절반을 넘으면 system:other · 300자 · kmNoteGet 왕복', () => {
  const zero = 'run:a · state:ran · cleaned:0 · broken:0 · temp:0 · unknown:0 · other:0 · guardian:0 · changed:0 · savefail:0 · remaining:0';
  assert.equal(P.kmRunNote({}), zero);
  assert.equal(P.kmRunNote(null), zero);
  assert.equal(P.kmRunNote({ run: 'b', state: 'not-ready' }), zero.replace('run:a', 'run:b').replace('state:ran', 'state:not-ready'));
  assert.equal(P.kmRunNote({ run: 'zz' }), zero, '모르는 회차 표시는 a');
  assert.equal(P.kmRunNote({ broken: -3, temp: 'x', cleaned: 2.7 }), zero.replace('cleaned:0', 'cleaned:2'), '음수 · 글자는 0 · 소수는 버림');
  const n = P.kmRunNote({ run: 'a', state: 'system', total: 20, cleaned: 2, broken: 1, temp: 3, unknown: 1, other: 4, guardian: 1, changed: 1, savefail: 1, remaining: 5, system: 'KOE010', breaker: true, othercode: { '-2': 4 } });
  assert.equal(n, 'run:a · state:system · cleaned:2 · broken:1 · temp:3 · unknown:1 · other:4 · guardian:1 · changed:1 · savefail:1 · remaining:5 · system:KOE010 · breaker:1 · othercode:-2=4');
  for (const k of ['run', 'state', 'cleaned', 'broken', 'temp', 'unknown', 'other', 'guardian', 'changed', 'savefail', 'remaining', 'system', 'breaker', 'othercode'])
    assert.notEqual(P.kmNoteGet(n, k), '', k + ' 를 다시 읽는다');
  assert.equal(P.kmRunNote({ cleanfail: 1 }), zero + ' · cleanfail:1', '정리 실패는 있을 때만');
  assert.equal(P.kmNoteGet(P.kmRunNote({ cleanfail: true }), 'cleanfail'), '1');
  assert.equal(P.kmNoteGet(zero, 'cleanfail'), '', '없으면 빈 글');
  // 최종 검토 고침 A — 풀 수 없어 끊김으로 적은 줄 수(decrypt) · 시간 한도로 잡기 고리를 멈춤(budget)은 있을 때만
  assert.equal(P.kmRunNote({ decrypt: 2 }), zero + ' · decrypt:2');
  assert.equal(P.kmRunNote({ budget: 1 }), zero + ' · budget:1');
  assert.equal(P.kmRunNote({ budget: true }), zero + ' · budget:1');
  assert.equal(P.kmRunNote({ decrypt: 0, budget: 0 }), zero, '0 이면 싣지 않는다');
  assert.equal(P.kmRunNote({ cleanfail: 1, decrypt: 1, budget: 1, othercode: { '-2': 1 } }), zero + ' · cleanfail:1 · decrypt:1 · budget:1 · othercode:-2=1');
  // 최종 검토 반영 — 풀 수 없어 건너뛰기만 한 줄 수(undec · 끊김 차단기에 걸림 · 토큰 그대로)는 있을 때만 · decrypt 다음
  assert.equal(P.kmRunNote({ undec: 4 }), zero + ' · undec:4');
  assert.equal(P.kmRunNote({ undec: 0 }), zero);
  assert.equal(P.kmRunNote({ system: 'decrypt', decrypt: 1, undec: 3, budget: 1 }), zero + ' · system:decrypt · decrypt:1 · undec:3 · budget:1');
  assert.equal(P.kmNoteGet(P.kmRunNote({ undec: 3 }), 'undec'), '3');
  assert.equal(P.kmNoteGet(n, 'remaining'), '5');
  assert.equal(P.kmNoteGet(n, 'system'), 'KOE010');
  assert.equal(P.kmNoteGet(zero, 'system'), '', '없으면 빈 글');
  assert.equal(P.kmNoteGet(null, 'run'), '');
  // 그 밖 코드가 잡은 수의 절반을 넘으면 system:other{코드} — monitor 의 「system: 있음」 규칙이 경보한다(스펙과 다른 점 16)
  assert.equal(P.kmNoteGet(P.kmRunNote({ total: 10, other: 6, othercode: { '-2': 6 } }), 'system'), 'other-2');
  assert.equal(P.kmNoteGet(P.kmRunNote({ total: 10, other: 5, othercode: { '-2': 5 } }), 'system'), '', '꼭 절반은 넘은 것이 아니다');
  assert.equal(P.kmNoteGet(P.kmRunNote({ total: 10, system: '-5', othercode: { '-2': 9 } }), 'system'), '-5', '이미 시스템 오류면 그 코드');
  // 300자 · 코드는 영문 · 숫자 · - · _ 만(카카오가 보낸 글이 note 를 어지럽히지 않게)
  const many = {};
  for (let i = 0; i < 60; i++) many['-' + (100 + i)] = 1;
  assert.ok(P.kmRunNote({ total: 1000, othercode: many }).length <= 300);
  const odd = P.kmRunNote({ system: 'KOE<b>010 · x' });
  assert.equal(P.kmNoteGet(odd, 'system'), 'KOEb010x');
  assert.ok(!odd.includes('<'));
});

// ── ⑥ 감시 판정 · ⑦ 이름표(T9) ──
const ROW = (nums, c) => ({ sent: 0, failed: 0, total: 0, sent_at: '2026-12-24T20:00:05Z', ...nums, note: P.kmRunNote({ ...(c || {}), total: (nums && nums.total) || 0 }) });
const MON = (o) => J(P.kmMonitorProblems(o));
const has = (list, word) => list.some((s) => s.includes(word));

test('⑥ kmMonitorProblems — 닫힘 · 연결 0 은 조용 · 읽기 오류는 하나 · 모두 정상이면 []', () => {
  assert.deepEqual(MON({ gate: false, readError: true, links: 5, rows: [] }), [], '닫힘이면 아무것도 안 본다');
  assert.deepEqual(MON({ gate: 'on', links: 5, rows: [] }), [], 'gate 는 true 만 열림');
  assert.deepEqual(MON(null), []);
  assert.equal(MON({ gate: true, readError: true, links: 0, rows: [] }).length, 1, '읽기 오류는 경보 하나');
  assert.deepEqual(MON({ gate: true, links: 0, rows: [] }), [], '보낼 연결이 없으면 조용(문을 연 첫날 · 크론 전 헛경보 없음)');
  const ok = [ROW({ sent: 18, total: 20 }, { run: 'a', broken: 1, temp: 1 }), ROW({ sent: 2, total: 2 }, { run: 'b' })];
  assert.deepEqual(MON({ gate: true, links: 22, rows: ok }), [], '정상');
  assert.deepEqual(MON({ gate: true, links: 3, rows: [ROW({}, { state: 'not-ready' }), ROW({}, { run: 'b', state: 'not-ready' })] }), [], '묵상 준비 중인 날은 조용');
});

test('⑥ kmMonitorProblems — 정리 실패는 문 닫힘 · 연결 0 이어도 울린다', () => {
  const bad = [ROW({ sent: 0, total: 0 }, { cleanfail: 1 })];
  assert.equal(MON({ gate: false, links: 0, rows: bad }).length, 1, '닫혀도 경보');
  assert.equal(MON({ gate: true, links: 0, rows: bad }).length, 1, '연결 0 이어도 경보');
  assert.deepEqual(MON({ gate: false, links: 0, rows: [ROW({}, {})] }), [], '실패 없으면 조용');
});

test('⑥ kmMonitorProblems — 규칙 하나씩 · 건수만', () => {
  const one = (rows, links) => MON({ gate: true, links: links == null ? 5 : links, rows });
  const none = one([]);
  assert.equal(none.length, 1);
  assert.ok(has(none, '기록이 없습니다'));
  const sys = one([ROW({ total: 20 }, { state: 'system', system: 'KOE010' })]);
  assert.ok(has(sys, 'KOE010'), 'system: 있음');
  assert.ok(has(sys, '카카오 콘솔') && !has(sys, 'DB'), '카카오 쪽 코드(KOE010)는 카카오 콘솔 · api 시크릿을 보라고');
  const dbw = one([ROW({ sent: 1, total: 1 }, { state: 'system', system: 'sent-write' })]);
  assert.ok(has(dbw, 'DB') && !has(dbw, '카카오 콘솔'), 'DB 쓰기 장애(sent-write)는 카카오 콘솔이 아니라 DB · api 로그를 보라고');
  const oth = one([ROW({ sent: 4, total: 10 }, { other: 6, othercode: { '-2': 6 } })]);
  assert.ok(has(oth, '절반') && !has(oth, '멈췄습니다'), '그 밖 코드가 절반을 넘은 회차는 「멈췄다」가 아니다 — 끝까지 돌았다');
  const z = one([ROW({ total: 3 }, { temp: 3 })]);
  assert.equal(z.length, 1);
  assert.ok(has(z, '0건'), '보낸 수 0 · 잡은 수 > 0');
  assert.deepEqual(one([ROW({ total: 0 }, { state: 'not-ready' }), ROW({ sent: 4, total: 4 }, { run: 'b' })]), [], 'not-ready 줄은 보낸 수 0 규칙에서 뺀다');
  const rem = one([ROW({ sent: 10, total: 20 }, { remaining: 10 }), ROW({ sent: 5, total: 5 }, { run: 'b', remaining: 3 })]);
  assert.equal(rem.length, 1);
  assert.ok(has(rem, '3명'), '마지막 줄 remaining > 0');
  assert.deepEqual(one([ROW({ sent: 10, total: 20 }, { remaining: 10 }), ROW({ sent: 10, total: 10 }, { run: 'b' })]), [], '앞 회차가 남겨도 뒤 회차가 다 했으면 조용');
  assert.equal(one([ROW({ sent: 14, total: 20 }, { broken: 6 })]).length, 1, '20명 중 끊김 6 = 30% → 경보');
  assert.deepEqual(one([ROW({ sent: 15, total: 20 }, { broken: 5 })]), [], '20명 중 5 → 조용');
  assert.equal(one([ROW({ sent: 2, total: 5 }, { broken: 3 })]).length, 1, '5명 중 3 — 최소 3');
  assert.deepEqual(one([ROW({ sent: 3, total: 5 }, { broken: 2 })]), [], '5명 중 2 → 조용');
  assert.equal(one([ROW({ sent: 7, total: 8 }, { broken: 1 }), ROW({ sent: 0, total: 2 }, { run: 'b', broken: 2 })]).length, 1, '두 줄을 합쳐 10명 중 3');
  assert.ok(has(one([ROW({ total: 10 }, { state: 'breaker', breaker: true })]), '차단기'), '차단기로 멈춘 회차');
  assert.ok(has(one([ROW({ total: 3 }, { cleanfail: 1 })]), 'kakao_memo_cleanup'), '정리 실패는 경보');
  assert.ok(!has(one([ROW({ total: 3 }, {})]), 'kakao_memo_cleanup'), 'cleanfail 없는 줄은 조용');
  assert.ok(has(one([ROW({}, { state: 'no-key' })]), 'no-key'), '시크릿이 빠진 회차');
  assert.ok(has(one([ROW({}, { state: 'tester-read-fail' })]), 'tester-read-fail'), '시험 참여자 명단을 못 읽은 회차');
  for (const s of [...none, ...sys, ...oth, ...z, ...rem]) {
    assert.ok(s.startsWith('💬 카톡 묵상 —'), s);
    assert.ok(!/[0-9a-f]{8}-[0-9a-f]{4}/.test(s), '경보 글에 계정 번호 꼴: ' + s);
  }
});

test('⑥ kmMonitorProblems — 시간 한도(budget:1) · 풀 수 없어 끊김(decrypt:N) · DB 쓰기 코드(guardian-del · broken-write)(최종 검토 고침 A)', () => {
  const one = (rows, links) => MON({ gate: true, links: links == null ? 5 : links, rows });
  // 잡기 고리가 시간 한도로 멈춘 마지막 회차 — remaining 0 이어도 경보 하나(아직 잡지 않은 분이 있을 수 있다)
  const bud = one([ROW({ sent: 20, total: 20 }, { budget: 1 }), ROW({ sent: 20, total: 20 }, { run: 'b', budget: 1 })]);
  assert.equal(bud.length, 1, bud.join(' / '));
  assert.ok(has(bud, '시간 한도') && has(bud, '있을 수'), bud[0]);
  // remaining 과 budget 이 함께면 경보는 한 번
  const both = one([ROW({ sent: 15, total: 20 }, { run: 'b', remaining: 5, budget: 1 })]);
  assert.equal(both.length, 1, both.join(' / '));
  assert.ok(has(both, '5명'));
  // 앞 회차만 시간 한도였고 뒤 회차가 다 했으면 조용
  assert.deepEqual(one([ROW({ sent: 20, total: 20 }, { budget: 1 }), ROW({ sent: 3, total: 3 }, { run: 'b' })]), []);
  // decrypt:N — 두 회차를 합쳐 한 번
  const dec = one([ROW({ sent: 8, total: 10 }, { decrypt: 2 }), ROW({ sent: 1, total: 2 }, { run: 'b', decrypt: 1 })]);
  assert.equal(dec.length, 1, dec.join(' / '));
  assert.ok(has(dec, '3줄') && has(dec, '다시 연결'), dec[0]);
  // 끊김(decrypt)은 같은 판에서 다른 줄이 풀렸을 때만 적는다(최종 검토 반영) — 살필 곳은 계정 합치기 · 되살리기 절(옛 판 키 PREV 는 이제 끊김의 원인이 아니다)
  assert.ok(has(dec, '계정 합치기') && has(dec, '되살리기') && !has(dec, 'ENC_KEY_PREV'), dec[0]);
  // 끊김으로 적은 줄은 보낼 연결 수에서 빠진다 — 연결이 0 이 되어도 알린다
  assert.equal(MON({ gate: true, links: 0, rows: [ROW({ sent: 0, total: 1 }, { decrypt: 1 })] }).length, 1);
  // DB 쓰기 코드는 카카오 콘솔이 아니라 DB · api 로그를 보라고
  for (const code of ['guardian-del', 'broken-write']) {
    const m = one([ROW({ sent: 1, total: 2 }, { state: 'system', system: code })]);
    assert.ok(has(m, code) && has(m, 'DB') && !has(m, '카카오 콘솔'), code + ': ' + m.join(' / '));
  }
  // 풀 수 없어 건너뛰기만 한 회차(system:decrypt · undec:N — 끊김 차단기에 걸림 · 다른 분은 보냈을 수 있다) — 「멈췄습니다」가 아니라 건너뛴 줄 수 · 살필 시크릿 셋
  const skip = one([ROW({ sent: 1, total: 5 }, { state: 'system', system: 'decrypt', undec: 4 })]);
  assert.equal(skip.length, 1, skip.join(' / '));
  assert.ok(has(skip, '4줄') && has(skip, '건너뛰었습니다') && !has(skip, '멈췄습니다') && !has(skip, '끊김으로 표시했습니다'), skip[0]);
  for (const w of ['KAKAO_MEMO_ENC_KEY', 'KAKAO_MEMO_KEY_VER', 'KAKAO_MEMO_ENC_KEY_PREV', 'api 시크릿', '토큰은 그대로']) assert.ok(has(skip, w), w + ': ' + skip[0]);
  // 연결이 적으면 키가 맞아도 그 줄만 깨진 경우(계정 합치기 경합)가 이 글로 온다(판에서 푼 줄이 없거나 못 푼 수 ≥ 푼 수) — 그 갈래도 함께(최종 검토 고침 C)
  for (const w of ['키가 맞다면', '그 줄만 깨진 것일 수 있습니다', '끄고 다시 연결']) assert.ok(has(skip, w), w + ': ' + skip[0]);
  // 두 회차가 같은 줄을 건너뛰었으면 더하지 않고 큰 쪽(05:20 회차가 같은 줄을 다시 잡는다)
  const skip2 = one([ROW({ sent: 1, total: 5 }, { state: 'system', system: 'decrypt', undec: 4 }), ROW({ sent: 0, total: 4 }, { run: 'b', state: 'system', system: 'decrypt', undec: 4 })]);
  assert.ok(has(skip2, '4줄') && !has(skip2, '8줄'), skip2.join(' / '));
  // undec 칸이 없는 옛 줄(system:decrypt 만)도 같은 글(줄 수 없이)
  const old = one([ROW({ total: 2 }, { state: 'system', system: 'decrypt' })]);
  assert.ok(has(old, '건너뛰었습니다') && has(old, 'api 시크릿') && !has(old, '멈췄습니다'), old.join(' / '));
  // 다른 시스템 코드로 멈춘 회차에 건너뛴 줄이 함께면 두 글 모두(멈춤은 그 코드만)
  const mix = one([ROW({ sent: 1, total: 5 }, { state: 'system', system: 'sent-write', undec: 2 })]);
  assert.ok(has(mix, '멈췄습니다') && has(mix, 'sent-write') && has(mix, '2줄') && has(mix, '건너뛰었습니다'), mix.join(' / '));
  assert.ok(!mix.some((s) => s.includes('멈췄습니다') && s.includes('decrypt')), mix.join(' / '));
  for (const s of [...bud, ...both, ...dec, ...skip, ...old, ...mix]) assert.ok(s.startsWith('💬 카톡 묵상 —'), s);
});

test('⑦ 이름표 — 구역 B 가 내놓는 이름이 순수 구간에 모두 export 돼 있다(T10~T14 가 기댄다)', () => {
  const want = ['KM_CONFIG_KEY', 'KM_BATCH', 'KM_CONCURRENCY', 'KM_FETCH_TIMEOUT_MS', 'KM_RUN_BUDGET_MS', 'KM_DESC_MAX', 'KM_STATE_TTL_MS', 'KM_BREAKER', 'KM_ENVS',
    'KM_SITE', 'KM_KAUTH', 'KM_KAPI', 'KM_IMG', 'KM_BG', 'KM_BG_OPEN', 'kmGate', 'kmDoor', 'kmEnv', 'kmConf', 'kmB64', 'kmUnB64', 'kmB64u', 'kmUnB64u', 'kmDeriveKey',
    'kmSealState', 'kmOpenState', 'kmSealToken', 'kmOpenToken', 'kmAuthUrl', 'kmRevokeForm', 'kmYmdDay', 'kmDayBg', 'kmDesc', 'kmFeedTemplate', 'kmWelcomeTemplate',
    'kmClassifyRefresh', 'kmClassifySend', 'kmThrowKind', 'kmBreaker', 'kmRunNote', 'kmNoteGet', 'kmMonitorProblems', 'kmGuardianBlocked', 'kmGuardianRenewable', 'KM_GUARDIAN_SINCE', 'kmLatestIso'];
  for (const n of want) assert.ok(NAMES.includes(n), n + ' 가 순수 구간에 export 돼 있지 않다');
  assert.match(P.KM_GUARDIAN_SINCE, /^20\d\d-\d\d-\d\dT\d\d:00:00\+09:00$/, 'KM_GUARDIAN_SINCE 는 카카오 항목이 든 방침이 운영에 나간 때(라이브에서 확인한 때 + 6시간 뒤 첫 정시 · KST · T24 Step 10b) — 빈 값으로 돌아가면 어린 부서가 모두 막힌다');
  assert.ok(!Number.isNaN(Date.parse(P.KM_GUARDIAN_SINCE)), 'KM_GUARDIAN_SINCE 가 시각으로 읽히지 않는다');
});

// ── ⑧ 어린 부서 보호자 확인(T20c · 친구 12-24 「한 번 더 받기」) ──
//   카카오 회원번호 · 토큰 보관이 적힌 방침이 운영에 나간 때(since · ISO 시각) 뒤의 보호자 확인만 인정한다. 날짜가 아니라 시각으로 견준다.
const NG = (u) => !!(u && u.type === '교회학교');
const SINCE = '2026-12-28T05:00:00Z';
const kidAt = (at) => ({ type: '교회학교', guardian_ok_at: at });

test('⑧ kmGuardianBlocked — 어린 부서는 since 뒤의 보호자 확인만 통과 · since 빈 값 · 확인 없음 · 시각이 아님은 막힘', () => {
  assert.equal(P.kmGuardianBlocked({ type: '교구' }, NG, SINCE), false, '어른');
  assert.equal(P.kmGuardianBlocked({ type: '교구' }, NG, ''), false, '어른은 since 가 비어도');
  assert.equal(P.kmGuardianBlocked(null, NG, SINCE), false, '사람 없음');
  assert.equal(P.kmGuardianBlocked(kidAt('2027-01-01T00:00:00Z'), NG, ''), true, '어린이 · since 빈 값 → 막힘(모름은 닫힘)');
  assert.equal(P.kmGuardianBlocked(kidAt('2027-01-01T00:00:00Z'), NG), true, '어린이 · since 안 줌 → 막힘');
  assert.equal(P.kmGuardianBlocked(kidAt(null), NG, SINCE), true, '어린이 · 확인 없음');
  assert.equal(P.kmGuardianBlocked({ type: '교회학교' }, NG, SINCE), true, '어린이 · 확인 칸 없음');
  assert.equal(P.kmGuardianBlocked(kidAt('2026-12-28T04:59:59Z'), NG, SINCE), true, 'since 보다 1초 앞 → 막힘');
  assert.equal(P.kmGuardianBlocked(kidAt('2026-12-28T05:00:00Z'), NG, SINCE), false, 'since 와 같은 시각 → 통과');
  assert.equal(P.kmGuardianBlocked(kidAt('2026-12-28T05:00:01Z'), NG, SINCE), false, 'since 뒤 → 통과');
  assert.equal(P.kmGuardianBlocked(kidAt('2026-12-28 14:00:00.123456+09'), NG, SINCE), false, 'DB timestamptz 꼴(마이크로초 · +09) — 같은 날 아침 05:00Z = 14:00 KST');
  assert.equal(P.kmGuardianBlocked(kidAt('2026-12-28T13:59:59+09:00'), NG, SINCE), true, '같은 날이라도 since 앞 시각이면 막힘(날짜가 아니라 시각)');
  assert.equal(P.kmGuardianBlocked(kidAt('x'), NG, SINCE), true, '확인이 시각이 아님 → 막힘');
  assert.equal(P.kmGuardianBlocked(kidAt('2027-01-01T00:00:00Z'), NG, 'soon'), true, 'since 가 시각이 아님 → 막힘');
});

test('⑧ kmGuardianRenewable — 어린이 · since 있음 · 옛 확인(since 앞)만 다시 받을 수 있다 · 확인 없음은 앱의 원래 보호자 확인부터', () => {
  const OLD = '2026-12-01T00:00:00Z', NEW = '2026-12-30T00:00:00Z';
  assert.equal(P.kmGuardianRenewable({ type: '교구', guardian_ok_at: OLD }, NG, SINCE), false, '어른');
  assert.equal(P.kmGuardianRenewable(null, NG, SINCE), false, '사람 없음');
  assert.equal(P.kmGuardianRenewable(kidAt(OLD), NG, ''), false, 'since 빈 값 → 다시 받을 수 없다(어린 부서 모두 막힘)');
  assert.equal(P.kmGuardianRenewable(kidAt(OLD), NG, 'soon'), false, 'since 가 시각이 아님 → 다시 받을 수 없다');
  assert.equal(P.kmGuardianRenewable(kidAt(null), NG, SINCE), false, '확인 없음 → 이 판은 앱 전체 보호자 확인을 대신하지 않는다');
  assert.equal(P.kmGuardianRenewable(kidAt(OLD), NG, SINCE), true, '옛 확인 → 다시 받는다');
  assert.equal(P.kmGuardianRenewable(kidAt('2026-12-28T04:59:59Z'), NG, SINCE), true, 'since 1초 앞도 옛 확인');
  assert.equal(P.kmGuardianRenewable(kidAt(NEW), NG, SINCE), false, '새 확인 → 막히지 않으니 다시 받을 것도 없다');
});

test('⑧ kmLatestIso — 셋 가운데 가장 늦은 시각(ISO) · 시각으로 못 읽는 값은 건너뜀 · 없으면 null(T20c 고친 판)', () => {
  assert.equal(P.kmLatestIso(null, undefined, ''), null, '하나도 없음');
  assert.equal(P.kmLatestIso(), null, '인자 없음');
  assert.equal(P.kmLatestIso('x', 'soon', null), null, '시각이 아닌 값뿐');
  assert.equal(P.kmLatestIso('2026-12-01T00:00:00Z'), '2026-12-01T00:00:00.000Z', '하나');
  assert.equal(P.kmLatestIso('2026-12-01T00:00:00Z', '2026-12-30T00:00:00Z', '2026-12-15T00:00:00Z'), '2026-12-30T00:00:00.000Z', '둘째가 가장 늦다');
  assert.equal(P.kmLatestIso('2026-12-30T00:00:00Z', null, '2026-12-01T00:00:00Z'), '2026-12-30T00:00:00.000Z', '첫째가 가장 늦다');
  assert.equal(P.kmLatestIso(null, 'x', '2027-01-10T20:00:00.000Z'), '2027-01-10T20:00:00.000Z', '셋째 · 엉뚱한 값은 건너뜀');
  assert.equal(P.kmLatestIso('2026-12-28 14:00:00.123456+09', '2026-12-28T05:00:00Z'), '2026-12-28T05:00:00.123Z', 'DB timestamptz 꼴(+09)도 시각으로 견준다');
  // 판정과 잇기 — 옛 앱 전체 확인이어도 since 뒤의 카톡 판 확인이 있으면 막히지 않는다
  assert.equal(P.kmGuardianBlocked(kidAt(P.kmLatestIso('2026-12-01T00:00:00Z', '2026-12-30T00:00:00Z', null)), NG, SINCE), false);
  assert.equal(P.kmGuardianBlocked(kidAt(P.kmLatestIso('2026-12-01T00:00:00Z', '2026-12-02T00:00:00Z', null)), NG, SINCE), true, '둘 다 since 앞');
  assert.equal(P.kmGuardianBlocked(kidAt(P.kmLatestIso(null, null, null)), NG, SINCE), true, '아무 확인도 없으면 막힘');
});

// ── (다음 Task 의 시험은 이 줄 위에 덧붙인다) ──
