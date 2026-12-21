// 📿 나의 기도제목 2027 — 서버 순수 규칙 · 처리 함수 · index.ts 이음(2026-12-21 · docs/superpowers/specs/2026-12-21-prayer-topics-2027-design.md)
//
//   node --test tests/pt-api.test.cjs
//
// ⚠️ 꾸러미를 쓰지 않는다(node:test·node:assert·node:fs·node:path·node:vm 뿐) — tools/preflight.py 가 배포 앞 그물에 건다.
//
// 무엇을 지키나
//   ① ptGate — "on" 모두 · "test" 시험 참여자만 · 그 밖은 닫힘
//   ② ptTitle — NFC · 빈칸 정리 · 줄바꿈은 빈칸 · 60자(코드 포인트) · 글자가 아니면 ""
//   ③ ptNote — 없음은 "" · 글자가 아니면 null · 줄 끝 · 탭 · 제어 글자 · 줄바꿈은 둘까지 · 길이
//   ④ ptRow — 고른 칸만 · user_id 같은 칸을 옮기지 않는다 · 7칸
//   ⑤ 파일 꼴 — 역슬래시 없음 · import 없음 · 타입 없는 JS · 이름 열 · SQL 숫자와 PT_LIMITS
//   ⑥ 앞단 차례 — user_id → 문 → 계정 → 보호자 → 확인 번호(처리 함수 · T4)
//   ⑦ 처리 — 목록 · 등록 · 고치기 · 오늘 체크 · 응답 · 다시 기도 중 · 지우기 · 개수 제한(T4)
//   ⑧ 본인만 — 남의 번호는 not-found · 어떤 응답에도 user_id 가 없다(T4)
//   ⑨ index.ts 이음 — import · case 넷 · PT_DEPS · 공개 설정 키 · 열람 기록 값(T5)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const DIR = path.resolve(__dirname, '..', 'supabase', 'functions', 'api');
const SRC = fs.readFileSync(path.join(DIR, 'pray-topics.ts'), 'utf8').replace(/\r\n/g, '\n');
const INDEX = fs.readFileSync(path.join(DIR, 'index.ts'), 'utf8').replace(/\r\n/g, '\n');
const SQLC = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'prayer_topics.sql'), 'utf8').replace(/\r\n/g, '\n')
  .split('\n').map((l) => l.replace(/--.*$/, '')).join('\n');
const S = SRC.indexOf('// ── 나의 기도제목 — 순수 함수 (여기부터) ──');
const E = SRC.indexOf('// ── 나의 기도제목 — 순수 함수 (여기까지) ──');
assert.ok(S >= 0 && E > S, 'pray-topics.ts 에서 순수 구간 표식을 못 찾았다');
const J = (x) => JSON.parse(JSON.stringify(x));   // vm 쪽 객체 → 이쪽 객체
const P = vm.runInContext(SRC.slice(S, E).replace(/^export /gm, '') + '\n;({ PT_CONFIG_KEY, PT_LIMITS, ptGate, ptTitle, ptNote, ptRow })', vm.createContext({}));
// 처리 함수까지 쓰는 시험은 파일 통째로(줄 머리 export 만 뗀다)
const F = vm.runInContext(SRC.replace(/^export /gm, '') + '\n;({ ptAction, PT_ACTION_NAMES })', vm.createContext({}));

test('① ptGate — "on" 모두 · "test" 시험 참여자만 · 그 밖은 닫힘', () => {
  assert.equal(P.ptGate('on', false), true);
  assert.equal(P.ptGate('test', true), true);
  assert.equal(P.ptGate('test', false), false);
  assert.equal(P.ptGate('test', undefined), false);
  for (const v of [undefined, null, '', 'true', true, 'ON', 'open', 1, {}]) assert.equal(P.ptGate(v, true), false, JSON.stringify(v) + ' 는 닫힘');
});

