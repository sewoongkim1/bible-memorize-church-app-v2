// 📝 헌금내역조회동의서 — 항존직 선거관리위원회가 종이로 받던 「개인정보(헌금내역)조회 동의서」를 앱으로도 받는다(2026-12-11 · 설계 docs/superpowers/specs/2026-12-11-offering-consent-design.md §3)
//   지연 파일(LAZY_JS.offeringConsent) — 첫 화면 「교회 생활」 끝의 단추를 누르면(확인 번호 문 lifeEnter 를 지난 뒤) 받는다.
//   문(ocVisibleCached · refreshOcVisible)은 app.js 에 있다 — 첫 화면이 동기로 부르는 것은 이 파일에 두지 않는다.
//   ⚠️ 문은 단추를 숨길 뿐 — 막는 것은 서버다(oc* 액션이 기간 · 교구 계정 · 명단을 보고 closed · not-listed).
//   ⚠️ 성명·소속은 서버가 계정에서 꺼내 준 값이다(who) — 입력칸이 아니다. 화면이 보낸 이름은 서버가 쓰지 않는다.
//   ⚠️ 서버 글자(성명 · 소속 · 번호)는 모두 ocEsc 를 거쳐 그린다.
//   ⚠️ 낸 분은 들어올 때마다 「동의 확인」 화면(ocDoneHtml — 설계서 §3-3). 동의 일시는 서버가 남긴 시각(record.at)을 KST 로 — 이 폰의 시계가 아니다.
//      「동의 취소」(2026-12-15 친구) — 받는 기간 안 · 앱으로 낸 계정만. 종이 동의는 선거관리위원회(교회 어드민)에서.
//   ⚠️ 글(OC_NOTES · ocFormHtml)을 고치면 OC_FORM_VER 도 올린다 — 서버 supabase/functions/api/offering-consent.ts 의 같은 이름 상수와 글자까지 같아야 한다(tests/offering-consent-front.test.cjs ④).
//      서버는 다른 판이면 old-form 으로 돌려보낸다(옛 화면이 옛 문구로 동의를 받지 못하게).
//   ⚠️ 전화번호를 넣는 것은 그분이 맞는지 가리는 일이 아니다(설계서 §2) — 그렇게 읽힐 말을 화면 글에 쓰지 않는다(시험 ④ 가 파일 전체를 본다).
//   ⚠️ 맨 위 이름은 모두 oc · OC_ 로 시작한다 — 전역 스크립트라 app.js · 다른 js 와 이름이 겹치면(특히 const) 이 파일이 통째로 죽는다(tests/lazy-load.test.cjs 이름 겹침).
//      app.js 에 있는 이름: OC_SHOW_KEY · ocVisibleCached · refreshOcVisible — 여기서 다시 선언하지 않는다.
//   ⚠️ 암송 화면 위 구절 띠의 클래스를 쓰지 않는다(아이폰 앱이 그 띠를 읽는다).
//   📋 현황 보기(2026-12-12 · 설계서 §11) — 같은 파일 끝 openOcView. 선거관리위원회가 교회 어드민에서 정한 「볼 분」만(서버 ocViewList 가 not-viewer).
//      목록 = 이름 · 교구-목장 · 동의일 · 동의한 곳(앱/종이/아직). 조건 = 동의 여부(전체 · 동의 · 아직) · 이름 찾기 · 정렬(이름순 · 교구순). 전화번호는 받지도 그리지도 않는다.
//      app.js 에 있는 이름: OC_VIEW_KEY · ocViewCached — 여기서 다시 선언하지 않는다.

