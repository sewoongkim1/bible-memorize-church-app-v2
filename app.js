// ============================================================
// 성경 암송 — 회원 버전(교구/교회학교 식별) app.js
// ============================================================
// 익명 버전과 동일한 암송 로직 + 진입(식별)·본인 기록 요약·서버 백업 추가
// ------------------------------------------------------------

// 이 파일의 빌드 번호 — index.html의 app.js?v= 와 반드시 같아야 한다.
// (tools/bump.py가 둘을 함께 올린다)
const APP_BUILD = "20270102b";

// 배포 직후 CDN이 아직 옛 app.js를 내보내면, 브라우저는 그 옛 내용을 '새 주소'
// 아래 캐시해 버린다. 주소가 다시 바뀌기 전까지(최대 10분) 옛 화면이 남는 이유다.
// index.html이 부른 번호와 실제 실행되는 번호가 다르면 캐시를 갱신해 다시 받는다.
(function ensureFreshBuild() {
  try {
    // 처음 주소(알림 누름 표식 from=push 와 # 뒤는 뺀다) — 새로 받은 뒤 **이 주소로** 다시 연다. 알림·딥링크 주소(?duty=1 · ?edu= · ?v=)는 앱이 읽는 순간
    //   주소에서 지우므로, 그 뒤에 온 location.reload() 는 갈 곳을 잃고 첫 화면으로 떨어졌다(배포 직후 몇 분 · 다시 받기가 첫 그리기보다 늦을 때 — 검토 반영 2026-10-07).
    let first = "";
    try {
      const u0 = new URL(location.href);
      if (u0.searchParams.get("from") === "push") u0.searchParams.delete("from");   // 앱이 이미 읽어 센 표식을 다시 싣지 않게(아직 안 읽었으면 아래에서 그대로 reload)
      u0.hash = "";
      first = u0.toString();
    } catch (_) {}
    const el = document.querySelector('script[src*="app.js"]');
    const m = el && el.src.match(/[?&]v=([^&"']+)/);
    const want = m ? m[1] : null;
    if (!want || want === APP_BUILD) return;
    if (sessionStorage.getItem("build-fix") === want) return;   // 한 세션에 한 번만
    sessionStorage.setItem("build-fix", want);
    // cache: "reload" — 네트워크에서 받아 HTTP 캐시의 내용까지 갈아 끼운다
    Promise.all([
      fetch("app.js?v=" + want, { cache: "reload" }),
      fetch("style.css?v=" + want, { cache: "reload" }).catch(function () {}),
    ])
      .then(function () {
        return window.caches
          ? caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); })
          : null;
      })
      .then(function () {
        // ① 앱이 알림 표식(from=push)을 **아직 안 읽었으면**(주소에 남아 있다) 그대로 다시 받는다 — 새로 뜬 실행이 한 번 센다. 표식 없는 처음 주소로 갈아 끼우면
        //    그 알림 누름이 한 번도 안 세어진다(다시 받기가 첫 그리기보다 먼저 끝나는 것이 배포 직후의 보통 차례다 — 고침 검토 반영 2026-10-07).
        // ② 주소가 그대로면 reload · 앱이 그사이 주소를 정리했으면(읽고 지웠다) 처음 주소로(같은 주소로 replace 하면 # 만 있는 주소에서 다시 받지 않는 브라우저가 있다)
        var unread = false;
        try { unread = new URL(location.href).searchParams.get("from") === "push"; } catch (_) {}
        if (!unread && first && first !== location.href.split("#")[0]) location.replace(first); else location.reload();
      })
      .catch(function () {});
  } catch (_) {}
})();

// ── 화면 오류 모으기 (여기부터) ── 2026-10-12 · 문 닫힌 채 · docs/notes/client-errors.md
//   성도님 기기에서 난 JS 오류(error · unhandledrejection)를 api clientError 로 보낸다 → 표 client_errors(supabase/client_errors.sql).
//   ⚠️ 문: app_config errorLogOn 이 true 하나일 때만(CERR_OPEN_KEY 캐시 — 못 받았으면 닫힘). 서버도 같은 문으로 다시 막는다.
//   ⚠️ 보내는 것은 여섯 칸뿐이다 — 판 · 껍데기(web/play/ios) · 화면(오류가 난 render 함수 이름) · 오류 첫 줄 200자(번호·주소의 ? 뒤·전자우편·긴 숫자를 지움) ·
//      파일:줄(우리 파일만) · 브라우저 계열. user_id·이름·소속·전체 스택·주소의 ? 뒤·UA 원문·기기 토큰은 싣지 않는다
//      (supaCall 을 안 쓰는 까닭 — 그것은 기기 토큰을 붙인다). 칸을 더하려면 개인정보 안내(privacy/ · renderPrivacyInfo · renderHelp)부터 —
//      tests/client-errors.test.cjs 가 보내는 칸 이름과 개인 값이 안 실리는지를 글자로 본다.
//   ⚠️ 이 덩어리가 오류를 내면 안 된다 — 전부 try/catch · 보내기 실패는 조용히 · 한 기기에서 같은 오류는 하루 한 번 · 한 번 열 때 다섯 건까지.
//   파일 맨 위에 두는 까닭: app.js 가 위에서부터 도는 동안 난 오류도 받으려고(아래쪽 함수는 typeof 로만 부른다).
var CERR_OPEN_KEY = "errlog-open", CERR_SENT_KEY = "errlog-sent", CERR_MAX_PER_LOAD = 5;
var _cerrN = 0, _cerrBusy = false, _cerrSeen = {};
function cerrOpenCached() { try { return localStorage.getItem(CERR_OPEN_KEY) === "1"; } catch (e) { return false; } }
function refreshErrLogOpen() {
  try {
    if (!window.api || !api.getConfig) return;
    api.getConfig("errorLogOn").then(function (d) { try { localStorage.setItem(CERR_OPEN_KEY, d && d.value === true ? "1" : "0"); } catch (e) {} }).catch(function () {});
  } catch (e) {}
}
// 서버 supabase/functions/api/client-errors.ts 의 cerrScrub 과 **같은 글자**여야 한다(두 번째 그물) — 시험이 맞대 본다.
function cerrScrub(v) {
  var s = typeof v === "string" ? v : v == null ? "" : String(v);
  s = s.split(/\r?\n/)[0] || "";
  s = s.replace(/[\u0000-\u001f\u007f]/g, " ");
  s = s.replace(/\b[a-z][a-z0-9+.-]*:\/\/[^\s'"<>()]+/gi, function (u) { return u.split(/[?#]/)[0]; });
  s = s.replace(/[?#][^\s'"<>()]*=[^\s'"<>()]*/g, "");
  s = s.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "<id>");
  s = s.replace(/[^\s@'"<>()]+@[^\s@'"<>()]+\.[a-z]{2,}/gi, "<email>");
  s = s.replace(/\d[\d\s-]{3,}\d/g, "<n>");
  s = s.replace(/\s+/g, " ").trim();
  return s.slice(0, 200);
}
// 통신이 끊긴 것 · 남의 스크립트(교차 출처 — 내용이 비어 온다) · 브라우저 경고는 화면 고장이 아니다 — 안 보낸다.
var CERR_SKIP = /^(?:\(promise\) )?(?:Uncaught )?(?:TypeError: )?(?:Failed to fetch|Load failed|NetworkError when attempting to fetch resource\.?|cancell?ed|The network connection was lost\.?|Script error\.?|AbortError\b.*|.*ResizeObserver loop.*)$/i;
// 주소 → 「우리 파일 경로:줄:칸」(? 뒤를 뗀다) · 남의 주소(확장 프로그램·다른 사이트)는 "other" · 모르면 "".
function cerrSrc(url, line, col) {
  try {
    if (!url) return "";
    var u = new URL(String(url), location.href);
    if (u.origin !== location.origin) return "other";
    var p = u.pathname.replace(/^\/+/, "") || "index.html";
    return (p + (line ? ":" + line + (col ? ":" + col : "") : "")).slice(0, 80);
  } catch (e) { return ""; }
}
// 스택 → 첫 자리(파일:줄:칸)와 그 안에서 처음 만나는 render 함수 이름(= 화면). 스택 자체는 보내지 않는다.
function cerrFromStack(stack) {
  var out = { src: "", screen: "" };
  try {
    var s = String(stack || "");
    var m = /((?:https?|file):\/\/[^\s()]+?):(\d+):(\d+)/.exec(s);
    if (m) out.src = cerrSrc(m[1], m[2], m[3]);
    var r = /\b(render[A-Z][A-Za-z]{0,33})\b/.exec(s);
    if (r) out.screen = r[1];
  } catch (e) {}
  return out;
}
// 브라우저 계열만(「android-samsung」 꼴) — UA 원문은 보내지 않는다.
function cerrBrowser() {
  try {
    var ua = String((navigator && navigator.userAgent) || "");
    var os = /Android/i.test(ua) ? "android" : /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? "ios"
      : /Windows/i.test(ua) ? "windows" : /Mac OS X/i.test(ua) ? "mac" : "other";
    var fam = /SamsungBrowser/i.test(ua) ? "samsung" : /KAKAOTALK/i.test(ua) ? "kakaotalk" : /NAVER/.test(ua) ? "naver" : /Edg(?:e|A|iOS)?\//.test(ua) ? "edge"
      : /Firefox|FxiOS/.test(ua) ? "firefox" : /CriOS|Chrome\//.test(ua) ? "chrome" : /Safari/.test(ua) ? "safari" : "other";
    return os + "-" + fam;
  } catch (e) { return "other-other"; }
}
// 껍데기 — 이미 있는 판정을 쓴다(isNativeApp: js/push.js · openedByPlayApp: 이 파일 아래쪽 — 아직 안 읽혔으면 web).
function cerrShell() {
  try { if (typeof isNativeApp === "function" && isNativeApp()) return "ios"; } catch (e) {}
  try { if (typeof openedByPlayApp === "function" && openedByPlayApp()) return "play"; } catch (e) {}
  return "web";
}
// 한국 날짜(YYYY-MM-DD) — 「하루 한 번」을 세는 데만 쓴다(표의 날짜는 서버가 제 시계로 적는다).
function cerrDay() { try { return new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10); } catch (e) { return ""; } }
// 이 기기에서 오늘 이미 보낸 오류인가 — 아니면 적어 두고 false. 저장소를 못 쓰면 이번 실행 안에서만 센다.
function cerrAlreadySent(sig) {
  if (_cerrSeen[sig]) return true;
  _cerrSeen[sig] = 1;
  try {
    var day = cerrDay(), o = null;
    try { o = JSON.parse(localStorage.getItem(CERR_SENT_KEY) || "null"); } catch (e) { o = null; }
    if (!o || o.d !== day || !Array.isArray(o.s)) o = { d: day, s: [] };
    if (o.s.indexOf(sig) >= 0) return true;
    o.s.push(sig);
    if (o.s.length > 30) o.s = o.s.slice(-30);
    localStorage.setItem(CERR_SENT_KEY, JSON.stringify(o));
  } catch (e) {}
  return false;
}
// 한 건 보내기 — 받는 것은 { msg, src, screen } 셋뿐이다(나머지 셋은 여기서 붙인다).
function cerrReport(e) {
  if (_cerrBusy) return;
  _cerrBusy = true;
  try {
    if (!cerrOpenCached() || _cerrN >= CERR_MAX_PER_LOAD) return;
    var msg = cerrScrub(e && e.msg);
    if (!msg || msg === "(promise)" || CERR_SKIP.test(msg)) return;
    var src = String((e && e.src) || "").slice(0, 80);
    if (src === "other") return;   // 남의 스크립트(확장 프로그램 등)가 낸 오류 — 우리 화면 고장이 아니다
    var screen = /^[A-Za-z]{1,40}$/.test((e && e.screen) || "") ? e.screen : "";
    var body = { action: "clientError", build: APP_BUILD, shell: cerrShell(), screen: screen, msg: msg, src: src, browser: cerrBrowser() };
    if (cerrAlreadySent([body.build, body.screen, body.msg, body.src].join("|"))) return;
    _cerrN++;
    var S = window.SUPA;
    if (!S || !S.URL || !S.ANON || typeof fetch !== "function") return;
    fetch(S.URL + "/functions/v1/api", {
      method: "POST", keepalive: true,
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + S.ANON, "apikey": S.ANON },
      body: JSON.stringify(body),
    }).catch(function () {});
  } catch (x) {
  } finally { _cerrBusy = false; }
}
try {
  window.addEventListener("error", function (ev) {
    try {
      if (!ev || !ev.message) return;   // 그림·스크립트를 못 받은 자원 오류는 message 가 없다(지연 받기 실패는 화면이 따로 알린다)
      var st = cerrFromStack(ev.error && ev.error.stack);
      cerrReport({ msg: ev.message, src: cerrSrc(ev.filename, ev.lineno, ev.colno) || st.src, screen: st.screen });
    } catch (x) {}
  });
  window.addEventListener("unhandledrejection", function (ev) {
    try {
      var r = ev && ev.reason, st = cerrFromStack(r && r.stack);
      var m = r && typeof r === "object" ? (r.name && r.message ? r.name + ": " + r.message : r.message || "") : r;
      cerrReport({ msg: "(promise) " + cerrScrub(m), src: st.src, screen: st.screen });
    } catch (x) {}
  });
  setTimeout(refreshErrLogOpen, 4000);   // 첫 그리기를 방해하지 않게 늦게 — 받은 값은 그다음 오류(또는 다음 실행)부터 쓴다
} catch (x) {}
// ── 화면 오류 모으기 (여기까지) ──

// ── 필요할 때 받는 화면 코드(2026-10-12 · 첫 실행을 가볍게) ──────────────
//   🎓 교육(js/edu.js · 47KB)·🙋 봉사 당번(js/duty.js · 90KB)은 문이 닫혀 🧪 시험 참여자만 쓴다 — index.html 이 처음부터
//   받지 않고, ① 첫 화면에 그 단추가 보이면 한가할 때(lazyJsSoon) ② 단추를 누르면 ③ 알림 주소(?edu= · ?duty=1)로 들어오면 받는다.
//   🙏 기도문 화면(js/prayer.js · 35KB)·✍️ 필사 신청(js/pilsa.js · 31KB)은 app.js 에서 떼어 냈다(2026-10-12) — 단추를 누를 때(openPrayerBook·openPilsaApply)·위젯 ?w=prayer 로 받는다.
//   🤝 사역신청·🗂️ 사역 이력 확인(js/ministry.js · 86KB)도 떼어 냈다(2026-10-12 2단계) — 단추를 누를 때(openMinistry·openMinistryHistory). 문(ministryVisible)은 app.js 에.
//   ⚠️ 새로 지연으로 둘 모듈을 더하기 전에 docs/notes/lazy-load.md — 첫 화면이 동기로 부르는 것(문 판단·딥링크 읽기)이 그 파일에 있으면 안 된다.
//   판 태그는 새로 만들지 않는다 — index.html 이 app.js 를 부른 ?v= 를 그대로 붙인다(bump.py 가 모든 태그를 같은 값으로 올린다 · 없으면 APP_BUILD).
var LAZY_JS = {
  edu: { src: "js/edu.js", fn: "renderEduList" }, duty: { src: "js/duty.js", fn: "renderDutyList" },
  prayer: { src: "js/prayer.js", fn: "renderPrayerBook" },   // 🙏 가정 축복 기도문 화면(2026-10-12 · 첫 화면 단추는 모두에게 보이니 미리 받지 않고 누를 때)
  pilsa: { src: "js/pilsa.js", fn: "renderPilsaApply" },     // ✍️ 성경필사 노트 신청(2026-10-12 · 「더 보기」 안 · 확인 번호 문을 묻는 동안 받는다)
  ministry: { src: "js/ministry.js", fn: "renderMinistry" },  // 🤝 사역신청 · 🗂️ 사역 이력 확인(2026-10-12 · 한 파일 · 신청 기간엔 모두에게 보이니 미리 받지 않고 확인 번호 문을 묻는 동안)
  navi: { src: "js/navi.js", fn: "renderNaviHome" },          // 📚 네비게이토 성경암송(2026-10-13 · 문 naviVisible 은 이 파일에 · 열면 모두에게 보이니 미리 받지 않고 누를 때)
  prayShare: { src: "js/pray-share.js", fn: "openPrayShare" },   // 📤 기도문 보내기(2026-11-04 · 기도문 화면의 단추를 누를 때 — js/prayer.js 안에서 부른다)
  menuAccess: { src: "js/menu-access.js", fn: "openMenuGate" },   // 🔒 권한 메뉴(2026-12-29 · 누를 때만)
  welcome: { src: "js/welcome-card.js", fn: "openWelcome" },   // 🌱 새가족 환영카드(2026-12-29 · 누를 때만)
  nfCard: { src: "js/nf-card.js", fn: "openNfCard" },   // 📇 새가족 카드 입력(2026-12-31 · 누를 때만)
  nfCheck: { src: "js/nf-check.js", fn: "openNfCheck" },   // ✅ 새가족 교육현황(2026-12-29 · 누를 때만)
  nfInvite: { src: "js/nf-invite.js", fn: "openNfInvite" },   // 💌 새가족 등록식(2026-12-29 · 누를 때만)
  scAgent: { src: "js/sc-agent.js", fn: "scAgentAsk" },     // 💬 내게 주시는 말씀 에이전트(2026-11-20 · 문 scAgentVisible 은 이 파일에 · 질문을 누를 때 받는다 — 미리 받지 않는다)
  ministryView: { src: "js/ministry-view.js", fn: "renderMinistryView" },   // 📋 2027년 사역신청 현황(2026-11-30 · 문 ministryViewVisible 은 app.js · 단추를 누를 때 받는다 — 문이 닫혔으면 받지 않는다)
  offeringConsent: { src: "js/offering-consent.js", fn: "openOfferingConsent" },   // 📝 헌금내역조회동의서(2026-12-11 · 문 ocVisibleCached 는 app.js · 명단에 든 소수만 보는 단추라 미리 받지 않고 확인 번호 문을 묻는 동안 받는다)
  relay: { src: "js/relay.js", fn: "renderRelayHome" },   // ✍️ 릴레이 성경쓰기(2026-12-02 · 문 relayVisible 은 app.js · 첫 화면 단추가 보이면 한가할 때 · 누를 때 · 초대 링크로 들어왔을 때 받는다)
  people: { src: "js/bible-people.js", fn: "renderPeopleHome" },   // 🧑‍🤝‍🧑 성경 인물 찾기(2026-12-22 · 문 peopleVisible 은 app.js · 시험 참여자만 · 서버를 안 부른다 — 누를 때 받는다)
  prayTopics: { src: "js/pray-topics.js", fn: "renderPtHome" },   // 📿 나의 기도제목 2027(2026-12-21 · 문 ptVisible 은 app.js · 첫 화면 「매일 기도-묵상」의 단추를 누를 때 — 확인 번호 문을 묻는 동안 받는다 · 미리 받지 않는다)
  kakaoMemo: { src: "js/kakao-memo.js", fn: "renderKmPanel" },   // 💬 카톡으로 묵상 받기(2026-12-24 · 문 · 상태 · 자리 셋은 app.js — 이 파일은 연결 판 · 끄기 판만 · kmOpen 이 받은 뒤 연다)
};
var _lazyJsP = {};
function lazyJsTag() {
  try {
    const el = document.querySelector('script[src*="app.js"]');
    const m = el && el.src.match(/[?&]v=([^&"']+)/);
    if (m) return m[1];
  } catch (_) {}
  return APP_BUILD;
}
// 받아서 실행이 끝나면 풀린다 · 같은 파일을 두 번 받지 않는다 · 실패하면 잊어서 다음에 다시 받는다(부르는 쪽은 typeof 로 함수가 생겼는지 본다).
function loadLazyJs(name) {
  const m = LAZY_JS[name];
  if (!m) return Promise.reject(new Error("lazy-js " + name));
  if (typeof window[m.fn] === "function") return Promise.resolve();   // 이미 실려 있다(옛 판 화면·시험 도구)
  if (_lazyJsP[name]) return _lazyJsP[name];
  _lazyJsP[name] = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = m.src + "?v=" + lazyJsTag();
    s.onload = () => resolve();
    s.onerror = () => { delete _lazyJsP[name]; try { s.remove(); } catch (_) {} reject(new Error("lazy-js " + name)); };
    document.head.appendChild(s);
  });
  return _lazyJsP[name];
}
// 받은 뒤(실패해도) fn — 이미 실려 있으면 기다리지 않고 그 자리에서 부른다(받아 둔 뒤의 단추 누름은 전과 똑같다).
function withLazyJs(name, fn) {
  const m = LAZY_JS[name];
  if (m && typeof window[m.fn] === "function") { fn(); return; }
  loadLazyJs(name).catch(() => {}).then(fn);
}
// 단추가 보였을 때 미리 받아 둔다(누를 때 기다림이 없게) — 첫 그리기를 방해하지 않게 한가할 때.
function lazyJsSoon(name) {
  const go = () => { loadLazyJs(name).catch(() => {}); };
  try { if (window.requestIdleCallback) { requestIdleCallback(go, { timeout: 3000 }); return; } } catch (_) {}
  setTimeout(go, 1200);
}
// 알림 주소로 들어온 실행 — 첫 화면을 그리기 전에(routeAfterLoad 가 eduTakeDeepLink·dutyTakeDeepLink 를 동기로 부른다) 받아 둔다.
//   말씀 받기(getVerses)와 함께 받으므로 보통은 더 기다리지 않는다. 10초가 넘으면 기다리지 않는다(그때는 파일이 안 실렸을 때와 같이 평소 길).
//   읽는 규칙은 eduTakeDeepLink(/[?&]edu=/)·dutyDeepLink(「duty=1」 한 칸)와 같다.
function lazyJsForUrl(href) {
  const s = String(href == null ? "" : href), q = s.indexOf("?");
  const qs = q < 0 ? "" : s.slice(q).split("#")[0], need = [];
  if (/[?&]edu=/.test(qs)) need.push("edu");
  if (/[?&]duty=1(?:&|$)/.test(qs)) need.push("duty");
  if (/[?&]w=prayer(?:&|$)/.test(qs)) need.push("prayer");   // 위젯(?w=prayer) — getWidgetTarget 과 같은 값
  if (!need.length) return null;
  return Promise.race([
    Promise.all(need.map((n) => loadLazyJs(n).catch(() => {}))),
    new Promise((r) => setTimeout(r, 10000)),
  ]);
}
var _lazyDeepP = null;
try { _lazyDeepP = lazyJsForUrl(location.search); } catch (_) {}
// 들어오는 길이 여럿인 화면 — 길마다 같은 말을 쓰지 않게 한 곳에(함수 이름 renderPrayerBook·renderPilsaApply 는 그 파일에 그대로 있다).
//   받기에 실패하면(통신) 말없이 아무 일도 안 일어나는 대신 까닭을 알린다(교육·당번 단추와 같은 말).
function openPrayerBook(idx) {
  withLazyJs("prayer", () => {
    if (typeof renderPrayerBook === "function") renderPrayerBook(idx);
    else appAlert("기도문 화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요.");
  });
}
function openPilsaApply() {
  withLazyJs("pilsa", () => {   // pilsaLoaded 는 js/pilsa.js 의 것 — 함수가 있을 때만 만진다(들어올 때마다 서버에서 지금 상태)
    if (typeof renderPilsaApply === "function") { pilsaLoaded = false; renderPilsaApply(); }
    else appAlert("필사 노트 신청 화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요.");
  });
}
// minLoaded·mhLoaded 는 js/ministry.js 의 것 — 함수가 있을 때만 만진다(들어올 때마다 서버에서 지금 상태). 두 화면은 한 파일이다.
function openMinistry() {
  withLazyJs("ministry", () => {
    if (typeof renderMinistry === "function") { minLoaded = false; renderMinistry(); }
    else appAlert("사역 신청 화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요.");
  });
}
// 2026-12-28 친구: 첫 화면 「25~26년 사역확인」 단추를 뺐다(모두에게). 화면 코드는 그대로 — true 로 되돌리면 다시 보인다.
const MH_BUTTON = false;
function openMinistryHistory() {
  withLazyJs("ministry", () => {
    if (typeof renderMinistryHistory === "function") { mhLoaded = false; renderMinistryHistory(); }
    else appAlert("사역 이력 화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요.");
  });
}
// 📚 네비게이토 성경암송(2026-10-13) — 들어오는 길은 첫 화면 「암송 과정」 단추 하나다(알림·딥링크·위젯 없음).
//   그 파일 안의 화면끼리(묶음 → 구절 → 3단계)는 그 파일이 스스로 오간다.
function openNavi() {
  withLazyJs("navi", () => {
    if (typeof renderNaviHome === "function") renderNaviHome();
    else appAlert("주제별 성경암송 화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요.");
  });
}

// 말씀 데이터: 정적 verses.json 1순위, 실패 시 시트 API 폴백
const DATA_URL = "verses.json";
const API_URL = "https://script.google.com/macros/s/AKfycbzO4GDAy0hJBbZ-L3hVuZQI4cqnjiZdy2afUujnxmmAr8NAh1lJURhrfT37PaFanPR4PA/exec";

// v2: 데이터 저장/조회는 Supabase API 미들웨어(js/api.js의 window.api)로 처리.
// (아래 플래그는 동기화 상태 UI 분기용 — v2는 항상 서버를 사용)
const POST_URL = true;

// 식별 항목 (summer-bible 등록 화면과 동일)
const GU_LIST = ["믿음", "소망", "사랑", "섬김", "은혜", "화평", "기쁨", "새가족"];
const BU_LIST = ["사랑부", "영아부", "유아부", "유치부", "유년부", "초등부", "중등부", "고등부", "청년부"];

let verses = []; // 화면에 쓰는 구절 데이터

// 화면 전환 시 보이는 로딩 표시 (로고 + "불러오는 중...")
const LOADING_HTML = `
  <div class="app-loading">
    <img class="al-logo" src="img/logo-gocheok.png" alt="" />
    <div class="al-text">불러오는 중...</div>
  </div>`;

// 스플래시 제거 — 광고 효과를 위해 시작 후 최소 이만큼은 유지한 뒤 사라진다.
// (여는 사람 입장에서는 기다림이므로 짧을수록 좋다. index.html의 안전장치보다는 짧아야 한다)
const SPLASH_MIN_MS = 2000;
function dismissSplash() {
  const s = document.getElementById("splash");
  if (!s) return;
  const start = window.__splashStart || Date.now();
  const wait = Math.max(0, SPLASH_MIN_MS - (Date.now() - start));
  setTimeout(() => {
    s.classList.add("hide");
    setTimeout(() => { if (s.parentNode) s.parentNode.removeChild(s); }, 450);
  }, wait);
}

// ------------------------------------------------------------
// 데이터 로드 → 사용자 유무에 따라 진입/요약으로 분기
// ------------------------------------------------------------
async function loadVerses() {
  const appEl = document.getElementById("app");
  appEl.innerHTML = LOADING_HTML;

  // 1) DB(관리자 편집 반영) 우선
  try {
    if (window.api && api.getVerses) {
      const introP = loadIntroSlides(); // 인트로 슬라이드도 병렬 로드(첫 화면/미리보기 전에 준비)
      const d = await api.getVerses();
      await introP;
      if (d && d.ok && d.verses && d.verses.length) {
        verses = d.verses;
        if (_lazyDeepP) await _lazyDeepP;   // 알림 주소(?edu= · ?duty=1)로 왔으면 그 화면 코드가 실린 뒤에(위 「필요할 때 받는 화면 코드」)
        dismissSplash();
        routeAfterLoad();
        return;
      }
    }
  } catch (e) { /* DB 실패 → 아래 정적 폴백 */ }

  // 2) 폴백: 정적 verses.json (→ 구 API)
  for (const url of [DATA_URL, API_URL]) {
    try {
      const res = await fetch(url, { cache: "no-cache" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      if (!data.verses || !data.verses.length) throw new Error("데이터 없음");

      verses = data.verses;
      if (_lazyDeepP) await _lazyDeepP;
      dismissSplash();
      routeAfterLoad();
      return;
    } catch (err) {
      if (url === API_URL) {
        dismissSplash();
        appEl.innerHTML = `<p class="error" style="text-align:center;padding:40px">연결 실패: ${err.message}</p>`;
      }
    }
  }
}

// 사용자 정보가 있으면 (서버 기록 동기화 후) 본인 기록 요약, 없으면 진입 화면
function routeAfterLoad() {
  // 푸시 알림을 눌러 들어온 표시(?from=push)를 함수 맨 앞에서 읽는다.
  // ⚠️ 아래로 내리지 말 것 — 이 함수의 갈래(딥링크 ?v=·미리보기 ?preview=·위젯 ?w=·
  //    어드민 진입 ?passages=/?psalm= 등)는 저마다 자리에서 곧장 return 한다.
  //    이 줄이 그 갈래들보다 아래에 있으면 그 길로 들어온 클릭은 기록되지 않는다
  //    (?v=1&from=push 처럼 딥링크와 겹치는 경우가 실제로 그랬다). readPushMark 는
  //    from 파라미터만 지우고 v·lang 등 나머지는 그대로 두므로 먼저 불러도 안전하다.
  readPushMark();
  relayTakeInvite();   // ✍️ 초대 링크 ?relay=코드 — 아래 미리보기 갈래들이 주소의 ? 뒤를 통째로 지우므로 그보다 먼저(relayTakeInvite 위 주석)
  readHomePreviewParam();   // ?home=old · ?home=b · ?home=off(· 롤백 뒤 ?home=a) — 이 기기에만(HOME_LAYOUT 위 주석)
  readAlbumPreviewParam();  // ?album=a · ?album=off — 나의 말씀 앨범 A안 미리보기(ALBUM_LAYOUT 위 주석)
  readMemoPreviewParam();   // ?memo=a|b|c · ?memo=off — 암송 화면 시안 미리보기(MEMO_KEY 위 주석)
  _peoplePreview = getPeoplePreview();
  _naviPreview = getNaviPreview();   // ?navi=1 — 아래 passages·psalm 미리보기가 주소의 ? 뒤를 통째로 지우므로 그보다 먼저
  _scAgentPreview = getScAgentPreview();   // ?scagent=1 — 💬 에이전트 미리보기(이 기기만 · 아래 passages·psalm 미리보기가 주소를 지우므로 그보다 먼저)
  _passagesPreview = getPassagesPreview();
  _psalmPreview = getPsalmPreview();
  _songPreview = getSongPreview();
  refreshPassagesPublic();
  refreshPsalmPublic();
  refreshNaviOpen();
  refreshScAgent();   // 💬 에이전트 문(app_config scAgent) — 질문할 때 본다(첫 화면은 그대로라 다시 그리지 않는다)
  refreshMinistryView();   // 📋 2027년 사역신청 현황 문(app_config ministryView2027) — 다음에 첫 화면을 그릴 때 단추가 선다
  refreshRelayOpen();   // ✍️ 릴레이 성경쓰기 문(app_config relayOpen) — 다음에 첫 화면을 그릴 때 단추가 선다 · 받은 뒤 담긴 초대 코드가 있으면 연다
  refreshPtOpen();   // 📿 나의 기도제목 2027 문(app_config prayerTopicsOpen) — 다음에 첫 화면을 그릴 때 단추가 선다(refreshRelayOpen 바로 뒤 — tests/relay-front.test.cjs 가 붙어 있는 줄을 본다)
  refreshEduOpen();
  refreshDutyOpen();
  refreshMenuList();
  refreshSongPublic();
  refreshCardSeasons();   // 💌 카드 기간(수험생 철 · 성탄 · 새해 — 교회 어드민) — 첫 화면 · 설명서 · 옛 판이 둔 값을 본다
  refreshMinistryPeriod();
  refreshEventOpen();
  refreshKakaoMemoOpen();   // 💬 카톡으로 묵상 받기 문(app_config kakaoMemoOpen) — 맨 끝(relay-front · pt-front 의 붙은 줄 검사를 건드리지 않게) · 바뀌면 첫 화면을 다시 그린다
  // 어드민 테스트 진입(?passages=1): 홈을 거치지 않고 곧바로 핵심 암송 목록으로.
  if (_passagesPreview) { renderPassageList(); return; }
  // 어드민 미리보기(?psalm=1): 시편 말씀 액자 화면으로 곧바로 진입.
  if (_psalmPreview) { renderPsalmHome(); return; }
  // 이벤트 플랫폼 — 회차 딥링크(?ev=<회차id>). 로비 QR·주보가 목록을 거치지 않고
  //  그 회차로 곧장 간다(회차가 겹치면 목록으로 떨어뜨리면 안 되기 때문).
  //  ⚠️ 성도님 첫 화면에는 아직 단추가 없다 — 노출은 「열린 회차가 있는가」가 정한다.
  //     여는 날: renderSummary 의 「함께」 묶음에 한 줄을 더하면 된다.
  const _evDeep = (typeof getEvtDeepLink === "function") ? getEvtDeepLink() : null;
  if (_evDeep) {
    if (loadUser()) renderEventList(_evDeep); else renderEntryScreen();
    return;
  }
  // 🎓 교육 알림 딥링크(?edu=<강좌 id> · 4단계 2026-10-05) — 확정·개강 전날 알림을 누르면 그 강좌 자세히로.
  //   로그인 안 했으면 평소 길(아래 · 로그인 화면) — 주소의 edu 만 지운다.
  //   🎓 가 안 보이는 분(eduVisible — 교육이 열리기 전에는 시험 참여자만)도 평소 길(검토 반영 2026-10-06 · 서버도 그분들께는 안 보낸다).
  const _eduDeep = (typeof eduTakeDeepLink === "function") ? eduTakeDeepLink() : null;
  if (_eduDeep && loadUser() && eduVisible()) { renderEduCourse(_eduDeep); return; }
  // 🙋 봉사 당번 알림 딥링크(?duty=1 · 3단계 2026-10-06) — 확정·전날·담당자가 바꾼 알림을 누르면 당번 목록(내 당번이 맨 위)으로.
  //   로그인 안 했거나 🙋 가 안 보이는 분(dutyVisible — 문이 열리기 전에는 시험 참여자만 · 서버도 그분들께는 안 보낸다)은 평소 길 — 주소의 duty 만 지운다.
  const _dutyDeep = (typeof dutyTakeDeepLink === "function") ? dutyTakeDeepLink() : false;
  if (_dutyDeep && loadUser() && dutyVisible() && typeof renderDutyList === "function") { renderDutyList({ stay: true }); return; }
  //   알림으로 왔는데 이 기기의 문 캐시가 「닫힘」이다 — 서버는 이분께 보냈다(문이 열렸거나 시험 참여자). 캐시가 뒤처진 것일 수 있어(문을 연 뒤·명단에 오른 뒤
  //   앱을 아직 안 연 기기) 평소 길로 가되, 문 확인이 끝나 🙋 가 보이게 되면 그때 연다(dutyOpenIfWanted · 검토 반영 2026-10-07).
  if (_dutyDeep && loadUser()) dutyWantOpen();
  // 딥링크(?v=구절번호): 설교 아카이브 등 외부에서 특정 구절로 바로 진입
  const deepNo = getDeepLinkVerseNo();
  if (deepNo != null) {
    const v = verses.find((x) => x.no === deepNo);
    if (v) { startTest(v); return; } // 로그인 없이도 암송 화면 진입(완료 시 로그인 유도)
  }
  // 아이폰 위젯에서 눌러 들어온 길(?w=meditation|prayer|psalm).
  // 로그인 전이면 평소대로 로그인 화면으로 떨어뜨린다(위젯은 공개 정보만 보여 주므로 여기서 막아도 잃는 게 없다).
  const widgetTo = getWidgetTarget();
  if (widgetTo && loadUser()) {
    if (widgetTo === "prayer") { openPrayerBook(); return; }   // 화면 코드는 js/prayer.js(지연) — 위젯 주소면 말씀과 함께 미리 받아 둔다(lazyJsForUrl)
    // 쉴만한 물가(2026-10-07 · 아이폰 「돌려 보기」 위젯의 넷째 장) — 첫 화면 단추와 같은 게이트.
    // 게이트가 꺼져 있으면 아래로 흘러 평소 첫 화면이 열린다(위젯도 그때는 이 장을 싣지 않는다).
    if (widgetTo === "psalm" && psalmVisible() && typeof renderPsalmHome === "function") { renderPsalmHome(); return; }
    // 💬 카톡으로 묵상 받기(2026-12-24) — 카드(「묵상 펴 보기」 단추 · 카드 누름)의 ?w=kmed. 몸은 아래 meditation 갈래와 같고 기록 이름만 가른다(meditation-kakao).
    if (widgetTo === "kmed") {
      _skipAutoDaily = true; enterAfterLogin(); _skipAutoDaily = false;
      maybeShowWeeklyMeditation(true, true, "kakao");
      return;
    }
    if (widgetTo === "meditation") {
      // 하루 1회 자동 묵상(maybeShowDailyMessage → maybeShowWeeklyMeditation)과 겹치지 않게 막고,
      // 「매일 묵상」 단추와 똑같이 연다(요일 탭 있음). ?preview=daily 와 같은 방식이다.
      _skipAutoDaily = true; enterAfterLogin(); _skipAutoDaily = false;
      // 세 번째 인자 "widget" 은 화면이 아니라 **기록 이름만** 가른다(meditation-widget).
      // 잠금화면에서 일부러 누른 능동이지만 첫 화면 단추와는 다른 길이라 따로 세어야
      // 위젯이 실제로 쓰이는지 볼 수 있다.
      maybeShowWeeklyMeditation(true, true, "widget");
      return;
    }
  }
  // 미리보기(?preview=intro|blessing): 관리자 허브에서 확인용으로 강제 노출.
  // "이미 봤음" 상태를 건드리지 않아 성도님들 화면에는 영향이 없다.
  const preview = getPreviewKind();
  if (preview === "intro") {
    renderIntro(() => { if (loadUser()) enterAfterLogin(); else renderEntryScreen(); });
    return;
  }
  if (preview === "blessing" && loadUser()) {
    renderBlessing(() => enterAfterLogin()); // markBlessingSeen 호출 안 함 = 상태 불변
    return;
  }
  if (preview === "promo") {
    // 홍보 카드·NEW 배지를 이 기기에서 초기화해 다시 표시(다른 상태는 불변)
    try {
      localStorage.removeItem(PROMO_KEY);
      ["sermon", "scAgent", "meditation", "passages"].forEach((k) => localStorage.removeItem("feat-seen-" + k));
    } catch (e) {}
    if (loadUser()) enterAfterLogin(); else renderEntryScreen();
    return;
  }
  // 가정 축복 기도문 — **2026-09-03 에 이미 성도님께 열렸다**(커밋 11a1bea).
  //   첫 화면 「함께」 묶음의 `🙏 가정 축복 기도문` 단추에 게이트가 없다(이웃한
  //   ministryVisible()·passagesVisible() 과 다르다) — 모두에게 보인다.
  //   ⚠️ 이 주석은 만든 날부터 3주 넘게 「아직 없다」로 남아 있었다(2026-09-24 정정).
  //      CLAUDE.md 와 백로그도 같이 낡아 「첫 화면에 한 줄 더하기」가 남은 일로 적혀 있었다.
  //   이 ?preview=prayer 는 그래서 지금은 **로그인 없이 바로 보려는 용도**로만 남는다.
  if (preview === "prayer") {
    if (loadUser()) openPrayerBook(); else renderEntryScreen();
    return;
  }
  if (preview === "widget") {         // 위젯 안내 — 출시 전에 설명서 문구를 미리 본다(WIDGET_GUIDE 와 무관, 두 폰 것 모두)
    _widgetPreview = true;
    if (loadUser()) renderManual(renderSummary, -1); else renderEntryScreen();
    return;
  }
  if (preview === "pilsa") {          // 성경필사 노트 신청 — 성도 화면 그대로 바로 진입
    if (loadUser()) openPilsaApply(); else renderEntryScreen();
    return;
  }
  if (preview === "event") {          // 이벤트 플랫폼 — 성도 화면 그대로 바로 진입
    // 관리자만 보는 길이다. 서버도 ADMIN_SECRET 이 맞을 때만 draft 회차를 싣는다
    // (여기서는 성도 화면 그대로 보는 것이라 draft 는 안 보인다 — 그게 맞다).
    if (typeof renderEventList !== "function") { renderEntryScreen(); return; }
    _evtPreview = true;
    if (loadUser()) renderEventList(null); else renderEntryScreen();
    return;
  }
  if (preview === "daily") {
    _skipAutoDaily = true;                              // enterAfterLogin의 자동 표시는 막고
    if (loadUser()) enterAfterLogin(); else renderEntryScreen();
    _skipAutoDaily = false;                             // (maybeShowDailyMessage는 위에서 동기 호출됨)
    previewDailyMessage();                              // 하루1회 상태 안 건드리고 강제 표시
    return;
  }

  maybeShowIntro(() => {
    // 네이티브(iOS) 로그인 화면이 최초 로그인 뒤 이 파라미터로 웹뷰를 연다 —
    // 이번 한 번만 "축복 인사" 환영 카드를 보여준다(웹 로그인 폼 제출과 같은 경험).
    // 다른 딥링크 파라미터(?v=, ?preview=)처럼 읽은 뒤 URL을 정리해 새로고침 시 재진입을 막는다.
    let firstLogin = false;
    try {
      firstLogin = new URLSearchParams(location.search).get("firstLogin") === "1";
      if (firstLogin) history.replaceState(null, "", location.pathname);
    } catch (e) {}
    if (loadUser()) enterAfterLogin({ fresh: firstLogin });
    else renderEntryScreen();
  });
}

// URL의 ?w=<어디>를 1회 읽어 반환 — 아이폰 위젯을 누르면 AppDelegate 가 이 주소로 연다
// (gocheokmemorize://meditation → /?w=meditation). 읽은 뒤 주소를 정리해 새로고침 때 또 열리지 않게 한다.
function getWidgetTarget() {
  try {
    const w = new URLSearchParams(location.search).get("w");
    if (w === "meditation" || w === "prayer" || w === "psalm" || w === "kmed") {   // kmed = 💬 카톡 묵상 카드(「묵상 펴 보기」 · 카드 누름 — 확인 메시지는 「앱 열기」 / 라 여기로 안 온다 · 2026-12-24)
      history.replaceState(null, "", location.pathname);
      return w;
    }
  } catch (e) {}
  return null;
}

// URL의 ?preview=<종류>를 1회 읽어 반환(읽은 뒤 URL 정리 → 새로고침 시 재진입 방지)
function getPreviewKind() {
  try {
    const p = new URLSearchParams(location.search).get("preview");
    if (p === "intro" || p === "blessing" || p === "daily" || p === "promo" || p === "pilsa" || p === "prayer" || p === "event" || p === "widget") {
      history.replaceState(null, "", location.pathname);
      return p;
    }
  } catch (e) {}
  return null;
}

// URL의 ?v=<구절번호>를 1회 읽어 반환(읽은 뒤 URL은 정리해 새로고침 시 재진입 방지)
// ?v=N&lang=en 이면 영어(NIV) 모드로 열어준다.
function getDeepLinkVerseNo() {
  try {
    const q = new URLSearchParams(location.search);
    const n = parseInt(q.get("v") || "", 10);
    if (Number.isFinite(n) && n > 0) {
      if (q.get("lang") === "en") setLang("en");
      history.replaceState(null, "", location.pathname);
      return n;
    }
  } catch (e) {}
  return null;
}

// URL의 ?from=push 를 1회 읽어 기록한다(읽은 뒤 주소를 정리 → 새로고침 시 재기록 방지).
// 알림은 발송(push_log)만 남고 「누가 눌렀는지」는 지금껏 아무 데도 안 남았다.
// ⚠️ item 은 0 이다 — 푸시 payload 의 주소에 구절 번호가 실려 있지 않다.
//    「어느 구절 알림이 먹혔나」는 day 로 역산한다(verses.date 가 있다).
// ⚠️ 주소를 지우는 것이 핵심이다. 안 지우면 새로고침마다 다시 세어진다.
//    다른 파라미터(?v=)가 함께 있을 수 있으므로 from 만 빼고 나머지는 살린다.
function readPushMark() {
  try {
    const q = new URLSearchParams(location.search);
    if (q.get("from") !== "push") return;
    q.delete("from");
    const rest = q.toString();
    history.replaceState(null, "", location.pathname + (rest ? "?" + rest : ""));
    logFeature("push", 0);
  } catch (e) {}
}

// 이미 열려 있는 창을 알림으로 되살린 경우 — 주소가 안 바뀌므로 서비스워커가 따로 알려 준다.
//   교육 알림(4단계 · 2026-10-05)은 알림 주소(e.data.url)의 ?edu=<강좌 id> 로 그 강좌 자세히를 연다(routeAfterLoad 와 같은 조건 — eduVisible 포함 · 옛 서비스워커는 url 을 안 실어 그대로).
try {
  navigator.serviceWorker.addEventListener("message", (e) => {
    if (!(e.data && e.data.type === "from-push")) return;
    logFeature("push", 0);
    // 교육·당번 알림이면 그 화면 코드(지연으로 받는다)가 실린 뒤에 아래를 돈다 — 아니면 그 자리에서
    const lazyP = lazyJsForUrl(e.data.url);
    if (lazyP) lazyP.then(() => fromPushOpen(e)); else fromPushOpen(e);
  });
} catch (e) {}
// 알림 주소대로 화면을 연다(위 message 가 부른다) — 조건은 routeAfterLoad 와 같다.
function fromPushOpen(e) {
  const eid = (typeof eduDeepLinkId === "function") ? eduDeepLinkId(e.data.url) : null;
  if (eid && loadUser() && eduVisible() && typeof renderEduCourse === "function") renderEduCourse(eid);
  // 🙋 봉사 당번 알림(?duty=1 · 3단계) — routeAfterLoad 와 같은 조건(dutyVisible)
  else if (typeof dutyDeepLink === "function" && dutyDeepLink(e.data.url) && loadUser() && dutyVisible() && typeof renderDutyList === "function") renderDutyList({ stay: true });
  //   문 캐시가 「닫힘」인 열린 창 — 문을 다시 확인해 보이게 되면 연다(routeAfterLoad 와 같다)
  else if (typeof dutyDeepLink === "function" && dutyDeepLink(e.data.url) && loadUser()) { dutyWantOpen(); refreshDutyOpen(); refreshMinistryTester(); }
}

// 📜 내 안에 거하는 말씀(긴 본문 암송, 구 '핵심 암송') — 사용자 노출 게이트 & 데이터 로더 & 진행 기록
let _passagesPreview = false; // ?passages=1 이면 공개 플래그와 무관하게 노출(어드민 미리보기)
function getPassagesPreview() {
  try {
    if (new URLSearchParams(location.search).get("passages") === "1") {
      history.replaceState(null, "", location.pathname);
      return true;
    }
  } catch (e) {}
  return false;
}
const PASSAGES_PUB_KEY = "passages-public";
function passagesPublicCached() { try { return localStorage.getItem(PASSAGES_PUB_KEY) === "1"; } catch (e) { return false; } }
function refreshPassagesPublic() {
  if (!window.api || !api.getConfig) return;
  api.getConfig("passagesPublic").then((d) => {
    try { localStorage.setItem(PASSAGES_PUB_KEY, d && d.value ? "1" : "0"); } catch (e) {}
  }).catch(() => {});
}
function passagesVisible() { return _passagesPreview || passagesPublicCached(); }

// 📿 시편 말씀 액자 — 사용자 노출 게이트
// ⚠️ **상시 켜 두지 않는다.** 운영 Edge Function(track 갈래)과 시편 자료가 **둘 다**
//    준비된 뒤에 app_config('psalmPublic') 을 켠다. 그전에는 ?psalm=1 로만 열린다.
//    2026-09-10에 이 게이트가 없어 사고가 났다 — 다른 작업의 푸시에 이 기능이 딸려
//    나가 성도님 첫 화면에 단추가 떴는데, 운영 서버는 아직 옛것이라 openCount·
//    startDate 가 안 와 「 에 시작해요」(날짜가 빈 채)로 보였다.
//    passagesPublic 과 같은 방식이다 — 첫 화면은 동기 렌더라 미리 받아 둔 값을 본다.
let _psalmPreview = false;
function getPsalmPreview() {
  try {
    if (new URLSearchParams(location.search).get("psalm") === "1") {
      history.replaceState(null, "", location.pathname);
      return true;
    }
  } catch (e) {}
  return false;
}
const PSALM_PUB_KEY = "psalm-public";
function psalmPublicCached() { try { return localStorage.getItem(PSALM_PUB_KEY) === "1"; } catch (e) { return false; } }
function refreshPsalmPublic() {
  if (!window.api || !api.getConfig) return;
  api.getConfig("psalmPublic").then((d) => {
    try { localStorage.setItem(PSALM_PUB_KEY, d && d.value ? "1" : "0"); } catch (e) {}
  }).catch(() => {});
}
function psalmVisible() { return _psalmPreview || psalmPublicCached(); }
// 📚 네비게이토 성경암송(2026-10-13 · docs/notes/navigators.md) — app_config('naviPublic') 이 true 이거나 🧪 시험 참여자 · 미리보기(?navi=1)일 때만
//   첫 화면 「암송 과정」 단추. ⚠️ 문은 이것 하나다 — 카드 줄(verses track='navi')은 켠 채로 넣었다(구절은 공개된 성경 본문이라 서버가
//   막을 것이 없다 · 주간을 읽는 곳은 모두 track='weekly' 로 거른다). 그래서 이 판정을 「열림」 쪽으로 넓히면 그대로 성도님께 열린다.
//   「모름」(캐시 없음 · 받기 실패)은 숨긴다. 2026-10-13 열었다(친구) — 값이 바뀌면 refreshNaviOpen 이 첫 화면을 그 자리에서 다시 그려,
//   연 날 앱을 한 번 더 켜지 않아도 보인다(psalm·edu 는 다음 실행부터). 여는 날 한 일은 docs/notes/navigators.md 「여는 날」.
let _naviPreview = false;
// 🧑‍🤝‍🧑 성경 인물 찾기(2026-12-22) — 문: 코드 상수 PEOPLE_LIVE(여는 날 true · bump · 푸시) 또는 🧪 시험 참여자 · 미리보기 ?people=1. 서버·DB 가 없는 화면이라 서버 문은 없다.
//   ⚠️ 연 뒤 걷기: 개인정보 방침은 바꿀 것이 없다(새로 모으는 것 없음). 출처 문구(CC BY-SA)는 화면 아래에 늘 둔다.
const PEOPLE_LIVE = false;
let _peoplePreview = false;
function getPeoplePreview() {
  try {
    const url = new URL(location.href);
    if (url.searchParams.get("people") !== "1") return false;
    url.searchParams.delete("people");
    history.replaceState(null, "", url.pathname + url.search + url.hash);
    return true;
  } catch (e) { return false; }
}
// 2026-12-28 친구: 시험 참여자에게만 보이던 첫 화면 단추(봉사 당번 · 릴레이 성경쓰기 · 인물 찾기)를 모두 숨겼다 — 시험 참여자 갈래를 뺐다.
function peopleVisible() { return _peoplePreview || PEOPLE_LIVE; }
function getNaviPreview() {   // ?navi=1 — 그 칸만 지운다(다른 칸 ?v= 등은 그대로 · readHomePreviewParam 과 같은 꼴)
  try {
    const url = new URL(location.href);
    if (url.searchParams.get("navi") !== "1") return false;
    url.searchParams.delete("navi");
    history.replaceState(null, "", url.pathname + url.search + url.hash);
    return true;
  } catch (e) { return false; }
}
const NAVI_PUB_KEY = "navi-public";
function naviOpenCached() { try { return localStorage.getItem(NAVI_PUB_KEY) === "1"; } catch (e) { return false; } }
function refreshNaviOpen() {   // 값은 === true 로만(문자열 "false" 는 참이라 켜진다 — 스킬 gated-feature ②)
  if (!window.api || !api.getConfig) return;
  const before = naviOpenCached();
  api.getConfig("naviPublic").then((d) => {
    const now = !!(d && d.value === true);
    try { localStorage.setItem(NAVI_PUB_KEY, now ? "1" : "0"); } catch (e) {}
    // 값이 바뀌었고 첫 화면에 있으면 그 자리에서 다시 그린다(refreshMinistryTester 와 같은 까닭 — 연 날 앱을 두 번 켜야 보이면 안 된다)
    if (before !== now && document.querySelector(".todo-go")) renderSummary();
  }).catch(() => {});   // 못 받으면 캐시를 그대로 둔다(통신이 잠깐 끊긴 것을 「닫힘」으로 바꾸지 않는다)
}
function naviVisible() { return _naviPreview || naviOpenCached() || ministryTesterCached(); }
// 💬 「내게 주시는 말씀」 에이전트(2026-11-20 · 설계 docs/superpowers/specs/2026-11-20-sermon-agent-design.md §3) — app_config('scAgent'):
//   비어 있음 = 닫힘 · "test" = 🧪 시험 참여자 · "on" = 모두(그 밖의 값은 닫힘 — 문자열 "true" 도). 화면 코드는 js/sc-agent.js(지연 · LAZY_JS.scAgent).
//   막는 것은 서버다 — sermonAgent 가 같은 문을 보고, 닫혔으면 fallback 줄 → 화면은 지금 길(scAskClassic · sermonChat). 「모름」(캐시 없음 · 못 받음)은 닫힘 쪽.
//   미리보기 ?scagent=1 — 이 기기 화면만 새 길로(서버 문이 닫혔으면 fallback 으로 지금 길이 된다 · 개발 DB 확인용).
//   돌아갈 곳 — 에이전트 답의 「바로 외워 보기」로 연 구절은 그 화면의 「뒤로」가 답 화면으로 온다(js/sc-agent.js scAgentOpenVerse 가 scAgentReturnNo 를 놓는다 ·
//     주간 renderTestScreen · 주제별 js/navi.js · 물가 js/psalm.js 의 뒤로가 scAgentBackTo 를 먼저 본다). 첫 화면 · 말씀 목록에 가면 잊는다.
// ── 💬 에이전트 문 (여기부터) ──
//   tests/sermon-agent.test.cjs 가 이 구간만 잘라 돌린다(localStorage · ministryTesterCached · renderSermonChat 만 쓴다).
let _scAgentPreview = false;
function getScAgentPreview() {   // ?scagent=1 — 그 칸만 지운다(getNaviPreview 와 같은 꼴)
  try {
    const url = new URL(location.href);
    if (url.searchParams.get("scagent") !== "1") return false;
    url.searchParams.delete("scagent");
    history.replaceState(null, "", url.pathname + url.search + url.hash);
    return true;
  } catch (e) { return false; }
}
const SC_AGENT_KEY = "scAgent:v1";
function scAgentCached() {
  try { const v = localStorage.getItem(SC_AGENT_KEY); return v === "on" || v === "test" ? v : ""; } catch (e) { return ""; }
}
function refreshScAgent() {   // 값은 "on" · "test" 만 담는다(스킬 gated-feature ② — 다른 값을 참으로 읽지 않게)
  if (!window.api || !api.getConfig) return;
  api.getConfig("scAgent").then((d) => {
    const v = d && (d.value === "on" || d.value === "test") ? d.value : "";
    try { localStorage.setItem(SC_AGENT_KEY, v); } catch (e) {}
  }).catch(() => {});   // 못 받으면 캐시를 그대로 둔다(통신이 잠깐 끊긴 것을 「닫힘」으로 바꾸지 않는다)
}
function scAgentVisible() {
  const v = scAgentCached();
  return _scAgentPreview || v === "on" || (v === "test" && ministryTesterCached());
}
let scAgentReturnNo = null;   // 「바로 외워 보기」로 연 구절 번호(js/sc-agent.js 가 놓는다) — 그 구절 화면의 「뒤로」가 답으로
function scAgentBackIs(no) { return scAgentReturnNo != null && scAgentReturnNo === Number(no); }
function scAgentBackTo(no) {
  if (!scAgentBackIs(no)) return false;
  scAgentReturnNo = null;
  renderSermonChat();   // 그 끝에서 scAgentRestore 가 답을 다시 그린다
  return true;
}
// 📋 2027년 사역신청 현황(2026-11-30) — app_config('ministryView2027'): 비어 있음 = 닫힘 · "test" = 🧪 시험 참여자 · "on" = 모두(그 밖의 값은 닫힘 — 문자열 "true" 도).
//   막는 것은 서버다(ministryView2027 이 같은 문을 보고 closed). 여기는 단추를 숨길 뿐 — 「모름」(캐시 없음 · 못 받음)은 닫힘 쪽. 화면 코드는 js/ministry-view.js(지연).
const MV_KEY = "ministryView2027:v1";
function ministryViewCached() {
  try { const v = localStorage.getItem(MV_KEY); return v === "on" || v === "test" ? v : ""; } catch (e) { return ""; }
}
function refreshMinistryView() {   // 값은 "on" · "test" 만 담는다(스킬 gated-feature ② — 다른 값을 참으로 읽지 않게)
  if (!window.api || !api.getConfig) return;
  api.getConfig("ministryView2027").then((d) => {
    const v = d && (d.value === "on" || d.value === "test") ? d.value : "";
    try { localStorage.setItem(MV_KEY, v); } catch (e) {}
  }).catch(() => {});   // 못 받으면 캐시를 그대로 둔다(통신이 잠깐 끊긴 것을 「닫힘」으로 바꾸지 않는다)
}
function ministryViewVisible() {
  const v = ministryViewCached();
  return v === "on" || (v === "test" && ministryTesterCached());
}
// ✍️ 릴레이 성경쓰기(2026-12-02 · 설계 docs/superpowers/specs/2026-12-02-relay-bible-writing-design.md) — app_config('relayOpen'):
//   "on" = 모두 · "test" = 🧪 시험 참여자 · 그 밖(빈 값 · 없음 · 문자열 "true" · 모르는 값)은 닫힘. 「모름」(캐시 없음 · 못 받음)도 닫힘 쪽.
//   막는 것은 서버다(relay* 액션이 같은 문을 보고 closed). 여기는 단추를 숨길 뿐. 화면 코드는 js/relay.js(지연 · LAZY_JS.relay).
//   ⚠️ 교회 생활 확인 번호(lifeEnter)는 걸지 않는다 — 연락처를 받지 않는 「함께」 기능이다.
const RELAY_KEY = "relayOpen:v1";
function relayCached() {
  try { const v = localStorage.getItem(RELAY_KEY); return v === "on" || v === "test" ? v : ""; } catch (e) { return ""; }
}
function refreshRelayOpen() {   // 값은 "on" · "test" 만 담는다(스킬 gated-feature ② — 다른 값을 참으로 읽지 않게)
  if (!window.api || !api.getConfig) return;
  const before = relayCached();
  api.getConfig("relayOpen").then((d) => {
    const v = d && (d.value === "on" || d.value === "test") ? d.value : "";
    try { localStorage.setItem(RELAY_KEY, v); } catch (e) {}
    // 값이 바뀌었고 첫 화면에 있으면 그 자리에서 다시 그린다(refreshNaviOpen 과 같은 까닭 — 여는 날 앱을 두 번 켜야 단추가 보이면 안 된다) · renderSummary 끝이 초대도 본다
    if (before !== v && document.querySelector(".todo-go")) renderSummary();
    else relayInviteMaybeOpen();   // 새로 설치해 캐시가 없던 기기 — 문 값을 받은 뒤 한 번 더(첫 화면이 떠 있고 로그인했을 때만 연다)
  }).catch(() => {});   // 못 받으면 캐시를 그대로 둔다(통신이 잠깐 끊긴 것을 「닫힘」으로 바꾸지 않는다)
}
function relayVisible() {
  return relayCached() === "on";   // "test" 도 닫힘(2026-12-28 친구 — 시험 참여자에게도 첫 화면 단추를 두지 않는다)
}

// 📿 나의 기도제목 2027(2026-12-21 · 설계 docs/superpowers/specs/2026-12-21-prayer-topics-2027-design.md) — app_config('prayerTopicsOpen'):
//   "on" = 모두 · "test" = 🧪 시험 참여자 · 그 밖(빈 값 · 없음 · 문자열 "true" · 모르는 값)은 닫힘. 「모름」(캐시 없음 · 못 받음)도 닫힘 쪽.
//   막는 것은 서버다(pt* 액션이 같은 문을 보고 closed). 여기는 단추를 숨길 뿐. 화면 코드는 js/pray-topics.js(지연 · LAZY_JS.prayTopics).
//   ⚠️ 이 화면은 교회 생활 확인 번호(lifeEnter)를 지난다 — 기도제목은 이름으로 남는 개인 글이다(서버도 pin-needed · pin-locked 로 막는다).
const PT_KEY = "prayerTopicsOpen:v1";
function ptCached() {
  try { const v = localStorage.getItem(PT_KEY); return v === "on" || v === "test" ? v : ""; } catch (e) { return ""; }
}
function refreshPtOpen() {   // 값은 "on" · "test" 만 담는다(스킬 gated-feature ② — 다른 값을 참으로 읽지 않게)
  if (!window.api || !api.getConfig) return;
  const before = ptCached();
  api.getConfig("prayerTopicsOpen").then((d) => {
    const v = d && (d.value === "on" || d.value === "test") ? d.value : "";
    try { localStorage.setItem(PT_KEY, v); } catch (e) {}
    if (before !== v && document.querySelector(".todo-go")) renderSummary();   // 값이 바뀌었고 첫 화면에 있으면 그 자리에서 다시 그린다(여는 날 앱을 두 번 켜야 단추가 보이면 안 된다)
  }).catch(() => {});   // 못 받으면 캐시를 그대로 둔다(통신이 잠깐 끊긴 것을 「닫힘」으로 바꾸지 않는다)
}
function ptVisible() {
  const v = ptCached();
  return v === "on" || (v === "test" && ministryTesterCached());
}
// 💬 카톡으로 묵상 받기(2026-12-24 · 설계 docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md) — app_config('kakaoMemoOpen'):
//   "on" = 모두 · "test" = 🧪 시험 참여자 · 그 밖(빈 값 · 없음 · 문자열 "true" · 모르는 값)은 닫힘. 「모름」(캐시 없음 · 못 받음)도 닫힘 쪽.
//   막는 것은 서버다(kmStart · kmFinish 가 같은 문을 보고 closed). 여기는 단추를 숨길 뿐. 판(연결 · 끄기)은 js/kakao-memo.js(지연 · LAZY_JS.kakaoMemo).
//   연결 상태는 사람별 캐시(km-state::<user_id> = "on" · "off" · "broken") — **모르면 아무 단추도 안 보인다**(잘못된 「꺼짐」 안내를 하지 않게) ·
//   못 물으면 캐시를 바꾸지 않는다. 이미 연결한 분(on · broken)은 문이 닫혀도 · 명단에서 빠져도 설정 칸이 보인다(끌 수 있게 — 서버 kmStatus · kmOff 도 문을 안 본다).
//   ⚠️ 문이 닫혀 있고 연결한 적 없으면 서버에 아무것도 묻지 않는다(코드만 먼저 main 에 들어가도 아무 일 없게).
//   ⚠️ 이 이름들(km · KM_ 로 시작)은 js/kakao-memo.js 의 맨 위 이름과 겹치면 안 된다(tests/lazy-load.test.cjs).
const KM_KEY = "kakaoMemoOpen:v1";
const KM_STATE_KEY = "km-state::";   // + user_id — clearPersonalData 가 앞자리로 지운다(공용 기기)
const KM_NUDGE_KEY = "km-nudge-snooze";   // 첫 화면 띠 ✕ · 끈 뒤 30일 — 기기 키 · 값 = 다시 보여도 되는 때(ms)
const KM_ENTRY_HOME = false;   // ③ 첫 화면 띠(renderKmNudge) — 친구 12-24 「우선 첫화면에는 숨겨주시고 설정화면에만」 · true 로 되살린다
const KM_ENTRY_MED = false;    // ① 묵상 창 단추(kmMedHtml) — 같은 결정(연결 자리는 ⚙️ 설정 하나) · true 로 되살린다
function kmCached() {
  try { const v = localStorage.getItem(KM_KEY); return v === "on" || v === "test" ? v : ""; } catch (e) { return ""; }
}
function refreshKakaoMemoOpen() {   // 값은 "on" · "test" 만 담는다(스킬 gated-feature ② — 다른 값을 참으로 읽지 않게)
  if (!window.api || !api.getConfig) return Promise.resolve();
  const before = kmCached();
  return api.getConfig("kakaoMemoOpen").then((d) => {
    const v = d && (d.value === "on" || d.value === "test") ? d.value : "";
    try { localStorage.setItem(KM_KEY, v); } catch (e) {}
    if (before !== v) {   // 여는 날 앱을 두 번 켜야 단추가 보이면 안 된다 — 첫 화면이면 다시 그리고, 칸이 보이면 상태를 묻는다
      if (document.querySelector(".todo-go")) renderSummary();
      kmSyncSettingBox();
    }
  }).catch(() => {});   // 못 받으면 캐시를 그대로 둔다(통신이 잠깐 끊긴 것을 「닫힘」으로 바꾸지 않는다)
}
function kmVisible() {
  const u = loadUser();
  if (!u || !u.user_id) return false;
  const v = kmCached();
  return (v === "on" || (v === "test" && ministryTesterCached())) && (!needsGuardian(u) || guardianOk(u));
}
function kmState() {
  const u = loadUser();
  if (!u || !u.user_id) return "";
  try { const v = localStorage.getItem(KM_STATE_KEY + u.user_id); return v === "on" || v === "off" || v === "broken" ? v : ""; } catch (e) { return ""; }
}
function kmSlotShown() {
  const s = kmState();
  return kmVisible() || s === "on" || s === "broken";
}
function kmSetState(v) {
  const u = loadUser();
  if (!u || !u.user_id || (v !== "on" && v !== "off" && v !== "broken")) return;
  const before = kmState();
  try { localStorage.setItem(KM_STATE_KEY + u.user_id, v); } catch (e) {}
  if (before === v) return;
  // 보이는 자리만 그 자리에서 다시 그린다(첫 화면 띠 · 설정 칸 · 묵상 창) — 없는 자리는 다음에 그릴 때 새 값을 본다
  if (typeof renderKmNudge === "function") renderKmNudge();
  const box = document.getElementById("km-setting");
  if (box) box.hidden = !kmSlotShown();
  const body = document.getElementById("km-set-body");
  if (body && typeof kmSettingHtml === "function") body.innerHTML = kmSettingHtml();
  const med = document.getElementById("km-med-slot");
  if (med && typeof kmMedHtml === "function") med.innerHTML = kmMedHtml();
}
function refreshKmState() {   // 돌려주는 값 = 지금 아는 상태("" = 모름) — 칸이 안 보이면 묻지 않는다
  const u = loadUser();
  if (!u || !u.user_id || !window.api || !api.kmStatus || !kmSlotShown()) return Promise.resolve(kmState());
  const uid = u.user_id;
  return api.kmStatus(uid).then((d) => {
    const v = d && (d.link === "on" || d.link === "off" || d.link === "broken") ? d.link : "";
    const now = loadUser();
    if (v && now && now.user_id === uid) kmSetState(v);   // 그사이 다른 분으로 바뀌었으면(공용 기기) 버린다
    return kmState();
  }).catch(() => kmState());   // 못 물으면 캐시를 바꾸지 않는다(통신이 끊긴 것을 「꺼짐」으로 읽지 않게)
}
function kmSyncSettingBox() {   // 설정이 열려 있으면 칸을 그 자리에서 보이거나 숨기고 새 문 · 명단으로 다시 그린 뒤 상태를 묻는다(새 브라우저 첫 설정 — 12-24 시험) · 칸이 없으면(설정이 아니면) 상태만 묻는다
  const box = document.getElementById("km-setting");
  if (box) {
    box.hidden = !kmSlotShown();
    const body = document.getElementById("km-set-body");
    if (body) body.innerHTML = kmSettingHtml();
  }
  if (!kmSlotShown()) return;
  refreshKmState().then((s) => {
    const b = document.getElementById("km-set-body");
    if (!s && b && kmSlotShown()) b.innerHTML = kmSettingHtml(true);   // 끝내 모르면 「확인하는 중이에요…」로 두지 않고 「지금은 확인할 수 없어요…」(copy-truth)
  });
}
function kmOpen(from) {   // from = "med" · "settings" · "nudge" — 지연 파일을 받은 뒤 연결 판을 연다
  withLazyJs("kakaoMemo", () => {
    if (typeof renderKmPanel === "function") renderKmPanel(from);
    else appAlert("카톡 묵상 화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요.");
  });
}
// 💬 자리 셋 — 상태(kmState)를 모르면 아무 단추도 그리지 않는다(잘못된 「꺼짐」 안내를 하지 않게) · 글은 모두 고정 글(서버 글자 없음).
//   ① 묵상 창 #km-med-slot(kmMedHtml) ② 설정 #km-set-body(kmSettingHtml) ③ 첫 화면 띠 #km-nudge(renderKmNudge). 상태가 바뀌면 kmSetState 가 보이는 자리를 다시 그린다.
//   12-24 친구: 연결 자리는 ② 설정 하나 — ① · ③ 은 KM_ENTRY_MED · KM_ENTRY_HOME = false 로 숨김(코드 남김)
//   ⚠️ 이 기능을 「알림」이라 부르지 않는다(「알림 소리 없음」만 — tests/kakao-memo-front.test.cjs ⑦).
function kmMedHtml() {   // ① 묵상 창 — 문이 열려 있을 때만(닫혔으면 「받는 중」도 사실이 아닐 수 있다)
  if (!KM_ENTRY_MED || !kmVisible()) return "";
  const s = kmState();
  if (s === "on") return `<div class="km-med-on">✓ 카톡으로 받는 중</div>`;
  if (s === "off") return `<button class="km-med-btn" id="med-km">💬 카톡으로 받기</button>`;   // 「매일」 없음 — 묵상이 없는 날은 보내지 않는다(copy-truth · 최종 검토 고침 B privacy-5)
  if (s === "broken") return `<button class="km-med-btn km-broken" id="med-km">카톡 연결이 끊겼어요 · 다시 연결</button>`;
  return "";
}
function kmSettingHtml(failed) {   // ② 설정 칸 안 — failed = 열 때 물었는데 끝내 모름(통신이 끊김)
  const s = kmState(), vis = kmVisible();
  const line = s === "on" ? (vis ? "켜져 있어요" : "연결돼 있어요")
    : s === "off" ? "꺼져 있어요"
    : s === "broken" ? "카톡 연결이 끊겼어요"
    : (failed ? "지금은 확인할 수 없어요. 잠시 뒤 다시 열어 주세요" : "확인하는 중이에요…");
  // 켜기 · 다시 연결은 문이 열려 있을 때만(닫혔으면 서버가 closed) · 끄기는 연결한 분께 늘(문 · 명단과 상관없이 — 서버 kmOff 도 문을 안 본다)
  const on = vis && (s === "off" || s === "broken")
    ? `<button class="km-set-btn" id="km-set-on">${s === "broken" ? "다시 연결" : "켜기"}</button>` : "";
  const off = s === "on" || s === "broken" ? `<button class="km-set-btn km-set-off" id="km-set-off">끄기</button>` : "";
  return `<div class="km-set-state${s === "broken" ? " km-broken" : ""}">${line}</div>` +
    (on || off ? `<div class="km-set-btns">${on}${off}</div>` : "") +
    // 「새벽 5시 무렵 …」은 문이 이분께 열렸을 때만 — 닫혔거나 🧪 명단 밖이면 서버 매일 회차가 보내지 않아 「연결돼 있어요」가 받는 중처럼 읽히면 안 된다(copy-truth · 최종 검토 고침 B front-3)
    (vis ? `<div class="km-set-line">새벽 5시 무렵 · 나와의 채팅 · 알림 소리 없음</div>` : "");
}
function renderKmNudge() {   // ③ 첫 화면 띠 — 상태가 확실히 꺼짐 · 문이 열림 · 접기 안 함일 때만(renderSummary 끝 · kmSetState)
  const el = document.getElementById("km-nudge");
  if (!el) return;
  let snoozed = false;
  try { const t = Number(localStorage.getItem(KM_NUDGE_KEY) || 0); snoozed = !!t && Date.now() < t; } catch (e) {}
  if (!KM_ENTRY_HOME || kmState() !== "off" || !kmVisible() || snoozed) { el.hidden = true; el.innerHTML = ""; return; }
  el.innerHTML = `<div class="km-nudge">
      <span class="km-nudge-ic">💬</span>
      <span class="km-nudge-tx">오늘의 묵상을 카톡으로 받아 보세요</span>
      <button class="km-nudge-go" id="km-nudge-go">받기</button>
      <button class="km-nudge-x" id="km-nudge-x" aria-label="30일 동안 안 보기">✕</button>
    </div>`;
  el.hidden = false;
  document.getElementById("km-nudge-go").addEventListener("click", () => kmOpen("nudge"));
  document.getElementById("km-nudge-x").addEventListener("click", () => {
    try { localStorage.setItem(KM_NUDGE_KEY, String(Date.now() + 30 * 86400000)); } catch (e) {}
    el.hidden = true; el.innerHTML = "";
  });
}
// 📿 기도노트로 들어가는 한 길 — 첫 화면 단추(#open-pray-topics)와 안내 팝업의 「지금 적기」가 함께 쓴다(2026-12-24). 확인 번호 문을 지난다(ptVisible 위 주석).
function openPrayTopics() {
  markFeatSeen("pt");
  logFeature("pray-topics", 1);   // 열기 = item 1(feature_log pray-topics — 값 표는 supabase/feature_log.sql 머리)
  loadLazyJs("prayTopics").catch(() => {});   // 확인 번호 문을 묻는 동안 화면 코드(js/pray-topics.js)를 함께 받는다
  lifeEnter(() => withLazyJs("prayTopics", () => {
    if (typeof renderPtHome === "function") renderPtHome();
    else appAlert("나의 기도노트 화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요.");
  }));
}
// ── 📿 「2027년 기도제목을 적어 보세요」 안내 팝업(2026-12-24 · 친구 「로그인 시 팝업 · 적으러 갈 때까지 · 오늘부터」 · docs/notes/prayer-topics.md 「안내 팝업」) ──
//   앱을 여실 때 하루 한 번(공지 → 오늘의 묵상 뒤 · showAfterDailyMessage). 📿 단추나 「지금 적기」를 눌러 보신 기기에는 그친다(feat-seen-pt) — 다만 이미 눌러 보신 분께도 한 번은 알린다.
//   「나중에」 · 바깥 누름은 닫기만 — 다음 날 다시 뜬다. 문(ptVisible)이 닫히면 함께 안 뜬다. 되돌리기는 PT_PROMO_ON 한 줄.
//   ⚠️ 서버를 부르지 않는다 — 「적으셨는지」는 확인 번호 문 뒤라 여기서 모른다(그래서 「눌러 보셨는지」로 가른다). 팝업에는 정해 둔 문구만(개인 글 없음).
//   ⚠️ 기기에 남기는 것은 띄운 날짜 하나(pt-promo-day::<user_id>) — 서버로 가지 않는다(새로 모으는 것 없음 · 방침 그대로).
const PT_PROMO_ON = true;
const PT_PROMO_DAY_KEY = "pt-promo-day::";
const PT_PROMO_AGAIN_FROM = "2027-01-01";   // 이날(한국 날짜)부터 모두에게 한 번 더 — 📿 를 눌러 보셨고 안내를 이미 보신 분께도(친구 2026-12-24 「1월 1일에 모두에게 한 번 더」). ""(빈 값)이면 없음
function ptPromoDue() {
  if (!PT_PROMO_ON || !ptVisible()) return false;
  const u = loadUser();
  if (!u || !u.user_id) return false;
  try {
    const last = localStorage.getItem(PT_PROMO_DAY_KEY + u.user_id);   // 마지막으로 띄운 한국 날짜(없으면 아직 한 번도 안 띄웠다)
    const today = todayYmd();
    // 📿 를 이미 눌러 보신 기기 — 한 번은 알리고(친구 2026-12-24 「이미 눌러 본 분께도 한 번은」) 그친다. 새해 첫날(PT_PROMO_AGAIN_FROM)부터는 그 앞에 보신 분께도 한 번 더.
    if (featSeen("pt")) return !last || (!!PT_PROMO_AGAIN_FROM && today >= PT_PROMO_AGAIN_FROM && last < PT_PROMO_AGAIN_FROM);
    return last !== today;              // 아직 안 눌러 보신 기기 — 하루 한 번, 누르실 때까지
  } catch (e) { return false; }         // 저장소가 막혔으면 날짜를 못 적어 열 때마다 뜬다 — 안 띄운다
}
function maybeShowPtPromo() {
  if (!ptPromoDue()) return;
  const open = () => {
    if (_medModalPending || document.querySelector(".cheer-overlay")) { setTimeout(open, 300); return; }   // 공지 · 오늘의 묵상이 닫힌 뒤에(묵상이 차례를 기다리는 중이면 묵상이 먼저)
    if (!ptPromoDue() || !document.querySelector(".todo-go")) return;   // 기다리는 사이 📿 를 누르셨거나 다른 화면으로 가셨다 — 덮지 않고 날짜도 안 적는다(다음에 여실 때 다시)
    try { localStorage.setItem(PT_PROMO_DAY_KEY + loadUser().user_id, todayYmd()); } catch (e) {}   // 하루 한 번 — 뜨는 순간 적는다
    const wrap = document.createElement("div");
    wrap.id = "pt-promo";
    wrap.className = "cheer-overlay";
    wrap.innerHTML = `
      <div class="cheer-card dmsg-card" role="dialog" aria-modal="true">
        <div class="cheer-ref dmsg-badge">📿 나의 기도노트</div>
        <div class="dmsg-title">2027년 기도제목을 적어 보세요</div>
        <div class="cheer-msg">새해에 드릴 기도제목을 적어 두고, 기도한 날을 하루하루 남겨 보세요.</div>
        <div class="song-modal-actions">
          <button class="summary-help" id="pt-promo-later">나중에</button>
          <button class="cheer-ok" id="pt-promo-go">지금 적기</button>
        </div>
      </div>`;
    document.body.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add("show"));
    const close = () => { wrap.classList.remove("show"); setTimeout(() => { try { wrap.remove(); } catch (e) {} }, 250); };
    wrap.querySelector("#pt-promo-later").addEventListener("click", close);
    wrap.addEventListener("click", (e) => { if (e.target === wrap) close(); });
    wrap.querySelector("#pt-promo-go").addEventListener("click", () => { close(); setTimeout(openPrayTopics, 260); });   // 닫히는 것을 기다렸다가 — 첫 화면 단추와 같은 길(확인 번호 문)
  };
  open();
}
// 📝 헌금내역조회동의서(2026-12-11 · 설계 docs/superpowers/specs/2026-12-11-offering-consent-design.md §3-1) — 문은 **서버**가 판정한다
//   (받는 기간 app_config offeringConsent + 교구 계정 + 명단의 한 줄과 이름·교구·목장이 같음). 첫 화면은 동기 렌더라 사람마다 캐시(oc-show-<user_id> = "1"/"0")를 본다.
//   ⚠️ "1" 만 참이다(스킬 gated-feature ②). 모르면(캐시 없음 · 서버에 못 물음) 숨긴다 — 못 물었을 때 캐시를 바꾸지 않는다(통신이 끊긴 것을 「명단에서 빠짐」으로 읽지 않게).
//   막는 것은 서버다(oc* 액션이 같은 판정을 하고 not-listed · closed). 여기는 단추를 숨길 뿐. 화면 코드는 js/offering-consent.js(지연 · LAZY_JS.offeringConsent).
//   ⚠️ 맨 위 이름은 oc · OC_ 로 시작한다 — js/offering-consent.js 와 겹치면 그 파일을 받는 순간 SyntaxError(tests/lazy-load.test.cjs 이름 겹침).
const OC_SHOW_KEY = "oc-show-";
function ocVisibleCached() {
  const u = loadUser();
  if (!u || !u.user_id) return false;
  try { return localStorage.getItem(OC_SHOW_KEY + u.user_id) === "1"; } catch (e) { return false; }
}
// 📋 현황 보기(2026-12-12) — 선거관리위원회가 교회 어드민에서 정한 「볼 분」에게만 「새 소식」에 「📋 헌금내역조회동의서 현황」(동의서 단추 바로 아래).
//   같은 ocVisible 응답의 view(서버 · 받는 기간과 상관없음)를 oc-view-<user_id> 에 담는다. "1" 만 참 · view 칸이 없으면(옛 서버 · 볼 분 함수 실패) 모름 — 캐시를 그대로.
//   화면 코드는 같은 지연 파일 js/offering-consent.js 의 openOcView. 막는 것은 서버다(ocViewList 가 not-viewer).
const OC_VIEW_KEY = "oc-view-";
function ocViewCached() {
  const u = loadUser();
  if (!u || !u.user_id) return false;
  try { return localStorage.getItem(OC_VIEW_KEY + u.user_id) === "1"; } catch (e) { return false; }
}
function refreshOcVisible() {
  const u = loadUser();
  if (!u || !u.user_id || !window.api || !api.ocVisible) return;
  const before = ocVisibleCached(), viewBefore = ocViewCached();
  api.ocVisible(u.user_id).then((d) => {
    if (!d || d.ok !== true) return;   // 모름 — 캐시를 그대로 둔다
    const now = d.show === true;
    try { localStorage.setItem(OC_SHOW_KEY + u.user_id, now ? "1" : "0"); } catch (e) {}
    let viewNow = viewBefore;
    if (typeof d.view === "boolean") {   // 볼 분(📋 현황) — 불리언일 때만 담는다
      viewNow = d.view;
      try { localStorage.setItem(OC_VIEW_KEY + u.user_id, viewNow ? "1" : "0"); } catch (e) {}
    }
    // 값이 바뀌었고 첫 화면에 있으면 그 자리에서 다시 그린다(refreshMinistryTester 와 같은 까닭 — 명단에 든 날 앱을 두 번 켜야 보이면 안 된다)
    if ((before !== now || viewBefore !== viewNow) && document.querySelector(".todo-go")) renderSummary();
  }).catch(() => {});   // 못 받으면 캐시를 그대로 둔다
}
// 초대 링크(gocheok.onlybible.kr/?relay=코드) — routeAfterLoad 맨 앞(readPushMark 바로 뒤)에서 코드를 다듬어 sessionStorage 에 담고 주소에서 그 칸만 지운다.
//   ⚠️ 아래로 내리지 말 것 — routeAfterLoad 의 갈래(?passages= · ?psalm= · ?song= · ?v= · ?w= · ?preview= · ?firstLogin=)는 주소의 ? 뒤를 통째로 지운다.
//   카톡 안 브라우저 넘김(promptOpenExternal)은 loadVerses 보다 먼저 돌고 질의를 그대로 넘긴다(hostPath · openExternal ?url=) — 넘어간 쪽에서 다시 읽는다.
//   여는 것은 relayInviteMaybeOpen — 첫 화면을 그린 끝 · 문 값을 받은 뒤. 로그인 전이면 코드를 둔 채 둔다(로그인 뒤 첫 화면에서 열린다).
//   ⚠️ 초대 링크에 kk=1 을 붙이지 않는다 — routeKakaoCard 가 주소를 버리고 첫 화면 · 설치 안내로 보낸다.
const RELAY_INVITE_KEY = "relay-invite";
function relayCodeNormClient(raw) {   // 서버 relayCodeNorm(relay.ts)과 같은 규칙 — 대문자 · 글자표(0·O·1·I 없음)에 없는 글자는 버림 · 8자가 아니면 ""
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (const ch of String(raw == null ? "" : raw).toUpperCase()) if (abc.indexOf(ch) >= 0) out += ch;
  return out.length === 8 ? out : "";
}
function relayTakeInvite() {
  try {
    const url = new URL(location.href);
    if (!url.searchParams.has("relay")) return;
    const code = relayCodeNormClient(url.searchParams.get("relay"));
    url.searchParams.delete("relay");
    history.replaceState(null, "", url.pathname + url.search + url.hash);
    if (code) sessionStorage.setItem(RELAY_INVITE_KEY, code);
  } catch (e) {}
}
function relayInviteMaybeOpen() {
  let code = "";
  try { code = sessionStorage.getItem(RELAY_INVITE_KEY) || ""; } catch (e) { return; }
  if (!code || !loadUser() || !relayVisible()) return;   // 로그인 전 · 문이 닫혔거나 모름 — 코드를 둔 채(다음 첫 화면에서 다시 본다)
  if (!document.querySelector(".todo-go")) return;       // 첫 화면이 떠 있을 때만(늦게 온 문 값이 다른 화면을 덮지 않게 · refreshMinistryTester 와 같은 표식)
  try { sessionStorage.removeItem(RELAY_INVITE_KEY); } catch (e) {}   // 한 번만 연다(첫 화면 끝 · 문 값 받은 뒤가 겹쳐도)
  withLazyJs("relay", () => {
    if (!document.querySelector(".todo-go")) { try { sessionStorage.setItem(RELAY_INVITE_KEY, code); } catch (e) {} return; }   // 받는 동안 다른 화면으로 갔다 — 덮지 않고 코드를 되돌려 둔다(다음 첫 화면에서 다시 본다)
    if (typeof openRelayJoin === "function") openRelayJoin(code);
    else appAlert("초대 화면을 못 불러왔어요. 초대 링크를 한 번 더 눌러 주세요.");
  });
}
// ── 💬 에이전트 문 (여기까지) ──
// 🎓 교육(2026-10-05) — app_config('eduOpen') 이 true 이거나 🧪 시험 참여자일 때만 첫 화면 단추. 막는 것은 서버(eduApply not-open).
const EDU_PUB_KEY = "edu-open";
function eduOpenCached() { try { return localStorage.getItem(EDU_PUB_KEY) === "1"; } catch (e) { return false; } }
function refreshEduOpen() {
  if (!window.api || !api.getConfig) return;
  api.getConfig("eduOpen").then((d) => { try { localStorage.setItem(EDU_PUB_KEY, d && d.value === true ? "1" : "0"); } catch (e) {} }).catch(() => {});
}
//   플레이스토어 앱 숨김 스위치(MINISTRY_HIDE_ON_PLAY)는 2026-10-09 끄고 2026-10-12 걷었다 — 웹·아이폰·플레이 앱이 같은 문이다.
function eduVisible() {
  return eduOpenCached() || ministryTesterCached();
}
// 🙋 봉사 당번(2026-10-06) — app_config('dutyOpen') 이 true 이거나 🧪 시험 참여자일 때만 첫 화면 단추(모르면 숨긴다 — 캐시가 없으면 안 보인다).
//   ⚠️ 여기는 단추를 숨길 뿐이다 — 막는 것은 서버(api dutyGate: 읽기도 막는다 · 당번표에 선 분 이름이 나가므로).
const DUTY_PUB_KEY = "duty-open";
function dutyOpenCached() { try { return localStorage.getItem(DUTY_PUB_KEY) === "1"; } catch (e) { return false; } }
function refreshDutyOpen() {
  if (!window.api || !api.getConfig) return;
  api.getConfig("dutyOpen").then((d) => { try { localStorage.setItem(DUTY_PUB_KEY, d && d.value === true ? "1" : "0"); } catch (e) {} dutyOpenIfWanted(); }).catch(() => {});
}
// 알림(?duty=1)으로 왔는데 문 캐시가 뒤처져 평소 길로 간 경우 — 문 확인(refreshDutyOpen · refreshMinistryTester)이 끝나 🙋 가 보이게 되면 당번 목록을 연다.
//   한 번만 · 알림을 누른 지 10초 안 · **첫 화면이 떠 있고 다른 창이 없을 때만**(그사이 다른 화면으로 가셨으면 끌고 가지 않는다).
var _dutyWantAt = 0;   // var — 이 줄보다 먼저 불려도(routeAfterLoad 는 파일 위쪽에서 불린다) 죽지 않게
function dutyWantOpen() { _dutyWantAt = Date.now(); }
function dutyOpenIfWanted() {
  if (!_dutyWantAt) return;
  if (Date.now() - _dutyWantAt > 10000) { _dutyWantAt = 0; return; }
  if (!dutyVisible() || !document.getElementById("go-list") || document.getElementById("app-modal")) return;
  _dutyWantAt = 0;
  if (typeof renderDutyList === "function") renderDutyList({ stay: true });
}
function dutyVisible() {
  // 서버 문(dutyGate)은 users 에 그 계정이 있어야 열린다 — 계정 번호를 받기 전(첫 로그인 직후 동기화 중 · 로그인 호출이 실패한 실행)에는
  //   단추를 두지 않는다. 동기화가 끝나면 enterAfterLogin 이 첫 화면을 다시 그려 단추가 나타난다(검토 반영 2026-10-06).
  const u = loadUser();
  if (!u || !u.user_id) return false;
  return dutyOpenCached();   // 시험 참여자 갈래는 2026-12-28 뺐다(친구)
}

// 🔒 메뉴 권한(2026-12-29) — 보일 메뉴는 서버가 정한다(menuList · 문 menuAccess · 시험 메뉴는 시험 참여자만). 모르면 숨긴다.
function menuListCached() {
  try { const u = loadUser(); const c = JSON.parse(localStorage.getItem("menu-list") || "null"); return c && u && c.uid === u.user_id ? c.keys : []; } catch (e) { return []; }
}
function refreshMenuList() {
  const u = loadUser();
  if (!u || !u.user_id || !window.api || !api.menuList) return;
  const before = menuListCached().join();
  api.menuList(u.user_id).then((d) => {
    const keys = (d.menus || []).map((m) => m.key);
    try { localStorage.setItem("menu-list", JSON.stringify({ uid: u.user_id, keys })); } catch (e) {}
    if (keys.join() !== before && document.querySelector(".todo-go")) renderSummary();
  }).catch(() => {});
}

// ── 오늘의 찬양: 하루 한 곡 ────────────────────────────────────────
//   ⚠️ 「자료 자체가 게이트」가 성립하지 않는다 — songs 는 운영에 이미 1,700곡이 있어
//      자료가 비는 순간이 없다. push 가 곧 배포인 저장소라 게이트 없이 푸시하면 그 순간
//      전 성도에게 열린다(2026-09-10 에 시편 액자가 남의 커밋에 딸려 나가 첫 화면에 떴다).
//      psalmPublic 과 같은 방식이다 — 첫 화면은 동기 렌더라 미리 받아 둔 값을 본다.
let _songPreview = false;
function getSongPreview() {
  try {
    if (new URLSearchParams(location.search).get("song") === "1") {
      history.replaceState(null, "", location.pathname);
      return true;
    }
  } catch (e) {}
  return false;
}
const SONG_PUB_KEY = "song-public";
function songPublicCached() { try { return localStorage.getItem(SONG_PUB_KEY) === "1"; } catch (e) { return false; } }
function refreshSongPublic() {
  if (!window.api || !api.getConfig) return;
  api.getConfig("songPublic").then((d) => {
    try { localStorage.setItem(SONG_PUB_KEY, d && d.value ? "1" : "0"); } catch (e) {}
  }).catch(() => {});
}
function songVisible() { return _songPreview || songPublicCached(); }

// 🧪 첫 화면 B안 미리보기(2026-10-12 친구 — 디자인 개편 시안 B · docs/notes/design-refresh.md).
//   gocheok.onlybible.kr/?home=b 로 연 기기에서만 B안 첫 화면이 보인다(?home=off 나 화면의 「원래 화면으로」로 되돌림).
//   (같은 날 시안 A 미리보기 ?home=a 도 생겼다 — 아래 applyHomeA. 전에는 ?home=a 가 「끄기」였다.)
//   문 = 이 기기의 localStorage 표식 하나 — 주소를 모르는 성도님은 지금 첫 화면 그대로다. 서버·기록과는 상관없다(배치만 바꾼다).
//   배치는 CSS(.home-b — style.css 끝 덩이)가 바꾸고, 단추·id·연결 코드는 지금 첫 화면 그대로라 모든 단추가 똑같이 동작한다.
//   ⚠️ 다른 미리보기(getPsalmPreview 등)는 주소의 ? 뒤를 통째로 지운다 — 이것은 home 하나만 지운다(다른 표식을 안 건드리게).
// ── 첫 화면 꼴 스위치(2026-10-13 친구 — 「A안을 첫 화면으로 배포 · 기존 안은 롤백할 수 있게 보관」) ──────────
//   "a"   = 시안 A — 템플릿(옛 첫 화면)을 그린 뒤 applyHomeA 가 「이번 주 말씀」 아래를 묶음 줄 목록으로 옮겨 담는다.
//   "old" = 옛 첫 화면(10/13 이전 그대로) — 템플릿은 하나도 안 바꿨으니 applyHomeA 만 안 부르면 그 모습이다.
//   ⚠️ 롤백: 아래 값을 "old" 로 → python tools/bump.py → 푸시(2~3분). 바꾸기 직전 판은 깃 태그 home-before-a-2026-10-13.
//   한 기기만: ?home=old(옛 첫 화면 · 맨 위 「새 화면으로」) · ?home=b(B안 미리보기) · ?home=off(기본으로).
//   읽을 것 docs/notes/home-screen.md 끝 「A안을 모두에게」
const HOME_LAYOUT = "a";
const HOME_B_KEY = "home-b-preview";
const HOME_A_KEY = "home-a-preview";   // 기본이 "old" 일 때(롤백 뒤)만 쓰는 A안 미리보기 표식(?home=a)
const HOME_OLD_KEY = "home-old-view";  // 기본이 "a" 일 때 이 기기만 옛 첫 화면(?home=old)
// 새해 첫 화면 — 앱 아이콘 격자(2026-12-22 친구 「홈을 최신 트렌드로」 · 시안 B). 같은 단추(.ha-row)를 CSS 가 4열 칸으로 보이게 하고 JS 는 짧은 이름 · 묶음 칩만 더한다.
//   ⚠️ 켜는 방식(2026-12-22 친구 「1월 1일 오픈」 · 「네」 — 날짜가 되면 저절로): HOME_GRID_FROM — 기기의 날짜가 이날 이상이면 모두에게 열린다(새해 스플래시 index.html NEWYEAR_COPY.from 과 같은 날 · 같은 비교).
//     HOME_GRID 는 날짜와 상관없이 켜는 스위치(true) — 지금은 false 로 두고 날짜 문이 연다.
//   ⚠️ 롤백(닫기): HOME_GRID_FROM 을 "" 로 + HOME_GRID 를 false 로 → python tools/bump.py → 푸시. 한 기기만: ?home=grid(격자) · ?home=list(옛 한 줄 메뉴 — 고정) · ?home=reset(고정 풀기 — 스위치 · 날짜를 따른다) — HOME_GRID_KEY 표식이 스위치 · 날짜보다 앞선다.
//   ⚠️ 안내 페이지 guide/index.html 의 ② 첫 화면 걸음도 같은 규칙(표식 → 날짜)으로 새 모습이 된다 — HOME_GRID · HOME_GRID_FROM 을 바꾸면 그 파일의 같은 이름 상수도 함께(tests/home-grid.test.cjs 가 같은지 본다).
//   읽을 것 docs/superpowers/specs/2026-12-22-newyear-home-splash-design.md · docs/notes/home-screen.md 끝
const HOME_GRID = false;   // true = 날짜와 상관없이 켠다. 지금은 false — 날짜 문(HOME_GRID_FROM)이 연다.
const HOME_GRID_FROM = "2027-01-01";   // 새해 첫날 — 기기의 날짜(YYYY-MM-DD)가 이날 이상이면 새 홈(격자)이 저절로 열린다. ""(빈 값)이면 날짜 문 없음. 그 전에 한 기기만 보려면 ?home=grid(되돌리기 ?home=reset).
const HOME_GRID_STYLE = "solid";   // 격자 다듬기(2026-12-24 친구 「나」 앱 아이콘처럼 · 세 색) — "solid" = 진한 색 아이콘 · 카드 걷기 · 작은 묶음 나란히 / "card" = 12/22 흰 카드 격자. 롤백은 "card" 한 줄 + bump. 읽을 것 docs/superpowers/specs/2026-12-24-home-grid-polish-design.md
const HOME_GRID_KEY = "home-grid:v1";
function homeGridFromReached() {   // 새해 스플래시(index.html ny-run)와 같은 비교 — 기기의 날짜(로컬)를 YYYY-MM-DD 글자로 견준다
  if (!HOME_GRID_FROM) return false;
  const d = new Date(), p2 = (n) => (n < 10 ? "0" : "") + n;
  return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()) >= HOME_GRID_FROM;
}
function homeGridOn() {
  try { const v = localStorage.getItem(HOME_GRID_KEY); if (v === "1") return true; if (v === "0") return false; } catch (e) {}
  return HOME_GRID || homeGridFromReached() || !!(typeof window !== "undefined" && window.newYearEarly && window.newYearEarly());   // 새가족부는 먼저(index.html)
}
function readHomePreviewParam() {
  try {
    const url = new URL(location.href);
    const h = url.searchParams.get("home");
    if (h === "grid" || h === "list") {   // 격자 미리보기(2026-12-22) — 다른 표식은 건드리지 않는다
      localStorage.setItem(HOME_GRID_KEY, h === "grid" ? "1" : "0");
      url.searchParams.delete("home");
      history.replaceState(null, "", url.pathname + url.search + url.hash);
      return;
    }
    if (h === "reset") {   // 이 기기의 격자 고정 풀기(2026-12-22 친구 「?home=grid → 원래로 돌아가려면」) — 표식을 지우면 homeGridOn 이 다시 스위치 · 날짜(HOME_GRID · HOME_GRID_FROM)를 따른다(지금은 옛 화면 · 켜는 날부터 새 화면). ?home=list 는 「옛 화면으로 고정」이라 켜는 날에도 옛 화면에 남는다. 다른 표식은 건드리지 않는다
      localStorage.removeItem(HOME_GRID_KEY);
      url.searchParams.delete("home");
      history.replaceState(null, "", url.pathname + url.search + url.hash);
      return;
    }
    if (h !== "a" && h !== "b" && h !== "old" && h !== "off" && h !== "0") return;
    [HOME_A_KEY, HOME_B_KEY, HOME_OLD_KEY].forEach((k) => localStorage.removeItem(k));   // 표식은 늘 하나만
    if (h === "a" && HOME_LAYOUT !== "a") localStorage.setItem(HOME_A_KEY, "1");
    if (h === "b") localStorage.setItem(HOME_B_KEY, "1");
    if (h === "old" && HOME_LAYOUT === "a") localStorage.setItem(HOME_OLD_KEY, "1");
    url.searchParams.delete("home");
    history.replaceState(null, "", url.pathname + url.search + url.hash);
  } catch (e) {}
}
function homeBPreview() { try { return localStorage.getItem(HOME_B_KEY) === "1"; } catch (e) { return false; } }
// ── 나의 말씀 앨범 꼴 스위치(2026-10-13 친구 「디자인 시안으로 나의 말씀 앨범 화면을 만들어 주세요」 · 시안 A · docs/notes/design-refresh.md) ──
//   "old" = 지금 앨범 · "a" = 시안 A(모두의 앨범). 한 기기만: ?album=a(A안 미리보기 · 화면 위 「원래 화면으로」) · ?album=off(기본으로).
//   renderAlbum 이 두 꼴의 템플릿을 고른다 — 단추 id·data-*·연결 코드는 같아서 가리기·확인·이어 듣기는 그대로 동작한다(A안은 고르기·풀이를 빼고 설교 영상 단추를 더했다 — 2026-10-13 친구).
//   ✅ 2026-10-13 친구 「모두에게 열어 주세요」 — 모두의 앨범이 A안이다(v3.617). 롤백은 아래 값을 "old" 로 → bump.
//      (이 기기만 옛 앨범을 볼 길 ?album=old 는 없다 — 필요하면 첫 화면(HOME_OLD_KEY)처럼 더한다.)
const ALBUM_LAYOUT = "a";
const ALBUM_A_KEY = "album-a-preview";
function readAlbumPreviewParam() {
  try {
    const url = new URL(location.href);
    const h = url.searchParams.get("album");
    if (h !== "a" && h !== "off" && h !== "0") return;
    if (h === "a") localStorage.setItem(ALBUM_A_KEY, "1"); else localStorage.removeItem(ALBUM_A_KEY);
    url.searchParams.delete("album");
    history.replaceState(null, "", url.pathname + url.search + url.hash);
  } catch (e) {}
}
function albumAActive() {
  if (ALBUM_LAYOUT === "a") return true;
  try { return localStorage.getItem(ALBUM_A_KEY) === "1"; } catch (e) { return false; }
}
// ── 암송 · 말씀 도전 화면 꼴 스위치(2026-10-14 친구 「이제 시안대로 적용」 — 시안 A 를 모든 성도님께 · docs/notes/design-refresh.md) ──
//   "a"   = 시안 A — renderTestScreen · renderChallenge 가 옛 화면을 다 그린 뒤 applyMemoLayout · applyChallengeA 가 **옮겨 담는다**(첫 화면 A안과 같은 방식).
//           빈칸 · 카드 · 채점 · 음성 · 저장 · 단계 완료 창은 옛 코드 그대로다(docs/notes/memorize-flow.md 의 함정 자리를 안 건드린다).
//   "old" = 옛 화면(10/14 전 그대로) — 옮겨 담기만 안 부르면 그 모습이다.
//   ⚠️ 롤백: 아래 값을 "old" 로 → python tools/bump.py → 푸시(2~3분). 바꾸기 직전 판은 깃 태그 memo-before-a-2026-10-14.
//   한 기기만: ?memo=old(옛 화면 · 설정 → 🔒 관리 페이지에서도) · ?memo=a(A — 기본이 old 일 때 미리보기) · ?memo=off(기본으로). 표식 memo-preview 하나.
//   (B · C 시안은 10/14 미리보기만 하고 걷었다 — 남은 b · c 표식은 A 로 본다 · style.css 의 .memo-b/.memo-c 덩이는 나중에 걷는다)
//   ⚠️ 위 구절 띠(.test-ref-sticky)에는 아무것도 넣지 않는다 — 아이폰 앱이 그 글자를 읽어 제 띠를 그린다(js/push.js). 그래서 「목록으로」는 띠 밑 줄에.
const MEMO_LAYOUT = "a";
// ⚙️ 설정 화면 A안(2026-10-14 친구 「2안」 · applySettingsA) — 롤백은 "old" 한 줄 + bump(옮겨 담기라 옛 템플릿 그대로)
const SETTINGS_LAYOUT = "a";
// 💬 게시판 A안(2026-10-14 친구 「2안」 + 「안내는 글쓰기 안으로」 · applyBoardA) — 롤백은 "old" 한 줄 + bump
const BOARD_LAYOUT = "a";
// 🌿 매일 묵상 A안(2026-10-14 친구 「2안」 · applyMedA — 아래에서 올라오는 넓은 판) — 롤백은 "old" 한 줄 + bump
const MED_LAYOUT = "a";
// 💬 내게 주시는 말씀 A안(2026-10-14 친구 「2안」 · applyScA — 묻는 칸 크게 · 주제 두 줄 타일) — 롤백은 "old" 한 줄 + bump
const SC_LAYOUT = "a";
// 🙏 가정 축복 기도문 A안(2026-10-14 친구 「1안」 · js/prayer.js prayApplyA) — 롤백은 "old" 한 줄 + bump
const PRAY_LAYOUT = "a";
// 🔑 로그인 A안(2026-10-14 친구 「2안」 + 「이름을 먼저」 · applyLoginA — 번호 붙은 칸 셋) — 롤백은 "old" 한 줄 + bump
const LOGIN_LAYOUT = "a";
// 📘 사용 설명서 · 도움말 묶음 A안(2026-10-14 친구 「2」 · applyManualA · applyHelpA — 목차는 묶음으로) — 롤백은 "old" 한 줄 + bump
const HELP_LAYOUT = "a";
// 📄 설교 요약 A안(2026-10-14 친구 「2」 · applySsA — 「3분 요약 듣기」를 제목 아래 큰 단추로) — 롤백은 "old" 한 줄 + bump
const SS_LAYOUT = "a";
// 🎵 오늘의 찬양 창 A안(2026-10-14 친구 「2」 · applySongA — 묵상처럼 아래에서 올라오는 판) — 롤백은 "old" 한 줄 + bump
const SONG_LAYOUT = "a";
// 🎓 교육 화면 A안(2026-10-16 친구 「1안 — 짜임 그대로 · A 옷」 · 옷 입히는 함수는 지연 파일 js/edu.js 안 — 여기서 부르지 않는다) — 롤백은 "old" 한 줄 + bump
const EDU_LAYOUT = "a";
const MEMO_KEY = "memo-preview";
function readMemoPreviewParam() {
  try {
    const url = new URL(location.href);
    const m = url.searchParams.get("memo");
    if (!["a", "b", "c", "old", "off", "0"].includes(m)) return;
    if (m === "old") localStorage.setItem(MEMO_KEY, "old");
    else if (m === "off" || m === "0") localStorage.removeItem(MEMO_KEY);
    else localStorage.setItem(MEMO_KEY, "a");
    url.searchParams.delete("memo");
    history.replaceState(null, "", url.pathname + url.search + url.hash);
  } catch (e) {}
}
// 이 기기의 암송 · 도전 화면 꼴 — "a" 또는 ""(옛 화면)
function memoVariant() {
  let m = "";
  try { m = localStorage.getItem(MEMO_KEY) || ""; } catch (e) {}
  if (m === "old") return "";
  if (m === "a" || m === "b" || m === "c") return "a";
  return MEMO_LAYOUT === "a" ? "a" : "";
}
// 이 기기만 다르게 보고 있나(미리보기 · 옛 화면) — 그때만 화면 위에 표시 줄을 단다
function memoPreviewing() {
  let m = "";
  try { m = localStorage.getItem(MEMO_KEY) || ""; } catch (e) {}
  return MEMO_LAYOUT === "a" ? m === "old" : !!m && m !== "old";
}
function homeAPreview() { try { return localStorage.getItem(HOME_A_KEY) === "1"; } catch (e) { return false; } }
function homeOldView() { try { return localStorage.getItem(HOME_OLD_KEY) === "1"; } catch (e) { return false; } }
// 이 기기의 첫 화면이 지금 A안인가 — B안 미리보기가 먼저, 그다음 스위치(HOME_LAYOUT)와 이 기기 표식
function homeAActive() { return !homeBPreview() && (HOME_LAYOUT === "a" ? !homeOldView() : homeAPreview()); }
// B안 — 묶음 단추 맨 앞 그림 글자(이모지)를 떼어 타일 위쪽에 크게 놓고, 맨 위에 미리보기 표시 줄을 단다.
//   단추 자신(id·연결)은 그대로 두고 안의 글만 나눈다. 성도님 화면(B 아님)에서는 부르지 않는다.
function applyHomeB() {
  const card = document.querySelector(".summary-screen.home-b .summary-card");
  if (!card) return;
  card.querySelectorAll(":scope > .summary-help, :scope > .summary-share, #more-box > .summary-help").forEach((b) => {
    if (b.querySelector(".hb-ic")) return;
    const t = b.firstChild;
    if (!t || t.nodeType !== 3) return;
    const m = t.data.match(/^\s*(\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic})*️?)\s*/u);
    if (!m) return;
    t.data = t.data.slice(m[0].length);
    const ic = document.createElement("span");
    ic.className = "hb-ic";
    ic.setAttribute("aria-hidden", "true");
    ic.textContent = m[1];
    b.insertBefore(ic, t);
  });
  const bar = document.createElement("div");
  bar.className = "hb-bar";
  bar.innerHTML = `<span>🧪 첫 화면 B안 미리보기 · 이 기기에서만</span><button type="button" id="hb-off">기본 화면으로</button>`;
  card.appendChild(bar);   // 자리는 CSS order 가 정한다(인사 바로 아래)
  bar.querySelector("#hb-off").addEventListener("click", () => {
    try { localStorage.removeItem(HOME_B_KEY); } catch (e) {}
    renderSummary();
  });
}

// 🧪 첫 화면 A안 미리보기(2026-10-12 친구 — 디자인 개편 시안 A · 「이번 주 말씀」 아래만 · 지금 앱 색).
//   ?home=a 로 연 기기에서만(?home=off 나 「원래 화면으로」로 되돌림 · ?home=b 는 B안). 성도님 화면에서는 부르지 않는다.
//   이번 주 말씀 아래 단추들을 시안 A 처럼 「묶음 제목 + 흰 카드 안 줄 목록(선 아이콘 · 이름 · ›)」으로 **옮겨 담는다** —
//   「매일 기도-묵상」(내게 주시는 말씀 · 매일 묵상 · 나의 기도제목 — 2026-12-22 이름 바꿈 · 옛 이름 「말씀 묵상」) · 내 기록 · 교회 생활 · 암송 과정(물가 · 내 안에 거하는 말씀 · 네비게이토 · 퀴즈 — 2026-10-13) ·
//   함께(+ 필사) · 교회 사이트(앱 밖으로 나가요 · 아카이브 둘).
//   「더 보기」는 풀린다. 맨 아래 아이콘 줄은 시안 A 의 도구 칸으로(구절 · 쓰기 · 도움말 / 알림 · 설정).
//   단추 자신(id·연결)은 그대로라 모두 지금과 똑같이 동작한다. 나중에 붙는 것(새글 · 진행 알약 · NEW)은 CSS order 로 자리를 잡는다.
//   아이콘 길은 시안 A(scratchpad design/project/Main.dc.html ICONS)에서 그대로 가져왔고, 시안에 없던 넷(교육·당번·물가·말씀)은 같은 결로 더했다.
const HA_ICON = {
  chev: "M9 6l6 6-6 6",
  ext: "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
  flame: "M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-4-1-6 1-9z",   // 🔥 말씀 도전(첫 화면 A 큰 단추)
  message: "M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z",
  leaf: "M11 20A7 7 0 0 1 4 13c0-6 5-9 16-10-1 11-4 16-9 17zM4 21c3-6 7-9 11-11",
  medal: "M12 22a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM8 11 5 2h4l3 6M16 11l3-9h-4l-3 6",
  album: "M4 5h16v14H4zM4 15l5-5 4 4 3-3 4 4M15 9h.01",
  trophy: "M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4",
  users: "M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 20v-2a4 4 0 0 0-3-3.9M16 2.1a4 4 0 0 1 0 7.8",
  folder: "M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
  cap: "M2 9l10-5 10 5-10 5zM6 11v5c3 2.5 9 2.5 12 0v-5M22 9v6",
  calendar: "M3 5h18v16H3zM8 3v4M16 3v4M3 10h18M9 15.5l2 2 4-4",
  heart: "M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10z",
  house: "M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6",
  drop: "M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z",
  scroll: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5zM8 7h8M8 11h6",
  pen: "M4 20h4L19 9l-4-4L4 16zM14 6l4 4",
  target: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01",
  music: "M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
  tv: "M3 6h18v12H3zM10 9.5v5l4-2.5z",
  play: "M3 8a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zM10 9v6l5-3z",   // 둥근 화면 + 재생 — 고척교회 유튜브(교회 사이트)
  bookmark: "M6 3h12v18l-6-4-6 4z",
  book: "M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z",   // 펼친 책 — 📚 네비게이토(암송 과정)
  keyboard: "M3 6h18v12H3zM7 10h.01M11 10h.01M15 10h.01M7 14h10",
  cards: "M9 3h10a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM5 7v12a2 2 0 0 0 2 2h9",
  help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01",
  // 나의 말씀 앨범 A안(ALBUM_LAYOUT) — 시안 A(A-album.dc.html ICONS) 그대로
  check: "M5 12l5 5 9-10",
  checkc: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12l3 3 5-6",   // 다 마침(말씀 목록 A)
  crown: "M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z",
  speaker: "M11 5 6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13",
  bulb: "M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z",
  bell: "M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21a2 2 0 0 0 4 0",
  sun: "M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4",   // ⚙️ 설정 A(applySettingsA) ↓
  moon: "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z",
  type: "M4 7V4h16v3M9 20h6M12 4v16",
  globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  belloff: "M8.7 3A6 6 0 0 1 18 8c0 3 .6 5 1.3 6.4M17 17H3s3-2 3-9c0-.8.1-1.5.4-2.2M3 3l18 18M10 21a2 2 0 0 0 4 0",
  user: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  share: "M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13",
  lock: "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4",
  shield: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z",
  trash: "M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14",
  cloud: "M18 10h-1.3A6 6 0 1 0 6 16h12a3 3 0 0 0 0-6z",
  flask: "M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3",
  back: "M15 6l-6 6 6 6",
  church: "M12 2v4M10 4h4M5 21V11l7-5 7 5v10M9 21v-5h6v5",   // 🏆 순위 A — 교구 탭
  x: "M6 6l12 12M18 6 6 18",                                  // 📘 도움말 A — 닫기
  list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",  // 📘 도움말 A — 목차
  key: "M15 3a6 6 0 0 0-5.7 7.9L3 17.2V21h3.8l.9-.9v-2h2v-2h2l1.4-1.4A6 6 0 1 0 15 3zM16.5 8.5h.01",   // 📘 로그인 방법
  image: "M4 5h16v14H4zM4 16l5-5 5 5M14 14l2-2 4 4M15.5 9h.01",   // 💬 게시판 A — 사진 넣기
  reply: "M9 14 4 9l5-5M4 9h10a6 6 0 0 1 6 6v4",                   // 💬 게시판 A — 답글 달기
  doc: "M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5",                   // 🌿 묵상 A — 설교 요약
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3",       // 💬 내게 주시는 말씀 A — 질문
  flag: "M4 21V4M4 4h12l-2 4 2 4H4",                                   // 💬 내게 주시는 말씀 A — 이 답 알리기
  expand: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",                    // 🙏 기도문 A — 크게 보기
  sliders: "M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M14 4v4M8 10v4M16 16v4", // 🙏 기도문 A — 듣기 설정
  down: "M6 9l6 6 6-6",                                                // 🙏 기도문 A — 펴기 꺾쇠
  stop: "M7 7h10v10H7z",                                               // 🙏 기도문 A — 그만듣기
  replay: "M3 12a9 9 0 1 0 3-6.7M3 4v5h5",                             // 🎵 오늘의 찬양 A — 다시 듣기
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3.1 15H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 4.1V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 20.9 10H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  pin: "M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",   // 🎓 교육 A — 어디서
  phone: "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z",   // 🎓 교육 A — 문의
  mail: "M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM3 7l9 6 9-6",   // 💌 말씀카드(「함께」 · 2026-11-07)
};
const HA_GROUPS = [
  { title: "새가족부", note: "새가족부만 보여요", ids: ["open-nf-card", "open-welcome", "open-nf-check", "open-nf-invite"] },   // 🌱 2026-12-29 친구 — 권한 메뉴(문 menuAccess · 메뉴 welcome) · 12-30 친구 「새 소식 아래로」
  // 2026-12-22 친구 「메뉴 변경: 말씀 묵상 → 매일 기도-묵상」 — 묶음 이름만 바꿨다(안 단추 id · 문은 그대로).
  //   📿 나의 기도제목 2027(기도노트)은 「내 기록」 → 「새 소식」 맨 위를 거쳐, 같은 날 친구 「매일 기도-묵상에 기도노트 옮겨주세요 · 첫번째로」 로 이 묶음 맨 앞에 둔다(문 ptVisible — 닫혀 있으면 줄째 없다).
  //   옛 목록(A)과 새 격자는 이 묶음을 함께 쓴다 — 여기서 옮기면 지금 모두에게 보이는 첫 화면이 바뀐다.
  { title: "매일 기도-묵상", ids: ["open-pray-topics", "open-sermon-chat", "open-meditation"] },
  { title: "내 기록", ids: ["open-event-list", "open-ranking", "open-album"] },
  { title: "교회 생활", ids: ["open-ministry", "open-ministry-view", "open-ministry-history", "open-edu", "open-duty", "open-menu-test"] },   // 📝 헌금내역조회동의서는 2026-12-11 「새 소식」 맨 위로(HA_NEWS · 친구)
  { title: "함께", ids: ["open-board", "open-cards", "open-prayer", "open-pilsa", "open-relay", "open-people"] },   // 💌 축복기도 말씀카드는 2026-12-22 「새 소식」에서 이 묶음 맨 앞으로(친구 「축복기도 말씀카드 메뉴이동 새소식에서 → 함께, 첫메뉴로」 · 2026-11-10 에는 「새 소식」 맨 위였다 · 문 cardMoreVisible — 닫혀 있으면 줄째 없다) · 💬 게시판은 2026-12-05 「새 소식」 사역신청 현황 아래로(HA_NEWS · 친구) · ✍️ 릴레이 성경쓰기는 끝에(2026-12-02 · 문 relayVisible — 닫혀 있으면 줄째 없다)
  // 📚 암송 과정 — 「함께」 바로 아래(친구 2026-10-29 · 10-13 에는 「함께」 위였다) · 외우는 것 넷을 이 차례로(쉴만한 물가·내 안에 거하는 말씀·퀴즈는 「함께」에서 옮김).
  //   단추마다 문이 따로라(psalmVisible · passagesVisible · naviVisible) 닫힌 단추는 줄째 빠진다 · 설명서의 자리 말(MANUAL)도 이 묶음을 가리킨다.
  { title: "암송 과정", ids: ["open-psalm", "open-passages", "open-navi", "open-quiz"] },
  { title: "교회 사이트", note: "앱 밖으로 나가요", ext: true, ids: ["open-praise", "open-sermon-archive", "open-youtube"] },
];
// 💌 축복기도 말씀카드는 2026-11-10 이 묶음 맨 위(친구 「수험생 응원기도카드 자리로 · 수험생 단추는 없애기」)였다가, 2026-12-22 「함께」 맨 앞으로 옮겼다(친구 — HA_GROUPS · 문 cardMoreVisible 그대로).
//   🎓 수험생 카드는 따로 단추 없이 💌 판 맨 위 카드 고르기에서 고른다(12/11 까지 맨 앞 · cardSuneungOn). 단추가 하나도 없으면 묶음째 없다(applyHomeA 가 단추 없는 묶음을 건너뛴다).
//   (2026-11-06~12 한 주간 💬 게시판을 맨 위에 두던 날짜 장치는 2026-12-05 걷었다 — 게시판이 늘 「새 소식」에 있다)
// 🤝 2027년 사역신청 · 현황은 2027-01-02 친구 「교회생활로 옮겨주세요」 — HA_GROUPS 「교회 생활」 맨 앞(2026-11-29~2027-01-01 은 「새 소식」). 단추는 하나(문 ministryVisible 그대로 · 기간 밖엔 줄째 없다 · NEW 배지도 따라간다)
// 💬 문의·응원·기도(2026-12-05 친구 「응원·기도·공감 → 문의·응원·기도로 바꿔 2027년 사역신청 현황 아래로」 · 2026-12-28 친구 「함께」 제일 앞으로 · 정정 공지 #72 답글을 받는 곳) — 단추는 하나(「새글 N」 배지도 따라간다)
// (📿 나의 기도노트는 2026-12-22 잠깐 「새 소식」 맨 위에 있었다 — 같은 날 「매일 기도-묵상」 맨 앞으로 옮겼다: HA_GROUPS 첫 묶음)
// 📝 헌금내역조회동의서(2026-12-11 친구 「첫화면 헌금내역조회동의서를 새소식 제일 위로」) — 단추는 하나(문 ocVisibleCached — 명단에 든 분 · 받는 기간에만 · 아니면 줄째 없다)
// 📋 헌금내역조회동의서 현황(2026-12-12) — 동의서 바로 아래(문 ocViewCached — 선거관리위원회가 정한 볼 분만 · 아니면 줄째 없다)
const HA_NEWS = ["open-offering-consent", "open-oc-view"];
function haGroupsFor() {
  return [{ title: "새 소식", ids: HA_NEWS }].concat(HA_GROUPS);
}
const HA_ROW_ICON = {
  "open-sermon-chat": "message", "open-meditation": "leaf", "open-navi": "book", "open-event-list": "medal", "open-album": "album", "open-ranking": "trophy",
  "open-ministry": "users", "open-ministry-view": "list", "open-ministry-history": "folder", "open-edu": "cap", "open-duty": "calendar", "open-menu-test": "list", "open-welcome": "user", "open-nf-card": "folder", "open-nf-check": "checkc", "open-nf-invite": "crown",
  "open-board": "heart", "open-prayer": "house", "open-cards": "mail", "open-psalm": "drop", "open-passages": "scroll", "open-pilsa": "pen", "open-quiz": "target",
  "open-pray-topics": "bookmark",   // 📿 나의 기도제목 2027(2026-12-21) — 책갈피(HA_ICON.bookmark · 새 그림 경로 없음)
  "open-people": "book",   // 🧑‍🤝‍🧑 성경 인물 찾기(2026-12-22) — HA_ICON.book
  "open-relay": "keyboard",   // ✍️ 릴레이 성경쓰기(2026-12-02) — 자판(따라 치기) · HA_ICON.keyboard 는 도구 칸 「카드 입력」과 같은 그림
  "open-offering-consent": "pen",   // 📝 헌금내역조회동의서(2026-12-11) — 쓰는 펜(필사 단추와 같은 그림 · 새 경로 없음)
  "open-oc-view": "list",   // 📋 헌금내역조회동의서 현황(2026-12-12) — 목록(사역신청 현황과 같은 그림)
  "open-praise": "music", "open-sermon-archive": "tv", "open-youtube": "play",
};
const HA_TOOL_ICON = { "toggle-ref-first": "bookmark", "toggle-card-input": "keyboard", "open-help-summary": "help", "open-alarm": "bell", "open-settings": "gear" };
function haSvg(name, cls) {
  return `<svg${cls ? ` class="${cls}"` : ""} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${HA_ICON[name] || HA_ICON.chev}"/></svg>`;
}
// 단추 한 줄을 시안 A 줄로 — 맨 앞 그림 글자를 떼고 [아이콘 칸][이름 + 배지][›(앱 밖이면 ↗ 상자)].
//   배지(NEW · 새글 · 진행 알약)는 .ha-sub 에 모은다 — 이름 옆에 자리가 있으면 오른쪽 끝, 없으면 이름 아래 줄.
//   (처음엔 배지를 이름과 나란히 두어 320px 「가을 말씀암송 동행」이 한 글자씩 꺾였다 — 2026-10-13 확인)
//   새글·진행 알약은 나중에 단추 끝에 붙으므로(applyStampPill · 새글 수) 지켜보다가 .ha-sub 로 옮긴다.
const HA_BADGE = ".new-badge, .board-new, .ev-pill";
// 격자 칸 이름(2026-12-22) — 칸이 좁아(한 줄 6자쯤) 2~8자. 전체 이름은 aria-label · title 에 그대로 둔다.
//   ⚠️ open-event-list 는 일부러 뺀다 — 이름이 날마다 바뀐다(eventLabelCached). 묶음 단추가 늘면 여기에도 한 줄(tests/home-grid.test.cjs 가 빠짐을 잡는다).
const HA_SHORT = {
  "open-pray-topics": "기도노트", "open-offering-consent": "헌금 동의서", "open-oc-view": "동의서 현황",
  "open-ministry": "사역 신청", "open-ministry-view": "사역 현황", "open-board": "문의·응원·기도", "open-cards": "말씀카드",
  "open-sermon-chat": "내게 주시는 말씀", "open-meditation": "매일 묵상",
  "open-album": "말씀 앨범", "open-ranking": "도전 순위",
  "open-ministry-history": "사역 확인", "open-edu": "교육 신청", "open-duty": "봉사 당번", "open-menu-test": "권한 시험", "open-welcome": "환영카드", "open-nf-card": "새가족 카드", "open-nf-check": "교육 현황", "open-nf-invite": "등록식",
  "open-prayer": "축복 기도문", "open-pilsa": "필사 노트", "open-relay": "릴레이 쓰기", "open-people": "인물 찾기",
  "open-psalm": "쉴만한 물가", "open-passages": "거하는 말씀", "open-navi": "주제별 암송", "open-quiz": "암송 퀴즈",
  "open-praise": "찬양", "open-sermon-archive": "설교", "open-youtube": "유튜브",
};
// 격자 다듬기(2026-12-24 · HOME_GRID_STYLE "solid") — 묶음 이름 → 아이콘 칸 색 이름(gold · navy · green · gray). CSS 가 [data-hue] 로 읽는다.
//   ⚠️ 묶음표(HA_GROUPS · HA_NEWS)에 칸을 더하지 않고 따로 둔다 — 시험 셋(pt-front · offering-consent-front · home-groups)이 묶음표 줄을 글자 그대로 견준다.
//   묶음을 더하거나 이름을 바꾸면 여기에도 한 줄(tests/home-grid.test.cjs 가 빠짐을 잡는다). 표에 없는 묶음은 남색(CSS 기본)으로 보인다.
const HA_HUE = { "새 소식": "gold", "매일 기도-묵상": "navy", "내 기록": "gold", "교회 생활": "green", "새가족부": "coral", "함께": "navy", "암송 과정": "green", "교회 사이트": "gray" };
// 윗부분 줄이기(2026-12-22 친구 「B안」 · 「이번 주 말씀 옆에 구절, 아직 안 함은 빼고」) — 격자일 때만(haApplyGrid 가 부른다).
//   노드를 옮길 뿐 글 · id · 연결은 그대로다. 크기는 CSS(.ha-grid 아래) — 좁은 폰(≤350px) · 글씨 크게는 두 단추를 옛 위아래로 되돌린다.
//   ① 오늘 알약(#user-info)을 인사 줄 아래로 — applyTodayStrip 이 id 로 찾아 다시 쓰므로 옮겨도 계속 갱신된다(크림 상자는 CSS 가 걷는다)
//   ② 「말씀 암송」 · 「말씀 도전」을 한 줄에(.ha-cta2 — 상자는 한 번만 · 둘째 단추 상자는 CSS 가 풀어 같은 줄에 둔다)
//   ③ 이번 주 말씀의 구절 표기(.ha-wref)를 「이번 주 말씀」 바로 옆으로 — 줄 하나를 아낀다. 「아직 안 함」 알약은 CSS 가 뺀다(친구)
//      설교 제목이 없어 구절 이름이 제목 자리를 채운 줄(.weekly-title)은 구절 표기와 겹치니 .is-ref 로 표시해 CSS 가 뺀다.
function haCompactTop(card) {
  const head = card.querySelector(":scope > .summary-headrow");
  const ui = card.querySelector(":scope > #user-info");
  if (head && ui) head.appendChild(ui);
  const go = card.querySelector(":scope > #go-list");
  const sub = card.querySelector(":scope > .summary-actions.sub-actions");
  if (go && sub && !card.querySelector(":scope > .ha-cta2")) {
    const pair = document.createElement("div");
    pair.className = "ha-cta2";
    go.before(pair);
    pair.append(go, sub);
  }
  const kicker = card.querySelector(".weekly-kicker");
  const wref = card.querySelector(".ha-wref");
  if (kicker && wref) kicker.after(wref);
  const title = card.querySelector(".weekly-title");
  if (title) {
    const wi = typeof getWeeklyVerseInfo === "function" ? getWeeklyVerseInfo() : null;
    if (!(wi && wi.verse && wi.verse.sermonTitle)) title.classList.add("is-ref");
  }
}
// 격자 다듬기(2026-12-24 · HOME_GRID_STYLE "solid") — 작은 묶음 나란히.
//   보이는 단추가 둘 이하(하나도 됨)인 묶음 둘이 위아래로 이어지면 한 줄에 반씩 놓는다. 위에서부터 보고, 짝이 된 묶음은 다시 쓰지 않는다.
//   여기서는 표시(.ha-half)만 한다 — 실제로 나란히 놓을지는 CSS(.ha-grid.ha-solid)가 정한다(3칸 모드: 좁은 폰 · 글씨 아주 크게에서는 안 놓는다).
function haPairPlan(counts) {   // [3, 3, 2, 2, 3] → [false, false, true, true, false]
  const half = counts.map(() => false);
  for (let i = 0; i + 1 < counts.length; i++) {
    const a = counts[i], b = counts[i + 1];
    if (a >= 1 && a <= 2 && b >= 1 && b <= 2) { half[i] = true; half[i + 1] = true; i++; }
  }
  return half;
}
function haPairGroups(card) {
  const groups = Array.from(card.querySelectorAll(".ha-group"));
  const counts = groups.map((g) => Array.from(g.querySelectorAll(".ha-row")).filter((b) => !b.hidden).length);
  const half = haPairPlan(counts);
  groups.forEach((g, i) => g.classList.toggle("ha-half", half[i]));
}
// 처음 한 번 표시하고, 단추가 늦게 생기거나 숨겨지면 다시 센다. ⚠️ 지켜보는 속성은 hidden 뿐 — class 를 지켜보면 .ha-half 를 붙일 때마다 다시 불린다.
function haWatchPairs(card) {
  haPairGroups(card);
  const wrap = card.querySelector(".ha-groups");
  if (!wrap || wrap._haPairObs || typeof MutationObserver !== "function") return;
  wrap._haPairObs = new MutationObserver(() => haPairGroups(card));
  wrap._haPairObs.observe(wrap, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
}
// 새해 격자(HOME_GRID) — applyHomeA 가 단추를 옮겨 담은 뒤 부른다. 클래스 하나(.ha-grid)로 CSS 가 4열 칸으로 바꾸고,
//   짧은 이름 · 묶음 칩(화면에서만 거름 — 서버·저장 없음)만 더한다. 단추 id · 연결 · 배지 · 문은 그대로.
//   ⚠️ 칩 줄은 2026-12-22 친구 「여길 숨겨봐」로 CSS 가 감춘다(만들기만 한다 · 되살리려면 style.css .ha-chips 의 display). 칩 선택은 저장하지 않는다 — 저장하면 줄이 숨은 채 거른 상태로 갇힌다.
function haApplyGrid(card) {
  const root = card.closest(".summary-screen") || card;
  root.classList.add("ha-grid");
  const solid = HOME_GRID_STYLE === "solid";   // 격자 다듬기(2026-12-24) — "card" 면 아래 덧붙임이 하나도 안 걸린다
  if (solid) root.classList.add("ha-solid");
  haCompactTop(card);   // 윗부분 줄이기(2026-12-22 친구 「B안」) — 아래 칩 · 이름 바꾸기와 상관없이 늘
  card.querySelectorAll(".ha-row").forEach((b) => {
    const lab = b.querySelector(".ha-label");
    if (!lab) return;
    const full = lab.textContent.trim();
    b.setAttribute("aria-label", full);
    b.title = full;
    if (HA_SHORT[b.id]) lab.textContent = HA_SHORT[b.id];
  });
  const groups = Array.from(card.querySelectorAll(".ha-group"));
  if (solid) {
    groups.forEach((g) => {
      const t = g.querySelector(".ha-group-title span");
      const hue = t && HA_HUE[String(t.textContent).trim()];
      if (hue) g.dataset.hue = hue;
    });
    haWatchPairs(card);
  }
  if (groups.length < 2) return;
  const bar = document.createElement("div");
  bar.className = "ha-chips";
  const chip = (key, text) => `<button type="button" class="ha-chip${key === "all" ? " on" : ""}" data-chip="${key}">${text}</button>`;
  bar.innerHTML = chip("all", "전체") + groups.map((g, i) => chip(String(i), g.querySelector(".ha-group-title span").textContent)).join("");
  bar.addEventListener("click", (e) => {
    const c = e.target.closest(".ha-chip");
    if (!c) return;
    bar.querySelectorAll(".ha-chip").forEach((x) => x.classList.toggle("on", x === c));
    const k = c.dataset.chip;
    groups.forEach((g, i) => { g.hidden = !(k === "all" || String(i) === k); });
  });
  card.querySelector(".ha-zone").insertBefore(bar, card.querySelector(".ha-groups"));
}
function haRow(b, ext) {
  if (b.classList.contains("ha-row")) return;
  b.classList.add("ha-row");
  let lab = b.querySelector(".act-tx");   // 「매일 기도-묵상」의 앞 둘(.summary-go) — 「내게 주시는<br>말씀」을 한 줄로
  if (lab) {
    lab.querySelectorAll("br").forEach((br) => br.replaceWith(" "));
    lab.classList.add("ha-label");
  } else {
    const t = b.firstChild;
    lab = document.createElement("span");
    lab.className = "ha-label";
    if (t && t.nodeType === 3) {
      const m = t.data.match(/^\s*(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*\uFE0F?)\s*/u);
      if (m) t.data = t.data.slice(m[0].length);
      b.insertBefore(lab, t);
      lab.appendChild(t);
    } else {
      b.insertBefore(lab, b.firstChild);
    }
  }
  const main = document.createElement("span");
  main.className = "ha-main";
  const sub = document.createElement("span");
  sub.className = "ha-sub";
  b.insertBefore(main, lab);
  main.appendChild(lab);
  main.appendChild(sub);
  const isBadge = (nd) => nd.nodeType === 1 && nd.matches(HA_BADGE);
  Array.from(b.children).forEach((x) => { if (isBadge(x)) sub.appendChild(x); });
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((nd) => { if (isBadge(nd)) sub.appendChild(nd); })))
    .observe(b, { childList: true });
  const tone = b.id === "open-event-list" ? " gold" : ext ? " plain" : "";
  b.insertAdjacentHTML("afterbegin", `<span class="ha-ic${tone}" aria-hidden="true">${haSvg(HA_ROW_ICON[b.id], "")}</span>`);
  b.insertAdjacentHTML("beforeend", haSvg(ext ? "ext" : "chev", "ha-trail"));
}
// 위쪽(2026-10-14 친구 — 시안 A Main.dc.html) — 인사 줄 오른쪽에 [🔔][⚙] · 인사 · 두 단추 아이콘 · 이번 주 말씀 카드.
//   맨 위 로고 띠(.page-header · 남색 띠 · 글씨 없는 로고 + 「오직 성경, 말씀이 답이다!」)는 **다른 화면과 같이 그대로 둔다**
//   (친구 「기존과 같이 청색으로」 — 같은 날 시안처럼 띠를 걷고 「로고 · 고척교회 / 오직 성경…」 머리 줄을 넣었다가 되돌렸다.
//    띠 자체는 그 뒤 친구가 샘플 ③을 골라 흰 상자 · 네 줄 → 남색 띠에 로고 + 구호 한 줄로 바꿨다 · index.html · style.css .logo-wrap).
//   🔔 알림 · ⚙️ 설정 단추는 아래 도구 칸에서 옮겨 온다 — id · 연결 · 종 강조(pulse) · 금색(알림)은 그대로. 도구 칸은 셋(구절 · 쓰기 · 도움말)이 된다.
//   인사는 왼쪽 맞춤 큰 글씨 · 두 단추 그림 글자는 선 아이콘(자리 · 크기 · 색은 그대로 — 10/11 「늘 같은 자리」) · 이번 주 말씀은 본문 명조 · 구절은 따로 한 줄.
//   ⚠️ 설명서의 「맨 아래 ⚙️ 설정 · 🔔 알림」 자리 말은 HOME_LAYOUT 을 따라 갈린다(copy-truth · MANUAL 「알림」 · 「글씨 크게 하기」 · 「내 이름 오른쪽」).
function haTop(card) {
  const head = card.querySelector(":scope > .summary-headrow");
  if (!head || head.querySelector(".ha-top-btns")) return;
  const btns = document.createElement("div");
  btns.className = "ha-top-btns";
  [["open-alarm", "bell"], ["open-settings", "gear"]].forEach(([id, ic]) => {
    const b = document.getElementById(id);
    if (!b) return;
    const cap = b.closest(".icon-cap");
    b.classList.add("ha-round");
    b.innerHTML = haSvg(ic, "");
    btns.appendChild(b);
    if (cap) cap.remove();
  });
  head.appendChild(btns);
  // 인사 — 끝의 🙌 는 뺀다(이모지 대신 글로)
  const hello = card.querySelector(".summary-hello");
  const last = hello && hello.lastChild;
  if (last && last.nodeType === 3) last.data = last.data.replace(/\s*🙌\s*$/u, "");
  // 「주님의 이름으로 환영합니다」 — 🔔 · ⚙ 옆에 두면 폭이 좁아 두 줄로 꺾였다(친구 2026-10-14) →
  //   이름 줄 아래로 꺼내 한 줄을 통째로 쓰게 한다(🔔 · ⚙ 는 이름 줄 오른쪽에만)
  const br = hello && hello.querySelector("br");
  if (br) {
    const w = document.createElement("div");
    w.className = "ha-welcome";
    let n = br.nextSibling;
    while (n) { const nx = n.nextSibling; w.appendChild(n); n = nx; }
    br.remove();
    head.appendChild(w);
  }
  // 두 단추 — 📖 · 🔥 → 선 아이콘 · 둘째 줄 끝 👏 · 🎉 는 뺀다(fitTodoSub 는 이 뒤에 돈다)
  const ti = card.querySelector("#go-list .todo-ic");
  if (ti) ti.innerHTML = haSvg("book", "ha-big-ic");
  const ci = card.querySelector("#go-challenge .act-ic");
  if (ci) ci.innerHTML = haSvg("flame", "ha-big-ic");
  const sub = card.querySelector("#go-list .todo-sub");
  if (sub) sub.innerHTML = sub.innerHTML.replace(/\s*(👏|🎉)\s*$/u, "");
  // 이번 주 말씀 — 「이번주」 → 「이번 주」 · 구절은 본문 괄호에서 꺼내 따로 한 줄(.ha-wref)
  const k = card.querySelector(".weekly-kicker");
  if (k) k.textContent = k.textContent.replace("이번주", "이번 주");
  const inref = card.querySelector(".weekly-inref");
  if (inref) {
    const wt = inref.closest(".weekly-text");
    const r = document.createElement("div");
    r.className = "ha-wref";
    r.textContent = inref.textContent.replace(/^\s*\(|\)\s*$/g, "");
    inref.remove();
    if (wt) wt.after(r);
  }
}
function applyHomeA() {
  const card = document.querySelector(".summary-screen.home-a .summary-card");
  if (!card || card.querySelector(".ha-groups")) return;
  const anchor = card.querySelector(":scope > .feat-actions");   // 이번 주 말씀 바로 아래 자리
  if (!anchor) return;
  haTop(card);   // 맨 위 머리 줄 · 인사 · 두 단추 아이콘 · 이번 주 말씀(2026-10-14) — 🔔 · ⚙ 를 도구 칸에서 먼저 옮긴다
  const wrap = document.createElement("div");
  wrap.className = "ha-groups";
  haGroupsFor().forEach((g) => {   // 맨 위에 「새 소식」(HA_NEWS) · 그 아래 HA_GROUPS
    const rows = g.ids.map((id) => document.getElementById(id)).filter(Boolean);
    if (!rows.length) return;   // 문이 닫힌 묶음(교회 생활 등)은 제목째 없다
    const sec = document.createElement("section");
    sec.className = "ha-group";
    sec.innerHTML = `<div class="ha-group-title"><span>${g.title}</span>${g.note ? `<span class="ha-note">${g.note}</span>` : ""}</div><div class="ha-card"></div>`;
    const box = sec.querySelector(".ha-card");
    rows.forEach((b) => { haRow(b, !!g.ext); box.appendChild(b); });
    wrap.appendChild(sec);
  });
  // 바탕색 띠(.ha-zone) — 묶음 · (옛 이벤트 카드 자리) · 도구 칸을 한 띠에 담는다. 흰 카드가 흰 바탕에 묻혔다(친구 2026-10-13).
  //   카드 끝까지 닿게 CSS 가 바깥 여백을 음수로 당긴다 — 그래서 이 띠가 카드의 맨 마지막(보이는) 자식이어야 한다.
  const zone = document.createElement("div");
  zone.className = "ha-zone";
  anchor.parentNode.insertBefore(zone, anchor);
  zone.appendChild(wrap);
  const evBottom = card.querySelector(":scope > #event-slot-bottom");   // renderEventButton 은 id 로 찾는다 — 옮겨도 그대로 채워진다
  if (evBottom) zone.appendChild(evBottom);
  // 맨 아래 도구 칸 — 아이콘은 단추 밖(형제)에 둔다: 구절·쓰기 단추는 누를 때 제 글자(📕·⌨️)를 다시 쓰기 때문
  const tools = card.querySelector(":scope > .summary-icons-bottom");
  if (tools) {
    zone.appendChild(tools);
    tools.classList.add("ha-tools");
    tools.querySelectorAll(".icon-cap").forEach((cap) => {
      const b = cap.querySelector("button");
      const name = b && HA_TOOL_ICON[b.id];
      if (!name || cap.querySelector(".ha-tool-ic")) return;
      cap.classList.add("ha-tool");
      if (b.id === "open-alarm" || b.id === "open-settings") cap.classList.add("ha-tool-wide");
      cap.insertAdjacentHTML("afterbegin", haSvg(name, "ha-tool-ic"));
      // 쓰기 ↔ 카드 — 단추가 누를 때 제 글자(⌨️ · 👆)를 바꾸면 아이콘도 따라 바꾼다(친구 2026-10-13 「카드 아이콘이 안 바뀐다」)
      if (b.id === "toggle-card-input") {
        const sync = () => {
          const ic = cap.querySelector(".ha-tool-ic");
          if (ic) ic.outerHTML = haSvg(b.textContent.indexOf("👆") >= 0 ? "cards" : "keyboard", "ha-tool-ic");
        };
        sync();
        new MutationObserver(sync).observe(b, { childList: true, characterData: true, subtree: true });
      }
    });
  }
  if (homeGridOn()) haApplyGrid(card);   // 새해 격자(2026-12-22) — 아래 미리보기 줄 return 보다 먼저(모두의 화면에서 걸리게)
  if (HOME_LAYOUT === "a") return;   // 모두의 첫 화면(2026-10-13~) — 미리보기 표시 줄은 달지 않는다
  const bar = document.createElement("div");
  bar.className = "hb-bar ha-bar";
  bar.innerHTML = `<span>🧪 첫 화면 A안 미리보기 · 이 기기에서만</span><button type="button" id="ha-off">원래 화면으로</button>`;
  const head = card.querySelector(":scope > .summary-headrow");
  card.insertBefore(bar, head ? head.nextSibling : card.firstChild);
  bar.querySelector("#ha-off").addEventListener("click", () => {
    try { localStorage.removeItem(HOME_A_KEY); } catch (e) {}
    renderSummary();
  });
}
// 이 기기만 옛 첫 화면(?home=old · 기본이 A안일 때) — 맨 위 표시 줄과 「새 화면으로」. 견주어 보기용
function applyHomeOldBar() {
  const card = document.querySelector(".summary-screen .summary-card");
  if (!card || card.querySelector(".ho-bar")) return;
  const bar = document.createElement("div");
  bar.className = "hb-bar ho-bar";
  bar.innerHTML = `<span>🕰️ 옛 첫 화면 · 이 기기에서만</span><button type="button" id="ho-off">새 화면으로</button>`;
  const head = card.querySelector(":scope > .summary-headrow");
  card.insertBefore(bar, head ? head.nextSibling : card.firstChild);
  bar.querySelector("#ho-off").addEventListener("click", () => {
    try { localStorage.removeItem(HOME_OLD_KEY); } catch (e) {}
    renderSummary();
  });
}

// 오늘치 캐시 — 하루 한 곡이고 모두가 같은 곡이라 어긋날 일이 없다.
//   ⚠️ 열쇠는 **한국 날짜**다. UTC 로 두면 밤에 캐시가 하루 일찍 만료된다.
function songDayKey() {
  const d = new Date(Date.now() + 9 * 3600 * 1000);
  return "song-" + d.toISOString().slice(0, 10);
}
function songCacheToday() {
  try { return JSON.parse(localStorage.getItem(songDayKey()) || "null"); } catch (e) { return null; }
}
function songCachePut(song) {
  try {
    localStorage.setItem(songDayKey(), JSON.stringify(song));
    // 어제 것들을 치운다(열쇠가 날마다 달라 그냥 두면 쌓인다)
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith("song-2") && k !== songDayKey()) localStorage.removeItem(k);
    }
  } catch (e) {}
}

// ⚠️ 이 저장소에는 타임아웃 헬퍼가 없다(js/api.js 에도 없다) — 여기서 만든다.
//    느린 통신에서 묵상 창이 이 왕복만큼 늦게 뜨는 것을 막는 것이 목적이다.
function withTimeout(p, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

// 오늘 곡 하나 — 캐시가 있으면 서버를 안 친다.
//   ⚠️ 부르는 쪽이 둘(첫 화면·묵상 창)이지만 **왕복은 하루 한 번**이어야 한다.
//      첫 화면이 먼저 그려지므로 대개 첫 화면이 채우고 묵상 창은 캐시를 쓴다.
function fetchTodaySong() {
  if (!songVisible() || !window.api || !api.getTodaySong) return Promise.resolve(null);
  const cached = songCacheToday();
  if (cached) return Promise.resolve(cached);
  return withTimeout(api.getTodaySong(), 1500)
    .then((r) => {
      const s = r && r.song;
      if (s) songCachePut(s);
      return s || null;
    })
    .catch(() => null);   // ⚠️ 반드시 삼킨다 — 묵상 창이 이 리젝션에 통째로 사라진다
}

// 첫 화면 단추 글자 — 캐시가 있으면 곡명까지, 없으면 「🎵 찬양」만.
//   ⚠️ 단추를 **나중에 생기게 하지 않는다.** 묶음 안에서 줄이 하나 늘면 성도님이 누르려던
//      자리가 밀린다. 자리는 처음부터 두고 글자만 채운다(renderEventButton 과 같은 생각).
function songBtnSuffix() {
  const s = songCacheToday();
  return s && s.song ? " · " + boardEsc(s.song) + " " : " ";
}
function fillSongButton() {
  const b = document.getElementById("open-song");
  if (!b) return;
  const s = songCacheToday();
  if (!s || !s.song) return;
  b.innerHTML = "🎵 찬양 · " + boardEsc(s.song) + ' <span class="ext-mark">↗</span>' + newBadge("song");
}
function loadTodaySong() {
  if (!songVisible()) return;
  fetchTodaySong().then((s) => { if (s) fillSongButton(); });
}
// 오늘의 찬양 — 팝업(모달)으로 연다(2026-09-23 저녁, 성도님이 실제로 써 보신 뒤
//   화면 그림과 함께 정해 주셨다: 전체 화면 대신 팝업으로 · 안내 두 줄 삭제 ·
//   아래 단추를 「유튜브로」·「닫기」 둘로). 같은 날 오전엔 전체 화면(옛 renderSongScreen)
//   이었다 — .superpowers/sdd/song-modal-brief.md 가 그 결정과 지켜야 할 것을 담고 있다.
//   ⚠️ 「앱 안에서 유튜브를 직접 재생하지 않는다」던 처음 결정(docs/notes/today-song.md)을
//      뒤집은 것이다 — 그 문서에 적힌 넷 중 ①(찬양 앱에 이미 플레이어가 있다)·
//      ④(유튜브 자체 UI로 나가는 길은 못 막는다)는 그대로 남는 위험이라, 화면을
//      openSongModal 하나로 최소화했다. ②·③(개인정보·보호자 재동의)은 문구로 대응한다.
//   ⚠️ 내 id 는 `myUserId()`로 얻는다. `loadUser()` 가 돌려주는 객체의 칸 이름은
//      `id` 가 아니라 **`user_id`** 다 — 직접 꺼내 쓰면 조용히 undefined 가 되어 기록이 안 쌓인다.
//   ⚠️ 곡을 못 받았으면(서버 지연·자정 넘어 캐시가 비었을 때) 보여 줄 영상이 없다 —
//      옛 동작 그대로 아카이브 홈을 새 탭으로 연다(단추가 죽지 않는다).
function openSongToday(song) {
  try {
    const uid = (typeof myUserId === "function") ? myUserId() : null;
    if (song && song.id && uid && api.logSongClick) api.logSongClick(uid, song.id).catch(() => {});
  } catch (e) {}
  if (!song || !song.id) { window.open("https://worship.onlybible.kr/", "_blank", "noopener"); return; }
  openSongModal(song);
}

// ── 오늘의 찬양 — 팝업 안 재생(파사드: 그림 먼저, 누르면 영상) ──────────────────
//   ⚠️ 이 저장소에 iframe 전례가 0건이다 — 아래 규칙은 전부 적대적 검토를 거친 것이라
//      바꾸려면 근거를 남긴다(.superpowers/sdd/embed-task-a-brief.md).
//   본보기는 showMeditationModal(.cheer-overlay > .cheer-card, wireModalConfirm) —
//   이 팝업도 같은 꼴을 따른다.
let songYtPlayer = null;   // 지금 화면의 YT.Player — onStateChange(엔드) 감지용
let songPop = null;        // 뒤로가기(popstate) 핸들러 — 나갈 때 뗀다
let songCur = null;        // 지금 화면에 걸린 곡 — 「유튜브로」가 참조한다
let songModalClose = null; // 지금 뜬 팝업을 완전히 닫는 함수 — 끝난 화면(songShowEnded)의
                            // 「닫기」도 같은 절차를 타야 해서 밖에서 부를 수 있게 둔다.

function openSongModal(song) {
  albumPlayStop();     // ⚠️ stopSpeaking() 만으로는 모자라다 — #ab-play-bar·body.ab-playing 이 남는다
  songYtPlayer = null;
  songCur = song || null;
  const hasVideo = !!(song && song.id);
  // 섬네일은 서버가 준 것을 먼저 쓰고, 없으면 유튜브 기본 썸네일 주소로 짐작한다.
  const thumb = boardEsc((song && song.thumbnail) ||
    (hasVideo ? "https://i.ytimg.com/vi/" + song.id + "/hqdefault.jpg" : ""));
  const metaParts = [song && song.choir, song && song.svc_date].filter(Boolean).map(boardEsc);

  const open = () => {
    if (document.querySelector(".cheer-overlay")) { setTimeout(open, 300); return; }
    const wrap = document.createElement("div");
    wrap.id = "song-modal";
    wrap.className = "cheer-overlay";
    wrap.innerHTML = `
      <div class="cheer-card dmsg-card" role="dialog" aria-modal="true">
        <div class="cheer-ref dmsg-badge">🎵 오늘의 찬양</div>
        <div class="song-media" id="song-media">
          ${thumb ? `<img class="song-thumb" id="song-thumb" src="${thumb}" alt="">` : ""}
          ${hasVideo ? `<button class="song-play" id="song-play">▶ 찬양 듣기</button>` : ""}
        </div>
        <div class="song-name">${boardEsc((song && song.song) || "오늘의 찬양")}</div>
        ${metaParts.length ? `<div class="song-meta">${metaParts.join(" · ")}</div>` : ""}
        <div class="song-modal-actions">
          <button class="summary-help" id="song-ext">유튜브로 <span class="ext-mark">↗</span></button>
          <button class="cheer-ok" id="song-close">확인</button>
        </div>
      </div>`;
    document.body.appendChild(wrap);
    if (SONG_LAYOUT === "a") applySongA(wrap);

    // 섬네일이 안 오면 회색 바탕(.song-media 자체 배경)만 남기고 단추는 그대로 둔다
    const thumbImg = document.getElementById("song-thumb");
    if (thumbImg) thumbImg.onerror = () => { thumbImg.style.display = "none"; };

    const playBtn = document.getElementById("song-play");
    if (playBtn) playBtn.addEventListener("click", songStartPlay);
    // ⚠️ **유튜브로 곧장 간다**(2026-09-23 저녁 성도님 결정) — 전에는 찬양 아카이브의 그 곡
    //    (`worship.onlybible.kr/?song=`)으로 보냈는데, 단추 이름이 「유튜브로」이므로 이름과 가는 곳을
    //    맞췄다. 설교 보기(app.js 의 `.watch`)와 같은 꼴이다.
    //    ⚠️ 찬양 아카이브의 `?song=` 딥링크는 그쪽에 그대로 살아 있다 — 다시 쓸 때 건들 것 없다.
    document.getElementById("song-ext").addEventListener("click", () => {
      const url = (songCur && songCur.id)
        ? "https://www.youtube.com/watch?v=" + encodeURIComponent(songCur.id)
        : "https://worship.onlybible.kr/";   // 곡을 모르면(여기까진 안 온다) 아카이브 홈
      window.open(url, "_blank", "noopener");
    });

    requestAnimationFrame(() => wrap.classList.add("show"));
    const close = () => { wrap.classList.remove("show"); setTimeout(() => wrap.remove(), 250); };

    // ⚠️ 팝업이 되며 「닫기」의 뜻이 달라졌다 — renderSummary() 로 뒤 화면을 갈아끼우지
    // 않는다. 뒤에 있던 화면이 그대로 남아 있으므로 덮개(overlay)만 걷어낸다.
    // fromPop: popstate(안드로이드 뒤로가기)로 이미 history 가 물러난 뒤인지 — 그때는
    // history.back()을 또 부르지 않는다(옛 songClose(fromPop)과 같은 규칙).
    let fromPop = false;
    const finish = () => {
      songStopPlayer();   // ① postMessage stopVideo → about:blank (나갈 때 세 단계 중 앞 둘)
      if (songPop) { window.removeEventListener("popstate", songPop); songPop = null; }
      if (!fromPop) { try { if (history.state && history.state.song) history.back(); } catch (e) {} }
      songModalClose = null;
      close();             // ② 덮개를 걷어낸다 — 뒤 화면은 손대지 않는다
    };
    // wireModalConfirm 이 Enter·Space·Escape 를 받고, 문서 캡처 단계 keydown 리스너를
    // 돌려준 done() 이 뗀다 — close()만 부르면 그 뒤로 키 입력이 통째로 먹힌다.
    const done = wireModalConfirm(document.getElementById("song-close"), finish);
    songModalClose = done;   // 끝난 화면(songShowEnded)의 「닫기」도 이 함수로 닫는다

    wrap.addEventListener("click", (e) => { if (e.target === wrap) done(); });

    // 안드로이드 「뒤로 가기」로도 나가지게 — 본보기는 prayFullOpen/Close(이 앱의 유일한 pushState)
    try { history.pushState({ song: 1 }, ""); } catch (e) {}
    songPop = () => { fromPop = true; done(); };
    window.addEventListener("popstate", songPop);
  };
  open();
}

// 🎵 오늘의 찬양 창 A안(2026-10-14 친구 「2」) — 창을 붙인 뒤 **옷만** 바꾼다(id · 연결 · 파사드 · 나갈 때 세 단계는 그대로).
//   매일 묵상 A 처럼 화면 아래에 붙은 넓은 판(손잡이 · 큰 그림) · 표는 음표 아이콘 · 「찬양 듣기」는 그림 한가운데 흰 알약 ·
//   곡명 진한 고딕 왼쪽 맞춤 · 「유튜브로」 테두리(⚠️ 한 줄 — 아이콘은 글 뒤에 · .song-modal-actions 주석) · 「확인」 남색.
//   ⚠️ 「▶ 찬양 듣기」라는 이름은 개인정보 안내 두 곳이 그대로 부른다 — 글은 「찬양 듣기」 그대로 두고 ▶ 만 그림으로.
function applySongA(wrap) {
  wrap.classList.add("sg-a");
  const badge = wrap.querySelector(".dmsg-badge");
  if (badge) badge.innerHTML = haSvg("music", "sg-ic") + "<span>오늘의 찬양</span>";
  const play = wrap.querySelector("#song-play");
  if (play) play.innerHTML = SSA_PLAY_SVG + "<span>찬양 듣기</span>";
  const ext = wrap.querySelector("#song-ext");
  if (ext) ext.innerHTML = "<span>유튜브로</span>" + haSvg("ext", "sg-ic");
}

// 「▶ 찬양 듣기」를 누른 그 순간에만 iframe 을 만든다 — 자동재생·느린 통신·구글로 나가는
// 요청·안드로이드 뒤로가기, 넷을 한 번에 푸는 수(브리프 참고). 도메인은 youtube-nocookie 로 못 박는다.
function songStartPlay() {
  const media = document.getElementById("song-media");
  if (!media || !songCur || !songCur.id) return;
  const src = "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(songCur.id) +
    "?autoplay=1&playsinline=1&rel=0&fs=0&enablejsapi=1&origin=" + encodeURIComponent(location.origin);
  media.innerHTML =
    `<iframe id="song-iframe" class="song-iframe" src="${src}" title="찬양 영상"
       allow="accelerometer; encrypted-media" referrerpolicy="strict-origin"></iframe>`;
  // ⚠️ iframe_api 스크립트도 누른 뒤에만 얹는다 — 처음부터 얹으면 youtube.com(nocookie 아님)으로
  //    요청이 나가 파사드의 근거가 무너진다. 이미 있으면 그대로 쓴다(두 번 안 얹는다).
  songLoadYtApi(() => {
    if (!document.getElementById("song-iframe")) return;   // 그새 화면을 나갔으면 만들지 않는다
    try {
      songYtPlayer = new YT.Player("song-iframe", {
        events: { onStateChange: (e) => { if (e.data === 0) songShowEnded(); } }
      });
    } catch (e) {}
  });
}

function songLoadYtApi(cb) {
  if (window.YT && window.YT.Player) { cb(); return; }
  const prev = window.onYouTubeIframeAPIReady;
  window.onYouTubeIframeAPIReady = () => { try { if (prev) prev(); } catch (e) {} cb(); };
  if (!document.getElementById("yt-iframe-api")) {
    const s = document.createElement("script");
    s.id = "yt-iframe-api";
    s.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(s);
  }
}

// rel=0 은 추천을 끄지 못한다(2018년부터 「같은 채널로 한정」일 뿐) — 우리 채널이 「고척교회」라
// 3분 찬양이 끝나면 1시간짜리 전체예배 영상 타일이 뜬다. 그래서 ENDED(0) 순간 우리 화면으로 덮는다.
function songShowEnded() {
  const media = document.getElementById("song-media");
  if (!media) return;
  songYtPlayer = null;
  media.innerHTML =
    `<div class="song-ended">
       <button class="summary-help" id="song-replay">🔁 다시 듣기</button>
       <button class="summary-help" id="song-ended-close">확인</button>
     </div>`;
  const rp = document.getElementById("song-replay");
  if (rp) rp.addEventListener("click", songStartPlay);
  if (rp && SONG_LAYOUT === "a") rp.innerHTML = haSvg("replay", "sg-ic") + "<span>다시 듣기</span>";
  const ec = document.getElementById("song-ended-close");
  // ⚠️ 팝업 자체를 닫아야 한다(옛 songClose(false) 대신 openSongModal 이 남겨 둔
  //    songModalClose — 같은 절차를 타야 나갈 때 세 단계·popstate 정리가 함께 된다).
  if (ec) ec.addEventListener("click", () => { if (songModalClose) songModalClose(); });
}

// 나갈 때 세 단계 순서(고정) — ① postMessage 로 멈추라 명령 ② iframe 을 비운다 ③ 그다음 화면 전환.
//   ⚠️ 「화면을 바꾸면 소리가 멈춘다」는 사파리 가정이다 — Capacitor 는 AirPlay 재생을 켜 둬서
//      iframe 을 지워도 소리가 남을 수 있다(그래도 멈추라는 명령은 보낸다).
function songStopPlayer() {
  const iframe = document.getElementById("song-iframe");
  if (iframe) {
    try { iframe.contentWindow.postMessage(JSON.stringify({ event: "command", func: "stopVideo" }), "*"); } catch (e) {}
    try { iframe.src = "about:blank"; } catch (e) {}
  }
  songYtPlayer = null;
}

// ── 사역 신청: 기간에만 첫 화면에 뜬다 ──────────────────────────────
//   ⚠️ 상시 기능이 아니다. 기간(app_config.ministry)을 캐시해 두고 그 안에서만 보여 준다.
//      passagesPublic 과 같은 방식 — 첫 화면은 동기 렌더라 미리 받아 둔 값을 본다.
const MIN_PERIOD_KEY = "ministry-period";
function ministryPeriodCached() {
  try { return JSON.parse(localStorage.getItem(MIN_PERIOD_KEY) || "null"); } catch (e) { return null; }
}
function refreshMinistryPeriod() {
  if (!window.api || !api.getConfig) return;
  api.getConfig("ministry").then((d) => {
    try { localStorage.setItem(MIN_PERIOD_KEY, JSON.stringify((d && d.value) || null)); } catch (e) {}
  }).catch(() => {});
}
// 시험 참여자(2026-09-30) — 교회 어드민 「🧪 시험 참여자」 명단에 오른 계정은 기간 밖에도 첫 화면에 🤝 사역신청이 보인다.
//   계정마다 따로 담는다(한 기기에서 여러 분이 로그인한다). ⚠️ 모르면 숨긴다 — 캐시가 없으면 안 보인다.
const MIN_TESTER_KEY = "ministry-tester::";
function ministryTesterCached() {
  const u = loadUser();
  if (!u || !u.user_id) return false;
  try { return localStorage.getItem(MIN_TESTER_KEY + u.user_id) === "1"; } catch (e) { return false; }
}
function refreshMinistryTester() {
  const u = loadUser();
  if (!u || !u.user_id || !window.api || !api.ministryTester) return;
  const before = ministryTesterCached();
  api.ministryTester(u.user_id).then((d) => {
    if (!d || d.ok !== true) return;
    const now = !!d.tester;
    try { localStorage.setItem(MIN_TESTER_KEY + u.user_id, now ? "1" : "0"); } catch (e) {}
    dutyOpenIfWanted();   // 당번 알림으로 왔는데 시험 참여자 캐시가 뒤처져 있던 기기 — 이제 보이면 연다(아래 다시 그리기보다 먼저 · 열었으면 첫 화면 표식이 사라져 다시 그리지 않는다)
    // ⚠️ 값이 바뀌면 그 자리에서 다시 그린다(refreshEventOpen 과 같은 까닭) — 명단에 든 날 앱을 두 번 켜야 보이면 안 된다
    if (before !== now) {
      if (document.querySelector(".todo-go")) renderSummary();
      if (typeof kmSyncSettingBox === "function") kmSyncSettingBox();   // 💬 문이 "test" 일 때 🧪 명단이 늦게 와도 열린 설정에 칸이 생긴다(12-24)
      // 시험 회차(testOnly)는 user_id 가 testOnly 일 때만 실리므로, 테스터 여부가
      //   바뀐 그 자리에서 이벤트 목록도 다시 받아야 한다(2026-10-03) — 안 그러면
      //   방금 명단에 든 분이 앱을 한 번 더 켜야 「[시험] …」 단추가 보인다.
      refreshEventOpen();
    }
  }).catch(() => {});
}

// ── 이벤트 플랫폼: 볼 수 있는 회차가 있을 때만 첫 화면에 뜬다 ──────────────
//   ⚠️ 시편·사역신청은 app_config 를 게이트로 쓰는데, **이벤트는 회차 자료 자체가
//      게이트다**(설정 키를 하나 더 만들면 자료와 설정이 갈라진다 — 만든 세션의 결정).
//      첫 화면은 동기 렌더라 미리 받아 둔 값을 본다.
//   ⚠️ **모르면 숨긴다.** 통신이 안 되거나 서버가 아직 옛 판이면 캐시가 비는데,
//      그때 보이게 짜면 **눌러도 아무것도 없는 단추**가 뜬다. 「모른다」는 「있다」가 아니다.
//   ⚠️ `_evtPreview` 를 여기서 읽지 않는다 — 그 값은 선언 없이 나중에 대입되는
//      암묵 전역이라, 대입 전에 읽으면 ReferenceError 로 **첫 화면이 통째로 죽는다.**
//      미리보기(?preview=event)는 어차피 이 화면을 거치지 않고 곧장 들어간다.
const EVENT_OPEN_KEY = "event-open";
// 단추에 쓸 이름·말까지 함께 담는다. 예전에는 "1"/"0" 만 담았다.
//   {n: 회차 수, label: "썸머 써 바이블 조회"}
// ⚠️ 옛 값("1"/"0")이 폰에 남아 있을 수 있다 — 그때도 안 깨지게 읽는다.
const EVENT_LABEL_KEY = "event-label";
// 자격(도장) 회차 id — **개인정보가 아니다**(EVENT_LABEL_KEY 와 같은 취급).
// 진행은 여기 담지 않는다. 그건 event-stamp::<user_id> 다.
const EVENT_STAMP_ID_KEY = "event-stamp-id";
function eventOpenCached() {
  try { return localStorage.getItem(EVENT_OPEN_KEY) === "1"; } catch (e) { return false; }
}
// 첫 화면 단추에 쓸 말. 못 받았으면 예전 문구로 돌아간다(빈 단추보다 낫다).
function eventLabelCached() {
  try { return localStorage.getItem(EVENT_LABEL_KEY) || "이벤트 신청·명단"; }
  catch (e) { return "이벤트 신청·명단"; }
}
// 이 함수가 여러 번 겹쳐 불릴 수 있다(부팅·테스터 전환·로그인 직후가 짧은 간격으로
//   겹친다) — 응답이 도착 순서를 지키지 않으면 **옛 호출의 응답이 새 호출보다 늦게 와서
//   방금 받은 값을 덮어쓴다.** 세대 번호로 「내가 가장 최근 호출인가」를 본다(재검토 2026-10-03).
let eventOpenGen = 0;
function refreshEventOpen() {
  if (!window.api || !api.eventOpenList) return;
  const myGen = ++eventOpenGen;
  // user_id 는 **시험 참여자일 때만** 보낸다(2026-10-03) — 시험 회차(needs.testOnly)는
  //   서버가 user_id 를 받아야만 자격을 확인해 목록에 섞어 준다(index.ts eventOpenList).
  //   그 밖의 모든 성도님은 지금처럼 user_id 없이 불러 매 부팅 조회를 늘리지 않는다
  //   (내 등록까지 받으면 첫 화면 진입에 쓸데없는 조회가 하나 더 붙는다).
  const u = loadUser();
  // 응답이 왔을 때 로그인한 사람이 바뀌었는지 보려고 「부를 때의 user_id」를 따로 기억한다
  //   (아래 uid 는 비테스터면 ""로 비워 서버에 보내므로, 이 값과 같지 않을 수 있다).
  const callUid = (u && u.user_id) || "";
  const uid = (u && u.user_id && ministryTesterCached()) ? u.user_id : "";
  const before = eventOpenCached();
  const beforeLabel = eventLabelCached();
  api.eventOpenList(uid).then((d) => {
    // ⚠️ 더 최근 호출이 이미 있었으면 버린다 — 안 그러면 늦게 도착한 옛 응답이 최신 값을 덮는다.
    if (myGen !== eventOpenGen) return;
    // ⚠️ 부른 뒤 로그인한 사람이 바뀌었으면(로그아웃 포함) 버린다 — 테스터 uid 로 부른 응답이
    //   clearPersonalData 뒤에 도착해 **지운 시험 회차를 되살리면 안 된다**(Minor 2, 재검토 2026-10-03).
    const nowUid = (loadUser() || {}).user_id || "";
    if (nowUid !== callUid) return;
    const list = (d && d.events) || [];
    const n = list.length;
    try { localStorage.setItem(EVENT_OPEN_KEY, n > 0 ? "1" : "0"); } catch (e) {}
    // ⚠️ 이름과 「등록/조회」는 **서버가 정해서 내려준다**(shown·verb). 여기서 다시
    //    판단하면 성도 화면과 갈라진다 — 오늘만 그 부류를 셋 봤다.
    //    회차가 여럿이면 하나를 고를 수 없으니 묶어서 쓴다.
    // ⚠️ 「조회」는 안 붙인다(성도님 요청) — 눌러 보면 어차피 보는 것이라, 뭘 하는지
    //    꼭 알려야 하는 「등록」과 달리 없어도 헷갈리지 않는다. 짧아져서 좁은 폰에서
    //    한 줄로 들어오는 데도 도움이 된다.
    const label = n === 1
      ? [list[0].shown || list[0].title, list[0].verb === "등록" ? list[0].verb : ""]
          .filter(Boolean).join(" ")
      : (n > 1 ? "이벤트 " + n + "개" : "이벤트 신청·명단");
    try { localStorage.setItem(EVENT_LABEL_KEY, label); } catch (e) {}
    // 첫 화면 알약이 이걸 보고 eventStamps 를 **한 번만** 부른다(왕복을 둘로 늘리지 않으려고).
    // ⚠️ 둘 이상이면(시험 회차 + 진짜 회차가 함께 보일 때) testOnly 가 아닌 쪽을 고른다
    //    (js/events.js evtLoad 와 같은 규칙 · 2026-10-03) — 실제로는 진짜 자격 회차가
    //    하나뿐이라는 전제다. 전부 testOnly면 첫 번째를 쓴다.
    const stampEvs = list.filter((e) => e.needs && e.needs.eligibility);
    const stampPick = stampEvs.length
      ? (stampEvs.filter((e) => !e.testOnly)[0] || stampEvs[0])
      : null;
    try { localStorage.setItem(EVENT_STAMP_ID_KEY, stampPick ? stampPick.id : ""); } catch (e) {}
    // ⚠️ **값이 바뀌면 그 자리에서 다시 그린다.** 캐시만 고치고 두면 새로고침해야만
    //    반영된다 — 담당자가 회차를 내려도 성도님 화면에는 **눌러도 아무것도 없는
    //    단추**가 그대로 남는다(2026-09-10 실제로 그랬다: 친구가 「지금 뜨는데요」).
    //    여는 쪽도 같다 — 회차를 올린 날 성도님이 앱을 다시 켜야 보이면 안 된다.
    if ((before !== (n > 0) || beforeLabel !== label) &&
        document.querySelector(".todo-go")) renderSummary();
  }).catch(() => {});
}
function eventVisible() { return eventOpenCached(); }

// ── 가을 말씀암송 동행 — 개시 1회 안내 팝업(2026-10-10 · 친구) ──────────────
// 열린 자격(도장) 회차가 autumn-2026 이고, 아직 이 안내를 못 보신 분께 **첫 화면에서 한 번만**
//   무엇인지 알린다. 🏅 단추·NEW 배지와는 별도(처음 여는 분을 위한 한 번의 안내 창).
// ⚠️ 성도님께 하는 말은 어느 경우에도 참인 말만 — 하루 3번·한 주 3일·8주 중 4주(2026-11-06 친구 · 5 → 4 · need4.sql)·측정 10/11~12/5.
//    날짜에 기대는 말(「지금 시작해도 늦지 않아요 · 11/12까지」)은 넣지 않는다 — 이 창은 아무 날에나 처음 여시는 분께 뜬다.
// ⚠️ 전체 푸시 알림은 아니다(친구: 「알림은 나중에」) — 앱을 여신 분께만 보인다.
function autumnPopupSeen() { try { return localStorage.getItem("autumn-2026-popup") === "1"; } catch (e) { return false; } }
function markAutumnPopupSeen() { try { localStorage.setItem("autumn-2026-popup", "1"); } catch (e) {} }
function maybeAutumnPopup() {
  if (autumnPopupSeen()) return;
  if (!eventVisible()) return;                              // 열린 회차가 없으면 안 띄운다
  let evId = ""; try { evId = localStorage.getItem(EVENT_STAMP_ID_KEY) || ""; } catch (e) {}
  if (evId !== "autumn-2026") return;                       // 이 회차일 때만(다른 회차엔 안 뜬다)
  if (document.querySelector(".cheer-overlay")) return;     // 다른 팝업이 떠 있으면 다음 기회에
  markAutumnPopupSeen();                                    // 한 번만 — 뜨는 순간 표시(닫든 보든)
  const name = eventLabelCached() || "가을 말씀암송 동행";
  const wrap = document.createElement("div");
  wrap.className = "cheer-overlay";
  wrap.innerHTML = `
    <div class="cheer-card dmsg-card" role="dialog" aria-modal="true">
      <div class="cheer-ref dmsg-badge">🍂 ${boardEsc(name)}</div>
      <div class="autumn-pop-body">
        <p>올해 받은 말씀을 기억하고, 말씀 앞에 머무는 시간이에요.</p>
        <p><b>하루 3번</b> 말씀을 암송하면 그날 한 칸, <b>한 주에 3일</b>이면 그 주가 채워져요.
           <b>8주 가운데 4주</b>를 채워 함께하신 분께는 모두 <b>소정의 선물</b>을 드려요(네 주는 쉬어도 괜찮아요).</p>
        <p class="autumn-pop-when">10월 11일(주일)부터 12월 5일(토)까지 · 따로 신청하지 않으셔도 돼요</p>
      </div>
      <div class="song-modal-actions">
        <button class="summary-help" id="autumn-pop-later">나중에</button>
        <button class="cheer-ok" id="autumn-pop-go">지금 보기</button>
      </div>
    </div>`;
  document.body.appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add("show"));
  const close = () => { wrap.classList.remove("show"); setTimeout(() => { try { wrap.remove(); } catch (e) {} }, 250); };
  document.getElementById("autumn-pop-later").addEventListener("click", close);
  document.getElementById("autumn-pop-go").addEventListener("click", () => {
    close();
    markFeatSeen("stamp");
    if (typeof renderEventList === "function") renderEventList(null);
  });
  wrap.addEventListener("click", (e) => { if (e.target === wrap) close(); });
}

// EVENT_OPEN/LABEL/STAMP_ID 는 사람별이 아니라 **기기 공용**이다 — 그래서 신원이 바뀔 때
//   새로고침 없이는 저절로 안 바뀐다. clearPersonalData(로그아웃)와 「로그인 정보변경」
//   (entry-submit, 로그아웃 없이 다른 분이 될 때) 둘 다 이 helper 하나를 쓴다(2026-10-03
//   재검토 — 두 곳에 같은 코드를 중복해 두지 않는다).
// ⚠️ stampCache·todayCountCache·todayCountDay 도 함께 비운다(Important 2, 재검토 2026-10-03) —
//   메모리 변수라 uid 로 나뉘지 않고, applyStampPill·loadTodayCount 가 **동기로** 먼저
//   그려서 서버 응답이 오기 전 한 왕복(stampCache) 또는 **그날 내내**(todayCountCache 는
//   loadTodayCount 가 같은 날이면 Math.max 로 더 큰 값을 지킨다) 앞사람(또는 이전 신원) 것이
//   새 신원 화면에 보인다. 가을 말씀 동행이 todayCountCache 로 stampToday()(오늘 도장 칸)를
//   계산하므로 이 누출이 곧 도장 오표시로 이어진다.
// ⚠️ clearPersonalData 는 자기 몸체만 떼어 내 돌리는 순수 함수 검사가 있다
//   (tests/ministry-history.test.cjs) — 그 검사의 vm 컨텍스트에 이 함수의 **호출 횟수를 세는
//   스텁**을 넣어 뒀다(clearPersonalData 가 이것을 한 번 부르는지만 본다 · 검토 2026-10-03).
// ⚠️ TDZ — stampCache·todayCountCache·todayCountDay 는 이 함수보다 **파일 뒤쪽에서 let 으로**
//   선언된다. 그래서 이 함수는 **클릭 경로에서만**(로그아웃 · 「로그인 정보변경」 제출) 불러야 한다 —
//   스크립트가 끝까지 실행된 뒤라 걸리지 않는다. 부팅 중(최상위 코드·그 let 줄보다 앞서 도는 곳)에서
//   부르면 ReferenceError 로 첫 화면이 통째로 죽는다(재검토 2026-10-03 · 중복 합치며 빠졌던 경고를 되살림).
function resetEventDeviceCache() {
  [EVENT_OPEN_KEY, EVENT_LABEL_KEY, EVENT_STAMP_ID_KEY]
    .forEach((k) => { try { localStorage.removeItem(k); } catch (e) {} });
  // js/events.js 가 app.js 보다 먼저 실리므로 평소엔 있지만, 혹시 몰라 typeof 로 지킨다.
  if (typeof evtResetState === "function") evtResetState();
  stampCache = null;
  todayCountCache = null;
  todayCountDay = null;
}

// 첫 화면 단추 이름의 해 「2027년 사역신청」(2026-10-01 친구 요청) — 서버 app_config.ministry.year 를 캐시에서 읽는다.
//   없으면 2027(서버 ministryCfg 의 기본값과 같다). 해를 글자로 박지 않는다 — 다음 해 신청 때 설정만 바꾸면 따라간다.
function ministryYear() {
  const p = ministryPeriodCached();
  return Number(p && p.year) || 2027;
}
function ministryVisible() {
  if (location.search.indexOf("preview=ministry") >= 0) return true;   // 관리자 미리보기
  if (ministryTesterCached()) return true;                              // 시험 참여자(교회 어드민 명단 · 2026-09-30)
  const p = ministryPeriodCached();
  if (!p || !p.open || !p.close) return false;
  const today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);  // KST
  return today >= p.open && today <= p.close;
}
// 직분 목록 — 🤝 사역신청 화면(js/ministry.js)과 이벤트 플랫폼(js/events.js · 처음부터 실린다)이 함께 쓴다. 그래서 app.js 에 둔다(2026-10-12).
// ⚠️ 자유 입력으로 두면 「집사님」·「집사 」가 섞여 담당자가 교적과 맞대 볼 때
//    도로 사람 손일이 된다. 서버도 같은 목록으로 한 번 더 거른다.
// ⚠️ 서버(index.ts:3685)에 같은 목록이 한 벌 더 있다 — 한쪽만 고치면 갈라진다.
//    이벤트 플랫폼(js/events.js)도 이 목록을 그대로 빌려 쓴다.
//    2026-09-10: 옛 썸머 명단의 「사모님」 때문에 사모를 더했다.
const MIN_POSITIONS = ["성도", "집사", "권사", "안수집사", "장로", "전도사", "목사", "사모", "학생"];

// 걷은 스위치 둘(2026-10-12) — 동작은 그대로다(둘 다 이미 늘 같은 값이었다).
//   · MH_LIVE(2026-10-01 운영 반영 뒤 늘 true) — 「교회 생활」 묶음의 🤝·🗂️ 는 문(ministryVisible) 하나만 본다.
//   · MINISTRY_HIDE_ON_PLAY(2026-10-09 플레이 새 앱 출시 뒤 늘 false) · ministryHiddenOnPlay() — 플레이 앱도 웹·아이폰과 같은 문이다.
//   다시 플레이 앱에서만 숨길 일이 생기면 git 기록(이 줄 앞 판)을 볼 것 · docs/notes/ministry-history-check.md 「플레이스토어 앱에서 숨김」.
// 브라우저(크롬 등)의 보통 탭으로 열렸나 — matchMedia 가 없거나 던지면 「탭이 아니다」로 본다. 스토어 앱 안내(storeNudgeKind)가 쓴다.
function isBrowserTab() {
  try { return !!(window.matchMedia && window.matchMedia("(display-mode: browser)").matches); } catch (e) { return false; }
}

let passagesCache = null;
async function loadPassages() {
  if (passagesCache) return passagesCache;
  if (!window.api || !api.getPassages) return [];
  try { const d = await api.getPassages(); passagesCache = (d && d.passages) || []; }
  catch (e) { passagesCache = []; }
  return passagesCache;
}

// 진행 기록(로컬) — { [passageId]: { done:[0,1,...], completed:bool } }
const PASSAGE_KEY = "memorize-passage";
function passageProgKey() { const u = loadUser(); return `${PASSAGE_KEY}::${u && u.user_id ? u.user_id : "guest"}`; }
function loadPassageProg() { try { return JSON.parse(localStorage.getItem(passageProgKey()) || "{}"); } catch (e) { return {}; } }
function savePassageProg(obj) { try { localStorage.setItem(passageProgKey(), JSON.stringify(obj)); } catch (e) {} }
function passageDone(id) { const p = loadPassageProg()[id]; return p && Array.isArray(p.done) ? p.done : []; }
function passageCompleted(id) { const p = loadPassageProg()[id]; return !!(p && p.completed); }
function syncPassageProgress(id, cur) {
  const u = loadUser();
  if (!u || !u.user_id || !api.savePassageProgress) return;
  api.savePassageProgress(u.user_id, id, cur.done, !!cur.completed).catch(() => {});
}
function markLineDone(id, seq) {
  const all = loadPassageProg(); const cur = all[id] || { done: [], completed: false };
  if (!cur.done.includes(seq)) cur.done.push(seq);
  cur.t = Date.now(); // 기기 동기화 때 최신 판정용
  all[id] = cur; savePassageProg(all); syncPassageProgress(id, cur);
}
function markPassageCompleted(id) {
  const all = loadPassageProg(); const cur = all[id] || { done: [], completed: false };
  cur.completed = true; cur.t = Date.now();
  all[id] = cur; savePassageProg(all); syncPassageProgress(id, cur);
}
// 서버의 마디 진행을 로컬과 병합 — 여러 기기에서 진도가 같아지게.
// 본문별로 최신 쪽(로컬 t vs 서버 updated_at)이 이기고, 로컬이 최신이거나 서버에 없으면 다시 올린다.
async function pullPassageProgress() {
  const u = loadUser();
  if (!u || !u.user_id || !api || !api.getPassageProgress) return;
  let rows;
  try {
    const d = await api.getPassageProgress(u.user_id);
    if (!d || !d.ok) return; rows = d.progress || [];
  } catch { return; }
  const all = loadPassageProg();
  rows.forEach((r) => {
    const st = r.updated_at ? Date.parse(r.updated_at) || 0 : 0;
    const loc = all[r.passage_id];
    if (!loc || st >= (loc.t || 0)) {
      all[r.passage_id] = { done: Array.isArray(r.done) ? r.done : [], completed: !!r.completed, t: st };
    } else {
      syncPassageProgress(r.passage_id, loc); // 로컬이 최신(예: 오프라인 진행) — 서버를 따라잡게
    }
  });
  Object.keys(all).forEach((id) => { // 서버에 아예 없는 로컬 진행(과거 동기화 실패분)도 올려준다
    if (!rows.some((r) => String(r.passage_id) === String(id))) syncPassageProgress(Number(id), all[id]);
  });
  savePassageProg(all);
}
// '처음으로': 이 본문의 진행(마음에 둠·완주)만 초기화한다. 이미 통계에 남긴 활동 기록은 지우지 않는다.
// 지우는 대신 '빈 진행+시각'을 남겨야 기기 동기화 때 옛 진도가 되살아나지 않는다.
function resetPassageProgress(id) {
  const all = loadPassageProg(); all[id] = { done: [], completed: false, t: Date.now() }; savePassageProg(all);
  const u = loadUser();
  if (u && u.user_id && api && api.savePassageProgress) api.savePassageProgress(u.user_id, id, [], false).catch(() => {});
}
// 내 안에 거하는 말씀 활동을 통계에 반영 — 마디 1·2·3단계와 전체 이어서, 매 단계 통과마다 1회씩
// challenge_log(verse_no=null, learn-* 모드)로 기록해 일반 암송에 합산.
// (오늘 N회·출석/스트릭·랭킹에 들어가고, 구절별 통계는 verse_no null이라 제외됨)
function logPassageActivity(mode) {
  const u = loadUser();
  if (!u || !u.user_id || !api || !api.challenge) return;
  api.challenge(u.user_id, null, mode === "voice" ? "learn-voice" : "learn-typing").catch(() => {});
}

function kstDateParts(raw) {
  const d = raw ? new Date(raw) : new Date();
  if (isNaN(d.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d).split("-").map(Number);
  return { y: parts[0], m: parts[1], d: parts[2] };
}

function kstDayNumber(raw) {
  const p = kstDateParts(raw);
  if (!p) return null;
  return Math.floor(Date.UTC(p.y, p.m - 1, p.d) / 86400000);
}

function getWeeklyVerseInfo() {
  const dated = verses
    .map((verse) => ({ verse, day: kstDayNumber(verse.date) }))
    .filter((x) => x.day !== null)
    .sort((a, b) => a.day - b.day);
  if (!dated.length) return null;

  const today = kstDayNumber();
  let idx = -1;
  dated.forEach((item, i) => { if (item.day <= today) idx = i; });

  if (idx >= 0) {
    const current = dated[idx];
    const diff = today - current.day;
    return {
      verse: current.verse,
      label: "이번주 말씀",
      isCurrentWeek: diff <= 6,
      prevVerse: idx > 0 ? dated[idx - 1].verse : null, // 직전 주 구절 — 이번주 설교 미등록 시 묵상 대체용
    };
  }

  return {
    verse: dated[0].verse,
    label: "곧 시작할 말씀",
    isCurrentWeek: false,
    prevVerse: null,
  };
}

// 로그인 직후: 로컬 기록으로 요약 화면을 즉시 띄우고,
// 서버 동기화는 백그라운드로 진행한다(Apps Script 콜드 스타트로 화면이 지연되지 않도록).
// opts.fresh = 로그인 폼으로 방금 들어온 경우에만 true.
// 앱 실행 때마다 호출되는 경로(routeAfterLoad)에서는 축복 화면을 띄우지 않는다
// — 기존 성도님 전원에게 축복 카드가 뜨는 걸 막기 위함.
async function enterAfterLogin(opts) {
  // 보호자 확인(2026-10-01) — 어린 부서인데 아직 체크가 없으면 첫 화면·서버 동기화보다 먼저 묻는다.
  //   웹 로그인 폼은 거기서 이미 체크받으므로 여기 안 걸린다. 걸리는 것은 ① 아이폰 네이티브 로그인 화면
  //   (그 화면은 이 칸을 모른다 — ?firstLogin=1 이면 fresh) ② 이 기능 전부터 쓰시던 어린이(「다음에」 가능).
  //   「다음에」는 user_id 가 있는 분(②)에게만 — ①에서 확인 화면을 닫았다 다시 열면 fresh 가 사라지므로
  //   fresh 만 보면 안 된다(guardianRequired · 2026-10-01 검토 F2).
  const gdRequired = guardianRequired(loadUser(), !!(opts && opts.fresh));
  if (!(opts && opts.guardianAsked) && guardianPending(gdRequired)) {
    renderGuardianCheck(gdRequired, () => enterAfterLogin({ ...(opts || {}), guardianAsked: true }));
    return;
  }
  if (opts && opts.fresh && !blessingSeen()) {
    renderBlessing(() => { markBlessingSeen(); enterAfterLogin(); });
    return;
  }
  renderSummary(); // 로컬 진행 기록으로 곧바로 표시
  const uidBeforeSync = (loadUser() || {}).user_id || "";  // 아래 refreshMinistryTester 재호출 게이트에 쓴다
  refreshMinistryTester(); // 사역신청 시험 참여자(명단에 들면 첫 화면에 🤝 · 2026-09-30)
  refreshOcVisible();      // 📝 헌금내역조회동의서 문(명단에 들면 「교회 생활」에 단추 · 2026-12-11) — 서버가 판정, 값이 바뀌면 첫 화면을 다시 그린다
  loadHeartMessages(); // 축하 메시지(관리자 설정) 백그라운드 로드
  loadDailyMilestoneMessages(); // 10·20·30회 달성 응원 문구 백그라운드 로드
  maybeShowOldPlayAppNotice(); // 옛 테스트 앱(…memorize)으로 오신 분께 새 앱으로 옮기시라고(2026-10-09 · 그 실행에 한 번)
  maybeShowDailyMessage(); // 관리자 '오늘의 메시지'(공지·격려) 하루 1회

  // 서버(진도·복습) 동기화 후, 요약 화면이 아직 떠 있으면 갱신(복습 due 반영)
  await syncProgress();
  // ⚠️ 로그아웃(clearPersonalData)·「로그인 정보변경」(resetEventDeviceCache)이 EVENT_OPEN_KEY
  //   등 기기 공용 캐시를 비운 채로 남아 있으면, 다음 분의 테스터 여부가 이전과 같을 때
  //   (둘 다 아님 등) 바로 아래 refreshMinistryTester 의 「바뀌었을 때만」 분기가
  //   refreshEventOpen 을 다시 안 불러 🏅 단추가 **새로고침 전까지 영영** 안 뜬다
  //   (재검토 2026-10-03) — 키가 한 번도 안 채워진 상태(null)면 무조건 한 번 채운다.
  if (localStorage.getItem(EVENT_OPEN_KEY) === null) refreshEventOpen();
  // ⚠️ 위에서 부른 refreshMinistryTester() 는 그 시점에 user_id 가 아직 없어 조용히
  //   아무 일도 안 했을 수 있다(그 함수 자신이 !u.user_id 면 거른다). syncProgress 가
  //   user_id 를 새로 채웠거나 바꿨을 때만 한 번 더 불러 시험 참여자가 앱을 두 번 켜지
  //   않게 한다(재검토 2026-10-03) — 이미 로그인돼 있던 보통 재방문은 user_id 가 그대로라
  //   다시 안 불러 조회를 아낀다.
  if (uidBeforeSync !== ((loadUser() || {}).user_id || "")) { refreshMinistryTester(); refreshOcVisible(); }
  // 이 기기의 웹 푸시 구독을 지금 계정으로 맞춘다(「로그인 정보변경」 뒤 — js/push.js syncPushOwner · 구독이 없으면 아무것도 안 한다 · 기다리지 않는다)
  if (typeof syncPushOwner === "function") syncPushOwner();
  refreshKmState();   // 💬 카톡 묵상 연결 상태(앱 시작 · 로그인 뒤 한 번) — 칸이 보일 때만 묻는다(문이 닫혀 있고 연결한 적 없으면 아무것도 안 한다) · 첫 화면 띠 · 묵상 창 자리를 숨겨도 남긴다: 이 기기의 상태 기억(km-state)을 맞춰 둬야 문이 닫힌 뒤에도 연결한 분께 설정 칸(끄기)이 보인다(kmSlotShown · 최종 검토 고침 B front-4)
  if (document.getElementById("go-list")) renderSummary();
}

// ------------------------------------------------------------
// 첫 로그인 축복 인사 (사용자별 1회)
//   key: "memorize-blessing-seen::<사용자>" — 공용 기기에서도 각자 한 번씩 받도록
//   사용자별 키는 REVIEW_KEY·HEART_KEY와 같은 방식.
// ------------------------------------------------------------
const BLESS_KEY = "memorize-blessing-seen";

function blessKey() {
  const u = loadUser();
  if (!u) return BLESS_KEY;
  const id = u.type === "교구" ? `g|${u.gu}|${u.mok}|${u.name}` : `s|${u.bu}|${u.grade}|${u.name}`;
  return BLESS_KEY + "::" + id;
}
function blessingSeen() {
  if (!loadUser()) return true; // 사용자 정보 없으면 축복 화면 자체가 의미 없음
  try { return localStorage.getItem(blessKey()) === "1"; } catch { return true; }
}
function markBlessingSeen() {
  try { localStorage.setItem(blessKey(), "1"); } catch {}
}

function renderBlessing(next) {
  const u = loadUser();
  const appEl = document.getElementById("app");
  const affil = u.type === "교구"
    ? `${u.gu}-${u.mok}`
    : `${u.bu}${u.grade ? " " + u.grade : ""}`;

  appEl.innerHTML = `
    <div class="intro-screen bless-screen">
      <div class="intro-card bless-card">
        <div class="bless-affil">${affil}</div>
        <div class="intro-title bless-title"><b>${u.name}</b> 성도님,<br>환영합니다</div>
        <div class="bless-verse">
          여호와는 네게 복을 주시고<br>너를 지키시기를 원하며<br>
          여호와는 그의 얼굴을 네게 비추사<br>은혜 베푸시기를 원하며<br>
          여호와는 그 얼굴을 네게로 향하여 드사<br>평강 주시기를 원하노라
        </div>
        <div class="bless-ref">민수기 6:24-26</div>
        <div class="bless-msg">
          오늘부터 주의 말씀을 마음에 새기는<br>은혜의 여정을 함께해요. 🌿
        </div>
        <div class="bless-from">고척교회 제자양육부 신앙운동팀</div>
        <button class="intro-next bless-go" id="bless-go">아멘, 시작하기</button>
      </div>
    </div>`;

  document.getElementById("bless-go").addEventListener("click", next);
}

// 서버(시트)의 본인 기록을 받아 로컬 진행과 더 높은 단계로 병합.
// 이를 통해 다른 기기/브라우저에서 로그인해도 진도가 따라온다.
async function syncProgress() {
  const u = loadUser();
  if (!u) return false;
  // 보호자 확인 전인 어린이 새 계정은 서버에 묻지 않는다 — login 은 모르는 이름이면 계정을 만든다.
  //   enterAfterLogin 이 먼저 묻지만, 위젯·이벤트 주소처럼 그 길을 안 거친 화면의 「재확인」도 여기를 지난다.
  //   이미 서버 계정이 이어진 분(user_id 있음)은 그대로 동기화한다(「다음에」를 고르신 분 — 잠그지 않는다).
  if (needsGuardian(u) && !guardianOk(u) && guardianRequired(u, false)) return false;

  try {
    saveSyncStatus("checking", "서버 기록을 확인하고 있습니다.");
    const data = await api.login({
      type: u.type, gu: u.gu, mok: u.mok, bu: u.bu, grade: u.grade, name: u.name,
      previous_user_id: u.user_id,
      // 보호자 확인을 이 기기에서 받았으면 서버에 날짜를 남긴다(처음 한 번 — 이미 있으면 서버가 그대로 둔다)
      ...(needsGuardian(u) && guardianOk(u) ? { guardian_ok: true } : {}),
    });
    // 동기화 중 공용 기기의 사용자가 바뀌었다면 이전 사람의 응답을 적용하지 않는다.
    if (JSON.stringify(loadUser()) !== JSON.stringify(u)) return false;
    const profileChanged = applyServerUser(u, data);
    // 다른 기기에서 이미 보호자 확인을 받았으면 이 기기에서는 다시 묻지 않는다
    if (data && data.user && data.user.guardian_ok_at) markGuardianOk(loadUser());

    // 한글·영어 진도를 각각 병합한다(서버가 언어별로 따로 보관)
    let changed = profileChanged;
    [["ko", data.progress], ["en", data.progressEn]].forEach(([lang, srv]) => {
      const local = loadProgress(lang);
      let dirty = false;
      Object.keys(srv || {}).forEach((no) => {
        const serverStage = Number(srv[no]);
        const cur = local[no]?.stage || 0;
        if (serverStage > cur) {
          local[no] = { stage: serverStage, passed: true };
          dirty = true;
        }
      });
      if (dirty) {
        changed = true;
        try { localStorage.setItem(progressKey(lang), JSON.stringify(local)); } catch {}
      }
    });

    // 서버 복습 일정 병합(다른 기기에서 완료한 복습 예약 반영)
    mergeServerReviews(data.reviews || []);
    // "마음에 둠" 체크도 서버 기준으로 반영(구버전 응답이면 hearted 없음 → 건너뜀)
    if (Array.isArray(data.hearted)) mergeServerHearted(data.hearted);
    saveSyncStatus("success", changed ? "서버 기록을 가져와 반영했습니다." : "서버와 기록을 확인했습니다.");
    return changed;
  } catch {
    saveSyncStatus("error", "서버 연결에 실패했습니다. 기록은 이 기기에 저장되어 있습니다.");
    return false;
  }
}

// 관리자가 이름·소속을 바꿔도 이름 기반 로컬 진도(서버 미반영분 포함)를 이어간다.
function applyServerUser(previous, data) {
  if (!data.user_id) return false;
  const next = { ...previous, user_id: data.user_id };
  const fields = ["type", "gu", "mok", "bu", "grade", "name"];
  if (data.user && data.user.id === data.user_id) {
    fields.forEach(k => { next[k] = data.user[k] || ""; });
  }
  const changed = fields.some(k => (previous[k] || "") !== (next[k] || ""));
  // 사용자 번호가 다른 경우에는 다른 사람의 로컬 기록을 이전하지 않는다.
  const carry = (changed || previous.user_id !== data.user_id) &&
    (!previous.user_id || previous.user_id === data.user_id || data.merged_from === previous.user_id);
  const local = carry ? [loadProgress("ko"), loadProgress("en")] : null;
  const blessing = carry ? localStorage.getItem(blessKey()) : null;
  // 사용자 번호가 바뀌는 병합에서는 긴 본문의 서버/양쪽 기기 진도도 합친다.
  let mergedPassages = null;
  if (previous.user_id && previous.user_id !== data.user_id && data.merged_from === previous.user_id) {
    const getPassages = id => { try { return JSON.parse(localStorage.getItem("memorize-passage::" + id) || "{}"); } catch { return {}; } };
    mergedPassages = getPassages(data.user_id);
    const mergePassage = (id, record) => {
      const existing = mergedPassages[id] || {};
      mergedPassages[id] = { done: [...new Set([...(existing.done || []), ...(record.done || [])])].sort((a,b) => a-b),
        completed: !!(existing.completed || record.completed), t: Date.now() };
    };
    Object.entries(getPassages(previous.user_id)).forEach(([id, record]) => mergePassage(id, record));
    (data.merged_passage_progress || []).forEach(r => mergePassage(r.passage_id, { done: r.done_seq, completed: !!r.completed_at }));
  }
  saveUser(next);
  // 못 보낸 기록도 남는 번호로 옮긴다(회원 합치기로 번호가 바뀐 때만 — 다른 분의 줄은 건드리지 않는다)
  if (previous.user_id && previous.user_id !== data.user_id && data.merged_from === previous.user_id &&
      typeof saveOutboxRehome === "function") saveOutboxRehome(previous.user_id, data.user_id);
  if (local) {
    ["ko", "en"].forEach((lang, i) => {
      const merged = loadProgress(lang);
      Object.entries(local[i]).forEach(([no, record]) => {
        if (!merged[no] || Number(record.stage) > Number(merged[no].stage || 0)) merged[no] = record;
      });
      localStorage.setItem(progressKey(lang), JSON.stringify(merged));
    });
    if (blessing !== null) localStorage.setItem(blessKey(), blessing);
  }
  if (mergedPassages) localStorage.setItem("memorize-passage::" + data.user_id, JSON.stringify(mergedPassages));
  // 복습·마음에 둠은 이어지는 동기화에서 서버 자료로 복원한다.
  return changed;
}

// 복습은 서버가 소스 오브 트루스 — 서버 목록으로 로컬을 완전 교체(기기 간 동일)
function mergeServerReviews(reviews) {
  if (!reviews) return;
  const r = {};
  reviews.forEach((sv) => {
    // due_at: "YYYY-MM-DD..." → 앞 10자리(로컬 비교 형식과 동일)
    const next = String(sv.due_at || "").slice(0, 10);
    r[sv.verse_no] = { level: Math.max(0, (sv.box || 1) - 1), next };
  });
  saveReviewData(r);
}

// ------------------------------------------------------------
// 사용자 식별 정보 (localStorage)
//   key: "memorize-user"
//   교구:    { type:"교구",   gu, mok,  name, cid }
//   교회학교: { type:"교회학교", bu, grade, name, cid }
// ------------------------------------------------------------
const USER_KEY = "memorize-user";
const PRIVACY_CONSENT_KEY = "privacy-consent";

function hasPrivacyConsent() {
  try {
    return localStorage.getItem(PRIVACY_CONSENT_KEY) === "1";
  } catch {
    return false;
  }
}

function savePrivacyConsent() {
  try {
    localStorage.setItem(PRIVACY_CONSENT_KEY, "1");
  } catch {
    /* 저장 실패 무시 */
  }
}

function loadUser() {
  try {
    const u = JSON.parse(localStorage.getItem(USER_KEY));
    return u && u.name ? u : null;
  } catch {
    return null;
  }
}

function saveUser(user) {
  if (!user.cid) {
    user.cid =
      (window.crypto && crypto.randomUUID && crypto.randomUUID()) ||
      "c" + Date.now().toString(36);
  }
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

function clearUser() {
  localStorage.removeItem(USER_KEY);
}

// 공용 기기에서 넘겨주기 전에 이 기기에 남은 "그 사람" 흔적을 모두 지운다.
// 화면 밝기·글씨 크기·듣기 속도 같은 기기 설정은 다음 사람에게도 그대로 쓸모가 있어 남긴다.
// 서버 기록은 건드리지 않으므로 같은 이름으로 다시 들어오면 진도가 그대로 복구된다.
function clearPersonalData() {
  // 상수들이 이 함수보다 아래에서 선언되므로 호출 시점에 목록을 만든다
  [
    USER_KEY, PRIVACY_CONSENT_KEY, PROGRESS_KEY, PROGRESS_KEY + "-en", SYNC_STATUS_KEY, REVIEW_KEY,
    HEART_KEY, PASSAGE_KEY, DAILY_MILESTONE_KEY, BLESS_KEY, EVENT_ENTERED_KEY,
    "board-seen", "album-checked", RANK_SCOPE_KEY,
    "cardSent:v1",   // 🎓 카드를 보낸 받는 사람 이름 · 말씀(js/pray-share.js CARD_SENT_KEY — 그 파일은 늦게 실려 이름을 글자로 적는다)
    "save-outbox:v1",   // 못 보낸 기록(SAVE_OUTBOX_KEY — 줄마다 계정 번호가 들어 있다 · 못 보낸 줄은 함께 버려진다 · docs/notes/save-outbox.md)
  ].forEach((k) => { try { localStorage.removeItem(k); } catch {} });
  // 가을 말씀 동행(이벤트 플랫폼) 기기 공용 캐시(EVENT_OPEN/LABEL/STAMP_ID 키·stampCache·
  //   todayCountCache/Day·js/events.js 전역)는 resetEventDeviceCache() 하나로 비운다
  //   (2026-10-03 재검토 — 「로그인 정보변경」(entry-submit)과 중복되던 코드를 합쳤다 ·
  //   이유는 그 함수 바로 위 주석에 있다). ⚠️ 이 함수(clearPersonalData)는 몸체만 떼어
  //   내 돌리는 순수 함수 검사가 있어(tests/ministry-history.test.cjs), 그 검사의 vm
  //   컨텍스트에 resetEventDeviceCache 의 스텁(호출 횟수를 센다 — 한 번 불리는지 본다)을 넣어 뒀다.
  resetEventDeviceCache();
  // 🙋 봉사 당번 — 앞사람의 당번·내 당번(메모리)을 비우고, 그분 요청에 늦게 온 응답이 버려지게 한다(js/duty.js · 그 파일이 안 실렸어도 죽지 않게 typeof 로 지킨다)
  if (typeof dutyResetState === "function") dutyResetState();
  // 구절별 횟수(「총 N회」) 메모리 캐시 — 안 비우면 다음 분 첫 화면에 앞사람 총 횟수가 서버 응답이
  //   올 때까지 한 왕복 보인다(검토 2026-10-03). let 이 이 함수보다 뒤에 있지만 클릭 경로라 TDZ 와 무관하다.
  verseCountCache = null;
  // 가을 말씀 동행 진행 캐시 — user_id 별이라 목록에 못 적는다. 앞자리로 훑어 지운다.
  // 보호자 확인(guardian-ok:: · guardian-later::)·게시판 이용 규칙(board-rules::)도 사람별이라 같은 식으로 지운다.
  // 시험 참여자 표식(ministry-tester::<user_id> · MIN_TESTER_KEY)도 지운다(검토 2026-10-03) — ① 키 이름에
  //   앞사람 user_id 가 남는다(공용 기기) ② 남겨 두면 시험 참여자가 로그아웃 → 다시 실행 → 로그인했을 때
  //   refreshMinistryTester 가 「전에도 참」이라 값이 안 바뀐 것으로 보고 refreshEventOpen 을 안 불러,
  //   다음 실행까지 시험 회차 단추가 없다. 지우면 그 자리가 false → true 로 바뀌어 다시 부른다.
  //   📝 헌금내역조회동의서 문 캐시(oc-show-<user_id> · OC_SHOW_KEY)도 같은 까닭으로 지운다(2026-12-11 — 키에 앞사람 user_id 가 남는다) · 📋 현황 볼 분 캐시(oc-view- · OC_VIEW_KEY · 2026-12-12)도.
  // ⚠️ 다른 사람별 키(memorize-passage:: · memorize-daily-milestone:: · memorize-dailymsg::)는 여기서 안 건드린다 —
  //   다른 기능의 기록이라 그 기능을 맡은 쪽이 정할 일이다(2026-10-03 검토 「나중」).
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && (k.indexOf("event-stamp::") === 0 || k.indexOf("guardian-") === 0 || k.indexOf("board-rules::") === 0 || k.indexOf(KM_STATE_KEY) === 0 ||
                k.indexOf(MIN_TESTER_KEY) === 0 || k.indexOf(OC_SHOW_KEY) === 0 || k.indexOf(OC_VIEW_KEY) === 0)) {
        localStorage.removeItem(k);
      }
    }
  } catch {}
  // 이번 실행이 플레이스토어 앱이라는 표식(PLAY_SESSION_KEY)만은 다시 남긴다 — 사람이 아니라 창 이야기다(2026-10-02).
  //   안 남기면 맞춤 탭으로 열린 앱에서 「내 정보 지우기」 뒤 다음 분이 들어온 첫 화면에 앱 안인데도 스토어 앱 안내(storeNudgeKind)가 뜰 수 있다.
  const playSession = openedByPlayApp();
  let playPkg = null; try { playPkg = sessionStorage.getItem(PLAY_PKG_KEY); } catch {}
  try { sessionStorage.clear(); } catch {}
  if (playSession) { try { sessionStorage.setItem(PLAY_SESSION_KEY, "1"); } catch {} }
  if (playPkg) { try { sessionStorage.setItem(PLAY_PKG_KEY, playPkg); } catch {} }
}

// "사랑교구 3목장 김성도" / "초등부 김믿음"
function userLabel(u) {
  if (!u) return "";
  return u.type === "교구"
    ? `${u.gu}-${u.mok} ${u.name}`
    : `${u.bu} ${u.name}`;
}

// 아래 고정 단추의 글 — '무엇을 하는 단추인지'가 먼저다.
// 이름만 적혀 있으면 이름표처럼 읽혀 누르는 것인 줄 모르신다(어르신 실사용에서 확인).
// 동작을 크게 위에, 이름·횟수는 작게 아래에. 화면 낭독기는 aria-label로 이미 알려 주지만
// 눈으로 보는 분께는 그 말이 안 보였다.
function homeFabLabel(u, withTotal) {
  const act = `<span class="hf-act">🏠 첫 화면으로</span>`;
  if (!u) return act;
  const total = withTotal ? `<span id="nav-total" class="nav-total"></span>` : "";
  return act + `<span class="hf-sub">${userLabel(u)} 성도님${total}</span>`;
}

// 로그인 정보를 2줄로: { l1: 소속, l2: 이름 + "성도님" }
function userLines(u) {
  if (!u) return { l1: "", l2: "" };
  const l1 =
    u.type === "교구"
      ? `${u.gu} ${u.mok}목장`
      : `${u.bu}${u.grade ? " " + u.grade : ""}`;
  return { l1, l2: `${u.name} 성도님` };
}

// ------------------------------------------------------------
// 진행 상태 (localStorage) + 서버 백업
//   사용자(신원)별로 분리 저장한다. 키 = "memorize-progress::" + 신원식별자
//   신원식별자: 교구  → g|교구|목장|이름,  교회학교 → s|부서|학년|이름
//   → 로그인 정보를 바꾸면 다른 사람의 기록이 보이지 않는다.
// ------------------------------------------------------------
const PROGRESS_KEY = "memorize-progress";
const SYNC_STATUS_KEY = "memorize-sync-status";

// 현재 사용자 신원에 해당하는 진행 기록 저장 키
//   한글과 영어(NIV)는 서로 다른 암송이라 진도를 따로 센다 —
//   한글을 3단계까지 마쳤어도 영어로 처음 하면 1단계부터 시작한다.
//   영어는 키 뒤에 "-en"을 붙여 나눠 담는다(기존 한글 기록은 그대로).
function progressKey(lang) {
  const u = loadUser();
  const base = PROGRESS_KEY + (lang === "en" ? "-en" : "");
  if (!u) return base; // 사용자 없으면 기본 키(폴백)
  const id =
    u.type === "교구"
      ? `g|${u.gu}|${u.mok}|${u.name}`
      : `s|${u.bu}|${u.grade}|${u.name}`;
  return base + "::" + id;
}

// 그 구절을 지금 어느 언어로 암송하고 있는지 — 영어 본문이 없으면 늘 한글
function verseLang(no) {
  const v = (verses || []).find((x) => x.no === Number(no));
  return (v && typeof isEnMode === "function" && isEnMode(v)) ? "en" : "ko";
}

function syncStatusKey() {
  return SYNC_STATUS_KEY + "::" + progressKey();
}

function loadSyncStatus() {
  try {
    return JSON.parse(localStorage.getItem(syncStatusKey())) || { state: "idle" };
  } catch {
    return { state: "idle" };
  }
}

function saveSyncStatus(state, message) {
  const data = { state, message: message || "", at: new Date().toISOString() };
  try {
    localStorage.setItem(syncStatusKey(), JSON.stringify(data));
  } catch {
    /* 저장 실패 무시 */
  }
  updateSyncStatusView(data);
}

function syncTimeLabel(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function syncStatusMeta(status) {
  const s = status || loadSyncStatus();
  const at = syncTimeLabel(s.at);
  if (!POST_URL) return { cls: "local", title: "로컬 저장 중", detail: "서버 저장 주소가 없어 이 기기에만 기록됩니다." };
  if (s.state === "saving") return { cls: "saving", title: "서버 저장 중", detail: "방금 통과한 기록을 저장하고 있습니다." };
  if (s.state === "checking") return { cls: "saving", title: "서버 확인 중", detail: "다른 기기의 기록을 확인하고 있습니다." };
  if (s.state === "success") return { cls: "success", title: "동기화 완료", detail: `${at ? at + " · " : ""}${s.message || "서버에 기록되었습니다."}` };
  if (s.state === "error") return { cls: "error", title: "동기화 실패", detail: `${at ? at + " · " : ""}${s.message || "기록은 이 기기에 저장되어 있습니다."}` };
  return { cls: "idle", title: "동기화 대기", detail: "암송을 통과하면 서버에 자동 저장됩니다." };
}

function syncStatusHtml(compact = false) {
  const meta = syncStatusMeta();
  return `
    <div class="sync-status ${meta.cls} ${compact ? "compact" : ""}" id="sync-status">
      <div>
        <div class="sync-title">${meta.title}</div>
        <div class="sync-detail">${meta.detail}</div>
      </div>
      <button class="sync-retry" id="sync-retry" type="button">재확인</button>
    </div>`;
}

function updateSyncStatusView(status) {
  const el = document.getElementById("sync-status");
  if (!el) return;
  const meta = syncStatusMeta(status);
  el.className = `sync-status ${meta.cls}${el.classList.contains("compact") ? " compact" : ""}`;
  const title = el.querySelector(".sync-title");
  const detail = el.querySelector(".sync-detail");
  if (title) title.textContent = meta.title;
  if (detail) detail.textContent = meta.detail;
}

function setupSyncRetry(afterSync) {
  const btn = document.getElementById("sync-retry");
  if (!btn) return;
  btn.addEventListener("click", async () => {
    btn.disabled = true;
    const changed = await syncProgress();
    btn.disabled = false;
    if (typeof afterSync === "function") afterSync(changed);
  });
}

function loadProgress(lang) {
  try {
    return JSON.parse(localStorage.getItem(progressKey(lang))) || {};
  } catch {
    return {};
  }
}

function saveProgress(no, stage, mode = "typing", lang) {
  const L = lang || verseLang(no);
  const progress = loadProgress(L);
  const prev = progress[no]?.stage || 0;
  if (stage > prev) {
    // at: 통과한 날짜(말씀 앨범에 표시). 기존 기록엔 없을 수 있어 앨범에서 없으면 생략한다.
    progress[no] = { stage, passed: true, at: todayYmd() };
    try {
      localStorage.setItem(progressKey(L), JSON.stringify(progress));
    } catch {
      /* 저장 실패(시크릿 모드 등) 무시 */
    }
  }
  // 완료(3단계)한 구절은 복습 일정에 등록(복습은 언어를 가리지 않는다)
  if (stage === 3) ensureReviewScheduled(no);
  // 로컬 진행과 무관하게 통과 활동은 서버에 백업(집계용)
  postProgress(no, stage, mode, L);
}

function getPassedStage(no, lang) {
  return loadProgress(lang || verseLang(no))[no]?.stage || 0;
}

// 통과 단계를 Supabase(API 미들웨어)에 저장
function postProgress(no, stage, mode, lang) {
  const u = loadUser();
  if (!u || !u.user_id) return; // 첫 동기화 전이면 스킵(다음 로그인 때 서버 반영)
  bumpTodayCount(); // 오늘 N회 즉시 +1(서버 커밋 전에 실시간 반영)
  saveSyncStatus("saving", "통과 기록을 서버에 저장하고 있습니다.");
  const rec = saveRecNew(u.user_id, "saveProgress", { verse_no: no, stage, mode, lang: lang || verseLang(no) });
  saveOutboxAdd(rec);   // 보내기 전에 먼저 적는다 — 답이 오기 전에 앱이 닫혀도 다음에 열 때 다시 보낸다
  api.saveProgress(u.user_id, no, stage, mode, rec.p.lang, { cid: rec.cid })
    .then((d) => {
      saveOutboxDone(rec.cid);
      saveSyncStatus("success", "방금 통과한 기록이 서버에 저장되었습니다.");
      maybeShowDailyMilestone(d);
      saveOutboxFlushSoon(1000);   // 통신이 살아 있다 — 밀린 기록이 있으면 이때 보낸다
    })
    .catch((e) => {
      unbumpTodayCount(); // 저장 실패 → 낙관적 +1 취소(다시 보내져 들어가면 서버 수로 다시 맞춘다 — saveOutboxFlush)
      const kept = saveOutboxPut(rec, e);
      saveSyncStatus("error", kept ? "서버 저장에 실패했습니다. 기록은 이 기기에 남겨 두었고, 잠시 뒤 다시 보냅니다."
        : "서버 저장에 실패했습니다. 기록은 이 기기에 저장되어 있습니다.");
    });
}

// ── 못 보낸 기록 다시 보내기(2026-12-24 친구 「앞으로 빠지지 않으면 됩니다」 · docs/notes/save-outbox.md · 시험 tests/save-outbox.test.cjs) ──
//   사고: 12/24 아침 한 분이 51구절을 다 쓰셨는데 셋이 서버에 없었다 — 저장을 한 번만 시도하고, 실패하면 그 기록을 그대로 잃었다
//         (기기에는 「마침」으로 남아 화면은 멀쩡하고, 서버의 「오늘 N회」· 순위에서만 빠진다).
//   고침: 암송(postProgress) · 도전·복습(postChallenge) 저장을 보내기 전에 기기의 「못 보낸 기록」(localStorage save-outbox:v1)에 먼저 적고,
//         서버가 받았다고 답하면 지운다. 답을 못 받은 줄(실패 · 답이 오기 전에 앱이 닫힘)은 남아서 다시 보내진다.
//         다시 보내는 때 — 실패한 뒤 8초 · 30초 · 2분 · 5분마다 / 다른 저장이 성공한 직후 / 통신이 돌아왔을 때 / 앱으로 돌아왔을 때 / 앱을 열 때.
//   서버(api saveProgress · challenge): 기록마다 고유 번호 cid 로 두 번 넣지 않고, 다시 온 것(late)은 쓴 시각 at 으로 넣는다(이틀 안 — 그보다 늦게 온 것은 도착한 날로 · 이레까지 받는다).
//   ⚠️ 기록함의 줄에는 계정 번호(u)가 들어 있다 — 화면 · 오류 글 · 서버 로그에 내보내지 않는다. 다른 분으로 로그인하면 그분 것만 보낸다.
//      「내 정보 지우기」(clearPersonalData)가 기록함을 통째로 지운다(키 이름을 그 함수에 글자로 적었다 — 바꾸면 함께).
//   ⚠️ 버리는 것은 넷뿐이다 — 서버가 받음 · 이레 넘음 · 300줄 넘음 · 서버가 「이 기록은 안 받는다」(4xx)를 여덟 번.
//      서버 오류(5xx)와 통신 끊김은 세지 않는다 — 서버가 한동안 아파도 기록을 버리지 않는다(2026-12-24 검토: 5xx 를 세면 28분 장애에 다 버렸다).
//   ⚠️ 아래 「순수 함수」 구간은 시험이 잘라 node:vm 에서 돌린다 — 화면(document) · localStorage · 다른 함수를 쓰지 않는다.
// ── 못 보낸 기록 — 순수 함수 (여기부터) ──
const SAVE_OUTBOX_KEY = "save-outbox:v1";
const SAVE_OUTBOX_KEEP_MS = 7 * 86400000;   // 이레 — 서버가 늦은 기록으로 받아 주는 기간(SAVE_LATE_MAX_MS)과 같다. 넘으면 버린다(쓴 날로 세어 주는 폭은 이틀 — 서버 SAVE_LATE_BACK_MS)
const SAVE_OUTBOX_MAX = 300;                // 넘으면 오래된 것부터 버린다
const SAVE_OUTBOX_REJECTS = 8;              // 서버가 「안 받는다」(4xx)고 이만큼 답한 줄은 버린다(더 보내도 같다)
const SAVE_SENDING_MS = 30000;              // 방금 보내기 시작한 줄은 이 동안 다시 보내지 않는다(저장 부름은 20초에 끊긴다 — js/api.js SAVE_CALL_OPTS)
const SAVE_RETRY_STEPS = [8000, 30000, 120000, 300000];
// 기록마다 고유 번호 — 서버가 받는 꼴(글자·숫자·- 8~40자). 사람·기기를 가리키지 않는다.
function saveNewCid(nowMs, rnd) {
  return Math.floor(nowMs).toString(36) + "-" + Math.floor(rnd * 0xffffffffffff).toString(36).padStart(10, "0");
}
// 깨진 줄 · 이레 넘은 줄을 버리고, 가득 차면 오래된 앞쪽부터 버린다.
function saveOutboxTrim(list, nowMs) {
  if (!Array.isArray(list)) return [];
  const ok = list.filter((r) => {
    if (!r || typeof r.cid !== "string" || !r.u || !r.a || !r.p) return false;
    const t = Date.parse(r.at);
    return Number.isFinite(t) && nowMs - t <= SAVE_OUTBOX_KEEP_MS;
  });
  return ok.length > SAVE_OUTBOX_MAX ? ok.slice(ok.length - SAVE_OUTBOX_MAX) : ok;
}
// 실패한 까닭 — timeout(20초에 끊음) · http503(서버가 답은 했다) · net(통신이 끊김). js/api.js supaCall 이 e.timeout · e.status 를 싣는다.
function saveFailWhy(e) {
  if (e && e.timeout) return "timeout";
  const s = Number(e && e.status);
  return s ? "http" + s : "net";
}
// 서버가 답은 했는가 — 했으면 통신은 살아 있으니 뒤의 줄을 계속 보낸다(안 했으면 나머지도 같다 — 멈춘다).
function saveGotAnswer(why) { return /^http\d+$/.test(String(why || "")); }
// 다시 보내도 같은 답이 올 거절인가 — 4xx(잠깐 뒤 풀리는 408 · 429 는 빼고). 5xx · 통신 끊김 · 시간 초과는 기다리면 풀리므로 세지 않는다.
function saveIsReject(why) {
  const m = /^http(\d+)$/.exec(String(why || ""));
  const s = m ? Number(m[1]) : 0;
  return s >= 400 && s < 500 && s !== 408 && s !== 429;
}
// 지금 보낼 줄 — 그분의 줄 가운데, 방금 보내기 시작해 아직 답을 기다리는 것(s)은 뺀다. 시계가 뒤로 간 기기에서는 빼지 않는다.
function saveOutboxDue(list, userId, nowMs) {
  return list.filter((r) => r.u === userId && !(r.s && nowMs >= r.s && nowMs - r.s < SAVE_SENDING_MS));
}
function saveRetryDelay(step) {
  return SAVE_RETRY_STEPS[Math.max(0, Math.min(Number(step) || 0, SAVE_RETRY_STEPS.length - 1))];
}
// ── 못 보낸 기록 — 순수 함수 (여기까지) ──

let _saveFlushBusy = false;    // 보내는 중 — 겹쳐 보내지 않는다
let _saveFlushTimer = null;
let _saveFlushStep = 0;        // 연달아 못 보낸 횟수(간격을 늘린다)
// 저장 한 건 — a: 서버 액션 · p: 보낼 값 · at: 쓴 시각(다시 보낼 때 서버가 이 시각으로 넣는다)
function saveRecNew(userId, action, p) {
  return { cid: saveNewCid(Date.now(), Math.random()), u: userId, a: action, p, at: new Date().toISOString(), rej: 0, s: 0 };
}
function saveOutboxLoad() {
  try { const l = JSON.parse(localStorage.getItem(SAVE_OUTBOX_KEY)); return Array.isArray(l) ? l : []; } catch { return []; }
}
function saveOutboxStore(list) {
  try { localStorage.setItem(SAVE_OUTBOX_KEY, JSON.stringify(list)); return true; } catch { return false; }
}
// 보내기 전에 먼저 적는다(s = 보내기 시작한 때) → 적었으면 true. 시크릿 창처럼 저장이 막힌 기기는 false — 그때는 옛날처럼 기기 진도만 남는다.
function saveOutboxAdd(rec) {
  rec.s = Date.now();
  return saveOutboxStore(saveOutboxTrim(saveOutboxLoad().concat([rec]), Date.now()));
}
// 서버가 받았다 — 그 줄을 지운다.
function saveOutboxDone(cid) {
  const now = saveOutboxLoad();
  if (now.some((q) => q && q.cid === cid)) saveOutboxStore(now.filter((q) => !q || q.cid !== cid));
}
// 저장이 실패했다 — 그 줄에 까닭을 적고(먼저 적지 못했으면 지금 넣는다) 다시 보낼 때를 잡는다 → 기록함에 남았으면 true
function saveOutboxPut(rec, e) {
  const why = saveFailWhy(e);
  const now = saveOutboxLoad();
  const had = now.some((q) => q && q.cid === rec.cid);
  if (!had) {
    // 먼저 적은 줄이 없다 — 보내는 사이 「내 정보 지우기」가 기록함을 비웠을 수 있다. 지금 로그인한 분의 줄일 때만 다시 넣는다
    //   (안 그러면 지운 뒤에 앞사람 계정 번호가 든 줄이 되살아난다 · 2026-12-24 검증).
    const cu = loadUser();
    if (!cu || cu.user_id !== rec.u) return false;
  }
  const next = had ? now.map((q) => (q && q.cid === rec.cid ? { ...q, why, s: 0 } : q)) : now.concat([{ ...rec, why, s: 0 }]);
  const ok = saveOutboxStore(saveOutboxTrim(next, Date.now()));
  if (ok) saveOutboxFlushSoon(saveRetryDelay(_saveFlushStep));
  return ok;
}
// 회원 합치기로 이 기기의 계정 번호가 바뀌었다 — 옛 번호로 적어 둔 줄을 새 번호로 옮긴다(안 옮기면 보내지지 않고 이레 뒤 버려진다 · applyServerUser).
function saveOutboxRehome(fromId, toId) {
  if (!fromId || !toId || fromId === toId) return;
  const now = saveOutboxLoad();
  if (!now.some((q) => q && q.u === fromId)) return;
  saveOutboxStore(now.map((q) => (q && q.u === fromId ? { ...q, u: toId } : q)));
  saveOutboxFlushSoon(1000);   // 옮긴 줄을 곧 보낸다(옛 번호로는 못 보내고 있었다)
}
function saveOutboxFlushSoon(ms) {
  if (_saveFlushTimer) clearTimeout(_saveFlushTimer);
  _saveFlushTimer = setTimeout(saveOutboxFlush, Math.max(0, Number(ms) || 0));
}
async function saveOutboxFlush() {
  _saveFlushTimer = null;
  if (_saveFlushBusy) return;
  const u = loadUser();
  if (!u || !u.user_id || !window.api) return;
  // 이레 넘은 줄 · 깨진 줄을 여기서 실제로 지운다(누구의 줄이든 — 앞사람 계정 번호가 기기에 남지 않게).
  const raw = saveOutboxLoad();
  const all = saveOutboxTrim(raw, Date.now());
  if (all.length !== raw.length) saveOutboxStore(all);
  if (!all.some((r) => r.u === u.user_id)) { _saveFlushStep = 0; return; }
  const mine = saveOutboxDue(all, u.user_id, Date.now());
  if (!mine.length) { saveOutboxFlushSoon(SAVE_SENDING_MS); return; }   // 모두 방금 보낸 것 — 답이 왔는지 조금 뒤에 본다
  _saveFlushBusy = true;
  let sent = 0, cut = false;
  try {
    for (const r of mine) {   // 쓴 차례대로
      const x = { cid: r.cid, at: r.at, late: 1, why: r.why || "" };
      let gone = false, why = "";
      try {
        if (r.a === "challenge") await api.challenge(r.u, r.p.verse_no, r.p.mode, undefined, x);
        else await api.saveProgress(r.u, r.p.verse_no, r.p.stage, r.p.mode, r.p.lang, x);
        gone = true; sent++;
      } catch (e) {
        why = saveFailWhy(e);
        // 서버가 「이 기록은 안 받는다」(4xx)고 여러 번 답한 줄만 버린다. 서버 오류(5xx) · 통신 끊김은 세지 않는다 — 기다리면 풀린다.
        if (saveIsReject(why) && (Number(r.rej) || 0) + 1 >= SAVE_OUTBOX_REJECTS) gone = true;
      }
      // 기록함을 다시 읽어 고친다 — 보내는 사이에 새 줄이 들어왔을 수 있다.
      const now = saveOutboxLoad();
      saveOutboxStore(gone ? now.filter((q) => !q || q.cid !== r.cid)
        : now.map((q) => (q && q.cid === r.cid ? { ...q, why, s: 0, rej: (Number(q.rej) || 0) + (saveIsReject(why) ? 1 : 0) } : q)));
      if (!gone && !saveGotAnswer(why)) { cut = true; break; }   // 답이 없다(통신 끊김 · 시간 초과) — 나머지도 같다
    }
  } finally {
    _saveFlushBusy = false;
  }
  if (sent) {
    saveSyncStatus("success", `못 보냈던 기록 ${sent}건을 서버에 저장했습니다.`);
    try { loadTodayCount(u); } catch (_) {}   // 「오늘 N회」를 서버 수로 다시 맞춘다
  }
  const cu = loadUser();   // 보내는 사이 회원 합치기로 번호가 바뀌었을 수 있다(saveOutboxRehome) — 처음 잡은 번호로 세면 남은 줄을 못 본다
  const left = !!cu && saveOutboxTrim(saveOutboxLoad(), Date.now()).some((r) => r.u === cu.user_id);
  if (!left) { _saveFlushStep = 0; return; }
  _saveFlushStep = sent && !cut ? 0 : _saveFlushStep + 1;
  saveOutboxFlushSoon(saveRetryDelay(_saveFlushStep));
}
// 통신이 돌아왔다 · 앱으로 돌아왔다 — 곧 보내고, 그 한 번이 실패해도 간격을 처음(8초 · 30초 …)부터 다시 센다.
//   끊겨 있던 동안 늘어난 간격(5분)을 그대로 두면, 통신이 잡히기 직전의 첫 시도가 실패했을 때 5분 동안 「안 들어온 것」처럼 보인다
//   (2026-12-24 친구 비행기 모드 시험 — 끄고 나서 한동안 안 들어옴).
function saveOutboxWake(ms) {
  _saveFlushStep = -1;   // 다음 실패가 0 번째(8초)가 되게
  saveOutboxFlushSoon(ms);
}
// 통신이 돌아왔을 때 · 앱으로 돌아왔을 때 · 앱을 열고 조금 뒤(말씀 받기와 겹치지 않게) — 밀린 기록이 없으면 아무 일도 없다.
window.addEventListener("online", () => saveOutboxWake(1000));
document.addEventListener("visibilitychange", () => { if (!document.hidden) saveOutboxWake(2000); });
saveOutboxFlushSoon(6000);

// ------------------------------------------------------------
// 모달 확인 — 엔터 하나로 넘어가게 한다.
//
// okBtn.focus()만으로는 모자랐다. 이 모달들은 암송·도전을 마친 직후에 뜨는데,
// 그 순간 화면이 모달 아래에서 다시 그려지며(다음 구절·반복해서 쓰기 등)
// 입력칸이 포커스를 도로 가져간다. 그러면 엔터가 단추까지 오지 않는다.
// 그래서 두 겹으로 둔다.
//   1) 열려 있는 동안 문서에서 엔터를 직접 받는다(캡처 단계 — 입력칸이 먼저 먹지 않게)
//   2) 포커스도 한 번 더 잡아 준다(80ms 뒤 — 뺏겼으면 되찾는다)
// Space·Esc도 같이 받는다. 모달이 떠 있는 동안은 그 키들이 할 일이 달리 없다.
function wireModalConfirm(okBtn, close) {
  const done = () => {
    document.removeEventListener("keydown", onKey, true);
    close();
  };
  const onKey = (e) => {
    if (e.key !== "Enter" && e.key !== " " && e.key !== "Escape") return;
    e.preventDefault();
    e.stopPropagation();
    done();
  };
  document.addEventListener("keydown", onKey, true);
  if (okBtn) {
    okBtn.addEventListener("click", done);
    const focus = () => { try { okBtn.focus({ preventScroll: true }); } catch (e) { okBtn.focus(); } };
    focus();
    setTimeout(focus, 80);
  }
  return done;   // 바깥을 눌러 닫을 때도 이걸 부른다(리스너까지 정리된다)
}

// 오늘의 완료 10회 단위 응원 — 일반 암송(3단계 완료)·말씀 도전·복습을 모두 합산.
// 서버가 KST 기준 누적 횟수를 계산하고, 클라이언트는 같은 단계의 중복 표시만 막는다.
// ------------------------------------------------------------
const DAILY_MILESTONE_KEY = "memorize-daily-milestone";
let dailyMilestoneMessages = {};

// app_config.milestoneMessages = [{ count:10, message:"..." }, ...]
// 설정을 읽지 못했거나 해당 단계가 비어 있으면 기존 기본 문구를 사용한다.
function loadDailyMilestoneMessages() {
  if (!window.api || !api.getConfig) return;
  api.getConfig("milestoneMessages").then((d) => {
    const list = d && d.value;
    if (!Array.isArray(list)) return;
    const next = {};
    list.forEach((item) => {
      const count = Number(item && item.count);
      const message = String((item && item.message) || "").trim();
      if (count > 0 && count % 10 === 0 && message) next[count] = message;
    });
    dailyMilestoneMessages = next;
  }).catch(() => {});
}

function dailyMilestoneStorageKey() {
  const u = loadUser();
  const p = kstDateParts() || {};
  const day = [p.y, String(p.m || "").padStart(2, "0"), String(p.d || "").padStart(2, "0")].join("-");
  return `${DAILY_MILESTONE_KEY}::${u && u.user_id ? u.user_id : "guest"}::${day}`;
}

function dailyMilestoneMessage(count) {
  const custom = dailyMilestoneMessages[count];
  if (custom) return custom.replace(/\{count\}/g, String(count));
  if (count >= 50) return `${count}번의 귀한 암송이 쌓였어요!\n말씀을 향한 열정이 참 아름답습니다. 👑`;
  if (count >= 30) return `오늘 ${count}회 달성!\n꾸준히 말씀을 붙드는 모습이 정말 멋져요. 🔥`;
  if (count >= 20) return `벌써 오늘 ${count}번이나 말씀과 함께했어요!\n귀한 걸음을 힘껏 응원합니다. 🙌`;
  return `오늘 말씀 활동 ${count}회를 달성했어요!\n한 번 한 번의 수고가 귀한 열매가 됩니다. 🌱`;
}

// 응원창을 닫으면 손이 다시 키보드로 가야 한다 — 아직 비어 있는 첫 빈칸에 커서를 둔다.
// 반드시 클릭 핸들러 안에서 '동기적으로' 불러야 한다. setTimeout으로 미루면 사용자 제스처가
// 끊겨 iOS에서 키보드가 올라오지 않는다.
function focusFirstBlank() {
  const inputs = Array.from(document.querySelectorAll(".word-input:not([disabled])"));
  if (!inputs.length) return;                       // 암송 화면이 아니면 할 일 없음
  const target = inputs.find((el) => !el.value.trim()) || inputs[0];
  try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); }
}

function maybeShowDailyMilestone(data) {
  const count = Number(data && data.milestone);
  if (!count || count % 10 !== 0) return;
  const key = dailyMilestoneStorageKey();
  let shown = 0;
  try { shown = Number(localStorage.getItem(key) || 0); } catch {}
  if (shown >= count) return;
  try { localStorage.setItem(key, String(count)); } catch {}

  // '마음에 둠' 축하창과 겹치면 먼저 열린 창을 닫은 뒤 이어서 보여준다.
  const openWhenReady = () => {
    if (document.querySelector(".cheer-overlay")) {
      setTimeout(openWhenReady, 300);
      return;
    }
    const wrap = document.createElement("div");
    wrap.id = "daily-milestone";
    wrap.className = "cheer-overlay";
    wrap.innerHTML = `
      <div class="cheer-card" role="dialog" aria-modal="true" aria-labelledby="daily-milestone-title">
        <div class="cheer-icon">🎉</div>
        <div class="cheer-ref" id="daily-milestone-title">오늘 ${count}회 달성</div>
        <div class="cheer-msg">${boardEsc(dailyMilestoneMessage(count)).replace(/\n/g, "<br>")}</div>
        <button class="cheer-ok" id="daily-milestone-ok">계속 도전하기 💪</button>
      </div>`;
    document.body.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add("show"));
    const close = () => {
      focusFirstBlank();          // 제스처 안에서 즉시 — 닫자마자 이어서 칠 수 있다
      wrap.classList.remove("show");
      setTimeout(() => wrap.remove(), 250);
    };
    const okBtn = document.getElementById("daily-milestone-ok");
    const done = wireModalConfirm(okBtn, close);
    wrap.addEventListener("click", (e) => { if (e.target === wrap) done(); });
  };
  openWhenReady();
}

// ------------------------------------------------------------
// "이 말씀을 내 마음에 두었나이다" 체크 — 금배지 + 3단계 직행.
//   key: "memorize-hearted::<사용자>" → { "7": true, ... }
//   progress와 분리 저장: saveProgress가 progress[no]를 통째로 덮어써서
//   같이 두면 다음 통과 때 조용히 날아간다.
// ------------------------------------------------------------
const HEART_KEY = "memorize-hearted";

function heartKey() {
  const u = loadUser();
  if (!u) return HEART_KEY;
  const id = u.type === "교구" ? `g|${u.gu}|${u.mok}|${u.name}` : `s|${u.bu}|${u.grade}|${u.name}`;
  return HEART_KEY + "::" + id;
}
function loadHearted() {
  try { return JSON.parse(localStorage.getItem(heartKey())) || {}; } catch { return {}; }
}
function isHearted(no) {
  return !!loadHearted()[no];
}
// 체크/해제 → 로컬 즉시 반영 + 서버 저장(실패해도 로컬은 유지)
// "마음에 둠" 체크 시 감사·응원 메시지(랜덤). 암송의 수고를 격려한다.
// 기본값(폴백) — 관리자가 설정을 안 넣었거나 DB를 못 불러올 때 이걸 쓴다.
const HEART_MESSAGES_DEFAULT = [
  "말씀 한 구절을 마음에 새기셨네요 🌱\n그 수고를 주님이 기억하십니다.",
  "잘하셨어요! 오늘 새긴 말씀이\n삶의 길에 등불이 될 거예요 💛",
  "한 구절 한 구절, 성도님의 정성이\n마음의 밭에 씨앗으로 심겼어요 🌾",
  "수고 많으셨어요 🙌\n외운 말씀은 어디서도 빼앗기지 않는 보물이에요.",
  "마음에 새긴 이 말씀이\n힘든 날 성도님을 붙들어 줄 거예요 🤍",
  "귀한 걸음이에요 👑\n말씀을 사랑하는 그 마음, 참 아름답습니다.",
];
// 관리자 설정(app_config.heartMessages)을 1회 로드해 캐시. 실패·빈값이면 기본값 유지.
let heartMessages = HEART_MESSAGES_DEFAULT;
function loadHeartMessages() {
  if (!window.api || !api.getConfig) return;
  api.getConfig("heartMessages").then((d) => {
    const arr = d && d.value;
    if (Array.isArray(arr)) {
      const clean = arr.map((s) => String(s).trim()).filter(Boolean);
      if (clean.length) heartMessages = clean;
    }
  }).catch(() => {});
}

// 축하 모달 표시(체크 켤 때만). 확인 누르면 닫힘.
function showHeartCheer(verse) {
  const pool = heartMessages.length ? heartMessages : HEART_MESSAGES_DEFAULT;
  const msg = pool[Math.floor(Math.random() * pool.length)];
  const existing = document.getElementById("heart-cheer");
  if (existing) existing.remove();
  const wrap = document.createElement("div");
  wrap.id = "heart-cheer";
  wrap.className = "cheer-overlay";
  wrap.innerHTML = `
    <div class="cheer-card" role="dialog" aria-modal="true">
      <div class="cheer-icon">👑</div>
      <div class="cheer-ref">${boardEsc(verse.refShort || "")}</div>
      <div class="cheer-msg">${boardEsc(msg).replace(/\n/g, "<br>")}</div>
      <button class="cheer-ok" id="cheer-ok">아멘 🙏</button>
    </div>`;
  document.body.appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add("show"));
  const close = () => { wrap.classList.remove("show"); setTimeout(() => wrap.remove(), 250); };
  const okBtn = document.getElementById("cheer-ok");
  const done = wireModalConfirm(okBtn, close);
  wrap.addEventListener("click", (e) => { if (e.target === wrap) done(); }); // 바깥 탭 닫기
}

function setHearted(no, on) {
  const h = loadHearted();
  if (on) h[no] = true; else delete h[no];
  try { localStorage.setItem(heartKey(), JSON.stringify(h)); } catch {}
  const u = loadUser();
  if (u && u.user_id && window.api && api.saveHeart) {
    api.saveHeart(u.user_id, no, on, verseLang(no)).catch(() => {});
  }
}
// 로그인 시 서버의 체크 목록으로 로컬을 교체(기기 간 동일)
function mergeServerHearted(list) {
  const h = {};
  (list || []).forEach((no) => { h[no] = true; });
  try { localStorage.setItem(heartKey(), JSON.stringify(h)); } catch {}
}

// 2026-10-12 친구 — 「미시도 · 1단계 완료 · 2단계 완료 · 완료」 → 쉬운 말로(새로 오신 분께 「미시도」는 낯선 말이다).
//   말씀 목록 카드와 첫 화면 「이번주 말씀」 카드가 함께 쓴다. 도움말(renderHelp 「내 기록 & 진행 표시」)도 같은 말로.
const STATUS_LABEL = {
  0: { cls: "status-none", text: "아직 안 함" },
  1: { cls: "status-s1", text: "1단계 마침" },
  2: { cls: "status-s2", text: "2단계 마침" },
  3: { cls: "status-done", text: "다 마침" },
};
// 말씀 목록 보기 거르기(2026-10-12 · 디자인 시안 B) — 같은 세션 안에서는 화면을 다시 그려도 고른 것이 남는다.
// 2026-10-12 친구 — 칸은 외우는 걸음을 따라 「진행 → 마침 → 마음에 둠」 사다리로. **한 구절은 한 칸에만** 든다
//   (예전 첫 화면 네 칸 「마음에 둠 · 암송 · 진행중 · 미시도」와 같은 나눔 — 마음에 둔 구절은 「마침」에서 뺀다).
//   칸 이름은 짧게 — 큰 글씨·좁은 폰에서 「아직 안 / 함」으로 꺾였다(카드 칩은 「아직 안 함」 · 「1단계 마침」 그대로).
let verseListFilter = "all";
const VL_FILTERS = [
  { k: "all", label: "전체" },
  { k: "doing", label: "진행" },        // 1·2단계를 마침
  { k: "done", label: "마침" },         // 3단계까지 마침 · 아직 마음에 두지 않음
  { k: "heart", label: "마음에 둠", short: "마음둠" },   // 「이 말씀을 내 마음에 두었나이다」를 체크함 · 좁은 폰·큰 글씨에선 「마음둠」(style.css .vt-short)
  { k: "none", label: "안 함" },        // 1단계도 아직
];
function vlKind(stage, hearted) { return hearted ? "heart" : stage >= 3 ? "done" : stage > 0 ? "doing" : "none"; }
// 담당자 힌트 꼴로 본문에서 힌트를 만든다 — 첫 낱말은 그대로, 다음 두 낱말은 글자 수만큼 O(「주의 OOO O」).
//   운영 힌트 39개 가운데 33개가 이 규칙과 글자 하나까지 같았다(나머지는 쉼표를 한 글자로 센 것 · ㅇ 을 쓴 것 등).
//   담당자가 힌트를 비워 둔 구절 · 영어 모드(힌트는 한국어)에 쓴다.
function vlAutoHint(text) {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "";
  const mask = (w) => "O".repeat(Array.from(w.replace(/[.,!?·:;"'()…“”‘’]/g, "")).length || 1);
  return [words[0]].concat(words.slice(1, 3).map(mask)).join(" ");
}
const VL_EMPTY = {
  doing: "지금 진행 중인 말씀이 없어요.",
  done: "아직 마친 말씀이 없어요.<br>한 말씀씩 천천히 외워 보세요.",
  doneAllHeart: "마친 말씀은 모두 「마음에 둠」에 있어요 👑",
  heart: "아직 마음에 둔 말씀이 없어요.<br>3단계 화면의 「이 말씀을 내 마음에 두었나이다」를<br>체크하면 여기에 모여요.",
  none: "모든 말씀을 시작하셨어요 👏",
};

// ------------------------------------------------------------
// 복습 모드(간격 반복) — 주 단위. 완료(3단계)한 구절을 잊기 전에 다시 암송.
//   key: "memorize-review::<사용자>" → { "7": { level:2, next:"2026-07-15" }, ... }
//   간격(일): 3일 → 1주 → 2주 → 1개월 → 2개월 (복습할수록 길어짐)
// ------------------------------------------------------------
const REVIEW_KEY = "memorize-review";
const REVIEW_INTERVALS = [3, 7, 14, 30, 60];
// 한 번에 보여 줄 복습 구절 수. **상한이 아니라 묶음**이다 — 다 하면 그다음 묶음이
// 곧바로 기한이 된다(advanceReview 가 마친 구절을 즉시 다음 간격으로 밀기 때문).
// 2026-09-23 실측 — 복습한 날 그날 복습 구절 중위값이 3이고, 한 사람 평균 13.9건이
// 밀려 있었다(2,383건 중 73.6%를 21~40건 밀린 52명이 쥐고 있었다). 적체 자체가 벽이었다.
// ⚠️ 되돌리려면 이 값만 큰 수(999)로 바꾸면 자르기가 무효가 된다.
const REVIEW_BATCH = 3;

function reviewKey() {
  const u = loadUser();
  if (!u) return REVIEW_KEY;
  const id = u.type === "교구" ? `g|${u.gu}|${u.mok}|${u.name}` : `s|${u.bu}|${u.grade}|${u.name}`;
  return REVIEW_KEY + "::" + id;
}
function loadReview() {
  try { return JSON.parse(localStorage.getItem(reviewKey())) || {}; } catch { return {}; }
}
function saveReviewData(r) {
  try { localStorage.setItem(reviewKey(), JSON.stringify(r)); } catch {}
}
function ymdLocal(d) {
  const z = (n) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate());
}
function afterDaysStr(days) { const d = new Date(); d.setDate(d.getDate() + days); return ymdLocal(d); }

// 완료(3단계) 시 복습 일정 시작 (이미 있으면 유지)
// ⚠️ 쉴만한 물가(시편)는 복습에 넣지 않는다(성도님 결정 2026-09-13) — 열리는 날짜가
//    매일 달라져 복습 예정과 어긋나기 쉽다(no=1005가 실제로 그랬다: 예약은 됐는데
//    복습을 열 때는 그 편을 찾을 수 없어 단추를 눌러도 아무 일도 안 일어났다).
//    네비게이토(2001~ · 2026-10-13)도 넣지 않는다 — 판정은 js/psalm.js 의 isNonWeeklyNo(주간이 아님 · 서버와 같은 값).
//    ⚠️ isPsalmNo(물가 화면으로 보냄 · 1001~1999)로 되돌리지 말 것 — 네비게이토 예약이 조용히 쌓인다.
function ensureReviewScheduled(no) {
  if (isNonWeeklyNo(no)) return;
  const r = loadReview();
  if (!r[no]) { r[no] = { level: 0, next: afterDaysStr(REVIEW_INTERVALS[0]) }; saveReviewData(r); }
}
// 오늘까지 복습 예정인 구절No 목록 — renderSummary 의 개수 표시·startReview 의 큐·
// renderReviewDone 의 「더 남았나」 셋이 쓰므로, 각 호출부가 아니라 여기 한 곳에서만
// 거른다(2026-09-10 리뷰 지적).
// ⚠️ 2026-09-23부터: 기한이 된 것 **전부**가 아니라 최대 REVIEW_BATCH 개만,
//    next(기한) 오름차순(=가장 오래 밀린 것부터)으로 골라 돌려준다(아래 sort·slice).
function dueReviewNos() {
  const r = loadReview(); const t = ymdLocal(new Date());
  // ⚠️ 예전에 걸린 시편 예약이 남아 있으면 여기서 지운다(위 ensureReviewScheduled
  //    보다 먼저 쓰던 코드가 넣어 둔 것 — 새 예약은 이제 안 생기지만 이미 있던
  //    것은 스스로 안 없어진다).
  let purged = false;
  for (const key of Object.keys(r)) {
    if (isNonWeeklyNo(key)) { delete r[key]; purged = true; }   // 물가·네비게이토 — 위 ensureReviewScheduled 와 같은 판정
  }
  if (purged) saveReviewData(r);
  return Object.keys(r).filter((no) => r[no] && r[no].next <= t).map(Number)
    // ⚠️ 지금 verses 안에 없는 no(관리자가 지웠거나 번호가 바뀐 것)는 뺀다 — 안 그러면
    //    「오늘 복습 N구절」 단추가 뜨고도 눌러도 찾을 게 없어 아무 일도 없는 것처럼
    //    보인다(성도님 제보 2026-09-13 — "처음부터 안 나오게").
    .filter((no) => verses.some((v) => v.no === no))
    // ⚠️ 가장 오래 밀린 것부터. 전에는 정렬이 **아예 없어** Object.keys 의 정수 키
    //    순회(사실상 구절 번호순)에 암묵적으로 기대고 있었다. 그래서 번호가 큰 구절은
    //    30일을 밀려도 차례가 안 왔다(2026-09-23 실측 — 30일 이상 밀린 것 456건).
    // ⚠️ 서버 due_at 이 null 이면 next 가 빈 문자열이 된다(mergeServerReviews). 그대로
    //    정렬하면 「언제인지 모르는 것」이 「가장 오래 밀린 것」을 제치고 묶음 자리를
    //    차지한다 — 모르는 것을 오늘로 보아 오늘치와 나란히 세운다(위 필터의 「기한
    //    지남」 판정은 그대로 둔다 — 여기 정렬에서만 바꾼다).
    .sort((a, b) => {
      const na = r[a].next || t, nb = r[b].next || t;
      return na < nb ? -1 : na > nb ? 1 : a - b;
    })
    // 묶음으로 자른다. 여기 한 곳에서 자르면 첫 화면 숫자·큐 길이·완료 화면 숫자가
    // 저절로 같은 수가 된다(호출처는 renderSummary·startReview·renderReviewDone 셋).
    .slice(0, REVIEW_BATCH);
}
// 복습 완료 → 다음(더 긴) 간격으로
function advanceReview(no) {
  const r = loadReview();
  const level = Math.min(((r[no] && r[no].level) || 0) + 1, REVIEW_INTERVALS.length - 1);
  r[no] = { level, next: afterDaysStr(REVIEW_INTERVALS[level]) };
  saveReviewData(r);
  const u = loadUser();
  if (u && u.user_id) api.advanceReview(u.user_id, no).catch(() => {});
}

// 복습 기록에 쓸 mode 를 고른다.
// ⚠️ **음성을 먼저 가른다.** 복습은 타자와 음성이 **같은 콜백을 공유**하기 때문이다
//    (renderReview 가 setupChallengeTyping 과 setupVoice 에 같은 onDone 을 넘긴다).
//    도전은 두 콜백이 갈려 있어 음성이 "voice" 로 박혀 있지만 여기는 아니다 —
//    카드 여부를 먼저 보면 카드를 누르다 🎤 로 마친 기록이 review-typing-card 로 남아
//    「음성은 사실상 죽었다」는 판단 근거가 흔들린다.
// ⚠️ "review-" + mode 로 이어 붙이면 카드일 때 **review-card** 가 나온다. 이름에
//    typing 이 없어 순위·통계의 %typing% 집계에서 조용히 빠진다 — 반드시
//    review-typing-card 꼴이어야 한다(supabase/migrate_modes_review_card.sql).
// ⚠️ 「카드로 했다」의 기준은 isCardMode()(모드를 켠 상태)다 — 암송(saveProgress 의
//    isCardMode ? "card" : "typing")·시편(psalmStageDone)과 같은 정의라야
//    세 화면 숫자를 나란히 놓을 수 있다.
function reviewLogMode(mode) {
  // 옛 (mode || "voice") 방어를 지킨다. setupVoice 가 onPass("voice") 로 인자를
  // 주는 지금은 없어도 되지만, 누군가 onPass() 로 인자를 빠뜨리게 바꾸면 그 순간부터
  // 음성 복습이 조용히 review-typing 으로 기록된다 — 오류가 안 나 아무도 못 알아챈다.
  if (!mode || mode === "voice") return "review-voice";
  return isCardMode() ? "review-typing-card" : "review-typing";
}

// ------------------------------------------------------------
// 화면 0: 진입(식별) 화면 — 구분(교구/교회학교) 분기 입력
// ------------------------------------------------------------
// 목장 허용 형식: 숫자만(3, 99) 또는 "남성". 서버가 아닌 입력 폼에서만 검사한다
// — 서버에서 막으면 기존에 다른 표기로 가입한 분들이 로그인조차 못 하게 된다.
const MOK_RE = /^(\d+|남성)$/;

// ── 보호자 확인(2026-10-01) ─────────────────────────────────────
// 구글 플레이 대상 연령을 「13세 이상」으로 고르고, 어린이는 **보호자와 함께** 쓰는 앱으로 정리했다
// (자료/store/README.md 「구글 출시 심사 전 결정」 3절 · docs/notes/store-review.md). 한국 개인정보 보호법도
// 만 14세 미만은 법정대리인 동의가 필요하다 — 어린 부서로 들어오시면 「보호자(부모님)가 함께 확인했어요」를
// 한 번 체크하고, 서버에 그 날짜를 남긴다(users.guardian_ok_at · login 의 guardian_ok).
// ⚠️ 부서 목록은 **두 곳**(여기 · index.ts 의 같은 이름)이다 — tests/store-review.test.cjs 가 맞대 본다.
// 확인 방법(체크 한 번 + 날짜 기록)과 사랑부 포함은 2026-10-02 교회(친구) 확인 — 이대로 간다(docs/notes/store-review.md).
// ── 보호자 확인 — 순수 (여기부터) ──
//   · 늘 묻는 부서: 영아·유아·유치·유년·초등(초6 = 만 11~12세) · 사랑부(나이로 가를 수 없는 부서라 묻는다)
//   · 학년으로 가르는 부서: 중등부 1·2학년(중2 는 그해 생일 전까지 만 13세) — 학년에 숫자가 없으면 묻는다
//   · 묻지 않는 부서: 중등부 3학년(3월 새 학년에 이미 만 14세) · 고등부 · 청년부 · 교구
//   · 학년 칸에 교사·선생님 같은 말이 있으면 어른이다(그 부서 선생님이 부서로 들어오신 경우)
const GUARDIAN_BU = ["영아부", "유아부", "유치부", "유년부", "초등부", "사랑부"];
const GUARDIAN_GRADE_BU = { "중등부": [1, 2] };
const GUARDIAN_ADULT_WORDS = ["교사", "선생", "부장", "전도사", "강도사", "목사", "간사", "총무"];
function needsGuardian(p) {
  if (!p || typeof p !== "object" || String(p.type || "").trim() !== "교회학교") return false;
  const bu = String(p.bu == null ? "" : p.bu).trim();
  const grade = String(p.grade == null ? "" : p.grade).trim();
  if (GUARDIAN_ADULT_WORDS.some((w) => grade.includes(w))) return false;
  if (GUARDIAN_BU.indexOf(bu) >= 0) return true;
  const grades = Object.prototype.hasOwnProperty.call(GUARDIAN_GRADE_BU, bu) ? GUARDIAN_GRADE_BU[bu] : null;
  if (!grades) return false;
  const m = grade.match(/[0-9]+/);
  return !m || grades.indexOf(Number(m[0])) >= 0;
}
// 보호자 확인을 「다음에」 없이 꼭 받아야 하나 — 방금 로그인했거나(fresh), 이 기기에 서버 계정 번호(user_id)가 아직 없으면.
//   user_id 가 없다 = 서버 계정이 없거나 이 기기에 이어진 적이 없다 → 잃을 진도가 없고, 체크하면 바로 들어가니 잠금도 아니다.
//   ⚠️ fresh 만 보면 안 된다 — 아이폰 네이티브 로그인의 ?firstLogin=1 은 읽자마자 지워져서, 확인 화면에서 앱을 닫았다 열면
//      fresh 가 거짓이 된다. 그러면 「다음에」가 보이고, 누르면 guardian_ok 없이 login(= 모르는 이름이면 계정을 만든다)까지
//      갔다(2026-10-01 검토 F2). 저절로 새로고침(APP_BUILD 가 다를 때)도 같다.
function guardianRequired(u, fresh) {
  return !!fresh || !(u && u.user_id);
}
// ── 보호자 확인 — 순수 (여기까지) ──

// 이 기기에 남기는 것 — 신원(교회학교: s|부서|학년|이름 · progressKey 와 같은 꼴)마다
//   guardian-ok::<신원>    = 체크한 날(YYYY-MM-DD). 서버 login 응답에 guardian_ok_at 이 있어도 채운다.
//   guardian-later::<신원> = 「다음에 할게요」를 누른 날 — 그날은 다시 안 묻는다(이미 쓰시던 분만 · 새 계정은 못 미룬다)
// ⚠️ clearPersonalData 가 앞자리(guardian-)로 훑어 지운다 — 공용 기기에서 앞사람의 체크가 남지 않게.
const GUARDIAN_OK_KEY = "guardian-ok";
const GUARDIAN_LATER_KEY = "guardian-later";
function guardianIdent(u) {
  return u ? `s|${u.bu || ""}|${u.grade || ""}|${u.name || ""}` : "";
}
function guardianOk(u) {
  if (!u) return false;
  try { return !!localStorage.getItem(GUARDIAN_OK_KEY + "::" + guardianIdent(u)); } catch { return false; }
}
function markGuardianOk(u) {
  if (!u || !needsGuardian(u)) return;
  try { localStorage.setItem(GUARDIAN_OK_KEY + "::" + guardianIdent(u), todayYmd()); } catch {}
}
// 지금 물어야 하나 — required(guardianRequired: 방금 로그인 · user_id 없음)면 「다음에」를 보지 않는다
// (새 계정은 체크 전에 쓰기 시작하지 않는다)
function guardianPending(required) {
  const u = loadUser();
  if (!u || !needsGuardian(u) || guardianOk(u)) return false;
  if (!required) {
    try { if (localStorage.getItem(GUARDIAN_LATER_KEY + "::" + guardianIdent(u)) === todayYmd()) return false; } catch {}
  }
  return true;
}

// 보호자 확인 화면 — 웹 로그인 폼을 거치지 않은 분(아이폰 네이티브 로그인 화면 · 이미 쓰시던 어린이)께 한 번.
//   required=true(방금 로그인): 체크해야만 들어간다 — 그 전에는 서버에 계정을 만들지 않는다(syncProgress 가 뒤에 돈다).
//   required=false(이미 쓰시던 분): 「다음에 할게요」로 그날은 넘어간다 — 진도를 잃게 막지 않는다. 다음 날 다시 묻는다.
function renderGuardianCheck(required, next) {
  const u = loadUser();
  const appEl = document.getElementById("app");
  window.scrollTo(0, 0);
  const who = u ? `${boardEsc(u.bu || "")}${u.grade ? " " + boardEsc(u.grade) : ""} · ${boardEsc(u.name || "")}` : "";
  appEl.innerHTML = `
    <div class="intro-screen gd-screen">
      <div class="intro-card gd-card">
        <div class="intro-icon" aria-hidden="true">👨‍👩‍👧</div>
        ${who ? `<div class="bless-affil gd-affil">${who}</div>` : ""}
        <h2 class="intro-title gd-title">보호자(부모님)와 함께<br>확인해 주세요</h2>
        <p class="gd-body">
          만 14세 미만 어린이의 이름·부서·학년과 암송 기록을 저장하려면
          <b>보호자(부모님)의 동의</b>가 필요해요.<br>
          보호자께서 <b>개인정보 수집·이용 안내</b>를 함께 읽어 보신 뒤 아래에 체크해 주세요.
        </p>
        <button class="privacy-more gd-more" id="gd-more" type="button">개인정보 안내 자세히 보기</button>
        <label class="privacy-consent gd-consent">
          <input type="checkbox" id="gd-check"/>
          <span>보호자(부모님)가 함께 확인했어요.</span>
        </label>
        <div class="entry-error" id="gd-error" hidden></div>
        <button class="intro-next gd-go" id="gd-go" type="button">확인했어요</button>
        ${required ? "" : `<button class="intro-skip gd-later" id="gd-later" type="button">다음에 할게요</button>`}
      </div>
    </div>`;
  document.getElementById("gd-more").addEventListener("click", () => renderPrivacyInfo(() => renderGuardianCheck(required, next)));
  document.getElementById("gd-go").addEventListener("click", () => {
    if (!document.getElementById("gd-check").checked) {
      const e = document.getElementById("gd-error");
      e.textContent = "보호자(부모님)와 함께 읽어 보신 뒤 「보호자(부모님)가 함께 확인했어요」에 체크해 주세요.";
      e.hidden = false;
      return;
    }
    markGuardianOk(loadUser());   // 서버 기록은 이어지는 syncProgress(login 의 guardian_ok)가 남긴다
    next();
  });
  const later = document.getElementById("gd-later");
  if (later) later.addEventListener("click", () => {
    try { localStorage.setItem(GUARDIAN_LATER_KEY + "::" + guardianIdent(loadUser()), todayYmd()); } catch {}
    next();
  });
}

// ── 🔑 로그인 A안(2026-10-14 친구 「2안 — 세 칸으로 나눔」 + 「이름을 먼저」 · 샘플 자료/design/2026-10-14-login-sample · 스위치 LOGIN_LAYOUT) ──
//   renderEntryScreen 이 그리고 연결을 다 단 뒤 옮겨 담는다 — 입력 칸 · 칩의 id · name · 연결 · 확인(시작하기) · 보호자 확인은 그대로.
//   번호 붙은 흰 카드 셋: ① 이름 · ② 어디에 계세요?(구분 · 교구/부서 · 목장/학년) · ③ 안내 확인(개인정보 안내 · 동의 · 보호자 확인).
//   ⚠️ 글자는 하나도 안 바꾼다 — 개인정보 안내 · 동의 · 보호자 확인은 스토어 심사 문장이다(docs/notes/store-review.md · 스킬 copy-truth).
//   이름을 먼저 묻는 차례는 「로그인 방법」 안내(renderLoginHelp)도 같게 한다 · 시작하기의 확인도 이미 이름부터 본다.
function applyLoginA() {
  if (LOGIN_LAYOUT !== "a") return;
  const scr = document.querySelector("#app .entry-screen");
  const card = scr && scr.querySelector(".entry-card");
  if (!card || card.querySelector(".lg-sec")) return;
  scr.classList.add("lg-a");
  // 맨 위 — 제목 「성경말씀 암송하기」는 빼고 **올해 표어 말씀 한 줄만**(친구 2026-10-14 「말씀만 시편 119편 105절로 · 올해 표어라서」).
  //   맨 위 띠가 이미 무엇인지 말하고(로고 · 오직 성경, 말씀이 답이다!), 설정 → 로그인 정보변경에서도 같은 화면이 열린다.
  //   2027 표어 말씀은 index.html YEAR_MOTTO 한 곳에서 온다(그 날짜부터 window.MOTTO_NOW 가 있다 · 2026-12-27). 아래 시편은 그 전까지의 2026 말씀(더 옛것은 전에는 시 119:11 「내가 주의 말씀을 내 마음에 두었나이다」 — 옛 꼴 템플릿에는 그대로 있다).
  const head = document.querySelector("#app .entry-header");
  if (head) {
    head.classList.add("lg-a");
    const mt = head.querySelector(".entry-main-title");
    if (mt) mt.hidden = true;
    const st = head.querySelector(".entry-sub-title");
    const mn = window.MOTTO_NOW;
    if (st && mn) st.innerHTML = `${mn.verse.replace(/\n/g, "<br>")}<span class="lga-ref">${mn.refLong}</span>`;
    else if (st) st.innerHTML = `주의 말씀은 내 발에 등이요<br>내 길에 빛이니이다<span class="lga-ref">시편 119편 105절</span>`;   // 두 줄(옛 맨 위 띠와 같다 · 한 줄이면 320px 큰 글씨에서 잘렸다)
  }
  const help = document.getElementById("login-help");
  if (help) { setStripEmoji(help); help.insertAdjacentHTML("afterbegin", haSvg("help", "lga-ic")); }
  const pt = card.querySelector(".privacy-title");
  if (pt) pt.insertAdjacentHTML("afterbegin", haSvg("shield", "lga-ic"));
  const nameIn = document.getElementById("name");
  const nameF = nameIn && nameIn.closest(".entry-field");
  if (nameIn) nameIn.setAttribute("aria-label", "이름");   // 칸 제목 「이름」이 「성명」 라벨을 대신한다(라벨은 숨긴다)
  const typeF = card.querySelector("#type-row") && card.querySelector("#type-row").closest(".entry-field");
  const gu = document.getElementById("gu-fields"), school = document.getElementById("school-fields");
  const priv = card.querySelector(".privacy-box");
  const err = document.getElementById("entry-error");
  if (!nameF || !typeF || !gu || !school || !priv || !err) return;
  const sec = (n, t, cls) => {
    const s = document.createElement("section");
    s.className = "lg-sec" + (cls ? " " + cls : "");
    s.innerHTML = `<div class="lg-st"><span class="lg-n">${n}</span>${t}</div>`;
    return s;
  };
  const s1 = sec(1, "이름", "lg-name"), s2 = sec(2, "어디에 계세요?"), s3 = sec(3, "안내 확인");
  s1.append(nameF);
  s2.append(typeF, gu, school);
  s3.append(priv);
  err.before(s1, s2, s3);
}
function renderEntryScreen() {
  const u = loadUser() || { type: "교구" };
  const appEl = document.getElementById("app");
  window.scrollTo(0, 0); // 이전 화면(설정 등)의 스크롤 위치가 남지 않도록

  appEl.innerHTML = `
    <div class="entry-header">
      <h2 class="entry-main-title">성경말씀 암송하기</h2>
      <p class="entry-sub-title">내가 주의 말씀을 내 마음에 두었나이다</p>
    </div>
    <div class="entry-screen">
      <div class="entry-card">
        <div class="login-help-row">
          <button class="login-help-btn" id="login-help">❓ 로그인 방법</button>
        </div>
        <div class="entry-field inline">
          <div class="entry-label">구분</div>
          <div class="radio-row" id="type-row">
            ${["교구", "교회학교"].map((t) => `
              <label class="radio-chip">
                <input type="radio" name="type" value="${t}" ${u.type === t ? "checked" : ""}/>
                <span>${t}</span>
              </label>`).join("")}
          </div>
        </div>

        <!-- 교구 분기 -->
        <div id="gu-fields">
          <div class="entry-field">
            <div class="entry-label">교구</div>
            <div class="radio-row wrap">
              ${GU_LIST.map((g) => `
                <label class="radio-chip">
                  <input type="radio" name="gu" value="${g}" ${u.gu === g ? "checked" : ""}/>
                  <span>${g}</span>
                </label>`).join("")}
            </div>
          </div>
          <div class="entry-field inline">
            <div class="entry-label">목장</div>
            <input class="entry-input" id="mok" placeholder="숫자 또는 남성 (예: 3, 남성, 없으면 99)" value="${u.mok || ""}"/>
          </div>
        </div>

        <!-- 교회학교 분기 -->
        <div id="school-fields" hidden>
          <div class="entry-field">
            <div class="entry-label">부서</div>
            <div class="radio-row wrap">
              ${BU_LIST.map((b) => `
                <label class="radio-chip">
                  <input type="radio" name="bu" value="${b}" ${u.bu === b ? "checked" : ""}/>
                  <span>${b}</span>
                </label>`).join("")}
            </div>
          </div>
          <div class="entry-field inline">
            <div class="entry-label">학년</div>
            <input class="entry-input" id="grade" placeholder="예: 3학년" value="${u.grade || ""}"/>
          </div>
        </div>

        <div class="entry-field inline">
          <div class="entry-label">성명</div>
          <input class="entry-input" id="name" placeholder="이름" value="${u.name || ""}"/>
        </div>

        <div class="privacy-box">
          <div class="privacy-title">개인정보 수집·이용 안내</div>
          <p>
            성경말씀 암송 앱은 개인 암송 진도 저장과 교회 내 참여 통계를 위해
            이름, 소속, 암송 진행 기록, 복습 및 도전 참여 기록을 저장합니다.
            게시판·알림·이벤트·카톡으로 묵상 받기 등을 쓰실 때 더 모으는 것과 「오늘의 찬양」(유튜브) 안내는
            「자세히 보기」에 있습니다.
            수집된 정보는 암송 프로그램 운영 목적으로만 사용되며,
            운영 종료 또는 삭제 요청 시 정리됩니다.
          </p>
          <button class="privacy-more" id="privacy-more" type="button">자세히 보기</button>
          <label class="privacy-consent">
            <input type="checkbox" id="privacy-consent" ${hasPrivacyConsent() ? "checked" : ""}/>
            <span>위 개인정보 수집·이용 안내를 확인하고 동의합니다.</span>
          </label>
          <!-- 보호자 확인(2026-10-01) — 어린 부서(needsGuardian)를 고르면 나타난다. 체크해야 시작할 수 있다. -->
          <label class="privacy-consent guardian-consent" id="guardian-row" hidden>
            <input type="checkbox" id="guardian-consent" ${guardianOk(u) ? "checked" : ""}/>
            <span>보호자(부모님)가 함께 확인했어요.<small class="guardian-why">만 14세 미만은 보호자(부모님)의 동의가 필요해요. 보호자께서 위 안내를 함께 읽어 주세요.</small></span>
          </label>
        </div>

        <div class="entry-error" id="entry-error" hidden></div>
        <button class="entry-submit" id="entry-submit">시작하기</button>
      </div>
    </div>
  `;

  document.getElementById("login-help").addEventListener("click", () => renderLoginHelp(renderEntryScreen));
  document.getElementById("privacy-more").addEventListener("click", () => renderPrivacyInfo(renderEntryScreen));

  const guFields = document.getElementById("gu-fields");
  const schoolFields = document.getElementById("school-fields");

  // 보호자 확인 줄 — 구분·부서·학년이 바뀔 때마다 다시 본다(중등부는 학년으로 가른다)
  const guardianRow = document.getElementById("guardian-row");
  function applyGuardian() {
    const type = document.querySelector('input[name="type"]:checked').value;
    const bu = document.querySelector('input[name="bu"]:checked')?.value || "";
    const grade = document.getElementById("grade").value.trim();
    guardianRow.hidden = !needsGuardian({ type, bu, grade });
  }
  function applyType() {
    const type = document.querySelector('input[name="type"]:checked').value;
    const isGu = type === "교구";
    guFields.hidden = !isGu;
    schoolFields.hidden = isGu;
    applyGuardian();
  }
  document.querySelectorAll('input[name="type"]').forEach((r) =>
    r.addEventListener("change", applyType)
  );
  document.querySelectorAll('input[name="bu"]').forEach((r) => r.addEventListener("change", applyGuardian));
  document.getElementById("grade").addEventListener("input", applyGuardian);
  applyType();
  applyLoginA();   // 로그인 A안(LOGIN_LAYOUT) — 번호 붙은 칸 셋 · 이름부터

  document.getElementById("entry-submit").addEventListener("click", () => {
    const type = document.querySelector('input[name="type"]:checked').value;
    const name = document.getElementById("name").value.trim();
    const errEl = document.getElementById("entry-error");
    const fail = (msg) => {
      errEl.textContent = msg;
      errEl.hidden = false;
    };

    if (!name) return fail("이름을 입력해 주세요.");
    if (!document.getElementById("privacy-consent").checked) {
      return fail("개인정보 수집·이용 안내에 동의해 주세요.");
    }

    let user;
    if (type === "교구") {
      const gu = document.querySelector('input[name="gu"]:checked')?.value;
      const mok = document.getElementById("mok").value.trim();
      if (!gu) return fail("교구를 선택해 주세요.");
      if (!mok) return fail("목장을 입력해 주세요.");
      // 목장은 숫자(3목장→3, 없으면→99) 또는 "남성"(남성목장)만 허용.
      // identity_key(g|교구|목장|이름)의 일부라 표기가 흔들리면 같은 사람이 다른 사람으로 갈린다.
      if (!MOK_RE.test(mok)) {
        return fail("목장은 숫자 또는 '남성'만 입력할 수 있어요. (예: 3목장 → 3, 남성목장 → 남성, 없으면 → 99)");
      }
      user = { type, gu, mok, name };
    } else {
      const bu = document.querySelector('input[name="bu"]:checked')?.value;
      const grade = document.getElementById("grade").value.trim();
      if (!bu) return fail("부서를 선택해 주세요.");
      if (!grade) return fail("학년을 입력해 주세요.");
      user = { type, bu, grade, name };
      // 보호자 확인 — 어린 부서는 체크해야 시작한다(새 계정은 체크 전에 서버에 만들지 않는다)
      if (needsGuardian(user) && !document.getElementById("guardian-consent").checked) {
        return fail("만 14세 미만은 보호자(부모님)의 동의가 필요해요. 보호자와 함께 안내를 읽고 「보호자(부모님)가 함께 확인했어요」에 체크해 주세요.");
      }
    }

    const prev = loadUser();
    if (prev && prev.cid) user.cid = prev.cid; // 기존 기기 식별자 유지
    // ⚠️ 「로그인 정보변경」으로 **다른 분**이 되는 경우(로그아웃을 거치지 않는다) —
    //   새 user_id 는 아래 saveUser 직후가 아니라 enterAfterLogin → syncProgress 가 서버에
    //   확인받은 뒤에야 생긴다. 그 전까지 renderSummary 가 **기기 공용**인 EVENT_OPEN_KEY
    //   등을 그대로 읽으면, 앞 신원이 시험 참여자였을 때 새 신원(비테스터)의 첫 화면에
    //   「[시험] …」 단추가 새로고침 전까지 샌다 — clearPersonalData 와 같은 증상이라
    //   같은 helper 를 쓴다(2026-10-03). 신원이 그대로면(같은 분이 다시 제출) 건드리지 않는다.
    const identityChanged = !!prev && ["type", "gu", "mok", "bu", "grade", "name"]
      .some((k) => (prev[k] || "") !== (user[k] || ""));
    if (identityChanged) { resetEventDeviceCache(); if (typeof dutyResetState === "function") dutyResetState(); }
    savePrivacyConsent();
    saveUser(user);
    markGuardianOk(user);   // 어린 부서가 아니면 아무 일도 안 한다 · 서버 기록은 syncProgress(login)가 남긴다
    enterAfterLogin({ fresh: true }); // 첫 로그인이면 축복 인사 → 서버 동기화 후 요약 화면
  });
}

// ------------------------------------------------------------
// 화면 1: 본인 기록 요약 (로그인 직후)
// ------------------------------------------------------------
// ── 신기능 홍보(상단 카드 + NEW 배지) — 기기(localStorage)에만 저장 ──
const PROMO_KEY = "promo-newfeat"; // { dismissed, firstSeen }
function promoState() { try { return JSON.parse(localStorage.getItem(PROMO_KEY)) || {}; } catch { return {}; } }
function featSeen(k) { try { return localStorage.getItem("feat-seen-" + k) === "1"; } catch { return false; } }
function markFeatSeen(k) { try { localStorage.setItem("feat-seen-" + k, "1"); } catch {} }

// ── NEW 배지는 날짜로 내린다 (2026-09-02) ──────────────────────────
// ⚠️ 전에는 「눌러 본 적 있나」만 봤다. 그래서 **안 눌러 보신 분께는 영영 NEW**였고,
//    셋(내게 주시는 말씀·매일 묵상·내 안에 거하는 말씀)이 전부 2026-07-20~23 기능인데
//    여섯 주째 NEW를 달고 있었다. NEW가 셋이면 아무것도 새롭지 않다 —
//    어르신 눈에는 그냥 빨간 점 세 개다.
// 새 기능을 넣으면 **여기에 나온 날을 적는다.** 안 적으면 NEW가 아예 안 뜬다
//    (영원히 붙어 있느니 안 뜨는 편이 낫다).
const FEAT_SINCE = {
  pt: "2026-12-22",           // 📿 나의 기도제목 2027 — 문(prayerTopicsOpen)을 "on" 으로 연 날(친구 2026-12-22)
  scAgent: "2026-11-20",     // 🤖 「내게 주시는 말씀」 AI 에이전트 — 문(scAgent)을 "on" 으로 연 날(친구 확인). ⚠️ 옛 키 sermon 을 다시 쓰지 않는다 — 2026-07 부터 「💬」 를 눌러 본 분께는 영영 안 뜬다
  // ⚠️ 사역 신청은 기간(app_config.ministry — 2026-12-02 ~ 2027-11-30 · 친구 2026-12-02 「열어 주세요」)에만 첫 화면에 뜬다 — 그때가 곧 '새 기능'인 날이라
  //    NEW 는 신청 시작일부터 센다. 지금 날짜를 적으면 성도님이 보기도 전에 사라진다. 기간 시작일을 옮기면 여기도 함께.
  ministry: "2026-12-02",
  event: "2026-09-10",        // 이벤트 플랫폼 — 썸머 써 바이블 명단을 여는 날
  // ⚠️ 「event」키를 다시 쓰면 안 된다 — 9월에 썸머 명단을 눌러 본 분은
  //    feat-seen-event 가 이미 1 이라(featIsNew 첫 줄) 영영 안 뜬다.
  //    ⚠️ 개시일을 옮기면 supabase/event_stamp_2026.sql 과 함께 옮긴다.
  cards: "2026-11-08",       // 💌 말씀카드(늘 쓰는 다섯) — 문(CARD_MORE_OPEN)을 연 날(친구 2026-11-08). 가장 최근이라 이 단추가 NEW 를 가져간다
  edu: "2026-10-27",         // 🎓 교육·강좌 신청 — 문(eduOpen)을 여는 날(친구 2026-10-27). 가장 최근이라 이 단추가 NEW 를 가져간다
  navi: "2026-10-13",         // 📚 네비게이토 성경암송 — 문(naviPublic)을 연 날(친구 2026-10-13).
  stamp: "2026-10-11",        // 가을 말씀암송 동행 — 도장 시작일(측정 start)과 같은 날부터 NEW(2026-10-10 친구: 10/11 개시·8주)
  psalm: "2026-09-12",        // 쉴만한 물가(옛 이름 시편 말씀 액자) — 1일차와 같은 날부터 NEW
  song: "2026-09-23",         // 오늘의 찬양 — 게이트(songPublic)를 켠 날
  prayer: "2026-09-03",
  meditation: "2026-07-20",   // 매일 묵상
  sermon: "2026-07-23",       // 내게 주시는 말씀
  passages: "2026-07-23",     // 내 안에 거하는 말씀
};
const FEAT_NEW_DAYS = 14;

function featIsNew(k) {
  if (featSeen(k)) return false;
  const since = FEAT_SINCE[k];
  if (!since) return false;
  const d = kstDayNumber() - kstDayNumber(since);
  return d !== null && d >= 0 && d <= FEAT_NEW_DAYS;
}
// 여럿이 겹치면 **가장 최근 것 하나만** 붙인다 — NEW가 둘이면 이미 NEW가 아니다.
function newestNewFeat() {
  let best = null;
  Object.keys(FEAT_SINCE).forEach((k) => {
    if (!featIsNew(k)) return;
    if (k === "ministry" && !ministryVisible()) return;   // 문이 닫혀 단추가 안 보이면(기간 밖 · 플레이스토어 앱 숨김) — 안 보이는 단추가 NEW 를 가져가지 않게
    if (k === "edu" && !eduVisible()) return;             // 🎓 교육도 같다(FEAT_SINCE.edu 는 개시일에 적는다 · 플레이스토어 앱 숨김)
    if (k === "duty" && !dutyVisible()) return;           // 🙋 봉사 당번도 같다(FEAT_SINCE.duty 는 개시일에 적는다)
    if (k === "cards" && !cardMoreVisible()) return;     // 💌 말씀카드도 같다(FEAT_SINCE.cards 는 여는 날 적는다)
    if (k === "navi" && !naviVisible()) return;           // 📚 네비게이토도 같다(FEAT_SINCE.navi 는 여는 날 적는다 · k 를 먼저 — tests/ministry-history 의 featCtx 에 naviVisible 이 없다)
    if (k === "pt" && !ptVisible()) return;   // 📿 나의 기도제목도 같다(FEAT_SINCE.pt 는 여는 날 적는다 · k 를 먼저 — tests/ministry-history 의 featCtx 에 ptVisible 이 없다)
    if (k === "scAgent" && scAgentCached() !== "on") return;   // 🤖 에이전트는 문이 "on" 일 때만 NEW(시험 참여자 기간에는 안 단다 · k 를 먼저 — tests/ministry-history 의 featCtx 에 scAgentCached 가 없다)
    if (!best || kstDayNumber(FEAT_SINCE[k]) > kstDayNumber(FEAT_SINCE[best])) best = k;
  });
  return best;
}
function newBadge(k) { return k === newestNewFeat() ? `<span class="new-badge">NEW</span>` : ""; }
function scRemoveBadge(btnId) { const b = document.getElementById(btnId); const badge = b && b.querySelector(".new-badge"); if (badge) badge.remove(); }
// 게시판 버튼 배지 — 최근 7일 내(마지막으로 본 이후) 새 글/답글 개수.
// 게시판을 열면(board-seen 갱신) 사라지고, 그 뒤 새로 올라온 것만 다시 센다.
// 홈 재진입마다 부르지 않게 10분 캐시(sessionStorage).
// 「🙈 가리기」(2026-10-01) — 내 user_id 를 함께 보내 서버가 가린 분의 글·답글을 빼고 센다(게시판 목록과 같은 규칙).
//   캐시도 사람마다 — 공용 기기에서 앞사람 숫자를 보이지 않게.
async function fillBoardBadge() {
  const CK = "board-recent";
  const seen = (() => { try { return localStorage.getItem("board-seen") || ""; } catch { return ""; } })();
  const uid = myUserId() || "";
  let n = null;
  try {
    const c = JSON.parse(sessionStorage.getItem(CK) || "null");
    if (c && c.seen === seen && c.uid === uid && Date.now() - c.t < 10 * 60 * 1000) n = c.n;
  } catch {}
  if (n == null) {
    try {
      const d = await api.boardCheck(seen || undefined, uid || undefined); n = (d && d.recent) || 0;
      sessionStorage.setItem(CK, JSON.stringify({ t: Date.now(), n, seen, uid }));
    } catch { return; }
  }
  const btn = document.getElementById("open-board");
  if (btn && n > 0 && !btn.querySelector(".board-new")) btn.insertAdjacentHTML("beforeend", `<span class="board-new">새글 ${n}</span>`);
}

// 가을 말씀 동행 — 이벤트 단추 안 진행 알약.
// ⚠️ EVENT_LABEL_KEY·EVENT_OPEN_KEY 에 담지 않는다. 그 둘은 user_id 로 안 나뉘어 있고
//    clearPersonalData 목록에도 없다 — 공용 기기에서 남의 진행이 남는다.
const STAMP_KEY = (uid) => `event-stamp::${uid}`;
// { eventId, day, start, weeks, perWeek, perDay, srvWeekDays, srvToday, eligible }
// ⚠️ srvToday 는 둘 다 모르면 null 일 수 있다(「모른다」· 리뷰 2026-10-03) — 0 으로 읽지 말 것.
// ⚠️ srvWeekDays·srvToday 는 서버가 보낸 **그대로**다 — 여기서 +1 해 저장하지 않는다
//    (2026-10-03 하루 N번부터). 화면에 보일 값은 applyStampPill 이 그때그때 계산한다.
let stampCache = null;

function stampRead(uid) {
  try {
    const v = JSON.parse(localStorage.getItem(STAMP_KEY(uid)) || "null");
    // ⚠️ 날이 바뀌었거나 회차가 다르거나 옛 모양(perDay 없음)이면 **그 자리에서 버린다**
    //    — 틀린 도장보다 없는 편이 낫다. 배포 직후 옛 캐시가 perDay=1 뜻으로 한 왕복
    //    동안 잘못 그려지는 것도 이걸로 막는다.
    if (!v || v.day !== todayYmd() || v.perDay == null) return null;
    return v;
  } catch { return null; }
}
function stampWrite(uid, v) {
  try { localStorage.setItem(STAMP_KEY(uid), JSON.stringify(v)); } catch {}
}

// 오늘이 몇 주차인가 — 기간 밖이거나 값이 망가졌으면 -1.
// ⚠️ NaN 을 꼭 걸러야 한다. `i < 0 || i >= weeks` 는 NaN 에서 **둘 다 false** 라
//    가드를 그냥 통과해 「기간 밖이면 숨긴다」가 「빈 알약을 그린다」로 뒤집힌다.
function stampWeekIndex(s) {
  if (!s || !s.start) return -1;
  const i = Math.floor(
    (Date.parse(todayYmd() + "T00:00:00Z") - Date.parse(s.start + "T00:00:00Z")) / 86400000 / 7);
  return (isFinite(i) && i >= 0 && i < s.weeks) ? i : -1;
}

// 가을 말씀 동행 — 오늘 합의 「지금 살아있는」 값. 서버가 보낸 값(페이지를 연 시점의
// 스냅샷)과, 그 뒤 이 기기에서 낙관적으로 올려 둔 todayCountCache 중 큰 쪽을 쓴다.
// ⚠️ js/events.js 가 `typeof stampToday === "function"` 으로 빌려 쓴다(그 파일이
//    app.js 보다 먼저 실리므로 — 두 벌 두면 첫 화면 알약과 도장판이 다른 말을 한다).
function stampToday(srvToday) {
  const live = (todayCountDay === todayYmd()) ? (todayCountCache || 0) : 0;
  return Math.max(Number(srvToday) || 0, live);
}

function applyStampPill() {
  const btn = document.getElementById("open-event-list");
  if (!btn || !stampCache) return;
  const old = btn.querySelector(".ev-pill");
  if (old) old.remove();
  const s = stampCache;
  // ⚠️ 회차가 바뀐 날(또는 공용 기기에서 다음 분) 옛 점이 안 남게, 그릴 회차가
  //    지금 자격 회차와 같은지 그리기 **전에** 확인한다.
  let evId = "";
  try { evId = localStorage.getItem(EVENT_STAMP_ID_KEY) || ""; } catch {}
  if (s.eventId !== evId) return;
  const i = stampWeekIndex(s);
  if (i < 0) return;                                 // 기간 밖이면 아무것도 안 붙인다
  const perDay = s.perDay || 1;
  // ⚠️ 밤을 넘기면(s.day !== 오늘) srvToday 는 「어제 것」이라 오늘 기준 +1 판단에 못 쓴다
  //    — null 로 둔다(「모른다」를 0 으로 뭉개지 않는다). 다음 fillStampPill 이 오늘 값으로
  //    다시 채울 때까지는 조용히 srvN 만 보여 준다(리뷰 2026-10-03, 공용 기기 자정 넘김 경계).
  const srvToday = (s.day === todayYmd()) ? s.srvToday : null;
  const liveToday = stampToday(srvToday);
  // ⚠️ 서버 weekDays 는 로드 시점 스냅샷이라, 오늘 막 perDay 문턱을 넘겼는데 아직
  //    서버가 못 따라왔으면 그 자리에서 +1 로 보정해 보여 준다. **저장하지 않는다**
  //    — 다음에 다시 열면 서버 값으로 저절로 맞는다(되돌림이 저절로 맞게 · 2026-10-03).
  //    srvToday 를 모르면(null) +1 을 건너뛴다 — 「모른다」를 「아직 안 넘었다」로 단정하지 않는다.
  const srvN = (s.srvWeekDays && s.srvWeekDays[i]) || 0;
  const n = srvN + ((srvToday != null && liveToday >= perDay && srvToday < perDay) ? 1 : 0);
  let dots = "";
  // 채운 날은 신호등 초록 점(친구 2026-10-12) — 빈 날은 그대로 ○
  for (let k = 0; k < s.perWeek; k++) dots += k < n ? '<i class="ev-dot-on">●</i>' : "○";
  btn.insertAdjacentHTML("beforeend", `<span class="ev-pill">${dots}</span>`);
}

function fillStampPill(u) {
  applyStampPill();                                  // 캐시가 있으면 즉시(깜빡임 방지)
  if (!u || !u.user_id || !window.api || !api.eventStamps) return;
  // ⚠️ 여기서 eventOpenList 를 다시 부르지 않는다 — 첫 화면을 그릴 때마다 왕복이 둘이 된다.
  //    회차 id 는 부팅 때 refreshEventOpen 이 이미 받아 적어 둔 것을 읽는다(Step 5-1).
  let evId = "";
  try { evId = localStorage.getItem(EVENT_STAMP_ID_KEY) || ""; } catch {}
  if (!evId) return;                                 // 자격 회차가 없거나 둘 이상이다
  const cached = stampRead(u.user_id);
  if (cached && cached.eventId === evId) { stampCache = cached; applyStampPill(); }
  const callUid = u.user_id;   // 응답 때 로그인한 사람이 그대로인지 보려고(아래)
  api.eventStamps(u.user_id, evId).then((s) => {
    // ⚠️ 부른 뒤 로그인한 사람이 바뀌었으면(로그아웃·「로그인 정보변경」) 아무것도 쓰지 않고 버린다
    //   (refreshEventOpen 과 같은 가드 · 검토 2026-10-03) — 안 버리면 방금 비운 stampCache 와
    //   event-stamp::<앞사람 uid> 를 다시 써, 공용 기기에 앞사람 진행이 되살아난다.
    if (((loadUser() || {}).user_id || "") !== callUid) return;
    if (!s || !s.ok || !s.rule) return;
    const today = todayYmd();
    stampCache = {
      eventId: evId, day: today, start: s.rule.start,
      weeks: s.rule.weeks, perWeek: s.rule.perWeek, perDay: s.rule.perDay || 1,
      srvWeekDays: (s.weekDays || []).slice(),
      // ⚠️ 둘 다 없으면(통신 실패 등) 0 이 아니라 null — 「모른다」를 「0번 했다」로
      //    뭉개지 않는다(리뷰 2026-10-03). applyStampPill 이 null 이면 +1 을 건너뛴다.
      srvToday: s.todayCount ?? (s.days != null ? (s.days[today] ?? 0) : null),
      eligible: !!s.eligible,
    };
    stampWrite(u.user_id, stampCache);
    applyStampPill();                                // ⚠️ renderSummary 를 다시 부르지 않는다
  }).catch(() => {});
}

// 활동 직후 알약을 다시 그린다 — 오늘 수는 bumpTodayCount 가 이미 올렸으니, 여기서는
// **칸을 직접 뒤집지 않고** applyStampPill 의 같은 계산식으로 다시 셀 뿐이다(2026-10-03).
// ⚠️ 자격(단추 열기)은 여기서 하지 않는다. 그것은 서버 응답을 받은 뒤에만.
function bumpStampToday() {
  if (!stampCache || stampCache.day !== todayYmd()) return;
  applyStampPill();
}

// 게시판을 봤다고 기록 — 배지 즉시 소멸(캐시도 0으로 갱신해 재조회 없이 반영)
function markBoardSeen() {
  try {
    const now = new Date().toISOString();
    localStorage.setItem("board-seen", now);
    sessionStorage.setItem("board-recent", JSON.stringify({ t: Date.now(), n: 0, seen: now }));
  } catch {}
}

// ── 커스텀 모달(시스템 alert/confirm 대체) — Promise<boolean> 반환 ──
// ⚠️ title이 "🗑 신청 취소"처럼 이모지로 시작하면 그 이모지를 큰 아이콘으로
//    떼어 낸다 — 글자 크기 안에 묻혀 있던 것을 눈에 띄게 키운다(성도님 지적,
//    필사 제출·취소 창이 "성의 없어 보인다"). title이 이모지뿐이면(드묾)
//    본문 없이 아이콘만 남는다. 이모지 없는 title은 그대로 굵은 글씨로 남는다.
const AM_ICON_RE = /^(\p{Extended_Pictographic}(?:‍\p{Extended_Pictographic}|️)*)\s*/u;
function appModal({ title = "", msg = "", okText = "확인", cancelText = null, danger = false }) {
  return new Promise((resolve) => {
    const old = document.getElementById("app-modal"); if (old) old.remove();
    let ico = "", t = title;
    const m = AM_ICON_RE.exec(title);
    if (m) { ico = m[1]; t = title.slice(m[0].length); }
    const wrap = document.createElement("div");
    wrap.id = "app-modal"; wrap.className = "am-overlay";
    wrap.innerHTML = `
      <div class="am-card" role="dialog" aria-modal="true">
        ${ico ? `<div class="am-ico" aria-hidden="true">${ico}</div>` : ""}
        ${t ? `<div class="am-title">${t}</div>` : ""}
        <div class="am-msg">${msg}</div>
        <div class="am-btns">
          ${cancelText ? `<button class="am-btn am-cancel">${cancelText}</button>` : ""}
          <button class="am-btn am-ok${danger ? " danger" : ""}">${okText}</button>
        </div>
      </div>`;
    const close = (v) => { wrap.classList.remove("show"); setTimeout(() => wrap.remove(), 160); resolve(v); };
    wrap.addEventListener("click", (e) => { if (e.target === wrap && cancelText) close(false); }); // 바깥 탭=취소(confirm만)
    wrap.querySelector(".am-ok").addEventListener("click", () => close(true));
    const c = wrap.querySelector(".am-cancel"); if (c) c.addEventListener("click", () => close(false));
    document.body.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add("show"));
  });
}
const appAlert = (msg, title = "") => appModal({ title, msg });
const appConfirm = (msg, opts = {}) => appModal({ msg, cancelText: "취소", ...opts });
function promoCardHtml() {
  const st = promoState();
  if (st.dismissed) return "";
  const now = Date.now();
  if (!st.firstSeen) { try { localStorage.setItem(PROMO_KEY, JSON.stringify({ firstSeen: now })); } catch {} }
  else if (now - st.firstSeen > 14 * 864e5) return ""; // 2주 지나면 자동으로 안 뜸
  return `<div class="promo-card" id="promo-card">
      <button class="promo-x" id="promo-x" aria-label="닫기">✕</button>
      <div class="promo-title">✨ 새로워진 기능을 만나보세요</div>
      <div class="promo-btns">
        <button class="promo-btn sermon" id="promo-sermon">💬 내게 주시는 말씀</button>
        ${passagesVisible() ? `<button class="promo-btn passages" id="promo-passages">📜 내 안에 거하는 말씀</button>` : ""}
      </div>
    </div>`;
}

// ------------------------------------------------------------
// 말씀 이벤트 — 관리자가 app_config(key:event)로 회차를 연다.
//   { id, name, start:"YYYY-MM-DD", end:"YYYY-MM-DD", fromNo, toNo }
//   진행 중 상태는 저장하지 않는다(중도 이탈 시 처음부터). 응모 여부만 서버 기록.
// ------------------------------------------------------------
let eventConfig = null;                       // 로드된 이벤트 설정(없으면 null)
let _eventAdvanceTimer = null;                // 정답 후 다음 문제로 넘어가는 예약 타이머(나가기 시 취소)
// { "<eventId>|<user_id>": "2026-09-01T..." }
// 한 기기를 여러 성도가 함께 쓰는 경우(교회 공용 기기·가족 공용 폰)가 있어
// 반드시 사용자별로 구분해 저장한다. 회차 단위로만 저장하면 다른 성도가 로그인했을 때도
// 남의 '응모 완료'가 그대로 보인다.
const EVENT_ENTERED_KEY = "event-entered";

function eventEnteredMap() {
  try { return JSON.parse(localStorage.getItem(EVENT_ENTERED_KEY) || "{}") || {}; }
  catch (e) { return {}; }
}
// 현재 로그인한 성도 기준의 저장 키. 로그인 정보가 없으면 null.
function eventEnteredKey(eventId) {
  const u = loadUser();
  const uid = u && u.user_id;
  return (eventId && uid) ? `${eventId}|${uid}` : null;
}
function markEventEntered(eventId, at) {
  const key = eventEnteredKey(eventId);
  if (!key) return;
  try {
    const m = eventEnteredMap();
    m[key] = at || new Date().toISOString();
    localStorage.setItem(EVENT_ENTERED_KEY, JSON.stringify(m));
  } catch (e) {}
}
// 서버가 '응모 안 됨'이라고 답하면 로컬 캐시도 지운다(잘못 남은 완료 표시 자동 정정).
function clearEventEntered(eventId) {
  const key = eventEnteredKey(eventId);
  if (!key) return;
  try {
    const m = eventEnteredMap();
    if (!(key in m)) return;
    delete m[key];
    localStorage.setItem(EVENT_ENTERED_KEY, JSON.stringify(m));
  } catch (e) {}
}
function eventEntered() {
  if (!eventConfig) return false;
  const key = eventEnteredKey(eventConfig.id);
  return !!(key && eventEnteredMap()[key]);
}

// 오늘(KST)이 이벤트 기간 안인지 — 종료일 당일 포함.
function eventActive() {
  if (!eventConfig || !eventConfig.id) return false;
  const p = kstDateParts();
  if (!p) return false;
  const z = (n) => String(n).padStart(2, "0");
  const today = `${p.y}-${z(p.m)}-${z(p.d)}`;
  const start = String(eventConfig.start || "");
  const end = String(eventConfig.end || "");
  if (start && today < start) return false;
  if (end && today > end) return false;
  return true;
}

// 이벤트 대상 구절(fromNo~toNo). 설정이 이상하면 빈 배열.
function eventVerses() {
  if (!eventConfig) return [];
  const from = Number(eventConfig.fromNo), to = Number(eventConfig.toNo);
  if (!(from >= 1) || !(to >= from)) return [];
  return verses.filter((v) => Number(v.no) >= from && Number(v.no) <= to);
}

// ------------------------------------------------------------
// 말씀 이벤트 진행 화면 — 대상 구절을 매번 무작위 순서로, 구절당 빈칸 1개.
//   진행 상태는 저장하지 않는다(나가면 처음부터, 문제도 새로 뽑힘).
// ------------------------------------------------------------

// 공백 기준 토큰 중 2글자 이상인 것 하나를 무작위로 고른다.
// 2글자 이상이 하나도 없으면 가장 긴 토큰(조사 한 글자만 남는 어색함 방지).
function pickEventBlankIndex(tokens) {
  const candidates = [];
  tokens.forEach((t, i) => { if (Array.from(t).length >= 2) candidates.push(i); });
  if (candidates.length) return candidates[Math.floor(Math.random() * candidates.length)];
  let best = 0;
  tokens.forEach((t, i) => { if (Array.from(t).length > Array.from(tokens[best]).length) best = i; });
  return best;
}

function shuffled(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 이번 회차에 실제로 출제할 문제 수 — 관리자가 정한 count(없거나 범위를 넘으면 전체).
function eventQuestionCount(pool) {
  const n = Number(eventConfig && eventConfig.count) || 0;
  return (n >= 1 && n < pool.length) ? n : pool.length;
}

function startEvent() {
  if (!eventActive()) { appAlert("지금은 진행 중인 이벤트가 없어요."); return renderSummary(); }
  const pool = eventVerses();
  if (!pool.length) { appAlert("이벤트 대상 구절이 아직 준비되지 않았어요."); return renderSummary(); }
  // 대상 구절을 섞은 뒤 정해진 문제 수만큼만 낸다(매번 다른 구절이 뽑힌다).
  const queue = shuffled(pool).slice(0, eventQuestionCount(pool));
  renderEventStep(queue, 0);
}

function renderEventStep(queue, idx) {
  stopSpeaking();
  clearTimeout(_eventAdvanceTimer);
  _eventAdvanceTimer = null;
  const verse = queue[idx];
  const appEl = document.getElementById("app");
  const tokens = String(verse.text || "").trim().split(/\s+/);
  const blankAt = pickEventBlankIndex(tokens);
  const answer = tokens[blankAt];

  const sentenceHtml = tokens.map((word, i) => {
    if (i !== blankAt) return `<span class="word-fixed">${word}</span>`;
    const w = Array.from(word).length + 1;
    return `<input class="word-input" id="ev-input" data-answer="${word}" autocomplete="off"
      autocapitalize="off" autocorrect="off" spellcheck="false" style="width:${w}em" />`;
  }).join(" ");

  appEl.innerHTML = `
    <div class="test-screen">
      <div class="test-card with-ref-banner event-step">
        <div class="test-ref-sticky">${verseRefFull(verse)}</div>
        <div class="test-top">
          <div class="test-head">
            <div class="test-stage event-badge">🎉 이벤트</div>
            <div class="ev-progress">${idx + 1} / ${queue.length}</div>
          </div>
          <button class="back-btn" id="ev-exit">← 나가기</button>
        </div>
        <div class="ev-verse-block"><div class="test-sentence">${sentenceHtml}</div></div>
        <div class="ev-hint" id="ev-hint"></div>
        <div class="ev-explain" id="ev-explain"></div>
      </div>
    </div>`;

  document.getElementById("ev-exit").addEventListener("click", () => {
    stopSpeaking();
    clearTimeout(_eventAdvanceTimer);
    _eventAdvanceTimer = null;
    renderSummary();
  });
  fillEventExplain(verse);
  setupEventInput(queue, idx, answer);
  initStickyRef();
  scrollPastBtnRow();
}

// 구절 아래 AI 풀이(설교 아카이브 easyExplain)를 펼친 채로 보여준다. 없으면 표시 안 함.
function fillEventExplain(verse) {
  loadSermons().then((sermons) => {
    const s = (sermons || []).find((x) => x.memVerseNo === verse.no && x.easyExplain);
    const el = document.getElementById("ev-explain");
    if (!el || !s) return;
    el.innerHTML = `<div class="ev-explain-label">💡 풀이</div><div class="ev-explain-body"></div>`;
    el.querySelector(".ev-explain-body").textContent = s.easyExplain;
  }).catch(() => {});
}

// 빈칸 채점 — 맞히면 다음 구절로, 마지막이면 응모 처리.
// ⚠️ 판정 규칙은 암송(setupAutoCheck)·도전(setupChallengeTyping)과 **같아야 한다.** 2026-09-20에
//    이 화면만 옛 방식(조합 이벤트에 의존 + 「글자 수가 같거나 많으면 오답」)이라
//    「아이폰에서 정답을 입력해도 지워진다」는 제보를 받았다. 원인 둘:
//     ① 마지막 글자를 조합하는 **중간 상태**는 정답과 글자 수가 같다(정답 「생명」 → 「생며」).
//        아이폰은 그때 input 이벤트를 isComposing=false 로 주기도 해서 그대로 오답이 됐다.
//        → 암송·도전과 같이 **정답보다 길 때만** 지운다.
//     ② 자판이 값을 **NFD(자모 분리형)** 로 줄 수 있다 — 눈에는 같은데 === 가 어긋난다.
//        → NFC 로 맞춘 뒤 견준다.
//    조합 중인지는 이벤트가 아니라 **값에 남은 낱자모**로 보고(아이폰은 이벤트가 양쪽으로 불안정),
//    즉시·300ms·1200ms 세 겹으로 검사한다(마지막 글자의 이벤트가 씹히는 경우 대비).
//    회귀 시험: python tests/event-input.py
function setupEventInput(queue, idx, answer) {
  const input = document.getElementById("ev-input");
  const hint = document.getElementById("ev-hint");
  if (!input) return;
  let done = false;
  let timer = null;
  let timer2 = null;
  const norm = (s) => String(s || "").trim().normalize("NFC");
  const len = (s) => Array.from(s).length;
  const isComposingJamo = (s) => /[ㄱ-ㆎᄀ-ᇿ]/.test(String(s || ""));
  const target = norm(answer);

  function accept() {
    done = true;
    clearTimeout(timer);
    clearTimeout(timer2);
    input.value = target;
    input.classList.add("correct");
    input.classList.remove("wrong");
    input.disabled = true;
    if (hint) hint.textContent = "";
    _eventAdvanceTimer = setTimeout(() => {
      _eventAdvanceTimer = null;
      if (idx + 1 < queue.length) renderEventStep(queue, idx + 1);
      else finishEvent();
    }, 400);
  }

  function markWrong() {
    input.classList.add("wrong");
    if (hint) hint.textContent = "다시 한 번 입력해 보세요";
    setTimeout(() => {
      if (done) return;
      input.value = "";
      input.classList.remove("wrong");
      if (hint) hint.textContent = "";
      input.focus({ preventScroll: true });
    }, 400);
  }

  function tryWrong(force) {
    if (done || input.disabled) return;
    if (norm(input.value) === target) { accept(); return; }   // 정답이면 조합 상태와 무관하게 즉시 통과
    if (!force && isComposingJamo(input.value)) return;       // 아직 조합 중(천지인 등)
    const val = norm(input.value);
    if (val && len(val) > len(target)) markWrong();
  }

  function onChange() {
    if (done || input.disabled || input.classList.contains("wrong")) return;  // 지워지는 0.4초 동안은 건너뛴다
    clearTimeout(timer);
    clearTimeout(timer2);
    tryWrong(false);
    timer = setTimeout(() => tryWrong(false), 300);
    timer2 = setTimeout(() => tryWrong(true), 1200);
  }

  input.addEventListener("compositionend", onChange);
  input.addEventListener("input", onChange);
  input.addEventListener("keyup", onChange);   // 아이폰은 조합 완료 신호가 늦거나 누락될 수 있다
  input.focus();
}

// 12개를 모두 맞힘 → 서버에 응모를 기록한 뒤 완료 화면.
// 서버 기록에 실패하면 markEventEntered를 호출하지 않고 '기록 실패' 화면(재시도 가능)을 띄운다 —
// 로컬에서만 응모 완료로 표시하면 실제로는 당첨자 명단에 오르지 못한 채 사용자만 안심하게 되므로.
function finishEvent() {
  const u = loadUser();
  const eventId = eventConfig ? eventConfig.id : "";
  if (u && u.user_id && eventId && window.api && api.eventEnter) {
    attemptEventEnter(eventId, u.user_id);
  } else {
    renderEventDone(false, eventId, u && u.user_id);
  }
}

// api.eventEnter 호출 → 성공 시에만 markEventEntered 후 정상 완료 화면, 실패 시 실패 화면.
function attemptEventEnter(eventId, userId) {
  return api.eventEnter(eventId, userId)
    .then((d) => { markEventEntered(eventId, d && d.entered_at); renderEventDone(true); })
    .catch(() => { renderEventDone(false, eventId, userId); });
}

// ------------------------------------------------------------
// 이벤트 현황(성도 공개) — 목표 대비 진행률 + 소속별 순위 + 참여자 명단(실명, 최신순).
//   서로의 참여를 보며 격려·경쟁하도록 만든 화면. 관리자 명단과 달리 비밀번호가 필요 없다.
// ------------------------------------------------------------
let ebRows = [];          // 참여자 전체(최신순)
let ebShown = 0;          // 명단에서 현재까지 보여준 수
const EB_PAGE = 50;       // '더 보기' 한 번에 늘어나는 수

function renderEventBoard() {
  stopSpeaking();
  if (!eventConfig || !eventConfig.id) { appAlert("진행 중인 이벤트가 없어요."); return renderSummary(); }
  document.getElementById("app").innerHTML = `
    <div class="summary-screen"><div class="summary-card">
      <div class="settings-head sc-head">
        <h2 class="rank-title">🏆 이벤트 현황</h2>
        <button class="settings-back-btn" id="eb-back">← 뒤로</button>
      </div>
      <div id="eb-body"><div class="sc-empty">불러오는 중…</div></div>
    </div></div>`;
  document.getElementById("eb-back").addEventListener("click", renderSummary);
  window.scrollTo(0, 0);
  loadEventBoard();
}

async function loadEventBoard() {
  const body = document.getElementById("eb-body");
  if (!body) return;
  let d = null;
  try { d = await api.eventBoard(eventConfig.id); }
  catch (e) { body.innerHTML = `<div class="sc-empty">현황을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</div>`; return; }
  if (!d || !d.ok) { body.innerHTML = `<div class="sc-empty">현황을 불러오지 못했어요.</div>`; return; }

  ebRows = d.list || [];
  ebShown = 0;
  const total = Number(d.total) || 0;
  const goal = Number(eventConfig.goal) || 0;
  const me = loadUser() || {};
  const mySosok = me.gu || me.bu || "";

  const pct = goal > 0 ? Math.min(100, Math.round((total / goal) * 100)) : 0;
  const progressHtml = goal > 0
    ? `<div class="eb-goal">
         <div class="eb-goal-top"><b>${total.toLocaleString()}명</b> 참여 <span class="eb-goal-sub">/ 목표 ${goal.toLocaleString()}명</span></div>
         <div class="eb-bar"><div class="eb-bar-fill" style="width:${pct}%"></div></div>
         <div class="eb-goal-pct">${pct}% 달성</div>
       </div>`
    : `<div class="eb-goal"><div class="eb-goal-top"><b>${total.toLocaleString()}명</b> 참여</div></div>`;

  const groups = d.groups || [];
  const groupHtml = groups.length
    ? `<div class="eb-sec-title">📊 소속별 참여</div>
       <div class="eb-groups">${groups.map((g) => `
         <div class="eb-group${g.sosok === mySosok ? " mine" : ""}">
           <span class="eb-g-rank">${g.rank}</span>
           <span class="eb-g-name">${boardEsc(g.sosok)}${g.sosok === mySosok ? ' <span class="eb-mine-tag">우리</span>' : ""}</span>
           <span class="eb-g-count">${g.count}명</span>
         </div>`).join("")}</div>`
    : "";

  body.innerHTML = `
    ${progressHtml}
    ${groupHtml}
    <div class="eb-sec-title">🙌 참여하신 분들</div>
    <div class="eb-list" id="eb-list"></div>
    <div id="eb-more-wrap"></div>`;
  ebRenderMore();
}

// 명단을 EB_PAGE개씩 이어붙인다(1,200명까지 한 번에 그리면 무거워진다).
function ebRenderMore() {
  const listEl = document.getElementById("eb-list");
  const moreWrap = document.getElementById("eb-more-wrap");
  if (!listEl || !moreWrap) return;
  if (!ebRows.length) {
    listEl.innerHTML = `<div class="sc-empty">아직 참여하신 분이 없어요.<br>첫 번째 주인공이 되어 주세요 🙌</div>`;
    moreWrap.innerHTML = "";
    return;
  }
  const next = ebRows.slice(ebShown, ebShown + EB_PAGE);
  listEl.insertAdjacentHTML("beforeend", next.map((r) => `
    <div class="eb-row">
      <span class="eb-name">${boardEsc(r.name)}</span>
      <span class="eb-affil">${boardEsc([r.sosok, r.sebu].filter(Boolean).join(" · "))}</span>
    </div>`).join(""));
  ebShown += next.length;
  moreWrap.innerHTML = ebShown < ebRows.length
    ? `<button class="summary-help" id="eb-more">더 보기 (${ebRows.length - ebShown}명 남음)</button>`
    : "";
  const btn = document.getElementById("eb-more");
  if (btn) btn.addEventListener("click", ebRenderMore);
}

// 응모 완료 화면. ok=true면 정상 완료, false면 정답은 맞혔지만 서버 기록에 실패했다는
// 안내와 '다시 시도' 버튼을 보여준다(재시도 성공 시 정상 완료 화면으로 전환).
function renderEventDone(ok, eventId, userId) {
  const u = loadUser() || {};
  const name = u.name || "";
  const eventName = (eventConfig && eventConfig.name) || "말씀 이벤트";
  const appEl = document.getElementById("app");
  const bodyHtml = ok ? `
        <div class="cd-emoji">🎉</div>
        <div class="cd-title">이벤트 응모가<br>완료되었습니다</div>
        <div class="cd-sub">${eventName}${name ? ` · ${name} 성도님` : ""}</div>
        <div class="ev-done-msg">말씀을 마음에 새기신 것을 축하드립니다.<br>당첨자 발표는 교회 안내를 확인해 주세요.</div>
        <button class="summary-go challenge-cta" id="ev-go-challenge">🔥 말씀 도전으로 이어가기</button>` : `
        <div class="cd-emoji">🙏</div>
        <div class="cd-title">정답은 모두<br>맞히셨어요</div>
        <div class="cd-sub">${eventName}${name ? ` · ${name} 성도님` : ""}</div>
        <div class="ev-done-msg">다만 응모 기록이 서버에 저장되지 못했어요.<br>인터넷 연결을 확인하신 뒤 다시 시도해 주시면 바로 저장돼요.</div>
        <button class="summary-go challenge-cta" id="ev-retry">다시 시도</button>
        <button class="summary-help" id="ev-go-challenge">🔥 말씀 도전으로 이어가기</button>`;
  appEl.innerHTML = `
    <div class="summary-screen">
      <div class="summary-card cd-card">
        ${bodyHtml}
        <button class="summary-help event-board-cta" id="ev-board">🏆 이벤트 현황 보기</button>
        <button class="summary-change" id="ev-go-home">기록 화면으로</button>
      </div>
    </div>`;
  if (!ok) {
    const retryBtn = document.getElementById("ev-retry");
    retryBtn.addEventListener("click", () => {
      if (!eventId || !userId || !window.api || !api.eventEnter) {
        appAlert("지금은 다시 시도할 수 없어요. 잠시 후 다시 열어 주세요.");
        return;
      }
      retryBtn.disabled = true;
      retryBtn.textContent = "저장하는 중...";
      // attemptEventEnter는 성공/실패 어느 쪽이든 renderEventDone을 다시 호출해 화면을 새로 그리므로
      // (실패 시 이 버튼도 새로 만들어짐) 여기서 별도 복구 처리는 필요 없다.
      attemptEventEnter(eventId, userId);
    });
  }
  document.getElementById("ev-go-challenge").addEventListener("click", startChallenge);
  { const b = document.getElementById("ev-board"); if (b) b.addEventListener("click", renderEventBoard); }
  document.getElementById("ev-go-home").addEventListener("click", renderSummary);
}

// 설정과 응모 여부를 불러온 뒤 첫 화면 버튼을 갱신한다(요약 화면이 떠 있을 때만).
async function loadEventState() {
  if (!window.api || !api.getConfig) return;
  try {
    const d = await api.getConfig("event");
    const v = d && d.value;
    eventConfig = v && v.id ? v : null;
  } catch (e) { eventConfig = null; }
  if (!eventActive()) { renderEventButton(); return; }

  const u = loadUser();
  if (u && u.user_id && api.eventStatus) {
    try {
      const s = await api.eventStatus(eventConfig.id, u.user_id);
      if (s && s.entered) markEventEntered(eventConfig.id, s.entered_at);
      else if (s && s.ok) clearEventEntered(eventConfig.id);   // 서버 기준으로 로컬 표시 정정
    } catch (e) {}
  }
  renderEventButton();
}

// 첫 화면의 이벤트 카드를 그린다. 기간 밖이면 두 자리 모두 비워 둔다.
// 종료일까지 남은 일수(KST). 오늘이 종료일이면 0.
function eventDaysLeft() {
  if (!eventConfig || !eventConfig.end) return null;
  const p = kstDateParts(); if (!p) return null;
  const end = String(eventConfig.end).split("-").map(Number);
  if (end.length !== 3 || end.some(isNaN)) return null;
  const a = Date.UTC(p.y, p.m - 1, p.d), b = Date.UTC(end[0], end[1] - 1, end[2]);
  return Math.round((b - a) / 86400000);
}

function renderEventButton() {
  // 이벤트 카드는 **늘 맨 아래**(#event-slot-bottom)에 둔다(2026-09-25 친구 요청).
  // 전에는 참여 전이면 맨 위(#event-slot, 「오늘 할 일」 바로 위)에 올렸는데, 첫 화면을 열자마자
  // 큰 카드가 오늘 할 일을 밀어내렸다. #event-slot 은 되돌릴 때를 위해 비운 채 남겨 둔다.
  const topSlot = document.getElementById("event-slot");
  const botSlot = document.getElementById("event-slot-bottom");
  if (topSlot) topSlot.innerHTML = "";
  if (botSlot) botSlot.innerHTML = "";
  const pool = eventVerses();
  if (!eventActive() || !pool.length) return;
  const done = eventEntered();
  const slot = botSlot || topSlot;
  if (!slot) return;
  const name = (eventConfig && eventConfig.name) || "말씀 이벤트";
  const left = eventDaysLeft();
  const endTxt = eventConfig && eventConfig.end
    ? String(eventConfig.end).slice(5).replace("-", "월 ") + "일까지" : "";
  const dday = left === null ? "" : (left > 0 ? `D-${left}` : "오늘 마감");

  slot.innerHTML = `
    <div class="event-card${done ? " done" : ""}" id="event-card">
      <div class="event-card-head">
        <span class="event-card-title">🎉 ${boardEsc(name)}</span>
        ${dday ? `<span class="event-dday${left !== null && left <= 7 ? " urgent" : ""}">${dday}</span>` : ""}
      </div>
      <button class="event-join-btn${done ? " done" : ""}" id="open-event">${
        done ? "✅ 응모 완료 · 다시 풀기" : "지금 참여하기"}</button>
      <div class="event-card-foot">
        ${endTxt ? `<span class="event-end">🗓 ${endTxt}</span>` : "<span></span>"}
        <button class="event-board-link" id="open-event-board">🏆 현황 보기</button>
      </div>
    </div>`;
  fitEventTitle();
  document.getElementById("open-event").addEventListener("click", startEvent);
  document.getElementById("open-event-board").addEventListener("click", renderEventBoard);
}


// 회차 이름을 카드 폭에 맞춘다. CSS clamp는 화면 폭만 알고 이름 길이는 모르므로,
// 실제로 넘치는지 재서 넘칠 때만 글자를 줄인다(말줄임은 최후 수단).
// 웹폰트가 늦게 오면 폭이 달라지므로 폰트 로드 후 한 번 더 맞춘다.
function fitEventTitle() {
  const el = document.querySelector(".event-card-title");
  if (!el) return;
  const fit = () => {
    el.style.fontSize = "";                     // 매번 CSS 기본값에서 다시 계산
    let px = parseFloat(getComputedStyle(el).fontSize) || 16;
    for (let i = 0; i < 24 && el.scrollWidth > el.clientWidth && px > 11; i++) {
      px -= 0.5;
      el.style.fontSize = px + "px";
    }
  };
  fit();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit).catch(() => {});
}

// 첫 화면 정리(2026-09-02) — 「🔗 이번주 말씀 함께 나누기」를 숨긴다.
// 지우지 않고 스위치만 내렸다: 되살리려면 true 로. shareWeeklyVerse() 는 그대로 있다.
const WEEKLY_SHARE = false;

function renderSummary() {
  relearnBackToChallenge = false;   // 홈으로 나갔으면 도전 복귀도 없다
  scAgentReturnNo = null;           // 💬 에이전트에서 연 구절의 「답으로」도 첫 화면으로 나가면 잊는다
  stopSpeaking(); // 화면 전환 시 읽어주기 정지
  const u = loadUser();
  if (!u) return renderEntryScreen();

  const total = verses.length;
  const counts = { 0: 0, 1: 0, 2: 0, 3: 0 };
  verses.forEach((v) => {
    counts[getPassedStage(v.no)]++;
  });
  const done = counts[3];
  // 통계 4칸은 서로 겹치지 않게 나눈다(합 = 전체 구절 수).
  //   마음에 둠 → 완료 → 진행중 → 미시도 의 성장 사다리.
  //   '마음에 둠'은 3단계를 통과해야 체크할 수 있어 done의 부분집합이므로
  //   '완료'에서 빼야 중복 계산이 안 된다.
  const heartMapS = loadHearted();
  const heartCount = verses.filter((v) => heartMapS[v.no] && getPassedStage(v.no) === 3).length;
  const doneOnly = done - heartCount;      // 완료했지만 아직 체크 안 함
  const inProgress = counts[1] + counts[2]; // 1·2단계
  // 이미 완료(3단계)한 구절을 복습 일정에 등록(과거 완료분도 포함, 중복 없음)
  verses.forEach((v) => { if (getPassedStage(v.no) === 3) ensureReviewScheduled(v.no); });
  const dueCount = dueReviewNos().length; // 오늘 복습할 구절 수

  // ── 오늘 할 일 하나 (2026-09-02) ────────────────────────────────
  // ⚠️ 전에는 「암송하기」와 「말씀 도전」이 늘 나란히 있었다. 그러면 무엇을 먼저 할지
  //    **성도님이 매번 고르셔야 한다.** 첫 화면에 누를 것이 24개나 되는 마당에
  //    그 판단까지 떠넘기면 「오늘 뭘 하면 되나요」에 답이 없다.
  //    상태를 보고 하나만 크게 내놓고, 나머지는 그 아래 작게 둔다.
  // ⚠️ 2026-10-11 친구 결정 — **두 단추를 늘 같은 자리에**: 큰 「📖 말씀 암송하기」 + 그 아래 「🔥 말씀 도전」.
  //    전에는 큰 단추가 상황 따라 복습 → 암송 → 도전으로 바뀌고 나머지가 아래로 자리를 옮겨 다녔는데,
  //    어르신들이 「단추 자리가 바뀌어 헷갈리고 복잡하다」고 하셨다. 그래서 **🔁 복습 단추는 없앴다**
  //    (최근 7일 복습하신 분 23명 / 활동 81명 · 9/23 이후 복습 800회 — 알고 뺐다).
  //    복습 예약(ensureReviewScheduled)은 그대로 쌓인다 — 되살리려면 이 자리에 go-review 를 다시 더하면 된다
  //    (복습 화면 renderReview·startReview 는 남겨 두었다 · docs/notes/home-screen.md).
  // ⚠️ 2026-10-12 친구 결정 — 「아직 N구절 남았어요」를 뺐다. 새로 오신 분은 첫 화면에서
  //    「아직 41구절 남았어요」부터 보셨고, 구절이 매주 하나씩 늘어 내년엔 90을 넘는다 —
  //    시작도 전에 짐이 된다는 말씀이 이미 있었다. 남은 수를 세는 대신 아무 말도 하지 않는다.
  //    같은 날 다 마치신 분의 「N구절 모두 마치셨어요 🎉」도 뺐다(친구) — 위 상자의 진행 줄과 같은 말이 두 번 나왔다.
  //    → 그리고 거꾸로 **진행 줄을 위 상자에서 빼 이 단추 안 둘째 줄로 옮겼다**(친구 — 「단추를 크게 하려면 위 글을 넣고 위에선 없애고」).
  //    둘째 줄은 아래 sbLine(이제 시작이에요 · N구절 마쳤어요 · N구절 모두 마쳤어요) — **꼭 한 줄**(fitTodoSub).
  // 2026-10-12 친구 — 단추 이름도 「말씀 암송하기」 → 「말씀 암송」(아래 「말씀 도전」과 짝을 맞춘다).
  //    이 이름을 부르는 곳(설명서 MANUAL 「말씀 암송」 장 · guide/index.html ② 첫 화면)도 함께 바꿨다.
  const TODO = { id: "go-list", cls: "", ic: "📖", tx: "말씀 암송", sub: "" };
  const SUB = [{ id: "go-challenge", cls: "challenge-cta", ic: "🔥", tx: "말씀 도전" }];
  // 2026-10-12 친구 — 두 단추 오른쪽 끝에 「›」(누르면 다음 화면으로 간다는 표시 · 디자인 시안의 두 단추).
  //    글자(>·›) 대신 SVG — 기기 글꼴마다 꺾쇠의 굵기·높이가 달라 두 단추에서 어긋난다. 읽어 주기에서는 뺀다(aria-hidden).
  const GO_CHEV = `<svg class="go-chev" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 5.5 15.5 12 9 18.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  // 진행 줄 문구 — 「35구절 중 35구절 마침」은 「구절」이 두 번 나와 겹쳐 읽혔고,
  // 다 마치신 분께는 같은 숫자가 두 번 나와 더 이상했다(2026-09-02).
  // 단위는 한 번만 쓰고, 세 처지에 각각 다른 말을 한다 —
  // 아직 시작 전 / 가는 중 / 다 마침. 다 마치신 분께는 세는 대신 축하한다.
  // ⚠️ 2026-10-12 친구 결정 — **전체 수 · % · 막대를 뺐다. 마친 수만 센다.**
  //    「전체 41구절 · 0%」, 「2구절 마쳤어요 / 전체 41 · 5%」처럼 전체를 보이면 새로 오신 분께
  //    「아직 한참 남았다」가 먼저 읽혔고, 구절이 매주 늘어 그 수는 해마다 커진다(내년엔 90을 넘는다).
  //    「한 구절 늘었다」는 기쁨만 남긴다. 전체 중 어디쯤인지는 말씀 목록·앨범에서 보인다.
  //    (같은 날 큰 단추 아래 「아직 N구절 남았어요」도 뺐다 — 위 TODO.)
  const sbLine = done >= total && total > 0
    ? `<b>${total}</b>구절 모두 마쳤어요 🎉`
    : done === 0
    ? `이제 시작이에요`
    : `<b>${done}</b>구절 마쳤어요 👏`;
  // 알약 안에는 짧은 말(친구 2026-12-23 「한 줄로 · 문구를 조정」) — 「오늘 13회 열심이에요 🔥 · 51구절 완료 🎉」. 단추 안 둘째 줄은 옛 문구 그대로(sbLine).
  window.HOME_DONE_LINE = done >= total && total > 0 ? `<b>${total}</b>구절 완료 🎉` : done === 0 ? `이제 시작이에요` : `<b>${done}</b>구절 마침 👏`;
  // 격자(.ha-grid)에서는 이 줄이 「오늘 N회」 알약 안으로 간다(applyTodayStrip · 친구 2026-12-23) — 단추 안 둘째 줄은 CSS 가 감춘다
  TODO.sub = sbLine;   // 2026-10-12 친구 — 위 상자가 아니라 「말씀 암송」 단추 안 둘째 줄에(꼭 한 줄 · fitTodoSub)
  const weeklyInfo = getWeeklyVerseInfo();
  const weeklyVerse = weeklyInfo && weeklyInfo.verse;
  const weeklyStage = weeklyVerse ? getPassedStage(weeklyVerse.no) : 0;
  const weeklyStatus = weeklyVerse ? STATUS_LABEL[weeklyStage] : null;
  // 단추 이름은 모두 두 글자 — 암송(복습) · 설교 · 요약 · 나눔(친구 2026-12-03 「하기 빼고」 · 「설교보기 → 설교, 요약보기 → 요약」 — 넷이 한 줄에)
  const weeklyActionText = weeklyStage >= 3 ? "복습" : "암송";
  const weeklyHeart = weeklyVerse ? isHearted(weeklyVerse.no) : false;
  const weeklyHtml = weeklyVerse ? `
    <div class="weekly-card${weeklyHeart ? " hearted" : ""}">
      <div class="weekly-topline">
        <div class="weekly-kicks">
          <div class="weekly-kicker">${weeklyInfo.label}</div>
          ${weeklyHeart ? `<div class="heart-ribbon">👑 마음에 둠</div>` : ""}
        </div>
        ${weeklyHeart ? "" : `<div class="weekly-state ${weeklyStatus.cls}">${weeklyStatus.text}</div>`}
        ${verseShareVisible() ? `<button type="button" class="weekly-share-ic" id="weekly-share-ic" aria-label="이번 주 말씀 카카오톡으로 보내기" title="카카오톡으로 보내기">${KAKAO_TALK_IC}</button>` : ""}
      </div>
      <div class="weekly-title">${weeklyVerse.sermonTitle || weeklyVerse.refFull || ""}</div>
      <div class="weekly-text">${weeklyVerse.text} <span class="weekly-inref">(${weeklyVerse.refShort})</span></div>
      <div class="weekly-actions ${weeklyVerse.url ? "" : "single"}">
        <button class="weekly-primary" id="weekly-start">${weeklyActionText}</button>
        ${weeklyVerse.url ? `<a class="weekly-secondary" id="weekly-sermon" href="${weeklyVerse.url}" target="_blank" rel="noopener">설교</a>` : ""}
        <span id="weekly-summary-slot"></span>
      </div>
      ${WEEKLY_SHARE ? `<button class="weekly-share" id="weekly-share">🔗 이번주 말씀 함께 나누기</button>` : ""}
    </div>` : "";

  const appEl = document.getElementById("app");
  appEl.innerHTML = `
<div class="summary-screen${homeBPreview() ? " home-b" : homeAActive() ? " home-a" : ""}">
  <div class="summary-card">
    <div class="summary-headrow">
      <div class="summary-hello"><span class="summary-affil">${u.type === "교구" ? `${u.gu}-${u.mok}` : `${u.bu}${u.grade ? " " + u.grade : ""}`}</span> <span class="summary-user">${u.name}</span> <span class="summary-honor">성도님</span><br>주님의 이름으로 환영합니다 🙌</div>
    </div>
    <!-- 「읽는 것」 둘을 위에 나란히 모은다 (2026-09-02).
         전에는 이 둘 사이에 이벤트 카드(#event-slot)가 끼어 묶음이 갈라졌다 —
         정보 · 카드 · 정보 순서라 무엇이 한 덩이인지 읽히지 않았다.
         이제 정보 둘 → 이벤트 카드 → 오늘 할 일 순이다. -->
    <div class="user-info" id="user-info">
      <div class="today-strip" id="today-strip"><span class="today-txt">오늘의 말씀 활동을 불러오는 중…</span></div>
      <!-- 진행 줄(sbLine · 마친 구절 수)은 2026-10-12 「📖 말씀 암송」 단추 안 둘째 줄로 옮겼다(친구) —
           같은 말이 상자와 단추에 두 번 나왔고, 마친 수는 「암송」 단추에 붙어 있을 때 뜻이 산다. -->
    </div>
    <!-- 이벤트는 「오늘 할 일」 바로 위 — 누르는 것들 바로 앞자리다 -->
    <div id="event-slot"></div>
    <!-- 홈 화면 정리: 알림 켜기 배너·신기능 홍보 카드 숨김(코드는 유지, 필요 시 되살리면 됨) -->
    <div id="push-nudge" hidden></div>
    <div id="store-nudge" hidden></div>
    <div id="km-nudge" hidden></div>
    <button class="todo-go ${TODO.cls}" id="${TODO.id}">
      <span class="todo-ic">${TODO.ic}</span>
      <span class="todo-body"><span class="todo-tx">${TODO.tx}</span>${TODO.sub ? `<span class="todo-sub">${TODO.sub}</span>` : ""}</span>
      ${GO_CHEV}
    </button>
    <div class="summary-actions sub-actions${SUB.length === 1 ? " one" : ""}">
      ${SUB.map((s) => `<button class="summary-go act-btn ${s.cls}" id="${s.id}"><span class="act-ic">${s.ic}</span><span class="act-tx">${s.tx}</span>${GO_CHEV}</button>`).join("")}
    </div>
    ${weeklyHtml}
    <!-- 이 두 칸은 **목사님 설교에서 나온 것**이다 (2026-09-02).
         전에는 「내 안에 거하는 말씀」이 여기 셋째로 있었는데 성격이 달랐다 —
         그건 긴 본문을 마디로 나눠 **외우는** 기능(진도·완료·마음에 둠·듣기)이라
         「말씀 목록」과 구조가 같고, 설교에서 나온 이 둘과는 계보가 다르다.
         셋이 한 줄에 있으면 「같은 종류」라는 뜻이 되어 버린다 → 아래 목록으로 옮겼다.
         ⚠️ 여기에 셋째를 더할 때는 **설교에서 나온 것인지** 먼저 볼 것. -->
    <div class="summary-actions feat-actions">
      <button class="summary-go sermon-act act-btn" id="open-sermon-chat"><span class="act-ic">💬</span><span class="act-tx">내게 주시는<br>말씀</span>${newBadge("sermon")}${newBadge("scAgent")}</button>
      <button class="summary-go med-act act-btn" id="open-meditation"><span class="act-ic">🌿</span><span class="act-tx">매일<br>묵상</span>${newBadge("meditation")}</button>
    </div>
    <!-- 성격별로 묶는다 (2026-09-02) — 전에는 일곱 줄이 같은 모양·다른 색으로 나열돼
         무엇이 무엇인지 색으로도 자리로도 알 수 없었다.
         ⚠️ 단추마다 있던 제 색(보라·초록·청록·금…)을 뗐다. 색은 「누구인가」가 아니라
            「무엇인가」를 말해야 한다 — 아래 CSS의 네 단계만 남긴다. -->
    <div class="grp-title">내 기록</div>
    ${/* 🏅 가을 말씀암송 동행 — 「내 기록」 바로 아래로(친구 2026-10-10). 전엔 「함께」 맨 위에 있었다.
          ⚠️ event-cta 금색은 style.css:2046-2053 에 이미 있다(새 CSS 안 만든다). 이름은 관리자가 적는
          값이라 boardEsc 로 그린다. 이름 뒤에 진행 문구를 붙이지 않는다 — nowrap+ellipsis 라 이름이
          잘린다. 진행은 fillStampPill 이 알약으로 꽂는다(id=open-event-list 로 찾으므로 자리는 안 탄다).
          2026-10-12 친구 — 바로 아래 있던 「📢 목장에 알리기」(id=share-event-home · 10/10 넣음)는 첫 화면에서 뺐다.
          같은 단추가 가을 동행 화면 도장판 아래에 있다(js/events.js #ev-share · shareEvent 는 그대로 쓴다). */""}
    ${eventVisible() ? `<button class="summary-help event-cta" id="open-event-list">🏅 ${boardEsc(eventLabelCached())}${newBadge("stamp")}</button>` : ""}
    <button class="summary-help" id="open-ranking">🏆 도전 순위 보기</button>
    ${ptVisible() ? `<button class="summary-help" id="open-pray-topics">📿 나의 기도노트${newBadge("pt")}</button>` : ""}
    <button class="summary-help" id="open-album">📖 나의 말씀 앨범</button>
    ${/* 사역현황(2026-10-01 친구 요청) — 사역신청과 사역 이력 확인을 한 묶음으로.
          둘 다 사역신청과 같은 문(ministryVisible — 미리보기·시험 참여자·신청 기간)이라 묶음 제목까지
          한 조건으로 감싼다(둘 다 숨는 날 제목만 남지 않게). 🗂️ — 📜 는 「내 안에 거하는 말씀」이 쓴다.
          설계 docs/superpowers/specs/2026-10-01-ministry-history-check-design.md §2 */""}
    ${/* 2026-10-05 친구 요청 — 묶음 이름 「사역현황」 → 「교회」, 🎓 교육 신청을 사역 이력 확인 아래로(「함께」에서 옮김).
          문은 단추마다 따로다(사역 둘 = ministryVisible · 교육 = eduVisible) — 제목은 하나라도 보이면 뜬다.
          2026-10-07 친구 요청 — 「교회」 → 「교회 생활」 · 「봉사 당번」 → 「봉사 당번 신청」(당번 화면 제목도 같은 이름). */""}
    ${ministryVisible() || eduVisible() || dutyVisible() || ocVisibleCached() || ocViewCached() ? `<div class="grp-title">교회 생활</div>` : ""}
    ${ministryVisible() ? `<button class="summary-help" id="open-ministry">🤝 ${ministryYear()}년 사역 신청${newBadge("ministry")}</button>
    ` : ""}
    ${ministryVisible() && MH_BUTTON ? '<button class="summary-help" id="open-ministry-history">🗂️ 25~26년 사역 확인</button>' : ""}
    ${ministryViewVisible() ? `<button class="summary-help" id="open-ministry-view">🤝 2027년 사역 신청 현황</button>` : ""}
    ${/* newBadge("edu") — FEAT_SINCE.edu 는 개시일에 적는다(없으면 NEW 가 안 뜬다)
          2026-10-12 친구 — 이름 「교육 신청」 → 「교육·강좌 신청」(이 이름은 이 단추 한 곳뿐 · 교육 화면 제목은 「🎓 교육」) */""}
    ${eduVisible() ? `<button class="summary-help" id="open-edu">🎓 교육·강좌 신청${newBadge("edu")}</button>` : ""}
    ${/* 🙋 봉사 당번(2026-10-06) — 문은 dutyVisible(dutyOpen 또는 시험 참여자). FEAT_SINCE.duty 는 개시일에 적는다(없으면 NEW 가 안 뜬다) */""}
    ${dutyVisible() ? `<button class="summary-help" id="open-duty">🙋 봉사 당번 신청${newBadge("duty")}</button>` : ""}
    ${menuListCached().includes("test") ? '<button class="summary-help" id="open-menu-test">🔒 권한 시험</button>' : ""}
    ${menuListCached().includes("welcome") ? '<button class="summary-help" id="open-nf-card">🔒 새가족 카드</button>' : ""}
    ${menuListCached().includes("welcome") ? '<button class="summary-help" id="open-welcome">🔒 환영카드</button>' : ""}
    ${menuListCached().includes("welcome") ? '<button class="summary-help" id="open-nf-check">🔒 교육 현황</button>' : ""}
    ${menuListCached().includes("welcome") ? '<button class="summary-help" id="open-nf-invite">🔒 등록식</button>' : ""}
    ${/* 📝 헌금내역조회동의서(2026-12-11) — 문은 ocVisibleCached(서버가 명단·기간으로 판정 · 캐시 "1" 만 참). 지금 첫 화면(A안)은 HA_GROUPS 「교회 생활」 끝이 옮겨 담는다 */""}
    ${ocVisibleCached() ? '<button class="summary-help" id="open-offering-consent">📝 헌금내역조회동의서</button>' : ""}
    ${/* 📋 헌금내역조회동의서 현황(2026-12-12) — 문은 ocViewCached(선거관리위원회가 정한 볼 분 · 캐시 "1" 만 참). A안은 「새 소식」 동의서 바로 아래로 옮겨 담는다(HA_NEWS) */""}
    ${ocViewCached() ? '<button class="summary-help" id="open-oc-view">📋 헌금내역조회동의서 현황</button>' : ""}
    ${/* 📚 암송 과정(2026-10-13 · docs/notes/navigators.md) — 「함께」 바로 위(친구 2026-10-13). 이 옛 첫 화면(롤백용 · HOME_LAYOUT="old")에는
          네비게이토 한 줄만 둔다 — 쉴만한 물가·내 안에 거하는 말씀·퀴즈는 옛 자리 그대로(옛 화면을 바꾸지 않는다).
          지금 첫 화면(A안)은 HA_GROUPS 의 「암송 과정」이 넷을 옮겨 담는다(제목은 그쪽 것이 보인다 · 설명서 쉴만한 물가 줄도 HOME_LAYOUT 으로 갈라 쓴다).
          문은 naviVisible(app_config naviPublic · 🧪 시험 참여자 · ?navi=1) — 닫힌 동안은 제목째 없다. 화면 코드는 누를 때 받는다(openNavi). */""}
    ${naviVisible() ? `<div class="grp-title">암송 과정</div>
    <button class="summary-help" id="open-navi">📚 주제별 성경암송${newBadge("navi")}</button>` : ""}
    <div class="grp-title">함께</div>
    <button class="summary-help" id="open-board">💬 문의·응원·기도</button>
    ${/* 💌 축복기도 말씀카드(2026-11-07 · 11-10 친구 — 🎓 수험생 응원기도카드 자리로 옮기고 🎓 단추는 걷음) — 문(cardMoreVisible · 🧪 시험 참여자 먼저) 안에만.
          판은 js/pray-share.js openCardPick(맨 위에서 카드 고르기 · 🎓 수험생은 12/11 까지 맨 앞). A안은 「함께」 맨 앞으로 옮겨 담는다(HA_GROUPS) */""}
    ${cardMoreVisible() ? `<button class="summary-help" id="open-cards">💌 축복기도 말씀카드${newBadge("cards")}</button>` : ""}
    ${/* 2026-09-25 순서 바꿈(친구 요청) — 가정 축복 기도문이 쉴만한 물가보다 위. */""}
    <button class="summary-help" id="open-prayer">🙏 가정 축복 기도문${newBadge("prayer")}</button>
    ${psalmVisible() ? `<button class="summary-help" id="open-psalm">🐑 쉴만한 물가${newBadge("psalm")}</button>` : ""}
    ${/* ⚠️ 2026-09-23 첫 화면 단추를 뺀다(성도님 결정) — 「🎵 찬양 · 곡명 ↗」은
          **매일 묵상 창 맨 아래 줄**에만 둔다. 게이트(app_config.songPublic)는 켜진 채라
          묵상 창 CTA·앱 안 찬양 화면(openSongToday)·기록(feature_log)은 그대로 산다.
          다시 넣으려면 songVisible() 조건으로 id="open-song" 단추를 이 자리에 되살린다. */""}
    <!-- ⚠️ 2026-09-11 이름 변경: 「시편 말씀 액자」 → 「쉴만한 물가」(시편 23편 2절,
         성도님 결정) — 「액자」가 낯설고, 매일 하지 않으면 안 될 것 같은 부담을 줄이려고
         쉼·인도받음의 이미지로 바꿨다. id="open-psalm"·내부 함수명(js/psalm.js)·엑셀·
         설계 문서는 그대로 「시편」이다 — 화면에 뜨는 이름만 바뀐 것이고, 코드 이름까지
         바꾸면 그 파일들과 갈라져 오히려 헷갈린다.
         이모지는 🐑(양) — 처음엔 🏞️(물가 풍경)이었는데, 산·나무·집이 겹친 작은 사각
         그림처럼 보여 「액자」 느낌이 되살아난다는 지적(2026-09-11)으로 다시 바꿨다.
         시편 23편이 "여호와는 나의 목자시니"로 시작하니, 장소(물가)보다 인도받아
         쉰다는 이 시편의 핵심에 더 가깝다. -->
    ${passagesVisible() ? `<button class="summary-help" id="open-passages">📜 내 안에 거하는 말씀${newBadge("passages")}</button>` : ""}
    <!-- 「더 보기」 — 자주 누르지 않는 넷을 접어 둔다(연 상태는 기억한다).
         ⚠️ 순서와 모양은 성도님이 직접 정하셨다(2026-09-10): 필사 → 퀴즈 → 찬양 → 설교,
            넷 다 같은 옷(.summary-help 기본 = 청색 선·청색 글). 그전에는 아카이브 둘만
            흰 바탕 회색선(.ext-cta)이었다 — 「앱 밖으로 나감」을 색으로 말하던 것인데,
            성도님이 「모두 동일하게」로 정하셨으므로 그 말은 **↗ 표시가 혼자 맡는다.**
            .ext-cta 규칙은 style.css 에 남겨 두었다(되돌릴 때 쓰라고, 지금은 안 쓰인다).
         ⚠️ 퀴즈·필사가 여기로 내려왔어도 **앱 안 기능**이라 ↗ 를 붙이지 않는다. -->
    <button class="grp-more" id="more-toggle" aria-expanded="false" aria-controls="more-box">더 보기 <span class="gm-caret">▾</span></button>
    <div id="more-box" hidden>
      <button class="summary-help" id="open-pilsa">✍️ 성경필사 노트 신청</button>
      ${relayVisible() ? '<button class="summary-help" id="open-relay">✍️ 릴레이 성경쓰기</button>' : ""}
      ${peopleVisible() ? '<button class="summary-help" id="open-people">🧑‍🤝‍🧑 성경 인물 찾기</button>' : ""}
      <button class="summary-help" id="open-quiz">🎯 성경말씀 암송 퀴즈</button>
      <button class="summary-help" id="open-praise">🎵 찬양 아카이브 <span class="ext-mark">↗</span></button>
      <button class="summary-help" id="open-sermon-archive">📺 말씀 아카이브 <span class="ext-mark">↗</span></button>
      <button class="summary-help" id="open-youtube">▶️ 고척교회 유튜브 <span class="ext-mark">↗</span></button>
    </div>
    <div id="event-slot-bottom"></div>
    <div class="summary-icons summary-icons-bottom">
      <div class="icon-cap"><button class="summary-icon icon-alarm" id="open-alarm" aria-label="매일 암송 알림 받기" title="매일 암송 알림 받기">🔔</button><span class="icon-cap-label">알림</span></div>
      <div class="icon-cap"><button class="summary-icon" id="toggle-ref-first" aria-label="도전에 구절 먼저 쓰기 전환" title="도전에 구절 먼저 쓰기 전환">📕</button><span class="icon-cap-label" id="toggle-ref-first-label">구절</span></div>
      <div class="icon-cap"><button class="summary-icon" id="toggle-card-input" aria-label="암송 입력 방법 전환" title="암송 입력 방법 전환">⌨️</button><span class="icon-cap-label" id="toggle-card-input-label">쓰기</span></div>
      <div class="icon-cap"><button class="summary-icon" id="open-help-summary" aria-label="도움말" title="도움말">❓</button><span class="icon-cap-label">도움말</span></div>
      <div class="icon-cap"><button class="summary-icon" id="open-settings" aria-label="설정" title="설정">⚙️</button><span class="icon-cap-label">설정</span></div>
    </div>
  </div>
</div>
`;

  document.getElementById("go-list").addEventListener("click", renderVerseList);
  setupMoreToggle();   // 「더 보기」 — 필사·퀴즈·아카이브 둘
  loadTodayCount(u); // 첫 화면 '오늘 N회' 띠 채우기
  fillStampPill(u);  // 가을 말씀 동행 — 이벤트 단추 안 진행 알약(●●○)
  renderEventButton();  // 이미 로드된 설정이 있으면 즉시 표시
  renderStoreNudge();   // 웹으로 오신 분께 스토어 앱 안내 한 줄(2026-10-09)
  renderKmNudge();   // 💬 카톡으로 묵상 받기 띠(2026-12-24) — 상태가 확실히 꺼짐 · 문 열림 · 접기 안 함일 때만(자리는 T20 에서 격자 첫 화면을 보고 확정)
  loadEventState();     // 서버에서 설정·응모여부 갱신 후 다시 표시
  document.getElementById("open-board").addEventListener("click", renderBoard);
  // 💌 축복기도 말씀카드 — 판은 누를 때 받는다(js/pray-share.js) · 맨 위에서 카드를 고른다(openCardPick · 수험생 카드는 기간 안에만 맨 앞) · 두 번 눌러도 판은 하나
  //   💌 주제 고르기(문 cardTopicsVisible · 🧪 먼저) — 주제를 고르면 그 카드 판 · 철마다 기간은 둔 값으로 바로 그리고 서버 값은 오면 고친다(옛 pray-share.js 면 지금 판으로)
  { const b = document.getElementById("open-cards");   // 문(cardMoreVisible) 밖에는 없다
    if (b) b.addEventListener("click", () => { markFeatSeen("cards"); scRemoveBadge("open-cards"); withLazyJs("prayShare", () => {
      if (cardTopicsVisible() && typeof openCardTopics === "function") {
        openCardTopics(cardSuneungOn(), cardSeasonsCached());
        refreshCardSeasons((v) => { if (typeof pshTopicsUpdate === "function") pshTopicsUpdate(v); });
      } else if (typeof openCardPick === "function") openCardPick(cardSuneungOn());
      else appAlert(typeof openPrayShare === "function" ? "앱이 새 판으로 바뀌었어요. 앱을 껐다가 다시 열어 주세요." : "보내기 화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요.");
    }); }); }
  document.getElementById("open-prayer").addEventListener("click", () => openPrayerBook());   // 화면 코드는 누를 때 받는다(js/prayer.js)
  const minBtn = document.getElementById("open-ministry");   // 기간 밖에는 아예 없다
  if (minBtn) minBtn.addEventListener("click", () => {
    loadLazyJs("ministry").catch(() => {}); lifeEnter(() => openMinistry());   // 확인 번호 문을 묻는 동안 화면 코드(js/ministry.js)를 함께 받는다 · 들어올 때마다 서버에서 지금 상태
  });
  const mhBtn = document.getElementById("open-ministry-history");   // 사역신청과 같은 문 — 기간 밖에는 없다
  if (mhBtn) mhBtn.addEventListener("click", () => {
    loadLazyJs("ministry").catch(() => {}); lifeEnter(() => openMinistryHistory());   // 확인 번호 문 · 화면 코드는 사역신청과 같은 파일(js/ministry.js)
  });
  document.getElementById("open-pilsa").addEventListener("click", () => {
    loadLazyJs("pilsa").catch(() => {}); lifeEnter(() => openPilsaApply());   // 확인 번호 문을 묻는 동안 화면 코드(js/pilsa.js)를 함께 받는다
  });
  { const b = document.getElementById("open-song");   // 2026-09-23부터 첫 화면엔 없다(위 주석)
    if (b) b.addEventListener("click", () => { markFeatSeen("song"); openSongToday(songCacheToday()); }); }
  loadTodaySong();   // 단추는 없어도 오늘 곡을 미리 받아 둔다 — 묵상 창이 그 캐시를 쓴다(왕복은 하루 한 번)
  // 형제 앱(찬양·말씀 아카이브)으로 이동 — 새 탭이라 암송 진행 상태를 잃지 않는다
  document.getElementById("open-praise").addEventListener("click", () => window.open("https://worship.onlybible.kr/", "_blank", "noopener"));
  document.getElementById("open-sermon-archive").addEventListener("click", () => window.open("https://sermon.onlybible.kr/", "_blank", "noopener"));
  // 고척교회 유튜브 채널(2026-10-13 친구) — 앱 밖(유튜브 앱·크롬)으로 나간다. 앱이 유튜브로 보내는 것은 없다(주소만 연다).
  document.getElementById("open-youtube").addEventListener("click", () => window.open("https://www.youtube.com/@GocheokCh", "_blank", "noopener"));
  fillBoardBadge(); // 최근 1주 새 글/답글 있으면 게시판 버튼에 배지
  if (weeklyVerse) document.getElementById("weekly-start").addEventListener("click", () => startTest(weeklyVerse));
  { const b = document.getElementById("weekly-share");   // WEEKLY_SHARE 가 false 면 없다
    if (b && weeklyVerse) b.addEventListener("click", () => shareWeeklyVerse(weeklyVerse)); }
  // 📤 오른쪽 위 작은 아이콘(2026-11-05 친구) — 그림 한 장 판(js/pray-share.js openVerseShare) · 판 아래 「🔗 주소로 보내기」는 위 shareWeeklyVerse
  //   두 번 눌러도 판은 하나(openVerseShare 가 열린 판을 다시 쓴다) · 첫 화면은 그대로 남으니 창 걷기는 없다
  { const ic = document.getElementById("weekly-share-ic");
    if (ic && weeklyVerse) ic.addEventListener("click", () => withLazyJs("prayShare", () => {
      if (typeof openVerseShare === "function") openVerseShare({ no: weeklyVerse.no, text: weeklyVerse.text, refFull: weeklyVerse.refFull, refShort: weeklyVerse.refShort,
                                                                  sermonTitle: weeklyVerse.sermonTitle, pastor: weeklyVerse.pastor, date: weeklyVerse.date });
      else appAlert(typeof openPrayShare === "function" ? "앱이 새 판으로 바뀌었어요. 앱을 껐다가 다시 열어 주세요." : "보내기 화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요.");
    })); }
  fillWeeklySummaryBtn(weeklyVerse); // 요약이 있으면 '설교보기' 옆에 요약보기 버튼 추가
  // 🔁 복습 단추는 2026-10-11 첫 화면에서 뺐다(위 TODO 주석) — 되살리면 여기도 함께.
  document.getElementById("go-challenge").addEventListener("click", startChallenge);
  document.getElementById("open-meditation").addEventListener("click", () => { markFeatSeen("meditation"); scRemoveBadge("open-meditation"); maybeShowWeeklyMeditation(true, true); });
  document.getElementById("open-sermon-chat").addEventListener("click", () => { markFeatSeen("sermon"); markFeatSeen("scAgent"); renderSermonChat(); });
  // ⚠️ logFeature("album",0) 은 여기(연 자리)에 둔다 — renderAlbum() 안에 두면 그 화면 안
  //    갈래 칩·가리기·섞기·고르기 같은 칩을 누를 때마다 renderAlbum() 이 다시 불려 "다시 그림"을
  //    "다시 엶"으로 잘못 센다(2026-09-23 리뷰). renderAlbum() 은 이 단추 말고 자기 자신 안에서만
  //    또 불린다 — 이 자리가 유일한 진입점이다.
  document.getElementById("open-album").addEventListener("click", () => { logFeature("album", 0); renderAlbum(); });
  { const b = document.getElementById("open-passages"); if (b) b.addEventListener("click", () => { markFeatSeen("passages"); renderPassageList(); }); }
  { const b = document.getElementById("open-edu"); if (b) b.addEventListener("click", () => {
      markFeatSeen("edu");
      loadLazyJs("edu").catch(() => {});   // 아직 못 받았으면 확인 번호 문을 묻는 동안 함께 받는다
      lifeEnter(() => withLazyJs("edu", () => {   // 확인 번호 문 → 화면 코드(지연 · 보통은 이미 받아 두었다)
        if (typeof renderEduList === "function") renderEduList();
        else appAlert("교육 화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요.");
      }));
    });
    if (b) lazyJsSoon("edu"); }   // 단추가 보이면 미리 받아 둔다(한가할 때)
  { const b = document.getElementById("open-ministry-view"); if (b) {   // 📋 2027년 사역신청 현황(2026-11-30)
    b.addEventListener("click", () => {
      loadLazyJs("ministryView").catch(() => {});   // 확인 번호 문을 묻는 동안 함께 받는다
      lifeEnter(() => withLazyJs("ministryView", () => {
        if (typeof renderMinistryView === "function") renderMinistryView();
        else appAlert("사역신청 현황을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요.");
      }));
    });
    lazyJsSoon("ministryView"); } }   // 단추가 보이면 미리 받아 둔다(한가할 때)
  { const b = document.getElementById("open-people"); if (b) {   // 🧑‍🤝‍🧑 성경 인물 찾기(2026-12-22 · 문 peopleVisible) — 서버를 안 부르니 기록도 없다
    b.addEventListener("click", () => {
      withLazyJs("people", () => {
        if (typeof renderPeopleHome === "function") renderPeopleHome();
        else appAlert("성경 인물 화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요.");
      });
    });
    lazyJsSoon("people"); } }
  { const b = document.getElementById("open-relay"); if (b) {   // ✍️ 릴레이 성경쓰기(2026-12-02 · 문 relayVisible) — 확인 번호 문은 걸지 않는다(relayVisible 위 주석)
    b.addEventListener("click", () => {
      logFeature("relay", 1);   // 열기 = item 1(feature_log relay — 값 표는 supabase/feature_log.sql 머리)
      withLazyJs("relay", () => {
        if (typeof renderRelayHome === "function") renderRelayHome();
        else appAlert("릴레이 성경쓰기 화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요.");
      });
    });
    lazyJsSoon("relay"); } }   // 단추가 보이면 미리 받아 둔다(한가할 때)
  { const b = document.getElementById("open-pray-topics"); if (b) b.addEventListener("click", openPrayTopics); }   // 📿 나의 기도제목 2027(2026-12-21 · 문 ptVisible) — 확인 번호 문을 지난다(openPrayTopics · 안내 팝업의 「지금 적기」와 같은 길)
  { const b = document.getElementById("open-duty"); if (b) b.addEventListener("click", () => {
      markFeatSeen("duty");
      loadLazyJs("duty").catch(() => {});   // 아직 못 받았으면 확인 번호 문을 묻는 동안 함께 받는다
      lifeEnter(() => withLazyJs("duty", () => {   // 확인 번호 문 → 화면 코드(지연 · 보통은 이미 받아 두었다)
        if (typeof renderDutyList === "function") renderDutyList();
        else appAlert("봉사 당번 화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요.");
      }));
    });
    if (b) lazyJsSoon("duty"); }   // 단추가 보이면 미리 받아 둔다(한가할 때)
  { const b = document.getElementById("open-welcome"); if (b) b.addEventListener("click", () => {
      Promise.all([loadLazyJs("menuAccess"), loadLazyJs("welcome")]).then(() => openWelcome())
        .catch(() => appAlert("화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요."));
    }); }
  { const b = document.getElementById("open-nf-card"); if (b) b.addEventListener("click", () => {
      Promise.all([loadLazyJs("menuAccess"), loadLazyJs("welcome"), loadLazyJs("nfCard")]).then(() => openNfCard())
        .catch(() => appAlert("화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요."));
    }); }
  { const b = document.getElementById("open-nf-check"); if (b) b.addEventListener("click", () => {
      Promise.all([loadLazyJs("menuAccess"), loadLazyJs("welcome"), loadLazyJs("nfCheck")]).then(() => openNfCheck())
        .catch(() => appAlert("화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요."));
    }); }
  { const b = document.getElementById("open-nf-invite"); if (b) b.addEventListener("click", () => {
      Promise.all([loadLazyJs("menuAccess"), loadLazyJs("welcome"), loadLazyJs("nfInvite")]).then(() => openNfInvite())
        .catch(() => appAlert("화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요."));
    }); }
  { const b = document.getElementById("open-menu-test"); if (b) b.addEventListener("click", () => {
      withLazyJs("menuAccess", () => {
        if (typeof openMenuGate === "function") openMenuGate("test", openTestMenu);
        else appAlert("화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요.");
      });
    }); }
  { const b = document.getElementById("open-offering-consent"); if (b) b.addEventListener("click", () => {   // 📝 헌금내역조회동의서(2026-12-11) — 교회 생활 확인 번호 문 · 미리 받지 않는다(명단에 든 소수만 보는 단추)
      loadLazyJs("offeringConsent").catch(() => {});   // 아직 못 받았으면 확인 번호 문을 묻는 동안 함께 받는다
      lifeEnter(() => withLazyJs("offeringConsent", () => {   // 확인 번호 문 → 화면 코드(지연)
        if (typeof openOfferingConsent === "function") openOfferingConsent();
        else appAlert("헌금내역조회동의서 화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요.");
      }));
    }); }
  { const b = document.getElementById("open-oc-view"); if (b) b.addEventListener("click", () => {   // 📋 헌금내역조회동의서 현황(2026-12-12) — 교회 생활 확인 번호 문 · 동의서와 같은 지연 파일 · 미리 받지 않는다(볼 분은 몇 분뿐)
      loadLazyJs("offeringConsent").catch(() => {});
      lifeEnter(() => withLazyJs("offeringConsent", () => {
        if (typeof openOcView === "function") openOcView();
        else appAlert("헌금내역조회동의서 현황 화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요.");
      }));
    }); }
  { const b = document.getElementById("open-psalm"); if (b) b.addEventListener("click", () => { markFeatSeen("psalm"); renderPsalmHome(); }); }
  // 📚 네비게이토 — 연 자리에서 한 번 센다(묶음 목록으로 되돌아올 때마다 세지 않게 · album 과 같다). 서버 FEATURES 에 navi 를 더하는 날부터 쌓인다.
  //   미리 받지 않는다(열면 모두에게 보이는 단추 — 미리 받으면 첫 화면 바이트가 안 준다 · 기도문·사역과 같다).
  { const b = document.getElementById("open-navi"); if (b) b.addEventListener("click", () => { markFeatSeen("navi"); logFeature("navi", 0); openNavi(); }); }
  // ⚠️ renderEventList 는 js/events.js 에 있다 — 그 파일이 안 실려도 첫 화면이 죽지
  //    않게 막고, 말없이 아무 일도 안 일어나는 대신 까닭을 알려 준다.
  { const b = document.getElementById("open-event-list");
    if (b) b.addEventListener("click", () => {
      markFeatSeen("stamp");
      if (typeof renderEventList === "function") renderEventList(null);
      else appAlert("이벤트 화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요.");
    }); }
  document.getElementById("open-ranking").addEventListener("click", () => renderRanking());
  // 퀴즈는 quiz/ 아래 따로 있는 화면이다(로그인 없이 열리고 app.js를 쓰지 않는다).
  //   같은 주소 안이라 설치된 앱에서 눌러도 앱 밖으로 나가지 않는다.
  document.getElementById("open-quiz").addEventListener("click", () => { location.href = "quiz/"; });
  document.getElementById("open-help-summary").addEventListener("click", () => renderManual(renderSummary, -1));
  document.getElementById("open-settings").addEventListener("click", renderSettings);
  document.getElementById("open-alarm").addEventListener("click", alarmFromHome);
  // 📲 바로가기 자리를 대신한 암송 입력 방법(쓰기/카드) 전환 — 설정 화면의
  // cardstart-row와 같은 상태(CARD_START_KEY)를 쓴다. 눌러야 데이터가 나가는
  // 것도 아니고 화면 전환도 없어 아이콘 한 칸으로 충분하다.
  setupCardToggleIcon();
  // "공유" 아이콘 자리를 대신한 "도전에 구절 먼저 쓰기" 전환 — 공유 자체는 없어진 게
  // 아니라 설정 화면(share-btn)에 그대로 있다(2026-08-31 사용자 결정).
  setupRefFirstToggle();
  // 아직 알림을 안 켠 사람: 종 아이콘만 강조한다.
  // (상단 '알림 켜기' 배너는 홈 화면 정리로 숨김 — showPushNudge 코드는 유지)
  (async () => {
    try {
      const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
      const sub = reg && await reg.pushManager.getSubscription();
      const bell = document.getElementById("open-alarm");
      if (bell && !sub) bell.classList.add("pulse");
    } catch (e) {}
  })();
  if (homeBPreview()) applyHomeB();   // 🧪 첫 화면 B안 미리보기(?home=b 로 연 기기만)
  else if (homeAActive()) applyHomeA();   // 첫 화면 A안(2026-10-13~ 모두 · HOME_LAYOUT) — 이번 주 말씀 아래만
  else if (HOME_LAYOUT === "a" && homeOldView()) applyHomeOldBar();   // 이 기기만 옛 첫 화면(?home=old)
  fitTodoSub();   // 「말씀 암송」 둘째 줄을 꼭 한 줄로
  try { if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitTodoSub); } catch (e) {}
  maybeAutumnPopup();   // 가을 말씀암송 동행 개시 1회 안내(열린 회차가 autumn-2026 이면 한 번만)
  relayInviteMaybeOpen();   // ✍️ 초대 링크로 들어왔고 로그인 · 문이 열려 있으면 「들어갈까요?」(js/relay.js openRelayJoin · 한 번만)
}

// 「📖 말씀 암송」 둘째 줄(마친 구절 수)은 **꼭 한 줄**(친구 2026-10-12) — 꺾지도 자르지도 않는다.
//   좁은 폰(320px · 어르신들이 「화면 크게」를 켜면 폭이 그만큼 좁아진다)이나 글자 크게 설정에서 넘치면
//   글씨를 0.5px 씩 줄여 맞춘다(10px 까지). 글꼴이 늦게 내려오거나(fonts.ready) 화면 폭이 바뀌면 다시 잰다.
function fitTodoSub() {
  const el = document.querySelector("#go-list .todo-sub");
  if (!el) return;
  el.style.fontSize = "";
  el.style.whiteSpace = "";
  let fs = parseFloat(getComputedStyle(el).fontSize) || 14;
  // 새해 격자 — 두 단추를 한 줄에 둔 칸(.ha-cta2 · display: grid)은 폭이 반쯤이라 12px 까지만 줄이고,
  //   그래도 넘치면(좁은 폰 · 글씨 크게) 10px 로 깎지 않고 원래 크기로 두 줄로 꺾는다(친구 2026-12-22 「같은 줄에」).
  const box = el.closest(".ha-cta2");
  const two = !!box && getComputedStyle(box).display === "grid";
  const floor = two ? 12 : 10;
  for (let i = 0; i < 24 && el.scrollWidth > el.clientWidth + 0.5 && fs > floor; i++) {
    fs -= 0.5;
    el.style.fontSize = fs + "px";
  }
  if (two && el.scrollWidth > el.clientWidth + 0.5) { el.style.fontSize = ""; el.style.whiteSpace = "normal"; }
}
let _fitTodoSubT = 0;
window.addEventListener("resize", () => { clearTimeout(_fitTodoSubT); _fitTodoSubT = setTimeout(fitTodoSub, 120); });

// 「더 보기」 — 필사·퀴즈·아카이브 둘. 이건 연 상태를 기억한다.
// 자주 쓰시는 분이 매번 다시 펴야 하면 접어 둔 뜻이 없다.
const MORE_OPEN_KEY = "home-more-open";
function setupMoreToggle() {
  const btn = document.getElementById("more-toggle");
  const box = document.getElementById("more-box");
  if (!btn || !box) return;
  const apply = (open) => {
    box.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    btn.classList.toggle("open", open);
  };
  let open = false;
  try { open = localStorage.getItem(MORE_OPEN_KEY) === "1"; } catch (e) {}
  apply(open);
  btn.addEventListener("click", () => {
    open = box.hidden;
    apply(open);
    try { localStorage.setItem(MORE_OPEN_KEY, open ? "1" : "0"); } catch (e) {}
  });
}

// ============================================================
// 가정 축복 기도문 (2026-09-03)
//   104편을 「오늘의 기도문 한 편 + 주제로 찾기」 한 화면에 담는다.
//   ⚠️ 쓰기·채점·진도가 없다 — 이건 「외우는 것」이 아니라 「읽고 축복하는 것」이다.
//      도전 순위에 섞으면 둘 다 흐려진다.
//   ⚠️ 104편을 목록으로 먼저 내놓지 않는다. 어르신께 104개 중 고르라는 것이
//      그 자체로 벽이다. 오늘 한 편이 먼저고, 주제는 그 아래에 둔다.
//   자료는 blessings.json — 83KB라 **화면에 들어올 때만** 받는다(글꼴 765KB 사건과 같은 이유).
// ============================================================
let prayCache = null;
// ⚠️ 기도문 **화면**(renderPrayerBook·drawPrayer·크게 보기·주제 목록·배경음악·연속듣기)은 js/prayer.js 로 옮겼다 — 필요할 때 받는다(2026-10-12 · docs/notes/lazy-load.md).
//    여기 남은 것은 화면 밖에서도 쓰는 것뿐: loadPrayers·prayToday·prayFill(tests/widget-parity.py 가 운영 사이트에서 부른다) · 묵상 창 「🙏 기도」(fetchTodayBlessing·openBlessingModal) · PRAY_ORN(js/psalm.js) · logFeature(여러 화면).

async function loadPrayers() {
  if (prayCache) return prayCache;
  // DB(blessings 표)에서 받는다. 표를 아직 안 만든 판에서는 파일로 물러선다 —
  // ⚠️ blessings.json 은 **폴백일 뿐** 진짜 자료가 아니다. 내용을 고칠 때는
  //    supabase/blessings.sql 을 다시 만들어 DB 를 고치고, 파일도 함께 갱신할 것.
  try {
    const d = await api.getBlessings();
    if (d && d.ok && Array.isArray(d.blessings) && d.blessings.length) {
      prayCache = d.blessings;
      return prayCache;
    }
  } catch (e) {}
  const r = await fetch("blessings.json?v=" + APP_BUILD);
  prayCache = await r.json();
  return prayCache;
}

// 이름에 따라 조사를 고른다 — 말씀 카드에 쓴 규칙과 같다.
// ⚠️ ㄹ 받침은 「으로」가 아니라 「로」다: 김윤월로(○) 김윤월으로(×).
function prayJong(name) {
  const bare = String(name).replace(/<[^>]*>/g, "");   // 태그를 뺀 진짜 이름의 끝 글자로 본다
  const c = bare.charCodeAt(bare.length - 1);
  return (c >= 0xac00 && c <= 0xd7a3) ? (c - 0xac00) % 28 : 0;
}
// 이름을 눈에 띄게 — 화면용. ⚠️ 이름은 성도님이 직접 치는 값이라 반드시 escape 한다.
//   낭독(TTS)에는 태그가 섞이면 안 되므로 prayFill(민글) 을 따로 쓴다.
function prayEsc(t) {
  return String(t == null ? "" : t)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
// 읽기 좋게 **문단으로만** 나눈다.
//   문장 중앙값이 63자, 최장 182자다 — 한 덩이로 두면 소리 내어 읽을 때 숨 쉴 자리가 없다.
//   ⚠️ 그렇다고 마디(쉼표·연결어미)까지 끊으면 안 된다. 폰마다 폭이 달라 **줄이 들쭉날쭉**해진다
//      — 글자 수로 끊은 자리와 브라우저가 접는 자리가 어긋나 짧은 토막이 생긴다(2026-09-03 되돌림).
//      나누는 것은 문장까지, 줄 접는 것은 브라우저에 맡긴다.
// 맺음말은 자료가 아니라 **늘 같은 한 줄**이라 여기서 붙인다(104편에 같은 문장을 넣지 않는다).
//   ⚠️ 문장을 가른 **뒤에** 붙인다 — 먼저 붙이면 안의 마침표에서 둘로 쪼개진다.
const PRAY_AMEN = "예수님의 이름으로 축복하며 기도합니다. 아멘!";
function prayChunks(t) {
  const out = String(t || "").replace(/([.!?])\s+/g, "$1").split("").filter(Boolean);
  out.push(PRAY_AMEN);
  return out;
}
function prayFillHtml(t, name) {
  return prayFill(prayEsc(t), '<b class="pr-nm">' + prayEsc(name) + "</b>");
}
function prayFill(t, name) {
  const j = prayJong(name);
  return String(t || "")
    .replace(/\{이름\}/g, name)
    .replace(/\{이\}/g,   j ? "이" : "가")
    .replace(/\{을\}/g,   j ? "을" : "를")
    .replace(/\{은\}/g,   j ? "은" : "는")
    .replace(/\{과\}/g,   j ? "과" : "와")
    .replace(/\{으로\}/g, (j === 0 || j === 8) ? "로" : "으로");
}
// 오늘 몇 번째 편인가 — 날짜로 돌린다(104편이면 석 달 반 동안 매일 다르다)
function prayToday(n) {
  const d = new Date(todayYmd() + "T00:00:00");
  return Math.floor(d.getTime() / 864e5) % n;
}

// 매일 묵상 창의 「🙏 오늘의 기도」 줄 — 아이폰 위젯과 같은 서버 액션(getTodayBlessing)을 쓴다.
//   ⚠️ blessings 전체(83KB)를 받지 않는다 — 기도문 화면에 들어갈 때만 받는 자료다. 여기선 제목만 있으면 된다.
//   ⚠️ 반드시 null 로 삼킨다 — 묵상 창이 이 리젝션에 통째로 사라진다(fetchTodaySong 과 같은 계약).
//   ⚠️ 누르면 renderPrayerBook()(js/prayer.js) 이 prayToday 로 같은 편을 연다 — 서버와 앱의 「오늘 한 편」은
//      tests/widget-parity.py 가 대조한다. date 를 todayYmd() 로 넘겨 두 쪽이 같은 날을 보게 한다.
let blessToday = null;   // { ymd, b } — 창이 하루에 몇 번 떠도 서버는 한 번만
function fetchTodayBlessing() {
  if (!window.api || !api.getTodayBlessing) return Promise.resolve(null);
  const ymd = todayYmd();
  if (blessToday && blessToday.ymd === ymd) return Promise.resolve(blessToday.b);
  return withTimeout(api.getTodayBlessing(ymd), 1500)
    .then((r) => {
      const b = r && r.ok && r.title ? r : null;
      if (b) blessToday = { ymd, b };
      return b;
    })
    .catch(() => null);
}

// 📤 기도문 보내기의 문(2026-11-04 · js/pray-share.js) — 기도문 화면(js/prayer.js · 지연)과 아래 「🙏 오늘의 기도」 창이 함께 본다.
//   그래서 늘 있는 app.js 에 둔다(기도문 화면보다 이 창이 먼저 뜰 수 있다). false 동안은 🧪 시험 참여자에게만 단추를 그린다 —
//   모두에게 열 때 true 한 줄 + bump · 설명서 한 줄(docs/notes/prayer-book.md 「2026-11 보내기」).
//   ⚠️ 이름을 v3.700~701 의 js/prayer.js 상수(PRAY_SHARE_PUBLIC)와 다르게 — 배포 직후 CDN 이 옛 prayer.js 를 주면 같은 이름의 const 가
//      「이미 선언됨」으로 그 파일을 통째로 깨뜨린다. 함수(prayShareVisible)는 다시 선언돼도 괜찮다 · 새 prayer.js 는 typeof 로 본다(옛 app.js 와 만날 때).
const PRAY_SHARE_OPEN = true;   // 2026-11-04 모두에게 열었다(친구 「게시해 주세요」 — 게시판 공지와 함께) · 닫으려면 false 한 줄 + bump
function prayShareVisible() { return PRAY_SHARE_OPEN || (typeof ministryTesterCached === "function" && ministryTesterCached()); }
// 🌿 오늘의 묵상 보내기(2026-11-04 친구 「그림 한 장 · 적용 질문 · 설교 제목 · 말씀」 · 같은 판 js/pray-share.js openMedShare) — 먼저 🧪 시험 참여자에게만.
//   친구가 시안을 보고 나면 true 한 줄 + bump · 설명서 한 줄(docs/notes/prayer-book.md 「2026-11 보내기」 끝).
const MED_SHARE_OPEN = true;   // 2026-11-04 모두에게 열었다(친구가 갤럭시에서 써 본 뒤 「열어주세요」 · 설명서 매일 묵상 장에 한 줄) · 닫으려면 false 한 줄 + bump
function medShareVisible() { return MED_SHARE_OPEN || (typeof ministryTesterCached === "function" && ministryTesterCached()); }
// 🌿 오늘의 묵상 창 — 날마다 바뀌는 배경 사진 · 제목 글꼴(2026-11-23 친구 「배경 이미지 및 폰트들을 매일 바꿔서」 · 「추천해 주시면 따르겠습니다」).
//   사진은 새로 그리지 않고 img/share 에 있는 보내기 · 말씀카드 그림 가운데 45장을 철마다 묶었다(풍성 · 수채화(그림풍) · 풍선 · 백조(행사 느낌)는 뺐다).
//   글자는 그림에 넣지 않는다 — 묵상 글은 DB 그대로 · 큰 글씨 · 어두운 모드 · 읽어 주기가 그대로다. 사진은 창 위쪽에만 깔고 제목 자리에서 판 색으로 스민다.
//   제목 글꼴은 여섯(일곱 요일과 엇갈려 같은 요일에 같은 글꼴로 굳지 않는다) — 새 글꼴은 그 제목 글자만 받는다(구글 글꼴 text= · 15~65KB · unicode-range 라 여러 번 받아도 합쳐진다).
//   ⚠️ 본문 글꼴은 그대로(읽기 쉬운 고딕) — 손글씨 꼴은 짧은 제목에만. 읽을 것 docs/notes/meditation.md 끝 「날마다 바뀌는 배경 · 제목 글꼴」.
const MED_BG_OPEN = true;   // 2026-11-23 모두에게 열었다(친구가 폰에서 본 뒤 「네 열어주세요」) · 닫으려면 false 한 줄 + bump
function medBgVisible() { return MED_LAYOUT === "a" && (MED_BG_OPEN || (typeof ministryTesterCached === "function" && ministryTesterCached())); }
const MED_BG = {
  all: ["bg-dawn", "card-suneung-1", "bg-sea", "card-suneung-3", "bg-lake", "card-suneung-5", "card-suneung-6", "card-suneung-8",
        "card-birthday-2", "card-wedding-2", "card-comfort-1", "card-newyear-1"],   // 사계절 — 새벽 · 해돋이 · 바다 · 독수리 · 호수 · 물줄기 · 찻잔 · 노을 · 아침해 · 두 나무 · 물안개 · 해돋이(바다)
  spring: ["bg-blossom", "card-newstart-3", "card-birthday-1", "card-newstart-1", "card-wedding-1", "card-comfort-3", "card-healing-2"],   // 3~5월 꽃길 · 매화 · 꽃밭 · 새싹 · 장미길 · 들꽃 · 창가
  summer: ["bg-lavender", "card-healing-1", "card-newstart-2", "card-comfort-2", "card-healing-3", "card-healing-2"],   // 6~8월 라벤더 · 숲볕 · 오솔길 · 골짜기 · 들길 · 창가
  autumn: ["bg-maple", "bg-persimmon", "card-suneung-2", "bg-wheat", "bg-basket", "card-suneung-4"],   // 9~11월 단풍길 · 감나무 · 은행잎 · 들판 · 열매 · 들녘
  winter: ["card-suneung-9", "card-christmas-2", "card-suneung-7", "card-christmas-3", "card-newyear-3", "card-christmas-1", "card-suneung-10", "card-newyear-2"],   // 12~2월 첫눈 · 눈숲 · 담요 · 설경 · 눈꽃 · 눈 언덕 · 촛불 · 새길
  // 11/23~12/31 은 성탄 카드 그림 열만(친구 2026-11-23 「이번주부터 크리스마스 12월 말까지 이미지로」) — 트리 · 눈 언덕 · 별빛 트리 · 눈숲 · 구유 · 설경 · 촛불 · 창가 · 오너먼트 · 리스
  christmas: ["card-christmas-4", "card-christmas-1", "card-christmas-6", "card-christmas-2", "card-christmas-8", "card-christmas-3",
              "card-christmas-5", "card-christmas-9", "card-christmas-7", "card-christmas-10"],
};
// g = 구글 글꼴 family 값(없으면 이미 부르는 글꼴) · s = 글자가 작은 손글씨 꼴의 크기 배율
const MED_FONTS = [
  { f: "Nanum Myeongjo", w: 800 },
  { f: "Song Myung", w: 400, g: "Song+Myung" },
  { f: "Nanum Brush Script", w: 400, g: "Nanum+Brush+Script", s: 1.3 },
  { f: "Gowun Batang", w: 700 },
  { f: "Yeon Sung", w: 400, g: "Yeon+Sung", s: 1.08 },
  { f: "Nanum Pen Script", w: 400, g: "Nanum+Pen+Script", s: 1.3 },
];
// 그 날(kstDayNumber 값)의 사진 · 글꼴 — 순수 함수(tests/med-look.test.cjs). 철 사진과 사계절 사진을 번갈아 · 11/23~12/31 은 성탄 그림만.
function medDayLook(day) {
  const zip = (a, b) => { const out = []; for (let i = 0; i < Math.max(a.length, b.length); i++) { if (i < a.length) out.push(a[i]); if (i < b.length) out.push(b[i]); } return out; };
  const poolOf = (x) => {
    const dt = new Date(x * 86400000), m = dt.getUTCMonth() + 1, d = dt.getUTCDate();
    return ((m === 11 && d >= 23) || m === 12) ? MED_BG.christmas
      : zip(m >= 3 && m <= 5 ? MED_BG.spring : m >= 6 && m <= 8 ? MED_BG.summer : m >= 9 && m <= 11 ? MED_BG.autumn : MED_BG.winter, MED_BG.all);
  };
  const at = (n, x) => ((x % n) + n) % n;
  const p = poolOf(day), q = poolOf(day - 1);
  let i = at(p.length, day);
  if (p[i] === q[at(q.length, day - 1)]) i = at(p.length, i - 1);   // 철이 바뀐 첫날 — 어제와 같은 사진이 걸리면 하나 앞(뒤로 가면 다음 날과 겹친다)
  return { bg: p[i], font: MED_FONTS[at(MED_FONTS.length, day)] };
}
const medFontAsked = {};
function medLoadFont(ft, text) {
  if (!ft || !ft.g || !text || !document.fonts || !document.fonts.load) return Promise.resolve();
  const key = ft.g + "|" + text;
  if (!medFontAsked[key]) {
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?family=" + ft.g + "&text=" + encodeURIComponent(text) + "&display=swap";
    medFontAsked[key] = new Promise((ok) => { l.onload = ok; l.onerror = ok; setTimeout(ok, 4000); })
      .then(() => document.fonts.load(`${ft.w} 1em "${ft.f}"`, text)).catch(() => null);
    document.head.appendChild(l);
  }
  return medFontAsked[key];
}
// 창에 그 날의 사진 · 제목 글꼴을 입힌다 — 사진은 받은 뒤에 스며 나온다(못 받으면 지금처럼 흰 판) · 사진 높이는 제목 아래까지.
function medApplyLook(wrap, day) {
  const hero = wrap && wrap.querySelector(".med-hero"), title = wrap && wrap.querySelector("#med-title");
  if (!hero || !title || day == null) return;
  const look = medDayLook(day), ft = look.font;
  title.style.fontFamily = `"${ft.f}", "Nanum Myeongjo", serif`;
  title.style.fontWeight = String(ft.w);
  title.style.fontSize = (1.25 * (ft.s || 1)).toFixed(2) + "rem";   // 1.45 → 1.25(친구 2026-11-23 「버튼이 보이지 않아요」 — 사진이 없던 때 1.15)
  const fit = () => {
    hero.style.height = (title.offsetTop + title.offsetHeight + 26) + "px";
    hero.style.setProperty("--med-fade", (title.offsetHeight + 84) + "px");
  };
  fit();
  medLoadFont(ft, title.textContent).then(fit);
  const url = "img/share/" + look.bg + ".webp";
  if (hero.dataset.bg === url) return;
  hero.dataset.bg = url;
  hero.classList.remove("on");
  const im = new Image();
  im.onload = () => { if (hero.dataset.bg !== url) return; hero.style.setProperty("--med-bg", `url("${url}")`); hero.classList.add("on"); };
  im.src = url;
}
// 📖 이번 주 말씀 보내기(2026-11-05 친구 「첫 화면 이번 주 말씀도 · 오른쪽 위 작은 아이콘」 · 그림 + 주소 단추 · js/pray-share.js openVerseShare) — 먼저 🧪 시험 참여자에게만.
//   친구가 보고 나면 true 한 줄 + bump · 설명서 한 줄(docs/notes/prayer-book.md 끝 「📖 이번 주 말씀도 보내기」).
const VERSE_SHARE_OPEN = true;   // 2026-11-06 모두에게 열었다(친구 「올려주세요」 — 게시판 공지 「가족·목장 식구를 초대해 주세요」와 함께 · 설명서 말씀 암송 장에 한 줄) · 닫으려면 false 한 줄 + bump
function verseShareVisible() { return VERSE_SHARE_OPEN || (typeof ministryTesterCached === "function" && ministryTesterCached()); }
// 🎓 수험생 응원기도카드(2026-11-07 친구 · 기념일 말씀카드 첫 개시 — 수능 11/19 · 성적 통지 12/11 · 판은 js/pray-share.js openCardShare) — 먼저 🧪 시험 참여자에게만.
//   2026-11-10 친구 — 첫 화면 🎓 단추는 걷었다(💌 축복기도 말씀카드가 그 자리로) · 이제 💌 판 맨 위 카드 고르기에서만(cardSuneungOn 일 때 맨 앞) · 수험생 철(cardSuneungSeason — 교회 어드민 「💌 말씀카드 기간」 · 없으면 CARD_SUNEUNG_SEASON · KST · 두 끝 포함)이 지나면 배포 없이 저절로 빠진다(주제 고르기 판은 「시험·취업 준비」로 늘).
//   ⚠️ 새 이름은 옛 파일에 없던 것으로 — 다른 파일에 같은 이름의 const 가 있으면 배포 직후 CDN 옛 파일과 「이미 선언됨」으로 깨진다(prayer-book.md)
const CARD_SHARE_OPEN = true;   // 2026-11-07 모두에게 열었다(친구 「모두 열어 주세요」 — 게시판 공지와 함께 · 설명서 「가정 축복 기도문」 장에 한 걸음) · 닫으려면 false 한 줄 + bump
function cardShareVisible() { return CARD_SHARE_OPEN || (typeof ministryTesterCached === "function" && ministryTesterCached()); }
// 수험생 철(「지금 이때」에 수험생으로 · 옛 판은 카드 고르기 맨 앞) — 교회 어드민 「💌 말씀카드 기간」이 적은 cardSeasons.suneung(이 폰에 둔 값) · 없거나 틀린 꼴이면 기본 기간
//   ⚠️ 기본 기간은 세 곳이 같아야 한다 — 여기 · js/pray-share.js CARD_SETS.suneung.season(자료 덩이 · build_cards.py) · 교회 어드민 card-seasons-logic.js SEASONS
//   (2026-11-10 친구 「수험생 넣는 기간도」 — 그 전에는 끝날 12/11 이 이 자리에 박혀 있었다)
const CARD_SUNEUNG_SEASON = { from: "2026-11-07", to: "2026-12-11" };
function cardSuneungSeason() {
  const c = (cardSeasonsCached() || {}).suneung, ymd = /^\d{4}-\d{2}-\d{2}$/;
  return c && typeof c === "object" && ymd.test(String(c.from)) && ymd.test(String(c.to)) && c.from <= c.to ? { from: c.from, to: c.to } : CARD_SUNEUNG_SEASON;
}
function cardSuneungOn() { const w = cardSuneungSeason(), t = todayYmd(); return cardShareVisible() && w.from <= t && t <= w.to; }
// 💌 축복기도 말씀카드(2026-11-07 친구 「늘 쓰는 축하, 위로만 먼저」 — 생일 · 결혼기념일 · 새 출발 · 위로 · 병문안 · 날짜를 타지 않는다) — 첫 화면 「함께」 맨 앞 한 줄(2026-12-22 친구 · 2026-11-10 에는 「새 소식」 맨 위 · 처음엔 「함께」 가정 축복 기도문 아래) ·
//   판 맨 위에서 카드를 고른다(js/pray-share.js openCardPick · 🎓 수험생 카드는 cardSuneungOn() 일 때만 맨 앞) · 설명서 「가정 축복 기도문」 장에 한 걸음.
//   ⚠️ 이름은 옛 파일에 없던 것(CDN 옛 파일과 「이미 선언됨」 — prayer-book.md) · 모두에게 열 때는 true 한 줄 + bump(게시판 공지 = 문 열기).
const CARD_MORE_OPEN = true;   // 2026-11-08 모두에게 열었다(친구 「모두 오픈해주세요」 · 11-07 은 🧪 시험 참여자 먼저) · 닫으려면 false 한 줄 + bump
function cardMoreVisible() { return CARD_MORE_OPEN || (typeof ministryTesterCached === "function" && ministryTesterCached()); }
// 💌 주제 고르기(2026-11-10 친구 「축복기도 말씀카드를 누르면 주제 고르기 → 그 카드 판」 · 철마다 카드 성탄 · 송구영신·새해 — js/pray-share.js openCardTopics) — 먼저 🧪 시험 참여자에게만.
//   문 밖에서는 지금 판 그대로(openCardPick — 판 맨 위 카드 고르기 칸 · 철마다 카드 없음). 모두에게 열 때는 true 한 줄 + bump(docs/notes/occasion-card.md 끝 절).
const CARD_TOPICS_OPEN = true;   // 2026-11-10 모두에게 열었다(친구 「다 보일 수 있게 배포해 주세요」 · 그 전엔 🧪 시험 참여자 먼저) · 닫으려면 false 한 줄 + bump(그러면 옛 카드 고르기 판)
function cardTopicsVisible() { return CARD_TOPICS_OPEN || (typeof ministryTesterCached === "function" && ministryTesterCached()); }
// 철마다 카드의 개시 기간 — 교회 어드민이 app_config cardSeasons 에 적는다({ christmas: { from, to }, newyear: { … } } · 한국 날짜 · 두 끝 모두 든다).
//   주제 고르기를 열 때 받아(기다리지 않는다) 이 폰에 둔다 · 판은 둔 값 → 없으면 자료의 기본 기간(CARD_SETS.<키>.season)으로 바로 그린다.
//   모름(통신 · ok:false · 옛 서버 「허용되지 않은 키」 · 빈 값)은 둔 값을 그대로 — 「닫힘」으로 보지 않는다(gate-three-states).
const CARD_SEASONS_KEY = "card-seasons";
function cardSeasonsCached() {
  try { const v = JSON.parse(localStorage.getItem(CARD_SEASONS_KEY) || "null"); return v && typeof v === "object" && !Array.isArray(v) ? v : null; } catch (e) { return null; }
}
function refreshCardSeasons(then) {
  if (!window.api || !api.getConfig) return;
  api.getConfig("cardSeasons").then((d) => {
    if (!(d && d.ok && d.value && typeof d.value === "object")) return;
    try { localStorage.setItem(CARD_SEASONS_KEY, JSON.stringify(d.value)); } catch (e) {}
    if (then) then(d.value);
  }).catch(() => {});
}
// 첫 화면 아이콘 = 카카오톡 말풍선(친구 2026-11-05 「첫화면 아이콘을 카카오톡 아이콘으로」 — 판의 노란 「카카오톡으로 보내기」와 같은 꼴 · 노란 동그라미는 style.css)
const KAKAO_TALK_IC = '<svg class="wsi-ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 3.5c-5.25 0-9.5 3.33-9.5 7.44 0 2.66 1.78 4.99 4.46 6.31-.15.52-.94 3.27-.97 3.49 0 0-.02.16.09.22.1.06.23.01.23.01.3-.04 3.5-2.29 4.05-2.68.53.08 1.08.12 1.64.12 5.25 0 9.5-3.33 9.5-7.44S17.25 3.5 12 3.5z"/></svg>';
// 「🙏 오늘의 기도」 전용 팝업 — 위젯과 같은 편(제목·말씀·기도문). 이름 자리는 **로그인 이름**으로 채운다
//   (2026-09-26 성도님 요청 — 서버가 준 tpl 원문을 prayFill. 옛 서버라 tpl 이 없으면 위젯 글 그대로).
//   ⚠️ 「확인」은 덮개만 걷는다 — renderSummary() 를 부르지 않는다(뒤 화면이 튕긴다 · today-song.md).
//   「축복 기도문」만 화면을 바꾼다(오늘 한 편 = 같은 편, 거기선 내 이름으로 읽힌다).
//   📤 「카톡·문자로 보내기」(2026-11-04 친구) — 원문(tpl)이 있어야 판에서 이름을 다시 채운다(옛 서버면 단추 없음).
//      이 창을 먼저 걷고 판을 연다 — 겹치면 이 창의 Esc · Enter 받이(wireModalConfirm · 캡처 단계)가 판보다 먼저 잡는다.
function openBlessingModal(b) {
  if (!b) return;
  const u = loadUser();
  const body = b.tpl ? prayFillHtml(b.tpl, (u && u.name) || "우리 가정") : boardEsc(b.prayer || "");
  const canShare = !!b.tpl && prayShareVisible();
  const open = () => {
    if (document.querySelector(".cheer-overlay")) { setTimeout(open, 300); return; }
    const wrap = document.createElement("div");
    wrap.id = "bless-modal";
    wrap.className = "cheer-overlay";
    wrap.innerHTML = `
      <div class="cheer-card dmsg-card bless" role="dialog" aria-modal="true">
        <div class="cheer-ref dmsg-badge">🙏 오늘의 기도</div>
        <div class="dmsg-title">${boardEsc(b.title || "")}</div>
        ${b.ref ? `<div class="bless-ref">${boardEsc(b.ref)}</div>` : ""}
        <div class="cheer-msg dmsg-body bless-body">${body}</div>
        ${canShare ? `<button class="pr-share" id="bless-share">${haSvg("share", "pra-ic")}카톡·문자로 보내기</button>` : ""}
        <div class="song-modal-actions">
          <button class="summary-help" id="bless-more">축복 기도문</button>
          <button class="cheer-ok" id="bless-close">확인</button>
        </div>
      </div>`;
    document.body.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add("show"));
    const close = () => { wrap.classList.remove("show"); setTimeout(() => wrap.remove(), 250); };
    const done = wireModalConfirm(document.getElementById("bless-close"), close);
    document.getElementById("bless-more").addEventListener("click", () => {
      done();
      setTimeout(() => openPrayerBook(), 260);
    });
    const share = document.getElementById("bless-share");
    if (share) share.addEventListener("click", () => {
      if (share.disabled) return;   // 한 번만 — 창이 걷히는 250ms 동안에도 탭이 들어와 판을 두 번 열면 첫 판의 「뒤로」가 둘째 판을 닫았다(2026-11-04 검토)
      share.disabled = true;
      done();
      setTimeout(() => withLazyJs("prayShare", () => {
        if (typeof openPrayShare === "function") openPrayShare({ no: b.no, title: b.title, ref: b.ref, prayer: b.tpl }, (u && u.name) || "");
        else appAlert("보내기 화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요.");
      }), 260);
    });
    wrap.addEventListener("click", (e) => { if (e.target === wrap) done(); });
  };
  open();
}

// ---------- 열람 기록 ----------
// 못 재던 기능이 「몇 명에게 닿는지」를 남긴다(설계: docs/superpowers/specs/2026-09-23-feature-log-design.md).
// ⚠️ await 하지 않는다 — 기다릴 이유가 없고, 기다리면 느린 통신에서 화면이 늦어진다.
// ⚠️ 어떤 실패도 화면을 막지 않는다. 기록 때문에 액자가 안 열리면 본말이 뒤집힌다.
// ⚠️ 같은 (기능,항목)을 60초 안에 다시 보내지 않는다 — 화면이 다시 그려지는 것과
//    사람이 다시 들어오는 것을 가른다. 하루로 막으면 cnt 가 1 에 고정돼 뜻이 사라지고,
//    아예 안 막으면 재렌더마다 가짜로 오른다. 60초가 그 사이를 가른다.
const featSent = {};                       // 창을 닫으면 사라진다(메모리만 · localStorage 를 쓰지 않는다)
// 📤 보내기 · 💬 게시판 이용 기록(2026-11-06 · docs/superpowers/specs/2026-11-06-share-board-usage-log-design.md) — 이 다섯은 교회 어드민에서
//    「누가」(이름 · 소속)를 보는 값이라 만 14세 미만 어린 부서(needsGuardian — 보호자 확인과 같은 판정)는 아예 보내지 않는다.
//    서버 featureLog 도 같은 다섯(같은 이름 USAGE_FEATURES · index.ts)을 한 번 더 거른다 · 다른 열람 기록(psalm · meditation …)은 지금 그대로.
//    ⚠️ 전역 const 다 — js/*.js 에서 같은 이름을 다시 선언하면 뒤에 실린 파일이 SyntaxError 로 통째로 안 실린다.
const USAGE_FEATURES = new Set(["board", "share-open", "share-kakao", "share-sheet", "share-save"]);
function logFeature(feature, item) {
  try {
    const u = loadUser();
    if (!u || !u.user_id) return;          // 로그인 전이면 아무것도 안 한다
    if (USAGE_FEATURES.has(feature) && needsGuardian(u)) return;   // 어린 부서 — 보내기 · 게시판 기록은 남기지 않는다(u = loadUser())
    const k = feature + ":" + (item || 0), now = Date.now();
    if (featSent[k] && now - featSent[k] < 60000) return;
    featSent[k] = now;
    // await 하지 않으므로 rejection 이 try/catch 를 빠져나간다
    api.featureLog({ user_id: u.user_id, feature: feature, item: item || 0 }).catch(() => {});
  } catch (e) {}
}

// ❖ — 말씀카드의 장식과 같은 모양. 글꼴에 있는 글자(U+2756)는 기기마다 없거나
//     이모지로 나와서 그림으로 그린다(말씀카드도 같은 이유로 SVG다).
const PRAY_ORN =
  '<svg class="pr-orn-d" viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor">' +
  '<path d="M12 1.6 14.7 6.6 12 11.6 9.3 6.6Z"/><path d="M12 12.4 14.7 17.4 12 22.4 9.3 17.4Z"/>' +
  '<path d="M1.6 12 6.6 9.3 11.6 12 6.6 14.7Z"/><path d="M12.4 12 17.4 9.3 22.4 12 17.4 14.7Z"/>' +
  "</g></svg>";

// 첫화면 상단 '알림 켜기' 배너 — 미구독자에게만. 켜면 사라지고, ✕로 14일간 접어둘 수 있다.
const PUSH_NUDGE_SNOOZE = "push-nudge-snooze";
function showPushNudge() {
  const slot = document.getElementById("push-nudge");
  if (!slot) return;
  try {
    const until = Number(localStorage.getItem(PUSH_NUDGE_SNOOZE) || 0);
    if (until && Date.now() < until) return; // 최근에 ✕로 닫음
  } catch (e) {}
  // 저녁 알림이 아직 안 나가는 동안(EVENING_LIVE=false)은 저녁을 약속하지 않는다 — js/push.js 참고.
  const pnTitle = window.EVENING_LIVE ? "🔔 아침·저녁, 오늘의 묵상을 받아보세요" : "🔔 매일 아침, 오늘의 묵상을 받아보세요";
  const pnSub = window.EVENING_LIVE ? "하루 한 구절 · 아침에 한 번, 저녁 8시에 한 번" : "하루 한 구절 · 짧은 묵상으로 하루를 시작해요";
  slot.innerHTML = `
    <div class="push-nudge">
      <button class="pn-x" id="pn-x" aria-label="닫기">✕</button>
      <div class="pn-title">${pnTitle}</div>
      <div class="pn-sub">${pnSub}</div>
      <button class="pn-btn" id="pn-on">🔔 알림 켜기</button>
    </div>`;
  document.getElementById("pn-on").addEventListener("click", async () => {
    await alarmFromHome();       // 권한 요청 + 구독 → 성공 시 renderSummary가 배너를 자동 제거
  });
  document.getElementById("pn-x").addEventListener("click", () => {
    try { localStorage.setItem(PUSH_NUDGE_SNOOZE, String(Date.now() + 14 * 864e5)); } catch (e) {}
    slot.innerHTML = "";
  });
}

// 첫화면 📲 바로가기: 홈 화면에 앱 추가
// 안드로이드는 브라우저가 설치 대화상자를 대신 띄워 준다 — 한 번만 누르면 끝난다.
// 아이폰 사파리에는 그런 길이 아예 없어 공유 시트를 거쳐야 하는데, 글로만 적으면
// '공유 단추'가 어느 것인지 못 찾으신다. 그래서 그림으로 짚어 준다.
function installToHome() {
  if (window.__pwaInstallPrompt) {
    window.__pwaInstallPrompt.prompt();
    window.__pwaInstallPrompt.userChoice.then(({ outcome }) => {
      if (outcome === "accepted") window.__pwaInstallPrompt = null;
    }).catch(() => {});
    return;
  }
  renderInstallGuide();
}

// 그림 안내 — 폰에 맞는 쪽을 먼저 펼쳐 보여 준다
function renderInstallGuide() {
  const ua = navigator.userAgent || "";
  const ios = /iphone|ipad|ipod/i.test(ua);
  const old = document.getElementById("iw-wrap");
  if (old) old.remove();

  const iosBlock = `
    <div class="iw-block${ios ? " on" : ""}">
      <div class="iw-head">📱 아이폰 (사파리)</div>
      <div class="iw-art">
        <div class="iw-bar"><span class="iw-share">⬆️</span></div>
        <div class="iw-point">▲</div>
        <div class="iw-note">화면 <b>맨 아래 가운데</b>에 있어요</div>
      </div>
      <ol class="iw-steps">
        <li>아래 <b>공유 단추</b>(네모에 화살표)를 누르세요.</li>
        <li>목록을 <b>아래로 넘겨</b> <b>「홈 화면에 추가」</b>를 찾으세요.</li>
        <li>오른쪽 위 <b>「추가」</b>를 누르면 끝이에요.</li>
      </ol>
      <div class="iw-warn">⚠️ <b>사파리</b>에서만 됩니다. 카카오톡으로 여셨다면
        오른쪽 아래 <b>⋯ → 사파리로 열기</b>를 먼저 눌러 주세요.</div>
    </div>`;

  const androidBlock = `
    <div class="iw-block${ios ? "" : " on"}">
      <div class="iw-head">🤖 안드로이드 (크롬)</div>
      <div class="iw-art">
        <div class="iw-note"><b>화면 오른쪽 위</b>에 있어요</div>
        <div class="iw-point">▼</div>
        <div class="iw-bar iw-bar-right"><span class="iw-dots">⋮</span></div>
      </div>
      <ol class="iw-steps">
        <li>오른쪽 위 <b>점 세 개</b>(⋮)를 누르세요.</li>
        <li><b>「홈 화면에 추가」</b> 또는 <b>「앱 설치」</b>를 누르세요.</li>
        <li><b>「추가」</b>를 누르면 끝이에요.</li>
      </ol>
      <div class="iw-warn">⚠️ <b>크롬</b>에서만 됩니다. 카카오톡으로 여셨다면
        오른쪽 위 <b>⋮ → 다른 브라우저로 열기</b>를 먼저 눌러 주세요.</div>
    </div>`;

  const wrap = document.createElement("div");
  wrap.id = "iw-wrap";
  wrap.className = "iw-wrap" + (HELP_LAYOUT === "a" ? " hp-a" : "");   // 도움말 묶음 A안 — 옷만(style.css)
  wrap.innerHTML = `
    <div class="iw-card">
      <div class="iw-top">
        <h3 class="iw-title">📲 홈 화면에 앱 만들기</h3>
        <button class="iw-close" id="iw-close">✕</button>
      </div>
      <p class="iw-lead">한 번만 해 두면 다음부터 <b>바탕화면 그림</b>만 누르면 열려요.</p>
      ${ios ? iosBlock + androidBlock : androidBlock + iosBlock}
      <button class="iw-ok" id="iw-ok">알겠습니다</button>
    </div>`;
  document.body.appendChild(wrap);
  const close = () => wrap.remove();
  wrap.querySelector("#iw-close").addEventListener("click", close);
  wrap.querySelector("#iw-ok").addEventListener("click", close);
  wrap.addEventListener("click", (e) => { if (e.target === wrap) close(); });
  wrap.querySelectorAll(".iw-head").forEach((h) =>
    h.addEventListener("click", () => h.parentElement.classList.toggle("on")));
}

// 첫화면 🔔: 미구독자만 기본 7시로 켜고, 이미 켜진 사람은 손대지 않고 안내만
async function alarmFromHome() {
  try {
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
    const sub = reg && await reg.pushManager.getSubscription();
    if (sub) {
      const h = (typeof getPushHour === "function") ? getPushHour() : 7;
      appAlert(`이미 매일 암송 알림이 켜져 있어요.\n(매일 오전 ${h}시)\n\n시간 변경·끄기는 ⚙️ 설정에서 하실 수 있어요.`, "🔔 암송 알림");
      return;
    }
  } catch (e) {}
  if (typeof enablePush === "function") {
    const ok = await enablePush(); // 신규는 getPushHour()=기본 7시로 저장됨
    if (ok) renderSummary();       // 종 강조(pulse) 해제 등 상태 갱신
  }
}

// ---------- 문의·응원·기도 공개 게시판(2026-12-05 까지 이름 「응원·기도·공감」) ----------
function boardTime(iso) {
  try {
    const k = new Date(new Date(iso).getTime() + 9 * 3600 * 1000);
    const z = (n) => String(n).padStart(2, "0");
    return `${k.getUTCMonth() + 1}/${k.getUTCDate()} ${z(k.getUTCHours())}:${z(k.getUTCMinutes())}`;
  } catch (e) { return ""; }
}
// 관리자 공지만 HTML로 그린다 — 서버가 rich 표시를 붙여 준 글이다(boardPost).
//   ⚠️ 그래도 화이트리스트로 한 번 거른다. 다른 데서 복사해 온 글에 추적 스크립트가
//      묻어 올 수 있고, 언젠가 표시가 잘못 붙는 날을 대비한 이중 잠금이다.
//      모르는 태그는 지우지 말고 '껍데기만 벗겨' 안의 글은 남긴다 — 글이 사라지는 것보다 낫다.
const RICH_TAGS = { B:1, STRONG:1, I:1, EM:1, U:1, S:1, BR:1, P:1, DIV:1, SPAN:1,
  UL:1, OL:1, LI:1, H3:1, H4:1, A:1, HR:1, SMALL:1, BLOCKQUOTE:1, CODE:1 };
const RICH_STYLE = /^(color|background-color|background|font-weight|font-size|font-style|text-align|text-decoration|line-height|margin|margin-top|margin-bottom|padding|border-radius|border-left)$/;

function boardRich(src) {
  let root;
  try {
    const doc = new DOMParser().parseFromString("<div>" + String(src == null ? "" : src) + "</div>", "text/html");
    root = doc.body.firstElementChild;
  } catch (e) { return boardEsc(src); }
  if (!root) return boardEsc(src);
  (function walk(node) {
    Array.prototype.slice.call(node.childNodes).forEach((c) => {
      if (c.nodeType === 3) return;                       // 글자는 그대로 둔다
      if (c.nodeType !== 1) return c.remove();            // 주석 등은 버린다
      if (!RICH_TAGS[c.tagName]) {                        // 모르는 태그 — 껍데기만 벗긴다
        while (c.firstChild) c.parentNode.insertBefore(c.firstChild, c);
        return c.remove();
      }
      Array.prototype.slice.call(c.attributes).forEach((a) => {
        const n = a.name.toLowerCase();
        if (n === "href" && c.tagName === "A") {
          if (!/^https?:\/\//i.test(a.value)) c.removeAttribute("href");
          return;
        }
        if (n === "style") {
          const keep = a.value.split(";").map((d) => d.trim()).filter((d) => {
            const k = (d.split(":")[0] || "").trim().toLowerCase();
            return RICH_STYLE.test(k) && !/url\s*\(|expression|javascript:/i.test(d);
          });
          if (keep.length) c.setAttribute("style", keep.join("; "));
          else c.removeAttribute("style");
          return;
        }
        c.removeAttribute(a.name);                        // on* · src · srcset … 전부 버린다
      });
      if (c.tagName === "A") { c.setAttribute("target", "_blank"); c.setAttribute("rel", "noopener noreferrer"); }
      walk(c);
    });
  })(root);
  return root.innerHTML;
}

function boardEsc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>");
}
// 로그인 정보로 '소속 이름' 생성(게시판 작성자 표시용, 수정 불가)
function boardWho() {
  const u = (typeof loadUser === "function") ? loadUser() : null;
  if (!u || !u.name) return "";
  const affil = u.type === "교구"
    ? `${u.gu || ""}-${u.mok || ""}`
    : `${u.bu || ""}${u.grade ? " " + u.grade : ""}`;
  return `${affil} ${u.name}`.trim().replace(/^-\s*/, "");
}
function myUserId() {
  const u = (typeof loadUser === "function") ? loadUser() : null;
  return u && u.user_id ? u.user_id : null;
}
let boardMineOnly = false; // 게시판 '내 글만 보기' 상태
// 본인 글 판별: 소속+이름 일치(옛 글 포함) 또는 서버가 알려준 isMine.
// 예전엔 응답에 실려 온 user_id를 직접 비교했는데, 그러려면 서버가 모든 글의
// user_id를 내려보내야 해서 남의 것까지 새어 나갔다. 이제 서버가 '내 것인가'만
// 판단해 참/거짓으로 준다(이름을 바꾼 뒤에도 옛 글이 내 것으로 잡힌다).
function boardIsMine(item) {
  const who = boardWho();
  return item.isMine === true || (!!who && item.name === who);
}
// ── 내게 주시는 말씀 (인앱 RAG 챗봇 화면, 구 '설교말씀 도우미') — 게시판 등과 같은 공통 헤더 사용 ──
// 5x2 주제 그리드: [전체] + 샘플 많은 순 8개 + [기타]. 질문은 실제 설교(2024~2026 전체) 제목·내용 기반.
const SERMON_TOPICS = [
  { t:"대표", qs:["그리스도의 교훈 안에 거한다는 것은 무슨 뜻인가요?","요즘 지치고 힘든데 위로가 되는 말씀을 들려주세요","우리는 존귀한 사람이라는 말씀이 무슨 뜻인가요?","행복한 사람은 어떤 사람인가요?","파손되지 않는 기쁨은 어떻게 얻나요?","목사님이 새해에 주신 말씀은 무엇인가요?","마음이 흔들릴 때 평강을 지키는 비결이 있을까요?","처음 사랑을 회복하려면 어떻게 해야 하나요?","거룩하게 산다는 게 요즘 시대에는 어떤 의미인가요?","인생의 중요한 결정 앞에서 무엇을 붙들어야 하나요?","어른답게 산다는 게 무슨 뜻인가요?","고요하고 평온한 마음은 어떻게 얻을 수 있나요?","삶이 엉망진창처럼 느껴질 때 하나님은 어디 계신가요?","부활의 소망이 오늘 나에게 어떤 의미가 있나요?"] },
  { t:"기도", qs:["기도가 잘 안 될 때 어떻게 해야 하나요?","응답이 없는 기도는 어떻게 붙들어야 하나요?","천만인이 에워싸도 두렵지 않은 기도는 무엇인가요?","기도의 응답이 왜 사명의 시작인가요?","기도의 능력에 대해 목사님은 뭐라고 하셨나요?"] },
  { t:"감사", qs:["감사가 나오지 않을 때 어떻게 감사할 수 있나요?","성도의 세 가지 감사는 무엇인가요?","에벤에셀 후에도 감사하라는 말씀이 무슨 뜻인가요?","그 후에는 감사라는 설교에서 뭐라고 하셨나요?","감사하는 성도가 꿈꾸는 교회는 어떤 모습인가요?"] },
  { t:"말씀", qs:["말씀을 어떻게 삶에 적용해야 하나요?","말씀의 활력이란 무엇인가요?","말씀을 받는 자세는 어떠해야 하나요?","말씀이 성취된다는 것을 어떻게 믿을 수 있나요?","왜 오직 성경이 답인가요?"] },
  { t:"동행", qs:["예수님과 동행하는 삶은 어떤 삶인가요?","춤추듯 예수님과 동행한다는 것은 무슨 뜻인가요?","인생의 큰 광풍을 만났을 때 어떻게 해야 하나요?","예수동행하는 교회는 어떤 교회인가요?"] },
  { t:"은혜", qs:["하나님의 은혜를 어떻게 경험할 수 있나요?","역청의 은혜란 무엇인가요?","은혜를 받은 자는 어떻게 살아야 하나요?","은혜라서 감사하다는 것은 무슨 의미인가요?"] },
  { t:"고난", qs:["고난을 겪을 때 어떻게 믿음을 지킬 수 있나요?","이 또한 지나가리라는 말씀의 진짜 의미는 무엇인가요?","아직 어두울 때에 하나님은 무엇을 하고 계시나요?","힘든 시간을 어떻게 견뎌야 하나요?"] },
  { t:"믿음", qs:["믿음이 약해질 때 어떻게 해야 하나요?","믿고 가는 길이란 어떤 길인가요?","갈렙처럼 믿음으로 산다는 것은 무엇인가요?","광야 같은 시간에 붙들어야 할 질문은 무엇인가요?"] },
  { t:"제자", qs:["예수님의 제자로 산다는 것은 무엇인가요?","제자는 알바가 아니라는 말씀이 무슨 뜻인가요?","방문자와 제자의 차이는 무엇인가요?","그리스도인이라 불린다는 것은 어떤 의미인가요?"] },
  { t:"기타", qs:["하나님께 순종하기 어려울 때 어떻게 해야 하나요?","어떻게 복음을 전해야 하나요?","하나님의 사랑을 어떻게 알 수 있나요?","십자가는 우리에게 어떤 의미인가요?","일터에서 어떻게 신앙생활을 해야 하나요?","참된 안식은 어디에서 오나요?"] },
];
let scSources = [];
// **굵게** 마크다운을 <strong>으로 렌더(나머지는 이스케이프 — XSS 방지).
function scEmphasis(raw) {
  return String(raw == null ? "" : raw).split(/(\*\*[^*]+\*\*)/).map((seg) => {
    const m = seg.match(/^\*\*([^*]+)\*\*$/);
    return m ? `<strong>${boardEsc(m[1])}</strong>` : boardEsc(seg);
  }).join("");
}
function renderSermonChat() {
  if (typeof scAgentLeave === "function") scAgentLeave();   // 받는 중에 떠났다 돌아왔으면 옛 줄을 끊는다(js/sc-agent.js)
  stopSpeaking();
  document.getElementById("app").innerHTML = `
    <div class="summary-screen"><div class="summary-card">
      <div class="settings-head sc-head">
        <h2 class="rank-title">💬 내게 주시는 말씀</h2>
        <button class="settings-back-btn" id="sc-back">← 뒤로</button>
      </div>
      <div class="sc-ask">
        <input id="sc-q" placeholder="예) 용서에 대해 목사님이 뭐라고 하셨나요?" />
        <button id="sc-send">질문</button>
      </div>
      <div class="sc-hint">
        <b class="h">💡 이렇게 이용하세요</b>
        <p>AI가 설교를 하나하나 찾아 답을 만들기 때문에 <b>몇 초 정도 걸릴 수 있어요.</b> 잠시만 기다려 주세요.</p>
        <p>입력창에 궁금한 점을 더 적어 <b>이어서 질문해도 됩니다.</b></p>
      </div>
      <div class="sc-cloud" id="sc-cloud"></div>
      <div class="sc-tqs" id="sc-tqs"></div>
      <div id="sc-out"><div class="sc-empty">궁금한 것을 물어보세요. 담임목사님 설교에서 답해드립니다.</div></div>
    </div></div>`;
  document.getElementById("sc-back").addEventListener("click", () => { if (typeof scAgentLeave === "function") scAgentLeave(); renderSummary(); });
  document.getElementById("sc-send").addEventListener("click", scAsk);
  document.getElementById("sc-q").addEventListener("keydown", (e) => { if (e.key === "Enter") scAsk(); });
  scBuildCloud();
  applyScA();   // 내게 주시는 말씀 A안(SC_LAYOUT)
  if (typeof scAgentRestore === "function") scAgentRestore();   // 💬 에이전트 답에서 암송 · 설교 요약에 다녀왔으면 그 답을 다시 그린다(js/sc-agent.js)
}

// ── 💬 내게 주시는 말씀 A안(2026-10-14 친구 「2안 — 묻는 칸 크게 · 주제는 두 줄 타일」 · 샘플 자료/design/2026-10-14-sermonchat-sample · 스위치 SC_LAYOUT) ──
//   renderSermonChat 이 그린 뒤 옮겨 담는다(질문 · 주제 · 예시 질문 · 답 · 설교 열기 · 🚩 알리기 연결 그대로).
//   「무엇이 궁금하세요?」 카드 안에 큰 질문 칸과 넓은 「질문」 · 안내 상자는 한 줄(몇 초 걸려요 · 이어서 물어봐도 돼요 — 옛 두 줄의 뜻 그대로) ·
//   「주제로 찾아보기」 두 줄 타일 · 예시 질문은 흰 카드 줄(›) · 답 아래 설교는 흰 카드 + 책 선 아이콘.
//   예시 질문은 주제를 고를 때마다(scSelectTopic), 답 칸은 물을 때마다(scAsk) 다시 그려져 그 자리에서 다시 입힌다.
function scSendLabel(btn) {
  if (!btn) return;
  if (SC_LAYOUT === "a") btn.innerHTML = haSvg("search", "sca-ic") + "<span>질문</span>";
  else btn.textContent = "질문";
}
function applyScA() {
  if (SC_LAYOUT !== "a") return;
  const card = document.querySelector("#app .summary-card");
  const head = card && card.querySelector(":scope > .settings-head");
  if (!head || card.querySelector(".sca-asklbl")) return;
  card.closest(".summary-screen").classList.add("sc-a");
  const title = head.querySelector(".rank-title");
  if (title) { setStripEmoji(title); title.insertAdjacentHTML("afterbegin", haSvg("message", "sca-tic")); }
  const back = document.getElementById("sc-back");
  if (back) back.innerHTML = haSvg("back", "sca-bic") + "<span>첫 화면</span>";
  scSendLabel(document.getElementById("sc-send"));
  const ask = card.querySelector(".sc-ask");
  if (ask) ask.insertAdjacentHTML("afterbegin", `<div class="sca-asklbl">무엇이 궁금하세요?</div>`);
  const hint = card.querySelector(".sc-hint");
  if (hint) hint.innerHTML = haSvg("bulb", "sca-ic") + `<span>AI가 설교를 찾아 답을 만들어요 — <b>몇 초 걸릴 수 있어요</b> · 이어서 물어봐도 돼요</span>`;
  const cloud = document.getElementById("sc-cloud");
  if (cloud) cloud.insertAdjacentHTML("beforebegin", `<div class="sca-tl">주제로 찾아보기</div>`);
  applyScTqsA();
}
function applyScTqsA() {
  if (SC_LAYOUT !== "a") return;
  document.querySelectorAll("#sc-tqs .sc-tq").forEach((b) => { if (!b.querySelector("svg")) b.insertAdjacentHTML("beforeend", haSvg("chev", "sca-chev")); });
}
function applyScOutA() {
  if (SC_LAYOUT !== "a") return;
  document.querySelectorAll("#sc-out .sc-src-icon").forEach((s) => { s.innerHTML = haSvg("book", "sca-ic"); });
  document.querySelectorAll("#sc-out .sc-src-arrow").forEach((s) => { s.innerHTML = haSvg("chev", "sca-chev"); });
  const fl = document.getElementById("sc-flag");
  if (fl && !fl.querySelector("svg")) { setStripEmoji(fl); fl.insertAdjacentHTML("afterbegin", haSvg("flag", "sca-ic")); }
}

function scBuildCloud() {
  const cloud = document.getElementById("sc-cloud");
  cloud.innerHTML = SERMON_TOPICS.map((tp, i) => `<button data-i="${i}">${boardEsc(tp.t)}</button>`).join("");
  cloud.querySelectorAll("button").forEach((b) => { b.onclick = () => scSelectTopic(+b.dataset.i, b); });
  const first = cloud.querySelector("button");
  if (first) scSelectTopic(0, first); // 첫 화면에 '대표' 선택 + 샘플 질문 노출
}
function scSelectTopic(i, btn) {
  document.querySelectorAll("#sc-cloud button").forEach((b) => b.classList.remove("on"));
  btn.classList.add("on");
  const qs = SERMON_TOPICS[i].qs;
  const tqs = document.getElementById("sc-tqs");
  tqs.innerHTML = qs.map((q, idx) => `<button class="sc-tq" data-q="${idx}">${boardEsc(q)}</button>`).join("");
  tqs.querySelectorAll(".sc-tq").forEach((b) => {
    // 샘플 질문은 답변이 캐시돼 있어 바로 조회한다(입력창에도 채워 이어서 질문 가능).
    b.onclick = () => { document.getElementById("sc-q").value = qs[+b.dataset.q]; scAsk(); };
  });
  applyScTqsA();   // A안 — 예시 질문 줄 끝 ›
}
// 출처 설교 줄(답 아래) — 지금 길(scAskClassic)과 에이전트(js/sc-agent.js)가 같이 쓴다. 누르면 scOpenSermon(그 줄) 은 부르는 쪽이 단다(data-i = 목록 번호).
function scSourcesHtml(list) {
  return (Array.isArray(list) ? list : []).map((s0, i) => {
    const s = s0 || {};
    return `
      <button class="sc-src" data-i="${i}">
        <span class="sc-src-icon">📖</span>
        <span class="sc-src-body">
          <span class="sc-src-title">${boardEsc(s.title)}</span>
          ${s.scripture ? `<span class="sc-src-scripture">${boardEsc(s.scripture)}</span>` : ""}
          ${s.svc_date ? `<span class="sc-src-date">${boardEsc(s.svc_date)}</span>` : ""}
        </span>
        <span class="sc-src-arrow">›</span>
      </button>`;
  }).join("");
}
let scAgentAsking = false;   // 에이전트 답을 받는 중 — 그동안 질문 단추 · Enter 를 또 눌러도 두 번째 서버 부름을 보내지 않는다(옛 흐름이 하루 한도를 계속 쓴다)
async function scAsk() {
  const message = document.getElementById("sc-q").value.trim();
  if (!message) return;
  // 💬 에이전트 문(scAgentVisible)이 열렸으면 새 길(js/sc-agent.js · 지연) — 받기에 실패하면 지금 길(빈 화면을 보이지 않는다)
  if (scAgentVisible()) {
    if (scAgentAsking) return;
    scAgentAsking = true;
    try {
      const ok = await loadLazyJs("scAgent").then(() => true, () => false);
      if (ok && typeof scAgentAsk === "function") return await scAgentAsk(message);
    } finally { scAgentAsking = false; }
  }
  return scAskClassic(message);
}
// 지금 길 — 설교 검색 답(sermonChat · 한 번에 받는다). 문이 닫힌 분 · 에이전트 받기 실패 · 에이전트가 첫 질문에 답을 못 냈을 때(js/sc-agent.js 가 부른다).
async function scAskClassic(message) {
  // 예제 목록을 접어 답변이 밀리지 않게 하고, 답변 영역으로 스크롤한다.
  document.getElementById("sc-tqs").innerHTML = "";
  document.querySelectorAll("#sc-cloud button.on").forEach((b) => b.classList.remove("on"));
  const btn = document.getElementById("sc-send");
  btn.disabled = true; btn.textContent = "찾는 중…";
  const out = document.getElementById("sc-out");
  // 질문을 말풍선으로 먼저 보여주고 그 아래 답변을 붙인다(별도 라벨 없이 모양으로 구분).
  const qEcho = `<div class="sc-q-echo">${boardEsc(message)}</div>`;
  out.innerHTML = `${qEcho}<div class="sc-empty">설교를 찾고 있어요… 잠시만 기다려 주세요 🔎</div>`;
  out.scrollIntoView({ behavior: "smooth", block: "start" });
  try {
    const j = await api.sermonChat(message, myUserId());
    scSources = j.sources || [];
    const srcHtml = scSourcesHtml(scSources);
    out.innerHTML = `
      ${qEcho}
      <div class="sc-answer">${scEmphasis(j.answer)}</div>
      ${srcHtml ? `<div class="sc-sources">${srcHtml}</div>` : ""}
      <div class="sc-disc">※ 이 답변은 설교 아카이브를 검색한 AI 요약입니다. 정확한 내용은 원 설교를 확인하세요.</div>
      ${myUserId() && j.answer ? `<button type="button" class="sc-flag" id="sc-flag">🚩 이 답 알리기</button>` : ""}`;
    out.scrollIntoView({ behavior: "smooth", block: "start" });
    document.querySelectorAll("#sc-out .sc-src").forEach((b) => { b.onclick = () => scOpenSermon(scSources[+b.dataset.i]); });
    const flag = document.getElementById("sc-flag");
    if (flag) flag.onclick = () => openAnswerReport(message, j.answer, flag);
    applyScOutA();   // A안 — 설교 줄 아이콘 · 알리기 깃발
  } catch (e) {
    out.innerHTML = `${qEcho}<div class="sc-empty">잠시 후 다시 시도해 주세요.</div>`;
  } finally {
    btn.disabled = false; scSendLabel(btn);
  }
}
// ── 「내게 주시는 말씀」 AI 답 알리기(🚩 · 2026-10-01) ─────────────
// 구글 플레이 「AI 생성 콘텐츠」 정책 — 앱을 떠나지 않고 불쾌하거나 틀린 AI 답을 개발자에게 알리는 길.
// 질문·답·고른 까닭·덧붙인 말이 운영진에게 간다(관리자 「게시판 관리」의 「🚩 AI 답 알림」). 알린 분은 운영진 화면에도 안 보인다.
// ⚠️ 까닭 목록은 세 곳(여기 · index.ts SERMON_REPORT_REASONS · supabase/sermon_answer_reports.sql CHECK)이다 —
//    tests/store-review.test.cjs 가 셋이 같은지, 글씨가 서버와 같은지 배포 앞에서 본다.
// ── AI 답 알리기 — 순수 (여기부터) ──
const SERMON_REPORT_REASONS = [
  ["wrong", "설교와 다르거나 틀려요"],
  ["offensive", "불쾌하거나 부적절해요"],
  ["other", "기타"],
];
const SERMON_REPORT_NOTE_MAX = 200;
function sermonReportErrorMsg(code) {
  switch (String(code || "")) {
    case "no-user":    return "로그인하시면 알릴 수 있어요.";
    case "bad-reason": return "알리는 까닭을 하나 골라 주세요.";
    case "bad-args":   return "알릴 답을 찾지 못했어요. 다시 질문한 뒤 알려 주세요.";
    case "not-ready":  return "지금은 알림을 받을 수 없어요. 잠시 뒤에 다시 해 주세요.";
    default:           return "알림을 보내지 못했어요. 잠시 뒤에 다시 해 주세요.";
  }
}
// ── AI 답 알리기 — 순수 (여기까지) ──

function openAnswerReport(question, answer, btn, opts) {   // opts.agent — 💬 에이전트 답(js/sc-agent.js) · 서버가 캐시 kind "agent" 를 먼저 찾는다
  const uid = myUserId();
  if (!uid) { appAlert(sermonReportErrorMsg("no-user")); return; }
  const old = document.getElementById("ar-modal"); if (old) old.remove();
  const wrap = document.createElement("div");
  wrap.id = "ar-modal"; wrap.className = "am-overlay";
  wrap.innerHTML = `
    <div class="am-card rp-card" role="dialog" aria-modal="true" aria-labelledby="ar-title">
      <div class="am-ico" aria-hidden="true">🚩</div>
      <div class="am-title" id="ar-title">이 답을 운영진에게 알릴까요?</div>
      <div class="am-msg">설교와 다르거나 불편한 답이면 알려 주세요. <b>질문과 답</b>이 운영진에게 전달되고, <b>운영진만</b> 봐요.</div>
      <div class="rp-reasons ar-reasons" role="radiogroup" aria-label="알리는 까닭">
        ${SERMON_REPORT_REASONS.map(([code, label]) =>
          `<button type="button" class="rp-chip" role="radio" aria-checked="false" data-reason="${code}">${label}</button>`).join("")}
      </div>
      <textarea class="board-in rp-note" rows="2" maxlength="${SERMON_REPORT_NOTE_MAX}" placeholder="덧붙일 말 (적지 않아도 돼요)"></textarea>
      <div class="rp-err" role="alert" hidden></div>
      <div class="am-btns">
        <button type="button" class="am-btn am-cancel">취소</button>
        <button type="button" class="am-btn am-ok danger ar-send" disabled>알리기</button>
      </div>
    </div>`;
  let reason = "";
  let busy = false;
  const send = wrap.querySelector(".ar-send");
  const errEl = wrap.querySelector(".rp-err");
  const onKey = (e) => { if (e.key === "Escape" && !busy) { e.preventDefault(); close(); } };
  const close = () => {
    document.removeEventListener("keydown", onKey, true);
    wrap.classList.remove("show"); setTimeout(() => wrap.remove(), 160);
  };
  wrap.querySelectorAll(".rp-chip").forEach((chip) => chip.addEventListener("click", () => {
    reason = chip.dataset.reason;
    wrap.querySelectorAll(".rp-chip").forEach((c) => {
      const on = c === chip;
      c.classList.toggle("on", on);
      c.setAttribute("aria-checked", on ? "true" : "false");
    });
    send.disabled = false;
    errEl.hidden = true;
  }));
  wrap.addEventListener("click", (e) => { if (e.target === wrap && !busy) close(); });
  wrap.querySelector(".am-cancel").addEventListener("click", () => { if (!busy) close(); });
  send.addEventListener("click", async () => {
    if (!reason || busy) return;
    busy = true; send.disabled = true; send.textContent = "보내는 중…";
    const note = wrap.querySelector(".rp-note").value.trim();
    try {
      await api.sermonAnswerReport(uid, question, answer, reason, note, !!(opts && opts.agent));   // 이미 알린 질문도 { ok, already } — 같은 인사
    } catch (e) {
      busy = false; send.disabled = false; send.textContent = "알리기";
      errEl.textContent = sermonReportErrorMsg(e && e.message);
      errEl.hidden = false;
      return;
    }
    close();
    btn.textContent = "🚩 알림 보냄"; btn.disabled = true;
    boardToast("알려 주셔서 고마워요 — 운영진이 살펴볼게요");
  });
  document.addEventListener("keydown", onKey, true);
  document.body.appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add("show"));
}

function scOpenSermon(s) {
  if (!s) return;
  const m = document.createElement("div");
  m.className = "sc-modal-bg";
  m.innerHTML = `<div class="sc-modal">
    <button class="sc-modal-x" aria-label="닫기">✕</button>
    <div class="sc-modal-rows">
      <div><span class="k">제목</span><span class="v">${boardEsc(s.title)}</span></div>
      <div><span class="k">말씀</span><span class="v">${boardEsc(s.scripture || "-")}</span></div>
      <div><span class="k">일자</span><span class="v">${boardEsc(s.svc_date || "-")}</span></div>
      <div><span class="k">설교자</span><span class="v">${boardEsc(s.preacher || "-")}</span></div>
    </div>
    <div class="sc-modal-btns">
      <button class="sc-mb watch">📺 설교 보기</button>
      <button class="sc-mb summary">📄 말씀 요약</button>
    </div>
    <div class="sc-modal-summary" id="sc-msum" hidden></div>
  </div>`;
  document.body.appendChild(m);
  const close = () => m.remove();
  m.onclick = (e) => { if (e.target === m) close(); };
  m.querySelector(".sc-modal-x").onclick = close;
  m.querySelector(".watch").onclick = () => { window.open("https://youtube.com/watch?v=" + encodeURIComponent(s.youtube_id), "_blank", "noopener"); };
  m.querySelector(".summary").onclick = async () => {
    const el = m.querySelector("#sc-msum");
    el.hidden = false; el.textContent = "요약을 불러오는 중…";
    try {
      const j = await api.sermonSummary(s.youtube_id, myUserId());
      el.innerHTML = (j && j.summary) ? scEmphasis(j.summary) : boardEsc(s.summary || "아직 등록된 요약이 없어요.");
    } catch (e) { el.textContent = s.summary || "요약을 불러오지 못했어요."; }
  };
}

// ── 공감 이모지 ───────────────────────────────────────────────
// 카카오톡처럼 글 아래에 이모지+숫자 칩이 붙는다. 여러 개를 누를 수 있고,
// 다시 누르면 취소된다. 칩을 누르면 누가 눌렀는지 이름이 뜬다.
const BOARD_EMOJI = [
  ["👍", "좋아요"], ["🙏", "기도할게요"], ["❤️", "공감해요"],
  ["😊", "힘내세요"], ["🎉", "축하해요"],
];

function boardRxHtml(kind, item) {
  const counts = item.reactions || {};
  const mine = item.myReacts || [];
  const chips = BOARD_EMOJI
    .filter(([e]) => counts[e])
    .map(([e]) => '<button class="rx-chip' + (mine.indexOf(e) >= 0 ? " on" : "") + '"' +
      ' data-rx="' + kind + '" data-id="' + item.id + '" data-emoji="' + e + '">' +
      e + '<b>' + counts[e] + '</b></button>')
    .join("");
  return '<div class="rx-row">' + chips +
    '<button class="rx-add" data-rxadd="' + kind + '" data-id="' + item.id + '" aria-label="공감 남기기">＋</button>' +
    '</div><div class="rx-names" hidden></div>';
}

// 이모지 고르는 작은 줄 — 한 번에 하나만 열린다
function boardRxPicker(btn) {
  document.querySelectorAll(".rx-pick").forEach((x) => x.remove());
  const kind = btn.dataset.rxadd, id = btn.dataset.id;
  const box = document.createElement("div");
  box.className = "rx-pick";
  box.innerHTML = BOARD_EMOJI.map(([e, label]) =>
    '<button data-e="' + e + '" title="' + label + '"><span>' + e + '</span><i>' + label + '</i></button>').join("");
  btn.parentElement.appendChild(box);
  box.querySelectorAll("button").forEach((b) => {
    b.addEventListener("click", (ev) => {
      ev.stopPropagation();
      box.remove();
      toggleBoardReact(kind, id, b.dataset.e, true);
    });
  });
  setTimeout(() => {
    document.addEventListener("click", function once() {
      box.remove(); document.removeEventListener("click", once);
    }, { once: true });
  }, 0);
}

async function toggleBoardReact(kind, id, emoji, on) {
  const u = loadUser();
  if (!u || !u.user_id) { appAlert("로그인하시면 공감을 남길 수 있어요."); return; }
  try {
    await api.boardReact(kind, Number(id), u.user_id, boardWho(), emoji, on);
    loadBoard();
  } catch (e) {
    appAlert("공감을 저장하지 못했어요.<br>" + boardEsc(e && e.message ? e.message : e));
  }
}

// 누가 눌렀는지 — 모달 대신 칩 바로 아래에 이름 줄이 펼쳐진다(같은 칩을 또 누르면 접힘).
// 내 공감 취소도 이 줄에서 한다. 그래야 칩 탭의 뜻이 '누가 눌렀나 보기' 하나로 통일된다
// (예전에는 내가 누른 칩이면 곧장 취소돼서, 그 이모지는 명단을 볼 방법이 없었다).
async function showBoardReactors(kind, id, emoji, chip) {
  const row = chip.closest(".rx-row");
  const box = row && row.nextElementSibling;
  if (!box || !box.classList.contains("rx-names")) return;
  row.querySelectorAll(".rx-chip.open").forEach((c) => c.classList.remove("open"));
  if (!box.hidden && box.dataset.emoji === emoji) { // 같은 칩을 또 눌렀다 → 접는다
    box.hidden = true; box.dataset.emoji = ""; return;
  }
  box.dataset.emoji = emoji;
  box.hidden = false;
  chip.classList.add("open");
  box.innerHTML = '<div class="rx-names-top"><span class="rx-names-msg">불러오는 중…</span></div>';
  let list;
  try { list = (await api.boardReactors(kind, Number(id), emoji)).list || []; }
  catch (e) { box.innerHTML = '<div class="rx-names-top"><span class="rx-names-msg">이름을 불러오지 못했어요.</span></div>'; return; }
  if (box.dataset.emoji !== emoji) return; // 기다리는 사이 다른 칩을 눌렀으면 버린다
  box.innerHTML = '<div class="rx-names-top"><span class="rx-names-e">' + emoji + '</span>' +
    (list.length
      ? '<span class="rx-names-l">' + list.map((n) => boardEsc(n)).join(" · ") + '</span>'
      : '<span class="rx-names-msg">아직 아무도 누르지 않았어요.</span>') + '</div>' +
    (chip.classList.contains("on") ? '<button class="rx-undo">내 공감 취소</button>' : "");
  const undo = box.querySelector(".rx-undo");
  if (undo) undo.addEventListener("click", (ev) => {
    ev.stopPropagation(); toggleBoardReact(kind, id, emoji, false);
  });
}

function renderBoard() {
  logFeature("board", 0);   // 💬 게시판을 연 날 · 횟수(2026-11-06 · 어린 부서는 logFeature 가 거른다) — loadBoard · 서버 boardList 에는 넣지 않는다(글쓰기 · 공감 · 가리기 뒤마다 다시 불리고 교회 어드민도 부른다)
  markBoardSeen(); // 게시판을 열면 첫 화면 '새글' 배지 소멸
  const appEl = document.getElementById("app");
  appEl.innerHTML = `
    <div class="summary-screen">
      <div class="summary-card">
        <div class="settings-head">
          <h2 class="rank-title">💬 문의·응원·기도</h2>
          <button class="settings-back-btn" id="board-back">← 뒤로</button>
        </div>
        <p class="board-intro">암송하며 받은 은혜, 기도 부탁드릴 일, 서로에게 힘이 되는 이야기를 나눠 주세요. 모든 글과 답글은 공개됩니다. 🙌</p>
        <p class="board-notice">🙏 <b>성경암송</b>과 관련된 이야기를 나눠 주세요. 주제와 관련 없는 글은 부득이 삭제될 수 있습니다.<br>⚠️ 전화번호 등 <b>민감한 개인정보</b>는 올리지 말아주세요.<br>📷 사진에 <b>다른 분이 나온다면</b> 그분께 먼저 여쭤봐 주세요.<br>🚩 불편한 글은 글 옆 <b>「신고」</b>로 알려 주세요. 운영진이 살펴봐요.<br>🙈 보고 싶지 않은 분의 글은 <b>「가리기」</b>로 내 화면에서만 안 보이게 할 수 있어요.<br><button type="button" class="board-rules-link" id="board-rules-link">📜 게시판 이용 규칙 보기</button></p>
        <div class="board-form">
          <div class="board-who" id="bp-who"></div>
          <textarea id="bp-content" class="board-in board-in-lg" rows="5" maxlength="2000" placeholder="받은 은혜나 기도 부탁을 적어주세요"></textarea>
          <div id="bp-photos" class="bp-photos"></div>
          <input type="file" id="bp-file" accept="image/*" multiple hidden />
          <button type="button" class="board-photo-btn" id="bp-add-photo">📷 사진 넣기</button>
          <button class="summary-go" id="bp-submit">✏️ 글 남기기</button>
          <div id="bp-msg" class="msg"></div>
        </div>
        <div class="board-filter">
          <button id="bf-all" class="bf-btn">전체 보기</button>
          <button id="bf-mine" class="bf-btn">내 글만 보기</button>
        </div>
        <button type="button" class="bf-blocked" id="bf-blocked" hidden></button>
        <div id="board-list"><p style="text-align:center;color:#888;padding:16px 0">불러오는 중...</p></div>
      </div>
    </div>`;
  document.getElementById("board-back").addEventListener("click", renderSummary);
  const who = boardWho();
  document.getElementById("bp-who").innerHTML = who
    ? `✍️ <b>${boardEsc(who)}</b> <span class="board-who-sub">성도님</span>`
    : `✍️ <b>익명</b>`;
  boardPhotos = [];   // 게시판을 새로 열면 고르던 사진은 비운다
  boardRulesServer = undefined;   // 공용 기기에서 앞사람의 「동의함」이 남지 않게 — loadBoard 가 다시 채운다
  renderBoardPhotoTray();
  const fileEl = document.getElementById("bp-file");
  document.getElementById("bp-add-photo").addEventListener("click", () => fileEl.click());
  fileEl.addEventListener("change", () => pickBoardPhotos(fileEl));
  document.getElementById("bp-submit").addEventListener("click", submitBoardPost);
  document.getElementById("board-rules-link").addEventListener("click", () => openBoardRules(false));
  document.getElementById("bf-blocked").addEventListener("click", openBoardBlockedList);
  const setFilter = (mine) => {
    boardMineOnly = mine;
    document.getElementById("bf-all").classList.toggle("on", !mine);
    document.getElementById("bf-mine").classList.toggle("on", mine);
    loadBoard();
  };
  document.getElementById("bf-all").addEventListener("click", () => setFilter(false));
  document.getElementById("bf-mine").addEventListener("click", () => setFilter(true));
  applyBoardA();   // 게시판 A안(BOARD_LAYOUT) — 연결을 다 마친 뒤 옮겨 담는다(setFilter 보다 먼저 — 「전체 · 내 글」 이름을 바꾼 뒤 on 을 단다)
  setFilter(boardMineOnly);
}

// ── 💬 게시판 A안(2026-10-14 친구 「2안 — 글 먼저 · 쓰기 · 답글은 접기」 + 「글쓰기 관련 안내는 글쓰기 안으로」 · 샘플 자료/design/2026-10-14-board-sample ·
//   스위치 BOARD_LAYOUT) — renderBoard 가 옛 화면을 다 그리고 연결까지 마친 뒤 옮겨 담는다(id · 연결 · 규칙 동의 · 신고 · 가리기 그대로).
//   글쓰기 칸(소개 · 안내 상자(이용 규칙 · 신고 · 가리기) · 이름 · 글 · 사진 · 글 남기기)은 큰 「글 쓰기」 단추 하나로 접고, 누르면 펼친다.
//   ⚠️ 「모든 글과 답글은 공개됩니다」와 「📜 이용 규칙」은 단추 바로 아래 한 줄로 늘 보인다 — 규칙은 언제든 읽을 수 있어야 하고
//      (docs/notes/store-review.md ②), 공개된다는 말은 글을 읽기만 하는 분께도 닿아야 한다. 올릴 때 확인 창도 같은 말을 한다.
//   답글 칸은 글마다 「답글 달기」 단추로 접는다(loadBoard 가 목록을 그릴 때마다 applyBoardListA).
function applyBoardA() {
  if (BOARD_LAYOUT !== "a") return;
  const card = document.querySelector("#app .summary-card");
  const head = card && card.querySelector(":scope > .settings-head");
  if (!head || card.querySelector(".bd-write")) return;
  card.closest(".summary-screen").classList.add("bd-a");
  const title = head.querySelector(".rank-title");
  if (title) { setStripEmoji(title); title.insertAdjacentHTML("afterbegin", haSvg("message", "bd-tic")); }
  const back = document.getElementById("board-back");
  if (back) back.innerHTML = haSvg("back", "bd-bic") + "<span>첫 화면</span>";
  const sb = document.getElementById("bp-submit");
  if (sb) { setStripEmoji(sb); sb.insertAdjacentHTML("afterbegin", haSvg("pen", "bd-ic")); }
  const all = document.getElementById("bf-all"), mine = document.getElementById("bf-mine");
  if (all) all.textContent = "전체";
  if (mine) mine.textContent = "내 글";
  const filter = card.querySelector(".board-filter");
  if (filter) filter.classList.add("bd-seg");
  // 글 쓰기 — 접힌 상자(소개 · 안내 상자 · 쓰기 칸)
  const box = document.createElement("div");
  box.className = "bd-writebox";
  box.id = "bd-writebox";
  box.hidden = true;
  [".board-intro", ".board-notice", ".board-form"].forEach((sel) => { const el = card.querySelector(":scope > " + sel); if (el) box.appendChild(el); });
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "bd-write";
  btn.setAttribute("aria-expanded", "false");
  btn.setAttribute("aria-controls", "bd-writebox");
  btn.innerHTML = haSvg("pen", "bd-ic") + "<span>글 쓰기</span>" + haSvg("chev", "bd-caret");
  const line = document.createElement("p");
  line.className = "bd-open-line";
  line.innerHTML = `모든 글과 답글은 공개됩니다 · <button type="button" class="bd-rules">📜 이용 규칙</button>`;
  head.after(btn);
  btn.after(line);
  line.after(box);
  btn.addEventListener("click", () => {
    const open = box.hidden;
    box.hidden = !open;
    btn.classList.toggle("open", open);
    btn.setAttribute("aria-expanded", String(open));
    if (open) { const ta = document.getElementById("bp-content"); if (ta) ta.focus(); }
  });
  line.querySelector(".bd-rules").addEventListener("click", () => openBoardRules(false));
}
function applyBoardListA(listEl) {
  if (BOARD_LAYOUT !== "a" || !listEl) return;
  listEl.querySelectorAll(".board-reply-form").forEach((rf) => {
    if (rf.previousElementSibling && rf.previousElementSibling.classList.contains("bd-replybtn")) return;
    rf.hidden = true;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "bd-replybtn";
    b.innerHTML = haSvg("reply", "bd-ic") + "<span>답글 달기</span>";
    rf.before(b);
    b.addEventListener("click", () => {
      rf.hidden = false;
      b.hidden = true;
      const ta = rf.querySelector(".br-content");
      if (ta) ta.focus();
    });
  });
}

async function loadBoard() {
  const box = document.getElementById("board-list");
  let d;
  try { d = await api.boardList(myUserId()); }
  catch (e) { box.innerHTML = `<p class="msg err">게시판을 불러오지 못했습니다.</p>`; return; }
  // 서버가 보는 분에게만 알려 준다 — 이용 규칙에 동의했나 · 가린 분이 몇인가(2026-10-01)
  if (d && typeof d.rulesOk === "boolean") boardRulesServer = d.rulesOk;
  boardShowBlockedButton(d && Number(d.blockedCount) || 0);
  let posts = (d && d.posts) || [];
  if (boardMineOnly) posts = posts.filter((p) => boardIsMine(p));
  if (!posts.length) {
    box.innerHTML = `<p style="text-align:center;color:#888;padding:24px 0">${boardMineOnly ? "작성하신 글이 없어요." : "아직 글이 없어요.<br>첫 글을 남겨보세요!"}</p>`;
    return;
  }
  const delBtn = (kind, item) => boardIsMine(item)
    ? ` · <button class="board-del" data-kind="${kind}" data-id="${item.id}">삭제</button>` : "";
  // 🚩 신고 — 남의 글·답글에만. 내 글(삭제 단추 자리)·관리자 답글·관리자 공지(rich)에는 안 붙인다.
  const repBtn = (kind, item) => (boardIsMine(item) || item.is_admin || item.rich) ? ""
    : ` · <button class="board-report" data-kind="${kind}" data-id="${item.id}" aria-label="이 ${kind === "reply" ? "답글" : "글"} 신고하기">🚩 신고</button>` +
      // 🙈 가리기 — 서버가 「글쓴 분을 아는 글」(blockable)에만 참을 준다(옛 글·관리자 글은 거짓). user_id 는 안 온다.
      (item.blockable ? ` · <button class="board-report board-block" data-kind="${kind}" data-id="${item.id}" aria-label="이분 글 가리기">🙈 가리기</button>` : "");
  box.innerHTML = posts.map((p) => {
    const replies = (p.replies || []).map((r) => `
      <div class="board-reply${r.is_admin ? " admin" : ""}">
        <div class="board-meta">${r.is_admin ? '<span class="board-badge">관리자</span>' : `<b>${boardEsc(r.name)}</b>`} · ${boardTime(r.created_at)}${r.is_admin ? "" : delBtn("reply", r) + repBtn("reply", r)}</div>
        <div class="board-text">${boardEsc(r.content)}</div>
        ${boardRxHtml("reply", r)}
      </div>`).join("");
    return `
      <div class="board-post" data-id="${p.id}">
        <div class="board-meta"><b>${boardEsc(p.name)}</b> · ${boardTime(p.created_at)}${delBtn("post", p)}${repBtn("post", p)}</div>
        <div class="board-text${p.rich ? " rich" : ""}">${p.rich ? boardRich(p.content) : boardEsc(p.content)}</div>
        ${boardPhotosHtml(p)}
        ${boardRxHtml("post", p)}
        ${replies}
        <div class="board-reply-form">
          <textarea class="board-in br-content" rows="2" maxlength="2000" placeholder="답글 달기"></textarea>
          <button class="board-reply-btn" data-id="${p.id}">답글 등록</button>
        </div>
      </div>`;
  }).join("");
  box.querySelectorAll(".board-photo").forEach((im) => im.addEventListener("click", () => openPhotoViewer(im.dataset.full)));
  box.querySelectorAll(".board-reply-btn").forEach((btn) => btn.addEventListener("click", () => submitBoardReply(btn)));
  box.querySelectorAll(".board-del").forEach((btn) => btn.addEventListener("click", () => deleteMine(btn)));
  box.querySelectorAll(".board-report:not(.board-block)").forEach((btn) => btn.addEventListener("click", () => openBoardReport(btn)));
  box.querySelectorAll(".board-block").forEach((btn) => btn.addEventListener("click", () => blockBoardAuthor(btn)));
  box.querySelectorAll("[data-rxadd]").forEach((btn) => btn.addEventListener("click", (e) => {
    e.stopPropagation(); boardRxPicker(btn);
  }));
  box.querySelectorAll("[data-rx]").forEach((btn) => btn.addEventListener("click", (e) => {
    e.stopPropagation();
    showBoardReactors(btn.dataset.rx, btn.dataset.id, btn.dataset.emoji, btn);
  }));
  applyBoardListA(box);   // 게시판 A안 — 글마다 답글 칸을 「답글 달기」로 접는다
}
// 글에 붙은 사진. 서버는 파일 이름만 저장하고 볼 수 있는 주소는 그때 만들어 준다.
function boardPhotosHtml(p) {
  const list = Array.isArray(p.photos) ? p.photos.filter((u) => /^https:\/\//.test(u)) : [];
  if (!list.length) return "";
  return `<div class="board-photos${list.length === 1 ? " one" : ""}">` +
    list.map((u) => `<img class="board-photo" src="${boardEsc(u)}" alt="첨부 사진" loading="lazy" data-full="${boardEsc(u)}">`).join("") +
    `</div>`;
}

// 사진을 눌렀을 때 크게 — 어르신은 작은 그림에서 잘 못 알아보신다.
function openPhotoViewer(url) {
  const wrap = document.createElement("div");
  wrap.className = "photo-viewer";
  wrap.innerHTML = `<img src="${boardEsc(url)}" alt="첨부 사진"><button class="pv-close" aria-label="닫기">✕ 닫기</button>`;
  document.body.appendChild(wrap);
  const close = () => { document.removeEventListener("keydown", onKey, true); wrap.remove(); };
  const onKey = (e) => {
    if (e.key !== "Escape" && e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault(); e.stopPropagation(); close();
  };
  document.addEventListener("keydown", onKey, true);
  wrap.addEventListener("click", close);
}

// ── 게시판 사진 ──────────────────────────────────────────────
// 글 하나에 넉 장까지. 답글에는 넣지 않는다(화면이 복잡해진다).
const BOARD_PHOTO_MAX = 4;
// 긴 변 1080px이면 폰에서 보기에 넉넉하다. 1280px으로 뒀더니 한 장이 1MB를 넘겨
// 폰 업로드가 끊겼다("Failed to fetch") — 화질보다 '올라가는 것'이 먼저다.
const BOARD_PHOTO_SIDE = 1080;
const BOARD_PHOTO_TARGET = 400_000;   // dataURL 글자 수 ≈ 300KB
const BOARD_PHOTO_HARD = 900_000;     // 이보다 크면 아예 보내지 않는다
let boardPhotos = [];            // [{ name, mime, dataUrl }] — 아직 안 올린 것

// 폰 사진을 그대로 보내면 안 되는 이유가 둘이다.
//  ① 3~8MB라 요청이 너무 크고 어르신 데이터 요금도 나간다 (→ 200~400KB)
//  ② 더 중요한 것: EXIF에 **찍은 장소의 GPS**가 들어 있다. 그대로 올리면 집에서 찍은
//     사진에 집 주소가 붙어 공개 게시판에 올라간다.
//     캔버스에 다시 그리면 화소만 남고 EXIF가 통째로 사라진다 — 그래서 이 과정이 필수다.
function shrinkImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const draw = (side) => {
        const long = Math.max(img.width, img.height) || 1;
        const k = Math.min(1, side / long);
        const w = Math.max(1, Math.round(img.width * k));
        const h = Math.max(1, Math.round(img.height * k));
        const cv = document.createElement("canvas");
        cv.width = w; cv.height = h;
        const ctx = cv.getContext("2d");
        ctx.fillStyle = "#fff";        // 투명 PNG가 검게 나오지 않도록
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        // 목표 크기에 닿을 때까지 품질을 한 단계씩 낮춘다
        let q = 0.7, out = cv.toDataURL("image/jpeg", q);
        while (out.length > BOARD_PHOTO_TARGET && q > 0.4) {
          q -= 0.1; out = cv.toDataURL("image/jpeg", q);
        }
        return out;
      };
      let out = draw(BOARD_PHOTO_SIDE);
      // 품질을 다 낮춰도 크면 그림 자체를 줄인다(잘게 찍힌 사진은 품질만으론 안 준다)
      if (out.length > BOARD_PHOTO_TARGET) out = draw(Math.round(BOARD_PHOTO_SIDE * 0.7));
      if (out.length > BOARD_PHOTO_HARD) {
        reject(new Error("사진이 너무 큽니다. 다른 사진으로 해보세요"));
        return;
      }
      resolve({ name: file.name || "photo.jpg", mime: "image/jpeg", dataUrl: out });
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("사진을 열지 못했어요")); };
    img.src = url;
  });
}

function renderBoardPhotoTray() {
  const tray = document.getElementById("bp-photos");
  if (!tray) return;
  tray.innerHTML = boardPhotos.map((p, i) => `
    <div class="bp-thumb">
      <img src="${p.dataUrl}" alt="">
      <button type="button" class="bp-thumb-x" data-rm="${i}" aria-label="이 사진 빼기">✕</button>
    </div>`).join("");
  tray.querySelectorAll("[data-rm]").forEach((b) => b.addEventListener("click", () => {
    boardPhotos.splice(Number(b.dataset.rm), 1);
    renderBoardPhotoTray();
  }));
  const add = document.getElementById("bp-add-photo");
  if (add) {
    add.disabled = boardPhotos.length >= BOARD_PHOTO_MAX;
    const label = boardPhotos.length ? `사진 ${boardPhotos.length}/${BOARD_PHOTO_MAX}` : "사진 넣기";
    // 게시판 A안(BOARD_LAYOUT)은 📷 대신 선 아이콘 — 사진을 고를 때마다 이 이름을 다시 쓰므로 아이콘도 여기서 함께 그린다
    if (BOARD_LAYOUT === "a") add.innerHTML = haSvg("image", "bd-ic") + `<span>${label}</span>`;
    else add.textContent = "📷 " + label;
  }
}

async function pickBoardPhotos(input) {
  const files = Array.from(input.files || []);
  input.value = "";                      // 같은 사진을 다시 골라도 열리도록
  const msg = document.getElementById("bp-msg");
  const room = BOARD_PHOTO_MAX - boardPhotos.length;
  if (files.length > room && msg) {
    msg.className = "msg";
    msg.textContent = `사진은 ${BOARD_PHOTO_MAX}장까지예요. 앞의 ${room}장만 넣었어요.`;
  }
  for (const f of files.slice(0, room)) {
    if (!/^image\//.test(f.type)) continue;
    try { boardPhotos.push(await shrinkImage(f)); }
    catch (e) { if (msg) { msg.className = "msg err"; msg.textContent = "사진 하나를 열지 못했어요."; } }
  }
  renderBoardPhotoTray();
}

async function submitBoardPost() {
  const content = document.getElementById("bp-content").value.trim();
  const msg = document.getElementById("bp-msg");
  if (!content) { msg.className = "msg err"; msg.textContent = "내용을 입력해주세요."; return; }
  if (!myUserId()) { msg.className = "msg err"; msg.textContent = boardBlockErrorMsg("no-user"); return; }
  if (!(await ensureBoardRules())) return;   // 처음 한 번 — 게시판 이용 규칙 동의(2026-10-01)
  if (!(await appConfirm("이 내용으로 글을 올릴까요?\n작성한 글은 모든 분에게 공개됩니다.", { okText: "올리기" }))) return;
  const btn = document.getElementById("bp-submit"); btn.disabled = true; msg.className = "msg"; msg.textContent = "등록 중...";
  // 사진을 먼저 한 장씩 올린다. 폰 사정이 느릴 수 있어 몇 장째인지 보여 준다 —
  // 아무 말 없이 멈춰 있으면 어르신은 고장인 줄 알고 다시 누르신다.
  const names = [];
  for (let i = 0; i < boardPhotos.length; i++) {
    msg.className = "msg";
    msg.textContent = `사진 올리는 중… (${i + 1}/${boardPhotos.length})`;
    try {
      let d;
      try {
        d = await api.boardUpload(boardPhotos[i].mime, boardPhotos[i].dataUrl, myUserId());
      } catch (e1) {
        // 폰 통신은 한 번씩 끊긴다("Failed to fetch"). 한 번은 조용히 다시 해본다.
        if (!/fetch|network|Load failed/i.test(String(e1 && e1.message))) throw e1;
        msg.textContent = `사진 올리는 중… (${i + 1}/${boardPhotos.length}) 다시 시도`;
        await new Promise((r) => setTimeout(r, 1200));
        d = await api.boardUpload(boardPhotos[i].mime, boardPhotos[i].dataUrl, myUserId());
      }
      if (d && d.ok && d.path) names.push(d.path);
      else throw new Error((d && d.error) || "사진 오류");
    } catch (e) {
      btn.disabled = false;
      msg.className = "msg err";
      const why = String((e && e.message) || e);
      msg.textContent = /fetch|network|Load failed/i.test(why)
        ? "사진을 올리지 못했어요 — 인터넷이 끊긴 것 같아요. 잠시 뒤 다시 눌러 주세요."
        : "사진을 올리지 못했어요: " + why;
      return;   // 글은 아직 안 올렸다 — 적은 내용이 그대로 남아 다시 누르면 된다
    }
  }
  msg.textContent = "등록 중...";
  try { await boardWriteWithRules(() => api.boardPost(boardWho(), content, myUserId(), names)); }
  catch (e) { btn.disabled = false; msg.className = "msg err"; msg.textContent = boardWriteErrorMsg(e, "등록 실패: "); return; }
  boardPhotos = [];
  renderBoardPhotoTray();
  document.getElementById("bp-content").value = "";
  msg.className = "msg"; msg.textContent = "✅ 등록되었습니다.";
  btn.disabled = false;
  loadBoard();
}
async function submitBoardReply(btn) {
  const post = btn.closest(".board-post");
  const contentEl = post.querySelector(".br-content");
  const content = contentEl.value.trim();
  if (!content) { contentEl.focus(); return; }
  if (!myUserId()) { appAlert(boardBlockErrorMsg("no-user")); return; }
  if (!(await ensureBoardRules())) return;   // 처음 한 번 — 게시판 이용 규칙 동의(2026-10-01)
  if (!(await appConfirm("답글을 등록할까요?\n작성한 답글은 모든 분에게 공개됩니다.", { okText: "등록" }))) return;
  btn.disabled = true;
  try { await boardWriteWithRules(() => api.boardReply(Number(btn.dataset.id), boardWho(), content, myUserId())); }
  catch (e) { btn.disabled = false; appAlert(boardEsc(boardWriteErrorMsg(e, "답글 등록 실패: "))); return; }
  loadBoard();
}

// ── 게시판 이용 규칙 · 이분 글 가리기(2026-10-01) ─────────────────
// 구글 플레이 「사용자 제작 콘텐츠」 정책 — ① 글을 쓰기 전에 이용 규칙(하지 말 것)에 동의 ② 사용자 차단.
// 자세한 것은 docs/notes/board.md 「이용 규칙 · 가리기」 절.
// ⚠️ 시스템 창(confirm·alert·prompt)을 쓰지 않는다 — 앱 고유의 창(.am-overlay)이다(🚩 신고 창과 같은 까닭).
// ⚠️ 가리기는 **내 화면에서만**이다. 서버는 글 번호로 글쓴 분을 찾고, 가린 분의 user_id 를 어디에도 내보내지 않는다.
// ── 게시판 규칙·가리기 — 순수 (여기부터) ──
// 규칙을 바꾸면 이 날짜를 올린다 — index.ts BOARD_RULES_SINCE 와 같아야 한다(다르면 앱은 「동의함」이라 믿는데 서버가 막는다).
const BOARD_RULES_VER = "2026-10-01";
const BOARD_RULES = [
  "「💬 문의·응원·기도」는 <b>궁금한 점</b>을 묻고, <b>성경암송</b>과 신앙 이야기, 서로를 위한 <b>격려와 기도 제목</b>을 나누는 곳이에요.",   // 2026-12-05 이름만 바뀜(옛 「응원·기도·공감」) — 규칙이 아니라 BOARD_RULES_VER 는 그대로(올리면 모두 다시 동의해야 한다)
  "이런 글은 올리지 않아요 — <b>욕설·비방·다툼을 부르는 말</b>, <b>음란하거나 폭력적인 내용</b>, <b>광고·홍보·도배</b>, <b>정치·선거 운동</b>, <b>거짓 정보나 남을 속이는 글</b>.",
  "<b>전화번호·주소 같은 개인정보</b>와 <b>허락받지 않은 다른 분의 사진</b>은 올리지 않아요.",
  "규칙에 맞지 않는 글은 운영진(신앙운동팀)이 <b>숨기거나 지울 수 있고</b>, 되풀이되면 그분의 글을 모두 숨길 수 있어요.",
  "불편한 글은 <b>「🚩 신고」</b>로 알려 주세요. 보고 싶지 않은 분의 글은 <b>「🙈 가리기」</b>로 내 화면에서만 안 보이게 할 수 있어요.",
  "글·답글·사진은 <b>모든 성도님께 공개</b>돼요.",
];
// 서버가 돌려준 코드 → 성도님 말. 코드를 그대로 보여 드리지 않는다.
function boardBlockErrorMsg(code) {
  switch (String(code || "")) {
    case "no-user":      return "로그인 정보를 확인하고 있어요. 잠시 뒤에 다시 눌러 주세요.";
    case "own":          return "내가 쓴 글은 가릴 수 없어요.";
    case "admin":        return "운영진 안내는 가릴 수 없어요.";
    case "no-author":    return "오래된 글이라 가릴 수 없어요. 불편하시면 「🚩 신고」로 알려 주세요.";
    case "not-found":    return "이미 지워졌거나 숨겨진 글이에요.";
    case "rules-needed": return "게시판 이용 규칙에 먼저 동의해 주세요.";
    case "not-ready":    return "지금은 이 기능을 쓸 수 없어요. 잠시 뒤에 다시 해 주세요.";
    default:             return "잠시 뒤에 다시 해 주세요.";
  }
}
// ── 게시판 규칙·가리기 — 순수 (여기까지) ──

let boardRulesServer;   // 마지막 boardList 가 알려 준 값(true · false · undefined=모름)
function boardRulesKey() { return "board-rules::" + (myUserId() || ""); }
function boardRulesOkLocal() {
  if (!myUserId()) return false;
  try { return localStorage.getItem(boardRulesKey()) === BOARD_RULES_VER; } catch { return false; }
}
// 글·답글을 쓰기 전에 — 이미 동의했으면 곧장 참. 아니면 규칙 창을 띄워 동의를 받는다(취소하면 거짓).
async function ensureBoardRules() {
  if (boardRulesOkLocal() || boardRulesServer === true) return true;
  return await openBoardRules(true);
}
// 서버가 「rules-needed」로 돌려보내면(기억이 낡았을 때) 기억을 지우고 한 번 더 받은 뒤 다시 보낸다
async function boardWriteWithRules(send) {
  try { return await send(); }
  catch (e) {
    if (String(e && e.message) !== "rules-needed") throw e;
    try { localStorage.removeItem(boardRulesKey()); } catch {}
    boardRulesServer = false;
    if (!(await openBoardRules(true))) throw new Error("rules-cancel");
    return await send();
  }
}
function boardWriteErrorMsg(e, prefix) {
  const code = String((e && e.message) || e || "");
  if (code === "rules-cancel") return "게시판 이용 규칙에 동의하시면 글을 올릴 수 있어요.";
  if (["no-user", "rules-needed", "not-ready"].indexOf(code) >= 0) return boardBlockErrorMsg(code);
  return prefix + code;
}

// 규칙 창. needAccept=true 면 「위 규칙을 지키겠습니다」 체크 뒤 「동의하고 쓰기」 — 서버에 날짜를 남긴다.
// needAccept=false(「📜 이용 규칙 보기」)면 읽기만 — 아직 동의 전이면 같은 창에서 동의할 수도 있다.
// ── 교회 생활 확인 번호 (2026-10-08 · 설계 docs/superpowers/specs/2026-10-08-church-life-pin-design.md) ──
let lifeGateOn = false;   // 확인 번호 문이 이 분에게 켜져 있나(off 가 아니면 참) — 사역신청 번호 칸을 가린다(Plan 5)
function lifeDevice() { try { return localStorage.getItem("life-device") || ""; } catch (_) { return ""; } }
function saveLifeDevice(token) { try { if (token) localStorage.setItem("life-device", token); } catch (_) {} }

// 교회 생활 단추를 감싼다 — 서버에 물어 정하기/맞히기/잠김 창을 띄우고, 통과하면 next() 로 간다.
async function lifeEnter(next) {
  const uid = myUserId();
  if (!uid) { next(); return; }                 // 로그인 전이면(실제론 첫 화면이 이미 로그인됨) 그냥
  let g;
  try { g = await api.lifeGate(uid); } catch (_) { next(); return; }  // 못 물으면 막지 않는다(서버 lifeError 가 최후 방어)
  const state = g && g.state;
  lifeGateOn = state !== "off";                 // 사역신청 번호 칸 가드가 본다(Plan 5)
  if (state === "off" || state === "ok") { next(); return; }
  if (state === "locked") { await openLifeLocked(uid); return; }      // 오늘 잠김 — 풀기 요청만
  const user = (typeof loadUser === "function") ? loadUser() : null;
  const okNow = await openLifePin(state === "new" ? "set" : "check", user);
  if (okNow) next();
}

// 잠김 창 — 오늘은 더 못 한다 · 담당자에게 풀어 달라고
function openLifeLocked(uid) {
  return new Promise((resolve) => {
    const old = document.getElementById("lp-modal"); if (old) old.remove();
    const wrap = document.createElement("div"); wrap.id = "lp-modal"; wrap.className = "am-overlay";
    wrap.innerHTML = `
      <div class="am-card" role="dialog" aria-modal="true" aria-labelledby="lp-title">
        <div class="am-ico" aria-hidden="true">🔒</div>
        <div class="am-title" id="lp-title">오늘은 여기까지예요</div>
        <div class="am-msg">확인 번호를 여러 번 잘못 넣으셨어요. 내일 다시 하시거나, 담당자에게 풀어 달라고 해 주세요.</div>
        <div class="lp-err" role="alert" hidden></div>
        <div class="am-btns">
          <button type="button" class="am-btn am-cancel">닫기</button>
          <button type="button" class="am-btn am-ok" id="lp-reset">담당자에게 풀어 달라고 하기</button>
        </div>
      </div>`;
    const close = () => { wrap.classList.remove("show"); setTimeout(() => wrap.remove(), 160); resolve(); };
    wrap.addEventListener("click", (e) => { if (e.target === wrap) close(); });
    wrap.querySelector(".am-cancel").addEventListener("click", close);
    wrap.querySelector("#lp-reset").addEventListener("click", async () => {
      const errEl = wrap.querySelector(".lp-err");
      try {
        await api.lifeResetRequest(uid);
        await appAlert("담당자에게 알렸어요. (1일 이내 처리)\n처리되면 번호를 다시 정하실 수 있어요.");   // 확인을 누르면 이 창도 닫는다
        close();
      }
      catch (_) { errEl.classList.remove("ok"); errEl.textContent = "지금은 알리지 못했어요. 잠시 뒤 다시 눌러 주세요."; errEl.hidden = false; }
    });
    document.body.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add("show"));
  });
}

// 정하기/맞히기 창 — openBoardRules 와 같은 틀. 성공하면 기기 토큰을 저장하고 true.
function openLifePin(mode, user) {
  const guardian = typeof needsGuardian === "function" && user && needsGuardian(user);
  const lead = guardian ? "본인 또는 보호자 휴대폰 번호 뒷자리 4자리를 넣어 주세요." : "휴대폰 번호 뒷자리 4자리를 넣어 주세요.";
  const title = mode === "set" ? "확인 번호를 정해 주세요" : "확인 번호를 넣어 주세요";
  return new Promise((resolve) => {
    const old = document.getElementById("lp-modal"); if (old) old.remove();
    const wrap = document.createElement("div"); wrap.id = "lp-modal"; wrap.className = "am-overlay";
    wrap.innerHTML = `
      <div class="am-card" role="dialog" aria-modal="true" aria-labelledby="lp-title">
        <div class="am-ico" aria-hidden="true">🔑</div>
        <div class="am-title" id="lp-title">${title}</div>
        <div class="am-msg">${lead}<br><span class="lp-sub">교회 생활 메뉴에 들어갈 때 본인 확인에 써요.</span></div>
        <input class="lp-pin" id="lp-pin1" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="확인 번호 4자리" />
        ${mode === "set" ? `<input class="lp-pin" id="lp-pin2" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="확인 번호 다시" placeholder="한 번 더" />` : ""}
        <div class="lp-err" role="alert" hidden></div>
        <div class="am-btns">
          <button type="button" class="am-btn am-cancel">취소</button>
          <button type="button" class="am-btn am-ok lp-ok" disabled>${mode === "set" ? "정하기" : "확인"}</button>
        </div>
        ${mode === "check" ? `<button type="button" class="lp-forgot" id="lp-forgot">번호를 잊으셨나요?</button>` : ""}
      </div>`;
    const uid = myUserId();
    const p1 = wrap.querySelector("#lp-pin1"), p2 = wrap.querySelector("#lp-pin2");
    const ok = wrap.querySelector(".lp-ok"), errEl = wrap.querySelector(".lp-err");
    let busy = false;
    const onlyNum = (el) => { el.value = (el.value || "").replace(/[^0-9]/g, "").slice(0, 4); };
    const refresh = () => { ok.disabled = !(p1.value.length === 4 && (mode !== "set" || p2.value.length === 4)); };
    p1.addEventListener("input", () => { onlyNum(p1); refresh(); });
    if (p2) p2.addEventListener("input", () => { onlyNum(p2); refresh(); });
    // 자판이 올라오면 창을 **보이는 높이 안에** 맞춘다(2026-10-27 친구 — 안드로이드 크롬은 자판이 떠도 화면 높이가 그대로라 창 아래(두 번째 칸·단추)가 자판에 가려졌다).
    //   visualViewport 의 높이·위치로 창 겉(.am-overlay)을 줄이고, 낮으면(lp-kb) 간격·글자를 조금 줄여 한 화면에 담는다(아이콘·보조 글은 그대로).
    const vv = window.visualViewport;
    const fitKb = () => {
      if (!vv) return;
      wrap.style.top = vv.offsetTop + "px"; wrap.style.bottom = "auto"; wrap.style.height = vv.height + "px";
      wrap.classList.toggle("lp-kb", vv.height < 560 || vv.height < window.innerHeight - 120);
    };
    if (vv) { vv.addEventListener("resize", fitKb); vv.addEventListener("scroll", fitKb); }
    const close = (v) => {
      document.removeEventListener("keydown", onKey, true);
      if (vv) { vv.removeEventListener("resize", fitKb); vv.removeEventListener("scroll", fitKb); }
      wrap.classList.remove("show"); setTimeout(() => wrap.remove(), 160); resolve(v);
    };
    const onKey = (e) => { if (e.key === "Escape" && !busy) { e.preventDefault(); close(false); } };
    wrap.addEventListener("click", (e) => { if (e.target === wrap && !busy) close(false); });
    wrap.querySelector(".am-cancel").addEventListener("click", () => { if (!busy) close(false); });
    const forgot = wrap.querySelector("#lp-forgot");
    if (forgot) forgot.addEventListener("click", async () => {
      if (busy) return;
      // 확인 한 번(친구 2026-10-27) — 누르자마자 알리지 않고 묻는다. 알린 뒤에는 처리 기한(3일)을 말하고 단추는 숨겨 거듭 누르지 않게 한다.
      if (!(await appConfirm("번호를 다시 정하기 위해\n담당자에게 알릴까요?"))) return;
      try {
        await api.lifeResetRequest(uid);
        // 알린 뒤에는 메시지 박스로 말하고, 확인을 누르면 번호 창까지 모두 닫는다(친구 2026-10-27)
        await appAlert("담당자에게 알렸어요. (1일 이내 처리)\n처리되면 번호를 다시 정하실 수 있어요.");
        close(false);
      } catch (_) { errEl.classList.remove("ok"); errEl.textContent = "지금은 알리지 못했어요. 잠시 뒤 다시 눌러 주세요."; errEl.hidden = false; }
    });
    ok.addEventListener("click", async () => {
      if (busy || ok.disabled) return;
      errEl.hidden = true;
      if (mode === "set" && p1.value !== p2.value) { errEl.textContent = "두 번 넣은 번호가 달라요. 다시 넣어 주세요."; errEl.hidden = false; return; }
      busy = true; ok.disabled = true; const label = ok.textContent; ok.textContent = "확인 중…";
      try {
        const r = mode === "set" ? await api.lifePinSet(uid, p1.value) : await api.lifePinCheck(uid, p1.value);
        saveLifeDevice(r.device);
        busy = false; close(true);
      } catch (e) {
        busy = false; ok.disabled = false; ok.textContent = label;
        const code = String((e && e.message) || "");
        if (code === "already-set") { close(false); const again = await openLifePin("check", user); resolve(again); return; }
        if (code === "no-pin") { close(false); const again = await openLifePin("set", user); resolve(again); return; }
        errEl.textContent =
          code === "wrong" ? `번호가 맞지 않아요. ${(e.data && e.data.left) || 0}번 더 넣을 수 있어요.` :
          code === "locked" ? "오늘은 여러 번 틀려 잠겼어요. 내일 다시 하시거나 담당자에게 풀어 달라고 해 주세요." :
          /^[0-9]/.test(p1.value) ? "숫자 4자리를 넣어 주세요." : (code || "다시 해 주세요.");
        errEl.hidden = false;
        if (code === "locked") { ok.disabled = true; }
      }
    });
    document.addEventListener("keydown", onKey, true);
    document.body.appendChild(wrap);
    requestAnimationFrame(() => { wrap.classList.add("show"); try { p1.focus({ preventScroll: true }); } catch (_) {} });
  });
}

// 교적과 안 맞은 분이 사역신청 저장 때 연락처를 한 번 남기는 창(Plan 5). 저장하면 true, 닫으면 false.
function openLifeContact(user) {
  return new Promise((resolve) => {
    const old = document.getElementById("lp-modal"); if (old) old.remove();
    const wrap = document.createElement("div"); wrap.id = "lp-modal"; wrap.className = "am-overlay";
    wrap.innerHTML = `
      <div class="am-card" role="dialog" aria-modal="true" aria-labelledby="lp-title">
        <div class="am-ico" aria-hidden="true">📞</div>
        <div class="am-title" id="lp-title">연락처를 남겨 주세요</div>
        <div class="am-msg"><b>담당자가 임명·연락에 씁니다.</b></div>
        <input class="lp-pin" id="lp-contact" type="tel" inputmode="numeric" maxlength="13" placeholder="010-1234-5678" autocomplete="off" aria-label="휴대폰 번호" />
        <div class="lp-err" role="alert" hidden></div>
        <div class="am-btns">
          <button type="button" class="am-btn am-cancel">그만두기</button>
          <button type="button" class="am-btn am-ok" id="lp-contact-ok">남기기</button>
        </div>
      </div>`;
    const errEl = wrap.querySelector(".lp-err");
    const input = wrap.querySelector("#lp-contact");
    const close = (v) => { wrap.classList.remove("show"); setTimeout(() => wrap.remove(), 160); resolve(v); };
    input.addEventListener("input", function () { this.value = pilsaPhoneFmt(this.value); });
    wrap.addEventListener("click", (e) => { if (e.target === wrap) close(false); });
    wrap.querySelector(".am-cancel").addEventListener("click", () => close(false));
    wrap.querySelector("#lp-contact-ok").addEventListener("click", async () => {
      const ph = pilsaPhoneFmt(input.value);
      if (!pilsaPhoneOk(ph)) { errEl.textContent = "010-1234-5678 꼴로 넣어 주세요."; errEl.hidden = false; input.focus(); return; }
      try {
        const r = await api.lifeContactSave(myUserId(), ph);
        if (r && r.ok) { close(true); return; }
        errEl.textContent = (r && r.error === "pin-needed") ? "본인 확인이 필요해요. 다시 들어와 주세요." : "지금은 남기지 못했어요.";
        errEl.hidden = false;
      } catch (_) { errEl.textContent = "연결이 고르지 않아요. 잠시 뒤 다시 눌러 주세요."; errEl.hidden = false; }
    });
    document.body.appendChild(wrap);
    requestAnimationFrame(() => { wrap.classList.add("show"); try { input.focus({ preventScroll: true }); } catch (_) {} });
  });
}

function openBoardRules(needAccept) {
  return new Promise((resolve) => {
    const accepted = boardRulesOkLocal() || boardRulesServer === true;
    const ask = needAccept || !accepted;
    const old = document.getElementById("br-modal"); if (old) old.remove();
    const wrap = document.createElement("div");
    wrap.id = "br-modal"; wrap.className = "am-overlay";
    wrap.innerHTML = `
      <div class="am-card rp-card br-card" role="dialog" aria-modal="true" aria-labelledby="br-title">
        <div class="am-ico" aria-hidden="true">📜</div>
        <div class="am-title" id="br-title">게시판 이용 규칙</div>
        ${needAccept ? `<div class="am-msg br-lead">처음 글을 쓰기 전에 한 번만 읽고 동의해 주세요.</div>` : ""}
        <ol class="br-rules">${BOARD_RULES.map((r) => `<li>${r}</li>`).join("")}</ol>
        ${ask ? `<label class="privacy-consent br-agree"><input type="checkbox" id="br-agree"/><span>위 규칙을 지키겠습니다.</span></label>` : `<div class="br-done">✅ 이미 동의하셨어요.</div>`}
        <div class="rp-err" role="alert" hidden></div>
        <div class="am-btns">
          <button type="button" class="am-btn am-cancel">${ask ? "취소" : "닫기"}</button>
          ${ask ? `<button type="button" class="am-btn am-ok br-ok" disabled>${needAccept ? "동의하고 쓰기" : "동의합니다"}</button>` : ""}
        </div>
      </div>`;
    let busy = false;
    const close = (v) => {
      document.removeEventListener("keydown", onKey, true);
      wrap.classList.remove("show"); setTimeout(() => wrap.remove(), 160);
      resolve(v);
    };
    const onKey = (e) => { if (e.key === "Escape" && !busy) { e.preventDefault(); close(accepted && !needAccept); } };
    wrap.addEventListener("click", (e) => { if (e.target === wrap && !busy) close(accepted && !needAccept); });
    wrap.querySelector(".am-cancel").addEventListener("click", () => { if (!busy) close(accepted && !needAccept); });
    const ok = wrap.querySelector(".br-ok");
    const agree = wrap.querySelector("#br-agree");
    if (agree && ok) agree.addEventListener("change", () => { ok.disabled = !agree.checked; });
    if (ok) ok.addEventListener("click", async () => {
      if (busy || !agree.checked) return;
      const uid = myUserId();
      const errEl = wrap.querySelector(".rp-err");
      if (!uid) { errEl.textContent = boardBlockErrorMsg("no-user"); errEl.hidden = false; return; }
      busy = true; ok.disabled = true; ok.textContent = "저장하는 중…";
      try { await api.boardRulesAccept(uid); }
      catch (e) {
        busy = false; ok.disabled = false; ok.textContent = needAccept ? "동의하고 쓰기" : "동의합니다";
        errEl.textContent = boardBlockErrorMsg(e && e.message); errEl.hidden = false;
        return;
      }
      try { localStorage.setItem(boardRulesKey(), BOARD_RULES_VER); } catch {}
      boardRulesServer = true;
      busy = false;
      close(true);
    });
    document.addEventListener("keydown", onKey, true);
    document.body.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add("show"));
  });
}

// 🙈 가리기 — 이 글(답글)을 쓴 분의 글을 내 화면에서만 안 보이게. 상대는 모른다.
async function blockBoardAuthor(btn) {
  const uid = myUserId();
  if (!uid) { appAlert(boardBlockErrorMsg("no-user")); return; }
  // 이름은 그 글의 meta 줄 굵은 글씨에서 읽는다(속성에 이름을 싣지 않는다 — 따옴표가 든 이름이 속성을 깨지 않게)
  const nameEl = btn.closest(".board-meta") && btn.closest(".board-meta").querySelector("b");
  const name = boardEsc((nameEl && nameEl.textContent) || "이분");
  const yes = await appModal({
    title: "🙈 이분 글 가리기",
    msg: `<b>${name}</b> 님이 쓴 글과 답글을 <b>내 화면에서만</b> 가려요.\n상대방에게는 알리지 않아요.\n게시판의 <b>「🙈 가린 분」</b>에서 언제든 다시 볼 수 있어요.`,
    okText: "가리기", cancelText: "취소",
  });
  if (!yes) return;
  btn.disabled = true;
  try { await api.boardBlock(btn.dataset.kind === "reply" ? "reply" : "post", Number(btn.dataset.id), uid); }
  catch (e) { btn.disabled = false; appAlert(boardBlockErrorMsg(e && e.message)); return; }
  boardToast("가렸어요 — 이분 글이 이제 내 화면에 안 보여요");
  loadBoard();
}

function boardShowBlockedButton(n) {
  const b = document.getElementById("bf-blocked");
  if (!b) return;
  b.hidden = !(n > 0);
  b.textContent = `🙈 가린 분 ${n}명 · 다시 보기`;
}

// 내가 가린 분 목록 — 이름(가릴 때의 표시 이름)과 「다시 보기」만. 서버는 이 표의 줄 번호만 준다.
async function openBoardBlockedList() {
  const uid = myUserId();
  if (!uid) { appAlert(boardBlockErrorMsg("no-user")); return; }
  const old = document.getElementById("bb-modal"); if (old) old.remove();
  const wrap = document.createElement("div");
  wrap.id = "bb-modal"; wrap.className = "am-overlay";
  wrap.innerHTML = `
    <div class="am-card rp-card bb-card" role="dialog" aria-modal="true" aria-labelledby="bb-title">
      <div class="am-ico" aria-hidden="true">🙈</div>
      <div class="am-title" id="bb-title">내가 가린 분</div>
      <div class="am-msg">이분들의 글은 <b>내 화면에서만</b> 안 보여요. 「다시 보기」를 누르면 다시 보여요.</div>
      <div class="bb-list"><p class="bb-empty">불러오는 중…</p></div>
      <div class="rp-err" role="alert" hidden></div>
      <div class="am-btns"><button type="button" class="am-btn am-ok bb-close">닫기</button></div>
    </div>`;
  let changed = false;
  const close = () => {
    document.removeEventListener("keydown", onKey, true);
    wrap.classList.remove("show"); setTimeout(() => wrap.remove(), 160);
    if (changed) loadBoard();
  };
  const onKey = (e) => { if (e.key === "Escape") { e.preventDefault(); close(); } };
  wrap.addEventListener("click", (e) => { if (e.target === wrap) close(); });
  wrap.querySelector(".bb-close").addEventListener("click", close);
  document.addEventListener("keydown", onKey, true);
  document.body.appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add("show"));
  const listEl = wrap.querySelector(".bb-list");
  let list;
  try { list = (await api.boardBlocks(uid)).list || []; }
  catch (e) { listEl.innerHTML = `<p class="bb-empty">${boardEsc(boardBlockErrorMsg(e && e.message))}</p>`; return; }
  const draw = () => {
    if (!list.length) { listEl.innerHTML = `<p class="bb-empty">가린 분이 없어요.</p>`; return; }
    listEl.innerHTML = list.map((r, i) => `
      <div class="bb-row">
        <span class="bb-name">${boardEsc(r.name)}</span>
        <button type="button" class="bb-undo" data-i="${i}">다시 보기</button>
      </div>`).join("");
    listEl.querySelectorAll(".bb-undo").forEach((b) => b.addEventListener("click", async () => {
      const r = list[Number(b.dataset.i)];
      if (!r) return;
      const errEl = wrap.querySelector(".rp-err");
      errEl.hidden = true;
      b.disabled = true; b.textContent = "…";
      try { await api.boardUnblock(uid, r.id); }
      catch (e) {   // 말없이 되돌아가면 어르신은 눌리지 않은 줄 아신다 — 그 자리에 한 줄
        b.disabled = false; b.textContent = "다시 보기";
        errEl.textContent = boardBlockErrorMsg(e && e.message); errEl.hidden = false;
        return;
      }
      changed = true;
      list = list.filter((x) => x !== r);
      draw();
    }));
  };
  draw();
}
async function deleteMine(btn) {
  if (!(await appConfirm("이 글을 삭제할까요?", { okText: "삭제", danger: true }))) return;
  try { await api.boardDeleteMine(btn.dataset.kind, Number(btn.dataset.id), myUserId(), boardWho()); }
  catch (e) { appAlert("삭제 실패: " + (e && e.message ? e.message : e)); return; }
  loadBoard();
}

// ── 게시판 신고(🚩 · 2026-10-01) ─────────────────────────────
// 구글 플레이 「사용자 제작 콘텐츠」 정책 — 앱 안에서 불쾌한 글을 알리는 길. 자세한 것은 docs/notes/board.md 「신고」 절.
// ⚠️ 시스템 창(confirm·alert·prompt)을 쓰지 않는다 — 앱 고유의 창(.am-overlay)이다. 웹뷰·TWA 에서 시스템 창은
//    모양이 제각각이고 어르신은 「사이트에서 보낸 메시지」를 경고로 읽으신다.
// ⚠️ 까닭 목록은 세 곳(여기 · index.ts BOARD_REPORT_REASONS · supabase/board_reports.sql CHECK)이다.
//    tests/board-report.test.cjs 가 셋이 같은지, 글씨(라벨)가 서버와 같은지 배포 앞에서 본다.
// ── 게시판 신고 — 순수 (여기부터) ──
const BOARD_REPORT_REASONS = [
  ["inappropriate", "부적절한 내용"],
  ["spam", "광고·도배"],
  ["privacy", "개인정보 노출"],
  ["other", "기타"],
];
const BOARD_REPORT_NOTE_MAX = 200;
// 서버가 돌려준 까닭 코드 → 성도님께 보일 말. 코드를 그대로 보여 드리지 않는다.
function boardReportErrorMsg(code) {
  switch (String(code || "")) {
    case "no-user":    return "로그인하시면 신고할 수 있어요.";
    case "own":        return "내가 쓴 글은 신고할 수 없어요.";
    case "not-found":  return "이미 지워졌거나 숨겨진 글이에요.";
    case "bad-reason": return "신고하는 까닭을 하나 골라 주세요.";
    case "not-ready":  return "지금은 신고를 받을 수 없어요. 잠시 뒤에 다시 해 주세요.";
    default:           return "신고를 보내지 못했어요. 잠시 뒤에 다시 해 주세요.";
  }
}
// ── 게시판 신고 — 순수 (여기까지) ──

function openBoardReport(btn) {
  const u = loadUser();
  if (!u || !u.user_id) { appAlert(boardReportErrorMsg("no-user")); return; }
  const kind = btn.dataset.kind === "reply" ? "reply" : "post";
  const id = Number(btn.dataset.id);
  const what = kind === "reply" ? "답글" : "글";
  const old = document.getElementById("rp-modal"); if (old) old.remove();
  const wrap = document.createElement("div");
  wrap.id = "rp-modal"; wrap.className = "am-overlay";
  wrap.innerHTML = `
    <div class="am-card rp-card" role="dialog" aria-modal="true" aria-labelledby="rp-title">
      <div class="am-ico" aria-hidden="true">🚩</div>
      <div class="am-title" id="rp-title">이 ${what}을 신고할까요?</div>
      <div class="am-msg">까닭을 하나 골라 주세요. 운영진이 <b>이 글과 글쓴 분</b>을 함께 살펴요. 운영진만 보고, 글쓴 분께는 <b>누가 신고했는지 알리지 않아요.</b></div>
      <div class="rp-reasons" role="radiogroup" aria-label="신고하는 까닭">
        ${BOARD_REPORT_REASONS.map(([code, label]) =>
          `<button type="button" class="rp-chip" role="radio" aria-checked="false" data-reason="${code}">${label}</button>`).join("")}
      </div>
      <textarea class="board-in rp-note" rows="2" maxlength="${BOARD_REPORT_NOTE_MAX}" placeholder="덧붙일 말 (적지 않아도 돼요)"></textarea>
      <div class="rp-err" role="alert" hidden></div>
      <div class="am-btns">
        <button type="button" class="am-btn am-cancel">취소</button>
        <button type="button" class="am-btn am-ok danger rp-send" disabled>신고하기</button>
      </div>
    </div>`;
  let reason = "";
  let busy = false;
  const send = wrap.querySelector(".rp-send");
  const errEl = wrap.querySelector(".rp-err");
  const onKey = (e) => { if (e.key === "Escape" && !busy) { e.preventDefault(); close(); } };
  const close = () => {
    document.removeEventListener("keydown", onKey, true);
    wrap.classList.remove("show"); setTimeout(() => wrap.remove(), 160);
  };
  wrap.querySelectorAll(".rp-chip").forEach((chip) => chip.addEventListener("click", () => {
    reason = chip.dataset.reason;
    wrap.querySelectorAll(".rp-chip").forEach((c) => {
      const on = c === chip;
      c.classList.toggle("on", on);
      c.setAttribute("aria-checked", on ? "true" : "false");
    });
    send.disabled = false;
    errEl.hidden = true;
  }));
  wrap.addEventListener("click", (e) => { if (e.target === wrap && !busy) close(); });   // 바깥 탭 = 취소
  wrap.querySelector(".am-cancel").addEventListener("click", () => { if (!busy) close(); });
  send.addEventListener("click", async () => {
    if (!reason || busy) return;
    busy = true; send.disabled = true; send.textContent = "보내는 중…";
    const note = wrap.querySelector(".rp-note").value.trim();
    try {
      await api.boardReport(kind, id, u.user_id, reason, note);   // 이미 신고한 글도 { ok, already } — 같은 인사
    } catch (e) {
      busy = false; send.disabled = false; send.textContent = "신고하기";
      errEl.textContent = boardReportErrorMsg(e && e.message);
      errEl.hidden = false;
      return;
    }
    close();
    btn.textContent = "🚩 신고함"; btn.disabled = true;
    boardToast("신고했어요 — 운영진이 확인할게요");
  });
  document.addEventListener("keydown", onKey, true);
  document.body.appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add("show"));
}
// 공유 토스트를 빌려 쓰되, 글이 길면 줄을 바꾼다(공유 토스트는 한 줄 고정이라 좁은 폰에서 넘친다)
function boardToast(msg) {
  showShareToast(msg);
  const t = document.getElementById("share-toast");
  if (t) t.classList.add("wrap");
}

// 설정 화면 — 로그인 정보변경 · 알림 · 홈 화면 추가 · 공유 (요약에서 분리)
// 설정 맨 아래 한 줄 — 아이폰 앱 껍데기의 판. 「무슨 판 쓰세요?」에 답할 자리이자,
// 새 빌드에 판 표식(AppDelegate.installAppInfoMarker)이 들어갔는지 폰에서 확인하는 자리다.
// 표식이 없는 옛 판(1.1.0 이하)·웹 브라우저에서는 아무것도 안 보인다.
function nativeAppVersionHtml() {
  const a = (typeof nativeAppInfo === "function") ? nativeAppInfo() : null;
  if (!a || !a.version) return "";
  const build = a.build ? ` (빌드 ${a.build})` : "";      // nativeAppInfo 가 숫자·점만 남겨 준다
  return `<div class="btn-sub" style="text-align:center;margin-top:12px;">📱 아이폰 앱 ${a.version}${build}</div>`;
}
// 아이폰 앱 판이 v 이상인가 — 판 표식(window.GOCHEOK_APP · 1.1.1 부터)이 없으면 모른다 → false(없는 기능을 안내하지 않는 쪽).
//   설명서 위젯 장이 1.1.1 의 넷째 위젯(「말씀 · 묵상 · 기도 돌려 보기」)을 말할지 정할 때 쓴다(2026-10-13 아이폰 1.1.1 출시).
function iosAppAtLeast(v) {
  const a = (typeof nativeAppInfo === "function") ? nativeAppInfo() : null;
  if (!a || !a.version) return false;
  const p = (s) => String(s).split(".").map((n) => parseInt(n, 10) || 0);
  const x = p(a.version), y = p(v);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0; }
  return true;
}

function renderSettings() {
  // 실시간 구독 상태 진단(아래 startPushLiveStatus)이 화면을 나가도 계속 도는 걸
  // 막는다 — 여러 번 설정에 들어오면 이전 타이머가 쌓이지 않게 먼저 멈춘다.
  if (window.__pushLiveTimer) { clearInterval(window.__pushLiveTimer); window.__pushLiveTimer = null; }
  const appEl = document.getElementById("app");
  appEl.innerHTML = `
    <div class="summary-screen">
      <div class="summary-card">
        <div class="settings-head">
          <h2 class="rank-title">⚙️ 설정</h2>
          <button class="settings-back-btn" id="settings-back">← 뒤로</button>
        </div>
        <button class="summary-install" id="change-user">👤 로그인 정보변경</button>
        <button class="summary-install" id="install-btn">⛪ 홈 화면에 추가</button>
        <div class="setting-block">
          <div class="setting-label">🌙 화면 밝기</div>
          <div class="tts-rate-row" id="theme-row">
            <button data-theme="light">☀️ 밝게</button>
            <button data-theme="dark">🌙 어둡게</button>
          </div>
        </div>
        <div class="setting-block">
          <div class="setting-label">🔎 글씨 크기</div>
          <div class="tts-rate-row" id="fontsize-row">
            <button data-fs="normal">보통</button>
            <button data-fs="lg">크게</button>
            <button data-fs="xl">아주 크게</button>
          </div>
        </div>
        <div class="setting-block">
          <div class="setting-label">✍️ 말씀 글꼴 <span class="setting-sub">암송 · 도전 · 복습 화면</span></div>
          <div class="tts-rate-row" id="wfont-row">
            <button data-wf="ns" class="wf-ns">고딕</button>
            <button data-wf="gb" class="wf-gb">바탕</button>
            <button data-wf="mj" class="wf-mj">명조</button>
          </div>
          <div class="wf-sample">주의 말씀은 내 발에 등이요 내 길에 빛이니이다</div>
        </div>
        <div class="setting-block">
          <div class="setting-label">✍️ 암송 입력 방법</div>
          <div class="tts-rate-row" id="cardstart-row">
            <button data-cs="0">⌨️ 쓰기</button>
            <button data-cs="1">👆 카드</button>
          </div>
          <div class="btn-sub" style="text-align:center;">낱말을 눌러서 채웁니다 — 자판이 번거로우실 때 편해요</div>
        </div>
        <div class="setting-block">
          <div class="setting-label">🌐 암송 언어</div>
          <div class="tts-rate-row" id="lang-row">
            <button data-lang="ko">한국어</button>
            <button data-lang="en">English (NIV)</button>
          </div>
          <div class="btn-sub" style="text-align:center;">영어 본문이 있는 구절(EN 표시)만 영어로 나와요</div>
        </div>
        <div class="setting-block">
          <div class="setting-label">🔊 말씀 듣기 속도</div>
          <div class="tts-rate-row" id="tts-rate-row">
            <button data-rate="0.5">느리게</button>
            <button data-rate="0.7">보통</button>
            <button data-rate="0.9">조금 빠르게</button>
            <button data-rate="1.1">빠르게</button>
          </div>
          <button class="tts-preview" id="tts-preview">🔊 이 속도로 들어보기</button>
        </div>
        <div class="setting-block">
          <div class="setting-label">🕖 아침 알림 시간</div>
          <div class="tts-rate-row" id="pushhour-row">
            <button data-hour="5">5시</button>
            <button data-hour="6">6시</button>
            <button data-hour="7">7시</button>
            <button data-hour="8">8시</button>
          </div>
          <div id="pushhour-msg" class="btn-sub" style="text-align:center;color:#2f6b4f;min-height:16px"></div>
        </div>
        ${window.EVENING_LIVE ? `
        <div class="setting-block">
          <div class="setting-label">🌙 저녁 알림</div>
          <div class="tts-rate-row" id="pushevening-row">
            <button data-evening="1">저녁 8시에도 받기</button>
            <button data-evening="0">아침에만 받기</button>
          </div>
          <div id="pushevening-msg" class="btn-sub" style="text-align:center;color:#2f6b4f;min-height:16px"></div>
        </div>
        ` : ""}
        <div class="setting-block" id="km-setting"${kmSlotShown() ? "" : " hidden"}>
          <div class="setting-label">💬 카톡으로 묵상 받기</div>
          <div id="km-set-body">${kmSettingHtml()}</div>
        </div>
        ${(typeof isNativeApp === "function" && isNativeApp()) ? `
        <div class="app-status">🔔 알림은 로그인하시면 자동으로 설정됩니다. 안 오면 아이폰 설정 → 고척교회 성경암송 → 알림을 확인해 주세요.</div>
        ` : `
        <button class="summary-install" id="enable-push">🔔 매일 암송 알림 받기<br><span class="btn-sub">( ${window.EVENING_LIVE ? "아침 · 저녁 두 번 · 위에서 아침 시간 선택" : "매일 아침 · 위에서 시간 선택"} )</span></button>
        <div class="app-status" id="app-status"></div>
        <div class="app-status" id="push-live-status" style="color:#8a6d1f"></div>
        <button class="push-off" id="disable-push">🔕 알림 끄기</button>
        `}
        <button class="summary-install" id="test-push">🧪 내 기기로 테스트 알림</button>
        <button class="summary-install" id="share-btn">🔗 공유하기</button>
        <!-- 관리 — 버튼 하나로 들어가 그 안에서 사역관리·관리자 페이지를 고른다(2026-09-17 성도님 요청:
             관리할 메뉴가 더 생길 수 있으니). 메뉴 목록은 MANAGE_LINKS 한 곳. -->
        <button class="summary-install" id="open-manage">🔒 관리 페이지</button>
        <button class="summary-install" id="privacy-info">🔐 개인정보 안내 보기</button>
        <button class="push-off" id="clear-me">🚪 이 기기에서 내 정보 지우기<br><span class="btn-sub">( 공용 기기에서 사용하셨다면 눌러주세요 )</span></button>
        <div class="setting-block">
          <div class="setting-label">☁️ 동기화 상태</div>
          ${syncStatusHtml()}
        </div>
        ${nativeAppVersionHtml()}
      </div>
    </div>`;
  document.getElementById("settings-back").addEventListener("click", () => {
    if (window.__pushLiveTimer) { clearInterval(window.__pushLiveTimer); window.__pushLiveTimer = null; }
    stopSpeaking(); renderSummary();
  });
  document.getElementById("change-user").addEventListener("click", renderEntryScreen);
  document.getElementById("privacy-info").addEventListener("click", () => renderPrivacyInfo(renderSettings));
  document.getElementById("open-manage").addEventListener("click", () => renderManageMenu(renderSettings));
  document.getElementById("share-btn").addEventListener("click", shareApp);
  document.getElementById("enable-push")?.addEventListener("click", () => { if (typeof enablePush === "function") enablePush(); });
  document.getElementById("disable-push")?.addEventListener("click", () => { if (typeof disablePush === "function") disablePush(); });
  document.getElementById("clear-me").addEventListener("click", clearMeOnThisDevice);
  document.getElementById("test-push").addEventListener("click", () => { if (typeof testMyPush === "function") testMyPush(); });
  // 💬 카톡으로 묵상 받기 칸(2026-12-24) — 안의 단추는 상태가 바뀌면 다시 그려지므로(kmSetState) 칸 하나에 받이 하나
  document.getElementById("km-set-body")?.addEventListener("click", (ev) => {
    const b = ev.target && ev.target.closest ? ev.target.closest("button") : null;
    if (!b || b.disabled) return;
    if (b.id === "km-set-on") kmOpen("settings");
    else if (b.id === "km-set-off") withLazyJs("kakaoMemo", () => {
      if (typeof kmConfirmOff === "function") kmConfirmOff();
      else appAlert("카톡 묵상 화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요.");
    });
  });
  if (kmSlotShown()) refreshKmState().then((s) => {   // 설정을 열 때 새로 받는다 · 끝내 모르면 「확인할 수 없어요」 — 칸이 보일 때만(숨은 칸은 늘 DOM 에 있다 · T22c)
    const body = document.getElementById("km-set-body");
    if (!s && body) body.innerHTML = kmSettingHtml(true);
  });
  updateAppStatus();
  startPushLiveStatus();
  setupSyncRetry();
  setupThemeSetting();
  setupFontSize();
  setupWriteFont();
  setupCardStart();
  setupLangSetting();
  setupTtsRate();
  setupPushHour();
  setupPushEvening();
  setupInstallButton();
  applySettingsA();   // 설정 A안(SETTINGS_LAYOUT) — 연결을 다 마친 뒤 옮겨 담는다
}

// ── ⚙️ 설정 A안(2026-10-14 친구 「2안」 — 묶음 제목 + 흰 카드 줄 · 샘플 자료/design/2026-10-14-settings-sample · 스위치 SETTINGS_LAYOUT) ──────
//   renderSettings 가 옛 화면을 다 그리고 연결까지 마친 뒤 옮겨 담는다 — 단추 · 고르는 칸의 id · 연결 · 저장은 옛 코드 그대로.
//   묶음: 화면 · 글씨(밝기 · 글씨 크기 · 말씀 글꼴) · 암송(입력 방법 · 언어 · 듣기 속도) · 알림(아침 시간 ~ 테스트 알림 — 사이에 있는 것은 모두 ·
//   아이폰 앱은 안내 글 한 줄) · 내 정보 · 앱(로그인 정보변경 · 홈 화면에 추가 · 공유하기 · 개인정보 안내 · 관리 페이지 · 이 기기에서 내 정보 지우기) · 동기화.
//   ⚠️ 「로그인 정보변경」 · 「홈 화면에 추가」가 맨 위에서 「내 정보 · 앱」으로 내려갔다(친구가 알고 고름 — 샘플 ①은 차례 그대로였다).
//   그림 글자는 선 아이콘 · 고르는 칸은 회색 판 위 흰 칸 · 단추는 [아이콘 · 이름 · ›] 줄 · 「‹ 첫 화면」(옛 「← 뒤로」도 첫 화면으로 갔다).
const SET_LABEL_ICON = { "theme-row": "sun", "fontsize-row": "type", "wfont-row": "pen", "cardstart-row": "keyboard", "lang-row": "globe",
  "tts-rate-row": "speaker", "pushhour-row": "clock", "pushevening-row": "moon", "km-set-body": "message" };
const SET_BTN_ICON = { "change-user": "user", "install-btn": "house", "enable-push": "bell", "test-push": "flask", "share-btn": "share",
  "open-manage": "lock", "privacy-info": "shield", "disable-push": "belloff", "clear-me": "trash" };
function setStripEmoji(el) {
  const t = el && el.firstChild;
  if (t && t.nodeType === 3) t.data = t.data.replace(/^\s*(\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic})*️?)\s*/u, "");
}
function applySettingsA() {
  if (SETTINGS_LAYOUT !== "a") return;
  const card = document.querySelector("#app .summary-card");
  const head = card && card.querySelector(":scope > .settings-head");
  if (!head || card.querySelector(".st-groups")) return;
  card.closest(".summary-screen").classList.add("st-a");
  const title = head.querySelector(".rank-title");
  if (title) title.innerHTML = haSvg("gear", "st-tic") + "<span>설정</span>";
  const back = document.getElementById("settings-back");
  if (back) back.innerHTML = haSvg("back", "st-bic") + "<span>첫 화면</span>";
  const blk = (id) => { const r = document.getElementById(id); return r ? r.closest(".setting-block") : null; };
  Object.keys(SET_LABEL_ICON).forEach((id) => {
    const l = blk(id) && blk(id).querySelector(".setting-label");
    if (l) { setStripEmoji(l); l.insertAdjacentHTML("afterbegin", haSvg(SET_LABEL_ICON[id], "st-ic")); }
  });
  const sync = [...card.querySelectorAll(":scope > .setting-block")].find((b) => /동기화/.test(b.querySelector(".setting-label")?.textContent || ""));
  if (sync) { const l = sync.querySelector(".setting-label"); setStripEmoji(l); l.insertAdjacentHTML("afterbegin", haSvg("cloud", "st-ic")); }
  Object.keys(SET_BTN_ICON).forEach((id) => {
    const b = document.getElementById(id);
    if (!b) return;
    setStripEmoji(b);
    const br = b.querySelector("br");
    if (br) br.remove();
    const lab = document.createElement("span");
    lab.className = "st-lab";
    [...b.childNodes].forEach((n) => lab.appendChild(n));
    b.appendChild(lab);
    b.insertAdjacentHTML("afterbegin", haSvg(SET_BTN_ICON[id], "st-ic"));
    b.insertAdjacentHTML("beforeend", haSvg("chev", "st-chev"));
    b.classList.add("st-row");
  });
  const pv = document.getElementById("tts-preview");
  if (pv) { setStripEmoji(pv); pv.insertAdjacentHTML("afterbegin", haSvg("speaker", "st-ic")); }
  // 알림 — 아침 시간 칸부터 「테스트 알림」까지 사이에 있는 것 모두(저녁 알림 · 알림 받기 · 상태 글 · 끄기 · 아이폰 앱 안내)
  const alarm = [];
  const from = blk("pushhour-row"), to = document.getElementById("test-push");
  if (from && to) { for (let el = from; el; el = el.nextElementSibling) { alarm.push(el); if (el === to) break; } }
  const G = [
    ["화면 · 글씨", [blk("theme-row"), blk("fontsize-row"), blk("wfont-row")]],
    ["암송", [blk("cardstart-row"), blk("lang-row"), blk("tts-rate-row")]],
    ["알림", alarm],
    ["내 정보 · 앱", ["change-user", "install-btn", "share-btn", "privacy-info", "open-manage", "clear-me"].map((id) => document.getElementById(id))],
    ["동기화", [sync]],
  ];
  const wrap = document.createElement("div");
  wrap.className = "st-groups";
  G.forEach(([t, items]) => {
    const list = items.filter(Boolean);
    if (!list.length) return;
    const sec = document.createElement("section");
    sec.className = "st-group";
    sec.innerHTML = `<div class="st-gt">${t}</div><div class="st-card"></div>`;
    const box = sec.querySelector(".st-card");
    list.forEach((x) => box.appendChild(x));
    wrap.appendChild(sec);
  });
  head.after(wrap);   // 남는 것(아이폰 앱 판 한 줄 등)은 그 아래 그대로
}

// 공용 기기(로비 지원용 태블릿 등)를 다음 사람에게 넘기기 전에 내 흔적을 지운다.
// 서버 기록은 그대로여서 같은 이름으로 다시 들어오면 진도가 복구된다.
async function clearMeOnThisDevice() {
  const u = loadUser();
  const who = u ? userLabel(u) : "이 기기";
  // 아이폰 앱만 — 알림은 계정에 묶인 기기 토큰을 서버에서 지워야 꺼진다(js/push.js disablePush). 토큰은 앱 껍데기만 알아 이 기기 것만 골라 지울 수 없다 →
  //   같은 이름으로 쓰는 다른 아이폰도 그 폰에서 앱을 다시 열 때까지 알림이 멈춘다. 그 말을 여기서 한다(고침 검토 반영 2026-10-07 · 웹·안드로이드 문장은 그대로).
  const native = typeof isNativeApp === "function" && isNativeApp();
  const ok = await appConfirm(
    `<b>${who}</b> 님의 정보를 이 기기에서 지웁니다.<br><br>` +
      `암송 기록은 <b>서버에 그대로 남아</b> 있어서, 나중에 같은 이름으로 다시 들어오시면 진도가 그대로 이어집니다.<br><br>` +
      `이 기기의 알림도 함께 꺼집니다.` +
      (native ? `<br>(같은 이름으로 쓰시는 다른 아이폰의 알림도, 그 폰에서 앱을 다시 여실 때까지 꺼져요.)` : ""),
    { title: "🚪 내 정보 지우기", okText: "지우기", danger: true }
  );
  if (!ok) return;
  // 다음 사람에게 내 알림이 가지 않도록. 아이폰 앱은 서버가 지워 줘야 꺼진다 — 못 지웠으면(false · 통신) 「꺼집니다」가 거짓이 되므로 **지우기 전에** 말하고 고르게 한다
  //   (정보를 지운 뒤에는 계정 번호가 없어 다시 부를 수 없다 · 막기만 하면 통신이 안 되는 공용 기기에서 정보를 지울 수 없다).
  //   못 끈 까닭은 둘이다 — 지금 통신이 안 된다 · 앱을 켤 때 js/api.js 가 실리지 않았다(이 실행에서는 다시 눌러도 통신을 시도조차 하지 않는다 — 앱을 닫았다 다시 열어야 풀린다).
  //   창의 글: 두 길(잠시 뒤 다시 · 그대로 지우고 설정에서 끄기)을 먼저 권하고, 「앱을 닫았다 다시 열기」는 **통신이 되는데도 이 창이 계속 뜰 때만** 권한다(api.js 가 안 실린 경우의 처방).
  //   통신이 끊긴 채 앱을 닫으면 아이폰 앱은 다시 뜨지 않는다(사이트를 그때그때 받아 그리는 껍데기다) — 그러면 「그래도 지우기」 길까지 잃는다.
  //   (독립 검토 2026-10-07 에 넣은 구절을 올리기 전 확인이 바로잡았다 — 조건 없이 「그래도 안 되면 앱을 닫았다 열어 주세요」라고 적었었다 · 아이폰 앱에서만 뜨는 창이다.)
  let pushOff = true;
  if (typeof disablePush === "function") pushOff = (await disablePush(true)) !== false;
  if (!pushOff) {
    const go = await appConfirm(
      `알림을 끄지 못했어요(통신이 고르지 않아요).<br><br>이대로 지우면 <b>${who}</b> 님의 알림이 이 아이폰에 계속 올 수 있어요.<br>` +
        `「취소」를 누르고 잠시 뒤 다시 해 보시거나, 그대로 지우신 뒤 아이폰 설정 → 고척교회 성경암송 → 알림에서 꺼 주세요.<br>` +
        `(통신이 되는데도 이 창이 계속 뜨면 앱을 완전히 닫았다 다시 열어 주세요.)`,
      { title: "🔔 알림을 끄지 못했어요", okText: "그래도 지우기", danger: true });
    if (!go) return;
  }
  clearPersonalData();
  stopSpeaking();
  await appAlert("이 기기에서 정보를 지웠습니다.<br>다음 분이 새로 시작하실 수 있어요." +
    (pushOff ? "" : "<br><br>알림은 끄지 못했어요 — 아이폰 설정 → 고척교회 성경암송 → 알림에서 꺼 주세요."));
  renderEntryScreen();
}

// 암송 언어(한국어/영어 NIV) 선택 UI — 영어 본문이 있는 구절에만 적용된다
function setupLangSetting() {
  const row = document.getElementById("lang-row");
  if (!row) return;
  const btns = Array.from(row.querySelectorAll("button"));
  const sync = () => btns.forEach((b) => b.classList.toggle("on", b.dataset.lang === getLang()));
  sync();
  btns.forEach((b) => {
    b.addEventListener("click", () => { setLang(b.dataset.lang); sync(); });
  });
}

// 알림 시간(5·6·7·8시) 선택 UI — 고르면 즉시 서버 반영(구독 중일 때)
function setupPushHour() {
  const row = document.getElementById("pushhour-row");
  if (!row) return;
  const msg = document.getElementById("pushhour-msg");
  const btns = Array.from(row.querySelectorAll("button"));
  const cur = (typeof getPushHour === "function") ? getPushHour() : 7;
  const sync = (h) => btns.forEach((b) => b.classList.toggle("on", Number(b.dataset.hour) === h));
  sync(cur);
  btns.forEach((b) => {
    b.addEventListener("click", async () => {
      const h = Number(b.dataset.hour);
      sync(h);
      if (msg) msg.textContent = "저장 중...";
      let r = { updated: false, hour: h };
      if (typeof setPushHour === "function") r = await setPushHour(h);
      if (msg) msg.textContent = r.updated
        ? `✅ 매일 오전 ${h}시에 받도록 변경됐어요.`
        : `오전 ${h}시로 설정했어요. 아래 '알림 받기'를 켜면 적용돼요.`;
    });
  });
}

// 저녁 알림(20시) 켜고 끄기 — 고르면 즉시 서버 반영(로그인돼 있을 때).
// ⚠️ setupPushHour 와 같은 꼴을 지킨다(sync → 저장 중 → 결과 문구).
function setupPushEvening() {
  const row = document.getElementById("pushevening-row");
  if (!row) return;
  const msg = document.getElementById("pushevening-msg");
  const btns = Array.from(row.querySelectorAll("button"));
  const cur = (typeof getPushEvening === "function") ? getPushEvening() : true;
  const sync = (on) => btns.forEach((b) => b.classList.toggle("on", (b.dataset.evening === "1") === on));
  sync(cur);
  btns.forEach((b) => {
    b.addEventListener("click", async () => {
      const on = b.dataset.evening === "1";
      sync(on);
      if (msg) msg.textContent = "저장 중...";
      let r = { updated: false, on };
      if (typeof setPushEvening === "function") r = await setPushEvening(on);
      if (msg) msg.textContent = r.updated
        ? (on ? "✅ 저녁 8시에도 보내 드릴게요." : "✅ 아침에만 보내 드릴게요.")
        : (on ? "저녁 8시에도 받도록 해 두었어요. 아래 '알림 받기'를 켜면 적용돼요."
              : "아침에만 받도록 해 두었어요. 아래 '알림 받기'를 켜면 적용돼요.");
    });
  });
}

// 글씨 크기(고령 성도 배려) 선택 UI — normal/lg/xl. 본문·버튼이 함께 커짐
function setupFontSize() {
  const row = document.getElementById("fontsize-row");
  if (!row) return;
  const btns = Array.from(row.querySelectorAll("button"));
  let cur = "normal";
  try { const s = localStorage.getItem("fontscale"); if (s === "lg" || s === "xl") cur = s; } catch (e) {}
  const sync = (v) => btns.forEach((b) => b.classList.toggle("on", b.dataset.fs === v));
  sync(cur);
  btns.forEach((b) => {
    b.addEventListener("click", () => {
      const v = b.dataset.fs;
      if (v === "normal") { document.documentElement.removeAttribute("data-fs"); try { localStorage.removeItem("fontscale"); } catch (e) {} }
      else { document.documentElement.setAttribute("data-fs", v); try { localStorage.setItem("fontscale", v); } catch (e) {} }
      sync(v);
    });
  });
}

// 말씀 글꼴(2026-10-14 친구 「글쓰기 폰트는 설정으로 빼고 기본 폰트는 고딕으로」) — 암송 · 도전 · 복습 화면의 말씀 · 빈칸 · 정답.
//   ns = 고딕(Noto Sans KR 500 · 기본) · gb = 바탕(고운바탕 — 10/14 전까지의 글꼴) · mj = 명조(나눔명조).
//   html[data-wf] 하나로 가른다(index.html 이 그리기 전에 붙인다 · CSS 는 style.css 「말씀 글꼴」). 이미 부르는 글꼴만 — 새 한글 글꼴은 첫 실행을 무겁게 한다.
const WRITE_FONT_KEY = "write-font";
function setupWriteFont() {
  const row = document.getElementById("wfont-row");
  if (!row) return;
  const btns = Array.from(row.querySelectorAll("button"));
  const cur = document.documentElement.getAttribute("data-wf") || "ns";
  const sync = (v) => btns.forEach((b) => b.classList.toggle("on", b.dataset.wf === v));
  sync(cur);
  btns.forEach((b) => b.addEventListener("click", () => {
    const v = b.dataset.wf;
    document.documentElement.setAttribute("data-wf", v);
    try { if (v === "ns") localStorage.removeItem(WRITE_FONT_KEY); else localStorage.setItem(WRITE_FONT_KEY, v); } catch (e) {}
    sync(v);
  }));
}

// 암송 입력 방법 — 쓰기 / 카드.
// 카드 모드 자체는 구절마다 꺼지는 것이 기본이지만(암송의 기본은 '쓰기'),
// 타자가 어려운 분은 구절마다 👆를 다시 눌러야 했다. 여기서 켜 두면 늘 카드로 시작한다.
function setupCardStart() {
  const row = document.getElementById("cardstart-row");
  if (!row) return;
  const btns = Array.from(row.querySelectorAll("button"));
  const sync = (on) => btns.forEach((b) => b.classList.toggle("on", (b.dataset.cs === "1") === on));
  sync(isCardStart());
  btns.forEach((b) => {
    b.addEventListener("click", () => {
      const on = b.dataset.cs === "1";
      setCardStart(on);
      setCardMode(on);   // 지금 켠 것이 다음 구절부터가 아니라 바로 먹히게
      sync(on);
    });
  });
}

// 첫 화면 아이콘 줄의 암송 입력 방법 전환 — 위 setupCardStart와 같은 상태
// (CARD_START_KEY)를 쓰지만, 아이콘 한 칸에 넣어야 해서 버튼 두 개가 아니라
// 하나를 눌러 상태가 넘어가는 모양으로 짰다. 쓰기(⌨️)면 눌러서 카드(👆)로,
// 카드면 눌러서 쓰기로.
function setupCardToggleIcon() {
  const btn = document.getElementById("toggle-card-input");
  if (!btn) return;
  const capLabel = document.getElementById("toggle-card-input-label");
  const paint = (on) => {
    btn.textContent = on ? "👆" : "⌨️";
    const label = on ? "지금 카드 — 눌러서 쓰기로" : "지금 쓰기 — 눌러서 카드로";
    btn.setAttribute("aria-label", label);
    btn.title = label;
    if (capLabel) capLabel.textContent = on ? "카드" : "쓰기"; // 아이콘 밑 상시 캡션도 같이
  };
  paint(isCardStart());
  btn.addEventListener("click", () => {
    const on = !isCardStart();
    setCardStart(on);
    setCardMode(on);   // 설정 화면과 마찬가지로 지금 구절부터 바로 먹힌다
    paint(on);
  });
}

// 첫 화면 아이콘 줄의 "도전에 구절 먼저 쓰기" 켬/끔 — "공유" 아이콘 자리를 대신한다
// (공유는 없앤 게 아니라 설정 화면에도 그대로 있다). 위 setupCardToggleIcon과 같은 모양:
// 한 칸에 아이콘 하나, 눌러서 상태를 뒤집는다.
function setupRefFirstToggle() {
  const btn = document.getElementById("toggle-ref-first");
  if (!btn) return;
  const capLabel = document.getElementById("toggle-ref-first-label");
  const paint = (on) => {
    btn.classList.toggle("icon-on", on);
    // 원 배경만 파랑/빨강으로 바뀌고 안의 이모지(🔖 등)는 그 자체 색을 그대로 가져
    // 원과 안 어울린다는 지적 — 아이콘 자체를 색이 있는 책 이모지로 바꿔 안팎이 같이 바뀌게 한다.
    btn.textContent = on ? "📘" : "📕";
    const label = on ? "도전에 구절 먼저 쓰기 켜짐 — 눌러서 끄기" : "도전에 구절 먼저 쓰기 꺼짐 — 눌러서 켜기";
    btn.setAttribute("aria-label", label);
    btn.title = label;
    if (capLabel) capLabel.textContent = "구절"; // 켬/끔은 아이콘 색으로만(icon-on) — 글자를 안 늘린다
  };
  paint(isChallengeRefFirst());
  btn.addEventListener("click", () => {
    const on = !isChallengeRefFirst();
    setChallengeRefFirst(on);
    paint(on);
  });
}

// 설정 화면 하단: 현재 실행 모드/알림 권한 상태 표시(설치 확인용)
function updateAppStatus() {
  const el = document.getElementById("app-status");
  if (!el) return;
  const standalone =
    (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
    window.navigator.standalone === true;
  const perm = (window.Notification && Notification.permission) || "default";
  const permTxt = perm === "granted" ? "허용됨" : perm === "denied" ? "거부됨" : "미설정";
  el.textContent = `실행 모드: ${standalone ? "📱 설치된 앱" : "🌐 브라우저"} · 알림 권한: ${permTxt}`;
}

// 구독 실시간 상태 진단(2026-08-29) — 플레이스토어(TWA) 설치본에서 「알림이
// 설정되었습니다」가 뜨고도 몇 초~몇 분 뒤 구독이 사라지는 신고가 있었다.
// 즉시 사라지는 경우는 enablePush()의 700ms 재확인이 잡아내지만, 더 늦게
// 사라지는 경우는 못 잡는다 — 화면을 계속 지켜봐야 언제 사라지는지 알 수 있는데
// 개발자는 그 폰을 볼 수 없으므로, 폰 화면 자체에 2초마다 갱신되는 상태를
// 띄워 성도님이 직접 캡처해서 보내주실 수 있게 한다. 설정 화면을 나가면 멈춘다.
function startPushLiveStatus() {
  const el = document.getElementById("push-live-status");
  if (!el || !("serviceWorker" in navigator)) return;
  const check = async () => {
    if (!document.getElementById("push-live-status")) return; // 화면이 이미 바뀜
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = reg && await reg.pushManager.getSubscription();
      const perm = (window.Notification && Notification.permission) || "default";
      const now = new Date().toLocaleTimeString("ko-KR", { hour12: false });
      const tail = sub ? sub.endpoint.slice(-8) : null;
      el.textContent = sub
        ? `🔎 ${now} · 구독 있음(…${tail}) · 권한:${perm}`
        : `🔎 ${now} · 구독 없음 · 권한:${perm}`;
    } catch (e) {
      el.textContent = `🔎 확인 중 오류: ${e && e.message ? e.message : e}`;
    }
  };
  check();
  window.__pushLiveTimer = setInterval(check, 2000);
}

// 화면 밝기(다크 모드) 선택 UI
function setupThemeSetting() {
  const row = document.getElementById("theme-row");
  if (!row) return;
  const btns = Array.from(row.querySelectorAll("button"));
  const sync = () => {
    const dark = document.documentElement.classList.contains("dark");
    btns.forEach((b) => b.classList.toggle("on", b.dataset.theme === (dark ? "dark" : "light")));
  };
  sync();
  btns.forEach((b) => {
    b.addEventListener("click", () => {
      const dark = b.dataset.theme === "dark";
      document.documentElement.classList.toggle("dark", dark);
      try { localStorage.setItem("theme", dark ? "dark" : "light"); } catch (e) {}
      sync();
    });
  });
}

// 듣기(TTS) 속도 선택 UI
function setupTtsRate() {
  const row = document.getElementById("tts-rate-row");
  if (!row) return;
  const cur = getSpeakRate();
  const btns = Array.from(row.querySelectorAll("button"));
  // 현재 값과 가장 가까운 버튼을 활성화
  let nearest = btns[1];
  let best = Infinity;
  btns.forEach((b) => {
    const d = Math.abs(parseFloat(b.dataset.rate) - cur);
    if (d < best) { best = d; nearest = b; }
  });
  btns.forEach((b) => b.classList.toggle("on", b === nearest));
  btns.forEach((b) => {
    b.addEventListener("click", () => {
      const r = parseFloat(b.dataset.rate);
      setSpeakRate(r);
      btns.forEach((x) => x.classList.toggle("on", x === b));
      stopSpeaking();
      speakText("주의 말씀은 내 발에 등이요 내 길에 빛이니이다");
    });
  });
  const prev = document.getElementById("tts-preview");
  if (prev) prev.addEventListener("click", () => {
    stopSpeaking();
    speakText("주의 말씀은 내 발에 등이요 내 길에 빛이니이다");
  });
}

// PWA '홈 화면에 추가' 버튼 로직 (설정 화면)
function setupInstallButton() {
  const installBtn = document.getElementById("install-btn");
  if (!installBtn) return;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isInStandaloneMode =
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone;

  if (isInStandaloneMode) {
    installBtn.hidden = true; // 이미 설치됨
  } else if (isIOS) {
    installBtn.addEventListener("click", () => {
      appAlert(
        "① 하단 공유 버튼(□↑)을 누르세요\n" +
        "② 목록에서 \"홈 화면에 추가\"를 선택하세요\n" +
        "③ 오른쪽 위 \"추가\"를 눌러 완료!",
        "📱 홈 화면에 추가하는 방법"
      );
    });
  } else if (window.__pwaInstallPrompt) {
    installBtn.addEventListener("click", async () => {
      window.__pwaInstallPrompt.prompt();
      const { outcome } = await window.__pwaInstallPrompt.userChoice;
      if (outcome === "accepted") {
        installBtn.hidden = true;
        window.__pwaInstallPrompt = null;
      }
    });
  } else {
    installBtn.addEventListener("click", () => {
      const ua = navigator.userAgent || "";
      if (/android/i.test(ua)) {
        appAlert(
          "① 브라우저 우측 상단 메뉴(⋮)를 누르세요\n" +
          "② \"홈 화면에 추가\"를 선택하세요\n" +
          "③ \"추가\"를 눌러 완료!",
          "📱 홈 화면에 추가하는 방법"
        );
      } else {
        appAlert(
          "• iOS Safari: 공유 버튼(□↑) → 홈 화면에 추가\n" +
          "• Android Chrome: 메뉴(⋮) → 홈 화면에 추가",
          "📱 홈 화면에 추가하는 방법"
        );
      }
    });
  }
}

// ------------------------------------------------------------
// 화면 2: 구절 목록
// ------------------------------------------------------------
// 구절별 암송 횟수(암송·도전·복습 전부) 캐시. { verse_no: n } — 서버 challenge_log 집계.
let verseCountCache = null;

// 첫 화면 '오늘 N회' 띠. 횟수(암송·도전·복습 전부, KST)에 따라 짧은 격려어가 달라진다.
let todayCountCache = null; // 오늘 활동 횟수(숫자) 또는 null(미로드)
let todayCountDay = null;   // 그 캐시가 속한 KST 날짜(YYYY-MM-DD) — 자정 넘김 판별용

function todayYmd() {
  const p = kstDateParts() || {};
  return [p.y, String(p.m).padStart(2, "0"), String(p.d).padStart(2, "0")].join("-");
}

function todayTier(n) {
  if (n <= 0)  return { word: "오늘 첫 말씀을 시작해요", emoji: "🌱", cls: "t0" };
  if (n < 5)   return { word: "좋은 출발",   emoji: "☀️", cls: "t1" };
  if (n < 10)  return { word: "꾸준해요",     emoji: "🌿", cls: "t2" };
  if (n < 20)  return { word: "열심이에요",   emoji: "🔥", cls: "t3" };
  if (n < 30)  return { word: "대단해요",     emoji: "✨", cls: "t4" };
  return { word: "말씀의 사람", emoji: "👑", cls: "t5" };
}

// 알약을 한 줄에 — 글씨를 12px 까지만 줄이고(폰마다 폭이 달라서) 그래도 넘치면 두 줄로 둔다(.fit1 을 떼면 꺾인다).
function fitTodayStrip(el) {
  el.classList.add("fit1");
  el.style.removeProperty("--ts-fs");
  const base = parseFloat(getComputedStyle(el.querySelector(".today-word") || el).fontSize) || 13.6;
  let fs = base;
  for (let i = 0; i < 20 && el.scrollWidth > el.clientWidth + 0.5 && fs > 12; i++) {
    fs -= 0.5;
    el.style.setProperty("--ts-fs", fs + "px");
  }
  if (el.scrollWidth > el.clientWidth + 0.5) { el.classList.remove("fit1"); el.style.removeProperty("--ts-fs"); }
}
window.addEventListener("resize", () => { const el = document.getElementById("today-strip"); if (el && el.querySelector(".today-done")) fitTodayStrip(el); });
function applyTodayStrip() {
  const el = document.getElementById("today-strip");
  if (!el || todayCountCache == null) return;
  const n = todayCountCache;
  const t = todayTier(n);
  el.className = "today-strip " + t.cls;
  // 오늘 회수에 따른 색은 **상자 전체**가 받는다 — 안의 줄만 물들이면 상자 안에
  // 또 상자가 있는 꼴이 된다(2026-09-02에 두 줄을 한 상자로 합치면서).
  const box = document.getElementById("user-info");
  if (box) box.className = "user-info " + t.cls;
  el.innerHTML = n > 0
    ? `<span class="today-count">오늘 <b>${n}회</b></span><span class="today-word">${t.word} ${t.emoji}</span>`
    : `<span class="today-word">${t.word} ${t.emoji}</span>`;
  // 마친 구절 수(「51구절 모두 마쳤어요」)를 같은 알약에(2026-12-23 친구 「오늘 8회 꾸준해요 줄에 같이」) — 격자일 때만 더한다(폭 300px 미만은 CSS 가 감춘다 — 단추 안 둘째 줄이 그대로라)
  if (window.HOME_DONE_LINE && document.querySelector(".summary-screen.ha-grid")) {
    el.insertAdjacentHTML("beforeend", `<span class="today-done">${window.HOME_DONE_LINE}</span>`);
    fitTodayStrip(el);
  }
}

// 활동(암송·도전·복습) 완료 시 즉시 +1. 서버 커밋을 기다리지 않아 '실시간'으로 느껴진다.
// 캐시 미로드/날짜 바뀜이면 건너뛰고 다음 mydays가 채운다.
function bumpTodayCount() {
  if (todayCountCache == null || todayCountDay !== todayYmd()) return;
  todayCountCache += 1;
  applyTodayStrip(); // 홈 화면이면 즉시 반영, 아니면 다음 renderSummary에서 보임
  bumpStampToday();   // 가을 말씀 동행 — 알약을 이 새 todayCountCache 로 다시 계산
}
// 저장 실패 시 낙관적 +1 되돌리기(과다 계상 방지)
function unbumpTodayCount() {
  if (todayCountCache == null || todayCountDay !== todayYmd()) return;
  todayCountCache = Math.max(0, todayCountCache - 1);
  applyTodayStrip();
  applyStampPill();   // 가을 말씀 동행 — 되돌린 수로 알약도 다시 계산(2026-10-03)
}

function loadTodayCount(u) {
  applyTodayStrip(); // 캐시 있으면 즉시(재방문 깜빡임 방지)
  if (!u || !u.user_id || !window.api || !api.mydays) return;
  const ymd = todayYmd();
  const callUid = u.user_id;   // 응답 때 로그인한 사람이 그대로인지 보려고(아래)
  api.mydays(u.user_id, ymd, ymd)
    .then((d) => {
      // ⚠️ 부른 뒤 로그인한 사람이 바뀌었으면(로그아웃·「로그인 정보변경」) 아무것도 쓰지 않고 버린다
      //   (refreshEventOpen 과 같은 가드 · 검토 2026-10-03) — 안 버리면 방금 비운 todayCountCache 를
      //   앞사람 값으로 다시 채우고, 같은 날이면 Math.max 때문에 다음 분 화면에 **그날 내내** 남는다.
      if (((loadUser() || {}).user_id || "") !== callUid) return;
      const serverVal = (d && d.days && Number(d.days[ymd])) || 0;
      if (todayCountDay === ymd && todayCountCache != null) {
        // 같은 날: 방금 낙관적 +1을 경합하던 mydays가 옛 값으로 되돌리지 않게 큰 값 유지
        todayCountCache = Math.max(todayCountCache, serverVal);
      } else {
        // 첫 로드 또는 자정 넘김 → 서버값으로 리셋
        todayCountCache = serverVal;
        todayCountDay = ymd;
      }
      applyTodayStrip();
      applyStampPill();   // 가을 말씀 동행 — 서버를 따라잡은 오늘 수로 알약도 다시(2026-10-03)
    })
    .catch(() => {});
}

// 카드 상태 배지에 " · N회" 병기. data-base(단계 텍스트) 기준이라 여러 번 호출해도 안전.
function applyVerseCounts() {
  if (!verseCountCache) return;
  document.querySelectorAll("#verse-list .verse-status[data-no]").forEach((el) => {
    const base = el.dataset.base || el.textContent;
    const tgt = el.querySelector(".vs-t") || el;   // A안은 점 · ✓ 옆 글 칸에만 쓴다(통째로 쓰면 점이 지워진다)
    // ⚠️ 「아직 안 함」 칩에는 횟수를 붙이지 않는다(2026-10-12 검토) — 횟수는 도전 등 모든 기록을 세는데,
    //    칩은 3단계 암송 진도만 본다. 「아직 안 함 · 5회」는 「안 했는데 다섯 번」으로 스스로 어긋났다.
    if (el.classList.contains("status-none")) { tgt.textContent = base; return; }
    const n = verseCountCache[el.dataset.no] || 0;
    tgt.textContent = n > 0 ? `${base} · ${n}회` : base;
  });
  // 성도님 이름 뒤 총 암송 횟수(모든 구절 합계)
  const totalEl = document.getElementById("nav-total");
  if (totalEl) {
    const total = Object.values(verseCountCache).reduce((a, b) => a + b, 0);
    totalEl.textContent = total > 0 ? ` · 총 ${total}회` : "";
  }
}

// 서버에서 구절별 횟수를 불러와 캐시에 담고 배지를 갱신(비동기, 실패해도 조용히 무시).
function loadVerseCounts(u) {
  if (!u || !u.user_id || !window.api || !api.verseCounts) return;
  api.verseCounts(u.user_id)
    .then((d) => { verseCountCache = d.counts || {}; applyVerseCounts(); })
    .catch(() => {});
}

// ── 말씀 목록 A안(2026-10-14 친구 「1안 — 카드 그대로 · A 옷」 · 샘플 자료/design/2026-10-14-list-sample · 스위치 MEMO_LAYOUT) ─────
//   카드 구조(본문 두 줄 — 10/12 시안 B) · 클래스 · 연결은 그대로, 안의 그림만 A 꼴로: 상태 = 점 셋(마친 단계만큼 채움) + 글 · 다 마침은 ✓ 동그라미 ·
//   마음에 둠 = 왕관 선 아이콘 + 글 · 🔊 = 선 아이콘 · 듣기 줄 「▶ 듣기」(약 N분 뺌 — 앨범 A 와 같다) · 거르기 칸은 「쓰기 | 카드」 같은 꼴.
//   주제별 성경암송 구절 목록(js/navi.js nvCard)도 같은 함수를 쓴다.
//   ⚠️ 상태 글은 .vs-t 칸에 — applyVerseCounts 가 「· N회」를 그 칸에만 쓴다(칩 전체 textContent 를 쓰면 점 · ✓ 가 지워진다).
function vlAOn() { return memoVariant() === "a"; }
function vlStatusInner(stage, text) {
  if (!vlAOn()) return text;
  const mark = stage >= 3 ? haSvg("checkc", "vs-ic")
    : `<span class="vs-dots" aria-hidden="true">${[1, 2, 3].map((k) => `<i${k <= stage ? ' class="on"' : ""}></i>`).join("")}</span>`;
  return mark + `<span class="vs-t">${text}</span>`;
}
function vlHeartHtml() {
  return vlAOn() ? `<span class="heart-ribbon">${haSvg("crown", "vs-ic")}<span>마음에 둠</span></span>` : `<span class="heart-ribbon">👑 마음에 둠</span>`;
}
function vlListenInner() { return vlAOn() ? haSvg("speaker", "vs-spk") : "🔊"; }
const VL_PLAY_SVG = `<svg class="vs-play" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M7 4v16l13-8z"/></svg>`;

function renderVerseList() {
  scAgentReturnNo = null;   // 목록으로 왔으면 💬 에이전트 답으로 돌아갈 길은 끝(scAgentBackTo)
  const u = loadUser();
  const appEl = document.getElementById("app");
  const vlA = vlAOn() ? " vl-a" : "";   // 말씀 목록 A안(위 주석)
  // 보기 거르기 — 전체 · 진행 · 마침 · 마음에 둠 · 안 함(2026-10-12 · 시안 B · VL_FILTERS).
  //   ⚠️ 칸에 수를 달지 않는다 — 첫 화면에서 전체 수를 뺀 것(같은 날 친구 ②안)과 같은 까닭이다.
  //      「안 함 39」는 새로 오신 분께 다시 「아직 한참」으로 읽힌다.
  const tabsHtml = `<div class="vl-tabs${vlA}" role="tablist" aria-label="말씀 목록 보기">${VL_FILTERS.map((f) =>
    `<button type="button" role="tab" class="vl-tab${verseListFilter === f.k ? " on" : ""}" data-f="${f.k}" aria-selected="${verseListFilter === f.k}">${f.short ? `<span class="vt-long">${f.label}</span><span class="vt-short">${f.short}</span>` : f.label}</button>`).join("")}</div>`;

  appEl.innerHTML = `
    ${verses.length ? `<div class="rank-filter album-play vl-play${vlA}" id="vl-play">
      <button id="vl-play-go" class="ab-go"></button>
    </div>` : ""}
    ${verses.length ? tabsHtml : ""}
    <div id="verse-list" class="verse-grid${vlA}"></div>
    <button class="home-fab" id="to-summary" aria-label="첫 화면으로">${homeFabLabel(u, true)}</button>
  `;

  window.scrollTo(0, 0); // 이전 화면의 스크롤 위치가 남지 않도록 — 화면에 처음 들어올 때만(칸을 바꿀 땐 안 튄다)
  document.getElementById("to-summary").addEventListener("click", () => { albumPlayStop(); renderSummary(); });
  // 화면에 보이는 순서(최신 구절부터)가 곧 재생 순서다 — 앨범과 같은 규칙(「보이는 것 = 듣는 것」).
  //   칸을 고르면 그 칸의 말씀만 이어 듣는다(drawVerseCards 가 _vlShown 을 채우고 단추 이름을 「이 칸 듣기」로).
  //   ⚠️ 2026-10-12 검토 — 처음엔 칸과 상관없이 41구절을 다 읽어, 거른 칸에서는 화면에 없는 구절을 읽는 동안
  //      짚어 주는 카드도 따라 내려가는 것도 없었다.
  //   여기서는 3분요약을 넣지 않는다. 말씀 목록은 '말씀을 훑는' 화면이기 때문.
  const vlGo = document.getElementById("vl-play-go");
  if (vlGo) vlGo.addEventListener("click", () => albumPlayStart(verseItemsFor(_vlShown)));
  appEl.querySelectorAll(".vl-tab").forEach((b) => b.addEventListener("click", () => {
    if (verseListFilter === b.dataset.f) return;
    verseListFilter = b.dataset.f;
    appEl.querySelectorAll(".vl-tab").forEach((t) => {
      const on = t === b;
      t.classList.toggle("on", on);
      t.setAttribute("aria-selected", String(on));
    });
    // ⚠️ 화면 전체를 다시 그리지 않는다(2026-10-12 검토) — 그랬더니 맨 위로 튀고, 누른 칸의 초점이 빠지고,
    //    칸마다 서버에 횟수(verseCounts)를 다시 물었다. 카드만 다시 그린다.
    drawVerseCards();
  }));
  drawVerseCards();
  loadVerseCounts(u);   // 서버에서 최신 횟수 갱신(화면에 들어올 때 한 번)
}

// 지금 목록에 보이는 구절(최신부터) — 「▶️ 듣기」가 이 차례 그대로 읽는다.
let _vlShown = [];
function drawVerseCards() {
  const listEl = document.getElementById("verse-list");
  if (!listEl) return;
  listEl.innerHTML = "";
  const weeklyInfo = getWeeklyVerseInfo();
  const weeklyNo = weeklyInfo && weeklyInfo.verse ? weeklyInfo.verse.no : null;
  const weeklyBadge = weeklyInfo ? (vlAOn() && weeklyInfo.label === "이번주 말씀" ? "이번 주" : weeklyInfo.label) : "이번 주";

  const heartMap = loadHearted();

  const shown = [...verses].reverse()
    .filter((v) => verseListFilter === "all" || vlKind(getPassedStage(v.no), !!heartMap[v.no]) === verseListFilter);
  _vlShown = shown;
  // 듣기 단추 — 「전체」면 「전체 듣기」, 칸을 고르면 「이 칸 듣기」(그 칸 말씀만 · 시간도 그만큼). 들을 말씀이 없으면 숨긴다.
  const playRow = document.getElementById("vl-play");
  const playGo = document.getElementById("vl-play-go");
  if (playRow && playGo) {
    playRow.hidden = !shown.length;
    const dur = albumDurText(verseItemsFor(shown));
    if (vlAOn()) {   // A안 — 앨범 A 의 「▶ 듣기」와 같은 꼴 · 「약 N분」은 뺀다(친구 2026-10-13 앨범)
      playGo.innerHTML = VL_PLAY_SVG + (verseListFilter === "all" ? "듣기" : "이 칸 듣기");
      playGo.setAttribute("aria-label", verseListFilter === "all" ? "말씀 이어 듣기" : "이 칸 말씀 이어 듣기");
    } else playGo.innerHTML = `▶️ ${verseListFilter === "all" ? "전체 듣기" : "이 칸 듣기"}${dur ? ` <span class="ab-dur">${dur}</span>` : ""}`;
  }
  if (!shown.length && verses.length) {
    // 「마침」이 빈 까닭이 「아직 없음」인지 「모두 마음에 둠으로 옮겨 감」인지 가른다 — 둘을 한 말로 뭉개면 거짓이 된다.
    const key = verseListFilter === "done" && verses.some((v) => heartMap[v.no] && getPassedStage(v.no) >= 3) ? "doneAllHeart" : verseListFilter;
    listEl.innerHTML = `<p class="vl-empty">${VL_EMPTY[key] || ""}</p>`;
  }

  shown.forEach((v) => {
    const passed = getPassedStage(v.no);
    const status = STATUS_LABEL[passed];
    const isWeekly = v.no === weeklyNo;
    const isHeart = !!heartMap[v.no];
    const ref = verseRefFull(v);
    // 절 범위(「16-18절」)의 하이픈에서 줄이 꺾이지 않게 — 크롬은 하이픈 뒤를 줄바꿈 자리로 써서
    //   「데살로니가전서 5장 16-」 / 「18절」로 나뉘었다(「16절」로 잘못 읽힘 · 2026-10-12 검토). 하이픈 뒤에 WORD JOINER.
    const refShow = ref.replace(/(\d)-(\d)/g, "$1-\u2060$2");
    // 마음에 둔 구절은 본문 대신 첫 낱말 힌트(담당자가 넣은 「주의 OOO O」) — 어느 칸에서나(2026-10-12 친구).
    //   다 외운 말씀이니 목록에서 떠올려 보게 한다. 힌트가 비었거나 영어 모드면(힌트는 한국어다)
    //   담당자 꼴 그대로 본문에서 만든다(vlAutoHint).
    //   ⚠️ 처음엔 앨범 「첫 글자만」(firstCharHint)으로 만들었더니 본문 전체가 「지○○ 그 행○ 일○ …」로 길게 나와
    //      다른 구절과 꼴이 달랐다(친구 제보 — 힌트가 빈 39·41번).
    const text = verseText(v) || "";
    // 가림 글자는 큰 O 하나로 맞춘다 — 담당자 힌트 가운데 「주께서 ㅇㅇㅇ ㅇㅇㅇ」(28)·「무슨 ㅇㅇ ㅇㅇㅇ」(29)처럼
    //   한글 「ㅇ」을 쓴 것이 섞여 있었다(2026-10-12 친구). DB 글은 그대로 두고 보일 때만 바꾼다 — 앞으로 「ㅇ」·「o」·「○」로 넣어도 같다.
    const adminHint = String(v.hintText || "").trim().replace(/[ㅇo○〇◯]/g, "O");
    const body = isHeart ? ((!isEnMode(v) && adminHint) || vlAutoHint(text)) : text;

    const card = document.createElement("div");
    card.className = `verse-card vl-card ${status.cls}${isWeekly ? " weekly-verse" : ""}${isHeart ? " hearted-verse" : ""}`;
    card.dataset.no = v.no;   // 재생 중인 카드를 짚기 위해
    // 시안 B(2026-10-12 친구 결정) — 구절 이름을 풀어 쓰고(「살전 5:16-18」 → 「데살로니가전서 5장 16-18절」)
    //   본문을 두 줄까지 보인다. 새로 오신 분이 「어떤 말씀인지」 바로 알게.
    //   담당자가 넣는 「힌트」(주의 OOO O)는 마음에 둔 구절에만 본문 대신 나온다(위 body).
    //   ⚠️ 전에는 한 줄에 번호·이름(nowrap)·힌트·상태·🔊 를 늘어놓아 좁은 폰·큰 글씨·긴 이름에서 🔊 와 상태가
    //      카드 밖으로 밀려났다. 이제 이름·본문이 줄을 바꾸고 상태는 아래 줄이라 넘치지 않는다.
    //   ⚠️ 번호·이름 줄은 글처럼 흐른다(.vl-top 은 블록 · 띄어쓰기 없이 붙여 그린다) — flex 로 두면 이름이 길 때
    //      번호만 윗줄에 혼자 남았다(2026-10-12 검토).
    //   클래스 이름 .verse-card · .verse-ref · .verse-status[data-no] 는 그대로 — applyVerseCounts(「· N회」)와
    //   albumPlayFocus(재생 중 .playing)가 이 이름으로 찾는다.
    card.innerHTML = `
      <div class="vl-main">
        <div class="vl-top">${isWeekly ? `<span class="weekly-list-badge vl-week">${weeklyBadge}</span>` : ""}<span class="vl-no">${v.no}</span><span class="verse-ref">${refShow}</span></div>
        <div class="vl-text${isHeart ? " vl-hint" : ""}">${body}</div>
        <div class="vl-state">
          <span class="verse-status ${status.cls}" data-no="${v.no}" data-base="${status.text}">${vlStatusInner(passed, status.text)}</span>
          ${isHeart ? vlHeartHtml() : ""}
        </div>
      </div>
      <button class="card-listen" aria-label="${ref} 듣기" title="듣기">${vlListenInner()}</button>
    `;
    card.addEventListener("click", () => { albumPlayStop(); startTest(v); });
    // 듣기 버튼: 카드 클릭(테스트 시작)으로 번지지 않게 막고 본문을 읽어준다.
    // 빠르게 N번 클릭하면 N번 반복해서 읽어준다(2번 클릭 → 2번 듣기).
    const listenBtn = card.querySelector(".card-listen");
    let clickCount = 0;
    let clickTimer = null;
    listenBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      clickCount++;
      if (clickTimer) clearTimeout(clickTimer);
      clickTimer = setTimeout(() => {
        speakText(verseSpokenText(v), null, clickCount, verseTtsLang(v));
        clickCount = 0;
      }, 350); // 350ms 안에 연속 클릭한 횟수만큼 반복
    });
    listEl.appendChild(card);
  });

  applyVerseCounts();   // 캐시가 있으면 즉시 반영(재방문 · 칸 바꿈 때 깜빡임 없음)
  // 듣는 중에 칸을 바꿨으면 읽고 있는 카드 표시를 되살린다(스크롤은 하지 않는다 — 보던 자리를 지킨다).
  if (albumPlayer) {
    const it = albumPlayer.items[albumPlayer.i];
    const c = it && listEl.querySelector('.verse-card[data-no="' + it.no + '"]');
    if (c) c.classList.add("playing");
  }
}

// 📜 핵심 암송 — 본문 목록
function renderPassageList() {
  const u = loadUser();
  const appEl = document.getElementById("app");
  const backLabel = homeFabLabel(u, true);
  const pgA = vlAOn();   // A — 말씀 목록 A 카드 + 맨 위 제목(아래 pgCardA)
  appEl.innerHTML = `
    ${pgA ? `<h2 class="pga-title">${haSvg("scroll", "pga-tic")}<span>내 안에 거하는 말씀</span></h2>` : ""}
    <div id="pg-list" class="pg-list${pgA ? " verse-grid vl-a pga-list" : ""}"><div class="pg-empty">불러오는 중…</div></div>
    <button class="home-fab" id="pg-back" aria-label="첫 화면으로">${backLabel}</button>
  `;
  window.scrollTo(0, 0); // 이전 화면의 스크롤 위치가 남지 않도록
  document.getElementById("pg-back").addEventListener("click", renderSummary);
  if (u) { applyVerseCounts(); loadVerseCounts(u); } // 뒤로 버튼의 '· 총 N회'를 일반 목록과 동일하게 채움
  const listEl = document.getElementById("pg-list");
  // 서버 진도를 먼저 병합해 어느 기기에서 열어도 같은 진도가 보이게 한다
  Promise.all([loadPassages(), pullPassageProgress()]).then(([passages]) => {
    if (!passages.length) { listEl.innerHTML = `<div class="pg-empty">아직 등록된 본문이 없어요.</div>`; return; }
    listEl.innerHTML = "";
    passages.forEach((p) => {
      const total = passageChunks(p).length;
      const done = passageDone(p.id).length;
      const complete = passageCompleted(p.id);
      const status = complete ? `<span class="pg-badge done">완료</span>`
        : done > 0 ? `<span class="pg-badge prog">${done}/${total}</span>`
        : `<span class="pg-badge">${total}마디</span>`;
      const card = pgA ? pgCardA(p) : document.createElement("div");
      if (!pgA) {
        card.className = `pg-card${complete ? " complete" : ""}`;
        card.innerHTML = `
        ${complete ? `<div class="card-badges"><div class="heart-ribbon">👑 마음에 둠</div></div>` : ""}
        <div class="pg-card-main">
          <span class="pg-card-title">${p.title}</span>${p.ref ? ` <span class="pg-card-ref">${p.ref}</span>` : ""}
        </div>
        ${status}
        <button class="card-listen" aria-label="${p.title} 듣기" title="듣기">🔊</button>`;
      }
      card.addEventListener("click", () => startPassage(p));
      // 듣기: 카드 클릭(암송 시작)으로 번지지 않게 막고 본문 전체를 읽어준다(연속 클릭 N번 → N번 반복).
      const listenBtn = card.querySelector(".card-listen");
      let clickCount = 0, clickTimer = null;
      listenBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        clickCount++;
        if (clickTimer) clearTimeout(clickTimer);
        clickTimer = setTimeout(() => {
          speakText(`${p.title}. ${passageChunks(p).join(" ")}`, null, clickCount, "ko-KR");
          clickCount = 0;
        }, 350);
      });
      listEl.appendChild(card);
    });
  });
}

// 📜 내 안에 거하는 말씀 A안(2026-10-14 친구 「네」 — 말씀 목록 · 암송 A 와 같은 꼴 · 스위치는 암송과 같이 MEMO_LAYOUT · 한 기기 ?memo=old).
//   목록은 말씀 목록 A 카드(.verse-card.vl-card) — 이름 · 성경 위치 · 첫 마디 한 줄 · 마디마다 점 하나(10마디 넘으면 글만) · 다 마치면 ✓ + 마음에 둠.
//   마디 · 전체 화면은 옛 화면을 그린 뒤 암송 A 부품(mm-head · 단계 칸 · 도구 칸 · mm-checks)으로 옮겨 담는다(applyPassageA).
//   ⚠️ 외우는 방식(빈칸 비율 · 마음에 둠을 눌러야 다음 마디 · 기록)과 단추 id · 연결은 그대로다.
//   ⚠️ 머리 줄은 주간 암송처럼 화면 위에 고정하지 않는다(위 구절 띠가 없다 · 마디가 짧다) — mmPlaceHead 가 .pg-a 를 건너뛴다.
function pgCardA(p) {
  const chunks = passageChunks(p), total = chunks.length;
  const doneArr = passageDone(p.id), done = doneArr.length, comp = passageCompleted(p.id);
  const dots = total <= 10 ? `<span class="vs-dots" aria-hidden="true">${chunks.map((_, k) => `<i${doneArr.includes(k) ? ' class="on"' : ""}></i>`).join("")}</span>` : "";
  const st = comp ? haSvg("checkc", "vs-ic") + `<span class="vs-t">다 마침</span>`
    : dots + `<span class="vs-t">${done ? `${done}/${total}마디` : `아직 안 함 · ${total}마디`}</span>`;
  const card = document.createElement("div");
  card.className = "verse-card vl-card pg-card-a";
  card.innerHTML = `
    <div class="vl-main">
      <div class="vl-top"><span class="verse-ref">${boardEsc(p.title || "")}</span>${p.ref ? ` <span class="pga-ref">${boardEsc(p.ref)}</span>` : ""}</div>
      <div class="vl-text">${boardEsc(chunks[0] || "")}</div>
      <div class="vl-state"><span class="verse-status${comp ? " status-done" : done ? " status-s1" : ""}">${st}</span>${comp ? vlHeartHtml() : ""}</div>
    </div>
    <button class="card-listen" aria-label="${boardEsc(p.title || "")} 듣기" title="듣기">${vlListenInner()}</button>`;
  return card;
}
// stage 1~3 = 마디 화면 · 0 = 전체 이어서
function applyPassageA(p, idx, total, stage) {
  if (!vlAOn()) return;
  const scr = document.querySelector("#app .test-screen");
  const card = scr && scr.querySelector(".test-card");
  const hd = card && card.querySelector(".pg-hd");
  if (!hd) return;
  scr.dataset.memo = "a";
  scr.classList.add("memo-a", "pg-a");
  const head = document.createElement("div");
  head.className = "mm-head";
  const tt = document.createElement("div");
  tt.className = "pga-tt";
  tt.innerHTML = `<b>${boardEsc(p.title || "")}</b><span>${p.ref ? haSvg("book", "pga-bk") + boardEsc(p.ref) + " · " : ""}${stage ? `${idx + 1}/${total}마디` : `전체 ${total}마디`}</span>`;
  head.appendChild(tt);
  const back = hd.querySelector(".back-btn");
  if (back) { back.classList.add("mm-back"); back.innerHTML = mmSvg("back") + "<span>목록으로</span>"; head.appendChild(back); }
  hd.replaceWith(head);
  const steps = document.createElement("div");
  steps.className = "mm-steps";
  if (stage) {
    const note = stage === 3 ? "전체 암송 · 이 마디를 전부 채워요" : MM_NOTE.a[stage];
    steps.innerHTML = `<div class="mm-seg3">${[1, 2, 3].map((k) =>
      `<span class="${k === stage ? "cur" : k < stage ? "past" : ""}">${k < stage ? mmSvg("check") : ""}${k}단계</span>`).join("")}</div><div class="mm-note">${note}</div>`;
  } else {
    const hint = card.querySelector(".pg-final-hint");   // 「처음부터 끝까지 이어서 외워보세요!」
    steps.innerHTML = `<div class="mm-note">${hint ? boardEsc(hint.textContent) : ""}</div>`;
    if (hint) hint.remove();
  }
  head.after(steps);
  const btnRow = card.querySelector(".btn-row");
  if (btnRow) { btnRow.classList.add("mm-tools"); steps.after(btnRow); }
  mmTool(document.getElementById("show-answer-btn"), "eye", "보기");
  mmTool(document.getElementById("listen-answer-btn"), "speaker", "듣기");
  mmTool(document.getElementById("voice-toggle"), "mic", "말하기");
  const heart = card.querySelector(".heart-check");
  if (heart) {
    const box = document.createElement("div");
    box.className = "mm-checks";
    heart.before(box);
    box.appendChild(heart);
  }
  const redo = document.getElementById("pg-redo") || document.getElementById("pg-final-restart");
  if (redo) {
    redo.classList.add("pga-redo");
    redo.removeAttribute("style");
    redo.innerHTML = haSvg("replay", "pga-ic") + `<span>${stage ? "이 마디 다시 암송" : "처음 마디부터 다시"}</span>`;
  }
  mmTightBlanks(scr);
}
function applyPassageDoneA() {
  if (!vlAOn()) return;
  const c = document.querySelector("#app .cd-card");
  if (!c) return;
  c.classList.add("cd-a", "pga-done");
  const em = c.querySelector(".cd-emoji");
  if (em) em.innerHTML = `<span class="cd-a-ic">${haSvg("crown", "mm-ic")}</span>`;
  const sub = c.querySelector(".cd-sub");
  if (sub) sub.textContent = sub.textContent.replace(/\s*🙌\s*$/u, "");
  const list = document.getElementById("pg-done-list");
  if (list) list.innerHTML = "<span>다른 본문 보기</span>" + haSvg("chev", "pga-ic");
  const re = document.getElementById("pg-done-restart");
  if (re) re.innerHTML = haSvg("replay", "pga-ic") + "<span>처음 마디부터 다시</span>";
}

// 암송 마디 = 관리자가 입력한 '한 줄'. 관리자가 한 번에 외울 분량을 줄 단위로 직접 정한다.
// (빈 줄은 건너뛴다. 같은 입력→같은 마디로 결정적)
function passageChunks(p) {
  return (p.lines || []).map((s) => String(s || "").trim()).filter(Boolean);
}

// 마디 도우미 — 쉬운 풀이·기억법·영어. 구절 암송 화면(fillVerseHelp)과 같은 탭 UI.
// 서버가 마디당 1회 생성 후 캐시하므로 첫 탭만 잠깐 기다리고, 이후엔 즉시 열린다.
const passageHelpMem = {}; // 같은 세션 안에서 재조회 방지
function mountPassageHelpTabs(cacheKey, load) {
  const el = document.getElementById("help-slot");
  if (!el) return;
  const items = [
    { k: "easy", label: "💡 풀이" },
    { k: "tip",  label: "🧠 기억법" },
    { k: "en",   label: "🌐 영어" },
  ];
  el.innerHTML = `
    <div class="help-tabs">
      ${items.map((i) => `<button class="help-btn" data-k="${i.k}">${i.label}</button>`).join("")}
    </div>
    <div class="help-body" id="help-body" hidden></div>`;
  const body = document.getElementById("help-body");
  el.querySelectorAll(".help-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const wasOn = btn.classList.contains("on");
      el.querySelectorAll(".help-btn").forEach((b) => b.classList.remove("on"));
      if (wasOn) { body.hidden = true; return; }
      btn.classList.add("on");
      let d = passageHelpMem[cacheKey];
      if (!d) {
        body.textContent = "✨ 도우미를 준비하고 있어요… 잠시만요";
        body.hidden = false;
        try { d = await load(); } catch { d = null; }
        if (!d) {
          if (btn.classList.contains("on")) body.textContent = "도우미를 불러오지 못했어요. 잠시 후 다시 눌러주세요.";
          return;
        }
        passageHelpMem[cacheKey] = d;
      }
      if (!btn.classList.contains("on")) return; // 기다리는 사이 다른 탭으로 갔으면 그쪽이 그린다
      body.textContent = d[btn.dataset.k] || "";
      body.hidden = false;
    });
  });
}
// 마디 화면: 그 마디 하나의 도우미
function fillPassageHelp(p, idx) {
  mountPassageHelpTabs(`${p.id}:${idx}`, async () => {
    const d = await api.passageHelp(p.id, idx);
    return d && d.ok ? { easy: d.easy, tip: d.tip, en: d.en } : null;
  });
}
// 전체 이어서 화면: 모든 마디의 도우미를 합쳐서(쉬운 풀이·기억법은 마디 번호 붙여, 영어는 줄로 이어)
function fillPassageFinalHelp(p) {
  mountPassageHelpTabs(`${p.id}:all`, async () => {
    const d = await api.passageHelpAll(p.id);
    if (!d || !d.ok || !Array.isArray(d.items)) return null;
    const num = (k) => d.items.map((x, i) => x && x[k] ? `${i + 1}. ${x[k]}` : null).filter(Boolean).join("\n\n");
    const easy = num("easy"), tip = num("tip");
    const en = d.items.map((x) => x && x.en ? x.en : null).filter(Boolean).join("\n");
    if (!easy && !tip && !en) return null;
    return { easy, tip, en };
  });
}

// 📜 본문 시작 — 첫 미완성 마디부터 자동 진행(카드 탭 한 번이면 끝까지 이어짐)
function startPassage(p) {
  const chunks = passageChunks(p);
  const done = passageDone(p.id);
  const nextIdx = chunks.findIndex((_, i) => !done.includes(i));
  if (nextIdx === -1) renderPassageFinal(p);  // 모든 마디 완료 → 전체 이어서(복습)
  else renderPassageChunk(p, nextIdx);
}

// 📜 마디 하나 암송 — 일반 구절처럼 단계별 빈칸(1단계 25% → 2단계 65% → 3단계 100%).
// 3단계를 마치면 '👑 마음에 둠'을 직접 체크해야 다음 마디로 넘어간다(음성 통과는 3단계로 바로 점프).
function renderPassageChunk(p, idx, stage, heartReady) {
  stopSpeaking();
  stage = stage || 1;
  const appEl = document.getElementById("app");
  const chunks = passageChunks(p);
  const total = chunks.length;
  const text = chunks[idx] || "";
  const tokens = text.trim().split(/\s+/);
  const blankRatio = stage === 1 ? 0.25 : stage === 2 ? 0.65 : 1.0;
  const blankFlags = pickBlankIndices(tokens, blankRatio);
  const blanks = [];
  const wordsHtml = tokens.map((word, i) => {
    if (blankFlags[i]) {
      const bi = blanks.length; blanks.push(word);
      return `<input class="word-input" data-blank="${bi}" data-answer="${word}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" style="width:${Array.from(word).length + 1}em" />`;
    }
    return `<span class="word-fixed">${word}</span>`;
  }).join(" ");
  const answerHtml = tokens.map((word, i) =>
    blankFlags[i] ? `<strong class="ans-word">${word}</strong>` : word
  ).join(" ");
  // 3단계에만: '이 마디를 마음에 두었나이다' 체크. 다 채우기 전엔 비활성(음성 통과 시 heartReady로 바로 활성).
  const heartHtml = stage === 3 ? `
        <label class="heart-check${heartReady ? "" : " locked"}" id="pg-heart-label">
          <span class="heart-row1">
            <input type="checkbox" id="pg-heart-check"${heartReady ? "" : " disabled"} />
            <span class="heart-text">이 마디를 마음에 두었나이다</span>
          </span>
          <span class="heart-hint" id="pg-heart-hint"${heartReady ? " hidden" : ""}>암송을 마치면 체크할 수 있어요</span>
          <span class="heart-desc">이 마디를 <b>외웠다</b>는 뜻이에요. 체크하면 다음 마디로 넘어가요.</span>
        </label>` : "";
  // setupChallengeTyping/setupVoice가 기대하는 verse 유사 객체(영어 아님 → isEnMode=false)
  const chunkVerse = { no: p.id * 1000 + idx, text, refShort: p.title };
  appEl.innerHTML = `
    <div class="test-screen">
      <div class="test-card">
        <div class="btn-row">
          <button class="answer-btn" id="show-answer-btn">보기</button>
          <button class="answer-btn" id="listen-answer-btn" aria-label="정답 음성으로 듣기">🔊 듣기</button>
          <button class="voice-btn" id="voice-toggle">🎤 암송</button>
        </div>
        <div class="pg-hd">
          <div class="pg-hd-top">
            <div class="test-stage">${idx + 1}/${total}마디 · ${stage}단계</div>
            <button class="back-btn" id="pg-line-back">← 목록으로</button>
          </div>
          <div class="pg-hd-title">
            <span class="test-ref">${p.title}</span>
            ${p.ref ? `<span class="pg-hd-scr">📖 ${p.ref}</span>` : ""}
          </div>
        </div>
        <div class="test-sentence">${wordsHtml}</div>
        <div class="challenge-remain" id="ch-remain"></div>
        <div id="result-area"></div>
        <div id="answer-panel" class="answer-panel" hidden>
          <div class="answer-title">정답</div>
          <div class="answer-text">${answerHtml}</div>
          <button class="back-to-test-btn" id="back-to-test-btn">돌아가서 계속하기</button>
        </div>
        <div id="help-slot" class="help-slot"></div>
        ${heartHtml}
        ${stage === 3 ? `<button class="summary-help pg-redo-btn" id="pg-redo">↻ 다시 암송</button>` : ""}
        <div id="voice-panel" class="voice-panel" hidden>
          <div class="voice-status" id="voice-status">🎙️ 듣고 있어요… <b>‘암송 종료’</b>를 누를 때까지 계속 들어요</div>
          <div class="voice-live" id="voice-live"></div>
        </div>
        <div id="voice-result" class="voice-result"></div>
      </div>
    </div>`;
  document.getElementById("pg-line-back").addEventListener("click", () => { stopSpeaking(); renderPassageList(); });
  { const b = document.getElementById("pg-redo"); if (b) b.addEventListener("click", () => { stopSpeaking(); renderPassageChunk(p, idx, 3); }); }
  fillPassageHelp(p, idx); // 마디 도우미 — 쉬운 풀이·기억법·영어(참고)
  setupAnswerToggle();
  const listenBtn = document.getElementById("listen-answer-btn");
  listenBtn.addEventListener("click", () => {
    if (window.speechSynthesis && window.speechSynthesis.speaking) { stopSpeaking(); listenBtn.textContent = "🔊 듣기"; return; }
    listenBtn.textContent = "⏹ 정지";
    speakText(text, () => { listenBtn.textContent = "🔊 듣기"; }, 1, "ko-KR");
  });
  let moved = false;
  let completionMode = heartReady ? "voice" : "typing"; // 마음에 둠을 통계에 기록할 때 쓸 완료 방식
  const enablePassageHeart = () => {
    const chk = document.getElementById("pg-heart-check");
    if (!chk) return;
    chk.disabled = false;
    const lbl = document.getElementById("pg-heart-label"); if (lbl) lbl.classList.remove("locked");
    const hint = document.getElementById("pg-heart-hint"); if (hint) hint.hidden = true;
    if (lbl && lbl.scrollIntoView) lbl.scrollIntoView({ block: "center", behavior: "smooth" });
  };
  const goNextChunk = () => {
    markLineDone(p.id, idx);
    stopSpeaking();
    const nextIdx = chunks.findIndex((_, i) => !passageDone(p.id).includes(i));
    setTimeout(() => {
      if (nextIdx === -1) renderPassageFinal(p);  // 모든 마디 마음에 둠 → 전체 이어서
      else renderPassageChunk(p, nextIdx, 1);       // 다음 마디는 1단계부터
    }, 450);
  };
  const onDone = (mode) => {
    // 모든 단계 통과를 각각 통계(암송)에 1회씩 반영 — 중복 진행 가드 뒤에서 기록
    if (mode === "typing") {
      if (stage < 3) { if (moved) return; moved = true; logPassageActivity("typing"); stopSpeaking(); setTimeout(() => renderPassageChunk(p, idx, stage + 1), 400); return; }
      completionMode = "typing"; logPassageActivity("typing"); enablePassageHeart(); return; // 3단계 다 채움 → '마음에 둠' 체크 활성화(자동 진행 안 함)
    }
    // 음성: 마디를 통째로 외운 것 → 3단계 화면에서 '마음에 둠' 바로 활성화
    completionMode = "voice";
    if (stage < 3) { if (moved) return; moved = true; logPassageActivity("voice"); stopSpeaking(); setTimeout(() => renderPassageChunk(p, idx, 3, true), 400); return; }
    logPassageActivity("voice");
    enablePassageHeart();
  };
  const heartChk = document.getElementById("pg-heart-check");
  if (heartChk) heartChk.addEventListener("change", () => {
    if (!heartChk.checked || moved) return; moved = true;
    const lbl = document.getElementById("pg-heart-label"); if (lbl) lbl.classList.add("on");
    goNextChunk(); // 활동 기록은 단계 통과 시점(onDone)에 이미 반영됨 — 여기서 또 세지 않는다
  });
  setupChallengeTyping(chunkVerse, onDone);
  setupVoice(chunkVerse, 3, onDone);
  applyPassageA(p, idx, total, stage);
}

// 📜 전체 이어서 암송 — 모든 절을 이어붙여 100% 빈칸. 통과 시 완료 배지.
function renderPassageFinal(p) {
  stopSpeaking();
  const appEl = document.getElementById("app");
  const lines = p.lines || [];
  // 절별로 한 줄씩, 각 줄의 단어를 빈칸 input으로. 절 경계는 <div class="pg-final-line">로 구분.
  let blankIdx = 0;
  const linesHtml = lines.map((line) => {
    const inputs = line.trim().split(/\s+/).map((word) =>
      `<input class="word-input" data-answer="${word}" data-blank="${blankIdx++}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" style="width:${Array.from(word).length + 1}em" />`
    ).join(" ");
    return `<div class="pg-final-line">${inputs}</div>`;
  }).join("");
  const fullText = lines.join(" ");
  const fullVerse = { no: p.id * 1000, text: fullText, refShort: p.title };
  const answerHtml = lines.map((line) =>
    `<div class="pg-final-line">${line.trim().split(/\s+/).map((w) => `<strong class="ans-word">${w}</strong>`).join(" ")}</div>`
  ).join("");
  appEl.innerHTML = `
    <div class="test-screen">
      <div class="test-card">
        <div class="btn-row">
          <button class="answer-btn" id="show-answer-btn">보기</button>
          <button class="answer-btn" id="listen-answer-btn" aria-label="정답 음성으로 듣기">🔊 듣기</button>
          <button class="voice-btn" id="voice-toggle">🎤 암송</button>
        </div>
        <div class="pg-hd">
          <div class="pg-hd-top">
            <div class="test-stage challenge-badge">🔥 전체</div>
            <button class="back-btn" id="pg-final-back">← 목록으로</button>
          </div>
          <div class="pg-hd-title">
            <span class="test-ref">${p.title}</span>
            ${p.ref ? `<span class="pg-hd-scr">📖 ${p.ref}</span>` : ""}
          </div>
        </div>
        <div class="pg-final-hint">처음부터 끝까지 이어서 외워보세요!</div>
        <div class="test-sentence pg-final-sentence">${linesHtml}</div>
        <div class="challenge-remain" id="ch-remain"></div>
        <div id="result-area"></div>
        <div id="answer-panel" class="answer-panel" hidden>
          <div class="answer-title">정답</div>
          <div class="answer-text pg-final-sentence">${answerHtml}</div>
          <button class="back-to-test-btn" id="back-to-test-btn">돌아가서 계속하기</button>
        </div>
        <div id="help-slot" class="help-slot"></div>
        <label class="heart-check locked" id="pg-final-heart-label">
          <span class="heart-row1">
            <input type="checkbox" id="pg-final-heart-check" disabled />
            <span class="heart-text">이 말씀을 내 마음에 두었나이다</span>
          </span>
          <span class="heart-hint" id="pg-final-heart-hint">전체를 이어서 외우면 체크할 수 있어요</span>
          <span class="heart-desc">처음부터 끝까지 <b>완전히 외웠다</b>는 뜻이에요. 체크하면 '외운 말씀' 배지가 달려요.</span>
        </label>
        <button class="summary-help" id="pg-final-restart" style="margin-top:8px;">↺ 처음으로</button>
        <div id="voice-panel" class="voice-panel" hidden>
          <div class="voice-status" id="voice-status">🎙️ 듣고 있어요… <b>‘암송 종료’</b>를 누를 때까지 계속 들어요</div>
          <div class="voice-live" id="voice-live"></div>
        </div>
        <div id="voice-result" class="voice-result"></div>
      </div>
    </div>`;
  document.getElementById("pg-final-back").addEventListener("click", () => { stopSpeaking(); renderPassageList(); });
  fillPassageFinalHelp(p); // 전체 도우미 — 모든 마디의 쉬운 풀이·기억법·영어 합본
  setupAnswerToggle();
  const listenBtn = document.getElementById("listen-answer-btn");
  listenBtn.addEventListener("click", () => {
    if (window.speechSynthesis && window.speechSynthesis.speaking) { stopSpeaking(); listenBtn.textContent = "🔊 듣기"; return; }
    listenBtn.textContent = "⏹ 정지";
    speakText(fullText, () => { listenBtn.textContent = "🔊 듣기"; }, 1, "ko-KR");
  });
  let finished = false;
  let finalMode = "typing"; // 완주를 통계에 기록할 때 쓸 완료 방식
  const enableFinalHeart = () => {
    const chk = document.getElementById("pg-final-heart-check"); if (!chk) return;
    chk.disabled = false;
    const lbl = document.getElementById("pg-final-heart-label"); if (lbl) lbl.classList.remove("locked");
    const hint = document.getElementById("pg-final-heart-hint"); if (hint) hint.hidden = true;
    if (lbl && lbl.scrollIntoView) lbl.scrollIntoView({ block: "center", behavior: "smooth" });
  };
  // 전체 통과 → 통계(암송) 1회 반영 + '마음에 둠' 활성화(자동 완주 안 함)
  const onDone = (mode) => { finalMode = mode === "voice" ? "voice" : "typing"; logPassageActivity(finalMode); stopSpeaking(); enableFinalHeart(); };
  const heartChk = document.getElementById("pg-final-heart-check");
  if (heartChk) heartChk.addEventListener("change", () => {
    if (!heartChk.checked || finished) return; finished = true;
    const lbl = document.getElementById("pg-final-heart-label"); if (lbl) lbl.classList.add("on");
    markPassageCompleted(p.id); stopSpeaking(); renderPassageDone(p); // 활동 기록은 통과 시점(onDone)에 반영됨
  });
  const restartBtn = document.getElementById("pg-final-restart");
  if (restartBtn) restartBtn.addEventListener("click", async () => {
    if (!(await appConfirm("이 본문의 진행(마음에 둠·완주)을 지우고 처음 마디부터 다시 시작할까요?\n기록 통계에는 영향이 없어요.", { title: "↺ 처음부터 다시", okText: "다시 시작" }))) return;
    resetPassageProgress(p.id); stopSpeaking(); renderPassageChunk(p, 0, 1);
  });
  setupChallengeTyping(fullVerse, onDone);
  setupVoice(fullVerse, 3, onDone);
  applyPassageA(p, 0, passageChunks(p).length, 0);
}

// 📜 완료 축하
function renderPassageDone(p) {
  const appEl = document.getElementById("app");
  appEl.innerHTML = `
    <div class="summary-screen">
      <div class="summary-card cd-card">
        <div class="cd-emoji">👑</div>
        <div class="cd-title">${p.title} 완주!</div>
        <div class="cd-sub">전체를 이어서 외웠어요. 정말 잘하셨어요! 🙌</div>
        <div class="cd-count">'외운 말씀' 배지가 달렸어요.</div>
        <button class="summary-go" id="pg-done-list">다른 본문 보기</button>
        <button class="summary-help" id="pg-done-restart">↺ 처음으로</button>
      </div>
    </div>`;
  document.getElementById("pg-done-list").addEventListener("click", renderPassageList);
  document.getElementById("pg-done-restart").addEventListener("click", async () => {
    if (!(await appConfirm("이 본문의 진행(마음에 둠·완주)을 지우고 처음 마디부터 다시 시작할까요?\n기록 통계에는 영향이 없어요.", { title: "↺ 처음부터 다시", okText: "다시 시작" }))) return;
    resetPassageProgress(p.id); renderPassageChunk(p, 0, 1);
  });
  applyPassageDoneA();
}

// ------------------------------------------------------------
// 화면 3: 테스트 (익명 버전과 동일)
// ------------------------------------------------------------
// 도전 화면은 언제나 3단계(전체 빈칸)다. 힌트를 보고 맞힌 뒤 '다시 암송'도 같은
// 3단계로 열어야 '힌트 보고 맞혔는데 1단계가 나온다'는 어긋남이 없다.
// startTest를 쓰지 않는 이유: 그쪽은 이미 3단계를 마친 구절을 1단계부터 다시 돌린다.
//
// '다시 암송'은 도전에서 잠깐 빠져나온 샛길이다. 돌아오는 길이 없으면
//   · 반복해서 쓰기가 켜져 있을 때 같은 구절이 끝없이 되풀이되고
//   · 꺼져 있어도 이전/다시/다음에 멈춰 도전이 영영 이어지지 않는다.
// 그래서 '자동으로 계속 도전하기' 중에 들어왔다면 마치고 도전으로 돌려보낸다.
let relearnBackToChallenge = false;

function startRelearn(verse) {
  setCardMode(isCardStart());
  relearnBackToChallenge = isAutoChallenge();
  renderTestScreen(verse, 3);
}

// ── 첫 구절 이정표 ──────────────────────────────────────────
// 끝이 어디인지 모르는 일은 그만두기 쉽다. 실제로 3회 이하에서 멈춘 분이 42명이었는데,
// 3회는 한 구절을 마치는 데 필요한 최소 횟수다 — 한 구절도 못 끝내고 떠나셨다는 뜻이다.
// 그래서 '세 걸음 중 몇 걸음째'와 '마치면 무엇이 일어나는지'를 보여 준다.
// 한 구절이라도 3단계까지 마치면 사라진다 — 이미 아는 분께 표지판은 방해다.
function doneVerseCount() {
  try { return verses.filter((v) => getPassedStage(v.no) >= 3).length; } catch (e) { return 1; }
}
function isFirstJourney() { return doneVerseCount() === 0; }
function stepDots(stage) {
  return ` <span class="step-dots">` +
    [1, 2, 3].map((n) => `<i class="step-dot${n <= stage ? " on" : ""}"></i>`).join("") + `</span>`;
}
const STEP_CHEER = { 1: "잘하셨어요! 두 걸음 남았어요", 2: "거의 다 왔어요! 한 걸음 남았어요" };
// 첫 완주 축하 — 지금은 3단계를 마쳐도 버튼만 바뀌어 무엇이 끝났는지 모른 채 지나간다.
const FIRST_DONE_HTML = `
  <div class="first-done">
    <div class="fd-title">🎉 첫 말씀을 마음에 새기셨어요!</div>
    <div class="fd-line">📖 <b>말씀 앨범</b>에 담겼어요</div>
  </div>`;

// 단계를 마쳤을 때 뜨는 메시지 박스.
// 그전에는 마지막 빈칸을 채우면 문장 '아래' result-area에 작은 단추가 생겼다 —
// 긴 구절에 큰 글씨면 화면 밖이고, 키보드가 올라와 있으면 확실히 안 보인다.
// 다 외우고도 끝난 줄 모르고 앉아 계셨다는 뜻이다. 가운데 뜨는 창이면 놓칠 수 없다.
//   · Enter·스페이스 = 기본 단추(1·2단계는 '다음 단계', 3단계는 '다음 말씀')
//   · Escape·바깥 탭 = 그냥 닫기 — 뒤 화면이 그대로라 마음에 둠·말씀 나누기를 계속 쓸 수 있다
//   · 3단계에는 '마음에 둠'을 창 안에 둔다. 밖에 두면 Enter 한 번에 지나쳐 버린다.
const PUSH_ASK_ON = true;   // 🔔 다 외운 창의 알림 권유 — false 로 한 줄 되돌림(js/push.js canAskPush)
function showStageDoneModal(verse, stage, wasFirst) {
  const idx = verses.findIndex((v) => v.no === verse.no);
  // ⚠️ 번호순 +1 이 아니라 **아직 안 외운 것 중 가장 최근**을 고른다.
  //    이번 주 말씀은 목록의 **맨 마지막**이라(verses 는 no 오름차순, 주간 구절은 최대 no)
  //    번호순으로 찾으면 언제나 다음이 없어, 첫 구절을 막 마친 분이 「↺ 처음 말씀으로」를 보고
  //    9개월 전 구절로 돌아갔다. 2026-09-23 실측 — 하루만 쓰고 떠난 82명은 첫날 1.38구절,
  //    5일 이상 쓴 분은 4.73구절. 완주는 둘 다 하지만(구절당 기록 3.1 vs 3.7) 갈 곳이 없었다.
  //    38(이번 주) → 37(지난주) → 36 … 시간을 거슬러 오르므로 설교 기억과도 이어진다.
  //    ⚠️ **다 외우셨으면 예전처럼 번호순 다음**으로 간다. 이걸 빼먹고 곧장 first 갈래로 보냈더니
  //    38구절을 다 외우신 분이 1번을 마치고 「↺ 처음 말씀으로」= **같은 1번**에 갇혔다(2026-09-25 제보).
  //    번호순 다음마저 없을 때(맨 끝)만 아래 first 갈래(「↺ 처음 말씀으로」)가 받는다.
  //    설계 docs/superpowers/specs/2026-09-23-first-day-next-verse-design.md · 시험 tests/stage-done.py ⑧
  const unlearned = verses
    .filter((v) => v.no !== verse.no && getPassedStage(v.no) < 3)
    .reduce((best, v) => (!best || v.no > best.no ? v : best), null);
  const next = unlearned || ((idx >= 0 && idx < verses.length - 1) ? verses[idx + 1] : null);
  const head = stage < 3
    ? `<div class="cheer-icon">✅</div>
       <div class="cheer-ref">${stage}단계 완료!</div>
       ${wasFirst && STEP_CHEER[stage] ? `<div class="cheer-msg">${STEP_CHEER[stage]}</div>` : ""}`
    : `<div class="cheer-icon">🎉</div>
       <div class="cheer-ref">다 외우셨어요!</div>
       ${wasFirst ? FIRST_DONE_HTML : ""}`;
  // 마지막 말씀이면 다음이 없다. 그때 '목록으로'를 쓰면 아래 단추와 똑같은 것이 둘이 된다 —
  // 처음 말씀으로 돌려보내 한 바퀴를 잇는다.
  const first = (!next && idx >= 0 && verses.length > 1) ? verses[0] : null;
  const mainLabel = stage < 3 ? `${stage + 1}단계로 계속하기`
    // 첫 구절을 막 마친 분께는 「37구절 중 다음」이 아니라 「한 구절 더」로 들리게 한다.
    // ⚠️ 남은 개수를 보여주지 않는다 — 적체를 벽으로 만들지 않는다.
    : next ? (wasFirst ? "이어서 한 구절 더 ▶" : "다음 말씀 ▶")
    : (first ? "↺ 처음 말씀으로" : "목록으로");

  // 도전에는 이 앱의 '함께'가 모여 있다(순위·응원·어려운 도전). 그런데 4명 중 3명이
  // 한 번도 들어와 보지 않았다 — 2026-08-25 기준 오늘 33명 중 8명(24%)뿐.
  // 첫 화면에 큰 단추가 있는데도 안 누르신다. 그래서 '막 한 구절을 다 외운 그 순간',
  // 가장 자신 있을 때 권한다. 흐름을 끊지 않는 자리다.
  //   · 마친 구절이 3개는 되어야 한다(도전거리가 있어야 한다)
  //   · 오늘 이미 도전하셨으면 권하지 않는다(매일 하시는 분께는 잔소리다)
  const doneN = doneVerseCount();
  const invite = stage >= 3 && doneN >= 3 && todayChallengeCount() === 0;

  // 🔔 다 외운 뒤 「다음」을 누르면 알림 안내 창을 한 번 띄운다(2026-12-22) — 문 PUSH_ASK_ON=false 면 옛 모습.
  //   이미 켰거나 알림이 안 되는 창이면 canAskPush 가 거른다(js/push.js).
  const askPush = PUSH_ASK_ON && stage >= 3 && typeof canAskPush === "function" && canAskPush();
  const wrap = document.createElement("div");
  wrap.className = "cheer-overlay stage-done";
  wrap.innerHTML = `
    <div class="cheer-card" role="dialog" aria-modal="true">
      ${head}
      ${stage >= 3 ? heartCheckHtml(verse, "-m") : ""}
      <button class="cheer-ok" id="sd-main">${mainLabel}</button>
      ${invite ? `<button class="sd-challenge" id="sd-challenge">🔥 외운 ${doneN}구절로 도전해 보기
        <span>외운 구절이 하나씩 무작위로 나와요</span></button>` : ""}
      <div class="sd-sub">
        <button class="sd-btn" id="sd-again">${stage < 3 ? "이 단계 다시" : "다시 암송"}</button>
        <button class="sd-btn" id="sd-list">목록으로</button>
      </div>
    </div>`;
  applyStageDoneA(wrap, stage);   // A안 옷(MEMO_LAYOUT) — 창 · 단추 연결은 그대로
  document.body.appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add("show"));

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    document.removeEventListener("keydown", onKey, true);
    wrap.classList.remove("show");
    setTimeout(() => wrap.remove(), 250);
  };
  // ⚠️ fn()은 close()와 같은 동기 흐름(탭 이벤트 안)에서 바로 불러야 한다. setTimeout으로
  // 미루면 다음 화면의 inputs[0].focus()가 사용자 탭과 끊어져, 사파리가 자판을 자동으로
  // 안 띄운다("한 단계 끝내고 다음 단계 넘어갈 때만" 재현됨, 2026-09-18 실기기 확인 —
  // 크롬은 더 관대해 문제없이 보였다). 오버레이가 반투명(rgba(...,.45))이라 뒤 화면이
  // 지연 없이 바뀌어도 티가 안 난다.
  const go = (fn) => { close(); if (fn) fn(); };
  const mainFn = stage < 3
    ? () => renderTestScreen(verse, stage + 1)
    : next ? () => startTest(next)
    : first ? () => startTest(first)
    : renderVerseList;
  // 🔔 완료 창을 먼저 닫고 안내 창을 띄운다 — 창이 열린 채 다른 창이 뜨면 이 창의 Enter 가로채기가 둘 다 닫아 버린다(위 ⚠️). 끝나면 가려던 곳으로.
  const main = askPush ? () => go(async () => {
    notePushAsk(true);
    let ok = false;
    try { ok = await enablePush(); } catch (e) {}
    if (!ok) notePushAsk(false);   // 「나중에」·거절 — 14일 쉰다
    mainFn();
  }) : () => go(mainFn);
  const onKey = (e) => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (e.key !== "Enter" && e.key !== " ") return;
    // 체크박스에 손이 가 있으면 그 체크를 먼저 존중한다(스페이스로 켜고 끄는 중일 수 있다)
    const ae = document.activeElement;
    if (ae && ae.type === "checkbox") return;
    e.preventDefault();
    e.stopPropagation();
    main();
  };
  document.addEventListener("keydown", onKey, true);

  const mainBtn = document.getElementById("sd-main");
  mainBtn.addEventListener("click", main);
  document.getElementById("sd-again").addEventListener("click",
    () => go(() => renderTestScreen(verse, stage < 3 ? stage : 3)));
  document.getElementById("sd-list").addEventListener("click", () => go(renderVerseList));
  const chBtn = document.getElementById("sd-challenge");
  if (chBtn) chBtn.addEventListener("click", () => go(startChallenge));
  wrap.addEventListener("click", (e) => { if (e.target === wrap) close(); });
  setupHeartCheck(verse, "-m", true);
  const focus = () => { try { mainBtn.focus({ preventScroll: true }); } catch (e) { mainBtn.focus(); } };
  focus();
  setTimeout(focus, 80);   // 키보드가 내려가며 초점을 뺏길 수 있어 한 번 더
}

function startTest(verse) {
  setCardMode(isCardStart()); // 기본은 '쓰기' — 설정에서 「카드로 시작」을 켜 두신 분만 카드로
  relearnBackToChallenge = false;
  const passed = getPassedStage(verse.no);   // 지금 고른 언어의 단계
  // 마음에 둔 구절은 곧바로 3단계(전체 빈칸)로 — 체크 해제도 여기서 바로 가능.
  // 단, 그 언어로 3단계를 마쳤을 때만. 한글로 마음에 두었어도 영어는 처음부터 한다.
  if (isHearted(verse.no) && passed >= 3) return renderTestScreen(verse, 3);
  const startStage = passed >= 3 ? 1 : passed + 1;
  renderTestScreen(verse, startStage);
}

// ------------------------------------------------------------
// 설교 요약(말씀 아카이브 연동, 읽기 전용) — 암송 화면 설교 연결에서 참조
//   getSermons 1회 로드 → memVerseNo로 이번 구절과 매칭. 요약이 있는 구절만 버튼 노출.
// ------------------------------------------------------------
let sermonsCache = null; // [{ memVerseNo, scripture, summary, title, ... }]

async function loadSermons() {
  if (sermonsCache) return sermonsCache;
  if (!window.api || !api.getSermons) return [];
  try {
    const d = await api.getSermons();
    sermonsCache = (d && d.sermons) || [];
  } catch { sermonsCache = []; }
  return sermonsCache;
}
// 이번 구절(no)에 대응하는 설교 중 요약이 있는 것
function findSermonForVerse(no, sermons) {
  return (sermons || []).find((s) => s.memVerseNo === no && s.summary);
}

// 암송 화면 설교 배너 옆 '설교 요약 보기' 버튼을 비동기로 채운다(있을 때만).
// onBack 생략 시 renderTestScreen(verse, stage)로 복귀(기존 동작) — 복습/도전 화면은 자기 화면으로 돌아오게 onBack을 넘긴다.
function fillSermonSummaryBtn(verse, stage, onBack) {
  const slot = document.getElementById("sermon-summary-slot");
  if (!slot) return;
  loadSermons().then((sermons) => {
    const s = findSermonForVerse(verse.no, sermons);
    if (!s || !document.getElementById("sermon-summary-slot")) return;
    slot.innerHTML = `<button class="sc-btn sc-summary" id="sermon-summary-btn">📄 요약보기</button>`;
    document.getElementById("sermon-summary-btn")
      .addEventListener("click", () =>
        renderSermonSummary(verse, s, onBack || (() => renderTestScreen(verse, stage)), "← 암송으로"));
  });
}

// 설교 연결 배너 — 주제(제목) + [영상보기][요약보기]. 요약 버튼은 fillSermonSummaryBtn이 있을 때만 채운다.
function sermonConnectHtml(verse) {
  return `
    <div class="sermon-connect">
      ${verse.sermonTitle ? `<div class="sc-topic"><span class="sc-topic-label">📖 설교</span><span class="sc-topic-title">${verse.sermonTitle}</span></div>` : ""}
      <div class="sc-buttons">
        ${verse.url
          ? `<a class="sc-btn sc-watch" href="${verse.url}" target="_blank" rel="noopener">▶️ 영상보기</a>`
          : `<span class="sc-btn sc-soon">⏳ 영상 준비 중</span>`}
        <span id="sermon-summary-slot"></span>
      </div>
    </div>`;
}

// "내 마음에 두었나이다" 체크 블록 — 완전 암송 표시(👑 금배지). 3단계(=전체 빈칸) 화면에서만 의미가 있다.
// sfx: 같은 체크박스를 화면과 메시지 박스 두 곳에 둘 때 id가 부딪히지 않게 하는 꼬리표.
function heartCheckHtml(verse, sfx) {
  const s = sfx || "";
  const heartOn = isHearted(verse.no);
  return `
        <label class="heart-check${heartOn ? " on" : ""}" id="heart-label${s}">
          <span class="heart-row1">
            <input type="checkbox" id="heart-check${s}" ${heartOn ? "checked" : ""} />
            <span class="heart-text">이 말씀을 내 마음에 두었나이다</span>
          </span>
          <span class="heart-desc">이 말씀을 <b>완전히 암송했다</b>는 뜻이에요. 체크하면 목록에 👑 금배지가 달리고, 다음부터 바로 3단계로 시작해요.</span>
        </label>`;
}
// heartCheckHtml로 그려진 체크박스에 토글 동작을 연결(공통 로직)
function setupHeartCheck(verse, sfx, silent) {
  const s = sfx || "";
  const heartInput = document.getElementById("heart-check" + s);
  if (!heartInput) return;
  heartInput.addEventListener("change", () => {
    setHearted(verse.no, heartInput.checked);
    const lab = document.getElementById("heart-label" + s);
    if (lab) lab.classList.toggle("on", heartInput.checked);
    // 화면과 메시지 박스에 같은 체크박스가 둘 있을 수 있다 — 한쪽을 누르면 다른 쪽도 따라간다.
    const os = s ? "" : "-m";
    const other = document.getElementById("heart-check" + os);
    if (other && other.checked !== heartInput.checked) {
      other.checked = heartInput.checked;
      const ol = document.getElementById("heart-label" + os);
      if (ol) ol.classList.toggle("on", heartInput.checked);
    }
    // ⚠️ 메시지 박스 안에서는 축하창을 겹쳐 띄우지 않는다(silent).
    //    창이 두 겹이 되면 둘 다 캡처 단계에서 키를 들어서, Enter 한 번에 둘 다 닫히고
    //    뜻하지 않게 다음 구절로 넘어간다.
    if (heartInput.checked && !silent) showHeartCheer(verse);
  });
}

// 말씀 연상 그림 — 구절 번호 → 그림 설명(= alt 텍스트).
//   키가 있으면 img/verse/<번호>.webp 가 있다는 뜻이라 파일 목록을 따로 두지 않는다.
//   값은 화면 낭독기가 읽고, 그림을 못 불러올 때 대신 보인다. 그래서 프롬프트가 아니라
//   실제로 그려진 그림을 보고 적는다(30번은 '덮어 둔 편지'를 시켰지만 빈 편지지가 나왔다).
//   그림을 새로 넣으면 여기 한 줄을 더한다. 화풍·프롬프트는 img/verse/prompts.md.
const VERSE_IMG = {
  1: "밤 돌계단 위, 몇 걸음만 비추는 작은 등불",
  2: "언덕 위 홀로 선 올리브나무",
  3: "나무 받침대에 펼쳐진 빈 두루마리",
  4: "사막 위로 솟아오른 구름기둥, 은은히 빛나는 밑동",
  5: "풀밭에서 홀로 떨어져 선 흰 백합",
  6: "열린 감옥 문 옆에 놓인 열쇠",
  7: "나무 탁자 위에 펼쳐진 짙은 보라색 옷감",
  8: "구름 바다 위로 솟은 산봉우리",
  9: "사막 바위 사이로 먼 산을 향해 난 좁은 길",
  10: "나무 탁자 위에 놓인 매끈한 동전 하나",
  11: "언덕 위 바위에 기대어 선 목자의 지팡이",
  12: "바람에 흔들려도 꺼지지 않는 촛불",
  13: "문가에 홀로 선 어린 나귀와 느슨히 묶인 밧줄",
  14: "굴려 열린 무덤 입구의 둥근 돌",
  15: "포도나무에 묵직하게 매달린 포도송이",
  16: "달빛 아래 땅에 꽂힌 창과 물병",
  17: "시냇가에 뿌리를 드러내고 굳건히 선 나무",
  18: "건축 부지에 가지런히 쌓인 다듬은 돌과 목재",
  19: "꽃 핀 나뭇가지 둥지에 놓인 알 하나",
  20: "마른 강바닥 한가운데 흔들림 없이 놓인 돌",
  21: "작은 그릇에서 피어오르는 향 연기",
  22: "고요한 물 위로 겹겹이 퍼져 나가는 물결",
  23: "새벽 항구에 정박한 배의 돛대와 접힌 돛",
  24: "커튼이 흔들리며 빛이 스며드는 열린 창문",
  25: "무성한 정원 속, 금빛 열매가 달린 나무",
  26: "돌 선반 위 열린 나무 상자, 안에서 새어 나오는 금빛",
  27: "새벽 물가에 널어 말리는 빈 그물",
  28: "새벽 하늘을 거울처럼 비추는 잔잔한 호수",
  29: "작은 화단 옆에 놓인 낡은 장갑과 원예 도구",
  30: "펼쳐진 빈 편지지와 그 옆에 김이 오르는 찻잔 둘",
  31: "가느다란 나뭇가지에 앉은 참새 한 마리",
  32: "겉껍질이 갈라져 속의 붉은 씨가 드러난 석류 한 알",
  33: "새벽 호숫가에 놓인 빈 나무 의자",
  34: "새벽빛이 든 들길이 언덕 너머로 곧게 이어진 풍경",
  35: "다림줄에 매달려 고요히 멈춘 추와 발치에 놓인 주춧돌",
  36: "바람 부는 언덕 위, 마른 풀 사이로 우뚝 선 바위기둥과 그 너머 펼쳐진 골짜기",
  37: "화분에서 막 돋아난 새싹과 그 옆에 놓인 낡은 양철 물뿌리개",
  38: "한 줄기에서 갈라져 한쪽은 푸른 잎이 무성하고 한쪽은 잎 없이 마른 큰 나무",
  39: "잘 익은 무화과가 가득 담긴 소박한 바구니",
};

// 짝 그림(다른 화풍 보기) — 이 표에 없는 번호는 대표 그림 한 장만 뜬다.
// 2026-08-28에 1번만으로 시작(수채·먹선 외에 구아슈·색연필도 시험), 이후 대부분 채움.
const VERSE_IMG_MORE = {
  1: [
    { file: "1b", alt: "구아슈·색연필 화풍 — 어두운 숲 돌계단 아래, 등불이 놓인 넓은 장면" },
    { file: "1c", alt: "구아슈·색연필 화풍 — 유리 등피가 있는 기름등이 돌길을 밝히는 가까운 장면" },
  ],
  3: [
    { file: "3b", alt: "구아슈·색연필 화풍 — 나무 탁자 위에 펼쳐진 빈 두루마리" },
    { file: "3c", alt: "구아슈·색연필 화풍 — 끈으로 묶어 만 두루마리" },
  ],
  2: [
    { file: "2b", alt: "구아슈·색연필 화풍 — 노을 진 언덕 위 올리브나무, 멀리 펼쳐진 들판" },
    { file: "2c", alt: "구아슈·색연필 화풍 — 올리브나무를 가까이서 본 장면, 뒤로 물든 들판" },
  ],
  4: [
    { file: "4c", alt: "구아슈·색연필 화풍 — 노을 든 하늘 아래 사막 위로 솟은 구름기둥" },
    { file: "4b", alt: "구아슈·색연필 화풍 — 노을 진 사막 위로 솟은 구름기둥" },
  ],
  5: [
    { file: "5b", alt: "구아슈·색연필 화풍 — 마른 풀밭 사이 홀로 핀 백합" },
    { file: "5c", alt: "구아슈·색연필 화풍 — 하늘을 배경으로 곧게 선 백합" },
  ],
  6: [
    { file: "6b", alt: "구아슈·색연필 화풍 — 빗장 열린 감옥 문과 바닥에 놓인 열쇠" },
    { file: "6c", alt: "구아슈·색연필 화풍 — 열린 문 안쪽 깊숙이까지 보이는 장면" },
  ],
  7: [
    { file: "7b", alt: "구아슈·색연필 화풍 — 창가 나무 탁자에 펼쳐진 보라색 옷감" },
    { file: "7c", alt: "구아슈·색연필 화풍 — 나무 탁자에 펼쳐 늘어뜨린 보라색 옷감" },
  ],
  8: [
    { file: "8b", alt: "구아슈·색연필 화풍 — 구름 바다 위에 홀로 솟은 산봉우리, 넓은 장면" },
    { file: "8c", alt: "구아슈·색연필 화풍 — 노을 속 산봉우리를 가까이서 본 장면" },
  ],
  9: [
    { file: "9b", alt: "구아슈·색연필 화풍 — 바위 사이로 먼 산까지 이어진 낮의 사막 길" },
    { file: "9c", alt: "구아슈·색연필 화풍 — 해가 떠 있는 하늘 아래 굽이진 사막 길" },
  ],
  10: [
    { file: "10b", alt: "구아슈·색연필 화풍 — 나무 탁자 위 매끈한 동전" },
    { file: "10c", alt: "구아슈·색연필 화풍 — 나무 탁자 위에 놓인 매끈한 동전" },
  ],
  11: [
    { file: "11b", alt: "구아슈·색연필 화풍 — 바위에 기댄 지팡이와 내려다보이는 골짜기" },
    { file: "11c", alt: "구아슈·색연필 화풍 — 바위에 기댄 지팡이와 내려다보이는 골짜기" },
  ],
  12: [
    { file: "12c", alt: "구아슈·색연필 화풍 — 어둠 속에서 녹아내리는 촛불" },
    { file: "12b", alt: "구아슈·색연필 화풍 — 어둠 속에서 녹아내리며 타는 촛불" },
  ],
  13: [
    { file: "13c", alt: "구아슈·색연필 화풍 — 문가에 선 어린 나귀를 가까이서 본 장면" },
    { file: "13b", alt: "구아슈·색연필 화풍 — 나무 울타리 옆에 선 어린 나귀와 감긴 밧줄" },
  ],
  14: [
    { file: "14b", alt: "구아슈·색연필 화풍 — 열린 무덤 입구를 조금 떨어져서 본 장면" },
    { file: "14c", alt: "구아슈·색연필 화풍 — 무덤 입구를 가까이서 본 장면, 어둠 속으로 빛이 스밈" },
  ],
  15: [
    { file: "15b", alt: "구아슈·색연필 화풍 — 잎이 무성한 포도나무에 매달린 포도송이" },
    { file: "15c", alt: "구아슈·색연필 화풍 — 포도송이를 가까이서 본 장면" },
  ],
  16: [
    { file: "16b", alt: "구아슈·색연필 화풍 — 달빛 아래 천막이 보이는 진영, 창과 물병" },
    { file: "16c", alt: "구아슈·색연필 화풍 — 달빛 아래 땅에 꽂힌 창과 물병" },
  ],
  17: [
    { file: "17b", alt: "구아슈·색연필 화풍 — 잎이 무성한 나무와 굽이치는 시냇물" },
    { file: "17c", alt: "구아슈·색연필 화풍 — 잎이 진 나무의 뿌리와 시냇물을 가까이서 본 장면" },
  ],
  18: [
    { file: "18b", alt: "구아슈·색연필 화풍 — 숲 앞에 쌓인 돌과 목재, 낮의 장면" },
    { file: "18c", alt: "구아슈·색연필 화풍 — 나무숲을 배경으로 쌓인 돌과 목재" },
  ],
  19: [
    { file: "19b", alt: "구아슈·색연필 화풍 — 꽃 핀 가지에 놓인 둥지, 넓은 장면" },
    { file: "19c", alt: "구아슈·색연필 화풍 — 알을 품은 둥지를 가까이서 본 장면" },
  ],
  20: [
    { file: "20b", alt: "구아슈·색연필 화풍 — 소용돌이 무늬 진흙 바닥에 놓인 돌" },
    { file: "20c", alt: "구아슈·색연필 화풍 — 마른 강바닥의 돌을 가까이서 본 장면" },
  ],
  21: [
    { file: "21b", alt: "구아슈·색연필 화풍 — 그릇에서 피어오르는 향 연기, 넓은 장면" },
    { file: "21c", alt: "구아슈·색연필 화풍 — 금빛 빛무리 속으로 오르는 향 연기" },
  ],
  22: [
    { file: "22b", alt: "구아슈·색연필 화풍 — 고요한 물 위로 퍼지는 물결" },
    { file: "22c", alt: "구아슈·색연필 화풍 — 물결을 더 가까이서 본 장면" },
  ],
  23: [
    { file: "23b", alt: "구아슈·색연필 화풍 — 돛대에 묶인 접힌 돛을 가까이서 본 장면" },
    { file: "23c", alt: "구아슈·색연필 화풍 — 노을 진 항구에서 본 돛대와 돛" },
  ],
  24: [
    { file: "24b", alt: "구아슈·색연필 화풍 — 화분과 커튼이 있는 창가를 가까이서 본 장면" },
    { file: "24c", alt: "구아슈·색연필 화풍 — 의자가 놓인 방 전체를 본 장면" },
  ],
  25: [
    { file: "25b", alt: "구아슈·색연필 화풍 — 금빛 열매 달린 나무와 주변 들판" },
    { file: "25c", alt: "구아슈·색연필 화풍 — 나무를 가까이서 본 장면, 무성한 수풀" },
  ],
  26: [
    { file: "26b", alt: "구아슈·색연필 화풍 — 이끼 낀 돌 위에 놓인 열린 나무 상자" },
    { file: "26c", alt: "구아슈·색연필 화풍 — 돌담 위 나무 상자를 가까이서 본 장면" },
  ],
  27: [
    { file: "27b", alt: "구아슈·색연필 화풍 — 노을 진 바닷가에 널린 그물, 넓은 장면" },
    { file: "27c", alt: "구아슈·색연필 화풍 — 그물을 가까이서 본 장면, 바위와 노을" },
  ],
  28: [
    { file: "28b", alt: "구아슈·색연필 화풍 — 노을 하늘을 비추는 잔잔한 호수" },
    { file: "28c", alt: "구아슈·색연필 화풍 — 새벽 숲을 비추는 잔잔한 호수" },
  ],
  29: [
    { file: "29b", alt: "구아슈·색연필 화풍 — 꽃밭 옆에 놓인 장갑과 도구, 넓은 장면" },
    { file: "29c", alt: "구아슈·색연필 화풍 — 장갑과 갈퀴를 가까이서 본 장면" },
  ],
  30: [
    { file: "30b", alt: "구아슈·색연필 화풍 — 나무 탁자 위 편지와 찻잔 둘" },
    { file: "30c", alt: "구아슈·색연필 화풍 — 봉투와 머그잔 둘이 놓인 탁자, 의자가 보이는 장면" },
  ],
  31: [
    { file: "31b", alt: "구아슈·색연필 화풍 — 가지에 앉은 참새를 가까이서 본 장면" },
    { file: "31c", alt: "구아슈·색연필 화풍 — 하늘을 배경으로 가지에 앉은 참새" },
  ],
  32: [
    { file: "32c", alt: "구아슈·색연필 화풍 — 갈라진 석류를 가까이서 본 장면" },
    { file: "32b", alt: "구아슈·색연필 화풍 — 갈라져 붉은 씨가 드러난 석류" },
  ],
  33: [
    { file: "33b", alt: "구아슈·색연필 화풍 — 새벽빛 호숫가에 놓인 빈 의자" },
    { file: "33c", alt: "구아슈·색연필 화풍 — 노을 진 물가에 놓인 빈 나무 의자" },
  ],
  34: [
    { file: "34b", alt: "구아슈·색연필 화풍 — 노을 지는 언덕 너머로 이어진 들길" },
    { file: "34c", alt: "구아슈·색연필 화풍 — 해가 떠오르는 들판 사이 굽이진 길" },
  ],
  35: [
    { file: "35b", alt: "구아슈·색연필 화풍 — 새벽 하늘 아래 드리운 다림줄과 주춧돌" },
    { file: "35c", alt: "구아슈·색연필 화풍 — 다림줄 추를 가까이서 본 장면" },
  ],
  36: [
    { file: "36b", alt: "구아슈·색연필 화풍 — 노을 진 하늘 아래 바람 부는 언덕에 선 바위기둥, 넓은 장면" },
    { file: "36c", alt: "구아슈·색연필 화풍 — 바람에 흔들리는 풀 사이로 선 바위기둥을 가까이서 본 장면" },
  ],
  37: [
    { file: "37b", alt: "구아슈·색연필 화풍 — 화분의 새싹과 낡은 양철 물뿌리개가 나란히 놓인 장면" },
    { file: "37c", alt: "구아슈·색연필 화풍 — 화분의 새싹과 물뿌리개를 가까이서 본 장면" },
  ],
  38: [
    { file: "38b", alt: "구아슈·색연필 화풍 — 들판에 홀로 선 나무, 한쪽 가지에만 잎이 달린 넓은 장면" },
    { file: "38c", alt: "구아슈·색연필 화풍 — 굵은 줄기가 화면을 채우고 왼쪽 가지에만 푸른 잎이 달린 가까운 장면" },
  ],
  39: [
    { file: "39b", alt: "구아슈·색연필 화풍 — 마른 땅에 놓인 무화과 바구니, 둘레가 넓은 장면" },
    { file: "39c", alt: "구아슈·색연필 화풍 — 반으로 가른 무화과까지 보이는 바구니를 가까이서 본 장면" },
  ],
};

// 암송 도우미 — '쉬운 풀이'(구절 뜻을 쉬운 말로) · '기억법'(외우는 요령).
//   말씀 아카이브에 설교 등록 시 미리 생성돼 sermons에 저장된 내용을 읽어와,
//   암송 화면에서 접었다 펴는 형태로 보여준다(필요할 때만 펴니 화면을 차지하지 않음).
function fillVerseHelp(verse, opts) {
  if (!document.getElementById("help-slot")) return;
  // 📚 주제별 성경암송(js/navi.js)은 풀이 · 기억법이 구절에 실려 온다(verses.help_easy · help_tip · 2026-10-16) — 설교에 매이지 않은 구절이라
  //   설교 자료를 받지 않는다. 주간 구절에는 이 두 칸이 없어 지금까지와 같다.
  const own = verse && (verse.helpEasy || verse.helpTip) ? { easyExplain: verse.helpEasy, memoryTip: verse.helpTip } : null;
  (own ? Promise.resolve([]) : loadSermons()).then((sermons) => {
    const s = own || (sermons || []).find(
      (x) => x.memVerseNo === verse.no && (x.easyExplain || x.memoryTip));
    const el = document.getElementById("help-slot");
    if (!el) return;

    const items = [];
    if (s && s.easyExplain) items.push({ k: "easy", label: "💡 풀이", text: s.easyExplain });
    if (s && s.memoryTip)   items.push({ k: "tip",  label: "🧠 기억법",   text: s.memoryTip });
    // 지금 암송 중인 언어의 반대쪽을 살짝 보여준다 — 한글 화면엔 영어를, 영어 화면엔 한글을
    if (hasEn(verse)) {
      items.push(isEnMode(verse)
        ? { k: "ko", label: "🇰🇷 한글", text: verse.text }
        : { k: "en", label: "🌐 영어", text: verse.textEn });
    }
    // 🖼️ 그림 — 말씀을 장면으로 붙잡게 하는 도우미. 글자가 없어 언어와 무관하다.
    //   그림이 있는 구절만 탭이 뜬다(풀이가 없으면 풀이 탭이 없는 것과 같은 규칙).
    //   ⚠️ 아래 items.length 검사보다 먼저다 — 뒤에 두면 설교 도우미가 없는 구절에서
    //      함수가 먼저 빠져나가 그림 탭까지 함께 사라진다.
    // DB 그림(설교·찬양 담당자가 만든 것 · 2026-09-21)이 있으면 그것이 앞선다 — getVerses 의 images(대표 a 가 있을 때만 온다)
    const dbImgs = Array.isArray(verse.images) ? verse.images.filter((x) => x && x.url) : [];
    if (dbImgs.length || VERSE_IMG[verse.no]) items.push({ k: "img", label: "🖼️ 그림" });
    if (!items.length) return;

    el.innerHTML = `
      <div class="help-tabs">
        ${items.map((i) => `<button class="help-btn" data-k="${i.k}">${i.label}</button>`).join("")}
      </div>
      <div class="help-body" id="help-body" hidden></div>`;

    const body = document.getElementById("help-body");
    el.querySelectorAll(".help-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const wasOn = btn.classList.contains("on");
        el.querySelectorAll(".help-btn").forEach((b) => b.classList.remove("on"));
        if (wasOn) { body.hidden = true; return; }   // 같은 버튼 다시 누르면 접기
        btn.classList.add("on");
        // '도움 받음'은 도전 화면에서만 센다 — 이 함수는 암송·복습 화면도 함께 쓰므로,
        // 거기서 연 기억법까지 세면 엉뚱한 구절이 '다시 암송' 대상이 된다.
        //   🖼️ 그림도 세지 않는다 — 답을 알려 주지 않고 뜻을 떠올리게 할 뿐이다(💡 풀이와 같은 쪽).
        if (btn.dataset.k === "tip" && opts && opts.forChallenge) challengeUsedHelp = true;
        const item = items.find((i) => i.k === btn.dataset.k) || {};
        body.innerHTML = "";
        if (item.k === "img") {
          // 탭을 누른 지금에야 받는다 — 화면에 들어올 때 미리 받으면 첫 실행이
          // 무거워진다(글꼴 CSS 765KB 사건과 같은 길, 2026-08-27).
          // VERSE_IMG_MORE가 없는 33장은 imgs.length===1이라 예전과 똑같이 한 장만 뜬다.
          const imgs = dbImgs.length
            ? dbImgs.map((x) => ({ url: x.url, alt: x.alt }))
            : [{ file: String(verse.no), alt: VERSE_IMG[verse.no] }, ...(VERSE_IMG_MORE[verse.no] || [])];
          let idx = 0;
          const img = document.createElement("img");
          img.className = "help-img";
          const showImg = () => {
            img.alt = imgs[idx].alt;
            // DB 그림은 저장소 주소 그대로 — 바꿀 때마다 이름이 바뀌니 ?v= 를 붙이지 않는다
            img.src = imgs[idx].url || `img/verse/${imgs[idx].file}.webp?v=${APP_BUILD}`;
          };
          img.addEventListener("error", () => {
            const msg = document.createElement("div");
            msg.textContent = "그림을 불러오지 못했어요.";
            img.replaceWith(msg);
          });
          showImg();
          body.appendChild(img);
          if (imgs.length > 1) {
            const nav = document.createElement("button");
            nav.type = "button";
            nav.className = "help-img-next";
            const label = () => { nav.textContent = `🔄 보기 (${idx + 1}/${imgs.length})`; };
            label();
            nav.addEventListener("click", () => {
              idx = (idx + 1) % imgs.length;
              showImg();
              label();
            });
            body.appendChild(nav);
          }
          body.hidden = false;
          return;
        }
        const textEl = document.createElement("div");
        textEl.textContent = item.text || "";
        body.appendChild(textEl);
        if (item.k === "en") {
          const attr = document.createElement("div");
          attr.className = "niv-attribution";
          attr.textContent = NIV_ATTRIBUTION_TEXT;
          body.appendChild(attr);
        }
        body.hidden = false;
      });
    });
  });
}

// 이번주 말씀 카드에서도 요약을 열 수 있게 — 뒤로는 요약 화면으로
function fillWeeklySummaryBtn(verse) {
  if (!verse || !document.getElementById("weekly-summary-slot")) return;
  loadSermons().then((sermons) => {
    const s = findSermonForVerse(verse.no, sermons);
    const el = document.getElementById("weekly-summary-slot");
    if (!s || !el) return;
    // 💬 나눔(친구 2026-12-03) — 소그룹이 함께 나눌 질문 셋. 설교를 정리할 때 만든 questions(말씀 아카이브 2-notes · 「삶에 적용할 질문 3개」)를 쓴다.
    //   질문이 있는 설교에만 단추를 단다 · 누르면 요약 화면을 열고 맺음말 아래 「나눔」 칸으로 내려간다(ssShareQs · renderSermonSummary 의 opts.focus).
    const talk = ssShareQs(s).length > 0;
    el.outerHTML = `<button class="weekly-secondary" id="weekly-summary">요약</button>` +
      (talk ? `<button class="weekly-secondary" id="weekly-talk">나눔</button>` : "");
    document.getElementById("weekly-summary")
      .addEventListener("click", () => renderSermonSummary(verse, s, renderSummary, "← 뒤로"));
    const tb = document.getElementById("weekly-talk");
    if (tb) tb.addEventListener("click", () => renderSermonSummary(verse, s, renderSummary, "← 뒤로", { focus: "share" }));
  });
}

// 한글 책이름 → 대한성서공회 성경 코드(OSIS 소문자). scripture "이사야 26:1-7"을
// 개역개정(GAE) 본문 페이지로 링크하기 위한 매핑.
const BOOK_CODE = {
  창세기:"gen", 출애굽기:"exo", 레위기:"lev", 민수기:"num", 신명기:"deu",
  여호수아:"jos", 사사기:"jdg", 룻기:"rut", 사무엘상:"1sa", 사무엘하:"2sa",
  열왕기상:"1ki", 열왕기하:"2ki", 역대상:"1ch", 역대하:"2ch", 에스라:"ezr",
  느헤미야:"neh", 에스더:"est", 욥기:"job", 시편:"psa", 잠언:"pro",
  전도서:"ecc", 아가:"sng", 이사야:"isa", 예레미야:"jer", 예레미야애가:"lam",
  에스겔:"ezk", 다니엘:"dan", 호세아:"hos", 요엘:"jol", 아모스:"amo",
  오바댜:"oba", 요나:"jon", 미가:"mic", 나훔:"nam", 하박국:"hab",
  스바냐:"zep", 학개:"hag", 스가랴:"zec", 말라기:"mal",
  마태복음:"mat", 마가복음:"mrk", 누가복음:"luk", 요한복음:"jhn", 사도행전:"act",
  로마서:"rom", 고린도전서:"1co", 고린도후서:"2co", 갈라디아서:"gal", 에베소서:"eph",
  빌립보서:"php", 골로새서:"col", 데살로니가전서:"1th", 데살로니가후서:"2th",
  디모데전서:"1ti", 디모데후서:"2ti", 디도서:"tit", 빌레몬서:"phm", 히브리서:"heb",
  야고보서:"jas", 베드로전서:"1pe", 베드로후서:"2pe", 요한일서:"1jn", 요한이서:"2jn",
  요한삼서:"3jn", 유다서:"jud", 요한계시록:"rev",
};

// scripture(예: "마태복음 13:24-30 (가라지 비유)") → 개역개정 본문 URL. 파싱 실패 시 null.
function scriptureUrl(scripture) {
  const m = String(scripture || "").match(/^\s*([가-힣]+)\s*(\d+)\s*:/);
  if (!m) return null;
  const code = BOOK_CODE[m[1]];
  if (!code) return null;
  return `https://www.bskorea.or.kr/bible/korbibReadpage.php?version=GAE&book=${code}&chap=${m[2]}`;
}

// 💬 나눔 질문(친구 2026-12-03) — 설교 자료의 questions 중 글이 있는 것 셋까지. 강조 별표는 뗀다(질문은 굵게 그리지 않는다).
function ssShareQs(sermon) {
  const qs = sermon && Array.isArray(sermon.questions) ? sermon.questions : [];
  return qs.map((q) => String(q == null ? "" : q).replace(/\*\*/g, "").trim()).filter(Boolean).slice(0, 3);
}

// onBack: 뒤로 눌렀을 때 돌아갈 화면(암송 화면 / 요약 화면)
// opts.focus = "share" — 그린 뒤 맺음말 아래 「나눔」 칸으로 내려간다(첫 화면 「나눔」 단추)
function renderSermonSummary(verse, sermon, onBack, backLabel, opts) {
  stopSpeaking();
  const appEl = document.getElementById("app");
  const points = Array.isArray(sermon.points) ? sermon.points : [];
  const shareQs = ssShareQs(sermon);
  const shareHtml = shareQs.length ? `
        <section class="ss-section ss-share" id="ss-share">
          <div class="ss-label">나눔</div>
          <p class="ss-share-lead">소그룹에서 함께 나눠 보세요.</p>
          <ol class="ss-points ss-share-list">
            ${shareQs.map((q, i) => `
              <li>
                <div class="ss-point-top">
                  <span class="ss-point-no">${i + 1}</span>
                  <p class="ss-share-q">${boardEsc(q)}</p>
                </div>
              </li>`).join("")}
          </ol>
        </section>` : "";
  const pointsHtml = points.length ? `
        <section class="ss-section">
          <div class="ss-label">핵심 포인트</div>
          <ol class="ss-points">
            ${points.map((p, i) => `
              <li>
                <div class="ss-point-top">
                  <span class="ss-point-no">${i + 1}</span>
                  <h3 class="ss-point-head">${boardEsc(p.heading || "")}</h3>
                </div>
                <p class="ss-point-body">${scEmphasis(p.body || "")}</p>
              </li>`).join("")}
          </ol>
        </section>` : "";

  // 예배일·설교자 — 있는 것만 눈썹 정보로(맥락 제공)
  const meta = [
    sermon.date ? String(sermon.date).replace(/-/g, ".") : "",
    sermon.preacher || "",
  ].filter(Boolean).join(" · ");

  appEl.innerHTML = `
    <div class="test-screen">
      <div class="test-card sermon-sum-card">
        <div class="ss-top">
          <button class="ss-read" id="ss-read">🔊 3분요약</button>
          <button class="back-btn" id="ss-back">${backLabel || "← 뒤로"}</button>
        </div>
        <header class="ss-head">
          ${meta ? `<div class="ss-meta">${boardEsc(meta)}</div>` : ""}
          ${sermon.title ? `<h2 class="ss-title">${boardEsc(sermon.title)}</h2>` : ""}
        </header>
        ${sermon.scripture ? `
        <section class="ss-section">
          <div class="ss-label">성경말씀</div>
          ${(() => {
            const url = scriptureUrl(sermon.scripture);
            const inner = `<span class="ss-scripture-ref">${boardEsc(sermon.scripture)}</span>`;
            return url
              ? `<a class="ss-scripture ss-scripture-link" href="${url}" target="_blank" rel="noopener">
                   ${inner}<span class="ss-scripture-ext">개역개정 ↗</span>
                 </a>`
              : `<div class="ss-scripture">${inner}</div>`;
          })()}
        </section>` : ""}
        <section class="ss-section">
          <div class="ss-label">설교 요약</div>
          <blockquote class="ss-summary">${scEmphasis(sermon.summary)}</blockquote>
        </section>
        ${pointsHtml}
        ${sermon.conclusion ? `
        <section class="ss-section">
          <div class="ss-label">맺음말</div>
          <blockquote class="ss-summary ss-conclusion">${scEmphasis(sermon.conclusion)}</blockquote>
        </section>` : ""}
        ${shareHtml}
      </div>
    </div>`;
  document.getElementById("ss-back").addEventListener("click", onBack);
  if (SS_LAYOUT === "a") applySsA(appEl);
  if (opts && opts.focus === "share") {   // 첫 화면 「나눔」 — 칸이 없으면(질문 없는 설교) 맨 위 그대로
    const sh = document.getElementById("ss-share");
    if (sh) requestAnimationFrame(() => { try { sh.scrollIntoView({ block: "start" }); } catch (e) { sh.scrollIntoView(); } });
  }

  // 화면에 보이는 그대로(제목 → 요약 → 핵심 포인트) 읽어준다. **강조 별표**는 음성에서 제거.
  const readText = [
    sermon.title || "",
    sermon.summary || "",
    points.length ? "핵심 포인트." : "",
    ...points.map((p, i) => `${i + 1}. ${p.heading || ""}. ${p.body || ""}`),
    sermon.conclusion ? `맺음말. ${sermon.conclusion}` : "",
  ].filter(Boolean).join("\n").replace(/\*\*/g, "");

  const readBtn = document.getElementById("ss-read");
  const audioUrl = sermon.audio ? (SERMON_AUDIO_BASE + sermon.audio + "?v3") : null;
  const IDLE = "🔊 3분요약";    // 재생 전/일시정지 상태
  const PLAYING = "⏸ 멈춤";     // 재생 중
  // A 는 큰 단추라 글 대신 아이콘 + 이름으로 바꿔 단다(ssReadA) — 옛 화면은 글 그대로
  const setRead = (txt) => { if (SS_LAYOUT === "a") ssReadA(readBtn, txt === PLAYING); else readBtn.textContent = txt; };
  readBtn.addEventListener("click", () => {
    if (audioUrl) {
      // 3분 요약 MP3 — 멈춤(위치 유지)/이어재생 토글
      if (sermonAudio && sermonAudio.src && !sermonAudio.paused) {
        stopSermonAudio(); setRead(IDLE); return;   // 재생 중 → 멈춤(위치 유지)
      }
      setRead(PLAYING);
      playSermonAudio(audioUrl, () => { setRead(IDLE); }); // 처음/이어재생
    } else {
      // MP3 없는 설교는 브라우저 TTS 폴백 — 멈춤/이어읽기 토글
      const ss = window.speechSynthesis;
      if (ss && ss.speaking && !ss.paused) {   // 읽는 중 → 멈춤(일시정지)
        _ttsStopKeepAlive(); try { ss.pause(); } catch (e) {}
        setRead(IDLE); return;
      }
      if (ss && ss.paused) {                    // 멈춤 상태 → 이어읽기
        try { ss.resume(); } catch (e) {} _ttsStartKeepAlive();
        setRead(PLAYING); return;
      }
      setRead(PLAYING);            // 처음부터
      speakLong(readText, () => { setRead(IDLE); });
    }
  });
}

// 📄 설교 요약 A안(2026-10-14 친구 「2」) — 옛 화면을 다 그린 뒤 **옮겨 담는다**(id · 연결 · 듣기 토글은 그대로).
//   「3분 요약 듣기」는 제목 바로 아래 남색 큰 단추로 · 「뒤로」는 오른쪽 위 작게(받은 이름 그대로 — 「암송으로」 등) ·
//   성경말씀 칸 앞에 책 아이콘 · 핵심 포인트 번호는 남색 동그라미 · 묶음 이름은 진한 고딕(CSS .ss-a).
const SSA_PLAY_SVG = `<svg class="ssa-ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M7 4v16l13-8z"/></svg>`;
const SSA_PAUSE_SVG = `<svg class="ssa-ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>`;
function ssReadA(btn, playing) {
  btn.innerHTML = playing ? `${SSA_PAUSE_SVG}<span>멈춤</span>` : `${SSA_PLAY_SVG}<span>3분 요약 듣기</span>`;
}
function applySsA(appEl) {
  const card = appEl.querySelector(".sermon-sum-card");
  if (!card) return;
  card.classList.add("ss-a");
  const back = card.querySelector("#ss-back");
  if (back) back.innerHTML = haSvg("back", "ssa-bic") + `<span>${boardEsc(back.textContent.replace(/^\s*[←‹]\s*/, "").trim() || "뒤로")}</span>`;
  const read = card.querySelector("#ss-read"), head = card.querySelector(".ss-head");
  if (read && head) { head.after(read); ssReadA(read, false); }
  const sc = card.querySelector(".ss-scripture");
  if (sc) sc.insertAdjacentHTML("afterbegin", `<span class="ssa-rbox" aria-hidden="true">${haSvg("book", "")}</span>`);
  const ext = card.querySelector(".ss-scripture-ext");
  if (ext) ext.innerHTML = "개역개정" + haSvg("ext", "ssa-ext");
}

// 3단계 '반복해서 쓰기' — 켜두면 정답을 맞힐 때마다 자동으로 새 3단계가 나온다(외울 때까지).
// 👆 카드 모드 — 타이핑이 어려운 성도용. 빈칸에 들어갈 정답 단어를 카드로 띄워 순서대로 탭한다.
const CARD_MODE_KEY = "input-card-mode";
function isCardMode() { try { return localStorage.getItem(CARD_MODE_KEY) === "1"; } catch (e) { return false; } }
function setCardMode(on) { try { localStorage.setItem(CARD_MODE_KEY, on ? "1" : "0"); } catch (e) {} }
// 구절이 바뀌면 카드 모드는 꺼진다(암송의 기본은 '쓰기'). 그런데 타자가 어려운 분은
// 구절마다 👆를 다시 눌러야 했다 — 늘 카드로 하실 분을 위한 설정.
const CARD_START_KEY = "card-start";
function isCardStart() { try { return localStorage.getItem(CARD_START_KEY) === "1"; } catch (e) { return false; } }
function setCardStart(on) { try { localStorage.setItem(CARD_START_KEY, on ? "1" : "0"); } catch (e) {} }

// 도전에서 "구절 먼저 쓰기" — 본문 빈칸을 채우기 전에 구절(예 "시편 116편 1절")부터
// 빈칸으로 채우게 한다. 기본은 꺼짐(기존 흐름을 그대로 두기 위해) — 첫 화면 아이콘
// (예전 📲 자리를 대신한 것과 같은 자리, 이번엔 "공유"를 대신한다)으로 켠다.
// 자동으로 계속 도전 중에도 이 관문은 그대로 낀다(2026-08-31 사용자 결정 — 카드/쓰기 전환과
// 달리 이건 "빠르게 돌기"보다 "구절까지 함께 외우기"가 목적이라 자동에서 빼면 의미가 없다).
const CHALLENGE_REF_FIRST_KEY = "challenge-ref-first";
function isChallengeRefFirst() { try { return localStorage.getItem(CHALLENGE_REF_FIRST_KEY) === "1"; } catch (e) { return false; } }
function setChallengeRefFirst(on) { try { localStorage.setItem(CHALLENGE_REF_FIRST_KEY, on ? "1" : "0"); } catch (e) {} }

const REPEAT_KEY = "repeat-practice";
function isRepeatPractice() { try { return localStorage.getItem(REPEAT_KEY) === "1"; } catch (e) { return false; } }
function setRepeatPractice(on) { try { localStorage.setItem(REPEAT_KEY, on ? "1" : "0"); } catch (e) {} }

// '말씀 도전' 완료 화면에서 켜두면, 다음부터는 완료 화면을 건너뛰고 바로 새 도전으로 넘어간다.
// 어려운 도전 — 다섯 번에 한 번, 칸 너비를 모두 같게 해 '몇 글자인지'를 감춘다.
// 도전 화면이 새고 있던 가장 큰 힌트는 밑줄이 아니라 칸 너비였다:
// width가 단어 길이를 따라가서 「사랑하라」와 「내」가 모양만으로 구분됐다.
const HARD_COUNT_KEY = "hard-challenge-count";
const HARD_EVERY = 5;
function hardDoneCount() { try { return Number(localStorage.getItem(HARD_COUNT_KEY)) || 0; } catch (e) { return 0; } }
function bumpHardDoneCount() { try { localStorage.setItem(HARD_COUNT_KEY, String(hardDoneCount() + 1)); } catch (e) {} }
// 다음 도전이 어려운 차례인가 — 예고와 실제 판정이 같은 함수를 봐야 말이 어긋나지 않는다.
function isHardTurn() { return (hardDoneCount() + 1) % HARD_EVERY === 0; }
// 어려운 도전에 쓸 구절 — 3단계까지 마친 것만. 지금 보는 언어 기준이다
// (한글로 다 외웠어도 영어로 처음이면 어려운 도전은 이르다).
function hardPool() { return verses.filter((v) => getPassedStage(v.no) >= 3); }
// 예고도 이 함수를 본다. 마친 구절이 하나도 없으면 예고하지 않는다 —
// 예고해 놓고 오지 않으면 완료할 때마다 거짓말을 하게 된다.
function hardNext() { return isHardTurn() && hardPool().length > 0; }

const AUTO_CHALLENGE_KEY = "auto-challenge";
function isAutoChallenge() { try { return localStorage.getItem(AUTO_CHALLENGE_KEY) === "1"; } catch (e) { return false; } }
function setAutoChallenge(on) { try { localStorage.setItem(AUTO_CHALLENGE_KEY, on ? "1" : "0"); } catch (e) {} }

// 🌐 암송 언어 — 영어(NIV) 본문이 있는 구절은 한/영을 오가며 암송할 수 있다.
//   기록(진행 단계·복습·랭킹)은 언어와 무관하게 구절 번호 하나로 쌓인다.
const LANG_KEY = "memorize-lang"; // "ko" | "en"
function getLang() { try { return localStorage.getItem(LANG_KEY) === "en" ? "en" : "ko"; } catch (e) { return "ko"; } }
function setLang(v) { try { localStorage.setItem(LANG_KEY, v === "en" ? "en" : "ko"); } catch (e) {} }
function hasEn(verse) { return !!(verse && verse.textEn && verse.textEn.trim()); }
function isEnMode(verse) { return getLang() === "en" && hasEn(verse); } // 영어 없는 구절은 자동 한국어
function verseText(verse) { return isEnMode(verse) ? verse.textEn : verse.text; }
function verseRefShort(verse) { return isEnMode(verse) ? (verse.refEn || verse.refShort) : verse.refShort; }
// "시편 119편 105절" — 넓게 쓸 수 있는 화면(앨범)용. 영어 모드는 원래 표기를 그대로 쓴다.
function verseRefFull(verse) {
  return isEnMode(verse) ? (verse.refEn || verse.refFull || verse.refShort) : (verse.refFull || verse.refShort);
}

// 귀로 들을 때 읽어 줄 말 — 요절을 먼저 부르고 말씀을 읽는다.
//   "시편 119편 105절. 주의 말씀은 내 발에 등이요…"
// 어느 구절인지 알고 들어야 머리에 자리를 잡는다(성경을 펴 놓고 찾아 읽는 순서와 같다).
// 마침표를 끼우는 이유: splitForSpeech가 문장 끝에서 끊어 큐에 넣으므로 그 자리에 쉼이 생긴다.
// 영어 모드인데 영어 요절이 없으면 붙이지 않는다 — 한국어 요절을 en-US 음성이 읽으면 알아들을 수 없다.
function verseSpokenText(verse) {
  const body = String(verseText(verse) || "").trim();
  const ref = isEnMode(verse) ? (verse.refEn || "") : (verse.refFull || verse.refShort || "");
  if (!ref) return body;
  return ref + ". " + body;
}
function verseTtsLang(verse) { return isEnMode(verse) ? "en-US" : "ko-KR"; }

// 암송화면 상단 요절 배너 고정 — #update-banner와 동일하게 처음부터 항상 position:fixed로 고정한다
// (조건부로 스크롤 위치를 계산해 켜고 끄는 방식은 모바일 키보드가 열고 닫힐 때 타이밍이 꼬여
// 중간에 사라지는 문제가 있었음). 모바일 키보드가 열리면 화면에 실제 보이는 영역(visual viewport)이
// 줄어드는데 일반 position:fixed는 이를 못 따라가므로, visualViewport API로 top만 보정한다.
// (3단계·도전·복습 화면 공통 호출). 화면이 바뀔 때마다 이전 리스너는 정리하고 새로 붙인다.
let _stickyRefOnVV = null;
// 아이폰 앱 — 키보드가 뜨며 iOS 가 보이는 영역을 조금 위로 밀면 첫 줄 빈칸이 앱이 그리는 구절 띠(약 42pt) 밑에 깔렸다
//   (2026-10-15 친구 실기기 「성경암송 화면 들어오면 윗쪽에 글쓰는 부분이 보이지 않아요」). 페이지 기준으로는 제자리라
//   포커스 때 한 번 도는 scrollIntoCenter(250ms)가 모른다 — 키보드가 다 뜬 뒤(크기 바뀜이 멎으면) 지금 칸을 한 번 더 보이게 한다.
//   style.css 의 앱 전용 scroll-margin-top 에 --vv-top(밀린 거리)을 더해 두어 띠 밑으로 내려온다.
//   ⚠️ 크기 바뀜(키보드 뜸 · 내림)에만 — 손가락 스크롤(visualViewport scroll)에 부르면 보던 자리를 끌어당긴다.
let _nativeKbTimer = null;
function nativeKeepBlankVisible() {
  clearTimeout(_nativeKbTimer);
  _nativeKbTimer = setTimeout(() => {
    const el = document.activeElement;
    if (!el || !el.classList || !el.classList.contains("word-input") || !el.closest(".test-screen[data-memo]")) return;
    try { el.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (e) {}
  }, 180);
}
function initStickyRef() {
  if (window.visualViewport) window.visualViewport.removeEventListener("resize", nativeKeepBlankVisible);
  if (_stickyRefOnVV && window.visualViewport) {
    window.visualViewport.removeEventListener("resize", _stickyRefOnVV);
    window.visualViewport.removeEventListener("scroll", _stickyRefOnVV);
    _stickyRefOnVV = null;
  }
  const ref = document.querySelector(".test-ref-sticky");
  if (!ref || !window.visualViewport) return;
  // ⚠️ 인라인 top 에 상태바 높이(env)를 함께 넣는다 — 그냥 offsetTop 만 넣으면 CSS 의
  //    top:env(safe-area-inset-top) 을 덮어써 홈 화면 웹앱에서 배너가 상태바 밑에 깔린다
  //    (2026-09-20 화면 전수 점검). 사파리는 env 가 0 이고, 앱은 이 배너를 숨긴다.
  const update = () => {
    ref.style.top = `calc(env(safe-area-inset-top, 0px) + ${window.visualViewport.offsetTop}px)`;
    // 🧪 암송 · 도전 시안의 머리 줄(.mm-head — 「‹ 목록으로」)이 이 띠 바로 밑에 붙어 따라오게(style.css 「늘 보이는 머리 줄」)
    const rs = document.documentElement.style;
    rs.setProperty("--vv-top", window.visualViewport.offsetTop + "px");
    rs.setProperty("--ref-bottom", (ref.getBoundingClientRect().bottom - window.visualViewport.offsetTop) + "px");   // 띠 아래 끝(상태바 여백 포함)
  };
  _stickyRefOnVV = update;
  update();
  window.visualViewport.addEventListener("resize", _stickyRefOnVV);
  window.visualViewport.addEventListener("scroll", _stickyRefOnVV);
  if (document.body.classList.contains("native-app-hide-ref")) window.visualViewport.addEventListener("resize", nativeKeepBlankVisible);
}

// 암송화면은 내용이 길어 빈칸 자동 포커스 시 브라우저가 알아서 스크롤해 버튼 줄을 가려주지만,
// 도전·복습 화면은 내용이 짧아 브라우저가 "스크롤 필요 없음"으로 판단해 그대로 둔다.
// 세 화면 모두 동일하게 보이도록, 버튼 줄 바로 아래까지 명시적으로 스크롤한다.
// 포커스로 인한 브라우저 자체 스크롤과 순서가 꼬이지 않도록 살짝 지연 후 마지막에 실행한다.
function scrollPastBtnRow() {
  setTimeout(() => {
    // 🧪 암송 · 도전 시안(applyMemoLayout · applyChallengeA) — 말씀 첫 줄이 위 띠 바로 밑에 오게(쓰기 · 카드 모두).
    //    ⚠️ 카드도 맨 위(0)로 두었더니 미리보기 줄 · 단계 · 도구 칸에 밀려 말씀과 카드 쟁반이 한 화면에 안 들어가,
    //       카드를 누를 때마다 화면이 빈칸 쪽으로 올라갔다 내려왔다(친구 2026-10-14). 도구는 위로 올리면 보인다(옛 화면도 도구 줄을 지나 연다).
    const mm = document.querySelector("#app .test-screen[data-memo]");
    if (mm) {
      const sen = mm.querySelector(".test-sentence");
      if (!sen) { window.scrollTo(0, 0); return; }
      // 「‹ 목록으로」 줄은 위 띠 밑에 붙어 늘 보인다(친구 2026-10-14 「전 화면으로의 버튼이 없다」 — 말씀부터 열면서 그 줄이 화면 밖으로 밀렸었다)
      window.scrollTo(0, Math.max(0, sen.getBoundingClientRect().top + window.scrollY - mmStickyBottom(mm) - 8));
      return;
    }
    const btnRow = document.querySelector(".test-card .btn-row");
    if (!btnRow) return;
    const y = btnRow.getBoundingClientRect().bottom + window.scrollY;
    window.scrollTo(0, y);
  }, 80);
}

// 상단 로고 배너(.page-header)를 숨겨야 하는 화면이 있다.
//   .test-ref-sticky — 요절 고정 배너가 top:0을 쓰므로 로고 배너와 겹친다(암송·도전·복습)
//   (.album-screen 은 2026-10-15 뺐다 — 나의 말씀 앨범도 다른 화면처럼 맨 위 띠(교회 마크 · 「오직 성경, 말씀이 답이다!」)를 단다 · 친구.
//    전에는 「구절을 길게 훑는 화면이라 위를 내준다」며 숨겼다. 다시 숨기려면 아래 querySelector 에 .album-screen 을 되돌린다)
//   .pr-wrap         — 축복 기도문. 소리 내어 읽는 화면이라 스크롤을 한 줄이라도 줄인다
//   .min-screen      — 사역 신청. 위원회 아코디언을 길게 훑는 화면이라 위를 내준다
//   .ps-wrap         — 시편 말씀 액자. 액자 한 장이 주인공인 화면이라 위를 온전히 내준다
//                      (성도님 제보 2026-09-10: 로고 배너가 액자를 눌러 화면 밖으로 밀었다)
//   ⚠️ 오늘의 찬양은 2026-09-23 저녁부터 팝업(.cheer-overlay, document.body 에 붙는다)이라
//      여기서 뺐다 — #app 내용을 갈아끼우지 않으므로 로고 배너를 가릴 일이 없다.
// #app 내용이 바뀔 때마다 감시해서, 어떤 경로로 전환되든(뒤로가기 포함) 항상 따라간다.
(function watchPageHeaderVsStickyRef() {
  const appEl = document.getElementById("app");
  const header = document.querySelector(".page-header");
  if (!appEl || !header) return;
  const sync = () => {
    const hide = !!appEl.querySelector(".test-ref-sticky, .pr-wrap, .min-screen, .ps-wrap");
    header.style.display = hide ? "none" : "";
    // 로고 배너가 지던 상태바 여백을 #app 이 대신 진다(style.css body.no-page-header).
    // 쉴만한 물가(.ps-wrap)는 제 여백을 스스로 지므로 빼야 두 번 들어가지 않는다.
    document.body.classList.toggle("no-page-header", hide && !appEl.querySelector(".ps-wrap"));
  };
  sync();
  new MutationObserver(sync).observe(appEl, { childList: true });
})();

// 📱 안드로이드 플레이 앱(TWA)의 위 띠(상태바) 색을 화면에 맞춘다(2026-10-13 친구 「위아래 검은 띠를 투명하게」 · docs/notes/android-app.md 「위아래 띠」).
//   크롬 TWA 는 띠를 투명하게 해서 그 밑까지 그리지 못한다(크롬 코드: edge-to-edge 는 동영상 보기에만 · 투명 색은 검정으로 바꾼다).
//   대신 확인된 TWA 에서는 **페이지 theme-color 로 위 띠를 칠하고 아이콘 밝기도 그 색으로 고른다** — 그래서 화면 맨 위에 실제로 깔린 색
//   (로고 띠 남색 · 바탕 크림 · 어두운 모드 바탕 · 창이 뜨면 어두워진 색)을 재서 theme-color 로 넣으면 위 띠가 화면에 녹아 투명해 보인다.
//   ⚠️ 아래 띠(내비게이션 바)는 페이지가 바꿀 수 없다 — 껍데기의 NAVIGATION_BAR_COLOR 뿐이고, 크롬 153~155 는 그것도 무시하는 버그가 있다.
//   ⚠️ 플레이 앱(이번 실행이 TWA)에서만 — 보통 크롬 탭에서는 theme-color 가 주소창 색이라 내리면서 주소창이 바뀌면 이상하다. 아이폰은 상관없다.
const STATUSBAR_FOLLOW_OPEN = true;   // 2026-10-13 플레이 앱 모두(친구 실기기 확인 끝 「모두 적용하죠」) · false 면 🧪 시험 참여자만
function statusBarFollowOn() { return openedByPlayApp() && (STATUSBAR_FOLLOW_OPEN || ministryTesterCached()); }
// ── 위 띠 색 — 순수 (여기부터) ──
//   tests/statusbar-follow.test.cjs 가 이 구간만 잘라 node:vm 에서 돌린다 — DOM 을 쓰지 말 것.
// CSS 색 글(getComputedStyle 이 주는 rgb()/rgba() · #hex · transparent) → [r, g, b, a] · 모르는 꼴은 null
function sbParseColor(s) {
  const t = String(s == null ? "" : s).trim().toLowerCase();
  if (t === "transparent") return [0, 0, 0, 0];
  let m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(t);
  if (m) {
    let a = m[4] == null ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    if (!(a >= 0)) a = 1;
    return [Math.round(+m[1]), Math.round(+m[2]), Math.round(+m[3]), Math.min(1, a)];
  }
  m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(t);
  if (m) {
    const h = m[1].length === 3 ? m[1].replace(/./g, "$&$&") : m[1];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 1];
  }
  return null;
}
// 아래부터 위로 쌓인 색 층(맨 아래가 첫째 · [r,g,b,a])을 겹쳐 #rrggbb 하나로 — 맨 밑에는 바탕(base, 불투명)을 깐다.
//   반투명 층(창 뒤 어둠막 등)은 그 아래 색과 섞는다 — 크롬은 theme-color 의 투명도를 버리므로 섞은 불투명 색을 줘야 한다.
function sbBlend(layers, base) {
  let r = base[0], g = base[1], b = base[2];
  (layers || []).forEach((c) => {
    if (!c) return;
    const a = Math.max(0, Math.min(1, c[3] == null ? 1 : c[3]));
    r = c[0] * a + r * (1 - a); g = c[1] * a + g * (1 - a); b = c[2] * a + b * (1 - a);
  });
  const hx = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return "#" + hx(r) + hx(g) + hx(b);
}
// ── 위 띠 색 — 순수 (여기까지) ──
// 화면 맨 위 왼쪽 끝(x 2 · y 1)에 쌓인 것들의 바탕색을 겹친다 — 가운데는 카드(흰색)·띠(베이지)를 지나며 깜빡여서 가장자리를 잰다.
//   로고 띠(.page-header)는 그러데이션이라 바탕색이 비어 있다 — 지금까지 쓰던 theme-color 남색(#1a3a6b) 그대로 둔다.
function statusBarColorNow() {
  const stack = (document.elementsFromPoint && document.elementsFromPoint(2, 1)) || [];
  const layers = [];
  for (const el of stack) {   // 맨 위부터 온다
    if (el.closest && el.closest(".page-header")) { layers.push([26, 58, 107, 1]); break; }
    const c = sbParseColor(getComputedStyle(el).backgroundColor);
    if (c && c[3] > 0) { layers.push(c); if (c[3] >= 1) break; }
  }
  layers.reverse();
  const base = sbParseColor(getComputedStyle(document.body).backgroundColor) || [253, 248, 240, 1];
  return sbBlend(layers, base[3] > 0 ? base : [253, 248, 240, 1]);
}
let _sbLast = "", _sbRaf = 0;
function syncStatusBar() {
  _sbRaf = 0;
  if (!statusBarFollowOn()) return;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) return;
  const c = statusBarColorNow();
  if (c && c !== _sbLast) { _sbLast = c; meta.setAttribute("content", c); }
}
function syncStatusBarSoon() { if (!_sbRaf) _sbRaf = requestAnimationFrame(syncStatusBar); }
(function watchStatusBarColor() {
  // ⚠️ 「이번 실행이 플레이 앱」 표식(PLAY_SESSION_KEY)은 이 파일 **아래쪽**(referrer 읽기)에서 적힌다 — 여기서 바로 보면 새로 켠 첫 실행은
  //    아직 몰라 감시가 아예 안 걸린다(2026-10-13 친구 폰에서 그랬다 · 크롬은 theme-color 바꿈을 바로 받는 것까지 확인함).
  //    그래서 파일이 다 돈 뒤(setTimeout 0)에 본다.
  setTimeout(() => {
    try {
      if (!openedByPlayApp()) return;   // 플레이 앱이 아닌 실행은 듣지도 않는다(문은 syncStatusBar 가 매번 다시 본다)
      window.addEventListener("scroll", syncStatusBarSoon, { passive: true });
      window.addEventListener("resize", syncStatusBarSoon);
      const mo = new MutationObserver(syncStatusBarSoon);
      const appEl = document.getElementById("app");
      if (appEl) mo.observe(appEl, { childList: true });                                    // 화면이 바뀜
      mo.observe(document.body, { childList: true });                                       // 창(어둠막)이 뜨고 닫힘
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });   // 앱 어두운 모드
      syncStatusBarSoon();
      setTimeout(syncStatusBarSoon, 400);
    } catch (e) {}
  }, 0);
})();

// 영어 관용 비교용 정규화 — 대소문자·문장부호·스마트따옴표 차이는 정답으로 인정
function easyEnNorm(s) {
  return String(s || "").trim().normalize("NFC").toLowerCase()
    .replace(/[‘’“”]/g, "'")
    .replace(/[.,;:!?"'()\[\]–—-]/g, "");
}

// NIV 저작권 표기(Biblica 인용 조건) — 영어 모드 화면 하단, '영어' 도우미 버튼에 공통 사용
const NIV_ATTRIBUTION_TEXT = "NIV® Copyright © 1973, 1978, 1984, 2011 by Biblica, Inc. Used by permission.";
function nivAttributionHtml(verse) {
  if (!isEnMode(verse)) return "";
  return `<div class="niv-attribution">${NIV_ATTRIBUTION_TEXT}</div>`;
}


function renderTestScreen(verse, stage) {
  stopSpeaking(); // 화면 전환 시 읽어주기 정지
  const appEl = document.getElementById("app");
  const firstJourney = isFirstJourney();   // 첫 구절을 걷는 중에만 이정표를 보인다
  const en = isEnMode(verse);
  const tokens = verseText(verse).trim().split(/\s+/);

  const blankRatio = stage === 1 ? 0.25 : stage === 2 ? 0.65 : 1.0;
  const blankFlags = pickBlankIndices(tokens, blankRatio);

  const blanks = [];
  const wordsHtml = tokens
    .map((word, i) => {
      if (blankFlags[i]) {
        const blankIndex = blanks.length;
        blanks.push(word);
        // 영어는 글자폭이 좁아 em 기준이 과대 — ch 단위로 잰다
        const style = en ? `width:${Array.from(word).length + 2}ch` : `width:${Array.from(word).length + 1}em`;
        return `<input class="word-input" data-blank="${blankIndex}" data-answer="${word}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" style="${style}" />`;
      } else {
        return `<span class="word-fixed">${word}</span>`;
      }
    })
    .join(" ");

  const answerHtml = tokens
    .map((word, i) =>
      blankFlags[i] ? `<strong class="ans-word">${word}</strong>` : word
    )
    .join(" ");

  // 설교 연결: 주제(제목) 텍스트 + [영상보기][요약보기] 대등한 2버튼.
  // 구역 라벨이 이미 '설교'이므로 버튼에서는 '설교'를 반복하지 않는다.
  // 요약보기 버튼은 매칭되는 요약이 있을 때만 slot에 비동기로 채워진다.
  const sermonConnect = sermonConnectHtml(verse);

  // 3단계에 들어오면 곧바로 체크 가능(빈칸을 다 맞혀야 풀리는 잠금은 없앰) —
  // '반복해서 쓰기'를 켜둔 경우 정답 직후 곧장 다음 3단계로 자동 진행돼 버려서
  // 체크할 틈이 없었다. 처음부터 열어두면 그 틈에도 자유롭게 체크할 수 있다.
  const heartHtml = stage === 3 ? heartCheckHtml(verse) : "";

  // 3단계에만: '반복해서 쓰기' 토글. 켜두면 정답 후 자동으로 새 3단계가 나온다.
  const repeatHtml = stage === 3 ? `
        <label class="repeat-toggle" id="repeat-label">
          <input type="checkbox" id="repeat-check"${isRepeatPractice() ? " checked" : ""} />
          <span class="repeat-text">🔁 반복해서 쓰기</span>
          <span class="repeat-desc">외울 때까지, 정답을 맞히면 자동으로 다시 써요</span>
        </label>` : "";

  appEl.innerHTML = `
    <div class="test-screen${en ? " en" : ""}">
      <div class="test-card with-ref-banner">
        <div class="test-ref-sticky">${verseRefFull(verse)}</div>
        <div class="btn-row">
          <button class="answer-btn" id="show-answer-btn">보기</button>
          <button class="answer-btn" id="listen-answer-btn" aria-label="정답 음성으로 듣기">🔊 듣기</button>
          <button class="voice-btn" id="voice-toggle">🎤 암송</button>
          <button class="answer-btn mode-btn" id="mode-toggle">${isCardMode() ? "⌨️ 쓰기" : "👆 카드"}</button>
        </div>
        <div class="test-top">
          <div class="test-head">
            <div class="test-stage">${stage}단계${firstJourney ? stepDots(stage) : ""}</div>
          </div>
          <button class="back-btn" id="back-to-list-btn">${scAgentBackIs(verse.no) ? "← 답으로" : "← 목록으로"}</button>
        </div>
        ${firstJourney && stage === 1 ? `<div class="first-guide">세 걸음이면 이 말씀을 외우게 돼요</div>` : ""}
        <div class="test-sentence">${wordsHtml}</div>
        <div id="card-tray" class="card-tray"></div>
        <div id="answer-panel" class="answer-panel" hidden>
          <div class="answer-title">정답</div>
          <div class="answer-text">${answerHtml}</div>
          <button class="back-to-test-btn" id="back-to-test-btn">돌아가서 계속하기</button>
        </div>
        <div id="help-slot" class="help-slot"></div>
        ${repeatHtml}
        <div id="result-area"></div>
        ${heartHtml}

        <div id="voice-panel" class="voice-panel" hidden>
          <div class="voice-status" id="voice-status">🎙️ 듣고 있어요… <b>‘암송 종료’</b>를 누를 때까지 계속 들어요</div>
          <div class="voice-live" id="voice-live"></div>
        </div>
        <div id="voice-result" class="voice-result"></div>

        ${sermonConnect}
        ${nivAttributionHtml(verse)}
      </div>
    </div>
  `;

  initStickyRef();
  scrollPastBtnRow();
  document
    .getElementById("back-to-list-btn")
    .addEventListener("click", () => { stopSpeaking(); if (scAgentBackTo(verse.no)) return; renderVerseList(); });   // 💬 에이전트 「바로 외워 보기」로 온 구절이면 답 화면으로

  // 이 구절에 대응하는 설교 요약이 있으면 배너 아래에 '설교 요약 보기' 버튼을 채운다.
  fillSermonSummaryBtn(verse, stage);
  // 쉬운 풀이·기억법(있는 구절만)
  fillVerseHelp(verse);

  // '쓰기 ↔ 카드' 입력 방식 전환(설정 저장 후 화면 다시 그림)
  const modeBtn = document.getElementById("mode-toggle");
  if (modeBtn) {
    modeBtn.addEventListener("click", () => {
      setCardMode(!isCardMode());
      renderTestScreen(verse, stage);
    });
  }

  // '반복해서 쓰기' 토글 저장
  const repeatInput = document.getElementById("repeat-check");
  if (repeatInput) {
    repeatInput.addEventListener("change", () => setRepeatPractice(repeatInput.checked));
  }

  // "내 마음에 두었나이다" 체크/해제
  setupHeartCheck(verse);

  // 시각장애인 등을 위한 '정답 듣기'(TTS): 출처 + 본문을 음성으로 읽어준다.
  const listenBtn = document.getElementById("listen-answer-btn");
  if (listenBtn) {
    listenBtn.addEventListener("click", () => {
      if (window.speechSynthesis && window.speechSynthesis.speaking) {
        stopSpeaking(); // 재생 중이면 정지(토글)
        listenBtn.textContent = "🔊 듣기";
        return;
      }
      listenBtn.textContent = "⏹ 정지";
      speakText(`${verseRefFull(verse)}. ${verseText(verse)}`, () => {
        listenBtn.textContent = "🔊 듣기";
      }, 1, verseTtsLang(verse));
    });
  }

  setupAnswerToggle();
  setupAutoCheck(verse, stage);
  setupVoice(verse, stage);
  if (memoVariant()) applyMemoLayout(verse, stage);   // 🧪 암송 화면 시안 미리보기(MEMO_KEY) — 이 기기만
}

// ── 🧪 암송 화면 시안 꼴로 옮겨 담기(위 MEMO_KEY 주석) ─────────────────────────────
//   단추 자신(id · 연결)은 그대로 옮기기만 한다. 글자가 바뀌는 단추(🔊 듣기 ↔ ⏹ 정지 · 🎤 암송 ↔ ■ 종료)는 지켜보다가 아이콘·이름을 다시 그린다.
//   그림 · 설교 영상 단추는 원래 자리(도우미 줄의 🖼️ 그림 · 설교 상자의 영상보기)를 대신 눌러 주는 단추다 — 그 자리가 없으면 숨는다.
const MM_ICON = {
  back: "M15 6l-6 6 6 6",
  chev: "M9 6l6 6-6 6",
  check: "M5 12l5 5 9-10",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  speaker: "M11 5 6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13",
  mic: "M12 15a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v7a3 3 0 0 0 3 3zM19 11a7 7 0 0 1-14 0M12 18v3",
  image: "M4 5h16v14H4zM4 16l5-5 5 5M14 14l2-2 4 4M15.5 9h.01",
  tv: "M3 6h18v12H3zM10 9.5v5l4-2.5z",
  keyboard: "M3 6h18v12H3zM7 10h.01M11 10h.01M15 10h.01M7 14h10",
  cards: "M9 3h10a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM5 7v12a2 2 0 0 0 2 2h9",
  stop: "M7 7h10v10H7z",
  // 말씀 도전 A안(applyChallengeA) — 시안 A-challenge.dc.html ICONS
  flame: "M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-4-1-6 1-9z",
  bulb: "M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z",
  shuffle: "M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5",
  book: "M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z",
  trophy: "M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4",
  repeat: "M17 2l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3",   // 🔁 복습
  share: "M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13",   // 말씀 나누기(완료 카드)
};
function mmSvg(name) {
  return `<svg class="mm-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${MM_ICON[name]}"/></svg>`;
}
const MM_LABEL = {
  a: { show: "보기", listen: "듣기", voice: "말하기", img: "그림", sermon: "설교 영상" },
  b: { show: "보기", listen: "듣기", voice: "말하기", img: "그림", sermon: "설교 영상" },
  c: { show: "정답 보기", listen: "들어 보기", voice: "말로 하기", img: "그림 보기", sermon: "설교 영상" },
};
// 단계 안내 — 빈칸 비율(1단계 25% · 2단계 65% · 3단계 전부)과 맞는 말만(스킬 copy-truth)
const MM_NOTE = {
  a: { 1: "빈칸 맛보기 · 몇 낱말만 비어 있어요", 2: "빈칸이 많아졌어요 · 차례대로 채워 보세요", 3: "전체 암송 · 말씀 전부를 채워요" },
  b: { 1: "빈칸 맛보기", 2: "빈칸이 많아졌어요", 3: "전체 암송" },
  c: { 1: "빈칸 맛보기", 2: "빈칸이 많아졌어요", 3: "전부 외워 써요" },
};
// 옛 단추를 시안 꼴(선 아이콘 + 이름)로. 옛 코드가 글자를 바꾸면 따라간다(⚠️ 그 코드는 글자로 상태를 읽지 않는다 — setupVoice 는 class 로 가른다)
function mmTool(btn, icon, label) {
  if (!btn) return;
  btn.classList.add("mm-tool");
  const sync = () => {
    const raw = btn.textContent;
    if (btn.dataset.mmRaw === raw) return;   // 방금 여기서 그린 것
    const stop = /정지|종료/.test(raw);
    btn.classList.toggle("mm-stop", stop);
    btn.innerHTML = mmSvg(stop ? "stop" : icon) + `<span class="mm-lb">${stop ? (raw.includes("종료") ? "종료" : "정지") : label}</span>`;
    btn.dataset.mmRaw = btn.textContent;
  };
  sync();
  new MutationObserver(sync).observe(btn, { childList: true, characterData: true, subtree: true });
}
function mmProxy(cls, icon, label, find, after) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "mm-tool " + cls;
  b.innerHTML = mmSvg(icon) + `<span class="mm-lb">${label}</span>`;
  b.addEventListener("click", () => { const t = find(); if (!t) return; t.click(); if (after) after(); });
  b.hidden = !find();
  return b;
}
// 빈칸 폭을 조금 좁힌다(친구 2026-10-14 「글자가 커서 한 줄에 단어가 하나밖에 안 들어가 너무 길어져요」) — 옛 코드는 「글자 수 + 1」em.
//   시안에서는 「+ 0.6」em(한글만 · 영어는 ch 단위 그대로 · 「구절 먼저 쓰기」 칸은 제 계산 그대로). 글씨 크기는 CSS(「말씀 상자 줄이기」)가 줄인다.
function mmTightBlanks(scr) {
  if (!scr || scr.classList.contains("en")) return;
  scr.querySelectorAll(".test-sentence .word-input:not(.ref-input)").forEach((inp) => {
    const n = Array.from(inp.dataset.answer || "").length;
    if (n) inp.style.width = (n + 0.6) + "em";
  });
}
// 시안의 머리 줄(.mm-head — 「‹ 목록으로」 · 도전은 「‹ 첫 화면 · 말씀 도전 · 남은 빈칸」)은 위 구절 띠 바로 밑에 고정한다.
//   ⚠️ position: sticky 는 이 앱에서 안 먹는다 — html · body 의 overflow-x: hidden(아이폰 옆 튕김 막이)이 body 를 스크롤 상자로 만들어
//      sticky 가 body 기준이 된다(2026-10-14 재 보니 머리 줄이 그대로 위로 사라졌다). 그래서 위 띠와 같은 방식 — position: fixed +
//      그 높이만큼 카드 위 여백을 늘린다(높이는 글씨 크기 · 줄바꿈에 따라 달라 그린 뒤 잰다).
function mmPlaceHead() {
  const scr = document.querySelector("#app .test-screen[data-memo]");
  const head = scr && scr.querySelector(".mm-head");
  const card = scr && scr.querySelector(".test-card");
  if (!head || !card || scr.classList.contains("pg-a")) return;   // 내 안에 거하는 말씀 — 머리 줄을 고정하지 않는다(applyPassageA)
  if (!card.dataset.basePad) card.dataset.basePad = String(parseFloat(getComputedStyle(card).paddingTop) || 50);   // 위 띠 자리(아이폰 앱 90)
  // 시안이 띠 글씨를 키웠을 수 있다(C) — 띠 아래 끝을 지금 다시 잰다(initStickyRef 는 그리기 전에 쟀다)
  const ref = scr.querySelector(".test-ref-sticky");
  if (ref && window.visualViewport) document.documentElement.style.setProperty("--ref-bottom", (ref.getBoundingClientRect().bottom - window.visualViewport.offsetTop) + "px");
  // 띠가 옛 높이(약 44px)보다 커진 만큼 더 비운다 — 아이폰 앱은 띠를 앱이 그려(글씨 크기와 상관없이 같은 높이) 웹 띠 높이를 보지 않는다
  const extra = document.body.classList.contains("native-app-hide-ref") ? 0 : Math.max(0, (ref ? ref.getBoundingClientRect().height : 0) - 44);
  card.style.paddingTop = (Number(card.dataset.basePad) + extra + head.offsetHeight + 8) + "px";
}
// 늘 보이는 머리 줄의 아래 끝(화면 위에서부터 px) — 처음 스크롤 · 카드 상자 맞추기가 이 아래부터 잰다. 머리 줄이 없으면 띠 자리
function mmStickyBottom(scr) {
  const head = scr && scr.querySelector(".mm-head");
  if (head) {
    const t = parseFloat(getComputedStyle(head).top);
    if (Number.isFinite(t)) return t + head.offsetHeight;
  }
  const card = scr && scr.querySelector(".test-card");
  return (card && parseFloat(getComputedStyle(card).paddingTop)) || 50;
}
// 카드로 채울 때 화면이 오르내리지 않게(2026-10-14 친구 「칠 때마다 입력 화면으로 이동이 되어서 화면 움직임이 많습니다」).
//   말씀 상자 + 「쓰기|카드」 줄 + 카드 쟁반이 한 화면에 들어가도록 말씀 상자 높이를 줄이고 그 안에서만 스크롤한다 —
//   다음 빈칸으로 넘어갈 때 옛 코드의 scrollIntoView(nearest)가 상자 안만 움직이고 창(카드 쟁반)은 제자리다.
//   다 들어가면 아무것도 안 한다. 쓰기(키보드)는 그대로. 크기는 그린 뒤 실제로 잰다(폰 높이 · 글씨 크기 · 말씀 길이가 다 다르다).
function mmFitCardBox() {
  mmPlaceHead();
  const scr = document.querySelector("#app .test-screen[data-memo]");
  const sen = scr && scr.querySelector(".test-sentence");
  if (!sen) return;
  sen.classList.remove("mm-cardbox");
  sen.style.maxHeight = "";
  const tray = scr.querySelector("#card-tray");
  if (scr.classList.contains("mm-done")) return;   // 마친 뒤 — 쟁반은 숨었고 완료 카드가 그 자리에(mmDoneCard)
  if (!isCardMode() || !tray || !tray.children.length) return;
  const top = mmStickyBottom(scr);                                    // 위 띠 + 늘 보이는 머리 줄(「‹ 목록으로」)
  const nav = scr.querySelector(".mm-nav");                          // B 의 아래 도구 줄
  const avail = window.innerHeight - top - 8 - (nav ? nav.offsetHeight : 0) - 8;
  const r1 = sen.getBoundingClientRect(), r2 = tray.getBoundingClientRect();
  const total = r2.bottom - r1.top;
  if (total <= avail) return;
  const lineH = parseFloat(getComputedStyle(sen).lineHeight) || 46;
  const maxH = Math.max(Math.round(lineH * 2 + 28), Math.floor(r1.height - (total - avail)));
  if (maxH >= r1.height) return;
  sen.style.maxHeight = maxH + "px";
  sen.classList.add("mm-cardbox");
  const next = sen.querySelector(".word-input:not([disabled])");   // 이미 채운 뒤 다시 그려졌으면 다음 빈칸이 보이게
  if (next) sen.scrollTop = Math.max(0, next.offsetTop - sen.offsetTop - 8);
}
window.addEventListener("resize", () => { if (document.querySelector("#app .test-screen[data-memo]")) mmFitCardBox(); });
// rerender — 미리보기 줄의 「원래 화면으로」가 다시 그릴 함수(기본 renderTestScreen).
//   ⚠️ 네비게이토(주제별 성경암송 · js/navi.js)는 자기 함수를 넘긴다 — 주간 화면 함수는 전역 verses(주간)에 묶여 있다(docs/notes/navigators.md)
function applyMemoLayout(verse, stage, rerender) {
  const v = memoVariant();
  const scr = document.querySelector("#app .test-screen");
  const card = scr && scr.querySelector(".test-card");
  if (!v || !card) return;
  scr.dataset.memo = v;
  scr.classList.add("memo-" + v);
  const L = MM_LABEL[v];
  const cardMode = isCardMode();
  const sticky = card.querySelector(".test-ref-sticky");
  const btnRow = card.querySelector(".btn-row");
  const sentence = card.querySelector(".test-sentence");
  const modeBtn = document.getElementById("mode-toggle");
  const back = document.getElementById("back-to-list-btn");
  if (!sticky || !btnRow || !sentence) return;

  // 0) 미리보기 표시 줄 — 기본이 옛 화면(MEMO_LAYOUT "old")인데 이 기기만 A 를 볼 때만(모두의 화면에는 없다)
  const bar = document.createElement("div");
  bar.className = "hb-bar mm-bar";
  bar.innerHTML = `<span>🧪 새 암송 화면 미리보기 · 이 기기에서만</span><span class="mm-pick"><button type="button" data-v="">원래 화면으로</button></span>`;
  bar.querySelector("button[data-v]").addEventListener("click", () => {
    try { localStorage.removeItem(MEMO_KEY); } catch (e) {}
    if (rerender) rerender(); else renderTestScreen(verse, stage);
  });

  // 1) 머리 — 「목록」 + 단계(B 는 한 줄 · A · C 는 두 줄)
  const head = document.createElement("div");
  head.className = "mm-head";
  if (back) {
    back.classList.add("mm-back");
    back.innerHTML = mmSvg("back") + "<span>" + (scAgentBackIs(verse && verse.no) ? "답으로" : "목록으로") + "</span>";   // 셋 다 「목록으로」(친구 2026-10-14 — 처음엔 A 「목록」 · B 아이콘만) · 💬 에이전트에서 온 구절이면 「답으로」(아이폰 띠 단추도 이 글을 읽는다)
    head.appendChild(back);
  }
  const steps = document.createElement("div");
  steps.className = "mm-steps";
  const note = MM_NOTE[v][stage] || "";
  if (v === "a") {
    steps.innerHTML = `<div class="mm-seg3">${[1, 2, 3].map((k) =>
      `<span class="${k === stage ? "cur" : k < stage ? "past" : ""}">${k < stage ? mmSvg("check") : ""}${k}단계</span>`).join("")}</div>` +
      `<div class="mm-note">${note}</div>`;
  } else if (v === "b") {
    steps.innerHTML = `<b class="mm-st">${stage}단계</b><span class="mm-dots" aria-hidden="true">${[1, 2, 3].map((k) =>
      `<i class="${k <= stage ? "on" : ""}"></i>`).join("")}</span><span class="mm-note">${note}</span>`;
  } else {
    steps.innerHTML = `<div class="mm-steprow"><span class="mm-st">${stage}단계 <span>/ 3단계</span></span><span class="mm-note">${note}</span></div>` +
      `<div class="mm-bars" aria-hidden="true">${[1, 2, 3].map((k) => `<i class="${k <= stage ? "on" : ""}"></i>`).join("")}</div>`;
  }
  if (memoPreviewing()) { sticky.after(bar); bar.after(head); } else sticky.after(head);
  if (v === "b") head.appendChild(steps); else head.after(steps);

  // 2) 도구 — 보기 · 듣기 · 말하기(+ 그림 · 설교 영상 · 쓰기/카드)
  mmTool(document.getElementById("show-answer-btn"), "eye", L.show);
  mmTool(document.getElementById("listen-answer-btn"), "speaker", L.listen);
  mmTool(document.getElementById("voice-toggle"), "mic", L.voice);
  const imgFind = () => document.querySelector('#help-slot .help-btn[data-k="img"]');
  const imgProxy = mmProxy("mm-img", "image", L.img, imgFind, () => setTimeout(() => {
    const hb = document.getElementById("help-body");
    if (hb && !hb.hidden) hb.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, 80));
  const helpSlot = document.getElementById("help-slot");   // 도우미 줄은 늦게 채워진다(fillVerseHelp — 설교 자료를 받은 뒤)
  if (helpSlot) new MutationObserver(() => { imgProxy.hidden = !imgFind(); }).observe(helpSlot, { childList: true });
  const sermonProxy = mmProxy("mm-sermon", "tv", L.sermon, () => card.querySelector(".sermon-connect .sc-watch"));
  btnRow.classList.add("mm-tools");
  if (modeBtn) modeBtn.classList.add("mm-hide");   // A · B 는 빈칸 아래 「쓰기 / 카드」로 · C 는 아래에서 다시 보인다
  if (v === "a") {
    btnRow.appendChild(imgProxy);
    steps.after(btnRow);
  } else if (v === "b") {
    btnRow.appendChild(imgProxy);
    btnRow.appendChild(sermonProxy);
    const nav = document.createElement("nav");
    nav.className = "mm-nav";
    nav.setAttribute("aria-label", "암송 도구");
    nav.appendChild(btnRow);
    scr.appendChild(nav);
  } else {
    const order = [document.getElementById("listen-answer-btn"), document.getElementById("show-answer-btn"),
      document.getElementById("voice-toggle"), imgProxy, sermonProxy, modeBtn].filter(Boolean);
    order.forEach((b) => btnRow.appendChild(b));
    if (modeBtn) {
      modeBtn.classList.remove("mm-hide");
      modeBtn.classList.add("mm-tool");
      modeBtn.innerHTML = mmSvg(cardMode ? "keyboard" : "cards") + `<span class="mm-lb">${cardMode ? "키보드로 쓰기" : "카드로 채우기"}</span>`;
    }
    const vr = document.getElementById("voice-result");
    (vr || sentence).after(btnRow);
  }

  // 3) 쓰기 · 카드 고르기 — 빈칸 바로 아래(A 는 둘 중 하나 · B 는 다른 쪽으로 가는 단추 · C 는 아래 도구 칸)
  if (v !== "c") {
    const row = document.createElement("div");
    row.className = "mm-inrow";
    row.innerHTML = `<span class="mm-inlabel">${cardMode ? "낱말을 눌러 채워요" : "빈칸에 낱말을 써요"}</span>` + (v === "a"
      ? `<span class="mm-seg" role="group" aria-label="입력 방법"><button type="button" data-m="0" aria-pressed="${!cardMode}">쓰기</button><button type="button" data-m="1" aria-pressed="${cardMode}">카드</button></span>`
      : `<button type="button" class="mm-pill" data-m="${cardMode ? 0 : 1}">${cardMode ? "키보드로 쓰기" : "카드로 채우기"}</button>`);
    row.querySelectorAll("button[data-m]").forEach((b) => b.addEventListener("click", () => {
      if ((b.dataset.m === "1") !== isCardMode() && modeBtn) modeBtn.click();   // 옛 단추가 저장하고 다시 그린다
    }));
    sentence.after(row);
  } else if (cardMode) {
    const lab = document.createElement("div");
    lab.className = "mm-inlabel mm-inlabel-c";
    lab.textContent = "낱말을 차례대로 누르세요";
    sentence.after(lab);
  }

  // 4) 3단계 — 「반복해서 쓰기」·「마음에 둠」을 한 상자에
  const rep = document.getElementById("repeat-label");
  const heart = document.getElementById("heart-label");
  if (rep || heart) {
    const box = document.createElement("div");
    box.className = "mm-checks";
    (rep || heart).before(box);
    if (rep) box.appendChild(rep);
    if (heart) box.appendChild(heart);
    const rt = rep && rep.querySelector(".repeat-text");
    if (rt) rt.textContent = "반복해서 쓰기";   // 🔁 는 뺀다(시안은 이모지 대신 선 아이콘 · 체크 상자가 뜻을 말한다)
  }

  // 5) 설교 영상 — A 는 줄 단추 하나로(B · C 는 도구 칸의 「설교 영상」이 대신하고 상자에는 제목 · 요약보기만 남는다)
  const watch = card.querySelector(".sermon-connect .sc-watch");
  if (v === "a" && watch) {
    watch.classList.add("mm-row");
    watch.innerHTML = mmSvg("tv") + `<span>이 말씀의 설교 영상</span>` + mmSvg("chev");
  }
  // 6) 마친 뒤 — 결과 자리(#result-area)를 쟁반 바로 뒤로(마치면 쟁반이 숨어 말씀 바로 아래가 된다) · 채워지면 완료 카드(mmDoneCard)
  const rs = document.getElementById("result-area");
  const tray = document.getElementById("card-tray");
  if (v === "a" && rs && tray) {
    tray.after(rs);
    new MutationObserver(() => mmDoneCard(scr, rs, stage)).observe(rs, { childList: true });
    mmDoneCard(scr, rs, stage);
  }
  mmTightBlanks(scr);
  mmFitCardBox();
  try { document.fonts.ready.then(mmFitCardBox); } catch (e) {}
}

// ── ✅ 단계 완료 창 A안(2026-10-14 친구 「창은 그대로 · 옷만 A」) — 주간 showStageDoneModal · 주제별 nvStageModal 이 함께 쓴다.
//   창(가운데 · Enter 한 번 · 바깥 탭 닫기)과 단추 id · 연결은 그대로 두고 그림 글자와 이름만 A 꼴로 바꾼다(스위치 MEMO_LAYOUT).
//   ⚠️ 창을 화면 안 카드로 바꾸지 않는다 — 아래에 작은 단추만 뜨면 다 외우고도 끝난 줄 모르고 앉아 계셨다(docs/notes/memorize-flow.md).
//   쉴만한 물가 창(js/psalm.js)은 같은 .stage-done 을 쓰지만 제 꼴이라 부르지 않는다.
function applyStageDoneA(wrap, stage) {
  if (memoVariant() !== "a" || !wrap) return;
  wrap.classList.add("sd-a");
  const ic = wrap.querySelector(".cheer-icon");
  if (ic) ic.innerHTML = `<span class="sd-a-ic">${mmSvg("check")}</span>`;
  const t = wrap.querySelector(".cheer-ref");
  if (t && stage < 3) t.textContent = `${stage}단계를 마쳤어요`;   // 상태 이름 「1단계 마침」과 같은 결(옛 「1단계 완료!」)
  const main = wrap.querySelector(".cheer-ok");
  if (main) main.innerHTML = `<span>${boardEsc(main.textContent.replace(/^\s*↺\s*/, "").replace(/\s*▶\s*$/, ""))}</span>` + mmSvg("chev");
  const ch = wrap.querySelector(".sd-challenge");
  const t0 = ch && ch.firstChild;
  if (t0 && t0.nodeType === 3) { t0.data = t0.data.replace(/^\s*🔥\s*/u, ""); ch.insertAdjacentHTML("afterbegin", mmSvg("flame")); }
}

// ── 3단계(또는 1 · 2단계)를 마친 뒤 화면에 남는 줄 — A 는 말씀 바로 아래 완료 카드로(2026-10-14 친구 「완료 카드로 묶기」).
//   결과 자리(#result-area)는 옛 코드가 채운다(주간 checkAllComplete · renderCompleteNav · 음성 · 주제별 nvStageDone · nvCompleteNav) —
//   어느 길로 채워지든 여기서 보고 옷만 입힌다: 다 쓴 카드 쟁반 · 「쓰기 | 카드」 줄은 숨기고(.mm-done) 초록 ✓ 제목을 단다.
//   이전 · 다음의 뜻(목록 차례)과 단추 id · 연결은 그대로다.
function mmDoneCard(scr, rs, stage) {
  const done = !!rs.querySelector(".next-btn, .complete-nav");
  scr.classList.toggle("mm-done", done);
  rs.classList.toggle("mm-donecard", done);
  if (!done) { const old = rs.querySelector(".mm-done-t"); if (old) old.remove(); return; }
  let first = false;
  if (!rs.querySelector(".mm-done-t")) {
    const t = document.createElement("div");
    t.className = "mm-done-t";
    t.innerHTML = mmSvg("check") + `<span>${stage < 3 ? `${stage}단계를 마쳤어요` : "다 외우셨어요"}</span>`;
    rs.prepend(t);
    first = true;
  }
  rs.querySelectorAll(".next-btn:not(.mm-dd)").forEach((b) => {
    b.classList.add("mm-dd");
    b.innerHTML = `<span>${stage + 1}단계로 계속하기</span>` + mmSvg("chev");
  });
  rs.querySelectorAll(".complete-nav:not(.mm-dd)").forEach((nav) => {
    nav.classList.add("mm-dd");
    const bs = nav.querySelectorAll(".nav3-btn");
    if (bs[0]) bs[0].innerHTML = mmSvg("back") + "<span>이전</span>";
    if (bs[2]) bs[2].innerHTML = "<span>다음</span>" + mmSvg("chev");
  });
  rs.querySelectorAll(".share-brag:not(.mm-dd)").forEach((b) => {
    b.classList.add("mm-dd");
    b.innerHTML = mmSvg("share") + "<span>말씀 나누기</span>";
  });
  mmFitCardBox();
  // 긴 말씀이면 카드 상자 제한이 풀리며 완료 카드가 화면 아래로 밀린다 — 창 뒤에서 미리 보이게 내려 둔다(창을 닫으면 바로 보인다)
  if (first) requestAnimationFrame(() => { try { rs.scrollIntoView({ block: "nearest" }); } catch (e) {} });
}

// ── 🧪 말씀 도전 A안(2026-10-14 친구 「A 안으로 암송도전도 만들어 주세요」 · 시안 A-challenge.dc.html) ─────────────
//   암송 화면 미리보기에서 A 를 고른 기기만(memoVariant() === "a" — 설정 → 🔒 관리 페이지 또는 ?memo=a). B · C 는 도전 시안이 없어 원래 화면.
//   renderChallenge 가 다 그린 뒤 옮겨 담는다 — 힌트 · 다른 말씀 · 카드 · 채점 · 어려운 도전 · 구절 먼저 쓰기 · 기록은 옛 코드 그대로.
//   옷은 암송 A 와 같은 규칙(.test-screen[data-memo="a"]) — 도구 칸 · 말씀 상자 · 쓰기|카드 · 마음에 둠 상자 · 설교 줄.
//   ⚠️ 「구절 먼저 쓰기」를 켠 분은 구절 빈칸이 단계 표지(.test-top) 안에 있다 — 그 줄은 숨기지 않는다(.mm-ref).
//   ⚠️ 어려운 도전(.hard-blank)은 밑줄 · 다음 칸 바탕을 지운다(A 의 「다음 빈칸」 칠하기가 빈칸 자리를 알려 주지 않게).
function applyChallengeA(verse, hard) {
  if (memoVariant() !== "a") return;
  const scr = document.querySelector("#app .test-screen");
  const card = scr && scr.querySelector(".test-card");
  if (!card) return;
  const sticky = card.querySelector(".test-ref-sticky");
  const btnRow = card.querySelector(".btn-row");
  const sentence = card.querySelector(".test-sentence");
  const modeBtn = document.getElementById("ch-mode-toggle");
  const exit = document.getElementById("ch-exit");
  const remain = document.getElementById("ch-remain");
  if (!sticky || !btnRow || !sentence) return;
  scr.dataset.memo = "a";
  scr.classList.add("memo-a", "mm-ch");
  if (card.querySelector(".ref-input")) scr.classList.add("mm-ref");
  const cardMode = isCardMode();

  // 0) 미리보기 표시 줄 — 이 기기만 A 를 볼 때만(모두의 화면이 A 면 없다)
  const bar = document.createElement("div");
  bar.className = "hb-bar mm-bar";
  bar.innerHTML = `<span>🧪 새 도전 화면 미리보기 · 이 기기에서만</span><span class="mm-pick"><button type="button" id="mm-ch-off">원래 화면으로</button></span>`;
  bar.querySelector("#mm-ch-off").addEventListener("click", () => {
    try { localStorage.removeItem(MEMO_KEY); } catch (e) {}
    stopSpeaking();
    renderChallenge(verse, hard);
  });

  // 1) 머리 — 「‹ 첫 화면」 · 🔥 말씀 도전(어려운 도전) · 남은 빈칸
  const head = document.createElement("div");
  head.className = "mm-head mm-ch-head";
  if (exit) {
    exit.classList.add("mm-back");
    exit.innerHTML = mmSvg("back") + "<span>첫 화면</span>";   // 옛 「← 뒤로」도 첫 화면으로 간다(renderSummary)
    head.appendChild(exit);
  }
  const title = document.createElement("div");
  title.className = "mm-ch-title" + (hard ? " hard" : "");
  title.innerHTML = mmSvg("flame") + `<span>${hard ? "어려움" : "말씀"}</span>`;   // 한 줄로 「🔥 말씀 · 빈칸 N개」 · 어려운 도전은 「🔥 어려움」(「어려운 도전」은 폰에서 「어려운…」으로 잘렸다 — 친구 2026-10-14)
  head.appendChild(title);
  if (remain) { mmShortRemain(remain); head.appendChild(remain); }
  if (memoPreviewing()) { sticky.after(bar); bar.after(head); } else sticky.after(head);

  // 2) 도구 칸 — 힌트 · 다른 말씀 · 말하기 · 그림
  mmTool(document.getElementById("hint-btn"), "bulb", "힌트");
  mmTool(document.getElementById("ch-shuffle"), "shuffle", "다른 말씀");
  mmTool(document.getElementById("voice-toggle"), "mic", "말하기");
  const imgFind = () => document.querySelector('#help-slot .help-btn[data-k="img"]');
  const imgProxy = mmProxy("mm-img", "image", "그림", imgFind, () => setTimeout(() => {
    const hb = document.getElementById("help-body");
    if (hb && !hb.hidden) hb.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, 80));
  const helpSlot = document.getElementById("help-slot");
  if (helpSlot) new MutationObserver(() => { imgProxy.hidden = !imgFind(); }).observe(helpSlot, { childList: true });
  btnRow.removeAttribute("style");   // 옛 줄의 인라인 flex-wrap
  btnRow.classList.add("mm-tools");
  btnRow.appendChild(imgProxy);
  if (modeBtn) modeBtn.classList.add("mm-hide");

  // 3) 쓰기 | 카드 — 말씀 상자 바로 아래
  const row = document.createElement("div");
  row.className = "mm-inrow";
  row.innerHTML = `<span class="mm-inlabel">${cardMode ? "낱말을 눌러 채워요" : "빈칸에 낱말을 써요"}</span>` +
    `<span class="mm-seg" role="group" aria-label="입력 방법"><button type="button" data-m="0" aria-pressed="${!cardMode}">쓰기</button><button type="button" data-m="1" aria-pressed="${cardMode}">카드</button></span>`;
  row.querySelectorAll("button[data-m]").forEach((b) => b.addEventListener("click", () => {
    if ((b.dataset.m === "1") !== isCardMode() && modeBtn) modeBtn.click();   // 옛 단추가 저장하고 다시 그린다
  }));
  sentence.after(row);

  // 4) 마음에 둠 — 한 상자
  const heart = document.getElementById("heart-label");
  if (heart) {
    const box = document.createElement("div");
    box.className = "mm-checks";
    heart.before(box);
    box.appendChild(heart);
  }

  // 5) 설교 영상 — 줄 단추
  const watch = card.querySelector(".sermon-connect .sc-watch");
  if (watch) {
    watch.classList.add("mm-row");
    watch.innerHTML = mmSvg("tv") + `<span>이 말씀의 설교 영상</span>` + mmSvg("chev");
  }
  mmTightBlanks(scr);
  mmFitCardBox();
  try { document.fonts.ready.then(mmFitCardBox); } catch (e) {}
}

// 옛 코드가 넣는 「남은 빈칸 N개」·「모두 맞혔어요! 🎉」를 머리 줄 한 줄에 들어가게 「빈칸 N개」·「다 맞혔어요」로(도전 · 복습)
function mmShortRemain(remain) {
  const short = () => {
    const t = remain.textContent;
    const s = /남은 빈칸 (\d+)개/.test(t) ? t.replace(/남은 빈칸 (\d+)개/, "빈칸 $1개") : (/모두 맞혔어요/.test(t) ? "다 맞혔어요" : t);
    if (s !== t) remain.textContent = s;
  };
  short();
  new MutationObserver(short).observe(remain, { childList: true, characterData: true, subtree: true });
}

// 🔁 복습 화면 A안(2026-10-14 친구 — 암송 · 도전과 같은 옷 · 같은 스위치 MEMO_LAYOUT) — renderReview 가 다 그린 뒤 옮겨 담는다.
//   채점 · 카드 · 음성 · 기록(review-*) · 다음 구절로 넘어가기는 옛 코드 그대로(docs/notes/memorize-flow.md 「복습을 review- 로」).
//   머리 줄은 도전 A 와 같다 — 왼쪽 「🔁 복습 1/3 · 빈칸 N개」(글) · 오른쪽 「‹ 첫 화면」(옛 「← 뒤로」도 첫 화면으로 갔다).
function applyReviewA(queue, idx) {
  if (!memoVariant()) return;
  const scr = document.querySelector("#app .test-screen");
  const card = scr && scr.querySelector(".test-card");
  if (!card) return;
  const sticky = card.querySelector(".test-ref-sticky");
  const btnRow = card.querySelector(".btn-row");
  const sentence = card.querySelector(".test-sentence");
  const modeBtn = document.getElementById("rv-mode-toggle");
  const exit = document.getElementById("rv-exit");
  const remain = document.getElementById("ch-remain");
  if (!sticky || !btnRow || !sentence) return;
  scr.dataset.memo = "a";
  scr.classList.add("memo-a", "mm-ch", "mm-rv");
  const cardMode = isCardMode();

  const bar = document.createElement("div");
  bar.className = "hb-bar mm-bar";
  bar.innerHTML = `<span>🧪 새 복습 화면 미리보기 · 이 기기에서만</span><span class="mm-pick"><button type="button" id="mm-rv-off">원래 화면으로</button></span>`;
  bar.querySelector("#mm-rv-off").addEventListener("click", () => {
    try { localStorage.removeItem(MEMO_KEY); } catch (e) {}
    stopSpeaking();
    renderReview(queue, idx);
  });

  const head = document.createElement("div");
  head.className = "mm-head mm-ch-head";
  if (exit) {
    exit.classList.add("mm-back");
    exit.innerHTML = mmSvg("back") + "<span>첫 화면</span>";
    head.appendChild(exit);
  }
  const title = document.createElement("div");
  title.className = "mm-ch-title";
  title.innerHTML = mmSvg("repeat") + `<span>복습 ${idx + 1}/${queue.length}</span>`;
  head.appendChild(title);
  if (remain) { mmShortRemain(remain); head.appendChild(remain); }
  if (memoPreviewing()) { sticky.after(bar); bar.after(head); } else sticky.after(head);

  mmTool(document.getElementById("show-answer-btn"), "eye", "보기");
  mmTool(document.getElementById("listen-answer-btn"), "speaker", "듣기");
  mmTool(document.getElementById("voice-toggle"), "mic", "말하기");
  const imgFind = () => document.querySelector('#help-slot .help-btn[data-k="img"]');
  const imgProxy = mmProxy("mm-img", "image", "그림", imgFind, () => setTimeout(() => {
    const hb = document.getElementById("help-body");
    if (hb && !hb.hidden) hb.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, 80));
  const helpSlot = document.getElementById("help-slot");
  if (helpSlot) new MutationObserver(() => { imgProxy.hidden = !imgFind(); }).observe(helpSlot, { childList: true });
  btnRow.classList.add("mm-tools");
  btnRow.appendChild(imgProxy);
  if (modeBtn) modeBtn.classList.add("mm-hide");

  const row = document.createElement("div");
  row.className = "mm-inrow";
  row.innerHTML = `<span class="mm-inlabel">${cardMode ? "낱말을 눌러 채워요" : "빈칸에 낱말을 써요"}</span>` +
    `<span class="mm-seg" role="group" aria-label="입력 방법"><button type="button" data-m="0" aria-pressed="${!cardMode}">쓰기</button><button type="button" data-m="1" aria-pressed="${cardMode}">카드</button></span>`;
  row.querySelectorAll("button[data-m]").forEach((b) => b.addEventListener("click", () => {
    if ((b.dataset.m === "1") !== isCardMode() && modeBtn) modeBtn.click();
  }));
  sentence.after(row);

  const heart = document.getElementById("heart-label");
  if (heart) {
    const box = document.createElement("div");
    box.className = "mm-checks";
    heart.before(box);
    box.appendChild(heart);
  }
  const watch = card.querySelector(".sermon-connect .sc-watch");
  if (watch) {
    watch.classList.add("mm-row");
    watch.innerHTML = mmSvg("tv") + `<span>이 말씀의 설교 영상</span>` + mmSvg("chev");
  }
  mmTightBlanks(scr);
  mmFitCardBox();
  try { document.fonts.ready.then(mmFitCardBox); } catch (e) {}
}

// 도전 완료 화면 A안 — 단추·연결은 옛 화면 그대로, 모양만(불꽃 동그라미 · 금색 「한 번 더 도전」 · 자동 계속은 켜고 끄는 줄 · 순위는 줄 단추)
function applyChallengeDoneA() {
  if (memoVariant() !== "a") return;
  const c = document.querySelector("#app .cd-card");
  if (!c) return;
  c.classList.add("cd-a");
  const em = c.querySelector(".cd-emoji");
  if (em) em.innerHTML = `<span class="cd-a-ic">${mmSvg("flame")}</span>`;
  const help = c.querySelector(".cd-help-note");
  if (help) help.innerHTML = "힌트를 보고 맞히셨네요.<br>한 번 더 익혀 두면 다음엔 힌트 없이 됩니다.";
  const relearn = document.getElementById("cd-relearn");
  if (relearn) relearn.innerHTML = mmSvg("book") + "<span>이 말씀 다시 암송하기</span>";
  const again = document.getElementById("cd-again");
  if (again) again.innerHTML = mmSvg("flame") + "<span>한 번 더 도전</span>";
  const auto = document.getElementById("cd-auto-label");
  const rank = document.getElementById("cd-rank");
  if (auto) {
    const box = document.createElement("div");
    box.className = "cd-a-box";
    auto.before(box);
    box.appendChild(auto);
    const t = auto.querySelector(".repeat-text");
    if (t) t.textContent = "자동으로 계속 도전하기";
    const d = auto.querySelector(".repeat-desc");
    if (d) d.textContent = "켜면 이 화면 없이 바로 다음 도전으로 넘어가요";
    if (rank) {
      rank.classList.add("cd-a-row");
      rank.innerHTML = mmSvg("trophy") + "<span>도전 순위 보기</span>" + mmSvg("chev");
      box.appendChild(rank);
    }
  }
}

// ------------------------------------------------------------
// 음성 합성(TTS) — 구절을 한국어로 읽어준다(설치·권한 불필요)
// ------------------------------------------------------------
const SPEAK_RATE = 0.7; // 기본 읽기 속도(낮을수록 느림)
const TTS_RATE_KEY = "tts-rate"; // 사용자가 설정 화면에서 고른 듣기 속도
function getSpeakRate() {
  const v = parseFloat(localStorage.getItem(TTS_RATE_KEY));
  return v >= 0.4 && v <= 1.5 ? v : SPEAK_RATE;
}
function setSpeakRate(v) {
  try { localStorage.setItem(TTS_RATE_KEY, String(v)); } catch (e) {}
}
const TTS_VOL_KEY = "tts-vol";
function getSpeakVol() {
  const v = parseFloat(localStorage.getItem(TTS_VOL_KEY));
  return v >= 0.1 && v <= 1.0 ? v : 1.0;
}
function setSpeakVol(v) {
  try { localStorage.setItem(TTS_VOL_KEY, String(v)); } catch (e) {}
}
function rateLabel(v) {
  if (v <= 0.5) return "매우 느리게";
  if (v <= 0.65) return "느리게";
  if (v <= 0.8) return "보통";
  if (v <= 1.1) return "빠르게";
  return "매우 빠르게";
}
function volLabel(v) {
  if (v <= 0.3) return "작게";
  if (v <= 0.65) return "보통";
  return "크게";
}

// ── 읽어 줄 숫자 — 순수 (여기부터) ──
// 기기 음성이 「누가복음 17장」을 「열일곱 장」으로 읽었다 — 「장」은 「종이 한 장」처럼 고유어 수와 붙는 셈이라서다
//   (2026-11-01 친구 「열 일곱장 → 십칠장」). 성경의 장·편·절은 한자어 수로 읽으므로, 음성에 넘기기 전에 숫자를 한글로 적어 준다
//   — 그러면 기기·음성과 상관없이 늘 「십칠장 십육절」이다. 범위(「5장 16-18절」)는 「오장 십육절에서 십팔절」.
//   한국어 음성에만 쓴다(speakText · speakLong) — 영어(en-US)는 「Luke 17:16」 그대로. 시험 tests/tts-ko-num.test.cjs
// 1~9999 → 「일」「십칠」「백십구」「백오」 (십·백·천 앞의 「일」은 빼고 읽는다). 그 밖은 받은 그대로.
function koSinoNum(n) {
  const s = String(n == null ? "" : n);
  if (!/^\d{1,4}$/.test(s)) return s;
  const ds = String(parseInt(s, 10));
  if (ds === "0") return "영";
  const D = ["", "일", "이", "삼", "사", "오", "육", "칠", "팔", "구"], U = ["", "십", "백", "천"];
  let out = "";
  for (let i = 0; i < ds.length; i++) {
    const d = +ds[i], pos = ds.length - 1 - i;
    if (d) out += (d === 1 && pos > 0 ? "" : D[d]) + U[pos];
  }
  return out;
}
// 글 속의 「17장」·「119편」·「16절」·「16-18절」만 바꾼다(숫자 바로 뒤에 장·편·절이 올 때). 다섯 자리 넘는 수는 건드리지 않는다.
// ※ lookbehind(?<=)는 사파리 16.4 미만에서 앱이 죽으므로 앞 글자를 잡아 되돌려 놓는다.
function ttsKoRefs(text) {
  return String(text == null ? "" : text)
    .replace(/(^|\D)(\d{1,4})\s*[-~–]\s*(\d{1,4})\s*(장|편|절)/g,
      (m, pre, a, b, u) => pre + koSinoNum(a) + u + "에서 " + koSinoNum(b) + u)
    .replace(/(^|\D)(\d{1,4})\s*(장|편|절)/g, (m, pre, a, u) => pre + koSinoNum(a) + u);
}
// ── 읽어 줄 숫자 — 순수 (여기까지) ──
function ttsSaid(text, lang) { return /^ko/i.test(String(lang || "")) ? ttsKoRefs(text) : String(text == null ? "" : text); }

// 아이폰은 기기 옆 「무음 스위치」가 켜져 있으면 읽어주기(speechSynthesis)를 소리 없이 지나간다 — 유튜브 같은 「미디어 소리」는 무음에서도 나는데 읽어주기는 「벨소리 소리」라서다.
// 아주 짧은 무음 소리를 먼저 재생(누른 그 순간에)하면 사파리가 오디오 세션을 「미디어」로 바꿔 읽어주기도 무음 스위치와 상관없이 들린다. 실패해도 읽기는 그대로 진행한다.
let _ttsUnmuteAudio = null;
function ttsUnmute() {
  try {
    if (!_ttsUnmuteAudio) {
      _ttsUnmuteAudio = new Audio("data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSADAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==");
      _ttsUnmuteAudio.loop = false; _ttsUnmuteAudio.volume = 0.01;
    }
    _ttsUnmuteAudio.currentTime = 0;
    const p = _ttsUnmuteAudio.play(); if (p && p.catch) p.catch(() => {});
  } catch (e) {}
}
// text 를 times 번 연속해서 읽어준다. (빠르게 N번 클릭하면 N번 반복)
function speakText(text, onEnd, times = 1, lang = "ko-KR") {
  ttsUnmute();
  if (!("speechSynthesis" in window)) {
    appAlert("이 브라우저는 읽어주기(음성 합성)를 지원하지 않습니다.\n크롬·사파리에서 이용해 주세요.");
    if (onEnd) onEnd();
    return;
  }
  window.speechSynthesis.cancel(); // 중복 재생 방지
  const said = ttsSaid(text, lang);  // 「17장」 → 「십칠장」
  const n = Math.max(1, times);
  for (let i = 0; i < n; i++) {
    const ut = new SpeechSynthesisUtterance(said);
    ut.lang = lang;
    ut.rate = getSpeakRate();
    ut.volume = getSpeakVol();
    ut.pitch = 1;
    if (onEnd && i === n - 1) {
      // 마지막 반복이 끝났을 때만 콜백
      ut.onend = onEnd;
      ut.onerror = onEnd;
    }
    window.speechSynthesis.speak(ut); // speak 는 큐에 쌓이므로 순서대로 N번 재생
  }
}

// 긴 글을 문장 단위로 쪼갠다. 크롬은 발화 하나가 길면(~15초) 조용히 끊기므로
// 쪼개서 큐에 넣어야 끝까지 읽는다.
// ※ lookbehind(?<=)는 사파리 16.4 미만에서 파싱 자체가 실패해 앱이 죽으므로 쓰지 않는다.
function splitForSpeech(text, max = 150) {
  const out = [];
  String(text || "").split(/\n+/).forEach((para) => {
    // 문장부호를 남기면서 자르기(구분자 보존 후 분리)
    para.replace(/([.!?])\s+/g, "$1\u0001").split("\u0001").forEach((sent) => {
      let s = String(sent).trim();
      if (!s) return;
      while (s.length > max) {          // 한 문장이 너무 길면 쉼표에서 한 번 더
        let cut = s.lastIndexOf(",", max);
        if (cut < max * 0.5) cut = max - 1;
        out.push(s.slice(0, cut + 1).trim());
        s = s.slice(cut + 1).trim();
      }
      if (s) out.push(s);
    });
  });
  return out;
}

// 긴 글 읽어주기(설교 요약 등). 마지막 조각이 끝나면 onEnd.
// 크롬은 (1) 발화 하나가 길면 ~15초에서 끊고, (2) 여러 발화를 한꺼번에 큐에 넣으면
// ~15초 뒤 세션 자체를 멈춰 나머지를 버린다. 그래서 ① 문장 단위로 쪼개 ② 한 개씩
// 순차 재생(onend에서 다음)하고 ③ 주기적으로 resume해 자동 정지를 막는다.
let _ttsKeepAlive = null;
function _ttsStopKeepAlive() { if (_ttsKeepAlive) { clearInterval(_ttsKeepAlive); _ttsKeepAlive = null; } }
function _ttsStartKeepAlive() {
  _ttsStopKeepAlive();
  _ttsKeepAlive = setInterval(() => {
    const ss = window.speechSynthesis;
    if (ss && ss.speaking && !ss.paused) ss.resume(); // 멈춤(paused) 중엔 되살리지 않음
  }, 5000);
}

// 설교 3분 요약 MP3(아카이브, Azure 뉴럴 음성) — <audio>라 어느 기기서도 안 끊긴다.
const SERMON_AUDIO_BASE = "https://sermon.onlybible.kr/";
let sermonAudio = null; // 재사용 <audio> 엘리먼트
function stopSermonAudio() {
  if (sermonAudio) { try { sermonAudio.pause(); } catch (e) {} }
}
function playSermonAudio(url, onEnd) {
  stopSpeaking(); // TTS 중이면 중단(오디오와 겹치지 않게)
  if (!sermonAudio) sermonAudio = new Audio();
  if (sermonAudio.src !== url) sermonAudio.src = url;
  sermonAudio.onended = () => { try { sermonAudio.currentTime = 0; } catch (e) {} if (onEnd) onEnd(); };
  sermonAudio.play().catch(() => { if (onEnd) onEnd(); });
}

// 낭독 세대 번호 — speechSynthesis.cancel()은 브라우저에 따라 지금 읽던 발화의
// onend를 부른다. 그대로 두면 '멈춤' 직후 다음 조각이 이어져 읽히고, 3분요약 MP3와
// 목소리가 겹친다. 멈출 때마다 번호를 올려 철 지난 콜백을 버린다.
let _ttsGen = 0;

function speakLong(text, onEnd, lang = "ko-KR") {
  ttsUnmute();
  if (!("speechSynthesis" in window)) {
    appAlert("이 브라우저는 읽어주기(음성 합성)를 지원하지 않습니다.\n크롬·사파리에서 이용해 주세요.");
    if (onEnd) onEnd();
    return;
  }
  const parts = splitForSpeech(ttsSaid(text, lang));  // 「17장」 → 「십칠장」
  if (!parts.length) { if (onEnd) onEnd(); return; }
  window.speechSynthesis.cancel();
  _ttsStopKeepAlive();
  const gen = ++_ttsGen;   // cancel()이 부를 옛 콜백은 여기서 무효가 된다

  let i = 0;
  const speakNext = () => {
    if (gen !== _ttsGen) return;                       // 멈춘 뒤라면 더 읽지 않는다
    if (i >= parts.length) { _ttsStopKeepAlive(); if (onEnd) onEnd(); return; }
    const ut = new SpeechSynthesisUtterance(parts[i]);
    ut.lang = lang;
    ut.rate = getSpeakRate();
    ut.volume = getSpeakVol();
    ut.pitch = 1;
    ut.onend = () => { i++; speakNext(); };
    ut.onerror = () => { i++; speakNext(); }; // 한 조각 실패해도 계속 진행
    window.speechSynthesis.speak(ut);
  };
  // 크롬 자동 정지 방어 — 일시정지 상태가 아닐 때만 resume()(사용자가 누른 '멈춤'을 되살리지 않도록)
  _ttsStartKeepAlive();
  speakNext();
}

function stopSpeaking() {
  _ttsGen++;           // 진행 중인 낭독의 이어읽기 콜백을 무효로
  _ttsStopKeepAlive(); // 긴 낭독 keep-alive 타이머 정리
  if (window.speechSynthesis) window.speechSynthesis.cancel();
  if (sermonAudio) { try { sermonAudio.pause(); } catch (e) {} } // 설교 MP3도 정지
  killVoice(); // 화면 전환 시 음성인식(입력)도 함께 중단
}

// 현재 활성 음성인식을 안전하게 중단(자동 재시작·뒤늦은 채점 방지)
let voiceKill = null;
function killVoice() {
  if (voiceKill) { try { voiceKill(); } catch (e) {} voiceKill = null; }
}

function setupAnswerToggle() {
  const showBtn = document.getElementById("show-answer-btn");
  const backBtn = document.getElementById("back-to-test-btn");
  const panel = document.getElementById("answer-panel");

  showBtn.addEventListener("click", () => {
    panel.hidden = false;
    showBtn.hidden = true;
  });

  backBtn.addEventListener("click", () => {
    panel.hidden = true;
    showBtn.hidden = false;
    const next = document.querySelector(".word-input:not([disabled])");
    if (next) next.focus();
  });
}

// ------------------------------------------------------------
// 음성 암송 (익명 버전과 동일, 통과 시 3단계 저장)
// ------------------------------------------------------------
const VOICE_PASS = 85;

function normalizeWords(s) {
  return String(s || "")
    .normalize("NFC") // 분리형(NFD) 한글도 완성형으로 맞춰 가-힣 범위에 매칭되게
    .toLowerCase()    // 영어(NIV) 음성 채점용 — 한글에는 영향 없음
    .replace(/[^가-힣a-zA-Z0-9\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

// 인식기가 같은 말을 반복 출력하는 경우 대비: 연속 중복 단어/구를 정리
function collapseRepeats(s) {
  const a = [];
  String(s || "").trim().split(/\s+/).filter(Boolean).forEach((w) => {
    if (a[a.length - 1] !== w) a.push(w); // 연속 동일 단어 제거
  });
  // 직전과 동일한 2~4단어 구가 바로 반복되면 제거
  for (let k = 4; k >= 2; k--) {
    let i = 0;
    while (i + 2 * k <= a.length) {
      if (a.slice(i, i + k).join(" ") === a.slice(i + k, i + 2 * k).join(" ")) {
        a.splice(i + k, k);
      } else {
        i++;
      }
    }
  }
  return a.join(" ");
}

// 배열 LCS 길이
function lcsLen(a, b) {
  const n = a.length, m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      dp[i][j] = a[i - 1] === b[j - 1]
        ? dp[i - 1][j - 1] + 1
        : Math.max(dp[i - 1][j], dp[i][j - 1]);
    }
  }
  return dp[n][m];
}

// 두 단어의 음절 유사도(0~1). 음성 인식의 유사 발음 오인 허용에 사용
function wordSim(a, b) {
  const A = Array.from(a), B = Array.from(b);
  if (!A.length && !B.length) return 1;
  return (2 * lcsLen(A, B)) / (A.length + B.length);
}

const WORD_SIM_PASS = 0.5; // 이 이상 비슷하면 같은 단어로 인정(마크 초록)

function scoreSpoken(answerText, spokenText) {
  const ans = normalizeWords(answerText);
  const said = normalizeWords(spokenText);
  const n = ans.length;
  const m = said.length;

  // 단어 정렬(LCS) — 단, 완전일치가 아니라 '유사하면' 일치로 본다(마크용)
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      dp[i][j] = wordSim(ans[i - 1], said[j - 1]) >= WORD_SIM_PASS
        ? dp[i - 1][j - 1] + 1
        : Math.max(dp[i - 1][j], dp[i][j - 1]);
    }
  }
  const marks = new Array(n).fill(false);
  let i = n;
  let j = m;
  while (i > 0 && j > 0) {
    if (wordSim(ans[i - 1], said[j - 1]) >= WORD_SIM_PASS) { marks[i - 1] = true; i--; j--; }
    else if (dp[i - 1][j] >= dp[i][j - 1]) i--;
    else j--;
  }

  // 정확도는 음절(글자) 단위 LCS로 산정 → 1~2글자 오인은 부분 감점만(거의 같으면 높은 점수)
  const ansSyl = Array.from(ans.join(""));
  const saidSyl = Array.from(said.join(""));
  const accuracy = ansSyl.length
    ? Math.round((lcsLen(ansSyl, saidSyl) / ansSyl.length) * 100)
    : 0;

  return { accuracy, marks, ansWords: ans };
}

function setupVoice(verse, stage, onPass) {
  killVoice(); // 이전 화면에서 시작된 음성인식이 남아 있으면 중단
  const toggleBtn = document.getElementById("voice-toggle");
  const panel = document.getElementById("voice-panel");
  const statusEl = document.getElementById("voice-status");
  const liveEl = document.getElementById("voice-live");
  const resultEl = document.getElementById("voice-result");

  const ua = navigator.userAgent || "";
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (/KAKAOTALK/i.test(ua)) {
    toggleBtn.addEventListener("click", () => {
      resultEl.innerHTML =
        `<div class="voice-msg">카카오톡 브라우저에서는 음성 암송이 동작하지 않습니다.<br>아래 버튼으로 크롬·사파리에서 열어 사용해 주세요.</div>
         <a class="voice-btn" id="voice-ext" style="margin-top:10px;" href="kakaotalk://web/openExternal?url=${encodeURIComponent(location.href)}">🔗 외부 브라우저로 열기</a>`;
    });
    return;
  }

  if (!SR) {
    toggleBtn.addEventListener("click", () => {
      resultEl.innerHTML =
        `<div class="voice-msg">이 브라우저는 음성인식을 지원하지 않습니다.<br>크롬(안드로이드·PC)·사파리에서 이용하거나 타이핑으로 암송해 주세요.</div>`;
    });
    return;
  }

  let rec = null;
  let finalText = "";
  let stopped = false;
  let running = false;

  function setRunning(on) {
    running = on;
    panel.hidden = !on;
    if (on) {
      toggleBtn.textContent = "■ 종료";
      toggleBtn.classList.remove("voice-btn");
      toggleBtn.classList.add("voice-stop");
    } else {
      toggleBtn.textContent = "🎤 암송";
      toggleBtn.classList.remove("voice-stop");
      toggleBtn.classList.add("voice-btn");
    }
  }

  function evaluateAndShow() {
    const heard = collapseRepeats(finalText); // 반복 정리된 인식 결과
    const { accuracy, marks, ansWords } = scoreSpoken(verseText(verse), heard);
    const wordsHtml = ansWords
      .map((w, i) => `<span class="${marks[i] ? "v-ok" : "v-no"}">${w}</span>`)
      .join(" ");
    const passed = accuracy >= VOICE_PASS;

    resultEl.innerHTML = `
      <div class="voice-summary"><span class="voice-pct ${passed ? "pass" : "fail"}">${accuracy}%</span> ${passed ? "음성 암송 통과! 🎉" : `조금 더! (통과 ${VOICE_PASS}%)`}</div>
      <div class="voice-words">${wordsHtml}</div>
      <div class="voice-heard">들린 내용: ${heard ? heard : "(인식 안 됨)"}</div>
    `;

    // 도전 모드: 통과 시 콜백으로 완료 처리(단계 네비 없음)
    if (onPass) { if (passed) onPass("voice"); return; }

    // (연습 모드) 저장 + 다음 단계 네비
    const vWasFirst = passed && isFirstJourney();   // 저장하면 이미 '마친 사람'이 된다
    if (passed) saveProgress(verse.no, stage, "voice");
    const vIdx = verses.findIndex((v) => v.no === verse.no);
    const vPrev = vIdx > 0 ? verses[vIdx - 1] : null;
    const vNext = (vIdx >= 0 && vIdx < verses.length - 1) ? verses[vIdx + 1] : null;
    // 도전에서 '다시 암송'으로 들어온 화면이면 음성으로 마쳐도 도전으로 돌아간다
    if (passed && stage >= 3 && relearnBackToChallenge) {
      relearnBackToChallenge = false;
      const back = document.getElementById("result-area");
      if (back) back.innerHTML = `<div class="relearn-back">잘하셨어요! 다음 구절로 넘어갑니다…</div>`;
      setTimeout(startChallenge, 900);
      return;
    }
    const nav = !passed
      ? ""
      : stage < 3
      ? (vWasFirst && STEP_CHEER[stage] ? `<div class="step-cheer">${STEP_CHEER[stage]}</div>` : "") +
        `<button class="next-btn" id="voice-next-stage">${stage + 1}단계로</button>`
      : (vWasFirst ? FIRST_DONE_HTML : "") +
        `<div class="complete-nav">
           <button class="nav3-btn" id="voice-prev-verse" ${vPrev ? "" : "disabled"}>◀ 이전</button>
           <button class="nav3-btn redo" id="voice-redo-verse">다시 암송</button>
           <button class="nav3-btn" id="voice-next-verse" ${vNext ? "" : "disabled"}>다음 ▶</button>
         </div>
         <button class="share-brag" id="voice-brag">🙌 말씀 나누기</button>`;
    const topArea = document.getElementById("result-area");
    if (topArea) topArea.innerHTML = nav;
    if (passed && stage < 3) {
      document
        .getElementById("voice-next-stage")
        .addEventListener("click", () => renderTestScreen(verse, stage + 1));
    } else if (passed) {
      document.getElementById("voice-redo-verse").addEventListener("click", () => renderTestScreen(verse, 3));
      document.getElementById("voice-brag").addEventListener("click", () => shareMyVerse(verse));
      if (vPrev) document.getElementById("voice-prev-verse").addEventListener("click", () => startTest(vPrev));
      if (vNext) document.getElementById("voice-next-verse").addEventListener("click", () => startTest(vNext));
    }
  }

  function newSession() {
    const r = new SR();
    r.lang = verseTtsLang(verse); // 영어(NIV) 모드면 en-US로 인식
    r.interimResults = true;
    r.continuous = true; // 계속 듣기(말이 끝나기 전에 멈추지 않도록)

    // 이 세션의 확정 텍스트. 확정 결과들을 '병합'해 중복을 막는다.
    let sessionFinal = "";

    r.onresult = (e) => {
      const finals = [];
      let interim = "";
      for (let i = 0; i < e.results.length; i++) {
        const t = e.results[i][0].transcript.trim();
        if (e.results[i].isFinal) {
          if (t) finals.push(t);
        } else {
          interim += e.results[i][0].transcript;
        }
      }
      // 안드로이드는 확정 결과가 '점점 길어지며' 누적됨 → 앞을 포함하면 덮어쓰고,
      // 새 구간이면 이어붙여 중복을 제거한다.
      let merged = "";
      for (const f of finals) {
        if (!merged) merged = f;
        else if (f.startsWith(merged)) merged = f; // 성장형 → 대체
        else if (!merged.endsWith(f)) merged = (merged + " " + f).trim(); // 새 구간 → 추가
      }
      sessionFinal = merged;
      liveEl.textContent = (finalText + " " + merged + " " + interim).replace(/\s+/g, " ").trim();
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed" || e.error === "audio-capture") {
        stopped = true;
        statusEl.textContent = "마이크 권한이 필요합니다. 브라우저에서 마이크를 허용해 주세요.";
      }
    };
    r.onend = () => {
      // 세션 확정분 누적 후 반복 정리(세션 경계 중복까지 제거)
      finalText = collapseRepeats((finalText + " " + sessionFinal).replace(/\s+/g, " ").trim());
      sessionFinal = "";
      // 사용자가 '암송 종료'를 누르기 전까지는 자동 재시작해 계속 듣는다.
      if (!stopped) {
        try { rec = newSession(); rec.start(); return; } catch (e) {}
      }
      voiceKill = null; // 이 인식 세션 종료
      setRunning(false);
      evaluateAndShow();
    };
    return r;
  }

  toggleBtn.addEventListener("click", () => {
    if (!running) {
      finalText = "";
      stopped = false;
      resultEl.innerHTML = "";
      liveEl.textContent = "";
      statusEl.innerHTML = "🎙️ 듣고 있어요… 다 외우면 <b>‘암송 종료’</b>를 누르세요";
      setRunning(true);
      try {
        rec = newSession();
        rec.start();
        // 화면을 벗어나면 이 인식을 강제 종료(자동 재시작·뒤늦은 채점 방지)
        voiceKill = () => { stopped = true; if (rec) { try { rec.onend = null; rec.stop(); } catch (e) {} } };
      } catch (err) {
        setRunning(false);
        statusEl.textContent = "음성인식을 시작할 수 없습니다.";
      }
    } else {
      stopped = true;
      if (rec) rec.stop();
    }
  });
}

// 본문 토큰 중 빈칸 인덱스 선정 (글자 긴 단어 우선)
function pickBlankIndices(tokens, ratio) {
  const flags = new Array(tokens.length).fill(false);
  const candidates = tokens
    .map((word, i) => ({ i, len: word.length }))
    .sort((a, b) => b.len - a.len);
  const targetCount = Math.max(1, Math.round(tokens.length * ratio));
  candidates.slice(0, targetCount).forEach((c) => {
    flags[c.i] = true;
  });
  return flags;
}

// ------------------------------------------------------------
// 자동 채점 (익명 버전과 동일)
// ------------------------------------------------------------
// onDone: 자기 완료 경로를 가진 화면(시편 말씀 액자)이 넘겨받는 자리.
//   안 주면 지금까지와 한 글자도 다르지 않다.
function setupAutoCheck(verse, stage, onDone) {
  const inputs = Array.from(document.querySelectorAll(".word-input"));
  const en = isEnMode(verse); // 영어 모드면 대소문자·문장부호 차이는 관용 처리

  // 모바일 키보드(3벌식·iOS 등)는 한글을 NFD(자모 분리형)로 입력할 수 있어
  // NFC(완성형)로 정규화한 뒤 비교해야 정답 판정이 된다.
  const norm = (s) => String(s || "").trim().normalize("NFC");
  const same = (a, b) => (en ? easyEnNorm(a) === easyEnNorm(b) : norm(a) === norm(b));
  const len = (s) => Array.from(s).length;
  // 아이폰 천지인 등은 조합 중 낱자모(ㆍ U+318D, ㄱ~ㅣ 등 호환 자모)가 칸에 남는다.
  // 이게 남아 있으면 "아직 조합 중"으로 보고 오답 삭제를 하지 않는다.
  const isComposingJamo = (s) => /[ㄱ-ㆎᄀ-ᇿ]/.test(String(s || ""));

  function accept(input, idx) {
    input.value = norm(input.dataset.answer);
    input.classList.add("correct");
    input.classList.remove("wrong");
    input.disabled = true;

    const next = inputs.slice(idx + 1).find((inp) => !inp.disabled);
    // ⚠️ 키보드가 이미 떠 있는 채로 다음 칸에 포커스를 주면, 아이폰 WebKit(사파리·아이폰
    // 크롬 전부 같은 엔진이라 똑같이 재현됨)이 그 칸을 "편하게" 보여준다며 화면을 위쪽
    // 탭 바까지 다시 보일 만큼 크게 스크롤해 버린다 — 안드로이드는 재현 안 됨(실기기
    // 영상으로 확인, 2026-09-18). preventScroll로 그 자동 스크롤 자체를 끄고, 필요하면
    // scrollIntoCenter가 대신 필요한 만큼만 부드럽게 옮긴다.
    if (next) next.focus({ preventScroll: true });
    else checkAllComplete(inputs, verse, stage, onDone);
  }

  function markWrong(input) {
    input.classList.add("wrong");
    input.classList.remove("correct");
    setTimeout(() => {
      input.blur();
      input.value = "";
      input.classList.remove("wrong");
      input.focus({ preventScroll: true });
    }, 400);
  }

  // 모바일 키보드에 가리지 않도록, 포커스된 입력 칸이 화면 밖(키보드 위)으로 가려질
  // 때만 보이게 옮긴다. ⚠️ visualViewport.height를 직접 읽어 손으로 스크롤 양을 계산하던
  // 예전 방식은, 이 값이 키보드가 이미 떠 있는 채로 다음 칸에 포커스가 넘어갈 때 아이폰
  // 사파리에서 못 미더워서 탭 바까지 다시 보일 만큼 크게 위로 튀는 문제가 있었다(성도님
  // 실기기 영상으로 확인, 2026-09-18). block:"nearest"는 이미 보이면 그대로 두고, 안
  // 보일 때만 딱 필요한 만큼만 옮겨 준다 — 키보드 높이 계산을 브라우저에 맡기므로 이
  // 문제에서 자유롭다.
  function scrollIntoCenter(input) {
    setTimeout(() => {
      input.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }, 250);
  }

  inputs.forEach((input, idx) => {
    let timer = null;
    let timer2 = null;

    // 정답이면 즉시 통과(조합 상태와 무관). 매 입력마다 검사.
    function checkAccept() {
      if (input.disabled) return false;
      if (same(input.value, input.dataset.answer)) {
        clearTimeout(timer);
        clearTimeout(timer2);
        accept(input, idx);
        return true;
      }
      return false;
    }

    // 오답 처리는
    //  - 칸에 조합 중 낱자모가 없고(천지인 등 조합 완료),
    //  - 글자 수가 정답보다 '많을 때'만 지운다.
    // (한글 받침/모음을 채우는 동안의 동일 글자수 중간 상태는 절대 지우지 않음)
    // ⚠️ force=true면 "조합 중" 검사를 건너뛴다 — 자음만(ㄱㄴㄷ) 또는 모음만(ㅏㅓㅗ)으로
    // 이루어진 값은 isComposingJamo가 그 값이 아무리 길어져도 절대 "조합 끝"으로 안 봐서
    // 영영 안 지워졌다(안드로이드 크롬 실기기 제보, 2026-09-18). 충분히 오래(아래 두 번째
    // 타이머) 새 입력이 없으면 그때는 그 값을 최종으로 보고 강제로 판정한다.
    function tryWrong(force) {
      if (input.disabled) return;
      if (checkAccept()) return;
      if (!force && isComposingJamo(input.value)) return; // 아직 조합 중
      const val = norm(input.value);
      const answer = norm(input.dataset.answer);
      if (val && len(val) > len(answer)) markWrong(input);
    }

    // 즉시 한 번, 300ms 뒤 한 번 더(마지막 글자의 input/keyup 이벤트가 씹히는 경우 대비),
    // 1200ms 뒤엔 조합 중 검사까지 무시하고 한 번 더(자음·모음만 남아 영영 "조합 중"으로
    // 보이는 값 대비) — 세 겹으로 검사한다.
    function onChange() {
      clearTimeout(timer);
      clearTimeout(timer2);
      tryWrong(false);
      timer = setTimeout(() => tryWrong(false), 300);
      timer2 = setTimeout(() => tryWrong(true), 1200);
    }
    input.addEventListener("compositionend", onChange);
    input.addEventListener("input", onChange);
    input.addEventListener("keyup", onChange);
    // ⚠️ preventScroll로 크게 튀는 문제를 고치면서 "출렁거린다"는 제보에 이 스크롤 보정을
    // 잠시 껐었는데(2026-09-18), 그러자 긴 구절에서 뒤쪽 칸으로 넘어갈 때 화면이 전혀 안
    // 움직여 그 칸이 고정 배너 뒤에 걸리는 새 문제가 생겼다(같은 날 재확인). preventScroll은
    // 브라우저의 "자동" 스크롤만 끄고 이 명시적 scrollIntoView는 그대로 작동하므로, 다시
    // 켠다 — 이제 이게 화면을 움직이는 유일한 통로라 꼭 필요하다. .word-input의
    // scroll-margin-top(네이티브 앱 전용)이 배너와 안 겹치게 잡아 준다.
    input.addEventListener("focus", () => scrollIntoCenter(input));
  });

  // 👆 카드 모드 — 정답 단어만 섞어 카드로 띄우고, 순서대로 탭해 빈칸을 채운다.
  //   채점/기록은 위 accept()를 그대로 써서 쓰기 모드와 완전히 동일하게 동작한다.
  const tray = document.getElementById("card-tray");
  if (isCardMode() && tray && inputs.length) {
    inputs.forEach((inp) => { inp.readOnly = true; inp.setAttribute("inputmode", "none"); });
    const shuffled = inputs
      .map((inp) => norm(inp.dataset.answer))
      .map((w) => ({ w, r: Math.random() }))
      .sort((a, b) => a.r - b.r)
      .map((x) => x.w);
    tray.innerHTML = shuffled
      .map((w, k) => `<button type="button" class="wcard" data-k="${k}">${w}</button>`)
      .join("");
    tray.querySelectorAll(".wcard").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = inputs.findIndex((inp) => !inp.disabled); // 다음 빈칸
        if (idx < 0) return;
        const target = inputs[idx];
        if (shuffled[Number(btn.dataset.k)] === norm(target.dataset.answer)) {
          btn.classList.add("used");
          btn.disabled = true;
          accept(target, idx);
        } else {
          btn.classList.add("shake");
          target.classList.add("wrong");
          setTimeout(() => { btn.classList.remove("shake"); target.classList.remove("wrong"); }, 450);
        }
      });
    });
  }

  if (!isCardMode() && inputs[0]) inputs[0].focus({ preventScroll: true }); // 카드 모드에선 키보드를 띄우지 않는다
}

function checkAllComplete(inputs, verse, stage, onDone) {
  const allCorrect = inputs.every((inp) => inp.classList.contains("correct"));
  if (!allCorrect) return;

  // ⚠️ 아래는 전부 주간 암송 화면에 묶여 있다 — #result-area · showStageDoneModal ·
  //    전역 verses(다음 구절). 자기 완료 경로를 가진 화면은 여기서 넘겨받는다.
  //    시편 말씀 액자가 그 첫 경우다(그대로 두면 주간 1번 구절로 튕긴다).
  if (onDone) { onDone(); return; }

  // saveProgress보다 먼저 봐야 한다 — 저장하고 나면 이미 '한 구절 마친 사람'이 된다.
  const wasFirst = isFirstJourney();
  // 카드로 맞힌 것을 'typing'으로 남기면, 타자가 어려운 분들이 실제로 어떻게
  // 하고 계신지 알 길이 없다. 음성은 0.1%인 걸 알았는데 그 대안인 카드는
  // 측정조차 안 되고 있었다.
  saveProgress(verse.no, stage, isCardMode() ? "card" : "typing");

  const resultEl = document.getElementById("result-area");
  if (stage < 3) {
    resultEl.innerHTML =
      (wasFirst && STEP_CHEER[stage] ? `<div class="step-cheer">${STEP_CHEER[stage]}</div>` : "") +
      `<button class="next-btn" id="next-stage-btn">${stage + 1}단계로</button>`;
    document.getElementById("next-stage-btn").addEventListener("click", () => renderTestScreen(verse, stage + 1));
    showStageDoneModal(verse, stage, wasFirst);
    return;
  }

  // '반복해서 쓰기'가 켜져 있으면 아무것도 띄우지 않고 바로 새 3단계로 넘어간다.
  // (정답마다 위의 saveProgress가 실행되므로 도전 기록에 '매번' 카운트된다. 멈추려면 체크박스 해제)
  // 마음에 두었나이다 체크는 3단계 진입과 동시에 항상 가능해서, 자동 진행 중에도 체크할 수 있다.
  // 도전에서 '다시 암송'으로 들어온 화면이면 여기서 도전으로 돌아간다.
  // 반복해서 쓰기 검사보다 먼저 봐야 한다 — 뒤에 두면 같은 구절에 갇힌다.
  // ⚠️ 예전엔 이 둘 다 setTimeout으로 화면 전환을 미뤘다(마지막 글자 정답 표시가 잠깐
  // 보이도록·문구를 읽을 시간을 주려고). 그런데 showStageDoneModal의 go()와 같은 이유로,
  // setTimeout을 거치면 사파리가 다음 화면의 inputs[0].focus()를 사용자 입력과 끊어진
  // 것으로 보고 자판을 자동으로 안 띄운다("반복해서 쓰기로 다음 암송화면 갈 때 자판이
  // 기본으로 안 뜬다" 제보, 2026-09-18). 정답 표시는 이미 accept()에서 동기적으로 바로
  // 칠해지므로(초록색), 화면 전환 자체는 지연 없이 바로 한다.
  if (relearnBackToChallenge) {
    relearnBackToChallenge = false;
    startChallenge();
    return;
  }
  if (isRepeatPractice()) {
    renderTestScreen(verse, 3);
    return;
  }
  renderCompleteNav(verse, wasFirst);
  showStageDoneModal(verse, 3, wasFirst);
}

// 3단계 완료 네비 — 이전 · 다시 암송 · 다음 + 말씀 나누기
// celebrate: 이 구절이 그분의 '첫 완주'였다면 무엇이 일어났는지 알려 준다.
function renderCompleteNav(verse, celebrate) {
  const resultEl = document.getElementById("result-area");
  if (!resultEl) return;
  const idx = verses.findIndex((v) => v.no === verse.no);
  const prev = idx > 0 ? verses[idx - 1] : null;
  const next = (idx >= 0 && idx < verses.length - 1) ? verses[idx + 1] : null;
  resultEl.innerHTML = `
    ${celebrate ? FIRST_DONE_HTML : ""}
    <div class="complete-nav">
      <button class="nav3-btn" id="prev-verse-btn" ${prev ? "" : "disabled"}>◀ 이전</button>
      <button class="nav3-btn redo" id="redo-verse-btn">다시 암송</button>
      <button class="nav3-btn" id="next-verse-btn" ${next ? "" : "disabled"}>다음 ▶</button>
    </div>
    <button class="share-brag" id="brag-btn">🙌 말씀 나누기</button>`;
  document.getElementById("brag-btn").addEventListener("click", () => shareMyVerse(verse));
  document.getElementById("redo-verse-btn").addEventListener("click", () => renderTestScreen(verse, 3));
  if (prev) document.getElementById("prev-verse-btn").addEventListener("click", () => startTest(prev));
  if (next) document.getElementById("next-verse-btn").addEventListener("click", () => startTest(next));
}

// ------------------------------------------------------------
// 공유하기 — Web Share API(모바일) 우선, 미지원 시 URL 복사
// ------------------------------------------------------------
const SHARE_HOME = "https://gocheok.onlybible.kr/";
const SHARE_TITLE = "[고척교회]  " + ((window.MOTTO_NOW && window.MOTTO_NOW.motto) || "오직 성경, 말씀이 답이다!");   // 올해 표어 — index.html YEAR_MOTTO

// 📢 목장에 알리기 — 가을 말씀암송 동행을 목장 단톡방에 바로 보내는 공유(2026-10-10 친구).
//   shareLink(아래 · Web Share API + 복사 폴백)를 그대로 쓴다. 문구는 미리 써 둔 안내 + 링크.
// ⚠️ url 에 ?from=autumn 을 붙인다 — 카카오톡은 주소마다 카드(OG)를 캐시해 둬서, 전에 공유된
//    gocheok.onlybible.kr/ 는 옛 카드가 뜰 수 있다. 쿼리만 달라도 카톡이 새 카드(가을 포스터)를 새로 읽어 온다
//    (앱은 모르는 ?from 을 무시한다). 이벤트가 끝나 2026-12-27 OG 를 2027 표어 카드(og-2027.png)로 바꿨다.
//    2026-11-06 「8주 중 4주」로 바꾸며 ?from=autumn4 · og-autumn-4w.png — 옛 주소(?from=autumn)의 카드는 「5주」로 캐시돼 있다.
const EVENT_SHARE_TEXT =
  "🍂 가을 말씀암송 동행 (10/11~12/5)\n" +
  "하루 3번·한 주 3일 암송하면 도장이 채워져요. 8주 중 4주 함께하시면 소정의 선물! 신청 안 해도 돼요.\n" +
  "앱 첫 화면 🏅 단추에서 시작 → 꾸준히 함께해요 🙏\n" +
  "📱 앱 설치: 플레이스토어·앱스토어 \"고척교회 암송\" 검색";
function shareEvent() { shareLink(EVENT_SHARE_TEXT, SHARE_HOME + "?from=autumn4", 4); }

// 구절 딥링크 — 받는 사람이 로그인 없이 그 구절 암송 화면으로 바로 들어간다.
function verseShareUrl(no) {
  return SHARE_HOME + "?v=" + no;
}

// 공유 공통 — Web Share API(모바일) 우선, 미지원 시 문구+링크를 클립보드로.
// 폴백에서도 문구를 함께 복사해야 카톡에 붙여넣었을 때 메시지가 완성된다.
// kind — 보내기 기록의 종류 코드(2026-11-06 · 4 가을 동행 안내 · 5 앱 소개 · 6 외운 말씀 · 9 이번 주 말씀 주소 — 이름은 서버 SHARE_KINDS 한 곳).
//   공유 창으로 넘겼을 때(resolve)만 share-sheet · 복사가 끝났을 때만 share-save — 닫음(AbortError) · 실패는 안 센다 · kind 가 없으면 남기지 않는다.
//   어느 앱을 골랐는지 · 실제로 보냈는지는 알 수 없다(공유 창이 알려 주지 않는다) — 글 · 주소도 싣지 않는다.
function shareLink(text, url, kind) {
  if (navigator.share) {
    navigator.share({ title: SHARE_TITLE, text, url }).then(function() {
      if (kind) logFeature("share-sheet", kind);
    }).catch(function() {});
    return;
  }
  const full = text ? text + "\n" + url : url;

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(full).then(function() {
      if (kind) logFeature("share-save", kind);
      showShareToast("공유 문구가 복사되었습니다! 붙여넣기 해주세요 📋");
    }).catch(function() {
      showShareToast(url);
    });
    return;
  }
  // execCommand 폴백 (구형 브라우저)
  const ta = document.createElement("textarea");
  ta.value = full;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.focus();
  ta.select();
  try {
    const copied = document.execCommand("copy");
    if (copied === true && kind) logFeature("share-save", kind);   // false = 복사를 못 했다(안내 글은 지금처럼)
    showShareToast("공유 문구가 복사되었습니다! 붙여넣기 해주세요 📋");
  }
  catch (e) { showShareToast(url); }
  document.body.removeChild(ta);
}

// 헤더 🔗 — 앱 전체 소개(딥링크 아님)
function shareApp() {
  shareLink(
    "고척교회 성경말씀 암송이에요 📖\n" +
    "매주 말씀을 단계별 빈칸으로 채우며 마음에 새길 수 있어요.\n" +
    "로그인 없이 바로 체험해볼 수 있습니다. 함께해요! 🙌",
    SHARE_HOME,
    5   // 보내기 기록 종류 — 앱 소개(글)
  );
}

// 이번주 말씀 — 목장 단톡방 전파용(딥링크)
function shareWeeklyVerse(verse) {
  shareLink(
    `[고척교회] 이번주 말씀 · ${verse.refShort}\n` +
    `"${verse.text}"\n\n` +
    "로그인 없이 바로 외워볼 수 있어요. 함께해요! 🙌",
    verseShareUrl(verse.no),
    9   // 보내기 기록 종류 — 이번 주 말씀 주소(글 · 지금 숨김 WEEKLY_SHARE=false — 켜면 그대로 세진다)
  );
}

// 암송 완료 직후 — 공유 동기가 가장 높은 순간(딥링크)
function shareMyVerse(verse) {
  shareLink(
    `저는 오늘 ${verse.refShort} 말씀을 마음에 새겼어요 🙌\n` +
    `"${verse.text}"\n\n` +
    "함께 말씀 암송해요! 로그인 없이 바로 시작할 수 있어요.",
    verseShareUrl(verse.no),
    6   // 보내기 기록 종류 — 외운 말씀(글)
  );
}

// 공유 결과 토스트 메시지 — ms(있으면) = 떠 있는 시간(💬 카톡 묵상 「카카오 연결을 준비하고 있어요…」는 길게 띄우고 끝나면 hideShareToast 로 걷는다 · js/kakao-memo.js kmWait) · 없으면 2.8초
function showShareToast(msg, ms) {
  const existing = document.getElementById("share-toast");
  if (existing) existing.remove();
  const toast = document.createElement("div");
  toast.id = "share-toast";
  toast.className = "share-toast";
  toast.textContent = msg;
  document.body.appendChild(toast);
  setTimeout(function() { toast.classList.add("share-toast-show"); }, 10);
  setTimeout(function() {
    toast.classList.remove("share-toast-show");
    setTimeout(function() { toast.remove(); }, 400);
  }, ms > 0 ? ms : 2800);
}
// 떠 있는 공유 토스트를 걷는다 — 그 글일 때만(그사이 다른 토스트가 떴으면 그대로 둔다)
function hideShareToast(msg) {
  const t = document.getElementById("share-toast");
  if (t && t.textContent === msg) t.remove();
}

// ------------------------------------------------------------
// 카카오톡 인앱 브라우저 → 기본(외부) 브라우저로 열기 유도
//   안드로이드: 자동 전환(세션당 1회). 아이폰: 자동이 막히면 배너 버튼으로.
// ------------------------------------------------------------
const PLAY_APP_ID = "kr.onlybible.gocheok";   // 플레이 앱(TWA) — 카톡 안 브라우저에서 깔린 앱으로 넘길 때
// 카톡 안 브라우저에서 앱 · 브라우저로 넘긴 뒤 — 이 창이 가려지면(다른 쪽이 열렸다) 카톡 창을 닫는다(친구 2026-11-06 「카카오톡에서도 페이지가 열리는데 안 열리게」).
//   닫는 주소는 교회 어드민 js/core/inapp.js closeUrl 과 같다(아이폰 kakaoweb://closeBrowser · 안드로이드 kakaotalk://inappbrowser/close).
//   가려진 동안 타이머가 멈추는 카톡이면 돌아오는 순간 닫힌다(대화방이 보인다). 넘기기가 아무 일도 안 했으면(창이 그대로 보이면) 닫지 않는다.
function kakaoCloseWhenHidden(ua) {
  if (!/KAKAOTALK/i.test(ua)) return;
  const close = /iphone|ipad|ipod/i.test(ua) ? "kakaoweb://closeBrowser" : "kakaotalk://inappbrowser/close";
  const h = () => {
    if (document.visibilityState !== "hidden") return;
    document.removeEventListener("visibilitychange", h);
    setTimeout(() => { location.href = close; }, 300);
  };
  document.addEventListener("visibilitychange", h);
}
// 📖 카톡 카드(이번 주 말씀 보내기)의 「말씀 외워 보기」에서 온 길(?kk=1 · js/pray-share.js pshKakaoTemplate) — 친구 2026-11-06
//   「안드로이드: 앱이 깔려 있으면 첫화면, 앱이 없으면 설치 안내」 · 「아이폰은 무조건 앱 설치로」.
//   안드로이드(카톡 안 · 크롬 모두): 플레이 앱을 콕 집어 첫 화면으로 — 없으면 설치 안내(/install/ · S.browser_fallback_url) ·
//   2.5초가 지나도 창이 보이면(아무 일도 안 됐다) 설치 안내로 · 카톡 안이면 넘긴 뒤 카톡 창을 닫는다.
//   아이폰 · 아이패드: 늘 설치 안내(앱이 깔렸는지 알 길이 없다 — 유니버설 링크 없음). PC 는 아무것도 안 한다(카드의 PC 주소는 처음부터 설치 안내).
//   (그 전 카드의 「말씀 외워 보기」 ?v=번호&kk=1 도 같은 길 — 구절이 아니라 첫 화면 · 설치 안내로)
function routeKakaoCard() {
  let u;
  try { u = new URL(location.href); } catch (e) { return false; }
  if (u.searchParams.get("kk") !== "1") return false;
  u.searchParams.delete("kk");
  try { history.replaceState(null, "", u.pathname + u.search + u.hash); } catch (e) {}
  const ua = navigator.userAgent || "";
  const install = u.origin + "/install/";
  if (/android/i.test(ua)) {
    location.href = "intent://" + u.host + "/#Intent;scheme=https;package=" + PLAY_APP_ID +
      ";S.browser_fallback_url=" + encodeURIComponent(install) + ";end";
    setTimeout(() => { if (document.visibilityState === "visible") location.replace(install); }, 2500);
    kakaoCloseWhenHidden(ua);
    return true;
  }
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) { location.replace(install); return true; }
  return false;
}
function promptOpenExternal() {
  const ua = navigator.userAgent || "";
  if (!/KAKAOTALK/i.test(ua)) return; // 카톡 인앱 브라우저일 때만

  const isIOS = /iphone|ipad|ipod/i.test(ua);
  const isAndroid = /android/i.test(ua);
  // ⚠️ 이 넘김은 loadVerses(→ ?v= 를 읽어 지움)보다 먼저다 — 넘기는 주소에 구절 바로가기(?v=)가 남아 있어야 한다(맨 아래 시작 차례).
  // 앱이 없어 카톡이 아래 ①의 fallback 주소(표 kx=1)를 이 창에 다시 연 길이면 — 표를 떼고(?v= 는 남긴다) ② 브라우저 쪽으로
  let url = location.href, backFromApp = false;
  try {
    const u = new URL(url);
    if (u.searchParams.get("kx") === "1") {
      backFromApp = true; u.searchParams.delete("kx"); url = u.toString();
      history.replaceState(null, "", u.pathname + u.search + u.hash);
    }
  } catch (e) {}
  const hostPath = url.replace(/^https?:\/\//, "");
  let backUrl = url;
  try { const b = new URL(url); b.searchParams.set("kx", "1"); backUrl = b.toString(); } catch (e) {}

  // 안드로이드 ① 플레이 앱을 콕 집어(package) — 깔려 있으면 앱이 그 주소(?v= 구절)로 연다. 앱 링크 확인과 상관없다
  //   (2026-11-06 친구 「갤럭시에서 열었는데 브라우저에서 열려요」 — 패키지 없는 intent 는 카톡 · 폰이 브라우저를 골랐다).
  //   앱이 없으면 카톡이 S.browser_fallback_url(같은 주소 + kx=1)을 이 창에 연다(카카오 웹뷰 예제와 같은 꼴) → 다시 이 함수가 ②로.
  const appIntent =
    "intent://" + hostPath + "#Intent;scheme=https;package=" + PLAY_APP_ID + ";S.browser_fallback_url=" + encodeURIComponent(backUrl) + ";end";
  // 안드로이드 ② 패키지를 정하지 않은 https intent — 기본 브라우저(앱 링크가 확인된 폰이면 앱 · 예전엔 크롬을 콕 집어 깔린 앱으로 안 갔다)
  const androidIntent =
    "intent://" +
    hostPath +
    "#Intent;scheme=https;S.browser_fallback_url=" +
    encodeURIComponent(url) +
    ";end";
  // iOS·기타: 카카오 공식 외부 열기 스킴(기본 브라우저 — 아이폰 앱은 유니버설 링크가 없어 사파리로 간다)
  const kakaoExt = "kakaotalk://web/openExternal?url=" + encodeURIComponent(url);
  const ext = isAndroid ? androidIntent : kakaoExt;

  // 1) 세션당 한 번씩 자동 전환(실패 시 무한 리다이렉트 방지) — 안드로이드는 앱 먼저(앱에서 돌아온 길이면 건너뛴다) → 브라우저.
  //   앱을 부른 뒤 2.5초가 지나도 이 창이 보이면(앱도 fallback 도 안 됐다) 브라우저로.
  const once = (k) => { try { if (sessionStorage.getItem(k)) return false; sessionStorage.setItem(k, "1"); } catch (e) {} return true; };
  if (isAndroid && !backFromApp && once("kakaoExtApp")) {
    location.href = appIntent;
    setTimeout(() => { if (document.visibilityState === "visible" && once("kakaoExtTried2")) location.href = ext; }, 2500);
    kakaoCloseWhenHidden(ua);
  } else if (once("kakaoExtTried2")) {
    location.href = ext;
    kakaoCloseWhenHidden(ua);
  }

  // 2) 상단 안내 배너(자동 전환이 막힌 경우 수동 버튼/가이드)
  const bar = document.createElement("div");
  bar.className = "kakao-ext-bar";
  bar.innerHTML = `
    <span class="kakao-ext-msg">카카오톡에서는 음성 암송 등 일부 기능이 제한돼요.</span>
    <a class="kakao-ext-open" href="${ext}">${isAndroid ? "앱 · 기본 브라우저로 열기" : "기본 브라우저로 열기"}</a>
    <button type="button" class="kakao-ext-close" aria-label="닫기">✕</button>
    <span class="kakao-ext-hint">안 열리면 우측 ${isIOS ? "하단 공유 → ‘Safari로 열기’" : "⋮ → ‘다른 브라우저로 열기’"}</span>`;
  document.body.prepend(bar);
  bar.querySelector(".kakao-ext-close").addEventListener("click", () => bar.remove());
}

// ------------------------------------------------------------
// 시작
// ------------------------------------------------------------
// ----  PWA 홈 화면 추가: beforeinstallprompt 캡처 ----
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  window.__pwaInstallPrompt = e;
  // 요약 화면이 이미 렌더링된 상태라면 버튼을 바로 활성화
  const btn = document.getElementById("install-btn");
  if (btn) btn.hidden = false;
});

window.addEventListener("appinstalled", () => {
  window.__pwaInstallPrompt = null;
  const btn = document.getElementById("install-btn");
  if (btn) btn.hidden = true;
});

// ------------------------------------------------------------
// 첫 방문 인트로 + 도움말
// ------------------------------------------------------------
// ------------------------------------------------------------
// 관리자 '오늘의 메시지'(공지·격려) — 그날 첫 접속 1회 모달.
//   app_config.dailyMessage = { id, type:"notice"|"cheer", title, body, from, to }
//   표시 조건: from<=오늘<=to (각 비면 무제한) AND 그 메시지를 오늘 아직 안 봄
//   하루 1회 판별: localStorage "memorize-dailymsg::<사용자>::<id>::<날짜>"
// ------------------------------------------------------------
function dailyMsgSeenKey(id) {
  const u = loadUser();
  const uid = u && u.user_id ? u.user_id : "guest";
  return `memorize-dailymsg::${uid}::${id}::${todayYmd()}`;
}
function dailyMsgActive(m) {
  if (!m || !m.body) return false;
  const today = todayYmd();
  if (m.from && today < m.from) return false; // 시작 전
  if (m.to && today > m.to) return false;      // 종료 후
  return true;
}
let _skipAutoDaily = false; // 미리보기(?preview=daily) 때 자동 표시를 막아 중복 노출 방지
// 오늘의 묵상 창이 다른 팝업(공지) 뒤에서 차례를 기다리는 동안 true(showMeditationModal 이 세우고 뜨는 순간 내린다 · 2026-12-24) —
//   📿 안내(maybeShowPtPromo)가 이것을 보고 묵상보다 먼저 끼어들지 않는다(둘 다 0.3초마다 다시 보므로 표시가 없으면 누가 먼저 뜰지 모른다).
let _medModalPending = false;

// 활성(기간 내) 목록에서 표시할 하나 고르기 — 겹치면 가장 최근 등록(id 큰 것)
function pickActiveDailyMessage(value) {
  const list = Array.isArray(value) ? value : (value && value.body ? [value] : []);
  const active = list.filter(dailyMsgActive);
  if (!active.length) return null;
  return active.reduce((a, b) => (Number(b.id) > Number(a.id) ? b : a));
}

// 웹으로 오신 분께 스토어 앱 안내 한 줄(2026-10-09 · 친구 요청 — 안드로이드는 플레이스토어, 아이폰은 App Store).
//   첫 화면 「오늘 할 일」 위 한 줄 카드(창으로 띄우지 않는다 — 어르신께 창은 이미 오늘의 메시지·묵상으로 많다).
//   ⚠️ 안 뜨는 곳: 앱 안(플레이 앱 · 아이폰 앱) · 새 플레이 앱을 연 적이 있는 폰 · 크롬이 「관련 앱이 깔려 있다」고 답한 폰 ·
//      아이폰 사파리 탭(애플 「스마트 앱 배너」가 맨 위에 대신 뜬다 — index.html 의 apple-itunes-app) · 컴퓨터.
//   「✕」는 30일 동안 안 보이게 한다(웹으로 계속 쓰셔도 괜찮다 — 성도님이 고르신다).
//   말은 참인 것만: 기록은 서버에 있어 같은 소속·이름이면 이어진다.
const STORE_NUDGE_SNOOZE_KEY = "store-nudge-snooze";
const IOS_APP_STORE_URL = "https://apps.apple.com/app/id6811724527";
let storeAppInstalled = false;   // 크롬 getInstalledRelatedApps 가 알려 주면 true(안드로이드만 · manifest related_applications)
function storeNudgeKind() {
  try {
    const ua = navigator.userAgent || "";
    if (typeof isNativeApp === "function" && isNativeApp()) return null;
    if (/Android/i.test(ua)) {
      if (openedByPlayApp() || isPlayNewApp() || storeAppInstalled) return null;
      if (isPlayStoreApp() && !isBrowserTab()) return null;   // 앱 창(옛 앱 포함 — 옛 앱 분께는 따로 창이 뜬다)
      return "play";
    }
    if (/iPhone|iPad|iPod/i.test(ua)) {
      const standalone = window.navigator.standalone === true ||
        !!(window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
      const otherBrowser = /CriOS|FxiOS|EdgiOS|KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\//i.test(ua);
      if (!standalone && !otherBrowser) return null;   // 사파리 탭 — 애플 띠가 맡는다
      return "ios";
    }
  } catch (e) {}
  return null;
}
function storeNudgeSnoozed() {
  try { const t = Number(localStorage.getItem(STORE_NUDGE_SNOOZE_KEY) || 0); return t && Date.now() < t; } catch (e) { return false; }
}
function renderStoreNudge() {
  const el = document.getElementById("store-nudge");
  if (!el) return;
  const kind = storeNudgeKind();
  if (!kind || storeNudgeSnoozed()) { el.hidden = true; el.innerHTML = ""; return; }
  const href = kind === "play" ? NEW_APP_STORE_INTENT : IOS_APP_STORE_URL;
  const where = kind === "play" ? "플레이스토어" : "App Store";
  el.innerHTML = `<div class="store-nudge">
      <span class="sn-ic">📱</span>
      <span class="sn-tx"><b>${where}에 앱이 나왔어요</b><span class="sn-sub">위젯도 쓸 수 있고, 기록은 그대로 이어져요</span></span>
      <a class="sn-go" id="store-nudge-go" href="${href}" ${kind === "ios" ? 'target="_blank" rel="noopener"' : ""}>앱 받기</a>
      <button class="sn-x" id="store-nudge-x" aria-label="30일 동안 안 보기">✕</button>
    </div>`;
  el.hidden = false;
  document.getElementById("store-nudge-x").addEventListener("click", () => {
    try { localStorage.setItem(STORE_NUDGE_SNOOZE_KEY, String(Date.now() + 30 * 86400000)); } catch (e) {}
    el.hidden = true; el.innerHTML = "";
  });
}
// 크롬(안드로이드)이 「이 사이트의 관련 앱이 깔려 있다」고 알려 주면 카드를 거둔다 — 한 번만 묻는다.
try {
  if (navigator.getInstalledRelatedApps) {
    navigator.getInstalledRelatedApps().then((apps) => {
      if (apps && apps.some((a) => a && a.id === "kr.onlybible.gocheok")) { storeAppInstalled = true; renderStoreNudge(); }
    }).catch(() => {});
  }
} catch (e) {}

// 옛 테스트 앱 → 새 앱 안내(2026-10-09 · 플레이 새 앱 kr.onlybible.gocheok 출시).
//   옛 앱 `kr.onlybible.gocheok.memorize` 는 「출시 안 됨」이라 새로 받을 수 없고 테스터 폰에만 남아 있다(지우지 않는 한 계속 돈다).
//   ⚠️ 말은 어느 경우에도 참인 것만 — 기록은 서버에 있어 같은 소속·이름으로 들어오면 이어진다 · 알림은 앱마다 따로 잡힌다.
//   「새 앱 받기」는 플레이스토어 앱을 바로 연다(intent · 안 되면 웹 주소로).
const OLD_APP_NOTICE_KEY = "old-app-notice";
const NEW_APP_STORE_INTENT = "intent://details?id=kr.onlybible.gocheok#Intent;scheme=market;package=com.android.vending;" +
  "S.browser_fallback_url=" + encodeURIComponent("https://play.google.com/store/apps/details?id=kr.onlybible.gocheok") + ";end";
function maybeShowOldPlayAppNotice() {
  if (!openedByOldPlayApp()) return;
  try { if (sessionStorage.getItem(OLD_APP_NOTICE_KEY) === "1") return; sessionStorage.setItem(OLD_APP_NOTICE_KEY, "1"); } catch (e) {}
  const open = () => {
    if (document.querySelector(".cheer-overlay")) { setTimeout(open, 300); return; }
    const wrap = document.createElement("div");
    wrap.id = "old-app-modal";
    wrap.className = "cheer-overlay";
    wrap.innerHTML = `
      <div class="cheer-card dmsg-card notice" role="dialog" aria-modal="true">
        <div class="cheer-ref dmsg-badge">📱 새 앱 안내</div>
        <div class="dmsg-title">새 앱으로 옮겨 주세요</div>
        <div class="cheer-msg dmsg-body">지금 쓰시는 앱은 시험하던 옛 앱이에요.<br>플레이스토어에 정식 앱 <b>「고척교회 성경말씀 암송」</b>이 나왔어요.<br><br>
          ① 아래 「새 앱 받기」로 설치해 주세요.<br>
          ② 새 앱에서 같은 소속·이름으로 들어오시면 기록이 그대로 이어져요.<br>
          ③ 설정에서 「매일 암송 알림 받기」를 한 번 다시 눌러 주세요(알림은 앱마다 따로 켜야 해요).<br>
          ④ 새 앱이 잘 열리면 이 옛 앱은 지우셔도 돼요.</div>
        <div class="song-modal-actions">
          <button class="summary-help" id="old-app-later">나중에</button>
          <a class="cheer-ok" id="old-app-get" href="${NEW_APP_STORE_INTENT}" style="text-decoration:none;display:inline-block;text-align:center">새 앱 받기</a>
        </div>
      </div>`;
    document.body.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add("show"));
    const close = () => { wrap.classList.remove("show"); setTimeout(() => wrap.remove(), 250); };
    const done = wireModalConfirm(document.getElementById("old-app-later"), close);
    document.getElementById("old-app-get").addEventListener("click", () => { setTimeout(done, 300); });
    wrap.addEventListener("click", (e) => { if (e.target === wrap) done(); });
  };
  open();
}

function maybeShowDailyMessage() {
  if (_skipAutoDaily || !window.api || !api.getConfig) return;
  api.getConfig("dailyMessage").then((d) => {
    const m = pickActiveDailyMessage(d && d.value);
    if (m) {                                     // ① 관리자 공지·격려가 있으면 표시(하루 1회)
      const key = dailyMsgSeenKey(m.id || "x");
      let seen = false;
      try { seen = localStorage.getItem(key) === "1"; } catch {}
      if (!seen) {
        try { localStorage.setItem(key, "1"); } catch {}
        showDailyMessage(m);
      }
    }
    showAfterDailyMessage();                      // ② 오늘의 묵상 → ③ 📿 기도노트 안내(모달은 겹치지 않게 순서대로 뜸)
  }).catch(() => { showAfterDailyMessage(); });
}
// ② 공지 유무와 무관하게 오늘의 묵상은 항상 표시 → ③ 📿 「기도제목을 적어 보세요」 안내(하루 한 번 · maybeShowPtPromo).
//   ③ 은 묵상이 뜰지 정해진 뒤에 부른다 — 묵상은 설교 자료를 받은 뒤에야 떠서, 먼저 부르면 안내가 묵상을 앞지른다.
//   ⚠️ '내게 주시는 말씀' 홍보 팝업(maybeShowSermonChatPromo)은 이제 부르지 않는다(친구 2026-12-24 「이제 띄우지 마세요」) — 함수는 남겨 두었다.
function showAfterDailyMessage() {
  const med = maybeShowWeeklyMeditation();
  Promise.resolve(med).then(maybeShowPtPromo, maybeShowPtPromo);
}

// 긴 본문을 문장 경계에서 약 절반으로 줄인다(오늘의 묵상이 너무 길지 않게).
function halfText(text) {
  const t = String(text || "").trim();
  const parts = t.match(/[^.!?。]+[.!?。]*\s*/g);
  if (!parts || parts.length <= 1) return t;
  const target = t.length * 0.5;
  let out = "";
  for (const p of parts) { out += p; if (out.length >= target) break; }
  return out.trim();
}

// buildWeeklyMeditations가 '풍성한' 결과(요일별 여러 항목)를 만들 수 있는 설교인지.
// 없으면(주로 주일 예배 직후, 설교가 아직 아카이브에 안 올라온 잠깐의 공백) 전주 자료로 대체할지 판단하는 데 쓴다.
function sermonHasMeditationContent(s) {
  return !!(s && (
    (s.dailyMeditations && s.dailyMeditations.length) ||
    (s.points && s.points.length) ||
    (s.questions && s.questions.length)
  ));
}

// 그 설교의 묵상 주기가 이미 시작됐나 — 주기는 **등록일 다음 날(월)부터** 돈다.
//   등록일이 오늘이거나 아직 안 왔으면(주일 오후에 막 올라온 설교) 아직 시작 전이다.
// ⚠️ 날짜를 못 읽으면 「시작됐다」로 본다 — 자료가 있는데 안 보여 주는 쪽이 더 나쁘다.
function sermonCycleStarted(sermon, parts) {
  if (!sermonHasMeditationContent(sermon)) return false;
  const d = String((sermon && sermon.date) || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return true;
  const p = parts || kstDateParts() || {};
  if (!p.y) return true;
  const today = `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
  return d < today;
}

// 공지가 없는 날: 이번주 말씀 + 연결 설교의 핵심포인트·적용질문으로 '오늘의 묵상'을 매일 다르게 보여준다.
function buildWeeklyMeditations(verse, sermon) {
  // ① 설교에 7일치 묵상(dailyMeditations)이 있으면 그것을 그대로 쓴다(요일별로 하나씩).
  const daily = (sermon && sermon.dailyMeditations) || [];
  if (daily.length) {
    return daily
      .filter((d) => d && (d.message || d.question))
      .map((d) => ({ heading: d.heading || "", message: d.message || "", question: d.question || "" }));
  }
  // ② 없으면(예전 설교) 기존처럼 핵심포인트+적용질문으로 구성한다.
  const items = [];
  const pts = (sermon && sermon.points) || [];
  const qs = (sermon && sermon.questions) || [];
  const n = Math.max(pts.length, qs.length);
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = qs.length ? qs[i % qs.length] : "";
    const full = p ? (p.body || "") : ((sermon && sermon.summary) || verse.text);
    const message = halfText(full);            // 핵심포인트 전문 대신 절반 분량으로
    if (!message && !q) continue;
    items.push({ heading: p ? (p.heading || "") : "", message, question: q });
  }
  if (!items.length) {
    // 이번주 설교가 말씀 아카이브에 아직 등록 전(주로 주일 예배 직후 관리자가 올리기 전 잠깐의 공백).
    // 예전엔 이때 이번주 말씀 본문만 밋밋하게 보여줘서 '멈춘 것처럼' 보였다 — 안내 문구로 구분.
    items.push(!sermon
      ? { heading: "", message: "이번 주 설교 묵상 자료를 준비하고 있어요.\n잠시 후 다시 확인해 주세요 🙏", question: "" }
      : { heading: "", message: verse.text, question: "오늘 이 말씀을 삶의 어느 자리에 적용할 수 있을까요?" });
  }
  return items;
}

// force   : '하루 1회' 제한을 무시하고 무조건 표시(미리보기·버튼)
// withTabs: 요일 탭 표시 여부 — 자동 팝업/어드민 미리보기는 false(성도가 보는 그대로), 매일묵상 버튼만 true
// source  : 열람 기록을 어느 이름으로 남길지만 가른다(화면 동작은 안 바뀐다).
//           "widget" = 아이폰 위젯 탭 · "preview" = 관리자 미리보기(안 남김) ·
//           안 넘기면 지금까지대로(force 면 meditation, 아니면 meditation-auto).
function maybeShowWeeklyMeditation(force, withTabs, source) {
  const info = getWeeklyVerseInfo();
  if (!info || !info.verse) return;
  // 돌려주는 약속은 「묵상 창이 뜰지 정해졌을 때」 끝난다(showAfterDailyMessage 가 그 뒤에 📿 안내를 부른다 · 2026-12-24) — 실패해도 맨 끝 catch 가 삼킨다.
  return loadSermons().then((sermons) => {
    // ── 교회의 실제 주기 (2026-09-12 성도님 확인 + 운영 기록 실측) ──────────────
    //   토요일 오후   주간 말씀 행(verses)이 들어온다 — 설교 제목·설교자까지 함께.
    //                 실측: 30~36번 입력이 토 16:12~21:02(34번만 일요일 아침 한 번).
    //   주일 오후     설교 아카이브(sermons)에 요약·요일묵상 7개가 들어온다(svc_date = 그 주일).
    //                 실측: 31~36번 입력이 주일 13:54~19:16.
    //   일요일        그 주간 말씀 행에 설교 동영상(sermon_url)이 붙는다.
    //   월~일         그 설교의 묵상이 요일마다 하나씩 도는 한 주기.
    // 그래서 **가르는 것은 요일이 아니라 「그 설교의 주기가 시작됐는가」**다(sermonCycleStarted).
    const p = kstDateParts() || {};
    const todayDow = p.y ? new Date(p.y, (p.m || 1) - 1, p.d || 1).getDay() : (kstDayNumber() % 7);
    // ⚠️ **요일로 가르지 않는다**(2026-09-12 성도님 제보로 고침). 전에는 「토·일이면 무조건
    //    직전 주」였는데, 이번 주 구절이 늦게 등록되면 그 규칙이 한 주 더 뒤로 밀어 **2주 전**
    //    묵상을 보여 줬다 — 9/6 에 요일묵상 7개까지 갖춰 등록된 설교를 두고 8/30 것을 띄웠다.
    //    가르는 것은 요일이 아니라 **그 설교의 주기가 시작됐는가**다(위 주석의 원래 뜻 그대로).
    //    주기는 등록일 **다음 날(월)** 부터 도므로, 등록일이 오늘이면(주일 오후에 막 올라온
    //    이번 설교) 아직 시작 전이라 직전 주 것을 쓴다. 이번 구절의 설교가 아예 없을 때도 같다.
    //    ⚠️ 되돌릴 자리는 **직전 주에 실제로 자료가 있을 때뿐**이다 — 없으면 이번 것을 그대로
    //       두어 「준비 중」 안내가 뜨게 한다(빈 화면보다 낫다).
    let verse = info.verse;
    let sermon = findSermonForVerse(verse.no, sermons);
    let usingPrev = false;
    if (!sermonCycleStarted(sermon, p) && info.prevVerse) {
      const pv = info.prevVerse;
      const ps = findSermonForVerse(pv.no, sermons);
      if (sermonHasMeditationContent(ps)) { verse = pv; sermon = ps; usingPrev = true; }
    }
    const items = buildWeeklyMeditations(verse, sermon);
    if (!items.length) return;
    // 월=0 … 일=6 (발행 주기가 월~일이므로 요일 인덱스도 월요일 기준). 7개면 요일마다 고정, 그보다 적으면 순환.
    const dayIdx = (todayDow + 6) % 7;
    const pick = dayIdx % items.length;
    if (!force) {                                // 하루 1회만 자동 표시(미리보기는 무시). 이번주 구절 기준으로 고정(대체 여부 무관).
      const key = dailyMsgSeenKey(`med-${info.verse.no}-${pick}`);
      try { if (localStorage.getItem(key) === "1") return; } catch {}
      try { localStorage.setItem(key, "1"); } catch {}
    }
    // ⚠️ 시편 배너용 자료를 창을 그리기 **전에** 받아 둔다(2026-09-11, 성도님 요청 —
    //    매일 묵상과 시편 액자를 연계). 그린 뒤에 끼워 넣으면 창이 뜬 다음 배너만 늦게
    //    나타나 깜빡인다. js/psalm.js 의 게이트·캐시를 그대로 쓴다 — 여기서 새로 만들지
    //    않는다. 게이트가 꺼져 있으면(지금 상태) fetchPsalm 자체를 안 부른다.
    const fetchPsalm = (psalmVisible() && typeof loadPsalmVerses === "function")
      ? loadPsalmVerses().then(() => psalmToday()).catch(() => null)
      : Promise.resolve(null);
    // ⚠️ 시편과 **나란히** 받는다. 체인으로 이으면 시편이 끝난 뒤에야 찬양을 요청해
    //    창이 두 번 늦게 뜬다 — 깜빡임을 피하려다 더 나쁜 지연을 만든다.
    // ⚠️ fetchTodaySong 은 캐시가 있으면 서버를 안 친다(첫 화면이 대개 먼저 채운다).
    //    실패는 그 안에서 삼킨다 — 여기서 새면 바깥 catch 에 걸려 **묵상 창이 통째로 안 뜬다.**
    const fetchSong = fetchTodaySong();
    const fetchBless = fetchTodayBlessing();   // 셋 다 나란히 — 체인으로 잇지 않는다(위 주석)
    return Promise.all([fetchPsalm, fetchSong, fetchBless]).then(([todayPsalm, todaySong, todayBless]) => {
      // ⚠️ 여기가 창이 **실제로 뜨는** 자리다 — 이 앞은 두 fetch 가 성공해야 도착한다.
      //    logFeature 를 여기로 옮겼다(2026-09-23 리뷰) — 예전엔 이 Promise.all 앞에서
      //    불러 「기록은 남는데 창은 안 뜨는」 좁은 틈이 있었다(지금은 두 fetch 가 각자
      //    실패를 삼켜 못 일어나지만, 그 계약이 나중에 바뀌면 조용히 벌어진다).
      //    저절로 뜬 것과 눌러서 연 것을 가른다 — 뭉쳐 남기면 「묵상을 본 사람 = 앱을 연 사람」이
      //    되어 숫자가 뜻을 잃는다. 나중에 meditation ÷ meditation-auto 로 능동 비율을 본다.
      // ⚠️ 위젯 탭(source="widget")도 스스로 누른 능동이지만 **경로가 달라 따로 센다** —
      //    잠금화면에서 들어온 길이라 첫 화면 단추와 뜻이 같지 않고, 한 이름으로 뭉치면
      //    위젯이 실제로 쓰이는지 영영 알 수 없다. 「스스로 찾아 연 분」은 meditation ∪
      //    meditation-widget 이고, 「묵상을 본 분」은 거기에 meditation-auto 까지 합친 것이다.
      // ⚠️ 관리자 미리보기(source="preview")는 **아예 안 남긴다** — 성도님 행위가 아니라
      //    숫자를 부풀리는 오염원이다. 쌓인 행에는 day·feature·item 만 남아 나중에 못 갈라낸다.
      if (source !== "preview") {
        logFeature(source === "widget" ? "meditation-widget"
                                       : source === "kakao" ? "meditation-kakao"   // 💬 카톡 묵상 카드(「묵상 펴 보기」 · 카드 누름)의 ?w=kmed(2026-12-24) — 위젯처럼 길이 달라 따로 센다
                                       : (force ? "meditation" : "meditation-auto"), info.verse.no);
      }
      // 자동 팝업·어드민 미리보기는 '오늘 것 하나만'. 요일 탭은 매일 묵상 버튼으로 열 때만.
      // preview — 관리자 미리보기(source "preview")에서 연 창이라는 표식 · 그 창에서 연 「카톡·문자로 보내기」 판은 기록을 남기지 않는다(2026-11-06 · openMedShare 의 opts.preview → pshState.noLog)
      showMeditationModal(items, pick, verse, sermon, !!withTabs, usingPrev, { psalm: todayPsalm, song: todaySong, blessing: todayBless, preview: source === "preview" });
    });
  }).catch(() => {});
}

// 오늘의 묵상 모달 — 이번주 묵상 전체를 탭으로 넘겨볼 수 있다(기본은 오늘 것).
// usingPrev: 이번주 설교가 아직 준비 전이라 전주 자료로 대체해 보여주는 중임을 표시.
// extra.psalm: 시편 게이트가 켜져 있고 오늘 열린 편이 있을 때만 온다(그 밖엔 null) —
// extra.song: 찬양 게이트가 켜져 있고 오늘의 찬양이 있을 때만 온다(그 밖엔 null) —
// 여기서는 그 값만 보고 배너를 그릴지 말지 정한다(게이트·시작일 판단을 다시 하지 않는다).
// extra.preview: 관리자 미리보기(previewDailyMessage → source "preview")에서 연 창일 때만 true — 「카톡·문자로 보내기」 판에 넘겨 그 판의 기록을 안 남긴다(2026-11-06).
function showMeditationModal(items, startIdx, verse, sermon, showTabs, usingPrev, extra) {
  const todayPsalm = extra && extra.psalm;
  const todaySong = extra && extra.song;
  const todayBless = extra && extra.blessing;
  // 탭은 요일 한 글자(7일치일 때). 그 외에는 번호 — 제목을 쓰면 너무 길어 화면을 잡아먹는다.
  // 발행 주기가 월~일이라 배열 인덱스도 월요일 시작(maybeShowWeeklyMeditation의 dayIdx와 동일 기준).
  const DAYS = ["월", "화", "수", "목", "금", "토", "일"];
  const tabLabel = (i) => (items.length === 7 ? DAYS[i] : String(i + 1));
  _medModalPending = true;
  const open = () => {
    if (document.querySelector(".cheer-overlay")) { setTimeout(open, 300); return; }
    _medModalPending = false;
    const wrap = document.createElement("div");
    wrap.id = "daily-message";
    wrap.className = "cheer-overlay";
    const look = medBgVisible();   // 🌿 날마다 바뀌는 배경 · 제목 글꼴(MED_BG_OPEN) — 탭 i 는 오늘에서 (i - startIdx) 날 떨어진 날의 꼴
    const lookDay = look ? kstDayNumber() : null;
    wrap.innerHTML = `
      <div class="cheer-card dmsg-card med${look ? " has-bg" : ""}" role="dialog" aria-modal="true">
        ${look ? '<div class="med-hero" aria-hidden="true"></div>' : ""}
        <div class="cheer-ref dmsg-badge">🌿 오늘의 묵상${usingPrev ? ' <span class="med-prev-tag">지난주</span>' : ""}</div>
        ${showTabs && items.length > 1
          ? `<div class="med-tabs">${items.map((it, i) =>
              `<button class="med-tab${i === startIdx ? " today" : ""}" data-i="${i}">${tabLabel(i)}</button>`).join("")}</div>`
          : ""}
        <div class="dmsg-title" id="med-title"></div>
        <div class="cheer-msg dmsg-body" id="med-body"></div>
        ${sermon && medShareVisible() ? `<button class="pr-share" id="med-share">${haSvg("share", "pra-ic")}카톡·문자로 보내기</button>` : ""}
        <div id="km-med-slot">${kmMedHtml()}</div>
        <div class="med-actions">
          ${verse && verse.url ? `<a class="med-more" id="med-watch" href="${verse.url}" target="_blank" rel="noopener">설교</a>` : ""}
          ${sermon ? `<button class="med-more" id="med-sermon">요약</button>` : ""}
          <button class="cheer-ok" id="dmsg-ok">확인</button>
        </div>
        ${todayPsalm ? `<button class="med-psalm-cta" id="med-psalm">🐑 쉴만한 물가 · ${psalmEsc(todayPsalm.refShort || todayPsalm.refFull)}</button>` : ""}
        ${todayBless ? `<button class="med-pray-cta" id="med-pray">🙏 기도 · ${boardEsc(todayBless.title)}</button>` : ""}
        ${todaySong ? `<button class="med-song-cta" id="med-song">🎵 찬양 · ${boardEsc(todaySong.song)} <span class="ext-mark">↗</span></button>` : ""}
      </div>`;
    applyMedA(wrap, todayPsalm, todayBless, todaySong);   // 묵상 A안(MED_LAYOUT) — 아래에서 올라오는 넓은 판
    document.body.appendChild(wrap);
    const card = wrap.querySelector(".dmsg-card");
    const toTop = () => { if (card) { card.scrollTop = 0; requestAnimationFrame(() => { card.scrollTop = 0; }); } };
    let cur = startIdx;   // 지금 보고 있는 요일 — 📤 보내기가 이 묵상을 그린다
    const render = (i) => {
      const it = items[i];
      cur = i;
      wrap.querySelector("#med-title").textContent = it.heading || "오늘의 묵상";
      wrap.querySelector("#med-body").innerHTML =
        `<div class="med-msg">${scEmphasis(it.message)}</div>` +
        (it.question
          ? (MED_LAYOUT === "a"
            ? `<div class="med-q"><b class="md-qh">${haSvg("message", "md-ic")}오늘의 적용 질문</b>${scEmphasis(it.question)}</div>`
            : `<div class="med-q"><b>💬 오늘의 적용 질문</b><br>${scEmphasis(it.question)}</div>`)
          : "");
      wrap.querySelectorAll(".med-tab").forEach((b) => b.classList.toggle("on", Number(b.dataset.i) === i));
      if (look && lookDay != null) medApplyLook(wrap, lookDay + (i - startIdx));
      toTop();
    };
    render(startIdx);
    wrap.querySelectorAll(".med-tab").forEach((b) =>
      b.addEventListener("click", () => render(Number(b.dataset.i))));
    requestAnimationFrame(() => wrap.classList.add("show"));
    const close = () => { wrap.classList.remove("show"); setTimeout(() => wrap.remove(), 250); };
    const ok = wrap.querySelector("#dmsg-ok");
    const done = wireModalConfirm(ok, close);
    // 📤 묵상 → 카톡·문자로(2026-11-04 친구) — 「🙏 오늘의 기도」 창처럼 이 창을 먼저 걷고 판을 연다
    //   (겹치면 이 창의 Esc · Enter 받이 wireModalConfirm 이 판보다 먼저 잡는다) · 「준비하고 있어요」 안내 자리(설교 없음)에는 단추가 없다.
    const mShare = wrap.querySelector("#med-share");
    if (mShare) mShare.addEventListener("click", () => {
      if (mShare.disabled) return;   // 한 번만 — 창이 걷히는 250ms 동안에도 탭이 들어와 판을 두 번 열면 첫 판의 「뒤로」가 둘째 판을 닫았다(2026-11-04 검토)
      mShare.disabled = true;
      const it = items[cur] || {};
      const m = { heading: it.heading || "", message: it.message || "", question: it.question || "",
                  sermonTitle: (sermon && sermon.title) || "", verseRef: (verse && (verse.refFull || verse.refShort)) || "", no: (verse && verse.no) || 0, idx: cur,   // 「누가복음 17장 16절」(짧은 표기 「눅 17:16」은 받는 분께 낯설다)
                  preacher: (sermon && sermon.preacher) || "", sermonDate: (sermon && sermon.date) || "" };   // 맨 아래 「차동혁 위임목사 · 2026년 11월 1일」(친구 「목사님 설교 일자도」)
      // 관리자 미리보기(?preview=daily)에서 연 창이면 판도 기록을 남기지 않는다(2026-11-06 · opts.preview → pshState.noLog) ·
      //   ⚠️ 판 부르기 줄에 객체를 바로 쓰지 말 것 — tests/pray-share.test.cjs 가 이 받이를 「닫는 중괄호 · 괄호 · 세미콜론 · 줄바꿈」이 처음 나오는 자리에서 잘라 읽는다
      const opts = { preview: !!(extra && extra.preview) };
      done();
      setTimeout(() => withLazyJs("prayShare", () => {
        if (typeof openMedShare === "function") openMedShare(m, opts);
        // 받기는 됐는데 묵상 판이 없다 = 앱을 켜 둔 채 배포를 넘겨 옛 js/pray-share.js(v3.702 이전)가 실려 있다 — 다시 눌러도 같다
        else appAlert(typeof openPrayShare === "function" ? "앱이 새 판으로 바뀌었어요. 앱을 껐다가 다시 열어 주세요." : "보내기 화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요.");
      }), 260);
    });
    // 💬 카톡으로 묵상 받기(2026-12-24) — 꺼짐 · 끊김 단추는 이 창을 먼저 걷고 연결 판을 연다(📤 보내기와 같은 까닭 — 이 창의 Esc · Enter 받이가 판보다 먼저 잡는다) ·
    //   자리 안은 상태가 바뀌면 kmSetState 가 다시 그리므로 자리 하나에 받이 하나 · 창을 열 때 상태를 새로 받는다
    const kmSlot = wrap.querySelector("#km-med-slot");
    if (kmSlot) {
      kmSlot.addEventListener("click", (ev) => {
        const b = ev.target && ev.target.closest ? ev.target.closest("#med-km") : null;
        if (!b || b.disabled) return;
        b.disabled = true;
        done();
        setTimeout(() => kmOpen("med"), 260);
      });
      if (KM_ENTRY_MED) refreshKmState();   // 자리가 숨어 있으면(12-24 친구 — 연결 자리는 설정 하나) 서버에 묻지 않는다 · 받이는 되살릴 때 쓴다
    }
    const sBtn = wrap.querySelector("#med-sermon");   // 묵상 → 설교 요약으로 이동
    if (sBtn) sBtn.addEventListener("click", () => {
      done();
      setTimeout(() => renderSermonSummary(verse, sermon, renderSummary, "← 뒤로"), 260);
    });
    const pBtn = wrap.querySelector("#med-psalm");     // 묵상 → 오늘의 시편으로 이동
    if (pBtn) pBtn.addEventListener("click", () => {
      done();
      setTimeout(() => renderPsalmHome(), 260);
    });
    const bBtn = wrap.querySelector("#med-pray");      // 묵상 → 오늘의 기도(전용 팝업 · 위젯과 같은 내용)
    if (bBtn) bBtn.addEventListener("click", () => {
      done();
      setTimeout(() => openBlessingModal(todayBless), 260);   // 묵상 창이 걷힌 뒤(open 이 덮개를 기다린다)
    });
    const gBtn = wrap.querySelector("#med-song");     // 묵상 → 오늘의 찬양(앱 안 화면)
    if (gBtn) gBtn.addEventListener("click", () => {
      done();                                        // ⚠️ close() 가 아니다
      // ⚠️ 이제 화면을 갈아끼우므로(2026-09-23, 앱 안 재생) 시편·설교 CTA 와 같이
      //    닫힘 애니메이션(250ms)이 끝난 뒤에 부른다.
      setTimeout(() => openSongToday(todaySong), 260);
    });
    toTop();
    wrap.addEventListener("click", (e) => { if (e.target === wrap) done(); });
  };
  open();
}

// ── 🌿 매일 묵상 A안(2026-10-14 친구 「2안 — A 옷 · 아래에서 올라오는 넓은 판」 · 샘플 자료/design/2026-10-14-meditation-sample · 스위치 MED_LAYOUT) ──
//   showMeditationModal 이 창을 그린 뒤 옷만 갈아입힌다 — 요일 칸 · 설교 · 요약 · 확인 · 쉴만한 물가 · 기도 · 찬양의 연결은 그대로.
//   화면 폭을 다 쓰는 판이 아래에서 올라온다(읽는 창이라 넓게) · 글은 왼쪽 맞춤 · 적용 질문은 옅은 초록 상자 · 설교 · 요약은 초록 테두리(이 묵상에 딸린 자료) ·
//   쉴만한 물가 · 기도 · 찬양은 「오늘 함께」 줄(연한 남색 = 앱 안 기능 · 찬양은 ↗).
//   ⚠️ 성도님이 정하신 두 가지를 지킨다(style.css .med-psalm-cta 주석) — 세 줄은 설교 · 요약 · 확인 **아래**(다 읽은 뒤의 덤 초대) · 초록과 남색을 섞지 않는다.
function applyMedA(wrap, psalm, bless, song) {
  if (MED_LAYOUT !== "a" || !wrap) return;
  wrap.classList.add("md-a");
  const badge = wrap.querySelector(".dmsg-badge");
  if (badge) { setStripEmoji(badge); badge.insertAdjacentHTML("afterbegin", haSvg("leaf", "md-ic")); }
  const w = wrap.querySelector("#med-watch");
  if (w) w.innerHTML = haSvg("tv", "md-ic") + "<span>설교</span>";
  const s = wrap.querySelector("#med-sermon");
  if (s) s.innerHTML = haSvg("doc", "md-ic") + "<span>요약</span>";
  const row = (id, ic, title, sub, trail) => {
    const b = wrap.querySelector("#" + id);
    if (!b) return null;
    b.classList.add("md-row");
    b.innerHTML = `<span class="md-rbox">${haSvg(ic, "md-ic")}</span><span class="md-rt"><b>${title}</b><span>${boardEsc(sub || "")}</span></span>` + haSvg(trail, "md-trail");
    return b;
  };
  const rows = [
    row("med-psalm", "drop", "쉴만한 물가", psalm && (psalm.refShort || psalm.refFull), "chev"),
    row("med-pray", "house", "오늘의 기도", bless && bless.title, "chev"),
    row("med-song", "music", "오늘의 찬양", song && song.song, "chev"),   // 앱 안 창이 뜬다 — ↗(앱 밖) 대신 ›(친구 2026-10-14)
  ].filter(Boolean);
  if (rows.length) {
    const box = document.createElement("div");
    box.className = "md-links";
    box.innerHTML = `<div class="md-lt">오늘 함께</div>`;
    rows[0].before(box);
    rows.forEach((r) => box.appendChild(r));
  }
}

// '내게 주시는 말씀' 홍보 팝업 — 평생 1회, 예시 질문을 탭하면 그 화면으로 이동해 바로 질문·답변까지 보여준다.
// 예시 질문은 '대표' 주제의 기본 질문 목록에서 매주 월요일 기준으로 하나씩 순환한다(오늘의 묵상과 동일한 월~일 주기 계산 방식).
const SC_PROMO_SEEN_KEY = "sc-promo-seen-v1";
function scPromoWeeklyQuestion() {
  const qs = (SERMON_TOPICS[0] && SERMON_TOPICS[0].qs) || [];
  if (!qs.length) return "";
  const p = kstDateParts() || {};
  const todayDow = p.y ? new Date(p.y, (p.m || 1) - 1, p.d || 1).getDay() : 0;
  const dayIdx = (todayDow + 6) % 7; // 월=0…일=6
  const weekIdx = Math.floor(((kstDayNumber() || 0) - dayIdx) / 7);
  return qs[((weekIdx % qs.length) + qs.length) % qs.length];
}
function maybeShowSermonChatPromo() {
  try { if (localStorage.getItem(SC_PROMO_SEEN_KEY) === "1") return; } catch {}
  const sampleQ = scPromoWeeklyQuestion();
  if (!sampleQ) return;
  const open = () => {
    if (document.querySelector(".cheer-overlay")) { setTimeout(open, 300); return; } // 다른 모달과 안 겹치게 대기
    // '나중에 볼게요'로 건너뛰면 다음 로그인 때 다시 뜬다 — 실제로 체험(질문 탭)했을 때만 평생 숨김 처리.
    const wrap = document.createElement("div");
    wrap.id = "sc-promo";
    wrap.className = "cheer-overlay";
    wrap.innerHTML = `
      <div class="cheer-card promo-sc" role="dialog" aria-modal="true">
        <div class="cheer-ref dmsg-badge">💬 이럴 때, 물어보세요</div>
        <div class="dmsg-title">내게 주시는 말씀</div>
        <div class="cheer-msg">궁금하거나 힘들 때, 담임목사님 설교에서 AI가 답을 찾아드려요.<br>이번 주엔 이런 질문은 어떠세요?</div>
        <button class="sc-promo-q" id="sc-promo-q">${sampleQ}</button>
        <button class="sc-promo-skip" id="sc-promo-skip">나중에 볼게요</button>
      </div>`;
    document.body.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add("show"));
    const close = () => { wrap.classList.remove("show"); setTimeout(() => wrap.remove(), 250); };
    wrap.querySelector("#sc-promo-skip").addEventListener("click", close);
    wrap.addEventListener("click", (e) => { if (e.target === wrap) close(); });
    wrap.querySelector("#sc-promo-q").addEventListener("click", () => {
      try { localStorage.setItem(SC_PROMO_SEEN_KEY, "1"); } catch {} // 체험했을 때만 평생 숨김
      close();
      setTimeout(() => {
        renderSermonChat();
        const input = document.getElementById("sc-q");
        if (input) { input.value = sampleQ; scAsk(); }
      }, 260);
    });
  };
  open();
}

// 관리자 미리보기 — 하루1회 상태(localStorage) 안 건드리고 강제 표시
function previewDailyMessage() {
  if (!window.api || !api.getConfig) return;
  api.getConfig("dailyMessage").then((d) => {
    const m = pickActiveDailyMessage(d && d.value);
    if (m) showDailyMessage(m);        // 공지·격려가 있으면 미리보기
    // 공지 유무와 무관하게 오늘의 묵상도 항상 미리보기(하루1회 상태 무시).
    // "preview" 는 열람 기록을 **안 남기게** 한다 — 관리자가 확인하려고 연 것이지
    // 성도님이 읽은 것이 아니라서, 남기면 「묵상을 본 분」 숫자가 그만큼 부푼다.
    maybeShowWeeklyMeditation(true, false, "preview");
  }).catch(() => {});
}
function showDailyMessage(m) {
  const isNotice = m.type === "notice";
  const isMed = m.type === "meditation";
  const icon = isNotice ? "📢" : "🌿";
  const badge = isNotice ? "공지" : isMed ? "오늘의 묵상" : "격려";
  const open = () => {
    if (document.querySelector(".cheer-overlay")) { setTimeout(open, 300); return; } // 다른 모달과 안 겹치게
    const wrap = document.createElement("div");
    wrap.id = "daily-message";
    wrap.className = "cheer-overlay";
    wrap.innerHTML = `
      <div class="cheer-card dmsg-card${isNotice ? " notice" : ""}${isMed ? " med" : ""}" role="dialog" aria-modal="true">
        <div class="cheer-icon">${icon}</div>
        <div class="cheer-ref dmsg-badge">${badge}</div>
        ${m.title ? `<div class="dmsg-title">${boardEsc(m.title)}</div>` : ""}
        <div class="cheer-msg dmsg-body">${String(m.body || "").replace(/\n/g, "<br>")}</div>
        <button class="cheer-ok" id="dmsg-ok">확인</button>
      </div>`;
    document.body.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add("show"));
    const close = () => { wrap.classList.remove("show"); setTimeout(() => wrap.remove(), 250); };
    const ok = document.getElementById("dmsg-ok");
    wireModalConfirm(ok, close);   // 포커스로 하단 스크롤되지 않게 preventScroll을 쓴다
    const card = wrap.querySelector(".dmsg-card");
    if (card) { card.scrollTop = 0; requestAnimationFrame(() => { card.scrollTop = 0; }); } // 항상 맨 위부터
    wrap.addEventListener("click", (e) => { if (e.target === wrap) close(); });
  };
  open();
}

const INTRO_KEY = "memorize-intro-seen";

function maybeShowIntro(next) {
  let seen = false;
  try { seen = localStorage.getItem(INTRO_KEY) === "1"; } catch {}
  if (seen) return next();
  renderIntro(next);
}

function markIntroSeen() {
  try { localStorage.setItem(INTRO_KEY, "1"); } catch {}
}

// 인트로 기본값(폴백) — 관리자가 introSlides를 안 넣었거나 못 불러올 때 사용.
const INTRO_SLIDES_DEFAULT = [
  { icon: "🙏", title: "환영합니다", body: "고척교회 <b>성경말씀 암송</b>에<br>오신 것을 진심으로 환영합니다.<br><br>주의 말씀을 마음에 새기는 이 길에<br>하나님의 은혜가 함께하시기를<br>기도합니다. 🌿" },
  { icon: "📖", title: "성경말씀 암송하기", body: "성경 구절을 단계별로<br>직접 채우며 암송해요.<br><br>교구·교회학교로 로그인하면<br>내 진도가 저장돼요." },
  { icon: "✍️", title: "3단계로 익혀요", body: "① 빈칸 맛보기 (약 25%)<br>② 빈칸 늘리기 (약 65%)<br>③ 전체 암송 (100%)<br><br>맞으면 다음 칸으로,<br>틀리면 다시 입력해요." },
  { icon: "🔊", title: "듣고, 말하며 암송", body: "🔊 <b>듣기</b>로 말씀을 들어요<br>(빠르게 여러 번 누르면 반복)<br><br>🎤 <b>음성 암송</b>으로<br>직접 말해서 점검해요." },
];
let introSlidesCache = null; // 관리자 설정(app_config.introSlides) 캐시

// 인트로 슬라이드를 미리 로드해 캐시. 실패/빈값이면 기본값 유지. (프로미스 반환 — 시작 시 대기용)
function loadIntroSlides() {
  if (!window.api || !api.getConfig) return Promise.resolve();
  return api.getConfig("introSlides").then((d) => {
    const arr = d && d.value;
    if (Array.isArray(arr)) {
      const clean = arr.filter((s) => s && (s.title || s.body));
      if (clean.length) introSlidesCache = clean;
    }
  }).catch(() => {});
}

// 첫 방문 인트로 (관리자 편집 가능, 없으면 기본값)
//   모든 장을 한 칸(.intro-stack)에 겹쳐 두고 지금 장만 보인다 — 카드 높이가 가장 긴 장에
//   맞춰 고정되어 넘길 때 「다음」 단추가 오르내리지 않는다. 장마다 다시 그리면 장 길이대로
//   카드가 줄었다 늘었다 했다. 글씨 크게·관리자가 고친 문구에도 저절로 맞는다.
function renderIntro(next) {
  const slides = (introSlidesCache && introSlidesCache.length) ? introSlidesCache : INTRO_SLIDES_DEFAULT;
  const lastIdx = slides.length - 1;
  let idx = 0;
  const appEl = document.getElementById("app");
  appEl.innerHTML = `
    <div class="intro-screen">
      <div class="intro-card">
        <div class="intro-stack">
          ${slides.map((s, i) => `
          <div class="intro-slide">
            <div class="intro-icon">${s.icon || ""}</div>
            <div class="intro-title">${s.title || ""}</div>
            <div class="intro-body">${s.body || ""}</div>
            ${i === lastIdx ? `<a class="intro-watch" href="guide/">▶️ 화면으로 따라 하기</a>` : ""}
          </div>`).join("")}
        </div>
        <div class="intro-dots">${slides.map(() => `<span class="intro-dot"></span>`).join("")}</div>
        <div class="intro-nav">
          <button class="intro-skip" id="intro-skip">건너뛰기</button>
          <button class="intro-next" id="intro-next"></button>
        </div>
      </div>
    </div>`;
  if (HELP_LAYOUT === "a") appEl.querySelector(".intro-screen").classList.add("hp-a");   // 도움말 묶음 A안 — 옷만(style.css)
  const slideEls = appEl.querySelectorAll(".intro-slide");
  const dotEls = appEl.querySelectorAll(".intro-dot");
  const nextBtn = document.getElementById("intro-next");
  function show() {
    slideEls.forEach((el, i) => el.classList.toggle("on", i === idx));
    dotEls.forEach((el, i) => el.classList.toggle("on", i === idx));
    nextBtn.textContent = idx === lastIdx ? "시작하기" : "다음 ▸";
  }
  function done() { markIntroSeen(); next(); }
  document.getElementById("intro-skip").addEventListener("click", done);
  nextBtn.addEventListener("click", () => {
    if (idx === lastIdx) done();
    else { idx++; show(); }
  });
  show();
}

// 로그인 방법 안내 (교구/교회학교 탭으로 분리)
function renderLoginHelp(back) {
  const appEl = document.getElementById("app");
  const stepsFor = {
    교구: [
      '<b>구분</b>에서 <b>교구</b>를 선택하세요',
      '<b>교구</b>를 고르세요 (믿음·소망·사랑·섬김·은혜·화평·기쁨·새가족)',
      '<b>목장</b>을 적으세요 (예: 3목장 → 3, 남성목장 → 남성, 없으면 → 99)',
      '<b>이름</b>을 공백 없이 적으세요',
      '맨 아래 <b>시작하기</b>를 누르면 끝이에요! 🙌',
    ],
    교회학교: [
      '<b>구분</b>에서 <b>교회학교</b>를 선택하세요',
      '<b>부서</b>를 고르세요 (사랑부·영아부·유아부·유치부·유년부·초등부·중등부·고등부·청년부)',
      '<b>학년</b>을 적으세요 (예: 3학년)',
      '<b>이름</b>을 공백 없이 적으세요',
      '맨 아래 <b>시작하기</b>를 누르면 끝이에요! 🙌',
    ],
  };
  // 로그인 A안(LOGIN_LAYOUT) — 화면이 이름부터 묻는다(친구 2026-10-14) · 안내 차례도 같게(이름 줄을 맨 앞으로)
  if (LOGIN_LAYOUT === "a") Object.keys(stepsFor).forEach((k) => {
    const s = stepsFor[k];
    const i = s.findIndex((t) => t.indexOf("<b>이름</b>") === 0);
    if (i > 0) s.unshift(s.splice(i, 1)[0]);
  });
  let tab = "교구";

  function draw() {
    const steps = stepsFor[tab]
      .map((t, i) => `<div class="lh-step"><span class="lh-no">${i + 1}</span><div>${t}</div></div>`)
      .join("");
    appEl.innerHTML = `
      <div class="help-screen">
        <div class="help-card">
          <div class="help-top">
            <h2 class="help-title">🔑 로그인 방법</h2>
            <button class="help-close" id="lh-close">✕ 닫기</button>
          </div>
          <p class="lh-intro">본인에게 맞는 탭을 고르고, 순서대로만 하시면 됩니다. 😊</p>
          <div class="lh-tabs">
            <button data-t="교구" class="${tab === "교구" ? "on" : ""}">교구</button>
            <button data-t="교회학교" class="${tab === "교회학교" ? "on" : ""}">교회학교</button>
          </div>
          <div class="login-steps">${steps}</div>
          <p class="lh-tip">💡 한 번 입력하면 다음부터는 자동으로 채워져요. 바꾸고 싶으면 <b>로그인 정보변경</b>에서 언제든 수정할 수 있어요.</p>
          <button class="help-go" id="lh-go">닫고 로그인하기</button>
        </div>
      </div>`;
    document.getElementById("lh-close").addEventListener("click", back);
    document.getElementById("lh-go").addEventListener("click", back);
    applyHelpA(appEl, "key");   // 도움말 묶음 A안(HELP_LAYOUT)
    appEl.querySelectorAll(".lh-tabs button").forEach((b) =>
      b.addEventListener("click", () => { tab = b.dataset.t; draw(); })
    );
  }
  draw();
}

// ── 관리 메뉴 — 설정의 「🔒 관리 페이지」에서 들어온다(2026-09-17) ──
// 메뉴를 더하려면 **여기에 한 줄**. 입구는 모든 성도님께 보이므로, 각 페이지는 스스로 암호(또는 로그인)를 받아야 한다.
// 🤝 사역관리는 2026-10-13 교회 어드민으로 갈아탔다(옛 admin-ministry.html · 사역 암호는 걷음 · docs/notes/ministry-2027.md 끝).
// ⚠️ 교회 어드민(admin.onlybible.kr)으로 가는 단추는 두지 않는다(2026-10-13 친구 — 담당자는 그 주소로 직접 들어간다).
const MANAGE_LINKS = [
  { ic: "📊", title: "관리자 페이지", href: "admin.html" },
];
function renderManageMenu(back) {
  const appEl = document.getElementById("app");
  appEl.innerHTML = `
    <div class="summary-screen">
      <div class="summary-card">
        <div class="settings-head">
          <h2 class="rank-title">🔒 관리</h2>
          <button class="settings-back-btn" id="manage-back">← 뒤로</button>
        </div>
        <p class="btn-sub" style="text-align:center;margin:0 0 14px;word-break:keep-all">담당자·관리자가 쓰는 페이지예요. 관리자 페이지는 암호가 필요해요.</p>
        ${MANAGE_LINKS.map((m) => `<a class="summary-install" href="${m.href}">${m.ic} ${m.title}</a>`).join("")}
        ${memoPreviewBoxHtml()}
      </div>
    </div>`;
  window.scrollTo(0, 0);   // ⚠️ 설정 아래쪽에서 들어오므로 — 안 하면 화면 중간에서 열린다
  document.getElementById("manage-back").addEventListener("click", back);
  setupMemoPreviewBox(() => renderManageMenu(back));
}

// 🧪 이 기기의 암송 · 도전 화면 — 새 화면(A) / 옛 화면(2026-10-14 · 견주어 보기 · 롤백 전 시험용).
//   ?memo= 주소는 그 주소를 연 브라우저에만 표식을 남긴다 — 플레이 앱 · 아이폰 앱 · 카카오톡 안 브라우저 · 삼성 인터넷은 저장 공간이 따로라
//   폰에서는 주소로 켠 표식이 앱에 안 닿는다(친구 「모바일에서는 안 떠요」). 그래서 어느 앱에서든 들어오는 이 메뉴(설정 → 🔒 관리 페이지)에서 바꾼다.
//   입구가 모든 성도님께 보이지만 바뀌는 것은 누른 그 기기뿐이다.
function memoPreviewBoxHtml() {
  const v = memoVariant();
  const btn = (val, label, on) => `<button type="button" data-pv="${val}" aria-pressed="${on}">${label}</button>`;
  // 누르면 넣을 표식 — 기본(MEMO_LAYOUT)과 같은 꼴이면 표식을 지운다
  const newVal = MEMO_LAYOUT === "a" ? "" : "a", oldVal = MEMO_LAYOUT === "a" ? "old" : "";
  return `
        <div class="mg-pv">
          <div class="mg-pv-t">🧪 암송 · 도전 화면 <span>이 기기에서만</span></div>
          <div class="mg-pv-row" role="group" aria-label="화면 꼴">${btn(newVal, "새 화면", v === "a")}${btn(oldVal, "옛 화면", v !== "a")}</div>
          <button type="button" class="summary-install" id="mg-pv-open">📖 이번 주 말씀 암송 화면 열기</button>
          <p class="btn-sub mg-pv-note">${MEMO_LAYOUT === "a" ? "모든 성도님은 새 화면이에요." : "모든 성도님은 옛 화면이에요."} 여기서 바꾸면 이 기기에서만 달라져요.</p>
        </div>`;
}
function setupMemoPreviewBox(rerender) {
  document.querySelectorAll(".mg-pv [data-pv]").forEach((b) => b.addEventListener("click", () => {
    try { if (b.dataset.pv) localStorage.setItem(MEMO_KEY, b.dataset.pv); else localStorage.removeItem(MEMO_KEY); } catch (e) {}
    rerender();
  }));
  const open = document.getElementById("mg-pv-open");
  if (open) open.addEventListener("click", () => {
    const info = getWeeklyVerseInfo();
    const v = (info && info.verse) || verses[verses.length - 1];
    if (v) startTest(v);
  });
}

function renderPrivacyInfo(back) {
  const appEl = document.getElementById("app");
  appEl.innerHTML = `
    <div class="help-screen">
      <div class="help-card">
        <div class="help-top">
          <h2 class="help-title">🔐 개인정보 수집·이용 안내</h2>
          <button class="help-close" id="privacy-close">✕ 닫기</button>
        </div>
        <section class="help-section">
          <h3>수집 항목</h3>
          <ul>
            <li>이름</li>
            <li>교구/목장 또는 교회학교 부서/학년</li>
            <li>암송 진행 기록, 복습 및 도전 참여 기록</li>
            <li>앱을 여실 때 남는 <b>마지막 접속 시각</b> <small>(운영진만 봐요 · 같은 분의 계정이 둘로 갈렸을 때 알아보려고)</small></li>
            <li>게시판에 올리신 글·답글과 <b>사진</b> (모든 분에게 공개)</li>
            <li>다른 분의 글을 <b>🚩 신고</b>하실 때 — 어느 글인지·고르신 까닭·덧붙인 말과 신고하신 분<br>
              <small>운영진만 보고, 글쓴 분께는 누가 신고했는지 알리지 않아요</small></li>
            <li>성경필사 노트 신청 시 <b>휴대폰 번호</b> (배부가 끝나면 삭제)</li>
            <li>사역 신청 시 <b>휴대폰 번호</b> (임명·취소 뒤 지울 수 있음 · 늦어도 180일)<b>와 직분</b><br>
              <small>접수되면 그 사역 안내에 이름·직분·교구-목장이 다른 성도님께도 보여요</small></li>
            <li>헌금내역조회동의서를 내실 때 <b>휴대폰 번호</b>와 동의하신 시각 (항존직 선거가 끝나면 삭제)<br>
              <small>항존직 선거관리위원회 명단에 이름·소속이 있는 분께만 보여요 · 기록 전체(번호 포함)는 선거관리위원회 담당자와 총괄 관리자만 보고, 입력하신 번호가 교적 번호와 같은지와 명단에 있는 분의 앱 계정이 있는지(있음·없음)도 봐요 · 선거관리위원회가 정한 분은 앱의 「헌금내역조회동의서 현황」에서 명단에 있는 분의 이름·소속·직분(후보 명단에서, 없으면 교인명부에서)·성별(후보 명단의 구분, 없으면 교인명부에서)·생년(후보 명단에서)과 동의 여부·동의한 날·동의한 곳(앱·종이)만 봐요(번호는 안 보여요) · 번호가 교적과 다르면 선거관리위원회가 연락드릴 수 있어요 · 그 전에 지워 달라고 하시면 선거관리위원회나 교회 사무실에 말씀해 주세요(담당자가 명단에서 빼면 기록도 함께 지워져요)</small></li>
            <li><b>2027년 사역신청 현황</b>에서는 신청하신 사역(부서·팀)과 함께 <b>이름과 소속(교구·목장, 교회학교는 부서·학년)</b>이 다른 성도님께도 보입니다. 신청·접수·임명 상태가 모두 보입니다. 연락처는 보이지 않습니다.</li>
            <li>「나의 기도노트」에 직접 적으실 때 — <b>분류·기도제목·메모·응답받음 표시와 감사 메모·「오늘 기도했어요」를 누른 날짜와 한 줄 메모</b>, 「기도문 작성」으로 만든 <b>기도문</b><br>
              <small>적으신 본인만 봐요(운영진은 사용 현황에서 이름·소속과 기도제목 개수·기도한 날 수·기도문을 만들었는지만 보고 글은 볼 수 없어요) · 기도제목은 「지움」으로, 기도문은 「기도문 지우기」로 바로 지워져요 · 기도한 날 기록은 기도제목과 따로 하루 한 줄이에요(오늘 것은 「오늘 기도했어요」를 다시 눌러 지우고, 지난 날은 지워 달라고 하시면 지워요)</small></li>
            <li>「나의 기도노트」에서 <b>「기도문 작성」</b>을 누르실 때 — 적어 둔 기도제목의 <b>분류·제목·메모·감사 메모</b>를 기도문을 만드는 AI(Anthropic)에 전달해요 <small>(이름·교구·목장 같은 계정 정보는 보내지 않아요 · 하루 3번까지)</small></li>
            <li>「사역 이력 확인」에서 정정을 신청하실 때 <b>고르신 것과 설명 글</b>(빠진 사역이면 연도와 부서·팀 글)<br>
              <small>로그인 교구·목장(교회학교는 부서)·이름으로 교인명부에서 찾은 사역 기록을 보여 드려요</small></li>
            <li><b>교육·강좌 신청</b> — 신청한 강좌와 신청 상태, 그때의 이름·소속 · 담당자가 체크한 <b>출석·수료 기록</b><br>
              <small>그 강좌 담당자와 총괄 관리자만 봐요 · 수료증의 수료번호를 아는 분은 일부를 가린 이름·과정·수료일을 확인할 수 있어요</small></li>
            <li><b>🔒 메뉴</b>(교회가 권한을 드린 분만) — 권한 기록 · 카카오 회원번호를 알아볼 수 없게 바꾼 값 · 확인한 기기 표식(30일)<br>
              <small>권한은 총괄 관리자가 이름·소속을 보고 드려요 · 회원번호 원문·카카오 토큰·별명은 저장하지 않아요</small></li>
            <li><b>새가족 환영카드</b>(교회가 승인한 새가족 담당자만) — 새로 등록하신 분과 함께 등록하신 가족 한 분 한 분의 <b>등록카드 내용</b>(이름·성별·생년월일·전화·세례·가족·예배·비고)과 <b>섬김이 이름, 인도자 이름·목장·전화, 교육 상태</b>를 담당자에게 보여 드리고(사진은 제외), 카드에 <b>「보냄」으로 표시한 분의 이름과 때</b>를 남겨요. 섬김이를 배정하면 <b>배정한 분의 이름과 때</b>도 남아요<br>
            <li><b>새가족 카드</b>(같은 담당자만 쓰는 메뉴): 종이 「새가족 등록카드」를 옮겨 적고, 최근 1년 안의 카드를 열어 고칠 수 있어요. 담당자에게 카드에 적힌 <b>등록일·예배, 본인과 가족의 이름·관계·성별·생년월일·전화·세례·수료 대상, 주소, 차량번호, 인도자 이름·목장·전화, 비고</b>가 보이고 저장돼요. 카드를 새로 넣거나 고친 분의 이름과 때가 남아요. 앱에서는 카드를 지울 수 없고 사진은 보이지 않아요. 담당 섬김이 이름과 교육 상태도 함께 보이지만 여기서 바꾸지는 않아요.</li>
            <li><b>새가족 교육현황</b>(교회가 승인한 새가족 담당자만): 최근 1년 안에 등록하신 분과 가족의 <b>등록카드 내용</b>(이름·관계·성별·생년월일·전화·세례·가족·예배·비고·등록일 — 주소·교역자·차량은 제외)과 섬김이 이름, 인도자 이름·목장·전화가 담당자에게 보이고(사진은 제외), 담당자는 그 번호로 전화·문자를 할 수 있어요. 담당자가 <b>교육 상태</b>(교육전·교육중·통합교육·교육중단·대상아님 — 대상아님은 수료 대상에서 빠져요)를 고르면 그 날짜와 마지막으로 바꾼 분의 이름이 저장돼요. 수료완료는 교회 어드민에서만 처리해요. 담당자는 등록카드의 <b>생년월일·세례·인도자·비고</b>를 고칠 수도 있고, 고친 분의 이름과 때가 저장돼요.</li>
            <li><b>새가족 등록식</b>(같은 담당자만 쓰는 메뉴): 지금 「통합교육」 상태인 분의 <b>이름·등록일·담당 섬김이·인도자·대표 이름</b>이 보이고, 담당자는 이름을 넣은 안내 카드(통합교육 · 환영식)를 카톡·문자로 보낼 수 있어요. 보낸 표시를 하면 <b>카드 종류·날짜·보낸 분의 이름</b>이 저장돼요. 카드에 적는 날짜·장소·메시지는 저장하지 않아요.</li>
              <small>카드를 보내면 이름이 든 그림이 담당자가 고른 카카오톡이나 문자로 전해져요</small></li>
            <li><b>카톡으로 묵상 받기</b>를 켜신 분만 — 카카오 회원번호·메시지를 보내는 권한 토큰(암호화해 보관)·연결한 때·보낸 날·끊긴 때와 그 까닭 <small>(카카오 회원번호는 한 카카오 계정이 두 이름으로 받지 않게 맞대 보는 데만 쓰여요 · 카카오 연결 정보로 교회가 저장하는 것은 이 다섯(과 그것을 처리한 시각 · 어린이 부서는 켤 때 받은 보호자 확인 시각)뿐이에요 · 카카오가 별명 등을 함께 보내 주더라도 저장하지 않고 바로 버려요)</small></li>
            <li>기기 식별용 임의 ID (알림을 켤 때만)</li>
            <li>「내게 주시는 말씀」에 적으신 <b>질문 글</b> (답을 찾는 AI에 전달 · 이름·교구·목장과 함께 사용 기록에 남아요)</li>
            <li>AI 답을 <b>🚩 알리실 때</b> — 질문·답·고르신 까닭·덧붙인 말과 알리신 분 <small>(운영진만 봐요 · <b>AI 답 알림</b>)</small></li>
            <li><b>공감</b>·<b>순위 응원</b>(👏)을 누르실 때 — 누른 분의 소속·이름</li>
            <li><b>이벤트 신청</b> — 이름·소속, 이벤트에 따라 직분·휴대폰 번호·남기신 한 줄</li>
            <li><b>신청 없이 암송 기록으로 세는 이벤트도 있습니다</b> — 측정 기간에는 이름·소속을 담당자만 보고, 행사가 끝나면 기준을 채우신 분의 이름·소속을 그 이벤트 명단에 남기고(신청하지 않으셔도), 그 명단(이름·소속)을 게시판이나 앱 첫 화면에 올립니다(몇 주를 채웠는지·인정 사유는 올리지 않습니다).</li>
            <li>게시판 <b>이용 규칙</b>에 동의한 날 · <b>🙈 가리기</b>로 가린 분 목록 <small>(가린 분 목록은 본인만 봐요)</small></li>
            <li><b>열람 기록</b> — 어느 기능(쉴만한 물가·매일 묵상·말씀 앨범·설명서·오늘의 찬양·게시판·나의 기도노트 등)을 어느 날 몇 번 여셨는지<br>
              <small>운영진(총괄 관리자·성경암송 담당자)은 합계와 함께 누가(이름·소속) 여셨는지도 볼 수 있어요 · 게시판을 누가 여셨는지는 글쓴 분과 다른 성도님께 보이지 않아요</small></li>
            <li><b>보내기 기록</b> — 기도문·묵상·이번 주 말씀·앱 소개·외운 말씀·수료증 같은 것을 보내시려고 보내기 판을 여시거나, 카카오톡을 여시거나, 공유 창으로 넘기시거나, 그림을 내려받거나 글·주소를 복사하신 날짜·종류·횟수<br>
              <small>운영진(총괄 관리자·성경암송 담당자)만 이름·소속과 함께 봐요 · 받는 분, 실제로 보내셨는지, 공유 창에서 고르신 앱, 기도문 판에 적으신 이름은 남지 않아요 · 어린이 부서의 어린이는 게시판을 여신 기록과 보내기 기록을 남기지 않아요(학년 칸에 교사·선생님처럼 직분을 적으신 어른은 남아요)</small></li>
            <li>어린이 부서는 「<b>보호자(부모님)가 함께 확인했어요</b>」에 체크한 날 <small>(만 14세 미만 — 보호자 동의)</small></li>
            <li>🎤 소리 내어 암송하실 때 소리는 휴대폰·브라우저의 <b>음성 인식</b>(구글·애플)이 글자로 바꿔요 — 저희 서버엔 소리가 오지 않아요</li>
          </ul>
        </section>
        <section class="help-section">
          <h3>「오늘의 찬양」과 유튜브</h3>
          <ul>
            <li>「오늘의 찬양」은 <b>YouTube API 서비스</b>로 앱 안에서 영상을 재생해요. <b>▶ 찬양 듣기</b>를 누르실 때만 구글(유튜브)에 연결돼요.</li>
            <li>이 기능을 쓰시면 <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener">YouTube 서비스 약관</a>에 동의하시는 것이 돼요.</li>
            <li>재생하는 동안 유튜브(구글)가 <b>광고를 보여 줄 수 있고</b>, 쿠키 같은 방법으로 기기에 정보를 저장하거나 읽을 수 있어요 — <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">구글 개인정보처리방침</a>을 따라요.</li>
          </ul>
        </section>
        <section class="help-section">
          <h3>「이번 주 말씀」 카카오톡으로 보내기</h3>
          <ul>
            <li><b>카카오톡으로 보내기</b>를 누르시면 보내는 말씀 그림이 <b>카카오 서버</b>에 올라가 최대 100일 보관돼요(카카오톡 공유). 그림에는 말씀·설교 제목·설교하신 목사님 성함·날짜만 있고, 보내시는 분의 이름·소속 같은 개인정보는 없어요.</li>
            <li>그 보내기 판을 여실 때 카카오톡 공유 기능을 불러오느라 카카오에 접속 기록(IP·기기 정보)이 남을 수 있어요 — 이름·소속·진도는 카카오로 가지 않아요.</li>
          </ul>
        </section>
        <section class="help-section">
          <h3>「카톡으로 묵상 받기」</h3>
          <ul>
            <li><b>카톡으로 묵상 받기</b>를 켜시면 묵상이 준비된 날 새벽 5시 무렵 그날의 묵상 카드(묵상 그림·묵상 제목·오늘의 질문(없는 날은 묵상 글 앞부분))를 <b>카카오</b>를 거쳐 카카오톡 「나와의 채팅」으로 보내요. 카드에 이름·소속은 넣지 않아요. 연결하신 그때 확인 메시지 한 통(늘 같은 글 · 이름·소속 없음)도 같은 곳으로 보내요. 알림 소리는 나지 않아요. 보호자 확인이 필요한 어린이 부서는 보호자(부모님) 확인을 마친 뒤에 쓸 수 있어요. 교회 서버에 남은 보호자 확인 기록이 개인정보 안내에 카톡으로 묵상 받기가 들어가기 전 것이면, 보관할 카카오 연결 정보가 무엇인지 보여 드리고 보호자(부모님) 확인을 한 번 더 받은 뒤에 켤 수 있어요. 앱은 나이를 묻지 않고 로그인할 때 고른 소속으로만 어린이를 가려요. 다른 소속으로 로그인한 만 14세 미만 어린이도 보호자(부모님)와 함께 켜 주세요.</li>
            <li>카톡으로 묵상 받기를 연결하시면 카카오의 『성경말씀 암송 (고척교회)』 앱에 연결돼요. 메시지를 보내는 권한 토큰은 교회 서버에 암호화해 보관하고, 카카오 회원번호·권한 토큰 같은 연결 정보는 어느 화면에도 나오지 않아요(본인 ⚙️ 설정에는 켜짐·끊김 같은 상태만 보여요).</li>
            <li><b>카톡으로 묵상 받기</b> 끄기는 <b>⚙️ 설정</b>에서 — 교회 서버의 연결 정보가 바로 지워져요. 설정에 「💬 카톡으로 묵상 받기」 칸이 보이지 않으면 게시판·이메일·교회 사무실(아래 「🗑 계정·기록 삭제 요청 방법」에 적힌 연락처)로 <b>「카톡 묵상만 꺼 주세요」</b>라고 말씀해 주세요 — 다른 기록은 지우지 않아요. 이미 보낸 메시지는 카톡에 남고 교회가 지울 수 없어요.</li>
            <li>카카오톡 설정 &gt; 카카오계정 &gt; 연결된 서비스 관리 &gt; 『성경말씀 암송 (고척교회)』에서 『카카오톡 메시지 전송』 동의를 거두시면(그 목록에서 앱이 통째로 빠져요) 교회 서버는 더 보내지 못하고, 남은 연결 정보는 61일 안에 저절로 지워져요.</li>
            <li>⚙️ 설정에서 연결 판을 여실 때 카카오 기능을 불러오느라 카카오에 접속 기록(IP·기기 정보)이 남을 수 있어요(카톡으로 묵상 받기를 켜지 않고 닫으셔도) — 이름·소속·진도는 카카오로 가지 않아요.</li>
            <li>카톡으로 받은 카드를 눌러 묵상을 여시면 다른 기능처럼 열람 기록에 남아요.</li>
          </ul>
        </section>
        <section class="help-section">
          <h3>이용 목적</h3>
          <ul>
            <li>개인 암송 진도 저장과 기기 간 진도 동기화</li>
            <li>교구/부서별 참여 통계 확인</li>
            <li>기능이 쓰이는지 살펴 앱을 고치는 일 <small>(열람 기록·보내기 기록)</small></li>
            <li>암송 프로그램 운영, 격려, 보고 자료 작성</li>
            <li>사역 이력 확인·정정 처리</li>
            <li>항존직 선거관리위원회의 헌금내역 조회 동의 확인 <small>(헌금내역조회동의서 — 입력하신 번호를 교적 번호와 맞대 보고, 다르면 연락드리는 것 포함)</small></li>
            <li>교육·강좌 신청 접수, 정원 관리, 출석·수료 확인과 수료증 발급</li>
            <li>「카톡으로 묵상 받기」 — 켜신 분께 묵상이 준비된 날 새벽 그날의 묵상을 카카오톡 「나와의 채팅」으로 보내는 일 <small>(켜신 분만)</small></li>
            <li>「나의 기도노트」 — 본인이 기도제목을 적고 기도한 날을 돌아보며, 적어 둔 기도제목으로 기도문을 만들어 보는 일 <small>(본인만 봐요)</small></li>
          </ul>
        </section>
        <section class="help-section">
          <h3>보관 기간</h3>
          <p>암송 프로그램 운영 기간 동안 보관하며, 운영 종료 또는 삭제 요청 시 확인 후 정리합니다.</p>
          <p>게시판 <b>신고 기록</b>은 운영진이 처리할 때까지 두고, 처리가 끝나면 <b>90일 뒤 저절로 지웁니다.</b></p>
          <p><b>AI 답 알림</b>도 처리가 끝나면 <b>90일 뒤</b> 저절로 지워요. 가린 분 목록은 「다시 보기」를 누르시면 바로 지워져요.</p>
          <p><b>나의 기도노트</b>(분류·메모·감사 메모)과 <b>기도한 날 기록</b>·<b>기도문</b>은 암송 프로그램 운영 기간 동안 보관해요. 기도제목을 지우시면(기도 상태 「지움」) 그 기도제목이 <b>바로 지워지고</b>, 기도문은 「기도문 지우기」로 <b>바로 지워져요</b>. 기도한 날 기록은 기도제목과 따로 하루 한 줄씩 남고, 오늘 것은 「오늘 기도했어요」를 다시 눌러 바로 지울 수 있어요. 지난 날 기록은 지워 달라고 하시면 지워요.</p>
          <p><b>카톡으로 묵상 받기</b> 연결 정보는 켜 두신 동안 보관해요. 앱에서 끄시면 교회 서버의 연결 정보가 바로 지워져요. 다만 끊긴 연결은 7일이 지난 뒤 새벽에, 60일 동안 한 번도 보내지 못한 연결은 61일째 새벽에, 보호자 확인이 모자란 어린이 부서 연결은 묵상을 보내려던 새벽에 보내지 않고 지워요. 교회가 이 기능을 거두면 모두 지워요. 카카오 쪽에서 동의를 거두시면 교회 서버는 더 보내지 못하고 남은 연결 정보는 61일 안에 저절로 지워져요. 이미 보낸 메시지는 카톡에 남고 교회가 지울 수 없어요.</p>
        </section>
        <section class="help-section">
          <h3>관리 주체</h3>
          <p>고척교회 제자양육부 신앙운동팀</p>
        </section>
        <a class="help-go privacy-full" href="privacy/">📄 전체 안내 보기 (보관·삭제·문의)</a>
        <a class="help-go privacy-full" href="privacy/#delete">🗑 계정·기록 삭제 요청 방법</a>
        <button class="help-go" id="privacy-back">확인했습니다</button>
      </div>
    </div>`;
  document.getElementById("privacy-close").addEventListener("click", back);
  document.getElementById("privacy-back").addEventListener("click", back);
}

// ============================================================
// 📘 사용 설명서 — 어르신도 혼자 보실 수 있게.
//   한 화면에 한 가지 · 큰 글씨 · 그림 · 큰 [다음] 단추.
//   글이 빽빽한 기존 도움말(renderHelp)은 맨 끝 '자세한 안내'로 옮겼다.
//   그림은 실제 화면 사진이 아니라 단순한 그림이다 — 사진은 폰마다 다르고
//   화면이 바뀌면 곧 낡는데, 낡은 사진은 없느니만 못하다.
// ⚠️ 단추를 **자리와 이름으로** 가리키므로, 첫 화면·설정의 단추를 옮기거나 이름을 바꾸면
//    여기도 함께 고친다(2026-09-21 점검 때 「첫 화면 위쪽 📲·🔔·⚙️」가 남아 있었다 —
//    9/02 첫 화면 정리로 아이콘 줄은 **맨 아래**로 갔고 📲 자리는 카드 전환이 차지했다).
//    `guide/index.html` 의 자막도 같은 단추를 가리킨다.
// when: 있으면 그 값이 참일 때만 목차에 넣는다(게이트가 꺼진 기능·이미 설치한 분의 설치 안내).
// ============================================================
const MANUAL = [
  {
    icon: "📱", title: "홈 화면에 앱 만들기",
    lead: "한 번만 해 두면 다음부터 바로 열려요.",
    when: () => !manualInstalled(),
    art: '<div class="mn-phone"><div class="mn-ico">📖</div><div class="mn-cap">말씀암송</div></div>',
    steps: [
      "바로 아래 <b>📲 지금 만들기</b>를 누르세요.",
      "<b>안드로이드</b>는 <b>「설치」</b> 창이 떠요. 누르면 끝이에요.",
      "<b>아이폰</b>은 어느 단추를 누를지 <b>그림으로</b> 알려 드려요.",
      "화면 아래 <b>공유 단추</b>(□에 ↑) → <b>「홈 화면에 추가」</b> → <b>「추가」</b>를 누르세요.",
    ],
    tip: "<b>카카오톡</b> 안에서 여셨다면 먼저 <b>사파리</b>(아이폰)나 <b>크롬</b>(안드로이드)으로 열어 주세요. 카카오톡 안에서는 만들어지지 않아요.",
    act: { id: "install", label: "📲 지금 만들기" },
  },
  {
    icon: "🔔", title: "알림 켜기",
    // 저녁 알림이 아직 안 나가는 동안(js/push.js 의 EVENING_LIVE=false)은 저녁을 약속하지 않는다.
    // get 으로 둔 건 ?preview= 없이도, 콘솔에서 값을 바꾼 뒤 다시 열면 바로 반영되게 하려는 것.
    get lead() { return window.EVENING_LIVE ? "아침과 저녁에 오늘의 말씀을 알려 드려요." : "아침에 오늘의 말씀을 알려 드려요."; },
    art: '<div class="mn-row"><span class="mn-btn">🔔 알림</span></div>',
    get steps() {
      return [
        // 2026-10-14 첫 화면 A 는 🔔 · ⚙️ 를 인사 줄 오른쪽으로 옮겼다(haTop) — 롤백(HOME_LAYOUT "old")이면 옛 자리 그대로
        HOME_LAYOUT === "a"
          ? "첫 화면 <b>내 이름 오른쪽</b>에 <b>🔔</b> 단추가 있어요. 그걸 누르세요."
          : "첫 화면을 <b>맨 아래까지</b> 내리면 <b>🔔 알림</b> 단추가 있어요. 그걸 누르세요.",
        "폰이 <b>「허용하시겠습니까?」</b> 하고 물어봐요.",
        "<b>「허용」</b>을 누르세요.",
        window.EVENING_LIVE
          ? "아침 시간(<b>5~8시</b>)과 <b>저녁 알림 끄기</b>는 <b>⚙️ 설정</b>에서 고를 수 있어요."
          : "알림 받을 시간(<b>아침 5~8시</b>)은 <b>⚙️ 설정</b>에서 고를 수 있어요.",
      ];
    },
    tip: "「허용 안 함」을 누르셨다면 폰 설정에서 다시 켜야 해요. 옆에 계신 분께 부탁하세요.",
    act: { id: "alarm", label: "🔔 지금 켜기" },
  },
  // 위젯(2026-09-21) — 스토어 앱에만 있다(웹·홈 화면 웹앱에는 없다). 폰마다 넣는 길이 달라 두 장이고,
  //   한 기기에는 하나만 보인다. 켜는 때는 WIDGET_GUIDE — 아래 manualInstalled 옆.
  //   목록에 뜨는 이름: 아이폰 「고척교회 성경암송」(CFBundleDisplayName) · 안드로이드 「성경암송」(launcherName),
  //   위젯 셋은 두 폰 모두 「이번주 말씀 · 오늘의 묵상 · 오늘의 축복 기도문」. 앱 쪽 이름을 바꾸면 여기도.
  {
    icon: "🧩", title: "바탕화면에 말씀 두기 (위젯)",
    lead: "앱을 열지 않아도 말씀이 바탕화면에 보여요.",
    when: () => widgetGuideOn("ios"),
    // 1.1.1(2026-10-13 출시)부터 넷째 위젯 「말씀 · 묵상 · 기도 돌려 보기」(ios-app TodayVerseWidgetBundle.swift configurationDisplayName) —
    //   판 표식으로 1.1.1 이상인 폰에만 말한다(1.1.0 이하는 표식이 없어 모른다 — 없는 위젯을 안내하지 않는다). 그래서 art·steps 를 그때그때 만든다.
    get art() {
      return '<div class="mn-row"><span class="mn-chip">이번주 말씀</span><span class="mn-chip">오늘의 묵상</span><span class="mn-chip">오늘의 축복 기도문</span>'
        + (iosAppAtLeast("1.1.1") ? '<span class="mn-chip">돌려 보기</span>' : "") + '</div>';
    },
    get steps() {
      return [
        "바탕화면의 빈 곳을 <b>꾹 누르세요</b>. 그림들이 흔들려요.",
        "왼쪽 위 <b>「+」</b>(또는 <b>「편집」 → 「위젯 추가」</b>)를 누르세요.",
        "목록에서 <b>「고척교회 성경암송」</b>을 찾아 누르세요.",
        iosAppAtLeast("1.1.1")
          ? "옆으로 넘겨 <b>이번주 말씀 · 오늘의 묵상 · 오늘의 축복 기도문</b>, 그리고 <b>「말씀 · 묵상 · 기도 돌려 보기」</b> 가운데 고르고 <b>「위젯 추가」</b>를 누르세요. <b>돌려 보기</b>는 이번주 말씀 · 오늘의 묵상 · 축복 기도문 · 쉴만한 물가가 <b>30분마다 저절로</b> 바뀌어요."
          : "옆으로 넘겨 <b>이번주 말씀 · 오늘의 묵상 · 오늘의 축복 기도문</b> 가운데 고르고 <b>「위젯 추가」</b>를 누르세요.",
        "<b>잠금 화면</b>에는 이번주 말씀을 둘 수 있어요. 잠금 화면을 꾹 누르고 <b>「사용자화」</b> → 시계 아래 칸에서 <b>「고척교회 성경암송」</b>을 고르세요.",
      ];
    },
    // ⚠️ 웹은 앱 판 번호를 몰라 1.0.1(이번주 말씀 하나 · 잠금 화면 없음) 폰에도 이 장이 보인다 —
    //    그분이 안내대로 해도 안 나오므로 알아보는 표시(「이번주 말씀만 보인다」)와 할 일을 적어 둔다.
    tip: "위젯을 누르면 <b>그 말씀 암송</b> · <b>매일 묵상</b> · <b>기도문</b> 화면이 바로 열려요. 기도문 위젯은 <b>「우리 가족」</b>으로 읽어요. 목록에 <b>이번주 말씀만</b> 보이거나 잠금 화면에 앱이 안 나오면 <b>App Store</b>에서 앱을 <b>업데이트</b>해 주세요.",
  },
  {
    icon: "🧩", title: "바탕화면에 말씀 두기 (위젯)",
    lead: "앱을 열지 않아도 말씀이 바탕화면에 보여요.",
    when: () => widgetGuideOn("android"),
    // 넷째 위젯 「말씀 · 묵상 · 기도 돌려 보기」(versionCode 5 · android-app RotateWidget) — 웹은 안드로이드 앱 판을 몰라
    //   플레이스토어에 나간 날 ANDROID_ROTATE_GUIDE 를 켠다(아이폰은 판 표식 iosAppAtLeast). 그래서 art·steps·tip 을 그때그때 만든다.
    get art() {
      return '<div class="mn-row"><span class="mn-chip">이번주 말씀</span><span class="mn-chip">오늘의 묵상</span><span class="mn-chip">오늘의 축복 기도문</span>'
        + (androidRotateGuideOn() ? '<span class="mn-chip">돌려 보기</span>' : "") + '</div>';
    },
    get steps() {
      return [
        "바탕화면의 빈 곳을 <b>꾹 누르세요</b>.",
        "아래에 나오는 <b>「위젯」</b>을 누르세요.",
        "목록에서 <b>「성경암송」</b>을 찾아 누르세요.",
        androidRotateGuideOn()
          ? "<b>이번주 말씀 · 오늘의 묵상 · 오늘의 축복 기도문</b>, 그리고 <b>「말씀 · 묵상 · 기도 돌려 보기」</b> 가운데 하나를 고르고 <b>「추가」</b>를 누르세요. 꾹 눌러 끌어다 놓으셔도 돼요. <b>돌려 보기</b>는 이번주 말씀 · 오늘의 묵상 · 축복 기도문 · 쉴만한 물가가 <b>30분마다 저절로</b> 바뀌어요."
          : "<b>이번주 말씀 · 오늘의 묵상 · 오늘의 축복 기도문</b> 가운데 하나를 고르고 <b>「추가」</b>를 누르세요. 꾹 눌러 끌어다 놓으셔도 돼요.",
        "놓은 위젯을 꾹 누르면 테두리가 생겨요. <b>모서리를 끌어 키우면</b> 글씨도 커져요.",
      ];
    },
    // 켠 뒤에도 아직 업데이트 전인 폰이 있다(웹은 판을 모른다) — 목록에 없을 때 할 일을 적어 둔다.
    get tip() {
      return "위젯을 누르면 <b>그 말씀 암송</b> · <b>매일 묵상</b> · <b>기도문</b> 화면이 바로 열려요. 기도문 위젯은 <b>「우리 가족」</b>으로 읽어요."
        + (androidRotateGuideOn() ? " 목록에 <b>돌려 보기</b>가 없으면 <b>Play 스토어</b>에서 앱을 <b>업데이트</b>해 주세요." : "");
    },
  },
  {
    icon: "🙋", title: "처음 시작하기",
    lead: "이름을 넣으면 내 기록이 저장돼요.",
    art: '<div class="mn-form"><div class="mn-line">교구 ▾</div><div class="mn-line">목장 ▾</div><div class="mn-line">이름</div></div>',
    steps: [
      "<b>교구</b>인지 <b>교회학교</b>인지 고르세요.",
      "교구는 <b>교구 · 목장 · 이름</b>을 넣어요.",
      "교회학교는 <b>부서 · 학년 · 이름</b>을 넣어요.",
      "한 번 넣으면 다음부터 그대로 이어집니다.",
      "폰을 바꾸셔도 <b>같은 소속·이름</b>으로 넣으시면 기록이 그대로 이어져요.",
    ],
    tip: "비밀번호는 없어요. 이름만 맞으면 됩니다.",
  },
  {
    icon: "✍️", title: "말씀 암송",
    lead: "빈칸을 채우며 세 번에 나누어 외워요.",
    art: '<div class="mn-verse">주의 말씀은 내 <span class="mn-blank">◻︎◻︎</span>에 <span class="mn-blank">◻︎</span>이요</div>',
    steps: [
      "첫 화면 <b>📖 말씀 암송</b>을 누르고 외울 구절을 고르세요.",
      "<b>1단계</b> — 빈칸이 조금 (넷 중 하나쯤)",
      "<b>2단계</b> — 빈칸이 많이 (셋 중 둘쯤)",
      "<b>3단계</b> — 전부 빈칸",
      "맞으면 <b>초록색</b>으로 바뀌고 다음 칸으로 넘어가요.",
      "틀리면 잠깐 <b>빨간색</b>이 되고, 다시 넣으면 돼요.",
      "첫 화면 <b>이번 주 말씀</b> 카드 오른쪽 위 <b>노란 카카오톡 단추</b>를 누르면, 이번 주 말씀을 <b>그림</b>으로 가족·목장 단톡방에 보낼 수 있어요.",
    ],
    tip: "막히면 말씀 위 도구 칸의 <b>보기</b>를 누르세요. 정답이 나와요. 다른 구절로 가시려면 위쪽 <b>‹ 목록으로</b>를 누르세요. <b>이번주 말씀</b>은 첫 화면 가운데 카드의 <b>암송</b> 단추로 바로 갈 수 있어요.",
  },
  {
    icon: "👆", title: "카드로 채우기",
    lead: "자판이 어려우시면 낱말을 눌러서 채워요.",
    art: '<div class="mn-row"><span class="mn-chip">내</span><span class="mn-chip">말씀은</span><span class="mn-chip">발에</span><span class="mn-chip">주의</span></div>',
    steps: [
      "<b>암송·도전</b> 화면의 말씀 아래 <b>쓰기 | 카드</b>에서 <b>카드</b>를 누르세요.",
      "아래에 말씀의 <b>낱말 카드</b>가 섞여서 나와요.",
      "빈칸 <b>순서대로</b> 맞는 카드를 누르면 채워져요.",
      "틀린 카드는 흔들리기만 하고 넘어가지 않아요.",
    ],
    tip: "늘 카드로 하시려면 첫 화면 맨 아래 <b>⌨️ 쓰기</b>를 한 번 누르세요. <b>👆 카드</b>로 바뀌어 다음부터 카드로 시작해요(<b>⚙️ 설정</b>의 「암송 입력 방법」과 같아요).",
  },
  {
    icon: "🔊", title: "말씀 듣기",
    lead: "눈이 피로하실 땐 귀로 들으세요.",
    art: MEMO_LAYOUT === "a" ? '<div class="mn-row"><span class="mn-btn mn-btn-on">▶ 듣기</span><span class="mn-btn">🔊</span></div>'
      : '<div class="mn-row"><span class="mn-btn mn-btn-on">▶️ 전체 듣기</span><span class="mn-btn">🔊</span></div>',
    steps: [
      "<b>말씀 목록</b>에서 구절 옆 <b>🔊</b>를 누르면 그 말씀 하나를 읽어 줘요.",
      "<b>🔊</b>를 <b>빠르게 여러 번</b> 누르면 누른 만큼 되풀이해 읽어 줘요.",
      MEMO_LAYOUT === "a"   // 말씀 목록 A안(2026-10-14) — 「▶ 듣기」
        ? "<b>말씀 목록</b> 맨 위 <b>▶ 듣기</b>를 누르면 처음부터 끝까지 이어서 읽어 줘요."
        : "<b>말씀 목록</b> 맨 위 <b>▶️ 전체 듣기</b>를 누르면 처음부터 끝까지 이어서 읽어 줘요.",
      "요절을 먼저 부르고, 잠깐 쉰 뒤 다음 말씀으로 넘어가요.",
      "듣는 동안 <b>화면이 저절로 꺼지지 않아요.</b>",
    ],
    tip: "「나의 말씀 앨범」에서 맨 위 <b>▶ 듣기</b> 옆 <b>3분 요약</b>에 체크하면 설교 <b>3분요약</b>도 이어서 들려 드려요.",
  },
  {
    icon: "🎤", title: "소리 내어 암송하기",
    lead: "소리 내어 외우셔도 됩니다.",
    art: '<div class="mn-row"><span class="mn-btn mn-btn-on">🎤 말하기</span></div>',
    steps: [
      "암송·도전 화면 도구 칸의 <b>말하기</b>(마이크)를 누르세요.",
      "말씀을 <b>소리 내어</b> 외우세요.",
      "다 하시면 같은 자리의 <b>종료</b>를 누르세요.",
      "얼마나 맞았는지 알려 줍니다. <b>85%</b> 넘게 맞으면 통과예요.",
    ],
    tip: "처음에 폰이 <b>마이크를 써도 되냐</b>고 물어봐요. <b>「허용」</b>을 누르세요.",
  },
  {
    icon: "🔥", title: "말씀 도전",
    lead: "외운 말씀을 잊지 않게 다시 꺼내 봐요.",
    art: '<div class="mn-row"><span class="mn-btn mn-btn-on">🔥 말씀 도전</span></div>',
    steps: [
      "첫 화면 <b>🔥 말씀 도전</b>을 누르면 말씀 하나가 <b>무작위로</b> 나와요. 전부 빈칸이에요.",
      "막히면 도구 칸의 <b>힌트</b>를 누르세요. 앞 글자부터 한 글자씩 보여 줍니다.",
      "다른 말씀으로 하고 싶으시면 <b>다른 말씀</b>을 누르세요. 위쪽에 <b>남은 빈칸</b> 수가 보여요.",
    ],
    tip: "암송·도전을 한 횟수가 모두 <b>🏆 도전 순위</b>에 올라가요. 첫 화면 맨 아래 <b>📕 구절</b>을 켜 두면 도전 때 <b>구절(예: 시 119:105)</b>도 함께 써요.",
  },
  {
    icon: "👑", title: "마음에 둠 · 나의 말씀 앨범",
    lead: "외운 말씀을 모아 두는 곳이에요.",
    art: '<div class="mn-row"><span class="mn-btn">👑 마음에 두었나이다</span></div>',
    steps: [
      "<b>📖 말씀 암송</b>에서 3단계까지 마친 말씀은 첫 화면 <b>나의 말씀 앨범</b>에 모입니다.",
      "완전히 외우셨으면 3단계 화면의 <b>「이 말씀을 내 마음에 두었나이다」</b>에 체크하세요. <b>👑</b>가 달리고 다음부터 바로 3단계로 시작해요.",
      "앨범의 <b>스스로 점검</b>에서 <b>말씀 가리기</b>를 누르면 말씀을 가리고 스스로 맞혀 볼 수 있어요. 맞혀 본 말씀은 <b>확인</b>을 누르세요.",
    ],
    tip: "앨범 맨 위 <b>▶ 듣기</b>를 누르면 앨범의 말씀을 이어서 들을 수 있어요.",
  },
  {
    icon: "🏆", title: "순위와 응원",
    lead: "함께 하면 더 오래 갑니다.",
    art: '<div class="mn-rank"><span>1위  화평-20 김○○</span><span class="mn-chip">👏 3</span></div>',
    steps: [
      "첫 화면 <b>🏆 도전 순위 보기</b>를 누르세요.",
      "<b>오늘 · 전일~당일 · 이번주</b>를 눌러 기간을 바꿔 볼 수 있어요.",
      "<b>우리 교구</b>를 누르면 같은 교구(교회학교는 같은 부서) 분들만 모아 1위부터 다시 보여드려요.",
      "다른 분 줄의 <b>👏</b>를 누르면 응원이 전해져요. 다시 누르면 취소돼요.",
      "응원은 <b>하루에 한 분당 한 번</b>이에요.",
    ],
    tip: "<b>오늘 말씀을 한 번이라도 암송</b>(암송·도전)하셔야 응원을 보낼 수 있어요. 받는 분도 오늘 암송하신 분이어야 해요.",
  },
  {
    icon: "💬", title: "문의·응원·기도 게시판",   // 2026-12-05 옛 「응원·기도·공감 게시판」 — MANUAL_GROUPS 의 이름도 함께
    lead: "궁금한 점을 묻고 서로 격려하는 자리예요.",
    art: '<div class="mn-row"><span class="mn-chip">👍</span><span class="mn-chip">🙏</span><span class="mn-chip">❤️</span></div>',
    steps: [
      "첫 화면 <b>「함께」</b>에서 <b>💬 문의·응원·기도</b>를 누르세요.",
      BOARD_LAYOUT === "a"   // 게시판 A안(2026-10-14) — 쓰기 칸 · 답글 칸이 접혀 있다
        ? "맨 위 <b>글 쓰기</b>를 누르면 글을 남길 수 있고, 글 아래 <b>답글 달기</b>로 답글을 달 수 있어요. <b>사진</b>도 4장까지 올릴 수 있어요."
        : "글을 남기거나 남의 글에 답글을 달 수 있어요. <b>사진</b>도 4장까지 올릴 수 있어요.",
      "<b>👍 🙏 ❤️</b>를 눌러 마음을 표시할 수도 있어요.",
      "불편한 글이 보이면 글 옆 <b>🚩 신고</b>를 누르세요. 운영진이 살펴봐요(누가 신고했는지는 알리지 않아요).",
      "보고 싶지 않은 분의 글은 글 옆 <b>🙈 가리기</b>를 누르세요. <b>내 화면에서만</b> 안 보여요. 다시 보려면 <b>「🙈 가린 분」</b>에서 「다시 보기」.",
      "처음 글을 쓰실 때 <b>게시판 이용 규칙</b>을 한 번 읽고 동의해 주세요.",
    ],
    tip: "기도 제목을 남기시면 함께 기도합니다. 글과 사진은 <b>모든 분께</b> 보여요.",
  },
  {
    icon: "💬", title: "내게 주시는 말씀",
    lead: "궁금한 것을 물어보면 설교에서 찾아 답해 드려요.",
    art: '<div class="mn-row"><span class="mn-btn mn-btn-on">💬 내게 주시는 말씀</span></div>',
    steps: [
      "첫 화면 <b>💬 내게 주시는 말씀</b>을 누르세요.",
      "궁금한 것이나 마음에 걸리는 일을 적으세요.",
      "<b>AI가 목사님 설교에서 찾아</b> 답해 드립니다.",
      "답이 설교와 다르거나 불편하면 답 아래 <b>🚩 이 답 알리기</b>를 누르세요. 운영진이 살펴봐요.",
    ],
    tip: "인터넷에서 아무 말이나 가져오는 것이 아니라, <b>목사님 설교</b> 안에서만 찾습니다.",
  },
  {
    icon: "🌿", title: "매일 묵상",
    lead: "그 주 설교를 요일마다 한 조각씩.",
    art: '<div class="mn-row"><span class="mn-btn mn-btn-on">🌿 매일 묵상</span></div>',
    get steps() {   // 💬 카톡으로 묵상 받기 줄은 문이 보일 때만(kmVisible — 설명서를 펼 때 본다 · km-manual · 2026-12 계획 T26)
      return [
        "첫 화면 <b>🌿 매일 묵상</b>을 누르세요.",
        "그 주 설교가 <b>요일별로 한 조각씩</b> 나뉘어 있어요.",
        "요일 단추를 눌러 다른 날 것도 볼 수 있어요.",
        "금색 <b>카톡·문자로 보내기</b>를 누르면, 지금 보고 있는 요일의 묵상을 <b>그림 한 장</b>으로 카카오톡이나 문자로 보낼 수 있어요.",
        ...(kmVisible() ? ["<b>💬 카톡으로 묵상 받기</b> — <b>⚙️ 설정</b>의 <b>💬 카톡으로 묵상 받기</b>에서 켜시면, 묵상이 준비된 날 새벽 5시 무렵 오늘의 묵상이 카카오톡 <b>「나와의 채팅」</b>으로 와요. 알림 소리는 나지 않아요. 끄기도 <b>⚙️ 설정</b>에서 해요."] : []),
      ];
    },
    tip: "짧아서 아침에 한 번 읽기 좋습니다.",
  },
  // 쉴만한 물가(2026-09-12 개시). ⚠️ 「외운다」로 부르지 않는다 — 묵상으로(성도님 2026-09-11,
  //    암송은 부담을 준다). 가운데 단추의 실제 이름이 「암송」이라 그 단추만 이름 그대로 부른다.
  {
    icon: "🐑", title: "쉴만한 물가",
    lead: "하루에 한 편씩 열리는 말씀을 액자로 만나요.",
    when: () => psalmVisible(),   // 첫 화면 단추와 같은 게이트 — 단추가 없는데 안내만 있으면 안 된다
    art: '<div class="mn-row"><span class="mn-btn mn-btn-on">🐑 쉴만한 물가</span></div>',
    steps: [
      HOME_LAYOUT === "a"   // 2026-10-13 A안에서는 「암송 과정」 묶음으로 옮겼다(친구) — 옛 첫 화면은 「함께」 그대로
        ? "첫 화면 <b>「암송 과정」</b>에서 <b>🐑 쉴만한 물가</b>를 누르세요."
        : "첫 화면 <b>「함께」</b>에서 <b>🐑 쉴만한 물가</b>를 누르세요.",
      "오늘 열린 말씀이 <b>액자</b>로 보여요. 천천히 읽으며 머물러 보세요.",
      "<b>◀ 이전</b>을 누르면 지난 날의 말씀도 다시 볼 수 있어요.",
      "손으로 따라 써 보고 싶으시면 가운데 <b>암송</b>을 누르세요.",
    ],
    tip: "<b>매일 새 말씀이 하나씩</b> 열립니다. <b>🌿 매일 묵상</b> 창 아래 <b>🐑 쉴만한 물가</b>를 눌러도 오늘 말씀으로 바로 가요.",
  },
  // 📚 주제별 성경암송(= 네비게이토 · 2026-10-13 열림 · docs/notes/navigators.md). 단추는 두 첫 화면(A안 · 옛 첫 화면) 모두 「암송 과정」 묶음에 있다.
  //   ⚠️ 화면 이름은 「주제별 성경암송」 — 네비게이토 이름 사용 허락 전이라(친구 2026-10-13). 허락을 받으면 이름 다섯 자리(단추 · 제목 · 알림 · 설명서 셋)를 함께.
  //   ⚠️ 「앨범에 담겨요」·「복습」을 쓰지 않는다 — 네비게이토는 둘 다 아니다. 순위에 세지는 것은 사실이다(순위가 암송 learn-* 를 함께 센다 · daily-activity.sql).
  {
    icon: "📚", title: "주제별 성경암송",
    lead: "주제별로 묶은 암송 말씀을 묶음마다 외워요.",
    when: () => naviVisible(),   // 첫 화면 단추와 같은 문 — 단추가 없는데 안내만 있으면 안 된다
    art: '<div class="mn-row"><span class="mn-btn mn-btn-on">📚 주제별 성경암송</span></div>',
    steps: [
      "첫 화면 <b>「암송 과정」</b>에서 <b>📚 주제별 성경암송</b>을 누르세요.",
      "외우고 싶은 <b>묶음</b>을 고르세요. 어느 묶음부터 시작하셔도 돼요.",
      "구절을 누르면 <b>📖 말씀 암송</b>과 같은 세 단계로 외워요. 말씀 아래 <b>쓰기 | 카드</b>에서 <b>카드</b>로 채워도 돼요.",
      "말씀 아래 <b>💡 풀이</b>를 누르면 쉬운 말로 푼 뜻을, <b>🧠 기억법</b>을 누르면 외우는 요령을 볼 수 있어요.",
      "다 외우시면 <b>다음 말씀 ▶</b>으로 그 묶음의 다음 구절로 가요.",
    ],
    tip: "외운 기록은 <b>📖 말씀 암송</b>과 똑같이 남아 <b>도전 순위</b>에도 함께 세져요. 묶음 목록에서 <b>몇 구절 마쳤는지</b> 볼 수 있어요. " +
      "<b>⚙️ 설정 → 🌐 암송 언어</b>에서 <b>English (NIV)</b>를 고르면 영어로도 외울 수 있어요.",
  },
  {
    icon: "🙏", title: "가정 축복 기도문",
    lead: "날마다 한 편, 내 이름이 들어간 기도문이에요.",
    art: '<div class="mn-row"><span class="mn-btn mn-btn-on">🔊 들려주기</span><span class="mn-btn">🙍 이름</span></div>',
    get steps() {   // 문 · 기간은 설명서를 펼 때 본다(🎓 cardSuneungOn · 💌 cardMoreVisible · cardTopicsVisible — 앱을 켠 뒤 🧪 시험 참여자가 되거나 12/11 이 지나도 맞게)
      const cardOld = cardMoreVisible() && !cardTopicsVisible(), cardTopics = cardMoreVisible() && cardTopicsVisible();   // 💌 지금 판(카드 고르기 칸) | 주제 고르기(2026-11-10 · 🧪 먼저)
      const cardAt = "첫 화면 <b>「함께」</b> 맨 위";   // 2026-12-22 친구 「함께 · 첫메뉴로」 — A안도 옛 첫 화면도 같은 자리(전에는 A안만 「새 소식」)
      return [
      "첫 화면 <b>「함께」</b>에서 <b>🙏 가정 축복 기도문</b>을 누르세요.",
      "<b>오늘의 기도문</b> 한 편이 <b>내 이름</b>을 넣어 나와요.",
      "<b>🔊 들려주기</b>를 누르면 소리 내어 읽어 드려요.",
      "가족을 위해 기도하시려면 이름이 적힌 <b>🙍</b> 단추를 눌러 이름을 바꾸세요.",
      "기도문 아래 금색 <b>카톡·문자로 보내기</b>를 누르면, 이름을 넣은 기도문을 <b>그림 한 장</b>으로 카카오톡이나 문자로 보낼 수 있어요.",
      // 💌 축복기도 말씀카드가 보이는 동안만(cardMoreVisible — 🧪 시험 참여자 먼저 · 모두에게 열면 그대로) · 자리는 두 첫 화면 꼴 모두 「함께」 맨 위(2026-12-22 · 전에는 A안만 「새 소식」 맨 위)
      ...(cardOld ? [cardAt + "의 <b>💌 축복기도 말씀카드</b>에서 생일 · 결혼기념일 · 새 출발 · 위로 · 병문안 카드를 이름을 넣어 <b>그림 한 장</b>으로 보낼 수 있어요."] : []),
      // 💌 주제 고르기 — 카드를 고른 뒤 말씀 · 배경(성탄 · 새해 · 수험생처럼 때가 있는 카드는 그 기간에만 「지금 이때」에 — 날마다 참이게 「그 기간에만」으로 쓴다)
      ...(cardTopics ? [cardAt + "의 <b>💌 축복기도 말씀카드</b>에서 보낼 카드(생일 · 위로 · 병문안 …)를 고른 뒤, 말씀과 배경을 골라 이름을 넣은 <b>그림 한 장</b>으로 보낼 수 있어요. 성탄처럼 때가 있는 카드는 그 기간에만 맨 위 <b>「지금 이때」</b>에 나와요."] : []),
      // 🎓 수험생 카드는 💌 판 안에서만(12/11 까지 · cardSuneungOn — 지난 카드를 가리키지 않게 · 💌 가 닫혀 있으면 들어갈 길이 없다) · 주제 고르기에서는 「지금 이때」(위 걸음)
      ...(cardOld && cardSuneungOn() ? ["수능을 앞둔 학생에게는 <b>💌 축복기도 말씀카드</b> 맨 위 카드 고르기의 <b>🎓 수험생</b>으로, 이름을 넣은 응원 기도를 <b>그림 한 장</b>으로 보낼 수 있어요(12월 11일까지)."] : []),
      "아래 <b>주제로 찾기</b>에서 다른 기도문도 고를 수 있어요.",
      ];
    },
    tip: "<b>연속듣기</b>를 켜면 다음 기도문으로 이어서, <b>🎵배경음악</b>을 켜면 잔잔한 음악과 함께 들려 드려요.",
  },
  {
    icon: "✍️", title: "성경필사 노트 신청",
    lead: "말씀을 손으로 따라 쓰는 노트예요.",
    art: '<div class="mn-row"><span class="mn-btn mn-btn-on">✍️ 성경필사 노트 신청</span></div>',
    steps: [
      HOME_LAYOUT === "a"   // 2026-10-13 A안에는 「더 보기」가 없다 — 「함께」 묶음에 있다
        ? "첫 화면 아래 <b>「함께」</b> 묶음의 <b>성경필사 노트 신청</b>을 누르세요."
        : "첫 화면 아래 <b>더 보기 ▾</b>를 펴고 <b>✍️ 성경필사 노트 신청</b>을 누르세요.",
      "노트 크기와 <b>필사 유형</b>, 번역본을 고르세요.",
      "원하는 성경을 골라 담으세요. <b>한 분 5부까지</b>.",
      "휴대폰 번호를 남기시면 준비되는 대로 알려 드립니다.",
    ],
    tip: "주일에 <b>4층 새가족실</b>에서 받으시고, 그때 <b>권당 3,000원</b>을 내시면 됩니다.",
  },
  {
    icon: "⚙️", title: "글씨 크게 하기",
    lead: "잘 안 보이시면 키우세요.",
    art: '<div class="mn-row"><span class="mn-btn">가</span><span class="mn-btn mn-btn-mid">가</span><span class="mn-btn mn-btn-on mn-btn-big">가</span></div>',
    steps: [
      HOME_LAYOUT === "a"   // 첫 화면 A 는 ⚙️ 가 인사 줄 오른쪽(haTop · 2026-10-14)
        ? "첫 화면 <b>내 이름 오른쪽</b>의 <b>⚙️</b>(설정)을 누르세요."
        : "첫 화면을 <b>맨 아래까지</b> 내려 <b>⚙️ 설정</b>을 누르세요.",
      "<b>글씨 크기</b>에서 <b>크게</b>나 <b>아주 크게</b>를 고르세요.",
      "눈이 부시면 <b>화면 밝기</b>에서 <b>🌙 어둡게</b>를 고르세요.",
      "이름이나 목장이 바뀌었으면 <b>로그인 정보변경</b>에서 고치세요.",
    ],
    tip: "<b>말씀 듣기 속도</b>도 여기서 느리게 할 수 있어요. 영어로 외우고 싶으시면 <b>암송 언어</b>에서 <b>English (NIV)</b>를 고르세요.",
  },
];

// 이미 앱으로 쓰고 계신가 — 홈 화면에 올린 웹앱·플레이스토어 앱(standalone)·아이폰 앱(Capacitor).
// 그런 분께 「홈 화면에 앱 만들기」는 할 일이 없는 장이다.
function manualInstalled() {
  try {
    if (typeof isNativeApp === "function" && isNativeApp()) return true;
    if (isPlayStoreApp()) return true;   // 이 폰에서 플레이스토어 앱을 연 적이 있다 — 크롬 탭에서도 그렇다(표식은 앱을 지운 뒤에도 남을 수 있다 · 아래 PLAY_APP_KEY)
    return !!((window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
              window.navigator.standalone === true);
  } catch (e) { return false; }
}
// ── 위젯 안내를 켤지 — 스토어에 **나간 날** 켠다(2026-09-21 친구 결정) ─────────────
// ⚠️ 웹은 앱 판 번호를 모른다 — 아이폰 1.0.1(이번주 말씀 하나)과 1.1.0(셋 · 잠금 화면)을 못 가른다.
//    출시 전에 켜면 **아직 없는 위젯을 안내**하게 된다. 그래서 날을 사람이 정한다.
//      ios     : App Store 에서 1.1.0 「출시」를 누른 날 true — 2026-09-22 켰다(스토어 1.1.0 확인).
//                자동 업데이트 전인 1.0.1 폰에도 보이지만, 친구가 정한 대로 출시일에 켠다.
//      android : 플레이스토어에 위젯 판이 나간 날 true (9/27 프로덕션 승인 뒤 · 계획 Task 8)
//    출시 전에 문구를 보려면 ?preview=widget (두 폰 것이 둘 다 뜬다).
const WIDGET_GUIDE = { ios: true, android: true };   // 2026-10-09 안드로이드 위젯 판(1.1.0) 플레이스토어 출시
// 안드로이드 넷째 위젯 「말씀 · 묵상 · 기도 돌려 보기」를 설명서에 말할지 — versionCode 5 가 플레이스토어 **프로덕션에 나간 날** true.
//   그 전에 켜면 없는 위젯을 안내한다(내부 테스트만으로는 켜지 않는다). ?preview=widget 은 미리 보인다.
const ANDROID_ROTATE_GUIDE = true;   // 2026-10-13 versionCode 5(1.1.1) 플레이스토어 프로덕션 확인(공개 페이지 「버전 1.1.1 · 업데이트 2026. 10. 13.」)
function androidRotateGuideOn() { return _widgetPreview || ANDROID_ROTATE_GUIDE; }
let _widgetPreview = false;

// 플레이스토어 앱(TWA)으로 열렸나 — TWA 는 앱을 열 때 referrer 를 android-app://<패키지> 로 준다(실기기 미확인 —
// 맞춤 탭으로 열렸을 때도 같은 referrer 인지는 아직 못 봤다). 그 순간에만 알 수 있어 두 곳에 적어 둔다.
//   · 기기 표식(localStorage PLAY_APP_KEY) — clearPersonalData 는 안 지운다(사람이 아니라 기기 이야기다).
//   · 이번 실행 표식(sessionStorage PLAY_SESSION_KEY · 2026-10-02) — 이 창(탭)이 닫히면 사라진다. 보통 크롬 탭은 이 referrer 를
//     받지 않으니 생기지 않는다. clearPersonalData 의 sessionStorage.clear() 뒤에도 다시 남긴다.
// 패키지 넷이 걸린다 — 새 스토어 앱 `kr.onlybible.gocheok`(2026-10-03 교회 계정에서 새로 만듦) · 옛 `kr.onlybible.gocheok.memorize`
// (개인 계정에서 테스트만 하던 앱 · 테스터 폰에 남아 있다) · 둘의 시험판 `….dev`. 끝을 [/?#] 나 끝으로 막아 남의 앞머리는 안 걸린다.
// ⚠️ 기기 표식은 「이 폰에서 앱을 연 적이 있다」일 뿐 「지금 깔려 있다」가 아니다 — TWA 는 크롬과 저장소를 같이 써서
//    그 폰의 크롬 탭에서도 보이고, **앱을 지운 뒤에도 남는다**(크롬 저장소에 있어서).
//    위젯 안내(widgetGuideOn)·설명서의 「홈 화면에 앱 만들기」 빼기(manualInstalled)는 이것을 그대로 쓴다 — 대개는 앱이 깔린
//    폰이라 맞고, 앱을 지운 폰에 남아도 안내 한 장이 더 보이거나 빠질 뿐이라 받아들인다.
//    스토어 앱 안내(storeNudgeKind)는 그래서 기기 표식을 크롬 탭(isBrowserTab)에서는 안 본다 — 그 폰의 크롬 탭에서는 그대로 뜬다.
// ⚠️ 이 줄이 나간 뒤 앱을 한 번도 안 연 분은 아직 모른다 — 위젯 안내는 모르면 안 보인다(없는 것을 안내하지 않는 쪽).
// 스토어 앱 안내도 두 표식을 본다. loadVerses() 는 이 줄보다 아래에서 불리고 서버를 기다린 뒤에야 첫 화면을 그리므로,
// 앱을 처음 여는 날도 이 줄이 먼저 돈다.
const PLAY_APP_KEY = "play-store-app";
const PLAY_SESSION_KEY = "play-app-session";
// 어느 앱인지(2026-10-09 · 새 앱 출시) — 옛 테스트 앱 `…memorize` 에는 위젯이 없고, 그 앱으로 오신 분께는 새 앱으로 옮기시라고 알린다.
//   · PLAY_PKG_KEY(sessionStorage) — 이번 실행이 "old"(…memorize · 그 시험판) / "new"(kr.onlybible.gocheok · 그 시험판)
//   · PLAY_NEW_KEY(localStorage) — 이 폰에서 **새 앱**을 연 적이 있다(위젯 안내는 이것을 본다 — 옛 앱만 연 폰에는 위젯이 없다)
const PLAY_PKG_KEY = "play-app-pkg";
const PLAY_NEW_KEY = "play-store-app-new";
try {
  const m = /^android-app:\/\/(kr\.onlybible\.gocheok(?:\.memorize)?(?:\.dev)?)(?:[\/?#]|$)/.exec(document.referrer || "");
  if (m) {
    const old = m[1].indexOf(".memorize") >= 0;
    try { localStorage.setItem(PLAY_APP_KEY, "1"); } catch (e) {}
    try { sessionStorage.setItem(PLAY_SESSION_KEY, "1"); } catch (e) {}   // 따로 감싼다 — 한쪽이 막혀도 다른 쪽은 남게
    try { sessionStorage.setItem(PLAY_PKG_KEY, old ? "old" : "new"); } catch (e) {}
    if (!old) { try { localStorage.setItem(PLAY_NEW_KEY, "1"); } catch (e) {} }
  }
} catch (e) {}
function isPlayStoreApp() { try { return localStorage.getItem(PLAY_APP_KEY) === "1"; } catch (e) { return false; } }
// 이번 실행(이 창)이 플레이스토어 앱에서 열렸나 — 못 읽으면 「아니다」(사역현황 숨김은 기기 표식 + 창 모양이 받친다).
function openedByPlayApp() { try { return sessionStorage.getItem(PLAY_SESSION_KEY) === "1"; } catch (e) { return false; } }
function openedByOldPlayApp() { try { return sessionStorage.getItem(PLAY_PKG_KEY) === "old"; } catch (e) { return false; } }
function isPlayNewApp() { try { return localStorage.getItem(PLAY_NEW_KEY) === "1"; } catch (e) { return false; } }

function widgetGuideOn(os) {
  if (_widgetPreview) return true;
  if (!WIDGET_GUIDE[os]) return false;
  // 안드로이드는 **새 앱**을 연 적이 있는 폰만 — 옛 테스트 앱(versionCode 1)에는 위젯이 없다(2026-10-09). 옛 앱으로 연 이번 실행도 뺀다.
  return os === "ios" ? (typeof isNativeApp === "function" && isNativeApp()) : (isPlayNewApp() && !openedByOldPlayApp());
}

// 이 기기에서 보일 항목만 — 목차 번호·「n / 전체」·이전/다음이 모두 이 목록을 따른다.
function manualItems() { return MANUAL.filter((m) => !m.when || m.when()); }

let manualIdx = -1;      // -1이면 목차 화면
let _manualClose = null; // 닫을 때 돌아갈 곳

// 목차 <-> 한 항목. 어느 쪽에서든 X로 나갈 수 있어야 갇힌 느낌이 안 든다.
// ⚠️ 위의 ✕ 닫기만으로는 모자랐다(2026-09-21) — 목차가 열일곱 줄이고 항목도 글씨를 키우면
//    한 화면을 넘어, 읽어 내려가는 중에는 ✕가 화면 밖에 있다. 그래서 다른 긴 화면(앨범·순위·
//    기도문)과 같은 아래 고정 단추(.home-fab)를 둔다. sticky 는 이 앱에서 안 붙는다
//    (html·body 의 overflow-x:hidden — style.css .min-acts 주석) — 그래서 fixed 인 fab 이다.
function manualHomeFab(appEl) {
  appEl.insertAdjacentHTML("beforeend",
    `<button class="home-fab" id="mn-home" aria-label="첫 화면으로">${homeFabLabel(loadUser())}</button>`);
  document.getElementById("mn-home").addEventListener("click", renderSummary);
}

function renderManual(onClose, idx) {
  if (onClose) _manualClose = onClose;
  manualIdx = typeof idx === "number" ? idx : -1;
  const appEl = document.getElementById("app");
  const back = () => (_manualClose || renderSummary)();
  const NUM = "①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳";
  const items = manualItems();
  if (manualIdx >= items.length) manualIdx = -1;

  if (manualIdx < 0) {
    appEl.innerHTML = `
      <div class="mn-screen">
        <div class="mn-top">
          <h2 class="mn-title">📘 사용 설명서</h2>
          <button class="mn-close" id="mn-close">✕ 닫기</button>
        </div>
        <p class="mn-lead2">어려우시면 <b>①번부터 하나씩</b> 따라 해 보세요.</p>
        <a class="mn-watch" href="guide/">▶️ 화면으로 따라 하기</a>
        <div class="mn-toc">
          ${items.map((m, i) => `
            <button class="mn-item" data-go="${i}">
              <span class="mn-num">${NUM.charAt(i) || (i + 1)}</span>
              <span class="mn-ic">${m.icon}</span>
              <span class="mn-tx"><b>${m.title}</b><br><span class="mn-sub">${m.lead}</span></span>
              <span class="mn-arrow">›</span>
            </button>`).join("")}
        </div>
        <button class="mn-more" id="mn-more">❓ 자세한 안내 · 개인정보 보기</button>
      </div>`;
    manualHomeFab(appEl);
    document.getElementById("mn-close").addEventListener("click", back);
    document.getElementById("mn-more").addEventListener("click", () => renderHelp(() => renderManual(null, -1)));
    appEl.querySelectorAll(".mn-item").forEach((b) =>
      b.addEventListener("click", () => renderManual(null, Number(b.dataset.go))));
    applyManualA(appEl);   // 도움말 묶음 A안(HELP_LAYOUT) — 목차는 묶음으로
    window.scrollTo(0, 0);
    return;
  }

  const m = items[manualIdx];
  const prev = manualIdx > 0 ? manualIdx - 1 : null;
  const next = manualIdx < items.length - 1 ? manualIdx + 1 : null;
  appEl.innerHTML = `
    <div class="mn-screen mn-detail">
      <div class="mn-top">
        <button class="mn-back" id="mn-toc">☰ 목차</button>
        <span class="mn-count">${manualIdx + 1} / ${items.length}</span>
        <button class="mn-close" id="mn-close">✕ 닫기</button>
      </div>
      <div class="mn-card">
        <div class="mn-big-ic">${m.icon}</div>
        <h3 class="mn-h3">${NUM.charAt(manualIdx) || ""} ${m.title}</h3>
        <p class="mn-lead">${m.lead}</p>
        ${m.art ? `<div class="mn-art">${m.art}</div>` : ""}
        <ol class="mn-steps">${m.steps.map((t) => `<li>${t}</li>`).join("")}</ol>
        ${m.tip ? `<div class="mn-tip">💡 ${m.tip}</div>` : ""}
        ${m.act ? `<button class="mn-act" id="mn-act">${m.act.label}</button>` : ""}
      </div>
      <div class="mn-nav">
        ${prev !== null ? `<button class="mn-nav-btn" id="mn-prev">◀ 이전</button>` : `<span class="mn-nav-gap"></span>`}
        ${next !== null
          ? `<button class="mn-nav-btn mn-nav-main" id="mn-next">다음 ▶</button>`
          : `<button class="mn-nav-btn mn-nav-main" id="mn-done">✓ 다 봤어요</button>`}
      </div>
    </div>`;
  manualHomeFab(appEl);
  document.getElementById("mn-close").addEventListener("click", back);
  document.getElementById("mn-toc").addEventListener("click", () => renderManual(null, -1));
  if (prev !== null) document.getElementById("mn-prev").addEventListener("click", () => renderManual(null, prev));
  if (next !== null) document.getElementById("mn-next").addEventListener("click", () => renderManual(null, next));
  const done = document.getElementById("mn-done");
  if (done) done.addEventListener("click", back);
  // 읽고 나서 그 자리에서 바로 해 볼 수 있게 — 화면을 옮기지 않는다
  const act = document.getElementById("mn-act");
  if (act && m.act) act.addEventListener("click", () => {
    if (m.act.id === "install") installToHome();
    else if (m.act.id === "alarm") alarmFromHome();
  });
  applyManualA(appEl);   // 도움말 묶음 A안(HELP_LAYOUT)
  window.scrollTo(0, 0);
}

// ── 📘 사용 설명서 · 도움말 묶음 A안(2026-10-14 친구 「2」 — 목차는 묶음으로 · 샘플 자료/design/2026-10-14-manual-sample · 스위치 HELP_LAYOUT) ──
//   설명서 목차 · 장 · 자세한 안내 · 로그인 방법 · 홈 화면에 추가 안내 · 첫 실행 소개를 그린 뒤 옷만 입힌다(글자 · 연결 그대로 — copy-truth).
//   목차는 첫 화면처럼 묶음 제목 + 흰 카드 줄(번호 ①~⑲ 는 그대로 이어진다).
//   ⚠️ MANUAL 에 장을 더하면 그 이름(title)을 아래 MANUAL_GROUPS 의 한 묶음에도 넣는다 — 안 넣으면 맨 끝 「그 밖에」로 간다.
const MANUAL_GROUPS = [
  { title: "시작하기", names: ["홈 화면에 앱 만들기", "알림 켜기", "바탕화면에 말씀 두기 (위젯)", "처음 시작하기"] },
  { title: "말씀 외우기", names: ["말씀 암송", "카드로 채우기", "말씀 듣기", "소리 내어 암송하기", "말씀 도전", "마음에 둠 · 나의 말씀 앨범"] },
  { title: "매일 기도-묵상", names: ["순위와 응원", "문의·응원·기도 게시판","내게 주시는 말씀", "매일 묵상", "쉴만한 물가", "주제별 성경암송", "가정 축복 기도문", "성경필사 노트 신청"] },
  { title: "설정", names: ["글씨 크게 하기"] },
];
function hpClose(btn, label) {
  if (btn) btn.innerHTML = haSvg("x", "hpa-bic") + `<span>${label || "닫기"}</span>`;
}
function applyManualA(appEl) {
  if (HELP_LAYOUT !== "a") return;
  const scr = appEl.querySelector(".mn-screen");
  if (!scr) return;
  scr.classList.add("hp-a");
  const title = scr.querySelector(".mn-title");
  if (title) { setStripEmoji(title); title.insertAdjacentHTML("afterbegin", haSvg("book", "hpa-tic")); }
  hpClose(document.getElementById("mn-close"));
  const toc = document.getElementById("mn-toc");
  if (toc) toc.innerHTML = haSvg("list", "hpa-bic") + "<span>목차</span>";
  const watch = scr.querySelector(".mn-watch");
  if (watch) { setStripEmoji(watch); watch.insertAdjacentHTML("afterbegin", `<svg class="hpa-play" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M7 4v16l13-8z"/></svg>`); }
  const more = document.getElementById("mn-more");
  if (more) { setStripEmoji(more); more.insertAdjacentHTML("afterbegin", haSvg("help", "hpa-ic")); }
  scr.querySelectorAll(".mn-arrow").forEach((a) => { a.innerHTML = haSvg("chev", "hpa-chev"); });
  const pv = document.getElementById("mn-prev");
  if (pv) pv.innerHTML = haSvg("back", "hpa-bic") + "<span>이전</span>";
  const nx = document.getElementById("mn-next");
  if (nx) nx.innerHTML = "<span>다음</span>" + haSvg("chev", "hpa-bic");
  const dn = document.getElementById("mn-done");
  if (dn) dn.innerHTML = haSvg("check", "hpa-bic") + "<span>다 봤어요</span>";
  const tip = scr.querySelector(".mn-tip");
  const t0 = tip && tip.firstChild;
  if (t0 && t0.nodeType === 3) { t0.data = t0.data.replace(/^\s*💡\s*/u, ""); tip.insertAdjacentHTML("afterbegin", haSvg("bulb", "hpa-ic")); }
  // 목차 — 묶음 제목 + 흰 카드 줄
  const tocEl = scr.querySelector(".mn-toc");
  if (tocEl) {
    const items = [...tocEl.querySelectorAll(".mn-item")];
    const used = new Set();
    const groups = MANUAL_GROUPS.map((g) => ({ title: g.title, rows: items.filter((b) => {
      const n = (b.querySelector(".mn-tx b") || {}).textContent || "";
      if (g.names.indexOf(n) < 0) return false;
      used.add(b);
      return true;
    }) }));
    const rest = items.filter((b) => !used.has(b));
    if (rest.length) groups.push({ title: "그 밖에", rows: rest });
    const wrap = document.createElement("div");
    wrap.className = "hpa-groups";
    groups.forEach((g) => {
      if (!g.rows.length) return;
      const sec = document.createElement("section");
      sec.innerHTML = `<div class="hpa-gt">${g.title}</div><div class="hpa-card"></div>`;
      g.rows.forEach((r) => sec.querySelector(".hpa-card").appendChild(r));
      wrap.appendChild(sec);
    });
    tocEl.replaceWith(wrap);
  }
}
function applyHelpA(appEl, icon) {
  if (HELP_LAYOUT !== "a") return;
  const scr = appEl.querySelector(".help-screen");
  if (!scr) return;
  scr.classList.add("hp-a");
  const title = scr.querySelector(".help-title");
  if (title) { setStripEmoji(title); title.insertAdjacentHTML("afterbegin", haSvg(icon || "help", "hpa-tic")); }
  scr.querySelectorAll(".help-close").forEach((b) => hpClose(b));
}


// 도움말 전체 화면 (onClose: 닫을 때 돌아갈 처리 — 지금은 사용 설명서 목차에서만 들어온다)
// ⚠️ 개인정보 칸은 privacy/index.html(공개 방침)·renderPrivacyInfo 와 **같은 것을 말해야 한다.**
//    모으는 것을 하나라도 빠뜨리면 성도님께 사실이 아닌 말을 한 것이 된다(CLAUDE.md 「개인정보」).
function renderHelp(onClose) {
  const appEl = document.getElementById("app");
  appEl.innerHTML = `
    <div class="help-screen with-fab">
      <div class="help-card">
        <div class="help-top">
          <h2 class="help-title">❓ 도움말</h2>
          <button class="help-close" id="help-close">✕ 닫기</button>
        </div>

        <section class="help-section">
          <h3>📖 이 앱은?</h3>
          <p>성경 구절을 단계별로 직접 채우며 암송하는 도구예요. 교구·교회학교로 로그인하면 개인별 진도가 저장되고, 다른 기기에서도 이어서 할 수 있어요.</p>
        </section>

        <section class="help-section">
          <h3>🙋 로그인 (정보 입력)</h3>
          <p>처음에 <b>구분(교구/교회학교)</b>을 고르고 정보를 입력해요. 교구는 <b>교구·목장·이름</b>, 교회학교는 <b>부서·학년·이름</b>이에요. 한 번 입력하면 다음부터는 그대로 이어집니다. <b>⚙️ 설정 → 로그인 정보변경</b>으로 언제든 바꿀 수 있어요.</p>
        </section>

        <section class="help-section">
          <h3>✍️ 3단계 학습</h3>
          <ul>
            <li><b>1단계</b> 빈칸 맛보기 — 일부 단어만 빈칸 (약 25%)</li>
            <li><b>2단계</b> 빈칸 늘리기 — 더 많은 빈칸 (약 65%)</li>
            <li><b>3단계</b> 전체 암송 — 출처만 보고 전체 입력</li>
          </ul>
          <p>맞으면 초록색으로 잠기고 다음 칸으로 이동해요. 틀리면 잠깐 빨갛게 표시된 뒤 다시 입력할 수 있어요. 모든 칸을 맞히면 다음 단계로 넘어가요. 막히면 말씀 위 도구 칸의 <b>보기</b>로 정답을 볼 수 있어요.</p>
          <p>자판이 번거로우시면 말씀 아래 <b>쓰기 | 카드</b>에서 <b>카드</b>를 누르세요. 낱말 카드를 순서대로 눌러 채워요. <b>암송·도전</b>에서 모두 쓸 수 있어요. 늘 카드로 하시려면 <b>⚙️ 설정 → 암송 입력 방법</b>(첫 화면 맨 아래 <b>⌨️ 쓰기</b> 단추와 같아요)에서 바꿔 두세요.</p>
        </section>

        <section class="help-section">
          <h3>🔥 말씀 도전</h3>
          <p><b>말씀 도전</b>은 말씀 하나를 무작위로 골라 전부 빈칸으로 내 줘요. 막히면 도구 칸의 <b>힌트</b>가 앞 글자부터 한 글자씩 보여 줘요. 암송·도전 횟수는 모두 <b>도전 순위</b>에 더해져요.</p>
        </section>

        <section class="help-section">
          <h3>🔊 말씀 듣기</h3>
          <p>말씀 목록의 <b>🔊</b>로 말씀을 들을 수 있어요. <b>빠르게 여러 번 누르면 그 횟수만큼 반복</b>해서 읽어줘요. 목록 맨 위 <b>${MEMO_LAYOUT === "a" ? "▶ 듣기" : "▶️ 전체 듣기"}</b>는 처음부터 끝까지 이어서 읽어 주고, 암송 화면 도구 칸의 <b>듣기</b>는 한 번 더 누르면 멈춰요. 읽는 속도는 <b>⚙️ 설정</b>에서 바꿀 수 있어요.</p>
        </section>

        <section class="help-section">
          <h3>🎤 음성 암송</h3>
          <p>도구 칸의 <b>말하기</b>를 누르고 말씀을 소리 내어 외운 뒤 <b>종료</b>를 누르면 정확도를 알려줘요 (<b>85%</b> 이상이면 통과). 크롬·사파리에서 마이크를 허용해 주세요.</p>
        </section>

        <section class="help-section">
          <h3>🏷️ 내 기록 & 진행 표시</h3>
          <p>첫 화면 <b>📖 말씀 암송</b> 단추 안에 <b>마친 구절 수</b>가 보여요. 말씀 목록 카드에는 <b>아직 안 함 · 1단계 마침 · 2단계 마침 · 다 마침</b>(+ 암송 횟수)이 보여요. 목록 위 <b>전체 · 진행 · 마침 · 마음에 둠 · 안 함</b>을 누르면 그것만 모아 볼 수 있어요. 마음에 둔 말씀은 본문 대신 <b>첫 낱말 힌트</b>로 보여요 — 떠올려 보세요. 3단계를 마친 말씀은 <b>📖 나의 말씀 앨범</b>에 모여요.</p>
        </section>

        <section class="help-section">
          <h3>📲 공유 & 홈 화면 추가</h3>
          <p><b>⚙️ 설정</b>의 <b>공유하기</b>로 가족·목장원들에게 링크를 보낼 수 있고, <b>홈 화면에 추가</b>로 앱처럼 바로 열 수 있어요.</p>
        </section>

        <section class="help-section">
          <h3>🔒 개인정보 안내</h3>
          <ul>
            <li><b>수집 항목</b>: 구분(교구/교회학교)·소속·목장/학년·이름과 암송·도전·복습 기록이에요. <b>게시판에 남기신 글·답글·사진</b>은 모든 분께 보입니다. <b>알림을 켜실 때만</b> 그 기기로 알림을 보내기 위한 등록 정보(기기 식별용 임의 값)를 받습니다. <b>성경필사 노트를 신청할 때만 휴대폰 번호</b>를 받습니다(노트가 준비되면 연락드리기 위해 — 배부가 끝나면 지웁니다). <b>「나의 기도노트」에 직접 적으실 때</b> 분류·기도제목·메모·응답받음 표시와 감사 메모·「오늘 기도했어요」를 누른 날짜와 한 줄 메모, 「기도문 작성」으로 만든 기도문을 받습니다(본인이 기록하고 돌아보기 위해 — 적으신 본인만 보고, 기도제목은 「지움」으로 · 기도문은 「기도문 지우기」로 바로 지워집니다 · 기도한 날 기록은 기도제목과 따로 하루 한 줄이라 기도제목을 지워도 남고, 오늘 것은 다시 눌러 지울 수 있으며 지난 날은 지워 달라고 하시면 지웁니다). <b>사역 신청을 할 때는 휴대폰 번호와 직분</b>을 받습니다(본인 확인·교적 대조·임명 뒤 연락 — 번호는 임명·취소가 정해진 뒤 담당자가 지울 수 있고, 늦어도 180일이 지나면 저절로 지웁니다). <b>「헌금내역조회동의서」를 내실 때는 휴대폰 번호</b>를 받고 동의하신 시각을 남깁니다(항존직 선거관리위원회 명단에 이름·소속이 있는 분께만 메뉴가 보여요 · 기록 전체(번호 포함)는 선거관리위원회 담당자와 총괄 관리자만 보고, 입력하신 번호가 교적 번호와 같은지와 명단에 있는 분의 앱 계정이 있는지도 봐요 · 선거관리위원회가 정한 분은 앱의 「헌금내역조회동의서 현황」에서 명단에 있는 분의 이름·소속·직분(후보 명단에서, 없으면 교인명부에서)·성별(후보 명단의 구분, 없으면 교인명부에서)·생년(후보 명단에서)과 동의 여부·동의한 날·동의한 곳(앱·종이)만 봐요(번호는 안 보여요) · 번호가 교적과 다르면 선거관리위원회가 연락드릴 수 있어요 · 항존직 선거가 끝나면 지워요). 그 전에 지워 달라고 하시면 선거관리위원회나 교회 사무실에 말씀해 주세요 — 담당자가 명단에서 빼면 기록도 함께 지워져요. <b>「사역 이력 확인」</b>은 로그인하신 교구·목장(교회학교는 부서)·이름으로 교인명부에서 같은 분을 찾아 지난 사역 임명 기록(연도·부서·팀·직책)을 보여 드리고, <b>정정을 신청하실 때만</b> 고르신 것과 설명 글(빠진 사역이면 연도와 부서·팀 글)을 받습니다(담당자가 확인한 뒤 바로잡습니다). 담당자가 신청을 <b>접수하면</b> 그 사역 안내 화면에 <b>이름·직분·교구-목장</b>이 로그인하신 다른 성도님께도 보입니다(함께 섬길 분을 알고 신청하실 수 있도록). 주민등록번호·주소·결제정보는 <b>받지 않습니다</b>.</li>
            <li><b>그 밖에 남는 것</b>: <b>공감</b>·<b>순위 응원</b>을 누른 기록(누른 분의 소속·이름), <b>이벤트 신청</b>(이름·소속, 이벤트에 따라 직분·휴대폰 번호), <b>교육·강좌 신청</b>과 담당자가 체크한 <b>출석·수료 기록</b>(그 강좌 담당자와 총괄 관리자만 봐요), 게시판 <b>이용 규칙</b>에 동의한 날과 <b>🙈 가리기</b>로 가린 분 목록(본인만 봐요), 어느 기능(게시판 포함)을 언제 여셨는지의 <b>열람 기록</b>, 기도문·묵상·이번 주 말씀 같은 것을 보내시려고 보내기 판을 여시거나 카카오톡을 여시거나 공유 창으로 넘기시거나 내려받기·복사하신 날·종류·횟수의 <b>보내기 기록</b>(기능이 쓰이는지 살펴 앱을 고치려고 남겨요 · 받는 분·실제로 보내셨는지·공유 창에서 고르신 앱은 남지 않아요 · 어린이 부서의 어린이는 게시판을 여신 기록과 보내기 기록을 남기지 않아요 — 교사처럼 직분을 적으신 어른은 남아요), 앱을 여실 때 남는 <b>마지막 접속 시각</b>(운영진만 봐요), 「내게 주시는 말씀」 답을 🚩 알리실 때의 <b>AI 답 알림</b>(질문·답·까닭 — 운영진만 봐요, 처리 뒤 <b>90일</b>이면 지워요)이에요. 어린이 부서는 「<b>보호자(부모님)가 함께 확인했어요</b>」에 체크한 날을 남겨요(만 14세 미만은 보호자 동의가 필요해요). 🎤 소리 내어 암송하실 때 소리는 휴대폰·브라우저의 <b>음성 인식</b>(구글·애플)이 글자로 바꾸고, 저희 서버엔 소리가 오지 않아요.</li>
            <li><b>저장·용도</b>: 기록은 교회가 쓰는 클라우드 데이터베이스에 암호화 전송으로 저장되어 <b>본인 진도 관리·복습 예약·도전 순위</b>에 쓰이고, 교구·부서별 합계는 운영 보고 자료로 씁니다. 광고에 쓰거나 팔지 않습니다. 「내게 주시는 말씀」에 물어보신 <b>질문 글은 답을 만드는 AI로 전달</b>됩니다. 「나의 기도노트」에서 <b>「기도문 작성」을 누르시면</b> 적어 둔 기도제목의 분류·제목·메모·감사 메모가 <b>기도문을 만드는 AI(Anthropic)로 전달</b>됩니다(이름·소속은 보내지 않아요). <b>「오늘의 찬양」에서 ▶ 찬양 듣기를 누르시면</b> 그 순간에만 <b>구글(유튜브)</b>에 접속 기록(IP·기기 정보·본 영상 기록)이 남습니다 — 이름·소속·진도는 구글로 가지 않습니다. <b>「이번 주 말씀」을 카카오톡으로 보내기</b>를 누르시면 보내는 말씀 그림이 <b>카카오 서버</b>에 올라가 최대 100일 보관됩니다(그림에는 설교하신 목사님 성함이 들어가고 보내시는 분의 이름·소속 같은 개인정보는 없습니다 · 그 보내기 판을 열 때 카카오에 접속 기록이 남을 수 있습니다). 「오늘의 찬양」은 <b>YouTube API 서비스</b>를 쓰므로, 쓰시면 <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener">YouTube 서비스 약관</a>에 동의하시는 것이 되고, 재생하는 동안 유튜브(구글)가 <b>광고를 보여 줄 수 있고</b> 쿠키 같은 방법으로 기기에 정보를 저장하거나 읽을 수 있습니다(<a href="https://policies.google.com/privacy" target="_blank" rel="noopener">구글 개인정보처리방침</a>).</li>
            <li><b>공개 범위</b>: 도전 순위와 게시판에는 <b>이름과 소속</b>만 표시됩니다(연락처 없음). 순위에는 참여한 분만 표시돼요. <b>나의 기도노트</b>은 적으신 본인만 봐요(운영진은 사용 현황에서 <b>이름·소속</b>과 기도제목 개수·기도한 날 수·기도문을 만들었는지만 보고, 글은 볼 수 없어요). <b>열람 기록</b>과 <b>보내기 기록</b>은 운영진(총괄 관리자·성경암송 담당자)만 이름·소속과 함께 보고, 게시판을 누가 여셨는지는 글쓴 분과 다른 성도님께 보이지 않아요.</li>
            <li><b>2027년 사역신청 현황</b>에서는 신청하신 사역(부서·팀)과 함께 <b>이름과 소속(교구·목장, 교회학교는 부서·학년)</b>이 다른 성도님께도 보입니다. 신청·접수·임명 상태가 모두 보입니다. 연락처는 보이지 않습니다.</li>
            <li><b>이벤트에 신청하시면</b> 이름과 소속이 그 이벤트 명단에서 다른 성도님께 보입니다. 명단은 이벤트가 끝나고 정해진 날까지만 보이고, 그 뒤에는 사라집니다.</li>
            <li><b>신청 없이 암송 기록으로 세는 이벤트도 있습니다</b> — 측정 기간에는 이름·소속을 담당자만 보고, 행사가 끝나면 기준을 채우신 분의 이름·소속을 그 이벤트 명단에 남기고(신청하지 않으셔도), 그 명단(이름·소속)을 게시판이나 앱 첫 화면에 올립니다(몇 주를 채웠는지·인정 사유는 올리지 않습니다).</li>
            <li><b>게시판 신고</b>: 다른 분의 글·답글을 <b>🚩 신고</b>하시면 어느 글인지·고르신 까닭·덧붙인 말과 <b>신고하신 분</b>이 기록되고, <b>운영진만</b> 봅니다(글쓴 분과 다른 성도님께는 누가 신고했는지 알리지 않아요). 운영진이 처리할 때까지 두고, 처리가 끝나면 <b>90일 뒤</b> 저절로 지웁니다.</li>
            <li><b>🔒 메뉴</b>(교회가 권한을 드린 분만): 총괄 관리자가 어느 메뉴를 누구(이름·소속)에게 드릴지 미리 정해 저장해요. 처음 들어오실 때 카카오 확인을 하면 카카오 회원번호를 알아볼 수 없게 바꾼 값과 연결한 때, 확인한 기기 표식(30일)을 저장해요. 회원번호 원문·카카오 토큰·별명은 저장하지 않고, 이름·소속·진도는 카카오로 보내지 않아요. 확인하시면 카카오의 『성경말씀 암송 (고척교회)』 앱에 연결되고, 카카오에는 접속 기록(IP·기기 정보)이 남을 수 있어요. 권한에서 빼 드리거나 계정을 지우면 권한 기록이 지워져요.</li>
            <li><b>새가족 환영카드</b>(교회가 승인한 새가족 담당자만): 새로 등록하신 분과 함께 등록하신 가족 한 분 한 분의 등록카드 내용(이름·성별·생년월일·전화·세례·가족·예배·비고)과 섬김이 이름, 인도자 이름·목장·전화, 교육 상태가 담당자에게 보이고, 담당자는 그 번호로 전화·문자를 할 수 있어요(사진은 제외). 담당자가 카드를 보내면 이름이 든 그림이 담당자가 고른 카카오톡이나 문자로 전해지고, 「보냄」으로 표시한 분의 이름과 때를 남겨요. 섬김이는 담당자가 명단에서 골라 배정하거나 바꿀 수 있고, 배정하거나 바꾼 분의 이름과 때도 남아요.</li>
            <li><b>새가족 카드</b>(같은 담당자만 쓰는 메뉴): 종이 「새가족 등록카드」를 옮겨 적고, 최근 1년 안의 카드를 열어 고칠 수 있어요. 담당자에게 카드에 적힌 <b>등록일·예배, 본인과 가족의 이름·관계·성별·생년월일·전화·세례·수료 대상, 주소, 차량번호, 인도자 이름·목장·전화, 비고</b>가 보이고 저장돼요. 카드를 새로 넣거나 고친 분의 이름과 때가 남아요. 앱에서는 카드를 지울 수 없고 사진은 보이지 않아요. 담당 섬김이 이름과 교육 상태도 함께 보이지만 여기서 바꾸지는 않아요.</li>
            <li><b>새가족 교육현황</b>(교회가 승인한 새가족 담당자만): 최근 1년 안에 등록하신 분과 가족의 <b>등록카드 내용</b>(이름·관계·성별·생년월일·전화·세례·가족·예배·비고·등록일 — 주소·교역자·차량은 제외)과 섬김이 이름, 인도자 이름·목장·전화가 담당자에게 보이고(사진은 제외), 담당자는 그 번호로 전화·문자를 할 수 있어요. 담당자가 <b>교육 상태</b>(교육전·교육중·통합교육·교육중단·대상아님 — 대상아님은 수료 대상에서 빠져요)를 고르면 그 날짜와 마지막으로 바꾼 분의 이름이 저장돼요. 수료완료는 교회 어드민에서만 처리해요. 담당자는 등록카드의 <b>생년월일·세례·인도자·비고</b>를 고칠 수도 있고, 고친 분의 이름과 때가 저장돼요.</li>
            <li><b>새가족 등록식</b>(같은 담당자만 쓰는 메뉴): 지금 「통합교육」 상태인 분의 <b>이름·등록일·담당 섬김이·인도자·대표 이름</b>이 보이고, 담당자는 이름을 넣은 안내 카드(통합교육 · 환영식)를 카톡·문자로 보낼 수 있어요. 보낸 표시를 하면 <b>카드 종류·날짜·보낸 분의 이름</b>이 저장돼요. 카드에 적는 날짜·장소·메시지는 저장하지 않아요.</li>
            <li><b>카톡으로 묵상 받기</b>(켜신 분만): 카카오 회원번호·메시지를 보내는 권한 토큰(암호화해 보관)·연결한 때·보낸 날·끊긴 때와 그 까닭을 저장해요 — 카카오 연결 정보로 교회가 저장하는 것은 이 다섯(과 그것을 처리한 시각 · 어린이 부서는 켤 때 받은 보호자 확인 시각)뿐이에요. 카카오 회원번호는 한 카카오 계정이 두 이름으로 받지 않게 맞대 보는 데만 쓰여요. 카카오가 별명 등을 함께 보내 주더라도 저장하지 않고 바로 버려요. 묵상이 준비된 날 새벽 그날의 묵상 카드를 <b>카카오</b>를 거쳐 카카오톡 「나와의 채팅」으로 보내요(이름·소속은 넣지 않아요 · 카카오의 『성경말씀 암송 (고척교회)』 앱에 연결돼요). 연결하신 그때 확인 메시지 한 통(늘 같은 글)도 같은 곳으로 보내요. 끄기는 ⚙️ 설정에서 — 교회 서버의 연결 정보가 바로 지워져요. 설정에 「💬 카톡으로 묵상 받기」 칸이 보이지 않으면 게시판·이메일·교회 사무실(아래 「변경·삭제」의 개인정보 안내에 적힌 연락처)로 「카톡 묵상만 꺼 주세요」라고 말씀해 주세요 — 다른 기록은 지우지 않아요. 카카오톡 설정 &gt; 카카오계정 &gt; 연결된 서비스 관리 &gt; 『성경말씀 암송 (고척교회)』에서 『카카오톡 메시지 전송』 동의를 거두시면(그 목록에서 앱이 통째로 빠져요) 교회 서버는 더 보내지 못하고, 남은 연결 정보는 61일 안에 저절로 지워져요. 이미 보낸 메시지는 카톡에 남고 교회가 지울 수 없어요. ⚙️ 설정에서 연결 판을 여실 때 카카오 기능을 불러오느라 카카오에 접속 기록(IP·기기 정보)이 남을 수 있어요(켜지 않고 닫으셔도) — 이름·소속·진도는 카카오로 가지 않아요.</li>
            <li><b>변경·삭제</b>: 이름·소속은 <b>⚙️ 설정 → 로그인 정보변경</b>에서 언제든 수정할 수 있어요. 기록을 지우고 싶으시면 <a href="privacy/" target="_blank" rel="noopener">개인정보 안내</a>의 방법으로 알려 주세요(게시판·이메일·로비).</li>
          </ul>
        </section>

        <button class="help-go" id="help-go">← 사용 설명서로</button>
      </div>
    </div>`;
  manualHomeFab(appEl);
  document.getElementById("help-close").addEventListener("click", onClose);
  document.getElementById("help-go").addEventListener("click", onClose);
  window.scrollTo(0, 0);   // 설명서 목차 아래쪽에서 들어오므로 — 안 하면 중간부터 열린다
  applyHelpA(appEl, "help");   // 도움말 묶음 A안(HELP_LAYOUT)
}

// ============================================================
// 매일 말씀 암송 도전(챌린지) + 순위
// ============================================================
let challengeSession = []; // 이번 세션에 이미 나온 구절 no (중복 회피)

// 오늘 도전 완료 수 (이 기기, 새로고침에도 유지)
function challengeCountKey() {
  const d = new Date();
  const z = (n) => String(n).padStart(2, "0");
  return "challenge-count-" + d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate());
}
function todayChallengeCount() {
  try { return parseInt(localStorage.getItem(challengeCountKey()) || "0", 10) || 0; }
  catch (e) { return 0; }
}
function bumpTodayChallenge() {
  const k = challengeCountKey();
  let n = 0;
  try { n = parseInt(localStorage.getItem(k) || "0", 10) || 0; } catch {}
  n++;
  try { localStorage.setItem(k, String(n)); } catch {}
  return n;
}

// 랜덤 구절 배정(세션 내 중복 회피, 모두 소진 시 리셋) → 도전 시작
function startChallenge() {
  if (!verses.length) return;
  // 어려운 차례에는 '이미 3단계까지 마친 구절'에서 고른다. 아직 익히는 중인 구절에
  // 글자 수까지 감추면 도전이 아니라 벽이 된다. 마친 구절이 없으면 그냥 보통 도전이다.
  const ready = isHardTurn() ? hardPool() : [];
  const hard = ready.length > 0;
  const from = hard ? ready : verses;
  let pool = from.filter((v) => !challengeSession.includes(v.no));
  if (!pool.length) { challengeSession = []; pool = from.slice(); }
  const pick = pool[Math.floor(Math.random() * pool.length)];
  challengeSession.push(pick.no);
  challengeEased = false;
  renderChallenge(pick, hard);
}

// 어려운 도전을 '이번만' 접었는지. startChallenge에서만 내린다 —
// renderChallenge는 3분요약을 닫을 때도 다시 그려서, 거기서 내리면 접은 것이 풀린다.
let challengeEased = false;

// 도전에서 '도움'을 받았는지 — 💡 힌트 또는 🧠 기억법을 한 번이라도 열었는지.
//   힌트를 보고 맞힌 구절은 아직 덜 익은 것이라, 완료 뒤 그 구절 암송 화면으로 이어 준다.
//   💡 풀이는 뜻을 이해하는 것이지 답을 얻는 게 아니라 도움으로 세지 않는다.
let challengeUsedHelp = false;

// "구절" 밑줄(빈칸 폭)을 em 배율로 어림하는 방식은 한글·숫자·콜론이 섞이면 늘 어딘가
// 어긋났다("밑줄이 그래도 길어요") — 그래서 어림을 관두고 캔버스로 그 폰트의 실제
// 글자 폭을 정확히 재서 폭을 맞춘다.
// ⚠️ 처음엔 좁은 화면을 감안해 시작 크기 자체를 16px로 낮췄더니, "막 11:3"처럼 짧은
// 참조까지 본문보다 작게 나와 "폰트가 너무 작다"는 지적을 받았다(2026-08-31) — **짧은
// 참조는 줄일 이유가 없다.** 이제 본문과 같은 크기(19px 안팎, 글씨 크게 설정이면
// 23·27px)로 시작하고, 실제로 "← 뒤로"와 한 줄에 안 들어갈 때만(책 이름이 길어
// 참조 자체가 긴 경우) 렌더 직후 실측해 그때만 줄인다.
function fitRefBadgeOneLine() {
  const badge = document.querySelector(".test-stage.ref-badge");
  const backBtn = document.getElementById("ch-exit");
  const input = document.querySelector(".ref-input");
  if (!badge || !backBtn || !input) return;
  const text = input.dataset.answer || input.placeholder || "";
  const canvas = fitRefBadgeOneLine._canvas || (fitRefBadgeOneLine._canvas = document.createElement("canvas"));
  const ctx = canvas.getContext("2d");
  const cs = getComputedStyle(input);
  const startSize = parseFloat(cs.fontSize) || 19; // 폭 바꾸기 전에 원래(본문과 같은) 크기를 먼저 붙잡아 둔다
  const fontWeight = cs.fontWeight, fontFamily = cs.fontFamily;
  const measure = (px) => {
    ctx.font = `${fontWeight} ${px}px ${fontFamily}`;
    return ctx.measureText(text).width;
  };
  const applySize = (px) => {
    input.style.fontSize = px + "px";
    input.style.width = Math.ceil(measure(px) + 10) + "px"; // 커서 여유 10px만
  };
  let size = startSize;
  applySize(size);
  const sameLine = () => Math.abs(badge.getBoundingClientRect().top - backBtn.getBoundingClientRect().top) < 4;
  const minSize = 12;
  let guard = 0;
  while (!sameLine() && size > minSize && guard < 8) {
    size -= 1;
    applySize(size);
    guard++;
  }
}

// 도전 화면 — 3단계(전체 빈칸) 고정 + 힌트 버튼 + 음성
function renderChallenge(verse, hard) {
  challengeUsedHelp = false;   // 구절이 바뀌면 새로 센다
  relearnBackToChallenge = false;
  const appEl = document.getElementById("app");
  const en = isEnMode(verse);
  // "구절 먼저 쓰기"가 켜져 있으면 구절(예 "시 116:1")도 같은 빈칸·카드 방식으로 본문
  // 바로 위에 붙인다 — 화면을 둘로 나누지 않고 한 번에 채운다(2026-08-31 사용자 요청:
  // "두 번 하는 게 아니라 하나로"). ⚠️ 처음엔 "빈칸이니 정답(.test-ref-sticky)을 가려야
  // 한다"고 지레짐작해 배너를 숨겼는데, 사용자의 원래 취지는 "안 보고 맞히기"가 아니라
  // "보이는 걸 그대로 써서 손으로 익히기"였다(맨 처음 요청에 "물론 보이지만" 이라고
  // 이미 적혀 있었다) — 배너를 숨겼더니 "위에 보이던 구절이 없어졌다"는 지적을 받고
  // 되돌림. **.test-ref-sticky는 이제 refFirst 여부와 무관하게 항상 보인다.**
  // 구절은 "수 1:8"(refShort, refFull이 아니다 — "장"·"절" 조사까지 안 틀리고 쓸 필요는
  // 없다) 표기 그대로 한 칸에 통째로 쓴다(2026-08-31 사용자 요청 — 여러 칸으로 나눴다가
  // 도로 한 칸으로).
  const refFirst = isChallengeRefFirst();
  const refTokens = refFirst ? [verseRefShort(verse)] : [];
  const refWordsHtml = refTokens
    .map((word) => {
      // 구절 글자를 본문보다 크게 키웠더니(24px) "너무 크다"·"구절 줄이 뒤로 버튼과
      // 나뉘어 2줄로 보인다"는 지적을 받고 되돌림(2026-08-31) — 이제 본문 빈칸과 같은
      // 크기를 쓴다. 폭 계산은 본문 빈칸(len+1em, 한글 낱말 전제)을 그대로 못 쓴다 —
      // "벧전 4:16"처럼 한글+숫자+콜론이 섞이면 숫자·콜론·공백은 한 글자(1em)보다
      // 훨씬 좁아서, 그 배율대로 재면 실제 글자보다 밑줄이 한참 길게 남는다
      // ("밑줄이 너무 길어요" 지적) — 한글은 1.05em, 나머지(숫자·콜론·공백)는
      // 0.62em으로 따로 센다.
      const chars = Array.from(word);
      const wideCount = chars.filter((c) => /[가-힣]/.test(c)).length;
      const narrowCount = chars.length - wideCount;
      const style = `width:${(wideCount * 1.05 + narrowCount * 0.62 + 1.2).toFixed(2)}em`;
      // 위 배너는 "시편 119편 105절"(refFull)인데 이 빈칸은 "시 119:105"(refShort)라
      // 어떻게 줄여 써야 하는지 알 길이 없었다("구절은 어떻게 입력해야 하나요?" 지적,
      // 2026-08-31) — placeholder로 정답 표기 형식을 옅게 미리 보여준다(포기 취지가
      // 애초에 "보고 그대로 쓰기"였으니 형식을 알려주는 건 어긋나지 않는다).
      return `<input class="word-input ref-input" data-answer="${word}" placeholder="${word}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" style="${style}" />`;
    })
    .join(" ");
  const tokens = verseText(verse).trim().split(/\s+/);

  const wordsHtml = tokens
    .map((word) => {
      // 어려운 도전은 모든 칸이 같은 폭이다. 긴 단어는 칸을 넘어가지만 채점은 값으로 하니
      // 지장이 없다 — 넘어가는 그 답답함이 곧 난도다.
      // 어려운 도전은 '암송 화면과 같은 모양'에서 밑줄만 지운다.
      // 칸 너비를 통일해 봤더니 큰 글씨에서 한 줄에 한 칸씩만 들어가
      // 보이지 않는 칸들이 커다란 여백만 남겼다 — 너비는 건드리지 않는다.
      const style = en ? `width:${Array.from(word).length + 2}ch` : `width:${Array.from(word).length + 1}em`;
      return `<input class="word-input${hard ? " hard-blank" : ""}" data-answer="${word}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" style="${style}" />`;
    })
    .join(" ");
  const heartHtml = heartCheckHtml(verse);
  const sermonConnect = sermonConnectHtml(verse);

  appEl.innerHTML = `
    <div class="test-screen">
      <div class="test-card with-ref-banner">
        <div class="test-ref-sticky">${verseRefFull(verse)}</div>
        <div class="btn-row" style="flex-wrap:wrap;">
          <button class="answer-btn" id="hint-btn">💡 힌트</button>
          <button class="answer-btn" id="ch-shuffle">🔀 다른말씀</button>
          <button class="voice-btn" id="voice-toggle">🎤 암송</button>
          <button class="answer-btn mode-btn" id="ch-mode-toggle">${isCardMode() ? "⌨️ 쓰기" : "👆 카드"}</button>
        </div>
        <div class="test-top">
          <div class="test-head">
            <div class="test-stage challenge-badge${hard ? " hard-badge" : ""}${refFirst ? " ref-badge" : ""}">${
              refFirst
                ? `<span class="ref-label">구절</span>${refWordsHtml}`
                : (hard ? "🔥🔥 어려운 도전" : "🔥 도전")
            }</div>
          </div>
          <button class="back-btn" id="ch-exit">← 뒤로</button>
        </div>
        ${hard && !refFirst ? `<div class="ch-hard-note">
          <span><b>밑줄이 없어요</b></span>
          <button class="ch-ease" id="ch-ease">그냥 할래요</button>
        </div>` : ""}
        <div class="test-sentence">${wordsHtml}</div>
        <div id="card-tray" class="card-tray"></div>
        <div class="challenge-remain" id="ch-remain"></div>
        <div id="result-area"></div>
        <div id="help-slot" class="help-slot"></div>
        ${heartHtml}
        <div id="voice-panel" class="voice-panel" hidden>
          <div class="voice-status" id="voice-status">🎙️ 듣고 있어요… <b>‘암송 종료’</b>를 누를 때까지 계속 들어요</div>
          <div class="voice-live" id="voice-live"></div>
        </div>
        <div id="voice-result" class="voice-result"></div>
        ${sermonConnect}
        ${nivAttributionHtml(verse)}
      </div>
    </div>`;

  initStickyRef();
  scrollPastBtnRow();
  if (refFirst) fitRefBadgeOneLine();
  document.getElementById("ch-exit").addEventListener("click", () => { stopSpeaking(); renderSummary(); });
  document.getElementById("ch-shuffle").addEventListener("click", () => { stopSpeaking(); startChallenge(); });
  // 도전도 카드로 할 수 있어야 한다. 없으면 카드로 암송하시던 분이 도전 단추를 누르는 순간
  // 타자만 되는 화면 앞에 서게 된다 — 없애려던 벽 앞에 데려다 놓는 셈이다.
  document.getElementById("ch-mode-toggle").addEventListener("click", () => {
    stopSpeaking();
    setCardMode(!isCardMode());
    renderChallenge(verse, hard);
  });
  // 빠져나갈 길 — 이 앱은 어르신이 많고, 못 빠져나가는 어려움은 앱을 닫게 만든다.
  // 접어도 카운터는 올라가지 않아 다음 도전에 다시 온다(없애는 게 아니라 미루는 것).
  const easeBtn = document.getElementById("ch-ease");
  if (easeBtn) easeBtn.addEventListener("click", () => {
    stopSpeaking();
    challengeEased = true;
    renderChallenge(verse, false);
  });
  fillVerseHelp(verse, { forChallenge: true });
  fillSermonSummaryBtn(verse, null, () => renderChallenge(verse, hard));
  setupHeartCheck(verse);
  setupHint();
  setupChallengeTyping(verse, (mode) => challengeComplete(verse, cardUsed ? "card" : mode));
  setupVoice(verse, 3, () => challengeComplete(verse, "voice"));
  applyChallengeA(verse, hard);   // 🧪 말씀 도전 A안 — 미리보기 A 를 고른 기기만(MEMO_KEY)
  // ⚠️ 예전엔 여기서 "구절" 칸을 화면 렌더 250ms 뒤 무조건 scrollIntoView(block:"start")로
  // 맨 위까지 붙였다(2026-08-31 — 위쪽 고정 배너에 가려 안 보이던 문제 때문). 그런데 이
  // 타이머는 사용자가 그새 뭘 했는지 모른다 — 빠르게 타이핑해 이미 다음 칸으로 넘어간
  // 뒤에도 뒤늦게 발동해 화면을 도로 맨 위로 끌어올렸다("첫 단어 넣고 다음 칸 가면
  // 처음으로 스크롤됨" 제보, 2026-09-18). setupChallengeTyping이 모든 입력칸에
  // focus 리스너(scrollIntoCenter)를 붙였으므로 — .ref-input이 처음 포커스될 때도
  // 이미 같은 일을 하고 있다 — 이 중복되고 성급한 타이머는 없앤다.
}

// ------------------------------------------------------------
// 복습 화면 — 오늘 복습 대상 구절을 순서대로 3단계(전체 빈칸)로 다시 암송
// ------------------------------------------------------------
// ⚠️ 쉴만한 물가(시편)는 복습 대상이 아니다(성도님 결정 2026-09-13) — dueReviewNos()가
//    애초에 시편 번호를 걸러내므로 여기서는 일반 verses만 신경 쓰면 된다.
// keepMode === true 면 카드 상태를 그대로 이어받는다 — 완료 화면의 「더 하기」 전용.
// ⚠️ **`!== true` 여야 한다.** 첫 화면 단추는 `addEventListener("click", startReview)` 로
//    직통 등록돼 있어(아래 renderSummary) **MouseEvent 가 1번 인자로 들어온다.**
//    `if (!keepMode)` 로 쓰면 Event 가 truthy 라 홈에서 들어올 때도 리셋이 안 된다.
async function startReview(keepMode) {
  try {
    // 복습에 들어올 때 **한 번만** 설정값으로 되돌린다 — 도전에서 켠 카드가 복습
    // 첫 구절까지 따라오지 않게. reviewNext 로 다음 구절로 넘어갈 때는 여기를 다시
    // 거치지 않으므로, 세션 안에서 👆로 바꾼 것은 남은 구절에 그대로 이어진다(의도된
    // 동작이다 — 복습은 한 번에 세 구절을 도는 화면이라 구절마다 꺼지면 매번 다시
    // 눌러야 한다).
    // ⚠️ 그래서 **「더 하기」는 리셋하지 않는다**(keepMode). 자판이 벽이라 카드를 켜고
    //    복습하시는 분이 이 기능의 표적인데, 세 구절마다 👆를 다시 누르게 하면 안 된다.
    // ⚠️ renderReview 가 아니라 **여기**여야 한다. 토글이 renderReview 를 다시 그리는
    //    방식이라, 리셋을 renderReview 안에 두면 👆를 누르는 순간 설정값으로 되돌아가
    //    「눌러도 안 바뀐다」가 된다.
    // ⚠️ 암송(startTest)·시편(renderPsalmReview 안의 리셋)은 구절마다 꺼진다 — 여기와
    //    다른 규칙이다. 복습은 일부러 세션 단위로 다르게 간다. 혼동하지 말 것.
    if (keepMode !== true) setCardMode(isCardStart());
    const dueNos = dueReviewNos();
    // ⚠️ verses.filter 로 만들면 순서가 verses 배열 순(서버 order("no") = 구절 번호순)으로
    //    덮여 dueReviewNos 가 정한 「오래 밀린 순」이 통째로 버려진다. dueNos 를 축으로 만든다.
    const queue = dueNos.map((no) => verses.find((v) => v.no === no)).filter(Boolean);
    if (!queue.length) {
      // ⚠️ 지금 있는 구절 목록으로 찾지 못한 복습 예정은 지운다 — 안 그러면 다음에도
      //    똑같이 「복습 N구절」이 뜨고 단추는 계속 아무 일도 안 한다(성도님 제보
      //    2026-09-13 — 눌러도 화면이 그대로였다). 구절이 없어진 것뿐이니 조용히
      //    지우고 숫자를 맞춘다 — 굳이 알릴 일은 아니다.
      const r = loadReview();
      let changed = false;
      for (const no of dueNos) { if (r[no]) { delete r[no]; changed = true; } }
      if (changed) saveReviewData(r);
      renderSummary();
      return;
    }
    renderReview(queue, 0);
  } catch (e) {
    // ⚠️ 여기서 문제가 나면 화면이 그대로 멈춰 「눌러도 안 넘어간다」로 보인다 —
    //    조용히 실패하지 말고 알려 드리고 첫 화면으로 돌려보낸다.
    appAlert("복습 화면을 열지 못했어요. 잠시 뒤 다시 눌러 주세요.");
    renderSummary();
  }
}

function renderReview(queue, idx) {
  const verse = queue[idx];
  // 시편 액자 구절은 액자로 복습한다 — 외울 때와 같은 그림이어야 기억의 고리가 이어진다
  if (isPsalmNo(verse.no)) return renderPsalmReview(queue, idx);
  const appEl = document.getElementById("app");
  const en = isEnMode(verse);
  const tokens = verseText(verse).trim().split(/\s+/);
  const wordsHtml = tokens
    .map((word) => {
      const style = en ? `width:${Array.from(word).length + 2}ch` : `width:${Array.from(word).length + 1}em`;
      return `<input class="word-input" data-answer="${word}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" style="${style}" />`;
    })
    .join(" ");
  const answerHtml = tokens.map((word) => `<strong class="ans-word">${word}</strong>`).join(" ");
  const heartHtml = heartCheckHtml(verse);
  const sermonConnect = sermonConnectHtml(verse);

  appEl.innerHTML = `
    <div class="test-screen">
      <div class="test-card with-ref-banner">
        <div class="test-ref-sticky">${verseRefFull(verse)}</div>
        <div class="btn-row">
          <button class="answer-btn" id="show-answer-btn">보기</button>
          <button class="answer-btn" id="listen-answer-btn" aria-label="정답 음성으로 듣기">🔊 듣기</button>
          <button class="voice-btn" id="voice-toggle">🎤 암송</button>
          <button class="answer-btn mode-btn" id="rv-mode-toggle">${isCardMode() ? "⌨️ 쓰기" : "👆 카드"}</button>
        </div>
        <div class="test-top">
          <div class="test-head">
            <div class="test-stage review-badge">📖 복습</div>
          </div>
          <button class="back-btn" id="rv-exit">← 뒤로</button>
        </div>
        <div class="challenge-hint-line">복습 ${idx + 1} / ${queue.length} · 다시 외워볼까요?</div>
        <div class="test-sentence">${wordsHtml}</div>
        <div id="card-tray" class="card-tray"></div>
        <div class="challenge-remain" id="ch-remain"></div>
        <div id="result-area"></div>
        <div id="answer-panel" class="answer-panel" hidden>
          <div class="answer-title">정답</div>
          <div class="answer-text">${answerHtml}</div>
          <button class="back-to-test-btn" id="back-to-test-btn">돌아가서 계속하기</button>
        </div>
        <div id="help-slot" class="help-slot"></div>
        ${heartHtml}
        <div id="voice-panel" class="voice-panel" hidden>
          <div class="voice-status" id="voice-status">🎙️ 듣고 있어요… <b>‘암송 종료’</b>를 누를 때까지 계속 들어요</div>
          <div class="voice-live" id="voice-live"></div>
        </div>
        <div id="voice-result" class="voice-result"></div>
        ${sermonConnect}
        ${nivAttributionHtml(verse)}
      </div>
    </div>`;

  initStickyRef();
  scrollPastBtnRow();
  document.getElementById("rv-exit").addEventListener("click", () => { stopSpeaking(); renderSummary(); });
  // 복습도 카드로 할 수 있어야 한다. 2026-09-23 실측 — 암송은 카드 59.6%,
  // 도전은 77.5%인데 복습은 자판 99.9%였다. 카드로 외우시던 분이 복습에 오면
  // 갑자기 자판만 있는 화면을 만나던 자리다.
  document.getElementById("rv-mode-toggle").addEventListener("click", () => {
    stopSpeaking();
    setCardMode(!isCardMode());
    renderReview(queue, idx);
  });
  fillVerseHelp(verse);
  fillSermonSummaryBtn(verse, null, () => renderReview(queue, idx));
  setupHeartCheck(verse);
  setupAnswerToggle();
  // 정답 듣기(TTS)
  const listenBtn = document.getElementById("listen-answer-btn");
  if (listenBtn) {
    listenBtn.addEventListener("click", () => {
      if (window.speechSynthesis && window.speechSynthesis.speaking) {
        stopSpeaking();
        listenBtn.textContent = "🔊 듣기";
        return;
      }
      listenBtn.textContent = "⏹ 정지";
      speakText(`${verseRefFull(verse)}. ${verseText(verse)}`, () => { listenBtn.textContent = "🔊 듣기"; }, 1, verseTtsLang(verse));
    });
  }
  const onDone = (mode) => {
    // 복습은 `review-` 를 붙여 남긴다 (2026-09-02).
    // ⚠️ 전에는 도전과 똑같이 `typing` 으로 남겼다. 그래서 「도전까지 가셨는가」를
    //    데이터로 가릴 수 없었다 — typing 48명 안에 복습만 하신 분이 섞여 있었고,
    //    도전 전환율이 부풀려 보였다(review-typing 은 1건뿐이라 더 눈에 안 띄었다).
    // ⚠️ **보이는 숫자는 하나도 안 바뀐다** — 순위·통계는 모두 `%typing%`·
    //    `includes("typing")` 으로 세므로 `review-typing` 도 그대로 들어간다.
    //    「복습도 도전 순위에 함께 센다」는 본래 뜻은 그대로다.
    postChallenge(verse, reviewLogMode(mode));
    advanceReview(verse.no);
    reviewNext(queue, idx);
  };
  setupChallengeTyping(verse, onDone);
  setupVoice(verse, 3, onDone);
  applyReviewA(queue, idx);   // 복습 A안(MEMO_LAYOUT)
}

function reviewNext(queue, idx) {
  stopSpeaking();
  if (idx + 1 < queue.length) renderReview(queue, idx + 1);
  else renderReviewDone(queue.length);
}

function renderReviewDone(count) {
  const appEl = document.getElementById("app");
  // 다음 묶음이 남아 있나 — 방금 마친 구절들은 advanceReview 가 기한을 미뤘으므로
  // 여기서 다시 물으면 「아직 기한 지난 것이 남았나」가 그대로 나온다(최대 REVIEW_BATCH).
  const more = dueReviewNos().length;
  appEl.innerHTML = `
    <div class="summary-screen">
      <div class="summary-card cd-card">
        <div class="cd-emoji">🎉</div>
        <div class="cd-title">복습 완료!</div>
        <div class="cd-sub">복습 ${count}구절을 마쳤어요. 잘하셨어요! 🙌</div>
        <div class="cd-count">${more ? `말씀 ${more}구절이 더 기다리고 있어요.` : "다음 복습은 자동으로 안내됩니다."}</div>
        ${more ? `<button class="summary-go review-cta" id="rv-more">🔁 ${more}구절 더 하기</button>` : ""}
        <button class="${more ? "summary-change" : "summary-go"}" id="rv-home">기록 화면으로</button>
      </div>
    </div>`;
  // keepMode=true — 카드로 복습하시던 분이 「더 하기」에서 자판으로 되돌아가지 않게.
  if (more) document.getElementById("rv-more").addEventListener("click", () => startReview(true));
  document.getElementById("rv-home").addEventListener("click", renderSummary);
}

// 힌트: 현재(포커스된) 빈칸의 앞 글자를 한 글자씩 열어준다.
function setupHint() {
  const btn = document.getElementById("hint-btn");
  if (!btn) return;
  btn.addEventListener("click", () => {
    challengeUsedHelp = true;
    const inputs = Array.from(document.querySelectorAll(".word-input:not([disabled])"));
    if (!inputs.length) return;
    const target = inputs.includes(document.activeElement) ? document.activeElement : inputs[0];
    const ans = Array.from(target.dataset.answer);
    const maxReveal = Math.max(1, ans.length - 1); // 전체는 안 보여줌(마지막 글자는 직접 입력)
    const cur = target.placeholder ? Array.from(target.placeholder).length : 0;
    target.placeholder = ans.slice(0, Math.min(cur + 1, maxReveal)).join("");
    target.focus();
  });
}

// 타이핑 채점 — 전부 맞히면 onComplete 호출 (도전/복습 공용)
let cardUsed = false;   // 이번 도전을 카드로 풀었는지 — 도전 화면에서만 본다
function setupChallengeTyping(verse, onComplete) {
  cardUsed = false;
  const inputs = Array.from(document.querySelectorAll(".word-input"));
  const remainEl = document.getElementById("ch-remain");
  const en = isEnMode(verse); // 영어 모드면 대소문자·문장부호 차이는 관용 처리
  let done = false;
  function updateRemain() {
    const left = inputs.filter((i) => !i.classList.contains("correct")).length;
    if (remainEl) {
      remainEl.textContent = left > 0 ? `남은 빈칸 ${left}개` : "모두 맞혔어요! 🎉";
      remainEl.classList.toggle("clear", left === 0);
    }
    return left;
  }
  // 구절 빈칸(예 "삿 8:23")은 콜론이 자판을 바꿔야 나오는 기기가 많아 치기 번거롭다 —
  // 콜론 대신 띄어쓰기를 넣어도 같은 것으로 본다(2026-08-31 사용자 요청: "':' 는 ':' 또는 ' '").
  const refNorm = (s) => String(s || "").replace(/[: ]+/g, " ").trim();
  // 암송 화면(setupAutoCheck)의 norm 과 같은 것 — 모바일 자판(3벌식·아이폰 등)이 한글을
  // NFD(자모 분리형)로 줄 수 있어, NFC 로 맞춘 뒤 견줘야 정답이 정답으로 잡힌다.
  // ⚠️ 2026-09-20 이벤트 화면에서 이것이 빠져 「정답을 쳐도 지워진다」가 났다 — 여기도 같은 자리다.
  const norm = (t) => String(t || "").trim().normalize("NFC");
  // 암송 화면(setupAutoCheck)의 isComposingJamo와 같은 것. 아이폰 사파리는 compositionstart/
  // compositionend·isComposing 이벤트가 양쪽으로 다 불안정하다 — 조합 중인데 안 잡혀서
  // 오답으로 지워지기도 하고(2026-09-18, "항ㅅ"이 찍혔다 사라지는 실기기 영상으로 확인),
  // 반대로 조합이 끝났는데도 isComposing이 계속 true로 남아 오답 판정이 영영 안 걸리기도
  // 한다(성도님 제보: "틀려도 클리어가 안 되고 계속 입력됨"). 그래서 이벤트를 아예 믿지 않고,
  // 남은 낱자모(호환 자모 ㄱ~ㆎ·U+1100대 자모)가 값에 있는지 **내용 자체**로만 판단한다.
  const isComposingJamo = (s) => /[ㄱ-ㆎᄀ-ᇿ]/.test(String(s || ""));
  // 회귀 시험: python tests/event-input.py — 이 화면과 이벤트 화면의 판정이 같은지 본다.
  // 암송 화면(setupAutoCheck)의 scrollIntoCenter와 같은 것(거기도 지역 함수라 그대로
  // 옮겨 둔다). ⚠️ visualViewport.height를 손으로 읽어 계산하던 방식은, 키보드가 이미
  // 떠 있는 채로 다음 칸에 포커스가 넘어갈 때 아이폰 사파리에서 못 미더워서 탭 바까지
  // 다시 보일 만큼 크게 위로 튀는 문제가 있었다(실기기 영상으로 확인, 2026-09-18).
  // block:"nearest"는 이미 보이면 그대로 두고 안 보일 때만 필요한 만큼만 옮긴다 —
  // 키보드 높이 계산을 브라우저에 맡기므로 이 문제에서 자유롭다.
  function scrollIntoCenter(input) {
    setTimeout(() => {
      input.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }, 250);
  }
  function checkAccept(input, idx) {
    if (input.disabled) return false;
    const val = input.value.trim();
    const answer = input.dataset.answer;
    const isRef = input.classList.contains("ref-input");
    const match = en ? easyEnNorm(val) === easyEnNorm(answer)
      : isRef ? refNorm(norm(val)) === refNorm(norm(answer))
      : norm(val) === norm(answer);
    if (!match) return false;
    input.value = answer;
    input.classList.add("correct");
    input.classList.remove("wrong");
    input.disabled = true;
    const left = updateRemain();
    // 남은 빈칸이 0이면 완료 (입력 순서와 무관하게 확실히 판정)
    if (left === 0 && !done) { done = true; onComplete("typing"); return true; }
    const next = inputs.slice(idx + 1).find((inp) => !inp.disabled) || inputs.find((inp) => !inp.disabled);
    // preventScroll로 아이폰 WebKit의 자동 스크롤(탭 바까지 다시 보일 만큼 크게 튐,
    // 2026-09-18 실기기 확인)을 끈다 — setupAutoCheck의 accept()와 같은 이유.
    if (next) next.focus({ preventScroll: true });
    return true;
  }
  inputs.forEach((input, idx) => {
    let timer = null;
    let timer2 = null;
    // ⚠️ 이미 맞혀서 잠긴(disabled) 칸에 같은 키 입력의 뒤따르는 이벤트(예: input 다음의
    // keyup)가 또 들어올 수 있다. checkAccept는 disabled면 false를 돌려주는데, 그걸
    // "오답"으로 잘못 읽으면 방금 맞힌 칸을 도로 지워버린다("첫 단어가 맞아도 클리어
    // 된다" 제보, 2026-09-18) — 여기서 먼저 걸러야 한다.
    // force=true면 "조합 중" 검사를 건너뛴다 — 자음만(ㄱㄴㄷ) 또는 모음만(ㅏㅓㅗ)으로
    // 이루어진 값은 isComposingJamo가 절대 "조합 끝"으로 안 봐서 영영 안 지워졌다
    // (안드로이드 크롬 실기기 제보, 2026-09-18). 충분히 오래(아래 두 번째 타이머) 새
    // 입력이 없으면 그때는 그 값을 최종으로 보고 강제로 판정한다.
    function tryWrong(force) {
      if (input.disabled) return;
      if (checkAccept(input, idx)) return;
      const val = input.value.trim();
      if (!force && isComposingJamo(val)) return; // 아직 조합 중
      const answer = input.dataset.answer;
      // setupAutoCheck와 같이 '넘을 때'(>)만 오답으로 본다 — 정답과 글자 수가 같은
      // 중간 상태(예: 받침만 다른 마지막 음절)까지 성급하게 지우지 않기 위함이다.
      if (val && Array.from(norm(val)).length > Array.from(norm(answer)).length) {
        input.classList.add("wrong");
        input.classList.remove("correct");
        setTimeout(() => { input.blur(); input.value = ""; input.classList.remove("wrong"); input.focus({ preventScroll: true }); }, 400);
      }
    }
    // 즉시 한 번, 300ms 뒤 한 번 더(마지막 글자의 input/keyup 이벤트가 씹히는 경우 대비),
    // 1200ms 뒤엔 조합 중 검사까지 무시하고 한 번 더(자음·모음만 남아 영영 "조합 중"으로
    // 보이는 값 대비) — 세 겹으로 검사한다. 다 disabled·정상 판정이면 아무 일도 안 하므로
    // 여러 번 돌아도 안전하다.
    function onChange() {
      if (input.disabled || input.classList.contains("wrong")) return; // 지워지는 0.4초 동안은 건너뜀
      clearTimeout(timer);
      clearTimeout(timer2);
      tryWrong(false);
      timer = setTimeout(() => tryWrong(false), 300);
      timer2 = setTimeout(() => tryWrong(true), 1200);
    }
    input.addEventListener("compositionend", onChange);
    input.addEventListener("input", onChange);
    input.addEventListener("keyup", onChange); // 아이폰은 조합 완료 신호가 늦거나 누락될 수 있음
    // ⚠️ preventScroll로 크게 튀는 문제를 고치면서 "출렁거린다"는 제보에 이 스크롤 보정을
    // 잠시 껐었는데(2026-09-18), 그러자 긴 구절에서 뒤쪽 칸으로 넘어갈 때 화면이 전혀 안
    // 움직여 그 칸이 고정 배너 뒤에 걸리는 새 문제가 생겼다(같은 날 재확인). preventScroll은
    // 브라우저의 "자동" 스크롤만 끄고 이 명시적 scrollIntoView는 그대로 작동하므로, 다시
    // 켠다 — 이제 이게 화면을 움직이는 유일한 통로라 꼭 필요하다. .word-input의
    // scroll-margin-top(네이티브 앱 전용)이 배너와 안 겹치게 잡아 준다.
    input.addEventListener("focus", () => scrollIntoCenter(input));
  });

  // 카드 모드 — 낱말을 눌러서 채운다(암송 화면과 같은 방식).
  // #card-tray 가 있는 화면에서만 만들어진다(지금은 도전·복습). 맞으면 evaluate의 성공 경로를
  // 그대로 태워, 완료 판정이 타자와 한 길로 흐르게 한다.
  const tray = document.getElementById("card-tray");
  if (isCardMode() && tray && inputs.length) {
    // norm 은 이 함수 맨 위에 있다(2026-09-20에 정답 비교에도 쓰려고 올렸다).
    // ⚠️ 암송 화면(setupAutoCheck)의 norm 은 그 함수 안의 지역 함수라 여기서 부를 수 없다 —
    //    예전에 그렇게 썼다가 카드 모드에서만 'norm is not defined'로 화면이 통째로 멈췄다.
    inputs.forEach((inp) => { inp.readOnly = true; inp.setAttribute("inputmode", "none"); });
    const shuffled = inputs
      .map((inp) => norm(inp.dataset.answer))
      .map((w) => ({ w, r: Math.random() }))
      .sort((a, b) => a.r - b.r)
      .map((x) => x.w);
    tray.innerHTML = shuffled
      .map((w, k) => `<button type="button" class="wcard" data-k="${k}">${w}</button>`)
      .join("");
    tray.querySelectorAll(".wcard").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = inputs.findIndex((inp) => !inp.disabled);
        if (idx < 0) return;
        const target = inputs[idx];
        if (shuffled[Number(btn.dataset.k)] === norm(target.dataset.answer)) {
          btn.classList.add("used");
          btn.disabled = true;
          cardUsed = true;
          target.value = target.dataset.answer;
          checkAccept(target, idx);
        } else {
          btn.classList.add("shake");
          target.classList.add("wrong");
          setTimeout(() => { btn.classList.remove("shake"); target.classList.remove("wrong"); }, 450);
        }
      });
    });
  }

  updateRemain();
  if (!isCardMode() && inputs[0]) inputs[0].focus({ preventScroll: true });   // 카드일 땐 키보드를 띄우지 않는다
}

// 도전 완료 처리 → 서버 기록 + 완료 화면
function challengeComplete(verse, mode) {
  stopSpeaking();
  const n = bumpTodayChallenge();
  const usedHelp = challengeUsedHelp;   // 화면을 갈아끼우기 전에 붙잡아 둔다
  // 접은 도전은 세지 않는다 — 세어 버리면 미뤄 둔 어려운 차례가 그대로 지나가 버린다.
  if (!challengeEased) bumpHardDoneCount();
  postChallenge(verse, mode);
  renderChallengeDone(verse, mode, n, usedHelp);
}

// 도전/복습 완료를 Supabase(challenge_log)에 저장
function postChallenge(verse, mode) {
  const u = loadUser();
  if (!u || !u.user_id) return Promise.resolve(null);
  bumpTodayCount(); // 오늘 N회 즉시 +1(도전·복습 완료)
  saveSyncStatus("saving", "도전 기록을 서버에 저장하고 있습니다.");
  const rec = saveRecNew(u.user_id, "challenge", { verse_no: verse.no, mode });   // 실패하면 다시 보낸다(위 「못 보낸 기록 다시 보내기」)
  saveOutboxAdd(rec);   // 보내기 전에 먼저 적는다(postProgress 와 같다)
  return api.challenge(u.user_id, verse.no, mode, undefined, { cid: rec.cid })
    .then((d) => {
      saveOutboxDone(rec.cid);
      saveSyncStatus("success", "도전 기록이 서버에 저장되었습니다.");
      maybeShowDailyMilestone(d);
      saveOutboxFlushSoon(1000);   // 통신이 살아 있다 — 밀린 기록이 있으면 이때 보낸다
      const countEl = document.getElementById("cd-today-count");
      if (countEl && d && d.todayCount != null && Number.isFinite(Number(d.todayCount))) {
        countEl.textContent = `${d.todayCount}회`;
      }
      return d;
    })
    .catch((e) => {
      unbumpTodayCount(); // 저장 실패 → 낙관적 +1 취소(다시 보내져 들어가면 서버 수로 다시 맞춘다)
      const kept = saveOutboxPut(rec, e);
      saveSyncStatus("error", kept ? "도전 기록 서버 저장에 실패했습니다. 기록은 이 기기에 남겨 두었고, 잠시 뒤 다시 보냅니다."
        : "도전 기록 서버 저장에 실패했습니다. 기록은 이 기기에 저장되어 있습니다.");
      return null;
    });
}

function renderChallengeDone(verse, mode, todayCount, usedHelp) {
  // 힌트·기억법을 보고 맞힌 구절은 아직 덜 익은 것이다. 그냥 지나가면 다음에 또 힌트를
  // 봐야 하므로, 그 구절 암송 화면으로 이어 준다. 자동 계속 도전 중이라도 이때는 멈춘다
  // (자동은 '이미 아는 구절을 빠르게' 도는 장치인데, 막혔다면 멈출 때다).
  if (isAutoChallenge()) {
    setTimeout(usedHelp ? () => startRelearn(verse) : startChallenge, 350);
    return;
  }
  const appEl = document.getElementById("app");
  const againHtml = usedHelp
    ? `<div class="cd-help-note">💡 힌트를 보고 맞히셨네요.<br>한 번 더 익혀 두면 다음엔 힌트 없이 됩니다.</div>
       <button class="summary-go cd-relearn" id="cd-relearn">📖 이 말씀 다시 암송하기</button>`
    : "";
  appEl.innerHTML = `
    <div class="summary-screen">
      <div class="summary-card cd-card">
        <div class="cd-emoji">🎉</div>
        <div class="cd-title">도전 완료!</div>
        <div class="cd-sub">${verse.refShort} · ${mode === "voice" ? "음성" : "타이핑"} 암송</div>
        <div class="cd-count">오늘 <b id="cd-today-count">${todayCount}회</b> 완료</div>
        ${hardNext() ? `<div class="cd-hard-next">다음은 🔥🔥 <b>어려운 도전</b>이에요
          <span>밑줄이 보이지 않아요</span></div>` : ""}
        ${againHtml}
        <button class="summary-go challenge-cta" id="cd-again">🔥 한 번 더 도전</button>
        <label class="repeat-toggle" id="cd-auto-label">
          <input type="checkbox" id="cd-auto-check"${isAutoChallenge() ? " checked" : ""} />
          <span class="repeat-text">🔁 자동으로 계속 도전하기</span>
          <span class="repeat-desc">체크하면 이 화면 없이 바로 다음 도전으로 넘어가요</span>
        </label>
        <button class="summary-help" id="cd-rank">🏆 순위 보기</button>
        <button class="summary-change" id="cd-home">기록 화면으로</button>
      </div>
    </div>`;
  const relearn = document.getElementById("cd-relearn");
  if (relearn) relearn.addEventListener("click", () => startRelearn(verse));
  document.getElementById("cd-again").addEventListener("click", startChallenge);
  document.getElementById("cd-auto-check").addEventListener("change", (e) => setAutoChallenge(e.target.checked));
  document.getElementById("cd-rank").addEventListener("click", () => renderRanking());
  document.getElementById("cd-home").addEventListener("click", renderSummary);
  applyChallengeDoneA();   // 🧪 말씀 도전 A안 — 미리보기 A 를 고른 기기만
}

// ---- 순위 ----
function ymdKo(d) {
  const z = (n) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate());
}
function rankRangeFor(key) {
  const now = new Date();
  if (key === "today") { const t = ymdKo(now); return { key, from: t, to: t }; }
  if (key === "week") { const w = new Date(now); w.setDate(w.getDate() - 6); return { key, from: ymdKo(w), to: ymdKo(now) }; }
  if (key === "all") { return { key, from: "", to: "" }; }
  const y = new Date(now); y.setDate(y.getDate() - 1); // 기본: 전일~당일
  return { key: "yday", from: ymdKo(y), to: ymdKo(now) };
}
async function callRanking(from, to) {
  // me=내 user_id — 응원 칩의 켬/끔과 자격(canCheer)을 서버가 판단한다.
  // 내 것만 보내므로 새로 새는 정보가 없다(게시판 공감과 같은 방식).
  return api.ranking(from, to, true, myUserId()); // 암송(학습) 기록도 포함해 순위 집계
}

// 성경필사 노트 신청 화면은 js/pilsa.js 로 옮겼다 — 필요할 때 받는다(2026-10-12 · docs/notes/lazy-load.md).
//   ⚠️ 아래 번호 꼴 둘은 사역신청(app.js)·js/events.js 도 쓰므로 여기 남긴다.

// 숫자만 남겨 010-1234-5678 꼴로 — 어르신이 하이픈을 신경 쓰지 않아도 되게
function pilsaPhoneFmt(v) {
  const d = String(v || "").replace(/[^0-9]/g, "").slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 7) return d.slice(0, 3) + "-" + d.slice(3);
  return d.slice(0, 3) + "-" + d.slice(3, 7) + "-" + d.slice(7);
}
function pilsaPhoneOk(v) {
  return /^01[016-9]-?\d{3,4}-?\d{4}$/.test(String(v || "").trim());
}

// ------------------------------------------------------------
// 나의 말씀 앨범 — 3단계 완료 구절을 모아 보고, 그 자리에서 스스로 점검한다.
// ------------------------------------------------------------
// 가림 상태는 저장하지 않는다 — 다시 들어오면 늘 다 보이는 상태로 시작.
let albumHideRef = false;
let albumHideText = false;
let albumHint = false;      // 첫 글자 힌트(말씀 숨김과 배타 — 같은 것의 세기 차이라 동시에 켜면 헷갈린다)
let albumOrder = null;      // 섞기 결과(구절 번호 배열). null이면 원래 순서
let albumUnseenOnly = false; // 오늘 아직 확인하지 않은 구절만 보기
// ⚠️ 앨범은 주간 말씀만 담는다(2026-10-13 친구 — 「주간 말씀 · 쉴만한 물가 · 전부」 칩과 albumTrack 을 걷었다).
//    쉴만한 물가(1001~)·네비게이토(2001~)는 각자 화면에서 본다 — 여기 다시 섞지 말 것.

// ── 이어 듣기 ────────────────────────────────────────────────
// 재생 목록은 '화면에 보이는 순서 그대로'다(섞기·미확인이 걸린 그 목록).
// 따로 배울 규칙을 만들지 않으려는 것 — 눈에 보이는 것이 곧 들리는 것이다.
let albumPickMode = false;          // '고르기' 켬 — 카드마다 말씀/3분요약을 따로 담는다
let albumPicks = new Map();         // no -> { v, a }. 저장하지 않는다 — 앱을 다시 열면 비어 있다(숨김·섞기와 같은 규칙)
let albumSermonsReady = false;      // 설교 데이터(1MB)를 받아 두었나
const ALBUM_SUM_KEY = "album-play-summary";  // 이 토글만 저장한다 — 매번 켜기 번거로우니
function albumWithSummary() { try { return localStorage.getItem(ALBUM_SUM_KEY) === "1"; } catch (e) { return false; } }
function setAlbumWithSummary(on) { try { localStorage.setItem(ALBUM_SUM_KEY, on ? "1" : "0"); } catch (e) {} }

// 재생 상태. gen(세대)은 철 지난 콜백을 버리기 위한 것 —
// speechSynthesis.cancel()이 브라우저에 따라 onend를 부르는데, 그대로 두면
// '다음'을 한 번 눌러도 두 칸이 건너뛰어진다.
let albumPlayer = null;             // { items, i, paused }
let albumPlayGen = 0;

// 한국어 낭독 속도 어림값(초당 글자수). 3분요약 대본 중앙값 989자가 약 3분이라 5.5.
const ALBUM_CPS = 5.5;

// 한 항목이 끝나고 다음이 시작하기까지 쉬는 시간. 쉼 없이 이어 붙으면 어디서
// 한 구절이 끝났는지 귀로 가늠이 안 된다 — 떠올려 볼 틈도 여기서 난다.
const ALBUM_GAP_MS = 2000;
let albumGapTimer = null;

// 듣는 동안 화면이 저절로 꺼지지 않게 붙잡는다(Screen Wake Lock).
// 화면이 꺼지면 TTS가 멈추기 때문 — 특히 아이폰. iOS 16.4+·안드로이드 크롬에서 된다.
//   · 반드시 사용자의 탭에서 요청해야 한다(재생 버튼이 그 자리)
//   · 다른 앱에 화면을 내주면 잠금이 저절로 풀리므로 돌아왔을 때 다시 건다
//   · 전원 버튼을 직접 누르는 것까지 막지는 못한다
let _wakeLock = null;
let albumWakeOn = false;
let albumWakeErr = "";   // 실패 원인. 조용히 삼키면 왜 화면이 꺼지는지 아무도 모른다 — 재생 바에 적는다
async function keepScreenAwake(on) {
  try {
    if (!on) {
      if (_wakeLock) { const w = _wakeLock; _wakeLock = null; await w.release(); }
      albumWakeOn = false; albumWakeErr = "";
      return false;
    }
    if (!("wakeLock" in navigator)) { albumWakeErr = "미지원"; albumWakeOn = false; return false; }
    if (_wakeLock) return true;
    _wakeLock = await navigator.wakeLock.request("screen");
    // 화면이 꺼지거나 다른 앱으로 넘어가면 브라우저가 스스로 놓는다 — 상태도 함께 내린다
    _wakeLock.addEventListener("release", () => { _wakeLock = null; albumWakeOn = false; });
    albumWakeOn = true; albumWakeErr = "";
    return true;
  } catch (e) {           // 절전 모드 등으로 거절될 수 있다(NotAllowedError)
    _wakeLock = null;
    albumWakeOn = false;
    albumWakeErr = String((e && (e.name || e.message)) || "거절됨");
    return false;
  }
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") return;
  if (albumPlayer) keepScreenAwake(true).then(() => albumPlayBar());
  // 기도문 「크게 보기」도 같다 — 다른 앱에 갔다 오면 브라우저가 잠금을 놓아 버린다.
  // 온 식구가 둘러앉아 읽는 화면이라 여기서 화면이 꺼지면 기도가 끊긴다.
  else if (document.querySelector(".pr-full")) keepScreenAwake(true);
});
function albumClearGap() { if (albumGapTimer) { clearTimeout(albumGapTimer); albumGapTimer = null; } }

function albumSermonOf(no) {
  return (sermonsCache || []).find((x) => x.memVerseNo === no && x.audio) || null;
}

// 지금 목록에서 실제로 재생할 항목들을 만든다.
//   고르기 켬 → 카드마다 고른 것만 / 끔 → 말씀 전부(+'요약 함께'면 요약도)
// 재생 목록의 한 칸(말씀) — 앨범과 말씀 목록이 함께 쓴다
function verseItem(v) {
  const text = verseSpokenText(v);   // 말씀 + 요절
  return { no: v.no, kind: "verse", ref: verseRefFull(v), text: text,
           lang: isEnMode(v) ? "en-US" : "ko-KR",
           sec: text.length / (ALBUM_CPS * getSpeakRate()) };
}

// 말씀만 읽는 재생 목록(3분요약 없음) — 말씀 목록 화면이 쓴다
function verseItemsFor(list) { return list.map(verseItem); }

function albumItemsFor(list) {
  const items = [];
  list.forEach((v) => {
    const want = albumPickMode
      ? (albumPicks.get(v.no) || { v: false, a: false })
      : { v: true, a: albumWithSummary() };
    if (want.v) items.push(verseItem(v));
    if (want.a) {
      const sm = albumSermonOf(v.no);
      if (sm) items.push({ no: v.no, kind: "audio", ref: verseRefFull(v),
                           url: SERMON_AUDIO_BASE + sm.audio + "?v3",
                           sec: (sm.audioScript || "").length / ALBUM_CPS || 180 });
    }
  });
  return items;
}

// 모르고 눌렀다가 당황하지 않도록 버튼에 미리 적어 둔다(전부+요약이면 한 시간이 넘는다)
function albumPlayStart(items) {
  if (!items.length) { appAlert("들을 것을 하나 이상 골라 주세요."); return; }
  logFeature("album-play", 0);     // 실제로 듣기 시작한 것. album 과의 차이가 「열고도 안 듣는 분」이다
  albumPlayer = { items: items, i: 0, paused: false };
  keepScreenAwake(true).then(() => albumPlayBar());   // 탭한 그 자리에서 요청해야 받아 준다
  albumPlayStep();
}

function albumPlayStep() {
  const p = albumPlayer;
  if (!p) return;
  const it = p.items[p.i];
  if (!it) { albumPlayStop(); return; }
  const gen = ++albumPlayGen;                 // 이 재생의 번호
  albumPlayBar();
  albumPlayFocus(it.no);
  const next = () => {
    if (gen !== albumPlayGen || !albumPlayer) return;   // 철 지난 콜백은 버린다
    albumPlayer.i++;
    if (albumPlayer.i >= albumPlayer.items.length) { albumPlayStop(); return; }
    albumClearGap();
    albumGapTimer = setTimeout(() => {
      albumGapTimer = null;
      if (gen !== albumPlayGen || !albumPlayer) return;
      // 쉬는 동안 멈춤을 눌렀다면 여기서 시작하지 않는다 — '이어서'를 누를 때 간다
      if (albumPlayer.paused) { albumPlayer.gapDone = true; return; }
      albumPlayStep();
    }, ALBUM_GAP_MS);
  };
  if (it.kind === "verse") speakLong(it.text, next, it.lang);
  else playSermonAudio(it.url, next);
}

function albumPlayToggle() {
  const p = albumPlayer;
  if (!p) return;
  p.paused = !p.paused;
  if (!p.paused) keepScreenAwake(true).then(() => albumPlayBar());  // 탭한 김에 다시 시도
  if (!p.paused && p.gapDone) {   // 쉬는 사이에 멈췄다가 이어서 — 기다릴 것 없이 바로
    p.gapDone = false;
    albumPlayStep();
    return;
  }
  const it = p.items[p.i] || {};
  if (it.kind === "audio") {
    if (p.paused) { try { sermonAudio && sermonAudio.pause(); } catch (e) {} }
    else if (sermonAudio) sermonAudio.play().catch(() => {});
  } else if (window.speechSynthesis) {
    if (p.paused) window.speechSynthesis.pause();
    else window.speechSynthesis.resume();
  }
  albumPlayBar();
}

// 이전/다음 — 목록 밖으로 나가면 재생을 마친다
function albumPlayJump(d) {
  const p = albumPlayer;
  if (!p) return;
  const n = p.i + d;
  if (n < 0 || n >= p.items.length) { albumPlayStop(); return; }
  albumPlayGen++;            // 지금 재생의 콜백을 무효로
  albumClearGap();
  keepScreenAwake(true);     // 이전/다음도 사용자의 탭이다 — 이 김에 다시 걸어 본다
  stopSpeaking();
  p.i = n;
  p.paused = false;
  p.gapDone = false;
  albumPlayStep();
}

function albumPlayStop() {
  albumPlayGen++;
  albumClearGap();
  keepScreenAwake(false);
  stopSpeaking();
  albumPlayer = null;
  albumPlayBar();
  document.querySelectorAll(".playing").forEach((c) => c.classList.remove("playing"));
}

// 읽는 카드를 강조하고 화면 가운데로 따라 올린다
// 앨범 카드와 말씀 목록 카드 양쪽에 쓰인다
function albumPlayFocus(no) {
  document.querySelectorAll(".playing").forEach((c) => c.classList.remove("playing"));
  const c = document.querySelector('.album-card[data-no="' + no + '"], .verse-card[data-no="' + no + '"]');
  if (!c) return;
  c.classList.add("playing");
  try { c.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (e) { c.scrollIntoView(); }
}

// 화면 아래 고정 재생 바 — 재생 중에만 존재한다
function albumPlayBar() {
  let bar = document.getElementById("ab-play-bar");
  if (!albumPlayer) {
    if (bar) bar.remove();
    document.body.classList.remove("ab-playing");
    return;
  }
  if (!bar) {
    bar = document.createElement("div");
    bar.id = "ab-play-bar";
    bar.className = "ab-play-bar";
    document.body.appendChild(bar);
    document.body.classList.add("ab-playing");
  }
  const p = albumPlayer;
  const it = p.items[p.i] || {};
  // 3분요약이 섞인 목록에서만 '요약은 이어집니다'라고 쓴다 —
  // 말씀 목록 화면은 요약이 없어 그 말이 거짓이 된다.
  const hasAudio = p.items.some((x) => x.kind === "audio");
  const tail = hasAudio
    ? "화면이 꺼지면 말씀 낭독이 멈춥니다 (3분요약은 이어집니다)"
    : "화면이 꺼지면 낭독이 멈춥니다";
  const note = albumWakeOn
    ? "🔆 듣는 동안 화면이 저절로 꺼지지 않게 해 둡니다 (전원 버튼을 누르면 멈춰요)"
    : albumWakeErr
      ? "⚠️ 화면 켜 두기 실패 [" + albumWakeErr + "] — 절전 모드를 끄면 될 수 있어요. " + tail
      : "ⓘ " + tail;
  bar.innerHTML =
    '<div class="pb-now"><b>' + (p.i + 1) + ' / ' + p.items.length + '</b>' +
      '<span class="pb-ref">' + (it.ref || "") + '</span>' +
      (it.kind === "audio" ? '<span class="pb-kind">📻 3분요약</span>' : '') + '</div>' +
    '<div class="pb-btns">' +
      '<button id="pb-prev" aria-label="이전">⏮</button>' +
      '<button id="pb-play" class="pb-main">' + (p.paused ? "▶️ 이어서" : "⏸ 일시정지") + '</button>' +
      '<button id="pb-next" aria-label="다음">⏭</button>' +
      '<button id="pb-close" aria-label="재생 닫기">✕</button>' +
    '</div>' +
    '<div class="pb-note">' + note + '</div>';
  bar.querySelector("#pb-prev").addEventListener("click", () => albumPlayJump(-1));
  bar.querySelector("#pb-next").addEventListener("click", () => albumPlayJump(1));
  bar.querySelector("#pb-play").addEventListener("click", albumPlayToggle);
  bar.querySelector("#pb-close").addEventListener("click", albumPlayStop);
}

function albumDurText(items) {
  const gaps = Math.max(0, items.length - 1) * (ALBUM_GAP_MS / 1000);
  const sec = Math.round(items.reduce((a, x) => a + (x.sec || 0), 0) + gaps);
  if (!sec) return "";
  if (sec < 60) return "약 " + sec + "초";
  const m = Math.round(sec / 60);
  if (m < 60) return "약 " + m + "분";
  const rest = m % 60;
  return "약 " + Math.floor(m / 60) + "시간" + (rest ? " " + rest + "분" : "");
}

// "주의 말씀은 내 발에" → "주○ 말○○ 내 발○" — 문장부호는 남겨 리듬을 유지한다
function firstCharHint(text) {
  return String(text || "")
    .split(/(\s+)/)
    .map((w) => (/^\s+$/.test(w) || w.length < 2
      ? w
      : w[0] + w.slice(1).replace(/[^\s.,!?·:;"'()[\]]/g, "○")))
    .join("");
}

// 오늘 확인한 구절 — 날짜(KST)가 바뀌면 자동으로 비워진다
const ALBUM_CHECKED_KEY = "album-checked";
function albumTodayStr() {
  const p = kstDateParts();
  if (!p) return "";
  const z = (n) => String(n).padStart(2, "0");
  return `${p.y}-${z(p.m)}-${z(p.d)}`;
}
function albumCheckedToday() {
  try {
    const raw = JSON.parse(localStorage.getItem(ALBUM_CHECKED_KEY) || "{}");
    return raw.date === albumTodayStr() && Array.isArray(raw.nos) ? raw.nos : [];
  } catch { return []; }
}
// 켜고 끄기 — 잘못 눌렀을 때 되돌릴 수 있어야 한다
function toggleAlbumChecked(no) {
  const nos = albumCheckedToday();
  const i = nos.indexOf(no);
  if (i >= 0) nos.splice(i, 1); else nos.push(no);
  try { localStorage.setItem(ALBUM_CHECKED_KEY, JSON.stringify({ date: albumTodayStr(), nos })); } catch {}
  return i < 0; // 이번에 확인 표시가 켜졌으면 true
}

// 앨범 카드 안 조작(🔊 듣기·📖 암송·힌트 되돌리기)이 쓰는 단일 찾기 창구.
// ⚠️ 시편(no > 1000)은 전역 verses 에 없다 — verses.find 만 쓰면 "전부" 트랙에서
//    주간 카드는 되고 시편 카드만 조용히 죽는다(2026-09-10 리뷰 지적).
function albumFind(no) {
  no = Number(no);
  return verses.find((x) => x.no === no) || (psalmVerses || []).find((x) => x.no === no) || null;
}

// A안 — 단추 줄은 늘 한 줄(친구 2026-10-13 「버튼 한줄로 나오게」). 줄이 넘치면 차례로 줄인다:
//   .aa-tight(여백·아이콘) → .aa-tighter(글씨 한 단계 · ✓ 아이콘) → .aa-wrap(그래도 넘치면 접는다 — 잘리는 것보다 낫다).
//   폭은 기기·글씨 크기(설정)·글꼴이 들어온 때마다 달라 CSS 만으로는 못 맞춘다 — 그린 뒤에 실제로 잰다.
function albumFitRow(row, holder) {
  const rows = (Array.isArray(row) ? row : [row]).filter(Boolean);
  if (!rows.length) return;
  holder = holder || rows[0];
  holder.classList.remove("aa-tight", "aa-tighter", "aa-wrap");
  const over = () => rows.some((r) => r.scrollWidth > r.clientWidth + 1);
  ["aa-tight", "aa-tighter", "aa-wrap"].some((c) => { if (!over()) return true; holder.classList.add(c); return false; });
}
function albumFitAll() {
  const scr = document.querySelector(".album-a");
  if (!scr) return;
  albumFitRow(scr.querySelector(".aa-play-row"));
  albumFitRow(scr.querySelector(".aa-toggles"));
  // 카드 도구 줄 — 모든 줄을 재서(설교 영상이 없는 말씀은 단추가 하나 적다) 격자 전체에 같은 표를 단다(확인 칩 폭은 늘 같다 — .aa-ck-w)
  const grid = scr.querySelector(".album-grid");
  if (grid) albumFitRow([...grid.querySelectorAll(".album-tools")], grid);
}
window.addEventListener("resize", albumFitAll);   // 폰을 돌리거나 창 폭이 바뀌면(앨범이 안 열려 있으면 아무것도 안 한다)

function renderAlbum() {
  const u = loadUser();
  const appEl = document.getElementById("app");
  const done = verses.filter((v) => getPassedStage(v.no) >= 3);   // 주간 말씀만(위 albumUnseenOnly 아래 ⚠️ 「앨범은 주간 말씀만」)
  const hearted = done.filter((v) => isHearted(v.no));
  const albumA = albumAActive();   // 시안 A 꼴(ALBUM_LAYOUT 위 주석) — 템플릿만 다르고 id·data-*·연결은 같다
  // A안에서 뺀 셋(친구 2026-10-13 — 구절 가리기 · 첫 글자만 · 골라 듣기)은 늘 꺼 둔다(옛 앨범에서 켜 둔 값이 남지 않게)
  if (albumA) { albumHideRef = false; albumHint = false; if (albumPickMode) { albumPickMode = false; albumPicks.clear(); } }
  const hiding = albumHideRef || albumHideText || albumHint;
  const checked = albumCheckedToday();
  // 확인 칩 글 — 처음 그릴 때와 누를 때(applyChecked) 같은 것을 쓴다.
  //   A안은 「확인함」·「확인」을 한 칸에 겹쳐 두고 하나만 보인다(.aa-ck-w) — 칩 폭이 늘 「확인함」이라 눌러도 줄이 안 밀린다
  const checkLabel = (on) => albumA
    ? haSvg("check") + '<span class="aa-ck-w"><span class="aa-ck-a">확인함</span><span class="aa-ck-b">확인</span></span>'
    : (on ? "✅ 확인함" : "✓ 확인");

  // 기본 정렬: 오늘 확인하지 않은 것 먼저 → 그 안에서 최신(구절 번호 큰 것) 먼저.
  // 아직 볼 것이 위로 모여 스크롤 없이 이어서 할 수 있다.
  let list = [...done].sort((a, b) => {
    const ca = checked.includes(a.no) ? 1 : 0;
    const cb = checked.includes(b.no) ? 1 : 0;
    return ca !== cb ? ca - cb : b.no - a.no;
  });
  if (albumOrder) {
    const byNo = new Map(done.map((v) => [v.no, v]));
    const mixed = albumOrder.map((n) => byNo.get(n)).filter(Boolean);
    const seen = new Set(mixed.map((v) => v.no));
    list = mixed.concat(done.filter((v) => !seen.has(v.no)));
  }
  if (albumUnseenOnly) list = list.filter((v) => !checked.includes(v.no));

  const cards = list.map((v) => {
    const heart = isHearted(v.no);
    const isChecked = checked.includes(v.no);
    const ref = verseRefFull(v);
    // 고르기 모드에서만 보이는 선택 칩 — 말씀과 3분요약을 따로 담는다
    const pk = albumPicks.get(v.no) || { v: false, a: false };
    const hasAudio = !!albumSermonOf(v.no);
    const chip = (kind, on, label) =>
      `<span class="ap-chip${on ? " on" : ""}" data-pick="${v.no}" data-kind="${kind}"` +
      ` role="button" tabindex="0" aria-pressed="${on}">${on ? "⬤" : "○"} ${label}</span>`;
    const pickHtml = albumPickMode
      ? `<span class="album-pick">${chip("v", pk.v, "말씀")}${hasAudio ? chip("a", pk.a, "📻 3분요약") : ""}</span>`
      : "";
    // 확인한 구절은 숨김·힌트와 무관하게 늘 전문을 보여준다
    const body = albumHint && !isChecked ? firstCharHint(verseText(v)) : verseText(v);
    // A안 — 가린 곳은 흐림 대신 점선 칸(.aa-ph · CSS 가 .hide-text 일 때만 보인다) · 👑 대신 「마음에 둠」 · 도구는 선 아이콘
    //   도구는 설교 · 암송 · 듣기(친구 2026-10-13 — 처음의 「풀이」를 빼고 「설교」를 앞에). 설교는 그 말씀의 설교 영상(v.url —
    //   첫 화면 「이번 주 말씀」의 「설교보기」와 같은 것). 모든 말씀에 설교가 있다(친구 2026-10-13) — url 이 비면 안 그리는 것은 만일을 위한 것.
    if (albumA) return `
      <button class="album-card${heart ? " hearted" : ""}${isChecked ? " checked" : ""}" data-no="${v.no}">
        <span class="aa-card-top">
          <span class="album-ref">${ref}</span>
          ${heart ? `<span class="aa-heart">${haSvg("crown")}마음에 둠</span>` : ""}
        </span>
        ${pickHtml}
        <span class="album-text">${body}</span>
        <span class="aa-ph aa-text-ph">말씀을 떠올려 보세요 · 누르면 보여요</span>
        <span class="album-tools">
          ${v.url ? `<span class="album-sermon" data-sermon="${v.no}" role="button" tabindex="0" aria-label="${ref} 설교 영상 보기">${haSvg("tv")}설교</span>` : ""}
          <span class="album-go" data-go="${v.no}" role="button" tabindex="0" aria-label="${ref} 암송하기">${haSvg("book")}암송</span>
          <span class="album-listen" data-listen="${v.no}" role="button" tabindex="0" aria-label="${ref} 들어보기">${haSvg("speaker")}듣기</span>
          <span class="album-check${isChecked ? " on" : ""}" data-check="${v.no}" role="button" tabindex="0"
                aria-pressed="${isChecked}" aria-label="${ref} 오늘 확인">${checkLabel(isChecked)}</span>
        </span>
      </button>`;
    return `
      <button class="album-card${heart ? " hearted" : ""}${isChecked ? " checked" : ""}" data-no="${v.no}">
        ${heart ? `<span class="album-crown">👑</span>` : ""}
        ${pickHtml}
        <span class="album-ref">${ref}</span>
        <span class="album-text">${body}</span>
        <span class="album-tools">
          <span class="album-go" data-go="${v.no}" role="button" tabindex="0" aria-label="${ref} 암송하기">📖 암송</span>
          <span class="album-listen" data-listen="${v.no}" role="button" tabindex="0" aria-label="${ref} 들어보기">🔊 듣기</span>
          <span class="album-why" data-why="${v.no}" role="button" tabindex="0"
                aria-expanded="false" aria-label="${ref} 풀이 보기">💡 풀이</span>
          <span class="album-check${isChecked ? " on" : ""}" data-check="${v.no}" role="button" tabindex="0"
                aria-pressed="${isChecked}" aria-label="${ref} 오늘 확인">${checkLabel(isChecked)}</span>
        </span>
        <span class="album-why-body" data-body="${v.no}" hidden></span>
      </button>`;
  }).join("");

  const playItems = albumItemsFor(list);
  const playLabel = (items) => {
    const d = albumDurText(items);
    // A안 — 「▶ 듣기」(친구 2026-10-13 — 「전부 듣기」 → 「듣기」 · 「약 N분」은 뺐다). 화면 읽기에는 무엇을 듣는지 aria-label 로
    if (albumA) return '<svg class="aa-play-ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M7 4v16l13-8z"/></svg>듣기';
    return (albumPickMode ? "▶️ " + items.length + "개 듣기" : "▶️ 전부 듣기") +
           (d ? ' <span class="ab-dur">' + d + "</span>" : "");
  };

  const bannerHtml = `<div class="ab-line"><b class="ab-num">${hearted.length}</b>구절을 마음에 두었습니다 👑</div>`;

  // A안(시안 A) — 제목 · 수 세 칸 · 듣기 줄 · 「스스로 점검」 · 카드 · 아래 고정 「첫 화면으로」.
  //   ⚠️ 「첫 화면으로」는 시안의 위 「‹ 첫 화면」이 아니라 지금처럼 **늘 아래에 떠 있게** 둔다(2026-10-13 친구 — 다른 화면과 같게).
  const checkedN = done.filter((v) => checked.includes(v.no)).length;
  const quizBtn = (h, on, label) =>
    `<button type="button" data-h="${h}" class="aa-tg${on ? " on" : ""}" aria-pressed="${on}">${on ? haSvg("check") : ""}${label}</button>`;
  const sumOn = albumWithSummary();
  const aHtml = `
    <div class="album-screen album-a">
      <h2 class="aa-title">나의 말씀 앨범</h2>
      ${ALBUM_LAYOUT === "a" ? "" : `<div class="hb-bar aa-bar"><span>🧪 앨범 A안 미리보기 · 이 기기에서만</span><button type="button" id="aa-off">원래 화면으로</button></div>`}
      ${done.length ? `
      <div class="aa-stats">
        <div class="aa-stat"><b class="aa-n">${done.length}</b><span class="aa-stat-l">다 마친 말씀</span></div>
        <div class="aa-stat"><b class="aa-n gold">${hearted.length}</b><span class="aa-stat-l">마음에 둔 말씀</span></div>
        <div class="aa-stat"><b class="aa-n green"><span id="aa-checked-n">${checkedN}</span><small> / ${done.length}</small></b><span class="aa-stat-l">오늘 확인</span></div>
      </div>` : ""}
      ${list.length ? `
      <div class="aa-play" id="ab-play">
        <div class="aa-play-row">
          <button type="button" id="ab-play-go" class="aa-go" aria-label="앨범 말씀 이어 듣기">${playLabel(playItems)}</button>
          <button type="button" data-p="sum" class="aa-sum${sumOn ? " on" : ""}" role="checkbox" aria-checked="${sumOn}"><span class="aa-box" aria-hidden="true">${sumOn ? haSvg("check") : ""}</span>3분 요약</button>
        </div>
      </div>` : ""}
      ${done.length ? `
      <div class="aa-quiz">
        <div class="aa-sec-title">스스로 점검</div>
        <div class="aa-toggles" id="ab-quiz">
          ${quizBtn("text", albumHideText, "말씀 가리기")}${quizBtn("shuffle", !!albumOrder, "섞기")}${quizBtn("unseen", albumUnseenOnly, "안 본 것만")}
        </div>
      </div>` : ""}
      ${hiding && list.length ? `<p class="aa-hint">가린 곳을 떠올려 보고, 카드를 눌러 확인하세요</p>` : ""}
      ${list.length
        ? `<div class="album-grid${albumHideRef ? " hide-ref" : ""}${albumHideText ? " hide-text" : ""}">${cards}</div>`
        : `<p class="album-empty">${done.length
            ? "오늘 다 확인하셨어요.<br>「안 본 것만」을 끄면 다시 볼 수 있어요."
            : "아직 다 마친 말씀이 없어요.<br>말씀 암송에서 첫 말씀을 마쳐 보세요."}</p>`}
    </div>
    <button class="home-fab" id="ab-back" aria-label="첫 화면으로">${homeFabLabel(u)}</button>`;

  appEl.innerHTML = albumA ? aHtml : `
    <div class="album-screen">
      <h2 class="rank-title">📖 나의 말씀 앨범</h2>
      <div class="album-banner">
        ${bannerHtml}
      </div>
      <div class="rank-filter album-quiz" id="ab-quiz">
        <button data-h="ref" class="${albumHideRef ? "on" : ""}">${albumHideRef ? "🙈" : "👁"} 요절 숨김</button>
        <button data-h="text" class="${albumHideText ? "on" : ""}">${albumHideText ? "🙈" : "👁"} 말씀 숨김</button>
        <button data-h="hint" class="${albumHint ? "on" : ""}">💡 힌트</button>
        <button data-h="shuffle" class="${albumOrder ? "on" : ""}">🔀 섞기</button>
        <button data-h="unseen" class="${albumUnseenOnly ? "on" : ""}">🔎 미확인</button>
      </div>
      ${list.length ? `
      <div class="rank-filter album-play" id="ab-play">
        <button id="ab-play-go" class="ab-go">${playLabel(playItems)}</button>
        <button data-p="pick" class="${albumPickMode ? "on" : ""}">☑️ 고르기</button>
        ${albumPickMode
          ? `<button data-p="all">전체 선택</button><button data-p="none">해제</button>`
          : `<button data-p="sum" class="${albumWithSummary() ? "on" : ""}">📄 요약 함께</button>`}
      </div>` : ""}
      ${hiding ? `<p class="album-hint">가려진 곳을 떠올려 보고, 카드를 눌러 확인하세요</p>` : ""}
      ${list.length
        ? `<div class="album-grid${albumHideRef ? " hide-ref" : ""}${albumHideText ? " hide-text" : ""}">${cards}</div>`
        : `<p class="album-empty">${done.length
            ? "오늘 전부 확인하셨어요! 🎉<br>「미확인」을 끄면 다시 볼 수 있어요."
            : "아직 완료한 구절이 없어요.<br>첫 구절을 암송해 보세요 📖"}</p>`}
    </div>
    <button class="home-fab" id="ab-back" aria-label="첫 화면으로">${homeFabLabel(u)}</button>`;

  window.scrollTo(0, 0); // 첫 화면에서 내려온 위치가 남아 중간부터 보이던 문제
  if (albumA) {
    albumFitAll();
    // 글꼴(Noto Sans KR)은 늦게 들어온다(index.html media=print) — 들어오면 폭이 바뀌니 한 번 더 잰다
    try { document.fonts.ready.then(albumFitAll); } catch (e) {}
  }
  if (albumPlayer) albumPlayFocus((albumPlayer.items[albumPlayer.i] || {}).no);
  document.getElementById("ab-back").addEventListener("click", () => { albumPlayStop(); renderSummary(); });
  const aOff = document.getElementById("aa-off");   // A안 미리보기 끄기(이 기기만)
  if (aOff) aOff.addEventListener("click", () => {
    try { localStorage.removeItem(ALBUM_A_KEY); } catch (e) {}
    renderAlbum();
  });
  const quizRow = document.getElementById("ab-quiz");   // A안은 마친 말씀이 없으면 이 줄을 안 그린다
  if (quizRow) quizRow.querySelectorAll("button").forEach((b) =>
    b.addEventListener("click", () => {
      const h = b.dataset.h;
      if (h === "ref") albumHideRef = !albumHideRef;
      else if (h === "text") { albumHideText = !albumHideText; if (albumHideText) albumHint = false; }
      else if (h === "hint") { albumHint = !albumHint; if (albumHint) albumHideText = false; }
      else if (h === "unseen") albumUnseenOnly = !albumUnseenOnly;
      else albumOrder = albumOrder ? null : shuffled(done.map((v) => v.no));
      renderAlbum();
    }));

  // 재생 줄 — '전부 듣기'(말씀만)는 설교 데이터 없이 바로 된다.
  // 설교는 1MB라 '요약 함께'·'고르기'를 켤 때 비로소 받는다(앨범의 기존 규칙).
  const goBtn = document.getElementById("ab-play-go");
  if (goBtn) goBtn.addEventListener("click", () => albumPlayStart(albumItemsFor(list)));
  const playRow = document.getElementById("ab-play");
  if (playRow) playRow.querySelectorAll("button[data-p]").forEach((b) =>
    b.addEventListener("click", async () => {
      const k = b.dataset.p;
      if (k === "pick" || k === "sum") {
        const turningOn = k === "pick" ? !albumPickMode : !albumWithSummary();
        if (turningOn && !albumSermonsReady) {
          b.textContent = "불러오는 중…";
          b.disabled = true;
          await loadSermons().catch(() => []);
          albumSermonsReady = true;
        }
        if (k === "pick") { albumPickMode = !albumPickMode; if (!albumPickMode) albumPicks.clear(); }
        else setAlbumWithSummary(!albumWithSummary());
      } else if (k === "all") {
        list.forEach((v) => albumPicks.set(v.no, { v: true, a: !!albumSermonOf(v.no) }));
      } else if (k === "none") {
        albumPicks.clear();
      }
      renderAlbum();
    }));

  // 칩 하나를 눌렀다고 목록을 다시 그리면 화면이 맨 위로 튄다 — 그 자리에서만 바꾼다
  const refreshGo = () => {
    const g = document.getElementById("ab-play-go");
    if (g) g.innerHTML = playLabel(albumItemsFor(list));
  };
  appEl.querySelectorAll(".ap-chip").forEach((s) =>
    s.addEventListener("click", (e) => {
      e.stopPropagation();
      const no = Number(s.dataset.pick), kind = s.dataset.kind;
      const cur = albumPicks.get(no) || { v: false, a: false };
      if (kind === "v") cur.v = !cur.v; else cur.a = !cur.a;
      albumPicks.set(no, cur);
      const on = kind === "v" ? cur.v : cur.a;
      s.classList.toggle("on", on);
      s.setAttribute("aria-pressed", String(on));
      s.textContent = (on ? "⬤ " : "○ ") + (kind === "v" ? "말씀" : "📻 3분요약");
      refreshGo();
    }));

  // 🎬 설교 — 그 말씀의 설교 영상을 앱 밖(브라우저·유튜브)으로 연다. 듣던 것은 멈춘다(영상과 겹치지 않게)
  appEl.querySelectorAll(".album-sermon").forEach((s) =>
    s.addEventListener("click", (e) => {
      e.stopPropagation(); // 카드 누름(확인)과 겹치지 않게
      const v = albumFind(s.dataset.sermon);
      if (!v || !v.url) return;
      albumPlayStop();
      window.open(v.url, "_blank", "noopener");
    }));

  appEl.querySelectorAll(".album-listen").forEach((s) =>
    s.addEventListener("click", (e) => {
      e.stopPropagation(); // 카드 열기(확인/암송)와 겹치지 않게
      const v = albumFind(s.dataset.listen);
      if (!v) return;
      if (window.speechSynthesis && window.speechSynthesis.speaking) { stopSpeaking(); return; }
      speakText(verseSpokenText(v), null, 1, isEnMode(v) ? "en-US" : "ko-KR");
    }));

  // ⚠️ 시편은 startTest(v) 로 보내면 안 된다 — renderCompleteNav 가 verses.findIndex
  //    = -1 을 받아 「이전/다음」이 엉키고, checkAllComplete 가 onDone 없이 돌아
  //    showStageDoneModal 이 주간 구절을 찾는다. 그래서 시편은 암송 화면 자체가
  //    다른 renderPsalmStage(v, 0) 으로 간다.
  const goTest = (no) => {
    const v = albumFind(no);
    if (!v) return;
    albumPlayStop();
    if (isPsalmNo(v.no)) renderPsalmStage(v, 0); else startTest(v);
  };
  appEl.querySelectorAll(".album-go").forEach((s) =>
    s.addEventListener("click", (e) => { e.stopPropagation(); goTest(s.dataset.go); }));

  // 가려둔 곳을 펼치고 되돌린다 — 카드를 누르든 확인을 누르든 같게 동작해야 한다.
  // 힌트는 blur가 아니라 글자 자체를 바꾼 것이라 본문을 직접 갈아끼운다.
  const setText = (c, hinted) => {
    if (!albumHint) return;
    const v = albumFind(c.dataset.no);
    const el = c.querySelector(".album-text");
    if (v && el) el.textContent = hinted ? firstCharHint(verseText(v)) : verseText(v);
  };
  const reveal = (c) => {
    if (!hiding || c.classList.contains("peek")) return;
    c.classList.add("peek");
    setText(c, false);
  };
  const conceal = (c) => {
    if (!c.classList.contains("peek")) return;
    c.classList.remove("peek");
    setText(c, true);
  };

  // 확인 상태를 화면에 반영한다. 여기서 목록을 다시 그리면 「미확인」일 때 카드가
  // 눈앞에서 사라져 놀라므로, 화면은 그대로 두고 표시만 바꾼다.
  const applyChecked = (card, on) => {
    const chip = card.querySelector(".album-check");
    card.classList.toggle("checked", on);
    if (chip) {
      chip.classList.toggle("on", on);
      chip.innerHTML = checkLabel(on);
      chip.setAttribute("aria-pressed", String(on));
    }
    const nEl = document.getElementById("aa-checked-n");   // A안 「오늘 확인 N / M」
    if (nEl) { const today = albumCheckedToday(); nEl.textContent = String(done.filter((v) => today.includes(v.no)).length); }
    // 확인 = 답 맞춰보기라 함께 펼치고, 확인을 풀면 다시 가려 처음처럼 되돌린다
    if (on) reveal(card); else conceal(card);
  };

  appEl.querySelectorAll(".album-check").forEach((s) =>
    s.addEventListener("click", (e) => {
      e.stopPropagation();
      applyChecked(s.closest(".album-card"), toggleAlbumChecked(Number(s.dataset.check)));
    }));

  // 💡 풀이 — 말씀이 나온 자리를 함께 보면 훨씬 오래 남는다.
  // 설교 데이터가 1MB라 미리 받지 않고, 처음 누른 순간에만 불러온다(이후 캐시).
  appEl.querySelectorAll(".album-why").forEach((btn) =>
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const no = Number(btn.dataset.why);
      const body = appEl.querySelector('.album-why-body[data-body="' + no + '"]');
      if (!body) return;
      if (!body.hidden) {                       // 열려 있으면 접기
        body.hidden = true;
        btn.classList.remove("on");
        btn.setAttribute("aria-expanded", "false");
        return;
      }
      btn.classList.add("on");
      btn.setAttribute("aria-expanded", "true");
      body.hidden = false;
      if (body.dataset.filled) return;
      body.textContent = "불러오는 중…";
      const list = await loadSermons().catch(() => []);
      const sm = (list || []).find((x) => x.memVerseNo === no && (x.easyExplain || x.memoryTip));
      if (!sm) { body.textContent = "이 구절은 아직 풀이가 준비되지 않았어요."; return; }
      body.innerHTML = "";
      const add = (label, text) => {
        if (!text) return;
        const row = document.createElement("span");
        row.className = "awb-row";
        const b = document.createElement("b"); b.textContent = label;
        row.appendChild(b);
        row.appendChild(document.createTextNode(" " + text));
        body.appendChild(row);
      };
      add("쉬운 풀이", sm.easyExplain);
      add("기억법", sm.memoryTip);
      body.dataset.filled = "1";
    }));

  // 말씀 영역을 누르는 것도 '확인'이다 — 펼쳐 보는 순간 답을 본 것이므로.
  // 다만 해제는 버튼으로만 한다(스크롤 중 잘못 눌러 확인이 풀리면 곤란하다).
  // 암송 진입은 📖 암송 버튼으로만 — 더블탭은 iOS 확대와 부딪히고 타이밍 부담도 크다.
  appEl.querySelectorAll(".album-card").forEach((c) =>
    c.addEventListener("click", () => {
      if (albumPickMode) return;   // 고르기 중에는 칩으로만 담는다
      if (c.classList.contains("checked")) return;
      toggleAlbumChecked(Number(c.dataset.no));
      applyChecked(c, true);
    }));
}

function renderRanking(range) {
  const r = range || rankRangeFor("yday");
  _myCheerersCache = null;   // 새로 들어오면 명단을 다시 받는다(그사이 응원이 늘었을 수 있다)
  const u = loadUser();
  const appEl = document.getElementById("app");
  // 기간 「전체」(전체기간 누적)는 뺐다 — 개인 순위 명단 수집 마찰(2026-10-09 친구). 서버도 무제한 범위를 거부한다.
  // (교구별 순위는 집계라 개인 명단이 아니어서 「전체」를 그대로 둔다.)
  const tabs = [["today", "오늘"], ["yday", "전일~당일"], ["week", "이번주"]];
  appEl.innerHTML = `
    <div class="rank-screen">
      ${rankModeBar("rank")}
      <h2 class="rank-title">🏆 말씀 도전 순위</h2>
      <div class="rank-filter" id="rk-filter">
        ${tabs.map(([k, l]) => `<button data-k="${k}" class="${r.key === k ? "on" : ""}">${l}</button>`).join("")}
      </div>
      <div class="rank-dates">
        <input type="date" id="rk-from" value="${r.from || ""}" />
        <span class="rd-sep">~</span>
        <input type="date" id="rk-to" value="${r.to || ""}" />
        <button class="rd-go" id="rk-go">조회</button>
      </div>
      <div id="rank-body"><p class="rank-msg">불러오는 중...</p></div>
    </div>
    <button class="home-fab" id="rk-back" aria-label="첫 화면으로">${homeFabLabel(u)}</button>`;
  window.scrollTo(0, 0); // 이전 화면의 스크롤 위치가 남지 않도록
  document.getElementById("rk-back").addEventListener("click", renderSummary);
  wireRankMode();
  document.getElementById("rk-filter").querySelectorAll("button").forEach((b) =>
    b.addEventListener("click", () => renderRanking(rankRangeFor(b.dataset.k)))
  );
  document.getElementById("rk-go").addEventListener("click", () => {
    const from = document.getElementById("rk-from").value;
    const to = document.getElementById("rk-to").value;
    renderRanking({ key: "custom", from, to });
  });
  loadRankingBody(r);
}

// 순위 목록을 「나와 같은 소속」으로 좁힌다 — 거르기 · 재번호 · 3명 게이트.
// ⚠️ 순수 함수로 둔다(DOM·전역·localStorage·fetch 를 안 본다). tests/ranking-scope.test.cjs 가
//    이 덩어리만 떼어 내 node 로 돌리고, tools/preflight.py 가 그 검사를 배포 앞에 건다.
// ⚠️ 원본 줄 객체를 그대로 담는다(사본 금지) — 응원은 배열 원소를 제자리에서 고치므로
//    사본을 쓰면 「우리 교구」에서 누른 👏가 「전체」로 돌아갔을 때 안 눌린 것으로 보인다.
// ⚠️ x.rank 를 덮어쓰지 않는다 — me 는 list 안의 같은 객체라 「내 순위」 바가 함께 바뀐다.
//    화면 등수는 ranks[i] 로만 만든다(🥇 와 .rank-row.top 이 같은 값을 봐야 한다).
// ⚠️ 거른 뒤 다시 정렬하지 않는다 — v2_ranking 이 이미 (cnt desc, name) 순이라
//    거르기가 순서를 보존하면 i+1 이 서버 규칙과 어긋나지 않는다.
// 돌려주는 것 { ok, reason, list, ranks, count }
//   ok      같은 소속이 3명 이상이라 「우리 교구」를 보여 줄 수 있나
//   reason  ""(ok) · "no-scope"(비로그인·소속 빈칸) · "too-few"(2명 이하)
//   list    좁힌 줄들 — 원본 객체 그대로 (ok 가 아니면 [])
//   ranks   list 와 짝이 되는 화면 등수 1,2,3…
//   count   같은 소속으로 걸러진 줄 수 (게이트를 못 넘어도 안내 문구의 「N명」에 쓴다)
// 범위 칩(우리 교구 / 전체) — 성도님이 **직접 고른 것만** 기억한다.
// ⚠️ 게이트가 강제로 켠 「전체」를 저장하면, 나중에 그 교구가 3명을 넘어도
//    그분께는 영영 「우리 교구」가 기본이 되지 않는다.
// ⚠️ 이 키는 clearPersonalData 의 목록에도 들어간다 — 기기 설정이 아니라 「그 사람」의 흔적이다.
const RANK_SCOPE_KEY = "rank-scope";
let rankScope = null;   // "mine" | "all" | null(아직 안 정함 — 화면에 처음 들어올 때 한 번만 정한다)

const MIN_SCOPE_ROWS = 3; // 나 + 둘. 둘이라도 있어야 「순위」라는 말이 성립한다

// 같은 횟수면 같은 순위 — 올림픽 방식(142 · 89 · 89 · 77 → 1 · 2 · 2 · 4 · 2026-10-14 친구 「기록이 같으면 순위가 같나요」).
//   서버(v2_ranking · v2_gu_ranking)는 row_number 라 같은 횟수도 이름 가나다순으로 번호가 갈린다 — 줄 차례는 그대로 두고 **화면 번호만** 이것으로 붙인다.
//   ⚠️ 순수 함수(tests/ranking-scope.test.cjs 가 떼어 내 돌린다) · 목록은 이미 횟수 많은 순이다(다시 정렬하지 않는다).
//   ⚠️ x.rank 를 덮어쓰지 않는다 — 번호(🥇)와 금색 줄(.rank-row.top)은 둘 다 이 배열의 같은 값을 본다.
function tieRanks(list) {
  const rows = Array.isArray(list) ? list : [];
  let last = 0;
  return rows.map((x, i) => {
    const prev = rows[i - 1];
    last = i > 0 && x && prev && x.count === prev.count ? last : i + 1;
    return last;
  });
}

function narrowRanking(list, me) {
  const rows = Array.isArray(list) ? list : [];
  const gubun = me && me.gubun ? String(me.gubun) : "";
  const sosok = me && me.sosok ? String(me.sosok) : "";
  // 비로그인 · 소속 빈칸 — 칩 자체를 안 그린다
  if (!gubun || !sosok) return { ok: false, reason: "no-scope", list: [], ranks: [], count: 0 };
  // ⚠️ sebu(목장·학년)로는 거르지 않는다 — 자유 입력이고, 목장 단위는 설계상 이번에 안 한다
  const mine = rows.filter((x) => x && x.gubun === gubun && x.sosok === sosok);
  if (mine.length < MIN_SCOPE_ROWS) {
    return { ok: false, reason: "too-few", list: [], ranks: [], count: mine.length };
  }
  return { ok: true, reason: "", list: mine, ranks: tieRanks(mine), count: mine.length };
}

async function loadRankingBody(r) {
  const body = document.getElementById("rank-body");
  const data = await callRanking(r.from, r.to).catch(() => ({ ok: false }));
  if (!data || !data.ok) { body.innerHTML = `<p class="rank-msg err">순위를 불러오지 못했습니다.</p>`; return; }
  // 서버가 막은 경우(2026-10-09) — 오늘 활동이 없거나, 기간을 안 정한 전체기간 조회
  if (data.blocked === "activity") {
    body.innerHTML = `<p class="rank-msg">오늘 말씀을 한 번이라도 외우거나 도전하면<br>순위를 볼 수 있어요. 🔥</p>`;
    return;
  }
  if (data.blocked === "range") {
    body.innerHTML = `<p class="rank-msg">조회할 기간(시작일·끝일)을 정해 주세요.</p>`;
    return;
  }
  drawRankingBody(r, data);
}

// 받아 둔 data 로 화면만 그린다 — 범위 칩을 바꿀 때 서버를 다시 부르지 않으려고 나눴다.
// (giveRankCheer 위 주석과 같은 이유다: 「전체」 기간은 집계가 무거워 누를 때마다 다시
//  받으면 버튼이 멈춘 것처럼 느려진다.)
function drawRankingBody(r, data) {
  const body = document.getElementById("rank-body");
  const u = loadUser();

  const list = data.list || [];

  // ⚠️ narrowRanking 에 넘기는 것은 me(list.find 결과)가 아니라 **로그인 정보의 변환**이다.
  //    me 는 이 기간에 기록이 없는 분께 null 이다(「아직 기록 없어요 🔥」 가지) —
  //    me 를 넘기면 정작 순위를 좁혀 드려야 할 그분께 칩이 안 그려진다.
  //    칸 이름은 아래 mySo 가 쓰는 변환과 같다. sebu 는 거르기에 안 쓰므로 뺀다.
  const myScope = u ? { gubun: u.type, sosok: u.gu || u.bu || "" } : null;
  const nr = narrowRanking(list, myScope);

  // 기본값은 **화면에 처음 들어올 때 한 번만** 정한다.
  // ⚠️ 기간 탭을 옮길 때마다 다시 판정하면 칩이 저절로 켜졌다 꺼진다.
  if (rankScope === null) {
    let saved = null;
    try { saved = localStorage.getItem(RANK_SCOPE_KEY); } catch {}
    rankScope = (saved === "mine" || saved === "all") ? saved : (nr.ok ? "mine" : "all");
  }
  // 고른 기간에 우리 소속이 3명 아래로 내려가면 그 기간만 전체를 보여 준다(칩 선택은 그대로 둔다).
  const narrowOn = rankScope === "mine" && nr.ok;
  const view = narrowOn ? nr.list : list;

  // 「우리 교구를 실제로 보고 계신 분이 몇 분인가」를 잰다.
  // ⚠️ 칩을 **누를 때만** 재면 안 된다 — 기본값 그대로 보고 나가시는 분이 가장 많은데
  //    그분들이 한 건도 안 잡힌다(그게 바로 재려던 수다).
  // ⚠️ 여기는 기간 탭을 옮길 때도 불린다. logFeature 의 60초 창이 같은 값의 중복을 막고,
  //    칩을 바꾸면 item 이 달라져 그 즉시 따로 기록된다.
  logFeature("ranking-scope", narrowOn ? 1 : 0);

  // 교구와 교회학교를 말로 가른다 — GU_LIST 는 접미사가 없고("사랑"), BU_LIST 는 이미 부로 끝난다("청년부").
  // ⚠️ sosok 뒤에 그냥 「교구」를 붙이면 교회학교가 「청년부교구」가 된다.
  const soWord = u && u.type === "교구" ? "교구" : "부서";
  const soName = u ? (u.type === "교구" ? `${u.gu || ""}교구` : (u.bu || "")) : "";
  const keyOf = (g, s, sb, n) => g + "|" + s + "|" + sb + "|" + n;
  const myKey = u ? keyOf(u.type, u.gu || u.bu || "", u.mok || u.grade || "", u.name) : null;
  const me = myKey ? list.find((x) => keyOf(x.gubun, x.sosok, x.sebu, x.name) === myKey) : null;
  const medal = (n) => (n === 1 ? "🥇" : n === 2 ? "🥈" : n === 3 ? "🥉" : n);
  // 소속 표기 — '사랑교구 3목장' → '사랑-3'. 순위 줄을 한 줄로 지키려고 짧게 쓴다.
  // 목장은 입력 단계에서 숫자 또는 '남성'만 허용되고(app.js의 검사), 99는 '없음'을 뜻한다.
  const soLabel = (x) => {
    const head = String(x.sosok || "").trim();
    let tail = String(x.sebu || "").trim();
    if (x.gubun === "교구") { if (tail === "99") tail = ""; }
    else tail = tail.replace(/학년$/, "");
    return tail ? `${head}-${tail}` : head;
  };

  // 응원을 '줄' 수 있는 조건 — 로그인했고, 오늘 내 활동이 있고, 보고 있는 기간이 오늘을
  // 포함해야 한다. 오늘이 안 든 기간(직접 지정)에서는 응원이 오늘로 기록되는데 화면은 그
  // 기간만 세므로, 눌러도 숫자가 안 변해 어리둥절해진다.
  const rangeHasToday = !r.to || r.to >= ymdKo(new Date());
  const canGive = !!u && !!data.canCheer && rangeHasToday;

  // 목록 줄에서 누를 수 있는 것은 👏 칩 하나뿐이고, 하는 일도 하나뿐이다 —
  //   👏 칩  = 응원 주기/취소 (+ / −)
  //   42회   = 그냥 숫자다. 안 눌린다.
  // 칩 하나에 '응원'과 '누가 응원했나 명단' 두 뜻을 겹쳐 뒀더니 명단을 보려다 응원이
  // 지워졌다. 칩 안을 다시 둘로 쪼개는 것도 탭 영역이 30px도 안 돼 위험하다. 그래서
  // 명단은 목록이 아니라 위쪽 「내 순위」 바의 👏(#mr-cheer)로만 펼친다.
  // ⚠️ 한때 '42회를 누르면 명단'으로 적혀 있었으나 그렇게 구현된 적은 없다
  //    (.rk-cnt 의 border-bottom·.open CSS 가 그 시절 흔적이다 — 지금은 열 구분선 노릇).
  const chip = (x, i, isMe) => {
    const n = x.cheers || 0;
    const num = n ? `<b>${n}</b>` : ""; // 0이면 숫자를 그리지 않는다(0이 줄줄이 드러나면 상처가 된다)
    // 자기 자신은 응원할 수 없다 — 내 줄의 칩은 받은 수만 보여주는 표식이다.
    if (isMe) return `<span class="rk-cheer mine" aria-label="내가 받은 응원 ${n}">👏${num}</span>`;
    // 오늘 기록이 없는 분은 아직 응원을 받을 수 없다(주는 쪽과 대칭). 눌러도 되는 것처럼
    // 보이지 않게 흐리게 두되, 눌리기는 해서 왜 안 되는지 알려 준다.
    const lock = x.activeToday ? "" : " locked";
    return `<button class="rk-cheer${x.iCheered ? " on" : ""}${lock}" data-rkact="${i}"
      aria-label="${x.iCheered ? "응원 취소" : "응원하기"}">👏${num}</button>`;
  };

  // 내 소속도 목록의 줄과 같은 표기로 보여준다(화평-20). 같은 이름이 여럿일 때
  // 목록에서 내 줄을 찾는 실마리가 된다.
  const mySo = u ? soLabel({
    gubun: u.type, sosok: u.gu || u.bu || "", sebu: u.mok || u.grade || "",
  }) : "";
  // 받은 응원은 '내 순위'에서만 이름까지 본다. 남의 줄은 숫자만 보이고 누가 눌렀는지는
  // 보이지 않는다 — 누가 누구를 응원했는지가 온 교회에 드러날 일은 아니다.
  const myCheers = (me && me.cheers) || 0;
  // 내 순위 — 전체 목록에서 같은 횟수면 같은 순위(tieRanks · 서버 me.rank 는 row_number 라 쓰지 않는다)
  const meRank = me ? tieRanks(list)[list.indexOf(me)] : 0;
  const myHtml = u
    ? `<div class="my-rank">
         ${me ? `<span class="mr-rank">${medal(meRank)}</span>` : ""}
         <span class="mr-name">${u.name}</span>
         <span class="mr-so">${mySo}</span>
         ${me
            ? `<span class="mr-cnt">${me.count.toLocaleString("ko-KR")}회</span>`
            : `<span class="mr-cnt none">아직 기록 없어요 🔥</span>`}
         <button class="mr-cheer" id="mr-cheer"${myCheers ? "" : " disabled"}
           aria-label="나를 응원한 사람 ${myCheers}명 보기">👏${myCheers ? `<b>${myCheers}</b>` : ""}</button>
       </div>
       <div class="rk-names" id="mr-names" hidden></div>`
    : "";

  // 자격이 없으면 목록 위에 한 줄로 알린다. 줄마다 자물쇠를 달면 화면이 시끄러워진다.
  const lockHtml = (u && !data.canCheer && rangeHasToday)
    ? `<p class="rank-lock">🔒 오늘 말씀을 한 번이라도 암송하면 서로 응원할 수 있어요
         <button id="rk-go-test">도전하러 가기 ›</button></p>`
    : "";

  // 범위 칩 — #rank-body 맨 위. 왼쪽 라벨이 예전 .rank-more(「전체 N명 참여」)를 흡수한다.
  // ⚠️ .rank-mode 밖에 둔다. wireRankMode() 가 .rank-mode button 을 전부 집어
  //    renderRanking() 을 인자 없이 불러 기간을 기본값으로 되돌린다.
  // ⚠️ .rank-filter(기간 탭)를 재사용하지 않는다 — 다섯 화면이 나눠 쓰는 공용 클래스이고,
  //    마지막 탭이 「전체」라 같은 모양이면 「전체」 알약이 한 화면에 두 개가 된다.
  // ⚠️ 잠긴 칩에 `disabled` 를 쓰지 않는다 — 눌러도 아무 일이 없어 「고장」으로 읽힌다(2026-09-24 제보).
  //    눌리게 두고, 누르면 아래 안내 줄이 왜 안 되는지 알려 준다(wireRankScope).
  const scopeSeg = (mineOn, mineDisabled) => `<span class="rs-seg" role="group" aria-label="순위 범위">
      <button type="button" data-s="mine" class="${mineOn ? "on" : ""}${mineDisabled ? " locked" : ""}"${mineDisabled ? ` aria-disabled="true"` : ""}>우리 ${soWord}</button>
      <button type="button" data-s="all" class="${mineOn ? "" : "on"}">전체</button>
    </span>`;
  let scopeHtml;
  if (nr.reason === "no-scope") {
    // (c) 비로그인·소속 빈칸 — 칩 자체를 안 그린다. 라벨만 남아 예전 「N명 참여」 자리가 된다.
    scopeHtml = `<div class="rank-scope rs-solo" id="rk-scope">
      <span class="rs-label">전체 <b>${list.length}</b>명 참여</span></div>`;
  } else if (!nr.ok) {
    // (b) 같은 소속이 2명 이하 — 「전체」가 켜지고 안내가 아랫줄에 흐른다.
    // ⚠️ 문구에 반드시 **기간**을 넣는다. 서버 목록은 「그 기간에 기록이 있는 분」뿐이라
    //    「우리 교구엔 3명뿐이에요」로 쓰면 교구 인원으로 읽혀 사실이 아닌 말이 된다.
    scopeHtml = `<div class="rank-scope rs-note" id="rk-scope">
      ${scopeSeg(false, true)}
      <span class="rs-label">이번 기간에 ${soName}에서 기록하신 분은 <b>${nr.count}</b>명이에요<span class="rs-why"> — ${MIN_SCOPE_ROWS}명이 되면 「우리 ${soWord}」 순위를 볼 수 있어요</span></span></div>`;
  } else {
    // (a) 3명 이상 — 칩 둘 다 누를 수 있다.
    scopeHtml = `<div class="rank-scope" id="rk-scope">
      <span class="rs-label">${narrowOn ? `${soName} <b>${view.length}</b>명 참여` : `전체 <b>${list.length}</b>명 참여`}</span>
      ${scopeSeg(narrowOn, false)}</div>`;
  }

  // ⚠️ 빈 판정은 **거르기 전 원본**으로 가른다. 그리고 칩을 반드시 함께 그린다 —
  //    안 그리면 「우리 교구」에 아무도 없는 기간에서 돌아갈 길이 사라져 화면이 막힌다.
  if (!view.length) {
    body.innerHTML = scopeHtml + myHtml + (list.length
      ? `<p class="rank-msg">이번 기간에 ${soName}에서 기록하신 분이 아직 없어요.<br>「전체」를 눌러 다른 분들을 볼 수 있어요 🙌</p>`
      : `<p class="rank-msg">아직 도전 기록이 없어요.<br>첫 도전의 주인공이 되어보세요! 🔥</p>`);
    wireRankScope(r, data);
    return;
  }

  // ⚠️ 번호와 금색 줄(.rank-row.top)이 **같은 값**을 봐야 한다.
  //    번호만 고치면 🥇는 뜨는데 그 줄이 금색이 아닌 채로 남는다.
  // ⚠️ x.rank 를 덮어쓰지 않는다 — me 가 같은 객체라 「내 순위」 바의 전체 순위가 사라진다.
  const viewRanks = tieRanks(view);   // 같은 횟수면 같은 번호(올림픽 방식) — 번호와 금색 줄이 같은 값을 본다
  const rows = view.map((x, i) => {
    const isMe = keyOf(x.gubun, x.sosok, x.sebu, x.name) === myKey;
    const n = viewRanks[i];
    return `<div class="rank-row ${n <= 3 ? "top" : ""} ${isMe ? "me" : ""} ${x.liveNow ? "live" : ""}">
      <span class="rk-no">${medal(n)}</span>
      <span class="rk-name">${x.liveNow ? `<i class="rk-dot" aria-label="지금 암송 중"></i>` : ""}${x.name}</span>
      <span class="rk-so">${soLabel(x)}</span>
      <span class="rk-cnt">${x.count.toLocaleString("ko-KR")}회</span>
      ${chip(x, i, isMe)}
    </div>`;
  }).join("");

  // 지금 함께하고 있는 분이 있으면 그것부터 알린다 — 초록 점이 무슨 뜻인지도 여기서 알게 된다
  const liveCount = view.filter((x) => x.liveNow).length;
  const liveHtml = liveCount
    ? `<p class="rank-live-line"><i class="rk-dot"></i> 지금 <b>${liveCount}명</b>이 함께 암송하고 있어요</p>`
    : "";
  // 열 머리글 — 「회」가 무엇이고 👏를 눌러도 되는지 목록 첫 줄부터 알 수 있게(자세한 것은 맨 아래).
  // ⚠️ 응원할 수 없을 때(자물쇠 줄이 뜨는 때·비로그인)는 「눌러」를 뺀다 — 못 누르는데
  //    누르라고 적으면 그 자리에서 사실이 아닌 말이 된다.
  // ⚠️ 오른쪽 두 칸은 .rk-cnt·.rk-cheer 와 폭을 맞춰야 열이 어긋나지 않는다(style.css 에서 함께 둔다).
  const headHtml = `<div class="rank-head" aria-hidden="true">
      <span class="rh-who">이름 · 소속</span>
      <span class="rh-cnt">도전 횟수</span>
      <span class="rh-cheer">${canGive ? "눌러 응원" : "응원"}</span>
    </div>`;

  // 맨 아래 뜻풀이 — 교구 순위와 같은 .rank-note 자리다. 「회」의 기준도 거기와 같다
  // (v2_ranking 은 mode 를 안 가리고 sum(cnt) 한다 — 암송·도전·복습이 모두 들어간다).
  // 셋째 줄이 중요하다: 하루 초반엔 대부분 줄이 locked 로 흐려져 👏 열이 장식처럼 보인다.
  // 넷째 줄은 목록 안 내 줄 칩이 아니라 「내 순위」 바의 👏를 가리킨다(명단은 거기서만 펼쳐진다).
  const noteHtml = `<p class="rank-note left">
      <span class="rn-l"><b>🏆 횟수</b>는 암송 · 도전 · 복습을 <b>모두 합한 수</b>예요 (외운 구절 수가 아니에요)</span>
      <span class="rn-l"><b>👏</b> 다른 분 줄의 👏를 누르면 응원이 전해져요 — 하루에 한 분당 한 번, 다시 누르면 취소돼요</span>
      <span class="rn-l rn-sub">오늘 기록이 아직 없는 분의 👏는 흐리게 보여요</span>
      ${u ? `<span class="rn-l rn-sub">나를 응원해 주신 분들 이름은 맨 위 「내 이름」 줄 아래에 보여요 — 그 줄의 👏를 누르면 접혀요</span>` : ""}
      ${narrowOn
        ? `<span class="rn-l rn-sub">지금은 ${soName} 안에서만 보고 있어요${me ? ` — 전체에서는 <b>${meRank}</b>위예요` : ""}. 👏 수는 전체에서 받은 것이에요</span>`
        : ""}
    </p>`;

  // 「N명 참여」는 칩 줄의 왼쪽 라벨이 흡수했다(.rank-more 를 더 그리지 않는다).
  body.innerHTML = scopeHtml + myHtml + lockHtml + liveHtml + headHtml +
    `<div class="rank-list">${rows}</div>` + noteHtml;

  const goTest = document.getElementById("rk-go-test");
  if (goTest) goTest.addEventListener("click", renderSummary);
  // ⚠️ 이 인덱스는 chip(x, i, isMe) 가 심은 것과 **같은 배열**(view)을 가리켜야 한다.
  //    한쪽만 고치면 엉뚱한 분께 응원이 간다.
  body.querySelectorAll("[data-rkact]").forEach((btn) => btn.addEventListener("click", () =>
    toggleRankCheer(view[+btn.dataset.rkact], btn, canGive)));
  const mrc = document.getElementById("mr-cheer");
  if (mrc) mrc.addEventListener("click", () => toggleMyCheerers(mrc, r));
  // 나를 응원해 주신 분 명단은 처음부터 펼쳐 둔다(2026-10-14 친구 「본인을 응원한 사람은 기본으로 보여주는 게」) — 👏를 누르면 접힌다.
  //   받은 응원이 없으면 단추가 꺼져 있어 펼칠 것이 없다. 범위 칩으로 다시 그릴 때는 받아 둔 명단을 쓴다(_myCheerersCache).
  if (mrc && myCheers > 0) toggleMyCheerers(mrc, r);
  wireRankScope(r, data);
}

// 범위 칩 배선 — ⚠️ #rk-scope 안으로만 한정한다.
//    .rank-mode button 전역 수집(wireRankMode)과 절대 섞지 않는다.
// ⚠️ 서버를 다시 부르지 않는다 — 받아 둔 data 로 그리기만 다시 한다.
function wireRankScope(r, data) {
  const box = document.getElementById("rk-scope");
  if (!box) return;
  box.querySelectorAll("button[data-s]").forEach((b) => b.addEventListener("click", () => {
    const v = b.dataset.s;
    // 잠긴 칩(같은 소속 2명 이하) — 목록은 그대로 두고 안내 줄을 짚어 까닭을 보여 준다.
    // 고른 뜻은 기억해 둔다(성도님이 직접 누른 것이다) — 3명이 넘는 기간으로 가면 그때 좁혀진다.
    if (b.getAttribute("aria-disabled") === "true") {
      rankScope = v;
      try { localStorage.setItem(RANK_SCOPE_KEY, v); } catch {}
      box.classList.remove("rs-flash");
      void box.offsetWidth; // 연달아 눌러도 다시 깜박이게
      box.classList.add("rs-flash");
      return;
    }
    if (v === rankScope) return;
    rankScope = v;
    // ⚠️ 성도님이 **직접 누른 것만** 저장한다(게이트가 강제로 켠 「전체」는 저장하지 않는다).
    try { localStorage.setItem(RANK_SCOPE_KEY, v); } catch {}
    drawRankingBody(r, data);
    // 133줄이 8줄로 줄면 아래를 보던 분이 빈 화면을 본다. 목록 맨 위로 되돌린다.
    const sc = document.querySelector(".rank-screen");
    if (sc) sc.scrollIntoView({ block: "start" });
  }));
}

// 「내 순위」의 👏 = 나를 응원한 사람 명단(다시 누르면 접힘).
// 서버는 부른 사람 본인 것만 돌려준다 — 남의 명단은 물어볼 길이 없다.
// 받아 둔 명단 — 처음부터 펼쳐 두므로(drawRankingBody) 범위 칩으로 다시 그릴 때마다 서버를 다시 부르지 않게. 화면에 새로 들어오면(renderRanking) 비운다.
let _myCheerersCache = null;   // { key: "사람|시작|끝", names }
async function toggleMyCheerers(btn, r) {
  const box = document.getElementById("mr-names");
  if (!box) return;
  if (!box.hidden) { box.hidden = true; btn.classList.remove("open"); return; }
  box.hidden = false;
  btn.classList.add("open");
  const key = myUserId() + "|" + (r.from || "") + "|" + (r.to || "");
  let names = _myCheerersCache && _myCheerersCache.key === key ? _myCheerersCache.names : null;
  if (!names) {
    box.innerHTML = '<div class="rx-names-top"><span class="rx-names-msg">불러오는 중…</span></div>';
    try { names = (await api.rankCheerers(myUserId(), r.from, r.to)).list || []; }
    catch (e) { box.innerHTML = '<div class="rx-names-top"><span class="rx-names-msg">이름을 불러오지 못했어요.</span></div>'; return; }
    _myCheerersCache = { key, names };
  }
  // 서버는 응원 한 건에 이름 하나를 준다 — 날이 쌓이면 같은 이름이 거듭되므로 사람별로 묶어 「이름(횟수)」로 보인다.
  //   많이 응원한 분부터. 횟수가 같으면 서버 차례(최근 응원 먼저)가 남는다.
  const counts = new Map();
  names.forEach((n) => counts.set(n, (counts.get(n) || 0) + 1));
  const people = [...counts].sort((a, b) => b[1] - a[1]);
  box.innerHTML = '<div class="rx-names-top"><span class="rx-names-e">👏</span>' +
    (people.length
      ? '<span class="rx-names-l">' + people.map(([n, c]) => `${boardEsc(n)}(${c})`).join(" · ") + '</span>'
      : '<span class="rx-names-msg">아직 받은 응원이 없어요.</span>') + '</div>';
}

// 👏 칩 = 응원 주기/취소. 칩은 이 일만 한다.
async function toggleRankCheer(x, btn, canGive) {
  if (!canGive) {
    appAlert("오늘 말씀을 한 번이라도 암송하면<br>서로 응원할 수 있어요. 🔥");
    return;
  }
  // 이미 준 응원을 무르는 건 언제나 된다. 새로 주는 것만 받는 쪽 조건을 본다.
  if (!x.iCheered && !x.activeToday) {
    appAlert("오늘 말씀을 암송한 성도님께<br>응원할 수 있어요. 🙌");
    return;
  }
  // 주기도 취소도 묻지 않고 바로 한다. 칩이 이 일만 하므로 잘못 누를 여지가 적고,
  // 다시 누르면 그 자리에서 되돌아간다.
  const on = !x.iCheered;
  btn.disabled = true; // 연타로 두 번 보내지 않도록
  const ok = await giveRankCheer(x, on);
  btn.disabled = false;
  if (!ok) return;
  btn.classList.toggle("on", x.iCheered);
  btn.innerHTML = "👏" + (x.cheers ? `<b>${x.cheers}</b>` : "");
  btn.setAttribute("aria-label", x.iCheered ? "응원 취소" : "응원하기");
}

// 응원 주기/취소 — 서버가 자격을 다시 검사하므로, 거절되면 그 문구를 그대로 보여준다.
// 성공하면 순위를 통째로 다시 받지 않고 x와 칩만 고친다. '전체' 기간은 challenge_log를
// 전부 집계하므로(한 사람만 수천 건), 누를 때마다 다시 받으면 버튼이 멈춘 것처럼 느려진다.
// 응원할 수 있다는 것은 오늘이 조회 기간 안이라는 뜻이라(canGive), ±1 계산이 화면에
// 보이는 숫자와 어긋나지 않는다.
async function giveRankCheer(x, on) {
  const u = loadUser();
  if (!u || !u.user_id) { appAlert("로그인하시면 응원할 수 있어요."); return false; }
  let d;
  try { d = await api.rankCheer(x.gubun, x.sosok, x.sebu, x.name, u.user_id, boardWho(), on); }
  catch (e) { appAlert("응원을 저장하지 못했어요.<br>" + boardEsc(e && e.message ? e.message : e)); return false; }
  if (!d || !d.ok) { appAlert(boardEsc((d && d.error) || "응원하지 못했어요.")); return false; }
  x.iCheered = on;
  x.cheers = Math.max(0, (x.cheers || 0) + (on ? 1 : -1));
  return true;
}

// ---- 순위/내참여 모드 전환 바 ----
function rankModeBar(active) {
  return `<div class="rank-mode">
    <button class="${active === "rank" ? "on" : ""}" data-m="rank">🏆 개인</button>
    <button class="${active === "gu" ? "on" : ""}" data-m="gu">⛪ 교구</button>
    <button class="${active === "mine" ? "on" : ""}" data-m="mine">📅 내 참여</button>
  </div>`;
}
// ── 🏆 도전 순위 A안(2026-10-14 친구 「1안 — 짜임 그대로 · A 옷」 · 샘플 자료/design/2026-10-14-ranking-sample · 스위치 MEMO_LAYOUT —
//   도전 바로 다음 화면이라 같은 문). 개인 · 교구 · 내 참여 세 탭이 함께(.rank-screen.rk-a) — 탭 줄 · 기간 칸 · 주간/월간은 회색 판 위 흰 칸 ·
//   그림 글자 → 선 아이콘 · 제목 왼쪽 맞춤 · 내 순위는 흰 카드 남색 테두리 · 목록 줄은 흰 줄(1~3등 옅은 금색 · 내 줄 옅은 남색).
//   목록 · 응원 · 범위 칩 · 기록 배선은 그대로(옷만). wireRankMode 가 세 화면 모두에서 부른다.
const RK_MODE_ICON = { rank: "user", gu: "church", mine: "calendar" };
function applyRankA() {
  if (memoVariant() !== "a") return;
  const scr = document.querySelector("#app .rank-screen");
  if (!scr || scr.classList.contains("rk-a")) return;
  scr.classList.add("rk-a");
  let mode = "rank";
  scr.querySelectorAll(".rank-mode button").forEach((b) => {
    if (b.classList.contains("on")) mode = b.dataset.m;
    setStripEmoji(b);
    b.insertAdjacentHTML("afterbegin", haSvg(RK_MODE_ICON[b.dataset.m] || "user", "rk-ic"));
  });
  const t = scr.querySelector(".rank-title");
  if (t) { setStripEmoji(t); t.insertAdjacentHTML("afterbegin", haSvg(mode === "rank" ? "trophy" : RK_MODE_ICON[mode], "rk-tic")); }
}
function wireRankMode() {
  applyRankA();   // 순위 A안(위 주석) — 세 탭 모두 여기를 지난다
  document.querySelectorAll(".rank-mode button").forEach((b) =>
    b.addEventListener("click", () => {
      if (b.dataset.m === "mine") return renderMyRecord();
      if (b.dataset.m === "gu") return renderGuRanking();
      renderRanking();
    })
  );
}

// ---- 교구별 순위 ----
function renderGuRanking(range) {
  const r = range || rankRangeFor("yday"); // 개인 순위와 같은 기본값(전일~당일)
  const u = loadUser();
  const appEl = document.getElementById("app");
  // 조회 조건은 개인 순위와 동일(같은 탭 + 날짜 직접 지정)
  const tabs = [["today", "오늘"], ["yday", "전일~당일"], ["week", "이번주"], ["all", "전체"]];
  appEl.innerHTML = `
    <div class="rank-screen">
      ${rankModeBar("gu")}
      <h2 class="rank-title">⛪ 교구별 순위</h2>
      <div class="rank-filter" id="gk-filter">
        ${tabs.map(([k, l]) => `<button data-k="${k}" class="${r.key === k ? "on" : ""}">${l}</button>`).join("")}
      </div>
      <div class="rank-dates">
        <input type="date" id="gk-from" value="${r.from || ""}" />
        <span class="rd-sep">~</span>
        <input type="date" id="gk-to" value="${r.to || ""}" />
        <button class="rd-go" id="gk-go">조회</button>
      </div>
      <div id="gu-body"><p class="rank-msg">불러오는 중...</p></div>
    </div>
    <button class="home-fab" id="gk-back" aria-label="첫 화면으로">${homeFabLabel(u)}</button>`;
  window.scrollTo(0, 0); // 이전 화면의 스크롤 위치가 남지 않도록
  document.getElementById("gk-back").addEventListener("click", renderSummary);
  wireRankMode();
  document.getElementById("gk-filter").querySelectorAll("button").forEach((b) =>
    b.addEventListener("click", () => renderGuRanking(rankRangeFor(b.dataset.k)))
  );
  document.getElementById("gk-go").addEventListener("click", () => {
    const from = document.getElementById("gk-from").value;
    const to = document.getElementById("gk-to").value;
    renderGuRanking({ key: "custom", from, to });
  });
  loadGuRankingBody(r);
}

async function loadGuRankingBody(r) {
  const body = document.getElementById("gu-body");
  const u = loadUser();
  const data = await api.guRanking(r.from, r.to).catch(() => ({ ok: false }));
  if (!data || !data.ok) { body.innerHTML = `<p class="rank-msg err">순위를 불러오지 못했습니다.</p>`; return; }

  const list = data.list || [];
  if (!list.length) {
    body.innerHTML = `<p class="rank-msg">아직 기록이 없어요.<br>우리 교구가 첫 주인공이 되어보세요! 🔥</p>`;
    return;
  }
  const medal = (n) => (n === 1 ? "🥇" : n === 2 ? "🥈" : n === 3 ? "🥉" : n);
  const myGu = u && u.type === "교구" ? u.gu : null;

  const guRanks = tieRanks(list);   // 합계가 같으면 같은 순위(올림픽 방식 · 2026-10-14)
  const rows = list.map((x, i) => `
    <div class="rank-row ${guRanks[i] <= 3 ? "top" : ""} ${x.gu === myGu ? "me" : ""}">
      <span class="rk-no">${medal(guRanks[i])}</span>
      <span class="rk-name">${x.gu}</span>
      <span class="rk-so">${x.people}명</span>
      <span class="rk-cnt">${x.count.toLocaleString("ko-KR")}회</span>
    </div>`).join("");

  const total = list.reduce((s, x) => s + x.count, 0);
  // 성도는 교구를 하나만 가지므로 교구별 인원을 더하면 곧 전체 참여 인원(중복 없음)
  const people = list.reduce((s, x) => s + x.people, 0);
  body.innerHTML = `<div class="rank-list">${rows}</div>` +
    `<p class="rank-more">${list.length}개 교구 · 총 참여 <b>${people}명</b> · 총 <b>${total.toLocaleString("ko-KR")}회</b></p>` +
    `<p class="rank-note">암송 · 도전 · 복습을 <b>모두 합한 횟수</b>예요 🙌</p>`;
}

// ---- 내 참여(주간/월간 달력) ----
function mdLabel(d) { return (d.getMonth() + 1) + "/" + d.getDate(); }
function weekRange(anchor) {
  const a = new Date(anchor); a.setHours(0, 0, 0, 0);
  const start = new Date(a); start.setDate(a.getDate() - a.getDay()); // 일요일
  const end = new Date(start); end.setDate(start.getDate() + 6);
  return { start, end };
}
function monthRange(anchor) {
  const start = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const end = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
  return { start, end };
}
function shiftPeriod(s, dir) {
  const a = new Date(s.anchor);
  if (s.mode === "week") a.setDate(a.getDate() + 7 * dir);
  else a.setMonth(a.getMonth() + dir);
  return { mode: s.mode, anchor: a };
}
async function callMyDays(u, from, to) {
  if (!u || !u.user_id) return { ok: false };
  return api.mydays(u.user_id, from, to); // { ok, days:{ymd:count} }
}

function renderMyRecord(state) {
  const s = state || { mode: "week", anchor: new Date() };
  const u = loadUser();
  const appEl = document.getElementById("app");
  appEl.innerHTML = `
    <div class="rank-screen">
      ${rankModeBar("mine")}
      <h2 class="rank-title">📅 나의 말씀 암송 참여</h2>
      <div class="myrec-ctrl">
        <div class="myrec-toggle">
          <button data-md="week" class="${s.mode === "week" ? "on" : ""}">주간</button>
          <button data-md="month" class="${s.mode === "month" ? "on" : ""}">월간</button>
        </div>
        <div class="myrec-nav">
          <button id="mr-prev">◀</button>
          <span id="mr-label">…</span>
          <button id="mr-next">▶</button>
        </div>
      </div>
      <div id="myrec-body"><p class="rank-msg">불러오는 중...</p></div>
    </div>
    <button class="home-fab" id="rk-back" aria-label="첫 화면으로">${homeFabLabel(u)}</button>`;
  window.scrollTo(0, 0); // 이전 화면의 스크롤 위치가 남지 않도록
  document.getElementById("rk-back").addEventListener("click", renderSummary);
  wireRankMode();
  appEl.querySelectorAll(".myrec-toggle button").forEach((b) =>
    b.addEventListener("click", () => renderMyRecord({ mode: b.dataset.md, anchor: s.anchor }))
  );
  document.getElementById("mr-prev").addEventListener("click", () => renderMyRecord(shiftPeriod(s, -1)));
  document.getElementById("mr-next").addEventListener("click", () => renderMyRecord(shiftPeriod(s, 1)));
  loadMyRecord(s);
}

async function loadMyRecord(s) {
  const u = loadUser();
  const body = document.getElementById("myrec-body");
  const label = document.getElementById("mr-label");
  const { start, end } = s.mode === "week" ? weekRange(s.anchor) : monthRange(s.anchor);
  label.textContent = s.mode === "week"
    ? `${mdLabel(start)} ~ ${mdLabel(end)}`
    : `${start.getFullYear()}년 ${start.getMonth() + 1}월`;
  if (!u) { body.innerHTML = `<p class="rank-msg">로그인 정보가 없습니다.</p>`; return; }
  const data = await callMyDays(u, ymdKo(start), ymdKo(end)).catch(() => ({ ok: false }));
  if (!data || !data.ok) { body.innerHTML = `<p class="rank-msg err">기록을 불러오지 못했습니다.</p>`; return; }
  body.innerHTML = renderCalendar(start, end, data.days || {}, s.mode);
}

// 공휴일(빨강) — 2026년 대한민국 공휴일. 필요 시 여기 날짜를 추가/수정하세요.
const HOLIDAYS = new Set([
  "2026-01-01",                             // 신정
  "2026-02-16", "2026-02-17", "2026-02-18", // 설날 연휴
  "2026-03-01", "2026-03-02",               // 삼일절(+대체)
  "2026-05-05",                             // 어린이날
  "2026-05-24", "2026-05-25",               // 부처님오신날(+대체)
  "2026-06-06",                             // 현충일
  "2026-08-15", "2026-08-17",               // 광복절(+대체)
  "2026-09-24", "2026-09-25", "2026-09-26", // 추석 연휴
  "2026-10-03", "2026-10-05",               // 개천절(+대체)
  "2026-10-09",                             // 한글날
  "2026-12-25",                             // 성탄절
]);
function dayColorClass(d, key) {
  const dow = d.getDay();
  if (HOLIDAYS.has(key) || dow === 0) return "sun"; // 일요일·공휴일 빨강
  if (dow === 6) return "sat";                       // 토요일 파랑
  return "";
}

function renderCalendar(start, end, days, mode) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const dates = [];
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) dates.push(new Date(d));

  let participated = 0, missed = 0, total = 0;
  const cell = (d) => {
    const key = ymdKo(d);
    const cnt = days[key] || 0;
    const isFuture = d > today;
    const isToday = d.getTime() === today.getTime();
    let cls = "mc-cell";
    let mark = "";
    if (isFuture) { cls += " future"; mark = ""; }
    else {
      total++;
      if (cnt > 0) { cls += " done"; participated++; mark = `<div class="mc-cnt">✅ ${cnt}</div>`; }
      else { cls += " miss"; missed++; mark = `<div class="mc-cnt miss">·</div>`; }
    }
    if (isToday) cls += " today";
    return `<div class="${cls}"><div class="mc-day ${dayColorClass(d, key)}">${d.getDate()}</div>${mark}</div>`;
  };

  const head = `<div class="mc-week-head">${["일","월","화","수","목","금","토"].map((w, i) => `<span class="${i === 0 ? "sun" : i === 6 ? "sat" : ""}">${w}</span>`).join("")}</div>`;
  let cellsHtml = "";
  if (mode === "month") {
    const lead = new Date(start).getDay();
    cellsHtml = Array.from({ length: lead }, () => `<div class="mc-cell blank"></div>`).join("");
  }
  cellsHtml += dates.map(cell).join(""); // cell() 실행 중 카운터 집계

  const summary = `<div class="mc-summary">참여 <b class="done">${participated}일</b> · 미참여 <b class="miss">${missed}일</b> <span class="mc-sub">(지난 ${total}일 기준)</span></div>`;
  return summary + head + `<div class="mc-grid">${cellsHtml}</div>`;
}

// ------------------------------------------------------------
// 새 버전 자동 감지 → '새로고침' 배너
//   실행 중 app.js 버전(캐시된 index.html의 <script> ?v=)과
//   서버 최신 index.html(no-store)의 app.js ?v= 를 비교. 다르면 배너.
//   '새로고침'은 브라우저 HTTP 캐시(약 10분)를 우회하려 캐시버스트 URL로 재진입 + SW 캐시 정리.
// ------------------------------------------------------------
let _updateBannerShown = false;
let _updateLastCheck = 0;
const UPDATE_SEEN_KEY = "update-seen";     // 이미 새로고침하거나 닫은 버전
const UPDATE_QUIET_MS = 30 * 60 * 1000;    // 그 뒤 30분은 다시 조르지 않는다
function currentAppVersion() {
  const s = document.querySelector('script[src*="app.js"]');
  const m = s && s.src.match(/[?&]v=([^&"']+)/);
  return m ? m[1] : null;
}
// 새로고침을 눌렀는데도 브라우저 캐시(max-age 10분) 때문에 옛 index.html이 다시
// 열릴 수 있다. 그때마다 배너를 또 띄우면 성도는 같은 안내를 계속 받는다.
function updateSeen(v) {
  try { localStorage.setItem(UPDATE_SEEN_KEY, JSON.stringify({ v: v, t: Date.now() })); } catch (e) {}
}
function updateMuted(v) {
  try {
    const o = JSON.parse(localStorage.getItem(UPDATE_SEEN_KEY) || "null");
    return !!(o && o.v === v && Date.now() - o.t < UPDATE_QUIET_MS);
  } catch (e) { return false; }
}
function checkForUpdate() {
  if (_updateBannerShown) return;
  if (Date.now() - _updateLastCheck < 60000) return;   // 앱을 오갈 때마다 묻지 않게
  _updateLastCheck = Date.now();
  const cur = currentAppVersion();
  if (!cur) return;
  fetch("index.html", { cache: "no-store" })
    .then((r) => (r.ok ? r.text() : Promise.reject()))
    .then((html) => {
      const m = html.match(/app\.js\?v=([^"'&]+)/);
      const fresh = m ? m[1] : null;
      if (fresh && fresh !== cur && !updateMuted(fresh)) showUpdateBanner(fresh);
    })
    .catch(() => {});
}
function showUpdateBanner(fresh) {
  if (_updateBannerShown || document.getElementById("update-banner")) return;
  _updateBannerShown = true;
  const bar = document.createElement("div");
  bar.id = "update-banner";
  bar.innerHTML =
    `<span class="ub-text">🔄 새 버전이 나왔어요</span>` +
    `<button class="ub-btn" id="ub-refresh">새로고침</button>` +
    `<button class="ub-x" id="ub-close" aria-label="닫기">✕</button>`;
  document.body.appendChild(bar);
  requestAnimationFrame(() => bar.classList.add("show"));
  document.getElementById("ub-refresh").addEventListener("click", async () => {
    updateSeen(fresh);
    const btn = document.getElementById("ub-refresh");
    if (btn) { btn.disabled = true; btn.textContent = "받는 중…"; }
    // 새 주소로 들어가도 옛 내용이 캐시에 남아 있을 수 있다 —
    // cache:"reload"로 먼저 갈아 끼운 뒤 들어간다.
    try {
      await Promise.all([
        fetch("app.js?v=" + fresh, { cache: "reload" }),
        fetch("style.css?v=" + fresh, { cache: "reload" }).catch(() => {}),
        fetch("index.html", { cache: "reload" }).catch(() => {}),
      ]);
    } catch (e) {}
    try { if (window.caches) await caches.keys().then((ks) => Promise.all(ks.map((k) => caches.delete(k)))); } catch (e) {}
    const base = location.pathname.replace(/index\.html$/, "");
    location.replace(base + "?u=" + Date.now()); // 캐시버스트 URL → 서버 최신 index.html
  });
  document.getElementById("ub-close").addEventListener("click", () => {
    updateSeen(fresh);                 // 닫았으면 그 버전은 더 묻지 않는다
    bar.classList.remove("show");
    setTimeout(() => bar.remove(), 250);
    _updateBannerShown = false;
  });
}
setTimeout(checkForUpdate, 4000); // 시작 몇 초 뒤 1회
document.addEventListener("visibilitychange", () => { if (!document.hidden) checkForUpdate(); }); // 앱 복귀 시
// 💬 카톡 묵상 — 다시 보일 때 연결 상태를 새로 받는다(아이폰 앱은 카카오 동의가 사파리에서 끝나 앱이 모른다 · 로그인 · 칸이 보일 때만)
//   상태를 쓰는 자리가 있을 때만 — 첫 화면 띠 · 묵상 창 단추(KM_ENTRY_*) · 열린 설정(#km-setting 은 renderSettings 안에만 있고 화면을 옮기면 #app 째 사라진다)
//   설정 → 켜기 → 사파리 동의 → 「앱으로 돌아가기」면 앱은 설정 그대로라 여기서 받아야 「꺼져 있어요 [켜기]」가 남지 않는다(최종 검토 고침 B 검토 반영 front-4)
document.addEventListener("visibilitychange", () => { if (!document.hidden && loadUser() && (KM_ENTRY_HOME || KM_ENTRY_MED || document.getElementById("km-setting")) && kmSlotShown()) refreshKmState(); });

if (!routeKakaoCard()) promptOpenExternal();   // 카톡 카드에서 온 길(?kk=1)이 먼저 — 아니면 카톡 안 브라우저 넘기기
loadVerses();
