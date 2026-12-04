// 사역신청 알림(친구 2026-12-04 「사역신청자가 있으면 화평-20 김세웅 폰으로 알람을」) — 알림 글 순수 함수와 받는 분 명단 키.
//
//   node --test tests/ministry-apply-notify.test.cjs
//
// ⚠️ **꾸러미를 하나도 쓰지 않는다**(node:test·node:assert·node:fs·node:path·node:vm 뿐) — tools/preflight.py 가 배포 앞 그물에 건다.
//
// 무엇을 지키나
//   ① 알림 글: 처음 신청 / 더 신청 · 소속과 이름 · 새로 고른 사역 · 긴 글 자르기 · 이름이 비었을 때.
//   ② 받는 분 명단은 app_config `ministryApplyNotify` — **옛 `ministryAdmins`(얼린 사역 담당자 명단)로 보내지 않는다**
//      (그 명단에는 옛 담당자 여럿이 들어 있을 수 있다 · 친구 한 분에게만 가야 한다).
//   ③ 이름·소속은 코드에 박지 않는다(공개 저장소 — pilsaAdmins 와 같은 까닭).
//   ④ 신청을 기다리게 하지 않는다(eduAfterResponse) · 새로 더한 사역이 있을 때만 부른다.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const ts = fs.readFileSync(path.join(root, 'supabase/functions/api/index.ts'), 'utf8');

function cut(source, start, end) {
  const s = source.indexOf(start);
  const e = source.indexOf(end);
  assert.ok(s >= 0, 'index.ts 에서 시작 표식을 못 찾았다 — 이 검사가 낡았다: ' + start);
  assert.ok(e > s, 'index.ts 에서 끝 표식이 시작보다 뒤에 없다 — 이 검사가 낡았다: ' + end);
  return source.slice(s, e);
}
const J = (x) => JSON.parse(JSON.stringify(x));

const slice = cut(ts, '// ── 사역신청 알림 글 — 순수 함수 (여기부터) ──', '// ── 사역신청 알림 글 — 순수 함수 (여기까지) ──');
assert.ok(!/:\s*(any|string|number|boolean|Record|Set)\b/.test(slice),
  'index.ts 사역신청 알림 순수 구간에 타입 표기가 들어왔다 — node:vm 이 못 돌린다');
const ctx = vm.createContext({});
const text = (...a) => J(vm.runInContext(slice + '\n;ministryApplyNoticeText', ctx)(...a));

test('① 처음 신청 — 소속 이름님이 신청 · 새로 고른 사역을 잇는다', () => {
  const t = text('홍길동', '화평 20목장', [{ committee: '찬양부', team: '시온찬양대' }, { committee: '예배부', team: '안내' }], false);
  assert.equal(t.title, '[사역신청]');
  assert.equal(t.body, '화평 20목장 홍길동님이 사역을 신청하셨습니다 — 찬양부 시온찬양대 · 예배부 안내');
});

test('① 이미 낸 신청에 더함 — 제목과 말이 다르다', () => {
  const t = text('홍길동', '화평 20목장', [{ committee: '선교부', team: '해외선교' }], true);
  assert.equal(t.title, '[사역신청 더함]');
  assert.equal(t.body, '화평 20목장 홍길동님이 사역을 더 신청하셨습니다 — 선교부 해외선교');
});

test('① 이름·소속이 비면 「성도」 · 팀 이름이 부서 이름으로 시작하면 한 번만', () => {
  const t = text('', '', [{ committee: '찬양부', team: '찬양부 반주' }], false);
  assert.equal(t.body, '성도님이 사역을 신청하셨습니다 — 찬양부 반주');
});

test('① 아주 긴 글은 120자에서 자르고 「…」', () => {
  const long = Array.from({ length: 3 }, (_, i) => ({ committee: '희망의복지재단', team: '아주 긴 사역 이름 '.repeat(4) + i }));
  const t = text('홍길동', '화평 20목장', long, false);
  assert.ok(t.body.length <= 120, '길이 ' + t.body.length);
  assert.ok(t.body.endsWith('…'));
});

test('② 받는 분 명단은 ministryApplyNotify 하나 — 옛 ministryAdmins 로 보내지 않는다', () => {
  const fn = cut(ts, 'async function ministryApplyNotify(', '// ── 사역신청 알림 글 — 순수 함수 (여기부터) ──');
  assert.match(fn, /"ministryApplyNotify"/);
  assert.doesNotMatch(fn, /"ministryAdmins"/);
  assert.doesNotMatch(fn, /configAdminSubs\(/, '웹 푸시만 가는 길 — 아이폰 앱(APNs)에도 가게 eduPushDevices 로');
  assert.match(fn, /eduPushDevices\(/);
  assert.match(fn, /ministryKeysToUsers\(/, '계정을 합쳐 키가 옛 키가 되어도 사람으로 풀어야 한다');
});

test('③ 이름은 코드에 없다(공개 저장소)', () => {
  const fn = cut(ts, 'async function ministryApplyNotify(', '// ── 사역신청 알림 글 — 순수 함수 (여기까지) ──');
  assert.doesNotMatch(fn, /김세웅|화평\|20/);
});

test('④ ministryApply 는 새로 더한 사역이 있을 때만 · 응답 뒤에 알린다', () => {
  const ap = cut(ts, 'async function ministryApply(b: any)', 'async function ministryCancel(b: any)');
  assert.match(ap, /if \(toAdd\.length\) eduAfterResponse\(ministryApplyNotify\(/);
  assert.doesNotMatch(ap, /await ministryApplyNotify\(/, '알림을 기다리면 신청 응답이 늦어진다');
});