test('② ptTitle — NFC · 빈칸 정리 · 줄바꿈은 빈칸 · 60자 · 글자가 아니면 ""', () => {
  assert.equal(P.ptTitle('  가정이   건강하게  '), '가정이 건강하게');
  assert.equal(P.ptTitle('첫째\n둘째\t셋째'), '첫째 둘째 셋째', '줄바꿈 · 탭은 빈칸 하나');
  const IDEO = String.fromCharCode(0x3000), NBSP = String.fromCharCode(0xa0);   // 전각 빈칸 · 줄바꿈 없는 빈칸 — 글자 이스케이프를 파일에 쓰지 않는다(Write 도구가 진짜 글자로 풀어 쓴다)
  assert.equal(P.ptTitle(IDEO + '전각' + NBSP + '빈칸' + IDEO), '전각 빈칸');
  assert.equal(P.ptTitle('가'.normalize('NFD')), '가', 'NFD 자모는 NFC 로 모은다');
  assert.equal(P.ptTitle(''), '');
  assert.equal(P.ptTitle('   '), '');
  assert.equal(P.ptTitle(null), '');
  assert.equal(P.ptTitle(12345), '');
  assert.equal(P.ptTitle('가'.repeat(60)), '가'.repeat(60), '60자는 된다');
  assert.equal(P.ptTitle('가'.repeat(61)), '', '61자는 안 된다');
  assert.equal(P.ptTitle('🙏'.repeat(60)), '🙏'.repeat(60), '이모지 하나 = 한 글자(코드 포인트 · DB char_length 와 같다)');
  assert.equal(P.ptTitle('🙏'.repeat(61)), '');
});

test('③ ptNote — 없음은 "" · 글자가 아니면 null · 줄 끝 · 탭 · 제어 글자 · 줄바꿈은 둘까지 · 길이', () => {
  assert.equal(P.ptNote(undefined, 500), '');
  assert.equal(P.ptNote(null, 500), '');
  assert.equal(P.ptNote(5, 500), null);
  assert.equal(P.ptNote({}, 500), null);
  assert.equal(P.ptNote('', 500), '');
  assert.equal(P.ptNote('  메모  ', 500), '메모');
  assert.equal(P.ptNote('가\r\n나\r다', 500), '가\n나\n다', 'CRLF · CR 은 줄바꿈 하나');
  assert.equal(P.ptNote('가\t나', 500), '가 나', '탭은 빈칸');
  assert.equal(P.ptNote('가' + String.fromCharCode(0) + '나' + String.fromCharCode(7) + '다', 500), '가나다', '그 밖의 제어 글자(NUL · 벨)는 버린다');
  assert.equal(P.ptNote('가\n\n\n\n\n나', 500), '가\n\n나', '줄바꿈이 셋 이상 이어지면 둘로(빈 줄 하나까지)');
  assert.equal(P.ptNote('가'.repeat(500), 500), '가'.repeat(500));
  assert.equal(P.ptNote('가'.repeat(501), 500), null);
  assert.equal(P.ptNote('가'.repeat(201), 200), null, '하루 메모는 200');
});

test('④ ptRow — 고른 칸만 · 7칸 · 응답받음일 때만 응답 칸', () => {
  const r = J(P.ptRow({ id: 'a', title: 't', note: 'n', status: 'praying', answeredAt: '2027-01-05', answerNote: 'x', days: 3, week: [true, false], todayDone: true, todayNote: 'm', user_id: 'SECRET', extra: 1 }));
  assert.deepEqual(Object.keys(r).sort(), ['answerNote', 'answeredAt', 'days', 'id', 'note', 'status', 'title', 'todayDone', 'todayNote', 'week']);
  assert.equal(r.answeredAt, null, '기도 중이면 응답 날짜 칸은 비운다');
  assert.equal(r.answerNote, '');
  assert.deepEqual(r.week, [true, false, false, false, false, false, false], '7칸으로 채운다');
  assert.ok(!JSON.stringify(r).includes('SECRET'), 'user_id 가 새지 않는다');
  const a = J(P.ptRow({ id: 'b', title: 't', status: 'answered', answeredAt: '2027-01-05T00:00:00Z', answerNote: '감사', days: 2, week: [false, false, false, false, false, false, true, true] }));
  assert.equal(a.status, 'answered');
  assert.equal(a.answeredAt, '2027-01-05');
  assert.equal(a.answerNote, '감사');
  assert.deepEqual(a.week, [false, false, false, false, false, false, true], '일곱 칸까지만');
  assert.deepEqual(J(P.ptRow(null)).week, [false, false, false, false, false, false, false]);
  assert.equal(J(P.ptRow({ days: -1 })).days, 0);
  assert.equal(J(P.ptRow({ days: '3' })).days, 0, '숫자가 아니면 0');
});

