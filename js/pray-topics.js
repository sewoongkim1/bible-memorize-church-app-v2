// 📿 나의 기도제목 2027 — 성도님이 올해 기도제목을 적고, 날마다 「오늘 기도했어요」를 누르고, 응답받은 기도를 표시한다(2026-12-21 · 설계 docs/superpowers/specs/2026-12-21-prayer-topics-2027-design.md)
//   지연 파일(LAZY_JS.prayTopics) — 첫 화면 「내 기록」의 📿 단추를 누를 때 받는다(확인 번호 문을 묻는 동안). 문(ptVisible)은 app.js 에 있다.
//   ⚠️ 문은 단추를 숨길 뿐 — 막는 것은 서버(pt* 액션이 prayerTopicsOpen 을 보고 closed)다.
//   ⚠️ 본인만 본다 — 서버가 user_id 를 응답에 싣지 않는다. 이 글(제목 · 메모)을 기기(localStorage · sessionStorage 등)에 남기지 않는다(공용 기기 · 시험이 지킨다).
//   ⚠️ 서버 글자(제목 · 메모 · 감사 메모)는 모두 ptEsc 를 거쳐 그린다 — appConfirm 의 msg 도 HTML 로 들어간다.
//   ⚠️ 맨 위 이름은 모두 pt · PT_ · renderPt 로 시작한다 — 전역 스크립트라 app.js · 다른 js 와 이름이 겹치면(특히 const) 이 파일이 통째로 안 실린다(tests/pt-front.test.cjs ⑥ · tests/lazy-load.test.cjs).
//   ⚠️ supaCall(js/api.js)은 { ok:false, error } 를 Error(코드)로 던진다 — 화면은 ptErrMsg(e) 로 받는다(코드 = e.message · e.data.error).
//   ⚠️ 날짜는 서버가 준 today(한국 날짜) 하나로만 센다 — 기기 시계 · 시간대를 믿지 않는다.

