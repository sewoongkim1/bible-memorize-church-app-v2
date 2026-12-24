// 💬 카톡으로 묵상 받기 — 서버 처리 함수(가짜 db · 가짜 카카오) · index.ts 이음(2026-12-24 · docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md)
//
//   node --test tests/kakao-memo-api.test.cjs
//
// ⚠️ 꾸러미를 쓰지 않는다(node:test·node:assert·node:fs·node:path·node:vm·node:crypto 뿐) — tools/preflight.py 가 배포 앞 그물에 건다.
//
// 무엇을 지키나
//   ⑩ 액션 열 · 앞단 — kmStatus · kmOff 는 문과 상관없이 · kmStart 는 문 · 보호자 확인 안 한 어린 부서(guardian_ok_at 이 없거나 since 앞) · 확인 번호 · 시크릿
//   ⑩b 보호자 확인 다시 받기 — since(KM_GUARDIAN_SINCE · 시험은 deps.guardianSince) 앞의 확인은 guardian-renew · guardian:true 면 확인 번호를 통과한 뒤 state 에 g · kmFinish 가 그 사람 줄에 적는다 · users 는 읽기만(T20c 고친 판)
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

const K = require('./kakao-memo-fakes.cjs')(F, J);   // 공용 가짜(api · daily 시험이 함께 쓴다)
const { UID, UID2, UID3, UUID_ANY, T0, ENV, KAKAO_ID, mkSt, envOf, setDoor, mkDb, mkFetch, mkDeps, mkLink, clean, noUnlink } = K;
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
  // 어린 부서 — 카카오 정보가 든 방침 뒤(since)에 보호자 확인(guardian_ok_at)을 마쳤으면 통과 · 안 했으면 막는다 · kmStatus · kmOff 는 막지 않는다(옛 확인 다시 받기는 ⑩b)
  const child = { id: UID, type: '교회학교', bu: '유년부', grade: '1', guardian_ok_at: '2026-12-30T00:00:00Z' };
  st = mkSt(); st.tables.users = [child];
  assert.equal(J(await act(st, 'kmStart', { user_id: UID, env: 'kakao' }, { guardianSince: '2026-12-28T05:00:00Z' })).ok, true, 'since 뒤에 보호자 확인을 마친 어린 부서는 통과');
  assert.deepEqual(J(await act(st, 'kmStart', { user_id: UID, env: 'kakao' }, { guardianSince: '' })), { ok: false, error: 'closed' }, 'since 가 비면(deps 에 빈 값을 직접 — 운영 상수와 상관없이) 확인을 마쳤어도 막힘 — 모름은 닫힘 · 「보호자 확인을 마친 뒤에」(guardian)는 거짓이라 closed(T23 고침 3 F1 · 자세히는 ⑩c)');
  const startP = (s) => act(s, 'kmStart', { user_id: UID, env: 'kakao' }, { guardianSince: '2026-12-28T05:00:00Z' });   // since 가 과거 — 보호자 판정이 도는 때
  const kid = { id: UID, type: '교회학교', bu: '유년부', grade: '1', guardian_ok_at: null };
  st = mkSt(); st.tables.users = [kid];
  assert.deepEqual(J(await startP(st)), { ok: false, error: 'guardian' }, '보호자 확인 안 한 어린 부서는 막는다');
  assert.equal(J(await act(st, 'kmStatus', { user_id: UID })).ok, true);
  assert.equal(J(await act(st, 'kmOff', { user_id: UID })).ok, true);
  st = mkSt({ pin: 'pin-needed' }); st.tables.users = [kid];
  assert.equal(J(await startP(st)).error, 'guardian', '어린 부서가 확인 번호보다 먼저');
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