test('⑤ 파일 꼴 — 역슬래시 없음 · import 없음 · 타입 없는 JS · 이름 열 · SQL 숫자와 같다', () => {
  assert.equal(SRC.indexOf(String.fromCharCode(92)), -1, 'pray-topics.ts 에 역슬래시가 있다 — 글자 코드로 바꿀 것');
  assert.doesNotMatch(SRC, /^import /m, 'import 하지 않는다 — 도우미는 PT_DEPS 로');
  assert.doesNotThrow(() => new vm.Script(SRC.replace(/^export /gm, '')), '파일 전체가 타입 표기 없는 JS 로 읽혀야 한다');
  assert.doesNotMatch(SRC.replace(/\/\/.*$/gm, ''), /(^|[^.\w])db\./m, '맨 이름 db 를 쓰지 않는다 — deps.db');
  assert.equal(P.PT_CONFIG_KEY, 'prayerTopicsOpen');
  // 숫자 — SQL(prayer_topics.sql)이 지키고 여기는 말 · 입력 검사에만 쓴다. 같아야 한다.
  assert.deepEqual(J(P.PT_LIMITS), { active: 20, total: 300, title: 60, note: 500, answerNote: 300, dayNote: 200 });
  assert.match(SQLC, /if n >= 20 then raise exception 'prayer-limit'; end if;/);
  assert.match(SQLC, /if n >= 300 then raise exception 'prayer-limit-total'; end if;/);
  assert.match(SQLC, /char_length\(title\) between 1 and 60/);
  assert.match(SQLC, /char_length\(note\) <= 500/);
  assert.match(SQLC, /char_length\(answer_note\) <= 300/);
  assert.match(SQLC, /char_length\(note\) <= 200/);
});
// ── 가짜 db — 처리 함수가 쓰는 만큼만. DB 트리거(활성 20 · 전체 300)도 같은 말로 흉내 낸다 ──
//   st = { cfg, cfgError, today, pin, child, testers, users, topics, days, upserts, calls }
const UID = '11111111-1111-4111-8111-111111111111';
const UID2 = '22222222-2222-4222-8222-222222222222';
const STORE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const storeUid = (v) => { const s = String(v == null ? '' : v).trim().toLowerCase(); return STORE_UUID.test(s) ? s : ''; };   // index.ts storeUid 와 같다
function mkSt(extra) {
  const row = (id) => ({ id, type: '교구', bu: '', grade: '', guardian_ok_at: null });
  return Object.assign({
    cfg: 'on', cfgError: false, today: '2027-01-10', pin: null, child: false, testers: [],
    users: { [UID]: row(UID), [UID2]: row(UID2) },
    topics: [], days: [], seq: 0, upserts: [], calls: [],
  }, extra || {});
}
function mkDeps(st, over) {
  const active = (u) => st.topics.filter((t) => t.user_id === u && t.status === 'praying').length;
  const total = (u) => st.topics.filter((t) => t.user_id === u).length;
  const run = (f) => {
    st.calls.push(f.table + '.' + f.op);
    if (f.table === 'app_config') {
      assert.equal(f.eq.key, 'prayerTopicsOpen', '문 키');
      return st.cfgError ? { data: null, error: { message: 'boom' } } : { data: st.cfg === undefined ? null : { value: st.cfg }, error: null };
    }
    if (f.table === 'users') { const u = st.users[f.eq.id]; return { data: u ? J(u) : null, error: null }; }
    if (f.table === 'prayer_topics') {
      if (f.op === 'select') { const t = st.topics.find((x) => x.id === f.eq.id && x.user_id === f.eq.user_id); return { data: t ? { id: t.id, status: t.status } : null, error: null }; }
      if (f.op === 'insert') {
        const r = f.row;
        if (total(r.user_id) >= 300) return { data: null, error: { message: 'prayer-limit-total' } };
        if (active(r.user_id) >= 20) return { data: null, error: { message: 'prayer-limit' } };
        st.topics.push({ id: '00000000-0000-4000-8000-' + String(++st.seq).padStart(12, '0'), user_id: r.user_id, title: r.title, note: r.note, status: 'praying', answered_at: null, answer_note: '' });
        return { data: null, error: null };
      }
      if (f.op === 'update') {
        const t = st.topics.find((x) => x.id === f.eq.id && x.user_id === f.eq.user_id);
        if (!t) return { data: null, error: null };
        if (f.patch.status === 'praying' && t.status !== 'praying' && active(t.user_id) >= 20) return { data: null, error: { message: 'prayer-limit' } };
        Object.assign(t, J(f.patch));
        return { data: null, error: null };
      }
      if (f.op === 'delete') {
        const i = st.topics.findIndex((x) => x.id === f.eq.id && x.user_id === f.eq.user_id);
        if (i >= 0) { const id = st.topics[i].id; st.topics.splice(i, 1); st.days = st.days.filter((d) => d.topic_id !== id); }   // cascade
        return { data: null, error: null };
      }
    }
    if (f.table === 'prayer_days') {
      if (f.op === 'upsert') {
        st.upserts.push({ row: J(f.row), opts: J(f.opts || {}) });
        if (!st.topics.some((t) => t.id === f.row.topic_id)) return { data: null, error: { code: '23503', message: 'fk' } };
        const i = st.days.findIndex((d) => d.topic_id === f.row.topic_id && d.day === f.row.day);
        if (i < 0) st.days.push(J(f.row)); else if (!(f.opts && f.opts.ignoreDuplicates === true)) st.days[i] = J(f.row);
        return { data: null, error: null };
      }
      if (f.op === 'delete') {
        st.days = st.days.filter((d) => !(d.topic_id === f.eq.topic_id && d.user_id === f.eq.user_id && d.day === f.eq.day));
        return { data: null, error: null };
      }
    }
    throw new Error('가짜 db 가 모르는 질의: ' + JSON.stringify(f));
  };
  const from = (table) => {
    const f = { table, op: 'select', eq: {} };
    const q = {
      select() { return q; },
      insert(row) { f.op = 'insert'; f.row = row; return q; },
      update(patch) { f.op = 'update'; f.patch = patch; return q; },
      upsert(row, opts) { f.op = 'upsert'; f.row = row; f.opts = opts; return q; },
      delete() { f.op = 'delete'; return q; },
      eq(c, v) { f.eq[c] = v; return q; },
      maybeSingle() { return Promise.resolve(run(f)); },
      then(res, rej) { return Promise.resolve(run(f)).then(res, rej); },
    };
    return q;
  };
  const rpc = async (name, args) => {
    st.calls.push('rpc.' + name);
    if (name !== 'prayer_list') throw new Error('가짜 db 가 모르는 rpc: ' + name);
    const base = Date.parse(args.p_today + 'T00:00:00Z');
    const dayStr = (k) => new Date(base - k * 86400000).toISOString().slice(0, 10);
    const rows = st.topics.filter((t) => t.user_id === args.p_user).slice().reverse().map((t) => {   // 새것 먼저 — SQL 의 created_at desc
      const mine = st.days.filter((x) => x.topic_id === t.id);
      const td = mine.find((x) => x.day === args.p_today);
      return { id: t.id, title: t.title, note: t.note, status: t.status, answeredAt: t.answered_at, answerNote: t.answer_note,
        days: mine.length, week: [6, 5, 4, 3, 2, 1, 0].map((k) => mine.some((x) => x.day === dayStr(k))), todayDone: !!td, todayNote: td ? td.note : '' };
    });
    return { data: J(rows), error: null };
  };
  return Object.assign({ db: { from, rpc }, storeUid, needsGuardian: () => st.child, ministryIsTester: async (u) => st.testers.includes(u), lifeError: async () => st.pin, kstToday: () => st.today }, over || {});
}
const as = (uid, d) => (name, body) => F.ptAction(name, Object.assign({ user_id: uid }, body), d);

