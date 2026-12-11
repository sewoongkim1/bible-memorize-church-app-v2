# 헌금내역조회동의서 — 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 항존직 선거관리위원회의 「개인정보(헌금내역)조회 동의서」를, 명단(성명·교구·목장)에 든 성도님이 성경암송 앱에서 전화번호를 넣고 낼 수 있게 하고, 담당자가 교회 어드민에서 명단·기간·현황을 다루게 한다.

**Architecture:** 성경암송 저장소의 SQL 이 표 둘(명단 · 동의 기록)과 맞대기 함수(`oc_key`)를 만들고, 성경암송 api 가 성도님 액션 셋(`ocVisible`·`ocStatus`·`ocSubmit`)을, 교회 어드민 함수가 담당자 액션 여섯(`ocList`·`ocAdd`·`ocRemove`·`ocPaper`·`ocPeriod`·`ocWipe`)을 맡는다. 명단이 곧 문이라 명단이 비면 아무에게도 안 보인다. 앱 화면은 「교회 생활」 단추 + 지연 파일 `js/offering-consent.js` 이고 교회 생활 확인 번호를 거친다.

**Tech Stack:** Supabase Postgres(SQL 함수 · RLS) · Supabase Edge Function(Deno/TypeScript — 성경암송 `api`, 교회 어드민 `church-admin`) · Vanilla JS PWA(`app.js` · `js/*.js`) · 교회 어드민 ES 모듈 화면 · 시험 `node --test`(꾸러미 없음) · bash 스모크(curl).

**설계서:** `docs/superpowers/specs/2026-12-11-offering-consent-design.md` — 다르면 설계서가 맞다.

## Global Constraints

- 메뉴 이름은 **「헌금내역조회동의서」**, 첫 화면 단추는 **「📝 헌금내역조회동의서」**(「교회 생활」 묶음 끝).
- **명단이 곧 문이다** — 받는 기간 안(`app_config` `offeringConsent` `{open, close}` · KST · 양 끝 포함) + `users.type = '교구'` + `oc_key(이름, 교구, 목장)` 이 명단과 같을 때만 보인다. 따로 🧪 스위치를 두지 않는다. 서버에 묻지 못하면(모름) 캐시를 두고, 캐시가 없으면 숨긴다.
- 화면이 보낸 이름·소속은 쓰지 않는다 — 서버가 `user_id` 로 `users` 줄을 꺼낸다.
- **`user_id` 는 어떤 응답에도 싣지 않고, 동의 기록 표에도 두지 않는다**(그래서 `member_merge.sql` 을 고치지 않는다).
- 맞대기(이름·교구·목장 줄이기)는 **SQL `oc_key` 한 곳** — api·교회 어드민에서 따로 줄이지 않는다.
- 새 표는 그 자리에서 `enable row level security` · `revoke all … from anon, authenticated` · 정책 없음 · **`TO authenticated` 금지** · 새 함수는 `revoke all on function … from public, anon, authenticated`.
- `OC_FORM_VER = "2026-12-v1"` — 앱 `js/offering-consent.js` 와 서버 `supabase/functions/api/offering-consent.ts` 가 글자까지 같다.
- 전화번호: 숫자만 세어 10~11자리 · `01` 로 시작 · 저장은 `010-1234-5678` 꼴.
- 동의서 화면 글은 설계서 §3-3 그대로 — 종이 양식 문구 + 안내 세 줄(「동의하지 않으실 수 있습니다. 다만 동의서를 제출하지 않으시면 후보에 오르지 못할 수 있습니다.」 · 「앱으로 내신 동의 기록은 항존직 선거가 끝나면 지웁니다.」 · 「앱으로 내시면 종이 동의서는 따로 내지 않으셔도 됩니다.」) · 「사무실 비치함」 문장은 뺀다. 「본인 확인」이라는 말을 화면에 쓰지 않는다.
- 확인 번호: `ocStatus`·`ocSubmit` 은 서버 `lifeError(b)` 를 거친다 · `ocVisible` 은 안 거친다.
- **「제출 취소」는 없다**(친구 2026-12-11) — `ocCancel` 액션·단추를 만들지 않는다. 이미 앱으로 낸 분의 `ocSubmit` 은 덮어쓰지 않고 그 기록을 돌려준다. 동의를 거두거나 번호를 고치는 길은 선관위 담당자의 「빼기」.
- 동의한 분께는 「동의 확인」 화면(동의 내용 · **동의 일시 = 서버 `record.at` 의 KST 날짜·시·분** · **「동의한 곳 : 앱/종이」** · 종이는 「선거관리위원회 확인 : 날짜」만)(친구 2026-12-11).
- 교회 어드민 역할 `election`(「선거관리위원회」) — `ocWipe`(기록 모두 지우기)만 **총괄 `super`**. 역할을 받을 분의 **이름은 저장소에 적지 않는다**(공개 저장소).
- 교적 번호는 담당자 응답에 싣지 않는다 — `same`·`diff`·`none`·`''` 표시만.
- SQL 은 **개발(`ktpwthwqzgcqcrmsafdo`) 먼저** · 운영(`xnomlgydifiqiybervtf`)은 Task 11 에서만. Edge Function 은 `python tools/deploy-fn.py` 로만(`supabase functions deploy` 직접 금지).
- 두 저장소 모두 **푸시 = 운영 배포** — Task 11 전에는 푸시하지 않는다. 커밋은 `git add -- <경로>` 만(`add -A`·`add .` 금지) · 메시지 끝 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- 새 글자색을 `--navy`·`--gold`·`--green`·`--error`·`var(--white)` 로 쓰면 `.dark` 짝을 같이 둔다.
- 오류 말은 성도님 탓으로 들리지 않게, 할 수 있는 다음 걸음 하나를(설계서 §3-3).
- 일하는 법(에이전트): 큰 파일은 grep 으로 찾아 주변만 읽기 · 같은 파일 반복해 읽지 않기 · 시험·빌드 출력은 요약 줄만 · 서로 상관없는 확인은 한 명령으로 · 함께 쓰는 자원(로컬 포트 · 개발 DB · push)은 한 번에 하나만.

## 할 일 덩이

| 구역 | Task | 저장소 | 성격 |
|---|---|---|---|
| A | 1 SQL · 2 api 액션 · 3 개발 배포·스모크 | 성경암송 | DB · 서버 |
| B | 4 역할·규칙·권한 · 5 서버 액션 · 6 담당자 화면 | 교회 어드민 | 서버 · 화면 |
| C | 7 문과 단추 · 8 동의서 화면 · 9 localhost 확인 | 성경암송 | 화면 · 브라우저 시험 |
| D | 10 개인정보 안내 네 곳 · 11 운영 반영·실기기·문서 | 두 저장소 | 문구 · 운영 |

A → B(표가 있어야 한다) → C(api 가 개발에 있어야 한다) → D 차례로 한다. B 와 C 는 A 가 끝난 뒤라면 서로 기다리지 않는다(다만 개발 DB·로컬 포트는 한 번에 하나).

## 이름 표 (구역 사이에 주고받는 것 — 모든 Task 가 이 이름을 그대로 쓴다)

### DB — 성경암송 저장소 `supabase/offering_consent.sql` (구역 A · Task 1)
| 이름 | 꼴 | 뜻 |
|---|---|---|
| `public.oc_key(p_name text, p_gu text, p_mok text) returns text` | immutable · `security invoker` | NFC → 모든 공백 없앰 → 교구 끝 「교구」 뗌 → 목장 끝 「목장」 뗌 → 목장이 숫자뿐이면 앞 0 뗌(「0」 하나는 남김) → `이름|교구|목장`. 예 `oc_key('홍 길동','믿음교구','099목장') = '홍길동|믿음|99'` |
| `public.offering_consent_roster` | `id bigserial pk · name text · gu text · mok text · key text not null unique · added_at timestamptz default now()` | 명단. `key` 는 트리거 `oc_roster_set_key`(before insert or update)가 `oc_key(name,gu,mok)` 로 채운다 — 넣는 쪽은 name·gu·mok 만 준다 |
| `public.offering_consent_records` | `roster_id bigint pk references roster(id) on delete cascade · via text check in ('app','paper') · phone text default '' · form_ver text default '' · by_key text default '' · submitted_at timestamptz default now()` | 동의 기록(한 사람 한 줄). **`user_id` 칸 없음** |
| `public.oc_roster_find(p_name text, p_gu text, p_mok text) returns bigint` | security definer · `set search_path = public` | 명단 줄 id 또는 null |
| `public.oc_roster_list()` | `returns table(id bigint, name text, gu text, mok text, via text, phone text, submitted_at timestamptz, has_app boolean, phone_check text)` · security definer | 교회 어드민 현황용. `via` null = 아직. `has_app` = `users.type='교구'` 이고 `oc_key(users.name,users.gu,users.mok)=roster.key` 인 계정이 있나. `phone_check` = 입력 번호가 없으면 `''` · 교적(`church_people`: `oc_key(name, split_part(mok3,'-',1), split_part(mok3,'-',2)) = key`)을 못 찾으면 `'none'` · 찾은 분의 `phone_digits`(띄어쓰기로 이은 숫자들) 가운데 입력 번호 숫자와 같은 것이 있으면 `'same'` · 아니면 `'diff'` |
- 두 표 모두 `enable row level security` · 정책 없음 · `revoke all ... from anon, authenticated`. 함수 넷 모두 `revoke all on function ... from public, anon, authenticated` (함수는 기본이 PUBLIC 실행 허용이다).
- 받는 기간: `app_config` 키 **`offeringConsent`** = `{"open":"YYYY-MM-DD","close":"YYYY-MM-DD"}` (KST 날짜 · 양 끝 포함). `PUBLIC_CONFIG_KEYS` 에 넣지 않는다.

### 성경암송 api 액션 (구역 A · Task 2 — `supabase/functions/api/offering-consent.ts` + `index.ts` `switch` 네 줄)
| 액션 | 받는 것 | 성공 | 실패 `error` |
|---|---|---|---|
| `ocVisible` | `user_id` | `{ ok:true, show:boolean }` | `no-user` |
| `ocStatus` | `user_id`, `device` | `{ ok:true, open:true, who:{ name, so }, record:null \| { via:"app"\|"paper", at:ISO문자열, phone }, formVer }` | `no-user` · `not-listed` · `closed` · `pin-needed` · `pin-locked` |
| `ocSubmit` | `user_id`, `device`, `phone`, `agree:true`, `formVer` | `{ ok:true, record:{ via:"app", at, phone } }` — 이미 앱으로 냈으면 **덮어쓰지 않고** 그 기록 그대로 | 위 다섯 + `bad-phone` · `need-agree` · `old-form` · `paper-done` |
- `so` = 교구·목장 글: `"믿음교구 99목장"`(users.gu 「믿음」 → 「믿음교구」, users.mok 「99」 → 「99목장」 · 이미 붙어 있으면 두 번 안 붙임).
- 서버 상수 **`OC_FORM_VER = "2026-12-v1"`** (앱 `js/offering-consent.js` 의 같은 이름 상수와 글자까지 같아야 한다 — 구역 C 시험이 맞대 본다).
- 전화번호 맞춤 **`ocPhoneNorm(s: string): string | null`** — 숫자만 세어 10~11자리이고 `01` 로 시작하면 `010-1234-5678` / `011-123-4567` 꼴, 아니면 null.
- 확인 번호: `ocStatus`·`ocSubmit` 은 기존 `lifeError(b)` 가 문자열을 주면 `{ ok:false, error: 그 값 }`. `ocVisible` 은 확인 번호를 보지 않는다.
- 어떤 응답에도 `user_id` 를 싣지 않는다. `by_key` 에는 `users.identity_key` 를 넣는다.

### 교회 어드민 (구역 B · Task 4~6)
| 이름 | 뜻 |
|---|---|
| `supabase/sql/020_election_role.sql` | `admin_roles` 에 `('election','선거관리위원회','헌금내역조회동의서 명단·현황')` |
| 역할 id **`election`** | `authz.ts` `ACTION_ROLES` 의 다섯 액션 값(`ocList`·`ocAdd`·`ocRemove`·`ocPaper`·`ocPeriod`) · **`ocWipe` 만 `"super"`(총괄만 — 친구 2026-12-11)** |
| `supabase/functions/church-admin/consent-rules.ts` | 순수 규칙: `parsePaste(text: string): { rows: {name,gu,mok}[], bad: {line:number, reason:string}[] }` · `OC_MAX_ADD = 500` · `periodOk(open: string, close: string): boolean` |
| `supabase/functions/church-admin/consent-db.ts` | 액션 여섯 |
| `ocList` `{}` | (화면 상태 칸 이름 「동의한 곳」 — 앱·종이·아직) `{ ok, period:{open,close}\|null, rows:[{ id, name, gu, mok, state:"app"\|"paper"\|"none", at, phone, phoneCheck:"same"\|"diff"\|"none"\|"", hasApp }], counts:{ all, app, paper, none } }` — `oc_roster_list()` 를 부른다 |
| `ocAdd` `{ text }` | `{ ok, added, skipped, bad }` — 줄이 `OC_MAX_ADD` 를 넘으면 `too-many` |
| `ocRemove` `{ id }` | `{ ok }` |
| `ocPaper` `{ id, on:boolean }` | `{ ok }` · 앱으로 낸 줄이면 `app-done` |
| `ocPeriod` `{ open, close }` | `{ ok }` · 날짜가 틀리면 `bad-period` · 저장 직전 `app_config` 를 다시 읽고 `offeringConsent` 키만 |
| `ocWipe` `{ confirm:"지움" }` | `{ ok, removed }` — 명단 전부(기록은 cascade) + `app_config` `offeringConsent` 지움 · confirm 이 「지움」이 아니면 `need-confirm` · **총괄(super)만** — 화면도 총괄일 때만 「기록 모두 지우기」 단추를 보인다 |
| 화면 `js/menus/election/consent.js` | 묶음 「선거」 · 메뉴 「📝 헌금내역조회동의서」 · `registry.js` 한 줄(`role: "election"`) · `MENU_ICON` 한 줄 |

### 성도님 앱 화면 (구역 C · Task 7~9)
| 이름 | 뜻 |
|---|---|
| `js/api.js` | `ocVisible(user_id)` · `ocStatus(user_id)` · `ocSubmit(user_id, phone, formVer)`(**`ocCancel` 없음** — 친구 2026-12-11) — 확인 번호 기기값(device)은 다른 교회 생활 액션이 보내는 방식 그대로 |
| `app.js` | `OC_SHOW_KEY = "oc-show-"`(localStorage `oc-show-<user_id>` = "1"/"0") · `ocVisibleCached()` · `refreshOcVisible()`(값이 바뀌면 첫 화면 다시 그림) · 단추 id **`open-offering-consent`** · 이름 「📝 헌금내역조회동의서」 · `HA_GROUPS` 「교회 생활」 끝 · `HA_ROW_ICON` · `LAZY_JS.offeringConsent = { src: "js/offering-consent.js", fn: "openOfferingConsent" }` · 누르면 `lifeEnter(() => withLazyJs("offeringConsent", …))` |
| `js/offering-consent.js` | **낸 뒤·다시 들어올 때 = 「동의 확인」 화면**(설계서 §3-3 — 동의서 제목·사용목적·조회 범위·성명·소속·전화번호·**동의 일시 = `record.at` 의 KST 「2026년 12월 11일(금) 오후 3시 25분」**·**「동의한 곳 : 앱」/「동의한 곳 : 종이」** · **「제출 취소」 없음**(대신 「동의를 거두시거나 전화번호를 고치시려면 선거관리위원회에 말씀해 주세요.」 한 줄) · 종이는 전화번호·시각 없이 「선거관리위원회 확인 : 날짜」) · 화면 글은 설계서 §3-3 그대로 — **안내 세 줄**(「동의하지 않으실 수 있습니다…」 · 「…선거가 끝나면 지웁니다」 · 「앱으로 내시면 종이 동의서는 따로 내지 않으셔도 됩니다」) · `OC_FORM_VER = "2026-12-v1"` · `openOfferingConsent()` · 순수: `ocPhoneOk(s): boolean` · `ocDateText(d: Date): string`(KST `2026년 12월 11일`) |

### 일하는 곳
- 성경암송: worktree `C:/Projects/v2-wt/consent` · 가지 `offering-consent`(origin/main 에서). 공유 체크아웃 `c:\Projects\bible-memorize-church-app-v2` 에서 고치지 않는다.
- 교회 어드민: worktree `C:/Projects/church-admin/.worktrees/consent` · 가지 `offering-consent`.
- 개발 DB `ktpwthwqzgcqcrmsafdo` 먼저 · 운영 `xnomlgydifiqiybervtf` 는 Task 11 에서만.
- ⚠️ **예시·시험·자리 표시 글에 실제 교인 이름을 쓰지 않는다**(두 저장소 모두 공개) — `홍길동`·`믿음교구 99목장`(개발 시험 회원 「화면점검」도 믿음-99)처럼 꾸민 값만.

---

### Task 1: SQL — 표 둘 · 함수 넷 · 개발 DB 적용

**Files:**
- Commit(가져오기만 — Step 2): `docs/superpowers/specs/2026-12-11-offering-consent-design.md` · `docs/superpowers/plans/2026-12-11-offering-consent.md` (공유 체크아웃의 `main` 에만 있다 — 푸시 전)
- Create: `supabase/offering_consent.sql`
- Create: `tests/oc-sql.test.cjs`
- Modify: `tools/preflight.py` (`PURE_TESTS += ["tests/relay-sql.test.cjs"]` 줄 — `grep -n "relay-sql.test" tools/preflight.py` 로 찾는다, 180 줄 근처 — 아래에 두 줄 더한다)
- Test: `tests/oc-sql.test.cjs` (SQL 을 글자로 본다 — DB 없이 · 꾸러미 없이) · 개발 DB 확인 질의(SQL 파일 맨 끝)

**Interfaces:**
- Consumes: 없음. (`public.users` 의 `name, gu, mok, type` · 교회 어드민 SQL `003_church_people.sql` 의 `public.church_people` — `name`, `mok3`(「믿음-99목장」 꼴), `phone_digits` — 을 읽는다. `church_people` 가 개발 DB 에 있어야 `oc_roster_list()` 가 돈다.)
- Produces (이름 표 그대로): `public.oc_key(text,text,text) returns text` · `public.oc_roster_set_key()` 트리거 함수 · `public.oc_roster_find(text,text,text) returns bigint` · `public.oc_roster_list()` · 표 `public.offering_consent_roster` · `public.offering_consent_records`.

- [ ] **Step 1: 일하는 곳(worktree)을 만든다**

```bash
git -C c:/Projects/bible-memorize-church-app-v2 fetch origin
git -C c:/Projects/bible-memorize-church-app-v2 worktree add C:/Projects/v2-wt/consent -b offering-consent origin/main
cd C:/Projects/v2-wt/consent && git config core.hooksPath .githooks
git status -sb
```

기대: `## offering-consent...origin/main` 한 줄만(깨끗). 이미 `C:/Projects/v2-wt/consent` 가 있으면 `git worktree list` 로 가지가 `offering-consent` 인지 보고 그대로 쓴다. **이 계획의 모든 명령은 `C:/Projects/v2-wt/consent` 에서 돈다**(공유 체크아웃은 고치지 않는다).

- [ ] **Step 2: 설계서 · 계획서를 가지로 가져와 먼저 커밋한다**

두 문서는 공유 체크아웃의 `main` 에만 있다(푸시 전) — `origin/main` 에서 만든 이 가지에는 없다. worktree 는 같은 저장소의 가지 · 참조를 같이 쓰므로 `main` 에서 **두 파일만** 꺼내 온다(가지를 바꾸지 않는다 · 공유 체크아웃의 파일은 건드리지 않는다).

```bash
cd C:/Projects/v2-wt/consent
git -C C:/Projects/v2-wt/consent checkout main -- docs/superpowers/specs/2026-12-11-offering-consent-design.md docs/superpowers/plans/2026-12-11-offering-consent.md
git add -- docs/superpowers/specs/2026-12-11-offering-consent-design.md docs/superpowers/plans/2026-12-11-offering-consent.md
git diff --cached --stat
git commit -m "docs: 헌금내역조회동의서 설계·계획

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD | tail -4
```

기대: `--stat` 에 두 파일만(`2 files changed`) · 커밋 하나. `error: pathspec 'docs/superpowers/plans/2026-12-11-offering-consent.md' did not match any file(s) known to git` 가 나오면 계획서가 아직 `main` 에 커밋되지 않은 것이다 — 이때 git 은 **두 파일 모두** 가져오지 않는다. 공유 체크아웃에서 남의 파일을 담아 커밋하지 말고, 멈추고 계획을 맡긴 쪽(친구)에 알린다. 다시 하는 경우(이미 이 커밋이 가지에 있음)에는 `nothing to commit` — 정상.

- [ ] **Step 3: 실패하는 시험을 쓴다 — `tests/oc-sql.test.cjs`**

```js
// 📝 헌금내역조회동의서 SQL 꼴(2026-12-11) — supabase/offering_consent.sql 을 글자로 본다(DB 없이 · 꾸러미 없이)
//
//   node --test tests/oc-sql.test.cjs
//
// 무엇을 지키나
//   ① 표 둘 — 만들 때 RLS 를 켜고 public · anon · authenticated 를 revoke · 정책 없음 · TO authenticated / TO anon 없음 · 서비스 키에만 grant
//   ② 동의 기록 표에 user_id 칸이 없다(계정 합치기 표 member_merge.sql 에 넣을 일이 없게) · roster 지우면 기록이 따라 지워진다(cascade)
//   ③ 함수 넷 — 모두 있고 · search_path = public · execute revoke(public · anon · authenticated) · service_role 에만 grant
//   ④ oc_key 는 immutable · NFC · 모든 공백 · 「교구」 「목장」 떼기 · 앞 0 떼기 · 「0」 하나는 남김
//   ⑤ 열쇠는 트리거가 채운다(key 칸이 unique · 넣는 쪽은 name · gu · mok 만)
//   ⑥ oc_roster_list 가 plpgsql 이고 #variable_conflict use_column · 사용자 번호를 내보내지 않는다 · 교적 대조는 same / diff / none
//   ⑦ 맨 끝 확인 질의가 있다(all_ok · n)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');

const root = path.resolve(__dirname, '..');
const RAW = fs.readFileSync(path.join(root, 'supabase', 'offering_consent.sql'), 'utf8').replace(/\r\n/g, '\n');
const SQL = RAW.split('\n').map((l) => l.replace(/--.*$/, '')).join('\n');   // 주석을 뗀다(주석 속 낱말을 세지 않게)

const TABLES = ['offering_consent_roster', 'offering_consent_records'];
const FNS = {
  oc_key: 'text, text, text',
  oc_roster_set_key: '',
  oc_roster_find: 'text, text, text',
  oc_roster_list: '',
};
const fnText = (f) => {
  const a = SQL.indexOf('create or replace function public.' + f + '(');
  assert.ok(a >= 0, f + ' 를 못 찾았다');
  const b = SQL.indexOf('$$;', SQL.indexOf('$$', a) + 2);
  assert.ok(b > a, f + ' 의 끝($$;)을 못 찾았다');
  return SQL.slice(a, b);
};
const tableText = (t) => {
  const a = SQL.indexOf('create table if not exists public.' + t + ' (');
  assert.ok(a >= 0, t + ' 를 만들지 않는다');
  return SQL.slice(a, SQL.indexOf(');', a));
};

test('① 표 둘 — RLS · revoke · 정책 없음 · 공개 역할에 열지 않음', () => {
  for (const t of TABLES) {
    tableText(t);
    assert.match(SQL, new RegExp('alter table public\\.' + t + ' enable row level security;'), t + ' RLS');
    assert.match(SQL, new RegExp('revoke all on public\\.' + t + ' from public, anon, authenticated;'), t + ' revoke');
    assert.match(SQL, new RegExp('grant all on public\\.' + t + ' to service_role;'), t + ' service_role grant');
  }
  assert.match(SQL, /revoke all on sequence public\.offering_consent_roster_id_seq from public, anon, authenticated;/, 'id 시퀀스 revoke');
  assert.doesNotMatch(SQL, /create policy/i, '정책을 만들지 않는다 — 두 서버(api · church-admin)가 서비스 키로 읽고 쓴다');
  assert.doesNotMatch(SQL, /\bto\s+(authenticated|anon|public)\b/i, '공개 역할에 아무것도 열지 않는다');
});

test('② 동의 기록 — user_id 칸 없음 · cascade · via 두 값', () => {
  const roster = tableText('offering_consent_roster'), rec = tableText('offering_consent_records');
  assert.doesNotMatch(roster + rec, /user_id/, '두 표 어디에도 user_id 칸을 두지 않는다');
  assert.match(rec, /roster_id\s+bigint primary key references public\.offering_consent_roster\(id\) on delete cascade/);
  assert.match(rec, /via\s+text not null check \(via in \('app', 'paper'\)\)/);
  assert.match(rec, /phone\s+text not null default ''/);
  assert.match(rec, /form_ver\s+text not null default ''/);
  assert.match(rec, /by_key\s+text not null default ''/);
  assert.match(rec, /submitted_at\s+timestamptz not null default now\(\)/);
  assert.match(roster, /key\s+text not null unique/);
  assert.match(roster, /id\s+bigserial primary key/);
});

test('③ 함수 넷 — search_path · revoke · service_role 에만', () => {
  for (const [f, args] of Object.entries(FNS)) {
    const t = fnText(f);
    assert.match(t, /set search_path = public/, f + ' search_path');
    const sig = 'public.' + f + '(' + args + ')';
    assert.ok(SQL.includes('revoke all on function ' + sig + ' from public, anon, authenticated;'), f + ' revoke');
    assert.ok(SQL.includes('grant execute on function ' + sig + ' to service_role;'), f + ' service_role grant');
  }
  for (const f of ['oc_roster_find', 'oc_roster_list']) assert.match(fnText(f), /security definer/, f + ' 는 security definer');
  assert.doesNotMatch(fnText('oc_key'), /security definer/, 'oc_key 는 invoker');
});

test('④ oc_key — immutable · NFC · 공백 · 교구 · 목장 · 앞 0', () => {
  const t = fnText('oc_key');
  assert.match(t, /\bimmutable\b/);
  assert.match(t, /normalize\(coalesce\(p_name, ''\), NFC\)/, 'NFC 로 모은다');
  assert.match(t, /regexp_replace\([^;]*'\[\\s\\u00a0\\u3000\]'[^;]*'g'\)/, '모든 공백(NBSP · 전각 포함)을 없앤다');
  assert.match(t, /'교구\$'/, '교구 끝 「교구」 뗌');
  assert.match(t, /'목장\$'/, '목장 끝 「목장」 뗌');
  assert.match(t, /'\^\[0-9\]\+\$'/, '숫자뿐인 목장만 앞 0 을 뗀다');
  assert.match(t, /ltrim\(m, '0'\)/);
  assert.match(t, /m := '0'/, '0 하나는 남긴다');
  assert.match(t, /n \|\| '\|' \|\| g \|\| '\|' \|\| m/, '이름|교구|목장 꼴');
});

test('⑤ 열쇠는 트리거가 채운다', () => {
  assert.match(fnText('oc_roster_set_key'), /new\.key := public\.oc_key\(new\.name, new\.gu, new\.mok\);/);
  assert.match(SQL, /drop trigger if exists oc_roster_set_key on public\.offering_consent_roster;/);
  assert.match(SQL, /create trigger oc_roster_set_key before insert or update of name, gu, mok on public\.offering_consent_roster\s+for each row execute function public\.oc_roster_set_key\(\);/);
});

test('⑥ oc_roster_list — 변수 충돌 · 사용자 번호 없음 · 교적 대조 세 값', () => {
  const t = fnText('oc_roster_list'), body = t.slice(t.indexOf('$$') + 2);
  assert.match(t, /language plpgsql/);
  assert.match(body, /#variable_conflict use_column/, '돌려주는 칸 이름(id · name · phone …)이 변수로 겹쳐 모호해지지 않게');
  assert.doesNotMatch(t, /returns table\([^)]*user_id/, '돌려주는 칸에 user_id 가 없다');
  assert.match(t, /returns table\(id bigint, name text, gu text, mok text, via text, phone text, submitted_at timestamptz, has_app boolean, phone_check text\)/);
  for (const v of ["'same'", "'diff'", "'none'"]) assert.ok(body.includes(v), v + ' 값');
  assert.match(body, /split_part\(p\.mok3, '-', 1\)/);
  assert.match(body, /split_part\(p\.mok3, '-', 2\)/);
  assert.match(body, /p\.phone_digits as digits/);
  assert.match(body, /string_to_array\(cp\.digits, ' '\)/);
  assert.match(body, /u\.type = '교구'/, '앱 계정은 교구 계정만 센다');
});

test('⑦ 맨 끝 확인 질의 — all_ok 와 n', () => {
  const tail = SQL.slice(SQL.lastIndexOf('select bool_and(ok) as all_ok'));
  assert.match(tail, /count\(\*\) as n/);
  assert.match(tail, /oc_key\('홍 길동', '믿음교구', '099목장'\) = '홍길동\|믿음\|99'/, '설계서 사례(꾸민 값)');
  assert.match(tail, /normalize\('홍길동', NFD\)/, 'NFD 이름');
  assert.match(tail, /'0목장'/, '「0목장」');
  assert.match(tail, /relrowsecurity/, 'RLS 켜짐 확인');
  assert.match(tail, /has_table_privilege\('anon'/, '공개 키 권한 없음 확인');
});
```

- [ ] **Step 4: 돌려서 실패를 본다**

```bash
node --test tests/oc-sql.test.cjs
```

기대: `ENOENT: no such file or directory, open '…supabase/offering_consent.sql'` 로 파일이 통째로 실패 — `# tests 1` · `# pass 0` · `# fail 1`.

- [ ] **Step 5: SQL 을 쓴다 — `supabase/offering_consent.sql`**

```sql
-- 📝 헌금내역조회동의서(2026-12-11) — 표 둘 · 함수 넷
--   설계 docs/superpowers/specs/2026-12-11-offering-consent-design.md
--
-- ■ 무엇
--   항존직 선거관리위원회가 종이로 받던 「개인정보(헌금내역)조회 동의서」를 앱으로도 받는다.
--   명단(성명 · 교구 · 목장)에 든 분만 앱에 메뉴가 뜬다 — 명단이 곧 문이다. 명단 · 기간은 교회 어드민에서 담당자가 다룬다.
--   두 서버(성경암송 api · 교회 어드민 church-admin)가 서비스 키로 읽고 쓴다. 앱(공개 키)은 이 표를 직접 못 읽는다.
--   맞대기(oc_key)는 **여기 한 곳**에서만 줄인다 — 두 저장소가 각자 줄이면 갈라진다.
--
-- ■ 받는 기간은 app_config 키 offeringConsent = {"open":"YYYY-MM-DD","close":"YYYY-MM-DD"} (KST · 양 끝 포함) — PUBLIC_CONFIG_KEYS 에 넣지 않는다(서버가 ocVisible 로 판정).
--
-- ■ 실행 순서(개발 먼저 → 운영) — 여러 번 돌려도 안전하다(if not exists · create or replace · drop trigger if exists)
--   1) 이 파일(개발) → python tools/sql-applied.py record supabase/offering_consent.sql --dev
--   2) 운영은 api 액션을 올리기 **전에**(새 표에 새 액션만 얹으므로 표가 먼저 — 스킬 sql-migrate ⑦)
--   ⚠️ oc_roster_list() 는 교회 어드민 SQL 003_church_people.sql 의 church_people 을 읽는다 — 그 표가 같은 DB 에 먼저 있어야 한다.
--
-- ■ 지킬 것
--   · 표마다 RLS + public · anon · authenticated revoke · **TO authenticated 금지**(운영 카카오 로그인 — authenticated = 누구나) · 정책 없음.
--   · 함수는 execute 를 public · anon · authenticated 에서 거두고 service_role 에만 준다(함수는 기본이 PUBLIC 실행 허용이다).
--   · 동의 기록에 user_id 를 두지 않는다(member_merge.sql 에 넣을 일이 없게) — 누가 냈나는 by_key(users.identity_key)로만.
--   · 선거가 끝나면 교회 어드민 「기록 모두 지우기」(ocWipe)가 명단을 지운다 — 기록은 cascade 로 함께 지워진다.
--
-- ■ 되돌리는 법(개발 · 아무도 안 쓸 때만): 표 먼저 — drop table offering_consent_records, offering_consent_roster(트리거도 함께 지워진다) →
--   drop function oc_roster_list(), oc_roster_find(text,text,text), oc_roster_set_key(), oc_key(text,text,text) → delete from app_config where key = 'offeringConsent'
--   (함수를 먼저 지우면 트리거가 oc_roster_set_key 에 기대고 있어 2BP01 로 멈춘다)
begin;
set local lock_timeout = '5s';

-- ── 열쇠 함수 — 명단과 계정을 같은 법으로 줄인다 ───────────────────────────────
--   NFC → 모든 공백(NBSP · 전각 포함) 없앰 → 교구 끝 「교구」 뗌 → 목장 끝 「목장」 뗌 → 목장이 숫자뿐이면 앞 0 뗌(「0」 하나는 남김)
--   예) oc_key('홍 길동', '믿음교구', '099목장') = '홍길동|믿음|99'
create or replace function public.oc_key(p_name text, p_gu text, p_mok text) returns text
language plpgsql immutable
set search_path = public
as $$
declare
  n text; g text; m text;
begin
  n := regexp_replace(normalize(coalesce(p_name, ''), NFC), '[\s\u00a0\u3000]', '', 'g');
  g := regexp_replace(normalize(coalesce(p_gu, ''), NFC), '[\s\u00a0\u3000]', '', 'g');
  m := regexp_replace(normalize(coalesce(p_mok, ''), NFC), '[\s\u00a0\u3000]', '', 'g');
  g := regexp_replace(g, '교구$', '');
  m := regexp_replace(m, '목장$', '');
  if m ~ '^[0-9]+$' then
    m := ltrim(m, '0');
    if m = '' then m := '0'; end if;
  end if;
  return n || '|' || g || '|' || m;
end
$$;

-- ── 표 ───────────────────────────────────────────────────────────────────────
-- 명단 — 선관위 담당자가 올린다. key 는 아래 트리거가 채운다(넣는 쪽은 name · gu · mok 만 준다)
create table if not exists public.offering_consent_roster (
  id         bigserial primary key,
  name       text not null,
  gu         text not null,
  mok        text not null,
  key        text not null unique,          -- oc_key(name, gu, mok) — 같은 열쇠가 두 줄이면 올리기에서 막힌다
  added_at   timestamptz not null default now()
);
alter table public.offering_consent_roster enable row level security;
revoke all on public.offering_consent_roster from public, anon, authenticated;
grant all on public.offering_consent_roster to service_role;
revoke all on sequence public.offering_consent_roster_id_seq from public, anon, authenticated;
grant all on sequence public.offering_consent_roster_id_seq to service_role;

-- 동의 기록 — 한 사람 한 줄. user_id 칸 없음
create table if not exists public.offering_consent_records (
  roster_id    bigint primary key references public.offering_consent_roster(id) on delete cascade,
  via          text not null check (via in ('app', 'paper')),
  phone        text not null default '',     -- 앱: 입력한 번호(010-…) · 종이: 비움
  form_ver     text not null default '',     -- 앱: 동의한 문구 판 · 종이: 'paper'
  by_key       text not null default '',     -- 앱: 낸 계정의 identity_key(user_id 대신) · 종이: 표시한 담당자
  submitted_at timestamptz not null default now()
);
alter table public.offering_consent_records enable row level security;
revoke all on public.offering_consent_records from public, anon, authenticated;
grant all on public.offering_consent_records to service_role;

-- ── 열쇠 채우기 트리거 ─────────────────────────────────────────────────────────
create or replace function public.oc_roster_set_key() returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.key := public.oc_key(new.name, new.gu, new.mok);
  return new;
end
$$;
drop trigger if exists oc_roster_set_key on public.offering_consent_roster;
create trigger oc_roster_set_key before insert or update of name, gu, mok on public.offering_consent_roster
  for each row execute function public.oc_roster_set_key();

-- ── 명단 줄 찾기 — 앱 api 가 users 줄의 이름 · 교구 · 목장으로 부른다 ──────────────────
create or replace function public.oc_roster_find(p_name text, p_gu text, p_mok text) returns bigint
language sql stable security definer
set search_path = public
as $$
  select r.id from public.offering_consent_roster r where r.key = public.oc_key(p_name, p_gu, p_mok) limit 1;
$$;

-- ── 현황 목록 — 교회 어드민용. 사용자 번호는 내보내지 않는다 ───────────────────────────
--   has_app    : users.type='교구' 이고 oc_key(users.name, gu, mok) 가 명단 열쇠와 같은 계정이 있나
--   phone_check: 입력 번호가 없으면 '' · 교적(church_people)을 못 찾으면 'none' · 교적 번호들(phone_digits — 띄어쓰기로 이은 숫자들)에 같은 번호가 있으면 'same' · 아니면 'diff'
--   ⚠️ 사람 수만큼 oc_key 를 다시 부르지 않게 열쇠 모음(ukeys · cp)을 먼저 만들어 합친다.
create or replace function public.oc_roster_list()
returns table(id bigint, name text, gu text, mok text, via text, phone text, submitted_at timestamptz, has_app boolean, phone_check text)
language plpgsql security definer
set search_path = public
as $$
#variable_conflict use_column
begin
  return query
  with ukeys as (
    select distinct public.oc_key(u.name, u.gu, u.mok) as k from public.users u where u.type = '교구'
  ),
  cp as (
    select public.oc_key(p.name, split_part(p.mok3, '-', 1), split_part(p.mok3, '-', 2)) as k, p.phone_digits as digits
    from public.church_people p
  )
  select r.id, r.name, r.gu, r.mok, c.via, coalesce(c.phone, ''), c.submitted_at,
    exists (select 1 from ukeys where ukeys.k = r.key),
    case
      when coalesce(c.phone, '') = '' then ''
      when not exists (select 1 from cp where cp.k = r.key) then 'none'
      when exists (
        select 1 from cp
        where cp.k = r.key
          and regexp_replace(c.phone, '[^0-9]', '', 'g') = any (string_to_array(cp.digits, ' '))
      ) then 'same'
      else 'diff'
    end
  from public.offering_consent_roster r
  left join public.offering_consent_records c on c.roster_id = r.id
  order by r.id;
end
$$;

-- ── 함수 실행 권한 — 서비스 키에만 ──────────────────────────────────────────────────
revoke all on function public.oc_key(text, text, text) from public, anon, authenticated;
grant execute on function public.oc_key(text, text, text) to service_role;
revoke all on function public.oc_roster_set_key() from public, anon, authenticated;
grant execute on function public.oc_roster_set_key() to service_role;
revoke all on function public.oc_roster_find(text, text, text) from public, anon, authenticated;
grant execute on function public.oc_roster_find(text, text, text) to service_role;
revoke all on function public.oc_roster_list() from public, anon, authenticated;
grant execute on function public.oc_roster_list() to service_role;

commit;

-- ── 확인 질의(맨 끝 select 하나만 보인다) — 기대: all_ok = true · n = 14 ─────────────────
select bool_and(ok) as all_ok, count(*) as n from (
  select public.oc_key('홍 길동', '믿음교구', '099목장') = '홍길동|믿음|99' as ok          -- 설계서 사례(꾸민 값)
  union all select public.oc_key('홍길동', '믿음', '99') = '홍길동|믿음|99'
  union all select public.oc_key('홍길동', '믿음교구', '099') = '홍길동|믿음|99'
  union all select public.oc_key(normalize('홍길동', NFD), '믿음', '99') = '홍길동|믿음|99'   -- NFD(맥에서 온 자모 분리) 이름
  union all select public.oc_key('가', '믿음', '0목장') = '가|믿음|0'                         -- 「0목장」
  union all select public.oc_key('가', '믿음', '000') = '가|믿음|0'
  union all select public.oc_key('가', '믿음', '새가족목장') = '가|믿음|새가족'               -- 숫자가 아닌 목장은 0 을 안 뗀다
  union all select public.oc_key('가', E'믿음\u00a0교구', '9 9목장') = '가|믿음|99'           -- NBSP · 가운데 공백
  union all select relrowsecurity from pg_class where oid = 'public.offering_consent_roster'::regclass
  union all select relrowsecurity from pg_class where oid = 'public.offering_consent_records'::regclass
  union all select not has_table_privilege('anon', 'public.offering_consent_roster', 'select')
  union all select not has_table_privilege('authenticated', 'public.offering_consent_records', 'select')
  union all select not has_function_privilege('anon', 'public.oc_roster_list()', 'execute')
  union all select not has_function_privilege('authenticated', 'public.oc_key(text,text,text)', 'execute')
) t;
```

- [ ] **Step 6: 시험이 통과하는지 본다**

```bash
node --test tests/oc-sql.test.cjs 2>&1 | tail -12
```

기대: `# tests 7` · `# pass 7` · `# fail 0`. 걸리면 시험의 정규식이 아니라 SQL 의 어느 줄이 설계(②·③)에서 벗어났는지부터 본다.

- [ ] **Step 7: 개발 DB 에 넣는다 (스킬 `sql-migrate` ⑤⑥ · `new-table` — 개발만)**

먼저 개발 link 폴더(저장소 밖)를 만들고 **개발인지** 확인한다(`users` 가 200 미만 — 2026-12-11 에 80).

```bash
SP=C:/Projects/v2-wt/_supa            # 저장소 밖(worktree 옆) — supabase/.temp 를 복사하지 말 것
mkdir -p "$SP/supa-dev" && (cd "$SP/supa-dev" && supabase init --force >/dev/null 2>&1; supabase link --project-ref ktpwthwqzgcqcrmsafdo)
supabase --workdir "$SP/supa-dev" db query --linked "select count(*) as users, to_regclass('public.church_people') as church_people from users"
```

기대: `users` 가 200 미만(개발) · `church_people` 가 `church_people`(null 이면 중단 — 교회 어드민 저장소의 `supabase/sql/003_church_people.sql` 을 개발에 먼저 넣고 다시). 이어서 SQL 을 넣고 한 번 더 돌린다(두 번째도 오류 없이).

```bash
supabase --workdir "$SP/supa-dev" db query --linked -f "C:/Projects/v2-wt/consent/supabase/offering_consent.sql"
supabase --workdir "$SP/supa-dev" db query --linked -f "C:/Projects/v2-wt/consent/supabase/offering_consent.sql"
```

기대(두 번 모두): 마지막 select 결과 `all_ok` = `true` · `n` = `14`. ⚠️ `-f` 의 **상대 경로는 `--workdir` 기준으로** 풀린다(`LegacyDbQueryReadFileError … NotFound`) — 위처럼 절대 경로로 준다. `false` 면 그 줄을 따로 뽑아(`select public.oc_key(...)`) 어느 사례인지 본다.

`oc_roster_list()` 가 빈 표에서 오류 없이 도는지 한 줄 더 본다(「0건」은 「못 읽었다」일 수 있으니 **오류가 없는지**를 본다):

```bash
supabase --workdir "$SP/supa-dev" db query --linked "select count(*) as rows from public.oc_roster_list()"
```

기대: `rows` = `0` (오류 `relation "church_people" does not exist` 가 나오면 위 `church_people` 문제).

- [ ] **Step 8: 공개 키로 행·함수가 안 오는지 확인하고 적용 기록을 남긴다**

```bash
DEV=https://ktpwthwqzgcqcrmsafdo.supabase.co
KEY=sb_publishable_eJKP6u95IU9_DBXTvnvYBA_-yGCf-0Y
curl -s "$DEV/rest/v1/offering_consent_roster?select=*&limit=1" -H "apikey: $KEY" -H "Authorization: Bearer $KEY"; echo
curl -s "$DEV/rest/v1/offering_consent_records?select=*&limit=1" -H "apikey: $KEY" -H "Authorization: Bearer $KEY"; echo
curl -s -X POST "$DEV/rest/v1/rpc/oc_roster_list" -H "apikey: $KEY" -H "Authorization: Bearer $KEY" -H "Content-Type: application/json" -d '{}'; echo
python tools/sql-applied.py record supabase/offering_consent.sql --dev
```

기대: 앞 세 줄 모두 `permission denied`(코드 `42501`) 또는 `[]` — **행이 한 줄도 오면 안 된다.** 마지막 줄은 기록 한 줄(도구가 없으면 건너뛰고 보고에 「기록 못 함」).

- [ ] **Step 9: preflight 에 SQL 시험을 등록하고 커밋**

`tools/preflight.py` 의 `PURE_TESTS += ["tests/relay-sql.test.cjs"]` 바로 아래에 더한다(`oc-api.test.cjs` 는 Task 2 가 만든다 — 아래 줄을 지금 같이 넣으면 파일이 없어 preflight 가 실패하므로 **여기서는 SQL 시험만** 더한다).

```python
# 📝 헌금내역조회동의서 SQL(2026-12-11) — 표 둘 RLS·revoke · user_id 칸 없음 · 함수 넷 revoke · oc_key 규칙 · 열쇠 트리거 · 현황 목록
PURE_TESTS += ["tests/oc-sql.test.cjs"]
```

```bash
python tools/preflight.py 2>&1 | tail -5
git add -- supabase/offering_consent.sql tests/oc-sql.test.cjs tools/preflight.py
git diff --cached --stat
git commit -m "feat(헌금내역조회동의서): SQL — 명단·동의 기록 표 둘 · oc_key 열쇠 함수 · 현황 목록 함수(개발 적용)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD | tail -5
```

기대: preflight 끝줄 `모두 통과 — 배포해도 된다.` · `--stat` 에 세 파일만(`3 files changed`).

---

### Task 2: api 액션 셋 — `ocVisible` · `ocStatus` · `ocSubmit`

**Files:**
- Create: `supabase/functions/api/offering-consent.ts`
- Modify: `supabase/functions/api/index.ts` — ① import 한 줄(`grep -n 'from "./relay.ts"' supabase/functions/api/index.ts` → 17 줄 근처 바로 아래) ② `switch` 네 줄 — case 셋 + return 하나, 그 위에 주석 두 줄(릴레이 `case "relayManage":` / `return json(await relayAction(...))` — 687 줄 근처 — 바로 아래) ③ `OC_DEPS`(`const RELAY_DEPS = {` — 4638 줄 근처 — 바로 아래)
- Create: `tests/oc-api.test.cjs`
- Create: `tests/oc-smoke.sh`
- Modify: `tools/preflight.py` (Task 1 에서 더한 `oc-sql.test.cjs` 줄 아래에 `tests/oc-api.test.cjs` 한 줄)
- Test: `tests/oc-api.test.cjs` · `tests/api-split.test.cjs`(들여오기가 맞물리는지 — 고치지 않고 돌리기만) · `tests/oc-smoke.sh`(Task 3 에서 돌린다)

**Interfaces:**
- Consumes: Task 1 의 `oc_roster_find(p_name, p_gu, p_mok)` · 표 `offering_consent_roster` · `offering_consent_records` · `users(id,type,gu,mok,name,identity_key)` · `app_config` 키 `offeringConsent`. index.ts 의 `storeUid(v)`(소문자 uuid 또는 `""`) · `lifeError(b)`(`string|null`) · `_shared.ts` 의 `db` · `kstDay`.
- Produces: `ocPhoneNorm(s)` · `ocOpenNow(value, todayYmd)` · `ocSoText(gu, mok)` · `OC_FORM_VER` · `OC_CONFIG_KEY` · `OC_ACTION_NAMES` · `ocAction(name, b, deps)`(파일이 export) — 그리고 응답 꼴은 이름 표의 표 그대로.
- 설계 결정: 처리 함수는 relay.ts 와 같이 **import 도 타입 표기도 역슬래시도 없는 JS 문법**으로 쓴다(시험이 파일 통째로 `node:vm` 에 올린다 · deno 가 없는 PC 의 안전망). 도우미는 `OC_DEPS` 로 받는다. 순서: `lifeError` → 계정 → 기간(`closed`) → 명단(`not-listed`) → 입력 검사(`old-form` → `need-agree` → `bad-phone`) → 넣기(`insert … on conflict (roster_id) do nothing` — supabase-js `upsert(…, { onConflict: "roster_id", ignoreDuplicates: true })` · index.ts 의 reviews · 응원 넣기와 같은 꼴 · 시각은 DB `default now()`) → 다시 읽기(종이면 `paper-done` · 앱이면 **그 기록 그대로** — 이미 낸 분은 덮어쓰지 않는다 · 두 요청이 겹쳐도 먼저 든 줄이 남는다).
- 「제출 취소」(`ocCancel`)는 없다(친구 2026-12-11) — 동의를 거두거나 번호를 고치는 길은 선관위 담당자의 「빼기」(구역 B `ocRemove` · 기록 cascade) 뒤 다시 내시기.

- [ ] **Step 1: 실패하는 시험을 쓴다 — `tests/oc-api.test.cjs`**

```js
// 📝 헌금내역조회동의서(2026-12-11 · docs/superpowers/specs/2026-12-11-offering-consent-design.md) — 서버 순수 규칙 · 처리 함수 · index.ts 이음
//
//   node --test tests/oc-api.test.cjs
//
// ⚠️ 꾸러미를 쓰지 않는다(node:test·node:assert·node:fs·node:path·node:vm 뿐) — tools/preflight.py 가 배포 앞 그물에 건다.
//
// 무엇을 지키나
//   ① ocPhoneNorm — 010-1234-5678 · 011-123-4567 꼴 · 숫자 아닌 글자 무시 · 01 로 시작 아니면 null · 9자리 · 12자리 null
//   ② ocOpenNow — 기간 양 끝 포함 · JSON 문자열도 읽음 · 없음 · 꼴이 틀림 · 닫는 날이 여는 날보다 앞이면 닫힘
//   ③ ocSoText — 「믿음」 「99」 → 「믿음교구 99목장」 · 이미 붙어 있으면 두 번 안 붙임
//   ④ 파일 꼴 — 역슬래시 없음 · import 없음 · 타입 없는 JS · OC_FORM_VER · 이름 열
//   ⑤ index.ts 이음 — 들여오기 · case 셋(한 줄에 하나) · OC_DEPS · case "ocCancel" 없음
//   ⑥ 처리 함수 — 가짜 db 로: ocVisible 세 조건 · 확인 번호는 ocVisible 만 안 본다 · ocStatus · ocSubmit 오류 차례 · 다시 내도 덮어쓰지 않음 · 경쟁(먼저 든 줄이 남는다) · 종이
//   ⑦ 어떤 응답에도 user_id 도 계정 번호도 없다
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const DIR = path.resolve(__dirname, '..', 'supabase', 'functions', 'api');
const SRC = fs.readFileSync(path.join(DIR, 'offering-consent.ts'), 'utf8').replace(/\r\n/g, '\n');
const INDEX = fs.readFileSync(path.join(DIR, 'index.ts'), 'utf8').replace(/\r\n/g, '\n');
const S = SRC.indexOf('// ── 헌금내역조회동의서 — 순수 함수 (여기부터) ──');
const E = SRC.indexOf('// ── 헌금내역조회동의서 — 순수 함수 (여기까지) ──');
assert.ok(S >= 0 && E > S, 'offering-consent.ts 에서 순수 구간 표식을 못 찾았다');
const J = (x) => JSON.parse(JSON.stringify(x));   // vm 쪽 객체 → 이쪽 객체
const P = vm.runInContext(SRC.slice(S, E).replace(/^export /gm, '') + '\n;({ OC_FORM_VER, OC_CONFIG_KEY, ocPhoneNorm, ocOpenNow, ocSoText })', vm.createContext({}));
// 처리 함수까지 쓰는 시험은 파일 통째로(줄 머리 export 만 뗀다)
const F = vm.runInContext(SRC.replace(/^export /gm, '') + '\n;({ ocAction, OC_ACTION_NAMES })', vm.createContext({}));

test('① ocPhoneNorm', () => {
  assert.equal(P.ocPhoneNorm('01012345678'), '010-1234-5678');
  assert.equal(P.ocPhoneNorm('010-1234-5678'), '010-1234-5678');
  assert.equal(P.ocPhoneNorm(' 010 1234 5678 '), '010-1234-5678');
  assert.equal(P.ocPhoneNorm('0111234567'), '011-123-4567');
  assert.equal(P.ocPhoneNorm('010.1234.5678'), '010-1234-5678');
  assert.equal(P.ocPhoneNorm('0212345678'), null, '01 로 시작하지 않으면(지역번호) 받지 않는다');
  assert.equal(P.ocPhoneNorm('010123456'), null, '9자리');
  assert.equal(P.ocPhoneNorm('010123456789'), null, '12자리');
  assert.equal(P.ocPhoneNorm(''), null);
  assert.equal(P.ocPhoneNorm(null), null);
  assert.equal(P.ocPhoneNorm(12345), null, '문자열이 아니면 받지 않는다');
});

test('② ocOpenNow — 양 끝 포함 · 모르면 닫힘', () => {
  const v = { open: '2026-12-14', close: '2026-12-31' };
  assert.equal(P.ocOpenNow(v, '2026-12-13'), false);
  assert.equal(P.ocOpenNow(v, '2026-12-14'), true, '여는 날 포함');
  assert.equal(P.ocOpenNow(v, '2026-12-20'), true);
  assert.equal(P.ocOpenNow(v, '2026-12-31'), true, '닫는 날 포함');
  assert.equal(P.ocOpenNow(v, '2027-01-01'), false);
  assert.equal(P.ocOpenNow(JSON.stringify(v), '2026-12-20'), true, 'JSON 문자열도 읽는다');
  assert.equal(P.ocOpenNow(null, '2026-12-20'), false, '설정이 없으면 닫힘');
  assert.equal(P.ocOpenNow('', '2026-12-20'), false);
  assert.equal(P.ocOpenNow('not json', '2026-12-20'), false);
  assert.equal(P.ocOpenNow({ open: '2026-12-14' }, '2026-12-20'), false, 'close 가 없으면 닫힘');
  assert.equal(P.ocOpenNow({ open: '2026/12/14', close: '2026-12-31' }, '2026-12-20'), false, '날짜 꼴이 틀리면 닫힘');
  assert.equal(P.ocOpenNow({ open: '2026-12-31', close: '2026-12-14' }, '2026-12-20'), false, '닫는 날이 앞이면 닫힘');
});

test('③ ocSoText', () => {
  assert.equal(P.ocSoText('믿음', '99'), '믿음교구 99목장');
  assert.equal(P.ocSoText('믿음교구', '99목장'), '믿음교구 99목장', '이미 붙어 있으면 두 번 안 붙인다');
  assert.equal(P.ocSoText('믿음', '099'), '믿음교구 099목장', '계정 값 그대로 보여 준다');
  assert.equal(P.ocSoText('믿음', ''), '믿음교구');
  assert.equal(P.ocSoText(null, null), '');
});

test('④ 파일 꼴 — 역슬래시 없음 · import 없음 · 타입 없는 JS · 상수', () => {
  assert.equal(SRC.indexOf(String.fromCharCode(92)), -1, 'offering-consent.ts 에 역슬래시가 있다 — 글자 코드로 바꿀 것');
  assert.doesNotMatch(SRC, /^import /m, 'import 하지 않는다 — 도우미는 OC_DEPS 로');
  assert.doesNotThrow(() => new vm.Script(SRC.replace(/^export /gm, '')), '파일 전체가 타입 표기 없는 JS 로 읽혀야 한다');
  assert.equal(P.OC_FORM_VER, '2026-12-v1');
  assert.equal(P.OC_CONFIG_KEY, 'offeringConsent');
  assert.deepEqual(J(F.OC_ACTION_NAMES), ['ocVisible', 'ocStatus', 'ocSubmit']);
});

test('⑤ index.ts 이음 — import · case 셋 · OC_DEPS', () => {
  assert.match(INDEX, /^import \{ ocAction \} from "\.\/offering-consent\.ts";/m);
  const names = J(F.OC_ACTION_NAMES);
  const i0 = INDEX.indexOf('case "' + names[0] + '":');
  assert.ok(i0 > 0, 'case "ocVisible": 를 못 찾았다');
  for (const n of names) assert.match(INDEX, new RegExp('^\\s*case "' + n + '":\\s*$', 'm'), n + ' 는 한 줄에 case 하나(deploy-fn 가드가 줄 머리의 case 만 센다)');
  assert.match(INDEX.slice(i0), /return json\(await ocAction\(body\.action, body, OC_DEPS\)\);/);
  assert.match(INDEX, /const OC_DEPS = \{ db, storeUid, lifeError, kstToday: \(\) => kstDay\(new Date\(\)\.toISOString\(\)\) \};/);
  assert.doesNotMatch(INDEX, /case "ocCancel":/, 'ocCancel 은 없다 — 「제출 취소」 걷음(친구 2026-12-11)');
});

// ── 가짜 db — 처리 함수가 쓰는 만큼만 ──
//   offering_consent_records 의 upsert 는 { onConflict: 'roster_id', ignoreDuplicates: true } 이면 줄이 이미 있을 때 아무것도 안 한다(insert … on conflict do nothing).
//   submitted_at 은 DB 가 넣는다(default now()) — 가짜에서는 st.now.
//   st.race  : 넣기 바로 앞에 한 번 불린다 — 그사이 다른 요청 · 담당자 「종이로 받음」이 먼저 넣은 경우.
//   st.after : 넣은 바로 뒤에 한 번 불린다 — 그사이 명단에서 빠져 기록이 cascade 로 지워진 경우.
const UID = '11111111-1111-4111-8111-111111111111';
function mkDeps(st) {
  const run = (f) => {
    if (f.table === 'users') {
      const u = st.users[f.eq.id];
      return { data: u ? J(u) : null, error: null };
    }
    if (f.table === 'app_config') return { data: st.cfg === undefined ? null : { value: st.cfg }, error: null };
    if (f.table === 'offering_consent_records') {
      if (f.op === 'select') { const r = st.records[f.eq.roster_id]; return { data: r ? J(r) : null, error: null }; }
      if (f.op === 'upsert') {
        st.upserts.push({ row: J(f.row), opts: J(f.opts || {}) });
        if (st.race) { const g = st.race; st.race = null; g(st); }
        const has = Object.prototype.hasOwnProperty.call(st.records, f.row.roster_id);
        if (!(has && f.opts && f.opts.ignoreDuplicates === true)) st.records[f.row.roster_id] = Object.assign({ submitted_at: st.now }, J(f.row));
        if (st.after) { const g = st.after; st.after = null; g(st); }
        return { data: null, error: null };
      }
    }
    throw new Error('가짜 db 가 모르는 부름: ' + f.table + ' ' + f.op);
  };
  const from = (table) => {
    const f = { table, op: 'select', eq: {}, row: null, opts: null };
    const api = {
      select() { return api; },
      eq(c, v) { f.eq[c] = v; return api; },
      upsert(row, opts) { f.op = 'upsert'; f.row = row; f.opts = opts || null; return api; },
      maybeSingle() { return Promise.resolve(run(f)); },
      then(res, rej) { return Promise.resolve(run(f)).then(res, rej); },
    };
    return api;
  };
  const rpc = (name, args) => {
    if (name !== 'oc_roster_find') throw new Error('모르는 rpc ' + name);
    st.finds.push(J(args));
    return Promise.resolve({ data: st.find(args), error: null });
  };
  return {
    db: { from, rpc },
    storeUid: (v) => { const s = String(v == null ? '' : v).trim().toLowerCase(); return /^[0-9a-f-]{36}$/.test(s) ? s : ''; },
    lifeError: async () => st.pin || null,
    kstToday: () => st.today,
  };
}
const APP_REC = (phone, at) => ({ roster_id: 7, via: 'app', phone, form_ver: '2026-12-v1', by_key: 'k|믿음|99|김시험', submitted_at: at });
const PAPER_REC = () => ({ roster_id: 7, via: 'paper', phone: '', form_ver: 'paper', by_key: 'x', submitted_at: '2026-12-18T00:00:00.000Z' });
function mkState(over) {
  return Object.assign({
    today: '2026-12-20',
    now: '2026-12-20T06:25:00.000Z',     // DB 가 넣는 시각(submitted_at default now())
    cfg: { open: '2026-12-14', close: '2026-12-31' },
    users: { [UID]: { id: UID, type: '교구', gu: '믿음', mok: '99', name: '김시험', identity_key: 'k|믿음|99|김시험' } },
    find: () => 7,                       // 명단 줄 id
    records: {}, upserts: [], finds: [], pin: null, race: null, after: null,
  }, over || {});
}
const call = async (st, name, extra) => {
  const deps = mkDeps(st);
  return J(await F.ocAction(name, Object.assign({ action: name, user_id: UID, device: 'd' }, extra || {}), deps));
};
const GOOD = { phone: '010-1234-5678', agree: true, formVer: '2026-12-v1' };

test('⑥-1 ocVisible — 기간 · 교구 계정 · 명단 셋이 모두 맞을 때만', async () => {
  assert.deepEqual(await call(mkState(), 'ocVisible'), { ok: true, show: true });
  assert.deepEqual(await call(mkState({ cfg: { open: '2027-01-01', close: '2027-01-02' } }), 'ocVisible'), { ok: true, show: false }, '기간 밖');
  assert.deepEqual(await call(mkState({ cfg: undefined }), 'ocVisible'), { ok: true, show: false }, '기간 설정 없음');
  assert.deepEqual(await call(mkState({ find: () => null }), 'ocVisible'), { ok: true, show: false }, '명단에 없음');
  const kid = mkState(); kid.users[UID].type = '교회학교';
  assert.deepEqual(await call(kid, 'ocVisible'), { ok: true, show: false }, '교회학교 계정');
  assert.equal((await call(mkState(), 'ocVisible', { user_id: '' })).error, 'no-user');
  assert.equal((await call(mkState(), 'ocVisible', { user_id: '22222222-2222-4222-8222-222222222222' })).error, 'no-user');
  assert.deepEqual(await call(mkState({ pin: 'pin-needed' }), 'ocVisible'), { ok: true, show: true }, 'ocVisible 은 확인 번호를 안 본다(첫 화면 단추용)');
});

test('⑥-2 화면이 보낸 이름 · 소속은 안 쓴다 — 명단은 users 줄의 값으로 찾는다', async () => {
  const st = mkState();
  await call(st, 'ocVisible', { name: '남', gu: '다른', mok: '12' });
  assert.deepEqual(st.finds, [{ p_name: '김시험', p_gu: '믿음', p_mok: '99' }]);
});

test('⑥-3 ocStatus', async () => {
  const st = mkState();
  const r = await call(st, 'ocStatus');
  assert.deepEqual(r, { ok: true, open: true, who: { name: '김시험', so: '믿음교구 99목장' }, record: null, formVer: '2026-12-v1' });
  st.records[7] = APP_REC('010-1234-5678', '2026-12-19T03:04:05.000Z');
  assert.deepEqual((await call(st, 'ocStatus')).record, { via: 'app', at: '2026-12-19T03:04:05.000Z', phone: '010-1234-5678' });
  st.records[7] = PAPER_REC();
  assert.deepEqual((await call(st, 'ocStatus')).record, { via: 'paper', at: '2026-12-18T00:00:00.000Z', phone: '' });
  assert.equal((await call(mkState({ pin: 'pin-needed' }), 'ocStatus')).error, 'pin-needed');
  assert.equal((await call(mkState({ pin: 'pin-locked' }), 'ocStatus')).error, 'pin-locked');
  assert.equal((await call(mkState({ cfg: { open: '2026-12-01', close: '2026-12-02' } }), 'ocStatus')).error, 'closed');
  assert.equal((await call(mkState({ find: () => null }), 'ocStatus')).error, 'not-listed');
  const kid = mkState(); kid.users[UID].type = '교회학교';
  assert.equal((await call(kid, 'ocStatus')).error, 'not-listed');
  assert.equal((await call(mkState(), 'ocStatus', { user_id: 'x' })).error, 'no-user');
});

test('⑥-4 ocSubmit — 오류 차례 · 넣는 값 · 다시 내도 덮어쓰지 않음', async () => {
  let st = mkState();
  const r = await call(st, 'ocSubmit', Object.assign({}, GOOD, { phone: '01012345678' }));
  assert.deepEqual(r, { ok: true, record: { via: 'app', at: '2026-12-20T06:25:00.000Z', phone: '010-1234-5678' } }, '돌려주는 기록은 DB 에서 다시 읽은 것(시각은 DB 가 넣은 값)');
  assert.equal(st.upserts.length, 1);
  assert.deepEqual(st.upserts[0].opts, { onConflict: 'roster_id', ignoreDuplicates: true }, 'insert … on conflict (roster_id) do nothing');
  assert.deepEqual(Object.keys(st.upserts[0].row).sort(), ['by_key', 'form_ver', 'phone', 'roster_id', 'via'], 'submitted_at 은 DB 가 넣는다');
  assert.equal(st.upserts[0].row.roster_id, 7); assert.equal(st.upserts[0].row.by_key, 'k|믿음|99|김시험'); assert.equal(st.upserts[0].row.form_ver, '2026-12-v1');
  // 다시 내면(두 번 눌림 · 통신 재시도 · 번호가 달라도) 덮어쓰지 않고 처음 기록을 돌려준다 — 「제출 취소」가 없으므로 번호 고치기는 선관위 「빼기」 뒤 다시
  st.now = '2026-12-20T07:00:00.000Z';
  const r2 = await call(st, 'ocSubmit', Object.assign({}, GOOD, { phone: '010-9999-8888' }));
  assert.deepEqual(r2, r, '두 번째 제출에도 at · phone 이 처음 그대로');
  assert.deepEqual(st.records[7], Object.assign({ submitted_at: '2026-12-20T06:25:00.000Z' }, st.upserts[0].row), 'DB 줄도 처음 그대로(한 줄)');
  assert.equal(Object.keys(st.records).length, 1);
  // 오류 차례
  assert.equal((await call(mkState(), 'ocSubmit', Object.assign({}, GOOD, { formVer: '2026-11-v0' }))).error, 'old-form');
  assert.equal((await call(mkState(), 'ocSubmit', Object.assign({}, GOOD, { agree: false }))).error, 'need-agree');
  assert.equal((await call(mkState(), 'ocSubmit', Object.assign({}, GOOD, { agree: 'true' }))).error, 'need-agree', '문자열 "true" 는 동의가 아니다');
  assert.equal((await call(mkState(), 'ocSubmit', Object.assign({}, GOOD, { phone: '123' }))).error, 'bad-phone');
  assert.equal((await call(mkState({ pin: 'pin-needed' }), 'ocSubmit', GOOD)).error, 'pin-needed');
  assert.equal((await call(mkState({ cfg: { open: '2026-12-01', close: '2026-12-02' } }), 'ocSubmit', GOOD)).error, 'closed');
  assert.equal((await call(mkState({ find: () => null }), 'ocSubmit', GOOD)).error, 'not-listed');
  // 종이로 받음이면 앱 제출 칸이 없다 — 종이 줄은 그대로
  st = mkState(); st.records[7] = PAPER_REC();
  assert.equal((await call(st, 'ocSubmit', GOOD)).error, 'paper-done');
  assert.deepEqual(st.records[7], PAPER_REC(), '종이 줄은 덮지 않는다');
  // 거절된 요청은 아무것도 넣지 않는다
  st = mkState(); await call(st, 'ocSubmit', Object.assign({}, GOOD, { phone: '1' }));
  assert.equal(st.upserts.length, 0); assert.deepEqual(st.records, {});
});

test('⑥-5 ocSubmit 경쟁 — 넣기 바로 앞에 다른 줄이 먼저 들어와도 먼저 든 줄이 남는다', async () => {
  // 같은 분의 다른 요청(두 번 눌림 · 두 기기)이 먼저 넣었다 → 그 기록 그대로 · ok
  let st = mkState({ race: (s) => { s.records[7] = APP_REC('010-1111-2222', '2026-12-20T06:24:59.000Z'); } });
  assert.deepEqual(await call(st, 'ocSubmit', GOOD), { ok: true, record: { via: 'app', at: '2026-12-20T06:24:59.000Z', phone: '010-1111-2222' } });
  assert.equal(st.records[7].phone, '010-1111-2222', '먼저 든 줄을 덮지 않는다');
  // 담당자가 그사이 「종이로 받음」을 눌렀다 → paper-done · 종이 줄 그대로
  st = mkState({ race: (s) => { s.records[7] = PAPER_REC(); } });
  assert.equal((await call(st, 'ocSubmit', GOOD)).error, 'paper-done');
  assert.deepEqual(st.records[7], PAPER_REC());
  // 넣은 뒤 다시 읽을 때 줄이 없다(그사이 명단에서 빠져 기록도 cascade) → not-listed
  st = mkState({ after: (s) => { delete s.records[7]; } });
  assert.equal((await call(st, 'ocSubmit', GOOD)).error, 'not-listed');
});

test('⑦ 어떤 응답에도 user_id · 계정 번호 · identity_key 가 없다 · 모르는 액션', async () => {
  const st = mkState();
  const outs = [];
  outs.push(await call(st, 'ocVisible'), await call(st, 'ocStatus'), await call(st, 'ocSubmit', GOOD), await call(st, 'ocStatus'),
    await call(st, 'ocSubmit', GOOD), await call(mkState({ find: () => null }), 'ocStatus'));
  for (const o of outs) {
    const s = JSON.stringify(o);
    assert.ok(!s.includes('user_id') && !s.includes(UID) && !s.includes('identity_key') && !s.includes('k|믿음'), '응답에 계정 표지가 있다: ' + s);
  }
  assert.deepEqual(await call(st, 'ocNope'), { ok: false, error: 'bad-op' });
  assert.deepEqual(await call(st, 'ocCancel'), { ok: false, error: 'bad-op' }, 'ocCancel 은 없다 — 「제출 취소」 걷음(친구 2026-12-11)');
});
```

- [ ] **Step 2: 돌려서 실패를 본다**

```bash
node --test tests/oc-api.test.cjs 2>&1 | tail -8
```

기대: `ENOENT: no such file or directory, open '…offering-consent.ts'` 로 파일이 통째로 실패 — `# tests 1` · `# pass 0` · `# fail 1`.

- [ ] **Step 3: 처리 파일을 쓴다 — `supabase/functions/api/offering-consent.ts`**

```ts
// ============================================================
// 📝 헌금내역조회동의서(2026-12-11) — api 의 한 영역
//   설계 docs/superpowers/specs/2026-12-11-offering-consent-design.md · SQL supabase/offering_consent.sql
//   액션 셋(ocVisible · ocStatus · ocSubmit)은 index.ts 의 switch 가 ocAction 으로 넘긴다. 「제출 취소」(ocCancel)는 없다(친구 2026-12-11).
//   명단(성명·교구·목장)에 든 교구 계정에게만 메뉴가 뜬다 — 명단이 곧 문이다. 받는 기간은 app_config 키 offeringConsent.
//   맞대기(oc_key)는 SQL 한 곳에서만 줄인다 — 여기서는 users 줄의 name · gu · mok 를 oc_roster_find 에 그대로 넘긴다.
//   ⚠️ 파일 전체를 타입 표기 없는 JS 문법으로 쓴다 — tests/oc-api.test.cjs 가 파일을 통째로 node:vm 에 올린다(Deno 는 .ts 로 읽어도 그대로 돈다).
//   ⚠️ index.ts 를 들여오지 않는다(들머리와 고리 — tests/api-split.test.cjs). import 도 없다 — 도우미는 OC_DEPS 로 받는다.
//   ⚠️ 역슬래시 문자를 한 글자도 쓰지 않는다 — 정규식 대신 글자 코드로 거른다(껍데기를 거쳐 풀린 적이 있다 — ministry-view.ts 머리).
//   ⚠️ 화면이 보낸 이름 · 소속은 쓰지 않는다 — user_id 로 users 줄을 꺼내 맞댄다. 응답에 user_id 를 싣지 않는다(동의 기록에도 없다 — by_key 는 identity_key).
//   ⚠️ 확인 번호(lifeError)는 ocStatus · ocSubmit 만 본다. ocVisible 은 첫 화면 단추용이라 안 본다(돌려주는 것이 show 하나뿐).
// ============================================================

// ── 헌금내역조회동의서 — 순수 함수 (여기부터) ──
//   tests/oc-api.test.cjs 가 이 구간만 잘라(export 를 떼고) node:vm 에서 돌린다 — 타입 표기 · import 를 넣지 말 것.
//   ⚠️ OC_FORM_VER 는 화면 js/offering-consent.js 의 같은 이름 상수와 글자까지 같아야 한다 — 동의서 문구를 고치면 둘을 함께 올린다
//      (옛 화면이 옛 문구로 내지 못하게 서버가 old-form 으로 막는다).
export const OC_FORM_VER = "2026-12-v1";
export const OC_CONFIG_KEY = "offeringConsent";

// 전화번호 맞춤 — 숫자만 세어 10~11자리이고 01 로 시작하면 010-1234-5678 / 011-123-4567 꼴, 아니면 null
export function ocPhoneNorm(s) {
  if (typeof s !== "string") return null;
  let d = "";
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 48 && c <= 57) d += s.charAt(i);
  }
  if (d.length !== 10 && d.length !== 11) return null;
  if (d.slice(0, 2) !== "01") return null;
  if (d.length === 11) return d.slice(0, 3) + "-" + d.slice(3, 7) + "-" + d.slice(7);
  return d.slice(0, 3) + "-" + d.slice(3, 6) + "-" + d.slice(6);
}

// YYYY-MM-DD 꼴인가(글자 코드로 — 정규식 역슬래시를 안 쓴다)
function ocIsYmd(s) {
  if (typeof s !== "string" || s.length !== 10) return false;
  for (let i = 0; i < 10; i++) {
    const c = s.charCodeAt(i);
    if (i === 4 || i === 7) { if (c !== 45) return false; }
    else if (c < 48 || c > 57) return false;
  }
  return true;
}

// 받는 기간 안인가 — value 는 app_config 의 {"open","close"}(객체 또는 JSON 문자열) · todayYmd 는 KST 날짜 · 양 끝 포함.
//   설정이 없거나 꼴이 틀리거나 닫는 날이 여는 날보다 앞이면 닫힘(모르면 닫는다).
export function ocOpenNow(value, todayYmd) {
  let v = value;
  if (typeof v === "string") { try { v = JSON.parse(v); } catch (_) { return false; } }
  if (!v || typeof v !== "object") return false;
  if (!ocIsYmd(v.open) || !ocIsYmd(v.close) || !ocIsYmd(todayYmd)) return false;
  if (v.close < v.open) return false;
  return v.open <= todayYmd && todayYmd <= v.close;
}

// 「믿음교구 99목장」 — 계정 값 그대로 보여 주되 끝 글자는 두 번 안 붙인다
export function ocSoText(gu, mok) {
  let g = String(gu == null ? "" : gu).trim();
  let m = String(mok == null ? "" : mok).trim();
  if (g && !g.endsWith("교구")) g += "교구";
  if (m && !m.endsWith("목장")) m += "목장";
  return [g, m].filter(Boolean).join(" ");
}
// ── 헌금내역조회동의서 — 순수 함수 (여기까지) ──

// ── 헌금내역조회동의서 — 처리 함수 ──
export const OC_ACTION_NAMES = ["ocVisible", "ocStatus", "ocSubmit"];

// user_id → users 줄 · 기간 · 명단 줄 id. (확인 번호는 여기서 안 본다 — 부르는 쪽이 먼저 본다)
async function ocContext(b, deps) {
  const uid = deps.storeUid(b.user_id);
  if (!uid) return { error: "no-user" };
  const u = await deps.db.from("users").select("id,type,gu,mok,name,identity_key").eq("id", uid).maybeSingle();
  if (u.error) throw u.error;
  if (!u.data) return { error: "no-user" };
  const c = await deps.db.from("app_config").select("value").eq("key", OC_CONFIG_KEY).maybeSingle();
  if (c.error) throw c.error;
  const open = ocOpenNow(c.data ? c.data.value : null, deps.kstToday());
  let rid = null;
  if (open && u.data.type === "교구") {
    const f = await deps.db.rpc("oc_roster_find", { p_name: u.data.name || "", p_gu: u.data.gu || "", p_mok: u.data.mok || "" });
    if (f.error) throw f.error;
    rid = f.data == null ? null : f.data;
  }
  return { user: u.data, open, rid };
}

async function ocRecord(deps, rid) {
  const r = await deps.db.from("offering_consent_records").select("via,phone,submitted_at").eq("roster_id", rid).maybeSingle();
  if (r.error) throw r.error;
  if (!r.data) return null;
  return { via: r.data.via, at: new Date(r.data.submitted_at).toISOString(), phone: r.data.phone || "" };
}

// 확인 번호 → 계정 · 기간 · 명단 차례로 거른다. 통과하면 { ctx } · 아니면 { error }
async function ocGuard(b, deps) {
  const le = await deps.lifeError(b);
  if (le) return { error: le };
  const ctx = await ocContext(b, deps);
  if (ctx.error) return { error: ctx.error };
  if (!ctx.open) return { error: "closed" };
  if (ctx.rid == null) return { error: "not-listed" };
  return { ctx };
}

async function ocVisible(b, deps) {
  const ctx = await ocContext(b, deps);
  if (ctx.error) return { ok: false, error: ctx.error };
  return { ok: true, show: ctx.open && ctx.rid != null };
}

async function ocStatus(b, deps) {
  const g = await ocGuard(b, deps);
  if (g.error) return { ok: false, error: g.error };
  const { user, rid } = g.ctx;
  return {
    ok: true, open: true,
    who: { name: String(user.name || ""), so: ocSoText(user.gu, user.mok) },
    record: await ocRecord(deps, rid),
    formVer: OC_FORM_VER,
  };
}

// 앱으로 낸다 — 한 사람 한 줄. 이미 줄이 있으면 덮어쓰지 않는다(insert … on conflict (roster_id) do nothing → 다시 읽기).
//   두 번 눌림 · 통신 재시도 · 같은 분의 두 기기가 겹쳐도 먼저 든 줄이 남고, 그 줄을 그대로 돌려준다(at · phone 이 처음 그대로).
//   그 줄이 종이(담당자 「종이로 받음」)면 paper-done. 「제출 취소」는 없다 — 거두기 · 번호 고치기는 선관위 「빼기」 뒤 다시 내시게.
async function ocSubmit(b, deps) {
  const g = await ocGuard(b, deps);
  if (g.error) return { ok: false, error: g.error };
  const { user, rid } = g.ctx;
  if (b.formVer !== OC_FORM_VER) return { ok: false, error: "old-form" };
  if (b.agree !== true) return { ok: false, error: "need-agree" };
  const phone = ocPhoneNorm(b.phone);
  if (!phone) return { ok: false, error: "bad-phone" };
  const ins = await deps.db.from("offering_consent_records").upsert(
    { roster_id: rid, via: "app", phone, form_ver: OC_FORM_VER, by_key: String(user.identity_key || "") },
    { onConflict: "roster_id", ignoreDuplicates: true });   // submitted_at 은 DB 가 넣는다(default now()) — 동의 일시는 서버 시각
  if (ins.error) throw ins.error;
  const rec = await ocRecord(deps, rid);
  if (!rec) return { ok: false, error: "not-listed" };     // 그사이 명단에서 빠졌다(기록도 cascade)
  if (rec.via === "paper") return { ok: false, error: "paper-done" };
  return { ok: true, record: rec };
}

// 이름 → 처리 함수. ⚠️ OC_ACTION_NAMES 와 같은 열이어야 한다 — tests/oc-api.test.cjs ④⑤ 가 맞댄다.
const OC_HANDLERS = { ocVisible, ocStatus, ocSubmit };

export async function ocAction(name, b, deps) {
  const fn = Object.prototype.hasOwnProperty.call(OC_HANDLERS, name) ? OC_HANDLERS[name] : null;
  if (!fn) return { ok: false, error: "bad-op" };
  return await fn(b && typeof b === "object" ? b : {}, deps);
}
// ── 헌금내역조회동의서 — 처리 함수 (끝) ──
```

- [ ] **Step 4: `index.ts` 에 이음 세 곳 — 먼저 시험으로 못 맞는 것을 본다**

```bash
node --test tests/oc-api.test.cjs 2>&1 | grep -E "^# (pass|fail)|not ok" 
```

기대: ①②③④ · ⑥-1~⑥-5 · ⑦ 은 통과 · `⑤ index.ts 이음` 만 실패(`import` 줄이 없다) — `# pass 10` · `# fail 1`.

이제 `Edit` 로 세 곳을 고친다.

① import — `supabase/functions/api/index.ts` 17 줄(`import { relayAction } from "./relay.ts"; …`) **바로 아래에** 한 줄을 더한다:

```ts
import { ocAction } from "./offering-consent.ts";   // 📝 헌금내역조회동의서(2026-12-11 · 명단이 곧 문 · 기간 app_config offeringConsent · docs/superpowers/specs/2026-12-11-offering-consent-design.md)
```

② switch — 릴레이의 끝 두 줄(`case "relayManage":` 다음 `return json(await relayAction(body.action, body, RELAY_DEPS));`)을 찾아(`grep -n 'relayAction(body.action' supabase/functions/api/index.ts`) 그 **바로 아래에** 더한다(`old_string` 은 `        return json(await relayAction(body.action, body, RELAY_DEPS));` 한 줄):

```ts
        return json(await relayAction(body.action, body, RELAY_DEPS));
      // ---- 📝 헌금내역조회동의서(2026-12-11 · 처리는 offering-consent.ts ocAction 한 곳 · 명단이 곧 문) ----
      //   ⚠️ 한 줄에 case 하나 — tools/deploy-fn.py 는 줄 머리의 case 만 센다. 이 열은 OC_ACTION_NAMES 와 같게(tests/oc-api.test.cjs ④⑤).
      case "ocVisible":
      case "ocStatus":
      case "ocSubmit":
        return json(await ocAction(body.action, body, OC_DEPS));
```

③ `OC_DEPS` — `const RELAY_DEPS = { db, storeUid, needsGuardian, ministryIsTester };` 줄(`grep -n "const RELAY_DEPS" …`) **바로 아래에**:

```ts
// 📝 헌금내역조회동의서(offering-consent.ts)에 넘기는 도우미 — lifeError · storeUid 는 function 선언(끌어올려진다) · db · kstDay 는 _shared.ts import.
const OC_DEPS = { db, storeUid, lifeError, kstToday: () => kstDay(new Date().toISOString()) };
```

- [ ] **Step 5: 통과를 본다 — 새 시험과 파일 나누기 시험을 함께**

```bash
node --test tests/oc-api.test.cjs tests/api-split.test.cjs tests/oc-sql.test.cjs 2>&1 | grep -E "^# (tests|pass|fail)|not ok"
```

기대: `# tests 26` · `# pass 26` · `# fail 0`(oc-api 11 · api-split 8 · oc-sql 7). `api-split` ①(들여오는 이름이 export 돼 있나) · ⑤(다른 파일 export 이름을 쓰면 들여왔나)가 새 파일을 읽고도 통과해야 한다 — 걸리면 오류 말에 나온 이름을 확인(보통 `offering-consent.ts` 안에서 `kstDay` 같은 `_shared.ts` 이름을 직접 쓴 경우 — deps 로 받게 고친다).

- [ ] **Step 6: 개발 스모크를 쓴다 — `tests/oc-smoke.sh`**

개발 기본 · `OC_ENV=prod` 면 **읽기만**(운영 DB 에 시험 줄을 만들지 않는다 — 명단·계정 준비가 쓰기라서). 시험 계정·명단 줄은 supabase CLI(`db query --linked`)로 넣는다(`tests/duty-e2e.dev.sh` 와 같은 길 — api 에는 명단 줄을 쓰는 액션이 없다). 한글이 curl · SQL 인자를 깨뜨리지 않게 시험 값은 모두 ASCII(교구 `OCG` · 목장 `18`/`018`)이고 한글 낱말은 `U&'\AD50\AD6C'`(교구) 로 쓴다.
스모크가 잠시 바꾸는 `app_config` 두 줄(`offeringConsent` · `lifePin`)은 끝나면 **원래 값을 다시 넣는다**(upsert — 없던 줄은 지운다). 확인 번호 갈래([6])는 시험 계정에 번호를 정해(`lifePinSet`) **확인을 마친 기기로도** 지나가 보고, 끝나면 `life_pins` · `life_devices` 의 시험 계정 줄을 지운다(두 표는 `users` 와 FK 가 없어 따라 지워지지 않는다).

```bash
#!/usr/bin/env bash
# 📝 헌금내역조회동의서 api — 스모크. 개발 기본(쓰기 포함) · OC_ENV=prod 는 읽기만.
#   bash tests/oc-smoke.sh                  개발 — 시험 명단 줄 · 시험 계정을 만들어 끝까지 돌리고 모두 지운다
#   OC_ENV=prod bash tests/oc-smoke.sh      운영 — 없는 계정으로 읽기 몇 개만(운영에 시험 줄을 만들지 않는다)
# 준비(개발): supabase CLI 로그인. 작업 폴더(E2E_WORKDIR)가 없으면 임시로 만들어 개발에 link 한다.
# 하는 일(개발): offeringConsent 기간을 오늘 둘레로 · lifePin 을 "off" 로 넣고(둘 다 끝나면 원래 값을 다시 넣는다 — 없던 줄은 지운다) 시험 계정 · 명단 줄을 만들어
#   ocVisible → ocStatus → 제출 거절(old-form · need-agree · bad-phone) → ocSubmit → 다시 내도 덮어쓰지 않음(at · phone 그대로 · 한 줄) →
#   종이 줄(paper-done · 종이 줄 그대로) → 확인 번호(lifePin on: 확인 안 된 기기는 pin-needed · 번호를 정한 기기는 통과 — 개발에 LIFE_PIN_SECRET 이 없으면 건너뜀) →
#   기간 밖(ocVisible false · closed) → 명단에서 빼면(not-listed · 기록 cascade) → 응답 어디에도 user_id · 계정 번호 없음 → 시험 줄 정리.
# 「제출 취소」(ocCancel)는 없다(친구 2026-12-11) — 시험할 것도 없다.
# ⚠️ 본문에 한글을 쓰지 않는다(curl 이 깨뜨린다) · 키·비밀번호는 찍지 않는다.
set -u
TARGET="${OC_ENV:-dev}"
case "$TARGET" in
  prod|dev) ;;
  *) echo "모르는 대상: $TARGET (prod 또는 dev 만)" >&2; exit 1 ;;
esac
if [ "$TARGET" = "prod" ]; then
  REF=xnomlgydifiqiybervtf; KEY="sb_publishable_oLtieT_jw7Gjb8etEsy0jw_thBaDjl-"; echo "대상: 운영(xnom...) — 읽기만"
else
  REF=ktpwthwqzgcqcrmsafdo; KEY="sb_publishable_eJKP6u95IU9_DBXTvnvYBA_-yGCf-0Y"; echo "대상: 개발(ktpw...)"
fi
BASE="https://$REF.supabase.co/functions/v1/api"
OUT=$(mktemp); trap 'rm -f "$OUT"' EXIT
call() { curl -s -X POST "$BASE" -H "Content-Type: application/json" -H "apikey: $KEY" -H "Authorization: Bearer $KEY" -d "$1"; }
rcall() { local r; r=$(call "$1"); printf '%s\n' "$r" >> "$OUT"; printf '%s' "$r"; }   # 응답을 user_id 검사 파일에도 모은다
py() { PYTHONIOENCODING=utf-8 python -c "import sys,json; d=json.loads(sys.stdin.read() or '{}'); print($1)"; }
pass=0; fail=0
chk() { if [ "$2" = "$3" ]; then echo "  o $1 = $2"; pass=$((pass+1)); else echo "  X $1 = $2  (기대 $3)"; fail=$((fail+1)); fi; }
FV="2026-12-v1"

if [ "$TARGET" = "prod" ]; then
  NOUSER="00000000-0000-4000-8000-000000000000"
  echo "[P1] ocVisible user_id 없음 · 없는 계정 → no-user"
  chk "없음" "$(rcall '{"action":"ocVisible"}' | py "d.get('error')")" "no-user"
  chk "없는 계정" "$(rcall "{\"action\":\"ocVisible\",\"user_id\":\"$NOUSER\"}" | py "d.get('error')")" "no-user"
  echo "[P2] ocStatus · ocSubmit 없는 계정 → no-user(확인 번호가 켜져 있으면 pin-needed 가 먼저)"
  for a in ocStatus ocSubmit; do
    e=$(rcall "{\"action\":\"$a\",\"user_id\":\"$NOUSER\",\"device\":\"x\",\"phone\":\"01012345678\",\"agree\":true,\"formVer\":\"$FV\"}" | py "d.get('error')")
    if [ "$e" = "pin-needed" ]; then chk "$a (확인 번호가 먼저 막음)" "$e" "pin-needed"; else chk "$a" "$e" "no-user"; fi
  done
  echo "[P3] 응답에 user_id 글자가 없다"
  chk "user_id" "$(grep -c 'user_id' "$OUT")" "0"
  echo "통과 $pass · 실패 $fail"; [ "$fail" = "0" ]; exit $?
fi

# ───────── 개발 ─────────
W="${E2E_WORKDIR:-}"
if [ -z "$W" ]; then
  W=$(mktemp -d); mkdir -p "$W/supabase"
  supabase --workdir "$W" link --project-ref "$REF" >/dev/null 2>&1 || { echo "link 실패"; exit 2; }
fi
sq() {   # SQL 한 줄 -> 첫 행 첫 칸(없으면 빈 문자열)
  supabase --workdir "$W" db query --linked "$1" 2>/dev/null | PYTHONIOENCODING=utf-8 python -c '
import json, sys
t = sys.stdin.read()
d, _ = json.JSONDecoder().raw_decode(t[t.index("{"):])
r = d.get("rows") or []
v = list(r[0].values())[0] if r else ""
print("" if v is None else v)
'
}
sx() { supabase --workdir "$W" db query --linked "$1" >/dev/null 2>&1; }
N=$(sq "select count(*) from users")
if [ -z "$N" ] || [ "$N" -ge 200 ]; then echo "users=$N — 개발이 아닌 것 같다. 중단."; exit 2; fi
echo "dev users=$N"

TAG="oc$(date +%s)"; NAME="OCT$TAG"; IKEY="oc-test|$TAG"
today() { PYTHONIOENCODING=utf-8 python -c "import datetime as d; print((d.datetime.utcnow()+d.timedelta(hours=9)+d.timedelta(days=$1)).strftime('%Y-%m-%d'))"; }
setcfg() { sx "insert into app_config(key,value) values('$1','$2'::jsonb) on conflict (key) do update set value=excluded.value"; }   # 줄이 없어도 되살린다(upsert)
setperiod() { setcfg offeringConsent "{\"open\":\"$1\",\"close\":\"$2\"}"; }
setpin() { setcfg lifePin "\"$1\""; }

# 원래 문 값을 적어 둔다 — 끝나면 줄이 없었으면 지우고, 있었으면 그 값을 다시 넣는다(upsert — 중간에 줄이 지워졌어도 돌아온다)
OLD_CFG_HAS=$(sq "select count(*) from app_config where key='offeringConsent'"); OLD_CFG=$(sq "select value::text from app_config where key='offeringConsent'")
OLD_PIN_HAS=$(sq "select count(*) from app_config where key='lifePin'");         OLD_PIN=$(sq "select value::text from app_config where key='lifePin'")
if [ -z "$OLD_CFG_HAS" ] || [ -z "$OLD_PIN_HAS" ]; then echo "원래 값을 못 읽었다 — 아무것도 바꾸지 않고 중단"; exit 2; fi
RID=""; UID_=""
cleanup() {
  sx "delete from offering_consent_roster where key=public.oc_key('$NAME','OCG','018')"     # 기록은 cascade
  if [ -n "$UID_" ]; then   # 확인 번호 표는 users 와 FK 가 없어 따라 지워지지 않는다
    sx "delete from life_devices where user_id='$UID_'"; sx "delete from life_pins where user_id='$UID_'"
  fi
  sx "delete from users where identity_key='$IKEY'"
  if [ "$OLD_CFG_HAS" = "0" ]; then sx "delete from app_config where key='offeringConsent'"; else setcfg offeringConsent "$OLD_CFG"; fi
  if [ "$OLD_PIN_HAS" = "0" ]; then sx "delete from app_config where key='lifePin'"; else setcfg lifePin "$OLD_PIN"; fi
}
trap 'cleanup; rm -f "$OUT"' EXIT

# 준비 — 기간(어제~내일) · lifePin "off" · 명단 줄(목장 018) · 교구 계정(목장 18 — 앞 0 이 달라도 같은 열쇠)
setperiod "$(today -1)" "$(today 1)"
setpin off
sx "insert into offering_consent_roster(name,gu,mok) values('$NAME','OCG','018')"
UID_=$(sq "insert into users(type,gu,mok,name,identity_key) values (U&'\\AD50\\AD6C','OCG','18','$NAME','$IKEY') returning id")
RID=$(sq "select id from offering_consent_roster where key=public.oc_key('$NAME','OCG','018')")
if [ -z "$UID_" ] || [ -z "$RID" ]; then echo "시험 줄을 못 만들었다(UID='$UID_' RID='$RID')"; exit 2; fi

V="{\"action\":\"ocVisible\",\"user_id\":\"$UID_\"}"
S="{\"action\":\"ocStatus\",\"user_id\":\"$UID_\",\"device\":\"x\"}"
sub() { echo "{\"action\":\"ocSubmit\",\"user_id\":\"$UID_\",\"device\":\"x\",\"phone\":\"$1\",\"agree\":$2,\"formVer\":\"$3\"}"; }

echo "[1] ocVisible — 기간 안 · 명단에 있음 → true"
chk "show" "$(rcall "$V" | py "d.get('show')")" "True"
chk "user_id 없음" "$(rcall '{"action":"ocVisible"}' | py "d.get('error')")" "no-user"
chk "없는 계정" "$(rcall '{"action":"ocVisible","user_id":"00000000-0000-4000-8000-000000000000"}' | py "d.get('error')")" "no-user"

echo "[2] ocStatus — 열림 · 이름 · 소속 · 기록 없음 · formVer"
r=$(rcall "$S")
chk "ok" "$(echo "$r" | py "d.get('ok')")" "True"
chk "이름" "$(echo "$r" | py "d['who']['name']")" "$NAME"
chk "소속이 OCG 로 시작" "$(echo "$r" | py "d['who']['so'].startswith('OCG')")" "True"
chk "기록 없음" "$(echo "$r" | py "d.get('record')")" "None"
chk "formVer" "$(echo "$r" | py "d.get('formVer')")" "$FV"

echo "[3] ocSubmit 거절 셋(저장 안 됨)"
chk "old-form" "$(rcall "$(sub 01012345678 true 2026-01-v0)" | py "d.get('error')")" "old-form"
chk "need-agree" "$(rcall "$(sub 01012345678 false $FV)" | py "d.get('error')")" "need-agree"
chk "bad-phone" "$(rcall "$(sub 123 true $FV)" | py "d.get('error')")" "bad-phone"
chk "기록 0줄" "$(sq "select count(*) from offering_consent_records where roster_id=$RID")" "0"

echo "[4] ocSubmit → 기록 · 다시 내도 덮어쓰지 않음(at · phone 그대로 · 한 줄)"
r=$(rcall "$(sub 01012345678 true $FV)")
chk "ok" "$(echo "$r" | py "d.get('ok')")" "True"
chk "번호 맞춤" "$(echo "$r" | py "d['record']['phone']")" "010-1234-5678"
chk "via" "$(echo "$r" | py "d['record']['via']")" "app"
AT1=$(echo "$r" | py "d['record']['at']")
chk "at 있음" "$(echo "$r" | py "bool(d['record'].get('at'))")" "True"
chk "by_key = 계정 identity_key" "$(sq "select by_key from offering_consent_records where roster_id=$RID")" "$IKEY"
chk "ocStatus 에 같은 기록" "$(rcall "$S" | py "d['record']['at']")" "$AT1"
r=$(rcall "$(sub 010-9999-8888 true $FV)")
chk "다시 내도 ok" "$(echo "$r" | py "d.get('ok')")" "True"
chk "번호 그대로" "$(echo "$r" | py "d['record']['phone']")" "010-1234-5678"
chk "시각 그대로" "$(echo "$r" | py "d['record']['at']")" "$AT1"
chk "DB 번호 그대로" "$(sq "select phone from offering_consent_records where roster_id=$RID")" "010-1234-5678"
chk "여전히 한 줄" "$(sq "select count(*) from offering_consent_records where roster_id=$RID")" "1"

echo "[5] 종이로 받음 — 앱 제출은 paper-done · 종이 줄 그대로"
sx "delete from offering_consent_records where roster_id=$RID"
sx "insert into offering_consent_records(roster_id,via,form_ver,by_key) values($RID,'paper','paper','oc-smoke')"
chk "status via" "$(rcall "$S" | py "d['record']['via']")" "paper"
chk "submit" "$(rcall "$(sub 01012345678 true $FV)" | py "d.get('error')")" "paper-done"
chk "종이 줄 그대로" "$(sq "select via || '/' || phone from offering_consent_records where roster_id=$RID")" "paper/"
sx "delete from offering_consent_records where roster_id=$RID"

echo "[6] 확인 번호 — lifePin on: 확인 안 된 기기는 pin-needed(ocVisible 은 그대로) · 번호를 정한 기기는 통과"
setpin on
e=$(rcall "$S" | py "d.get('error')")
if [ "$e" = "pin-needed" ]; then
  chk "status" "$e" "pin-needed"
  chk "submit" "$(rcall "$(sub 01012345678 true $FV)" | py "d.get('error')")" "pin-needed"
  chk "visible 은 안 막힘" "$(rcall "$V" | py "d.get('show')")" "True"
  DEVTOK=$(call "{\"action\":\"lifePinSet\",\"user_id\":\"$UID_\",\"pin\":\"5678\"}" | py "d.get('device') or ''")
  chk "번호 정하기 → 기기 토큰" "$([ -n "$DEVTOK" ] && echo y || echo n)" "y"
  chk "확인된 기기 status" "$(rcall "{\"action\":\"ocStatus\",\"user_id\":\"$UID_\",\"device\":\"$DEVTOK\"}" | py "d.get('ok')")" "True"
  chk "확인된 기기 submit" "$(rcall "{\"action\":\"ocSubmit\",\"user_id\":\"$UID_\",\"device\":\"$DEVTOK\",\"phone\":\"01012345678\",\"agree\":true,\"formVer\":\"$FV\"}" | py "d.get('ok')")" "True"
  sx "delete from offering_consent_records where roster_id=$RID"
else
  echo "  - 건너뜀: 개발에 LIFE_PIN_SECRET 이 없어 확인 번호가 켜져도 막지 않는다(대답 error=$e)"
fi
setpin off

echo "[7] 기간 밖 — ocVisible false · closed"
setperiod "$(today -10)" "$(today -5)"
chk "visible" "$(rcall "$V" | py "d.get('show')")" "False"
chk "status" "$(rcall "$S" | py "d.get('error')")" "closed"
chk "submit" "$(rcall "$(sub 01012345678 true $FV)" | py "d.get('error')")" "closed"
setperiod "$(today -1)" "$(today 1)"
chk "다시 열면 true" "$(rcall "$V" | py "d.get('show')")" "True"

echo "[8] 명단에서 빼면 — not-listed · 기록도 함께(cascade)"
rcall "$(sub 01012345678 true $FV)" >/dev/null
chk "기록이 생김" "$(sq "select count(*) from offering_consent_records where roster_id=$RID")" "1"
sx "delete from offering_consent_roster where id=$RID"
chk "기록 cascade" "$(sq "select count(*) from offering_consent_records where roster_id=$RID")" "0"
chk "visible" "$(rcall "$V" | py "d.get('show')")" "False"
chk "status" "$(rcall "$S" | py "d.get('error')")" "not-listed"
chk "submit" "$(rcall "$(sub 01012345678 true $FV)" | py "d.get('error')")" "not-listed"

echo "[9] 응답 어디에도 user_id · 계정 번호가 없다"
chk "user_id 글자" "$(grep -c 'user_id' "$OUT")" "0"
chk "계정 번호" "$(grep -c "$UID_" "$OUT")" "0"
chk "identity_key" "$(grep -c "$IKEY" "$OUT")" "0"

echo "통과 $pass · 실패 $fail"
[ "$fail" = "0" ]
```

- [ ] **Step 7: 스크립트 문법을 보고(돌리지는 않는다) preflight 에 시험을 등록한 뒤 커밋**

```bash
bash -n tests/oc-smoke.sh && echo "문법 OK"
```

기대: `문법 OK`. 이어서 `tools/preflight.py` 의 Task 1 에서 더한 `PURE_TESTS += ["tests/oc-sql.test.cjs"]` 줄 아래에 더한다.

```python
# 📝 헌금내역조회동의서(2026-12-11) — 서버 순수 규칙(전화번호 맞춤 · 받는 기간 · 소속 글) · 처리 함수(가짜 db: 세 조건 · 오류 차례 · 다시 내도 덮어쓰지 않음 · 경쟁 · 종이) · index.ts 이음 · 응답에 user_id 없음
PURE_TESTS += ["tests/oc-api.test.cjs"]
```

```bash
python tools/preflight.py 2>&1 | tail -5
git add -- supabase/functions/api/offering-consent.ts supabase/functions/api/index.ts tests/oc-api.test.cjs tests/oc-smoke.sh tools/preflight.py
git diff --cached --stat
git diff --cached -- supabase/functions/api/index.ts | grep -E '^[+-]' | grep -vE '^(\+\+\+|---)'
git commit -m "feat(헌금내역조회동의서): api 액션 셋(ocVisible · ocStatus · ocSubmit) · offering-consent.ts · 스모크

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD | tail -8
```

기대: preflight 끝줄 `모두 통과 — 배포해도 된다.` · `index.ts` 의 변경은 **추가 줄 아홉 줄**(import 한 줄 · 주석 둘 + case 셋 + return 한 줄 · 주석 한 줄 + `OC_DEPS` 한 줄) 뿐이고 지운 줄이 없다 · `--stat` 에 다섯 파일만(`5 files changed`).

---

### Task 3: 개발 배포 · 스모크

**Files:**
- Test: `tests/oc-smoke.sh` (돌리기만)
- Modify: (스모크가 잡아낸 오류를 고칠 때만 `supabase/functions/api/offering-consent.ts` · `tests/oc-smoke.sh` · `tests/oc-api.test.cjs`)

**Interfaces:**
- Consumes: Task 1 의 개발 DB 에 적용된 SQL(표 둘 · 함수 넷) · Task 2 의 커밋된 `offering-consent.ts` · `index.ts` 이음.
- Produces: 개발 `api` 함수에 액션 셋이 올라가 있고 `bash tests/oc-smoke.sh` 가 `실패 0`. (운영은 이 구역이 건드리지 않는다.)

- [ ] **Step 1: 올릴 나무를 확인한다 (스킬 `fn-deploy` 0)**

```bash
cd C:/Projects/v2-wt/consent
git fetch origin
git status -sb
git log --oneline origin/main..HEAD
git log --oneline HEAD..origin/main | head
```

기대: 작업 나무가 깨끗(추적 안 된 파일 없음) · `origin/main..HEAD` 에 커밋 셋(설계·계획 docs · Task 1 · Task 2). `HEAD..origin/main` 에 줄이 있으면(가지가 뒤처짐) `git merge origin/main` 먼저 — 낡은 나무로 올리면 남의 액션이 오류 없이 빠진다.

- [ ] **Step 2: 시험 전부 한 번**

```bash
node --test tests/oc-sql.test.cjs tests/oc-api.test.cjs tests/api-split.test.cjs 2>&1 | grep -E "^# (tests|pass|fail)"
python tools/preflight.py 2>&1 | tail -3
```

기대: `# tests 26` · `# pass 26` · `# fail 0` · preflight 끝줄 `모두 통과 — 배포해도 된다.`

- [ ] **Step 3: 가드를 마른 시험으로 돌린다**

```bash
python tools/deploy-fn.py api --dev --allow-ahead --dry-run 2>&1 | tail -15
```

기대: 「막음」 줄 없이 끝 · 올라갈 액션 수에 **ocVisible · ocStatus · ocSubmit 세 개가 더해졌다**고 보이거나 빠지는 액션이 없다(가드가 `case "…"` 를 줄 머리에서 센다). `빠진다` 가 나오면 낡은 나무 — Step 1 의 merge.

- [ ] **Step 4: 개발에 올린다**

```bash
python tools/deploy-fn.py api --dev --allow-ahead 2>&1 | tail -10
```

기대: 마지막에 배포 성공 줄(`Deployed Functions on project ktpwthwqzgcqcrmsafdo: api`)과 가드 요약. 운영(`--prod`)은 **하지 않는다**.

- [ ] **Step 5: 개발 스모크**

스모크가 잠시 바꾸는 값과 셈을 먼저 적어 둔다(Step 6 에서 그대로인지 본다).

```bash
SP=C:/Projects/v2-wt/_supa
supabase --workdir "$SP/supa-dev" db query --linked "select (select count(*) from offering_consent_roster) as roster, (select count(*) from offering_consent_records) as records, (select value::text from app_config where key='lifePin') as pin, (select value::text from app_config where key='offeringConsent') as cfg, (select count(*) from life_pins) as pins, (select count(*) from life_devices) as devices"
bash tests/oc-smoke.sh 2>&1 | tail -70
```

기대: 마지막 줄 `통과 44 · 실패 0`(개발에 `LIFE_PIN_SECRET` 이 있어 `[6]` 확인 번호 갈래가 돌 때) 또는 `통과 38 · 실패 0`(`[6]` 이 「건너뜀」 한 줄일 때 — 그 여섯은 셈에 안 들어간다). 첫 줄들은 `대상: 개발(ktpw...)` · `dev users=…`(200 미만).
실패가 나오면 실패한 번호([1]~[9])의 한 줄만 본다 — 흔한 원인:
- `[1] show` 가 `False` → 개발 api 가 옛 판(배포가 안 됐다 `bad-op`) 또는 `oc_roster_find` 열쇠가 어긋남(`select public.oc_roster_find('OCT…','OCG','18')` 을 `db query` 로 직접 불러 본다 · 시험 줄은 이미 지워졌으니 명단 줄을 하나 넣고).
- `[4]` 의 `by_key` 가 비어 있음 → `users.identity_key` 칸 이름 확인.
- `[4] 번호 그대로` · `시각 그대로` 가 어긋남 → `ocSubmit` 이 덮어쓴다(`upsert` 에 `ignoreDuplicates: true` 가 빠졌나 — `node --test tests/oc-api.test.cjs` ⑥-4 가 먼저 잡아야 한다).
- `[6] 번호 정하기 → 기기 토큰` 이 `n` → 같은 요청을 `curl` 로 보내 `lifePinSet` 대답의 `error` 를 본다.
- `[9] user_id 글자` 가 0 이 아님 → 응답에 `user_id` 를 싣는 곳을 찾아 `offering-consent.ts` 에서 뺀다.
고치면 `node --test tests/oc-api.test.cjs` 로 먼저 잡히는지(시험을 같이 보강) 보고 Step 2~5 를 다시.

- [ ] **Step 6: 시험 줄이 남지 않았는지 · 바꾼 값이 돌아왔는지 확인한다**

```bash
SP=C:/Projects/v2-wt/_supa
supabase --workdir "$SP/supa-dev" db query --linked "select (select count(*) from offering_consent_roster) as roster, (select count(*) from offering_consent_records) as records, (select value::text from app_config where key='lifePin') as pin, (select value::text from app_config where key='offeringConsent') as cfg, (select count(*) from life_pins) as pins, (select count(*) from life_devices) as devices, (select count(*) from users where identity_key like 'oc-test|%') as test_users"
```

기대: `test_users` 0 · 나머지 여섯 칸(`roster` · `records` · `pin` · `cfg` · `pins` · `devices`)이 Step 5 에서 적어 둔 값 그대로(줄이 없었으면 null 그대로). `pins` · `devices` 는 그사이 다른 세션이 개발 앱에서 확인 번호를 썼다면 늘 수 있다 — 그때는 시험 계정 것이 아닌지만 본다. 남아 있으면 스모크 `cleanup` 이 안 돈 것 — `delete from life_devices where user_id in (select id from users where identity_key like 'oc-test|%')` · `delete from life_pins where user_id in (select id from users where identity_key like 'oc-test|%')` · `delete from users where identity_key like 'oc-test|%'` · `delete from offering_consent_roster where gu = 'OCG'` 차례로 손으로 치우고(`pin` · `cfg` 가 다르면 적어 둔 값으로 upsert) 원인을 고친다.

- [ ] **Step 7: 마무리 확인 · 커밋(고친 것이 있을 때만)**

```bash
git status -sb
git add -- supabase/functions/api/offering-consent.ts tests/oc-smoke.sh tests/oc-api.test.cjs
git diff --cached --stat
git commit -m "fix(헌금내역조회동의서): 개발 스모크에서 나온 것 고침

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git log --oneline origin/main..HEAD
```

기대: Step 5 에서 고친 것이 없으면 `git add` 가 아무것도 담지 않아 커밋을 건너뛴다(`nothing to commit` — 정상). 끝으로 `git log --oneline origin/main..HEAD` 에 설계·계획 docs · Task 1 · 2(· 고침) 커밋이 보인다. **푸시는 하지 않는다**(푸시는 이 계획의 운영 Task 가 한다 — main 이 아니라 가지라 배포되지는 않지만, 개발 `api` 는 이미 이 나무로 올라가 있다).

---

## 교회 어드민 구역 (Task 4~6)

> 이 구역은 **교회 어드민 저장소**(`c:\Projects\church-admin`)만 고친다. 표·SQL 함수(`offering_consent_roster` · `offering_consent_records` · `oc_roster_list()` · `oc_key`)는 성경암송 저장소 Task 1 의 것이고 **개발 DB 에 먼저 들어가 있어야** 이 구역의 서버 시험이 돈다(칸·RLS 를 여기서 바꾸지 않는다).
> 모든 명령의 기본 폴더는 worktree `C:/Projects/church-admin/.worktrees/consent`(Task 4 Step 1 에서 만든다). 공유 체크아웃 `c:\Projects\church-admin`(main)에서는 고치지 않는다.
> 시험 돌리는 법: 순수 시험 `node --experimental-strip-types --test tests/<파일>` · 개발 서버 시험은 앞에 `set -a; . ~/.church-admin/dev.env; set +a` (키·비밀번호를 찍지 않는다).
> 담당자 이름은 코드·SQL·문서에 적지 않는다(공개 저장소). 역할을 받을 분은 「친구가 정한 두 분」이다.
> 시험·자리 표시 글·주석·예시의 교인 이름·소속은 **꾸민 값만** 쓴다(`홍길동` · `김시험` · `이예시` · `믿음교구` · `99목장` — 개발 시험 회원 「화면점검」도 믿음-99). 실제 교인 이름이나 실제 소속 짝을 쓰지 않는다(두 저장소 모두 공개).

---

### Task 4: 역할 SQL + 순수 규칙(`consent-rules.ts`) + 권한(`authz.ts`)

**Files:**
- Create: `supabase/sql/020_election_role.sql`
- Create: `supabase/functions/church-admin/consent-rules.ts`
- Create: `tests/consent-rules.test.mjs`
- Modify: `supabase/functions/church-admin/authz.ts` — `ACTION_ROLES` 객체 맨 끝(`dutyPeopleExport: DUTY_BOTH,` 다음 줄, 객체를 닫는 `};` 앞 · `grep -n "dutyPeopleExport" supabase/functions/church-admin/authz.ts` 로 찾는다)
- Modify: `tests/authz.test.mjs` — `super 액션 × 사람 다섯 가지` 시험의 `superActions` 목록(`grep -n '"ministryTesters", "peopleLinkSync"' tests/authz.test.mjs` — 한 줄) · `ministry 액션 × 사람 여섯 가지` 시험 끝의 `knownRoles()` 고정 목록(`grep -n '"educourse", "members"' tests/authz.test.mjs` — 한 줄) + 새 시험 하나

**Interfaces:**
- Consumes: 이름 표 「교회 어드민」 — 역할 id `election` · 액션 여섯 이름 · `ocWipe` 만 `"super"`.
- Produces: `parsePaste(text: string): { rows: {name,gu,mok}[], bad: {line:number, reason:string}[] }` · `OC_MAX_ADD = 500` · `periodOk(open: string, close: string): boolean` (Task 5 `consent-db.ts` 와 Task 6 화면 논리가 부른다) · `ACTION_ROLES` 의 `ocList`·`ocAdd`·`ocRemove`·`ocPaper`·`ocPeriod` = `"election"`, `ocWipe` = `"super"` · 개발 DB `admin_roles` 의 `election` 줄.

- [ ] **Step 1: worktree 를 만든다**

기존 `.worktrees/`(`autumn-excuse` · `card-seasons` · `newfamily`)와 같은 자리에 만든다. 공유 체크아웃이 어지러워도(커밋 안 된 남의 것) 건드리지 않는다.

```bash
cd /c/Projects/church-admin
git fetch origin
git worktree add .worktrees/consent -b offering-consent origin/main
git -C .worktrees/consent status --short | head -3     # 아무것도 안 나와야 한다
git -C .worktrees/consent log --oneline -1             # origin/main 맨 위 커밋
git status --short | grep -c worktrees                 # 0 이어야 한다(.worktrees 가 공유 체크아웃의 untracked 로 안 보인다)
```

기대: 마지막 줄 `0`. 1 이상이면 `.git/info/exclude` 에 `.worktrees/` 한 줄을 더한다(`.gitignore` 는 안 고친다 — 다른 가지와 부딪힌다). 이후 모든 Task 는 `cd /c/Projects/church-admin/.worktrees/consent` 에서 한다.

- [ ] **Step 2: 실패하는 시험을 쓴다 — 순수 규칙**

`tests/consent-rules.test.mjs`:

```js
// 헌금내역조회동의서(2026-12-11) — 붙여 넣은 명단 나누기 · 받는 기간 검사 (순수 규칙).
//   node --experimental-strip-types --test tests/consent-rules.test.mjs
// 이름·소속은 꾸민 값만(홍길동 · 김시험 · 이예시 · 믿음교구 99목장) — 공개 저장소다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePaste, periodOk, OC_MAX_ADD } from "../supabase/functions/church-admin/consent-rules.ts";

test("탭으로 나뉜 세 칸 — 성명·교구·목장", () => {
  const r = parsePaste("홍길동\t믿음교구\t99목장\n김시험\t믿음\t98");
  assert.deepEqual(r.rows, [
    { name: "홍길동", gu: "믿음교구", mok: "99목장" },
    { name: "김시험", gu: "믿음", mok: "98" },
  ]);
  assert.deepEqual(r.bad, []);
});

test("빈 줄은 건너뛴다 · 줄바꿈이 \\r\\n 이어도 · 칸 앞뒤 띄어쓰기는 뗀다", () => {
  const r = parsePaste("\r\n  홍길동 \t 믿음 \t 99 \r\n\r\n");
  assert.deepEqual(r.rows, [{ name: "홍길동", gu: "믿음", mok: "99" }]);
  assert.deepEqual(r.bad, []);
});

test("머리글 — 첫 칸이 정확히 「성명」이나 「이름」인 줄만 건너뛴다 · 「성명시험」처럼 그 글자로 시작하는 이름은 줄로 받는다", () => {
  const r = parsePaste("성명\t교구\t목장\n홍길동\t믿음\t99");
  assert.deepEqual(r.rows, [{ name: "홍길동", gu: "믿음", mok: "99" }]);
  assert.deepEqual(r.bad, []);
  assert.deepEqual(parsePaste(" 이름 \t소속\t목장\n김시험\t믿음\t98").rows, [{ name: "김시험", gu: "믿음", mok: "98" }]);
  assert.deepEqual(parsePaste("성 명\t교 구\t목 장"), { rows: [], bad: [] });       // 칸 안 띄어쓰기는 빼고 견준다
  const lead = parsePaste("성명시험\t믿음\t97");                                      // 「성명」으로 시작하는 꾸민 이름 — 머리글이 아니다(실제 교인 이름을 쓰지 않는다)
  assert.deepEqual(lead.rows, [{ name: "성명시험", gu: "믿음", mok: "97" }]);
  assert.deepEqual(lead.bad, []);
});

test("칸이 셋이 아니면 bad — 줄 번호는 붙여 넣은 글의 1부터(빈 줄도 센다)", () => {
  const r = parsePaste("홍길동\t믿음\t99\n\n김시험\t믿음\n이예시\t믿음\t97\t남는칸\n박예시\t\t96");
  assert.deepEqual(r.rows, [{ name: "홍길동", gu: "믿음", mok: "99" }]);
  assert.deepEqual(r.bad.map((b) => b.line), [3, 4, 5]);
  assert.ok(r.bad.every((b) => typeof b.reason === "string" && b.reason.length > 0));
});

test("띄어쓰기로만 나뉜 줄(탭이 없다)은 bad — 이름·소속이 섞여 틀리게 들어가지 않게", () => {
  const r = parsePaste("홍길동 믿음 99");
  assert.deepEqual(r.rows, []);
  assert.equal(r.bad.length, 1);
});

test("칸이 너무 길면(30자 넘음) bad", () => {
  const r = parsePaste("가".repeat(31) + "\t믿음\t99");
  assert.deepEqual(r.rows, []);
  assert.equal(r.bad.length, 1);
});

test("OC_MAX_ADD 는 500 · parsePaste 는 줄 수를 자르지 않는다(넘는지는 서버가 본다)", () => {
  assert.equal(OC_MAX_ADD, 500);
  const text = Array.from({ length: 501 }, (_, i) => `시험${i}\t믿음\t${i + 1}`).join("\n");
  assert.equal(parsePaste(text).rows.length, 501);
});

test("받는 기간 — YYYY-MM-DD 두 개 · 실제 있는 날 · 시작 ≤ 마감(같은 날 가능)", () => {
  assert.equal(periodOk("2026-12-14", "2026-12-31"), true);
  assert.equal(periodOk("2026-12-14", "2026-12-14"), true);
  assert.equal(periodOk("2026-12-31", "2026-12-14"), false);
  assert.equal(periodOk("2026-02-30", "2026-03-01"), false);
  assert.equal(periodOk("2026-12-14", ""), false);
  assert.equal(periodOk("", ""), false);
  assert.equal(periodOk("2026-1-4", "2026-12-31"), false);
  assert.equal(periodOk(20261214, "2026-12-31"), false);
});
```

- [ ] **Step 3: 돌려서 실패를 확인한다**

```bash
node --experimental-strip-types --test tests/consent-rules.test.mjs 2>&1 | grep -E "ERR_MODULE_NOT_FOUND|^# (pass|fail)"
```

기대: `# Error [ERR_MODULE_NOT_FOUND]: Cannot find module '…consent-rules.ts' …` 줄(과 `throw new ERR_MODULE_NOT_FOUND(` · `code: 'ERR_MODULE_NOT_FOUND'` 줄) · `# pass 0` · `# fail 1` — 아직 파일이 없어 시험 파일째 실패.

- [ ] **Step 4: 순수 규칙을 구현한다**

`supabase/functions/church-admin/consent-rules.ts`:

```ts
// 헌금내역조회동의서(2026-12-11 · 설계 성경암송 docs/superpowers/specs/2026-12-11-offering-consent-design.md §6) — 순수 규칙.
//   서버(Deno, consent-db.ts)와 시험(Node)이 같은 파일을 읽는다.
//   ⚠️ Deno 전용 API·원격 import 를 쓰지 않는다 — node --experimental-strip-types 가 그대로 읽어야 한다(authz.ts 와 같은 규칙).
//   ⚠️ 이름·교구·목장을 여기서 「줄이지」 않는다 — 맞대기 열쇠는 SQL oc_key 한 곳이다(두 저장소에 두 벌이면 갈라진다).

/** 한 번에 더할 수 있는 줄 수 */
export const OC_MAX_ADD = 500;
/** 칸 하나의 글자 수 상한 */
export const OC_CELL_MAX = 30;
/** 머리글 줄의 첫 칸 — 칸 안 띄어쓰기를 뺀 글자가 이것과 **정확히** 같을 때만 건너뛴다(「성명시험」는 이름이다) */
const HEADER_FIRST = new Set(["성명", "이름"]);

export type PasteRow = { name: string; gu: string; mok: string };
export type PasteBad = { line: number; reason: string };

/**
 * 붙여 넣은 글을 줄로 나눈다 — 탭으로 나뉜 세 칸(성명 · 교구 · 목장).
 * 빈 줄과 머리글 줄(첫 칸이 정확히 「성명」이나 「이름」)은 건너뛴다 — 「성명시험」처럼 그 글자로 시작하는 이름은 줄로 받는다.
 * 칸이 셋이 아니거나 빈 칸·너무 긴 칸이 있으면 bad(줄 번호는 1부터).
 * 엑셀에서 세 칸을 복사해 붙이면 칸 사이가 탭이다.
 */
export function parsePaste(text: string): { rows: PasteRow[]; bad: PasteBad[] } {
  const rows: PasteRow[] = [];
  const bad: PasteBad[] = [];
  const lines = String(text ?? "").split(/\r\n|\n|\r/);
  lines.forEach((raw, i) => {
    const line = i + 1;
    if (!raw.trim()) return;
    const cells = raw.split("\t").map((c) => c.trim());
    if (HEADER_FIRST.has(cells[0].replace(/\s+/g, ""))) return;   // 머리글 줄만 — 「성명시험」 같은 이름은 건너뛰지 않는다(첫 칸 전체가 같을 때만)
    if (cells.length !== 3) {
      bad.push({ line, reason: "칸이 셋(성명·교구·목장)이 아니에요 — 칸 사이는 탭이에요" });
      return;
    }
    if (cells.some((c) => !c)) {
      bad.push({ line, reason: "빈 칸이 있어요" });
      return;
    }
    if (cells.some((c) => c.length > OC_CELL_MAX)) {
      bad.push({ line, reason: `칸이 너무 길어요(${OC_CELL_MAX}자까지)` });
      return;
    }
    rows.push({ name: cells[0], gu: cells[1], mok: cells[2] });
  });
  return { rows, bad };
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function realDate(s: string): boolean {
  if (!DATE_RE.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/** 받는 기간 — 실제 있는 날 둘(YYYY-MM-DD)이고 시작 ≤ 마감(같은 날 가능) */
export function periodOk(open: string, close: string): boolean {
  if (typeof open !== "string" || typeof close !== "string") return false;
  return realDate(open) && realDate(close) && open <= close;
}
```

- [ ] **Step 5: 통과를 확인한다**

```bash
node --experimental-strip-types --test tests/consent-rules.test.mjs 2>&1 | grep -E "^# (pass|fail)"
```

기대: `# pass 8` · `# fail 0`.

- [ ] **Step 6: 권한 시험을 쓴다(실패해야 한다)**

`tests/authz.test.mjs` 맨 끝에 더한다:

```js
test("헌금내역조회동의서 — 다섯은 선거관리위원회(election)와 총괄 · 기록 모두 지우기(ocWipe)는 총괄만(친구 2026-12-11)", () => {
  const five = ["ocList", "ocAdd", "ocRemove", "ocPaper", "ocPeriod"];
  for (const a of five) assert.equal(ACTION_ROLES[a], "election", a);
  assert.equal(ACTION_ROLES.ocWipe, "super");
  const mk = (roles) => ({ status: "active", roles });
  for (const a of five) {
    assert.equal(canCall(a, mk(["election"])), "ok", a);
    assert.equal(canCall(a, mk(["super"])), "ok", a);
    assert.equal(canCall(a, mk(["ministry", "directory", "education"])), "forbidden", a);
    assert.equal(canCall(a, mk([])), "forbidden", a);
    assert.equal(canCall(a, { status: "pending", roles: ["election"] }), "pending", a);
    assert.equal(canCall(a, { status: "disabled", roles: ["election"] }), "disabled", a);
    assert.equal(canCall(a, null), "not-registered", a);
  }
  // election 만 가진 분은 ocWipe 거절 · 총괄은 통과
  assert.equal(canCall("ocWipe", mk(["election"])), "forbidden");
  assert.equal(canCall("ocWipe", mk(["super"])), "ok");
  assert.ok(knownRoles().includes("election"));
});
```

그리고 앞쪽 `super 액션 × 사람 다섯 가지` 시험의 `superActions` 기대 목록에 `"ocWipe"` 를 더한다(알파벳 차례 — `"membersSetStatus"` 다음, `"ministryTesterFind"` 앞은 아니고 정렬 결과 위치: `"memberMergePreview", "membersApprove", …, "membersSetStatus", "ministryTesterFind", "ministryTesterSave", "ministryTesters", "ocWipe", "peopleLinkSync", …`):

```bash
grep -n '"ministryTesters", "peopleLinkSync"' tests/authz.test.mjs
```

찾은 줄의 `"ministryTesters", "peopleLinkSync"` 를 `"ministryTesters", "ocWipe", "peopleLinkSync"` 로 바꾼다(`Edit` 로 그 한 줄 — 앞 줄 `ministryTesterFind", "ministryTesterSave", …` 와 이어지는 모양 그대로).

또 `ministry 액션 × 사람 여섯 가지` 시험 끝의 `assert.deepEqual(knownRoles(), [ … ])` 고정 목록에 새 역할을 넣는다(역할이 `ACTION_ROLES` 에서 나오므로 `election` 이 더해지면 이 목록이 깨진다 · 알파벳 차례 — `educourse` 다음, `members` 앞):

```bash
grep -n '"educourse", "members"' tests/authz.test.mjs
```

찾은 한 줄의 `"educourse", "members"` 를 `"educourse", "election", "members"` 로 바꾼다.

- [ ] **Step 7: 돌려서 실패를 확인한다**

```bash
node --experimental-strip-types --test tests/authz.test.mjs 2>&1 | grep -E "^# (pass|fail)|헌금내역|superActions|ocWipe" | head
```

기대: `# fail 3` — 새 시험(`ACTION_ROLES.ocList` 가 `undefined`) · `super 액션 × 사람 다섯 가지`(`ocWipe` 가 아직 없다) · `ministry 액션 × 사람 여섯 가지`(`knownRoles()` 에 `election` 이 아직 없다).

- [ ] **Step 8: `authz.ts` 에 여섯 액션을 더한다**

`supabase/functions/church-admin/authz.ts` 의 `ACTION_ROLES` 안, `dutyPeopleExport: DUTY_BOTH,` 다음 줄(객체를 닫는 `};` 앞)에:

```ts
  // 헌금내역조회동의서(2026-12-11 · 설계 성경암송 docs/superpowers/specs/2026-12-11-offering-consent-design.md §6) — 역할 election(선거관리위원회 · SQL 020).
  //   명단 읽기·더하기·빼기·종이 표시·받는 기간은 election. **기록 모두 지우기(ocWipe)는 총괄(super)만**(친구 2026-12-11).
  //   표·SQL 함수는 성경암송 supabase/offering_consent.sql 의 것(여기서 칸·RLS 를 바꾸지 않는다). 응답에 user_id·교적 번호 없음 · 기록 oc.*(이름 없이 줄 id·수만).
  ocList: "election",
  ocAdd: "election",
  ocRemove: "election",
  ocPaper: "election",
  ocPeriod: "election",
  ocWipe: "super",
```

- [ ] **Step 9: 통과를 확인한다 — 권한 · 메뉴 시험이 깨지지 않았는지도**

```bash
node --experimental-strip-types --test tests/authz.test.mjs tests/consent-rules.test.mjs tests/registry.test.mjs 2>&1 | grep -E "^# (pass|fail)"
```

기대: `# pass 47` · `# fail 0`. (`server.dev.test.mjs` 의 PROBE 시험은 Task 5 에서 맞춘다 — 그 시험은 개발 서버가 필요해 여기서는 안 돈다.)

- [ ] **Step 10: 역할 SQL 을 쓴다**

`supabase/sql/020_election_role.sql`:

```sql
-- 교회 어드민 — 선거관리위원회 역할 (2026-12-11 · 헌금내역조회동의서 · 설계 성경암송 docs/superpowers/specs/2026-12-11-offering-consent-design.md §6)
-- ⚠️ 개발(ktpwthwqzgcqcrmsafdo) 먼저, 그다음 운영(xnomlgydifiqiybervtf).
-- 여기서는 역할 한 줄뿐 — 명단·동의 기록 표와 SQL 함수는 성경암송 supabase/offering_consent.sql 의 것이다.
-- 「기록 모두 지우기」는 이 역할이 아니라 총괄(super)만 된다(서버 authz.ts ocWipe).
-- 여러 번 돌려도 안전하다(on conflict do nothing). 역할을 받을 분은 교회 어드민 「🔑 담당자·역할」에서 총괄이 준다.
begin;

insert into admin_roles (id, label, description) values
  ('election', '선거관리위원회', '헌금내역조회동의서 명단·현황')
on conflict (id) do nothing;

commit;

select 'role election' as t, count(*) from admin_roles where id = 'election'
union all select 'label 선거관리위원회', count(*) from admin_roles where id = 'election' and label = '선거관리위원회';
```

- [ ] **Step 11: 개발 DB 에 넣는다**

CLAUDE.md 「SQL: 저장소 밖 작업 폴더로만 link」 — `~/.church-admin/supa-dev` 에서 **절대 경로**로 준다(`supabase db query --linked -f` 의 경로는 link 한 작업 폴더 기준으로 풀린다).

```bash
cd ~/.church-admin/supa-dev
supabase db query --linked -f "C:/Projects/church-admin/.worktrees/consent/supabase/sql/020_election_role.sql"
```

기대: 마지막 질의 결과 두 줄 `role election | 1` · `label 선거관리위원회 | 1`. 한 번 더 돌려도 같은 결과(여러 번 안전). 운영에는 넣지 않는다(이 구역은 개발만 — 운영은 계획서 Task 11).

- [ ] **Step 12: 커밋**

```bash
cd /c/Projects/church-admin/.worktrees/consent
git add -- supabase/sql/020_election_role.sql supabase/functions/church-admin/consent-rules.ts supabase/functions/church-admin/authz.ts tests/consent-rules.test.mjs tests/authz.test.mjs
git diff --cached --stat
git commit -m "feat(선거관리위원회): 역할 election SQL 020 · 붙여넣기 규칙 consent-rules · 액션 여섯 권한(ocWipe 는 총괄만)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

기대: `--stat` 에 다섯 파일만.

---

### Task 5: 서버 액션 여섯 — `consent-db.ts` + `index.ts` 연결 + 개발 서버 시험 + 개발 배포

**Files:**
- Create: `supabase/functions/church-admin/consent-db.ts`
- Create: `tests/consent-db.test.mjs`(가짜 db 로 도는 순수 시험 — preflight 가 돌릴 수 있다)
- Create: `tests/consent.dev.test.mjs`(개발 서버에 대고 도는 시험)
- Modify: `supabase/functions/church-admin/index.ts` — import 줄(`import { makeDuty } from "./duty-db.ts";` 근처 · `grep -n 'from "./duty-db.ts"' …`) · `const nf = makeNf(` 다음 줄에 `const consent = makeConsent(db, audit, { allRows });` · `switch` 의 `case "eduStats":` 줄(`grep -n 'case "eduStats"' …`) 다음에 case 여섯
- Modify: `tests/server.dev.test.mjs` — `PROBE` 객체의 `featureUsage: {},` 줄 다음(`grep -n '^  featureUsage: {},' tests/server.dev.test.mjs` — 한 줄 · 그 아래 `// 새가족(1단계 · 2026-10-07)` 주석 줄 앞)에 여섯 줄

**Interfaces:**
- Consumes: Task 4 `parsePaste` · `OC_MAX_ADD` · `periodOk` · `ACTION_ROLES` · 이름 표 DB(`offering_consent_roster` · `offering_consent_records` · `oc_roster_list()` · `app_config.offeringConsent`) · `index.ts` 의 `audit(ctx, action, target, detail)` · `ctx.member.name` · `ctx.roles` · `index.ts` 의 `allRows(build)`(1000줄씩 `.range` 로 끝까지 — PostgREST max_rows 에서 조용히 잘리지 않게 · `nf-db.ts` 가 `deps.allRows` 로 받는 그 꼴).
- Produces: `makeConsent(db, audit, { allRows })` → `{ ocList, ocAdd, ocRemove, ocPaper, ocPeriod, ocWipe }` (각 `(ctx, b) => Promise<object>`) · 응답은 이름 표 그대로:
  - `ocList` `{}` → `{ ok, period:{open,close}|null, rows:[{ id, name, gu, mok, state:"app"|"paper"|"none", at, phone, phoneCheck:"same"|"diff"|"none"|"", hasApp }], counts:{ all, app, paper, none } }`
  - `ocAdd` `{ text }` → `{ ok, added, skipped, bad }` · `too-many`
  - `ocRemove` `{ id }` → `{ ok }` · `bad-id`
  - `ocPaper` `{ id, on }` → `{ ok }` · `app-done`(앱으로 낸 줄 — 표시·풀기 모두 · 읽은 뒤 그 사이 앱으로 낸 경우에도 앱 기록을 덮어쓰지 않고) · `bad-id` · `not-found`
  - `ocPeriod` `{ open, close }` → `{ ok }` · `bad-period`
  - `ocWipe` `{ confirm }` → `{ ok, removed }` · `need-confirm`
  - 감사 기록: `oc.add`(added·skipped 수) · `oc.remove`(id) · `oc.paper`(id·on) · `oc.period`(open·close) · `oc.wipe`(removed 수) — **이름·번호를 싣지 않는다**.

- [ ] **Step 1: 실패하는 시험을 쓴다 — 가짜 db 로 도는 서버 논리**

기존 `nf-rules`·`edu-db.test.mjs` 처럼 db 를 받아 쓰므로 Node 에서 가짜 db 로 돈다. `tests/consent-db.test.mjs`:

```js
// 헌금내역조회동의서(2026-12-11) — consent-db.ts 서버 논리를 가짜 db 로 본다(네트워크 없음 · preflight 가능).
//   node --experimental-strip-types --test tests/consent-db.test.mjs
// 이름·소속은 꾸민 값만(홍길동 · 김시험 · 이예시 · 믿음 99) — 공개 저장소다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeConsent } from "../supabase/functions/church-admin/consent-db.ts";

// 아주 작은 가짜 supabase 클라이언트 — 표 셋(roster · records · app_config)과 rpc oc_roster_list 만. 같은 key 를 넣으면 23505.
//   rpc 는 PostgREST 처럼 한 번에 max_rows(1000)줄까지만 준다(.limit 을 크게 줘도 조용히 잘린다) · .range(from, to) 로 쪽을 고른다 · 부른 꼴은 t.rpcCalls 에.
//   records upsert 는 { ignoreDuplicates: true } 면 ON CONFLICT DO NOTHING · t.beforeWrite 는 읽은 뒤·쓰기 전에 끼어드는 일(경합 시험).
function fakeDb(seed = {}) {
  const t = { roster: [...(seed.roster || [])], records: [...(seed.records || [])], cfg: { ...(seed.cfg || {}) }, nextId: 100,
    rpcRows: seed.rpcRows || [], rpcCalls: [], beforeWrite: null };
  const keyOf = (r) => `${r.name}|${r.gu}|${r.mok}`;
  const chain = (table) => {
    const st = { filters: [], op: null, payload: null, opts: null };
    const run = () => {
      if (table === "offering_consent_roster") {
        if (st.op === "insert") {
          if (t.roster.some((x) => keyOf(x) === keyOf(st.payload))) return { error: { code: "23505", message: "dup" } };
          t.roster.push({ id: t.nextId++, ...st.payload });
          return { error: null };
        }
        const match = (x) => st.filters.every(([c, v, k]) => (k === "gte" ? x[c] >= v : x[c] === v));
        if (st.op === "delete") {
          const gone = t.roster.filter(match);
          t.roster = t.roster.filter((x) => !match(x));
          t.records = t.records.filter((r) => t.roster.some((x) => x.id === r.roster_id));   // cascade
          return { error: null, count: gone.length };
        }
        if (st.op === "select") return { data: t.roster.filter(match), error: null };
      }
      if (table === "offering_consent_records") {
        const match = (x) => st.filters.every(([c, v]) => x[c] === v);
        if (st.op === "select") return { data: t.records.filter(match), error: null };
        if (st.op === "upsert") {
          if (t.beforeWrite) { const f = t.beforeWrite; t.beforeWrite = null; f(t); }
          const has = t.records.some((r) => r.roster_id === st.payload.roster_id);
          if (has && st.opts && st.opts.ignoreDuplicates) return { error: null };      // ON CONFLICT DO NOTHING — 있던 줄 그대로
          t.records = t.records.filter((r) => r.roster_id !== st.payload.roster_id);
          t.records.push({ ...st.payload });
          return { error: null };
        }
        if (st.op === "delete") { t.records = t.records.filter((x) => !match(x)); return { error: null }; }
      }
      if (table === "app_config") {
        const key = (st.filters.find(([c]) => c === "key") || [])[1];
        if (st.op === "select") return { data: key in t.cfg ? { value: t.cfg[key] } : null, error: null };
        if (st.op === "upsert") { t.cfg[st.payload.key] = st.payload.value; return { error: null }; }
        if (st.op === "delete") { delete t.cfg[key]; return { error: null }; }
      }
      throw new Error("가짜 db 가 모르는 호출: " + table + " " + st.op);
    };
    const q = {
      select() { st.op = st.op || "select"; return q; },
      insert(p) { st.op = "insert"; st.payload = p; return q; },
      upsert(p, o) { st.op = "upsert"; st.payload = p; st.opts = o || null; return q; },
      delete(o) { st.op = "delete"; st.opts = o; return q; },
      eq(c, v) { st.filters.push([c, v, "eq"]); return q; },
      gte(c, v) { st.filters.push([c, v, "gte"]); return q; },
      maybeSingle() { return Promise.resolve(run()); },
      then(res, rej) { return Promise.resolve(run()).then(res, rej); },
    };
    return q;
  };
  const rpc = (name) => {
    const call = { name, order: null, range: null };
    t.rpcCalls.push(call);
    const q = {
      order(col) { call.order = col; return q; },
      range(a, b) { call.range = [a, b]; return q; },
      then(res, rej) {
        if (name !== "oc_roster_list") return Promise.resolve({ data: null, error: { message: "no rpc" } }).then(res, rej);
        const [a, b] = call.range || [0, Infinity];
        return Promise.resolve({ data: t.rpcRows.slice(a, Math.min(b + 1, a + 1000)), error: null }).then(res, rej);
      },
    };
    return q;
  };
  return { t, from: (table) => chain(table), rpc };
}
// index.ts 의 allRows 와 같은 꼴 — 1000줄씩 .range 로 빈 쪽이 나올 때까지(makeConsent 는 이것을 deps 로 받는다 · nf-db.ts 와 같은 꼴)
const deps = {
  allRows: async (build) => {
    const out = [];
    for (let from = 0, guard = 0; guard < 100; guard++) {
      const { data, error } = await build().range(from, from + 999);
      if (error) throw error;
      const got = data ?? [];
      if (!got.length) return out;
      out.push(...got);
      from += got.length;
    }
    throw new Error("too-many-pages");
  },
};
const logs = [];
const audit = async (ctx, action, target, detail = {}) => { logs.push({ action, target, detail }); };
const ctx = { roles: ["election"], member: { id: "m1", name: "시험담당" } };

test("ocAdd — 머리글·빈 줄은 건너뛰고 더한다 · 같은 줄은 건너뜀으로 센다 · 틀린 줄은 bad", async () => {
  const db = fakeDb(); const c = makeConsent(db, audit, deps);
  const r = await c.ocAdd(ctx, { text: "성명\t교구\t목장\n홍길동\t믿음\t99\n김시험\t믿음\t98\n홍길동\t믿음\t99\n\n나쁜줄\t믿음" });
  assert.deepEqual([r.ok, r.added, r.skipped], [true, 2, 1]);
  assert.deepEqual(r.bad.map((b) => b.line), [6]);
  assert.equal(db.t.roster.length, 2);
  const log = logs.at(-1);
  assert.equal(log.action, "oc.add");
  assert.deepEqual(log.detail, { added: 2, skipped: 1, bad: 1 });   // 이름이 기록에 없다
});

test("ocAdd — 500줄을 넘으면 too-many · 아무것도 더하지 않는다", async () => {
  const db = fakeDb(); const c = makeConsent(db, audit, deps);
  const text = Array.from({ length: 501 }, (_, i) => `시험${i}\t믿음\t${i + 1}`).join("\n");
  const r = await c.ocAdd(ctx, { text });
  assert.deepEqual([r.ok, r.error], [false, "too-many"]);
  assert.equal(db.t.roster.length, 0);
});

test("ocAdd — 글이 비었으면 아무것도 안 하고 기록도 안 남긴다", async () => {
  const db = fakeDb(); const c = makeConsent(db, audit, deps); const n = logs.length;
  const r = await c.ocAdd(ctx, { text: "  \n " });
  assert.deepEqual([r.ok, r.added, r.skipped, r.bad], [true, 0, 0, []]);
  assert.equal(logs.length, n);
});

test("ocList — 상태·셈 · 기간 · 응답에 user_id·교적 번호가 없다", async () => {
  const db = fakeDb({
    cfg: { offeringConsent: { open: "2026-12-14", close: "2026-12-31" } },
    rpcRows: [
      { id: 1, name: "홍길동", gu: "믿음", mok: "99", via: "app", phone: "010-1234-5678", submitted_at: "2026-12-15T01:02:03Z", has_app: true, phone_check: "same" },
      { id: 2, name: "김시험", gu: "믿음", mok: "98", via: "paper", phone: "", submitted_at: "2026-12-16T00:00:00Z", has_app: false, phone_check: "" },
      { id: 3, name: "이예시", gu: "믿음", mok: "97", via: null, phone: "", submitted_at: null, has_app: true, phone_check: "" },
    ],
  });
  const r = await makeConsent(db, audit, deps).ocList(ctx, {});
  assert.equal(r.ok, true);
  assert.deepEqual(r.period, { open: "2026-12-14", close: "2026-12-31" });
  assert.deepEqual(r.counts, { all: 3, app: 1, paper: 1, none: 1 });
  assert.deepEqual(r.rows.map((x) => x.state), ["app", "paper", "none"]);
  assert.equal(r.rows[0].phoneCheck, "same");
  assert.equal(r.rows[0].hasApp, true);
  assert.equal(r.rows[2].at, "");
  assert.ok(!/user_id|phone_digits|church/.test(JSON.stringify(r)));
});

test("ocList — 명단이 1000줄을 넘어도 모두 받는다(PostgREST max_rows 에서 조용히 잘리지 않게 deps.allRows 로 id 차례 쪽 넘기기)", async () => {
  const rpcRows = Array.from({ length: 2345 }, (_, i) => ({ id: i + 1, name: `시험${i}`, gu: "믿음", mok: String(i + 1),
    via: i < 5 ? "paper" : null, phone: "", submitted_at: i < 5 ? "2026-12-16T00:00:00Z" : null, has_app: false, phone_check: "" }));
  const db = fakeDb({ rpcRows });
  const r = await makeConsent(db, audit, deps).ocList(ctx, {});
  assert.equal(r.rows.length, 2345);
  assert.deepEqual(r.counts, { all: 2345, app: 0, paper: 5, none: 2340 });
  assert.equal(r.rows.at(-1).id, 2345);
  assert.deepEqual(db.t.rpcCalls.map((x) => [x.name, x.order, x.range]), [
    ["oc_roster_list", "id", [0, 999]], ["oc_roster_list", "id", [1000, 1999]],
    ["oc_roster_list", "id", [2000, 2999]], ["oc_roster_list", "id", [2345, 3344]],
  ]);
});

test("ocList — 기간이 없거나 이상하면 period 는 null", async () => {
  for (const v of [undefined, { open: "x", close: "y" }, "문자열", { open: "2026-12-31", close: "2026-12-14" }]) {
    const db = fakeDb({ cfg: v === undefined ? {} : { offeringConsent: v } });
    assert.equal((await makeConsent(db, audit, deps).ocList(ctx, {})).period, null);
  }
});

test("ocPaper — 종이로 받음 표시 · 풀기 · 앱으로 낸 줄은 app-done", async () => {
  const db = fakeDb({ roster: [{ id: 1, name: "홍길동", gu: "믿음", mok: "99" }, { id: 2, name: "김시험", gu: "믿음", mok: "98" }],
    records: [{ roster_id: 2, via: "app", phone: "010-0000-0000", form_ver: "v1", by_key: "x", submitted_at: "t" }] });
  const c = makeConsent(db, audit, deps);
  assert.deepEqual(await c.ocPaper(ctx, { id: 1, on: true }), { ok: true });
  assert.equal(db.t.records.find((r) => r.roster_id === 1).via, "paper");
  assert.equal(db.t.records.find((r) => r.roster_id === 1).form_ver, "paper");
  assert.deepEqual(await c.ocPaper(ctx, { id: 1, on: false }), { ok: true });
  assert.equal(db.t.records.some((r) => r.roster_id === 1), false);
  const app = await c.ocPaper(ctx, { id: 2, on: true });
  assert.deepEqual([app.ok, app.error], [false, "app-done"]);
  const off = await c.ocPaper(ctx, { id: 2, on: false });
  assert.deepEqual([off.ok, off.error], [false, "app-done"]);          // 종이 풀기도 앱으로 낸 줄에는 안 된다
  assert.equal(db.t.records.find((r) => r.roster_id === 2).via, "app");
  assert.equal((await c.ocPaper(ctx, { id: 999, on: true })).error, "not-found");
  assert.equal((await c.ocPaper(ctx, { id: "abc", on: true })).error, "bad-id");
});

test("ocPaper — 읽은 뒤·쓰기 전에 앱으로 낸 기록이 생겨도 덮어쓰지 않는다(ON CONFLICT DO NOTHING 뒤 다시 읽어 app-done · 기록 안 남김)", async () => {
  const appRec = { roster_id: 1, via: "app", phone: "010-1234-5678", form_ver: "2026-12-v1", by_key: "k", submitted_at: "2026-12-15T06:25:00Z" };
  const db = fakeDb({ roster: [{ id: 1, name: "홍길동", gu: "믿음", mok: "99" }] });
  db.t.beforeWrite = (t) => t.records.push({ ...appRec });
  const n = logs.length;
  const r = await makeConsent(db, audit, deps).ocPaper(ctx, { id: 1, on: true });
  assert.deepEqual([r.ok, r.error], [false, "app-done"]);
  assert.deepEqual(db.t.records, [appRec]);            // 앱 기록(번호·시각) 그대로
  assert.equal(logs.length, n);                         // 바뀐 것이 없으니 기록도 없다
});

test("ocRemove — 그 줄과 동의 기록(cascade)이 사라진다 · 없는 줄·틀린 id", async () => {
  const db = fakeDb({ roster: [{ id: 1, name: "홍길동", gu: "믿음", mok: "99" }], records: [{ roster_id: 1, via: "paper" }] });
  const c = makeConsent(db, audit, deps);
  assert.deepEqual(await c.ocRemove(ctx, { id: 1 }), { ok: true });
  assert.equal(db.t.roster.length, 0); assert.equal(db.t.records.length, 0);
  assert.equal((await c.ocRemove(ctx, { id: 0 })).error, "bad-id");
  assert.equal((await c.ocRemove(ctx, { id: -3 })).error, "bad-id");
});

test("ocPeriod — 틀린 날짜는 bad-period · 저장은 offeringConsent 키만(다른 칸은 그대로)", async () => {
  const db = fakeDb({ cfg: { offeringConsent: { open: "2026-12-01", close: "2026-12-02", memo: "keep" }, other: { a: 1 } } });
  const c = makeConsent(db, audit, deps);
  assert.equal((await c.ocPeriod(ctx, { open: "2026-12-31", close: "2026-12-14" })).error, "bad-period");
  assert.deepEqual(await c.ocPeriod(ctx, { open: "2026-12-14", close: "2026-12-31" }), { ok: true });
  assert.deepEqual(db.t.cfg.offeringConsent, { open: "2026-12-14", close: "2026-12-31", memo: "keep" });
  assert.deepEqual(db.t.cfg.other, { a: 1 });
});

test("ocWipe — 「지움」이 아니면 need-confirm(아무것도 안 지운다) · 맞으면 명단·기간 모두", async () => {
  const db = fakeDb({ roster: [{ id: 1, name: "홍길동", gu: "믿음", mok: "99" }, { id: 2, name: "김시험", gu: "믿음", mok: "98" }],
    records: [{ roster_id: 1, via: "paper" }], cfg: { offeringConsent: { open: "2026-12-14", close: "2026-12-31" }, other: 1 } });
  const c = makeConsent(db, audit, deps);
  for (const bad of ["", "지워", " 지움 ", undefined, "지움지움"]) {
    const r = await c.ocWipe({ roles: ["super"], member: { id: "m" } }, { confirm: bad });
    assert.deepEqual([r.ok, r.error], [false, "need-confirm"], String(bad));
  }
  assert.equal(db.t.roster.length, 2);
  const r = await c.ocWipe({ roles: ["super"], member: { id: "m" } }, { confirm: "지움" });
  assert.deepEqual([r.ok, r.removed], [true, 2]);
  assert.equal(db.t.roster.length, 0); assert.equal(db.t.records.length, 0);
  assert.equal("offeringConsent" in db.t.cfg, false);
  assert.equal(db.t.cfg.other, 1);
  assert.deepEqual(logs.at(-1), { action: "oc.wipe", target: "", detail: { removed: 2 } });
});
```

- [ ] **Step 2: 돌려서 실패를 확인한다**

```bash
node --experimental-strip-types --test tests/consent-db.test.mjs 2>&1 | grep -E "ERR_MODULE_NOT_FOUND|^# (pass|fail)"
```

기대: `# Error [ERR_MODULE_NOT_FOUND]: Cannot find module '…consent-db.ts' …` 줄 · `# pass 0` · `# fail 1` — 아직 파일이 없어 시험 파일째 실패.

- [ ] **Step 3: `consent-db.ts` 를 구현한다**

`supabase/functions/church-admin/consent-db.ts`:

```ts
// 헌금내역조회동의서(2026-12-11 · 설계 성경암송 docs/superpowers/specs/2026-12-11-offering-consent-design.md §6) — 명단·현황 액션 여섯.
//   규칙(붙여넣기 나누기·기간 검사)은 consent-rules.ts(순수). index.ts 의 switch 가 makeConsent(...) 의 함수를 부른다.
// ⚠️ 표·SQL 함수는 성경암송 supabase/offering_consent.sql 의 것 — 여기서 칸·제약·RLS 를 바꾸지 않는다(서비스 키로 읽고 쓴다).
//    명단에 넣을 때 name·gu·mok 만 준다 — key 는 DB 트리거(oc_roster_set_key)가 oc_key 로 채운다(여기서 줄이지 않는다 · 같은 key 는 23505 → 건너뜀).
// ⚠️ 응답에 user_id·교적 번호를 싣지 않는다 — 교적 대조는 SQL oc_roster_list() 가 'same'/'diff'/'none' 글자만 준다.
// ⚠️ 기록(audit) detail 에 이름·번호를 싣지 않는다(줄 id·수만).
// ⚠️ npm import 를 두지 않는다 — db(supabase 클라이언트)를 받아 쓴다(Node 시험이 이 파일을 import 할 수 있게).
// ⚠️ 문(authz.ts): 다섯은 election · ocWipe 만 super. 여기서도 ocWipe 는 한 번 더 확인 글(「지움」)을 본다.
// ⚠️ oc_roster_list() 는 deps.allRows(index.ts — 1000줄씩 .range 로 끝까지 · id 차례)로 받는다. PostgREST 는 max_rows(1000)를 넘는 줄을
//    오류 없이 잘라 버린다(.limit 을 크게 줘도 못 막는다) — 명단이 1000명을 넘으면 셈·엑셀에서 사람이 조용히 빠진다.
// ⚠️ ocPaper 는 앱으로 낸 기록을 덮어쓰지 않는다 — 넣기는 ON CONFLICT DO NOTHING(ignoreDuplicates) 뒤 다시 읽어 앱이면 app-done · 풀기는 via='paper' 줄만 지운다.
import { OC_MAX_ADD, parsePaste, periodOk } from "./consent-rules.ts";

type Db = any;
type Audit = (ctx: any, action: string, target: string, detail?: Record<string, unknown>) => Promise<void>;
type Fail = { ok: false; error: string };

const CFG_KEY = "offeringConsent";
const BAD_ID: Fail = { ok: false, error: "bad-id" };
const APP_DONE: Fail = { ok: false, error: "app-done" };
const WIPE_WORD = "지움";
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const idOf = (v: unknown): number => {
  const n = typeof v === "number" ? v : typeof v === "string" && /^\d+$/.test(v) ? Number(v) : NaN;
  return Number.isSafeInteger(n) && n > 0 ? n : 0;
};

// deps — allRows: 1,000줄 쪽 넘기기(index.ts · nf-db.ts 와 같은 꼴)
export function makeConsent(db: Db, audit: Audit, deps: { allRows: (build: () => any) => Promise<any[]> }) {
  // 저장된 기간 — 꼴이 이상하면 null(「모름」과 같이 취급 · 화면은 기간 없음으로 그린다)
  async function readPeriodRaw(): Promise<any | null> {
    const { data, error } = await db.from("app_config").select("value").eq("key", CFG_KEY).maybeSingle();
    if (error) throw error;
    return data ? data.value : null;
  }
  const periodOf = (v: any): { open: string; close: string } | null =>
    v && typeof v === "object" && typeof v.open === "string" && typeof v.close === "string" && DATE_RE.test(v.open) && DATE_RE.test(v.close) && periodOk(v.open, v.close)
      ? { open: v.open, close: v.close } : null;

  // ---------- 읽기 ----------
  async function ocList(_ctx: any, _b: any) {
    // 명단이 1000줄을 넘어도 모두 — max_rows 에서 조용히 잘리지 않게 쪽 넘기기(쪽 사이 차례가 흔들리지 않게 id 순)
    const data = await deps.allRows(() => db.rpc("oc_roster_list").order("id", { ascending: true }));
    const rows = data.map((r: any) => ({
      id: r.id, name: r.name, gu: r.gu, mok: r.mok,
      state: r.via === "app" ? "app" : r.via === "paper" ? "paper" : "none",
      at: r.submitted_at ?? "",
      phone: r.via === "app" ? (r.phone ?? "") : "",
      phoneCheck: r.via === "app" && ["same", "diff", "none"].includes(r.phone_check) ? r.phone_check : "",
      hasApp: !!r.has_app,
    }));
    const counts = { all: rows.length, app: 0, paper: 0, none: 0 };
    for (const r of rows) counts[r.state as "app" | "paper" | "none"]++;
    return { ok: true, period: periodOf(await readPeriodRaw()), rows, counts };
  }

  // ---------- 명단에 더하기 ----------
  async function ocAdd(ctx: any, b: any) {
    const { rows, bad } = parsePaste(String(b?.text ?? ""));
    if (rows.length > OC_MAX_ADD) return { ok: false, error: "too-many" };
    let added = 0, skipped = 0;
    // 같은 열쇠(oc_key)는 unique 위반(23505) → 건너뜀. 20줄씩 나란히 넣는다.
    for (let i = 0; i < rows.length; i += 20) {
      const part = rows.slice(i, i + 20);
      const res = await Promise.all(part.map((r) => db.from("offering_consent_roster").insert({ name: r.name, gu: r.gu, mok: r.mok })));
      for (const x of res) {
        if (!x.error) added++;
        else if (x.error.code === "23505") skipped++;
        else throw x.error;
      }
    }
    if (rows.length || bad.length) await audit(ctx, "oc.add", "", { added, skipped, bad: bad.length });
    return { ok: true, added, skipped, bad };
  }

  // ---------- 한 줄 빼기 — 동의 기록은 cascade 로 함께 ----------
  async function ocRemove(ctx: any, b: any) {
    const id = idOf(b?.id);
    if (!id) return BAD_ID;
    const { error } = await db.from("offering_consent_roster").delete().eq("id", id);
    if (error) throw error;
    await audit(ctx, "oc.remove", String(id), {});
    return { ok: true };
  }

  // ---------- 종이로 받음 표시 · 풀기 — 앱으로 낸 줄에는 안 된다 ----------
  async function ocPaper(ctx: any, b: any) {
    const id = idOf(b?.id);
    if (!id) return BAD_ID;
    const on = b?.on === true;
    const { data: ro, error: e1 } = await db.from("offering_consent_roster").select("id").eq("id", id);
    if (e1) throw e1;
    if (!ro || !ro.length) return { ok: false, error: "not-found" };
    const { data: rec, error: e2 } = await db.from("offering_consent_records").select("via").eq("roster_id", id);
    if (e2) throw e2;
    if (rec && rec.some((r: any) => r.via === "app")) return APP_DONE;
    if (on) {
      const { error } = await db.from("offering_consent_records").upsert(
        { roster_id: id, via: "paper", phone: "", form_ver: "paper", by_key: String(ctx?.member?.name ?? "").slice(0, 30), submitted_at: new Date().toISOString() },
        { onConflict: "roster_id", ignoreDuplicates: true });   // ON CONFLICT DO NOTHING — 위에서 읽은 뒤 그 사이 앱으로 낸 기록이 생겨도 덮어쓰지 않는다(이미 종이면 처음 표시 그대로)
      if (error) throw error;
      const { data: now, error: e3 } = await db.from("offering_consent_records").select("via").eq("roster_id", id);
      if (e3) throw e3;
      if (now && now.some((r: any) => r.via === "app")) return APP_DONE;   // 그 사이 앱으로 냈다 — 바꾼 것이 없으니 기록도 안 남긴다
    } else {
      // 종이 표시만 지운다(via='paper') — 앱 기록은 이 줄로 지워지지 않는다
      const { error } = await db.from("offering_consent_records").delete().eq("roster_id", id).eq("via", "paper");
      if (error) throw error;
    }
    await audit(ctx, "oc.paper", String(id), { on });
    return { ok: true };
  }

  // ---------- 받는 기간 — 저장 직전 다시 읽고 이 키만(남의 값은 그대로) ----------
  async function ocPeriod(ctx: any, b: any) {
    const open = typeof b?.open === "string" ? b.open : "";
    const close = typeof b?.close === "string" ? b.close : "";
    if (!periodOk(open, close)) return { ok: false, error: "bad-period" };
    const old = await readPeriodRaw();
    const base = old && typeof old === "object" && !Array.isArray(old) ? old : {};
    const { error } = await db.from("app_config").upsert(
      { key: CFG_KEY, value: { ...base, open, close }, updated_at: new Date().toISOString() }, { onConflict: "key" });
    if (error) throw error;
    await audit(ctx, "oc.period", "", { open, close });
    return { ok: true };
  }

  // ---------- 기록 모두 지우기 — 총괄만(authz.ts) · 「지움」을 쳐야 ----------
  async function ocWipe(ctx: any, b: any) {
    if (b?.confirm !== WIPE_WORD) return { ok: false, error: "need-confirm" };
    const { error, count } = await db.from("offering_consent_roster").delete({ count: "exact" }).gte("id", 0);
    if (error) throw error;
    const { error: e2 } = await db.from("app_config").delete().eq("key", CFG_KEY);
    if (e2) throw e2;
    const removed = count ?? 0;
    await audit(ctx, "oc.wipe", "", { removed });
    return { ok: true, removed };
  }

  return { ocList, ocAdd, ocRemove, ocPaper, ocPeriod, ocWipe };
}
```

(Step 1 의 가짜 db 는 PostgREST 처럼 `rpc` 가 한 번에 1000줄까지만 주고 `.order`·`.range` 를 받는다 — `ocList` 가 `deps.allRows` 로 쪽을 넘기지 않으면 「1000줄을 넘어도」 시험이 `2345 !== 1000` 으로 깨진다. 가짜 `upsert` 는 `ignoreDuplicates` 를 지키므로 `ocPaper` 가 앱 기록을 덮어쓰면 경합 시험이 깨진다.)

- [ ] **Step 4: 통과를 확인한다**

```bash
node --experimental-strip-types --test tests/consent-db.test.mjs tests/consent-rules.test.mjs 2>&1 | grep -E "^# (pass|fail)"
```

기대: `# pass 19` · `# fail 0`(consent-db 11 + consent-rules 8).

- [ ] **Step 5: `index.ts` 에 연결한다**

세 곳. 먼저 위치를 찾는다:

```bash
grep -n 'from "./duty-db.ts"' supabase/functions/church-admin/index.ts
grep -n '^const nf = makeNf' supabase/functions/church-admin/index.ts
grep -n 'case "eduStats"' supabase/functions/church-admin/index.ts
```

1. `import { makeDuty } from "./duty-db.ts";` 다음 줄에 `import { makeConsent } from "./consent-db.ts";`
2. `const nf = makeNf(db, audit, { … });` 다음 줄에:

```ts
// 헌금내역조회동의서(2026-12-11 · consent-db.ts) — 명단·현황. 표·함수는 성경암송 supabase/offering_consent.sql 의 것.
//   allRows = 1000줄 쪽 넘기기(명단이 PostgREST max_rows 에서 조용히 잘리지 않게 — nf 와 같은 꼴)
const consent = makeConsent(db, audit, { allRows });
```

3. `case "eduStats": … ;` 줄 다음에:

```ts
      // 📝 헌금내역조회동의서(2026-12-11 · 역할 election · ocWipe 만 super — authz.ts)
      case "ocList":          return json(await consent.ocList(ctx, b));
      case "ocAdd":           return json(await consent.ocAdd(ctx, b));
      case "ocRemove":        return json(await consent.ocRemove(ctx, b));
      case "ocPaper":         return json(await consent.ocPaper(ctx, b));
      case "ocPeriod":        return json(await consent.ocPeriod(ctx, b));
      case "ocWipe":          return json(await consent.ocWipe(ctx, b));
```

(`ctx`·`b`·`json` 는 이웃 case 가 쓰는 이름 그대로다 — 이웃 줄 `case "eduStats": return json(await edu.eduStats(ctx, b));` 와 같은 꼴.)

- [ ] **Step 6: `server.dev.test.mjs` 의 PROBE 에 여섯 줄**

```bash
grep -n '^  featureUsage: {},' tests/server.dev.test.mjs     # 한 줄 — 그 바로 아래가 `// 새가족(1단계 · 2026-10-07) …` 주석 줄
```

`PROBE` 객체 안 `featureUsage: {},` 줄 **다음**, `// 새가족(1단계 · 2026-10-07)` 주석 줄 **앞**에 넣는다(새가족 주석이 새가족 줄들 바로 위에 그대로 남게) — **아무것도 쓰지 않는 입력**이어야 한다(권한 통과한 분이 불러도 틀린 입력으로 멈춘다):

```js
  // 헌금내역조회동의서(2026-12-11) — 읽기거나 틀린 입력(bad-id · bad-period · need-confirm)이라 아무것도 쓰지도 기록하지도 않는다
  ocList: {},
  ocAdd: { text: "" },                                             // 빈 글 — 더하지도 기록하지도 않는다
  ocRemove: { id: 0 },                                             // bad-id
  ocPaper: { id: 0, on: true },                                    // bad-id
  ocPeriod: { open: "", close: "" },                               // bad-period
  ocWipe: { confirm: "" },                                         // need-confirm — 지우지 않는다
```

- [ ] **Step 7: 개발 서버 시험을 쓴다**

`tests/consent.dev.test.mjs` — `tests/ministry-stats.dev.test.mjs` 와 같은 뼈대(사용자 만들기·정리). 개발에 Task 1 SQL(`offering_consent.sql`)과 Task 4 의 `020` 이 들어가 있어야 한다. 시험 줄은 이름 앞에 `ca-oc-` 를 붙여 정리 때 그것만 지운다(개발 명단에 남이 넣은 줄이 있어도 건드리지 않는다).

```js
// 헌금내역조회동의서(2026-12-11) — 개발 서버에 대고 도는 시험. 네트워크와 개발 비밀 키가 필요해 preflight 에는 넣지 않는다(이름의 .dev.).
//   set -a; . ~/.church-admin/dev.env; set +a
//   node --experimental-strip-types --test tests/consent.dev.test.mjs
// 하는 일: 선거관리위원회(election) 한 분 · 총괄(super) 한 분 · 역할 없는 분 한 분(이메일 로그인 ca-test-oc-…@example.test)을 만들고
//   ① 문(역할 없는 분 403 · election 은 다섯만 · ocWipe 는 election 403 · 총괄만 need-confirm 까지)
//   ② 더하기→목록→종이로 받음→풀기→앱으로 낸 줄은 app-done→빼기 한 바퀴 ③ 기간 저장(다른 키는 그대로) ④ 응답에 user_id 글자 없음.
//   끝나면(실패해도) 시험 줄(이름 ca-oc-…)·기간(원래 값으로)·시험 담당자의 바꾼 기록(admin_audit)·역할·담당자·auth 사용자를 지운다. ocWipe 는 진짜로 부르지 않는다(개발 명단 전체가 지워진다).
// ⚠️ 키·비밀번호를 찍지 않는다. 개발(ktpwthwqzgcqcrmsafdo)에만 돈다. 성경암송 supabase/offering_consent.sql · SQL 020 이 개발에 들어가 있어야 한다.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

const URL_ = process.env.DEV_URL, ANON = process.env.DEV_ANON, SERVICE = process.env.DEV_SERVICE_KEY;
if (!URL_ || !URL_.includes("ktpwthwqzgcqcrmsafdo")) throw new Error("개발 프로젝트(ktpwthwqzgcqcrmsafdo)에만 돌린다 — dev.env 를 확인할 것");
if (!ANON || !SERVICE) throw new Error("DEV_ANON·DEV_SERVICE_KEY 가 없다");

const FN = URL_ + "/functions/v1/church-admin";
const svc = { apikey: SERVICE, "Content-Type": "application/json",
  ...(SERVICE.startsWith("sb_secret_") ? {} : { Authorization: "Bearer " + SERVICE }) };
const STAMP = Date.now();
const TAG = "ca-test-oc-";
const NAME = "ca-oc-" + STAMP;     // 시험 줄 이름 앞

async function body(res) { const t = await res.text(); try { return JSON.parse(t); } catch { return { raw: t.slice(0, 200) }; } }
async function rest(path, method = "GET", data, prefer = "return=representation") {
  const r = await fetch(URL_ + "/rest/v1/" + path, { method, headers: { ...svc, Prefer: prefer }, body: data ? JSON.stringify(data) : undefined });
  const x = await body(r);
  assert.ok(r.ok, path + " " + r.status + " " + JSON.stringify(x).slice(0, 200));
  return x;
}
const made = { users: [], members: [] };
async function makeUser(label, roles) {
  const email = `${TAG}${label}-${STAMP}@example.test`, password = "T" + STAMP + "!x";
  const u = await body(await fetch(URL_ + "/auth/v1/admin/users", { method: "POST", headers: svc, body: JSON.stringify({ email, password, email_confirm: true }) }));
  assert.ok(u.id, "사용자 만들기 실패");
  made.users.push(u.id);
  const s = await body(await fetch(URL_ + "/auth/v1/token?grant_type=password", { method: "POST",
    headers: { apikey: ANON, "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) }));
  assert.ok(s.access_token, "로그인 실패");
  const [m] = await rest("admin_members", "POST", { auth_user_id: u.id, name: `시험-${label}`, gu: "사랑", mok: "1", status: "active" });
  made.members.push(m.id);
  for (const role_id of roles) await rest("admin_role_grants", "POST", { member_id: m.id, role_id });
  return s.access_token;
}
async function call(token, action, extra = {}) {
  const r = await fetch(FN, { method: "POST", headers: { "Content-Type": "application/json", apikey: ANON, Authorization: "Bearer " + token },
    body: JSON.stringify({ ...extra, action }) });
  return { status: r.status, body: await body(r) };
}

const who = {};
let oldPeriod;   // undefined = 시험 전에 없었다
before(async () => {
  who.election = await makeUser("el", ["election"]);
  who.super = await makeUser("su", ["super"]);
  who.none = await makeUser("none", []);
  const cfg = await rest("app_config?key=eq.offeringConsent&select=value");
  oldPeriod = cfg.length ? cfg[0].value : undefined;
});
after(async () => {
  await rest(`offering_consent_roster?name=like.${NAME}*`, "DELETE", undefined, "return=minimal");   // 기록은 cascade
  if (oldPeriod === undefined) await rest("app_config?key=eq.offeringConsent", "DELETE", undefined, "return=minimal");
  else await rest("app_config?on_conflict=key", "POST", { key: "offeringConsent", value: oldPeriod }, "resolution=merge-duplicates,return=minimal");
  if (made.members.length) {
    const ids = made.members.join(",");
    // 바꾼 기록(oc.*)을 먼저 — admin_audit.member_id 는 on delete set null 이라 담당자를 먼저 지우면 주인 없는 줄이 개발에 쌓인다
    await rest(`admin_audit?member_id=in.(${ids})`, "DELETE", undefined, "return=minimal");
    await rest(`admin_role_grants?member_id=in.(${ids})`, "DELETE", undefined, "return=minimal");
    await rest(`admin_members?id=in.(${ids})`, "DELETE", undefined, "return=minimal");
  }
  for (const id of made.users) await fetch(URL_ + "/auth/v1/admin/users/" + id, { method: "DELETE", headers: svc });
});

test("문 — 역할 없는 분은 막히고 election 은 다섯을 본다 · ocWipe 는 election 도 403", async () => {
  for (const a of ["ocList", "ocAdd", "ocRemove", "ocPaper", "ocPeriod", "ocWipe"]) {
    const r = await call(who.none, a, {});
    assert.deepEqual([r.status, r.body.error], [403, "forbidden"], a);
  }
  const ok = await call(who.election, "ocList");
  assert.equal(ok.status, 200, JSON.stringify(ok.body).slice(0, 200));
  assert.equal(ok.body.ok, true);
  const wipe = await call(who.election, "ocWipe", { confirm: "지움" });
  assert.deepEqual([wipe.status, wipe.body.error], [403, "forbidden"]);        // 「지움」을 쳐도 election 만으로는 안 된다
  const sw = await call(who.super, "ocWipe", { confirm: "" });                 // 총괄은 문을 지나고 확인 글에서 멈춘다 — 지우지 않는다
  assert.deepEqual([sw.status, sw.body.ok, sw.body.error], [200, false, "need-confirm"]);
});

test("한 바퀴 — 더하기 → 목록 → 종이로 받음 → 풀기 → 앱으로 낸 줄은 app-done → 빼기", async () => {
  const text = `성명\t교구\t목장\n${NAME}가\t믿음교구\t99목장\n${NAME}나\t믿음\t98\n${NAME}가\t믿음\t099\n나쁜줄\t믿음`;
  const add = await call(who.election, "ocAdd", { text });
  assert.equal(add.status, 200, JSON.stringify(add.body).slice(0, 200));
  assert.deepEqual([add.body.added, add.body.skipped, add.body.bad.length], [2, 1, 1]);   // 「믿음교구/99목장」 = 「믿음/099」 → 같은 줄(oc_key)

  const list = await call(who.election, "ocList");
  const mine = list.body.rows.filter((r) => r.name.startsWith(NAME));
  assert.equal(mine.length, 2);
  assert.ok(mine.every((r) => r.state === "none" && r.at === "" && typeof r.hasApp === "boolean"));
  assert.ok(!/user_id/.test(JSON.stringify(list.body)));
  assert.equal(list.body.counts.all, list.body.counts.app + list.body.counts.paper + list.body.counts.none);
  const [a, b] = mine;

  assert.deepEqual((await call(who.election, "ocPaper", { id: a.id, on: true })).body, { ok: true });
  const after1 = (await call(who.election, "ocList")).body.rows.find((r) => r.id === a.id);
  assert.equal(after1.state, "paper");
  assert.ok(after1.at);
  assert.deepEqual((await call(who.election, "ocPaper", { id: a.id, on: false })).body, { ok: true });
  assert.equal((await call(who.election, "ocList")).body.rows.find((r) => r.id === a.id).state, "none");

  // 앱으로 낸 줄은(서비스 키로 한 줄 만들어) 종이 표시·풀기가 안 된다
  await rest("offering_consent_records", "POST", { roster_id: b.id, via: "app", phone: "010-1234-5678", form_ver: "test", by_key: "ca-oc-test" }, "return=minimal");
  const appRow = (await call(who.election, "ocList")).body.rows.find((r) => r.id === b.id);
  assert.deepEqual([appRow.state, appRow.phone], ["app", "010-1234-5678"]);
  assert.ok(["same", "diff", "none"].includes(appRow.phoneCheck));
  assert.equal((await call(who.election, "ocPaper", { id: b.id, on: true })).body.error, "app-done");
  assert.equal((await call(who.election, "ocPaper", { id: b.id, on: false })).body.error, "app-done");

  assert.deepEqual((await call(who.election, "ocRemove", { id: b.id })).body, { ok: true });
  assert.equal((await call(who.election, "ocList")).body.rows.some((r) => r.id === b.id), false);
  const rec = await rest(`offering_consent_records?roster_id=eq.${b.id}&select=roster_id`);
  assert.equal(rec.length, 0);                                                   // 기록도 함께(cascade)
  assert.equal((await call(who.election, "ocRemove", { id: 0 })).body.error, "bad-id");
});

test("받는 기간 — 틀리면 bad-period · 맞으면 목록에 · 다른 키는 그대로", async () => {
  assert.equal((await call(who.election, "ocPeriod", { open: "2026-12-31", close: "2026-12-14" })).body.error, "bad-period");
  assert.deepEqual((await call(who.election, "ocPeriod", { open: "2026-12-14", close: "2026-12-31" })).body, { ok: true });
  assert.deepEqual((await call(who.election, "ocList")).body.period, { open: "2026-12-14", close: "2026-12-31" });
  const row = await rest("app_config?key=eq.offeringConsent&select=value");
  assert.equal(row[0].value.open, "2026-12-14");
});

test("바꾼 기록 — 이번 시험 담당자의 oc.* 이 남고 이름·번호가 없다", async () => {
  const rows = await rest(`admin_audit?member_id=in.(${made.members.join(",")})&action=like.oc.*&order=at.desc&limit=20&select=action,target,detail`);
  assert.ok(rows.some((r) => r.action === "oc.add"));
  assert.ok(rows.some((r) => r.action === "oc.paper"));
  assert.ok(rows.some((r) => r.action === "oc.period"));
  assert.ok(!JSON.stringify(rows).includes(NAME), "기록에 이름이 들어갔다");
  assert.ok(!/010-/.test(JSON.stringify(rows)));
});
```

(`admin_audit` 칸은 `id · at · member_id(admin_members — on delete set null) · action · target · detail` 이다 — `supabase/sql/001_admin_tables.sql`. 앞선 실행이 남긴 `oc.*` 줄로 통과하지 않게 이번 시험 담당자(`made.members`)의 줄만 보고, `after()` 가 그 줄을 담당자보다 먼저 지운다 — `tests/attendance.dev.test.mjs` 의 정리와 같은 꼴.)

- [ ] **Step 8: 개발에 배포한다**

```bash
cd /c/Projects/church-admin/.worktrees/consent
git add -- supabase/functions/church-admin/consent-db.ts supabase/functions/church-admin/index.ts tests/consent-db.test.mjs tests/consent.dev.test.mjs tests/server.dev.test.mjs
git commit -m "feat(선거관리위원회): 서버 액션 여섯 ocList·ocAdd·ocRemove·ocPaper·ocPeriod·ocWipe — consent-db.ts · index.ts 연결 · 시험

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
python tools/deploy-fn.py church-admin --dev --allow-ahead
```

(배포 가드는 **커밋된** 작업 트리만 올리므로 커밋을 먼저 한다 · `--allow-ahead` = main 에 아직 없는 내 가지 허용.) 기대: 가드가 「작업 트리」 줄에 `.worktrees/consent` 를 찍고, 빠지는 액션 없음(origin/main 의 액션이 모두 있다는 확인) → 배포 성공. 가드가 「빠지는 액션」을 찍으면 `git fetch origin && git merge origin/main` 으로 가지를 따라잡은 뒤 다시.

- [ ] **Step 9: 개발 서버 시험을 돌린다**

```bash
set -a; . ~/.church-admin/dev.env; set +a
node --experimental-strip-types --test tests/consent.dev.test.mjs 2>&1 | grep -E "^# (pass|fail)|not ok"
node --experimental-strip-types --test tests/server.dev.test.mjs 2>&1 | grep -E "^# (pass|fail)|not ok" | head
```

기대: 첫 줄 `# pass 4` · `# fail 0`. 둘째(전체 서버 시험 — 몇 분 걸린다)는 `# fail 0`(PROBE 가 여섯 액션을 모두 가져 「PROBE 에 없음」이 안 나오고, 권한 표 시험이 `election` 을 모르는 `none·ministry·…` 에게 막힌다). 실패하면 응답 몸통을 보고 `consent-db.ts` 를 고친다.

- [ ] **Step 10: 감사 기록과 응답 점검(손으로 한 번)**

```bash
node --experimental-strip-types -e "
const fs=require('fs');const t=fs.readFileSync('supabase/functions/church-admin/consent-db.ts','utf8');
console.log('audit 줄:', (t.match(/audit\(ctx, \"oc\.[a-z]+\"/g)||[]).join(' | '));
console.log('user_id 글자:', /user_id/.test(t.replace(/\/\/.*$/gm,'')));
"
```

기대: `audit 줄:` 에 `oc.add`·`oc.remove`·`oc.paper`·`oc.period`·`oc.wipe` 다섯 · `user_id 글자: false`(주석 뺀 코드에).

- [ ] **Step 11: 시험 변경이 더 있으면 커밋**

```bash
git status --short
git add -- tests/consent-db.test.mjs tests/consent.dev.test.mjs   # 시험을 고쳤을 때만
git commit -m "test(선거관리위원회): 개발 서버 시험 보강

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

(고친 것이 없으면 건너뛴다.)

---

### Task 6: 화면 — `js/menus/election/consent.js` (+ 순수 `consent-logic.js`) · 메뉴 · 아이콘 · 손으로 확인

**Files:**
- Create: `js/menus/election/consent-logic.js`
- Create: `js/menus/election/consent.js`
- Create: `tests/consent-logic.test.mjs`
- Modify: `js/menus/registry.js` — `MENUS` 의 `members`(시스템 묶음 첫 줄) **바로 앞**에 두 줄 · `GROUP_ICON` 에 `"선거": "🗳️"`
- Modify: `js/core/icons.js` — `MENU_ICON` 에 `"oc-consent": "doc"`
- Modify: `css/admin.css` — 맨 끝에 `.route-oc-consent …` 규칙
- Modify: `tests/registry.test.mjs` — 묶음 차례 기대 **두 줄**(`grep -n '"새가족 관리", "시스템"' tests/registry.test.mjs` — 36·49행) + 새 시험 하나
- Modify: `tests/home-view.test.mjs` — 묶음 수 9→10(28·29행)
- Modify: `tests/be-history-logic.test.mjs` — 뒤쪽 묶음 차례(`grep -n '"새가족 관리", "시스템"' tests/be-history-logic.test.mjs` — 234행 한 줄)

**Interfaces:**
- Consumes: Task 5 응답(`ocList` · `ocAdd` · `ocRemove` · `ocPaper` · `ocPeriod` · `ocWipe` — 이름 표 그대로) · 화면 인자 `render(el, { me, call })`(`me.roles` = 역할 id 배열 — `js/main.js` 가 `menusFor(me.roles)` 로 쓰는 그 값) · `core/ui.js` `esc`·`toast`·`dialog`·`busy`·`errorText`·`kstTime` · `core/picker.js` `pickDate`·`kstToday` · `core/xlsx.js` `loadXlsx` · `core/icons.js` `aTitle`·`lineSvg`.
- Produces: 메뉴 id **`oc-consent`**(묶음 「선거」 · `role: "election"`) · 순수 함수 `consent-logic.js`: `PLACE_LABEL`(= 「동의한 곳」 — 현황·엑셀 상태 칸 이름) · `stateText(state)`(앱 · 종이 · 아직) · `placeText(state)`(「동의한 곳 : 앱」) · `removeText(row)`(「빼기」 확인 글 — 기록도 함께 지워짐 + 거두기·번호 고치기에 쓰는 길) · `checkText(phoneCheck, state)` · `appText(hasApp)` · `countText(counts)` · `periodText(period, today)` · `canWipe(roles)` · `addResultText(r)` · `sheetRows(rows)` · `fileName(today)`.

- [ ] **Step 1: 실패하는 시험을 쓴다 — 화면 순수 부분**

`tests/consent-logic.test.mjs`:

```js
// 헌금내역조회동의서 화면(2026-12-11) — 글·셈·엑셀 줄·빼기 확인 글·「총괄만 지우기」 판정 (순수 · 네트워크 없음).
//   node --experimental-strip-types --test tests/consent-logic.test.mjs
// 이름·소속은 꾸민 값만(홍길동 · 김시험 · 이예시 · 믿음 99) — 공개 저장소다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { PLACE_LABEL, stateText, placeText, checkText, appText, countText, periodText, canWipe, addResultText, removeText, sheetRows, fileName, WIPE_WORD }
  from "../js/menus/election/consent-logic.js";

test("동의한 곳 — 칸 이름 「동의한 곳」 · 값 앱 · 종이 · 아직(설계 §3-3 · 친구 2026-12-11)", () => {
  assert.equal(PLACE_LABEL, "동의한 곳");
  assert.equal(stateText("app"), "앱");
  assert.equal(stateText("paper"), "종이");
  assert.equal(stateText("none"), "아직");
  assert.equal(stateText("???"), "아직");
  assert.equal(placeText("app"), "동의한 곳 : 앱");
  assert.equal(placeText("paper"), "동의한 곳 : 종이");
  assert.equal(placeText("none"), "동의한 곳 : 아직");
});

test("교적 대조 글 — 앱으로 낸 줄만 · 같음/다름/못 찾음", () => {
  assert.equal(checkText("same", "app"), "교적 번호와 같음");
  assert.equal(checkText("diff", "app"), "교적 번호와 다름 — 전화로 확인");
  assert.equal(checkText("none", "app"), "교적에서 못 찾음");
  assert.equal(checkText("same", "paper"), "");
  assert.equal(checkText("", "app"), "");
});

test("앱 계정 글 — 없는 분은 종이로 챙기라는 뜻", () => {
  assert.equal(appText(true), "앱 계정 있음");
  assert.equal(appText(false), "앱 계정 없음 — 종이로 챙겨 주세요");
});

test("셈 글", () => {
  assert.equal(countText({ all: 10, app: 4, paper: 3, none: 3 }), "전체 10 · 앱 4 · 종이 3 · 아직 3");
  assert.equal(countText(null), "");
});

test("기간 글 — 없음 · 전 · 안 · 후(양 끝 포함)", () => {
  const p = { open: "2026-12-14", close: "2026-12-31" };
  assert.equal(periodText(null, "2026-12-11"), "받는 기간을 아직 정하지 않았어요 — 정하기 전에는 앱에 아무에게도 안 보여요");
  assert.match(periodText(p, "2026-12-11"), /아직 시작 전/);
  assert.match(periodText(p, "2026-12-14"), /받는 중/);
  assert.match(periodText(p, "2026-12-31"), /받는 중/);
  assert.match(periodText(p, "2027-01-01"), /끝났어요/);
});

test("기록 모두 지우기는 총괄(super)만 — election 만으로는 단추를 안 보인다", () => {
  assert.equal(canWipe(["super"]), true);
  assert.equal(canWipe(["election", "super"]), true);
  assert.equal(canWipe(["election"]), false);
  assert.equal(canWipe([]), false);
  assert.equal(canWipe(undefined), false);
  assert.equal(WIPE_WORD, "지움");
});

test("더하기 결과 글 — 더함 · 건너뜀 · 틀린 줄", () => {
  assert.equal(addResultText({ added: 3, skipped: 1, bad: [] }), "3줄 더했어요 · 1줄은 이미 있어서 건너뛰었어요");
  assert.equal(addResultText({ added: 0, skipped: 0, bad: [{ line: 2, reason: "x" }] }), "더한 줄이 없어요 · 틀린 줄 1개");
  assert.equal(addResultText({ added: 2, skipped: 0, bad: [{ line: 5, reason: "x" }, { line: 6, reason: "y" }] }), "2줄 더했어요 · 틀린 줄 2개");
  assert.equal(addResultText({ added: 0, skipped: 0, bad: [] }), "더할 줄이 없어요");
});

test("빼기 확인 글 — 동의 기록도 함께 지워진다는 말과 그 쓰임(동의 거두기·번호 고치기) · 「제출 취소」라는 말은 없다", () => {
  assert.equal(removeText({ name: "홍길동", gu: "믿음", mok: "99", state: "app" }),
    "홍길동 (믿음 99) — 이분의 동의 기록(동의한 곳 : 앱)도 함께 지워져요(동의를 거두시거나 번호를 고치실 때 이렇게 지운 뒤 다시 더해요). 되돌릴 수 없어요.");
  assert.equal(removeText({ name: "김시험", gu: "믿음", mok: "98", state: "paper" }),
    "김시험 (믿음 98) — 이분의 동의 기록(동의한 곳 : 종이)도 함께 지워져요(동의를 거두시거나 번호를 고치실 때 이렇게 지운 뒤 다시 더해요). 되돌릴 수 없어요.");
  assert.equal(removeText({ name: "이예시", gu: "믿음", mok: "97", state: "none" }), "이예시 (믿음 97) — 아직 낸 동의 기록은 없어요.");
  for (const s of ["app", "paper", "none"]) assert.ok(!/제출 취소/.test(removeText({ name: "홍길동", gu: "믿음", mok: "99", state: s })), s);   // 「제출 취소」는 없다(친구 2026-12-11)
});

test("엑셀 줄 — 머리글 + 이름·소속·동의한 곳·낸 시각(KST 날짜와 시·분)·입력 번호·교적 대조·앱 계정", () => {
  const rows = [
    { id: 1, name: "홍길동", gu: "믿음", mok: "99", state: "app", at: "2026-12-15T06:25:00Z", phone: "010-1234-5678", phoneCheck: "diff", hasApp: true },
    { id: 2, name: "김시험", gu: "믿음", mok: "98", state: "paper", at: "2026-12-16T00:00:00Z", phone: "", phoneCheck: "", hasApp: false },
    { id: 3, name: "이예시", gu: "믿음", mok: "97", state: "none", at: "", phone: "", phoneCheck: "", hasApp: false },
  ];
  const aoa = sheetRows(rows);
  assert.deepEqual(aoa[0], ["이름", "소속", "동의한 곳", "낸 시각", "입력 번호", "교적 대조", "앱 계정"]);
  assert.deepEqual(aoa[1], ["홍길동", "믿음 99", "앱", "2026.12.15 15:25", "010-1234-5678", "교적 번호와 다름 — 전화로 확인", "있음"]);
  assert.deepEqual(aoa[2], ["김시험", "믿음 98", "종이", "2026.12.16 09:00", "", "", "없음"]);
  assert.deepEqual(aoa[3], ["이예시", "믿음 97", "아직", "", "", "", "없음"]);
});

test("파일 이름", () => {
  assert.equal(fileName("2026-12-20"), "헌금내역조회동의_2026-12-20.xlsx");
});
```

- [ ] **Step 2: 돌려서 실패를 확인한다**

```bash
node --experimental-strip-types --test tests/consent-logic.test.mjs 2>&1 | grep -E "ERR_MODULE_NOT_FOUND|^# (pass|fail)"
```

기대: `# Error [ERR_MODULE_NOT_FOUND]: Cannot find module '…consent-logic.js' …` 줄 · `# pass 0` · `# fail 1` — 아직 파일이 없어 시험 파일째 실패.

- [ ] **Step 3: 순수 논리를 구현한다**

`js/menus/election/consent-logic.js`:

```js
// 📝 헌금내역조회동의서 — 화면의 순수 부분(글 · 셈 · 엑셀 줄 · 「총괄만 지우기」 판정) · 시험 tests/consent-logic.test.mjs
//   (2026-12-11 · 설계 성경암송 docs/superpowers/specs/2026-12-11-offering-consent-design.md §6). DOM·네트워크 없음.
import { kstTime } from "../../core/ui.js";

export const WIPE_WORD = "지움";

// 현황·엑셀의 상태 칸 이름은 「동의한 곳」(값 앱 · 종이 · 아직 — 설계 §3-3 · 친구 2026-12-11 · 앱 「동의 확인」 화면의 「동의한 곳 : 앱/종이」와 같은 말)
export const PLACE_LABEL = "동의한 곳";
export const stateText = (s) => (s === "app" ? "앱" : s === "paper" ? "종이" : "아직");
export const placeText = (s) => `${PLACE_LABEL} : ${stateText(s)}`;

// 교적 대조 — 앱으로 낸 줄만 뜻이 있다(교적 번호 자체는 서버가 안 준다 · 같음/다름/못 찾음 글자만)
export function checkText(phoneCheck, state) {
  if (state !== "app") return "";
  if (phoneCheck === "same") return "교적 번호와 같음";
  if (phoneCheck === "diff") return "교적 번호와 다름 — 전화로 확인";
  if (phoneCheck === "none") return "교적에서 못 찾음";
  return "";
}

export const appText = (hasApp) => (hasApp ? "앱 계정 있음" : "앱 계정 없음 — 종이로 챙겨 주세요");

export const countText = (c) => (c ? `전체 ${c.all} · 앱 ${c.app} · 종이 ${c.paper} · 아직 ${c.none}` : "");

export function periodText(period, today) {
  if (!period) return "받는 기간을 아직 정하지 않았어요 — 정하기 전에는 앱에 아무에게도 안 보여요";
  const range = `${period.open} ~ ${period.close}`;
  if (today < period.open) return `${range} · 아직 시작 전이에요`;
  if (today > period.close) return `${range} · 받는 기간이 끝났어요`;
  return `${range} · 받는 중이에요`;
}

// 기록 모두 지우기 단추는 총괄(super)일 때만(서버 authz.ts ocWipe 도 super — 화면은 편의일 뿐 막는 것은 서버)
export const canWipe = (roles) => Array.isArray(roles) && roles.includes("super");

export function addResultText(r) {
  const bad = Array.isArray(r && r.bad) ? r.bad.length : 0;
  const added = (r && r.added) || 0, skipped = (r && r.skipped) || 0;
  if (!added && !skipped && !bad) return "더할 줄이 없어요";
  const parts = [added ? `${added}줄 더했어요` : "더한 줄이 없어요"];
  if (skipped) parts.push(`${skipped}줄은 이미 있어서 건너뛰었어요`);
  if (bad) parts.push(`틀린 줄 ${bad}개`);
  return parts.join(" · ");
}

// 「빼기」 확인 글 — 동의 기록도 함께 지워진다는 것과 그 쓰임(성도님 앱에 「제출 취소」는 없다 — 동의를 거두시거나 번호를 고치실 때 이 길 · 친구 2026-12-11)
export function removeText(r) {
  const who = `${r.name} (${r.gu} ${r.mok})`;
  if (r.state !== "app" && r.state !== "paper") return `${who} — 아직 낸 동의 기록은 없어요.`;
  return `${who} — 이분의 동의 기록(${placeText(r.state)})도 함께 지워져요(동의를 거두시거나 번호를 고치실 때 이렇게 지운 뒤 다시 더해요). 되돌릴 수 없어요.`;
}

// 엑셀 — 지금 목록 그대로. 칸 머리글은 첫 줄 · 「낸 시각」은 KST 날짜와 시·분(kstTime — 2026.12.15 15:25)
export function sheetRows(rows) {
  const out = [["이름", "소속", PLACE_LABEL, "낸 시각", "입력 번호", "교적 대조", "앱 계정"]];
  for (const r of rows || []) {
    out.push([r.name, `${r.gu} ${r.mok}`, stateText(r.state), r.at ? kstTime(r.at) : "", r.phone || "", checkText(r.phoneCheck, r.state), r.hasApp ? "있음" : "없음"]);
  }
  return out;
}

export const fileName = (today) => `헌금내역조회동의_${today}.xlsx`;
```

- [ ] **Step 4: 통과를 확인한다**

```bash
node --experimental-strip-types --test tests/consent-logic.test.mjs 2>&1 | grep -E "^# (pass|fail)"
```

기대: `# pass 10` · `# fail 0`. (`kstTime` 은 `core/ui.js` 가 `document` 를 import 시점에 건드리지 않으므로 Node 에서 읽힌다 — 다른 `*-logic.js` 시험이 같은 import 를 한다. 실패하면 `ui.js` 맨 위에서 import 시점에 DOM 을 쓰는 줄이 있는지 보고, 있으면 `kstTime` 만 이 파일에 복사하지 말고 같은 import 를 쓰는 기존 `*-logic.js` 를 따라 한다.)

- [ ] **Step 5: 메뉴 · 묶음 아이콘 · 메뉴 아이콘을 더한다**

`js/menus/registry.js` — `{ id: "members", group: "시스템", …` 줄 **바로 앞**에(새가족 관리 묶음 끝 `nf-staff` 다음):

```js
  // 📝 헌금내역조회동의서(2026-12-11 · 선거관리위원회) — 항존직 선거 헌금내역 조회 동의를 앱으로 받는다: 명단·받는 기간·현황·종이로 받음·엑셀.
  //   역할 election(SQL 020). 「기록 모두 지우기」는 총괄(super)만(서버 authz.ts ocWipe · 화면은 총괄에게만 단추). 성도님 앱 쪽은 성경암송 offering-consent.js.
  { id: "oc-consent", group: "선거", icon: "📝", label: "헌금내역조회동의서", desc: "명단 올리기 · 받는 기간 · 앱·종이·아직 현황 · 엑셀",
    role: "election", load: () => import("./election/consent.js") },
```

같은 파일 `GROUP_ICON` 에 `"선거": "🗳️"` 을 더한다(`"새가족 관리": "💐",` 다음). 묶음 아이콘(🗳️)과 메뉴 아이콘(📝)이 겹치지 않는다.

`js/core/icons.js` `MENU_ICON` 의 `members: "key", …` 줄 위에: `"oc-consent": "doc",`

- [ ] **Step 6: 묶음 차례·수를 보는 기존 시험 세 파일을 고친다**

```bash
grep -n '"새가족 관리", "시스템"' tests/registry.test.mjs tests/be-history-logic.test.mjs   # registry 두 줄(36 · 49) · be-history-logic 한 줄(234)
grep -n ', 9)' tests/home-view.test.mjs                                                    # 두 줄(28 · 29)
```

- `tests/registry.test.mjs` — 찾은 **두 줄**(36행 `묶음 차례 — …` 시험의 `[...new Set(MENUS.map((m) => m.group))]` · 49행 `menuGroups — …` 시험의 `gs.map((g) => g.group)`) 모두 `"새가족 관리", "시스템"` 을 `"새가족 관리", "선거", "시스템"` 으로.
- `tests/be-history-logic.test.mjs` — 찾은 한 줄(234행)의 `"새가족 관리", "시스템"]);   // 뒤는 교육 → 봉사 당번(2026-10-06) → 새가족(2026-10-07) → 시스템` 을 `"새가족 관리", "선거", "시스템"]);   // 뒤는 교육 → 봉사 당번(2026-10-06) → 새가족(2026-10-07) → 선거(2026-12-11) → 시스템` 으로.
- `tests/home-view.test.mjs` — `super 는 모든 묶음` 시험의 두 `9` 를 `10` 으로(28 · 29행).

그리고 새 시험 하나를 `registry.test.mjs` 끝에:

```js
test("선거 묶음 — 헌금내역조회동의서는 election 과 총괄만 본다", () => {
  const m = MENUS.find((x) => x.id === "oc-consent");
  assert.equal(m.group, "선거");
  assert.equal(m.label, "헌금내역조회동의서");
  assert.deepEqual(menuRoles(m), ["election"]);
  assert.deepEqual(menusFor(["election"]).map((x) => x.id), ["oc-consent"]);
  assert.deepEqual(menusFor(["education"]).map((x) => x.id).includes("oc-consent"), false);
  assert.ok(menusFor(["super"]).some((x) => x.id === "oc-consent"));
  assert.notEqual(m.icon, GROUP_ICON["선거"]);
});
```

```bash
node --experimental-strip-types --test tests/registry.test.mjs tests/home-view.test.mjs tests/be-history-logic.test.mjs 2>&1 | grep -E "^# (pass|fail)|^not ok"
```

기대: `# pass 37` · `# fail 1` — 실패는 `not ok … - 메뉴 모듈 파일이 있다` 하나뿐(`oc-consent: ./election/consent.js` — `registry.test.mjs` 가 `existsSync` 로 화면 파일을 본다 · 파일은 Step 7 에서 만든다). 묶음 차례 · `menuGroups` · 새 「선거 묶음」 시험 · home-view · be-history-logic 은 통과.

- [ ] **Step 7: 화면 파일을 쓴다**

`js/menus/election/consent.js`:

```js
// 📝 헌금내역조회동의서 — 항존직 선거관리위원회 담당자의 명단·현황 화면 (2026-12-11 · 설계 성경암송 docs/superpowers/specs/2026-12-11-offering-consent-design.md §6)
//   서버: ocList·ocAdd·ocRemove·ocPaper·ocPeriod(역할 election) · ocWipe(총괄 super 만). 글·셈·엑셀 줄은 consent-logic.js(시험).
// ⚠️ 이 화면은 편의일 뿐 — 막는 것은 서버다. 「기록 모두 지우기」 단추는 총괄(super)에게만 그린다(canWipe).
// ⚠️ 날짜는 picker.js pickDate 만(시스템 날짜 칸 금지) · 확인·알림은 dialog/toast 만 · 저장 중엔 busy · 서버 글자는 모두 esc ·
//    이벤트는 route() 가 만든 이 화면의 el 에만. 교적 번호는 서버가 안 준다(같음/다름/못 찾음 글자뿐).
// ⚠️ 성도님 앱에 「제출 취소」는 없다(친구 2026-12-11) — 동의를 거두시거나 전화번호를 고치실 때는 여기서 「빼기」(기록도 함께 지워짐) 뒤
//    다시 더해 새로 내시게 한다. 확인 창 글(removeText)이 그 쓰임을 알린다. 상태 칸 이름은 「동의한 곳」(앱 · 종이 · 아직).
import { esc, toast, dialog, busy, errorText, kstTime } from "../../core/ui.js";
import { pickDate, kstToday } from "../../core/picker.js";
import { loadXlsx } from "../../core/xlsx.js";
import { aTitle, lineSvg } from "../../core/icons.js";
import { placeText, checkText, appText, countText, periodText, canWipe, addResultText, removeText, sheetRows, fileName, WIPE_WORD } from "./consent-logic.js";

const TITLE = aTitle("doc", "헌금내역조회동의서");
const ERR = {
  "bad-period": "받는 기간이 맞지 않아요 — 시작일이 마감일보다 늦지 않게 골라 주세요",
  "too-many": "한 번에 500줄까지 더할 수 있어요 — 나눠서 붙여 넣어 주세요",
  "app-done": "앱으로 낸 줄은 종이로 받음을 바꿀 수 없어요",
  "need-confirm": "「지움」이라고 정확히 쳐야 해요",
  "not-found": "그 줄이 이미 없어요 — 목록을 다시 불러 올게요",
};
const msg = (r) => ERR[r && r.error] || errorText(r);

export async function render(el, { me, call }) {
  el.innerHTML = TITLE + `<p class="empty">불러오는 중…</p>`;
  let data = null;               // ocList 응답
  let draft = { open: "", close: "" };   // 고치는 중인 기간
  let pasteText = "";            // 붙여 넣는 글(다시 그려도 남긴다)
  let addMsg = "";               // 마지막 더하기 결과
  let addBad = [];               // 마지막 더하기의 틀린 줄
  let exporting = false, picking = false;
  const wipeOk = canWipe(me && me.roles);

  const load = async () => {
    const r = await call("ocList");
    if (!r || !r.ok) { data = null; return r; }
    data = r;
    draft = r.period ? { ...r.period } : (draft.open || draft.close ? draft : { open: "", close: "" });
    return r;
  };

  const dateBtn = (which, label, value) =>
    `<button type="button" class="btn oc-date" data-act="${which}"><small>${label}</small><b>${value ? esc(value) : "고르기"}</b></button>`;

  const rowHtml = (r) => {
    const chk = checkText(r.phoneCheck, r.state);
    const paperBtn = r.state === "app" ? ""
      : `<button type="button" class="btn" data-act="paper" data-id="${r.id}" data-on="${r.state === "paper" ? "0" : "1"}">${r.state === "paper" ? "종이 풀기" : "종이로 받음"}</button>`;
    return `<li class="card oc-row oc-${r.state}" data-id="${r.id}">
      <div class="oc-h"><b>${esc(r.name)}</b> <span class="muted">${esc(r.gu)} ${esc(r.mok)}</span>
        <span class="badge${r.state === "none" ? "" : " ok"}">${esc(placeText(r.state))}</span></div>
      <p class="oc-line muted">낸 시각 ${r.at ? esc(kstTime(r.at)) : "—"}${r.phone ? ` · 입력 번호 ${esc(r.phone)}` : ""}</p>
      ${chk ? `<p class="oc-line${r.phoneCheck === "same" ? "" : " oc-warn"}">${esc(chk)}</p>` : ""}
      <p class="oc-line${r.hasApp ? " muted" : " oc-warn"}">${esc(appText(r.hasApp))}</p>
      <div class="acts">${paperBtn}<button type="button" class="btn danger" data-act="remove" data-id="${r.id}">빼기</button></div>
    </li>`;
  };

  const draw = () => {
    if (!data) { el.innerHTML = TITLE + `<p class="empty">불러오지 못했어요</p><div class="acts"><button type="button" class="btn" data-act="reload">다시 불러오기</button></div>`; return; }
    const today = kstToday();
    const dirty = !data.period || data.period.open !== draft.open || data.period.close !== draft.close;
    const canSave = dirty && draft.open && draft.close;
    el.innerHTML = TITLE +
      `<div class="card oc-period"><h3 class="sec-title">받는 기간</h3>
        <p class="be-note">${esc(periodText(data.period, today))}</p>
        <div class="oc-dates">${dateBtn("open", "시작일", draft.open)}<span class="oc-tilde" aria-hidden="true">~</span>${dateBtn("close", "마감일", draft.close)}</div>
        <div class="acts"><button type="button" class="btn primary" data-act="save-period"${canSave ? "" : " disabled"}>기간 저장</button></div></div>` +
      `<div class="card oc-add"><h3 class="sec-title">명단에 더하기</h3>
        <p class="muted oc-help">엑셀에서 <b>성명 · 교구 · 목장</b> 세 칸을 복사해 붙여 넣으세요(칸 사이는 탭 · 머리글 줄과 빈 줄은 저절로 건너뛰어요 · 한 번에 500줄까지). 이름·교구·목장이 같은 줄은 건너뛰어요.</p>
        <textarea class="oc-paste" rows="5" placeholder="홍길동&#9;믿음교구&#9;99목장" aria-label="붙여 넣기">${esc(pasteText)}</textarea>
        <div class="acts"><button type="button" class="btn primary" data-act="add">명단에 더하기</button></div>
        ${addMsg ? `<p class="be-note oc-result">${esc(addMsg)}</p>` : ""}
        ${addBad.length ? `<ul class="oc-bad">${addBad.map((b) => `<li>${esc(String(b.line))}번째 줄 — ${esc(b.reason)}</li>`).join("")}</ul>` : ""}</div>` +
      `<h3 class="sec-title">현황 <small class="muted">${esc(countText(data.counts))}</small></h3>
        <div class="oc-tools"><button type="button" class="btn" data-act="reload">다시 불러오기</button>
          <button type="button" class="btn" data-act="export"${data.rows.length ? "" : " disabled"}>${lineSvg("download", "btn-i")}엑셀로 받기</button></div>` +
      (data.rows.length ? `<ul class="oc-list">${data.rows.map(rowHtml).join("")}</ul>` : `<p class="empty">명단이 비어 있어요 — 위에서 성명·교구·목장을 붙여 넣어 더해 주세요</p>`) +
      (wipeOk ? `<div class="card oc-wipe"><h3 class="sec-title">선거가 끝난 뒤</h3>
        <p class="muted">명단 · 동의 기록 · 받는 기간을 모두 지워요. 되돌릴 수 없어요 — 먼저 엑셀로 받아 두세요.</p>
        <div class="acts"><button type="button" class="btn danger" data-act="wipe">기록 모두 지우기</button></div></div>` : "");
  };

  const first = await load();
  if (!data) { el.innerHTML = TITLE + `<p class="empty">${esc(errorText(first))}</p><div class="acts"><button type="button" class="btn" data-act="reload">다시 불러오기</button></div>`; }
  else draw();

  // 붙여 넣는 글은 칸을 떠나도 남기고 다시 그릴 때 되돌려 넣는다
  el.addEventListener("input", (e) => { if (e.target.classList && e.target.classList.contains("oc-paste")) pasteText = e.target.value; });

  async function exportXlsx() {
    if (exporting || !data) return;
    exporting = true;
    try {
      const XLSX = await busy(el, () => loadXlsx());
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(sheetRows(data.rows)), "헌금내역조회동의");
      XLSX.writeFile(wb, fileName(kstToday()));
    } catch { toast("엑셀 파일을 만들지 못했어요"); } finally { exporting = false; }
  }

  el.addEventListener("click", async (e) => {
    const b = e.target.closest("button[data-act]");
    if (!b || !el.contains(b) || b.disabled || picking) return;
    const act = b.dataset.act;

    if (act === "reload") { await busy(el, async () => { await load(); draw(); }); return; }
    if (!data) return;
    if (act === "export") { await exportXlsx(); return; }

    if (act === "open" || act === "close") {
      picking = true;
      let v;
      try {
        v = await pickDate({ anchor: b, title: act === "open" ? "받기 시작하는 날" : "받기 마감하는 날", value: draft[act],
          min: act === "close" ? draft.open : "", max: act === "open" ? draft.close : "" });
      } finally { picking = false; }
      if (v === null || !el.isConnected) return;
      draft = { ...draft, [act]: v };
      pasteText = (el.querySelector(".oc-paste") || {}).value ?? pasteText;
      draw();
      return;
    }

    if (act === "save-period") {
      await busy(el, async () => {
        const r = await call("ocPeriod", { open: draft.open, close: draft.close });
        if (!r || !r.ok) { toast(msg(r)); return; }
        toast("받는 기간을 저장했어요");
        await load(); draw();
      });
      return;
    }

    if (act === "add") {
      const text = (el.querySelector(".oc-paste") || {}).value ?? pasteText;
      pasteText = text;
      if (!text.trim()) { toast("붙여 넣은 글이 없어요"); return; }
      await busy(el, async () => {
        const r = await call("ocAdd", { text });
        if (!r || !r.ok) { toast(msg(r)); return; }
        addMsg = addResultText(r); addBad = r.bad || [];
        if (r.added && !(r.bad || []).length) pasteText = "";   // 다 들어갔으면 칸을 비운다 · 틀린 줄이 있으면 남겨 고치게
        await load(); draw();
      });
      return;
    }

    if (act === "paper") {
      const id = Number(b.dataset.id), on = b.dataset.on === "1";
      await busy(el, async () => {
        const r = await call("ocPaper", { id, on });
        if (!r || !r.ok) { toast(msg(r)); if (r && (r.error === "app-done" || r.error === "not-found")) { await load(); draw(); } return; }
        toast(on ? "종이로 받음으로 표시했어요" : "종이로 받음을 풀었어요");
        await load(); draw();
      });
      return;
    }

    if (act === "remove") {
      const id = Number(b.dataset.id);
      const row = data.rows.find((x) => x.id === id);
      if (!row) return;
      // 동의를 거두시거나 번호를 고치실 때도 이 길 — 빼고(기록도 함께 지워짐) 다시 더해 새로 내시게. 글은 removeText(시험)
      const yes = await dialog({ title: "이 분을 명단에서 뺄까요?", text: removeText(row),
        ok: "빼기", cancel: "그만두기", danger: true });
      if (!yes || !el.isConnected) return;
      await busy(el, async () => {
        const r = await call("ocRemove", { id });
        if (!r || !r.ok) { toast(msg(r)); return; }
        toast("명단에서 뺐어요");
        await load(); draw();
      });
      return;
    }

    if (act === "wipe") {
      if (!wipeOk) return;
      let typed = "";
      const p = dialog({ title: "기록을 모두 지울까요?",
        html: `<p>명단 ${data.rows.length}명 · 동의 기록(앱 ${data.counts.app} · 종이 ${data.counts.paper}) · 받는 기간을 <b>모두</b> 지워요. 되돌릴 수 없어요.</p>` +
          `<p>계속하려면 아래 칸에 <b>${WIPE_WORD}</b> 라고 쳐 주세요.</p><input type="text" class="oc-wipe-in" autocomplete="off" aria-label="확인 글">`,
        ok: "모두 지우기", cancel: "그만두기", danger: true });
      const inp = document.querySelector(".oc-wipe-in");      // dialog 는 곧바로 화면에 붙는다 — 닫히기 전에 칸을 잡는다
      if (inp) inp.addEventListener("input", () => { typed = inp.value; });
      const yes = await p;
      if (!yes || !el.isConnected) return;
      if (typed !== WIPE_WORD) { toast(ERR["need-confirm"]); return; }
      await busy(el, async () => {
        const r = await call("ocWipe", { confirm: typed });
        if (!r || !r.ok) { toast(msg(r)); return; }
        toast(`${r.removed}명의 명단과 기록을 모두 지웠어요`);
        pasteText = ""; addMsg = ""; addBad = []; draft = { open: "", close: "" };
        await load(); draw();
      });
    }
  });
}
```

주의(구현 중 확인할 두 가지): ① 붙여 넣는 칸은 `draw()` 가 `innerHTML` 을 다시 쓰므로 `pasteText` 로 되돌려 넣는다(위 코드가 `esc(pasteText)` 로 그린다) — 기간 단추를 누를 때 `pasteText` 를 먼저 읽어 두는 줄이 그것이다. ② `dialog` 의 `.oc-wipe-in` 칸은 `dialog()` 가 동기로 `document.body` 에 붙이므로(`ui.js` 41~70 행) `await` 전에 잡을 수 있다. (「빼기」 확인 창은 `text:` 로 넘기므로 이름이 글자로 들어간다 — `ui.js` 39행 「text 는 글자로 들어간다」.)

화면 파일이 생겼으니 Step 6 의 시험을 다시 돌린다:

```bash
node --experimental-strip-types --test tests/registry.test.mjs tests/home-view.test.mjs tests/be-history-logic.test.mjs 2>&1 | grep -E "^# (pass|fail)|^not ok"
```

기대: `# pass 38` · `# fail 0`.

- [ ] **Step 8: CSS 를 더한다**

`css/admin.css` **맨 끝**에(새 규칙은 `.route-oc-consent` 아래 — 기존 `.route-edu-enroll …` 꼴. 색은 기존 토큰만 — 이 저장소는 어두운 모드가 없다):

```css
/* 📝 헌금내역조회동의서(2026-12-11) — 선거관리위원회 명단·현황. 폰 먼저(한 줄 카드) · PC 는 두 칸 격자 */
.route-oc-consent .oc-dates{display:flex;align-items:center;gap:8px;margin-bottom:10px}
.route-oc-consent .oc-date{flex:1 1 0;min-width:0;flex-direction:column;gap:0;padding:6px 10px;line-height:1.25}
.route-oc-consent .oc-date small{font-size:12px;font-weight:700;color:var(--gray)}
.route-oc-consent .oc-tilde{color:var(--gray)}
.route-oc-consent .oc-help{margin:0 0 8px;font-size:14px;line-height:1.55}
.route-oc-consent .oc-paste{display:block;width:100%;min-height:110px;padding:10px 12px;border:1px solid var(--border);border-radius:10px;font:inherit;font-size:1rem;line-height:1.5;resize:vertical;box-sizing:border-box;margin-bottom:8px}
.route-oc-consent .oc-result{margin:10px 0 0}
.route-oc-consent .oc-bad{margin:8px 0 0;padding-left:20px;font-size:14px;color:var(--error)}
.route-oc-consent .oc-tools{display:flex;gap:8px;margin-bottom:12px}
.route-oc-consent .oc-tools .btn{flex:1 1 0;min-width:0}
.route-oc-consent .oc-list{list-style:none;margin:0;padding:0}
.route-oc-consent .oc-row{margin-bottom:var(--gap)}
.route-oc-consent .oc-h{display:flex;align-items:center;flex-wrap:wrap;gap:4px 8px;margin-bottom:4px}
.route-oc-consent .oc-line{margin:2px 0;font-size:14px;line-height:1.5}
.route-oc-consent .oc-warn{color:var(--error);font-weight:700}
.route-oc-consent .oc-row .acts{margin-top:8px}
.route-oc-consent .oc-wipe{margin-top:22px;border-color:var(--danger-bd)}
.dlg .oc-wipe-in{display:block;width:100%;min-height:var(--tap);padding:8px 10px;border:1px solid var(--border);border-radius:10px;font:inherit;font-size:1rem;box-sizing:border-box;margin-top:6px}
@media (min-width:1024px){
  .route-oc-consent{max-width:1000px}
  .route-oc-consent .oc-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--gap)}
  .route-oc-consent .oc-row{margin-bottom:0}
}
```

- [ ] **Step 9: 모든 순수 시험 + preflight**

```bash
node --experimental-strip-types --test tests/consent-logic.test.mjs tests/consent-rules.test.mjs tests/consent-db.test.mjs tests/authz.test.mjs tests/registry.test.mjs tests/home-view.test.mjs tests/be-history-logic.test.mjs 2>&1 | grep -E "^# (pass|fail)|^not ok"
python tools/preflight.py 2>&1 | tail -6
```

기대: `# pass 95` · `# fail 0` · preflight 끝줄 `모두 통과`(바로 앞 `[5] Edge Function 배포 가드 판단 시험 … 통과  배포 가드`). 걸리면 까닭을 고친다(`--no-verify` 금지).

- [ ] **Step 10: localhost 에서 손으로 확인한다**

1. 서버: **이 worktree 의 폴더에서** `python -m http.server 8000`(내가 띄운 프로세스의 PID 만 기억해 두었다가 끝에 그 PID 로만 끈다 — 패턴으로 끄지 않는다). 카카오가 돌아오는 주소가 8000 으로 등록돼 있다.
2. 크롬: 먼저 `list_connected_browsers`(전역 지침 — 이 PC 크롬) → http://localhost:8000 . 화면 오른쪽 위에 **「개발 DB」 띠**가 보여야 한다(안 보이면 운영을 보고 있는 것 — 멈춘다).
3. 역할 주기: 카카오로 로그인해 승인된 총괄 계정으로 「🔑 담당자·역할」(`members`)에서 시험 담당자에게 **`선거관리위원회`** 역할을 준다(역할 목록은 `admin_roles` 에서 읽으므로 Task 4 SQL 이 개발에 들어가 있으면 보인다 · 사용 문서 `docs/notes/` 의 members 설명). 총괄 계정은 역할 없이도 모든 메뉴를 본다 — 총괄 계정 하나로 아래를 다 볼 수 있고, election 만 가진 계정으로는 ⑧ 을 따로 본다.
4. 확인 차례:
   1. 처음 화면에 묶음 **「🗳️ 선거」** · 메뉴 「📝 헌금내역조회동의서」가 뜬다(election 만 가진 분은 이 하나만).
   2. 메뉴를 열면 받는 기간 카드 — 「받는 기간을 아직 정하지 않았어요」. 시작일·마감일을 달력으로 고르면 「기간 저장」이 켜지고, 저장하면 토스트 + 「받는 중이에요/시작 전이에요」.
   3. 붙여 넣기 칸에 `성명<탭>교구<탭>목장` 머리글 + 가짜 이름 두 줄 + 같은 줄 하나 + 칸이 모자란 줄 하나를 넣고 「명단에 더하기」 → 「2줄 더했어요 · 1줄은 이미 있어서 건너뛰었어요 · 틀린 줄 1개」와 틀린 줄 번호. 틀린 줄이 있으면 글이 남고, 모두 들어가면 칸이 비워진다.
   4. 현황 셈 「전체 N · 앱 0 · 종이 0 · 아직 N」 · 줄마다 이름·소속·배지 「동의한 곳 : 아직」·「낸 시각 —」·「앱 계정 있음/없음」.
   5. 「종이로 받음」 → 배지가 「동의한 곳 : 종이」 · 「낸 시각」에 표시한 날짜와 시·분(KST), 단추가 「종이 풀기」로 → 풀면 「동의한 곳 : 아직」으로 되돌아간다.
   6. (Task 1 SQL 이 든 개발 DB 에서) 서비스 키로 한 줄에 `via='app'` 기록을 넣고(시험 코드의 `rest()` 와 같은 방법) 다시 불러오면 「동의한 곳 : 앱」 · 「낸 시각 2026.12.○○ ○○:○○ · 입력 번호 010-…」 · 교적 대조 글이 보이고 「종이로 받음」 단추가 없다.
   7. 「빼기」 → 확인 창(이름·소속 · 기록이 있는 줄은 「이분의 동의 기록(동의한 곳 : …)도 함께 지워져요(동의를 거두시거나 번호를 고치실 때 이렇게 지운 뒤 다시 더해요). 되돌릴 수 없어요.」 · 아직인 줄은 「아직 낸 동의 기록은 없어요.」) → 「빼기」 → 줄이 사라진다.
   8. 「엑셀로 받기」 → `헌금내역조회동의_<오늘>.xlsx` 가 내려오고 열어 보면 머리글(이름 · 소속 · 동의한 곳 · 낸 시각 · 입력 번호 · 교적 대조 · 앱 계정) + 줄들 — 「동의한 곳」 칸 값은 앱/종이/아직 · 「낸 시각」은 `2026.12.15 15:25` 꼴(KST 날짜와 시·분).
   9. **총괄 계정에만** 맨 아래 「선거가 끝난 뒤 · 기록 모두 지우기」가 보인다 — election 만 가진 계정으로 들어가면 이 카드가 아예 없다(권한 거절은 서버가 따로 막는다). 시험은 「그만두기」까지만 누른다. 개발 명단이 비어 있거나 시험 줄뿐일 때만 `지움` 을 쳐서 끝까지 해 본다(「지움」이 아닌 글을 치면 「「지움」이라고 정확히 쳐야 해요」).
   10. 폭: 360 · 412px 에서 단추가 잘리지 않고, 1024px 이상에서 목록이 두 칸 격자.
5. 정리: 시험으로 넣은 줄·기간을 지운다(위 ⑦ · 총괄 계정으로 「기록 모두 지우기」 — 개발이 비어 있을 때만). 내가 띄운 서버만 PID 로 끈다.

- [ ] **Step 11: 커밋**

```bash
cd /c/Projects/church-admin/.worktrees/consent
git add -- js/menus/election/consent-logic.js js/menus/election/consent.js js/menus/registry.js js/core/icons.js css/admin.css tests/consent-logic.test.mjs tests/registry.test.mjs tests/home-view.test.mjs tests/be-history-logic.test.mjs
git diff --cached --stat
git commit -m "feat(선거관리위원회): 헌금내역조회동의서 화면 — 받는 기간 · 명단 붙여넣기 · 앱/종이/아직 현황 · 종이로 받음 · 빼기 · 엑셀 · 기록 모두 지우기(총괄만)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

기대: `--stat` 에 아홉 파일(새 셋 · 고친 여섯). (푸시·운영 배포는 이 구역에 없다 — 화면은 main 푸시가 곧 운영 배포라 계획서 Task 11 에서만.)

---

### Task 7: 문과 단추 — api 세 메서드 · 첫 화면 단추 · 지연 파일 줄

**일하는 곳:** worktree `C:/Projects/v2-wt/consent`(가지 `offering-consent`). 아래 경로는 모두 그 안이다. 줄 번호는 origin/main 2026-12-11(v3.772) 기준 근처이니 grep 으로 다시 찾는다. 「고치기 전」 글은 모두 그 파일에 **정확히 한 번** 있다(Edit 의 `old_string` 으로 그대로 쓴다 — 작업 파일이 CRLF 여도 Edit 가 맞춰 준다).

**Files:**
- Modify: `js/api.js` — `ministryView2027:` 줄(216줄 근처) 바로 위에 세 메서드.
- Modify: `app.js`
  - `function relayVisible() {` 블록(752줄 근처) 바로 아래에 `OC_SHOW_KEY` · `ocVisibleCached` · `refreshOcVisible`.
  - `enterAfterLogin` 의 두 자리(1903줄 · 1922줄 근처 — `refreshMinistryTester();` 를 부르는 곳).
  - `clearPersonalData`(2150~2170줄 근처) — 주석 한 줄 · 지우기 조건 한 줄.
  - `LAZY_JS`(193줄 근처) — `relay:` 줄 바로 위에 한 줄.
  - `HA_GROUPS`(1068줄 근처) 「교회 생활」 줄 · `HA_ROW_ICON`(1097줄 근처) 마지막 줄 위에 한 줄.
  - 옛 첫 화면 템플릿(3969줄 근처) — 「교회 생활」 제목 조건 · 봉사 당번 단추 아래.
  - 단추 연결(4125줄 근처) — 봉사 당번 연결 블록 아래.
- Modify: `tools/preflight.py` — `PURE_TESTS += ["tests/relay-front.test.cjs"]` 줄(184줄 근처) 아래에 두 줄.
- Create: `tests/offering-consent-front.test.cjs`
- (고치지 않음) `tests/lazy-load.test.cjs` 의 「이름 겹침」 목록에 `js/offering-consent.js` 를 더하는 것은 **Task 8 Step 5** — 파일이 생기기 전에 더하면 그 시험이 읽다가 죽는다.

**Interfaces:**
- Consumes (구역 A 이름 표): 서버 액션 `ocVisible` `{user_id}` → `{ok, show}` · `ocStatus` `{user_id}` · `ocSubmit` `{user_id, phone, agree:true, formVer}`. **`ocCancel` 은 없다**(친구 2026-12-11 — 「제출 취소」 없음). 확인 번호 `device` 는 `supaCall` 이 알아서 싣는다(`js/api.js` 5~10줄 — `localStorage["life-device"]`). `supaCall` 은 응답에 `error` 가 있으면 `Error(코드)` 로 던진다(`js/api.js` 98줄).
- Produces: `api.ocVisible(user_id)` · `api.ocStatus(user_id)` · `api.ocSubmit(user_id, phone, formVer)` / `app.js`: `OC_SHOW_KEY = "oc-show-"` · `ocVisibleCached()` · `refreshOcVisible()` · 단추 id `open-offering-consent` · `LAZY_JS.offeringConsent = { src: "js/offering-consent.js", fn: "openOfferingConsent" }`.

**설계 결정(까닭):**
- 문은 사람마다 다르다(명단) → 캐시 키는 `oc-show-<user_id>`(`ministry-tester::` 와 같은 꼴). 값은 `"1"` 일 때만 참 — `"true"`·`"on"`·빈 값은 거짓(스킬 gated-feature ②).
- 서버에 못 물으면(`ok !== true` · 통신 실패) 캐시를 **그대로 둔다**(「모름」을 「없음」으로 바꾸지 않는다). 캐시가 없으면 숨김.
- 값이 바뀌고 첫 화면(`.todo-go`)이 떠 있으면 `renderSummary()` 로 그 자리에서 다시 그린다(`refreshMinistryTester` 와 같은 까닭).
- 부르는 자리: `enterAfterLogin` 의 `refreshMinistryTester()` 바로 뒤(로그인한 사람이 있어야 묻는다) + `syncProgress` 뒤 user_id 가 바뀐 자리. 부팅 줄(396줄 근처 `refreshRelayOpen()` 들)은 로그인 전이라 쓰지 않는다.
- 로그아웃(`clearPersonalData`)에서 `oc-show-` 키를 지운다(공용 기기에서 앞사람 user_id 가 남지 않게).
- 확인 번호 문 `lifeEnter` 를 건다(교회 생활 묶음 · 설계서 §2). 화면 코드는 미리 받지 않는다 — 명단에 든 소수만 보는 단추이고, 누를 때 `loadLazyJs` 를 먼저 걸어 확인 번호 창을 묻는 동안 함께 받는다.
- `appAlert` 문구는 기존 단추(교육·당번)와 같은 꼴.

- [ ] **Step 1: 실패하는 시험을 쓴다** — `tests/offering-consent-front.test.cjs` 새 파일.

```js
// 📝 헌금내역조회동의서(앱으로 받기) — 화면 쪽 시험(2026-12-11 · 설계 docs/superpowers/specs/2026-12-11-offering-consent-design.md §3)
//
//   node --test tests/offering-consent-front.test.cjs
//
// ⚠️ 꾸러미를 쓰지 않는다(node:test·node:assert·node:fs·node:path·node:vm 뿐) — tools/preflight.py 가 배포 앞 그물에 건다.
// ⚠️ 예시 이름은 꾸민 값(홍길동 · 믿음교구 99목장)만 — 저장소가 공개다.
//
// 무엇을 지키나
//   ① js/api.js 메서드 셋 — 액션 이름 · body 칸(이름 표 그대로) · 취소 메서드는 없다(친구 2026-12-11)
//   ② 문 — 캐시가 없으면 숨김 · "1" 일 때만 보임 · 못 물으면 캐시 그대로 · 값이 바뀌면 첫 화면을 다시 그림
//   ③ 배선 — HA_GROUPS 「교회 생활」 끝 · 줄 아이콘 · 옛 첫 화면 단추 · 제목 조건 · 누름(확인 번호 문 + 지연 파일) · LAZY_JS · 부르는 자리 · 로그아웃 때 지움
//   ④ (Task 8) js/offering-consent.js 순수 함수 · 글 · 「동의 확인」 화면 · 들어오는 길 · OC_FORM_VER 가 서버 상수와 같은가
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const read = (...f) => fs.readFileSync(path.join(__dirname, '..', ...f), 'utf8').replace(/\r\n/g, '\n');
const APP = read('app.js');
const API = read('js', 'api.js');
const J = (x) => JSON.parse(JSON.stringify(x));   // 다른 realm(vm) 의 객체를 견줄 때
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
const tick = () => new Promise((ok) => setTimeout(ok, 5));

test('① js/api.js — 헌금내역조회동의서 메서드 셋(액션 이름 · body 칸 = 이름 표) · 취소 메서드 없음', () => {
  const s = API.indexOf('const api = {'), e = API.indexOf('\n};', s);
  assert.ok(s >= 0 && e > s, 'api 객체를 못 찾았다 — 이 검사가 낡았다');
  const api = vm.runInNewContext('(' + API.slice(s + 'const api = '.length, e + 2) + ')', { supaCall: (a, p) => [a, p] });
  assert.deepEqual(J(api.ocVisible('u1')), ['ocVisible', { user_id: 'u1' }]);
  assert.deepEqual(J(api.ocStatus('u1')), ['ocStatus', { user_id: 'u1' }]);
  assert.deepEqual(J(api.ocSubmit('u1', '010-1234-5678', '2026-12-v1')), ['ocSubmit', { user_id: 'u1', phone: '010-1234-5678', agree: true, formVer: '2026-12-v1' }]);
  assert.equal(api.ocCancel, undefined, '「제출 취소」는 없다(친구 2026-12-11 — 거두기는 선거관리위원회 「빼기」)');
  assert.ok(!API.includes('ocCancel'), 'js/api.js 에 ocCancel 글자가 없다');
});

// 문 구간만 잘라 돌린다 — localStorage · loadUser · api · document · renderSummary 만 쓴다
function mkDoor(opts) {
  opts = opts || {};
  const store = Object.assign({}, opts.store || {});
  const log = { render: 0, asked: [] };
  const ctx = {
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    loadUser: () => (opts.noUser ? null : { user_id: opts.uid || 'u1' }),
    window: { api: {} },
    document: { querySelector: (sel) => (opts.onHome && sel === '.todo-go' ? {} : null) },
    renderSummary: () => { log.render++; },
  };
  ctx.window.api.ocVisible = (uid) => { log.asked.push(uid); return opts.reply ? opts.reply() : Promise.resolve({ ok: true, show: true }); };
  ctx.api = ctx.window.api;
  vm.createContext(ctx);
  vm.runInContext([constLine('OC_SHOW_KEY'), fnSrc('ocVisibleCached'), fnSrc('refreshOcVisible')].join('\n'), ctx);
  return { ctx, store, log };
}

test('② 문 — 캐시가 없으면 숨김 · 값이 "1" 일 때만 보임 · 사람마다 따로', () => {
  assert.equal(mkDoor().ctx.ocVisibleCached(), false, '캐시 없음 = 모름 = 숨김');
  assert.equal(mkDoor({ store: { 'oc-show-u1': '1' } }).ctx.ocVisibleCached(), true);
  for (const bad of ['0', '', 'true', 'on', 'yes', '2']) assert.equal(mkDoor({ store: { 'oc-show-u1': bad } }).ctx.ocVisibleCached(), false, JSON.stringify(bad) + ' 는 참이 아니다');
  assert.equal(mkDoor({ store: { 'oc-show-u2': '1' } }).ctx.ocVisibleCached(), false, '다른 분의 캐시는 안 본다');
  assert.equal(mkDoor({ noUser: true, store: { 'oc-show-u1': '1' } }).ctx.ocVisibleCached(), false, '로그인 전');
});

test('② 문 — 서버 값을 담는다 · show 가 true 일 때만 "1" · 못 물으면 캐시 그대로 · 바뀌면 첫 화면을 다시 그린다', async () => {
  let d = mkDoor({ reply: () => Promise.resolve({ ok: true, show: true }), onHome: true });
  d.ctx.refreshOcVisible(); await tick();
  assert.deepEqual(d.log.asked, ['u1']);
  assert.equal(d.store['oc-show-u1'], '1'); assert.equal(d.log.render, 1, '0 → 1 로 바뀌었고 첫 화면이 떠 있다');
  d = mkDoor({ store: { 'oc-show-u1': '1' }, reply: () => Promise.resolve({ ok: true, show: true }), onHome: true });
  d.ctx.refreshOcVisible(); await tick();
  assert.equal(d.log.render, 0, '값이 그대로면 다시 그리지 않는다');
  d = mkDoor({ store: { 'oc-show-u1': '1' }, reply: () => Promise.resolve({ ok: true, show: false }), onHome: true });
  d.ctx.refreshOcVisible(); await tick();
  assert.equal(d.store['oc-show-u1'], '0'); assert.equal(d.log.render, 1, '명단에서 빠졌다 — 단추가 사라지게 다시 그린다');
  d = mkDoor({ reply: () => Promise.resolve({ ok: true, show: 'true' }) });
  d.ctx.refreshOcVisible(); await tick();
  assert.equal(d.store['oc-show-u1'], '0', 'show 는 불리언 true 만 참');
  d = mkDoor({ reply: () => Promise.resolve({ ok: true, show: true }), onHome: false });
  d.ctx.refreshOcVisible(); await tick();
  assert.equal(d.log.render, 0, '첫 화면이 아니면 그리지 않는다(늦게 온 값이 다른 화면을 덮지 않게)');
  // 모름 — 캐시를 그대로 둔다
  for (const reply of [() => Promise.reject(new Error('net')), () => Promise.resolve({ ok: false, error: 'no-user' }), () => Promise.resolve(null)]) {
    d = mkDoor({ store: { 'oc-show-u1': '1' }, reply, onHome: true });
    d.ctx.refreshOcVisible(); await tick();
    assert.equal(d.store['oc-show-u1'], '1', '못 물으면 캐시를 바꾸지 않는다'); assert.equal(d.log.render, 0);
  }
  d = mkDoor({ noUser: true }); d.ctx.refreshOcVisible(); await tick();
  assert.deepEqual(d.log.asked, [], '로그인 전에는 묻지 않는다');
});

test('③ app.js 배선 — 묶음 · 줄 아이콘 · 옛 첫 화면 단추 · 제목 조건 · 누름 · 지연 파일 · 부르는 자리 · 지움', () => {
  const ha = APP.slice(APP.indexOf('const HA_GROUPS = ['), APP.indexOf('];', APP.indexOf('const HA_GROUPS = [')));
  const life = /\{ title: "교회 생활", ids: \[([^\]]*)\]/.exec(ha);
  assert.ok(life, '「교회 생활」 묶음을 못 찾았다');
  const ids = [...life[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
  assert.deepEqual(ids, ['open-ministry-history', 'open-edu', 'open-duty', 'open-offering-consent'], '「교회 생활」 끝에');
  const icon = APP.slice(APP.indexOf('const HA_ROW_ICON = {'), APP.indexOf('};', APP.indexOf('const HA_ROW_ICON = {')));
  assert.ok(icon.includes('"open-offering-consent": "pen"'), '줄 아이콘(기존 그림 pen)');
  assert.ok(APP.includes('${ocVisibleCached() ? \'<button class="summary-help" id="open-offering-consent">📝 헌금내역조회동의서</button>\' : ""}'), '옛 첫 화면 단추');
  assert.ok(APP.includes('${ministryVisible() || eduVisible() || dutyVisible() || ocVisibleCached() ? `<div class="grp-title">교회 생활</div>` : ""}'), '제목 조건');
  assert.ok(APP.includes('lifeEnter(() => withLazyJs("offeringConsent", () => {'), '확인 번호 문 → 지연 파일');
  assert.ok(APP.includes('if (typeof openOfferingConsent === "function") openOfferingConsent();'), '부르는 자리는 typeof 로 지킨다');
  assert.ok(APP.includes('loadLazyJs("offeringConsent").catch(() => {});'), '확인 번호 문을 묻는 동안 함께 받는다');
  assert.ok(/offeringConsent: \{ src: "js\/offering-consent\.js", fn: "openOfferingConsent" \},/.test(APP), 'LAZY_JS 한 줄');
  const bl = APP.slice(APP.indexOf('const b = document.getElementById("open-offering-consent")'), APP.indexOf('const b = document.getElementById("open-offering-consent")') + 900);
  assert.ok(!bl.includes('lazyJsSoon'), '미리 받지 않는다(명단에 든 소수만 보는 단추)');
  // 부르는 자리 — 로그인한 뒤 refreshMinistryTester 바로 뒤 · 사람이 바뀐 자리
  assert.ok(/refreshMinistryTester\(\); \/\/ 사역신청 시험 참여자[^\n]*\n  refreshOcVisible\(\);/.test(APP), 'enterAfterLogin 에서');
  assert.ok(APP.includes('{ refreshMinistryTester(); refreshOcVisible(); }'), 'user_id 가 바뀐 자리에서도');
  // 지움
  assert.ok(APP.includes('k.indexOf(MIN_TESTER_KEY) === 0 || k.indexOf(OC_SHOW_KEY) === 0)) {'), 'clearPersonalData 가 oc-show- 를 지운다');
});
```

- [ ] **Step 2: 돌려서 실패를 본다**

```bash
cd C:/Projects/v2-wt/consent && node --test tests/offering-consent-front.test.cjs 2>&1 | grep -E "^not ok|^# (pass|fail)"
```
기대: 네 시험 모두 `not ok` — ① `api.ocVisible is not a function` · ② 두 개 `const OC_SHOW_KEY 를 app.js 에서 못 찾았다` · ③ `「교회 생활」 끝에` — 끝 줄 `# pass 0` · `# fail 4`.

- [ ] **Step 3: `js/api.js` 세 메서드** — `ministryView2027:` 줄 바로 위에 더한다.

고치기 전:
```js
  ministryView2027: (user_id) => supaCall("ministryView2027", { user_id }),   // 📋 2027년 사역신청 현황(2026-11-30 · 읽기 전용 · 문 ministryView2027)
```
고친 뒤:
```js
  // 📝 헌금내역조회동의서(2026-12-11 · 화면 js/offering-consent.js) — 문은 서버가 판정한다(받는 기간 + 교구 계정 + 명단). supaCall 은 응답에 error 가 있으면 Error(코드)로 던진다(코드 = e.message → ocErrMsg).
  //   ocVisible 만 확인 번호를 안 본다(첫 화면 단추용) · ocStatus · ocSubmit 은 교회 생활 확인 번호(device — supaCall 이 싣는다)를 서버가 본다. 서버는 user_id 를 응답에 싣지 않는다.
  //   취소 액션은 없다(친구 2026-12-11) — 이미 앱으로 낸 분의 ocSubmit 은 서버가 덮어쓰지 않고 그 기록을 돌려준다. 거두기·번호 고치기는 선거관리위원회(교회 어드민 「빼기」).
  ocVisible: (user_id) => supaCall("ocVisible", { user_id }),
  ocStatus: (user_id) => supaCall("ocStatus", { user_id }),
  ocSubmit: (user_id, phone, formVer) => supaCall("ocSubmit", { user_id, phone, agree: true, formVer }),
  ministryView2027: (user_id) => supaCall("ministryView2027", { user_id }),   // 📋 2027년 사역신청 현황(2026-11-30 · 읽기 전용 · 문 ministryView2027)
```

- [ ] **Step 4: `app.js` — 문(캐시 · 묻기)** — `function relayVisible() { … }` 블록 바로 아래, `// 초대 링크(gocheok.onlybible.kr/?relay=코드)` 주석 위에 넣는다.

고치기 전:
```js
function relayVisible() {
  const v = relayCached();
  return v === "on" || (v === "test" && ministryTesterCached());
}
```
고친 뒤(위 네 줄은 그대로 두고 그 아래에 더한다):
```js
function relayVisible() {
  const v = relayCached();
  return v === "on" || (v === "test" && ministryTesterCached());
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
function refreshOcVisible() {
  const u = loadUser();
  if (!u || !u.user_id || !window.api || !api.ocVisible) return;
  const before = ocVisibleCached();
  api.ocVisible(u.user_id).then((d) => {
    if (!d || d.ok !== true) return;   // 모름 — 캐시를 그대로 둔다
    const now = d.show === true;
    try { localStorage.setItem(OC_SHOW_KEY + u.user_id, now ? "1" : "0"); } catch (e) {}
    // 값이 바뀌었고 첫 화면에 있으면 그 자리에서 다시 그린다(refreshMinistryTester 와 같은 까닭 — 명단에 든 날 앱을 두 번 켜야 보이면 안 된다)
    if (before !== now && document.querySelector(".todo-go")) renderSummary();
  }).catch(() => {});   // 못 받으면 캐시를 그대로 둔다
}
```
(`window.api` — `refreshMinistryTester` 가 쓰는 꼴 그대로. `api` 는 `js/api.js` 의 `const api`.)

- [ ] **Step 5: `app.js` — 부르는 자리 · 지움 · LAZY_JS · 묶음 · 아이콘** — 일곱 자리를 고친다(모두 「고치기 전」 글이 파일에 한 번).

① `enterAfterLogin` — 고치기 전:
```js
  refreshMinistryTester(); // 사역신청 시험 참여자(명단에 들면 첫 화면에 🤝 · 2026-09-30)
```
고친 뒤:
```js
  refreshMinistryTester(); // 사역신청 시험 참여자(명단에 들면 첫 화면에 🤝 · 2026-09-30)
  refreshOcVisible();      // 📝 헌금내역조회동의서 문(명단에 들면 「교회 생활」에 단추 · 2026-12-11) — 서버가 판정, 값이 바뀌면 첫 화면을 다시 그린다
```
② 같은 함수 아래 — 고치기 전:
```js
  if (uidBeforeSync !== ((loadUser() || {}).user_id || "")) refreshMinistryTester();
```
고친 뒤:
```js
  if (uidBeforeSync !== ((loadUser() || {}).user_id || "")) { refreshMinistryTester(); refreshOcVisible(); }
```
③ `clearPersonalData` 주석 — 「시험 참여자 표식(ministry-tester::…」 문단의 끝 줄 바로 아래(그 뒤 「⚠️ 다른 사람별 키…」 문단 앞)에 한 줄. 고치기 전:
```js
  //   다음 실행까지 시험 회차 단추가 없다. 지우면 그 자리가 false → true 로 바뀌어 다시 부른다.
```
고친 뒤:
```js
  //   다음 실행까지 시험 회차 단추가 없다. 지우면 그 자리가 false → true 로 바뀌어 다시 부른다.
  //   📝 헌금내역조회동의서 문 캐시(oc-show-<user_id> · OC_SHOW_KEY)도 같은 까닭으로 지운다(2026-12-11 — 키에 앞사람 user_id 가 남는다).
```
④ `clearPersonalData` 의 지우기 반복문 — 고치기 전:
```js
                k.indexOf(MIN_TESTER_KEY) === 0)) {
```
고친 뒤:
```js
                k.indexOf(MIN_TESTER_KEY) === 0 || k.indexOf(OC_SHOW_KEY) === 0)) {
```
⑤ `LAZY_JS` — `relay:` 줄 바로 위에 한 줄. 고치기 전(그 줄의 앞부분 — 한 번 있다):
```js
  relay: { src: "js/relay.js", fn: "renderRelayHome" },
```
고친 뒤:
```js
  offeringConsent: { src: "js/offering-consent.js", fn: "openOfferingConsent" },   // 📝 헌금내역조회동의서(2026-12-11 · 문 ocVisibleCached 는 app.js · 명단에 든 소수만 보는 단추라 미리 받지 않고 확인 번호 문을 묻는 동안 받는다)
  relay: { src: "js/relay.js", fn: "renderRelayHome" },
```
⑥ `HA_GROUPS` — 고치기 전:
```js
  { title: "교회 생활", ids: ["open-ministry-history", "open-edu", "open-duty"] },   // 🤝 사역신청은 2026-11-29 「새 소식」 맨 위로(HA_NEWS · 친구)
```
고친 뒤:
```js
  { title: "교회 생활", ids: ["open-ministry-history", "open-edu", "open-duty", "open-offering-consent"] },   // 🤝 사역신청은 2026-11-29 「새 소식」 맨 위로(HA_NEWS · 친구) · 📝 헌금내역조회동의서는 끝에(2026-12-11 · 문 ocVisibleCached — 명단에 든 분만 · 아니면 줄째 없다)
```
⑦ `HA_ROW_ICON` — 마지막 줄 바로 위에 한 줄. 고치기 전:
```js
  "open-praise": "music", "open-sermon-archive": "tv", "open-youtube": "play",
```
고친 뒤:
```js
  "open-offering-consent": "pen",   // 📝 헌금내역조회동의서(2026-12-11) — 쓰는 펜(필사 단추와 같은 그림 · 새 경로 없음)
  "open-praise": "music", "open-sermon-archive": "tv", "open-youtube": "play",
```

- [ ] **Step 6: `app.js` — 옛 첫 화면 단추 · 제목 조건 · 누름** — 세 자리.

① 제목 — 고치기 전:
```js
    ${ministryVisible() || eduVisible() || dutyVisible() ? `<div class="grp-title">교회 생활</div>` : ""}
```
고친 뒤:
```js
    ${ministryVisible() || eduVisible() || dutyVisible() || ocVisibleCached() ? `<div class="grp-title">교회 생활</div>` : ""}
```
② 단추 — 봉사 당번 줄 바로 아래에 더한다. 고치기 전:
```js
    ${dutyVisible() ? `<button class="summary-help" id="open-duty">🙋 봉사 당번 신청${newBadge("duty")}</button>` : ""}
```
고친 뒤:
```js
    ${dutyVisible() ? `<button class="summary-help" id="open-duty">🙋 봉사 당번 신청${newBadge("duty")}</button>` : ""}
    ${/* 📝 헌금내역조회동의서(2026-12-11) — 문은 ocVisibleCached(서버가 명단·기간으로 판정 · 캐시 "1" 만 참). 지금 첫 화면(A안)은 HA_GROUPS 「교회 생활」 끝이 옮겨 담는다 */""}
    ${ocVisibleCached() ? '<button class="summary-help" id="open-offering-consent">📝 헌금내역조회동의서</button>' : ""}
```
③ 누름 — 봉사 당번 연결 블록의 끝 줄 아래에 새 블록. 고치기 전:
```js
    if (b) lazyJsSoon("duty"); }   // 단추가 보이면 미리 받아 둔다(한가할 때)
```
고친 뒤:
```js
    if (b) lazyJsSoon("duty"); }   // 단추가 보이면 미리 받아 둔다(한가할 때)
  { const b = document.getElementById("open-offering-consent"); if (b) b.addEventListener("click", () => {   // 📝 헌금내역조회동의서(2026-12-11) — 교회 생활 확인 번호 문 · 미리 받지 않는다(명단에 든 소수만 보는 단추)
      loadLazyJs("offeringConsent").catch(() => {});   // 아직 못 받았으면 확인 번호 문을 묻는 동안 함께 받는다
      lifeEnter(() => withLazyJs("offeringConsent", () => {   // 확인 번호 문 → 화면 코드(지연)
        if (typeof openOfferingConsent === "function") openOfferingConsent();
        else appAlert("헌금내역조회동의서 화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요.");
      }));
    }); }
```

- [ ] **Step 7: preflight 에 시험을 건다** — `tools/preflight.py`. 고치기 전:
```python
PURE_TESTS += ["tests/relay-front.test.cjs"]
```
고친 뒤:
```python
PURE_TESTS += ["tests/relay-front.test.cjs"]
# 📝 헌금내역조회동의서(2026-12-11) — 문(캐시 "1" 만 참 · 못 물으면 그대로) · 첫 화면 배선 · 순수 함수 · 「동의 확인」 화면 · OC_FORM_VER 가 서버 상수와 글자까지 같은가(docs/superpowers/specs/2026-12-11-offering-consent-design.md)
PURE_TESTS += ["tests/offering-consent-front.test.cjs"]
```
⚠️ `js/offering-consent.js` 는 Task 8 에서 만든다 — 이 Step 의 시험은 그 파일을 읽지 않는다(④ 시험은 Task 8 이 더한다).

- [ ] **Step 8: 통과를 확인한다** — 새 시험 + 이 줄들을 지키는 기존 시험 + 문법 + preflight.
```bash
cd C:/Projects/v2-wt/consent && node --test tests/offering-consent-front.test.cjs tests/home-groups.test.cjs tests/lazy-load.test.cjs tests/relay-front.test.cjs 2>&1 | grep -E "^# (tests|pass|fail)|^not ok"
node --check app.js && node --check js/api.js && echo 문법OK
python tools/preflight.py 2>&1 | tail -3
```
기대: `# tests 79` · `# pass 79` · `# fail 0` · `문법OK` · preflight 끝 줄 「모두 통과 — 배포해도 된다」. `home-groups.test.cjs` 가 새 단추 id 를 「템플릿 ↔ HA_GROUPS ↔ HA_ROW_ICON」 세 곳에서 모두 보고 통과해야 한다(이 시험은 고치지 않는다 — 단추가 제 자리에 있으면 저절로 통과). preflight 는 구역 A 의 `tests/oc-sql.test.cjs` · `tests/oc-api.test.cjs` 도 돌리므로 Task 1·2 가 이 가지에 커밋돼 있어야 한다 — 거기서 걸리면 구역 A 의 시험·SQL 을 먼저 맞춘다(이 Task 의 시험을 느슨하게 하지 않는다).

- [ ] **Step 9: 커밋**
```bash
cd C:/Projects/v2-wt/consent && git add -- js/api.js app.js tools/preflight.py tests/offering-consent-front.test.cjs && git diff --cached --stat && git commit -m "$(cat <<'EOF'
feat(헌금내역조회동의서): 앱 문과 단추 — api 셋 · 첫 화면 「교회 생활」 끝 단추(서버 판정 · 캐시 1 만 참) · 지연 파일 줄 · 시험

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
)"
```
기대: `--stat` 에 위 네 파일만(남의 것이 섞였으면 `git reset` 하고 `git apply --cached` 로 내 헝크만). 푸시하지 않는다. `python tools/bump.py` 도 하지 않는다(Task 11).

---

### Task 8: 동의서 화면 — `js/offering-consent.js` + `style.css`

**Files:**
- Create: `js/offering-consent.js`
- Modify: `style.css` — 파일 맨 끝에 `/* 📝 헌금내역조회동의서 … */` 한 덩어리(`.oc-*` · 어두운 모드 짝 · 큰 글씨 줄). 비슷한 자리: 교육 화면 `.edu-wrap` 규칙(5684줄 근처) · 릴레이의 큰 글씨 줄 `html[data-fs="lg"] .rl-body …`(8860줄 근처).
- Modify: `tests/offering-consent-front.test.cjs` — ④ 시험 덧붙임
- Modify: `tests/lazy-load.test.cjs` 204줄 근처 — 「이름 겹침」 파일 목록 끝 `'js/relay.js'` 뒤에 `'js/offering-consent.js'`

**Interfaces:**
- Consumes: `api.ocStatus(uid)` → `{ ok:true, open:true, who:{name, so}, record:null|{via:"app"|"paper", at:ISO, phone}, formVer }` / `api.ocSubmit(uid, phone, formVer)` → `{ ok:true, record:{via:"app", at, phone} }`(이미 앱으로 냈으면 서버가 덮어쓰지 않고 그 기록) · 실패는 `Error(code)`(code = `no-user` `not-listed` `closed` `pin-needed` `pin-locked` `bad-phone` `need-agree` `old-form` `paper-done`) · 서버 `supabase/functions/api/offering-consent.ts` 의 `OC_FORM_VER`(구역 A) · app.js 의 `loadUser` `renderSummary` `renderEntryScreen` `homeFabLabel` `OC_SHOW_KEY`.
- Produces: `OC_FORM_VER = "2026-12-v1"` · `openOfferingConsent()` · 순수 `ocPhoneOk(s): boolean` · `ocPhoneFmt(s): string` · `ocDateText(d: Date): string`(KST `2026년 12월 11일`) · `ocDayText(iso): string`(같은 꼴 · 서버 시각 글에서) · `ocAtText(iso): string`(`2026년 12월 11일(금) 오후 3시 25분`) · `ocErrMsg(e): string` · `ocRow(k, v): string` · `ocFormHtml(who, dateText): string` · `ocDoneHtml(record, who): string`(「동의 확인」) · `OC_NOTES`(안내 세 줄) · `OC_ASK`(「동의 확인」 맨 아래 한 줄).

**설계 결정(까닭):**
- 글은 설계서 §3-3 그대로(종이 양식 · 아래 안내 **세 줄** 글자 그대로 · 종이 양식 맨 끝의 제출 장소 문장은 **뺀다**). 시험이 세 문장이 이 파일에 있는지, 그 문장(「비치함」)이 없는지 본다. 화면 글에 「본인 확인」이라는 말을 쓰지 않는다(설계서 §2 — 전화번호 입력은 그런 확인이 아니다 · 시험이 파일 전체를 본다 — 주석에도 쓰지 않는다).
- **낸 분은 들어올 때마다 「동의 확인」 화면**(설계서 §3-3 · 친구 2026-12-11): 「✅ 동의하셨어요」 + 동의서 머리(제목 · 「대한예수교 장로회 고척교회 선거관리위원회 귀중」 · 1. 사용목적 · 2. 자료조회의 범위) + 「이름 : 값」 줄(동의자 성명 · 소속교구/목장 · 전화번호 · **동의 일시** · **동의한 곳 : 앱**) + 맨 아래 한 줄 「동의를 거두시거나 전화번호를 고치시려면 선거관리위원회에 말씀해 주세요.」. 동의 일시는 **서버 `record.at`** 을 KST 로 — 해·요일·오전/오후·시·분(이 폰의 시계가 아니다). 성명·소속은 지금 계정(`who`)에서.
- 종이로 받음: 같은 꼴이되 전화번호 줄 없이 **「동의한 곳 : 종이」 · 「선거관리위원회 확인 : 2026년 12월 9일」**(날짜만 — 담당자가 표시한 날이지 서명하신 시각이 아니므로 「동의 일시」라고 쓰지 않는다) · 입력칸 없음.
- **취소 단추는 없다**(친구 2026-12-11 · 「제출 취소」 없음). 서버도 취소 액션이 없고, 이미 앱으로 낸 분의 `ocSubmit` 은 덮어쓰지 않고 그 기록을 돌려준다(두 번 눌림 · 재시도) — 화면은 받은 기록으로 「동의 확인」을 그린다. 거두기·번호 고치기는 선관위 「빼기」 → 필요하면 다시 더해 새로 내시게.
- 성명·소속은 서버가 준 `who` — 입력칸이 아니다(고칠 수 없음). 서버가 `user_id` 로 계정을 꺼내 맞댄 값이다.
- 화면은 `edu.js` 의 짜임을 빌린다 — `.edu-wrap`(폭 560px · 아래 여백) · `.edu-title` · `.edu-empty` · `.ev-loading` · `.home-fab`(첫 화면으로). 새 클래스는 `.oc-*` 만.
- 큰 글씨: 이 앱의 큰 글씨는 `html[data-fs="lg"|"xl"] .선택자` 줄을 하나씩 두는 방식이다(style.css 194줄 · 릴레이 `.rl-*` 8860줄 근처). 교육 화면 `.edu-*` 에는 그 줄이 없다 — 따라 하지 않고 `.oc-*` 에는 둔다(본문 15 → 17 → 19px).
- 서버 글자(성명 · 소속 · 번호)는 모두 `ocEsc` 를 거쳐 그린다.
- 시각 글은 ISO 글(서버 `record.at` 꼴)을 받는 함수(`ocAtText` · `ocDayText`)로 만든다 — 시험이 vm 안팎 Date 가 달라도(realm) 같은 값을 본다. `ocDateText(d)` 는 `instanceof Date` 대신 `getTime` 을 본다(같은 까닭).
- 오류 말: `pin-needed` 는 기존 `lifeEnter` 흐름에 맞게 「교회 생활 확인 번호를 먼저 넣어 주세요. 첫 화면에서 이 단추를 다시 눌러 주세요.」(단추를 다시 누르면 `lifeEnter` 가 서버에 다시 묻는다) · `pin-locked` 는 기존 잠김 창(`openLifeLocked`)의 말을 따른다. `lifeEnter` 가 이미 문을 지났으므로 보통은 안 보이고, 기기 토큰이 서버에서 어긋난 드문 경우의 마지막 안내다. `old-form` 은 「앱을 새로 고쳐 주세요」 꼴.
- `not-listed` · `closed` 를 받으면 그 분의 문 캐시를 `"0"` 으로 바꿔(첫 화면으로 돌아갔을 때 단추가 사라지게) 둔다.
- 이 파일은 지연 파일이다 — 맨 위 이름은 모두 `oc`/`OC_` 로 시작하고 `app.js`(`OC_SHOW_KEY` · `ocVisibleCached` · `refreshOcVisible`)와 겹치지 않는다(겹치면 받는 순간 SyntaxError). 맨 위에 선언이 아닌 코드를 두지 않는다.

- [ ] **Step 1: 실패하는 시험을 덧붙인다** — `tests/offering-consent-front.test.cjs` 맨 끝에.

```js
// ───────── ④ js/offering-consent.js (Task 8) ─────────
const OCJS = read('js', 'offering-consent.js');
const CSS = read('style.css');
const NET = '지금 보낼 수 없어요. 잠시 뒤 다시 해 주세요.';
const ASK = '동의를 거두시거나 전화번호를 고치시려면 선거관리위원회에 말씀해 주세요.';
const txt = (h) => String(h).replace(/<[^>]+>/g, '');   // 그려진 글(태그를 뺀 것)
function ocCtx() {   // 맨 위가 선언뿐이라 DOM 없이 돌아간다
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(OCJS, ctx);
  return ctx;
}
// 들어오는 길을 가짜 화면으로 돌린다 — document 는 .oc-wrap 하나와 id 로 찾는 칸만 · 단추의 누름은 on<이름> 으로 남긴다
function ocRun(status, submit) {
  const wrap = { innerHTML: '' }, els = {}, calls = [], store = {};
  const el = (id) => els[id] || (els[id] = { id, value: '', checked: false, disabled: false, hidden: false, innerHTML: '', textContent: '',
    addEventListener(t, f) { this['on' + t] = f; }, focus() {} });
  const ctx = {
    document: { querySelector: (s) => (s === '.oc-wrap' ? wrap : null), getElementById: el },
    window: { scrollTo() {} },
    localStorage: { setItem: (k, v) => { store[k] = String(v); }, getItem: (k) => (k in store ? store[k] : null) },
    loadUser: () => ({ user_id: 'u1' }), homeFabLabel: () => '첫 화면으로', renderSummary() {}, renderEntryScreen() {},
    api: {
      ocStatus: (uid) => { calls.push(['ocStatus', uid]); return status(); },
      ocSubmit: (uid, phone, ver) => { calls.push(['ocSubmit', uid, phone, ver]); return submit(); },
    },
  };
  vm.createContext(ctx);
  vm.runInContext('const OC_SHOW_KEY = "oc-show-";', ctx);   // app.js 의 것(브라우저에선 전역 이름으로 보인다)
  vm.runInContext(OCJS, ctx);
  return { ctx, wrap, els, calls, store };
}

test('④ OC_FORM_VER — 서버 상수(supabase/functions/api/offering-consent.ts)와 글자까지 같다', () => {
  const srv = /OC_FORM_VER\s*=\s*"([^"]+)"/.exec(read('supabase', 'functions', 'api', 'offering-consent.ts'));
  const cli = /\nvar OC_FORM_VER = "([^"]+)";/.exec(OCJS);
  assert.ok(srv, '서버 상수를 못 찾았다'); assert.ok(cli, '화면 상수를 못 찾았다');
  assert.equal(cli[1], srv[1], '문구 판이 갈렸다 — 서버가 old-form 으로 모두 돌려보낸다');
  assert.equal(ocCtx().OC_FORM_VER, srv[1]);
});

test('④ ocPhoneOk — 숫자만 세어 10~11자리 · 01 로 시작(서버 ocPhoneNorm 과 같은 판정)', () => {
  const c = ocCtx();
  for (const ok of ['010-1234-5678', '01012345678', '010 1234 5678', '011-123-4567', '0111234567', ' 010.1234.5678 ', '010-1234-567']) assert.equal(c.ocPhoneOk(ok), true, ok);
  for (const bad of ['', '010-123-456', '010-1234-56789', '02-2686-5871', '110-1234-5678', '번호', null, undefined, '010-1234-5678-9']) assert.equal(c.ocPhoneOk(bad), false, String(bad));
});

test('④ ocPhoneFmt — 010-1234-5678 / 011-123-4567 꼴 · 맞지 않으면 그대로', () => {
  const c = ocCtx();
  assert.equal(c.ocPhoneFmt('01012345678'), '010-1234-5678');
  assert.equal(c.ocPhoneFmt('010 1234 5678'), '010-1234-5678');
  assert.equal(c.ocPhoneFmt('0111234567'), '011-123-4567');
  assert.equal(c.ocPhoneFmt('010123'), '010123', '다 안 쳤으면 손대지 않는다');
});

test('④ 날짜·시각 글(KST) — ocAtText 해·요일·오전/오후·시·분 · ocDayText 날짜만(서버 ISO 글) · ocDateText 오늘', () => {
  const c = ocCtx();
  // 시각은 서버 record.at 꼴(ISO 글)로 넘긴다 — 이 폰 시계·시간대와 상관없이 같은 글
  assert.equal(c.ocAtText('2026-12-11T06:25:00.000Z'), '2026년 12월 11일(금) 오후 3시 25분', '설계서 §3-3 의 꼴');
  assert.equal(c.ocAtText('2026-12-11T06:05:00Z'), '2026년 12월 11일(금) 오후 3시 5분');
  assert.equal(c.ocAtText('2026-12-11T00:30:00Z'), '2026년 12월 11일(금) 오전 9시 30분');
  assert.equal(c.ocAtText('2026-12-10T15:00:00Z'), '2026년 12월 11일(금) 오전 12시 0분', 'UTC 로는 어제 — KST 자정은 오전 12시');
  assert.equal(c.ocAtText('2026-12-11T03:00:00Z'), '2026년 12월 11일(금) 오후 12시 0분', '정오는 오후 12시');
  assert.equal(c.ocAtText('2026-12-13T01:00:00Z'), '2026년 12월 13일(일) 오전 10시 0분', '일요일');
  assert.equal(c.ocAtText('2026-12-31T15:30:00Z'), '2027년 1월 1일(금) 오전 12시 30분', 'KST 로 해가 바뀐 밤');
  assert.equal(c.ocAtText('엉뚱'), ''); assert.equal(c.ocAtText(null), ''); assert.equal(c.ocAtText(undefined), '');
  assert.equal(c.ocDayText('2026-12-09T03:00:00.000Z'), '2026년 12월 9일');
  assert.equal(c.ocDayText('2026-12-08T15:00:00Z'), '2026년 12월 9일', 'UTC 로는 어제여도 KST 로는 그날');
  assert.equal(c.ocDayText('x'), ''); assert.equal(c.ocDayText(null), '');
  // ocDateText(Date) — 동의서의 「오늘」. Date 는 vm 안에서 만든다(바깥 Date 는 다른 realm)
  const day = (iso) => vm.runInContext('ocDateText(new Date(' + JSON.stringify(iso) + '))', c);
  assert.equal(day('2026-12-11T00:00:00+09:00'), '2026년 12월 11일');
  assert.equal(day('2026-12-10T15:30:00Z'), '2026년 12월 11일', 'UTC 로는 어제여도 KST 로는 오늘');
  assert.equal(day('2026-12-11T14:59:59Z'), '2026년 12월 11일');
  assert.equal(day('2026-12-11T15:00:00Z'), '2026년 12월 12일');
  assert.equal(c.ocDateText(new Date('2026-12-11T00:00:00+09:00')), '2026년 12월 11일', '바깥 realm 의 Date 도 받는다(instanceof 를 안 쓴다)');
  assert.equal(c.ocDateText(new Date('x')), ''); assert.equal(c.ocDateText(null), ''); assert.equal(c.ocDateText('2026-12-11'), '');
});

test('④ ocErrMsg — 오류 말(성도님 탓으로 들리지 않게) · 코드 문자열도 Error 도 받는다', () => {
  const c = ocCtx();
  assert.equal(c.ocErrMsg(new Error('closed')), '받는 기간이 끝났어요. 선거관리위원회에 문의해 주세요.');
  assert.equal(c.ocErrMsg('not-listed'), '이 동의서를 낼 수 있는 분이 아니에요.');
  assert.equal(c.ocErrMsg('bad-phone'), '휴대폰 번호를 다시 확인해 주세요.');
  assert.equal(c.ocErrMsg('need-agree'), '동의에 체크해 주세요.');
  assert.match(c.ocErrMsg('old-form'), /새로 고쳐/);
  assert.match(c.ocErrMsg('pin-needed'), /교회 생활 확인 번호/, '기존 lifeEnter 흐름의 말 — 확인 번호');
  assert.match(c.ocErrMsg('pin-locked'), /오늘은 여기까지예요/);
  assert.match(c.ocErrMsg('paper-done'), /종이 동의서/);
  assert.equal(c.ocErrMsg(new Error('Failed to fetch')), NET, '통신 실패 · 모르는 코드');
  assert.equal(c.ocErrMsg('no-record'), NET, '취소 액션이 없으니 그 코드도 모르는 코드');
  assert.equal(c.ocErrMsg(undefined), NET);
});

test('④ 동의서 글 — 종이 양식 그대로 · 안내 세 줄 글자 그대로 · 제출 장소 문장은 뺌 · 성명·소속은 입력칸이 아님 · 「본인 확인」이란 말 없음', () => {
  const c = ocCtx();
  const html = c.ocFormHtml({ name: '홍<b>길동', so: '믿음교구 99목장' }, '2026년 12월 11일');
  for (const s of ['개인정보(헌금내역)조회 동의서', '대한예수교 장로회 고척교회 선거관리위원회 귀중',
    '본인은 교회에 있는 아래의 사용목적에 맞게 헌금내역(24~26년)을 조회하는데 대하여 동의합니다.',
    '— 아 래 —', '1. 사용목적 : 항존직 선거관리위원회가 조회', '2. 자료조회의 범위 : 2024~2026년 헌금내역',
    '2026년 12월 11일', '전화번호', '위 내용을 읽고 동의합니다'])
    assert.ok(html.includes(s), '빠진 글: ' + s);
  assert.ok(txt(html).includes('동의자 성명 : 홍&lt;b&gt;길동'), '성명 줄 · 이름은 이스케이프해서 그린다');
  assert.ok(txt(html).includes('소속교구/목장 : 믿음교구 99목장'));
  assert.ok(!html.includes('홍<b>'));
  // 안내 세 줄 — 글자 그대로(친구 결정 2026-12-11). 파일에도 · 그려진 글에도
  const NOTES = ['동의하지 않으실 수 있습니다. 다만 동의서를 제출하지 않으시면 후보에 오르지 못할 수 있습니다.',
    '앱으로 내신 동의 기록은 항존직 선거가 끝나면 지웁니다.', '앱으로 내시면 종이 동의서는 따로 내지 않으셔도 됩니다.'];
  for (const s of NOTES) { assert.ok(OCJS.includes(s), 'js/offering-consent.js 에 없다: ' + s); assert.ok(html.includes(s), '화면에 안 그려진다: ' + s); }
  assert.deepEqual(Array.from(c.OC_NOTES), NOTES, '순서도 이 차례');
  assert.ok(!OCJS.includes('비치함'), '종이 양식의 「사무실 비치함」 문장은 앱에서 뺀다');
  assert.ok(!OCJS.includes('본인 확인'), '「본인 확인」이라는 말을 쓰지 않는다(전화번호는 본인 확인이 아니다 — 설계서 §2)');
  assert.ok(!/<input[^>]*id="oc-name"/.test(html) && !/<input[^>]*id="oc-so"/.test(html), '성명·소속은 입력칸이 아니다');
  assert.ok(/<input[^>]*id="oc-phone"[^>]*inputmode="tel"/.test(html), '전화번호 칸 inputmode=tel');
  assert.ok(/id="oc-submit"[^>]*disabled/.test(html), '체크 전에는 제출 단추가 눌리지 않는다');
  assert.ok(html.includes('id="oc-agree"'));
});

test('④ 「동의 확인」 화면 — 동의서 머리 · 성명 · 소속 · 전화번호 · 동의 일시(서버 at · 해·요일·오전/오후·시·분) · 동의한 곳 : 앱 / 종이는 날짜만 · 취소 단추 없음 · 안내 한 줄', () => {
  const c = ocCtx();
  const WHO = { name: '홍길동', so: '믿음교구 99목장' };
  const app = c.ocDoneHtml({ via: 'app', at: '2026-12-11T06:25:00.000Z', phone: '010-1234-5678' }, WHO);
  const a = txt(app);
  for (const s of ['✅ 동의하셨어요', '개인정보(헌금내역)조회 동의서', '대한예수교 장로회 고척교회 선거관리위원회 귀중',
    '1. 사용목적 : 항존직 선거관리위원회가 조회', '2. 자료조회의 범위 : 2024~2026년 헌금내역',
    '동의자 성명 : 홍길동', '소속교구/목장 : 믿음교구 99목장', '전화번호 : 010-1234-5678',
    '동의 일시 : 2026년 12월 11일(금) 오후 3시 25분', '동의한 곳 : 앱', ASK])
    assert.ok(a.includes(s), '앱 — 빠진 글: ' + s);
  assert.ok(!a.includes('동의한 곳 : 종이') && !a.includes('선거관리위원회 확인 :'));
  const paper = c.ocDoneHtml({ via: 'paper', at: '2026-12-09T03:00:00.000Z', phone: '' }, WHO);
  const p = txt(paper);
  for (const s of ['✅ 동의하셨어요', '개인정보(헌금내역)조회 동의서', '대한예수교 장로회 고척교회 선거관리위원회 귀중',
    '동의자 성명 : 홍길동', '소속교구/목장 : 믿음교구 99목장', '동의한 곳 : 종이', '선거관리위원회 확인 : 2026년 12월 9일', ASK])
    assert.ok(p.includes(s), '종이 — 빠진 글: ' + s);
  assert.ok(!p.includes('동의 일시') && !p.includes('전화번호 :') && !/\d+시 \d+분/.test(p) && !p.includes('동의한 곳 : 앱'), '종이는 날짜만 — 서명하신 시각이 아니다 · 전화번호 줄 없음');
  for (const h of [app, paper]) {
    assert.ok(!h.includes('제출 취소') && !h.includes('<button') && !h.includes('<input'), '취소 단추·입력칸이 없다(친구 2026-12-11)');
  }
  const esc = c.ocDoneHtml({ via: 'app', at: '2026-12-11T06:25:00.000Z', phone: '<i>' }, { name: '홍<b>길동', so: '' });
  assert.ok(esc.includes('&lt;i&gt;') && esc.includes('홍&lt;b&gt;길동') && !esc.includes('<i>') && !esc.includes('홍<b>'), '번호·이름도 이스케이프');
});

test('④ 들어오는 길 — 낸 분은 바로 「동의 확인」 · 아직이면 동의서 → 제출 → 「동의 확인」 · 명단에서 빠지거나 기간이 끝나면 문을 닫는다', async () => {
  const WHO = { name: '홍길동', so: '믿음교구 99목장' };
  const REC = { via: 'app', at: '2026-12-11T06:25:00.000Z', phone: '010-1234-5678' };
  // 이미 앱으로 낸 분 — 다시 열면 동의서가 아니라 「동의 확인」으로 바로
  let d = ocRun(() => Promise.resolve({ ok: true, open: true, who: WHO, record: REC, formVer: '2026-12-v1' }));
  d.ctx.openOfferingConsent(); await tick();
  assert.deepEqual(d.calls, [['ocStatus', 'u1']]);
  assert.ok(d.wrap.innerHTML.includes('✅ 동의하셨어요'), '「동의 확인」 화면');
  assert.ok(txt(d.wrap.innerHTML).includes('동의 일시 : 2026년 12월 11일(금) 오후 3시 25분'), '서버 at 의 시각');
  assert.ok(!d.wrap.innerHTML.includes('id="oc-submit"') && !d.wrap.innerHTML.includes('id="oc-phone"'), '제출 칸이 없다');
  // 아직 — 동의서 → 체크 · 번호 → 제출(화면의 OC_FORM_VER 로) → 서버가 준 기록으로 「동의 확인」
  d = ocRun(() => Promise.resolve({ ok: true, open: true, who: WHO, record: null, formVer: '2026-12-v1' }), () => Promise.resolve({ ok: true, record: REC }));
  d.ctx.openOfferingConsent(); await tick();
  assert.ok(d.wrap.innerHTML.includes('id="oc-submit"'), '동의서');
  d.els['oc-agree'].checked = true; d.els['oc-agree'].onchange();
  assert.equal(d.els['oc-submit'].disabled, false, '체크하면 단추가 풀린다');
  d.els['oc-phone'].value = '123'; d.els['oc-submit'].onclick();
  assert.equal(d.calls.length, 1, '번호가 맞지 않으면 서버에 보내지 않는다');
  assert.equal(d.els['oc-err'].textContent, '휴대폰 번호를 다시 확인해 주세요.');
  d.els['oc-phone'].value = '010 1234 5678'; d.els['oc-submit'].onclick(); await tick();
  assert.deepEqual(d.calls[1], ['ocSubmit', 'u1', '010 1234 5678', '2026-12-v1'], '제출은 화면의 OC_FORM_VER 로');
  const t = txt(d.wrap.innerHTML);
  assert.ok(t.includes('✅ 동의하셨어요') && t.includes('동의자 성명 : 홍길동') && t.includes('동의한 곳 : 앱') && t.includes(ASK), '낸 뒤 「동의 확인」(성명은 ocStatus 의 who)');
  // 명단에서 빠짐 · 기간 끝 — 문 캐시를 "0" 으로(첫 화면으로 돌아가면 단추가 사라지게) · 말
  for (const [st, msg] of [[() => Promise.reject(new Error('not-listed')), '이 동의서를 낼 수 있는 분이 아니에요.'],
    [() => Promise.resolve({ ok: false, error: 'closed' }), '받는 기간이 끝났어요. 선거관리위원회에 문의해 주세요.']]) {
    d = ocRun(st); d.ctx.openOfferingConsent(); await tick();
    assert.equal(d.store['oc-show-u1'], '0', msg);
    assert.ok(d.wrap.innerHTML.includes(msg));
  }
  d = ocRun(() => Promise.reject(new Error('Failed to fetch'))); d.ctx.openOfferingConsent(); await tick();
  assert.equal(d.store['oc-show-u1'], undefined, '통신 실패는 문을 건드리지 않는다'); assert.ok(d.wrap.innerHTML.includes(NET));
});

test('④ 배선 — 서버 액션은 api 메서드 둘로만 · 취소 길 없음(친구 2026-12-11) · 교육 화면 틀 · 아이폰 띠 안 씀 · 큰 글씨 · 어두운 모드 짝', () => {
  assert.ok(OCJS.includes('api.ocStatus(') && OCJS.includes('api.ocSubmit(uid, phone.value, OC_FORM_VER)'));
  for (const s of ['ocCancel', 'oc-cancel', '제출 취소', 'appConfirm']) assert.ok(!OCJS.includes(s), '취소 길은 없다: ' + s);
  assert.ok(OCJS.includes(ASK), '취소 단추 대신 안내 한 줄');
  assert.ok(OCJS.includes('edu-wrap') && OCJS.includes('home-fab'), '교육 화면의 틀을 빌린다');
  assert.ok(!OCJS.includes('test-ref-sticky'), '아이폰 앱이 읽는 띠는 쓰지 않는다');
  for (const s of ['html[data-fs="lg"] .oc-paper', 'html[data-fs="xl"] .oc-paper', 'html[data-fs="lg"] .oc-phone', 'html[data-fs="xl"] .oc-phone',
    '.dark .oc-paper', '.dark .oc-v', '.dark .oc-err', '.dark .oc-btn'])
    assert.ok(CSS.includes(s), 'style.css 에 없다: ' + s);
});
```

- [ ] **Step 2: 돌려서 실패를 본다**
```bash
cd C:/Projects/v2-wt/consent && node --test tests/offering-consent-front.test.cjs 2>&1 | grep -E "^# (pass|fail)|ENOENT" | head -5
```
기대: `ENOENT … js\offering-consent.js`(읽을 파일이 없다 — 맨 위 `read` 에서) 로 파일 전체가 죽는다 — `# pass 0` · `# fail 1`.

- [ ] **Step 3: 화면 코드를 쓴다** — `js/offering-consent.js` 새 파일(전체).

```js
// 📝 헌금내역조회동의서 — 항존직 선거관리위원회가 종이로 받던 「개인정보(헌금내역)조회 동의서」를 앱으로도 받는다(2026-12-11 · 설계 docs/superpowers/specs/2026-12-11-offering-consent-design.md §3)
//   지연 파일(LAZY_JS.offeringConsent) — 첫 화면 「교회 생활」 끝의 단추를 누르면(확인 번호 문 lifeEnter 를 지난 뒤) 받는다.
//   문(ocVisibleCached · refreshOcVisible)은 app.js 에 있다 — 첫 화면이 동기로 부르는 것은 이 파일에 두지 않는다.
//   ⚠️ 문은 단추를 숨길 뿐 — 막는 것은 서버다(oc* 액션이 기간 · 교구 계정 · 명단을 보고 closed · not-listed).
//   ⚠️ 성명·소속은 서버가 계정에서 꺼내 준 값이다(who) — 입력칸이 아니다. 화면이 보낸 이름은 서버가 쓰지 않는다.
//   ⚠️ 서버 글자(성명 · 소속 · 번호)는 모두 ocEsc 를 거쳐 그린다.
//   ⚠️ 낸 분은 들어올 때마다 「동의 확인」 화면(ocDoneHtml — 설계서 §3-3). 동의 일시는 서버가 남긴 시각(record.at)을 KST 로 — 이 폰의 시계가 아니다.
//      취소 단추는 두지 않는다(친구 2026-12-11) — 동의를 거두거나 번호를 고치는 길은 선거관리위원회(교회 어드민 「빼기」 → 다시 더해 새로 내시게).
//   ⚠️ 글(OC_NOTES · ocFormHtml)을 고치면 OC_FORM_VER 도 올린다 — 서버 supabase/functions/api/offering-consent.ts 의 같은 이름 상수와 글자까지 같아야 한다(tests/offering-consent-front.test.cjs ④).
//      서버는 다른 판이면 old-form 으로 돌려보낸다(옛 화면이 옛 문구로 동의를 받지 못하게).
//   ⚠️ 전화번호를 넣는 것은 그분이 맞는지 가리는 일이 아니다(설계서 §2) — 그렇게 읽힐 말을 화면 글에 쓰지 않는다(시험 ④ 가 파일 전체를 본다).
//   ⚠️ 맨 위 이름은 모두 oc · OC_ 로 시작한다 — 전역 스크립트라 app.js · 다른 js 와 이름이 겹치면(특히 const) 이 파일이 통째로 죽는다(tests/lazy-load.test.cjs 이름 겹침).
//      app.js 에 있는 이름: OC_SHOW_KEY · ocVisibleCached · refreshOcVisible — 여기서 다시 선언하지 않는다.
//   ⚠️ 암송 화면 위 구절 띠의 클래스를 쓰지 않는다(아이폰 앱이 그 띠를 읽는다).

// ── 순수 함수 · 글 (여기부터) ──
var OC_FORM_VER = "2026-12-v1";
// 종이 양식 아래 안내 세 줄 — 친구 결정(2026-12-11 · 설계서 §3-3)대로 글자 그대로. 종이 양식 맨 끝의 제출 장소 안내 문장은 앱에서 뺀다(앱은 제출 단추가 그 일을 한다).
var OC_NOTES = [
  "동의하지 않으실 수 있습니다. 다만 동의서를 제출하지 않으시면 후보에 오르지 못할 수 있습니다.",
  "앱으로 내신 동의 기록은 항존직 선거가 끝나면 지웁니다.",
  "앱으로 내시면 종이 동의서는 따로 내지 않으셔도 됩니다.",
];
// 「동의 확인」 화면 맨 아래 한 줄 — 취소 단추 대신(친구 2026-12-11)
var OC_ASK = "동의를 거두시거나 전화번호를 고치시려면 선거관리위원회에 말씀해 주세요.";
var OC_ERR = {
  'closed': '받는 기간이 끝났어요. 선거관리위원회에 문의해 주세요.',
  'not-listed': '이 동의서를 낼 수 있는 분이 아니에요.',
  'no-user': '로그인한 뒤에 낼 수 있어요.',
  'pin-needed': '교회 생활 확인 번호를 먼저 넣어 주세요. 첫 화면에서 이 단추를 다시 눌러 주세요.',
  'pin-locked': '오늘은 여기까지예요. 내일 다시 하시거나, 담당자에게 풀어 달라고 해 주세요.',
  'bad-phone': '휴대폰 번호를 다시 확인해 주세요.',
  'need-agree': '동의에 체크해 주세요.',
  'old-form': '동의서 글이 바뀌었어요. 앱을 새로 고쳐 주세요.',
  'paper-done': '종이 동의서로 이미 받았어요.'
};
var OC_ERR_NET = '지금 보낼 수 없어요. 잠시 뒤 다시 해 주세요.';
// supaCall 은 응답의 error 를 Error(코드)로 던진다 — Error · 코드 글자 모두 받는다. 모르는 코드 · 통신 실패는 한 말.
function ocErrMsg(e) {
  var code = (e && typeof e === 'object') ? e.message : e;
  return Object.prototype.hasOwnProperty.call(OC_ERR, code) ? OC_ERR[code] : OC_ERR_NET;
}
var OC_ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
function ocEsc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) { return OC_ESC[ch]; }); }
// 전화번호 — 서버 ocPhoneNorm 과 같은 판정: 숫자만 세어 10~11자리 · 01 로 시작
function ocPhoneOk(s) { return /^01\d{8,9}$/.test(String(s == null ? '' : s).replace(/\D/g, '')); }
// 010-1234-5678 / 011-123-4567 꼴(저장은 서버가 같은 꼴로 맞춘다 · 여기는 보이는 글). 맞지 않으면 그대로.
function ocPhoneFmt(s) {
  var d = String(s == null ? '' : s).replace(/\D/g, '');
  if (!/^01\d{8,9}$/.test(d)) return String(s == null ? '' : s);
  return d.length === 11 ? d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7) : d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6);
}
// 한국 시각(KST = UTC+9)으로 읽는다 — 폰의 시간대와 상관없이(해외에서 열어도 같은 날짜)
function ocKst(ms) { return new Date(ms + 9 * 3600 * 1000); }
var OC_WEEK = '일월화수목금토';
// 「2026년 12월 11일」 — d 는 Date. 다른 창에서 온 Date 도 받도록 instanceof 대신 getTime 을 본다
function ocDateText(d) {
  if (!d || typeof d.getTime !== 'function' || isNaN(d.getTime())) return '';
  var k = ocKst(d.getTime());
  return k.getUTCFullYear() + '년 ' + (k.getUTCMonth() + 1) + '월 ' + k.getUTCDate() + '일';
}
// 서버 시각 글(ISO) → 「2026년 12월 9일」(종이로 받음 — 날짜만)
function ocDayText(iso) {
  var t = Date.parse(iso);
  return isFinite(t) ? ocDateText(new Date(t)) : '';
}
// 서버 시각 글(ISO · record.at) → 「2026년 12월 11일(금) 오후 3시 25분」 — 오전 0시는 오전 12시 · 정오는 오후 12시
function ocAtText(iso) {
  var t = Date.parse(iso);
  if (!isFinite(t)) return '';
  var k = ocKst(t), h = k.getUTCHours();
  return ocDateText(new Date(t)) + '(' + OC_WEEK.charAt(k.getUTCDay()) + ') ' + (h < 12 ? '오전' : '오후') + ' ' + (h % 12 === 0 ? 12 : h % 12) + '시 ' + k.getUTCMinutes() + '분';
}
// 「이름 : 값」 한 줄 — 설계서 §3-3 그림 그대로
function ocRow(k, v) { return '<div class="oc-row"><span class="oc-k">' + ocEsc(k) + '</span> : <b class="oc-v">' + ocEsc(v) + '</b></div>'; }
// 동의서 머리(제목 · 귀중)와 「아래」 두 줄 — 동의서 · 「동의 확인」 두 화면이 같이 쓴다
var OC_HEAD = '<div class="oc-doc-title">개인정보(헌금내역)조회 동의서</div><p class="oc-to">대한예수교 장로회 고척교회 선거관리위원회 귀중</p>';
var OC_ITEMS = '<p>1. 사용목적 : 항존직 선거관리위원회가 조회<br>2. 자료조회의 범위 : 2024~2026년 헌금내역</p>';
// 동의서 본문 + 입력칸 — 종이 양식 그대로(맨 끝 안내만 OC_NOTES 세 줄). who = { name, so } (서버가 계정에서 준 값)
function ocFormHtml(who, dateText) {
  var w = who || {};
  var notes = '';
  for (var i = 0; i < OC_NOTES.length; i++) notes += '<li>' + ocEsc(OC_NOTES[i]) + '</li>';
  return '<div class="oc-paper">' + OC_HEAD +
    '<p>본인은 교회에 있는 아래의 사용목적에 맞게 헌금내역(24~26년)을 조회하는데 대하여 동의합니다.</p>' +
    '<div class="oc-center">— 아 래 —</div>' + OC_ITEMS +
    '<p class="oc-date">' + ocEsc(dateText) + '</p>' +
    '<div class="oc-rows">' + ocRow('동의자 성명', w.name) + ocRow('소속교구/목장', w.so) + '</div>' +
    '<label class="oc-lab" for="oc-phone">전화번호</label>' +
    '<input class="oc-phone" id="oc-phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="13" placeholder="010-0000-0000" />' +
    '<label class="oc-agree"><input type="checkbox" id="oc-agree" /><span>위 내용을 읽고 동의합니다</span></label>' +
    '<div class="oc-hint" id="oc-hint">동의에 체크해 주세요.</div>' +
    '<div class="oc-err" id="oc-err" role="alert" hidden></div>' +
    '<button type="button" class="oc-btn" id="oc-submit" disabled>제출</button>' +
    '<ul class="oc-notes">' + notes + '</ul>' +
    '</div>';
}
// 「동의 확인」 — 낸 분이 들어올 때마다(설계서 §3-3). record = { via, at, phone } (서버) · who = { name, so } (지금 계정)
//   앱: 전화번호 · 동의 일시(서버 at · KST · 해·요일·시·분) · 동의한 곳 : 앱
//   종이: 전화번호 · 시각 없이 동의한 곳 : 종이 · 선거관리위원회 확인 : 날짜(담당자가 표시한 날 — 서명하신 시각이 아니므로 「동의 일시」라 쓰지 않는다)
//   입력칸 · 단추 없음 — 맨 아래 OC_ASK 한 줄
function ocDoneHtml(record, who) {
  var r = record || {}, w = who || {};
  var rows = ocRow('동의자 성명', w.name) + ocRow('소속교구/목장', w.so);
  if (r.via === 'paper') rows += ocRow('동의한 곳', '종이') + ocRow('선거관리위원회 확인', ocDayText(r.at));
  else rows += ocRow('전화번호', r.phone) + ocRow('동의 일시', ocAtText(r.at)) + ocRow('동의한 곳', '앱');
  return '<div class="oc-paper oc-done">' +
    '<p class="oc-done-main">✅ 동의하셨어요</p>' + OC_HEAD + OC_ITEMS +
    '<div class="oc-rows">' + rows + '</div>' +
    '<ul class="oc-notes"><li>' + ocEsc(OC_ASK) + '</li></ul>' +   // 동의서의 안내 줄과 같은 꼴(설계서 §3-3 의 「·」 한 줄)
    '</div>';
}
// ── 순수 함수 · 글 (여기까지) ──

var ocScreen = 0;   // 늦게 온 응답이 다른 화면을 덮지 않게(edu 의 eduState.screen 과 같다)
var ocLast = null;  // 마지막 ocStatus 응답 — 낸 뒤 「동의 확인」을 그릴 때 who 를 쓴다

function ocWrap() { return document.querySelector('.oc-wrap'); }
function ocShowErr(msg) {
  var el = document.getElementById('oc-err');
  if (!el) return;
  el.textContent = msg; el.hidden = false;
}
// 문 캐시를 닫는다 — 명단에서 빠졌거나 기간이 끝났으면 첫 화면으로 돌아갔을 때 단추가 사라진다
function ocCloseDoor(uid) {
  try { if (typeof OC_SHOW_KEY !== 'undefined') localStorage.setItem(OC_SHOW_KEY + uid, '0'); } catch (e) {}
}
function ocFail(e, uid) {
  var code = (e && typeof e === 'object') ? e.message : e;
  if (code === 'not-listed' || code === 'closed') ocCloseDoor(uid);
  var w = ocWrap();
  if (w) w.innerHTML = '<h2 class="edu-title">📝 헌금내역조회동의서</h2><p class="edu-empty">' + ocEsc(ocErrMsg(e)) + '</p>';
}

// 화면 그리기 — record 가 있으면 「동의 확인」 · 없으면 동의서
function ocDraw(r) {
  var w = ocWrap(); if (!w) return;
  var u = loadUser(); var uid = (u && u.user_id) || '';
  ocLast = r;
  var head = '<h2 class="edu-title">📝 헌금내역조회동의서</h2>';
  if (r.record) { w.innerHTML = head + ocDoneHtml(r.record, r.who); return; }   // 낸 분 — 들어올 때마다 여기로(단추 없음)
  w.innerHTML = head + ocFormHtml(r.who, ocDateText(new Date()));
  var agree = document.getElementById('oc-agree'), btn = document.getElementById('oc-submit'), hint = document.getElementById('oc-hint');
  var phone = document.getElementById('oc-phone');
  agree.addEventListener('change', function () { btn.disabled = !agree.checked; hint.hidden = agree.checked; });
  phone.addEventListener('blur', function () { phone.value = ocPhoneFmt(phone.value); });
  btn.addEventListener('click', function () { ocSubmitClick(uid, btn, phone, agree); });
}

function ocSubmitClick(uid, btn, phone, agree) {
  var err = document.getElementById('oc-err'); if (err) err.hidden = true;
  if (!agree.checked) { ocShowErr(ocErrMsg('need-agree')); return; }
  if (!ocPhoneOk(phone.value)) { ocShowErr(ocErrMsg('bad-phone')); phone.focus(); return; }
  btn.disabled = true;
  var my = ocScreen;
  api.ocSubmit(uid, phone.value, OC_FORM_VER).then(function (x) {
    if (my !== ocScreen) return;
    if (!x || x.ok === false || !x.record) { btn.disabled = false; ocShowErr(ocErrMsg(x && x.error)); return; }
    // 서버가 남긴 기록(이미 앱으로 냈으면 그때 기록 그대로)으로 「동의 확인」
    ocDraw({ ok: true, open: true, who: ocLast && ocLast.who, record: x.record, formVer: ocLast && ocLast.formVer });
    window.scrollTo(0, 0);
  }).catch(function (e) {
    if (my !== ocScreen) return;
    btn.disabled = false;
    var code = e && e.message;
    if (code === 'not-listed' || code === 'closed') { ocFail(e, uid); return; }
    if (code === 'paper-done') { openOfferingConsent(); return; }   // 그사이 종이로 받음 표시가 됐다 — 지금 상태로 다시
    ocShowErr(ocErrMsg(e));
  });
}

// 들어오는 길 — 첫 화면 단추(확인 번호 문을 지난 뒤)
function openOfferingConsent() {
  var u = loadUser();
  if (!u) { renderEntryScreen(); return; }
  var el = document.getElementById('app');
  el.innerHTML = '<div class="edu-wrap oc-wrap"><div class="ev-loading">불러오는 중…</div></div>' +
    '<button class="home-fab" id="oc-home" aria-label="첫 화면으로">' + homeFabLabel(u, true) + '</button>';
  window.scrollTo(0, 0);
  document.getElementById('oc-home').addEventListener('click', function () { renderSummary(); });
  var my = ++ocScreen;
  api.ocStatus(u.user_id || '').then(function (r) {
    if (my !== ocScreen) return;
    if (!r || r.ok === false) { ocFail(r && r.error, u.user_id || ''); return; }
    ocDraw(r);
  }).catch(function (e) {
    if (my !== ocScreen) return;
    ocFail(e, u.user_id || '');
  });
}
```

- [ ] **Step 4: 글꼴·색 — `style.css` 맨 끝에 더한다.** 글자색 `var(--navy)` · `var(--error)` · 흰 바탕은 어두운 모드 짝을 같이 둔다(CLAUDE.md 개발 체크리스트 ②). 큰 글씨 줄(`html[data-fs="lg"|"xl"]`)은 릴레이 `.rl-*` 줄과 같은 꼴. 틀은 `.edu-wrap`(560px)을 그대로 쓰므로 폭·여백은 새로 안 만든다. `p` 에 붙는 규칙은 `.oc-paper p`(여백)보다 세게 `.oc-paper .oc-…` 로 쓴다.
```css
/* 📝 헌금내역조회동의서(2026-12-11 · js/offering-consent.js) — 틀(.edu-wrap · .edu-title · .edu-empty · .home-fab)은 교육 화면 것을 빌린다. 새 글자색은 .dark 짝을, 큰 글씨는 html[data-fs] 줄을 아래에 */
.oc-paper { background: var(--white); border: 1px solid var(--border); border-radius: 12px; padding: 16px 16px 14px; line-height: 1.75; color: #2b2b2b; font-size: 15px; }
.oc-paper p { margin: 0 0 10px; }
.oc-doc-title { text-align: center; font-size: 18px; font-weight: 800; color: var(--navy); margin-bottom: 10px; }
.oc-to { font-weight: 700; }
.oc-center { text-align: center; margin: 4px 0 8px; font-weight: 700; }
.oc-paper .oc-date { text-align: right; margin-top: 14px; }
.oc-rows { margin: 0 0 12px; padding: 10px 12px; background: var(--light); border-radius: 10px; }
.oc-row { margin: 2px 0; overflow-wrap: anywhere; }
.oc-k { color: var(--gray); font-weight: 700; }
.oc-v { color: var(--navy); font-weight: 800; }
.oc-lab { display: block; font-size: 14px; font-weight: 700; color: var(--gray); margin: 4px 0 4px; }
.oc-phone { width: 100%; box-sizing: border-box; padding: 12px; font-size: 17px; font-family: inherit; border: 1px solid var(--border); border-radius: 10px; background: var(--white); color: #222; }
.oc-phone:focus { outline: none; border-color: var(--navy); }
.oc-agree { display: flex; align-items: flex-start; gap: 10px; margin: 14px 0 4px; font-weight: 700; cursor: pointer; }
.oc-agree input { width: 22px; height: 22px; flex: none; margin-top: 3px; }
.oc-hint { font-size: 13.5px; color: var(--gray); margin: 0 0 8px 32px; }
.oc-err { font-size: 14px; color: var(--error); margin: 6px 0 8px; }
.oc-btn { display: block; width: 100%; padding: 13px; margin: 8px 0 12px; border-radius: 11px; border: 1px solid var(--navy); background: var(--navy); color: #fff; font-size: 16px; font-weight: 800; font-family: inherit; cursor: pointer; }
.oc-btn:disabled { opacity: .4; cursor: default; }
.oc-notes { margin: 6px 0 0; padding-left: 18px; font-size: 13.5px; line-height: 1.6; color: var(--gray); }
.oc-notes li { margin-bottom: 4px; }
.oc-paper .oc-done-main { text-align: center; font-size: 19px; font-weight: 800; color: var(--navy); margin: 2px 0 12px; }
.dark .oc-paper { background: #151d2b; border-color: #33507d; color: #e4e9f2; }
.dark .oc-doc-title, .dark .oc-v, .dark .oc-paper .oc-done-main { color: #8fb3e6; }
.dark .oc-rows { background: #1b2740; }
.dark .oc-k, .dark .oc-lab, .dark .oc-hint, .dark .oc-notes { color: #b9c2d0; }
.dark .oc-phone { background: #0f1623; border-color: #33507d; color: #e4e9f2; }
.dark .oc-phone:focus { border-color: #8fb3e6; }
.dark .oc-err { color: #ff9b8f; }
.dark .oc-btn { background: #2f5aa8; border-color: #2f5aa8; color: #fff; }
html[data-fs="lg"] .oc-paper { font-size: 17px; }
html[data-fs="xl"] .oc-paper { font-size: 19px; }
html[data-fs="lg"] .oc-doc-title, html[data-fs="lg"] .oc-paper .oc-done-main { font-size: 21px; }
html[data-fs="xl"] .oc-doc-title, html[data-fs="xl"] .oc-paper .oc-done-main { font-size: 23px; }
html[data-fs="lg"] .oc-phone, html[data-fs="lg"] .oc-btn { font-size: 18px; }
html[data-fs="xl"] .oc-phone, html[data-fs="xl"] .oc-btn { font-size: 20px; }
html[data-fs="lg"] .oc-lab, html[data-fs="lg"] .oc-hint, html[data-fs="lg"] .oc-err, html[data-fs="lg"] .oc-notes { font-size: 15.5px; }
html[data-fs="xl"] .oc-lab, html[data-fs="xl"] .oc-hint, html[data-fs="xl"] .oc-err, html[data-fs="xl"] .oc-notes { font-size: 17px; }
```

- [ ] **Step 5: 「이름 겹침」 시험 목록에 파일을 더한다** — `tests/lazy-load.test.cjs`. 고치기 전:
```js
'js/navi.js', 'js/sc-agent.js', 'js/relay.js'])
```
고친 뒤:
```js
'js/navi.js', 'js/sc-agent.js', 'js/relay.js', 'js/offering-consent.js'])
```
같은 테스트 제목 「지연 파일 넷」은 그대로 둔다.

- [ ] **Step 6: 통과를 확인한다**
```bash
cd C:/Projects/v2-wt/consent && node --test tests/offering-consent-front.test.cjs tests/lazy-load.test.cjs tests/home-groups.test.cjs tests/relay-front.test.cjs 2>&1 | grep -E "^# (tests|pass|fail)|^not ok"
node --check js/offering-consent.js && echo 문법OK
python tools/preflight.py 2>&1 | tail -3
```
기대: `# tests 88` · `# pass 88` · `# fail 0`(새 파일 13가지 = Task 7 의 넷 + ④ 아홉) · `문법OK` · preflight 끝 줄 「모두 통과 — 배포해도 된다」. ④ 첫 시험(`OC_FORM_VER`)은 구역 A 의 `supabase/functions/api/offering-consent.ts` 가 이 가지에 커밋돼 있어야 통과한다 — 없으면 `ENOENT … offering-consent.ts` 가 난다: 그때는 구역 A 의 Task 2 를 먼저 끝낸다. 이 시험을 지우거나 느슨하게 하지 않는다.
같이 깨질 수 있는 기존 시험도 한 번(첫 화면 · 교회 생활 묶음을 보는 것들):
```bash
node --test tests/duty-front.test.cjs tests/life-pin.test.cjs tests/ministry-history.test.cjs tests/ministry-view-front.test.cjs tests/pray-share.test.cjs tests/sermon-agent.test.cjs tests/store-review.test.cjs 2>&1 | grep -E "^# (pass|fail)"
```
기대: `# fail 0`.

- [ ] **Step 7: 커밋**
```bash
cd C:/Projects/v2-wt/consent && git add -- js/offering-consent.js style.css tests/offering-consent-front.test.cjs tests/lazy-load.test.cjs && git diff --cached --stat && git commit -m "$(cat <<'EOF'
feat(헌금내역조회동의서): 동의서 화면 — 종이 양식 그대로 + 안내 세 줄 · 전화번호 · 제출 · 「동의 확인」(동의 일시 · 동의한 곳 앱/종이 · 취소 없음) (지연 파일 · 어두운 모드 · 큰 글씨)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
)"
```
기대: `--stat` 에 네 파일만. 푸시하지 않는다.

---

### Task 9: localhost 확인 — 개발 DB 에서 한 바퀴

스킬 `.claude/skills/screen-check/SKILL.md` · `.claude/skills/sql-migrate/SKILL.md` 를 그대로 따른다. **운영은 건드리지 않는다**(개발 DB `ktpwthwqzgcqcrmsafdo` 만). 이 Task 는 코드를 거의 안 고친다 — 확인 중 고칠 것이 나오면 해당 Task(7·8)의 파일을 고치고 시험부터 다시 돌린다.

**전제:** 구역 A 가 개발에 끝나 있다 — `supabase/offering_consent.sql` 이 개발 DB 에 적용됨 · api 액션 셋(`ocVisible`·`ocStatus`·`ocSubmit`)이 **개발**에 배포됨(`python tools/deploy-fn.py api --dev` — 구역 A Task 3). 아니면 멈추고 알린다(이 Task 에서 api 를 배포하지 않는다).

**시험 회원:** 명단에 넣는 분은 개발 시험 회원 **「화면점검」(믿음교구 99목장)** — 실제 교인 이름을 쓰지 않는다(두 저장소 모두 공개). 명단에 없는 분은 꾸민 이름 「이예시」(같은 믿음교구 99목장 · 개발에 새 계정이 생긴다). 「화면점검」 계정은 `tools/screen-sweep.py` 도 쓰므로 기록을 지우는 길(로그아웃 = `clearPersonalData`)로 끝내지 않는다 — 명단·기간만 SQL 로 걷는다(Step 6).

**Files:** 고치는 파일 없음(확인). 임시 파일은 `$SP` 에만.

- [ ] **Step 1: 개발 DB 연결을 확인한다**(저장소 밖 link 폴더 — 구역 A Task 1 Step 7 이 만든 것을 쓴다 · `supabase/.temp` 복사 금지)
```bash
SP=C:/Projects/v2-wt/_supa
if [ ! -f "$SP/supa-dev/supabase/.temp/project-ref" ]; then mkdir -p "$SP/supa-dev" && (cd "$SP/supa-dev" && supabase init --force >/dev/null 2>&1; supabase link --project-ref ktpwthwqzgcqcrmsafdo); fi
cat "$SP/supa-dev/supabase/.temp/project-ref"; echo
supabase --workdir "$SP/supa-dev" db query --linked "select count(*) as n from users"
```
기대: `ktpwthwqzgcqcrmsafdo` · `n` 이 스물 남짓(개발). 다른 번호이거나 `n` 이 사백이 넘으면 **운영이다 — 멈춘다.**

- [ ] **Step 2: 명단 + 기간을 개발에 넣는다**(반복 실행 안전). 시험 회원 계정은 앱 로그인으로 쓴다(식별자 방식 — Step 4).
```bash
cat > "$SP/oc-dev-prep.sql" <<'EOF'
insert into public.offering_consent_roster (name, gu, mok) values ('화면점검', '믿음교구', '99목장') on conflict (key) do nothing;
insert into public.app_config (key, value) values ('offeringConsent', jsonb_build_object('open', to_char((now() at time zone 'Asia/Seoul')::date, 'YYYY-MM-DD'), 'close', to_char((now() at time zone 'Asia/Seoul')::date + 7, 'YYYY-MM-DD')))
on conflict (key) do update set value = excluded.value;
select (select count(*) from public.offering_consent_roster) as roster, (select value from public.app_config where key = 'offeringConsent') as period,
       (select string_agg(name || '/' || coalesce(gu, '') || '/' || coalesce(mok, '') || '/' || coalesce(type, ''), ', ') from public.users where name in ('화면점검', '이예시')) as members;
EOF
supabase --workdir "$SP/supa-dev" db query --linked -f "$SP/oc-dev-prep.sql"
```
기대: `roster` ≥ 1 · `period` 에 오늘~7일 뒤 · `members` 에 `화면점검/믿음/99/교구`(교구·목장 글은 「믿음교구」·「99목장」이어도 같은 분 — `oc_key` 가 줄인다). 「화면점검」이 없으면 Step 4-2 의 로그인이 만든다.

- [ ] **Step 3: 서버를 8000 이 아닌 포트로 띄운다 — PID 를 받아 적는다**
```powershell
$p = Start-Process -FilePath python -ArgumentList '-m','http.server','8123','--bind','127.0.0.1' -WorkingDirectory 'C:\Projects\v2-wt\consent' -PassThru -WindowStyle Hidden
$p.Id
```
`http://127.0.0.1:8123/` — **오른쪽 위에 「개발 DB」 띠(`#dev-env-mark`)가 보여야 한다.** 안 보이면 멈춘다. 캐시가 옛 파일을 주면 새 시크릿 창으로.

- [ ] **Step 4: 한 바퀴를 돈다**(Claude in Chrome 이면 이 PC 크롬만 — 전역 지침의 「list_connected_browsers → 이 PC 번호」 먼저) — 헤드리스로 찍을 때는 스킬 ④ 함정(526px 고정 · `--dump-dom` 빈 출력)을 지킨다. 아래를 차례로 눈과 숫자로 확인한다.
  1. **명단에 없는 회원으로 먼저**: 교구 로그인 「믿음교구 · 99목장 · 이예시」 → 첫 화면 「교회 생활」에 📝 단추가 **없다** · 콘솔 `localStorage.getItem('oc-show-' + loadUser().user_id)` → `"0"`(서버 `show:false`).
  2. 설정 → 「로그인 정보변경」으로 「믿음교구 · 99목장 · 화면점검」이 된다(로그아웃을 거치지 않는 길) → 첫 화면 「교회 생활」 끝에 📝 헌금내역조회동의서 줄이 뜬다(처음엔 안 보이다 서버 응답 뒤 **저절로 다시 그려져** 나타나는 것도 정상) · 콘솔 같은 줄 → `"1"`.
  3. 페이지를 새로고침 → 로그인된 채로 단추가 다시 뜬다(`enterAfterLogin` 에서 부름이 도는지 — 안 뜨면 Task 7 Step 5 ①②의 자리를 다시 본다).
  4. 단추 → **확인 번호 창**(개발 `lifePin` 이 on 이면 · 번호는 아무 4자리로 정하기 — 창의 글은 기존 것이라 이 일에서 고치지 않는다) → 통과하면 동의서 화면. 글이 §3-3 그대로인지(종이 양식 · 날짜 오늘(KST) · 「동의자 성명 : 화면점검」 · 「소속교구/목장 : 믿음교구 99목장」 · 안내 **세 줄** · 「비치함」·「본인 확인」 글 없음). 같은 주소로 **탭을 하나 더** 열어 거기서도 📝 → 동의서를 띄워 둔다(⑦ 에서 쓴다 · 확인 번호 창이 다시 뜨면 같은 번호).
  5. 체크 전: 제출 단추 흐림 + 「동의에 체크해 주세요.」 · 체크하면 풀린다. 번호 `123` 으로 제출 → 「휴대폰 번호를 다시 확인해 주세요.」 · `01012345678` → 칸을 벗어나면(blur) `010-1234-5678` 로 맞춰짐 → 제출.
  6. **「동의 확인」**: 「✅ 동의하셨어요」 · 동의서 머리(제목 · 「대한예수교 장로회 고척교회 선거관리위원회 귀중」 · 1. 사용목적 · 2. 자료조회의 범위) · 「동의자 성명 : 화면점검」 · 「소속교구/목장 : 믿음교구 99목장」 · 「전화번호 : 010-1234-5678」 · 「동의 일시 : 2026년 12월 ○일(○) 오후 ○시 ○분」 · 「동의한 곳 : 앱」 · 맨 아래 「동의를 거두시거나 전화번호를 고치시려면 선거관리위원회에 말씀해 주세요.」 · **취소 단추도 「제출 취소」 글도 없다.** 동의 일시가 서버 시각인지 맞대 본다:
     ```bash
     supabase --workdir "$SP/supa-dev" db query --linked "select c.via, c.phone, to_char(c.submitted_at at time zone 'Asia/Seoul', 'YYYY-MM-DD HH24:MI') as kst from public.offering_consent_records c join public.offering_consent_roster r on r.id = c.roster_id where r.name = '화면점검'"
     ```
     기대: `app` · `010-1234-5678` · `kst` 의 날짜·시·분이 화면의 「동의 일시」와 같다(오후면 시에 12 를 더해 견준다).
  7. **덮어쓰지 않음**: ④ 에서 띄워 둔 둘째 탭(아직 동의서)에서 번호 `010-3333-4444` · 체크 · 제출 → 둘째 탭도 「동의 확인」이 되는데 「전화번호 : 010-1234-5678」 · 「동의 일시」가 ⑥과 같다(서버가 처음 기록을 그대로 돌려준다) · ⑥ 의 SQL 을 다시 돌려도 `010-1234-5678` · 같은 `kst`. 이어서 첫 화면으로 → 다시 단추 → 동의서가 아니라 **「동의 확인」 화면이 바로** 뜬다(동의 일시 그대로).
  8. 개발 SQL 로 **종이로 받음**을 만들어 확인:
     ```bash
     supabase --workdir "$SP/supa-dev" db query --linked "insert into public.offering_consent_records (roster_id, via, phone, form_ver, by_key) select id, 'paper', '', 'paper', '시험' from public.offering_consent_roster where name = '화면점검' on conflict (roster_id) do update set via = 'paper', phone = '', form_ver = 'paper', submitted_at = now()"
     ```
     → 화면을 다시 열면 같은 「동의 확인」 꼴에 「동의한 곳 : 종이」 · 「선거관리위원회 확인 : 2026년 12월 ○일」(**날짜만** — 시·분 없음 · 「동의 일시」 글 없음) · 전화번호 줄 없음 · 입력칸·단추 없음. 확인 뒤 기록을 지운다:
     ```bash
     supabase --workdir "$SP/supa-dev" db query --linked "delete from public.offering_consent_records where roster_id = (select id from public.offering_consent_roster where name = '화면점검')"
     ```
     → 다시 열면 동의서(아직)로 돌아온다.
  9. **명단에서 빠지면** — (가) 동의서 화면을 **열어 둔 채** 개발 SQL 로 명단 줄을 뺀다:
     ```bash
     supabase --workdir "$SP/supa-dev" db query --linked "delete from public.offering_consent_roster where name = '화면점검'"
     ```
     → 번호·체크 → 제출 → 「이 동의서를 낼 수 있는 분이 아니에요.」 · 콘솔 `oc-show-…` → `"0"`. (나) 첫 화면으로 → 단추가 없다 → 새로고침 → 그래도 없다.
  10. **기간 밖** — (가) 명단을 다시 넣는다:
      ```bash
      supabase --workdir "$SP/supa-dev" db query --linked "insert into public.offering_consent_roster (name, gu, mok) values ('화면점검', '믿음교구', '99목장') on conflict (key) do nothing"
      ```
      → 새로고침 → 단추가 다시 뜬다 → 눌러 동의서를 연다. (나) 연 채로 기간을 어제까지로 바꾼다:
      ```bash
      supabase --workdir "$SP/supa-dev" db query --linked "update public.app_config set value = jsonb_build_object('open', to_char((now() at time zone 'Asia/Seoul')::date - 7, 'YYYY-MM-DD'), 'close', to_char((now() at time zone 'Asia/Seoul')::date - 1, 'YYYY-MM-DD')) where key = 'offeringConsent'"
      ```
      → 번호·체크 → 제출 → 「받는 기간이 끝났어요. 선거관리위원회에 문의해 주세요.」 · `oc-show-…` → `"0"`. (다) 첫 화면 → 새로고침 → 단추 없음.
  11. 명단·기간은 Step 6 에서 한꺼번에 걷는다.

- [ ] **Step 5: 폭 · 큰 글씨 · 어두운 모드** — 동의서 화면과 「동의 확인」 화면 둘 다(⑩ 뒤라면 Step 2 의 SQL 을 한 번 더 돌려 기간·명단을 살린 뒤).
  - 폭 **360px · 412px**: 가로 넘침 없음 · 전화번호 칸이 폭에 맞다 · 체크 줄이 한 줄로 안 깨진다 · 제출 단추가 `.home-fab` 에 가려지지 않는다(아래 여백 96px — `.edu-wrap` 의 것) · 「동의 확인」의 긴 줄(「선거관리위원회 확인 : …」)이 다음 줄로 접힌다. 콘솔에서 `document.documentElement.scrollWidth <= innerWidth` → `true`.
  - **큰 글씨 · 아주 큰 글씨**(설정 → 글씨 크기): 글이 **실제로 커진다** — 콘솔 `getComputedStyle(document.querySelector('.oc-paper')).fontSize` 가 보통 `15px` → 큰 글씨 `17px` → 아주 큰 글씨 `19px` · 넘치거나 잘리지 않는다 · 단추가 눌린다.
  - **어두운 모드**(설정 → 어두운 모드): 종이 칸 · 「이름 : 값」 줄 · 안내 글 · 오류 말 · 「✅ 동의하셨어요」가 바탕에 묻히지 않는다(`.dark .oc-*` 짝) · 첫 화면의 📝 줄도.
  - 여러 화면 CSS 를 건드린 것은 아니므로 `tools/screen-sweep.py` 는 돌리지 않는다(새 클래스는 `.oc-*` 뿐 · 다른 화면과 겹치지 않는다).
  - 눈에 띄는 어긋남이 있으면: Task 8 Step 4 의 CSS 를 고치고 같은 시험을 다시 돌린 뒤 이 Step 을 처음부터.

- [ ] **Step 6: 시험 줄을 정리하고 내가 띄운 서버만 끈다**
```bash
cat > "$SP/oc-dev-clean.sql" <<'EOF'
delete from public.offering_consent_roster where name = '화면점검';   -- 기록은 cascade
delete from public.app_config where key = 'offeringConsent';
select (select count(*) from public.offering_consent_roster) as roster, (select count(*) from public.offering_consent_records) as records,
       (select count(*) from public.app_config where key = 'offeringConsent') as period;
EOF
supabase --workdir "$SP/supa-dev" db query --linked -f "$SP/oc-dev-clean.sql"
```
기대: `roster` · `records` · `period` 가 0. 개발 DB 의 시험 계정 「이예시」(`users`)는 개발이라 둔다(「화면점검」은 screen-sweep 이 쓴다 — 지우지 않는다).
```powershell
Stop-Process -Id <Step 3 에서 받은 번호>
```
(명령줄 패턴으로 끄지 않는다 — 남의 서버가 같이 꺼진다.) 헤드리스 크롬을 썼으면 내 `--user-data-dir` 이 명령줄에 든 것만.

- [ ] **Step 7: 마지막 확인 · 커밋 · 푸시하지 않는다**
```bash
cd C:/Projects/v2-wt/consent && python tools/preflight.py 2>&1 | tail -3 && git status --short && git log --oneline -3
```
기대: preflight 끝 줄 「모두 통과 — 배포해도 된다」 · `git status` 가 깨끗(확인 중 고친 것이 있으면 그 파일만 `git add -- <경로>` 로 담아 `fix(헌금내역조회동의서): …` 커밋 · 메시지 끝 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`). **푸시하지 않는다**(푸시 = 운영 배포 · 운영 반영은 Task 11). `python tools/bump.py` 도 Task 11 에서.

- [ ] **Step 8: 보고** — 본 화면(동의서 · 「동의 확인」 앱/종이 · 오류 둘) · 조건(360/412px · 큰 글씨 둘 · 어두운 모드) · 「개발 DB」 띠를 확인했다는 것 · 실기기로 볼 것이 남은 목록(아이폰 앱 · 플레이 앱에서 `type="tel"` 자판 · 확인 번호 창 뒤 첫 화면 복귀 · 「동의 일시」가 폰 시계가 아니라 서버 시각인지)을 한 줄씩.

---

### Task 10: 개인정보 안내 네 곳 (두 저장소)

> 스킬 `copy-truth` ② — 새로 모으는 것(동의 여부 · 낸 시각 · 입력한 휴대폰 번호)과 새로 보는 것(입력 번호가 교적 번호와 같은지 · 명단에 든 분의 앱 계정이 있는지)을 **공개 방침 · 앱 안 안내 · 도움말 · 교회 어드민 방침** 네 곳에 같은 말로 적는다.
> **「제출 취소」는 없다**(친구 2026-12-11). 지우는 길은 하나 — 선거관리위원회나 교회 사무실에 말씀 → 담당자가 교회 어드민에서 그 줄을 「빼기」(기록도 함께 지워진다). 네 곳 모두 이 길만 적는다.
> Task 9 까지 끝난 두 가지(성경암송 `offering-consent` · 교회 어드민 `offering-consent`) 위에서 한다. **푸시하지 않는다** — 운영에는 Task 11 에서 나간다. 그 전에는 선관위 명단을 올리지 않는다(= 아무에게도 안 보인다).

**Files:**
- Modify: `C:/Projects/v2-wt/consent/privacy/index.html` — 1항 표(「사역 신청을 할 때만」 휴대폰 줄 뒤) · 3항 「얼마나 보관하나」 첫 `<p>` · 4항 「누가 볼 수 있나」 `<ul>` · 5항 삭제 표 첫 칸 · 맨 아래 「마지막 수정」
- Modify: `C:/Projects/v2-wt/consent/app.js` — `function renderPrivacyInfo(` 수집 항목(사역 신청 `<li>` 뒤) · 이용 목적(「사역 이력 확인·정정 처리」 뒤) / `function renderHelp(` 「🔒 개인정보 안내」의 「수집 항목」 `<li>`
- Modify: `C:/Projects/v2-wt/consent/자료/store/README.md` — 플레이 데이터 보안 표 「전화번호」 줄 · 그 아래 「더한 줄」 기록 끝 · App Privacy 표 「전화번호」 줄(신고 근거 문서 — 콘솔은 그대로)
- Create: `C:/Projects/v2-wt/consent/tests/offering-consent-privacy.test.cjs`
- Modify: `C:/Projects/v2-wt/consent/tools/preflight.py` — 구역 C(Task 7 Step 7)가 더한 `PURE_TESTS += ["tests/offering-consent-front.test.cjs"]` 줄 아래 두 줄
- Modify: `C:/Projects/church-admin/.worktrees/consent/privacy.html` — 6절 「쓰는 곳」 문장 · 11절 카드 다음에 새 12절 카드
- Create: `C:/Projects/church-admin/.worktrees/consent/tests/consent-privacy.test.mjs`

**Interfaces:**
- Consumes: 화면 이름 「헌금내역조회동의서」 · 보관 「항존직 선거가 끝나면 지웁니다」(설계서 §3-3 안내 줄) · 앱 「동의 확인」 화면 끝 줄 「동의를 거두시거나 전화번호를 고치시려면 선거관리위원회에 말씀해 주세요.」(Task 8) · 교회 어드민 「빼기」·「종이로 받음」·「엑셀로 받기」·「기록 모두 지우기」 · 상태 칸 「동의한 곳」(Task 6) · 감사 기록 `oc.add`·`oc.remove`·`oc.paper`·`oc.period`·`oc.wipe`(Task 5) · `by_key`(앱 = 낸 계정의 `identity_key` — Task 2 / 종이 = 표시한 담당자 이름 — Task 5) · `oc_roster_list()` 의 `phone_check`·`has_app`(Task 1) · 역할 「선거관리위원회」(Task 4)
- Produces: 없음(문서 글 · preflight 줄 하나)

- [ ] **Step 1: 스토어 심사 · 스토어 신고를 확인한다**

스킬 `copy-truth` ③ — 어느 스토어든 심사 중이면 방침에 새 문장을 넣지 않는다.
- **친구 답(2026-12-11): 지금 스토어 심사 중인 판 없음** → 이 Task 를 그대로 한다.
- 방침의 새 문장은 Task 11 에서 운영에 나간다. 아이폰 1.1.4 제출이 예정돼 있으므로 **Task 11 Step 1 에서 올리기 직전에 한 번 더 묻는다** — 그때 심사 중이면 Task 11 전체를 미룬다(이 Task 의 커밋은 가지에 둔 채 · 방침 새 문장이 다른 커밋과 함께 나가지 않게).
- 스토어 신고(설계서 §7): 플레이 데이터 보안은 「개인 정보 → 전화번호 · 수집 · 선택 · 앱 기능」(`자료/store/data-safety-play-2026-10-03.csv` 의 `PSL_PHONE,true`), App Privacy 는 「연락처 정보 → 전화번호 · 수집함 · 본인과 연결됨 · 앱 기능」으로 **이미 신고돼 있다** — 콘솔은 바꾸지 않는다. 신고 근거 문서 `자료/store/README.md` 의 「무엇」·「근거」 칸만 Step 6 에서 고친다.

```bash
cd C:/Projects/v2-wt/consent && grep -c "PSL_PHONE,true" "자료/store/data-safety-play-2026-10-03.csv"
```
Expected: `1`

- [ ] **Step 2: 실패하는 시험 — 세 자리에 같은 말이 있나**

`C:/Projects/v2-wt/consent/tests/offering-consent-privacy.test.cjs`:

```js
// 📝 헌금내역조회동의서 — 개인정보 안내 세 자리(공개 방침 · 앱 안 안내 · 도움말)가 같은 말을 하는지(2026-12-11 · 설계 docs/superpowers/specs/2026-12-11-offering-consent-design.md §7)
//
//   node --test tests/offering-consent-privacy.test.cjs
//
// ⚠️ 꾸러미를 쓰지 않는다(node:test·node:assert·node:fs·node:path 뿐) — tools/preflight.py PURE_TESTS 에 걸어 배포 앞에서 돈다.
// ⚠️ 「제출 취소」는 없다(친구 2026-12-11) — 지우는 길은 선거관리위원회·교회 사무실에 말씀 → 담당자가 명단에서 「빼기」(기록도 함께 지워진다).
// 교회 어드민 쪽(privacy.html 12절)은 그 저장소 tests/consent-privacy.test.mjs 가 본다.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
// 최상위 함수 하나를 잘라 온다 — 다음 최상위 `function ` 까지
function fnSlice(src, head) {
  const s = src.indexOf(head);
  assert.ok(s >= 0, head + ' 를 못 찾았다 — 이 검사가 낡았다');
  const e = src.indexOf('\nfunction ', s + head.length);
  return src.slice(s, e > s ? e : undefined);
}

const privacy = read('privacy/index.html');
const app = read('app.js');
const PI = fnSlice(app, 'function renderPrivacyInfo(');
const places = [
  ['privacy/index.html', privacy],
  ['app.js renderPrivacyInfo', PI],
  ['app.js renderHelp', fnSlice(app, 'function renderHelp(')],
];

test('① 세 자리가 같은 말 — 헌금내역조회동의서 · 선거관리위원회만 · 교적 번호 맞대기 · 앱 계정 있음/없음 · 선거가 끝나면 지움 · 지우는 길(명단에서 빼면) · 「제출 취소」 없음', () => {
  for (const [where, s] of places) {
    assert.ok(s.includes('헌금내역조회동의서'), where + ' 에 헌금내역조회동의서 안내가 없다');
    assert.ok(s.includes('선거관리위원회'), where + ' 에 누가 보는지(선거관리위원회)가 없다');
    assert.match(s, /교적(의)? 번호와 같은지/, where + ' 에 입력 번호를 교적 번호와 맞대 본다는 말이 없다');
    assert.ok(s.includes('앱 계정'), where + ' 에 담당자 화면에 앱 계정 있음·없음이 보인다는 말이 없다');
    assert.ok(s.includes('선거가 끝나면'), where + ' 에 보관 기간(항존직 선거가 끝나면 지움)이 없다');
    assert.ok(s.includes('명단에서 빼면'), where + ' 에 지우는 길(담당자가 명단에서 빼면 기록도 지워짐)이 없다');
    assert.ok(!s.includes('제출 취소'), where + ' — 「제출 취소」는 없다(친구 2026-12-11)');
  }
});

test('② 공개 방침 — 1항 표 줄 · 4항(누가 보나) · 5항(지우는 것) · 마지막 수정이 2026-12-11 뒤', () => {
  const s1 = privacy.indexOf('<h2>1. 무엇을 모으나</h2>');
  const s2 = privacy.indexOf('<h2>2. 어디에 보관하나</h2>');
  const s4 = privacy.indexOf('<h2>4. 누가 볼 수 있나</h2>');
  const s5 = privacy.indexOf('<h2 id="delete">5. ');
  const s6 = privacy.indexOf('<h2 id="children">6. ');
  assert.ok(s1 > 0 && s2 > s1 && s4 > s2 && s5 > s4 && s6 > s5, '1·2·4·5·6항 머리를 못 찾았다 — 이 검사가 낡았다');
  const p1 = privacy.slice(s1, s2), p4 = privacy.slice(s4, s5), p5 = privacy.slice(s5, s6);
  assert.ok(p1.includes('「헌금내역조회동의서」를 낼 때만'), '1항 표에 헌금내역조회동의서 줄이 없다');
  assert.ok(p4.includes('헌금내역조회동의서') && p4.includes('교적') && p4.includes('앱 계정'), '4항에 헌금내역조회동의서 · 교적 번호 대조 · 앱 계정 있음·없음이 없다');
  assert.ok(p5.includes('헌금내역조회동의서 동의 기록'), '5항 지우는 것 목록에 헌금내역조회동의서 동의 기록이 없다');
  // 고친 날은 박지 않는다 — 운영에 올리는 날로 다시 올린다(Task 11 Step 5) · store-review 는 2026-11-06 뒤인지만 본다
  const m = privacy.match(/마지막 수정: (\d{4})년 (\d{1,2})월 (\d{1,2})일/);
  assert.ok(m && Number(m[1]) * 10000 + Number(m[2]) * 100 + Number(m[3]) >= 20261211,
    '헌금내역조회동의서를 넣은 방침의 마지막 수정이 2026년 12월 11일 앞이다: ' + (m && m[0]));
});

test('③ 앱 안 안내 — 「이용 목적」에 선거관리위원회의 헌금내역 조회 동의 확인', () => {
  const s = PI.indexOf('<h3>이용 목적</h3>');
  assert.ok(s > 0, '이용 목적 머리를 못 찾았다 — 이 검사가 낡았다');
  const ul = PI.slice(s, PI.indexOf('</ul>', s));
  assert.ok(ul.includes('헌금내역 조회 동의 확인'), '이용 목적에 항존직 선거관리위원회의 헌금내역 조회 동의 확인이 없다');
});
```

- [ ] **Step 3: 돌려서 실패를 본다**

Run: `cd C:/Projects/v2-wt/consent && node --test tests/offering-consent-privacy.test.cjs 2>&1 | grep -E "^# (pass|fail)|^  error:"`
Expected:
```
  error: 'privacy/index.html 에 헌금내역조회동의서 안내가 없다'
  error: '1항 표에 헌금내역조회동의서 줄이 없다'
  error: '이용 목적에 항존직 선거관리위원회의 헌금내역 조회 동의 확인이 없다'
# pass 0
# fail 3
```

- [ ] **Step 4: 공개 방침 `privacy/index.html` 다섯 곳**

(1) 1항 표 — 아래 줄(사역 신청 휴대폰 줄)의 `</tr>` 바로 뒤에 새 줄을 넣는다. 찾을 글:

```html
    <td>본인 확인(신청을 고치거나 취소할 때)·교적 대조와 임명 뒤 연락<br>
      <b>임명·취소가 정해진 뒤 담당자가 지울 수 있고, 늦어도 180일이 지나면 저절로 지웁니다</b></td>
  </tr>
```

그 뒤에 넣을 것:

```html
  <tr>
    <td><b>휴대폰 번호</b><br>헌금내역조회 동의 여부 · 낸 시각</td>
    <td><b>「헌금내역조회동의서」를 낼 때만</b><br>(항존직 선거관리위원회 명단에 이름·소속이 있는 분께만 메뉴가 보입니다)</td>
    <td>항존직 선거관리위원회가 헌금 내역 조회에 동의하셨는지 확인하고(입력하신 번호를 교적 번호와 맞대 봅니다), 필요하면 연락드리기 위해<br>
      <b>항존직 선거가 끝나면 지웁니다</b></td>
  </tr>
```

(2) 3항 「얼마나 보관하나」 — 첫 `<p>` 의 아래 줄 바로 뒤에 두 줄을 더한다. 찾을 글:

```html
  사역 신청의 휴대폰 번호는 임명·취소가 정해진 뒤 담당자가 지울 수 있고, 그러지 않았어도 <b>늦어도 결정 뒤 180일</b>이 지나면 저절로 지워집니다.
```

그 뒤에 넣을 것:

```html
  헌금내역조회동의서의 동의 기록과 휴대폰 번호는 <b>항존직 선거가 끝나면 지웁니다</b>.
  그 전에 지워 달라고 하시면 선거관리위원회나 교회 사무실에 말씀해 주세요(담당자가 명단에서 빼면 기록도 함께 지워집니다).
```

(3) 4항 「누가 볼 수 있나」 — 아래 `<li>`(휴대폰 번호) 바로 뒤에 새 `<li>` 를 넣는다. 찾을 글:

```html
  <li><b>휴대폰 번호</b>는 필사 노트를 준비하는 담당자와 사역 신청을 맡은 담당자·총괄 관리자만 봅니다(사역 신청 번호는 임명·취소가 정해진 뒤 지울 수 있고, 늦어도 180일이 지나면 저절로 지웁니다).</li>
```

그 뒤에 넣을 것:

```html
  <li><b>헌금내역조회동의서</b>(동의 여부 · 낸 시각 · 입력하신 휴대폰 번호)는 항존직 선거관리위원회 담당자와 총괄 관리자만 교회 담당자 화면에서 봅니다.
      그 화면에는 입력하신 번호가 교적의 번호와 같은지 다른지와, 명단에 있는 분이 이 앱 계정을 갖고 계신지(있음·없음)도 함께 보입니다(교적의 번호 자체는 나오지 않습니다).
      앱은 헌금 내역을 조회하거나 보여 드리지 않습니다 — 조회는 동의하신 분에 한해 교회 사무실에서 합니다.</li>
```

(4) 5항 삭제 표 첫 칸 — 지우는 것 목록 끝 줄을 바꾼다. 찾을 글:

```html
      성경필사 노트 신청과 <b>휴대폰 번호</b>
    </td>
```

바꿀 것:

```html
      성경필사 노트 신청과 <b>휴대폰 번호</b><br>
      헌금내역조회동의서 동의 기록과 <b>휴대폰 번호</b>(선거 기간에만 있습니다)
    </td>
```

(5) 맨 아래 「마지막 수정」 — 오늘(KST)이 적힌 날보다 뒤면 오늘로 바꾼다(Task 11 Step 5 에서 운영에 올리는 날로 한 번 더 같은 덩이를 돌린다):

```bash
cd C:/Projects/v2-wt/consent
NOW=$(TZ=KST-9 date +%Y%m%d)
CUR=$(grep -o "마지막 수정: [0-9]*년 [0-9]*월 [0-9]*일" privacy/index.html | head -1 | tr -c '0-9\n' ' ' | awk '{printf "%04d%02d%02d", $1, $2, $3}')
echo "적힌 날 $CUR · 오늘(KST) $NOW"
if [ "$NOW" -gt "$CUR" ]; then
  D=$(TZ=KST-9 date +'%Y년 %-m월 %-d일')
  sed -b -i "s/^  마지막 수정: [0-9]*년 [0-9]*월 [0-9]*일<br><br>/  마지막 수정: $D<br><br>/" privacy/index.html
fi
grep -n "마지막 수정:" privacy/index.html
```
Expected: `적힌 날 20261130 · 오늘(KST) 2026MMDD`(그날) · 마지막 줄 `421:  마지막 수정: 2026년 12월 D일<br><br>`(오늘 · 한 줄 · 줄 번호는 (1)~(4) 를 넣은 뒤 기준). `TZ=KST-9` 는 Git Bash 가 늘 아는 꼴(UTC+9)이다. ⚠️ `sed` 에는 꼭 `-b` — 빼면 Git Bash 의 `sed -i` 가 파일 전체의 CRLF 를 LF 로 바꿔 쓴다(작업 트리는 CRLF).

- [ ] **Step 5: 앱 안 세 곳 `app.js`**

(1) `renderPrivacyInfo` 수집 항목 — 아래 `<li>` 바로 뒤에 넣는다(`grep -n "임명·취소 뒤 지울 수 있음 · 늦어도 180일" app.js` 로 자리를 찾는다). 찾을 글:

```html
            <li>사역 신청 시 <b>휴대폰 번호</b> (임명·취소 뒤 지울 수 있음 · 늦어도 180일)<b>와 직분</b><br>
              <small>접수되면 그 사역 안내에 이름·직분·교구-목장이 다른 성도님께도 보여요</small></li>
```

그 뒤에 넣을 것:

```html
            <li>헌금내역조회동의서를 내실 때 <b>휴대폰 번호</b>와 동의하신 시각 (항존직 선거가 끝나면 삭제)<br>
              <small>항존직 선거관리위원회 명단에 이름·소속이 있는 분께만 보여요 · 선거관리위원회 담당자와 총괄 관리자만 보고, 입력하신 번호가 교적 번호와 같은지와 명단에 있는 분의 앱 계정이 있는지(있음·없음)도 봐요 · 그 전에 지워 달라고 하시면 선거관리위원회나 교회 사무실에 말씀해 주세요(담당자가 명단에서 빼면 기록도 함께 지워져요)</small></li>
```

(2) `renderPrivacyInfo` 「이용 목적」 — 아래 `<li>` 바로 뒤에 넣는다. 찾을 글:

```html
            <li>사역 이력 확인·정정 처리</li>
```

그 뒤에 넣을 것:

```html
            <li>항존직 선거관리위원회의 헌금내역 조회 동의 확인 <small>(헌금내역조회동의서 — 입력하신 번호를 교적 번호와 맞대 보는 것 포함)</small></li>
```

(3) `renderHelp` 「🔒 개인정보 안내」 「수집 항목」 `<li>` — 아래 글 바로 뒤(같은 `<li>` 안)에 넣는다. 찾을 글(한 줄 안의 일부):

```
번호는 임명·취소가 정해진 뒤 담당자가 지울 수 있고, 늦어도 180일이 지나면 저절로 지웁니다).
```

그 뒤에 넣을 것(맨 앞 띄어쓰기 하나 · 뒤의 ` <b>「사역 이력 확인」</b>…` 은 그대로 이어진다):

```
 <b>「헌금내역조회동의서」를 내실 때는 휴대폰 번호</b>를 받고 동의하신 시각을 남깁니다(항존직 선거관리위원회 명단에 이름·소속이 있는 분께만 메뉴가 보여요 · 선거관리위원회 담당자와 총괄 관리자만 보고, 입력하신 번호가 교적 번호와 같은지와 명단에 있는 분의 앱 계정이 있는지도 봐요 · 항존직 선거가 끝나면 지워요). 그 전에 지워 달라고 하시면 선거관리위원회나 교회 사무실에 말씀해 주세요 — 담당자가 명단에서 빼면 기록도 함께 지워져요.
```

⚠️ 세 「찾을 글」이 `app.js` 에 한 번씩인지 먼저 본다: `grep -c "임명·취소 뒤 지울 수 있음 · 늦어도 180일" app.js; grep -c "<li>사역 이력 확인·정정 처리</li>" app.js; grep -c "늦어도 180일이 지나면 저절로 지웁니다)\." app.js` → `1` 셋.

- [ ] **Step 6: 신고 근거 문서 `자료/store/README.md` 세 곳**

(1) 플레이 데이터 보안 표 — 찾을 글:

```markdown
| 개인 정보 → 전화번호 | 예 | 아니요 | 선택 | 앱 기능 | 필사 노트 · 사역 신청한 분 · (이벤트에 따라) 이벤트 신청한 분만 |
```

바꿀 것:

```markdown
| 개인 정보 → 전화번호 | 예 | 아니요 | 선택 | 앱 기능 | 필사 노트 · 사역 신청한 분 · (이벤트에 따라) 이벤트 신청한 분 · (항존직 선거 때) 헌금내역조회동의서를 낸 분만 |
```

(2) 그 표 아래 「더한 줄」 기록의 마지막 항목(2026-11-06) 끝 — 찾을 글(줄 끝):

```markdown
아이폰은 아래 「4. App Privacy」 ⚠️ 끝 줄.
```

바꿀 것(그 줄 끝 그대로 + 다음 줄에 새 항목):

```markdown
아이폰은 아래 「4. App Privacy」 ⚠️ 끝 줄.
- **2026-12-11 헌금내역조회동의서:** 「전화번호」의 무엇 칸에 더했다(항존직 선거 때 · 선관위 명단에 든 분만 · 선거가 끝나면 지움). 전화번호 · 앱 기능은 이미 신고돼 있어 **콘솔은 바꾸지 않았다**(플레이 CSV `PSL_PHONE` · App Privacy 「연락처 정보 → 전화번호」). `privacy/` 1·3·4·5항 · 앱 안 두 곳과 같은 말이다(`tests/offering-consent-privacy.test.cjs`).
```

(3) App Privacy 표 — 찾을 글:

```markdown
| **연락처 정보 → 전화번호** | 수집함 · 본인과 연결됨 · 앱 기능 목적 | 필사 노트 신청자만(선택) |
```

바꿀 것:

```markdown
| **연락처 정보 → 전화번호** | 수집함 · 본인과 연결됨 · 앱 기능 목적 | 필사 노트 · 사역 신청 · (이벤트에 따라) 이벤트 · (항존직 선거 때) 헌금내역조회동의서를 낸 분만(선택) |
```

- [ ] **Step 7: 통과를 보고 preflight 에 건다**

Run: `cd C:/Projects/v2-wt/consent && node --test tests/offering-consent-privacy.test.cjs tests/store-review.test.cjs tests/pray-share.test.cjs tests/board-report.test.cjs tests/duty-front.test.cjs tests/event-auto.test.cjs tests/home-groups.test.cjs 2>&1 | grep -E "^# (pass|fail)"`
Expected: `# pass 182` · `# fail 0` (개인정보 안내·`renderPrivacyInfo`·`renderHelp` 를 읽는 기존 시험 여섯 + 새 시험 셋 — origin/main `daefc2d` 기준. 구역 A·C 는 이 여섯 파일을 고치지 않는다. 그사이 main 이 이 파일들에 시험을 더했으면 수만 다르고 `# fail 0` 이면 된다)

`tools/preflight.py` — 구역 C(Task 7 Step 7)가 더한 줄 바로 뒤에 넣는다. 찾을 글:

```python
PURE_TESTS += ["tests/offering-consent-front.test.cjs"]
```

그 뒤에 넣을 것:

```python
# 📝 헌금내역조회동의서 개인정보 안내(2026-12-11) — 공개 방침 · renderPrivacyInfo · renderHelp 세 자리가 같은 말(선관위 담당자만 · 교적 번호 맞대기 · 앱 계정 있음/없음 · 선거가 끝나면 지움 · 지우는 길은 담당자 「빼기」 — 「제출 취소」 없음) · 방침 마지막 수정
PURE_TESTS += ["tests/offering-consent-privacy.test.cjs"]
```

Run: `cd C:/Projects/v2-wt/consent && python tools/preflight.py 2>&1 | grep -q "모두 통과" && echo PREFLIGHT-OK`
Expected: `PREFLIGHT-OK` (성경암송 preflight 의 끝 줄은 빈 줄이라 `tail -1` 로는 안 보인다 — 글로 찾는다)

- [ ] **Step 8: 커밋(성경암송)**

```bash
cd C:/Projects/v2-wt/consent
git add -- privacy/index.html app.js "자료/store/README.md" tests/offering-consent-privacy.test.cjs tools/preflight.py
git diff --cached --stat
git commit -m "docs(개인정보): 헌금내역조회동의서 — 공개 방침 · 앱 안 안내 · 도움말 세 자리(휴대폰 번호 · 동의 시각 · 선관위 담당자만 · 교적 번호 맞대기 · 앱 계정 있음/없음 · 선거가 끝나면 지움 · 지우는 길은 담당자 「빼기」) · 신고 근거 문서 · 시험 preflight

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD | tail -6
```
Expected: `--stat` 에 다섯 파일(`app.js` · `privacy/index.html` · `tests/offering-consent-privacy.test.cjs` · `tools/preflight.py` · `자료/store/README.md`)만. 푸시하지 않는다.

- [ ] **Step 9: 실패하는 시험 — 교회 어드민 방침**

`C:/Projects/church-admin/.worktrees/consent/tests/consent-privacy.test.mjs`:

```js
// 📝 헌금내역조회동의서 — 교회 어드민 개인정보 안내(6절 쓰는 곳 · 12절)(2026-12-11 · 설계 성경암송 docs/superpowers/specs/2026-12-11-offering-consent-design.md §7)
//   node --experimental-strip-types --test tests/consent-privacy.test.mjs
// ⚠️ 「제출 취소」는 없다(친구 2026-12-11) — 지우는 길은 선거관리위원회·교회 사무실 → 담당자 「빼기」(기록도 함께 지워진다).
// 성경암송 쪽 세 자리(공개 방침 · renderPrivacyInfo · renderHelp)는 그 저장소 tests/offering-consent-privacy.test.cjs 가 본다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const pv = readFileSync(new URL("../privacy.html", import.meta.url), "utf8");

test("6절 — 교인명부를 헌금내역조회동의서 번호 대조에 쓰는 것을 적는다(12번)", () => {
  const s6 = pv.indexOf("<h3>6. "), s7 = pv.indexOf("<h3>7. ");
  assert.ok(s6 > 0 && s7 > s6, "6절·7절 머리를 못 찾았다 — 이 검사가 낡았다");
  assert.ok(pv.slice(s6, s7).includes("헌금내역조회동의서에 입력하신 번호가 교적 번호와 같은지 맞대 보는 데(12번)"), "6절에 12번(번호 대조)이 없다");
});

test("12절 — 제 카드 · 담는 것(누가 냈나) · 보는 사람 · 교적 번호·앱 계정 · 기록 · 엑셀 · 선거가 끝나면 지움 · 지우는 길", () => {
  const s11 = pv.indexOf("<h3>11. "), s12 = pv.indexOf("<h3>12. 헌금내역조회동의서(성경암송 앱)</h3>");
  assert.ok(s12 > 0, "12절이 없다");
  assert.ok(s11 > 0 && s11 < s12 && pv.slice(s11, s12).includes('<div class="card">'), "12절이 11절 카드 안에 들어갔다 — 절마다 카드 하나");
  const p12 = pv.slice(s12, pv.indexOf("</div>", s12));
  for (const w of ["선거관리위원회", "총괄 관리자", "낸 계정의 이름·소속", "표시한 담당자 이름", "앱 계정 번호는 담지 않아요",
                   "교적의 번호 자체는", "앱 계정이 있는지", "기록:", "엑셀", "내려받은 엑셀 파일도", "항존직 선거가 끝나면",
                   "기록 모두 지우기", "명단에서 빼면"]) {
    assert.ok(p12.includes(w), "12절에 「" + w + "」가 없다");
  }
  assert.ok(!p12.includes("제출 취소"), "12절 — 「제출 취소」는 없다(친구 2026-12-11)");
});
```

Run: `cd C:/Projects/church-admin/.worktrees/consent && node --experimental-strip-types --test tests/consent-privacy.test.mjs 2>&1 | grep -E "^# (pass|fail)|^  error:"`
Expected:
```
  error: '6절에 12번(번호 대조)이 없다'
  error: '12절이 없다'
# pass 0
# fail 2
```
(교회 어드민 시험은 늘 `--experimental-strip-types` 로 — `.ts` 를 들여오는 시험이 플래그 없이는 파일째 실패한다 · Node v22)

- [ ] **Step 10: 교회 어드민 `privacy.html` 두 곳**

(1) 6절 「쓰는 곳」 — 찾을 글:

```html
      지난 해 사역 이력을 교적과 잇고(8번) · 성경암송 앱 「사역 이력 확인」을 여신 분을 찾고 「빠진 사역」 정정 신청을 반영한 줄의 직분을 채우는 데(9번) 써요.<br>
```

바꿀 것:

```html
      지난 해 사역 이력을 교적과 잇고(8번) · 성경암송 앱 「사역 이력 확인」을 여신 분을 찾고 「빠진 사역」 정정 신청을 반영한 줄의 직분을 채우는 데(9번) ·
      헌금내역조회동의서에 입력하신 번호가 교적 번호와 같은지 맞대 보는 데(12번) 써요.<br>
```

(2) 11절 카드를 닫고 12절 카드를 새로 연다 — 11절 끝 `</p>` 줄 바로 뒤에 넣는다(원래 있던 11절의 `  </div>` 는 그대로 남아 12절 카드를 닫는다). 찾을 글:

```html
      수료번호를 받으신 분의 줄은 번호가 비지 않도록 화면에서 바로 지울 수 없고, 운영팀이 따로 처리해요.</p>
```

그 뒤에 넣을 것:

```html
  </div>
  <div class="card">
    <h3>12. 헌금내역조회동의서(성경암송 앱)</h3>
    <p>항존직 선거관리위원회가 헌금 내역(2024~2026년)을 조회하기 전에 받는 동의서를, 종이와 함께 성경암송 앱으로도 받아요. 앱은 동의를 받는 데까지예요 — 헌금 내역 조회는 동의하신 분에 한해 교회 사무실에서 해요.<br>
      명단: 선거관리위원회 담당자가 이름·교구·목장을 올려요. 성경암송 앱에서는 이름·교구·목장이 명단과 같은 분께만 메뉴가 보여요.<br>
      담는 것: 명단(이름·교구·목장), 앱으로 내신 분의 동의 여부·낸 시각·입력하신 휴대폰 번호·동의하신 문구의 판·낸 계정의 이름·소속(누가 냈는지 — 앱 계정 번호 대신),
      종이로 받은 분은 받았다는 표시와 표시한 시각·표시한 담당자 이름. 앱 계정 번호는 담지 않아요.<br>
      보는 사람: 총괄 관리자와 「선거관리위원회」 역할 담당자. 현황(동의한 곳 — 앱·종이·아직 · 낸 시각 · 입력 번호)은 엑셀로 내려받을 수 있어요.
      입력하신 번호가 교인명부의 번호와 같은지 다른지와, 명단에 있는 분의 앱 계정이 있는지(있음·없음)가 함께 보여요(교적의 번호 자체는 보이지 않아요).<br>
      기록: 누가 언제 명단을 올리고(줄 수만) · 빼고 · 종이로 받음을 표시하고 · 받는 기간을 바꾸고 · 모두 지웠는지 남겨요(줄 번호와 수 · 받는 기간 날짜만 — 이름과 번호는 남기지 않아요).<br>
      보관과 삭제: 항존직 선거가 끝나면 총괄 관리자가 「기록 모두 지우기」로 명단·동의 기록·받는 기간을 함께 지워요. 내려받은 엑셀 파일도 선거가 끝나면 지워 주세요.
      그 전에 지워 달라고 하시면 선거관리위원회나 교회 사무실(4번의 요청처)에 말씀해 주세요 — 담당자가 명단에서 빼면 그분의 기록도 함께 지워져요.</p>
```

- [ ] **Step 11: 통과를 보고 커밋(교회 어드민)**

Run: `cd C:/Projects/church-admin/.worktrees/consent && node --experimental-strip-types --test tests/consent-privacy.test.mjs tests/history-check.test.mjs tests/be-roster-ui.test.mjs tests/be-roster-logic.test.mjs tests/mem-stats-logic.test.mjs 2>&1 | grep -E "^# (pass|fail)" && python tools/preflight.py 2>&1 | grep -q "모두 통과" && echo PREFLIGHT-OK`
Expected: `# pass 102` · `# fail 0` (`privacy.html` 을 읽는 기존 시험 넷 + 새 시험 둘 — origin/main `e207372` 기준 · 그사이 시험이 늘었으면 수만 다르다) · `PREFLIGHT-OK` (교회 어드민 preflight 는 `tests/*.test.mjs` 를 `.dev.` 빼고 모두 플래그와 함께 돌리므로 새 시험도 들어간다)

```bash
cd C:/Projects/church-admin/.worktrees/consent
git add -- privacy.html tests/consent-privacy.test.mjs
git diff --cached --stat
git commit -m "docs(개인정보): 헌금내역조회동의서 — 6절 교인명부 쓰는 곳(번호 대조) · 12절 새 카드(담는 것 · 보는 사람 · 기록 · 엑셀 · 선거가 끝나면 지움 · 지우는 길은 「빼기」)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD | tail -4
```
Expected: `--stat` 에 두 파일만. 푸시하지 않는다.

---

### Task 11: 운영 반영 · 친구 실기기 확인 · 문서

> 차례: **심사 다시 확인** → 두 가지 맞추기 → **표가 먼저**(새 표에 새 액션만 얹는다 — 빈 표는 아무도 안 읽는다) → 역할 → 화면(명단이 비어 아무에게도 안 보인다) → api → 교회 어드민 → 친구 본인 줄로 실기기 → 역할 주기 → 문서.
> 운영 DB·운영 배포는 이 Task 에서만 한다. 하나라도 걸리면 거기서 멈추고 친구에게 알린다(우회하지 않는다).
> 전제(구역 A Task 1 Step 2): 설계서 `docs/superpowers/specs/2026-12-11-offering-consent-design.md` 와 이 계획서 `docs/superpowers/plans/2026-12-11-offering-consent.md` 는 worktree 를 만든 바로 뒤 공유 체크아웃의 `main` 에서 가지로 가져와 커밋돼 있다(`docs: 헌금내역조회동의서 설계·계획`). 그래서 이 Task 가 쓰는 문서·시험 머리 주석의 링크는 같은 푸시로 운영 main 에 함께 들어간다 — Step 1 에서 있는지 보고, Step 2 에서 공유 main 의 최신 판으로 맞춘다.

**Files:**
- Modify: `C:/Projects/v2-wt/consent/docs/superpowers/specs/2026-12-11-offering-consent-design.md` · `C:/Projects/v2-wt/consent/docs/superpowers/plans/2026-12-11-offering-consent.md` — 공유 main 의 판과 다를 때만(Step 2)
- Modify: `C:/Projects/v2-wt/consent/privacy/index.html` — 「마지막 수정」을 운영에 올리는 날로(Task 10 과 날이 다를 때만 · Step 5)
- Modify(bump): `C:/Projects/v2-wt/consent/index.html` · `app.js` · `admin.html` 꼴 — `python tools/bump.py` 가 바꾸는 것만(Step 5)
- Create: `C:/Projects/v2-wt/consent/docs/notes/offering-consent.md`
- Modify: `C:/Projects/v2-wt/consent/CLAUDE.md` — 맨 위 표 한 줄 · 「다음 작업」 한 줄
- Create: `C:/Projects/church-admin/.worktrees/consent/docs/notes/consent.md`
- Modify: `C:/Projects/church-admin/.worktrees/consent/CLAUDE.md` — 맨 위 표 한 줄
- Memory: `C:/Users/sewki/.claude/projects/c--Projects-bible-memorize-church-app-v2/memory/offering-consent-2026-12.md` · `MEMORY.md` 의 이미 있는 한 줄

**Interfaces:**
- Consumes: Task 1~10 의 모든 커밋 · `tests/oc-smoke.sh`(Task 2 — 운영 갈래 `OC_ENV=prod` 는 없는 계정으로 읽기만) · `supabase/offering_consent.sql`(Task 1) · `supabase/sql/020_election_role.sql`(Task 4) · 운영 link 폴더 `~/.gocheok-backup/supa-prod`(성경암송 `tools/sql-applied.py`·`tools/backup-db.py` 가 쓰는 곳) · `~/.church-admin/supa-prod`(교회 어드민 CLAUDE.md 「SQL」)
- Produces: 운영에 열린 기능(명단이 빈 채) · 문서

- [ ] **Step 1: 심사를 다시 묻고, 두 가지가 다 찼는지 본다**

스킬 `copy-truth` ③ — 친구에게 「지금 앱스토어(아이폰 1.1.4 등)나 플레이에 심사 중인 판이 있나요?」를 **올리기 직전에 한 번 더** 묻는다(Task 10 Step 1 의 답 「없음」은 2026-12-11 기준).
- **심사 중이면: 이 Task 전체를 미룬다** — 어느 저장소도 푸시하지 않고 운영 SQL·배포도 하지 않는다(Task 1~10 커밋은 두 가지에 그대로 둔다 · 방침 새 문장이 다른 커밋과 함께 나가지 않게). 심사가 끝나면 이 Step 부터 다시.
- 심사 중이 아니면 아래를 본다:

```bash
git -C C:/Projects/v2-wt/consent ls-files docs/superpowers/specs/2026-12-11-offering-consent-design.md docs/superpowers/plans/2026-12-11-offering-consent.md
git -C C:/Projects/v2-wt/consent log --oneline origin/main..HEAD | wc -l
git -C C:/Projects/church-admin/.worktrees/consent log --oneline origin/main..HEAD | wc -l
```
Expected: 두 파일 경로 두 줄(없으면 구역 A Task 1 Step 2 의 `git checkout main -- …` 와 커밋을 지금 한다) · 두 가지 모두 Task 1~10 의 커밋 수만큼(0 이 아님).

- [ ] **Step 2: 두 가지를 origin/main 위로 맞추고 시험을 다시 돌린다**

```bash
cd C:/Projects/v2-wt/consent && git fetch -q origin && git merge --no-edit origin/main
git checkout main -- docs/superpowers/specs/2026-12-11-offering-consent-design.md docs/superpowers/plans/2026-12-11-offering-consent.md
git diff --cached --quiet || git commit -m "docs: 헌금내역조회동의서 설계·계획 — 공유 main 의 최신 판으로

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- docs/superpowers/specs/2026-12-11-offering-consent-design.md docs/superpowers/plans/2026-12-11-offering-consent.md
node --test tests/offering-consent-*.test.cjs tests/oc-*.test.cjs tests/store-review.test.cjs tests/pray-share.test.cjs tests/home-groups.test.cjs tests/lazy-load.test.cjs 2>&1 | grep -E "^# (pass|fail)"
python tools/preflight.py 2>&1 | grep -q "모두 통과" && echo PREFLIGHT-OK
cd C:/Projects/church-admin/.worktrees/consent && git fetch -q origin && git merge --no-edit origin/main
node --experimental-strip-types --test tests/consent-*.test.mjs tests/authz.test.mjs 2>&1 | grep -E "^# (pass|fail)"
python tools/preflight.py 2>&1 | grep -q "모두 통과" && echo PREFLIGHT-OK
```
Expected: 두 곳 모두 `# fail 0` · `PREFLIGHT-OK`. (`git checkout main -- …` 의 `main` 은 공유 체크아웃의 가지다 — worktree 는 같은 저장소의 가지를 같이 본다. `tests/consent-*.test.mjs` 는 `consent.dev.test.mjs`(개발 서버용)를 안 집는다.)
합치다 부딪히면(특히 `app.js`·`index.ts`·`authz.ts`·`tools/preflight.py`) 남의 줄을 지우지 않고 둘 다 살린다. `privacy/index.html` 「마지막 수정」 줄이 부딪히면 더 늦은 날을 남긴다.

- [ ] **Step 3: 운영 SQL(성경암송) — 스킬 `sql-migrate` 그대로**

1. 백업을 먼저 받을지 친구에게 묻는다(스킬 `backup` — 새 표만 만드는 SQL 이라 보통 생략 · 친구가 정한다).
2. 운영 link 폴더가 운영인지 본 뒤 넣는다(저장소 `supabase/.temp` 를 복사하지 않는다 · 파일은 절대 경로로):

```bash
PW=~/.gocheok-backup/supa-prod
cat "$PW/supabase/.temp/project-ref"; echo
supabase --workdir "$PW" db query --linked "select count(*) as users from users"
supabase --workdir "$PW" db query --linked -f "C:/Projects/v2-wt/consent/supabase/offering_consent.sql"
cd C:/Projects/v2-wt/consent && python tools/sql-applied.py record supabase/offering_consent.sql --prod
```
Expected: `xnomlgydifiqiybervtf` · `users` 가 사백이 넘는다(개발은 수십 — 아니면 여기서 멈춘다) · SQL 끝의 확인 질의가 구역 A Task 1 개발 적용 때와 같은 결과(모두 참) · `record` 가 기록 한 줄.

3. 공개 키로 닫혔는지(공개 키는 `js/config.js` 의 운영 값 — 공개 값이다):

```bash
cd C:/Projects/v2-wt/consent
ANON=$(sed -n '/var PROD = {/,/}/p' js/config.js | grep -o 'sb_publishable_[A-Za-z0-9_-]*' | head -1)
for t in offering_consent_roster offering_consent_records; do
  curl -s "https://xnomlgydifiqiybervtf.supabase.co/rest/v1/$t?select=*&limit=1" -H "apikey: $ANON"; echo " ← $t"
done
curl -s -X POST "https://xnomlgydifiqiybervtf.supabase.co/rest/v1/rpc/oc_roster_list" -H "apikey: $ANON" -H "Content-Type: application/json" -d '{}'; echo " ← oc_roster_list"
```
Expected: 표 둘은 권한 오류(`permission denied for table` · `42501`) — 빈 배열 `[]` 이 와도 열린 것이니 멈추고 revoke 를 본다(명단이 비어 있어 행이 안 보일 뿐이다) · 함수는 `permission denied for function`.

4. 교회 어드민 노출 점검 — 같은 운영 link 로:

```bash
supabase --workdir ~/.gocheok-backup/supa-prod db query --linked -f "C:/Projects/church-admin/.worktrees/consent/supabase/sql/check-authenticated-exposure.sql"
```
Expected: 행 없음(0행).

- [ ] **Step 4: 운영 SQL(교회 어드민 역할)**

교회 어드민 CLAUDE.md 「SQL」 — 저장소 밖 운영 link 폴더로 넣는다:

```bash
PC=~/.church-admin/supa-prod
cat "$PC/supabase/.temp/project-ref"; echo
supabase --workdir "$PC" db query --linked -f "C:/Projects/church-admin/.worktrees/consent/supabase/sql/020_election_role.sql"
```
Expected: `xnomlgydifiqiybervtf` · 끝의 확인 질의 두 줄 `role election | 1` · `label 선거관리위원회 | 1`.

- [ ] **Step 5: 화면(성경암송) 운영 — 스킬 `release`**

① 방침 「마지막 수정」을 올리는 날(KST)로 — Task 10 Step 4 (5) 와 같은 덩이에 커밋을 붙인다:

```bash
cd C:/Projects/v2-wt/consent
NOW=$(TZ=KST-9 date +%Y%m%d)
CUR=$(grep -o "마지막 수정: [0-9]*년 [0-9]*월 [0-9]*일" privacy/index.html | head -1 | tr -c '0-9\n' ' ' | awk '{printf "%04d%02d%02d", $1, $2, $3}')
echo "적힌 날 $CUR · 오늘(KST) $NOW"
if [ "$NOW" -gt "$CUR" ]; then
  D=$(TZ=KST-9 date +'%Y년 %-m월 %-d일')
  sed -b -i "s/^  마지막 수정: [0-9]*년 [0-9]*월 [0-9]*일<br><br>/  마지막 수정: $D<br><br>/" privacy/index.html
fi
grep -n "마지막 수정:" privacy/index.html
git diff --quiet -- privacy/index.html || git commit -m "docs(개인정보): 방침 마지막 수정 — 운영에 올리는 날(KST)로

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- privacy/index.html
```
Expected: 마지막 줄이 오늘(KST) 날짜 한 줄 · Task 10 과 같은 날이면 바뀐 것이 없어 커밋도 없다.

② bump — 앞서 깨끗해야 bump 가 바꾼 파일만 담긴다:

```bash
cd C:/Projects/v2-wt/consent
test -z "$(git status --porcelain --untracked-files=no)" && echo CLEAN
python tools/bump.py
git diff --name-only
git diff -U0 | grep '^[-+]' | grep -v '^+++\|^---' | head -20
python tools/preflight.py 2>&1 | grep -q "모두 통과" && echo PREFLIGHT-OK
git add -- $(git diff --name-only)
git diff --cached --stat
git commit -m "chore: bump — 헌금내역조회동의서(명단이 빈 동안 아무에게도 안 보임)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```
Expected: `CLEAN` · bump 가 바꾼 파일(`admin.html` · `app.js` · `index.html` 꼴) · 바뀐 줄은 `?v=` 태그 · 판 번호(`.splash-ver`) · `APP_BUILD` 뿐 · `PREFLIGHT-OK` · `--stat` 에 그 파일만.

③ 푸시 — `HEAD..origin/main` 이 **비었을 때만**:

```bash
cd C:/Projects/v2-wt/consent
git fetch -q origin && test -z "$(git log --oneline HEAD..origin/main)" && echo UP-TO-DATE && git push origin HEAD:main
SHA=$(git rev-parse HEAD)
ID=$(gh run list --workflow deploy.yml --commit "$SHA" --limit 1 --json databaseId -q '.[0].databaseId'); echo "run=$ID"
gh run watch "$ID" --exit-status --interval 15
```
Expected: `UP-TO-DATE` 뒤 푸시(pre-push 훅의 preflight 통과) · `run=<번호>`(비었으면 Actions 가 아직 못 잡은 것 — `ID=…` 줄만 한 번 더) · 실행 성공.
`UP-TO-DATE` 가 안 찍히면 푸시하지 않은 것이다 — Step 2 의 merge 로 돌아가 합치고, 태그 줄이 부딪혔으면 아무 쪽이나 남긴 뒤 `python tools/bump.py` 를 한 번 더(모든 태그가 같은 새 값으로 모인다) → ② 부터.
⚠️ Actions 가 「Found 0 artifact」로 실패하면 메모리 `github-pages-artifact-race` 대로 5분 뒤 `gh workflow run deploy.yml --ref main` 한 번(`rerun --failed` 금지).

④ 이번 판 표식:

```bash
cd C:/Projects/v2-wt/consent
V=$(grep -o 'app.js?v=[0-9a-z]*' index.html | head -1 | cut -d= -f2); echo "$V"
curl -s "https://gocheok.onlybible.kr/app.js?v=$V" | grep -o 'APP_BUILD = "[0-9a-z]*"'
curl -s "https://gocheok.onlybible.kr/app.js?v=$V" | grep -c 'open-offering-consent'
curl -s "https://gocheok.onlybible.kr/js/offering-consent.js?v=$V" | grep -c '2026-12-v1'
curl -s "https://gocheok.onlybible.kr/privacy/?t=$(date +%s)" | grep -c '헌금내역조회동의서'
```
Expected: `APP_BUILD = "<$V 와 같은 값>"` · `1` 이상 · `1` 이상 · `1` 이상(방침 새 문장).

- [ ] **Step 6: api 운영 — 스킬 `fn-deploy` ④⑤**

```bash
cd C:/Projects/v2-wt/consent
python tools/deploy-fn.py api --prod --dry-run
python tools/deploy-fn.py api --prod
OC_ENV=prod bash tests/oc-smoke.sh 2>&1 | tail -3
EVT_ENV=prod bash tests/duty-smoke.sh 2>&1 | tail -1
EVT_ENV=prod bash tests/edu-smoke.sh 2>&1 | tail -1
EVT_ENV=prod EXPECT_PER_DAY=3 bash tests/event-smoke.sh 2>&1 | tail -1
```
Expected: dry-run 에 「막음」 없음 · 빠지는 액션 없음 · `oc-smoke` 끝 줄 `실패 0`(운영 갈래는 없는 계정으로 읽기만 — 시험 줄을 넣지 않는다) · 남의 길 스모크 셋도 실패 0.

- [ ] **Step 7: 교회 어드민 운영**

```bash
cd C:/Projects/church-admin/.worktrees/consent
test -z "$(git status --porcelain --untracked-files=no)" && echo CLEAN
python tools/preflight.py 2>&1 | grep -q "모두 통과" && echo PREFLIGHT-OK
git fetch -q origin && test -z "$(git log --oneline HEAD..origin/main)" && echo UP-TO-DATE && git push origin HEAD:main
SHA=$(git rev-parse HEAD)
ID=$(gh run list --workflow deploy.yml --commit "$SHA" --limit 1 --json databaseId -q '.[0].databaseId'); echo "run=$ID"
gh run watch "$ID" --exit-status --interval 15
python tools/deploy-fn.py church-admin --prod --dry-run
python tools/deploy-fn.py church-admin --prod
REG=$(curl -s "https://admin.onlybible.kr/?t=$(date +%s)" | grep -o '"\./js/menus/registry\.js": "[^"]*"' | cut -d'"' -f4); echo "$REG"
test "${REG##*v=}" = "$(git show HEAD:js/menus/registry.js | sha1sum | cut -c1-10)" && echo STAMP-OK
curl -s "https://admin.onlybible.kr/${REG#./}" | grep -c "election/consent.js"
```
Expected: `CLEAN` · `PREFLIGHT-OK` · `UP-TO-DATE` 뒤 푸시 · 실행 성공 · dry-run 막음 없음 · 배포 · `./js/menus/registry.js?v=<10자리>` · `STAMP-OK`(Actions 의 `tools/stamp.py` 가 importmap 에 붙인 내용 해시가 이번 판 `registry.js` 와 같다) · `1` 이상.
`UP-TO-DATE` 가 안 찍히면 Step 2 의 merge 부터. `STAMP-OK` 가 안 나오면 index.html 이 아직 옛 판(Pages 10분 캐시) — 몇 분 뒤 `REG=…` 줄부터 한 번 더.

- [ ] **Step 8: 친구 본인 줄로 실기기 확인(친구가 한다 · Claude 는 차례를 안내)**

친구는 총괄이라 메뉴가 보인다. 차례:
1. admin.onlybible.kr → 「선거」 → 📝 헌금내역조회동의서 → 받는 기간을 **오늘 ~ 오늘**로 「기간 저장」 → 붙여 넣기 칸에 친구 본인 한 줄(앱 로그인과 같은 이름 · 교구 · 목장 — 칸 사이는 탭) → 「명단에 더하기」 → 「더함 1」.
2. 휴대폰 앱(아이폰 앱 또는 플레이 앱)을 껐다 켬 → 첫 화면 「교회 생활」 끝에 「📝 헌금내역조회동의서」 → 누르면 확인 번호 → 동의서 전문 · 안내 세 줄 · 성명/소속이 계정대로(고칠 수 없음) → 번호 넣고 체크 → 「제출」.
3. 바로 **「동의 확인」 화면**: 「✅ 동의하셨어요」 · 동의서 머리(제목 · 「대한예수교 장로회 고척교회 선거관리위원회 귀중」 · 1. 사용목적 · 2. 자료조회의 범위) · 동의자 성명 · 소속교구/목장 · 전화번호(`010-1234-5678` 꼴로) · **동의 일시 「2026년 12월 ○일(○) 오후 ○시 ○분」이 방금 낸 시각(KST)** · **「동의한 곳 : 앱」** · 끝 줄 「동의를 거두시거나 전화번호를 고치시려면 선거관리위원회에 말씀해 주세요.」 · **「제출 취소」 단추가 없다.** 앱을 껐다 켜 다시 들어가도 같은 화면 · 같은 시각(서버 기록).
4. 어드민 새로 고침 → 그 줄 「동의한 곳」 = 「앱」 · 낸 시각(날짜와 시·분 — 앱의 동의 일시와 같은 분) · 입력 번호 · 교적 대조(교적에 그 번호가 있으면 「같음」 · 없으면 「다름」) · 앱 계정 「있음」 · 셈 「앱 1」. 「엑셀로 받기」 → 칸이 화면과 같은지 본 뒤 **그 파일을 지운다**.
5. 어드민 그 줄 「빼기」(확인 창) → 앱을 껐다 켜면(첫 화면이 서버에 다시 물은 뒤) 단추가 사라진다. → 어드민에서 같은 한 줄을 다시 「명단에 더하기」 → 앱을 껐다 켜 단추를 누르면 **빈 동의서**가 다시 보인다(「빼기」로 기록도 함께 지워졌다는 뜻 — 이번에는 내지 않는다).
6. 어드민 그 줄 「종이로 받음」 → 앱을 다시 열면 「동의 확인」 꼴로 **「동의한 곳 : 종이」 · 「선거관리위원회 확인 : 2026년 12월 ○일」**(날짜만) · 전화번호 · 동의 일시 줄 없음 · 앱 제출 칸 없음 → 어드민 「종이 풀기」.
7. 정리 — 친구(총괄)가 어드민 「기록 모두 지우기」(「지움」 입력)로 본인 줄 · 기록 · 받는 기간을 한 번에 지운다(받는 기간은 「기간 저장」으로는 비울 수 없다) → 셈이 모두 0 · 앱을 껐다 켜면 단추가 사라진다. 받는 기간과 명단은 선관위 담당자가 정해서 넣는다.
걸리는 것이 있으면 그 화면 사진을 받아 고친 뒤 해당 Task 단계로 돌아간다(고친 뒤에는 이 Task 의 Step 2 부터 다시).

- [ ] **Step 9: 역할 주기(친구가 한다)**

친구가 정한 두 분께 역할 「선거관리위원회」를 준다(이름은 저장소에 적지 않는다). 두 분이 admin.onlybible.kr 에 카카오로 한 번 들어와 「담당자 신청」을 해야 총괄이 승인·역할을 줄 수 있다 — 아직 안 들어오셨으면 들어와 달라고 전한다. 「기록 모두 지우기」는 총괄만 보이므로 역할만 받은 분 화면에는 없다(정상). 엑셀로 내려받은 파일은 선거가 끝나면 지워 달라고 함께 전한다(교회 어드민 방침 12절).

- [ ] **Step 10: 문서 — 두 겹으로**

(1) `C:/Projects/v2-wt/consent/docs/notes/offering-consent.md` 새로:

```markdown
# 헌금내역조회동의서 (2026-12 · 항존직 선거)

설계 `docs/superpowers/specs/2026-12-11-offering-consent-design.md` · 계획 `docs/superpowers/plans/2026-12-11-offering-consent.md`(둘 다 이 기능과 같은 푸시로 main 에 들어갔다).
종이 동의서와 함께 앱으로도 받는다 — 앱으로 내시면 종이는 따로 안 내도 된다. 앱은 동의를 받는 데까지, 헌금 내역 조회는 교회 사무실.
운영 반영 __OC_LIVE_DATE__ · 명단이 빈 채로 올렸다(선관위 담당자가 명단·받는 기간을 넣으면 그 명단의 분들께만 보인다).

## 어디에 무엇이
- 표·함수: `supabase/offering_consent.sql`(명단 `offering_consent_roster` · 기록 `offering_consent_records` · `oc_key` · `oc_roster_find` · `oc_roster_list`)
- api: `supabase/functions/api/offering-consent.ts` — 성도님 액션 셋 `ocVisible` · `ocStatus` · `ocSubmit`
- 화면: 첫 화면 「교회 생활」 `open-offering-consent` · 지연 파일 `js/offering-consent.js` — 내기 전엔 동의서, 낸 뒤·다시 들어올 때는 「동의 확인」(동의 일시 = 서버 `record.at` 의 KST · 「동의한 곳 : 앱/종이」 · 종이는 「선거관리위원회 확인 : 날짜」만)
- 받는 기간: `app_config` `offeringConsent` = `{open, close}`(KST · 양 끝 포함) — 교회 어드민에서만 바꾼다
- 담당자 화면: 교회 어드민 「선거 → 📝 헌금내역조회동의서」(역할 `election` · 상태 칸 「동의한 곳」 앱·종이·아직 · 엑셀로 받기 · 「기록 모두 지우기」 `ocWipe` 는 총괄만)
- 개인정보 안내 네 곳: 공개 방침 1·3·4·5항 · `renderPrivacyInfo`(수집 항목 · 이용 목적) · `renderHelp` 🔒 · 교회 어드민 `privacy.html` 6절·12절 — 시험 `tests/offering-consent-privacy.test.cjs`(preflight) · 교회 어드민 `tests/consent-privacy.test.mjs`

## ⚠️ 손대기 전에
- **명단이 곧 문이다.** 따로 스위치가 없다 — 명단이 비면 아무에게도 안 보인다. 시험은 명단에 한 줄 넣어서 한다.
- **맞대기(이름·교구·목장 줄이기)는 SQL `oc_key` 한 곳.** api·교회 어드민에서 따로 줄이지 말 것(두 저장소에 두 벌이면 갈라진다).
- **기록에 `user_id` 가 없다**(일부러 — 누가 냈는지는 `by_key`: 앱은 낸 계정의 `identity_key` · 종이는 표시한 담당자 이름) — 그래서 `member_merge.sql` 에 이 표를 넣지 않는다. 계정을 지워도 기록은 남는다 → 삭제 요청(방침 5항 · 7일 안)을 받으면 교회 어드민에서 그 줄을 「빼기」(기록도 함께 지워진다).
- **「제출 취소」를 만들지 말 것**(친구 2026-12-11). 이미 앱으로 낸 분의 `ocSubmit` 은 덮어쓰지 않고 그 기록을 돌려준다(두 번 눌림 · 재시도). 동의를 거두거나 번호를 고치는 길은 선관위 「빼기」 → 필요하면 다시 더해 새로 내시게.
- **`OC_FORM_VER` 는 두 곳**(`js/offering-consent.js` · `supabase/functions/api/offering-consent.ts`) — 동의서 글을 고치면 판을 올리고 두 곳을 같이(시험이 맞대 본다). 옛 화면은 `old-form` 으로 막힌다.
- 확인 번호(`lifeError`)는 `ocStatus`·`ocSubmit` 에만 — `ocVisible` 은 첫 화면 단추용이라 안 본다(돌려주는 것은 `show` 하나).
- 화면 글을 고치면 스킬 `copy-truth` — 개인정보 안내 네 곳을 같은 커밋 묶음에.
- 본인 확인의 세기: 전화번호 입력은 본인 확인이 아니다. 확인 번호 + 교적 번호 같음/다름 표시까지. 문자 인증은 `docs/superpowers/specs/2026-10-18-household-sms-verify-design.md`.

## 선거가 끝나면
1. 총괄(친구)이 교회 어드민 「기록 모두 지우기」(「지움」 입력) — 명단·기록·받는 기간이 함께 지워진다. 그 뒤 다음 선거까지 코드는 그대로 둬도 아무에게도 안 보인다.
2. 선관위 담당자께 내려받은 엑셀 파일(이름 · 입력 번호)을 지워 달라고 전한다(교회 어드민 방침 12절).
3. 암호화 백업(`tools/backup-db.py`)에는 지우기 전 판이 남는다 — 「지웁니다」는 운영 DB 기준이다. 백업은 `docs/notes/backup.md` 의 지금 규칙대로.
```

(2) `C:/Projects/v2-wt/consent/CLAUDE.md` 맨 위 표 — 찾을 글:

```markdown
| 교육신청(2026-10-05 운영 · 문 닫힘 — 🧪만) | `docs/notes/education.md` |
```

그 뒤에 넣을 것:

```markdown
| 📝 **헌금내역조회동의서**(2026-12 · 항존직 선거관리위원회 · 문 = 명단 — 이름·교구·목장이 같은 분만 「교회 생활」에 · 전화번호 입력(문자 인증 없음) · 확인 번호 거침 · 낸 뒤 「동의 확인」(서버 시각 · 동의한 곳 앱/종이) · **「제출 취소」 없음**(거두기·번호 고치기는 선관위 「빼기」) · 기록에 `user_id` 없음 · 맞대기는 SQL `oc_key` 한 곳 · 명단·현황은 교회 어드민 「선거」(역할 `election` · 「기록 모두 지우기」는 총괄만) · 선거가 끝나면 지움) | `docs/notes/offering-consent.md` |
```

같은 파일 「다음 작업」 — 찾을 글(목록 첫 항목의 머리):

```markdown
- [ ] ✍️ **릴레이 성경쓰기 — 2026-12-02 운영 반영(v3.762)
```

그 줄 **바로 앞에** 넣을 것(그 줄이 그사이 바뀌었으면 「## 다음 작업 (이어서 할 것)」 절의 첫 `- [ ]` 줄 앞):

```markdown
- [ ] 📝 **헌금내역조회동의서 — 운영 반영(__OC_LIVE_DATE__ · 명단 비어 있음).** 다음: 선관위 담당자 두 분 역할 받고 명단 · 받는 기간 올리기 → ⏰ 선거가 끝나면 총괄이 「기록 모두 지우기」 + 담당자께 내려받은 엑셀 지워 달라고. 읽을 것 `docs/notes/offering-consent.md`
```

운영 반영 날짜를 넣는다(Step 5 의 bump 커밋 날 — 커밋 시각의 KST):

```bash
cd C:/Projects/v2-wt/consent
LIVE=$(git log -1 --format=%cd --date=format:%Y-%m-%d --grep="chore: bump — 헌금내역조회동의서"); echo "$LIVE"
sed -b -i "s/__OC_LIVE_DATE__/$LIVE/g" docs/notes/offering-consent.md CLAUDE.md
grep -c "__OC_LIVE_DATE__" docs/notes/offering-consent.md CLAUDE.md
```
Expected: `2026-12-DD`(bump 커밋 날) · `docs/notes/offering-consent.md:0` · `CLAUDE.md:0`.

(3) `C:/Projects/church-admin/.worktrees/consent/docs/notes/consent.md` 새로:

```markdown
# 📝 헌금내역조회동의서 (2026-12 · 묶음 「선거」)

성경암송 앱으로 받는 항존직 선거 「개인정보(헌금내역)조회 동의서」의 명단·현황. 표·SQL 함수는 **성경암송 저장소 `supabase/offering_consent.sql` 의 것** — 여기서 칸·RLS 를 바꾸지 않는다. 자세한 것은 성경암송 `docs/notes/offering-consent.md`.

- 액션(`consent-db.ts` · 규칙 `consent-rules.ts`): `ocList` · `ocAdd` · `ocRemove` · `ocPaper` · `ocPeriod` — 역할 `election` · `ocWipe`(기록 모두 지우기)만 `super`.
- 화면 `js/menus/election/consent.js`(순수 `consent-logic.js`) — 상태 칸 이름 「동의한 곳」(앱 · 종이 · 아직) · 「낸 시각」은 날짜와 시·분(KST) · 「기록 모두 지우기」 단추는 총괄일 때만 그린다(서버도 막는다).
- ⚠️ 명단 넣기는 `name, gu, mok` 만 — `key` 는 트리거가 `oc_key` 로 채운다(여기서 줄이지 말 것).
- ⚠️ 교적 번호는 응답에 싣지 않는다 — `oc_roster_list()` 의 `phone_check`(`same`·`diff`·`none`·`''`)만. 앱 계정도 `has_app`(있음/없음)만.
- ⚠️ 받는 기간은 `app_config.offeringConsent` — 저장 직전 다시 읽고 이 키만. 「기간 저장」으로는 비울 수 없다(비우는 길은 「기록 모두 지우기」).
- 성도님 앱에는 「제출 취소」가 없다 — 동의를 거두거나 번호를 고치는 길은 이 화면의 「빼기」(기록이 cascade 로 함께 지워진다) → 필요하면 다시 더해 새로 내시게. 삭제 요청도 「빼기」.
- 감사 기록: `oc.add`(줄 수만) · `oc.remove` · `oc.paper` · `oc.period` · `oc.wipe` — 이름·번호는 남기지 않는다.
- 개인정보 안내 `privacy.html` 6절·12절 — 담는 것·보이는 것을 바꾸면 그 절과 성경암송 쪽 세 자리를 함께(`tests/consent-privacy.test.mjs`).
```

(4) `C:/Projects/church-admin/.worktrees/consent/CLAUDE.md` 맨 위 표 — 찾을 글:

```markdown
| 교육 — 강좌·신청 현황·출석부·수료·확정 알림 | `docs/notes/edu.md` |
```

그 뒤에 넣을 것:

```markdown
| 📝 헌금내역조회동의서(2026-12 · 묶음 「선거」 · 역할 `election` · 상태 칸 「동의한 곳」 · 「기록 모두 지우기」는 총괄만 · 성도님 앱에 「제출 취소」 없음 — 거두기는 「빼기」) — 표는 성경암송 것 · 맞대기는 SQL `oc_key` · 교적 번호는 응답에 안 싣는다 | `docs/notes/consent.md` |
```

- [ ] **Step 11: 문서 커밋·푸시(두 저장소)**

```bash
cd C:/Projects/v2-wt/consent
git add -- docs/notes/offering-consent.md CLAUDE.md && git diff --cached --stat
git commit -m "docs: 헌금내역조회동의서 — 기능 문서 · CLAUDE.md 표·다음 작업 한 줄

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
python tools/preflight.py 2>&1 | grep -q "모두 통과" && echo PREFLIGHT-OK && git fetch -q origin && test -z "$(git log --oneline HEAD..origin/main)" && echo UP-TO-DATE && git push origin HEAD:main
cd C:/Projects/church-admin/.worktrees/consent
git add -- docs/notes/consent.md CLAUDE.md && git diff --cached --stat
git commit -m "docs: 헌금내역조회동의서 — 기능 문서 · CLAUDE.md 표 한 줄

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
python tools/preflight.py 2>&1 | grep -q "모두 통과" && echo PREFLIGHT-OK && git fetch -q origin && test -z "$(git log --oneline HEAD..origin/main)" && echo UP-TO-DATE && git push origin HEAD:main
```
Expected: 두 곳 모두 `--stat` 에 두 파일 · `PREFLIGHT-OK` · `UP-TO-DATE` · 푸시 성공. `UP-TO-DATE` 가 안 찍히면 푸시하지 않은 것이다 — `git merge --no-edit origin/main` 뒤 같은 줄을 다시(성경암송은 화면 파일이 함께 바뀌었으면 Step 5 ② 부터).

- [ ] **Step 12: 메모리**

`C:/Users/sewki/.claude/projects/c--Projects-bible-memorize-church-app-v2/memory/offering-consent-2026-12.md` 를 운영 반영 날짜(Step 10 의 `$LIVE`) · 판(`v3.xxx` — Step 5 bump 가 찍은 값) · 남은 일(역할 두 분 · 명단·받는 기간 · 선거 뒤 「기록 모두 지우기」와 엑셀 지우기)로 고친다.
`MEMORY.md` 「진행 중」에는 **새 줄을 더하지 않는다** — 이미 있는 `- [헌금내역조회동의서](offering-consent-2026-12.md) — ` 로 시작하는 줄 하나를 통째로 이렇게 바꾼다(날짜·판은 실제 값):

```markdown
- [헌금내역조회동의서](offering-consent-2026-12.md) — 운영 반영(날짜 · v3.xxx · 명단 빈 채) · 「제출 취소」 없음(거두기는 선관위 「빼기」) · 다음: 선관위 두 분 역할 → 명단·기간 → 선거 뒤 「기록 모두 지우기」 + 엑셀 지우기
```

- [ ] **Step 13: worktree 정리 · 보고**

```bash
cd C:/Projects
git -C C:/Projects/v2-wt/consent status -s; git -C C:/Projects/church-admin/.worktrees/consent status -s
git -C C:/Projects/bible-memorize-church-app-v2 worktree remove C:/Projects/v2-wt/consent
git -C C:/Projects/church-admin worktree remove .worktrees/consent
rm -rf C:/Projects/v2-wt/_supa
git -C C:/Projects/bible-memorize-church-app-v2 worktree list; git -C C:/Projects/church-admin worktree list
```
Expected: 두 `status -s` 모두 빈 출력(무엇이 남았으면 지우기 전에 멈추고 친구에게) · 두 `worktree list` 에 `consent` 가 없다 · Task 1 개발 적용이 만든 link 폴더 `C:/Projects/v2-wt/_supa` 도 지워졌다. (`cd C:/Projects` 를 먼저 — 지울 worktree 안에 서 있으면 윈도에서는 폴더가 안 지워진다.)

친구에게: 올린 커밋 범위(두 저장소) · 판(`v3.xxx`) · 운영 스모크 결과 · 실기기 결과 · 「명단이 빈 동안 성도님께는 안 보인다」 · 남은 일(역할 · 명단 · 선거 뒤 지우기 · 엑셀) · 100차례 넘은 에이전트 수와 토큰 사용량.
