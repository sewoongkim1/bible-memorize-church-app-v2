// 🌱 새가족 환영카드(2026-12-29 · 설계 docs/superpowers/specs/2026-12-29-newfamily-welcome-card-design.md) — 지연 파일.
//   ⚠️ 새가족 목록은 기기에 저장하지 않는다(메모리에만).
var wcState = { people: [], helpers: [], me: '', blob: null, seq: 0 };

function wcNextSunday(ymd) {
  var d = new Date(ymd + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + (7 - d.getUTCDay() || 7));
  return d.toISOString().slice(0, 10);
}
function wcDayLabel(ymd) {
  var d = new Date(ymd + 'T00:00:00Z'), w = d.getUTCDay();
  var base = (d.getUTCMonth() + 1) + '월 ' + d.getUTCDate() + '일';
  return base + (w === 0 ? ' 주일' : ' (' + '일월화수목금토'[w] + ')');
}
// 달력 — 그 달 1일 앞의 빈 칸('')과 날짜들
function wcMonthCells(ym) {
  var y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7)), out = [];
  for (var i = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(); i > 0; i--) out.push('');
  var n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  for (var d = 1; d <= n; d++) out.push(ym + '-' + (d < 10 ? '0' : '') + d);
  return out;
}
function wcAddMonth(ym, k) {
  return new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1 + k, 1)).toISOString().slice(0, 7);
}
function wcToday() { return new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10); }
function wcEsc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

function wcShell(title, back, body) {
  document.body.style.overflow = '';   // 섬김이 고르기 창을 연 채 화면이 바뀐 때
  var app = document.getElementById('app');
  app.innerHTML = '<div class="wc-wrap"><h2>' + wcEsc(title) + '</h2>' + body +
    '<button type="button" class="wc-back" id="wc-back" aria-label="뒤로">← 뒤로</button></div>';
  document.getElementById('wc-back').addEventListener('click', back);
  window.scrollTo(0, 0);
}
function openWelcome() { return openMenuGate('welcome', renderWelcomeList); }

