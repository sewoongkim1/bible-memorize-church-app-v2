// ✍️ 릴레이 성경쓰기 — 초대 모임이 교회가 고른 책 한 권을 앱에서 따라 치며 이어 쓴다(2026-12-02 · 설계 docs/superpowers/specs/2026-12-02-relay-bible-writing-design.md)
//   지연 파일(LAZY_JS.relay) — 첫 화면 「함께」의 ✍️ 단추를 누를 때 · 단추가 보이면 한가할 때 · 초대 링크(?relay=코드)로 들어왔을 때 받는다.
//   문(relayVisible) · 초대 코드 받기(relayTakeInvite · relayInviteMaybeOpen)는 app.js 에 있다 — 첫 화면이 동기로 부르는 것은 이 파일에 두지 않는다.
//   ⚠️ 문은 단추를 숨길 뿐 — 막는 것은 서버(relay* 액션이 relayOpen 을 보고 closed)다.
//   ⚠️ 서버 글자(모임 이름 · 멤버 이름 · 바통 말 · 본문)는 모두 rlEsc 를 거쳐 그린다.
//   ⚠️ 맨 위 이름은 모두 rl · RL_ · render/open…Relay… 로 시작한다 — 전역 스크립트라 app.js · 다른 js 와 이름이 겹치면(특히 const) 이 파일이 통째로 안 실린다
//      (tests/relay-front.test.cjs ⑳ · tests/lazy-load.test.cjs 이름 겹침).
//   ⚠️ supaCall(js/api.js)은 { ok:false, error } 를 Error(코드)로 던진다 — 화면은 .catch(function (e) { … rlErrMsg(e) … }) 로 받는다(rlErrMsg 는 Error 도 받는다).
//   ⚠️ 붙여 넣기는 막는다(친구 2026-12-02) — 자판의 클립보드 추천처럼 이벤트 없이 들어오는 길까지 막지는 못한다.
//   ⚠️ 위 구절 띠에 .test-ref-sticky 를 쓰지 않는다(아이폰 앱이 그 띠를 읽는다) — .rl-ref 를 쓴다.

// ── 릴레이 성경쓰기 순수 함수 (여기부터) ──
// 상한 숫자 — 서버 RELAY_LIMITS(relay.ts)와 같다. 지키는 것은 SQL 함수이고 여기서는 말에만 쓴다(tests/relay-front.test.cjs ⑲ 가 맞댄다).
var RL_LIMITS = { members: 30, own: 3, join: 5, name: 20, claim: 3, minutes: 30 };
function rlEsc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
// 셀 글자 = 견주는 글자 — 한글 음절(가~힣) · 영문 소문자 · 숫자. 나머지(띄어쓰기 · 문장부호 · 자모 · 이모지 · 전각)는 안 본다.
function rlIsCell(ch) {
  if (typeof ch !== 'string' || ch.length !== 1) return false;
  var c = ch.charCodeAt(0);
  return (c >= 0xAC00 && c <= 0xD7A3) || (c >= 0x61 && c <= 0x7A) || (c >= 0x30 && c <= 0x39);
}
// 서버 relayNorm 과 같은 결과 — NFC → 소문자 → 셀 글자만(⑨ 가 같은 표본으로 맞댄다)
function rlNorm(s) {
  var t = String(s == null ? '' : s).normalize('NFC').toLowerCase(), out = '';
  for (var i = 0; i < t.length; i++) if (rlIsCell(t.charAt(i))) out += t.charAt(i);
  return out;
}
// 따라 치기 표시 — 본문 글자마다 ok · bad · todo · skip · pending 하나(규칙은 계획서 Task 9 머리 · 시험 ⑩~⑬)
//   ⚠️ 조합 중(composing)이면 친 글의 마지막 셀 글자는 같든 다르든 pending — 「몯」 · 천지인 「모ㅅ」 사이에 빨갛게 깜박이지 않게.
//   done 은 조합이 끝났고 · 모든 셀 글자가 ok 이고 · 넘친 글자가 없을 때만. 조합 중에 rlMarks(typed, body, false).done 이 참이면 「마지막 글자만 조합 중」.
function rlMarks(typed, body, composing) {
  var b = Array.from(String(body == null ? '' : body).normalize('NFC'));
  var t = rlNorm(typed);
  var last = composing ? t.length - 1 : -1;
  var marks = [], k = 0, cells = 0, allOk = true;
  for (var i = 0; i < b.length; i++) {
    var ch = b[i].toLowerCase();
    if (!rlIsCell(ch)) { marks.push('skip'); continue; }
    cells++;
    if (k >= t.length) { marks.push('todo'); allOk = false; }
    else if (k === last) { marks.push('pending'); allOk = false; }
    else if (t.charAt(k) === ch) marks.push('ok');
    else { marks.push('bad'); allOk = false; }
    k++;
  }
  return { marks: marks, done: !composing && cells > 0 && allOk && t.length === cells };
}
function rlRef(short, ch, vs) { return String(short == null ? '' : short) + ' ' + ch + ':' + vs; }
// KST 날(YYYY-MM-DD) — 못 읽으면 ""
function rlKstDay(ms) {
  if (typeof ms !== 'number' || !isFinite(ms)) return '';
  return new Date(ms + 9 * 3600 * 1000).toISOString().slice(0, 10);
}
// 「오늘 바통: ○○님이 3:12까지」 — baton = relayHome 의 run.baton {name, ch, vs, at} | null · now(ms)는 시험용(없으면 지금)
//   ⚠️ 글자 그대로 돌려준다 — 이름이 들어 있으니 그릴 때 rlEsc.
function rlBatonText(baton, now) {
  if (!baton || !baton.ch) return '아직 아무도 안 썼어요. 첫 바통을 잡아 주세요.';
  // 쓴 분이 모임을 나갔거나 계정을 지웠으면 서버가 name 을 비워 준다(relay_home) — 「아무도 안 썼다」는 거짓이니 「함께했던 분」
  var who = (baton.name ? String(baton.name) + '님이 ' : '함께했던 분이 ') + baton.ch + ':' + baton.vs + '까지';
  var n = typeof now === 'number' ? now : Date.now();
  var day = rlKstDay(Date.parse(baton.at));
  if (day && day === rlKstDay(n)) return '오늘 바통: ' + who;
  if (day && day === rlKstDay(n - 86400000)) return '어제 바통: ' + who;
  if (day) return '마지막 바통: ' + who + ' (' + Number(day.slice(5, 7)) + '/' + Number(day.slice(8, 10)) + ')';
  return '마지막 바통: ' + who;
}
// 책 고르기의 어림 — 「5명이 하루 5절이면 약 N일」(사람 · 하루 절 수가 0 이하면 1로 · 올림 · 절 수가 없으면 빈 글)
function rlEtaText(total, people, perDay) {
  var t = Math.floor(Number(total) || 0);
  if (t <= 0) return '';
  var p = Math.max(1, Math.floor(Number(people) || 0));
  var d = Math.max(1, Math.floor(Number(perDay) || 0));
  return p + '명이 하루 ' + d + '절이면 약 ' + Math.ceil(t / (p * d)) + '일';
}
// 진행 막대 — 0~100 정수 · 1절이라도 썼으면 1 이상 · 다 쓰기 전에는 99 이하(끝나지 않았는데 100% 로 보이지 않게)
function rlPct(written, total) {
  var t = Number(total) || 0;
  if (t <= 0) return 0;
  var w = Math.min(t, Math.max(0, Number(written) || 0));
  var p = Math.round(w * 100 / t);
  if (w > 0 && p === 0) p = 1;
  if (w < t && p === 100) p = 99;
  return p;
}
// 「K7MP-3QXA」 — 서버 relayCodeShow 와 같은 꼴 · 이미 나눈 것 · 소문자도 받는다 · 8자가 아니면 다듬은 글자 그대로
function rlCodeShow(code) {
  var s = String(code == null ? '' : code).toUpperCase().replace(/[^A-Z0-9]/g, '');
  return s.length === 8 ? s.slice(0, 4) + '-' + s.slice(4) : s;
}
// 서버 오류 코드 → 성도님이 읽는 말(짧은 존댓말 · 지금 어느 경우에도 사실인 말만 — 스킬 copy-truth)
var RL_ERR_DEFAULT = '잠시 뒤 다시 해 주세요.';
var RL_ERR = {
  'closed': '지금은 열려 있지 않아요.',
  'no-user': '계정을 찾지 못했어요. 로그아웃한 뒤 다시 로그인해 주세요.',   // 앱은 로그인한 뒤에만 부른다 — 이 답은 기기에 담긴 계정을 서버가 못 찾은 것
  'guardian': '보호자 확인을 마친 뒤에 함께할 수 있어요.',
  'bad-name': '모임 이름은 한 줄로 ' + RL_LIMITS.name + '자까지 적어 주세요.',
  'bad-code': '초대 코드 8자를 다시 확인해 주세요.',
  'book': '고를 수 없는 책이에요. 목록에서 다시 골라 주세요.',
  'limit-own': '모임지기로 맡을 수 있는 모임은 ' + RL_LIMITS.own + '개까지예요. 모임 하나를 닫은 뒤 다시 해 주세요.',
  'limit-join': '들어갈 수 있는 모임은 ' + RL_LIMITS.join + '개까지예요. 다른 모임을 나간 뒤 다시 해 주세요.',
  'full': '이 모임은 ' + RL_LIMITS.members + '명이 다 찼어요.',
  'no-code': '이 코드로 된 모임이 없어요. 초대한 분께 새 링크를 받아 주세요.',
  'closed-group': '닫힌 모임이라 들어갈 수 없어요.',
  'kicked': '이 모임에는 다시 들어갈 수 없어요.',
  'not-member': '이 모임에 들어가 있지 않아요.',
  'not-owner': '모임지기만 할 수 있어요.',
  'self': '모임지기 자신은 내보낼 수 없어요.',
  'taken': '이 절은 다른 분께 넘어갔어요. 맡은 시간(' + RL_LIMITS.minutes + '분)이 지났을 수 있어요.',
  'finished': '이 책은 끝까지 다 썼어요.',
  'active': '아직 쓰고 있는 책이 있어요. 그 책을 다 쓴 뒤에 다음 책을 고를 수 있어요.',
  'mismatch': '본문과 다른 글자가 있어요. 다시 살펴봐 주세요.',
  'no-run': '쓰고 있는 책을 찾지 못했어요. 모임 화면을 다시 열어 주세요.',
  'no-cell': '이 절을 찾지 못했어요. 모임 화면을 다시 열어 주세요.',
  'bad-op': '할 수 없는 요청이에요. 앱을 껐다가 다시 열어 주세요.',
  'no-member': '그 멤버를 찾지 못했어요. 이미 나가셨을 수 있어요.',
  'code-taken': '초대 코드가 겹쳤어요. 한 번 더 눌러 주세요.',
  'db': '서버에서 처리하지 못했어요. 잠시 뒤 다시 해 주세요.'
};
// 코드 문자열 또는 supaCall 이 던진 Error(e.message = 코드) — 모르는 코드(HTTP 500 · 통신 끊김 포함)는 기본 말
function rlErrMsg(code) {
  var c = code && typeof code === 'object' ? code.message : code;
  c = String(c == null ? '' : c);
  return Object.prototype.hasOwnProperty.call(RL_ERR, c) ? RL_ERR[c] : RL_ERR_DEFAULT;
}
// ── 릴레이 성경쓰기 순수 함수 (여기까지) ──

