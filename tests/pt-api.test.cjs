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
