// ============================================================
// 💬 카톡으로 묵상 받기(2026-12-24) — api 의 한 영역
//   설계 docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md · SQL supabase/kakao_memo.sql · 노트 docs/notes/kakao-memo.md(T24)
//   액션 넷(kmStatus · kmStart · kmFinish · kmOff)은 index.ts 의 switch 가 kmAction 으로 넘긴다 · 내부 둘(kmDaily · kmPurge)은
//   index.ts 의 감싸개(internalKakaoMemoDaily · internalKakaoMemoPurge)가 x-internal-key 를 본 뒤 부른다 — 처리 함수는 순수 구간 아래(T10~T12).
//   ⚠️ 파일 전체를 타입 표기 없는 JS 문법으로 쓴다 — tests/kakao-memo-pure.test.cjs · tests/kakao-memo-api.test.cjs 가 node:vm 에 올린다(Deno 는 .ts 로 읽어도 그대로 돈다).
//   ⚠️ index.ts 를 들여오지 않는다(들머리와 고리 — tests/api-split.test.cjs). import 도 없다 — 도우미는 KM_DEPS 로 받는다.
//   ⚠️ 역슬래시 문자를 한 글자도 쓰지 않는다 — 정규식 대신 글자 코드 · split/join 으로 거른다(껍데기를 거쳐 풀린 적이 있다 — ministry-view.ts 머리).
//   ⚠️ db 는 늘 deps.db 로 부른다(맨 이름 db 는 tests/api-split.test.cjs ⑤ 가 잡는다) · deps 를 구조 분해하지 않는다(deps.kstDay(…) 꼴).
//   ⚠️ _shared.ts 의 이름(db · kstDay · widgetYmd · ymdDayNumber …)을 줄 머리에서 다시 선언하지 않는다(tests/api-split.test.cjs ③) — 날짜 셈은 kmYmdDay.
//   ⚠️ 카카오 연결 끊기 · 어드민 키 로그아웃 주소를 이 파일에 쓰지 않는다 — 그 사람의 이 앱(「성경말씀 암송 (고척교회)」) 연결 전체를 지워 동의 · 회원 앱이 앞으로 쓸 카카오 기능까지 지운다.
//      끄기 · 보호자 확인 안 한 어린 부서 정리 · 확인 메시지 거절 · 계정 지우기 · 거두기는 모두 talk_message 동의 철회(/v2/user/revoke/scopes) + 우리 줄 삭제다
//      (tests/kakao-memo-pure.test.cjs ① 이 두 주소 글자가 없는지 본다).
//   ⚠️ user_id · 카카오 토큰(access · refresh) · 카카오 회원번호는 어떤 응답 · 로그 · push_log 에도 싣지 않는다.
//   ⚠️ 이 기능은 「알림」이 아니다(copy-truth) — 「나와의 채팅」 방에 와 있는 묵상 · 알림 소리는 나지 않는다.
//   앞단(액션마다 다르다 — KM_FRONT · T10): kmStatus · kmOff = user_id 꼴 · 사람(문 ✗) / kmStart = 꼴 · 사람 · 문 · 보호자 확인 안 한 어린 부서(앱 전체 · 카톡 판 확인 가운데 늦은 것이 없거나 KM_GUARDIAN_SINCE 앞 — 옛 확인은 guardian-renew · T20c · users 는 읽기만 · since 가 비었거나 미래면 어린 부서는 closed · T23 고침 3) · 확인 번호 /
//         kmFinish = state 의 uid 로 문 · 사람 · 보호자 확인 안 한 어린 부서(state 의 g 도 판정에 · 확인 번호 ✗). 문이 없거나 표가 없으면 닫힘 · off 로 조용히(코드만 먼저 main 에 들어가도 아무 일이 없게).
// ============================================================

// ── 카톡 묵상 — 순수 함수 (여기부터) ──
//   tests/kakao-memo-pure.test.cjs · tests/kakao-memo-bg.test.cjs 가 이 구간만 잘라(export 를 떼고) node:vm 에서 돌린다 — 타입 표기 · import 를 넣지 말 것.
//   vm 맥락에 넣어 주는 것: crypto · TextEncoder · TextDecoder · atob · btoa · AbortSignal · URLSearchParams(빈 맥락에는 없다 · Deno 에는 늘 있다).
export const KM_CONFIG_KEY = "kakaoMemoOpen";
export const KM_BATCH = 20;                // 한 번에 잡는 수(SQL kakao_memo_claim 의 p_limit)
export const KM_CONCURRENCY = 5;           // 동시에 보내는 수
export const KM_FETCH_TIMEOUT_MS = 8000;   // 카카오 fetch 하나의 한도(AbortSignal.timeout)
export const KM_RUN_BUDGET_MS = 100000;    // 회차가 새 분을 시작하는 한도 — 잡혔지만 시작 못 한 분은 10분 뒤 풀려 05:20 회차가 잡는다
export const KM_DESC_MAX = 60;             // 카드 설명 글자 수(코드 포인트) — 넘으면 자르고 「…」
export const KM_STATE_TTL_MS = 900000;     // state 15분
export const KM_BREAKER = { first: 10, person: 5 };   // 처리한 분이 10명 이상일 때만 판정 — 처음 10명 가운데 5명 이상이 「사람 끊김」이면 앱 전체 문제로 보고 멈춘다(10명이 안 되면 판정하지 않는다)
// 앱 pushEnv()(js/push.js)가 돌려주는 아홉 값 — 이 밖이면 "pc"(tests/kakao-memo-pure.test.cjs ② 가 push.js 와 맞댄다)
export const KM_ENVS = ["ios-app", "kakao", "inapp", "ios-home", "ios-browser", "android-app", "samsung", "android", "pc"];
// 카드 · 확인 메시지 링크 · 그림 — 개발도 운영 주소다(개발 · 운영이 같은 앱 — 그 앱 「제품 링크 관리 › 웹 도메인」의 주소 · localhost 가 아니다)
export const KM_SITE = "https://gocheok.onlybible.kr";
export const KM_KAUTH = "https://kauth.kakao.com";   // 인가 · 토큰
export const KM_KAPI = "https://kapi.kakao.com";     // 회원번호 · 보내기 · 동의 철회

// 문(app_config kakaoMemoOpen) — "on" 모두 · "test" 🧪 시험 참여자 · 그 밖(없음 · 빈 값 · 문자열 "true" · 모르는 값)은 닫힘
export function kmGate(value, isTester) {
  if (value === "on") return true;
  if (value === "test") return isTester === true;
  return false;
}
// 문 값을 셋으로 — 매일 회차가 "on"(모두 · p_all) · "test"(명단 · p_only) · ""(닫힘)를 가른다
export function kmDoor(value) {
  return value === "on" || value === "test" ? value : "";
}
// 앱이 보낸 env — 아홉 값 밖이면 "pc"(콜백 페이지 「돌아가기」 단추를 가르는 데만 쓴다)
export function kmEnv(v) {
  return typeof v === "string" && KM_ENVS.indexOf(v) >= 0 ? v : "pc";
}
// ── 암호(설계 ④) — 시크릿 KAKAO_MEMO_ENC_KEY(32바이트 무작위 값의 base64)에서 HKDF 로 키 둘(state · token) · AES-GCM 256 · IV 12바이트 무작위 ──
//   AAD: state = "km-state|{판}" · 토큰 = "km-token|{판}|{user_id}" — 다른 줄 · 다른 용도의 암호문을 옮겨 붙이면 풀리지 않는다.
//   키 바꾸기: KAKAO_MEMO_KEY_VER(지금 판) + KAKAO_MEMO_ENC_KEY_PREV(옛 판 · 읽기만) — 판이 다른 줄 · state 는 PREV 로 푼다. 봉하기는 늘 지금 판.

// 시크릿 묶음 — 넷(REST 키 · 클라이언트 시크릿 · 리다이렉트 · 암호화 키) 중 하나라도 없거나 암호화 키가 32바이트가 아니면 null(= no-key).
//   getEnv(이름) → 글자(KM_DEPS.env — 없으면 ""). KEY_VER 는 비면 1 · 1~32767 정수 글자가 아니면 null. PREV 는 32바이트가 아니면 버린다("").
export function kmConf(getEnv) {
  const g = (k) => { const v = typeof getEnv === "function" ? getEnv(k) : ""; return typeof v === "string" ? v.trim() : ""; };
  const rest = g("KAKAO_MEMO_REST_KEY"), secret = g("KAKAO_MEMO_CLIENT_SECRET"), redirect = g("KAKAO_MEMO_REDIRECT"), cur = g("KAKAO_MEMO_ENC_KEY");
  if (!rest || !secret || !redirect || !kmKeyOk(cur)) return null;
  const vs = g("KAKAO_MEMO_KEY_VER") || "1";
  const ver = Number(vs);
  if (!Number.isInteger(ver) || ver < 1 || ver > 32767 || String(ver) !== vs) return null;
  const pv = g("KAKAO_MEMO_ENC_KEY_PREV");
  return { rest, secret, redirect, ke: { cur, ver, prev: kmKeyOk(pv) ? pv : "" } };
}
function kmKeyOk(b64) {
  if (!b64) return false;
  try { return kmUnB64(b64).length === 32; } catch (_) { return false; }
}
export function kmB64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}
export function kmUnB64(s) {
  const bin = atob(String(s));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
// base64url — state 는 주소에 실린다(+ / = 없이)
export function kmB64u(bytes) {
  return kmB64(bytes).split("+").join("-").split("/").join("_").split("=").join("");
}
export function kmUnB64u(s) {
  let t = String(s).split("-").join("+").split("_").join("/");
  while (t.length % 4) t += "=";
  return kmUnB64(t);
}
// HKDF-SHA256(salt 빈 값 · info "km-{용도}-v{판}") → AES-GCM 256 키. purpose 는 "state" · "token" 만.
export async function kmDeriveKey(rawB64, purpose, ver) {
  if (purpose !== "state" && purpose !== "token") throw new Error("km-purpose");
  const base = await crypto.subtle.importKey("raw", kmUnB64(rawB64), "HKDF", false, ["deriveKey"]);
  return await crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: new TextEncoder().encode("km-" + purpose + "-v" + ver) },
    base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
// 판에 맞는 원본 키 — 지금 판이면 cur · 아니면 prev(없으면 "")
//   ⚠️ KAKAO_MEMO_ENC_KEY_PREV 는 판을 바꾼 뒤 61일 넘게 둔다(정리가 옛 판 줄을 다 지울 때까지) — 일찍 지우면 옛 판 줄은 풀 수 없어 매일 회차가 건너뛴다(system:decrypt · undec:N · 토큰 그대로 — PREV 를 되돌리면 이어진다).
//   ⚠️ KAKAO_MEMO_ENC_KEY 를 바꾸면 KAKAO_MEMO_KEY_VER 도 함께 올린다 — 판은 그대로 키만 바꾸면 그 뒤 연결한 줄만 풀리고 옛 줄은 건너뛴다(끊김 차단기가 막는다 · kmDaily 끝).
function kmRawFor(ke, ver) {
  if (!ke || typeof ke !== "object") return "";
  return ver === ke.ver ? (ke.cur || "") : (ke.prev || "");
}
// state = "{판}.{iv}.{암호문}"(base64url) — 안은 {uid, env, iat} (+ g). 주소 · 카카오 서버 · 사파리 기록에 user_id 가 보이지 않는다.
//   g = 보호자가 카톡 보호자 확인 판에서 확인한 때(ISO · kmStart 의 다시 받기 갈래만 · T20c) — 시각으로 읽히는 글일 때만 싣는다. kmFinish 가 판정과 kakao_memo_link(p_guardian)에 쓴다.
export async function kmSealState(st, ke) {
  const o = st && typeof st === "object" ? st : {};
  const plain = { uid: String(o.uid || ""), env: kmEnv(o.env), iat: Number(o.iat) || 0 };
  if (typeof o.g === "string" && o.g && !Number.isNaN(Date.parse(o.g))) plain.g = o.g;
  const body = JSON.stringify(plain);
  const key = await kmDeriveKey(ke.cur, "state", ke.ver);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: new TextEncoder().encode("km-state|" + ke.ver) }, key, new TextEncoder().encode(body));
  return ke.ver + "." + kmB64u(iv) + "." + kmB64u(new Uint8Array(ct));
}
// → {uid, env, iat} (+ 봉할 때 g 가 있었으면 g) · 꼴이 틀리거나 못 풀면 {error:"bad-state"} · 15분이 지나면 {error:"expired", env}(풀리긴 했으니 env 만 — 콜백 페이지의 돌아가기 단추 · uid · iat · g 는 싣지 않는다)
//   (되쓰기 iat < connected_at 은 kmFinish 가 본다)
export async function kmOpenState(s, ke, nowMs) {
  const bad = { error: "bad-state" };
  if (typeof s !== "string" || s.length > 2000) return bad;
  const parts = s.split(".");
  if (parts.length !== 3) return bad;
  const ver = Number(parts[0]);
  if (!Number.isInteger(ver) || ver < 1 || String(ver) !== parts[0]) return bad;
  const raw = kmRawFor(ke, ver);
  if (!raw) return bad;
  let o = null;
  try {
    const iv = kmUnB64u(parts[1]);
    if (iv.length !== 12) return bad;
    const key = await kmDeriveKey(raw, "state", ver);
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData: new TextEncoder().encode("km-state|" + ver) }, key, kmUnB64u(parts[2]));
    o = JSON.parse(new TextDecoder().decode(pt));
  } catch (_) { return bad; }
  if (!o || typeof o !== "object" || typeof o.uid !== "string" || !o.uid || typeof o.iat !== "number" || !isFinite(o.iat)) return bad;
  const at = Number(nowMs);
  if (o.iat > at + 60000) return bad;
  if (at - o.iat > KM_STATE_TTL_MS) return { error: "expired", env: kmEnv(o.env) };
  const out = { uid: o.uid, env: kmEnv(o.env), iat: o.iat };
  if (typeof o.g === "string" && o.g && !Number.isNaN(Date.parse(o.g))) out.g = o.g;
  return out;
}
// refresh token → {enc, iv, ver}(base64 · 표 kakao_memo_links 의 token_enc · token_iv · key_ver)
export async function kmSealToken(refresh, uid, ke) {
  if (typeof refresh !== "string" || !refresh) throw new Error("km-token-empty");
  const key = await kmDeriveKey(ke.cur, "token", ke.ver);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: new TextEncoder().encode("km-token|" + ke.ver + "|" + uid) }, key, new TextEncoder().encode(refresh));
  return { enc: kmB64(new Uint8Array(ct)), iv: kmB64(iv), ver: ke.ver };
}
// 표 한 줄 → refresh token. 못 풀면 던진다 — 매일 회차는 그 줄을 건너뛰고 끝에서 판(key_ver)별로 가른다(같은 판에서 푼 줄이 더 많으면 그 줄만 끊김 decrypt · 아니면 건너뛰기만 system:decrypt · undec:N — 토큰 그대로).
export async function kmOpenToken(row, uid, ke) {
  const r = row && typeof row === "object" ? row : {};
  const ver = Number(r.key_ver);
  const raw = kmRawFor(ke, ver);
  if (!raw || !Number.isInteger(ver)) throw new Error("km-token-key");
  const iv = kmUnB64(r.token_iv);
  if (iv.length !== 12) throw new Error("km-token-iv");
  const key = await kmDeriveKey(raw, "token", ver);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData: new TextEncoder().encode("km-token|" + ver + "|" + uid) }, key, kmUnB64(r.token_enc));
  return new TextDecoder().decode(pt);
}