// ── 화면 (여기부터 · 순수 구간 아래) ──
//   본보기: js/ministry-view.js(화면 번호로 늦은 응답 막기 · 아래 「첫 화면으로」 .home-fab) · js/duty.js(appConfirm 확인 창).
//   ⚠️ 서버 글자(모임 이름 · 책 이름 · 멤버 이름 · 코드 · id)는 모두 rlEsc 를 거쳐 그린다 — tests/relay-front.test.cjs 가 HTML 줄을 훑는다.
//   ⚠️ 맨 위 이름은 모두 rl · RL_ 로 시작한다 — app.js 의 let/const 와 겹치면 이 파일을 받는 순간 SyntaxError(docs/notes/lazy-load.md).
//   supaCall 은 서버의 { ok:false, error } 를 Error 로 던진다(message = 코드 · e.data = 응답) — 코드는 rlCode(e) 로 읽는다. 통신이 끊기면 ''.
//   멤버는 들어온 차례 그대로 그린다 — 쓴 절 수로 늘어놓지 않는다(순위 화면이 아니다 · 설계 ②-4).
var rlState = { groups: [], books: [], cur: null };   // groups = relayHome 의 모임들 · books = relayBooks · cur = 지금 보는 모임 id
var rlTick = 0;     // 화면을 그릴 때마다 올라간다 — 늦게 온 응답이 다른 화면을 덮지 않게(mvState.screen 과 같은 꼴)
var rlW = null;     // 따라 치기 상태(Task 11) — 다른 화면으로 가면 null(늦게 온 쓰기 답을 버린다)
var rlKakaoP = null;
var RL_SITE = 'https://gocheok.onlybible.kr/';
var RL_DONE_DAYS = 14;   // 완주 카드는 끝난 지 이만큼 안에서만 한 번 — 나중에 들어온 분께 오래된 완주를 띄우지 않는다
// 카카오 SDK — js/pray-share.js 의 KAKAO_SDK 와 같은 주소 · 같은 SRI(시험이 맞댄다 · 판을 바꾸면 둘을 함께).
//   이름을 따로 두는 까닭: 두 파일이 함께 실리면 같은 const 이름은 SyntaxError.
var RL_KAKAO_SDK = { src: 'https://t1.kakaocdn.net/kakao_js_sdk/2.8.4/kakao.min.js', integrity: 'sha384-BGX7Wb16GmRFagri4bLJV2DgipVZaU2AI812GZtHtHzzDQJnfHasDXN5houxv45w' };