// ── 나의 기도제목 순수 함수 (여기부터) ──
// 상한 숫자 — 서버 PT_LIMITS(pray-topics.ts)와 같다. 지키는 것은 서버(DB 트리거 · 검사)이고 여기서는 입력 칸 길이 · 말에만 쓴다(tests/pt-front.test.cjs ④ 가 맞댄다).
var PT_LIMITS = { active: 20, total: 300, title: 60, note: 500, answerNote: 300, dayNote: 200 };
var PT_DOW = ['일', '월', '화', '수', '목', '금', '토'];
function ptEsc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
// 서버 오류 코드 → 성도님이 읽는 말(짧은 존댓말 · 지금 어느 경우에도 사실인 말만 — 스킬 copy-truth)
var PT_ERR_DEFAULT = '잠시 뒤 다시 해 주세요.';
var PT_ERR = {
  'closed': '지금은 열려 있지 않아요.',
  'no-user': '계정을 찾지 못했어요. 로그아웃한 뒤 다시 로그인해 주세요.',
  'guardian': '보호자 확인을 마친 뒤에 쓸 수 있어요.',
  'pin-needed': '교회 생활 확인 번호를 먼저 넣어 주세요. 첫 화면에서 이 단추를 다시 눌러 주세요.',
  'pin-locked': '오늘은 여기까지예요. 내일 다시 하시거나, 담당자에게 풀어 달라고 해 주세요.',
  'bad-op': '할 수 없는 요청이에요. 앱을 껐다가 다시 열어 주세요.',
  'bad-title': '기도제목은 한 줄로 ' + PT_LIMITS.title + '자까지 적어 주세요.',
  'bad-note': '메모가 너무 길거나 읽을 수 없는 글자가 있어요. 줄이거나 고쳐서 다시 적어 주세요.',
  'limit': '기도 중인 제목은 ' + PT_LIMITS.active + '개까지예요. 응답받은 기도로 옮기거나 지운 뒤 다시 해 주세요.',
  'limit-total': '기도제목은 모두 ' + PT_LIMITS.total + '개까지예요. 쓰지 않는 제목을 지운 뒤 다시 해 주세요.',
  'not-found': '이 기도제목을 찾지 못했어요. 목록을 다시 불러올게요.',
  'not-praying': '응답받은 기도에는 「오늘 기도했어요」를 누를 수 없어요. 다시 기도 중으로 돌린 뒤 눌러 주세요.',
  'db': '서버에서 처리하지 못했어요. 잠시 뒤 다시 해 주세요.'
};
// supaCall 이 던진 Error — 응답의 error 글(e.data.error)이 먼저 · 없으면 e.message(= 같은 코드 또는 「HTTP 500」). 통신이 끊기면 ''.
function ptCode(e) { return e && e.data && typeof e.data.error === 'string' ? e.data.error : ''; }
// 코드 문자열 또는 Error — 모르는 코드(HTTP 500 · 통신 끊김 포함)는 기본 말
function ptErrMsg(code) {
  var c = code && typeof code === 'object' ? (ptCode(code) || String(code.message == null ? '' : code.message)) : code;
  c = String(c == null ? '' : c);
  return Object.prototype.hasOwnProperty.call(PT_ERR, c) ? PT_ERR[c] : PT_ERR_DEFAULT;
}
// 서버가 준 오늘(YYYY-MM-DD)에서 6일 전 ~ 오늘의 요일 글자 일곱(맨 끝 = 오늘) — 못 읽으면 빈 글 일곱
function ptWeekLabels(today) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(today == null ? '' : today)), out = [], i;
  if (!m) { for (i = 0; i < 7; i++) out.push(''); return out; }
  var base = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  for (i = 6; i >= 0; i--) out.push(PT_DOW[new Date(base - i * 86400000).getUTCDay()]);
  return out;
}
// 「1/5」(월/일) — 날짜(앞 10자)를 못 읽으면 빈 글
function ptMdText(day) {
  var m = /^\d{4}-(\d{2})-(\d{2})/.exec(String(day == null ? '' : day));
  return m ? Number(m[1]) + '/' + Number(m[2]) : '';
}
// 기도 중 / 응답받은 기도로 가른다 — 기도 중은 서버 차례(새것 먼저) 그대로 · 응답받은 기도는 응답받은 날이 가까운 것부터(같은 날은 서버 차례 · 안정 정렬)
function ptSplit(topics) {
  var praying = [], answered = [];
  (Array.isArray(topics) ? topics : []).forEach(function (t) {
    if (!t) return;
    (t.status === 'answered' ? answered : praying).push(t);
  });
  var ix = answered.map(function (t, i) { return { t: t, i: i }; });
  ix.sort(function (a, b) {
    var x = String(a.t.answeredAt || ''), y = String(b.t.answeredAt || '');
    if (x !== y) return x < y ? 1 : -1;
    return a.i - b.i;
  });
  return { praying: praying, answered: ix.map(function (o) { return o.t; }) };
}
// 「오늘 기도한 제목 a/b」 — 기도 중인 제목만 센다(응답받은 기도는 뺀다)
function ptSummary(topics) {
  var s = ptSplit(topics), done = 0;
  s.praying.forEach(function (t) { if (t.todayDone === true) done++; });
  return { done: done, total: s.praying.length };
}
function ptSumHtml(sum) {
  var done = Number(sum && sum.done) || 0, total = Number(sum && sum.total) || 0;
  if (!total) return '<span>기도제목을 적어 보세요.</span>';
  return '<span>오늘 기도한 제목 <b>' + done + '/' + total + '</b></span>' +
    (done >= total ? '<span class="pt-sum-ok">🙏 오늘 모두 기도하셨어요</span>' : '');
}
// 최근 7일 — week 는 서버가 준 불리언 일곱(맨 끝 = 오늘) · labels 는 ptWeekLabels(today)
function ptWeekHtml(week, labels) {
  var w = Array.isArray(week) ? week : [], out = '';
  for (var i = 0; i < 7; i++) {
    var on = w[i] === true, today = i === 6;
    out += '<span class="pt-d' + (on ? ' on' : '') + (today ? ' today' : '') + '" role="listitem" aria-label="' + (today ? '오늘' : (6 - i) + '일 전') + (on ? ' 기도했어요' : ' 기록이 없어요') + '">' +
      '<i></i><b>' + ptEsc(labels && labels[i] ? labels[i] : '') + '</b></span>';
  }
  return '<div class="pt-week" role="list" aria-label="최근 7일">' + out + '</div>';
}
// 기도 중 카드 — 제목 · 메모 · 기도한 날 N일 · 7칸 · 오늘 메모 · [오늘 기도했어요][한 줄 메모] · [응답받았어요][고치기][지우기]
function ptCardHtml(t, labels) {
  var done = t.todayDone === true, days = Number(t.days) || 0;
  return '<div class="pt-card" data-id="' + ptEsc(t.id) + '">' +
    '<div class="pt-title">' + ptEsc(t.title) + '</div>' +
    (t.note ? '<p class="pt-memo">' + ptEsc(t.note) + '</p>' : '') +
    '<div class="pt-meta">기도한 날 <b>' + days + '일</b></div>' +
    ptWeekHtml(t.week, labels) +
    (done && t.todayNote ? '<p class="pt-tnote">오늘 메모 · ' + ptEsc(t.todayNote) + '</p>' : '') +
    '<div class="pt-card-b">' +
      '<button type="button" class="pt-btn pt-day' + (done ? ' on' : '') + '" data-act="day" aria-pressed="' + (done ? 'true' : 'false') + '">' + (done ? '✓ 오늘 기도했어요' : '오늘 기도했어요') + '</button>' +
      '<button type="button" class="pt-btn ghost" data-act="daynote">' + (done && t.todayNote ? '메모 고치기' : '한 줄 메모') + '</button>' +
    '</div>' +
    '<div class="pt-card-b pt-sub">' +
      '<button type="button" class="pt-btn ghost small" data-act="answer">🙌 응답받았어요</button>' +
      '<button type="button" class="pt-btn ghost small" data-act="edit">고치기</button>' +
      '<button type="button" class="pt-btn ghost small danger" data-act="delete">지우기</button>' +
    '</div>' +
    '<div class="pt-inline"></div>' +
  '</div>';
}
// 응답받은 기도 카드 — 응답받은 날 · 기도한 날 · 감사 메모 · [다시 기도 중으로][지우기]
function ptAnsweredHtml(t) {
  var md = ptMdText(t.answeredAt), days = Number(t.days) || 0;
  return '<div class="pt-card done" data-id="' + ptEsc(t.id) + '">' +
    '<div class="pt-title">' + ptEsc(t.title) + '</div>' +
    (t.note ? '<p class="pt-memo">' + ptEsc(t.note) + '</p>' : '') +
    '<div class="pt-meta">🙌 ' + (md ? ptEsc(md) + ' ' : '') + '응답받았어요 · 기도한 날 <b>' + days + '일</b></div>' +
    (t.answerNote ? '<p class="pt-anote">' + ptEsc(t.answerNote) + '</p>' : '') +
    '<div class="pt-card-b pt-sub">' +
      '<button type="button" class="pt-btn ghost small" data-act="reopen">다시 기도 중으로</button>' +
      '<button type="button" class="pt-btn ghost small danger" data-act="delete">지우기</button>' +
    '</div>' +
  '</div>';
}
// 카드 안에 펴는 칸 셋 — 고치기 · 오늘의 한 줄 메모 · 응답받았어요(감사 메모). 한 번에 하나만 펴진다(id 가 하나씩이라)
function ptEditHtml(t) {
  return '<div class="pt-form">' +
    '<label class="pt-lbl" for="pt-et">기도제목</label>' +
    '<input id="pt-et" class="pt-field" type="text" maxlength="' + PT_LIMITS.title + '" value="' + ptEsc(t.title) + '" autocomplete="off">' +
    '<label class="pt-lbl" for="pt-en">메모 <span>(선택)</span></label>' +
    '<textarea id="pt-en" class="pt-field pt-ta" rows="3" maxlength="' + PT_LIMITS.note + '">' + ptEsc(t.note) + '</textarea>' +
    '<div class="pt-card-b"><button type="button" class="pt-btn" data-act="edit-save">저장</button><button type="button" class="pt-btn ghost" data-act="cancel">취소</button></div>' +
  '</div>';
}
function ptDayNoteHtml(t) {
  return '<div class="pt-form">' +
    '<label class="pt-lbl" for="pt-dn">오늘의 한 줄 메모 <span>(선택)</span></label>' +
    '<input id="pt-dn" class="pt-field" type="text" maxlength="' + PT_LIMITS.dayNote + '" value="' + ptEsc(t.todayDone === true ? t.todayNote : '') + '" autocomplete="off">' +
    (t.todayDone === true ? '' : '<p class="pt-note">저장하면 오늘 기도한 것으로 표시돼요.</p>') +
    '<div class="pt-card-b"><button type="button" class="pt-btn" data-act="daynote-save">저장</button><button type="button" class="pt-btn ghost" data-act="cancel">취소</button></div>' +
  '</div>';
}
function ptAnswerHtml(t) {
  return '<div class="pt-form">' +
    '<p class="pt-note">「' + ptEsc(t.title) + '」을(를) 응답받은 기도로 옮겨요. 응답받은 날은 오늘로 적혀요.</p>' +
    '<label class="pt-lbl" for="pt-an">감사 메모 <span>(선택)</span></label>' +
    '<textarea id="pt-an" class="pt-field pt-ta" rows="3" maxlength="' + PT_LIMITS.answerNote + '" placeholder="어떻게 응답해 주셨는지 적어 두면 좋아요"></textarea>' +
    '<div class="pt-card-b"><button type="button" class="pt-btn" data-act="answer-save">응답받은 기도로 옮기기</button><button type="button" class="pt-btn ghost" data-act="cancel">취소</button></div>' +
  '</div>';
}
// 화면 틀 — 요약 · 한 줄 알림 · 새 기도제목 · 기도 중 목록 · 응답받은 기도 · 「나만 볼 수 있어요」
function ptFrameHtml() {
  return '<h2 class="pt-h">📿 나의 기도제목 2027</h2>' +
    '<div class="pt-sum" id="pt-sum"></div>' +
    '<p class="pt-say" id="pt-say" role="status" aria-live="polite"></p>' +
    '<div class="pt-add">' +
      '<label class="pt-lbl" for="pt-new-title">새 기도제목</label>' +
      '<input id="pt-new-title" class="pt-field" type="text" maxlength="' + PT_LIMITS.title + '" placeholder="예) 우리 가정에 평안을 주세요" autocomplete="off" enterkeyhint="done">' +
      '<button type="button" class="pt-link" data-act="memo-toggle" aria-expanded="false" aria-controls="pt-new-note-box">＋ 메모 더하기 <span>(선택)</span></button>' +
      '<div id="pt-new-note-box" hidden><textarea id="pt-new-note" class="pt-field pt-ta" rows="3" maxlength="' + PT_LIMITS.note + '" aria-label="메모" placeholder="자세히 적어 두고 싶은 것이 있으면 적어 주세요"></textarea></div>' +
      '<button type="button" class="pt-btn big" data-act="add">기도제목 더하기</button>' +
    '</div>' +
    '<h3 class="pt-h3">기도 중 <span id="pt-n1"></span></h3>' +
    '<div id="pt-list"></div>' +
    '<div id="pt-done"></div>' +
    '<p class="pt-note">이 기록은 나만 볼 수 있어요. 다른 성도님이나 목자 · 교회 관리 화면에는 나오지 않아요.</p>';
}
// ── 나의 기도제목 순수 함수 (여기까지) ──

