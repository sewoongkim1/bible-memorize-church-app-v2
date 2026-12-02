// ✍️ 릴레이 성경쓰기 — 초대 모임이 교회가 고른 책 한 권을 앱에서 따라 치며 이어 쓴다(2026-12-02 · 설계 docs/superpowers/specs/2026-12-02-relay-bible-writing-design.md)
//   지연 파일(LAZY_JS.relay) — 첫 화면 「함께」의 ✍️ 단추를 누를 때 · 단추가 보이면 한가할 때 · 초대 링크(?relay=코드)로 들어왔을 때 받는다.
//   문(relayVisible) · 초대 코드 받기(relayTakeInvite · relayInviteMaybeOpen)는 app.js 에 있다 — 첫 화면이 동기로 부르는 것은 이 파일에 두지 않는다.
//   ⚠️ 문은 단추를 숨길 뿐 — 막는 것은 서버(relay* 액션이 relayOpen 을 보고 closed)다.
//   ⚠️ 서버 글자(모임 이름 · 멤버 이름 · 바통 말 · 본문)는 모두 rlEsc 를 거쳐 그린다.
//   ⚠️ 맨 위 이름은 모두 rl · RL_ · render/open…Relay… 로 시작한다 — 전역 스크립트라 app.js · 다른 js 와 이름이 겹치면(특히 const) 이 파일이 통째로 안 실린다
//      (tests/relay-front.test.cjs ⑳ · tests/lazy-load.test.cjs 이름 겹침).
//   ⚠️ supaCall(js/api.js)은 { ok:false, error } 를 Error(코드)로 던진다 — 화면은 .catch(function (e) { … rlErrMsg(e) … }) 로 받는다(rlErrMsg 는 Error 도 받는다).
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
  'closed': '아직 열리지 않았어요.',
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
