// 새가족 교육현황(2026-12-29 · 설계 docs/superpowers/specs/2026-12-29-newfamily-edu-check-design.md) — 지연 파일.
//   틀(wcShell · wcEsc · wcDayLabel)은 js/welcome-card.js 것을 쓴다. ⚠️ 새가족 목록은 기기에 저장하지 않는다.
// 상태(한 분에 하나) — 교회 어드민 nf-rules.ts stageOf 와 같은 차례
var NF_STATUS = [['before', '교육전'], ['learning', '교육중'], ['class', '통합교육'], ['done', '수료완료'], ['stop', '교육중단'], ['none', '대상아님']];
var NF_STATES = [['', '전체']].concat(NF_STATUS);
// 수료 대상이 아니면 대상아님(어드민의 「정보만」과 같다) · 그다음 중단 · 그 밖에는 가장 뒤의 단계
function nfStatus(p) {
  if (p.target === false) return 'none';
  if (p.stoppedOn || p.stoppedAdmin) return 'stop';
  if (p.doneOn || p.certified) return 'done';
  if (p.classOn) return 'class';
  if (p.learningOn) return 'learning';
  return 'before';
}
function nfLabel(key) { return (NF_STATUS.filter(function (s) { return s[0] === key; })[0] || ['', ''])[1]; }
// 조회 조건 — 화면을 다시 열어도 남는다(기기에는 저장하지 않는다). helper 가 null 이면 아직 내 이름을 넣기 전.
var nfFind = { helper: null, name: '', state: '' };
var nfState = { families: [], seq: 0 };

