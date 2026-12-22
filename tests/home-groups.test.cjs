// 첫 화면 A안 묶음표(HA_GROUPS)와 renderSummary 템플릿의 단추가 짝이 맞는가(2026-10-13 · 꾸러미 없음 · preflight 가 건다)
//
//   node --test tests/home-groups.test.cjs
//
// 왜: A안은 템플릿이 그린 단추를 id 로 찾아 「묶음 제목 + 흰 카드 줄」로 옮겨 담는다(app.js applyHomeA).
//   ⚠️ 템플릿 단추 id 가 HA_GROUPS 에서 빠지면 그 단추는 옮겨지지 않고 바탕 띠(.ha-zone) 뒤에 옛 모양으로 남아
//      띠의 음수 아래 여백·둥근 모서리와 겹친다(「더 보기」 안이면 숨은 채 사라진다). 두 번 쓰면 앞 묶음이 빈 카드로 남는다.
//   묶음을 옮기는 일(2026-10-13 「암송 과정」을 「함께」 위로 · 넷을 옮김 · 2026-10-29 「함께」 아래로)마다 눈으로만 보던 자리라 글자로 지킨다.
//   읽을 것: docs/notes/home-screen.md 「암송 과정」 · docs/notes/design-refresh.md
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const APP = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8').replace(/\r\n/g, '\n');

