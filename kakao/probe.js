// 잠깐 쓰는 시험(2026-12-29 계획 Task 1) — 잰 뒤 probe.html 과 함께 지운다. 서버를 부르지 않는다.
document.getElementById("go").addEventListener("click", function () {
  var msg = document.getElementById("msg");
  var n = String(Date.now());
  try { localStorage.setItem("probe-nonce", n); } catch (e) { msg.textContent = "이 브라우저는 기기에 저장할 수 없어요"; return; }
  if (!window.Kakao) { msg.textContent = "카카오 SDK 를 못 받았어요"; return; }
  if (!Kakao.isInitialized()) Kakao.init(window.KAKAO_JS_KEY);
  Kakao.Auth.authorize({ redirectUri: location.origin + "/kakao/", state: "probe." + n });
});
