// ============================================================
// 📿 나의 기도제목 2027(2026-12-21) — api 의 한 영역
//   설계 docs/superpowers/specs/2026-12-21-prayer-topics-2027-design.md · 계획 docs/superpowers/plans/2026-12-21-prayer-topics-2027.md · SQL supabase/prayer_topics.sql
//   액션 넷(ptList · ptSave · ptDelete · ptDay)은 index.ts 의 switch 가 ptAction 으로 넘긴다(처리 함수는 이 파일 아래쪽).
//   본인만 다룬다 — 모든 질의에 user_id 가 들어 있고, 남의 기도제목 번호가 오면 not-found 다. 응답에 user_id 를 싣지 않는다(ptRow 가 고른 열 칸만).
//   ⚠️ 파일 전체를 타입 표기 없는 JS 문법으로 쓴다 — tests/pt-api.test.cjs 가 파일을 통째로 node:vm 에 올린다(Deno 는 .ts 로 읽어도 그대로 돈다).
//   ⚠️ index.ts 를 들여오지 않는다(들머리와 고리 — tests/api-split.test.cjs). import 도 없다 — 도우미는 PT_DEPS 로 받는다.
//   ⚠️ 역슬래시 문자를 한 글자도 쓰지 않는다 — 정규식 대신 글자 코드로 거른다(껍데기를 거쳐 풀린 적이 있다 — ministry-view.ts 머리).
//   ⚠️ db 는 늘 deps.db 로 부른다(맨 이름 db 는 tests/api-split.test.cjs ⑤ 가 잡는다).
//   ⚠️ 상한 숫자(PT_LIMITS)는 말과 입력 검사에만 쓴다 — 활성 20 · 전체 300 을 지키는 것은 prayer_topics 의 트리거다(tests/pt-api.test.cjs ⑤ 가 숫자를 맞댄다).
//   앞단 차례(ptFront): ① user_id 꼴 ② 문(app_config prayerTopicsOpen · "test" 면 시험 참여자 — 읽기 실패 · 확인 실패는 닫힘)
//         ③ users 줄(없으면 no-user) · 어린 부서 보호자 확인(needsGuardian · guardian_ok_at) ④ 교회 생활 확인 번호(lifeError — pin-needed · pin-locked).
// ============================================================

// ── 나의 기도제목 — 순수 함수 (여기부터) ──
//   tests/pt-api.test.cjs 가 이 구간만 잘라(export 를 떼고) node:vm 에서 돌린다 — 타입 표기 · import 를 넣지 말 것.
export const PT_CONFIG_KEY = "prayerTopicsOpen";
export const PT_LIMITS = { active: 20, total: 300, title: 60, note: 500, answerNote: 300, dayNote: 200 };

// 문(app_config prayerTopicsOpen) — "on" 모두 · "test" 🧪 시험 참여자 · 그 밖(빈 값 · 없음 · 문자열 "true" · 모르는 값)은 닫힘
export function ptGate(value, isTester) {
  if (value === "on") return true;
  if (value === "test") return isTester === true;
  return false;
}

// 한 줄 글(제목) — NFC · 줄바꿈 · 탭 · 제어 글자 · NBSP · 전각 빈칸은 빈칸 하나로 · 앞뒤 · 겹친 빈칸 정리.
//   0자이거나 60자(코드 포인트 — 이모지 하나 = 한 글자 · DB char_length 와 같은 셈)를 넘으면 "" (받지 않는다) · 글자가 아니어도 "".
export function ptTitle(raw) {
  if (typeof raw !== "string") return "";
  let out = "";
  let gap = false;
  for (const ch of raw.normalize("NFC")) {
    const c = ch.codePointAt(0);
    if (c <= 32 || c === 127 || c === 160 || c === 12288) { gap = out.length > 0; continue; }
    if (gap) { out += " "; gap = false; }
    out += ch;
  }
  return Array.from(out).length > PT_LIMITS.title ? "" : out;
}

// 여러 줄 글(메모 · 감사 메모 · 하루 메모) — NFC · 줄 끝(CR · CRLF)은 줄바꿈 하나로 · 탭은 빈칸 · 그 밖의 제어 글자는 버림 ·
//   줄바꿈이 셋 이상 이어지면 둘로(빈 줄 하나까지) · 앞뒤 빈칸 정리. 없음(undefined · null)은 "" · 글자가 아니면 null · max 자(코드 포인트)를 넘으면 null.
export function ptNote(raw, max) {
  if (raw === undefined || raw === null) return "";
  if (typeof raw !== "string") return null;
  const NL = String.fromCharCode(10);
  let out = "";
  let afterCr = false;
  for (const ch of raw.normalize("NFC")) {
    const c = ch.codePointAt(0);
    if (c === 13) { out += NL; afterCr = true; continue; }
    if (c === 10) { if (!afterCr) out += NL; afterCr = false; continue; }   // CRLF 의 LF 는 CR 에서 이미 셌다
    afterCr = false;
    if (c === 9) { out += " "; continue; }
    if (c < 32 || c === 127) continue;
    out += ch;
  }
  const NL3 = NL + NL + NL;
  while (out.indexOf(NL3) >= 0) out = out.split(NL3).join(NL + NL);
  out = out.trim();
  return Array.from(out).length > max ? null : out;
}

// SQL prayer_list 의 jsonb 한 칸 → 응답 한 줄 — 고른 열 칸만(다른 칸은 옮기지 않는다 · user_id 가 들어 있어도 안 간다)
export function ptRow(x) {
  const o = x && typeof x === "object" ? x : {};
  const str = (v) => String(v == null ? "" : v);
  const answered = o.status === "answered";
  const week = Array.isArray(o.week) ? o.week.slice(0, 7).map((v) => v === true) : [];
  while (week.length < 7) week.push(false);
  return {
    id: str(o.id), title: str(o.title), note: str(o.note),
    status: answered ? "answered" : "praying",
    answeredAt: answered && o.answeredAt ? str(o.answeredAt).slice(0, 10) : null,
    answerNote: answered ? str(o.answerNote) : "",
    days: Number.isInteger(o.days) && o.days > 0 ? o.days : 0,
    week, todayDone: o.todayDone === true, todayNote: str(o.todayNote),
  };
}
// ── 나의 기도제목 — 순수 함수 (여기까지) ──
