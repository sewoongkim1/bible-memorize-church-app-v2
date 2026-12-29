// 새가족 교육현황(2026-12-29 · 설계 docs/superpowers/specs/2026-12-29-newfamily-edu-check-design.md) — 지연 파일.
//   틀(wcShell · wcEsc · wcDayLabel)은 js/welcome-card.js 것을 쓴다. ⚠️ 새가족 목록은 기기에 저장하지 않는다.
// 체크 칸(앱에서 누르는 것) — [보내는 이름, 받는 칸, 글]
var NF_CHECKS = [['learning', 'learningOn', '교육중'], ['class', 'classOn', '통합교육'], ['done', 'doneOn', '교육완료'], ['registered', 'registeredOn', '등록완료'], ['stop', 'stoppedOn', '교육중단']];
// 상태(한 분에 하나) — 흐름 차례. 교구배정 · 환영식은 교회 어드민이 정한다.
var NF_STATUS = [['before', '교육전'], ['learning', '교육중'], ['class', '통합교육'], ['done', '교육완료'], ['parish', '교구배정'], ['welcome', '환영식'], ['registered', '등록완료'], ['stop', '교육중단']];
var NF_STATES = [['', '전체']].concat(NF_STATUS);
// 중단이 가장 먼저, 그 밖에는 가장 뒤의 단계
function nfStatus(p) {
  if (p.stoppedOn || p.stoppedAdmin) return 'stop';
  if (p.registeredOn) return 'registered';
  if (p.welcomed) return 'welcome';
  if (p.parished) return 'parish';
  if (p.doneOn) return 'done';
  if (p.classOn) return 'class';
  if (p.learningOn) return 'learning';
  return 'before';
}
function nfLabel(key) { return (NF_STATUS.filter(function (s) { return s[0] === key; })[0] || ['', ''])[1]; }
// 조회 조건 — 화면을 다시 열어도 남는다(기기에는 저장하지 않는다). helper 가 null 이면 아직 내 이름을 넣기 전.
var nfFind = { helper: null, name: '', state: '' };
var nfState = { families: [], seq: 0 };