// 조회 조건 — 카드 화면에 다녀와도 남는다(기기에는 저장하지 않는다)
var wcFind = null;
function wcMonthAgo(ymd) {
  var d = new Date(ymd + 'T00:00:00Z'), day = d.getUTCDate();
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 1);
  var last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.toISOString().slice(0, 10);
}
var WC_SPANS = [['1', '1개월'], ['3', '3개월'], ['12', '1년']];
// 1년은 서버 상한(365일)에 맞춘다
function wcSpanFrom(today, span) {
  if (span === '12') return new Date(Date.parse(today) - 365 * 86400000).toISOString().slice(0, 10);
  var d = today;
  for (var i = 0; i < Number(span); i++) d = wcMonthAgo(d);
  return d;
}
// 조회 조건(교육현황과 같다) — 이름 칸은 새가족 · 가족 · 인도자, 섬김이 칸은 섬김이(섬김이를 두지 않는 가족은 가족의 섬김이).
//   unassigned 면 섬김이 없는 교육 대상만 — 그때 섬김이 칸은 보지 않는다(함께 걸면 늘 0명).
function wcFilter(people, find) {
  function key(s) { return String(s || '').replace(/\s+/g, ''); }
  var h = find.unassigned ? '' : key(find.helper), n = key(find.name);
  function has(list, k) { return list.some(function (x) { return key(x).indexOf(k) >= 0; }); }
  return people.filter(function (p) {
    if (find.unassigned && (p.helper || p.target === false)) return false;
    if (h && !has([p.helper].concat(p.familyHelpers || []), h)) return false;
    var family = (p.family || []).map(function (m) { return m.name; });
    return !n || has([p.name].concat(p.guides || [], family), n);
  });
}
// 섬김이 칸 옆 단추 — 글씨는 「누르면 될 것」: 칸에 이름이 있으면 「전체」(비우기), 비었으면 「본인」(내 이름 넣기).
function wcMineLabel(helper) { return String(helper || '').trim() ? '전체' : '본인'; }
function wcMineNext(helper, me) { return wcMineLabel(helper) === '본인' ? String(me || '') : ''; }
// 조회 조건의 섬김이 칸(환영카드 · 교육현황 · 등록식이 같이 쓴다). 화면에 넣은 뒤 wcMineBind.
function wcHelperField(id, value) {
  return '<div class="wc-field"><span>섬김이</span><input id="' + id + '" type="search" maxlength="20" placeholder="비우면 전체" aria-label="섬김이" value="' + wcEsc(value) + '">' +
    '<button type="button" class="wc-mine" id="' + id + '-mine"></button></div>';
}
// 단추는 칸을 채우거나 비우고 input 을 알린다(거르기는 그 화면의 input 처리). 코드로 칸을 채우면 글씨도 따로 맞춘다.
function wcMineBind(id) {
  var input = document.getElementById(id), button = document.getElementById(id + '-mine');
  function paint() { button.textContent = wcMineLabel(input.value); }
  input.addEventListener('input', paint);
  button.addEventListener('click', function () {
    input.value = wcMineNext(input.value, loadUser().name);
    input.dispatchEvent(new Event('input'));
  });
  paint();
}
// 교육 상태 이름 — 교육현황(js/nf-check.js NF_STATUS)과 같다. 여기서는 보기만 하고 바꾸기는 교육현황에서.
var WC_STATUS = { before: '교육전', learning: '교육중', class: '통합교육', done: '수료완료', stop: '교육중단', none: '대상아님' };
var WC_BAPTIZED = { yes: '받음', no: '안 받음' };
var WC_ICONS = {
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16Z"/><path d="m13 7 4 4"/>',
  call: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"/>',
  sms: '<path d="M21 12a8 8 0 0 1-8 8H4l2-3a8 8 0 1 1 15-5Z"/><path d="M9 11h8M9 14h5"/>',
  card: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 7 9-7"/>'
};
function wcIcon(k) { return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + WC_ICONS[k] + '</svg>'; }
function wcDigits(n) { return String(n || '').replace(/[^0-9+]/g, ''); }
function wcBirth(b, lunar) { return b ? b.replace(/-/g, '.') + (lunar ? ' (음력)' : '') : ''; }
function wcAge(birth, today) {
  if (!birth) return '';
  var n = Number(today.slice(0, 4)) - Number(birth.slice(0, 4)) - (today.slice(5) < birth.slice(5) ? 1 : 0);
  return n >= 0 && n < 130 ? '만 ' + n + '세' : '';
}
function wcTel(n) { return wcDigits(n) ? '<a href="tel:' + wcDigits(n) + '">' + wcEsc(n) + '</a>' : wcEsc(n); }
function wcAct(kind, href, label) {
  return href ? '<a class="wc-act" href="' + href + '">' + wcIcon(kind) + label + '</a>'
    : '<span class="wc-act" aria-disabled="true">' + wcIcon(kind) + label + '</span>';
}
// 「자세히 보기」 — 적힌 칸만. 환영카드와 교육현황이 함께 쓴다.
function wcMoreHtml(p) {
  function row(label, html) { return html ? '<div class="wc-row"><dt>' + label + '</dt><dd>' + html + '</dd></div>' : ''; }
  var family = (p.family || []).map(function (f) {
    // 전화·세례는 교육현황만 보낸다(환영카드의 가족 줄에는 없다)
    var extra = [f.relation, f.gender, wcBirth(f.birth, f.birthLunar), WC_BAPTIZED[f.baptized] ? '세례 ' + WC_BAPTIZED[f.baptized] : ''].filter(Boolean).join(' · ');
    var num = f.phone || f.tel;
    return wcEsc(f.name) + (extra ? ' <small>' + wcEsc(extra) + '</small>' : '') + (num ? '<br>' + wcTel(num) : '');
  }).join('<br>');
  var guideLines = (p.guideInfo || (p.guides || []).map(function (n) { return { name: n }; })).map(function (g) {
    return wcEsc(g.name) + (g.mok ? ' <small>' + wcEsc(g.mok) + '</small>' : '') + (g.phone ? '<br>' + wcTel(g.phone) : '');
  }).join('<br>');
  var more = row('집 전화', p.tel ? wcTel(p.tel) : '') +
    row('생년월일', wcEsc(wcBirth(p.birth, p.birthLunar))) + row('세례', WC_BAPTIZED[p.baptized] || '') +
    row('가족', family) + row('인도자', guideLines) +
    row('비고', wcEsc(p.note).replace(/\n/g, '<br>'));
  return more ? '<details class="wc-more"><summary>자세히 보기</summary><dl>' + more + '</dl></details>' : '';
}
// 가족은 한 덩이로 — 대표(본인) 카드를 앞에, 함께 등록한 가족은 그 아래 딸린 카드로.
function wcGroups(list, keyOf, headOf) {
  var groups = [], at = {};
  list.forEach(function (x) {
    var k = keyOf(x);
    if (at[k] === undefined) { at[k] = groups.length; groups.push([]); }
    groups[at[k]].push(x);
  });
  groups.forEach(function (g) { g.sort(function (a, b) { return (headOf(a) ? 1 : 0) - (headOf(b) ? 1 : 0); }); });
  return groups;
}
function wcFamiliesHtml(groups, card) {
  var i = 0;
  return groups.map(function (g) { return '<div class="wc-family">' + g.map(function (x) { return card(x, i++); }).join('') + '</div>'; }).join('');
}
// 대표가 아닌 가족이면 대표 이름, 대표(또는 혼자)면 ''
function wcHeadName(p) {
  if (p.relation === '본인') return '';
  var h = (p.family || []).filter(function (m) { return m.relation === '본인'; })[0];
  return h ? h.name : '';
}
// 카드 머리 — 대표는 남색 띠, 가족은 「○○○ 님의 배우자」 표. kin 은 대표 카드에 적을 말(없으면 '')
function wcCardTop(p, headName, kin, side, regDate) {
  var tag = headName ? headName + ' 님의 ' + (p.relation || '가족') : kin;
  var name = '<b class="wc-name">' + wcEsc(p.name) + '</b>';
  // regDate 를 안 주면 머리에 날짜를 두지 않는다(환영카드는 인도자 아래줄에 적는다)
  // 「주일」은 뺀다 — 이름 · 날짜 · 표가 한 줄에 들어가야 한다(주일이 아닌 날의 「(수)」는 남긴다)
  var date = regDate ? '<span class="wc-date">' + wcDayLabel(regDate).replace(' 주일', '') + ' 등록</span>' : '';
  // 첫 줄은 늘 이름 · 날짜 · 표 — 덧붙일 말(대표·가족 n명 / ○○○ 님의 배우자)만 둘째 줄에. 가족이 있어도 날짜 자리가 안 바뀐다
  var line = tag ? '<p class="wc-line"><span class="wc-kin">' + wcEsc(tag) + '</span></p>' : '';
  return '<header class="wc-card-head wc-one">' + name + date + side + line + '</header>';
}
function wcKin(p) { var n = (p.family || []).length; return n ? '대표 · 가족 ' + n + '명' : ''; }
// 새가족 카드 — 앞면은 「누구 · 누가 맡나 · 바로 연락」, 나머지 칸은 「자세히」. 적힌 칸만 보인다.
function wcCardHtml(p, i, canAssign) {
  var target = p.target !== false;   // 수료 대상이 아닌 가족은 섬김이를 두지 않는다
  var head = wcHeadName(p);
  var badge = p.helper || !target ? '' : canAssign
    ? '<button type="button" class="wc-badge" aria-haspopup="dialog" aria-label="' + wcEsc(p.name) + ' 섬김이 배정">미배정 <span aria-hidden="true">›</span></button>'
    : '<em class="wc-badge">미배정</em>';
  var meta = [p.gender, wcAge(p.birth, wcToday()), p.service].filter(Boolean).join(' · ');
  var guideInfo = p.guideInfo || (p.guides || []).map(function (n) { return { name: n }; });
  var num = wcDigits(p.phone) || wcDigits(p.tel), mobile = wcDigits(p.phone);
  var change = p.helper && target && canAssign && !p.locked
    ? '<button type="button" class="wc-change" aria-haspopup="dialog" aria-label="' + wcEsc(p.name) + ' 섬김이 바꾸기">바꾸기</button>' : '';
  function row(label, html) { return '<div><dt>' + label + '</dt><dd>' + html + '</dd></div>'; }
  // 앞면 표 — 섬김이(두지 않는 가족은 줄이 없다) · 교육 상태 · 인도자 · 전화 · 등록
  var info = (p.helper ? row('섬김이', '<b>' + wcEsc(p.helper) + '</b>' + change) : badge ? row('섬김이', badge) : '') +
    (WC_STATUS[p.status] ? row('교육', wcEsc(WC_STATUS[p.status])) : '') +
    row('인도자', wcEsc(guideInfo.map(function (g) { return g.name; }).join(', ') || '스스로')) +
    (num ? row('전화', wcEsc(p.phone || p.tel)) : '') +
    row('등록', wcDayLabel(p.regDate)) +
    (p.sentOn ? row('보냄', '<span class="wc-sent">✓ ' + wcDayLabel(p.sentOn) + ' · ' + wcEsc(p.sentBy) + '</span>') : '');
  return '<article class="wc-card wcw' + (head ? ' wc-sub' : '') + '" data-i="' + i + '">' +
    wcCardTop(p, head, wcKin(p), meta ? '<span class="wcw-meta">' + wcEsc(meta) + '</span>' : '') +
    '<dl class="wcw-info">' + info + '</dl>' +
    '<div class="wc-acts">' + wcAct('call', num ? 'tel:' + num : '', '전화') + wcAct('sms', mobile ? 'sms:' + mobile : '', '문자') +
    '<button type="button" class="wc-act wc-make">' + wcIcon('card') + '환영카드</button></div>' +
    wcMoreHtml(p) + '</article>';
}
function wcShowCards() {
  var box = document.getElementById('wc-list'); if (!box) return;
  var found = wcFilter(wcState.people, wcFind);
  document.getElementById('wc-count').textContent = '새가족 ' + found.length + '명';
  var groups = wcGroups(found, function (p) {
    return p.regDate + '|' + [p.name].concat((p.family || []).map(function (m) { return m.name; })).sort().join();
  }, wcHeadName);
  found = [].concat.apply([], groups);   // 그린 차례 — data-i 가 이 차례를 가리킨다
  box.innerHTML = wcFamiliesHtml(groups, function (p, i) {
    return wcCardHtml(p, i, !p.locked && wcState.helpers.length > 0);
  }) || '<p>조건에 맞는 새가족이 없어요.' + (wcFind.helper && !wcFind.unassigned ? ' 섬김이 칸을 비우면 모두 보여요.' : '') + '</p>';
  box.querySelectorAll('.wc-make').forEach(function (b) {
    b.addEventListener('click', function () { renderWelcomeCard(found[Number(b.closest('.wc-card').dataset.i)]); });
  });
  box.querySelectorAll('button.wc-badge, button.wc-change').forEach(function (b) {
    b.addEventListener('click', function () {
      wcOpenPicker(found[Number(b.closest('.wc-card').dataset.i)]);
    });
  });
}
// 이름 옆 「미배정」 · 섬김이 옆 「바꾸기」를 누르면 뜨는 섬김이 고르기 — 시스템 콤보 대신 한 줄 4명(20명까지 화면 스크롤 없이).
//   본인이 명단에 있으면 맨 앞에 둔다. 처음 배정은 본인을 미리 골라 두고, 바꾸기는 지금 분을 표시한다.
function wcClosePicker() {
  var m = document.getElementById('wc-modal'); if (m) m.remove();
  document.body.style.overflow = '';
}
// 가운데 뜨는 창 — 바깥을 누르거나 Esc 로 닫는다
// keep = 바깥을 눌러도 닫지 않는다(적던 글을 잃지 않게)
function wcSheet(html, keep) {
  wcClosePicker();
  var m = document.createElement('div');
  m.id = 'wc-modal'; m.className = 'wc-modal';
  m.innerHTML = '<div class="wc-sheet" role="dialog" aria-modal="true" aria-labelledby="wc-sheet-title">' + html + '</div>';
  document.querySelector('.wc-wrap').appendChild(m);
  document.body.style.overflow = 'hidden';
  m.addEventListener('click', function (e) { if (e.target === m && !keep) wcClosePicker(); });
  m.addEventListener('keydown', function (e) { if (e.key === 'Escape') wcClosePicker(); });
  return m;
}
// 날짜 고르기 — 시스템 달력 대신. range 밖의 날은 못 고르고 주일은 붉게. range = { min, max }(max 없으면 끝없음)
function wcPickDay(value, onPick, range) {
  var min = range.min, max = range.max || '9999-12-31', ym = (value || wcToday()).slice(0, 7);
  var m = wcSheet('<div class="wc-cal-head"><button type="button" data-step="-1" aria-label="지난달">‹</button>' +
    '<h3 id="wc-sheet-title" aria-live="polite"></h3><button type="button" data-step="1" aria-label="다음 달">›</button></div>' +
    '<div class="wc-cal-week" aria-hidden="true">' + '일월화수목금토'.split('').map(function (w) { return '<span>' + w + '</span>'; }).join('') + '</div>' +
    '<div class="wc-cal"></div><div class="wc-sheet-foot"><button type="button" class="wc-cancel">닫기</button></div>');
  var grid = m.querySelector('.wc-cal'), prev = m.querySelector('[data-step="-1"]'), next = m.querySelector('[data-step="1"]');
  function show() {
    m.querySelector('h3').textContent = ym.slice(0, 4) + '년 ' + Number(ym.slice(5, 7)) + '월';
    prev.disabled = ym <= min.slice(0, 7); next.disabled = ym >= max.slice(0, 7);
    grid.innerHTML = wcMonthCells(ym).map(function (d, i) {
      if (!d) return '<span></span>';
      return '<button type="button" data-day="' + d + '" aria-label="' + wcDayLabel(d) + '" aria-pressed="' + (d === value) + '"' +
        (i % 7 === 0 ? ' class="wc-sun"' : '') + (d < min || d > max ? ' disabled' : '') + '>' + Number(d.slice(8)) + '</button>';
    }).join('');
  }
  show();
  m.querySelectorAll('[data-step]').forEach(function (b) {
    b.addEventListener('click', function () { ym = wcAddMonth(ym, Number(b.dataset.step)); show(); if (b.disabled) m.querySelector('.wc-cancel').focus(); });
  });
  grid.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || b.disabled) return;
    wcClosePicker(); onPick(b.dataset.day);
  });
  m.querySelector('.wc-cancel').addEventListener('click', wcClosePicker);
  (grid.querySelector('[aria-pressed="true"]:not([disabled])') || grid.querySelector('button:not([disabled])') || m.querySelector('.wc-cancel')).focus();
}
// 때 고르기 — 시스템 목록 대신. '' = 직접 입력
function wcPickTime(value, onPick) {
  var m = wcSheet('<h3 id="wc-sheet-title">만나는 때</h3><div class="wc-times">' + WC_TIMES.concat('').map(function (t) {
    return '<button type="button" data-time="' + t + '" aria-pressed="' + (t === value) + '">' + (t || '직접 입력') + '</button>';
  }).join('') + '</div><div class="wc-sheet-foot"><button type="button" class="wc-cancel">닫기</button></div>');
  m.querySelector('.wc-times').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    wcClosePicker(); onPick(b.dataset.time);
  });
  m.querySelector('.wc-cancel').addEventListener('click', wcClosePicker);
  (m.querySelector('[aria-pressed="true"]') || m.querySelector('.wc-times button')).focus();
}
function wcOpenPicker(p) {
  var was = p.helper || '';
  var now = wcState.helpers.filter(function (h) { return h.name === was; })[0];
  var picked = was ? '' : wcState.me;
  var list = wcState.helpers.slice().sort(function (x, y) { return (y.id === wcState.me ? 1 : 0) - (x.id === wcState.me ? 1 : 0); });
  var m = wcSheet('<h3 id="wc-sheet-title">' + wcEsc(p.name) + ' 님의 섬김이</h3><p class="wc-names-note">숫자는 교육전·교육중인 분 수</p><div class="wc-names">' +
    list.map(function (h) {
      return '<button type="button" data-id="' + wcEsc(h.id) + '" aria-pressed="' + (h.id === picked) + '"' + (now && h.id === now.id ? ' disabled' : '') + '>' + wcEsc(h.name) +
        (now && h.id === now.id ? '<small>지금</small>' : h.id === wcState.me ? '<small>나</small>' : '') +
        (h.count === undefined ? '' : '<em>' + h.count + '명</em>') + '</button>';
    }).join('') +
    '</div><div class="wc-sheet-foot"><button type="button" class="wc-cancel">닫기</button>' +
    '<button type="button" class="wc-do"' + (picked ? '' : ' disabled') + '>' + (was ? '바꾸기' : '배정하기') + '</button></div>');
  var go = m.querySelector('.wc-do'), names = m.querySelectorAll('.wc-names button');
  m.querySelector('.wc-cancel').addEventListener('click', wcClosePicker);
  names.forEach(function (b) {
    b.addEventListener('click', function () {
      picked = b.dataset.id; go.disabled = false;
      names.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    });
  });
  go.addEventListener('click', function () {
    var u = loadUser(); if (!picked || !u) return;
    go.disabled = true;
    api.welcomeAssign(u.user_id, menuDevice(), p.id, picked, was).then(function (d) {
      // 인원도 함께 옮긴다(다시 불러오지 않고)
      if (p.waiting) wcState.helpers.forEach(function (h) { if (h.id === picked) h.count++; else if (now && h.id === now.id) h.count--; });
      wcClosePicker(); p.helper = d.helper; wcShowCards(); appAlert(d.helper + ' 님을 섬김이로 ' + (was ? '바꿨어요.' : '배정했어요.'));
    }, function (e) {
      go.disabled = false;
      if (e && (e.code || e.message) === 'already') { wcClosePicker(); appAlert('그사이 섬김이가 달라졌어요. 목록을 다시 불러올게요.'); wcLoad(); return; }
      if (e && (e.code || e.message) === 'sent') { wcClosePicker(); appAlert('교육 보고서를 보낸 분은 섬김이를 바꿀 수 없어요.'); wcLoad(); return; }
      appAlert('저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.');
    });
  });
  (m.querySelector('[aria-pressed="true"]') || m.querySelector('.wc-names button:not([disabled])') || m.querySelector('.wc-cancel')).focus();
}
function wcLoad() {
  var u = loadUser(); if (!u) return renderEntryScreen();
  var my = ++wcState.seq;
  var box = document.getElementById('wc-list');
  box.innerHTML = '<p>불러오는 중이에요…</p>'; document.getElementById('wc-count').textContent = '';
  api.welcomeList(u.user_id, menuDevice(), wcFind.from, wcFind.to).then(function (d) {
    if (my !== wcState.seq || !document.getElementById('wc-list')) return;
    // 옛 서버는 기간을 모른다 — 화면에서도 한 번 거른다
    wcState.helpers = d.helpers || []; wcState.me = d.me || '';
    wcState.people = (d.people || []).filter(function (p) { return p.regDate >= wcFind.from && p.regDate <= wcFind.to; });
    wcShowCards();
  }, function () {
    if (my !== wcState.seq || !document.getElementById('wc-list')) return;
    document.getElementById('wc-list').innerHTML = '<p>지금은 불러오지 못했어요. 날짜를 다시 고르거나 잠시 뒤 다시 열어 주세요.</p>';
  });
}
function renderWelcomeList() {
  if (!loadUser()) return renderEntryScreen();
  var today = wcToday();
  // 섬김이 칸의 처음 값은 로그인한 사람 이름
  if (!wcFind) wcFind = { from: wcMonthAgo(today), to: today, helper: loadUser().name, name: '', unassigned: false };
  var min = new Date(Date.parse(today) - 365 * 86400000).toISOString().slice(0, 10);
  function date(id, label, value) {
    return '<button type="button" class="wc-pick" id="' + id + '" value="' + value + '" aria-haspopup="dialog" aria-label="' + label + ' ' + value + '">' +
      value.replace(/-/g, '.') + '</button>';
  }
  // 고른 날을 단추에 적는다
  function setDate(id, label, value) {
    var b = el(id); b.value = value; b.textContent = value.replace(/-/g, '.'); b.setAttribute('aria-label', label + ' ' + value);
  }
  function setRange() { setDate('wc-from', '등록일 부터', wcFind.from); setDate('wc-to', '등록일 까지', wcFind.to); }
  wcShell('새가족 환영카드', renderSummary,
    '<section class="wc-panel wc-search" aria-label="조회 조건"><h3 class="wc-title">조회 조건</h3>' +
    wcHelperField('wc-helper', wcFind.helper) +
    '<label class="wc-field wc-top"><span>새가족 · 인도자(전도자) 이름</span><input id="wc-name" type="search" maxlength="20" placeholder="이름 찾기" value="' + wcEsc(wcFind.name) + '"></label>' +
    '<div class="wc-chips" role="group" aria-label="등록 기간">' + WC_SPANS.map(function (n) {
      return '<button type="button" data-span="' + n[0] + '" aria-pressed="' + (wcFind.from === wcSpanFrom(today, n[0]) && wcFind.to === today) + '">' + n[1] + '</button>';
    }).join('') + '</div>' +
    '<div class="wc-range">' + date('wc-from', '등록일 부터', wcFind.from) + '<span aria-hidden="true">~</span>' + date('wc-to', '등록일 까지', wcFind.to) + '</div>' +
    '<label class="wc-check"><input type="checkbox" id="wc-un"' + (wcFind.unassigned ? ' checked' : '') + '> 섬김이 미배정만 보기</label>' +
    '</section><h3 class="wc-result" id="wc-count" aria-live="polite"></h3><div id="wc-list"></div>');
  var el = function (id) { return document.getElementById(id); };
  var chips = document.querySelectorAll('.wc-chips button');
  function marks() {
    chips.forEach(function (c) { c.setAttribute('aria-pressed', String(wcFind.to === today && wcFind.from === wcSpanFrom(today, c.dataset.span))); });
  }
  // 앞뒤가 뒤집히면 다른 쪽도 같은 날로 맞춘다
  ['from', 'to'].forEach(function (key) {
    el('wc-' + key).addEventListener('click', function () {
      wcPickDay(wcFind[key], function (d) {
        wcFind[key] = d;
        if (wcFind.from > wcFind.to) wcFind[key === 'from' ? 'to' : 'from'] = d;
        setRange(); marks(); wcLoad(); el('wc-' + key).focus();
      }, { min: min, max: today });
    });
  });
  chips.forEach(function (c) {
    c.addEventListener('click', function () {
      wcFind.from = wcSpanFrom(today, c.dataset.span); wcFind.to = today;
      setRange(); marks(); wcLoad();
    });
  });
  ['helper', 'name'].forEach(function (k) {
    el('wc-' + k).addEventListener('input', function () { wcFind[k] = el('wc-' + k).value; if (el('wc-count').textContent) wcShowCards(); });
  });
  wcMineBind('wc-helper');
  el('wc-un').addEventListener('change', function () { wcFind.unassigned = el('wc-un').checked; if (el('wc-count').textContent) wcShowCards(); });
  wcLoad();
}