// ── 순수 함수 · 글 (여기부터) ──
var OC_FORM_VER = "2026-12-v3";   // v3(2026-12-15 친구): 「…까지 동의 및 취소를 할 수 있습니다」 · 앱에서 「동의 취소」   // v2(2026-12-11 친구): 「사용목적」→「목적」 · 「자료조회의 범위」→「범위」 · 「소속교구/목장」→「교구/목장」 · 귀중은 동의 체크 아래
// 종이 양식 아래 안내 세 줄 — 친구 결정(2026-12-11 · 설계서 §3-3)대로 글자 그대로. 종이 양식 맨 끝의 제출 장소 안내 문장은 앱에서 뺀다(앱은 제출 단추가 그 일을 한다).
var OC_NOTES = [
  "동의하지 않으실 수 있습니다. 다만 동의서를 제출하지 않으시면 후보에 오르지 못할 수 있습니다.",
  "앱으로 내신 동의 기록은 항존직 선거가 끝나면 지웁니다.",
  "앱으로 내시면 종이 동의서는 따로 내지 않으셔도 됩니다.",
];
// 「동의 확인」 화면 맨 아래 한 줄 — 취소 단추 대신(친구 2026-12-11)
var OC_OTHER = "다른 앱 계정으로 내신 동의예요. 전화번호는 그 계정에서만 보여요.";
var OC_ASK = "전화번호를 고치시려면 동의를 취소한 뒤 다시 동의해 주세요.";
var OC_ASK_PAPER = "종이로 내신 동의를 거두시려면 선거관리위원회에 말씀해 주세요.";
var OC_ASK_OTHER = "동의를 거두시려면 동의하신 계정에서 취소하시거나 선거관리위원회에 말씀해 주세요.";
// 「2026-12-27」 → 「12월 27일」 · 꼴이 아니면 ''
function ocMdText(ymd) {
  var m = /^\d{4}-(\d{2})-(\d{2})$/.exec(String(ymd == null ? '' : ymd));
  return m ? Number(m[1]) + '월 ' + Number(m[2]) + '일' : '';
}
// 받는 마지막 날은 글에 박지 않는다 — 서버가 준 close(교회 어드민의 받는 기간)를 따라간다. 못 받으면 줄째 없다.
function ocPeriodLine(close) {
  var d = ocMdText(close);
  return d ? '<p class="oc-until">헌금내역조회는 ' + d + '까지 동의 및 취소를 할 수 있습니다.</p>' : '';
}
var OC_ERR = {
  'closed': '받는 기간이 끝났어요. 선거관리위원회에 문의해 주세요.',
  'not-listed': '이 동의서를 낼 수 있는 분이 아니에요.',
  'no-user': '로그인한 뒤에 낼 수 있어요.',
  'pin-needed': '교회 생활 확인 번호를 먼저 넣어 주세요. 첫 화면에서 이 단추를 다시 눌러 주세요.',
  'pin-locked': '오늘은 여기까지예요. 내일 다시 하시거나, 담당자에게 풀어 달라고 해 주세요.',
  'bad-phone': '휴대폰 번호를 다시 확인해 주세요.',
  'need-agree': '동의에 체크해 주세요.',
  'old-form': '동의서 글이 바뀌었어요. 앱을 새로 고쳐 주세요.',
  'paper-done': '종이 동의서로 이미 받았어요.',
  'not-mine': '다른 앱 계정으로 내신 동의예요. 그 계정에서 취소해 주세요.'
};
var OC_ERR_NET = '지금 보낼 수 없어요. 잠시 뒤 다시 해 주세요.';
// supaCall 은 응답의 error 를 Error(코드)로 던진다 — Error · 코드 글자 모두 받는다. 모르는 코드 · 통신 실패는 한 말.
function ocErrMsg(e) {
  var code = (e && typeof e === 'object') ? e.message : e;
  return Object.prototype.hasOwnProperty.call(OC_ERR, code) ? OC_ERR[code] : OC_ERR_NET;
}
var OC_ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
function ocEsc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) { return OC_ESC[ch]; }); }
// 전화번호 — 서버 ocPhoneNorm 과 같은 판정: 숫자만 세어 10~11자리 · 01 로 시작
function ocPhoneOk(s) { return /^01\d{8,9}$/.test(String(s == null ? '' : s).replace(/\D/g, '')); }
// 010-1234-5678 / 011-123-4567 꼴(저장은 서버가 같은 꼴로 맞춘다 · 여기는 보이는 글). 맞지 않으면 그대로.
function ocPhoneFmt(s) {
  var d = String(s == null ? '' : s).replace(/\D/g, '');
  if (!/^01\d{8,9}$/.test(d)) return String(s == null ? '' : s);
  return d.length === 11 ? d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7) : d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6);
}
// 치는 동안 「-」를 저절로(친구 2026-12-11) — 숫자만 11자리까지 · 11자리(010 등)는 3-4-4 · 010 이 아닌 10자리는 3-3-4(011-123-4567)
//   다 치기 전에도 3-4-… 꼴로 보여 준다. 마지막 꼴 맞춤은 칸을 떠날 때 ocPhoneFmt 가 한 번 더 한다.
function ocPhoneLive(s) {
  var d = String(s == null ? '' : s).replace(/\D/g, '').slice(0, 11);
  if (d.length < 4) return d;
  if (d.length < 8) return d.slice(0, 3) + '-' + d.slice(3);
  if (d.length === 10 && d.slice(0, 3) !== '010') return d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6);
  return d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7);
}
// 한국 시각(KST = UTC+9)으로 읽는다 — 폰의 시간대와 상관없이(해외에서 열어도 같은 날짜)
function ocKst(ms) { return new Date(ms + 9 * 3600 * 1000); }
var OC_WEEK = '일월화수목금토';
// 「2026년 12월 11일」 — d 는 Date. 다른 창에서 온 Date 도 받도록 instanceof 대신 getTime 을 본다
function ocDateText(d) {
  if (!d || typeof d.getTime !== 'function' || isNaN(d.getTime())) return '';
  var k = ocKst(d.getTime());
  return k.getUTCFullYear() + '년 ' + (k.getUTCMonth() + 1) + '월 ' + k.getUTCDate() + '일';
}
// 서버 시각 글(ISO) → 「2026년 12월 9일」(종이로 받음 — 날짜만)
function ocDayText(iso) {
  var t = Date.parse(iso);
  return isFinite(t) ? ocDateText(new Date(t)) : '';
}
// 서버 시각 글(ISO · record.at) → 「2026년 12월 11일(금) 오후 3시 25분」 — 오전 0시는 오전 12시 · 정오는 오후 12시
//   두 조각 { day: 「2026년 12월 11일(금)」, time: 「오후 3시 25분」 } — 「동의 확인」은 두 줄로 그린다(친구 2026-12-11)
function ocAtParts(iso) {
  var t = Date.parse(iso);
  if (!isFinite(t)) return { day: '', time: '' };
  var k = ocKst(t), h = k.getUTCHours();
  return { day: ocDateText(new Date(t)) + '(' + OC_WEEK.charAt(k.getUTCDay()) + ')', time: (h < 12 ? '오전' : '오후') + ' ' + (h % 12 === 0 ? 12 : h % 12) + '시 ' + k.getUTCMinutes() + '분' };
}
function ocAtText(iso) {
  var p = ocAtParts(iso);
  return p.day ? p.day + ' ' + p.time : '';
}
// 「이름 : 값」 한 줄 — 설계서 §3-3 그림 그대로
function ocRow(k, v) { return '<div class="oc-row"><span class="oc-k">' + ocEsc(k) + '</span> : <b class="oc-v">' + ocEsc(v) + '</b></div>'; }
// 「동의 일시 : 날짜 / 시각」 — 값을 두 줄로(둘째 줄은 첫 줄 값과 같은 자리에서) · 사이 띄어쓰기는 글로 읽을 때 한 줄이 되게
function ocRowAt(k, iso) {
  var p = ocAtParts(iso);
  return '<div class="oc-row"><span class="oc-k">' + ocEsc(k) + '</span> : <span class="oc-vv"><b class="oc-v">' + ocEsc(p.day) + '</b> <b class="oc-v">' + ocEsc(p.time) + '</b></span></div>';
}
// 동의서 머리(제목) · 맺음(귀중) · 「아래」 두 줄 — 동의서 · 「동의 확인」 두 화면이 같이 쓴다
//   귀중은 「동의합니다」 체크 바로 아래(종이의 맨 위가 아니라 맺는 자리 — 친구 2026-12-11) · 「동의 확인」에서도 기록 줄 바로 아래
var OC_HEAD = '<div class="oc-doc-title">개인정보(헌금내역)조회 동의서</div>';
var OC_TO = '<p class="oc-to"><span>대한예수교 장로회 고척교회</span> <span>선거관리위원회 귀중</span></p>';   // 두 줄(친구 2026-12-11) — 사이 띄어쓰기는 글로 읽을 때 한 문장이 되게
var OC_ITEMS = '<p class="oc-items">1. <b>목적</b> : 항존직 선거관리위원회가 조회<br>2. <b>범위</b> : 2024~2026년 헌금내역</p>';   // 「목적」「범위」는 진한 글씨(친구 2026-12-11) — 글자는 그대로라 판은 안 올린다
// 동의서 본문 + 입력칸 — 종이 양식 그대로(맨 끝 안내만 OC_NOTES 세 줄). who = { name, so } (서버가 계정에서 준 값)
function ocFormHtml(who, dateText, close) {
  var w = who || {};
  var notes = '';
  for (var i = 0; i < OC_NOTES.length; i++) notes += '<li>' + ocEsc(OC_NOTES[i]) + '</li>';
  return '<div class="oc-paper">' + OC_HEAD +
    '<p>본인은 교회에 있는 아래의 사용목적에 맞게 헌금내역(24~26년)을 조회하는데 대하여 동의합니다.</p>' +
    '<div class="oc-center">— 아 래 —</div>' + OC_ITEMS +
    '<p class="oc-date">' + ocEsc(dateText) + '</p>' +
    '<div class="oc-rows">' + ocRow('동의자 성명', w.name) + ocRow('교구/목장', w.so) + '</div>' +
    '<div class="oc-phone-row"><label class="oc-lab" for="oc-phone">전화번호</label>' +
    '<input class="oc-phone" id="oc-phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="13" placeholder="010-0000-0000" /></div>' +
    '<label class="oc-agree"><input type="checkbox" id="oc-agree" /><span>위 내용을 읽고 동의합니다</span></label>' +
    '<div class="oc-hint" id="oc-hint">동의에 체크해 주세요.</div>' +
    OC_TO + ocPeriodLine(close) +
    '<div class="oc-err" id="oc-err" role="alert" hidden></div>' +
    '<button type="button" class="oc-btn" id="oc-submit" disabled>제출</button>' +
    '<ul class="oc-notes">' + notes + '</ul>' +
    '</div>';
}
// 「동의 확인」 — 낸 분이 들어올 때마다(설계서 §3-3). record = { via, at, phone, mine } (서버 · mine === false 면 다른 계정이 낸 것 — 번호가 비어 온다) · who = { name, so } (지금 계정)
//   앱: 전화번호 · 동의 일시(서버 at · KST · 해·요일·시·분) · 동의한 곳 : 앱
//   종이: 전화번호 · 시각 없이 동의한 곳 : 종이 · 선거관리위원회 확인 : 날짜(담당자가 표시한 날 — 서명하신 시각이 아니므로 「동의 일시」라 쓰지 않는다)
//   입력칸 없음 · 단추는 「동의 취소」 하나 — 앱으로 낸 계정(mine !== false)에게만(2026-12-15). 종이 · 다른 계정은 안내 줄만.
function ocDoneHtml(record, who, close) {
  var r = record || {}, w = who || {};
  var notes = '', ask = OC_ASK, btn = '';
  var rows = ocRow('동의자 성명', w.name) + ocRow('교구/목장', w.so);
  if (r.via === 'paper') { rows += ocRow('동의한 곳', '종이') + ocRow('선거관리위원회 확인', ocDayText(r.at)); ask = OC_ASK_PAPER; }
  else {
    // 다른 앱 계정으로 낸 동의(mine === false)는 서버가 번호를 비워 보낸다 — 전화번호 줄을 빼고 까닭 한 줄(번호 뒷자리는 그 분의 확인 번호라 보이지 않는다)
    var other = r.via === 'app' && r.mine === false;
    rows += (other ? '' : ocRow('전화번호', r.phone)) + ocRowAt('동의 일시', r.at) + ocRow('동의한 곳', '앱');
    if (other) { notes = '<li>' + ocEsc(OC_OTHER) + '</li>'; ask = OC_ASK_OTHER; }
    else btn = '<button type="button" class="oc-btn oc-cancel" id="oc-cancel">동의 취소</button>';
  }
  return '<div class="oc-paper oc-done">' +
    '<p class="oc-done-main">✅ 동의하셨어요</p>' + OC_HEAD + OC_ITEMS +
    '<div class="oc-rows">' + rows + '</div>' + OC_TO + ocPeriodLine(close) +
    '<div class="oc-err" id="oc-err" role="alert" hidden></div>' + btn +
    '<ul class="oc-notes">' + notes + '<li>' + ocEsc(ask) + '</li></ul>' +   // 동의서의 안내 줄과 같은 꼴(설계서 §3-3 의 「·」 한 줄)
    '</div>';
}
// ── 순수 함수 · 글 (여기까지) ──