// ── 화면 (여기부터 · 순수 구간 아래) ──
//   본보기: js/relay.js(화면 번호 rlTick 으로 늦은 응답 막기 · 아래 「첫 화면으로」 .home-fab) · js/duty.js(appConfirm 확인 창).
//   서버가 변경 액션마다 전체 목록을 돌려준다 — 화면은 받은 목록으로 통째로 다시 그린다(내 쪽 계산을 믿지 않는다).
var ptState = { topics: [], today: '', busy: 0 };   // busy = 요청 중인 화면 번호(0 = 없음) — 두 번 눌림 · 겹침을 막는다
var ptTick = 0;   // 화면을 그릴 때마다 올라간다 — 늦게 온 응답이 다른 화면을 덮지 않게
function ptWrap() { return document.querySelector('.pt-wrap'); }
function ptOn(id, fn) { var b = document.getElementById(id); if (b) b.addEventListener('click', function (e) { fn(e); }); }
function ptSay(msg) { var s = document.getElementById('pt-say'); if (s) s.textContent = msg || ''; }
function ptBusy(on) { var w = ptWrap(); if (w) w.classList.toggle('busy', !!on); }
function ptUid() { var u = loadUser(); return u && u.user_id ? u.user_id : ''; }
function ptShell(u) {
  var el = document.getElementById('app');
  el.innerHTML = '<div class="pt-wrap"><div class="ev-loading">불러오는 중…</div></div>' +
    '<button class="home-fab" id="pt-home" aria-label="첫 화면으로">' + homeFabLabel(u, true) + '</button>';
  window.scrollTo(0, 0);
  ptOn('pt-home', function () { ptTick++; renderSummary(); });
  return ++ptTick;
}
function ptFail(text) {
  var w = ptWrap(); if (!w) return;
  w.innerHTML = '<h2 class="pt-h">📿 나의 기도제목 2027</h2><p class="pt-empty">' + ptEsc(text) + '</p>' +
    '<button type="button" class="pt-btn big ghost" id="pt-retry">다시 열기</button>';
  ptOn('pt-retry', function () { renderPtHome(); });
}
function ptErrOf(e) {   // 오류 글 — 문이 닫혔다는 답이면 첫 화면 단추가 다음번에 사라지게 문 캐시를 비운다(릴레이와 같은 꼴 · 이 글이 아니라 문 값이다)
  var c = ptCode(e) || (e && e.message ? String(e.message) : '');
  if (c === 'closed') { try { if (typeof PT_KEY !== 'undefined') localStorage.setItem(PT_KEY, ''); } catch (x) {} }
  return ptErrMsg(c);
}
function ptFind(id) {
  for (var i = 0; i < ptState.topics.length; i++) if (ptState.topics[i] && ptState.topics[i].id === id) return ptState.topics[i];
  return null;
}
function ptCardEl(id) {
  var cards = document.querySelectorAll('.pt-card');
  for (var i = 0; i < cards.length; i++) if (cards[i].getAttribute('data-id') === id) return cards[i];
  return null;
}
// 서버 답 → 화면 상태. 꼴이 틀리면(옛 서버 · 빈 답) 「서버에서 처리하지 못했어요」로 던진다
function ptTake(r) {
  if (!r || r.ok !== true || !Array.isArray(r.topics)) { var e = new Error((r && r.error) || 'db'); e.data = r || { error: 'db' }; throw e; }
  ptState.topics = r.topics;
  ptState.today = String(r.today == null ? '' : r.today);
}

