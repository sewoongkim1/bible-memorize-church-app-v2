// 📿 나의 기도제목 2027 — 성도님이 올해 기도제목을 적고, 날마다 「오늘 기도했어요」를 누르고, 응답받은 기도를 표시하고, 기도문을 만든다(2026-12-21 · 12-22 고침 · 설계 docs/superpowers/specs/2026-12-21-prayer-topics-2027-design.md 끝의 「2026-12-22 고침」)
//   지연 파일(LAZY_JS.prayTopics) — 첫 화면 「매일 기도-묵상」의 📿 단추를 누를 때 받는다(확인 번호 문을 묻는 동안). 문(ptVisible)은 app.js 에 있다.
//   ⚠️ 문은 단추를 숨길 뿐 — 막는 것은 서버(pt* 액션이 prayerTopicsOpen 을 보고 closed)다.
//   ⚠️ 본인만 본다 — 서버가 user_id 를 응답에 싣지 않는다. 이 글(제목 · 메모 · 기도문)을 기기(localStorage · sessionStorage 등)에 남기지 않는다(공용 기기 · 시험이 지킨다).
//   ⚠️ 서버 글자(제목 · 메모 · 감사 메모 · 기도문)는 모두 ptEsc 를 거쳐 그린다 — appConfirm 의 msg 도 HTML 로 들어간다.
//   ⚠️ 맨 위 이름은 모두 pt · PT_ · renderPt 로 시작한다 — 전역 스크립트라 app.js · 다른 js 와 이름이 겹치면(특히 const) 이 파일이 통째로 안 실린다(tests/pt-front.test.cjs ⑥ · tests/lazy-load.test.cjs).
//   ⚠️ supaCall(js/api.js)은 { ok:false, error } 를 Error(코드)로 던진다 — 화면은 ptErrMsg(e) 로 받는다(코드 = e.message · e.data.error).
//   ⚠️ 날짜는 서버가 준 today(한국 날짜) 하나로만 센다 — 기기 시계 · 시간대를 믿지 않는다. 한 주는 주일(일요일)부터 토요일까지다.
//   ⚠️ 기도한 날은 기도제목마다가 아니라 하루 한 줄이다(성도 한 분에 하루) — 기도제목을 지워도 남는다.
//   ⚠️ 기도제목 더하기 · 고치기는 팝업(#pt-modal-host) — 분류 · 3줄 제목 · 기도 상태(기도중 / 응답 / 지움). 지움은 확인을 거쳐 정말 지운다.
//   ⚠️ 기도문(AI) — 만들기는 서버가 하루 3번까지 · 기도제목이 바뀌었을 때만(prayer.canMake). 화면은 서버가 준 canMake · reason · left 만 믿는다.

