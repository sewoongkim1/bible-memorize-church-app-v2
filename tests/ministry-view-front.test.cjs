// 2027년 사역신청 현황 화면 순수 함수 — js/ministry-view.js 의 표식 사이를 떼어 node:vm 에서 돌린다(꾸러미 없음 · preflight 가 건다)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'ministry-view.js'), 'utf8');
const a = src.indexOf('// ── 사역신청 현황 순수 함수 (여기부터) ──'), b = src.indexOf('// ── 사역신청 현황 순수 함수 (여기까지) ──');
assert.ok(a >= 0 && b > a, '표식을 못 찾았다');
const ctx = {}; vm.createContext(ctx); vm.runInContext(src.slice(a, b), ctx);
const J = (x) => JSON.parse(JSON.stringify(x));

const R = (name, who, team, status, mine, committee) => ({ name, who, gu: who.split('-')[0], committee: committee || '찬양부', team, status, mine: !!mine });
const ROWS = [
  R('김세웅', '화평-20', '월삭찬양팀', '임명확정', true),
  R('김세웅', '화평-20', '시온 찬양대', '신청완료', true),
  R('이희순', '은혜-1', '희망푸드뱅크', '접수완료', false, '희망의복지재단'),
  R('박 찬', '은혜-26', '시온 찬양대', '임명확정', false),
  R('최호', '믿음-남성', '시온 찬양대', '임명확정', false),
  R('가나', '화평-3', '월삭찬양팀', '임명확정', false),
];
const TEAMS = [
  { committee: '찬양부', group: '', team: '시온 찬양대', kind: 'apply' },
  { committee: '찬양부', group: '', team: '월삭찬양팀', kind: 'apply' },
  { committee: '희망의복지재단', group: '', team: '희망푸드뱅크', kind: 'apply' },
  { committee: '희망의복지재단', group: '', team: '카페운영', kind: 'apply' },
  { committee: '교육위원회', group: '사역팀', team: '운영', kind: 'appoint' },
];

test('mvEsc — 서버 글자는 막아서 그린다', () => {
  assert.equal(ctx.mvEsc('<b>"&'), '&lt;b&gt;&quot;&amp;');
  assert.equal(ctx.mvEsc(null), '');
});

test('mvStatus — 신청 · 접수 · 임명', () => {
  assert.deepEqual(J(ctx.mvStatus('신청완료')), { text: '신청', cls: 'apply' });
  assert.deepEqual(J(ctx.mvStatus('접수완료')), { text: '접수', cls: 'recv' });
  assert.deepEqual(J(ctx.mvStatus('임명확정')), { text: '임명', cls: 'done' });
  assert.deepEqual(J(ctx.mvStatus('뭔가')), { text: '뭔가', cls: '' });
});

test('mvStLabel — 임명이면 「임명 (12/19)」(친구 2026-12-05) · 날짜가 없거나 다른 상태면 그대로', () => {
  assert.equal(ctx.mvStLabel('임명확정', '12/19'), '임명 (12/19)');
  assert.equal(ctx.mvStLabel('임명확정', ''), '임명');
  assert.equal(ctx.mvStLabel('임명확정'), '임명');   // 옛 서버 — day 칸이 없다
  assert.equal(ctx.mvStLabel('접수완료', '12/19'), '접수');
  assert.equal(ctx.mvStLabel('신청완료'), '신청');
});

test('임명 월/일(day)이 사람별 · 부서별 줄에 따라간다', () => {
  const rows = [{ ...ROWS[0], day: '12/19' }, ROWS[1]];
  assert.equal(ctx.mvPeople(rows)[0].items[0].day, '12/19');
  const t = ctx.mvTeamsView(rows, TEAMS)[0].teams.find((x) => x.team === '월삭찬양팀');
  assert.equal(t.people[0].day, '12/19');
});

test('mvPeople — 이름+소속으로 묶고 교구 차례(믿음·소망·사랑·섬김·은혜·화평) · 목장 번호 · 이름순', () => {
  const p = J(ctx.mvPeople(ROWS));
  assert.deepEqual(p.map((x) => x.name + '/' + x.who), ['최호/믿음-남성', '이희순/은혜-1', '박 찬/은혜-26', '가나/화평-3', '김세웅/화평-20']);
  const k = p.find((x) => x.name === '김세웅');
  assert.equal(k.items.length, 2);
  assert.equal(k.mine, true);
  assert.deepEqual(k.items[0], { committee: '찬양부', team: '월삭찬양팀', status: '임명확정' });
  assert.equal(p.find((x) => x.name === '가나').mine, false);
});