// ── 들어오기 ──
function renderPtHome() {
  var u = loadUser(); if (!u) { renderEntryScreen(); return; }
  var my = ptShell(u);
  ptState = { topics: [], today: '', busy: 0 };
  if (!window.api || typeof api.ptList !== 'function') { ptFail('앱이 새 판으로 바뀌었어요. 앱을 껐다가 다시 열어 주세요.'); return; }
  api.ptList(u.user_id || '').then(function (r) {
    if (my !== ptTick || !ptWrap()) return;   // 그사이 다른 화면으로 갔다
    ptTake(r);
    ptDrawFrame();
  }).catch(function (e) { if (my === ptTick) ptFail(ptErrOf(e)); });
}
function ptDrawFrame() {
  var w = ptWrap(); if (!w) return;
  w.innerHTML = ptFrameHtml();
  w.onclick = function (e) {   // 단추는 모두 data-act — 한 곳에서 받는다(다시 그려도 겹치지 않는다)
    var b = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
    if (!b || !w.contains(b)) return;
    var card = b.closest('.pt-card');
    ptAct(b.getAttribute('data-act'), card ? card.getAttribute('data-id') : '');
  };
  var ti = document.getElementById('pt-new-title');
  if (ti) ti.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); ptAdd(); } });
  ptDrawLists();
}
// 요약 · 기도 중 목록 · 응답받은 기도만 다시 그린다(위의 새 기도제목 칸에 적던 글은 그대로 둔다)
function ptDrawLists() {
  if (!ptWrap()) return;
  var s = ptSplit(ptState.topics), labels = ptWeekLabels(ptState.today), el;
  el = document.getElementById('pt-sum'); if (el) el.innerHTML = ptSumHtml(ptSummary(ptState.topics));
  el = document.getElementById('pt-n1'); if (el) el.textContent = s.praying.length + '/' + PT_LIMITS.active;
  el = document.getElementById('pt-list');
  if (el) el.innerHTML = s.praying.length ? s.praying.map(function (t) { return ptCardHtml(t, labels); }).join('')
    : '<p class="pt-empty">아직 적어 둔 기도제목이 없어요.<br>위에 첫 기도제목을 적어 보세요.</p>';
  el = document.getElementById('pt-done');
  if (el) el.innerHTML = s.answered.length
    ? '<h3 class="pt-h3">🙌 응답받은 기도 <span>' + s.answered.length + '</span></h3>' + s.answered.map(ptAnsweredHtml).join('') : '';
}