function rlCode(e) { return e && e.data && typeof e.data.error === 'string' ? e.data.error : ''; }
function rlRaw(code) { return String(code == null ? '' : code).toUpperCase().replace(/[^A-Z0-9]/g, ''); }   // 「K7MP-3QXA」 → 「K7MP3QXA」
// 초대 코드 칸 — 링크나 초대 글을 통째로 붙여 넣으면 relay= 뒤만 떼어 쓴다 · 그다음 app.js relayCodeNormClient(서버 relayCodeNorm 과 같은 규칙 · 없으면 같은 뜻으로)
function rlCodeFromInput(v) {
  var s = String(v == null ? '' : v), m = /[?&]relay=([^&#\s]*)/i.exec(s);
  if (m) s = m[1];
  if (typeof relayCodeNormClient === 'function') return relayCodeNormClient(s);
  var r = rlRaw(s); return r.length === 8 ? r : '';
}
function rlCut(s, n) { var a = Array.from(String(s == null ? '' : s)); return a.length > n ? a.slice(0, n - 1).join('') + '…' : a.join(''); }
// 초대 링크 — 코드 8자만. ⚠️ 카카오 카드 표(kk)를 붙이지 않는다: routeKakaoCard 가 그 표를 보면 주소를 버리고 첫 화면(설치 안내)으로 보낸다.
function rlInviteUrl(code) { return RL_SITE + '?relay=' + encodeURIComponent(rlRaw(code)); }
// 카톡 글 템플릿(200자까지) — 모임 이름 · 책 · 코드 · 코드 넣는 곳. 링크는 템플릿의 link · 단추로 따로 간다.
function rlInviteText(g) {
  var title = g && g.run && g.run.title ? String(g.run.title) : '';
  return rlCut('✍️ 릴레이 성경쓰기 초대\n「' + String((g && g.name) || '') + '」 모임' + (title ? ' · ' + title : '') +
    '\n성경 한 권을 함께 이어 써요.\n초대 코드 ' + rlCodeShow(rlRaw(g && g.code)) +
    '\n앱의 「✍️ 릴레이 성경쓰기」 → 「초대 코드 넣기」에 이 코드를 넣어도 돼요.', 200);
}
function rlDayText(iso) {   // 한국 날짜 2026.12.02 — 틀린 값은 빈 글
  var t = Date.parse(iso || '');
  if (isNaN(t)) return '';
  var d = new Date(t + 9 * 3600000);
  return d.getUTCFullYear() + '.' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '.' + ('0' + d.getUTCDate()).slice(-2);
}
function rlSeen(runId) { try { return localStorage.getItem('relay-seen:' + runId) === '1'; } catch (e) { return true; } }   // 못 읽으면 본 것으로 — 열 때마다 같은 카드가 뜨지 않게
function rlMarkSeen(runId) { try { localStorage.setItem('relay-seen:' + runId, '1'); } catch (e) {} }
// 아직 안 본 완주 — 모임마다 가장 최근 완주 하나(finished 는 최근 것부터) · 끝난 지 RL_DONE_DAYS 안 · isSeen 이 거짓
function rlUnseenDone(groups, now, isSeen) {
  for (var i = 0; i < (groups || []).length; i++) {
    var g = groups[i], f = g && g.finished && g.finished[0];
    if (!f || !f.run_id) continue;
    var t = Date.parse(f.finished_at || '');
    if (isNaN(t) || now - t > RL_DONE_DAYS * 86400000) continue;
    if (!isSeen(f.run_id)) return { group: g, run: f };
  }
  return null;
}
function rlBarHtml(p) {
  return '<div class="rl-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + p + '"><span style="width:' + p + '%"></span></div>';
}
function rlCardHtml(g) {   // 릴레이 첫 화면의 모임 카드
  var r = g.run;
  var head = '<div class="rl-card-h"><b class="rl-gname">' + rlEsc(g.name) + '</b>' + (g.owner ? '<i class="rl-tag">모임지기</i>' : '') + '</div>';
  if (!r) {
    return '<div class="rl-card">' + head + '<p class="rl-sub">책 한 권을 다 썼어요. 다음 책을 골라 주세요.</p>' +
      '<div class="rl-card-b"><button class="rl-btn rl-go" data-next="' + rlEsc(g.id) + '">다음 책 고르기</button>' +
      '<button class="rl-btn ghost" data-open="' + rlEsc(g.id) + '">모임 보기</button></div></div>';
  }
  var p = rlPct(r.written, r.total), baton = rlBatonText(r.baton);
  return '<div class="rl-card">' + head +
    '<p class="rl-sub">' + rlEsc(r.title) + ' · ' + (Number(r.written) || 0) + '/' + (Number(r.total) || 0) + '절</p>' + rlBarHtml(p) +
    (baton ? '<p class="rl-baton">' + rlEsc(baton) + '</p>' : '') +
    '<div class="rl-card-b"><button class="rl-btn rl-go" data-write="' + rlEsc(g.id) + '">이어 쓰기</button>' +
    '<button class="rl-btn ghost" data-open="' + rlEsc(g.id) + '">모임 보기</button></div></div>';
}
function rlMapHtml(chapters) {   // 장별 지도 — 장마다 칸 하나 · 채운 만큼 아래에서 위로 칠한다(--p)
  return '<div class="rl-map">' + (chapters || []).map(function (c) {
    var p = rlPct(c.written, c.total);
    return '<div class="rl-ch' + (p >= 100 ? ' full' : '') + '" style="--p:' + p + '%" aria-label="' + (Number(c.ch) || 0) + '장 ' + (Number(c.written) || 0) + '/' + (Number(c.total) || 0) + '절">' + (Number(c.ch) || 0) + '</div>';
  }).join('') + '</div>';
}
function rlMembersHtml(members) {   // 들어온 차례 그대로 — 이름 · 쓴 절 수 · 오늘 쓴 분 ✍️ · 나
  return '<div class="rl-mems">' + (members || []).map(function (m) {
    return '<div class="rl-mem' + (m.me ? ' me' : '') + '"><span class="rl-mname">' + rlEsc(m.label || m.name) + (m.me ? '<i class="rl-me">나</i>' : '') + '</span>' +
      '<span class="rl-mcnt">' + (m.today ? '<span class="rl-today" aria-label="오늘 쓰셨어요">✍️</span> ' : '') + (Number(m.count) || 0) + '절</span></div>';
  }).join('') + '</div>';
}
function rlBooksHtml(books, sel, people) {   // 책 고르기 줄 — 책 이름 · 절 수 · 「N명이 하루 5절이면 약 N일」
  return '<div class="rl-books" role="radiogroup" aria-label="책 고르기">' + (books || []).map(function (b) {
    var on = b.book === sel;
    return '<button type="button" class="rl-book' + (on ? ' on' : '') + '" role="radio" aria-checked="' + (on ? 'true' : 'false') + '" data-book="' + rlEsc(b.book) + '">' +
      '<b>' + rlEsc(b.title) + '</b><span>' + (Number(b.verseCount) || 0) + '절 · ' + rlEsc(rlEtaText(b.verseCount, people, 5)) + '</span></button>';
  }).join('') + '</div>';
}

// ── 화면 뼈대 ──
function rlOn(id, fn) { var b = document.getElementById(id); if (b) b.addEventListener('click', function (e) { fn(e); }); }
var RL_NO_PASTE = '붙여 넣기는 쓸 수 없어요. 본문을 보며 직접 따라 쳐 주세요.';
function rlSay(msg, id) { var s = document.getElementById(id || 'rl-say'); if (s) s.textContent = msg || ''; }
function rlWrap() { return document.querySelector('.rl-wrap'); }
// noFab = 따라 치기 — 「첫 화면으로」 대신 위 「‹ 모임」(자판이 올라오면 아래 고정 단추가 입력칸을 가린다 · 암송 화면 위 줄과 같은 꼴)
function rlShell(u, noFab) {
  var sh = document.getElementById('rl-sheet'); if (sh) sh.remove();   // 떠 있던 판은 화면이 바뀌면 닫는다
  rlW = null;
  var el = document.getElementById('app');
  el.innerHTML = '<div class="rl-wrap' + (noFab ? ' rl-writing' : '') + '"><div class="ev-loading">불러오는 중…</div></div>' +
    (noFab ? '' : '<button class="home-fab" id="rl-home" aria-label="첫 화면으로">' + homeFabLabel(u, true) + '</button>');
  window.scrollTo(0, 0);
  rlOn('rl-home', function () { rlTick++; rlW = null; renderSummary(); });
  return ++rlTick;
}
function rlFail(text, back) {
  var w = rlWrap(); if (!w) return;
  w.innerHTML = '<h2 class="rl-title">✍️ 릴레이 성경쓰기</h2><p class="rl-empty">' + rlEsc(text) + '</p>' +
    '<button class="rl-btn big ghost" id="rl-retry">' + (back ? '돌아가기' : '다시 열기') + '</button>';
  rlOn('rl-retry', function () { if (back) back(); else renderRelayHome(); });
}
function rlErrOf(e) {   // 오류 글 — 문이 닫혔다는 답이면 첫 화면 단추가 다음번에 사라지게 캐시를 비운다(사역신청 현황과 같은 꼴)
  var c = rlCode(e);
  if (c === 'closed') { try { if (typeof RELAY_KEY !== 'undefined') localStorage.setItem(RELAY_KEY, ''); } catch (x) {} }
  return rlErrMsg(c);
}
function rlFetchHome(u) {
  return api.relayHome(u.user_id || '').then(function (r) {
    if (!r || r.ok !== true) { var e = new Error((r && r.error) || 'db'); e.data = r || { error: 'db' }; throw e; }
    rlState.groups = r.groups || [];
    return rlState.groups;
  });
}
function rlGroupById(gid) {
  for (var i = 0; i < rlState.groups.length; i++) if (rlState.groups[i].id === gid) return rlState.groups[i];
  return null;
}
function rlBooks(u) {   // 사람을 싣는다 — 문이 "test" 일 때 서버가 시험 참여자를 가른다(없으면 closed → 🧪 기간에 만들기 · 다음 책이 막힌다)
  if (rlState.books.length) return Promise.resolve(rlState.books);
  return api.relayBooks((u && u.user_id) || '').then(function (r) { rlState.books = (r && r.books) || []; return rlState.books; });
}
// 카드 · 자세히 · 완주 화면의 단추 셋(이어 쓰기 · 모임 보기 · 다음 책) — 한 곳에서 받는다(onclick 이라 다시 그려도 겹치지 않는다)
function rlWire(w) {
  w.onclick = function (e) {
    var b = e.target.closest('[data-write],[data-open],[data-next]');
    if (!b) return;
    if (b.hasAttribute('data-write')) renderRelayWrite(b.getAttribute('data-write'));
    else if (b.hasAttribute('data-next')) rlPickNext(b.getAttribute('data-next'));
    else renderRelayGroup(b.getAttribute('data-open'));
  };
}

// ── 릴레이 첫 화면 ──
function renderRelayHome() {
  var u = loadUser(); if (!u) { renderEntryScreen(); return; }
  var my = rlShell(u);
  rlState.cur = null;
  rlFetchHome(u).then(function (groups) {
    if (my !== rlTick || !rlWrap()) return;   // 그사이 다른 화면으로 갔다(완주 화면이 덮지 않게)
    var d = rlUnseenDone(groups, Date.now(), rlSeen);
    if (d && typeof renderRelayDone === 'function') { renderRelayDone(d.group, d.run); return; }   // 다른 분이 마지막 절을 쓴 완주 — 다음에 열 때 한 번
    rlDrawHome(groups);
  }).catch(function (e) { if (my === rlTick) rlFail(rlErrOf(e)); });
}
function rlDrawHome(groups) {
  var w = rlWrap(); if (!w) return;
  if (!groups.length) {
    w.innerHTML = '<h2 class="rl-title">✍️ 릴레이 성경쓰기</h2>' +
      '<div class="rl-intro"><p>모임을 만들어 가족 · 목장 · 친구를 초대하고, 성경 한 권을 함께 이어 써요.</p>' +
      '<p>한 번에 세 절씩 앱에 따라 치면 다음 분께 바통이 넘어가요.</p></div>' +
      '<button class="rl-btn big" id="rl-new">모임 만들기</button>' +
      '<button class="rl-btn big ghost" id="rl-code">초대 코드 넣기</button>' +
      '<p class="rl-note">초대 링크를 받으셨으면 그 링크를 눌러 주세요.</p>';
  } else {
    w.innerHTML = '<h2 class="rl-title">✍️ 릴레이 성경쓰기</h2>' + groups.map(rlCardHtml).join('') +
      '<div class="rl-more"><button class="rl-btn ghost" id="rl-new">모임 만들기</button><button class="rl-btn ghost" id="rl-code">초대 코드 넣기</button></div>';
  }
  rlOn('rl-new', function () { renderRelayCreate(); });
  rlOn('rl-code', function () { openRelayJoin(''); });
  rlWire(w);
}

// ── 모임 만들기 — 이름 → 책 → 만들기 → 모임 자세히 위에 초대 판 ──
function renderRelayCreate() {
  var u = loadUser(); if (!u) { renderEntryScreen(); return; }
  var my = rlShell(u), pick = '';
  rlBooks(u).then(function (list) {
    if (my !== rlTick) return;
    var w = rlWrap(); if (!w) return;
    w.innerHTML = '<div class="rl-top"><h2 class="rl-title">모임 만들기</h2><button class="back-btn" id="rl-back">‹ 릴레이</button></div>' +
      '<label class="rl-lbl" for="rl-name">모임 이름 <span>20자까지</span></label>' +
      '<input id="rl-name" class="rl-field" type="text" maxlength="20" autocomplete="off" enterkeyhint="done" placeholder="예: 사랑방 모임">' +
      '<p class="rl-lbl">함께 쓸 책</p><div id="rl-books">' + rlBooksHtml(list, '', 5) + '</div>' +
      '<p class="rl-note">책을 다 쓰면 모임이 다음 책을 골라 이어 갈 수 있어요.</p>' +
      '<p class="rl-say" id="rl-say" role="status"></p>' +
      '<button class="rl-btn big" id="rl-make" disabled>만들기</button>';
    var inp = document.getElementById('rl-name'), make = document.getElementById('rl-make'), box = document.getElementById('rl-books');
    var name = function () { return String(inp.value || '').replace(/\s+/g, ' ').trim(); };   // 서버 relayName 도 같은 정리를 한 번 더 한다
    var sync = function () { make.disabled = !name() || !pick; };
    rlOn('rl-back', function () { renderRelayHome(); });
    inp.addEventListener('input', sync);
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-book]'); if (!b) return;
      pick = b.getAttribute('data-book');
      box.innerHTML = rlBooksHtml(list, pick, 5);
      sync();
    });
    make.addEventListener('click', function () {
      var n = name(); if (!n || !pick) return;
      make.disabled = true; rlSay('만드는 중…');
      api.relayCreate(u.user_id || '', n, pick).then(function (r) {
        if (my !== rlTick || !rlWrap()) return;
        logFeature('relay', 2);
        var b = list.filter(function (x) { return x.book === pick; })[0];
        var g = { id: r.groupId, name: n, code: r.code, owner: true, run: { title: b ? b.title : '' } };
        renderRelayGroup(r.groupId);   // 아래에 모임 자세히를 그리고(받는 중) — 그 위에 초대 판을 바로 띄운다
        openRelayInvite(g);
      }).catch(function (e) { if (my !== rlTick) return; make.disabled = false; rlSay(rlErrMsg(rlCode(e))); });
    });
  }).catch(function (e) { if (my === rlTick) rlFail(rlErrOf(e)); });
}

