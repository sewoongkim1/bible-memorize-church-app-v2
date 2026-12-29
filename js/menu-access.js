// 🔒 메뉴 권한(2026-12-29 · 설계 docs/superpowers/specs/2026-12-29-app-menu-access-design.md) — 지연 파일.
//   여기서 막는 것은 편의일 뿐, 막는 것은 서버(menu-access.ts maGuard).
var MENU_ERR = {
  closed: "아직 열리지 않았어요.",
  "no-key": "준비 중이에요. 잠시 뒤 다시 해 주세요.",
};
function menuDevice() { try { return localStorage.getItem("menu-device") || ""; } catch (e) { return ""; } }
function menuNewNonce() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16))).map(function (x) { return x.toString(16).padStart(2, "0"); }).join("");
}
function menuFail(e) { return appAlert(MENU_ERR[(e && e.message) || ""] || "지금은 확인하지 못했어요. 잠시 뒤 다시 눌러 주세요."); }

function openMenuGate(key, onOk) {
  var u = loadUser();
  if (!u || !u.user_id) return appAlert("로그인한 뒤에 쓸 수 있어요.");
  return api.menuState(u.user_id, key, menuDevice()).then(function (d) {
    if (d.state === "ok") return onOk();
    if (d.state === "pending") return appAlert("권한 요청을 보냈어요. 담당자가 확인하면 쓸 수 있어요.");
    if (d.state === "rejected") return appAlert("이 메뉴는 정해진 분만 쓸 수 있어요.");
    if (d.state === "verify") return menuVerify(u, key);
    return menuAsk(u, key);
  }, menuFail);
}
// ⚠️ 카카오톡은 「누른 그 손길」 안에서만 열린다 — 주소와 SDK 를 먼저 받아 두고, 판을 누른 뒤에는 기다림 없이 연다(js/kakao-memo.js 와 같은 까닭).
function menuVerify(u, key) {
  var nonce = menuNewNonce();
  try { localStorage.setItem("menu-nonce", nonce); } catch (e) { return appAlert("이 브라우저에서는 확인할 수 없어요."); }
  return api.menuAuthStart(u.user_id, key, nonce).then(function (d) {
    return menuSdk().then(function (K) {
      return appConfirm("정해진 분만 쓰는 메뉴예요. 카카오로 본인 확인을 해 주세요.", { title: "🔒 카카오 확인", okText: "카카오로 확인", cancelText: "닫기" })
        .then(function (yes) { if (yes) menuGo(K, d.url); });
    });
  }, menuFail);
}
// SDK 는 js/pray-share.js 한 곳에서만 싣는다. 못 받으면 서버 주소로 간다.
function menuSdk() {
  return loadLazyJs("prayShare").then(function () { return pshKakaoLoad(); }).catch(function () { return null; });
}
function menuGo(K, url) {
  var q = null;
  try { q = new URL(url).searchParams; } catch (e) {}
  if (K && K.Auth && q) {
    try {
      var r = K.Auth.authorize({ redirectUri: q.get("redirect_uri"), state: q.get("state") });
      if (r && r.then) r.then(null, function () {});
      return;
    } catch (e) {}
  }
  location.href = url;
}
function menuAsk(u, key) {
  return appConfirm("이 메뉴는 정해진 분만 쓸 수 있어요. 쓰셔야 하면 담당자에게 요청해 주세요.", { title: "🔒 권한 없음", okText: "권한 요청", cancelText: "닫기" })
    .then(function (yes) {
      if (!yes) return;
      return api.menuRequest(u.user_id, key, menuDevice()).then(function () {
        return appAlert("권한 요청을 보냈어요. 담당자가 확인하면 쓸 수 있어요.");
      }, function (e) {
        if (e && (e.message === "pin-needed" || e.message === "pin-locked")) return lifeEnter(function () { menuAsk(u, key); });
        return menuFail(e);
      });
    });
}
function openTestMenu() {
  var u = loadUser();
  return api.menuTestData(u.user_id, menuDevice()).then(function (d) { return appAlert("✅ " + d.message); }, menuFail);
}