// ── 단추 ──
function ptAct(act, id) {
  if (act === 'add') { ptAdd(); return; }
  if (act === 'memo-toggle') { ptToggleMemo(); return; }
  if (act === 'cancel') { ptCloseInline(); return; }
  var t = ptFind(id);
  if (!t) return;
  if (act === 'day') ptDoDay(t);
  else if (act === 'daynote' || act === 'answer' || act === 'edit') ptOpenInline(t, act);
  else if (act === 'daynote-save') ptSaveDayNote(t);
  else if (act === 'answer-save') ptSaveAnswer(t);
  else if (act === 'edit-save') ptSaveEdit(t);
  else if (act === 'reopen') ptDoReopen(t);
  else if (act === 'delete') ptDoDelete(t);
}
function ptToggleMemo() {
  var box = document.getElementById('pt-new-note-box'), btn = document.querySelector('[data-act="memo-toggle"]');
  if (!box) return;
  box.hidden = !box.hidden;
  if (btn) btn.setAttribute('aria-expanded', box.hidden ? 'false' : 'true');
  if (!box.hidden) { var ta = document.getElementById('pt-new-note'); if (ta) { try { ta.focus(); } catch (x) {} } }
}
function ptCloseInline() {
  var slots = document.querySelectorAll('.pt-inline');
  for (var i = 0; i < slots.length; i++) { slots[i].innerHTML = ''; slots[i].removeAttribute('data-kind'); }
}
function ptOpenInline(t, kind) {   // kind = edit · answer · daynote — 같은 단추를 다시 누르면 닫는다
  var card = ptCardEl(t.id); if (!card) return;
  var slot = card.querySelector('.pt-inline'); if (!slot) return;
  var same = slot.getAttribute('data-kind') === kind;
  ptCloseInline();
  if (same) return;
  slot.setAttribute('data-kind', kind);
  slot.innerHTML = kind === 'edit' ? ptEditHtml(t) : kind === 'answer' ? ptAnswerHtml(t) : ptDayNoteHtml(t);
  var f = slot.querySelector('input,textarea');
  if (f) { try { f.focus(); } catch (x) {} }
}

