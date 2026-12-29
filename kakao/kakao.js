// 💬 카톡으로 묵상 받기 — 카카오 동의 뒤 돌아오는 고정 페이지(kakao/index.html)의 스크립트(2026-12-24 · 설계 docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md)
//
// ■ app.js · api.js · 웹폰트를 싣지 않는다. 서버 주소 · 공개 키는 ../js/config.js 의 window.SUPA(개발 · 운영을 주소로 고른다).
// ■ 주소의 code · state · error 를 읽자마자 history.replaceState 로 지운다(새로 고침 · 공유 · 기록에 남지 않게) → 서버 kmFinish 한 번.
// ■ 서버가 돌려준 글자를 그대로 쓰지 않는다 — 결과 코드로 고정 표(KMCB_RESULT · KMCB_BACK)에서 고르고 textContent · setAttribute 로만 넣는다.
// ■ 기기에 남기는 것은 sessionStorage km-cb-result 한 줄({code, env})뿐 — user_id · 토큰 · code · state 는 남기지 않는다.
//   code 없이 다시 열리면(새로 고침 · 뒤로) 남긴 결과(없으면 글 없이)와 돌아가기 단추만 — 서버를 다시 부르지 않는다(code 는 한 번만 쓸 수 있다).
// ⚠️ CSP 가 script-src 'self' 라 인라인 스크립트가 막힌다 — 어두운 모드 한 줄도 여기 맨 위에(cert/ 는 인라인이지만 그 페이지엔 CSP 가 없다).
// ⚠️ preflight [1](node --check)은 이 파일을 보지 않는다 — tests/kakao-memo-callback.test.cjs 가 new vm.Script 로 본다.
// ⚠️ 이 기능을 「알림」이라 부르지 않는다(copy-truth — 시험 ⑥).
// ■ T22b(카카오 SDK 간편로그인): 주소의 error=timeout(SDK 가 10분 동안 code 를 못 받음)은 서버 답(denied)과 상관없이 시간 초과 글 ·
//   아이폰 앱이면 code 를 받은 앱 화면이 그대로 이 페이지로 올 수 있다 — 그때는 「사파리 창」 안내 대신 「앱 화면으로」(kmcbBack 셋째 인자).
(function () { try { if (localStorage.getItem("theme") === "dark") document.documentElement.classList.add("dark"); } catch (e) {} })();