test('mvFind — 두 글자 이상 · 빈칸 무시', () => {
  const p = ctx.mvPeople(ROWS);
  assert.equal(ctx.mvFind(p, '').length, 0);
  assert.equal(ctx.mvFind(p, '김').length, 0, '한 글자는 찾지 않는다');
  assert.deepEqual(J(ctx.mvFind(p, '김세')).map((x) => x.name), ['김세웅']);
  assert.deepEqual(J(ctx.mvFind(p, ' 박찬 ')).map((x) => x.name), ['박 찬'], '이름 가운데 빈칸이 있어도 찾는다');
  assert.equal(ctx.mvFind(p, '없는이름').length, 0);
});

test('mvGuTabs · mvOfGu — 있는 교구만 차례대로', () => {
  const p = ctx.mvPeople(ROWS);
  assert.deepEqual(J(ctx.mvGuTabs(p)), [{ gu: '믿음', count: 1 }, { gu: '은혜', count: 2 }, { gu: '화평', count: 2 }]);
  // 내 교구는 신청이 0 이어도 단추에 든다(기본으로 고르는 자리) — 이미 있으면 그대로
  assert.deepEqual(J(ctx.mvGuTabs(p, '소망')), [{ gu: '믿음', count: 1 }, { gu: '소망', count: 0 }, { gu: '은혜', count: 2 }, { gu: '화평', count: 2 }]);
  assert.deepEqual(J(ctx.mvGuTabs(p, '화평')), J(ctx.mvGuTabs(p)));
  assert.deepEqual(J(ctx.mvGuTabs([], '화평')), [{ gu: '화평', count: 0 }]);
  assert.deepEqual(J(ctx.mvOfGu(p, '화평')).map((x) => x.name), ['가나', '김세웅']);
  assert.deepEqual(J(ctx.mvOfGu(p, '없는교구')), []);
});

test('mvTeamsView — 부서 → 팀 · 신청 수 · 필요 인원 칸이 없다 · 신청 0 팀도 보인다', () => {
  const g = J(ctx.mvTeamsView(ROWS, TEAMS));
  assert.deepEqual(g.map((x) => x.committee), ['찬양부', '희망의복지재단', '교육위원회']);
  const z = g[0].teams.find((t) => t.team === '시온 찬양대');
  assert.equal(z.count, 3);
  assert.deepEqual(z.people.map((x) => x.name), ['김세웅', '박 찬', '최호'], '팀 안 신청자는 가나다순');
  assert.equal(g[0].teams.find((t) => t.team === '월삭찬양팀').count, 2);
  assert.equal(g[1].teams.find((t) => t.team === '카페운영').count, 0);
  assert.equal(g[2].teams[0].kind, 'appoint');
  assert.ok(!('capacity' in z) && !('capacity_note' in z));
});

test('팀 안 신청자 — 가나다순 · 같은 이름은 교구 → 목장 차례', () => {
  const rows = [R('이름', '화평-3', '시온 찬양대', '임명확정'), R('가나', '은혜-9', '시온 찬양대', '임명확정'), R('가나', '믿음-2', '시온 찬양대', '임명확정'), R('나다', '소망-1', '시온 찬양대', '임명확정')];
  const g = J(ctx.mvTeamsView(rows, TEAMS));
  assert.deepEqual(g[0].teams.find((t) => t.team === '시온 찬양대').people.map((x) => x.name + '/' + x.who), ['가나/믿음-2', '가나/은혜-9', '나다/소망-1', '이름/화평-3']);
});

test('mvSummary — 사람 수 · 건수 · 교구별 인원', () => {
  assert.deepEqual(J(ctx.mvSummary(ROWS)), { people: 5, count: 6, byGu: [{ gu: '믿음', count: 1 }, { gu: '은혜', count: 2 }, { gu: '화평', count: 2 }] });
  assert.deepEqual(J(ctx.mvSummary([])), { people: 0, count: 0, byGu: [] });
});

test('mvMine — 내 줄만', () => {
  assert.deepEqual(J(ctx.mvMine(ROWS)).map((x) => x.team), ['월삭찬양팀', '시온 찬양대']);
  assert.deepEqual(J(ctx.mvMine([])), []);
});

test('mvErrText — 닫힘 · 로그인 · 그 밖', () => {
  assert.equal(ctx.mvErrText('closed'), '아직 열리지 않았어요.');
  assert.equal(ctx.mvErrText('no-user'), '로그인한 뒤에 볼 수 있어요.');
  assert.equal(ctx.mvErrText('pin-needed'), '확인 번호를 먼저 눌러 주세요.');
  assert.equal(ctx.mvErrText('pin-locked'), '확인 번호를 여러 번 틀려 오늘은 잠겼어요. 내일 다시 해 주세요.');
  assert.equal(ctx.mvErrText('x'), '지금 불러올 수 없어요. 잠시 뒤 다시 열어 주세요.');
});