var ocScreen = 0;   // 늦게 온 응답이 다른 화면을 덮지 않게(edu 의 eduState.screen 과 같다)
var ocLast = null;  // 마지막 ocStatus 응답 — 낸 뒤 「동의 확인」을 그릴 때 who 를 쓴다

function ocWrap() { return document.querySelector('.oc-wrap'); }
function ocShowErr(msg) {
  var el = document.getElementById('oc-err');
  if (!el) return;
  el.textContent = msg; el.hidden = false;
}
// 문 캐시를 닫는다 — 명단에서 빠졌거나 기간이 끝났으면 첫 화면으로 돌아갔을 때 단추가 사라진다
function ocCloseDoor(uid) {
  try { if (typeof OC_SHOW_KEY !== 'undefined') localStorage.setItem(OC_SHOW_KEY + uid, '0'); } catch (e) {}
}
function ocFail(e, uid) {
  var code = (e && typeof e === 'object') ? e.message : e;
  if (code === 'not-listed' || code === 'closed') ocCloseDoor(uid);
  var w = ocWrap();
  if (w) w.innerHTML = '<h2 class="edu-title">📝 헌금내역조회동의서</h2><p class="edu-empty">' + ocEsc(ocErrMsg(e)) + '</p>';
}

// 화면 그리기 — record 가 있으면 「동의 확인」 · 없으면 동의서
function ocDraw(r) {
  var w = ocWrap(); if (!w) return;
  var u = loadUser(); var uid = (u && u.user_id) || '';
  ocLast = r;
  var head = '';   // 위 제목줄(📝 헌금내역조회동의서)은 두지 않는다 — 바로 아래 동의서 제목과 같은 말이고, 한 화면에 들어가게(친구 2026-12-11) · 오류 안내(ocFail)는 그대로 제목을 둔다
  if (r.record) {   // 낸 분 — 들어올 때마다 여기로
    w.innerHTML = head + ocDoneHtml(r.record, r.who, r.close);
    var cancel = r.record.via === 'app' && r.record.mine !== false && document.getElementById('oc-cancel');
    if (cancel) cancel.addEventListener('click', function () { ocCancelClick(uid, cancel); });
    return;
  }
  w.innerHTML = head + ocFormHtml(r.who, ocDateText(new Date()), r.close);
  var agree = document.getElementById('oc-agree'), btn = document.getElementById('oc-submit'), hint = document.getElementById('oc-hint');
  var phone = document.getElementById('oc-phone');
  agree.addEventListener('change', function () { btn.disabled = !agree.checked; hint.hidden = agree.checked; });
  phone.addEventListener('input', function () {   // 치는 동안 「-」(친구 2026-12-11) — 커서는 같은 숫자 뒤로 되돌린다
    var pos = typeof phone.selectionStart === 'number' ? phone.selectionStart : phone.value.length;
    var before = phone.value.slice(0, pos).replace(/\D/g, '').length;
    var v = ocPhoneLive(phone.value);
    if (v === phone.value) return;
    phone.value = v;
    var i = 0, n = 0;
    while (i < v.length && n < before) { if (v.charAt(i) !== '-') n++; i++; }
    try { phone.setSelectionRange(i, i); } catch (e) {}
  });
  phone.addEventListener('blur', function () { phone.value = ocPhoneFmt(phone.value); });
  btn.addEventListener('click', function () { ocSubmitClick(uid, btn, phone, agree); });
}

