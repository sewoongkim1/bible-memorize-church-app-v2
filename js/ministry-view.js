// 📋 2027년 사역신청 현황 — 성도님 앱 조회 화면(2026-11-30 · 설계 docs/superpowers/specs/2026-11-30-ministry-2027-view-design.md)
//   ⚠️ 읽기 전용 — 서버(ministryView2027)가 이름·소속·사역·상태만 준다. 문(ministryViewVisible — app.js)은 단추를 숨길 뿐 막는 것은 서버다.
//   ⚠️ 서버 글자는 모두 mvEsc 를 거쳐 그린다. ⚠️ 필요 인원은 보이지 않는다(친구 2026-11-30).

// ── 사역신청 현황 순수 함수 (여기부터) ──
var MV_GU = ['믿음', '소망', '사랑', '섬김', '은혜', '화평', '기쁨', '새가족'];   // 앱 GU_LIST 와 같은 교구 차례
var MV_STATUS = { '신청완료': ['신청', 'apply'], '접수완료': ['접수', 'recv'], '임명확정': ['임명', 'done'] };
function mvEsc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function mvStatus(st) { var v = MV_STATUS[st]; return v ? { text: v[0], cls: v[1] } : { text: String(st || ''), cls: '' }; }
// 딱지 글 — 임명이면 서버가 준 임명 월/일(day · 「12/19」)을 「임명 (12/19)」로(친구 2026-12-05). 옛 서버는 day 가 없어 「임명」 그대로
function mvStLabel(st, day) { var t = mvStatus(st).text; return st === '임명확정' && day ? t + ' (' + day + ')' : t; }
function mvGuRank(gu) { var i = MV_GU.indexOf(gu); return i < 0 ? MV_GU.length : i; }
function mvMokNo(who) { var m = /(\d+)/.exec(String(who || '')); return m ? Number(m[1]) : 9999; }   // 「화평-2」→2 · 「믿음-남성」은 뒤로
function mvSq(s) { return String(s == null ? '' : s).replace(/\s+/g, ''); }
function mvCmp(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
function mvPersonCmp(a, b) { return mvGuRank(a.gu) - mvGuRank(b.gu) || mvMokNo(a.who) - mvMokNo(b.who) || mvCmp(a.name, b.name); }
// 사람 = 이름 + 소속. 교구 차례 → 목장 번호 → 이름순
function mvPeople(rows) {
  var by = {}, out = [];
  (rows || []).forEach(function (r) {
    var k = r.name + '|' + r.who, p = by[k];
    if (!p) { p = by[k] = { name: r.name, who: r.who, gu: r.gu, mine: false, items: [] }; out.push(p); }
    if (r.mine) p.mine = true;
    p.items.push({ committee: r.committee, team: r.team, status: r.status, day: r.day });
  });
  out.sort(mvPersonCmp);
  return out;
}
// 이름 찾기 — 두 글자 이상 · 이름 가운데 빈칸 무시(교적의 「박 찬」)
function mvFind(people, q) {
  var s = mvSq(q);
  if (s.length < 2) return [];
  return (people || []).filter(function (p) { return mvSq(p.name).indexOf(s) >= 0; });
}
// 교구 단추 — 신청이 있는 교구 + (own 이 있으면) 내 교구는 신청이 0 이어도 늘 든다(기본으로 고르는 자리라 빠지면 안 된다)
function mvGuTabs(people, own) {
  var cnt = {}, order = [];
  (people || []).forEach(function (p) { if (!cnt[p.gu]) { cnt[p.gu] = 0; order.push(p.gu); } cnt[p.gu]++; });
  if (own && !(own in cnt)) { cnt[own] = 0; order.push(own); }
  order.sort(function (a, b) { return mvGuRank(a) - mvGuRank(b) || mvCmp(a, b); });
  return order.map(function (g) { return { gu: g, count: cnt[g] }; });
}
function mvOfGu(people, gu) { return (people || []).filter(function (p) { return p.gu === gu; }); }
// 부서 → 팀 — 팀 목록(서버가 준 차례)대로 · 신청 0 팀도 보인다 · 필요 인원은 없다
function mvTeamsView(rows, teams) {
  var by = {};
  (rows || []).forEach(function (r) { var k = r.committee + '|' + r.team; (by[k] = by[k] || []).push(r); });
  var groups = [], gi = {};
  (teams || []).forEach(function (t) {
    var g = gi[t.committee];
    if (!g) { g = gi[t.committee] = { committee: t.committee, teams: [] }; groups.push(g); }
    var list = (by[t.committee + '|' + t.team] || []).map(function (r) { return { name: r.name, who: r.who, gu: r.gu, status: r.status, mine: r.mine, day: r.day }; });
    list.sort(function (a, b) { return mvCmp(a.name, b.name) || mvPersonCmp(a, b); });   // 팀 안 신청자는 가나다순(같은 이름은 교구 → 목장 차례 · 친구 2026-11-30)
    g.teams.push({ team: t.team, group: t.group, kind: t.kind, count: list.length, people: list });
  });
  return groups;
}
function mvSummary(rows) {
  var p = mvPeople(rows);
  return { people: p.length, count: (rows || []).length, byGu: mvGuTabs(p) };
}
function mvMine(rows) { return (rows || []).filter(function (r) { return r.mine; }); }
function mvErrText(code) {
  return { 'closed': '아직 열리지 않았어요.', 'no-user': '로그인한 뒤에 볼 수 있어요.', 'pin-needed': '확인 번호를 먼저 눌러 주세요.', 'pin-locked': '확인 번호를 여러 번 틀려 오늘은 잠겼어요. 내일 다시 해 주세요.' }[code]
    || '지금 불러올 수 없어요. 잠시 뒤 다시 열어 주세요.';
}
// ── 사역신청 현황 순수 함수 (여기까지) ──

// ── 화면 ──
var mvState = { screen: 0, rows: [], teams: [], truncated: false, tab: 'name', q: '', gu: '' };

function renderMinistryView(tab) {
  var u = loadUser();
  if (!u) { renderEntryScreen(); return; }
  var el = document.getElementById('app');
  el.innerHTML = '<div class="mv-wrap"><div class="ev-loading">불러오는 중…</div></div>' +
    '<button class="home-fab" id="mv-home" aria-label="첫 화면으로">' + homeFabLabel(u, true) + '</button>';
  window.scrollTo(0, 0);
  document.getElementById('mv-home').addEventListener('click', function () { renderSummary(); });
  var my = ++mvState.screen;
  mvState.q = ''; mvState.gu = mvOwnGu();   // 교구 보기는 내 교구로 시작한다
  api.ministryView2027(u.user_id || '').then(function (r) {
    if (my !== mvState.screen) return;   // 늦게 온 응답이 다른 화면을 덮지 않는다
    if (!r || r.ok !== true) { mvFail(mvErrText(r && r.error)); return; }
    mvState.rows = r.rows || []; mvState.teams = r.teams || []; mvState.truncated = r.truncated === true;
    mvDraw(tab || 'mine');   // 처음에는 「내 신청」(친구 2026-11-30)
  }).catch(function (e) {
    if (my !== mvState.screen) return;
    var code = e && e.message;   // supaCall 은 서버의 error 코드를 Error.message 로 던진다
    if (code === 'closed') { try { if (typeof MV_KEY !== 'undefined') localStorage.setItem(MV_KEY, ''); } catch (e2) {} }   // 닫혔으면 첫 화면 단추가 다음번에 사라진다
    mvFail(mvErrText(code));
  });
}

// 로그인한 분의 이름(「이름에서 찾아보기」가 이 이름을 채워 준다)
function mvOwnName() {
  try { var u = loadUser(); return u && u.name ? String(u.name) : ''; } catch (e) { return ''; }
}
// 로그인한 분의 교구(교회학교 계정은 교구가 없어 빈 글)
function mvOwnGu() {
  try { var u = loadUser(); return u && u.gu ? String(u.gu) : ''; } catch (e) { return ''; }
}

function mvFail(text) {
  var w = document.querySelector('.mv-wrap');
  if (w) w.innerHTML = '<h2 class="mv-title">🤝 2027년 사역 신청 현황</h2><p class="mv-empty">' + mvEsc(text) + '</p>';
}

function mvChip(st, day) { var s = mvStatus(st); return '<span class="mv-st ' + s.cls + '">' + mvEsc(mvStLabel(st, day)) + '</span>'; }

function mvPersonCard(p) {
  return '<div class="mv-card' + (p.mine ? ' mine' : '') + '"><div class="mv-who"><b>' + mvEsc(p.name) + '</b><span>' + mvEsc(p.who) + '</span>' +
    (p.mine ? '<i class="mv-me">나</i>' : '') + '</div>' +
    p.items.map(function (it) {
      return '<div class="mv-item"><span class="mv-team">' + mvEsc(it.committee) + ' · ' + mvEsc(it.team) + '</span>' + mvChip(it.status, it.day) + '</div>';
    }).join('') + '</div>';
}

function mvBody(tab) {
  var people = mvPeople(mvState.rows);
  if (tab === 'name') {
    var found = mvFind(people, mvState.q);
    var hint = mvSq(mvState.q).length < 2
      ? '<p class="mv-empty">이름을 두 글자 이상 적어 주세요.</p>'
      : (found.length ? '' : '<p class="mv-empty">찾는 이름이 없어요.</p>');
    return '<input id="mv-q" class="mv-q" type="search" inputmode="search" placeholder="이름 (두 글자 이상)" value="' + mvEsc(mvState.q) + '" autocomplete="off">' +
      '<div id="mv-found">' + hint + found.slice(0, 60).map(mvPersonCard).join('') + (found.length > 60 ? '<p class="mv-empty">처음 60분만 보여요. 이름을 더 적어 주세요.</p>' : '') + '</div>';
  }
  if (tab === 'gu') {
    var own = mvOwnGu(), gus = mvGuTabs(people, own);
    if (!gus.length) return '<p class="mv-empty">아직 신청한 분이 없어요.</p>';
    if (!mvState.gu || !gus.some(function (g) { return g.gu === mvState.gu; })) mvState.gu = gus.some(function (g) { return g.gu === own; }) ? own : gus[0].gu;
    var list = mvOfGu(people, mvState.gu);
    return '<div class="mv-pick"><span class="mv-pick-l">교구를 골라 보세요</span><div class="mv-gus">' + gus.map(function (g) {
      return '<button class="mv-gu' + (g.gu === mvState.gu ? ' on' : '') + (g.gu === own ? ' home' : '') + '" data-gu="' + mvEsc(g.gu) + '">' + mvEsc(g.gu) + ' ' + g.count + (g.gu === own ? '<i class="mv-hm">내</i>' : '') + '</button>';
    }).join('') + '</div></div>' + (list.length ? list.map(mvPersonCard).join('') : '<p class="mv-empty">이 교구에서 신청한 분이 아직 없어요.</p>');
  }
  if (tab === 'team') {
    var gr = mvTeamsView(mvState.rows, mvState.teams);
    if (!gr.length) return '<p class="mv-empty">팀 목록을 불러오지 못했어요.</p>';
    return gr.map(function (g) {
      var n = g.teams.reduce(function (s, t) { return s + t.count; }, 0);
      return '<details class="mv-grp"><summary>' + mvEsc(g.committee) + '<span>' + n + '건</span></summary>' + g.teams.map(function (t) {
        // 팀 이름과 「임명직」 꼬리표는 한 덩이(b) — summary 가 양 끝 벌리기라 따로 두면 꼬리표가 가운데로 간다(친구 2026-11-30 「팀 옆에 임명직, 지명 빼고」)
        return '<details class="mv-tm" open><summary><b class="mv-tn">' + mvEsc(t.team) + (t.kind === 'appoint' ? ' <i class="mv-ap">임명직</i>' : '') + '</b><span>' + t.count + '명</span></summary>' +
          (t.people.length ? t.people.map(function (p) {
            return '<div class="mv-item"><span class="mv-team"><b>' + mvEsc(p.name) + '</b> ' + mvEsc(p.who) + (p.mine ? ' <i class="mv-me">나</i>' : '') + '</span>' + mvChip(p.status, p.day) + '</div>';
          }).join('') : '<p class="mv-empty">아직 신청한 분이 없어요.</p>') + '</details>';
      }).join('') + '</details>';
    }).join('');
  }
  // 내 신청 — 내 신청이 먼저, 안내는 그 뒤(친구 2026-11-30). ⚠️ 안내는 늘 보인다(신청했는데 안 보이는 가장 흔한 까닭: 신청할 때 로그인한 교구·목장이 지금과 다르다)
  var mine = mvMine(mvState.rows);
  var warn = '<div class="mv-warn"><b>신청했는데 여기에 안 보이나요?</b>' +
    '<p>신청하실 때 <b>교구·목장을 다르게</b> 로그인하셨다면 「내 신청」에 안 보일 수 있어요.<br>먼저 <b>「이름」</b>에서 내 이름을 찾아, 신청이 들어 있는지 확인해 보세요.</p>' +
    '<div class="mv-btns"><button type="button" class="mv-go" data-go="name">이름에서 찾아보기</button>' +
    (typeof ministryVisible === 'function' && ministryVisible() ? '<button type="button" class="mv-go apply" data-go="apply">신청하기 바로가기</button>' : '') + '</div></div>';   // 신청 기간이 아니면(문 ministryVisible) 신청 단추는 없다
  var list = mine.length ? '<div class="mv-card mine">' + mine.map(function (r) {
    return '<div class="mv-item"><span class="mv-team">' + mvEsc(r.committee) + ' · ' + mvEsc(r.team) + '</span>' + mvChip(r.status, r.day) + '</div>';
  }).join('') + '</div>' : '<p class="mv-empty">아직 신청한 사역이 없어요.</p>';
  return list + warn;
}

function mvDraw(tab) {
  var w = document.querySelector('.mv-wrap'); if (!w) return;
  mvState.tab = tab;
  var s = mvSummary(mvState.rows);
  var tabs = [['name', '이름'], ['gu', '교구'], ['team', '부서'], ['mine', '내 신청']];
  w.innerHTML = '<h2 class="mv-title">🤝 2027년 사역 신청 현황</h2>' +
    '<div class="mv-sum"><div><b>' + s.people + '</b><span>신청한 분</span></div><div><b>' + s.count + '</b><span>신청 건수</span></div></div>' +
    '<div class="mv-tabs">' + tabs.map(function (t) {
      return '<button class="mv-tab' + (t[0] === tab ? ' on' : '') + '" data-tab="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>' +
    (mvState.truncated ? '<p class="mv-note">신청이 많아 일부만 보여요.</p>' : '') +
    '<div id="mv-body">' + mvBody(tab) + '</div>';
  Array.prototype.forEach.call(w.querySelectorAll('.mv-go'), function (b) {
    b.addEventListener('click', function () {
      if (b.getAttribute('data-go') === 'apply') {   // 사역신청 화면으로 — 첫 화면 단추와 같은 길(확인 번호 문 → 화면 코드)
        if (typeof loadLazyJs === 'function') loadLazyJs('ministry').catch(function () {});
        if (typeof lifeEnter === 'function' && typeof openMinistry === 'function') lifeEnter(function () { openMinistry(); });
        return;
      }
      mvState.q = mvOwnName(); mvDraw(b.getAttribute('data-go'));   // 내 이름을 채워 「이름」 탭으로
    });
  });
  Array.prototype.forEach.call(w.querySelectorAll('.mv-tab'), function (b) {
    b.addEventListener('click', function () { mvDraw(b.getAttribute('data-tab')); });
  });
  Array.prototype.forEach.call(w.querySelectorAll('.mv-gu'), function (b) {
    b.addEventListener('click', function () { mvState.gu = b.getAttribute('data-gu'); mvDraw('gu'); });
  });
  var q = document.getElementById('mv-q');
  if (q) q.addEventListener('input', function () {   // 입력칸은 그대로 두고 결과만 다시 그린다(커서가 안 튄다)
    mvState.q = q.value;
    var f = mvFind(mvPeople(mvState.rows), mvState.q);
    document.getElementById('mv-found').innerHTML =
      (mvSq(mvState.q).length < 2 ? '<p class="mv-empty">이름을 두 글자 이상 적어 주세요.</p>' : (f.length ? '' : '<p class="mv-empty">찾는 이름이 없어요.</p>')) +
      f.slice(0, 60).map(mvPersonCard).join('') + (f.length > 60 ? '<p class="mv-empty">처음 60분만 보여요. 이름을 더 적어 주세요.</p>' : '');
  });
}