function wcImg(src) {
  return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = src; });
}
// 글꼴(OFL · files/fonts/*-OFL.txt)은 카드 화면에서, 고른 모양에 필요한 것만 받는다. 못 받으면 기본 글꼴로 그리고 다음에 다시 받는다.
// 고운돋움은 굵기가 하나뿐이라 굵은 글씨는 브라우저가 두껍게 만들어 그린다.
var WC_FACES = { WcRound: [['GowunDodum-400', '400']], WcBatang: [['GowunBatang-400', '400'], ['GowunBatang-700', '700']] };
var wcFontWait = {};
function wcFonts(names) {
  return Promise.all(names.map(function (n) {
    if (!wcFontWait[n]) {
      wcFontWait[n] = Promise.all(WC_FACES[n].map(function (f) {
        return new FontFace(n, 'url(files/fonts/' + f[0] + '.woff)', { weight: f[1] }).load()
          .then(function (face) { document.fonts.add(face); });
      })).catch(function () { delete wcFontWait[n]; });
    }
    return wcFontWait[n];
  }));
}
var WC_ROUND = 'WcRound, "Noto Sans KR", sans-serif', WC_BATANG = 'WcBatang, "Nanum Myeongjo", serif';
// 셋의 바탕 — 가운데는 밝고 가장자리로 갈수록 꽃빛이 도는 둥근 번짐(색만 다르다)
function wcGlow(mid, soft, edge) {
  return function (c) {
    c.save(); c.translate(540, 594); c.scale(620, 760);
    var bg = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    bg.addColorStop(0.55, mid); bg.addColorStop(0.82, soft); bg.addColorStop(1, edge);
    c.fillStyle = bg; c.fillRect(-2, -2, 4, 4); c.restore();
  };
}
// 카드 모양 여섯 — 글자 내용·자리는 같고 바탕·그림·색·글꼴만 다르다. 원본 자료/newfamily/welcome/.
//   art: [잎 번호, 높이, 왼쪽(없으면 null), 오른쪽, 위, 돌리는 각, 좌우 뒤집기]
//   bg: 바탕 그림 한 장(1080×1350 · img/frame/card-*.webp · Gemini 로 글자 없이 만든 것 2026-12-30). back(c, 그림) 이 그린다.
var WC_THEMES = {
  flower: { label: '들꽃', fonts: ['WcRound'], head: WC_ROUND, body: WC_ROUND,
    ink: '#3f2b23', title: '#a84a2e', sub: '#7a5646', verse: '#7a5646',
    art: [[7, 640, -135, 0, 770, 14], [4, 640, null, -135, 770, -14], [7, 360, null, -55, -45, 204], [4, 360, -55, 0, -45, 156]],
    back: wcGlow('#fffaf3', '#fdeadd', '#f8d9cb'),
    divider: function (c) {
      c.fillStyle = '#e9a993';
      [505, 540, 575].forEach(function (x) { c.beginPath(); c.arc(x, 754, 6.5, 0, Math.PI * 2); c.fill(); });
    } },
  lily: { label: '백합', fonts: ['WcBatang'], head: WC_BATANG, body: WC_BATANG,
    ink: '#3a2e1a', title: '#82530f', sub: '#6b5728', verse: '#6b5728',
    art: [[8, 560, -135, 0, 850, 12], [9, 540, null, -120, 865, -6, true], [9, 330, null, -55, -40, 204], [8, 330, -70, 0, -45, 156]],
    back: wcGlow('#fffcf3', '#fbf0cf', '#f3dfae'),
    divider: function (c) {
      c.fillStyle = '#e3c378'; c.fillRect(457, 752, 64, 4); c.fillRect(559, 752, 64, 4);
      c.beginPath(); c.arc(540, 754, 7, 0, Math.PI * 2); c.fill();
    } },
  leaf: { label: '잎사귀', fonts: ['WcRound', 'WcBatang'], head: WC_BATANG, body: WC_ROUND,
    ink: '#1d2a1f', title: '#2f4d2c', sub: '#465040', verse: '#465040',
    art: [[3, 580, -115, 0, 830, 14], [2, 560, null, -170, 840, -14, true], [2, 350, null, -100, -55, 204], [3, 360, -65, 0, -50, 156]],
    back: wcGlow('#fffdf8', '#edf1e4', '#d8e0cb'),
    divider: function (c) { c.fillStyle = '#b9a46a'; c.fillRect(500, 752, 80, 3); } },
  navy: { label: '남색', fonts: ['WcBatang'], head: WC_BATANG, body: WC_BATANG,
    ink: '#f6efdd', title: '#e8c877', sub: '#c9b98f', verse: '#d9c48d', art: [], bg: 'img/frame/card-navy.webp',
    back: function (c, img) {
      c.drawImage(img, 0, 0, 1080, 1350);
      // 교회 마크(남색 글자)가 보이게 밝은 받침
      c.fillStyle = '#f7f1e3'; c.beginPath(); c.moveTo(410, 1158); c.arc(670, 1218, 60, -Math.PI / 2, Math.PI / 2); c.arc(410, 1218, 60, Math.PI / 2, -Math.PI / 2); c.fill();
    },
    divider: function (c) {
      c.fillStyle = '#d9b866'; c.fillRect(470, 753, 52, 2); c.fillRect(558, 753, 52, 2);
      c.save(); c.translate(540, 754); c.rotate(Math.PI / 4); c.fillRect(-6, -6, 12, 12); c.restore();
    } },
  young: { label: '청년', fonts: ['WcRound'], head: WC_ROUND, body: WC_ROUND,
    ink: '#2b2a4a', title: '#5b46d6', sub: '#6d6a92', verse: '#55527c', art: [], bg: 'img/frame/card-young.webp',
    back: function (c, img) { c.drawImage(img, 0, 0, 1080, 1350); },
    divider: function (c) {
      ['#ff8a75', '#8b7cf0', '#4fc7b0'].forEach(function (color, i) { c.fillStyle = color; c.beginPath(); c.arc(505 + i * 35, 754, 7, 0, Math.PI * 2); c.fill(); });
    } },
  faith: { label: '십자가', fonts: ['WcBatang'], head: WC_BATANG, body: WC_BATANG,
    ink: '#2c2a33', title: '#1f3a66', sub: '#7a6a44', verse: '#6e5a2a', art: [], bg: 'img/frame/card-faith.webp',
    back: function (c, img) {
      c.drawImage(img, 0, 0, 1080, 1350);
      // 이름 뒤에 은은한 빛 — 위 십자가의 아랫부분이 이름과 겹치지 않게
      c.save(); c.translate(540, 180); c.scale(1, 0.34);
      var g = c.createRadialGradient(0, 0, 0, 0, 0, 300);
      g.addColorStop(0, 'rgba(253,249,240,1)'); g.addColorStop(0.72, 'rgba(253,249,240,.97)'); g.addColorStop(1, 'rgba(253,249,240,0)');
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, 300, 0, Math.PI * 2); c.fill(); c.restore();
    },
    divider: function (c) {
      c.fillStyle = '#b8953f'; c.fillRect(470, 753, 52, 2); c.fillRect(558, 753, 52, 2); c.fillRect(538, 740, 4, 28); c.fillRect(530, 748, 20, 4);
    } }
};
var WC_TIMES = ['2부 예배 전', '2부 예배 후', '3부 예배 전', '3부 예배 후'];
function wcHelperName(userName) { var n = String(userName || '').trim(); return n ? n + ' 섬김이' : ''; }
var WC_MESSAGE = '고척교회 가족이 되신 것을\n마음 다해 환영합니다.';
// 카드 인사말 줄 나누기 — 적은 줄바꿈은 지키고, 넓으면 띄어쓰기에서(한 낱말이 길면 글자에서) 나눈다.
function wcWrap(text, max, width) {
  var out = [];
  String(text || '').split('\n').forEach(function (para) {
    var line = '';
    para.trim().split(/\s+/).forEach(function (word) {
      if (!word) return;
      var next = line ? line + ' ' + word : word;
      if (width(next) <= max) { line = next; return; }
      if (line) out.push(line);
      line = '';
      Array.from(word).forEach(function (ch) {
        if (line && width(line + ch) > max) { out.push(line); line = ''; }
        line += ch;
      });
    });
    if (line) out.push(line);
  });
  return out;
}
// 1080×1350
function wcDraw(cv, v) {
  var t = WC_THEMES[v.theme] || WC_THEMES.flower;
  var imgs = [wcImg('img/logo-gocheok.png')].concat(t.art.map(function (a) { return wcImg('img/frame/leaf' + a[0] + '.webp'); }), t.bg ? [wcImg(t.bg)] : []);
  return Promise.all([Promise.all(imgs), wcFonts(t.fonts)]).then(function (r) {
    var logo = r[0][0];
    cv.width = 1080; cv.height = 1350;
    var c = cv.getContext('2d');
    t.back(c, t.bg ? r[0][r[0].length - 1] : null);
    t.art.forEach(function (a, i) {
      var img = r[0][i + 1], h = a[1], w = img.width * h / img.height;
      var left = a[2] !== null ? a[2] : 1080 - a[3] - w;
      c.save(); c.translate(left + w / 2, a[4] + h / 2); if (a[6]) c.scale(-1, 1); c.rotate(a[5] * Math.PI / 180);
      c.drawImage(img, -w / 2, -h / 2, w, h); c.restore();
    });
    c.textAlign = 'center'; c.textBaseline = 'middle';
    // 글자는 모두 굵게(2026-12-29 친구) — 고운돋움은 굵은 파일이 없어 같은 색으로 획을 덧그린다. 바탕(명조)은 700 파일.
    function setFont(size, head) {
      var family = head ? t.head : t.body, round = family === WC_ROUND;
      c.font = (round ? '400 ' : '700 ') + size + 'px ' + family;
      return round;
    }
    // y 는 글줄의 가운데. heavy = 제목 · 이름처럼 더 굵게
    function text(s, y, size, color, head, heavy) {
      var round = setFont(size, head);
      while (size > 20 && c.measureText(s).width > 780) { size -= 2; setFont(size, head); }
      c.fillStyle = color; c.fillText(s, 540, y);
      if (round || heavy) {
        c.strokeStyle = color; c.lineJoin = 'round'; c.lineWidth = size * (heavy ? 0.034 : 0.022); c.strokeText(s, 540, y);
      }
    }
    text(v.name + ' 님', 150, 60, t.ink, true, true);
    text('어서 오세요', 268, 116, t.title, true, true);
    // 인사말 — 제목과 구분선 사이에 가운데로. 길면 글자를 줄여 네 줄까지.
    var size = 50, lines;
    var wrap = function () {
      setFont(size, false);
      return wcWrap(v.message || WC_MESSAGE, 780, function (s) { return c.measureText(s).width; });
    };
    while ((lines = wrap()).length > 3 && size > 42) size -= 2;
    while (lines.length > 4 && size > 30) { size -= 2; lines = wrap(); }
    lines = lines.slice(0, 4);
    var gap = size * (lines.length > 3 ? 1.55 : 1.7);
    lines.forEach(function (l, i) { text(l, 468 + (i - (lines.length - 1) / 2) * gap, size, t.ink); });
    c.save(); c.translate(0, -124); t.divider(c); c.restore();   // 구분선은 y 630
    text('함께할 섬김이', 696, 36, t.sub);
    text(v.helper, 770, 70, t.ink, true, true);
    text('만나는 곳', 870, 36, t.sub);
    text(v.place, 944, 70, t.ink, true, true);
    text(v.day + (v.time ? ' · ' + v.time : ''), 1042, 48, t.ink, false, true);
    text('“너희도 서로 받으라” · 로마서 15장 7절', 1122, 34, t.verse, true);
    // 교회 마크는 맨 아래에 가로로 — 세로 로고 파일에서 마크(위)와 글자(아래)를 잘라 나란히 놓는다
    var mh = 96, th = 50, mw = logo.width * mh / 487, tw = logo.width * th / 99, lx = 540 - (mw + 16 + tw) / 2;
    c.drawImage(logo, 0, 0, logo.width, 487, lx, 1170, mw, mh);
    c.drawImage(logo, 0, 506, logo.width, 99, lx + mw + 16, 1170 + (mh - th) / 2, tw, th);
    return new Promise(function (ok, no) { cv.toBlob(function (b) { if (b) ok(b); else no(new Error('blob')); }, 'image/png'); });
  });
}