// 결과 코드 → 큰 글씨 한 줄(설계서 「결과 · 오류 → 화면 문구」 콜백 · kmFinish 줄 그대로 — 시험 ③ 이 표와 맞댄다).
//   closed · no-user · exchange · db · 그 밖의 코드는 표에 따로 두지 않는다 — kmcbShow 가 retry 로 바꾼다.
var KMCB_RESULT = {
  wait: "카카오 연결을 마무리하고 있어요…",
  welcome: "✅ 연결됐어요. 방금 카톡 『나와의 채팅』에 확인 메시지를 보냈어요",
  ok: "✅ 연결됐어요. 묵상이 준비된 날 새벽 5시 무렵 『나와의 채팅』으로 와요",
  denied: "카카오에서 동의하지 않으셨어요. 원하시면 앱에서 다시 눌러 주세요",
  expired: "시간이 지났어요. 앱에서 다시 눌러 주세요",
  "bad-state": "시간이 지났어요. 앱에서 다시 눌러 주세요",
  timeout: "카카오 동의를 기다리다 시간이 지났어요. 아직 연결되지 않았다면 앱에서 [카카오로 연결하기]를 다시 눌러 주세요",   // 카카오 SDK 간편로그인 시간 초과(주소 error=timeout · T22b) — 거절이 아니다 · SDK 의 code 묻기는 화면에 남아 다른 길(아이폰 앱 → 사파리)로 연결을 마친 뒤에도 올 수 있어 조건을 붙인다
  "no-consent": "『카카오톡 메시지 전송』에 동의해 주셔야 보내 드릴 수 있어요",
  "linked-elsewhere": "이 카카오 계정은 이미 다른 이름으로 받고 있어요. 그 이름에서 끄신 뒤 다시 해 주세요",
  "not-talk-user": "카카오톡을 쓰는 카카오 계정으로 해 주세요",
  "send-denied": "카카오가 보내기를 막았어요. 교회에 알려 주세요",
  guardian: "보호자(부모님) 확인을 마친 뒤에 쓸 수 있어요",
  "no-key": "준비 중이에요. 잠시 뒤 다시 해 주세요",
  retry: "잠시 뒤 다시 해 주세요",
  slow: "응답이 늦어요. 앱으로 돌아가 ⚙️ 설정에서 연결됐는지 확인해 주세요"   // kmFinish 가 20초 안에 안 옴(화면만 고른다 — 서버 답으로는 고르지 않는다 · 최종 검토 고침 B front-2) · 서버는 이미 연결했을 수도 있어 「안 됐어요」가 아니라 확인하는 곳을 알린다
};
// 시작한 곳(state.env) → 돌아가기 단추(설계서 ③ 표) — 주소는 이 표에서만 고른다.
//   android-tab = 플레이 앱 · 설치 앱에서 시작했는데 크롬 탭에 떨어짐 → app.js routeKakaoCard 꼴의 intent(앱이 없으면 첫 화면 / 로)
var KMCB_BACK = {
  "ios-app": { label: "앱으로 돌아가기", href: "gocheokmemorize://home", note: "이 사파리 창은 닫으셔도 돼요" },
  "android-app": { label: "앱 화면으로", href: "/", note: "" },
  "android-tab": { label: "앱으로 돌아가기", href: "intent://gocheok.onlybible.kr/#Intent;scheme=https;package=kr.onlybible.gocheok;S.browser_fallback_url=https%3A%2F%2Fgocheok.onlybible.kr%2F;end", note: "" },
  web: { label: "앱 화면으로", href: "/", note: "" }
};
//   inApp = 아이폰 앱(Capacitor) 웹뷰 안에서 열림 — SDK 간편로그인 길은 code 를 받은 앱 화면이 그대로 이 페이지로 온다(T22b) · 그때 「사파리 창은 닫으셔도」는 사실이 아니다
function kmcbBack(env, standalone, inApp) {
  if (env === "ios-app") return inApp ? KMCB_BACK.web : KMCB_BACK["ios-app"];
  if (env === "android-app") return standalone ? KMCB_BACK["android-app"] : KMCB_BACK["android-tab"];
  return KMCB_BACK.web;   // kakao · inapp(카톡 안이면 / 에서 promptOpenExternal 이 다시 넘긴다) · ios-home · ios-browser · samsung · android · pc · 모름
}
// code = KMCB_RESULT 의 열쇠(빈 글이면 글을 숨기고 단추만) · 표 밖이면 retry · wait 이면 단추를 숨긴다
function kmcbShow(code, env) {
  var msg = document.getElementById("kmcb-msg"), back = document.getElementById("kmcb-back"), note = document.getElementById("kmcb-note");
  var k = String(code || "");
  if (k && !Object.prototype.hasOwnProperty.call(KMCB_RESULT, k)) k = "retry";
  if (msg) { msg.textContent = k ? KMCB_RESULT[k] : ""; msg.hidden = !k; }
  var standalone = false, inApp = false;
  try { standalone = !!(window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true; } catch (e) {}
  try { inApp = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()); } catch (e) {}   // js/push.js isNativeApp 과 같은 판별(T22b)
  var b = kmcbBack(String(env || ""), standalone, inApp);
  if (back) { back.textContent = b.label; back.setAttribute("href", b.href); back.hidden = k === "wait"; }
  if (note) { note.textContent = b.note; note.hidden = k === "wait" || !b.note; }
}
function kmcbMain() {
  var q = null;
  try { q = new URLSearchParams(location.search || ""); } catch (e) {}
  var code = (q && q.get("code")) || "", state = (q && q.get("state")) || "", error = (q && q.get("error")) || "";
  if (state.indexOf("probe.") === 0) {   // 잠깐 쓰는 시험(2026-12-29 메뉴 권한 계획 Task 1) — 잰 뒤 지운다
    if (location.search) { try { history.replaceState(null, "", location.pathname); } catch (e) {} }
    var started = ""; try { started = localStorage.getItem("probe-nonce") || ""; } catch (e) {}
    var h1 = document.querySelector("h1"); if (h1) h1.textContent = "카카오 돌아오기 시험";
    var pm = document.getElementById("kmcb-msg"), pb = document.getElementById("kmcb-back");
    pm.textContent = started === state.slice(6) ? "✅ 시작한 곳으로 돌아왔어요" : "❌ 다른 곳으로 돌아왔어요"; pm.hidden = false;
    pb.textContent = "앱 화면으로"; pb.setAttribute("href", "/"); pb.hidden = false;
    return Promise.resolve();
  }
  if (state.indexOf("mn.") === 0) { location.replace("menu.html" + location.search); return Promise.resolve(); }   // 🔒 메뉴 권한 확인은 따로 된 페이지에서(이 파일은 기기에 토큰을 남기지 않는다)
  var late = error === "timeout";   //카카오 SDK 가 10분 동안 code 를 못 받았다(T22b) — 서버는 denied 를 주지만 거절이 아니다 · kmFinish 는 env(돌아가기 단추)를 받으려고 그대로 부른다
  if (location.search) { try { history.replaceState(null, "", location.pathname); } catch (e) {} }
  if (!code && !error) {
    var kept = null;
    try { kept = JSON.parse(sessionStorage.getItem("km-cb-result") || "null"); } catch (e) {}
    var kc = kept && typeof kept.code === "string" && kept.code !== "wait" ? kept.code : "";
    kmcbShow(kc, kept && typeof kept.env === "string" ? kept.env : "");
    return Promise.resolve();
  }
  kmcbShow("wait", "");
  var S = window.SUPA;
  if (!S || !S.URL || !S.ANON) { kmcbShow(late ? "timeout" : "retry", ""); return Promise.resolve(); }
  // 시간 한도 20초(최종 검토 고침 B front-2) — 망이 멈춰 fetch 가 안 풀리면 돌아가기 단추 없는 「마무리하고 있어요…」에 갇힌다.
  //   넘으면 요청을 끊고 「응답이 늦어요 …」(+ 단추) · 다시 부르지 않는다(code 는 한 번만 쓸 수 있다 — 실제로 됐는지는 앱 ⚙️ 설정 칸이 알려 준다).
  //   끊지 못하는 옛 브라우저(AbortController 없음)에서 답이 뒤늦게 오면 그 답(사실)으로 바꾼다.
  var ctl = null, slow = false;
  try { ctl = typeof AbortController === "function" ? new AbortController() : null; } catch (e) {}
  var limit = setTimeout(function () {
    slow = true;
    try { if (ctl) ctl.abort(); } catch (e) {}
    kmcbShow(late ? "timeout" : "slow", "");
  }, 20000);
  return fetch(S.URL + "/functions/v1/api", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": "Bearer " + S.ANON, "apikey": S.ANON },
    body: JSON.stringify({ action: "kmFinish", code: code, state: state, error: error }),
    signal: ctl ? ctl.signal : undefined
  }).then(function (res) { return res.json(); }).then(function (d) {
    clearTimeout(limit);
    var r = "retry";
    if (late) r = "timeout";
    else if (d && d.ok === true) r = d.welcome === true ? "welcome" : "ok";
    else if (d && typeof d.error === "string" && Object.prototype.hasOwnProperty.call(KMCB_RESULT, d.error) &&
      ["welcome", "ok", "wait", "slow"].indexOf(d.error) < 0) r = d.error;
    var env = d && typeof d.env === "string" ? d.env : "";
    try { sessionStorage.setItem("km-cb-result", JSON.stringify({ code: r, env: env })); } catch (e) {}
    kmcbShow(r, env);
  }).catch(function () {
    clearTimeout(limit);
    if (!slow) kmcbShow(late ? "timeout" : "retry", "");   // 한도에서 끊은 거절이면 「응답이 늦어요」를 「잠시 뒤 다시」로 덮지 않는다
  });
}
document.addEventListener("DOMContentLoaded", kmcbMain);
