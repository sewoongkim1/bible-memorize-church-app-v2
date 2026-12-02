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