// 섬김이 · 이름은 가족(카드) 단위, 상태는 사람 단위
function nfFilter(families, find) {
  function key(s) { return String(s || '').replace(/\s+/g, ''); }
  var h = key(find.helper), n = key(find.name);
  function inState(p) { return !find.state || nfStatus(p) === find.state; }
  return families.filter(function (f) {
    if (h && !f.people.some(function (p) { return key(p.helper).indexOf(h) >= 0; })) return false;
    return !n || f.people.map(function (p) { return p.name; }).concat(f.guides || []).some(function (x) { return key(x).indexOf(n) >= 0; });
  }).map(function (f) {
    return { regDate: f.regDate, guides: f.guides, people: f.people.filter(inState) };
  }).filter(function (f) { return f.people.length; });
}
function nfMd(ymd) { return ymd ? Number(ymd.slice(5, 7)) + '/' + Number(ymd.slice(8, 10)) : ''; }
function nfPersonHtml(p) {
  return '<li class="nfc-person" data-id="' + wcEsc(p.id) + '"><p class="nfc-name"><b>' + wcEsc(p.name) + '</b>' +
    (p.relation ? ' <small>' + wcEsc(p.relation) + '</small>' : '') + (p.helper ? ' <em>섬김이 ' + wcEsc(p.helper) + '</em>' : '') +
    ' <span class="nfc-status">' + nfLabel(nfStatus(p)) + '</span></p><div class="nfc-checks">' +
    NF_CHECKS.map(function (c) {
      var locked = c[0] === 'stop' && p.stoppedAdmin;   // 어드민에서 중단한 것은 여기서 못 푼다
      return '<label><input type="checkbox" data-field="' + c[0] + '"' + (p[c[1]] || locked ? ' checked' : '') + (locked ? ' disabled data-locked="1"' : '') + '><span>' + c[2] +
        '</span><small>' + nfMd(p[c[1]]) + '</small></label>';
    }).join('') + '</div></li>';
}
function nfFamilyHtml(f) {
  return '<article class="wc-card"><header class="wc-card-head">' +
    ((f.guides || []).length ? '<small>인도자 ' + wcEsc(f.guides.join(', ')) + '</small>' : '') +
    '<span class="wc-date">' + wcDayLabel(f.regDate) + ' 등록</span></header>' +
    '<ul class="nfc-people">' + f.people.map(nfPersonHtml).join('') + '</ul></article>';
}
// 서버 답으로 그 줄의 체크와 날짜 · 상태를 맞춘다
function nfApply(li, p) {
  NF_CHECKS.forEach(function (c) {
    var box = li.querySelector('input[data-field="' + c[0] + '"]');
    box.checked = !!p[c[1]] || !!box.dataset.locked;
    box.parentNode.querySelector('small').textContent = nfMd(p[c[1]]);
  });
}
function nfSave(box) {
  var li = box.closest('.nfc-person'), u = loadUser(); if (!u) return;
  var all = li.querySelectorAll('input');
  var want = box.checked;
  function unlock() { all.forEach(function (x) { x.disabled = !!x.dataset.locked; }); }
  all.forEach(function (x) { x.disabled = true; });   // 한 줄씩 — 답이 온 뒤에 다음 것을 누른다
  api.nfCheckSet(u.user_id, menuDevice(), li.dataset.id, box.dataset.field, want).then(function (d) {
    unlock();
    nfApply(li, d);
    // 메모리에도 — 조회를 바꿔 다시 그려도 남게. 지금 화면에서는 줄을 바로 지우지 않는다.
    nfState.families.forEach(function (f) {
      f.people.forEach(function (p) {
        if (p.id !== li.dataset.id) return;
        NF_CHECKS.forEach(function (c) { p[c[1]] = d[c[1]]; });
        li.querySelector('.nfc-status').textContent = nfLabel(nfStatus(p));
      });
    });
  }, function () {
    unlock();
    box.checked = !want;
    appAlert('저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.');
  });
}
function nfShow() {
  var box = document.getElementById('nfc-list'); if (!box) return;
  var found = nfFilter(nfState.families, nfFind);
  var n = found.reduce(function (a, f) { return a + f.people.length; }, 0);
  document.getElementById('nfc-count').textContent = '새가족 ' + n + '명';
  box.innerHTML = found.map(nfFamilyHtml).join('') ||
    '<p>조건에 맞는 새가족이 없어요.' + (nfFind.helper ? ' 섬김이 칸을 비우면 모두 보여요.' : '') + '</p>';
  box.querySelectorAll('.nfc-person input').forEach(function (x) { x.addEventListener('change', function () { nfSave(x); }); });
}
function nfLoad() {
  var u = loadUser(); if (!u) return renderEntryScreen();
  var my = ++nfState.seq;
  document.getElementById('nfc-list').innerHTML = '<p>불러오는 중이에요…</p>';
  api.nfCheckList(u.user_id, menuDevice()).then(function (d) {
    if (my !== nfState.seq || !document.getElementById('nfc-list')) return;
    nfState.families = d.families || [];
    if (nfFind.helper === null) {
      nfFind.helper = d.me || '';
      document.getElementById('nfc-helper').value = nfFind.helper;
    }
    nfShow();
  }, function () {
    if (my !== nfState.seq || !document.getElementById('nfc-list')) return;
    document.getElementById('nfc-list').innerHTML = '<p>지금은 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>';
  });
}
function renderNfCheck() {
  if (!loadUser()) return renderEntryScreen();
  wcShell('새가족 교육현황', renderSummary,
    '<section class="wc-panel" aria-label="조회 조건">' +
    '<input id="nfc-helper" type="search" maxlength="20" placeholder="섬김이 이름 (비우면 전체)" aria-label="섬김이 이름" value="' + wcEsc(nfFind.helper || '') + '">' +
    '<input id="nfc-name" type="search" maxlength="20" placeholder="새가족 · 인도자(전도자) 이름" aria-label="새가족 또는 인도자 이름" value="' + wcEsc(nfFind.name) + '">' +
    '<div class="wc-chips nfc-states" role="group" aria-label="교육 상태">' + NF_STATES.map(function (s) {
      return '<button type="button" data-state="' + s[0] + '" aria-pressed="' + (nfFind.state === s[0]) + '">' + s[1] + '</button>';
    }).join('') + '</div></section><p class="wc-count" id="nfc-count" aria-live="polite"></p><div id="nfc-list"></div>');
  var chips = document.querySelectorAll('.wc-chips button');
  ['helper', 'name'].forEach(function (k) {
    var input = document.getElementById('nfc-' + k);
    input.addEventListener('input', function () {
      nfFind[k] = input.value;
      if (document.getElementById('nfc-count').textContent) nfShow();
    });
  });
  chips.forEach(function (c) {
    c.addEventListener('click', function () {
      nfFind.state = c.dataset.state;
      chips.forEach(function (x) { x.setAttribute('aria-pressed', String(x === c)); });
      if (document.getElementById('nfc-count').textContent) nfShow();
    });
  });
  nfLoad();
}
function openNfCheck() { return openMenuGate('welcome', renderNfCheck); }