test('⑥ 앞단 차례 — user_id → 문 → 계정 → 보호자 → 확인 번호', async () => {
  assert.deepEqual(J(F.PT_ACTION_NAMES), ['ptList', 'ptSave', 'ptDelete', 'ptDay']);
  let st = mkSt();
  assert.deepEqual(J(await F.ptAction('ptList', {}, mkDeps(st))), { ok: false, error: 'no-user' }, 'user_id 없음');
  assert.deepEqual(J(await F.ptAction('ptList', { user_id: 'x' }, mkDeps(st))), { ok: false, error: 'no-user' }, 'user_id 꼴이 틀림');
  assert.deepEqual(J(await F.ptAction('ptNope', { user_id: UID }, mkDeps(st))), { ok: false, error: 'bad-op' }, '모르는 액션');
  assert.deepEqual(st.calls, [], 'no-user · 모르는 액션은 db 를 읽기 전에 돌려준다');
  const run = (s, over) => as(UID, mkDeps(s, over))('ptList', {});
  for (const cfg of [undefined, '', 'true', true, 'off', 'ON']) {
    st = mkSt({ cfg });
    assert.deepEqual(J(await run(st)), { ok: false, error: 'closed' }, JSON.stringify(cfg) + ' → closed');
  }
  assert.equal((await run(mkSt({ cfgError: true }))).error, 'closed', '문을 못 읽으면 닫힘');
  assert.equal((await run(mkSt({ cfg: 'test' }))).error, 'closed', '시험 참여자가 아니면 닫힘');
  assert.equal((await run(mkSt({ cfg: 'test', testers: [UID] }))).ok, true, '시험 참여자는 열림');
  assert.equal((await run(mkSt({ cfg: 'test', testers: [UID] }), { ministryIsTester: async () => { throw new Error('x'); } })).error, 'closed', '시험 참여자 확인이 실패하면 닫힘');
  assert.equal((await run(mkSt({ users: {} }))).error, 'no-user', '계정이 없음');
  assert.equal((await run(mkSt({ child: true }))).error, 'guardian', '보호자 확인 전');
  const okChild = { [UID]: { id: UID, type: '교회학교', bu: '유년부', grade: '1', guardian_ok_at: '2026-12-01T00:00:00Z' } };
  assert.equal((await run(mkSt({ child: true, users: okChild }))).ok, true, '확인을 마친 어린 부서는 열림');
  assert.equal((await run(mkSt({ pin: 'pin-needed' }))).error, 'pin-needed');
  assert.equal((await run(mkSt({ pin: 'pin-locked' }))).error, 'pin-locked');
  assert.equal((await run(mkSt({ cfg: '', pin: 'pin-needed' }))).error, 'closed', '문이 닫히면 확인 번호를 묻지 않는다(닫힘이 먼저)');
});

