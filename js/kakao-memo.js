// 💬 카톡으로 묵상 받기 — 연결 판 · 끄기 확인 판(2026-12-24 · 설계 docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md)
//
// 지연 파일이다(LAZY_JS.kakaoMemo — 첫 실행에 안 실린다 · app.js kmOpen(from) 이 받은 뒤 renderKmPanel(from) 을 부른다).
// 문(kakaoMemoOpen) · 사람별 상태 캐시(km-state::) · 자리 셋(묵상 창 · 설정 · 첫 화면 띠)은 app.js 에 있다 — 이 파일은 판 셋(연결 · 보호자 확인 · 끄기)과 오류 글만.
// ⚠️ 맨 위 이름은 모두 km · KM_ · renderKm 으로 시작하고 app.js 의 이름(KM_KEY · KM_STATE_KEY · KM_NUDGE_KEY · kmCached · kmVisible · kmState ·
//    kmSlotShown · kmSetState · refreshKmState · kmOpen · kmMedHtml · kmSettingHtml · renderKmNudge · refreshKakaoMemoOpen)과 겹치지 않는다(tests/lazy-load.test.cjs).
// ⚠️ appConfirm · appAlert 의 글은 HTML 로 들어간다 — 글은 모두 kmEsc 를 거친다(고정 글도 · 서버 글자는 쓰지 않고 오류 코드로 KM_ERR 에서 고른다).
// ⚠️ 이 기능을 「알림」이라 부르지 않는다 — 연결 판에는 「알림 소리는 나지 않아요」가 꼭 있다(copy-truth · tests/kakao-memo-front.test.cjs ④).
// ⚠️ 카카오 「연결 끊기」 · 로그아웃을 부르지 않는다 — 끄기는 서버 kmOff(talk_message 동의 철회 + 우리 줄 삭제)뿐(연결 끊기는 이 앱 연결 전체 — 동의 · 회원 앱이 앞으로 쓸 카카오 기능까지 — 를 지운다).
// 창 alert · confirm 을 쓰지 않는다(appAlert · appConfirm).

// ── 카톡 묵상 화면 — 순수 함수 (여기부터) ──
// 오류 코드 → 성도님께 보이는 말(설계서 「결과 · 오류 → 화면 문구」 kmStart 줄 · 확인 번호 잠김은 기도노트와 같은 글) · 표 밖은 retry
var KM_ERR = {
  closed: '지금은 연결할 수 없어요',
  'no-user': '지금은 연결할 수 없어요',
  guardian: '보호자(부모님) 확인을 마친 뒤에 쓸 수 있어요',
  'guardian-renew': '보호자(부모님) 확인을 마친 뒤에 쓸 수 있어요',   // 보통은 보호자 확인 판이 먼저 뜬다 — 판에서 확인한 뒤에도 오면 이 글(표 밖 retry 로 새지 않게)
  'pin-needed': '교회 생활 확인 번호를 먼저 넣어 주세요. 이 단추를 다시 눌러 주세요.',
  'pin-locked': '오늘은 여기까지예요. 내일 다시 하시거나, 담당자에게 풀어 달라고 해 주세요.',
  'no-key': '준비 중이에요. 잠시 뒤 다시 해 주세요',
  retry: '잠시 뒤 다시 해 주세요'
};
var KM_AUTH_PREFIX = 'https://kauth.kakao.com/oauth/authorize?';   // 서버가 준 주소가 이것으로 시작할 때만 넘어간다
function kmEsc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function kmErrMsg(code) {
  var k = String(code == null ? '' : code);
  return Object.prototype.hasOwnProperty.call(KM_ERR, k) ? KM_ERR[k] : KM_ERR.retry;
}
// 연결 판 본문(appConfirm 의 msg — HTML) · ctx = { env, native, pc } — native = 아이폰 앱(사파리가 열린다) · pc = 컴퓨터
function kmPanelHtml(ctx) {
  var c = ctx || {};
  var tip = c.native ? '사파리가 열려요. 연결을 마치면 『앱으로 돌아가기』를 눌러 주세요.' : (c.pc ? '폰에서 하시면 더 쉬워요.' : '');
  return '<div class="km-panel">' +
    '<p>묵상이 준비된 날 새벽 5시 무렵, 오늘의 묵상 카드를 카카오톡 <b>「나와의 채팅」</b>으로 보내 드려요.</p>' +
    '<p>알림 소리는 나지 않아요. 카톡 「나와의 채팅」 방에서 보실 수 있어요.</p>' +
    '<p>카카오 화면이 나오면 동의해 주세요(전에 동의하신 분은 바로 돌아와요).</p>' +
    '<p>끄기는 앱 설정에서 언제든 할 수 있어요.</p>' +
    (tip ? '<p class="km-panel-tip">' + kmEsc(tip) + '</p>' : '') +
    '</div>';
}
// 보호자 확인 판 본문(appConfirm 의 msg — HTML · 모두 고정 글) — 이 기능 전에 보호자 확인을 마친 어린이가 켤 때 한 번 더(친구 12-24 「한 번 더 받기」 · 설계서 끝 절 31)
function kmGuardianHtml() {
  return '<div class="km-panel">' +
    '<p>카톡으로 묵상 받기를 켜면 교회가 아래를 보관해요.</p>' +
    '<p><b>카카오 회원번호 · 메시지를 보내는 권한 토큰(암호화해 보관) · 연결한 때 · 보낸 날 · 끊긴 때</b></p>' +
    '<p>이름 · 소속은 카톡으로 보내지 않아요. 앱 설정에서 언제든 끌 수 있고, 끄면 교회 서버의 연결 정보를 바로 지워요.</p>' +
    '<p>보호자(부모님)께서 읽고 아래 단추를 눌러 주세요.</p>' +
    '</div>';
}
// ── 카톡 묵상 화면 — 순수 함수 (여기까지) ──