// ── 카카오에 보내는 글 ──
// 카드 그림 크기 — app.js MED_BG 의 묵상 그림 45장이 모두 1080×1350(4:5) · tests/kakao-memo-pure.test.cjs ④ 가 파일 머리를 읽어 지킨다
export const KM_IMG = { w: 1080, h: 1350 };

// 인가 주소 — ⚠️ 늘 scope=talk_message(이 앱에서 talk_message 는 [이용 중 동의]라 scope 를 빼면 메시지 동의를 묻지 않는다).
//   redirect_uri 는 시크릿 KAKAO_MEMO_REDIRECT 글자 그대로(code 교환 때도 같은 글자) · 다른 칸(prompt 등)은 싣지 않는다.
export function kmAuthUrl(conf, state) {
  const q = new URLSearchParams({ response_type: "code", client_id: conf.rest, redirect_uri: conf.redirect, scope: "talk_message", state: String(state) });
  return KM_KAUTH + "/oauth/authorize?" + q.toString();
}
// 동의 철회 본문(POST /v2/user/revoke/scopes · application/x-www-form-urlencoded · Bearer 사용자 토큰) — talk_message 하나뿐
export function kmRevokeForm() {
  return "scopes=" + encodeURIComponent('["talk_message"]');
}
// 한 줄로 — NFC · 줄바꿈 · 탭 · 제어 글자 · NBSP · 전각 빈칸은 빈칸 하나로 · 앞뒤 · 겹친 빈칸 정리(글자가 아니면 "")
function kmFlat(raw) {
  if (typeof raw !== "string") return "";
  let out = "";
  let gap = false;
  for (const ch of raw.normalize("NFC")) {
    const c = ch.codePointAt(0);
    if (c <= 32 || c === 127 || c === 160 || c === 12288) { gap = out.length > 0; continue; }
    if (gap) { out += " "; gap = false; }
    out += ch;
  }
  return out;
}
// 카드 설명 — 피드는 제목+설명 합쳐 4줄까지라 KM_DESC_MAX(60) 자(코드 포인트)에서 자르고 「…」
export function kmDesc(text) {
  const cps = Array.from(kmFlat(text));
  return cps.length > KM_DESC_MAX ? cps.slice(0, KM_DESC_MAX).join("").trim() + "…" : cps.join("");
}
// 「오늘의 묵상」 피드 카드 — med = getTodayMeditation({}) 응답(heading · question · message 만 읽는다) · bg = kmDayBg 가 고른 그림 이름.
//   ⚠️ 이름 · 소속 · 설교 제목은 넣지 않는다. 카드 · 단추 모두 web_url · mobile_web_url 둘 다 ?w=kmed(앱 getWidgetTarget 이 받는 값).
export function kmFeedTemplate(med, bg) {
  const m = med && typeof med === "object" ? med : {};
  const heading = kmFlat(m.heading);
  const url = KM_SITE + "/?w=kmed";
  return {
    object_type: "feed",
    content: {
      title: heading ? "🌿 오늘의 묵상 · " + heading : "🌿 오늘의 묵상",
      description: kmDesc(kmFlat(m.question) || m.message),
      image_url: KM_SITE + "/img/share/" + String(bg) + ".webp",
      image_width: KM_IMG.w,
      image_height: KM_IMG.h,
      link: { web_url: url, mobile_web_url: url },
    },
    buttons: [{ title: "묵상 펴 보기", link: { web_url: url, mobile_web_url: url } }],
  };
}
// 연결 직후 확인 메시지(텍스트 템플릿 · 200자 안 · link 필수) — 설계 「카드」 끝 글 그대로 · 단추 「앱 열기」(/)
export function kmWelcomeTemplate() {
  return {
    object_type: "text",
    text: "✅ 카톡으로 묵상 받기가 켜졌어요. 이제부터 묵상이 준비된 날 새벽 5시 무렵 오늘의 묵상이 이 『나와의 채팅』에 와요. 알림 소리는 나지 않아요. 끄기: 앱 설정 > 카톡으로 묵상 받기",
    link: { web_url: KM_SITE + "/", mobile_web_url: KM_SITE + "/" },
    button_title: "앱 열기",
  };
}