// ── 아래에서 올라오는 판(초대 · 다음 책) — 바깥 · ✕ · Esc 로 닫힌다 ──
function rlSheet(title, html) {
  var old = document.getElementById('rl-sheet'); if (old) old.remove();
  var wrap = document.createElement('div');
  wrap.id = 'rl-sheet'; wrap.className = 'rl-sheet-wrap';
  wrap.innerHTML = '<div class="rl-sheet" role="dialog" aria-modal="true" aria-label="' + rlEsc(title) + '">' +
    '<div class="rl-sheet-h"><b>' + rlEsc(title) + '</b><button class="rl-sheet-x" aria-label="닫기">✕</button></div>' +
    '<div class="rl-sheet-b">' + html + '</div></div>';
  var onKey = function (e) { if (e.key === 'Escape') close(); };
  function close() { document.removeEventListener('keydown', onKey); if (wrap.parentNode) wrap.parentNode.removeChild(wrap); }
  wrap.addEventListener('click', function (e) { if (e.target === wrap || e.target.closest('.rl-sheet-x')) close(); });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(wrap);
  return { el: wrap, close: close };
}

// ── 카카오 — SDK 는 한 번만(못 받았으면 다음에 다시) · 글 템플릿만 보낸다(그림 올리기 없음) ──
function rlKakaoKey() { return typeof KAKAO_JS_KEY === 'string' ? KAKAO_JS_KEY.trim() : ''; }   // js/config.js — 운영 주소에서만 값(개발은 빈 글 → 단추를 안 보인다)
function rlKakaoDevice() {   // 카카오톡 앱으로 여는 기기만 — pray-share pshKakaoTalkDevice 와 같은 판별(PC · 안드로이드 태블릿은 카카오 웹 로그인 창이 뜬다)
  var ua = String((typeof navigator !== 'undefined' && navigator.userAgent) || '').toLowerCase();
  if (/kakaotalk/.test(ua)) return true;
  if (/opr\/|opt\/|huawei/.test(ua)) return false;
  return /iphone|ipod|ipad|android.+mobi/.test(ua) || (/macintosh/.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1);
}
function rlKakaoLoad() {
  if (rlKakaoP) return rlKakaoP;
  var key = rlKakaoKey();
  if (!key) return Promise.reject(new Error('kakao-key'));
  rlKakaoP = new Promise(function (ok, no) {
    var ready = function () { try { var K = window.Kakao; if (!K.isInitialized()) K.init(key); ok(K); } catch (e) { no(e); } };
    if (window.Kakao && window.Kakao.Share) { ready(); return; }   // 기도문 · 묵상 보내기가 이미 받아 두었다
    var s = document.createElement('script');
    s.src = RL_KAKAO_SDK.src; s.integrity = RL_KAKAO_SDK.integrity; s.crossOrigin = 'anonymous'; s.async = true;
    s.onload = ready; s.onerror = function () { no(new Error('kakao-sdk')); };
    document.head.appendChild(s);
    setTimeout(function () { no(new Error('timeout')); }, 20000);   // 멈춘 통신에서 단추가 굳지 않게(pray-share KAKAO_LIMIT 와 같은 20초)
  }).catch(function (e) { rlKakaoP = null; throw e; });
  return rlKakaoP;
}
// ⚠️ sendDefault 는 결과를 돌려주지 않는다 — 통신이 끊겼으면 부르지 않는다(SDK 가 화면을 실패 쪽으로 옮긴다 · pray-share pshKakaoGo 주석)
function rlKakaoSend(tpl, sayId, failMsg) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) { rlSay('인터넷에 연결되지 않았어요. 연결된 뒤 다시 눌러 주세요.', sayId); return; }
  rlKakaoLoad().then(function (K) { K.Share.sendDefault(tpl); })
    .catch(function () { rlSay(failMsg || '카카오톡을 열지 못했어요. 「링크 복사」로 보내 주세요.', sayId); });   // 초대 판에는 「링크 복사」가 있다 — 없는 화면(완주)은 말을 넘긴다
}

// ── 초대하기 판 — 코드 크게 · 카카오톡 · 링크 복사 · 다른 앱 ──
function openRelayInvite(group) {
  var g = group || {}, raw = rlRaw(g.code), url = rlInviteUrl(raw), text = rlInviteText(g), all = text + '\n' + url;
  var kakao = !!(rlKakaoKey() && rlKakaoDevice());
  var share = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  var s = rlSheet('모임에 초대하기',
    '<p class="rl-sheet-lead">「' + rlEsc(g.name) + '」 초대 코드</p>' +
    '<div class="rl-code">' + rlEsc(rlCodeShow(raw)) + '</div>' +
    '<p class="rl-note">받은 분이 링크를 누르면 들어갈지 묻는 화면이 떠요. 링크가 앱으로 열리지 않으면 앱의 「초대 코드 넣기」에 이 코드를 넣으면 돼요.</p>' +
    (kakao ? '<button class="rl-btn big rl-kakao" id="rl-ik">카카오톡으로 보내기</button>' : '') +
    '<button class="rl-btn big ghost" id="rl-ic">링크 복사</button>' +
    (share ? '<button class="rl-btn big ghost" id="rl-is">다른 앱으로 보내기</button>' : '') +
    '<textarea class="rl-copybox" id="rl-ibox" readonly hidden></textarea>' +
    '<p class="rl-say" id="rl-isay" role="status"></p>');
  if (kakao) rlKakaoLoad().catch(function () {});   // 판을 열 때 미리 받는다 — 누르는 순간엔 준비돼 있게(크롬은 누른 뒤 몇 초가 지나면 카톡 열기를 막는다)
  rlOn('rl-ik', function () {
    rlKakaoSend({ objectType: 'text', text: text, link: { mobileWebUrl: url, webUrl: url }, buttonTitle: '모임에 들어가기' }, 'rl-isay');
  });
  rlOn('rl-ic', function () {
    var box = document.getElementById('rl-ibox');
    var show = function () {   // 복사를 못 하는 기기 — 글을 보여 주고 길게 눌러 복사하게
      if (!box) return;
      box.hidden = false; box.value = all;
      try { box.focus(); box.select(); } catch (e) {}
      rlSay('아래 글을 길게 눌러 복사해 주세요.', 'rl-isay');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(all).then(function () { rlSay('복사했어요. 카톡이나 문자 창에 붙여 넣어 주세요.', 'rl-isay'); }, show);
    } else show();
  });
  rlOn('rl-is', function () { navigator.share({ title: '릴레이 성경쓰기 초대', text: text, url: url }).catch(function () {}); });
  return s;
}

// ── 초대 코드로 들어가기 — code 가 있으면(초대 링크) 바로 묻는다 · 없으면 넣는 칸 ──
function openRelayJoin(code) {
  var u = loadUser(); if (!u) { renderEntryScreen(); return; }
  var my = rlShell(u);
  var w = rlWrap(); if (!w) return;
  var norm = rlCodeFromInput;   // 링크나 초대 글을 통째로 붙여 넣어도 relay= 뒤만 · 그다음 relayCodeNormClient
  w.innerHTML = '<div class="rl-top"><h2 class="rl-title">모임에 들어가기</h2><button class="back-btn" id="rl-back">‹ 릴레이</button></div>' +
    '<label class="rl-lbl" for="rl-cin">초대 코드 <span>8자</span></label>' +
    '<input id="rl-cin" class="rl-field rl-cin" type="text" maxlength="400" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="예: K7MP-3QXA" value="' + rlEsc(code ? rlCodeShow(rlRaw(code)) : '') + '">' +
    '<button class="rl-btn big" id="rl-peek">확인</button>' +
    '<div id="rl-ask"></div><p class="rl-say" id="rl-say" role="status"></p>';
  var inp = document.getElementById('rl-cin'), btn = document.getElementById('rl-peek'), ask = document.getElementById('rl-ask');
  rlOn('rl-back', function () { renderRelayHome(); });
  inp.addEventListener('input', function () {   // 링크를 붙여 넣었으면 칸에는 코드만 보인다(maxlength 12 였으면 링크가 잘려 못 읽었다)
    if (!/relay=/i.test(inp.value)) return;
    var c0 = rlCodeFromInput(inp.value); if (c0) inp.value = rlCodeShow(c0);
  });
  var join = function (c, yes) {
    yes.disabled = true; rlSay('들어가는 중…');
    api.relayJoin(u.user_id || '', c).then(function (r) {
      if (my !== rlTick || !rlWrap()) return;
      if (!r.already) logFeature('relay', 3);
      renderRelayGroup(r.groupId);
    }).catch(function (e) { if (my !== rlTick) return; yes.disabled = false; rlSay(rlErrMsg(rlCode(e))); });
  };
  var peek = function () {
    var c = norm(inp.value);
    ask.innerHTML = '';
    if (!c) { rlSay(rlErrMsg('bad-code')); return; }
    btn.disabled = true; rlSay('찾는 중…');
    api.relayPeek(u.user_id || '', c).then(function (r) {
      if (my !== rlTick) return;
      btn.disabled = false; rlSay('');
      var g = (r && r.group) || {};
      if (g.closed) { rlSay(rlErrMsg('closed-group')); return; }
      if (g.full) { rlSay(rlErrMsg('full')); return; }
      ask.innerHTML = '<div class="rl-askbox"><p>「' + rlEsc(g.name) + '」 모임(' + (g.title ? rlEsc(g.title) + ' · ' : '') + (Number(g.members) || 0) + '명)에 들어갈까요?</p>' +
        '<div class="rl-row"><button class="rl-btn ghost" id="rl-no">그만두기</button><button class="rl-btn" id="rl-yes">들어가기</button></div></div>';
      rlOn('rl-no', function () { ask.innerHTML = ''; });
      rlOn('rl-yes', function (e) { join(c, e.currentTarget); });
    }).catch(function (e) { if (my !== rlTick) return; btn.disabled = false; rlSay(rlErrMsg(rlCode(e))); });
  };
  btn.addEventListener('click', peek);
  inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); peek(); } });
  if (code) peek();
}