test('앱 배선 — 지연 파일 · 문 · 단추 · 새 소식 줄 · 갱신 호출', () => {
  const APP = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.match(APP, /ministryView: \{ src: "js\/ministry-view\.js", fn: "renderMinistryView" \}/, 'LAZY_JS 에 ministryView 가 없다');
  assert.match(APP, /const MV_KEY = "ministryView2027:v1";/);
  assert.match(APP, /function ministryViewVisible\(\)/);
  assert.match(APP, /refreshMinistryView\(\);/, '갱신 호출이 없다');
  assert.match(APP, /id="open-ministry-view"/, '첫 화면 단추가 없다');
  assert.match(APP, /const HA_NEWS = \["open-pray-topics", "open-offering-consent", "open-oc-view", "open-ministry", "open-ministry-view", "open-board", "open-cards"\];/, '새 소식 줄 차례가 다르다(2026-12-11 📝 헌금내역조회동의서가 맨 위 · 2026-12-12 📋 그 현황이 바로 아래 · 2026-12-05 💬 문의·응원·기도가 현황 아래)');
  assert.match(APP, /"open-ministry-view": "list"/, '아이콘표에 없다');
  // 문은 세 값 — "on"/"test" 만 담는다(문자열 "true" 를 참으로 읽지 않는다)
  const m = /function refreshMinistryView\(\) \{[\s\S]*?\n\}/.exec(APP);
  assert.ok(m && /d\.value === "on" \|\| d\.value === "test"/.test(m[0]), 'refreshMinistryView 가 on/test 만 담지 않는다');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(!/ministry-view\.js/.test(html), 'index.html 이 지연 파일을 처음부터 받는다 — 지연이어야 한다(docs/notes/lazy-load.md)');
});

test('화면 — 오류 길: catch 가 서버 코드(e.message)를 mvErrText 로 넘기고, closed 면 문 캐시(MV_KEY)를 비운다', () => {
  assert.match(src, /\.catch\(function \(e\) \{[\s\S]*?mvErrText\(code\)/, 'catch 가 오류 코드를 안 넘긴다');
  assert.match(src, /var code = e && e\.message/, 'e.message 를 코드로 안 읽는다');
  assert.match(src, /code === 'closed'[\s\S]*?localStorage\.setItem\(MV_KEY, ''\)/, 'closed 인데 MV_KEY 를 안 비운다');
  assert.doesNotMatch(src, /취소·미채택/, '화면에 취소·미채택 안내는 두지 않는다(친구 2026-11-30)');
});

test('내 신청 안내 — 교구·목장이 달라 안 보일 수 있다 · 「이름」에서 먼저 찾기 단추(소스)', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', 'js', 'ministry-view.js'), 'utf8');
  assert.match(js, /신청했는데 여기에 안 보이나요\?/);
  assert.match(js, /교구·목장을 다르게<\/b> 로그인하셨다면/);
  assert.match(js, /먼저 <b>「이름」<\/b>에서 내 이름을 찾아/);
  assert.match(js, /data-go=\"name\"/, '이름 탭으로 가는 단추가 없다');
  assert.match(js, /mvState\.q = mvOwnName\(\); mvDraw\(b\.getAttribute\('data-go'\)\)/, '단추가 내 이름을 채워 이름 탭으로 가지 않는다');
});

test('부서 탭 — 부서를 펼치면 그 안의 팀이 모두 펼쳐져 있다(팀 details 는 open)', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', 'js', 'ministry-view.js'), 'utf8');
  assert.match(js, /<details class=\"mv-tm\" open>/, '팀 details 가 open 이 아니다');
  assert.match(js, /<details class=\"mv-grp\"><summary>/, '부서 details 는 접힌 채 시작한다');
});

test('내 신청 탭 — 내 신청 목록이 먼저, 안내 상자는 그 뒤', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', 'js', 'ministry-view.js'), 'utf8');
  assert.match(js, /return list \+ warn;/, '내 신청 목록이 안내보다 앞에 오지 않는다');
  assert.doesNotMatch(js, /return warn \+/, '안내가 목록 앞에 있다');
});

test('내 신청 — 「신청하기 바로가기」 단추(신청 기간일 때만) · 사역신청 화면으로 가는 길은 첫 화면 단추와 같다', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', 'js', 'ministry-view.js'), 'utf8');
  assert.match(js, /data-go=\"apply\">신청하기 바로가기</);
  assert.match(js, /typeof ministryVisible === 'function' && ministryVisible\(\)/, '신청 기간(문)을 안 본다');
  assert.match(js, /lifeEnter\(function \(\) \{ openMinistry\(\); \}\)/, '확인 번호 문을 거쳐 openMinistry 를 부르지 않는다');
  assert.match(js, /loadLazyJs\('ministry'\)/, '사역신청 화면 코드를 받지 않는다');
});

test('처음 열면 「내 신청」 탭(친구 2026-11-30)', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', 'js', 'ministry-view.js'), 'utf8');
  assert.match(js, /mvDraw\(tab \|\| 'mine'\)/, '기본 탭이 내 신청이 아니다');
});
