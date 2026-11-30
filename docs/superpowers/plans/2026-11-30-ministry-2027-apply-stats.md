# 📈 2027 신청 분석(교회 어드민) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 교회 어드민(admin.onlybible.kr)에 「📈 2027 신청 분석」 메뉴를 더해, 올해 사역신청을 직분(세부 직분)·교구·사역·나이·성별·날짜로 나눠 보고 칸을 누르면 명단을 본다.

**Architecture:** 세는 규칙과 명단 고르기는 순수 파일 하나(`supabase/functions/church-admin/apply-stats.ts`)에 모으고 Node 시험이 같은 파일을 읽는다. 서버 `index.ts` 는 재료를 읽어(올해 `ministry_orders` · `people_links` · `church_people` · 2026 `ministry_history` · `ministry_catalog`) 그 함수에 넘기는 액션 둘(`ministryApplyStats` 수만 · `ministryApplyPeople` 명단)만 더한다. 화면은 `js/menus/ministry/apply-stats.js`(DOM) + `apply-stats-logic.js`(순수 · 시험)로, 지금 「📊 사역 통계」와 같은 꼴이다.

**Tech Stack:** 빌드 없는 브라우저 ES 모듈 · Supabase Edge Function(Deno · `church-admin`) · Node `--experimental-strip-types` 시험 · Python 도구(`tools/preflight.py` · `tools/deploy-fn.py`).

**설계서:** 성경암송 저장소 `docs/superpowers/specs/2026-11-30-ministry-2027-apply-stats-design.md` — 이 계획의 모든 Task 는 그 설계를 따른다.

## Global Constraints

- **코드는 교회 어드민 저장소** `c:\Projects\church-admin` 에. 이 계획서와 설계서만 성경암송 저장소에 있다.
- 순수 `.ts` 파일은 Deno 와 Node 가 **같은 파일**을 읽는다 — 원격 import · `enum` · `namespace` · Deno 전용 API 금지(`node --experimental-strip-types` 가 그대로 읽어야 한다).
- **새 액션 = 세 곳 모두**: `authz.ts` `ACTION_ROLES` + `index.ts` `switch` 의 `case` + `tests/server.dev.test.mjs` `PROBE`(CLAUDE.md 「⚠️ 함정」 첫 줄). `tests/authz.test.mjs` 의 사역 액션 목록도.
- `ministryApplyStats` 응답은 **수만** — 이름 · 교인ID · `user_id` · 연락처 없음. `ministryApplyPeople` 한 줄은 칸 지도 `{ name, who, posDetail?, teams?, served? }` 로만(스프레드 금지 · `person_id` · `user_id` · 연락처 · 생년월일 없음).
- 「아직 안 한 분」(`which:"notyet"`)은 `axis:"carry2026"` 말고는 **총괄(super)만** — 서버 `peopleReqError` 가 `super-only` 로 거절한다(화면 탭 숨기기만으로 막지 않는다).
- `ministry_history` 는 **`year = 2026` 만** 읽는다(2025년 이전 자료는 친구가 믿지 않는다 · 설계 §1).
- 분모 규칙은 `apply-stats.ts` 의 `inBase` 한 함수 + `BASE_LABEL` 한 글자 — 친구가 결과를 본 뒤 정한다(설계 §7 열린 결정).
- 화면: 시스템 `<select>` · `type="date"` 금지 · 확인·알림은 `ui.js` 의 `dialog`/`toast` 만 · 서버 글자는 모두 `esc` · 이벤트는 `route()` 가 만든 그 화면의 `el`(명단 창은 그 창) 안에만.
- **공개 저장소** — 진짜 교인 이름을 코드 · 시험 · 커밋 메시지에 쓰지 않는다(시험의 이름은 「교인1」 · 「가」 꼴).
- 커밋은 경로를 못 박는다(`git add -A` · `git add .` 금지) · 메시지 끝에 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` · 커밋 전 `python tools/preflight.py` 가 「모두 통과」.
- **main 푸시 = 운영 화면 배포.** 서버는 `python tools/deploy-fn.py church-admin --dev|--prod` 가드로만(`supabase functions deploy` 직접 금지). 개발 배포 · 푸시는 한 번에 하나(다른 세션과 함께 쓰는 자원).

### 에이전트에게(모든 Task)

- `index.ts`(3,300줄 넘음) · `css/admin.css`(2,700줄 넘음)는 통째로 읽지 말고 `grep -n` 으로 자리를 찾아 그 주변만 읽는다. 같은 파일을 되풀이해 읽지 않는다.
- 시험 · 빌드 출력은 요약 줄만 받는다(예: `node --test … 2>&1 | tail -15` · `python tools/preflight.py 2>&1 | grep -E "통과|실패"`).
- 서로 상관없는 확인은 한 명령으로 묶는다.
- 작업 트리에 남이 고친 파일이 보이면(`git status -s`) 그 파일은 담지 않는다.

---

## File Structure

| 파일 | 만들기/고치기 | 맡은 일 |
|---|---|---|
| `supabase/functions/church-admin/apply-stats.ts` | 만들기 | 세는 규칙 `buildApplyStats` · 요청 검사 `peopleReqError` · 명단 고르기 `pickApplyPeople` · 분모 `inBase` · 칸 열쇠(`ageKey` · `sexKey` · `guKey` · `teamKey` · `whoOf`) |
| `tests/apply-stats.test.mjs` | 만들기 | 위 파일의 Node 시험(preflight 가 돈다) |
| `supabase/functions/church-admin/authz.ts` | 고치기 | `ACTION_ROLES` 두 줄 |
| `supabase/functions/church-admin/index.ts` | 고치기 | import 한 줄 · 재료 읽기 `applyStatsInput` · 핸들러 둘 · `switch` 두 줄 |
| `tests/authz.test.mjs` | 고치기 | 사역 액션 목록에 둘 |
| `tests/server.dev.test.mjs` | 고치기 | `PROBE` 두 줄 · 개발 서버 시험 하나 |
| `js/menus/ministry/apply-stats-logic.js` | 만들기 | 화면 글 · 차례 · 막대 폭(순수) |
| `tests/apply-stats-logic.test.mjs` | 만들기 | 화면 논리 시험(진짜 `buildApplyStats` 결과로) |
| `js/menus/ministry/apply-stats.js` | 만들기 | 화면(카드 · 한눈에 · 탭 다섯 · 명단 창 · 셈) |
| `js/menus/registry.js` | 고치기 | 메뉴 한 줄 |
| `js/core/icons.js` | 고치기 | `MENU_ICON` 에 `"mn-apply": "chart"` |
| `css/admin.css` | 고치기 | 맨 끝에 `aps-` 블록 |
| `docs/notes/apply-stats.md` | 만들기 | 자세한 기록 · 함정 |
| `CLAUDE.md` | 고치기 | 지도 표 한 줄 |

---

### Task 1: 세는 규칙 `buildApplyStats`

**Files:**
- Create: `c:\Projects\church-admin\supabase\functions\church-admin\apply-stats.ts`
- Test: `c:\Projects\church-admin\tests\apply-stats.test.mjs`

**Interfaces:**
- Consumes: `orderIsLive` (`./ministry.ts` — 취소 · 미채택이 아니면 true) · `pickPerson(r) → { pos, posDetail }` (`./ask-people.ts` — pos 는 장로·안수집사·권사·집사·그 밖·직분 없음) · `KID_KIND2`(`["교회학교","학생"]`) · `mokNumber(s) → number|null` · `nameKey(s) → string` (`./people-match.ts`) · `BE_GU`(교구 차례 · `./events-rules.ts`).
- Produces (뒤 Task 가 쓰는 이름):
  - 타입 `ApplyOrder` `{ id:number; status:string; source:string; created_at:string; committee:string; team:string; name:string; who:string; tester:boolean; person_id:number|null }`
  - 타입 `ApplyPerson` `{ person_id:number; name:string; position:string; position_detail:string; gender:string; age:number|null; kind2:string; mok1:string; mok3:string }`
  - 타입 `ApplyServed` `{ person_id:number; committee:string; team:string }` · `ApplyTeam` `{ committee; group_name; team; kind; capacity_note }`(모두 string)
  - 타입 `ApplyInput` `{ year:number; orders:ApplyOrder[]; people:ApplyPerson[]|null; served2026:ApplyServed[]; catalog:ApplyTeam[]; sourceDate:string|null; now:string }`
  - `buildApplyStats(input) → { year, sourceDate, now, baseLabel, summary:{ applicants, rows, status:{apply,accept,appoint}, unlinked, unlinkedRows, dropped, testerRows, base:number|null, outsideBase:number|null, carry:{served,applied,notyet}|null }, positions:Group[]|null, gus:Cell[]|null, ages:Cell[]|null, sexes:Cell[]|null, teams:{ committees:{committee, teams:TeamRow[]}[], unknown:TeamRow[], emptyCount, top:{key,committee,team,total}[] }, days:{day,app,paper,cumApp,cumPaper}[] }`
  - `Cell = { key, base, applied, served }` · `Group = Cell & { details: Cell[] }` · `TeamRow = { key, committee, group, team, kind:"apply"|"appoint", capacity, apply, accept, appoint, total, empty }`
  - 상수 `BASE_LABEL` · `POS_GROUPS` · `AGE_KEYS` · `SEX_KEYS` · `NO_GU`(`"교구 없음"`) · `TOP_N`(5) · 함수 `inBase` · `ageKey` · `sexKey` · `guKey` · `teamKey(committee, team) → "위원회|팀"` · `whoOf(person) → "화평 20목장"` · `personKeyOf(order)` · `cellOf(axis, person)`

- [ ] **Step 1: 실패하는 시험을 쓴다**

`c:\Projects\church-admin\tests\apply-stats.test.mjs`:

```js
// 📈 2027 신청 분석(2026-11-30) — 세는 규칙 · 명단 고르기(apply-stats.ts · 순수) · preflight 가 돈다.
//   설계 성경암송 docs/superpowers/specs/2026-11-30-ministry-2027-apply-stats-design.md §2·§4. 재료는 손으로 만든 가짜(이름은 「교인1」·「가」 꼴).
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildApplyStats, ageKey, sexKey, AGE_KEYS, NO_GU, BASE_LABEL } from "../supabase/functions/church-admin/apply-stats.ts";

const P = (id, o = {}) => ({ person_id: id, name: "교인" + id, position: "", position_detail: "", gender: "", age: 50, kind2: "장년",
  mok1: "화평", mok3: "화평-20", ...o });
const O = (id, o = {}) => ({ id, status: "신청완료", source: "app", created_at: "2026-12-03T01:00:00Z", committee: "예배위원회", team: "찬양팀",
  name: "신청" + id, who: "화평 20목장", tester: false, person_id: null, ...o });
const T = (committee, team, kind = "apply", o = {}) => ({ committee, group_name: "", team, kind, capacity_note: "", ...o });
const base = (o = {}) => ({ year: 2027, orders: [], people: [], served2026: [], catalog: [], sourceDate: "2026-11-30", now: "2026-12-05T00:00:00Z", ...o });

test("신청한 분은 사람 기준 — 취소·미채택·시험 참여자는 빼고, 상태는 건 기준으로 따로", () => {
  const d = buildApplyStats(base({
    people: [P(1), P(2)],
    orders: [O(1, { person_id: 1 }), O(2, { person_id: 1, team: "성가대", status: "접수완료" }), O(3, { person_id: 2, status: "임명확정" }),
      O(4, { person_id: 2, status: "취소" }), O(5, { status: "미채택" }), O(6, { person_id: 2, tester: true }),
      O(7, { name: "못맞춤", who: "기쁨 3목장" }), O(8, { name: "못맞춤", who: "기쁨 3목장", team: "성가대" })],
  }));
  assert.equal(d.summary.applicants, 3);          // 교인1 · 교인2 · 못맞춤 한 분
  assert.equal(d.summary.rows, 5);                // 1·2·3·7·8
  assert.deepEqual(d.summary.status, { apply: 3, accept: 1, appoint: 1 });
  assert.equal(d.summary.unlinked, 1);
  assert.equal(d.summary.unlinkedRows, 2);
  assert.equal(d.summary.dropped, 2);
  assert.equal(d.summary.testerRows, 1);
});

