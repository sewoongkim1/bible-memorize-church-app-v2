// ✍️ 릴레이 성경쓰기(2026-12-02 · docs/superpowers/specs/2026-12-02-relay-bible-writing-design.md) — 서버 순수 규칙
//
//   node --test tests/relay.test.cjs
//
// ⚠️ 꾸러미를 쓰지 않는다(node:test·node:assert·node:fs·node:path·node:vm 뿐) — tools/preflight.py 가 배포 앞 그물에 건다.
//
// 무엇을 지키나
//   ① relayGate — 문 세 값(빈 값 · 없음 · 문자열 "true" · 모르는 값은 닫힘 · "test" 는 🧪 만 · "on" 모두)
//   ② relayName — 모임 이름(겹친 빈칸 · 줄바꿈 · 탭 · 0자 · 21자 · 이모지 · NFD)
//   ③ 초대 코드 — 새로 만들기(헷갈리는 0 O 1 I 없음) · 다듬기(대시 · 빈칸 · 소문자) · 보이기(K7MP-3QXA)
//   ④ relayNorm · relayMatch — 띄어쓰기 · 문장부호 · NFD 자모 섞임 · 영문 대소문자 · 덜 친 것
//   ⑤ relayLabels — 같은 이름 둘이면 교구/부서를 붙인다 · 소속이 없으면 이름 그대로
//   ⑥ 파일 꼴 — 역슬래시 한 글자도 없음 · import 없음 · 파일 전체가 타입 없는 JS 로 읽힌다
//   (index.ts 배선 · relayAction 은 계획 Task 5·6 이 이 파일 끝에 더한다)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const DIR = path.resolve(__dirname, '..', 'supabase', 'functions', 'api');
const SRC = fs.readFileSync(path.join(DIR, 'relay.ts'), 'utf8').replace(/\r\n/g, '\n');
const S = SRC.indexOf('// ── 릴레이 성경쓰기 — 순수 함수 (여기부터) ──');
const E = SRC.indexOf('// ── 릴레이 성경쓰기 — 순수 함수 (여기까지) ──');
assert.ok(S >= 0 && E > S, 'relay.ts 에서 순수 구간 표식을 못 찾았다');
const pure = SRC.slice(S, E).replace(/^export /gm, '');
const P = vm.runInContext(pure + '\n;({ RELAY_LIMITS, RELAY_CODE_ABC, RELAY_CODE_LEN, relayGate, relayName, relayCodeNew, relayCodeNorm, relayCodeShow, relayNorm, relayMatch, relayLabels })', vm.createContext({}));
const J = (x) => JSON.parse(JSON.stringify(x));   // vm 의 배열 · 객체는 다른 realm 이라 deepEqual 전에 옮긴다

test('① relayGate — 세 값만 · 모르면 닫힘', () => {
  assert.equal(P.relayGate('on', false), true);
  assert.equal(P.relayGate('test', true), true);
  assert.equal(P.relayGate('test', false), false);
  assert.equal(P.relayGate('test', undefined), false);
  for (const v of [undefined, null, '', 'true', true, 'off', 'ON', 1]) assert.equal(P.relayGate(v, true), false, String(v));
});

test('② relayName — 정리 · 거절', () => {
  assert.equal(P.relayName('  사랑방   모임  '), '사랑방 모임');
  assert.equal(P.relayName('사랑방'.normalize('NFD')), '사랑방');
  assert.equal(P.relayName('가'.repeat(20)), '가'.repeat(20));
  assert.equal(P.relayName('가'.repeat(21)), '');
  assert.equal(P.relayName('🙏'.repeat(20)), '🙏'.repeat(20), '이모지 하나 = 한 글자(DB char_length 와 같은 셈)');
  assert.equal(P.relayName('🙏'.repeat(21)), '');
  assert.equal(P.relayName(' ' + '가'.repeat(20) + ' '), '가'.repeat(20), '앞뒤 빈칸은 세지 않는다');
  for (const bad of ['가족\n모임', '가족\r모임', '가족\t모임', '', '    ', null, undefined, 123, {}])
    assert.equal(P.relayName(bad), '', JSON.stringify(bad));
});

test('③ 초대 코드 — 글자표 · 새로 만들기 · 다듬기 · 보이기', () => {
  assert.equal(P.RELAY_CODE_LEN, 8);
  assert.equal(P.RELAY_CODE_ABC.length, 32);
  assert.equal(new Set(P.RELAY_CODE_ABC).size, 32, '글자표에 겹친 글자');
  for (const ch of '0O1I') assert.equal(P.RELAY_CODE_ABC.includes(ch), false, ch + ' 가 글자표에 있다');
  assert.equal(P.relayCodeNew([0, 1, 2, 3, 4, 5, 6, 7]), 'ABCDEFGH');
  assert.equal(P.relayCodeNew([31, 32, 255, 64, 95, 96, 127, 128]), '9A9A9A9A', '바이트 % 32 — 31 → 9 · 32 → A');
  assert.equal(P.relayCodeNew(new Uint8Array([31, 32, 255, 64, 95, 96, 127, 128])), '9A9A9A9A', 'Uint8Array 도(api 가 넘기는 꼴)');
  assert.equal(P.relayCodeNew([1, 2, 3]), '', '바이트가 모자라면 ""');
  assert.equal(P.relayCodeNew(null), '');
  for (let k = 0; k < 500; k++) {
    const bytes = Array.from({ length: 8 }, () => Math.floor(Math.random() * 256));
    const c = P.relayCodeNew(bytes);
    assert.equal(c.length, 8);
    for (const ch of c) assert.ok(P.RELAY_CODE_ABC.includes(ch), c);
    assert.equal(P.relayCodeNorm(c), c, '새 코드는 다듬어도 그대로');
  }
  assert.equal(P.relayCodeNorm('k7mp-3qxa'), 'K7MP3QXA');
  assert.equal(P.relayCodeNorm('  K7MP 3QXA  '), 'K7MP3QXA');
  assert.equal(P.relayCodeNorm('K7MP3QXA'), 'K7MP3QXA');
  for (const bad of ['K7MP3QX', 'K7MP3QXA9', 'K7MP-3QX0', 'K7MP-3QXO', 'K7MP-3QXI', '', null, undefined])
    assert.equal(P.relayCodeNorm(bad), '', String(bad));
  assert.equal(P.relayCodeShow('K7MP3QXA'), 'K7MP-3QXA');
  assert.equal(P.relayCodeShow('k7mp3qxa'), 'K7MP-3QXA');
  assert.equal(P.relayCodeShow('bad'), '');
});

