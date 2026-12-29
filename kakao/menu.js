// 🔒 메뉴 권한 확인(2026-12-29 · 설계 docs/superpowers/specs/2026-12-29-app-menu-access-design.md) — kakao/menu.html 의 스크립트.
//   시작한 기기에 남긴 nonce 를 함께 보낸다(남이 보낸 주소로 동의해도 보낸 사람은 권한을 얻지 못한다). 토큰은 이 브라우저에만 남는다.
//   ⚠️ 서버 글자를 그대로 쓰지 않는다 — 고정 표에서만 고른다.
var MNCB_RESULT = {
  ok: "✅ 확인됐어요. 앱으로 돌아가 메뉴를 다시 눌러 주세요",
  "other-device": "시작한 곳과 다른 곳이에요. 앱에서 다시 눌러 주세요",
  expired: "시간이 지났어요. 앱에서 다시 눌러 주세요",
  closed: "아직 열리지 않았어요",
  retry: "확인하지 못했어요. 앱에서 다시 눌러 주세요"
};
function mncbShow(k) {
  if (!Object.prototype.hasOwnProperty.call(MNCB_RESULT, k)) k = "retry";
  document.getElementById("mncb-msg").textContent = MNCB_RESULT[k];
  document.getElementById("mncb-back").hidden = false;
}
function mncbMain() {
  var q = new URLSearchParams(location.search || "");
  var code = q.get("code") || "", state = q.get("state") || "";
  if (location.search) { try { history.replaceState(null, "", location.pathname); } catch (e) {} }
  var nonce = "";
  try { nonce = localStorage.getItem("menu-nonce") || ""; } catch (e) {}
  var S = window.SUPA;
  if (!code || !state || !S || !S.URL) { mncbShow("retry"); return Promise.resolve(); }
  return fetch(S.URL + "/functions/v1/api", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": "Bearer " + S.ANON, "apikey": S.ANON },
    body: JSON.stringify({ action: "menuAuthFinish", code: code, state: state, nonce: nonce })
  }).then(function (res) { return res.json(); }).then(function (d) {
    if (d && d.ok === true) {
      try { localStorage.setItem("menu-device", d.token); localStorage.removeItem("menu-nonce"); } catch (e) { return mncbShow("retry"); }
      return mncbShow("ok");
    }
    mncbShow(d && d.error);
  }).catch(function () { mncbShow("retry"); });
}
document.addEventListener("DOMContentLoaded", mncbMain);
