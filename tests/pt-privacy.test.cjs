// 📿 나의 기도제목 2027 — 개인정보 안내 세 자리(공개 방침 · 앱 안 안내 · 도움말)가 같은 말을 하는지(2026-12-22 · 12-22 고침 — 하루 한 줄 기도한 날 · 분류 · AI 기도문 · 설계 docs/superpowers/specs/2026-12-21-prayer-topics-2027-design.md)
//
//   node --test tests/pt-privacy.test.cjs
//
// ⚠️ 꾸러미를 쓰지 않는다(node:test·node:assert·node:fs·node:path 뿐) — tools/preflight.py PURE_TESTS 에 걸어 배포 앞에서 돈다.
// 이 기능이 모으는 것 — 분류·기도제목·메모·응답받음 표시와 감사 메모 · 「오늘 기도했어요」 날짜와 한 줄 메모(하루 한 줄 — 기도제목과 따로) · 「기도문 작성」으로 만든 기도문. 본인만 본다.
//   지우기: 기도제목은 바로(분류·메모·감사 메모와 함께) · 기도문은 「기도문 지우기」로 바로 · 기도한 날은 오늘 것만 다시 눌러 지우고 지난 날은 지워 달라고 하면.
//   ⚠️ 기도한 날은 기도제목을 지워도 남는다 — 옛 문구(「지우면 기도한 날 기록도 함께」)는 이제 거짓이다. 이 시험이 그 옛 말이 되살아나지 않게 지킨다.
//   「기도문 작성」은 기도제목 글(분류·제목·메모·감사 메모)을 AI 서비스(Anthropic)로 보낸다 — 이름·소속은 안 보낸다. 세 자리가 모두 그렇게 말해야 한다.
// 휴대폰 번호 같은 연락처는 받지 않는다 — 그러니 이 기능의 문장에 「연락」이 들어가면 낡은 문구를 베낀 것이다.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
// 최상위 함수 하나를 잘라 온다 — 다음 최상위 `function ` 까지
function fnSlice(src, head) {
  const s = src.indexOf(head);
  assert.ok(s >= 0, head + ' 를 못 찾았다 — 이 검사가 낡았다');
  const e = src.indexOf('\nfunction ', s + head.length);
  return src.slice(s, e > s ? e : undefined);
}
// 「나의 기도노트」이 처음 나오는 곳부터 그 문장(<li> · <td> · <p> 끝)까지
function around(s, from) {
  const i = s.indexOf('나의 기도노트', from || 0);
  assert.ok(i >= 0, '「나의 기도노트」을 못 찾았다');
  const ends = ['</li>', '</tr>', '</p>'].map((t) => s.indexOf(t, i)).filter((x) => x > 0);
  return s.slice(i, Math.min.apply(null, ends));
}

const privacy = read('privacy/index.html');
const app = read('app.js');
const PI = fnSlice(app, 'function renderPrivacyInfo(');
const HELP = fnSlice(app, 'function renderHelp(');
const places = [['privacy/index.html', privacy], ['app.js renderPrivacyInfo', PI], ['app.js renderHelp', HELP]];
// 옛 말 — 기도한 날이 기도제목마다였을 때의 문구. 지금은 거짓이다(기도한 날은 하루 한 줄 · 기도제목을 지워도 남는다)
const OLD_FALSE = ['기도한 날 기록이 바로 함께 지워', '기도한 날 기록도 함께', '기도한 날 기록과 함께 바로 지워', '기도한 날 기록도 바로 함께'];

test('① 세 자리가 같은 말 — 나의 기도노트 · 기도한 날 · 적으신 본인만 · 지우시면 바로 지워진다 · 기도한 날은 기도제목과 따로 · 옛 거짓 문구가 없다', () => {
  for (const [where, s] of places) {
    assert.ok(s.includes('나의 기도노트'), where + ' 에 나의 기도노트 안내가 없다');
    assert.ok(s.includes('기도한 날'), where + ' 에 「오늘 기도했어요」 기록(기도한 날)이 무엇인지 없다');
    assert.ok(s.includes('본인만'), where + ' 에 누가 보는지(본인만)가 없다');
    assert.match(s, /바로 (함께 )?지워/, where + ' 에 지우는 길(지우시면 바로 지워진다)이 없다');
    assert.ok(s.includes('기도제목과 따로'), where + ' 에 기도한 날은 기도제목과 따로(하루 한 줄)라는 말이 없다');
    assert.ok(s.includes('기도문 지우기'), where + ' 에 기도문을 지우는 길(「기도문 지우기」)이 없다');
    assert.ok(/지워 달라고/.test(s), where + ' 에 지난 날 기록은 지워 달라고 하시면 지운다는 말이 없다');
    for (const bad of OLD_FALSE) assert.ok(!s.includes(bad), where + ' 에 사실이 아닌 옛 문구가 남아 있다: ' + bad);
  }
});