test('⑦ 처리 — 목록 · 등록 · 고치기 · 오늘 체크 · 응답 · 다시 기도 중 · 지우기', async () => {
  const st = mkSt();
  const act = as(UID, mkDeps(st));
  let r = J(await act('ptList', {}));
  assert.equal(r.ok, true);
  assert.equal(r.today, '2027-01-10');
  assert.deepEqual(r.topics, []);
  assert.deepEqual(r.limits, { active: 20, total: 300 });
  // 등록
  r = J(await act('ptSave', { op: 'add', title: '  가정이   건강하게 ', note: '메모\r\n둘째 줄' }));
  assert.equal(r.ok, true);
  assert.equal(r.topics.length, 1);
  const t = r.topics[0];
  assert.equal(t.title, '가정이 건강하게');
  assert.equal(t.note, '메모\n둘째 줄');
  assert.equal(t.status, 'praying');
  assert.equal(t.days, 0);
  assert.equal(t.todayDone, false);
  assert.equal(st.topics[0].user_id, UID);
  assert.deepEqual(J(await act('ptSave', { op: 'add', title: '   ' })), { ok: false, error: 'bad-title' });
  assert.deepEqual(J(await act('ptSave', { op: 'add', title: '가'.repeat(61) })), { ok: false, error: 'bad-title' });
  assert.deepEqual(J(await act('ptSave', { op: 'add', title: '제목', note: 7 })), { ok: false, error: 'bad-note' });
  assert.deepEqual(J(await act('ptSave', { op: 'add', title: '제목', note: '가'.repeat(501) })), { ok: false, error: 'bad-note' });
  assert.deepEqual(J(await act('ptSave', { op: 'zzz' })), { ok: false, error: 'bad-op' });
  assert.equal(st.topics.length, 1, '거절된 것은 들어가지 않는다');
  // 고치기 — 안 준 칸은 그대로
  r = J(await act('ptSave', { op: 'edit', id: t.id, title: '고친 제목' }));
  assert.equal(r.topics[0].title, '고친 제목');
  assert.equal(r.topics[0].note, '메모\n둘째 줄');
  r = J(await act('ptSave', { op: 'edit', id: t.id, note: '' }));
  assert.equal(r.topics[0].note, '', '빈 메모로 고칠 수 있다');
  assert.deepEqual(J(await act('ptSave', { op: 'edit', id: t.id, title: '' })), { ok: false, error: 'bad-title' });
  // 오늘 체크 — 하루 한 줄 · 메모
  r = J(await act('ptDay', { id: t.id, on: true }));
  assert.equal(r.topics[0].todayDone, true);
  assert.equal(r.topics[0].days, 1);
  assert.equal(r.topics[0].week[6], true, '맨 오른쪽 = 오늘');
  r = J(await act('ptDay', { id: t.id, on: true }));
  assert.equal(r.topics[0].days, 1, '두 번 눌러도 하루 한 줄');
  assert.equal(st.days.length, 1);
  r = J(await act('ptDay', { id: t.id, on: true, note: '오늘 메모' }));
  assert.equal(r.topics[0].todayNote, '오늘 메모');
  r = J(await act('ptDay', { id: t.id, on: true }));
  assert.equal(r.topics[0].todayNote, '오늘 메모', '메모를 안 주면 있는 메모는 그대로');
  r = J(await act('ptDay', { id: t.id, on: true, note: '' }));
  assert.equal(r.topics[0].todayNote, '', '빈 메모를 주면 지운다');
  assert.deepEqual(J(await act('ptDay', { id: t.id, on: true, note: '가'.repeat(201) })), { ok: false, error: 'bad-note' });
  assert.deepEqual(J(await act('ptDay', { id: t.id, on: 'yes' })), { ok: false, error: 'bad-op' });
  assert.ok(st.upserts.length >= 4 && st.upserts.every((u) => u.row.day === '2027-01-10'), '서버 오늘(KST)만 쓴다');
  r = J(await act('ptDay', { id: t.id, on: false }));
  assert.equal(r.topics[0].todayDone, false);
  assert.equal(r.topics[0].days, 0);
  assert.equal(st.days.length, 0);
  assert.equal(J(await act('ptDay', { id: t.id, on: false })).ok, true, '이미 꺼진 것을 또 꺼도 ok');
  // 응답
  await act('ptDay', { id: t.id, on: true });
  r = J(await act('ptSave', { op: 'answer', id: t.id, answerNote: '  감사해요 ' }));
  assert.equal(r.topics[0].status, 'answered');
  assert.equal(r.topics[0].answeredAt, '2027-01-10');
  assert.equal(r.topics[0].answerNote, '감사해요');
  assert.deepEqual(J(await act('ptDay', { id: t.id, on: true })), { ok: false, error: 'not-praying' }, '응답받은 줄에는 오늘 체크가 안 된다');
  r = J(await act('ptSave', { op: 'answer', id: t.id, answerNote: '다른 글' }));
  assert.equal(r.topics[0].answerNote, '감사해요', '두 번 눌림 · 두 기기 — 처음 것이 남는다');
  // 다시 기도 중 — 응답 날짜 · 감사 메모는 지워지고 기도한 날은 남는다
  r = J(await act('ptSave', { op: 'reopen', id: t.id }));
  assert.equal(r.topics[0].status, 'praying');
  assert.equal(r.topics[0].answeredAt, null);
  assert.equal(r.topics[0].answerNote, '');
  assert.equal(r.topics[0].days, 1);
  // 지우기 — 기도한 날도 함께
  r = J(await act('ptDelete', { id: t.id }));
  assert.deepEqual(r.topics, []);
  assert.equal(st.days.length, 0, '기도한 날도 함께 지워진다');
  assert.deepEqual(J(await act('ptDelete', { id: t.id })), { ok: false, error: 'not-found' });
  assert.deepEqual(J(await act('ptSave', { op: 'edit', id: 'zzz', title: 'x' })), { ok: false, error: 'not-found' }, '꼴이 틀린 번호');
});

