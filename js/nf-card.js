// 새가족 카드(2026-12-31 · 설계 docs/superpowers/specs/2026-12-31-newfamily-card-app-design.md) — 지연 파일.
//   틀(wcShell · wcEsc · wcDayLabel · wcPickDay · wcToday)은 js/welcome-card.js 것. ⚠️ 새가족 정보는 기기에 저장하지 않는다.
//   저장 규칙은 서버(api/nf-card.ts)가 본다 — 여기서는 모으고 보여 줄 뿐. 지우기 · 사진 · 섬김이 배정은 교회 어드민.
var NK_SERVICES = ['1부', '2부', '3부', '찬양', '수요', '그 밖'];
var NK_ERR = {
  'no-consent': '아래 「개인정보 제공에 동의합니다」를 확인해 주세요.', 'no-name': '이름을 적어 주세요.',
  'no-target': '수료 대상 「예 / 아니오」를 사람마다 골라 주세요.', 'bad-phone': '전화번호를 다시 확인해 주세요.',
  'bad-birth': '생년월일을 1959-10-15 처럼 적어 주세요.', 'bad-guide': '인도자 이름을 적어 주세요.',
  'bad-name': '이름·목장에는 따옴표·쉼표·괄호를 쓸 수 없어요.', 'too-long': '글자가 너무 길어요.',
  'bad-date': '등록일을 확인해 주세요.', 'self-and-guide': '「스스로 오심」이면 인도자 칸을 비워 주세요.',
  changed: '그사이 다른 분이 이 카드를 고쳤어요. 목록에서 다시 열어 주세요.', 'not-found': '카드를 찾지 못했어요. 목록에서 다시 열어 주세요.'
};
var nkState = { cards: [], name: '', seq: 0 };