// ── 카카오 결과 나누기(설계 「카카오 결과 나누기」 표) — HTTP 상태가 아니라 kauth 의 error · error_code, kapi 의 code 로 ──
//   입력 r = { status, body, err } — body 는 JSON 으로 읽은 것(못 읽으면 null) · err = "timeout"(AbortSignal.timeout — 요청 뒤) · "network"(연결 전 — 요청이 가지 않았다) ·
//      "lost"(그 밖의 던짐 — 보낸 뒤 끊겼을 수 있다) · null — 던짐 나누기는 kmThrowKind(최종 검토 daily-2)
//   → { kind, reason, code } — kind: ok · person(사람 끊김 · reason token | scope | not-talk-user) · system(회차 멈춤 · 경보 · 토큰 그대로) ·
//      temp(일시 — 잡힌 채 두면 05:20 회차가) · unknown(보낸 뒤 시간 초과 · 보낸 뒤 끊김(lost) — 도착 모름 · 두 통 막기로 보낸 것으로 친다) · other(그 밖 — 줄 그대로 · note 에 코드별 건수)
//   code 는 note 에 싣는 짧은 글자(카카오 오류 코드 · 없으면 "http{상태}") — 토큰 · 회원번호 · 카카오가 보낸 설명 글은 들어가지 않는다.
function kmRes(kind, reason, code) {
  return { kind, reason: reason || "", code: kmSafeCode(code) };
}
// note 에 싣는 코드 — 영문 · 숫자 · - · _ 만 20자까지
function kmSafeCode(v) {
  let out = "";
  for (const ch of String(v == null ? "" : v)) {
    const c = ch.charCodeAt(0);
    if ((c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 45 || c === 95) out += ch;
    if (out.length >= 20) break;
  }
  return out;
}
// fetch 가 던진 것 나누기(kmFetch) → "timeout"(한도 — 요청 뒤 · 도착 모름) · "network"(연결 전 — 요청이 가지 않았다) · "lost"(그 밖 — 보낸 뒤 끊겼을 수 있다 · 도착 모름)
//   연결 전으로 확실한 꼴만 network — Deno fetch(hyper)가 연결 단계에서 내는 글: client error (Connect) · error trying to connect · tcp connect error · dns error · failed to lookup address · Connection refused.
//   그 밖(connection closed before message completed · reset 등)은 lost — 보내기는 「모름 = 보낸 것으로」 · 토큰 갱신은 그대로 일시(최종 검토 daily-2). 던진 글은 어디에도 적지 않는다.
const KM_PRE_CONNECT = ["client error (connect)", "error trying to connect", "tcp connect error", "dns error", "failed to lookup address", "connection refused"];
export function kmThrowKind(e) {
  const n = e && e.name ? String(e.name) : "";
  if (n === "TimeoutError" || n === "AbortError") return "timeout";
  const m = String(e && typeof e === "object" ? (e.message == null ? "" : e.message) : (e == null ? "" : e)).toLowerCase();
  for (const p of KM_PRE_CONNECT) if (m.indexOf(p) >= 0) return "network";
  return "lost";
}
// 토큰 갱신(POST kauth /oauth/token · grant_type=refresh_token)
export function kmClassifyRefresh(r) {
  const o = r && typeof r === "object" ? r : {};
  if (o.err === "timeout" || o.err === "network" || o.err === "lost") return kmRes("temp", "", o.err);   // 갱신은 던짐 꼴과 상관없이 일시(다시 해도 두 통이 되지 않는다)
  const st = Number(o.status) || 0;
  const b = o.body && typeof o.body === "object" ? o.body : {};
  if (st === 200 && typeof b.access_token === "string" && b.access_token) return kmRes("ok", "", "");
  const ec = typeof b.error_code === "string" ? b.error_code : "";
  const er = typeof b.error === "string" ? b.error : "";
  if (ec === "KOE237" || st === 429) return kmRes("temp", "", ec || "http429");            // 요청 많음
  if (st >= 500) return kmRes("temp", "", ec || er || "http" + st);
  if (er === "invalid_grant" || ec === "KOE322") return kmRes("person", "token", ec || er);  // 그분 토큰이 끝남 — broken_at(토큰은 7일 뒤 정리 때 줄째)
  return kmRes("system", "", ec || er || "http" + st);   // invalid_client(KOE010 · KOE101) · unauthorized_client · KOE004 · 그 밖 KOE · 모르는 꼴
}
const KM_SEND_TEMP = [-1, -7, -10, -603, -9798];
// 보내기(POST kapi /v2/api/talk/memo/default/send)
export function kmClassifySend(r) {
  const o = r && typeof r === "object" ? r : {};
  if (o.err === "timeout") return kmRes("unknown", "", "timeout");   // 요청을 보낸 뒤 — 도착을 모른다
  if (o.err === "lost") return kmRes("unknown", "", "lost");         // 연결 전이 확실하지 않은 던짐(보낸 뒤 끊김 · reset) — 도착을 모른다 = 보낸 것으로(두 통보다 하루 빠짐 · 최종 검토 daily-2)
  if (o.err === "network") return kmRes("temp", "", "network");      // 연결 전 망 오류(kmThrowKind) — 요청이 가지 않았다
  const st = Number(o.status) || 0;
  const b = o.body && typeof o.body === "object" ? o.body : {};
  if (st === 200 && b.result_code === 0) return kmRes("ok", "", "");
  const raw = b.code;
  const code = typeof raw === "number" ? raw : (typeof raw === "string" && raw.trim() !== "" && isFinite(Number(raw)) ? Number(raw) : null);
  if (code === -401) return kmRes("person", "token", "-401");
  if (code === -402) return kmRes("person", "scope", "-402");
  if (code === -501) return kmRes("person", "not-talk-user", "-501");
  if (code === -5) return kmRes("system", "", "-5");   // 권한 없음 — 앱 단위(「제한된 기능」 · 정책 신호일 수 있다 → 친구에게)
  if (code !== null && KM_SEND_TEMP.indexOf(code) >= 0) return kmRes("temp", "", String(code));
  if (st >= 500 || st === 429) return kmRes("temp", "", code !== null ? String(code) : "http" + st);
  return kmRes("other", "", code !== null ? String(code) : "http" + st);   // -2 템플릿 오류 등
}
// 차단기 — 처리한 분이 KM_BREAKER.first(10)명 이상일 때만 판정한다(스펙 「처음 10명 가운데 5명」). 그 처음 10명 가운데 「사람 끊김」이 5명 이상이면 앱 전체 문제(회차를 멈추고 그 끊김 표시는 하지 않는다).
//   10명이 안 되면 판정하지 않는다 — 연결한 분이 적을 때(시험 단계) 5명이 정말 끊어도 끊김 표시를 할 수 있어야 한다.
export function kmBreaker(kinds) {
  const list = Array.isArray(kinds) ? kinds : [];
  if (list.length < KM_BREAKER.first) return false;
  let p = 0;
  for (let i = 0; i < KM_BREAKER.first; i++) if (list[i] === "person") p++;
  return p >= KM_BREAKER.person;
}
// push_log note — "run:a · state:ran · cleaned:0 · … · remaining:0"(+ 있을 때만 system:{코드} · breaker:1 · cleanfail:1 · decrypt:{건수} · undec:{건수} · budget:1 · othercode:{코드}={건수}) · 건수 · 코드만 · 300자 안.
//   decrypt = 풀 수 없어 끊김으로 적은 줄 수 · undec = 풀 수 없지만 끊김 차단기에 걸려 건너뛰기만 한 줄 수(토큰 그대로 · system:decrypt 와 함께) ·
//   budget = 시간 한도로 잡기 고리를 멈춤(아직 잡지 않은 분이 있을 수 있다 — remaining 은 잡힌 분만 센다)(최종 검토 고침 A · 검토 반영).
//   그 밖 코드 하나가 잡은 수(total)의 절반을 넘으면 system:other{코드} 를 붙인다 — 회차 ok 는 kmNoteGet(note, "system") · "breaker" 가 비었을 때만.
export function kmRunNote(c) {
  const o = c && typeof c === "object" ? c : {};
  const num = (v) => { const n = Math.floor(Number(v)); return isFinite(n) && n > 0 ? n : 0; };
  const parts = ["run:" + (o.run === "b" ? "b" : "a"), "state:" + (kmSafeCode(o.state) || "ran")];
  for (const k of ["cleaned", "broken", "temp", "unknown", "other", "guardian", "changed", "savefail", "remaining"]) parts.push(k + ":" + num(o[k]));
  let sys = kmSafeCode(o.system);
  const total = num(o.total);
  const oc = o.othercode && typeof o.othercode === "object" ? o.othercode : {};
  const ocParts = [];
  for (const k of Object.keys(oc)) {
    const code = kmSafeCode(k), n = num(oc[k]);
    if (!code || !n) continue;
    ocParts.push("othercode:" + code + "=" + n);
    if (!sys && total > 0 && n * 2 > total) sys = "other" + code;
  }
  if (sys) parts.push("system:" + sys);
  if (o.breaker === true || o.breaker === 1) parts.push("breaker:1");
  if (o.cleanfail === true || o.cleanfail === 1) parts.push("cleanfail:1");
  if (num(o.decrypt)) parts.push("decrypt:" + num(o.decrypt));
  if (num(o.undec)) parts.push("undec:" + num(o.undec));
  if (o.budget === true || o.budget === 1) parts.push("budget:1");
  return parts.concat(ocParts).join(" · ").slice(0, 300);
}
// note 에서 key 의 값(첫 번째) — 없으면 ""
export function kmNoteGet(note, key) {
  if (typeof note !== "string" || !key) return "";
  const head = key + ":";
  for (const p of note.split(" · ")) if (p.indexOf(head) === 0) return p.slice(head.length);
  return "";
}

// ── 그날 그림 — app.js 의 MED_BG_OPEN · MED_BG · medDayLook(사진 고르기만)을 옮긴 사본 ──
//   ⚠️ 사본이다 — app.js 의 표 · 고르기 · 문을 고치면 tests/kakao-memo-bg.test.cjs 가 빨개진다(800일 맞대기 · 표 같음 · 문 같음). 그때 여기를 같이 고친다.
//   getTodayMeditation 은 dayNumber 를 주지 않는다 → kmDayBg(kmYmdDay(med.date)).
export const KM_BG_OPEN = true;   // app.js MED_BG_OPEN 사본 — false 면 그날 그림 대신 늘 KM_BG.all[0](앱도 그날 그림을 안 보인다)
export const KM_BG = {
  all: ["bg-dawn", "card-suneung-1", "bg-sea", "card-suneung-3", "bg-lake", "card-suneung-5", "card-suneung-6", "card-suneung-8",
        "card-birthday-2", "card-wedding-2", "card-comfort-1", "card-newyear-1"],
  spring: ["bg-blossom", "card-newstart-3", "card-birthday-1", "card-newstart-1", "card-wedding-1", "card-comfort-3", "card-healing-2"],
  summer: ["bg-lavender", "card-healing-1", "card-newstart-2", "card-comfort-2", "card-healing-3", "card-healing-2"],
  autumn: ["bg-maple", "bg-persimmon", "card-suneung-2", "bg-wheat", "bg-basket", "card-suneung-4"],
  winter: ["card-suneung-9", "card-christmas-2", "card-suneung-7", "card-christmas-3", "card-newyear-3", "card-christmas-1", "card-suneung-10", "card-newyear-2"],
  christmas: ["card-christmas-4", "card-christmas-1", "card-christmas-6", "card-christmas-2", "card-christmas-8", "card-christmas-3",
              "card-christmas-5", "card-christmas-9", "card-christmas-7", "card-christmas-10"],
};
// "YYYY-MM-DD" → 1970-01-01 부터 센 날 수(app.js kstDayNumber · _shared.ts 의 날 수 셈과 같다 — 그 이름은 다시 선언할 수 없어 새 이름) · 꼴이 틀리거나 없는 날이면 null
export function kmYmdDay(ymd) {
  if (typeof ymd !== "string" || ymd.length !== 10 || ymd.charCodeAt(4) !== 45 || ymd.charCodeAt(7) !== 45) return null;
  for (const i of [0, 1, 2, 3, 5, 6, 8, 9]) { const c = ymd.charCodeAt(i); if (c < 48 || c > 57) return null; }
  const ms = Date.UTC(Number(ymd.slice(0, 4)), Number(ymd.slice(5, 7)) - 1, Number(ymd.slice(8, 10)));
  if (new Date(ms).toISOString().slice(0, 10) !== ymd) return null;   // 2월 30일 · 13월은 넘어간 날이 되어 글자가 달라진다
  return Math.floor(ms / 86400000);
}
// 그날의 그림 이름 — app.js medDayLook(day).bg 와 같은 셈(철 사진과 사계절 사진을 번갈아 · 11/23~12/31 은 성탄 그림만 · 철이 바뀐 첫날 어제와 겹치면 하나 앞)
export function kmDayBg(day) {
  if (!KM_BG_OPEN || !Number.isInteger(day)) return KM_BG.all[0];
  const zip = (a, b) => { const out = []; for (let i = 0; i < Math.max(a.length, b.length); i++) { if (i < a.length) out.push(a[i]); if (i < b.length) out.push(b[i]); } return out; };
  const poolOf = (x) => {
    const dt = new Date(x * 86400000), m = dt.getUTCMonth() + 1, d = dt.getUTCDate();
    return ((m === 11 && d >= 23) || m === 12) ? KM_BG.christmas
      : zip(m >= 3 && m <= 5 ? KM_BG.spring : m >= 6 && m <= 8 ? KM_BG.summer : m >= 9 && m <= 11 ? KM_BG.autumn : KM_BG.winter, KM_BG.all);
  };
  const at = (n, x) => ((x % n) + n) % n;
  const p = poolOf(day), q = poolOf(day - 1);
  let i = at(p.length, day);
  if (p[i] === q[at(q.length, day - 1)]) i = at(p.length, i - 1);
  return p[i];
}
// ── 매일 감시(monitor · 07:12) — 순수 판정 · index.ts monitor 가 부른다(T14) ──
//   v = { gate, readError, links, rows } — gate: 문이 열렸나(true 만 열림) · readError: 연결 수나 push_log 를 못 읽었나 ·
//   links: 보낼 수 있는 연결 수(토큰 있음 · 끊김 아님 · test 면 명단 안) · rows: 오늘(KST) kakao-daily 줄 { sent, failed, total, note, sent_at } 시각 오름차순.
//   → 경보 글들([] = 조용) · 건수 · 코드만(이름 · 계정 번호 없음).
//   ⚠️ T14 monitor 는 문이 닫혀 있어도 · 연결이 0 이어도 오늘 kakao-daily 줄을 읽어 rows 로 넘긴다(정리 실패 경보 cleanfail 때문). 그 밖 경보는 문이 닫히거나 연결이 0 이면 조용하다.
//   ⚠️ 연결이 한 명도 없으면 조용하다 — 문을 연 첫날 · 크론을 걸기 전 · 아무도 안 켰을 때 헛경보가 없게(dutyRemindProblems 의 「흔적이 생긴 뒤부터」 꼴).
export function kmMonitorProblems(v) {
  const o = v && typeof v === "object" ? v : {};
  // 정리 실패(cleanfail)는 문 · 연결 수와 상관없이 먼저 가른다 — 정리는 늘 먼저 도니 문이 닫혔거나 연결이 0 이어도 7일 · 60일 약속이 어겨질 수 있다(헛경보 없음 — 함수가 실제로 실패했을 때만 note 에 붙는다)
  const rowsAll = Array.isArray(o.rows) ? o.rows.filter((r) => r && typeof r === "object") : [];
  const cleanMsg = rowsAll.some((r) => kmNoteGet(typeof r.note === "string" ? r.note : "", "cleanfail") === "1")
    ? ["💬 카톡 묵상 — 정리(끊긴 줄 7일 · 오래된 줄 60일 지우기)가 실패했어요 — 살필 곳: DB 함수 kakao_memo_cleanup · api 로그"] : [];
  // 풀 수 없어 끊김으로 적은 줄(decrypt:N · 최종 검토 daily-5) — 오늘 회차들을 합쳐 한 번. 적은 줄은 끊김이라 연결 수에서 빠지니 연결 수 · 문과 상관없이 알린다(실제로 적었을 때만 note 에 붙는다)
  //   끊김은 같은 판(key_ver)에서 다른 줄이 더 많이 풀렸을 때만 적는다(차단기 · 검토 반영) — 키 · 판 · PREV 를 잘못 넣은 경우는 아래 「건너뛰었습니다」(undec)로 온다. 그래서 여기 살필 곳은 그 줄 쪽이다.
  let decN = 0;
  for (const r of rowsAll) { const d = Math.floor(Number(kmNoteGet(typeof r.note === "string" ? r.note : "", "decrypt"))); if (isFinite(d) && d > 0) decN += d; }
  const always = cleanMsg.concat(decN > 0
    ? ["💬 카톡 묵상 — " + decN + "줄을 풀 수 없어 끊김으로 표시했습니다(같은 판의 다른 줄은 풀렸습니다 · 그분들은 앱에서 다시 연결해야 받습니다) — 살필 곳: 계정 합치기 · api 로그(잘못 끊겼으면 7일 안에 docs/notes/kakao-memo.md 「끊김 되살리기」)"] : []);
  if (o.gate !== true) return always;
  if (o.readError) return ["💬 카톡 묵상 — 연결 · 회차 기록을 읽지 못했습니다(kakao_memo_links · push_log) — 표가 있는지 · api 로그를 확인하세요"].concat(always);
  const links = Math.floor(Number(o.links));
  if (!(links > 0)) return always;
  const rows = Array.isArray(o.rows) ? o.rows.filter((r) => r && typeof r === "object") : [];
  if (!rows.length) return ["💬 카톡 묵상 — 오늘 새벽 회차 기록이 없습니다(보낼 연결 " + links + "명) — 크론(kakao-memo-5 · kakao-memo-5b)과 Vault 키(edu_remind_service_key)를 확인하세요"];
  const num = (x) => { const n = Math.floor(Number(x)); return isFinite(n) && n > 0 ? n : 0; };
  const noteOf = (r) => (typeof r.note === "string" ? r.note : "");
  const sys = [], stuck = [];
  let breaker = false, sentLive = 0, totalLive = 0, total = 0, broken = 0;
  for (const r of rows) {
    const nt = noteOf(r), state = kmNoteGet(nt, "state"), s = kmNoteGet(nt, "system");
    if (s && sys.indexOf(s) < 0) sys.push(s);
    if (state === "breaker" || kmNoteGet(nt, "breaker") === "1") breaker = true;
    if ((state === "no-key" || state === "tester-read-fail") && stuck.indexOf(state) < 0) stuck.push(state);
    if (state !== "not-ready") { sentLive += num(r.sent); totalLive += num(r.total); }
    total += num(r.total);
    broken += num(kmNoteGet(nt, "broken"));
  }
  const out = [];
  // system: 칸에는 회차를 멈춘 코드와, kmRunNote 가 붙인 other{코드}(그 밖 코드 하나가 잡은 수의 절반을 넘음 · 회차는 끝까지 돌았다)가 함께 온다 — 글을 가른다
  //   decrypt 는 회차를 멈추지 않는다(풀 수 없는 줄만 건너뛰고 다른 분은 보냈을 수 있다 · 검토 반영) — 「멈췄습니다」에서 빼고 건너뛴 줄 수(undec)로 따로 알린다
  //   연결이 적으면(그 판에서 푼 줄이 없거나 못 푼 수 ≥ 푼 수) 키가 맞아도 그 줄만 깨진 경우(계정 합치기 경합)가 이 글로 온다 — 그 갈래도 글에 둔다(최종 검토 고침 C)
  const hard = sys.filter((c) => c.indexOf("other") !== 0 && c !== "decrypt"), many = sys.filter((c) => c.indexOf("other") === 0);
  // 건너뛴 줄 수 — 05:20 회차가 같은 줄을 다시 잡으니 더하지 않고 큰 쪽 · undec 칸이 없는 옛 줄(system:decrypt 만)이면 줄 수 없이
  let undecN = 0;
  for (const r of rows) undecN = Math.max(undecN, num(kmNoteGet(noteOf(r), "undec")));
  const undecMsg = undecN > 0 || sys.indexOf("decrypt") >= 0
    ? ["💬 카톡 묵상 — " + (undecN > 0 ? undecN + "줄을" : "몇 줄을") + " 풀 수 없어 건너뛰었습니다(끊김으로 적지 않았고 토큰은 그대로입니다 · 다른 분은 보냈을 수 있습니다) — 살필 곳: api 시크릿 KAKAO_MEMO_ENC_KEY · KAKAO_MEMO_KEY_VER · KAKAO_MEMO_ENC_KEY_PREV(키를 되돌리면 다음 회차부터 다시 받습니다) · 키가 맞다면 그 줄만 깨진 것일 수 있습니다(연결이 적을 때 · 계정 합치기 — 그때는 그분께 앱에서 끄고 다시 연결해 달라고 부탁합니다)"] : [];
  if (hard.length) {
    // 살필 곳을 코드에 맞춘다 — door-read · med · claim · read · sent-write · guardian-del · broken-write · throw 는 DB · 코드 쪽(카카오 콘솔을 볼 일이 아니다) · 그 밖(KOE… · refresh-… · send-5)은 카카오 콘솔 · api 시크릿
    const dbStops = ["door-read", "med", "claim", "read", "sent-write", "guardian-del", "broken-write", "throw"];
    const where = [];
    if (hard.some((c) => dbStops.indexOf(c) < 0)) where.push("카카오 콘솔 · api 시크릿");
    if (hard.some((c) => dbStops.indexOf(c) >= 0)) where.push("DB · api 로그");
    out.push("💬 카톡 묵상 — 시스템 오류로 회차가 멈췄습니다(코드 " + hard.join(", ") + ") — 살필 곳: " + where.join(" / ") + "(토큰은 그대로 있습니다)");
  }
  out.push(...undecMsg);
  if (many.length) out.push("💬 카톡 묵상 — 같은 카카오 오류가 잡은 수의 절반을 넘었습니다(코드 " + many.join(", ") + ") — 카드 템플릿(kmFeedTemplate) · 그림 주소 · api 로그를 확인하세요(회차는 끝까지 돌았습니다)");
  out.push(...always);
  if (breaker) out.push("💬 카톡 묵상 — 처음 10명 가운데 5명 이상이 끊김으로 나와 회차를 멈췄습니다(차단기) — 카카오 쪽에서 바뀐 것이 있는지 확인하세요");
  for (const st of stuck) out.push("💬 카톡 묵상 — 오늘 회차가 " + st + " 로 끝났습니다(보낼 연결 " + links + "명) — " + (st === "no-key" ? "api 시크릿(KAKAO_MEMO_*)" : "시험 참여자 명단(ministryTesters)") + "을 확인하세요");
  if (sentLive === 0 && totalLive > 0) out.push("💬 카톡 묵상 — 오늘 보낸 것이 0건입니다(잡은 " + totalLive + "명)");
  // 시간 한도 — 마지막 줄의 remaining(잡혔지만 시작 못 한 분) · budget:1(잡기 고리를 시간 한도로 멈춤 — 아직 잡지 않은 분이 있을 수 있다 · 최종 검토 daily-1) — 둘이 함께여도 한 번
  const last = noteOf(rows[rows.length - 1]);
  const rem = num(kmNoteGet(last, "remaining")), more = kmNoteGet(last, "budget") === "1";
  if (rem > 0 || more) {
    const what = rem > 0 ? rem + "명이 남은 채 마지막 회차가 끝났습니다" + (more ? "(아직 잡지 못한 분이 더 있을 수 있습니다)" : "")
      : "마지막 회차의 잡기를 멈췄습니다 — 아직 잡지 못한 분이 있을 수 있습니다";
    out.push("💬 카톡 묵상 — 시간 한도로 " + what + " — 회차를 손으로 한 번 더 부르세요(docs/notes/kakao-memo.md)");
  }
  if (broken >= Math.max(3, total * 0.3)) out.push("💬 카톡 묵상 — 오늘 끊김 " + broken + "건(잡은 " + total + "명) — 동의 철회가 몰렸거나 카카오 쪽 변화일 수 있습니다");
  return out;
}

// 어린 부서 보호자 확인을 인정하는 때(ISO 시각) — 카카오 회원번호 · 토큰 보관이 적힌 개인정보 방침이 운영에 나간 때(친구 12-24 「한 번 더 받기」 · 설계서 끝 절 31).
//   그보다 앞의 확인은 카카오 항목이 없던 안내로 받은 것이라 인정하지 않는다(켤 때 보호자 확인 판에서 한 번 더 — kmFront).
//   빈 값 = 아직 정하지 않음 → 어린 부서는 모두 막힌다(모름은 닫힘 — 앞단은 closed · 매일 회차는 철회 + 삭제). T24 Step 10b 가 방침을 라이브에서 확인한 때 + 6시간 뒤 첫 정시로 채운다("2026-12-28T17:00:00+09:00" 꼴 — KST 정시 · 채운 꼴은 tests/kakao-memo-pure.test.cjs ⑦ 이 본다).
//   ⚠️ 방침이 바뀔 때만 늦춘다 — 늦추면 그 전 확인으로 연결된 어린이 줄은 매일 회차가 철회 + 삭제한다.
export const KM_GUARDIAN_SINCE = "2026-12-25T11:00:00+09:00";

// 막힘 판정 하나 — 어린 부서(needsGuardian)이면서 since 뒤의 보호자 확인(guardian_ok_at)이 없는 분. 앞단 · 매일 회차가 같은 판정.
//   since 가 비었거나 · 확인이 없거나 · 둘 중 하나라도 시각으로 못 읽으면 막힘. 날짜가 아니라 시각으로 견준다(배포 날 아침 옛 안내로 확인한 분을 새 것으로 치지 않게).
export function kmGuardianBlocked(user, needsGuardian, since) {
  if (!user || !needsGuardian(user)) return false;
  const s = typeof since === "string" && since ? Date.parse(since) : NaN;
  const ok = user.guardian_ok_at ? Date.parse(String(user.guardian_ok_at)) : NaN;
  if (Number.isNaN(s) || Number.isNaN(ok)) return true;
  return ok < s;
}

// 다시 받을 수 있는 분 — 어린 부서 · since 가 시각 · 옛 보호자 확인이 있음(since 앞). 확인이 아예 없으면 false(앱의 원래 보호자 확인부터 — 이 판은 앱 전체 동의를 대신하지 않는다).
//   kmFront 는 users 줄(앱 전체 확인)을 그대로 넘기고, 「since 가 지금보다 앞」은 따로 본다(since 가 미래면 다시 받아도 계속 막혀 판이 되풀이된다).
export function kmGuardianRenewable(user, needsGuardian, since) {
  if (!user || !user.guardian_ok_at || !needsGuardian(user)) return false;
  if (typeof since !== "string" || Number.isNaN(Date.parse(since))) return false;
  return kmGuardianBlocked(user, needsGuardian, since);
}

// since 를 쓸 수 있나 — 비지 않음 · 시각으로 읽힘 · 지금(now · ms)보다 앞이거나 같음. 못 쓰면 kmFront 가 어린 부서에 closed(T23 고침 3 F1):
//   그때 guardian(「보호자 확인을 마친 뒤에 쓸 수 있어요」)을 돌려주면 이미 확인을 마친 어린이에게 거짓이고, 미래 since 로 다시 받기 판을 띄우면 판이 되풀이된다.
export function kmSinceReady(since, now) {
  if (typeof since !== "string" || !since) return false;
  const s = Date.parse(since);
  return !Number.isNaN(s) && s <= now;
}

// 셋 가운데 가장 늦은 시각(ISO) — 시각으로 못 읽는 값(없음 · 빈 글 · 엉뚱한 글)은 건너뛰고 하나도 없으면 null.
//   보호자 확인 판정에 쓴다: users.guardian_ok_at(앱 전체 · 처음 한 번) · kakao_memo_links.guardian_ok_at(카톡 판 확인) · state 의 g(T20c 고친 판).
export function kmLatestIso(a, b, c) {
  let best = NaN;
  for (const v of [a, b, c]) {
    if (v == null || v === "") continue;
    const t = Date.parse(String(v));
    if (!Number.isNaN(t) && (Number.isNaN(best) || t > best)) best = t;
  }
  return Number.isNaN(best) ? null : new Date(best).toISOString();
}

// ── 카톡 묵상 — 순수 함수 (여기까지) ──
// ── 카톡 묵상 — 처리 함수 ──
//   index.ts 의 switch 가 case 넷(kmStatus · kmStart · kmFinish · kmOff)을 모아 kmAction(body.action, body, KM_DEPS) 하나로 부른다.
//   내부 둘(internalKakaoMemoDaily · internalKakaoMemoPurge)은 index.ts 감싸개가 x-internal-key 를 본 뒤 kmDaily · kmPurge 를 부른다(이 표에 섞지 않는다).
//   deps = { db, storeUid, needsGuardian, lifeError, ministryTesterIds, getTodayMeditation, fetch, env, now, kstDay } — index.ts 의 KM_DEPS 한 줄.
//   ⚠️ 타입 표기 · import · 역슬래시를 넣지 않는다 — tests/kakao-memo-api.test.cjs · kakao-memo-daily.test.cjs 가 이 파일을 통째로(export 만 떼고) node:vm 에서 가짜 db · 가짜 fetch 로 돌린다.
//   ⚠️ 응답 · 로그 · push_log 어디에도 user_id · 카카오 토큰 · 카카오 회원번호를 싣지 않는다. 카카오 응답 본문은 필요한 칸만 읽고 버린다.
//   ⚠️ 끄기 · 정리 · 거두기는 모두 talk_message 동의 철회(kmRevoke) + 우리 줄 삭제다 — 카카오 연결을 끊는 주소 · 로그아웃 주소는 이 파일에 글자로도 없다.
export const KM_ACTION_NAMES = ["kmStatus", "kmStart", "kmFinish", "kmOff"];

// 액션별 앞단(스펙 「액션과 앞단」 표 · 스펙과 다른 점 5) — door: 문 kakaoMemoOpen · guardian: 보호자 확인 안 한 어린 부서(앱 전체 확인 · 카톡 판 확인 · state g 가운데 가장 늦은 것이 없거나 KM_GUARDIAN_SINCE 앞) · pin: 확인 번호(lifeError)
//   renew: 옛 보호자 확인(KM_GUARDIAN_SINCE 앞)을 보호자 확인 판에서 다시 받는 갈래(kmStart 만 · T20c) — kmFinish 는 다시 받기 갈래가 없다(kmStart 가 state 에 실은 g 로 판정한다).
//   kmStatus · kmOff 는 문과 상관없이 돈다(이미 연결한 분이 문이 닫혀도 · 명단에서 빠져도 끌 수 있게) · 끄기에 확인 번호를 묻지 않는다(남이 끄는 피해는 「안 받게 됨」뿐).
//   kmFinish 는 사파리에 기기 표식이 없어 확인 번호를 보지 않는다(kmStart 에서 봤다) — uid 는 state 에서 온다.
const KM_FRONT = {
  kmStatus: { door: false, guardian: false, renew: false, pin: false },
  kmStart: { door: true, guardian: true, renew: true, pin: true },
  kmFinish: { door: true, guardian: true, renew: false, pin: false },
  kmOff: { door: false, guardian: false, renew: false, pin: false },
};
const KM_LINKS = "kakao_memo_links";
const KM_FORM = { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" };

// 문 — 읽기 실패 · 시험 참여자 명단 실패는 닫힘(「모름」을 「열림」으로 뭉개지 않는다 · 표가 없는 DB 에서도 조용히 닫힘)
async function kmOpenFor(deps, uid) {
  let value = null;
  try {
    const r = await deps.db.from("app_config").select("value").eq("key", KM_CONFIG_KEY).maybeSingle();
    if (r.error) return false;
    value = r.data ? r.data.value : null;
  } catch (_) {
    return false;
  }
  let tester = false;
  if (value === "test" && uid) {
    try { tester = (await deps.ministryTesterIds()).has(uid); } catch (_) { tester = false; }
  }
  return kmGate(value, tester);
}

// 보호자 확인을 인정하는 때 — 시험은 deps.guardianSince 로 넣는다 · 운영 KM_DEPS 에는 없으니 KM_GUARDIAN_SINCE.
function kmGuardianSince(deps) {
  return typeof deps.guardianSince === "string" ? deps.guardianSince : KM_GUARDIAN_SINCE;
}

// 앞단 → { error } 또는 { uid } · 다시 받기를 통과하면 { uid, g }(g = 보호자가 판에서 확인한 지금 · kmStart 가 state 에 싣는다).
//   차례: user_id 꼴 → 문 → 사람(users 줄) → 보호자 확인 안 한 어린 부서 → 확인 번호(KM_FRONT 가 켠 것만).
//   보호자 확인 판정 = users.guardian_ok_at(앱 전체 · 처음 한 번) · 그 사람 kakao_memo_links.guardian_ok_at(카톡 판 확인 · 줄이 있으면) · stateG(kmFinish — state 의 g)
//     가운데 가장 늦은 것(kmLatestIso)이 since 뒤인가. users 만으로 통과하면 줄을 읽지 않는다(끊김 줄에서 다시 연결할 때 또 묻지 않게 줄도 본다).
//   어린 부서 + since 를 못 씀(빈 값 · 시각 아님 · 지금보다 뒤 — kmSinceReady) → closed(확인 기록과 상관없이 · 줄을 읽지 않는다 · T23 고침 3 F1).
//     guardian(「보호자 확인을 마친 뒤에」)은 이미 확인을 마친 어린이에게 거짓이고, 미래 since 로 다시 받으면(g = 지금) 여전히 since 앞이라 판이 되풀이된다.
//   어린 부서 막힘 — renew 갈래(kmStart)이고 다시 받을 수 있으면(앱 전체 확인이 있음): 보호자가 판에서 확인했으면(b.guardian === true)
//   확인 번호를 통과한 뒤 g = 지금을 돌려준다 · 아니면 guardian-renew(화면이 보호자 확인 판을 연다). 그 밖(확인 없음 · kmFinish)은 guardian.
//   ⚠️ users 는 읽기만 한다(친구 원칙 「새 시스템은 기존 표를 읽기만」 · 컨트롤러 12-24) — 카톡 판 확인은 kmFinish 가 kakao_memo_link(p_guardian = g)로 그 사람 줄에만 적는다.
async function kmFront(name, rawUid, b, deps, stateG) {
  const rule = KM_FRONT[name];
  const uid = deps.storeUid(rawUid);
  if (!uid) return { error: "no-user" };
  if (rule.door && !(await kmOpenFor(deps, uid))) return { error: "closed" };
  const r = await deps.db.from("users").select("id,type,bu,grade,guardian_ok_at").eq("id", uid).maybeSingle();
  if (r.error) return { error: "db" };
  if (!r.data) return { error: "no-user" };
  const since = kmGuardianSince(deps);
  if (rule.guardian && deps.needsGuardian(r.data) && !kmSinceReady(since, deps.now())) return { error: "closed" };
  let renew = false;
  if (rule.guardian && kmGuardianBlocked(r.data, deps.needsGuardian, since)) {
    const lr = await deps.db.from(KM_LINKS).select("guardian_ok_at").eq("user_id", uid).maybeSingle();
    if (lr.error) return { error: "db" };
    const late = kmLatestIso(r.data.guardian_ok_at, lr.data ? lr.data.guardian_ok_at : null, stateG);
    if (kmGuardianBlocked(Object.assign({}, r.data, { guardian_ok_at: late }), deps.needsGuardian, since)) {
      const renewable = rule.renew && kmGuardianRenewable(r.data, deps.needsGuardian, since) && Date.parse(since) <= deps.now();   // 뒤 조건은 위 closed 가 이미 걸렀다 — 지키는 줄로 남김
      if (!renewable) return { error: "guardian" };
      if (!b || b.guardian !== true) return { error: "guardian-renew" };
      renew = true;
    }
  }
  if (rule.pin) {
    const le = await deps.lifeError(b);
    if (le) return { error: le };
  }
  return renew ? { uid, g: new Date(deps.now()).toISOString() } : { uid };
}

// 카카오 부르기 하나 → { status, body, err } — err: "timeout"(요청 뒤 시간 초과 · 도착 모름) · "network"(연결 전 망 오류 — 요청이 가지 않았다) · "lost"(그 밖의 던짐 — 보낸 뒤 끊겼을 수 있다) · null. 나누기는 kmThrowKind.
//   fetch 마다 AbortSignal.timeout(KM_FETCH_TIMEOUT_MS). 본문은 JSON 으로만 읽고 어디에도 적지 않는다.
async function kmFetch(deps, url, init) {
  let res;
  try {
    res = await deps.fetch(url, Object.assign({}, init, { signal: AbortSignal.timeout(KM_FETCH_TIMEOUT_MS) }));
  } catch (e) {
    return { status: 0, body: null, err: kmThrowKind(e) };
  }
  let body = null;
  try {
    body = await res.json();
  } catch (e) {
    // 본문을 읽다가 한도(AbortSignal)가 다함 — 요청은 이미 갔다 → timeout(보내기는 「모름」 = 보낸 것으로 · 두 통 막기). 그 밖의 읽기 실패는 본문 없음.
    const n = e && e.name ? String(e.name) : "";
    if (n === "TimeoutError" || n === "AbortError") return { status: Number(res.status) || 0, body: null, err: "timeout" };
    body = null;
  }
  return { status: Number(res.status) || 0, body, err: null };
}

// 토큰 갱신 — 한 회차에 한 사람 한 번만 부른다. → { kind, reason, code, access, refresh }
//   refresh 는 카카오가 새로 준 때만(남은 기간이 짧을 때) 글자가 있다 — 받은 쪽이 보내기 전에 먼저 저장한다.
async function kmRefresh(deps, conf, refresh) {
  const form = "grant_type=refresh_token&client_id=" + encodeURIComponent(conf.rest) +
    "&refresh_token=" + encodeURIComponent(refresh) + "&client_secret=" + encodeURIComponent(conf.secret);
  const r = await kmFetch(deps, KM_KAUTH + "/oauth/token", { method: "POST", headers: KM_FORM, body: form });
  const c = kmClassifyRefresh(r);
  const b = r.body && typeof r.body === "object" ? r.body : {};
  const access = c.kind === "ok" && typeof b.access_token === "string" ? b.access_token : "";
  if (c.kind === "ok" && !access) return { kind: "system", reason: "", code: "no-access", access: "", refresh: "" };
  return {
    kind: c.kind, reason: c.reason || "", code: c.code == null ? "" : c.code, access,
    refresh: c.kind === "ok" && typeof b.refresh_token === "string" ? b.refresh_token : "",
  };
}

// 나에게 보내기 하나 → kmClassifySend 의 { kind, reason, code }
async function kmSend(deps, access, tpl) {
  const r = await kmFetch(deps, KM_KAPI + "/v2/api/talk/memo/default/send", {
    method: "POST",
    headers: Object.assign({ Authorization: "Bearer " + access }, KM_FORM),
    body: "template_object=" + encodeURIComponent(JSON.stringify(tpl)),
  });
  return kmClassifySend(r);
}

// talk_message 동의 철회 하나뿐(kmRevokeForm) — 성공이면 true. 실패해도 던지지 않는다(받는 쪽은 줄을 지우고 계속한다).
async function kmRevoke(deps, access) {
  if (!access) return false;
  const r = await kmFetch(deps, KM_KAPI + "/v2/user/revoke/scopes", {
    method: "POST",
    headers: Object.assign({ Authorization: "Bearer " + access }, KM_FORM),
    body: kmRevokeForm(),
  });
  return r.status === 200 && !r.err;
}

// 비교 후 바꾸기 — 읽은 token_iv 가 그대로인 줄만 바꾼다(그사이 끄기 · 다시 연결이면 0줄 → 받는 쪽이 changed 로 건너뜀). insert · upsert 는 하지 않는다.
//   → 바뀐 줄 수 · DB 오류면 -1
async function kmCas(deps, uid, iv, patch) {
  const row = Object.assign({}, patch, { updated_at: new Date(deps.now()).toISOString() });
  try {
    const r = await deps.db.from(KM_LINKS).update(row).eq("user_id", uid).eq("token_iv", iv).select("user_id");
    if (r.error) return -1;
    return Array.isArray(r.data) ? r.data.length : 0;
  } catch (_) {
    return -1;
  }
}

// 보낸 뒤 sent_on 만 — 비교 후 바꾸기가 0줄(그사이 다시 연결해 token_iv 가 바뀜)일 때 user_id 로만 적는다(같은 날 두 통 막기 · 최종 검토 daily-3).
//   다시 연결은 sent_on 을 그대로 두고 잡기를 비우므로 이것이 없으면 05:20 회차가 그 줄을 다시 잡는다. 줄이 없으면(그사이 끄기) 0줄 — 되살리지 않는다(update 뿐).
//   → 바뀐 줄 수 · DB 오류면 -1
async function kmSentOn(deps, uid, day) {
  try {
    const r = await deps.db.from(KM_LINKS).update({ sent_on: day, updated_at: new Date(deps.now()).toISOString() }).eq("user_id", uid).select("user_id");
    if (r.error) return -1;
    return Array.isArray(r.data) ? r.data.length : 0;
  } catch (_) {
    return -1;
  }
}

// 서버 로그 한 줄(운영은 console.warn · 시험은 deps.warn) — 부르는 쪽이 코드 · 건수만 넘긴다(code · state · 토큰 · user_id · 회원번호 금지). 로그가 실패해도 처리는 이어 간다.
function kmWarn(deps, line) {
  try {
    if (deps && typeof deps.warn === "function") deps.warn(line);
    else console.warn(line);
  } catch (_) { /* 로그 실패는 무시 */ }
}

// 철회에 쓸 access token — 풀기 · 갱신이 안 되면 "" (받는 쪽은 철회 없이 줄을 지운다). 시크릿이 없어도 "".
async function kmAccessForRevoke(deps, conf, row, uid) {
  if (!conf || !row) return "";
  try {
    const refresh = await kmOpenToken(row, uid, conf.ke);
    const t = await kmRefresh(deps, conf, refresh);
    return t.kind === "ok" ? t.access : "";
  } catch (_) {
    return "";
  }
}

// kmStatus — { ok:true, link: "on" | "off" | "broken" } 만. 표가 없거나 못 읽으면 "off"(코드만 먼저 나가도 조용).
async function kmStatus(b, deps) {
  const f = await kmFront("kmStatus", b.user_id, b, deps);
  if (f.error) return { ok: false, error: f.error };
  let link = "off";
  try {
    const r = await deps.db.from(KM_LINKS).select("broken_at").eq("user_id", f.uid).maybeSingle();
    if (!r.error && r.data) link = r.data.broken_at ? "broken" : "on";
  } catch (_) {
    link = "off";
  }
  return { ok: true, link };
}

// kmStart — 카카오 인가 주소(늘 scope=talk_message · state 는 암호문이라 주소 · 카카오 · 사파리 기록에 user_id 가 보이지 않는다). → { ok:true, url }
async function kmStart(b, deps) {
  const f = await kmFront("kmStart", b.user_id, b, deps);
  if (f.error) return { ok: false, error: f.error };
  const conf = await kmConf(deps.env);
  if (!conf) return { ok: false, error: "no-key" };
  const state = await kmSealState({ uid: f.uid, env: kmEnv(b.env), iat: deps.now(), g: f.g }, conf.ke);   // g 는 다시 받기를 통과했을 때만(앞단 · T20c)
  return { ok: true, url: kmAuthUrl(conf, state) };
}

// kmFinish — 고정 콜백 페이지(kakao/)가 카카오에서 받은 code · state · error 를 그대로 넘긴다. 차례(스펙 「kmFinish 순서」):
//   ① 시크릿 없음 → no-key(state 를 풀 키가 없으면 env 도 알 수 없다 — kmStart 가 이미 시크릿을 봤으니 그사이 시크릿을 지운 때뿐이다)
//   ② error 가 오면(동의 화면에서 취소) → state 를 풀 수 있으면(15분이 지났어도) env 와 denied · 아니면 env 없이 denied
//   ③ state 풀기 → bad-state · expired(15분 · env 와 함께)
//   ④ 문 · 사람 · 보호자 확인 안 한 어린 부서(KM_FRONT.kmFinish — 확인 번호는 보지 않는다 · state 의 g 도 판정에 넣는다)
//   ⑤ 되쓰기(iat 가 그 계정 줄의 connected_at 보다 앞) → expired
//   ⑥ code → 토큰(redirect_uri 는 kmStart 의 인가 주소와 같은 글자 conf.redirect) · 실패 exchange(서버 로그 한 줄 — 카카오 error · error_code · HTTP 상태 · 던짐 꼴만 · 최종 검토 server-3)
//   ⑦ scope 에 talk_message 없음 → no-consent(받은 토큰은 버린다 — 철회도 끊기도 하지 않는다)
//   ⑧ /v2/user/me?property_keys=["has_signed_up"] — id 만 읽는다(본문은 저장 · 로그하지 않는다) · 실패 exchange
//   ⑨ kakao_memo_link(p_guardian = state 의 g 또는 null — 카톡 판 확인은 그 사람 줄에만 적는다) → linked-elsewhere 면 그대로 돌려준다(철회하지 않는다 — 다른 계정이 쓰는 동의다)
//   ⑩ 확인 메시지 — 성공 welcome:true · 사람 단위 거절(-401 · -402 · -501)과 -5 는 줄을 지우고 철회 → send-denied(-501 만 not-talk-user)
//      · 그 밖(일시 · 모름 · 그 밖 코드)은 줄을 두고 welcome:false
//   state 가 풀린 뒤의 오류 응답에는 모두 env 를 싣는다(콜백 페이지가 맞는 「돌아가기」를 고르게 — 스펙과 다른 점 14). access_token_info 는 부르지 않는다.
async function kmFinish(b, deps) {
  const conf = await kmConf(deps.env);
  if (!conf) return { ok: false, error: "no-key" };
  const raw = typeof b.state === "string" ? b.state : "";
  if (b.error) {
    const d = raw ? await kmOpenState(raw, conf.ke, deps.now()) : null;
    return { ok: false, error: "denied", ...(d && d.env ? { env: kmEnv(d.env) } : {}) };   // 풀린 state 면 env 와 함께 — 15분이 지난 state 도(kmOpenState 가 expired 에도 env 를 준다)
  }
  const s = await kmOpenState(raw, conf.ke, deps.now());
  if (!s || s.error) return { ok: false, error: s && s.error === "expired" ? "expired" : "bad-state", ...(s && s.env ? { env: kmEnv(s.env) } : {}) };   // expired 는 env 와 함께(스펙과 다른 점 14) · bad-state 는 풀지 못했으니 env 가 없다
  const env = kmEnv(s.env);
  const no = (error) => ({ ok: false, error, env });
  const uid = deps.storeUid(s.uid);
  if (!uid) return no("bad-state");
  const g = typeof s.g === "string" && s.g ? s.g : null;   // kmStart 의 다시 받기에서 보호자가 판에서 확인한 때(T20c) — 판정에 넣고 그 사람 줄에 적는다
  const f = await kmFront("kmFinish", uid, b, deps, g);   // 문 · 사람 · 보호자 확인 안 한 어린 부서가 먼저 — 문이 닫히면 표를 읽지 않고 closed
  if (f.error) return no(f.error);
  const prev = await deps.db.from(KM_LINKS).select("connected_at").eq("user_id", uid).maybeSingle();
  if (prev.error) return no("db");
  if (prev.data && Number(s.iat) < Date.parse(prev.data.connected_at)) return no("expired");   // 되쓰기 — 이 state 를 만든 뒤에 이미 연결했다
  const code = typeof b.code === "string" ? b.code : "";
  if (!code) return no("exchange");
  const form = "grant_type=authorization_code&client_id=" + encodeURIComponent(conf.rest) +
    "&redirect_uri=" + encodeURIComponent(conf.redirect) + "&code=" + encodeURIComponent(code) +
    "&client_secret=" + encodeURIComponent(conf.secret);
  const tk = await kmFetch(deps, KM_KAUTH + "/oauth/token", { method: "POST", headers: KM_FORM, body: form });
  const t = tk.body && typeof tk.body === "object" ? tk.body : {};
  const access = typeof t.access_token === "string" ? t.access_token : "";
  const refresh = typeof t.refresh_token === "string" ? t.refresh_token : "";
  if (tk.err || tk.status !== 200 || !access || !refresh) {
    // 시크릿 · 리다이렉트 설정 잘못(invalid_client KOE010 · KOE101 · KOE303 · KOE006)과 일시 오류를 가를 수 있게 로그에만 남긴다 — 성도님께는 그대로 exchange.
    //   ⚠️ code · state · 토큰 · user_id · 회원번호 · 카카오 설명 글(error_description)은 넣지 않는다 — 코드는 kmSafeCode(영문 · 숫자 · - · _ 20자).
    kmWarn(deps, "kmFinish exchange status=" + (Number(tk.status) || 0) + " error=" + kmSafeCode(t.error) + " error_code=" + kmSafeCode(t.error_code) + (tk.err ? " err=" + kmSafeCode(tk.err) : ""));
    return no("exchange");
  }
  if (String(t.scope || "").split(" ").indexOf("talk_message") < 0) return no("no-consent");
  const me = await kmFetch(deps, KM_KAPI + "/v2/user/me?property_keys=" + encodeURIComponent('["has_signed_up"]'), {
    method: "GET",
    headers: { Authorization: "Bearer " + access },
  });
  const kakaoId = me.body && typeof me.body === "object" ? Number(me.body.id) : NaN;
  if (me.err || me.status !== 200 || !Number.isSafeInteger(kakaoId) || kakaoId <= 0) return no("exchange");
  const sealed = await kmSealToken(refresh, uid, conf.ke);
  const ln = await deps.db.rpc("kakao_memo_link", { p_user: uid, p_kakao_id: kakaoId, p_enc: sealed.enc, p_iv: sealed.iv, p_ver: sealed.ver, p_guardian: g });   // p_guardian — 카톡 판 확인(없으면 null · 줄의 값은 greatest 로 지킨다)
  if (ln.error) return no("db");
  if (ln.data === "linked-elsewhere") return no("linked-elsewhere");
  if (ln.data !== "ok") return no("db");
  const w = await kmSend(deps, access, kmWelcomeTemplate());
  if (w.kind === "ok") return { ok: true, env, welcome: true };
  if (w.kind === "person" || w.kind === "system") {
    const del = await deps.db.from(KM_LINKS).delete().eq("user_id", uid).eq("token_iv", sealed.iv);
    await kmRevoke(deps, access);   // 지우기가 실패해도 철회는 한다
    if (del.error) return no("db");   // 줄이 남았으면 거절이라고 말하지 않는다(kmOff 와 같은 규칙)
    return no(Number(w.code) === -501 ? "not-talk-user" : "send-denied");
  }
  return { ok: true, env, welcome: false };
}

// kmOff — 줄이 있으면 토큰 갱신 → talk_message 철회 → 줄 삭제 → { ok:true }.
//   갱신 실패 · 철회 불가(revocable=false) · 철회 실패 · 시크릿 없음이어도 줄은 지운다 — 철회 결과는 돌려주지 않는다(어느 쪽이든 「이제 보내지 않아요」가 참).
//   줄을 못 읽거나 못 지우면 db — 지웠다고 말하지 않는다.
async function kmOff(b, deps) {
  const f = await kmFront("kmOff", b.user_id, b, deps);
  if (f.error) return { ok: false, error: f.error };
  const r = await deps.db.from(KM_LINKS).select("token_enc,token_iv,key_ver").eq("user_id", f.uid).maybeSingle();
  if (r.error) return { ok: false, error: "db" };
  if (!r.data) return { ok: true };
  const conf = await kmConf(deps.env);
  const access = await kmAccessForRevoke(deps, conf, r.data, f.uid);
  if (access) await kmRevoke(deps, access);
  const del = await deps.db.from(KM_LINKS).delete().eq("user_id", f.uid);
  if (del.error) return { ok: false, error: "db" };
  return { ok: true };
}

// 이름 → 처리 함수. ⚠️ KM_ACTION_NAMES 와 같은 열이어야 한다 — tests/kakao-memo-api.test.cjs ⑩ 이 맞댄다.
const KM_HANDLERS = { kmStatus, kmStart, kmFinish, kmOff };

export async function kmAction(name, b, deps) {
  const fn = Object.prototype.hasOwnProperty.call(KM_HANDLERS, name) ? KM_HANDLERS[name] : null;
  if (!fn) return { ok: false, error: "bad-op" };
  const body = b && typeof b === "object" ? b : {};
  return await fn(body, deps);
}

// 거두기 · 계정 지우기 전(운영자 · index.ts 감싸개 internalKakaoMemoPurge 가 x-internal-key 를 본 뒤) — { user_id } 한 분 또는 { all: true } 모두.
//   줄마다 토큰 갱신 → talk_message 철회 → 줄 삭제(철회가 안 되거나 실패해도 지운다 · 연결 끊기 아님). 문과 상관없다.
//   all 은 20명씩 읽어 한 분씩 — 한 분을 시작하기 전마다 시간을 보고 KM_RUN_BUDGET_MS 가 지나면 멈춘다 → remaining > 0 이면 다시 부른다.
//   → { ok:true, removed, revoked, remaining }(건수만) · 오류 { ok:false, error: "bad-target" | "db" }
export async function kmPurge(b, deps) {
  const body = b && typeof b === "object" ? b : {};
  const t0 = deps.now();
  const conf = await kmConf(deps.env);
  const one = async (row) => {
    const access = await kmAccessForRevoke(deps, conf, row, row.user_id);
    const revoked = access ? await kmRevoke(deps, access) : false;
    const del = await deps.db.from(KM_LINKS).delete().eq("user_id", row.user_id);
    return { error: !!del.error, revoked: revoked ? 1 : 0 };
  };
  if (body.all === true) {
    let removed = 0, revoked = 0;
    for (;;) {
      const r = await deps.db.from(KM_LINKS).select("user_id,token_enc,token_iv,key_ver").order("user_id").limit(KM_BATCH);
      if (r.error) return { ok: false, error: "db" };
      const rows = r.data || [];
      if (!rows.length) return { ok: true, removed, revoked, remaining: 0 };
      for (const row of rows) {
        if (deps.now() - t0 >= KM_RUN_BUDGET_MS) {
          const left = await deps.db.from(KM_LINKS).select("user_id", { count: "exact", head: true });
          return { ok: true, removed, revoked, remaining: left.error ? 1 : (Number(left.count) || 0) };   // 못 세면 1 — 「다시 불러 주세요」
        }
        const x = await one(row);
        if (x.error) return { ok: false, error: "db" };
        removed++;
        revoked += x.revoked;
      }
    }
  }
  const uid = deps.storeUid(body.user_id);
  if (!uid) return { ok: false, error: "bad-target" };
  const r = await deps.db.from(KM_LINKS).select("user_id,token_enc,token_iv,key_ver").eq("user_id", uid).maybeSingle();
  if (r.error) return { ok: false, error: "db" };
  if (!r.data) return { ok: true, removed: 0, revoked: 0, remaining: 0 };
  const x = await one(r.data);
  if (x.error) return { ok: false, error: "db" };
  return { ok: true, removed: 1, revoked: x.revoked, remaining: 0 };
}
// ── 매일 회차(internalKakaoMemoDaily · pg_cron kakao-memo-5 05:00 · kakao-memo-5b 05:20 KST · index.ts 감싸개가 x-internal-key 를 본 뒤) ──
//   차례(스펙 「매일 회차」): ① 정리 kakao_memo_cleanup — 문 · 명단 · 묵상과 상관없이 늘 먼저(못 해도 다음 회차에)
//   ② 문 — 닫힘 closed(못 읽음은 closed + system:door-read) · "test" 면 명단 → p_only(빈 명단 no-testers · 못 읽음 tester-read-fail)
//   ③ 시크릿 없음 no-key ④ 글 getTodayMeditation({}) — ready:false 면 not-ready(⚠️ dailyPushContent · latestVerse 는 부르지 않는다)
//   ⑤ 그림 kmDayBg(kmYmdDay(date)) · 카드 kmFeedTemplate ⑥ 잡기 kakao_memo_claim(오늘, 20, …)을 비거나 덜 찰 때까지 → 사람마다(동시 KM_CONCURRENCY)
//   ⑦ push_log 한 줄(mode "kakao-daily" · 건수만 · 기록 실패는 회차를 멈추지 않는다).
//   사람마다: 줄이 없음(그사이 꺼짐) 건너뜀 → 보호자 확인 안 한 어린 부서면 철회 + 줄 삭제(guardian · 못 지우면 한 번 더 · 또 못 지우면 system:guardian-del) → 풀기(못 풀면 그 줄만 건너뜀 — 끝에서 가른다) → 갱신 한 번
//   → 새 refresh token 이거나 옛 판(key_ver) 줄이면 지금 판으로 먼저 저장(실패면 한 번 더 · 또 실패면 savefail · 보내지 않음 · 0줄이면 changed) → 보내기 → 결과 표대로
//   (성공 sent_on — 못 적으면 한 번 더 · 또 못 적으면 system:sent-write 로 멈춤 · 0줄(그사이 다시 연결)이면 user_id 로만 sent_on · 사람 끊김 broken_at · 시스템 회차 멈춤 · 일시 잡힌 채 · 모름 보낸 것으로 · 그 밖 줄 그대로).
//   끊김 표시: 못 적으면 한 번 더 · 또 못 적으면 system:broken-write(멈춤) · 0줄(그사이 끄기 · 다시 연결)이면 changed 로만 센다(note 의 broken = 끊김으로 적은 줄 수 —
//     단 차단기가 걸린 회차(breaker:1)에서는 사람 끊김으로 판정했지만 적지 않은 줄 수다: judge 가 먼저 세고, 차단기는 그 줄들을 적지 않고 버린다).
//   풀 수 없는 줄(최종 검토 daily-5 · 검토 반영): 끝에서 판(key_ver)별로 가른다 — 그 판에서 이번 회차에 푼 줄이 있고 못 푼 수가 푼 수보다 적으면 그 줄들만 끊김(decrypt · note decrypt:N · 그분들은 다시 연결) ·
//     아니면 건너뛰기만(system:decrypt · note undec:N · 끊김 표시 없음 · 토큰 그대로 — 키 · 판 · PREV 를 잘못 넣었을 수 있다. 키를 되돌리면 다 살아난다).
//   갱신에 성공했으면 보내기가 끊김 · 일시 · 그 밖으로 끝나도 last_ok_at 을 적는다(스펙 「마지막으로 토큰 갱신에 성공한 때」). 쓰기는 모두 kmCas(비교 후 바꾸기).
//   차단기: 처음 KM_BREAKER.first 명 가운데 KM_BREAKER.person 명 이상이 사람 끊김이면 그 끊김 표시를 하지 않고 멈춘다(state breaker · note breaker:1 — system: 은 달지 않는다). 처리한 분이 KM_BREAKER.first 명이 안 되면 판정하지 않고 끊김을 모두 표시한다. ① 정리가 실패하면 note cleanfail:1(회차는 계속).
//   시간: 한 분을 시작하기 전마다 보고 KM_RUN_BUDGET_MS 가 지나면 새로 시작하지 않는다(잡혔지만 시작 못 한 분 = remaining · claimed_at 이 10분 뒤 풀려 05:20 회차가 잡는다).
//     잡기 고리 첫머리에서 한도가 다하면 note budget:1 — 아직 잡지 않은 분이 있을 수 있다(마지막 회차면 감시가 알린다 · 최종 검토 daily-1).
//   → { ok, run, state, total, sent, failed, note } — ok = note 에 system: · breaker: 가 없고 state 가 no-key · tester-read-fail 이 아님 · failed = 사람 끊김 + 그 밖 + savefail + 풀 수 없어 끊김
//   경보는 kmMonitorProblems 가 note 로 가른다 — system:{코드}(door-read · med · claim · read · decrypt · refresh-… · send… · sent-write · guardian-del · broken-write · throw · other{코드}) · breaker:1 · decrypt:N · undec:N · budget:1 · state no-key · tester-read-fail 은 각각 한 번씩만 울린다.
export async function kmDaily(b, deps) {
  const body = b && typeof b === "object" ? b : {};
  const t0 = deps.now();
  const today = deps.kstDay(new Date(t0).toISOString());
  const c = {
    run: body.run === "b" ? "b" : "a", state: "ran", cleaned: 0, broken: 0, temp: 0, unknown: 0, other: 0,
    guardian: 0, changed: 0, savefail: 0, remaining: 0, system: "", breaker: 0, othercode: {}, decrypt: 0, undec: 0, budget: 0,
  };
  let title = "", total = 0, sent = 0;
  const done = async () => {
    const failed = c.broken + c.other + c.savefail + c.decrypt;
    c.total = total;                                        // kmRunNote 가 「그 밖 코드 하나가 절반을 넘으면 system:other{코드}」를 셈한다(스펙과 다른 점 16)
    const note = kmRunNote(c);
    const ok = !kmNoteGet(note, "system") && !kmNoteGet(note, "breaker") && c.state !== "no-key" && c.state !== "tester-read-fail";
    try {
      const w = await deps.db.from("push_log").insert({ mode: "kakao-daily", title, total, sent, failed, ok, note });
      if (w && w.error) await deps.db.from("push_log").insert({ mode: "kakao-daily", title, total, sent, failed, ok });   // note 칸이 없는 옛 DB(index.ts 의 push_log 쓰기와 같은 물러섬)
    } catch (_) { /* 기록 실패는 회차를 멈추지 않는다 */ }
    return { ok, run: c.run, state: c.state, total, sent, failed, note };
  };

  // ① 정리 — 늘 먼저
  try {
    const cl = await deps.db.rpc("kakao_memo_cleanup", { p_today: today });
    if (cl.error) c.cleanfail = 1;                       // 회차는 멈추지 않는다 — note cleanfail:1 로 감시가 알린다(7일 · 60일 지우기 약속)
    else c.cleaned = Number(cl.data) || 0;
  } catch (_) { c.cleanfail = 1; }

  // ② 문
  let door = "";
  try {
    const r = await deps.db.from("app_config").select("value").eq("key", KM_CONFIG_KEY).maybeSingle();
    if (r.error) c.system = "door-read";
    else door = kmDoor(r.data ? r.data.value : null);
  } catch (_) {
    c.system = "door-read";
  }
  if (!door) { c.state = "closed"; return await done(); }
  const all = door === "on";
  let only = null;
  if (door === "test") {
    try {
      only = [...(await deps.ministryTesterIds())];
    } catch (_) {
      c.state = "tester-read-fail";                         // system 은 달지 않는다 — kmMonitorProblems 가 state 로 따로 알린다(두 번 울리지 않게)
      return await done();
    }
    if (!only.length) { c.state = "no-testers"; return await done(); }
  }

  // ③ 시크릿
  const conf = await kmConf(deps.env);
  if (!conf) { c.state = "no-key"; return await done(); }   // system 없이 — 감시가 state no-key 로 알린다

  // ④ 글 · ⑤ 그림
  let med = null;
  try {
    med = await deps.getTodayMeditation({});
  } catch (_) {
    c.state = "system"; c.system = "med";
    return await done();
  }
  if (!med || med.ok !== true || med.ready !== true) { c.state = "not-ready"; return await done(); }
  title = String(med.heading || "");
  const tpl = kmFeedTemplate(med, kmDayBg(kmYmdDay(String(med.date || today))));

  // ⑥ 잡기 · 보내기
  const kinds = [];          // 처리를 마친 차례대로의 kind — 차단기가 본다
  const held = [];           // 차단기 창(처음 KM_BREAKER.first 명)을 지나기 전의 끊김 표시
  let stop = "";             // "system" · "breaker" — 새로 시작하지 않는다
  let cleared = false;       // 차단기 창을 지났다 — 그 뒤의 끊김은 바로 표시한다
  const opened = {};         // 판(key_ver)별로 이번 회차에 푼 줄 수 — 그 판의 키가 맞는지 가른다(daily-5 · 검토 반영)
  const undec = [];          // 풀 수 없었던 줄 { uid, iv, ver } — 끝에서 판별로 가른다
  // 끊김 표시 하나 → true = 적었다. DB 오류면 한 번 더 · 그래도 못 적으면 system:broken-write(회차를 멈추고 감시가 알린다 — sent-write 와 같은 규칙) ·
  //   0줄(그사이 끄기 · 다시 연결)이면 changed 로만 센다 — 받는 쪽은 broken · decrypt 에 넣지 않는다(한 분을 두 번 세지 않게 · note 와 DB 가 같게).
  const markBroken = async (x) => {
    const patch = { broken_at: new Date(deps.now()).toISOString(), broken_reason: x.reason, claimed_at: null };
    if (x.okAt) patch.last_ok_at = x.okAt;                // 갱신은 됐고 보내기에서 끊김 — 갱신에 성공한 때도 적는다
    let n = await kmCas(deps, x.uid, x.iv, patch);
    if (n < 0) n = await kmCas(deps, x.uid, x.iv, patch);
    if (n > 0) return true;
    if (n === 0) c.changed++;
    else { if (!stop) stop = "system"; if (!c.system) c.system = "broken-write"; }
    return false;
  };
  const markPerson = async (x) => { if (!(await markBroken(x))) c.broken--; };   // c.broken 은 judge 가 먼저 셌다 — 못 적었으면 뺀다
  const judge = async (x) => {
    kinds.push(x.kind);
    if (x.kind === "person") {
      c.broken++;
      if (cleared) await markPerson(x);
      else held.push(x);
    }
    if (!cleared && !stop) {
      if (kmBreaker(kinds)) {
        stop = "breaker"; c.breaker = 1;
      } else if (kinds.length >= KM_BREAKER.first) {
        cleared = true;
        const h = held.splice(0);
        for (const y of h) await markPerson(y);
      }
    }
  };
  const one = async (uid, row, user) => {
    if (!row) return { kind: "skip" };                     // 잡기와 읽기 사이에 꺼졌다
    const late = user ? Object.assign({}, user, { guardian_ok_at: kmLatestIso(user.guardian_ok_at, row.guardian_ok_at) }) : user;   // 앱 전체 확인 · 카톡 판 확인(줄) 가운데 늦은 것(kmFront 와 같은 판정)
    if (kmGuardianBlocked(late, deps.needsGuardian, kmGuardianSince(deps))) {      // 보호자 확인 안 한(또는 since 앞의 옛 확인) 어린 부서가 됐다 — 철회 + 줄 삭제(연결 끊기 아님)
      const access = await kmAccessForRevoke(deps, conf, row, uid);
      if (access) await kmRevoke(deps, access);
      const del = () => deps.db.from(KM_LINKS).delete().eq("user_id", uid).eq("token_iv", row.token_iv);
      let d = await del();
      if (d && d.error) d = await del();                   // 한 번 더
      if (d && d.error) return { kind: "system", code: "guardian-del" };   // 못 지움 = DB 쓰기 장애 — guardian 으로 세지 않고 회차를 멈춘다(sent-write 와 같은 규칙 · 감시: DB · api 로그 · 다음 회차가 다시 철회 + 지우기 · 최종 검토 server-1)
      return { kind: "guardian" };
    }
    let refresh = "";
    try {
      refresh = await kmOpenToken(row, uid, conf.ke);
    } catch (_) {
      return { kind: "decrypt", uid, iv: row.token_iv, ver: String(row.key_ver) };   // 이 줄만 못 푼다 — 이번 회차는 건너뛴다(잡힌 채라 같은 회차에 다시 잡히지 않는다) · 끝에서 판별로 가른다
    }
    const kv = String(row.key_ver);
    opened[kv] = (opened[kv] || 0) + 1;
    const t = await kmRefresh(deps, conf, refresh);
    if (t.kind === "person") return { kind: "person", reason: t.reason || "token", uid, iv: row.token_iv };
    if (t.kind === "system") return { kind: "system", code: "refresh-" + kmSafeCode(t.code) };
    if (t.kind !== "ok") return { kind: "temp" };          // KOE237 · 5xx · 망 · 시간 초과 — 잡힌 채 둔다
    let iv = row.token_iv;
    const okAt = new Date(deps.now()).toISOString();       // 갱신에 성공한 때 — last_ok_at
    const fresh = t.refresh || (Number(row.key_ver) !== conf.ke.ver ? refresh : "");
    let stamped = false;                                   // last_ok_at 을 이미 적었다
    if (fresh) {                                           // 새 refresh token 이거나 옛 판(key_ver) 줄 — 지금 판으로 보내기 전에 먼저 저장(실패면 한 번 더)
      const sealed = await kmSealToken(fresh, uid, conf.ke);
      const patch = { token_enc: sealed.enc, token_iv: sealed.iv, key_ver: sealed.ver, last_ok_at: okAt };
      let n = await kmCas(deps, uid, iv, patch);
      if (n < 0) n = await kmCas(deps, uid, iv, patch);
      if (n < 0) return { kind: "savefail" };
      if (n === 0) return { kind: "changed" };
      iv = sealed.iv;
      stamped = true;
    }
    const s = await kmSend(deps, t.access, tpl);
    if (s.kind === "ok" || s.kind === "unknown") {         // 모름(요청 뒤 시간 초과)은 보낸 것으로 친다 — 두 통 막기
      const fin = { sent_on: today, claimed_at: null, last_ok_at: okAt };
      let n = await kmCas(deps, uid, iv, fin);
      if (n < 0) n = await kmCas(deps, uid, iv, fin);      // 못 적으면 줄이 잡힌 채 남아 05:20 회차가 다시 보낸다 — 한 번 더
      if (n === 0) {                                       // 그사이 다시 연결(token_iv 가 바뀜 · sent_on 은 그대로 · 잡기 비움) — user_id 로만 sent_on(같은 날 두 통 막기 · 줄이 없으면 0줄)
        n = await kmSentOn(deps, uid, today);
        if (n < 0) n = await kmSentOn(deps, uid, today);
      }
      if (n < 0) { if (!stop) stop = "system"; if (!c.system) c.system = "sent-write"; }   // 그래도 못 적음 = DB 쓰기 장애 — 회차를 멈추고 감시가 알린다
      return { kind: s.kind };
    }
    if (s.kind === "person") return { kind: "person", reason: s.reason || "token", uid, iv, okAt };   // 끊김 표시 때 last_ok_at 도
    if (s.kind === "system") return { kind: "system", code: "send" + kmSafeCode(s.code) };
    if (!stamped) await kmCas(deps, uid, iv, { last_ok_at: okAt });   // 일시 · 그 밖 — 줄은 그대로(잡힌 채)지만 갱신에 성공한 때는 적는다(진단 — 합치기는 last_ok_at 을 보지 않는다)
    if (s.kind === "temp") return { kind: "temp" };
    return { kind: "other", code: kmSafeCode(s.code) || "x" };   // 그 밖 — 줄 그대로(잡힌 채 · 10분 뒤 다음 회차)
  };
  const tally = async (x) => {
    if (x.kind === "ok") sent++;
    else if (x.kind === "unknown") c.unknown++;
    else if (x.kind === "temp") c.temp++;
    else if (x.kind === "changed") c.changed++;
    else if (x.kind === "savefail") c.savefail++;
    else if (x.kind === "guardian") c.guardian++;
    else if (x.kind === "decrypt") undec.push(x);
    else if (x.kind === "other") { c.other++; c.othercode[x.code] = (c.othercode[x.code] || 0) + 1; }
    else if (x.kind === "system") { if (!stop) stop = "system"; if (!c.system) c.system = x.code; }
    if (x.kind === "skip" || x.kind === "guardian" || x.kind === "decrypt") return;   // 차단기 창에 넣지 않는다
    await judge(x);
  };
  const pool = async (items) => {
    let i = 0;
    const worker = async () => {
      for (;;) {
        if (i >= items.length) return;
        if (stop || deps.now() - t0 >= KM_RUN_BUDGET_MS) { c.remaining += items.length - i; i = items.length; return; }
        const it = items[i++];
        let x;
        try { x = await one(it.uid, it.row, it.user); } catch (_) { x = { kind: "system", code: "throw" }; }   // 뜻밖의 던짐도 시스템 오류로 — 회차가 push_log 한 줄 없이 끝나지 않게(「어느 경우든 한 줄」)
        await tally(x);
      }
    };
    const ws = [];
    for (let k = 0; k < KM_CONCURRENCY; k++) ws.push(worker());
    await Promise.all(ws);
  };
  for (;;) {
    if (stop) break;
    if (deps.now() - t0 >= KM_RUN_BUDGET_MS) { c.budget = 1; break; }   // 시간 한도 — 아직 잡지 않은 분이 있을 수 있다(remaining 은 잡힌 분만 센다 · note budget:1 · 최종 검토 daily-1)
    const cl = await deps.db.rpc("kakao_memo_claim", { p_day: today, p_limit: KM_BATCH, p_all: all, p_only: only });
    if (cl.error) { stop = "system"; if (!c.system) c.system = "claim"; break; }
    const ids = Array.isArray(cl.data) ? cl.data.filter((x) => typeof x === "string" && x) : [];
    if (!ids.length) break;
    total += ids.length;
    const lr = await deps.db.from(KM_LINKS).select("user_id,token_enc,token_iv,key_ver,guardian_ok_at").in("user_id", ids);
    const ur = await deps.db.from("users").select("id,type,bu,grade,guardian_ok_at").in("id", ids);
    if (lr.error || ur.error) { stop = "system"; if (!c.system) c.system = "read"; c.remaining += ids.length; break; }
    const rows = {}, users = {};
    for (const r of lr.data || []) rows[r.user_id] = r;
    for (const u of ur.data || []) users[u.id] = u;
    await pool(ids.map((id) => ({ uid: id, row: rows[id] || null, user: users[id] || null })));
    if (ids.length < KM_BATCH) break;
  }
  if (!cleared && stop !== "breaker") {                    // 창 판정이 아직 안 끝난 회차(10명 미만 · 또는 시스템 오류로 멈춰 판정을 건너뛴 회차) — 끝에서 한 번 판정한다
    if (kinds.length && kmBreaker(kinds)) { stop = stop || "breaker"; c.breaker = 1; held.splice(0); }   // 10명 이상이고 처음 10명 가운데 5명 이상 끊김이면 표시하지 않는다
    else { const h = held.splice(0); for (const y of h) await markPerson(y); }
  }
  // 풀 수 없는 줄 — 판(key_ver)별로 가른다(끊김 차단기 · 검토 반영). 그 판에서 ① 이번 회차에 푼 줄이 있고 ② 못 푼 수 < 푼 수 이면 그 판의 키는 맞다 →
  //   그 줄들만 끊김(decrypt · 그분들은 다시 연결 · 7일 뒤 정리). 아니면 키 · 판 · PREV 를 잘못 넣었을 수 있다(예: 판은 그대로 ENC_KEY 만 바꾼 뒤 한 분이 연결 —
  //   새 키 줄 하나만 풀린다) → 끊김으로 적지 않고 건너뛰기만(system:decrypt · note undec:N · 토큰 그대로 · 키를 되돌리면 다 살아난다 · 감시: api 시크릿).
  //   회차를 멈추지 않는다 — 이 판정은 끝에서 하니 풀린 분께는 이미 보냈다(state 만 system · note 에 system:decrypt).
  if (undec.length) {
    const miss = {};
    for (const y of undec) miss[y.ver] = (miss[y.ver] || 0) + 1;
    const keyOk = (v) => (opened[v] || 0) > 0 && miss[v] < opened[v];
    for (const y of undec.splice(0)) {
      if (keyOk(y.ver)) { if (await markBroken({ uid: y.uid, iv: y.iv, reason: "decrypt" })) c.decrypt++; }
      else c.undec++;
    }
    if (c.undec) { if (!stop) stop = "system"; if (!c.system) c.system = "decrypt"; }
  }
  if (stop === "breaker") c.state = "breaker";
  else if (stop === "system") c.state = "system";
  return await done();
}

// ── 카톡 묵상 — 처리 함수 (끝) ──