// ── 모임 자세히 — 진행 · 장별 지도 · 멤버(들어온 차례) · 다 쓴 책 · 초대하기 · 모임 관리(모임지기) · 나가기 ──
function renderRelayGroup(groupId) {
  var u = loadUser(); if (!u) { renderEntryScreen(); return; }
  var my = rlShell(u);
  rlState.cur = groupId;
  rlFetchHome(u).then(function () {
    if (my !== rlTick) return;
    var g = rlGroupById(groupId);
    if (!g) { rlFail(rlErrMsg('not-member')); return; }   // 나갔거나 · 내보내졌거나 · 모임이 닫혔다
    rlDrawGroup(u, g);
  }).catch(function (e) { if (my === rlTick) rlFail(rlErrOf(e)); });
}
function rlDrawGroup(u, g) {
  var w = rlWrap(); if (!w) return;
  var r = g.run, mem = g.members || [], fin = g.finished || [], now;
  if (r) {
    var p = rlPct(r.written, r.total), baton = rlBatonText(r.baton);
    now = '<div class="rl-card"><p class="rl-sub">' + rlEsc(r.title) + ' · ' + (Number(r.written) || 0) + '/' + (Number(r.total) || 0) + '절 · ' + p + '%</p>' +
      rlBarHtml(p) + (baton ? '<p class="rl-baton">' + rlEsc(baton) + '</p>' : '') +
      '<button class="rl-btn big" data-write="' + rlEsc(g.id) + '">이어 쓰기</button></div>' +
      '<h3 class="rl-h3">장마다 채운 만큼</h3>' + rlMapHtml(r.chapters);
  } else {
    now = '<div class="rl-card"><p class="rl-sub">책 한 권을 다 썼어요. 다음 책을 골라 주세요.</p>' +
      '<button class="rl-btn big" data-next="' + rlEsc(g.id) + '">다음 책 고르기</button></div>';
  }
  var done = fin.length ? '<h3 class="rl-h3">다 쓴 책</h3><div class="rl-fins">' + fin.map(function (f) {
    return '<div class="rl-fin"><b>' + rlEsc(f.title) + '</b><span>' + rlEsc(rlDayText(f.started_at)) + ' ~ ' + rlEsc(rlDayText(f.finished_at)) + '</span></div>';
  }).join('') + '</div>' : '';
  w.innerHTML = '<div class="rl-top"><h2 class="rl-title">' + rlEsc(g.name) + '</h2><button class="back-btn" id="rl-back">‹ 릴레이</button></div>' + now +
    '<h3 class="rl-h3">함께하는 분 ' + mem.length + '명 <span>들어온 차례</span></h3>' + rlMembersHtml(mem) + done +
    '<div class="rl-acts"><button class="rl-btn ghost" id="rl-inv">초대하기</button>' +
    (g.owner ? '<button class="rl-btn ghost" id="rl-mng">모임 관리</button>' : '') +
    '<button class="rl-btn ghost danger" id="rl-leave">모임 나가기</button></div>';
  rlOn('rl-back', function () { renderRelayHome(); });
  rlOn('rl-inv', function () { openRelayInvite(g); });
  rlOn('rl-mng', function () { renderRelayManage(g.id); });
  rlOn('rl-leave', function () { rlLeave(u, g); });
  rlWire(w);
}
function rlLeave(u, g) {
  var n = (g.members || []).length;
  var msg = n <= 1 ? '마지막 한 분이라 나가시면 모임이 닫혀요. 나갈까요?'
    : g.owner ? '모임에서 나갈까요? 모임지기는 가장 먼저 들어온 분이 이어받아요. 쓰신 절은 진행에 남아요.'
    : '모임에서 나갈까요? 쓰신 절은 진행에 남아요.';
  appConfirm(rlEsc(msg), { title: '모임 나가기', okText: '나가기', cancelText: '돌아가기', danger: true }).then(function (yes) {
    if (!yes) return;
    var t0 = rlTick;   // 늦게 온 답이 그사이 연 다른 화면을 덮지 않게
    api.relayLeave(u.user_id || '', g.id).then(function () { if (t0 !== rlTick || !rlWrap()) return; renderRelayHome(); })
      .catch(function (e) { if (t0 !== rlTick || !rlWrap()) return; appAlert(rlEsc(rlErrMsg(rlCode(e)))); });
  });
}

// ── 다음 책 고르기(완주한 모임 · 아무 멤버나) — 판에서 고르면 relayNext → 바로 이어 쓰기 ──
function rlPickNext(gid) {
  var u = loadUser(); if (!u) { renderEntryScreen(); return; }
  var g = rlGroupById(gid) || { id: gid, members: [] };
  var people = Math.max(1, (g.members || []).length);
  var t0 = rlTick;   // 책 목록 · relayNext 답이 늦게 오면 — 그사이 다른 화면으로 갔거나 판을 닫았으면 그만
  rlBooks(u).then(function (list) {
    if (t0 !== rlTick || !rlWrap()) return;
    var s = rlSheet('다음 책 고르기', '<p class="rl-note">모임이 함께 쓸 다음 책을 골라 주세요.</p>' + rlBooksHtml(list, '', people) +
      '<p class="rl-say" id="rl-nsay" role="status"></p>');
    s.el.querySelector('.rl-books').addEventListener('click', function (e) {
      var b = e.target.closest('[data-book]'); if (!b || b.disabled) return;
      b.disabled = true; rlSay('시작하는 중…', 'rl-nsay');
      api.relayNext(u.user_id || '', gid, b.getAttribute('data-book')).then(function () {
        if (!s.el.parentNode) return;   // 판을 닫았다(✕ · 바깥 · 화면이 바뀜) — 책은 시작됐으니 「다음 책 고르기」를 다시 누르면 active 로 이어 쓴다
        s.close();
        if (t0 === rlTick && rlWrap()) renderRelayWrite(gid);
      }).catch(function (e2) {
        if (!s.el.parentNode) return;
        var c = rlCode(e2);
        if (c === 'active') { s.close(); if (t0 === rlTick && rlWrap()) renderRelayWrite(gid); return; }   // 다른 분이 먼저 다음 책을 시작했다 — 그 책을 이어 쓴다
        b.disabled = false; rlSay(rlErrMsg(c), 'rl-nsay');
      });
    });
  }).catch(function (e) { if (t0 !== rlTick || !rlWrap()) return; appAlert(rlEsc(rlErrOf(e))); });
}