test("분모는 장년 — 교회학교·학생은 빼고, 그 신청은 분모 밖으로 센다 · 직분은 큰 묶음 › 세부", () => {
  const d = buildApplyStats(base({
    people: [P(1, { position: "권사", position_detail: "시무권사" }), P(2, { position: "권사", position_detail: "은퇴권사" }),
      P(3, { kind2: "교회학교" }), P(4, { position: "-" })],
    orders: [O(1, { person_id: 1 }), O(2, { person_id: 3 })],
  }));
  assert.equal(d.summary.base, 3);
  assert.equal(d.summary.outsideBase, 1);
  assert.equal(d.baseLabel, BASE_LABEL);
  const kw = d.positions.find((g) => g.key === "권사");
  assert.deepEqual([kw.base, kw.applied], [2, 1]);
  assert.deepEqual(kw.details.map((c) => [c.key, c.base, c.applied]), [["시무권사", 1, 1], ["은퇴권사", 1, 0]]);
  assert.deepEqual(d.positions.map((g) => g.key), ["권사", "직분 없음"]);   // 사람 없는 묶음은 빼고, 정한 차례로
});

test("연령대·성별·교구 — 경계와 차례", () => {
  assert.deepEqual([29, 30, 39.5, 79, 80, null, -1, ""].map(ageKey),
    ["20대 이하", "30대", "30대", "70대", "80대 이상", "나이 모름", "나이 모름", "나이 모름"]);
  assert.deepEqual(["남", "남자", "여", "여자", "", "?"].map(sexKey), ["남", "남", "여", "여", "모름", "모름"]);
  assert.equal(AGE_KEYS.length, 8);
  const d = buildApplyStats(base({
    people: [P(1, { mok1: "기쁨" }), P(2, { mok1: "믿음" }), P(3, { mok1: "" }), P(4, { mok1: "청년" }), P(5, { mok1: "청년" })],
    orders: [O(1, { person_id: 2 })],
  }));
  assert.deepEqual(d.gus.map((c) => c.key), ["믿음", "기쁨", "청년", NO_GU]);   // 교회 정한 차례 → 그 밖(많은 순) → 교구 없음
  assert.deepEqual(d.gus[0], { key: "믿음", base: 1, applied: 1, served: 0 });
  assert.deepEqual(d.ages.map((c) => c.key), ["50대"]);
  assert.deepEqual(d.sexes.map((c) => c.key), ["모름"]);
});

test("2026 이어 섬김 — 명부에 있는 분만 · 사람 기준 · 직분 칸에도", () => {
  const d = buildApplyStats(base({
    people: [P(1, { position: "안수집사", position_detail: "시무안수집사" }), P(2, { position: "안수집사", position_detail: "시무안수집사" }), P(3)],
    served2026: [{ person_id: 1, committee: "a", team: "x" }, { person_id: 1, committee: "a", team: "y" },
      { person_id: 2, committee: "a", team: "x" }, { person_id: 99, committee: "a", team: "x" }],
    orders: [O(1, { person_id: 1 })],
  }));
  assert.deepEqual(d.summary.carry, { served: 2, applied: 1, notyet: 1 });
  assert.equal(d.positions.find((x) => x.key === "안수집사").served, 2);
});

test("사역별 — 카탈로그 차례 · 빈자리는 신청직만 · 목록에 없는 팀 · 몰린 팀", () => {
  const d = buildApplyStats(base({
    catalog: [T("예배위원회", "찬양팀"), T("예배위원회", "안내팀"), T("교육위원회", "교사", "appoint", { capacity_note: "열 명" })],
    orders: [O(1), O(2, { status: "접수완료" }), O(3, { team: "없는팀" })],
  }));
  assert.deepEqual(d.teams.committees.map((g) => [g.committee, g.teams.map((x) => [x.team, x.total, x.empty, x.kind])]),
    [["예배위원회", [["찬양팀", 2, false, "apply"], ["안내팀", 0, true, "apply"]]], ["교육위원회", [["교사", 0, false, "appoint"]]]]);
  assert.equal(d.teams.committees[1].teams[0].capacity, "열 명");
  assert.equal(d.teams.emptyCount, 1);
  assert.deepEqual(d.teams.unknown.map((x) => [x.committee, x.team, x.total]), [["예배위원회", "없는팀", 1]]);
  assert.deepEqual(d.teams.top.map((x) => [x.team, x.total]), [["찬양팀", 2], ["없는팀", 1]]);
  const ch = d.teams.committees[0].teams[0];
  assert.deepEqual([ch.apply, ch.accept, ch.appoint], [1, 1, 0]);
});

test("날짜별 — 한국 날짜 · 앱/종이 · 누적", () => {
  const d = buildApplyStats(base({ orders: [
    O(1, { created_at: "2026-12-02T16:00:00Z" }),                    // 한국 12-03 01:00
    O(2, { created_at: "2026-12-03T14:59:00Z", source: "paper" }),   // 한국 12-03 23:59
    O(3, { created_at: "2026-12-04T00:00:00Z" }),                    // 한국 12-04 09:00
  ] }));
  assert.deepEqual(d.days, [{ day: "2026-12-03", app: 1, paper: 1, cumApp: 1, cumPaper: 1 },
    { day: "2026-12-04", app: 1, paper: 0, cumApp: 2, cumPaper: 1 }]);
});

test("교인명부가 없으면 직분·교구·나이·성별·2026 은 null — 사역·날짜·상태는 그대로", () => {
  const d = buildApplyStats(base({ people: null, orders: [O(1, { person_id: 5 })], catalog: [T("예배위원회", "찬양팀")] }));
  assert.equal(d.positions, null); assert.equal(d.gus, null); assert.equal(d.ages, null); assert.equal(d.sexes, null);
  assert.equal(d.summary.base, null); assert.equal(d.summary.outsideBase, null); assert.equal(d.summary.carry, null);
  assert.equal(d.teams.committees[0].teams[0].total, 1);
  assert.equal(d.summary.applicants, 1);
});

test("수만 — 응답 어디에도 이름·교인ID 가 없다", () => {
  const d = buildApplyStats(base({ people: [P(4321, { name: "가나다" })], orders: [O(1, { person_id: 4321, name: "가나다" })],
    served2026: [{ person_id: 4321, committee: "a", team: "b" }] }));
  const s = JSON.stringify(d);
  assert.ok(!s.includes("가나다"));
  assert.ok(!s.includes("4321"));
});
```

- [ ] **Step 2: 시험이 실패하는지 본다**

Run: `cd /c/Projects/church-admin && node --experimental-strip-types --test tests/apply-stats.test.mjs 2>&1 | tail -6`
Expected: FAIL — `Cannot find module '…/apply-stats.ts'`

- [ ] **Step 3: 구현한다**

`c:\Projects\church-admin\supabase\functions\church-admin\apply-stats.ts`:

```ts
// 교회 어드민 — 📈 2027 신청 분석: 세는 규칙 · 명단 고르기(순수 함수 · 2026-11-30)
//   설계 성경암송 docs/superpowers/specs/2026-11-30-ministry-2027-apply-stats-design.md §2·§4.
//   서버(Deno, index.ts)와 시험(Node, tests/apply-stats.test.mjs)이 **같은 파일**을 읽는다 — 원격 import·enum·Deno API 금지.
//   ⚠️ buildApplyStats 는 수만 내보낸다(이름·교인ID 없음 — 시험이 지킨다).
//   ⚠️ pickApplyPeople 은 칸 지도(name·who·posDetail·teams·served)로만 — 교인ID·user_id·연락처·생년월일을 싣지 않는다.
//   ⚠️ 세는 법을 바꾸면 화면의 「셈」 글(js/menus/ministry/apply-stats-logic.js howLines)과 설계 §2 도 함께.
import { orderIsLive } from "./ministry.ts";
import { pickPerson } from "./ask-people.ts";
import { KID_KIND2, mokNumber, nameKey } from "./people-match.ts";
import { BE_GU } from "./events-rules.ts";

export type ApplyOrder = { id: number; status: string; source: string; created_at: string; committee: string; team: string;
  name: string; who: string; tester: boolean; person_id: number | null };
export type ApplyPerson = { person_id: number; name: string; position: string; position_detail: string; gender: string;
  age: number | null; kind2: string; mok1: string; mok3: string };
export type ApplyServed = { person_id: number; committee: string; team: string };
export type ApplyTeam = { committee: string; group_name: string; team: string; kind: string; capacity_note: string };
export type ApplyInput = { year: number; orders: ApplyOrder[]; people: ApplyPerson[] | null; served2026: ApplyServed[];
  catalog: ApplyTeam[]; sourceDate: string | null; now: string };
export type Cell = { key: string; base: number; applied: number; served: number };
type Counts = { apply: number; accept: number; appoint: number; total: number };

export const POS_GROUPS = ["장로", "안수집사", "권사", "집사", "그 밖", "직분 없음"];
export const AGE_KEYS = ["20대 이하", "30대", "40대", "50대", "60대", "70대", "80대 이상", "나이 모름"];
export const SEX_KEYS = ["남", "여", "모름"];
export const NO_GU = "교구 없음";
export const TOP_N = 5;

const t = (s: unknown): string => String(s ?? "").normalize("NFC").trim();

// 분모 — ⚠️ 열린 결정(설계 §7 · 친구 2026-11-30 「결과를 보고 정한다」). 바꿀 곳은 이 함수와 BASE_LABEL 둘뿐.
export const BASE_LABEL = "장년(교회학교·학생 제외)";
export const inBase = (p: ApplyPerson): boolean => !KID_KIND2.includes(t(p.kind2));

export function ageKey(age: unknown): string {
  if (age === null || age === undefined || t(age) === "") return "나이 모름";
  const a = Number(age);
  if (!Number.isFinite(a) || a < 0) return "나이 모름";
  if (a < 30) return "20대 이하";
  if (a >= 80) return "80대 이상";
  return Math.floor(a / 10) * 10 + "대";
}
export function sexKey(g: unknown): string {
  const s = t(g);
  return s.startsWith("남") ? "남" : s.startsWith("여") ? "여" : "모름";
}
export const guKey = (p: ApplyPerson): string => t(p.mok1) || NO_GU;
export const teamKey = (committee: unknown, team: unknown): string => t(committee) + "|" + t(team);
// 교인명부 소속 → 「화평 20목장」 — 신청 현황 who 와 같은 꼴(교적 창 ministryPerson 이 이 글을 읽는다 · applicantFromWho)
export function whoOf(p: ApplyPerson): string {
  const gu = t(p.mok1), mok = t(p.mok3);
  if (mok.includes("남성")) return [gu, "남성목장"].filter(Boolean).join(" ");
  const n = mokNumber(mok);
  return [gu, n !== null ? n + "목장" : ""].filter(Boolean).join(" ");
}
// 신청 줄의 사람 열쇠 — 교적과 이어졌으면 교인ID, 아니면 이름 + 소속 글자(같은 분이 여러 팀에 내도 한 분)
export const personKeyOf = (o: ApplyOrder): string =>
  o.person_id !== null ? "p:" + o.person_id : "n:" + nameKey(o.name) + "|" + nameKey(o.who);
export function cellOf(axis: string, p: ApplyPerson): string {
  if (axis === "pos") return pickPerson(p).pos;
  if (axis === "posDetail") return pickPerson(p).posDetail;
  if (axis === "gu") return guKey(p);
  if (axis === "age") return ageKey(p.age);
  if (axis === "sex") return sexKey(p.gender);
  return "";
}

const STATUS_KEY: Record<string, "apply" | "accept" | "appoint"> = { "신청완료": "apply", "접수완료": "accept", "임명확정": "appoint" };
const zero = (): Counts => ({ apply: 0, accept: 0, appoint: 0, total: 0 });
function addCount(c: Counts, status: string): void {
  const k = STATUS_KEY[t(status)];
  if (k) c[k]++;
  c.total++;
}
const kstDay = (iso: string): string => {
  const ms = new Date(iso).getTime();
  return Number.isFinite(ms) ? new Date(ms + 9 * 3600 * 1000).toISOString().slice(0, 10) : "";
};

export type Prep = { live: ApplyOrder[]; dropped: number; testerRows: number; byId: Map<number, ApplyPerson> | null;
  applied: Set<number>; applicantKeys: Set<string>; unlinkedKeys: Set<string>; served: Set<number> };