function renderWelcomeCard(p) {
  var me = wcHelperName((loadUser() || {}).name), theme = 'flower';
  var day = wcNextSunday(wcToday());
  function field(id, label, value) {
    return '<label class="wc-field"><span>' + label + '</span><input id="' + id + '" type="text" value="' + wcEsc(value) + '" maxlength="30"></label>';
  }
  // 누르면 창이 뜨는 칸 — 값은 단추의 value 에 둔다
  function pickField(id, label, value, text) {
    return '<label class="wc-field"><span>' + label + '</span><button type="button" class="wc-pick" id="' + id + '" value="' + wcEsc(value) +
      '" aria-haspopup="dialog">' + wcEsc(text) + '</button></label>';
  }
  wcShell(p.name + ' 님께 보내기', renderWelcomeList,
    '<section class="wc-panel"><h3 class="wc-title">카드에 적을 내용</h3>' + field('wc-helper', '섬김이', me) + field('wc-place', '장소', '4층 새가족실') +
    pickField('wc-day', '날짜', day, wcDayLabel(day)) + pickField('wc-when', '때', '2부 예배 후', '2부 예배 후') +
    '<label class="wc-field" id="wc-time-wrap" hidden><span>직접 입력</span><input id="wc-time" type="text" maxlength="30"></label>' +
    '<label class="wc-field wc-top"><span>메시지</span><textarea id="wc-msg" rows="4" maxlength="90">' + wcEsc(WC_MESSAGE) + '</textarea></label>' +
    '</section><h3 class="wc-title wc-step">카드 모양 고르고 보내기</h3><div class="wc-themes" role="group" aria-label="카드 모양">' + Object.keys(WC_THEMES).map(function (k) {
      return '<button type="button" data-theme="' + k + '" aria-pressed="' + (k === theme) + '">' + WC_THEMES[k].label + '</button>';
    }).join('') + '</div>' +
    '<canvas id="wc-cv" style="width:100%;height:auto"></canvas>' +
    '<div class="wc-send"><button type="button" class="wc-primary" id="wc-share" disabled>카톡·문자로 보내기</button>' +
    '<button type="button" class="wc-second" id="wc-save" disabled>그림 저장</button>' +
    '<button type="button" class="wc-second" id="wc-done">보냈어요</button></div>');
  var el = function (id) { return document.getElementById(id); };
  var file = null, timer = 0, gen = 0;
  // ⚠️ 아이폰은 누른 손길 안에서만 공유 창이 열린다 — 그림은 미리 만들어 둔다.
  function redraw() {
    var my = ++gen; file = null; el('wc-share').disabled = true; el('wc-save').disabled = true;
    var cv = document.createElement('canvas');
    wcDraw(cv, { theme: theme, name: p.name, helper: el('wc-helper').value.trim() || me, place: el('wc-place').value.trim() || '4층 새가족실',
      day: wcDayLabel(el('wc-day').value || day), time: el('wc-when').value || el('wc-time').value.trim(),
      message: el('wc-msg').value.trim() }).then(function (blob) {
      if (my !== gen || !el('wc-cv')) return;
      var view = el('wc-cv'); view.width = 1080; view.height = 1350; view.getContext('2d').drawImage(cv, 0, 0);
      wcState.blob = blob; el('wc-save').disabled = false;
      try { file = new File([blob], '환영카드.png', { type: 'image/png' }); } catch (e) {}
      var can = false; try { can = !!(file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })); } catch (e) {}
      el('wc-share').hidden = !can; el('wc-share').disabled = !can;
    }, function () { if (my === gen) appAlert('카드를 만들지 못했어요. 잠시 뒤 다시 해 주세요.'); });
  }
  ['wc-helper', 'wc-place', 'wc-time', 'wc-msg'].forEach(function (id) {
    el(id).addEventListener('input', function () { file = null; el('wc-share').disabled = true; clearTimeout(timer); timer = setTimeout(redraw, 400); });
  });
  function stale() { gen++; file = null; el('wc-share').disabled = true; el('wc-save').disabled = true; clearTimeout(timer); }
  function picked(id, value, text) {
    var b = el(id); b.value = value; b.textContent = text; stale(); redraw(); b.focus();
  }
  el('wc-day').addEventListener('click', function () {
    wcPickDay(el('wc-day').value, function (d) { picked('wc-day', d, wcDayLabel(d)); }, { min: wcToday() });
  });
  el('wc-when').addEventListener('click', function () {
    wcPickTime(el('wc-when').value, function (t) {
      el('wc-time-wrap').hidden = !!t; picked('wc-when', t, t || '직접 입력');
      if (!t) el('wc-time').focus();
    });
  });
  var picks = document.querySelectorAll('.wc-themes button');
  picks.forEach(function (b) {
    b.addEventListener('click', function () {
      theme = b.dataset.theme;
      picks.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      stale(); redraw();
    });
  });
  function mark() {
    var u = loadUser();
    return api.welcomeSent(u.user_id, menuDevice(), p.id).then(function (d) {
      p.sentOn = d.sentOn; p.sentBy = d.sentBy; appAlert('보냄으로 적어 두었어요.');
    }, function () { appAlert('보낸 표시를 남기지 못했어요. 잠시 뒤 「보냈어요」를 눌러 주세요.'); });
  }
  el('wc-share').addEventListener('click', function () {
    if (!file) return;
    navigator.share({ files: [file] }).then(mark, function (e) { if (!e || e.name !== 'AbortError') appAlert('공유 창을 열지 못했어요. 「그림 저장」으로 보내 주세요.'); });
  });
  el('wc-save').addEventListener('click', function () {
    var a = document.createElement('a'); a.href = URL.createObjectURL(wcState.blob); a.download = '환영카드.png';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
  });
  el('wc-done').addEventListener('click', mark);
  redraw();
}