test('⑦ 개수 제한 — 활성 20 · 응답받으면 한 칸이 빈다 · 다시 기도 중도 20 을 못 넘긴다 · 전체 300', async () => {
  const st = mkSt();
  const act = as(UID, mkDeps(st));
  let r;
  for (let i = 1; i <= 20; i++) r = J(await act('ptSave', { op: 'add', title: '제목 ' + i }));
  assert.equal(r.topics.length, 20);
  assert.deepEqual(J(await act('ptSave', { op: 'add', title: '스물한째' })), { ok: false, error: 'limit' });
  const first = r.topics[19];   // 가장 먼저 만든 것(새것 먼저 정렬이라 맨 끝)
  assert.equal(first.title, '제목 1');
  await act('ptSave', { op: 'answer', id: first.id });
  assert.equal(J(await act('ptSave', { op: 'add', title: '스물한째' })).ok, true, '응답받아 한 칸이 비었다');
  assert.deepEqual(J(await act('ptSave', { op: 'reopen', id: first.id })), { ok: false, error: 'limit' }, '다시 기도 중으로도 20 을 못 넘긴다');
  const st2 = mkSt();
  for (let i = 0; i < 300; i++) st2.topics.push({ id: '10000000-0000-4000-8000-' + String(i).padStart(12, '0'), user_id: UID, title: 'x', note: '', status: 'answered', answered_at: '2027-01-01', answer_note: '' });
  assert.deepEqual(J(await as(UID, mkDeps(st2))('ptSave', { op: 'add', title: '301' })), { ok: false, error: 'limit-total' }, '전체 상한이 먼저');
});