test('② 공개 방침 — 1항 표 줄 · 2항 AI 서비스 줄 · 열람 기록 목록 · 3항(보관) · 4항(누가 보나) · 5항(지우는 것) · 마지막 수정이 2026-12-22 뒤', () => {
  const s1 = privacy.indexOf('<h2>1. 무엇을 모으나</h2>');
  const s2 = privacy.indexOf('<h2>2. 어디에 보관하나</h2>');
  const s3 = privacy.indexOf('<h2>3. 얼마나 보관하나</h2>');
  const s4 = privacy.indexOf('<h2>4. 누가 볼 수 있나</h2>');
  const s5 = privacy.indexOf('<h2 id="delete">5. ');
  const s6 = privacy.indexOf('<h2 id="children">6. ');
  assert.ok(s1 > 0 && s2 > s1 && s3 > s2 && s4 > s3 && s5 > s4 && s6 > s5, '1~6항 머리를 못 찾았다 — 이 검사가 낡았다');
  const p1 = privacy.slice(s1, s2), p2 = privacy.slice(s2, s3), p3 = privacy.slice(s3, s4), p4 = privacy.slice(s4, s5), p5 = privacy.slice(s5, s6);
  assert.ok(p1.includes('「나의 기도노트」에 직접 적으실 때만'), '1항 표에 나의 기도노트 줄이 없다');
  const row1 = around(p1);
  assert.ok(row1.includes('분류') && row1.includes('기도문'), '1항 표 줄에 분류와 만든 기도문이 없다');
  assert.match(p1, /알림 열기·게시판·나의 기도노트 등\)/, '1항 열람 기록 줄의 기능 목록에 나의 기도노트이 없다');
  assert.match(p2, /<tr><td>Anthropic \(Claude\)<\/td><td>[^<]*「나의 기도노트」[^<]*기도문[^<]*<\/td><td>[^<]*기도제목의 분류·제목·메모·감사 메모[^<]*이름·소속은 보내지 않습니다[^<]*<\/td><\/tr>/,
    '2항 AI 서비스(Anthropic) 줄에 기도문을 만들 때 기도제목 글이 간다는 말이 없다');
  const keep = around(p3);
  assert.ok(keep.includes('바로 지워지고') && keep.includes('기도문 지우기') && keep.includes('기도한 날 기록은 기도제목과 따로') && keep.includes('기도제목을 지워도 그대로') && keep.includes('5항'), '3항 보관에 새 사실(기도제목은 바로 · 기도문은 지우기 · 기도한 날은 따로 남음 · 지난 날은 요청)이 없다');
  const li4 = around(p4);
  assert.ok(li4.includes('적으신 본인만') && li4.includes('운영진이 보는 화면에도 나오지 않습니다'), '4항에 본인만 · 운영진 화면에도 안 나온다는 말이 없다');
  assert.ok(li4.includes('누가 쓰시는지') && li4.includes('적으신 글은 볼 수 없습니다'), '4항에 운영진이 이름 목록을 본다는 말(글은 못 본다)이 없다');
  assert.ok(li4.includes('날과 횟수만'), '4항에 열람 기록에는 여신 날과 횟수만 남는다는 말이 없다 — 내용이 남는다고 읽히면 안 된다');
  assert.ok(li4.includes('「기도문 작성」') && li4.includes('Anthropic'), '4항에 기도문을 만들 때 글이 AI 서비스로 간다는 말이 없다');
  assert.ok(p5.includes('나의 기도노트(분류·메모 포함) · 기도한 날 기록 · 만든 기도문'), '5항 지워지는 것 목록에 나의 기도노트 · 기도한 날 · 기도문이 없다');
  const m = privacy.match(/마지막 수정: (\d{4})년 (\d{1,2})월 (\d{1,2})일/);
  assert.ok(m && Number(m[1]) * 10000 + Number(m[2]) * 100 + Number(m[3]) >= 20261222,
    '나의 기도노트을 넣은 방침의 마지막 수정이 2026년 12월 22일 앞이다: ' + (m && m[0]));
});

