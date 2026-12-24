// 💬 카톡으로 묵상 받기 — 연결 판 · 끄기 확인 판(2026-12-24 · 설계 docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md)
//
// 지연 파일이다(LAZY_JS.kakaoMemo — 첫 실행에 안 실린다 · app.js kmOpen(from) 이 받은 뒤 renderKmPanel(from) 을 부른다).
// 문(kakaoMemoOpen) · 사람별 상태 캐시(km-state::) · 자리 셋(묵상 창 · 설정 · 첫 화면 띠)은 app.js 에 있다 — 이 파일은 판 셋(연결 · 보호자 확인 · 끄기)과 오류 글만.
// ⚠️ 맨 위 이름은 모두 km · KM_ · renderKm 으로 시작하고 app.js 의 이름(KM_KEY · KM_STATE_KEY · KM_NUDGE_KEY · KM_ENTRY_HOME · KM_ENTRY_MED · kmCached · kmVisible · kmState ·
//    kmSlotShown · kmSetState · refreshKmState · kmOpen · kmMedHtml · kmSettingHtml · renderKmNudge · refreshKakaoMemoOpen)과 겹치지 않는다(tests/lazy-load.test.cjs).
// ⚠️ appConfirm · appAlert 의 글은 HTML 로 들어간다 — 글은 모두 kmEsc 를 거친다(고정 글도 · 서버 글자는 쓰지 않고 오류 코드로 KM_ERR 에서 고른다).
// ⚠️ 이 기능을 「알림」이라 부르지 않는다 — 연결 판에는 「알림 소리는 나지 않아요」가 꼭 있다(copy-truth · tests/kakao-memo-front.test.cjs ④).
// ⚠️ 카카오 「연결 끊기」 · 로그아웃을 부르지 않는다 — 끄기는 서버 kmOff(talk_message 동의 철회 + 우리 줄 삭제)뿐(연결 끊기는 이 앱 연결 전체 — 동의 · 회원 앱이 앞으로 쓸 카카오 기능까지 — 를 지운다).
// 창 alert · confirm 을 쓰지 않는다(appAlert · appConfirm).
// T22b(12-24 갈림 ㉤ 뒤 · 친구 「간편로그인으로 진행」): 연결은 두 판 — 연결 판 → 서버 kmStart(그대로) → 두 번째 판(kmTalkHtml) → 「카카오톡 열기」 그 손길에서
//   Kakao.Auth.authorize(카카오톡 간편로그인 · 비밀번호 없이). SDK 는 js/pray-share.js pshKakaoLoad 한 곳에서만 싣는다(kmSdkLoad) · 못 받으면 예전처럼 서버 주소로(kmAuthorizeOrGo).
//   서버 kakao-memo.ts 는 고치지 않는다 — 서버가 준 주소에서 redirect_uri · state 를 풀어 SDK 에 넘긴다(kmAuthParts · 교환 때 같은 글자여야 한다 — KOE303).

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
// 연결 판 본문(appConfirm 의 msg — HTML) · ctx = { env, native, pc } — pc = 컴퓨터(폰 줄) · native(아이폰 앱)는 두 번째 판(kmTalkHtml)에서 말한다(T22b — SDK 길은 사파리가 아니라 카카오톡이 열릴 수 있다)
function kmPanelHtml(ctx) {
  var c = ctx || {};
  var tip = c.pc ? '폰에서 하시면 더 쉬워요.' : '';
  return '<div class="km-panel">' +
    '<p>묵상이 준비된 날 새벽 5시 무렵, 오늘의 묵상 카드를 카카오톡 <b>「나와의 채팅」</b>으로 보내 드려요.</p>' +
    '<p>알림 소리는 나지 않아요. 카톡 「나와의 채팅」 방에서 보실 수 있어요.</p>' +
    '<p>카카오가 『카카오톡 메시지 전송』 동의를 물으면 동의해 주세요.</p>' +
    '<p>끄기는 앱 설정에서 할 수 있어요.</p>' +   // 「언제든」 아님 — 문이 닫히고 그 기기에 연결 상태 기억이 없으면 설정 칸이 숨는다(app.js kmSlotShown · 그때 길은 방침 5항 · T23 고침 3 F5)
    '<p>만 14세 미만이면 보호자(부모님)와 함께 켜 주세요.</p>' +   // 모든 분(친구 12-24 「가」) — 앱은 나이를 묻지 않고 로그인 때 고른 소속(needsGuardian)으로만 어린이를 가린다
    (tip ? '<p class="km-panel-tip">' + kmEsc(tip) + '</p>' : '') +
    '</div>';
}
// 보호자 확인 판 본문(appConfirm 의 msg — HTML · 모두 고정 글) — 이 기능 전에 보호자 확인을 마친 어린이가 켤 때 한 번 더(친구 12-24 「한 번 더 받기」 · 설계서 끝 절 31)
function kmGuardianHtml() {
  return '<div class="km-panel">' +
    '<p>카톡으로 묵상 받기를 켜면 교회가 아래를 보관해요.</p>' +
    '<p><b>카카오 회원번호 · 메시지를 보내는 권한 토큰(암호화해 보관) · 연결한 때 · 보낸 날 · 끊긴 때와 그 까닭</b></p>' +   // 방침 1항 · 6항과 같은 다섯(T23 고침 1)
    '<p>보호자(부모님)께서 확인하신 때도 함께 기록해요.</p>' +   // 이 판의 확인 단추가 kakao_memo_links.guardian_ok_at 을 남긴다(kmFinish p_guardian)
    '<p>이름 · 소속은 카톡으로 보내지 않아요. 앱 설정에서 끌 수 있고, 끄면 교회 서버의 연결 정보를 바로 지워요.</p>' +   // 「언제든」 아님(T23 고침 3 F5)
    //   만 14세 미만의 동의를 받는 화면이라 보유 기간 · 거부 권리 · 전체 안내를 함께(개인정보 보호법 · 최종 검토 고침 B front-6) — 날 수는 SQL kakao_memo_cleanup · 방침 3항과 같은 셈(tests/kakao-memo-privacy.test.cjs ⑩)
    '<p>켜 두신 동안 보관해요. 끄면 바로, 연결이 끊기면 7일 뒤, 60일 동안 한 번도 보내지 못하면 61일째에 저절로 지워요.</p>' +
    '<p>확인하지 않으셔도 앱의 다른 기능은 그대로 쓰실 수 있어요.</p>' +
    '<p>보호자(부모님)께서 읽고 아래 단추를 눌러 주세요.</p>' +
    '<p class="km-alt-row"><a class="km-alt" href="privacy/">📄 전체 개인정보 안내 보기</a></p>' +   // 앱 안 「📄 전체 안내 보기」(renderPrivacyInfo)와 같은 길 — 같은 창 · privacy/(아이폰 앱도 웹뷰 안에서)
    '</div>';
}
// 두 번째 판 본문(T22b · appConfirm 의 msg — HTML · 모두 고정 글 · 주소는 kmEsc) — 「카카오톡 열기」를 누른 그 손길에서 카카오톡을 연다(크롬은 손길 없이 다른 앱을 열지 않는다).
//   ctx = { env, native, pc, noSdk } · url = 서버가 준 카카오 동의 주소(KM_AUTH_PREFIX 로 확인한 것) — 아래 작은 링크는 그 주소 그대로(카카오 계정 로그인 길 · A안).
//   ⚠️ 동의 뒤 저절로 돌아오는지는 기기마다 다르다(12-24 안드로이드 크롬 · 삼성 인터넷은 저절로 돌아옴 확인 · 아이폰은 모름 — T25) — 글은 어느 경우에도 사실인 말로.
//   SDK 는 1초 × 600번 code 를 묻는다(10분).
//   PC 는 SDK 도 카카오톡이 아니라 계정 로그인 화면으로 간다(SDK isSupportEasyLogin = 폰만) — 카카오톡을 약속하지 않고 링크도 두지 않는다(같은 길).
//   noSdk(T22c) = 폰인데 SDK 길을 못 씀(SDK 를 못 받음 · 받았어도 서버 주소에서 redirect_uri · state 를 못 풂 — kmAuthParts null) — 단추가 곧 서버 주소(카카오 계정 로그인 화면이 나올 수 있다)라 카카오톡을 약속하지 않고 작은 링크도 두지 않는다.
function kmTalkHtml(ctx, url) {
  var c = ctx || {};
  var lines = c.pc ? ['컴퓨터에서는 카카오 계정 로그인 화면이 나올 수 있어요. 그때는 카카오 계정과 비밀번호로 로그인해 주세요.']   // 「폰에서 하시면 더 쉬워요.」는 연결 판 tip 에 이미 있다
    : c.noSdk ? ['카카오 계정 로그인 화면이 나올 수 있어요. 그때는 카카오 계정과 비밀번호로 로그인해 주세요.'].concat(
      c.native ? ['사파리가 열릴 수 있어요. 그때는 사파리에서 연결을 마친 뒤 『앱으로 돌아가기』를 눌러 주세요.'] : [])
    : c.native ? ['카카오톡이 열리면 동의를 마친 뒤, 이 앱으로 직접 돌아와 주세요.',
      '카카오톡이 안 열리면 사파리가 열릴 수 있어요. 그때는 사파리에서 연결을 마친 뒤 『앱으로 돌아가기』를 눌러 주세요.', '10분 안에 마쳐 주세요.']
    : ['카카오톡이 열리면 동의해 주세요. 동의한 뒤 이 화면으로 돌아오지 않으면 직접 돌아와 주세요.', '10분 안에 마쳐 주세요.',
      '카카오톡이 없거나 안 열리면 카카오 계정 로그인 화면이 나올 수 있어요.'];
  var out = '<div class="km-panel">';
  for (var i = 0; i < lines.length; i++) out += '<p>' + kmEsc(lines[i]) + '</p>';
  if (!c.pc && !c.noSdk) out += '<p class="km-alt-row"><a class="km-alt" href="' + kmEsc(url) + '">카카오톡이 안 열리면: 카카오 계정으로 로그인</a></p>';
  return out + '</div>';
}
// 서버가 준 카카오 동의 주소에서 SDK 에 넘길 둘을 푼다(T22b · 서버는 고치지 않는다) — 교환 때 redirect_uri 가 인가 때와 같은 글자여야 한다(KOE303).
//   돌려줌 { redirectUri, state } · 못 쓰면 null(접두가 다름 · state · redirect_uri 가 없음 · redirect 가 http(s) 가 아님 · scope 가 talk_message 가 아님 · 깨진 % 글자)
function kmAuthParts(url) {
  var s = typeof url === 'string' ? url : '';
  if (s.indexOf(KM_AUTH_PREFIX) !== 0) return null;
  var q = {}, parts = s.slice(KM_AUTH_PREFIX.length).split('#')[0].split('&');
  for (var i = 0; i < parts.length; i++) {
    var j = parts[i].indexOf('='), k = j > 0 ? parts[i].slice(0, j) : '';
    if (k !== 'redirect_uri' && k !== 'state' && k !== 'scope') continue;
    try { q[k] = decodeURIComponent(parts[i].slice(j + 1).replace(/\+/g, ' ')); } catch (e) { return null; }
  }
  if (!q.state || !q.redirect_uri || q.scope !== 'talk_message' || !/^https?:\/\//.test(q.redirect_uri)) return null;
  return { redirectUri: q.redirect_uri, state: q.state };
}
// ── 카톡 묵상 화면 — 순수 함수 (여기까지) ──

var kmBusy = false;   // 두 번 눌림 막기(시작 · 끄기) — 카카오로 넘어갈 때는 3초 뒤 푼다(아이폰 앱은 사파리 · 카카오톡이 열리고 이 화면이 그대로 남는다) · 두 번째 판에서 「닫기」면 바로 푼다(T22b)
function kmEnvNow() {
  try { return typeof pushEnv === 'function' ? String(pushEnv() || 'pc') : 'pc'; } catch (e) { return 'pc'; }
}
// 카카오 SDK(T22b) — 싣는 곳은 한 곳: js/pray-share.js pshKakaoLoad(2.8.4 + SRI · KAKAO_JS_KEY 로 init · 기다림 한도 KAKAO_LIMIT · 못 받으면 다음에 다시).
//   그 파일도 지연 파일이라(LAZY_JS.prayShare · 보내기 단추를 누를 때만 실린다) 아직 없으면 app.js loadLazyJs 로 먼저 받는다.
//   거절하지 않는다 — Kakao(Auth.authorize 가 있을 때) 또는 null(받기 실패 · 키 없음 · 막힘 · 20초) — null 이면 예전처럼 서버 주소로 간다.
//   ⚠️ 다만 loadLazyJs 에는 시간 한도가 없어 영영 안 풀릴 수 있다 — 기다릴 때는 kmSdkWait 로(미리 받기는 기다리지 않으니 그대로).
function kmSdkLoad() {
  var ok = function (K) { return K && K.Auth && typeof K.Auth.authorize === 'function' ? K : null; };
  var none = function () { return null; };
  try {
    if (typeof pshKakaoLoad === 'function') return pshKakaoLoad().then(ok, none);
    if (typeof loadLazyJs !== 'function') return Promise.resolve(null);
    return loadLazyJs('prayShare').then(function () {
      return typeof pshKakaoLoad === 'function' ? pshKakaoLoad().then(ok, none) : null;
    }, none).then(null, none);   // 받은 뒤 pshKakaoLoad 가 그 자리에서 던져도 거절이 새지 않게(T22c — 위 try 는 지연 갈래의 then 안을 못 잡는다)
  } catch (e) { return Promise.resolve(null); }
}
// 두 번째 판을 띄우기 전에 SDK 를 기다리는 한도(T22b) — pray-share.js 받기(loadLazyJs)에는 한도가 없고 SDK 받기는 20초(KAKAO_LIMIT)라,
//   넘으면 SDK 없이(서버 주소 길) 판을 띄운다 — 연결 단추가 멈춰 보이지 않게(연결은 늘 할 수 있다).
var KM_SDK_WAIT = 4000;
//   늘 KM_SDK_WAIT 안에 풀린다 — Kakao 또는 null. 한도 뒤에 SDK 가 와도 이번 판은 서버 주소 길이고, 다음 누름엔 pshKakaoLoad 가 기억해 둔 약속을 바로 준다.
function kmSdkWait() {
  return new Promise(function (res) {
    var t = setTimeout(function () { res(null); }, KM_SDK_WAIT);
    kmSdkLoad().then(function (K) { clearTimeout(t); res(K); }, function () { clearTimeout(t); res(null); });   // 먼저 오면 한도 타이머를 지운다(T22c)
  });
}
// 「카카오톡 열기」를 누른 그 손길 안에서만 부른다(크롬은 손길 없이 다른 앱을 열지 않는다 — developer.chrome.com/docs/android/intents).
//   SDK 가 있고 주소가 풀리면 간편로그인(scope 만 — prompt · throughTalk 는 넣지 않는다 = 카카오톡으로) · 아니면(SDK 없음 · 못 풂 · SDK 가 던짐) 예전처럼 서버 주소로(비밀번호 화면이 나올 수 있다 — A안).
//   SDK 는 시간 초과면 거절하고 redirectUri?error=timeout 으로 넘긴다 — 거절은 여기서 삼킨다(글은 콜백이 고른다). 돌려줌 'sdk' · 'url'.
function kmAuthorizeOrGo(K, url) {
  var p = kmAuthParts(url);
  if (p && K && K.Auth && typeof K.Auth.authorize === 'function') {
    try {
      var r = K.Auth.authorize({ redirectUri: p.redirectUri, state: p.state, scope: 'talk_message' });
      if (r && typeof r.then === 'function') r.then(null, function () {});
      return 'sdk';
    } catch (e) {}
  }
  location.href = url;   // 카카오 동의 화면(아이폰 앱은 사파리가 열린다) → 콜백 페이지 kakao/
  return 'url';
}
// 어린 부서(app.js needsGuardian — 로그인 때 고른 소속)인가 — 보호자 확인 전에는 카카오 SDK 를 받지 않는다(받으면 접속 IP · 기기 정보가 카카오로 간다 · 최종 검토 고침 B privacy-2)
function kmKid(u) {
  try { return typeof needsGuardian === 'function' && !!needsGuardian(u); } catch (e) { return false; }
}
// 「카카오 연결을 준비하고 있어요…」(최종 검토 고침 B front-7) — 「카카오로 연결하기」 뒤 두 번째 판이 뜨기까지(kmStart 왕복 · pray-share.js 받기 · SDK 기다림) 아무 표시가 없지 않게.
//   앱의 공유 토스트(app.js showShareToast · hideShareToast)를 빌린다 — 이 파일은 DOM 에 쓰지 않는다. 판 · 글 · 다른 판으로 넘어가기 전에 걷는다 · 걷지 못해도 20초면 저절로 사라진다.
var KM_WAIT_MSG = '카카오 연결을 준비하고 있어요…';
function kmWait(on) {
  try {
    if (on) { if (typeof showShareToast === 'function') showShareToast(KM_WAIT_MSG, 20000); }
    else if (typeof hideShareToast === 'function') hideShareToast(KM_WAIT_MSG);
  } catch (e) {}
}
// 연결 판 — 꺼짐 · 끊김에서 연다. from(med · settings · nudge)은 판 글을 바꾸지 않는다(들어온 곳만 받아 둔다).
function renderKmPanel(from) {
  var env = kmEnvNow();
  if (!kmKid(typeof loadUser === 'function' ? loadUser() : null)) kmSdkLoad();   // SDK 를 미리 받아 둔다(T22b · 「카카오톡 열기」를 누르는 순간엔 준비돼 있게) — 늘 풀리는 약속이라 기다리지 않는다 · 어린 부서는 받지 않는다(privacy-2 — kmDoStart 가 주소를 받은 뒤에)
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
  kmWait(true);
  var env = kmEnvNow();
  //   서버 주소와 SDK 준비(KM_SDK_WAIT 안 — 넘으면 null)를 함께 기다린 뒤 두 번째 판(T22b) — 카카오톡은 그 판의 「카카오톡 열기」를 누른 손길에서 연다(서버를 기다린 뒤 바로 열면 크롬이 막을 수 있다)
  //   어린 부서는 서버가 동의 주소를 준 뒤에만 SDK 를 기다린다(보호자 판 확인 → 다시 kmStart → 주소 → 그때 · 최종 검토 고침 B privacy-2) — 어른은 그대로 함께
  var startP = api.kmStart(u.user_id, env, guardian === true);
  var both = !kmKid(u) ? Promise.all([startP, kmSdkWait()]) : startP.then(function (d) {
    var s = d && typeof d.url === 'string' ? d.url : '';
    return s.indexOf(KM_AUTH_PREFIX) === 0 ? kmSdkWait().then(function (K) { return [d, K]; }) : [d, null];
  });
  return both.then(function (r) {
    kmWait(false);
    var d = r[0], K = r[1];
    var url = d && typeof d.url === 'string' ? d.url : '';
    if (url.indexOf(KM_AUTH_PREFIX) !== 0) { kmBusy = false; return appAlert(kmEsc(kmErrMsg('retry'))); }
    var pc = env === 'pc';
    var easy = !!K && env !== 'pc' && !!kmAuthParts(url);   // 카카오톡을 약속하는 판은 폰 + SDK 가 있고 서버 주소를 풀 수 있을 때만(T22c — 아니면 kmAuthorizeOrGo 가 서버 주소로 간다 · 카카오 계정 로그인 화면이 나올 수 있다)
    return appConfirm(kmTalkHtml({ env: env, native: env === 'ios-app', pc: pc, noSdk: !easy && env !== 'pc' }, url),
      { title: easy ? '💬 카카오톡에서 동의하기' : '💬 카카오에서 동의하기', okText: easy ? '카카오톡 열기' : '카카오 화면 열기', cancelText: '닫기' })
      .then(function (yes) {
        if (!yes) { kmBusy = false; return; }   // 닫기 — 아무 데도 안 간다 · 바로 다시 누를 수 있다
        setTimeout(function () { kmBusy = false; }, 3000);
        kmAuthorizeOrGo(K, url);   // ⚠️ 누른 그 손길 안(appModal 이 누름 처리에서 바로 풀고 .then 은 곧바로 돈다) — 이 앞에 기다림(await · setTimeout · 서버 부름)을 넣지 말 것
      });
  }, function (e) {
    kmWait(false);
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