// ── 모임 관리(모임지기만) — 이름 바꾸기 · 멤버 내보내기 · 초대 코드 새로 · 모임 닫기 ──
function renderRelayManage(groupId) {
  var u = loadUser(); if (!u) { renderEntryScreen(); return; }
  var my = rlShell(u);
  rlState.cur = groupId;
  rlFetchHome(u).then(function () {
    if (my !== rlTick) return;
    var g = rlGroupById(groupId);
    if (!g) { rlFail(rlErrMsg('not-member')); return; }
    if (!g.owner) { rlFail(rlErrMsg('not-owner'), function () { renderRelayGroup(groupId); }); return; }
    rlDrawManage(u, g, '');
  }).catch(function (e) { if (my === rlTick) rlFail(rlErrOf(e)); });
}
function rlAfterManage(u, gid, note, then) {   // 바꾼 뒤 다시 받아 다시 그린다(「첫 화면으로」는 그대로 둔다)
  // ⚠️ 여기서 ++rlTick 을 한다 — 부르는 쪽(run)이 요청 앞에서 잡은 rlTick 을 견준 뒤에만 부른다(늦게 온 관리 답이 부르면 그사이 연 화면의 응답을 버리고 관리 화면으로 덮는다)
  var my = ++rlTick;
  rlFetchHome(u).then(function () {
    if (my !== rlTick || !rlWrap()) return;
    var g = rlGroupById(gid);
    if (!g) { renderRelayHome(); return; }
    rlDrawManage(u, g, note);
    if (then && rlWrap()) then(g);   // 판(새 코드 초대 판)은 관리 화면이 그대로일 때만
  }).catch(function (e) { if (my === rlTick) rlFail(rlErrOf(e)); });
}
function rlDrawManage(u, g, note) {
  var w = rlWrap(); if (!w) return;
  var others = (g.members || []).filter(function (m) { return !m.me; });
  w.innerHTML = '<div class="rl-top"><h2 class="rl-title">모임 관리</h2><button class="back-btn" id="rl-back">‹ 모임</button></div>' +
    (note ? '<p class="rl-done-note" role="status">' + rlEsc(note) + '</p>' : '') +
    '<h3 class="rl-h3">모임 이름</h3><div class="rl-row"><input id="rl-rn" class="rl-field" type="text" maxlength="20" autocomplete="off" value="' + rlEsc(g.name) + '">' +
    '<button class="rl-btn" id="rl-rn-go">바꾸기</button></div>' +
    '<h3 class="rl-h3">멤버 내보내기</h3>' + (others.length ? '<div class="rl-mems">' + others.map(function (m) {
      return '<div class="rl-mem"><span class="rl-mname">' + rlEsc(m.label || m.name) + '</span><button class="rl-btn ghost small danger" data-kick="' + (Number(m.mid) || 0) + '">내보내기</button></div>';
    }).join('') + '</div>' : '<p class="rl-empty">아직 다른 분이 없어요.</p>') +
    '<h3 class="rl-h3">초대 코드</h3><div class="rl-code small">' + rlEsc(rlCodeShow(rlRaw(g.code))) + '</div>' +
    '<p class="rl-note">링크가 모르는 곳으로 퍼졌으면 새 코드를 만들어 주세요. 옛 링크로는 더 못 들어와요.</p>' +
    '<button class="rl-btn ghost" id="rl-recode">새 코드 만들기</button>' +
    '<h3 class="rl-h3">모임 닫기</h3><p class="rl-note">닫으면 멤버 모두의 화면에서 이 모임이 사라져요.</p>' +
    '<button class="rl-btn ghost danger" id="rl-close">모임 닫기</button>' +
    '<p class="rl-say" id="rl-say" role="status"></p>';
  var run = function (op, extra, okNote, then) {
    var t0 = rlTick;   // 늦게 온 답이 그사이 연 다른 화면을 덮지 않게(rlAfterManage 는 스스로 ++rlTick 한다)
    rlSay('보내는 중…');
    api.relayManage(u.user_id || '', g.id, op, extra || {}).then(function () { if (t0 !== rlTick || !rlWrap()) return; rlAfterManage(u, g.id, okNote, then); })
      .catch(function (e) { if (t0 !== rlTick) return; rlSay(rlErrMsg(rlCode(e))); });
  };
  rlOn('rl-back', function () { renderRelayGroup(g.id); });
  rlOn('rl-rn-go', function () {
    var n = String(document.getElementById('rl-rn').value || '').replace(/\s+/g, ' ').trim();
    if (!n) { rlSay(rlErrMsg('bad-name')); return; }
    run('rename', { name: n }, '모임 이름을 바꿨어요.');
  });
  Array.prototype.forEach.call(w.querySelectorAll('[data-kick]'), function (b) {
    b.addEventListener('click', function () {
      var mid = Number(b.getAttribute('data-kick'));
      var m = others.filter(function (x) { return Number(x.mid) === mid; })[0];
      appConfirm(rlEsc((m ? (m.label || m.name) : '이 분') + '님을 모임에서 내보낼까요? 내보낸 분은 이 모임에 다시 들어올 수 없어요. 쓰신 절은 진행에 남아요.'),
        { title: '멤버 내보내기', okText: '내보내기', cancelText: '돌아가기', danger: true })
        .then(function (yes) { if (yes) run('kick', { mid: mid }, '내보냈어요.'); });
    });
  });
  rlOn('rl-recode', function () {
    appConfirm(rlEsc('새 초대 코드를 만들까요? 옛 링크로는 더 못 들어와요.'), { title: '초대 코드 새로 만들기', okText: '새로 만들기', cancelText: '돌아가기' })
      .then(function (yes) { if (yes) run('recode', {}, '새 초대 코드를 만들었어요.', function (ng) { openRelayInvite(ng); }); });
  });
  rlOn('rl-close', function () {
    appConfirm(rlEsc('모임을 닫을까요? 멤버 모두의 화면에서 이 모임이 사라지고, 다시 열 수 없어요.'), { title: '모임 닫기', okText: '닫기', cancelText: '돌아가기', danger: true })
      .then(function (yes) {
        if (!yes) return;
        var t0 = rlTick;
        api.relayManage(u.user_id || '', g.id, 'close', {}).then(function () { if (t0 !== rlTick || !rlWrap()) return; renderRelayHome(); })
          .catch(function (e) { if (t0 !== rlTick) return; rlSay(rlErrMsg(rlCode(e))); });
      });
  });
}