// ── 나의 기도제목 순수 함수 (여기부터) ──
// 상한 숫자 — 서버 PT_LIMITS(pray-topics.ts)와 같다. 지키는 것은 서버(DB 트리거 · 검사)이고 여기서는 입력 칸 길이 · 말에만 쓴다(tests/pt-front.test.cjs ④ 가 맞댄다).
var PT_LIMITS = { active: 20, total: 300, title: 100, note: 500, answerNote: 300, dayNote: 200 };
// 분류 여섯 — 서버 PT_CATEGORIES · PT_CATEGORY_LABELS 와 DB CHECK 와 같다(세 곳 — tests/pt-front.test.cjs ④ · pt-sql.test.cjs 가 맞댄다)
var PT_CATS = ['me', 'church', 'mission', 'family', 'friend', 'work', 'etc'];
var PT_CAT_LABELS = { me: '나의 기도', church: '교회', mission: '선교', family: '가족', friend: '친구', work: '직장/학교', etc: '기타' };
var PT_DOW = ['주일', '월', '화', '수', '목', '금', '토'];   // 한 주는 주일(일)부터 — 서버 daily.week 의 맨 앞 칸 = 주일
var PT_STATUS_LABELS = { praying: '기도중', answered: '응답', 'delete': '지움' };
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
  'bad-title': '기도제목은 ' + PT_LIMITS.title + '자까지 적을 수 있어요. 줄이거나 고쳐서 다시 해 주세요.',
  'bad-note': '메모가 너무 길거나 읽을 수 없는 글자가 있어요. 줄이거나 고쳐서 다시 적어 주세요.',
  'bad-category': '분류를 다시 골라 주세요.',
  'limit': '기도 중인 제목은 ' + PT_LIMITS.active + '개까지예요. 응답받은 기도로 옮기거나 지운 뒤 다시 해 주세요.',
  'limit-total': '기도제목은 모두 ' + PT_LIMITS.total + '개까지예요. 쓰지 않는 제목을 지운 뒤 다시 해 주세요.',
  'not-found': '이 기도제목을 찾지 못했어요. 목록을 다시 불러올게요.',
  'no-topics': '기도문을 만들 기도제목이 없어요. 기도제목을 먼저 적어 주세요.',
  'unchanged': '기도제목이 그대로예요. 기도제목이나 상태가 바뀌면 다시 만들 수 있어요.',
  'limit-day': '오늘은 기도문을 모두 만들었어요. 내일 다시 만들 수 있어요.',
  'ai-failed': '기도문을 만들지 못했어요. 잠시 뒤 다시 눌러 주세요.',
  'bad-body': '기도문이 너무 짧거나 읽을 수 없는 글자가 있어요. 고쳐서 다시 저장해 주세요.',
  'no-prayer': '고칠 기도문이 없어요. 목록을 다시 불러올게요.',
  'db': '서버에서 처리하지 못했어요. 잠시 뒤 다시 해 주세요.'
};
// 다시 불러와야 하는 오류 — 다른 기기에서 바뀌었거나(not-found · unchanged · limit-day) 횟수를 서버 값으로 다시 보아야 하는 때(ai-failed · no-topics)
var PT_RELOAD = ['not-found', 'unchanged', 'limit-day', 'ai-failed', 'no-topics', 'no-prayer'];
// supaCall 이 던진 Error — 응답의 error 글(e.data.error)이 먼저 · 없으면 e.message(= 같은 코드 또는 「HTTP 500」). 통신이 끊기면 ''.
function ptCode(e) { return e && e.data && typeof e.data.error === 'string' ? e.data.error : ''; }
// 코드 문자열 또는 Error — 모르는 코드(HTTP 500 · 통신 끊김 포함)는 기본 말
function ptErrMsg(code) {
  var c = code && typeof code === 'object' ? (ptCode(code) || String(code.message == null ? '' : code.message)) : code;
  c = String(c == null ? '' : c);
  return Object.prototype.hasOwnProperty.call(PT_ERR, c) ? PT_ERR[c] : PT_ERR_DEFAULT;
}
// 「2027.01.10」 — 날짜(앞 10자)를 못 읽으면 빈 글
function ptDateText(day) {
  var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(day == null ? '' : day));
  return m ? m[1] + '.' + m[2] + '.' + m[3] : '';
}
// 서버가 준 오늘(YYYY-MM-DD)의 요일 칸 — 0 = 주일(일요일) … 6 = 토요일 · 못 읽으면 -1
function ptDowIndex(today) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(today == null ? '' : today));
  return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).getUTCDay() : -1;
}
function ptDayName(i) { return i === 0 ? '주일' : PT_DOW[i] + '요일'; }
// 예시 기도제목 — 더하기 팝업에서 누르면 제목 칸으로 옮겨진다(분류마다 셋)
var PT_SAMPLES = {
  me: ['말씀 안에서 날마다 주님과 동행하게 해 주세요', '조급함 대신 감사와 평안으로 하루를 살게 해 주세요', '건강을 지켜 주시고 맡은 일을 성실히 감당하게 해 주세요'],
  church: ['고척교회가 말씀과 기도로 든든히 서 가게 해 주세요', '담임목사님과 사역자들에게 지혜와 건강을 주세요', '교회학교와 다음 세대가 주님을 사랑하게 해 주세요'],
  mission: ['캄보디아 류등준·유소영 선교사님의 가정을 지켜주시고 섬기는 두 마을의 주민과 아이들이 예수님을 만나게 하소서.', '쪔벅플루어 마을의 선교센터 건축에 필요한 재정을 채워주셔서 건축이 순적하게 진행되도록 도와주소서.', '캄보디아와 태국의 국경 문제가 속히 해결되어 주민들이 안전하게 일상으로 돌아가게 하소서.'],
  family: ['우리 가정에 평안과 화목을 주세요', '가족 모두가 건강하고 믿음 안에서 자라게 해 주세요', '자녀가 주님의 길을 따라 바르게 자라게 해 주세요'],
  friend: ['아직 예수님을 모르는 친구에게 복음이 전해지게 해 주세요', '힘든 시간을 보내는 친구에게 위로를 주세요', '서로 격려하며 믿음을 나누는 친구가 되게 해 주세요'],
  work: ['일터와 학교에서 정직하고 성실하게 살게 해 주세요', '함께하는 사람들과 좋은 관계를 맺게 해 주세요', '시험과 중요한 결정 앞에서 지혜를 주세요'],
  etc: ['나라와 사회를 위해 기도합니다. 정의와 평화를 주세요', '어려운 이웃과 선교지를 기억하게 해 주세요', '올 한 해 계획한 일을 주님께 맡깁니다']
};
function ptSampleHtml(cat) {
  var list = PT_SAMPLES[ptCatKey(cat)] || [];
  return '<div class="pt-lbl" id="pt-m-sm">예시 <span>(누르면 위 칸에 들어가요)</span></div><div class="pt-samples" role="group" aria-labelledby="pt-m-sm">' +
    list.map(function (t, i) { return '<button type="button" class="pt-sample" data-act="m-sample" data-i="' + i + '">' + ptEsc(t) + '</button>'; }).join('') + '</div>';
}
function ptCatKey(c) { return PT_CATS.indexOf(c) >= 0 ? c : 'me'; }
// 긴 글을 한 줄로 줄여 확인 창 · 알림에 쓴다
function ptShort(s, n) {
  var t = String(s == null ? '' : s).replace(/\s+/g, ' ').replace(/^ | $/g, ''), a = Array.from(t);
  return a.length > n ? a.slice(0, n).join('') + '…' : t;
}
// 기도 중 / 응답받은 기도로 가른다(분류 cat 이 'all' 이 아니면 그 분류만) — 기도 중은 서버 차례(새것 먼저) 그대로 · 응답받은 기도는 응답받은 날이 가까운 것부터(같은 날은 서버 차례 · 안정 정렬)
function ptSplit(topics, cat) {
  var praying = [], answered = [];
  (Array.isArray(topics) ? topics : []).forEach(function (t) {
    if (!t) return;
    if (cat && cat !== 'all' && ptCatKey(t.category) !== cat) return;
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
function ptChipHtml(c) {
  var k = ptCatKey(c);
  return '<span class="pt-chip pt-c-' + k + '">' + ptEsc(PT_CAT_LABELS[k]) + '</span>';
}
// 분류로 골라 보기 — 전체 + 여섯. 기도제목이 하나도 없으면 그리지 않는다
function ptFilterHtml(topics, filter) {
  if (!Array.isArray(topics) || !topics.length) return '';
  var f = filter === 'all' || PT_CATS.indexOf(filter) >= 0 ? filter : 'all';
  return ['all'].concat(PT_CATS).map(function (c) {
    var on = c === f;
    return '<button type="button" class="pt-fchip' + (on ? ' on' : '') + '" data-act="filter" data-cat="' + c + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + ptEsc(c === 'all' ? '전체' : PT_CAT_LABELS[c]) + '</button>';
  }).join('');
}
// 이번 주 일곱 칸(주일 ~ 토요일) — week 는 서버가 준 불리언 일곱(맨 앞 = 주일) · dow 는 오늘의 칸(ptDowIndex) — 오늘은 표시하고 아직 안 온 날은 흐리게
function ptWeekHtml(week, dow) {
  var w = Array.isArray(week) ? week : [], out = '';
  for (var i = 0; i < 7; i++) {
    var on = w[i] === true, today = i === dow, future = dow >= 0 && i > dow;
    out += '<span class="pt-d' + (on ? ' on' : '') + (today ? ' today' : '') + (future ? ' future' : '') + '" role="listitem" aria-label="' + (today ? '오늘 ' : '') + ptDayName(i) + (on ? ' 기도했어요' : future ? ' 아직 오지 않았어요' : ' 기록이 없어요') + '">' +
      '<i></i><b>' + PT_DOW[i] + '</b></span>';
  }
  return '<div class="pt-week" role="list" aria-label="이번 주 주일부터 토요일까지">' + out + '</div>';
}
// 맨 위 「기도한 날 N일」 — 한 주 일곱 칸 · 오늘 메모 · [오늘 기도했어요][한 줄 메모] · 메모 칸이 펴지는 자리(기도제목마다가 아니라 하루 한 줄)
// 「한 줄 메모」는 2026-12-22 친구 요청으로 숨겼다 — 다시 켜려면 PT_DAYNOTE_ON = true 한 줄(서버 · 저장은 그대로 · 처리 함수도 남아 있다)
var PT_DAYNOTE_ON = false;
function ptDaysHtml(daily, today) {
  var d = daily || {}, total = Number(d.total) || 0, done = d.todayDone === true;
  return '<div class="pt-days-top"><div class="pt-days-h">기도한 날 <b>' + total + '일</b></div>' +
    '<button type="button" class="pt-cal-b" data-act="cal" aria-label="달력으로 보기" title="달력으로 보기">📅</button></div>' +
    '<p class="pt-days-cap">이번 주 · 주일(일) ~ 토요일</p>' +
    ptWeekHtml(d.week, ptDowIndex(today)) +
    (PT_DAYNOTE_ON && done && d.todayNote ? '<p class="pt-tnote">오늘 메모 · ' + ptEsc(d.todayNote) + '</p>' : '') +
    '<div class="pt-card-b">' +
      '<button type="button" class="pt-btn pt-day' + (done ? ' on' : '') + '" data-act="day" aria-pressed="' + (done ? 'true' : 'false') + '">' + (done ? '✓ 오늘 기도했어요' : '오늘 기도했어요') + '</button>' +
      (PT_DAYNOTE_ON ? '<button type="button" class="pt-btn ghost" data-act="daynote">' + (done && d.todayNote ? '메모 고치기' : '한 줄 메모') + '</button>' : '') +
    '</div>' +
    '<div class="pt-inline" id="pt-day-inline">' + (typeof ptState === 'object' && ptState && ptState.cal ? ptCalHtml(ptState.cal, today) : '') + '</div>';
}
// 📅 달력 — 한 달(일요일부터) · 기도한 날은 채운 동그라미 · 오늘은 테두리. cal = { month: 'YYYY-MM', days: [일...] | null(불러오는 중) }
function ptCalHtml(cal, today) {
  var m = /^(\d{4})-(\d{2})$/.exec(cal && cal.month || ''); if (!m) return '';
  var y = Number(m[1]), mo = Number(m[2]), first = new Date(Date.UTC(y, mo - 1, 1)).getUTCDay(), n = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  var on = {}, ds = cal.days || []; for (var k = 0; k < ds.length; k++) on[ds[k]] = true;
  var tm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(today || '')), isNow = !!tm && Number(tm[1]) === y && Number(tm[2]) === mo, td = isNow ? Number(tm[3]) : 0;
  var head = '', cells = '', i;
  for (i = 0; i < 7; i++) head += '<span class="pt-cal-w">' + (i === 0 ? '일' : PT_DOW[i]) + '</span>';
  for (i = 0; i < first; i++) cells += '<span class="pt-cal-c empty"></span>';
  for (i = 1; i <= n; i++) cells += '<span class="pt-cal-c' + (on[i] ? ' on' : '') + (i === td ? ' today' : '') + (isNow && i > td ? ' future' : '') + '" aria-label="' + mo + '월 ' + i + '일' + (on[i] ? ' 기도한 날' : '') + '">' + i + '</span>';
  var canNext = !(tm && (y > Number(tm[1]) || (y === Number(tm[1]) && mo >= Number(tm[2]))));
  return '<div class="pt-cal">' +
    '<div class="pt-cal-h"><button type="button" class="pt-cal-n" data-act="cal-prev" aria-label="지난달">‹</button><b>' + y + '년 ' + mo + '월' + (cal.days ? ' · ' + ds.length + '일' : '') + '</b>' +
    '<button type="button" class="pt-cal-n" data-act="cal-next" aria-label="다음달"' + (canNext ? '' : ' disabled') + '>›</button>' +
    '<button type="button" class="pt-cal-x" data-act="cal-close" aria-label="달력 닫기">닫기</button></div>' +
    '<div class="pt-cal-g" role="grid">' + head + cells + '</div>' +
    (cal.days ? '' : '<p class="pt-note">불러오는 중이에요…</p>') + '</div>';
}
// 오늘의 한 줄 메모 칸(맨 위 카드 안에 펴진다)
function ptDayNoteHtml(daily) {
  var d = daily || {}, done = d.todayDone === true;
  return '<div class="pt-form">' +
    '<label class="pt-lbl" for="pt-dn">오늘의 한 줄 메모 <span>(선택)</span></label>' +
    '<input id="pt-dn" class="pt-field" type="text" maxlength="' + PT_LIMITS.dayNote + '" value="' + ptEsc(done ? d.todayNote : '') + '" autocomplete="off">' +
    (done ? '' : '<p class="pt-note">저장하면 오늘 기도한 것으로 표시돼요.</p>') +
    '<div class="pt-card-b"><button type="button" class="pt-btn" data-act="daynote-save">저장</button><button type="button" class="pt-btn ghost" data-act="cancel">취소</button></div>' +
  '</div>';
}
// 기도제목 목록 머리 — 「기도 중 N/20」 · [＋ 새 기도제목] · [📝 기도문 작성](서버가 만들 수 있다고 한 때만 켜진다 — prayer.canMake)
function ptHeadHtml(n, prayer) {
  return '<h3 class="pt-h3">기도 중 <span id="pt-n1">' + (Number(n) || 0) + '개</span>' + ((Number(n) || 0) >= PT_LIMITS.active - 2 ? ' <span class="pt-cap">(한도 ' + PT_LIMITS.active + '개)</span>' : '') + '</h3>' +
    '<div class="pt-list-b">' +
      '<button type="button" class="pt-btn small" data-act="add-open">＋ 새 기도제목</button>' +
    '</div>';
}
// 기도문 단추 아래 안내 — 서버가 준 이유(reason)와 횟수(left · max)로만 말한다(내 쪽 계산을 믿지 않는다)
function ptPrayerHint(p) {
  var left = Number(p && p.left) || 0, max = Number(p && p.max) || 3;
  if (!p) return '';
  if (p.reason === 'no-topics') return '기도제목에 맞는 기도문을 만들어 드려요.';
  if (p.reason === 'fresh') return '기도제목이나 상태가 바뀌면 다시 만들 수 있어요.';
  if (p.reason === 'limit') return '오늘은 ' + max + '번 모두 만들었어요. 내일 다시 만들 수 있어요.';
  if (p.canMake === true) return (p.has === true ? '기도제목이 바뀌었어요. 새 기도문을 만들 수 있어요.' : '기도제목에 맞는 기도문을 만들어 드려요.') + ' 오늘 ' + left + '번 더 만들 수 있어요.';
  return '';
}
// 안내 한 줄 + (있으면) 기도문 카드 — open 이면 전부 펼치고 아니면 몇 줄만
var ptReading = false;   // 기도문 읽어주는 중(2026-12-22 친구 「읽어주는 버튼」) — 소리는 app.js 의 speakLong · stopSpeaking 을 쓴다
function ptPrayerHtml(p, open, editing) {
  var can = !!p && p.canMake === true;
  var out = '<div class="pt-make-row"><div class="pt-make-b"><button type="button" class="pt-btn small gold" id="pt-make" data-act="prayer-make" aria-describedby="pt-hint"' + (can ? '' : ' disabled') + '>📝 기도문 작성</button></div>' +
    '<p class="pt-hint" id="pt-hint">' + ptEsc(ptPrayerHint(p)) + '</p></div>';
  if (!p || p.has !== true || !p.body) return out;
  var md = ptDateText(p.madeAt);
  return out + '<div class="pt-prayer">' +
    '<div class="pt-prayer-h"><b>🙏 나의 기도문</b>' + (md ? '<span class="pt-date">' + ptEsc(md) + ' 만듦</span>' : '') + '</div>' +
    (editing === true
      ? '<textarea id="pt-pe" class="pt-field pt-ta-pray" rows="12" maxlength="4000" aria-label="기도문 고치기">\n' + ptEsc(p.body) + '</textarea>' +
        '<div class="pt-card-b"><button type="button" class="pt-btn small" data-act="prayer-edit-save">저장</button>' +
        '<button type="button" class="pt-btn ghost small" data-act="prayer-edit-cancel">취소</button></div>' +
      '</div>'
      : '<p class="pt-prayer-body" id="pt-prayer-body">' + ptEsc(p.body) + '</p>' +
    '<div class="pt-card-b">' +   // 접기 · 펼치기는 없앴다(2026-12-22 친구 — 늘 펼쳐 보인다) · 차례: 고치기 · 지우기 · 그림으로 보내기 · 글로 보내기
      '<button type="button" class="pt-btn ghost small" data-act="prayer-edit">✏️ 고치기</button>' +
      '<button type="button" class="pt-btn ghost small danger" data-act="prayer-delete">기도문 지우기</button>' +
      '<button type="button" class="pt-btn ghost small" data-act="prayer-image">🖼️ 그림으로 보내기</button>' +
      '<button type="button" class="pt-btn ghost small" data-act="prayer-share">📤 글로 보내기</button>' +
      '<button type="button" class="pt-btn ghost small" data-act="prayer-read" aria-pressed="' + (ptReading ? 'true' : 'false') + '">' + (ptReading ? '⏹ 멈추기' : '🔊 읽어주기') + '</button>' + (typeof ptVoiceBtn === 'function' ? ptVoiceBtn() : '') +
    '</div>' +
  '</div>');
}
function ptCardTop(t) {
  var d = ptDateText(t.createdAt);
  return '<div class="pt-card-top">' + ptChipHtml(t.category) + (d ? '<span class="pt-date">' + ptEsc(d) + '</span>' : '') +
    '<button type="button" class="pt-edit" data-act="edit" aria-label="고치기" title="고치기">✏️</button></div>';
}
// 기도 중 카드 — 분류 · 날짜 · ✏️ 고치기 아이콘(윗줄 오른쪽 · 2026-12-22 친구) · 제목(3줄) · 메모 · (상태 바꾸기 · 지우기는 팝업 안에서)
function ptCardHtml(t) {
  return '<div class="pt-card" data-id="' + ptEsc(t.id) + '">' + ptCardTop(t) +
    '<div class="pt-title">' + ptEsc(t.title) + '</div>' +
    (t.note ? '<p class="pt-memo">' + ptEsc(t.note) + '</p>' : '') +
  '</div>';
}
// 응답받은 기도 카드 — 분류 · 입력한 날 · 제목 · 메모 · 응답받은 날 · 감사 메모 · [고치기]
function ptAnsweredHtml(t) {
  var d = ptDateText(t.answeredAt);
  return '<div class="pt-card done" data-id="' + ptEsc(t.id) + '">' + ptCardTop(t) +
    '<div class="pt-title">' + ptEsc(t.title) + '</div>' +
    (t.note ? '<p class="pt-memo">' + ptEsc(t.note) + '</p>' : '') +
    '<div class="pt-meta">🙌 ' + (d ? ptEsc(d) + ' ' : '') + '응답받았어요</div>' +
    (t.answerNote ? '<p class="pt-anote">' + ptEsc(t.answerNote) + '</p>' : '') +
  '</div>';
}
// 팝업 — m = { mode: 'add' | 'edit', title, note, category, status: 'praying' | 'answered' | 'delete', origStatus, answerNote, noteOpen }
//   더하기 = 분류 · 3줄 제목 · (자세히 쓰기) / 고치기 = 거기에 기도 상태(기도중 · 응답 · 지움) · 응답이면 감사 메모.
//   textarea 는 첫 줄바꿈을 파서가 버리므로 한 줄을 더 얹는다(앞에 줄바꿈이 있는 제목이 그대로 돌아오게).
function ptModalHtml(m) {
  m = m || {};
  var edit = m.mode === 'edit', cat = ptCatKey(m.category);
  var st = m.status === 'answered' || m.status === 'delete' ? m.status : 'praying';
  var orig = m.origStatus === 'answered' ? 'answered' : 'praying';
  var cats = PT_CATS.map(function (c) {
    return '<button type="button" class="pt-cat' + (c === cat ? ' on' : '') + '" data-act="m-cat" data-cat="' + c + '" aria-pressed="' + (c === cat ? 'true' : 'false') + '">' + ptEsc(PT_CAT_LABELS[c]) + '</button>';
  }).join('');
  var seg = '';
  if (edit) {
    seg = '<div class="pt-lbl" id="pt-m-sl">기도 상태</div><div class="pt-seg" role="group" aria-labelledby="pt-m-sl">' +
      ['praying', 'answered', 'delete'].map(function (s) {
        return '<button type="button" class="pt-seg-b' + (s === st ? ' on' : '') + (s === 'delete' ? ' danger' : '') + '" data-act="m-status" data-status="' + s + '" aria-pressed="' + (s === st ? 'true' : 'false') + '">' + ptEsc(PT_STATUS_LABELS[s]) + '</button>';
      }).join('') + '</div>';
    if (st === 'answered') {
      seg += (orig === 'answered' ? '' : '<p class="pt-note">저장하면 응답받은 기도로 옮겨져요. 응답받은 날은 오늘로 적혀요.</p>') +
        '<label class="pt-lbl" for="pt-m-an">감사 메모 <span>(선택)</span></label>' +
        '<textarea id="pt-m-an" class="pt-field pt-ta" rows="3" maxlength="' + PT_LIMITS.answerNote + '" placeholder="어떻게 응답해 주셨는지 적어 두면 좋아요">\n' + ptEsc(m.answerNote) + '</textarea>';
    } else if (st === 'delete') {
      seg += '<p class="pt-m-warn">저장하면 이 기도제목이 지워져요. 되돌릴 수 없어요.</p>';
    } else if (orig === 'answered') {
      seg += '<p class="pt-note">저장하면 다시 기도 중으로 돌아가요. 응답 날짜와 감사 메모는 지워져요.</p>';
    }
  }
  var del = edit && st === 'delete';
  return '<div class="pt-modal" id="pt-modal">' +
    '<div class="pt-m-card" role="dialog" aria-modal="true" aria-labelledby="pt-m-h">' +
      '<h3 class="pt-m-h" id="pt-m-h">' + (edit ? '기도제목 고치기' : '새 기도제목') + '</h3>' +
      '<div class="pt-lbl" id="pt-m-cl">분류</div>' +
      '<div class="pt-cats" role="group" aria-labelledby="pt-m-cl">' + cats + '</div>' +
      '<label class="pt-lbl" for="pt-m-title">기도제목 <span>(3줄 · ' + PT_LIMITS.title + '자까지)</span></label>' +
      '<textarea id="pt-m-title" class="pt-field pt-ta3" rows="3" maxlength="' + PT_LIMITS.title + '" placeholder="예) 우리 가정에 평안을 주세요">\n' + ptEsc(m.title) + '</textarea>' +
      (edit ? '' : ptSampleHtml(cat)) +
      seg +
      (m.noteOpen === true
        ? '<label class="pt-lbl" for="pt-m-note">자세히 쓰기 <span>(선택)</span></label><textarea id="pt-m-note" class="pt-field pt-ta" rows="3" maxlength="' + PT_LIMITS.note + '" placeholder="자세히 적어 두고 싶은 것이 있으면 적어 주세요">\n' + ptEsc(m.note) + '</textarea>'
        : '<button type="button" class="pt-link" data-act="m-memo">＋ 자세히 쓰기 <span>(선택)</span></button>') +
      '<div class="pt-m-b">' +
        '<button type="button" class="pt-btn' + (del ? ' danger-fill' : '') + '" data-act="m-save">' + (del ? '지우기' : edit ? '저장' : '더하기') + '</button>' +
        '<button type="button" class="pt-btn ghost" data-act="m-cancel">취소</button>' +
      '</div>' +
    '</div>' +
  '</div>';
}
// 화면 틀 — 맨 위 「기도한 날」 · 한 줄 알림 · 기도제목 머리 · 분류 고르기 · 기도 중 목록 · 응답받은 기도 · 기도문(2026-12-22 친구 — 기도제목 아래 · 「기도문 작성」 단추는 기도문 위) · 「나만 볼 수 있어요」 · 팝업 자리
function ptFrameHtml() {
  return '<h2 class="pt-h">📿 나의 기도노트</h2>' +
    '<div class="pt-days" id="pt-days"></div>' +
    '<p class="pt-say" id="pt-say" role="status" aria-live="polite"></p>' +
    '<div class="pt-list-h" id="pt-head"></div>' +
    '<div class="pt-filter" id="pt-filter" role="group" aria-label="분류로 골라 보기"></div>' +
    '<div id="pt-list"></div>' +
    '<div id="pt-done"></div>' +
    '<div id="pt-prayer"></div>' +
    '<p class="pt-note">기도제목은 나만 볼 수 있어요. 다른 성도님이나 목자 · 교회 관리 화면에는 나오지 않아요.</p>' +
    '<div id="pt-modal-host"></div>';
}
// ── 나의 기도제목 순수 함수 (여기까지) ──

// ── 화면 (여기부터 · 순수 구간 아래) ──
//   본보기: js/relay.js(화면 번호 rlTick 으로 늦은 응답 막기 · 아래 「첫 화면으로」 .home-fab) · js/duty.js(appConfirm 확인 창).
//   서버가 변경 액션마다 전체 목록을 돌려준다 — 화면은 받은 목록으로 통째로 다시 그린다(내 쪽 계산을 믿지 않는다).
var ptState = { topics: [], daily: null, prayer: null, today: '', busy: 0, filter: 'all', modal: null, prayerOpen: true, prayerEdit: false, openerSel: '' };   // busy = 요청 중인 화면 번호(0 = 없음) — 두 번 눌림 · 겹침을 막는다
var ptTick = 0;   // 화면을 그릴 때마다 올라간다 — 늦게 온 응답이 다른 화면을 덮지 않게
function ptWrap() { return document.querySelector('.pt-wrap'); }
function ptOn(id, fn) { var b = document.getElementById(id); if (b) b.addEventListener('click', function (e) { fn(e); }); }
function ptSay(msg) { var s = document.getElementById('pt-say'); if (s) s.textContent = msg || ''; }
function ptBusy(on) { var w = ptWrap(); if (w) w.classList.toggle('busy', !!on); }
function ptUid() { var u = loadUser(); return u && u.user_id ? u.user_id : ''; }
function ptFocus(id) { var el = document.getElementById(id); if (el && el.focus) { try { el.focus(); } catch (x) {} } }
function ptShell(u) {
  var el = document.getElementById('app');
  el.innerHTML = '<div class="pt-wrap"><div class="ev-loading">불러오는 중…</div></div>' +
    '<button class="home-fab" id="pt-home" aria-label="첫 화면으로">' + homeFabLabel(u, true) + '</button>';
  window.scrollTo(0, 0);
  ptOn('pt-home', function () { ptTick++; ptState.modal = null; renderSummary(); });
  return ++ptTick;
}
function ptFail(text) {
  var w = ptWrap(); if (!w) return;
  w.innerHTML = '<h2 class="pt-h">📿 나의 기도노트</h2><p class="pt-empty">' + ptEsc(text) + '</p>' +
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
// 서버 답 → 화면 상태. 꼴이 틀리면(옛 서버 · 빈 답) 「서버에서 처리하지 못했어요」로 던진다
function ptTake(r) {
  if (!r || r.ok !== true || !Array.isArray(r.topics) || !r.daily || !Array.isArray(r.daily.week) || !r.prayer || typeof r.prayer !== 'object') {
    var e = new Error((r && r.error) || 'db'); e.data = r || { error: 'db' }; throw e;
  }
  ptState.topics = r.topics;
  ptState.daily = r.daily;
  ptState.prayer = r.prayer;
  ptState.today = String(r.today == null ? '' : r.today);
}

// ── 들어오기 ──
function renderPtHome() {
  ptReadPrayerStop();
  var u = loadUser(); if (!u) { renderEntryScreen(); return; }
  var my = ptShell(u);
  ptState = { topics: [], daily: null, prayer: null, today: '', busy: 0, filter: 'all', modal: null, prayerOpen: true, prayerEdit: false, openerSel: '' };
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
  w.onclick = function (e) {   // 단추는 모두 data-act — 한 곳에서 받는다(다시 그려도 겹치지 않는다 · 팝업도 이 틀 안이다)
    var b = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
    if (!b || !w.contains(b)) return;
    var card = b.closest('.pt-card');
    ptAct(b.getAttribute('data-act'), card ? card.getAttribute('data-id') : '', b);
  };
  w.onkeydown = ptKey;
  ptDrawAll();
}
function ptDrawDays() {
  var el = document.getElementById('pt-days');
  if (el) el.innerHTML = ptDaysHtml(ptState.daily, ptState.today);
}
// 머리 · 기도문 · 분류 고르기 · 기도 중 목록 · 응답받은 기도 — 팝업과 위의 기도한 날은 건드리지 않는다
function ptDrawTopics() {
  if (!ptWrap()) return;
  var s = ptSplit(ptState.topics, ptState.filter), n = ptSplit(ptState.topics, 'all').praying.length, el;
  el = document.getElementById('pt-head'); if (el) el.innerHTML = ptHeadHtml(n, ptState.prayer);
  el = document.getElementById('pt-prayer'); if (el) el.innerHTML = ptPrayerHtml(ptState.prayer, ptState.prayerOpen, ptState.prayerEdit);
  el = document.getElementById('pt-filter'); if (el) el.innerHTML = ptFilterHtml(ptState.topics, ptState.filter);
  el = document.getElementById('pt-list');
  if (el) el.innerHTML = s.praying.length ? s.praying.map(function (t) { return ptCardHtml(t); }).join('')
    : ptState.topics.length ? '<p class="pt-empty">' + (PT_CATS.indexOf(ptState.filter) >= 0 ? '이 분류에는 기도 중인 제목이 없어요.' : '지금 기도 중인 제목이 없어요.') + '</p>'
    : '<p class="pt-empty">아직 적어 둔 기도제목이 없어요.<br>「＋ 새 기도제목」으로 첫 기도제목을 적어 보세요.</p>';
  el = document.getElementById('pt-done');
  if (el) el.innerHTML = s.answered.length
    ? '<h3 class="pt-h3">🙌 응답받은 기도 <span>' + s.answered.length + '</span></h3>' + s.answered.map(function (t) { return ptAnsweredHtml(t); }).join('') : '';
}
function ptDrawAll() { ptDrawDays(); ptDrawTopics(); }
// 자판이 올라오면 보이는 높이(visualViewport)가 줄어든다 — 팝업을 그 높이에 맞추고, 눌러 둔 칸이 가려지지 않게 끌어올린다(2026-12-22 친구 「자판이 올라오면 스크롤이 안 돼요」)
var ptVvOn = false;
function ptFitModal(center) {
  var card = document.querySelector('#pt-modal .pt-m-card'), mod = document.getElementById('pt-modal');
  if (!card || !mod) return;
  var vv = window.visualViewport, h = vv && vv.height ? vv.height : window.innerHeight;
  mod.style.top = (vv && vv.offsetTop ? vv.offsetTop : 0) + 'px';   // 자판이 올라오며 화면이 밀려도 팝업은 보이는 쪽에 붙는다
  mod.style.height = h + 'px';
  mod.style.bottom = 'auto';
  card.style.maxHeight = Math.max(240, Math.round(h * 0.96)) + 'px';
  var a = document.activeElement;   // 칸을 끌어올리는 것은 자판이 올라온(크기가 바뀐) 그때 한 번만 — 스크롤 때마다 하면 손가락을 거슬러 되돌린다
  if (center === true && a && a.scrollIntoView && card.contains(a)) { try { a.scrollIntoView({ block: 'nearest' }); } catch (x) {} }
}
function ptVvResize() { ptFitModal(true); }
function ptVvScroll() { ptFitModal(false); }
function ptWatchViewport(on) {
  var vv = window.visualViewport; if (!vv) return;
  if (on && !ptVvOn) { vv.addEventListener('resize', ptVvResize); vv.addEventListener('scroll', ptVvScroll); ptVvOn = true; }
  if (!on && ptVvOn) { vv.removeEventListener('resize', ptVvResize); vv.removeEventListener('scroll', ptVvScroll); ptVvOn = false; }
}
function ptDrawModal() {
  var h = document.getElementById('pt-modal-host');
  if (h) h.innerHTML = ptState.modal ? ptModalHtml(ptState.modal) : '';
  ptWatchViewport(!!ptState.modal);
  if (ptState.modal) ptFitModal(false);
}

// ── 팝업 ──
function ptOpenModal(mode, t) {
  if (ptState.modal) return;
  if (mode === 'edit' && t) {
    var st = t.status === 'answered' ? 'answered' : 'praying';
    ptState.modal = { mode: 'edit', id: t.id, title: String(t.title == null ? '' : t.title), title0: String(t.title == null ? '' : t.title), note: String(t.note == null ? '' : t.note),
      category: ptCatKey(t.category), status: st, origStatus: st, answerNote: String(t.answerNote == null ? '' : t.answerNote), noteOpen: !!t.note };
    ptState.openerSel = /^[0-9a-f-]{8,40}$/i.test(String(t.id)) ? '.pt-card[data-id="' + t.id + '"] [data-act="edit"]' : '';
  } else {
    ptState.modal = { mode: 'add', id: '', title: '', title0: '', note: '', category: PT_CATS.indexOf(ptState.filter) >= 0 ? ptState.filter : 'me', status: 'praying', origStatus: 'praying', answerNote: '', noteOpen: false };
    ptState.openerSel = '[data-act="add-open"]';
  }
  ptDrawModal();
  ptFocus('pt-m-title');
}
function ptCloseModal() {
  if (!ptState.modal) return;
  ptState.modal = null;
  ptDrawModal();
  var sel = ptState.openerSel; ptState.openerSel = '';
  var op = sel ? document.querySelector(sel) : null;   // 열었던 단추로 돌아간다(다시 그려져 없어졌으면 건너뛴다)
  if (op && op.focus) { try { op.focus(); } catch (x) {} }
}
// 칸에 적던 글을 상태로 옮긴다 — 분류 · 상태를 바꿔 팝업을 다시 그리기 전에 · 저장하기 전에
function ptSyncModal() {
  var m = ptState.modal; if (!m) return;
  var el = document.getElementById('pt-m-title'); if (el) m.title = el.value;
  el = document.getElementById('pt-m-note'); if (el) m.note = el.value;
  el = document.getElementById('pt-m-an'); if (el) m.answerNote = el.value;
}
function ptModalRedraw(focusSel, focusId) {
  ptDrawModal();
  if (focusId) { ptFocus(focusId); return; }
  var el = focusSel ? document.querySelector(focusSel) : null;
  if (el && el.focus) { try { el.focus(); } catch (x) {} }
}
// Esc 는 팝업을 닫고 · Tab 은 팝업 안에서만 돈다
function ptKey(e) {
  if (!ptState.modal) return;
  if (e.key === 'Escape') { if (e.preventDefault) e.preventDefault(); ptCloseModal(); return; }
  if (e.key !== 'Tab') return;
  var h = document.getElementById('pt-modal-host');
  var f = h && h.querySelectorAll ? h.querySelectorAll('button:not([disabled]),textarea,input') : [];
  if (!f.length) return;
  var first = f[0], last = f[f.length - 1], cur = document.activeElement;
  if (!h.contains || !h.contains(cur)) { if (e.preventDefault) e.preventDefault(); first.focus(); return; }
  if (e.shiftKey && cur === first) { if (e.preventDefault) e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && cur === last) { if (e.preventDefault) e.preventDefault(); first.focus(); }
}

// ── 단추 ──
function ptAct(act, id, b) {
  var m = ptState.modal;
  if (act === 'add-open') { ptOpenModal('add'); return; }
  if (act === 'edit') { var t = ptFind(id); if (t) ptOpenModal('edit', t); return; }
  if (act === 'm-save') { ptSaveModal(); return; }
  if (act === 'm-cancel') { ptCloseModal(); return; }
  if (act === 'm-cat' || act === 'm-status') {
    if (!m || !b) return;
    ptSyncModal();
    if (act === 'm-cat') {
      m.category = ptCatKey(b.getAttribute('data-cat'));
      ptModalRedraw('.pt-cat[data-cat="' + m.category + '"]');
    } else {
      var s = b.getAttribute('data-status');
      m.status = s === 'answered' || s === 'delete' ? s : 'praying';
      ptModalRedraw('.pt-seg-b[data-status="' + m.status + '"]');
    }
    return;
  }
  if (act === 'm-sample') {
    if (!m || !b) return;
    ptSyncModal();
    var sm = PT_SAMPLES[ptCatKey(m.category)] || [], si = parseInt(b.getAttribute('data-i'), 10);
    if (sm[si]) { m.title = sm[si]; ptModalRedraw('', 'pt-m-title'); }
    return;
  }
  if (act === 'm-memo') { if (!m) return; ptSyncModal(); m.noteOpen = true; ptModalRedraw('', 'pt-m-note'); return; }
  if (act === 'filter') { var c = b ? b.getAttribute('data-cat') : 'all'; ptState.filter = c === 'all' || PT_CATS.indexOf(c) >= 0 ? c : 'all'; ptDrawTopics(); return; }
  if (act === 'cancel') { ptCloseInline(); return; }
  if (act === 'day') { ptDoDay(); return; }
  if (act === 'daynote') { ptOpenDayNote(); return; }
  if (act === 'daynote-save') { ptSaveDayNote(); return; }
  if (act === 'prayer-make') { ptMakePrayer(); return; }
  if (act === 'prayer-share') { ptSharePrayer(); return; }
  if (act === 'prayer-read') { ptReadPrayer(); return; }
  if (act === 'prayer-voice') { ptNextVoice(); return; }
  if (act === 'cal') { if (ptState.cal) { ptCalClose(); } else { var t0 = String(ptState.today || ''); ptCalGo(t0.slice(0, 7)); } return; }
  if (act === 'cal-prev' || act === 'cal-next') { ptCalStep(act === 'cal-next' ? 1 : -1); return; }
  if (act === 'cal-close') { ptCalClose(); return; }
  if (act === 'prayer-edit') { ptReadPrayerStop(); ptState.prayerEdit = true; ptDrawTopics(); ptFocus('pt-pe'); return; }
  if (act === 'prayer-edit-cancel') { ptState.prayerEdit = false; ptDrawTopics(); return; }
  if (act === 'prayer-edit-save') { ptSavePrayerEdit(); return; }
  if (act === 'prayer-image') { ptSharePrayerImage(); return; }
  if (act === 'prayer-delete') { ptDeletePrayer(); return; }
}
function ptCloseInline() { var s = document.getElementById('pt-day-inline'); if (s) s.innerHTML = ''; }
function ptCalClose() { ptState.cal = null; var s = document.getElementById('pt-day-inline'); if (s) s.innerHTML = ''; }
function ptCalDraw() { var s = document.getElementById('pt-day-inline'); if (s) s.innerHTML = ptState.cal ? ptCalHtml(ptState.cal, ptState.today) : ''; }
function ptCalGo(month) {   // 그 달을 서버에서 받아 그린다(읽기만 — 겹치는 요청은 마지막 것만 받는다)
  var uid = ptUid(); if (!uid) { ptNoUser(); return; }
  if (!/^\d{4}-\d{2}$/.test(month)) return;
  ptState.cal = { month: month, days: null }; ptCalDraw();
  var my = ptTick;
  api.ptMonth(uid, month).then(function (r) {
    if (my !== ptTick || !ptWrap() || !ptState.cal || ptState.cal.month !== month) return;
    ptState.cal = { month: month, days: Array.isArray(r && r.days) ? r.days : [] }; ptCalDraw();
  }, function (e) {
    if (my !== ptTick || !ptWrap()) return;
    ptState.cal = null; ptCalDraw(); appAlert(ptEsc(ptErrOf(e)));
  });
}
function ptCalStep(d) {
  var c = ptState.cal, m = c && /^(\d{4})-(\d{2})$/.exec(c.month); if (!m) return;
  var t = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1 + d, 1)), ym = t.getUTCFullYear() + '-' + String(t.getUTCMonth() + 1).padStart(2, '0');
  var tm = String(ptState.today || '').slice(0, 7); if (tm && ym > tm) return;
  ptCalGo(ym);
}
function ptOpenDayNote() {   // 같은 단추를 다시 누르면 닫는다
  var s = document.getElementById('pt-day-inline'); if (!s) return;
  if (s.innerHTML) { s.innerHTML = ''; return; }
  s.innerHTML = ptDayNoteHtml(ptState.daily);
  ptFocus('pt-dn');
}

// ── 서버 부르기 — 겹치지 않게 · 늦게 온 답은 버리고 · 성공하면 받은 목록으로 다시 그린다 ──
//   pending = 오래 걸리는 일(기도문 만들기)의 한 줄 안내 — 성공 · 실패하면 지운다
function ptCall(req, ok, pending) {
  if (ptState.busy) return;   // 먼저 누른 것이 끝나기 전의 두 번째 누름은 받지 않는다
  var my = ptTick;
  ptState.busy = my; ptBusy(true);
  ptSay(pending || '');   // 새 동작을 시작하면 옛 한 줄 알림은 지운다 — 남아 있으면 지금 한 일처럼 읽힌다
  var end = function () { if (ptState.busy === my) ptState.busy = 0; if (my === ptTick) ptBusy(false); };
  req().then(function (r) {
    end();
    if (my !== ptTick || !ptWrap()) return;
    ptSay('');
    try { ptTake(r); } catch (e) { appAlert(ptEsc(ptErrOf(e))); return; }
    ptDrawAll();
    if (ok) ok(r);
  }, function (e) {
    end();
    if (my !== ptTick || !ptWrap()) return;
    ptSay('');
    var c = ptCode(e) || (e && e.message ? String(e.message) : '');
    appAlert(ptEsc(ptErrOf(e)));
    if (c === 'not-found') ptCloseModal();   // 지워진 기도제목을 고치던 팝업은 닫는다
    if (PT_RELOAD.indexOf(c) >= 0) ptReload();   // 다른 기기에서 바뀌었다 · 횟수를 서버 값으로 다시 본다
  });
}
function ptReload() {
  var uid = ptUid(); if (!uid || !ptWrap()) return;
  var my = ptTick;
  api.ptList(uid).then(function (r) {
    if (my !== ptTick || !ptWrap()) return;
    try { ptTake(r); } catch (e) { return; }
    ptDrawAll();
  }, function () {});
}
function ptNoUser() { renderEntryScreen(); }
function ptDoDay() {
  var uid = ptUid(); if (!uid) { ptNoUser(); return; }
  var on = !(ptState.daily && ptState.daily.todayDone === true);
  ptCall(function () { return api.ptDay(uid, on); }, function () { ptSay(on ? '오늘 기도하셨어요. 🙏' : '오늘 표시를 지웠어요.'); if (ptState.cal) ptCalGo(ptState.cal.month); });
}
function ptSaveDayNote() {
  var uid = ptUid(); if (!uid) { ptNoUser(); return; }
  var no = document.getElementById('pt-dn'), note = no ? no.value : '';
  var clearing = !!ptState.daily && ptState.daily.todayDone === true && !String(note).replace(/\s+/g, '');   // 오늘 이미 기도한 날의 메모를 비워 저장 — 메모만 지운다
  ptCall(function () { return api.ptDay(uid, true, note); }, function () { ptSay(clearing ? '메모를 지웠어요.' : '오늘 기도를 기록했어요. 🙏'); });
}
// 팝업의 [더하기 · 저장 · 지우기] — 상태가 「지움」이면 확인을 거쳐 지우고 · 아니면 더하거나 한 번에 고친다(상태가 바뀌었을 때만 status 를 싣는다)
function ptSaveModal() {
  var m = ptState.modal; if (!m || ptState.busy) return;
  ptSyncModal();
  var uid = ptUid(); if (!uid) { ptNoUser(); return; }
  if (m.mode === 'edit' && m.status === 'delete') { ptConfirmDelete(m, uid); return; }
  if (!String(m.title).replace(/\s+/g, '')) { appAlert(ptEsc('기도제목을 적어 주세요.')); ptFocus('pt-m-title'); return; }
  if (m.mode === 'add') {
    ptCall(function () { return api.ptSave(uid, 'add', { title: m.title, note: m.note, category: m.category }); }, function () {
      if (ptState.filter !== 'all' && ptState.filter !== m.category) { ptState.filter = 'all'; ptDrawTopics(); }   // 더한 제목이 안 보이는 분류에 있지 않게
      ptCloseModal();
      ptSay('기도제목을 더했어요. 🙏');
    });
    return;
  }
  var f = { id: m.id, title: m.title, note: m.note, category: m.category };
  var toAnswered = m.status === 'answered' && m.origStatus !== 'answered', toPraying = m.status === 'praying' && m.origStatus === 'answered';
  if (m.status !== m.origStatus) f.status = m.status;
  if (m.status === 'answered') f.answerNote = m.answerNote;
  var run = function () {
    ptCall(function () { return api.ptSave(uid, 'edit', f); }, function () {
      ptCloseModal();
      if (toAnswered) appAlert('🙌 응답받은 기도로 옮겼어요.<br>아래 「응답받은 기도」에서 다시 볼 수 있어요.');
      else ptSay(toPraying ? '다시 기도 중으로 돌렸어요.' : '고쳤어요.');
    });
  };
  if (toPraying) {
    appConfirm('「' + ptEsc(ptShort(m.title0, 30)) + '」을(를) 다시 기도 중으로 돌릴까요?<br>적어 둔 응답 날짜와 감사 메모는 지워져요.', { okText: '다시 기도 중으로' }).then(function (yes) { if (yes) run(); });
  } else run();
}
function ptConfirmDelete(m, uid) {
  appConfirm('「' + ptEsc(ptShort(m.title0, 30)) + '」을(를) 지울까요?<br>이 기도제목(분류 · 메모 · 감사 메모 포함)이 지워지고 되돌릴 수 없어요. 기도한 날 기록은 그대로예요.', { okText: '지우기', danger: true }).then(function (yes) {
    if (!yes) return;
    ptCall(function () { return api.ptDelete(uid, m.id); }, function () { ptCloseModal(); ptSay('지웠어요.'); });
  });
}
// 기도문 — 서버가 만들 수 있다(canMake)고 한 때만. 이미 기도문이 있으면 바뀐다고 한 번 묻는다
function ptMakePrayer() {
  var uid = ptUid(); if (!uid) { ptNoUser(); return; }
  var p = ptState.prayer || {};
  if (p.canMake !== true || ptState.busy) return;
  var go = function () {
    ptCall(function () { return api.ptPrayer(uid, 'make'); }, function () {
      ptState.prayerOpen = true; ptState.prayerEdit = false; ptDrawTopics();
      ptSay('기도문을 만들었어요. 🙏');
    }, '기도문을 쓰는 중이에요. 10~20초쯤 걸려요…');
  };
  if (p.has === true) appConfirm('새 기도문을 만들면 지금 기도문이 새 글로 바뀌어요.<br>만들까요?', { okText: '만들기' }).then(function (yes) { if (yes) go(); });
  else go();
}
// 기도문 공유 — 이 폰 안에서만(서버로 안 보낸다): 폰 공유 창이 있으면 그것으로 · 없으면 복사. 보내는 것은 성도님이 누른 기도문 글뿐이다.
// 🔊 기도문 읽어주기 — 한 번 누르면 읽고, 읽는 중에 다시 누르면 멈춘다. 서버를 부르지 않는다(기기 음성).
var ptReadGen = 0, ptUtKeep = null;
function ptReadPrayerStop() {
  if (!ptReading) return;
  ptReading = false; ptReadGen++;
  try { window.speechSynthesis.cancel(); } catch (x) {}
}
// 아이폰 사파리는 누른 그 순간에 시작한 소리만 내고, 바로 앞의 cancel() 이 첫 소리를 삼키기도 한다 — 읽는 중이 아닐 때는 cancel 없이 한국어 목소리를 골라 바로 시작한다.
function ptKoVoices() {
  var out = [];
  try {
    var v = window.speechSynthesis.getVoices() || [];
    for (var i = 0; i < v.length; i++) if (/^ko/i.test(v[i].lang || '') || /korean/i.test(v[i].name || '')) out.push(v[i]);
  } catch (x) {}
  return out;
}
// 목소리 고르기 — 한국어 음성이 둘 이상일 때만 단추가 보인다(하나뿐이면 감춘다 · 2026-12-22 친구). 고른 음성은 이 기기에만 기억한다.
function ptKoVoice() {
  var v = ptKoVoices(), want = '';
  try { want = localStorage.getItem('pt-voice') || ''; } catch (x) {}
  for (var i = 0; i < v.length; i++) if (want && v[i].voiceURI === want) return v[i];
  return v.length ? v[0] : null;
}
var PT_VOICE_PICK_ON = false;   // 2026-12-22 친구 「다른 나라 음성도 보여서 숨겨 주세요」 — 켜려면 true
function ptVoiceBtn() {
  if (!PT_VOICE_PICK_ON) return '';
  var v = ptKoVoices(); if (v.length < 2) return '';
  var cur = ptKoVoice();
  return '<button type="button" class="pt-btn ghost small" data-act="prayer-voice" title="읽어주는 목소리 바꾸기">🎙 ' + ptEsc(cur ? cur.name.replace(/\s*\(.*\)\s*$/, '') : '목소리') + '</button>';
}
function ptNextVoice() {
  var v = ptKoVoices(); if (v.length < 2) return;
  var cur = ptKoVoice(), k = 0;
  for (var i = 0; i < v.length; i++) if (cur && v[i].voiceURI === cur.voiceURI) k = i;
  var nx = v[(k + 1) % v.length];
  try { localStorage.setItem('pt-voice', nx.voiceURI); } catch (x) {}
  var was = ptReading;
  if (was) ptReadPrayerStop();
  ptDrawTopics();
  if (was) ptReadPrayer(); else ptSay('목소리를 「' + nx.name.replace(/\s*\(.*\)\s*$/, '') + '」로 바꿨어요. 🔊 읽어주기를 눌러 보세요.');
}
function ptReadPrayer() {
  var p = ptState.prayer; if (!p || !p.body) return;
  if (ptReading) { ptReadPrayerStop(); ptDrawTopics(); return; }
  try { if (typeof ttsUnmute === 'function') ttsUnmute(); } catch (x) {}   // 아이폰 무음 스위치에도 들리게(app.js)
  var ss = window.speechSynthesis;
  if (!ss || typeof SpeechSynthesisUtterance === 'undefined') { appAlert(ptEsc('이 기기에서는 읽어주기를 쓸 수 없어요.')); return; }
  if (typeof splitForSpeech !== 'function' || typeof ttsSaid !== 'function') { ptSay('읽어주기를 아직 못 불러왔어요. 앱을 껐다가 다시 열어 주세요.'); return; }
  var parts = splitForSpeech(ttsSaid(String(p.body), 'ko-KR')); if (!parts.length) return;
  var gen = ++ptReadGen, voice = ptKoVoice(), i = 0, started = false;
  try { if (ss.speaking || ss.pending) ss.cancel(); } catch (x) {}
  ptReading = true;
  var done = function () { if (gen !== ptReadGen) return; ptReading = false; ptDrawTopics(); };
  var next = function () {
    if (gen !== ptReadGen) return;
    if (i >= parts.length) { done(); return; }
    var ut = new SpeechSynthesisUtterance(parts[i]);
    ut.lang = 'ko-KR'; if (voice) ut.voice = voice;
    ut.rate = typeof getSpeakRate === 'function' ? getSpeakRate() : 1; ut.volume = typeof getSpeakVol === 'function' ? getSpeakVol() : 1; ut.pitch = 1;
    ut.onstart = function () { started = true; };
    ptUtKeep = ut;   // 사파리는 변수에 안 담긴 발화를 도중에 치워 버리는 일이 있다
    ut.onend = function () { i++; next(); };
    ut.onerror = function (e) {
      if (gen !== ptReadGen) return;
      if (!started && i === 0) { ptReading = false; ptReadGen++; ptDrawTopics(); ptSay('읽어주기를 시작하지 못했어요(' + ((e && e.error) || '알 수 없음') + '). 기기의 한국어 음성을 확인해 주세요.'); return; }
      i++; next();
    };
    ss.speak(ut);
    if (i === 0) setTimeout(function () {   // 3초가 지나도 첫 소리가 시작 안 했으면 상태를 알려 준다(원인 찾기용)
      if (gen !== ptReadGen || started) return;
      var n = 0; try { n = ss.getVoices().length; } catch (x) {}
      ptSay('소리가 시작되지 않았어요(음성 ' + n + '개 · ' + (ss.speaking ? '재생중' : '멈춤') + (ss.paused ? ' · 일시정지' : '') + (voice ? ' · ' + voice.name : ' · 한국어 음성 없음') + ').');
    }, 3000);
  };
  try { if (ss.paused) ss.resume(); } catch (x) {}
  next();
  ptDrawTopics();
}
function ptSharePrayer() {
  var p = ptState.prayer; if (!p || !p.body) return;
  var text = String(p.body) + '\n\n— 나의 기도노트 · 고척교회 성경말씀 암송 앱';
  var copy = function () {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { ptSay('기도문을 복사했어요. 붙여 넣어 보내 주세요.'); }, function () { ptSay('복사하지 못했어요. 기도문을 길게 눌러 복사해 주세요.'); });
        return;
      }
    } catch (x) {}
    ptSay('복사하지 못했어요. 기도문을 길게 눌러 복사해 주세요.');
  };
  if (navigator.share) {
    try { navigator.share({ text: text }).then(function () {}, function (e) { if (!e || e.name !== 'AbortError') copy(); }); return; } catch (x) {}
  }
  copy();
}
// 기도문을 그림에 넣어 보낸다 — 그림 판(js/pray-share.js 의 openPtPrayerShare · 지연 파일)에서 배경을 고른다
function ptSharePrayerImage() {
  var p = ptState.prayer; if (!p || !p.body) return;
  var body = String(p.body);
  withLazyJs('prayShare', function () {
    if (typeof openPtPrayerShare === 'function') openPtPrayerShare(body);
    else appAlert(ptEsc(typeof openPrayShare === 'function' ? '앱이 새 판으로 바뀌었어요. 앱을 껐다가 다시 열어 주세요.' : '보내기 화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요.'));
  });
}
// 기도문 고치기 저장 — 서버가 글을 다듬어(30자 이상 · 4000자까지) 저장한다. AI 를 안 부르고 오늘 횟수도 안 쓴다.
function ptSavePrayerEdit() {
  var uid = ptUid(); if (!uid) { ptNoUser(); return; }
  var el = document.getElementById('pt-pe'), text = el ? String(el.value) : '';
  if (!text.replace(/\s+/g, '')) { appAlert(ptEsc('기도문을 적어 주세요. 지우려면 「기도문 지우기」를 눌러 주세요.')); ptFocus('pt-pe'); return; }
  ptCall(function () { return api.ptPrayer(uid, 'edit', text); }, function () { ptState.prayerEdit = false; ptState.prayerOpen = true; ptDrawTopics(); ptSay('기도문을 고쳤어요.'); });
}
function ptDeletePrayer() {
  var uid = ptUid(); if (!uid) { ptNoUser(); return; }
  appConfirm('기도문을 지울까요?<br>지워도 오늘 만든 횟수는 그대로예요.', { okText: '지우기', danger: true }).then(function (yes) {
    if (!yes) return;
    ptCall(function () { return api.ptPrayer(uid, 'delete'); }, function () { ptState.prayerOpen = true; ptDrawTopics(); ptSay('기도문을 지웠어요.'); });
  });
}
// ── 화면 (끝) ──