test('④ relayNorm · relayMatch — 띄어쓰기 · 문장부호 · NFD · 영문', () => {
  const body = '태초에 하나님이 천지를 창조하시니라';
  assert.equal(P.relayNorm('태초에 하나님이, 천지를 창조하시니라.'), '태초에하나님이천지를창조하시니라');
  assert.equal(P.relayMatch('태초에하나님이천지를창조하시니라', body), true, '띄어쓰기 없이 쳐도');
  assert.equal(P.relayMatch('태초에  하나님이 천지를, 창조하시니라!', body), true, '문장부호를 더 쳐도');
  assert.equal(P.relayMatch('태초에 ' + '하나님이'.normalize('NFD') + ' 천지를 창조하시니라', body), true, 'NFD 자모가 섞여도');
  assert.equal(P.relayMatch(body, body.normalize('NFD')), true, '본문이 NFD 여도');
  assert.equal(P.relayMatch('태초에 하나님이 천지를 창조하시니', body), false, '덜 쳤다');
  assert.equal(P.relayMatch('태초에 하나님이 천지를 창조하시니라라', body), false, '더 쳤다');
  assert.equal(P.relayMatch('태초에 하나님께서 천지를 창조하시니라', body), false, '틀렸다');
  assert.equal(P.relayMatch('in the BEGINNING god created', 'In the beginning, God created'), true, '영문 대소문자');
  assert.equal(P.relayNorm('[예수께서 (마 3:12) 이르시되]'), '예수께서마312이르시되', '괄호는 버리고 숫자는 남긴다');
  assert.equal(P.relayNorm(null), '');
  assert.equal(P.relayMatch('', ''), false, '빈 본문은 맞은 것이 아니다');
  assert.equal(P.relayMatch('', '.,;'), false);
});

test('⑤ relayLabels — 같은 이름만 소속을 붙인다', () => {
  assert.deepEqual(J(P.relayLabels([
    { name: '김영희', type: '교구', gu: '화평', bu: null },
    { name: '김영희', type: '교회학교', gu: null, bu: '중등부' },
    { name: '박철수', type: '교구', gu: '은혜', bu: null },
  ])), ['김영희(화평)', '김영희(중등부)', '박철수']);
  assert.deepEqual(J(P.relayLabels([
    { name: '이하나', type: '교구', gu: '' },
    { name: ' 이하나 ', type: '교구', gu: '사랑' },
  ])), ['이하나', '이하나(사랑)'], '소속이 비면 이름 그대로 · 앞뒤 빈칸은 같은 이름');
  assert.deepEqual(J(P.relayLabels([])), []);
  assert.deepEqual(J(P.relayLabels(null)), []);
});

test('⑥ 파일 꼴 — 역슬래시 없음 · import 없음 · 타입 없는 JS', () => {
  assert.equal(SRC.indexOf(String.fromCharCode(92)), -1, 'relay.ts 에 역슬래시가 있다 — 글자 코드 · split 으로 바꿀 것');
  assert.doesNotMatch(SRC, /^import /m, 'relay.ts 는 import 하지 않는다 — 도우미는 RELAY_DEPS 로');
  assert.doesNotMatch(SRC, /from "\.\/index\.ts"/, 'index.ts 를 들여오면 고리가 생긴다');
  assert.doesNotThrow(() => new vm.Script(SRC.replace(/^export /gm, '')), '파일 전체가 타입 표기 없는 JS 로 읽혀야 한다');
  assert.deepEqual(J(P.RELAY_LIMITS), { members: 30, own: 3, join: 5, name: 20, claim: 3, minutes: 30 });
});