// ── 따라 치기 (Task 11) — 맡은 세 절을 하나씩. 맞는 글자는 진하게 · 틀린 글자는 빨강 · 남은 글자는 흐리게 ──
//   ⚠️ 조합 중인 마지막 글자는 빨갛게 칠하지 않는다(rlMarks 의 pending) — compositionstart/end 로 조합 중인지 안다.
//   절을 고르는 것은 서버 한 곳(relay_claim · 30분)이다. 화면은 받은 절만 쓴다.
//   ⚠️ 칸에 readOnly 를 걸지 않는다(폰 자판이 내려간다) · 칸을 다시 만들지도 않는다 — 보내는 동안은 input 을 무시하고, 조합 중이면 compositionend 뒤에 비운다(st.clearAfterCompose).
var RL_ALL_TAKEN = '지금은 남은 절을 다른 분들이 맡아 쓰고 계세요. 잠시 뒤 다시 열어 주세요.';
var RL_RECLAIM_NOTE = '맡은 절을 다시 받았어요. 이어서 써 주세요.';   // no-cell · no-run 뒤 새로 받은 화면에 — rlErrMsg 의 「모임 화면을 다시 열어 주세요」는 이미 넘어간 화면에 맞지 않는다
var RL_SEND_LIMIT = 20000;   // supaCall 에는 시한이 없다 — 쓰기 답이 이만큼 안 오면 풀고 「다시 보내기」(같은 절을 다시 보내도 relay_write 는 내가 쓴 칸이면 ok)
var RL_SLOW = '답이 늦어요. 친 글은 그대로 있어요.';
var RL_TAKEN_NOTE = '앞 절은 맡은 시간(' + RL_LIMITS.minutes + '분)이 지나 다른 분이 이어 쓰셨을 수 있어요. 새로 받은 절을 써 주세요.';
var RL_SENDING = '보내는 중…';
var RL_CLAIMING = '새 절을 받는 중…';
var RL_MISMATCH = '서버에서 확인해 보니 다른 곳이 있었어요. 이 절을 처음부터 다시 쳐 주세요.';
function rlClearIn(st) {   // 칸을 비운다 — 조합 중이면 지금 비우지 않고 compositionend 뒤에(조합이 옛 글을 다시 채우지 않게)
  var ta = document.getElementById('rl-in'); if (!ta) return;
  if (st.composing) st.clearAfterCompose = true; else { ta.value = ''; st.clearAfterCompose = false; }
}
function rlComposeEnd() {   // 조합이 끝났다 — 미뤄 둔 비우기를 한다
  var st = rlW; if (!st) return;
  st.composing = false;
  if (st.clearAfterCompose) { var ta = document.getElementById('rl-in'); if (ta) ta.value = ''; st.clearAfterCompose = false; }
  if (!st.sending) rlPaint();
}
function rlVerseHtml(text, marks) {   // 본문 글자마다 칸 하나 — 표시는 rlMarks 결과 그대로(ok · bad · todo · skip · pending)
  return Array.from(String(text == null ? '' : text)).map(function (ch, i) {
    return '<span class="rl-c rl-' + ((marks && marks[i]) || 'todo') + '">' + rlEsc(ch) + '</span>';
  }).join('');
}
function renderRelayWrite(groupId) {
  var u = loadUser(); if (!u) { renderEntryScreen(); return; }
  var my = rlShell(u, true);
  rlState.cur = groupId;
  Promise.all([rlFetchHome(u), api.relayClaim(u.user_id || '', groupId)]).then(function (res) {
    if (my !== rlTick) return;
    var c = res[1] || {}, vs = c.verses || [];
    var go = function () {
      if (my !== rlTick || !rlWrap()) return;
      var g = rlGroupById(groupId);
      if (!g) { rlFail(rlErrMsg('not-member'), function () { renderRelayHome(); }); return; }
      if (!vs.length) { rlFail(RL_ALL_TAKEN, function () { renderRelayGroup(groupId); }); return; }
      rlW = { gid: groupId, runId: c.runId, short: g.run ? g.run.short : '', verses: vs, i: 0, composing: false, sending: false, clearAfterCompose: false, wrote: 0 };
      rlDrawWrite();
    };
    var g0 = rlGroupById(groupId);
    if (g0 && g0.run && g0.run.id !== c.runId) rlFetchHome(u).then(go, go);   // 두 요청 사이에 다음 책이 시작됐다 — 책 줄머리(short)를 새로 받는다
    else go();
  }).catch(function (e) {
    if (my !== rlTick) return;
    if (rlCode(e) === 'finished') { rlGoDone(u, groupId, ''); return; }   // 그사이 책이 끝났다
    rlFail(rlErrOf(e), function () { renderRelayGroup(groupId); });
  });
}
function rlDrawWrite() {
  var w = rlWrap(); if (!w || !rlW) return;
  w.innerHTML = '<div class="rl-top rl-wtop"><span class="rl-ref" id="rl-ref"></span><span class="rl-step" id="rl-step"></span>' +
    '<button class="back-btn" id="rl-back">‹ 모임</button></div>' +
    '<div class="rl-wcard"><div class="rl-body" id="rl-body"></div><div class="rl-okmark" id="rl-ok" aria-hidden="true">✓</div></div>' +
    '<textarea id="rl-in" class="rl-input" rows="2" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" aria-label="위 말씀을 따라 쳐 주세요" placeholder="위 말씀을 따라 쳐 주세요"></textarea>' +
    '<p class="rl-hint" id="rl-hint"></p>' +
    '<p class="rl-say" id="rl-say" role="status"></p>' +
    '<div id="rl-after"></div>';
  var ta = document.getElementById('rl-in');
  ta.addEventListener('compositionstart', function () { if (rlW) rlW.composing = true; });
  ta.addEventListener('compositionend', function () { rlComposeEnd(); });   // 마지막 글자가 끝난 때 — 여기서 다시 칠해야 「끝까지 맞음」을 안다
  ta.addEventListener('input', function () { if (rlW && !rlW.sending) rlPaint(); });   // 보내는 동안 오는 글자는 칠하지도 보내지도 않는다(글자는 그대로)
  var rlNoPaste = function (e) { if (!rlWrap()) return; e.preventDefault(); rlSay(RL_NO_PASTE); };   // 화면이 바뀐 뒤 늦은 이벤트는 아무것도 안 한다
  ta.addEventListener('paste', rlNoPaste);
  ta.addEventListener('drop', rlNoPaste);
  ta.addEventListener('beforeinput', function (e) { if (e.inputType === 'insertFromPaste' || e.inputType === 'insertFromDrop' || e.inputType === 'insertFromPasteAsQuotation') rlNoPaste(e); });
  ta.addEventListener('blur', function () { if (rlW && rlW.composing) rlComposeEnd(); });   // 조합 끝 신호를 안 주는 자판 대비
  ta.addEventListener('focus', function () { rlFit(true); });   // 자판 위에 맞추기 — 자판이 이미 떠 있으면 바로 · 아니면 visualViewport resize 가 다시 부른다
  ta.addEventListener('blur', function () { setTimeout(function () { if (rlWrap() && document.activeElement !== ta) rlFit(false); }, 250); });   // 자판이 내려간다 — 입력칸을 늘리고 본문 칸을 푼다 · 바로 하면 누른 단추가 밀려 눌림이 빗나간다
  rlFitWatch();
  rlOn('rl-back', function () { var gid = rlW ? rlW.gid : rlState.cur; renderRelayGroup(gid); });
  rlShowVerse();
}
function rlShowVerse() {
  if (!rlWrap()) { rlW = null; return; }   // 다른 화면으로 갔다 — 따라 치기 상태를 버린다
  var st = rlW, v = st && st.verses[st.i];
  if (!v) return;
  document.getElementById('rl-ref').textContent = rlRef(st.short, v.ch, v.vs);
  document.getElementById('rl-step').textContent = (st.i + 1) + '/' + st.verses.length;
  rlClearIn(st);   // 칸은 그대로 — 값만 비운다(자판이 닫히지 않게)
  rlSay('');
  rlPaint();
}
function rlPaint() {
  var st = rlW; if (!st) return;
  var v = st.verses[st.i], ta = document.getElementById('rl-in'), body = document.getElementById('rl-body'), hint = document.getElementById('rl-hint');
  if (!v || !ta || !body) return;
  var typed = st.clearAfterCompose ? '' : ta.value;   // 비우기를 미룬 동안 옛 글은 새 절에 견주지 않는다
  var m = rlMarks(typed, v.text, st.composing);
  var full = rlMarks(typed, v.text, false);   // 조합을 끝냈다고 보고 — 다 맞았는지 · 넘쳤는지
  var over = !full.done && full.marks.indexOf('ok') >= 0 && full.marks.indexOf('todo') < 0 && full.marks.indexOf('bad') < 0;   // 셀 글자는 다 맞는데 끝에 더 쳤다 — done 이 영영 안 서니 까닭을 보인다
  body.innerHTML = rlVerseHtml(v.text, m.marks);
  if (hint) hint.textContent = over ? '끝에 더 치신 글자가 있어요. 마지막 글자를 지워 주세요.'
    : st.composing && full.done ? '띄어쓰기를 한 번 누르면 다음 절로 넘어가요.'   // 다 맞았는데 마지막 글자가 아직 조합 중
    : '띄어쓰기 · 문장부호는 안 봐요. 끝까지 맞으면 다음 절로 넘어가요.';
  rlFit(false);
  rlFollow(body);
  if (m.done && !st.composing && !st.sending && !st.clearAfterCompose) rlSend();
}
// ── 자판 위에 맞추기(2026-12-04 친구 — 큰 글씨 갤럭시에서 자판이 올라오면 본문이 위로 밀려 잘려 칠 수 없었다) ──
// 보이는 높이(visualViewport)에 「위 구절 띠 · 본문 · 입력칸 · 안내」가 다 들어가게 본문 칸(.rl-body)만 줄이고(입력칸은 두 줄 — 자판이 내려가면 친 글이 다 보이게 늘린다 · 2026-12-04),
// 본문은 그 안에서 지금 칠 자리를 따라간다. 글씨 크기는 그대로 · 한글 조합 · 자판 처리(compositionend · readOnly 금지)는 건드리지 않는다.
// ✓ 표시(.rl-okmark)는 카드(.rl-wcard)에 붙어 있어 본문 칸이 굴러도 카드 위에 그대로 뜬다 — 카드에 overflow 를 주지 말 것.
var RL_FIT_PAD = 10;   // 위 · 아래 숨 쉴 틈(px)
var rlFitOn = false;
function rlFitMax(avail, other, line) {   // 순수 — 본문 칸의 최대 높이(px) · 줄 단위(맨 아래 줄이 반만 보이지 않게) · 아무리 좁아도 두 줄
  var n = Math.max(2, Math.floor((avail - other - RL_FIT_PAD * 2) / line));
  return Math.ceil(n * line);
}
var rlKbBase = { w: 0, h: 0 };   // 자판 없을 때의 창 높이(폭마다 · 가장 큰 값) — 창까지 줄어드는 기기에서도 자판을 알아본다
function rlKbIs(vvH, innerH, baseH) {   // 순수 — 자판이 떠 있나: 보이는 높이만 줄었거나(안드로이드 크롬 · 아이폰) 창이 통째로 줄었다(15% 넘게 — 주소창이 숨는 정도는 아님)
  return vvH < innerH * 0.85 || (baseH > 0 && innerH < baseH * 0.85);
}
function rlKbUp(ta) {
  var iw = window.innerWidth, ih = window.innerHeight, vv = window.visualViewport;
  if (rlKbBase.w !== iw) rlKbBase = { w: iw, h: ih };   // 폭이 바뀌었다(돌렸다) — 새로 잰다
  else if (ih > rlKbBase.h) rlKbBase.h = ih;
  if (document.activeElement !== ta) return false;
  return rlKbIs(vv ? vv.height : ih, ih, rlKbBase.h);
}
function rlGrow(ta, grow) {   // 자판이 내려가 있으면 친 글이 다 보이게 입력칸을 늘린다 · 자판이 떠 있으면 두 줄(rows)로 줄이고 칸 안에서 끝(지금 치는 줄)을 보인다(2026-12-04 친구)
  if (!grow) {
    if (ta.style.height) { ta.style.height = ''; ta.style.overflowY = ''; ta.scrollTop = ta.scrollHeight; }
    return;
  }
  var y = window.scrollY;
  ta.style.overflowY = 'hidden';   // 재는 동안 스크롤 막대가 폭을 먹어 줄바꿈이 달라지지 않게
  ta.style.height = 'auto';        // rows(두 줄)로 돌려 놓고 잰다 — 짧아도 두 줄은 남는다
  var cs = getComputedStyle(ta);
  ta.style.height = Math.ceil(ta.scrollHeight + (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0)) + 'px';
  if (window.scrollY !== y) window.scrollTo(0, y);   // 잠깐 줄었다 늘며 화면이 튀지 않게
}
function rlFit(align) {
  if (typeof window === 'undefined') return;
  var body = document.getElementById('rl-body'), ta = document.getElementById('rl-in'), top = document.querySelector('.rl-wtop'), w = rlWrap();
  if (!rlW || !body || !ta || !top || !w || typeof body.getBoundingClientRect !== 'function') return;
  if (ta.hidden) { body.style.maxHeight = ''; w.classList.remove('rl-kb'); return; }   // 세 절을 마쳤다 — 자판이 내려가니 본문을 다 보인다
  var up = rlKbUp(ta);
  rlGrow(ta, !up);
  if (!up) { body.style.maxHeight = ''; w.classList.remove('rl-kb'); return; }   // 자판이 내려가 있다 — 본문도 친 글도 다 보인다(길면 화면을 굴린다)
  var vv = window.visualViewport, avail = vv ? vv.height : window.innerHeight, vTop = vv ? vv.offsetTop || 0 : 0;
  var hint = document.getElementById('rl-hint'), say = document.getElementById('rl-say');
  var last = say && say.textContent ? say : hint && !hint.hidden ? hint : ta;   // 「다시 보내기」 글이 있으면 그것까지
  var other = last.getBoundingClientRect().bottom - top.getBoundingClientRect().top - body.getBoundingClientRect().height;
  var line = parseFloat(getComputedStyle(body).lineHeight) || 32;
  body.style.maxHeight = rlFitMax(avail, other, line) + 'px';
  if (!align) return;
  w.classList.add('rl-kb');   // 아래에 굴릴 자리를 둔다(문서가 짧으면 위 구절 띠를 맨 위로 못 올린다)
  var y = window.scrollY + top.getBoundingClientRect().top - vTop - RL_FIT_PAD;
  window.scrollTo(0, Math.max(0, Math.round(y)));
}
function rlFollow(body) {   // 본문 칸이 넘치면 지금 칠 자리(첫 틀림 · 조합 중 · 남은 글자)가 든 줄을 칸의 위 1/3 쯤에 — 줄 단위로 굴린다
  if (!body || typeof body.querySelector !== 'function' || body.scrollHeight <= body.clientHeight + 1) return;
  var at = body.querySelector('.rl-bad, .rl-pending, .rl-todo');
  if (!at) { body.scrollTop = body.scrollHeight; return; }
  var line = parseFloat(getComputedStyle(body).lineHeight) || 32;
  var row = Math.floor((at.offsetTop + at.offsetHeight / 2) / line), lead = Math.floor(Math.round(body.clientHeight / line) / 3);
  body.scrollTop = Math.max(0, (row - lead) * line);
}
function rlFitWatch() {   // 자판이 오르내리면(보이는 높이가 바뀌면) 다시 맞춘다 — 한 번만 건다 · 따라 치기 화면이 아니면 아무것도 안 한다
  if (rlFitOn || typeof window === 'undefined') return;
  rlFitOn = true;
  var raf = 0, src = window.visualViewport || window;
  src.addEventListener('resize', function () {
    if (raf) return;
    raf = requestAnimationFrame(function () {
      raf = 0;
      var ta = document.getElementById('rl-in');
      if (ta && rlW && rlWrap()) rlFit(document.activeElement === ta);
    });
  });
}
function rlSend() {
  var u = loadUser(), st = rlW; if (!u || !st) return;
  var v = st.verses[st.i], ta = document.getElementById('rl-in'), t0 = rlTick;
  st.sending = true;   // ✓ 를 보이는 동안까지 — 그 사이 더 친 글자가 같은 절을 두 번 보내지 않게
  rlSay(RL_SENDING);
  var timer = setTimeout(function () {   // 시한 — 넘으면 풀고 「다시 보내기」 · rlTick 을 올려 늦게 온 답은 버린다(t0)
    if (st !== rlW || t0 !== rlTick || !rlWrap()) return;
    rlTick++;
    st.sending = false;
    rlSayRetry(RL_SLOW);
  }, RL_SEND_LIMIT);
  api.relayWrite(u.user_id || '', st.gid, st.runId, v.idx, ta ? ta.value : '').then(function (r) {
    clearTimeout(timer);
    if (!rlWrap()) { rlW = null; return; }   // 다른 화면으로 갔다
    if (st !== rlW || t0 !== rlTick) return;   // 다른 따라 치기 화면 · 시한이 지나 버린 답
    st.wrote++;
    rlSay('');   // 「보내는 중…」을 지운다 — 묶음 끝 화면에 남지 않게
    if (r && r.finished) { logFeature('relay', 4); logFeature('relay', 5); rlGoDone(u, st.gid, st.runId); return; }   // 마지막 절을 이분이 썼다 — 바로 축하
    rlFlash(function () {
      if (st !== rlW) return;
      if (st.i + 1 < st.verses.length) { st.sending = false; st.i++; rlShowVerse(); return; }
      logFeature('relay', 4);   // 묶음 끝 — sending 을 풀지 않는다(칸에 남은 글로 같은 절을 또 보내지 않게)
      rlBatchDone(st);
    });
  }).catch(function (e) {
    clearTimeout(timer);
    if (!rlWrap()) { rlW = null; return; }
    if (st !== rlW || t0 !== rlTick) return;
    st.sending = false;
    var msg = rlErrOf(e), c = rlCode(e);
    if (c === 'finished') { rlGoDone(u, st.gid, st.runId); return; }
    if (c === 'taken' || c === 'no-cell' || c === 'no-run') { rlReclaim(st, c === 'taken' ? RL_TAKEN_NOTE : RL_RECLAIM_NOTE); return; }   // 30분이 지나 풀렸거나 맡은 절이 바뀌었다 — 다음 빈 절을 새로 받는다(no-run · no-cell 의 「모임 화면을 다시 열어 주세요」는 이 화면에 맞지 않는다)
    if (c === 'mismatch') {   // 화면은 맞다 했는데 서버가 아니라 했다 — 그 절을 처음부터 다시
      rlSay(RL_MISMATCH);
      rlClearIn(st); rlPaint();
      if (ta) { try { ta.focus(); } catch (x) {} }
      return;
    }
    if (!c) { rlSayRetry(msg); return; }   // 통신 — 친 글은 그대로 두고 「다시 보내기」
    rlFail(msg, function () { renderRelayGroup(st.gid); });
  });
}
function rlFlash(fn) {   // 짧은 「✓」 — 그 뒤 다음 절
  var ok = document.getElementById('rl-ok');
  if (ok) ok.classList.add('on');
  setTimeout(function () { if (ok) ok.classList.remove('on'); fn(); }, 550);
}
function rlSayRetry(msg) {
  var s = document.getElementById('rl-say'); if (!s) return;
  s.innerHTML = rlEsc(msg) + ' <button class="rl-btn small" id="rl-resend">다시 보내기</button>';
  rlOn('rl-resend', function () {
    if (!rlW || rlW.sending) return;
    var st = rlW, v = st.verses[st.i], ta = document.getElementById('rl-in');
    if (v && ta && rlMarks(ta.value, v.text, false).done) rlSend(); else rlPaint();   // 다 맞았을 때만 보낸다 — 친 글은 지우지 않는다
  });
}
function rlReclaim(st, note) {
  var u = loadUser(); if (!u) return;
  st.sending = true;   // 받는 동안 input 을 무시한다
  rlSay(RL_CLAIMING);
  api.relayClaim(u.user_id || '', st.gid).then(function (c) {
    if (!rlWrap()) { rlW = null; return; }   // 다른 화면으로 갔다
    if (st !== rlW) return;
    st.sending = false;
    var vs = (c && c.verses) || [];
    if (!vs.length) { rlFail(RL_ALL_TAKEN, function () { renderRelayGroup(st.gid); }); return; }
    if (c.runId !== st.runId) { renderRelayWrite(st.gid); return; }   // 그사이 다음 책 — 처음부터 다시 받는다
    st.verses = vs; st.i = 0;
    rlShowVerse();
    rlSay(note);
  }).catch(function (e) {
    if (!rlWrap()) { rlW = null; return; }
    if (st !== rlW) return;
    st.sending = false;
    if (rlCode(e) === 'finished') { rlGoDone(u, st.gid, st.runId); return; }
    rlFail(rlErrOf(e), function () { renderRelayGroup(st.gid); });
  });
}
function rlBatchDone(st) {   // 세 절(받은 만큼)을 마쳤다 — [3절 더 쓰기] [마치기]
  var ta = document.getElementById('rl-in'), hint = document.getElementById('rl-hint'), a = document.getElementById('rl-after');
  if (ta) { ta.blur(); ta.hidden = true; }
  if (hint) hint.hidden = true;
  if (!a) return;
  a.innerHTML = '<div class="rl-batch"><b>' + st.wrote + '절을 이어 썼어요 · 바통을 넘겼어요</b>' +
    '<div class="rl-row"><button class="rl-btn ghost" id="rl-stop">마치기</button><button class="rl-btn" id="rl-more">3절 더 쓰기</button></div></div>';
  rlOn('rl-more', function () { renderRelayWrite(st.gid); });
  rlOn('rl-stop', function () { renderRelayGroup(st.gid); });
}