// 등록일 글 — 주일은 요일을 적지 않는다(친구 2026-12-31)
function nkDayLabel(ymd) { return wcDayLabel(ymd).replace(' 주일', ''); }
function nkPickService(button) {
  var now = button.value;
  var m = wcSheet('<h3 id="wc-sheet-title">예배</h3><div class="wc-times">' + NK_SERVICES.concat('').map(function (s) {
    return '<button type="button" data-v="' + s + '" aria-pressed="' + (s === now) + '">' + (s || '고르지 않음') + '</button>';
  }).join('') + '</div><div class="wc-sheet-foot"><button type="button" class="wc-cancel">닫기</button></div>');
  m.querySelector('.wc-times').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    wcClosePicker(); button.value = b.dataset.v; button.textContent = b.dataset.v || '고르기'; button.focus();
  });
  m.querySelector('.wc-cancel').addEventListener('click', wcClosePicker);
  (m.querySelector('[aria-pressed="true"]') || m.querySelector('.wc-times button')).focus();
}
function nkBlankPerson(first) { return { id: '', relation: first ? '본인' : '', name: '', gender: '', birth: '', birthLunar: false, phone: '', tel: '', baptized: 'unknown', target: null }; }
function nkBlankCard(today) {
  return { id: '', base: '', regDate: today, service: '', address: '', carNo: '', note: '', selfCome: false, draft: false, people: [nkBlankPerson(true)], guides: [] };
}
// 숫자를 적는 대로 1959-10-15 꼴로
function nkDash(s) {
  var d = String(s || '').replace(/\D/g, '').slice(0, 8);
  return d.slice(0, 4) + (d.length > 4 ? '-' + d.slice(4, 6) : '') + (d.length > 6 ? '-' + d.slice(6) : '');
}
function nkFilter(cards, name) {
  var n = String(name || '').replace(/\s+/g, '');
  return !n ? cards : cards.filter(function (c) { return c.names.some(function (x) { return String(x).replace(/\s+/g, '').indexOf(n) >= 0; }); });
}
function nkSeg(key, opts, value, label) {
  return '<div class="wc-chips nfk-seg" data-seg="' + key + '" role="group" aria-label="' + label + '">' + opts.map(function (o) {
    return '<button type="button" data-v="' + o[0] + '" aria-pressed="' + (String(value) === o[0]) + '">' + o[1] + '</button>';
  }).join('') + '</div>';
}
function nkInput(k, label, value, attrs) {
  return '<label class="nfk-f"><span>' + label + '</span><input data-f="' + k + '" value="' + wcEsc(value) + '" autocomplete="off" ' + (attrs || '') + '></label>';
}
// 섬김이 · 교육 상태(보기만) — 수료 대상이 아니고 섬김이도 없는 분은 상태만
function nkProgressText(p) {
  return [p.helper ? '섬김이 ' + p.helper : p.status === '대상아님' ? '' : '섬김이 아직 없음', p.status].filter(Boolean).join(' · ');
}
// 목록의 이름 옆 「여 · 81세」 · 전도자(인도자) 줄
function nkWho(p) { return [p.gender, wcAge(p.birth, wcToday())].filter(Boolean).join(' · '); }
function nkGuideText(c) {
  if (c.selfCome) return '전도자 없이 스스로 오심';
  var g = (c.guides || []).map(function (x) { return x.name + (x.mok ? ' (' + x.mok + ')' : ''); }).join(', ');
  return g ? '전도자 ' + g : '';
}
// 환영카드와 같은 모양 — 대표 카드 아래에 함께 등록한 가족이 딸린 카드로. 어느 카드를 눌러도 같은 등록 카드가 열린다.
function nkItemHtml(c) {
  var people = c.people || c.names.map(function (n) { return { name: n }; });   // 옛 서버는 이름만 준다
  var head = people.filter(function (p) { return p.relation === '본인'; })[0] || people[0];
  var family = people.filter(function (p) { return p !== head; });
  function span(cls, text) { return text ? '<span class="' + cls + '">' + wcEsc(text) + '</span>' : ''; }
  function card(p, sub) {
    var tag = sub ? head.name + ' 님의 ' + (p.relation || '가족') : family.length ? '대표 · 가족 ' + family.length + '명' : '';
    var body = (sub ? '' : span('', nkDayLabel(c.regDate) + (c.service ? ' · ' + c.service : '') + (c.draft ? ' · 마저 채울 카드' : '')) +
      span('', nkGuideText(c))) + (p.status ? span('nfk-state', nkProgressText(p)) : '');
    return '<button type="button" class="wc-card nfc-card nfk-item' + (sub ? ' wc-sub' : '') + '" data-id="' + wcEsc(c.id) + '">' +
      '<span class="wc-card-head wc-one"><b class="wc-name">' + wcEsc(p.name) + '</b>' + span('wcw-meta', nkWho(p)) +
      (tag ? '<span class="wc-line"><span class="wc-kin">' + wcEsc(tag) + '</span></span>' : '') + '</span>' +
      (body ? '<span class="nfk-body">' + body + '</span>' : '') + '</button>';
  }
  return '<div class="wc-family">' + card(head, false) + family.map(function (p) { return card(p, true); }).join('') + '</div>';
}
function nkPersonHtml(p, i) {
  var first = i === 0;
  return '<section class="wc-panel nfk-person" data-person data-id="' + wcEsc(p.id) + '">' +
    '<h3 class="wc-title">' + (first ? '새가족 본인' : '가족 ' + i) + (!first && !p.id ? ' <button type="button" class="nfk-x" data-del>빼기</button>' : '') + '</h3>' +
    (p.id && p.status ? '<p class="nfk-progress">' + wcEsc(nkProgressText(p)) + '</p>' : '') +
    (first ? '' : nkInput('relation', '관계', p.relation, 'maxlength="10" placeholder="예: 배우자 · 자녀"')) +
    '<div class="nfk-pair">' + nkInput('name', '이름', p.name, 'maxlength="20"') +
    '<div class="nfk-f"><span>성별</span>' + nkSeg('gender', [['남', '남'], ['여', '여']], p.gender, '성별') + '</div></div>' +
    '<div class="nfk-pair nfk-pair-birth">' + nkInput('birth', '생년월일', p.birth, 'inputmode="numeric" maxlength="10" placeholder="예: 19591015"') +
    '<label class="nfk-check"><input type="checkbox" data-f="birthLunar"' + (p.birthLunar ? ' checked' : '') + '> 음력</label></div>' +
    '<div class="' + (first ? 'nfk-pair' : '') + '">' + nkInput('phone', '휴대전화', p.phone, 'inputmode="tel" maxlength="14"') +
    (first ? nkInput('tel', '전화(집)', p.tel, 'inputmode="tel" maxlength="14"') : '') + '</div>' +
    '<div class="nfk-f"><span>세례</span>' + nkSeg('baptized', [['yes', '받음'], ['no', '안 받음'], ['unknown', '모름']], p.baptized, '세례') + '</div>' +
    '<div class="nfk-f"><span>수료 대상 <small>교육을 받고 등록식에 서실 분 — 아이는 아니오</small></span>' +
    nkSeg('target', [['true', '예'], ['false', '아니오']], p.target === null ? '' : String(p.target), '수료 대상') + '</div></section>';
}
function nkGuideHtml(g, i) {
  return '<div class="nfk-guide" data-guide><b>인도자 ' + (i + 1) + '</b><div class="nfk-pair">' +
    nkInput('gname', '이름', g.name || '', 'maxlength="20"') + nkInput('gmok', '목장', g.mok || '', 'maxlength="20" placeholder="예: 기쁨-25"') + '</div>' +
    nkInput('gphone', '전화', g.phone || '', 'inputmode="tel" maxlength="14"') + '</div>';
}
function nkFormHtml(c) {
  return '<form id="nfk-form" novalidate>' +
    '<section class="wc-panel"><div class="nfk-pair nfk-pair-date"><div class="nfk-f"><span>등록일</span><button type="button" class="wc-pick" id="nfk-date" value="' + wcEsc(c.regDate) + '" aria-haspopup="dialog">' + wcEsc(nkDayLabel(c.regDate)) + '</button></div>' +
    '<div class="nfk-f"><span>예배</span><button type="button" class="wc-pick" data-f="service" value="' + wcEsc(c.service) + '" aria-haspopup="dialog">' + wcEsc(c.service || '고르기') + '</button></div></div></section>' +
    '<div id="nfk-people">' + c.people.map(nkPersonHtml).join('') + '</div>' +
    '<button type="button" class="nfk-add" id="nfk-add">＋ 가족 한 분 더</button>' +
    '<section class="wc-panel">' + nkInput('address', '주소', c.address, 'maxlength="120"') + nkInput('carNo', '차량번호', c.carNo, 'maxlength="20"') +
    '<label class="nfk-check"><input type="checkbox" data-f="selfCome"' + (c.selfCome ? ' checked' : '') + '> 인도자 없이 스스로 오심</label>' +
    '<div id="nfk-guides"' + (c.selfCome ? ' hidden' : '') + '>' + nkGuideHtml(c.guides[0] || {}, 0) + nkGuideHtml(c.guides[1] || {}, 1) + '</div>' +
    '<label class="nfk-f"><span>비고</span><textarea data-f="note" maxlength="500" rows="3">' + wcEsc(c.note) + '</textarea></label>' +
    '<label class="nfk-check"><input type="checkbox" data-f="consent" checked> 카드의 「개인정보 제공에 동의합니다」에 체크하셨어요</label></section>' +
    '<p class="nfk-err" role="alert"></p><div class="wc-send"><button type="submit" class="wc-primary">저장</button></div></form>';
}
function nkRead(form, c) {
  function val(root, k) { var el = root.querySelector('[data-f="' + k + '"]'); return el ? el.value.trim() : ''; }
  function on(root, k) { var el = root.querySelector('[data-f="' + k + '"]'); return !!(el && el.checked); }
  function seg(root, k) { var b = root.querySelector('[data-seg="' + k + '"] [aria-pressed="true"]'); return b ? b.dataset.v : ''; }
  var self = on(form, 'selfCome');
  return {
    card_id: c.id, base: c.base, reg_date: form.querySelector('#nfk-date').value, service: val(form, 'service'), address: val(form, 'address'),
    car_no: val(form, 'carNo'), note: val(form, 'note'), self_come: self, draft: c.draft, consent: on(form, 'consent'),
    people: [].map.call(form.querySelectorAll('[data-person]'), function (el) {
      var t = seg(el, 'target');
      return { id: el.dataset.id, relation: val(el, 'relation'), name: val(el, 'name'), gender: seg(el, 'gender'), birth: val(el, 'birth'),
        birth_lunar: on(el, 'birthLunar'), phone: val(el, 'phone'), tel: val(el, 'tel'), baptized: seg(el, 'baptized') || 'unknown', target: t === '' ? null : t === 'true' };
    }),
    guides: self ? [] : [].map.call(form.querySelectorAll('[data-guide]'), function (el) {
      return { name: val(el, 'gname'), mok: val(el, 'gmok'), phone: val(el, 'gphone') };
    })
  };
}
// 뒤로 — 적던 것이 있으면 한 번 묻는다
function nkRenderForm(card) {
  var first = '';
  wcShell(card.id ? '새가족 카드 고치기' : '새 새가족 카드', function () {
    var form = document.getElementById('nfk-form');
    if (!form || JSON.stringify(nkRead(form, card)) === first) return renderNfCard();
    appConfirm('적던 내용은 저장되지 않아요. 나갈까요?', { okText: '나가기', cancelText: '계속 쓰기' }).then(function (yes) { if (yes) renderNfCard(); });
  }, nkFormHtml(card));
  var form = document.getElementById('nfk-form'), err = form.querySelector('.nfk-err'), save = form.querySelector('.wc-primary');
  var date = form.querySelector('#nfk-date');
  date.addEventListener('click', function () {
    wcPickDay(date.value, function (d) { date.value = d; date.textContent = nkDayLabel(d); date.focus(); }, { min: '2000-01-01', max: wcToday() });
  });
  var service = form.querySelector('[data-f="service"]');
  service.addEventListener('click', function () { nkPickService(service); });
  form.addEventListener('click', function (e) {
    var b = e.target.closest('[data-seg] button');
    if (b) { [].forEach.call(b.parentElement.children, function (x) { x.setAttribute('aria-pressed', String(x === b)); }); return; }
    if (e.target.closest('[data-del]')) { e.target.closest('[data-person]').remove(); return; }
    if (e.target.closest('#nfk-add')) {
      var box = form.querySelector('#nfk-people');
      if (box.children.length >= 8) return;
      box.insertAdjacentHTML('beforeend', nkPersonHtml(nkBlankPerson(false), box.children.length));
      box.lastElementChild.querySelector('input').focus();
    }
  });
  form.addEventListener('input', function (e) {
    var el = e.target;
    if (el.dataset.f === 'birth' && el.selectionStart === el.value.length) el.value = nkDash(el.value);
  });
  form.addEventListener('change', function (e) {
    if (e.target.dataset.f === 'selfCome') form.querySelector('#nfk-guides').hidden = e.target.checked;
  });
  function send(body) {
    var u = loadUser(); if (!u) return renderEntryScreen();
    save.disabled = true; err.textContent = '';
    api.nfCardSave(u.user_id, menuDevice(), body).then(function () {
      if (!form.isConnected) return;
      renderNfCard();
      appAlert('저장했어요.');
    }, function (e) {
      save.disabled = false;
      var code = e && (e.code || e.message);
      if (code === 'dup') {
        appConfirm('이름과 전화 뒷자리가 같은 분이 다른 카드에 있어요. 전에 오셨던 분일 수 있어요 — 그래도 저장할까요?', { okText: '저장하기', cancelText: '닫기' })
          .then(function (yes) { if (yes) { body.force = true; send(body); } });
        return;
      }
      err.textContent = NK_ERR[code] || '저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.';
    });
  }
  form.addEventListener('submit', function (e) { e.preventDefault(); send(nkRead(form, card)); });
  first = JSON.stringify(nkRead(form, card));
}
function nkShow() {
  var box = document.getElementById('nfk-list'); if (!box) return;
  var list = nkFilter(nkState.cards, nkState.name);
  document.getElementById('nfk-count').textContent = '카드 ' + list.length + '장';
  box.innerHTML = list.map(nkItemHtml).join('') || '<p>카드가 없어요.</p>';
  box.querySelectorAll('.nfk-item').forEach(function (b) { b.addEventListener('click', function () { nkOpen(b); }); });
}
function nkOpen(button) {
  var u = loadUser(); if (!u) return renderEntryScreen();
  var my = ++nkState.seq;
  button.disabled = true;
  api.nfCardGet(u.user_id, menuDevice(), button.dataset.id).then(function (d) {
    if (my !== nkState.seq || !button.isConnected) return;
    nkRenderForm(d.card);
  }, function () {
    button.disabled = false;
    appAlert('지금은 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.');
  });
}
function renderNfCard() {
  if (!loadUser()) return renderEntryScreen();
  wcShell('새가족 카드', renderSummary,
    '<button type="button" class="nfk-add" id="nfk-new">＋ 새 카드</button>' +
    '<section class="wc-panel"><label class="nfk-f"><span>이름 찾기</span><input id="nfk-name" type="search" maxlength="20" value="' + wcEsc(nkState.name) + '"></label></section>' +
    '<h3 class="wc-result" id="nfk-count" aria-live="polite"></h3><div id="nfk-list"><p>불러오는 중이에요…</p></div>');
  document.getElementById('nfk-new').addEventListener('click', function () { nkState.seq++; nkRenderForm(nkBlankCard(wcToday())); });
  var input = document.getElementById('nfk-name');
  input.addEventListener('input', function () { nkState.name = input.value; if (document.getElementById('nfk-count').textContent) nkShow(); });
  var u = loadUser(), my = ++nkState.seq;
  api.nfCardList(u.user_id, menuDevice()).then(function (d) {
    if (my !== nkState.seq || !document.getElementById('nfk-list')) return;
    nkState.cards = d.cards || [];
    nkShow();
  }, function () {
    if (my !== nkState.seq || !document.getElementById('nfk-list')) return;
    document.getElementById('nfk-list').innerHTML = '<p>지금은 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>';
  });
}
function openNfCard() { return openMenuGate('welcome', renderNfCard); }