function ocSubmitClick(uid, btn, phone, agree) {
  var err = document.getElementById('oc-err'); if (err) err.hidden = true;
  if (!agree.checked) { ocShowErr(ocErrMsg('need-agree')); return; }
  if (!ocPhoneOk(phone.value)) { ocShowErr(ocErrMsg('bad-phone')); phone.focus(); return; }
  // 보내기 전에 한 번 더 묻는다(2026-12-15 친구 「정말 요청이 맞는지」) — 넣은 번호를 보여 주고, 「돌아가기」면 아무것도 보내지 않는다
  btn.disabled = true;
  var asked = ocScreen, until = ocMdText(ocLast && ocLast.close);
  var msg = '동의서를 제출할까요?<br>전화번호 : <b>' + ocEsc(ocPhoneFmt(phone.value)) + '</b>' + (until ? '<br>' + until + '까지는 취소할 수 있어요.' : '');
  appConfirm(msg, { okText: '제출', cancelText: '돌아가기' }).then(function (yes) {
    if (asked !== ocScreen) return;
    if (!yes) { btn.disabled = !agree.checked; return; }
    ocSend(uid, btn, phone);
  });
}

function ocSend(uid, btn, phone) {
  var my = ocScreen;
  api.ocSubmit(uid, phone.value, OC_FORM_VER).then(function (x) {
    if (my !== ocScreen) return;
    if (!x || x.ok === false || !x.record) { btn.disabled = false; ocShowErr(ocErrMsg(x && x.error)); return; }
    // 서버가 남긴 기록(이미 앱으로 냈으면 그때 기록 그대로)으로 「동의 확인」
    ocDraw({ ok: true, open: true, who: ocLast && ocLast.who, record: x.record, close: ocLast && ocLast.close, formVer: ocLast && ocLast.formVer });
    window.scrollTo(0, 0);
  }).catch(function (e) {
    if (my !== ocScreen) return;
    btn.disabled = false;
    var code = e && e.message;
    if (code === 'not-listed' || code === 'closed') { ocFail(e, uid); return; }
    if (code === 'paper-done') { openOfferingConsent(); return; }   // 그사이 종이로 받음 표시가 됐다 — 지금 상태로 다시
    ocShowErr(ocErrMsg(e));
  });
}