// ── 완주 ──
function rlGoDone(u, gid, runId) {   // 완주한 책을 다시 받아(시작~끝 날짜 · 절 수) 완주 화면으로
  if (!rlWrap()) { rlW = null; return; }   // 다른 화면으로 갔다 — 완주 화면으로 덮지 않는다(다음에 릴레이를 열면 rlUnseenDone 이 한 번 띄운다)
  var my = ++rlTick;
  rlW = null;
  rlFetchHome(u).then(function () {
    if (my !== rlTick || !rlWrap()) return;
    var g = rlGroupById(gid);
    if (!g) { renderRelayHome(); return; }
    var fs = g.finished || [], f = null;
    for (var i = 0; i < fs.length; i++) if (fs[i].run_id === runId) f = fs[i];
    renderRelayDone(g, f || fs[0] || null);
  }).catch(function (e) { if (my === rlTick) rlFail(rlErrOf(e)); });
}
// 카톡 글(200자까지) — ⚠️ 다른 멤버 이름은 싣지 않는다(이름은 앱 안 카드에만 · 같은 모임 멤버에게만 보인다는 약속)
function rlDoneText(g, f) {
  var n = ((g && g.members) || []).length;
  return rlCut('✍️ 릴레이 성경쓰기\n「' + String((g && g.name) || '') + '」 모임이 ' + String((f && f.title) || '') + ' 한 권을 함께 다 썼어요.\n' +
    rlDayText(f && f.started_at) + ' ~ ' + rlDayText(f && f.finished_at) + ' · ' + (Number(f && f.total) || 0) + '절 · 모임 ' + n + '명', 200);
}
function renderRelayDone(group, run) {
  var u = loadUser(); if (!u) { renderEntryScreen(); return; }
  var g = group || {}, f = run || null;
  if (!f) { renderRelayGroup(g.id); return; }
  rlShell(u);
  rlMarkSeen(f.run_id);   // 한 번만 — 다음에 릴레이를 열면 첫 화면이 바로 뜬다
  var w = rlWrap(); if (!w) return;
  var names = (g.members || []).map(function (m) { return rlEsc(m.label || m.name); }).join(' · ');   // 지금 멤버만(나간 분은 이름 없이)
  var kakao = !!(rlKakaoKey() && rlKakaoDevice());
  w.innerHTML = '<div class="rl-donecard">' +
    '<div class="rl-done-ic" aria-hidden="true">🎉</div>' +
    '<p class="rl-done-kick">함께 다 썼어요</p>' +
    '<h2 class="rl-done-t">' + rlEsc(f.title) + '</h2>' +
    '<p class="rl-done-g">' + rlEsc(g.name) + '</p>' +
    '<p class="rl-done-d">' + rlEsc(rlDayText(f.started_at)) + ' ~ ' + rlEsc(rlDayText(f.finished_at)) + ' · ' + (Number(f.total) || 0) + '절</p>' +
    (names ? '<p class="rl-done-m">' + names + '</p>' : '') + '</div>' +
    (kakao ? '<button class="rl-btn big rl-kakao" id="rl-dk">카카오톡으로 알리기</button>' : '') +
    (g.run ? '' : '<button class="rl-btn big" data-next="' + rlEsc(g.id) + '">다음 책 고르기</button>') +   // 다른 분이 이미 다음 책을 시작했으면 단추를 안 보인다
    '<button class="rl-btn big ghost" id="rl-dg">모임으로</button>' +
    '<p class="rl-say" id="rl-say" role="status"></p>';
  if (kakao) rlKakaoLoad().catch(function () {});
  rlOn('rl-dk', function () {
    rlKakaoSend({ objectType: 'text', text: rlDoneText(g, f), link: { mobileWebUrl: RL_SITE, webUrl: RL_SITE }, buttonTitle: '성경암송 앱 열기' }, 'rl-say', '카카오톡을 열지 못했어요. 잠시 뒤 다시 눌러 주세요.');   // 링크는 사이트 첫 화면(카드 표 없이)
  });
  rlOn('rl-dg', function () { renderRelayGroup(g.id); });
  rlWire(w);
}