// 이름은 가족(카드) 단위, 섬김이 · 상태는 사람 단위. 섬김이를 두지 않는 가족(자녀 등)은 가족의 섬김이를 따른다.
function nfFilter(families, find) {
  function key(s) { return String(s || '').replace(/\s+/g, ''); }
  var h = key(find.helper), n = key(find.name);
  function mine(p) { return key(p.helper).indexOf(h) >= 0; }
  function shows(f, p) {
    if (find.state && nfStatus(p) !== find.state) return false;
    return !h || mine(p) || (!p.helper && !p.target && f.people.some(mine));
  }
  return families.filter(function (f) {
    return !n || f.people.map(function (p) { return p.name; }).concat(f.guides || []).some(function (x) { return key(x).indexOf(n) >= 0; });
  }).map(function (f) {
    return Object.assign({}, f, { people: f.people.filter(function (p) { return shows(f, p); }) });
  }).filter(function (f) { return f.people.length; });
}
// 환영카드와 같은 틀 — 한 분에 한 카드. 이름 옆 단추가 상태 고르기(어드민에서 중단한 분은 잠금).
function nfCardHtml(f, p) {
  var all = Object.assign({}, f, p);
  var num = wcDigits(p.phone) || wcDigits(p.tel), mobile = wcDigits(p.phone);
  var meta = [wcHeadName(p) || p.relation === '본인' ? '' : p.relation, p.gender, wcAge(p.birth, wcToday()), f.service, p.phone || p.tel].filter(Boolean).join(' · ');
  var guides = (f.guides || []).join(', ');
  // 가족의 카드는 대표 카드에 딸려 보이고, 대표 이름을 적는다
  var head = wcHeadName(p);
  var pick = '<button type="button" class="nfc-pick" aria-haspopup="dialog" aria-label="' + wcEsc(p.name) + ' 교육 상태"' + (p.stoppedAdmin || nfStatus(p) === 'done' ? ' disabled' : '') + '>' +
    nfLabel(nfStatus(p)) + '</button>';
  return '<article class="wc-card nfc-card' + (head ? ' wc-sub' : '') + '" data-id="' + wcEsc(p.id) + '">' + wcCardTop(p, head, wcKin(p), pick, f.regDate) +
    (meta ? '<p class="wc-meta">' + wcEsc(meta) + '</p>' : '') +
    '<p class="wc-who">' + (p.helper || p.target ? '<span><i>섬김이</i>' + wcEsc(p.helper || '아직 없음') + '</span>' : '') +
    '<span><i>인도자</i>' + wcEsc(guides || '스스로') + '</span></p>' +
    '<div class="wc-acts">' + wcAct('call', num ? 'tel:' + num : '', '전화') + wcAct('sms', mobile ? 'sms:' + mobile : '', '문자') + '</div>' +
    wcMoreHtml(all) + '</article>';
}
// 수료완료는 교회 어드민에서만 — 여기서는 고를 수 없고, 수료완료한 분은 잠근다(친구 2026-12-29)
// 상태 고르기 — 교육은 차례가 있어 위에서 아래로 잇고(교육전 → 교육중 → 통합교육 → 수료완료), 흐름을 벗어나는 둘은 아래에 따로. 고르면 바로 저장.
var NF_STEPS = ['before', 'learning', 'class'];
function nfPickerHtml(name, now) {
  var at = NF_STEPS.indexOf(now);
  function choice(key, note) {
    return '<button type="button" data-status="' + key + '" aria-pressed="' + (key === now) + '"><b>' + nfLabel(key) + '</b>' +
      (note ? '<small>' + note + '</small>' : '') + '</button>';
  }
  return '<h3 id="wc-sheet-title">' + wcEsc(name) + ' 님의 교육 상태</h3><p class="nfc-hint">누르면 바로 저장돼요</p><div class="nfc-choices">' +
    '<ol class="nfc-steps">' + NF_STEPS.map(function (k, i) {
      return '<li' + (i < at ? ' class="passed"' : '') + '>' + choice(k, k === now ? '지금' : '') + '</li>';
    }).join('') + '<li class="locked"><span><b>' + nfLabel('done') + '</b><small>교회 어드민에서 처리해요</small></span></li></ol>' +
    '<div class="nfc-off">' + choice('stop', '') + choice('none', '수료 대상에서 빠져요') + '</div></div>' +
    '<div class="wc-sheet-foot"><button type="button" class="wc-cancel">닫기</button></div>';
}
function nfOpenPicker(p, button) {
  var now = nfStatus(p);
  var m = wcSheet(nfPickerHtml(p.name, now));
  m.querySelector('.wc-cancel').addEventListener('click', wcClosePicker);
  m.querySelectorAll('.nfc-choices button').forEach(function (b) {
    b.addEventListener('click', function () { wcClosePicker(); if (b.dataset.status !== now) nfSave(p, b.dataset.status, button); });
  });
  (m.querySelector('[aria-pressed="true"]') || m.querySelector('.wc-cancel')).focus();
}
// 저장 — 답이 온 뒤에야 글이 바뀐다. 지금 화면에서는 조건에 안 맞게 된 카드를 바로 지우지 않는다.
function nfSave(p, status, button) {
  var u = loadUser(); if (!u) return;
  button.disabled = true;
  api.nfCheckSet(u.user_id, menuDevice(), p.id, status).then(function (d) {
    ['learningOn', 'classOn', 'doneOn', 'stoppedOn', 'target'].forEach(function (k) { p[k] = d[k]; });
    button.disabled = false;
    button.textContent = nfLabel(nfStatus(p));
  }, function (e) {
    button.disabled = false;
    if (e && (e.code || e.message) === 'locked') { appAlert('수료완료한 분은 여기서 바꿀 수 없어요.'); nfLoad(); return; }
    appAlert('저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.');
  });
}
function nfShow() {
  var box = document.getElementById('nfc-list'); if (!box) return;
  var groups = nfFilter(nfState.families, nfFind).map(function (f) {
    return f.people.map(function (p) { return [f, p]; }).sort(function (a, b) { return (wcHeadName(a[1]) ? 1 : 0) - (wcHeadName(b[1]) ? 1 : 0); });
  });
  var cards = [].concat.apply([], groups);
  document.getElementById('nfc-count').textContent = '새가족 ' + cards.length + '명';
  box.innerHTML = wcFamiliesHtml(groups, function (c) { return nfCardHtml(c[0], c[1]); }) ||
    '<p>조건에 맞는 새가족이 없어요.' + (nfFind.helper ? ' 섬김이 칸을 비우면 모두 보여요.' : '') + '</p>';
  box.querySelectorAll('.nfc-pick').forEach(function (b, i) { b.addEventListener('click', function () { nfOpenPicker(cards[i][1], b); }); });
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
      var input = document.getElementById('nfc-helper');
      input.value = nfFind.helper;
      input.nextElementSibling.textContent = wcMineLabel(input.value);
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
    '<section class="wc-panel wc-search" aria-label="조회 조건"><h3 class="wc-title">조회 조건</h3>' +
    wcHelperField('nfc-helper', nfFind.helper || '') +
    '<label class="wc-field wc-top"><span>새가족 · 인도자(전도자) 이름</span><input id="nfc-name" type="search" maxlength="20" placeholder="이름 찾기" value="' + wcEsc(nfFind.name) + '"></label>' +
    '<div class="wc-chips nfc-states" role="group" aria-label="교육 상태">' + NF_STATES.map(function (s) {
      return '<button type="button" data-state="' + s[0] + '" aria-pressed="' + (nfFind.state === s[0]) + '">' + s[1] + '</button>';
    }).join('') + '</div></section><h3 class="wc-result" id="nfc-count" aria-live="polite"></h3><div id="nfc-list"></div>');
  var chips = document.querySelectorAll('.nfc-states button');
  wcMineBind('nfc-helper');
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
