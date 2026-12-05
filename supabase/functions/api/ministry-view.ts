// ============================================================
// 📋 2027년 사역신청 현황(2026-11-30) — api 의 한 영역
//   설계 docs/superpowers/specs/2026-11-30-ministry-2027-view-design.md · 계획 docs/superpowers/plans/2026-11-30-ministry-2027-view.md
//   액션 ministryView2027 은 index.ts 의 switch 가 부른다. 이 파일은 순수 규칙만 둔다(DB 를 부르지 않는다).
//   ⚠️ index.ts 를 들여오지 않는다(들머리와 고리). ⚠️ 정규식 역슬래시를 쓰지 않는다(껍데기를 거쳐 풀린 적이 있다).
//   ⚠️ 응답 줄에는 name·who·gu·committee·team·status·mine·day 여덟 칸뿐 — user_id · 연락처 · 직분 · 신청일 · 메모 · 필요 인원은 싣지 않는다.
//      day = 임명 월/일(「12/19」 · 임명확정에만 · 친구 2026-12-05 「(12/19) 이런 형식으로」) — 화면이 「임명 (12/19)」로 그린다.
// ============================================================

// ── 사역신청 현황 — 순수 함수 (여기부터) ──
//   tests/ministry-view.test.cjs 가 이 구간만 잘라(export 를 떼고) node:vm 에서 돌린다 — 타입 표기 · import 를 넣지 말 것.
export const VIEW_YEAR = 2027;
export const VIEW_STATUSES = ["신청완료", "접수완료", "임명확정"];   // 취소 · 미채택은 보이지 않는다
export const VIEW_ROW_MAX = 3000;

// 문(app_config ministryView2027) — "on" 모두 · "test" 🧪 시험 참여자 · 그 밖(빈 값 · 모르는 값 · 문자열 "true")은 닫힘
export function viewGate(value, isTester) {
  if (value === "on") return true;
  if (value === "test") return isTester === true;
  return false;
}

const squash = (v) => String(v == null ? "" : v).split(/ +/).map((x) => x.trim()).filter(Boolean).join(" ");

// 「화평 20목장」 → 「화평-20」, 「중등부 2학년」 → 「중등부-2」 — index.ts ministryWhoShort 와 같은 규칙
export function viewWho(who) {
  return squash(who).split(" ").map((t) => (t.endsWith("목장") || t.endsWith("학년")) ? t.slice(0, -2) : t).filter(Boolean).join("-");
}
// 교구 — who 의 첫 낱말
export function viewGu(who) { return squash(who).split(" ")[0] || ""; }

// 임명 월/일 — 한국 날짜 「12/19」(앞 0 없음). 읽을 수 없으면 빈 글
export function viewDay(iso) {
  const t = Date.parse(String(iso == null ? "" : iso));
  if (!isFinite(t)) return "";
  const d = new Date(t + 9 * 3600 * 1000);
  return (d.getUTCMonth() + 1) + "/" + d.getUTCDate();
}

// 응답 줄 하나 — 허용 칸만. 보일 수 없는 상태 · 이름 없는 줄은 null
export function viewRow(o, userId) {
  if (!o || VIEW_STATUSES.indexOf(o.status) < 0) return null;
  const name = squash(o.name);
  if (!name) return null;
  return {
    name, who: viewWho(o.who), gu: viewGu(o.who), committee: squash(o.committee), team: squash(o.team),
    status: o.status, mine: !!userId && o.user_id === userId,
    day: o.status === "임명확정" ? viewDay(o.decided_at) : "",
  };
}
export function viewRows(orders, userId) {
  const rows = []; let truncated = false;
  for (const o of (orders || [])) {
    const r = viewRow(o, userId);
    if (!r) continue;
    if (rows.length >= VIEW_ROW_MAX) { truncated = true; break; }
    rows.push(r);
  }
  return { rows, truncated };
}
// 팀 목록 — 필요 인원(capacity_note)은 싣지 않는다(친구 2026-11-30)
export function viewTeams(catalog) {
  return (catalog || []).map((c) => ({
    committee: squash(c.committee), group: squash(c.group_name), team: squash(c.team), kind: c.kind === "appoint" ? "appoint" : "apply",
  }));
}
// ── 사역신청 현황 — 순수 함수 (여기까지) ──
