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
//   ⚠️ 카카오 연결 끊기 · 어드민 키 로그아웃 주소를 이 파일에 쓰지 않는다 — 그 사람이 「고척교회」 앱에 건 동의를 모두 지워 교회 어드민 카카오 로그인까지 끊는다.
//      끄기 · 어린 부서 정리 · 확인 메시지 거절 · 계정 지우기 · 거두기는 모두 talk_message 동의 철회(/v2/user/revoke/scopes) + 우리 줄 삭제다
//      (tests/kakao-memo-pure.test.cjs ① 이 두 주소 글자가 없는지 본다).
//   ⚠️ user_id · 카카오 토큰(access · refresh) · 카카오 회원번호는 어떤 응답 · 로그 · push_log 에도 싣지 않는다.
//   ⚠️ 이 기능은 「알림」이 아니다(copy-truth) — 「나와의 채팅」 방에 와 있는 묵상 · 알림 소리는 나지 않는다.
//   앞단(액션마다 다르다 — KM_FRONT · T10): kmStatus · kmOff = user_id 꼴 · 사람(문 ✗) / kmStart = 꼴 · 사람 · 문 · 어린 부서(guardian_ok_at 과 상관없이) · 확인 번호 /
//         kmFinish = state 의 uid 로 문 · 사람 · 어린 부서(확인 번호 ✗). 문이 없거나 표가 없으면 닫힘 · off 로 조용히(코드만 먼저 main 에 들어가도 아무 일이 없게).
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
export const KM_BREAKER = { first: 10, person: 5 };   // 처음 10명 가운데 5명 이상이 「사람 끊김」이면 앱 전체 문제로 보고 멈춘다
// 앱 pushEnv()(js/push.js)가 돌려주는 아홉 값 — 이 밖이면 "pc"(tests/kakao-memo-pure.test.cjs ② 가 push.js 와 맞댄다)
export const KM_ENVS = ["ios-app", "kakao", "inapp", "ios-home", "ios-browser", "android-app", "samsung", "android", "pc"];
// 카드 · 확인 메시지 링크 · 그림 — 개발도 운영 주소다(테스트 앱 「웹 도메인」에도 같은 주소 · localhost 가 아니다)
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
function kmRawFor(ke, ver) {
  if (!ke || typeof ke !== "object") return "";
  return ver === ke.ver ? (ke.cur || "") : (ke.prev || "");
}
// state = "{판}.{iv}.{암호문}"(base64url) — 안은 {uid, env, iat}. 주소 · 카카오 서버 · 사파리 기록에 user_id 가 보이지 않는다.
export async function kmSealState(st, ke) {
  const o = st && typeof st === "object" ? st : {};
  const body = JSON.stringify({ uid: String(o.uid || ""), env: kmEnv(o.env), iat: Number(o.iat) || 0 });
  const key = await kmDeriveKey(ke.cur, "state", ke.ver);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: new TextEncoder().encode("km-state|" + ke.ver) }, key, new TextEncoder().encode(body));
  return ke.ver + "." + kmB64u(iv) + "." + kmB64u(new Uint8Array(ct));
}
// → {uid, env, iat} · 꼴이 틀리거나 못 풀면 {error:"bad-state"} · 15분이 지나면 {error:"expired", env}(풀리긴 했으니 env 만 — 콜백 페이지의 돌아가기 단추 · uid · iat 는 싣지 않는다)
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
  return { uid: o.uid, env: kmEnv(o.env), iat: o.iat };
}
// refresh token → {enc, iv, ver}(base64 · 표 kakao_memo_links 의 token_enc · token_iv · key_ver)
export async function kmSealToken(refresh, uid, ke) {
  if (typeof refresh !== "string" || !refresh) throw new Error("km-token-empty");
  const key = await kmDeriveKey(ke.cur, "token", ke.ver);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: new TextEncoder().encode("km-token|" + ke.ver + "|" + uid) }, key, new TextEncoder().encode(refresh));
  return { enc: kmB64(new Uint8Array(ct)), iv: kmB64(iv), ver: ke.ver };
}
// 표 한 줄 → refresh token. 못 풀면 던진다 — 부르는 쪽은 「시스템 오류」(회차 멈춤 · 경보 · 토큰 그대로)로 다룬다.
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

// ── 카톡 묵상 — 순수 함수 (여기까지) ──
