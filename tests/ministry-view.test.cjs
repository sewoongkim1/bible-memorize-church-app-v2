// 📋 2027년 사역신청 현황(2026-11-30 · docs/superpowers/specs/2026-11-30-ministry-2027-view-design.md) — 서버 순수 규칙 · index.ts 배선
//
//   node --test tests/ministry-view.test.cjs
//
// ⚠️ 꾸러미를 쓰지 않는다(node:test·node:assert·node:fs·node:path·node:vm 뿐) — tools/preflight.py 가 배포 앞 그물에 건다.
//
// 무엇을 지키나
//   ① viewGate — 문 세 값(빈 값 닫힘 · "test" 🧪 시험 참여자 · "on" 모두 · 문자열 "true" 는 닫힘)
//   ② viewWho · viewGu — 소속 다듬기(앱 ministryWhoShort 와 같은 규칙)
//   ③ viewRow — 허용 칸만(user_id · 연락처 · 직분 · 신청일 · 메모가 새지 않는다) · 취소·미채택은 뺀다 · mine
//   ④ viewRows — 상한(VIEW_ROW_MAX) 에서 자르고 알린다
//   ⑤ viewTeams — 필요 인원(capacity_note)을 싣지 않는다
//   ⑥ index.ts 배선 — case · 공개 설정 키 · 처리 함수가 user_id 를 싣지 않는다
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const DIR = path.resolve(__dirname, '..', 'supabase', 'functions', 'api');
const SRC = fs.readFileSync(path.join(DIR, 'ministry-view.ts'), 'utf8').replace(/\r\n/g, '\n');
const S = SRC.indexOf('// ── 사역신청 현황 — 순수 함수 (여기부터) ──');
const E = SRC.indexOf('// ── 사역신청 현황 — 순수 함수 (여기까지) ──');
assert.ok(S >= 0 && E > S, 'ministry-view.ts 에서 순수 구간 표식을 못 찾았다');
const pure = SRC.slice(S, E).replace(/^export /gm, '');
const P = vm.runInContext(pure + '\n;({ VIEW_YEAR, VIEW_STATUSES, VIEW_ROW_MAX, viewGate, viewWho, viewGu, viewDay, viewRow, viewRows, viewTeams })', vm.createContext({}));
const J = (x) => JSON.parse(JSON.stringify(x));

test('① viewGate — 세 값만 · 모르면 닫힘', () => {
  assert.equal(P.viewGate('on', false), true);
  assert.equal(P.viewGate('test', true), true);
  assert.equal(P.viewGate('test', false), false);
  assert.equal(P.viewGate('test', undefined), false);
  for (const v of [undefined, null, '', 'true', true, 'off', 1]) assert.equal(P.viewGate(v, true), false, String(v));
});

test('② viewWho · viewGu', () => {
  assert.equal(P.viewWho('화평 20목장'), '화평-20');
  assert.equal(P.viewWho('은혜  7목장'), '은혜-7');
  assert.equal(P.viewWho('중등부 2학년'), '중등부-2');
  assert.equal(P.viewWho('믿음 남성목장'), '믿음-남성');
  assert.equal(P.viewWho('소망 남성1목장'), '소망-남성1');
  assert.equal(P.viewWho(''), '');
  assert.equal(P.viewWho(null), '');
  assert.equal(P.viewGu('화평 20목장'), '화평');
  assert.equal(P.viewGu(''), '');
});

const ORDER = { year: 2027, user_id: 'u-1', name: ' 김세웅 ', who: '화평 20목장', committee: '제자양육부', team: '신앙운동',
  status: '임명확정', phone: '010-1111-2222', position: '안수집사', note: '비밀', created_at: '2026-11-29', decided_at: '2026-11-29', option: '' };

test('③ viewRow — 허용 칸만 · mine · 상태 거름', () => {
  const r = J(P.viewRow(ORDER, 'u-2'));
  assert.deepEqual(Object.keys(r).sort(), ['committee', 'day', 'gu', 'mine', 'name', 'status', 'team', 'who']);
  assert.deepEqual(r, { name: '김세웅', who: '화평-20', gu: '화평', committee: '제자양육부', team: '신앙운동', status: '임명확정', mine: false, day: '11/29' });
  assert.equal(P.viewRow(ORDER, 'u-1').mine, true);
  assert.equal(P.viewRow(ORDER, '').mine, false);
  for (const st of ['취소', '미채택', '', undefined]) assert.equal(P.viewRow({ ...ORDER, status: st }, 'u-1'), null, String(st));
  assert.equal(P.viewRow({ ...ORDER, name: '   ' }, 'u-1'), null);
  assert.equal(P.viewRow(null, 'u-1'), null);
  for (const st of ['신청완료', '접수완료']) assert.ok(P.viewRow({ ...ORDER, status: st }, 'u-1'));
});

