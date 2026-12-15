// 📝 헌금내역조회동의서 — 개인정보 안내 세 자리(공개 방침 · 앱 안 안내 · 도움말)가 같은 말을 하는지(2026-12-11 · 설계 docs/superpowers/specs/2026-12-11-offering-consent-design.md §7)
//
//   node --test tests/offering-consent-privacy.test.cjs
//
// ⚠️ 꾸러미를 쓰지 않는다(node:test·node:assert·node:fs·node:path 뿐) — tools/preflight.py PURE_TESTS 에 걸어 배포 앞에서 돈다.
// ⚠️ 「제출 취소」는 없다(친구 2026-12-11) — 지우는 길은 선거관리위원회·교회 사무실에 말씀 → 담당자가 명단에서 「빼기」(기록도 함께 지워진다).
// 교회 어드민 쪽(privacy.html 12절)은 그 저장소 tests/consent-privacy.test.mjs 가 본다.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
// 최상위 함수 하나를 잘라 온다 — 다음 최상위 `function ` 까지
function fnSlice(src, head) {
  const s = src.indexOf(head);
  assert.ok(s >= 0, head + ' 를 못 찾았다 — 이 검사가 낡았다');
  const e = src.indexOf('\nfunction ', s + head.length);
  return src.slice(s, e > s ? e : undefined);
}

const privacy = read('privacy/index.html');
const app = read('app.js');
const PI = fnSlice(app, 'function renderPrivacyInfo(');
const places = [
  ['privacy/index.html', privacy],
  ['app.js renderPrivacyInfo', PI],
  ['app.js renderHelp', fnSlice(app, 'function renderHelp(')],
];

test('① 세 자리가 같은 말 — 헌금내역조회동의서 · 선거관리위원회만 · 교적 번호 맞대기 · 앱 계정 있음/없음 · 선거가 끝나면 지움 · 지우는 길(명단에서 빼면) · 「제출 취소」 없음', () => {
  for (const [where, s] of places) {
    assert.ok(s.includes('헌금내역조회동의서'), where + ' 에 헌금내역조회동의서 안내가 없다');
    assert.ok(s.includes('선거관리위원회'), where + ' 에 누가 보는지(선거관리위원회)가 없다');
    assert.match(s, /교적(의)? 번호와 같은지/, where + ' 에 입력 번호를 교적 번호와 맞대 본다는 말이 없다');
    assert.ok(s.includes('앱 계정'), where + ' 에 담당자 화면에 앱 계정 있음·없음이 보인다는 말이 없다');
    assert.ok(s.includes('선거가 끝나면'), where + ' 에 보관 기간(항존직 선거가 끝나면 지움)이 없다');
    assert.ok(s.includes('명단에서 빼면'), where + ' 에 지우는 길(담당자가 명단에서 빼면 기록도 지워짐)이 없다');
    assert.ok(!s.includes('제출 취소'), where + ' — 「제출 취소」는 없다(친구 2026-12-11)');
  }
});

test('② 공개 방침 — 1항 표 줄 · 4항(누가 보나) · 5항(지우는 것) · 마지막 수정이 2026-12-11 뒤', () => {
  const s1 = privacy.indexOf('<h2>1. 무엇을 모으나</h2>');
  const s2 = privacy.indexOf('<h2>2. 어디에 보관하나</h2>');
  const s4 = privacy.indexOf('<h2>4. 누가 볼 수 있나</h2>');
  const s5 = privacy.indexOf('<h2 id="delete">5. ');
  const s6 = privacy.indexOf('<h2 id="children">6. ');
  assert.ok(s1 > 0 && s2 > s1 && s4 > s2 && s5 > s4 && s6 > s5, '1·2·4·5·6항 머리를 못 찾았다 — 이 검사가 낡았다');
  const p1 = privacy.slice(s1, s2), p4 = privacy.slice(s4, s5), p5 = privacy.slice(s5, s6);
  assert.ok(p1.includes('「헌금내역조회동의서」를 낼 때만'), '1항 표에 헌금내역조회동의서 줄이 없다');
  assert.ok(p4.includes('헌금내역조회동의서') && p4.includes('교적') && p4.includes('앱 계정'), '4항에 헌금내역조회동의서 · 교적 번호 대조 · 앱 계정 있음·없음이 없다');
  assert.ok(p5.includes('헌금내역조회동의서 동의 기록'), '5항 지우는 것 목록에 헌금내역조회동의서 동의 기록이 없다');
  // 고친 날은 박지 않는다 — 운영에 올리는 날로 다시 올린다(Task 11 Step 5) · store-review 는 2026-11-06 뒤인지만 본다
  const m = privacy.match(/마지막 수정: (\d{4})년 (\d{1,2})월 (\d{1,2})일/);
  assert.ok(m && Number(m[1]) * 10000 + Number(m[2]) * 100 + Number(m[3]) >= 20261211,
    '헌금내역조회동의서를 넣은 방침의 마지막 수정이 2026년 12월 11일 앞이다: ' + (m && m[0]));
});