// 동의 취소 — 한 번 더 묻고 지운 뒤 빈 동의서로
function ocCancelClick(uid, btn) {
  var until = ocMdText(ocLast && ocLast.close);
  var msg = '동의를 취소할까요?<br>동의 기록과 전화번호가 지워져요.' + (until ? '<br>' + until + '까지는 다시 동의할 수 있어요.' : '');
  var my = ocScreen;
  appConfirm(msg, { okText: '동의 취소', cancelText: '돌아가기', danger: true }).then(function (yes) {
    if (!yes || my !== ocScreen) return;
    var err = document.getElementById('oc-err'); if (err) err.hidden = true;
    btn.disabled = true;
    api.ocCancel(uid).then(function (x) {
      if (my !== ocScreen) return;
      if (!x || x.ok === false) { btn.disabled = false; ocShowErr(ocErrMsg(x && x.error)); return; }
      ocDraw({ ok: true, open: true, who: ocLast && ocLast.who, record: null, close: ocLast && ocLast.close, formVer: ocLast && ocLast.formVer });
      window.scrollTo(0, 0);
      appAlert('동의를 취소했어요.');
    }).catch(function (e) {
      if (my !== ocScreen) return;
      btn.disabled = false;
      var code = e && e.message;
      if (code === 'not-listed' || code === 'closed') { ocFail(e, uid); return; }
      if (code === 'paper-done') { openOfferingConsent(); return; }
      ocShowErr(ocErrMsg(e));
    });
  });
}

// 들어오는 길 — 첫 화면 단추(확인 번호 문을 지난 뒤)
function openOfferingConsent() {
  var u = loadUser();
  if (!u) { renderEntryScreen(); return; }
  var el = document.getElementById('app');
  el.innerHTML = '<div class="edu-wrap oc-wrap"><div class="ev-loading">불러오는 중…</div></div>' +
    '<button class="home-fab" id="oc-home" aria-label="첫 화면으로">' + homeFabLabel(u, true) + '</button>';
  window.scrollTo(0, 0);
  document.getElementById('oc-home').addEventListener('click', function () { renderSummary(); });
  var my = ++ocScreen;
  api.ocStatus(u.user_id || '').then(function (r) {
    if (my !== ocScreen) return;
    if (!r || r.ok === false) { ocFail(r && r.error, u.user_id || ''); return; }
    ocDraw(r);
  }).catch(function (e) {
    if (my !== ocScreen) return;
    ocFail(e, u.user_id || '');
  });
}