test('⑩b 보호자 확인 다시 받기 — since 앞의 확인은 guardian-renew · 판에서 확인(guardian:true)하고 확인 번호를 통과하면 state 에 g(지금) · kmFinish 가 그 사람 줄에 적는다 · users 는 읽기만(친구 12-24 「한 번 더 받기」 · 12-24 고친 판)', async () => {
  const SINCE = '2026-12-28T05:00:00Z', OLD = '2026-12-01T00:00:00Z', NEW = '2026-12-30T00:00:00Z', NOW = new Date(T0).toISOString();
  const over = { guardianSince: SINCE };
  const kidAt = (at) => ({ id: UID, type: '교회학교', bu: '유년부', grade: '1', guardian_ok_at: at });
  // 다른 사람(UID2 · 옛 확인 어린이) 줄을 늘 함께 둔다 — 그 값이 그대로인지 본다(eq(id) 가 빠진 고치기를 잡는다)
  const withKid = (st, at) => { st.tables.users = [kidAt(at), { id: UID2, type: '교회학교', bu: '유년부', grade: '2', guardian_ok_at: OLD }]; return st; };
  const start = (st, more, o) => act(st, 'kmStart', Object.assign({ user_id: UID, env: 'kakao' }, more || {}), o === undefined ? over : o);
  const finish = (st, state, o) => act(st, 'kmFinish', { code: 'c1', state }, o === undefined ? over : o);
  const openOf = async (st, url) => { const conf = await F.kmConf(envOf(st)); return J(await F.kmOpenState(new URL(url).searchParams.get('state'), conf.ke, st.t)); };
  const usersKept = (st, at, what) => {
    assert.equal(st.tables.users[0].guardian_ok_at, at, what + ' — 그 사람 users.guardian_ok_at 그대로');
    assert.equal(st.tables.users[1].guardian_ok_at, OLD, what + ' — 다른 사람 users.guardian_ok_at 그대로');
    assert.ok(!st.updates.some((u) => u.table === 'users'), what + ' — users 고치기 0(users 는 읽기만)');
  };
  // 옛 확인 — 판을 띄우라고만 한다
  let st = withKid(mkSt(), OLD);
  let r = J(await start(st));
  assert.deepEqual(r, { ok: false, error: 'guardian-renew' });
  assert.equal(st.updates.length, 0);
  usersKept(st, OLD, '판 전');
  // 판에서 보호자가 확인 + 확인 번호 통과 → 주소 · state 에 g = 지금 · 아무것도 쓰지 않는다
  st = withKid(mkSt(), OLD);
  r = J(await start(st, { guardian: true }));
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.url.indexOf(KAUTH + '/oauth/authorize?'), 0);
  clean(Object.assign({}, r, { url: '' }), 'kmStart(guardian)');   // 주소의 state 는 무작위 글자라 뺀다(⑬ 과 같다)
  assert.ok(!r.url.includes(UID), '주소에 uid 가 안 보인다');
  assert.ok(!r.url.includes(NOW), '주소에 g 가 글자로 보이지 않는다(state 는 암호문)');
  assert.deepEqual(st.updates, [], 'kmStart 는 고치지 않는다');
  assert.deepEqual(st.dblog, [], 'kmStart 는 쓰지 않는다');
  usersKept(st, OLD, '다시 받기');
  let s = await openOf(st, r.url);
  assert.equal(s.uid, UID);
  assert.equal(s.g, NOW, 'state 를 풀면 g = 지금(deps.now)');
  assert.ok(Date.parse(s.g) >= Date.parse(SINCE), 'g 가 since 뒤');
  // 그 state 로 kmFinish → 끝까지 · kakao_memo_link 여섯째 인자 p_guardian = g · 카톡 판 확인은 그 사람 줄에만
  const renewed = new URL(r.url).searchParams.get('state');
  assert.deepEqual(J(await finish(st, renewed)), { ok: true, env: 'kakao', welcome: true });
  assert.equal(st.linkArgs.p_guardian, NOW, 'kakao_memo_link 의 p_guardian = state 의 g');
  assert.equal(st.tables.kakao_memo_links.find((x) => x.user_id === UID).guardian_ok_at, NOW, '그 사람 줄의 guardian_ok_at = g');
  usersKept(st, OLD, 'kmFinish');
  // 줄의 카톡 판 확인이 since 뒤 → 다음 kmStart 는 판 없이 바로 주소(끊김 줄에서 다시 연결할 때도 또 묻지 않는다) · state 에 g 없음
  st.tables.kakao_memo_links[0].broken_at = NOW; st.tables.kakao_memo_links[0].broken_reason = 'token';
  r = J(await start(st));
  assert.equal(r.ok, true, '줄의 확인이 since 뒤면 판 없이 통과 — ' + JSON.stringify(r));
  s = await openOf(st, r.url);
  assert.equal(s.g, undefined, '다시 받기가 아니면 state 에 g 가 없다');
  usersKept(st, OLD, '줄로 통과');
  // 그 사람 줄(mkLink)의 카톡 판 확인이 since 뒤 → kmStart 바로 주소 · 줄의 확인도 옛 것이면 다시 받기
  st = withKid(mkSt(), OLD); await mkLink(st, UID, 'rt_a', { guardian_ok_at: NEW });
  assert.equal(J(await start(st)).ok, true, '그 사람 줄의 guardian_ok_at 이 since 뒤 → 바로 주소');
  st = withKid(mkSt(), OLD); await mkLink(st, UID, 'rt_a', { guardian_ok_at: '2026-12-02T00:00:00Z' });
  assert.equal(J(await start(st)).error, 'guardian-renew', '줄의 확인도 since 앞이면 다시 받기');
  // g 없는 state + 옛 확인 → guardian(kmFinish 에는 다시 받기 갈래가 없다 · guardian 을 실어도)
  st = withKid(mkSt(), OLD);
  const plain = await stateOf(st, UID, 'kakao');
  assert.deepEqual(J(await act(st, 'kmFinish', { code: 'c1', state: plain, guardian: true }, over)), { ok: false, error: 'guardian', env: 'kakao' });
  assert.deepEqual(st.fetches, [], '옛 확인이면 카카오를 부르지 않는다');
  usersKept(st, OLD, 'g 없는 kmFinish');
  // since 가 미래 → closed(다시 받기 판 아님 — 다시 받아도 g = 지금이 since 앞이라 판이 되풀이된다 · 「보호자 확인을 마친 뒤에」도 거짓 · T23 고침 3 F1)
  const FUT = new Date(T0 + 86400000).toISOString();
  st = withKid(mkSt(), OLD);
  assert.deepEqual(J(await start(st, {}, { guardianSince: FUT })), { ok: false, error: 'closed' }, 'since 가 미래면 판을 띄우지 않는다');
  assert.deepEqual(J(await start(st, { guardian: true }, { guardianSince: FUT })), { ok: false, error: 'closed' }, 'since 가 미래면 guardian:true 여도');
  usersKept(st, OLD, 'since 미래');
  st = withKid(mkSt(), OLD);
  assert.equal(J(await start(st, {}, { guardianSince: NOW })).error, 'guardian-renew', 'since = 지금은 다시 받을 수 있다(<=)');
  // 줄 읽기 오류 → db(users 만으로 막힌 어린이만 줄을 읽는다 — 통과한 분은 읽지 않는다)
  const linkReadFail = { dbFail: (q) => q.table === 'kakao_memo_links' && q.op === 'select' };
  st = withKid(mkSt(linkReadFail), OLD);
  assert.deepEqual(J(await start(st, { guardian: true })), { ok: false, error: 'db' });
  st = withKid(mkSt(linkReadFail), NEW);
  assert.equal(J(await start(st)).ok, true, 'users 만으로 통과하면 줄을 읽지 않는다');
  // 확인한 적 없음 — 이 판은 앱 전체 보호자 확인을 대신하지 않는다
  st = withKid(mkSt(), null);
  assert.deepEqual(J(await start(st, { guardian: true })), { ok: false, error: 'guardian' });
  usersKept(st, null, '확인 없음');
  // since 빈 값(deps 에 빈 값을 직접 — 운영 상수 KM_GUARDIAN_SINCE 와 상관없이) — 어린 부서는 모두 막힘 · closed(T23 고침 3 F1)
  st = withKid(mkSt(), OLD);
  assert.deepEqual(J(await start(st, { guardian: true }, { guardianSince: '' })), { ok: false, error: 'closed' });
  st = withKid(mkSt(), NEW);
  assert.deepEqual(J(await start(st, { guardian: true }, { guardianSince: '' })), { ok: false, error: 'closed' }, 'since 가 비면 새 확인도 막힘');
  usersKept(st, NEW, 'since 빈 값');
  // 어른 — guardian:true 를 실어도 그냥 통과 · state 에 g 없음
  st = mkSt();
  r = J(await start(st, { guardian: true }));
  assert.equal(r.ok, true);
  assert.equal((await openOf(st, r.url)).g, undefined, '어른은 다시 받기가 아니다');
  assert.equal(st.updates.length, 0);
  // 새 확인(since 뒤) 어린이 — 판 없이 통과
  st = withKid(mkSt(), NEW);
  assert.equal(J(await start(st)).ok, true);
  usersKept(st, NEW, '새 확인');
  // 차례 — 문 → 판정 → 확인 번호(판정이 확인 번호보다 먼저 · 판에서 확인했어도 확인 번호를 통과해야 g 를 싣는다)
  st = withKid(mkSt(), OLD); setDoor(st, '');
  assert.equal(J(await start(st, { guardian: true })).error, 'closed', '문이 먼저');
  st = withKid(mkSt({ pin: 'pin-needed' }), OLD);
  assert.equal(J(await start(st)).error, 'guardian-renew', '판정이 확인 번호보다 먼저');
  for (const pin of ['pin-needed', 'pin-locked']) {
    st.pin = pin;
    assert.deepEqual(J(await start(st, { guardian: true })), { ok: false, error: pin }, '판에서 확인해도 확인 번호가 막히면 그 오류(주소 · g 없음)');
  }
  st.pin = null;
  r = J(await start(st, { guardian: true }));
  assert.equal(r.ok, true, '확인 번호를 통과하면 주소 — ' + JSON.stringify(r));
  assert.equal((await openOf(st, r.url)).g, NOW);
  usersKept(st, OLD, '차례');
  // kmStatus · kmOff 는 판정을 보지 않는다
  st = withKid(mkSt(), OLD);
  assert.equal(J(await act(st, 'kmStatus', { user_id: UID }, over)).ok, true);
  assert.equal(J(await act(st, 'kmOff', { user_id: UID, guardian: true }, over)).ok, true);
  usersKept(st, OLD, 'kmStatus · kmOff');
  // 파일 글자 — users 를 고치는 코드가 없다
  assert.ok(!CODE.includes('from("users").update'), 'kakao-memo.ts 가 users 를 고친다 — 읽기만');
});

