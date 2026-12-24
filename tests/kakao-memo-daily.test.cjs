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
//   ⑩ 보호자 확인 안 한 어린 부서가 됐으면 철회 + 줄 삭제 · ⑩c since(KM_GUARDIAN_SINCE · 시험은 deps.guardianSince) 앞의 옛 확인도 같다(T20c) ·
//      ⑩d 판정은 users.guardian_ok_at 과 줄의 guardian_ok_at(카톡 판 확인) 가운데 늦은 것 · users 는 읽기만(T20c 고친 판)
//   ⑪ 기록 · 파일 꼴 — push_log 에 uuid · 토큰 없음 · mode kakao-daily · dailyPushContent · latestVerse 를 부르지 않는다
//   ⑫~⑯ 최종 검토 고침 A — 보호자 줄 지우기 실패 guardian-del · 끊김 표시 실패 broken-write · 0줄은 changed 로만 / 잡기 고리 시간 한도 budget:1 /
//      보내기 던짐(연결 전만 일시 · 그 밖은 모름) / 보낸 뒤 iv 가 바뀌면 user_id 로 sent_on / 풀 수 없는 줄은 그 줄만 끊김(decrypt) · 하나도 못 풀면 system:decrypt
//      ⑯b 끊김(decrypt)의 차단기 — 같은 판에서 푼 줄이 있고 못 푼 수가 더 적을 때만 · 아니면 건너뛰기만(system:decrypt · undec:N · 토큰 그대로)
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

const K = require('./kakao-memo-fakes.cjs')(F, J);   // 공용 가짜(api · daily 시험이 함께 쓴다)
const { UUID_ANY, T0, mkSt, envOf, setDoor, mkDeps, mkLink, noUnlink } = K;


// ── 매일 회차 도우미 ──
const TODAY = '2027-01-11';   // T0 = 2027-01-11 05:00 KST
const pid = (i) => 'bbbbbbbb-0000-4000-8000-' + String(i).padStart(12, '0');
async function people(st, n, more) {   // 성도님 n 분 — users 줄 + 연결 줄(refresh token 'rt_{i}')
  for (let i = 1; i <= n; i++) {
    st.tables.users.push({ id: pid(i), type: '교구', bu: '', grade: '', guardian_ok_at: null });
    await mkLink(st, pid(i), 'rt_' + i, more);
  }
}
const daily = (st, body, over) => F.kmDaily(body === undefined ? { run: 'a' } : body, mkDeps(st, over));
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
  assert.equal(note(r, 'cleanfail'), '1', '정리 실패는 note 에 남긴다(감시가 본다)');
  assert.equal(note(r, 'state'), 'closed');
  st = mkSt({ rpcFail: { kakao_memo_cleanup: true } }); await people(st, 2);
  r = J(await daily(st));
  assert.equal(r.state, 'ran', '정리가 실패해도 보내기는 계속');
  assert.equal(r.sent, 2);
  assert.equal(note(r, 'cleanfail'), '1');
  st = mkSt(); setDoor(st, '');
  assert.equal(note(J(await daily(st)), 'cleanfail'), '', '정리가 되면 cleanfail 없음');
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
  for (const x of st.tables.kakao_memo_links) x.token_enc = 'AAAA';   // 한 줄도 풀 수 없음(키가 바뀜) — 한 줄만 못 풀면 ⑯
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

test('⑧ 차단기 — 처리한 분이 10명 이상이고 처음 10명 가운데 5명 이상 끊김이면 끊김 표시를 하지 않고 멈춘다 · 그보다 적거나 10명이 안 되면 표시한다', async () => {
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
  st = mkSt({ kakao: dead(5) }); await people(st, 6);   // 처리한 분이 10명보다 적으면 차단기 없이 끊김 표시
  r = J(await daily(st));
  assert.equal(r.state, 'ran');
  assert.equal(note(r, 'breaker'), '');
  assert.equal(st.tables.kakao_memo_links.filter((x) => x.broken_at).length, 5, '10명이 안 되면 판정하지 않고 다섯 모두 끊김 표시');
  // 시스템 오류로 창 판정이 건너뛰어진 회차 — 처리한 분이 10명이 넘고 처음 10명 가운데 5명이 끊김이면 끝에서 차단기
  const mix = { refresh: (rt) => { const n = Number(rt.slice(3)); return n <= 5 ? { status: 400, body: { error: 'invalid_grant', error_code: 'KOE322' } } : n === 6 ? { status: 401, body: { error: 'invalid_client', error_code: 'KOE010' } } : { status: 200, body: { access_token: 'at_' + rt } }; } };
  st = mkSt({ kakao: mix }); await people(st, 12);
  r = J(await daily(st));
  assert.equal(r.state, 'system');
  assert.equal(note(r, 'breaker'), '1');
  assert.ok(st.tables.kakao_memo_links.every((x) => x.broken_at === null), '시스템 오류로 멈춰도 끝 판정에서 차단기가 걸리면 끊김 표시 없음');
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
  assert.equal(note(r, 'budget'), '', '사람 사이에서 멈춘 것은 remaining 으로 센다 — 잡기 고리 첫머리가 아니다(⑬)');
});

