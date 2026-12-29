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

// 정해진 분(교회 어드민이 미리 넣은 분)만 — 요청하는 화면은 없다. 처음 한 번은 확인 번호 + 카카오로 잇는다.
function openMenuGate(key, onOk, retried) {
  var u = loadUser();
  if (!u || !u.user_id) return appAlert("로그인한 뒤에 쓸 수 있어요.");
  return api.menuState(u.user_id, key, menuDevice()).then(function (d) {
    if (d.state === "ok") return onOk();
    if (d.state === "verify") return menuVerify(u, key);
    if (d.state === "other") return appAlert("처음 확인하신 카카오 계정과 달라요. 카카오 계정을 바꾸셨으면 담당자에게 「연결 풀기」를 부탁해 주세요.");
    return appAlert("이 메뉴는 정해진 분만 쓸 수 있어요.");
  }, function (e) {
    if (!retried && e && (e.message === "pin-needed" || e.message === "pin-locked")) return lifeEnter(function () { openMenuGate(key, onOk, true); });
    return menuFail(e);
  });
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
function openTestMenu() {
  var u = loadUser();
  return api.menuTestData(u.user_id, menuDevice()).then(function (d) { return appAlert("✅ " + d.message); }, menuFail);
}