test('⑩c 기준 시각(since)이 비었거나 · 시각으로 못 읽거나 · 지금보다 뒤면 어린 부서는 closed — 「보호자 확인을 마친 뒤에」(guardian)는 이미 확인을 마친 어린이에게 거짓(T23 고침 3 F1) · 어른은 그대로 · since 가 과거면 지금 판정', async () => {
  const PAST = '2026-12-28T05:00:00Z', OLD = '2026-12-01T00:00:00Z', NEW = '2026-12-30T00:00:00Z';
  const NOW = new Date(T0).toISOString(), FUT = new Date(T0 + 86400000).toISOString(), SOON = new Date(T0 + 1000).toISOString();
  const kidAt = (at) => ({ id: UID, type: '교회학교', bu: '유년부', grade: '1', guardian_ok_at: at });
  const over = (since) => (since === undefined ? {} : { guardianSince: since });
  const start = (st, more, since) => act(st, 'kmStart', Object.assign({ user_id: UID, env: 'kakao' }, more || {}), over(since));
  const finish = async (st, since) => act(st, 'kmFinish', { code: 'c1', state: await stateOf(st, UID, 'kakao'), guardian: true }, over(since));
  // 못 쓰는 since — 빈 글 · 시각 아님(NaN) · 미래(하루 뒤 · 1초 뒤) — deps 에 직접 준다(운영 상수 KM_GUARDIAN_SINCE 는 T24 Step 10b 뒤 채워져 있다)
  const BAD_SINCE = [['', '빈 글'], ['엉뚱한 글', 'NaN'], [FUT, '미래'], [SOON, '1초 뒤']];
  for (const [since, why] of BAD_SINCE) {
    for (const at of [NEW, OLD, null]) {   // users.guardian_ok_at — since 뒤의 확인 · 옛 확인 · 확인 없음 모두 closed
      let st = mkSt(); st.tables.users = [kidAt(at)];
      assert.deepEqual(J(await start(st, {}, since)), { ok: false, error: 'closed' }, why + ' · 확인 ' + at + ' → kmStart closed');
      assert.deepEqual(J(await start(st, { guardian: true }, since)), { ok: false, error: 'closed' }, why + ' · 확인 ' + at + ' → 판에서 확인(guardian:true)해도 closed');
      st = mkSt(); st.tables.users = [kidAt(at)];
      assert.deepEqual(J(await finish(st, since)), { ok: false, error: 'closed', env: 'kakao' }, why + ' · 확인 ' + at + ' → kmFinish closed');
      assert.deepEqual(st.fetches, [], why + ' — closed 면 카카오를 부르지 않는다');
      assert.deepEqual(st.updates, [], why + ' — closed 면 고치지 않는다');
      assert.ok(!st.dblog.length, why + ' — closed 면 쓰지 않는다');
    }
    // 그 사람 줄(카톡 판 확인)이 새것이어도 closed — since 를 못 쓰면 어떤 확인도 견줄 수 없다
    let st = mkSt(); st.tables.users = [kidAt(OLD)]; await mkLink(st, UID, 'rt_a', { guardian_ok_at: NEW });
    assert.deepEqual(J(await start(st, {}, since)), { ok: false, error: 'closed' }, why + ' · 줄의 확인이 새것이어도 closed');
    // 확인 번호보다 먼저(문 · 사람 다음 자리 — 지금의 보호자 판정 자리)
    st = mkSt({ pin: 'pin-needed' }); st.tables.users = [kidAt(NEW)];
    assert.equal(J(await start(st, {}, since)).error, 'closed', why + ' · closed 가 확인 번호보다 먼저');
    // 어른은 영향 없음 — 통과 · 끝까지
    st = mkSt();
    assert.equal(J(await start(st, {}, since)).ok, true, why + ' · 어른 kmStart 통과');
    st = mkSt();
    assert.deepEqual(J(await finish(st, since)), { ok: true, env: 'kakao', welcome: true }, why + ' · 어른 kmFinish 끝까지');
    // kmStatus · kmOff 는 판정을 보지 않는다
    st = mkSt(); st.tables.users = [kidAt(NEW)];
    assert.equal(J(await act(st, 'kmStatus', { user_id: UID }, over(since))).ok, true, why + ' · kmStatus 그대로');
    assert.equal(J(await act(st, 'kmOff', { user_id: UID }, over(since))).ok, true, why + ' · kmOff 그대로');
  }
  // since 가 과거(또는 지금) — 지금 판정 그대로: 새 확인 통과 · 옛 확인 guardian-renew(kmStart) · guardian(kmFinish) · 확인 없음 guardian
  for (const since of [PAST, NOW]) {
    let st = mkSt(); st.tables.users = [kidAt(since === NOW ? NOW : NEW)];
    assert.equal(J(await start(st, {}, since)).ok, true, since + ' · since 뒤(같음 포함)의 확인은 통과');
    st = mkSt(); st.tables.users = [kidAt(OLD)];
    assert.equal(J(await start(st, {}, since)).error, 'guardian-renew', since + ' · 옛 확인은 guardian-renew');
    st = mkSt(); st.tables.users = [kidAt(OLD)];
    assert.deepEqual(J(await finish(st, since)), { ok: false, error: 'guardian', env: 'kakao' }, since + ' · kmFinish 의 옛 확인은 guardian');
    st = mkSt(); st.tables.users = [kidAt(null)];
    assert.equal(J(await start(st, { guardian: true }, since)).error, 'guardian', since + ' · 확인 없음은 guardian');
  }
  // 화면 — closed 는 「지금은 연결할 수 없어요」(어느 경우에도 참 · js/kakao-memo.js KM_ERR 그대로)
  const KMJS = fs.readFileSync(path.resolve(__dirname, '..', 'js', 'kakao-memo.js'), 'utf8');
  assert.ok(KMJS.includes("closed: '지금은 연결할 수 없어요',"), 'js/kakao-memo.js KM_ERR.closed 글이 「지금은 연결할 수 없어요」가 아니다');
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
// ── kmFinish(Task 11) — state 는 모듈의 kmSealState 로 만든다(kmStart 가 주는 것과 같은 꼴) ──
async function stateOf(st, uid, env, iat) {
  const conf = await F.kmConf(envOf(st));
  return await F.kmSealState({ uid, env, iat: iat == null ? st.t : iat }, conf.ke);
}
const fin = (st, body, over) => act(st, 'kmFinish', body, over);

test('⑭ kmFinish 차례 — no-key · denied(env) · bad-state · expired(15분 · 되쓰기) · 문 · 사람 · 어린 부서 · 확인 번호는 안 본다', async () => {
  let st = mkSt();
  const good = await stateOf(st, UID, 'kakao');
  // 시크릿이 없으면 state 를 풀 수 없다
  st = mkSt(); delete st.env.KAKAO_MEMO_ENC_KEY;
  assert.deepEqual(J(await fin(st, { code: 'c1', state: good })), { ok: false, error: 'no-key' });
  // 동의 화면에서 취소 — state 를 풀 수 있으면 env 와 함께
  st = mkSt();
  assert.deepEqual(J(await fin(st, { error: 'access_denied', state: good })), { ok: false, error: 'denied', env: 'kakao' });
  assert.deepEqual(J(await fin(st, { error: 'access_denied', state: 'junk' })), { ok: false, error: 'denied' });
  assert.deepEqual(J(await fin(st, { error: 'access_denied' })), { ok: false, error: 'denied' });
  // state 깨짐 · 15분 지남
  for (const bad of ['', 'junk', '1.AAAA.BBBB', good.slice(0, -2) + 'xx']) assert.deepEqual(J(await fin(st, { code: 'c1', state: bad })), { ok: false, error: 'bad-state' }, JSON.stringify(bad));
  assert.deepEqual(J(await fin(st, { code: 'c1' })), { ok: false, error: 'bad-state' }, 'state 없음');
  const old = await stateOf(st, UID, 'kakao', T0 - 900001);
  assert.deepEqual(J(await fin(st, { code: 'c1', state: old })), { ok: false, error: 'expired', env: 'kakao' }, '15분 지남 — 풀린 state 라 env 와 함께(T5 kmOpenState 가 expired 에도 env)');
  assert.deepEqual(J(await fin(st, { error: 'access_denied', state: old })), { ok: false, error: 'denied', env: 'kakao' }, '15분 뒤 취소도 env');
  // state 안의 uid 가 꼴이 틀림 — env 는 실어 준다
  assert.equal(J(await fin(st, { code: 'c1', state: await stateOf(st, 'not-a-uuid', 'ios-app') })).error, 'bad-state');
  // 되쓰기 — 이 state 를 만든 뒤에 이미 연결했다(iat < connected_at)
  st = mkSt();
  const early = await stateOf(st, UID, 'kakao', T0 - 5000);
  await mkLink(st, UID, 'rt_a', { connected_at: new Date(T0 - 1000).toISOString() });
  assert.deepEqual(J(await fin(st, { code: 'c1', state: early })), { ok: false, error: 'expired', env: 'kakao' }, '되쓰기는 expired');
  // 문 · 사람 · 어린 부서 — 모두 env 와 함께
  st = mkSt(); setDoor(st, '');
  assert.deepEqual(J(await fin(st, { code: 'c1', state: good })), { ok: false, error: 'closed', env: 'kakao' });
  st = mkSt({ dbFail: (q) => q.table === 'kakao_memo_links' && q.op === 'select' }); setDoor(st, '');
  assert.deepEqual(J(await fin(st, { code: 'c1', state: good })), { ok: false, error: 'closed', env: 'kakao' }, '문 닫힘 + 표 읽기 오류 → closed(표를 읽지 않는다)');
  st = mkSt(); setDoor(st, 'test');
  assert.deepEqual(J(await fin(st, { code: 'c1', state: good })), { ok: false, error: 'closed', env: 'kakao' }, '시험 참여자 아님');
  st = mkSt(); st.tables.users = [];
  assert.deepEqual(J(await fin(st, { code: 'c1', state: good })), { ok: false, error: 'no-user', env: 'kakao' });
  const since = { guardianSince: '2026-12-28T05:00:00Z' };
  st = mkSt(); st.tables.users = [{ id: UID, type: '교회학교', bu: '중등부', grade: '1', guardian_ok_at: '2026-12-30T00:00:00Z' }];
  assert.deepEqual(J(await fin(st, { code: 'c1', state: good }, since)), { ok: true, env: 'kakao', welcome: true }, 'since 뒤에 보호자 확인을 마친 어린 부서는 끝까지 간다');
  st = mkSt(); st.tables.users = [{ id: UID, type: '교회학교', bu: '중등부', grade: '1', guardian_ok_at: '2026-12-01T00:00:00Z' }];
  assert.deepEqual(J(await fin(st, { code: 'c1', state: good, guardian: true }, since)), { ok: false, error: 'guardian', env: 'kakao' },
    '옛 확인(since 앞) — kmFinish 에는 다시 받기 갈래가 없다(guardian 을 실어도 · 다시 받기는 kmStart 에서)');
  assert.equal(st.updates.length, 0, 'kmFinish 는 보호자 확인 날짜를 고치지 않는다');
  assert.deepEqual(st.fetches, [], '옛 확인이면 카카오를 부르지 않는다');
  st = mkSt(); st.tables.users = [{ id: UID, type: '교회학교', bu: '중등부', grade: '1', guardian_ok_at: null }];
  assert.deepEqual(J(await fin(st, { code: 'c1', state: good }, since)), { ok: false, error: 'guardian', env: 'kakao' }, '보호자 확인 안 한 어린 부서는 막는다');
  assert.deepEqual(J(await fin(st, { code: 'c1', state: good }, { guardianSince: '' })), { ok: false, error: 'closed', env: 'kakao' }, 'since 가 비면 closed(T23 고침 3 F1)');
  // 여기까지는 카카오를 부르지 않는다
  assert.deepEqual(st.fetches, []);
  // 확인 번호는 보지 않는다(사파리에는 기기 표식이 없다)
  st = mkSt({ pin: 'pin-needed' });
  assert.deepEqual(J(await fin(st, { code: 'c1', state: good })), { ok: true, env: 'kakao', welcome: true });
  // code 없음 → exchange
  st = mkSt();
  assert.deepEqual(J(await fin(st, { state: good })), { ok: false, error: 'exchange', env: 'kakao' });
});

test('⑮ kmFinish 교환 · 동의 · 회원번호 — redirect_uri 글자 그대로 · no-consent 는 아무것도 안 함 · me 는 id 만 · linked-elsewhere 는 철회하지 않음', async () => {
  let st = mkSt();
  const good = await stateOf(st, UID, 'android-app');
  // 성공 — 부른 차례 · 보낸 글자
  let r = J(await fin(st, { code: 'code-1', state: good }));
  assert.deepEqual(r, { ok: true, env: 'android-app', welcome: true });
  assert.deepEqual(st.fetches.map((f) => f.url.split('?')[0]), [KAUTH + '/oauth/token', KAPI + '/v2/user/me', KAPI + '/v2/api/talk/memo/default/send']);
  const tp = new URLSearchParams(st.fetches[0].body);
  assert.equal(tp.get('grant_type'), 'authorization_code');
  assert.equal(tp.get('code'), 'code-1');
  assert.equal(tp.get('redirect_uri'), ENV.KAKAO_MEMO_REDIRECT, 'redirect_uri 는 인가 때와 같은 글자');
  assert.equal(tp.get('client_id'), ENV.KAKAO_MEMO_REST_KEY);
  assert.equal(tp.get('client_secret'), ENV.KAKAO_MEMO_CLIENT_SECRET);
  assert.equal(new URL(st.fetches[1].url).searchParams.get('property_keys'), '["has_signed_up"]');
  assert.equal(st.fetches[1].auth, 'Bearer at_new');
  const tpl = JSON.parse(new URLSearchParams(st.fetches[2].body).get('template_object'));
  assert.equal(tpl.object_type, 'text', '확인 메시지는 텍스트 템플릿');
  // 줄 — 토큰은 암호문으로 · 풀면 받은 refresh token · 회원번호는 id 만
  const row = st.tables.kakao_memo_links.find((x) => x.user_id === UID);
  assert.ok(row, '줄이 생겼다');
  assert.equal(row.kakao_id, KAKAO_ID);
  assert.notEqual(row.token_enc, 'rt_new', '토큰을 날로 두지 않는다');
  const conf = await F.kmConf(envOf(st));
  assert.equal(await F.kmOpenToken(row, UID, conf.ke), 'rt_new');
  assert.deepEqual(Object.keys(st.linkArgs).sort(), ['p_enc', 'p_guardian', 'p_iv', 'p_kakao_id', 'p_ver', 'p_user'].sort());
  assert.equal(st.linkArgs.p_guardian, null, '다시 받기가 아니면 p_guardian 은 null(줄의 카톡 판 확인은 greatest 로 그대로)');
  assert.equal(row.guardian_ok_at, null);
  // me 응답에 닉네임 · 이메일이 섞여도 응답 · DB 어디에도 남지 않는다
  st = mkSt({ kakao: { me: () => ({ status: 200, body: { id: KAKAO_ID, has_signed_up: true, properties: { nickname: 'NICK-X' }, kakao_account: { email: 'mail-x@example.com' } } }) } });
  r = J(await fin(st, { code: 'c', state: await stateOf(st, UID, 'kakao') }));
  assert.equal(r.ok, true);
  const dump = JSON.stringify([r, st.tables, st.linkArgs]);
  assert.ok(!dump.includes('NICK-X') && !dump.includes('mail-x'), '회원번호 말고는 저장하지 않는다');
  // 교환 실패 · 시간 초과 · 토큰 빠짐 → exchange(줄 없음)
  for (const bad of [{ status: 400, body: { error: 'invalid_grant', error_code: 'KOE320' } }, { throw: 'timeout' }, { throw: 'network' }, { status: 200, body: { access_token: 'at_x', scope: 'talk_message' } }]) {
    st = mkSt({ kakao: { exchange: () => bad } });
    assert.deepEqual(J(await fin(st, { code: 'c', state: await stateOf(st, UID, 'kakao') })), { ok: false, error: 'exchange', env: 'kakao' }, JSON.stringify(bad));
    assert.equal(st.tables.kakao_memo_links.length, 0);
  }
  // talk_message 에 동의하지 않음 → no-consent · 받은 토큰은 버린다 — me · 철회 · 쓰기 모두 없음
  st = mkSt({ kakao: { exchange: () => ({ status: 200, body: { access_token: 'at_new', refresh_token: 'rt_new', scope: 'profile_nickname account_email' } }) } });
  assert.deepEqual(J(await fin(st, { code: 'c', state: await stateOf(st, UID, 'kakao') })), { ok: false, error: 'no-consent', env: 'kakao' });
  assert.deepEqual(st.fetches.map((f) => f.url), [KAUTH + '/oauth/token'], 'no-consent 는 아무것도 철회 · 끊지 않는다');
  assert.equal(st.tables.kakao_memo_links.length, 0);
  assert.ok(!st.dblog.includes('rpc.kakao_memo_link'));
  // me 실패 · id 없음 → exchange
  for (const bad of [{ status: 401, body: { code: -401 } }, { status: 200, body: {} }, { status: 200, body: { id: 'abc' } }, { throw: 'timeout' }]) {
    st = mkSt({ kakao: { me: () => bad } });
    assert.deepEqual(J(await fin(st, { code: 'c', state: await stateOf(st, UID, 'kakao') })), { ok: false, error: 'exchange', env: 'kakao' }, JSON.stringify(bad));
    assert.equal(st.tables.kakao_memo_links.length, 0);
  }
  // 그 카카오가 다른 계정 줄에 있다 → linked-elsewhere · 철회하지 않는다 · 남의 줄은 그대로
  st = mkSt();
  const other = await mkLink(st, UID2, 'rt_b', { kakao_id: KAKAO_ID });
  const before = JSON.stringify(other);
  assert.deepEqual(J(await fin(st, { code: 'c', state: await stateOf(st, UID, 'kakao') })), { ok: false, error: 'linked-elsewhere', env: 'kakao' });
  assert.ok(st.fetches.every((f) => !f.url.includes('/revoke/')), 'linked-elsewhere 에서 철회를 부르지 않는다');
  assert.equal(JSON.stringify(st.tables.kakao_memo_links.find((x) => x.user_id === UID2)), before);
  assert.ok(!st.tables.kakao_memo_links.some((x) => x.user_id === UID));
  // 줄 쓰기 실패 → db(env)
  st = mkSt({ rpcFail: { kakao_memo_link: true } });
  assert.deepEqual(J(await fin(st, { code: 'c', state: await stateOf(st, UID, 'kakao') })), { ok: false, error: 'db', env: 'kakao' });
  noUnlink(st);
});

test('⑯ kmFinish 확인 메시지 — 성공 welcome · -401/-402/-5 send-denied · -501 not-talk-user(줄 지우고 철회) · 일시 · 모름 · 그 밖은 welcome:false(줄 둠)', async () => {
  const denied = [[-401, 'send-denied'], [-402, 'send-denied'], [-5, 'send-denied'], [-501, 'not-talk-user']];
  for (const [code, want] of denied) {
    const st = mkSt({ kakao: { send: () => ({ status: 403, body: { msg: 'x', code } }) } });
    const r = J(await fin(st, { code: 'c', state: await stateOf(st, UID, 'ios-app') }));
    assert.deepEqual(r, { ok: false, error: want, env: 'ios-app' }, String(code));
    assert.equal(st.tables.kakao_memo_links.length, 0, code + ' — 줄을 남기지 않는다');
    const rv = st.fetches.find((f) => f.url === KAPI + '/v2/user/revoke/scopes');
    assert.ok(rv, code + ' — talk_message 동의를 철회한다');
    assert.equal(rv.auth, 'Bearer at_new', '받은 access token 으로');
    assert.equal(rv.body, 'scopes=' + encodeURIComponent('["talk_message"]'));
    noUnlink(st);
  }
  // 철회가 실패해도 줄은 지우고 같은 답
  let st = mkSt({ kakao: { send: () => ({ status: 403, body: { code: -402 } }), revoke: () => ({ throw: 'network' }) } });
  assert.equal(J(await fin(st, { code: 'c', state: await stateOf(st, UID, 'kakao') })).error, 'send-denied');
  assert.equal(st.tables.kakao_memo_links.length, 0);
  // 줄 지우기가 실패하면 db — 그래도 철회는 불렸다
  st = mkSt({ kakao: { send: () => ({ status: 403, body: { code: -402 } }) }, dbFail: (q) => q.table === 'kakao_memo_links' && q.op === 'delete' });
  assert.deepEqual(J(await fin(st, { code: 'c', state: await stateOf(st, UID, 'kakao') })), { ok: false, error: 'db', env: 'kakao' });
  assert.ok(st.fetches.find((f) => f.url === KAPI + '/v2/user/revoke/scopes'), '지우기 실패여도 철회는 불렸다');
  // 일시(-10 · 5xx · 보내기 전 망 오류) · 모름(요청 뒤 시간 초과) · 그 밖(-2) → 줄은 두고 welcome:false · 철회 없음
  for (const bad of [{ status: 400, body: { code: -10 } }, { status: 503, body: {} }, { throw: 'network' }, { throw: 'timeout' }, { status: 400, body: { code: -2 } }]) {
    st = mkSt({ kakao: { send: () => bad } });
    assert.deepEqual(J(await fin(st, { code: 'c', state: await stateOf(st, UID, 'kakao') })), { ok: true, env: 'kakao', welcome: false }, JSON.stringify(bad));
    assert.equal(st.tables.kakao_memo_links.length, 1, '연결은 됐다 — 줄은 그대로');
    assert.ok(st.fetches.every((f) => !f.url.includes('/revoke/')));
  }
  // 모든 응답에 uuid · 토큰 · 회원번호 없음
  st = mkSt();
  const outs = [J(await fin(st, { code: 'c', state: await stateOf(st, UID, 'kakao') })), J(await fin(st, { error: 'access_denied', state: await stateOf(st, UID, 'kakao') })), J(await fin(st, { code: 'c', state: 'junk' }))];
  for (const o of outs) clean(o, 'kmFinish ' + JSON.stringify(o));
});

// ── index.ts 이음(Task 13) — 글자로 본다(preflight 는 꾸러미 없이 돈다 — deno check 를 걸 수 없다 · import 이름 한 글자가 틀리면 함수가 통째로 뜨지 않아 모든 액션이 멈춘다) ──
const between = (src, a, b) => { const i = src.indexOf(a); assert.ok(i >= 0, a + ' 를 못 찾았다'); const j = src.indexOf(b, i + a.length); assert.ok(j > i, b + ' 를 못 찾았다'); return src.slice(i + a.length, j); };
const fnOf = (name) => { const a = INDEX.indexOf('async function ' + name + '('); assert.ok(a >= 0, name + ' 함수가 없다'); return INDEX.slice(a, INDEX.indexOf('\n}\n', a)); };

test('⑰ index.ts 이음 — import · case 넷(한 줄에 하나) · 내부 둘 감싸개(첫 줄 sameSecret) · KM_DEPS · 공개 설정 키 · 열람 기록 값', () => {
  assert.ok(INDEX.includes('import { kmAction, kmDaily, kmPurge, kmMonitorProblems, KM_CONFIG_KEY } from "./kakao-memo.ts";'), 'import 줄');
  const lines = INDEX.split('\n').map((l) => l.trim());
  for (const n of J(F.KM_ACTION_NAMES)) assert.equal(lines.filter((l) => l === 'case "' + n + '":').length, 1, n + ' 는 한 줄에 case 하나(deploy-fn 가드가 줄 머리의 case 만 센다)');
  const i0 = INDEX.indexOf('case "kmOff":');
  assert.ok(INDEX.slice(i0, i0 + 120).includes('return json(await kmAction(body.action, body, KM_DEPS));'), 'case 넷 바로 아래 한 줄');
  assert.ok(INDEX.includes('      case "internalKakaoMemoDaily": return json(await internalKakaoMemoDaily(req, body));'));
  assert.ok(INDEX.includes('      case "internalKakaoMemoPurge": return json(await internalKakaoMemoPurge(req, body));'));
  assert.ok(INDEX.includes('const KM_DEPS = { db, storeUid, needsGuardian, lifeError, ministryTesterIds, getTodayMeditation, fetch: (u, o) => fetch(u, o), env: (k) => Deno.env.get(k) ?? "", now: () => Date.now(), kstDay };'), 'KM_DEPS 글자 그대로');
  for (const [w, call] of [['internalKakaoMemoDaily', 'return await kmDaily(body, KM_DEPS);'], ['internalKakaoMemoPurge', 'return await kmPurge(body, KM_DEPS);']]) {
    const f = fnOf(w);
    assert.equal(f.split('\n')[1].trim(), 'if (!sameSecret(req.headers.get("x-internal-key") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "")) {', w + ' — 첫 줄이 키 확인');
    assert.equal(f.split('\n')[2].trim(), 'return { ok: false, error: "unauthorized" };');
    assert.ok(f.indexOf('sameSecret(') < f.indexOf(call), w + ' — 키 확인이 처리보다 먼저');
  }
  for (const set of ['INTERNAL_CRON_OK', 'INTERNAL_ADMIN_OK', 'INTERNAL_FN_OK']) assert.ok(!between(INDEX, 'const ' + set + ' = new Set([', ']);').includes('KakaoMemo'), set + ' 에 카톡 묵상이 있다 — 감싸개 첫 줄에서만 본다');
  assert.ok(!between(INDEX, 'function cronOnly(b) {', '\n}\n').includes('KakaoMemo'), 'cronOnly 에 카톡 묵상이 있다');
  const pub = lines.find((l) => l.startsWith('const PUBLIC_CONFIG_KEYS = new Set(['));
  assert.ok(pub && pub.endsWith(']);') && pub.includes('"kakaoMemoOpen"'), 'PUBLIC_CONFIG_KEYS(한 줄)에 kakaoMemoOpen 이 없다 — 앱이 문을 못 읽는다');
  const feats = between(INDEX, 'const FEATURES = new Set([', ']);').split('\n').map((l) => l.trim());
  const w = feats.findIndex((l) => l.startsWith('"meditation-widget",'));
  assert.ok(w >= 0 && feats[w + 1].startsWith('"meditation-kakao",'), 'FEATURES — meditation-widget 다음 줄에 meditation-kakao(앱 logFeature 가 조용히 버려지지 않게)');
  const usage = lines.find((l) => l.startsWith('const USAGE_FEATURES = new Set(['));
  assert.ok(usage && !usage.includes('meditation-kakao'), '「누가」(USAGE_FEATURES)에는 넣지 않는다');
  const smoke = fs.readFileSync(path.join(__dirname, 'feature-log-smoke.sh'), 'utf8').replace(/\r\n/g, '\n');
  assert.ok(smoke.split('\n').some((l) => l.startsWith('for F in ') && l.includes(' meditation-kakao ')), 'feature-log-smoke.sh 목록에 meditation-kakao');
  assert.ok(fs.readFileSync(path.join(__dirname, '..', 'supabase', 'feature_log.sql'), 'utf8').includes('--     meditation-kakao'), 'feature_log.sql 머리 표에 meditation-kakao');
});

// ── 최종 검토 고침 A(서버) ──
test('⑱ kmFinish 교환 실패 — 서버 로그 한 줄에 카카오 error · error_code · HTTP 상태만(code · state · 토큰 · user_id · 회원번호 · 카카오 설명 글 없음) · 성도님께는 그대로 exchange(최종 검토 server-3)', async () => {
  const cases = [
    [{ status: 401, body: { error: 'invalid_client', error_code: 'KOE010', error_description: 'Bad client credentials' } }, ['status=401', 'error=invalid_client', 'error_code=KOE010']],
    [{ status: 400, body: { error: 'invalid_grant', error_code: 'KOE303', error_description: 'Redirect URI mismatch.' } }, ['status=400', 'error_code=KOE303']],
    [{ throw: 'timeout' }, ['status=0', 'err=timeout']],
    [{ status: 200, body: { access_token: 'at_x', scope: 'talk_message' } }, ['status=200']],
  ];
  for (const [bad, want] of cases) {
    const st = mkSt({ kakao: { exchange: () => bad } });
    const state = await stateOf(st, UID, 'kakao');
    const r = J(await fin(st, { code: 'code-SECRET-1', state }));
    assert.deepEqual(r, { ok: false, error: 'exchange', env: 'kakao' }, '성도님께 돌려주는 오류 이름은 그대로');
    assert.equal(st.warns.length, 1, JSON.stringify(st.warns));
    const line = st.warns[0];
    assert.ok(line.startsWith('kmFinish exchange'), line);
    for (const w of want) assert.ok(line.includes(w), w + ' — ' + line);
    for (const w of ['code-SECRET-1', state, 'at_x', 'rt_', UID, String(KAKAO_ID), ENV.KAKAO_MEMO_CLIENT_SECRET, ENV.KAKAO_MEMO_REST_KEY, 'Bad client', 'Redirect URI'])
      assert.ok(!line.includes(w), '로그에 ' + w + ' — ' + line);
    assert.ok(!UUID_ANY.test(line), '로그에 uuid 꼴 — ' + line);
  }
  // 성공은 로그를 남기지 않는다
  const st = mkSt();
  assert.equal(J(await fin(st, { code: 'c', state: await stateOf(st, UID, 'kakao') })).ok, true);
  assert.deepEqual(st.warns, []);
});

test('⑲ kmFinish — 같은 카카오가 다른 계정의 끊긴 줄에 있으면 그 줄을 지우고 새 연결(SQL kakao_memo_link · 가짜도 같은 말) · 끊기지 않았으면 linked-elsewhere(최종 검토 server-4)', async () => {
  let st = mkSt();
  await mkLink(st, UID2, 'rt_b', { kakao_id: KAKAO_ID, broken_at: new Date(st.t - 86400000).toISOString(), broken_reason: 'scope' });
  let r = J(await fin(st, { code: 'c', state: await stateOf(st, UID, 'kakao') }));
  assert.deepEqual(r, { ok: true, env: 'kakao', welcome: true });
  assert.ok(!st.tables.kakao_memo_links.some((x) => x.user_id === UID2), '끊긴 남의 줄은 지웠다');
  assert.equal(st.tables.kakao_memo_links.find((x) => x.user_id === UID).kakao_id, KAKAO_ID);
  assert.ok(st.fetches.every((f) => !f.url.includes('/revoke/')), '남의 줄을 지우며 철회를 부르지 않는다(그 토큰은 이미 끊겼다)');
  st = mkSt();
  await mkLink(st, UID2, 'rt_b', { kakao_id: KAKAO_ID });
  r = J(await fin(st, { code: 'c', state: await stateOf(st, UID, 'kakao') }));
  assert.deepEqual(r, { ok: false, error: 'linked-elsewhere', env: 'kakao' });
  assert.ok(st.tables.kakao_memo_links.some((x) => x.user_id === UID2));
  noUnlink(st);
});

test('⑳ pushHistory — 카톡 묵상 회차 줄(mode kakao-daily)은 빼고 · mode 가 빈 옛 줄은 그대로 · 두 질의(body 칸 있음 · 없음) 모두 · 감시는 push_log 를 직접(최종 검토 server-8)', () => {
  const f = fnOf('pushHistory');
  const qs = f.split('db.from("push_log")').slice(1);
  assert.equal(qs.length, 2, 'pushHistory 의 push_log 질의는 둘');
  for (const q of qs) assert.ok(q.includes('.or("mode.is.null,mode.neq.kakao-daily")'), q);
  assert.ok(INDEX.includes('.eq("mode", "kakao-daily")'), '감시는 kakao-daily 줄을 그대로 읽는다');
});

// ── (다음 Task 의 시험은 이 줄 위에 덧붙인다) ──