test('⑩ 보호자 확인 안 한 어린 부서가 됐으면 talk_message 철회 + 줄 삭제(guardian) · 보내지 않음 · 연결 끊기 아님', async () => {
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

test('⑩b since 뒤에 보호자 확인을 마친 어린 부서는 보통처럼 보낸다(guardian 0)', async () => {
  const st = mkSt(); await people(st, 2);
  const u = st.tables.users.find((x) => x.id === pid(1));
  u.type = '교회학교'; u.guardian_ok_at = '2026-12-30T00:00:00Z';
  const r = J(await daily(st, undefined, { guardianSince: '2026-12-28T05:00:00Z' }));
  assert.equal(note(r, 'guardian'), '0');
  assert.equal(r.sent, 2);
  assert.ok(row(st, pid(1)), '줄이 그대로');
  noUnlink(st);
});

test('⑩c 옛 보호자 확인(since 앞)의 어린 부서 줄은 철회 + 줄 삭제(guardian) · 새 확인은 보냄 · since 가 비면 어린 부서는 모두 정리(T20c)', async () => {
  let st = mkSt(); await people(st, 3);
  const kid = (i, at) => { const x = st.tables.users.find((y) => y.id === pid(i)); x.type = '교회학교'; x.guardian_ok_at = at; };
  kid(1, '2026-12-01T00:00:00Z'); kid(2, '2026-12-30T00:00:00Z');   // pid(3) 은 어른
  let r = J(await daily(st, undefined, { guardianSince: '2026-12-28T05:00:00Z' }));
  assert.equal(note(r, 'guardian'), '1', '옛 확인 하나');
  assert.equal(r.sent, 2, '새 확인 어린이 + 어른');
  assert.ok(!row(st, pid(1)), '옛 확인 줄을 지웠다');
  assert.ok(row(st, pid(2)), '새 확인 줄은 그대로');
  const rv = st.fetches.filter((f) => f.url === KAPI + '/v2/user/revoke/scopes');
  assert.deepEqual(rv.map((f) => f.auth), ['Bearer at_rt_1'], '철회는 옛 확인 하나만');
  assert.ok(!sends(st).some((f) => f.auth === 'Bearer at_rt_1'), '옛 확인에는 보내지 않는다');
  assert.ok(sends(st).some((f) => f.auth === 'Bearer at_rt_2'), '새 확인에는 보낸다');
  assert.ok(!st.updates.some((x) => x.table === 'users'), '회차는 보호자 확인 날짜를 고치지 않는다');
  noUnlink(st);
  // since 가 비면(deps 에 빈 값을 직접 — 운영 상수와 상관없이) 어린 부서는 확인 시각과 상관없이 정리 — 모름은 닫힘
  st = mkSt(); await people(st, 2);
  kid(1, '2026-12-30T00:00:00Z');
  r = J(await daily(st, undefined, { guardianSince: '' }));
  assert.equal(note(r, 'guardian'), '1');
  assert.equal(r.sent, 1);
  assert.ok(!row(st, pid(1)));
  noUnlink(st);
});

test('⑩d 카톡 판 보호자 확인(줄의 guardian_ok_at) — users 는 옛 확인이어도 줄의 확인이 since 뒤면 보냄 · 둘 다 옛 것이면 철회 + 삭제 · users 는 읽기만(T20c 고친 판)', async () => {
  const SINCE = '2026-12-28T05:00:00Z', OLD = '2026-12-01T00:00:00Z';
  const st = mkSt(); await people(st, 3);
  const kid = (i, at) => { const x = st.tables.users.find((y) => y.id === pid(i)); x.type = '교회학교'; x.guardian_ok_at = at; };
  kid(1, OLD); kid(2, OLD);   // pid(3) 은 어른
  row(st, pid(1)).guardian_ok_at = '2026-12-30T00:00:00Z';   // 카톡 판에서 since 뒤에 다시 받음
  row(st, pid(2)).guardian_ok_at = '2026-12-02T00:00:00Z';   // 줄의 확인도 since 앞
  const before = st.tables.users.map((u) => u.guardian_ok_at);
  const r = J(await daily(st, undefined, { guardianSince: SINCE }));
  assert.equal(note(r, 'guardian'), '1', '둘 다 옛 것 하나만 정리');
  assert.equal(r.sent, 2, '줄의 확인이 since 뒤인 어린이 + 어른');
  assert.ok(row(st, pid(1)), '줄의 확인이 since 뒤 — 줄 그대로');
  assert.ok(!row(st, pid(2)), '둘 다 옛 것 — 줄을 지웠다');
  assert.ok(sends(st).some((f) => f.auth === 'Bearer at_rt_1'), '줄의 확인이 since 뒤면 보낸다');
  assert.ok(!sends(st).some((f) => f.auth === 'Bearer at_rt_2'), '둘 다 옛 것이면 보내지 않는다');
  const rv = st.fetches.filter((f) => f.url === KAPI + '/v2/user/revoke/scopes');
  assert.deepEqual(rv.map((f) => f.auth), ['Bearer at_rt_2'], '철회는 둘 다 옛 것 하나만');
  assert.deepEqual(st.tables.users.map((u) => u.guardian_ok_at), before, 'users 는 그대로(읽기만)');
  assert.ok(!st.updates.some((x) => x.table === 'users'), '회차는 users 를 고치지 않는다');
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

// ── 최종 검토 고침 A(서버 · 매일 회차) ──
test('⑫ 보호자 줄 지우기 실패는 guardian 이 아니라 system:guardian-del(한 번 더 해 본 뒤) · 끊김 표시 실패는 broken-write · 끊김 표시 0줄은 changed 로만(broken 과 두 번 세지 않음)', async () => {
  let tries = 0;
  let st = mkSt({ dbFail: (q) => { if (q.table === 'kakao_memo_links' && q.op === 'delete') { tries++; return true; } return false; } });
  await people(st, 2);
  st.tables.users.find((u) => u.id === pid(1)).type = '교회학교';
  let r = J(await daily(st));
  assert.equal(tries, 2, '지우기는 한 번 더 해 본다');
  assert.equal(note(r, 'guardian'), '0', '못 지웠으면 guardian 으로 세지 않는다');
  assert.equal(note(r, 'system'), 'guardian-del');
  assert.equal(r.state, 'system');
  assert.equal(r.ok, false);
  assert.ok(row(st, pid(1)), '줄은 남았다(다음 회차가 다시 철회 + 지우기)');
  // 끊김 표시 쓰기가 두 번 실패 → system:broken-write · broken 에 넣지 않는다(note 와 DB 가 같게)
  tries = 0;
  st = mkSt({ kakao: { refresh: () => ({ status: 400, body: { error: 'invalid_grant', error_code: 'KOE322' } }) },
    dbFail: (q) => { if (q.op === 'update' && q.patch && 'broken_at' in q.patch) { tries++; return true; } return false; } });
  await people(st, 1);
  r = J(await daily(st));
  assert.equal(tries, 2, '끊김 표시는 한 번 더 해 본다');
  assert.equal(note(r, 'system'), 'broken-write');
  assert.equal(note(r, 'broken'), '0');
  assert.equal(r.state, 'system');
  assert.equal(row(st, pid(1)).broken_at, null);
  // 끊김 표시가 0줄(그사이 다시 연결 · iv 가 바뀜) → changed 하나 · broken 0 · failed 0
  let st2;
  st2 = mkSt({ kakao: { refresh: () => { row(st2, pid(1)).token_iv = 'iv-relinked'; return { status: 400, body: { error: 'invalid_grant', error_code: 'KOE322' } }; } } });
  await people(st2, 1);
  r = J(await daily(st2));
  assert.deepEqual([note(r, 'broken'), note(r, 'changed'), note(r, 'system')], ['0', '1', '']);
  assert.equal(r.failed, 0);
  assert.equal(r.state, 'ran');
});

test('⑬ 시간 한도가 잡기 고리 첫머리에서 걸리면 note budget:1 — 아직 잡지 않은 분이 있을 수 있다(remaining 은 잡힌 분만 센다)', async () => {
  let n = 0, st;
  st = mkSt({ kakao: { send: () => { if (++n === F.KM_BATCH) st.t += F.KM_RUN_BUDGET_MS * 2; return { status: 200, body: { result_code: 0 } }; } } });   // 첫 배치 마지막 보내기에서 시간이 다함
  await people(st, F.KM_BATCH + 5);
  const r = J(await daily(st, { run: 'b' }));
  assert.equal(r.sent, F.KM_BATCH);
  assert.equal(r.total, F.KM_BATCH, '두 번째 배치는 잡지 않았다');
  assert.equal(st.claimArgs.length, 1);
  assert.equal(note(r, 'remaining'), '0', '잡혔지만 시작 못 한 분은 없다');
  assert.equal(note(r, 'budget'), '1', '잡기 고리를 시간 한도로 멈췄다');
  assert.equal(r.state, 'ran');
  assert.equal(st.tables.kakao_memo_links.filter((x) => x.sent_on === null).length, 5, '잡지 않은 다섯 분은 그날 못 받는다 — 감시가 알려야');
  // 다 보낸 회차에는 budget 이 없다
  const st2 = mkSt(); await people(st2, F.KM_BATCH + 5);
  assert.equal(note(J(await daily(st2)), 'budget'), '');
});

test('⑭ 보내기에서 fetch 가 던짐 — 연결 전(tcp connect · dns)만 일시(잡힌 채 · 05:20 회차) · 보낸 뒤 끊김(reset)은 모름 = 보낸 것으로 · 토큰 갱신의 던짐은 그대로 일시', async () => {
  const bySend = {
    'Bearer at_rt_1': { throw: 'network' },
    'Bearer at_rt_2': { throw: 'reset' },
    'Bearer at_rt_3': { throw: 'network', msg: 'error sending request for url (x): client error (Connect): dns error: failed to lookup address information' },
  };
  const st = mkSt({ kakao: {
    refresh: (rt) => (rt === 'rt_4' ? { throw: 'reset' } : { status: 200, body: { access_token: 'at_' + rt } }),
    send: (auth) => bySend[auth] || { status: 200, body: { result_code: 0 } },
  } });
  await people(st, 4);
  let r = J(await daily(st));
  assert.deepEqual([note(r, 'temp'), note(r, 'unknown')], ['3', '1'], r.note);
  assert.equal(row(st, pid(2)).sent_on, TODAY, '보낸 뒤 끊김 — 도착을 모른다 = 보낸 것으로(두 통 막기)');
  assert.equal(row(st, pid(2)).claimed_at, null);
  for (const i of [1, 3, 4]) {
    assert.equal(row(st, pid(i)).sent_on, null, i + ' 일시');
    assert.ok(row(st, pid(i)).claimed_at, i + ' 잡힌 채');
  }
  // 05:20 회차 — 일시였던 분은 다시 보내고 · 모름이었던 분(2)에게는 두 번째를 보내지 않는다
  st.t += 20 * 60000;
  st.kakao = {};
  r = J(await daily(st, { run: 'b' }));
  assert.equal(r.sent, 3);
  assert.equal(sends(st).filter((f) => f.auth === 'Bearer at_rt_2').length, 1, '같은 날 두 통이 가지 않는다');
});

test('⑮ 보낸 뒤 sent_on 쓰기가 0줄(그사이 다시 연결 · token_iv 가 바뀜)이면 user_id 로만 sent_on 을 한 번 더 — 05:20 회차가 같은 날 두 번 보내지 않는다', async () => {
  let st;
  st = mkSt({ kakao: { send: (auth) => {
    if (auth === 'Bearer at_rt_1') Object.assign(row(st, pid(1)), { token_iv: 'iv-relinked', claimed_at: null, connected_at: new Date(st.t).toISOString() });   // 다른 기기에서 「다시 연결」을 마침(sent_on 은 그대로 · 잡기 비움)
    return { status: 200, body: { result_code: 0 } };
  } } });
  await people(st, 1);
  let r = J(await daily(st));
  assert.equal(r.sent, 1);
  assert.equal(note(r, 'system'), '');
  assert.equal(row(st, pid(1)).sent_on, TODAY, 'iv 없이 sent_on 만 적었다');
  assert.equal(row(st, pid(1)).token_iv, 'iv-relinked', '새 연결의 토큰은 그대로');
  st.t += 20 * 60000;
  r = J(await daily(st, { run: 'b' }));
  assert.equal(r.total, 0, '05:20 회차가 다시 잡지 않는다');
  assert.equal(sends(st).length, 1);
  // 줄이 지워졌으면(그사이 끄기) 0줄 — 괜찮다 · 되살리지 않는다
  let st2;
  st2 = mkSt({ kakao: { send: () => { st2.tables.kakao_memo_links.splice(0); return { status: 200, body: { result_code: 0 } }; } } });
  await people(st2, 1);
  r = J(await daily(st2));
  assert.equal(r.sent, 1);
  assert.equal(note(r, 'system'), '');
  assert.equal(st2.tables.kakao_memo_links.length, 0);
});

test('⑯ 풀 수 없는 줄 — 이번 회차에 푼 줄이 있으면 그 줄만 끊김(decrypt) · 회차는 이어 간다 · note decrypt:N · 하나도 못 풀면 system:decrypt(끊김 표시 없음 · 토큰 그대로)', async () => {
  let st = mkSt(); await people(st, 3);
  row(st, pid(1)).token_enc = 'AAAA';   // 이 줄만 못 푼다(합치기 경합 꼴 — 같은 판의 다른 줄은 풀린다)
  let r = J(await daily(st));
  assert.equal(r.state, 'ran');
  assert.equal(r.ok, true);
  assert.equal(note(r, 'system'), '');
  assert.equal(note(r, 'decrypt'), '1');
  assert.equal(note(r, 'broken'), '0', '카카오 쪽 끊김(broken)과 따로 센다');
  assert.equal(note(r, 'undec'), '', '건너뛰기만 한 줄 없음');
  assert.equal(r.sent, 2, '나머지 분은 보낸다');
  assert.equal(r.failed, 1);
  assert.equal(row(st, pid(1)).broken_reason, 'decrypt');
  assert.ok(row(st, pid(1)).broken_at);
  assert.equal(row(st, pid(1)).claimed_at, null);
  assert.ok(!sends(st).some((f) => f.auth === 'Bearer at_rt_1'));
  // 못 푼 줄이 맨 앞이고 한 배치(20명)를 넘어도 뒤 분들이 받는다 · 같은 회차에 다시 잡히지 않는다
  st = mkSt(); await people(st, F.KM_BATCH + 3);
  row(st, pid(1)).token_enc = 'AAAA';
  r = J(await daily(st));
  assert.equal(r.sent, F.KM_BATCH + 2);
  assert.equal(r.total, F.KM_BATCH + 3, '못 푼 줄을 두 번 잡지 않는다');
  assert.equal(note(r, 'decrypt'), '1');
  // 하나도 못 풂 — 키 문제: system:decrypt · 끊김 표시 없음 · 토큰 그대로 · 아무에게도 안 보냄
  st = mkSt(); await people(st, 3);
  st.env.KAKAO_MEMO_ENC_KEY = nodeCrypto.randomBytes(32).toString('base64');   // 지금 판 키를 바꿨다(판은 그대로)
  const snap = JSON.stringify(st.tables.kakao_memo_links);
  r = J(await daily(st));
  assert.equal(r.state, 'system');
  assert.equal(r.ok, false);
  assert.equal(note(r, 'system'), 'decrypt');
  assert.equal(note(r, 'decrypt'), '');
  assert.equal(note(r, 'undec'), '3', '풀지 못해 건너뛴 줄 수');
  assert.equal(JSON.stringify(st.tables.kakao_memo_links.map((x) => [x.token_enc, x.token_iv, x.broken_at])), JSON.stringify(JSON.parse(snap).map((x) => [x.token_enc, x.token_iv, x.broken_at])));
  assert.deepEqual(sends(st), []);
});

test('⑯b 풀 수 없는 줄의 차단기 — 그 줄의 판(key_ver)에서 이번 회차에 푼 줄이 있고 · 못 푼 수가 푼 수보다 적을 때만 끊김(decrypt) · 아니면 건너뛰기만(system:decrypt · undec:N · 토큰 그대로)', async () => {
  const brokenSnap = (st, skip) => JSON.stringify(st.tables.kakao_memo_links.filter((x) => !skip.includes(x.user_id)).map((x) => [x.user_id, x.token_enc, x.token_iv, x.key_ver, x.broken_at]));
  const join = async (st, i) => {   // 그 뒤에 연결한 분 — 지금 시크릿으로 봉한다(kmFinish 와 같은 kmSealToken · conf.ke)
    st.tables.users.push({ id: pid(i), type: '교구', bu: '', grade: '', guardian_ok_at: null });
    await mkLink(st, pid(i), 'rt_' + i);
  };
  // ⓐ 판(KEY_VER)은 그대로 두고 ENC_KEY 만 다른 값으로 바꿈 → 누가 연결 → 옛 키 줄 여럿 + 새 키 줄 하나: 끊김 0 · system:decrypt · 새 키 줄은 받는다
  let st = mkSt(); await people(st, 4);
  st.env.KAKAO_MEMO_ENC_KEY = nodeCrypto.randomBytes(32).toString('base64');
  await join(st, 5);
  let snap = brokenSnap(st, [pid(5)]);
  let r = J(await daily(st));
  assert.equal(r.state, 'system');
  assert.equal(r.ok, false);
  assert.equal(note(r, 'system'), 'decrypt');
  assert.equal(note(r, 'decrypt'), '', '끊김으로 적지 않는다(키를 되돌리면 다 살아난다)');
  assert.equal(note(r, 'undec'), '4');
  assert.equal(r.sent, 1, '풀린 줄(새 키)은 보낸다');
  assert.ok(sends(st).some((f) => f.auth === 'Bearer at_rt_5'));
  assert.ok(st.tables.kakao_memo_links.every((x) => x.broken_at === null && x.broken_reason == null));
  assert.equal(brokenSnap(st, [pid(5)]), snap, '옛 키 줄의 토큰 · 끊김 그대로');
  // ⓑ 판을 올리며 PREV 를 틀리게 넣음 → 새 판 줄은 풀려도 옛 판 줄은 끊지 않는다 · 같은 새 판 안에서 소수만 못 풀면 그 줄만 끊는다(판별로 가른다)
  st = mkSt(); await people(st, 3);
  Object.assign(st.env, { KAKAO_MEMO_KEY_VER: '2', KAKAO_MEMO_ENC_KEY: nodeCrypto.randomBytes(32).toString('base64'), KAKAO_MEMO_ENC_KEY_PREV: nodeCrypto.randomBytes(32).toString('base64') });
  for (const i of [4, 5, 6]) await join(st, i);
  row(st, pid(6)).token_enc = 'AAAA';   // 새 판 줄 셋 가운데 하나만 못 푼다(합치기 경합 꼴)
  snap = brokenSnap(st, [pid(4), pid(5), pid(6)]);
  r = J(await daily(st));
  assert.equal(r.state, 'system');
  assert.equal(note(r, 'system'), 'decrypt');
  assert.equal(note(r, 'undec'), '3', '옛 판 줄 셋은 건너뛰기만');
  assert.equal(note(r, 'decrypt'), '1', '새 판에서 못 푼 한 줄만 끊김');
  assert.equal(r.sent, 2);
  assert.equal(row(st, pid(6)).broken_reason, 'decrypt');
  assert.equal(brokenSnap(st, [pid(4), pid(5), pid(6)]), snap, '옛 판 줄 그대로');
  // ⓒ 같은 판에서 못 푼 수 = 푼 수(1:1) — 적지 않으면 끊지 않는다
  st = mkSt(); await people(st, 2);
  row(st, pid(1)).token_enc = 'AAAA';
  r = J(await daily(st));
  assert.equal(note(r, 'system'), 'decrypt');
  assert.equal(note(r, 'undec'), '1');
  assert.equal(note(r, 'decrypt'), '');
  assert.equal(r.sent, 1);
  assert.equal(row(st, pid(1)).broken_at, null);
  assert.equal(row(st, pid(1)).token_enc, 'AAAA');
});
