// 새가족 교육현황(2026-12-29 · 설계 docs/superpowers/specs/2026-12-29-newfamily-edu-check-design.md) — 지연 파일.
//   틀(wcShell · wcEsc · wcDayLabel)은 js/welcome-card.js 것을 쓴다. ⚠️ 새가족 목록은 기기에 저장하지 않는다.
var NF_CHECKS = [['learning', 'learningOn', '교육진행중'], ['done', 'doneOn', '교육완료'], ['class', 'classOn', '통합교육신청']];
var nfState = { families: [], seq: 0 };

function nfMd(ymd) { return ymd ? Number(ymd.slice(5, 7)) + '/' + Number(ymd.slice(8, 10)) : ''; }
function nfPersonHtml(p) {
  return '<li class="nfc-person" data-id="' + wcEsc(p.id) + '"><p class="nfc-name"><b>' + wcEsc(p.name) + '</b>' +
    (p.relation ? ' <small>' + wcEsc(p.relation) + '</small>' : '') + (p.mine ? ' <em>배정</em>' : '') + '</p><div class="nfc-checks">' +
    NF_CHECKS.map(function (c) {
      return '<label><input type="checkbox" data-field="' + c[0] + '"' + (p[c[1]] ? ' checked' : '') + '><span>' + c[2] +
        '</span><small>' + nfMd(p[c[1]]) + '</small></label>';
    }).join('') + '</div></li>';
}
function nfFamilyHtml(f) {
  return '<article class="wc-card"><header class="wc-card-head"><span class="wc-date">' + wcDayLabel(f.regDate) + ' 등록</span></header>' +
    '<ul class="nfc-people">' + f.people.map(nfPersonHtml).join('') + '</ul></article>';
}
// 서버 답으로 그 줄의 체크와 날짜를 맞춘다
function nfApply(li, p) {
  NF_CHECKS.forEach(function (c) {
    var box = li.querySelector('input[data-field="' + c[0] + '"]');
    box.checked = !!p[c[1]];
    box.parentNode.querySelector('small').textContent = nfMd(p[c[1]]);
  });
}
function nfSave(box) {
  var li = box.closest('.nfc-person'), u = loadUser(); if (!u) return;
  var all = li.querySelectorAll('input');
  var want = box.checked;
  all.forEach(function (x) { x.disabled = true; });   // 한 줄씩 — 답이 온 뒤에 다음 것을 누른다
  api.nfCheckSet(u.user_id, menuDevice(), li.dataset.id, box.dataset.field, want).then(function (d) {
    all.forEach(function (x) { x.disabled = false; });
    nfApply(li, d);
  }, function () {
    all.forEach(function (x) { x.disabled = false; });
    box.checked = !want;
    appAlert('저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.');
  });
}
function nfLoad() {
  var u = loadUser(); if (!u) return renderEntryScreen();
  var my = ++nfState.seq;
  var box = document.getElementById('nfc-list');
  box.innerHTML = '<p>불러오는 중이에요…</p>';
  api.nfCheckList(u.user_id, menuDevice()).then(function (d) {
    if (my !== nfState.seq || !document.getElementById('nfc-list')) return;
    var fam = d.families || [];
    box.innerHTML = fam.map(nfFamilyHtml).join('') || '<p>' + (d.helper
      ? '아직 배정된 새가족이 없어요.'
      : '섬김이 명단에서 성함을 찾지 못했어요. 새가족팀에 알려 주세요.') + '</p>';
    box.querySelectorAll('.nfc-person input').forEach(function (x) { x.addEventListener('change', function () { nfSave(x); }); });
  }, function () {
    if (my !== nfState.seq || !document.getElementById('nfc-list')) return;
    box.innerHTML = '<p>지금은 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>';
  });
}
function renderNfCheck() {
  if (!loadUser()) return renderEntryScreen();
  wcShell('새가족 교육현황', renderSummary, '<p class="wc-count">나에게 배정된 새가족과 가족이에요. 누르면 바로 저장돼요.</p><div id="nfc-list"></div>');
  nfLoad();
}
function openNfCheck() { return openMenuGate('welcome', renderNfCheck); }
