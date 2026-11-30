// 📋 2027년 사역신청 현황 — 성도님 앱 조회 화면(2026-11-30 · 설계 docs/superpowers/specs/2026-11-30-ministry-2027-view-design.md)
//   ⚠️ 읽기 전용 — 서버(ministryView2027)가 이름·소속·사역·상태만 준다. 문(ministryViewVisible — app.js)은 단추를 숨길 뿐 막는 것은 서버다.
//   ⚠️ 서버 글자는 모두 mvEsc 를 거쳐 그린다. ⚠️ 필요 인원은 보이지 않는다(친구 2026-11-30).

// ── 사역신청 현황 순수 함수 (여기부터) ──
var MV_GU = ['믿음', '소망', '사랑', '섬김', '은혜', '화평', '기쁨', '새가족'];   // 앱 GU_LIST 와 같은 교구 차례
var MV_STATUS = { '신청완료': ['신청', 'apply'], '접수완료': ['접수', 'recv'], '임명확정': ['임명', 'done'] };
function mvEsc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function mvStatus(st) { var v = MV_STATUS[st]; return v ? { text: v[0], cls: v[1] } : { text: String(st || ''), cls: '' }; }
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
    p.items.push({ committee: r.committee, team: r.team, status: r.status });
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
function mvGuTabs(people) {
  var cnt = {}, order = [];
  (people || []).forEach(function (p) { if (!cnt[p.gu]) { cnt[p.gu] = 0; order.push(p.gu); } cnt[p.gu]++; });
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
    var list = (by[t.committee + '|' + t.team] || []).map(function (r) { return { name: r.name, who: r.who, gu: r.gu, status: r.status, mine: r.mine }; });
    list.sort(mvPersonCmp);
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
  return { 'closed': '아직 열리지 않았어요.', 'no-user': '로그인한 뒤에 볼 수 있어요.', 'pin-needed': '확인 번호를 먼저 눌러 주세요.' }[code]
    || '지금 불러올 수 없어요. 잠시 뒤 다시 열어 주세요.';
}
// ── 사역신청 현황 순수 함수 (여기까지) ──