// ── 📋 현황 보기(2026-12-12) — 순수 함수 · 글 (여기부터) ──
//   서버 줄 = { name, gu, mok, state: app|paper|none, day: 'YYYY-MM-DD' | '', pos: 직분 | '', sex: '남'|'여' | '', birth: 생년 | 0 } (supabase/functions/api/offering-consent.ts ocViewRow)
var OC_VIEW_GU = ['믿음', '소망', '사랑', '섬김', '은혜', '화평', '기쁨'];   // 교구순 정렬 차례(앱 GU_LIST 와 같은 차례 · 새가족은 없다 — 친구 2026-12-12) · 그 밖의 이름은 맨 뒤
var OC_VIEW_POS = ['장로', '집사', '권사', '안수집사'];   // 직분 고르기 칩(친구 2026-12-12 · 12-22 「성도를 장로로」) — 목록에는 교인명부 직분을 그대로(장로 · 목사 …도 · 친구 「2」)
var OC_VIEW_NOTE = '동의일 — 앱은 내신 날, 종이는 선거관리위원회가 받은 것으로 표시한 날이에요.';
var OC_VIEW_POS_NOTE = '직분은 후보 명단에 정해 둔 것이고, 없으면 교인명부에서 이름·교구·목장이 같은 분의 직분을 가져와요 — 못 찾거나, 직분이 비어 있거나, 같은 이름·소속이 둘이라 직분이 갈리면 비워 둬요.';
var OC_VIEW_SEX = ['남', '여'];   // 성별 고르기 칩(친구 2026-12-15) — 후보 명단의 구분, 없으면 교인명부. 빈 분은 「전체」에만
var OC_VIEW_SEX_NOTE = '성별은 후보 명단의 구분(안수집사 후보 = 남 · 권사 후보 = 여)을 따르고, 구분이 없으면 교인명부에서 가져와요.';
var OC_VIEW_ERR = { 'not-viewer': '현황을 볼 수 있는 분이 아니에요.' };
var OC_VIEW_NET = '지금 불러올 수 없어요. 잠시 뒤 다시 해 주세요.';
// 끝 글자(「교구」 · 「목장」)를 한 번 뗀다 — 「믿음교구」 → 「믿음」
function ocViewCut(s, tail) {
  var v = String(s == null ? '' : s).trim();
  return v.length > tail.length && v.slice(-tail.length) === tail ? v.slice(0, -tail.length).trim() : v;
}
// 「화평-20」 — 교구 · 목장 끝 글자는 뗀다(명단에 「믿음교구 99목장」으로 올라와도 같은 꼴)
function ocViewSo(gu, mok) { return [ocViewCut(gu, '교구'), ocViewCut(mok, '목장')].filter(Boolean).join('-'); }
// 「2026-12-11」 → 「12/11」(받는 기간이 한 철이라 해는 뺀다) · 꼴이 아니면 빈 글
function ocViewDay(ymd) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd == null ? '' : ymd));
  return m ? Number(m[2]) + '/' + Number(m[3]) : '';
}
// 고르기 칩 넷 중 하나면 그 직분 · 아니면 빈 글(거르기 · 셈에만 — 목록 글자는 ocViewPosText)
function ocViewPos(pos) { return OC_VIEW_POS.indexOf(pos) >= 0 ? pos : ''; }
// 목록에 붙일 직분 — 서버가 준 글자 그대로(앞뒤 빈칸 뗌) · 글자가 아니면 빈 글
function ocViewPosText(pos) { return typeof pos === 'string' ? pos.trim() : ''; }
function ocViewPosCounts(rows) {
  var c = {};
  OC_VIEW_POS.forEach(function (p) { c[p] = 0; });
  (rows || []).forEach(function (r) { var p = ocViewPos(r.pos); if (p) c[p]++; });
  return c;
}
function ocViewSex(sex) { return OC_VIEW_SEX.indexOf(sex) >= 0 ? sex : ''; }
function ocViewSexCounts(rows) {
  var c = { '남': 0, '여': 0 };
  (rows || []).forEach(function (r) { var s = ocViewSex(r.sex); if (s) c[s]++; });
  return c;
}
function ocViewBirth(y) { return typeof y === 'number' && y > 0 ? y : 0; }
// 생년순 — 이른 해(나이 많은 분)부터 · 모르는 분은 뒤 · 같은 해는 이름순
function ocViewByBirth(a, b) { return (ocViewBirth(a.birth) || 9999) - (ocViewBirth(b.birth) || 9999) || ocViewByName(a, b); }
// 동의순 — 동의하신 분 먼저(동의일 빠른 순 · 같은 날은 이름순) · 아직인 분은 뒤에 이름순
function ocViewByAgree(a, b) {
  var x = a.state === 'app' || a.state === 'paper' ? a.day || '9999' : '', y = b.state === 'app' || b.state === 'paper' ? b.day || '9999' : '';
  if (!x !== !y) return x ? -1 : 1;
  return (x < y ? -1 : x > y ? 1 : 0) || ocViewByName(a, b);
}
function ocViewPlace(state) { return state === 'app' ? '앱' : state === 'paper' ? '종이' : '아직'; }
function ocViewCounts(rows) {
  var c = { all: 0, yes: 0, app: 0, paper: 0, none: 0 };
  (rows || []).forEach(function (r) {
    c.all++;
    if (r.state === 'app') { c.app++; c.yes++; } else if (r.state === 'paper') { c.paper++; c.yes++; } else c.none++;
  });
  return c;
}
// 빈칸을 모두 뺀 글(이름 가운데 빈칸 무시 · NFC)
function ocViewSq(s) {
  var v = String(s == null ? '' : s);
  if (v.normalize) v = v.normalize('NFC');
  return v.replace(/\s+/g, '');
}
function ocViewCmp(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
function ocViewGuRank(gu) { var i = OC_VIEW_GU.indexOf(ocViewCut(gu, '교구')); return i < 0 ? OC_VIEW_GU.length : i; }
function ocViewMokNo(mok) { var m = /(\d+)/.exec(String(mok == null ? '' : mok)); return m ? Number(m[1]) : 9999; }   // 「남성」처럼 숫자가 없으면 뒤로
function ocViewByName(a, b) { return ocViewCmp(ocViewSq(a.name), ocViewSq(b.name)) || ocViewGuRank(a.gu) - ocViewGuRank(b.gu) || ocViewMokNo(a.mok) - ocViewMokNo(b.mok); }
function ocViewByGu(a, b) {
  return ocViewGuRank(a.gu) - ocViewGuRank(b.gu) || ocViewCmp(ocViewCut(a.gu, '교구'), ocViewCut(b.gu, '교구')) ||
    ocViewMokNo(a.mok) - ocViewMokNo(b.mok) || ocViewCmp(ocViewCut(a.mok, '목장'), ocViewCut(b.mok, '목장')) || ocViewCmp(ocViewSq(a.name), ocViewSq(b.name));
}
// 조건대로 거르고 정렬한 새 배열 — st = { agree: all|yes|none, pos: all|직분, sex: all|남|여, q: 이름 찾기, sort: name|gu|birth|agree } (없으면 전체 · 이름순)
function ocViewPick(rows, st) {
  var o = st || {}, agree = o.agree || 'all', pos = ocViewPos(o.pos), sex = ocViewSex(o.sex), q = ocViewSq(o.q);
  var out = (rows || []).filter(function (r) {
    if (agree === 'yes' && r.state !== 'app' && r.state !== 'paper') return false;
    if (agree === 'none' && (r.state === 'app' || r.state === 'paper')) return false;
    if (pos && ocViewPos(r.pos) !== pos) return false;
    if (sex && ocViewSex(r.sex) !== sex) return false;
    return !q || ocViewSq(r.name).indexOf(q) >= 0;
  });
  out.sort(o.sort === 'gu' ? ocViewByGu : o.sort === 'birth' ? ocViewByBirth : o.sort === 'agree' ? ocViewByAgree : ocViewByName);
  return out;
}
function ocViewChip(attr, val, on, label) {
  return '<button type="button" class="oc-v-chip' + (on ? ' on' : '') + '" data-' + attr + '="' + val + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + label + '</button>';
}
// 목록 칸 안 — 맞는 분 수 · 한 분 한 줄(이름(아래 작게 직분) · 교구-목장 · 동의일 · 동의한 곳)
function ocViewListHtml(rows) {
  if (!rows || !rows.length) return '<p class="oc-v-empty">맞는 분이 없어요.</p>';
  var h = '<p class="oc-v-n">' + rows.length + '명</p>';
  rows.forEach(function (r) {
    var st = r.state === 'app' || r.state === 'paper' ? r.state : 'none';
    var pos = ocViewPosText(r.pos), born = ocViewBirth(r.birth), sex = ocViewSex(r.sex);
    var who = [born ? born : '', sex ? '(' + sex + ')' : ''].filter(Boolean).join(' ');   // 「1975 (남)」(친구 2026-12-15)
    h += '<div class="oc-v-line"><span class="oc-v-name">' + ocEsc(r.name) +
      (who ? '<small class="oc-v-pos">' + who + '</small>' : '') + '</span><span class="oc-v-so">' + ocEsc(ocViewSo(r.gu, r.mok)) + (pos ? '<small class="oc-v-pos">' + ocEsc(pos) + '</small>' : '') + '</span>' +
      '<span class="oc-v-day">' + ocEsc(ocViewDay(r.day)) + '</span><span class="oc-v-p oc-v-' + st + '">' + ocViewPlace(st) + '</span></div>';
  });
  return h;
}
function ocViewNote() { return '<p class="oc-v-note">' + ocEsc(OC_VIEW_NOTE) + '<br />' + ocEsc(OC_VIEW_POS_NOTE) + '<br />' + ocEsc(OC_VIEW_SEX_NOTE) + '</p>'; }
// 화면 틀 — 제목 · 동의 여부 단추 셋(셈) · 직분 단추(셈) · 성별 단추(셈) · 이름 찾기 · 정렬 · 칸 머리 · 목록 칸(비움 — ocViewDrawList 가 채운다) · 안내
function ocViewHtml(rows, st) {
  var o = st || {}, title = '<div class="oc-v-titlebar"><h2 class="edu-title">📋 동의내역서 조회</h2><button type="button" class="oc-v-refresh" data-refresh="1">불러오기</button></div>';   // 새로 불러오기(친구 2026-12-15)
  if (!rows || !rows.length) return title + '<p class="edu-empty">명단이 비어 있어요.</p>';
  var c = ocViewCounts(rows), pc = ocViewPosCounts(rows), agree = o.agree || 'all', pos = ocViewPos(o.pos) || 'all', sort = o.sort === 'gu' || o.sort === 'birth' || o.sort === 'agree' ? o.sort : 'name';
  var sc = ocViewSexCounts(rows), sex = ocViewSex(o.sex) || 'all';
  return title +
    '<div class="oc-v-tools">' +
      '<div class="oc-v-seg" role="group" aria-label="동의 여부">' +
        ocViewChip('agree', 'all', agree === 'all', '전체 <b>' + c.all + '</b>') +
        ocViewChip('agree', 'yes', agree === 'yes', '동의 <b>' + c.yes + '</b>') +
        ocViewChip('agree', 'none', agree === 'none', '아직 <b>' + c.none + '</b>') +
      '</div>' +
      '<p class="oc-v-sub">동의 ' + c.yes + ' = 앱 ' + c.app + ' · 종이 ' + c.paper + '</p>' +
      '<p class="oc-v-lab">직분</p>' +
      '<div class="oc-v-seg oc-v-posrow" role="group" aria-label="직분">' +
        ocViewChip('pos', 'all', pos === 'all', '전체') +
        OC_VIEW_POS.map(function (p) { return ocViewChip('pos', p, pos === p, p + ' <b>' + pc[p] + '</b>'); }).join('') +
      '</div>' +
      '<p class="oc-v-lab">성별</p>' +
      '<div class="oc-v-seg oc-v-posrow" role="group" aria-label="성별">' +
        ocViewChip('sex', 'all', sex === 'all', '전체') +
        OC_VIEW_SEX.map(function (s) { return ocViewChip('sex', s, sex === s, s + ' <b>' + sc[s] + '</b>'); }).join('') +
      '</div>' +
      '<div class="oc-v-row2">' +
        '<input class="oc-v-q" id="oc-v-q" type="search" placeholder="이름 찾기" aria-label="이름 찾기" autocomplete="off" value="' + ocEsc(o.q || '') + '" />' +
        '<div class="oc-v-seg oc-v-sort" role="group" aria-label="정렬">' +
          ocViewChip('sort', 'name', sort === 'name', '이름순') + ocViewChip('sort', 'gu', sort === 'gu', '교구순') + ocViewChip('sort', 'birth', sort === 'birth', '생년순') + ocViewChip('sort', 'agree', sort === 'agree', '동의순') +
        '</div>' +
      '</div>' +
    '</div>' +
    '<div class="oc-v-head"><span>이름</span><span>교구-목장</span><span>동의일</span><span>동의한 곳</span></div>' +
    '<div class="oc-v-list" id="oc-v-list"></div>' + ocViewNote();
}
// ── 📋 현황 보기 — 순수 함수 · 글 (여기까지) ──

var ocView = null;   // { rows, st } — 지금 그린 현황

function ocViewDrawList() {
  var box = document.getElementById('oc-v-list');
  if (box && ocView) box.innerHTML = ocViewListHtml(ocViewPick(ocView.rows, ocView.st));
}
function ocViewFail(e, uid) {
  var code = (e && typeof e === 'object') ? e.message : e;
  if (code === 'not-viewer') { try { if (typeof OC_VIEW_KEY !== 'undefined') localStorage.setItem(OC_VIEW_KEY + uid, '0'); } catch (x) {} }   // 볼 분에서 빠졌다 — 첫 화면 단추가 사라지게
  var msg = Object.prototype.hasOwnProperty.call(OC_VIEW_ERR, code) ? OC_VIEW_ERR[code]
    : (code === 'pin-needed' || code === 'pin-locked' || code === 'no-user') ? OC_ERR[code] : OC_VIEW_NET;
  var w = ocWrap();
  if (w) w.innerHTML = '<h2 class="edu-title">📋 동의내역서 조회</h2><p class="edu-empty">' + ocEsc(msg) + '</p>';
}
// 받은 목록으로 그린다 — 단추(동의 여부 · 직분 · 정렬)는 틀째 다시 · 이름 찾기는 목록 칸만 다시(치는 칸의 커서를 지킨다)
function ocViewDraw(rows) {
  var w = ocWrap(); if (!w) return;
  ocView = { rows: rows || [], st: { agree: 'all', pos: 'all', sex: 'all', q: '', sort: 'name' } };
  w.innerHTML = ocViewHtml(ocView.rows, ocView.st);
  ocViewDrawList();
  w.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.closest || !ocView) return;
    if (t.closest('button[data-refresh]')) { openOcView(); return; }   // 다시 받아 처음부터
    var a = t.closest('button[data-agree]'), s = a ? null : t.closest('button[data-sort]'), p = a || s ? null : t.closest('button[data-pos]'), x = a || s || p ? null : t.closest('button[data-sex]');
    if (!a && !s && !p && !x) return;
    if (a) ocView.st.agree = a.getAttribute('data-agree');
    else if (s) ocView.st.sort = s.getAttribute('data-sort');
    else if (p) ocView.st.pos = p.getAttribute('data-pos');
    else ocView.st.sex = x.getAttribute('data-sex');
    w.innerHTML = ocViewHtml(ocView.rows, ocView.st);
    ocViewDrawList();
  });
  w.addEventListener('input', function (e) {
    if (!e.target || e.target.id !== 'oc-v-q' || !ocView) return;
    ocView.st.q = e.target.value;
    ocViewDrawList();
  });
}
// 들어오는 길 — 첫 화면 「📋 헌금내역조회동의서 현황」(확인 번호 문을 지난 뒤)
function openOcView() {
  var u = loadUser();
  if (!u) { renderEntryScreen(); return; }
  var uid = u.user_id || '';
  var el = document.getElementById('app');
  el.innerHTML = '<div class="edu-wrap oc-wrap oc-view"><div class="ev-loading">불러오는 중…</div></div>' +
    '<button class="home-fab" id="oc-home" aria-label="첫 화면으로">' + homeFabLabel(u, true) + '</button>';
  window.scrollTo(0, 0);
  document.getElementById('oc-home').addEventListener('click', function () { renderSummary(); });
  ocView = null;
  var my = ++ocScreen;
  api.ocViewList(uid).then(function (r) {
    if (my !== ocScreen) return;
    if (!r || r.ok === false) { ocViewFail(r && r.error, uid); return; }
    ocViewDraw(Array.isArray(r.rows) ? r.rows : []);
  }).catch(function (e) {
    if (my !== ocScreen) return;
    ocViewFail(e, uid);
  });
}