test('⑧ 본인만 — 남의 번호는 not-found(고치기 · 응답 · 지우기 · 오늘 체크 모두) · 어떤 응답에도 user_id 가 없다', async () => {
  const st = mkSt();
  const d = mkDeps(st);
  const mine = as(UID, d), other = as(UID2, d);
  const a = J(await mine('ptSave', { op: 'add', title: '내 것' })).topics[0];
  const seen = J(await other('ptList', {}));
  assert.deepEqual(seen.topics, [], '남은 내 목록을 못 본다');
  const tries = [['ptSave', { op: 'edit', id: a.id, title: '훔침' }], ['ptSave', { op: 'answer', id: a.id }], ['ptSave', { op: 'reopen', id: a.id }],
    ['ptDelete', { id: a.id }], ['ptDay', { id: a.id, on: true }], ['ptDay', { id: a.id, on: false }]];
  for (const [name, body] of tries) assert.deepEqual(J(await other(name, body)), { ok: false, error: 'not-found' }, name + ' ' + JSON.stringify(body));
  assert.equal(st.topics.length, 1);
  assert.equal(st.topics[0].title, '내 것');
  assert.equal(st.topics[0].status, 'praying');
  assert.equal(st.days.length, 0);
  const all = [seen, J(await mine('ptList', {})), J(await mine('ptDay', { id: a.id, on: true })), J(await mine('ptSave', { op: 'answer', id: a.id })), J(await other('ptDelete', { id: a.id }))].map((x) => JSON.stringify(x));
  for (const s of all) {
    assert.ok(!s.includes(UID) && !s.includes(UID2), '계정 번호가 응답에 있다: ' + s);
    assert.ok(!s.includes('user_id'), 'user_id 칸이 응답에 있다: ' + s);
  }
});

test('⑨ index.ts 이음 — import · case 넷(한 줄에 하나) · PT_DEPS · 공개 설정 키 · 열람 기록 값 · 스모크 목록', () => {
  assert.match(INDEX, /^import \{ ptAction \} from "\.\/pray-topics\.ts";/m);
  const names = J(F.PT_ACTION_NAMES);
  for (const n of names) assert.match(INDEX, new RegExp('^\\s*case "' + n + '":\\s*$', 'm'), n + ' 는 한 줄에 case 하나(deploy-fn 가드가 줄 머리의 case 만 센다)');
  const i0 = INDEX.indexOf('case "' + names[0] + '":');
  assert.ok(i0 > 0, 'case "ptList": 를 못 찾았다');
  assert.match(INDEX.slice(i0), /return json\(await ptAction\(body\.action, body, PT_DEPS\)\);/);
  assert.match(INDEX, /const PT_DEPS = \{ db, storeUid, needsGuardian, ministryIsTester, lifeError, kstToday: \(\) => kstDay\(new Date\(\)\.toISOString\(\)\) \};/);
  const pub = /const PUBLIC_CONFIG_KEYS = new Set\(\[([^\]]*)\]\);/.exec(INDEX);
  assert.ok(pub && pub[1].includes('"prayerTopicsOpen"'), 'PUBLIC_CONFIG_KEYS 에 prayerTopicsOpen 이 없다 — 앱이 문을 못 읽는다');
  const feats = INDEX.slice(INDEX.indexOf('const FEATURES = new Set(['), INDEX.indexOf(']);', INDEX.indexOf('const FEATURES = new Set([')));
  assert.ok(feats.includes('"pray-topics"'), 'FEATURES 에 pray-topics 가 없다 — 앱의 logFeature 가 조용히 버려진다');
  const smoke = fs.readFileSync(path.join(__dirname, '..', 'tests', 'feature-log-smoke.sh'), 'utf8');
  assert.match(smoke, /^for F in [^;]*\bpray-topics\b[^;]*; do/m, 'feature-log-smoke.sh 목록에 pray-topics');
});