// ════════════════════════════════════════════════════════════
// ⑦ 처리 함수(모임) · ⑧ index.ts 배선 · ⑨ 처리 함수(쓰기 · 관리) — 계획 구역 2(Task 5 · 6 · 2026-12-02)
//   relay.ts 를 통째로(줄 머리 export 만 떼고) node:vm 에서 가짜 deps 로 돌린다 — 그래서 relay.ts 에는 타입 표기 · import · 역슬래시가 없어야 한다.
//   진짜 storeUid · needsGuardian 은 index.ts 「스토어 심사」 순수 구간에서 떼어 온다(tests/feature-usage.test.cjs 와 같은 길).
//   ⚠️ 블록 { } 안에 둔다 — 위 ①~⑥ 의 이름(fs · vm · read …)과 부딪히지 않게(블록 안 const 는 바깥 이름을 가린다).
// ════════════════════════════════════════════════════════════
{
  const { test } = require('node:test');
  const assert = require('node:assert/strict');
  const fs = require('node:fs');
  const path = require('node:path');
  const vm = require('node:vm');
  const ROOT = path.resolve(__dirname, '..');
  const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), 'utf8').replace(/\r\n/g, '\n');
  const J = (x) => JSON.parse(JSON.stringify(x));   // vm 쪽 객체는 원형이 달라 deepEqual 전에 한 번 거른다
  const cutOut = (src, a, b, where) => {
    const s = src.indexOf(a);
    const e = s >= 0 ? src.indexOf(b, s + a.length) : -1;
    assert.ok(s >= 0 && e > s, where + ' 에서 표식을 못 찾았다 — 이 검사가 낡았다: ' + a);
    return src.slice(s, e);
  };
  const RELAY_SRC = rd('supabase', 'functions', 'api', 'relay.ts');
  const INDEX_SRC = rd('supabase', 'functions', 'api', 'index.ts');
  const STORE = vm.runInContext(
    cutOut(INDEX_SRC, '// ── 스토어 심사 — 순수 함수 (여기부터) ──', '// ── 스토어 심사 — 순수 함수 (여기까지) ──', 'index.ts') +
    '\n;({ storeUid, needsGuardian })', vm.createContext({}));

  // relay.ts 를 한 번만 싣는다 — 실패하면(아직 처리 구간이 없다) 다음 시험이 새 맥락에서 다시 해 본다
  let CTX = null;
  let R = null;
  const relay = () => {
    if (R) return R;
    CTX = vm.createContext({ crypto: null });
    R = vm.runInContext(RELAY_SRC.replace(/^export /gm, '') +
      '\n;({ relayAction, RELAY_ACTION_NAMES, RELAY_CODE_ABC, relayCodeShow, relayLabels })', CTX);
    return R;
  };
  // 가짜 crypto — 부를 때마다 다른 8바이트(코드가 부딪혀 다시 낼 때 같은 코드를 또 내면 시험이 잡는다)
  let seed = 0;
  const fakeCrypto = () => ({ getRandomValues(a) { for (let i = 0; i < a.length; i++) a[i] = (seed++ * 7 + 3) % 256; return a; } });

  const UID = '0d4f2c1a-5b6e-4c7d-8e9f-0a1b2c3d4e5f';
  const GID = '1a2b3c4d-0000-4000-8000-00000000000a';
  const RUN = '2b3c4d5e-0000-4000-8000-00000000000b';
  const ADULT = { id: UID, name: '김영희', type: '교구', gu: '화평', bu: '', grade: '', guardian_ok_at: null };
  const CHILD = { id: UID, name: '이어린', type: '교회학교', gu: '', bu: '초등부', grade: '3', guardian_ok_at: null };

  // 가짜 db — 부른 것을 적어 두고(표 · 걸러 낸 칸 · rpc 인자) 정해 둔 답을 돌려준다.
  //   from(표) 의 답은 spec.tables[표](q) · rpc(이름) 의 답은 spec.rpcs[이름](args, 몇 번째).
  function fakeDb(spec) {
    const calls = [];
    const answer = (q) => {
      const h = spec.tables && spec.tables[q.table];
      if (!h) return Promise.resolve({ data: q.single ? null : [], error: null });
      try { return Promise.resolve(h(q)); } catch (e) { return Promise.reject(e); }
    };
    return {
      calls,
      from(table) {
        const q = { table, ops: [], single: false };
        calls.push(q);
        const b = {};
        for (const m of ['select', 'eq', 'is', 'in', 'order', 'limit']) b[m] = (...a) => { q.ops.push([m, ...a]); return b; };
        b.maybeSingle = () => { q.single = true; return answer(q); };
        b.then = (ok, no) => answer(q).then(ok, no);
        return b;
      },
      rpc(name, args) {
        calls.push({ rpc: name, args });
        const h = spec.rpcs && spec.rpcs[name];
        const n = calls.filter((c) => c.rpc === name).length;
        return Promise.resolve(h ? h(args, n) : { data: null, error: { message: 'rpc 없음 ' + name } });
      },
    };
  }
  const eqv = (q, k) => { const o = q.ops.find((x) => x[0] === 'eq' && x[1] === k); return o ? o[2] : undefined; };
  // 기본 세상 — 문 "on" · 어른 한 분. over: door(값 · null 은 줄 없음) · cfgError · user(null 은 없음) · tables · rpcs
  function world(over) {
    const o = over || {};
    const tables = Object.assign({
      app_config: () => (o.cfgError ? { data: null, error: { message: 'cfg down' } }
        : { data: o.door === undefined ? { value: 'on' } : (o.door === null ? null : { value: o.door }), error: null }),
      users: () => ({ data: o.user === undefined ? ADULT : o.user, error: null }),
    }, o.tables || {});
    return fakeDb({ tables, rpcs: o.rpcs || {} });
  }
  // tester: true · false · 'throw'(시험 참여자 확인이 실패)
  async function run(name, body, over, tester) {
    const R0 = relay();
    const fdb = world(over);
    CTX.crypto = fakeCrypto();
    const deps = {
      db: fdb, storeUid: STORE.storeUid, needsGuardian: STORE.needsGuardian,
      ministryIsTester: async () => { if (tester === 'throw') throw new Error('down'); return tester === true; },
    };
    const r = J(await R0.relayAction(name, body, deps));
    return { r, calls: J(fdb.calls) };
  }
  const HOME0 = { relay_home: () => ({ data: { groups: [] }, error: null }) };

  test('⑦ 문 — "on" 만 모두 · "test" 는 시험 참여자만 · 없음 · 빈 값 · "true" · 모르는 값 · 읽기 실패는 닫힘(users · rpc 를 안 부른다)', async () => {
    for (const door of [null, '', 'true', 'off', true, 'ON']) {
      const { r, calls } = await run('relayHome', { user_id: UID }, { door, rpcs: HOME0 });
      assert.deepEqual(r, { ok: false, error: 'closed' }, '문 ' + JSON.stringify(door));
      assert.ok(!calls.some((c) => c.rpc || c.table === 'users'), '닫혔는데 더 읽었다 ' + JSON.stringify(door));
    }
    assert.deepEqual((await run('relayHome', { user_id: UID }, { cfgError: true, rpcs: HOME0 })).r, { ok: false, error: 'closed' });
    assert.deepEqual((await run('relayHome', { user_id: UID }, { door: 'test', rpcs: HOME0 }, false)).r, { ok: false, error: 'closed' });
    assert.deepEqual((await run('relayHome', { user_id: UID }, { door: 'test', rpcs: HOME0 }, 'throw')).r, { ok: false, error: 'closed' });
    assert.deepEqual((await run('relayHome', { user_id: UID }, { door: 'test', rpcs: HOME0 }, true)).r, { ok: true, groups: [] });
    assert.deepEqual((await run('relayHome', { user_id: UID }, { rpcs: HOME0 })).r, { ok: true, groups: [] });
    // 책 목록 · 엿보기는 사람이 없어도 되지만 문은 본다("test" 인데 사람이 없으면 시험 참여자일 수 없다)
    assert.deepEqual((await run('relayBooks', {}, { door: 'test' })).r, { ok: false, error: 'closed' });
    assert.deepEqual((await run('relayPeek', { code: 'K7MP3QXA' }, { door: null })).r, { ok: false, error: 'closed' });
  });

  test('⑦ 사람 — user_id 가 없거나 uuid 꼴이 아니면 DB 를 읽기 전에 no-user · users 에 없으면 no-user · 서버 줄의 칸을 읽는다', async () => {
    for (const user_id of [undefined, '', 'abc', UID + 'x']) {
      const { r, calls } = await run('relayHome', { user_id }, { rpcs: HOME0 });
      assert.deepEqual(r, { ok: false, error: 'no-user' }, String(user_id));
      assert.equal(calls.length, 0, 'user_id 꼴이 틀렸는데 DB 를 읽었다');
    }
    assert.deepEqual((await run('relayHome', { user_id: UID }, { user: null, rpcs: HOME0 })).r, { ok: false, error: 'no-user' });
    const { calls } = await run('relayHome', { user_id: UID.toUpperCase() }, { rpcs: HOME0 });
    const u = calls.find((c) => c.table === 'users');
    assert.deepEqual(u.ops, [['select', 'id,name,type,gu,bu,grade,guardian_ok_at'], ['eq', 'id', UID]]);
    assert.deepEqual(calls.find((c) => c.rpc).args, { p_user: UID }, '대문자 uuid 를 다듬지 않고 넘겼다');
  });

  test('⑦ 보호자 — 어린 부서 · 보호자 확인 없음이면 만들기 · 들어가기를 rpc 전에 guardian · 확인했거나 첫 화면은 지난다', async () => {
    const rpcs = Object.assign({
      relay_create: () => ({ data: { ok: true, group_id: GID }, error: null }),
      relay_join: () => ({ data: { ok: true, group_id: GID, already: false }, error: null }),
    }, HOME0);
    for (const [name, body] of [['relayCreate', { name: '우리 목장', book: 'ruth' }], ['relayJoin', { code: 'K7MP-3QXA' }]]) {
      const no = await run(name, Object.assign({ user_id: UID }, body), { user: CHILD, rpcs });
      assert.deepEqual(no.r, { ok: false, error: 'guardian' }, name);
      assert.ok(!no.calls.some((c) => c.rpc), name + ' — 보호자 확인 전에 rpc 를 불렀다');
      const yes = await run(name, Object.assign({ user_id: UID }, body), { user: Object.assign({}, CHILD, { guardian_ok_at: '2026-10-01T00:00:00Z' }), rpcs });
      assert.equal(yes.r.ok, true, name + ' — 보호자 확인한 분이 막혔다');
      assert.equal((await run(name, Object.assign({ user_id: UID }, body), { rpcs })).r.ok, true, name + ' — 어른이 막혔다');
    }
    assert.equal((await run('relayHome', { user_id: UID }, { user: CHILD, rpcs })).r.ok, true, '첫 화면은 보호자 확인과 상관없다');
  });

  test('⑦ relayHome — 멤버 줄에서 user_id · type · gu · bu 를 떼고 label 을 붙인다 · code 는 보이는 꼴', async () => {
    const raw = [
      { mid: 1, name: '김영희', type: '교구', gu: '화평', bu: '', count: 5, today: true, me: true, user_id: UID },
      { mid: 2, name: '김영희', type: '교구', gu: '사랑', bu: '', count: 2, today: false, me: false },
      { mid: 3, name: '박철수', type: '교회학교', gu: '', bu: '중등부', count: 0, today: false, me: false },
    ];
    const run1 = {
      id: RUN, book: 'phil', title: '빌립보서', short: '빌', total: 104, written: 7, started_at: '2026-12-01T00:00:00Z',
      chapters: [{ ch: 1, total: 30, written: 7 }], baton: { name: '김영희', ch: 1, vs: 7, at: '2026-12-02T01:00:00Z' },
    };
    const fin = [{ run_id: RUN, book: 'ruth', title: '룻기', started_at: '2026-11-01T00:00:00Z', finished_at: '2026-11-20T00:00:00Z', total: 85 }];
    const g = { id: GID, name: '화평 20목장', code: 'K7MP3QXA', owner: true, created_at: '2026-12-01T00:00:00Z', run: run1, finished: fin, members: raw };
    const { r } = await run('relayHome', { user_id: UID }, { rpcs: { relay_home: () => ({ data: { groups: [g] }, error: null }) } });
    assert.equal(r.ok, true);
    const out = r.groups[0];
    assert.deepEqual(Object.keys(out).sort(), ['code', 'created_at', 'finished', 'id', 'members', 'name', 'owner', 'run']);
    assert.equal(out.code, 'K7MP-3QXA');
    assert.deepEqual(out.run, run1);
    assert.deepEqual(out.finished, fin);
    for (const m of out.members) assert.deepEqual(Object.keys(m).sort(), ['count', 'label', 'me', 'mid', 'name', 'today']);
    assert.deepEqual(out.members.map((m) => m.label), J(relay().relayLabels(raw)));
    assert.equal(out.members[0].label, '김영희(화평)');
    assert.notEqual(out.members[0].label, out.members[1].label, '같은 이름 둘을 가르지 못했다');
    assert.ok(!JSON.stringify(r).includes(UID), '응답에 user_id 가 실렸다');
    assert.deepEqual((await run('relayHome', { user_id: UID }, { rpcs: { relay_home: () => ({ data: null, error: null }) } })).r, { ok: true, groups: [] });
    await assert.rejects(run('relayHome', { user_id: UID }, { rpcs: { relay_home: () => ({ data: null, error: { message: 'boom' } }) } }), (e) => String(e && e.message) === 'boom');   // DB 오류는 PostgrestError 꼴(Error 가 아닌 객체)로 던져진다
  });

  test('⑦ relayBooks — 켜진 책 · sort_order 차례 · 본문이 아직 없는 책(verse_count 0)은 뺀다 · 칸 이름 넷 · 사람 없이 된다', async () => {
    const { r, calls } = await run('relayBooks', {}, { tables: { relay_books: () => ({ data: [
      { book: 'ruth', title: '룻기', short: '룻', verse_count: 85, sort_order: 1 },
      { book: 'jonah', title: '요나', short: '욘', verse_count: 0, sort_order: 2 },
    ], error: null }) } });
    assert.deepEqual(r, { ok: true, books: [{ book: 'ruth', title: '룻기', short: '룻', verseCount: 85 }] });
    const q = calls.find((c) => c.table === 'relay_books');
    assert.deepEqual(q.ops.filter((o) => o[0] !== 'select'), [['eq', 'is_active', true], ['order', 'sort_order', { ascending: true }]]);
    assert.ok(!calls.some((c) => c.table === 'users'), '책 목록이 users 를 읽었다');
  });

  test('⑦ relayCreate — 이름 검사 · 책 꼴 · code-taken 이면 새 코드로 세 번까지 다시 · 보이는 꼴 코드 · raise relay-no-text 는 book', async () => {
    for (const name of ['', '   ', '가'.repeat(21), '한 줄' + String.fromCharCode(10) + '두 줄', 5]) {
      const { r, calls } = await run('relayCreate', { user_id: UID, name, book: 'ruth' });
      assert.deepEqual(r, { ok: false, error: 'bad-name' }, JSON.stringify(name));
      assert.ok(!calls.some((c) => c.rpc));
    }
    for (const book of ['', 'Ruth', 'ru th', 'x'.repeat(21), null]) {
      assert.deepEqual((await run('relayCreate', { user_id: UID, name: '우리', book })).r, { ok: false, error: 'book' }, String(book));
    }
    const seen = [];
    const ok = await run('relayCreate', { user_id: UID, name: '  화평   20목장 ', book: 'ruth' }, { rpcs: { relay_create: (a, n) => {
      seen.push(J(a));
      return n < 3 ? { data: { ok: false, error: 'code-taken' }, error: null } : { data: { ok: true, group_id: GID }, error: null };
    } } });
    assert.equal(seen.length, 3, '부딪힌 두 번 + 된 한 번');
    assert.equal(new Set(seen.map((a) => a.p_code)).size, 3, '다시 할 때 같은 코드를 또 냈다');
    for (const a of seen) {
      assert.deepEqual(Object.keys(a).sort(), ['p_book', 'p_code', 'p_name', 'p_user']);
      assert.equal(a.p_code.length, 8);
      for (const ch of a.p_code) assert.ok(relay().RELAY_CODE_ABC.includes(ch), '글자표 밖 ' + ch);
      assert.equal(a.p_user, UID);
      assert.equal(a.p_name, '화평 20목장');
      assert.equal(a.p_book, 'ruth');
    }
    assert.deepEqual(ok.r, { ok: true, groupId: GID, code: relay().relayCodeShow(seen[2].p_code) });
    const many = await run('relayCreate', { user_id: UID, name: '우리', book: '1john' }, { rpcs: { relay_create: () => ({ data: { ok: false, error: 'code-taken' }, error: null }) } });
    assert.deepEqual(many.r, { ok: false, error: 'code-taken' });
    assert.equal(many.calls.filter((c) => c.rpc === 'relay_create').length, 4, '처음 + 다시 셋 = 네 번');
    for (const e of ['book', 'limit-own', 'limit-join']) {
      assert.deepEqual((await run('relayCreate', { user_id: UID, name: '우리', book: 'ruth' }, { rpcs: { relay_create: () => ({ data: { ok: false, error: e }, error: null }) } })).r, { ok: false, error: e });
    }
    assert.deepEqual((await run('relayCreate', { user_id: UID, name: '우리', book: 'ruth' }, { rpcs: { relay_create: () => ({ data: null, error: { message: 'relay-no-text' } }) } })).r, { ok: false, error: 'book' });
    await assert.rejects(run('relayCreate', { user_id: UID, name: '우리', book: 'ruth' }, { rpcs: { relay_create: () => ({ data: null, error: { message: 'connection reset' } }) } }), (e) => String(e && e.message) === 'connection reset');
  });

  test('⑦ relayPeek — 코드를 다듬어 찾는다 · 이름 · 책 · 인원만(멤버 이름 없음) · 사람 없이 된다', async () => {
    assert.deepEqual((await run('relayPeek', { code: 'K7M' })).r, { ok: false, error: 'bad-code' });
    const tables = {
      relay_groups: (q) => { assert.equal(eqv(q, 'invite_code'), 'K7MP3QXA'); return { data: { id: GID, name: '화평 20목장', closed_at: null }, error: null }; },
      relay_members: () => ({ data: Array.from({ length: 30 }, (_, i) => ({ mid: i + 1 })), error: null }),
      relay_runs: () => ({ data: { book: 'phil' }, error: null }),
      relay_books: () => ({ data: { title: '빌립보서' }, error: null }),
    };
    const { r, calls } = await run('relayPeek', { code: ' k7mp-3qxa ' }, { tables });
    assert.deepEqual(r, { ok: true, group: { name: '화평 20목장', title: '빌립보서', members: 30, full: true, closed: false } });
    assert.ok(!calls.some((c) => c.table === 'users'), '사람 없이 부른 엿보기가 users 를 읽었다');
    const m = calls.find((c) => c.table === 'relay_members');
    assert.deepEqual(m.ops.filter((o) => o[0] !== 'select'), [['eq', 'group_id', GID], ['is', 'left_at', null], ['is', 'kicked_at', null]]);
    assert.deepEqual((await run('relayPeek', { code: 'AAAAAAAA' }, { tables: { relay_groups: () => ({ data: null, error: null }) } })).r, { ok: false, error: 'no-code' });
    const closed = await run('relayPeek', { code: 'K7MP3QXA' }, { tables: Object.assign({}, tables, {
      relay_groups: () => ({ data: { id: GID, name: '닫힌 모임', closed_at: '2026-12-01T00:00:00Z' }, error: null }),
      relay_members: () => ({ data: [], error: null }), relay_runs: () => ({ data: null, error: null }) }) });
    assert.deepEqual(closed.r, { ok: true, group: { name: '닫힌 모임', title: '', members: 0, full: false, closed: true } });
  });

  test('⑦ relayJoin · relayLeave — 코드는 다듬어 넘기고 SQL 답을 그대로 · 모임 id 꼴이 아니면 not-member', async () => {
    const j = await run('relayJoin', { user_id: UID, code: 'k7mp-3qxa' }, { rpcs: { relay_join: (a) => {
      assert.deepEqual(J(a), { p_code: 'K7MP3QXA', p_user: UID });
      return { data: { ok: true, group_id: GID, already: true }, error: null };
    } } });
    assert.deepEqual(j.r, { ok: true, groupId: GID, already: true });
    for (const e of ['no-code', 'closed-group', 'kicked', 'full', 'limit-join']) {
      assert.deepEqual((await run('relayJoin', { user_id: UID, code: 'K7MP3QXA' }, { rpcs: { relay_join: () => ({ data: { ok: false, error: e }, error: null }) } })).r, { ok: false, error: e });
    }
    assert.deepEqual((await run('relayJoin', { user_id: UID, code: '123' })).r, { ok: false, error: 'bad-code' });
    assert.deepEqual((await run('relayLeave', { user_id: UID, group: 'nope' })).r, { ok: false, error: 'not-member' });
    const l = await run('relayLeave', { user_id: UID, group: GID }, { rpcs: { relay_leave: (a) => {
      assert.deepEqual(J(a), { p_group: GID, p_user: UID });
      return { data: { ok: true }, error: null };
    } } });
    assert.deepEqual(l.r, { ok: true });
    assert.deepEqual((await run('relayLeave', { user_id: UID, group: GID }, { rpcs: { relay_leave: () => ({ data: { ok: false, error: 'not-member' }, error: null }) } })).r, { ok: false, error: 'not-member' });
  });

  test('⑧ index.ts 배선 — import 한 줄 · RELAY_DEPS · case 열 줄(한 줄에 하나) = RELAY_ACTION_NAMES · 공개 설정 relayOpen · FEATURES relay', () => {
    assert.match(INDEX_SRC, /^import \{ relayAction \} from "\.\/relay\.ts";/m, 'import 한 줄이 없다');
    const deps = /^const RELAY_DEPS = \{ db, storeUid, needsGuardian, ministryIsTester \};/m.exec(INDEX_SRC);
    assert.ok(deps, 'RELAY_DEPS 한 줄이 없다(이름 표 그대로)');
    const agent = INDEX_SRC.indexOf('const AGENT_DEPS = {');
    assert.ok(agent > 0 && agent < deps.index, 'RELAY_DEPS 는 AGENT_DEPS 아래에 둔다');
    const sw = INDEX_SRC.indexOf('switch (body.action) {');
    const end = INDEX_SRC.indexOf('unknown action: ${body.action}', sw);
    assert.ok(sw > 0 && end > sw, 'switch 를 못 찾았다 — 이 검사가 낡았다');
    // ⚠️ 한 줄에 case 하나 — tools/deploy-fn.py 의 _CASE 는 줄 머리의 case 만 센다(같은 줄 둘째 case 는 「빠진 액션」 검사에서 안 보인다)
    const lines = [...INDEX_SRC.slice(sw, end).matchAll(/^\s*case "(relay[A-Za-z]+)":(.*)$/gm)];
    assert.deepEqual(lines.map((m) => m[1]), J(relay().RELAY_ACTION_NAMES), 'case 열 ≠ RELAY_ACTION_NAMES(차례까지)');
    for (const m of lines) assert.equal(m[2].trim(), '', m[1] + ' — case 뒤에 다른 것이 있다(한 줄에 case 하나 · return 은 마지막 줄 아래)');
    assert.equal([...INDEX_SRC.matchAll(/case "relay[A-Za-z]+":/g)].length, lines.length, 'switch 밖에 relay case 가 또 있다');
    const after = INDEX_SRC.slice(INDEX_SRC.indexOf('case "relayManage":', sw)).split('\n')[1];
    assert.match(after, /^\s*return json\(await relayAction\(body\.action, body, RELAY_DEPS\)\);/, 'case 열 아래 return 한 줄');
    const pub = /const PUBLIC_CONFIG_KEYS = new Set\(\[([^\]]*)\]\)/.exec(INDEX_SRC);
    assert.ok(pub && pub[1].includes('"relayOpen"'), 'PUBLIC_CONFIG_KEYS 에 relayOpen 이 없다 — 앱이 문을 못 읽는다');
    const fb = cutOut(INDEX_SRC, 'const FEATURES = new Set([', ']);', 'index.ts FEATURES');
    assert.match(fb, /^\s*"relay",/m, 'FEATURES 에 relay 가 없다 — 앱이 보내는 logFeature("relay") 가 조용히 버려진다');
    assert.match(rd('supabase', 'feature_log.sql'), /^--\s+relay\s+= 1 열기/m, 'feature_log.sql 머리 표에 relay 줄');
    const smoke = /^for F in ([^;]+); do/m.exec(rd('tests', 'feature-log-smoke.sh'));
    assert.ok(smoke && smoke[1].trim().split(/\s+/).includes('relay'), 'feature-log-smoke.sh 목록에 relay');
    // relay.ts — 처리 구간 표식 · export 둘 · 역슬래시 · import · 타입 표기 없음
    assert.ok(RELAY_SRC.includes('// ── 릴레이 성경쓰기 — 처리 함수 ──') && RELAY_SRC.includes('// ── 릴레이 성경쓰기 — 처리 함수 (끝) ──'), '처리 구간 표식');
    assert.match(RELAY_SRC, /^export async function relayAction\(name, b, deps\) \{/m);
    assert.match(RELAY_SRC, /^export const RELAY_ACTION_NAMES = \[/m);
    assert.ok(!RELAY_SRC.includes(String.fromCharCode(92)), 'relay.ts 에 역슬래시가 들어왔다');
    assert.ok(!/^import /m.test(RELAY_SRC), 'relay.ts 가 import 한다(index.ts 와 고리 · vm 이 못 돌린다)');
    const code = RELAY_SRC.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/.*$/gm, '$1');
    assert.ok(!/:\s*(?:any|string|number|boolean|unknown|void)\b|:\s*(?:Promise|Record|Set|Map|Array)\s*</.test(code), 'relay.ts 에 타입 표기');
    assert.ok(!/(^|[^\w$.])db\./m.test(code), 'relay.ts 가 맨 이름 db 를 쓴다 — deps.db 로(api-split ⑤)');
  });

  // ── ⑨ 처리 함수(쓰기 · 관리) — Task 6 ──
  const BODY = '나의 하나님이 그리스도 예수 안에서 영광 가운데 그 풍성한 대로 너희 모든 쓸 것을 채우시리라';
  // 쓰기 세상 — 모임 열림 · 멤버 · run(내 모임 것만) · 칸 4:19 · 본문. o 로 한 칸씩 바꾼다(null 은 없음)
  function writeTables(o) {
    const x = o || {};
    return {
      relay_groups: () => ({ data: x.group === undefined ? { id: GID, closed_at: null } : x.group, error: null }),
      relay_members: () => ({ data: x.member === undefined ? { mid: 1 } : x.member, error: null }),
      relay_runs: (q) => ({ data: x.run === undefined ? (eqv(q, 'group_id') === GID && eqv(q, 'id') === RUN ? { id: RUN, book: 'phil' } : null) : x.run, error: null }),
      relay_cells: () => ({ data: x.cell === undefined ? { ch: 4, vs: 19 } : x.cell, error: null }),
      bible_text: (q) => ({ data: x.text === undefined ? (eqv(q, 'book') === 'phil' && eqv(q, 'ch') === 4 && eqv(q, 'vs') === 19 ? { body: BODY } : null) : x.text, error: null }),
    };
  }

  test('⑨ 열 액션 모두 처리 함수가 있다 · 모르는 이름은 DB 를 읽기 전에 bad-op', async () => {
    for (const name of J(relay().RELAY_ACTION_NAMES)) {
      const { r } = await run(name, { user_id: UID, group: GID }, { door: null });
      assert.deepEqual(r, { ok: false, error: 'closed' }, name + ' — 문이 닫혔는데 closed 가 아니다(처리 함수가 없어 bad-op 로 떨어졌나)');
    }
    const u = await run('relayNope', { user_id: UID });
    assert.deepEqual(u.r, { ok: false, error: 'bad-op' });
    assert.equal(u.calls.length, 0);
  });

  test('⑨ relayClaim · relayWrite — 멤버가 아니면(나감 · 내보내짐 · 없는 모임) rpc 전에 not-member · 닫힌 모임은 closed-group', async () => {
    for (const name of ['relayClaim', 'relayWrite']) {
      const body = { user_id: UID, group: GID, runId: RUN, idx: 1, typed: BODY };
      const a = await run(name, body, { tables: writeTables({ member: null }) });
      assert.deepEqual(a.r, { ok: false, error: 'not-member' }, name);
      assert.ok(!a.calls.some((c) => c.rpc), name + ' — 멤버가 아닌데 rpc 를 불렀다');
      const m = a.calls.find((c) => c.table === 'relay_members');
      assert.deepEqual(m.ops.filter((o) => o[0] !== 'select'), [['eq', 'group_id', GID], ['eq', 'user_id', UID], ['is', 'left_at', null], ['is', 'kicked_at', null]]);
      assert.deepEqual((await run(name, body, { tables: writeTables({ group: null }) })).r, { ok: false, error: 'not-member' }, name + ' 없는 모임');
      assert.deepEqual((await run(name, body, { tables: writeTables({ group: { id: GID, closed_at: '2026-12-01T00:00:00Z' } }) })).r, { ok: false, error: 'closed-group' }, name + ' 닫힌 모임');
      const bad = await run(name, Object.assign({}, body, { group: 'x' }), { tables: writeTables() });
      assert.deepEqual(bad.r, { ok: false, error: 'not-member' }, name + ' 모임 id 꼴');
      assert.ok(!bad.calls.some((c) => c.table === 'relay_groups'), name + ' — 꼴이 틀린 id 로 표를 읽었다');
    }
  });

  test('⑨ relayClaim — relay_claim(모임 · 나 · 3) · body 를 text 로 · idx 차례 · until 은 가장 늦은 시한 · 빈 결과면 finished', async () => {
    const rows = [
      { run_id: RUN, idx: 8, ch: 1, vs: 8, body: '셋째', claimed_until: '2026-12-02T01:30:00Z' },
      { run_id: RUN, idx: 6, ch: 1, vs: 6, body: '첫째', claimed_until: '2026-12-02T01:29:00Z' },
      { run_id: RUN, idx: 7, ch: 1, vs: 7, body: '둘째', claimed_until: '2026-12-02T01:31:00Z' },
    ];
    const { r } = await run('relayClaim', { user_id: UID, group: GID }, { tables: writeTables(), rpcs: { relay_claim: (a) => {
      assert.deepEqual(J(a), { p_group: GID, p_user: UID, p_n: 3 });
      return { data: rows, error: null };
    } } });
    assert.deepEqual(r, { ok: true, runId: RUN, until: '2026-12-02T01:31:00Z', verses: [
      { idx: 6, ch: 1, vs: 6, text: '첫째' }, { idx: 7, ch: 1, vs: 7, text: '둘째' }, { idx: 8, ch: 1, vs: 8, text: '셋째' }] });
    assert.deepEqual((await run('relayClaim', { user_id: UID, group: GID }, { tables: writeTables(), rpcs: { relay_claim: () => ({ data: [], error: null }) } })).r, { ok: false, error: 'finished' });
    // 남은 칸을 모두 다른 분이 맡고 있다(진행 중인 run 은 있다) — finished 가 아니라 빈 verses
    // 진행 중인 run 찾기 — 조건(모임 · finished_at 없음)이 맞을 때만 줄을 주는 가짜 표 · 질의의 거르기 조건도 단언
    const openRun = (q) => ({ data: eqv(q, 'group_id') === GID && q.ops.some((o) => o[0] === 'is' && o[1] === 'finished_at' && o[2] === null) ? { id: RUN } : null, error: null });
    const empty = { relay_claim: () => ({ data: [], error: null }) };
    const none = await run('relayClaim', { user_id: UID, group: GID }, { tables: Object.assign(writeTables(), { relay_runs: openRun }), rpcs: empty });
    assert.deepEqual(none.r, { ok: true, runId: RUN, until: '', verses: [] });
    const rq = none.calls.filter((c) => c.table === 'relay_runs');
    assert.equal(rq.length, 1);
    assert.deepEqual(rq[0].ops.filter((o) => o[0] !== 'select'), [['eq', 'group_id', GID], ['is', 'finished_at', null]], '진행 중인 책 찾기 조건');
    const fin = await run('relayClaim', { user_id: UID, group: GID }, { tables: Object.assign(writeTables(), { relay_runs: (q) => ({ data: null, error: null }) }), rpcs: empty });
    assert.deepEqual(fin.r, { ok: false, error: 'finished' });
    assert.deepEqual(fin.calls.find((c) => c.table === 'relay_runs').ops.filter((o) => o[0] !== 'select'), [['eq', 'group_id', GID], ['is', 'finished_at', null]]);
    await assert.rejects(run('relayClaim', { user_id: UID, group: GID }, { tables: writeTables(), rpcs: { relay_claim: () => ({ data: null, error: { message: 'boom' } }) } }), (e) => String(e && e.message) === 'boom');   // DB 오류는 PostgrestError 꼴(Error 가 아닌 객체)로 던져진다
  });

  test('⑨ relayWrite — 서버가 본문과 견준다 · 띄어쓰기 · 문장부호는 안 본다 · 틀리거나 너무 길면 mismatch(relay_write 를 안 부른다) · typed 는 rpc 에 안 실린다', async () => {
    const rpcs = { relay_write: () => ({ data: { ok: true, finished: false, written: 12, total: 104 }, error: null }) };
    const base = { user_id: UID, group: GID, runId: RUN, idx: 5 };
    const good = await run('relayWrite', Object.assign({}, base, { typed: BODY.split(' ').join('') + '.!' }), { tables: writeTables(), rpcs });
    assert.deepEqual(good.r, { ok: true, finished: false, written: 12, total: 104 });
    const w = good.calls.find((c) => c.rpc === 'relay_write');
    assert.deepEqual(w.args, { p_group: GID, p_run: RUN, p_idx: 5, p_user: UID }, 'relay_write 인자 — typed 가 실렸거나 이름이 다르다');
    assert.ok(!JSON.stringify(good.calls).includes('채우시리라'), '친 글이 DB 부름에 실렸다');
    const runs = good.calls.find((c) => c.table === 'relay_runs');
    assert.deepEqual(runs.ops.filter((o) => o[0] === 'eq'), [['eq', 'id', RUN], ['eq', 'group_id', GID]], 'run 을 모임과 함께 찾지 않는다(남의 모임 run 을 받아 준다)');
    const cells = good.calls.find((c) => c.table === 'relay_cells');
    assert.deepEqual(cells.ops.filter((o) => o[0] === 'eq'), [['eq', 'run_id', RUN], ['eq', 'idx', 5]]);
    for (const typed of ['나의 하나님이', BODY + ' 아멘', '', 'x'.repeat(2001), 5]) {
      const bad = await run('relayWrite', Object.assign({}, base, { typed }), { tables: writeTables(), rpcs });
      assert.deepEqual(bad.r, { ok: false, error: 'mismatch' }, String(typed).slice(0, 20));
      assert.ok(!bad.calls.some((c) => c.rpc), 'mismatch 인데 relay_write 를 불렀다');
    }
    const long = await run('relayWrite', Object.assign({}, base, { typed: 'x'.repeat(2001) }), { tables: writeTables(), rpcs });
    assert.ok(!long.calls.some((c) => c.table === 'bible_text'), '너무 긴 글을 본문과 견주러 갔다');
    assert.deepEqual((await run('relayWrite', Object.assign({}, base, { runId: 'x', typed: BODY }), { tables: writeTables(), rpcs })).r, { ok: false, error: 'no-run' });
    assert.deepEqual((await run('relayWrite', Object.assign({}, base, { typed: BODY }), { tables: writeTables({ run: null }), rpcs })).r, { ok: false, error: 'no-run' });
    for (const idx of [0, -1, 1.5, 'a', null, true, 1e21, 2147483648]) {
      assert.deepEqual((await run('relayWrite', Object.assign({}, base, { idx, typed: BODY }), { tables: writeTables(), rpcs })).r, { ok: false, error: 'no-cell' }, String(idx));
    }
    assert.equal((await run('relayWrite', Object.assign({}, base, { idx: '5', typed: BODY }), { tables: writeTables(), rpcs })).r.ok, true, '문자열 숫자 idx');
    assert.deepEqual((await run('relayWrite', Object.assign({}, base, { typed: BODY }), { tables: writeTables({ cell: null }), rpcs })).r, { ok: false, error: 'no-cell' });
    assert.deepEqual((await run('relayWrite', Object.assign({}, base, { typed: BODY }), { tables: writeTables({ text: null }), rpcs })).r, { ok: false, error: 'no-cell' });
    for (const e of ['no-run', 'no-cell', 'taken', 'finished']) {
      assert.deepEqual((await run('relayWrite', Object.assign({}, base, { typed: BODY }), { tables: writeTables(), rpcs: { relay_write: () => ({ data: { ok: false, error: e }, error: null }) } })).r, { ok: false, error: e });
    }
    const fin = await run('relayWrite', Object.assign({}, base, { typed: BODY }), { tables: writeTables(), rpcs: { relay_write: () => ({ data: { ok: true, finished: true, written: 104, total: 104 }, error: null }) } });
    assert.deepEqual(fin.r, { ok: true, finished: true, written: 104, total: 104 });
  });

  test('⑨ relayNext — 책 꼴 검사 · relay_next 답 그대로 · raise relay-active 는 active · relay-no-text 는 book', async () => {
    const ok = await run('relayNext', { user_id: UID, group: GID, book: 'jonah' }, { rpcs: { relay_next: (a) => {
      assert.deepEqual(J(a), { p_group: GID, p_user: UID, p_book: 'jonah' });
      return { data: { ok: true, run_id: RUN }, error: null };
    } } });
    assert.deepEqual(ok.r, { ok: true, runId: RUN });
    assert.equal((await run('relayNext', { user_id: UID, group: GID, book: '1john' }, { rpcs: { relay_next: () => ({ data: { ok: true, run_id: RUN }, error: null }) } })).r.ok, true);
    for (const book of ['', 'Jonah', 'jo nah', 'x'.repeat(21), null]) {
      assert.deepEqual((await run('relayNext', { user_id: UID, group: GID, book })).r, { ok: false, error: 'book' }, String(book));
    }
    assert.deepEqual((await run('relayNext', { user_id: UID, group: 'x', book: 'jonah' })).r, { ok: false, error: 'not-member' });
    for (const e of ['not-member', 'active', 'book']) {
      assert.deepEqual((await run('relayNext', { user_id: UID, group: GID, book: 'jonah' }, { rpcs: { relay_next: () => ({ data: { ok: false, error: e }, error: null }) } })).r, { ok: false, error: e });
    }
    assert.deepEqual((await run('relayNext', { user_id: UID, group: GID, book: 'jonah' }, { rpcs: { relay_next: () => ({ data: null, error: { message: 'relay-active' } }) } })).r, { ok: false, error: 'active' });
    assert.deepEqual((await run('relayNext', { user_id: UID, group: GID, book: 'jonah' }, { rpcs: { relay_next: () => ({ data: null, error: { message: 'relay-no-text' } }) } })).r, { ok: false, error: 'book' });
    await assert.rejects(run('relayNext', { user_id: UID, group: GID, book: 'jonah' }, { rpcs: { relay_next: () => ({ data: null, error: { message: 'boom' } }) } }), (e) => String(e && e.message) === 'boom');   // DB 오류는 PostgrestError 꼴(Error 가 아닌 객체)로 던져진다
  });

  test('⑨ relayManage — op 넷 · rename 은 relayName · kick 은 mid 숫자 · recode 는 새 코드(code-taken 이면 다시) · 모임지기 검사는 SQL', async () => {
    const seen = [];
    const rp = (res) => ({ relay_manage: (a, n) => { seen.push(J(a)); return typeof res === 'function' ? res(n) : res; } });
    const OK = { data: { ok: true }, error: null };
    assert.deepEqual((await run('relayManage', { user_id: UID, group: GID, op: 'rename', name: ' 새  이름 ' }, { rpcs: rp(OK) })).r, { ok: true });
    assert.deepEqual(seen.pop(), { p_group: GID, p_user: UID, p_op: 'rename', p_name: '새 이름', p_mid: null, p_code: null });
    assert.deepEqual((await run('relayManage', { user_id: UID, group: GID, op: 'kick', mid: '7' }, { rpcs: rp(OK) })).r, { ok: true });
    assert.deepEqual(seen.pop(), { p_group: GID, p_user: UID, p_op: 'kick', p_name: null, p_mid: 7, p_code: null });
    assert.deepEqual((await run('relayManage', { user_id: UID, group: GID, op: 'close' }, { rpcs: rp(OK) })).r, { ok: true });
    assert.deepEqual(seen.pop(), { p_group: GID, p_user: UID, p_op: 'close', p_name: null, p_mid: null, p_code: null });
    seen.length = 0;
    const rc = await run('relayManage', { user_id: UID, group: GID, op: 'recode' }, { rpcs: rp((n) => (n < 2 ? { data: { ok: false, error: 'code-taken' }, error: null } : OK)) });
    assert.equal(seen.length, 2, '부딪힌 한 번 + 된 한 번');
    assert.notEqual(seen[0].p_code, seen[1].p_code, '다시 할 때 같은 코드');
    assert.equal(seen[1].p_code.length, 8);
    assert.deepEqual(rc.r, { ok: true, code: relay().relayCodeShow(seen[1].p_code) });
    seen.length = 0;
    const many = await run('relayManage', { user_id: UID, group: GID, op: 'recode' }, { rpcs: rp({ data: { ok: false, error: 'code-taken' }, error: null }) });
    assert.deepEqual(many.r, { ok: false, error: 'code-taken' });
    assert.equal(seen.length, 4);
    assert.deepEqual((await run('relayManage', { user_id: UID, group: GID, op: 'delete' })).r, { ok: false, error: 'bad-op' });
    assert.deepEqual((await run('relayManage', { user_id: UID, group: GID, op: 'rename', name: '' })).r, { ok: false, error: 'bad-name' });
    for (const mid of ['abc', 0, -3, 1.5, null, '']) {
      assert.deepEqual((await run('relayManage', { user_id: UID, group: GID, op: 'kick', mid })).r, { ok: false, error: 'no-member' }, String(mid));
    }
    assert.deepEqual((await run('relayManage', { user_id: UID, group: 'x', op: 'close' })).r, { ok: false, error: 'not-owner' });
    for (const e of ['not-owner', 'no-member', 'self']) {
      assert.deepEqual((await run('relayManage', { user_id: UID, group: GID, op: 'kick', mid: 3 }, { rpcs: rp({ data: { ok: false, error: e }, error: null }) })).r, { ok: false, error: e });
    }
  });

  // ── ⑨ 자리 — Task 6 이 이 줄 바로 위에 더한다 ──
}
