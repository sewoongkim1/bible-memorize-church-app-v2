# ✍️ 릴레이 성경쓰기 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 초대 모임이 교회가 고른 책 한 권을 앱에서 타자로 「따라 치며」 이어 쓰는 상시 기능을, 문(`relayOpen`)을 닫은 채 만들어 운영에 올리고 🧪 → 모두 차례로 연다.

**Architecture:** 원자성이 필요한 일(모임 만들기 · 들어가기 · 나가기 · 절 맡기 · 쓰기 · 다음 책 · 관리 · 첫 화면 자료)은 **SQL 함수 아홉**(`supabase/relay.sql`)이 한 트랜잭션으로 하고, api 는 새 영역 파일 `supabase/functions/api/relay.ts`(순수 규칙 구간 + 얇은 처리 함수 · `RELAY_DEPS` 로 index.ts 도우미를 받는다)가 입력 검사 · 문 · 보호자 확인 · 본문 견주기만 한다. 앱은 지연 화면 파일 `js/relay.js`(순수 함수 구간 + 화면)를 「함께」 묶음의 단추 · 초대 링크(`?relay=코드`)로 받는다.

**Tech Stack:** Vanilla JS PWA(`app.js` · 지연 `js/*.js` · `js/api.js`), Supabase Postgres(plpgsql · RLS) + Edge Function `api`(Deno · TS), `node:test`(꾸러미 없음 · `node:vm` 으로 구간 떼어 돌림), Python 3(본문 SQL 생성기 · `unittest`), `tools/preflight.py`, `tools/screen-sweep.py`, 카카오 JS SDK 2.8.4(이미 `js/pray-share.js` 가 쓰는 것).

설계: `docs/superpowers/specs/2026-12-02-relay-bible-writing-design.md`(친구 결정 여덟 · ①~④ · 처음 책 목록은 제안대로 — 2026-12-02 친구 「책 목록은 제안대로」).

## Global Constraints

- 처음 책 일곱(성경 차례): **룻기 · 요나 · 마가복음 · 에베소서 · 빌립보서 · 야고보서 · 요한일서**. 절 수는 원본에서 센다(손으로 적지 않는다). ⚠️ 마가복음은 본문이 「(없음)」인 네 절(9:44 · 9:46 · 11:26 · 15:28)을 빼 **674칸**이다(칠 글자가 없다 · 6:6 은 소제목이 끼어 두 줄로 나뉜 것을 한 절로 잇는다 — Task 3).
- 쓰기 = **앱에 타자로 따라 치기** — 띄어쓰기 · 문장부호는 안 본다. 끝까지 맞아야 한 절. **조합 중인 마지막 글자는 빨갛게 칠하지 않는다.**
- 모임 = **초대 모임**(카톡 링크 · 코드 8자). 목장 칸(`users.mok`)으로 묶지 않는다(자유 입력).
- 이어서 쓰기 — 다음 빈 3절을 **30분** 맡긴다(`for update skip locked` · SQL `relay_claim` 한 곳). 화면이 절을 고르지 않는다.
- 상한: 모임당 **30명** · 한 분이 만든 열린 모임 **3개** · 들어간 열린 모임 **5개** · 모임 이름 **20자**(줄바꿈 없음). 상한 숫자는 **SQL 함수가 지킨다** — TS 는 같은 숫자를 말에만 쓰고 `tests/relay-sql.test.cjs` 가 둘을 맞댄다.
- 응답에 **`user_id` 를 싣지 않는다**(이름 · `me` 참거짓 · 멤버 번호 `mid` 만). 친 글(`typed`)은 견주기만 하고 저장하지 않는다.
- 쓰기는 **암송 순위 · 「오늘 N회」(`daily_activity`·`challenge_log`) · 가을 동행 도장에 넣지 않는다.** 측정은 `feature_log` 의 `relay` 하나(item 1 열기 · 2 만들기 · 3 들어가기 · 4 쓰기(3절 묶음을 마칠 때) · 5 완주).
- 문: `app_config.relayOpen` — `"on"` 모두 · `"test"` 🧪 시험 참여자(`ministryIsTester`) · 그 밖(빈 값 · 없음 · 문자열 `"true"` · 모르는 값) **닫힘**. 앱의 「모름」(캐시 없음 · 못 받음)도 닫힘. 막는 것은 서버다.
- 어린 부서도 만들기 · 들어가기 된다. 단 **`needsGuardian(u)` 이고 `users.guardian_ok_at` 이 비어 있으면 서버가 받지 않는다**(`error: "guardian"`).
- 교회 생활 확인 번호(`lifeEnter`·`lifeError`)는 **걸지 않는다** — 연락처를 받지 않는 「함께」 기능이다.
- 새 표는 그 자리에서 `enable row level security` + `revoke all ... from anon, authenticated` · **`TO authenticated` 금지** · 새 함수는 `revoke execute ... from public, anon, authenticated`(스킬 `new-table`).
- **본문 SQL(`supabase/relay_bible_text.sql`)은 커밋하지 않는다** — 저장소가 공개다. 생성기만 커밋하고 그 파일은 `.gitignore`.
- 새 서버 파일 `relay.ts` 에는 **정규식 역슬래시를 쓰지 않는다**(껍데기를 거쳐 풀린 적이 있다 — `ministry-view.ts` 머리) · `index.ts` 를 들여오지 않는다(고리 — `tests/api-split.test.cjs`).
- 서버 글자는 화면에서 모두 `rlEsc` 를 거쳐 그린다. 새 글자색을 `--navy`·`--gold`·`--green`·`--error`·`var(--white)` 로 쓰면 `.dark` 짝을 같이 둔다.
- 위 구절 띠에 **`.test-ref-sticky` 를 쓰지 않는다**(아이폰 앱이 그 띠를 읽는다) — `.rl-ref` 따로.
- 개발 DB 먼저(`python tools/deploy-fn.py api --dev` · SQL 은 스킬 `sql-migrate`), 운영은 그 다음. **운영 DB 읽기 · 쓰기와 `relayOpen` 바꾸기는 친구 허락 뒤**(auto mode 가 막는다 — 우회하지 않는다).
- 커밋은 **경로를 지정**한다(`git add <파일>`). 공용 파일(`app.js`·`style.css`·`index.ts`·`index.html`·`js/api.js`)은 `git diff --cached` 로 남의 변경이 없는지 보고, 섞였으면 `git apply --cached` 로 내 헝크만. 푸시 전 `python tools/preflight.py`. 이 저장소는 **push = 배포**다.
- 문은 **닫힌 채** 배포한다. `bump.py` 는 화면 파일을 고친 커밋을 올릴 때 한 번(스킬 `release`).
- 에이전트에게 맡길 때(전역 지침): 큰 파일(`app.js`·`index.ts`·`style.css`)은 grep 으로 찾아 주변만 읽기 · 같은 파일을 반복해 읽지 않기 · 시험 · 빌드 출력은 요약 줄만 · 서로 상관없는 확인은 한 명령으로 묶기 · 개발 DB · 배포는 한 번에 한 세션.

---

## 이름 표 (구역 사이에 주고받는 이름 — 모든 Task 가 이 이름을 그대로 쓴다)

### SQL — 표 (`supabase/relay.sql`)
| 표 | 칸 |
|---|---|
| `relay_books` | `book text primary key`(영문 코드) · `title text not null`(「빌립보서」) · `short text not null`(원본 줄머리 「빌」 · 화면 「빌 3:12」) · `verse_count int not null default 0` · `sort_order int not null default 0` · `is_active boolean not null default true` |
| `bible_text` | `book text not null references relay_books(book)` · `ch int not null` · `vs int not null` · `body text not null` · `primary key (book, ch, vs)` |
| `relay_groups` | `id uuid primary key default gen_random_uuid()` · `name text not null check (char_length(name) between 1 and 20 and position(chr(10) in name) = 0)` · `invite_code text not null unique check (char_length(invite_code) = 8)` · `owner_id uuid references users(id) on delete set null` · `created_at timestamptz not null default now()` · `closed_at timestamptz` |
| `relay_members` | `mid bigint generated always as identity unique` · `group_id uuid not null references relay_groups(id) on delete cascade` · `user_id uuid not null references users(id) on delete cascade` · `joined_at timestamptz not null default now()` · `left_at timestamptz` · `kicked_at timestamptz` · `primary key (group_id, user_id)` |
| `relay_runs` | `id uuid primary key default gen_random_uuid()` · `group_id uuid not null references relay_groups(id) on delete cascade` · `book text not null references relay_books(book)` · `started_at timestamptz not null default now()` · `finished_at timestamptz` · 부분 unique 색인 `relay_runs_one_active on relay_runs(group_id) where finished_at is null` |
| `relay_cells` | `run_id uuid not null references relay_runs(id) on delete cascade` · `idx int not null`(1부터 · 장 · 절 차례) · `ch int not null` · `vs int not null` · `claimed_by uuid references users(id) on delete set null` · `claimed_until timestamptz` · `written_by uuid references users(id) on delete set null` · `written_at timestamptz` · `primary key (run_id, idx)` · 색인 `relay_cells_open on relay_cells(run_id, idx) where written_at is null` |

책 코드 · 원본 파일 · 줄머리(처음 일곱 · `sort_order` 1~7):
`ruth` 룻기 `1-08룻기.txt` 「룻」 · `jonah` 요나 `1-32요나.txt` 「욘」 · `mark` 마가복음 `2-02마가복음.txt` 「막」 · `eph` 에베소서 `2-10에베소서.txt` 「엡」 · `phil` 빌립보서 `2-11빌립보서.txt` 「빌」 · `jas` 야고보서 `2-20야고보서.txt` 「약」 · `1john` 요한일서 `2-23요한일서.txt` 「요일」.

### SQL — 함수 (모두 `language plpgsql` · `set search_path = public` · `revoke execute ... from public, anon, authenticated` · api(service role)만 부른다 · 상한 숫자는 여기서 지킨다)
| 함수 | 돌려주는 것 |
|---|---|
| `relay_home(p_user uuid) returns jsonb` | `{"groups":[{ "id", "name", "code", "owner":bool, "created_at", "run": {"id","book","title","short","total","written","started_at","chapters":[{"ch","total","written"}], "baton": {"name"(쓴 분이 나갔거나 계정을 지웠으면 null),"ch","vs","at"} | null} | null, "finished":[{"run_id","book","title","started_at","finished_at","total"}], "members":[{"mid","name","type","gu","bu","count","today":bool,"me":bool}] }]}` — 들어가 있는(`left_at is null`) 열린(`closed_at is null`) 모임만 · 멤버는 들어온 차례 · `count`·`today` 는 진행 중인 책 기준 · `today` 는 KST 오늘 · `finished` 는 최근 것부터 |
| `relay_create(p_user uuid, p_name text, p_book text, p_code text) returns jsonb` | `{"ok":true,"group_id"}` · 오류 `{"ok":false,"error": "book"|"limit-own"|"limit-join"|"code-taken"}` — 모임 + 모임지기 멤버 줄 + 첫 run(`relay_start_run`)을 한 번에 |
| `relay_join(p_code text, p_user uuid) returns jsonb` | `{"ok":true,"group_id","already":bool}` · 오류 `"no-code"|"closed-group"|"kicked"|"full"|"limit-join"` — 모임 줄을 `for update` 로 잡고 센다 · 나갔던 분은 `left_at = null` 로 되돌린다 |
| `relay_leave(p_group uuid, p_user uuid) returns jsonb` | `{"ok":true}` · 오류 `"not-member"` — 모임지기면 가장 먼저 들어온 남은 분에게 넘기고, 남은 분이 없으면 `closed_at = now()` |
| `relay_manage(p_group uuid, p_user uuid, p_op text, p_name text, p_mid bigint, p_code text) returns jsonb` | `p_op` = `"rename"`(p_name) · `"kick"`(p_mid) · `"recode"`(p_code) · `"close"` · `{"ok":true}` · 오류 `"not-owner"|"bad-op"|"no-member"|"self"|"code-taken"` |
| `relay_start_run(p_group uuid, p_book text) returns uuid` | 새 run id — 진행 중인 run 이 있으면 `raise exception 'relay-active'` · 본문이 없으면 `'relay-no-text'` · 칸은 `bible_text` 를 `ch, vs` 차례로 `idx` 1부터 |
| `relay_next(p_group uuid, p_user uuid, p_book text) returns jsonb` | `{"ok":true,"run_id"}` · 오류 `"not-member"|"active"|"book"` |
| `relay_claim(p_group uuid, p_user uuid, p_n int) returns table(run_id uuid, idx int, ch int, vs int, body text, claimed_until timestamptz)` | 그분이 시한 안에 맡은 칸이 있으면 그것을 · 없으면 다음 빈 칸 `p_n` 개를 30분 맡긴다 · 진행 중인 run 이 없으면 빈 결과 |
| `relay_write(p_group uuid, p_run uuid, p_idx int, p_user uuid) returns jsonb` | `{"ok":true,"finished":bool,"written","total"}` · 오류 `"no-run"|"no-cell"|"taken"|"finished"` — **run 줄을 먼저 `for update`**(마지막 절 둘이 겹쳐도 완주를 한 번 적는다) · 이미 그분이 쓴 칸이면 `ok`(두 번 눌러도 같은 답) |

### api 액션 (`supabase/functions/api/relay.ts` 의 `relayAction(name, b, deps)` 가 처리 · index.ts 의 `switch` 에 `case` 열 줄)
요청 body 는 늘 `user_id` 를 갖는다(`relayBooks` · `relayPeek` 는 서버가 없어도 받지만, 앱은 로그인했으면 싣는다 — 「test」 문의 시험 참여자 판정). 모든 응답은 `{ ok: boolean, error?: string, ... }`.
| 액션 | body | 응답(ok 일 때) |
|---|---|---|
| `relayHome` | `{user_id}` | `{ok, groups:[…]}` — `relay_home` 결과에서 `type`·`gu`·`bu` 를 떼고 `label`(`relayLabels`)을 붙인다 · `code` 는 `relayCodeShow` 꼴 |
| `relayBooks` | `{user_id?}` | `{ok, books:[{book,title,short,verseCount}]}` — 켜진 것 · `sort_order` 차례 · ⚠️ 앱은 **늘 user_id 를 싣는다** — 문이 `"test"` 일 때 서버가 시험 참여자인지 가르려면 사람이 있어야 한다(없으면 `closed` → 🧪 기간에 모임 만들기 · 다음 책이 막힌다) |
| `relayCreate` | `{user_id, name, book}` | `{ok, groupId, code}` |
| `relayPeek` | `{user_id?, code}` | `{ok, group:{name,title,members,full,closed}}` — 멤버 이름은 싣지 않는다 |
| `relayJoin` | `{user_id, code}` | `{ok, groupId, already}` |
| `relayLeave` | `{user_id, group}` | `{ok}` |
| `relayClaim` | `{user_id, group}` | `{ok, runId, until, verses:[{idx,ch,vs,text}]}` · 진행 중인 책이 없으면 `{ok:false, error:"finished"}` |
| `relayWrite` | `{user_id, group, runId, idx, typed}` | `{ok, finished, written, total}` · 안 맞으면 `{ok:false, error:"mismatch"}` |
| `relayNext` | `{user_id, group, book}` | `{ok, runId}` |
| `relayManage` | `{user_id, group, op, name?, mid?}` | `{ok, code?}` — `op:"recode"` 이면 새 코드를 `relayCodeShow` 꼴로 |

공통 오류 코드(서버 → 화면 `rlErrMsg`): `closed`(문) · `no-user` · `guardian` · `bad-name` · `bad-code` · `book` · `limit-own` · `limit-join` · `full` · `no-code` · `closed-group` · `kicked` · `not-member` · `not-owner` · `self` · `taken` · `finished` · `active` · `mismatch` · `no-run` · `no-cell` · `bad-op` · `no-member` · `code-taken` · `db`.

### 서버 순수 규칙 — `relay.ts` 의 구간 `// ── 릴레이 성경쓰기 — 순수 함수 (여기부터) ──` ~ `(여기까지)` (타입 표기 · import 금지 · `tests/relay.test.cjs` 가 `node:vm` 으로 돌린다)
- `RELAY_LIMITS = { members: 30, own: 3, join: 5, name: 20, claim: 3, minutes: 30 }`
- `RELAY_CODE_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"`(32자 · 0·O·1·I 없음) · `RELAY_CODE_LEN = 8`
- `relayGate(value, isTester) → boolean` · `relayName(raw) → string`(앞뒤 · 겹친 빈칸 정리 · 줄바꿈 · 탭이 있거나 0자 · 21자 이상이면 `""`)
- `relayCodeNew(bytes) → string`(8바이트 → 8자 · `bytes[i] % 32`) · `relayCodeNorm(raw) → string`(대문자 · 글자표에 없는 글자 버림 · 8자가 아니면 `""`) · `relayCodeShow(code) → "K7MP-3QXA"`
- `relayNorm(s) → string`(NFC · 한글 음절(가~힣) · 영문 소문자 · 숫자만 남김 — 글자 코드로 걸러 정규식 역슬래시 없음) · `relayMatch(typed, body) → boolean`
- `relayLabels(members) → string[]`(같은 이름이 둘 이상이면 「이름(화평)」 · 교회학교면 「이름(중등부)」 · 소속이 없으면 이름 그대로)
- 처리 함수: `export async function relayAction(name, b, deps)` · `export const RELAY_ACTION_NAMES = ["relayHome","relayBooks","relayCreate","relayPeek","relayJoin","relayLeave","relayClaim","relayWrite","relayNext","relayManage"]`
- `RELAY_DEPS = { db, storeUid, needsGuardian, ministryIsTester }`(index.ts 에서 만든다 · `AGENT_DEPS` 와 같은 꼴)

### 앱 — `app.js`
- 문: `RELAY_KEY = "relayOpen:v1"` · `relayCached() → "on"|"test"|""` · `refreshRelayOpen()`(routeAfterLoad 의 `refreshMinistryView()` 옆) · `relayVisible() → boolean`
- 지연: `LAZY_JS.relay = { src: "js/relay.js", fn: "renderRelayHome" }`
- 첫 화면: `renderSummary` 의 `#open-pilsa` 옆 `${relayVisible() ? '<button class="summary-help" id="open-relay">✍️ 릴레이 성경쓰기</button>' : ""}` · `HA_GROUPS` 「함께」 `ids` 끝에 `"open-relay"` · `HA_ROW_ICON["open-relay"] = "keyboard"` · 누르면 `logFeature("relay", 1)` + `withLazyJs("relay", () => renderRelayHome())`
- 초대: `RELAY_INVITE_KEY = "relay-invite"`(sessionStorage) · `relayTakeInvite()`(routeAfterLoad 맨 앞쪽 — `?relay=` 를 읽어 `relayCodeNormClient` 로 다듬어 담고 주소에서 지운다) · `relayInviteMaybeOpen()`(첫 화면을 그린 끝 — 로그인 · `relayVisible()` 이면 담긴 코드를 꺼내 `withLazyJs("relay", () => openRelayJoin(code))`) · `relayCodeNormClient(raw)`(서버 `relayCodeNorm` 과 같은 규칙)
- `js/api.js`: `relayHome(user_id)` · `relayBooks(user_id)` · `relayCreate(user_id, name, book)` · `relayPeek(user_id, code)` · `relayJoin(user_id, code)` · `relayLeave(user_id, group)` · `relayClaim(user_id, group)` · `relayWrite(user_id, group, runId, idx, typed)` · `relayNext(user_id, group, book)` · `relayManage(user_id, group, op, extra)`(extra = `{name}` 또는 `{mid}`)

### 앱 — `js/relay.js`(지연)
- 순수 구간 `// ── 릴레이 성경쓰기 순수 함수 (여기부터) ──` ~ `(여기까지)`(`tests/relay-front.test.cjs` 가 `node:vm` 으로):
  `rlEsc(s)` · `rlNorm(s)`(서버 `relayNorm` 과 같은 결과) · `rlMarks(typed, body, composing) → { marks: ("ok"|"bad"|"todo"|"skip"|"pending")[], done: boolean }`(본문 글자마다 하나 · 띄어쓰기 · 문장부호는 `"skip"` · 조합 중 마지막 글자는 `"pending"`) · `rlRef(short, ch, vs) → "빌 3:12"` · `rlBatonText(baton) → string` · `rlEtaText(total, people, perDay) → string` · `rlPct(written, total) → number`(0~100 정수) · `rlCodeShow(code)` · `rlErrMsg(code) → string`(위 공통 오류 코드 모두)
- 화면(전역 함수): `renderRelayHome()` · `renderRelayCreate()` · `openRelayInvite(group)` · `openRelayJoin(code)` · `renderRelayGroup(groupId)` · `renderRelayManage(groupId)` · `renderRelayWrite(groupId)` · `renderRelayDone(group, run)`
- 화면 상태: `rlState = { groups: [], books: [], cur: null }` · 완주 카드를 본 표시 localStorage `relay-seen:<runId>`
- CSS 머리글자 `.rl-` (`style.css` 한 구간 `/* ── ✍️ 릴레이 성경쓰기 ── */`)
- 카카오: `rlKakaoLoad()`(SDK 가 이미 있으면 그대로 · 없으면 `js/pray-share.js` 의 `KAKAO_SDK` 와 같은 주소 · integrity 로 받는다 — 상수는 `RL_KAKAO_SDK` 로 따로 둔다(전역 const 이름 겹침 금지)) · 보내는 것은 **글 템플릿**(`objectType: "text"`) · 링크 `https://gocheok.onlybible.kr/?relay=<코드>`(**`kk=1` 붙이지 않는다** — `routeKakaoCard` 가 주소를 버리고 첫 화면으로 보낸다)

### 시험 파일
`tests/relay.test.cjs`(서버 순수 + index.ts 배선) · `tests/relay-sql.test.cjs`(SQL 꼴 · 상한 숫자 맞대기) · `tests/relay_bible_sql_test.py`(생성기 · `python -m unittest`) · `tests/relay-front.test.cjs`(화면 순수 + app.js 배선) · `tests/relay-e2e.dev.sh` · `tests/relay-concurrency.dev.sh` · `tests/relay-smoke.sh`(개발/운영 읽기 스모크) — 앞의 셋과 `relay-front` 는 `tools/preflight.py` 의 `PURE_TESTS` 에(파이썬은 preflight 에 넣지 않는다 — 원본 `bible/` 이 저장소 밖이라 다른 PC 에서 못 돈다).

### 화면 점검 단계(`tools/screen-sweep.py` `STEPS`)
`55-relay-home` · `56-relay-group` · `57-relay-write` · `58-relay-done`

---

## File Structure

| 파일 | 일 |
|---|---|
| `supabase/relay.sql` (새) | 표 여섯 · 색인 · RLS · revoke · 함수 아홉 · `relay_books` 일곱 줄(`verse_count` 는 0 — 본문을 넣은 뒤 맞춘다) |
| `tools/relay-bible-sql.py` (새) | `bible/개정개역4/` (CP949) → `supabase/relay_bible_text.sql`(본문 + `verse_count` 맞추기) · 소제목 `<…>` 뺌 |
| `.gitignore` (고침) | `supabase/relay_bible_text.sql` |
| `supabase/member_merge.sql` (고침) | 릴레이 표 블록(같은 모임 두 줄 → 먼저 들어온 쪽 하나) |
| `supabase/functions/api/relay.ts` (새) | 순수 규칙 구간 + `relayAction` 처리 함수 |
| `supabase/functions/api/index.ts` (고침) | import · `RELAY_DEPS` · `case` 열 줄 · `PUBLIC_CONFIG_KEYS` 에 `relayOpen` · `FEATURES` 에 `relay` |
| `supabase/feature_log.sql` (고침) | 머리 값 표에 `relay` 한 줄(주석만) |
| `tests/feature-log-smoke.sh` (고침) | `for F in` 목록에 `relay`(`tests/navi.test.cjs` ⑤ 가 그 목록과 `FEATURES` 를 맞댄다 · Task 5) |
| `supabase/tests/relay_rules.dev.sql` · `supabase/tests/member_merge_relay.dev.sql` (새) | 개발 점검 — 함수 아홉 한 바퀴 · 같은 모임 두 계정 합치기(Task 2 · 4) |
| `js/api.js` (고침) | 메서드 열 |
| `js/relay.js` (새 · 지연) | 순수 구간 + 화면 여덟 |
| `app.js` (고침) | 문 · 지연 표 · 첫 화면 단추 · 「함께」 묶음 · 아이콘 · 초대 링크 |
| `style.css` (고침) | `.rl-*` + `.dark` 짝 |
| `tests/relay*.{cjs,py,sh}` (새) · `tests/home-groups.test.cjs` · `tests/lazy-load.test.cjs` (고침) | 위 「시험 파일」 |
| `tools/preflight.py` (고침) | `PURE_TESTS` 에 셋 |
| `tools/screen-sweep.py` (고침) | 단계 넷 |
| `docs/notes/relay.md` (새) · `CLAUDE.md` · `docs/notes/backend-api.md` (고침) | 두 겹 기록 · 액션 목록 |
| `privacy/index.html` · `app.js`(`renderPrivacyInfo`·`renderHelp`·`MANUAL`·`MANUAL_GROUPS`·`FEAT_SINCE`) (고침 · Task 15만) | 개인정보 안내 세 자리 · 설명서 · NEW |

---

## Task 차례 (구역)

| 구역 | Task |
|---|---|
| **1 규칙 · 데이터** | 1 서버 순수 규칙 · 2 SQL 표 · 함수 · 3 본문 생성기 · 4 계정 합치기 |
| **2 서버** | 5 액션(모임) · 6 액션(쓰기 · 관리) · 7 개발 배포 · 동시성 · 한 바퀴 |
| **3 화면** | 8 앱 배선 · 9 화면 순수 함수 · 10 모임 화면 · 11 따라 치기 · 완주 · 12 스타일 · 화면 점검 |
| **4 운영 · 열기** | 13 운영 반영(닫힌 채) · 기록 · 14 🧪 열기 · 실기기 · 15 모두에게(관문) |

---

### Task 1: 서버 순수 규칙 `relay.ts`

**Files:**
- Create: `supabase/functions/api/relay.ts` (머리 주석 + 순수 구간만 — `relayAction` 은 Task 5·6 이 이 파일 아래에 더한다)
- Create: `tests/relay.test.cjs`
- Modify: `tools/preflight.py` (`PURE_TESTS +=` 줄 하나)

**Interfaces:**
- Consumes: 없음(import 없음 · index.ts 를 들여오지 않는다)
- Produces (exports — 이름 표 그대로):
  - `RELAY_LIMITS = { members: 30, own: 3, join: 5, name: 20, claim: 3, minutes: 30 }`
  - `RELAY_CODE_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"` · `RELAY_CODE_LEN = 8`
  - `relayGate(value, isTester): boolean` — `"on"` 참 · `"test"` 는 `isTester === true` 일 때만 · 그 밖 거짓
  - `relayName(raw): string` — 정리한 이름 또는 `""`(줄바꿈 · 탭 · 제어 글자 · 0자 · 21자 이상 · 문자열 아님)
  - `relayCodeNew(bytes): string` — 8바이트(`Uint8Array` 도) → 8자 · 모자라면 `""`
  - `relayCodeNorm(raw): string` — 대문자 · 글자표 밖 글자 버림 · 8자가 아니면 `""`
  - `relayCodeShow(code): string` — `"K7MP-3QXA"` · 틀린 코드면 `""`
  - `relayNorm(s): string` · `relayMatch(typed, body): boolean`(본문에 견줄 글자가 없으면 거짓)
  - `relayLabels(members): string[]` — `members = [{name, type, gu, bu}]` · 같은 차례

⚠️ **파일 전체를 타입 표기 없는 JS 로** — Task 5 시험이 파일 통째를 vm 에 올린다. **역슬래시를 한 글자도 쓰지 않는다**(정규식 대신 글자 코드 · `split(" ")`). 시험 ⑥ 이 둘 다 본다.
⚠️ `relayCodeNorm` · `relayNorm` 은 앱 쪽 짝(`relayCodeNormClient` — app.js · `rlNorm` — js/relay.js)과 **같은 결과**여야 한다(구역 3).

- [ ] **Step 1: 실패하는 시험을 쓴다** — `tests/relay.test.cjs`

```js
// ✍️ 릴레이 성경쓰기(2026-12-02 · docs/superpowers/specs/2026-12-02-relay-bible-writing-design.md) — 서버 순수 규칙
//
//   node --test tests/relay.test.cjs
//
// ⚠️ 꾸러미를 쓰지 않는다(node:test·node:assert·node:fs·node:path·node:vm 뿐) — tools/preflight.py 가 배포 앞 그물에 건다.
//
// 무엇을 지키나
//   ① relayGate — 문 세 값(빈 값 · 없음 · 문자열 "true" · 모르는 값은 닫힘 · "test" 는 🧪 만 · "on" 모두)
//   ② relayName — 모임 이름(겹친 빈칸 · 줄바꿈 · 탭 · 0자 · 21자 · 이모지 · NFD)
//   ③ 초대 코드 — 새로 만들기(헷갈리는 0 O 1 I 없음) · 다듬기(대시 · 빈칸 · 소문자) · 보이기(K7MP-3QXA)
//   ④ relayNorm · relayMatch — 띄어쓰기 · 문장부호 · NFD 자모 섞임 · 영문 대소문자 · 덜 친 것
//   ⑤ relayLabels — 같은 이름 둘이면 교구/부서를 붙인다 · 소속이 없으면 이름 그대로
//   ⑥ 파일 꼴 — 역슬래시 한 글자도 없음 · import 없음 · 파일 전체가 타입 없는 JS 로 읽힌다
//   (index.ts 배선 · relayAction 은 계획 Task 5·6 이 이 파일 끝에 더한다)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const DIR = path.resolve(__dirname, '..', 'supabase', 'functions', 'api');
const SRC = fs.readFileSync(path.join(DIR, 'relay.ts'), 'utf8').replace(/\r\n/g, '\n');
const S = SRC.indexOf('// ── 릴레이 성경쓰기 — 순수 함수 (여기부터) ──');
const E = SRC.indexOf('// ── 릴레이 성경쓰기 — 순수 함수 (여기까지) ──');
assert.ok(S >= 0 && E > S, 'relay.ts 에서 순수 구간 표식을 못 찾았다');
const pure = SRC.slice(S, E).replace(/^export /gm, '');
const P = vm.runInContext(pure + '\n;({ RELAY_LIMITS, RELAY_CODE_ABC, RELAY_CODE_LEN, relayGate, relayName, relayCodeNew, relayCodeNorm, relayCodeShow, relayNorm, relayMatch, relayLabels })', vm.createContext({}));
const J = (x) => JSON.parse(JSON.stringify(x));   // vm 의 배열 · 객체는 다른 realm 이라 deepEqual 전에 옮긴다

test('① relayGate — 세 값만 · 모르면 닫힘', () => {
  assert.equal(P.relayGate('on', false), true);
  assert.equal(P.relayGate('test', true), true);
  assert.equal(P.relayGate('test', false), false);
  assert.equal(P.relayGate('test', undefined), false);
  for (const v of [undefined, null, '', 'true', true, 'off', 'ON', 1]) assert.equal(P.relayGate(v, true), false, String(v));
});

test('② relayName — 정리 · 거절', () => {
  assert.equal(P.relayName('  사랑방   모임  '), '사랑방 모임');
  assert.equal(P.relayName('사랑방'.normalize('NFD')), '사랑방');
  assert.equal(P.relayName('가'.repeat(20)), '가'.repeat(20));
  assert.equal(P.relayName('가'.repeat(21)), '');
  assert.equal(P.relayName('🙏'.repeat(20)), '🙏'.repeat(20), '이모지 하나 = 한 글자(DB char_length 와 같은 셈)');
  assert.equal(P.relayName('🙏'.repeat(21)), '');
  assert.equal(P.relayName(' ' + '가'.repeat(20) + ' '), '가'.repeat(20), '앞뒤 빈칸은 세지 않는다');
  for (const bad of ['가족\n모임', '가족\r모임', '가족\t모임', '', '    ', null, undefined, 123, {}])
    assert.equal(P.relayName(bad), '', JSON.stringify(bad));
});

test('③ 초대 코드 — 글자표 · 새로 만들기 · 다듬기 · 보이기', () => {
  assert.equal(P.RELAY_CODE_LEN, 8);
  assert.equal(P.RELAY_CODE_ABC.length, 32);
  assert.equal(new Set(P.RELAY_CODE_ABC).size, 32, '글자표에 겹친 글자');
  for (const ch of '0O1I') assert.equal(P.RELAY_CODE_ABC.includes(ch), false, ch + ' 가 글자표에 있다');
  assert.equal(P.relayCodeNew([0, 1, 2, 3, 4, 5, 6, 7]), 'ABCDEFGH');
  assert.equal(P.relayCodeNew([31, 32, 255, 64, 95, 96, 127, 128]), '9A9A9A9A', '바이트 % 32 — 31 → 9 · 32 → A');
  assert.equal(P.relayCodeNew(new Uint8Array([31, 32, 255, 64, 95, 96, 127, 128])), '9A9A9A9A', 'Uint8Array 도(api 가 넘기는 꼴)');
  assert.equal(P.relayCodeNew([1, 2, 3]), '', '바이트가 모자라면 ""');
  assert.equal(P.relayCodeNew(null), '');
  for (let k = 0; k < 500; k++) {
    const bytes = Array.from({ length: 8 }, () => Math.floor(Math.random() * 256));
    const c = P.relayCodeNew(bytes);
    assert.equal(c.length, 8);
    for (const ch of c) assert.ok(P.RELAY_CODE_ABC.includes(ch), c);
    assert.equal(P.relayCodeNorm(c), c, '새 코드는 다듬어도 그대로');
  }
  assert.equal(P.relayCodeNorm('k7mp-3qxa'), 'K7MP3QXA');
  assert.equal(P.relayCodeNorm('  K7MP 3QXA  '), 'K7MP3QXA');
  assert.equal(P.relayCodeNorm('K7MP3QXA'), 'K7MP3QXA');
  for (const bad of ['K7MP3QX', 'K7MP3QXA9', 'K7MP-3QX0', 'K7MP-3QXO', 'K7MP-3QXI', '', null, undefined])
    assert.equal(P.relayCodeNorm(bad), '', String(bad));
  assert.equal(P.relayCodeShow('K7MP3QXA'), 'K7MP-3QXA');
  assert.equal(P.relayCodeShow('k7mp3qxa'), 'K7MP-3QXA');
  assert.equal(P.relayCodeShow('bad'), '');
});

test('④ relayNorm · relayMatch — 띄어쓰기 · 문장부호 · NFD · 영문', () => {
  const body = '태초에 하나님이 천지를 창조하시니라';
  assert.equal(P.relayNorm('태초에 하나님이, 천지를 창조하시니라.'), '태초에하나님이천지를창조하시니라');
  assert.equal(P.relayMatch('태초에하나님이천지를창조하시니라', body), true, '띄어쓰기 없이 쳐도');
  assert.equal(P.relayMatch('태초에  하나님이 천지를, 창조하시니라!', body), true, '문장부호를 더 쳐도');
  assert.equal(P.relayMatch('태초에 ' + '하나님이'.normalize('NFD') + ' 천지를 창조하시니라', body), true, 'NFD 자모가 섞여도');
  assert.equal(P.relayMatch(body, body.normalize('NFD')), true, '본문이 NFD 여도');
  assert.equal(P.relayMatch('태초에 하나님이 천지를 창조하시니', body), false, '덜 쳤다');
  assert.equal(P.relayMatch('태초에 하나님이 천지를 창조하시니라라', body), false, '더 쳤다');
  assert.equal(P.relayMatch('태초에 하나님께서 천지를 창조하시니라', body), false, '틀렸다');
  assert.equal(P.relayMatch('in the BEGINNING god created', 'In the beginning, God created'), true, '영문 대소문자');
  assert.equal(P.relayNorm('[예수께서 (마 3:12) 이르시되]'), '예수께서마312이르시되', '괄호는 버리고 숫자는 남긴다');
  assert.equal(P.relayNorm(null), '');
  assert.equal(P.relayMatch('', ''), false, '빈 본문은 맞은 것이 아니다');
  assert.equal(P.relayMatch('', '.,;'), false);
});

test('⑤ relayLabels — 같은 이름만 소속을 붙인다', () => {
  assert.deepEqual(J(P.relayLabels([
    { name: '김영희', type: '교구', gu: '화평', bu: null },
    { name: '김영희', type: '교회학교', gu: null, bu: '중등부' },
    { name: '박철수', type: '교구', gu: '은혜', bu: null },
  ])), ['김영희(화평)', '김영희(중등부)', '박철수']);
  assert.deepEqual(J(P.relayLabels([
    { name: '이하나', type: '교구', gu: '' },
    { name: ' 이하나 ', type: '교구', gu: '사랑' },
  ])), ['이하나', '이하나(사랑)'], '소속이 비면 이름 그대로 · 앞뒤 빈칸은 같은 이름');
  assert.deepEqual(J(P.relayLabels([])), []);
  assert.deepEqual(J(P.relayLabels(null)), []);
});

test('⑥ 파일 꼴 — 역슬래시 없음 · import 없음 · 타입 없는 JS', () => {
  assert.equal(SRC.indexOf(String.fromCharCode(92)), -1, 'relay.ts 에 역슬래시가 있다 — 글자 코드 · split 으로 바꿀 것');
  assert.doesNotMatch(SRC, /^import /m, 'relay.ts 는 import 하지 않는다 — 도우미는 RELAY_DEPS 로');
  assert.doesNotMatch(SRC, /from "\.\/index\.ts"/, 'index.ts 를 들여오면 고리가 생긴다');
  assert.doesNotThrow(() => new vm.Script(SRC.replace(/^export /gm, '')), '파일 전체가 타입 표기 없는 JS 로 읽혀야 한다');
  assert.deepEqual(J(P.RELAY_LIMITS), { members: 30, own: 3, join: 5, name: 20, claim: 3, minutes: 30 });
});
```

- [ ] **Step 2: 실패를 확인한다**

Run: `node --test tests/relay.test.cjs`
Expected: FAIL — `ENOENT: no such file or directory, open '…supabase/functions/api/relay.ts'` (`# fail 1`)

- [ ] **Step 3: 순수 규칙을 쓴다** — `supabase/functions/api/relay.ts` (새 파일 · 이 내용 그대로)

```js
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
```

- [ ] **Step 4: 통과를 확인한다**

Run: `node --test tests/relay.test.cjs`
Expected: `# pass 6` · `# fail 0`

- [ ] **Step 5: preflight 에 시험을 더한다** — `tools/preflight.py` 의 `PURE_TESTS += [...]` 줄들 **맨 끝**(지금은 `PURE_TESTS += ["tests/ministry-view.test.cjs", "tests/ministry-view-front.test.cjs"]` 아래 · `print("\n[3] 순수 함수 검사 (node --test)")` 위)에 두 줄을 더한다. 위 줄들은 고치지 않는다(다른 세션도 더한다).

```python
# ✍️ 릴레이 성경쓰기(2026-12-02 · 문 relayOpen 닫힌 채) — 서버 순수 규칙(문 세 값 · 모임 이름 · 초대 코드 · 따라 치기 견주기 · 같은 이름 꼬리표 · 역슬래시 없음)
PURE_TESTS += ["tests/relay.test.cjs"]
```

Run: `python tools/preflight.py 2>&1 | grep -E "relay|통과|실패|✗" | head`
Expected: `tests/relay.test.cjs — 6가지 통과` 줄이 보이고 끝에 실패 없음(남의 작업으로 다른 칸이 걸리면 그 줄만 보고 친구에게 알린다 — 고치지 않는다).

- [ ] **Step 6: 커밋**

```bash
git add supabase/functions/api/relay.ts tests/relay.test.cjs
P=$(mktemp) && git diff -- tools/preflight.py > "$P" && cat "$P"   # 내 두 줄만인지 눈으로 본다(남의 헝크가 있으면 그 헝크를 지운 뒤)
git apply --cached "$P"
git diff --cached --stat   # 세 파일만
git commit -m "feat(릴레이): 서버 순수 규칙 relay.ts — 문 세 값 · 모임 이름 · 초대 코드 · 따라 치기 견주기 · 같은 이름 꼬리표(문 닫힌 채)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD | tail -5
```

---

### Task 2: SQL `supabase/relay.sql` — 표 여섯 · 함수 아홉 · 처음 책 일곱 + 개발 적용

**Files:**
- Create: `supabase/relay.sql`
- Create: `tests/relay-sql.test.cjs`
- Create: `supabase/tests/relay_rules.dev.sql` (개발에서만 · BEGIN … ROLLBACK)
- Modify: `tests/member-merge-coverage.test.cjs` (`KNOWN_GAPS` 에 릴레이 표 셋 — Task 4 가 지운다)
- Modify: `tools/preflight.py` (`PURE_TESTS +=` 줄 하나)

**Interfaces:**
- Consumes: `public.users(id, name, type, gu, bu)` · relay.ts `RELAY_LIMITS`(시험이 맞댄다)
- Produces (이름 표 그대로 — 모두 `language plpgsql` · `set search_path = public` · security invoker · service_role 만 execute):
  - 표: `relay_books` · `bible_text(book, ch, vs, body)` · `relay_groups` · `relay_members(mid …)` · `relay_runs` · `relay_cells` (칸은 이름 표)
  - `relay_home(p_user uuid) → jsonb` `{"groups":[{id, name, code, owner, created_at, run:{id, book, title, short, total, written, started_at, chapters:[{ch,total,written}], baton:{name,ch,vs,at}|null}|null, finished:[{run_id, book, title, started_at, finished_at, total}], members:[{mid, name, type, gu, bu, count, today, me}]}]}` — **`baton.name` 이 null 이면 그 절을 쓴 분이 모임을 나갔거나 계정을 지웠다**(화면 `rlBatonText` 는 「함께했던 분」)
  - `relay_create(p_user uuid, p_name text, p_book text, p_code text) → jsonb` `{ok:true, group_id}` · 오류 `book` · `limit-own` · `limit-join` · `code-taken` — ⚠️ 이름 CHECK 는 DB 가 지킨다(나쁜 이름이면 23514 예외 — api 는 `relayName` 으로 먼저 거른다)
  - `relay_join(p_code text, p_user uuid) → jsonb` `{ok:true, group_id, already}` · 오류 `no-code` · `closed-group` · `kicked` · `full` · `limit-join`
  - `relay_leave(p_group uuid, p_user uuid) → jsonb` `{ok:true}` · 오류 `not-member` (맡아 둔 칸은 놓는다)
  - `relay_manage(p_group uuid, p_user uuid, p_op text, p_name text, p_mid bigint, p_code text) → jsonb` `{ok:true}` · 오류 `bad-op` · `not-owner` · `no-member` · `self` · `code-taken`
  - `relay_start_run(p_group uuid, p_book text) → uuid` · 예외 `relay-active` · `relay-no-text`
  - `relay_next(p_group uuid, p_user uuid, p_book text) → jsonb` `{ok:true, run_id}` · 오류 `not-member` · `active` · `book`
  - `relay_claim(p_group uuid, p_user uuid, p_n int) → table(run_id, idx, ch, vs, body, claimed_until)` — ⚠️ **멤버가 아니거나 · 닫힌 모임이거나 · 진행 중인 run 이 없으면 모두 빈 결과**다(api 가 빈 결과를 `finished` 로 옮기기 전에 멤버인지 따로 봐야 `not-member` 를 말할 수 있다 — Task 6)
  - `relay_write(p_group uuid, p_run uuid, p_idx int, p_user uuid) → jsonb` `{ok:true, finished, written, total}` · 오류 `no-run`(없는 run · 닫힌 모임) · `no-cell` · `taken` · `finished`
  - 잠금: 사람 `pg_advisory_xact_lock(7240920, hashtext(user))`(만들기 · 들어가기 · 맡기) → 모임 줄 `for update` → 칸. run 줄은 `relay_write` 만 잠근다.

- [ ] **Step 1: 실패하는 시험을 쓴다** — `tests/relay-sql.test.cjs`

```js
// ✍️ 릴레이 성경쓰기 SQL 꼴(2026-12-02) — supabase/relay.sql 을 글자로 본다(DB 없이 · 꾸러미 없이)
//
//   node --test tests/relay-sql.test.cjs
//
// 무엇을 지키나
//   ① 표 여섯 — 만들 때 RLS 를 켜고 public · anon · authenticated 를 revoke 한다 · 정책 없음 · TO authenticated / TO anon 없음
//   ② 함수 아홉 — 모두 있고 · plpgsql · search_path = public · execute revoke(public · anon · authenticated) · service_role 에만 grant
//   ③ relay_claim 이 for update skip locked 로 고른다(두 분이 같은 절을 받지 않는다) · 시한 30분
//   ④ relay_write 가 relay_runs 를 relay_cells 보다 먼저 잠근다(마지막 절 둘이 겹쳐도 완주 한 번)
//   ⑤ 상한 숫자가 relay.ts 의 RELAY_LIMITS 와 같다(SQL 이 지키고 TS 는 말에만 쓴다 — 둘이 갈리면 화면 말과 실제가 다르다)
//   ⑥ 처음 책 일곱(이름 표의 코드 · 제목 · 줄머리 · 차례) · 다시 돌려도 덮지 않는다
//   ⑦ 응답 jsonb 에 사용자 번호 칸을 싣지 않는다 · 쓰기가 암송 셈(challenge_log · daily_activity)에 들어가지 않는다
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const RAW = fs.readFileSync(path.join(root, 'supabase', 'relay.sql'), 'utf8');
const SQL = RAW.split(/\r?\n/).map((l) => l.replace(/--.*$/, '')).join('\n');   // 주석을 뗀다(주석 속 낱말을 세지 않게)

// relay.ts 순수 구간에서 RELAY_LIMITS 를 읽는다(tests/relay.test.cjs 와 같은 방식)
const TS = fs.readFileSync(path.join(root, 'supabase', 'functions', 'api', 'relay.ts'), 'utf8').replace(/\r\n/g, '\n');
const S = TS.indexOf('// ── 릴레이 성경쓰기 — 순수 함수 (여기부터) ──');
const E = TS.indexOf('// ── 릴레이 성경쓰기 — 순수 함수 (여기까지) ──');
assert.ok(S >= 0 && E > S, 'relay.ts 에서 순수 구간 표식을 못 찾았다');
const L = JSON.parse(JSON.stringify(vm.runInContext(TS.slice(S, E).replace(/^export /gm, '') + '\n;RELAY_LIMITS', vm.createContext({}))));

const TABLES = ['relay_books', 'bible_text', 'relay_groups', 'relay_members', 'relay_runs', 'relay_cells'];
const FNS = {
  relay_home: 'uuid',
  relay_create: 'uuid, text, text, text',
  relay_join: 'text, uuid',
  relay_leave: 'uuid, uuid',
  relay_manage: 'uuid, uuid, text, text, bigint, text',
  relay_start_run: 'uuid, text',
  relay_next: 'uuid, uuid, text',
  relay_claim: 'uuid, uuid, int',
  relay_write: 'uuid, uuid, int, uuid',
};
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const fnText = (f) => {
  const a = SQL.indexOf('create or replace function public.' + f + '(');
  assert.ok(a >= 0, f + ' 를 못 찾았다');
  const b = SQL.indexOf('$$;', SQL.indexOf('$$', a) + 2);
  return SQL.slice(a, b);
};
const bodyOf = (f) => { const t = fnText(f); return t.slice(t.indexOf('$$') + 2); };   // 머리(인자 · 돌려주는 꼴)를 뗀 몸

test('① 표 여섯 — RLS · revoke · 정책 없음 · 공개 역할에 열지 않음', () => {
  for (const t of TABLES) {
    assert.match(SQL, new RegExp('create table if not exists public\\.' + t + ' \\('), t + ' 를 만들지 않는다');
    assert.match(SQL, new RegExp('alter table public\\.' + t + ' enable row level security;'), t + ' RLS');
    assert.match(SQL, new RegExp('revoke all on public\\.' + t + ' from public, anon, authenticated;'), t + ' revoke');
  }
  assert.match(SQL, /revoke all on sequence public\.relay_members_mid_seq from public, anon, authenticated;/, 'mid 시퀀스 revoke');
  assert.doesNotMatch(SQL, /create policy/i, '정책을 만들지 않는다 — 앱은 api(service_role)로만');
  assert.doesNotMatch(SQL, /\bto\s+(authenticated|anon|public)\b/i, '공개 역할(anon · authenticated · public)에 아무것도 열지 않는다');
  assert.doesNotMatch(SQL, /security definer/i, '함수는 invoker — service_role 권한으로 돈다');
  assert.match(SQL, /create unique index if not exists relay_runs_one_active on public\.relay_runs\(group_id\) where finished_at is null;/, '진행 중인 책은 모임당 하나');
  assert.match(SQL, /create index if not exists relay_cells_open on public\.relay_cells\(run_id, idx\) where written_at is null;/, '빈 칸 색인');
});

test('② 함수 아홉 — plpgsql · search_path · revoke · service_role grant', () => {
  const made = [...SQL.matchAll(/create or replace function public\.(relay_[a-z_]+)\(/g)].map((m) => m[1]).sort();
  assert.deepEqual(made, Object.keys(FNS).sort(), '함수는 이름 표의 아홉 개만');
  for (const [f, sig] of Object.entries(FNS)) {
    const head = fnText(f).slice(0, fnText(f).indexOf('$$'));
    assert.match(head, /language plpgsql/, f + ' 는 plpgsql');
    assert.match(head, /set search_path = public/, f + ' search_path');
    assert.match(SQL, new RegExp('revoke execute on function public\\.' + f + '\\(' + esc(sig) + '\\) from public, anon, authenticated;'), f + ' revoke 줄(인자형까지)');
    assert.match(SQL, new RegExp('grant execute on function public\\.' + f + '\\(' + esc(sig) + '\\) to service_role;'), f + ' service_role grant');
  }
});

test('③ relay_claim — 맡은 칸 먼저 · skip locked · 30분', () => {
  const b = bodyOf('relay_claim');
  assert.match(b, /for update skip locked/, '두 분이 같은 칸을 받지 않게 — for update skip locked');
  const mine = b.indexOf('c.claimed_by = p_user');
  const pick = b.indexOf('for update skip locked');
  assert.ok(mine >= 0 && mine < pick, '이미 맡은 칸이 있는지 먼저 본다(두 기기 · 새로고침에도 같은 절)');
  assert.match(b, /order by c2\.idx/, '빈 칸은 idx 차례로(화면이 절을 고르지 않는다)');
  assert.match(b, /m\.left_at is null and g\.closed_at is null/, '들어가 있는 멤버 · 열린 모임만');
});

test('④ relay_write — run 줄을 칸보다 먼저 잠근다 · 두 번 눌러도 같은 답 · 완주 한 번', () => {
  const b = bodyOf('relay_write');
  const runLock = b.search(/from relay_runs[^;]*for update of x;/);
  const firstCell = b.indexOf('relay_cells');
  assert.ok(runLock >= 0, 'relay_runs 줄을 for update 로 잡지 않는다');
  assert.ok(firstCell > runLock, 'relay_cells 를 relay_runs 잠금보다 먼저 건드린다 — 마지막 절 둘이 겹치면 완주를 두 번(또는 못) 적는다');
  assert.match(b, /if c\.written_by is distinct from p_user then return jsonb_build_object\('ok', false, 'error', 'taken'\)/, '남이 쓴 칸은 taken');
  assert.match(b, /if c\.claimed_by is distinct from p_user then return jsonb_build_object\('ok', false, 'error', 'taken'\)/, '남이 맡은 칸은 taken');
  assert.match(b, /if v_written = v_total then\s+update relay_runs set finished_at = now\(\) where id = p_run;/, '남은 칸이 0 이면 finished_at');
  for (const e of ['no-run', 'no-cell', 'taken', 'finished']) assert.match(b, new RegExp("'error', '" + e + "'"), e);
});

test('⑤ 상한 숫자 — relay.sql 과 relay.ts RELAY_LIMITS 가 같다', () => {
  const nums = (re, what, count) => {
    const all = [...SQL.matchAll(re)].map((m) => m.slice(1).map(Number));
    assert.ok(all.length > 0, what + ' 를 relay.sql 에서 못 찾았다 — 이 검사가 낡았다');
    if (count) assert.equal(all.length, count, what + ' 가 ' + count + '곳이어야 한다');
    return all.flat();
  };
  for (const n of nums(/if n >= (\d+) then return jsonb_build_object\('ok', false, 'error', 'full'\)/g, 'full', 1)) assert.equal(n, L.members, '모임당 인원');
  for (const n of nums(/if n >= (\d+) then return jsonb_build_object\('ok', false, 'error', 'limit-own'\)/g, 'limit-own', 1)) assert.equal(n, L.own, '만든 열린 모임');
  for (const n of nums(/if n >= (\d+) then return jsonb_build_object\('ok', false, 'error', 'limit-join'\)/g, 'limit-join', 2)) assert.equal(n, L.join, '들어간 열린 모임(만들기 · 들어가기 두 곳)');
  for (const n of nums(/char_length\(name\) between 1 and (\d+)/g, '모임 이름 CHECK', 1)) assert.equal(n, L.name, '모임 이름 글자 수');
  for (const n of nums(/least\(greatest\(coalesce\(p_n, (\d+)\), 1\), (\d+)\)/g, '한 번에 맡는 절', 1)) assert.equal(n, L.claim, '한 번에 맡는 절');
  for (const n of nums(/interval '(\d+) minutes'/g, '맡는 시간', 1)) assert.equal(n, L.minutes, '맡는 시간(분)');
});

test('⑥ 처음 책 일곱 — 코드 · 제목 · 줄머리 · 차례 · 덮지 않기', () => {
  const rows = [...SQL.matchAll(/\('([a-z0-9]+)', '([^']+)', '([^']+)', 0, (\d+), true\)/g)].map((m) => [m[1], m[2], m[3], Number(m[4])]);
  assert.deepEqual(rows, [
    ['ruth', '룻기', '룻', 1], ['jonah', '요나', '욘', 2], ['mark', '마가복음', '막', 3], ['eph', '에베소서', '엡', 4],
    ['phil', '빌립보서', '빌', 5], ['jas', '야고보서', '약', 6], ['1john', '요한일서', '요일', 7],
  ]);
  assert.match(SQL, /\) on conflict \(book\) do nothing;|\n\s*on conflict \(book\) do nothing;/, '다시 돌려도 켬/끔 · 차례를 덮지 않는다');
});

test('⑦ 응답에 사용자 번호 없음 · 암송 셈에 안 들어감 · 시작 run 의 칸 차례', () => {
  const home = bodyOf('relay_home');
  for (const k of ['user_id', 'owner_id', 'claimed_by', 'written_by'])
    assert.doesNotMatch(home, new RegExp("'" + k + "'"), 'relay_home 이 ' + k + ' 를 jsonb 에 싣는다');
  assert.match(home, /\(now\(\) at time zone 'Asia\/Seoul'\)::date/, '「오늘」은 KST');
  for (const f of Object.keys(FNS)) {
    const t = bodyOf(f);
    for (const k of ["'user_id'", "'owner_id'"]) assert.ok(!t.includes(k), f + ' 가 ' + k + ' 를 돌려준다');
  }
  assert.doesNotMatch(SQL, /challenge_log|daily_activity/, '쓰기를 암송 순위 · 「오늘 N회」 · 가을 동행 셈에 넣지 않는다');
  const start = bodyOf('relay_start_run');
  assert.match(start, /raise exception 'relay-active'/);
  assert.match(start, /raise exception 'relay-no-text'/);
  assert.match(start, /row_number\(\) over \(order by t\.ch, t\.vs\)/, '칸 idx 는 장 · 절 차례로 1부터');
});
```

- [ ] **Step 2: 실패를 확인한다**

Run: `node --test tests/relay-sql.test.cjs`
Expected: FAIL — `ENOENT: no such file or directory, open '…supabase/relay.sql'`

- [ ] **Step 3: SQL 을 쓴다** — `supabase/relay.sql` (새 파일 · 이 내용 그대로)

```sql
-- ✍️ 릴레이 성경쓰기(2026-12-02) — 표 여섯 · 함수 아홉 · 처음 책 일곱
--   설계 docs/superpowers/specs/2026-12-02-relay-bible-writing-design.md · 계획 docs/superpowers/plans/2026-12-02-relay-bible-writing.md
--
-- ■ 무엇
--   초대 모임이 교회가 고른 책 한 권을 앱에서 따라 치며 이어 쓴다. 원자성이 필요한 일은 모두 이 파일의 함수가 한 트랜잭션으로 한다 —
--   api(service role)만 부른다(relay.ts 의 relayAction). 상한 숫자(모임당 30명 · 만든 열린 모임 3 · 들어간 열린 모임 5 · 이름 20자 ·
--   한 번에 맡는 절 3 · 맡는 시간 30분)는 **여기서** 지킨다 — relay.ts 의 RELAY_LIMITS 는 같은 숫자를 말에만 쓴다(tests/relay-sql.test.cjs 가 맞댄다).
--
-- ■ 실행 순서(개발 먼저 → 운영) — 여러 번 돌려도 안전하다(if not exists · create or replace · on conflict do nothing)
--   1) 이 파일
--   2) 본문: python tools/relay-bible-sql.py → supabase/relay_bible_text.sql(커밋 안 함) 을 같은 DB 에
--   3) supabase/member_merge.sql 을 **다시**(쓰기 연결 트리거가 relay_members · relay_groups 에 붙는다)
--   4) 개발에서만: supabase/tests/relay_rules.dev.sql · supabase/tests/member_merge_relay.dev.sql (BEGIN … ROLLBACK)
--   새 표에 새 액션만 얹으므로 **표가 먼저**(빈 표는 아무도 안 읽는다 — 스킬 sql-migrate ⑦).
--
-- ■ 지킬 것
--   · 표마다 RLS + public · anon · authenticated revoke · **TO authenticated 금지**(운영 카카오 로그인 — authenticated = 누구나) · 정책 없음.
--   · 함수는 security invoker(기본) + set search_path = public + execute revoke — service_role 만 부른다.
--   · 응답 jsonb 에 user_id · owner_id · claimed_by · written_by 를 싣지 않는다(이름 · me · mid 만).
--   · 쓰기는 challenge_log · daily_activity(암송 순위 · 「오늘 N회」 · 가을 동행 도장)에 넣지 않는다.
--   · 잠금 차례: 사람 잠금(pg_advisory_xact_lock(7240920, hashtext(user))) → 모임 줄 for update → 칸. run 줄은 relay_write 만 잠근다.
--
-- ■ 되돌리는 법(개발 · 아무도 안 쓸 때만): drop function 아홉 → drop table relay_cells, relay_runs, relay_members, relay_groups, bible_text, relay_books.
begin;
set local lock_timeout = '5s';

-- ── 표 ──────────────────────────────────────────────────────
-- 책 목록(교회가 고른 것) — 1단계는 SQL 로만 · 2단계에 교회 어드민 화면
create table if not exists public.relay_books (
  book        text primary key,                 -- 영문 코드(ruth · mark …)
  title       text not null,                    -- 「빌립보서」
  short       text not null,                    -- 원본 줄머리 「빌」 · 화면 「빌 3:12」
  verse_count int not null default 0,           -- 본문을 넣은 뒤 relay_bible_text.sql 이 맞춘다
  sort_order  int not null default 0,
  is_active   boolean not null default true
);
alter table public.relay_books enable row level security;
revoke all on public.relay_books from public, anon, authenticated;
grant all on public.relay_books to service_role;

-- 본문(고른 책만) — ⚠️ 넣는 SQL(relay_bible_text.sql)은 커밋하지 않는다(공개 저장소 · 개역개정)
create table if not exists public.bible_text (
  book text not null references public.relay_books(book),
  ch   int not null,
  vs   int not null,
  body text not null,
  primary key (book, ch, vs)
);
alter table public.bible_text enable row level security;
revoke all on public.bible_text from public, anon, authenticated;
grant all on public.bible_text to service_role;

-- 모임 — 모임지기 = owner_id
create table if not exists public.relay_groups (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 20 and position(chr(10) in name) = 0),
  invite_code text not null unique check (char_length(invite_code) = 8),
  owner_id    uuid references public.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  closed_at   timestamptz
);
alter table public.relay_groups enable row level security;
revoke all on public.relay_groups from public, anon, authenticated;
grant all on public.relay_groups to service_role;
create index if not exists relay_groups_owner on public.relay_groups(owner_id) where closed_at is null;

-- 멤버 — 모임·사람에 한 줄. 나가면 left_at · 내보내면 left_at + kicked_at(다시 못 들어온다) · mid 는 화면이 멤버를 가리키는 번호
create table if not exists public.relay_members (
  mid       bigint generated always as identity unique,
  group_id  uuid not null references public.relay_groups(id) on delete cascade,
  user_id   uuid not null references public.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  left_at   timestamptz,
  kicked_at timestamptz,
  primary key (group_id, user_id)
);
alter table public.relay_members enable row level security;
revoke all on public.relay_members from public, anon, authenticated;
grant all on public.relay_members to service_role;
revoke all on sequence public.relay_members_mid_seq from public, anon, authenticated;
grant usage, select on sequence public.relay_members_mid_seq to service_role;
create index if not exists relay_members_user on public.relay_members(user_id);

-- 한 권 쓰기 — 진행 중인 책은 모임당 하나(부분 unique)
create table if not exists public.relay_runs (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public.relay_groups(id) on delete cascade,
  book        text not null references public.relay_books(book),
  started_at  timestamptz not null default now(),
  finished_at timestamptz
);
alter table public.relay_runs enable row level security;
revoke all on public.relay_runs from public, anon, authenticated;
grant all on public.relay_runs to service_role;
create unique index if not exists relay_runs_one_active on public.relay_runs(group_id) where finished_at is null;
create index if not exists relay_runs_group on public.relay_runs(group_id, started_at desc);

-- 절 칸 — 책을 시작할 때 절 수만큼 한꺼번에(relay_start_run). 맡기는 relay_claim 한 곳 · 쓰기는 relay_write 한 곳
create table if not exists public.relay_cells (
  run_id        uuid not null references public.relay_runs(id) on delete cascade,
  idx           int not null,
  ch            int not null,
  vs            int not null,
  claimed_by    uuid references public.users(id) on delete set null,
  claimed_until timestamptz,
  written_by    uuid references public.users(id) on delete set null,
  written_at    timestamptz,
  primary key (run_id, idx)
);
alter table public.relay_cells enable row level security;
revoke all on public.relay_cells from public, anon, authenticated;
grant all on public.relay_cells to service_role;
create index if not exists relay_cells_open on public.relay_cells(run_id, idx) where written_at is null;
create index if not exists relay_cells_writer on public.relay_cells(written_by) where written_by is not null;
create index if not exists relay_cells_claimer on public.relay_cells(claimed_by) where claimed_by is not null;

-- 처음 책 일곱(성경 차례) — verse_count 는 0 · 본문을 넣은 뒤 맞춘다. 다시 돌려도 켬/끔 · 차례를 덮지 않는다.
insert into public.relay_books(book, title, short, verse_count, sort_order, is_active) values
  ('ruth', '룻기', '룻', 0, 1, true),
  ('jonah', '요나', '욘', 0, 2, true),
  ('mark', '마가복음', '막', 0, 3, true),
  ('eph', '에베소서', '엡', 0, 4, true),
  ('phil', '빌립보서', '빌', 0, 5, true),
  ('jas', '야고보서', '약', 0, 6, true),
  ('1john', '요한일서', '요일', 0, 7, true)
on conflict (book) do nothing;

-- ── 함수 ────────────────────────────────────────────────────
-- 새 run — 칸은 bible_text 를 장 · 절 차례로 idx 1부터. 부르는 쪽(relay_create · relay_next)이 모임 줄을 잡은 뒤 부른다.
create or replace function public.relay_start_run(p_group uuid, p_book text)
returns uuid language plpgsql set search_path = public as $$
declare v_run uuid;
begin
  if exists (select 1 from relay_runs where group_id = p_group and finished_at is null) then
    raise exception 'relay-active';
  end if;
  if not exists (select 1 from bible_text where book = p_book) then
    raise exception 'relay-no-text';
  end if;
  insert into relay_runs(group_id, book) values (p_group, p_book) returning id into v_run;
  insert into relay_cells(run_id, idx, ch, vs)
    select v_run, (row_number() over (order by t.ch, t.vs))::int, t.ch, t.vs
      from bible_text t where t.book = p_book;
  return v_run;
end;
$$;

-- 모임 만들기 — 모임 + 모임지기 멤버 줄 + 첫 run 을 한 번에
create or replace function public.relay_create(p_user uuid, p_name text, p_book text, p_code text)
returns jsonb language plpgsql set search_path = public as $$
declare v_group uuid; n int;
begin
  perform pg_advisory_xact_lock(7240920, hashtext(p_user::text));   -- 같은 분이 두 기기로 동시에 만들어도 상한을 넘지 않게
  if not exists (select 1 from relay_books where book = p_book and is_active)
     or not exists (select 1 from bible_text where book = p_book) then
    return jsonb_build_object('ok', false, 'error', 'book');
  end if;
  select count(*) into n from relay_groups where owner_id = p_user and closed_at is null;
  if n >= 3 then return jsonb_build_object('ok', false, 'error', 'limit-own'); end if;
  select count(*) into n from relay_members m join relay_groups g on g.id = m.group_id
   where m.user_id = p_user and m.left_at is null and g.closed_at is null;
  if n >= 5 then return jsonb_build_object('ok', false, 'error', 'limit-join'); end if;
  if exists (select 1 from relay_groups where invite_code = p_code) then
    return jsonb_build_object('ok', false, 'error', 'code-taken');
  end if;
  insert into relay_groups(name, invite_code, owner_id) values (p_name, p_code, p_user) returning id into v_group;
  insert into relay_members(group_id, user_id) values (v_group, p_user);
  perform relay_start_run(v_group, p_book);
  return jsonb_build_object('ok', true, 'group_id', v_group);
exception when unique_violation then
  -- 같은 코드를 두 분이 동시에 받은 경우 — api 가 새 코드로 한 번 더 부른다
  return jsonb_build_object('ok', false, 'error', 'code-taken');
end;
$$;

-- 들어가기 — 모임 줄을 for update 로 잡고 센다(30명째 둘이 동시에 들어와도 31명이 되지 않는다). 나갔던 분은 left_at 을 비운다.
create or replace function public.relay_join(p_code text, p_user uuid)
returns jsonb language plpgsql set search_path = public as $$
declare g record; m record; n int;
begin
  perform pg_advisory_xact_lock(7240920, hashtext(p_user::text));   -- 같은 분이 여러 모임에 동시에 들어가도 5개를 넘지 않게
  select id, closed_at, owner_id into g from relay_groups where invite_code = p_code for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'no-code'); end if;
  if g.closed_at is not null then return jsonb_build_object('ok', false, 'error', 'closed-group'); end if;
  select left_at, kicked_at into m from relay_members where group_id = g.id and user_id = p_user for update;
  if found and m.kicked_at is not null then return jsonb_build_object('ok', false, 'error', 'kicked'); end if;
  if found and m.left_at is null then
    return jsonb_build_object('ok', true, 'group_id', g.id, 'already', true);
  end if;
  select count(*) into n from relay_members where group_id = g.id and left_at is null;
  if n >= 30 then return jsonb_build_object('ok', false, 'error', 'full'); end if;
  select count(*) into n from relay_members x join relay_groups y on y.id = x.group_id
   where x.user_id = p_user and x.left_at is null and y.closed_at is null;
  if n >= 5 then return jsonb_build_object('ok', false, 'error', 'limit-join'); end if;
  -- (위 select count 가 found 를 덮었다 — 줄이 있는지는 다시 본다: 있으면 나갔던 분)
  if exists (select 1 from relay_members where group_id = g.id and user_id = p_user) then
    -- 다시 들어오면 들어온 날도 새로 — 멤버 차례 · 모임지기 잇는 차례(「가장 먼저 들어온 분」)에서 옛 날짜로 맨 앞에 서지 않게
    update relay_members set left_at = null, joined_at = now() where group_id = g.id and user_id = p_user;
  else
    insert into relay_members(group_id, user_id) values (g.id, p_user);
  end if;
  -- 모임지기 계정이 지워져 비어 있으면(owner_id on delete set null) 가장 먼저 들어온 분이 맡는다
  if g.owner_id is null then
    update relay_groups set owner_id = (select x.user_id from relay_members x where x.group_id = g.id and x.left_at is null
                                         order by x.joined_at, x.mid limit 1)
     where id = g.id;
  end if;
  return jsonb_build_object('ok', true, 'group_id', g.id, 'already', false);
end;
$$;

-- 나가기 — 맡아 둔 칸은 놓는다 · 모임지기면 가장 먼저 들어온 남은 분에게 넘기고, 남은 분이 없으면 모임을 닫는다
create or replace function public.relay_leave(p_group uuid, p_user uuid)
returns jsonb language plpgsql set search_path = public as $$
declare g record; v_next uuid;
begin
  select id, owner_id into g from relay_groups where id = p_group for update;
  if not found or not exists (select 1 from relay_members where group_id = p_group and user_id = p_user and left_at is null) then
    return jsonb_build_object('ok', false, 'error', 'not-member');
  end if;
  update relay_members set left_at = now() where group_id = p_group and user_id = p_user;
  update relay_cells c set claimed_by = null, claimed_until = null
    from relay_runs r
   where r.id = c.run_id and r.group_id = p_group and c.claimed_by = p_user and c.written_at is null;
  if g.owner_id is null or g.owner_id = p_user then
    select m.user_id into v_next from relay_members m
     where m.group_id = p_group and m.left_at is null order by m.joined_at, m.mid limit 1;
    if v_next is null then
      update relay_groups set closed_at = coalesce(closed_at, now()) where id = p_group;
    else
      update relay_groups set owner_id = v_next where id = p_group;
    end if;
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- 모임지기의 관리 — rename(p_name) · kick(p_mid) · recode(p_code) · close
create or replace function public.relay_manage(p_group uuid, p_user uuid, p_op text, p_name text, p_mid bigint, p_code text)
returns jsonb language plpgsql set search_path = public as $$
declare g record; v_target uuid; v_first uuid;
begin
  if p_op is null or p_op not in ('rename', 'kick', 'recode', 'close') then
    return jsonb_build_object('ok', false, 'error', 'bad-op');
  end if;
  select id, owner_id, closed_at into g from relay_groups where id = p_group for update;
  -- 모임지기 계정이 지워져 비어 있으면(owner_id on delete set null) 가장 먼저 들어온 남은 분이 맡는다(relay_join · relay_home 과 같은 규칙)
  --   — 그러지 않으면 누가 들어오거나 나가기 전까지 아무도 이름 · 내보내기 · 코드 · 닫기를 못 한다
  if found and g.closed_at is null and g.owner_id is null then
    select m.user_id into v_first from relay_members m
     where m.group_id = p_group and m.left_at is null order by m.joined_at, m.mid limit 1;
    if v_first is not null then
      update relay_groups set owner_id = v_first where id = p_group;
      g.owner_id := v_first;
    end if;
  end if;
  if not found or g.closed_at is not null or g.owner_id is distinct from p_user
     or not exists (select 1 from relay_members where group_id = p_group and user_id = p_user and left_at is null) then
    return jsonb_build_object('ok', false, 'error', 'not-owner');
  end if;
  if p_op = 'rename' then
    update relay_groups set name = p_name where id = p_group;
  elsif p_op = 'kick' then
    select m.user_id into v_target from relay_members m where m.group_id = p_group and m.mid = p_mid and m.left_at is null;
    if v_target is null then return jsonb_build_object('ok', false, 'error', 'no-member'); end if;
    if v_target = p_user then return jsonb_build_object('ok', false, 'error', 'self'); end if;
    update relay_members set left_at = now(), kicked_at = now() where group_id = p_group and user_id = v_target;
    update relay_cells c set claimed_by = null, claimed_until = null
      from relay_runs r
     where r.id = c.run_id and r.group_id = p_group and c.claimed_by = v_target and c.written_at is null;
  elsif p_op = 'recode' then
    if exists (select 1 from relay_groups where invite_code = p_code and id <> p_group) then
      return jsonb_build_object('ok', false, 'error', 'code-taken');
    end if;
    update relay_groups set invite_code = p_code where id = p_group;
  else
    update relay_groups set closed_at = now() where id = p_group;
  end if;
  return jsonb_build_object('ok', true);
exception when unique_violation then
  return jsonb_build_object('ok', false, 'error', 'code-taken');
end;
$$;

-- 다음 책 — 완주한 모임의 멤버 누구나. 모임 줄을 잡아 두 분이 동시에 눌러도 run 이 하나만 생긴다.
create or replace function public.relay_next(p_group uuid, p_user uuid, p_book text)
returns jsonb language plpgsql set search_path = public as $$
declare g record; v_run uuid;
begin
  select id, closed_at into g from relay_groups where id = p_group for update;
  if not found or g.closed_at is not null
     or not exists (select 1 from relay_members where group_id = p_group and user_id = p_user and left_at is null) then
    return jsonb_build_object('ok', false, 'error', 'not-member');
  end if;
  if exists (select 1 from relay_runs where group_id = p_group and finished_at is null) then
    return jsonb_build_object('ok', false, 'error', 'active');
  end if;
  if not exists (select 1 from relay_books where book = p_book and is_active)
     or not exists (select 1 from bible_text where book = p_book) then
    return jsonb_build_object('ok', false, 'error', 'book');
  end if;
  v_run := relay_start_run(p_group, p_book);
  return jsonb_build_object('ok', true, 'run_id', v_run);
end;
$$;

-- 절 맡기 — 「이어서 쓰기」는 여기 한 곳. 그분이 시한 안에 맡은 칸이 있으면 그것을(두 기기 · 새로고침에도 같은 절),
--   없으면 다음 빈 칸(안 쓰였고 · 맡은 분이 없거나 시한이 지난 칸)을 idx 차례로 p_n(1~3)개 30분 맡긴다.
--   for update skip locked — 두 분이 동시에 불러도 같은 칸이 나가지 않는다. 시한이 지난 칸은 지우는 크론 없이 시한으로 다시 빈칸.
--   멤버가 아니거나 · 닫힌 모임이거나 · 진행 중인 run 이 없으면 빈 결과.
create or replace function public.relay_claim(p_group uuid, p_user uuid, p_n int)
returns table(run_id uuid, idx int, ch int, vs int, body text, claimed_until timestamptz)
language plpgsql set search_path = public as $$
#variable_conflict use_column
declare v_run uuid; v_n int := least(greatest(coalesce(p_n, 3), 1), 3);
begin
  perform pg_advisory_xact_lock(7240920, hashtext(p_user::text));   -- 같은 분의 두 기기가 동시에 불러도 3절만
  if not exists (select 1 from relay_members m join relay_groups g on g.id = m.group_id
                  where m.group_id = p_group and m.user_id = p_user and m.left_at is null and g.closed_at is null) then
    return;
  end if;
  select r.id into v_run from relay_runs r where r.group_id = p_group and r.finished_at is null;
  if v_run is null then return; end if;
  if not exists (select 1 from relay_cells c where c.run_id = v_run and c.claimed_by = p_user
                    and c.written_at is null and c.claimed_until > now()) then
    with pick as (
      select c2.idx from relay_cells c2
       where c2.run_id = v_run and c2.written_at is null
         and (c2.claimed_by is null or c2.claimed_until is null or c2.claimed_until <= now())
       order by c2.idx
       limit v_n
       for update skip locked
    )
    update relay_cells c set claimed_by = p_user, claimed_until = now() + interval '30 minutes'
      from pick where c.run_id = v_run and c.idx = pick.idx;
  end if;
  return query
    select c.run_id, c.idx, c.ch, c.vs, t.body, c.claimed_until
      from relay_cells c
      join relay_runs r on r.id = c.run_id
      join bible_text t on t.book = r.book and t.ch = c.ch and t.vs = c.vs
     where c.run_id = v_run and c.claimed_by = p_user and c.written_at is null and c.claimed_until > now()
     order by c.idx;
end;
$$;

-- 쓰기 — **run 줄을 먼저 잠근다**(마지막 절 둘이 동시에 들어와도 완주를 한 번만 적는다 — 칸을 먼저 잠그면 둘이 서로 「하나 남았다」로 본다).
--   맞는지 견주기는 api(relayMatch)가 한다. 여기는 칸 차지만: 그분이 맡은 칸(시한이 지났어도 아무도 다시 안 맡았으면)만 쓴다.
--   이미 그분이 쓴 칸이면 ok(두 번 눌러도 같은 답) · 남이 맡았거나 쓴 칸은 taken.
create or replace function public.relay_write(p_group uuid, p_run uuid, p_idx int, p_user uuid)
returns jsonb language plpgsql set search_path = public as $$
declare r record; c record; v_written int; v_total int;
begin
  select x.id, x.finished_at into r
    from relay_runs x join relay_groups g on g.id = x.group_id
   where x.id = p_run and x.group_id = p_group and g.closed_at is null
   for update of x;
  if not found then return jsonb_build_object('ok', false, 'error', 'no-run'); end if;
  select written_by, written_at, claimed_by into c from relay_cells where run_id = p_run and idx = p_idx for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'no-cell'); end if;
  if c.written_at is not null then
    if c.written_by is distinct from p_user then return jsonb_build_object('ok', false, 'error', 'taken'); end if;
    select count(*) filter (where written_at is not null), count(*) into v_written, v_total from relay_cells where run_id = p_run;
    return jsonb_build_object('ok', true, 'finished', r.finished_at is not null, 'written', v_written, 'total', v_total);
  end if;
  if r.finished_at is not null then return jsonb_build_object('ok', false, 'error', 'finished'); end if;
  if c.claimed_by is distinct from p_user then return jsonb_build_object('ok', false, 'error', 'taken'); end if;
  update relay_cells set written_by = p_user, written_at = now(), claimed_by = null, claimed_until = null
   where run_id = p_run and idx = p_idx;
  select count(*) filter (where written_at is not null), count(*) into v_written, v_total from relay_cells where run_id = p_run;
  if v_written = v_total then
    update relay_runs set finished_at = now() where id = p_run;
  end if;
  return jsonb_build_object('ok', true, 'finished', v_written = v_total, 'written', v_written, 'total', v_total);
end;
$$;

-- 첫 화면 자료 — 들어가 있는(left_at null) 열린(closed_at null) 모임만 · 들어온 차례.
--   멤버는 들어온 차례 · count · today 는 진행 중인 책 기준 · today 는 KST 오늘 · finished 는 최근 것부터.
--   baton.name 이 null 이면 그 절을 쓴 분이 모임을 나갔거나 계정을 지웠다(화면은 「함께했던 분」).
--   ⚠️ user_id · owner_id · claimed_by · written_by 를 싣지 않는다 — type · gu · bu 는 api 가 relayLabels 에 쓰고 뗀다.
create or replace function public.relay_home(p_user uuid)
returns jsonb language plpgsql stable set search_path = public as $$
declare v_today date := (now() at time zone 'Asia/Seoul')::date; v jsonb;
begin
  select coalesce(jsonb_agg(x.j order by x.joined_at, x.mid), '[]'::jsonb) into v from (
    select me.joined_at, me.mid, jsonb_build_object(
      'id', g.id,
      'name', g.name,
      'code', g.invite_code,
      -- 모임지기 계정이 지워져 비었으면 가장 먼저 들어온 남은 분을 모임지기로 보여 준다(관리하면 relay_manage 가 그분께 넘긴다)
      'owner', coalesce(g.owner_id = p_user, false)
               or coalesce(g.owner_id is null and p_user = (select m2.user_id from relay_members m2
                    where m2.group_id = g.id and m2.left_at is null order by m2.joined_at, m2.mid limit 1), false),
      'created_at', g.created_at,
      'run', (
        select jsonb_build_object(
          'id', r.id, 'book', r.book, 'title', b.title, 'short', b.short,
          'total', (select count(*) from relay_cells c where c.run_id = r.id),
          'written', (select count(*) from relay_cells c where c.run_id = r.id and c.written_at is not null),
          'started_at', r.started_at,
          'chapters', (
            select coalesce(jsonb_agg(jsonb_build_object('ch', q.ch, 'total', q.total, 'written', q.written) order by q.ch), '[]'::jsonb)
              from (select c.ch, count(*) as total, count(c.written_at) as written
                      from relay_cells c where c.run_id = r.id group by c.ch) q),
          'baton', (
            select jsonb_build_object('name', u.name, 'ch', c.ch, 'vs', c.vs, 'at', c.written_at)
              from relay_cells c
              left join relay_members wm on wm.group_id = g.id and wm.user_id = c.written_by and wm.left_at is null
              left join users u on u.id = wm.user_id
             where c.run_id = r.id and c.written_at is not null
             order by c.written_at desc, c.idx desc
             limit 1))
          from relay_runs r join relay_books b on b.book = r.book
         where r.group_id = g.id and r.finished_at is null),
      'finished', (
        select coalesce(jsonb_agg(jsonb_build_object(
                 'run_id', r.id, 'book', r.book, 'title', b.title, 'started_at', r.started_at, 'finished_at', r.finished_at,
                 'total', (select count(*) from relay_cells c where c.run_id = r.id)) order by r.finished_at desc), '[]'::jsonb)
          from relay_runs r join relay_books b on b.book = r.book
         where r.group_id = g.id and r.finished_at is not null),
      'members', (
        select coalesce(jsonb_agg(jsonb_build_object(
                 'mid', m.mid, 'name', u.name, 'type', u.type, 'gu', u.gu, 'bu', u.bu,
                 'count', (select count(*) from relay_cells c join relay_runs r on r.id = c.run_id
                            where r.group_id = g.id and r.finished_at is null and c.written_by = m.user_id),
                 'today', exists (select 1 from relay_cells c join relay_runs r on r.id = c.run_id
                                   where r.group_id = g.id and r.finished_at is null and c.written_by = m.user_id
                                     and (c.written_at at time zone 'Asia/Seoul')::date = v_today),
                 'me', m.user_id = p_user) order by m.joined_at, m.mid), '[]'::jsonb)
          from relay_members m join users u on u.id = m.user_id
         where m.group_id = g.id and m.left_at is null)
    ) as j
    from relay_members me join relay_groups g on g.id = me.group_id
    where me.user_id = p_user and me.left_at is null and g.closed_at is null
  ) x;
  return jsonb_build_object('groups', v);
end;
$$;

-- ── 권한 — service_role 만 ─────────────────────────────────────
revoke execute on function public.relay_home(uuid) from public, anon, authenticated;
revoke execute on function public.relay_create(uuid, text, text, text) from public, anon, authenticated;
revoke execute on function public.relay_join(text, uuid) from public, anon, authenticated;
revoke execute on function public.relay_leave(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.relay_manage(uuid, uuid, text, text, bigint, text) from public, anon, authenticated;
revoke execute on function public.relay_start_run(uuid, text) from public, anon, authenticated;
revoke execute on function public.relay_next(uuid, uuid, text) from public, anon, authenticated;
revoke execute on function public.relay_claim(uuid, uuid, int) from public, anon, authenticated;
revoke execute on function public.relay_write(uuid, uuid, int, uuid) from public, anon, authenticated;
grant execute on function public.relay_home(uuid) to service_role;
grant execute on function public.relay_create(uuid, text, text, text) to service_role;
grant execute on function public.relay_join(text, uuid) to service_role;
grant execute on function public.relay_leave(uuid, uuid) to service_role;
grant execute on function public.relay_manage(uuid, uuid, text, text, bigint, text) to service_role;
grant execute on function public.relay_start_run(uuid, text) to service_role;
grant execute on function public.relay_next(uuid, uuid, text) to service_role;
grant execute on function public.relay_claim(uuid, uuid, int) to service_role;
grant execute on function public.relay_write(uuid, uuid, int, uuid) to service_role;
commit;
```

- [ ] **Step 4: 통과를 확인한다**

Run: `node --test tests/relay-sql.test.cjs tests/relay.test.cjs`
Expected: `# pass 13` · `# fail 0`

- [ ] **Step 5: 기록 합치기 글자 검사를 Task 4 까지 비켜 둔다** — `relay.sql` 이 생기는 순간 `tests/member-merge-coverage.test.cjs` ③ 이 「users 를 가리키는 표(relay_groups · relay_members · relay_cells)를 합치기가 모른다」로 떨어지고 preflight(= pre-push)가 막힌다. 그 파일의 알고 있는 빈틈 표에 적어 두고, Task 4 가 지운다(지우지 않으면 ④ 가 알려 준다).

`tests/member-merge-coverage.test.cjs` 에서 찾을 글자:
```js
const KNOWN_GAPS = {};
```
바꿀 글자:
```js
const KNOWN_GAPS = {
  // ✍️ 릴레이 성경쓰기(2026-12-02) — supabase/relay.sql(계획 Task 2)이 먼저 들어오고 합치기는 Task 4 에서 더한다.
  //   그 사이 릴레이를 쓴 계정은 합치기가 merge-unsupported-records 로 멈춘다(문 relayOpen 이 닫혀 있어 쓴 계정이 없다). Task 4 가 이 셋을 지운다.
  relay_groups: '릴레이 모임지기(owner_id) — 합치기는 계획 Task 4',
  relay_members: '릴레이 멤버(user_id) — 합치기는 계획 Task 4',
  relay_cells: '릴레이 맡은 칸 · 쓴 칸(claimed_by · written_by) — 합치기는 계획 Task 4',
};
```

Run: `node --test tests/member-merge-coverage.test.cjs`
Expected: `# pass 6` · `# fail 0` (빈틈 표 없이 돌리면 `not ok 3 - 합치기가 사용자를 가리키는 표를 모두 안다` 가 나온다 — 그게 이 단계의 까닭)

- [ ] **Step 6: preflight 에 시험을 더한다** — Task 1 Step 5 에서 더한 두 줄 **아래**에.

```python
# ✍️ 릴레이 성경쓰기 SQL — 표마다 RLS·revoke · TO authenticated 없음 · 함수 아홉 revoke · relay_claim skip locked · relay_write 가 run 을 먼저 잠금 · 상한 숫자가 relay.ts 와 같음
PURE_TESTS += ["tests/relay-sql.test.cjs"]
```

- [ ] **Step 7: 개발 점검 SQL 을 쓴다** — `supabase/tests/relay_rules.dev.sql` (가상 책 넷 절을 트랜잭션 안에서 만들어 함수 아홉을 한 바퀴 — 본문(Task 3) 없이도 돈다)

```sql
-- ✍️ 릴레이 성경쓰기 함수 아홉 — **개발에서만**(BEGIN … ROLLBACK). 결과에 「통과」 한 줄이 나오면 끝.
-- ⚠️ 이 저장소는 공개입니다 — 아래 이름은 모두 가상입니다. 가상 책(4절)도 이 트랜잭션 안에서만 있다.
--   ① 만들기 — 책 없음 · 코드 겹침 · 만든 열린 모임 3 · 들어간 열린 모임 5
--   ② 들어가기 — 이미 · 꽉 참(30) · 내보낸 분 · 없는 코드 · 나갔다 다시
--   ③ 맡기 — 두 분이 다른 칸 · 다시 부르면 같은 칸 · 시한이 지나면 다른 분이 받는다 · 멤버가 아니면 빈 결과
--   ④ 쓰기 — 남이 맡은 칸 taken · 두 번 눌러도 같은 답 · 없는 칸 · 없는 run · 마지막 칸에서 완주 · 완주 뒤 맡기는 빈 결과
--   ⑤ 다음 책 — 멤버 아님 · 진행 중이면 active · 완주 뒤 새 run
--   ⑥ 첫 화면 자료 — 칸 꼴 · 바통 · 오늘 · 계정 번호가 실리지 않는다
--   ⑦ 관리 — 모임지기만 · 모르는 일 · 이름 · 자기 자신 · 없는 멤버 · 코드 새로(옛 코드 막힘 · 겹침) · 닫기
--   ⑧ 나가기 — 모임지기가 나가면 먼저 들어온 분이 잇는다 · 마지막 분이 나가면 닫힌다 · 닫힌 모임엔 못 들어간다
-- 개발 연결 확인: users 가 200명이 넘으면 운영으로 보고 멈춘다.
-- ⚠️ 한글이 든 SQL 은 명령줄에 붙이지 말고 -f 로만 돌린다.
begin;
do $check$
declare
  tag text := upper(left(md5(random()::text || clock_timestamp()::text), 5));
  bk text;
  n int; r jsonb; h jsonb; grp jsonb; g1 uuid; g2 uuid; run1 uuid; run2 uuid; mid1 bigint; mid30 bigint;
  u uuid[] := array[]::uuid[]; aid uuid; i int; c1 int[]; c2 int[];
begin
  select count(*) into n from public.users;
  if n > 200 then raise exception 'relay_rules: users 가 %명 — 운영으로 보여 멈춥니다.', n; end if;
  if to_regclass('public.relay_cells') is null then raise exception 'relay_rules: relay.sql 을 먼저 돌리세요.'; end if;
  bk := 'zz' || lower(tag);
  insert into public.relay_books(book, title, short, verse_count, sort_order, is_active) values (bk, '시험책', '시', 0, 99, true);
  insert into public.bible_text(book, ch, vs, body) values (bk, 1, 1, '가나'), (bk, 1, 2, '다라'), (bk, 2, 1, '마바'), (bk, 2, 2, '사아');
  for i in 1..32 loop
    insert into public.users(type, gu, mok, name, identity_key)
      values ('교구', '릴레이점검', '0', '가상' || i || tag, '교구|릴레이점검|0|||가상' || i || tag) returning id into aid;
    u := u || aid;
  end loop;

  -- ① 만들기
  r := public.relay_create(u[1], '점검 모임', bk, tag || 'AAA');
  if (r->>'ok')::boolean is not true then raise exception '① 만들기: %', r; end if;
  g1 := (r->>'group_id')::uuid;
  select id into run1 from public.relay_runs where group_id = g1 and finished_at is null;
  if (select count(*) from public.relay_cells where run_id = run1) <> 4 then raise exception '① 칸 넷'; end if;
  if (select string_agg(ch || ':' || vs, ',' order by idx) from public.relay_cells where run_id = run1) <> '1:1,1:2,2:1,2:2' then raise exception '① 칸 차례'; end if;
  r := public.relay_create(u[1], '책 없음', 'no-such-book', tag || 'AAB');
  if r->>'error' is distinct from 'book' then raise exception '① 책 없음: %', r; end if;
  r := public.relay_create(u[2], '코드 겹침', bk, tag || 'AAA');
  if r->>'error' is distinct from 'code-taken' then raise exception '① 코드 겹침: %', r; end if;
  perform public.relay_create(u[1], '둘째', bk, tag || 'AAC');
  perform public.relay_create(u[1], '셋째', bk, tag || 'AAD');
  r := public.relay_create(u[1], '넷째', bk, tag || 'AAE');
  if r->>'error' is distinct from 'limit-own' then raise exception '① 만든 모임 3: %', r; end if;
  r := public.relay_create(u[2], '둘의 모임', bk, tag || 'AAF');   g2 := (r->>'group_id')::uuid;
  perform public.relay_create(u[2], '둘의 둘째', bk, tag || 'AAG');
  perform public.relay_create(u[2], '둘의 셋째', bk, tag || 'AAH');
  perform public.relay_join(tag || 'AAF', u[1]);
  perform public.relay_join(tag || 'AAG', u[1]);   -- u[1] 은 이제 다섯 모임
  r := public.relay_join(tag || 'AAH', u[1]);
  if r->>'error' is distinct from 'limit-join' then raise exception '① 들어간 모임 5: %', r; end if;

  -- ② 들어가기(g1 = 코드 AAA)
  r := public.relay_join(tag || 'AAA', u[2]);
  if (r->>'ok')::boolean is not true or (r->>'already')::boolean then raise exception '② 들어가기: %', r; end if;
  r := public.relay_join(tag || 'AAA', u[2]);
  if (r->>'already')::boolean is not true then raise exception '② 이미: %', r; end if;
  for i in 3..30 loop perform public.relay_join(tag || 'AAA', u[i]); end loop;
  r := public.relay_join(tag || 'AAA', u[31]);
  if r->>'error' is distinct from 'full' then raise exception '② 꽉 참: %', r; end if;
  select mid into mid30 from public.relay_members where group_id = g1 and user_id = u[30];
  r := public.relay_manage(g1, u[1], 'kick', null, mid30, null);
  if (r->>'ok')::boolean is not true then raise exception '② 내보내기: %', r; end if;
  r := public.relay_join(tag || 'AAA', u[30]);
  if r->>'error' is distinct from 'kicked' then raise exception '② 내보낸 분: %', r; end if;
  r := public.relay_join('ZZZZZZZZ', u[32]);
  if r->>'error' is distinct from 'no-code' then raise exception '② 없는 코드: %', r; end if;
  perform public.relay_leave(g1, u[3]);
  r := public.relay_join(tag || 'AAA', u[3]);
  if (r->>'ok')::boolean is not true or (r->>'already')::boolean then raise exception '② 나갔다 다시: %', r; end if;

  -- ③ 맡기
  select array_agg(idx order by idx) into c1 from public.relay_claim(g1, u[1], 99);
  if c1 is distinct from array[1, 2, 3] then raise exception '③ 첫 분 세 칸(p_n 은 3 까지): %', c1; end if;
  select array_agg(idx order by idx) into c2 from public.relay_claim(g1, u[2], 3);
  if c2 is distinct from array[4] then raise exception '③ 둘째 분은 남은 칸: %', c2; end if;
  select array_agg(idx order by idx) into c1 from public.relay_claim(g1, u[1], 3);
  if c1 is distinct from array[1, 2, 3] then raise exception '③ 다시 부르면 같은 칸: %', c1; end if;
  select count(*) into n from public.relay_claim(g1, u[4], 3);
  if n <> 0 then raise exception '③ 다 맡겨졌으면 빈 결과: %', n; end if;
  select count(*) into n from public.relay_claim(g1, u[32], 3);
  if n <> 0 then raise exception '③ 멤버가 아니면 빈 결과'; end if;
  update public.relay_cells set claimed_until = now() - interval '1 minute' where run_id = run1 and idx = 4;
  select array_agg(idx order by idx) into c2 from public.relay_claim(g1, u[4], 3);
  if c2 is distinct from array[4] then raise exception '③ 시한이 지난 칸은 다른 분에게: %', c2; end if;

  -- ④ 쓰기
  r := public.relay_write(g1, run1, 4, u[2]);
  if r->>'error' is distinct from 'taken' then raise exception '④ 남이 다시 맡은 칸: %', r; end if;
  r := public.relay_write(g1, run1, 99, u[1]);
  if r->>'error' is distinct from 'no-cell' then raise exception '④ 없는 칸: %', r; end if;
  r := public.relay_write(g1, gen_random_uuid(), 1, u[1]);
  if r->>'error' is distinct from 'no-run' then raise exception '④ 없는 run: %', r; end if;
  for i in 1..3 loop r := public.relay_write(g1, run1, i, u[1]); end loop;
  if r is distinct from '{"ok": true, "finished": false, "written": 3, "total": 4}'::jsonb then raise exception '④ 세 칸: %', r; end if;
  r := public.relay_write(g1, run1, 1, u[1]);
  if (r->>'ok')::boolean is not true or (r->>'written')::int <> 3 then raise exception '④ 두 번 눌러도 같은 답: %', r; end if;
  r := public.relay_write(g1, run1, 4, u[4]);
  if (r->>'finished')::boolean is not true or (r->>'written')::int <> 4 then raise exception '④ 완주: %', r; end if;
  if (select finished_at from public.relay_runs where id = run1) is null then raise exception '④ finished_at'; end if;
  select count(*) into n from public.relay_claim(g1, u[5], 3);
  if n <> 0 then raise exception '④ 완주 뒤 맡기는 빈 결과'; end if;

  -- ⑤ 다음 책
  r := public.relay_next(g1, u[32], bk);
  if r->>'error' is distinct from 'not-member' then raise exception '⑤ 멤버 아님: %', r; end if;
  r := public.relay_next(g1, u[2], bk);
  if (r->>'ok')::boolean is not true then raise exception '⑤ 다음 책: %', r; end if;
  run2 := (r->>'run_id')::uuid;
  r := public.relay_next(g1, u[3], bk);
  if r->>'error' is distinct from 'active' then raise exception '⑤ 진행 중: %', r; end if;

  -- ⑥ 첫 화면 자료(u[2] 가 새 책 첫 절을 쓴 뒤)
  perform public.relay_claim(g1, u[2], 3);
  perform public.relay_write(g1, run2, 1, u[2]);
  h := public.relay_home(u[2]);
  select e into grp from jsonb_array_elements(h->'groups') e where e->>'id' = g1::text;
  if grp is null then raise exception '⑥ g1 이 첫 화면에 없다: %', h; end if;
  if grp->>'code' <> tag || 'AAA' or (grp->>'owner')::boolean then raise exception '⑥ 코드 · 모임지기: %', grp; end if;
  if (grp->'run'->>'id')::uuid <> run2 or (grp->'run'->>'total')::int <> 4 or (grp->'run'->>'written')::int <> 1
     or jsonb_array_length(grp->'run'->'chapters') <> 2 or grp->'run'->>'short' <> '시' then raise exception '⑥ run: %', grp->'run'; end if;
  if grp->'run'->'baton'->>'name' <> '가상2' || tag or (grp->'run'->'baton'->>'ch')::int <> 1 or (grp->'run'->'baton'->>'vs')::int <> 1 then
    raise exception '⑥ 바통: %', grp->'run'->'baton'; end if;
  if jsonb_array_length(grp->'finished') <> 1 or (grp->'finished'->0->>'run_id')::uuid <> run1 then raise exception '⑥ 완주한 책: %', grp->'finished'; end if;
  if jsonb_array_length(grp->'members') <> 29 then raise exception '⑥ 멤버 29(30 − 내보낸 한 분): %', jsonb_array_length(grp->'members'); end if;
  if grp->'members'->0->>'name' <> '가상1' || tag then raise exception '⑥ 멤버는 들어온 차례: %', grp->'members'->0; end if;
  select e into r from jsonb_array_elements(grp->'members') e where (e->>'me')::boolean;
  if (r->>'count')::int <> 1 or (r->>'today')::boolean is not true then raise exception '⑥ 내 셈 · 오늘: %', r; end if;
  for i in 1..32 loop
    if position(u[i]::text in h::text) > 0 then raise exception '⑥ 계정 번호가 첫 화면 자료에 실렸다'; end if;
  end loop;
  if position('user_id' in h::text) > 0 then raise exception '⑥ user_id 칸'; end if;

  -- ⑦ 관리(g1 · 모임지기 u[1])
  r := public.relay_manage(g1, u[2], 'rename', '남이 바꿈', null, null);
  if r->>'error' is distinct from 'not-owner' then raise exception '⑦ 모임지기만: %', r; end if;
  r := public.relay_manage(g1, u[1], 'paint', null, null, null);
  if r->>'error' is distinct from 'bad-op' then raise exception '⑦ 모르는 일: %', r; end if;
  r := public.relay_manage(g1, u[1], 'rename', '새 이름', null, null);
  if (r->>'ok')::boolean is not true or (select name from public.relay_groups where id = g1) <> '새 이름' then raise exception '⑦ 이름: %', r; end if;
  select mid into mid1 from public.relay_members where group_id = g1 and user_id = u[1];
  r := public.relay_manage(g1, u[1], 'kick', null, mid1, null);
  if r->>'error' is distinct from 'self' then raise exception '⑦ 자기 자신: %', r; end if;
  r := public.relay_manage(g1, u[1], 'kick', null, -1, null);
  if r->>'error' is distinct from 'no-member' then raise exception '⑦ 없는 멤버: %', r; end if;
  r := public.relay_manage(g1, u[1], 'recode', null, null, tag || 'AAC');
  if r->>'error' is distinct from 'code-taken' then raise exception '⑦ 코드 겹침: %', r; end if;
  r := public.relay_manage(g1, u[1], 'recode', null, null, tag || 'AAJ');
  if (r->>'ok')::boolean is not true then raise exception '⑦ 코드 새로: %', r; end if;
  r := public.relay_join(tag || 'AAA', u[31]);
  if r->>'error' is distinct from 'no-code' then raise exception '⑦ 옛 코드는 막힌다: %', r; end if;
  r := public.relay_manage(g1, u[1], 'close', null, null, null);
  if (r->>'ok')::boolean is not true then raise exception '⑦ 닫기: %', r; end if;
  h := public.relay_home(u[2]);
  if exists (select 1 from jsonb_array_elements(h->'groups') e where e->>'id' = g1::text) then raise exception '⑦ 닫힌 모임은 첫 화면에서 빠진다'; end if;
  select count(*) into n from public.relay_claim(g1, u[2], 3);
  if n <> 0 then raise exception '⑦ 닫힌 모임은 맡기 빈 결과'; end if;

  -- ⑧ 나가기(g2 = 코드 AAF · 모임지기 u[2] · 멤버 u[1])
  r := public.relay_leave(g2, u[2]);
  if (r->>'ok')::boolean is not true or (select owner_id from public.relay_groups where id = g2) <> u[1] then raise exception '⑧ 먼저 들어온 분이 잇는다: %', r; end if;
  r := public.relay_leave(g2, u[2]);
  if r->>'error' is distinct from 'not-member' then raise exception '⑧ 이미 나간 분: %', r; end if;
  perform public.relay_leave(g2, u[1]);
  if (select closed_at from public.relay_groups where id = g2) is null then raise exception '⑧ 마지막 분이 나가면 닫힌다'; end if;
  r := public.relay_join(tag || 'AAF', u[5]);
  if r->>'error' is distinct from 'closed-group' then raise exception '⑧ 닫힌 모임: %', r; end if;

  -- ⑨ 모임지기 계정이 지워짐(owner_id → null) — 남은 분 가운데 먼저 들어온 분이 첫 화면에서 모임지기 · 관리하면 그분이 이어받는다
  r := public.relay_create(u[31], '지기 없음', bk, tag || 'AAK');
  if (r->>'ok')::boolean is not true then raise exception '⑨ 만들기: %', r; end if;
  g2 := (r->>'group_id')::uuid;
  r := public.relay_join(tag || 'AAK', u[32]);
  if (r->>'ok')::boolean is not true then raise exception '⑨ 들어가기: %', r; end if;
  delete from public.users where id = u[31];
  if (select owner_id from public.relay_groups where id = g2) is not null then raise exception '⑨ owner_id 가 비어야 한다'; end if;
  h := public.relay_home(u[32]);
  if not exists (select 1 from jsonb_array_elements(h->'groups') e where e->>'id' = g2::text and (e->>'owner')::boolean) then
    raise exception '⑨ 남은 분이 첫 화면에서 모임지기: %', h;
  end if;
  r := public.relay_manage(g2, u[32], 'rename', '새 이름', null, null);
  if (r->>'ok')::boolean is not true or (select owner_id from public.relay_groups where id = g2) is distinct from u[32] then
    raise exception '⑨ 관리하면 이어받는다: %', r;
  end if;
end $check$;
rollback;
select '통과 — relay_rules' as result;
```

- [ ] **Step 8: 개발 DB 에 넣는다** (스킬 `sql-migrate` ⑤⑥ · `new-table` ⑤ — **개발만** · 운영은 Task 13)

```bash
R=$(pwd -W)                                   # 저장소(또는 worktree) 뿌리의 윈도 경로 — -f 는 절대 경로로
DEV=~/.gocheok-backup/supa-dev                # 저장소 밖 link 폴더(tools/sql-applied.py 와 같은 곳) · 저장소의 supabase/.temp 는 쓰지 않는다
supabase --workdir $DEV db query --linked "select count(*) as n from users"
```
Expected: `n` 이 스물 남짓(200 미만) — 개발이다. 사백이 넘으면 **멈추고** 친구에게 알린다(운영을 보고 있다).

```bash
supabase --workdir $DEV db query --linked "select to_regclass('public.bible_text') as t, (select count(*) from relay_books) as books" 2>&1 | tail -3
```
Expected: 처음 넣을 때는 `t` 가 `null`(또는 `relay_books` 가 없다는 오류). ⚠️ `relay_books` 가 아직 없는데 `bible_text` 가 이미 있으면 **멈춘다** — 같은 프로젝트를 쓰는 다른 앱(찬양 · 말씀)의 표일 수 있다. `create table if not exists` 가 그 표를 조용히 쓰고, 본문 SQL 의 `delete ... where book in (...)` 이 남의 줄을 지운다. 친구에게 알리고 이름을 바꿀지 정한다.

```bash
supabase --workdir $DEV db query --linked -f "$R/supabase/relay.sql"
supabase --workdir $DEV db query --linked -f "$R/supabase/relay.sql"          # 두 번째도 오류 없이(반복 실행 안전)
supabase --workdir $DEV db query --linked -f "$R/supabase/tests/relay_rules.dev.sql"
```
Expected: 앞 둘은 오류 없이 · 셋째는 `통과 — relay_rules` 한 줄(실패면 `①`~`⑨` 꼬리표가 든 예외 — 그 단계의 SQL 을 고친 뒤 relay.sql 부터 다시). ⑨ 가 `users` 를 지우다 다른 표의 FK 로 막히면(시험 계정에 다른 기록이 생긴 경우) 그 꼬리표와 함께 보고한다 — 트랜잭션이라 지운 것은 되돌려진다.

권한을 한 번에 본다:
```bash
supabase --workdir $DEV db query --linked "select (select count(*) from pg_class c join pg_namespace s on s.oid = c.relnamespace where s.nspname = 'public' and c.relname in ('relay_books','bible_text','relay_groups','relay_members','relay_runs','relay_cells') and c.relrowsecurity) as rls_on, (select count(*) from information_schema.role_table_grants where table_schema = 'public' and table_name in ('relay_books','bible_text','relay_groups','relay_members','relay_runs','relay_cells') and grantee in ('anon','authenticated')) as open_grants, (select count(*) from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname in ('relay_home','relay_create','relay_join','relay_leave','relay_manage','relay_start_run','relay_next','relay_claim','relay_write')) as fns, (select count(*) from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname like 'relay_%' and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))) as open_fns"
```
Expected: `rls_on 6 · open_grants 0 · fns 9 · open_fns 0`

공개 키로 찔러 본다(스킬 `new-table` ⑤):
```bash
ANON=$(grep -A1 'ktpwthwqzgcqcrmsafdo.supabase.co' js/config.js | grep -o 'sb_publishable_[A-Za-z0-9_-]*')
for t in relay_groups relay_members relay_cells bible_text relay_books; do
  curl -s -o /dev/null -w "$t %{http_code}\n" "https://ktpwthwqzgcqcrmsafdo.supabase.co/rest/v1/$t?select=*&limit=1" -H "apikey: $ANON"
done
curl -s -o /dev/null -w "rpc relay_home %{http_code}\n" -X POST "https://ktpwthwqzgcqcrmsafdo.supabase.co/rest/v1/rpc/relay_home" \
  -H "apikey: $ANON" -H "Content-Type: application/json" -d '{"p_user":"00000000-0000-0000-0000-000000000000"}'
```
Expected: 표 다섯 모두 `401`(permission denied — revoke 까지 됨) · rpc 는 `401` 또는 `404`. **`200` 이 하나라도 나오면 멈추고** revoke 줄을 본다(`[]` + 200 은 「막혔다」의 증거가 아니다).

기록:
```bash
python tools/sql-applied.py record supabase/relay.sql --dev --note "릴레이 성경쓰기 표 · 함수"
```
Expected: 기록 한 줄(커밋 전이라 `+수정` ⚠ 가 붙는 것은 정상 — 추적되는 파일이라 git 이 안다). 도구가 link 폴더 어긋남으로 멈추면 다시 link 하지 말고 보고에 「기록 못 함」.

- [ ] **Step 9: preflight · 커밋**

```bash
python tools/preflight.py 2>&1 | grep -E "relay|member-merge-coverage|실패|✗" | head
git add supabase/relay.sql tests/relay-sql.test.cjs supabase/tests/relay_rules.dev.sql
P=$(mktemp) && git diff -- tools/preflight.py tests/member-merge-coverage.test.cjs > "$P" && cat "$P"   # 내 헝크(PURE_TESTS 두 줄 · KNOWN_GAPS)만인지
git apply --cached "$P"
git diff --cached --stat
git commit -m "feat(릴레이): SQL 표 여섯 · 함수 아홉 · 처음 책 일곱 — RLS·revoke · 맡기 skip locked · 쓰기는 run 먼저 잠금 · 개발 적용(문 닫힌 채)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD | tail -6
```
Expected: preflight 에 `tests/relay-sql.test.cjs — 7가지 통과` · `tests/member-merge-coverage.test.cjs — 6가지 통과`.
⚠️ 이 커밋은 표가 **개발에만** 있다 — 운영 SQL 은 Task 13. api 가 이 표를 읽기 시작하는 커밋(Task 5)보다 **운영 SQL 이 먼저**여야 한다(새 표에 새 액션 — 스킬 `sql-migrate` ⑦).

---

### Task 3: 본문 생성기 `tools/relay-bible-sql.py`

**Files:**
- Create: `tools/relay-bible-sql.py`
- Create: `tests/relay_bible_sql_test.py` (unittest · preflight 에는 넣지 않는다 — 원본 `bible/` 이 저장소 밖)
- Modify: `.gitignore` (한 줄 + 주석)
- 만들기만(커밋 금지): `supabase/relay_bible_text.sql`

**Interfaces:**
- Consumes: `bible/개정개역4/<파일>`(CP949 · 저장소 밖) · `supabase/relay.sql` 의 `relay_books` 일곱 줄(책 코드 · 줄머리 · 차례 — 시험이 맞댄다)
- Produces:
  - `BOOKS = [(code, 파일, short)]` 일곱 · `parse_book(text, short) → (verses, info)` — `verses = [(ch, vs, body)]` · `info = {"omitted": [(ch, vs)], "joined": [(ch, vs)]}` · 못 믿을 원본은 `SourceError`
  - `build_sql(books) → str` — 한 트랜잭션(일곱 책 지우고 넣기 + `relay_books.verse_count` 를 `bible_text` 셈으로)
  - 개발 DB: `bible_text` 1,279줄 · `relay_books.verse_count` = 룻 85 · 욘 48 · **막 674** · 엡 155 · 빌 104 · 약 108 · 요일 105

⚠️ **마가복음 「679줄」의 까닭(원본을 읽어 확인 · 2026-12-02):** 원본 `2-02마가복음.txt` 는 679줄인데 절은 **678**(6:6 하나가 두 줄)이다. 199째 줄이 `막6:이에 <열두 제자를 부르사 둘씩 보내시다(마 10:1, 5-15; 눅 9:1-6)> 모든 촌에 두루 다니시며 가르치시더라` — **절 번호 없이 `막6:` 뒤에 바로 글**이 온다. 개역개정은 6:6 가운데(「…이상히 여기셨더라 / 이에 모든 촌에…」)에 소제목이 끼어 원본이 줄을 둘로 나눴다. 생성기는 이런 「이어지는 줄」을 **같은 장 앞 절 본문에 붙인다** → 6:6 = 「그들이 믿지 않음을 이상히 여기셨더라 이에 모든 촌에 두루 다니시며 가르치시더라」.
⚠️ **「(없음)」 넷도 있다** — 마가복음 9:44 · 9:46 · 11:26 · 15:28 의 본문이 `(없음)`(사본에 없는 절)이다. 칠 글자가 없으므로 **넣지 않는다**(칸도 안 생긴다 · 화면은 9:43 → 9:45 로 건너뛴다). 그래서 마가복음 칸은 **674**다(설계의 「약 678」 → 674). 나머지 여섯 권은 줄 = 절(이어지는 줄 · (없음) 없음).
⚠️ 마가복음 16:9~20 은 원본 그대로 `[ … ]` 대괄호가 든다(긴 끝맺음 표시). 따라 치기에서는 `relayNorm` 이 버리므로 그대로 둔다.

- [ ] **Step 1: 실패하는 시험을 쓴다** — `tests/relay_bible_sql_test.py`

```python
"""✍️ 릴레이 성경쓰기 본문 생성기(tools/relay-bible-sql.py) — 진짜 원본 대신 문자열 표본으로 본다.

    python -m unittest tests/relay_bible_sql_test.py -v

⚠️ preflight 에는 넣지 않는다 — 맨 끝 「실제 원본」 검사는 bible/ 가 있는 이 PC 에서만 돈다(없으면 건너뛴다).
생성기 파일 이름에 대시가 있어 import 대신 importlib.util.spec_from_file_location 으로 올린다.
"""
import importlib.util
import os
import re
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_spec = importlib.util.spec_from_file_location("relay_bible_sql", os.path.join(ROOT, "tools", "relay-bible-sql.py"))
M = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(M)


class ParseBook(unittest.TestCase):
    def test_basic_crlf_and_title(self):
        v, info = M.parse_book("빌1:1 <인사> 그리스도 예수의 종 바울과\r\n빌1:2 하나님 우리 아버지와\r\n", "빌")
        self.assertEqual(v, [(1, 1, "그리스도 예수의 종 바울과"), (1, 2, "하나님 우리 아버지와")])
        self.assertEqual(info, {"omitted": [], "joined": []})

    def test_two_letter_head(self):
        v, _ = M.parse_book("요일1:1 <생명의 말씀> 태초부터 있는\n요일1:2 이 생명이 나타내신 바 된지라", "요일")
        self.assertEqual(v[0], (1, 1, "태초부터 있는"))
        self.assertEqual(len(v), 2)

    def test_title_anywhere_and_spaces(self):
        v, _ = M.parse_book("욘1:1   앞  <가운데 소제목>   뒤   \n", "욘")
        self.assertEqual(v, [(1, 1, "앞 뒤")])

    def test_continuation_line_joins_previous_verse(self):
        # 실제 원본은 6장이지만 표본은 1장으로(장은 1부터 빠짐없이 — 생성기가 본다)
        src = "".join("막1:%d 앞 절\n" % k for k in range(1, 6)) + (
            "막1:6 그들이 믿지 않음을 이상히 여기셨더라\n"
            "막1:이에 <열두 제자를 부르사 둘씩 보내시다(마 10:1, 5-15; 눅 9:1-6)> 모든 촌에 두루 다니시며 가르치시더라\n"
            "막1:7 열두 제자를 부르사\n")
        v, info = M.parse_book(src, "막")
        self.assertEqual([x[:2] for x in v], [(1, k) for k in range(1, 8)])
        self.assertEqual(v[5], (1, 6, "그들이 믿지 않음을 이상히 여기셨더라 이에 모든 촌에 두루 다니시며 가르치시더라"))
        self.assertEqual(info["joined"], [(1, 6)])

    def test_continuation_without_previous_verse_stops(self):
        with self.assertRaises(M.SourceError):
            M.parse_book("막6:이에 모든 촌에\n", "막")

    def test_continuation_from_other_chapter_stops(self):
        with self.assertRaises(M.SourceError):
            M.parse_book("막1:1 가\n막2:이에 나\n", "막")

    def test_omitted_verse_is_left_out(self):
        # 실제로는 9:44 · 표본은 1장으로(장은 1부터 빠짐없이)
        src = "".join("막1:%d 본문%d\n" % (k, k) for k in range(1, 44)) + "막1:44 (없음)\n막1:45 다음 절\n"
        v, info = M.parse_book(src, "막")
        self.assertNotIn((1, 44), [x[:2] for x in v])
        self.assertEqual(len(v), 44)
        self.assertEqual(v[-1], (1, 45, "다음 절"))
        self.assertEqual(info["omitted"], [(1, 44)])

    def test_duplicate_stops(self):
        with self.assertRaises(M.SourceError):
            M.parse_book("빌1:1 가\n빌1:1 나\n", "빌")

    def test_gap_stops(self):
        with self.assertRaises(M.SourceError):
            M.parse_book("빌1:1 가\n빌1:3 다\n", "빌")
        with self.assertRaises(M.SourceError):
            M.parse_book("빌1:1 가\n빌3:1 다\n", "빌")

    def test_bad_lines_stop(self):
        for src in ["룻1:1 다른 책\n", "빌가:1 장 번호\n", "빌1:1본문 붙음\n", "빌1:1 <닫히지 않은 소제목\n",
                    "빌1:1 닫는 > 만\n", "빌1:1 <소제목만>\n", ""]:
            with self.subTest(src=src), self.assertRaises(M.SourceError):
                M.parse_book(src, "빌")


class BuildSql(unittest.TestCase):
    def test_one_transaction_quote_and_count(self):
        s = M.build_sql([("phil", [(1, 1, "그가 'x' 라 하니")]), ("jas", [(1, 1, "가")])])
        self.assertIn("begin;", s)
        self.assertIn("commit;", s)
        self.assertLess(s.index("begin;"), s.index("delete from public.bible_text"))
        self.assertIn("delete from public.bible_text where book in ('phil', 'jas');", s)
        self.assertIn("('phil', 1, 1, '그가 ''x'' 라 하니')", s)
        self.assertRegex(s, r"update public\.relay_books b set verse_count = \(select count\(\*\) from public\.bible_text t where t\.book = b\.book\) where b\.book in \('phil', 'jas'\);")
        self.assertLess(s.index("update public.relay_books"), s.index("commit;"))

    def test_chunks(self):
        verses = [(1, k, "절%d" % k) for k in range(1, 451)]
        s = M.build_sql([("mark", verses)])
        self.assertEqual(s.count("insert into public.bible_text"), 3)   # 200 · 200 · 50
        self.assertEqual(s.count("('mark', 1, "), 450)


class Contract(unittest.TestCase):
    def test_books_match_relay_sql(self):
        sql = open(os.path.join(ROOT, "supabase", "relay.sql"), encoding="utf-8").read()
        rows = re.findall(r"\('([a-z0-9]+)', '([^']+)', '([^']+)', 0, (\d+), true\)", sql)
        self.assertEqual([(c, s, int(o)) for c, _, s, o in rows],
                         [(c, s, k + 1) for k, (c, _, s) in enumerate(M.BOOKS)],
                         "생성기 BOOKS 와 relay.sql 의 relay_books 일곱 줄(코드 · 줄머리 · 차례)이 다르다")

    def test_output_is_gitignored(self):
        lines = [x.strip() for x in open(os.path.join(ROOT, ".gitignore"), encoding="utf-8")]
        self.assertIn("supabase/relay_bible_text.sql", lines, "만든 본문 SQL 이 커밋될 수 있다(공개 저장소)")


@unittest.skipUnless(os.path.isdir(M.SRC_DIR), "bible/개정개역4 가 없다(저장소 밖 · 이 PC 에만)")
class RealSource(unittest.TestCase):
    """실제 원본(읽기만) — 책마다 절 수 · 마가복음의 이어지는 줄 · (없음) 넷"""
    EXPECT = {"ruth": 85, "jonah": 48, "mark": 674, "eph": 155, "phil": 104, "jas": 108, "1john": 105}

    def test_counts(self):
        for code, fn, short in M.BOOKS:
            with open(os.path.join(M.SRC_DIR, fn), "rb") as f:
                v, info = M.parse_book(f.read().decode("cp949"), short)
            with self.subTest(book=code):
                self.assertEqual(len(v), self.EXPECT[code])
                self.assertFalse(any("<" in b or ">" in b for _, _, b in v), "소제목이 남았다")
                if code == "mark":
                    self.assertEqual(info["joined"], [(6, 6)])
                    self.assertEqual(info["omitted"], [(9, 44), (9, 46), (11, 26), (15, 28)])
                else:
                    self.assertEqual(info, {"omitted": [], "joined": []})


if __name__ == "__main__":
    unittest.main()
```

- [ ] **Step 2: 실패를 확인한다**

Run: `python -m unittest tests/relay_bible_sql_test.py`
Expected: ERROR — `FileNotFoundError: … tools/relay-bible-sql.py`

- [ ] **Step 3: 생성기를 쓴다** — `tools/relay-bible-sql.py` (새 파일 · 이 내용 그대로)

```python
#!/usr/bin/env python3
"""✍️ 릴레이 성경쓰기 — 개역개정 본문 SQL 만들기(2026-12-02)

    python tools/relay-bible-sql.py                     # bible/개정개역4 → supabase/relay_bible_text.sql
    python tools/relay-bible-sql.py --src <폴더> --out <파일>

원본: bible/개정개역4/<번호><책>.txt (CP949 · 저장소 밖 — bible/ 는 .gitignore). 줄 꼴:
    빌1:1 <소제목> 본문…        요일1:1 <생명의 말씀> 본문…        욘1:1 본문…
- 줄머리는 책 short(relay.sql 의 relay_books.short)와 같아야 한다. 아니면 멈춘다.
- <…> 소제목은 줄 어디에 있든 뺀다(따라 치기에 섞이면 안 된다). 빈칸은 하나로 모은다.
- 「이어지는 줄」 — 장 뒤에 절 번호가 없는 줄(막6:이에 <소제목> 모든 촌에…)은 같은 장 앞 절의 뒷부분이다.
  절 가운데 소제목이 끼어 원본이 줄을 둘로 나눈 것이라 앞 절 본문에 붙인다(마가복음 6:6 — 줄은 679 · 절은 678 의 까닭).
- 「(없음)」 절(사본에 없는 절 — 마가복음 9:44 · 9:46 · 11:26 · 15:28)은 넣지 않는다 — 칠 글자가 없다. 칸도 생기지 않는다.
- (장, 절) 겹침 · 빠진 절 · 못 읽는 줄 · 닫히지 않은 소제목 · 빈 본문은 멈춘다(조용히 건너뛰지 않는다).
만든 SQL 은 한 트랜잭션: 일곱 책의 bible_text 를 지우고 넣은 뒤 relay_books.verse_count 를 bible_text 셈으로 맞춘다.
⚠️ 만든 SQL 은 커밋하지 않는다(.gitignore — 저장소가 공개다 · 네비게이토 NIV 데이터와 같은 방식).
⚠️ supabase/relay.sql 다음에 돌린다(relay_books 가 있어야 한다 — 없으면 FK 오류로 통째로 되돌려진다).
"""
import argparse
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DIR = os.path.join(ROOT, "bible", "개정개역4")
OUT = os.path.join(ROOT, "supabase", "relay_bible_text.sql")

# 책 코드 · 원본 파일 · 줄머리 — supabase/relay.sql 의 relay_books 일곱 줄과 같아야 한다(tests/relay_bible_sql_test.py 가 맞댄다)
BOOKS = [
    ("ruth", "1-08룻기.txt", "룻"),
    ("jonah", "1-32요나.txt", "욘"),
    ("mark", "2-02마가복음.txt", "막"),
    ("eph", "2-10에베소서.txt", "엡"),
    ("phil", "2-11빌립보서.txt", "빌"),
    ("jas", "2-20야고보서.txt", "약"),
    ("1john", "2-23요한일서.txt", "요일"),
]
OMITTED = "(없음)"
DIGITS = "0123456789"
CHUNK = 200   # insert 한 문에 넣는 줄 수


class SourceError(Exception):
    """원본을 믿을 수 없을 때 — 생성기는 멈춘다."""


def strip_titles(s):
    """<…> 소제목을 어디에 있든 빼고 빈칸을 하나로 모은다. 짝이 안 맞는 < > 는 멈춤."""
    out = []
    depth = 0
    for ch in s:
        if ch == "<":
            if depth:
                raise SourceError("소제목 안에 또 < 가 있다")
            depth = 1
        elif ch == ">":
            if not depth:
                raise SourceError("여는 < 없이 > 가 있다")
            depth = 0
        elif not depth:
            out.append(ch)
    if depth:
        raise SourceError("소제목 < 가 닫히지 않았다")
    return " ".join("".join(out).split())


def parse_book(text, short):
    """원본 한 권의 글 → (verses, info)
    verses = [(장, 절, 본문)] 장 · 절 차례 · (없음) 절은 뺐다
    info = {"omitted": [(장, 절)], "joined": [(장, 절)]} — 뺀 절 · 이어지는 줄을 붙인 절
    """
    rows = []       # [장, 절, 본문] — (없음) 도 일단 담는다(빠진 절 검사에 쓴다)
    seen = set()
    joined = []
    for no, raw in enumerate(text.lstrip("﻿").splitlines(), 1):
        line = raw.strip()
        if not line:
            continue
        if not line.startswith(short):
            raise SourceError("%d줄: 줄머리가 「%s」가 아니다 — %r" % (no, short, line[:30]))
        rest = line[len(short):]
        colon = rest.find(":")
        ch_s = rest[:colon] if colon > 0 else ""
        if not ch_s or any(c not in DIGITS for c in ch_s):
            raise SourceError("%d줄: 장 번호를 못 읽었다 — %r" % (no, line[:30]))
        ch = int(ch_s)
        after = rest[colon + 1:]
        i = 0
        while i < len(after) and after[i] in DIGITS:
            i += 1
        if i == 0:
            # 이어지는 줄 — 같은 장 앞 절의 뒷부분(절 가운데 소제목)
            if not rows or rows[-1][0] != ch:
                raise SourceError("%d줄: 절 번호가 없는데 이을 앞 절(같은 장)이 없다 — %r" % (no, line[:30]))
            more = strip_titles(after)
            if not more:
                raise SourceError("%d줄: 이어지는 줄에 본문이 없다" % no)
            rows[-1][2] = (rows[-1][2] + " " + more).strip()
            joined.append((rows[-1][0], rows[-1][1]))
            continue
        vs = int(after[:i])
        if i >= len(after) or after[i] != " ":
            raise SourceError("%d줄: 절 번호 뒤에 빈칸이 없다 — %r" % (no, line[:30]))
        if (ch, vs) in seen:
            raise SourceError("%d줄: %d:%d 가 두 번 나온다" % (no, ch, vs))
        seen.add((ch, vs))
        rows.append([ch, vs, strip_titles(after[i + 1:])])
    if not rows:
        raise SourceError("절이 하나도 없다")
    # 장은 1부터 빠짐없이 · 장마다 절은 1부터 빠짐없이(차례대로 나왔는지도)
    if [r[:2] for r in rows] != sorted(r[:2] for r in rows):
        raise SourceError("장 · 절 차례가 뒤섞였다")
    chapters = sorted(set(r[0] for r in rows))
    if chapters != list(range(1, len(chapters) + 1)):
        raise SourceError("빠진 장이 있다 — %s" % chapters)
    for c in chapters:
        vss = [r[1] for r in rows if r[0] == c]
        if vss != list(range(1, len(vss) + 1)):
            raise SourceError("%d장에 빠진 절이 있다" % c)
    omitted = [(r[0], r[1]) for r in rows if r[2] == OMITTED]
    verses = []
    for ch, vs, body in rows:
        if body == OMITTED:
            continue
        if not body:
            raise SourceError("%d:%d 본문이 비었다" % (ch, vs))
        verses.append((ch, vs, body))
    return verses, {"omitted": omitted, "joined": joined}


def sql_quote(s):
    return "'" + s.replace("'", "''") + "'"


def build_sql(books):
    """books = [(책 코드, verses)] → SQL 글 하나(한 트랜잭션)"""
    codes = ", ".join(sql_quote(code) for code, _ in books)
    out = [
        "-- ✍️ 릴레이 성경쓰기 본문 — tools/relay-bible-sql.py 가 만든 파일(손으로 고치지 말 것)",
        "-- ⚠️ 커밋하지 않는다(.gitignore — 저장소가 공개다 · 개역개정 본문).",
        "-- 차례: supabase/relay.sql 다음 · 개발 먼저 → 운영. 다시 돌려도 된다(지우고 다시 넣는다 · verse_count 를 본문 셈으로 맞춘다).",
        "-- ⚠️ 이미 시작한 책(relay_cells)이 있는데 원본에서 절이 빠지면 그 칸은 본문을 못 찾는다 — 절 수가 바뀌는 판은 진행 중인 run 을 먼저 볼 것.",
        "begin;",
        "delete from public.bible_text where book in (%s);" % codes,
    ]
    for code, verses in books:
        for k in range(0, len(verses), CHUNK):
            rows = ",\n".join("  (%s, %d, %d, %s)" % (sql_quote(code), ch, vs, sql_quote(body))
                              for ch, vs, body in verses[k:k + CHUNK])
            out.append("insert into public.bible_text(book, ch, vs, body) values\n" + rows + ";")
    out.append("update public.relay_books b set verse_count = (select count(*) from public.bible_text t where t.book = b.book)"
               " where b.book in (%s);" % codes)
    out.append("commit;")
    out.append("select book, title, verse_count from public.relay_books where book in (%s) order by sort_order;" % codes)
    return "\n".join(out) + "\n"


def main(argv=None):
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description="릴레이 성경쓰기 본문 SQL 만들기(개역개정 · CP949 원본)")
    ap.add_argument("--src", default=SRC_DIR, help="원본 폴더(기본 bible/개정개역4)")
    ap.add_argument("--out", default=OUT, help="만들 SQL(기본 supabase/relay_bible_text.sql — 커밋 금지)")
    a = ap.parse_args(argv)
    books = []
    for code, fn, short in BOOKS:
        path = os.path.join(a.src, fn)
        if not os.path.exists(path):
            sys.exit("멈춤 — 원본이 없다: %s (bible/ 는 저장소 밖 · 이 PC 에만 있다)" % path)
        with open(path, "rb") as f:
            try:
                text = f.read().decode("cp949")
            except UnicodeDecodeError as e:
                sys.exit("멈춤 — %s: CP949 로 못 읽었다(%s)" % (fn, e))
        try:
            verses, info = parse_book(text, short)
        except SourceError as e:
            sys.exit("멈춤 — %s: %s" % (fn, e))
        books.append((code, verses))
        note = []
        if info["omitted"]:
            note.append("(없음) %d절 뺌: %s" % (len(info["omitted"]), " ".join("%d:%d" % x for x in info["omitted"])))
        if info["joined"]:
            note.append("이어지는 줄 붙임: %s" % " ".join("%d:%d" % x for x in info["joined"]))
        print("%-6s %-10s %4d절%s" % (code, fn, len(verses), ("  · " + " · ".join(note)) if note else ""))
    with open(a.out, "w", encoding="utf-8", newline="\n") as f:
        f.write(build_sql(books))
    print("→ %s (%d절 · 커밋하지 말 것)" % (a.out, sum(len(v) for _, v in books)))


if __name__ == "__main__":
    main()
```

- [ ] **Step 4: `.gitignore` 에 한 줄** — 파일 **맨 끝**(지금 끝 줄 `자료/navi/navi_help_data.sql` 아래)에 붙인다.

```gitignore
# ✍️ 릴레이 성경쓰기 본문 SQL(2026-12-02) — 개역개정 본문이 통째로 든다(공개 저장소) · 만드는 코드는 tools/relay-bible-sql.py
supabase/relay_bible_text.sql
```

- [ ] **Step 5: 통과를 확인한다**

Run: `python -m unittest tests/relay_bible_sql_test.py -v 2>&1 | tail -3`
Expected: `Ran 15 tests` · `OK` — 이 PC 에는 `bible/개정개역4` 가 있어 `RealSource.test_counts` 도 돈다(건너뜀 0). 다른 PC 면 `OK (skipped=1)`.

- [ ] **Step 6: 본문 SQL 을 만든다** (커밋하지 않는다)

Run:
```bash
python tools/relay-bible-sql.py
git check-ignore -v supabase/relay_bible_text.sql
git status --short supabase/
```
Expected:
```
ruth   1-08룻기.txt   85절
jonah  1-32요나.txt   48절
mark   2-02마가복음.txt  674절  · (없음) 4절 뺌: 9:44 9:46 11:26 15:28 · 이어지는 줄 붙임: 6:6
eph    2-10에베소서.txt  155절
phil   2-11빌립보서.txt  104절
jas    2-20야고보서.txt  108절
1john  2-23요한일서.txt  105절
→ …supabase/relay_bible_text.sql (1279절 · 커밋하지 말 것)
.gitignore:NNN:supabase/relay_bible_text.sql	supabase/relay_bible_text.sql
```
`git status` 에 `relay_bible_text.sql` 이 **안 보여야** 한다(보이면 Step 4 를 다시).

- [ ] **Step 7: 개발 DB 에 넣고 책마다 센다** (Task 2 Step 8 과 같은 link 폴더 — 셸은 변수를 잇지 않으니 블록 첫 줄에서 다시 정한다)

```bash
R=$(pwd -W); DEV=~/.gocheok-backup/supa-dev
supabase --workdir $DEV db query --linked "select count(*) as n from users"          # 200 미만 = 개발
supabase --workdir $DEV db query --linked -f "$R/supabase/relay_bible_text.sql"
supabase --workdir $DEV db query --linked -f "$R/supabase/relay_bible_text.sql"      # 두 번째도 같은 결과(지우고 다시 넣는다)
supabase --workdir $DEV db query --linked "select b.book, b.verse_count, (select count(*) from bible_text t where t.book = b.book) as rows, (select count(*) from bible_text t where t.book = b.book and (t.body like '%<%' or t.body like '%>%' or t.body = '(없음)')) as bad from relay_books b order by b.sort_order"
supabase --workdir $DEV db query --linked "select length(body) > 40 as joined, body like '%이에 모든 촌에%' as has_tail from bible_text where book = 'mark' and ch = 6 and vs = 6"
```
Expected: 앞 파일의 끝 SELECT 는 일곱 줄(verse_count 85 · 48 · 674 · 155 · 104 · 108 · 105). 책마다 `verse_count = rows` · `bad 0`. 마지막은 `joined true · has_tail true`.

기록(본문 SQL 은 .gitignore 에 든 파일이라 git 이 몰라 `+수정` 이 **안 붙는다** — 정상):
```bash
python tools/sql-applied.py record supabase/relay_bible_text.sql --dev --note "릴레이 본문 일곱 권 · 커밋 안 함"
```

- [ ] **Step 8: 커밋** (생성기 · 시험 · .gitignore 만 — 만든 SQL 은 빼고)

```bash
git add tools/relay-bible-sql.py tests/relay_bible_sql_test.py
P=$(mktemp) && git diff -- .gitignore > "$P" && cat "$P"   # 내 두 줄만인지
git apply --cached "$P"
git diff --cached --stat     # 세 파일 · relay_bible_text.sql 이 없어야 한다
git commit -m "feat(릴레이): 본문 SQL 생성기 — 개역개정 일곱 권 · 소제목 뺌 · 막 6:6 이어지는 줄 붙임 · (없음) 넷 뺌 · 만든 SQL 은 .gitignore

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD | tail -5
```

---

### Task 4: 계정 합치기 — `member_merge.sql` 에 릴레이

**Files:**
- Modify: `supabase/member_merge.sql` (머리 두 줄 · 쓰기 연결 트리거 · 기록 수 · 두 허용 목록 · 합치기 본체 블록 — 아홉 군데)
- Modify: `tests/member-merge-coverage.test.cjs` (릴레이 검사 하나 · Task 2 의 `KNOWN_GAPS` 지우기)
- Modify: `tests/member-merge.test.cjs` (PGlite 에 `relay.sql` 을 올리고 합쳐 보는 시험 하나)
- Create: `supabase/tests/member_merge_relay.dev.sql`
- Modify: `docs/member-profile-admin.md` (합치기 기준표 한 줄)

**Interfaces:**
- Consumes: Task 2 의 표 · `relay_create` · `relay_join` · `relay_leave` · `relay_manage` · `relay_claim` · `relay_write` · `relay_home` · 기존 `admin_merge_members(p_source_id, p_target_id, p_source_key, p_target_key, p_reason)` · `member_merge_counts(p_id)` · `redirect_merged_member_write()`
- Produces:
  - 같은 모임에 두 계정 줄이 있으면 **남는 쪽(t) 줄 하나**: `joined_at` 이른 것 · 하나라도 활동 중이면 `left_at null` · `kicked_at` 은 둘 다 있을 때만 · `mid` 는 t 것
  - `relay_groups.owner_id` · `relay_cells.claimed_by` · `relay_cells.written_by` → t
  - `member_merge_counts` 에 `relay_members` · `relay_groups`(모임지기) · `relay_cells`(맡거나 쓴 칸)
  - 쓰기 연결 트리거: `relay_members`(user_id) · `relay_groups`(owner_id) · ⚠️ **`relay_cells` 에는 달지 않는다**(아래)

⚠️ **`relay_cells` 에 쓰기 연결 트리거를 달지 않는 까닭** — 사용자 칸이 둘이라 `redirect_merged_member_write('claimed_by','written_by')` 가 되는데, 그 함수는 인자가 둘이면 「옮긴 결과 두 칸이 같은 사람이면 줄을 버린다(`return null`)」(가리기 · 응원용 규칙). 맡은 분이 쓰면 `claimed_by = written_by` 가 정상이라, 합친 뒤 옛 번호로 온 쓰기가 **말없이 사라진다**. 칸은 `relay_claim` · `relay_write` 만 쓰고 api 입구가 `user_id` 를 남는 번호로 바꾸므로, 합치는 그 순간의 옛 번호 쓰기는 `taken` 으로 끝난다(다시 맡으면 된다).
⚠️ `member_merge.sql` 을 개발에 돌리기 전에 **origin/main 의 것과 내 헝크만 다른지** 본다(옛 사본은 교육 · 봉사 당번을 모른다 — 그 파일 머리).

- [ ] **Step 1: 글자 검사에 릴레이를 더한다(실패하는 시험)** — `tests/member-merge-coverage.test.cjs` 맨 끝

`tests/member-merge-coverage.test.cjs` — 기록 합치기 글자 검사 — 릴레이. 찾을 글자:
```js
  for (const f of ['member_merge_counts(uuid)', 'admin_preview_member_merge(uuid,text,text)', 'admin_merge_members(uuid,uuid,text,text,text)'])
    assert.ok(merge.includes('revoke all on function public.' + f + ' from public,anon,authenticated'), f + ' 의 revoke 줄');
});
```
바꿀 글자:
```js
  for (const f of ['member_merge_counts(uuid)', 'admin_preview_member_merge(uuid,text,text)', 'admin_merge_members(uuid,uuid,text,text,text)'])
    assert.ok(merge.includes('revoke all on function public.' + f + ' from public,anon,authenticated'), f + ' 의 revoke 줄');
});

test('2026-12-02 릴레이 성경쓰기 — 같은 모임 두 줄 · 모임지기 · 맡은 칸 · 쓴 칸 · 허용 목록 · 기록 수 · 트리거', () => {
  for (const t of ['relay_groups', 'relay_members', 'relay_cells']) {
    assert.ok(tables[t], t + ' 를 supabase/*.sql 에서 못 찾았다(relay.sql)');
    assert.ok(mentioned(t), t + ' 를 합치기 본체가 옮겨야 한다');
    assert.ok(fkAllowed.has(t), t + ' 가 FK 허용 목록에 있어야 한다');
    assert.match(body, new RegExp("if to_regclass\\('public\\." + t + "'\\) is not null then"), t + ' 는 표가 있을 때만(없는 DB 에서 건너뛴다)');
  }
  assert.ok(userIdAllowed.has('relay_members'), 'relay_members 가 user_id 허용 목록에 있어야 한다');
  const at = body.indexOf("if to_regclass('public.relay_members')");
  const blk = body.slice(at, body.indexOf('end if;', at));
  assert.match(blk, /joined_at = least\(a\.joined_at, b\.joined_at\)/, '들어온 날은 이른 것');
  assert.match(blk, /left_at\s+= case when a\.left_at is null or b\.left_at is null then null/, '한쪽이라도 활동 중이면 활동 중');
  assert.match(blk, /kicked_at = case when a\.kicked_at is not null and b\.kicked_at is not null then/, '내보냄은 둘 다일 때만');
  const fix = blk.indexOf('update public.relay_members b set');
  const del = blk.indexOf('delete from public.relay_members a using public.relay_members b');
  const mov = blk.indexOf('update public.relay_members set user_id=t.id where user_id=s.id;');
  assert.ok(fix >= 0 && del > fix && mov > del, '남는 줄 고치기 → 원본 겹친 줄 지우기 → 나머지 옮기기(거꾸로면 PK 23505 로 멈춘다)');
  assert.match(body, /update public\.relay_groups set owner_id=t\.id where owner_id=s\.id;/, '모임지기');
  assert.match(body, /update public\.relay_cells set claimed_by=t\.id where claimed_by=s\.id;/, '맡은 칸');
  assert.match(body, /update public\.relay_cells set written_by=t\.id where written_by=s\.id;/, '쓴 칸');
  const counts = merge.slice(merge.indexOf('function public.member_merge_counts'), merge.indexOf('function public.admin_preview_member_merge'));
  assert.match(counts, /'relay_members'/, '기록 수 — 멤버');
  assert.match(counts, /from public\.relay_groups where owner_id=p_id/, '기록 수 — 모임지기');
  assert.match(counts, /from public\.relay_cells where claimed_by=p_id or written_by=p_id/, '기록 수 — 칸');
  const trig = merge.slice(merge.indexOf('create or replace function public.redirect_merged_member_write'), merge.indexOf('create or replace function public.member_merge_counts'));
  assert.match(trig, /'relay_members'[^;]*?\] loop[\s\S]*?redirect_merged_member_write\(''user_id''\)/, '쓰기 연결 트리거 — relay_members(user_id)');
  assert.match(trig, /create trigger redirect_merged_member_write before insert or update on public\.relay_groups\s+for each row execute function public\.redirect_merged_member_write\('owner_id'\);/, '쓰기 연결 트리거 — relay_groups(owner_id)');
  assert.doesNotMatch(trig, /relay_cells/, 'relay_cells 에는 트리거를 달지 않는다 — 두 칸 트리거가 맡은 분의 쓰기를 「두 사람 사이 줄」로 보고 버린다');
});
```

- [ ] **Step 2: PGlite 합치기 시험을 더한다(실패하는 시험)** — `tests/member-merge.test.cjs` 두 군데

`tests/member-merge.test.cjs` — PGlite 시험 — relay.sql 을 올린다. 찾을 글자:
```js
 for(const f of ['users_consents','board_blocks','board_reports','sermon_answer_reports','ios_push_tokens','push_evening'])await db.exec(read(`supabase/${f}.sql`));
```
바꿀 글자:
```js
 // 2026-12-02 릴레이 성경쓰기 — 실제 파일(모임 · 멤버 · 칸 · 함수 아홉). 합치기 SQL 보다 먼저(쓰기 연결 트리거가 relay_members · relay_groups 에 붙는다).
 for(const f of ['users_consents','board_blocks','board_reports','sermon_answer_reports','ios_push_tokens','push_evening','relay'])await db.exec(read(`supabase/${f}.sql`));
```

`tests/member-merge.test.cjs` — PGlite 시험 — 릴레이 합치기. 찾을 글자:
```js
test('duplicate complex applications and unknown foreign keys block with no partial changes',async()=>{
```
바꿀 글자:
```js
test('relay: same-group rows collapse into the surviving account; owner, claims and written cells follow (2026-12-02)',async()=>{
 const s=await login(profile('릴레이이전')),t=await login(profile('릴레이현재')),o=await login(profile('릴레이모임지기'));
 await query("insert into bible_text(book,ch,vs,body) values('ruth',1,1,'첫 절'),('ruth',1,2,'둘째 절'),('ruth',1,3,'셋째 절'),('ruth',1,4,'넷째 절') on conflict do nothing");
 const make=async(u,code)=>(await query("select relay_create($1,'합치기 모임','ruth',$2) r",[u.id,code]))[0].r.group_id;
 const join=async(code,u)=>(await query('select relay_join($1,$2) r',[code,u.id]))[0].r;
 const mid=async(g,u)=>(await query('select mid from relay_members where group_id=$1 and user_id=$2',[g,u.id]))[0].mid;
 // g1 — s 가 만들고(먼저 들어옴 · 모임지기) t 는 나중에 들어왔다 나갔다 · s 가 세 칸을 맡고 한 칸을 썼다
 const g1=await make(s,'MRGRLYAA');
 await query("update relay_members set joined_at=now()-interval '2 days' where group_id=$1 and user_id=$2",[g1,s.id]);
 assert.equal((await join('MRGRLYAA',t)).ok,true);
 const tMid=await mid(g1,t);
 await query('select relay_leave($1,$2)',[g1,t.id]);
 const claimed=await query('select idx from relay_claim($1,$2,3) order by idx',[g1,s.id]);
 assert.deepEqual(claimed.map(r=>r.idx),[1,2,3]);
 const run1=(await query('select id from relay_runs where group_id=$1',[g1]))[0].id;
 assert.equal((await query('select relay_write($1,$2,1,$3) r',[g1,run1,s.id]))[0].r.ok,true);
 const sJoined=(await query('select joined_at from relay_members where group_id=$1 and user_id=$2',[g1,s.id]))[0].joined_at;
 // g2 — o 의 모임 · 두 계정 다 내보내졌다 · g3 — o 의 모임 · s 만
 const g2=await make(o,'MRGRLYAB'),g3=await make(o,'MRGRLYAC');
 await join('MRGRLYAB',s);await join('MRGRLYAB',t);await join('MRGRLYAC',s);
 for(const u of [s,t])await query("select relay_manage($1,$2,'kick',null,$3,null)",[g2,o.id,await mid(g2,u)]);
 const r=await merge(s,t);
 assert.equal(r.ok,true,JSON.stringify(r));
 assert.equal(r.before_counts.source.relay_members,3);
 assert.equal(r.before_counts.source.relay_groups,1);
 assert.equal(r.before_counts.source.relay_cells,3);
 assert.equal(r.after_counts.relay_members,3);
 assert.equal(r.after_counts.relay_groups,1);
 assert.equal(r.after_counts.relay_cells,3);
 const rows=async g=>await query('select user_id,mid,joined_at,left_at,kicked_at from relay_members where group_id=$1 and user_id in($2,$3)',[g,s.id,t.id]);
 const [a]=await rows(g1);
 assert.equal((await rows(g1)).length,1,'같은 모임의 두 줄은 한 줄로');
 assert.equal(a.user_id,t.id);
 assert.equal(Number(a.mid),Number(tMid),'멤버 번호는 남는 쪽 것');
 assert.equal(a.joined_at.getTime(),sJoined.getTime(),'들어온 날은 이른 것');
 assert.equal(a.left_at,null,'한쪽이라도 활동 중이면 활동 중');
 assert.equal(a.kicked_at,null);
 const [b]=await rows(g2);
 assert.ok(b.kicked_at&&b.left_at,'둘 다 내보내졌으면 내보낸 채');
 const [c]=await rows(g3);
 assert.equal(c.user_id,t.id);
 assert.equal(c.left_at,null);
 assert.equal((await query('select owner_id from relay_groups where id=$1',[g1]))[0].owner_id,t.id,'모임지기');
 const cells=await query('select idx,claimed_by,written_by from relay_cells where run_id=$1 order by idx',[run1]);
 assert.equal(cells[0].written_by,t.id,'쓴 칸');
 assert.deepEqual([cells[1].claimed_by,cells[2].claimed_by],[t.id,t.id],'맡은 칸');
 assert.equal((await query('select count(*)::int n from relay_cells where claimed_by=$1 or written_by=$1',[s.id]))[0].n,0);
 // 합친 뒤 첫 화면 — g1(모임지기) · g3 · 계정 번호는 실리지 않는다
 const home=(await query('select relay_home($1) h',[t.id]))[0].h;
 assert.deepEqual(home.groups.map(x=>x.id).sort(),[g1,g3].sort());
 assert.equal(home.groups.find(x=>x.id===g1).owner,true);
 for(const id of [s.id,t.id,o.id])assert.ok(!JSON.stringify(home).includes(id),'relay_home 에 계정 번호');
});

test('duplicate complex applications and unknown foreign keys block with no partial changes',async()=>{
```

- [ ] **Step 3: 실패를 확인한다**

```bash
node --test tests/member-merge-coverage.test.cjs 2>&1 | grep -E "^not ok|^# (pass|fail)"
T="$HOME/.relay-pglite" && mkdir -p "$T" && npm install --prefix "$T" --no-package-lock --silent @electric-sql/pglite@0.3.14 typescript@5.9.3 jsdom@26.1.0
T="$HOME/.relay-pglite"; NODE_PATH="$T/node_modules" node --test tests/member-merge.test.cjs 2>&1 | grep -E "^not ok|^# (pass|fail)"
```
Expected: 글자 검사 `not ok 7 - 2026-12-02 릴레이 성경쓰기 …` (`# fail 1`) · PGlite `not ok … relay: same-group rows collapse …`(합치기가 `merge-unsupported-records` 로 멈춘다). ⚠️ PGlite 쪽은 **이 일과 무관한 기존 실패 둘**이 함께 나온다 — `public roles cannot merge…`(index.ts 를 typescript 로 풀다 떨어짐) · `UI conflict offers preview…`(걷은 `admin-members.html` ENOENT) — 그래서 `# fail 3`. 그 둘은 고치지 않는다.

- [ ] **Step 4: `supabase/member_merge.sql` 을 고친다** — 아홉 군데(찾을 글자는 파일에 **한 번씩만** 있다)

`supabase/member_merge.sql` — 머리 ① 실행 순서. 찾을 글자:
```sql
--      edu.sql (2026-10-05 · 교육신청) · duty.sql (2026-10-06 · 봉사 당번).
```
바꿀 글자:
```sql
--      edu.sql (2026-10-05 · 교육신청) · duty.sql (2026-10-06 · 봉사 당번) · relay.sql (2026-12-02 · 릴레이 성경쓰기).
```

`supabase/member_merge.sql` — 머리 ② 개발 점검 목록. 찾을 글자:
```sql
--      supabase/tests/member_merge_duty.dev.sql              (봉사 당번 · 같은 자리의 두 줄은 한 줄로 · 앞날의 겹치는 자리는 멈춤 — 2026-10-06)
```
바꿀 글자:
```sql
--      supabase/tests/member_merge_duty.dev.sql              (봉사 당번 · 같은 자리의 두 줄은 한 줄로 · 앞날의 겹치는 자리는 멈춤 — 2026-10-06)
--      supabase/tests/member_merge_relay.dev.sql             (릴레이 성경쓰기 · 같은 모임의 두 줄은 한 줄로 · 모임지기 · 맡은 칸 · 쓴 칸 — 2026-12-02)
```

`supabase/member_merge.sql` — 쓰기 연결 트리거 — user_id 표. 찾을 글자:
```sql
    'life_devices','life_pins','life_reset_requests','life_contacts'] loop
```
바꿀 글자:
```sql
    'life_devices','life_pins','life_reset_requests','life_contacts','relay_members'] loop
```

`supabase/member_merge.sql` — 쓰기 연결 트리거 — 모임지기 칸. 찾을 글자:
```sql
      execute format('create trigger redirect_merged_member_write before insert or update on public.%I for each row execute function public.redirect_merged_member_write(''reporter_id'')', t);
    end if;
  end loop;
end $$;
```
바꿀 글자:
```sql
      execute format('create trigger redirect_merged_member_write before insert or update on public.%I for each row execute function public.redirect_merged_member_write(''reporter_id'')', t);
    end if;
  end loop;
  -- ✍️ 릴레이 성경쓰기(2026-12-02) — 모임지기 칸(owner_id). 멤버 줄(relay_members)은 위 user_id 목록에 있다.
  --   ⚠️ 절 칸(relay_cells)에는 달지 않는다 — 사용자 칸이 둘(claimed_by · written_by)이라 두 칸 트리거의
  --   「옮긴 결과 두 칸이 같은 사람이면 줄을 버린다」(tg_nargs = 2 → return null)에 걸려, 맡은 분이 쓰는 평범한 쓰기가 말없이 사라진다.
  --   칸은 relay_claim · relay_write 만 쓰고, 둘 다 api 입구(Deno.serve)가 남는 번호로 바꾼 p_user 로 「맡은 사람 = p_user」를 견주므로
  --   합치는 순간 옛 번호로 온 쓰기는 taken 으로 끝난다(고아 줄이 생기지 않는다 — 다시 맡으면 된다).
  if to_regclass('public.relay_groups') is not null then
    drop trigger if exists redirect_merged_member_write on public.relay_groups;
    create trigger redirect_merged_member_write before insert or update on public.relay_groups
      for each row execute function public.redirect_merged_member_write('owner_id');
  end if;
end $$;
```

`supabase/member_merge.sql` — 기록 수 — user_id 표. 찾을 글자:
```sql
    'life_pins','life_devices','life_reset_requests','life_contacts'] loop
```
바꿀 글자:
```sql
    'life_pins','life_devices','life_reset_requests','life_contacts','relay_members'] loop
```

`supabase/member_merge.sql` — 기록 수 — 모임지기 · 칸. 찾을 글자:
```sql
    result := result || jsonb_build_object('sermon_answer_reports',n);
  end if;
  return result;
```
바꿀 글자:
```sql
    result := result || jsonb_build_object('sermon_answer_reports',n);
  end if;
  -- ✍️ 릴레이(2026-12-02) — 모임지기인 모임 · 맡거나 쓴 칸(멤버 줄은 위 user_id 목록)
  if to_regclass('public.relay_groups') is not null then
    select count(*) into n from public.relay_groups where owner_id=p_id;
    result := result || jsonb_build_object('relay_groups',n);
  end if;
  if to_regclass('public.relay_cells') is not null then
    select count(*) into n from public.relay_cells where claimed_by=p_id or written_by=p_id;
    result := result || jsonb_build_object('relay_cells',n);
  end if;
  return result;
```

`supabase/member_merge.sql` — FK 허용 목록. 찾을 글자:
```sql
      'ios_push_tokens','ministry_history_requests','edu_enrollments','duty_signups') then
```
바꿀 글자:
```sql
      'ios_push_tokens','ministry_history_requests','edu_enrollments','duty_signups',
      'relay_groups','relay_members','relay_cells') then
```

`supabase/member_merge.sql` — user_id 허용 목록. 찾을 글자:
```sql
        'life_pins','life_devices','life_reset_requests','life_contacts')
  loop
```
바꿀 글자:
```sql
        'life_pins','life_devices','life_reset_requests','life_contacts','relay_members')
  loop
```

`supabase/member_merge.sql` — 합치기 본체 — 릴레이 블록. 찾을 글자:
```sql
    update public.duty_signups set user_id=t.id where user_id=s.id;
  end if;
```
바꿀 글자:
```sql
    update public.duty_signups set user_id=t.id where user_id=s.id;
  end if;
  -- ✍️ 릴레이 성경쓰기(2026-12-02) — 멤버 줄은 **모임·사람에 한 줄**(PK(group_id, user_id))이라 두 계정이 같은 모임에 줄을 가지면
  --   남는 쪽(t) 줄 하나만 남긴다: 들어온 날은 이른 것(멤버 차례 · 모임지기 잇기 차례) · 둘 중 하나라도 활동 중이면 활동 중(left_at null) ·
  --   내보냄(kicked_at)은 **둘 다** 내보내졌을 때만(한쪽 계정으로는 아직 그 모임에 있었다). 멤버 번호(mid)는 남는 쪽 것.
  --   차례: 남는 줄 고치기 → 원본 겹친 줄 지우기 → 나머지 옮기기(거꾸로면 옮기는 순간 PK 23505 로 합치기가 멈춘다).
  --   모임지기(owner_id) · 맡은 칸(claimed_by) · 쓴 칸(written_by)도 남는 번호로. 주인 옮기기는 아래 일반 반복에만 맡기지 않는다 —
  --   멤버 줄은 FK 가 on delete cascade 라 건너뛰면 원본 사용자를 지울 때 **조용히** 함께 지워지고,
  --   모임지기 · 칸은 on delete set null 이라 「쓴 분」이 비워진다(진행 막대는 그대로지만 그분 셈이 사라진다).
  --   합친 뒤 한 분이 만든 열린 모임이 3개를 · 들어간 열린 모임이 5개를 넘을 수 있다 — 상한은 만들기 · 들어가기 때만 본다(그대로 둔다).
  if to_regclass('public.relay_members') is not null then
    update public.relay_members b set
        joined_at = least(a.joined_at, b.joined_at),
        left_at   = case when a.left_at is null or b.left_at is null then null else greatest(a.left_at, b.left_at) end,
        kicked_at = case when a.kicked_at is not null and b.kicked_at is not null then greatest(a.kicked_at, b.kicked_at) else null end
      from public.relay_members a
      where a.group_id=b.group_id and a.user_id=s.id and b.user_id=t.id;
    delete from public.relay_members a using public.relay_members b
      where a.group_id=b.group_id and a.user_id=s.id and b.user_id=t.id;
    update public.relay_members set user_id=t.id where user_id=s.id;
  end if;
  if to_regclass('public.relay_groups') is not null then
    update public.relay_groups set owner_id=t.id where owner_id=s.id;
  end if;
  if to_regclass('public.relay_cells') is not null then
    update public.relay_cells set claimed_by=t.id where claimed_by=s.id;
    update public.relay_cells set written_by=t.id where written_by=s.id;
  end if;
```

- [ ] **Step 5: Task 2 의 빈틈 표를 비운다** — `tests/member-merge-coverage.test.cjs`

`tests/member-merge-coverage.test.cjs` — KNOWN_GAPS 비우기. 찾을 글자:
```js
const KNOWN_GAPS = {
  // ✍️ 릴레이 성경쓰기(2026-12-02) — supabase/relay.sql(계획 Task 2)이 먼저 들어오고 합치기는 Task 4 에서 더한다.
  //   그 사이 릴레이를 쓴 계정은 합치기가 merge-unsupported-records 로 멈춘다(문 relayOpen 이 닫혀 있어 쓴 계정이 없다). Task 4 가 이 셋을 지운다.
  relay_groups: '릴레이 모임지기(owner_id) — 합치기는 계획 Task 4',
  relay_members: '릴레이 멤버(user_id) — 합치기는 계획 Task 4',
  relay_cells: '릴레이 맡은 칸 · 쓴 칸(claimed_by · written_by) — 합치기는 계획 Task 4',
};
```
바꿀 글자:
```js
const KNOWN_GAPS = {};
```

- [ ] **Step 6: 통과를 확인한다**

```bash
node --test tests/member-merge-coverage.test.cjs 2>&1 | grep -E "^not ok|^# (pass|fail)"
T="$HOME/.relay-pglite"; NODE_PATH="$T/node_modules" node --test tests/member-merge.test.cjs 2>&1 | grep -E "^not ok|^# (pass|fail)"
```
Expected: 글자 검사 `# pass 7` · `# fail 0`. PGlite 는 `ok … relay: same-group rows collapse …` · 실패는 **기존 둘뿐**(`public roles cannot merge…` · `UI conflict offers preview…` — 이 일과 무관 · `# fail 2`). `before` 가 `member_merge.sql` 을 두 번 돌리므로 반복 실행도 함께 본다. 보는 꼴: `grep -E "relay: same-group|^# (pass|fail)"`.

- [ ] **Step 7: 개발 점검 SQL 을 쓴다** — `supabase/tests/member_merge_relay.dev.sql`

```sql
-- 릴레이 성경쓰기 × 기록 합치기 — **개발에서만**(BEGIN … ROLLBACK). 결과에 「통과」 한 줄이 나오면 끝.
-- ⚠️ 이 저장소는 공개입니다 — 아래 이름은 모두 가상입니다.
--   ⓪ relay_members · relay_groups 에 쓰기 연결 트리거가 붙어 있고 relay_cells 에는 없다(relay.sql 뒤에 member_merge.sql 을 다시 돌렸는가)
--   ① 같은 모임의 두 줄 → 남는 쪽 한 줄(멤버 번호는 남는 쪽 · 들어온 날은 이른 것 · 한쪽이라도 활동 중이면 활동 중)
--   ② 두 계정 다 내보내진 모임 → 내보낸 채 한 줄 · 한쪽만 내보내졌으면 남는다
--   ③ 원본만 있던 모임 → 옮겨진다
--   ④ 모임지기 · 맡은 칸 · 쓴 칸이 남는 번호로 · before/after 기록 수
--   ⑤ 합친 뒤 남는 번호로 이어 쓰기(맡기 → 쓰기)가 된다
-- 개발 연결 확인: users 가 200명이 넘으면 운영으로 보고 멈춘다. 본문(룻기)이 없으면 relay_bible_text.sql 을 먼저.
-- ⚠️ 한글이 든 SQL 은 명령줄에 붙이지 말고 -f 로만 돌린다.
begin;
do $check$
declare
  tag text := upper(left(md5(random()::text || clock_timestamp()::text), 6));
  n int; r jsonb; s uuid; t uuid; o uuid; g1 uuid; g2 uuid; g3 uuid; g4 uuid; run1 uuid;
  ks text; kt text; ko text; tmid bigint; sjoined timestamptz; x record;
begin
  select count(*) into n from public.users;
  if n > 200 then raise exception 'member_merge_relay: users 가 %명 — 운영으로 보여 멈춥니다.', n; end if;
  if to_regclass('public.relay_cells') is null then raise exception 'member_merge_relay: relay.sql 을 먼저 돌리세요.'; end if;
  if not exists (select 1 from public.bible_text where book = 'ruth') then raise exception 'member_merge_relay: 룻기 본문이 없습니다 — relay_bible_text.sql 을 먼저.'; end if;
  if not exists (select 1 from pg_trigger where tgrelid = 'public.relay_members'::regclass and tgname = 'redirect_merged_member_write')
     or not exists (select 1 from pg_trigger where tgrelid = 'public.relay_groups'::regclass and tgname = 'redirect_merged_member_write') then
    raise exception '⓪ relay_members · relay_groups 에 쓰기 연결 트리거가 없습니다 — relay.sql 뒤에 member_merge.sql 을 다시 돌리세요.';
  end if;
  if exists (select 1 from pg_trigger where tgrelid = 'public.relay_cells'::regclass and tgname = 'redirect_merged_member_write') then
    raise exception '⓪ relay_cells 에 쓰기 연결 트리거가 있습니다 — 두 칸 트리거가 맡은 분의 쓰기를 버립니다(member_merge.sql 주석).';
  end if;

  ks := '교구|릴레이합치기점검|0|||가상s' || tag; kt := '교구|릴레이합치기점검|0|||가상t' || tag; ko := '교구|릴레이합치기점검|0|||가상o' || tag;
  insert into public.users(type, gu, mok, name, identity_key) values ('교구', '릴레이합치기점검', '0', '가상s' || tag, ks) returning id into s;
  insert into public.users(type, gu, mok, name, identity_key) values ('교구', '릴레이합치기점검', '0', '가상t' || tag, kt) returning id into t;
  insert into public.users(type, gu, mok, name, identity_key) values ('교구', '릴레이합치기점검', '0', '가상o' || tag, ko) returning id into o;

  -- g1 — s 가 만들고(모임지기 · 먼저) t 는 나중에 들어왔다 나갔다 · s 가 세 칸을 맡고 한 칸을 썼다
  r := public.relay_create(s, '합치기 점검', 'ruth', tag || 'A1');   g1 := (r->>'group_id')::uuid;
  update public.relay_members set joined_at = now() - interval '2 days' where group_id = g1 and user_id = s;
  select joined_at into sjoined from public.relay_members where group_id = g1 and user_id = s;
  perform public.relay_join(tag || 'A1', t);
  select mid into tmid from public.relay_members where group_id = g1 and user_id = t;
  perform public.relay_leave(g1, t);
  perform public.relay_claim(g1, s, 3);
  select id into run1 from public.relay_runs where group_id = g1 and finished_at is null;
  r := public.relay_write(g1, run1, 1, s);
  if (r->>'ok')::boolean is not true then raise exception '준비 — 쓰기: %', r; end if;
  -- g2 — o 의 모임 · 둘 다 내보내짐 · g3 — o 의 모임 · s 만 · g4 — t 의 모임 · s 만 내보내짐(t 는 모임지기로 남아 있다)
  r := public.relay_create(o, '둘 다 내보냄', 'ruth', tag || 'A2');  g2 := (r->>'group_id')::uuid;
  r := public.relay_create(o, '원본만', 'ruth', tag || 'A3');        g3 := (r->>'group_id')::uuid;
  r := public.relay_create(t, '한쪽만 내보냄', 'ruth', tag || 'A4'); g4 := (r->>'group_id')::uuid;
  perform public.relay_join(tag || 'A2', s); perform public.relay_join(tag || 'A2', t); perform public.relay_join(tag || 'A3', s);
  perform public.relay_join(tag || 'A4', s);
  for x in select mid from public.relay_members where group_id = g2 and user_id in (s, t) loop
    perform public.relay_manage(g2, o, 'kick', null, x.mid, null);
  end loop;
  select mid into x from public.relay_members where group_id = g4 and user_id = s;
  perform public.relay_manage(g4, t, 'kick', null, x.mid, null);

  r := public.admin_merge_members(s, t, ks, kt, '개발 점검 — 릴레이(되돌림)');
  if (r->>'ok')::boolean is not true then raise exception '합치기: %', r; end if;

  -- ① g1
  if (select count(*) from public.relay_members where group_id = g1 and user_id in (s, t)) <> 1 then raise exception '① 한 줄'; end if;
  select * into x from public.relay_members where group_id = g1 and user_id = t;
  if x.mid <> tmid then raise exception '① 멤버 번호는 남는 쪽 것: % / %', x.mid, tmid; end if;
  if x.joined_at <> sjoined then raise exception '① 들어온 날은 이른 것'; end if;
  if x.left_at is not null or x.kicked_at is not null then raise exception '① 활동 중'; end if;
  -- ② g2(둘 다 내보냄) · g4(한쪽만)
  select * into x from public.relay_members where group_id = g2 and user_id = t;
  if x.kicked_at is null or x.left_at is null or (select count(*) from public.relay_members where group_id = g2 and user_id in (s, t)) <> 1 then
    raise exception '② 둘 다 내보내졌으면 내보낸 채 한 줄'; end if;
  select * into x from public.relay_members where group_id = g4 and user_id = t;
  if x.kicked_at is not null or x.left_at is not null then raise exception '② 한쪽만 내보내졌으면 남는다'; end if;
  -- ③ g3
  if not exists (select 1 from public.relay_members where group_id = g3 and user_id = t and left_at is null) then raise exception '③ 옮겨진다'; end if;
  -- ④ 모임지기 · 칸 · 기록 수
  if (select owner_id from public.relay_groups where id = g1) <> t then raise exception '④ 모임지기'; end if;
  if (select written_by from public.relay_cells where run_id = run1 and idx = 1) <> t then raise exception '④ 쓴 칸'; end if;
  if (select count(*) from public.relay_cells where run_id = run1 and claimed_by = t) <> 2 then raise exception '④ 맡은 칸'; end if;
  if exists (select 1 from public.relay_cells where claimed_by = s or written_by = s) or exists (select 1 from public.relay_members where user_id = s)
     or exists (select 1 from public.relay_groups where owner_id = s) then raise exception '④ 원본 번호가 남았다'; end if;
  if (r->'before_counts'->'source'->>'relay_members')::int <> 4 or (r->'before_counts'->'source'->>'relay_groups')::int <> 1
     or (r->'before_counts'->'source'->>'relay_cells')::int <> 3 or (r->'after_counts'->>'relay_members')::int <> 4
     or (r->'after_counts'->>'relay_groups')::int <> 2 or (r->'after_counts'->>'relay_cells')::int <> 3 then
    raise exception '④ 기록 수: %', r; end if;
  -- ⑤ 남는 번호로 이어 쓰기
  select count(*) into n from public.relay_claim(g1, t, 3);
  if n <> 2 then raise exception '⑤ 맡아 둔 두 칸을 그대로: %', n; end if;
  r := public.relay_write(g1, run1, 2, t);
  if (r->>'ok')::boolean is not true or (r->>'written')::int <> 2 then raise exception '⑤ 쓰기: %', r; end if;
end $check$;
rollback;
select '통과 — member_merge_relay' as result;
```

- [ ] **Step 8: 기준표 한 줄** — `docs/member-profile-admin.md`

`docs/member-profile-admin.md` — 기준표. 찾을 글자:
```markdown
| 사역 이력 정정 신청(`ministry_history_requests`, 교회 어드민 `008_…sql` · 2026-10-01 · 합치기는 2026-10-02부터) | 아래 「정정 신청 규칙」. 줄 번호·상태·`updated_at`·교인ID·신청 때 이름·소속 사본(`who_*`)은 그대로, 사용자 번호만 변경. 표가 없는 DB에서는 건너뛴다 |
```
바꿀 글자:
```markdown
| 사역 이력 정정 신청(`ministry_history_requests`, 교회 어드민 `008_…sql` · 2026-10-01 · 합치기는 2026-10-02부터) | 아래 「정정 신청 규칙」. 줄 번호·상태·`updated_at`·교인ID·신청 때 이름·소속 사본(`who_*`)은 그대로, 사용자 번호만 변경. 표가 없는 DB에서는 건너뛴다 |
| 릴레이 성경쓰기(`relay_members`·`relay_groups`·`relay_cells`, 2026-12-02) | 같은 모임에 두 줄이면 현재 소속 쪽 한 줄 — 들어온 날은 이른 것, 한쪽이라도 모임에 있으면 있는 것, 「내보냄」은 둘 다 내보내졌을 때만, 멤버 번호는 현재 소속 쪽. 모임지기·맡은 절·쓴 절은 현재 번호로. 합친 뒤 만든 모임 3개·들어간 모임 5개를 넘을 수 있다(상한은 만들기·들어가기 때만 본다) |
```

- [ ] **Step 9: 개발 DB 에 넣고 한 바퀴** (Task 2 Step 8 과 같은 link 폴더 · Task 3 의 본문이 들어가 있어야 한다 — 변수는 블록 첫 줄에서 다시 정한다)

```bash
R=$(pwd -W); DEV=~/.gocheok-backup/supa-dev
git fetch origin && git diff --quiet origin/main HEAD -- supabase/member_merge.sql && echo "바탕 같음" || echo "main 을 먼저 받는다"   # 커밋된 바탕이 main 과 같은가(내 고침은 아래 git diff 로 눈으로 본다)
supabase --workdir $DEV db query --linked "select count(*) as n from users"                    # 200 미만 = 개발
supabase --workdir $DEV db query --linked -f "$R/supabase/member_merge.sql"
supabase --workdir $DEV db query --linked -f "$R/supabase/member_merge.sql"                    # 두 번째도 오류 없이
supabase --workdir $DEV db query --linked -f "$R/supabase/tests/member_merge_relay.dev.sql"
supabase --workdir $DEV db query --linked -f "$R/supabase/tests/relay_rules.dev.sql"           # 트리거가 붙은 뒤에도 함수 아홉이 그대로
for f in member_merge_consents member_merge_requests_devices member_merge_edu member_merge_duty; do
  supabase --workdir $DEV db query --linked -f "$R/supabase/tests/$f.dev.sql"                  # 앞 기능 합치기가 그대로인지
done
python tools/sql-applied.py record supabase/member_merge.sql --dev --note "릴레이 합치기"
```
Expected: `통과 — member_merge_relay` · `통과 — relay_rules` · 앞 넷도 각자 `통과 — …`. `lock timeout`(55P03)이면 파일 전체가 되돌려진 것이니 그대로 다시 돌린다.

- [ ] **Step 10: preflight · 커밋**

```bash
python tools/preflight.py 2>&1 | grep -E "member-merge|relay|실패|✗" | head
git add supabase/tests/member_merge_relay.dev.sql
P=$(mktemp) && git diff -- supabase/member_merge.sql tests/member-merge-coverage.test.cjs tests/member-merge.test.cjs docs/member-profile-admin.md > "$P" && cat "$P" | grep -E "^[-+]" | head -80   # 내 헝크만인지
git apply --cached "$P"
git diff --cached --stat     # 다섯 파일
git commit -m "feat(릴레이): 계정 합치기 — 같은 모임 두 줄은 남는 쪽 하나 · 모임지기 · 맡은 칸 · 쓴 칸 · 기록 수 · 트리거(칸 제외) · 개발 적용

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD | tail -7
```
Expected: preflight 에 `tests/member-merge-coverage.test.cjs — 7가지 통과`.
⚠️ 운영 `member_merge.sql` 은 Task 13 에서 `relay.sql` **다음**에(표가 먼저 있어야 트리거가 붙는다 · 없는 표는 건너뛰므로 순서가 바뀌면 다시 돌린다).

---

---

### Task 5: 액션(모임) + index.ts 배선

**Files:**
- Modify: `supabase/functions/api/relay.ts` (Task 1 순수 구간 아래에 처리 구간 `// ── 릴레이 성경쓰기 — 처리 함수 ──` ~ `// ── 릴레이 성경쓰기 — 처리 함수 (끝) ──`)
- Modify: `supabase/functions/api/index.ts` (import 한 줄 · `RELAY_DEPS` · `case` 열 줄 · `PUBLIC_CONFIG_KEYS` · `FEATURES`)
- Modify: `supabase/feature_log.sql` (머리 값 표에 `relay` 두 줄 — 주석만)
- Modify: `tests/feature-log-smoke.sh` (`for F in …` 목록에 `relay` · item 1)
- Modify: `tests/relay.test.cjs` (끝에 ⑦ · ⑧ 블록)

**Interfaces:**
- Consumes (Task 1 · `relay.ts` 순수 구간): `RELAY_LIMITS` · `RELAY_CODE_LEN` · `RELAY_CODE_ABC` · `relayGate(value, isTester)` · `relayName(raw)` · `relayCodeNew(bytes)` · `relayCodeNorm(raw)` · `relayCodeShow(code)` · `relayLabels(members)`
- Consumes (Task 2 · SQL): `relay_home(p_user)` · `relay_create(p_user, p_name, p_book, p_code)` · `relay_join(p_code, p_user)` · `relay_leave(p_group, p_user)` · 표 `relay_books` · `relay_groups` · `relay_members` · `relay_runs` · `app_config`(`relayOpen`) · `users`(`guardian_ok_at`)
- Consumes (index.ts 기존): `db`(_shared.ts import) · `storeUid(v)` · `needsGuardian(p)`(둘 다 「스토어 심사」 순수 구간 · function 선언) · `ministryIsTester(userId)`(function 선언) · `json()` · `switch (body.action)` · 바깥 `catch (e) { return json({ error: String((e as Error)?.message ?? e) }, 500); }`
- Produces: `export const RELAY_ACTION_NAMES`(열 이름 — 이름 표 그대로) · `export async function relayAction(name, b, deps)` · index.ts `const RELAY_DEPS = { db, storeUid, needsGuardian, ministryIsTester };` · 액션 여섯 `relayHome` · `relayBooks` · `relayCreate` · `relayPeek` · `relayJoin` · `relayLeave`(응답은 이름 표의 「api 액션」 표 그대로) · 공개 설정 키 `relayOpen`(앱 `refreshRelayOpen` 이 `getConfig` 로 읽는다) · 열람 기록 값 `relay`(앱 `logFeature("relay", 1~5)`)
- 처리 구간 안 이름(구역 3 은 안 쓴다): `RELAY_HANDLERS` · `relayFront` · `relayOpenFor` · `relayRaised` · `relayRpcErr` · `relayBookArg` · `relayNewCode` · `relayGroupOut` · `relayMemberOut`

차례(모든 액션 공통 앞단 `relayFront`):
① `user_id` 꼴(`deps.storeUid`) — 없으면 **DB 를 읽기 전에** `no-user`(`relayBooks` · `relayPeek` 는 없어도 된다)
② 문 — `app_config.relayOpen` 을 읽고 `"test"` 일 때만 `deps.ministryIsTester(uid)` · 읽기 실패 · 시험 참여자 확인 실패는 **닫힘** → `relayGate`
③ 사람 — `users` 에서 `id,name,type,gu,bu,grade,guardian_ok_at` · 없으면 `no-user`
④ 보호자 — `relayCreate` · `relayJoin` 만: `deps.needsGuardian(u) && !u.guardian_ok_at` 이면 `guardian`

⚠️ ①을 ②보다 앞에 두는 까닭: 문이 닫힌 운영에서도 「user_id 없음 → `no-user`」가 같은 답이어야 스모크(Task 7) 하나로 개발 · 운영을 본다. ②를 ③보다 앞에 두는 까닭: 문이 닫혀 있으면 `users` 를 읽지 않는다(없는 uuid 로도 `closed` — 운영 스모크가 성도님 계정 없이 닫힘을 본다).
⚠️ 교회 생활 확인 번호(`lifeError`)는 **걸지 않는다**(전역 제약).

- [ ] **Step 1: 실패하는 시험을 쓴다** — `tests/relay.test.cjs` **맨 끝에** 아래 블록을 그대로 붙인다(위 ①~⑥ 은 건드리지 않는다).

```js
// ════════════════════════════════════════════════════════════
// ⑦ 처리 함수(모임) · ⑧ index.ts 배선 · ⑨ 처리 함수(쓰기 · 관리) — 계획 구역 2(Task 5 · 6 · 2026-12-02)
//   relay.ts 를 통째로(줄 머리 export 만 떼고) node:vm 에서 가짜 deps 로 돌린다 — 그래서 relay.ts 에는 타입 표기 · import · 역슬래시가 없어야 한다.
//   진짜 storeUid · needsGuardian 은 index.ts 「스토어 심사」 순수 구간에서 떼어 온다(tests/feature-usage.test.cjs 와 같은 길).
//   ⚠️ 블록 { } 안에 둔다 — 위 ①~⑥ 의 이름(fs · vm · read …)과 부딪히지 않게(블록 안 const 는 바깥 이름을 가린다).
// ════════════════════════════════════════════════════════════
{
  const { test } = require('node:test');
  const assert = require('node:assert/strict');
  const fs = require('node:fs');
  const path = require('node:path');
  const vm = require('node:vm');
  const ROOT = path.resolve(__dirname, '..');
  const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), 'utf8').replace(/\r\n/g, '\n');
  const J = (x) => JSON.parse(JSON.stringify(x));   // vm 쪽 객체는 원형이 달라 deepEqual 전에 한 번 거른다
  const cutOut = (src, a, b, where) => {
    const s = src.indexOf(a);
    const e = s >= 0 ? src.indexOf(b, s + a.length) : -1;
    assert.ok(s >= 0 && e > s, where + ' 에서 표식을 못 찾았다 — 이 검사가 낡았다: ' + a);
    return src.slice(s, e);
  };
  const RELAY_SRC = rd('supabase', 'functions', 'api', 'relay.ts');
  const INDEX_SRC = rd('supabase', 'functions', 'api', 'index.ts');
  const STORE = vm.runInContext(
    cutOut(INDEX_SRC, '// ── 스토어 심사 — 순수 함수 (여기부터) ──', '// ── 스토어 심사 — 순수 함수 (여기까지) ──', 'index.ts') +
    '\n;({ storeUid, needsGuardian })', vm.createContext({}));

  // relay.ts 를 한 번만 싣는다 — 실패하면(아직 처리 구간이 없다) 다음 시험이 새 맥락에서 다시 해 본다
  let CTX = null;
  let R = null;
  const relay = () => {
    if (R) return R;
    CTX = vm.createContext({ crypto: null });
    R = vm.runInContext(RELAY_SRC.replace(/^export /gm, '') +
      '\n;({ relayAction, RELAY_ACTION_NAMES, RELAY_CODE_ABC, relayCodeShow, relayLabels })', CTX);
    return R;
  };
  // 가짜 crypto — 부를 때마다 다른 8바이트(코드가 부딪혀 다시 낼 때 같은 코드를 또 내면 시험이 잡는다)
  let seed = 0;
  const fakeCrypto = () => ({ getRandomValues(a) { for (let i = 0; i < a.length; i++) a[i] = (seed++ * 7 + 3) % 256; return a; } });

  const UID = '0d4f2c1a-5b6e-4c7d-8e9f-0a1b2c3d4e5f';
  const GID = '1a2b3c4d-0000-4000-8000-00000000000a';
  const RUN = '2b3c4d5e-0000-4000-8000-00000000000b';
  const ADULT = { id: UID, name: '김영희', type: '교구', gu: '화평', bu: '', grade: '', guardian_ok_at: null };
  const CHILD = { id: UID, name: '이어린', type: '교회학교', gu: '', bu: '초등부', grade: '3', guardian_ok_at: null };

  // 가짜 db — 부른 것을 적어 두고(표 · 걸러 낸 칸 · rpc 인자) 정해 둔 답을 돌려준다.
  //   from(표) 의 답은 spec.tables[표](q) · rpc(이름) 의 답은 spec.rpcs[이름](args, 몇 번째).
  function fakeDb(spec) {
    const calls = [];
    const answer = (q) => {
      const h = spec.tables && spec.tables[q.table];
      if (!h) return Promise.resolve({ data: q.single ? null : [], error: null });
      try { return Promise.resolve(h(q)); } catch (e) { return Promise.reject(e); }
    };
    return {
      calls,
      from(table) {
        const q = { table, ops: [], single: false };
        calls.push(q);
        const b = {};
        for (const m of ['select', 'eq', 'is', 'in', 'order', 'limit']) b[m] = (...a) => { q.ops.push([m, ...a]); return b; };
        b.maybeSingle = () => { q.single = true; return answer(q); };
        b.then = (ok, no) => answer(q).then(ok, no);
        return b;
      },
      rpc(name, args) {
        calls.push({ rpc: name, args });
        const h = spec.rpcs && spec.rpcs[name];
        const n = calls.filter((c) => c.rpc === name).length;
        return Promise.resolve(h ? h(args, n) : { data: null, error: { message: 'rpc 없음 ' + name } });
      },
    };
  }
  const eqv = (q, k) => { const o = q.ops.find((x) => x[0] === 'eq' && x[1] === k); return o ? o[2] : undefined; };
  // 기본 세상 — 문 "on" · 어른 한 분. over: door(값 · null 은 줄 없음) · cfgError · user(null 은 없음) · tables · rpcs
  function world(over) {
    const o = over || {};
    const tables = Object.assign({
      app_config: () => (o.cfgError ? { data: null, error: { message: 'cfg down' } }
        : { data: o.door === undefined ? { value: 'on' } : (o.door === null ? null : { value: o.door }), error: null }),
      users: () => ({ data: o.user === undefined ? ADULT : o.user, error: null }),
    }, o.tables || {});
    return fakeDb({ tables, rpcs: o.rpcs || {} });
  }
  // tester: true · false · 'throw'(시험 참여자 확인이 실패)
  async function run(name, body, over, tester) {
    const R0 = relay();
    const fdb = world(over);
    CTX.crypto = fakeCrypto();
    const deps = {
      db: fdb, storeUid: STORE.storeUid, needsGuardian: STORE.needsGuardian,
      ministryIsTester: async () => { if (tester === 'throw') throw new Error('down'); return tester === true; },
    };
    const r = J(await R0.relayAction(name, body, deps));
    return { r, calls: J(fdb.calls) };
  }
  const HOME0 = { relay_home: () => ({ data: { groups: [] }, error: null }) };

  test('⑦ 문 — "on" 만 모두 · "test" 는 시험 참여자만 · 없음 · 빈 값 · "true" · 모르는 값 · 읽기 실패는 닫힘(users · rpc 를 안 부른다)', async () => {
    for (const door of [null, '', 'true', 'off', true, 'ON']) {
      const { r, calls } = await run('relayHome', { user_id: UID }, { door, rpcs: HOME0 });
      assert.deepEqual(r, { ok: false, error: 'closed' }, '문 ' + JSON.stringify(door));
      assert.ok(!calls.some((c) => c.rpc || c.table === 'users'), '닫혔는데 더 읽었다 ' + JSON.stringify(door));
    }
    assert.deepEqual((await run('relayHome', { user_id: UID }, { cfgError: true, rpcs: HOME0 })).r, { ok: false, error: 'closed' });
    assert.deepEqual((await run('relayHome', { user_id: UID }, { door: 'test', rpcs: HOME0 }, false)).r, { ok: false, error: 'closed' });
    assert.deepEqual((await run('relayHome', { user_id: UID }, { door: 'test', rpcs: HOME0 }, 'throw')).r, { ok: false, error: 'closed' });
    assert.deepEqual((await run('relayHome', { user_id: UID }, { door: 'test', rpcs: HOME0 }, true)).r, { ok: true, groups: [] });
    assert.deepEqual((await run('relayHome', { user_id: UID }, { rpcs: HOME0 })).r, { ok: true, groups: [] });
    // 책 목록 · 엿보기는 사람이 없어도 되지만 문은 본다("test" 인데 사람이 없으면 시험 참여자일 수 없다)
    assert.deepEqual((await run('relayBooks', {}, { door: 'test' })).r, { ok: false, error: 'closed' });
    assert.deepEqual((await run('relayPeek', { code: 'K7MP3QXA' }, { door: null })).r, { ok: false, error: 'closed' });
  });

  test('⑦ 사람 — user_id 가 없거나 uuid 꼴이 아니면 DB 를 읽기 전에 no-user · users 에 없으면 no-user · 서버 줄의 칸을 읽는다', async () => {
    for (const user_id of [undefined, '', 'abc', UID + 'x']) {
      const { r, calls } = await run('relayHome', { user_id }, { rpcs: HOME0 });
      assert.deepEqual(r, { ok: false, error: 'no-user' }, String(user_id));
      assert.equal(calls.length, 0, 'user_id 꼴이 틀렸는데 DB 를 읽었다');
    }
    assert.deepEqual((await run('relayHome', { user_id: UID }, { user: null, rpcs: HOME0 })).r, { ok: false, error: 'no-user' });
    const { calls } = await run('relayHome', { user_id: UID.toUpperCase() }, { rpcs: HOME0 });
    const u = calls.find((c) => c.table === 'users');
    assert.deepEqual(u.ops, [['select', 'id,name,type,gu,bu,grade,guardian_ok_at'], ['eq', 'id', UID]]);
    assert.deepEqual(calls.find((c) => c.rpc).args, { p_user: UID }, '대문자 uuid 를 다듬지 않고 넘겼다');
  });

  test('⑦ 보호자 — 어린 부서 · 보호자 확인 없음이면 만들기 · 들어가기를 rpc 전에 guardian · 확인했거나 첫 화면은 지난다', async () => {
    const rpcs = Object.assign({
      relay_create: () => ({ data: { ok: true, group_id: GID }, error: null }),
      relay_join: () => ({ data: { ok: true, group_id: GID, already: false }, error: null }),
    }, HOME0);
    for (const [name, body] of [['relayCreate', { name: '우리 목장', book: 'ruth' }], ['relayJoin', { code: 'K7MP-3QXA' }]]) {
      const no = await run(name, Object.assign({ user_id: UID }, body), { user: CHILD, rpcs });
      assert.deepEqual(no.r, { ok: false, error: 'guardian' }, name);
      assert.ok(!no.calls.some((c) => c.rpc), name + ' — 보호자 확인 전에 rpc 를 불렀다');
      const yes = await run(name, Object.assign({ user_id: UID }, body), { user: Object.assign({}, CHILD, { guardian_ok_at: '2026-10-01T00:00:00Z' }), rpcs });
      assert.equal(yes.r.ok, true, name + ' — 보호자 확인한 분이 막혔다');
      assert.equal((await run(name, Object.assign({ user_id: UID }, body), { rpcs })).r.ok, true, name + ' — 어른이 막혔다');
    }
    assert.equal((await run('relayHome', { user_id: UID }, { user: CHILD, rpcs })).r.ok, true, '첫 화면은 보호자 확인과 상관없다');
  });

  test('⑦ relayHome — 멤버 줄에서 user_id · type · gu · bu 를 떼고 label 을 붙인다 · code 는 보이는 꼴', async () => {
    const raw = [
      { mid: 1, name: '김영희', type: '교구', gu: '화평', bu: '', count: 5, today: true, me: true, user_id: UID },
      { mid: 2, name: '김영희', type: '교구', gu: '사랑', bu: '', count: 2, today: false, me: false },
      { mid: 3, name: '박철수', type: '교회학교', gu: '', bu: '중등부', count: 0, today: false, me: false },
    ];
    const run1 = {
      id: RUN, book: 'phil', title: '빌립보서', short: '빌', total: 104, written: 7, started_at: '2026-12-01T00:00:00Z',
      chapters: [{ ch: 1, total: 30, written: 7 }], baton: { name: '김영희', ch: 1, vs: 7, at: '2026-12-02T01:00:00Z' },
    };
    const fin = [{ run_id: RUN, book: 'ruth', title: '룻기', started_at: '2026-11-01T00:00:00Z', finished_at: '2026-11-20T00:00:00Z', total: 85 }];
    const g = { id: GID, name: '화평 20목장', code: 'K7MP3QXA', owner: true, created_at: '2026-12-01T00:00:00Z', run: run1, finished: fin, members: raw };
    const { r } = await run('relayHome', { user_id: UID }, { rpcs: { relay_home: () => ({ data: { groups: [g] }, error: null }) } });
    assert.equal(r.ok, true);
    const out = r.groups[0];
    assert.deepEqual(Object.keys(out).sort(), ['code', 'created_at', 'finished', 'id', 'members', 'name', 'owner', 'run']);
    assert.equal(out.code, 'K7MP-3QXA');
    assert.deepEqual(out.run, run1);
    assert.deepEqual(out.finished, fin);
    for (const m of out.members) assert.deepEqual(Object.keys(m).sort(), ['count', 'label', 'me', 'mid', 'name', 'today']);
    assert.deepEqual(out.members.map((m) => m.label), J(relay().relayLabels(raw)));
    assert.equal(out.members[0].label, '김영희(화평)');
    assert.notEqual(out.members[0].label, out.members[1].label, '같은 이름 둘을 가르지 못했다');
    assert.ok(!JSON.stringify(r).includes(UID), '응답에 user_id 가 실렸다');
    assert.deepEqual((await run('relayHome', { user_id: UID }, { rpcs: { relay_home: () => ({ data: null, error: null }) } })).r, { ok: true, groups: [] });
    await assert.rejects(run('relayHome', { user_id: UID }, { rpcs: { relay_home: () => ({ data: null, error: { message: 'boom' } }) } }), (e) => String(e && e.message) === 'boom');   // DB 오류는 PostgrestError 꼴(Error 가 아닌 객체)로 던져진다
  });

  test('⑦ relayBooks — 켜진 책 · sort_order 차례 · 본문이 아직 없는 책(verse_count 0)은 뺀다 · 칸 이름 넷 · 사람 없이 된다', async () => {
    const { r, calls } = await run('relayBooks', {}, { tables: { relay_books: () => ({ data: [
      { book: 'ruth', title: '룻기', short: '룻', verse_count: 85, sort_order: 1 },
      { book: 'jonah', title: '요나', short: '욘', verse_count: 0, sort_order: 2 },
    ], error: null }) } });
    assert.deepEqual(r, { ok: true, books: [{ book: 'ruth', title: '룻기', short: '룻', verseCount: 85 }] });
    const q = calls.find((c) => c.table === 'relay_books');
    assert.deepEqual(q.ops.filter((o) => o[0] !== 'select'), [['eq', 'is_active', true], ['order', 'sort_order', { ascending: true }]]);
    assert.ok(!calls.some((c) => c.table === 'users'), '책 목록이 users 를 읽었다');
  });

  test('⑦ relayCreate — 이름 검사 · 책 꼴 · code-taken 이면 새 코드로 세 번까지 다시 · 보이는 꼴 코드 · raise relay-no-text 는 book', async () => {
    for (const name of ['', '   ', '가'.repeat(21), '한 줄' + String.fromCharCode(10) + '두 줄', 5]) {
      const { r, calls } = await run('relayCreate', { user_id: UID, name, book: 'ruth' });
      assert.deepEqual(r, { ok: false, error: 'bad-name' }, JSON.stringify(name));
      assert.ok(!calls.some((c) => c.rpc));
    }
    for (const book of ['', 'Ruth', 'ru th', 'x'.repeat(21), null]) {
      assert.deepEqual((await run('relayCreate', { user_id: UID, name: '우리', book })).r, { ok: false, error: 'book' }, String(book));
    }
    const seen = [];
    const ok = await run('relayCreate', { user_id: UID, name: '  화평   20목장 ', book: 'ruth' }, { rpcs: { relay_create: (a, n) => {
      seen.push(J(a));
      return n < 3 ? { data: { ok: false, error: 'code-taken' }, error: null } : { data: { ok: true, group_id: GID }, error: null };
    } } });
    assert.equal(seen.length, 3, '부딪힌 두 번 + 된 한 번');
    assert.equal(new Set(seen.map((a) => a.p_code)).size, 3, '다시 할 때 같은 코드를 또 냈다');
    for (const a of seen) {
      assert.deepEqual(Object.keys(a).sort(), ['p_book', 'p_code', 'p_name', 'p_user']);
      assert.equal(a.p_code.length, 8);
      for (const ch of a.p_code) assert.ok(relay().RELAY_CODE_ABC.includes(ch), '글자표 밖 ' + ch);
      assert.equal(a.p_user, UID);
      assert.equal(a.p_name, '화평 20목장');
      assert.equal(a.p_book, 'ruth');
    }
    assert.deepEqual(ok.r, { ok: true, groupId: GID, code: relay().relayCodeShow(seen[2].p_code) });
    const many = await run('relayCreate', { user_id: UID, name: '우리', book: '1john' }, { rpcs: { relay_create: () => ({ data: { ok: false, error: 'code-taken' }, error: null }) } });
    assert.deepEqual(many.r, { ok: false, error: 'code-taken' });
    assert.equal(many.calls.filter((c) => c.rpc === 'relay_create').length, 4, '처음 + 다시 셋 = 네 번');
    for (const e of ['book', 'limit-own', 'limit-join']) {
      assert.deepEqual((await run('relayCreate', { user_id: UID, name: '우리', book: 'ruth' }, { rpcs: { relay_create: () => ({ data: { ok: false, error: e }, error: null }) } })).r, { ok: false, error: e });
    }
    assert.deepEqual((await run('relayCreate', { user_id: UID, name: '우리', book: 'ruth' }, { rpcs: { relay_create: () => ({ data: null, error: { message: 'relay-no-text' } }) } })).r, { ok: false, error: 'book' });
    await assert.rejects(run('relayCreate', { user_id: UID, name: '우리', book: 'ruth' }, { rpcs: { relay_create: () => ({ data: null, error: { message: 'connection reset' } }) } }), (e) => String(e && e.message) === 'connection reset');
  });

  test('⑦ relayPeek — 코드를 다듬어 찾는다 · 이름 · 책 · 인원만(멤버 이름 없음) · 사람 없이 된다', async () => {
    assert.deepEqual((await run('relayPeek', { code: 'K7M' })).r, { ok: false, error: 'bad-code' });
    const tables = {
      relay_groups: (q) => { assert.equal(eqv(q, 'invite_code'), 'K7MP3QXA'); return { data: { id: GID, name: '화평 20목장', closed_at: null }, error: null }; },
      relay_members: () => ({ data: Array.from({ length: 30 }, (_, i) => ({ mid: i + 1 })), error: null }),
      relay_runs: () => ({ data: { book: 'phil' }, error: null }),
      relay_books: () => ({ data: { title: '빌립보서' }, error: null }),
    };
    const { r, calls } = await run('relayPeek', { code: ' k7mp-3qxa ' }, { tables });
    assert.deepEqual(r, { ok: true, group: { name: '화평 20목장', title: '빌립보서', members: 30, full: true, closed: false } });
    assert.ok(!calls.some((c) => c.table === 'users'), '사람 없이 부른 엿보기가 users 를 읽었다');
    const m = calls.find((c) => c.table === 'relay_members');
    assert.deepEqual(m.ops.filter((o) => o[0] !== 'select'), [['eq', 'group_id', GID], ['is', 'left_at', null], ['is', 'kicked_at', null]]);
    assert.deepEqual((await run('relayPeek', { code: 'AAAAAAAA' }, { tables: { relay_groups: () => ({ data: null, error: null }) } })).r, { ok: false, error: 'no-code' });
    const closed = await run('relayPeek', { code: 'K7MP3QXA' }, { tables: Object.assign({}, tables, {
      relay_groups: () => ({ data: { id: GID, name: '닫힌 모임', closed_at: '2026-12-01T00:00:00Z' }, error: null }),
      relay_members: () => ({ data: [], error: null }), relay_runs: () => ({ data: null, error: null }) }) });
    assert.deepEqual(closed.r, { ok: true, group: { name: '닫힌 모임', title: '', members: 0, full: false, closed: true } });
  });

  test('⑦ relayJoin · relayLeave — 코드는 다듬어 넘기고 SQL 답을 그대로 · 모임 id 꼴이 아니면 not-member', async () => {
    const j = await run('relayJoin', { user_id: UID, code: 'k7mp-3qxa' }, { rpcs: { relay_join: (a) => {
      assert.deepEqual(J(a), { p_code: 'K7MP3QXA', p_user: UID });
      return { data: { ok: true, group_id: GID, already: true }, error: null };
    } } });
    assert.deepEqual(j.r, { ok: true, groupId: GID, already: true });
    for (const e of ['no-code', 'closed-group', 'kicked', 'full', 'limit-join']) {
      assert.deepEqual((await run('relayJoin', { user_id: UID, code: 'K7MP3QXA' }, { rpcs: { relay_join: () => ({ data: { ok: false, error: e }, error: null }) } })).r, { ok: false, error: e });
    }
    assert.deepEqual((await run('relayJoin', { user_id: UID, code: '123' })).r, { ok: false, error: 'bad-code' });
    assert.deepEqual((await run('relayLeave', { user_id: UID, group: 'nope' })).r, { ok: false, error: 'not-member' });
    const l = await run('relayLeave', { user_id: UID, group: GID }, { rpcs: { relay_leave: (a) => {
      assert.deepEqual(J(a), { p_group: GID, p_user: UID });
      return { data: { ok: true }, error: null };
    } } });
    assert.deepEqual(l.r, { ok: true });
    assert.deepEqual((await run('relayLeave', { user_id: UID, group: GID }, { rpcs: { relay_leave: () => ({ data: { ok: false, error: 'not-member' }, error: null }) } })).r, { ok: false, error: 'not-member' });
  });

  test('⑧ index.ts 배선 — import 한 줄 · RELAY_DEPS · case 열 줄(한 줄에 하나) = RELAY_ACTION_NAMES · 공개 설정 relayOpen · FEATURES relay', () => {
    assert.match(INDEX_SRC, /^import \{ relayAction \} from "\.\/relay\.ts";/m, 'import 한 줄이 없다');
    const deps = /^const RELAY_DEPS = \{ db, storeUid, needsGuardian, ministryIsTester \};/m.exec(INDEX_SRC);
    assert.ok(deps, 'RELAY_DEPS 한 줄이 없다(이름 표 그대로)');
    const agent = INDEX_SRC.indexOf('const AGENT_DEPS = {');
    assert.ok(agent > 0 && agent < deps.index, 'RELAY_DEPS 는 AGENT_DEPS 아래에 둔다');
    const sw = INDEX_SRC.indexOf('switch (body.action) {');
    const end = INDEX_SRC.indexOf('unknown action: ${body.action}', sw);
    assert.ok(sw > 0 && end > sw, 'switch 를 못 찾았다 — 이 검사가 낡았다');
    // ⚠️ 한 줄에 case 하나 — tools/deploy-fn.py 의 _CASE 는 줄 머리의 case 만 센다(같은 줄 둘째 case 는 「빠진 액션」 검사에서 안 보인다)
    const lines = [...INDEX_SRC.slice(sw, end).matchAll(/^\s*case "(relay[A-Za-z]+)":(.*)$/gm)];
    assert.deepEqual(lines.map((m) => m[1]), J(relay().RELAY_ACTION_NAMES), 'case 열 ≠ RELAY_ACTION_NAMES(차례까지)');
    for (const m of lines) assert.equal(m[2].trim(), '', m[1] + ' — case 뒤에 다른 것이 있다(한 줄에 case 하나 · return 은 마지막 줄 아래)');
    assert.equal([...INDEX_SRC.matchAll(/case "relay[A-Za-z]+":/g)].length, lines.length, 'switch 밖에 relay case 가 또 있다');
    const after = INDEX_SRC.slice(INDEX_SRC.indexOf('case "relayManage":', sw)).split('\n')[1];
    assert.match(after, /^\s*return json\(await relayAction\(body\.action, body, RELAY_DEPS\)\);/, 'case 열 아래 return 한 줄');
    const pub = /const PUBLIC_CONFIG_KEYS = new Set\(\[([^\]]*)\]\)/.exec(INDEX_SRC);
    assert.ok(pub && pub[1].includes('"relayOpen"'), 'PUBLIC_CONFIG_KEYS 에 relayOpen 이 없다 — 앱이 문을 못 읽는다');
    const fb = cutOut(INDEX_SRC, 'const FEATURES = new Set([', ']);', 'index.ts FEATURES');
    assert.match(fb, /^\s*"relay",/m, 'FEATURES 에 relay 가 없다 — 앱이 보내는 logFeature("relay") 가 조용히 버려진다');
    assert.match(rd('supabase', 'feature_log.sql'), /^--\s+relay\s+= 1 열기/m, 'feature_log.sql 머리 표에 relay 줄');
    const smoke = /^for F in ([^;]+); do/m.exec(rd('tests', 'feature-log-smoke.sh'));
    assert.ok(smoke && smoke[1].trim().split(/\s+/).includes('relay'), 'feature-log-smoke.sh 목록에 relay');
    // relay.ts — 처리 구간 표식 · export 둘 · 역슬래시 · import · 타입 표기 없음
    assert.ok(RELAY_SRC.includes('// ── 릴레이 성경쓰기 — 처리 함수 ──') && RELAY_SRC.includes('// ── 릴레이 성경쓰기 — 처리 함수 (끝) ──'), '처리 구간 표식');
    assert.match(RELAY_SRC, /^export async function relayAction\(name, b, deps\) \{/m);
    assert.match(RELAY_SRC, /^export const RELAY_ACTION_NAMES = \[/m);
    assert.ok(!RELAY_SRC.includes(String.fromCharCode(92)), 'relay.ts 에 역슬래시가 들어왔다');
    assert.ok(!/^import /m.test(RELAY_SRC), 'relay.ts 가 import 한다(index.ts 와 고리 · vm 이 못 돌린다)');
    const code = RELAY_SRC.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/.*$/gm, '$1');
    assert.ok(!/:\s*(?:any|string|number|boolean|unknown|void)\b|:\s*(?:Promise|Record|Set|Map|Array)\s*</.test(code), 'relay.ts 에 타입 표기');
    assert.ok(!/(^|[^\w$.])db\./m.test(code), 'relay.ts 가 맨 이름 db 를 쓴다 — deps.db 로(api-split ⑤)');
  });

  // ── ⑨ 자리 — Task 6 이 이 줄 바로 위에 더한다 ──
}
```

- [ ] **Step 2: 실패를 확인한다**

Run: `node --test tests/relay.test.cjs 2>&1 | grep -E "^not ok|^# (pass|fail)"`
Expected: ①~⑥ 은 그대로 통과 · ⑦ 여덟과 ⑧ 이 `not ok`(⑦ 은 `relayAction is not defined` · ⑧ 은 `import 한 줄이 없다`) · `# fail 9`

- [ ] **Step 3: relay.ts 처리 구간을 쓴다** — Task 1 의 `// ── 릴레이 성경쓰기 — 순수 함수 (여기까지) ──` 줄 **아래**(파일 끝)에 그대로 붙인다.
⚠️ 타입 표기 · import · 역슬래시를 넣지 않는다(⑧ 이 잡는다). ⚠️ `db` 는 늘 `deps.db` — 맨 이름 `db` 를 쓰면 `tests/api-split.test.cjs` ⑤ 가 「_shared.ts 의 db 를 들여오지 않고 쓴다」로 잡는다.

```js
// ── 릴레이 성경쓰기 — 처리 함수 ──
//   index.ts 의 switch 가 case 열 줄을 모아 relayAction(body.action, body, RELAY_DEPS) 하나로 부른다.
//   deps = { db, storeUid, needsGuardian, ministryIsTester } — index.ts 의 도우미를 받는다(이 파일은 index.ts 를 들여오지 않는다 · 고리).
//   ⚠️ 타입 표기 · import · 역슬래시를 넣지 않는다 — tests/relay.test.cjs ⑦⑨ 가 이 파일을 통째로(export 만 떼고) node:vm 에서 가짜 db 로 돌린다.
//   ⚠️ db 는 늘 deps.db 로 부른다(맨 이름 db 는 tests/api-split.test.cjs ⑤ 가 잡는다).
//   ⚠️ 응답에 user_id 를 싣지 않는다 — 멤버 줄은 relayMemberOut 이 고른 여섯 칸(mid · name · label · count · today · me)만.
//   ⚠️ 친 글(typed)은 견주기만 한다 — rpc 인자 · 오류 말 · console 어디에도 넘기지 않는다.
//   오류: SQL 함수가 돌려준 { ok:false, error } 는 그대로 · raise 'relay-active' 는 active · 'relay-no-text' 는 book ·
//         그 밖의 DB 오류는 던진다 — index.ts 바깥 catch 가 { error: 메시지 } 500 으로 돌려준다(화면은 db 로 본다).
//   앞단 차례(relayFront): ① user_id 꼴(relayBooks · relayPeek 는 없어도 됨 — DB 를 읽기 전에 no-user)
//         ② 문(app_config relayOpen · "test" 면 시험 참여자 — 읽기 실패 · 확인 실패는 닫힘) ③ users 줄(없으면 no-user)
//         ④ 만들기 · 들어가기만 보호자 확인(needsGuardian · guardian_ok_at). 교회 생활 확인 번호(lifeError)는 걸지 않는다.

export const RELAY_ACTION_NAMES = ["relayHome", "relayBooks", "relayCreate", "relayPeek", "relayJoin", "relayLeave", "relayClaim", "relayWrite", "relayNext", "relayManage"];
const RELAY_NO_USER_OK = ["relayBooks", "relayPeek"];          // 사람이 없어도 되는 둘(초대 화면은 로그인 전에도 연다) — 문은 본다
const RELAY_GUARDIAN_ACTIONS = ["relayCreate", "relayJoin"];   // 어린 부서 보호자 확인을 보는 둘
const RELAY_CODE_TRIES = 4;                                     // 초대 코드가 부딪히면(code-taken) 새 코드로 — 처음 + 다시 세 번
const RELAY_RAISED = [["relay-active", "active"], ["relay-no-text", "book"]];   // relay_start_run 의 raise exception → 오류 코드

// raise exception 글 → 오류 코드. 아는 둘이 아니면 "" (받는 쪽이 던진다)
function relayRaised(error) {
  const msg = String(error && error.message ? error.message : (error || ""));
  for (const pair of RELAY_RAISED) if (msg.indexOf(pair[0]) >= 0) return pair[1];
  return "";
}
// SQL 함수의 jsonb 답 → 오류 코드("" 이면 ok)
function relayRpcErr(data) {
  return data && data.ok === true ? "" : String((data && data.error) || "db");
}
// 책 코드 — 영문 소문자 · 숫자 1~20자(「1john」). 정규식 없이 글자 코드로 거른다. 틀리면 ""
function relayBookArg(v) {
  const s = String(v == null ? "" : v).trim();
  if (!s || s.length > 20) return "";
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (!((c >= 97 && c <= 122) || (c >= 48 && c <= 57))) return "";
  }
  return s;
}
function relayNewCode() {
  return relayCodeNew(crypto.getRandomValues(new Uint8Array(RELAY_CODE_LEN)));
}

// 문 — 읽기 실패 · 시험 참여자 확인 실패는 닫힘 쪽(「모름」을 「열림」으로 뭉개지 않는다)
async function relayOpenFor(deps, uid) {
  let value = null;
  try {
    const r = await deps.db.from("app_config").select("value").eq("key", "relayOpen").maybeSingle();
    if (r.error) return false;
    value = r.data ? r.data.value : null;
  } catch (_) {
    return false;
  }
  let tester = false;
  if (value === "test" && uid) {
    try { tester = (await deps.ministryIsTester(uid)) === true; } catch (_) { tester = false; }
  }
  return relayGate(value, tester);
}

// 공통 앞단 → { error } 또는 { uid, user }
async function relayFront(name, b, deps) {
  const uid = deps.storeUid(b.user_id);
  const needUser = RELAY_NO_USER_OK.indexOf(name) < 0;
  if (needUser && !uid) return { error: "no-user" };
  if (!(await relayOpenFor(deps, uid))) return { error: "closed" };
  if (!needUser) return { uid, user: null };
  const r = await deps.db.from("users").select("id,name,type,gu,bu,grade,guardian_ok_at").eq("id", uid).maybeSingle();
  if (r.error) throw r.error;
  if (!r.data) return { error: "no-user" };
  if (RELAY_GUARDIAN_ACTIONS.indexOf(name) >= 0 && deps.needsGuardian(r.data) && !r.data.guardian_ok_at) return { error: "guardian" };
  return { uid, user: r.data };
}

export async function relayAction(name, b, deps) {
  const fn = Object.prototype.hasOwnProperty.call(RELAY_HANDLERS, name) ? RELAY_HANDLERS[name] : null;
  if (!fn) return { ok: false, error: "bad-op" };
  const body = b && typeof b === "object" ? b : {};
  const f = await relayFront(name, body, deps);
  if (f.error) return { ok: false, error: f.error };
  return await fn(body, deps, f);
}

// relay_home 의 멤버 한 줄 → 응답 여섯 칸(type · gu · bu · 그 밖의 칸은 버린다)
function relayMemberOut(m, label) {
  return {
    mid: Number(m.mid) || 0, name: String(m.name || ""), label: String(label || m.name || ""),
    count: Number(m.count) || 0, today: m.today === true, me: m.me === true,
  };
}
function relayGroupOut(g) {
  const members = Array.isArray(g.members) ? g.members : [];
  const labels = relayLabels(members);
  return {
    id: g.id, name: g.name, code: relayCodeShow(String(g.code || "")), owner: g.owner === true, created_at: g.created_at,
    run: g.run || null, finished: Array.isArray(g.finished) ? g.finished : [],
    members: members.map((m, i) => relayMemberOut(m, labels[i])),
  };
}

async function relayHome(b, deps, f) {
  const r = await deps.db.rpc("relay_home", { p_user: f.uid });
  if (r.error) throw r.error;
  const groups = r.data && Array.isArray(r.data.groups) ? r.data.groups : [];
  return { ok: true, groups: groups.map((g) => relayGroupOut(g)) };
}

// 켜진 책 · sort_order 차례. 본문이 아직 없는 책(verse_count 0)은 뺀다 — 고르면 relay-no-text 로 막히기만 한다
async function relayBooks(b, deps) {
  const r = await deps.db.from("relay_books").select("book,title,short,verse_count,sort_order")
    .eq("is_active", true).order("sort_order", { ascending: true });
  if (r.error) throw r.error;
  const books = (r.data || []).filter((x) => Number(x.verse_count) > 0)
    .map((x) => ({ book: x.book, title: x.title, short: x.short, verseCount: Number(x.verse_count) }));
  return { ok: true, books };
}

async function relayCreate(b, deps, f) {
  const name = relayName(typeof b.name === "string" ? b.name : "");
  if (!name) return { ok: false, error: "bad-name" };
  const book = relayBookArg(b.book);
  if (!book) return { ok: false, error: "book" };
  for (let i = 0; i < RELAY_CODE_TRIES; i++) {
    const code = relayNewCode();
    const r = await deps.db.rpc("relay_create", { p_user: f.uid, p_name: name, p_book: book, p_code: code });
    if (r.error) {
      const k = relayRaised(r.error);
      if (k) return { ok: false, error: k };
      throw r.error;
    }
    const err = relayRpcErr(r.data);
    if (!err) return { ok: true, groupId: r.data.group_id, code: relayCodeShow(code) };
    if (err !== "code-taken") return { ok: false, error: err };
  }
  return { ok: false, error: "code-taken" };
}

// 초대 화면 — 모임 이름 · 책(진행 중이거나 마지막 책) · 인원만. 멤버 이름 · id 는 싣지 않는다
async function relayPeek(b, deps) {
  const code = relayCodeNorm(typeof b.code === "string" ? b.code : "");
  if (!code) return { ok: false, error: "bad-code" };
  const g = await deps.db.from("relay_groups").select("id,name,closed_at").eq("invite_code", code).maybeSingle();
  if (g.error) throw g.error;
  if (!g.data) return { ok: false, error: "no-code" };
  const m = await deps.db.from("relay_members").select("mid").eq("group_id", g.data.id).is("left_at", null).is("kicked_at", null);
  if (m.error) throw m.error;
  const run = await deps.db.from("relay_runs").select("book").eq("group_id", g.data.id)
    .order("started_at", { ascending: false }).limit(1).maybeSingle();
  if (run.error) throw run.error;
  let title = "";
  if (run.data) {
    const bk = await deps.db.from("relay_books").select("title").eq("book", run.data.book).maybeSingle();
    if (bk.error) throw bk.error;
    title = bk.data ? String(bk.data.title || "") : "";
  }
  const members = (m.data || []).length;
  return { ok: true, group: { name: g.data.name, title, members, full: members >= RELAY_LIMITS.members, closed: !!g.data.closed_at } };
}

async function relayJoin(b, deps, f) {
  const code = relayCodeNorm(typeof b.code === "string" ? b.code : "");
  if (!code) return { ok: false, error: "bad-code" };
  const r = await deps.db.rpc("relay_join", { p_code: code, p_user: f.uid });
  if (r.error) throw r.error;
  const err = relayRpcErr(r.data);
  if (err) return { ok: false, error: err };
  return { ok: true, groupId: r.data.group_id, already: r.data.already === true };
}

async function relayLeave(b, deps, f) {
  const group = deps.storeUid(b.group);
  if (!group) return { ok: false, error: "not-member" };
  const r = await deps.db.rpc("relay_leave", { p_group: group, p_user: f.uid });
  if (r.error) throw r.error;
  const err = relayRpcErr(r.data);
  return err ? { ok: false, error: err } : { ok: true };
}

// 이름 → 처리 함수. ⚠️ RELAY_ACTION_NAMES 와 같은 열이어야 한다 — tests/relay.test.cjs ⑨ 가 맞댄다(Task 6 에서 넷을 더한다).
const RELAY_HANDLERS = { relayHome, relayBooks, relayCreate, relayPeek, relayJoin, relayLeave };
// ── 릴레이 성경쓰기 — 처리 함수 (끝) ──
```

- [ ] **Step 4: index.ts 를 잇는다** — 고칠 자리는 grep 으로 찾는다(`grep -n "<표식>" supabase/functions/api/index.ts`). 다섯 자리 모두 Edit 로.

(4-1) import — 표식 `from "./ministry-view.ts";` 줄 **바로 아래**에 한 줄:

```ts
import { relayAction } from "./relay.ts";   // ✍️ 릴레이 성경쓰기(2026-12-02 · 문 relayOpen · 액션 열은 relay.ts RELAY_ACTION_NAMES · docs/superpowers/specs/2026-12-02-relay-bible-writing-design.md)
```

(4-2) switch — 표식 `      // ---- 사역신청 ----` 줄 **바로 위**에(switch 변수는 `body.action` — `switch (body.action) {`):

```ts
      // ---- ✍️ 릴레이 성경쓰기(2026-12-02 · 문 relayOpen · 처리는 relay.ts relayAction 한 곳) ----
      //   ⚠️ 한 줄에 case 하나 — tools/deploy-fn.py 는 줄 머리의 case 만 센다. 이 열은 RELAY_ACTION_NAMES 와 같게(tests/relay.test.cjs ⑧).
      case "relayHome":
      case "relayBooks":
      case "relayCreate":
      case "relayPeek":
      case "relayJoin":
      case "relayLeave":
      case "relayClaim":
      case "relayWrite":
      case "relayNext":
      case "relayManage":
        return json(await relayAction(body.action, body, RELAY_DEPS));

```

(4-3) `RELAY_DEPS` — 표식 `  chat: { maxChars: SERMON_CHAT_MAX_CHARS` 줄 다음의 `};`(= `AGENT_DEPS` 끝) **바로 아래**에:

```ts
// ✍️ 릴레이 성경쓰기(relay.ts)에 넘기는 index.ts 의 도우미 — AGENT_DEPS 와 같은 꼴(영역 파일은 index.ts 를 들여오지 않는다 · 고리).
//   db 는 _shared.ts import · storeUid · needsGuardian · ministryIsTester 는 function 선언(끌어올려진다)이라 이 자리에서 담아도 된다.
//   ⚠️ 여기에 const 로 만든 도우미를 더하려면 그 선언이 이 줄보다 위에 있어야 한다(아니면 모듈을 읽는 순간 ReferenceError).
const RELAY_DEPS = { db, storeUid, needsGuardian, ministryIsTester };
```

(4-4) 공개 설정 키 — `const PUBLIC_CONFIG_KEYS = new Set([` 줄의 **마지막 원소 뒤**(`]);` 바로 앞)에 `, "relayOpen"` 을 더한다. 지금 줄이면:

```ts
const PUBLIC_CONFIG_KEYS = new Set(["heartMessages", "dailyMessage", "introSlides", "milestoneMessages", "passagesPublic", "psalmPublic", "songPublic", "event", "ministry", "eduOpen", "dutyOpen", "errorLogOn", "naviPublic", "cardSeasons", "scAgent", "ministryView2027", "relayOpen"]);
```

(다른 세션이 그사이 키를 더했으면 그 키들은 그대로 두고 끝에 `"relayOpen"` 만 더한다.)

(4-5) 열람 기록 — `const FEATURES = new Set([` 안 표식 `  "share-save",` 줄 **바로 아래**(`]);` 위)에:

```ts
  "relay",            // ✍️ 릴레이 성경쓰기 — item 1 열기(첫 화면 단추) · 2 만들기 · 3 들어가기 · 4 쓰기(맡은 3절 묶음을 마칠 때) · 5 완주 (2026-12-02 · 앱 logFeature 가 남긴다 — relay.ts 는 안 남긴다 · 「누가」(USAGE_FEATURES)에는 넣지 않는다)
```

- [ ] **Step 5: feature_log.sql 머리 표 · 스모크 목록**

`supabase/feature_log.sql` — 표식 `--     ranking-scope               = 숫자가 아니라 **깃발**이다` 줄 **바로 위**에 두 줄(주석만 — CHECK 제약은 없다):

```sql
--     relay                       = 1 열기 · 2 만들기 · 3 들어가기 · 4 쓰기(맡은 3절 묶음을 마칠 때) · 5 완주 — ✍️ 릴레이 성경쓰기(2026-12-02).
--                                    앱(app.js #open-relay · js/relay.js)이 남긴다 — 서버 relay.ts 는 남기지 않는다. 「누가」(USAGE_FEATURES)에는 넣지 않는다.
```

`tests/feature-log-smoke.sh` — `for F in …` 줄 끝 `share-save; do` 를 `share-save relay; do` 로, 바로 아래 `  I=0; case "$F" in share-*) I=3 ;; esac` 를 아래로 바꾼다(그 위 주석 덩이 끝에 한 줄 더함):

```bash
#    2026-12-02 — relay(✍️ 릴레이 성경쓰기)를 더했다. item 은 1(열기)로 보낸다 — 0 은 뜻이 없는 값이다.
for F in psalm meditation meditation-widget meditation-auto album album-play guide push ranking-scope event edu duty navi board share-open share-kakao share-sheet share-save relay; do
  I=0; case "$F" in share-*) I=3 ;; relay) I=1 ;; esac
```

(`for F in` 줄은 다른 세션이 값을 더했을 수 있다 — 그 값들은 두고 끝에 `relay` 만 더한다. `tests/navi.test.cjs` ⑤ 가 이 목록과 `FEATURES` 가 같은지 본다.)

- [ ] **Step 6: 통과를 확인한다**

Run:
```bash
node --test tests/relay.test.cjs tests/api-split.test.cjs tests/navi.test.cjs tests/feature-usage.test.cjs tests/ministry-view.test.cjs tests/sermon-agent.test.cjs 2>&1 | grep -E "^not ok|^# (pass|fail)"
python tools/preflight.py 2>&1 | tail -n 3
```
Expected: `not ok` 줄 없음 · `# fail 0`. `api-split` ①(relay.ts 가 `relayAction` 을 export) · ②(relay.ts 는 index.ts 를 안 들여온다) · ⑤(relay.ts 가 맨 이름 `db` 를 안 쓴다) 통과. preflight 끝 줄이 통과(preflight [1] 의 `node --check` 는 js 파일만 본다 — relay.ts 의 문법은 `tests/relay.test.cjs` ⑥ · ⑧ 이 vm 으로 본다).

- [ ] **Step 7: 커밋** — index.ts 는 공용 파일이라 내 헝크만.

```bash
git add supabase/functions/api/relay.ts tests/relay.test.cjs supabase/feature_log.sql tests/feature-log-smoke.sh
git diff supabase/functions/api/index.ts | grep -E '^[+-][^+-]' | head -40   # 내 다섯 자리(import · case 열 · RELAY_DEPS · relayOpen · "relay")만 있어야 한다
# 남의 헝크가 없으면:
git add supabase/functions/api/index.ts
# 섞였으면(위 출력에 내 것이 아닌 줄): SP=<이 세션 스크래치 폴더> 로
#   git diff supabase/functions/api/index.ts > "$SP/relay-index.patch" → 내 헝크만 남기고 → git apply --cached "$SP/relay-index.patch"
git diff --cached --stat
git diff --cached supabase/functions/api/index.ts | grep -cE '^\+[^+]'   # 더한 줄 수 — 남의 줄이 섞이지 않았는지 한 번 더
git commit -m "feat(릴레이): 서버 액션(모임) — relayAction 하나 · 문 relayOpen · 보호자 확인 · index.ts 배선 · 열람 기록 relay(문 닫힘 · 2026-12-02)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD
```

---

### Task 6: 액션(쓰기 · 관리)

**Files:**
- Modify: `supabase/functions/api/relay.ts` (처리 구간에 넷 + 멤버 문지기 · `RELAY_HANDLERS` 줄)
- Modify: `tests/relay.test.cjs` (⑨ — ⑦⑧ 블록 안 `// ── ⑨ 자리` 줄 바로 위)

**Interfaces:**
- Consumes (Task 1): `relayMatch(typed, body)` · `RELAY_LIMITS.claim`(3) · `relayName` · `relayCodeShow` · `relayCodeNew` · `RELAY_CODE_LEN`
- Consumes (Task 2 · SQL): `relay_claim(p_group, p_user, p_n)`(표 `run_id, idx, ch, vs, body, claimed_until`) · `relay_write(p_group, p_run, p_idx, p_user)` · `relay_next(p_group, p_user, p_book)` · `relay_manage(p_group, p_user, p_op, p_name, p_mid, p_code)` · raise `relay-active` · `relay-no-text`(`relay_start_run`) · 표 `relay_groups` · `relay_members` · `relay_runs` · `relay_cells` · `bible_text`
- Consumes (Task 5): `relayFront` · `relayRaised` · `relayRpcErr` · `relayBookArg` · `relayNewCode` · `RELAY_CODE_TRIES` · `RELAY_HANDLERS`
- Produces: 액션 넷 `relayClaim` · `relayWrite` · `relayNext` · `relayManage`(응답은 이름 표 그대로) · 처리 구간 안 `relayMemberErr(deps, group, uid)` · `RELAY_TYPED_MAX = 2000` · `RELAY_OPS`

**멤버 확인을 어디서 하나(한 곳으로 정함):**
- `relayClaim` · `relayWrite` — **TS 가 먼저 막는다**(`relayMemberErr`: 모임이 없으면 `not-member` · 닫혔으면 `closed-group` · 나갔거나 내보내졌으면 `not-member`). 까닭: `relay_claim` 은 표를 돌려줘 오류 코드를 실을 자리가 없고, `relay_write` 의 오류 열(`no-run|no-cell|taken|finished`)에는 `not-member` 가 없다. SQL 쪽이 같은 검사를 더 해도(두 겹) 답은 같다.
- `relayLeave` · `relayNext` · `relayManage` — **SQL 이 막는다**(`relay_leave`/`relay_next` 의 `not-member` · `relay_manage` 의 `not-owner`). TS 는 `group` 이 uuid 꼴인지만 본다(아니면 `not-member` · `relayManage` 는 `not-owner`).
- `relayWrite` 는 run 을 `id` **와** `group_id` 로 함께 찾는다 — 내 모임의 멤버가 남의 모임 run id 를 넣어도 `no-run`.

- [ ] **Step 1: 실패하는 시험을 쓴다** — `tests/relay.test.cjs` 의 `  // ── ⑨ 자리 — Task 6 이 이 줄 바로 위에 더한다 ──` 줄 **바로 위**에 그대로 넣는다(블록 안이라 `run` · `world` · `eqv` · `UID` · `GID` · `RUN` 을 그대로 쓴다).

```js
  // ── ⑨ 처리 함수(쓰기 · 관리) — Task 6 ──
  const BODY = '나의 하나님이 그리스도 예수 안에서 영광 가운데 그 풍성한 대로 너희 모든 쓸 것을 채우시리라';
  // 쓰기 세상 — 모임 열림 · 멤버 · run(내 모임 것만) · 칸 4:19 · 본문. o 로 한 칸씩 바꾼다(null 은 없음)
  function writeTables(o) {
    const x = o || {};
    return {
      relay_groups: () => ({ data: x.group === undefined ? { id: GID, closed_at: null } : x.group, error: null }),
      relay_members: () => ({ data: x.member === undefined ? { mid: 1 } : x.member, error: null }),
      relay_runs: (q) => ({ data: x.run === undefined ? (eqv(q, 'group_id') === GID && eqv(q, 'id') === RUN ? { id: RUN, book: 'phil' } : null) : x.run, error: null }),
      relay_cells: () => ({ data: x.cell === undefined ? { ch: 4, vs: 19 } : x.cell, error: null }),
      bible_text: (q) => ({ data: x.text === undefined ? (eqv(q, 'book') === 'phil' && eqv(q, 'ch') === 4 && eqv(q, 'vs') === 19 ? { body: BODY } : null) : x.text, error: null }),
    };
  }

  test('⑨ 열 액션 모두 처리 함수가 있다 · 모르는 이름은 DB 를 읽기 전에 bad-op', async () => {
    for (const name of J(relay().RELAY_ACTION_NAMES)) {
      const { r } = await run(name, { user_id: UID, group: GID }, { door: null });
      assert.deepEqual(r, { ok: false, error: 'closed' }, name + ' — 문이 닫혔는데 closed 가 아니다(처리 함수가 없어 bad-op 로 떨어졌나)');
    }
    const u = await run('relayNope', { user_id: UID });
    assert.deepEqual(u.r, { ok: false, error: 'bad-op' });
    assert.equal(u.calls.length, 0);
  });

  test('⑨ relayClaim · relayWrite — 멤버가 아니면(나감 · 내보내짐 · 없는 모임) rpc 전에 not-member · 닫힌 모임은 closed-group', async () => {
    for (const name of ['relayClaim', 'relayWrite']) {
      const body = { user_id: UID, group: GID, runId: RUN, idx: 1, typed: BODY };
      const a = await run(name, body, { tables: writeTables({ member: null }) });
      assert.deepEqual(a.r, { ok: false, error: 'not-member' }, name);
      assert.ok(!a.calls.some((c) => c.rpc), name + ' — 멤버가 아닌데 rpc 를 불렀다');
      const m = a.calls.find((c) => c.table === 'relay_members');
      assert.deepEqual(m.ops.filter((o) => o[0] !== 'select'), [['eq', 'group_id', GID], ['eq', 'user_id', UID], ['is', 'left_at', null], ['is', 'kicked_at', null]]);
      assert.deepEqual((await run(name, body, { tables: writeTables({ group: null }) })).r, { ok: false, error: 'not-member' }, name + ' 없는 모임');
      assert.deepEqual((await run(name, body, { tables: writeTables({ group: { id: GID, closed_at: '2026-12-01T00:00:00Z' } }) })).r, { ok: false, error: 'closed-group' }, name + ' 닫힌 모임');
      const bad = await run(name, Object.assign({}, body, { group: 'x' }), { tables: writeTables() });
      assert.deepEqual(bad.r, { ok: false, error: 'not-member' }, name + ' 모임 id 꼴');
      assert.ok(!bad.calls.some((c) => c.table === 'relay_groups'), name + ' — 꼴이 틀린 id 로 표를 읽었다');
    }
  });

  test('⑨ relayClaim — relay_claim(모임 · 나 · 3) · body 를 text 로 · idx 차례 · until 은 가장 늦은 시한 · 빈 결과면 finished', async () => {
    const rows = [
      { run_id: RUN, idx: 8, ch: 1, vs: 8, body: '셋째', claimed_until: '2026-12-02T01:30:00Z' },
      { run_id: RUN, idx: 6, ch: 1, vs: 6, body: '첫째', claimed_until: '2026-12-02T01:29:00Z' },
      { run_id: RUN, idx: 7, ch: 1, vs: 7, body: '둘째', claimed_until: '2026-12-02T01:31:00Z' },
    ];
    const { r } = await run('relayClaim', { user_id: UID, group: GID }, { tables: writeTables(), rpcs: { relay_claim: (a) => {
      assert.deepEqual(J(a), { p_group: GID, p_user: UID, p_n: 3 });
      return { data: rows, error: null };
    } } });
    assert.deepEqual(r, { ok: true, runId: RUN, until: '2026-12-02T01:31:00Z', verses: [
      { idx: 6, ch: 1, vs: 6, text: '첫째' }, { idx: 7, ch: 1, vs: 7, text: '둘째' }, { idx: 8, ch: 1, vs: 8, text: '셋째' }] });
    assert.deepEqual((await run('relayClaim', { user_id: UID, group: GID }, { tables: writeTables(), rpcs: { relay_claim: () => ({ data: [], error: null }) } })).r, { ok: false, error: 'finished' });
    // 남은 칸을 모두 다른 분이 맡고 있다(진행 중인 run 은 있다) — finished 가 아니라 빈 verses
    assert.deepEqual((await run('relayClaim', { user_id: UID, group: GID }, { tables: writeTables({ run: { id: RUN } }), rpcs: { relay_claim: () => ({ data: [], error: null }) } })).r, { ok: true, runId: RUN, until: '', verses: [] });
    await assert.rejects(run('relayClaim', { user_id: UID, group: GID }, { tables: writeTables(), rpcs: { relay_claim: () => ({ data: null, error: { message: 'boom' } }) } }), (e) => String(e && e.message) === 'boom');   // DB 오류는 PostgrestError 꼴(Error 가 아닌 객체)로 던져진다
  });

  test('⑨ relayWrite — 서버가 본문과 견준다 · 띄어쓰기 · 문장부호는 안 본다 · 틀리거나 너무 길면 mismatch(relay_write 를 안 부른다) · typed 는 rpc 에 안 실린다', async () => {
    const rpcs = { relay_write: () => ({ data: { ok: true, finished: false, written: 12, total: 104 }, error: null }) };
    const base = { user_id: UID, group: GID, runId: RUN, idx: 5 };
    const good = await run('relayWrite', Object.assign({}, base, { typed: BODY.split(' ').join('') + '.!' }), { tables: writeTables(), rpcs });
    assert.deepEqual(good.r, { ok: true, finished: false, written: 12, total: 104 });
    const w = good.calls.find((c) => c.rpc === 'relay_write');
    assert.deepEqual(w.args, { p_group: GID, p_run: RUN, p_idx: 5, p_user: UID }, 'relay_write 인자 — typed 가 실렸거나 이름이 다르다');
    assert.ok(!JSON.stringify(good.calls).includes('채우시리라'), '친 글이 DB 부름에 실렸다');
    const runs = good.calls.find((c) => c.table === 'relay_runs');
    assert.deepEqual(runs.ops.filter((o) => o[0] === 'eq'), [['eq', 'id', RUN], ['eq', 'group_id', GID]], 'run 을 모임과 함께 찾지 않는다(남의 모임 run 을 받아 준다)');
    const cells = good.calls.find((c) => c.table === 'relay_cells');
    assert.deepEqual(cells.ops.filter((o) => o[0] === 'eq'), [['eq', 'run_id', RUN], ['eq', 'idx', 5]]);
    for (const typed of ['나의 하나님이', BODY + ' 아멘', '', 'x'.repeat(2001), 5]) {
      const bad = await run('relayWrite', Object.assign({}, base, { typed }), { tables: writeTables(), rpcs });
      assert.deepEqual(bad.r, { ok: false, error: 'mismatch' }, String(typed).slice(0, 20));
      assert.ok(!bad.calls.some((c) => c.rpc), 'mismatch 인데 relay_write 를 불렀다');
    }
    const long = await run('relayWrite', Object.assign({}, base, { typed: 'x'.repeat(2001) }), { tables: writeTables(), rpcs });
    assert.ok(!long.calls.some((c) => c.table === 'bible_text'), '너무 긴 글을 본문과 견주러 갔다');
    assert.deepEqual((await run('relayWrite', Object.assign({}, base, { runId: 'x', typed: BODY }), { tables: writeTables(), rpcs })).r, { ok: false, error: 'no-run' });
    assert.deepEqual((await run('relayWrite', Object.assign({}, base, { typed: BODY }), { tables: writeTables({ run: null }), rpcs })).r, { ok: false, error: 'no-run' });
    for (const idx of [0, -1, 1.5, 'a', null, true]) {
      assert.deepEqual((await run('relayWrite', Object.assign({}, base, { idx, typed: BODY }), { tables: writeTables(), rpcs })).r, { ok: false, error: 'no-cell' }, String(idx));
    }
    assert.equal((await run('relayWrite', Object.assign({}, base, { idx: '5', typed: BODY }), { tables: writeTables(), rpcs })).r.ok, true, '문자열 숫자 idx');
    assert.deepEqual((await run('relayWrite', Object.assign({}, base, { typed: BODY }), { tables: writeTables({ cell: null }), rpcs })).r, { ok: false, error: 'no-cell' });
    assert.deepEqual((await run('relayWrite', Object.assign({}, base, { typed: BODY }), { tables: writeTables({ text: null }), rpcs })).r, { ok: false, error: 'no-cell' });
    for (const e of ['no-run', 'no-cell', 'taken', 'finished']) {
      assert.deepEqual((await run('relayWrite', Object.assign({}, base, { typed: BODY }), { tables: writeTables(), rpcs: { relay_write: () => ({ data: { ok: false, error: e }, error: null }) } })).r, { ok: false, error: e });
    }
    const fin = await run('relayWrite', Object.assign({}, base, { typed: BODY }), { tables: writeTables(), rpcs: { relay_write: () => ({ data: { ok: true, finished: true, written: 104, total: 104 }, error: null }) } });
    assert.deepEqual(fin.r, { ok: true, finished: true, written: 104, total: 104 });
  });

  test('⑨ relayNext — 책 꼴 검사 · relay_next 답 그대로 · raise relay-active 는 active · relay-no-text 는 book', async () => {
    const ok = await run('relayNext', { user_id: UID, group: GID, book: 'jonah' }, { rpcs: { relay_next: (a) => {
      assert.deepEqual(J(a), { p_group: GID, p_user: UID, p_book: 'jonah' });
      return { data: { ok: true, run_id: RUN }, error: null };
    } } });
    assert.deepEqual(ok.r, { ok: true, runId: RUN });
    assert.equal((await run('relayNext', { user_id: UID, group: GID, book: '1john' }, { rpcs: { relay_next: () => ({ data: { ok: true, run_id: RUN }, error: null }) } })).r.ok, true);
    for (const book of ['', 'Jonah', 'jo nah', 'x'.repeat(21), null]) {
      assert.deepEqual((await run('relayNext', { user_id: UID, group: GID, book })).r, { ok: false, error: 'book' }, String(book));
    }
    assert.deepEqual((await run('relayNext', { user_id: UID, group: 'x', book: 'jonah' })).r, { ok: false, error: 'not-member' });
    for (const e of ['not-member', 'active', 'book']) {
      assert.deepEqual((await run('relayNext', { user_id: UID, group: GID, book: 'jonah' }, { rpcs: { relay_next: () => ({ data: { ok: false, error: e }, error: null }) } })).r, { ok: false, error: e });
    }
    assert.deepEqual((await run('relayNext', { user_id: UID, group: GID, book: 'jonah' }, { rpcs: { relay_next: () => ({ data: null, error: { message: 'relay-active' } }) } })).r, { ok: false, error: 'active' });
    assert.deepEqual((await run('relayNext', { user_id: UID, group: GID, book: 'jonah' }, { rpcs: { relay_next: () => ({ data: null, error: { message: 'relay-no-text' } }) } })).r, { ok: false, error: 'book' });
    await assert.rejects(run('relayNext', { user_id: UID, group: GID, book: 'jonah' }, { rpcs: { relay_next: () => ({ data: null, error: { message: 'boom' } }) } }), (e) => String(e && e.message) === 'boom');   // DB 오류는 PostgrestError 꼴(Error 가 아닌 객체)로 던져진다
  });

  test('⑨ relayManage — op 넷 · rename 은 relayName · kick 은 mid 숫자 · recode 는 새 코드(code-taken 이면 다시) · 모임지기 검사는 SQL', async () => {
    const seen = [];
    const rp = (res) => ({ relay_manage: (a, n) => { seen.push(J(a)); return typeof res === 'function' ? res(n) : res; } });
    const OK = { data: { ok: true }, error: null };
    assert.deepEqual((await run('relayManage', { user_id: UID, group: GID, op: 'rename', name: ' 새  이름 ' }, { rpcs: rp(OK) })).r, { ok: true });
    assert.deepEqual(seen.pop(), { p_group: GID, p_user: UID, p_op: 'rename', p_name: '새 이름', p_mid: null, p_code: null });
    assert.deepEqual((await run('relayManage', { user_id: UID, group: GID, op: 'kick', mid: '7' }, { rpcs: rp(OK) })).r, { ok: true });
    assert.deepEqual(seen.pop(), { p_group: GID, p_user: UID, p_op: 'kick', p_name: null, p_mid: 7, p_code: null });
    assert.deepEqual((await run('relayManage', { user_id: UID, group: GID, op: 'close' }, { rpcs: rp(OK) })).r, { ok: true });
    assert.deepEqual(seen.pop(), { p_group: GID, p_user: UID, p_op: 'close', p_name: null, p_mid: null, p_code: null });
    seen.length = 0;
    const rc = await run('relayManage', { user_id: UID, group: GID, op: 'recode' }, { rpcs: rp((n) => (n < 2 ? { data: { ok: false, error: 'code-taken' }, error: null } : OK)) });
    assert.equal(seen.length, 2, '부딪힌 한 번 + 된 한 번');
    assert.notEqual(seen[0].p_code, seen[1].p_code, '다시 할 때 같은 코드');
    assert.equal(seen[1].p_code.length, 8);
    assert.deepEqual(rc.r, { ok: true, code: relay().relayCodeShow(seen[1].p_code) });
    seen.length = 0;
    const many = await run('relayManage', { user_id: UID, group: GID, op: 'recode' }, { rpcs: rp({ data: { ok: false, error: 'code-taken' }, error: null }) });
    assert.deepEqual(many.r, { ok: false, error: 'code-taken' });
    assert.equal(seen.length, 4);
    assert.deepEqual((await run('relayManage', { user_id: UID, group: GID, op: 'delete' })).r, { ok: false, error: 'bad-op' });
    assert.deepEqual((await run('relayManage', { user_id: UID, group: GID, op: 'rename', name: '' })).r, { ok: false, error: 'bad-name' });
    for (const mid of ['abc', 0, -3, 1.5, null, '']) {
      assert.deepEqual((await run('relayManage', { user_id: UID, group: GID, op: 'kick', mid })).r, { ok: false, error: 'no-member' }, String(mid));
    }
    assert.deepEqual((await run('relayManage', { user_id: UID, group: 'x', op: 'close' })).r, { ok: false, error: 'not-owner' });
    for (const e of ['not-owner', 'no-member', 'self']) {
      assert.deepEqual((await run('relayManage', { user_id: UID, group: GID, op: 'kick', mid: 3 }, { rpcs: rp({ data: { ok: false, error: e }, error: null }) })).r, { ok: false, error: e });
    }
  });

```

- [ ] **Step 2: 실패를 확인한다**

Run: `node --test tests/relay.test.cjs 2>&1 | grep -E "^not ok|^# (pass|fail)"`
Expected: ⑨ 여섯이 `not ok`(처리 함수가 없어 `bad-op` — 예: `relayClaim — 문이 닫혔는데 closed 가 아니다`) · ①~⑧ 은 통과 · `# fail 6`

- [ ] **Step 3: 구현** — relay.ts 의 `// 이름 → 처리 함수.` 주석 줄 **바로 위**에 아래 함수들을 넣고, 그 아래 `const RELAY_HANDLERS = { … };` 한 줄을 열 개짜리로 바꾼다(주석 줄의 「Task 6 에서 넷을 더한다」도 지운다).

```js
const RELAY_TYPED_MAX = 2000;   // 한 절을 친 글의 상한 — 가장 긴 절도 수백 자다. 넘으면 견주지 않고 mismatch
const RELAY_OPS = ["rename", "kick", "recode", "close"];

// 지금 이 모임의 멤버인가 — relayClaim · relayWrite 의 문지기(한 곳). "" 이면 멤버.
//   ⚠️ 이 둘의 멤버 확인은 TS 가 한다: relay_claim 은 표를 돌려줘 오류 코드를 실을 자리가 없고 relay_write 의 오류 열에는 not-member 가 없다.
//      relayLeave · relayNext · relayManage 는 SQL 함수가 not-member · not-owner 를 준다.
async function relayMemberErr(deps, group, uid) {
  if (!group) return "not-member";
  const g = await deps.db.from("relay_groups").select("id,closed_at").eq("id", group).maybeSingle();
  if (g.error) throw g.error;
  if (!g.data) return "not-member";
  if (g.data.closed_at) return "closed-group";
  const m = await deps.db.from("relay_members").select("mid")
    .eq("group_id", group).eq("user_id", uid).is("left_at", null).is("kicked_at", null).maybeSingle();
  if (m.error) throw m.error;
  return m.data ? "" : "not-member";
}

// 이어서 쓰기 — 다음 빈 3절(또는 시한 안에 이미 맡은 절)을 relay_claim 한 곳이 고른다. 화면은 절을 고르지 않는다
async function relayClaim(b, deps, f) {
  const group = deps.storeUid(b.group);
  const me = await relayMemberErr(deps, group, f.uid);
  if (me) return { ok: false, error: me };
  const r = await deps.db.rpc("relay_claim", { p_group: group, p_user: f.uid, p_n: RELAY_LIMITS.claim });
  if (r.error) throw r.error;
  const rows = (Array.isArray(r.data) ? r.data : []).slice().sort((x, y) => Number(x.idx) - Number(y.idx));
  if (!rows.length) {
    // ⚠️ 빈 결과가 곧 완주는 아니다 — 남은 칸을 다른 분들이 모두 맡아 쓰는 중일 수 있다(30분 맡김).
    //   진행 중인 run 이 있으면 ok + 빈 verses(화면 RL_ALL_TAKEN 「다른 분들이 맡아 쓰고 계세요」) · 없을 때만 finished.
    const a = await deps.db.from("relay_runs").select("id").eq("group_id", group).is("finished_at", null).maybeSingle();
    if (a.error) throw a.error;
    if (a.data) return { ok: true, runId: a.data.id, until: "", verses: [] };
    return { ok: false, error: "finished" };
  }
  let until = "";
  for (const x of rows) {
    const t = String(x.claimed_until || "");
    if (t && (!until || Date.parse(t) > Date.parse(until))) until = t;
  }
  return {
    ok: true, runId: rows[0].run_id, until,
    verses: rows.map((x) => ({ idx: Number(x.idx), ch: Number(x.ch), vs: Number(x.vs), text: String(x.body || "") })),
  };
}

// 한 절 쓰기 — 서버가 칸의 책 · 장 · 절로 본문을 찾아 relayMatch 로 견준 뒤에만 relay_write. typed 는 어디에도 남기지 않는다
async function relayWrite(b, deps, f) {
  const group = deps.storeUid(b.group);
  const me = await relayMemberErr(deps, group, f.uid);
  if (me) return { ok: false, error: me };
  const runId = deps.storeUid(b.runId);
  if (!runId) return { ok: false, error: "no-run" };
  const idx = typeof b.idx === "number" || typeof b.idx === "string" ? Number(b.idx) : NaN;
  if (!Number.isInteger(idx) || idx < 1) return { ok: false, error: "no-cell" };
  const typed = typeof b.typed === "string" ? b.typed : "";
  if (!typed || typed.length > RELAY_TYPED_MAX) return { ok: false, error: "mismatch" };
  const run = await deps.db.from("relay_runs").select("id,book").eq("id", runId).eq("group_id", group).maybeSingle();
  if (run.error) throw run.error;
  if (!run.data) return { ok: false, error: "no-run" };
  const cell = await deps.db.from("relay_cells").select("ch,vs").eq("run_id", runId).eq("idx", idx).maybeSingle();
  if (cell.error) throw cell.error;
  if (!cell.data) return { ok: false, error: "no-cell" };
  const text = await deps.db.from("bible_text").select("body")
    .eq("book", run.data.book).eq("ch", cell.data.ch).eq("vs", cell.data.vs).maybeSingle();
  if (text.error) throw text.error;
  if (!text.data) return { ok: false, error: "no-cell" };
  if (!relayMatch(typed, String(text.data.body || ""))) return { ok: false, error: "mismatch" };
  const r = await deps.db.rpc("relay_write", { p_group: group, p_run: runId, p_idx: idx, p_user: f.uid });
  if (r.error) throw r.error;
  const err = relayRpcErr(r.data);
  if (err) return { ok: false, error: err };
  return { ok: true, finished: r.data.finished === true, written: Number(r.data.written) || 0, total: Number(r.data.total) || 0 };
}

// 완주한 모임이 다음 책을 시작 — 멤버 확인 · 진행 중 확인은 relay_next 가 한다
async function relayNext(b, deps, f) {
  const group = deps.storeUid(b.group);
  if (!group) return { ok: false, error: "not-member" };
  const book = relayBookArg(b.book);
  if (!book) return { ok: false, error: "book" };
  const r = await deps.db.rpc("relay_next", { p_group: group, p_user: f.uid, p_book: book });
  if (r.error) {
    const k = relayRaised(r.error);
    if (k) return { ok: false, error: k };
    throw r.error;
  }
  const err = relayRpcErr(r.data);
  return err ? { ok: false, error: err } : { ok: true, runId: r.data.run_id };
}

// 모임지기 — rename(이름) · kick(멤버 번호 mid) · recode(새 초대 코드 — 옛 링크가 막힌다) · close. 모임지기인지는 relay_manage 가 본다
async function relayManage(b, deps, f) {
  const group = deps.storeUid(b.group);
  if (!group) return { ok: false, error: "not-owner" };
  const op = String(b.op == null ? "" : b.op);
  if (RELAY_OPS.indexOf(op) < 0) return { ok: false, error: "bad-op" };
  let name = null;
  let mid = null;
  if (op === "rename") {
    name = relayName(typeof b.name === "string" ? b.name : "");
    if (!name) return { ok: false, error: "bad-name" };
  }
  if (op === "kick") {
    mid = typeof b.mid === "number" || typeof b.mid === "string" ? Number(b.mid) : NaN;
    if (!Number.isSafeInteger(mid) || mid < 1) return { ok: false, error: "no-member" };
  }
  const tries = op === "recode" ? RELAY_CODE_TRIES : 1;
  for (let i = 0; i < tries; i++) {
    const code = op === "recode" ? relayNewCode() : null;
    const r = await deps.db.rpc("relay_manage", { p_group: group, p_user: f.uid, p_op: op, p_name: name, p_mid: mid, p_code: code });
    if (r.error) throw r.error;
    const err = relayRpcErr(r.data);
    if (!err) return op === "recode" ? { ok: true, code: relayCodeShow(code) } : { ok: true };
    if (err !== "code-taken") return { ok: false, error: err };
  }
  return { ok: false, error: "code-taken" };
}

```

바꿀 두 줄(주석 + `RELAY_HANDLERS`):

```js
// 이름 → 처리 함수. ⚠️ RELAY_ACTION_NAMES 와 같은 열이어야 한다 — tests/relay.test.cjs ⑨ 가 맞댄다.
const RELAY_HANDLERS = { relayHome, relayBooks, relayCreate, relayPeek, relayJoin, relayLeave, relayClaim, relayWrite, relayNext, relayManage };
```

- [ ] **Step 4: 통과를 확인한다**

Run:
```bash
node --test tests/relay.test.cjs tests/api-split.test.cjs 2>&1 | grep -E "^not ok|^# (pass|fail)"
python tools/preflight.py 2>&1 | tail -n 3
```
Expected: `not ok` 없음 · `# fail 0` · preflight 통과.

- [ ] **Step 5: 커밋** — 이번에는 index.ts 를 건드리지 않는다.

```bash
git add supabase/functions/api/relay.ts tests/relay.test.cjs
git diff --cached --stat     # 두 파일뿐
git commit -m "feat(릴레이): 서버 액션(쓰기 · 관리) — 절 맡기기 · 서버 견주기 쓰기(친 글 저장 안 함) · 다음 책 · 모임지기 넷(문 닫힘 · 2026-12-02)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD
```

---

### Task 7: 개발 배포 · 동시성 · 한 바퀴 · 스모크

**Files:**
- Create: `tests/relay-smoke.sh` (개발 · 운영 공용 · 읽기만)
- Create: `tests/relay-e2e.dev.sh` (개발 전용 · 쓰기 — 끝에 지운다)
- Create: `tests/relay-concurrency.dev.sh` (개발 전용 · SQL 로 동시에 `relay_claim`)
- 개발에만: api 함수 배포 · `app_config.relayOpen = "on"`

**Interfaces:**
- Consumes: Task 2(개발 DB 의 표 · 함수 아홉) · Task 3(개발 DB 의 룻기 · 요나 본문 — `bible_text`) · Task 5 · 6(커밋된 `relay.ts` · `index.ts`)
- Consumes(저장소에 이미 있는 값): 개발 함수 주소 `https://ktpwthwqzgcqcrmsafdo.supabase.co/functions/v1/api` · 개발 공개 키 `sb_publishable_eJKP6u95IU9_DBXTvnvYBA_-yGCf-0Y` · 운영 `https://xnomlgydifiqiybervtf.supabase.co/functions/v1/api` · `sb_publishable_oLtieT_jw7Gjb8etEsy0jw_thBaDjl-`(둘 다 `tests/ministry-view-smoke.sh` · `tests/edu-e2e.dev.sh` 와 같은 값 — `js/config.js` 의 공개 값)
- Produces: 개발에서 열린 문(구역 3 의 화면 점검이 이 문을 쓴다) · Task 13 이 운영에서 다시 돌리는 `tests/relay-smoke.sh`

⚠️ 에이전트 셸은 변수를 잇지 않는다 — 아래 명령 블록마다 첫 줄에 `export SP=<이 세션 스크래치 폴더 절대 경로>` 를 둔다. 개발 link 폴더는 `$SP/supa-dev`(스킬 `sql-migrate` ⑤ — 저장소 뿌리에서 `supabase link` 를 바꾸지 않는다).
⚠️ 개발 DB · 함수 배포는 **한 번에 한 세션**(전역 지침). 다른 세션이 개발에 배포 중이면 기다린다.

- [ ] **Step 1: 읽기 스모크를 쓴다** — `tests/relay-smoke.sh`

```bash
#!/usr/bin/env bash
# ✍️ 릴레이 성경쓰기 — 읽기 전용 스모크(개발 · 운영 공용). 쓰기는 하지 않는다.
#   bash tests/relay-smoke.sh                       개발
#   EVT_ENV=prod bash tests/relay-smoke.sh          운영(⚠️ 친구 허락 뒤 — Task 13)
#   RL_UID=<users.id> bash tests/relay-smoke.sh     있는 계정 하나로 relayHome 대답도 본다
#                                                   (문 "on" — ok · 멤버 칸 여섯 / 그 밖 — closed · "test" 서버의 시험 참여자면 RL_TESTER=1)
# 문 값(relayOpen)은 getConfig 로 읽어 기대값을 고른다 — "on" 이면 열린 대답, 그 밖(없음 · "test" · 빈 값 · 키를 모르는 옛 판)은 closed.
# ⚠️ [1]~[6] 응답 어디에도 uuid 꼴(8-4-4-4-12)이 없어야 한다 — 책 목록 · 오류 · 엿보기는 id 를 싣지 않는다.
# ⚠️ 본문에 한글을 넣지 않는다(curl 이 깨뜨린다).
set -u
if [ "${EVT_ENV:-dev}" = "prod" ]; then
  BASE="https://xnomlgydifiqiybervtf.supabase.co/functions/v1/api"
  KEY="sb_publishable_oLtieT_jw7Gjb8etEsy0jw_thBaDjl-"
else
  BASE="https://ktpwthwqzgcqcrmsafdo.supabase.co/functions/v1/api"
  KEY="sb_publishable_eJKP6u95IU9_DBXTvnvYBA_-yGCf-0Y"
fi
OUT=$(mktemp)
trap 'rm -f "$OUT"' EXIT
call() {
  curl -s -X POST "$BASE" -H "Content-Type: application/json" \
    -H "apikey: $KEY" -H "Authorization: Bearer $KEY" -d "$1"
}
# 응답을 uuid 검사 파일에도 모은다
rcall() { local r; r=$(call "$1"); printf '%s\n' "$r" >> "$OUT"; printf '%s' "$r"; }
pass=0; fail=0
chk() { if [ "$2" = "$3" ]; then echo "  o $1 = $2"; pass=$((pass+1)); else echo "  X $1 = $2  (기대 $3)"; fail=$((fail+1)); fi; }
py() { PYTHONIOENCODING=utf-8 python -c "import sys,json; d=json.loads(sys.stdin.read() or '{}'); print($1)"; }

DOOR=$(call '{"action":"getConfig","key":"relayOpen"}' | py "d.get('value') if d.get('ok') else 'unknown'")
echo "문 relayOpen = $DOOR (${EVT_ENV:-dev})"
OPEN=0; [ "$DOOR" = "on" ] && OPEN=1

echo "[1] relayBooks(사람 없이)"
r=$(rcall '{"action":"relayBooks"}')
if [ "$OPEN" = 1 ]; then
  chk "ok" "$(echo "$r" | py "d.get('ok')")" "True"
  chk "칸 이름" "$(echo "$r" | py "sorted({k for x in d.get('books',[]) for k in x})")" "['book', 'short', 'title', 'verseCount']"
  chk "책이 하나 이상" "$(echo "$r" | py "len(d.get('books',[]))>0")" "True"
else
  chk "닫힘" "$(echo "$r" | py "d.get('error')")" "closed"
fi

echo "[2] relayHome user_id 없음 → no-user(문과 상관없이)"
chk "error" "$(rcall '{"action":"relayHome"}' | py "d.get('error')")" "no-user"

echo "[3] relayHome 없는 계정(시험 참여자 아님)"
r=$(rcall '{"action":"relayHome","user_id":"00000000-0000-4000-8000-000000000000"}')
if [ "$OPEN" = 1 ]; then chk "error" "$(echo "$r" | py "d.get('error')")" "no-user"
else chk "error(닫힌 서버)" "$(echo "$r" | py "d.get('error')")" "closed"; fi

echo "[4] relayPeek 꼴이 틀린 코드 · 없는 코드"
r1=$(rcall '{"action":"relayPeek","code":"x"}')
r2=$(rcall '{"action":"relayPeek","code":"ZZZZ-ZZZZ"}')
if [ "$OPEN" = 1 ]; then
  chk "꼴" "$(echo "$r1" | py "d.get('error')")" "bad-code"
  chk "없음" "$(echo "$r2" | py "d.get('error')")" "no-code"
else
  chk "꼴(닫힌 서버)" "$(echo "$r1" | py "d.get('error')")" "closed"
  chk "없음(닫힌 서버)" "$(echo "$r2" | py "d.get('error')")" "closed"
fi

echo "[5] relayClaim · relayWrite user_id 없음 → no-user"
chk "claim" "$(rcall '{"action":"relayClaim","group":"00000000-0000-4000-8000-000000000000"}' | py "d.get('error')")" "no-user"
chk "write" "$(rcall '{"action":"relayWrite","runId":"x","idx":1,"typed":"abc"}' | py "d.get('error')")" "no-user"

echo "[6] 응답에 uuid 꼴이 없다"
chk "uuid 수" "$(PYTHONIOENCODING=utf-8 python -c "import re,sys; print(len(re.findall('[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}', open(sys.argv[1], encoding='utf-8').read())))" "$OUT")" "0"

if [ -n "${RL_UID:-}" ]; then
  echo "[7] relayHome 있는 계정(RL_UID)"
  r=$(call "{\"action\":\"relayHome\",\"user_id\":\"$RL_UID\"}")
  if [ "$OPEN" = 1 ] || [ "${RL_TESTER:-0}" = 1 ]; then
    chk "ok" "$(echo "$r" | py "d.get('ok')")" "True"
    chk "멤버 칸은 여섯 안에서" "$(echo "$r" | py "sorted({k for g in d.get('groups',[]) for m in g['members'] for k in m} - {'mid','name','label','count','today','me'})")" "[]"
    chk "user_id 가 응답에 없다" "$(printf '%s' "$r" | grep -c -e 'user_id' -e "$RL_UID")" "0"
  else
    chk "닫힌 서버" "$(echo "$r" | py "d.get('error')")" "closed"
  fi
else
  echo "[7] RL_UID 가 없어 있는 계정 검사는 건너뜀"
fi
echo "통과 $pass · 실패 $fail"
[ "$fail" = "0" ]
```

- [ ] **Step 2: 한 바퀴 시험을 쓴다** — `tests/relay-e2e.dev.sh`

```bash
#!/usr/bin/env bash
# ✍️ 릴레이 성경쓰기 — 개발 DB 끝까지 한 바퀴(쓰기 포함). ⚠️ 개발 전용: users 가 200 이상이면 멈춘다.
#   bash tests/relay-e2e.dev.sh                (E2E_WORKDIR=<개발 link 폴더> 를 주면 그 폴더를 쓴다 · 없으면 임시로 link)
# 준비: supabase CLI 로그인 · 개발에 supabase/relay.sql(Task 2) · 룻기 · 요나 본문(Task 3) · api 개발 배포(Task 7 Step 5).
# 하는 일: relayOpen 을 "on" 으로(끝나면 원래대로) · 시험 계정 셋(어른 A · 어른 B · 보호자 확인 없는 초등부 K)을 SQL 로 만들고
#   relayBooks → relayCreate(룻기) → relayPeek(로그인 없이) → B relayJoin → relayHome → relayClaim(3절 · 겹치지 않음 · 다시 불러도 같은 절)
#   → relayWrite(본문 그대로 · 띄어쓰기 빼고 문장부호 더함 · 다른 절 · 틀린 글 · 남이 맡은 칸) → 남은 칸을 SQL 로 쓴 것으로 → 마지막 절 → finished
#   → relayNext(요나) → relayManage(rename · recode · kick) → relayLeave(마지막 분 → 모임 닫힘). 끝에 시험 모임 · 계정을 지운다.
# ⚠️ curl 본문에 한글을 넣지 않는다(curl 이 깨뜨린다). 본문을 치는 relayWrite 는 파이썬이 ASCII JSON(한글은 유니코드 이스케이프)으로
#    파일에 써서 --data-binary @파일 로 보낸다. 모임 이름도 영문. SQL(supabase CLI 인자)의 한글은 괜찮다(tests/duty-e2e.dev.sh 와 같은 길).
set -u
REF=ktpwthwqzgcqcrmsafdo
BASE="https://$REF.supabase.co/functions/v1/api"
KEY="sb_publishable_eJKP6u95IU9_DBXTvnvYBA_-yGCf-0Y"

W="${E2E_WORKDIR:-}"
if [ -z "$W" ]; then
  W=$(mktemp -d); mkdir -p "$W/supabase"
  supabase --workdir "$W" link --project-ref "$REF" >/dev/null 2>&1 || { echo "link 실패"; exit 2; }
fi
TMP=$(mktemp -d)

# SQL 한 줄 -> 첫 행 첫 칸(없으면 빈 문자열)
sq() {
  supabase --workdir "$W" db query --linked "$1" 2>/dev/null | PYTHONIOENCODING=utf-8 python -c '
import json, sys
t = sys.stdin.read()
try:
    d, _ = json.JSONDecoder().raw_decode(t[t.index("{"):])
except ValueError:
    print(""); sys.exit(0)
r = d.get("rows") or []
v = list(r[0].values())[0] if r else ""
print("" if v is None else v)
'
}
sx() { supabase --workdir "$W" db query --linked "$1" >/dev/null 2>&1; }
call() { curl -s -X POST "$BASE" -H "Content-Type: application/json" -H "apikey: $KEY" -H "Authorization: Bearer $KEY" -d "$1"; }
callf() { curl -s -X POST "$BASE" -H "Content-Type: application/json" -H "apikey: $KEY" -H "Authorization: Bearer $KEY" --data-binary @"$1"; }
jqn() {
  PYTHONIOENCODING=utf-8 python -c '
import json, sys
d = json.load(sys.stdin)
print(eval(sys.argv[1]))
' "$1" <<< "$2"
}
# relayWrite 본문 파일 — $1 맡은 절 응답 파일 · $2 user_id · $3 group · $4 쓸 idx · $5 본문을 가져올 idx · $6 꾸밈(asis|squash|wrong) · $7 낼 파일
wbody() {
  PYTHONIOENCODING=utf-8 python - "$@" <<'PY'
import json, sys
f, uid, grp, idx, src, mode, out = sys.argv[1:8]
d = json.load(open(f, encoding="utf-8"))
v = {int(x["idx"]): x["text"] for x in d["verses"]}
t = v[int(src)]
if mode == "squash":
    t = t.replace(" ", "") + "!!"
if mode == "wrong":
    t = "abc"
body = {"action": "relayWrite", "user_id": uid, "group": grp, "runId": d["runId"], "idx": int(idx), "typed": t}
open(out, "w", encoding="ascii").write(json.dumps(body, ensure_ascii=True))
PY
}
pass=0; fail=0
chk() { if [ "$2" = "$3" ]; then echo "  PASS $1 = $2"; pass=$((pass+1)); else echo "  FAIL $1 = $2 (expected $3)"; fail=$((fail+1)); fi; }

N=$(sq "select count(*) from users")
if [ -z "$N" ] || [ "$N" -ge 200 ]; then echo "users=$N — 개발이 아닌 것 같다. 중단."; rm -rf "$TMP"; exit 2; fi
for bk in ruth jonah; do
  c=$(sq "select count(*) from bible_text where book='$bk'")
  if [ -z "$c" ] || [ "$c" -lt 1 ]; then echo "개발에 $bk 본문이 없다 — Task 3 본문 SQL 을 개발에 먼저"; rm -rf "$TMP"; exit 2; fi
done
RUTH_N=$(sq "select count(*) from bible_text where book='ruth'")
echo "dev users=$N · ruth=$RUTH_N"

OLD_STATE=""; OLD_VAL=""; TAG=""; G=""
cleanup() {
  [ -n "$G" ] && sx "delete from relay_groups where id='$G'"
  if [ -n "$TAG" ]; then
    sx "delete from relay_groups where name like 'e2e$TAG%'"
    sx "delete from users where identity_key like 'relaye2e|$TAG|%'"
  fi
  if [ "$OLD_STATE" = "missing" ]; then sx "delete from app_config where key='relayOpen'"
  elif [ "$OLD_STATE" = "had" ]; then sx "update app_config set value='$OLD_VAL'::jsonb where key='relayOpen'"; fi
  rm -rf "$TMP"
}
trap cleanup EXIT

if [ "$(sq "select count(*) from app_config where key='relayOpen'")" = "0" ]; then OLD_STATE=missing
else OLD_VAL=$(sq "select value::text from app_config where key='relayOpen'"); OLD_STATE=had; fi
echo "relayOpen 원래: $OLD_STATE $OLD_VAL"
sx "insert into app_config(key,value) values('relayOpen','\"on\"'::jsonb) on conflict (key) do update set value='\"on\"'::jsonb"

TAG=r$RANDOM
UA=$(sq "insert into users(identity_key,type,gu,mok,name) values ('relaye2e|$TAG|a','교구','relaye2e','1','rlA$TAG') returning id")
UB=$(sq "insert into users(identity_key,type,gu,mok,name) values ('relaye2e|$TAG|b','교구','relaye2e','2','rlB$TAG') returning id")
UK=$(sq "insert into users(identity_key,type,bu,grade,name) values ('relaye2e|$TAG|k','교회학교','초등부','3','rlK$TAG') returning id")
if [ -z "$UA" ] || [ -z "$UB" ] || [ -z "$UK" ]; then echo "시험 계정을 못 만들었다"; exit 2; fi

echo "1) 사람"
chk "user_id 없음" "$(jqn 'd.get("error")' "$(call '{"action":"relayHome"}')")" "no-user"
chk "없는 계정" "$(jqn 'd.get("error")' "$(call '{"action":"relayHome","user_id":"00000000-0000-4000-8000-000000000000"}')")" "no-user"

echo "2) relayBooks"
B=$(call "{\"action\":\"relayBooks\",\"user_id\":\"$UA\"}")
chk "ok" "$(jqn 'd.get("ok")' "$B")" "True"
chk "칸 이름" "$(jqn 'sorted({k for x in d["books"] for k in x})' "$B")" "['book', 'short', 'title', 'verseCount']"
chk "룻기 절 수 = 본문 줄 수" "$(jqn '[x["verseCount"] for x in d["books"] if x["book"]=="ruth"]' "$B")" "[$RUTH_N]"
chk "요나 있음" "$(jqn 'any(x["book"]=="jonah" for x in d["books"])' "$B")" "True"

echo "3) relayCreate"
chk "어린 부서(보호자 확인 없음) → guardian" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayCreate\",\"user_id\":\"$UK\",\"name\":\"e2e${TAG}k\",\"book\":\"ruth\"}")")" "guardian"
chk "빈 이름 → bad-name" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayCreate\",\"user_id\":\"$UA\",\"name\":\"   \",\"book\":\"ruth\"}")")" "bad-name"
chk "없는 책 → book" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayCreate\",\"user_id\":\"$UA\",\"name\":\"e2e${TAG}x\",\"book\":\"nope\"}")")" "book"
C=$(call "{\"action\":\"relayCreate\",\"user_id\":\"$UA\",\"name\":\"e2e$TAG\",\"book\":\"ruth\"}")
chk "만들기 ok" "$(jqn 'd.get("ok")' "$C")" "True"
G=$(jqn 'd.get("groupId") or ""' "$C")
CODE=$(jqn 'd.get("code") or ""' "$C")
chk "코드 꼴 XXXX-XXXX" "$(jqn 'len(d.get("code",""))==9 and d["code"][4]=="-"' "$C")" "True"
if [ -z "$G" ]; then echo "모임을 못 만들어 멈춘다: $C"; exit 1; fi

echo "4) relayPeek(로그인 없이)"
P=$(call "{\"action\":\"relayPeek\",\"code\":\"$CODE\"}")
chk "ok" "$(jqn 'd.get("ok")' "$P")" "True"
chk "칸 이름" "$(jqn 'sorted(d["group"].keys())' "$P")" "['closed', 'full', 'members', 'name', 'title']"
chk "이름" "$(jqn 'd["group"]["name"]' "$P")" "e2e$TAG"
chk "인원" "$(jqn 'd["group"]["members"]' "$P")" "1"
chk "멤버 이름이 없다" "$(printf '%s' "$P" | grep -c "rlA$TAG")" "0"

echo "5) relayJoin(소문자 코드도 된다)"
LC=$(printf '%s' "$CODE" | tr 'A-Z' 'a-z')
J1=$(call "{\"action\":\"relayJoin\",\"user_id\":\"$UB\",\"code\":\"$LC\"}")
chk "B ok" "$(jqn 'd.get("ok")' "$J1")" "True"
chk "같은 모임" "$(jqn 'd.get("groupId")' "$J1")" "$G"
chk "처음" "$(jqn 'd.get("already")' "$J1")" "False"
chk "다시 → already" "$(jqn 'd.get("already")' "$(call "{\"action\":\"relayJoin\",\"user_id\":\"$UB\",\"code\":\"$CODE\"}")")" "True"
chk "어린 부서 → guardian" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayJoin\",\"user_id\":\"$UK\",\"code\":\"$CODE\"}")")" "guardian"

echo "6) relayHome"
H=$(call "{\"action\":\"relayHome\",\"user_id\":\"$UA\"}")
chk "모임 하나" "$(jqn 'len(d["groups"])' "$H")" "1"
chk "모임지기" "$(jqn 'd["groups"][0]["owner"]' "$H")" "True"
chk "멤버 둘" "$(jqn 'len(d["groups"][0]["members"])' "$H")" "2"
chk "멤버 칸 여섯" "$(jqn 'sorted({k for m in d["groups"][0]["members"] for k in m})' "$H")" "['count', 'label', 'me', 'mid', 'name', 'today']"
chk "진행 중 책" "$(jqn 'd["groups"][0]["run"]["book"]' "$H")" "ruth"
chk "전체 절" "$(jqn 'd["groups"][0]["run"]["total"]' "$H")" "$RUTH_N"
chk "코드 보이는 꼴" "$(jqn 'd["groups"][0]["code"]' "$H")" "$CODE"
chk "user_id 가 응답에 없다" "$(printf '%s' "$H" | grep -c -e "$UA" -e "$UB" -e 'user_id' -e 'identity_key')" "0"

echo "7) relayClaim — 3절씩 · 겹치지 않음 · 다시 불러도 같은 절"
call "{\"action\":\"relayClaim\",\"user_id\":\"$UB\",\"group\":\"$G\"}" > "$TMP/cB.json"
call "{\"action\":\"relayClaim\",\"user_id\":\"$UA\",\"group\":\"$G\"}" > "$TMP/cA.json"
chk "B 맡은 절" "$(jqn '[v["idx"] for v in d["verses"]]' "$(cat "$TMP/cB.json")")" "[1, 2, 3]"
chk "A 맡은 절" "$(jqn '[v["idx"] for v in d["verses"]]' "$(cat "$TMP/cA.json")")" "[4, 5, 6]"
chk "시한 있음" "$(jqn 'bool(d.get("until"))' "$(cat "$TMP/cB.json")")" "True"
chk "B 다시 → 같은 절" "$(jqn '[v["idx"] for v in d["verses"]]' "$(call "{\"action\":\"relayClaim\",\"user_id\":\"$UB\",\"group\":\"$G\"}")")" "[1, 2, 3]"
chk "멤버 아님(K) → not-member" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayClaim\",\"user_id\":\"$UK\",\"group\":\"$G\"}")")" "not-member"
RUN=$(jqn 'd["runId"]' "$(cat "$TMP/cB.json")")

echo "8) relayWrite"
wbody "$TMP/cB.json" "$UB" "$G" 1 1 asis "$TMP/w1.json"
chk "본문 그대로 → ok" "$(jqn '(d.get("ok"), d.get("written"), d.get("finished"))' "$(callf "$TMP/w1.json")")" "(True, 1, False)"
wbody "$TMP/cB.json" "$UB" "$G" 2 2 squash "$TMP/w2.json"
chk "띄어쓰기 빼고 문장부호 더함 → ok" "$(jqn 'd.get("written")' "$(callf "$TMP/w2.json")")" "2"
wbody "$TMP/cB.json" "$UB" "$G" 3 1 asis "$TMP/w3.json"
chk "다른 절 본문 → mismatch" "$(jqn 'd.get("error")' "$(callf "$TMP/w3.json")")" "mismatch"
wbody "$TMP/cB.json" "$UB" "$G" 3 3 wrong "$TMP/w4.json"
chk "틀린 글 → mismatch" "$(jqn 'd.get("error")' "$(callf "$TMP/w4.json")")" "mismatch"
chk "두 번 눌러도 ok" "$(jqn 'd.get("ok")' "$(callf "$TMP/w1.json")")" "True"
wbody "$TMP/cB.json" "$UA" "$G" 3 3 asis "$TMP/w5.json"
chk "남이 맡은 칸 → taken" "$(jqn 'd.get("error")' "$(callf "$TMP/w5.json")")" "taken"
chk "쓴 칸 둘(DB)" "$(sq "select count(*) from relay_cells where run_id='$RUN' and written_at is not null")" "2"

echo "9) 완주 — 남은 칸을 SQL 로 쓴 것으로 하고 마지막 절을 A 가 쓴다"
TOTAL=$(sq "select count(*) from relay_cells where run_id='$RUN'")
sx "update relay_cells set written_by='$UA', written_at=now(), claimed_by=null, claimed_until=null where run_id='$RUN' and written_at is null and idx < $TOTAL"
call "{\"action\":\"relayClaim\",\"user_id\":\"$UA\",\"group\":\"$G\"}" > "$TMP/cL.json"
chk "A 가 받은 것은 마지막 절 하나" "$(jqn '[v["idx"] for v in d["verses"]]' "$(cat "$TMP/cL.json")")" "[$TOTAL]"
wbody "$TMP/cL.json" "$UA" "$G" "$TOTAL" "$TOTAL" asis "$TMP/wL.json"
chk "완주" "$(jqn '(d.get("ok"), d.get("finished"), d.get("written")==d.get("total"))' "$(callf "$TMP/wL.json")")" "(True, True, True)"
chk "run 끝 표시(DB)" "$(sq "select count(*) from relay_runs where id='$RUN' and finished_at is not null")" "1"
chk "더 맡을 절 없음 → finished" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayClaim\",\"user_id\":\"$UB\",\"group\":\"$G\"}")")" "finished"
chk "첫 화면 — 진행 중 없음 · 완주 하나" "$(jqn '(d["groups"][0]["run"], len(d["groups"][0]["finished"]))' "$(call "{\"action\":\"relayHome\",\"user_id\":\"$UA\"}")")" "(None, 1)"

echo "10) relayNext"
NX=$(call "{\"action\":\"relayNext\",\"user_id\":\"$UB\",\"group\":\"$G\",\"book\":\"jonah\"}")
chk "다음 책(요나) ok" "$(jqn 'd.get("ok")' "$NX")" "True"
NRUN=$(jqn 'd.get("runId") or ""' "$NX")
chk "요나 칸 수 = 본문 줄 수" "$(sq "select count(*) from relay_cells where run_id='$NRUN'")" "$(sq "select count(*) from bible_text where book='jonah'")"
chk "진행 중이면 → active" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayNext\",\"user_id\":\"$UA\",\"group\":\"$G\",\"book\":\"ruth\"}")")" "active"
chk "멤버 아님 → not-member" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayNext\",\"user_id\":\"$UK\",\"group\":\"$G\",\"book\":\"ruth\"}")")" "not-member"

echo "11) relayManage"
chk "모임지기 아님 → not-owner" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayManage\",\"user_id\":\"$UB\",\"group\":\"$G\",\"op\":\"rename\",\"name\":\"e2e${TAG}b\"}")")" "not-owner"
chk "이름 바꾸기" "$(jqn 'd.get("ok")' "$(call "{\"action\":\"relayManage\",\"user_id\":\"$UA\",\"group\":\"$G\",\"op\":\"rename\",\"name\":\"e2e${TAG}b\"}")")" "True"
chk "바뀐 이름(DB)" "$(sq "select name from relay_groups where id='$G'")" "e2e${TAG}b"
NEWCODE=$(jqn 'd.get("code") or ""' "$(call "{\"action\":\"relayManage\",\"user_id\":\"$UA\",\"group\":\"$G\",\"op\":\"recode\"}")")
chk "새 코드" "$([ -n "$NEWCODE" ] && [ "$NEWCODE" != "$CODE" ] && echo yes || echo no)" "yes"
chk "옛 코드 → no-code" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayPeek\",\"code\":\"$CODE\"}")")" "no-code"
H3=$(call "{\"action\":\"relayHome\",\"user_id\":\"$UA\"}")
AMID=$(jqn '[m["mid"] for m in d["groups"][0]["members"] if m["me"]][0]' "$H3")
BMID=$(jqn '[m["mid"] for m in d["groups"][0]["members"] if not m["me"]][0]' "$H3")
chk "나를 내보내기 → self" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayManage\",\"user_id\":\"$UA\",\"group\":\"$G\",\"op\":\"kick\",\"mid\":$AMID}")")" "self"
chk "B 내보내기" "$(jqn 'd.get("ok")' "$(call "{\"action\":\"relayManage\",\"user_id\":\"$UA\",\"group\":\"$G\",\"op\":\"kick\",\"mid\":$BMID}")")" "True"
chk "내보낸 분이 새 코드로 → kicked" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayJoin\",\"user_id\":\"$UB\",\"code\":\"$NEWCODE\"}")")" "kicked"
chk "내보낸 분의 첫 화면에서 모임이 빠짐" "$(jqn 'len(d["groups"])' "$(call "{\"action\":\"relayHome\",\"user_id\":\"$UB\"}")")" "0"
chk "내보낸 분은 절을 못 맡는다" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayClaim\",\"user_id\":\"$UB\",\"group\":\"$G\"}")")" "not-member"

echo "12) relayLeave — 마지막 한 분이 나가면 모임이 닫힌다"
chk "멤버 아님 → not-member" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayLeave\",\"user_id\":\"$UK\",\"group\":\"$G\"}")")" "not-member"
chk "A 나가기" "$(jqn 'd.get("ok")' "$(call "{\"action\":\"relayLeave\",\"user_id\":\"$UA\",\"group\":\"$G\"}")")" "True"
chk "모임 닫힘(DB)" "$(sq "select count(*) from relay_groups where id='$G' and closed_at is not null")" "1"
chk "A 첫 화면 비었다" "$(jqn 'len(d["groups"])' "$(call "{\"action\":\"relayHome\",\"user_id\":\"$UA\"}")")" "0"
chk "엿보기 — closed" "$(jqn 'd["group"]["closed"]' "$(call "{\"action\":\"relayPeek\",\"code\":\"$NEWCODE\"}")")" "True"

echo "통과 $pass · 실패 $fail"
[ "$fail" = "0" ]
```

- [ ] **Step 3: 동시성 시험을 쓴다** — `tests/relay-concurrency.dev.sh`

```bash
#!/usr/bin/env bash
# ✍️ 릴레이 성경쓰기 — 절 맡기기(relay_claim) 동시성 · **개발에서만**.
#   쓰는 법: WORK=<개발을 link 한 스크래치 폴더> bash tests/relay-concurrency.dev.sh
#   하는 일: SQL 로 시험 모임 하나 · run 하나(룻기 앞 30절 = 칸 30) · 시험 계정 열하나(모두 멤버)를 만들고,
#            ① 열 명이 PAR 개씩 동시에 relay_claim(3절)을 불러 받은 칸이 겹치지 않는지(1~30 이 꼭 한 번씩)
#            ② 칸이 다 맡겨지면 열한 번째 분은 빈 결과 ③ 같은 분이 다시 부르면 같은 칸
#            ④ 한 분의 시한을 과거로 돌리면 그 칸이 다시 나간다 ⑤ 쓴 칸은 시한이 지나도 다시 안 나간다 를 본다.
#   겹침을 진짜로 만드는 법: relay_claim 결과 줄마다 pg_sleep(HOLD/3초)을 붙여(같은 문장 — 잠금을 쥔 채) 기다린다.
#            for update skip locked 라 뒤 호출은 기다리지 않고 다음 빈 칸을 가져가야 한다. 시작 시각이 HOLD 안에 겹친 짝 수를 센다(1 이상이어야 시험이 뜻이 있다).
#   ⚠️ supabase CLI 한 번이 DB 연결 하나 — 한꺼번에 많이 띄우면 임시 로그인 연결이 거절된다(tests/edu-concurrency.dev.sh 실측). PAR 개(기본 5)씩.
#   ⚠️ 시험 줄은 끝에 지운다(모임 이름 relayconc · 계정 identity_key relayconc|…). 개발에 룻기 본문(Task 3)이 있어야 한다.
set -euo pipefail
: "${WORK:?WORK=<개발 link 폴더>}"
q() { supabase --workdir "$WORK" db query --linked "$1" 2>&1; }
# 첫 행 첫 칸(없으면 빈 문자열)
q1() {
  q "$1" | PYTHONIOENCODING=utf-8 python -c '
import json, sys
t = sys.stdin.read()
try:
    d, _ = json.JSONDecoder().raw_decode(t[t.index("{"):])
except ValueError:
    print(""); sys.exit(0)
r = d.get("rows") or []
v = list(r[0].values())[0] if r else ""
print("" if v is None else v)
'
}
USERS=$(q1 "select count(*) from users")
if [ -z "$USERS" ] || [ "$USERS" -ge 200 ]; then echo "users=$USERS — 운영 같다(또는 못 읽음). 멈춘다"; exit 1; fi
RUTH=$(q1 "select count(*) from bible_text where book='ruth'")
if [ -z "$RUTH" ] || [ "$RUTH" -lt 30 ]; then echo "개발에 룻기 본문이 없다 — Task 3 본문 SQL 을 개발에 먼저"; exit 1; fi
TMP=$(mktemp -d)
cleanup() {   # 실패해도 시험 줄을 지운다(모임 → 멤버 · run · 칸은 cascade)
  q "delete from relay_groups where name='relayconc'; delete from users where identity_key like 'relayconc|%'" >/dev/null 2>&1 || true
  rm -rf "$TMP"
}
trap cleanup EXIT
cleanup; TMP=$(mktemp -d)

G=$(q1 "insert into relay_groups(name, invite_code) values ('relayconc', 'ZZRLCONC') returning id")
[ -n "$G" ] || { echo "모임을 못 만들었다"; exit 1; }
q "insert into users(identity_key,type,gu,mok,name) select 'relayconc|'||i, '교구', 'relayconc', '9', 'rc'||i from generate_series(1,11) i on conflict do nothing" >/dev/null
q "insert into relay_members(group_id, user_id) select '$G', id from users where identity_key like 'relayconc|%'" >/dev/null
R=$(q1 "insert into relay_runs(group_id, book) values ('$G', 'ruth') returning id")
[ -n "$R" ] || { echo "run 을 못 만들었다"; exit 1; }
q "insert into relay_cells(run_id, idx, ch, vs) select '$R', rn, ch, vs from (select ch, vs, row_number() over (order by ch, vs) as rn from bible_text where book='ruth') t where rn <= 30" >/dev/null
[ "$(q1 "select count(*) from relay_cells where run_id='$R'")" = "30" ] || { echo "칸 30 을 못 만들었다"; exit 1; }
[ "$(q1 "select count(*) from relay_members where group_id='$G'")" = "11" ] || { echo "멤버 열하나를 못 넣었다"; exit 1; }

uid() { echo "(select id from users where identity_key='relayconc|$1')"; }
PAR=${PAR:-5}
HOLD=${HOLD:-3}   # 잠금을 쥐고 기다리는 초(결과 세 줄에 나눠 잔다)
claim() {   # $1 = 계정 번호 · $2 = 결과 파일
  local t
  for t in 1 2 3 4 5 6 7 8; do
    q "select c.idx, extract(epoch from statement_timestamp()) as t_start from relay_claim('$G', $(uid "$1"), 3) c cross join lateral (select pg_sleep(case when c.idx is null then 0 else $HOLD / 3.0 end)) s order by c.idx" >"$2" || true
    if grep -qE 'ConnectTempRole|Failed to connect' "$2"; then sleep 1; continue; fi
    return 0
  done
}
T0=$(date +%s)
for i in $(seq 1 10); do
  while [ "$(jobs -rp | wc -l)" -ge "$PAR" ]; do sleep 0.2; done
  claim "$i" "$TMP/c$i.json" &
done
wait
T1=$(date +%s)

RES=$(PYTHONIOENCODING=utf-8 python - "$TMP" "$HOLD" <<'PY'
import json, os, sys
tmp, hold = sys.argv[1], float(sys.argv[2])
def rows(p):
    t = open(p, encoding="utf-8", errors="replace").read()
    try:
        d, _ = json.JSONDecoder().raw_decode(t[t.index("{"):])
    except ValueError:
        return None
    return d.get("rows")
idx, starts, bad = [], [], []
for i in range(1, 11):
    r = rows(os.path.join(tmp, "c%d.json" % i))
    if r is None or len(r) != 3:
        bad.append(i)
        continue
    idx += [int(x["idx"]) for x in r]
    starts.append(float(r[0]["t_start"]))
over = sum(1 for a in range(len(starts)) for b in range(a + 1, len(starts)) if abs(starts[a] - starts[b]) < hold)
ok = not bad and sorted(idx) == list(range(1, 31))
print("ok=%s bad=%s dup=%d got=%d overlap=%d" % (ok, bad, len(idx) - len(set(idx)), len(set(idx)), over))
PY
)
echo "① 동시에 열 번: $RES · 전체 $((T1 - T0))초"
FAIL=0
case "$RES" in ok=True*) ;; *) echo "  X 받은 칸이 겹치거나 빠졌다"; FAIL=1 ;; esac
OVER=$(printf '%s' "$RES" | sed -n 's/.*overlap=\([0-9]*\).*/\1/p')
[ "${OVER:-0}" -ge 1 ] || { echo "  X 동시에 돈 짝이 없다 — PAR · HOLD 를 키워 다시"; FAIL=1; }

C11=$(q1 "select count(*) from relay_claim('$G', $(uid 11), 3)")
echo "② 칸이 다 맡겨진 뒤 열한 번째: $C11 줄"; [ "$C11" = "0" ] || FAIL=1

MINE1=$(q1 "select string_agg(idx::text, ',' order by idx) from relay_cells where run_id='$R' and claimed_by=$(uid 1)")
AGAIN1=$(q1 "select string_agg(idx::text, ',' order by idx) from relay_claim('$G', $(uid 1), 3)")
echo "③ 1번이 다시: $AGAIN1 (맡은 것 $MINE1)"; [ -n "$MINE1" ] && [ "$AGAIN1" = "$MINE1" ] || FAIL=1

OLD2=$(q1 "select string_agg(idx::text, ',' order by idx) from relay_cells where run_id='$R' and claimed_by=$(uid 2)")
q "update relay_cells set claimed_until = now() - interval '1 minute' where run_id='$R' and claimed_by=$(uid 2)" >/dev/null
GOT11=$(q1 "select string_agg(idx::text, ',' order by idx) from relay_claim('$G', $(uid 11), 3)")
echo "④ 2번 시한을 지나게 한 뒤 열한 번째: $GOT11 (2번이 맡았던 것 $OLD2)"; [ -n "$OLD2" ] && [ "$GOT11" = "$OLD2" ] || FAIL=1

q "update relay_cells set written_by=claimed_by, written_at=now(), claimed_until = now() - interval '1 minute' where run_id='$R' and claimed_by=$(uid 11)" >/dev/null
C2=$(q1 "select count(*) from relay_claim('$G', $(uid 2), 3)")
echo "⑤ 쓴 칸은 시한이 지나도 다시 안 나간다: 2번이 받은 $C2 줄"; [ "$C2" = "0" ] || FAIL=1

if [ "$FAIL" = "0" ]; then echo "통과 — 겹침 없음 · 다 맡겨지면 빈 결과 · 같은 분은 같은 칸 · 시한이 지나면 다시 · 쓴 칸은 안 나감"
else echo "실패"; exit 1; fi
```

- [ ] **Step 4: 배포 전 실패를 확인한다** — 개발 함수가 아직 옛 판이라 릴레이 액션을 모른다.

```bash
bash tests/relay-smoke.sh 2>&1 | tail -n 4
```
Expected: `문 relayOpen = unknown (dev)`(옛 판은 `relayOpen` 키를 모른다) · `[1] 닫힘 = None  (기대 closed)` 같은 `X` 줄 · `통과 … · 실패 N`(N ≥ 1) · 종료코드 1.

- [ ] **Step 5: 개발에 배포한다** (스킬 `fn-deploy` ① — 가드가 막으면 우회하지 않는다)

```bash
export SP=<이 세션 스크래치 폴더 절대 경로>
git fetch origin && git status -sb | head -1        # 「behind」 가 보이면 git merge origin/main 부터(남의 커밋 안 된 변경이 걸리면 멈추고 친구에게)
git status --porcelain -- supabase/functions/api    # 비어 있어야 한다
python tools/deploy-fn.py api --dev --allow-ahead
```
Expected: 「경고 — origin/main 과 다르지만 --allow-ahead 로 개발에 올린다」 · 더해지는 액션 열(`relayHome` … `relayManage`) · 빠지는 액션 없음 · 배포 성공.

⚠️ 막혔을 때:
- **「커밋 안 된 변경 · 추적 안 된 파일」**이 남의 것(공유 체크아웃의 다른 세션)이면 내 커밋만 담은 worktree 에서 올린다 — 가드는 **스크립트가 있는 나무**를 올린다(스킬 `fn-deploy` 0):
```bash
export SP=<이 세션 스크래치 폴더 절대 경로>
git worktree add "$SP/relay-wt" HEAD
python "$SP/relay-wt/tools/deploy-fn.py" api --dev --allow-ahead
git worktree remove "$SP/relay-wt"
```
- **「origin/main 보다 뒤처짐」** — `--allow-ahead` 로도 못 푼다. `git merge origin/main` 뒤 다시(Task 5 · 6 시험을 한 번 더 돌린다).
- **「빠지는 액션」**이 찍히면 낡은 나무다 — 올리지 않는다.

- [ ] **Step 6: 개발 link 폴더 · 문 열기(개발만)**

```bash
export SP=<이 세션 스크래치 폴더 절대 경로>
[ -d "$SP/supa-dev/supabase" ] || { mkdir -p "$SP/supa-dev" && (cd "$SP/supa-dev" && supabase init --force && supabase link --project-ref ktpwthwqzgcqcrmsafdo); }
supabase --workdir "$SP/supa-dev" db query --linked "select count(*) as n from users"     # 스물 남짓 = 개발 · 사백이 넘으면 운영 → 멈춘다
supabase --workdir "$SP/supa-dev" db query --linked "insert into app_config(key,value) values ('relayOpen','\"on\"'::jsonb) on conflict (key) do update set value = excluded.value"
curl -s -X POST "https://ktpwthwqzgcqcrmsafdo.supabase.co/functions/v1/api" -H "Content-Type: application/json" \
  -H "apikey: sb_publishable_eJKP6u95IU9_DBXTvnvYBA_-yGCf-0Y" -H "Authorization: Bearer sb_publishable_eJKP6u95IU9_DBXTvnvYBA_-yGCf-0Y" \
  -d '{"action":"getConfig","key":"relayOpen"}'
```
Expected: users `n` 이 200 미만 · 마지막 줄 `{"ok":true,"value":"on"}`.
⚠️ 이 값은 **개발에만** 넣는다. 운영 `relayOpen` 은 Task 14 · 15(친구 허락 뒤).

- [ ] **Step 7: 스모크 · 한 바퀴 · 동시성을 돌린다** (서로 다른 시험 줄을 쓰지만 개발 DB 를 함께 쓰므로 **차례로**)

```bash
export SP=<이 세션 스크래치 폴더 절대 경로>
bash tests/relay-smoke.sh 2>&1 | tail -n 3
E2E_WORKDIR="$SP/supa-dev" bash tests/relay-e2e.dev.sh 2>&1 | grep -E "FAIL|^통과"
WORK="$SP/supa-dev" bash tests/relay-concurrency.dev.sh 2>&1 | tail -n 7
```
Expected:
- 스모크 `문 relayOpen = on (dev)` · `[6] uuid 수 = 0` · `통과 10 · 실패 0`
- 한 바퀴 `FAIL` 줄 없음 · `통과 65 · 실패 0`
- 동시성 `① 동시에 열 번: ok=True bad=[] dup=0 got=30 overlap=…`(overlap ≥ 1) · ②~⑤ 그대로 · 마지막 줄 `통과 — 겹침 없음 · …`

실패하면: 응답이 `{"error":"…"}`(500)이면 SQL 함수 이름 · 인자가 이름 표와 다른 것이다(Task 2 를 본다) · `kicked` 가 아니고 `already` 가 오거나 내보낸 분의 첫 화면에 모임이 남으면 `relay_join` · `relay_home` 의 `kicked_at` 처리를 Task 2 에서 고친다 · 동시성 `dup>0` 이면 `relay_claim` 의 `for update skip locked` 를 본다. 고친 뒤 이 Step 을 처음부터.
끝난 뒤 시험 줄이 남지 않았는지: `supabase --workdir "$SP/supa-dev" db query --linked "select (select count(*) from relay_groups where name like 'e2e%' or name='relayconc') as g, (select count(*) from users where identity_key like 'relaye2e|%' or identity_key like 'relayconc|%') as u"` → `g 0 · u 0`.

- [ ] **Step 8: 커밋** — 시험 스크립트 셋만(개발 DB 의 문 · 배포는 커밋할 것이 없다).

```bash
python tools/preflight.py 2>&1 | tail -n 2
git add tests/relay-smoke.sh tests/relay-e2e.dev.sh tests/relay-concurrency.dev.sh
git diff --cached --stat     # 세 파일뿐
git commit -m "test(릴레이): 개발 한 바퀴 · 절 맡기기 동시성 · 읽기 스모크 — 개발 api 배포 · relayOpen 개발만 on(2026-12-02)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD
```
⚠️ 푸시는 이 Task 에서 하지 않는다(push = 배포 — 운영 반영은 Task 13).

---

### Task 8: 앱 배선 — 문 · 지연 파일 · 첫 화면 단추 · 「함께」 · 초대 링크 · api.js (문 닫힌 채)

> 이 Task 는 `app.js`·`js/api.js`(공용 파일)만 고친다. 화면 파일 `js/relay.js` 는 아직 없다 — 문이 닫혀 단추가 안 보이니 괜찮고, 누르면 `withLazyJs` 가 받기를 실패해 한 줄 안내가 뜬다. 화면 확인은 Task 12.
> ⚠️ 교회 생활 확인 번호(`lifeEnter`)는 걸지 않는다(Global Constraints).
> **설계와 다른 점: 첫 화면 줄의 진행 숫자는 뒤로**(첫 화면을 그릴 때 자료가 없다) — 설계 ②-1 「모임이 있으면 첫 화면 줄 오른쪽에 62/104」는 이번에 넣지 않는다.

**Files:**
- Modify: `app.js` (아홉 자리 — 아래 Step 3 의 ①~⑨)
- Modify: `js/api.js` (메서드 열)
- Create: `tests/relay-front.test.cjs` (배선 시험 · Task 9 가 이어 붙인다)
- Modify: `tests/home-groups.test.cjs` (「함께」 기대값 두 줄)
- Modify: `tools/preflight.py` (`PURE_TESTS` 한 줄)

**Interfaces:**
- Consumes:
  - (Task 1) `supabase/functions/api/relay.ts` 순수 구간 `// ── 릴레이 성경쓰기 — 순수 함수 (여기부터) ──` ~ `(여기까지)` 의 `relayCodeNorm` · `relayNorm` · `relayMatch` · `relayCodeShow` · `RELAY_LIMITS` · `RELAY_CODE_LEN` — **시험만** 읽는다(vm).
  - (Task 5·6) api 액션 열(`relayHome` … `relayManage`) · `getConfig("relayOpen")`(index.ts `PUBLIC_CONFIG_KEYS`) · `featureLog` 의 `relay`(index.ts `FEATURES`).
  - (기존 app.js) `loadUser()` · `withLazyJs(name, fn)` · `lazyJsSoon(name)` · `logFeature(feature, item)` · `appAlert(msg)` · `ministryTesterCached()` · `readPushMark()` · `renderSummary()` · `LAZY_JS` · `HA_GROUPS` · `HA_ROW_ICON` · `HA_ICON.keyboard`(있음 — `toggle-card-input` 가 쓴다) · `promptOpenExternal()` · `kakaoCloseWhenHidden(ua)` · `PLAY_APP_ID`.
  - (기존 js/api.js) `supaCall(action, payload)` — ⚠️ 응답에 `error` 가 있으면 `Error(코드)` 로 **던진다**(`e.message` = 코드 · `e.data` = 응답). `{ok:false, error:"mismatch"}` 도 `.then` 이 아니라 `.catch` 로 온다.
- Produces (app.js 전역):
  - `RELAY_KEY = "relayOpen:v1"` · `relayCached() → "on"|"test"|""` · `refreshRelayOpen()` · `relayVisible() → boolean`
  - `RELAY_INVITE_KEY = "relay-invite"` · `relayCodeNormClient(raw) → string` · `relayTakeInvite()` · `relayInviteMaybeOpen()`
  - `LAZY_JS.relay = { src: "js/relay.js", fn: "renderRelayHome" }` · 첫 화면 단추 `#open-relay`(「함께」 끝 · 아이콘 `keyboard`)
  - app.js 가 부르는 `js/relay.js` 전역은 둘뿐 — `renderRelayHome()`(단추) · `openRelayJoin(code)`(초대) — 둘 다 `typeof … === "function"` 으로 지킨다.
- Produces (js/api.js): `relayHome(user_id)` · `relayBooks(user_id)`(사람을 싣는다 — 문이 `"test"` 일 때 서버가 시험 참여자를 가른다 · 이름 표) · `relayCreate(user_id, name, book)` · `relayPeek(user_id, code)` · `relayJoin(user_id, code)` · `relayLeave(user_id, group)` · `relayClaim(user_id, group)` · `relayWrite(user_id, group, runId, idx, typed)` · `relayNext(user_id, group, book)` · `relayManage(user_id, group, op, extra)`(extra = `{name}` 또는 `{mid}` — 그 둘만 싣는다).

**확인해 둔 사실(계획을 쓸 때 코드로 본 것):**
- 주소의 `?` 뒤를 지우는 자리는 모두 `routeAfterLoad` 안 `readPushMark()` **아래**다 — `readHomePreviewParam`·`getNaviPreview` 등은 제 칸만, `getPassagesPreview`·`getPsalmPreview`·`getSongPreview`·`getDeepLinkVerseNo`·`getWidgetTarget`·`getPreviewKind`·`firstLogin`(맨 끝 `maybeShowIntro` 안)은 **통째로** 지운다. `readPushMark` 는 `from` 만 지운다. `loadVerses` 는 주소를 안 건드린다. 그래서 `relayTakeInvite()` 는 `readPushMark();` 바로 다음 줄.
- 카톡 안 브라우저 넘김(`promptOpenExternal`)은 **`?relay=` 를 지킨다** — 맨 아래 시작 차례가 `if (!routeKakaoCard()) promptOpenExternal();` → `loadVerses();` 라 `relayTakeInvite` 가 지우기 전에 돌고, `hostPath = url.replace(/^https?:\/\//, "")`(질의 그대로)로 플레이 앱 intent 를 만들며, 아이폰은 `kakaotalk://web/openExternal?url=` + `encodeURIComponent(url)`(통째로)이다. `routeKakaoCard` 는 `kk=1` 이 없으면 아무것도 안 한다(초대 링크에는 `kk=1` 을 붙이지 않는다 — 이름 표). 시험 ⑧ 이 vm 으로 확인한다.
- 첫 화면이 떠 있는지는 `document.querySelector(".todo-go")` 로 본다(`refreshMinistryTester` 가 쓰는 표식 · 모든 첫 화면 꼴에 있다).

- [ ] **Step 1: 실패하는 시험을 쓴다** — `tests/relay-front.test.cjs` (새 파일 · 전부)

```js
// ✍️ 릴레이 성경쓰기 — 화면 쪽 시험(2026-12-02 · 설계 docs/superpowers/specs/2026-12-02-relay-bible-writing-design.md)
//
//   node --test tests/relay-front.test.cjs
//
// ⚠️ 꾸러미를 쓰지 않는다(node:test·node:assert·node:fs·node:path·node:vm 뿐) — tools/preflight.py 가 배포 앞 그물에 건다.
//
// 무엇을 지키나
//   ① app.js 배선 — 지연 파일 · 문 갱신 · 첫 화면 단추 · 「함께」 묶음 · 줄 아이콘 · 누름(열람 기록 · 확인 번호 문 없음) · typeof
//   ② 문 — "on" 모두 · "test" 🧪 만 · 그 밖(빈 값 · 없음 · "true" · 모르는 값 · 막힌 저장소)은 닫힘 · 못 받으면 캐시 그대로
//   ③ 초대 링크 — ?relay= 를 routeAfterLoad 맨 앞(readPushMark 바로 뒤)에서 다듬어 담고 그 칸만 지운다 · 다듬기 = 서버 relayCodeNorm
//   ④ 초대 열기 — 로그인 · 문 · 첫 화면일 때만 · 한 번만 · 못 불러오면 한 줄
//   ⑤ 카톡 안 브라우저 넘김이 ?relay= 를 지킨다
//   ⑥ js/api.js 메서드 열 — 액션 이름 · body 칸(계획서 이름 표 그대로)
//   ⑦ (Task 9) js/relay.js 순수 함수 — 따라 치기 표시 · 서버 relayNorm/relayMatch 와 같은 결과 · 오류 말 · 상한 숫자
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const read = (...f) => fs.readFileSync(path.join(__dirname, '..', ...f), 'utf8').replace(/\r\n/g, '\n');
const APP = read('app.js');
const API = read('js', 'api.js');
const J = (x) => JSON.parse(JSON.stringify(x));   // 다른 realm(vm) 의 객체를 견줄 때
// 주석을 뗀 코드 — 줄 맨 앞 「//」 · 빈칸 뒤 「//」 만(「https://」 는 앞이 빈칸이 아니라 남는다 · tests/lazy-load.test.cjs 와 같은 꼴)
const codeOnly = (t) => t.split('\n').map((l) => l.replace(/(^|\s)\/\/.*$/, '')).join('\n');
const wordRe = (n) => new RegExp('(?<![A-Za-z0-9_$."\'])' + n + '(?![A-Za-z0-9_$:"\'])');
// app.js 에서 함수 하나를 떼어 온다 — 줄 맨 앞 「function 이름(」부터 줄 맨 앞 「}」까지
function fnSrc(name) {
  const m = new RegExp('\\n((?:async )?function ' + name + '\\([^)]*\\) \\{[\\s\\S]*?\\n\\})').exec(APP);
  assert.ok(m, name + ' 를 app.js 에서 못 찾았다');
  return m[1];
}
function constLine(name) {
  const m = new RegExp('\\nconst ' + name + ' = [^\\n]*;').exec(APP);
  assert.ok(m, 'const ' + name + ' 를 app.js 에서 못 찾았다');
  return m[0].slice(1);
}
// 서버 relay.ts 의 순수 구간(Task 1) — export 를 떼고 vm 에서(tests/relay.test.cjs 와 같은 꼴)
let _srv = null;
function srv() {
  if (_srv) return _srv;
  const SRC = read('supabase', 'functions', 'api', 'relay.ts');
  const s = SRC.indexOf('// ── 릴레이 성경쓰기 — 순수 함수 (여기부터) ──'), e = SRC.indexOf('// ── 릴레이 성경쓰기 — 순수 함수 (여기까지) ──');
  assert.ok(s >= 0 && e > s, 'relay.ts 순수 구간 표식을 못 찾았다(Task 1 이 먼저다)');
  _srv = vm.runInContext(SRC.slice(s, e).replace(/^export /gm, '') +
    '\n;({ relayNorm, relayMatch, relayCodeNorm, relayCodeShow, RELAY_LIMITS, RELAY_CODE_LEN })', vm.createContext({}));
  return _srv;
}
const memStore = (init) => {
  const m = new Map(Object.entries(init || {}));
  return { map: m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};

test('① 앱 배선 — 지연 파일 · 문 갱신 · 첫 화면 단추 · 「함께」 · 줄 아이콘 · 누름(열람 기록 · 확인 번호 문 없음) · typeof', () => {
  assert.match(APP, /\n  relay: \{ src: "js\/relay\.js", fn: "renderRelayHome" \},/, 'LAZY_JS 에 relay 가 없다');
  assert.match(APP, /\nconst RELAY_KEY = "relayOpen:v1";\n/);
  const RA = fnSrc('routeAfterLoad');
  assert.match(RA, /refreshMinistryView\(\);[^\n]*\n\s*refreshRelayOpen\(\);/, 'refreshRelayOpen 이 refreshMinistryView 옆에 없다');
  const RS = fnSrc('renderSummary');
  assert.match(RS, /id="open-pilsa">[^\n]*\n\s*\$\{relayVisible\(\) \? '<button class="summary-help" id="open-relay">✍️ 릴레이 성경쓰기<\/button>' : ""\}/, '첫 화면 단추가 필사 옆에 없다');
  assert.match(RS, /maybeAutumnPopup\(\);[^\n]*\n\s*relayInviteMaybeOpen\(\);[^\n]*\n\}$/, '첫 화면을 그린 끝에서 초대를 보지 않는다');
  assert.match(APP, /\{ title: "함께", ids: \["open-board", "open-prayer", "open-pilsa", "open-relay"\] \}/, '「함께」 끝에 open-relay 가 없다');
  assert.match(APP, /\n  "open-relay": "keyboard",/, 'HA_ROW_ICON 에 없다');
  assert.match(APP, /\n  keyboard: "M/, 'HA_ICON 에 keyboard 가 없다');
  const b0 = APP.indexOf('const b = document.getElementById("open-relay");'), b1 = APP.indexOf('lazyJsSoon("relay");', b0);
  assert.ok(b0 > 0 && b1 > b0, '누름 배선(또는 미리 받기)이 없다');
  const click = APP.slice(b0, b1);
  assert.ok(click.includes('logFeature("relay", 1);'), '열기 기록(feature_log relay · item 1)');
  assert.ok(click.includes('withLazyJs("relay", () => {') && click.includes('if (typeof renderRelayHome === "function") renderRelayHome();') && click.includes('appAlert('), '지연 · typeof · 못 불러오면 한 줄');
  assert.ok(!click.includes('lifeEnter'), '확인 번호 문은 걸지 않는다(연락처를 받지 않는 「함께」 기능)');
  const m = /function refreshRelayOpen\(\) \{[\s\S]*?\n\}/.exec(APP);
  assert.ok(m && /d\.value === "on" \|\| d\.value === "test"/.test(m[0]) && /relayInviteMaybeOpen\(\);/.test(m[0]) && /renderSummary\(\);/.test(m[0]), 'refreshRelayOpen — on/test 만 담고, 값이 바뀌었고 첫 화면이면 다시 그린다 · 아니면 초대를 한 번 더 본다');
  assert.ok(!/js\/relay\.js/.test(read('index.html')), 'index.html 이 지연 파일을 처음부터 받는다 — 지연이어야 한다(docs/notes/lazy-load.md)');
  // js/relay.js 의 화면 함수는 app.js 가 typeof 로만 부른다(첫 화면에서는 아직 없다)
  const code = codeOnly(APP).split('\n');
  for (const nm of ['renderRelayHome', 'openRelayJoin', 'renderRelayCreate', 'openRelayInvite', 'renderRelayGroup', 'renderRelayManage', 'renderRelayWrite', 'renderRelayDone'])
    for (const l of code) if (wordRe(nm).test(l) && !l.includes('fn: "' + nm + '"'))
      assert.ok(l.includes('typeof ' + nm + ' === "function"'), nm + ' — typeof 로 지키지 않았다: ' + l.trim());
});

// 문 — relayCached · refreshRelayOpen · relayVisible 을 떼어 가짜 저장소 · 가짜 api 로
function gateCtx(stored, tester, home) {
  const ls = memStore(stored === undefined ? {} : { 'relayOpen:v1': stored });
  const ctx = { localStorage: ls, ministryTesterCached: () => tester, calls: 0, renders: 0,
    document: { querySelector: (s) => (home && s === '.todo-go' ? {} : null) } };   // 첫 화면이 떠 있나(refreshRelayOpen 이 본다)
  ctx.relayInviteMaybeOpen = () => { ctx.calls++; };
  ctx.renderSummary = () => { ctx.renders++; };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(constLine('RELAY_KEY') + '\n' + fnSrc('relayCached') + '\n' + fnSrc('refreshRelayOpen') + '\n' + fnSrc('relayVisible'), ctx);
  return { ctx, ls };
}

test('② 문 — "on" 모두 · "test" 🧪 시험 참여자만 · 그 밖(빈 값 · 없음 · 문자열 "true" · 모르는 값 · 막힌 저장소)은 닫힘', () => {
  const vis = (stored, tester) => gateCtx(stored, tester).ctx.relayVisible();
  assert.equal(vis('on', false), true);
  assert.equal(vis('test', true), true);
  assert.equal(vis('test', false), false, '시험 참여자가 아니면 닫힘');
  for (const v of [undefined, '', 'true', 'ON', 'open', '1']) assert.equal(vis(v, true), false, String(v) + ' — 닫힘이어야');
  const { ctx } = gateCtx('on', true);
  ctx.localStorage.getItem = () => { throw new Error('blocked'); };
  assert.equal(ctx.relayVisible(), false, '저장소가 막혔으면(모름) 닫힘');
});

test('② refreshRelayOpen — "on"/"test" 만 담는다 · 못 받으면 캐시 그대로 · 값이 바뀌었고 첫 화면이면 그 자리에서 다시 그린다 · 아니면 초대 열기를 한 번 더 본다', async () => {
  const run = async (stored, reply, home) => {
    const { ctx, ls } = gateCtx(stored, false, home);
    ctx.api = { getConfig: (k) => { assert.equal(k, 'relayOpen'); return reply(); } };
    ctx.refreshRelayOpen();
    await new Promise((r) => setImmediate(r));
    return [ls.map.has('relayOpen:v1') ? ls.map.get('relayOpen:v1') : null, ctx.calls, ctx.renders];
  };
  assert.deepEqual(await run(undefined, () => Promise.resolve({ value: 'test' })), ['test', 1, 0]);
  assert.deepEqual(await run('test', () => Promise.resolve({ value: 'on' })), ['on', 1, 0]);
  assert.deepEqual(await run('on', () => Promise.resolve({ value: 'true' })), ['', 1, 0], '문자열 "true" 는 닫힘');
  assert.deepEqual(await run('on', () => Promise.resolve({ value: null })), ['', 1, 0], '값이 없으면 닫힘');
  assert.deepEqual(await run('on', () => Promise.reject(new Error('net'))), ['on', 0, 0], '못 받으면 캐시를 그대로 둔다');
  // 여는 날 첫 실행 — 캐시가 없던 기기가 첫 화면을 그린 뒤 "on" 을 받았다 → 그 자리에서 다시 그린다(renderSummary 끝이 초대도 본다 · refreshNaviOpen 과 같은 꼴)
  assert.deepEqual(await run(undefined, () => Promise.resolve({ value: 'on' }), true), ['on', 0, 1], '값이 바뀌었고 첫 화면이면 다시 그린다');
  assert.deepEqual(await run('on', () => Promise.resolve({ value: 'on' }), true), ['on', 1, 0], '값이 그대로면 다시 그리지 않고 초대만 본다');
  assert.deepEqual(await run('on', () => Promise.resolve({ value: '' }), true), ['', 0, 1], '닫힐 때도 첫 화면이면 다시 그린다(단추를 걷는다)');
});

// 초대 링크 — relayCodeNormClient · relayTakeInvite 를 떼어 가짜 주소 · 가짜 sessionStorage 로
function inviteCtx(href) {
  const ss = memStore(), replaced = [];
  const ctx = { URL, location: { href }, history: { replaceState: (a, b, u) => replaced.push(u) }, sessionStorage: ss };
  vm.createContext(ctx);
  vm.runInContext(constLine('RELAY_INVITE_KEY') + '\n' + fnSrc('relayCodeNormClient') + '\n' + fnSrc('relayTakeInvite'), ctx);
  return { ctx, ss, replaced };
}

test('③ relayTakeInvite — routeAfterLoad 맨 앞(readPushMark 바로 뒤) · ?relay= 를 다듬어 담고 그 칸만 지운다', () => {
  const RA = fnSrc('routeAfterLoad');
  assert.match(RA, /\n  readPushMark\(\);\n  relayTakeInvite\(\);/, 'relayTakeInvite 가 readPushMark 바로 뒤가 아니다');
  const at = RA.indexOf('relayTakeInvite();');
  for (const w of ['readHomePreviewParam()', 'getNaviPreview()', 'getPassagesPreview()', 'getPsalmPreview()', 'getSongPreview()', 'getDeepLinkVerseNo()', 'getWidgetTarget()', 'getPreviewKind()', 'maybeShowIntro('])
    if (RA.includes(w)) assert.ok(RA.indexOf(w) > at, w + ' 가 주소를 먼저 지운다');
  let r = inviteCtx('https://gocheok.onlybible.kr/?relay=k7mp-3qxa&x=1#top');
  r.ctx.relayTakeInvite();
  assert.equal(r.ss.map.get('relay-invite'), 'K7MP3QXA');
  assert.deepEqual(r.replaced, ['/?x=1#top'], '다른 칸 · # 는 그대로');
  r = inviteCtx('https://gocheok.onlybible.kr/?relay=BAD');
  r.ctx.relayTakeInvite();
  assert.equal(r.ss.map.has('relay-invite'), false, '꼴이 틀린 코드는 담지 않는다');
  assert.deepEqual(r.replaced, ['/'], '틀린 코드도 주소에서는 지운다');
  r = inviteCtx('https://gocheok.onlybible.kr/?v=38');
  r.ctx.relayTakeInvite();
  assert.deepEqual([r.ss.map.size, r.replaced.length], [0, 0], '?relay= 가 없으면 아무것도 안 한다');
});

test('③ relayCodeNormClient — 서버 relayCodeNorm 과 같다(대시 · 빈칸 · 소문자 · 0·O·1·I 는 글자표에 없다 · 8자가 아니면 빈 값)', () => {
  const norm = vm.runInNewContext(fnSrc('relayCodeNormClient') + '\n;relayCodeNormClient');
  const S = srv();
  const cases = [['k7mp-3qxa', 'K7MP3QXA'], ['K7MP 3QXA', 'K7MP3QXA'], [' k7mp3qxa ', 'K7MP3QXA'], ['K7MP-3QXA-0', 'K7MP3QXA'],
    ['K7MP-3QX', ''], ['K7MO-3QXA', ''], ['K7M0-3QXA', ''], ['K7M1-3QXA', ''], ['K7MI-3QXA', ''], ['', ''],
    ['https://gocheok.onlybible.kr/?relay=K7MP3QXA', '']];
  for (const [raw, want] of cases) {
    assert.equal(norm(raw), want, '앱 ' + raw);
    assert.equal(S.relayCodeNorm(raw), want, '서버 ' + raw);
  }
});

// 초대 열기 — relayInviteMaybeOpen 을 떼어 가짜 로그인 · 문 · 첫 화면 · 지연 받기로
function maybeCtx({ code, user, visible, home, loaded, leave }) {
  const ss = memStore(code ? { 'relay-invite': code } : {});
  const seen = { opened: [], alerts: [], lazy: [] }, on = { home };
  const ctx = {
    sessionStorage: ss,
    loadUser: () => (user ? { user_id: 'u1' } : null),
    relayVisible: () => visible,
    document: { querySelector: (s) => (on.home && s === '.todo-go' ? {} : null) },
    withLazyJs: (name, fn) => { seen.lazy.push(name); if (leave) on.home = false; fn(); },   // leave = 화면 파일을 받는 동안 다른 화면으로 갔다
    appAlert: (m) => seen.alerts.push(m),
  };
  if (loaded) ctx.openRelayJoin = (c) => seen.opened.push(c);
  vm.createContext(ctx);
  vm.runInContext(constLine('RELAY_INVITE_KEY') + '\n' + fnSrc('relayInviteMaybeOpen'), ctx);
  return { ctx, ss, seen };
}

test('④ relayInviteMaybeOpen — 로그인 · 문 · 첫 화면일 때만 연다 · 한 번만 · 그 밖에는 코드를 둔 채 · 받는 동안 화면이 바뀌면 덮지 않는다 · 못 불러오면 한 줄', () => {
  const ok = { code: 'K7MP3QXA', user: true, visible: true, home: true, loaded: true };
  let r = maybeCtx(ok);
  r.ctx.relayInviteMaybeOpen();
  assert.deepEqual(r.seen.opened, ['K7MP3QXA']);
  assert.deepEqual(r.seen.lazy, ['relay']);
  assert.equal(r.ss.map.has('relay-invite'), false, '연 코드는 지운다');
  r.ctx.relayInviteMaybeOpen();
  assert.equal(r.seen.opened.length, 1, '두 번 열지 않는다(첫 화면 끝 · 문 값 받은 뒤가 겹쳐도)');
  for (const [k, why] of [['user', '로그인 전'], ['visible', '문이 닫혔거나 모름'], ['home', '첫 화면이 아님']]) {
    r = maybeCtx({ ...ok, [k]: false });
    r.ctx.relayInviteMaybeOpen();
    assert.deepEqual([r.seen.opened.length, r.ss.map.get('relay-invite')], [0, 'K7MP3QXA'], why + ' — 열지 않고 코드를 둔다');
  }
  r = maybeCtx({ ...ok, code: '' });
  r.ctx.relayInviteMaybeOpen();
  assert.deepEqual([r.seen.opened.length, r.seen.lazy.length], [0, 0], '담긴 코드가 없으면 아무것도 안 한다');
  r = maybeCtx({ ...ok, loaded: false });
  r.ctx.relayInviteMaybeOpen();
  assert.equal(r.seen.alerts.length, 1, '화면 파일을 못 받았으면 한 줄');
  assert.match(r.seen.alerts[0], /초대 링크를 한 번 더 눌러 주세요/);
  r = maybeCtx({ ...ok, leave: true });
  r.ctx.relayInviteMaybeOpen();
  assert.deepEqual([r.seen.opened.length, r.seen.alerts.length, r.ss.map.get('relay-invite')], [0, 0, 'K7MP3QXA'], '받는 동안 다른 화면으로 갔다 — 덮지 않고 코드를 되돌려 둔다(다음 첫 화면에서 다시 본다)');
});

test('⑤ 카톡 안 브라우저 넘김(promptOpenExternal) — 넘기는 주소에 ?relay= 가 그대로 남는다(안드로이드 앱 intent · 아이폰 openExternal)', () => {
  const run = (ua) => {
    const el = () => ({ className: '', innerHTML: '', querySelector: () => ({ addEventListener() {} }) });
    const ctx = { URL, navigator: { userAgent: ua }, location: { href: 'https://gocheok.onlybible.kr/?relay=K7MP3QXA' },
      history: { replaceState() {} }, setTimeout() {}, sessionStorage: memStore(),
      document: { visibilityState: 'visible', addEventListener() {}, removeEventListener() {}, createElement: el, body: { prepend() {} } } };
    vm.createContext(ctx);
    vm.runInContext(constLine('PLAY_APP_ID') + '\n' + fnSrc('kakaoCloseWhenHidden') + '\n' + fnSrc('promptOpenExternal') + '\n;promptOpenExternal();', ctx);
    return ctx.location.href;
  };
  assert.ok(run('Mozilla/5.0 (Linux; Android 14; SM-S918N) KAKAOTALK 10.8.0')
    .startsWith('intent://gocheok.onlybible.kr/?relay=K7MP3QXA#Intent;scheme=https;package=kr.onlybible.gocheok;'), '안드로이드 — 플레이 앱 intent 에 ?relay= 가 없다');
  assert.equal(run('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) KAKAOTALK 10.8.0'),
    'kakaotalk://web/openExternal?url=' + encodeURIComponent('https://gocheok.onlybible.kr/?relay=K7MP3QXA'), '아이폰 — openExternal 주소에 ?relay= 가 없다');
  // 이 넘김은 loadVerses(→ routeAfterLoad → relayTakeInvite 가 주소에서 지운다)보다 먼저 돈다
  assert.match(APP, /\nif \(!routeKakaoCard\(\)\) promptOpenExternal\(\);[^\n]*\nloadVerses\(\);/);
});

test('⑥ js/api.js — 릴레이 메서드 열(액션 이름 · body 칸 = 계획서 이름 표)', () => {
  const s = API.indexOf('const api = {'), e = API.indexOf('\n};', s);
  assert.ok(s >= 0 && e > s, 'api 객체를 못 찾았다 — 이 검사가 낡았다');
  const api = vm.runInNewContext('(' + API.slice(s + 'const api = '.length, e + 2) + ')', { supaCall: (a, p) => [a, p] });
  const C = (x) => J(x);   // undefined 칸은 JSON 에서 빠진다(fetch 본문과 같다)
  assert.deepEqual(C(api.relayHome('u1')), ['relayHome', { user_id: 'u1' }]);
  assert.deepEqual(C(api.relayBooks('u1')), ['relayBooks', { user_id: 'u1' }], '사람을 싣는다 — 문이 "test" 일 때 서버가 시험 참여자를 가른다(없으면 closed)');
  assert.deepEqual(C(api.relayCreate('u1', '사랑방', 'phil')), ['relayCreate', { user_id: 'u1', name: '사랑방', book: 'phil' }]);
  assert.deepEqual(C(api.relayPeek('u1', 'K7MP3QXA')), ['relayPeek', { user_id: 'u1', code: 'K7MP3QXA' }]);
  assert.deepEqual(C(api.relayPeek(undefined, 'K7MP3QXA')), ['relayPeek', { code: 'K7MP3QXA' }], '로그인 전 — user_id 칸 없이');
  assert.deepEqual(C(api.relayJoin('u1', 'K7MP3QXA')), ['relayJoin', { user_id: 'u1', code: 'K7MP3QXA' }]);
  assert.deepEqual(C(api.relayLeave('u1', 'g1')), ['relayLeave', { user_id: 'u1', group: 'g1' }]);
  assert.deepEqual(C(api.relayClaim('u1', 'g1')), ['relayClaim', { user_id: 'u1', group: 'g1' }]);
  assert.deepEqual(C(api.relayWrite('u1', 'g1', 'r1', 7, '모든 성경은')), ['relayWrite', { user_id: 'u1', group: 'g1', runId: 'r1', idx: 7, typed: '모든 성경은' }]);
  assert.deepEqual(C(api.relayNext('u1', 'g1', 'jas')), ['relayNext', { user_id: 'u1', group: 'g1', book: 'jas' }]);
  assert.deepEqual(C(api.relayManage('u1', 'g1', 'rename', { name: '새 이름' })), ['relayManage', { user_id: 'u1', group: 'g1', op: 'rename', name: '새 이름' }]);
  assert.deepEqual(C(api.relayManage('u1', 'g1', 'kick', { mid: 12 })), ['relayManage', { user_id: 'u1', group: 'g1', op: 'kick', mid: 12 }]);
  assert.deepEqual(C(api.relayManage('u1', 'g1', 'recode')), ['relayManage', { user_id: 'u1', group: 'g1', op: 'recode' }]);
  assert.deepEqual(C(api.relayManage('u1', 'g1', 'close', { user_id: 'evil', group: 'g9', mid: 3 })), ['relayManage', { user_id: 'u1', group: 'g1', op: 'close', mid: 3 }], 'extra 는 name · mid 만 싣는다');
});
```

그리고 `tests/home-groups.test.cjs` 의 기대값 두 줄을 고친다(「함께」 끝에 ✍️).

전(55줄 근처 — `grep -n "title === '함께').ids, \['open-board'" tests/home-groups.test.cjs`):
```js
  assert.deepEqual(groups.find((g) => g.title === '함께').ids, ['open-board', 'open-prayer', 'open-pilsa']);   // 💌 축복기도 말씀카드는 2026-11-10 「새 소식」 맨 위로(HA_NEWS)
```
후:
```js
  assert.deepEqual(groups.find((g) => g.title === '함께').ids, ['open-board', 'open-prayer', 'open-pilsa', 'open-relay']);   // 💌 축복기도 말씀카드는 2026-11-10 「새 소식」 맨 위로(HA_NEWS) · ✍️ 릴레이 성경쓰기는 끝에(2026-12-02 · 문 relayVisible)
```
전(79줄 근처 — `grep -n "'open-prayer', 'open-pilsa'\], at" tests/home-groups.test.cjs`):
```js
    assert.deepEqual(gs.find((g) => g.title === '함께').ids, ['open-prayer', 'open-pilsa'], at + ' — 「함께」에 게시판이 남았다(두 번)');
```
후:
```js
    assert.deepEqual(gs.find((g) => g.title === '함께').ids, ['open-prayer', 'open-pilsa', 'open-relay'], at + ' — 「함께」에 게시판이 남았다(두 번)');
```
(같은 파일의 「템플릿 단추 ↔ HA_GROUPS · 줄 아이콘」 시험은 그대로 둔다 — 단추 · 묶음 · 아이콘을 함께 더하면 저절로 맞는다. `tests/lazy-load.test.cjs` 는 이 Task 에서 고치지 않는다 — `js/relay.js` 가 생기는 Task 9 에서 이름 겹침 목록에 더한다.)

- [ ] **Step 2: 실패를 확인한다**

```bash
cd /c/Projects/bible-memorize-church-app-v2
node --test tests/relay-front.test.cjs 2>&1 | grep -E '^# (pass|fail)'
node --test tests/home-groups.test.cjs 2>&1 | grep -E '^# (pass|fail)'
```
Expected:
- `relay-front` — `# pass 1` · `# fail 7` (지나가는 하나는 ⑤ 카톡 넘김 — 지금 코드의 성질을 못 박는 시험이다)
- `home-groups` — `# fail 2` (고친 기대값 두 줄의 시험만)

- [ ] **Step 3: app.js 를 고친다** — 큰 파일이니 표식을 `grep -n` 으로 찾아 그 주변만 읽고 고친다(같은 파일을 여러 번 통째로 읽지 않는다).

① `LAZY_JS` — `grep -n 'ministryView: { src:' app.js` 줄 **바로 아래**에 한 줄:
```js
  relay: { src: "js/relay.js", fn: "renderRelayHome" },   // ✍️ 릴레이 성경쓰기(2026-12-02 · 문 relayVisible 은 app.js · 첫 화면 단추가 보이면 한가할 때 · 누를 때 · 초대 링크로 들어왔을 때 받는다)
```

② `routeAfterLoad` 맨 앞 — 전:
```js
  readPushMark();
  readHomePreviewParam();   // ?home=old · ?home=b · ?home=off(· 롤백 뒤 ?home=a) — 이 기기에만(HOME_LAYOUT 위 주석)
```
후:
```js
  readPushMark();
  relayTakeInvite();   // ✍️ 초대 링크 ?relay=코드 — 아래 미리보기 갈래들이 주소의 ? 뒤를 통째로 지우므로 그보다 먼저(relayTakeInvite 위 주석)
  readHomePreviewParam();   // ?home=old · ?home=b · ?home=off(· 롤백 뒤 ?home=a) — 이 기기에만(HOME_LAYOUT 위 주석)
```

③ `routeAfterLoad` 의 문 갱신 — `grep -n '  refreshMinistryView();' app.js` 줄 **바로 아래**에 한 줄:
```js
  refreshRelayOpen();   // ✍️ 릴레이 성경쓰기 문(app_config relayOpen) — 다음에 첫 화면을 그릴 때 단추가 선다 · 받은 뒤 담긴 초대 코드가 있으면 연다
```

④ 문 · 초대 함수 — `grep -n 'function ministryViewVisible()' app.js` 로 찾은 이 네 줄
```js
function ministryViewVisible() {
  const v = ministryViewCached();
  return v === "on" || (v === "test" && ministryTesterCached());
}
```
**바로 아래**에 붙인다:
```js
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
  const v = relayCached();
  return v === "on" || (v === "test" && ministryTesterCached());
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
```

⑤ `HA_GROUPS` 「함께」 — 전:
```js
  { title: "함께", ids: ["open-board", "open-prayer", "open-pilsa"] },   // 💌 축복기도 말씀카드는 2026-11-10 「새 소식」 맨 위로 옮겼다(HA_NEWS · 친구)
```
후:
```js
  { title: "함께", ids: ["open-board", "open-prayer", "open-pilsa", "open-relay"] },   // 💌 축복기도 말씀카드는 2026-11-10 「새 소식」 맨 위로 옮겼다(HA_NEWS · 친구) · ✍️ 릴레이 성경쓰기는 끝에(2026-12-02 · 문 relayVisible — 닫혀 있으면 줄째 없다)
```

⑥ `HA_ROW_ICON` — 전:
```js
  "open-board": "heart", "open-prayer": "house", "open-cards": "mail", "open-psalm": "drop", "open-passages": "scroll", "open-pilsa": "pen", "open-quiz": "target",
```
후(한 줄 더함):
```js
  "open-board": "heart", "open-prayer": "house", "open-cards": "mail", "open-psalm": "drop", "open-passages": "scroll", "open-pilsa": "pen", "open-quiz": "target",
  "open-relay": "keyboard",   // ✍️ 릴레이 성경쓰기(2026-12-02) — 자판(따라 치기) · HA_ICON.keyboard 는 도구 칸 「카드 입력」과 같은 그림
```

⑦ `renderSummary` 템플릿 — 「더 보기」 안 필사 단추 줄. 전:
```js
      <button class="summary-help" id="open-pilsa">✍️ 성경필사 노트 신청</button>
```
후:
```js
      <button class="summary-help" id="open-pilsa">✍️ 성경필사 노트 신청</button>
      ${relayVisible() ? '<button class="summary-help" id="open-relay">✍️ 릴레이 성경쓰기</button>' : ""}
```
(지금 첫 화면(A안)은 `HA_GROUPS` 가 id 로 「함께」 끝에 옮겨 담는다 — 옛 첫 화면(롤백)에서는 「더 보기」 안에 남는다.)

⑧ `renderSummary` 누름 배선 — `grep -n 'lazyJsSoon("ministryView"); } }' app.js` 줄 **바로 아래**에:
```js
  { const b = document.getElementById("open-relay"); if (b) {   // ✍️ 릴레이 성경쓰기(2026-12-02 · 문 relayVisible) — 확인 번호 문은 걸지 않는다(relayVisible 위 주석)
    b.addEventListener("click", () => {
      logFeature("relay", 1);   // 열기 = item 1(feature_log relay — 값 표는 supabase/feature_log.sql 머리)
      withLazyJs("relay", () => {
        if (typeof renderRelayHome === "function") renderRelayHome();
        else appAlert("릴레이 성경쓰기 화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요.");
      });
    });
    lazyJsSoon("relay"); } }   // 단추가 보이면 미리 받아 둔다(한가할 때)
```

⑨ `renderSummary` 끝 — 전:
```js
  maybeAutumnPopup();   // 가을 말씀암송 동행 개시 1회 안내(열린 회차가 autumn-2026 이면 한 번만)
}
```
후:
```js
  maybeAutumnPopup();   // 가을 말씀암송 동행 개시 1회 안내(열린 회차가 autumn-2026 이면 한 번만)
  relayInviteMaybeOpen();   // ✍️ 초대 링크로 들어왔고 로그인 · 문이 열려 있으면 「들어갈까요?」(js/relay.js openRelayJoin · 한 번만)
}
```

- [ ] **Step 4: js/api.js 에 메서드 열을 더한다** — `grep -n 'ministryView2027: (user_id) =>' js/api.js` 줄 **바로 아래**에:

```js
  // ✍️ 릴레이 성경쓰기(2026-12-02 · 문 relayOpen · 화면 js/relay.js) — supaCall 은 응답에 error 가 있으면 Error(코드)로 throw 한다(코드 = e.message → rlErrMsg)
  relayHome: (user_id) => supaCall("relayHome", { user_id }),
  relayBooks: (user_id) => supaCall("relayBooks", { user_id }),   // 사람을 싣는다 — 문이 "test" 일 때 서버가 시험 참여자를 가른다(없으면 closed → 🧪 기간에 만들기 · 다음 책이 막힌다)
  relayCreate: (user_id, name, book) => supaCall("relayCreate", { user_id, name, book }),
  relayPeek: (user_id, code) => supaCall("relayPeek", { user_id, code }),   // 로그인 전이면 user_id 없이(모임 이름 · 책 · 인원만 — 멤버 이름은 안 온다)
  relayJoin: (user_id, code) => supaCall("relayJoin", { user_id, code }),
  relayLeave: (user_id, group) => supaCall("relayLeave", { user_id, group }),
  relayClaim: (user_id, group) => supaCall("relayClaim", { user_id, group }),
  relayWrite: (user_id, group, runId, idx, typed) => supaCall("relayWrite", { user_id, group, runId, idx, typed }),   // typed 는 서버가 견주기만 한다(저장 안 함)
  relayNext: (user_id, group, book) => supaCall("relayNext", { user_id, group, book }),
  relayManage: (user_id, group, op, extra) => supaCall("relayManage", { user_id, group, op, name: extra && extra.name, mid: extra && extra.mid }),   // op rename{name} · kick{mid} · recode · close
```

- [ ] **Step 5: preflight 에 시험을 건다** — `tools/preflight.py` 에서 `grep -n 'print("\\n\[3\] 순수 함수 검사' tools/preflight.py` 로 찾은 줄 **바로 위**에(다른 구역이 먼저 더한 `relay` 줄이 있으면 그 아래):

```python
# ✍️ 릴레이 성경쓰기(2026-12-02 · 문 relayOpen 닫힌 채) — 화면 쪽: app.js 배선(문 · 단추 · 「함께」 · 초대 링크 ?relay=) · js/api.js 메서드 열 · js/relay.js 순수 함수(따라 치기 표시 · 서버 relayNorm 과 같은 결과)
PURE_TESTS += ["tests/relay-front.test.cjs"]
```

- [ ] **Step 6: 통과를 확인한다**

```bash
cd /c/Projects/bible-memorize-church-app-v2
node --test tests/relay-front.test.cjs 2>&1 | grep -E '^# (pass|fail)'
node --test tests/home-groups.test.cjs tests/lazy-load.test.cjs 2>&1 | grep -E '^# (pass|fail)'
python tools/preflight.py 2>&1 | tail -3
```
Expected:
- `relay-front` — `# pass 8` · `# fail 0`
- `home-groups` + `lazy-load` — `# fail 0`
- preflight 끝 줄 — `모두 통과 — 배포해도 된다.`

걸리면: 실패한 시험 이름의 줄만 보고(`node --test tests/relay-front.test.cjs 2>&1 | grep -B2 -A12 'not ok'`) 그 자리를 고친다. 출력 전체를 읽지 않는다.

- [ ] **Step 7: 커밋한다(경로 지정 · 공용 파일은 내 헝크만)** — 커밋만. 푸시는 Task 13.

```bash
cd /c/Projects/bible-memorize-church-app-v2
git status --short app.js js/api.js tests/relay-front.test.cjs tests/home-groups.test.cjs tools/preflight.py
git add app.js js/api.js tests/relay-front.test.cjs tests/home-groups.test.cjs tools/preflight.py
git diff --cached --stat
git diff --cached --numstat app.js js/api.js
```
Expected(`--numstat`): `73	1	app.js` · `11	0	js/api.js` — 지운 줄은 HA_GROUPS 「함께」 한 줄뿐이고, 더한 줄은 ①1 · ②1 · ③1 · ④57 · ⑤1(바꾼 줄) · ⑥1 · ⑦1 · ⑧9 · ⑨1 = 73 와 api.js 한 덩이 11 이다(이 계획서 코드를 그대로 넣은 사본으로 잰 값).
숫자가 다르면 남의 변경이 섞였거나 이 Task 코드와 다르게 넣은 것이다 → `git diff --cached app.js js/api.js` 로 다른 헝크를 본다. 남의 것이면 `git reset -q app.js js/api.js` 로 그 둘만 내리고, `git diff app.js > /c/Users/sewki/AppData/Local/Temp/relay-app.patch` 에서 이 Task 헝크(위 ①~⑨)만 남겨 `git apply --cached /c/Users/sewki/AppData/Local/Temp/relay-app.patch` 로 담는다(api.js 도 같은 꼴). 다시 `--numstat` 을 본다.

```bash
git commit -F - <<'EOF'
feat(릴레이): ✍️ 릴레이 성경쓰기 앱 배선 — 문(relayOpen) · 지연 파일 · 「함께」 단추 · 초대 링크 ?relay= · api 메서드(문 닫힌 채 · 2026-12-02)

- app.js: RELAY_KEY · relayCached · refreshRelayOpen · relayVisible(on/test 만 · 모름은 닫힘) · LAZY_JS.relay · #open-relay(「함께」 끝 · keyboard)
- 초대: relayTakeInvite(routeAfterLoad 의 readPushMark 바로 뒤 — 미리보기 갈래가 주소를 지우기 전) · relayInviteMaybeOpen(첫 화면 끝 · 문 값 받은 뒤 · 한 번만)
- js/api.js: relay 액션 열 · tests/relay-front.test.cjs(preflight) · home-groups 기대값

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
git show --stat HEAD | tail -8
```
Expected: 다섯 파일만(`app.js` · `js/api.js` · `tests/relay-front.test.cjs` · `tests/home-groups.test.cjs` · `tools/preflight.py`).

---

### Task 9: 화면 순수 함수 `js/relay.js` (구간) + 시험

> 새 파일 `js/relay.js` 의 **머리 주석과 순수 구간만** 쓴다. 화면 여덟(`renderRelayHome` …)은 Task 10·11 이 `(여기까지)` 표식 **아래**에 붙인다.
> ⚠️ `js/*.js` 는 전역 스크립트다 — app.js · 다른 js 의 맨 위 이름과 겹치면(특히 `const`) **파일이 통째로 안 실린다**. 이 파일의 맨 위 이름은 모두 `rl` · `RL_` · `render…Relay…`/`open…Relay…` 로 시작한다(시험 ⑳ 이 지킨다).

**rlMarks 규칙(정해 둔 것 — 시험이 이대로 못 박는다):**
1. 본문은 `Array.from(String(body).normalize("NFC"))` — 본문 **글자(코드 포인트)마다 표시 하나**. 서버 본문은 CP949 원본에서 와서 늘 NFC 이므로 화면은 `Array.from(text)` 와 한 줄로 맞춰 그리면 된다.
2. **셀 글자** = `rlNorm` 이 남기는 글자 — 한글 음절(가 U+AC00 ~ 힣 U+D7A3) · 영문 소문자(대문자는 소문자로 바꿔 본다) · 숫자 0~9. 셀 글자가 아닌 본문 글자(띄어쓰기 · 문장부호 · 그 밖)는 `"skip"`.
3. 친 글은 `rlNorm(typed)`(자모 · 띄어쓰기 · 문장부호 · 이모지 · 전각은 버림) — 이 열을 본문의 셀 글자 열과 **차례로** 맞댄다. 같으면 `"ok"`, 다르면 `"bad"`, 친 글이 아직 그 자리까지 안 왔으면 `"todo"`.
4. `composing` 이 참이면 친 글(다듬은 열)의 **마지막 셀 글자 자리는 같든 다르든 `"pending"`** — 빨강 금지. 자모만 쳤으면(다듬은 열이 비면) pending 자리도 없다.
   까닭: 두벌식은 「몯」처럼 다른 음절을 거쳐 가고, 천지인 자판은 「모ㅅ」처럼 앞 음절까지 조합 칸에 둔다(「못」이 될 「모」를 빨갛게 칠하면 안 된다). 그래서 「맞으면 ok」로도 풀지 않는다 — 다음 자모를 치기 시작하면 앞 글자가 잠깐 진하지 않게 보이는 것은 받아들인다.
5. 친 글이 본문 셀 글자보다 길면 넘친 글자는 그릴 자리가 없다 → 표시는 그대로, `done=false`(서버 `relayMatch` 도 받지 않는다).
6. `done` = `!composing` · 셀 글자가 하나 이상 · **모든 셀 글자가 ok** · 다듬은 친 글 길이 = 셀 글자 수.
   ⚠️ 화면(Task 11)에게: 마지막 글자는 빈칸 · 마침표를 치거나 입력칸 밖을 누를 때까지 조합 중이라 `done` 이 안 선다. 조합 중에 `rlMarks(typed, body, false).done` 이 참이면 「다 맞았는데 마지막 글자만 조합 중」이다 — 안내(「띄어쓰기를 한 번 눌러 마쳐 주세요」)나 `compositionend` 를 기다리는 데 쓴다(시험 ⑪ 끝).

**Files:**
- Create: `js/relay.js` (머리 주석 + 순수 구간)
- Modify: `tests/relay-front.test.cjs` (맨 끝에 이어 붙임)
- Modify: `tests/lazy-load.test.cjs` (이름 겹침 목록에 `js/relay.js`)

**Interfaces:**
- Consumes: (Task 1) `relay.ts` 순수 구간의 `relayNorm` · `relayMatch` · `relayCodeShow` · `RELAY_LIMITS` · `RELAY_CODE_LEN` — 시험이 맞댄다. (Task 8) `tests/relay-front.test.cjs` 의 `read` · `J` · `srv()`.
- Produces (전역 · 순수 · `js/relay.js` 의 `// ── 릴레이 성경쓰기 순수 함수 (여기부터) ──` ~ `(여기까지)`):
  - `RL_LIMITS = { members: 30, own: 3, join: 5, name: 20, claim: 3, minutes: 30 }`(서버 `RELAY_LIMITS` 와 같다 · 말에만) · `RL_ERR`(코드 → 말) · `RL_ERR_DEFAULT = "잠시 뒤 다시 해 주세요."`
  - `rlIsCell(ch) → boolean` · `rlKstDay(ms) → "YYYY-MM-DD"|""`(도우미)
  - `rlEsc(s)` · `rlNorm(s)` · `rlMarks(typed, body, composing) → { marks, done }` · `rlRef(short, ch, vs) → "빌 3:12"`
  - `rlBatonText(baton, now?) → string` — `now`(ms)는 덧붙인 선택 인자(없으면 지금). 「오늘 바통: ○○님이 3:12까지」 · 「어제 바통: …」 · 「마지막 바통: … (11/28)」 · 쓴 분이 나갔거나 계정을 지웠으면(서버가 name 을 비움) 「오늘 바통: 함께했던 분이 3:12까지」 · 바통이 없으면 「아직 아무도 안 썼어요. 첫 바통을 잡아 주세요.」 — **글자 그대로 돌려주니 화면은 `rlEsc` 를 거친다**(이름이 들어 있다).
  - `rlEtaText(total, people, perDay) → "5명이 하루 5절이면 약 5일"`(사람 · 절 0 이하는 1로 · 올림 · total 0 이면 "")
  - `rlPct(written, total) → 0~100 정수`(1절이라도 썼으면 1 이상 · 다 쓰기 전에는 99 이하)
  - `rlCodeShow(code) → "K7MP-3QXA"`(이미 나눈 것 · 소문자도 받는다 · 8자가 아니면 다듬은 글자 그대로)
  - `rlErrMsg(codeOrError) → string` — 코드 문자열 또는 **supaCall 이 던진 Error**(`e.message`)를 받는다. 이름 표의 공통 오류 코드 스물다섯 모두 기본 말이 아닌 말 · 모르는 코드는 「잠시 뒤 다시 해 주세요.」
- 화면(Task 10·11)에게: 오류는 `.catch(function (e) { … rlErrMsg(e) … })` · 코드가 `closed` 면 문 캐시를 비운다(`try { if (typeof RELAY_KEY !== 'undefined') localStorage.setItem(RELAY_KEY, ''); } catch (e2) {}` — `js/ministry-view.js` 와 같은 꼴).

- [ ] **Step 1: 실패하는 시험을 쓴다**

`tests/relay-front.test.cjs` **맨 끝에** 이어 붙인다:

```js

// ── Task 9 · js/relay.js 순수 함수 ──────────────────────────────────────────
let _rl = null;
function rl() {   // js/relay.js 의 표식 사이를 한 번만 떼어 vm 에(화면 코드는 그 아래라 들어오지 않는다)
  if (_rl) return _rl;
  const src = read('js', 'relay.js');
  const a = src.indexOf('// ── 릴레이 성경쓰기 순수 함수 (여기부터) ──'), b = src.indexOf('// ── 릴레이 성경쓰기 순수 함수 (여기까지) ──');
  assert.ok(a >= 0 && b > a, 'js/relay.js 순수 구간 표식을 못 찾았다');
  const ctx = {}; vm.createContext(ctx); vm.runInContext(src.slice(a, b), ctx);
  _rl = ctx;
  return ctx;
}
const [O, B, T, S, P] = ['ok', 'bad', 'todo', 'skip', 'pending'];
const BODY = '모든 성경은, 하나님의.';   // 글자 13 · 셀 글자 9(모든성경은하나님의) · 안 보는 자리 2 · 6 · 7 · 12
const M = (typed, composing, body) => J(rl().rlMarks(typed, body == null ? BODY : body, !!composing));
const ERR_CODES = ['closed', 'no-user', 'guardian', 'bad-name', 'bad-code', 'book', 'limit-own', 'limit-join', 'full', 'no-code', 'closed-group', 'kicked',
  'not-member', 'not-owner', 'self', 'taken', 'finished', 'active', 'mismatch', 'no-run', 'no-cell', 'bad-op', 'no-member', 'code-taken', 'db'];   // 계획서 이름 표 「공통 오류 코드」

test('⑦ rlEsc — 서버 글자는 막아서 그린다', () => {
  const c = rl();
  assert.equal(c.rlEsc('<b>"&\''), '&lt;b&gt;&quot;&amp;&#39;');
  assert.equal(c.rlEsc(null), '');
  assert.equal(c.rlEsc(0), '0');
});

test('⑧ rlNorm — NFC · 소문자 · 한글 음절 · 영문 · 숫자만(띄어쓰기 · 문장부호 · 자모 · 이모지 · 전각은 버림)', () => {
  const c = rl();
  assert.equal(c.rlNorm('모든 성경은 하나님의 감동으로 된 것으로,'), '모든성경은하나님의감동으로된것으로');
  assert.equal(c.rlNorm('모든 성경은'.normalize('NFD')), '모든성경은', 'NFD 로 와도 같다');
  assert.equal(c.rlNorm('Jesus Christ 2026'), 'jesuschrist2026');
  assert.equal(c.rlNorm('ㅁ모ㄷ ㄱㄴ'), '모', '자모는 버린다');
  assert.equal(c.rlNorm('ＡＢＣ１２３ 가'), '가', 'NFC 이지 NFKC 가 아니다 — 전각은 버린다');
  assert.equal(c.rlNorm('말씀😀읽기'), '말씀읽기');
  assert.equal(c.rlNorm(null), '');
  assert.equal(c.rlNorm(undefined), '');
});

test('⑨ rlNorm 은 서버 relayNorm 과 같은 결과(표본 열)', () => {
  const c = rl(), S_ = srv();
  const SAMPLES = ['모든 성경은 하나님의 감동으로 된 것으로,', '모든 성경은 하나님의 감동으로 된 것으로'.normalize('NFD'),
    '「여호와는 나의 목자시니」 내게 부족함이 없으리로다!', 'Jesus Christ 2026', '  \t띄어\n쓰기  ', 'ㅁ모ㄷ ㄱㄴ',
    '(1) 첫째, 둘째; 셋째: 넷째? …', 'ＡＢＣ１２３ 가', '말씀😀읽기', ''];
  assert.equal(SAMPLES.length, 10);
  for (const s of SAMPLES) assert.equal(c.rlNorm(s), S_.relayNorm(s), JSON.stringify(s));
});

test('⑩ rlMarks — 본문 글자마다 하나 · 띄어쓰기 · 문장부호는 skip · 다 맞으면 done(띄어쓰기 · 문장부호 · NFD 상관없이)', () => {
  const EMPTY = [T, T, S, T, T, T, S, S, T, T, T, T, S], ALL = [O, O, S, O, O, O, S, S, O, O, O, O, S];
  assert.deepEqual(M(''), { marks: EMPTY, done: false });
  assert.deepEqual(M(BODY), { marks: ALL, done: true });
  assert.deepEqual(M('모든성경은하나님의'), { marks: ALL, done: true }, '띄어쓰기 · 문장부호 없이');
  assert.deepEqual(M('  모 든 성경은 !! 하나님 의 '), { marks: ALL, done: true }, '띄어쓰기를 다르게');
  assert.deepEqual(M(BODY.normalize('NFD')), { marks: ALL, done: true }, 'NFD 로 들어와도');
  assert.deepEqual(M('모든 성경'), { marks: [O, O, S, O, O, T, S, S, T, T, T, T, S], done: false }, '아직 못 친 자리는 todo');
  assert.deepEqual(M('jesus2말씀', false, 'Jesus 2 말씀'), { marks: [O, O, O, O, O, S, O, S, O, O], done: true }, '영문은 대소문자 상관없이 · 숫자');
  assert.equal(M('', false, '').done, false, '셀 글자가 없는 본문은 done 이 아니다');
  assert.equal(M(BODY).marks.length, Array.from(BODY).length, '표시 수 = 본문 글자 수');
});

test('⑪ rlMarks — 조합 중이면 친 글의 마지막 셀 글자는 같든 다르든 pending(빨강 금지) · done 은 거짓', () => {
  // 두벌식 「모든 성경」: ㅁ → 모 → 몯 → 모드 → 모든 … — 어느 순간에도 bad 가 없다
  for (const s of ['ㅁ', '모', '몯', '모드', '모든', '모든 ㅅ', '모든 서', '모든 성', '모든 성ㄱ', '모든 성겨', '모든 성경'])
    assert.ok(!M(s, true).marks.includes(B), s + ' — 조합 중인데 빨강');
  assert.deepEqual(M('ㅁ', true), { marks: [T, T, S, T, T, T, S, S, T, T, T, T, S], done: false }, '자모만 — 셀 글자가 없어 pending 도 없다');
  assert.deepEqual(M('모ㄷ', true), { marks: [P, T, S, T, T, T, S, S, T, T, T, T, S], done: false }, '「모ㄷ」 — 자모는 버리고 마지막 셀 글자 「모」가 pending');
  assert.deepEqual(M('몯', true).marks.slice(0, 2), [P, T], '「몯」 — 본문 「모」와 달라도 조합 중이면 pending');
  assert.deepEqual(M('몯', false).marks.slice(0, 2), [B, T], '조합이 끝났으면 bad');
  assert.deepEqual(M('모드', true).marks.slice(0, 2), [O, P]);
  // 천지인 자판은 「모ㅅ」처럼 앞 음절까지 조합 칸에 둔다 — 「못」이 될 「모」를 빨갛게 칠하지 않는다
  assert.deepEqual(M('모ㅅ', true, '못 박혀').marks, [P, S, T, T]);
  assert.deepEqual(M('모ㅅ', false, '못 박혀').marks, [B, S, T, T]);
  // 끝까지 맞게 쳤는데 마지막 글자가 아직 조합 중 — done 은 거짓 · composing=false 로 다시 보면 참(화면의 「띄어쓰기 한 번」 안내에 쓴다)
  assert.deepEqual(M('모든 성경은, 하나님의', true), { marks: [O, O, S, O, O, O, S, S, O, O, O, P, S], done: false });
  assert.equal(M('모든 성경은, 하나님의', false).done, true);
});

test('⑫ rlMarks — 틀린 글자 한 곳은 그 자리만 bad · 넘치면(본문보다 길면) done 이 거짓', () => {
  const wrong = M('모든 성경는 하나님의');
  assert.deepEqual(wrong, { marks: [O, O, S, O, O, B, S, S, O, O, O, O, S], done: false });
  const over = M('모든 성경은 하나님의 말씀');
  assert.deepEqual(over, { marks: [O, O, S, O, O, O, S, S, O, O, O, O, S], done: false }, '넘친 글자는 그릴 자리가 없고 done 이 아니다');
  assert.equal(M('모든 성경은 하나님의 말씀', true).done, false);
});

test('⑬ rlMarks(…, false).done 은 서버 relayMatch 와 같다 — 화면의 ✓ 와 서버의 받음이 갈리지 않는다', () => {
  const c = rl(), S_ = srv();
  const pairs = [[BODY, BODY], ['모든성경은하나님의', BODY], ['모든 성경는 하나님의', BODY], ['모든 성경은 하나님의 말씀', BODY], ['', BODY],
    [BODY.normalize('NFD'), BODY], ['모든 성경은', BODY], ['JESUS 2 말씀', 'Jesus 2 말씀'], ['  모든   성경은 ,,, 하나님의 ...  ', BODY], ['ㅁ모든성경은하나님의ㅇ', BODY]];
  for (const [typed, body] of pairs) assert.equal(c.rlMarks(typed, body, false).done, S_.relayMatch(typed, body), JSON.stringify([typed, body]));
});

test('⑭ rlRef · rlCodeShow — 「빌 3:12」 · 「K7MP-3QXA」(서버 relayCodeShow 와 같다)', () => {
  const c = rl(), S_ = srv();
  assert.equal(c.rlRef('빌', 3, 12), '빌 3:12');
  assert.equal(c.rlRef('요일', 1, 9), '요일 1:9');
  assert.equal(c.rlCodeShow('K7MP3QXA'), 'K7MP-3QXA');
  assert.equal(c.rlCodeShow('k7mp-3qxa'), 'K7MP-3QXA', '이미 나눈 것 · 소문자도');
  assert.equal(c.rlCodeShow('K7MP3QXA'), S_.relayCodeShow('K7MP3QXA'));
  assert.equal(c.rlCodeShow(''), '');
  assert.equal(c.rlCodeShow(null), '');
});

test('⑮ rlBatonText — 오늘 · 어제 · 그 전(날짜) · 아직 없음(KST 날로 가른다)', () => {
  const c = rl();
  const Bt = (at) => ({ name: '김세웅', ch: 3, vs: 12, at });
  const now = Date.parse('2026-12-02T14:00:00Z');   // KST 12/2 23:00
  assert.equal(c.rlBatonText(Bt('2026-12-02T01:00:00Z'), now), '오늘 바통: 김세웅님이 3:12까지');
  assert.equal(c.rlBatonText(Bt('2026-12-01T15:00:00Z'), now), '오늘 바통: 김세웅님이 3:12까지', 'KST 12/2 00:00 — 오늘');
  assert.equal(c.rlBatonText(Bt('2026-12-01T14:59:00Z'), now), '어제 바통: 김세웅님이 3:12까지', 'KST 12/1 23:59 — 어제');
  assert.equal(c.rlBatonText(Bt('2026-11-27T16:00:00Z'), now), '마지막 바통: 김세웅님이 3:12까지 (11/28)');
  assert.equal(c.rlBatonText(Bt('이상한 값'), now), '마지막 바통: 김세웅님이 3:12까지', '시각을 못 읽으면 날짜 없이');
  assert.equal(c.rlBatonText(null, now), '아직 아무도 안 썼어요. 첫 바통을 잡아 주세요.');
  assert.equal(c.rlBatonText({ name: '' }, now), '아직 아무도 안 썼어요. 첫 바통을 잡아 주세요.', '자리(ch)가 없으면 아직 아무도');
  assert.equal(c.rlBatonText({ name: null, ch: 3, vs: 12, at: '2026-12-02T01:00:00Z' }, now), '오늘 바통: 함께했던 분이 3:12까지', '쓴 분이 나갔거나 계정을 지움 — 이름 없이');
  assert.equal(c.rlBatonText(Bt(new Date().toISOString())), '오늘 바통: 김세웅님이 3:12까지', 'now 를 안 주면 지금');
});

test('⑯ rlEtaText — 「5명이 하루 5절이면 약 N일」 · 올림 · 사람 · 절 0 은 1로 · 절 수 0 은 빈 글', () => {
  const c = rl();
  assert.equal(c.rlEtaText(104, 5, 5), '5명이 하루 5절이면 약 5일');    // 104/25 = 4.16 → 5
  assert.equal(c.rlEtaText(104, 0, 3), '1명이 하루 3절이면 약 35일');   // 사람 0 → 1 · 104/3 = 34.7 → 35
  assert.equal(c.rlEtaText(100, 5, 5), '5명이 하루 5절이면 약 4일');    // 나눠떨어지면 그대로
  assert.equal(c.rlEtaText(10, 5, 5), '5명이 하루 5절이면 약 1일');
  assert.equal(c.rlEtaText(678, 1, 0), '1명이 하루 1절이면 약 678일');  // 하루 0 → 1
  assert.equal(c.rlEtaText(0, 5, 5), '');
  assert.equal(c.rlEtaText(null, 5, 5), '');
});

test('⑰ rlPct — 0~100 정수 · 1절이라도 썼으면 1 이상 · 다 쓰기 전에는 99 이하', () => {
  const c = rl();
  assert.deepEqual([[0, 104], [1, 104], [52, 104], [103, 104], [104, 104], [5, 0], [200, 104], [-3, 10], ['7', '10']].map(([w, t]) => c.rlPct(w, t)),
    [0, 1, 50, 99, 100, 0, 100, 0, 70]);
});

test('⑱ rlErrMsg — 공통 오류 코드 모두 제 말(존댓말 · 「요.」로 끝) · 모르는 코드는 기본 말 · supaCall 의 Error 도 받는다', () => {
  const c = rl(), DEF = '잠시 뒤 다시 해 주세요.';
  assert.equal(ERR_CODES.length, 25);
  for (const code of ERR_CODES) {
    const m = c.rlErrMsg(code);
    assert.ok(typeof m === 'string' && m && m !== DEF, code + ' — 기본 말이다');
    assert.match(m, /요\.$/, code + ' — 「요.」로 끝나지 않는다');
    assert.doesNotMatch(m, /undefined|NaN|null/, code);
  }
  assert.equal(c.rlErrMsg('limit-join'), '들어갈 수 있는 모임은 5개까지예요. 다른 모임을 나간 뒤 다시 해 주세요.');
  assert.equal(c.rlErrMsg('no-user'), '계정을 찾지 못했어요. 로그아웃한 뒤 다시 로그인해 주세요.', 'no-user — 앱은 로그인한 뒤에만 부른다(기기에 담긴 계정을 서버가 못 찾았다)');
  for (const x of ['x', '', null, undefined, 'constructor', '__proto__', 'toString']) assert.equal(c.rlErrMsg(x), DEF, String(x));
  assert.equal(c.rlErrMsg(new Error('limit-join')), c.rlErrMsg('limit-join'), 'supaCall 이 던진 Error(e.message = 코드)');
  assert.equal(c.rlErrMsg(new Error('HTTP 500')), DEF);
});

test('⑲ 상한 숫자 — RL_LIMITS 는 서버 RELAY_LIMITS 와 같고, 말에 그 숫자가 든다', () => {
  const c = rl(), S_ = srv(), L = S_.RELAY_LIMITS;
  assert.deepEqual(J(c.RL_LIMITS), J(L));
  assert.ok(c.rlErrMsg('full').includes(L.members + '명'), 'full');
  assert.ok(c.rlErrMsg('limit-own').includes(L.own + '개'), 'limit-own');
  assert.ok(c.rlErrMsg('limit-join').includes(L.join + '개'), 'limit-join');
  assert.ok(c.rlErrMsg('bad-name').includes(L.name + '자'), 'bad-name');
  assert.ok(c.rlErrMsg('taken').includes(L.minutes + '분'), 'taken');
  assert.ok(c.rlErrMsg('bad-code').includes(S_.RELAY_CODE_LEN + '자'), 'bad-code');
});

test('⑳ js/relay.js — 맨 위 이름은 모두 rl · RL_ · render/open…Relay…(전역 스크립트 — 겹치면 파일이 통째로 안 실린다)', () => {
  const src = read('js', 'relay.js');
  const names = (src.match(/^(?:async )?function [A-Za-z0-9_$]+|^(?:var|let|const|class) [A-Za-z0-9_$]+/gm) || []).map((x) => x.split(' ').pop());
  assert.ok(names.includes('rlMarks') && names.includes('RL_LIMITS'), '이름을 못 읽었다 — 이 검사가 낡았다');
  assert.deepEqual(names.filter((n) => !/^(rl[A-Z]\w*|RL_[A-Z0-9_]+|(render|open)Relay[A-Z]\w*)$/.test(n)), [], '머리글자가 다른 맨 위 이름');
});
```

`tests/lazy-load.test.cjs` 의 이름 겹침 목록(`grep -n "for (const f of \['app.js', 'js/config.js'" tests/lazy-load.test.cjs` — 204줄 근처). 전:
```js
  for (const f of ['app.js', 'js/config.js', 'js/api.js', 'js/push.js', 'js/psalm.js', 'js/events.js', 'js/edu.js', 'js/duty.js', 'js/prayer.js', 'js/pilsa.js', 'js/ministry.js', 'js/navi.js', 'js/sc-agent.js'])
```
후:
```js
  for (const f of ['app.js', 'js/config.js', 'js/api.js', 'js/push.js', 'js/psalm.js', 'js/events.js', 'js/edu.js', 'js/duty.js', 'js/prayer.js', 'js/pilsa.js', 'js/ministry.js', 'js/navi.js', 'js/sc-agent.js', 'js/relay.js'])
```

- [ ] **Step 2: 실패를 확인한다**

```bash
cd /c/Projects/bible-memorize-church-app-v2
node --test tests/relay-front.test.cjs 2>&1 | grep -E '^# (pass|fail)'
node --test tests/lazy-load.test.cjs 2>&1 | grep -E '^# (pass|fail)'
```
Expected:
- `relay-front` — `# pass 8` · `# fail 14` (Task 8 의 여덟은 그대로 지나가고 새 열넷이 `ENOENT … relay.js` 로 걸린다)
- `lazy-load` — `# fail 1` (이름 겹침 시험이 `ENOENT … relay.js`)

- [ ] **Step 3: 순수 구간을 쓴다** — `js/relay.js` (새 파일 · 이 Task 에서는 아래가 전부)

```js
// ✍️ 릴레이 성경쓰기 — 초대 모임이 교회가 고른 책 한 권을 앱에서 따라 치며 이어 쓴다(2026-12-02 · 설계 docs/superpowers/specs/2026-12-02-relay-bible-writing-design.md)
//   지연 파일(LAZY_JS.relay) — 첫 화면 「함께」의 ✍️ 단추를 누를 때 · 단추가 보이면 한가할 때 · 초대 링크(?relay=코드)로 들어왔을 때 받는다.
//   문(relayVisible) · 초대 코드 받기(relayTakeInvite · relayInviteMaybeOpen)는 app.js 에 있다 — 첫 화면이 동기로 부르는 것은 이 파일에 두지 않는다(docs/notes/lazy-load.md).
//   ⚠️ 문은 단추를 숨길 뿐 — 막는 것은 서버(relay* 액션이 relayOpen 을 보고 closed)다.
//   ⚠️ 서버 글자(모임 이름 · 멤버 이름 · 바통 말 · 본문)는 모두 rlEsc 를 거쳐 그린다.
//   ⚠️ 맨 위 이름은 모두 rl · RL_ · render/open…Relay… 로 시작한다 — 전역 스크립트라 app.js · 다른 js 와 이름이 겹치면(특히 const) 이 파일이 통째로 안 실린다
//      (tests/relay-front.test.cjs ⑳ · tests/lazy-load.test.cjs 이름 겹침).
//   ⚠️ supaCall(js/api.js)은 { ok:false, error } 를 Error(코드)로 던진다 — 화면은 .catch(function (e) { … rlErrMsg(e) … }) 로 받는다(rlErrMsg 는 Error 도 받는다).
//   ⚠️ 위 구절 띠에 .test-ref-sticky 를 쓰지 않는다(아이폰 앱이 그 띠를 읽는다) — .rl-ref 를 쓴다.

// ── 릴레이 성경쓰기 순수 함수 (여기부터) ──
// 상한 숫자 — 서버 RELAY_LIMITS(relay.ts)와 같다. 지키는 것은 SQL 함수이고 여기서는 말에만 쓴다(tests/relay-front.test.cjs ⑲ 가 맞댄다).
var RL_LIMITS = { members: 30, own: 3, join: 5, name: 20, claim: 3, minutes: 30 };
function rlEsc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
// 셀 글자 = 견주는 글자 — 한글 음절(가~힣) · 영문 소문자 · 숫자. 나머지(띄어쓰기 · 문장부호 · 자모 · 이모지 · 전각)는 안 본다.
function rlIsCell(ch) {
  if (typeof ch !== 'string' || ch.length !== 1) return false;
  var c = ch.charCodeAt(0);
  return (c >= 0xAC00 && c <= 0xD7A3) || (c >= 0x61 && c <= 0x7A) || (c >= 0x30 && c <= 0x39);
}
// 서버 relayNorm 과 같은 결과 — NFC → 소문자 → 셀 글자만(⑨ 가 같은 표본으로 맞댄다)
function rlNorm(s) {
  var t = String(s == null ? '' : s).normalize('NFC').toLowerCase(), out = '';
  for (var i = 0; i < t.length; i++) if (rlIsCell(t.charAt(i))) out += t.charAt(i);
  return out;
}
// 따라 치기 표시 — 본문 글자마다 ok · bad · todo · skip · pending 하나(규칙은 계획서 Task 9 머리 · 시험 ⑩~⑬)
//   ⚠️ 조합 중(composing)이면 친 글의 마지막 셀 글자는 같든 다르든 pending — 「몯」 · 천지인 「모ㅅ」 사이에 빨갛게 깜박이지 않게.
//   done 은 조합이 끝났고 · 모든 셀 글자가 ok 이고 · 넘친 글자가 없을 때만. 조합 중에 rlMarks(typed, body, false).done 이 참이면 「마지막 글자만 조합 중」.
function rlMarks(typed, body, composing) {
  var b = Array.from(String(body == null ? '' : body).normalize('NFC'));
  var t = rlNorm(typed);
  var last = composing ? t.length - 1 : -1;
  var marks = [], k = 0, cells = 0, allOk = true;
  for (var i = 0; i < b.length; i++) {
    var ch = b[i].toLowerCase();
    if (!rlIsCell(ch)) { marks.push('skip'); continue; }
    cells++;
    if (k >= t.length) { marks.push('todo'); allOk = false; }
    else if (k === last) { marks.push('pending'); allOk = false; }
    else if (t.charAt(k) === ch) marks.push('ok');
    else { marks.push('bad'); allOk = false; }
    k++;
  }
  return { marks: marks, done: !composing && cells > 0 && allOk && t.length === cells };
}
function rlRef(short, ch, vs) { return String(short == null ? '' : short) + ' ' + ch + ':' + vs; }
// KST 날(YYYY-MM-DD) — 못 읽으면 ""
function rlKstDay(ms) {
  if (typeof ms !== 'number' || !isFinite(ms)) return '';
  return new Date(ms + 9 * 3600 * 1000).toISOString().slice(0, 10);
}
// 「오늘 바통: ○○님이 3:12까지」 — baton = relayHome 의 run.baton {name, ch, vs, at} | null · now(ms)는 시험용(없으면 지금)
//   ⚠️ 글자 그대로 돌려준다 — 이름이 들어 있으니 그릴 때 rlEsc.
function rlBatonText(baton, now) {
  if (!baton || !baton.ch) return '아직 아무도 안 썼어요. 첫 바통을 잡아 주세요.';
  // 쓴 분이 모임을 나갔거나 계정을 지웠으면 서버가 name 을 비워 준다(relay_home) — 「아무도 안 썼다」는 거짓이니 「함께했던 분」
  var who = (baton.name ? String(baton.name) + '님이 ' : '함께했던 분이 ') + baton.ch + ':' + baton.vs + '까지';
  var n = typeof now === 'number' ? now : Date.now();
  var day = rlKstDay(Date.parse(baton.at));
  if (day && day === rlKstDay(n)) return '오늘 바통: ' + who;
  if (day && day === rlKstDay(n - 86400000)) return '어제 바통: ' + who;
  if (day) return '마지막 바통: ' + who + ' (' + Number(day.slice(5, 7)) + '/' + Number(day.slice(8, 10)) + ')';
  return '마지막 바통: ' + who;
}
// 책 고르기의 어림 — 「5명이 하루 5절이면 약 N일」(사람 · 하루 절 수가 0 이하면 1로 · 올림 · 절 수가 없으면 빈 글)
function rlEtaText(total, people, perDay) {
  var t = Math.floor(Number(total) || 0);
  if (t <= 0) return '';
  var p = Math.max(1, Math.floor(Number(people) || 0));
  var d = Math.max(1, Math.floor(Number(perDay) || 0));
  return p + '명이 하루 ' + d + '절이면 약 ' + Math.ceil(t / (p * d)) + '일';
}
// 진행 막대 — 0~100 정수 · 1절이라도 썼으면 1 이상 · 다 쓰기 전에는 99 이하(끝나지 않았는데 100% 로 보이지 않게)
function rlPct(written, total) {
  var t = Number(total) || 0;
  if (t <= 0) return 0;
  var w = Math.min(t, Math.max(0, Number(written) || 0));
  var p = Math.round(w * 100 / t);
  if (w > 0 && p === 0) p = 1;
  if (w < t && p === 100) p = 99;
  return p;
}
// 「K7MP-3QXA」 — 서버 relayCodeShow 와 같은 꼴 · 이미 나눈 것 · 소문자도 받는다 · 8자가 아니면 다듬은 글자 그대로
function rlCodeShow(code) {
  var s = String(code == null ? '' : code).toUpperCase().replace(/[^A-Z0-9]/g, '');
  return s.length === 8 ? s.slice(0, 4) + '-' + s.slice(4) : s;
}
// 서버 오류 코드 → 성도님이 읽는 말(짧은 존댓말 · 지금 어느 경우에도 사실인 말만 — 스킬 copy-truth)
var RL_ERR_DEFAULT = '잠시 뒤 다시 해 주세요.';
var RL_ERR = {
  'closed': '아직 열리지 않았어요.',
  'no-user': '계정을 찾지 못했어요. 로그아웃한 뒤 다시 로그인해 주세요.',   // 앱은 로그인한 뒤에만 부른다 — 이 답은 기기에 담긴 계정을 서버가 못 찾은 것
  'guardian': '보호자 확인을 마친 뒤에 함께할 수 있어요.',
  'bad-name': '모임 이름은 한 줄로 ' + RL_LIMITS.name + '자까지 적어 주세요.',
  'bad-code': '초대 코드 8자를 다시 확인해 주세요.',
  'book': '고를 수 없는 책이에요. 목록에서 다시 골라 주세요.',
  'limit-own': '모임지기로 맡을 수 있는 모임은 ' + RL_LIMITS.own + '개까지예요. 모임 하나를 닫은 뒤 다시 해 주세요.',
  'limit-join': '들어갈 수 있는 모임은 ' + RL_LIMITS.join + '개까지예요. 다른 모임을 나간 뒤 다시 해 주세요.',
  'full': '이 모임은 ' + RL_LIMITS.members + '명이 다 찼어요.',
  'no-code': '이 코드로 된 모임이 없어요. 초대한 분께 새 링크를 받아 주세요.',
  'closed-group': '닫힌 모임이라 들어갈 수 없어요.',
  'kicked': '이 모임에는 다시 들어갈 수 없어요.',
  'not-member': '이 모임에 들어가 있지 않아요.',
  'not-owner': '모임지기만 할 수 있어요.',
  'self': '모임지기 자신은 내보낼 수 없어요.',
  'taken': '이 절은 다른 분께 넘어갔어요. 맡은 시간(' + RL_LIMITS.minutes + '분)이 지났을 수 있어요.',
  'finished': '이 책은 끝까지 다 썼어요.',
  'active': '아직 쓰고 있는 책이 있어요. 그 책을 다 쓴 뒤에 다음 책을 고를 수 있어요.',
  'mismatch': '본문과 다른 글자가 있어요. 다시 살펴봐 주세요.',
  'no-run': '쓰고 있는 책을 찾지 못했어요. 모임 화면을 다시 열어 주세요.',
  'no-cell': '이 절을 찾지 못했어요. 모임 화면을 다시 열어 주세요.',
  'bad-op': '할 수 없는 요청이에요. 앱을 껐다가 다시 열어 주세요.',
  'no-member': '그 멤버를 찾지 못했어요. 이미 나가셨을 수 있어요.',
  'code-taken': '초대 코드가 겹쳤어요. 한 번 더 눌러 주세요.',
  'db': '서버에서 처리하지 못했어요. 잠시 뒤 다시 해 주세요.'
};
// 코드 문자열 또는 supaCall 이 던진 Error(e.message = 코드) — 모르는 코드(HTTP 500 · 통신 끊김 포함)는 기본 말
function rlErrMsg(code) {
  var c = code && typeof code === 'object' ? code.message : code;
  c = String(c == null ? '' : c);
  return Object.prototype.hasOwnProperty.call(RL_ERR, c) ? RL_ERR[c] : RL_ERR_DEFAULT;
}
// ── 릴레이 성경쓰기 순수 함수 (여기까지) ──
```

- [ ] **Step 4: 통과를 확인한다**

```bash
cd /c/Projects/bible-memorize-church-app-v2
node --check js/relay.js && echo syntax-ok
node --test tests/relay-front.test.cjs 2>&1 | grep -E '^# (pass|fail)'
node --test tests/lazy-load.test.cjs tests/home-groups.test.cjs 2>&1 | grep -E '^# (pass|fail)'
python tools/preflight.py 2>&1 | tail -3
```
Expected:
- `syntax-ok`
- `relay-front` — `# pass 22` · `# fail 0`
- `lazy-load` + `home-groups` — `# fail 0`
- preflight 끝 줄 — `모두 통과 — 배포해도 된다.`

⑨ · ⑬ · ⑭ · ⑲(서버와 맞대기)만 걸리면 **이 파일을 서버에 맞추지 말고** 두 쪽의 다른 점을 먼저 적는다 — 서버 규칙(`relayNorm` · `relayMatch` · `relayCodeShow` · `RELAY_LIMITS`)이 이름 표대로인지 본 뒤, 틀린 쪽을 고친다(서버면 Task 1 의 `tests/relay.test.cjs` 도 함께).

- [ ] **Step 5: 커밋한다(경로 지정)** — 커밋만. 푸시는 Task 13.

```bash
cd /c/Projects/bible-memorize-church-app-v2
git add js/relay.js tests/relay-front.test.cjs tests/lazy-load.test.cjs
git diff --cached --stat
git commit -F - <<'EOF'
feat(릴레이): ✍️ 릴레이 성경쓰기 화면 순수 함수 — 따라 치기 표시(rlMarks · 조합 중 빨강 금지) · 서버 relayNorm/relayMatch 와 같은 다듬기 · 바통 · 어림 날 수 · 오류 말 스물다섯(2026-12-02)

- js/relay.js 순수 구간(화면은 Task 10·11 이 아래에) · 맨 위 이름은 rl · RL_ · render/openRelay 만
- tests/relay-front.test.cjs ⑦~⑳ · lazy-load 이름 겹침 목록에 js/relay.js

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
git show --stat HEAD | tail -5
```
Expected: 세 파일만(`js/relay.js` · `tests/relay-front.test.cjs` · `tests/lazy-load.test.cjs`).

---

---

### Task 10: 모임 화면 — 첫 화면 · 만들기 · 초대 판 · 들어가기 · 모임 자세히 · 관리

**Files:**
- Modify: `js/relay.js` (Task 9 의 순수 구간 끝 표식 `// ── 릴레이 성경쓰기 순수 함수 (여기까지) ──` 줄 **아래, 파일 끝**에 화면 구간을 붙인다)
- Modify: `tests/relay-front.test.cjs` (맨 끝에 화면 시험을 붙인다)

**Interfaces:**
- Consumes (Task 9 순수 구간): `rlEsc` `rlPct` `rlBatonText` `rlEtaText` `rlCodeShow` `rlErrMsg` (Task 11 이 `rlMarks` `rlRef`).
- Consumes (Task 8): `api.relayHome(user_id)` `api.relayBooks(user_id)`(사람을 싣는다 — 🧪 기간에 서버가 시험 참여자를 가른다) `api.relayCreate(user_id, name, book)` `api.relayPeek(user_id, code)` `api.relayJoin(user_id, code)` `api.relayLeave(user_id, group)` `api.relayManage(user_id, group, op, extra)` `api.relayNext(user_id, group, book)` · `relayCodeNormClient(raw)` · `RELAY_KEY`(있으면 — `closed` 를 받으면 비운다).
- Consumes (기존 app.js · js/config.js): `loadUser()` `renderEntryScreen()` `homeFabLabel(u, true)` `renderSummary()` `appConfirm(html, {title, okText, cancelText, danger})`(Promise\<boolean\> · **msg 는 HTML** — 그래서 `rlEsc` 를 거친 글을 넘긴다) `appAlert(html)` `logFeature(feature, item)` · 전역 `KAKAO_JS_KEY`(운영 주소에서만 값 · 개발은 빈 글).
- Consumes (기존 · supaCall 꼴): 서버가 `{ok:false, error}` 를 주면 `Error(message=코드)` 를 던지고 응답을 `e.data` 에 단다. 통신이 끊기면 `e.data` 가 없다.
- Produces (전역 · 이름 표 그대로): `renderRelayHome()` `renderRelayCreate()` `openRelayInvite(group)` `openRelayJoin(code)` `renderRelayGroup(groupId)` `renderRelayManage(groupId)` · 상태 `rlState = { groups, books, cur }`(cur = 지금 보는 모임 id) · 카카오 `rlKakaoLoad()` `RL_KAKAO_SDK`.
- Produces (화면 구간의 도우미 — 이름 표에 없던 것 · 모두 `rl` 로 시작): `rlTick` `rlW` `rlKakaoP` `RL_SITE` `RL_DONE_DAYS` · `rlCode(e)` `rlRaw(code)` `rlCut(s, n)` `rlInviteUrl(code)` `rlInviteText(g)` `rlDayText(iso)` `rlSeen(runId)` `rlMarkSeen(runId)` `rlUnseenDone(groups, now, isSeen)` `rlBarHtml(p)` `rlCardHtml(g)` `rlMapHtml(chapters)` `rlMembersHtml(members)` `rlBooksHtml(books, sel, people)` `rlOn(id, fn)` `rlSay(msg, id)` `rlShell(u, noFab)` `rlWrap()` `rlFail(text, back)` `rlErrOf(e)` `rlFetchHome(u)` `rlGroupById(gid)` `rlBooks(u)` `rlCodeFromInput(v)` `rlWire(w)` `rlDrawHome(groups)` `rlDrawGroup(u, g)` `rlLeave(u, g)` `rlDrawManage(u, g, note)` `rlAfterManage(u, gid, note, then)` `rlPickNext(gid)` `rlSheet(title, html)` `rlKakaoKey()` `rlKakaoDevice()` `rlKakaoSend(tpl, sayId)`.

> 늦게 온 응답: 화면을 바꾸는 `.then` 은 요청 앞에서 잡은 `rlTick`(t0 · my)과 견주고 **`rlWrap()`(릴레이 화면이 아직 떠 있나)도 본다** — 「첫 화면으로」 말고 다른 길(알림 · 뒤로가기 등)로 나가면 `rlTick` 이 안 오른다. 아래에서 올라오는 판은 닫혔으면(`!s.el.parentNode`) 그만.
> 옷은 디자인 개편 A안 — 흰 카드 줄 · 아래에서 올라오는 판(초대 · 다음 책) · **「첫 화면으로」(`.home-fab`)는 늘 아래**(`docs/notes/design-refresh.md` 64줄). 확인 창은 앱 공용 `appConfirm`(봉사 당번 · 교육이 쓰는 것). 멤버는 **들어온 차례 그대로** — 쓴 절 수로 늘어놓지 않는다.

- [ ] **Step 1: 실패하는 시험을 쓴다** — `tests/relay-front.test.cjs` **맨 끝**에 붙인다(위쪽 Task 8 · 9 가 쓴 이름과 겹치지 않게 모두 `S_` 로 시작한다 — 파일 전체를 DOM 없이 실어 HTML 조각 함수를 부른다).

```js
// ── 화면(Task 10~12) — js/relay.js 파일 전체를 DOM 없이 싣고 HTML 조각 함수를 부른다 · 글자 검사 ──
//   ⚠️ 위쪽 시험(Task 8 · 9)의 이름과 겹치지 않게 여기 이름은 모두 S_ 로 시작한다.
const S_fs = require('node:fs'), S_path = require('node:path'), S_vm = require('node:vm');
const S_test = require('node:test').test, S_ok = require('node:assert/strict');
const S_read = (...f) => S_fs.readFileSync(S_path.join(__dirname, '..', ...f), 'utf8').replace(/\r\n/g, '\n');   // 윈도 체크아웃의 CRLF — 줄 끝 정규식이 빗나가지 않게
const S_SRC = S_read('js', 'relay.js');
const S_END = '// ── 릴레이 성경쓰기 순수 함수 (여기까지) ──';
const S_SCREEN = S_SRC.slice(S_SRC.indexOf(S_END) + S_END.length);   // 화면 구간(순수 구간 아래 전부)
const S_CODE = S_SRC.split('\n').map((l) => l.replace(/(^|\s)\/\/.*$/, '')).join('\n');   // 주석을 뗀 코드(파일 머리 주석이 「쓰지 말 것」으로 그 이름을 적어 둔다)
function S_load() { const c = {}; S_vm.createContext(c); S_vm.runInContext(S_SRC, c); return c; }   // 맨 위 코드가 DOM 을 건드리면 여기서 던진다
const S_G = () => ({
  id: 'g"1', name: '<img src=x onerror=alert(1)>', code: 'K7MP-3QXA', owner: true, created_at: '2026-12-01T01:00:00Z',
  run: {
    id: 'r-1', book: 'phil', title: '<b>빌립보서</b>', short: '빌', total: 104, written: 62, started_at: '2026-12-01T01:00:00Z',
    chapters: [{ ch: 1, total: 30, written: 30 }, { ch: 2, total: 30, written: 24 }, { ch: 3, total: 21, written: 8 }, { ch: 4, total: 23, written: 0 }],
    baton: { name: '<i>가상</i>', ch: 3, vs: 8, at: '2026-12-02T03:00:00Z' },
  },
  finished: [{ run_id: 'r-0', book: 'jonah', title: '요나', started_at: '2026-11-20T01:00:00Z', finished_at: '2026-11-28T09:00:00Z', total: 48 }],
  members: [
    { mid: 1, name: '첫째분', label: '첫째분', count: 5, today: true, me: true },
    { mid: 2, name: '둘째분', label: '둘째분', count: 30, today: true, me: false },
    { mid: 3, name: '<s>셋째분</s>', label: '<s>셋째분</s>(화평)', count: 12, today: false, me: false },
  ],
});

S_test('화면 함수 여섯은 전역 함수 — 파일 전체를 DOM 없이 실어도 던지지 않는다', () => {
  const c = S_load();
  for (const n of ['renderRelayHome', 'renderRelayCreate', 'openRelayInvite', 'openRelayJoin', 'renderRelayGroup', 'renderRelayManage', 'rlKakaoLoad']) {
    S_ok.equal(typeof c[n], 'function', n + ' 이 없다');
  }
  S_ok.deepEqual(JSON.parse(JSON.stringify(c.rlState)), { groups: [], books: [], cur: null });
});

S_test('rlCardHtml — 서버 글자는 막아서 그린다 · 진행 막대 · 바통 · 다 쓴 모임은 다음 책', () => {
  const c = S_load(), g = S_G();
  const h = c.rlCardHtml(g);
  S_ok.ok(!h.includes('<img') && !h.includes('<b>빌') && !h.includes('<i>가상'), '서버 글자가 그대로 들어갔다');
  S_ok.ok(h.includes('&lt;img') && h.includes('g&quot;1'));
  S_ok.match(h, /<span style="width:\d{1,3}%">/);
  S_ok.match(h, /data-write="g&quot;1"/);
  S_ok.ok(h.includes('62/104절'));
  g.run = null;
  const h2 = c.rlCardHtml(g);
  S_ok.match(h2, /data-next="g&quot;1"/);
  S_ok.ok(!h2.includes('data-write'));
});

S_test('rlMembersHtml — 들어온 차례 그대로(쓴 절 수로 늘어놓지 않는다) · 오늘 ✍️ · 나', () => {
  const c = S_load(), h = c.rlMembersHtml(S_G().members);
  const a = h.indexOf('첫째분'), b = h.indexOf('둘째분'), d = h.indexOf('셋째분');
  S_ok.ok(a >= 0 && a < b && b < d, '들어온 차례가 아니다');
  S_ok.equal((h.match(/✍️/g) || []).length, 2);
  S_ok.equal((h.match(/class="rl-me"/g) || []).length, 1);
  S_ok.ok(!h.includes('<s>') && h.includes('&lt;s&gt;'));
  S_ok.ok(h.includes('30절') && h.includes('12절'));
});

S_test('rlMapHtml — 장마다 칸 하나 · 다 쓴 장은 full · 채운 만큼 --p', () => {
  const c = S_load(), h = c.rlMapHtml(S_G().run.chapters);
  S_ok.equal((h.match(/class="rl-ch/g) || []).length, 4);
  S_ok.equal((h.match(/rl-ch full/g) || []).length, 1);
  S_ok.match(h, /style="--p:\d{1,3}%"/);
  S_ok.equal(c.rlMapHtml(null), '<div class="rl-map"></div>');
});

S_test('rlBooksHtml — 고른 책 하나 · 절 수 · 이름 막기', () => {
  const c = S_load();
  const h = c.rlBooksHtml([{ book: 'phil', title: '<b>빌</b>', short: '빌', verseCount: 104 }, { book: 'jas', title: '야고보서', short: '약', verseCount: 108 }], 'jas', 5);
  S_ok.equal((h.match(/aria-checked="true"/g) || []).length, 1);
  S_ok.match(h, /class="rl-book on" role="radio" aria-checked="true" data-book="jas"/);
  S_ok.ok(h.includes('104절') && h.includes('108절'));
  S_ok.ok(!h.includes('<b>빌'));
});

S_test('초대 링크 · 카톡 글 — 코드 8자 · 카드 표 없음 · 200자 안', () => {
  const c = S_load();
  S_ok.equal(c.rlInviteUrl('k7mp-3qxa'), 'https://gocheok.onlybible.kr/?relay=K7MP3QXA');
  const g = S_G(); g.name = '가'.repeat(20); g.run.title = '데살로니가후서';
  const t = c.rlInviteText(g);
  S_ok.ok(Array.from(t).length <= 200, '카톡 글 템플릿은 200자까지');
  S_ok.ok(t.includes(c.rlCodeShow('K7MP3QXA')), '코드가 없다');
  S_ok.ok(!t.includes('kk=') && !c.rlInviteUrl('K7MP3QXA').includes('kk='));
});

S_test('rlDayText — 한국 날짜 · 틀린 값은 빈 글', () => {
  const c = S_load();
  S_ok.equal(c.rlDayText('2026-12-01T16:00:00Z'), '2026.12.02');
  S_ok.equal(c.rlDayText('x'), '');
  S_ok.equal(c.rlDayText(null), '');
});

S_test('rlUnseenDone — 끝난 지 14일 안 · 아직 안 본 완주만', () => {
  const c = S_load(), gs = [S_G()], now = Date.parse('2026-12-02T00:00:00Z');
  const d = c.rlUnseenDone(gs, now, () => false);
  S_ok.equal(d && d.run.run_id, 'r-0');
  S_ok.equal(c.rlUnseenDone(gs, now, () => true), null);
  S_ok.equal(c.rlUnseenDone(gs, Date.parse('2026-12-20T00:00:00Z'), () => false), null);
  S_ok.equal(c.rlUnseenDone([], now, () => false), null);
});

S_test('rlCode — 서버 코드만 · 통신 오류는 빈 글', () => {
  const c = S_load();
  S_ok.equal(c.rlCode({ data: { error: 'full' } }), 'full');
  S_ok.equal(c.rlCode(new Error('Failed to fetch')), '');
  S_ok.equal(c.rlCode(null), '');
});

S_test('rlCodeFromInput — 링크나 초대 글을 통째로 붙여 넣어도 relay= 뒤만 · 그다음 코드 다듬기', () => {
  const c = S_load();
  S_ok.equal(c.rlCodeFromInput('https://gocheok.onlybible.kr/?relay=K7MP3QXA'), 'K7MP3QXA');
  S_ok.equal(c.rlCodeFromInput('✍️ 릴레이 성경쓰기 초대 「사랑방」 모임 · 빌립보서 초대 코드 K7MP-3QXA 앱의 「✍️ 릴레이 성경쓰기」 https://gocheok.onlybible.kr/?relay=K7MP3QXA&x=1'), 'K7MP3QXA', '초대 글 전체(「링크 복사」로 보낸 글)');
  S_ok.equal(c.rlCodeFromInput(' k7mp-3qxa '), 'K7MP3QXA');
  S_ok.equal(c.rlCodeFromInput('K7MP-3QX'), '');
  S_ok.equal(c.rlCodeFromInput(null), '');
});

S_test('늦게 온 응답은 다른 화면을 덮지 않는다 — 나가기(요청 앞에서 잡은 rlTick 과 견준다)', async () => {
  const c = S_load(), seen = { home: 0, alerts: 0 };
  let res;
  c.document = { querySelector: (s) => (s === '.rl-wrap' ? {} : null), getElementById: () => null };
  c.loadUser = () => ({ user_id: 'u1' });
  c.renderRelayHome = () => { seen.home++; };
  c.appConfirm = () => Promise.resolve(true);
  c.appAlert = () => { seen.alerts++; };
  c.api = { relayLeave: () => new Promise((r) => { res = r; }) };
  c.rlLeave({ user_id: 'u1' }, { id: 'g1', owner: false, members: [{ mid: 1 }, { mid: 2 }] });
  await new Promise((r) => setImmediate(r));
  S_ok.equal(typeof res, 'function', '나가기를 보내지 않았다');
  c.rlTick++;   // 그사이 다른 화면으로 갔다
  res({ ok: true });
  await new Promise((r) => setImmediate(r));
  S_ok.deepEqual(seen, { home: 0, alerts: 0 }, '늦게 온 나가기 답이 다른 화면을 릴레이 첫 화면으로 덮었다');
});

S_test('글자 검사 — HTML 줄에 서버 글자를 rlEsc 없이 넣지 않는다 · 위 띠 클래스 · 카드 표 · 측정 2·3 · 카카오 글 템플릿', () => {
  const html = S_SCREEN.split('\n').filter((l) => /['"]</.test(l));
  const raw = html.filter((l) => /\+\s*[A-Za-z_$][\w$.]*\.(name|title|label|short|code|text|book|id)\s*\+/.test(l));
  S_ok.deepEqual(raw, [], 'rlEsc 없이 서버 글자를 넣는 줄');
  S_ok.ok(!S_CODE.includes('test-ref-sticky'), '아이폰 앱이 읽는 위 띠 클래스를 쓰면 안 된다');
  S_ok.ok(!S_CODE.includes('kk=1'), '초대 링크에 카드 표를 붙이면 routeKakaoCard 가 주소를 버린다');
  S_ok.match(S_SCREEN, /logFeature\('relay', 2\)/);
  S_ok.match(S_SCREEN, /logFeature\('relay', 3\)/);
  S_ok.match(S_SCREEN, /objectType: 'text'/);
  S_ok.match(S_SCREEN, /buttonTitle: '모임에 들어가기'/);
  S_ok.match(S_SCREEN, /api\.relayBooks\(\(u && u\.user_id\) \|\| ''\)/, '책 목록도 사람을 싣는다(🧪 기간 — 서버가 시험 참여자를 가른다)');
  S_ok.ok(!/rlBooks\(\)/.test(S_CODE), 'rlBooks(u) 로 부른다');
  S_ok.match(S_SCREEN, /if \(then && rlWrap\(\)\) then\(g\);/, '관리 뒤 판(새 코드 초대 판)은 화면이 그대로일 때만');
  S_ok.ok(S_SCREEN.includes('받은 분이 링크를 누르면 들어갈지 묻는 화면이 떠요.') && !S_SCREEN.includes('바로 들어올 수 있어요'), '초대 판 말 — 링크를 누르면 묻는 화면이 뜬다(바로 들어오지 않는다)');
  S_ok.ok(!/maxlength="12"/.test(S_SCREEN), '초대 코드 칸 — 링크를 통째로 붙여 넣으면 잘린다');
});

S_test('카카오 SDK — pray-share 의 KAKAO_SDK 와 같은 주소 · 같은 SRI', () => {
  const PSH = S_read('js', 'pray-share.js');
  const want = /const KAKAO_SDK = \{ src: "([^"]+)", integrity: "([^"]+)" \}/.exec(PSH);
  const got = /var RL_KAKAO_SDK = \{ src: '([^']+)', integrity: '([^']+)' \}/.exec(S_SRC);
  S_ok.ok(want && got, '둘 중 하나를 못 찾았다');
  S_ok.equal(got[1], want[1]);
  S_ok.equal(got[2], want[2]);
});

S_test('맨 위 이름이 app.js · 다른 js 파일과 겹치지 않는다(지연 파일은 받는 순간 SyntaxError)', () => {
  const top = (s) => new Set([...s.matchAll(/^(?:var|let|const|function|async function|class)\s+([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]));
  const mine = top(S_SRC);
  const dir = S_path.join(__dirname, '..', 'js');
  const others = [S_path.join(__dirname, '..', 'app.js')].concat(S_fs.readdirSync(dir).filter((f) => f.endsWith('.js') && f !== 'relay.js').map((f) => S_path.join(dir, f)));
  const hit = [];
  for (const f of others) { const t = top(S_fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n')); for (const n of mine) if (t.has(n)) hit.push(S_path.basename(f) + ':' + n); }
  S_ok.deepEqual(hit, []);
});
```

- [ ] **Step 2: 실패를 확인한다**

Run: `node --test tests/relay-front.test.cjs 2>&1 | grep -E "^# (pass|fail)|not ok" | head -20`
Expected: 새 시험 14개 가운데 13개가 `not ok`(첫 줄 「renderRelayHome 이 없다」 · 그 뒤 `c.rlCardHtml is not a function` 꼴 · 「카카오 SDK」는 「둘 중 하나를 못 찾았다」) — 「맨 위 이름」 하나는 순수 구간 이름만 있어 통과한다. 위쪽 Task 8 · 9 시험은 그대로 통과 → 새 시험 몫은 `fail 13`.

- [ ] **Step 3: 화면 구간을 쓴다** — `js/relay.js` 순수 구간 끝 표식 줄 아래(파일 끝)에 그대로 붙인다.

```js

// ── 화면 (여기부터 · 순수 구간 아래) ──
//   본보기: js/ministry-view.js(화면 번호로 늦은 응답 막기 · 아래 「첫 화면으로」 .home-fab) · js/duty.js(appConfirm 확인 창).
//   ⚠️ 서버 글자(모임 이름 · 책 이름 · 멤버 이름 · 코드 · id)는 모두 rlEsc 를 거쳐 그린다 — tests/relay-front.test.cjs 가 HTML 줄을 훑는다.
//   ⚠️ 맨 위 이름은 모두 rl · RL_ 로 시작한다 — app.js 의 let/const 와 겹치면 이 파일을 받는 순간 SyntaxError(docs/notes/lazy-load.md).
//   supaCall 은 서버의 { ok:false, error } 를 Error 로 던진다(message = 코드 · e.data = 응답) — 코드는 rlCode(e) 로 읽는다. 통신이 끊기면 ''.
//   멤버는 들어온 차례 그대로 그린다 — 쓴 절 수로 늘어놓지 않는다(순위 화면이 아니다 · 설계 ②-4).
var rlState = { groups: [], books: [], cur: null };   // groups = relayHome 의 모임들 · books = relayBooks · cur = 지금 보는 모임 id
var rlTick = 0;     // 화면을 그릴 때마다 올라간다 — 늦게 온 응답이 다른 화면을 덮지 않게(mvState.screen 과 같은 꼴)
var rlW = null;     // 따라 치기 상태(Task 11) — 다른 화면으로 가면 null(늦게 온 쓰기 답을 버린다)
var rlKakaoP = null;
var RL_SITE = 'https://gocheok.onlybible.kr/';
var RL_DONE_DAYS = 14;   // 완주 카드는 끝난 지 이만큼 안에서만 한 번 — 나중에 들어온 분께 오래된 완주를 띄우지 않는다
// 카카오 SDK — js/pray-share.js 의 KAKAO_SDK 와 같은 주소 · 같은 SRI(시험이 맞댄다 · 판을 바꾸면 둘을 함께).
//   이름을 따로 두는 까닭: 두 파일이 함께 실리면 같은 const 이름은 SyntaxError.
var RL_KAKAO_SDK = { src: 'https://t1.kakaocdn.net/kakao_js_sdk/2.8.4/kakao.min.js', integrity: 'sha384-BGX7Wb16GmRFagri4bLJV2DgipVZaU2AI812GZtHtHzzDQJnfHasDXN5houxv45w' };

function rlCode(e) { return e && e.data && typeof e.data.error === 'string' ? e.data.error : ''; }
function rlRaw(code) { return String(code == null ? '' : code).toUpperCase().replace(/[^A-Z0-9]/g, ''); }   // 「K7MP-3QXA」 → 「K7MP3QXA」
// 초대 코드 칸 — 링크나 초대 글을 통째로 붙여 넣으면 relay= 뒤만 떼어 쓴다 · 그다음 app.js relayCodeNormClient(서버 relayCodeNorm 과 같은 규칙 · 없으면 같은 뜻으로)
function rlCodeFromInput(v) {
  var s = String(v == null ? '' : v), m = /[?&]relay=([^&#\s]*)/i.exec(s);
  if (m) s = m[1];
  if (typeof relayCodeNormClient === 'function') return relayCodeNormClient(s);
  var r = rlRaw(s); return r.length === 8 ? r : '';
}
function rlCut(s, n) { var a = Array.from(String(s == null ? '' : s)); return a.length > n ? a.slice(0, n - 1).join('') + '…' : a.join(''); }
// 초대 링크 — 코드 8자만. ⚠️ 카카오 카드 표(kk)를 붙이지 않는다: routeKakaoCard 가 그 표를 보면 주소를 버리고 첫 화면(설치 안내)으로 보낸다.
function rlInviteUrl(code) { return RL_SITE + '?relay=' + encodeURIComponent(rlRaw(code)); }
// 카톡 글 템플릿(200자까지) — 모임 이름 · 책 · 코드 · 코드 넣는 곳. 링크는 템플릿의 link · 단추로 따로 간다.
function rlInviteText(g) {
  var title = g && g.run && g.run.title ? String(g.run.title) : '';
  return rlCut('✍️ 릴레이 성경쓰기 초대\n「' + String((g && g.name) || '') + '」 모임' + (title ? ' · ' + title : '') +
    '\n성경 한 권을 함께 이어 써요.\n초대 코드 ' + rlCodeShow(rlRaw(g && g.code)) +
    '\n앱의 「✍️ 릴레이 성경쓰기」 → 「초대 코드 넣기」에 이 코드를 넣어도 돼요.', 200);
}
function rlDayText(iso) {   // 한국 날짜 2026.12.02 — 틀린 값은 빈 글
  var t = Date.parse(iso || '');
  if (isNaN(t)) return '';
  var d = new Date(t + 9 * 3600000);
  return d.getUTCFullYear() + '.' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '.' + ('0' + d.getUTCDate()).slice(-2);
}
function rlSeen(runId) { try { return localStorage.getItem('relay-seen:' + runId) === '1'; } catch (e) { return true; } }   // 못 읽으면 본 것으로 — 열 때마다 같은 카드가 뜨지 않게
function rlMarkSeen(runId) { try { localStorage.setItem('relay-seen:' + runId, '1'); } catch (e) {} }
// 아직 안 본 완주 — 모임마다 가장 최근 완주 하나(finished 는 최근 것부터) · 끝난 지 RL_DONE_DAYS 안 · isSeen 이 거짓
function rlUnseenDone(groups, now, isSeen) {
  for (var i = 0; i < (groups || []).length; i++) {
    var g = groups[i], f = g && g.finished && g.finished[0];
    if (!f || !f.run_id) continue;
    var t = Date.parse(f.finished_at || '');
    if (isNaN(t) || now - t > RL_DONE_DAYS * 86400000) continue;
    if (!isSeen(f.run_id)) return { group: g, run: f };
  }
  return null;
}
function rlBarHtml(p) {
  return '<div class="rl-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + p + '"><span style="width:' + p + '%"></span></div>';
}
function rlCardHtml(g) {   // 릴레이 첫 화면의 모임 카드
  var r = g.run;
  var head = '<div class="rl-card-h"><b class="rl-gname">' + rlEsc(g.name) + '</b>' + (g.owner ? '<i class="rl-tag">모임지기</i>' : '') + '</div>';
  if (!r) {
    return '<div class="rl-card">' + head + '<p class="rl-sub">책 한 권을 다 썼어요. 다음 책을 골라 주세요.</p>' +
      '<div class="rl-card-b"><button class="rl-btn rl-go" data-next="' + rlEsc(g.id) + '">다음 책 고르기</button>' +
      '<button class="rl-btn ghost" data-open="' + rlEsc(g.id) + '">모임 보기</button></div></div>';
  }
  var p = rlPct(r.written, r.total), baton = rlBatonText(r.baton);
  return '<div class="rl-card">' + head +
    '<p class="rl-sub">' + rlEsc(r.title) + ' · ' + (Number(r.written) || 0) + '/' + (Number(r.total) || 0) + '절</p>' + rlBarHtml(p) +
    (baton ? '<p class="rl-baton">' + rlEsc(baton) + '</p>' : '') +
    '<div class="rl-card-b"><button class="rl-btn rl-go" data-write="' + rlEsc(g.id) + '">이어 쓰기</button>' +
    '<button class="rl-btn ghost" data-open="' + rlEsc(g.id) + '">모임 보기</button></div></div>';
}
function rlMapHtml(chapters) {   // 장별 지도 — 장마다 칸 하나 · 채운 만큼 아래에서 위로 칠한다(--p)
  return '<div class="rl-map">' + (chapters || []).map(function (c) {
    var p = rlPct(c.written, c.total);
    return '<div class="rl-ch' + (p >= 100 ? ' full' : '') + '" style="--p:' + p + '%" aria-label="' + (Number(c.ch) || 0) + '장 ' + (Number(c.written) || 0) + '/' + (Number(c.total) || 0) + '절">' + (Number(c.ch) || 0) + '</div>';
  }).join('') + '</div>';
}
function rlMembersHtml(members) {   // 들어온 차례 그대로 — 이름 · 쓴 절 수 · 오늘 쓴 분 ✍️ · 나
  return '<div class="rl-mems">' + (members || []).map(function (m) {
    return '<div class="rl-mem' + (m.me ? ' me' : '') + '"><span class="rl-mname">' + rlEsc(m.label || m.name) + (m.me ? '<i class="rl-me">나</i>' : '') + '</span>' +
      '<span class="rl-mcnt">' + (m.today ? '<span class="rl-today" aria-label="오늘 쓰셨어요">✍️</span> ' : '') + (Number(m.count) || 0) + '절</span></div>';
  }).join('') + '</div>';
}
function rlBooksHtml(books, sel, people) {   // 책 고르기 줄 — 책 이름 · 절 수 · 「N명이 하루 5절이면 약 N일」
  return '<div class="rl-books" role="radiogroup" aria-label="책 고르기">' + (books || []).map(function (b) {
    var on = b.book === sel;
    return '<button type="button" class="rl-book' + (on ? ' on' : '') + '" role="radio" aria-checked="' + (on ? 'true' : 'false') + '" data-book="' + rlEsc(b.book) + '">' +
      '<b>' + rlEsc(b.title) + '</b><span>' + (Number(b.verseCount) || 0) + '절 · ' + rlEsc(rlEtaText(b.verseCount, people, 5)) + '</span></button>';
  }).join('') + '</div>';
}

// ── 화면 뼈대 ──
function rlOn(id, fn) { var b = document.getElementById(id); if (b) b.addEventListener('click', function (e) { fn(e); }); }
function rlSay(msg, id) { var s = document.getElementById(id || 'rl-say'); if (s) s.textContent = msg || ''; }
function rlWrap() { return document.querySelector('.rl-wrap'); }
// noFab = 따라 치기 — 「첫 화면으로」 대신 위 「‹ 모임」(자판이 올라오면 아래 고정 단추가 입력칸을 가린다 · 암송 화면 위 줄과 같은 꼴)
function rlShell(u, noFab) {
  var sh = document.getElementById('rl-sheet'); if (sh) sh.remove();   // 떠 있던 판은 화면이 바뀌면 닫는다
  rlW = null;
  var el = document.getElementById('app');
  el.innerHTML = '<div class="rl-wrap' + (noFab ? ' rl-writing' : '') + '"><div class="ev-loading">불러오는 중…</div></div>' +
    (noFab ? '' : '<button class="home-fab" id="rl-home" aria-label="첫 화면으로">' + homeFabLabel(u, true) + '</button>');
  window.scrollTo(0, 0);
  rlOn('rl-home', function () { rlTick++; rlW = null; renderSummary(); });
  return ++rlTick;
}
function rlFail(text, back) {
  var w = rlWrap(); if (!w) return;
  w.innerHTML = '<h2 class="rl-title">✍️ 릴레이 성경쓰기</h2><p class="rl-empty">' + rlEsc(text) + '</p>' +
    '<button class="rl-btn big ghost" id="rl-retry">' + (back ? '돌아가기' : '다시 열기') + '</button>';
  rlOn('rl-retry', function () { if (back) back(); else renderRelayHome(); });
}
function rlErrOf(e) {   // 오류 글 — 문이 닫혔다는 답이면 첫 화면 단추가 다음번에 사라지게 캐시를 비운다(사역신청 현황과 같은 꼴)
  var c = rlCode(e);
  if (c === 'closed') { try { if (typeof RELAY_KEY !== 'undefined') localStorage.setItem(RELAY_KEY, ''); } catch (x) {} }
  return rlErrMsg(c);
}
function rlFetchHome(u) {
  return api.relayHome(u.user_id || '').then(function (r) {
    if (!r || r.ok !== true) { var e = new Error((r && r.error) || 'db'); e.data = r || { error: 'db' }; throw e; }
    rlState.groups = r.groups || [];
    return rlState.groups;
  });
}
function rlGroupById(gid) {
  for (var i = 0; i < rlState.groups.length; i++) if (rlState.groups[i].id === gid) return rlState.groups[i];
  return null;
}
function rlBooks(u) {   // 사람을 싣는다 — 문이 "test" 일 때 서버가 시험 참여자를 가른다(없으면 closed → 🧪 기간에 만들기 · 다음 책이 막힌다)
  if (rlState.books.length) return Promise.resolve(rlState.books);
  return api.relayBooks((u && u.user_id) || '').then(function (r) { rlState.books = (r && r.books) || []; return rlState.books; });
}
// 카드 · 자세히 · 완주 화면의 단추 셋(이어 쓰기 · 모임 보기 · 다음 책) — 한 곳에서 받는다(onclick 이라 다시 그려도 겹치지 않는다)
function rlWire(w) {
  w.onclick = function (e) {
    var b = e.target.closest('[data-write],[data-open],[data-next]');
    if (!b) return;
    if (b.hasAttribute('data-write')) renderRelayWrite(b.getAttribute('data-write'));
    else if (b.hasAttribute('data-next')) rlPickNext(b.getAttribute('data-next'));
    else renderRelayGroup(b.getAttribute('data-open'));
  };
}

// ── 릴레이 첫 화면 ──
function renderRelayHome() {
  var u = loadUser(); if (!u) { renderEntryScreen(); return; }
  var my = rlShell(u);
  rlState.cur = null;
  rlFetchHome(u).then(function (groups) {
    if (my !== rlTick || !rlWrap()) return;   // 그사이 다른 화면으로 갔다(완주 화면이 덮지 않게)
    var d = rlUnseenDone(groups, Date.now(), rlSeen);
    if (d && typeof renderRelayDone === 'function') { renderRelayDone(d.group, d.run); return; }   // 다른 분이 마지막 절을 쓴 완주 — 다음에 열 때 한 번
    rlDrawHome(groups);
  }).catch(function (e) { if (my === rlTick) rlFail(rlErrOf(e)); });
}
function rlDrawHome(groups) {
  var w = rlWrap(); if (!w) return;
  if (!groups.length) {
    w.innerHTML = '<h2 class="rl-title">✍️ 릴레이 성경쓰기</h2>' +
      '<div class="rl-intro"><p>모임을 만들어 가족 · 목장 · 친구를 초대하고, 성경 한 권을 함께 이어 써요.</p>' +
      '<p>한 번에 세 절씩 앱에 따라 치면 다음 분께 바통이 넘어가요.</p></div>' +
      '<button class="rl-btn big" id="rl-new">모임 만들기</button>' +
      '<button class="rl-btn big ghost" id="rl-code">초대 코드 넣기</button>' +
      '<p class="rl-note">초대 링크를 받으셨으면 그 링크를 눌러 주세요.</p>';
  } else {
    w.innerHTML = '<h2 class="rl-title">✍️ 릴레이 성경쓰기</h2>' + groups.map(rlCardHtml).join('') +
      '<div class="rl-more"><button class="rl-btn ghost" id="rl-new">모임 만들기</button><button class="rl-btn ghost" id="rl-code">초대 코드 넣기</button></div>';
  }
  rlOn('rl-new', function () { renderRelayCreate(); });
  rlOn('rl-code', function () { openRelayJoin(''); });
  rlWire(w);
}

// ── 모임 만들기 — 이름 → 책 → 만들기 → 모임 자세히 위에 초대 판 ──
function renderRelayCreate() {
  var u = loadUser(); if (!u) { renderEntryScreen(); return; }
  var my = rlShell(u), pick = '';
  rlBooks(u).then(function (list) {
    if (my !== rlTick) return;
    var w = rlWrap(); if (!w) return;
    w.innerHTML = '<div class="rl-top"><h2 class="rl-title">모임 만들기</h2><button class="back-btn" id="rl-back">‹ 릴레이</button></div>' +
      '<label class="rl-lbl" for="rl-name">모임 이름 <span>20자까지</span></label>' +
      '<input id="rl-name" class="rl-field" type="text" maxlength="20" autocomplete="off" enterkeyhint="done" placeholder="예: 사랑방 모임">' +
      '<p class="rl-lbl">함께 쓸 책</p><div id="rl-books">' + rlBooksHtml(list, '', 5) + '</div>' +
      '<p class="rl-note">책을 다 쓰면 모임이 다음 책을 골라 이어 갈 수 있어요.</p>' +
      '<p class="rl-say" id="rl-say" role="status"></p>' +
      '<button class="rl-btn big" id="rl-make" disabled>만들기</button>';
    var inp = document.getElementById('rl-name'), make = document.getElementById('rl-make'), box = document.getElementById('rl-books');
    var name = function () { return String(inp.value || '').replace(/\s+/g, ' ').trim(); };   // 서버 relayName 도 같은 정리를 한 번 더 한다
    var sync = function () { make.disabled = !name() || !pick; };
    rlOn('rl-back', function () { renderRelayHome(); });
    inp.addEventListener('input', sync);
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-book]'); if (!b) return;
      pick = b.getAttribute('data-book');
      box.innerHTML = rlBooksHtml(list, pick, 5);
      sync();
    });
    make.addEventListener('click', function () {
      var n = name(); if (!n || !pick) return;
      make.disabled = true; rlSay('만드는 중…');
      api.relayCreate(u.user_id || '', n, pick).then(function (r) {
        if (my !== rlTick || !rlWrap()) return;
        logFeature('relay', 2);
        var b = list.filter(function (x) { return x.book === pick; })[0];
        var g = { id: r.groupId, name: n, code: r.code, owner: true, run: { title: b ? b.title : '' } };
        renderRelayGroup(r.groupId);   // 아래에 모임 자세히를 그리고(받는 중) — 그 위에 초대 판을 바로 띄운다
        openRelayInvite(g);
      }).catch(function (e) { if (my !== rlTick) return; make.disabled = false; rlSay(rlErrMsg(rlCode(e))); });
    });
  }).catch(function (e) { if (my === rlTick) rlFail(rlErrOf(e)); });
}

// ── 아래에서 올라오는 판(초대 · 다음 책) — 바깥 · ✕ · Esc 로 닫힌다 ──
function rlSheet(title, html) {
  var old = document.getElementById('rl-sheet'); if (old) old.remove();
  var wrap = document.createElement('div');
  wrap.id = 'rl-sheet'; wrap.className = 'rl-sheet-wrap';
  wrap.innerHTML = '<div class="rl-sheet" role="dialog" aria-modal="true" aria-label="' + rlEsc(title) + '">' +
    '<div class="rl-sheet-h"><b>' + rlEsc(title) + '</b><button class="rl-sheet-x" aria-label="닫기">✕</button></div>' +
    '<div class="rl-sheet-b">' + html + '</div></div>';
  var onKey = function (e) { if (e.key === 'Escape') close(); };
  function close() { document.removeEventListener('keydown', onKey); if (wrap.parentNode) wrap.parentNode.removeChild(wrap); }
  wrap.addEventListener('click', function (e) { if (e.target === wrap || e.target.closest('.rl-sheet-x')) close(); });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(wrap);
  return { el: wrap, close: close };
}

// ── 카카오 — SDK 는 한 번만(못 받았으면 다음에 다시) · 글 템플릿만 보낸다(그림 올리기 없음) ──
function rlKakaoKey() { return typeof KAKAO_JS_KEY === 'string' ? KAKAO_JS_KEY.trim() : ''; }   // js/config.js — 운영 주소에서만 값(개발은 빈 글 → 단추를 안 보인다)
function rlKakaoDevice() {   // 카카오톡 앱으로 여는 기기만 — pray-share pshKakaoTalkDevice 와 같은 판별(PC · 안드로이드 태블릿은 카카오 웹 로그인 창이 뜬다)
  var ua = String((typeof navigator !== 'undefined' && navigator.userAgent) || '').toLowerCase();
  if (/kakaotalk/.test(ua)) return true;
  if (/opr\/|opt\/|huawei/.test(ua)) return false;
  return /iphone|ipod|ipad|android.+mobi/.test(ua) || (/macintosh/.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1);
}
function rlKakaoLoad() {
  if (rlKakaoP) return rlKakaoP;
  var key = rlKakaoKey();
  if (!key) return Promise.reject(new Error('kakao-key'));
  rlKakaoP = new Promise(function (ok, no) {
    var ready = function () { try { var K = window.Kakao; if (!K.isInitialized()) K.init(key); ok(K); } catch (e) { no(e); } };
    if (window.Kakao && window.Kakao.Share) { ready(); return; }   // 기도문 · 묵상 보내기가 이미 받아 두었다
    var s = document.createElement('script');
    s.src = RL_KAKAO_SDK.src; s.integrity = RL_KAKAO_SDK.integrity; s.crossOrigin = 'anonymous'; s.async = true;
    s.onload = ready; s.onerror = function () { no(new Error('kakao-sdk')); };
    document.head.appendChild(s);
    setTimeout(function () { no(new Error('timeout')); }, 20000);   // 멈춘 통신에서 단추가 굳지 않게(pray-share KAKAO_LIMIT 와 같은 20초)
  }).catch(function (e) { rlKakaoP = null; throw e; });
  return rlKakaoP;
}
// ⚠️ sendDefault 는 결과를 돌려주지 않는다 — 통신이 끊겼으면 부르지 않는다(SDK 가 화면을 실패 쪽으로 옮긴다 · pray-share pshKakaoGo 주석)
function rlKakaoSend(tpl, sayId) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) { rlSay('인터넷에 연결되지 않았어요. 연결된 뒤 다시 눌러 주세요.', sayId); return; }
  rlKakaoLoad().then(function (K) { K.Share.sendDefault(tpl); })
    .catch(function () { rlSay('카카오톡을 열지 못했어요. 「링크 복사」로 보내 주세요.', sayId); });
}

// ── 초대하기 판 — 코드 크게 · 카카오톡 · 링크 복사 · 다른 앱 ──
function openRelayInvite(group) {
  var g = group || {}, raw = rlRaw(g.code), url = rlInviteUrl(raw), text = rlInviteText(g), all = text + '\n' + url;
  var kakao = !!(rlKakaoKey() && rlKakaoDevice());
  var share = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  var s = rlSheet('모임에 초대하기',
    '<p class="rl-sheet-lead">「' + rlEsc(g.name) + '」 초대 코드</p>' +
    '<div class="rl-code">' + rlEsc(rlCodeShow(raw)) + '</div>' +
    '<p class="rl-note">받은 분이 링크를 누르면 들어갈지 묻는 화면이 떠요. 링크가 앱으로 열리지 않으면 앱의 「초대 코드 넣기」에 이 코드를 넣으면 돼요.</p>' +
    (kakao ? '<button class="rl-btn big rl-kakao" id="rl-ik">카카오톡으로 보내기</button>' : '') +
    '<button class="rl-btn big ghost" id="rl-ic">링크 복사</button>' +
    (share ? '<button class="rl-btn big ghost" id="rl-is">다른 앱으로 보내기</button>' : '') +
    '<textarea class="rl-copybox" id="rl-ibox" readonly hidden></textarea>' +
    '<p class="rl-say" id="rl-isay" role="status"></p>');
  if (kakao) rlKakaoLoad().catch(function () {});   // 판을 열 때 미리 받는다 — 누르는 순간엔 준비돼 있게(크롬은 누른 뒤 몇 초가 지나면 카톡 열기를 막는다)
  rlOn('rl-ik', function () {
    rlKakaoSend({ objectType: 'text', text: text, link: { mobileWebUrl: url, webUrl: url }, buttonTitle: '모임에 들어가기' }, 'rl-isay');
  });
  rlOn('rl-ic', function () {
    var box = document.getElementById('rl-ibox');
    var show = function () {   // 복사를 못 하는 기기 — 글을 보여 주고 길게 눌러 복사하게
      if (!box) return;
      box.hidden = false; box.value = all;
      try { box.focus(); box.select(); } catch (e) {}
      rlSay('아래 글을 길게 눌러 복사해 주세요.', 'rl-isay');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(all).then(function () { rlSay('복사했어요. 카톡이나 문자 창에 붙여 넣어 주세요.', 'rl-isay'); }, show);
    } else show();
  });
  rlOn('rl-is', function () { navigator.share({ title: '릴레이 성경쓰기 초대', text: text, url: url }).catch(function () {}); });
  return s;
}

// ── 초대 코드로 들어가기 — code 가 있으면(초대 링크) 바로 묻는다 · 없으면 넣는 칸 ──
function openRelayJoin(code) {
  var u = loadUser(); if (!u) { renderEntryScreen(); return; }
  var my = rlShell(u);
  var w = rlWrap(); if (!w) return;
  var norm = rlCodeFromInput;   // 링크나 초대 글을 통째로 붙여 넣어도 relay= 뒤만 · 그다음 relayCodeNormClient
  w.innerHTML = '<div class="rl-top"><h2 class="rl-title">모임에 들어가기</h2><button class="back-btn" id="rl-back">‹ 릴레이</button></div>' +
    '<label class="rl-lbl" for="rl-cin">초대 코드 <span>8자</span></label>' +
    '<input id="rl-cin" class="rl-field rl-cin" type="text" maxlength="400" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="예: K7MP-3QXA" value="' + rlEsc(code ? rlCodeShow(rlRaw(code)) : '') + '">' +
    '<button class="rl-btn big" id="rl-peek">확인</button>' +
    '<div id="rl-ask"></div><p class="rl-say" id="rl-say" role="status"></p>';
  var inp = document.getElementById('rl-cin'), btn = document.getElementById('rl-peek'), ask = document.getElementById('rl-ask');
  rlOn('rl-back', function () { renderRelayHome(); });
  inp.addEventListener('input', function () {   // 링크를 붙여 넣었으면 칸에는 코드만 보인다(maxlength 12 였으면 링크가 잘려 못 읽었다)
    if (!/relay=/i.test(inp.value)) return;
    var c0 = rlCodeFromInput(inp.value); if (c0) inp.value = rlCodeShow(c0);
  });
  var join = function (c, yes) {
    yes.disabled = true; rlSay('들어가는 중…');
    api.relayJoin(u.user_id || '', c).then(function (r) {
      if (my !== rlTick || !rlWrap()) return;
      if (!r.already) logFeature('relay', 3);
      renderRelayGroup(r.groupId);
    }).catch(function (e) { if (my !== rlTick) return; yes.disabled = false; rlSay(rlErrMsg(rlCode(e))); });
  };
  var peek = function () {
    var c = norm(inp.value);
    ask.innerHTML = '';
    if (!c) { rlSay(rlErrMsg('bad-code')); return; }
    btn.disabled = true; rlSay('찾는 중…');
    api.relayPeek(u.user_id || '', c).then(function (r) {
      if (my !== rlTick) return;
      btn.disabled = false; rlSay('');
      var g = (r && r.group) || {};
      if (g.closed) { rlSay(rlErrMsg('closed-group')); return; }
      if (g.full) { rlSay(rlErrMsg('full')); return; }
      ask.innerHTML = '<div class="rl-askbox"><p>「' + rlEsc(g.name) + '」 모임(' + (g.title ? rlEsc(g.title) + ' · ' : '') + (Number(g.members) || 0) + '명)에 들어갈까요?</p>' +
        '<div class="rl-row"><button class="rl-btn ghost" id="rl-no">그만두기</button><button class="rl-btn" id="rl-yes">들어가기</button></div></div>';
      rlOn('rl-no', function () { ask.innerHTML = ''; });
      rlOn('rl-yes', function (e) { join(c, e.currentTarget); });
    }).catch(function (e) { if (my !== rlTick) return; btn.disabled = false; rlSay(rlErrMsg(rlCode(e))); });
  };
  btn.addEventListener('click', peek);
  inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); peek(); } });
  if (code) peek();
}

// ── 모임 자세히 — 진행 · 장별 지도 · 멤버(들어온 차례) · 다 쓴 책 · 초대하기 · 모임 관리(모임지기) · 나가기 ──
function renderRelayGroup(groupId) {
  var u = loadUser(); if (!u) { renderEntryScreen(); return; }
  var my = rlShell(u);
  rlState.cur = groupId;
  rlFetchHome(u).then(function () {
    if (my !== rlTick) return;
    var g = rlGroupById(groupId);
    if (!g) { rlFail(rlErrMsg('not-member')); return; }   // 나갔거나 · 내보내졌거나 · 모임이 닫혔다
    rlDrawGroup(u, g);
  }).catch(function (e) { if (my === rlTick) rlFail(rlErrOf(e)); });
}
function rlDrawGroup(u, g) {
  var w = rlWrap(); if (!w) return;
  var r = g.run, mem = g.members || [], fin = g.finished || [], now;
  if (r) {
    var p = rlPct(r.written, r.total), baton = rlBatonText(r.baton);
    now = '<div class="rl-card"><p class="rl-sub">' + rlEsc(r.title) + ' · ' + (Number(r.written) || 0) + '/' + (Number(r.total) || 0) + '절 · ' + p + '%</p>' +
      rlBarHtml(p) + (baton ? '<p class="rl-baton">' + rlEsc(baton) + '</p>' : '') +
      '<button class="rl-btn big" data-write="' + rlEsc(g.id) + '">이어 쓰기</button></div>' +
      '<h3 class="rl-h3">장마다 채운 만큼</h3>' + rlMapHtml(r.chapters);
  } else {
    now = '<div class="rl-card"><p class="rl-sub">책 한 권을 다 썼어요. 다음 책을 골라 주세요.</p>' +
      '<button class="rl-btn big" data-next="' + rlEsc(g.id) + '">다음 책 고르기</button></div>';
  }
  var done = fin.length ? '<h3 class="rl-h3">다 쓴 책</h3><div class="rl-fins">' + fin.map(function (f) {
    return '<div class="rl-fin"><b>' + rlEsc(f.title) + '</b><span>' + rlEsc(rlDayText(f.started_at)) + ' ~ ' + rlEsc(rlDayText(f.finished_at)) + '</span></div>';
  }).join('') + '</div>' : '';
  w.innerHTML = '<div class="rl-top"><h2 class="rl-title">' + rlEsc(g.name) + '</h2><button class="back-btn" id="rl-back">‹ 릴레이</button></div>' + now +
    '<h3 class="rl-h3">함께하는 분 ' + mem.length + '명 <span>들어온 차례</span></h3>' + rlMembersHtml(mem) + done +
    '<div class="rl-acts"><button class="rl-btn ghost" id="rl-inv">초대하기</button>' +
    (g.owner ? '<button class="rl-btn ghost" id="rl-mng">모임 관리</button>' : '') +
    '<button class="rl-btn ghost danger" id="rl-leave">모임 나가기</button></div>';
  rlOn('rl-back', function () { renderRelayHome(); });
  rlOn('rl-inv', function () { openRelayInvite(g); });
  rlOn('rl-mng', function () { renderRelayManage(g.id); });
  rlOn('rl-leave', function () { rlLeave(u, g); });
  rlWire(w);
}
function rlLeave(u, g) {
  var n = (g.members || []).length;
  var msg = n <= 1 ? '마지막 한 분이라 나가시면 모임이 닫혀요. 나갈까요?'
    : g.owner ? '모임에서 나갈까요? 모임지기는 가장 먼저 들어온 분이 이어받아요. 쓰신 절은 진행에 남아요.'
    : '모임에서 나갈까요? 쓰신 절은 진행에 남아요.';
  appConfirm(rlEsc(msg), { title: '모임 나가기', okText: '나가기', cancelText: '돌아가기', danger: true }).then(function (yes) {
    if (!yes) return;
    var t0 = rlTick;   // 늦게 온 답이 그사이 연 다른 화면을 덮지 않게
    api.relayLeave(u.user_id || '', g.id).then(function () { if (t0 !== rlTick || !rlWrap()) return; renderRelayHome(); })
      .catch(function (e) { if (t0 !== rlTick || !rlWrap()) return; appAlert(rlEsc(rlErrMsg(rlCode(e)))); });
  });
}

// ── 다음 책 고르기(완주한 모임 · 아무 멤버나) — 판에서 고르면 relayNext → 바로 이어 쓰기 ──
function rlPickNext(gid) {
  var u = loadUser(); if (!u) { renderEntryScreen(); return; }
  var g = rlGroupById(gid) || { id: gid, members: [] };
  var people = Math.max(1, (g.members || []).length);
  var t0 = rlTick;   // 책 목록 · relayNext 답이 늦게 오면 — 그사이 다른 화면으로 갔거나 판을 닫았으면 그만
  rlBooks(u).then(function (list) {
    if (t0 !== rlTick || !rlWrap()) return;
    var s = rlSheet('다음 책 고르기', '<p class="rl-note">모임이 함께 쓸 다음 책을 골라 주세요.</p>' + rlBooksHtml(list, '', people) +
      '<p class="rl-say" id="rl-nsay" role="status"></p>');
    s.el.querySelector('.rl-books').addEventListener('click', function (e) {
      var b = e.target.closest('[data-book]'); if (!b || b.disabled) return;
      b.disabled = true; rlSay('시작하는 중…', 'rl-nsay');
      api.relayNext(u.user_id || '', gid, b.getAttribute('data-book')).then(function () {
        if (!s.el.parentNode) return;   // 판을 닫았다(✕ · 바깥 · 화면이 바뀜) — 책은 시작됐으니 「다음 책 고르기」를 다시 누르면 active 로 이어 쓴다
        s.close();
        if (t0 === rlTick && rlWrap()) renderRelayWrite(gid);
      }).catch(function (e2) {
        if (!s.el.parentNode) return;
        var c = rlCode(e2);
        if (c === 'active') { s.close(); if (t0 === rlTick && rlWrap()) renderRelayWrite(gid); return; }   // 다른 분이 먼저 다음 책을 시작했다 — 그 책을 이어 쓴다
        b.disabled = false; rlSay(rlErrMsg(c), 'rl-nsay');
      });
    });
  }).catch(function (e) { if (t0 !== rlTick || !rlWrap()) return; appAlert(rlEsc(rlErrOf(e))); });
}

// ── 모임 관리(모임지기만) — 이름 바꾸기 · 멤버 내보내기 · 초대 코드 새로 · 모임 닫기 ──
function renderRelayManage(groupId) {
  var u = loadUser(); if (!u) { renderEntryScreen(); return; }
  var my = rlShell(u);
  rlState.cur = groupId;
  rlFetchHome(u).then(function () {
    if (my !== rlTick) return;
    var g = rlGroupById(groupId);
    if (!g) { rlFail(rlErrMsg('not-member')); return; }
    if (!g.owner) { rlFail(rlErrMsg('not-owner'), function () { renderRelayGroup(groupId); }); return; }
    rlDrawManage(u, g, '');
  }).catch(function (e) { if (my === rlTick) rlFail(rlErrOf(e)); });
}
function rlAfterManage(u, gid, note, then) {   // 바꾼 뒤 다시 받아 다시 그린다(「첫 화면으로」는 그대로 둔다)
  // ⚠️ 여기서 ++rlTick 을 한다 — 부르는 쪽(run)이 요청 앞에서 잡은 rlTick 을 견준 뒤에만 부른다(늦게 온 관리 답이 부르면 그사이 연 화면의 응답을 버리고 관리 화면으로 덮는다)
  var my = ++rlTick;
  rlFetchHome(u).then(function () {
    if (my !== rlTick || !rlWrap()) return;
    var g = rlGroupById(gid);
    if (!g) { renderRelayHome(); return; }
    rlDrawManage(u, g, note);
    if (then && rlWrap()) then(g);   // 판(새 코드 초대 판)은 관리 화면이 그대로일 때만
  }).catch(function (e) { if (my === rlTick) rlFail(rlErrOf(e)); });
}
function rlDrawManage(u, g, note) {
  var w = rlWrap(); if (!w) return;
  var others = (g.members || []).filter(function (m) { return !m.me; });
  w.innerHTML = '<div class="rl-top"><h2 class="rl-title">모임 관리</h2><button class="back-btn" id="rl-back">‹ 모임</button></div>' +
    (note ? '<p class="rl-done-note" role="status">' + rlEsc(note) + '</p>' : '') +
    '<h3 class="rl-h3">모임 이름</h3><div class="rl-row"><input id="rl-rn" class="rl-field" type="text" maxlength="20" autocomplete="off" value="' + rlEsc(g.name) + '">' +
    '<button class="rl-btn" id="rl-rn-go">바꾸기</button></div>' +
    '<h3 class="rl-h3">멤버 내보내기</h3>' + (others.length ? '<div class="rl-mems">' + others.map(function (m) {
      return '<div class="rl-mem"><span class="rl-mname">' + rlEsc(m.label || m.name) + '</span><button class="rl-btn ghost small danger" data-kick="' + (Number(m.mid) || 0) + '">내보내기</button></div>';
    }).join('') + '</div>' : '<p class="rl-empty">아직 다른 분이 없어요.</p>') +
    '<h3 class="rl-h3">초대 코드</h3><div class="rl-code small">' + rlEsc(rlCodeShow(rlRaw(g.code))) + '</div>' +
    '<p class="rl-note">링크가 모르는 곳으로 퍼졌으면 새 코드를 만들어 주세요. 옛 링크로는 더 못 들어와요.</p>' +
    '<button class="rl-btn ghost" id="rl-recode">새 코드 만들기</button>' +
    '<h3 class="rl-h3">모임 닫기</h3><p class="rl-note">닫으면 멤버 모두의 화면에서 이 모임이 사라져요.</p>' +
    '<button class="rl-btn ghost danger" id="rl-close">모임 닫기</button>' +
    '<p class="rl-say" id="rl-say" role="status"></p>';
  var run = function (op, extra, okNote, then) {
    var t0 = rlTick;   // 늦게 온 답이 그사이 연 다른 화면을 덮지 않게(rlAfterManage 는 스스로 ++rlTick 한다)
    rlSay('보내는 중…');
    api.relayManage(u.user_id || '', g.id, op, extra || {}).then(function () { if (t0 !== rlTick || !rlWrap()) return; rlAfterManage(u, g.id, okNote, then); })
      .catch(function (e) { if (t0 !== rlTick) return; rlSay(rlErrMsg(rlCode(e))); });
  };
  rlOn('rl-back', function () { renderRelayGroup(g.id); });
  rlOn('rl-rn-go', function () {
    var n = String(document.getElementById('rl-rn').value || '').replace(/\s+/g, ' ').trim();
    if (!n) { rlSay(rlErrMsg('bad-name')); return; }
    run('rename', { name: n }, '모임 이름을 바꿨어요.');
  });
  Array.prototype.forEach.call(w.querySelectorAll('[data-kick]'), function (b) {
    b.addEventListener('click', function () {
      var mid = Number(b.getAttribute('data-kick'));
      var m = others.filter(function (x) { return Number(x.mid) === mid; })[0];
      appConfirm(rlEsc((m ? (m.label || m.name) : '이 분') + '님을 모임에서 내보낼까요? 내보낸 분은 이 모임에 다시 들어올 수 없어요. 쓰신 절은 진행에 남아요.'),
        { title: '멤버 내보내기', okText: '내보내기', cancelText: '돌아가기', danger: true })
        .then(function (yes) { if (yes) run('kick', { mid: mid }, '내보냈어요.'); });
    });
  });
  rlOn('rl-recode', function () {
    appConfirm(rlEsc('새 초대 코드를 만들까요? 옛 링크로는 더 못 들어와요.'), { title: '초대 코드 새로 만들기', okText: '새로 만들기', cancelText: '돌아가기' })
      .then(function (yes) { if (yes) run('recode', {}, '새 초대 코드를 만들었어요.', function (ng) { openRelayInvite(ng); }); });
  });
  rlOn('rl-close', function () {
    appConfirm(rlEsc('모임을 닫을까요? 멤버 모두의 화면에서 이 모임이 사라지고, 다시 열 수 없어요.'), { title: '모임 닫기', okText: '닫기', cancelText: '돌아가기', danger: true })
      .then(function (yes) {
        if (!yes) return;
        var t0 = rlTick;
        api.relayManage(u.user_id || '', g.id, 'close', {}).then(function () { if (t0 !== rlTick || !rlWrap()) return; renderRelayHome(); })
          .catch(function (e) { if (t0 !== rlTick) return; rlSay(rlErrMsg(rlCode(e))); });
      });
  });
}
```

- [ ] **Step 4: 통과를 확인한다**

Run: `node --test tests/relay-front.test.cjs 2>&1 | grep -E "^# (pass|fail)|not ok"` 와 `python tools/preflight.py 2>&1 | tail -2` 를 한 명령으로
Expected: `# fail 0` · preflight 끝줄 `모두 통과 — 배포해도 된다.`
⚠️ 「글자 검사」가 줄을 내놓으면 그 줄의 서버 글자를 `rlEsc(...)` 로 감싼다(숫자는 `(Number(x) || 0)` 꼴). 「맨 위 이름」이 걸리면 이 파일의 이름을 바꾼다(남의 파일을 바꾸지 않는다).

- [ ] **Step 5: 커밋**

```bash
git add js/relay.js tests/relay-front.test.cjs
git diff --cached --stat     # 두 파일만인지 본다
git commit -m "feat(릴레이): 모임 화면 — 첫 화면 카드 · 만들기 · 초대 판(카카오 글 템플릿 · 링크 복사 · 코드) · 초대 코드로 들어가기 · 모임 자세히(장 지도 · 들어온 차례) · 모임 관리(문 닫힌 채)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD | tail -4
```

---

### Task 11: 따라 치기 · 완주

> **설계와 다른 점: 그림 카드는 뒤로.** 설계 ②-6 은 완주 카드를 기도문 보내기 액자(그림)로 보내자고 했지만, 1단계는 **카카오 글 템플릿**(`objectType: "text"`)으로 줄인다. 카드의 「책의 한 구절」도 뒤로 미룬다(본문을 다시 받아야 한다). 그리고 카톡으로 나가는 완주 글에는 **다른 멤버 이름을 싣지 않는다**(「모임 N명」만 — 이름은 앱 안 카드에만 보인다 · 방침 「같은 모임 멤버에게만 이름」).

**Files:**
- Modify: `js/relay.js` (Task 10 화면 구간 끝 — 파일 끝에 붙인다)
- Modify: `tests/relay-front.test.cjs` (맨 끝에 붙인다 — Task 10 의 `S_*` 를 그대로 쓴다)

**Interfaces:**
- Consumes (Task 9): `rlMarks(typed, body, composing) → { marks, done }` · `rlRef(short, ch, vs)` · `rlErrMsg` `rlEsc`.
- Consumes (Task 10): `rlState` `rlTick` `rlW` `RL_SITE` `rlShell` `rlWrap` `rlFail` `rlErrOf` `rlCode` `rlFetchHome` `rlGroupById` `rlOn` `rlSay` `rlWire` `rlDayText` `rlCut` `rlMarkSeen` `rlKakaoKey` `rlKakaoDevice` `rlKakaoLoad` `rlKakaoSend`.
- Consumes (Task 8): `api.relayClaim(user_id, group)` → `{ok, runId, until, verses:[{idx,ch,vs,text}]}`(진행 중인 책이 없으면 `finished` 를 던진다) · `api.relayWrite(user_id, group, runId, idx, typed)` → `{ok, finished, written, total}`(오류 `taken`·`no-cell`·`no-run`·`finished`·`mismatch` …).
- Consumes (app.js): `loadUser` `renderEntryScreen` `logFeature`.
- Produces (전역 · 이름 표 그대로): `renderRelayWrite(groupId)` `renderRelayDone(group, run)` · 측정 `logFeature('relay', 4)`(3절 묶음을 마칠 때 — 완주로 끝난 묶음도) · `logFeature('relay', 5)`(완주) · 본 표시 `relay-seen:<runId>`.
- Produces (도우미): `RL_ALL_TAKEN` `rlVerseHtml(text, marks)` `rlDoneText(g, run)` `rlDrawWrite()` `rlShowVerse()` `rlPaint()` `rlSend()` `rlFlash(fn)` `rlSayRetry(msg)` `rlReclaim(st, note)` `rlBatchDone(st)` `rlGoDone(u, gid, runId)` · `RL_RECLAIM_NOTE` `RL_SEND_LIMIT` `RL_SLOW` `rlLock(on)`.

> 따라 치기 화면은 「첫 화면으로」(아래 고정) 대신 **위 「‹ 모임」** — 자판이 올라오면 아래 고정 단추가 입력칸을 가린다(암송 · 복습 A 화면 머리 줄과 같은 꼴). 위 구절 띠는 `.rl-ref` 하나 — 아이폰 앱이 읽는 암송 화면 띠 클래스는 쓰지 않는다.
> 입력칸은 같은 칸을 세 절 내내 다시 쓴다(값만 비운다) — 칸을 새로 그리면 폰 자판이 닫혔다 열린다.
> 보내는 동안(`st.sending`)은 칸을 잠근다(`readOnly` — 안드로이드에서 「✓」 동안 조합이 다시 끼어들지 않게 · 다음 절을 그릴 때 `rlShowVerse` 가 푼다). `supaCall` 에는 시한이 없어 쓰기 답이 20초(`RL_SEND_LIMIT`) 안에 안 오면 풀고 「다시 보내기」 — 늦게 온 답은 `rlTick` 으로 버린다. 같은 절을 다시 보내도 서버는 ok 다(`relay_write` — 내가 쓴 칸이면 그대로 ok).
> 따라 치기 상태(`rlW`)는 화면이 바뀌면(`!rlWrap()`) 버린다 — 늦게 온 쓰기 답이 다른 화면을 완주 화면으로 덮지 않게.

- [ ] **Step 1: 실패하는 시험을 쓴다** — `tests/relay-front.test.cjs` 맨 끝에 붙인다.

```js
S_test('따라 치기 · 완주 화면 함수 둘도 전역 함수', () => {
  const c = S_load();
  for (const n of ['renderRelayWrite', 'renderRelayDone', 'rlVerseHtml', 'rlDoneText']) S_ok.equal(typeof c[n], 'function', n + ' 이 없다');
});

S_test('rlVerseHtml — 글자마다 칸 하나 · rlMarks 의 표시를 그대로 칠한다 · 글자 막기', () => {
  const c = S_load();
  const body = '가나<다, 라';
  const m = c.rlMarks('가나<', body, false);
  const h = c.rlVerseHtml(body, m.marks);
  S_ok.equal((h.match(/<span class="rl-c /g) || []).length, Array.from(body).length);
  for (const k of ['ok', 'bad', 'todo', 'skip', 'pending']) {
    S_ok.equal((h.match(new RegExp('rl-' + k + '"', 'g')) || []).length, m.marks.filter((x) => x === k).length, k);
  }
  S_ok.ok(h.includes('&lt;') && !h.includes('<다'));
  S_ok.ok(c.rlVerseHtml('가', []).includes('rl-todo'), '표시가 모자라면 남은 글자(todo)로');
});

S_test('rlDoneText — 200자 안 · 다른 분 이름을 싣지 않는다 · 날짜 · 절 수 · 카드 표 없음', () => {
  const c = S_load(), g = S_G();
  g.name = '가'.repeat(20);
  const t = c.rlDoneText(g, g.finished[0]);
  S_ok.ok(Array.from(t).length <= 200);
  S_ok.ok(!t.includes('둘째분') && !t.includes('셋째분'), '카톡으로 나가는 글에 다른 분 이름');
  S_ok.ok(t.includes('2026.11.20') && t.includes('2026.11.28') && t.includes('48절') && t.includes('모임 3명'));
  S_ok.ok(!t.includes('kk='));
});

S_test('글자 검사 — 입력칸 속성 넷 · 조합 이벤트 둘 · rlMarks · 위 띠 .rl-ref · 측정 4·5 · 완주 표시', () => {
  const ta = /<textarea[^>]*class="rl-input"[^>]*>/.exec(S_SCREEN);
  S_ok.ok(ta, 'rl-input 입력칸이 없다');
  for (const a of ['autocomplete="off"', 'autocorrect="off"', 'autocapitalize="off"', 'spellcheck="false"']) S_ok.ok(ta[0].includes(a), a);
  S_ok.match(S_SCREEN, /addEventListener\('compositionstart'/);
  S_ok.match(S_SCREEN, /addEventListener\('compositionend'/);
  S_ok.match(S_SCREEN, /rlMarks\(/);
  S_ok.match(S_SCREEN, /class="rl-ref"/);
  S_ok.match(S_SCREEN, /logFeature\('relay', 4\)/);
  S_ok.match(S_SCREEN, /logFeature\('relay', 5\)/);
  S_ok.match(S_SCREEN, /'relay-seen:'/);
  S_ok.match(S_SCREEN, /api\.relayClaim\(/);
  S_ok.match(S_SCREEN, /api\.relayWrite\(/);
  S_ok.doesNotMatch(S_SCREEN, /rlReclaim\([^)]*rlErrMsg\(c\)/, '새 절로 넘어간 화면에 no-run · no-cell 말(「모임 화면을 다시 열어 주세요」)을 띄우지 않는다');
  const note = S_load().RL_RECLAIM_NOTE;
  S_ok.ok(typeof note === 'string' && note && !/다시 열어/.test(note), 'RL_RECLAIM_NOTE');
});

S_test('rlPaint — 본문보다 더 치면 「끝에 더 친 글자」 안내(done 이 영영 안 서는 까닭을 보인다)', () => {
  const c = S_load();
  const els = { 'rl-in': { value: '' }, 'rl-body': { innerHTML: '' }, 'rl-hint': { textContent: '' } };
  c.document = { getElementById: (id) => els[id] || null, querySelector: () => null };
  c.rlW = { gid: 'g1', runId: 'r1', short: '빌', verses: [{ idx: 1, ch: 1, vs: 1, text: '모든 성경은' }], i: 0, composing: false, sending: false, wrote: 0 };
  const OVER = '끝에 더 치신 글자가 있어요. 마지막 글자를 지워 주세요.';
  els['rl-in'].value = '모든 성경은 하나';
  c.rlPaint();
  S_ok.equal(els['rl-hint'].textContent, OVER);
  c.rlW.composing = true; els['rl-in'].value = '모든 성경은 하';
  c.rlPaint();
  S_ok.equal(els['rl-hint'].textContent, OVER, '조합 중이어도');
  els['rl-in'].value = '모든 성경은';
  c.rlPaint();
  S_ok.equal(els['rl-hint'].textContent, '띄어쓰기를 한 번 누르면 다음 절로 넘어가요.', '다 맞았는데 마지막 글자만 조합 중');
  c.rlW.composing = false; els['rl-in'].value = '모든 성';
  c.rlPaint();
  S_ok.equal(els['rl-hint'].textContent, '띄어쓰기 · 문장부호는 안 봐요. 끝까지 맞으면 다음 절로 넘어가요.');
});

S_test('rlSend — 보내는 동안 칸을 잠근다 · 20초가 넘으면 풀고 「다시 보내기」 · 늦게 온 답은 버린다', async () => {
  const c = S_load(), timers = [];
  let reply;
  const els = { 'rl-in': { value: '모든 성경은', readOnly: false }, 'rl-body': { innerHTML: '' }, 'rl-hint': { textContent: '' }, 'rl-say': { textContent: '', innerHTML: '' } };
  c.document = { getElementById: (id) => els[id] || null, querySelector: (s) => (s === '.rl-wrap' ? {} : null) };
  c.setTimeout = (fn, ms) => { timers.push({ fn, ms }); return timers.length; };
  c.clearTimeout = () => {};
  c.loadUser = () => ({ user_id: 'u1' });
  c.logFeature = () => {};
  c.api = { relayWrite: () => new Promise((r) => { reply = r; }) };
  c.rlW = { gid: 'g1', runId: 'r1', short: '빌', verses: [{ idx: 1, ch: 1, vs: 1, text: '모든 성경은' }, { idx: 2, ch: 1, vs: 2, text: '하나님의' }], i: 0, composing: false, sending: false, wrote: 0 };
  c.rlSend();
  S_ok.deepEqual([c.rlW.sending, els['rl-in'].readOnly], [true, true], '보내는 동안 칸을 잠근다');
  const lim = timers.find((t) => t.ms === 20000);
  S_ok.ok(lim && c.RL_SEND_LIMIT === 20000, '20초 시한');
  lim.fn();
  S_ok.deepEqual([c.rlW.sending, els['rl-in'].readOnly], [false, false], '시한이 지나면 푼다');
  S_ok.ok(els['rl-say'].innerHTML.includes('id="rl-resend"'), '「다시 보내기」');
  reply({ ok: true, finished: false, written: 1, total: 2 });
  await new Promise((r) => setImmediate(r));
  S_ok.deepEqual([c.rlW.wrote, c.rlW.i], [0, 0], '시한이 지나 버린 답은 버린다');
});
```

- [ ] **Step 2: 실패를 확인한다**

Run: `node --test tests/relay-front.test.cjs 2>&1 | grep -E "^# (pass|fail)|not ok"`
Expected: 새 여섯이 `not ok`(「renderRelayWrite 이 없다」 · `c.rlVerseHtml is not a function` · `c.rlDoneText is not a function` · 「rl-input 입력칸이 없다」 · `c.rlPaint is not a function` · `c.rlSend is not a function`) — `# fail 6`.

- [ ] **Step 3: 따라 치기 · 완주를 쓴다** — `js/relay.js` 파일 끝에 붙인다.

```js

// ── 따라 치기 (Task 11) — 맡은 세 절을 하나씩. 맞는 글자는 진하게 · 틀린 글자는 빨강 · 남은 글자는 흐리게 ──
//   ⚠️ 조합 중인 마지막 글자는 빨갛게 칠하지 않는다(rlMarks 의 pending) — compositionstart/end 로 조합 중인지 안다.
//   절을 고르는 것은 서버 한 곳(relay_claim · 30분)이다. 화면은 받은 절만 쓴다.
var RL_ALL_TAKEN = '지금은 남은 절을 다른 분들이 맡아 쓰고 계세요. 잠시 뒤 다시 열어 주세요.';
var RL_RECLAIM_NOTE = '맡은 절을 다시 받았어요. 이어서 써 주세요.';   // no-cell · no-run 뒤 새로 받은 화면에 — rlErrMsg 의 「모임 화면을 다시 열어 주세요」는 이미 넘어간 화면에 맞지 않는다
var RL_SEND_LIMIT = 20000;   // supaCall 에는 시한이 없다 — 쓰기 답이 이만큼 안 오면 풀고 「다시 보내기」(같은 절을 다시 보내도 relay_write 는 내가 쓴 칸이면 ok)
var RL_SLOW = '답이 늦어요. 친 글은 그대로 있어요.';
function rlLock(on) { var ta = document.getElementById('rl-in'); if (ta) ta.readOnly = !!on; }   // 보내는 동안 칸을 잠근다 — 안드로이드에서 「✓」 동안 조합이 다시 끼어들지 않게
function rlVerseHtml(text, marks) {   // 본문 글자마다 칸 하나 — 표시는 rlMarks 결과 그대로(ok · bad · todo · skip · pending)
  return Array.from(String(text == null ? '' : text)).map(function (ch, i) {
    return '<span class="rl-c rl-' + ((marks && marks[i]) || 'todo') + '">' + rlEsc(ch) + '</span>';
  }).join('');
}
function renderRelayWrite(groupId) {
  var u = loadUser(); if (!u) { renderEntryScreen(); return; }
  var my = rlShell(u, true);
  rlState.cur = groupId;
  Promise.all([rlFetchHome(u), api.relayClaim(u.user_id || '', groupId)]).then(function (res) {
    if (my !== rlTick) return;
    var c = res[1] || {}, vs = c.verses || [];
    var go = function () {
      if (my !== rlTick || !rlWrap()) return;
      var g = rlGroupById(groupId);
      if (!g) { rlFail(rlErrMsg('not-member'), function () { renderRelayHome(); }); return; }
      if (!vs.length) { rlFail(RL_ALL_TAKEN, function () { renderRelayGroup(groupId); }); return; }
      rlW = { gid: groupId, runId: c.runId, short: g.run ? g.run.short : '', verses: vs, i: 0, composing: false, sending: false, wrote: 0 };
      rlDrawWrite();
    };
    var g0 = rlGroupById(groupId);
    if (g0 && g0.run && g0.run.id !== c.runId) rlFetchHome(u).then(go, go);   // 두 요청 사이에 다음 책이 시작됐다 — 책 줄머리(short)를 새로 받는다
    else go();
  }).catch(function (e) {
    if (my !== rlTick) return;
    if (rlCode(e) === 'finished') { rlGoDone(u, groupId, ''); return; }   // 그사이 책이 끝났다
    rlFail(rlErrOf(e), function () { renderRelayGroup(groupId); });
  });
}
function rlDrawWrite() {
  var w = rlWrap(); if (!w || !rlW) return;
  w.innerHTML = '<div class="rl-top rl-wtop"><span class="rl-ref" id="rl-ref"></span><span class="rl-step" id="rl-step"></span>' +
    '<button class="back-btn" id="rl-back">‹ 모임</button></div>' +
    '<div class="rl-wcard"><div class="rl-body" id="rl-body"></div><div class="rl-okmark" id="rl-ok" aria-hidden="true">✓</div></div>' +
    '<textarea id="rl-in" class="rl-input" rows="3" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" aria-label="위 말씀을 따라 쳐 주세요" placeholder="위 말씀을 따라 쳐 주세요"></textarea>' +
    '<p class="rl-hint" id="rl-hint"></p>' +
    '<p class="rl-say" id="rl-say" role="status"></p>' +
    '<div id="rl-after"></div>';
  var ta = document.getElementById('rl-in');
  ta.addEventListener('compositionstart', function () { if (rlW) rlW.composing = true; });
  ta.addEventListener('compositionend', function () { if (rlW) { rlW.composing = false; rlPaint(); } });   // 마지막 글자가 끝난 때 — 여기서 다시 칠해야 「끝까지 맞음」을 안다
  ta.addEventListener('input', function () { rlPaint(); });
  ta.addEventListener('blur', function () { if (rlW && rlW.composing) { rlW.composing = false; rlPaint(); } });   // 조합 끝 신호를 안 주는 자판 대비
  rlOn('rl-back', function () { var gid = rlW ? rlW.gid : rlState.cur; renderRelayGroup(gid); });
  rlShowVerse();
}
function rlShowVerse() {
  if (!rlWrap()) { rlW = null; return; }   // 다른 화면으로 갔다 — 따라 치기 상태를 버린다
  var st = rlW, v = st && st.verses[st.i];
  if (!v) return;
  document.getElementById('rl-ref').textContent = rlRef(st.short, v.ch, v.vs);
  document.getElementById('rl-step').textContent = (st.i + 1) + '/' + st.verses.length;
  var ta = document.getElementById('rl-in');
  if (ta) { ta.value = ''; ta.readOnly = false; }   // 칸은 그대로 — 값만 비우고 잠금을 푼다(자판이 닫히지 않게)
  rlSay('');
  rlPaint();
}
function rlPaint() {
  var st = rlW; if (!st) return;
  var v = st.verses[st.i], ta = document.getElementById('rl-in'), body = document.getElementById('rl-body'), hint = document.getElementById('rl-hint');
  if (!v || !ta || !body) return;
  var m = rlMarks(ta.value, v.text, st.composing);
  var full = rlMarks(ta.value, v.text, false);   // 조합을 끝냈다고 보고 — 다 맞았는지 · 넘쳤는지
  var over = !full.done && full.marks.indexOf('ok') >= 0 && full.marks.indexOf('todo') < 0 && full.marks.indexOf('bad') < 0;   // 셀 글자는 다 맞는데 끝에 더 쳤다 — done 이 영영 안 서니 까닭을 보인다
  body.innerHTML = rlVerseHtml(v.text, m.marks);
  if (hint) hint.textContent = over ? '끝에 더 치신 글자가 있어요. 마지막 글자를 지워 주세요.'
    : st.composing && full.done ? '띄어쓰기를 한 번 누르면 다음 절로 넘어가요.'   // 다 맞았는데 마지막 글자가 아직 조합 중
    : '띄어쓰기 · 문장부호는 안 봐요. 끝까지 맞으면 다음 절로 넘어가요.';
  if (m.done && !st.composing && !st.sending) rlSend();
}
function rlSend() {
  var u = loadUser(), st = rlW; if (!u || !st) return;
  var v = st.verses[st.i], ta = document.getElementById('rl-in'), t0 = rlTick;
  st.sending = true;   // ✓ 를 보이는 동안까지 — 그 사이 더 친 글자가 같은 절을 두 번 보내지 않게
  rlLock(true);        // 칸도 잠근다 — 안드로이드는 「✓」 동안 조합이 다시 끼어든다(다음 절을 그릴 때 rlShowVerse 가 푼다)
  rlSay('');
  var timer = setTimeout(function () {   // 시한 — 넘으면 풀고 「다시 보내기」 · rlTick 을 올려 늦게 온 답은 버린다(t0)
    if (st !== rlW || t0 !== rlTick || !rlWrap()) return;
    rlTick++;
    st.sending = false; rlLock(false);
    rlSayRetry(RL_SLOW);
  }, RL_SEND_LIMIT);
  api.relayWrite(u.user_id || '', st.gid, st.runId, v.idx, ta ? ta.value : '').then(function (r) {
    clearTimeout(timer);
    if (!rlWrap()) { rlW = null; return; }   // 다른 화면으로 갔다
    if (st !== rlW || t0 !== rlTick) return;   // 다른 따라 치기 화면 · 시한이 지나 버린 답
    st.wrote++;
    if (r && r.finished) { logFeature('relay', 4); logFeature('relay', 5); rlGoDone(u, st.gid, st.runId); return; }   // 마지막 절을 이분이 썼다 — 바로 축하
    rlFlash(function () {
      if (st !== rlW) return;
      st.sending = false;
      if (st.i + 1 < st.verses.length) { st.i++; rlShowVerse(); return; }
      logFeature('relay', 4);
      rlBatchDone(st);
    });
  }).catch(function (e) {
    clearTimeout(timer);
    if (!rlWrap()) { rlW = null; return; }
    if (st !== rlW || t0 !== rlTick) return;
    st.sending = false; rlLock(false);
    var c = rlCode(e);
    if (c === 'finished') { rlGoDone(u, st.gid, st.runId); return; }
    if (c === 'taken' || c === 'no-cell' || c === 'no-run') { rlReclaim(st, c === 'taken' ? rlErrMsg('taken') : RL_RECLAIM_NOTE); return; }   // 30분이 지나 풀렸거나 맡은 절이 바뀌었다 — 다음 빈 절을 새로 받는다(no-run · no-cell 의 「모임 화면을 다시 열어 주세요」는 이 화면에 맞지 않는다)
    if (c === 'mismatch') {   // 화면은 맞다 했는데 서버가 아니라 했다 — 그 절을 처음부터 다시
      rlSay(rlErrMsg(c));
      if (ta) { ta.value = ''; rlPaint(); try { ta.focus(); } catch (x) {} }
      return;
    }
    if (!c) { rlSayRetry(rlErrMsg('')); return; }   // 통신 — 친 글은 그대로 두고 「다시 보내기」
    rlFail(rlErrMsg(c), function () { renderRelayGroup(st.gid); });
  });
}
function rlFlash(fn) {   // 짧은 「✓」 — 그 뒤 다음 절
  var ok = document.getElementById('rl-ok');
  if (ok) ok.classList.add('on');
  setTimeout(function () { if (ok) ok.classList.remove('on'); fn(); }, 550);
}
function rlSayRetry(msg) {
  var s = document.getElementById('rl-say'); if (!s) return;
  s.innerHTML = rlEsc(msg) + ' <button class="rl-btn small" id="rl-resend">다시 보내기</button>';
  rlOn('rl-resend', function () { if (rlW && !rlW.sending) rlSend(); });
}
function rlReclaim(st, note) {
  var u = loadUser(); if (!u) return;
  st.sending = true;
  api.relayClaim(u.user_id || '', st.gid).then(function (c) {
    if (!rlWrap()) { rlW = null; return; }   // 다른 화면으로 갔다
    if (st !== rlW) return;
    st.sending = false;
    var vs = (c && c.verses) || [];
    if (!vs.length) { rlFail(RL_ALL_TAKEN, function () { renderRelayGroup(st.gid); }); return; }
    if (c.runId !== st.runId) { renderRelayWrite(st.gid); return; }   // 그사이 다음 책 — 처음부터 다시 받는다
    st.verses = vs; st.i = 0;
    rlShowVerse();
    rlSay(note);
  }).catch(function (e) {
    if (!rlWrap()) { rlW = null; return; }
    if (st !== rlW) return;
    st.sending = false;
    if (rlCode(e) === 'finished') { rlGoDone(u, st.gid, st.runId); return; }
    rlFail(rlErrOf(e), function () { renderRelayGroup(st.gid); });
  });
}
function rlBatchDone(st) {   // 세 절(받은 만큼)을 마쳤다 — [3절 더 쓰기] [마치기]
  var ta = document.getElementById('rl-in'), hint = document.getElementById('rl-hint'), a = document.getElementById('rl-after');
  if (ta) { ta.blur(); ta.hidden = true; }
  if (hint) hint.hidden = true;
  if (!a) return;
  a.innerHTML = '<div class="rl-batch"><b>' + st.wrote + '절을 이어 썼어요 · 바통을 넘겼어요</b>' +
    '<div class="rl-row"><button class="rl-btn ghost" id="rl-stop">마치기</button><button class="rl-btn" id="rl-more">3절 더 쓰기</button></div></div>';
  rlOn('rl-more', function () { renderRelayWrite(st.gid); });
  rlOn('rl-stop', function () { renderRelayGroup(st.gid); });
}

// ── 완주 ──
function rlGoDone(u, gid, runId) {   // 완주한 책을 다시 받아(시작~끝 날짜 · 절 수) 완주 화면으로
  if (!rlWrap()) { rlW = null; return; }   // 다른 화면으로 갔다 — 완주 화면으로 덮지 않는다(다음에 릴레이를 열면 rlUnseenDone 이 한 번 띄운다)
  var my = ++rlTick;
  rlW = null;
  rlFetchHome(u).then(function () {
    if (my !== rlTick || !rlWrap()) return;
    var g = rlGroupById(gid);
    if (!g) { renderRelayHome(); return; }
    var fs = g.finished || [], f = null;
    for (var i = 0; i < fs.length; i++) if (fs[i].run_id === runId) f = fs[i];
    renderRelayDone(g, f || fs[0] || null);
  }).catch(function (e) { if (my === rlTick) rlFail(rlErrOf(e)); });
}
// 카톡 글(200자까지) — ⚠️ 다른 멤버 이름은 싣지 않는다(이름은 앱 안 카드에만 · 같은 모임 멤버에게만 보인다는 약속)
function rlDoneText(g, f) {
  var n = ((g && g.members) || []).length;
  return rlCut('✍️ 릴레이 성경쓰기\n「' + String((g && g.name) || '') + '」 모임이 ' + String((f && f.title) || '') + ' 한 권을 함께 다 썼어요.\n' +
    rlDayText(f && f.started_at) + ' ~ ' + rlDayText(f && f.finished_at) + ' · ' + (Number(f && f.total) || 0) + '절 · 모임 ' + n + '명', 200);
}
function renderRelayDone(group, run) {
  var u = loadUser(); if (!u) { renderEntryScreen(); return; }
  var g = group || {}, f = run || null;
  if (!f) { renderRelayGroup(g.id); return; }
  rlShell(u);
  rlMarkSeen(f.run_id);   // 한 번만 — 다음에 릴레이를 열면 첫 화면이 바로 뜬다
  var w = rlWrap(); if (!w) return;
  var names = (g.members || []).map(function (m) { return rlEsc(m.label || m.name); }).join(' · ');   // 지금 멤버만(나간 분은 이름 없이)
  var kakao = !!(rlKakaoKey() && rlKakaoDevice());
  w.innerHTML = '<div class="rl-donecard">' +
    '<div class="rl-done-ic" aria-hidden="true">🎉</div>' +
    '<p class="rl-done-kick">함께 다 썼어요</p>' +
    '<h2 class="rl-done-t">' + rlEsc(f.title) + '</h2>' +
    '<p class="rl-done-g">' + rlEsc(g.name) + '</p>' +
    '<p class="rl-done-d">' + rlEsc(rlDayText(f.started_at)) + ' ~ ' + rlEsc(rlDayText(f.finished_at)) + ' · ' + (Number(f.total) || 0) + '절</p>' +
    (names ? '<p class="rl-done-m">' + names + '</p>' : '') + '</div>' +
    (kakao ? '<button class="rl-btn big rl-kakao" id="rl-dk">카카오톡으로 알리기</button>' : '') +
    (g.run ? '' : '<button class="rl-btn big" data-next="' + rlEsc(g.id) + '">다음 책 고르기</button>') +   // 다른 분이 이미 다음 책을 시작했으면 단추를 안 보인다
    '<button class="rl-btn big ghost" id="rl-dg">모임으로</button>' +
    '<p class="rl-say" id="rl-say" role="status"></p>';
  if (kakao) rlKakaoLoad().catch(function () {});
  rlOn('rl-dk', function () {
    rlKakaoSend({ objectType: 'text', text: rlDoneText(g, f), link: { mobileWebUrl: RL_SITE, webUrl: RL_SITE }, buttonTitle: '성경암송 앱 열기' }, 'rl-say');   // 링크는 사이트 첫 화면(카드 표 없이)
  });
  rlOn('rl-dg', function () { renderRelayGroup(g.id); });
  rlWire(w);
}
```

- [ ] **Step 4: 통과를 확인한다**

Run: `node --test tests/relay-front.test.cjs 2>&1 | grep -E "^# (pass|fail)|not ok"` 와 `python tools/preflight.py 2>&1 | tail -2` 를 한 명령으로
Expected: `# fail 0` · `모두 통과 — 배포해도 된다.`
⚠️ Task 10 의 「글자 검사」가 이 Task 의 줄도 본다 — 걸리면 그 줄을 `rlEsc` 로 감싼다.

- [ ] **Step 5: 커밋**

```bash
git add js/relay.js tests/relay-front.test.cjs
git diff --cached --stat
git commit -m "feat(릴레이): 따라 치기(조합 중 글자는 빨갛게 안 칠함 · 30분 풀림 · 통신 실패면 친 글 그대로 다시 보내기) · 완주 화면(카카오 글 템플릿 — 그림 카드는 뒤로)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD | tail -4
```

---

### Task 12: 스타일 · 화면 점검

**Files:**
- Modify: `style.css` (파일 끝에 한 구간 `/* ── ✍️ 릴레이 성경쓰기 ── */`)
- Modify: `tools/screen-sweep.py` (`STEPS` 에 단계 넷 · 지어낸 자료 상수)
- Modify: `tests/relay-front.test.cjs` (CSS 시험 하나 — 맨 끝)

**Interfaces:**
- Consumes (Task 10 · 11): 화면 클래스 `.rl-wrap` `.rl-writing` `.rl-top` `.rl-title` `.rl-lead`(예비) `.rl-sub` `.rl-intro` `.rl-note` `.rl-empty` `.rl-h3` `.rl-card` `.rl-card-h` `.rl-gname` `.rl-tag` `.rl-bar` `.rl-baton` `.rl-card-b` `.rl-go` `.rl-more` `.rl-acts` `.rl-row` `.rl-btn`(`.big` `.ghost` `.danger` `.small` `.rl-kakao`) `.rl-lbl` `.rl-field` `.rl-cin` `.rl-books` `.rl-book` `.rl-say` `.rl-askbox` `.rl-done-note` `.rl-map` `.rl-ch` `.rl-mems` `.rl-mem` `.rl-mname` `.rl-me` `.rl-mcnt` `.rl-today` `.rl-fins` `.rl-fin` `.rl-code` `.rl-copybox` `.rl-sheet-wrap` `.rl-sheet` `.rl-sheet-h` `.rl-sheet-x` `.rl-sheet-b` `.rl-sheet-lead` `.rl-wtop` `.rl-ref` `.rl-step` `.rl-wcard` `.rl-body` `.rl-c` `.rl-ok` `.rl-bad` `.rl-todo` `.rl-pending` `.rl-skip` `.rl-okmark` `.rl-input` `.rl-hint` `.rl-batch` `.rl-donecard` `.rl-done-*`.
- Consumes (기존): `.home-fab`(아래 고정 「첫 화면으로」 — 그대로 쓴다 · 이 구간은 `.rl-wrap` 아래 여백만) · `.back-btn` · `.ev-loading` · 토큰 `--navy` `--gold` `--white` `--border` `--cream` · `.dark` · `html[data-fs="lg"|"xl"]` · `html[data-wf="gb"|"mj"]`.
- Produces: 화면 점검 단계 `55-relay-home` `56-relay-group` `57-relay-write` `58-relay-done`.

- [ ] **Step 1: 실패하는 시험을 쓴다** — `tests/relay-front.test.cjs` 맨 끝에 붙인다.

```js
S_test('style.css — ✍️ 릴레이 구간 · 새 글자색마다 .dark 짝 · 큰 글씨 · 말씀 글꼴', () => {
  const CSS = S_read('style.css');
  const a = CSS.indexOf('/* ── ✍️ 릴레이 성경쓰기 ── */');
  S_ok.ok(a >= 0, '구간 머리가 없다');
  const sec = CSS.slice(a);
  for (const s of ['.rl-wrap', '.rl-card', '.rl-bar', '.rl-map', '.rl-ch', '.rl-mem', '.rl-ref', '.rl-body', '.rl-input',
    '.rl-ok', '.rl-bad', '.rl-todo', '.rl-pending', '.rl-skip', '.rl-sheet', '.rl-donecard', '.rl-code']) S_ok.ok(sec.includes(s + ' '), s + ' 규칙이 없다');
  // 글자색을 쓴 규칙마다 같은 선택자의 .dark 규칙이 있어야 한다(토큰 색은 어두운 모드에서 안 바뀐다 — CLAUDE.md 프론트 체크리스트)
  const missing = [];
  for (const [, sel, body] of sec.matchAll(/^([^{}@\n][^{}\n]*)\{([^}]*)\}/gm)) {
    const s = sel.trim();
    if (/^(\.dark|html|from|to)\b/.test(s)) continue;
    if (!/(^|[;{\s])color:\s*(#|rgba?\(|var\(--(navy|gold|green|error|white)\))/.test(body)) continue;
    for (const one of s.split(',').map((x) => x.trim())) if (!sec.includes('.dark ' + one)) missing.push(one);
  }
  S_ok.deepEqual(missing, [], '.dark 짝이 없는 글자색');
  for (const s of ['html[data-fs="lg"] .rl-body', 'html[data-fs="xl"] .rl-body', 'html[data-fs="xl"] .rl-input',
    'html[data-wf="gb"] .rl-body', 'html[data-wf="mj"] .rl-input', 'html:not([data-wf="gb"]):not([data-wf="mj"]) .rl-body']) S_ok.ok(sec.includes(s), s);
  S_ok.ok(!sec.includes('test-ref-sticky'));
});
```

- [ ] **Step 2: 실패를 확인한다**

Run: `node --test tests/relay-front.test.cjs 2>&1 | grep -E "^# (pass|fail)|not ok"`
Expected: `not ok … style.css — ✍️ 릴레이 구간 …`(「구간 머리가 없다」) · `# fail 1`.

- [ ] **Step 3: CSS 구간을 쓴다** — `style.css` **파일 끝**에 그대로 붙인다(다른 구간 중간에 넣지 않는다 — 남의 헝크와 섞이지 않게).

```css

/* ── ✍️ 릴레이 성경쓰기 ── */
/* (2026-12 · js/relay.js · docs/notes/relay.md) A안 옷 — 흰 카드 줄 · 아래에서 올라오는 판(.rl-sheet) · 「첫 화면으로」(.home-fab)는 늘 아래.
   따라 치기만 위 「‹ 모임」(.rl-writing — 자판이 올라오면 아래 고정 단추가 입력칸을 가린다). 위 구절 띠는 .rl-ref 따로(아이폰 앱이 암송 화면 띠를 읽는다).
   ⚠️ 새 글자색마다 .dark 짝(tests/relay-front.test.cjs 가 맞댄다). 말씀(.rl-body · .rl-input)은 말씀 글꼴(html[data-wf]) · 큰 글씨(html[data-fs])를 따른다. */
.rl-wrap { padding: 12px 14px calc(110px + env(safe-area-inset-bottom, 0px)); max-width: 640px; margin: 0 auto; }
.rl-wrap.rl-writing { padding-bottom: calc(40px + env(safe-area-inset-bottom, 0px)); }
.rl-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; row-gap: 6px; margin: 4px 0 12px; }
.rl-title { font-size: 1.15rem; font-weight: 800; color: var(--navy); margin: 6px 0 12px; min-width: 0; overflow-wrap: anywhere; }
.rl-top .rl-title { margin: 0; flex: 1 1 auto; }
.rl-lead, .rl-sub { font-size: .95rem; color: #4a5468; margin: 0 0 8px; line-height: 1.5; }
.rl-intro { background: var(--white); border: 1px solid var(--border); border-radius: 14px; padding: 14px 16px; margin-bottom: 6px; }
.rl-intro p { font-size: .98rem; line-height: 1.6; color: #1b2333; margin: 0; }
.rl-intro p + p { margin-top: 6px; }
.rl-note { font-size: .85rem; color: #6b7280; line-height: 1.5; margin: 8px 0; }
.rl-empty { text-align: center; color: #6b7280; padding: 18px 0; line-height: 1.5; }
.rl-h3 { display: flex; align-items: baseline; gap: 8px; font-size: .95rem; font-weight: 800; color: var(--navy); margin: 18px 0 8px; }
.rl-h3 span { font-size: .78rem; font-weight: 600; color: #6b7280; }

/* 모임 카드 · 진행 막대 */
.rl-card { background: var(--white); border: 1px solid var(--border); border-radius: 14px; padding: 14px 16px; margin-bottom: 10px; box-shadow: 0 1px 3px rgba(13, 27, 62, .06); }
.rl-card-h { display: flex; align-items: center; gap: 8px; margin-bottom: 4px; min-width: 0; }
.rl-gname { font-size: 1.05rem; font-weight: 800; color: #1b2333; min-width: 0; overflow-wrap: anywhere; }
.rl-tag { flex: none; font-style: normal; font-size: .72rem; font-weight: 700; background: #fff4d6; color: #7a5a00; border-radius: 6px; padding: 1px 6px; }
.rl-bar { height: 10px; border-radius: 999px; background: #ece7dd; overflow: hidden; margin: 6px 0 8px; }
.rl-bar > span { display: block; height: 100%; border-radius: 999px; background: #2f6b4f; }
.rl-baton { font-size: .88rem; font-weight: 700; color: #2f6b4f; margin: 0 0 10px; }
.rl-card-b { display: flex; gap: 8px; flex-wrap: wrap; }
.rl-card-b .rl-btn { flex: 1 1 120px; }
.rl-card-b .rl-go { flex: 2 1 160px; }
.rl-more, .rl-acts, .rl-row { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 12px; }
.rl-more .rl-btn, .rl-acts .rl-btn { flex: 1 1 140px; }
.rl-row .rl-btn { flex: 1 1 110px; }
.rl-row > .rl-field { flex: 3 1 160px; min-width: 0; }

/* 단추 */
.rl-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 46px; padding: 10px 18px; border: 1.5px solid var(--navy); border-radius: 12px; background: var(--navy); color: #fff; font: inherit; font-size: 1rem; font-weight: 800; cursor: pointer; }
.rl-btn.big { display: flex; width: 100%; min-height: 54px; margin-top: 10px; font-size: 1.05rem; }
.rl-btn.ghost { background: var(--white); color: var(--navy); }
.rl-btn.danger { border-color: #c0392b; color: #c0392b; }
.rl-btn.small { min-height: 36px; padding: 6px 12px; font-size: .88rem; }
.rl-btn.rl-kakao { background: #fee500; border-color: #fee500; color: #191919; }
.rl-btn:disabled { opacity: .5; cursor: default; }
.rl-say .rl-btn { margin-left: 6px; vertical-align: middle; }

/* 입력 칸 · 책 고르기 · 묻는 상자 */
.rl-lbl { display: block; font-size: .92rem; font-weight: 800; color: #1b2333; margin: 14px 0 6px; }
.rl-lbl span { font-size: .8rem; font-weight: 500; color: #6b7280; }
.rl-field { display: block; width: 100%; box-sizing: border-box; padding: 12px 14px; border: 1.5px solid var(--border); border-radius: 12px; background: var(--white); color: inherit; font: inherit; font-size: 16px; }
.rl-field:focus, .rl-input:focus { outline: none; border-color: var(--navy); box-shadow: 0 0 0 3px rgba(26, 58, 107, .15); }
.rl-cin { text-transform: uppercase; letter-spacing: .12em; font-weight: 800; text-align: center; font-size: 20px; }
.rl-books { display: flex; flex-direction: column; gap: 8px; }
.rl-book { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; width: 100%; padding: 12px 14px; border: 1.5px solid var(--border); border-radius: 12px; background: var(--white); color: #1b2333; font: inherit; text-align: left; cursor: pointer; }
.rl-book b { font-size: 1rem; font-weight: 800; }
.rl-book span { font-size: .84rem; color: #6b7280; }
.rl-book.on { border-color: var(--navy); background: #eef3fb; box-shadow: inset 0 0 0 1px var(--navy); }
.rl-say { min-height: 1.2em; font-size: .9rem; color: #1f5f3f; margin: 8px 0 0; line-height: 1.5; }
.rl-askbox { background: #fff7e0; border: 1.5px solid var(--gold); border-radius: 14px; padding: 14px 16px; margin-top: 14px; }
.rl-askbox p { margin: 0; font-size: 1rem; font-weight: 700; color: #3a2a00; line-height: 1.5; overflow-wrap: anywhere; }
.rl-done-note { background: #e6f4ec; color: #1f5f3f; border-radius: 10px; padding: 8px 12px; font-size: .9rem; margin-bottom: 10px; }

/* 장 지도 · 멤버 · 다 쓴 책 */
.rl-map { display: grid; grid-template-columns: repeat(auto-fill, minmax(44px, 1fr)); gap: 6px; }
.rl-ch { --rl-fill: #cfe5d6; height: 40px; display: flex; align-items: center; justify-content: center; border: 1px solid var(--border); border-radius: 8px; font-size: .82rem; font-weight: 700; color: #1b2333;
  background: linear-gradient(to top, var(--rl-fill) var(--p, 0%), var(--white) var(--p, 0%)); }
.rl-ch.full { background: #2f6b4f; border-color: #2f6b4f; color: #fff; }
.rl-mems { background: var(--white); border: 1px solid var(--border); border-radius: 12px; padding: 2px 14px; }
.rl-mem { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 44px; padding: 8px 0; }
.rl-mem + .rl-mem { border-top: 1px solid var(--border); }
.rl-mname { min-width: 0; overflow-wrap: anywhere; font-weight: 700; color: #1b2333; }
.rl-me { font-style: normal; font-size: .72rem; background: var(--gold); color: #fff; border-radius: 6px; padding: 1px 6px; margin-left: 6px; }
.rl-mcnt { flex: none; font-size: .9rem; color: #4a5468; }
.rl-fins { display: flex; flex-direction: column; gap: 6px; }
.rl-fin { display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; background: var(--white); border: 1px solid var(--border); border-radius: 10px; padding: 9px 12px; font-size: .9rem; }
.rl-fin span { color: #6b7280; }

/* 초대 코드 · 아래에서 올라오는 판 */
.rl-code { font-size: 2rem; font-weight: 900; letter-spacing: .14em; text-align: center; color: var(--navy); background: #eef3fb; border-radius: 14px; padding: 14px 8px; margin: 6px 0 4px; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.rl-code.small { font-size: 1.4rem; padding: 10px 8px; }
.rl-copybox { display: block; width: 100%; box-sizing: border-box; min-height: 96px; margin-top: 10px; padding: 10px; border: 1px solid var(--border); border-radius: 10px; background: var(--white); color: inherit; font: inherit; font-size: 15px; }
.rl-sheet-wrap { position: fixed; inset: 0; z-index: 1300; display: flex; align-items: flex-end; justify-content: center; background: rgba(15, 23, 42, .45); }
.rl-sheet { width: 100%; max-width: 600px; max-height: 88vh; display: flex; flex-direction: column; background: var(--white); border-radius: 22px 22px 0 0;
  box-shadow: 0 -8px 30px rgba(13, 27, 62, .18); padding-bottom: env(safe-area-inset-bottom, 0px); animation: rlSheetUp .18s ease-out; }
.rl-sheet::before { content: ""; display: block; flex: none; width: 44px; height: 5px; margin: 10px auto 0; border-radius: 3px; background: #d5d0c6; }
@keyframes rlSheetUp { from { transform: translateY(36px); opacity: .5; } to { transform: none; opacity: 1; } }
.rl-sheet-h { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 18px 6px; }
.rl-sheet-h b { font-size: 1.08rem; font-weight: 800; color: var(--navy); }
.rl-sheet-x { flex: none; width: 36px; height: 36px; border: 0; border-radius: 50%; background: #f0eee8; color: #555; font-size: .95rem; cursor: pointer; }
.rl-sheet-b { overflow-y: auto; padding: 4px 18px 18px; }
.rl-sheet-lead { font-weight: 700; color: #1b2333; margin: 4px 0; overflow-wrap: anywhere; }

/* 따라 치기 — 맞음 진하게 · 틀림 빨강 · 남음 흐리게 · 조합 중 보통 */
.rl-ref { font-size: 1.15rem; font-weight: 800; color: var(--navy); }
.rl-step { font-size: .85rem; font-weight: 700; color: #6b7280; margin-right: auto; }
.rl-wcard { position: relative; background: var(--white); border: 1px solid var(--border); border-radius: 14px; padding: 16px; margin-bottom: 10px; }
.rl-body { font-size: 20px; line-height: 1.75; word-break: keep-all; overflow-wrap: anywhere; }
.rl-c { transition: color .12s; }
.rl-ok { color: #1b2333; }
.rl-pending { color: #3d4658; }
.rl-todo { color: #b3aca0; }
.rl-skip { color: #b3aca0; }
.rl-bad { color: #c0392b; text-decoration: underline wavy; text-decoration-thickness: 1px; text-underline-offset: 3px; }
.rl-okmark { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; border-radius: 14px; font-size: 3.4rem; font-weight: 900; color: #2f6b4f; background: rgba(255, 255, 255, .82); opacity: 0; pointer-events: none; transition: opacity .15s; }
.rl-okmark.on { opacity: 1; }
.rl-input { display: block; width: 100%; box-sizing: border-box; min-height: 96px; padding: 12px 14px; border: 1.5px solid var(--border); border-radius: 12px; background: var(--white); color: #1b2333; font-size: 18px; line-height: 1.6; resize: vertical; }
.rl-hint { font-size: .84rem; color: #6b7280; margin: 6px 0 0; line-height: 1.5; }
.rl-batch { background: #e6f4ec; border: 1.5px solid #2f6b4f; border-radius: 14px; padding: 14px 16px; margin-top: 10px; }
.rl-batch b { display: block; font-size: 1.02rem; color: #1f5f3f; }

/* 완주 */
.rl-donecard { text-align: center; background: linear-gradient(180deg, #fffaf0, #ffffff); border: 1.5px solid var(--gold); border-radius: 18px; padding: 22px 18px; margin: 6px 0; }
.rl-done-ic { font-size: 2.2rem; }
.rl-done-kick { font-size: .9rem; font-weight: 800; color: #8a6a10; margin: 6px 0 2px; }
.rl-done-t { font-size: 1.5rem; font-weight: 900; color: var(--navy); margin: 0; }
.rl-done-g { font-size: 1rem; font-weight: 800; color: #1b2333; margin: 6px 0 0; overflow-wrap: anywhere; }
.rl-done-d { font-size: .88rem; color: #6b7280; margin: 4px 0 0; }
.rl-done-m { font-size: .92rem; color: #4a5468; margin: 12px 0 0; line-height: 1.6; overflow-wrap: anywhere; }

/* 말씀 글꼴(설정 · html[data-wf]) — 암송 화면과 같은 세 가지 · ⚠️ 새 한글 글꼴 금지(이미 부르는 것만) */
html:not([data-wf="gb"]):not([data-wf="mj"]) .rl-body,
html:not([data-wf="gb"]):not([data-wf="mj"]) .rl-input { font-family: "Noto Sans KR", sans-serif; font-weight: 500; letter-spacing: .03em; }
html[data-wf="gb"] .rl-body, html[data-wf="gb"] .rl-input { font-family: "Gowun Batang", serif; font-weight: 700; letter-spacing: normal; }
html[data-wf="mj"] .rl-body, html[data-wf="mj"] .rl-input { font-family: "Nanum Myeongjo", serif; font-weight: 800; letter-spacing: normal; }

/* 큰 글씨(설정 · html[data-fs]) — 말씀 · 입력 · 위 구절 · 단추 · 이름 */
html[data-fs="lg"] .rl-body { font-size: 23px; }
html[data-fs="xl"] .rl-body { font-size: 27px; }
html[data-fs="lg"] .rl-input { font-size: 20px; }
html[data-fs="xl"] .rl-input { font-size: 23px; }
html[data-fs="lg"] .rl-ref { font-size: 1.3rem; }
html[data-fs="xl"] .rl-ref { font-size: 1.45rem; }
html[data-fs="lg"] .rl-btn { font-size: 1.08rem; }
html[data-fs="xl"] .rl-btn { font-size: 1.18rem; }
html[data-fs="lg"] .rl-intro p, html[data-fs="lg"] .rl-sub, html[data-fs="lg"] .rl-mname, html[data-fs="lg"] .rl-book b { font-size: 1.06rem; }
html[data-fs="xl"] .rl-intro p, html[data-fs="xl"] .rl-sub, html[data-fs="xl"] .rl-mname, html[data-fs="xl"] .rl-book b { font-size: 1.16rem; }
html[data-fs="xl"] .rl-code { font-size: 2.2rem; }

/* 좁은 폰(320) — 코드 · 장 칸이 옆으로 밀리지 않게(큰 글씨 규칙보다 뒤 · 같은 무게로 덮는다) */
@media (max-width: 360px) {
  html .rl-code, html[data-fs] .rl-code { font-size: 1.5rem; letter-spacing: .06em; }
  .rl-map { grid-template-columns: repeat(auto-fill, minmax(38px, 1fr)); }
  .rl-wrap { padding-left: 10px; padding-right: 10px; }
}

/* 어두운 모드 — 새 글자색마다 짝 */
.dark .rl-title, .dark .rl-h3, .dark .rl-ref, .dark .rl-sheet-h b { color: #8fb3e6; }
.dark .rl-lead, .dark .rl-sub, .dark .rl-mcnt, .dark .rl-done-m { color: #aeb8c8; }
.dark .rl-intro p, .dark .rl-gname, .dark .rl-lbl, .dark .rl-book, .dark .rl-mname, .dark .rl-sheet-lead, .dark .rl-done-g { color: #e6e9ef; }
.dark .rl-note, .dark .rl-empty, .dark .rl-h3 span, .dark .rl-lbl span, .dark .rl-book span, .dark .rl-fin span, .dark .rl-step, .dark .rl-hint, .dark .rl-done-d { color: #9aa6b8; }
.dark .rl-tag { background: #3a3110; color: #f0d98c; }
.dark .rl-bar { background: #2a3346; }
.dark .rl-bar > span { background: #3f9b6c; }
.dark .rl-baton, .dark .rl-say { color: #7fd1a4; }
.dark .rl-btn { background: #2b4c80; border-color: #2b4c80; color: #fff; }
.dark .rl-btn.ghost { background: #151d2b; border-color: #46587c; color: #8fb3e6; }
.dark .rl-btn.danger { border-color: #a8504a; color: #ff8a80; }
.dark .rl-btn.rl-kakao { background: #fee500; border-color: #fee500; color: #191919; }
.dark .rl-book.on { background: #1d2c46; border-color: #8fb3e6; box-shadow: inset 0 0 0 1px #8fb3e6; }
.dark .rl-askbox { background: #2e2710; border-color: #c9a24a; }
.dark .rl-askbox p { color: #f0d98c; }
.dark .rl-done-note { background: #16362a; color: #9fe0bc; }
.dark .rl-ch { --rl-fill: #24553f; color: #e6e9ef; }
.dark .rl-ch.full { background: #2f7a55; border-color: #2f7a55; color: #fff; }
.dark .rl-me { background: #c9a24a; color: #1e1604; }
.dark .rl-code { background: #1d2c46; color: #cfe0f7; }
.dark .rl-sheet::before { background: #46587c; }
.dark .rl-sheet-x { background: #2a3346; color: #cbd3e1; }
.dark .rl-ok { color: #e6e9ef; }
.dark .rl-pending { color: #c4ccd8; }
.dark .rl-todo, .dark .rl-skip { color: #5d6a80; }
.dark .rl-bad { color: #ff8a80; }
.dark .rl-okmark { background: rgba(27, 34, 51, .85); color: #7fd1a4; }
.dark .rl-input { color: #e6e9ef; }
.dark .rl-batch { background: #16362a; border-color: #2f7a55; }
.dark .rl-batch b { color: #9fe0bc; }
.dark .rl-donecard { background: linear-gradient(180deg, #262013, #1b2233); border-color: #c9a24a; }
.dark .rl-done-kick { color: #f0d98c; }
.dark .rl-done-t { color: #cfe0f7; }
```

- [ ] **Step 4: 통과를 확인한다**

Run: `node --test tests/relay-front.test.cjs 2>&1 | grep -E "^# (pass|fail)|not ok"`
Expected: `# fail 0`. 「.dark 짝이 없는 글자색」이 나오면 그 선택자의 `.dark` 줄을 위 「어두운 모드」 묶음에 더한다.

- [ ] **Step 5: 화면 점검 단계 넷을 더한다** — `tools/screen-sweep.py`

① `def clk(sel):` 함수 **바로 아래**(그 `return` 줄 뒤 빈 줄 다음)에 상수를 더한다.

```python
# ✍️ 릴레이 성경쓰기(2026-12) — 필요할 때 받는다(js/relay.js · LAZY_JS.relay). 화면 함수가 api.relay* 를 부르므로
#   지어낸 자료를 돌려주는 함수로 바꿔 끼운 뒤 화면 함수를 바로 부른다 — 개발 DB 의 표 · 문(relayOpen)과 상관없이 찍힌다.
#   이름 · 본문은 모두 지어낸 것(⚠️ 개역개정 본문을 저장소에 싣지 않는다 — 공개 저장소). 바꿔 끼운 api 는 그 조건(run)이 끝날 때까지 남는다(뒤 단계는 api.relay* 를 안 쓴다).
#   완주(r-0)는 「본 것」으로 표시해 둔다 — 안 하면 55 가 모임 카드 대신 완주 카드를 먼저 띄운다(끝난 지 14일 안 · 안 본 완주).
_RELAY_G = dict(
    id="g-1", name="사랑방 모임", code="K7MP-3QXA", owner=True, created_at="2026-12-01T01:00:00+00:00",
    run=dict(id="r-1", book="phil", title="빌립보서", short="빌", total=104, written=62, started_at="2026-12-01T01:00:00+00:00",
             chapters=[dict(ch=1, total=30, written=30), dict(ch=2, total=30, written=24), dict(ch=3, total=21, written=8), dict(ch=4, total=23, written=0)],
             baton=dict(name="가상하나", ch=3, vs=8, at="2026-12-02T03:00:00+00:00")),
    finished=[dict(run_id="r-0", book="jonah", title="요나", started_at="2026-11-20T01:00:00+00:00", finished_at="2026-11-28T09:00:00+00:00", total=48)],
    members=[dict(mid=1, name="화면점검", label="화면점검", count=20, today=True, me=True),
             dict(mid=2, name="가상하나", label="가상하나", count=30, today=True, me=False),
             dict(mid=3, name="가상둘", label="가상둘(화평)", count=12, today=False, me=False),
             dict(mid=4, name="가상둘", label="가상둘(중등부)", count=0, today=False, me=False)])
_RELAY_CLAIM = dict(ok=True, runId="r-1", until="2026-12-02T04:30:00+00:00", verses=[
    dict(idx=63, ch=3, vs=9, text="이것은 화면 점검을 위해 지어낸 첫째 글입니다. 띄어쓰기와 문장부호는 보지 않아요."),
    dict(idx=64, ch=3, vs=10, text="둘째 글도 지어낸 것이에요, 맞는 글자는 진하게 보여요!"),
    dict(idx=65, ch=3, vs=11, text="셋째 글까지 마치면 바통이 다음 분께 넘어가요.")])
_RELAY_LOAD = ("if (typeof LAZY_JS !== 'object' || !LAZY_JS.relay) throw new Error('NOBTN LAZY_JS.relay'); await loadLazyJs('relay'); "
               "var _dm=document.getElementById('daily-message'); if(_dm) _dm.remove(); "
               "var _G=" + json.dumps(_RELAY_G, ensure_ascii=False) + "; "
               "api.relayHome=function(){ return Promise.resolve({ok:true, groups:[JSON.parse(JSON.stringify(_G))]}); }; "
               "api.relayClaim=function(){ return Promise.resolve(" + json.dumps(_RELAY_CLAIM, ensure_ascii=False) + "); }; "
               "api.relayWrite=function(){ return Promise.resolve({ok:true, finished:false, written:63, total:104}); }; "
               "try{ localStorage.setItem('relay-seen:r-0','1'); }catch(e){} ")
# 따라 치기 — 첫 절을 앞부분만 치고 마지막 글자를 틀리게(맞음 · 틀림 · 남음 세 색이 한 장에 보이게)
_RELAY_TYPE = ("var t=document.querySelector('.rl-input'); if(!t) throw new Error('NOBTN .rl-input'); "
               "t.value=" + json.dumps("이것은 화면 점검을 위해 지어난", ensure_ascii=False) + "; t.dispatchEvent(new Event('input'));")
```

② `STEPS` 안 `("54-navi-stage3", …),` 줄 **바로 아래**(`("P1-privacy-page", …)` 위)에 넷을 더한다.

```python
    # ✍️ 릴레이 성경쓰기(2026-12) — 첫 화면(모임 카드) · 모임 자세히(장 지도 · 들어온 차례) · 따라 치기(맞음 · 틀림 · 남음) · 완주 카드
    ("55-relay-home", [_RELAY_LOAD + "renderRelayHome();"]),
    ("56-relay-group", [_RELAY_LOAD + "renderRelayGroup('g-1');"]),
    ("57-relay-write", [_RELAY_LOAD + "renderRelayWrite('g-1');", _RELAY_TYPE]),
    ("58-relay-done", [_RELAY_LOAD + "renderRelayDone(_G, _G.finished[0]);"]),
```

- [ ] **Step 6: 화면 점검을 돌린다** (도구가 제 서버를 스스로 띄우고 끈다 · 다른 세션과 겹치지 않게 포트를 바꾼다 · 준비물 pip `playwright` · 설치된 크롬)

Run: `python tools/screen-sweep.py --port 8766 --steps 55-relay-home,56-relay-group,57-relay-write,58-relay-done 2>&1 | grep -E "^### "`
Expected(8조건 × 4화면 = 32): 아래 줄이 모두 `(0)` — 특히 **가로 넘침 0 · 홈 막대에 걸림 0**.
```
### 단계 실패(단추 없음·예외) (0)
### JS 오류·콘솔 오류·요청 실패·HTTP 4xx/5xx·대화상자 (0)
### 화면 글에 undefined/NaN/null (0)
### 화면에 오류 문구 (0)
### 가로 넘침(문서가 옆으로 밀림) (0)
### 깨진 그림 (0)
### 상태바에 가림(위) (0)
### 홈 막대에 걸림(아래, 누르는 것) (0)
### 스크롤 뒤 붙박이 머리가 상태바 밑 (0)
### 거의 빈 화면 (0)
```
- 「단계 실패 … NOBTN LAZY_JS.relay」 → Task 8(지연 표)이 안 들어온 나무다. 「NOBTN .rl-input」 → 57 이 그리기 전에 쳤다(Task 11 의 `renderRelayWrite` 가 예외 — 사진 `tmp/screen-sweep/web-390/57-relay-write.png` 를 본다).
- 「가로 넘침」 범인이 `.rl-code` 면 좁은 폰 규칙의 글자 크기를 줄인다 · `.rl-top` 이면 `.rl-title` 의 `overflow-wrap` 을 본다.
- 「상태바에 가림(위) … (fits)」 가 app 조건에만 뜨면 다른 화면과 같은 꼴인지 견준다 — app 모드 위쪽 (fits) 경고는 실기기로 한 번 보고 믿는다(스킬 `screen-check` ③).
- 사진: `tmp/screen-sweep/web-390/` · `web-320-xl/` · `web-390-lg-dark/` 의 `55~58` 넷을 열어 본다 — 어두운 모드 글씨가 바탕에 묻히지 않는지 · 아주 큰 글씨 320 에서 코드 · 단추가 한 줄에 드는지 · 57 에서 「지어」까지 진하고 「난」이 빨갛고 나머지가 흐린지 · 58 카드에 이름 넷(가상둘 둘은 「(화평)」「(중등부)」로 갈림). `tmp/` 는 git 무시 — 커밋하지 않는다.

- [ ] **Step 7: localhost 로 한 바퀴 본다**(스킬 `screen-check` — `.claude/skills/screen-check/SKILL.md` 를 먼저 읽는다)
1. 8000 이 아닌 포트로 띄우고 **PID 를 적어 둔다**: `$p = Start-Process -FilePath python -ArgumentList '-m','http.server','8123','--bind','127.0.0.1' -WorkingDirectory 'c:\Projects\bible-memorize-church-app-v2' -PassThru -WindowStyle Hidden; $p.Id`
2. `http://127.0.0.1:8123/` — 오른쪽 위 **「개발 DB」 띠**부터 본다(안 보이면 멈춘다).
3. 개발 DB 의 `relayOpen` 이 `"on"`(Task 7)이면 첫 화면 「함께」의 ✍️ 단추 → 모임 없음 화면 → 모임 만들기(이름 · 책 고르기 · 「N명이 하루 5절이면 약 N일」) → 초대 판(코드 크게 · 「링크 복사」 — 개발 주소에는 카카오 키가 없어 「카카오톡으로 보내기」는 안 보이는 게 맞다) → 판 닫기 → 모임 자세히(장 지도 · 나 · 모임 관리) → 이어 쓰기 → 한 절을 따라 쳐 「✓」 → 세 절 뒤 「3절을 이어 썼어요 · 바통을 넘겼어요」 → [마치기]. 한글 자판으로 칠 때 조합 중인 마지막 글자가 빨갛게 깜박이지 않는지 본다.
4. 끝나면 **내가 띄운 것만** 끈다: `Stop-Process -Id <1에서 적은 번호>` — 명령줄 패턴으로 끄지 않는다(다른 세션의 서버가 꺼진다).

- [ ] **Step 8: 커밋** — bump · 푸시는 Task 13 이 한다(여기서는 커밋만).

```bash
git add style.css tools/screen-sweep.py tests/relay-front.test.cjs
git diff --cached --stat                  # 세 파일만
git diff --cached --numstat style.css     # 기대: 「<더한 줄 수>	0	style.css」 — 지운 줄 0(파일 끝에 붙이기만 했다)
```
⚠️ `style.css` 는 공용 파일이다. `--numstat` 의 지운 줄이 0 이 아니거나 `git diff --cached style.css` 에 `.rl-` 아닌 헝크가 보이면 남의 수정이 섞인 것이다 → `git reset -q style.css` 뒤 `git diff style.css > "$TMPDIR/rl-css.patch"`, 그 파일에서 `/* ── ✍️ 릴레이 성경쓰기 ── */` 헝크만 남기고 `git apply --cached "$TMPDIR/rl-css.patch"` → 다시 `git diff --cached style.css` 로 확인.

```bash
python tools/preflight.py 2>&1 | tail -1   # 모두 통과 — 배포해도 된다.
git commit -m "style(릴레이): ✍️ 릴레이 성경쓰기 화면 옷(카드 · 진행 막대 · 장 지도 · 따라 치기 글자 색 · 아래 판 · 완주 카드) + 어두운 모드 짝 · 큰 글씨 · 말씀 글꼴 · 화면 점검 55~58

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD | tail -5
```

---

### Task 13: 운영 반영(문 닫힌 채) · 두 겹 기록

> 성격이 바뀌는 구역이다 — **운영 DB · 운영 함수 · 푸시**가 들어간다. 운영 DB 쓰기는 auto mode 가 막으니 단계마다 **친구 허락**을 받는다(우회 금지). 한 번에 한 세션만(다른 세션이 같은 폴더에서 일하는지 `git status` 로 먼저 본다).

**Files:**
- Create: `docs/notes/relay.md`
- Modify: `CLAUDE.md`(맨 위 표에 한 줄 · 「다음 작업」에 한 줄) · `docs/notes/backend-api.md`(액션 · 표 목록) · `docs/notes/lazy-load.md`(지연 모듈 목록에 `js/relay.js`)
- Memory: `C:\Users\sewki\.claude\projects\c--Projects-bible-memorize-church-app-v2\memory\relay-bible-writing.md` + `MEMORY.md` 한 줄

**Interfaces:**
- Consumes: Task 1~12 의 모든 파일(커밋됨) · `supabase/relay.sql` · `supabase/relay_bible_text.sql`(이 PC 에만) · `supabase/member_merge.sql` · `tests/relay-smoke.sh`
- Produces: 운영에 표 여섯 · 함수 아홉 · 본문 일곱 권 · api 액션 열 · 화면(문 닫힘) — Task 14 가 문만 바꾸면 되는 상태

- [ ] **Step 1: 나무가 맞는지 본다**

```bash
cd /c/Projects/bible-memorize-church-app-v2
git fetch -q origin main && git status --short | head -20
git log --oneline origin/main..HEAD          # 올라갈 내 커밋들
git log --oneline HEAD..origin/main | head   # 비어 있어야 한다 — 있으면 먼저 합친다(git pull --rebase 는 하지 말고 merge)
```
Expected: `HEAD..origin/main` 이 비어 있다. ⚠️ CLAUDE.md 「다음 작업」 머리 — `api`·`member_merge.sql` 을 운영에 낼 때는 **origin/main 을 합친 트리에서만**(낡은 체크아웃이면 봉사 당번 · 교육 · 가을 동행 액션이 조용히 빠진다).

- [ ] **Step 2: 친구 허락 — 운영 SQL 셋**

AskUserQuestion 으로 묻는다(질문 안에 무엇을 넣는지 적는다): 「운영 DB 에 ① `supabase/relay.sql`(새 표 여섯 · 함수 아홉 · 책 일곱 줄 — 기존 표는 안 건드림) ② `supabase/relay_bible_text.sql`(일곱 권 본문 · 저장소에 없는 파일) ③ `supabase/member_merge.sql`(계정 합치기 함수에 릴레이 표 블록)을 넣어도 될까요? 문(relayOpen)은 닫힌 채라 성도님께는 아무것도 안 보여요.」 — 허락이 없으면 여기서 멈춘다.

- [ ] **Step 3: 운영 SQL 넣기(새 표 → 본문 → 합치기)**

스킬 `sql-migrate` ⑤·⑧ 의 운영 link 폴더로 넣는다(새 표에 새 액션만 얹는 기능이라 **표가 먼저** — ⑦). 차례:
```bash
# 스킬 sql-migrate ⑤ 의 운영 link 폴더(저장소 밖) — 저장소 안 supabase/.temp 를 복사하지 않는다(메모리 supabase-sql-needs-user)
SP="<⑤ 에서 만든 스크래치 폴더>"     # 그 안에 supa-prod 가 운영(xnomlgydifiqiybervtf)으로 link 돼 있다
R="$(pwd -W)"                         # -f 는 절대 경로로(⑤)
supabase --workdir "$SP/supa-prod" db query --linked "select count(*) from users"   # 먼저 — 사백이 넘어야 운영. 스물 남짓이면 멈춘다
supabase --workdir "$SP/supa-prod" db query --linked "select to_regclass('public.bible_text') as t, to_regclass('public.relay_books') as b"   # 둘 다 null 이어야 처음 넣는 것 — bible_text 만 있으면 다른 앱(찬양 · 말씀) 표일 수 있으니 멈춘다(Task 2 Step 8 과 같은 까닭)
supabase --workdir "$SP/supa-prod" db query --linked -f "$R/supabase/relay.sql"
supabase --workdir "$SP/supa-prod" db query --linked -f "$R/supabase/relay_bible_text.sql"
supabase --workdir "$SP/supa-prod" db query --linked -f "$R/supabase/member_merge.sql"
python tools/sql-applied.py record supabase/relay.sql --prod
python tools/sql-applied.py record supabase/member_merge.sql --prod
```
확인:
```bash
supabase --workdir "$SP/supa-prod" db query --linked "select b.book, b.verse_count, count(t.*) as n from relay_books b left join bible_text t on t.book=b.book group by 1,2 order by min(b.sort_order)"
```
Expected: 일곱 줄 · `verse_count = n` · 룻기 85 · 요나 48 · 마가복음 674 · 에베소서 155 · 빌립보서 104 · 야고보서 108 · 요한일서 105.
그다음 공개 키로 표가 안 읽히는지(스킬 `new-table`) — **본문을 찍어** 본다(상태 번호만 보면 `[]` 와 행이 온 것을 못 가른다):
```bash
PROD_URL="https://xnomlgydifiqiybervtf.supabase.co"
PROD_ANON="$(grep -A3 'PROD = {' js/config.js | grep -o 'sb_publishable_[A-Za-z0-9_-]*')"   # 공개 키(앱 코드에 있는 값)
for t in relay_books bible_text relay_groups relay_members relay_runs relay_cells; do
  printf "%-14s " $t; curl -s "$PROD_URL/rest/v1/$t?select=*&limit=1" -H "apikey: $PROD_ANON" -H "Authorization: Bearer $PROD_ANON" | head -c 80; echo
done
```
Expected: 여섯 모두 권한 오류 글(`permission denied` · `42501` 등) 또는 `[]` — **행(`[{"`)이 오면 멈추고 고친다**. 이어서 교회 어드민 `c:\Projects\church-admin\supabase\sql\check-authenticated-exposure.sql` 을 운영에서 돌려 **0행**.
⚠️ `relay_bible_text.sql` 은 저장소에 없는 파일이라 `sql-applied` 기록에 넣지 않는다 — 대신 `docs/notes/relay.md` 「본문」 절에 「운영 2026-MM-DD 넣음 · 다시 만들려면 `python tools/relay-bible-sql.py`」를 적는다(Step 8).

> ⚠️ **차례: 화면(문 닫힘) 푸시 → api 운영.** Task 1~12 는 커밋만 했다 — 푸시 전에는 로컬 `supabase/functions/api` 가 origin/main 과 달라 배포 가드(`deploy-fn.py --prod`)가 「운영에는 main 의 판만」으로 막는다. 문이 닫혀 있으니 화면이 먼저 나가도 단추는 안 보이고, 옛 서버의 `getConfig("relayOpen")` 은 `.catch` 로 빈 값(닫힘)이 된다. (스킬 `gated-feature` ⑤-3 의 「서버 → 화면」은 **문을 열 때**의 차례다 — Task 15.)

- [ ] **Step 4: 화면 배포(문 닫힘) — 푸시**

스킬 `release` ①~⑤ 그대로(`python tools/bump.py` → `python tools/preflight.py` → 경로 지정 커밋 → 푸시 → Actions 대기). 이번 판에만 있는 표식:
```bash
V=$(grep -o 'app.js?v=[0-9a-z]*' index.html | head -1 | cut -d= -f2)
curl -s "https://gocheok.onlybible.kr/app.js?v=$V" | grep -o 'APP_BUILD = "[0-9a-z]*"\|relayOpen:v1' | sort -u
curl -s -o /dev/null -w "%{http_code}\n" "https://gocheok.onlybible.kr/js/relay.js?v=$V"
```
Expected: `APP_BUILD` 가 `$V` 와 같고 `relayOpen:v1` 이 보인다(전 판에는 없던 표식) · `js/relay.js` 가 `200`(⚠️ 404 면 `tools/site.py` 의 사이트 목록을 본다 — `js/` 는 이미 나가는 폴더다).

- [ ] **Step 5: api 운영 배포 + 스모크**

스킬 `fn-deploy` ④·⑤ — Step 4 의 푸시가 origin/main 에 올라간 뒤:
```bash
git fetch -q origin main && git status -sb | head -1     # 「## main...origin/main」 뒤에 ahead/behind 가 없어야 한다
python tools/deploy-fn.py api --prod
bash tests/relay-smoke.sh prod          # Task 7 이 정한 인자 꼴 그대로
```
Expected: 배포 가드가 「origin/main 과 같은 판」을 확인하고 올림 · 가드가 찍는 「빠지는 액션」 목록이 비어 있고 relay 열 개는 「더해짐」 · 스모크 모두 통과 — 특히 **시험 참여자 아닌 계정의 `relayHome` → `closed`** · 응답에 uuid 꼴 없음.

- [ ] **Step 6: 반영 현황 한 장**

```bash
python tools/status.py
```
Expected: 「다름」 없음(종료코드 0). 문 칸에 `relayOpen` 이 없거나 빈 값(닫힘).

- [ ] **Step 7: `docs/notes/relay.md` 쓰기(두 겹의 아래 겹)**

```markdown
# ✍️ 릴레이 성경쓰기

> **언제 읽나:** `js/relay.js` · `supabase/functions/api/relay.ts` · `supabase/relay.sql` · 문 `relayOpen` 을 손댈 때.
> 설계 `docs/superpowers/specs/2026-12-02-relay-bible-writing-design.md` · 계획 `docs/superpowers/plans/2026-12-02-relay-bible-writing.md`

## 한 줄
초대 모임(카톡 링크 · 코드 8자)이 교회가 고른 책 한 권을 앱에서 타자로 「따라 치며」 이어 쓴다. 차례는 없고, 들어오면 다음 빈 3절을 30분 맡는다.

## 문
`app_config.relayOpen` — `"on"` 모두 · `"test"` 🧪 시험 참여자 · 그 밖 닫힘. 앱(`relayVisible`)은 단추만 숨기고 막는 것은 서버(`relayAction` 앞단)다.

## 어디에 무엇이
| 자리 | 일 |
|---|---|
| `supabase/relay.sql` | 표 여섯 · 함수 아홉 · 책 일곱 줄 |
| `tools/relay-bible-sql.py` → `supabase/relay_bible_text.sql`(.gitignore) | 본문 — 원본 `bible/개정개역4/`(CP949 · 저장소 밖) |
| `supabase/functions/api/relay.ts` | 순수 규칙 + `relayAction`(index.ts 의 case 열 줄이 부른다 · 도우미는 `RELAY_DEPS`) |
| `js/relay.js`(지연) | 순수 함수 + 화면 여덟 |
| `app.js` | 문 · 「함께」 단추 · 초대 링크 `?relay=` |

## ⚠️ 함정
- 목장 칸(`users.mok`)으로 모임을 묶지 말 것 — 자유 입력이다(2026-09-23 실측: 목장당 활동자 중위 1명).
- 「다음 빈 절」은 SQL `relay_claim` 한 곳에서만 고른다 — 화면이 고르면 두 분이 같은 절을 쓴다.
- `relay_write` 는 run 줄을 먼저 잠근다 — 마지막 절 둘이 겹쳐도 완주를 한 번 적는다.
- 본문 SQL 을 커밋하지 말 것(공개 저장소).
- 쓰기를 `challenge_log`·`daily_activity` 에 넣지 말 것 — 순위 · 가을 동행 셈이 조용히 바뀐다.
- 초대 링크에 `kk=1` 을 붙이지 말 것 — `routeKakaoCard` 가 주소를 버리고 첫 화면(아이폰은 설치 안내)으로 보낸다.
- 아이폰 앱은 링크로 안 열린다(유니버설 링크 없음) — 그래서 「초대 코드 넣기」 칸이 있다.
- 위 구절 띠에 `.test-ref-sticky` 를 쓰지 말 것(아이폰 앱이 읽는다) — `.rl-ref`.
- 조합 중인 글자는 빨갛게 칠하지 않는다(`rlMarks` 의 `"pending"`) — 갤럭시 · 아이폰 키보드에서 실기기로 본다.
- 잠금 차례는 사람(advisory) → 모임 줄 → 칸이다. 계정 합치기 트리거가 `relay_members` · `relay_groups` 쓰기마다 전역 잠금을 잡아, 관리자 합치기와 들어가기 · 나가기 · 관리가 드물게 교착(40P01)할 수 있다 — 한쪽이 되돌려질 뿐 기록은 안 상한다(다른 표도 같은 꼴).
- 「만든 열린 모임 3」은 `owner_id = 나` 로 센다 — 넘겨받은 모임도 세진다(넘겨받을 때는 상한을 안 본다).

## 본문
운영 2026-MM-DD 넣음(일곱 권). 책을 더하려면 `relay_books` 한 줄 + 생성기 책 표 한 줄 → 개발 → 운영 · 2단계에서 교회 어드민 화면으로 옮긴다.

## 지나온 길
- 2026-12-02 설계 · 계획(친구 「릴레이 성경쓰기부터」 · 책 목록은 제안대로).
- 2026-MM-DD 운영 반영(문 닫힘 · v3.xxx).
```
(`MM-DD` · `v3.xxx` 는 Step 3·5 에서 실제로 넣은 날 · 판으로 채운다.)

- [ ] **Step 8: CLAUDE.md · backend-api.md · lazy-load.md · 메모리**

CLAUDE.md 맨 위 표 — 「게시판 글·답글·사진」 줄 바로 위에 한 줄:
```markdown
| ✍️ **릴레이 성경쓰기**(2026-MM-DD 운영 · **문 `relayOpen` 닫힘** — `"test"` 🧪 · `"on"` 모두) · 초대 모임이 책 한 권을 타자로 이어 쓴다 · ⚠️ 절 고르기는 SQL `relay_claim` 한 곳 · 본문 SQL 은 커밋 금지 · 초대 링크에 `kk=1` 금지 | `docs/notes/relay.md` |
```
CLAUDE.md 「다음 작업」 맨 위에 한 줄:
```markdown
- [ ] ✍️ **릴레이 성경쓰기 — 운영 반영 · 문 닫힘(2026-MM-DD).** 다음: 🧪 열기(Task 14) → 실기기 → 모두에게(관문: 개역개정 허락 범위 · 심사 없는 날 · 여는 날). 읽을 것 `docs/notes/relay.md`
```
`docs/notes/backend-api.md` 의 액션 목록(그 파일의 표 꼴 grep)에 열 액션 · 표 여섯 · 함수 아홉을 한 덩어리로, `docs/notes/lazy-load.md` 의 모듈 표에 `relay: js/relay.js — 단추를 누를 때 · 초대 링크면 첫 화면 뒤` 한 줄.
메모리 `relay-bible-writing.md`(type project):
```markdown
---
name: relay-bible-writing
description: ✍️ 릴레이 성경쓰기 — 2026-12-02 설계·계획 · 운영 반영 문 닫힘(relayOpen) · 다음 🧪 → 모두(관문 셋)
metadata:
  type: project
---
초대 모임이 교회가 고른 책(룻기·요나·마가·에베소·빌립보·야고보·요한일서)을 타자로 따라 쳐 이어 쓴다. 문 app_config relayOpen.
**Why:** 친구 2026-12-02 「목장·교구별로 매일 할 수 있는 것 — 릴레이 성경쓰기」 · 목장 칸은 자유 입력이라 초대 모임으로.
**How to apply:** 모두에게 여는 날은 ① 개역개정 허락 범위 확인 ② 스토어 심사 없는 때 ③ 친구가 정한 날 — 셋 다 된 뒤. 상세 docs/notes/relay.md.
```
`MEMORY.md` 「진행 중」에 `- [릴레이 성경쓰기](relay-bible-writing.md) — 운영 반영 문 닫힘 · 🧪 → 모두(관문 셋)`.

- [ ] **Step 9: 커밋 · 푸시**

```bash
python tools/preflight.py | tail -2
git add docs/notes/relay.md docs/notes/backend-api.md docs/notes/lazy-load.md CLAUDE.md
git diff --cached --stat     # 이 넷만
git commit -m "docs(릴레이 성경쓰기): 운영 반영 기록 · 두 겹(notes/relay.md + CLAUDE.md 한 줄)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git push origin main
```
Expected: preflight 「모두 통과」 · 커밋에 네 파일만.

---

### Task 14: 🧪 시험 참여자에게 열기 · 실기기

**Files:**
- Modify: `docs/notes/relay.md`(「🧪 시험」 절)
- (운영 데이터) `app_config.relayOpen = "test"`

**Interfaces:**
- Consumes: Task 13 이 올린 운영(문 닫힘) · 교회 어드민 「🧪 시험 참여자」 명단(`app_config.ministryTesters`)
- Produces: 시험 참여자만 보이는 운영 기능 · 실기기 확인 기록

- [ ] **Step 1: 개발에서 먼저 「test」 로 보기**

```sql
-- 개발(ktpwthwqzgcqcrmsafdo) — 스킬 sql-migrate ⑤ 의 개발 link 폴더
insert into app_config(key, value) values ('relayOpen', '"test"'::jsonb)
on conflict (key) do update set value = excluded.value, updated_at = now();
```
localhost(스킬 `screen-check`)에서 본다 — 단추만 보지 말고 **🧪 계정으로 한 바퀴**(「test」 문에서만 드러나는 결함이 있다 — `user_id` 를 안 싣는 부름이 시험 참여자 판정을 못 받아 `closed` 가 된다):
1. 개발 시험 참여자 계정: 「함께」에 ✍️ 단추 → **모임 만들기(책 목록이 뜬다)** → 초대 판 → 이어 쓰기 세 절 → (SQL 로 남은 칸을 채운 뒤) 마지막 절 → 완주 → **다음 책 고르기(책 목록이 뜬다)**.
2. 시험 참여자 아닌 계정: 단추가 안 보인다 · 그 계정으로 초대 링크(`?relay=<코드>`)를 열어도 **아무 일도 없다**(기대 — 문이 닫힌 분께는 묻지 않는다).
끝나면 개발 값은 `"on"` 으로 되돌려 둔다(화면 점검 단계 55~58 이 그 전제다).

- [ ] **Step 2: 친구 허락 → 운영 「test」**

⚠️ 🧪 기간에는 **초대받는 분도 시험 참여자여야** 한다 — 아니면 그분 앱에는 단추가 없고 초대 링크도 아무 일을 안 한다(카톡 글의 「✍️ 릴레이 성경쓰기 → 초대 코드 넣기」도 그분께는 거짓이 된다). 그래서 시험할 가족 · 목장 식구를 **먼저** 교회 어드민 「🧪 시험 참여자」 명단에 넣는다(친구).
AskUserQuestion: 「운영 `relayOpen` 을 `"test"` 로 바꿔 🧪 시험 참여자(교회 어드민 명단)에게만 릴레이 성경쓰기를 열까요? 함께 시험할 분들도 그 명단에 먼저 넣어 주세요.」 허락 뒤 운영 link 폴더(`$SP/supa-prod`)에서 위 SQL 을 운영에 돌린다.
```bash
bash tests/relay-smoke.sh prod     # 시험 참여자 아닌 계정은 여전히 closed
python tools/status.py             # 문 칸 relayOpen = test
```

- [ ] **Step 3: 실기기 확인(친구와 시험 참여자 · 체크리스트를 `docs/notes/relay.md` 「🧪 시험」 절에 붙여 둔다)**

```markdown
## 🧪 시험(2026-MM-DD ~)
- [ ] 갤럭시 · 삼성 키보드: 따라 치기 중 조합 글자가 빨갛게 깜박이지 않는다 · 끝까지 맞으면 다음 절
- [ ] 아이폰 · 한글 키보드: 같은 것 · 자동 고침 · 추천 단어가 안 끼어든다
- [ ] 플레이 앱: 카톡 초대 링크를 누르면 앱이 열리고 「○○ 모임에 들어갈까요?」
- [ ] 아이폰 앱: 카톡 메시지의 코드를 「초대 코드 넣기」에 붙여 넣어 들어가기
- [ ] 카톡 인앱 브라우저 → 앱 넘김 뒤에도 코드가 남는다
- [ ] 로그인 전에 링크를 연 기기: 로그인 뒤 첫 화면에서 한 번 묻는다
- [ ] 두 분이 동시에 「이어 쓰기」: 서로 다른 절
- [ ] 30분 넘게 둔 뒤 쓰기: 「다른 분이 이어 쓰셨을 수 있어요」 → 새 절
- [ ] 마지막 절: 완주 카드 · 다른 멤버는 다음에 열 때 한 번
- [ ] 큰 글씨 · 어두운 모드 · 말씀 글꼴(명조) 에서 글자 색이 보인다
- [ ] 모임지기: 내보내기 · 초대 코드 새로 만들기(옛 링크 막힘) · 나가면 다음 분이 이어받음
- [ ] 시험 참여자 아닌 계정으로 초대 링크: 아무 일도 없다(기대)
- [ ] 안드로이드: 「✓」 뒤 곧바로 다음 절을 치기 시작해도 앞 절 글자가 다시 끼어들지 않는다(입력칸을 비우는 순간과 조합이 겹치는 자리)
- [ ] 마가복음의 긴 절 · 아주 큰 글씨 · 자판이 올라온 상태에서 본문을 보며 칠 수 있다
- [ ] 통신을 끊고 쓰기: 친 글이 지워지지 않고 「다시 보내기」가 뜬다
```
찾은 것은 고칠 Task 를 새로 세운다(이 계획에 끼워 넣지 않는다 — 실패하는 시험 → 고침 → 커밋 한 바퀴).

- [ ] **Step 4: 2주쯤 뒤 시험 마무리 기록**

`docs/notes/relay.md` 「🧪 시험」 절 끝에: 모임 수 · 쓴 절 수 · 완주 여부 · 고친 것. 시험 모임을 남길지 지울지는 친구에게 묻는다(진짜 가족 모임이면 남긴다). 커밋(경로 지정) · 푸시.

---

### Task 15: 모두에게 열기 — 관문 셋 · 개인정보 세 자리 · 설명서 · 공지 · 측정

**Files:**
- Modify: `privacy/index.html`(1 · 3 · 4 · 5 · 6항) · `app.js`(`renderPrivacyInfo` · `renderHelp` · `MANUAL` · `MANUAL_GROUPS` · `FEAT_SINCE` · `#open-relay` 단추에 `newBadge("relay")`)
- Create: `supabase/relay_metrics.sql` · `자료/marketing/relay-2027/공지.md`(사이트로 안 나간다)
- Modify: `docs/notes/relay.md` · `CLAUDE.md`(표 줄 · 다음 작업 줄) · 메모리

**Interfaces:**
- Consumes: Task 14 의 시험 기록 · 스킬 `copy-truth` · `gated-feature` ⑤
- Produces: 모두에게 열린 기능 · 측정 질의

- [ ] **Step 1: 관문 셋 — 하나라도 아니면 여기서 멈춘다**

AskUserQuestion 하나에 세 물음:
1. 「개역개정 본문 일곱 권을 앱에 싣는 것이 교회가 받은 허락 범위 안인지 확인하셨나요?」(메모리 bible-text-permission — 범위 문서 없음)
2. 「지금 플레이스토어 · 앱스토어 심사가 진행 중인가요?」(진행 중이면 방침에 새 문장 금지 — 스킬 `copy-truth` ③)
3. 「여는 날을 언제로 할까요?」(예: 2027-01-03 주일 · 새해)

- [ ] **Step 2: 개인정보 세 자리 — 같은 커밋**

`privacy/index.html` 1항 표의 「교육·강좌 신청」 `<tr>` 바로 아래에 한 줄:
```html
  <tr>
    <td><b>릴레이 성경쓰기</b><br>(만든 모임의 이름, 어느 모임에 들어가 있는지, 어느 절을 언제 쓰셨는지 — 치신 글자는 남지 않습니다)</td>
    <td><b>릴레이 모임을 만들거나 초대 링크·코드로 들어가 쓸 때</b></td>
    <td>모임이 책 한 권을 이어 쓰도록 다음 절을 나누고, 진행과 바통을 보여 드리기 위해</td>
  </tr>
```
3항 「얼마나 보관하나」 문단의 교육 줄 아래에:
```html
  릴레이 성경쓰기 기록은 모임을 나가셔도 모임의 진행으로 남지만 다른 멤버에게는 이름 없이 「함께했던 분」으로만 보이며, 계정을 지우면 모임에서 빠지고 쓴 절의 이름도 지워집니다.
```
4항 「누가 볼 수 있나」의 교육 `<li>` 아래에:
```html
  <li><b>릴레이 성경쓰기</b>에서는 <b>같은 모임 멤버</b>가 서로의 이름, 쓴 절 수, 오늘 쓰셨는지, 마지막으로 쓴 자리를 봅니다(같은 이름이 둘이면 교구·부서를 붙입니다).
      초대 링크나 코드를 받은 분은 들어가기 전에 모임 이름·책·인원만 봅니다. 모임을 만든 분은 멤버를 내보내거나 초대 코드를 새로 만들 수 있습니다.</li>
```
5항 「내가 직접 할 수 있는 것」 목록에:
```html
    <li><b>릴레이 모임 나가기</b> — 모임 화면에서 「모임 나가기」</li>
```
5항 「삭제하면 무엇이 지워지고, 무엇이 얼마나 남나」 표 — ⚠️ 지금 「남는 것」 칸은 「<b>따로 남겨 두는 것은 없습니다.</b>」인데, 릴레이는 계정을 지워도 **쓴 절이 이름 없이 진행으로 남고 · 만든 모임은 다른 멤버가 있으면 그 이름으로 남는다** — 그대로 두면 거짓이 된다. 「지워지는 것」 칸의 `교육·강좌 신청 · 출석 · 수료 기록<br>` 아래에:
```html
      릴레이 성경쓰기 모임 소속 · 쓴 절에 붙은 이름<br>
```
「남는 것」 칸의 `<b>따로 남겨 두는 것은 없습니다.</b><br>` 를 다음으로 바꾼다:
```html
      <b>따로 남겨 두는 것은 없습니다.</b> 다만 릴레이 성경쓰기에서 쓰신 절은 <b>이름 없이</b> 모임의 진행(절 수)으로 남고,
      만드신 모임은 다른 멤버가 있으면 그 모임 이름 그대로 남습니다.<br>
```
6항 어린이 목록에:
```html
  <li><b>보호자 확인을 마친 어린이</b>는 초대받은 <b>릴레이 성경쓰기</b> 모임에 들어갈 수 있고, 그 모임 멤버에게 이름이 보입니다(4항). 가족 모임처럼 아는 분들과 함께 써 주세요.</li>
```
`app.js` `renderPrivacyInfo`(grep `<li><b>교육·강좌 신청</b> — 신청한 강좌와`) 그 `<li>` 아래:
```html
            <li><b>릴레이 성경쓰기</b> — 만든 모임의 이름, 들어간 모임, 어느 절을 언제 쓰셨는지(치신 글자는 남지 않아요) · 같은 모임 멤버가 이름과 쓴 절 수를 봐요</li>
```
`renderPrivacyInfo` 의 「쓰는 곳」 목록(grep `<li>교육·강좌 신청 접수, 정원 관리`) 아래:
```html
            <li>릴레이 성경쓰기 모임의 다음 절 나누기와 진행 보여 드리기</li>
```
`renderHelp` 의 「그 밖에 남는 것」 문장(grep `<b>교육·강좌 신청</b>과 담당자가 체크한 <b>출석·수료 기록</b>(그 강좌 담당자와 총괄 관리자만 봐요)`) 바로 뒤에 ` <b>릴레이 성경쓰기</b> 모임과 쓴 절 기록(같은 모임 멤버가 이름과 쓴 절 수를 봐요 · 치신 글자는 남지 않아요),` 를 넣는다.
그다음 스킬 `copy-truth` ①(문장마다 「통신이 끊겼을 때 · 나간 뒤 · 계정을 지운 뒤 · 어린이」를 대어 본다)을 돌리고, 바꾼 문장(privacy/ 일곱 자리 · 앱 안 셋)을 친구에게 보여 확인받는다.
```bash
node --test tests/store-review.test.cjs 2>&1 | tail -3     # 세 자리 대조 — 기대값을 고쳐야 하면 고친다
```
Expected: `# fail 0`.

- [ ] **Step 3: 설명서 장 · NEW 배지**

`MANUAL` 의 「성경필사 노트 신청」 장(grep `title: "성경필사 노트 신청"`) **앞**에 새 장:
```js
  {
    icon: "✍️", title: "릴레이 성경쓰기",
    lead: "모임이 성경 한 권을 함께 이어 써요. 앱에서 본문을 보며 따라 치면 한 절씩 채워져요.",
    when: () => relayVisible(),   // 첫 화면 단추와 같은 문 — 단추가 없는데 안내만 있으면 안 된다
    art: '<div class="mn-row"><span class="mn-btn mn-btn-on">✍️ 릴레이 성경쓰기</span></div>',
    steps: [
      "첫 화면 아래 <b>「함께」</b> 묶음의 <b>릴레이 성경쓰기</b>를 누르세요.",
      "<b>모임 만들기</b>로 이름을 적고 책을 고르면 초대 코드가 생겨요. <b>카카오톡으로 보내기</b>로 가족·목장 식구를 초대하세요.",
      "초대받으셨으면 링크를 누르거나, 아이폰 앱에서는 <b>초대 코드 넣기</b>에 코드를 붙여 넣으세요.",
      "<b>이어 쓰기</b>를 누르면 아직 아무도 안 쓴 다음 세 절이 나와요. 본문을 보며 따라 치면 맞은 글자가 진해지고, 다 맞으면 다음 절로 넘어가요.",
      "띄어쓰기와 문장부호는 안 봐요. 차례는 없어요 — 누구든 들어와서 이어 쓰면 돼요.",
    ],
  },
```
`MANUAL_GROUPS` 「함께 · 말씀 묵상」 `names` 에서 `"성경필사 노트 신청"` 앞에 `"릴레이 성경쓰기"` 를 넣는다. `FEAT_SINCE` 맨 위에:
```js
  relay: "YYYY-MM-DD",        // ✍️ 릴레이 성경쓰기 — 문(relayOpen)을 "on" 으로 여는 날(Step 1 에서 친구가 정한 날). 가장 최근이라 이 단추가 NEW 를 가져간다
```
첫 화면 단추(grep `id="open-relay">✍️ 릴레이 성경쓰기`)를 `id="open-relay">✍️ 릴레이 성경쓰기${newBadge("relay")}</button>` 로.
`newestNewFeat()` 의 문 줄들(grep `if (k === "navi" && !naviVisible()) return;`) 아래에 — 안 보이는 단추가 NEW 를 가져가 다른 단추의 NEW 를 지우지 않게(k 를 먼저 — `tests/ministry-history` 의 featCtx 에 relayVisible 이 없다):
```js
    if (k === "relay" && !relayVisible()) return;         // ✍️ 릴레이 성경쓰기도 같다(FEAT_SINCE.relay 는 여는 날 적는다 · k 를 먼저)
```
`#open-relay` 누름(Task 8 ⑧ — grep `logFeature("relay", 1)`) 첫 줄에 — 눌러 본 분께는 NEW 를 거둔다(💌 카드 단추와 같은 꼴):
```js
      markFeatSeen("relay"); scRemoveBadge("open-relay");
```
```bash
node --test tests/relay-front.test.cjs tests/home-groups.test.cjs tests/ministry-history.test.cjs 2>&1 | tail -3   # ministry-history 가 newestNewFeat 를 featCtx 로 돌린다
python tools/preflight.py | tail -2
```
Expected: `# fail 0` · 「모두 통과」.

- [ ] **Step 4: 화면 배포(문은 아직 test)**

스킬 `release` — bump → preflight → 경로 지정 커밋(`privacy/index.html app.js` + bump 가 고친 파일) → 푸시 → 표식 확인(`curl ... app.js?v=$V | grep -c 'title: "릴레이 성경쓰기"'` 가 1). 커밋 메시지 예:
```
feat(릴레이 성경쓰기): 개인정보 안내 세 자리 · 설명서 장 · NEW 배지(문 여는 날 YYYY-MM-DD) · vX.XXX

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```
⚠️ 차례는 서버 → 화면 → **마지막에 문**(스킬 `gated-feature` ⑤-3). 서버는 Task 13 에 이미 올라 있다.

- [ ] **Step 5: 여는 날 — 친구 허락 → 운영 「on」**

```sql
insert into app_config(key, value) values ('relayOpen', '"on"'::jsonb)
on conflict (key) do update set value = excluded.value, updated_at = now();
```
```bash
bash tests/relay-smoke.sh prod        # 이제 시험 참여자 아닌 계정도 relayHome ok
python tools/status.py                # 문 칸 relayOpen = on
```

- [ ] **Step 6: 게시판 공지 글**

`자료/marketing/relay-2027/공지.md` 에 글을 쓰고(스킬 `copy-truth` — 선물 · 순위 · 경쟁 낱말 없이 · 「함께 채운다」 중심 · 설치 세 길(플레이 · 앱스토어 「고척교회 암송」 · gocheok.onlybible.kr) · 초대 코드 넣는 법 · 아이폰 앱은 코드로), 친구 확인 뒤 교회 어드민 「📢 공지 쓰기」로 올린다(친구 또는 친구 허락 아래 이 PC 크롬 — 전역 지침의 크롬 확인 차례). 공지 번호를 `docs/notes/relay.md` 에 적는다.

- [ ] **Step 7: 측정 질의 `supabase/relay_metrics.sql`**

```sql
-- ✍️ 릴레이 성경쓰기 측정(읽기만 · 운영은 친구 허락 뒤) — 설계 ④ 「측정」 · 연 지 4주 뒤에 본다
-- ① 멤버 2명 이상이면서 지난 7일 안에 쓴 열린 모임
with m as (select group_id, count(*) as n from relay_members where left_at is null group by group_id),
     w as (select r.group_id from relay_cells c join relay_runs r on r.id = c.run_id
           where c.written_at >= now() - interval '7 days' group by r.group_id)
select count(*) as active_groups
from relay_groups g join m on m.group_id = g.id and m.n >= 2 join w on w.group_id = g.id
where g.closed_at is null;
-- ② 주마다 쓴 절(KST 주)
select date_trunc('week', written_at at time zone 'Asia/Seoul')::date as week, count(*) as verses
from relay_cells where written_at is not null group by 1 order by 1;
-- ③ 완주한 책
select b.title, count(*) as finished from relay_runs r join relay_books b on b.book = r.book
where r.finished_at is not null group by 1 order by 2 desc;
-- ④ 열람 기록(1 열기 · 2 만들기 · 3 들어가기 · 4 쓰기 · 5 완주)
select item, count(distinct user_id) as people, sum(cnt) as times
from feature_log where feature = 'relay' group by item order by item;
```
(④ 의 칸 이름은 `supabase/feature_log.sql` 의 표 정의와 맞는지 grep 으로 확인하고 다르면 고친다.)

- [ ] **Step 8: 기록 · 커밋**

`docs/notes/relay.md` 「지나온 길」에 「YYYY-MM-DD 모두에게 열림(relayOpen on · 공지 #NN)」 · CLAUDE.md 표 줄의 「문 `relayOpen` 닫힘」 → 「**모두에게 열림** YYYY-MM-DD」 · 「다음 작업」 줄을 「4주 뒤(YYYY-MM-DD) `supabase/relay_metrics.sql` 로 판정 · 2단계 행사 시즌 설계」로 · 메모리 `relay-bible-writing.md` 갱신.
```bash
python tools/preflight.py | tail -2
git add supabase/relay_metrics.sql docs/notes/relay.md CLAUDE.md
git commit -m "docs(릴레이 성경쓰기): 모두에게 열림 기록 · 측정 질의

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git push origin main
```
(`자료/marketing/relay-2027/공지.md` 는 개인정보가 없으면 함께 커밋해도 된다 — `자료/` 는 사이트로 안 나간다.)

> **2단계(행사 시즌)** 는 이 계획 밖이다 — 4주 측정을 본 뒤 따로 설계한다(교회 어드민에 시즌 책 · 기간 화면).

---

## Self-Review (2026-12-02)

### 설계 대조 — 설계의 줄마다 맡은 Task
| 설계 | Task |
|---|---|
| ① 표 여섯 · `relay_claim` 한 곳 · 30분 · 상한 30/3/5 · 응답에 user_id 없음 · 친 글 저장 안 함 | 2 · 5 · 6 |
| ① 쓰기는 순위 · 「오늘 N회」 · 도장에 안 셈 · `feature_log relay` | 5(FEATURES) · 8 · 10 · 11(logFeature) · 15(측정) |
| ① 문 `relayOpen` 세 값 · 서버도 같은 문 | 1(relayGate) · 5(앞단) · 8(relayVisible) |
| ① 계정 합치기 | 4 |
| ① 본문 넣기 · 소제목 빼기 · 본문 SQL 커밋 금지 | 3 |
| ② 들어가는 곳 · 첫 화면 · 만들기 · 자세히 · 따라 치기 · 완주 · 초대 링크 | 8 · 10 · 11 |
| ② 조합 중 글자 안 칠하기 · 입력칸 속성 · `.test-ref-sticky` 금지 · 말씀 글꼴 · 어두운 모드 | 9 · 11 · 12 |
| ③ 안드로이드 링크 · 아이폰 코드 넣기 · 로그인 전 링크 | 8 · 10 · 14(실기기) |
| ③ 모임지기 장치 · 이어받기 · 마지막 분이 나가면 닫힘 | 2 · 6 · 10 |
| ③ 누구에게 무엇이 · 나가면 「함께했던 분」 · 계정 삭제 | 2(relay_home) · 9(rlBatonText) · 15(방침) |
| ③ 개인정보 세 자리 · 심사 중 금지 · 어린 부서 보호자 확인 | 5(guardian) · 15 |
| ④ 자동 시험 · 개발 동시성 · e2e · 화면 점검 · 실기기 | 1~12 · 7 · 12 · 14 |
| ④ 여는 차례 · 측정 | 13 · 14 · 15 |

### 설계와 다른 점 (친구에게 알릴 것)
1. **마가복음은 674칸** — 설계의 「약 678」과 다르다. 원본에 본문이 「(없음)」인 절이 넷(9:44 · 9:46 · 11:26 · 15:28)이라 칠 글자가 없어 뺐다. 6:6 은 소제목이 끼어 두 줄로 나뉜 것을 한 절로 잇는다(Task 3).
2. **완주 카드는 글 템플릿**(그림 액자는 뒤로) · 카드 안 「책의 한 구절」도 뒤로 · 카톡으로 나가는 완주 글에는 다른 멤버 이름 없이 「모임 N명」만(Task 11).
3. **첫 화면 줄 오른쪽 「62/104」는 뒤로** — 첫 화면을 그릴 때 릴레이 자료가 없다(Task 8).
4. 따라 치기 화면만 「‹ 모임」이 위에 있다 — 자판이 올라오면 아래 고정 단추가 입력칸을 가린다(Task 11).
5. 「오늘 바통」은 그날이 아니면 「어제 바통」 · 「마지막 바통(날짜)」으로 말한다 — 오늘이 아닌데 「오늘」이라 하면 거짓이다(Task 9).

### 구역 사이 이음매에서 고친 것 (초안 검증 · 리뷰 두 번)
- `relayClaim` 이 빈 결과를 곧 「완주」로 알리던 것 → 진행 중인 책이 있으면 `ok` + 빈 절(「다른 분들이 맡아 쓰고 계세요」) · 없을 때만 `finished`(Task 6).
- 쓴 분이 나갔을 때 「아직 아무도 안 썼어요」로 말하던 것 → 「함께했던 분이 3:12까지」(Task 9).
- **🧪 기간에 책 목록이 막히던 것** — `relayBooks` 가 user_id 없이 불려 시험 참여자도 `closed` → 앱이 늘 user_id 를 싣는다(이름 표 · Task 8 · 10).
- 나갔다 다시 들어온 분의 `joined_at` 을 새로(Task 2) · 모임지기 계정이 지워지면 먼저 들어온 분이 첫 화면에서 모임지기로 보이고 관리하면 이어받는다(Task 2 · 개발 점검 ⑨).
- 운영 반영 차례: 화면(문 닫힘) 푸시 → api 운영(배포 가드는 main 의 판만 올린다 · Task 13).
- 개인정보 5항 삭제 표의 「따로 남겨 두는 것은 없습니다」가 거짓이 되던 것 → 「쓰신 절은 이름 없이 진행으로 · 만드신 모임은 다른 멤버가 있으면 남는다」(Task 15).
- 늦게 온 응답이 다른 화면을 덮는 자리 · 넘치게 친 글 안내 · NEW 배지 문 줄 · 공용 프로젝트의 `bible_text` 이름 겹침 점검(Task 10 · 11 · 15 · 2 · 13).

### 계획 밖 — 정할 일
- **개역개정 허락 범위**(Task 15 관문 ①) · **심사 일정**(②) · **여는 날**(③).
- 「만든 열린 모임 3」이 넘겨받은 모임도 센다 — 그대로 둘지(지금은 그대로 · `docs/notes/relay.md` 함정에 적음).
- **2단계 행사 시즌** — 4주 측정 뒤 따로 설계(교회 어드민에 시즌 책 · 기간 화면).

### 작업 크기
계획은 구역 넷 · 하위 에이전트 넷이 썼고(Task 1~4 · 5~7 · 8~9 · 10~12 — 각자 계획 코드를 사본에서 돌려 시험 수를 맞춤), Task 13~15 와 머리는 이 세션이 썼다. 초안 검증은 Task 1~7 · 8~15 두 리뷰어(PGlite 로 SQL 함수 아홉을 실제로 돌림 · 계획 코드를 사본 저장소에 넣어 node 시험 통과), 고치기는 화면 트랙 하나 + 서버 · 운영 트랙은 이 세션. 100차례를 넘은 에이전트는 없다.