test('③ 앱 안 안내 — 「이용 목적」에 선거관리위원회의 헌금내역 조회 동의 확인', () => {
  const s = PI.indexOf('<h3>이용 목적</h3>');
  assert.ok(s > 0, '이용 목적 머리를 못 찾았다 — 이 검사가 낡았다');
  const ul = PI.slice(s, PI.indexOf('</ul>', s));
  assert.ok(ul.includes('헌금내역 조회 동의 확인'), '이용 목적에 항존직 선거관리위원회의 헌금내역 조회 동의 확인이 없다');
});

test('④ 앱 두 곳 — 번호가 교적과 다르면 선거관리위원회가 연락드릴 수 있다는 말(공개 방침은 「연락드리기 위해」가 이미 있다)', () => {
  const help = places[2][1];
  const s = PI.indexOf('헌금내역조회동의서를 내실 때'), t = PI.indexOf('<h3>이용 목적</h3>');
  assert.ok(s > 0 && t > s, '수집 항목 줄 · 이용 목적 머리를 못 찾았다 — 이 검사가 낡았다');
  assert.ok(PI.slice(s, PI.indexOf('</li>', s)).includes('연락'), '개인정보 안내 수집 항목 줄에 「연락」이 없다');
  assert.ok(PI.slice(t, PI.indexOf('</ul>', t)).split('</li>').find((x) => x.includes('헌금내역조회동의서')).includes('연락'), '개인정보 안내 이용 목적 줄에 「연락」이 없다');
  const h = help.indexOf('「헌금내역조회동의서」를 내실 때');
  assert.ok(h > 0, '도움말 동의서 문장을 못 찾았다');
  assert.ok(help.slice(h, help.indexOf('</li>', h)).includes('연락'), '도움말 동의서 문장에 「연락」이 없다');
  assert.ok(privacy.includes('연락드리기 위해'), '공개 방침에는 이미 연락 문구가 있다');
});

test('⑤ 세 자리 — 📋 현황 보기(2026-12-12): 선거관리위원회가 정한 분이 앱에서 이름·소속 · 동의 여부 · 동의한 날 · 동의한 곳만 · 번호는 안 보인다 · 「기록 전체(번호 포함)는 담당자만」으로 바로잡음', () => {
  for (const [where, s] of places) {
    assert.ok(s.includes('「헌금내역조회동의서 현황」'), where + ' 에 앱 안 현황 화면 이름이 없다');
    assert.ok(s.includes('선거관리위원회가 정한 분'), where + ' 에 누가 보는지(선거관리위원회가 정한 분)가 없다');
    assert.ok(s.includes('동의한 날') && s.includes('동의한 곳(앱·종이)'), where + ' 에 무엇이 보이는지(동의한 날 · 동의한 곳)가 없다');
    assert.match(s, /번호는 (안 보여요|보이지 않습니다)/, where + ' 에 번호는 안 보인다는 말이 없다');
    assert.ok(s.includes('기록 전체'), where + ' — 담당자만 보는 것은 「기록 전체(번호 포함)」로 좁혀 적는다(동의 여부는 정한 분도 본다)');
  }
  const m = privacy.match(/마지막 수정: (\d{4})년 (\d{1,2})월 (\d{1,2})일/);
  assert.ok(m && Number(m[1]) * 10000 + Number(m[2]) * 100 + Number(m[3]) >= 20261212, '공개 방침 마지막 수정이 2026-12-12 뒤가 아니다');
});

test('⑥ 세 자리 — 현황에 직분(2026-12-12 친구 「교인명부에서 저절로」): 정한 분이 보는 것에 직분(교인명부에서)', () => {
  for (const [where, s] of places) {
    const at = s.indexOf('「헌금내역조회동의서 현황」');
    assert.ok(at >= 0, where);
    assert.ok(s.slice(at, at + 200).includes('직분(후보 명단에서, 없으면 교인명부에서)·성별(후보 명단의 구분'), where + ' 현황 문장에 직분 · 성별의 출처가 없다');
  }
});