// ── 서버 부르기 — 겹치지 않게 · 늦게 온 답은 버리고 · 성공하면 받은 목록으로 다시 그린다 ──
function ptCall(req, ok) {
  if (ptState.busy) return;   // 먼저 누른 것이 끝나기 전의 두 번째 누름은 받지 않는다
  var my = ptTick;
  ptState.busy = my; ptBusy(true);
  ptSay('');   // 새 동작을 시작하면 옛 한 줄 알림은 지운다 — 남아 있으면 지금 한 일처럼 읽힌다
  var end = function () { if (ptState.busy === my) ptState.busy = 0; if (my === ptTick) ptBusy(false); };
  req().then(function (r) {
    end();
    if (my !== ptTick || !ptWrap()) return;
    try { ptTake(r); } catch (e) { appAlert(ptEsc(ptErrOf(e))); return; }
    ptDrawLists();
    if (ok) ok(r);
  }, function (e) {
    end();
    if (my !== ptTick || !ptWrap()) return;
    var c = ptCode(e) || (e && e.message ? String(e.message) : '');
    appAlert(ptEsc(ptErrOf(e)));
    if (c === 'not-found' || c === 'not-praying') ptReload();   // 다른 기기에서 바뀌었다 — 목록을 다시 받는다
  });
}
function ptReload() {
  var uid = ptUid(); if (!uid || !ptWrap()) return;
  var my = ptTick;
  api.ptList(uid).then(function (r) {
    if (my !== ptTick || !ptWrap()) return;
    try { ptTake(r); } catch (e) { return; }
    ptDrawLists();
  }, function () {});
}
function ptNoUser() { renderEntryScreen(); }
function ptAdd() {
  var uid = ptUid(); if (!uid) { ptNoUser(); return; }
  var ti = document.getElementById('pt-new-title'), no = document.getElementById('pt-new-note');
  var title = ti ? ti.value : '', note = no ? no.value : '';
  if (!String(title).replace(/\s+/g, '')) { appAlert(ptEsc('기도제목을 적어 주세요.')); if (ti) { try { ti.focus(); } catch (x) {} } return; }
  ptCall(function () { return api.ptSave(uid, 'add', { title: title, note: note }); }, function () {
    if (ti) ti.value = '';
    if (no) no.value = '';
    var box = document.getElementById('pt-new-note-box'), btn = document.querySelector('[data-act="memo-toggle"]');
    if (box) box.hidden = true;
    if (btn) btn.setAttribute('aria-expanded', 'false');
    ptSay('기도제목을 더했어요. 🙏');
  });
}
function ptDoDay(t) {
  var uid = ptUid(); if (!uid) { ptNoUser(); return; }
  var on = t.todayDone !== true;
  ptCall(function () { return api.ptDay(uid, t.id, on); }, function () { ptSay(on ? '오늘 기도하셨어요. 🙏' : '오늘 표시를 지웠어요.'); });
}
function ptSaveDayNote(t) {
  var uid = ptUid(); if (!uid) { ptNoUser(); return; }
  var no = document.getElementById('pt-dn'), note = no ? no.value : '';
  var clearing = t.todayDone === true && !String(note).replace(/\s+/g, '');   // 오늘 이미 기도한 제목의 메모를 비워 저장 — 메모만 지운다
  ptCall(function () { return api.ptDay(uid, t.id, true, note); }, function () { ptSay(clearing ? '메모를 지웠어요.' : '오늘 기도를 기록했어요. 🙏'); });
}
function ptSaveEdit(t) {
  var uid = ptUid(); if (!uid) { ptNoUser(); return; }
  var ti = document.getElementById('pt-et'), no = document.getElementById('pt-en');
  var title = ti ? ti.value : '', note = no ? no.value : '';
  if (!String(title).replace(/\s+/g, '')) { appAlert(ptEsc('기도제목을 적어 주세요.')); return; }
  ptCall(function () { return api.ptSave(uid, 'edit', { id: t.id, title: title, note: note }); }, function () { ptSay('고쳤어요.'); });
}
function ptSaveAnswer(t) {
  var uid = ptUid(); if (!uid) { ptNoUser(); return; }
  var no = document.getElementById('pt-an'), note = no ? no.value : '';
  ptCall(function () { return api.ptSave(uid, 'answer', { id: t.id, answerNote: note }); }, function () {
    appAlert('🙌 응답받은 기도로 옮겼어요.<br>아래 「응답받은 기도」에서 다시 볼 수 있어요.');
  });
}
function ptDoReopen(t) {
  var uid = ptUid(); if (!uid) { ptNoUser(); return; }
  appConfirm('「' + ptEsc(t.title) + '」을(를) 다시 기도 중으로 돌릴까요?<br>적어 둔 응답 날짜와 감사 메모는 지워져요. 기도한 날 기록은 그대로예요.', { okText: '다시 기도 중으로' }).then(function (yes) {
    if (!yes) return;
    ptCall(function () { return api.ptSave(uid, 'reopen', { id: t.id }); }, function () { ptSay('다시 기도 중으로 돌렸어요.'); });
  });
}
function ptDoDelete(t) {
  var uid = ptUid(); if (!uid) { ptNoUser(); return; }
  appConfirm('「' + ptEsc(t.title) + '」을(를) 지울까요?<br>기도한 날 기록도 함께 지워지고 되돌릴 수 없어요.', { okText: '지우기', danger: true }).then(function (yes) {
    if (!yes) return;
    ptCall(function () { return api.ptDelete(uid, t.id); }, function () { ptSay('지웠어요.'); });
  });
}
// ── 화면 (끝) ──