var kmBusy = false;   // 두 번 눌림 막기(시작 · 끄기) — 카카오로 넘어갈 때는 3초 뒤 푼다(아이폰 앱은 사파리가 열리고 이 화면이 그대로 남는다)
function kmEnvNow() {
  try { return typeof pushEnv === 'function' ? String(pushEnv() || 'pc') : 'pc'; } catch (e) { return 'pc'; }
}
// 연결 판 — 꺼짐 · 끊김에서 연다. from(med · settings · nudge)은 판 글을 바꾸지 않는다(들어온 곳만 받아 둔다).
function renderKmPanel(from) {
  var env = kmEnvNow();
  return appConfirm(kmPanelHtml({ env: env, native: env === 'ios-app', pc: env === 'pc' }),
    { title: '💬 카톡으로 묵상 받기', okText: '카카오로 연결하기', cancelText: '닫기' })
    .then(function (yes) { if (yes) return kmDoStart(false); });
}
// 시작 — 서버가 확인 번호 · 문 · 어린 부서를 보고 카카오 동의 주소를 준다(state 는 서버가 암호화 — user_id 가 주소에 안 보인다).
//   pin-needed · pin-locked 면 기존 확인 번호 판(lifeEnter)을 거쳐 한 번만 다시(again) · closed 면 문 캐시를 새로 받는다.
//   guardian-renew(옛 보호자 확인) 면 보호자 확인 판을 거쳐 guardian 을 실어 한 번만 다시 — guardian 을 실었는데도 오면 글.
//   두 표시는 따로다: again = 확인 번호 판을 거쳐 다시 · guardian = 보호자 확인 판을 거침(확인 번호 판으로 갈 때도 들고 간다).
function kmDoStart(again, guardian) {
  var u = typeof loadUser === 'function' ? loadUser() : null;
  if (!u || !u.user_id) return appAlert(kmEsc(kmErrMsg('no-user')));
  if (kmBusy) return Promise.resolve();
  kmBusy = true;
  return api.kmStart(u.user_id, kmEnvNow(), guardian === true).then(function (d) {
    var url = d && typeof d.url === 'string' ? d.url : '';
    if (url.indexOf(KM_AUTH_PREFIX) !== 0) { kmBusy = false; return appAlert(kmEsc(kmErrMsg('retry'))); }
    setTimeout(function () { kmBusy = false; }, 3000);
    location.href = url;   // 카카오 동의 화면(아이폰 앱은 사파리가 열린다) → 콜백 페이지 kakao/
  }, function (e) {
    kmBusy = false;
    var code = (e && e.message) || '';
    if ((code === 'pin-needed' || code === 'pin-locked') && !again && typeof lifeEnter === 'function') {
      return lifeEnter(function () { kmDoStart(true, guardian); });
    }
    if (code === 'guardian-renew' && guardian !== true) return renderKmGuardianPanel();
    if (code === 'closed' && typeof refreshKakaoMemoOpen === 'function') refreshKakaoMemoOpen();
    return appAlert(kmEsc(kmErrMsg(code)));
  });
}
// 보호자 확인 판 — 이 기능 전에 받은 보호자 확인(카카오 항목이 없던 안내)이면 서버가 guardian-renew 를 준다. 「보호자(부모님)가 확인했어요」 → 확인을 실어 한 번만 다시 · 「닫기」면 아무것도 안 한다.
function renderKmGuardianPanel() {
  return appConfirm(kmGuardianHtml(), { title: '💬 보호자(부모님) 확인', okText: '보호자(부모님)가 확인했어요', cancelText: '닫기' })
    .then(function (yes) { if (yes) return kmDoStart(false, true); });
}
// 끄기 확인 판(창 confirm 금지) — 「카카오 연결까지 지워요」라고 쓰지 않는다(서버는 동의 철회 + 우리 줄 삭제만 한다)
function kmConfirmOff() {
  return appConfirm(kmEsc('끄면 이제 카톡 「나와의 채팅」으로 묵상을 보내지 않아요. 교회 서버의 연결 정보도 바로 지워요.'),
    { title: '💬 카톡으로 묵상 받기 끄기', okText: '끄기', cancelText: '그대로 두기', danger: true })
    .then(function (yes) { if (yes) return kmDoOff(); });
}
function kmDoOff() {
  var u = typeof loadUser === 'function' ? loadUser() : null;
  if (!u || !u.user_id) return appAlert(kmEsc(kmErrMsg('retry')));
  if (kmBusy) return Promise.resolve();
  kmBusy = true;
  return api.kmOff(u.user_id).then(function () {
    kmBusy = false;
    try { localStorage.setItem(KM_NUDGE_KEY, String(Date.now() + 30 * 86400000)); } catch (e) {}   // 끈 뒤 30일은 첫 화면 띠를 안 띄운다
    if (typeof kmSetState === 'function') kmSetState('off');
    return appAlert(kmEsc('껐어요. 이제 보내지 않아요(이미 보낸 메시지는 카톡에 남아요).'));
  }, function () {
    kmBusy = false;
    return appAlert(kmEsc(kmErrMsg('retry')));
  });
}