test('③-2 임명 월/일(친구 2026-12-05 「(12/19) 이런 형식으로」) — 한국 날짜 · 앞 0 없음 · 임명확정에만', () => {
  assert.equal(P.viewDay('2026-12-19T03:00:00+00:00'), '12/19');
  assert.equal(P.viewDay('2026-12-18T15:00:00+00:00'), '12/19');   // 한국 0시 = 전날 15시(UTC)
  assert.equal(P.viewDay('2027-01-04T20:00:00Z'), '1/5');
  for (const v of [null, undefined, '', '엉뚱한 값']) assert.equal(P.viewDay(v), '', String(v));
  for (const st of ['신청완료', '접수완료']) assert.equal(P.viewRow({ ...ORDER, status: st }, 'u-1').day, '', st);
  assert.equal(P.viewRow({ ...ORDER, decided_at: null }, 'u-1').day, '');
});

test('④ viewRows — 상한에서 자르고 알린다', () => {
  const many = Array.from({ length: P.VIEW_ROW_MAX + 5 }, (_, i) => ({ ...ORDER, name: '가' + i }));
  const r = P.viewRows(many, 'u-1');
  assert.equal(r.rows.length, P.VIEW_ROW_MAX);
  assert.equal(r.truncated, true);
  const few = P.viewRows([ORDER, { ...ORDER, status: '취소' }], 'u-1');
  assert.equal(few.rows.length, 1);
  assert.equal(few.truncated, false);
  assert.deepEqual(J(P.viewRows(null, '')), { rows: [], truncated: false });
});

test('⑤ viewTeams — 필요 인원을 싣지 않는다', () => {
  const t = J(P.viewTeams([{ committee: '찬양부', group_name: '', team: '월삭찬양팀', kind: 'apply', capacity_note: '3명', desc_note: 'x', leader_note: 'y' },
                           { committee: '교육위원회', group_name: '사역팀', team: '운영', kind: 'appoint', capacity_note: '', sort_order: 1 }]));
  assert.deepEqual(t, [{ committee: '찬양부', group: '', team: '월삭찬양팀', kind: 'apply' }, { committee: '교육위원회', group: '사역팀', team: '운영', kind: 'appoint' }]);
  assert.deepEqual(J(P.viewTeams(null)), []);
});

test('⑥ index.ts 배선 — case · 공개 키 · 허용 칸', () => {
  const INDEX = fs.readFileSync(path.join(DIR, 'index.ts'), 'utf8').replace(/\r\n/g, '\n');
  assert.match(INDEX, /case "ministryView2027":\s+return json\(await ministryView2027\(body\)\);/);
  assert.match(INDEX, /const PUBLIC_CONFIG_KEYS = new Set\(\[[^\]]*"ministryView2027"/);
  const a = INDEX.indexOf('async function ministryView2027(');
  assert.ok(a > 0, 'ministryView2027 함수가 없다');
  const body = INDEX.slice(a, INDEX.indexOf('\n}\n', a));
  assert.match(body, /\.select\("user_id,name,who,committee,team,status,decided_at"\)/, '주문에서 읽는 칸이 허용 칸과 다르다');   // decided_at = 임명 월/일(2026-12-05)
  assert.doesNotMatch(body, /phone|position|capacity_note|created_at/, '허용하지 않은 칸을 읽는다');
  assert.match(body, /lifeError\(b\)/, '확인 번호 문(lifeError)을 안 본다');
  assert.match(body, /viewGate\(/, '문을 안 본다');
  assert.match(body, /fetchAllRows\(/, '1000줄 넘기기(fetchAllRows)를 안 쓴다');
  assert.doesNotMatch(body, /\.limit\(/, '.limit 는 1000줄에서 조용히 잘린다');
  assert.match(body, /from\("users"\)/, 'users 에 있는 줄인지 안 본다');
  assert.match(body, /storeUid\(b\.user_id\)/, 'user_id 를 UUID 꼴로 거르지 않는다');
});