const RS = (() => {
  const a = APP.indexOf('function renderSummary() {');
  const b = APP.indexOf('\nfunction ', a + 30);
  assert.ok(a >= 0 && b > a, 'renderSummary 를 못 찾았다 — 이 검사가 낡았다');
  return APP.slice(a, b);
})();
const HA = (() => {
  const a = APP.indexOf('const HA_GROUPS = [');
  const b = APP.indexOf('];', a);
  assert.ok(a >= 0 && b > a, 'HA_GROUPS 를 못 찾았다 — 이 검사가 낡았다');
  return APP.slice(a, b);
})();
const groups = [...HA.matchAll(/\{ title: "([^"]+)"[^\n]*?ids: \[([^\]]*)\]/g)]
  .map((m) => ({ title: m[1], ids: [...m[2].matchAll(/"([^"]+)"/g)].map((x) => x[1]) }));
// 「새 소식」 맨 위 줄(HA_NEWS · 2026-11-07 🎓 수험생 응원기도카드 → 2026-11-10 💌 축복기도 말씀카드) — HA_GROUPS 밖에서 haGroupsFor 가 맨 앞에 붙인다(단추가 없으면 묶음째 없다)
const newsM = /const HA_NEWS = \[([^\]]*)\];/.exec(APP);
assert.ok(newsM, 'HA_NEWS 를 못 찾았다 — 이 검사가 낡았다');
const newsIds = [...newsM[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
const haIds = groups.flatMap((g) => g.ids).concat(newsIds);
// 묶음에 들어가는 단추 — 「함께」 꼴(.summary-help)과 「매일 기도-묵상」(옛 이름 「말씀 묵상」 · 2026-12-22)의 앞 둘(.feat-actions 의 .summary-go). 위쪽 큰 단추(말씀 암송·도전 — ${s.id})는 묶음 밖이다.
const tplHelp = [...RS.matchAll(/<button class="summary-help[^"]*" id="([^"]+)"/g)].map((m) => m[1]);
const featBox = RS.slice(RS.indexOf('<div class="summary-actions feat-actions">'), RS.indexOf('</div>', RS.indexOf('<div class="summary-actions feat-actions">')));
const tplFeat = [...featBox.matchAll(/<button class="summary-go[^"]*" id="([^"]+)"/g)].map((m) => m[1]);

test('A안 묶음표 — 템플릿의 묶음 단추가 모두 정확히 한 번씩 들어 있다(빠지면 띠 밖에 옛 모양으로 남는다)', () => {
  assert.ok(groups.length >= 5 && tplHelp.length >= 10, '묶음·단추를 못 읽었다 — 이 검사가 낡았다');
  assert.deepEqual(tplFeat, ['open-sermon-chat', 'open-meditation'], '「매일 기도-묵상」 앞 두 단추(옛 템플릿 .feat-actions)');
  const dup = haIds.filter((x, i) => haIds.indexOf(x) !== i);
  assert.deepEqual(dup, [], 'HA_GROUPS 에 두 번 쓴 단추');
  const tpl = tplFeat.concat(tplHelp);
  assert.deepEqual(tpl.filter((x) => !haIds.includes(x)), [], 'HA_GROUPS 에 없는 템플릿 단추(A안에서 띠 밖에 남는다)');
  assert.deepEqual(haIds.filter((x) => !tpl.includes(x)), [], '템플릿에 없는 HA_GROUPS 단추(이름이 틀렸나)');
  // 줄 아이콘도 단추마다(빠지면 아이콘 칸에 › 가 그려진다)
  const rowIcon = APP.slice(APP.indexOf('const HA_ROW_ICON = {'), APP.indexOf('};', APP.indexOf('const HA_ROW_ICON = {')));
  for (const id of haIds) assert.ok(rowIcon.includes('"' + id + '":'), id + ' — HA_ROW_ICON 에 아이콘이 없다');
});

test('A안 묶음 차례 — 「암송 과정」은 「함께」 바로 아래(친구 2026-10-29) · 쉴만한 물가 · 내 안에 거하는 말씀 · 네비게이토 · 퀴즈(친구 2026-10-13)', () => {
  assert.deepEqual(groups.map((g) => g.title), ['매일 기도-묵상', '내 기록', '교회 생활', '함께', '암송 과정', '교회 사이트']);   // 첫 묶음은 2026-12-22 「말씀 묵상」 → 「매일 기도-묵상」(친구)
  assert.deepEqual(groups.find((g) => g.title === '매일 기도-묵상').ids, ['open-pray-topics', 'open-sermon-chat', 'open-meditation']);   // 📿 기도노트가 맨 앞(친구 2026-12-22 「매일 기도-묵상에 기도노트 옮겨주세요 · 첫번째로」 — 「새 소식」 맨 위에서 옮김)
  assert.deepEqual(groups.find((g) => g.title === '암송 과정').ids, ['open-psalm', 'open-passages', 'open-navi', 'open-quiz']);
  assert.deepEqual(groups.find((g) => g.title === '함께').ids, ['open-cards', 'open-prayer', 'open-pilsa', 'open-relay', 'open-people']);   // 💌 축복기도 말씀카드가 맨 앞(친구 2026-12-22 「새소식에서 → 함께, 첫메뉴로」 · 2026-11-10~12-22 는 「새 소식」 맨 위) · 💬 게시판은 2026-12-05 「새 소식」으로(HA_NEWS)
  // 교회 사이트 — 찬양 · 말씀 아카이브 아래 고척교회 유튜브(친구 2026-10-13)
  assert.deepEqual(groups.find((g) => g.title === '교회 사이트').ids, ['open-praise', 'open-sermon-archive', 'open-youtube']);
  assert.ok(APP.includes('window.open("https://www.youtube.com/@GocheokCh", "_blank", "noopener")'), '고척교회 유튜브 주소');
});

test('💬 문의·응원·기도(친구 2026-12-05) — 「새 소식」 2027년 사역신청 현황 바로 아래 · 「함께」에는 없다 · 설명서 자리 말', () => {
  assert.deepEqual(newsIds, ['open-offering-consent', 'open-oc-view', 'open-ministry', 'open-ministry-view', 'open-board'], '「새 소식」 차례 — 📝 헌금내역조회동의서(2026-12-11 · 명단에 든 분만) · 📋 그 현황(2026-12-12 · 볼 분만) · 🤝 사역신청 · 현황 · 💬 게시판(💌 카드는 2026-12-22 「함께」 맨 앞으로 옮겼다)');
  assert.ok(RS.includes('<button class="summary-help" id="open-board">💬 문의·응원·기도</button>'), '첫 화면 단추 이름이 「💬 문의·응원·기도」가 아니다');
  assert.ok(!/BOARD_TOP_UNTIL|boardTopOn/.test(APP), '걷은 한 주간 장치(BOARD_TOP_UNTIL · boardTopOn)가 남았다');
  // 이름은 한 가지로(2026-12-05 친구 「네」) — 게시판 제목 · 규칙 첫 줄 · 설명서 장(과 묶음 이름) · 개인정보 방침 두 곳. 옛 이름은 주석에만 남는다.
  assert.ok(APP.includes('<h2 class="rank-title">💬 문의·응원·기도</h2>'), '게시판 화면 제목');
  assert.ok(APP.includes('"「💬 문의·응원·기도」는 '), '게시판 이용 규칙 첫 줄');
  assert.equal(APP.split('"문의·응원·기도 게시판"').length - 1, 2, '설명서 장 이름과 MANUAL_GROUPS 이름이 같아야 한다(다르면 목차에서 빠진다)');
  const live = APP.split('\n').filter((l) => !/^\s*\/\//.test(l)).map((l) => l.replace(/\s\/\/ .*$/, '')).join('\n');
  assert.ok(!live.includes('응원·기도·공감'), '화면 글에 옛 이름 「응원·기도·공감」이 남았다');
  const PRIV = fs.readFileSync(path.join(__dirname, '..', 'privacy', 'index.html'), 'utf8');
  assert.equal(PRIV.split('💬 문의·응원·기도</b> 게시판').length - 1, 2, '개인정보 방침 — 삭제 요청 · 문의 두 곳');
  assert.ok(!PRIV.includes('응원·기도·공감'), '개인정보 방침에 옛 이름이 남았다');
  // 조립은 「새 소식」 + HA_GROUPS 그대로
  const vm = require('node:vm');
  const a = APP.indexOf('function haGroupsFor() {'), b = APP.indexOf('\n}\n', a);
  assert.ok(a >= 0 && b > a, 'haGroupsFor 를 못 찾았다 — 이 검사가 낡았다');
  const ctx = vm.runInNewContext(HA + '];\n' + newsM[0] + '\n' + APP.slice(a, b + 3) + '\n({ HA_GROUPS, haGroupsFor })');
  const plain = (gs) => JSON.parse(JSON.stringify(gs.map((g) => ({ title: g.title, ids: g.ids }))));
  const gs = plain(ctx.haGroupsFor());
  assert.deepEqual(gs[0], { title: '새 소식', ids: newsIds });
  assert.deepEqual(gs.slice(1), plain(ctx.HA_GROUPS));
  assert.match(APP, /haGroupsFor\(\)\.forEach\(\(g\) => \{/, 'applyHomeA 가 haGroupsFor() 를 쓰지 않는다');
  assert.ok(!/\n\s*HA_GROUPS\.forEach\(/.test(APP), 'HA_GROUPS 를 바로 도는 곳이 남았다(「새 소식」이 빠진다)');
  // 설명서 첫 걸음 — A안 「새 소식」 · 옛 첫 화면 「함께」(그 덩이에 단추가 그대로 있다)
  assert.ok(/HOME_LAYOUT === "a"[^\n]*\n\s*\? "첫 화면 <b>「새 소식」<\/b>에서 <b>💬 문의·응원·기도<\/b>를 누르세요\."\n\s*: "첫 화면 <b>「함께」<\/b>에서 <b>💬 문의·응원·기도<\/b>를 누르세요\."/.test(APP),
    '설명서 게시판 첫 걸음이 두 꼴(새 소식 · 함께)로 갈라져 있지 않다');
  const together = RS.slice(RS.indexOf('<div class="grp-title">함께</div>'), RS.indexOf('id="more-toggle"'));
  assert.ok(together.includes('id="open-board"'), '옛 첫 화면 「함께」에 게시판이 없다 — 설명서 옛 말을 고칠 것');
});

test('설명서 — 자리를 말하는 쉴만한 물가 줄은 첫 화면 꼴(HOME_LAYOUT)로 갈라 쓴다(A안 「암송 과정」 · 옛 첫 화면 「함께」)', () => {
  assert.ok(/HOME_LAYOUT === "a"[^\n]*\n\s*\? "첫 화면 <b>「암송 과정」<\/b>에서 <b>🐑 쉴만한 물가<\/b>를 누르세요\."\n\s*: "첫 화면 <b>「함께」<\/b>에서 <b>🐑 쉴만한 물가<\/b>를 누르세요\."/.test(APP),
    '설명서 쉴만한 물가 첫 걸음이 두 꼴로 갈라져 있지 않다');
  // 옛 첫 화면(롤백 템플릿)에서 물가는 「함께」 덩이에 있다 — 그래서 옛 말이 참이다
  const together = RS.slice(RS.indexOf('<div class="grp-title">함께</div>'), RS.indexOf('id="more-toggle"'));
  assert.ok(together.includes('id="open-psalm"'), '옛 첫 화면 「함께」에 쉴만한 물가가 없다 — 설명서 옛 말을 고칠 것');
});

test('🎓 수험생 응원기도카드(친구 2026-11-07 · 2026-11-10 첫 화면 단추 걷음) — 문(🧪 시험 참여자 먼저) · 기간(12/11 까지)은 💌 판 안의 수험생 카드가 쓴다 · 단추가 없으면 묶음째 없다', () => {
  assert.ok(!APP.includes('open-card-suneung'), '첫 화면 🎓 단추 · 배선 · 아이콘이 남았다(2026-11-10 친구 「수험생 응원기도카드는 없애 주세요」)');
  assert.match(APP, /const CARD_SHARE_OPEN = true;/, '2026-11-07 모두에게 열었다(친구 「모두 열어 주세요」 · 닫으려면 false 한 줄 + bump — 그러면 🧪 시험 참여자만)');
  assert.match(APP, /function cardShareVisible\(\) \{ return CARD_SHARE_OPEN \|\| \(typeof ministryTesterCached === "function" && ministryTesterCached\(\)\); \}/);
  assert.match(APP, /const CARD_SUNEUNG_SEASON = \{ from: "2026-11-07", to: "2026-12-11" \};/, '기본 수험생 철 — 성적 통지 날까지(교회 어드민 「💌 말씀카드 기간」이 앞선다)');
  assert.match(APP, /function cardSuneungOn\(\) \{ const w = cardSuneungSeason\(\), t = todayYmd\(\); return cardShareVisible\(\) && w\.from <= t && t <= w\.to; \}/, '문 · 기간(KST 날짜 · 두 끝 포함)');
  assert.match(APP, /const rows = g\.ids\.map\(\(id\) => document\.getElementById\(id\)\)\.filter\(Boolean\);\n\s*if \(!rows\.length\) return;/, '단추가 없는 묶음(「새 소식」)은 제목째 없다');
  // 옛 파일에 없던 이름 — 다른 화면 파일이 같은 이름을 선언하면 CDN 옛 파일과 「이미 선언됨」으로 깨진다(prayer-book.md)
  const others = ['js/pray-share.js', 'js/prayer.js'].map((f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n');
  for (const nm of ['CARD_SHARE_OPEN', 'cardShareVisible', 'CARD_SUNEUNG_SEASON', 'cardSuneungSeason', 'cardSuneungOn', 'HA_NEWS']) {
    assert.ok(!new RegExp('(const|let|var|function) ' + nm + '\\b').test(others), nm + ' 를 다른 화면 파일이 선언한다');
  }
});

test('💌 축복기도 말씀카드(친구 2026-11-07 「늘 쓰는 축하, 위로만 먼저」 · 11-09 「기도 말씀카드」 · 11-10 「축복기도 말씀카드」로 이름 · 🎓 자리로) — A안 · 옛 첫 화면 모두 「함께」 맨 위(2026-12-22 친구 · A안은 전에 「새 소식」 맨 위) · 문(🧪 시험 참여자 먼저) 안에만 · 지연 모듈 · 옛 pray-share.js 면 껐다 켜기 · 설명서 두 걸음', () => {
  assert.match(APP, /const CARD_MORE_OPEN = true;/, '2026-11-08 모두에게(닫으려면 false 한 줄 + bump)');
  assert.match(APP, /function cardMoreVisible\(\) \{ return CARD_MORE_OPEN \|\| \(typeof ministryTesterCached === "function" && ministryTesterCached\(\)\); \}/);
  assert.match(RS, /<div class="grp-title">함께<\/div>\n\s*\$\{\/\*[^\n]*\n[^\n]*\*\/""\}\n\s*\$\{cardMoreVisible\(\) \? `<button class="summary-help" id="open-cards">💌 축복기도 말씀카드\$\{newBadge\("cards"\)\}<\/button>` : ""\}\n\s*<button class="summary-help" id="open-board">/, '옛 첫 화면 — 「함께」 맨 위(🎓 가 있던 자리 · 게시판 위) · 문 안에만 그린다');
  assert.deepEqual(newsIds, ['open-offering-consent', 'open-oc-view', 'open-ministry', 'open-ministry-view', 'open-board'], 'A안 — 「새 소식」 맨 위는 📝 헌금내역조회동의서(2026-12-11 · 명단에 든 분께만 보인다) · 📋 그 현황(2026-12-12 · 볼 분께만) · 그 아래 🤝 사역신청(2026-11-29) · 현황 · 💬 문의·응원·기도(2026-12-05) — 💌 카드는 2026-12-22 「함께」 맨 앞으로 옮겼다');
  assert.equal(groups.filter((g) => g.ids.includes('open-cards')).length, 1, 'A안 — 💌 가 묶음 하나에만 있어야 한다(두 번 들면 앞 묶음이 빈 줄로 남는다)');
  assert.equal(groups.find((g) => g.title === '함께').ids[0], 'open-cards', 'A안 — 「함께」 맨 앞(친구 2026-12-22 「첫메뉴로」)');
  assert.ok(!newsIds.includes('open-cards'), 'A안 — 「새 소식」에는 없다(2026-12-22 「함께」로 옮김)');
  assert.equal(RS.split('id="open-cards"').length - 1, 1, '옛 첫 화면에 💌 단추가 두 번 있다');
  assert.match(APP, /"open-cards": "mail"/); assert.match(APP, /\n  mail: "M[^"]+",/, '편지 아이콘');
  assert.match(APP, /const b = document\.getElementById\("open-cards"\);[^\n]*\n\s*if \(b\) b\.addEventListener\("click", \(\) => \{ markFeatSeen\("cards"\); scRemoveBadge\("open-cards"\); withLazyJs\("prayShare", \(\) => \{\n\s*if \(cardTopicsVisible\(\) && typeof openCardTopics === "function"\) \{\n\s*openCardTopics\(cardSuneungOn\(\), cardSeasonsCached\(\)\);\n\s*refreshCardSeasons\([^\n]*\n\s*\} else if \(typeof openCardPick === "function"\) openCardPick\(cardSuneungOn\(\)\);\n\s*else appAlert\(typeof openPrayShare === "function" \? "앱이 새 판으로 바뀌었어요\. 앱을 껐다가 다시 열어 주세요\." : /,
    '단추 — js/pray-share.js 를 받아 주제 고르기(문 안 · 2026-11-10) 아니면 openCardPick(수험생은 기간 안에만 맨 앞) · 옛 파일이면 껐다 켜기 안내');
  const a = APP.indexOf('icon: "🙏", title: "가정 축복 기도문"'), man = APP.slice(a, APP.indexOf('tip:', a));
  assert.ok(a > 0 && /get steps\(\) \{/.test(man), '설명서 — 문 · 기간은 펼 때 본다(getter)');
  assert.ok(man.includes('const cardOld = cardMoreVisible() && !cardTopicsVisible(), cardTopics = cardMoreVisible() && cardTopicsVisible();') && man.includes('const cardAt = "첫 화면 <b>「함께」</b> 맨 위";'), '설명서 — 💌 지금 판 | 주제 고르기(2026-11-10) · 자리는 첫 화면 꼴로');
  assert.ok(man.includes('...(cardOld ? [cardAt + "의 <b>💌 축복기도 말씀카드</b>에서 생일 · 결혼기념일 · 새 출발 · 위로 · 병문안 카드를 이름을 넣어 <b>그림 한 장</b>으로 보낼 수 있어요."] : []),'), '설명서 「가정 축복 기도문」 장 — 💌 걸음(문 안에만 · 지금 판)');
  assert.ok(man.includes('...(cardTopics ? [cardAt + "의 <b>💌 축복기도 말씀카드</b>에서 보낼 카드(생일 · 위로 · 병문안 …)를 고른 뒤, 말씀과 배경을 골라 이름을 넣은 <b>그림 한 장</b>으로 보낼 수 있어요. 성탄처럼 때가 있는 카드는 그 기간에만 맨 위 <b>「지금 이때」</b>에 나와요."] : []),'), '설명서 — 주제 고르기 한 걸음(문 안 · 철마다 카드는 「그 기간에만」이라 날마다 참)');
  assert.ok(man.includes('...(cardOld && cardSuneungOn() ? ["수능을 앞둔 학생에게는 <b>💌 축복기도 말씀카드</b> 맨 위 카드 고르기의 <b>🎓 수험생</b>으로, 이름을 넣은 응원 기도를 <b>그림 한 장</b>으로 보낼 수 있어요(12월 11일까지)."] : []),'), '설명서 — 🎓 는 💌 판 안에서(둘 다 참일 때만)');
  assert.ok(man.indexOf('cardOld && cardSuneungOn()') > man.indexOf('...(cardOld ? ['), '수험생 걸음은 💌 걸음 아래(지금 판 · 주제 고르기에서는 「지금 이때」에 있어 따로 안 쓴다)');
  assert.ok(!man.includes('🎓 수험생 응원기도카드</b>로'), '설명서가 걷은 🎓 단추를 가리킨다');
  const others = ['js/pray-share.js', 'js/prayer.js'].map((f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n');
  for (const nm of ['CARD_MORE_OPEN', 'cardMoreVisible']) assert.ok(!new RegExp('(const|let|var|function) ' + nm + '\\b').test(others), nm + ' 를 다른 화면 파일이 선언한다');
  for (const nm of ['openCardPick', 'CARD_MENU', 'pshCardSwap', 'pshCardUse', 'cardTitle', 'cardSetKey', 'pshThumbHtml', 'pshThumbsWire']) assert.ok(!new RegExp('(const|let|var|function) ' + nm + '\\b').test(APP), nm + ' 를 app.js 가 선언한다(판 파일과 「이미 선언됨」)');
});