// 넣는 줄 = 취소·미채택이 아니고(orderIsLive) 시험 참여자가 아닌 줄 · 사람 묶음 · 2026 섬긴 분(명부에 있는 분만)
export function prep(input: ApplyInput): Prep {
  let dropped = 0, testerRows = 0;
  const live: ApplyOrder[] = [];
  for (const o of input.orders) {
    if (!orderIsLive(o.status)) { dropped++; continue; }
    if (o.tester) { testerRows++; continue; }
    live.push(o);
  }
  const byId = input.people ? new Map(input.people.map((p) => [p.person_id, p] as [number, ApplyPerson])) : null;
  const applied = new Set<number>(), applicantKeys = new Set<string>(), unlinkedKeys = new Set<string>();
  for (const o of live) {
    const k = personKeyOf(o);
    applicantKeys.add(k);
    if (o.person_id !== null) applied.add(o.person_id); else unlinkedKeys.add(k);
  }
  const served = new Set<number>();
  if (byId) for (const h of input.served2026) if (byId.has(h.person_id)) served.add(h.person_id);
  return { live, dropped, testerRows, byId, applied, applicantKeys, unlinkedKeys, served };
}

function cellsBy(people: ApplyPerson[], keyOf: (p: ApplyPerson) => string, pr: Prep): Cell[] {
  const m = new Map<string, Cell>();
  for (const p of people) {
    const k = keyOf(p);
    const c = m.get(k) ?? { key: k, base: 0, applied: 0, served: 0 };
    c.base++;
    if (pr.applied.has(p.person_id)) c.applied++;
    if (pr.served.has(p.person_id)) c.served++;
    m.set(k, c);
  }
  return [...m.values()];
}
// 정한 차례(order)가 먼저 · 그 밖은 교인 많은 순 → 글자 순 · last 는 맨 끝
function sortCells(cells: Cell[], order: string[], last = ""): Cell[] {
  const rank = (k: string) => (k === last ? 2e9 : order.includes(k) ? order.indexOf(k) : 1e9);
  return [...cells].sort((a, b) => rank(a.key) - rank(b.key) || b.base - a.base || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}

type TeamRow = { key: string; committee: string; group: string; team: string; kind: "apply" | "appoint"; capacity: string } & Counts & { empty: boolean };
function teamsOf(input: ApplyInput, live: ApplyOrder[]) {
  const n = new Map<string, Counts>();
  for (const o of live) {
    const k = teamKey(o.committee, o.team);
    const c = n.get(k) ?? zero();
    addCount(c, o.status);
    n.set(k, c);
  }
  const seen = new Set<string>();
  const committees: { committee: string; teams: TeamRow[] }[] = [];
  for (const c of input.catalog) {
    const k = teamKey(c.committee, c.team);
    if (seen.has(k)) continue;
    seen.add(k);
    let g = committees.find((x) => x.committee === t(c.committee));
    if (!g) { g = { committee: t(c.committee), teams: [] }; committees.push(g); }
    const cnt = n.get(k) ?? zero();
    const kind = t(c.kind) === "appoint" ? "appoint" : "apply";
    g.teams.push({ key: k, committee: t(c.committee), group: t(c.group_name), team: t(c.team), kind, capacity: t(c.capacity_note),
      ...cnt, empty: kind === "apply" && cnt.total === 0 });
  }
  const unknown: TeamRow[] = [...n.entries()].filter(([k]) => !seen.has(k)).map(([k, cnt]) => {
    const i = k.indexOf("|");
    return { key: k, committee: k.slice(0, i), group: "", team: k.slice(i + 1), kind: "apply" as const, capacity: "", ...cnt, empty: false };
  }).sort((a, b) => b.total - a.total || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  const all = committees.flatMap((g) => g.teams);
  const top = [...all, ...unknown].filter((x) => x.total > 0).sort((a, b) => b.total - a.total).slice(0, TOP_N)
    .map((x) => ({ key: x.key, committee: x.committee, team: x.team, total: x.total }));
  return { committees, unknown, emptyCount: all.filter((x) => x.empty).length, top };
}

function daysOf(live: ApplyOrder[]) {
  const m = new Map<string, { app: number; paper: number }>();
  for (const o of live) {
    const d = kstDay(o.created_at);
    if (!d) continue;
    const x = m.get(d) ?? { app: 0, paper: 0 };
    if (o.source === "paper") x.paper++; else x.app++;
    m.set(d, x);
  }
  let ca = 0, cp = 0;
  return [...m.keys()].sort().map((day) => {
    const x = m.get(day)!;
    ca += x.app; cp += x.paper;
    return { day, app: x.app, paper: x.paper, cumApp: ca, cumPaper: cp };
  });
}

export function buildApplyStats(input: ApplyInput) {
  const pr = prep(input);
  const st = zero();
  for (const o of pr.live) addCount(st, o.status);
  const hasDir = !!input.people;
  const base = hasDir ? input.people!.filter(inBase) : [];
  const baseIds = new Set(base.map((p) => p.person_id));
  const positions = hasDir ? sortCells(cellsBy(base, (p) => cellOf("pos", p), pr), POS_GROUPS).map((g) => ({
    ...g, details: sortCells(cellsBy(base.filter((p) => cellOf("pos", p) === g.key), (p) => cellOf("posDetail", p), pr), []),
  })) : null;
  const servedApplied = [...pr.served].filter((id) => pr.applied.has(id)).length;
  return {
    year: input.year, sourceDate: input.sourceDate, now: input.now, baseLabel: BASE_LABEL,
    summary: {
      applicants: pr.applicantKeys.size, rows: pr.live.length,
      status: { apply: st.apply, accept: st.accept, appoint: st.appoint },
      unlinked: pr.unlinkedKeys.size, unlinkedRows: pr.live.filter((o) => o.person_id === null).length,
      dropped: pr.dropped, testerRows: pr.testerRows,
      base: hasDir ? base.length : null,
      outsideBase: hasDir ? [...pr.applied].filter((id) => !baseIds.has(id)).length : null,
      carry: hasDir ? { served: pr.served.size, applied: servedApplied, notyet: pr.served.size - servedApplied } : null,
    },
    positions,
    gus: hasDir ? sortCells(cellsBy(base, guKey, pr), BE_GU, NO_GU) : null,
    ages: hasDir ? sortCells(cellsBy(base, (p) => ageKey(p.age), pr), AGE_KEYS) : null,
    sexes: hasDir ? sortCells(cellsBy(base, (p) => sexKey(p.gender), pr), SEX_KEYS) : null,
    teams: teamsOf(input, pr.live),
    days: daysOf(pr.live),
  };
}
```

- [ ] **Step 4: 시험이 통과하는지 본다**

Run: `cd /c/Projects/church-admin && node --experimental-strip-types --test tests/apply-stats.test.mjs 2>&1 | tail -6`
Expected: `# pass 8` · `# fail 0`

- [ ] **Step 5: 커밋한다**

```bash
cd /c/Projects/church-admin && python tools/preflight.py 2>&1 | grep -E "모두 통과|실패" | tail -2
git add -- supabase/functions/church-admin/apply-stats.ts tests/apply-stats.test.mjs
git commit -m "feat(2027 신청 분석): 세는 규칙 buildApplyStats — 사람 기준 · 취소·미채택·시험 참여자 빼기 · 분모 장년(inBase 한 곳) · 직분 큰 묶음›세부 · 교구·나이·성별 · 2026 이어 섬김 · 사역별 빈자리 · 날짜 누적

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD | tail -4
```

---

### Task 2: 명단 고르기 `peopleReqError` · `pickApplyPeople`

**Files:**
- Modify: `c:\Projects\church-admin\supabase\functions\church-admin\apply-stats.ts`(맨 끝에 더하기)
- Modify: `c:\Projects\church-admin\tests\apply-stats.test.mjs`(맨 끝에 더하기 · import 줄 고치기)

**Interfaces:**
- Consumes: Task 1 의 `prep` · `cellOf` · `inBase` · `whoOf` · `personKeyOf` · `teamKey` · 타입들.
- Produces:
  - `AXES = ["pos","posDetail","gu","age","sex","team","carry2026"]` · `WHICH = ["applied","notyet"]`
  - 타입 `PeopleReq = { axis: string; value: string; which: string }`
  - `peopleReqError(req, isSuper) → null | "bad-request" | "super-only"`(데이터를 읽기 전에 핸들러가 먼저 부른다)
  - `pickApplyPeople(input, req, isSuper) → { ok: true, list: PeopleRow[] } | { ok: false, error: "bad-request" | "super-only" | "no-directory" }`
  - `PeopleRow`: applied → `{ name, who, posDetail, teams: { committee, team, status }[] }` · notyet → `{ name, who, posDetail }` · carry2026 → `{ name, who, served: { committee, team }[] }` · 차례는 who → name(한국어 정렬)

- [ ] **Step 1: 실패하는 시험을 더한다**

`tests/apply-stats.test.mjs` 의 import 줄을 바꾼다:

```js
import { buildApplyStats, pickApplyPeople, peopleReqError, teamKey, ageKey, sexKey, AGE_KEYS, NO_GU, BASE_LABEL } from "../supabase/functions/church-admin/apply-stats.ts";
```

파일 맨 끝에 더한다:

```js
const world = () => base({
  people: [P(1, { name: "가", position: "권사", position_detail: "시무권사" }),
    P(2, { name: "나", position: "권사", position_detail: "시무권사", mok1: "기쁨", mok3: "기쁨-3" }),
    P(3, { name: "다", kind2: "학생", position: "권사", position_detail: "시무권사" })],
  orders: [O(1, { person_id: 1, team: "찬양팀" }), O(2, { person_id: 1, team: "성가대", status: "임명확정" }),
    O(3, { name: "라", who: "소망 2목장", team: "찬양팀" })],
  served2026: [{ person_id: 2, committee: "예배위원회", team: "안내팀" }, { person_id: 2, committee: "예배위원회", team: "안내팀" },
    { person_id: 1, committee: "x", team: "y" }],
});

test("명단 — 신청한 분(사역 담당자도) · 칸 지도 밖의 값은 없다", () => {
  const r = pickApplyPeople(world(), { axis: "posDetail", value: "시무권사", which: "applied" }, false);
  assert.deepEqual(r, { ok: true, list: [{ name: "가", who: "화평 20목장", posDetail: "시무권사",
    teams: [{ committee: "예배위원회", team: "찬양팀", status: "신청완료" }, { committee: "예배위원회", team: "성가대", status: "임명확정" }] }] });
});

test("명단 — 아직 안 한 분은 총괄만(super-only) · 아이는 분모 밖이라 안 나온다", () => {
  assert.deepEqual(pickApplyPeople(world(), { axis: "pos", value: "권사", which: "notyet" }, false), { ok: false, error: "super-only" });
  assert.deepEqual(pickApplyPeople(world(), { axis: "pos", value: "권사", which: "notyet" }, true),
    { ok: true, list: [{ name: "나", who: "기쁨 3목장", posDetail: "시무권사" }] });
});

test("명단 — 2026 섬김 · 아직 안 함은 사역 담당자도 · 2026 사역은 겹치지 않게", () => {
  assert.deepEqual(pickApplyPeople(world(), { axis: "carry2026", value: "", which: "notyet" }, false),
    { ok: true, list: [{ name: "나", who: "기쁨 3목장", served: [{ committee: "예배위원회", team: "안내팀" }] }] });
});

test("명단 — 팀: 교적과 안 이어진 신청도 신청서의 이름·소속으로 · who → 이름 차례", () => {
  const r = pickApplyPeople(world(), { axis: "team", value: teamKey("예배위원회", "찬양팀"), which: "applied" }, false);
  assert.deepEqual(r.list.map((x) => [x.name, x.who, x.posDetail]), [["라", "소망 2목장", ""], ["가", "화평 20목장", "시무권사"]]);
});

test("명단 — 잘못된 요청 · 명부 없음 · 응답에 교인ID 없음", () => {
  const q = (req, s = true) => peopleReqError(req, s);
  assert.equal(q({ axis: "nope", value: "x", which: "applied" }), "bad-request");
  assert.equal(q({ axis: "team", value: "a|b", which: "notyet" }), "bad-request");
  assert.equal(q({ axis: "carry2026", value: "", which: "applied" }), "bad-request");
  assert.equal(q({ axis: "pos", value: "", which: "applied" }), "bad-request");
  assert.equal(q({ axis: "pos", value: "x".repeat(201), which: "applied" }), "bad-request");
  assert.equal(q({ axis: "gu", value: "화평", which: "notyet" }, false), "super-only");
  assert.equal(q({ axis: "carry2026", value: "", which: "notyet" }, false), null);
  const noDir = { ...world(), people: null };
  assert.deepEqual(pickApplyPeople(noDir, { axis: "pos", value: "권사", which: "applied" }, true), { ok: false, error: "no-directory" });
  assert.equal(pickApplyPeople(noDir, { axis: "team", value: teamKey("예배위원회", "찬양팀"), which: "applied" }, false).ok, true);
  const all = JSON.stringify([
    pickApplyPeople(world(), { axis: "pos", value: "권사", which: "applied" }, true),
    pickApplyPeople(world(), { axis: "pos", value: "권사", which: "notyet" }, true),
    pickApplyPeople(world(), { axis: "carry2026", value: "", which: "notyet" }, true)]);
  assert.ok(!/person_id|user_id|phone|birth/.test(all));
});
```

- [ ] **Step 2: 시험이 실패하는지 본다**

Run: `cd /c/Projects/church-admin && node --experimental-strip-types --test tests/apply-stats.test.mjs 2>&1 | tail -6`
Expected: FAIL — `pickApplyPeople`(또는 `peopleReqError`)가 export 되지 않았다는 SyntaxError

- [ ] **Step 3: 구현한다** — `apply-stats.ts` 맨 끝에 더한다

```ts
// ---------- 명단(ministryApplyPeople) ----------
export const AXES = ["pos", "posDetail", "gu", "age", "sex", "team", "carry2026"];
export const WHICH = ["applied", "notyet"];
export type PeopleReq = { axis: string; value: string; which: string };
type TeamLine = { committee: string; team: string; status: string };
export type PeopleRow = { name: string; who: string; posDetail?: string; teams?: TeamLine[]; served?: { committee: string; team: string }[] };

// 데이터를 읽기 전에 핸들러가 먼저 부른다. 「아직 안 한 분」(carry2026 빼고)은 총괄만 — 교인명부의 사람을 사역 담당자에게 내보내지 않는다.
//   carry2026 은 2026 사역 이력의 분들이라 사역 담당자도 이미 📜 사역 이력에서 본다(친구 2026-11-30).
export function peopleReqError(req: PeopleReq, isSuper: boolean): string | null {
  const axis = t(req?.axis), value = t(req?.value), which = t(req?.which);
  if (!AXES.includes(axis) || !WHICH.includes(which)) return "bad-request";
  if (value.length > 200) return "bad-request";
  if (axis !== "carry2026" && !value) return "bad-request";
  if (axis === "carry2026" && which !== "notyet") return "bad-request";
  if (axis === "team" && which !== "applied") return "bad-request";
  if (which === "notyet" && axis !== "carry2026" && !isSuper) return "super-only";
  return null;
}

export function pickApplyPeople(input: ApplyInput, req: PeopleReq, isSuper: boolean):
  { ok: true; list: PeopleRow[] } | { ok: false; error: string } {
  const err = peopleReqError(req, isSuper);
  if (err) return { ok: false, error: err };
  const axis = t(req.axis), value = t(req.value), which = t(req.which);
  const pr = prep(input);
  const teamsBy = new Map<string, TeamLine[]>();
  for (const o of pr.live) {
    const k = personKeyOf(o);
    const a = teamsBy.get(k) ?? [];
    a.push({ committee: t(o.committee), team: t(o.team), status: t(o.status) });
    teamsBy.set(k, a);
  }
  const order = (a: PeopleRow, b: PeopleRow) => a.who.localeCompare(b.who, "ko") || a.name.localeCompare(b.name, "ko");
  if (axis === "team") {
    const rows = new Map<string, PeopleRow>();
    for (const o of pr.live) {
      if (teamKey(o.committee, o.team) !== value) continue;
      const k = personKeyOf(o);
      if (rows.has(k)) continue;
      const p = o.person_id !== null && pr.byId ? pr.byId.get(o.person_id) : undefined;
      rows.set(k, { name: p ? t(p.name) : t(o.name), who: p ? whoOf(p) : t(o.who), posDetail: p ? cellOf("posDetail", p) : "",
        teams: teamsBy.get(k) ?? [] });
    }
    return { ok: true, list: [...rows.values()].sort(order) };
  }
  if (!pr.byId || !input.people) return { ok: false, error: "no-directory" };
  if (axis === "carry2026") {
    const servedBy = new Map<number, { committee: string; team: string }[]>();
    for (const h of input.served2026) {
      if (!pr.served.has(h.person_id) || pr.applied.has(h.person_id)) continue;
      const a = servedBy.get(h.person_id) ?? [];
      const x = { committee: t(h.committee), team: t(h.team) };
      if (!a.some((y) => y.committee === x.committee && y.team === x.team)) a.push(x);
      servedBy.set(h.person_id, a);
    }
    const list = [...servedBy.entries()].map(([id, served]) => {
      const p = pr.byId!.get(id)!;
      return { name: t(p.name), who: whoOf(p), served };
    });
    return { ok: true, list: list.sort(order) };
  }
  const list: PeopleRow[] = [];
  for (const p of input.people) {
    if (!inBase(p) || cellOf(axis, p) !== value) continue;
    const did = pr.applied.has(p.person_id);
    if ((which === "applied") !== did) continue;
    const row = { name: t(p.name), who: whoOf(p), posDetail: cellOf("posDetail", p) };
    list.push(which === "applied" ? { ...row, teams: teamsBy.get("p:" + p.person_id) ?? [] } : row);
  }
  return { ok: true, list: list.sort(order) };
}
```

- [ ] **Step 4: 시험이 통과하는지 본다**

Run: `cd /c/Projects/church-admin && node --experimental-strip-types --test tests/apply-stats.test.mjs 2>&1 | tail -6`
Expected: `# pass 13` · `# fail 0`

- [ ] **Step 5: 커밋한다**

```bash
cd /c/Projects/church-admin && python tools/preflight.py 2>&1 | grep -E "모두 통과|실패" | tail -2
git add -- supabase/functions/church-admin/apply-stats.ts tests/apply-stats.test.mjs
git commit -m "feat(2027 신청 분석): 명단 고르기 pickApplyPeople · 요청 검사 peopleReqError — 아직 안 한 분은 총괄만(2026 섬김 빼고) · 칸 지도로만(교인ID·연락처 없음)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD | tail -4
```

---

### Task 3: 서버 액션 둘 · 권한 · 개발 서버

**Files:**
- Modify: `c:\Projects\church-admin\supabase\functions\church-admin\authz.ts`(`ministryStats: "ministry",` 줄 바로 아래)
- Modify: `c:\Projects\church-admin\supabase\functions\church-admin\index.ts`(import · `ministryStats()` 함수 바로 아래 · `switch` 의 `case "ministryStats"` 바로 아래)
- Modify: `c:\Projects\church-admin\tests\authz.test.mjs`(사역 액션 목록)
- Modify: `c:\Projects\church-admin\tests\server.dev.test.mjs`(`PROBE` 의 `ministryStats: {},` 아래 · 시험 하나)

**Interfaces:**
- Consumes: Task 1·2 의 `buildApplyStats` · `peopleReqError` · `pickApplyPeople` · `ApplyInput`. `index.ts` 안의 기존 도우미 — `ministryYear()` · `allRows(build)` · `appUserWho(u)` · `churchLookupLinked(names)` · `linkOrders(rows, look)` · `linksOf("order", ids) → Map<row_id, { person_id }>` · `testerKeys()` · `keysToUserIds(keys)` · `peopleSource() → { source_date, total } | null` · `db` · `Ctx`(`ctx.roles`).
- Produces: 액션 `ministryApplyStats`(몸통 `{}` → `{ ok:true, ...buildApplyStats 결과 }`) · `ministryApplyPeople`(몸통 `{ axis, value, which }` → `pickApplyPeople` 결과 그대로). 역할 둘 다 `"ministry"`(총괄은 늘 들어온다).

- [ ] **Step 1: 실패하는 시험을 고친다**

`tests/authz.test.mjs` 의 사역 액션 목록(`"ministryAppointed",` 가 있는 줄)을 이렇게 바꾼다:

```js
    "ministryApplyPeople", "ministryApplyStats", "ministryAppointed", "ministryCatalogAdmin", "ministryCatalogOrder",
```

Run: `cd /c/Projects/church-admin && node --experimental-strip-types --test tests/authz.test.mjs 2>&1 | tail -5`
Expected: FAIL — deepEqual 에서 `ministryApplyPeople` · `ministryApplyStats` 가 없다

- [ ] **Step 2: 권한 표 두 줄** — `authz.ts` 의 `ministryStats: "ministry",` 바로 아래

```ts
  // 📈 2027 신청 분석(2026-11-30 · 설계 성경암송 docs/superpowers/specs/2026-11-30-ministry-2027-apply-stats-design.md) — 읽기만 · 기록 없음.
  //   ministryApplyStats 는 수만. ministryApplyPeople 의 「아직 안 한 분」(carry2026 빼고)은 핸들러가 총괄만 들인다(apply-stats.ts peopleReqError).
  ministryApplyStats: "ministry",
  ministryApplyPeople: "ministry",
```

Run: `cd /c/Projects/church-admin && node --experimental-strip-types --test tests/authz.test.mjs 2>&1 | tail -3`
Expected: `# fail 0`

- [ ] **Step 3: 서버 핸들러** — `index.ts`

(a) import — `import { buildStats as buildMinistryStats } from "./ministry-stats.ts";` 줄 바로 아래:

```ts
import { buildApplyStats, peopleReqError, pickApplyPeople, type ApplyInput } from "./apply-stats.ts";   // 📈 2027 신청 분석(2026-11-30)
```

(b) `async function ministryStats() { … }` 함수가 끝난 바로 아래:

```ts
// 📈 2027 신청 분석(2026-11-30) — 재료를 읽어 apply-stats.ts 로 센다. 수만(ministryApplyStats) · 칸 하나의 명단(ministryApplyPeople).
//   ⚠️ 신청 현황(ministryList)처럼 그때그때 교적 잇기를 한 번 한다(linkOrders — 자동 줄만 · 사람이 정한 줄은 그대로) — 막 들어온 신청도 직분으로 나뉘게.
//   ⚠️ ministry_history 는 2026 년만 읽는다(그 앞 해는 친구가 믿지 않는다 · 설계 §1).
async function applyStatsInput(): Promise<ApplyInput> {
  const year = await ministryYear();
  const rows = await allRows(() => db.from("ministry_orders")
    .select("id,user_id,committee,team,status,created_at,name,who,phone,source")
    .eq("year", year).order("id", { ascending: true }));
  const need = [...new Set(rows.filter((r) => !r.name || !r.who).map((r) => r.user_id).filter(Boolean))];
  const umap = new Map<string, any>();
  for (let i = 0; i < need.length; i += 200) {
    const { data, error } = await db.from("users").select("id,type,gu,mok,bu,grade,name").in("id", need.slice(i, i + 200));
    if (error) throw error;
    for (const u of (data ?? []) as any[]) umap.set(u.id, u);
  }
  const named = rows.map((r) => {
    const u = umap.get(r.user_id);
    return { ...r, name: r.name || u?.name || "", who: r.who || (u ? appUserWho(u) : "") };
  });
  await linkOrders(named.map((r) => ({ id: r.id, name: r.name, who: r.who, phone: r.phone ?? "" })),
    await churchLookupLinked(named.map((r) => r.name)));
  const links = await linksOf("order", named.map((r) => Number(r.id)));
  const testerIds = new Set((await keysToUserIds(await testerKeys())).values());
  const src = await peopleSource();
  const people = src ? (await allRows(() => db.from("church_people")
      .select("person_id,name,position,position_detail,gender,age,kind2,mok1,mok3").order("person_id", { ascending: true })))
    .map((p: any) => ({ person_id: Number(p.person_id), name: p.name ?? "", position: p.position ?? "", position_detail: p.position_detail ?? "",
      gender: p.gender ?? "", age: p.age === null || p.age === undefined ? null : Number(p.age), kind2: p.kind2 ?? "", mok1: p.mok1 ?? "", mok3: p.mok3 ?? "" }))
    : null;
  const served2026 = (await allRows(() => db.from("ministry_history").select("id,person_id,committee,team")
      .eq("year", 2026).is("deleted_at", null).not("person_id", "is", null).order("id", { ascending: true })))
    .map((h: any) => ({ person_id: Number(h.person_id), committee: h.committee ?? "", team: h.team ?? "" }));
  const catalog = (await allRows(() => db.from("ministry_catalog").select("id,committee,group_name,team,kind,capacity_note,sort_order")
      .eq("year", year).order("sort_order", { ascending: true }).order("id", { ascending: true })))
    .map((c: any) => ({ committee: c.committee ?? "", group_name: c.group_name ?? "", team: c.team ?? "", kind: c.kind ?? "apply",
      capacity_note: c.capacity_note ?? "" }));
  return {
    year,
    orders: named.map((r) => {
      const l = links.get(Number(r.id));
      return { id: Number(r.id), status: r.status ?? "", source: r.source === "paper" ? "paper" : "app", created_at: r.created_at ?? "",
        committee: r.committee ?? "", team: r.team ?? "", name: r.name, who: r.who, tester: testerIds.has(r.user_id),
        person_id: l && l.person_id !== null && l.person_id !== undefined ? Number(l.person_id) : null };
    }),
    people, served2026, catalog, sourceDate: src?.source_date ?? null, now: new Date().toISOString(),
  };
}
async function ministryApplyStats() {
  return { ok: true, ...buildApplyStats(await applyStatsInput()) };
}
async function ministryApplyPeople(ctx: Ctx, b: any) {
  const req = { axis: String(b?.axis ?? ""), value: String(b?.value ?? ""), which: String(b?.which ?? "") };
  const isSuper = ctx.roles.includes("super");
  const err = peopleReqError(req, isSuper);   // 재료를 읽기 전에 — 거절할 요청에 명부를 읽지 않는다
  if (err) return { ok: false, error: err };
  return pickApplyPeople(await applyStatsInput(), req, isSuper);
}
```

(c) `switch` — `case "ministryStats":` 줄 바로 아래:

```ts
      case "ministryApplyStats":  return json(await ministryApplyStats());            // 📈 2027 신청 분석(2026-11-30)
      case "ministryApplyPeople": return json(await ministryApplyPeople(ctx, b));
```

- [ ] **Step 4: 개발 서버 시험을 더한다** — `tests/server.dev.test.mjs`

`PROBE` 의 `ministryStats: {},` 줄 바로 아래:

```js
  // 📈 2027 신청 분석(2026-11-30) — 읽기만 · 없는 팀의 명단(빈 목록)
  ministryApplyStats: {},
  ministryApplyPeople: { axis: "team", value: "없는 위원회|없는 팀", which: "applied" },
```

파일 맨 끝에 시험 하나:

```js
test("📈 2027 신청 분석 — 수만 · 아직 안 한 분은 총괄만 · 명단은 칸 지도로만", async () => {
  const s = await call(people.ministry.token, "ministryApplyStats", {});
  assert.equal(s.status, 200);
  assert.equal(s.body.ok, true);
  assert.ok(Array.isArray(s.body.days) && Array.isArray(s.body.teams.committees));
  const m = await call(people.ministry.token, "ministryApplyPeople", { axis: "pos", value: "권사", which: "notyet" });
  assert.deepEqual([m.body.ok, m.body.error], [false, "super-only"]);
  const c = await call(people.ministry.token, "ministryApplyPeople", { axis: "carry2026", value: "", which: "notyet" });
  assert.notEqual(c.status, 500);
  assert.notEqual(c.body.error, "super-only");
  const p = await call(people.super.token, "ministryApplyPeople", { axis: "pos", value: "권사", which: "notyet" });
  assert.notEqual(p.status, 500);
  for (const r of p.body.list ?? []) assert.deepEqual(Object.keys(r).sort(), ["name", "posDetail", "who"]);
});
```

- [ ] **Step 5: 순수 시험 · preflight**

Run: `cd /c/Projects/church-admin && python tools/preflight.py 2>&1 | grep -E "통과|실패" | tail -4`
Expected: 마지막 줄 「모두 통과」

- [ ] **Step 6: 커밋한다** (개발 배포 가드는 커밋된 것만 올린다)

```bash
cd /c/Projects/church-admin
git add -- supabase/functions/church-admin/authz.ts supabase/functions/church-admin/index.ts tests/authz.test.mjs tests/server.dev.test.mjs
git commit -m "feat(2027 신청 분석): 서버 액션 ministryApplyStats(수만) · ministryApplyPeople(명단 · 아직 안 한 분은 총괄만) — 그때그때 교적 잇기 · 2026 사역 이력만 · 권한 표·PROBE

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD | tail -6
```

- [ ] **Step 7: 개발 서버에 올리고 개발 시험** (다른 세션이 개발 서버를 올리는 중이면 기다린다)

```bash
cd /c/Projects/church-admin && python tools/deploy-fn.py church-admin --dev --allow-ahead 2>&1 | tail -5
set -a; . ~/.church-admin/dev.env; set +a
node --experimental-strip-types --test --test-name-pattern="2027 신청 분석|권한 표|PROBE" tests/server.dev.test.mjs 2>&1 | tail -8
```
Expected: 가드가 「올림」 · 시험 `# fail 0`. 실패하면 응답 본문(`r.body`)을 보고 Step 3 을 고친 뒤 Step 5~7 을 다시.

---

### Task 4: 화면 논리 `apply-stats-logic.js`

**Files:**
- Create: `c:\Projects\church-admin\js\menus\ministry\apply-stats-logic.js`
- Test: `c:\Projects\church-admin\tests\apply-stats-logic.test.mjs`

**Interfaces:**
- Consumes: Task 1 `buildApplyStats` 결과 모양(시험이 진짜 함수로 만든다) · Task 2 `PeopleRow` 모양.
- Produces(Task 5 가 쓴다): `TABS`(`[["pos","직분"],["gu","교구"],["team","사역"],["demo","나이·성별"],["day","날짜"]]`) · `INSIGHT_MIN`(30) · `NO_DIR` · `NO_GU`(`"교구 없음"` — 서버와 같은 글자) · `pct(n,d)→number|null` · `pctText(n,d)→"33.3%"|"—"` · `barWidth(n,d)→0~100` · `summaryCards(d)→{key,title,value,sub,act?}[4]` · `carryNote(d)→string` · `insightLines(d)→string[]` · `howLines(d)→string[]`(첫 줄 = 분모) · `dayRows(days)→{day,add,app,paper,cum,wApp,wPaper}[]` · `teamBadge(row)→"임명직"|"빈자리"|""` · `cellTitle(axis,value)→string` · `statusShort(s)→"신청"|"접수"|"임명"|s` · `peopleLine(row)→{sub,extra}`

- [ ] **Step 1: 실패하는 시험을 쓴다**

`c:\Projects\church-admin\tests\apply-stats-logic.test.mjs`:

```js
// 📈 2027 신청 분석(2026-11-30) — 화면 논리(js/menus/ministry/apply-stats-logic.js · 순수) · preflight 가 돈다.
//   서버 응답은 진짜 buildApplyStats 로 만든다 — 서버와 화면의 칸 이름이 어긋나면 여기서 잡힌다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildApplyStats, NO_GU as SERVER_NO_GU, BASE_LABEL } from "../supabase/functions/church-admin/apply-stats.ts";
import { TABS, INSIGHT_MIN, NO_DIR, NO_GU, pctText, barWidth, summaryCards, carryNote, insightLines, howLines, dayRows, teamBadge,
  cellTitle, statusShort, peopleLine } from "../js/menus/ministry/apply-stats-logic.js";

const P = (id, o = {}) => ({ person_id: id, name: "교인" + id, position: "", position_detail: "", gender: "", age: 50, kind2: "장년",
  mok1: "화평", mok3: "화평-20", ...o });
const O = (id, o = {}) => ({ id, status: "신청완료", source: "app", created_at: "2026-12-03T01:00:00Z", committee: "예배위원회", team: "찬양팀",
  name: "신청" + id, who: "화평 20목장", tester: false, person_id: null, ...o });
const IN = (o = {}) => ({ year: 2027, orders: [], people: [], served2026: [], catalog: [], sourceDate: "2026-11-30", now: "2026-12-05T00:00:00Z", ...o });
const many = (n, from, o) => Array.from({ length: n }, (_, i) => P(from + i, o));

test("서버와 같은 글자 · 탭 다섯", () => {
  assert.equal(NO_GU, SERVER_NO_GU);
  assert.deepEqual(TABS.map(([k]) => k), ["pos", "gu", "team", "demo", "day"]);
  assert.equal(INSIGHT_MIN, 30);
});

test("신청률 글 · 막대 폭", () => {
  assert.equal(pctText(1, 3), "33.3%");
  assert.equal(pctText(0, 0), "—");
  assert.equal(barWidth(5, 4), 100);
  assert.equal(barWidth(0, 0), 0);
});

test("요약 카드 — 2026 아직 안 함 카드는 수가 있을 때만 누른다 · 못 맞춘 신청이 있으면 한 줄", () => {
  const d = buildApplyStats(IN({ people: [P(1), P(2)], orders: [O(1, { person_id: 1 }), O(2, { name: "x", who: "y" })],
    served2026: [{ person_id: 1, committee: "a", team: "b" }, { person_id: 2, committee: "a", team: "b" }] }));
  const c = summaryCards(d);
  assert.deepEqual(c.map((x) => x.key), ["applicants", "status", "unlinked", "carry"]);
  assert.deepEqual([c[0].value, c[0].sub], ["2분", "건수 2건"]);
  assert.equal(c[1].value, "신청 2 · 접수 0 · 임명 0");
  assert.deepEqual([c[3].value, c[3].act], ["1분", true]);
  assert.equal(c[3].sub, "2026에 섬기신 2분 중 50%");
  assert.equal(carryNote(d), "교적 못 맞춘 신청 1건이 있어 이 수가 실제보다 많을 수 있어요");
});

test("요약 카드 — 명부가 없으면 2026 칸은 「—」 · 누르지 않는다", () => {
  const d = buildApplyStats(IN({ people: null, orders: [O(1)] }));
  const c = summaryCards(d)[3];
  assert.deepEqual([c.value, c.sub, !!c.act], ["—", NO_DIR, false]);
  assert.equal(carryNote(d), "");
});

test("한눈에 — 분모 30 미만 · 직분 없음 · 교구 없음은 빼고, 뽑을 것이 없으면 줄이 없다", () => {
  const people = [...many(30, 1, { position: "안수집사", position_detail: "시무안수집사", mok1: "믿음" }),
    ...many(30, 101, { position: "권사", position_detail: "시무권사", mok1: "소망" }),
    ...many(5, 201, { position: "장로", position_detail: "시무장로", mok1: "사랑" })];
  const d = buildApplyStats(IN({ people, orders: [O(1, { person_id: 101 }), O(2, { person_id: 102 }), O(3, { person_id: 1 })],
    catalog: [{ committee: "예배위원회", group_name: "", team: "안내팀", kind: "apply", capacity_note: "" }] }));
  assert.deepEqual(insightLines(d), ["신청률이 가장 낮은 직분: 시무안수집사 3.3% (1/30분)", "아직 신청이 없는 팀: 1곳",
    "신청률이 가장 높은 교구: 소망 6.7%"]);
  assert.deepEqual(insightLines(buildApplyStats(IN({ people: [P(1)] }))), []);
});

test("셈 — 첫 줄은 분모 · 뺀 것 · 분모 밖은 있을 때만 · 기준 시각은 한국 시각", () => {
  const d = buildApplyStats(IN({ people: [P(1), P(2, { kind2: "학생" })],
    orders: [O(1, { person_id: 2 }), O(2, { status: "취소" }), O(3, { tester: true })] }));
  const h = howLines(d);
  assert.equal(h[0], `분모: ${BASE_LABEL} 1분 — 신청률 = 그 칸에서 신청한 분 ÷ 그 칸의 교인 수`);
  assert.ok(h.includes("뺀 것: 취소·미채택 1건 · 🧪 시험 참여자 1건"));
  assert.ok(h.includes("분모 밖(교회학교·학생 또는 명부에 없음) 신청 1분은 직분·교구·나이 칸에서 뺐어요"));
  assert.ok(h.includes("교인명부 기준일 2026-11-30"));
  assert.ok(h.includes("기준 시각 2026-12-05 09:00"));
  assert.equal(howLines(buildApplyStats(IN({ people: null })))[0], "분모: " + NO_DIR);
});

test("날짜 줄 · 팀 표시 · 창 제목 · 상태 줄임 · 명단 한 줄", () => {
  assert.deepEqual(dayRows([{ day: "2026-12-03", app: 1, paper: 1, cumApp: 1, cumPaper: 1 }, { day: "2026-12-04", app: 2, paper: 0, cumApp: 3, cumPaper: 1 }]),
    [{ day: "12/03", add: 2, app: 1, paper: 1, cum: 2, wApp: 25, wPaper: 25 }, { day: "12/04", add: 2, app: 2, paper: 0, cum: 4, wApp: 75, wPaper: 25 }]);
  assert.equal(teamBadge({ kind: "appoint", empty: false }), "임명직");
  assert.equal(teamBadge({ kind: "apply", empty: true }), "빈자리");
  assert.equal(teamBadge({ kind: "apply", empty: false }), "");
  assert.equal(cellTitle("team", "예배위원회|찬양팀"), "팀 · 찬양팀");
  assert.equal(cellTitle("posDetail", "시무권사"), "직분 · 시무권사");
  assert.equal(cellTitle("age", "50대"), "연령대 · 50대");
  assert.equal(statusShort("임명확정"), "임명");
  assert.deepEqual(peopleLine({ name: "가", who: "화평 20목장", posDetail: "시무권사",
    teams: [{ committee: "a", team: "찬양팀", status: "신청완료" }, { committee: "a", team: "성가대", status: "임명확정" }] }),
    { sub: "화평 20목장 · 시무권사", extra: "찬양팀(신청) · 성가대(임명)" });
  assert.deepEqual(peopleLine({ name: "나", who: "기쁨 3목장", served: [{ committee: "a", team: "안내팀" }] }),
    { sub: "기쁨 3목장", extra: "2026: 안내팀" });
});
```

- [ ] **Step 2: 시험이 실패하는지 본다**

Run: `cd /c/Projects/church-admin && node --experimental-strip-types --test tests/apply-stats-logic.test.mjs 2>&1 | tail -5`
Expected: FAIL — `Cannot find module '…/apply-stats-logic.js'`

- [ ] **Step 3: 구현한다**

`c:\Projects\church-admin\js\menus\ministry\apply-stats-logic.js`:

```js
// 📈 2027 신청 분석 — 화면 논리(순수 · DOM 없음 · 2026-11-30). tests/apply-stats-logic.test.mjs 가 같은 파일을 읽는다.
//   수는 서버(apply-stats.ts buildApplyStats)가 센 그대로 — 여기서는 글 · 차례 · 막대 폭만.
//   ⚠️ 세는 법이 바뀌면 howLines 글과 설계(성경암송 docs/superpowers/specs/2026-11-30-ministry-2027-apply-stats-design.md §2)도 함께.
export const TABS = [["pos", "직분"], ["gu", "교구"], ["team", "사역"], ["demo", "나이·성별"], ["day", "날짜"]];
export const INSIGHT_MIN = 30;   // 「한눈에」에서 신청률을 견줄 때 분모가 이보다 작은 칸은 뺀다(몇 분뿐인 칸이 0%로 맨 위에 오지 않게)
export const NO_DIR = "교인명부가 없어 나눌 수 없어요";
export const NO_GU = "교구 없음";   // 서버 apply-stats.ts NO_GU 와 같은 글자(시험이 맞댄다)
const STATUS_SHORT = { "신청완료": "신청", "접수완료": "접수", "임명확정": "임명" };

const num = (n) => Number(n || 0).toLocaleString("ko-KR");
export const pct = (n, d) => (d > 0 ? Math.round((n * 1000) / d) / 10 : null);
export const pctText = (n, d) => { const p = pct(n, d); return p === null ? "—" : p + "%"; };
export const barWidth = (n, d) => { const p = pct(n, d); return p === null ? 0 : Math.max(0, Math.min(100, p)); };
export const statusShort = (s) => STATUS_SHORT[s] || s;
const kstTime = (iso) => {
  const ms = new Date(iso).getTime();
  return Number.isFinite(ms) ? new Date(ms + 9 * 3600 * 1000).toISOString().slice(0, 16).replace("T", " ") : "";
};

const CARRY_TITLE = "2026 섬김 · 2027 아직 신청 안 함";
export function summaryCards(d) {
  const s = d.summary, c = s.carry;
  return [
    { key: "applicants", title: "신청한 분", value: num(s.applicants) + "분", sub: "건수 " + num(s.rows) + "건" },
    { key: "status", title: "상태(건)", value: `신청 ${num(s.status.apply)} · 접수 ${num(s.status.accept)} · 임명 ${num(s.status.appoint)}`, sub: "취소·미채택·시험 참여자는 빼고" },
    { key: "unlinked", title: "교적 못 맞춤", value: num(s.unlinked) + "분", sub: "직분·교구로 나뉘지 않아요" },
    c ? { key: "carry", title: CARRY_TITLE, value: num(c.notyet) + "분", sub: `2026에 섬기신 ${num(c.served)}분 중 ${pctText(c.notyet, c.served)}`, act: c.notyet > 0 }
      : { key: "carry", title: CARRY_TITLE, value: "—", sub: NO_DIR },
  ];
}
export function carryNote(d) {
  const s = d.summary;
  return s.carry && s.unlinkedRows > 0 ? `교적 못 맞춘 신청 ${num(s.unlinkedRows)}건이 있어 이 수가 실제보다 많을 수 있어요` : "";
}

// 「한눈에」 — 규칙으로 뽑는 문장(AI 아님). 동률이면 앞 차례(서버가 정한 차례)가 이긴다.
export function insightLines(d) {
  const out = [];
  if (d.positions) {
    const det = d.positions.flatMap((g) => g.details).filter((c) => c.key !== "직분 없음" && c.base >= INSIGHT_MIN);
    if (det.length) {
      const low = det.reduce((a, c) => (pct(c.applied, c.base) < pct(a.applied, a.base) ? c : a));
      out.push(`신청률이 가장 낮은 직분: ${low.key} ${pctText(low.applied, low.base)} (${num(low.applied)}/${num(low.base)}분)`);
    }
  }
  if (d.teams.emptyCount > 0) out.push(`아직 신청이 없는 팀: ${num(d.teams.emptyCount)}곳`);
  if (d.gus) {
    const gs = d.gus.filter((c) => c.key !== NO_GU && c.base >= INSIGHT_MIN);
    if (gs.length) {
      const hi = gs.reduce((a, c) => (pct(c.applied, c.base) > pct(a.applied, a.base) ? c : a));
      out.push(`신청률이 가장 높은 교구: ${hi.key} ${pctText(hi.applied, hi.base)}`);
    }
  }
  return out;
}

// 「셈」 — 첫 줄(분모)은 화면에 늘 보이고, 나머지는 접어 둔다
export function howLines(d) {
  const s = d.summary, out = [];
  out.push(s.base === null ? "분모: " + NO_DIR : `분모: ${d.baseLabel} ${num(s.base)}분 — 신청률 = 그 칸에서 신청한 분 ÷ 그 칸의 교인 수`);
  if (d.sourceDate) out.push("교인명부 기준일 " + d.sourceDate);
  out.push("「신청한 분」은 사람 기준 — 신청·접수·임명(앱과 종이 명단 모두)");
  out.push(`뺀 것: 취소·미채택 ${num(s.dropped)}건 · 🧪 시험 참여자 ${num(s.testerRows)}건`);
  if (s.outsideBase) out.push(`분모 밖(교회학교·학생 또는 명부에 없음) 신청 ${num(s.outsideBase)}분은 직분·교구·나이 칸에서 뺐어요`);
  out.push("종이 명단은 실제 신청일이 아니라 올린 날로 잡혀요");
  out.push("2026 비교는 2026 사역 이력 가운데 교적과 이어진 줄만 써요(그 앞 해는 쓰지 않아요)");
  out.push("기준 시각 " + kstTime(d.now));
  return out;
}

export function dayRows(days) {
  const max = Math.max(1, ...days.map((x) => x.cumApp + x.cumPaper));
  const w = (n) => Math.round((n * 1000) / max) / 10;
  return days.map((x) => ({ day: x.day.slice(5).replace("-", "/"), add: x.app + x.paper, app: x.app, paper: x.paper,
    cum: x.cumApp + x.cumPaper, wApp: w(x.cumApp), wPaper: w(x.cumPaper) }));
}
export const teamBadge = (x) => (x.kind === "appoint" ? "임명직" : x.empty ? "빈자리" : "");
const AXIS_LABEL = { pos: "직분", posDetail: "직분", gu: "교구", age: "연령대", sex: "성별", team: "팀" };
export function cellTitle(axis, value) {
  const v = axis === "team" ? String(value).slice(String(value).indexOf("|") + 1) : String(value);
  return `${AXIS_LABEL[axis] || ""} · ${v}`;
}
export function peopleLine(r) {
  const sub = [r.who, r.posDetail].filter(Boolean).join(" · ");
  const extra = r.teams ? r.teams.map((x) => `${x.team}(${statusShort(x.status)})`).join(" · ")
    : r.served ? "2026: " + r.served.map((x) => x.team).join(" · ") : "";
  return { sub, extra };
}
```

- [ ] **Step 4: 시험이 통과하는지 본다**

Run: `cd /c/Projects/church-admin && node --experimental-strip-types --test tests/apply-stats-logic.test.mjs 2>&1 | tail -5`
Expected: `# pass 7` · `# fail 0`

- [ ] **Step 5: 커밋한다**

```bash
cd /c/Projects/church-admin && python tools/preflight.py 2>&1 | grep -E "모두 통과|실패" | tail -2
git add -- js/menus/ministry/apply-stats-logic.js tests/apply-stats-logic.test.mjs
git commit -m "feat(2027 신청 분석): 화면 논리 — 요약 카드(2026 섬김 · 아직 신청 안 함) · 한눈에 세 줄(분모 30 미만 제외) · 셈 · 날짜 막대 · 명단 한 줄

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD | tail -4
```

---

### Task 5: 화면 · 메뉴 · CSS · localhost 확인

**Files:**
- Create: `c:\Projects\church-admin\js\menus\ministry\apply-stats.js`
- Modify: `c:\Projects\church-admin\js\menus\registry.js`(`mn-stats` 줄 바로 아래)
- Modify: `c:\Projects\church-admin\js\core\icons.js`(`MENU_ICON` 의 `"mn-stats": "chart",` 뒤)
- Modify: `c:\Projects\church-admin\css\admin.css`(맨 끝)

**Interfaces:**
- Consumes: Task 4 의 모든 export · Task 3 의 액션 둘 · `ui.js` `esc` · `dialog({ title, html, ok, cancel, cls })`(창 DOM 은 부른 즉시 `document.body` 의 마지막 자식) · `errorText(r)` · `person-popup.js` `openChurchPerson({ call, action, name, who, anchor })` · `person-link.js` `PERSON_ACTION` · `personLinkHtml(key, name)` · 메뉴 `render(el, { me, call })`(`me.roles` 로 총괄을 안다).
- Produces: 메뉴 id `mn-apply`.

> 막대를 그리기 전에 스킬 `dataviz` 를 읽는다(색만으로 뜻을 싣지 않기 · 글자 함께). 이 화면의 막대는 신청률(남색 한 가지)과 날짜 누적(앱 남색 · 종이 금색 — 범례 글자를 늘 함께)뿐이다.

- [ ] **Step 1: 화면 파일을 만든다**

`c:\Projects\church-admin\js\menus\ministry\apply-stats.js`:

```js
// 📈 2027 신청 분석 — 올해 사역신청을 직분·교구·사역·나이·성별·날짜로 · 칸을 누르면 명단 (2026-11-30)
//   설계 성경암송 docs/superpowers/specs/2026-11-30-ministry-2027-apply-stats-design.md §3. 서버: ministryApplyStats(수만) · ministryApplyPeople(명단).
//   「아직 안 한 분」 탭은 총괄에게만 그린다 — 서버도 super-only 로 막는다(화면을 믿지 않는다).
// ⚠️ 탭은 .tabs 단추(시스템 select 금지) · 서버 글자는 모두 esc · 이벤트는 route() 가 만든 이 화면의 el(명단 창은 그 창) 안에만.
import { esc, dialog, errorText } from "../../core/ui.js";
import { openChurchPerson } from "../bibleevent/person-popup.js";
import { PERSON_ACTION, personLinkHtml } from "./person-link.js";
import { TABS, NO_DIR, summaryCards, carryNote, insightLines, howLines, pctText, barWidth, dayRows, teamBadge, cellTitle, peopleLine }
  from "./apply-stats-logic.js";

const TITLE = `<h2 class="page-title">📈 2027 신청 분석</h2>`;
let lastTab = "pos";   // 메뉴를 나갔다 와도 보던 탭(모듈 안)

const tabBtn = (k, label, on, attr = "data-tab") =>
  `<button type="button" class="${on ? "on" : ""}" ${attr}="${esc(k)}" aria-pressed="${on ? "true" : "false"}">${esc(label)}</button>`;
const bar = (n, d) => `<span class="aps-bar" aria-hidden="true"><i style="width:${barWidth(n, d)}%"></i></span>`;
const nums = (c, served) => `<td>${esc(c.base)}</td><td>${esc(c.applied)}</td>` +
  `<td class="aps-rate">${bar(c.applied, c.base)}<span>${esc(pctText(c.applied, c.base))}</span></td>` + (served ? `<td>${esc(c.served)}</td>` : "");
const cellBtn = (axis, value, label) =>
  `<button type="button" class="aps-cell" data-axis="${esc(axis)}" data-value="${esc(value)}">${esc(label)}</button>`;
const table = (head, body) => `<div class="aps-tw"><table class="aps-t"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
const th = (xs) => xs.map((x) => `<th scope="col">${esc(x)}</th>`).join("");

function cardsHtml(d) {
  const note = carryNote(d);
  return `<ul class="aps-cards">` + summaryCards(d).map((c) => {
    const inner = `<span class="aps-ct">${esc(c.title)}</span><b>${esc(c.value)}</b><small>${esc(c.sub)}</small>`;
    return `<li class="card aps-card${c.key === "carry" ? " aps-carry" : ""}">` +
      (c.act ? `<button type="button" class="aps-cardbtn" data-carry="1">${inner}<span class="aps-more">명단 보기 ›</span></button>` : inner) + `</li>`;
  }).join("") + `</ul>` + (note ? `<p class="aps-note">${esc(note)}</p>` : "");
}
const insightHtml = (d) => { const xs = insightLines(d); return xs.length ? `<ul class="aps-insight">${xs.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""; };

function posHtml(d, open) {
  if (!d.positions) return `<p class="empty">${esc(NO_DIR)}</p>`;
  const body = d.positions.map((g) => {
    const on = open.has(g.key);
    const row = `<tr class="aps-grp"><th scope="row"><button type="button" class="aps-tg" data-toggle="${esc(g.key)}" aria-expanded="${on}" ` +
      `aria-label="${esc(g.key)} 세부 직분 ${on ? "접기" : "펼치기"}">${on ? "▾" : "▸"}</button>${cellBtn("pos", g.key, g.key)}</th>${nums(g, true)}</tr>`;
    const subs = on ? g.details.map((c) => `<tr class="aps-sub"><th scope="row">${cellBtn("posDetail", c.key, c.key)}</th>${nums(c, true)}</tr>`).join("") : "";
    return row + subs;
  }).join("");
  return table(th(["직분", "교인", "신청", "신청률", "2026 섬김"]), body);
}
function cellsHtml(axis, label, cells) {
  if (!cells) return `<p class="empty">${esc(NO_DIR)}</p>`;
  return table(th([label, "교인", "신청", "신청률"]), cells.map((c) => `<tr><th scope="row">${cellBtn(axis, c.key, c.key)}</th>${nums(c, false)}</tr>`).join(""));
}
function teamRow(x, withCommittee) {
  const badge = teamBadge(x);
  return `<tr><th scope="row">${cellBtn("team", x.key, withCommittee ? `${x.committee} · ${x.team}` : x.team)}` +
    (badge ? ` <span class="aps-badge${x.empty ? " aps-empty" : ""}">${esc(badge)}</span>` : "") +
    (x.capacity ? ` <small class="muted">${esc(x.capacity)}</small>` : "") +
    `</th><td>${esc(x.apply)}</td><td>${esc(x.accept)}</td><td>${esc(x.appoint)}</td><td>${esc(x.total)}</td></tr>`;
}
function teamHtml(d) {
  const tm = d.teams, head = th(["팀", "신청", "접수", "임명", "모두"]);
  const top = tm.top.length ? `<p class="aps-top"><b>신청이 몰린 팀</b> ${tm.top.map((x) => `${esc(x.team)} ${esc(x.total)}`).join(" · ")}</p>` : "";
  const empty = `<p class="aps-top"><b>빈자리</b> 신청을 받는 팀 가운데 아직 0건인 팀 ${esc(tm.emptyCount)}곳</p>`;
  const groups = tm.committees.map((g) => `<details class="aps-com" open><summary>${esc(g.committee || "(위원회 없음)")} ` +
    `<small class="muted">${esc(g.teams.reduce((a, x) => a + x.total, 0))}건</small></summary>${table(head, g.teams.map((x) => teamRow(x, false)).join(""))}</details>`).join("");
  const unk = tm.unknown.length ? `<details class="aps-com"><summary>목록에 없는 팀 <small class="muted">사역팀 정보에 없는 이름으로 들어온 신청</small></summary>` +
    table(head, tm.unknown.map((x) => teamRow(x, true)).join("")) + `</details>` : "";
  return top + empty + groups + unk;
}
function dayHtml(d) {
  if (!d.days.length) return `<p class="empty">아직 신청이 없어요</p>`;
  return `<p class="aps-legend"><span class="aps-key aps-app"></span>앱 <span class="aps-key aps-paper"></span>종이 명단(올린 날) · 막대는 그날까지 쌓인 수</p>` +
    table(th(["날짜", "그날", "누적"]), dayRows(d.days).map((r) => `<tr><th scope="row">${esc(r.day)}</th>` +
      `<td>${esc(r.add)} <small class="muted">앱 ${esc(r.app)} · 종이 ${esc(r.paper)}</small></td>` +
      `<td class="aps-rate"><span class="aps-stack" aria-hidden="true"><i class="aps-app" style="width:${r.wApp}%"></i>` +
      `<i class="aps-paper" style="width:${r.wPaper}%"></i></span><span>${esc(r.cum)}</span></td></tr>`).join(""));
}
function bodyHtml(d, tab, open) {
  if (tab === "gu") return cellsHtml("gu", "교구", d.gus);
  if (tab === "team") return teamHtml(d);
  if (tab === "demo") return cellsHtml("age", "연령대", d.ages) + cellsHtml("sex", "성별", d.sexes);
  if (tab === "day") return dayHtml(d);
  return posHtml(d, open);
}

// 명단 창 — 탭(신청한 분 / 아직 안 한 분)을 바꿀 때마다 서버에 다시 묻는다. 이름을 누르면 교적 창(신청 현황과 같은 것).
async function openPeople(call, me, axis, value, title) {
  const isSuper = !!(me && Array.isArray(me.roles) && me.roles.includes("super"));
  const views = axis === "carry2026" ? [["notyet", "2026 섬김 · 아직 신청 안 함"]]
    : axis === "team" ? [["applied", "신청한 분"]]
    : [["applied", "신청한 분"], ...(isSuper ? [["notyet", "아직 안 한 분"]] : [])];
  let which = views[0][0], rows = [];
  const closed = dialog({ title, html: `<div class="aps-pop"></div>`, ok: "닫기", cancel: "", cls: "aps-dlg" });
  const box = document.body.lastElementChild?.querySelector(".aps-pop");
  if (!box) return closed;
  const tabs = () => views.length < 2 ? "" :
    `<div class="tabs aps-ptabs" role="group" aria-label="명단">${views.map(([k, l]) => tabBtn(k, l, k === which, "data-which")).join("")}</div>`;
  const list = () => !rows.length ? `<p class="empty">${which === "applied" ? "이 칸에 신청한 분이 없어요" : "이 칸에 아직 안 한 분이 없어요"}</p>` :
    `<p class="muted aps-count">${esc(rows.length)}분</p><ul class="aps-people">` + rows.map((r, i) => {
      const x = peopleLine(r);
      return `<li>${personLinkHtml(String(i), r.name)} <small class="muted">${esc(x.sub)}</small>${x.extra ? `<div class="aps-extra">${esc(x.extra)}</div>` : ""}</li>`;
    }).join("") + `</ul>`;
  const load = async () => {
    box.innerHTML = tabs() + `<p class="empty">불러오는 중…</p>`;
    const r = await call("ministryApplyPeople", { axis, value, which });
    if (!box.isConnected) return;
    if (!r.ok) { box.innerHTML = tabs() + `<p class="empty">${esc(errorText(r))}</p>`; return; }
    rows = r.list || [];
    box.innerHTML = tabs() + list();
  };
  box.addEventListener("click", (e) => {
    const nb = e.target.closest("[data-person]");
    if (nb) {
      const x = rows[Number(nb.dataset.person)];
      if (x) openChurchPerson({ call, action: PERSON_ACTION, name: x.name, who: x.who, anchor: nb });
      return;
    }
    const tb = e.target.closest("[data-which]");
    if (tb && tb.dataset.which !== which) { which = tb.dataset.which; load(); }
  });
  await load();
  return closed;
}

export async function render(el, { me, call }) {
  el.classList.add("aps-page");   // PC 에서 읽기 좋은 폭(css .aps-page)
  el.innerHTML = TITLE + `<p class="empty">불러오는 중…</p>`;
  const r = await call("ministryApplyStats", {});
  if (!el.isConnected) return;
  if (!r.ok) { el.innerHTML = TITLE + `<p class="empty">${esc(errorText(r))}</p>`; return; }
  const d = r;
  let tab = TABS.some(([k]) => k === lastTab) ? lastTab : "pos";
  const open = new Set();
  const draw = () => {
    const how = howLines(d);
    el.innerHTML = TITLE + `<p class="muted aps-year">${esc(d.year)}년 사역신청</p>` + cardsHtml(d) + insightHtml(d) +
      `<div class="tabs aps-tabs" role="group" aria-label="나눠 보기">${TABS.map(([k, l]) => tabBtn(k, l, k === tab)).join("")}</div>` +
      `<div class="aps-body">${bodyHtml(d, tab, open)}</div>` +
      `<p class="aps-base">${esc(how[0])}</p><details class="aps-how"><summary>셈</summary><ul>${how.slice(1).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></details>`;
  };
  draw();
  el.addEventListener("click", async (ev) => {
    const b = ev.target.closest("button");
    if (!b || !el.contains(b) || b.disabled) return;
    if (b.dataset.tab) {
      if (b.dataset.tab === tab) return;
      tab = b.dataset.tab; lastTab = tab; draw();
      el.querySelector(".aps-tabs button.on")?.focus({ preventScroll: true });
      return;
    }
    if (b.dataset.toggle) { const k = b.dataset.toggle; if (open.has(k)) open.delete(k); else open.add(k); draw(); return; }
    if (b.dataset.carry) { await openPeople(call, me, "carry2026", "", "2026에 섬기신 분 · 2027 아직 신청 안 함"); return; }
    if (b.dataset.axis) await openPeople(call, me, b.dataset.axis, b.dataset.value, cellTitle(b.dataset.axis, b.dataset.value));
  });
}
```

- [ ] **Step 2: 메뉴 · 아이콘**

`js/menus/registry.js` — `{ id: "mn-stats", …` 두 줄(객체 하나) 바로 아래:

```js
  { id: "mn-apply", group: "사역 신청", icon: "📈", label: "2027 신청 분석", desc: "직분·교구·사역·나이·날짜별 신청률 · 2026 섬김 중 아직 신청 안 한 분",
    role: "ministry", load: () => import("./ministry/apply-stats.js") },
```

`js/core/icons.js` — `MENU_ICON` 의 `"mn-stats": "chart",` 를 `"mn-stats": "chart", "mn-apply": "chart",` 로.

- [ ] **Step 3: CSS** — `css/admin.css` 맨 끝에 더한다

```css
/* 📈 2027 신청 분석(2026-11-30 · js/menus/ministry/apply-stats.js) — 접두사 aps- */
.aps-year{margin:-4px 0 8px}
.aps-cards{list-style:none;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:0;padding:0}
.aps-card{margin:0;padding:12px 14px}
.aps-card .aps-ct{display:block;font-size:13px;color:var(--ink-2);word-break:keep-all}
.aps-card b{display:block;font-size:1.3rem;line-height:1.3;color:var(--navy-dark);word-break:keep-all}
.aps-card small{display:block;font-size:12px;color:var(--gray);word-break:keep-all}
.aps-carry{border-color:#c8a84b}
.aps-cardbtn{all:unset;display:block;width:100%;cursor:pointer}
.aps-cardbtn:focus-visible{outline:2px solid var(--navy);outline-offset:4px;border-radius:8px}
.aps-more{display:block;margin-top:4px;font-size:13px;font-weight:700;color:var(--navy)}
.aps-note{margin:6px 2px 0;font-size:12.5px;color:var(--gray)}
.aps-insight{margin:12px 0 0;padding:10px 14px 10px 30px;background:#fbf8f1;border:1px solid var(--border);border-radius:12px;font-size:14px;line-height:1.6}
.aps-tabs{margin:14px 0 8px}
.aps-tw{overflow-x:auto;border:1px solid var(--border);background:#fff;border-radius:10px;margin-bottom:10px}
.aps-t{width:100%;border-collapse:collapse}
.aps-t th,.aps-t td{padding:7px 8px;border-bottom:1px solid var(--light);font-size:13.5px;text-align:right;white-space:nowrap}
.aps-t th:first-child{text-align:left}
.aps-t thead th{background:var(--light);font-weight:600}
.aps-t tbody tr:last-child>*{border-bottom:0}
.aps-grp th{font-weight:700}
.aps-sub th{padding-left:30px}
.aps-cell{all:unset;cursor:pointer;color:var(--navy);text-decoration:underline;text-underline-offset:3px;min-height:28px;line-height:28px}
.aps-cell:focus-visible,.aps-tg:focus-visible{outline:2px solid var(--navy);outline-offset:2px;border-radius:4px}
.aps-tg{all:unset;cursor:pointer;display:inline-block;width:26px;text-align:center;color:var(--ink-2)}
.aps-rate{min-width:120px}
.aps-rate span:last-child{display:inline-block;min-width:48px}
.aps-bar,.aps-stack{display:inline-block;vertical-align:middle;width:70px;height:8px;margin-right:6px;background:#ece7dc;border-radius:4px;overflow:hidden;white-space:nowrap}
.aps-bar i{display:block;height:100%;background:#1a3a6b}
.aps-stack i{display:inline-block;height:100%}
.aps-app{background:#1a3a6b}
.aps-paper{background:#c8a84b}
.aps-legend{font-size:13px;color:var(--ink-2);margin:0 2px 8px}
.aps-key{display:inline-block;width:12px;height:12px;border-radius:3px;margin:0 4px 0 6px;vertical-align:-1px}
.aps-key.aps-app{background:#1a3a6b}
.aps-key.aps-paper{background:#c8a84b}
.aps-top{margin:4px 2px 8px;font-size:14px}
.aps-badge{display:inline-block;font-size:11.5px;padding:1px 6px;border-radius:8px;background:var(--light);color:var(--ink-2)}
.aps-badge.aps-empty{background:#fdecea;color:#a3261b}
.aps-com{margin-bottom:8px}
.aps-com>summary{cursor:pointer;padding:6px 2px;font-weight:700}
.aps-base{margin:12px 2px 4px;font-size:13px;color:var(--ink-2)}
.aps-how{font-size:13px;color:var(--ink-2)}
.aps-how ul{margin:6px 0;padding-left:20px;line-height:1.6}
.aps-dlg{max-width:560px}
.aps-ptabs{margin-bottom:8px}
.aps-count{margin:0 0 6px}
.aps-people{list-style:none;margin:0;padding:0;max-height:60vh;overflow-y:auto}
.aps-people li{padding:8px 2px;border-bottom:1px solid var(--light)}
.aps-extra{font-size:12.5px;color:var(--ink-2);margin-top:2px}
@media (min-width:1024px){
  .aps-page{max-width:1000px}
  .aps-cards{grid-template-columns:repeat(4,minmax(0,1fr))}
}
```

- [ ] **Step 4: 문법 · 시험 · 금지 꼴 확인**

Run:
```bash
cd /c/Projects/church-admin && python tools/preflight.py 2>&1 | grep -E "통과|실패" | tail -4
grep -n '<select\|type="date"\|type="time"\|confirm(\|alert(' js/menus/ministry/apply-stats.js || echo "금지 꼴 없음"
```
Expected: 「모두 통과」 · 「금지 꼴 없음」

- [ ] **Step 5: localhost 확인(개발 DB)** — 주 세션이 한다(크롬은 이 PC — 전역 CLAUDE.md 「Claude in Chrome」 절의 deviceId 확인부터)

```bash
cd /c/Projects/church-admin && python -m http.server 8000   # run_in_background · 끝나면 이 PID 만 끈다
```
크롬에서 `http://localhost:8000` → 「개발 DB」 띠가 보이는지 → 카카오 로그인(친구 계정 · 총괄) → 사역 신청 › 📈 2027 신청 분석. 확인할 것:
1. 카드 넷 · 「한눈에」(개발 자료에 따라 비어도 된다) · 탭 다섯이 바뀐다 · 맨 아래 분모 줄과 「셈」.
2. 직분 탭 ▸ 를 누르면 세부 직분이 펼쳐진다 · 칸 이름을 누르면 명단 창(총괄이니 탭 둘).
3. 명단 창 안 이름을 누르면 교적 창이 명단 창 **위에** 뜬다. 아래에 깔리면: `apply-stats.js` 의 `personLinkHtml(String(i), r.name)` 을 `<b>${esc(r.name)}</b>` 로 바꾸고 클릭 처리(`data-person` 갈래)를 빼고, 설계서 §3-4 의 「이름을 누르면 … 교적 창」 줄을 「명단 창에서는 교적 창을 열지 않는다(창이 겹친다)」로 고친다.
4. 폰 폭(창을 400px 로 좁히기)에서 표가 상자 안에서만 옆으로 밀리고 화면 전체가 옆으로 밀리지 않는다.
5. 콘솔에 오류가 없다.
끝나면 띄운 http.server 의 PID 만 끈다.

- [ ] **Step 6: 커밋한다**

```bash
cd /c/Projects/church-admin
git add -- js/menus/ministry/apply-stats.js js/menus/registry.js js/core/icons.js css/admin.css
git commit -m "feat(2027 신청 분석): 화면 📈 — 요약 카드 넷 · 한눈에 · 탭 다섯(직분›세부 · 교구 · 사역 빈자리 · 나이·성별 · 날짜) · 명단 창(아직 안 한 분은 총괄만) · 셈 줄

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD | tail -6
```

---

### Task 6: 기록 · 운영 배포 · 확인

**Files:**
- Create: `c:\Projects\church-admin\docs\notes\apply-stats.md`
- Modify: `c:\Projects\church-admin\CLAUDE.md`(지도 표 — `사역 이력 · 📮 정정 신청 · 부서 이음표 · 📊 사역 통계` 줄 바로 아래)

**Interfaces:**
- Consumes: Task 1~5 의 커밋.
- Produces: 운영에 액션 둘 · 메뉴 하나.

- [ ] **Step 1: 기록을 쓴다** — `docs/notes/apply-stats.md`

```markdown
# 📈 2027 신청 분석 (교회 어드민 · 2026-11-30)

> **언제 읽나:** 「📈 2027 신청 분석」 메뉴(`js/menus/ministry/apply-stats.js` · `apply-stats-logic.js`) · 서버 `ministryApplyStats` · `ministryApplyPeople` · 순수 파일 `supabase/functions/church-admin/apply-stats.ts` 를 손볼 때.
> 설계 성경암송 `docs/superpowers/specs/2026-11-30-ministry-2027-apply-stats-design.md` · 계획 `docs/superpowers/plans/2026-11-30-ministry-2027-apply-stats.md`.

## 무엇
올해(`app_config.ministry.year`) 사역신청을 직분(큰 묶음 › 세부 직분) · 교구 · 사역(위원회 › 팀) · 연령대 · 성별 · 날짜로 나눠 본다. 칸을 누르면 명단.
요약 카드 넷 — 신청한 분(사람 기준) · 상태(건) · 교적 못 맞춤 · **2026에 섬기신 분 중 2027 아직 신청 안 하신 분**(친구 2026-11-30).

## ⚠️ 지킬 것
- 세는 규칙은 `apply-stats.ts` 한 곳. 세는 법을 바꾸면 화면 `howLines` 글과 설계 §2 도 함께.
- **분모는 열린 결정**(친구 2026-11-30 「결과를 보고 정한다」) — 지금 「장년(교회학교·학생 제외)」. 바꿀 곳은 `inBase` + `BASE_LABEL` 둘.
- `ministryApplyStats` 는 수만(시험이 이름·교인ID 가 없는지 본다). 명단은 칸 지도(`name` · `who` · `posDetail` · `teams` · `served`)로만.
- **「아직 안 한 분」 명단은 총괄만**(`peopleReqError` → `super-only`) — 교인명부의 사람을 사역 담당자에게 내보내지 않는다.
  예외: 「2026 섬김 · 아직 신청 안 함」(`carry2026`)은 사역 담당자도(그분들 이름은 이미 📜 사역 이력에 있다 · 친구 2026-11-30).
- `ministry_history` 는 **2026 년만** 읽는다(그 앞 해 자료는 친구가 믿지 않는다).
- 신청 현황처럼 열 때마다 교적 잇기(`linkOrders` — 자동 줄만)를 한 번 한다. 그래서 「읽기만」이지만 `people_links` 에 자동 줄이 생길 수 있다(신청 현황을 연 것과 같다).
- 2027 신청이 교적과 안 이어진 분은 실제로 신청했어도 「2026 섬김 · 아직 안 함」에 든다 — 카드 아래 한 줄이 그 수를 알린다.
- 종이 명단 줄의 날짜는 **올린 날**이다(날짜 탭이 알린다).
- 「한눈에」의 가장 낮은/높은 칸은 분모 30 이상(`INSIGHT_MIN`)만 견준다.

## 시험
`tests/apply-stats.test.mjs`(세는 규칙 · 명단) · `tests/apply-stats-logic.test.mjs`(화면 글 — 진짜 `buildApplyStats` 결과로) · `tests/authz.test.mjs` · `tests/server.dev.test.mjs`(PROBE 둘 + 「📈 2027 신청 분석」 시험 — super-only).
```

- [ ] **Step 2: CLAUDE.md 표 한 줄** — `| 사역 이력 · 📮 정정 신청 · 부서 이음표 · 📊 사역 통계 | …` 줄 바로 아래

```markdown
| 📈 2027 신청 분석(2026-11-30) — 직분(세부)·교구·사역·나이·날짜 신청률 · 2026 섬김 중 아직 신청 안 한 분 · 「아직 안 한 분」은 총괄만 · 분모는 열린 결정(`inBase` 한 곳) · 2026 이력만 읽는다 | `docs/notes/apply-stats.md` |
```

- [ ] **Step 3: 커밋 · preflight**

```bash
cd /c/Projects/church-admin && python tools/preflight.py 2>&1 | grep -E "모두 통과|실패" | tail -2
git add -- docs/notes/apply-stats.md CLAUDE.md
git commit -m "docs(2027 신청 분석): 기록 apply-stats.md · 지도 표 한 줄 — 분모는 열린 결정 · 아직 안 한 분은 총괄만 · 2026 이력만

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 4: 서버 먼저 운영에** — 화면이 없는 액션을 부르지 않게. 배포 가드 규칙은 `docs/notes/deploy-guard.md` 를 먼저 읽는다.

```bash
cd /c/Projects/church-admin && git fetch -q origin && git log --oneline HEAD..origin/main | head   # 남의 커밋이 있으면 먼저 rebase
SERVER=$(git log --format=%h -1 --grep="서버 액션 ministryApplyStats")
git push origin "$SERVER":main           # 서버 커밋까지만(화면 메뉴는 아직 안 나간다 — Task 1~3 커밋)
python tools/deploy-fn.py church-admin --prod 2>&1 | tail -5
```
Expected: 가드가 「올림」. 가드가 막으면(origin/main 과 다름 등) 까닭을 읽고 고친다 — 우회하지 않는다.

- [ ] **Step 5: 화면까지 푸시 · 배포 확인**

```bash
cd /c/Projects/church-admin && git push origin main
ID=$(gh run list --branch main --limit 1 --json databaseId -q '.[0].databaseId'); gh run watch "$ID" --exit-status --interval 15 2>&1 | tail -3
curl -s https://admin.onlybible.kr/js/menus/registry.js | grep -c "mn-apply"                   # 1 이어야 한다(이번 판에만 있는 표식)
curl -s https://admin.onlybible.kr/js/menus/ministry/apply-stats.js | grep -c "ministryApplyStats"   # 1 이상
```

- [ ] **Step 6: 운영 화면 한 번**(주 세션 · 크롬 — 친구 로그인) — admin.onlybible.kr › 사역 신청 › 📈 2027 신청 분석. 카드 넷 · 직분 탭(시무권사 · 시무안수집사 줄) · 2026 카드 명단 창이 뜨는지만 본다. **이름 · 수를 대화에 옮기지 않는다**(수는 친구가 화면에서 본다).

- [ ] **Step 7: 보고** — 친구에게: 올린 커밋 범위 · 운영 확인 결과 · 「분모는 결과를 보고 정해 주세요(장년 전체 ○○분으로 나눴어요 — 수는 화면에)」 · 100차례 넘은 에이전트 수와 토큰 사용량.