test('③ 앱 안 안내(renderPrivacyInfo) — 수집 항목 · AI 전달 · 열람 기록 목록 · 이용 목적 · 보관 기간', () => {
  const h = (name) => { const i = PI.indexOf('<h3>' + name + '</h3>'); assert.ok(i > 0, name + ' 머리를 못 찾았다 — 이 검사가 낡았다'); return i; };
  const collect = PI.slice(h('수집 항목'), h('「오늘의 찬양」과 유튜브'));
  const purpose = PI.slice(h('이용 목적'), h('보관 기간'));
  const keep = PI.slice(h('보관 기간'), h('관리 주체'));
  assert.ok(around(collect).includes('「오늘 기도했어요」를 누른 날짜와 한 줄 메모') && around(collect).includes('분류') && around(collect).includes('기도문'), '수집 항목에 나의 기도노트이 모으는 것(분류 · 날짜와 한 줄 메모 · 기도문)이 없다');
  assert.match(collect, /<li>「나의 기도노트」에서 <b>「기도문 작성」<\/b>을 누르실 때[^\n]*분류·제목·메모·감사 메모[^\n]*Anthropic[^\n]*이름·교구·목장 같은 계정 정보는 보내지 않아요/, '수집 항목에 기도문을 만들 때 글이 AI(Anthropic)로 간다는 말이 없다');
  assert.match(collect, /게시판·나의 기도노트 등\)을 어느 날 몇 번 여셨는지/, '열람 기록 목록에 나의 기도노트이 없다');
  assert.ok(purpose.includes('「나의 기도노트」') && purpose.includes('기도문'), '이용 목적에 나의 기도노트과 기도문이 없다');
  const k = around(keep);
  assert.ok(k.includes('바로 지워지고') && k.includes('기도문 지우기') && k.includes('기도제목과 따로'), '보관 기간에 새 사실(기도제목은 바로 지워짐 · 기도문 지우기 · 기도한 날은 따로)이 없다');
});

test('④ 도움말(renderHelp 🔒) — 받는 것과 공개 범위 · AI 전달 · 연락처를 받는다는 말이 없다', () => {
  const sec = HELP.slice(HELP.indexOf('<h3>🔒 개인정보 안내</h3>'));
  assert.ok(sec.length > 100, '🔒 개인정보 안내 절을 못 찾았다 — 이 검사가 낡았다');
  const got = around(sec);
  assert.ok(got.includes('「오늘 기도했어요」를 누른 날짜와 한 줄 메모') && got.includes('적으신 본인만') && got.includes('분류') && got.includes('기도문'), '도움말 수집 항목에 나의 기도노트(분류 · 기도문)이 없다');
  assert.ok(!/연락|휴대폰/.test(got.split('<b>사역 신청을 할 때는')[0]), '나의 기도노트 문장에 연락처·휴대폰 말이 섞였다 — 이 기능은 번호를 받지 않는다');
  const use = sec.slice(sec.indexOf('<b>저장·용도</b>'));
  const useLi = use.slice(0, use.indexOf('</li>'));
  assert.ok(useLi.includes('「기도문 작성」을 누르시면') && useLi.includes('분류·제목·메모·감사 메모') && useLi.includes('Anthropic') && useLi.includes('이름·소속은 보내지 않아요'), '도움말 저장·용도에 기도문을 만들 때 글이 AI(Anthropic)로 간다는 말이 없다');
  const open = sec.slice(sec.indexOf('<b>공개 범위</b>'));
  assert.ok(open.slice(0, open.indexOf('</li>')).includes('나의 기도노트</b>은 적으신 본인만 봐요'), '공개 범위에 나의 기도노트은 본인만이라는 말이 없다');
});

test('⑤ 화면(js/pray-topics.js)이 하는 말과 방침이 맞는다 — 화면이 AI 로 보내는 것을 알리는 말 · 지움 확인의 말 · 기도문 지우기의 말', () => {
  const src = read('js/pray-topics.js');
  assert.ok(!src.includes('AI 서비스(Anthropic)'), '화면 맨 아래 메모에는 AI 서비스 문구를 두지 않는다(친구 2026-12-22) — 알림은 개인정보 안내 세 자리가 한다');
  assert.ok(src.includes('기도한 날 기록은 그대로예요'), '지움 확인 창에 기도한 날은 남는다는 말이 없다 — 방침 3항과 같아야 한다');
  assert.ok(src.includes('지워도 오늘 만든 횟수는 그대로예요'), '기도문 지우기 확인 창에 횟수는 그대로라는 말이 없다 — 서버(ptPrayer delete)가 횟수를 안 지운다');
  for (const bad of OLD_FALSE) assert.ok(!src.includes(bad), '화면 코드에 사실이 아닌 옛 문구가 남아 있다: ' + bad);
});
