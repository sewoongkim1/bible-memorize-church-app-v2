// ============================================================
// ✍️ 릴레이 성경쓰기(2026-12-02) — api 의 한 영역
//   설계 docs/superpowers/specs/2026-12-02-relay-bible-writing-design.md
//   액션 열(relayHome … relayManage)은 index.ts 의 switch 가 relayAction 으로 넘긴다(처리 함수는 이 파일 아래쪽 — 계획 Task 5·6).
//   원자성이 필요한 일(모임 · 들어가기 · 나가기 · 절 맡기 · 쓰기 · 다음 책 · 관리 · 첫 화면 자료)은 supabase/relay.sql 의 함수 아홉이 한다.
//   ⚠️ 파일 전체를 타입 표기 없는 JS 문법으로 쓴다 — tests/relay.test.cjs 가 파일을 통째로 node:vm 에 올린다(Deno 는 .ts 로 읽어도 그대로 돈다).
//   ⚠️ index.ts 를 들여오지 않는다(들머리와 고리 — tests/api-split.test.cjs). import 도 없다 — 도우미는 RELAY_DEPS 로 받는다.
//   ⚠️ 역슬래시 문자를 한 글자도 쓰지 않는다 — 정규식 대신 글자 코드로 거른다(껍데기를 거쳐 풀린 적이 있다 — ministry-view.ts 머리).
//   ⚠️ 상한 숫자(RELAY_LIMITS)는 말과 입력 검사에만 쓴다 — 지키는 것은 relay.sql 의 함수다. 둘이 같은지는 tests/relay-sql.test.cjs 가 맞댄다.
//   ⚠️ 응답에 user_id 를 싣지 않는다(이름 · me · mid 만). 친 글(typed)은 견주기만 하고 저장하지 않는다.
// ============================================================

// ── 릴레이 성경쓰기 — 순수 함수 (여기부터) ──
//   tests/relay.test.cjs 가 이 구간만 잘라(export 를 떼고) node:vm 에서 돌린다 — 타입 표기 · import 를 넣지 말 것.
export const RELAY_LIMITS = { members: 30, own: 3, join: 5, name: 20, claim: 3, minutes: 30 };
// 초대 코드 글자표 — 32자 · 0 · O · 1 · I 는 뺐다(카톡 글을 보고 손으로 옮겨 칠 때 헷갈린다)
export const RELAY_CODE_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const RELAY_CODE_LEN = 8;

// 문(app_config relayOpen) — "on" 모두 · "test" 🧪 시험 참여자 · 그 밖(빈 값 · 없음 · 문자열 "true" · 모르는 값)은 닫힘
export function relayGate(value, isTester) {
  if (value === "on") return true;
  if (value === "test") return isTester === true;
  return false;
}

// 모임 이름 — 앞뒤 · 겹친 빈칸을 정리한다. 줄바꿈 · 탭(그 밖의 제어 글자)이 있거나 0자 · 21자 이상이면 "" (받지 않는다).
//   글자 수는 DB char_length 와 같은 셈(코드 포인트 — 이모지 하나 = 한 글자) · 자모가 풀린(NFD) 이름은 먼저 모은다(NFC).
export function relayName(raw) {
  if (typeof raw !== "string") return "";
  const s = raw.normalize("NFC");
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 32 || c === 127) return "";
  }
  const name = s.split(" ").filter(Boolean).join(" ");
  const n = Array.from(name).length;
  if (n < 1 || n > RELAY_LIMITS.name) return "";
  return name;
}

// 새 초대 코드 — 무작위 바이트 8개 → 8자(바이트 % 32 · 256 은 32 로 나누어떨어져 글자마다 같은 몫). 바이트가 모자라면 "".
//   api 는 relayCodeNew(crypto.getRandomValues(new Uint8Array(8))) 로 부른다.
export function relayCodeNew(bytes) {
  if (!bytes || typeof bytes.length !== "number" || bytes.length < RELAY_CODE_LEN) return "";
  let out = "";
  for (let i = 0; i < RELAY_CODE_LEN; i++) out += RELAY_CODE_ABC[(Number(bytes[i]) & 255) % RELAY_CODE_ABC.length];
  return out;
}

// 받은 코드 다듬기 — 대문자로 · 글자표에 없는 글자(대시 · 빈칸 · 0 · O · 1 · I …)는 버린다 · 8자가 아니면 "".
//   ⚠️ 앱 relayCodeNormClient(app.js)와 같은 규칙이어야 한다.
export function relayCodeNorm(raw) {
  const s = String(raw == null ? "" : raw).toUpperCase();
  let out = "";
  for (const ch of s) if (RELAY_CODE_ABC.indexOf(ch) >= 0) out += ch;
  return out.length === RELAY_CODE_LEN ? out : "";
}

// 보이는 꼴 — "K7MP3QXA" → "K7MP-3QXA" (틀린 코드면 "")
export function relayCodeShow(code) {
  const c = relayCodeNorm(code);
  return c ? c.slice(0, 4) + "-" + c.slice(4) : "";
}

// 따라 치기 견주기용 — NFC 로 모은 뒤 한글 음절(가~힣) · 영문(소문자로) · 숫자만 남긴다(띄어쓰기 · 문장부호 · 괄호 · 낱자모는 버린다).
//   ⚠️ 화면 rlNorm(js/relay.js)과 같은 결과여야 한다.
export function relayNorm(s) {
  const t = String(s == null ? "" : s).normalize("NFC");
  let out = "";
  for (const ch of t) {
    const c = ch.charCodeAt(0);
    if (c >= 0xAC00 && c <= 0xD7A3) out += ch;
    else if (c >= 97 && c <= 122) out += ch;
    else if (c >= 65 && c <= 90) out += String.fromCharCode(c + 32);
    else if (c >= 48 && c <= 57) out += ch;
  }
  return out;
}

// 끝까지 맞았나 — 본문에 견줄 글자가 하나도 없으면 맞은 것으로 치지 않는다
export function relayMatch(typed, body) {
  const b = relayNorm(body);
  return b.length > 0 && relayNorm(typed) === b;
}

// 멤버 이름표 — 소속은 숨긴다. 같은 이름이 둘 이상일 때만 「이름(화평)」(교구) · 「이름(중등부)」(교회학교)를 붙인다 · 소속이 비면 이름 그대로.
//   members = [{ name, type, gu, bu }] (relay_home 의 멤버 꼴) → 같은 차례의 글자 배열
export function relayLabels(members) {
  const list = Array.isArray(members) ? members : [];
  const nameOf = (m) => String((m && m.name) || "").trim();
  const seen = new Map();
  for (const m of list) seen.set(nameOf(m), (seen.get(nameOf(m)) || 0) + 1);
  return list.map((m) => {
    const name = nameOf(m);
    if ((seen.get(name) || 0) < 2) return name;
    const where = String((m && (m.type === "교회학교" ? m.bu : m.gu)) || "").trim();
    return where ? name + "(" + where + ")" : name;
  });
}
// ── 릴레이 성경쓰기 — 순수 함수 (여기까지) ──
