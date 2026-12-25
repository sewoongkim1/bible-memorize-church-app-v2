# 카톡으로 묵상 받기 구현 계획서

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 카톡은 매일 여시지만 앱 알림은 안 켜신 분들께, 묵상이 준비된 날 새벽 5시 무렵 「오늘의 묵상」 카드(그날 묵상 그림 · 묵상 제목 · 오늘의 질문 · 「묵상 펴 보기」 단추)를 그분 카카오톡 **「나와의 채팅」**에 놓아 드린다. 성도님이 앱에서 스스로 켜고 끈다. 알림 소리는 나지 않는다(「깨워 주는 알림」이 아니라 「『나와의 채팅』 방에 와 있는 묵상」).

**Architecture:** 카카오 앱 「성경말씀 암송 (고척교회)」(앱 ID 1639122 · 회원 앱 전용 · 비즈 앱 아님)에 **우리 api 전용 REST 키 「카톡 묵상」**을 만들어 붙인다(개발은 같은 앱의 두 번째 REST 키 「카톡 묵상 개발」 · 테스트 앱 없음). Supabase Auth 를 거치지 않고 api 가 카카오 REST 로 직접 인가(`scope=talk_message` · 암호화 state) → 고정 콜백 페이지 `kakao/` → `kmFinish` 가 code 를 토큰으로 바꾸고 refresh token 을 **AES-GCM 으로 암호화**해 새 표 `kakao_memo_links` 한 줄에 둔다. 매일 KST 05:00 · 05:20 크론이 `internalKakaoMemoDaily` 를 불러 `getTodayMeditation({})` 의 오늘 묵상을 20명씩 잡아(SQL `kakao_memo_claim`) 「나에게 보내기」 피드 카드로 보낸다. 서버 코드는 새 영역 파일 `supabase/functions/api/kakao-memo.ts`(순수 구간 + 처리 구간 · `kmAction` · `kmDaily` · `kmPurge`), 화면은 app.js(문 · 상태 · 자리 셋) + 지연 파일 `js/kakao-memo.js`(연결 판 · 끄기 판). 문 `kakaoMemoOpen`(`"test"` → `"on"`)을 처음부터 달고 서버도 같은 문을 본다. 끄기 · 정리 · 거두기는 모두 **`talk_message` 동의 철회 + 우리 줄 삭제**다(카카오 연결 끊기는 부르지 않는다 — 그 사람의 이 앱 연결 전체를 지운다).

**Tech Stack:** 바닐라 JS PWA(`app.js` · `js/*.js`) · 정적 콜백 페이지(`kakao/index.html` + `kakao/kakao.js` · app.js 를 싣지 않음) · Supabase Edge Function(Deno · `supabase/functions/api/*.ts` · WebCrypto `crypto.subtle` HKDF + AES-GCM) · Postgres SQL(plpgsql 함수 셋 · pg_cron + pg_net 은 운영 전용) · 카카오 REST(kauth `/oauth/authorize` · `/oauth/token` · kapi `/v2/user/me` · `/v2/user/revoke/scopes` · `/v2/api/talk/memo/default/send`) · 시험은 `node --test`(꾸러미 없이 `node:*` 만 · node v22.14.0) · 개발 DB 시험은 `supabase db query -f`.

> **12-24 바뀐 것**(스펙 「구현 계획에서 확정한 것」 28~30)
> - 카카오 앱 = **1639122 「성경말씀 암송 (고척교회)」**(회원 앱 전용 · 비즈 앱 아님) — 처음 적은 1589758 「고척교회 관리」는 교회 어드민 카카오 로그인용이라 사이트가 다르다(친구 12-24). 그 앱은 손대지 않는다 · 이 기능과 상관없다.
> - 개발 = 같은 앱의 **두 번째 REST 키 「카톡 묵상 개발」** — 테스트 앱 없음(카카오가 비즈 앱 전환 뒤에만 허락한다).
> - ⚠️ 동의는 키가 아니라 **앱 단위**다 — 개발에서 끄면 같은 카카오 계정의 운영 받기도 끊긴다(Global Constraints).
> - 어린 부서는 **보호자 확인(`guardian_ok_at`)을 마친 뒤** 연결 · 받기를 쓴다(T20b · `kmGuardianBlocked`).
> - ✅ 풀린 결정(친구 12-24 「한 번 더 받기」 = (가)): 이 기능 전에 보호자 확인을 마친 어린이(그때 읽은 안내에는 카카오 항목이 없었다)는 켤 때 카카오 항목이 든 보호자 확인 판을 한 번 더 거친다 — T20c(`KM_GUARDIAN_SINCE` · `kakao_memo_links.guardian_ok_at` · `users` 는 읽기만). since 는 T24 Step 10b 에서 방침이 운영에 나간 시각으로 채운다(빈 값이면 어린 부서는 모두 막힘).
> - T0~T20 본문은 그때 기록 — 옛 앱 · 옛 어린 부서 규칙이 남아 있어도 코드가 원본이다 · T21~T26 은 이 사실에 맞춰 고쳤다.

## Global Constraints

스펙(`docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md`)과 CLAUDE.md 의 값을 그대로 옮긴다. 모든 Task 가 이 절을 지킨다.

- **문(게이트)** — app_config 키 `kakaoMemoOpen`. `"on"` 모두 · `"test"` 🧪 시험 참여자(`ministryTesters`) · 그 밖(없음 · 빈 값 · 문자열 `"true"` · 모르는 값 · 읽기 실패 · 시험 참여자 명단 읽기 실패)은 **닫힘** — 「모름」을 「열림」으로 뭉개지 않는다. 서버도 같은 문(`closed`). 단, `kmStatus` · `kmOff` 는 **문과 상관없이** 돈다(이미 연결한 분은 문이 닫혀도 · 명단에서 빠져도 끌 수 있게). 화면은 단추를 숨길 뿐이다.
- **코드만 먼저 main 에 들어가도 아무 일이 없어야 한다** — 문 값이 없으면 닫힘, 표가 없으면 읽기 오류를 `off`/`closed` 로 조용히 삼킨다(다른 세션의 운영 api 배포에 실려 나가도 안전 · 크론이 없으면 아무도 안 부른다).
- ⚠️ **`user_id` · 카카오 토큰(access · refresh) · 카카오 회원번호는 어떤 응답에도 · 로그에도 · push_log 에도 싣지 않는다.** state 는 암호문이라 주소 · 카카오 서버 · 사파리 기록에 user_id 가 보이지 않는다. `/v2/user/me` 응답은 `id` 만 읽고 본문은 저장 · 로그하지 않는다.
- ⚠️ **카카오 연결 끊기(`/v1/user/unlink`) · 어드민 키 로그아웃(`/v1/user/logout`)을 절대 부르지 않는다** — 그 사람의 이 앱(1639122) 연결 전체를 지워 동의 · 회원 앱이 앞으로 쓸 카카오 기능까지 지운다(끄기는 `talk_message` 철회로 충분하다). 끄기(`kmOff`) · 보호자 확인 안 한 어린 부서 정리 · 확인 메시지 사람 거절 · 계정 지우기 · 거두는 법은 모두 **동의 철회**(`POST /v2/user/revoke/scopes` · `scopes=["talk_message"]` 하나뿐) + 우리 줄 삭제. 철회가 안 되거나 실패해도 **우리 줄은 지우고 계속**한다. 순수 시험이 `kakao-memo.ts` 에 두 주소 글자가 없는지 본다.
- ⚠️ **동의는 키가 아니라 앱 단위** — 개발 · 운영이 같은 앱(1639122)의 REST 키 둘을 쓴다. 개발에서 끄기(`kmOff` = `talk_message` 철회)를 하면 같은 카카오 계정의 **운영 받기도 끊긴다**(운영 회차가 `scope` 로 끊김 → 다시 연결 안내) — 운영을 연 뒤 개발 시험은 운영에 묶이지 않은 계정으로. 카카오 회원번호도 개발 · 운영이 같다(DB 는 따로라 섞이지 않는다).
- ⚠️ **새 표는 만드는 자리 바로 아래** `enable row level security` + `revoke all … from public, anon, authenticated` + `grant all … to service_role`. 정책 · 뷰 없음. **`TO authenticated` 금지**(운영 카카오 로그인 — authenticated = 카카오 계정만 있으면 누구나). 함수는 모두 **`security invoker` · `set search_path = public`** + `revoke all on function … from public, anon, authenticated` + `grant execute … to service_role`(Postgres 함수는 기본으로 PUBLIC 에 EXECUTE 가 붙는다). ⚠️ `users` 에 칸을 더하지 않는다(login 응답이 users 줄을 통째로 돌려준다).
- **개발 먼저**(개발 DB `ktpwthwqzgcqcrmsafdo` · 개발 api) → 운영(`xnomlgydifiqiybervtf`). 운영은 되돌릴 수 없다(스킬 `sql-migrate` · `new-table` · `fn-deploy`). 운영 차례는 **SQL 표 먼저**(새 표 + 새 액션) → 공개 키로 찌르기 → 화면 · 방침 bump · 푸시(문은 닫힘) → 라이브 표식 → api 운영 배포 → 시크릿 → 크론 SQL → 운영 스모크 · 보안 점검 → 배포 확인 뒤 **따로** 문 `"test"`(T24 · T25). 푸시가 api 보다 먼저인 까닭: `tools/deploy-fn.py api --prod` 는 작업 트리가 origin/main 과 같아야 올린다(「origin/main 과 내용이 다르다」로 막는다) · 옛 api 는 `kakaoMemoOpen` 을 「허용되지 않은 키」(`ok:false`)로 돌려주어 화면은 닫힘으로 본다(「스펙과 다른 점」 24). 함수 배포는 **`tools/deploy-fn.py` 로만**(Supabase CLI 로 직접 올리기 금지) · 배포 전 `git status`(작업 트리를 올린다).
- ⚠️ 개발 DB 에는 pg_cron · pg_net 이 없다 — 크론 SQL(`supabase/kakao_memo_cron.sql`)은 **운영 전용**, 개발 회차는 손으로 부른다. `latestVerse` · `dailyPushContent` 는 **손대지 않는다**(주일 전체발송 사고 — 메모리 `latest-verse-utc-bug-is-false`).
- **영역 파일 규칙**(`supabase/functions/api/kakao-memo.ts` · 선례 `pray-topics.ts`): 타입 표기 없는 JS 문법 · `import` 없음 · **역슬래시 문자 한 글자도 없음**(글자 코드로 거른다) · 맨 이름 `db` 가 아니라 `deps.db` · `index.ts` 를 들여오지 않음 · `_shared.ts` 가 export 한 이름(`db · kstDay · adminError · SUPER_OK · INTERNAL_OK · ADMIN_PW_ONLY · WIDGET_YMD_RE · widgetYmd · ymdDayNumber · fetchAllRows`)을 줄 머리에서 다시 선언하지 않음 · deps 를 구조 분해하지 않음(`deps.kstDay(…)` 꼴 — `tests/api-split.test.cjs` ③⑤) · `index.ts` 의 `case` 는 **한 줄에 하나**(`tools/deploy-fn.py` 가드) · `PUBLIC_CONFIG_KEYS` 와 `USAGE_FEATURES` 는 한 줄 Set.
- **화면 파일 이름 접두** — 전역 스크립트라 이름이 겹치면 통째로 안 실린다. app.js 에 새로 두는 맨 위 이름과 `js/kakao-memo.js` 의 맨 위 이름은 모두 `km` · `KM_` · `renderKm` 으로 시작하고(예외: 설계가 정한 `refreshKakaoMemoOpen`), **두 파일 사이에서도 겹치지 않는다**(이름은 아래 이름표가 정한다 · `tests/lazy-load.test.cjs` 이름 겹침 목록). 서버 글자는 모두 `kmEsc` 를 거쳐 그린다(`appConfirm`/`appAlert` 의 `msg` 도 HTML 로 들어간다). 콜백 페이지는 글을 `textContent` 로만 넣고 단추 글 · 주소는 **고정 표에서만** 고른다.
- **copy-truth**(스킬 `copy-truth`): 이 기능을 「알림」이라 부르지 않는다. 시험이 막는 낱말 — 「카톡 알림」 · 「카카오톡 알림」 · 「알려 드려요」 · 「알려드려요」 · 「내일 새벽 5시부터」. 연결 판과 확인 메시지에는 「알림 소리는 나지 않아요」가 꼭 있다. 「매일」을 설명하는 문장에는 「묵상이 준비된 날」을 붙인다. 「위쪽에 있어요」처럼 확인 안 된 카카오 화면 모습은 쓰지 않는다. 끄기 문구 · 방침에 「카카오 연결까지 지워요」라고 쓰지 않는다(우리는 끊기를 부르지 않는다). 카카오 동의 화면에 보일 앱 이름 · 처음 연결하는 분께 함께 뜨는 것은 **확인한 뒤에만**(T21 · T22) 적는다.
- **개인정보 안내 세 자리**(`privacy/index.html` · 앱 안 `renderPrivacyInfo` · `renderHelp` 🔒 절)는 대조 시험 `tests/kakao-memo-privacy.test.cjs` 와 **같은 커밋**으로, 문을 🧪 로 열기 **전에**. ⚠️ 방침 문장을 올리는 날 **스토어 심사 중인 판이 있으면 방침 문장 추가 금지**(메모리 `no-policy-changes-during-play-review`) — 코드와 닫힌 문은 먼저 올려도 된다. T23 에서 친구에게 먼저 묻는다.
- 새 글자색을 `--navy` · `--gold` · `--green` · `--error` · `var(--white)` 로 쓰면 `.dark` 짝을 같이 둔다.
- **커밋**: `git add -A` 금지 — **경로를 하나씩** 올린다 · 커밋 직전 `git diff --cached` · 커밋 뒤 `git show --stat HEAD` · 커밋 글 끝에 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. 푸시 전 `python tools/preflight.py`(문서만 바꿔도). 화면 배포는 `python tools/bump.py` 한 번(손으로 `?v=` 고치지 않는다 · bump 는 PR 에 넣지 않는다 · 차례는 스킬 `release`).
- 깨진 판이 배포되지 않게 — 새 시험 파일은 **만든 Task 안에서** `tools/preflight.py` 의 `PURE_TESTS` 에 올린다(꼴: 설명 주석 한 줄 + `PURE_TESTS += ["tests/…"]`). 준비물이 필요한 검사(개발 DB · 카카오 · playwright)는 넣지 않는다.
- ⚠️ **이 PC 도구 함정(실행하는 사람 · 하위 에이전트 모두 — 조용히 틀린 글자를 만든다):** ① Write · Edit 로 파일에 넣은 「역빗금 + u + 네 자리 16진수」 글자 이스케이프는 진짜 글자로 풀려 써진다(NUL 이 들어가면 git 이 그 파일을 바이너리로 본다) — 파일 안에 그 꼴을 쓰지 않는다(시험은 `String.fromCharCode` 로). ② Bash heredoc 안의 「역빗금 두 개 + n」은 개행으로 바뀐다 — 정규식이 든 시험 파일은 heredoc 가 아니라 **Write 도구로** 만든다. ③ Edit 와 `git commit` 을 **한 응답에** 함께 보내지 않는다(Edit 가 거절돼도 커밋이 돈다) — 커밋은 Edit 결과를 본 다음 응답에서, 그 전에 `git diff --cached --stat`. ④ 한글이 든 SQL 은 명령줄에 쓰지 않고 파일(`-f` · 절대 경로)로. ⑤ 시험하려고 임시로 바꾼 줄을 `git checkout -- <파일>` 로 되돌리지 않는다(커밋 안 한 내 수정까지 사라진다) — 같은 명령으로 거꾸로 되돌리거나 먼저 커밋한다.
- curl 본문에 한글을 쓰지 않는다(깨진다 — 스모크는 영문 · 숫자만). 운영 스모크는 **읽기만**.
- **스크래치 폴더 `SP`**(저장소 밖 — 개발 · 운영 link 폴더 `$SP/supa-dev` · `$SP/supa-prod` 와 임시 SQL 이 든다): 이 계획서의 명령은 쓴 세션의 폴더(`C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad`)로 적었다 — **다른 세션에서 실행하면 그 세션의 스크래치 폴더로 바꾼다.** 셸 변수는 명령 사이에 남지 않아서 `$SP` 를 쓰는 블록마다 맨 위에 `SP=…` 줄을 둔다.
- **개발 · 운영 SQL 은 늘 `supabase db query --workdir "$SP/supa-dev" --linked …`(운영은 `"$SP/supa-prod"`) 꼴로 쓴다** — `--workdir` 는 `db query` **뒤**에 두고, 그 줄을 `mkdir … &&` 나 `… > 파일 &&` 뒤에 잇지 않는다(저장소 허용 규칙 `Bash(supabase db query:*)` 가 명령 **앞머리**로 맞춘다 — `supabase --workdir … db query` 꼴이나 이어 붙인 줄은 하위 에이전트가 권한 확인에서 멈춘다 · 메모리 `supabase-sql-needs-user`). `supabase link` 만 `supabase link --workdir … --project-ref … --yes`(T0 Step 5).
- **작업 폴더 worktree** `C:/Projects/v2-wt/kakao-memo`(가지 `feat/kakao-memo`)를 **손으로** `git worktree add` 로 만든다 — 에이전트 `isolation` 은 쓰지 않는다(메모리 `agent-worktree-manual` · 작업 폴더가 바뀌면 엉뚱한 저장소). 이후 모든 명령은 이 폴더에서. main 작업 트리에 남의 스테이지 변경(`자료/2026감사패/…` · `supabase/ministry_*` · `tools/ministry-sheet-sql.py` 등)이 있다 — **건드리지 않는다.**
- **함께 쓰는 자원은 한 번에 하나** — 개발 리다이렉트가 `http://localhost:8765/kakao/` 라 콜백 시험 서버는 **8765 · `localhost`**(127.0.0.1 로 열면 카카오 리다이렉트 글자가 안 맞는다), `tools/screen-sweep.py` 는 `--port 8766` 처럼 다른 포트로. 내가 띄운 서버는 **PID 로만** 끈다. 다른 세션이 같은 포트를 쓰는지 먼저 본다.
- **친구 몫**(👤 친구 단계로 분명히 적는다): 카카오 콘솔(동의항목 · 전용 REST 키 둘(운영 · 개발) · 리다이렉트) · 카카오 키와 클라이언트 시크릿을 이 PC 저장소 `.env` 에 적기(대화창에 붙이지 않는다) · 폰 · PC 실기기 확인 · 문 열기 결정(`"test"` · `"on"` 따로 — 메모리 `confirm-go-live-scope-and-date`) · 게시판 공지 승인 · 스토어 심사 여부. **Claude 는 `.env` · 시크릿 값을 찍지 않는다** — 그 명령 안에서만 읽어 `supabase secrets set` 에 넘긴다(메모리 `admin-password-in-env`). 콘솔 확인 결과도 값이 아니라 「같다 · 다르다 · 있다 · 없다」로 받는다.
- 카카오에 **실제 메시지를 보내는 시험**(kmFinish 확인 메시지 · 손으로 부르는 회차)은 몇 통이 갈지 친구께 먼저 알리고 한다. 교회 어드민 저장소(`C:/Projects/church-admin`)는 고치지 않는다 — 3단계 `status-format.js` 이름 한 줄도 뺐다(T26 Step 8 · `pushHistory` 가 `kakao-daily` 를 빼서 그 화면에 안 나온다 — 최종 검토 고침 C) · 교회 어드민 `CLAUDE.md` 비상 절차 ④ · `privacy.html` 은 다른 앱(1589758) 이야기라 알릴 것 없음(T24).

## 스펙과 다른 점 (이 계획서가 정한 것 — T1 에서 스펙 끝 「검토 반영 기록」 아래에 한 줄씩 반영)

| # | 스펙 | 이 계획 | 까닭 |
|---|---|---|---|
| 1 | 정리(끊김 7일 · 보내기 없이 60일)는 「일일 크론의 첫머리」 · SQL 함수는 둘 | SQL 함수 **셋** — 정리는 `kakao_memo_cleanup(p_today date) returns int` | `coalesce(sent_on, connected_at 의 KST 날짜) < p_today - 60` 을 한 문장으로 정확히(PostgREST 거르개로는 KST 날짜 · coalesce 가 어긋나기 쉽다) · 스펙 「시험」 절의 정리 시험을 개발 SQL(BEGIN…ROLLBACK)로 그대로 돌릴 수 있다 · 권한은 다른 둘과 같다 |
| 2 | `kakao_memo_link` — 「같은 카카오로 다시 연결이면 `sent_on` 은 그대로」 | 줄이 있으면 카카오가 바뀌어도 **`sent_on` 은 늘 그대로** · 다시 연결 때 `connected_at` · `last_ok_at` · `updated_at` = `now()` · `broken_at` · `broken_reason` · `claimed_at` = null | 「한 계정 하루 한 통」이 더 단순하게 참 · state 되쓰기 막기(`iat < connected_at`)가 새 `connected_at` 에 기댄다 |
| 3 | 내부 키 확인 「index.ts 가 switch 전에 `x-internal-key` 를 `sameSecret` 으로」 | index.ts 의 **감싸개 함수 첫 줄**에서 본다 — `internalKakaoMemoDaily(req, body)` · `internalKakaoMemoPurge(req, body)`(선례 `internalEduRemind` 6228) → 모듈의 `kmDaily(body, KM_DEPS)` · `kmPurge(body, KM_DEPS)` | 저장소 선례와 같은 자리 · 모듈은 index.ts 의 `sameSecret` 을 못 들여온다 · `INTERNAL_CRON_OK` · `cronOnly` · `INTERNAL_ADMIN_OK` 에는 넣지 않는다(스펙 그대로) |
| 4 | `KM_ACTION_NAMES` 범위 미정 | `KM_ACTION_NAMES = ["kmStatus","kmStart","kmFinish","kmOff"]`(사람이 부르는 넷만) · `kmDaily` · `kmPurge` 는 따로 export | 내부 둘은 키 확인 감싸개를 거쳐야 하므로 `kmAction` 표에 섞지 않는다 |
| 5 | 앞단 — 기도노트 `ptFront` 꼴 | 공통 앞단 하나가 아니라 **액션별 앞단 표 `KM_FRONT`**(kmStatus · kmOff 는 user_id 꼴 · 사람만 / kmStart 는 꼴 · 사람 · 문 · 보호자 확인 안 한 어린 부서 · 확인 번호 / kmFinish 는 state 의 uid 로 문 · 사람 · 보호자 확인 안 한 어린 부서) | 스펙 「액션과 앞단」 표가 액션마다 다르다 |
| 6 | 문 「test」 판정에 쓰는 도우미 | 서버 deps 는 `ministryTesterIds`(Set · DB 오류에 던짐) 하나 — 한 사람은 `.has(uid)`, 회차는 `[...set]` 을 `p_only` 로 · 던지면 kmStart 는 `closed` · 회차는 `tester-read-fail` | 스펙의 KM_DEPS 목록 그대로(`ministryIsTester` 를 더하지 않는다) |
| 7 | 「js/kakao-memo.js — kmStatus 부르기」 | `kmStatus` 를 부르고 계정별 상태 캐시를 쓰는 `refreshKmState()` 는 **app.js** 에 둔다 · 지연 파일은 판을 열 때 그것을 부른다 | 첫 화면 띠 · 묵상 창 단추 · 설정 칸이 지연 파일을 받지 않고도 상태(on · off · broken · 모름)를 알아야 한다 |
| 8 | `kmDayBg(dayNumber)` | `getTodayMeditation` 은 `dayNumber` 를 주지 않는다 → 모듈 안 `kmYmdDay(ymd)`(= `Math.floor(Date.UTC(y, m-1, d) / 86400000)`)로 바꿔 `kmDayBg(kmYmdDay(med.date))` | `_shared.ts` 의 `ymdDayNumber` 는 모듈이 들여오지 못하고, 같은 이름을 다시 선언하면 `api-split` ③ 이 막는다 |
| 9 | 「Vault 키를 쓰는 작업 수 『아홉』을 적은 두 곳 → 열로」 | 크론이 **둘**(05:00 · 05:20)이라 「열」이 아니라 **「열하나」** · 실제로는 **다섯 파일 여섯 자리** — `docs/notes/security-check.md:88` · `supabase/duty_remind_cron.sql:13-14` · `supabase/edu_remind_cron.sql:16-18 · 63-64` · `supabase/monitor_watch_cron.sql:12-13` · `supabase/push_report_cron.sql:32` 를 모두 「열하나」로(T3 · 주석 · 문서만) | 저장소 기준점 8장 |
| 10 | 손대는 곳에 `tests/relay-front.test.cjs`(refresh 줄) | **고치지 않는다** — `refreshKakaoMemoOpen();` 을 routeAfterLoad 의 refresh 줄 **맨 끝**(`refreshEventOpen();` 다음)에 붙여 기존 두 「붙은 줄」 검사를 그대로 두고, 새 검사(`refreshEventOpen` 다음 줄)는 `tests/kakao-memo-front.test.cjs` 에 | 남의 시험 파일을 덜 건드린다 |
| 11 | 시험 파일 `tests/kakao-memo-*.test.cjs` | 이름 확정: `-sql` · `-pure` · `-bg` · `-api` · `-daily` · `-callback` · `-front` · `-privacy` + `tests/kakao-memo-smoke.sh` · 개발 SQL `supabase/tests/kakao_memo_rules.dev.sql` · `supabase/tests/member_merge_kakao.dev.sql` | 이름표 「시험」 |
| 12 | `kakao/kakao.js` 문법 검사 | preflight `[1]`(node --check 대상)을 고치지 않고 `tests/kakao-memo-callback.test.cjs` 가 `new vm.Script` 로 본다 | preflight `[1]` 은 `app.js` · `sw.js` · `js/*.js` 만 본다(A11) |
| 13 | 콜백 CSP 「`script-src 'self'`」 | 전체 글을 정한다 — 이름표 「콜백 페이지」 | `connect-src` 가 없으면 `kmFinish` fetch 가 막힌다 |
| 14 | `kmFinish` 오류 응답의 env | state 가 풀린 뒤의 **모든** 오류 응답에 `env` 를 싣는다(스펙은 `denied` 만 적음) | 콜백 페이지가 오류 때도 맞는 「돌아가기」 단추를 고르게 |
| 15 | push_log `note` 꼴 「건수만」 | `key:값` 을 ` · ` 로 이은 꼴로 확정(이름표 「push_log」) · 파서 `kmNoteGet` 을 순수 구간에 · 300자 안 | `kmMonitorProblems` 가 같은 규칙으로 읽는다 |
| 16 | 「그 밖 코드가 회차의 절반을 넘으면 경보」 — 누가 | 회차가 note 에 `system:other{코드}` 를 붙이고 `ok=false` → monitor 의 「`system:` 있음」 규칙이 경보 | 경보 길을 하나로 |
| 17 | 계정 지우기 「삭제 절차 노트에 한 줄」 | 운영자 삭제 절차 노트가 저장소에 **없다** → `docs/notes/kakao-memo.md` 「계정 지우기」 절에 두고, 운영자 절차가 사는 곳(교회 어드민 `CLAUDE.md:96` 근처 등)은 T24 에서 친구에게 묻는다 | 저장소 기준점 8장 |
| 18 | 개발 시험 설교 「한 편 넣고 끝나면 지움」 | 넣기 · 지우기 SQL 은 **커밋하지 않는** `$SP/km-dev-sermon.sql` · `$SP/km-dev-sermon-drop.sql` 로 · 넣기 T15 · 지우기 T22 끝 | 시험 자료가 저장소 · 운영에 섞이지 않게 |
| 19 | CLAUDE.md | 색인 줄에 ⚠️(unlink 금지)가 걸리므로 CLAUDE.md 「⚠️ 가 걸린 자리」 목록에도 한 줄(8,000자 안 · preflight `[길이]`) — T24 | CLAUDE.md 규칙 「⚠️ 가 걸린 자리」 |
| 20 | 크론 회차 표시 | 크론 본문 `{"action":"internalKakaoMemoDaily","run":"a"}`(05:00) · `"b"`(05:20) · 모르는 값은 `"a"` | note 의 `run:` 칸 |
| 21 | 합치기 · 크론 · 날짜 · 끊김 까닭(스펙에 없음) | 두 계정 모두 줄이 있으면 남기는 줄의 `sent_on` 은 **둘 중 늦은 날** · 크론 부름에 `timeout_milliseconds := 120000` · 잡기 · 정리 함수는 날짜가 null 이면 아무것도 하지 않는다 · `broken_reason` 에 CHECK(`token` · `scope` · `not-talk-user` 만) | 합친 계정이 그날 두 통을 받지 않게 · 회차 응답이 `net._http_response` 에 남게(회차 한도 100초보다 길게) · 잘못 부른 회차가 아무도 안 건드리게 |
| 22 | 합치기 「남는 계정에 줄이 없으면 옮긴다 · 둘 다 있으면 끊기지 않았고 `last_ok_at` 이 늦은 쪽을 남긴다」 | 둘 다면 **남는 쪽 줄**을 둔다(`sent_on` = 둘 중 늦은 날) · 원본 줄은 지운다 / 원본에만 있으면 옮기되 **끊김**(`broken_at = now()` · `broken_reason = 'token'` · `claimed_at = null`) | 토큰 AAD 에 user_id(스펙 「암호화」 `km-token\|{판}\|{user_id}`) — 다른 계정으로 옮긴 암호문은 풀리지 않아 `system:decrypt` 로 **매일 회차가 멈춘다**. 끊김이면 회차가 잡지 않고 · 앱은 「다시 연결」을 보이고 · 7일 뒤 정리가 지운다(T2) |
| 23 | `kmFinish` 순서 「error → state → 문 · 사람 · 보호자 확인 안 한 어린 부서 → 시크릿 없음 `no-key` → …」 | 시크릿(`no-key`)을 **맨 앞**에서 본다 | 시크릿이 없으면 state 를 풀 키도 없어 env 를 알 수 없다 · 개발에 키가 없는 동안(T21 전) 콜백은 「준비 중이에요」(T11) |
| 24 | 2단계 차례 「SQL → api 운영 배포 · 시크릿 → 크론 SQL → 화면 · 방침 bump · 푸시」 | SQL → 공개 키로 찌르기 → bump · 푸시(문 닫힘) → 라이브 표식 → api 운영 배포 → 시크릿 → 크론 SQL → 운영 스모크 · 보안 점검 → 따로 문 `"test"`(Global Constraints) | `tools/deploy-fn.py api --prod` 는 작업 트리가 origin/main 과 같은 판만 올린다 · 옛 api 는 `kakaoMemoOpen` 을 허용 밖 키로 돌려주어 화면은 닫힘(T24) |
| 25 | 3단계 「설명서(`guide/`) 묵상 장 한 줄」 | app.js `MANUAL` 「매일 묵상」 장(`steps` → `get steps()` · `km-manual`) | `guide/index.html` 에는 묵상 자리가 없다 — 앱 안 📖 사용 설명서가 그 장이다(T26) |
| 26 | 갈림 때의 길 — 관문 ③ 실패 → 카카오 SDK 간편로그인 · 관문 ④ 실패 → PC 카톡용 JPG 사본(`img/share/kk/`) · 「로그인 시 앱 자동 연결」 사용안함 → `/v1/user/signup` · 전용 REST 키 추가 실패의 길은 해당 없음(12-24 0단계에서 키 둘을 만들었다) | 이 계획에서는 **만들지 않는다 — 멈추고 친구와 다시**(새 작은 계획 · 실패 시험부터) | 실제로 갈릴 때 설계부터 다시 본다(T21 Step 3 · T22 갈림 표 ㉤ ㉥) |
| 27 | push_log note 키 `save-fail` · 감시 규칙(줄 없음 · `system:` · 보낸 수 0 · 남은 수 · 끊김 비율) | note 키는 **`savefail`** · monitor 는 `breaker:1` 과 state `no-key` · `tester-read-fail` 줄에도 경보 | 이름표 「push_log」 · 「구역에서 더한 이름」(`kmRunNote` · `kmNoteGet` · `kmMonitorProblems` — T7 · T9) |

## 이름표 (Task 사이에 주고받는 이름 — 이 표가 기준이다)

### 문 · 화면(app.js · js/kakao-memo.js · js/api.js)

| 무엇 | 이름 |
|---|---|
| 문(app_config 키) | `kakaoMemoOpen` — `"on"` · `"test"` · 그 밖 닫힘 · 서버 상수 `KM_CONFIG_KEY = "kakaoMemoOpen"` |
| 문 캐시(app.js) | `KM_KEY = "kakaoMemoOpen:v1"` · `kmCached()` → `"on"` · `"test"` · `""` · `refreshKakaoMemoOpen()`(routeAfterLoad 의 refresh 줄 **맨 끝** — `refreshEventOpen();` 다음 줄) |
| 판정(app.js) | `kmVisible()` = 로그인(`loadUser().user_id`)이 있고 `(kmCached() === "on" \|\| (kmCached() === "test" && ministryTesterCached())) && (!needsGuardian(u) \|\| guardianOk(u))`(`u = loadUser()` · 보호자 확인 안 한 어린 부서만 숨김 — T20b) · 칸이 보이는 조건 `kmSlotShown()` = `kmVisible() \|\| kmState() === "on" \|\| kmState() === "broken"` |
| 계정별 상태 캐시(app.js) | `KM_STATE_KEY = "km-state::"` + user_id → `"on"` · `"off"` · `"broken"` · 없음 = 모름 · `kmState()` · `kmSetState(v)` · `refreshKmState()`(`api.kmStatus` → 캐시 · 못 물으면 캐시를 바꾸지 않음 · 바뀌면 보이는 자리를 다시 그림 · `kmSlotShown()` 일 때만 부른다 · **모르면 단추를 안 보인다**) · `clearPersonalData` 의 앞자리 목록에 `KM_STATE_KEY` |
| 상태를 새로 받는 때 | 설정 · 묵상 창을 열 때 · 첫 화면을 그릴 때(앱 시작에 한 번) · 앱이 다시 보일 때(`visibilitychange` 리스너 하나 — 보일 때 · 로그인 · `kmSlotShown()` 일 때만) |
| 지연 항목 | `LAZY_JS.kakaoMemo = { src: "js/kakao-memo.js", fn: "renderKmPanel" }` · `tests/lazy-load.test.cjs` 등록은 **T18**(지연 파일을 만드는 Task) |
| 화면 진입(app.js) | `kmOpen(from)` — `from` = `"med"` · `"settings"` · `"nudge"` · 지연 파일을 받은 뒤 `renderKmPanel(from)` |
| 화면 진입(js/kakao-memo.js) | `renderKmPanel(from)`(연결 판 — 꺼짐 · 끊김) · `kmConfirmOff()`(끄기 확인 판 — 창 `alert` 금지 · `appConfirm`) · `kmDoStart()` · `kmDoOff()` · `kmErrMsg(code)` · 오류 문구 표 `KM_ERR` · `kmEsc(s)` · `kmPanelHtml(ctx)`(순수 — `ctx = { env, native, pc }`) · 순수 구간 표식 `// ── 카톡 묵상 화면 — 순수 함수 (여기부터) ──` … `(여기까지)` |
| 자리 ① 묵상 창 | `#med-share` 다음 줄(`med-actions` 앞)의 감싸개 `#km-med-slot` 안 — 꺼짐 단추 `#med-km` 「💬 카톡으로 매일 받기」 · 켜짐 작은 글씨 `.km-med-on` 「✓ 카톡으로 받는 중」 · 끊김 단추 `#med-km`(`.km-broken`) 「카톡 연결이 끊겼어요 · 다시 연결」 · 상태 모름이면 아무것도 안 그림 · 그리는 함수 `kmMedHtml()`(app.js) |
| 자리 ② 설정 | 저녁 알림 칸 다음 · `isNativeApp` 갈래 앞 `<div class="setting-block" id="km-setting">` — 「💬 카톡으로 묵상 받기」 + 상태 + `#km-set-on`(켜기) / `#km-set-off`(끄기) + 한 줄 「새벽 5시 무렵 · 나와의 채팅 · 알림 소리 없음」 · 그리는 함수 `kmSettingHtml()`(app.js) · A안 「알림」 묶음에 저절로 든다 |
| 자리 ③ 첫 화면 띠 | `#store-nudge` 다음 · `.todo-go` 앞 `<div id="km-nudge" hidden></div>` · 채우기 `renderKmNudge()`(renderSummary 끝 `renderStoreNudge();` 옆) · 상태가 **확실히 `"off"`** 이고 `kmVisible()` 이고 접기 안 했을 때만 · 「💬 오늘의 묵상을 카톡으로 받아 보세요」 `#km-nudge-go`(받기) · `#km-nudge-x`(✕ 30일) · 접기 키 `KM_NUDGE_KEY = "km-nudge-snooze"`(기기 키 · 값 = 끝나는 시각 ms) · 자리는 1월 1일 격자 첫 화면(`HOME_GRID_FROM`)에서 T20 이 보고 확정 |
| 딥링크 값 | 카드 링크(카드 누름 · 「묵상 펴 보기」 단추) `?w=kmed` — 확인 메시지 단추는 「앱 열기」 `{KM_SITE}/` 라 이 길이 아니다 → `getWidgetTarget()` 허용 값에 `"kmed"` · routeAfterLoad 의 widgetTo 갈래에서 `meditation` 과 같은 몸(`_skipAutoDaily`) · `maybeShowWeeklyMeditation(true, true, "kakao")` |
| 열람 기록 | `logFeature("meditation-kakao", …)`(묵상 창 `source === "kakao"` 갈래) · 서버 `FEATURES` 에 `"meditation-kakao"`(`"meditation-widget"` 다음 줄) · `supabase/feature_log.sql` 머리 표 · `tests/feature-log-smoke.sh` 목록 · `USAGE_FEATURES` 에는 넣지 않는다 |
| API 메서드(js/api.js) | `api.kmStatus(user_id)` · `api.kmStart(user_id, env)`(device 는 supaCall 이 저절로 싣는다) · `api.kmOff(user_id)` · `kmFinish` 는 api.js 에 두지 않는다(콜백 페이지가 fetch 로 직접) · ⚠️ supaCall 은 `{ok:false,error}` 를 던진다 — 화면은 `catch(e)` 의 `e.message` 가 오류 코드 |
| 앱 env 값 | `pushEnv()`(`js/push.js`)의 아홉 값을 그대로 `kmStart` 에 넘긴다 |
| CSS | `style.css` 의 `.km-*`(`.km-panel` · `.km-med-on` · `.km-broken` · `.km-nudge` · `.km-set-*`) + `.dark` 짝 |

### 콜백 페이지(kakao/)

| 무엇 | 이름 |
|---|---|
| 파일 | `kakao/index.html` + `kakao/kakao.js`(app.js · api.js · 웹폰트를 싣지 않음 · `?v=` 태그 없음 — cert 선례) · `tools/site.py` `SITE_DIRS` 에 `"kakao"` |
| 머리 | `<meta name="referrer" content="no-referrer">` · `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src https://*.supabase.co; base-uri 'none'; form-action 'none'">` · `<script src="../js/config.js"></script>` → `<script src="kakao.js"></script>` · 어두운 모드 한 줄(cert 선례) |
| 흐름 | 주소의 `code` · `state` · `error` 를 읽고 **곧바로** `history.replaceState(null, "", location.pathname)` → `fetch(window.SUPA.URL + "/functions/v1/api", { action: "kmFinish", code, state, error })`(헤더는 supaCall 꼴 · ANON 키) → 결과를 sessionStorage `km-cb-result`(`{code, env}` 만)에 남김 → 큰 글씨 결과 + 돌아가기 단추. code 없이 다시 열리면(새로 고침) 남긴 결과나 돌아가기 단추만 |
| 이름(페이지 안) | `KMCB_RESULT`(결과 코드 → 문구 고정 표 — 스펙 「결과 · 오류 → 화면 문구」 콜백 줄 그대로) · `KMCB_BACK`(env → `{ label, href, note }` 고정 표) · `kmcbBack(env, standalone)` · `kmcbShow(code, env)` · `kmcbMain()` |
| 돌아가기 표 | `ios-app` → 「앱으로 돌아가기」 `gocheokmemorize://home` + 「이 사파리 창은 닫으셔도 돼요」 · `android-app` → standalone 이면 「앱 화면으로」 `/`, 아니면 플레이 앱 intent(app.js `routeKakaoCard` 꼴 그대로) · `kakao` · `inapp` · 그 밖 · env 없음 → 「앱 화면으로」 `/` |

### 데이터(SQL `supabase/kakao_memo.sql`)

| 무엇 | 이름 |
|---|---|
| 표 | `public.kakao_memo_links` — `user_id uuid primary key references users(id) on delete cascade` · `kakao_id bigint not null unique` · `token_enc text not null` · `token_iv text not null` · `key_ver smallint not null default 1` · `connected_at timestamptz not null default now()` · `last_ok_at timestamptz not null default now()` · `claimed_at timestamptz` · `sent_on date` · `broken_at timestamptz` · `broken_reason text`(`token` · `scope` · `not-talk-user` 만) · `updated_at timestamptz not null default now()` |
| SQL 함수 ① | `public.kakao_memo_claim(p_day date, p_limit int, p_all boolean, p_only uuid[]) returns uuid[]` — `broken_at is null` · `sent_on is distinct from p_day` · (`claimed_at is null` 또는 `claimed_at < now() - interval '10 minutes'`) · (`p_all` 또는 `user_id = any(coalesce(p_only, '{}'))`) 인 줄을 `for update skip locked` 로 `p_limit` 개 → `claimed_at = now()` → user_id 배열. **`p_all = false` 에 빈 · null `p_only` = 아무도 없음** |
| SQL 함수 ② | `public.kakao_memo_link(p_user uuid, p_kakao_id bigint, p_enc text, p_iv text, p_ver smallint, p_guardian timestamptz default null) returns text` → `'ok'` · `'linked-elsewhere'`(그 카카오가 다른 계정 줄에 있으면 · unique 충돌도 같은 값 · 아무것도 안 바꿈) — 넣거나 덮어쓰기 규칙은 「스펙과 다른 점」 2 · **T20c(12-24) 여섯째 인자 `p_guardian`**: 새 줄은 그 값 · 있는 줄은 `greatest` 로 `kakao_memo_links.guardian_ok_at` · 옛 다섯 인자 꼴은 drop(아래 T1 본문은 그때 꼴 그대로 둔 기록) |
| SQL 함수 ③ | `public.kakao_memo_cleanup(p_today date) returns int` — `broken_at < now() - interval '7 days'` 인 줄 · `coalesce(sent_on, (connected_at at time zone 'Asia/Seoul')::date) < p_today - 60` 인 줄을 지우고 지운 수 |
| 권한 | 표 · 함수 셋 모두 Global Constraints 그대로(RLS · revoke public/anon/authenticated · service_role · invoker · search_path) |
| 크론의 쓰기 | 모두 **비교 후 바꾸기** `update … where user_id = $1 and token_iv = $읽은값` — insert · upsert 금지 · 0줄이면 그분은 건너뜀(`changed`) · 모듈 도우미 `kmCas(deps, uid, iv, patch)` |
| 합치기 | `supabase/member_merge.sql` 네 자리(쓰기 연결 트리거 배열 · `member_merge_counts` · FK 허용 목록 · user_id 허용 목록) + 본체: 남는 계정에 줄이 있으면 **그 줄을 둔다**(`sent_on` = 둘 중 늦은 날) · 원본 줄은 지운다 / 없으면 원본 줄을 옮기되 `broken_at = now()` · `broken_reason = 'token'` · `claimed_at = null`(토큰 AAD 가 user_id 에 묶여 옮긴 줄은 풀 수 없다 — 회차는 잡지 않고 · 앱은 「다시 연결」 · 7일 뒤 정리) · `to_regclass('public.kakao_memo_links') is not null` 로 감쌈 · 「스펙과 다른 점」 22 |
| 크론 | `supabase/kakao_memo_cron.sql`(운영 전용 · 개발이면 알리기만) — `kakao-memo-5` `'0 20 * * *'`(KST 05:00 · `run:"a"`) · `kakao-memo-5b` `'20 20 * * *'`(KST 05:20 · `run:"b"`) · Vault `edu_remind_service_key` 를 `x-internal-key` 로 · 꼴은 `supabase/duty_remind_cron.sql` · 주소 자리표 `YOUR_API_URL` · 명령에 키 글자 없음 |

### 서버(`supabase/functions/api/kakao-memo.ts` · `index.ts`)

| 무엇 | 이름 |
|---|---|
| 순수 구간 표식 | `// ── 카톡 묵상 — 순수 함수 (여기부터) ──` … `// ── 카톡 묵상 — 순수 함수 (여기까지) ──`(시험이 잘라 `export ` 를 떼고 vm 으로) |
| 상수 | `KM_CONFIG_KEY = "kakaoMemoOpen"` · `KM_BATCH = 20` · `KM_CONCURRENCY = 5` · `KM_FETCH_TIMEOUT_MS = 8000` · `KM_RUN_BUDGET_MS = 100000` · `KM_DESC_MAX = 60`(코드 포인트) · `KM_STATE_TTL_MS = 900000`(15분) · `KM_BREAKER = { first: 10, person: 5 }` · `KM_ENVS`(아홉: `ios-app` · `kakao` · `inapp` · `ios-home` · `ios-browser` · `android-app` · `samsung` · `android` · `pc`) · `KM_SITE = "https://gocheok.onlybible.kr"` · `KM_KAUTH = "https://kauth.kakao.com"` · `KM_KAPI = "https://kapi.kakao.com"` · `KM_BG`(app.js `MED_BG` 사본 — 그림 이름 표) · `KM_BG_OPEN`(app.js `MED_BG_OPEN` 사본) · `KM_IMG = { w, h }`(T6 에서 `img/share/*.webp` 를 재어 정함). SQL 쪽 숫자: 잡기 풀림 10분 · 정리 끊김 7일 · 보내기 없이 60일 |
| 순수 — 문 · env | `kmGate(value, isTester) → boolean` · `kmDoor(value) → "on" \| "test" \| ""` · `kmEnv(v) → KM_ENVS 의 하나(밖이면 "pc")` |
| 순수 — 설정 · 암호 | `kmConf(getEnv) → { rest, secret, redirect, ke } \| null`(넷 중 하나라도 없으면 null = `no-key`) · `ke = { cur, ver, prev }` · `kmB64(bytes)` · `kmUnB64(s)` · `kmB64u(bytes)` · `kmUnB64u(s)` · `kmDeriveKey(rawB64, purpose, ver)`(HKDF-SHA256 · salt 빈 값 · info `km-state-v{ver}` 또는 `km-token-v{ver}` → AES-GCM 256) · `kmSealState({uid, env, iat}, ke) → "{ver}.{iv}.{ct}"`(base64url · AAD `km-state\|{ver}`) · `kmOpenState(s, ke, nowMs) → {uid, env, iat} \| {error: "bad-state"} \| {error: "expired", env}`(15분 · 지났어도 풀렸으면 env 를 실어 콜백이 맞는 돌아가기 단추를 고른다) · `kmSealToken(refresh, uid, ke) → {enc, iv, ver}`(base64 · IV 12바이트 무작위 · AAD `km-token\|{ver}\|{uid}`) · `kmOpenToken(row, uid, ke) → refresh`(풀 수 없으면 던짐 = **시스템 오류** · `row.key_ver !== ke.ver` 면 `ke.prev`) |
| 순수 — 카카오 글 | `kmAuthUrl(conf, state) → string`(**늘** `scope=talk_message` · `response_type=code` · `client_id` · `redirect_uri` · `state`) · `kmRevokeForm() → "scopes=" + encodeURIComponent('["talk_message"]')` · `kmYmdDay(ymd) → int` · `kmDayBg(day) → 그림 이름` · `kmDesc(text) → 60자 + 「…」` · `kmFeedTemplate(med, bg) → template_object`(제목 `🌿 오늘의 묵상 · {heading}` · 비면 `🌿 오늘의 묵상` · 설명 = question 또는 message · 그림 `{KM_SITE}/img/share/{bg}.webp` + `KM_IMG` · 단추 「묵상 펴 보기」 · 카드 · 단추 `web_url` · `mobile_web_url` 모두 `{KM_SITE}/?w=kmed` · 이름 · 소속 없음) · `kmWelcomeTemplate() → text template`(스펙 「카드」 끝 확인 메시지 글 그대로 · 200자 안 · 단추 「앱 열기」 `{KM_SITE}/`) |
| 순수 — 결과 나누기 | 입력 `r = { status, body, err }`(`err` = `"timeout"` · `"network"` · null) → `{ kind, reason, code }` · `kind` = `ok` · `person`(reason `token` · `scope` · `not-talk-user`) · `system` · `temp` · `unknown` · `other` · `kmClassifyRefresh(r)`(스펙 표의 토큰 갱신 줄) · `kmClassifySend(r)`(보내기 줄 — `timeout` = 요청 뒤 시간 초과 = `unknown` · `network` = 보내기 전 망 오류 = `temp`) |
| 순수 — 차단기 · 기록 | `kmBreaker(kinds) → boolean`(처음 `min(10, 처리 수)` 명 가운데 `person` 5명 이상) · `kmRunNote(c) → string`(아래 push_log 꼴 · 300자 안) · `kmNoteGet(note, key) → string \| ""` |
| 순수 — 감시 | `kmMonitorProblems(v) → string[]` — `v = { gate, readError, links, rows }`(`rows` = 오늘 KST 의 `kakao-daily` 줄들 `{sent, failed, total, note, sent_at}` 시각 오름차순) · 닫힘이면 `[]` · `readError` 면 경보 하나 · `links > 0` 일 때만: 줄 없음 · `system:` 있음 · not-ready 아닌 줄들 sent 합 0 이고 total 합 > 0 · 마지막 줄 `remaining > 0` · `broken` 합 ≥ `max(3, total 합의 30%)` |
| 처리 — 액션 | `KM_ACTION_NAMES = ["kmStatus", "kmStart", "kmFinish", "kmOff"]` · `KM_HANDLERS`(같은 열) · `kmAction(name, b, deps)` · 액션별 앞단 표 `KM_FRONT` · 문 읽기 `kmOpenFor(deps, uid)`(읽기 실패 · 명단 실패는 닫힘) · 내부 도우미 `kmRefresh(deps, conf, refresh)` · `kmSend(deps, access, tpl)` · `kmRevoke(deps, access)` · `kmCas(deps, uid, iv, patch)` · 카카오 fetch 마다 `AbortSignal.timeout(KM_FETCH_TIMEOUT_MS)` |
| 처리 — 내부 | `kmDaily(b, deps)`(정리 → 문 → 시크릿 → 글 → 그림 → 잡기 · 보내기 → push_log 한 줄) · `kmPurge(b, deps)`(`{user_id}` 또는 `{all:true}` · 줄마다 갱신 → 철회 → 삭제 · all 은 20명씩 · `KM_RUN_BUDGET_MS`) — 둘 다 export |
| KM_DEPS(index.ts · `PT_DEPS` 아래 한 줄) | `const KM_DEPS = { db, storeUid, needsGuardian, lifeError, ministryTesterIds, getTodayMeditation, fetch: (u, o) => fetch(u, o), env: (k) => Deno.env.get(k) ?? "", now: () => Date.now(), kstDay };` |
| index.ts 이음 | `import { kmAction, kmDaily, kmPurge, kmMonitorProblems, KM_CONFIG_KEY } from "./kakao-memo.ts";` · case 넷(한 줄에 하나) → `return json(await kmAction(body.action, body, KM_DEPS));` · `case "internalKakaoMemoDaily": return json(await internalKakaoMemoDaily(req, body));` · `case "internalKakaoMemoPurge": return json(await internalKakaoMemoPurge(req, body));` · 감싸개 둘의 첫 줄 = `internalEduRemind` 꼴 `sameSecret(x-internal-key, SUPABASE_SERVICE_ROLE_KEY)` → 아니면 `{ ok:false, error:"unauthorized" }` · `PUBLIC_CONFIG_KEYS` 한 줄 끝에 `"kakaoMemoOpen"` · `FEATURES` 에 `"meditation-kakao"` · `monitor` 안 「감시의 감시」 블록 뒤에 카톡 점검(`.eq("mode", "kakao-daily")` · `kmMonitorProblems(` → `problems.push`) |
| 시험 vm 맥락 | `vm.createContext({ crypto: globalThis.crypto, TextEncoder, TextDecoder, atob, btoa, AbortSignal, URLSearchParams })` — 빈 맥락에는 없다 |

### 액션 · 응답 · 오류

| 액션 | 받는 칸 | 앞단 | 돌려주는 것 |
|---|---|---|---|
| `kmStatus` | `user_id` | 꼴 · 사람(문 ✗) | `{ ok:true, link:"on" \| "off" \| "broken" }` 만 · 표 읽기 오류면 `"off"` |
| `kmStart` | `user_id` · `env` · `device` | 꼴 · 사람 · 문 · 보호자 확인 안 한 어린 부서만 막음(`kmGuardianBlocked`) · 확인 번호(`lifeError`) · 시크릿 | `{ ok:true, url }` |
| `kmFinish` | `code` · `state` · `error` | 시크릿(`no-key` · 맨 앞) → state → 문 · 사람 · 보호자 확인 안 한 어린 부서(`kmGuardianBlocked`) → 되쓰기(확인 번호 ✗) | `{ ok:true, env, welcome:true \| false }` · 오류는 `{ ok:false, error, env? }`(state 가 풀렸으면 env) |
| `kmOff` | `user_id` | 꼴 · 사람(문 ✗ · 확인 번호 ✗) | `{ ok:true }`(철회 결과는 돌려주지 않는다) |
| `internalKakaoMemoDaily` | `run`(`"a"` · `"b"`) + 헤더 `x-internal-key` | 감싸개가 키 | `{ ok, run, state, total, sent, failed, note }` |
| `internalKakaoMemoPurge` | `user_id` 또는 `all:true` + 헤더 `x-internal-key` | 감싸개가 키 | `{ ok:true, removed, revoked, remaining }` |

**오류 코드 전체(열여덟):** `no-user` · `closed` · `guardian` · `pin-needed` · `pin-locked` · `no-key` · `denied` · `bad-state` · `expired` · `exchange` · `no-consent` · `linked-elsewhere` · `send-denied` · `not-talk-user` · `db` · `bad-op` · `bad-target` · `unauthorized`. 화면 문구는 스펙 「결과 · 오류 → 화면 문구」 표 그대로(`db` · `bad-op` 는 「잠시 뒤 다시 해 주세요」 줄).

**회차가 끝나는 상태(`state`):** `ran` · `closed` · `no-testers` · `tester-read-fail` · `no-key` · `not-ready` · `system` · `breaker` — 어느 경우든 push_log 한 줄.

### push_log · 감시 · 시크릿

| 무엇 | 이름 |
|---|---|
| push_log 한 줄 | `mode: "kakao-daily"`(⚠️ `"daily"` 금지) · `title`(묵상 제목 · 없으면 빈 글) · `total`(잡은 수) · `sent`(`result_code 0` 만) · `failed`(사람 끊김 + 그 밖 + save-fail) · `ok`(시스템 오류 · 차단기 없음) · `note` · 기록 실패는 회차를 멈추지 않는다(`try{…}catch(_){}`) |
| note 꼴 | `run:a · state:ran · cleaned:0 · broken:0 · temp:0 · unknown:0 · other:0 · guardian:0 · changed:0 · savefail:0 · remaining:0`(+ 있을 때만 `system:{코드}` · `breaker:1` · `othercode:{코드}={건수}`) — 키는 이 열 그대로 · `kmRunNote` 가 만들고 `kmNoteGet` 이 읽는다 |
| monitor | 매일 07:12 · `monitor` 가 문 → 보낼 수 있는 연결 수(토큰 있음 · `broken_at is null` · test 면 명단 안) → 오늘 `kakao-daily` 줄들 → `kmMonitorProblems` · 반환 객체에 `kakaoMemo` 요약 칸(건수만) |
| 시크릿(api 개발 · 운영) | `KAKAO_MEMO_REST_KEY` · `KAKAO_MEMO_CLIENT_SECRET` · `KAKAO_MEMO_REDIRECT`(개발 `http://localhost:8765/kakao/` · 운영 `https://gocheok.onlybible.kr/kakao/`) · `KAKAO_MEMO_ENC_KEY`(32바이트 무작위 base64 · 개발 · 운영 다른 값) · `KAKAO_MEMO_KEY_VER`(지금 `1`) · 선택 `KAKAO_MEMO_ENC_KEY_PREV` |
| `.env` 이름(이 PC 저장소 · 커밋 안 됨) | 👤 친구: `KAKAO_MEMO_REST_KEY_PROD` · `KAKAO_MEMO_CLIENT_SECRET_PROD`(앱 1639122 의 REST 키 「카톡 묵상」) · `KAKAO_MEMO_REST_KEY_DEV` · `KAKAO_MEMO_CLIENT_SECRET_DEV`(같은 앱의 두 번째 REST 키 「카톡 묵상 개발」) / Claude 가 만듦: `KAKAO_MEMO_ENC_KEY_PROD` · `KAKAO_MEMO_ENC_KEY_DEV` |

### 시험 · 문서

| 무엇 | 이름 |
|---|---|
| 시험 파일 | `tests/kakao-memo-sql.test.cjs`(T1~T3) · `tests/kakao-memo-pure.test.cjs`(T4~T7 · T9) · `tests/kakao-memo-bg.test.cjs`(T8) · `tests/kakao-memo-api.test.cjs`(T10 · T11 · T13) · `tests/kakao-memo-daily.test.cjs`(T12) · `tests/monitor-guard.test.cjs`(고침 · T14) · `tests/kakao-memo-smoke.sh`(T15) · `tests/kakao-memo-callback.test.cjs`(T16) · `tests/kakao-memo-front.test.cjs`(T17~T19) · `tests/lazy-load.test.cjs`(고침 · T18) · `tests/kakao-memo-privacy.test.cjs`(T23) · 개발 SQL `supabase/tests/kakao_memo_rules.dev.sql`(T1) · `supabase/tests/member_merge_kakao.dev.sql`(T2) |
| 화면 점검 | `tools/screen-sweep.py` 로더 `_KM_LOAD`(`api.kmStatus` 를 지어낸 on · off · broken 으로 바꿔 끼움) + 단계 `60-km-settings` · `61-km-med` · `62-km-nudge` · `63-km-panel` · `64-km-off` · `62b-km-nudge-list` + 콜백 조건 `P4-kakao-cb` · `P5-kakao-cb-reload`(T20 · `--port 8766` · 60~64 번호는 기도노트 단계와 겹치지만 이름이 달라 괜찮다) |
| 노트 | `docs/notes/kakao-memo.md`(새) + `docs/notes/README.md` 색인 한 줄(묵상 줄 근처) + CLAUDE.md 「⚠️ 가 걸린 자리」 한 줄 · `docs/notes/backend-api.md`(액션 · 시크릿 · 기계 호출자 표) · `docs/backlog.md` 6장 |

### 구역에서 더한 이름 · 정한 것 (구역 검증 뒤 · 위 표와 함께 기준)

| 어디 | 이름 · 정한 것 |
|---|---|
| 서버 순수(export 없음) | `kmKeyOk` · `kmRawFor` · `kmFlat` · `kmRes` · `kmSafeCode` · `KM_SEND_TEMP` |
| 서버 처리(export 없음) | `kmFront` · `kmFetch`(본문을 읽다 시간이 다해도 `err:"timeout"`) · `kmAccessForRevoke` · `KM_LINKS` · `KM_FORM` |
| 회차 `ok` | note 에 `system:` · `breaker:` 가 **없을 때만** `true` · `no-key` · `tester-read-fail` 은 `system:` 없이 `ok:false` · 차단기는 `breaker:1` 만 · 한 분 처리 중 던지면 `system:throw` 로 끝내고 push_log 한 줄은 남긴다 · 보낸 뒤 `sent_on` 을 한 번 더 써도 못 적으면 `system:sent-write` 로 멈춘다(05:20 회차가 같은 날 두 번 보내지 않게) |
| `kmMonitorProblems` 더한 규칙 | 차단기(`breaker:1`) · `state` 가 `no-key` · `tester-read-fail` 인 줄도 경보 · `gate` 는 문이 `on` · `test` 일 때 |
| `kmFinish` 차례 | 시크릿(`no-key`)을 **맨 앞**에서 본다 — 개발에 키가 없는 동안(T21 전) 콜백 화면은 「준비 중이에요…」 |
| store-review | T4 가 `kauth` · `kapi` 를 `OUTBOUND_NO_MEMBER_DATA`(아직 부르지 않음)에 넣고, **T23** 이 `OUTBOUND_IN_POLICY` 로 옮기며 방침 2항 표에 카카오 줄을 더한다 · T23 Files 에 `tests/store-review.test.cjs` |
| 그림 크기 | `KM_IMG = { w: 1080, h: 1350 }`(45장 모두 잼) · 카톡에서 잘리는지는 관문 ④ |
| app.js 더한 이름 | `kmSettingHtml(failed)`(열 때 물었는데 끝내 모름) · `#km-set-body` · `.km-med-btn` · `KM_NUDGE_KEY` 는 **T17** 에서 정의 · `refreshKakaoMemoOpen()` · `refreshKmState()` 는 Promise 를 돌려준다 |
| js/kakao-memo.js 더한 이름(T18) | 맨 위 이름 `KM_AUTH_PREFIX`(서버가 준 주소가 이것으로 시작할 때만 넘어감) · `kmBusy`(두 번 눌림 막기) · `kmEnvNow()` — ⚠️ **app.js 에 두지 않는다**(두 파일에 같은 맨 위 이름이 있으면 `tests/lazy-load.test.cjs` 이름 겹침 시험이 떨어지고, 지연 파일을 받는 순간 SyntaxError) · CSS 클래스 `.km-panel-tip`(`kmPanelHtml` 이 쓰고 스타일은 T19 `style.css`) |
| 콜백 페이지 | 순수 구간은 `var` · `KMCB_RESULT` 키에 `wait` · `welcome` · `ok` · `retry` 더함 · `KMCB_BACK` 키에 `android-tab` · `web` · preflight 등록은 daily 줄(T12) 다음 |
| screen-sweep | 로더 상수 `_KM_MED`(지어낸 묵상 창) · `_KM_HOME`(첫 화면 격자 · 한 줄) 더함 — `_KM_LOAD` 와 함께 셋(T20 Step 1) |
| 개발 시험 설교 | id `km-dev-sermon` |
| 운영 시크릿 | 다섯(`KAKAO_MEMO_REST_KEY` · `_CLIENT_SECRET` · `_REDIRECT` · `_ENC_KEY` · `_KEY_VER`) · `_ENC_KEY_PREV` 는 선택 |
| 설명서 | T26 은 `guide/` 가 아니라 app.js `MANUAL` 에 `km-manual` |
| 끄기 · 패널 문구 | T18 `js/kakao-memo.js` 의 끈 뒤 첫 문장(「껐어요. 이제 보내지 않아요(이미 보낸 메시지는 카톡에 남아요).」)과 패널의 동의 안내 줄(「카카오 화면이 나오면 동의해 주세요(전에 동의하신 분은 바로 돌아와요).」)은 **T22 Step 15 · 16 의 덧붙임 시험과 Edit 앵커가 글자 그대로** 읽는다 — 한쪽만 고치지 않는다. T18 front 시험은 끈 뒤 첫 문장을 `startsWith`, 패널 줄을 `includes` 로 읽어 T22 ㉠(끈 뒤 한 문장) · ㉡(앱 이름 한 줄)이 **뒤에 덧붙기만** 하면 그대로 통과한다. T23 대조 시험(`tests/kakao-memo-privacy.test.cjs`)은 방침 세 자리(`privacy/index.html` · `renderPrivacyInfo` · `renderHelp` 🔒)만 보고 `js/kakao-memo.js` 는 읽지 않는다 |

## 파일 구조

| 파일 | 하는 일 | Task |
|---|---|---|
| `supabase/kakao_memo.sql` (새) | 표 하나 · RLS · revoke · 함수 셋(claim · link · cleanup) | T1 |
| `supabase/tests/kakao_memo_rules.dev.sql` (새) | 개발 규칙 시험(BEGIN…ROLLBACK · 운영이면 멈춤) | T1 |
| `docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md` (고침) | 「스펙과 다른 점」 반영 | T1 |
| `supabase/member_merge.sql` (고침) | 합치기 네 자리 + 본체 | T2 |
| `supabase/tests/member_merge_kakao.dev.sql` (새) | 합치기 개발 시험 | T2 |
| `supabase/kakao_memo_cron.sql` (새 · 운영 전용) | 크론 둘 | T3(운영 적용 T24) |
| `supabase/duty_remind_cron.sql` · `supabase/edu_remind_cron.sql` · `supabase/monitor_watch_cron.sql` · `supabase/push_report_cron.sql` · `docs/notes/security-check.md` (주석 · 문서만) | Vault 키를 읽는 작업 수 「아홉」→「열하나」 | T3 |
| `tests/kakao-memo-sql.test.cjs` (새) | SQL · 크론 SQL 글자 시험 | T1~T3 |
| `supabase/functions/api/kakao-memo.ts` (새) | 순수 구간(T4~T9) + 처리 구간(T10~T12) | T4~T12 |
| `tests/kakao-memo-pure.test.cjs` (새) | 파일 꼴 · 문 · env · 암호 · 카드 · 결과 나누기 · 차단기 · 감시 판정 | T4~T7 · T9 |
| `tests/kakao-memo-bg.test.cjs` (새) | `kmDayBg` ↔ app.js `medDayLook` 800일 · 그림 크기 | T8 |
| `tests/kakao-memo-api.test.cjs` (새) | 가짜 db · fetch — 네 액션 · `kmPurge` · index.ts 이음 글자 | T10 · T11 · T13 |
| `tests/kakao-memo-daily.test.cjs` (새) | 가짜 db · fetch — `kmDaily`(정리 · 문 · 잡기 · 나누기 · 차단기 · 시간 한도 · push_log) | T12 |
| `supabase/functions/api/index.ts` (고침) | import · case 여섯 · 감싸개 둘 · `KM_DEPS` · `PUBLIC_CONFIG_KEYS` · `FEATURES` · monitor 점검 | T13 · T14 |
| `supabase/feature_log.sql` (머리 주석) · `tests/feature-log-smoke.sh` (고침) | `meditation-kakao` | T13 |
| `tests/monitor-guard.test.cjs` (고침) | monitor 배선 글자 | T14 |
| `tests/kakao-memo-smoke.sh` (새) | 개발 · 운영 읽기 스모크(키 없이 · 한글 없이) | T15 |
| `kakao/index.html` · `kakao/kakao.js` (새) | 고정 콜백 페이지 | T16 |
| `tools/site.py` (고침) | `SITE_DIRS` 에 `kakao` | T16 |
| `tests/kakao-memo-callback.test.cjs` (새) | 고정 표 · textContent · CSP · referrer · replaceState · vm.Script | T16 |
| `app.js` (고침) | 문 · 상태 캐시 · `kmed` · `logFeature` · `clearPersonalData` · `visibilitychange` · `LAZY_JS` · 자리 셋 · 개인정보 둘 · `MANUAL` 「매일 묵상」 장 `get steps()`(`km-manual`) | T17 · T19 · T23 · T26 |
| `js/api.js` (고침) | 메서드 셋 | T17 |
| `js/kakao-memo.js` (새) | 연결 판 · 끄기 확인 판 · 오류 문구(관문이 갈릴 때만 T22 가 끈 뒤 한 문장 · 앱 이름 한 줄을 덧붙임) | T18 · T22(갈림 때만) |
| `style.css` (고침) | `.km-*` + `.dark` 짝 | T19 |
| `tests/kakao-memo-front.test.cjs` (새) | app.js 배선 · 판 · 금지 낱말(끝에 블록 덧붙임 — T22 갈림 때 · T26 설명서 줄) | T17~T19 · T22(갈림 때만) · T26 |
| `tests/lazy-load.test.cjs` (고침) | 지연 항목 · 이름 겹침 | T18 |
| `tests/store-review.test.cjs` (고침) | 카카오 두 주소 — T4 「아직 부르지 않음」(`OUTBOUND_NO_MEMBER_DATA`) → T23 「방침 2항 줄」(`OUTBOUND_IN_POLICY`) | T4 · T23 |
| `tools/screen-sweep.py` (고침) | 화면 점검 여덟 단계(로더 셋 `_KM_LOAD` · `_KM_MED` · `_KM_HOME`) | T20 |
| `tools/preflight.py` (고침) | `PURE_TESTS` 등록(시험 파일을 만든 Task 마다) | T1 · T4 · T8 · T10 · T12 · T16 · T17 · T23 |
| `privacy/index.html` · `app.js`(`renderPrivacyInfo` · `renderHelp`) | 개인정보 안내 세 자리 | T23 |
| `tests/kakao-memo-privacy.test.cjs` (새) | 세 자리 대조 | T23 |
| `자료/store/README.md` (고침 · 사이트로 안 나감) | 스토어 판단 한 줄 · 담당자 확인 목록 한 줄 | T23 |
| `docs/notes/kakao-memo.md` (새) · `docs/notes/README.md` · `CLAUDE.md` · `docs/notes/backend-api.md` · `docs/backlog.md` | 문서(노트 · backlog 상태는 T25 · T26 이 이어 적음) | T24 · T25 · T26 |
| `C:/Projects/church-admin/js/menus/memorize/status-format.js` · `C:/Projects/church-admin/tests/mem-status-format.test.mjs` (다른 저장소) | ~~`kakao-daily` 한글 이름 한 줄 + 그 시험~~ — 하지 않는다(`pushHistory` 가 `kakao-daily` 를 뺀다 · 최종 검토 고침 C) | T26 Step 8 |
| `.env` (이 PC · 커밋 안 됨) | 카카오 키 · 시크릿(👤 친구) · 암호화 키(Claude · 값 안 찍음) | T15 · T21 · T24 |
| 카카오 콘솔 (👤 친구) | 앱 1639122 카카오 로그인 · 동의항목 · REST 키 둘(운영 「카톡 묵상」 · 개발 「카톡 묵상 개발」) · 리다이렉트 — 12-24 끝 | T21 |

## 구역과 Task 차례

| 구역 | 성격 | Task |
|---|---|---|
| A 규칙 · 데이터 | 작업 폴더 · SQL(개발 DB) · 합치기 · 크론 SQL 파일 | T0 작업 폴더 · T1 표와 함수 셋 · T2 합치기 · T3 크론 SQL 파일과 「열하나」 |
| B 서버 순수 부품 | `kakao-memo.ts` 순수 구간 · node:vm 시험(DB · 카카오 없음) | T4 뼈대 · 문 · env · T5 암호(state · 토큰) · T6 카카오 글(인가 주소 · 철회 본문 · 카드 · 확인 메시지) · T7 결과 나누기 · 차단기 · note · T8 `kmDayBg` · T9 `kmMonitorProblems` |
| C 서버 처리와 이음 | 가짜 db · fetch 시험 → index.ts 이음 → 개발 배포 · 스모크 | T10 앞단 · kmStatus · kmStart · kmOff · kmPurge · T11 kmFinish · T12 kmDaily · T13 index.ts 이음 · T14 monitor · T15 개발 배포 · 스모크 |
| D 화면 | 콜백 페이지 · app.js · 지연 파일 · CSS · 화면 점검(localhost = 개발 DB) | T16 콜백 페이지 · T17 app.js 문 · 상태 · kmed · T18 `js/kakao-memo.js` 판 · T19 자리 셋 · CSS · T20 화면 점검 |
| E 친구 · 실기기 · 운영 | 👤 친구 0단계 · 개발 관문 ①~④ · 개인정보 세 자리 · 운영 반영(문 닫힘) · 🧪 열기 · 모두에게 | T21 0단계 · 개발 시크릿 · T22 개발 관문 · T23 개인정보 세 자리 · T24 운영 반영 · 문서 · T25 🧪 열기 · 첫 관문 · 실기기 · T26 모두에게 |

Task 머리 꼴(선례 그대로): `## Task N: 제목` → `**왜:**`(있으면) → `**Files:**`(Create · Modify) → `**Interfaces:**`(`- Consumes:` · `- Produces:`) → `- [ ] **Step k: …**` 체크 칸(실패하는 시험 → 구현 → 통과 확인 → `git diff --cached` → 커밋). 친구 손이 필요한 단계는 제목 앞에 **👤 친구** 를 붙이고, Claude 는 그 단계에서 체크리스트만 건네고 결과를 「같다 · 다르다 · 있다 · 없다」로 받는다.

---

## Task 0: 작업 폴더(worktree) 준비 · 이름 겹침 점검 · 친구에게 0단계 체크리스트 먼저 건네기

**왜:** `index.ts` · `app.js` · `member_merge.sql` 은 다른 세션도 고치고, 함수 배포(`tools/deploy-fn.py`)는 **작업 트리를 올린다**(CLAUDE.md 「여러 세션」). 반쯤 된 카톡 코드가 남의 배포에 실리지 않게 별도 폴더에서 한다(메모리 `agent-worktree-manual` — 에이전트 `isolation` 은 쓰지 않고 손으로 `git worktree add`). 카카오 콘솔 일(0단계 · 👤 친구)은 코드와 나란히 진행되게 **맨 처음에** 건넨다 — 실제 카카오를 부르는 시험(T21 · T22)만 그 일이 끝나야 한다.

**Files:** 없음(폴더만 · 커밋 없음 — 계획서가 origin 에 없을 때만 문서 한 개 커밋).
- 만드는 것: `C:/Projects/v2-wt/kakao-memo`(가지 `feat/kakao-memo` ← `origin/main`) · `$SP/supa-dev` · `$SP/supa-prod`(link 폴더 · 저장소 밖)

**Interfaces:**
- Consumes: `origin/main`(`0275b22a` 이후) · 스펙 `docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md` · 이 계획서 머리(이름표) · 메모리 `agent-worktree-manual` · `supabase-sql-needs-user`.
- Produces: worktree `C:/Projects/v2-wt/kakao-memo`(이후 **모든 명령은 이 폴더에서**) · 개발 link `$SP/supa-dev`(users 스물 남짓) · 운영 link `$SP/supa-prod`(users 사백 넘음 — T24 까지 읽기만) · 「`km` · `KM_` · `renderKm` · `kmcb` · `KMCB_` 전역 이름 · `kakao/` 폴더 · `kakaoMemoOpen` · `case "km…"` · `kakao_memo` 가 아직 없다」는 확인 · 친구 손에 T21 0단계 체크리스트.

- [ ] **Step 1: 시작 점검(main 작업 트리 — 읽기만)**

```bash
cd /c/Projects/bible-memorize-church-app-v2
git fetch origin
git status -sb | head -3
git log origin/main..main --oneline
git worktree list | grep -n "kakao-memo" || echo "kakao-memo worktree 없음(좋다)"
```
기대: `origin/main..main` 이 비었거나 계획서 문서 커밋뿐 · `kakao-memo worktree 없음(좋다)`. ⚠️ main 작업 트리에 남의 스테이지 변경(`자료/2026감사패/…` · `supabase/ministry_*` · `tools/ministry-sheet-sql.py` · `bible-note/…` 등)이 있다 — **건드리지 않는다**(`git add -A` · `git reset` · `git stash` 금지). `origin/main..main` 에 남의 커밋이 있으면 푸시하지 말고 친구에게 알린다.

- [ ] **Step 2: 계획서 · 스펙이 origin 에 있는지 — 없으면 문서 한 개만 커밋 · 푸시(사이트에 안 나간다)**

```bash
cd /c/Projects/bible-memorize-church-app-v2
for F in docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md docs/superpowers/plans/2026-12-24-kakao-memo-daily-meditation.md; do
  git cat-file -e "origin/main:$F" 2>/dev/null && echo "origin 에 있음: $F" || echo "origin 에 없음: $F"
done
```
기대: 스펙은 `origin 에 있음`(`0275b22a`). 계획서가 `origin 에 없음` 이면 — **그 한 경로만** 올린다. 남의 스테이지 변경이 index 에 있으므로 `git commit` 에 **경로를 붙여**(`--only`) 내 문서만 커밋한다:

```bash
cd /c/Projects/bible-memorize-church-app-v2
git add -- docs/superpowers/plans/2026-12-24-kakao-memo-daily-meditation.md
git commit --only -m "docs(plan): 카톡으로 묵상 받기 구현 계획서 — 구역 A~E · 이름표 · 스펙과 다른 점

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" -- docs/superpowers/plans/2026-12-24-kakao-memo-daily-meditation.md
git show --stat HEAD | tail -4
git status -sb | head -3
python tools/preflight.py 2>&1 | tail -3
git push origin main
```
기대: `git show --stat` 에 파일 **하나**(`… | NNNN +`) · 남의 스테이지 변경은 그대로 스테이지에 남아 있다(`git status` 첫 줄이 `## main...origin/main [ahead 1]`) · preflight `모두 통과 — 배포해도 된다.` · 푸시 성공(pre-push 의 preflight 가 한 번 더 돈다). preflight 가 **내 문서가 아닌 파일** 때문에 막히면 고치지 말고 그 줄을 친구에게 알리고 기다린다(이 경우 푸시는 하지 않고, 계획서는 **Step 3 끝 블록**으로 worktree 가지에 넣어 T24 와 함께 올린다).

- [ ] **Step 3: worktree 만들기(손으로 · isolation 금지)**

```bash
cd /c/Projects/bible-memorize-church-app-v2
git fetch origin
git worktree add C:/Projects/v2-wt/kakao-memo -b feat/kakao-memo origin/main
cd C:/Projects/v2-wt/kakao-memo && git status -sb | head -2 && git log -1 --oneline
```
기대: `## feat/kakao-memo...origin/main` · 마지막 커밋이 `origin/main` 의 머리와 같다. **이후 모든 명령은 `cd C:/Projects/v2-wt/kakao-memo` 에서** 한다(셸 변수 · `cd` 는 명령 사이에 남지 않으니 블록마다 첫 줄에 적는다).

(**Step 2 에서 계획서를 origin 에 못 올렸을 때만**) 계획서를 이 가지에 넣는다 — T1 SQL 머리 주석과 스펙 끝 절이 이 경로를 가리키므로 가지에 있어야 한다:

```bash
mkdir -p C:/Projects/v2-wt/kakao-memo/docs/superpowers/plans
cp /c/Projects/bible-memorize-church-app-v2/docs/superpowers/plans/2026-12-24-kakao-memo-daily-meditation.md C:/Projects/v2-wt/kakao-memo/docs/superpowers/plans/
cd C:/Projects/v2-wt/kakao-memo && git add -- docs/superpowers/plans/2026-12-24-kakao-memo-daily-meditation.md && git diff --cached --stat
```
기대: 파일 **하나**(`docs/superpowers/plans/2026-12-24-kakao-memo-daily-meditation.md`). 커밋은 이 결과를 본 **다음 응답에서**(도구 함정 ③):

```bash
cd C:/Projects/v2-wt/kakao-memo
git commit -m "docs(plan): 카톡으로 묵상 받기 구현 계획서 — 구역 A~E · 이름표 · 스펙과 다른 점

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD | tail -3
```
기대: `1 file changed`. 이 커밋은 T24 에서 가지와 함께 main 에 들어간다. Step 2 에서 main 에 만든 로컬 커밋(푸시 못 한 것)은 되돌리지 않는다(남의 스테이지 변경이 있어 `git reset` 금지 · 같은 내용이라 나중에 합칠 때 충돌이 없다) — 친구에게 「main 에 아직 안 올라간 문서 커밋 하나가 있다」고 알린다.

- [ ] **Step 4: 이름 겹침 점검 — 새 이름이 아직 어디에도 없다**

```bash
cd C:/Projects/v2-wt/kakao-memo
grep -nE "^(const|let|var|function|async function) (km|KM_|renderKm|kmcb|KMCB_)" app.js js/*.js || echo "전역 이름 없음(좋다)"
grep -nE "kakaoMemoOpen|refreshKakaoMemoOpen|kakao-memo|kakao_memo|internalKakaoMemo|case \"km" app.js js/*.js supabase/functions/api/*.ts supabase/*.sql tools/*.py tests/* 2>/dev/null || echo "카톡 묵상 글자 없음(좋다)"
ls -d kakao 2>/dev/null || echo "kakao/ 폴더 없음(좋다)"
grep -n '"kakao"' tools/site.py || echo "SITE_DIRS 에 kakao 없음(좋다 — T16 이 더한다)"
```
기대: 넷 다 `…(좋다)`. 하나라도 나오면 이름표의 이름을 바꾸지 말고 그 자리(누가 · 언제 만들었는지 `git log -S`)를 확인해 친구에게 묻는다(다른 세션이 같은 기능을 시작했을 수 있다).

- [ ] **Step 5: link 폴더 둘(저장소 밖) — users 수로 개발 · 운영을 가린다**

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
for D in supa-dev supa-prod; do
  [ -f "$SP/$D/supabase/config.toml" ] || { mkdir -p "$SP/$D/supabase" && printf '[api]\nenabled = true\n' > "$SP/$D/supabase/config.toml"; }
done
[ -f "$SP/supa-dev/supabase/.temp/project-ref" ]  || supabase link --workdir "$SP/supa-dev"  --project-ref ktpwthwqzgcqcrmsafdo --yes
[ -f "$SP/supa-prod/supabase/.temp/project-ref" ] || supabase link --workdir "$SP/supa-prod" --project-ref xnomlgydifiqiybervtf --yes
```
```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-dev" --linked "select count(*) as users from users"
supabase db query --workdir "$SP/supa-prod" --linked "select count(*) as users from users"
```
기대: link 는 오류 없이 끝난다(`--yes` — DB 암호를 묻지 않고 넘긴다 · 이미 link 된 폴더는 건너뛴다) · 개발 **스물 남짓** · 운영 **사백이 넘는다**. 거꾸로면 link 가 뒤바뀐 것이다 — 두 폴더를 지우고 다시 만든다. ⚠️ `supabase init` 은 쓰지 않는다(묻는 말이 나와 멈출 수 있다 — 메모리 `supabase-sql-needs-user` 의 꼴 그대로 `config.toml` 두 줄만) · 저장소의 `supabase/.temp` 를 복사하지 않는다 · 저장소 뿌리에서 `supabase link` 를 하지 않는다. `--workdir` 는 `db query` **뒤에** 둔다(저장소 `.claude/settings.json` 허용 규칙 `Bash(supabase db query:*)` 가 명령 앞머리로 맞춘다 · CLI 는 어느 자리든 된다 — 스킬 `sql-migrate` 의 `supabase --workdir … db query` 꼴은 권한을 다시 묻는다) · `db query` 를 `mkdir … &&` 와 한 줄로 묶지 않는다(그래서 블록을 둘로 나눴다). 운영 link 는 T24 까지 **읽기만**.

- [ ] **Step 6: 👤 친구 — 0단계 체크리스트를 먼저 건넨다(T21 이 받는다 · 코드는 나란히 진행)**

Claude 는 **T21 Step 2 의 체크리스트(A 1~11 · B 12~15 · C 16~20 · D `.env` 네 줄)를 글자 그대로** 지금 친구에게 건넨다. 이 Task 에 따로 목록을 두지 않는다 — 친구의 답 번호가 T21 Step 3 결과표(`$SP/km-stage0.md`)의 번호와 같아야 하고, 뒤 Task 도 그 번호로 읽는다(예: T24 노트 「0단계 13 = 됨」(전용 키) · T24 노트 「카카오 클라이언트 시크릿 바꾸기」(13 이 『안 됨』이면 바꿀 곳이 셋) · T22 ㉡ · T23 `GATE.appName` 「0단계 1」(앱 이름)). 번호가 다른 사본이 있으면 멈춤 조건(4 · 11 · 13 · 16)이 엉뚱한 답으로 채워진다. 건넬 때 두 가지를 함께 말한다: 키 · 시크릿 값은 대화창에 붙이지 말 것 · 답은 값이 아니라 「같다 · 다르다 · 있다 · 없다」로(T21 Step 2 끝 줄 「다 했어요」와 A1~A11 · 13 · 15~20 의 결과). T21 Step 2 에서 같은 글을 다시 건넬 때도 번호는 바뀌지 않는다 — 받은 답은 그 번호대로 T21 Step 3 에 적는다. T21 Step 1(「설계가 대신 정한 것」 셋)은 T21 에서 묻는다.

기대: 친구가 「받았다」고 하면 이 Task 끝(결과는 T21 Step 3 에서 그 번호대로 적는다). 커밋 없음.

---

## Task 1: SQL — 표 `kakao_memo_links` · 함수 셋(claim · link · cleanup) · 개발 규칙 시험 · 스펙에 다른 점 반영

**왜:** 새 표 + 새 액션은 **표 먼저**다(CLAUDE.md 배포 순서). 표가 없을 때 api 는 `off`/`closed` 로 조용히 삼키지만(T10), 운영에 표가 먼저 있어야 액션이 일을 한다. 권한은 만드는 자리 바로 아래에서 닫는다(스킬 `new-table` ① — 2026-08-25 `event_entries` 사고) · 함수는 public 까지 revoke(Postgres 함수는 기본으로 PUBLIC 에 EXECUTE). 정리를 SQL 함수로 둔 까닭은 「스펙과 다른 점」 1.

**Files:**
- Create: `supabase/kakao_memo.sql`
- Create: `tests/kakao-memo-sql.test.cjs`(T2 · T3 이 시험을 더한다)
- Create: `supabase/tests/kakao_memo_rules.dev.sql`
- Modify: `tools/preflight.py`(찾을 글 `PURE_TESTS += ["tests/ministry-apply-notify.test.cjs"]` 바로 아래에 등록)
- Modify: `docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md`(본문 여섯 군데 + 끝에 절)

**Interfaces:**
- Consumes: T0 worktree · `$SP/supa-dev` · 선례 `supabase/prayer_topics.sql`(머리 · 권한 꼴) · 스킬 `new-table` · `sql-migrate`.
- Produces:
  - 표 `public.kakao_memo_links`(칸 열둘 — 이름표 그대로: `user_id uuid primary key references public.users(id) on delete cascade` · `kakao_id bigint not null unique` · `token_enc text not null` · `token_iv text not null` · `key_ver smallint not null default 1` · `connected_at` · `last_ok_at`(timestamptz not null default now()) · `claimed_at timestamptz` · `sent_on date` · `broken_at timestamptz` · `broken_reason text`(CHECK `'token'` · `'scope'` · `'not-talk-user'`) · `updated_at timestamptz not null default now()`).
  - `public.kakao_memo_claim(p_day date, p_limit int, p_all boolean, p_only uuid[]) returns uuid[]` — 끊김 아님 · `sent_on is distinct from p_day` · 잡지 않았거나 10분 지남 · (`p_all is true` 또는 `user_id = any(coalesce(p_only, '{}'))`) 줄을 `for update skip locked` 로 `p_limit` 개 → `claimed_at = now()` → user_id 배열. `p_day` 가 null 이거나 `p_limit <= 0` 이면 빈 배열. **`p_all` 이 false · null 에 빈 · null 명단 = 아무도 없음.**
  - `public.kakao_memo_link(p_user uuid, p_kakao_id bigint, p_enc text, p_iv text, p_ver smallint) returns text` → `'ok'` · `'linked-elsewhere'`(그 카카오가 다른 계정 줄에 있으면 · unique 충돌도 같은 값 · 아무것도 안 바꿈). 다시 연결 = 토큰 · 카카오 · 키 판 덮어쓰기 + `connected_at` · `last_ok_at` · `updated_at` = now() · `claimed_at` · `broken_at` · `broken_reason` = null · **`sent_on` 은 늘 그대로**.
  - `public.kakao_memo_cleanup(p_today date) returns int` — `broken_at < now() - 7일` 또는 `coalesce(sent_on, (connected_at at time zone 'Asia/Seoul')::date) < p_today - 60` 줄을 지우고 지운 수(`p_today` null 이면 0).
  - 권한: 표 RLS + `revoke all … from public, anon, authenticated` + `grant all … to service_role` · 함수 셋 `security invoker` · `set search_path = public` · `revoke all on function … from public, anon, authenticated` · `grant execute … to service_role`.
  - 개발 DB 에 적용됨 · 공개 키로 표 · RPC 셋이 401/42501.

- [ ] **Step 1: 실패하는 시험부터 — `tests/kakao-memo-sql.test.cjs`(⚠️ 정규식에 역빗금이 많다 — heredoc 가 아니라 **Write 도구로** 만든다)**

```js
// 💬 카톡으로 묵상 받기 SQL 꼴(2026-12-24) — supabase/kakao_memo.sql · member_merge.sql(T2) · kakao_memo_cron.sql(T3)을 글자로 본다(DB 없이 · 꾸러미 없이)
//
//   node --test tests/kakao-memo-sql.test.cjs
//
// 무엇을 지키나
//   ① 표 — 만드는 자리 바로 아래 RLS · public·anon·authenticated revoke · service_role grant · 정책 · 뷰 없음 · TO authenticated/anon/public 없음 ·
//          users 에 칸 없음 · security definer 없음 · 지우면 정말 지운다(deleted_at 없음) · 한 트랜잭션(begin … commit · lock_timeout)
//   ② 칸 — 이름표 그대로 열둘(user_id 기본키 · cascade · kakao_id unique · 암호문 · IV · 키 판 · 시각 · sent_on date · 끊김 코드 셋)
//   ③ kakao_memo_claim — 끊김 아님 · 오늘 안 보냄 · 10분 · p_all · 빈 · null 명단 = 아무도 없음 · skip locked · uuid[]
//   ④ kakao_memo_link — 다른 계정이면 linked-elsewhere(먼저 보고 · unique 충돌도) · 다시 연결은 덮어쓰되 sent_on 은 늘 그대로
//   ⑤ kakao_memo_cleanup — 끊김 7일 · 보내기 없이 60일(한 번도 못 보낸 줄은 연결한 날의 KST 날짜) · 지운 수
//   ⑥ 함수 셋 — 이 셋뿐 · revoke all(public · anon · authenticated) · service_role 에만 execute
//   ⑦ (T2) 기록 합치기 — member_merge.sql 네 자리 + 본체(둘 다면 남는 쪽 줄 · 원본에만 있으면 옮기고 끊김 — 토큰 AAD 가 user_id 에 묶임)
//   ⑧ (T3) 크론 SQL — 두 작업 · 05:00 · 05:20 KST · 액션 · 회차 · Vault 이름 · 자리표 주소 · 키 없음 · 개발이면 알리기만
//   ⑨ (T3) Vault 키를 읽는 작업 수 — 「열하나」
// ⚠️ 이 파일은 정규식에 역빗금이 많다 — heredoc 가 아니라 Write 도구로 만든다(계획서 Global Constraints 도구 함정 ②).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8').replace(/\r\n/g, '\n');
const strip = (t) => t.split('\n').map((l) => l.replace(/--.*$/, '')).join('\n');   // 주석을 뗀다(주석 속 낱말을 세지 않게)

const RAW = read('supabase', 'kakao_memo.sql');
const SQL = strip(RAW);

const tableText = () => {
  const a = SQL.indexOf('create table if not exists public.kakao_memo_links (');
  assert.ok(a >= 0, 'kakao_memo_links 를 만들지 않는다');
  return SQL.slice(a, SQL.indexOf('\n);', a) + 3);
};
const fnText = (f) => {
  const a = SQL.indexOf('create or replace function public.' + f + '(');
  assert.ok(a >= 0, f + ' 를 못 찾았다');
  const b = SQL.indexOf('$$;', SQL.indexOf('$$', a) + 2);
  assert.ok(b > a, f + ' 의 끝($$;)을 못 찾았다');
  return SQL.slice(a, b);
};

test('① 표 — 만드는 자리 바로 아래 RLS · revoke · grant · 정책 · 뷰 없음 · 공개 역할에 안 엶', () => {
  const t = tableText();
  const after = SQL.slice(SQL.indexOf(t) + t.length).trimStart();
  assert.ok(after.startsWith(
    'alter table public.kakao_memo_links enable row level security;\n' +
    'revoke all on public.kakao_memo_links from public, anon, authenticated;\n' +
    'grant all on public.kakao_memo_links to service_role;'), '표를 만든 바로 아래 세 줄(RLS · revoke · grant)이 와야 한다');
  assert.doesNotMatch(SQL, /create policy/i, '정책을 만들지 않는다 — api(서비스 키)만 읽고 쓴다');
  assert.doesNotMatch(SQL, /create (or replace )?view/i, '뷰를 만들지 않는다(뷰는 RLS 를 지나간다)');
  assert.doesNotMatch(SQL, /\bto\s+(authenticated|anon|public)\b/i, '공개 역할에 아무것도 열지 않는다(TO authenticated 금지)');
  assert.doesNotMatch(SQL, /alter table (public\.)?users\b/i, 'users 에 칸을 더하지 않는다(login 응답이 users 줄을 통째로 돌려준다)');
  assert.doesNotMatch(SQL, /security definer/i, '함수는 invoker');
  assert.doesNotMatch(SQL, /deleted_at/, '끄기 = 정말 지운다(개인정보 안내 「지우면 지워진다」)');
  assert.match(SQL, /^begin;\nset local lock_timeout = '5s';/m, '한 트랜잭션 · 잠금 5초');
  assert.match(SQL, /\ncommit;\s*$/, '끝에 commit');
});

test('② 칸 — 이름표 그대로 열둘', () => {
  const t = tableText();
  const want = [
    /user_id\s+uuid primary key references public\.users\(id\) on delete cascade,/,
    /kakao_id\s+bigint not null unique,/,
    /token_enc\s+text not null,/,
    /token_iv\s+text not null,/,
    /key_ver\s+smallint not null default 1,/,
    /connected_at\s+timestamptz not null default now\(\),/,
    /last_ok_at\s+timestamptz not null default now\(\),/,
    /claimed_at\s+timestamptz,/,
    /sent_on\s+date,/,
    /broken_at\s+timestamptz,/,
    /broken_reason\s+text check \(broken_reason in \('token', 'scope', 'not-talk-user'\)\),/,
    /updated_at\s+timestamptz not null default now\(\)\s*\n\);/,
  ];
  for (const re of want) assert.match(t, re);
  const cols = t.split('\n').slice(1, -1).map((l) => (l.trim().match(/^([a-z_]+)\s/) || [])[1]).filter(Boolean);
  assert.deepEqual(cols, ['user_id', 'kakao_id', 'token_enc', 'token_iv', 'key_ver', 'connected_at', 'last_ok_at',
    'claimed_at', 'sent_on', 'broken_at', 'broken_reason', 'updated_at'], '칸은 이 열둘뿐(이름 · 차례)');
});

test('③ kakao_memo_claim — 끊김 아님 · 오늘 안 보냄 · 10분 · 명단 · skip locked · uuid[]', () => {
  const f = fnText('kakao_memo_claim');
  assert.match(f, /kakao_memo_claim\(p_day date, p_limit int, p_all boolean, p_only uuid\[\]\)/);
  assert.match(f, /returns uuid\[\] language plpgsql security invoker set search_path = public as \$\$/);
  assert.match(f, /if p_day is null or coalesce\(p_limit, 0\) <= 0 then return '\{\}'::uuid\[\]; end if;/, '날짜가 없거나 수가 0 이면 아무도');
  assert.match(f, /k\.broken_at is null/);
  assert.match(f, /k\.sent_on is distinct from p_day/, '오늘 보낸 줄은 다시 안 잡는다');
  assert.match(f, /k\.claimed_at is null or k\.claimed_at < now\(\) - interval '10 minutes'/, '잡은 지 10분이 지나면 다시 잡는다');
  assert.match(f, /p_all is true or k\.user_id = any\(coalesce\(p_only, '\{\}'::uuid\[\]\)\)/, '빈 · null 명단 = 아무도 없음(null 로 「모두」를 뜻하지 않는다)');
  assert.match(f, /for update skip locked/, '두 회차가 겹쳐도 같은 줄을 둘이 잡지 않는다');
  assert.match(f, /update kakao_memo_links k set claimed_at = now\(\)/);
  assert.match(f, /coalesce\(array_agg\(took\.user_id\), '\{\}'::uuid\[\]\)/);
  assert.doesNotMatch(f, /returns (table|setof)/i, '표로 돌려주면 PostgREST 가 1,000줄에서 자른다');
});

test('④ kakao_memo_link — 다른 계정이면 linked-elsewhere · 넣거나 덮어쓰기 · sent_on 은 늘 그대로', () => {
  const f = fnText('kakao_memo_link');
  assert.match(f, /kakao_memo_link\(p_user uuid, p_kakao_id bigint, p_enc text, p_iv text, p_ver smallint\)/);
  assert.match(f, /returns text language plpgsql security invoker set search_path = public as \$\$/);
  const iElse = f.indexOf('where kakao_id = p_kakao_id and user_id <> p_user');
  const iIns = f.indexOf('insert into kakao_memo_links');
  assert.ok(iElse > 0 && iElse < iIns, '다른 계정 줄을 넣기 전에 본다');
  assert.match(f.slice(iElse, iIns), /return 'linked-elsewhere';/);
  assert.match(f, /on conflict \(user_id\) do update set/);
  const upd = f.slice(f.indexOf('on conflict (user_id) do update set'), f.indexOf("return 'ok';"));
  for (const c of ['kakao_id = excluded.kakao_id', 'token_enc = excluded.token_enc', 'token_iv = excluded.token_iv', 'key_ver = excluded.key_ver',
    'connected_at = now()', 'last_ok_at = now()', 'updated_at = now()', 'claimed_at = null', 'broken_at = null', 'broken_reason = null'])
    assert.ok(upd.includes(c), '다시 연결 때 ' + c);
  assert.ok(!/sent_on/.test(upd), 'sent_on 은 늘 그대로(같은 날 두 통을 막는다 — 스펙과 다른 점 2)');
  assert.match(f, /exception when unique_violation then\s+return 'linked-elsewhere';/, '동시에 넣어 unique 에 걸려도 같은 답 · 아무것도 안 바꿈');
  const outs = (f.match(/return '([a-z-]+)'/g) || []).map((x) => x.slice(8, -1)).sort().join(',');
  assert.equal(outs, 'linked-elsewhere,linked-elsewhere,ok', "돌려주는 값은 'ok' · 'linked-elsewhere' 둘뿐");
});

test('⑤ kakao_memo_cleanup — 끊김 7일 · 보내기 없이 60일(연결한 날은 KST) · 지운 수', () => {
  const f = fnText('kakao_memo_cleanup');
  assert.match(f, /kakao_memo_cleanup\(p_today date\)/);
  assert.match(f, /returns int language plpgsql security invoker set search_path = public as \$\$/);
  assert.match(f, /if p_today is null then return 0; end if;/);
  assert.match(f, /delete from kakao_memo_links/);
  assert.match(f, /broken_at < now\(\) - interval '7 days'/);
  assert.match(f, /coalesce\(sent_on, \(connected_at at time zone 'Asia\/Seoul'\)::date\) < p_today - 60/);
  assert.match(f, /get diagnostics n = row_count;/);
  assert.doesNotMatch(f, /last_ok_at/, '정리 기준은 보내기 성공(sent_on)이지 토큰 갱신이 아니다');
});

test('⑥ 함수 셋 — 이 셋뿐 · revoke all(public 까지) · service_role 만', () => {
  const made = [...SQL.matchAll(/create or replace function public\.([a-z_]+)\(/g)].map((m) => m[1]).sort();
  assert.deepEqual(made, ['kakao_memo_claim', 'kakao_memo_cleanup', 'kakao_memo_link'], '함수는 이 셋뿐');
  for (const sig of ['kakao_memo_claim(date, int, boolean, uuid[])', 'kakao_memo_link(uuid, bigint, text, text, smallint)', 'kakao_memo_cleanup(date)']) {
    const esc = sig.replace(/[()[\]]/g, '\\$&');
    assert.match(SQL, new RegExp('revoke all on function public\\.' + esc + ' from public, anon, authenticated;'), sig + ' revoke');
    assert.match(SQL, new RegExp('grant execute on function public\\.' + esc + ' to service_role;'), sig + ' grant');
  }
});
```

- [ ] **Step 2: 실패 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/kakao-memo-sql.test.cjs 2>&1 | grep -E "^# (Error|pass|fail)"
```
기대: FAIL — `ENOENT: no such file or directory, open '…supabase/kakao_memo.sql'` · `# fail 1`.

- [ ] **Step 3: `supabase/kakao_memo.sql` 을 쓴다**

```sql
-- 💬 카톡으로 묵상 받기(2026-12-24) — 표 하나 · 함수 셋(잡기 · 연결 · 정리)
--   설계 docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md 「데이터」 · 계획 docs/superpowers/plans/2026-12-24-kakao-memo-daily-meditation.md T1
--
-- ■ 무엇
--   성도님이 앱에서 「카톡으로 매일 받기」를 켜면 카카오 refresh token 을 **암호문으로** 한 줄 둔다(kakao_memo_links · 한 사람 한 줄).
--   매일 KST 05:00 · 05:20 크론(kakao_memo_cron.sql · 운영 전용)이 api 의 internalKakaoMemoDaily 를 부르고, api 가 kakao_memo_claim 으로
--   20명씩 잡아 「나에게 보내기」로 오늘의 묵상 카드를 보낸다. api(service role · kakao-memo.ts)만 읽고 쓴다.
--   토큰을 푸는 키는 DB 에 없다(api 시크릿 KAKAO_MEMO_ENC_KEY) — 이 표만 새어도 토큰은 쓸 수 없다.
--
-- ■ 숫자 — 잡기 풀림 10분(함수가 죽어도 05:20 회차가 다시 잡는다) · 정리: 끊김 7일 · 보내기 없이 60일(개인정보 안내 「두 달 안에 지움」)
--   날짜(p_day · p_today · sent_on)는 **한국 날짜(KST)** — api 가 만들어 넘긴다(DB 의 current_date 는 UTC 라 새벽 5시가 전날로 밀린다).
--
-- ■ 실행 순서(개발 먼저 → 운영 · 운영은 계획 T24) — 여러 번 돌려도 안전하다(if not exists · create or replace)
--   1) 이 파일
--   2) supabase/member_merge.sql 을 **다시**(쓰기 연결 트리거가 이 표에 붙는다 · 합치기 본체 · 허용 목록 둘 · 기록 수 — 계획 T2)
--   3) 개발에서만: supabase/tests/kakao_memo_rules.dev.sql · supabase/tests/member_merge_kakao.dev.sql (BEGIN … ROLLBACK)
--   새 표에 새 액션만 얹으므로 운영도 **표가 먼저**(빈 표는 아무도 안 읽는다 · 표가 없을 때 api 는 off · closed 로 조용히 삼킨다).
--
-- ■ 지킬 것
--   · RLS + public · anon · authenticated revoke · **TO authenticated 금지**(운영 카카오 로그인 — authenticated = 카카오 계정만 있으면 누구나) · 정책 · 뷰 없음.
--   · 함수 셋은 security invoker + set search_path = public + revoke(public 까지 — Postgres 함수는 기본으로 PUBLIC 에 EXECUTE) — service_role 만 부른다.
--   · users 에 칸을 더하지 않는다(login 응답이 users 줄을 통째로 앱에 돌려준다).
--   · 크론의 쓰기는 api 가 늘 「비교 후 바꾸기」(update … where user_id = ? and token_iv = ?) — 넣기(insert · on conflict)는 kakao_memo_link 하나뿐.
--   · kakao_id(카카오 회원번호)는 어떤 응답에도 싣지 않는다 — 「한 카카오는 한 계정에만」 맞대기에만 쓴다(교회 어드민 auth.identities 와도 맞대지 않는다).
--   · 끄기 = 줄을 정말 지운다(deleted_at 없음) + api 가 카카오 talk_message 동의 철회. ⚠️ 카카오 연결 끊기(unlink)는 어디서도 부르지 않는다.
--
-- ■ 되돌리는 법(개발 · 아무도 안 쓸 때만):
--   drop function public.kakao_memo_claim(date, int, boolean, uuid[]), public.kakao_memo_link(uuid, bigint, text, text, smallint), public.kakao_memo_cleanup(date);
--   drop table public.kakao_memo_links;
begin;
set local lock_timeout = '5s';

-- ── 표 — 한 사람 한 줄 ──────────────────────────────────────
create table if not exists public.kakao_memo_links (
  user_id       uuid primary key references public.users(id) on delete cascade,   -- 계정을 지우면 함께 지워진다
  kakao_id      bigint not null unique,                 -- 카카오 회원번호(「고척교회」 앱 기준 · 개발 DB 는 테스트 앱 번호) · 한 카카오는 한 계정에만
  token_enc     text not null,                          -- refresh token AES-GCM 암호문(base64)
  token_iv      text not null,                          -- 그 IV(base64 · 12바이트) — 크론의 「비교 후 바꾸기」 열쇠
  key_ver       smallint not null default 1,            -- 암호화 키 판(api 시크릿 KAKAO_MEMO_KEY_VER)
  connected_at  timestamptz not null default now(),     -- 연결(다시 연결 포함)한 때 — api 가 이보다 앞서 만든 state 를 거절한다
  last_ok_at    timestamptz not null default now(),     -- 마지막 토큰 갱신 성공(진단용 — 정리 기준은 sent_on · 합치기도 보지 않는다)
  claimed_at    timestamptz,                            -- 회차가 잡은 때 — 10분 지나면 다시 잡을 수 있다
  sent_on       date,                                   -- 마지막으로 보낸 날(KST)
  broken_at     timestamptz,                            -- 카카오 쪽 끊김을 안 때 — 앱이 「다시 연결」 · 7일 뒤 줄째 지움
  broken_reason text check (broken_reason in ('token', 'scope', 'not-talk-user')),   -- 짧은 코드만(api kmClassifyRefresh · kmClassifySend 의 person 이유)
  updated_at    timestamptz not null default now()
);
alter table public.kakao_memo_links enable row level security;
revoke all on public.kakao_memo_links from public, anon, authenticated;
grant all on public.kakao_memo_links to service_role;

-- ── 잡기 — 이번 회차에 보낼 분을 p_limit 명 잡는다 ─────────────────
--   끊기지 않았고 · 오늘(p_day) 아직 안 보냈고 · 아무도 안 잡았거나 잡은 지 10분이 지난 줄.
--   p_all = true 면 모두(문 "on") · 아니면 p_only 명단 안만(문 "test" — 🧪 시험 참여자).
--   ⚠️ p_all 이 false · null 에 빈 · null p_only 는 「아무도 없음」 — null 로 「모두」를 뜻하지 않는다(시험 명단이 비었을 때 모두에게 가는 실수를 막는다).
--   for update skip locked — 05:00 회차가 늦어져 05:20 회차와 겹쳐도 같은 줄을 둘이 잡지 않는다.
--   uuid[] 로 돌려준다(표로 돌려주면 PostgREST 가 1,000줄에서 자른다 — edu 선례).
create or replace function public.kakao_memo_claim(p_day date, p_limit int, p_all boolean, p_only uuid[])
returns uuid[] language plpgsql security invoker set search_path = public as $$
declare ids uuid[];
begin
  if p_day is null or coalesce(p_limit, 0) <= 0 then return '{}'::uuid[]; end if;
  with picked as (
    select k.user_id from kakao_memo_links k
     where k.broken_at is null
       and k.sent_on is distinct from p_day
       and (k.claimed_at is null or k.claimed_at < now() - interval '10 minutes')
       and (p_all is true or k.user_id = any(coalesce(p_only, '{}'::uuid[])))
     order by k.connected_at, k.user_id
     limit p_limit
     for update skip locked
  ), took as (
    update kakao_memo_links k set claimed_at = now()
      from picked where k.user_id = picked.user_id
    returning k.user_id
  )
  select coalesce(array_agg(took.user_id), '{}'::uuid[]) into ids from took;
  return ids;
end;
$$;

-- ── 연결 — 이 계정 줄을 넣거나 덮어쓴다(api kmFinish 가 토큰을 받은 뒤 한 번) ─────────
--   그 카카오가 **다른 계정** 줄에 있으면 'linked-elsewhere' 를 돌려주고 아무것도 바꾸지 않는다(동시에 둘이 넣어 unique 에 걸려도 같은 답).
--   줄이 있으면(다시 연결) 토큰 · 카카오 · 키 판을 바꾸고 connected_at · last_ok_at · updated_at = now() · 잡기 · 끊김은 비운다.
--   ⚠️ sent_on 은 **늘 그대로**(카카오가 바뀌어도) — 그날 이미 받은 분이 다시 연결해도 같은 날 두 통이 가지 않는다(「한 계정 하루 한 통」).
--   connected_at 을 새로 하는 것은 state 되쓰기 막기(api 가 iat < connected_at 인 state 를 거절)가 기댄다.
create or replace function public.kakao_memo_link(p_user uuid, p_kakao_id bigint, p_enc text, p_iv text, p_ver smallint)
returns text language plpgsql security invoker set search_path = public as $$
begin
  if exists (select 1 from kakao_memo_links where kakao_id = p_kakao_id and user_id <> p_user) then
    return 'linked-elsewhere';
  end if;
  insert into kakao_memo_links(user_id, kakao_id, token_enc, token_iv, key_ver)
    values (p_user, p_kakao_id, p_enc, p_iv, p_ver)
  on conflict (user_id) do update set
    kakao_id = excluded.kakao_id,
    token_enc = excluded.token_enc,
    token_iv = excluded.token_iv,
    key_ver = excluded.key_ver,
    connected_at = now(),
    last_ok_at = now(),
    updated_at = now(),
    claimed_at = null,
    broken_at = null,
    broken_reason = null;
  return 'ok';
exception when unique_violation then
  return 'linked-elsewhere';
end;
$$;

-- ── 정리 — 회차 첫머리에 늘(문 · 명단 · 묵상 준비와 상관없이) ─────────
--   끊긴 지 7일 지난 줄 · 60일 동안 한 번도 보내지 못한 줄(한 번도 못 보낸 줄은 연결한 날의 KST 날짜 기준)을 지우고 지운 수를 돌려준다.
--   기준이 토큰 갱신(last_ok_at)이 아니라 **보내기 성공(sent_on)** 이다 — 성도님이 카카오에서 동의를 거둔 뒤 보내기가 예상 밖 코드로
--   실패해도 갱신은 계속 될 수 있어, 갱신 기준이면 줄이 남는다 → 개인정보 안내의 「두 달 안에 지움」이 결과 코드와 상관없이 참.
--   (문을 60일 넘게 닫거나 🧪 명단에서 빠진 분도 지워진다 — 다시 열면 다시 연결하면 된다 · 의도한 것)
--   SQL 안이라 카카오를 부르지 않는다 — 카카오에 남은 talk_message 동의는 토큰이 없어 쓸 수 없다.
create or replace function public.kakao_memo_cleanup(p_today date)
returns int language plpgsql security invoker set search_path = public as $$
declare n int;
begin
  if p_today is null then return 0; end if;
  delete from kakao_memo_links
   where broken_at < now() - interval '7 days'
      or coalesce(sent_on, (connected_at at time zone 'Asia/Seoul')::date) < p_today - 60;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- ── 권한 — service_role 만 ─────────────────────────────────────
revoke all on function public.kakao_memo_claim(date, int, boolean, uuid[]) from public, anon, authenticated;
revoke all on function public.kakao_memo_link(uuid, bigint, text, text, smallint) from public, anon, authenticated;
revoke all on function public.kakao_memo_cleanup(date) from public, anon, authenticated;
grant execute on function public.kakao_memo_claim(date, int, boolean, uuid[]) to service_role;
grant execute on function public.kakao_memo_link(uuid, bigint, text, text, smallint) to service_role;
grant execute on function public.kakao_memo_cleanup(date) to service_role;
commit;
```

- [ ] **Step 4: 시험이 통과하는지**

```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/kakao-memo-sql.test.cjs 2>&1 | tail -8
```
기대: `# pass 6` · `# fail 0`.

- [ ] **Step 5: `tools/preflight.py` 에 등록** — Edit:

찾을 글(한 번만 나온다):
```python
PURE_TESTS += ["tests/ministry-apply-notify.test.cjs"]
```
바꿀 글:
```python
PURE_TESTS += ["tests/ministry-apply-notify.test.cjs"]

# 💬 카톡으로 묵상 받기(2026-12-24 · 문 kakaoMemoOpen 닫힌 채) — SQL 꼴: 표 RLS·revoke(만든 자리 바로 아래) · TO authenticated 없음 · 함수 셋(claim · link · cleanup) invoker·revoke · 빈 명단 = 아무도 · 다시 연결에 sent_on 그대로 · 합치기 네 자리(T2) · 크론 둘 · Vault 작업 수 열하나(T3)
PURE_TESTS += ["tests/kakao-memo-sql.test.cjs"]
```
⚠️ `tests/member-merge-coverage.test.cjs`(preflight 그물)는 **T2 가 끝날 때까지 빨갛다**(새 `references users(id)` 표를 합치기가 아직 모른다 — 기준점 A12). 이 가지는 T24 까지 푸시하지 않으니 괜찮다 — T1 끝에 preflight 전체는 돌리지 않는다.

- [ ] **Step 6: 개발 DB 에 넣는다(두 번 — 다시 돌려도 안전한지) · 스킬 `sql-migrate` ⑤⑥**

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-dev" --linked "select count(*) as users from users"
```
기대: 스물 남짓(개발). **사백이 넘으면 운영이니 멈춘다.**

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-dev" --linked -f "C:/Projects/v2-wt/kakao-memo/supabase/kakao_memo.sql"
supabase db query --workdir "$SP/supa-dev" --linked -f "C:/Projects/v2-wt/kakao-memo/supabase/kakao_memo.sql"
supabase db query --workdir "$SP/supa-dev" --linked "select to_regclass('public.kakao_memo_links') as t, (select relrowsecurity from pg_class where oid = 'public.kakao_memo_links'::regclass) as rls, (select count(*) from pg_proc where proname in ('kakao_memo_claim','kakao_memo_link','kakao_memo_cleanup')) as fns, (select count(*) from pg_proc where proname like 'kakao_memo%' and prosecdef) as definer"
```
기대: 두 번 다 오류 없음 · `t=kakao_memo_links rls=true fns=3 definer=0`.

- [ ] **Step 7: 개발 규칙 시험 — `supabase/tests/kakao_memo_rules.dev.sql`**(한글이 들어 있다 — 명령줄이 아니라 `-f` 로만)

```sql
-- 💬 카톡 묵상 SQL 규칙 — **개발에서만**(BEGIN … ROLLBACK). 결과에 「통과」 한 줄이 나오면 끝.
-- ⚠️ 이 저장소는 공개입니다 — 아래 이름 · 카카오 번호 · 토큰 글은 모두 가상입니다. 한글이 든 SQL 은 명령줄에 붙이지 말고 -f 로만 돌린다.
--   ⓪ 권한 — RLS 켜짐 · anon · authenticated 가 표 · 함수 셋에 아무 권한이 없다 · service_role 은 부른다 · 함수 셋은 security invoker
--   ③ 연결 — 새 줄 ok · 그 카카오가 다른 계정에 있으면 linked-elsewhere(아무것도 안 바뀜 · 있는 줄 덮어쓰기로도 못 가져감) ·
--            다시 연결(같은 카카오 · 다른 카카오) 때 sent_on 그대로 · 끊김 · 잡기 비움 · 시각 · 토큰 새로 · 놓은 카카오는 남이 쓸 수 있다
--   ① 잡기 — 명단 안 · 오늘 보낸 줄 빼고 · 잡힌 줄은 10분 안에 다시 안 잡힘(같은 날 두 번 안 잡힘) · 10분 지나면 다시 · 9분은 아직 ·
--            보낸 줄 · 끊긴 줄은 안 잡힘 · 다음 날이면 다시 · p_limit · 수 0 · 날짜 없음은 아무도
--   ② 명단 — p_all=false 에 빈 배열 · null = 0명 · p_all null 도 0명 · 명단 안만 · p_all=true 는 명단과 상관없이(잡힌 · 끊긴 줄은 빼고)
--   ④ 정리 — 끊긴 지 8일 지움 · 6일 남김 · 보낸 지 61일 지움 · 60일 남김 · 한 번도 못 보낸 줄은 연결한 날(KST) 기준 61일 지움 · 59일 남김 ·
--            연결은 오래됐어도 어제 보냈으면 남김 · 날짜 없으면 아무것도 안 지움
--   ⑤ 계정을 지우면 줄도 지워진다(cascade)
-- 개발 연결 확인: users 가 200명이 넘으면 운영으로 보고 멈춘다.
begin;
do $check$
declare
  tag text := upper(left(md5(random()::text || clock_timestamp()::text), 6));
  base bigint := 9000000000 + (floor(random() * 900000000))::bigint;   -- 가상 카카오 번호(개발의 진짜 연결과 겹치지 않게 큰 수)
  us uuid[] := array[]::uuid[]; u uuid;
  a uuid; b uuid; c uuid; d uuid; e uuid; f uuid; g uuid;
  n int; got uuid[]; r text; x record;
  today date := (now() at time zone 'Asia/Seoul')::date;
begin
  select count(*) into n from public.users;
  if n > 200 then raise exception 'kakao_memo_rules: users 가 %명 — 운영으로 보여 멈춥니다.', n; end if;
  if to_regclass('public.kakao_memo_links') is null then raise exception 'kakao_memo_rules: kakao_memo.sql 을 먼저 돌리세요.'; end if;

  -- ⓪ 권한
  if not (select relrowsecurity from pg_class where oid = 'public.kakao_memo_links'::regclass) then raise exception '⓪ RLS 가 꺼져 있다'; end if;
  if has_table_privilege('anon', 'public.kakao_memo_links', 'select') or has_table_privilege('authenticated', 'public.kakao_memo_links', 'select')
     or has_table_privilege('anon', 'public.kakao_memo_links', 'insert') or has_table_privilege('authenticated', 'public.kakao_memo_links', 'update')
     or has_table_privilege('authenticated', 'public.kakao_memo_links', 'delete') then
    raise exception '⓪ 공개 역할에 표 권한이 남아 있다(revoke 를 빠뜨렸다)'; end if;
  foreach r in array array['public.kakao_memo_claim(date, integer, boolean, uuid[])',
                           'public.kakao_memo_link(uuid, bigint, text, text, smallint)',
                           'public.kakao_memo_cleanup(date)'] loop
    if has_function_privilege('anon', r, 'execute') or has_function_privilege('authenticated', r, 'execute') then
      raise exception '⓪ 공개 역할이 % 를 부를 수 있다(public 까지 revoke 했나)', r; end if;
    if not has_function_privilege('service_role', r, 'execute') then raise exception '⓪ service_role 이 % 를 못 부른다', r; end if;
    if (select prosecdef from pg_proc where oid = r::regprocedure) then raise exception '⓪ % 가 security definer 다', r; end if;
  end loop;

  -- 가상 계정 일곱
  for i in 1..7 loop
    insert into public.users(type, gu, mok, name, identity_key)
      values ('교구', '카톡묵상점검', '0', '가상' || i || tag, '교구|카톡묵상점검|0|||가상' || i || tag) returning id into u;
    us := us || u;
  end loop;
  a := us[1]; b := us[2]; c := us[3]; d := us[4]; e := us[5]; f := us[6]; g := us[7];

  -- ③ 연결 — 새 줄
  if public.kakao_memo_link(a, base + 1, 'enc-a', 'iv-a', 1::smallint) <> 'ok' then raise exception '③ 새 줄 a 가 ok 가 아니다'; end if;
  if public.kakao_memo_link(b, base + 2, 'enc-b', 'iv-b', 1::smallint) <> 'ok' then raise exception '③ 새 줄 b 가 ok 가 아니다'; end if;
  if public.kakao_memo_link(c, base + 3, 'enc-c', 'iv-c', 1::smallint) <> 'ok' then raise exception '③ 새 줄 c 가 ok 가 아니다'; end if;
  -- 그 카카오(base+1)가 다른 계정(a)에 있다 → d 로는 안 된다 · 아무것도 안 바뀐다
  r := public.kakao_memo_link(d, base + 1, 'enc-d', 'iv-d', 1::smallint);
  if r <> 'linked-elsewhere' then raise exception '③ 다른 계정의 카카오인데 %', r; end if;
  if exists (select 1 from public.kakao_memo_links where user_id = d) then raise exception '③ linked-elsewhere 인데 d 줄이 생겼다'; end if;
  if (select token_iv from public.kakao_memo_links where user_id = a) <> 'iv-a' then raise exception '③ linked-elsewhere 인데 a 줄이 바뀌었다'; end if;
  -- 줄이 있는 b 가 a 의 카카오로 덮어쓰려 해도 거절 · b 줄 그대로
  r := public.kakao_memo_link(b, base + 1, 'enc-b2', 'iv-b2', 1::smallint);
  if r <> 'linked-elsewhere' or (select token_iv from public.kakao_memo_links where user_id = b) <> 'iv-b' then
    raise exception '③ 있는 줄 덮어쓰기로 남의 카카오를 가져갔다: %', r; end if;
  -- 다시 연결(같은 카카오) — sent_on 그대로 · 끊김 · 잡기 비움 · 시각 · 토큰 · 키 판 새로
  update public.kakao_memo_links set sent_on = today, claimed_at = now() - interval '1 minute', broken_at = now() - interval '1 day',
    broken_reason = 'token', connected_at = now() - interval '30 days', last_ok_at = now() - interval '2 days', updated_at = now() - interval '2 days'
    where user_id = a;
  if public.kakao_memo_link(a, base + 1, 'enc-a2', 'iv-a2', 2::smallint) <> 'ok' then raise exception '③ 다시 연결이 ok 가 아니다'; end if;
  select * into x from public.kakao_memo_links where user_id = a;
  if x.sent_on is distinct from today then raise exception '③ 다시 연결에 sent_on 이 바뀌었다: %', x.sent_on; end if;
  if x.broken_at is not null or x.broken_reason is not null or x.claimed_at is not null then raise exception '③ 다시 연결에 끊김 · 잡기가 남았다'; end if;
  if x.connected_at <> now() or x.last_ok_at <> now() or x.updated_at <> now() then raise exception '③ 다시 연결에 시각이 새로 되지 않았다'; end if;
  if x.token_enc <> 'enc-a2' or x.token_iv <> 'iv-a2' or x.key_ver <> 2 then raise exception '③ 다시 연결에 토큰 · 키 판이 바뀌지 않았다'; end if;
  -- 다시 연결(다른 카카오) — 그래도 sent_on 그대로(스펙과 다른 점 2) · 놓은 카카오(base+1)는 이제 d 가 쓸 수 있다
  if public.kakao_memo_link(a, base + 4, 'enc-a3', 'iv-a3', 1::smallint) <> 'ok' then raise exception '③ 다른 카카오로 다시 연결이 ok 가 아니다'; end if;
  if (select sent_on from public.kakao_memo_links where user_id = a) is distinct from today then raise exception '③ 다른 카카오로 다시 연결에 sent_on 이 바뀌었다'; end if;
  if public.kakao_memo_link(d, base + 1, 'enc-d', 'iv-d', 1::smallint) <> 'ok' then raise exception '③ a 가 놓은 카카오를 d 가 못 쓴다'; end if;

  -- 지금 줄: a(base+4 · 오늘 보냄) · b(base+2) · c(base+3) · d(base+1) — 넷 다 끊김 없음 · e 는 줄 없음
  update public.kakao_memo_links set claimed_at = null where user_id in (a, b, c, d);

  -- ① 잡기 — 명단 안만 · 오늘 보낸 a 는 빠진다
  got := public.kakao_memo_claim(today, 10, false, array[a, b, c, d, e]);
  if cardinality(got) <> 3 or not (got @> array[b, c, d]) then raise exception '① 오늘 안 보낸 셋(b c d)이 잡혀야: %', got; end if;
  if (select count(*) from public.kakao_memo_links where user_id in (b, c, d) and claimed_at = now()) <> 3 then raise exception '① 잡은 줄에 claimed_at = now()'; end if;
  -- 잡힌 줄은 10분 안에 다시 안 잡힌다(같은 날 두 번 안 잡힘)
  got := public.kakao_memo_claim(today, 10, false, array[a, b, c, d, e]);
  if cardinality(got) <> 0 then raise exception '① 잡힌 줄이 또 잡혔다: %', got; end if;
  -- 10분 지난 잡기(함수가 죽은 회차)는 다시 잡힌다 — 9분은 아직
  update public.kakao_memo_links set claimed_at = now() - interval '11 minutes' where user_id = b;
  update public.kakao_memo_links set claimed_at = now() - interval '9 minutes' where user_id = c;
  got := public.kakao_memo_claim(today, 10, false, array[a, b, c, d, e]);
  if got <> array[b] then raise exception '① 10분 지난 b 만 다시 잡혀야: %', got; end if;
  -- 보낸 줄(sent_on = 오늘)은 잡은 지 20분이 지나도 안 잡힌다 · 끊긴 줄도
  update public.kakao_memo_links set sent_on = today, claimed_at = now() - interval '20 minutes' where user_id = b;
  update public.kakao_memo_links set broken_at = now(), broken_reason = 'scope', claimed_at = null where user_id = d;
  update public.kakao_memo_links set claimed_at = now() - interval '20 minutes' where user_id = c;
  got := public.kakao_memo_claim(today, 10, false, array[a, b, c, d, e]);
  if got <> array[c] then raise exception '① 보낸 b · 끊긴 d 는 빠지고 c 만: %', got; end if;
  -- 다음 날이면 보낸 줄도 다시 잡힌다 · p_limit 을 지킨다
  update public.kakao_memo_links set claimed_at = null where user_id in (a, b, c);
  got := public.kakao_memo_claim(today + 1, 2, false, array[a, b, c, d, e]);
  if cardinality(got) <> 2 then raise exception '① p_limit 2 를 넘었다: %', got; end if;
  got := public.kakao_memo_claim(today + 1, 10, false, array[a, b, c, d, e]);
  if cardinality(got) <> 1 then raise exception '① 남은 하나만: %', got; end if;
  if public.kakao_memo_claim(today + 1, 0, true, null) <> '{}'::uuid[] then raise exception '① 수 0 은 아무도'; end if;
  if public.kakao_memo_claim(null, 10, true, null) <> '{}'::uuid[] then raise exception '① 날짜가 없으면 아무도'; end if;

  -- ② 명단
  update public.kakao_memo_links set claimed_at = null, sent_on = null where user_id in (a, b, c);
  if public.kakao_memo_claim(today, 10, false, array[]::uuid[]) <> '{}'::uuid[] then raise exception '② 빈 명단은 아무도 없음이어야'; end if;
  if public.kakao_memo_claim(today, 10, false, null) <> '{}'::uuid[] then raise exception '② null 명단은 아무도 없음이어야(모두가 아니다)'; end if;
  if public.kakao_memo_claim(today, 10, null, null) <> '{}'::uuid[] then raise exception '② p_all null 도 아무도 없음이어야'; end if;
  if public.kakao_memo_claim(today, 10, false, array[a]) <> array[a] then raise exception '② 명단 안 a 만'; end if;
  got := public.kakao_memo_claim(today, 1000, true, array[]::uuid[]);
  if not (got @> array[b, c]) or got @> array[a] or got @> array[d] then
    raise exception '② p_all=true 는 명단과 상관없이(방금 잡힌 a · 끊긴 d 는 빼고): %', got; end if;

  -- ④ 정리
  delete from public.kakao_memo_links where user_id in (a, b, c, d);
  insert into public.kakao_memo_links(user_id, kakao_id, token_enc, token_iv, broken_at, broken_reason) values
    (a, base + 11, 'e', 'i11', now() - interval '8 days', 'token'),
    (b, base + 12, 'e', 'i12', now() - interval '6 days', 'token');
  insert into public.kakao_memo_links(user_id, kakao_id, token_enc, token_iv, sent_on) values
    (c, base + 13, 'e', 'i13', today - 61),
    (d, base + 14, 'e', 'i14', today - 60);
  insert into public.kakao_memo_links(user_id, kakao_id, token_enc, token_iv, connected_at) values
    (e, base + 15, 'e', 'i15', now() - interval '61 days'),
    (f, base + 16, 'e', 'i16', now() - interval '59 days');
  insert into public.kakao_memo_links(user_id, kakao_id, token_enc, token_iv, connected_at, sent_on) values
    (g, base + 17, 'e', 'i17', now() - interval '200 days', today - 1);
  if public.kakao_memo_cleanup(null) <> 0 then raise exception '④ 날짜가 없으면 아무것도 안 지운다'; end if;
  n := public.kakao_memo_cleanup(today);
  if n < 3 then raise exception '④ 지운 수가 적다: %', n; end if;
  if exists (select 1 from public.kakao_memo_links where user_id in (a, c, e)) then
    raise exception '④ 끊김 8일 · 보낸 지 61일 · 연결만 61일 줄이 남았다'; end if;
  if (select count(*) from public.kakao_memo_links where user_id in (b, d, f, g)) <> 4 then
    raise exception '④ 끊김 6일 · 보낸 지 60일 · 연결만 59일 · 어제 보낸 줄은 남아야'; end if;

  -- ⑤ 계정을 지우면 줄도 지워진다
  delete from public.users where id = b;
  if exists (select 1 from public.kakao_memo_links where user_id = b) then raise exception '⑤ 계정을 지웠는데 줄이 남았다(cascade)'; end if;
end $check$;
rollback;
select '통과 — kakao_memo_rules' as result;
```

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-dev" --linked -f "C:/Projects/v2-wt/kakao-memo/supabase/tests/kakao_memo_rules.dev.sql"
```
기대: 마지막에 `통과 — kakao_memo_rules` 한 줄(오류 없음 — 계획을 쓸 때 메모리 Postgres(PGlite 0.3.14 · `tests/member-merge.test.cjs` 의 뼈대 표)에서 이 파일 · `kakao_memo.sql` 두 번 · 합치기 시험까지 그대로 통과했고, 규칙을 일부러 틀리게 바꾸면 ①②③ 이 잡았다). 실패하면 어느 번호(⓪ ~ ⑤)인지 메시지를 읽고 — **시험이 아니라 SQL 이 틀렸는지부터** 본다. ⓪ 이 「공개 역할 …」이면 `kakao_memo.sql` 의 revoke 줄 · ① 이 「잡힌 줄이 또」이면 `claimed_at` 조건 · ④ 가 「적다」이면 `coalesce(…) < p_today - 60`.

- [ ] **Step 8: 공개 키로 찔러 본다 — 막혀 있어야 한다(스킬 `new-table` ⑤ · 개발)**

```bash
cd C:/Projects/v2-wt/kakao-memo
ANON="$(grep -A3 'var DEV = {' js/config.js | grep -o 'sb_publishable_[^"]*')"
B="https://ktpwthwqzgcqcrmsafdo.supabase.co/rest/v1"
curl -s -w "\nHTTP %{http_code}\n" "$B/kakao_memo_links?select=*&limit=1" -H "apikey: $ANON" | tail -2
curl -s -w "\nHTTP %{http_code}\n" -X POST "$B/rpc/kakao_memo_claim" -H "apikey: $ANON" -H "Content-Type: application/json" -d '{"p_day":null,"p_limit":0,"p_all":false,"p_only":[]}' | tail -2
curl -s -w "\nHTTP %{http_code}\n" -X POST "$B/rpc/kakao_memo_link" -H "apikey: $ANON" -H "Content-Type: application/json" -d '{"p_user":"00000000-0000-4000-8000-000000000000","p_kakao_id":1,"p_enc":"x","p_iv":"x","p_ver":1}' | tail -2
curl -s -w "\nHTTP %{http_code}\n" -X POST "$B/rpc/kakao_memo_cleanup" -H "apikey: $ANON" -H "Content-Type: application/json" -d '{"p_today":null}' | tail -2
```
기대: 넷 모두 `HTTP 401`(또는 403) · 본문에 `42501` / `permission denied`. (RPC 가 `HTTP 404` · `PGRST202` 로 「함수를 못 찾음」이면 그것도 막힌 것이다.) **`[]` + `HTTP 200` 이면 RLS 만 켠 것이니 revoke 를 빠뜨렸다 · RPC 가 200 이면 함수 revoke 를 빠뜨렸다 — 바로 멈추고 `kakao_memo.sql` 의 revoke 줄을 본다.** (본문 값은 RPC 가 열려 있어도 아무것도 바꾸지 않게 골랐다 — 날짜 null · 없는 계정.)

- [ ] **Step 9: 로그인한 쪽만 더 할 수 있는 것이 없나 — 개발에서 한 번(운영은 T24)**

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-dev" --linked -f C:/Projects/church-admin/supabase/sql/check-authenticated-exposure.sql
```
기대: 0행. 행이 나오면 `kakao_memo` 가 든 줄이 있는지만 본다 — 있으면 고치고(이 Task 의 SQL) 다시 · 없으면(이 작업 밖의 줄) 고치지 말고 보고에 그 줄 수만 적는다.

- [ ] **Step 10: 적용 기록**

```bash
cd C:/Projects/v2-wt/kakao-memo && python tools/sql-applied.py record supabase/kakao_memo.sql --dev --note "카톡 묵상 T1"
```
도구가 실패하면 건너뛰고 보고에 「기록 못 함」.

- [ ] **Step 11: 스펙에 「스펙과 다른 점」 반영** — `docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md` 를 Edit 여섯 + 끝에 절 하나로 고친다(찾을 글은 모두 한 번만 나온다).

  1. 찾을 글: `· 새 표 하나 · 함수 둘)` → 바꿀 글: `· 새 표 하나 · 함수 셋)`
  2. 찾을 글: `- 함수 둘 — **` → 바꿀 글: `- 함수 셋 — **`
  3. 찾을 글:
```text
아니면 이 계정 줄을 넣거나 덮어쓴다(같은 카카오로 다시 연결이면 `sent_on` 은 그대로 둬 같은 날 두 통을 막는다 · `broken_at` · `claimed_at` 은 비움) → `'ok'`.
```
     바꿀 글:
```text
아니면 이 계정 줄을 넣거나 덮어쓴다(다시 연결이면 카카오가 바뀌어도 `sent_on` 은 늘 그대로 둬 같은 날 두 통을 막는다 · `claimed_at` · `broken_at` · `broken_reason` 은 비움 · `connected_at` · `last_ok_at` · `updated_at` 은 now()) → `'ok'`.
  - `kakao_memo_cleanup(p_today date) returns int` — 아래 「정리」를 한 문장으로 지우고 지운 수를 돌려준다(구현 계획에서 더함 — 끝 절 1).
```
  4. 찾을 글: `→ 열로 고친다(서비스 키를 바꾸는 날 이 크론을 빠뜨리지 않게)` → 바꿀 글: `→ 열하나로 고친다(크론이 둘 · 서비스 키를 바꾸는 날 이 크론을 빠뜨리지 않게)`
  5. 찾을 글(「계정 합치기」 줄 — 한 번만 나온다):
```text
남는 계정에 줄이 없으면 옮긴다. 둘 다 있으면 **끊기지 않았고 `last_ok_at` 이 늦은 쪽**을 남기고 다른 쪽을 지운다
```
     바꿀 글:
```text
남는 계정에 줄이 없으면 원본 줄을 옮기되 **끊김**(`broken_reason = 'token'`)으로 둔다(토큰 AAD 가 user_id 에 묶여 옮긴 암호문은 풀리지 않는다 — 앱은 「다시 연결」 · 7일 뒤 정리 · 구현 계획 끝 절 22). 둘 다 있으면 **남는 쪽 줄**을 두고(보낸 날 `sent_on` 은 둘 중 늦은 날) 원본 줄을 지운다
```
     (바로 뒤의 「(SQL 안이라 카카오를 부르지 않는다 — 지운 쪽의 …)」는 그대로 이어진다.)
  6. 찾을 글(「데이터」 표 정의의 `last_ok_at` 주석 — 새 합치기 규칙은 `last_ok_at` 을 보지 않는다): `-- 마지막으로 토큰 갱신에 성공한 때(합치기 · 진단용 · 정리 기준은 sent_on)` → 바꿀 글: `-- 마지막으로 토큰 갱신에 성공한 때(진단용 — 정리 기준은 sent_on · 합치기도 보지 않는다)`
  7. 파일 끝(「검토 반영 기록」 절의 마지막 줄 다음)에 절을 더한다:

```markdown

## 구현 계획에서 확정한 것 (2026-12-24 · 계획 `docs/superpowers/plans/2026-12-24-kakao-memo-daily-meditation.md` 「스펙과 다른 점」)
1. SQL 함수는 **셋** — 정리도 `kakao_memo_cleanup(p_today date) returns int`(KST 날짜 · coalesce 를 한 문장으로 · 개발 BEGIN…ROLLBACK 으로 시험) · 권한은 다른 둘과 같다.
2. `kakao_memo_link` — 줄이 있으면 카카오가 바뀌어도 `sent_on` 은 **늘 그대로** · 다시 연결 때 `connected_at` · `last_ok_at` · `updated_at` = now() · 끊김 · 잡기는 비움.
3. 내부 키 확인은 index.ts 의 **감싸개 함수 첫 줄**(`internalKakaoMemoDaily(req, body)` · `internalKakaoMemoPurge(req, body)` — `internalEduRemind` 꼴 `sameSecret`) · `INTERNAL_CRON_OK` · `cronOnly` · `INTERNAL_ADMIN_OK` 에는 넣지 않는다.
4. `KM_ACTION_NAMES` 는 사람이 부르는 넷(`kmStatus` · `kmStart` · `kmFinish` · `kmOff`) · `kmDaily` · `kmPurge` 는 따로 export.
5. 앞단은 공통 하나가 아니라 **액션별 앞단 표 `KM_FRONT`**(「액션과 앞단」 표가 액션마다 다르다).
6. 문 「test」 판정은 deps `ministryTesterIds`(Set · DB 오류에 던짐) 하나 — 던지면 kmStart 는 `closed` · 회차는 `tester-read-fail`.
7. `kmStatus` 를 부르는 상태 캐시 `refreshKmState()` 는 **app.js** 에(첫 화면 띠 · 묵상 창 · 설정 칸이 지연 파일 없이 상태를 안다) · 지연 파일은 판을 열 때 그것을 부른다.
8. `getTodayMeditation` 은 `dayNumber` 를 주지 않는다 → 모듈 안 `kmYmdDay(ymd)` 로 `kmDayBg(kmYmdDay(med.date))`(`_shared.ts` 의 `ymdDayNumber` 를 다시 선언하지 않는다).
9. Vault 키를 읽는 작업 수는 크론이 둘이라 「열」이 아니라 **「열하나」** — 다섯 파일 여섯 자리(`docs/notes/security-check.md` · `supabase/duty_remind_cron.sql` · `supabase/edu_remind_cron.sql` 두 곳 · `supabase/monitor_watch_cron.sql` · `supabase/push_report_cron.sql`).
10. `tests/relay-front.test.cjs` 는 고치지 않는다 — `refreshKakaoMemoOpen();` 을 refresh 줄 **맨 끝**(`refreshEventOpen();` 다음)에 · 새 검사는 `tests/kakao-memo-front.test.cjs`.
11. 시험 파일 이름: `tests/kakao-memo-{sql,pure,bg,api,daily,callback,front,privacy}.test.cjs` · `tests/kakao-memo-smoke.sh` · `supabase/tests/kakao_memo_rules.dev.sql` · `supabase/tests/member_merge_kakao.dev.sql`.
12. `kakao/kakao.js` 문법은 preflight [1] 대신 `tests/kakao-memo-callback.test.cjs` 가 `new vm.Script` 로 본다.
13. 콜백 CSP 전체 글: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src https://*.supabase.co; base-uri 'none'; form-action 'none'`(connect-src 가 없으면 kmFinish fetch 가 막힌다).
14. `kmFinish` 는 state 가 풀린 뒤의 **모든** 오류 응답에 `env` 를 싣는다(콜백 페이지가 오류 때도 맞는 「돌아가기」 단추를 고르게).
15. push_log `note` 꼴은 `key:값` 을 ` · ` 로 이은 꼴(`run:a · state:ran · cleaned:0 · …`) · 파서 `kmNoteGet` · 300자 안.
16. 「그 밖 코드가 회차의 절반을 넘으면」 — 회차가 note 에 `system:other{코드}` 를 붙이고 `ok=false` → monitor 의 「`system:` 있음」 규칙이 경보.
17. 운영자용 계정 삭제 절차 노트가 저장소에 없다 → `internalKakaoMemoPurge {user_id}` 한 줄은 `docs/notes/kakao-memo.md` 「계정 지우기」 절에 · 운영자 절차가 사는 곳은 친구에게 묻는다.
18. 개발 시험 설교 넣기 · 지우기 SQL 은 커밋하지 않는 스크래치 파일로(시험 자료가 저장소 · 운영에 섞이지 않게).
19. CLAUDE.md 「⚠️ 가 걸린 자리」 목록에도 한 줄(unlink 금지 · 8,000자 안).
20. 크론 본문 `{"action":"internalKakaoMemoDaily","run":"a"}`(05:00) · `"b"`(05:20) · 모르는 값은 `"a"`.
21. 기록 합치기에서 두 계정 모두 줄이 있으면 남기는 줄의 `sent_on` 은 **둘 중 늦은 날**(합친 계정이 그날 두 통을 받지 않게) · 크론 부름에 `timeout_milliseconds := 120000`(회차 응답이 `net._http_response` 에 남게 — 회차 시간 한도 100초보다 길게) · 잡기 · 정리 함수는 날짜가 null 이면 아무것도 하지 않는다 · `broken_reason` 에 CHECK(`token` · `scope` · `not-talk-user` 만).
22. 기록 합치기 — 두 계정 모두 줄이 있으면 **남는 쪽 줄**을 두고(`sent_on` = 둘 중 늦은 날) 원본 줄을 지운다. 원본에만 있으면 옮기되 **끊김**(`broken_at = now()` · `broken_reason = 'token'` · `claimed_at = null`)으로 둔다. 토큰 AAD 가 `km-token|{판}|{user_id}` 라 다른 계정으로 옮긴 암호문은 풀리지 않고, 끊김 없이 옮기면 회차가 그 줄에서 `system:decrypt` 로 **매일** 멈춘다. 끊김이면 회차는 잡지 않고 · 앱은 「다시 연결」을 보이고 · 7일 뒤 정리가 지운다.
23. `kmFinish` 는 시크릿 없음(`no-key`)을 **맨 앞**에서 본다 — 시크릿이 없으면 state 를 풀 키도 없어 env 를 알 수 없다.
24. 2단계 운영 차례: SQL(표 먼저) → 공개 키로 찌르기 → 화면 · 방침 bump · 푸시(문 닫힘) → 라이브 표식 → api 운영 배포 → 시크릿 → 크론 SQL → 운영 스모크 · 보안 점검 → 따로 문 `"test"`. `tools/deploy-fn.py api --prod` 는 작업 트리가 origin/main 과 같은 판만 올리므로 푸시가 api 보다 먼저다(옛 api 는 `kakaoMemoOpen` 을 허용 밖 키로 돌려주어 화면은 닫힘으로 본다).
25. 3단계 설명서 한 줄은 `guide/` 가 아니라 앱 안 📖 `MANUAL` 「매일 묵상」 장(`get steps()` · `km-manual`).
26. 관문 ③ 실패(카카오 SDK 간편로그인) · 관문 ④ 실패(PC 카톡용 JPG 사본) · 「로그인 시 앱 자동 연결」 사용안함(`/v1/user/signup`) · 전용 REST 키 추가 실패(Supabase 가 쓰는 키에 리다이렉트만 더해 함께 쓰기)의 길은 구현 계획에서 만들지 않는다 — 그때는 멈추고 친구와 다시 정한다(새 작은 계획).
27. push_log note 키는 `save-fail` 이 아니라 `savefail` · monitor 는 차단기(`breaker:1`)와 state `no-key` · `tester-read-fail` 줄에도 경보한다.
```

- [ ] **Step 12: 커밋(경로를 하나씩 · Edit 결과를 본 **다음 응답에서**)**

```bash
cd C:/Projects/v2-wt/kakao-memo
git add -- supabase/kakao_memo.sql
git add -- supabase/tests/kakao_memo_rules.dev.sql
git add -- tests/kakao-memo-sql.test.cjs
git add -- tools/preflight.py
git add -- docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md
git diff --cached --stat
```
기대: 파일 **다섯**만(`supabase/kakao_memo.sql` · `supabase/tests/kakao_memo_rules.dev.sql` · `tests/kakao-memo-sql.test.cjs` · `tools/preflight.py` · 스펙). 다른 것이 섞이면 `git reset -- <그 경로>`.

```bash
cd C:/Projects/v2-wt/kakao-memo
git commit -m "feat(kakao-memo): 카톡 묵상 SQL — 표 kakao_memo_links · 잡기 · 연결 · 정리 함수 셋 (RLS · revoke · 개발 먼저 · 문 닫힘)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD | tail -7
```
기대: `5 files changed`. (preflight 전체는 T2 끝에 — 합치기 그물이 T2 까지 빨갛다.)

---

## Task 2: 계정 합치기 — `member_merge.sql` 네 자리 + 본체 · 개발 합치기 시험

**왜:** 사용자에 딸린 새 표는 ① 쓰기 연결 트리거 ② `member_merge_counts` ③ FK 허용 목록 ④ user_id 허용 목록 — **넷과 본체 옮기기를 함께** 더하고 파일을 다시 돌린다. 빠뜨리면 카톡을 켠 분의 계정 합치기가 `merge-unsupported-records` 로 오류도 경보도 없이 멈추고(허용 목록만 넣으면) 줄이 cascade 로 조용히 지워진다(`tests/member-merge-coverage.test.cjs` 가 글자로 잡는다 · preflight 그물 · 기준점 A12 — **T1 과 같은 푸시**에 들어가야 한다). 합치기는 SQL 안이라 카카오를 부르지 않는다.

**Files:**
- Modify: `supabase/member_merge.sql`(네 자리 + 본체 덩이 + 머리 주석 두 줄)
- Create: `supabase/tests/member_merge_kakao.dev.sql`
- Modify: `tests/kakao-memo-sql.test.cjs`(⑦ 더하기)

**Interfaces:**
- Consumes: T1 표 `public.kakao_memo_links`(`user_id` 기본키 · `kakao_id` unique · `broken_at` · `last_ok_at` · `sent_on`) · 선례 `member_merge.sql` 의 `prayer_texts` 덩이 · `supabase/tests/member_merge_prayer.dev.sql`.
- Produces: `admin_merge_members` 가 `kakao_memo_links` 를 다룬다 — 둘 다면 **남는 쪽 줄**을 둔다(`sent_on` = 둘 중 늦은 날) · 원본 줄은 지움 / 원본에만 있으면 옮기되 **끊김**(`broken_at = now()` · `broken_reason = 'token'` · `claimed_at = null` — 토큰 AAD 가 user_id 에 묶여 옮긴 암호문은 api 가 풀지 못한다 · 「스펙과 다른 점」 22) · `to_regclass('public.kakao_memo_links') is not null` 로 감쌈 · `member_merge_counts` 에 `kakao_memo_links` 칸 · 쓰기 연결 트리거(user_id) · 두 허용 목록 · 개발 적용.

- [ ] **Step 1: 기준선 — 합치기 그물이 지금 빨갛다(T1 의 새 표를 모른다)**

```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/member-merge-coverage.test.cjs 2>&1 | grep -E "^ +kakao_memo_links|^# (pass|fail)"
```
기대: `kakao_memo_links(kakao_memo.sql) — 합치기 본체에 없다(옮기지 않는다)` · `… users FK(user_id)가 FK 허용 목록에 없다` · `… user_id 칸이 user_id 허용 목록에 없다` · `# fail 1`.

고치기 **전에**(파일이 아직 origin/main 판일 때) 개발 DB 에 다른 판의 합치기 파일이 들어가 있는지 본다 — `member_merge.sql` 은 통째로 갈아 끼우는 파일이고 개발 DB 는 여러 세션(worktree 여럿)이 함께 쓴다. 다른 세션이 아직 main 에 없는 가지 판(새 표 처리 포함)을 개발에 넣어 두었으면 Step 6 이 그것을 덮어써 그 기능의 개발 합치기를 조용히 멈추게 한다:

```bash
cd C:/Projects/v2-wt/kakao-memo && python tools/sql-applied.py status --dev 2>&1 | grep -F "member_merge.sql"
```
```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-dev" --linked "select left(sha256, 8) as sha, (applied_at at time zone 'Asia/Seoul')::text as kst, applied_by, note from public.schema_applied where file like '%member_merge.sql' order by applied_at desc limit 3"
```
기대: 첫 줄이 「같음」이고, 조회의 **맨 위 줄 시각**이 「같음」 줄에 찍힌 시각과 같다(가장 늦게 넣은 판이 지금 origin/main 판). 「같음」은 「이 지문이 기록 어딘가에 있다」는 뜻이라 그 뒤에 다른 판이 들어갔을 수 있어 조회를 함께 본다. 「바뀜」이거나 맨 위 줄이 다른 지문 · 더 늦은 시각이면 개발 DB 에 다른 판이 들어가 있는 것이다 — **Step 6 에서 덮어쓰기 전에** 그 줄의 note(가지 · 단계 이름)를 친구에게 보이고 묻는다. 「기록 없음」이거나 도구 · 조회가 실패하면 「확인 못 함」이라 보고에 적고 넘어간다.

- [ ] **Step 2: 실패하는 시험 ⑦ — `tests/kakao-memo-sql.test.cjs` 끝에 더한다(Edit)**

찾을 글(⑥ 의 끝 — 한 번만 나온다):
```js
    assert.match(SQL, new RegExp('grant execute on function public\\.' + esc + ' to service_role;'), sig + ' grant');
  }
});
```
바꿀 글:
```js
    assert.match(SQL, new RegExp('grant execute on function public\\.' + esc + ' to service_role;'), sig + ' grant');
  }
});

test('⑦ 기록 합치기(member_merge.sql) — 네 자리 + 본체 · 표가 있을 때만 · 둘 다면 남는 쪽 줄 · 원본에만 있으면 옮기고 끊김', () => {
  const RAWM = read('supabase', 'member_merge.sql');
  const M = strip(RAWM);
  const trig = M.slice(M.indexOf('create or replace function public.redirect_merged_member_write'), M.indexOf('create or replace function public.member_merge_counts'));
  assert.match(trig, /'kakao_memo_links'\] loop[\s\S]*?redirect_merged_member_write\(''user_id''\)/, '① 쓰기 연결 트리거(user_id)');
  const counts = M.slice(M.indexOf('create or replace function public.member_merge_counts'), M.indexOf('create or replace function public.admin_preview_member_merge'));
  assert.match(counts, /'kakao_memo_links'\] loop/, '② member_merge_counts(미리보기 · before/after)');
  const body = M.slice(M.indexOf('create or replace function public.admin_merge_members'));
  assert.match(body, /ref\.tbl::text not in \([^)]*'kakao_memo_links'\) then/, '③ FK 허용 목록');
  assert.match(body, /c\.table_name not in \([^)]*'kakao_memo_links'\)\s+loop/, '④ user_id 허용 목록');
  const at = body.indexOf("if to_regclass('public.kakao_memo_links') is not null then");
  assert.ok(at > 0, '본체에 표가 있을 때만 도는 덩이가 없다');
  assert.ok(at < body.indexOf('delete from public.users where id=s.id'), '원본 사용자를 지우기 전에 옮긴다(아니면 cascade 로 조용히 사라진다)');
  const k = body.slice(at);
  const blk = k.slice(0, k.indexOf('\n  end if;') + 10);
  assert.match(blk, /if exists \(select 1 from public\.kakao_memo_links where user_id=t\.id\) then/, '남는 쪽에 줄이 있는지로 가른다');
  assert.match(blk, /update public\.kakao_memo_links w set sent_on=greatest\(w\.sent_on, l\.sent_on\)/, '둘 다면 보낸 날은 늦은 쪽(한 계정 하루 한 통)');
  assert.ok(blk.includes('delete from public.kakao_memo_links where user_id=s.id;'), '둘 다면 원본 줄을 지운다');
  assert.ok(!blk.includes('delete from public.kakao_memo_links where user_id=t.id;'), '남는 쪽 줄은 지우지 않는다(원본 토큰은 옮겨도 풀리지 않는다)');
  assert.match(blk, /set user_id=t\.id, broken_at=now\(\), broken_reason='token', claimed_at=null/,
    '원본에만 있으면 옮기되 끊김(token) — 토큰 AAD 가 user_id 에 묶여 옮긴 암호문은 api 가 풀지 못한다(system:decrypt 로 매일 회차가 멈추지 않게)');
  assert.doesNotMatch(blk, /kakao\.com|unlink|logout/, 'SQL 안 — 카카오를 부르지 않는다');
  assert.ok(RAWM.includes('kakao_memo.sql (2026-12-24') && RAWM.includes('supabase/tests/member_merge_kakao.dev.sql'), '머리 「실행 순서」 두 줄');
});
```

```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/kakao-memo-sql.test.cjs 2>&1 | grep -E "^not ok|^  error:|^# (pass|fail)"
```
기대: `# pass 6` · `# fail 1`(⑦ — `① 쓰기 연결 트리거(user_id)`).

- [ ] **Step 3: `supabase/member_merge.sql` 여섯 군데를 고친다**(각각 Edit — 찾을 글은 모두 한 번만 나온다 · 작업 트리 파일은 CRLF 지만 Edit 도구는 LF 로 적은 여러 줄 찾을 글도 맞춘다(2026-12-24 검증 — ④ 를 Edit 로 바꿔 봄 · 줄 끝은 CRLF 그대로) · 안 맞으면 줄 하나씩)

  ① **쓰기 연결 트리거 배열**(약 91줄) —
  찾을 글: `'life_devices','life_pins','life_reset_requests','life_contacts','relay_members','prayer_topics','prayer_checkins','prayer_texts'] loop`
  바꿀 글: `'life_devices','life_pins','life_reset_requests','life_contacts','relay_members','prayer_topics','prayer_checkins','prayer_texts','kakao_memo_links'] loop`

  ② **`member_merge_counts` 배열**(약 139줄) —
  찾을 글: `'life_pins','life_devices','life_reset_requests','life_contacts','relay_members','prayer_topics','prayer_checkins','prayer_texts'] loop`
  바꿀 글: `'life_pins','life_devices','life_reset_requests','life_contacts','relay_members','prayer_topics','prayer_checkins','prayer_texts','kakao_memo_links'] loop`

  ③ **FK 허용 목록**(약 278줄) —
  찾을 글: `'relay_groups','relay_members','relay_cells','prayer_topics','prayer_checkins','prayer_texts') then`
  바꿀 글: `'relay_groups','relay_members','relay_cells','prayer_topics','prayer_checkins','prayer_texts','kakao_memo_links') then`

  ④ **user_id 허용 목록**(약 292~293줄) —
  찾을 글:
```sql
'relay_members','prayer_topics','prayer_checkins','prayer_texts')
  loop
```
  바꿀 글:
```sql
'relay_members','prayer_topics','prayer_checkins','prayer_texts','kakao_memo_links')
  loop
```

  ⑤ **본체 덩이** — 기도문(prayer_texts) 덩이가 끝나고 「로그/게시물/신청/구독은 …」 주석이 시작하는 자리(약 540줄) —
  찾을 글:
```sql
    delete from public.prayer_texts where user_id=s.id;
  end if;
  -- 로그/게시물/신청/구독은 행을 삭제하거나 다시 생성하지 않고 소유자만 옮긴다.
```
  바꿀 글:
```sql
    delete from public.prayer_texts where user_id=s.id;
  end if;
  -- 카톡으로 묵상 받기(2026-12-24 · kakao_memo.sql) — kakao_memo_links 는 한 사람 한 줄(user_id 기본키) · kakao_id 도 unique.
  --   ⚠️ 토큰 암호문은 user_id 에 묶여 있다(AAD km-token|{판}|{user_id}) — 다른 계정으로 옮긴 줄은 api 가 풀지 못해(system:decrypt) 매일 회차가 멈춘다.
  --   그래서 둘 다 있으면 남는 쪽 줄을 두고 원본 줄을 지운다(보낸 날 sent_on 은 둘 중 늦은 날 — 합친 계정이 그날 두 통을 받지 않게).
  --   남는 쪽에 없으면 원본 줄을 옮기되 끊김(token)으로 둔다 — 회차는 끊긴 줄을 잡지 않고 · 앱은 「다시 연결」을 보이고 · 7일 뒤 정리가 지운다.
  --   (옮기지 않으면 원본 사용자를 지울 때 cascade 로 조용히 사라져 「다시 연결」도 못 보인다.) SQL 안이라 카카오를 부르지 않는다 — 지운 쪽의
  --   talk_message 동의는 카카오에 남지만 토큰이 없어 보내지 못한다(⚠️ 카카오 연결 끊기는 어디서도 부르지 않는다).
  if to_regclass('public.kakao_memo_links') is not null then
    if exists (select 1 from public.kakao_memo_links where user_id=t.id) then
      update public.kakao_memo_links w set sent_on=greatest(w.sent_on, l.sent_on), updated_at=now()
        from public.kakao_memo_links l where w.user_id=t.id and l.user_id=s.id;
      delete from public.kakao_memo_links where user_id=s.id;
    else
      update public.kakao_memo_links set user_id=t.id, broken_at=now(), broken_reason='token', claimed_at=null, updated_at=now() where user_id=s.id;
    end if;
  end if;
  -- 로그/게시물/신청/구독은 행을 삭제하거나 다시 생성하지 않고 소유자만 옮긴다.
```

  ⑥ **머리 주석 두 줄** —
  찾을 글: `· 기도문 prayer_texts).`
  바꿀 글: `· 기도문 prayer_texts) · kakao_memo.sql (2026-12-24 · 카톡으로 묵상 받기).`

  찾을 글: `활성 20 을 넘긴 합치기 — 2026-12-21 · 12-22)`
  바꿀 글(줄 끝에 이어 다음 줄을 더한다):
```sql
활성 20 을 넘긴 합치기 — 2026-12-21 · 12-22)
--      supabase/tests/member_merge_kakao.dev.sql             (카톡 묵상 연결 · 원본에만 있으면 옮기고 끊김 · 둘 다면 남는 쪽 · 보낸 날은 늦은 날 · 합친 뒤 옛 번호로 온 쓰기 — 2026-12-24)
```

- [ ] **Step 4: 글자 시험 둘이 통과하는지 · preflight 전체**

```bash
cd C:/Projects/v2-wt/kakao-memo
node --test tests/kakao-memo-sql.test.cjs 2>&1 | grep -E "^not ok|^# (pass|fail)"
node --test tests/member-merge-coverage.test.cjs 2>&1 | grep -E "^not ok|^# (pass|fail)"
python tools/preflight.py 2>&1 | tail -3
```
기대: `# pass 7` `# fail 0` · 합치기 그물 `# fail 0` · preflight `모두 통과 — 배포해도 된다.`(실패하면 그 줄을 읽는다 — 내 파일이 아니면 고치지 말고 보고).

(선택 · 준비물이 있으면 — preflight 밖) 메모리 Postgres 로 합치기 파일이 통째로 실리는지 본다. 개발 · 운영 DB 를 부르지 않는다:
```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
[ -d "$SP/pgl/node_modules/@electric-sql/pglite" ] || npm install --prefix "$SP/pgl" --no-package-lock --no-audit --no-fund @electric-sql/pglite@0.3.14 typescript@5.9.3 jsdom@26.1.0
cd C:/Projects/v2-wt/kakao-memo && NODE_PATH="$SP/pgl/node_modules" node --test tests/member-merge.test.cjs 2>&1 | grep -E "^not ok|^  error:|^# (pass|fail)"
```
기대: `# pass 7` · `# fail 2` — 떨어지는 둘(`embedVoyage is not defined` · `admin-members.html` 없음)은 origin/main `0275b22a` 에서도 똑같이 떨어진다(이 작업과 무관 · 고치지 않는다). 셋째가 떨어지면 내 고침이 합치기 파일을 깨뜨린 것이다.

- [ ] **Step 5: 개발 합치기 시험을 쓴다 — `supabase/tests/member_merge_kakao.dev.sql`**(한글이 들어 있다 — `-f` 로만)

```sql
-- 💬 카톡 묵상 × 기록 합치기 — **개발에서만**(BEGIN … ROLLBACK). 결과에 「통과」 한 줄이 나오면 끝.
-- ⚠️ 이 저장소는 공개입니다 — 아래 이름 · 카카오 번호 · 토큰 글은 모두 가상입니다. 한글이 든 SQL 은 명령줄에 붙이지 말고 -f 로만 돌린다.
--   ⓪ kakao_memo_links 에 쓰기 연결 트리거가 붙어 있다(kakao_memo.sql 뒤에 member_merge.sql 을 다시 돌렸는가)
--   ① 원본에만 줄 → 남는 쪽으로 옮기되 끊김(token · 토큰 AAD 가 user_id 에 묶여 새 번호로는 풀리지 않는다) · 카카오 번호 · 토큰 · 보낸 날은 그대로 · 잡기에 안 잡힘 · before/after 기록 수
--   ② 둘 다 · 원본이 더 늦게 갱신됐어도 → 남는 쪽 줄을 남긴다 · 보낸 날은 둘 중 늦은 날(원본의 오늘) · 원본 줄은 없다 · 기록 수
--   ③ 둘 다 · 원본은 끊김 → 남는 쪽 줄(끊김 없음 그대로)
--   ④ 둘 다 · last_ok_at 이 같다 → 남는 쪽 줄
--   ⑤ 남는 쪽에만 줄 → 그대로
--   ⑥ 합친 뒤 옛 번호(원본)로 온 쓰기 → 남는 번호로 간다(쓰기 연결 트리거)
-- 개발 연결 확인: users 가 200명이 넘으면 운영으로 보고 멈춘다.
begin;
do $check$
declare
  tag text := upper(left(md5(random()::text || clock_timestamp()::text), 6));
  base bigint := 9000000000 + (floor(random() * 900000000))::bigint;   -- 가상 카카오 번호(개발의 진짜 연결과 겹치지 않게 큰 수)
  ids uuid[] := array[]::uuid[]; ks text[] := array[]::text[]; u uuid; k text;
  n int; r jsonb; x record;
  today date := (now() at time zone 'Asia/Seoul')::date;
begin
  select count(*) into n from public.users;
  if n > 200 then raise exception 'member_merge_kakao: users 가 %명 — 운영으로 보여 멈춥니다.', n; end if;
  if to_regclass('public.kakao_memo_links') is null then raise exception 'member_merge_kakao: kakao_memo.sql 을 먼저 돌리세요.'; end if;
  if not exists (select 1 from pg_trigger where tgrelid = 'public.kakao_memo_links'::regclass and tgname = 'redirect_merged_member_write') then
    raise exception '⓪ kakao_memo_links 에 쓰기 연결 트리거가 없습니다 — kakao_memo.sql 뒤에 member_merge.sql 을 다시 돌리세요.';
  end if;

  -- 가상 계정 열(쌍: 1→2 · 3→4 · 5→6 · 7→8 · 9→10 — 원본 → 남는 쪽)
  for i in 1..10 loop
    k := '교구|카톡합치기점검|0|||가상' || i || tag;
    insert into public.users(type, gu, mok, name, identity_key) values ('교구', '카톡합치기점검', '0', '가상' || i || tag, k) returning id into u;
    ids := ids || u; ks := ks || k;
  end loop;

  -- ① 원본에만 줄
  insert into public.kakao_memo_links(user_id, kakao_id, token_enc, token_iv, key_ver, sent_on, claimed_at) values (ids[1], base + 1, 'enc1', 'iv1', 1, today - 1, now() - interval '1 minute');   -- 잡힌 채 — 옮기면 claimed_at 을 비워야
  r := public.admin_merge_members(ids[1], ids[2], ks[1], ks[2], '개발 점검 — 카톡 묵상 한쪽(되돌림)');
  if (r->>'ok')::boolean is not true then raise exception '① 합치기: %', r; end if;
  select * into x from public.kakao_memo_links where user_id = ids[2];
  if not found or x.kakao_id <> base + 1 or x.token_enc <> 'enc1' or x.token_iv <> 'iv1' or x.sent_on is distinct from today - 1 then
    raise exception '① 원본 줄이 남는 쪽으로 옮겨져야(카카오 번호 · 토큰 · 보낸 날 그대로)'; end if;
  if x.broken_at is null or x.broken_reason is distinct from 'token' or x.claimed_at is not null then
    raise exception '① 옮긴 줄은 끊김(token)이어야 — 토큰 AAD 가 user_id 에 묶여 새 번호로는 풀리지 않는다'; end if;
  if coalesce(cardinality(public.kakao_memo_claim(today, 10, false, array[ids[2]])), 0) <> 0 then
    raise exception '① 끊긴 줄이 잡기에 잡혔다(회차가 system:decrypt 로 멈춘다)'; end if;
  if exists (select 1 from public.kakao_memo_links where user_id = ids[1]) then raise exception '① 원본 번호 줄이 남았다'; end if;
  if (r->'before_counts'->'source'->>'kakao_memo_links')::int <> 1 or (r->'before_counts'->'target'->>'kakao_memo_links')::int <> 0
     or (r->'after_counts'->>'kakao_memo_links')::int <> 1 then raise exception '① 기록 수(미리보기 · before/after): %', r; end if;

  -- ② 둘 다 · 원본이 더 늦게 갱신됐어도 → 남는 쪽 줄 · 보낸 날은 늦은 날(원본의 오늘 — greatest 가 실제로 도는지 보려고 원본 쪽을 늦게)
  insert into public.kakao_memo_links(user_id, kakao_id, token_enc, token_iv, sent_on, last_ok_at) values
    (ids[3], base + 3, 'enc3', 'iv3', today, now() - interval '1 hour'),
    (ids[4], base + 4, 'enc4', 'iv4', today - 5, now() - interval '2 days');
  r := public.admin_merge_members(ids[3], ids[4], ks[3], ks[4], '개발 점검 — 카톡 묵상 둘 다(되돌림)');
  if (r->>'ok')::boolean is not true then raise exception '② 합치기: %', r; end if;
  if (select count(*) from public.kakao_memo_links where user_id in (ids[3], ids[4])) <> 1 then raise exception '② 한 줄만 남아야'; end if;
  select * into x from public.kakao_memo_links where user_id = ids[4];
  if not found or x.kakao_id <> base + 4 or x.token_iv <> 'iv4' or x.broken_at is not null then raise exception '② 남는 쪽 줄(끊김 없음)을 남겨야 — 원본 토큰은 옮겨도 풀리지 않는다'; end if;
  if x.sent_on is distinct from today then raise exception '② 보낸 날은 둘 중 늦은 날(오늘)이어야: %', x.sent_on; end if;
  if exists (select 1 from public.kakao_memo_links where kakao_id = base + 3) then raise exception '② 원본 줄이 남았다'; end if;
  if (r->'before_counts'->'source'->>'kakao_memo_links')::int <> 1 or (r->'before_counts'->'target'->>'kakao_memo_links')::int <> 1
     or (r->'after_counts'->>'kakao_memo_links')::int <> 1 then raise exception '② 기록 수: %', r; end if;

  -- ③ 둘 다 · 원본이 더 늦지만 끊김 → 남는 쪽 줄
  insert into public.kakao_memo_links(user_id, kakao_id, token_enc, token_iv, last_ok_at, broken_at, broken_reason) values
    (ids[5], base + 5, 'enc5', 'iv5', now(), now() - interval '1 day', 'token');
  insert into public.kakao_memo_links(user_id, kakao_id, token_enc, token_iv, last_ok_at) values
    (ids[6], base + 6, 'enc6', 'iv6', now() - interval '3 days');
  r := public.admin_merge_members(ids[5], ids[6], ks[5], ks[6], '개발 점검 — 카톡 묵상 끊긴 원본(되돌림)');
  if (r->>'ok')::boolean is not true then raise exception '③ 합치기: %', r; end if;
  select * into x from public.kakao_memo_links where user_id = ids[6];
  if not found or x.kakao_id <> base + 6 or x.broken_at is not null then raise exception '③ 끊긴 원본 대신 남는 쪽 줄을 남겨야'; end if;
  if exists (select 1 from public.kakao_memo_links where kakao_id = base + 5) then raise exception '③ 끊긴 원본 줄이 남았다'; end if;

  -- ④ 둘 다 · 끊김 없음 · last_ok_at 이 같다(둘 다 now()) → 남는 쪽 줄
  insert into public.kakao_memo_links(user_id, kakao_id, token_enc, token_iv) values
    (ids[7], base + 7, 'enc7', 'iv7'),
    (ids[8], base + 8, 'enc8', 'iv8');
  r := public.admin_merge_members(ids[7], ids[8], ks[7], ks[8], '개발 점검 — 카톡 묵상 같은 때(되돌림)');
  if (r->>'ok')::boolean is not true then raise exception '④ 합치기: %', r; end if;
  if (select kakao_id from public.kakao_memo_links where user_id = ids[8]) is distinct from base + 8 then raise exception '④ 둘 다면 남는 쪽 줄을 남겨야'; end if;
  if exists (select 1 from public.kakao_memo_links where kakao_id = base + 7) then raise exception '④ 원본 줄이 남았다'; end if;

  -- ⑤ 남는 쪽에만 줄 → 그대로
  insert into public.kakao_memo_links(user_id, kakao_id, token_enc, token_iv, sent_on) values (ids[10], base + 10, 'enc10', 'iv10', today - 3);
  r := public.admin_merge_members(ids[9], ids[10], ks[9], ks[10], '개발 점검 — 카톡 묵상 남는 쪽만(되돌림)');
  if (r->>'ok')::boolean is not true then raise exception '⑤ 합치기: %', r; end if;
  select * into x from public.kakao_memo_links where user_id = ids[10];
  if not found or x.kakao_id <> base + 10 or x.token_iv <> 'iv10' or x.sent_on is distinct from today - 3 then raise exception '⑤ 남는 쪽 줄이 그대로여야'; end if;

  -- ⑥ 합친 뒤 옛 번호(ids[9])로 온 쓰기 → 남는 번호(ids[10])로 (트리거가 없으면 지운 계정을 가리켜 FK 오류로 멈춘다)
  delete from public.kakao_memo_links where user_id = ids[10];
  insert into public.kakao_memo_links(user_id, kakao_id, token_enc, token_iv) values (ids[9], base + 99, 'enc99', 'iv99');
  if not exists (select 1 from public.kakao_memo_links where user_id = ids[10] and kakao_id = base + 99) then
    raise exception '⑥ 옛 번호로 온 쓰기가 남는 번호로 가지 않았다'; end if;
end $check$;
rollback;
select '통과 — member_merge_kakao' as result;
```

- [ ] **Step 6: 개발에 합치기 파일을 **다시** 돌리고 시험한다**

```bash
cd C:/Projects/v2-wt/kakao-memo
git fetch origin
git log --oneline HEAD..origin/main -- supabase/member_merge.sql   # 비어야 한다 — 가지를 딴 뒤 origin 에 들어온 합치기 판이 없다
git diff --stat -- supabase/member_merge.sql                       # 내 고침뿐(아직 커밋 전)
```
기대: `git log` 는 **빈 출력** · `git diff --stat` 은 `supabase/member_merge.sql | 26 +++++++++++++++++++++-----` · `1 file changed, 21 insertions(+), 5 deletions(-)`(①~④ 한 줄씩 바꿈 4 · ⑥ 한 줄 바꿈 + 한 줄 더함 · ⑤ 새 줄 15). ⚠️ `member_merge.sql` 은 통째로 갈아 끼우는 파일이다(옛 사본이 이기면 다른 기능의 합치기가 멈춘다 · 파일 머리 3~5줄) — `git log` 에 커밋이 나오면 **여기서 DB 에 돌리지 않는다**: Step 7 의 커밋을 먼저 하고(커밋 안 한 고침이 있으면 `git rebase` 가 거절한다) `git rebase origin/main`(충돌 나면 두 판의 표 목록을 모두 살린다) → Step 4 의 글자 시험 둘을 다시 → 이 Step 으로 돌아온다.

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-dev" --linked "select count(*) as users from users"
supabase db query --workdir "$SP/supa-dev" --linked -f "C:/Projects/v2-wt/kakao-memo/supabase/member_merge.sql"
supabase db query --workdir "$SP/supa-dev" --linked -f "C:/Projects/v2-wt/kakao-memo/supabase/tests/member_merge_kakao.dev.sql"
```
기대: users 스물 남짓(개발 — 사백이 넘으면 멈춘다) · 합치기 파일 오류 없음 · 마지막에 `통과 — member_merge_kakao`.

통과하면 이전 합치기 시험도 한 번씩 돌려 깨지 않았는지 본다:

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
for F in consents requests_devices edu duty relay prayer; do
  supabase db query --workdir "$SP/supa-dev" --linked -f "C:/Projects/v2-wt/kakao-memo/supabase/tests/member_merge_$F.dev.sql" 2>&1 | tail -2
done
```
기대: 각각 「통과」(릴레이는 룻기 본문이 개발에 있어야 한다 — 없으면 `member_merge_relay` 만 「룻기 본문이 없습니다」로 멈추는 것이 정상이니 그 한 줄만 보고에 적는다).

- [ ] **Step 7: 적용 기록 + 커밋(경로를 하나씩 · Edit 결과를 본 다음 응답에서 · Step 6 에서 rebase 때문에 먼저 커밋했으면 적용 기록만)**

```bash
cd C:/Projects/v2-wt/kakao-memo
python tools/sql-applied.py record supabase/member_merge.sql --dev --note "카톡 묵상 T2"
git add -- supabase/member_merge.sql
git add -- supabase/tests/member_merge_kakao.dev.sql
git add -- tests/kakao-memo-sql.test.cjs
git diff --cached --stat
```
기대: 파일 **셋**만. 다른 것이 섞이면 `git reset -- <그 경로>`.

```bash
cd C:/Projects/v2-wt/kakao-memo
git commit -m "feat(kakao-memo): 계정 합치기에 카톡 묵상 연결 — 둘 다면 남는 쪽 · 원본에만 있으면 옮기고 끊김(토큰은 user_id 에 묶임) · 허용 목록 둘 · 기록 수 · 쓰기 연결 + 개발 합치기 시험

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD | tail -5
```
기대: `3 files changed`.

---

## Task 3: 크론 SQL 파일(운영 전용) · Vault 키를 읽는 작업 수 「아홉 → 열하나」

**왜:** 매일 KST 05:00 · 05:20 에 api 의 내부 액션을 부르는 것은 pg_cron + pg_net 이고, 둘은 **운영에만** 있다(개발은 손으로 부른다 — T15 · T22). 둘째 회차는 첫 회차가 일시 오류로 빗나간 날을 덮는다(같은 분께 두 통은 `kakao_memo_claim` 이 막는다). 키는 아침 알림과 같은 Vault 이름(`edu_remind_service_key`)을 읽어 명령 · 파일에 암호가 없다. 그 이름을 읽는 작업 수가 다섯 파일 여섯 자리에 「아홉」으로 적혀 있다 — 크론 둘을 더해 「열하나」로 고쳐 두지 않으면 서비스 키를 바꾸는 날 카톡 크론만 조용히 `unauthorized` 로 멈춘다(스펙과 다른 점 9). 이 Task 는 **파일만** 만든다 — 운영 적용은 T24.

**Files:**
- Create: `supabase/kakao_memo_cron.sql`
- Modify: `tests/kakao-memo-sql.test.cjs`(⑧ · ⑨ 더하기)
- Modify(주석 · 문서만): `supabase/duty_remind_cron.sql:13-14` · `supabase/edu_remind_cron.sql:16-18 · 63-64` · `supabase/monitor_watch_cron.sql:12-13` · `supabase/push_report_cron.sql:32` · `docs/notes/security-check.md:88`

**Interfaces:**
- Consumes: 이름표 「크론」(`kakao-memo-5` `'0 20 * * *'` run `"a"` · `kakao-memo-5b` `'20 20 * * *'` run `"b"`) · 액션 `internalKakaoMemoDaily`(T13 이 `case` 로 받고 감싸개 첫 줄에서 `x-internal-key` 를 `sameSecret` 으로 본다 · T12 `kmDaily` 가 `b.run` 을 읽는다 — 모르는 값은 `"a"`) · 선례 `supabase/duty_remind_cron.sql`.
- Produces: `supabase/kakao_memo_cron.sql` — pg_cron · pg_net 이 없으면 알리기만(개발) · 주소 자리표 `YOUR_API_URL` 과 꼴 검사 · Vault `edu_remind_service_key` 검사 · `unschedule` 뒤 `schedule` 둘(본문 `jsonb_build_object('action','internalKakaoMemoDaily','run','a'|'b')` · `timeout_milliseconds := 120000`) · 확인 · 해제 주석. 다섯 파일 여섯 자리 「열하나」(카톡 크론 이름 포함).

- [ ] **Step 1: 실패하는 시험 ⑧ ⑨ — `tests/kakao-memo-sql.test.cjs` 끝에 더한다(Edit)**

찾을 글(⑦ 의 끝 — 한 번만 나온다):
```js
  assert.ok(RAWM.includes('kakao_memo.sql (2026-12-24') && RAWM.includes('supabase/tests/member_merge_kakao.dev.sql'), '머리 「실행 순서」 두 줄');
});
```
바꿀 글:
```js
  assert.ok(RAWM.includes('kakao_memo.sql (2026-12-24') && RAWM.includes('supabase/tests/member_merge_kakao.dev.sql'), '머리 「실행 순서」 두 줄');
});

test('⑧ 크론 SQL(kakao_memo_cron.sql · 운영 전용) — 두 작업 · 시각 · 액션 · 회차 · Vault 이름 · 자리표 주소 · 키 없음 · 개발이면 알리기만', () => {
  const c = read('supabase', 'kakao_memo_cron.sql');
  const code = strip(c);
  assert.ok(c.includes("v_url text := 'YOUR_API_URL';"), '주소는 자리표로 커밋');
  assert.ok(!/sb_secret_|sb_publishable_|eyJ[A-Za-z0-9_-]{10,}/.test(c), '키 모양이 없다');
  assert.ok(!/v_key|YOUR_SERVICE_ROLE_KEY/.test(code), '키 자리표 · 변수가 없다(키는 Vault)');
  const iUn = c.indexOf("perform cron.unschedule(jobid) from cron.job where jobname in ('kakao-memo-5', 'kakao-memo-5b');");
  const iA = c.indexOf("perform cron.schedule('kakao-memo-5', '0 20 * * *',");
  const iB = c.indexOf("perform cron.schedule('kakao-memo-5b', '20 20 * * *',");
  assert.ok(iUn > 0 && iUn < iA && iA < iB, '지우고 다시 건다 — 20:00 · 20:20 UTC = 05:00 · 05:20 KST');
  const iNotice = c.indexOf('raise notice');
  assert.ok(c.indexOf("extname = 'pg_cron'") < iNotice && c.indexOf("extname = 'pg_net'") < iNotice && iNotice < iUn, 'pg_cron · pg_net 이 없으면(개발) 알리기만');
  assert.match(c, /raise notice '[^']*';\s+return;/, '알린 뒤 아무것도 걸지 않고 끝난다');
  const iNoKey = c.indexOf("raise exception 'Vault 에 edu_remind_service_key");
  assert.ok(iNotice < iNoKey && iNoKey < iUn && c.slice(c.lastIndexOf('if not exists', iNoKey), iNoKey).includes("from vault.decrypted_secrets where name = 'edu_remind_service_key'"),
    'Vault 에 그 이름이 없으면 걸지 않고 멈춘다(개발은 그 전에 알리고 끝)');
  assert.ok(c.indexOf("raise exception 'YOUR_API_URL") > 0 && c.indexOf("raise exception 'YOUR_API_URL") < iUn, '주소 자리표 그대로면 멈춘다');
  const cmds = c.split('format($cmd$').slice(1).map((x) => x.slice(0, x.indexOf('$cmd$, v_url))')));
  assert.equal(cmds.length, 2, '명령은 둘(05:00 · 05:20)');
  [['a', cmds[0]], ['b', cmds[1]]].forEach(([run, cmd]) => {
    assert.ok(cmd.includes("'x-internal-key',(select decrypted_secret from vault.decrypted_secrets where name = 'edu_remind_service_key'))"),
      '명령은 돌 때마다 Vault 에서 이름으로 읽는다(키를 명령에 박지 않는다) — ' + run);
    assert.ok(cmd.includes("body := jsonb_build_object('action','internalKakaoMemoDaily','run','" + run + "')"), '액션 · 회차 ' + run);
    assert.ok(cmd.includes('timeout_milliseconds := 120000'), '응답이 net._http_response 에 남게(회차 한도 100초보다 길게) — ' + run);
    assert.equal((cmd.match(/%L/g) || []).length, 1, '명령에 끼우는 값은 주소 하나뿐 — ' + run);
  });
  assert.ok(!/'daily'|sendPush|latestVerse|dailyPushContent|INTERNAL_CRON_OK|cronOnly/.test(code), '아침 알림 · latestVerse · cronOnly 와 무관');
});

test('⑨ Vault 키(edu_remind_service_key)를 읽는 작업 수 — 다섯 파일 여섯 자리 + 새 크론 파일이 「열하나」 · 카톡 크론 이름이 적혀 있다', () => {
  const files = [
    ['supabase', 'duty_remind_cron.sql'], ['supabase', 'edu_remind_cron.sql'], ['supabase', 'monitor_watch_cron.sql'],
    ['supabase', 'push_report_cron.sql'], ['docs', 'notes', 'security-check.md'], ['supabase', 'kakao_memo_cron.sql'],
  ];
  for (const f of files) {
    const t = read(...f);
    const name = f.join('/');
    assert.ok(!t.includes('아홉'), name + ' 에 「아홉」이 남았다 — 크론 둘을 더해 「열하나」');
    assert.ok(t.includes('열하나'), name + ' 에 「열하나」가 없다');
    assert.ok(t.includes('kakao-memo-5'), name + ' 에 카톡 크론 이름이 없다(서비스 키를 바꾸는 날 빠뜨리지 않게)');
  }
  const edu = read('supabase', 'edu_remind_cron.sql');
  assert.equal(edu.split('열하나').length - 1 >= 3, true, 'edu_remind_cron.sql 은 두 자리(머리 · 해제) 모두');
});
```

```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/kakao-memo-sql.test.cjs 2>&1 | grep -E "^not ok|^  error:|^# (pass|fail)"
```
기대: `# pass 7` · `# fail 2`(⑧ `ENOENT … kakao_memo_cron.sql` · ⑨ `supabase/duty_remind_cron.sql 에 「아홉」이 남았다`).

- [ ] **Step 2: `supabase/kakao_memo_cron.sql` 을 쓴다**

```sql
-- 💬 카톡으로 묵상 받기 — 매일 회차 크론(2026-12-24 · 설계 docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md 「크론 · 기록 · 감시」) — pg_cron + pg_net
-- ⚠️ **운영 전용** — 개발 DB(ktpwthwqzgcqcrmsafdo)에는 pg_cron · pg_net 이 없다(이 파일은 걸지 않고 알리기만 한다). 개발 회차는 api 의
--   internalKakaoMemoDaily 를 서비스 키로 손으로 부른다(계획 T15 · T22). 운영 적용은 계획 T24 — **표(kakao_memo.sql) · api 운영 배포 · 시크릿 뒤에**.
-- 매일 20:00 · 20:20 UTC = 05:00 · 05:20 KST 에 성경암송 api 의 내부 액션 internalKakaoMemoDaily 를 부른다(본문 run "a" · "b" — push_log note 의 run:).
--   두 번 거는 까닭: 첫 회차가 그 순간의 일시 오류(배포 중 · api 5xx · 시간 한도)로 다 못 보내면 그날 카드가 통째로 없다 — 다시 부르는 주체가 없어서다.
--   같은 분께 두 통 가지는 않는다(kakao_memo_claim — 오늘 보낸 줄(sent_on) · 10분 안에 잡힌 줄은 둘째 회차가 건너뛴다).
-- 무엇을 고르고 무엇을 보내는지는 api(supabase/functions/api/kakao-memo.ts kmDaily) 한 곳 — 여기는 부르기만 한다.
--   문(app_config kakaoMemoOpen)이 닫혀 있거나 묵상이 준비 중이면 api 가 아무에게도 보내지 않는다(정리만 하고 push_log 'kakao-daily' 한 줄 · state 칸).
--
-- ⚠️ 이 저장소는 공개(public)입니다 — 키를 이 파일(이나 그 사본)에 적지 않는다.
-- 키는 Vault 에 둔다 — 아침 알림(push_report_cron.sql) · 교육 · 당번 전날 알림과 **같은 비밀 이름**(edu_remind_service_key)을 읽는다:
--   모두 같은 api 의 같은 문(x-internal-key = 그 프로젝트 api 가 보는 SUPABASE_SERVICE_ROLE_KEY)을 지나므로 키가 하나면 된다(로테이션도 한 번).
--   ⚠️ 이 이름을 읽는 작업은 **열하나**다(2026-12-24 부터): kakao-memo-5 · kakao-memo-5b(이 파일) · duty-remind · edu-first-day-remind · monitor-watch ·
--      push_report_cron.sql 의 여섯(아침 알림 넷 daily-push-5~8 · 주일 말씀 weekly-verse-push · 주간 리포트 weekly-report-email)
--      — 지우거나 틀린 값으로 바꾸면 열하나가 함께 조용히 멈춘다(지우는 조건은 edu_remind_cron.sql 「해제」).
--   · 그 이름이 Vault 에 없으면 이 파일은 아무것도 걸지 않고 멈춘다(다시 돌려도 안전) — 먼저 edu_remind_cron.sql 머리말대로 넣는다.
--   · 키 확인은 api 의 감싸개 internalKakaoMemoDaily 첫 줄(sameSecret)이 한다 — INTERNAL_CRON_OK · cronOnly 에는 넣지 않았다.
-- 주소(YOUR_API_URL)는 자리표다 — 돌릴 때 그 프로젝트의 api 주소로 바꾼 사본으로 돌린다(키가 아니라 비밀은 아니다 · 박아 두지 않는 것은
--   개발에 돌렸다가 운영 api 를 부르는 일이 없게). 운영 https://xnomlgydifiqiybervtf.supabase.co/functions/v1/api — 꼴이 아니면 멈춘다.
-- timeout_milliseconds 120000 — 회차는 최대 100초(KM_RUN_BUDGET_MS) 돈다. pg_net 의 기본 기다림(몇 초)이면 회차는 끝까지 돌아도
--   net._http_response 에 「시간 초과」로 남아 아래 「지난 실행」 확인이 헷갈린다.
-- 다시 돌려도 안전 — 같은 이름의 작업을 먼저 지우고(unschedule) 다시 건다(schedule).
-- 작업 이름 kakao-memo-5 · kakao-memo-5b — 다른 작업(daily-push-5~8 · weekly-verse-push · weekly-report-email · duty-remind · edu-first-day-remind ·
--   monitor-watch · board-reports-purge · sermon-answer-reports-purge · ministry-phone-expire …)과 겹치지 않는다.
do $$
declare
  v_url text := 'YOUR_API_URL';
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron') or not exists (select 1 from pg_extension where extname = 'pg_net') then
    raise notice 'pg_cron·pg_net 이 없어 카톡 묵상 작업(kakao-memo-5 · kakao-memo-5b)을 걸지 않았습니다 — 개발이면 정상입니다. api internalKakaoMemoDaily 를 서비스 키로 부르면 같은 일을 합니다.';
    return;
  end if;
  if v_url !~ '^https://[a-z0-9]{20}\.supabase\.co/functions/v1/api$' then
    raise exception 'YOUR_API_URL 을 그 프로젝트의 api 주소로 바꾼 사본으로 돌리세요(아무것도 걸지 않았습니다)';
  end if;
  if not exists (select 1 from pg_extension where extname = 'supabase_vault') then
    raise exception 'Vault(supabase_vault)가 없어 키를 둘 곳이 없습니다(아무것도 걸지 않았습니다)';
  end if;
  -- 키가 Vault 에 그 이름으로 있는지 · 빈 값 · 자리표 그대로 넣은 것은 막는다(길이 · 빈칸만 본다 · 값은 어디에도 찍지 않는다)
  if not exists (select 1 from vault.decrypted_secrets where name = 'edu_remind_service_key'
                   and length(coalesce(decrypted_secret, '')) >= 30 and decrypted_secret !~ '\s') then
    raise exception 'Vault 에 edu_remind_service_key 가 없습니다(또는 비었습니다) — edu_remind_cron.sql 머리말대로 먼저 넣으세요(아무것도 걸지 않았습니다)';
  end if;
  perform cron.unschedule(jobid) from cron.job where jobname in ('kakao-memo-5', 'kakao-memo-5b');
  perform cron.schedule('kakao-memo-5', '0 20 * * *',   -- 20:00 UTC = 05:00 KST(매일 · 첫 회차 run a)
    format($cmd$select net.http_post(
    url := %L,
    headers := jsonb_build_object('Content-Type','application/json',
      'x-internal-key',(select decrypted_secret from vault.decrypted_secrets where name = 'edu_remind_service_key')),
    body := jsonb_build_object('action','internalKakaoMemoDaily','run','a'),
    timeout_milliseconds := 120000
  )$cmd$, v_url));
  perform cron.schedule('kakao-memo-5b', '20 20 * * *',   -- 20:20 UTC = 05:20 KST(둘째 회차 run b — 첫 회차가 빗나갔거나 시간이 다해 남은 분)
    format($cmd$select net.http_post(
    url := %L,
    headers := jsonb_build_object('Content-Type','application/json',
      'x-internal-key',(select decrypted_secret from vault.decrypted_secrets where name = 'edu_remind_service_key')),
    body := jsonb_build_object('action','internalKakaoMemoDaily','run','b'),
    timeout_milliseconds := 120000
  )$cmd$, v_url));
end $$;

-- 확인(키는 찍지 않는다 — 명령에 키가 없어야 한다):
--   select jobname, schedule, active, position('vault.decrypted_secrets' in command) > 0 as reads_vault
--     from cron.job where jobname in ('kakao-memo-5', 'kakao-memo-5b') order by jobname;
-- 지난 실행:  select j.jobname, d.status, d.return_message, d.start_time from cron.job_run_details d join cron.job j on j.jobid = d.jobid
--               where j.jobname in ('kakao-memo-5', 'kakao-memo-5b') order by d.start_time desc limit 6;
--            (크론은 net.http_post 를 넣기만 하면 succeeded 다 — 키가 틀려 api 가 unauthorized 를 준 것은 아래 push_log 줄이 없는 것으로 안다)
--            api 응답:  select id, status_code, left(content, 200) as content from net._http_response order by id desc limit 4;
--                      (content 는 {ok, run, state, total, sent, failed, note} — user_id · 토큰이 없다)
-- 보낸 기록:  select sent_at, title, sent, failed, total, ok, note from push_log where mode = 'kakao-daily' order by sent_at desc limit 10;
--            (회차마다 한 줄 — 문이 닫혀 있어도 · 묵상이 준비 중이어도 state 와 함께 남는다 · note 꼴은 kakao-memo.ts kmRunNote ·
--             monitor 가 매일 07:12 에 그날 줄들을 모아 본다 — kmMonitorProblems)
-- 해제:      select cron.unschedule('kakao-memo-5'); select cron.unschedule('kakao-memo-5b');
--            ⚠️ Vault 의 edu_remind_service_key 는 지우지 않는다(다른 작업들이 읽는다 — edu_remind_cron.sql 「해제」).
--            거두는 법 전체(문 닫기 → internalKakaoMemoPurge {all:true} → 크론 내리기 → 시크릿 지우기)는 docs/notes/kakao-memo.md.
```

- [ ] **Step 3: 다섯 파일 여섯 자리를 「열하나」로(주석 · 문서만 — Edit · 찾을 글은 각 파일에서 한 번만 나온다)**

  ① `supabase/duty_remind_cron.sql`(13~14줄) — 찾을 글:
```sql
--   ⚠️ 이 이름을 읽는 작업은 **아홉**이다(2026-10-12 부터): duty-remind · edu-first-day-remind · monitor-watch · push_report_cron.sql 의 여섯
--      (아침 알림 넷 daily-push-5~8 · 주일 말씀 weekly-verse-push · 주간 리포트 weekly-report-email) — 지우거나 틀린 값으로 바꾸면 아홉이 함께 조용히 멈춘다(지우는 조건은 edu_remind_cron.sql 「해제」).
```
  바꿀 글:
```sql
--   ⚠️ 이 이름을 읽는 작업은 **열하나**다(2026-12-24 부터 · 카톡 묵상 둘을 더함): duty-remind · edu-first-day-remind · monitor-watch · push_report_cron.sql 의 여섯
--      (아침 알림 넷 daily-push-5~8 · 주일 말씀 weekly-verse-push · 주간 리포트 weekly-report-email) · 카톡 묵상 둘 kakao-memo-5 · kakao-memo-5b(kakao_memo_cron.sql)
--      — 지우거나 틀린 값으로 바꾸면 열하나가 함께 조용히 멈춘다(지우는 조건은 edu_remind_cron.sql 「해제」).
```

  ② `supabase/edu_remind_cron.sql`(16~18줄) — 찾을 글:
```sql
--   · ⚠️ 이 이름을 읽는 작업은 **아홉**이다(2026-10-12 부터): 이 파일의 edu-first-day-remind · 봉사 당번 전날 알림 duty-remind(duty_remind_cron.sql) ·
--     감시 monitor-watch(monitor_watch_cron.sql) · push_report_cron.sql 의 여섯(아침 알림 넷 daily-push-5~8 · 주일 말씀 weekly-verse-push · 주간 리포트 weekly-report-email).
--     값을 바꾸면 아홉이 함께 새 키를 읽고, 틀린 값이면 아홉이 함께 조용히 unauthorized 가 된다(아침 알림 포함 · 크론 기록은 그래도 succeeded).
```
  바꿀 글:
```sql
--   · ⚠️ 이 이름을 읽는 작업은 **열하나**다(2026-12-24 부터 · 카톡 묵상 둘을 더함): 이 파일의 edu-first-day-remind · 봉사 당번 전날 알림 duty-remind(duty_remind_cron.sql) ·
--     감시 monitor-watch(monitor_watch_cron.sql) · push_report_cron.sql 의 여섯(아침 알림 넷 daily-push-5~8 · 주일 말씀 weekly-verse-push · 주간 리포트 weekly-report-email) ·
--     카톡 묵상 둘 kakao-memo-5 · kakao-memo-5b(kakao_memo_cron.sql).
--     값을 바꾸면 열하나가 함께 새 키를 읽고, 틀린 값이면 열하나가 함께 조용히 unauthorized 가 된다(아침 알림 포함 · 크론 기록은 그래도 succeeded).
```

  ③ `supabase/edu_remind_cron.sql`(63~64줄 「해제」) — 찾을 글:
```sql
--            ⚠️ 키(edu_remind_service_key)는 **작업 아홉이 읽는다** — 이 작업 · 봉사 당번 전날 알림(duty-remind · duty_remind_cron.sql) · 감시(monitor-watch) ·
--               push_report_cron.sql 의 여섯(아침 알림 넷 · 주일 말씀 · 주간 리포트). 아홉 작업(push_report_cron.sql 의 여섯 포함)을 모두 걷을 때만 지운다
```
  바꿀 글:
```sql
--            ⚠️ 키(edu_remind_service_key)는 **작업 열하나가 읽는다** — 이 작업 · 봉사 당번 전날 알림(duty-remind · duty_remind_cron.sql) · 감시(monitor-watch) ·
--               push_report_cron.sql 의 여섯(아침 알림 넷 · 주일 말씀 · 주간 리포트) · 카톡 묵상 둘(kakao-memo-5 · kakao-memo-5b · kakao_memo_cron.sql).
--               작업 열하나(push_report_cron.sql 의 여섯 · 카톡 묵상 둘 포함)를 모두 걷을 때만 지운다
```

  ④ `supabase/monitor_watch_cron.sql`(12~13줄) — 찾을 글:
```sql
--   ⚠️ 이 이름을 읽는 작업은 **아홉**이다(2026-10-12 부터): monitor-watch · edu-first-day-remind · duty-remind · push_report_cron.sql 의 여섯
--      (아침 알림 넷 daily-push-5~8 · 주일 말씀 weekly-verse-push · 주간 리포트 weekly-report-email) — 지우거나 틀린 값으로 바꾸면 아홉이 함께 조용히 멈춘다(지우는 조건은 edu_remind_cron.sql 「해제」).
```
  바꿀 글:
```sql
--   ⚠️ 이 이름을 읽는 작업은 **열하나**다(2026-12-24 부터 · 카톡 묵상 둘을 더함): monitor-watch · edu-first-day-remind · duty-remind · push_report_cron.sql 의 여섯
--      (아침 알림 넷 daily-push-5~8 · 주일 말씀 weekly-verse-push · 주간 리포트 weekly-report-email) · 카톡 묵상 둘 kakao-memo-5 · kakao-memo-5b(kakao_memo_cron.sql)
--      — 지우거나 틀린 값으로 바꾸면 열하나가 함께 조용히 멈춘다(지우는 조건은 edu_remind_cron.sql 「해제」).
```

  ⑤ `supabase/push_report_cron.sql`(32줄) — 찾을 글:
```sql
--   ⚠️ 이 이름을 이제 **작업 아홉**이 읽는다(이 여섯 + edu-first-day-remind · duty-remind · monitor-watch). 지우거나 틀린 값으로 바꾸면
```
  바꿀 글:
```sql
--   ⚠️ 이 이름을 이제 **작업 열하나**가 읽는다(이 여섯 + edu-first-day-remind · duty-remind · monitor-watch · 카톡 묵상 kakao-memo-5 · kakao-memo-5b). 지우거나 틀린 값으로 바꾸면
```

  ⑥ `docs/notes/security-check.md`(88줄) — 찾을 글:
```text
(읽는 작업 아홉 — 아침 알림 넷 · 주일 말씀 · 주간 리포트 · 교육 · 당번 · 감시)
```
  바꿀 글:
```text
(읽는 작업 열하나 — 아침 알림 넷 · 주일 말씀 · 주간 리포트 · 교육 · 당번 · 감시 · 카톡 묵상 둘 kakao-memo-5 · kakao-memo-5b)
```

- [ ] **Step 4: 시험이 통과하는지 · 이웃 크론 시험이 그대로인지 · preflight 전체**

```bash
cd C:/Projects/v2-wt/kakao-memo
node --test tests/kakao-memo-sql.test.cjs 2>&1 | grep -E "^not ok|^# (pass|fail)"
node --test tests/edu-front.test.cjs tests/duty-front.test.cjs tests/monitor-guard.test.cjs tests/push-report-cron.test.cjs 2>&1 | grep -E "^# (pass|fail)"
grep -rn "아홉" supabase/duty_remind_cron.sql supabase/edu_remind_cron.sql supabase/monitor_watch_cron.sql supabase/push_report_cron.sql docs/notes/security-check.md supabase/kakao_memo_cron.sql || echo "아홉 없음(좋다)"
python tools/preflight.py 2>&1 | tail -3
```
기대: `# pass 9` `# fail 0` · 이웃 넷은 합친 요약 한 줄 `# fail 0`(`0275b22a` 기준 `# pass 127` · 주석만 고쳤다 — 떨어지면 내가 지운 줄을 그 시험이 본 것이니 고친 글을 되살린다) · `아홉 없음(좋다)` · preflight `모두 통과 — 배포해도 된다.`

- [ ] **Step 5: 개발에서 「알리기만」 하는지 한 번(아무것도 걸지 않는다)**

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-dev" --linked "select count(*) as users, (select count(*) from pg_extension where extname in ('pg_cron','pg_net')) as cron_net from users"
supabase db query --workdir "$SP/supa-dev" --linked -f "C:/Projects/v2-wt/kakao-memo/supabase/kakao_memo_cron.sql"
```
기대: 첫 줄 `users` 스물 남짓 · `cron_net=0` · 둘째 명령은 오류 없이 끝난다(알림 글은 CLI 에 안 보일 수 있다 — 오류가 없으면 된다). `cron_net` 이 0 이 아니면 둘째 명령을 돌리지 않는다(자리표 주소라 `YOUR_API_URL …` 로 멈추겠지만 확인할 까닭이 없다). ⚠️ **운영에는 돌리지 않는다**(T24 가 주소를 바꾼 사본으로).

- [ ] **Step 6: 커밋(경로를 하나씩 · Edit 결과를 본 다음 응답에서)**

```bash
cd C:/Projects/v2-wt/kakao-memo
git add -- supabase/kakao_memo_cron.sql
git add -- tests/kakao-memo-sql.test.cjs
git add -- supabase/duty_remind_cron.sql
git add -- supabase/edu_remind_cron.sql
git add -- supabase/monitor_watch_cron.sql
git add -- supabase/push_report_cron.sql
git add -- docs/notes/security-check.md
git diff --cached --stat
```
기대: 파일 **일곱**만. 다른 것이 섞이면 `git reset -- <그 경로>`.

```bash
cd C:/Projects/v2-wt/kakao-memo
git commit -m "feat(kakao-memo): 카톡 묵상 크론 SQL(운영 전용 · 05:00 · 05:20 KST · Vault 키) · Vault 키를 읽는 작업 수 아홉 → 열하나

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD | tail -9
```
기대: `7 files changed`. 크론은 아직 어디에도 걸리지 않았다(운영 적용은 T24 — 표 · api · 시크릿 뒤).

---

## Task 4: 서버 뼈대 — `kakao-memo.ts` 머리 주석 · 순수 구간 표식 · 상수 · 문(`kmGate` · `kmDoor`) · env(`kmEnv`) + 파일 꼴 시험

**왜:** 이 파일은 T13 전까지 index.ts 가 들여오지 않는다 — 그래도 `tests/api-split.test.cjs`(③ `_shared.ts` 이름 다시 선언 · ⑤ 남의 export 를 맨 이름으로)와 `tests/store-review.test.cjs`(api 의 모든 `.ts` 에서 `https://호스트` 를 모아 방침 2항 표와 맞댄다 — `PURE_TESTS` 에 있다)는 **폴더의 모든 `.ts` 를 읽는다.** 카카오 두 주소(`KM_KAUTH` · `KM_KAPI`)가 들어가는 순간 store-review 가 빨개지므로 같은 커밋에서 그 표에 「아직 부르지 않음」 두 줄을 더하고, **T23(개인정보 세 자리)** 이 방침 2항 카카오 줄과 함께 `OUTBOUND_IN_POLICY` 로 옮긴다.

**Files:**
- Create: `supabase/functions/api/kakao-memo.ts`(머리 주석 + 순수 구간만 — 처리 구간은 T10~T12 가 순수 구간 **아래**에 더한다)
- Create: `tests/kakao-memo-pure.test.cjs`(①② — T5 가 ③, T6 이 ④, T7 이 ⑤, T9 가 ⑥⑦ 을 끝 표식 위에 더한다)
- Modify: `tools/preflight.py` — 찾을 글 `PURE_TESTS += ["tests/kakao-memo-sql.test.cjs"]`(T1 이 넣은 줄) 바로 아래
- Modify: `tests/store-review.test.cjs:480` — 찾을 글 `  'api.github.com': '설교 올리기 워크플로 깨우기(담당자 전용) — 작업 번호만',`(`OUTBOUND_NO_MEMBER_DATA` 의 끝 줄 · 파일에 하나뿐)

**Interfaces:**
- Consumes: 이름표 「서버」 상수 · `js/push.js:158-172` `pushEnv()` 의 아홉 값 · 선례 `supabase/functions/api/pray-topics.ts:1-33`(머리 · 표식 · `ptGate`) · `tests/pt-api.test.cjs:111-115`(파일 꼴 ⑤) · 이름표 「시험 vm 맥락」.
- Produces(`kakao-memo.ts` 순수 구간): `KM_CONFIG_KEY = "kakaoMemoOpen"` · `KM_BATCH = 20` · `KM_CONCURRENCY = 5` · `KM_FETCH_TIMEOUT_MS = 8000` · `KM_RUN_BUDGET_MS = 100000` · `KM_DESC_MAX = 60` · `KM_STATE_TTL_MS = 900000` · `KM_BREAKER = { first: 10, person: 5 }` · `KM_ENVS`(아홉) · `KM_SITE` · `KM_KAUTH` · `KM_KAPI` · `kmGate(value, isTester) → boolean` · `kmDoor(value) → "on" | "test" | ""` · `kmEnv(v) → KM_ENVS 의 하나(밖이면 "pc")` · 순수 구간 표식 두 줄(이름표 그대로) · 시험 파일 끝 표식 `// ── (다음 Task 의 시험은 이 줄 위에 덧붙인다) ──`.

- [ ] **Step 1: 실패하는 시험부터 — `tests/kakao-memo-pure.test.cjs`(①②) 를 Write 도구로 만든다**(정규식에 역빗금이 든다 — heredoc 금지 · Global Constraints 도구 함정 ②)

```js
// 💬 카톡으로 묵상 받기 — 서버 순수 부품(2026-12-24 · docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md)
//
//   node --test tests/kakao-memo-pure.test.cjs
//
// ⚠️ 꾸러미를 쓰지 않는다(node:test·node:assert·node:fs·node:path·node:vm 뿐) — tools/preflight.py 가 배포 앞 그물에 건다.
// ⚠️ 이 파일은 Write 도구로 고친다 — 정규식에 역빗금이 든다(Bash heredoc 은 「역빗금 두 개 + n」을 개행으로 바꾼다).
//
// 무엇을 지키나
//   ① 파일 꼴 — 역슬래시 없음 · import 없음 · 타입 없는 JS · 맨 db 없음 · 카카오 연결 끊기 · 로그아웃 주소 없음 · copy-truth 금지 낱말 없음
//   ② 상수(이름표 그대로) · 문(kmGate · kmDoor — 「모름」은 닫힘) · env(KM_ENVS = js/push.js pushEnv 아홉 · 밖이면 pc)
//   ③ 암호 — kmConf · base64 · state(15분 · 한 글자 · 다른 키) · 토큰(AAD 에 user_id · 용도 섞임 · 판 바꾸기)(T5)
//   ④ 카카오 글 — 인가 주소(늘 scope=talk_message) · 철회 본문(talk_message 하나) · 카드 · 60자 · 확인 메시지 · 그림 크기(T6)
//   ⑤ 결과 나누기(설계 표 한 줄 = 시험 한 줄) · 차단기 · push_log note(T7)
//   ⑥ 감시 판정 kmMonitorProblems ⑦ 이름표 — 구역 B 의 이름이 모두 export(T9)
//   (kmDayBg ↔ app.js medDayLook 800일은 tests/kakao-memo-bg.test.cjs — T8)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const read = (...f) => fs.readFileSync(path.join(ROOT, ...f), 'utf8').replace(/\r\n/g, '\n');
const SRC = read('supabase', 'functions', 'api', 'kakao-memo.ts');
const S = SRC.indexOf('// ── 카톡 묵상 — 순수 함수 (여기부터) ──');
const E = SRC.indexOf('// ── 카톡 묵상 — 순수 함수 (여기까지) ──');
assert.ok(S >= 0 && E > S, 'kakao-memo.ts 에서 순수 구간 표식을 못 찾았다');
// 순수 구간이 export 하는 이름을 모두 꺼내 vm 에서 돌려받는다 — 뒤 Task 가 함수를 더해도 이 줄은 그대로다
const NAMES = [...SRC.slice(S, E).matchAll(/^export (?:async )?(?:function|const) ([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]);
// 빈 vm 맥락에는 crypto · TextEncoder · atob 같은 것이 없다 — Deno 에 있는 것만 넣어 준다(이름표 「시험 vm 맥락」)
const CTX = () => vm.createContext({ crypto: globalThis.crypto, TextEncoder, TextDecoder, atob, btoa, AbortSignal, URLSearchParams });
const P = vm.runInContext(SRC.slice(S, E).replace(/^export /gm, '') + '\n;({ ' + NAMES.join(', ') + ' })', CTX());
const J = (x) => JSON.parse(JSON.stringify(x));   // vm 쪽 객체 → 이쪽 객체

test('① 파일 꼴 — 역슬래시 · import 없음 · 타입 없는 JS · 맨 db 없음 · 연결 끊기 · 로그아웃 주소 없음 · 금지 낱말 없음', () => {
  assert.equal(SRC.indexOf(String.fromCharCode(92)), -1, 'kakao-memo.ts 에 역슬래시가 있다 — 글자 코드 · split/join 으로 바꿀 것');
  assert.doesNotMatch(SRC, /^import /m, 'import 하지 않는다 — 도우미는 KM_DEPS 로');
  assert.doesNotThrow(() => new vm.Script(SRC.replace(/^export /gm, '')), '파일 전체가 타입 표기 없는 JS 로 읽혀야 한다');
  assert.doesNotMatch(SRC.replace(/\/\/.*$/gm, ''), /(^|[^.\w])db\./m, '맨 이름 db 를 쓰지 않는다 — deps.db');
  for (const p of ['/v1/user/' + 'unlink', '/v1/user/' + 'logout'])
    assert.ok(!SRC.includes(p), p + ' — 카카오 연결 끊기 · 로그아웃은 그 사람이 「고척교회」 앱에 건 동의를 모두 지워 교회 어드민 로그인까지 끊는다. 동의 철회(revoke/scopes)만');
  for (const w of ['카톡 알림', '카카오톡 알림', '알려 드려요', '알려드려요', '내일 새벽 5시부터'])
    assert.ok(!SRC.includes(w), '「' + w + '」 — 이 기능은 알림이 아니다(copy-truth)');
  assert.ok(NAMES.length >= 15, '순수 구간의 export 를 못 읽었다 — 이 검사가 낡았다');
});

test('② 상수 — 이름표 그대로', () => {
  assert.equal(P.KM_CONFIG_KEY, 'kakaoMemoOpen');
  assert.equal(P.KM_BATCH, 20);
  assert.equal(P.KM_CONCURRENCY, 5);
  assert.equal(P.KM_FETCH_TIMEOUT_MS, 8000);
  assert.equal(P.KM_RUN_BUDGET_MS, 100000);
  assert.equal(P.KM_DESC_MAX, 60);
  assert.equal(P.KM_STATE_TTL_MS, 15 * 60 * 1000);
  assert.deepEqual(J(P.KM_BREAKER), { first: 10, person: 5 });
  assert.equal(P.KM_SITE, 'https://gocheok.onlybible.kr');
  assert.equal(P.KM_KAUTH, 'https://kauth.kakao.com');
  assert.equal(P.KM_KAPI, 'https://kapi.kakao.com');
});

test('② 문 — kmGate: "on" 모두 · "test" 시험 참여자만 · 그 밖은 닫힘 / kmDoor: "on" · "test" · ""', () => {
  assert.equal(P.kmGate('on', false), true);
  assert.equal(P.kmGate('test', true), true);
  assert.equal(P.kmGate('test', false), false);
  assert.equal(P.kmGate('test', undefined), false);
  assert.equal(P.kmGate('test', 'yes'), false, '시험 참여자 확인 값이 true 가 아니면 닫힘');
  for (const v of [undefined, null, '', 'true', true, 'ON', 'open', 'off', 1, {}, []]) {
    assert.equal(P.kmGate(v, true), false, JSON.stringify(v) + ' 는 닫힘 — 「모름」을 「열림」으로 뭉개지 않는다');
    assert.equal(P.kmDoor(v), '', JSON.stringify(v) + ' 는 닫힘');
  }
  assert.equal(P.kmDoor('on'), 'on');
  assert.equal(P.kmDoor('test'), 'test');
});

test('② env — KM_ENVS 는 js/push.js pushEnv() 의 아홉 값 그대로 · 밖이면 pc', () => {
  const PUSH = read('js', 'push.js');
  const a = PUSH.indexOf('function pushEnv() {');
  const b = PUSH.indexOf('\n}\n', a);
  assert.ok(a >= 0 && b > a, 'js/push.js 에서 pushEnv 를 못 찾았다 — 이 검사가 낡았다');
  const vals = [];
  for (const line of PUSH.slice(a, b).split('\n')) {
    const i = line.indexOf('return ');
    if (i < 0) continue;
    for (const m of line.slice(i).matchAll(/"([a-z-]+)"/g)) vals.push(m[1]);
  }
  assert.equal(vals.length, 9, 'pushEnv 의 돌려주는 값을 못 읽었다 — 이 검사가 낡았다');
  assert.deepEqual(J(P.KM_ENVS), vals, 'pushEnv 가 바뀌면 KM_ENVS 와 콜백 페이지 돌아가기 표(KMCB_BACK)를 같이 고친다');
  for (const v of vals) assert.equal(P.kmEnv(v), v);
  for (const v of [undefined, null, '', 'ios', 'PC', 'android-app ', 'javascript:alert(1)', 3, {}]) assert.equal(P.kmEnv(v), 'pc', JSON.stringify(v) + ' → pc');
});

// ── (다음 Task 의 시험은 이 줄 위에 덧붙인다) ──
```

- [ ] **Step 2: 실패 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/kakao-memo-pure.test.cjs 2>&1 | grep -E "Error: ENOENT|^# (pass|fail)"
```
기대: FAIL — `# Error: ENOENT: no such file or directory, open '…kakao-memo.ts'` · `# pass 0` · `# fail 1`.

- [ ] **Step 3: `supabase/functions/api/kakao-memo.ts` 를 Write 도구로 만든다**(머리 + 순수 구간 · 역슬래시 한 글자도 없음)

```ts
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
// ── 카톡 묵상 — 순수 함수 (여기까지) ──
```

- [ ] **Step 4: 통과 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/kakao-memo-pure.test.cjs 2>&1 | tail -8
```
기대: `# pass 4` · `# fail 0`.

- [ ] **Step 5: 폴더 전체를 읽는 이웃 시험 둘을 돌려 본다 — store-review 가 빨개지는 것을 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/api-split.test.cjs 2>&1 | grep -E "^# (pass|fail)" && node --test tests/store-review.test.cjs 2>&1 | grep -E "새 바깥 주소|^# (pass|fail)"
```
기대: api-split `# pass 8` · `# fail 0` · store-review `… 새 바깥 주소 kauth.kakao.com 를 부른다 …` · `# pass 35` · `# fail 1`(⚠️ node 22 의 끝 셈은 `# tests … # duration_ms` 여덟 줄이라 `tail -2`/`tail -3` 으로는 `# fail` 줄이 안 보인다 — 이 계획의 확인은 모두 `grep -E "^# (pass|fail)"` 로 본다 · 이웃 시험의 pass 수는 2026-12-24 main 기준이라 main 이 바뀌면 달라질 수 있다 — 볼 것은 `# fail`).

- [ ] **Step 6: `tests/store-review.test.cjs` — 카카오 두 주소를 「아직 부르지 않음」 표에**(Edit)

찾을 글(파일에 하나뿐):
```text
  'api.github.com': '설교 올리기 워크플로 깨우기(담당자 전용) — 작업 번호만',
```
바꿀 글:
```text
  'api.github.com': '설교 올리기 워크플로 깨우기(담당자 전용) — 작업 번호만',
  // 💬 카톡 묵상(2026-12-24 · 계획 T4) — 문 kakaoMemoOpen 이 닫히고 api 시크릿(KAKAO_MEMO_*)이 없는 동안은 부르지 않는다.
  //   ⚠️ T23(개인정보 세 자리 · 문을 🧪 로 열기 **전**)에서 이 두 줄을 OUTBOUND_IN_POLICY 로 옮기고 방침 2항 표에 카카오 줄(무엇이 가는지)을 더한다.
  'kauth.kakao.com': '카톡 묵상 인가 · 토큰 갱신 — 문이 닫히고 시크릿이 없는 동안은 부르지 않음(T23 에서 OUTBOUND_IN_POLICY 로)',
  'kapi.kakao.com': '카톡 묵상 보내기 · 동의 철회 — 문이 닫히고 시크릿이 없는 동안은 부르지 않음(T23 에서 OUTBOUND_IN_POLICY 로)',
```

- [ ] **Step 7: 이웃 시험 다시**

```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/api-split.test.cjs tests/store-review.test.cjs tests/kakao-memo-pure.test.cjs 2>&1 | grep -E "^# (pass|fail)"
```
기대: `# pass 48`(api-split 8 · store-review 36 · pure 4 — 여러 파일을 한 번에 돌리면 셈이 하나로 합쳐 나온다) · `# fail 0`.

- [ ] **Step 8: `tools/preflight.py` 에 등록**(Edit) — 찾을 글 `PURE_TESTS += ["tests/kakao-memo-sql.test.cjs"]`(T1 이 넣은 줄 · 하나뿐) → 바꿀 글: 그 줄 + 빈 줄 + 아래 두 줄(묶음마다 빈 줄로 가르는 파일 꼴)

```python

# 💬 카톡으로 묵상 받기(2026-12-24 · 문 kakaoMemoOpen 닫힌 채) — 서버 순수 부품: 파일 꼴(역슬래시 · import · 연결 끊기 주소 없음 · 금지 낱말) · 문 · env 아홉 · 암호(state · 토큰) · 카카오 글 · 결과 나누기 · 차단기 · note · 감시 판정
PURE_TESTS += ["tests/kakao-memo-pure.test.cjs"]
```

- [ ] **Step 9: 경로를 하나씩 올리고 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo
git add -- supabase/functions/api/kakao-memo.ts
git add -- tests/kakao-memo-pure.test.cjs
git add -- tests/store-review.test.cjs
git add -- tools/preflight.py
git diff --cached --stat
git diff --cached -- tests/store-review.test.cjs tools/preflight.py
```
기대: 네 파일만 · store-review 는 네 줄 더함 · preflight 는 세 줄 더함(빈 줄 · 주석 · 등록).

- [ ] **Step 10: 커밋**(Step 6 · 8 의 Edit 결과를 본 **다음 응답**에서 — 도구 함정 ③)

```bash
cd C:/Projects/v2-wt/kakao-memo
git commit -m "feat(kakao-memo): 카톡 묵상 서버 뼈대 — 문 · env · 상수 + 파일 꼴 시험

kakao-memo.ts 머리 주석 · 순수 구간(KM_* · kmGate · kmDoor · kmEnv).
store-review 바깥 주소 표에 kauth · kapi 를 「아직 부르지 않음」으로(T23 에서 방침 2항과 함께 옮김).

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD
```

---

## Task 5: 암호 — 시크릿 묶음 · HKDF 키 둘 · state 봉하기/풀기 · refresh token 암호화(AES-GCM)

**Files:**
- Modify: `supabase/functions/api/kakao-memo.ts` — 찾을 글 `// ── 카톡 묵상 — 순수 함수 (여기까지) ──`(하나뿐) 바로 **위**에 Step 3 블록
- Modify: `tests/kakao-memo-pure.test.cjs` — 찾을 글 `// ── (다음 Task 의 시험은 이 줄 위에 덧붙인다) ──` 바로 **위**에 Step 1 블록

**Interfaces:**
- Consumes: T4 순수 구간 · `kmEnv` · `KM_STATE_TTL_MS` · 이름표 「시크릿」 이름(`KAKAO_MEMO_REST_KEY` · `KAKAO_MEMO_CLIENT_SECRET` · `KAKAO_MEMO_REDIRECT` · `KAKAO_MEMO_ENC_KEY` · `KAKAO_MEMO_KEY_VER` · `KAKAO_MEMO_ENC_KEY_PREV`) · 설계 ④(HKDF info · AAD · IV 12바이트) · ②(state `{uid, env, iat}` 15분).
- Produces: `kmConf(getEnv) → { rest, secret, redirect, ke: { cur, ver, prev } } | null`(null = `no-key`) · `kmB64(bytes)` · `kmUnB64(s)` · `kmB64u(bytes)` · `kmUnB64u(s)` · `kmDeriveKey(rawB64, purpose, ver)`(purpose `"state"` · `"token"`) · `kmSealState({uid, env, iat}, ke) → "{ver}.{iv}.{ct}"` · `kmOpenState(s, ke, nowMs) → {uid, env, iat} | {error:"bad-state"} | {error:"expired", env}` · `kmSealToken(refresh, uid, ke) → {enc, iv, ver}` · `kmOpenToken(row, uid, ke) → refresh`(못 풀면 **던진다** = 시스템 오류 · `row = { token_enc, token_iv, key_ver }`). 모두 async 는 `kmDeriveKey` · `kmSealState` · `kmOpenState` · `kmSealToken` · `kmOpenToken`. 내부(이름표 밖 · export 없음): `kmKeyOk(b64)` · `kmRawFor(ke, ver)`.
- ⚠️ 되쓰기 막기(`state.iat < connected_at` → `expired`)는 줄을 읽어야 하므로 **T11 `kmFinish`** 의 몫이다 — 여기서는 15분만 본다.
- ⚠️ 15분이 지난 state 도 복호화(AES-GCM 인증)까지는 끝났으므로 `expired` 에 **`env` 만** 싣는다(`uid` · `iat` 는 싣지 않는다 · env 는 고정 아홉 값이라 새어도 해가 없다). 아이폰 앱 분은 사파리에서 카카오 로그인을 하다 15분을 넘기기 쉬운데, env 가 없으면 콜백 페이지가 「앱으로 돌아가기」 대신 「앱 화면으로 /」를 보인다(스펙 「kmFinish 순서」 — 풀 수 있으면 env 와 denied · 스펙과 다른 점 14). T11 `kmFinish` 가 이 env 를 `expired` · `denied` 응답에 실어야 한다(그쪽은 구역 C 에서 맞춘다).

- [ ] **Step 1: 실패하는 시험 — ③ 다섯을 끝 표식 위에 더한다**(Edit · 아래 블록 + 표식 줄)

```js
// ── ③ 암호(T5) ──
const KEY_A = Buffer.alloc(32, 7).toString('base64');   // 시험용 키 — 진짜 키가 아니다
const KEY_B = Buffer.alloc(32, 9).toString('base64');
const UID = '11111111-2222-3333-4444-555555555555';
const UID2 = '66666666-7777-8888-9999-000000000000';
const envOf = (o) => (k) => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : '');
const FULL = { KAKAO_MEMO_REST_KEY: 'rest-key-x', KAKAO_MEMO_CLIENT_SECRET: 'secret-x', KAKAO_MEMO_REDIRECT: 'http://localhost:8765/kakao/', KAKAO_MEMO_ENC_KEY: KEY_A };
const T0 = 1766000000000;

test('③ kmConf — 넷이 다 있어야 · 암호화 키는 32바이트 · 판은 비면 1 · PREV 는 32바이트일 때만', () => {
  assert.deepEqual(J(P.kmConf(envOf(FULL))), { rest: 'rest-key-x', secret: 'secret-x', redirect: 'http://localhost:8765/kakao/', ke: { cur: KEY_A, ver: 1, prev: '' } });
  for (const k of Object.keys(FULL)) assert.equal(P.kmConf(envOf({ ...FULL, [k]: '' })), null, k + ' 가 비면 null(= no-key)');
  assert.equal(P.kmConf(envOf({ ...FULL, KAKAO_MEMO_ENC_KEY: Buffer.alloc(16, 1).toString('base64') })), null, '16바이트 키는 받지 않는다(32바이트 무작위 값의 base64)');
  assert.equal(P.kmConf(envOf({ ...FULL, KAKAO_MEMO_ENC_KEY: '이건-base64-가-아님' })), null);
  const two = J(P.kmConf(envOf({ ...FULL, KAKAO_MEMO_KEY_VER: '2', KAKAO_MEMO_ENC_KEY_PREV: KEY_B })));
  assert.equal(two.ke.ver, 2);
  assert.equal(two.ke.prev, KEY_B);
  assert.equal(J(P.kmConf(envOf({ ...FULL, KAKAO_MEMO_ENC_KEY_PREV: 'short' }))).ke.prev, '', '못 쓰는 PREV 는 버린다');
  for (const v of ['0', '-1', '1.5', 'x', '01', '40000']) assert.equal(P.kmConf(envOf({ ...FULL, KAKAO_MEMO_KEY_VER: v })), null, 'KEY_VER ' + v);
  assert.equal(P.kmConf(null), null);
});

test('③ base64 · base64url — 왕복 · url 꼴에는 + / = 가 없다', () => {
  const bytes = new Uint8Array(256);
  for (let i = 0; i < 256; i++) bytes[i] = i;
  assert.deepEqual([...P.kmUnB64(P.kmB64(bytes))], [...bytes]);
  const u = P.kmB64u(bytes);
  assert.ok(!/[+/=]/.test(u), 'base64url 에 + / = 가 있다');
  assert.deepEqual([...P.kmUnB64u(u)], [...bytes]);
  for (let n = 0; n < 6; n++) assert.deepEqual([...P.kmUnB64u(P.kmB64u(bytes.slice(0, n)))], [...bytes.slice(0, n)], n + '바이트(채움 길이가 다 다르다)');
});

test('③ state — 왕복 · 15분 · 한 글자 바꾸면 bad-state · 다른 키 · 주소에 user_id 가 안 보인다', async () => {
  const ke = { cur: KEY_A, ver: 1, prev: '' };
  const s = await P.kmSealState({ uid: UID, env: 'ios-app', iat: T0 }, ke);
  const parts = s.split('.');
  assert.equal(parts.length, 3);
  assert.equal(parts[0], '1', '판이 맨 앞');
  assert.ok(/^[A-Za-z0-9_-]+$/.test(parts[1] + parts[2]), 'base64url 글자만');
  assert.ok(!s.includes(UID) && !s.includes(UID.slice(0, 8)), 'state 에 user_id 가 보인다');
  assert.deepEqual(J(await P.kmOpenState(s, ke, T0)), { uid: UID, env: 'ios-app', iat: T0 });
  assert.deepEqual(J(await P.kmOpenState(s, ke, T0 + 14 * 60000 + 59000)), { uid: UID, env: 'ios-app', iat: T0 }, '14분 59초는 된다');
  assert.deepEqual(J(await P.kmOpenState(s, ke, T0 + 15 * 60000 + 1)), { error: 'expired', env: 'ios-app' }, '15분이 지나면 expired — env 만 싣는다(uid · iat 는 없다)');
  assert.deepEqual(J(await P.kmOpenState(s, ke, T0 - 120000)), { error: 'bad-state' }, '앞날의 iat 는 받지 않는다');
  const flip = (str, i) => str.slice(0, i) + (str[i] === 'A' ? 'B' : 'A') + str.slice(i + 1);
  for (const i of [2, 5, s.length - 3]) assert.deepEqual(J(await P.kmOpenState(flip(s, i), ke, T0)), { error: 'bad-state' }, i + '번째 글자를 바꾸면 bad-state');
  for (const bad of ['', 'abc', '1.2', '1..', '0.' + parts[1] + '.' + parts[2], '01.' + parts[1] + '.' + parts[2], null, 42, 'x'.repeat(3000)])
    assert.deepEqual(J(await P.kmOpenState(bad, ke, T0)), { error: 'bad-state' }, JSON.stringify(bad).slice(0, 30));
  assert.deepEqual(J(await P.kmOpenState(s, { cur: KEY_B, ver: 1, prev: '' }, T0)), { error: 'bad-state' }, '다른 키로는 못 푼다');
  assert.equal(J(await P.kmOpenState(await P.kmSealState({ uid: UID, env: 'nope', iat: T0 }, ke), ke, T0)).env, 'pc', 'env 는 봉할 때 아홉 값으로 거른다');
  const a = await P.kmSealState({ uid: UID, env: 'pc', iat: T0 }, ke);
  assert.notEqual(a, await P.kmSealState({ uid: UID, env: 'pc', iat: T0 }, ke), 'IV 가 매번 달라 같은 값도 다른 글자');
});

test('③ 토큰 — 왕복 · 다른 계정 줄 거절(AAD 에 user_id) · 용도 섞임 거절 · 판 2 + PREV 로 옛 줄 읽기 · 새로 봉할 때는 지금 판', async () => {
  const ke = { cur: KEY_A, ver: 1, prev: '' };
  const t = J(await P.kmSealToken('refresh-token-sample', UID, ke));
  assert.deepEqual(Object.keys(t).sort(), ['enc', 'iv', 'ver']);
  assert.equal(t.ver, 1);
  assert.equal(Buffer.from(t.iv, 'base64').length, 12, 'IV 12바이트');
  assert.ok(!t.enc.includes('refresh'), '평문이 보인다');
  const row = { token_enc: t.enc, token_iv: t.iv, key_ver: t.ver };
  assert.equal(await P.kmOpenToken(row, UID, ke), 'refresh-token-sample');
  await assert.rejects(P.kmOpenToken(row, UID2, ke), '다른 계정 줄로 옮겨 붙이면 풀리지 않는다(AAD 에 user_id)');
  await assert.rejects(P.kmOpenToken(row, UID, { cur: KEY_B, ver: 1, prev: '' }), '다른 키');
  await assert.rejects(P.kmOpenToken({ ...row, token_iv: Buffer.alloc(8).toString('base64') }, UID, ke), 'IV 가 12바이트가 아니면');
  await assert.rejects(P.kmSealToken('', UID, ke), '빈 토큰은 봉하지 않는다');
  // 용도 섞임 — 같은 원본 키 · 같은 판으로 봉한 state 를 토큰 자리에 넣어도 풀리지 않는다(HKDF info · AAD 가 다르다)
  const [, iv, ct] = (await P.kmSealState({ uid: UID, env: 'pc', iat: 1 }, ke)).split('.');
  const b64 = (u) => Buffer.from(u, 'base64url').toString('base64');
  await assert.rejects(P.kmOpenToken({ token_enc: b64(ct), token_iv: b64(iv), key_ver: 1 }, UID, ke), 'state 암호문이 토큰으로 풀린다 — 용도가 섞였다');
  // 키 바꾸기 — 판 2 로 올리고 옛 키를 PREV 에 두면 판 1 줄을 읽는다 · 새로 봉하면 판 2(PREV 없이도 풀린다) · PREV 가 없으면 옛 줄은 못 푼다
  const ke2 = { cur: KEY_B, ver: 2, prev: KEY_A };
  assert.equal(await P.kmOpenToken(row, UID, ke2), 'refresh-token-sample');
  const t2 = J(await P.kmSealToken('refresh-2', UID, ke2));
  assert.equal(t2.ver, 2);
  assert.equal(await P.kmOpenToken({ token_enc: t2.enc, token_iv: t2.iv, key_ver: 2 }, UID, { cur: KEY_B, ver: 2, prev: '' }), 'refresh-2', 'PREV 는 읽기에만 쓴다');
  await assert.rejects(P.kmOpenToken(row, UID, { cur: KEY_B, ver: 2, prev: '' }), 'PREV 없이 옛 판 줄');
  // state 도 같은 규칙 — 판을 바꾼 직후 15분 안의 판 1 state 는 PREV 로 풀린다
  const old = await P.kmSealState({ uid: UID, env: 'kakao', iat: T0 }, ke);
  assert.equal(J(await P.kmOpenState(old, ke2, T0)).uid, UID);
});

test('③ 설계 그대로 — HKDF(SHA-256 · salt 없음 · info km-{용도}-v{판}) · AES-GCM 256 · AAD 를 이쪽에서 따로 풀어 본다', async () => {
  const subtle = globalThis.crypto.subtle;
  const derive = async (info) => subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: new TextEncoder().encode(info) },
    await subtle.importKey('raw', Buffer.from(KEY_A, 'base64'), 'HKDF', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const ke = { cur: KEY_A, ver: 1, prev: '' };
  const t = J(await P.kmSealToken('refresh-x', UID, ke));
  const pt = await subtle.decrypt({ name: 'AES-GCM', iv: Buffer.from(t.iv, 'base64'), additionalData: new TextEncoder().encode('km-token|1|' + UID) },
    await derive('km-token-v1'), Buffer.from(t.enc, 'base64'));
  assert.equal(new TextDecoder().decode(pt), 'refresh-x');
  const [, iv, ct] = (await P.kmSealState({ uid: UID, env: 'pc', iat: 5 }, ke)).split('.');
  const pt2 = await subtle.decrypt({ name: 'AES-GCM', iv: Buffer.from(iv, 'base64url'), additionalData: new TextEncoder().encode('km-state|1') },
    await derive('km-state-v1'), Buffer.from(ct, 'base64url'));
  assert.deepEqual(JSON.parse(new TextDecoder().decode(pt2)), { uid: UID, env: 'pc', iat: 5 });
});
```

- [ ] **Step 2: 실패 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/kakao-memo-pure.test.cjs 2>&1 | grep -E "is not a function|^# (pass|fail)" | tail -4
```
기대: `error: 'P.kmSealToken is not a function'` 꼴 줄 · `# pass 4` · `# fail 5`(⚠️ `head` 로 자르면 오류 줄 다섯이 먼저 나와 끝 셈이 안 보인다 — `tail`).

- [ ] **Step 3: 구현 — 순수 구간 끝 표식 위에 더한다**(Edit · 아래 블록 + 표식 줄 · 역슬래시 없이 split/join)

```ts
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
```

- [ ] **Step 4: 통과 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/kakao-memo-pure.test.cjs 2>&1 | grep -E "^# (pass|fail)" && node --test tests/api-split.test.cjs 2>&1 | grep -E "^# (pass|fail)"
```
기대: `# pass 9` · `# fail 0` · api-split `# pass 8` · `# fail 0`.

- [ ] **Step 5: 경로를 하나씩 올리고 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo
git add -- supabase/functions/api/kakao-memo.ts
git add -- tests/kakao-memo-pure.test.cjs
git diff --cached --stat
```
기대: 두 파일만.

- [ ] **Step 6: 커밋**(Edit 결과를 본 다음 응답에서)

```bash
cd C:/Projects/v2-wt/kakao-memo
git commit -m "feat(kakao-memo): 카톡 묵상 암호 — HKDF 키 둘 · state 봉하기/풀기(15분) · refresh token AES-GCM(AAD 에 user_id) + 시험

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD
```

---

## Task 6: 카카오 글 — 인가 주소 · 철회 본문 · 피드 카드 · 확인 메시지 · 그림 크기

**Files:**
- Modify: `supabase/functions/api/kakao-memo.ts` — 찾을 글 `// ── 카톡 묵상 — 순수 함수 (여기까지) ──` 바로 위에 Step 4 블록
- Modify: `tests/kakao-memo-pure.test.cjs` — 찾을 글 `// ── (다음 Task 의 시험은 이 줄 위에 덧붙인다) ──` 바로 위에 Step 1 블록

**Interfaces:**
- Consumes: T4 `KM_SITE` · `KM_KAUTH` · `KM_DESC_MAX` · T5 `kmConf` 꼴(`conf.rest` · `conf.redirect`) · `app.js:4555-4565` `MED_BG`(그림 목록) · `img/share/*.webp`.
- Produces: `KM_IMG = { w: 1080, h: 1350 }`(재어 정함 — 묵상 그림 45장 모두 같은 크기라 표가 아니라 한 값) · `kmAuthUrl(conf, state) → string` · `kmRevokeForm() → "scopes=" + encodeURIComponent('["talk_message"]')` · `kmDesc(text) → 60자(코드 포인트) + 「…」` · `kmFeedTemplate(med, bg) → template_object`(피드) · `kmWelcomeTemplate() → template_object`(텍스트). 내부(export 없음): `kmFlat(raw)`(한 줄로 · 빈칸 정리).
- `med` 는 `getTodayMeditation({})` 응답 그대로(`heading` · `question` · `message` 만 읽는다 · 이름 · 소속 칸은 받아도 싣지 않는다). `bg` 는 T8 `kmDayBg(kmYmdDay(med.date))`.

- [ ] **Step 1: 실패하는 시험 — ④ 여섯을 끝 표식 위에 더한다**(Edit)

```js
// ── ④ 카카오 글(T6) ──
const MED = { ok: true, ready: true, date: '2026-12-24', dayLabel: '목', heading: '빛으로 오신 주님', message: '오늘 묵상 글입니다.', question: '오늘 나는 누구에게 빛이 될 수 있을까요?', sermonTitle: '설교 제목', usingPrev: false };
const LINK = 'https://gocheok.onlybible.kr/?w=kmed';

test('④ 인가 주소 — 늘 scope=talk_message · response_type=code · client_id · redirect_uri 글자 그대로 · state · 다른 칸 없음', () => {
  const conf = J(P.kmConf(envOf(FULL)));
  const u = new URL(P.kmAuthUrl(conf, 'STATE.abc_-'));
  assert.equal(u.origin + u.pathname, 'https://kauth.kakao.com/oauth/authorize');
  assert.equal(u.searchParams.get('scope'), 'talk_message', '빼면 앱의 [필수]·[선택] 동의(어드민 로그인용)로 동의 화면이 꾸려진다');
  assert.equal(u.searchParams.get('response_type'), 'code');
  assert.equal(u.searchParams.get('client_id'), 'rest-key-x');
  assert.equal(u.searchParams.get('redirect_uri'), 'http://localhost:8765/kakao/', 'code 교환 때와 글자까지 같아야 한다');
  assert.equal(u.searchParams.get('state'), 'STATE.abc_-');
  assert.deepEqual([...u.searchParams.keys()].sort(), ['client_id', 'redirect_uri', 'response_type', 'scope', 'state']);
});

test('④ 철회 본문 — scopes 하나에 talk_message 하나뿐', () => {
  const q = new URLSearchParams(P.kmRevokeForm());
  assert.deepEqual([...q.keys()], ['scopes']);
  assert.deepEqual(JSON.parse(q.get('scopes')), ['talk_message']);
});

test('④ 카드 — 제목 두 경우 · 설명은 질문(없으면 묵상 글) · 그림 폭 · 높이 · 링크 넷이 ?w=kmed · 이름 · 소속 없음', () => {
  const t = J(P.kmFeedTemplate({ ...MED, name: '홍길동', bu: '1교구', user_id: UID }, 'card-christmas-4'));
  assert.equal(t.object_type, 'feed');
  assert.equal(t.content.title, '🌿 오늘의 묵상 · 빛으로 오신 주님');
  assert.equal(t.content.description, MED.question);
  assert.equal(t.content.image_url, 'https://gocheok.onlybible.kr/img/share/card-christmas-4.webp');
  assert.equal(t.content.image_width, 1080);
  assert.equal(t.content.image_height, 1350);
  assert.deepEqual([t.content.link.web_url, t.content.link.mobile_web_url, t.buttons[0].link.web_url, t.buttons[0].link.mobile_web_url], [LINK, LINK, LINK, LINK],
    '카드 · 단추 모두 web_url · mobile_web_url 둘 다 ?w=kmed');
  assert.equal(t.buttons.length, 1);
  assert.equal(t.buttons[0].title, '묵상 펴 보기');
  const s = JSON.stringify(t);
  for (const x of ['홍길동', '1교구', UID, '설교 제목', 'user_id', '"name"', '"bu"']) assert.ok(!s.includes(x), x + ' 가 카드에 들어갔다 — 이름 · 소속은 넣지 않는다');
  assert.equal(J(P.kmFeedTemplate({ ...MED, heading: '  ' }, 'bg-dawn')).content.title, '🌿 오늘의 묵상', '제목이 비면 머리말만');
  assert.equal(J(P.kmFeedTemplate({ ...MED, heading: undefined }, 'bg-dawn')).content.title, '🌿 오늘의 묵상');
  assert.equal(J(P.kmFeedTemplate({ ...MED, question: '' }, 'bg-dawn')).content.description, MED.message, '질문이 없으면 묵상 글');
  assert.equal(J(P.kmFeedTemplate({ ...MED, heading: '첫 줄\n둘째 줄' }, 'bg-dawn')).content.title, '🌿 오늘의 묵상 · 첫 줄 둘째 줄', '줄바꿈은 빈칸');
});

test('④ kmDesc — 60자(코드 포인트)까지 그대로 · 넘으면 60자 + 「…」 · 줄바꿈 · 겹친 빈칸 정리', () => {
  assert.equal(P.kmDesc('가'.repeat(60)), '가'.repeat(60));
  assert.equal(P.kmDesc('가'.repeat(61)), '가'.repeat(60) + '…');
  assert.equal(P.kmDesc('🙏'.repeat(61)), '🙏'.repeat(60) + '…', '이모지 하나 = 한 글자(UTF-16 두 칸을 가르지 않는다)');
  assert.equal(P.kmDesc('첫째\n\n둘째   셋째 '), '첫째 둘째 셋째');
  assert.equal(P.kmDesc('가'.repeat(59) + ' 나다'), '가'.repeat(59) + '…', '자른 끝의 빈칸은 떼고 「…」');
  assert.equal(P.kmDesc(null), '');
  assert.equal(P.kmDesc(42), '');
});

test('④ 확인 메시지 — 설계 글 그대로 · 200자 안 · 「알림 소리는 나지 않아요」 · 「묵상이 준비된 날」 · 단추 「앱 열기」 /', () => {
  const w = J(P.kmWelcomeTemplate());
  assert.equal(w.object_type, 'text');
  assert.equal(w.text, '✅ 카톡으로 묵상 받기가 켜졌어요. 이제부터 묵상이 준비된 날 새벽 5시 무렵 오늘의 묵상이 이 『나와의 채팅』에 와요. 알림 소리는 나지 않아요. 끄기: 앱 설정 > 카톡으로 묵상 받기');
  assert.ok(Array.from(w.text).length <= 200, '텍스트 템플릿은 200자 안');
  assert.ok(w.text.includes('알림 소리는 나지 않아요'));
  assert.ok(w.text.includes('묵상이 준비된 날'), '「매일」을 말하면 「묵상이 준비된 날」을 붙인다');
  assert.equal(w.button_title, '앱 열기');
  assert.deepEqual(w.link, { web_url: 'https://gocheok.onlybible.kr/', mobile_web_url: 'https://gocheok.onlybible.kr/' });
});

// webp 머리에서 폭 · 높이(VP8 · VP8L · VP8X 세 꼴)
function webpSize(file) {
  const b = fs.readFileSync(file);
  assert.equal(b.toString('ascii', 0, 4) + b.toString('ascii', 8, 12), 'RIFFWEBP', file + ' 가 webp 가 아니다');
  const t = b.toString('ascii', 12, 16);
  if (t === 'VP8X') return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
  if (t === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
  if (t === 'VP8L') { const v = b.readUInt32LE(21); return { w: (v & 0x3fff) + 1, h: ((v >> 14) & 0x3fff) + 1 }; }
  assert.fail(file + ' 의 webp 꼴(' + t + ')을 모른다');
}

test('④ 그림 크기 — 묵상 그림(app.js MED_BG)이 모두 KM_IMG(카드가 싣는 폭 · 높이)와 같다', () => {
  const APP = read('app.js');
  const a = APP.indexOf('const MED_BG = {');
  const b = APP.indexOf('\n};\n', a);
  assert.ok(a >= 0 && b > a, 'app.js 에서 MED_BG 를 못 찾았다 — 이 검사가 낡았다');
  const box = {};
  vm.runInNewContext(APP.slice(a, b + 4) + '\nthis.MED_BG = MED_BG;', box);
  const ids = [...new Set(Object.values(box.MED_BG).flat())];
  assert.ok(ids.length >= 40, '그림 수가 이상하다 — 이 검사가 낡았다');
  assert.deepEqual(J(P.KM_IMG), { w: 1080, h: 1350 });
  for (const id of ids) assert.deepEqual(webpSize(path.join(ROOT, 'img', 'share', id + '.webp')), J(P.KM_IMG), id + '.webp 크기가 KM_IMG 와 다르다 — 그림마다 다르면 KM_IMG 를 표로 바꾼다');
});
```

- [ ] **Step 2: 실패 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/kakao-memo-pure.test.cjs 2>&1 | grep -E "^# (pass|fail)"
```
기대: `# pass 9` · `# fail 6`(`P.kmAuthUrl is not a function` · `P.kmRevokeForm is not a function` 등).

- [ ] **Step 3: 그림 크기를 재어 본다**(이 계획을 쓸 때 잰 값 — 묵상 그림은 모두 1080×1350 · `vf-*` 다섯은 말씀 액자라 쓰지 않는다 · `-t` 는 작은 판)

```bash
cd C:/Projects/v2-wt/kakao-memo && node -e "const fs=require('fs');const s={};for(const f of fs.readdirSync('img/share').filter((f)=>f.endsWith('.webp')&&!f.endsWith('-t.webp'))){const b=fs.readFileSync('img/share/'+f);const t=b.toString('ascii',12,16);const k=t+' '+(b.readUInt16LE(26)&16383)+'x'+(b.readUInt16LE(28)&16383);s[k]=(s[k]||0)+1}console.log(s)"
```
참고용 — 이 계획을 쓸 때(main 0275b22a)는 `{ 'VP8  1080x1350': 56, 'VP8  1080x1080': 5 }` 였다. 이 명령은 `img/share/` 의 webp 를 모두 세므로(말씀카드 그림이 같은 폴더에 있고 다른 세션이 철 카드를 자주 더한다 · `VP8 ` 꼴만 바르게 잰다) 수는 main 에 따라 다를 수 있다 — **수가 달라도 멈추지 않는다.** 판정은 Step 5 의 ④ 「그림 크기」 시험(app.js `MED_BG` 그림만 webp 세 꼴로 잼)이 하고, **그 시험이 빨개질 때만** 멈추고 `KM_IMG` 를 그림 이름 → 크기 표로 바꿀지 이름표 고침으로 알린다.

- [ ] **Step 4: 구현 — 순수 구간 끝 표식 위에 더한다**(Edit)

```ts
// ── 카카오에 보내는 글 ──
// 카드 그림 크기 — app.js MED_BG 의 묵상 그림 45장이 모두 1080×1350(4:5) · tests/kakao-memo-pure.test.cjs ④ 가 파일 머리를 읽어 지킨다
export const KM_IMG = { w: 1080, h: 1350 };

// 인가 주소 — ⚠️ 늘 scope=talk_message(빼면 앱의 [필수] · [선택] 동의 — 어드민 로그인용 — 로 동의 화면이 꾸려진다).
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
```

- [ ] **Step 5: 통과 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/kakao-memo-pure.test.cjs 2>&1 | grep -E "^# (pass|fail)" && node --test tests/api-split.test.cjs tests/store-review.test.cjs 2>&1 | grep -E "^# (pass|fail)"
```
기대: `# pass 15` · `# fail 0` · 이웃 `# pass 44` · `# fail 0`.

- [ ] **Step 6: 경로를 하나씩 올리고 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo
git add -- supabase/functions/api/kakao-memo.ts
git add -- tests/kakao-memo-pure.test.cjs
git diff --cached --stat
```
기대: 두 파일만.

- [ ] **Step 7: 커밋**(Edit 결과를 본 다음 응답에서)

```bash
cd C:/Projects/v2-wt/kakao-memo
git commit -m "feat(kakao-memo): 카톡 묵상 카카오 글 — 인가 주소(늘 talk_message) · 철회 본문 · 피드 카드 · 확인 메시지 · 그림 크기 + 시험

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD
```

---

## Task 7: 결과 나누기 · 차단기 · push_log note

**Files:**
- Modify: `supabase/functions/api/kakao-memo.ts` — 찾을 글 `// ── 카톡 묵상 — 순수 함수 (여기까지) ──` 바로 위에 Step 3 블록
- Modify: `tests/kakao-memo-pure.test.cjs` — 찾을 글 `// ── (다음 Task 의 시험은 이 줄 위에 덧붙인다) ──` 바로 위에 Step 1 블록

**Interfaces:**
- Consumes: T4 `KM_BREAKER` · 설계 「카카오 결과 나누기」 표(`docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md:141-157`) · 이름표 「push_log」 note 꼴 · 스펙과 다른 점 15 · 16.
- Produces: `kmClassifyRefresh(r)` · `kmClassifySend(r)` — 입력 `r = { status, body, err }`(`body` = JSON 으로 읽은 것 · 못 읽으면 null · `err` = `"timeout"` · `"network"` · null) → `{ kind, reason, code }`(`kind` = `ok` · `person` · `system` · `temp` · `unknown` · `other` · `reason` = person 일 때만 `token` · `scope` · `not-talk-user` · 아니면 "" · `code` = note 에 싣는 짧은 글자 — 카카오 오류 코드 · 없으면 `http{상태}` · ok 면 "") · `kmBreaker(kinds) → boolean` · `kmRunNote(c) → string`(c = `{ run, state, total, cleaned, broken, temp, unknown, other, guardian, changed, savefail, remaining, system, breaker, othercode: {코드: 건수} }` · 300자 안) · `kmNoteGet(note, key) → string | ""`. 내부(export 없음): `kmRes` · `kmSafeCode` · `KM_SEND_TEMP`.
- 처리 쪽(T10 · T12)이 지킬 것: 갱신 · 보내기 fetch 가 `AbortSignal.timeout` 으로 끊기면 `err: "timeout"`, 그 밖의 던짐은 `err: "network"`(갱신은 둘 다 일시 · 보내기는 timeout = **모름 = 보낸 것으로 친다**). **회차의 `ok` = `kmNoteGet(note, "system") === "" && kmNoteGet(note, "breaker") === ""` 이고 state 가 `no-key` · `tester-read-fail` 이 아님**(T12 가 정한 대로 — 그 둘은 `system:` 없이 state 로만 남고 감시는 `kmMonitorProblems` ⑦ 이 state 로 따로 알린다 · 두 번 울리지 않게) — 그 밖 코드가 잡은 수의 절반을 넘으면 `kmRunNote` 가 `system:other{코드}` 를 붙이므로 회차는 따로 셈하지 않는다(스펙과 다른 점 16).

- [ ] **Step 1: 실패하는 시험 — ⑤ 넷을 끝 표식 위에 더한다**(Edit)

```js
// ── ⑤ 결과 나누기 · 차단기 · note(T7) ──
const R = (status, body, err) => ({ status, body, err: err || null });
const K = (x) => { const o = J(x); return o.kind + (o.reason ? '/' + o.reason : '') + (o.code ? ' ' + o.code : ''); };

test('⑤ 토큰 갱신 나누기 — 설계 표 한 줄 = 시험 한 줄 · HTTP 상태가 아니라 error · error_code 로', () => {
  const rows = [
    [R(200, { access_token: 'a', token_type: 'bearer', expires_in: 21599 }), 'ok'],
    [R(200, { access_token: 'a', refresh_token: 'r', refresh_token_expires_in: 5183999 }), 'ok'],
    [R(400, { error: 'invalid_grant', error_code: 'KOE322', error_description: 'x' }), 'person/token KOE322'],
    [R(400, { error: 'invalid_grant' }), 'person/token invalid_grant'],
    [R(400, { error_code: 'KOE322' }), 'person/token KOE322'],
    [R(401, { error: 'invalid_client', error_code: 'KOE010' }), 'system KOE010'],
    [R(401, { error: 'invalid_client', error_code: 'KOE101' }), 'system KOE101'],
    [R(400, { error: 'unauthorized_client' }), 'system unauthorized_client'],
    [R(400, { error: 'invalid_request', error_code: 'KOE004' }), 'system KOE004'],
    [R(400, { error: 'invalid_request', error_code: 'KOE999' }), 'system KOE999'],
    [R(400, { error: 'invalid_request', error_code: 'KOE237' }), 'temp KOE237'],
    [R(429, null), 'temp http429'],
    [R(500, null), 'temp http500'],
    [R(503, { error: 'server_error' }), 'temp server_error'],
    [R(0, null, 'timeout'), 'temp timeout'],
    [R(0, null, 'network'), 'temp network'],
    [R(200, {}), 'system http200'],
    [R(400, null), 'system http400'],
  ];
  for (const [r, want] of rows) assert.equal(K(P.kmClassifyRefresh(r)), want, JSON.stringify(r));
  assert.equal(K(P.kmClassifyRefresh(R(401, { error: 'invalid_grant', error_code: 'KOE322' }))), 'person/token KOE322', '401 이어도 error 가 invalid_grant 면 사람 끊김');
  assert.equal(K(P.kmClassifyRefresh(R(400, { error: 'invalid_client', error_code: 'KOE010' }))), 'system KOE010', '400 이어도 invalid_client 면 시스템 — 시크릿을 바꾼 날 모두를 끊김으로 표시하지 않게');
  assert.equal(K(P.kmClassifyRefresh(null)), 'system http0');
});

test('⑤ 보내기 나누기 — 설계 표 한 줄 = 시험 한 줄 · 보내기 전 망 오류는 일시 · 보낸 뒤 시간 초과는 모름', () => {
  const rows = [
    [R(200, { result_code: 0 }), 'ok'],
    [R(401, { msg: 'x', code: -401 }), 'person/token -401'],
    [R(403, { msg: 'x', code: -402 }), 'person/scope -402'],
    [R(400, { msg: 'x', code: -501 }), 'person/not-talk-user -501'],
    [R(403, { msg: 'x', code: -5 }), 'system -5'],
    [R(500, { code: -1 }), 'temp -1'],
    [R(400, { code: -7 }), 'temp -7'],
    [R(400, { code: -10 }), 'temp -10'],
    [R(400, { code: -603 }), 'temp -603'],
    [R(503, { code: -9798 }), 'temp -9798'],
    [R(502, null), 'temp http502'],
    [R(0, null, 'network'), 'temp network'],
    [R(0, null, 'timeout'), 'unknown timeout'],
    [R(400, { msg: 'template', code: -2 }), 'other -2'],
    [R(400, { code: -3 }), 'other -3'],
    [R(400, null), 'other http400'],
    [R(200, { result_code: 1 }), 'other http200'],
  ];
  for (const [r, want] of rows) assert.equal(K(P.kmClassifySend(r)), want, JSON.stringify(r));
  assert.equal(K(P.kmClassifySend(R(200, { code: -401 }))), 'person/token -401', 'HTTP 상태가 아니라 code 로');
  assert.equal(K(P.kmClassifySend(R(401, { code: -2 }))), 'other -2', '401 이어도 code 가 -2 면 끊김이 아니다');
  assert.equal(K(P.kmClassifySend(R(400, { code: '-402' }))), 'person/scope -402', '글자로 온 code 도 숫자로 읽는다');
});

test('⑤ 차단기 — 처음 min(10, 처리 수) 명 가운데 「사람 끊김」 5명 이상', () => {
  const k = (s) => s.split('').map((c) => (c === 'p' ? 'person' : c === 'o' ? 'ok' : 'temp'));
  assert.equal(P.kmBreaker(k('ppppoooooo')), false, '10명 중 4명');
  assert.equal(P.kmBreaker(k('pppppooooo')), true, '10명 중 5명');
  assert.equal(P.kmBreaker(k('oooooopppppppp')), false, '열한째부터는 세지 않는다 — 처음 10명 중 4명');
  assert.equal(P.kmBreaker(k('pppppo')), true, '6명 중 5명');
  assert.equal(P.kmBreaker(k('pppp')), false, '4명뿐이면 넷 다 끊겨도 아니다');
  assert.equal(P.kmBreaker(k('ptptptptp')), true, '사이에 일시가 섞여도 처음 10명 중 5명');
  assert.equal(P.kmBreaker([]), false);
  assert.equal(P.kmBreaker(null), false);
});

test('⑤ note — 키 열 그대로 · 있을 때만 system · breaker · othercode · 그 밖 코드가 절반을 넘으면 system:other · 300자 · kmNoteGet 왕복', () => {
  const zero = 'run:a · state:ran · cleaned:0 · broken:0 · temp:0 · unknown:0 · other:0 · guardian:0 · changed:0 · savefail:0 · remaining:0';
  assert.equal(P.kmRunNote({}), zero);
  assert.equal(P.kmRunNote(null), zero);
  assert.equal(P.kmRunNote({ run: 'b', state: 'not-ready' }), zero.replace('run:a', 'run:b').replace('state:ran', 'state:not-ready'));
  assert.equal(P.kmRunNote({ run: 'zz' }), zero, '모르는 회차 표시는 a');
  assert.equal(P.kmRunNote({ broken: -3, temp: 'x', cleaned: 2.7 }), zero.replace('cleaned:0', 'cleaned:2'), '음수 · 글자는 0 · 소수는 버림');
  const n = P.kmRunNote({ run: 'a', state: 'system', total: 20, cleaned: 2, broken: 1, temp: 3, unknown: 1, other: 4, guardian: 1, changed: 1, savefail: 1, remaining: 5, system: 'KOE010', breaker: true, othercode: { '-2': 4 } });
  assert.equal(n, 'run:a · state:system · cleaned:2 · broken:1 · temp:3 · unknown:1 · other:4 · guardian:1 · changed:1 · savefail:1 · remaining:5 · system:KOE010 · breaker:1 · othercode:-2=4');
  for (const k of ['run', 'state', 'cleaned', 'broken', 'temp', 'unknown', 'other', 'guardian', 'changed', 'savefail', 'remaining', 'system', 'breaker', 'othercode'])
    assert.notEqual(P.kmNoteGet(n, k), '', k + ' 를 다시 읽는다');
  assert.equal(P.kmNoteGet(n, 'remaining'), '5');
  assert.equal(P.kmNoteGet(n, 'system'), 'KOE010');
  assert.equal(P.kmNoteGet(zero, 'system'), '', '없으면 빈 글');
  assert.equal(P.kmNoteGet(null, 'run'), '');
  // 그 밖 코드가 잡은 수의 절반을 넘으면 system:other{코드} — monitor 의 「system: 있음」 규칙이 경보한다(스펙과 다른 점 16)
  assert.equal(P.kmNoteGet(P.kmRunNote({ total: 10, other: 6, othercode: { '-2': 6 } }), 'system'), 'other-2');
  assert.equal(P.kmNoteGet(P.kmRunNote({ total: 10, other: 5, othercode: { '-2': 5 } }), 'system'), '', '꼭 절반은 넘은 것이 아니다');
  assert.equal(P.kmNoteGet(P.kmRunNote({ total: 10, system: '-5', othercode: { '-2': 9 } }), 'system'), '-5', '이미 시스템 오류면 그 코드');
  // 300자 · 코드는 영문 · 숫자 · - · _ 만(카카오가 보낸 글이 note 를 어지럽히지 않게)
  const many = {};
  for (let i = 0; i < 60; i++) many['-' + (100 + i)] = 1;
  assert.ok(P.kmRunNote({ total: 1000, othercode: many }).length <= 300);
  const odd = P.kmRunNote({ system: 'KOE<b>010 · x' });
  assert.equal(P.kmNoteGet(odd, 'system'), 'KOEb010x');
  assert.ok(!odd.includes('<'));
});
```

- [ ] **Step 2: 실패 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/kakao-memo-pure.test.cjs 2>&1 | grep -E "^# (pass|fail)"
```
기대: `# pass 15` · `# fail 4`(`P.kmClassifyRefresh is not a function` 등).

- [ ] **Step 3: 구현 — 순수 구간 끝 표식 위에 더한다**(Edit)

```ts
// ── 카카오 결과 나누기(설계 「카카오 결과 나누기」 표) — HTTP 상태가 아니라 kauth 의 error · error_code, kapi 의 code 로 ──
//   입력 r = { status, body, err } — body 는 JSON 으로 읽은 것(못 읽으면 null) · err = "timeout"(AbortSignal.timeout) · "network"(그 밖의 던짐) · null
//   → { kind, reason, code } — kind: ok · person(사람 끊김 · reason token | scope | not-talk-user) · system(회차 멈춤 · 경보 · 토큰 그대로) ·
//      temp(일시 — 잡힌 채 두면 05:20 회차가) · unknown(보낸 뒤 시간 초과 — 두 통 막기로 보낸 것으로 친다) · other(그 밖 — 줄 그대로 · note 에 코드별 건수)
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
// 토큰 갱신(POST kauth /oauth/token · grant_type=refresh_token)
export function kmClassifyRefresh(r) {
  const o = r && typeof r === "object" ? r : {};
  if (o.err === "timeout" || o.err === "network") return kmRes("temp", "", o.err);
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
  if (o.err === "network") return kmRes("temp", "", "network");      // 보내기 전 망 오류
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
// 차단기 — 처음 처리한 min(10, 처리 수) 명 가운데 「사람 끊김」이 5명 이상이면 앱 전체 문제(회차를 멈추고 그 끊김 표시는 하지 않는다)
export function kmBreaker(kinds) {
  const list = Array.isArray(kinds) ? kinds : [];
  const n = Math.min(KM_BREAKER.first, list.length);
  let p = 0;
  for (let i = 0; i < n; i++) if (list[i] === "person") p++;
  return p >= KM_BREAKER.person;
}
// push_log note — "run:a · state:ran · cleaned:0 · … · remaining:0"(+ 있을 때만 system:{코드} · breaker:1 · othercode:{코드}={건수}) · 건수 · 코드만 · 300자 안.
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
  return parts.concat(ocParts).join(" · ").slice(0, 300);
}
// note 에서 key 의 값(첫 번째) — 없으면 ""
export function kmNoteGet(note, key) {
  if (typeof note !== "string" || !key) return "";
  const head = key + ":";
  for (const p of note.split(" · ")) if (p.indexOf(head) === 0) return p.slice(head.length);
  return "";
}
```

- [ ] **Step 4: 통과 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/kakao-memo-pure.test.cjs 2>&1 | grep -E "^# (pass|fail)" && node --test tests/api-split.test.cjs 2>&1 | grep -E "^# (pass|fail)"
```
기대: `# pass 19` · `# fail 0` · api-split `# pass 8` · `# fail 0`.

- [ ] **Step 5: 경로를 하나씩 올리고 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo
git add -- supabase/functions/api/kakao-memo.ts
git add -- tests/kakao-memo-pure.test.cjs
git diff --cached --stat
```

- [ ] **Step 6: 커밋**(Edit 결과를 본 다음 응답에서)

```bash
cd C:/Projects/v2-wt/kakao-memo
git commit -m "feat(kakao-memo): 카톡 묵상 결과 나누기(설계 표 그대로) · 차단기(10명 중 5) · push_log note 꼴 + 시험

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD
```

---

## Task 8: `kmDayBg` — 앱 `medDayLook` 과 같은 그날 그림(사본 + 800일 맞대기)

**왜:** 서버는 app.js 를 들여올 수 없어 그림 표와 고르기를 **사본**으로 둔다. app.js 의 `MED_BG` · `medDayLook` · `MED_BG_OPEN` 을 누가 고치고 사본을 잊으면 카드 그림과 묵상 창 그림이 조용히 갈린다 — 이 시험이 빨개지게 한다. `getTodayMeditation` 은 `dayNumber` 를 주지 않고, `_shared.ts` 의 `ymdDayNumber` 는 다시 선언할 수 없어(api-split ③) 새 이름 `kmYmdDay` 로 센다(스펙과 다른 점 8).

**Files:**
- Modify: `supabase/functions/api/kakao-memo.ts` — 찾을 글 `// ── 카톡 묵상 — 순수 함수 (여기까지) ──` 바로 위에 Step 3 블록
- Create: `tests/kakao-memo-bg.test.cjs`
- Modify: `tools/preflight.py` — 찾을 글 `PURE_TESTS += ["tests/kakao-memo-pure.test.cjs"]`(T4 · 하나뿐) 바로 아래

**Interfaces:**
- Consumes: `app.js:4553` `MED_BG_OPEN` · `app.js:4555-4565` `MED_BG` · `app.js:4567` `MED_FONTS` · `app.js:4576-4588` `medDayLook(day)` · `app.js:2023` `kstDayNumber` 셈 · `tests/med-look.test.cjs` 의 `cut` 꼴.
- Produces: `KM_BG_OPEN`(= app.js `MED_BG_OPEN` · 지금 `true` · false 면 늘 `KM_BG.all[0]`) · `KM_BG`(= app.js `MED_BG` 사본 — 여섯 묶음) · `kmYmdDay(ymd) → int | null`(`"YYYY-MM-DD"` → 1970-01-01 부터 센 날 · 꼴이 틀리면 null) · `kmDayBg(day) → 그림 이름`(정수가 아니면 `KM_BG.all[0]`). 쓰는 법(T12): `kmDayBg(kmYmdDay(med.date))`.

- [ ] **Step 1: 실패하는 시험 — `tests/kakao-memo-bg.test.cjs` 를 Write 도구로 만든다**

```js
// 💬 카톡 묵상 — 카드 그림(kmDayBg)이 앱 묵상 창(app.js medDayLook)과 같은 날 같은 그림을 고르는가(2026-12-24 · 꾸러미 없음 · preflight 가 건다)
//
//   node --test tests/kakao-memo-bg.test.cjs
//
// 왜: 서버(supabase/functions/api/kakao-memo.ts)는 app.js 를 들여올 수 없어 표(KM_BG)와 고르기(kmDayBg)를 사본으로 둔다.
//   app.js 의 MED_BG · medDayLook · MED_BG_OPEN 을 고치고 사본을 잊으면 카드 그림과 묵상 창 그림이 조용히 갈린다 — 800일을 맞대어 빨개진다.
//   빨개지면 kakao-memo.ts 의 KM_BG · KM_BG_OPEN · kmDayBg 를 app.js 와 같게 고친다.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const ROOT = path.join(__dirname, '..');
const APP = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8').replace(/\r\n/g, '\n');
const SRC = fs.readFileSync(path.join(ROOT, 'supabase', 'functions', 'api', 'kakao-memo.ts'), 'utf8').replace(/\r\n/g, '\n');

const cut = (src, a, b) => { const i = src.indexOf(a); assert.ok(i >= 0, a + ' 를 못 찾았다 — 이 검사가 낡았다'); const j = src.indexOf(b, i + a.length); assert.ok(j > i, a + ' 끝을 못 찾았다'); return src.slice(i, j + b.length); };
const box = {};
vm.runInNewContext(cut(APP, 'const MED_BG = {', '\n};\n') + cut(APP, 'const MED_FONTS = [', '\n];\n') + cut(APP, 'function medDayLook(day) {', '\n}\n')
  + '\nthis.MED_BG = MED_BG; this.medDayLook = medDayLook;', box);
const S = SRC.indexOf('// ── 카톡 묵상 — 순수 함수 (여기부터) ──');
const E = SRC.indexOf('// ── 카톡 묵상 — 순수 함수 (여기까지) ──');
assert.ok(S >= 0 && E > S, 'kakao-memo.ts 에서 순수 구간 표식을 못 찾았다');
const ctx = vm.createContext({ crypto: globalThis.crypto, TextEncoder, TextDecoder, atob, btoa, AbortSignal, URLSearchParams });
const K = vm.runInContext(SRC.slice(S, E).replace(/^export /gm, '') + '\n;({ KM_BG, KM_BG_OPEN, kmYmdDay, kmDayBg })', ctx);
const J = (x) => JSON.parse(JSON.stringify(x));
const dayOf = (s) => Math.floor(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 86400000);   // app.js kstDayNumber 와 같은 셈
const ymdOf = (d) => new Date(d * 86400000).toISOString().slice(0, 10);

test('표 — KM_BG 는 app.js MED_BG 와 같다 · KM_BG_OPEN 은 MED_BG_OPEN 과 같다 · 그림 파일이 있다', () => {
  assert.deepEqual(J(K.KM_BG), J(box.MED_BG), 'app.js MED_BG 를 고쳤으면 kakao-memo.ts KM_BG 사본도');
  const m = /const MED_BG_OPEN = (true|false);/.exec(APP);
  assert.ok(m, 'app.js 에서 MED_BG_OPEN 을 못 찾았다 — 이 검사가 낡았다');
  assert.equal(K.KM_BG_OPEN, m[1] === 'true', 'MED_BG_OPEN 을 바꿨으면 KM_BG_OPEN 도');
  for (const id of Object.values(J(K.KM_BG)).flat()) assert.ok(fs.existsSync(path.join(ROOT, 'img', 'share', id + '.webp')), id + '.webp 가 없다 — 카드 그림이 깨진다');
});

test('kmYmdDay — 앱 셈과 같다 · 꼴이 틀리거나 없는 날이면 null', () => {
  for (const s of ['1970-01-01', '2026-12-24', '2027-01-01', '2028-02-29', '2026-11-23']) assert.equal(K.kmYmdDay(s), dayOf(s), s);
  for (const s of ['2026-13-01', '2026-02-30', '2027-02-29', '20261224', '2026/12/24', '2026-1-01', '', null, 20261224, '0000-01-01'])
    assert.equal(K.kmYmdDay(s), null, JSON.stringify(s));
});

test('kmDayBg — 800일 동안 앱 medDayLook 과 같은 그림(성탄 11/23~12/31 두 번 · 철 바뀌는 날 포함) · 날 수가 아니면 첫 그림', () => {
  const want = (d) => (K.KM_BG_OPEN ? box.medDayLook(d).bg : J(K.KM_BG).all[0]);
  const check = (from, n) => { for (let d = from; d < from + n; d++) assert.equal(K.kmDayBg(d), want(d), ymdOf(d) + ' 그림이 앱과 다르다'); };
  check(dayOf('2026-01-01'), 800);                      // 2026-01-01 ~ 2028-03-10 — 성탄 2026 · 2027 · 철 바뀌는 날 여럿
  check(Math.floor(Date.now() / 86400000) - 400, 800);  // 오늘 앞뒤 — 해가 바뀌어도 시험이 낡지 않게
  assert.equal(K.kmDayBg(K.kmYmdDay('2026-12-24')), want(dayOf('2026-12-24')), '쓰는 꼴 그대로 — kmDayBg(kmYmdDay(med.date))');
  for (const v of [null, undefined, NaN, 1.5, '20000']) assert.equal(K.kmDayBg(v), J(K.KM_BG).all[0], JSON.stringify(v));
});
```

- [ ] **Step 2: 실패 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/kakao-memo-bg.test.cjs 2>&1 | grep -E "ReferenceError|^# (pass|fail)" | head -3
```
기대: `ReferenceError: KM_BG is not defined` · `# fail 1`.

- [ ] **Step 3: 구현 — 순수 구간 끝 표식 위에 더한다**(Edit · 표는 app.js `MED_BG` 의 값을 **차례까지 그대로**)

```ts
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
```

- [ ] **Step 4: 통과 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/kakao-memo-bg.test.cjs tests/kakao-memo-pure.test.cjs tests/med-look.test.cjs 2>&1 | grep -E "^# (pass|fail)" && node --test tests/api-split.test.cjs 2>&1 | grep -E "^# (pass|fail)"
```
기대: `# pass 27`(bg 3 · pure 19 · med-look 5 — 한 번에 돌려 셈이 합쳐 나온다) · `# fail 0` · api-split `# pass 8` · `# fail 0`.

- [ ] **Step 5: `tools/preflight.py` 에 등록**(Edit) — 찾을 글 `PURE_TESTS += ["tests/kakao-memo-pure.test.cjs"]` → 바꿀 글: 그 줄 + 빈 줄 + 아래 두 줄

```python

# 💬 카톡 묵상(2026-12-24) — 카드 그림 kmDayBg 가 앱 medDayLook 과 800일 같은가 · KM_BG · KM_BG_OPEN 이 app.js 사본과 같은가 · kmYmdDay(app.js 를 고치면 여기가 빨개진다)
PURE_TESTS += ["tests/kakao-memo-bg.test.cjs"]
```

- [ ] **Step 6: 경로를 하나씩 올리고 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo
git add -- supabase/functions/api/kakao-memo.ts
git add -- tests/kakao-memo-bg.test.cjs
git add -- tools/preflight.py
git diff --cached --stat
```
기대: 세 파일만.

- [ ] **Step 7: 커밋**(Edit 결과를 본 다음 응답에서)

```bash
cd C:/Projects/v2-wt/kakao-memo
git commit -m "feat(kakao-memo): 카드 그림 kmDayBg — 앱 medDayLook 사본(KM_BG · KM_BG_OPEN · kmYmdDay) + 800일 맞대기 시험

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD
```

---

## Task 9: `kmMonitorProblems` — 매일 감시 판정(순수) + 구역 B 이름표 맞대기

**Files:**
- Modify: `supabase/functions/api/kakao-memo.ts` — 찾을 글 `// ── 카톡 묵상 — 순수 함수 (여기까지) ──` 바로 위에 Step 3 블록
- Modify: `tests/kakao-memo-pure.test.cjs` — 찾을 글 `// ── (다음 Task 의 시험은 이 줄 위에 덧붙인다) ──` 바로 위에 Step 1 블록

**Interfaces:**
- Consumes: T7 `kmNoteGet` · `kmRunNote`(시험이 줄을 만들 때) · note 꼴 · 선례 `index.ts:6526-6542` `dutyRemindProblems`(「흔적이 생긴 뒤부터」 · 문제 글 배열).
- Produces: `kmMonitorProblems(v) → string[]` — `v = { gate, readError, links, rows }` · `gate` 는 **`true` 만 열림**(T14 가 문 값이 `"on"` · `"test"` 면 `true` 로 만든다 — `"test"` 의 명단은 `links` 를 셀 때 거른다 · 문 읽기 실패는 닫힘) · `readError` = 연결 수나 push_log 를 못 읽음 · `links` = 보낼 수 있는 연결 수(토큰 있음 · `broken_at is null` · test 면 명단 안) · `rows` = 오늘 KST 의 `kakao-daily` 줄 `{ sent, failed, total, note, sent_at }` 시각 오름차순 · 경보 글은 모두 `💬 카톡 묵상 —` 로 시작하고 건수 · 코드만 싣는다.
- 규칙(차례): ① 닫힘 → `[]` ② `readError` → 경보 하나 ③ `links ≤ 0` → `[]`(흔적 전 헛경보 없음 · 기준점 A14) ④ 줄 없음 ⑤ `system:` 있음 — 회차를 멈춘 코드는 「멈췄습니다 — 살필 곳: …」 글(살필 곳은 코드에 맞춘다 — KOE… · refresh-… · send-5 · decrypt 는 「카카오 콘솔 · api 시크릿」, T12 의 door-read · med · claim · read · sent-write · throw 는 「DB · api 로그」 · 둘이 섞이면 둘 다), T7 `kmRunNote` 가 붙인 `other{코드}`(그 밖 코드 하나가 잡은 수의 절반을 넘음 · 회차는 끝까지 돌았다)는 「절반을 넘었습니다 — 카드 템플릿 · 그림 주소 · api 로그」 글로 따로 ⑥ 차단기(`breaker:1` · `state:breaker`) ⑦ `state:no-key` · `state:tester-read-fail` ⑧ not-ready 아닌 줄들 sent 합 0 이고 total 합 > 0 ⑨ 마지막 줄 `remaining > 0` ⑩ 끊김 합 ≥ max(3, total 합의 30%). **⑥⑦ 은 설계 감시 목록에 없던 것을 이 계획이 더했다**(설계 「차단기 → 회차를 멈추고 경보」 · 시크릿이 빠지면 아무도 못 받는데 다른 규칙은 total 0 이라 조용하다).

- [ ] **Step 1: 실패하는 시험 — ⑥ 둘 · ⑦ 하나를 끝 표식 위에 더한다**(Edit)

```js
// ── ⑥ 감시 판정 · ⑦ 이름표(T9) ──
const ROW = (nums, c) => ({ sent: 0, failed: 0, total: 0, sent_at: '2026-12-24T20:00:05Z', ...nums, note: P.kmRunNote({ ...(c || {}), total: (nums && nums.total) || 0 }) });
const MON = (o) => J(P.kmMonitorProblems(o));
const has = (list, word) => list.some((s) => s.includes(word));

test('⑥ kmMonitorProblems — 닫힘 · 연결 0 은 조용 · 읽기 오류는 하나 · 모두 정상이면 []', () => {
  assert.deepEqual(MON({ gate: false, readError: true, links: 5, rows: [] }), [], '닫힘이면 아무것도 안 본다');
  assert.deepEqual(MON({ gate: 'on', links: 5, rows: [] }), [], 'gate 는 true 만 열림');
  assert.deepEqual(MON(null), []);
  assert.equal(MON({ gate: true, readError: true, links: 0, rows: [] }).length, 1, '읽기 오류는 경보 하나');
  assert.deepEqual(MON({ gate: true, links: 0, rows: [] }), [], '보낼 연결이 없으면 조용(문을 연 첫날 · 크론 전 헛경보 없음)');
  const ok = [ROW({ sent: 18, total: 20 }, { run: 'a', broken: 1, temp: 1 }), ROW({ sent: 2, total: 2 }, { run: 'b' })];
  assert.deepEqual(MON({ gate: true, links: 22, rows: ok }), [], '정상');
  assert.deepEqual(MON({ gate: true, links: 3, rows: [ROW({}, { state: 'not-ready' }), ROW({}, { run: 'b', state: 'not-ready' })] }), [], '묵상 준비 중인 날은 조용');
});

test('⑥ kmMonitorProblems — 규칙 하나씩 · 건수만', () => {
  const one = (rows, links) => MON({ gate: true, links: links == null ? 5 : links, rows });
  const none = one([]);
  assert.equal(none.length, 1);
  assert.ok(has(none, '기록이 없습니다'));
  const sys = one([ROW({ total: 20 }, { state: 'system', system: 'KOE010' })]);
  assert.ok(has(sys, 'KOE010'), 'system: 있음');
  assert.ok(has(sys, '카카오 콘솔') && !has(sys, 'DB'), '카카오 쪽 코드(KOE010)는 카카오 콘솔 · api 시크릿을 보라고');
  const dbw = one([ROW({ sent: 1, total: 1 }, { state: 'system', system: 'sent-write' })]);
  assert.ok(has(dbw, 'DB') && !has(dbw, '카카오 콘솔'), 'DB 쓰기 장애(sent-write)는 카카오 콘솔이 아니라 DB · api 로그를 보라고');
  const oth = one([ROW({ sent: 4, total: 10 }, { other: 6, othercode: { '-2': 6 } })]);
  assert.ok(has(oth, '절반') && !has(oth, '멈췄습니다'), '그 밖 코드가 절반을 넘은 회차는 「멈췄다」가 아니다 — 끝까지 돌았다');
  const z = one([ROW({ total: 3 }, { temp: 3 })]);
  assert.equal(z.length, 1);
  assert.ok(has(z, '0건'), '보낸 수 0 · 잡은 수 > 0');
  assert.deepEqual(one([ROW({ total: 0 }, { state: 'not-ready' }), ROW({ sent: 4, total: 4 }, { run: 'b' })]), [], 'not-ready 줄은 보낸 수 0 규칙에서 뺀다');
  const rem = one([ROW({ sent: 10, total: 20 }, { remaining: 10 }), ROW({ sent: 5, total: 5 }, { run: 'b', remaining: 3 })]);
  assert.equal(rem.length, 1);
  assert.ok(has(rem, '3명'), '마지막 줄 remaining > 0');
  assert.deepEqual(one([ROW({ sent: 10, total: 20 }, { remaining: 10 }), ROW({ sent: 10, total: 10 }, { run: 'b' })]), [], '앞 회차가 남겨도 뒤 회차가 다 했으면 조용');
  assert.equal(one([ROW({ sent: 14, total: 20 }, { broken: 6 })]).length, 1, '20명 중 끊김 6 = 30% → 경보');
  assert.deepEqual(one([ROW({ sent: 15, total: 20 }, { broken: 5 })]), [], '20명 중 5 → 조용');
  assert.equal(one([ROW({ sent: 2, total: 5 }, { broken: 3 })]).length, 1, '5명 중 3 — 최소 3');
  assert.deepEqual(one([ROW({ sent: 3, total: 5 }, { broken: 2 })]), [], '5명 중 2 → 조용');
  assert.equal(one([ROW({ sent: 7, total: 8 }, { broken: 1 }), ROW({ sent: 0, total: 2 }, { run: 'b', broken: 2 })]).length, 1, '두 줄을 합쳐 10명 중 3');
  assert.ok(has(one([ROW({ total: 10 }, { state: 'breaker', breaker: true })]), '차단기'), '차단기로 멈춘 회차');
  assert.ok(has(one([ROW({}, { state: 'no-key' })]), 'no-key'), '시크릿이 빠진 회차');
  assert.ok(has(one([ROW({}, { state: 'tester-read-fail' })]), 'tester-read-fail'), '시험 참여자 명단을 못 읽은 회차');
  for (const s of [...none, ...sys, ...oth, ...z, ...rem]) {
    assert.ok(s.startsWith('💬 카톡 묵상 —'), s);
    assert.ok(!/[0-9a-f]{8}-[0-9a-f]{4}/.test(s), '경보 글에 계정 번호 꼴: ' + s);
  }
});

test('⑦ 이름표 — 구역 B 가 내놓는 이름이 순수 구간에 모두 export 돼 있다(T10~T14 가 기댄다)', () => {
  const want = ['KM_CONFIG_KEY', 'KM_BATCH', 'KM_CONCURRENCY', 'KM_FETCH_TIMEOUT_MS', 'KM_RUN_BUDGET_MS', 'KM_DESC_MAX', 'KM_STATE_TTL_MS', 'KM_BREAKER', 'KM_ENVS',
    'KM_SITE', 'KM_KAUTH', 'KM_KAPI', 'KM_IMG', 'KM_BG', 'KM_BG_OPEN', 'kmGate', 'kmDoor', 'kmEnv', 'kmConf', 'kmB64', 'kmUnB64', 'kmB64u', 'kmUnB64u', 'kmDeriveKey',
    'kmSealState', 'kmOpenState', 'kmSealToken', 'kmOpenToken', 'kmAuthUrl', 'kmRevokeForm', 'kmYmdDay', 'kmDayBg', 'kmDesc', 'kmFeedTemplate', 'kmWelcomeTemplate',
    'kmClassifyRefresh', 'kmClassifySend', 'kmBreaker', 'kmRunNote', 'kmNoteGet', 'kmMonitorProblems'];
  for (const n of want) assert.ok(NAMES.includes(n), n + ' 가 순수 구간에 export 돼 있지 않다');
});
```

- [ ] **Step 2: 실패 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/kakao-memo-pure.test.cjs 2>&1 | grep -E "^# (pass|fail)"
```
기대: `# pass 19` · `# fail 3`(`P.kmMonitorProblems is not a function` · ⑦ `kmMonitorProblems 가 순수 구간에 export 돼 있지 않다`).

- [ ] **Step 3: 구현 — 순수 구간 끝 표식 위에 더한다**(Edit)

```ts
// ── 매일 감시(monitor · 07:12) — 순수 판정 · index.ts monitor 가 부른다(T14) ──
//   v = { gate, readError, links, rows } — gate: 문이 열렸나(true 만 열림) · readError: 연결 수나 push_log 를 못 읽었나 ·
//   links: 보낼 수 있는 연결 수(토큰 있음 · 끊김 아님 · test 면 명단 안) · rows: 오늘(KST) kakao-daily 줄 { sent, failed, total, note, sent_at } 시각 오름차순.
//   → 경보 글들([] = 조용) · 건수 · 코드만(이름 · 계정 번호 없음).
//   ⚠️ 연결이 한 명도 없으면 조용하다 — 문을 연 첫날 · 크론을 걸기 전 · 아무도 안 켰을 때 헛경보가 없게(dutyRemindProblems 의 「흔적이 생긴 뒤부터」 꼴).
export function kmMonitorProblems(v) {
  const o = v && typeof v === "object" ? v : {};
  if (o.gate !== true) return [];
  if (o.readError) return ["💬 카톡 묵상 — 연결 · 회차 기록을 읽지 못했습니다(kakao_memo_links · push_log) — 표가 있는지 · api 로그를 확인하세요"];
  const links = Math.floor(Number(o.links));
  if (!(links > 0)) return [];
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
  const hard = sys.filter((c) => c.indexOf("other") !== 0), many = sys.filter((c) => c.indexOf("other") === 0);
  if (hard.length) {
    // 살필 곳을 코드에 맞춘다 — door-read · med · claim · read · sent-write · throw 는 DB · 코드 쪽(카카오 콘솔을 볼 일이 아니다) · 그 밖(KOE… · refresh-… · send-5 · decrypt)은 카카오 콘솔 · api 시크릿
    const dbStops = ["door-read", "med", "claim", "read", "sent-write", "throw"];
    const where = [];
    if (hard.some((c) => dbStops.indexOf(c) < 0)) where.push("카카오 콘솔 · api 시크릿");
    if (hard.some((c) => dbStops.indexOf(c) >= 0)) where.push("DB · api 로그");
    out.push("💬 카톡 묵상 — 시스템 오류로 회차가 멈췄습니다(코드 " + hard.join(", ") + ") — 살필 곳: " + where.join(" / ") + "(토큰은 그대로 있습니다)");
  }
  if (many.length) out.push("💬 카톡 묵상 — 같은 카카오 오류가 잡은 수의 절반을 넘었습니다(코드 " + many.join(", ") + ") — 카드 템플릿(kmFeedTemplate) · 그림 주소 · api 로그를 확인하세요(회차는 끝까지 돌았습니다)");
  if (breaker) out.push("💬 카톡 묵상 — 처음 10명 가운데 5명 이상이 끊김으로 나와 회차를 멈췄습니다(차단기) — 카카오 쪽에서 바뀐 것이 있는지 확인하세요");
  for (const st of stuck) out.push("💬 카톡 묵상 — 오늘 회차가 " + st + " 로 끝났습니다(보낼 연결 " + links + "명) — " + (st === "no-key" ? "api 시크릿(KAKAO_MEMO_*)" : "시험 참여자 명단(ministryTesters)") + "을 확인하세요");
  if (sentLive === 0 && totalLive > 0) out.push("💬 카톡 묵상 — 오늘 보낸 것이 0건입니다(잡은 " + totalLive + "명)");
  const rem = num(kmNoteGet(noteOf(rows[rows.length - 1]), "remaining"));
  if (rem > 0) out.push("💬 카톡 묵상 — 시간 한도로 " + rem + "명이 남은 채 마지막 회차가 끝났습니다 — 회차를 손으로 한 번 더 부르세요(docs/notes/kakao-memo.md)");
  if (broken >= Math.max(3, total * 0.3)) out.push("💬 카톡 묵상 — 오늘 끊김 " + broken + "건(잡은 " + total + "명) — 동의 철회가 몰렸거나 카카오 쪽 변화일 수 있습니다");
  return out;
}
```

- [ ] **Step 4: 통과 확인 — 구역 B 전체 · 폴더를 읽는 이웃 시험 · 파일 전체가 vm 에 실리는지**

```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/kakao-memo-pure.test.cjs tests/kakao-memo-bg.test.cjs tests/api-split.test.cjs tests/store-review.test.cjs tests/med-look.test.cjs 2>&1 | grep -E "^# (pass|fail)"
```
기대: `# pass 74`(pure 22 · bg 3 · api-split 8 · store-review 36 · med-look 5) · `# fail 0`. ① 의 `new vm.Script(SRC…)` 가 파일 전체를, `P` 가 순수 구간 전체를 싣는다 — 둘 다 통과면 「순수 구간 전체가 vm 으로 실린다」.

- [ ] **Step 5: 역슬래시 · 바깥 주소를 한 번 더 눈으로**(시험이 보지만 커밋 전에 한 줄로)

```bash
cd C:/Projects/v2-wt/kakao-memo && node -e "const s=require('fs').readFileSync('supabase/functions/api/kakao-memo.ts','utf8');console.log('backslash', s.indexOf(String.fromCharCode(92)), 'hosts', [...new Set(s.match(/https:[/][/][a-z0-9.-]+/g))].join(' '))"
```
기대: `backslash -1 hosts https://gocheok.onlybible.kr https://kauth.kakao.com https://kapi.kakao.com`.

- [ ] **Step 6: 경로를 하나씩 올리고 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo
git add -- supabase/functions/api/kakao-memo.ts
git add -- tests/kakao-memo-pure.test.cjs
git diff --cached --stat
```

- [ ] **Step 7: 커밋**(Edit 결과를 본 다음 응답에서)

```bash
cd C:/Projects/v2-wt/kakao-memo
git commit -m "feat(kakao-memo): 카톡 묵상 감시 판정 kmMonitorProblems(닫힘 · 연결 0 조용 · 줄 없음 · system · 차단기 · no-key · 0건 · 남은 수 · 끊김 30%) + 이름표 시험

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD
```

---

## Task 10: 처리 — 액션별 앞단 · `kmStatus` · `kmStart` · `kmOff` · 동의 철회 · `kmPurge`

**왜:** 순수 부품(T4~T9)을 실제 DB · 카카오와 잇는 첫 구간이다. 앞단을 액션마다 다르게 두는 까닭은 「스펙과 다른 점」 5 — 이미 연결한 분은 문이 닫혀도 · 🧪 명단에서 빠져도 **끌 수 있어야** 하고(`kmStatus` · `kmOff` 는 문을 안 본다), 끄기에 확인 번호를 물으면 휴대폰을 바꾼 분이 영영 못 끈다. 끄기 · 거두기는 모두 **`talk_message` 동의 철회 + 우리 줄 삭제**이고, 철회가 실패해도 줄은 지운다(Global Constraints — 연결 끊기 · 로그아웃 주소는 파일에 글자로도 없다). 표가 아직 없는 DB(운영에 코드가 먼저 나간 때)에서도 `off` · `closed` 로 조용해야 한다. `index.ts` 와는 아직 잇지 않는다(T13) — 이 Task 의 코드는 어디서도 불리지 않는다.

**Files:**
- Modify: `supabase/functions/api/kakao-memo.ts` — 찾을 글 `// ── 카톡 묵상 — 순수 함수 (여기까지) ──`(T4 의 끝 표식 · 파일에 하나뿐) → 바꿀 글: 그 줄 + 아래 처리 구간(파일 끝까지 · 끝 표식 `// ── 카톡 묵상 — 처리 함수 (끝) ──` 포함)
- Create: `tests/kakao-memo-api.test.cjs`(⑩~⑬ · 끝 표식 `// ── (다음 Task 의 시험은 이 줄 위에 덧붙인다) ──` — T11 이 ⑭~⑯, T13 이 ⑰ 을 그 위에 더한다)
- Modify: `tools/preflight.py` — 찾을 글 `PURE_TESTS += ["tests/kakao-memo-bg.test.cjs"]`(T8 이 넣은 줄 · 하나뿐) 바로 아래

**Interfaces:**
- Consumes(구역 B 순수 구간 — 이름표 그대로): `KM_CONFIG_KEY` · `KM_BATCH` · `KM_RUN_BUDGET_MS` · `KM_FETCH_TIMEOUT_MS` · `KM_KAUTH` · `KM_KAPI` · `kmGate(value, isTester)` · `kmEnv(v)` · `kmConf(getEnv) → { rest, secret, redirect, ke } | null` · `kmSealState({uid, env, iat}, ke)` · `kmOpenState(s, ke, nowMs)` · `kmOpenToken(row, uid, ke)`(못 풀면 던짐) · `kmAuthUrl(conf, state)` · `kmRevokeForm()` · `kmClassifyRefresh(r)` · `kmClassifySend(r)` / `KM_DEPS` 칸(이름표 — `db` · `storeUid` · `needsGuardian` · `lifeError` · `ministryTesterIds` · `getTodayMeditation` · `fetch` · `env` · `now` · `kstDay`) / 선례 `supabase/functions/api/pray-topics.ts:270-290`(ptFront 의 users 읽기 · `deps.lifeError(b)`) · `tests/pt-api.test.cjs`(가짜 db 꼴) · 이름표 「시험 vm 맥락」.
- Produces: `export const KM_ACTION_NAMES = ["kmStatus", "kmStart", "kmFinish", "kmOff"]` · `KM_FRONT`(액션별 `{ door, guardian, pin }`) · `KM_HANDLERS`(같은 열) · `export async function kmAction(name, b, deps)`(모르는 이름 → `bad-op`) · `export async function kmPurge(b, deps) → { ok:true, removed, revoked, remaining } | { ok:false, error:"bad-target" | "db" }` · 내부 도우미 `kmOpenFor(deps, uid)` · `kmFront(name, rawUid, b, deps) → { uid } | { error }` · `kmFetch(deps, url, init) → { status, body, err }` · `kmRefresh(deps, conf, refresh) → { kind, reason, code, access, refresh }` · `kmSend(deps, access, tpl)` · `kmRevoke(deps, access) → boolean`(던지지 않음) · `kmCas(deps, uid, iv, patch) → 바뀐 줄 수 | -1` · `kmAccessForRevoke(deps, conf, row, uid)` · 상수 `KM_LINKS = "kakao_memo_links"` · `KM_FORM` · `kmStatus → { ok:true, link }` · `kmStart → { ok:true, url }` · `kmFinish` 첫 판(state 풀기까지 · T11 이 통째로 바꾼다) · `kmOff → { ok:true }` · 처리 구간 끝 표식 `// ── 카톡 묵상 — 처리 함수 (끝) ──`(T12 가 그 위에 더한다).

**정한 것(이름표에 없던 자리 — 돌려줄 글에 적었다):** 앞단 차례 = user_id 꼴 → 문 → users 줄(읽기 오류 `db`) → 어린 부서 → 확인 번호(`KM_FRONT` 가 켠 것만) — 시크릿은 `kmStart` 의 앞단 뒤. `kmOff` 는 줄을 못 읽거나 못 지우면 `db`(「껐어요」라고 거짓말하지 않는다). `kmPurge` 는 비교 후 바꾸기가 아니라 `user_id` 로 지운다(운영자 거두기 — 그사이 새 토큰이 저장됐어도 지우는 것이 뜻).

- [ ] **Step 1: 실패하는 시험부터 — `tests/kakao-memo-api.test.cjs` 를 Write 도구로 만든다**(정규식에 역빗금이 든다 — heredoc 금지 · Global Constraints 도구 함정 ②)

```js
// 💬 카톡으로 묵상 받기 — 서버 처리 함수(가짜 db · 가짜 카카오) · index.ts 이음(2026-12-24 · docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md)
//
//   node --test tests/kakao-memo-api.test.cjs
//
// ⚠️ 꾸러미를 쓰지 않는다(node:test·node:assert·node:fs·node:path·node:vm·node:crypto 뿐) — tools/preflight.py 가 배포 앞 그물에 건다.
//
// 무엇을 지키나
//   ⑩ 액션 열 · 앞단 — kmStatus · kmOff 는 문과 상관없이 · kmStart 는 문 · 어린 부서(guardian_ok_at 과 상관없이) · 확인 번호 · 시크릿
//   ⑪ kmStart — 인가 주소에 늘 scope=talk_message · state 를 풀면 uid · env · iat · 주소에 uid 가 안 보인다 · 카카오를 부르지 않는다
//   ⑫ kmStatus · kmOff — on/off/broken · 표가 없으면 off · 끄기 = 갱신 → talk_message 철회 → 줄 삭제(실패해도 지움 · 결과는 안 돌려줌)
//   ⑬ kmPurge — 한 분 · 모두(20명씩 · 시간 한도 → remaining) · 건수만
//   ⑭~⑯ kmFinish(Task 11) · ⑰ index.ts 이음(Task 13)
//   모든 응답 · 카카오 부름 — uuid · 토큰 · 카카오 회원번호 없음 · 연결 끊기 · 로그아웃 주소를 부르지 않는다
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), nodeCrypto = require('node:crypto');

const DIR = path.resolve(__dirname, '..', 'supabase', 'functions', 'api');
const SRC = fs.readFileSync(path.join(DIR, 'kakao-memo.ts'), 'utf8').replace(/\r\n/g, '\n');
const CODE = SRC.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');   // 주석 줄을 뺀 코드 — 주석은 「부르지 않는다」고 금지 낱말을 적을 수 있다
const INDEX = fs.readFileSync(path.join(DIR, 'index.ts'), 'utf8').replace(/\r\n/g, '\n');
const J = (x) => JSON.parse(JSON.stringify(x));   // vm 쪽 객체 → 이쪽 객체
// 빈 vm 맥락에는 crypto · TextEncoder · atob · AbortSignal 이 없다 — 이름표 「시험 vm 맥락」 그대로 넣어 준다
const CTX = () => vm.createContext({ crypto: globalThis.crypto, TextEncoder, TextDecoder, atob, btoa, AbortSignal, URLSearchParams });
const F = vm.runInContext(SRC.replace(/^export /gm, '') + '\n;({ kmAction, kmPurge, KM_ACTION_NAMES, KM_HANDLERS, KM_FRONT, kmConf, kmSealState, kmOpenState, kmSealToken, kmOpenToken, KM_BATCH, KM_RUN_BUDGET_MS })', CTX());
const KAUTH = 'https://kauth.kakao.com', KAPI = 'https://kapi.kakao.com';

// ── 가짜 db — 처리 함수가 쓰는 만큼만(from: select/eq/in/is/order/limit/maybeSingle/insert/update(+select)/delete · rpc 셋) ──
const UID = '11111111-1111-4111-8111-111111111111';
const UID2 = '22222222-2222-4222-8222-222222222222';
const UID3 = '33333333-3333-4333-8333-333333333333';   // users 에 없는 계정
const STORE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const storeUid = (v) => { const s = String(v == null ? '' : v).trim().toLowerCase(); return STORE_UUID.test(s) ? s : ''; };   // index.ts storeUid 와 같다
const UUID_ANY = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const T0 = Date.parse('2027-01-10T20:00:00Z');   // 2027-01-11 05:00 KST
const ENV = {
  KAKAO_MEMO_REST_KEY: 'rest-key-test', KAKAO_MEMO_CLIENT_SECRET: 'client-secret-test',
  KAKAO_MEMO_REDIRECT: 'http://localhost:8765/kakao/', KAKAO_MEMO_ENC_KEY: nodeCrypto.randomBytes(32).toString('base64'), KAKAO_MEMO_KEY_VER: '1',
};
const KAKAO_ID = 4199999999;   // 가짜 /v2/user/me 의 회원번호 — 어떤 응답에도 나오면 안 된다
function mkSt(extra) {
  const user = (id, more) => Object.assign({ id, type: '교구', bu: '', grade: '', guardian_ok_at: null }, more || {});
  return Object.assign({
    t: T0, step: 0, env: Object.assign({}, ENV), pin: null, testers: [], testersThrow: false, dbFail: null, rpcFail: {},
    tables: { app_config: [{ key: 'kakaoMemoOpen', value: 'on' }], users: [user(UID), user(UID2)], kakao_memo_links: [], push_log: [] },
    dblog: [], updates: [], fetches: [], kakao: {}, medArgs: [], claimArgs: [], cleanArgs: null, cleaned: 0,
    med: { ok: true, ready: true, date: '2027-01-11', dayLabel: '월', heading: '말씀 앞에 서는 아침', message: '묵상 글', question: '오늘 무엇을 내려놓을까요?', sermonTitle: '시험 설교', usingPrev: false },
  }, extra || {});
}
const envOf = (st) => (k) => (st.env[k] == null ? '' : String(st.env[k]));
function setDoor(st, v) {
  st.tables.app_config = st.tables.app_config.filter((r) => r.key !== 'kakaoMemoOpen');
  if (v !== undefined) st.tables.app_config.push({ key: 'kakaoMemoOpen', value: v });
}
function mkDb(st) {
  const T = st.tables;
  const hit = (row, f) => f.every(([op, c, v]) => (op === 'eq' ? row[c] === v : op === 'in' ? v.includes(row[c]) : (row[c] == null ? null : row[c]) === v));
  const run = (q) => {
    if (st.dbFail && st.dbFail(q)) return { data: null, error: { message: 'boom' } };
    const rows = T[q.table];
    if (!rows) throw new Error('가짜 db 가 모르는 표: ' + q.table);
    if (q.op === 'select') {
      let out = rows.filter((r) => hit(r, q.f));
      if (q.order) out = out.slice().sort((a, b) => (String(a[q.order]) < String(b[q.order]) ? -1 : 1));
      if (q.limit != null) out = out.slice(0, q.limit);
      if (q.head) return { data: null, error: null, count: out.length };
      const cols = q.cols === '*' ? null : q.cols.split(',');
      const pick = (r) => (cols ? Object.fromEntries(cols.map((c) => [c, r[c] === undefined ? null : r[c]])) : J(r));
      if (q.single) return { data: out[0] ? pick(out[0]) : null, error: null };
      return { data: out.map(pick), error: null };
    }
    st.dblog.push(q.table + '.' + q.op);
    if (q.op === 'insert') { rows.push(J(q.row)); return { data: null, error: null }; }
    if (q.op === 'update') {
      const got = rows.filter((r) => hit(r, q.f));
      st.updates.push({ table: q.table, keys: Object.keys(q.patch).sort(), n: got.length, fetchesBefore: st.fetches.length });
      for (const r of got) Object.assign(r, J(q.patch));
      return { data: q.ret ? got.map((r) => ({ user_id: r.user_id })) : null, error: null };
    }
    if (q.op === 'delete') {
      const keep = rows.filter((r) => !hit(r, q.f));
      rows.splice(0, rows.length, ...keep);
      return { data: null, error: null };
    }
    throw new Error('가짜 db 가 모르는 질의: ' + JSON.stringify(q));
  };
  const from = (table) => {
    const q = { table, op: 'select', cols: '*', f: [], single: false };
    const b = {
      select(cols, opts) { if (q.op === 'select') { q.cols = cols || '*'; if (opts && opts.head) q.head = true; } else q.ret = true; return b; },
      insert(row) { q.op = 'insert'; q.row = row; return b; },
      update(patch) { q.op = 'update'; q.patch = patch; return b; },
      delete() { q.op = 'delete'; return b; },
      eq(c, v) { q.f.push(['eq', c, v]); return b; },
      in(c, v) { q.f.push(['in', c, v]); return b; },
      is(c, v) { q.f.push(['is', c, v]); return b; },
      order(c) { q.order = c; return b; },
      limit(n) { q.limit = n; return b; },
      maybeSingle() { q.single = true; return Promise.resolve().then(() => run(q)); },
      then(res, rej) { return Promise.resolve().then(() => run(q)).then(res, rej); },
    };
    return b;
  };
  // SQL 함수 셋을 같은 말로 흉내 낸다(supabase/kakao_memo.sql — 규칙 자체는 개발 SQL 시험이 본다)
  const rpc = async (name, raw) => {
    const args = J(raw);
    st.dblog.push('rpc.' + name);
    if (st.rpcFail[name]) return { data: null, error: { message: 'boom' } };
    const L = T.kakao_memo_links, now = new Date(st.t).toISOString();
    if (name === 'kakao_memo_link') {
      st.linkArgs = args;
      if (L.some((r) => r.kakao_id === args.p_kakao_id && r.user_id !== args.p_user)) return { data: 'linked-elsewhere', error: null };
      const cur = L.find((r) => r.user_id === args.p_user);
      const set = { kakao_id: args.p_kakao_id, token_enc: args.p_enc, token_iv: args.p_iv, key_ver: args.p_ver, connected_at: now, last_ok_at: now, updated_at: now, broken_at: null, broken_reason: null, claimed_at: null };
      if (cur) Object.assign(cur, set);   // sent_on 은 그대로(스펙과 다른 점 2)
      else L.push(Object.assign({ user_id: args.p_user, sent_on: null }, set));
      return { data: 'ok', error: null };
    }
    if (name === 'kakao_memo_claim') {
      st.claimArgs.push(args);
      const cut = st.t - 600000;
      const got = L.filter((r) => r.broken_at == null && r.sent_on !== args.p_day && (r.claimed_at == null || Date.parse(r.claimed_at) < cut) &&
        (args.p_all === true || (args.p_only || []).includes(r.user_id))).slice(0, args.p_limit);
      for (const r of got) r.claimed_at = now;
      return { data: got.map((r) => r.user_id), error: null };
    }
    if (name === 'kakao_memo_cleanup') { st.cleanArgs = args; return { data: st.cleaned, error: null }; }
    throw new Error('가짜 db 가 모르는 rpc: ' + name);
  };
  return { from, rpc };
}
// ── 가짜 카카오 — 주소별 응답 · 부른 차례 기록 · st.step 만큼 시계를 민다 ──
//   응답 { status, body } · 던지기 { throw: 'timeout' | 'network' }. 토큰 글자: refresh 'rt_…' → access 'at_rt_…'.
const KAKAO = () => ({
  refresh: (rt) => ({ status: 200, body: { token_type: 'bearer', access_token: 'at_' + rt, expires_in: 21599 } }),
  exchange: () => ({ status: 200, body: { token_type: 'bearer', access_token: 'at_new', refresh_token: 'rt_new', scope: 'talk_message', expires_in: 21599, refresh_token_expires_in: 5183999 } }),
  me: () => ({ status: 200, body: { id: KAKAO_ID, has_signed_up: true } }),
  send: () => ({ status: 200, body: { result_code: 0 } }),
  revoke: () => ({ status: 200, body: { id: KAKAO_ID, scopes: [{ id: 'talk_message', agreed: false }] } }),
});
function mkFetch(st) {
  return async (url, init) => {
    const u = String(url), body = init && init.body != null ? String(init.body) : '';
    const auth = init && init.headers && init.headers.Authorization ? String(init.headers.Authorization) : '';
    st.fetches.push({ url: u, method: (init && init.method) || 'GET', body, auth, signal: !!(init && init.signal) });
    st.t += st.step;
    const h = Object.assign(KAKAO(), st.kakao);
    let r;
    if (u === KAUTH + '/oauth/token') {
      const p = new URLSearchParams(body);
      r = p.get('grant_type') === 'refresh_token' ? h.refresh(p.get('refresh_token'), p) : h.exchange(p.get('code'), p);
    } else if (u.startsWith(KAPI + '/v2/user/me')) r = h.me(auth, u);
    else if (u === KAPI + '/v2/api/talk/memo/default/send') r = h.send(auth, new URLSearchParams(body).get('template_object'));
    else if (u === KAPI + '/v2/user/revoke/scopes') r = h.revoke(auth, body);
    else throw new Error('가짜 fetch 가 모르는 주소: ' + u);
    if (r && r.throw) { const e = new Error(r.throw); e.name = r.throw === 'timeout' ? 'TimeoutError' : 'TypeError'; throw e; }
    if (r && r.bodyTimeout) return { status: r.status || 200, json: async () => { const e = new Error('body'); e.name = 'TimeoutError'; throw e; } };   // 응답 머리는 왔고 본문을 읽다 한도가 다함
    return { status: r.status || 200, json: async () => J(r.body || {}) };
  };
}
function mkDeps(st, over) {
  return Object.assign({
    db: mkDb(st), storeUid,
    needsGuardian: (p) => !!(p && p.type === '교회학교'),   // index.ts needsGuardian 의 대역 — 교회학교면 어린 부서로 본다(guardian_ok_at 은 일부러 안 본다)
    lifeError: async () => st.pin,
    ministryTesterIds: async () => { if (st.testersThrow) throw new Error('x'); return new Set(st.testers); },
    getTodayMeditation: async (b) => { st.medArgs.push(J(b)); if (st.medThrow) throw new Error('x'); return J(st.med); },
    fetch: mkFetch(st), env: envOf(st), now: () => st.t,
    kstDay: (iso) => new Date(new Date(iso).getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10),
  }, over || {});
}
// 연결 줄 하나 — refresh token 을 모듈의 kmSealToken 으로 봉해 넣는다(받는 쪽이 정말 풀 수 있어야 한다)
async function mkLink(st, uid, refresh, more) {
  const conf = await F.kmConf(envOf(st));
  const t = J(await F.kmSealToken(refresh, uid, conf.ke));
  const iso = new Date(st.t - 86400000).toISOString();
  const row = Object.assign({ user_id: uid, kakao_id: 4100000001 + st.tables.kakao_memo_links.length, token_enc: t.enc, token_iv: t.iv, key_ver: t.ver,
    connected_at: iso, last_ok_at: iso, claimed_at: null, sent_on: null, broken_at: null, broken_reason: null, updated_at: iso }, more || {});
  st.tables.kakao_memo_links.push(row);
  return row;
}
// 응답에 새면 안 되는 것 — uuid 꼴 · user_id 칸 · 토큰 글자 · 카카오 회원번호
function clean(x, what) {
  const s = JSON.stringify(x);
  assert.ok(!UUID_ANY.test(s), what + ' — 응답에 uuid 꼴: ' + s);
  for (const w of ['user_id', 'rt_', 'at_', 'token', 'kakao_id', String(KAKAO_ID), '41000000']) assert.ok(!s.includes(w), what + ' — 응답에 ' + w + ': ' + s);
}
// 카카오 연결 끊기 · 로그아웃 주소를 부른 적이 없다
const noUnlink = (st) => assert.ok(st.fetches.every((f) => !f.url.includes('/v1/user/unlink') && !f.url.includes('/v1/user/logout')), '끊기 · 로그아웃을 불렀다');
const act = (st, name, body, over) => F.kmAction(name, body, mkDeps(st, over));

test('⑩ 액션 열 · 앞단 — kmStatus · kmOff 는 문과 상관없이 · kmStart 는 문 · 어린 부서 · 확인 번호 · 시크릿', async () => {
  assert.deepEqual(J(F.KM_ACTION_NAMES), ['kmStatus', 'kmStart', 'kmFinish', 'kmOff']);
  assert.deepEqual(Object.keys(F.KM_HANDLERS), J(F.KM_ACTION_NAMES), 'KM_HANDLERS 는 KM_ACTION_NAMES 와 같은 열');
  assert.deepEqual(Object.keys(F.KM_FRONT).sort(), J(F.KM_ACTION_NAMES).sort(), 'KM_FRONT 는 액션마다 하나');
  let st = mkSt();
  assert.deepEqual(J(await act(st, 'kmNope', { user_id: UID })), { ok: false, error: 'bad-op' });
  assert.deepEqual(J(await act(st, 'internalKakaoMemoDaily', {})), { ok: false, error: 'bad-op' }, '내부 둘은 kmAction 으로 못 부른다');
  assert.deepEqual(J(await act(st, 'internalKakaoMemoPurge', { all: true })), { ok: false, error: 'bad-op' });
  for (const n of ['kmStatus', 'kmStart', 'kmOff']) {
    assert.deepEqual(J(await act(st, n, {})), { ok: false, error: 'no-user' }, n + ' user_id 없음');
    assert.deepEqual(J(await act(st, n, { user_id: 'not-a-uuid' })), { ok: false, error: 'no-user' }, n + ' 꼴 틀림');
    assert.deepEqual(J(await act(st, n, { user_id: UID3 })), { ok: false, error: 'no-user' }, n + ' 없는 계정');
  }
  assert.ok(!st.dblog.length && !st.fetches.length, 'no-user · bad-op 는 쓰지도 부르지도 않는다');
  // 문 — kmStart 만 본다(닫힘 · 모르는 값 · 못 읽음 · 시험 참여자 아님 · 명단 못 읽음)
  const start = (s) => act(s, 'kmStart', { user_id: UID, env: 'kakao' });
  for (const v of [undefined, '', 'true', true, 'off', 'ON', null]) {
    st = mkSt(); setDoor(st, v);
    assert.deepEqual(J(await start(st)), { ok: false, error: 'closed' }, JSON.stringify(v) + ' → closed');
    assert.deepEqual(J(await act(st, 'kmStatus', { user_id: UID })), { ok: true, link: 'off' }, 'kmStatus 는 문과 상관없이');
    assert.deepEqual(J(await act(st, 'kmOff', { user_id: UID })), { ok: true }, 'kmOff 는 문과 상관없이');
  }
  st = mkSt({ dbFail: (q) => q.table === 'app_config' });
  assert.equal(J(await start(st)).error, 'closed', '문을 못 읽으면 닫힘');
  st = mkSt(); setDoor(st, 'test');
  assert.equal(J(await start(st)).error, 'closed', '시험 참여자가 아니면 닫힘');
  st = mkSt({ testers: [UID] }); setDoor(st, 'test');
  assert.equal(J(await start(st)).ok, true, '시험 참여자는 열림');
  st = mkSt({ testers: [UID], testersThrow: true }); setDoor(st, 'test');
  assert.equal(J(await start(st)).error, 'closed', '명단을 못 읽으면 닫힘');
  // 어린 부서 — guardian_ok_at 이 있어도 막는다(기도노트 ptFront 와 다름) · kmStatus · kmOff 는 막지 않는다
  const child = { id: UID, type: '교회학교', bu: '유년부', grade: '1', guardian_ok_at: '2026-12-01T00:00:00Z' };
  st = mkSt(); st.tables.users = [child];
  assert.deepEqual(J(await start(st)), { ok: false, error: 'guardian' }, '보호자 확인을 마친 어린 부서도 막는다');
  assert.equal(J(await act(st, 'kmStatus', { user_id: UID })).ok, true);
  assert.equal(J(await act(st, 'kmOff', { user_id: UID })).ok, true);
  st = mkSt({ pin: 'pin-needed' }); st.tables.users = [child];
  assert.equal(J(await start(st)).error, 'guardian', '어린 부서가 확인 번호보다 먼저');
  // 확인 번호 — kmStart 만
  for (const pin of ['pin-needed', 'pin-locked']) {
    st = mkSt({ pin });
    assert.deepEqual(J(await start(st)), { ok: false, error: pin });
    assert.equal(J(await act(st, 'kmStatus', { user_id: UID })).ok, true, 'kmStatus 는 확인 번호를 안 본다');
    assert.equal(J(await act(st, 'kmOff', { user_id: UID })).ok, true, 'kmOff 는 확인 번호를 안 본다');
  }
  st = mkSt({ pin: 'pin-needed' }); setDoor(st, '');
  assert.equal(J(await start(st)).error, 'closed', '문이 확인 번호보다 먼저');
  // 시크릿 — 넷 중 하나라도 없으면 no-key(확인 번호 뒤)
  for (const k of ['KAKAO_MEMO_REST_KEY', 'KAKAO_MEMO_CLIENT_SECRET', 'KAKAO_MEMO_REDIRECT', 'KAKAO_MEMO_ENC_KEY']) {
    st = mkSt(); delete st.env[k];
    assert.deepEqual(J(await start(st)), { ok: false, error: 'no-key' }, k + ' 없음');
  }
  st = mkSt({ pin: 'pin-needed' }); delete st.env.KAKAO_MEMO_ENC_KEY;
  assert.equal(J(await start(st)).error, 'pin-needed', '확인 번호가 시크릿보다 먼저');
});

test('⑪ kmStart — 인가 주소에 늘 scope=talk_message · state 를 풀면 uid · env · iat · 주소에 uid 가 안 보인다 · 모르는 env 는 pc', async () => {
  const st = mkSt();
  const r = J(await act(st, 'kmStart', { user_id: UID, env: 'kakao', device: 'dev-1' }));
  assert.equal(r.ok, true);
  assert.deepEqual(Object.keys(r).sort(), ['ok', 'url']);
  const u = new URL(r.url);
  assert.equal(u.origin + u.pathname, KAUTH + '/oauth/authorize');
  assert.equal(u.searchParams.get('scope'), 'talk_message');
  assert.equal(u.searchParams.get('response_type'), 'code');
  assert.equal(u.searchParams.get('client_id'), ENV.KAKAO_MEMO_REST_KEY);
  assert.equal(u.searchParams.get('redirect_uri'), ENV.KAKAO_MEMO_REDIRECT);
  assert.ok(!r.url.includes(UID) && !r.url.includes(UID.split('-').join('')), 'state 는 암호문 — 주소에 uid 가 보이면 안 된다');
  assert.ok(!r.url.includes(ENV.KAKAO_MEMO_CLIENT_SECRET), '클라이언트 시크릿은 인가 주소에 싣지 않는다');
  const conf = await F.kmConf(envOf(st));
  const s = J(await F.kmOpenState(u.searchParams.get('state'), conf.ke, st.t));
  assert.equal(s.uid, UID);
  assert.equal(s.env, 'kakao');
  assert.equal(s.iat, T0);
  for (const [given, want] of [['weird', 'pc'], [undefined, 'pc'], ['ios-app', 'ios-app'], ['android-app', 'android-app']]) {
    const r2 = J(await act(st, 'kmStart', { user_id: UID, env: given }));
    assert.equal(J(await F.kmOpenState(new URL(r2.url).searchParams.get('state'), conf.ke, st.t)).env, want, JSON.stringify(given));
  }
  assert.deepEqual(st.fetches, [], 'kmStart 는 카카오를 부르지 않는다');
  assert.equal(st.tables.kakao_memo_links.length, 0, '연결 전에는 줄이 없다');
  assert.deepEqual(st.dblog, [], 'kmStart 는 쓰지 않는다');
});

test('⑫ kmStatus — on · off · broken · 표가 없거나 못 읽으면 off · 응답은 { ok, link } 만', async () => {
  const st = mkSt();
  const s = async () => J(await act(st, 'kmStatus', { user_id: UID }));
  assert.deepEqual(await s(), { ok: true, link: 'off' });
  await mkLink(st, UID, 'rt_a');
  assert.deepEqual(await s(), { ok: true, link: 'on' });
  st.tables.kakao_memo_links[0].broken_at = new Date(T0).toISOString();
  assert.deepEqual(await s(), { ok: true, link: 'broken' });
  st.dbFail = (q) => q.table === 'kakao_memo_links';
  assert.deepEqual(await s(), { ok: true, link: 'off' }, '표가 없는 DB(코드만 먼저 나감)에서도 조용히 off');
  assert.deepEqual(st.fetches, []);
});

test('⑫ kmOff — 갱신 → talk_message 철회 → 줄 삭제 · 갱신 · 철회가 실패해도 지운다 · 결과는 안 돌려준다 · 남의 줄은 그대로', async () => {
  // 평소
  let st = mkSt();
  await mkLink(st, UID2, 'rt_b');
  await mkLink(st, UID, 'rt_a');
  assert.deepEqual(J(await act(st, 'kmOff', { user_id: UID })), { ok: true });
  assert.deepEqual(st.tables.kakao_memo_links.map((x) => x.user_id), [UID2], '내 줄만 지워진다');
  assert.deepEqual(st.fetches.map((f) => f.url), [KAUTH + '/oauth/token', KAPI + '/v2/user/revoke/scopes']);
  const p = new URLSearchParams(st.fetches[0].body);
  assert.equal(p.get('grant_type'), 'refresh_token');
  assert.equal(p.get('refresh_token'), 'rt_a', '내 줄의 토큰을 풀어 갱신한다');
  assert.equal(p.get('client_secret'), ENV.KAKAO_MEMO_CLIENT_SECRET);
  assert.equal(st.fetches[1].body, 'scopes=' + encodeURIComponent('["talk_message"]'), '철회는 talk_message 하나뿐');
  assert.equal(st.fetches[1].auth, 'Bearer at_rt_a');
  assert.ok(st.fetches.every((f) => f.signal), '카카오 fetch 마다 시간 한도(AbortSignal)');
  noUnlink(st);
  // 갱신 실패(invalid_grant) · 시간 초과 · 망 오류 — 철회 없이 지운다
  for (const bad of [{ status: 400, body: { error: 'invalid_grant', error_code: 'KOE322' } }, { throw: 'timeout' }, { throw: 'network' }, { status: 401, body: { error: 'invalid_client', error_code: 'KOE010' } }]) {
    st = mkSt({ kakao: { refresh: () => bad } });
    await mkLink(st, UID, 'rt_a');
    assert.deepEqual(J(await act(st, 'kmOff', { user_id: UID })), { ok: true }, JSON.stringify(bad));
    assert.equal(st.tables.kakao_memo_links.length, 0);
    assert.deepEqual(st.fetches.map((f) => f.url), [KAUTH + '/oauth/token'], '갱신이 안 되면 철회를 부르지 않는다');
  }
  // 철회 실패(revocable=false 등) — 그래도 지우고 같은 응답
  st = mkSt({ kakao: { revoke: () => ({ status: 400, body: { msg: 'not revocable', code: -2 } }) } });
  await mkLink(st, UID, 'rt_a');
  assert.deepEqual(J(await act(st, 'kmOff', { user_id: UID })), { ok: true });
  assert.equal(st.tables.kakao_memo_links.length, 0);
  // 줄을 풀 수 없음(키가 바뀜) · 시크릿 없음 — 카카오를 못 불러도 지운다
  st = mkSt();
  await mkLink(st, UID, 'rt_a', { token_enc: 'AAAA' });
  assert.deepEqual(J(await act(st, 'kmOff', { user_id: UID })), { ok: true });
  assert.equal(st.tables.kakao_memo_links.length, 0);
  assert.deepEqual(st.fetches, []);
  st = mkSt();
  await mkLink(st, UID, 'rt_a');
  delete st.env.KAKAO_MEMO_REST_KEY;
  assert.deepEqual(J(await act(st, 'kmOff', { user_id: UID })), { ok: true });
  assert.equal(st.tables.kakao_memo_links.length, 0);
  assert.deepEqual(st.fetches, []);
  // 줄이 없으면 그냥 ok · 카카오를 안 부른다
  st = mkSt();
  assert.deepEqual(J(await act(st, 'kmOff', { user_id: UID })), { ok: true });
  assert.deepEqual(st.fetches, []);
  // 줄을 못 읽거나 못 지우면 db — 지웠다고 말하지 않는다
  st = mkSt({ dbFail: (q) => q.table === 'kakao_memo_links' && q.op === 'select' });
  assert.deepEqual(J(await act(st, 'kmOff', { user_id: UID })), { ok: false, error: 'db' });
  st = mkSt({ dbFail: (q) => q.table === 'kakao_memo_links' && q.op === 'delete' });
  await mkLink(st, UID, 'rt_a');
  assert.deepEqual(J(await act(st, 'kmOff', { user_id: UID })), { ok: false, error: 'db' });
});

test('⑬ kmPurge — 한 분 · 모두(20명씩 · 시간 한도 → remaining) · 문과 상관없이 · 건수만', async () => {
  let st = mkSt(); setDoor(st, undefined);
  await mkLink(st, UID, 'rt_a');
  await mkLink(st, UID2, 'rt_b');
  assert.deepEqual(J(await F.kmPurge({ user_id: UID }, mkDeps(st))), { ok: true, removed: 1, revoked: 1, remaining: 0 }, '문이 닫혀 있어도 돈다');
  assert.deepEqual(st.tables.kakao_memo_links.map((x) => x.user_id), [UID2]);
  assert.equal(st.fetches[1].body, 'scopes=' + encodeURIComponent('["talk_message"]'));
  assert.deepEqual(J(await F.kmPurge({ user_id: UID }, mkDeps(st))), { ok: true, removed: 0, revoked: 0, remaining: 0 }, '없는 줄');
  for (const bad of [{}, { user_id: 'x' }, { all: 'true' }, { all: 1 }, null]) {
    assert.deepEqual(J(await F.kmPurge(bad, mkDeps(st))), { ok: false, error: 'bad-target' }, JSON.stringify(bad));
  }
  // 모두 — 21명 · 한 분에 카카오 두 번(갱신 · 철회) × 2.5초 = 5초 → 20명째가 끝나면 100초 → 21번째는 시작하지 않는다
  st = mkSt({ step: 2500 });
  for (let i = 1; i <= 21; i++) await mkLink(st, 'aaaaaaaa-0000-4000-8000-' + String(i).padStart(12, '0'), 'rt_' + i);
  let r = J(await F.kmPurge({ all: true }, mkDeps(st)));
  assert.deepEqual(r, { ok: true, removed: 20, revoked: 20, remaining: 1 });
  assert.equal(st.tables.kakao_memo_links.length, 1);
  clean(r, 'kmPurge');
  r = J(await F.kmPurge({ all: true }, mkDeps(st)));   // remaining 이 남으면 다시 부른다
  assert.deepEqual(r, { ok: true, removed: 1, revoked: 1, remaining: 0 });
  assert.equal(st.tables.kakao_memo_links.length, 0);
  // 철회 실패 · 시크릿 없음이어도 지운다(revoked 만 0)
  st = mkSt({ kakao: { revoke: () => ({ status: 500, body: {} }) } });
  await mkLink(st, UID, 'rt_a');
  assert.deepEqual(J(await F.kmPurge({ all: true }, mkDeps(st))), { ok: true, removed: 1, revoked: 0, remaining: 0 });
  st = mkSt(); await mkLink(st, UID, 'rt_a'); st.env = {};
  assert.deepEqual(J(await F.kmPurge({ user_id: UID }, mkDeps(st))), { ok: true, removed: 1, revoked: 0, remaining: 0 });
  assert.deepEqual(st.fetches, []);
  // 못 읽음 · 못 지움 → db
  st = mkSt({ dbFail: (q) => q.table === 'kakao_memo_links' && q.op === 'select' });
  assert.deepEqual(J(await F.kmPurge({ all: true }, mkDeps(st))), { ok: false, error: 'db' });
  st = mkSt({ dbFail: (q) => q.op === 'delete' }); await mkLink(st, UID, 'rt_a');
  assert.deepEqual(J(await F.kmPurge({ user_id: UID }, mkDeps(st))), { ok: false, error: 'db' });
  noUnlink(st);
});

test('⑬ 응답 · 카카오 부름 — 어떤 응답에도 uuid · 토큰 · 회원번호가 없다 · 끊기 · 로그아웃 없음 · 파일 꼴', async () => {
  const st = mkSt();
  await mkLink(st, UID, 'rt_a');
  const outs = [];
  outs.push(J(await act(st, 'kmStatus', { user_id: UID })));
  const start = J(await act(st, 'kmStart', { user_id: UID, env: 'kakao' }));
  outs.push(Object.assign({}, start, { url: '' }));   // 주소의 state 는 무작위 글자라 따로(⑪ 이 uid 없음을 본다)
  outs.push(J(await act(st, 'kmOff', { user_id: UID })));
  outs.push(J(await F.kmPurge({ user_id: UID2 }, mkDeps(st))));
  for (const o of outs) clean(o, JSON.stringify(o));
  noUnlink(st);
  // 파일 꼴(처리 구간까지 — 순수 구간 시험 tests/kakao-memo-pure.test.cjs 와 같은 규칙)
  assert.equal(SRC.indexOf(String.fromCharCode(92)), -1, '역슬래시가 있다');
  assert.ok(!/^import /m.test(SRC), 'import 가 있다');
  assert.ok(!SRC.includes('/v1/user/unlink') && !SRC.includes('/v1/user/logout'), '끊기 · 로그아웃 주소 글자가 있다');
  assert.ok(!CODE.includes('access_token_info'), '토큰 정보 주소로 바꾸지 않는다');
  new vm.Script(SRC.replace(/^export /gm, ''));
  const code = SRC.split('\n').map((l) => l.replace(/(^|[^:])[/][/].*$/, '$1')).join('\n');
  assert.ok(!/(^|[^.A-Za-z0-9_$])db[.]/m.test(code), '맨 이름 db 를 쓴다 — deps.db 로');
});
// ── (다음 Task 의 시험은 이 줄 위에 덧붙인다) ──
```

- [ ] **Step 2: 실패 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/kakao-memo-api.test.cjs 2>&1 | grep -E "ReferenceError|^# (pass|fail)" | head -4
```
기대: `ReferenceError: kmAction is not defined` · `# pass 0` · `# fail 1`(파일을 올리다 멈춘다 — 처리 구간이 아직 없다).

- [ ] **Step 3: 구현 — 처리 구간을 순수 구간 끝 표식 아래에 붙인다**(Edit · 찾을 글 `// ── 카톡 묵상 — 순수 함수 (여기까지) ──` → 바꿀 글: 그 줄 + 아래 블록 · 역슬래시 · 타입 표기 · import 없음)

```ts
// ── 카톡 묵상 — 처리 함수 ──
//   index.ts 의 switch 가 case 넷(kmStatus · kmStart · kmFinish · kmOff)을 모아 kmAction(body.action, body, KM_DEPS) 하나로 부른다.
//   내부 둘(internalKakaoMemoDaily · internalKakaoMemoPurge)은 index.ts 감싸개가 x-internal-key 를 본 뒤 kmDaily · kmPurge 를 부른다(이 표에 섞지 않는다).
//   deps = { db, storeUid, needsGuardian, lifeError, ministryTesterIds, getTodayMeditation, fetch, env, now, kstDay } — index.ts 의 KM_DEPS 한 줄.
//   ⚠️ 타입 표기 · import · 역슬래시를 넣지 않는다 — tests/kakao-memo-api.test.cjs · kakao-memo-daily.test.cjs 가 이 파일을 통째로(export 만 떼고) node:vm 에서 가짜 db · 가짜 fetch 로 돌린다.
//   ⚠️ 응답 · 로그 · push_log 어디에도 user_id · 카카오 토큰 · 카카오 회원번호를 싣지 않는다. 카카오 응답 본문은 필요한 칸만 읽고 버린다.
//   ⚠️ 끄기 · 정리 · 거두기는 모두 talk_message 동의 철회(kmRevoke) + 우리 줄 삭제다 — 카카오 연결을 끊는 주소 · 로그아웃 주소는 이 파일에 글자로도 없다.
export const KM_ACTION_NAMES = ["kmStatus", "kmStart", "kmFinish", "kmOff"];

// 액션별 앞단(스펙 「액션과 앞단」 표 · 스펙과 다른 점 5) — door: 문 kakaoMemoOpen · guardian: 어린 부서(guardian_ok_at 과 상관없이 막는다) · pin: 확인 번호(lifeError)
//   kmStatus · kmOff 는 문과 상관없이 돈다(이미 연결한 분이 문이 닫혀도 · 명단에서 빠져도 끌 수 있게) · 끄기에 확인 번호를 묻지 않는다(남이 끄는 피해는 「안 받게 됨」뿐).
//   kmFinish 는 사파리에 기기 표식이 없어 확인 번호를 보지 않는다(kmStart 에서 봤다) — uid 는 state 에서 온다.
const KM_FRONT = {
  kmStatus: { door: false, guardian: false, pin: false },
  kmStart: { door: true, guardian: true, pin: true },
  kmFinish: { door: true, guardian: true, pin: false },
  kmOff: { door: false, guardian: false, pin: false },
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

// 앞단 → { error } 또는 { uid }. 차례: user_id 꼴 → 문 → 사람(users 줄) → 어린 부서 → 확인 번호(KM_FRONT 가 켠 것만).
async function kmFront(name, rawUid, b, deps) {
  const rule = KM_FRONT[name];
  const uid = deps.storeUid(rawUid);
  if (!uid) return { error: "no-user" };
  if (rule.door && !(await kmOpenFor(deps, uid))) return { error: "closed" };
  const r = await deps.db.from("users").select("id,type,bu,grade,guardian_ok_at").eq("id", uid).maybeSingle();
  if (r.error) return { error: "db" };
  if (!r.data) return { error: "no-user" };
  if (rule.guardian && deps.needsGuardian(r.data)) return { error: "guardian" };
  if (rule.pin) {
    const le = await deps.lifeError(b);
    if (le) return { error: le };
  }
  return { uid };
}

// 카카오 부르기 하나 → { status, body, err } — err: "timeout"(요청 뒤 시간 초과 · 도착 모름) · "network"(보내기 전 망 오류) · null.
//   fetch 마다 AbortSignal.timeout(KM_FETCH_TIMEOUT_MS). 본문은 JSON 으로만 읽고 어디에도 적지 않는다.
async function kmFetch(deps, url, init) {
  let res;
  try {
    res = await deps.fetch(url, Object.assign({}, init, { signal: AbortSignal.timeout(KM_FETCH_TIMEOUT_MS) }));
  } catch (e) {
    const n = e && e.name ? String(e.name) : "";
    return { status: 0, body: null, err: n === "TimeoutError" || n === "AbortError" ? "timeout" : "network" };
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
  const state = await kmSealState({ uid: f.uid, env: kmEnv(b.env), iat: deps.now() }, conf.ke);
  return { ok: true, url: kmAuthUrl(conf, state) };
}

// kmFinish — 첫 판: state 를 풀기까지만 하고 연결하지 않는다(Task 11 이 통째로 바꾼다).
async function kmFinish(b, deps) {
  const conf = await kmConf(deps.env);
  if (!conf) return { ok: false, error: "no-key" };
  const s = await kmOpenState(typeof b.state === "string" ? b.state : "", conf.ke, deps.now());
  if (!s || s.error) return { ok: false, error: s && s.error === "expired" ? "expired" : "bad-state" };
  return { ok: false, error: "exchange", env: kmEnv(s.env) };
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
// ── 카톡 묵상 — 처리 함수 (끝) ──
```

- [ ] **Step 4: 통과 확인 + 이웃 시험**(순수 시험 ①의 파일 꼴 검사 · api-split ③⑤ 가 파일 전체를 본다)

```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/kakao-memo-api.test.cjs 2>&1 | tail -8 && node --test tests/kakao-memo-pure.test.cjs tests/api-split.test.cjs 2>&1 | grep -E "^# (pass|fail)"
```
기대: api `# pass 6` · `# fail 0` / 순수 · api-split 합쳐 `# fail 0`(순수 22 · api-split 8).

- [ ] **Step 5: `tools/preflight.py` 에 등록**(Edit) — 찾을 글 `PURE_TESTS += ["tests/kakao-memo-bg.test.cjs"]` → 바꿀 글:

```python
PURE_TESTS += ["tests/kakao-memo-bg.test.cjs"]
# 💬 카톡으로 묵상 받기(2026-12-24) — 서버 처리(가짜 db · 가짜 카카오): 액션 앞단 차례 · 문 · 어린 부서 · 확인 번호 · kmStart 주소 · kmStatus · kmOff(철회 → 삭제) · kmPurge(20명씩 · 시간 한도) · kmFinish(교환 · 동의 · 회원번호 · 확인 메시지) · index.ts 이음 · 응답에 uuid · 토큰 · 회원번호 없음
PURE_TESTS += ["tests/kakao-memo-api.test.cjs"]
```

- [ ] **Step 6: preflight 로 그물 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo && python tools/preflight.py 2>&1 | tail -5
```
기대: `모두 통과 — 배포해도 된다.`(`[3]` 순수 함수 검사에 `tests/kakao-memo-api.test.cjs` 가 들어 있다 — 걸리면 `배포를 멈춘다 — N가지가 걸렸다.`).

- [ ] **Step 7: 경로를 하나씩 올리고 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo
git add -- supabase/functions/api/kakao-memo.ts
git add -- tests/kakao-memo-api.test.cjs
git add -- tools/preflight.py
git diff --cached --stat
git diff --cached -- tools/preflight.py
```
기대: 세 파일만 · preflight 는 두 줄 더함.

- [ ] **Step 8: 커밋**(Step 3 · 5 의 Edit 결과를 본 **다음 응답**에서 — 도구 함정 ③)

```bash
cd C:/Projects/v2-wt/kakao-memo
git commit -m "feat(kakao-memo): 카톡 묵상 처리 첫 구간 — 액션별 앞단 · kmStatus · kmStart · kmOff(동의 철회 → 줄 삭제) · kmPurge + 가짜 db · 카카오 시험

KM_FRONT: kmStatus · kmOff 는 문 · 확인 번호를 안 본다 · kmStart 는 문 · 어린 부서(guardian_ok_at 과 상관없이) · 확인 번호 · 시크릿.
끄기 · 거두기는 talk_message 철회 + 줄 삭제(철회가 실패해도 지움) · 연결 끊기 · 로그아웃은 부르지 않는다.
index.ts 와는 아직 잇지 않는다(T13).

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD
```

---

## Task 11: `kmFinish` — state 풀기부터 확인 메시지까지

**왜:** 연결의 마지막 걸음이다. 콜백 페이지(T16)는 사파리 · 외부 브라우저에서 열려 기기 표식이 없으므로 **uid 는 암호화 state 에서만** 온다(확인 번호는 `kmStart` 에서 이미 봤다). 동의 화면에서 `talk_message` 를 빼고 「동의」를 누를 수 있으므로 scope 를 꼭 본다(`no-consent` — 받은 토큰은 버리고 아무것도 철회하지 않는다). 같은 카카오 계정이 다른 앱 계정에 이미 걸려 있으면 `linked-elsewhere` 를 그대로 돌려주고 **철회하지 않는다**(다른 계정이 쓰는 동의를 지우면 그분의 묵상이 멈춘다). 확인 메시지가 사람 단위로 거절되면(`-401` · `-402` · `-501` · 앱 단위 `-5`) 방금 만든 줄을 지우고 철회해 「켜졌는데 안 오는」 상태를 남기지 않는다. state 가 풀린 뒤의 오류에는 모두 `env` 를 싣는다(「스펙과 다른 점」 14).

**Files:**
- Modify: `supabase/functions/api/kakao-memo.ts` — 찾을 글: T10 의 `kmFinish` 첫 판(주석 한 줄 + 함수 · 아래 Step 3 의 「찾을 글」 그대로 · 파일에 하나뿐) → 바꿀 글: Step 3 의 새 `kmFinish`
- Modify: `tests/kakao-memo-api.test.cjs` — 찾을 글 `// ── (다음 Task 의 시험은 이 줄 위에 덧붙인다) ──` → 바꿀 글: ⑭~⑯ + 그 줄

**Interfaces:**
- Consumes: 순수 `kmConf` · `kmOpenState(s, ke, nowMs) → {uid, env, iat} | {error}` · `kmSealToken(refresh, uid, ke) → {enc, iv, ver}` · `kmWelcomeTemplate()` · `kmEnv` · `KM_KAUTH` · `KM_KAPI`(T5 · T6) · `kmClassifySend`(T7 — `send` 의 `{ kind, reason, code }`) / T10 `KM_FRONT.kmFinish`(`door · guardian` · 확인 번호 ✗) · `kmFront` · `kmFetch` · `kmSend` · `kmRevoke` · `KM_LINKS` · `KM_FORM` / SQL(T1) `kakao_memo_link(p_user uuid, p_kakao_id bigint, p_enc text, p_iv text, p_ver smallint) returns text`(`'ok'` · `'linked-elsewhere'`).
- Produces: `kmFinish(b, deps)`(`kmAction("kmFinish", …)` 으로) → `{ ok:true, env, welcome:true | false }` · `{ ok:false, error, env? }` — 오류는 `no-key` · `denied` · `bad-state` · `expired` · `closed` · `no-user` · `guardian` · `exchange` · `no-consent` · `linked-elsewhere` · `send-denied` · `not-talk-user` · `db`.

**정한 것:** `no-key` 를 맨 앞에 둔다 — 시크릿이 없으면 state 를 풀 키도 없어 `denied` 의 env 도 알 수 없다(스펙 차례는 「앞단 → no-key」지만 `kmStart` 가 이미 시크릿을 봤으니 그사이 시크릿을 지운 때뿐이다). 되쓰기 막기 = state 의 `iat` 가 그 계정 줄의 `connected_at` 보다 앞이면 `expired`. code 교환 · `/v2/user/me` 의 망 오류 · 시간 초과는 모두 `exchange`(콜백 페이지가 「다시 해 주세요」).

- [ ] **Step 1: 실패하는 시험 — ⑭~⑯ 을 끝 표식 위에 더한다**(Edit · 찾을 글 `// ── (다음 Task 의 시험은 이 줄 위에 덧붙인다) ──` → 바꿀 글: 아래 블록 + 그 줄)

```js
// ── kmFinish(Task 11) — state 는 모듈의 kmSealState 로 만든다(kmStart 가 주는 것과 같은 꼴) ──
async function stateOf(st, uid, env, iat) {
  const conf = await F.kmConf(envOf(st));
  return await F.kmSealState({ uid, env, iat: iat == null ? st.t : iat }, conf.ke);
}
const fin = (st, body, over) => act(st, 'kmFinish', body, over);

test('⑭ kmFinish 차례 — no-key · denied(env) · bad-state · expired(15분 · 되쓰기) · 문 · 사람 · 어린 부서 · 확인 번호는 안 본다', async () => {
  let st = mkSt();
  const good = await stateOf(st, UID, 'kakao');
  // 시크릿이 없으면 state 를 풀 수 없다
  st = mkSt(); delete st.env.KAKAO_MEMO_ENC_KEY;
  assert.deepEqual(J(await fin(st, { code: 'c1', state: good })), { ok: false, error: 'no-key' });
  // 동의 화면에서 취소 — state 를 풀 수 있으면 env 와 함께
  st = mkSt();
  assert.deepEqual(J(await fin(st, { error: 'access_denied', state: good })), { ok: false, error: 'denied', env: 'kakao' });
  assert.deepEqual(J(await fin(st, { error: 'access_denied', state: 'junk' })), { ok: false, error: 'denied' });
  assert.deepEqual(J(await fin(st, { error: 'access_denied' })), { ok: false, error: 'denied' });
  // state 깨짐 · 15분 지남
  for (const bad of ['', 'junk', '1.AAAA.BBBB', good.slice(0, -2) + 'xx']) assert.deepEqual(J(await fin(st, { code: 'c1', state: bad })), { ok: false, error: 'bad-state' }, JSON.stringify(bad));
  assert.deepEqual(J(await fin(st, { code: 'c1' })), { ok: false, error: 'bad-state' }, 'state 없음');
  const old = await stateOf(st, UID, 'kakao', T0 - 900001);
  assert.deepEqual(J(await fin(st, { code: 'c1', state: old })), { ok: false, error: 'expired', env: 'kakao' }, '15분 지남 — 풀린 state 라 env 와 함께(T5 kmOpenState 가 expired 에도 env)');
  assert.deepEqual(J(await fin(st, { error: 'access_denied', state: old })), { ok: false, error: 'denied', env: 'kakao' }, '15분 뒤 취소도 env');
  // state 안의 uid 가 꼴이 틀림 — env 는 실어 준다
  assert.equal(J(await fin(st, { code: 'c1', state: await stateOf(st, 'not-a-uuid', 'ios-app') })).error, 'bad-state');
  // 되쓰기 — 이 state 를 만든 뒤에 이미 연결했다(iat < connected_at)
  st = mkSt();
  const early = await stateOf(st, UID, 'kakao', T0 - 5000);
  await mkLink(st, UID, 'rt_a', { connected_at: new Date(T0 - 1000).toISOString() });
  assert.deepEqual(J(await fin(st, { code: 'c1', state: early })), { ok: false, error: 'expired', env: 'kakao' }, '되쓰기는 expired');
  // 문 · 사람 · 어린 부서 — 모두 env 와 함께
  st = mkSt(); setDoor(st, '');
  assert.deepEqual(J(await fin(st, { code: 'c1', state: good })), { ok: false, error: 'closed', env: 'kakao' });
  st = mkSt(); setDoor(st, 'test');
  assert.deepEqual(J(await fin(st, { code: 'c1', state: good })), { ok: false, error: 'closed', env: 'kakao' }, '시험 참여자 아님');
  st = mkSt(); st.tables.users = [];
  assert.deepEqual(J(await fin(st, { code: 'c1', state: good })), { ok: false, error: 'no-user', env: 'kakao' });
  st = mkSt(); st.tables.users = [{ id: UID, type: '교회학교', bu: '중등부', grade: '1', guardian_ok_at: '2026-12-01T00:00:00Z' }];
  assert.deepEqual(J(await fin(st, { code: 'c1', state: good })), { ok: false, error: 'guardian', env: 'kakao' }, '보호자 확인을 마쳐도 막는다');
  // 여기까지는 카카오를 부르지 않는다
  assert.deepEqual(st.fetches, []);
  // 확인 번호는 보지 않는다(사파리에는 기기 표식이 없다)
  st = mkSt({ pin: 'pin-needed' });
  assert.deepEqual(J(await fin(st, { code: 'c1', state: good })), { ok: true, env: 'kakao', welcome: true });
  // code 없음 → exchange
  st = mkSt();
  assert.deepEqual(J(await fin(st, { state: good })), { ok: false, error: 'exchange', env: 'kakao' });
});

test('⑮ kmFinish 교환 · 동의 · 회원번호 — redirect_uri 글자 그대로 · no-consent 는 아무것도 안 함 · me 는 id 만 · linked-elsewhere 는 철회하지 않음', async () => {
  let st = mkSt();
  const good = await stateOf(st, UID, 'android-app');
  // 성공 — 부른 차례 · 보낸 글자
  let r = J(await fin(st, { code: 'code-1', state: good }));
  assert.deepEqual(r, { ok: true, env: 'android-app', welcome: true });
  assert.deepEqual(st.fetches.map((f) => f.url.split('?')[0]), [KAUTH + '/oauth/token', KAPI + '/v2/user/me', KAPI + '/v2/api/talk/memo/default/send']);
  const tp = new URLSearchParams(st.fetches[0].body);
  assert.equal(tp.get('grant_type'), 'authorization_code');
  assert.equal(tp.get('code'), 'code-1');
  assert.equal(tp.get('redirect_uri'), ENV.KAKAO_MEMO_REDIRECT, 'redirect_uri 는 인가 때와 같은 글자');
  assert.equal(tp.get('client_id'), ENV.KAKAO_MEMO_REST_KEY);
  assert.equal(tp.get('client_secret'), ENV.KAKAO_MEMO_CLIENT_SECRET);
  assert.equal(new URL(st.fetches[1].url).searchParams.get('property_keys'), '["has_signed_up"]');
  assert.equal(st.fetches[1].auth, 'Bearer at_new');
  const tpl = JSON.parse(new URLSearchParams(st.fetches[2].body).get('template_object'));
  assert.equal(tpl.object_type, 'text', '확인 메시지는 텍스트 템플릿');
  // 줄 — 토큰은 암호문으로 · 풀면 받은 refresh token · 회원번호는 id 만
  const row = st.tables.kakao_memo_links.find((x) => x.user_id === UID);
  assert.ok(row, '줄이 생겼다');
  assert.equal(row.kakao_id, KAKAO_ID);
  assert.notEqual(row.token_enc, 'rt_new', '토큰을 날로 두지 않는다');
  const conf = await F.kmConf(envOf(st));
  assert.equal(await F.kmOpenToken(row, UID, conf.ke), 'rt_new');
  assert.deepEqual(Object.keys(st.linkArgs).sort(), ['p_enc', 'p_iv', 'p_kakao_id', 'p_user', 'p_ver']);
  // me 응답에 닉네임 · 이메일이 섞여도 응답 · DB 어디에도 남지 않는다
  st = mkSt({ kakao: { me: () => ({ status: 200, body: { id: KAKAO_ID, has_signed_up: true, properties: { nickname: 'NICK-X' }, kakao_account: { email: 'mail-x@example.com' } } }) } });
  r = J(await fin(st, { code: 'c', state: await stateOf(st, UID, 'kakao') }));
  assert.equal(r.ok, true);
  const dump = JSON.stringify([r, st.tables, st.linkArgs]);
  assert.ok(!dump.includes('NICK-X') && !dump.includes('mail-x'), '회원번호 말고는 저장하지 않는다');
  // 교환 실패 · 시간 초과 · 토큰 빠짐 → exchange(줄 없음)
  for (const bad of [{ status: 400, body: { error: 'invalid_grant', error_code: 'KOE320' } }, { throw: 'timeout' }, { throw: 'network' }, { status: 200, body: { access_token: 'at_x', scope: 'talk_message' } }]) {
    st = mkSt({ kakao: { exchange: () => bad } });
    assert.deepEqual(J(await fin(st, { code: 'c', state: await stateOf(st, UID, 'kakao') })), { ok: false, error: 'exchange', env: 'kakao' }, JSON.stringify(bad));
    assert.equal(st.tables.kakao_memo_links.length, 0);
  }
  // talk_message 에 동의하지 않음 → no-consent · 받은 토큰은 버린다 — me · 철회 · 쓰기 모두 없음
  st = mkSt({ kakao: { exchange: () => ({ status: 200, body: { access_token: 'at_new', refresh_token: 'rt_new', scope: 'profile_nickname account_email' } }) } });
  assert.deepEqual(J(await fin(st, { code: 'c', state: await stateOf(st, UID, 'kakao') })), { ok: false, error: 'no-consent', env: 'kakao' });
  assert.deepEqual(st.fetches.map((f) => f.url), [KAUTH + '/oauth/token'], 'no-consent 는 아무것도 철회 · 끊지 않는다');
  assert.equal(st.tables.kakao_memo_links.length, 0);
  assert.ok(!st.dblog.includes('rpc.kakao_memo_link'));
  // me 실패 · id 없음 → exchange
  for (const bad of [{ status: 401, body: { code: -401 } }, { status: 200, body: {} }, { status: 200, body: { id: 'abc' } }, { throw: 'timeout' }]) {
    st = mkSt({ kakao: { me: () => bad } });
    assert.deepEqual(J(await fin(st, { code: 'c', state: await stateOf(st, UID, 'kakao') })), { ok: false, error: 'exchange', env: 'kakao' }, JSON.stringify(bad));
    assert.equal(st.tables.kakao_memo_links.length, 0);
  }
  // 그 카카오가 다른 계정 줄에 있다 → linked-elsewhere · 철회하지 않는다 · 남의 줄은 그대로
  st = mkSt();
  const other = await mkLink(st, UID2, 'rt_b', { kakao_id: KAKAO_ID });
  const before = JSON.stringify(other);
  assert.deepEqual(J(await fin(st, { code: 'c', state: await stateOf(st, UID, 'kakao') })), { ok: false, error: 'linked-elsewhere', env: 'kakao' });
  assert.ok(st.fetches.every((f) => !f.url.includes('/revoke/')), 'linked-elsewhere 에서 철회를 부르지 않는다');
  assert.equal(JSON.stringify(st.tables.kakao_memo_links.find((x) => x.user_id === UID2)), before);
  assert.ok(!st.tables.kakao_memo_links.some((x) => x.user_id === UID));
  // 줄 쓰기 실패 → db(env)
  st = mkSt({ rpcFail: { kakao_memo_link: true } });
  assert.deepEqual(J(await fin(st, { code: 'c', state: await stateOf(st, UID, 'kakao') })), { ok: false, error: 'db', env: 'kakao' });
  noUnlink(st);
});

test('⑯ kmFinish 확인 메시지 — 성공 welcome · -401/-402/-5 send-denied · -501 not-talk-user(줄 지우고 철회) · 일시 · 모름 · 그 밖은 welcome:false(줄 둠)', async () => {
  const denied = [[-401, 'send-denied'], [-402, 'send-denied'], [-5, 'send-denied'], [-501, 'not-talk-user']];
  for (const [code, want] of denied) {
    const st = mkSt({ kakao: { send: () => ({ status: 403, body: { msg: 'x', code } }) } });
    const r = J(await fin(st, { code: 'c', state: await stateOf(st, UID, 'ios-app') }));
    assert.deepEqual(r, { ok: false, error: want, env: 'ios-app' }, String(code));
    assert.equal(st.tables.kakao_memo_links.length, 0, code + ' — 줄을 남기지 않는다');
    const rv = st.fetches.find((f) => f.url === KAPI + '/v2/user/revoke/scopes');
    assert.ok(rv, code + ' — talk_message 동의를 철회한다');
    assert.equal(rv.auth, 'Bearer at_new', '받은 access token 으로');
    assert.equal(rv.body, 'scopes=' + encodeURIComponent('["talk_message"]'));
    noUnlink(st);
  }
  // 철회가 실패해도 줄은 지우고 같은 답
  let st = mkSt({ kakao: { send: () => ({ status: 403, body: { code: -402 } }), revoke: () => ({ throw: 'network' }) } });
  assert.equal(J(await fin(st, { code: 'c', state: await stateOf(st, UID, 'kakao') })).error, 'send-denied');
  assert.equal(st.tables.kakao_memo_links.length, 0);
  // 일시(-10 · 5xx · 보내기 전 망 오류) · 모름(요청 뒤 시간 초과) · 그 밖(-2) → 줄은 두고 welcome:false · 철회 없음
  for (const bad of [{ status: 400, body: { code: -10 } }, { status: 503, body: {} }, { throw: 'network' }, { throw: 'timeout' }, { status: 400, body: { code: -2 } }]) {
    st = mkSt({ kakao: { send: () => bad } });
    assert.deepEqual(J(await fin(st, { code: 'c', state: await stateOf(st, UID, 'kakao') })), { ok: true, env: 'kakao', welcome: false }, JSON.stringify(bad));
    assert.equal(st.tables.kakao_memo_links.length, 1, '연결은 됐다 — 줄은 그대로');
    assert.ok(st.fetches.every((f) => !f.url.includes('/revoke/')));
  }
  // 모든 응답에 uuid · 토큰 · 회원번호 없음
  st = mkSt();
  const outs = [J(await fin(st, { code: 'c', state: await stateOf(st, UID, 'kakao') })), J(await fin(st, { error: 'access_denied', state: await stateOf(st, UID, 'kakao') })), J(await fin(st, { code: 'c', state: 'junk' }))];
  for (const o of outs) clean(o, 'kmFinish ' + JSON.stringify(o));
});
```

- [ ] **Step 2: 실패 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/kakao-memo-api.test.cjs 2>&1 | grep -E "^not ok|^# (pass|fail)"
```
기대: `not ok 7 - ⑭ kmFinish 차례 …` · `not ok 8 - ⑮ kmFinish 교환 …` · `not ok 9 - ⑯ kmFinish 확인 메시지 …` · `# pass 6` · `# fail 3`.

- [ ] **Step 3: 구현 — `kmFinish` 첫 판을 통째로 바꾼다**(Edit)

찾을 글(파일에 하나뿐):
```text
// kmFinish — 첫 판: state 를 풀기까지만 하고 연결하지 않는다(Task 11 이 통째로 바꾼다).
async function kmFinish(b, deps) {
  const conf = await kmConf(deps.env);
  if (!conf) return { ok: false, error: "no-key" };
  const s = await kmOpenState(typeof b.state === "string" ? b.state : "", conf.ke, deps.now());
  if (!s || s.error) return { ok: false, error: s && s.error === "expired" ? "expired" : "bad-state" };
  return { ok: false, error: "exchange", env: kmEnv(s.env) };
}
```
바꿀 글:
```ts
// kmFinish — 고정 콜백 페이지(kakao/)가 카카오에서 받은 code · state · error 를 그대로 넘긴다. 차례(스펙 「kmFinish 순서」):
//   ① 시크릿 없음 → no-key(state 를 풀 키가 없으면 env 도 알 수 없다 — kmStart 가 이미 시크릿을 봤으니 그사이 시크릿을 지운 때뿐이다)
//   ② error 가 오면(동의 화면에서 취소) → state 를 풀 수 있으면(15분이 지났어도) env 와 denied · 아니면 env 없이 denied
//   ③ state 풀기 → bad-state · expired(15분 · env 와 함께) · 되쓰기(iat 가 그 계정 줄의 connected_at 보다 앞) expired
//   ④ 문 · 사람 · 어린 부서(KM_FRONT.kmFinish — 확인 번호는 보지 않는다)
//   ⑤ code → 토큰(redirect_uri 는 kmStart 의 인가 주소와 같은 글자 conf.redirect) · 실패 exchange
//   ⑥ scope 에 talk_message 없음 → no-consent(받은 토큰은 버린다 — 철회도 끊기도 하지 않는다)
//   ⑦ /v2/user/me?property_keys=["has_signed_up"] — id 만 읽는다(본문은 저장 · 로그하지 않는다) · 실패 exchange
//   ⑧ kakao_memo_link → linked-elsewhere 면 그대로 돌려준다(철회하지 않는다 — 다른 계정이 쓰는 동의다)
//   ⑨ 확인 메시지 — 성공 welcome:true · 사람 단위 거절(-401 · -402 · -501)과 -5 는 줄을 지우고 철회 → send-denied(-501 만 not-talk-user)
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
  const prev = await deps.db.from(KM_LINKS).select("connected_at").eq("user_id", uid).maybeSingle();
  if (prev.error) return no("db");
  if (prev.data && Number(s.iat) < Date.parse(prev.data.connected_at)) return no("expired");   // 되쓰기 — 이 state 를 만든 뒤에 이미 연결했다
  const f = await kmFront("kmFinish", uid, b, deps);
  if (f.error) return no(f.error);
  const code = typeof b.code === "string" ? b.code : "";
  if (!code) return no("exchange");
  const form = "grant_type=authorization_code&client_id=" + encodeURIComponent(conf.rest) +
    "&redirect_uri=" + encodeURIComponent(conf.redirect) + "&code=" + encodeURIComponent(code) +
    "&client_secret=" + encodeURIComponent(conf.secret);
  const tk = await kmFetch(deps, KM_KAUTH + "/oauth/token", { method: "POST", headers: KM_FORM, body: form });
  const t = tk.body && typeof tk.body === "object" ? tk.body : {};
  const access = typeof t.access_token === "string" ? t.access_token : "";
  const refresh = typeof t.refresh_token === "string" ? t.refresh_token : "";
  if (tk.err || tk.status !== 200 || !access || !refresh) return no("exchange");
  if (String(t.scope || "").split(" ").indexOf("talk_message") < 0) return no("no-consent");
  const me = await kmFetch(deps, KM_KAPI + "/v2/user/me?property_keys=" + encodeURIComponent('["has_signed_up"]'), {
    method: "GET",
    headers: { Authorization: "Bearer " + access },
  });
  const kakaoId = me.body && typeof me.body === "object" ? Number(me.body.id) : NaN;
  if (me.err || me.status !== 200 || !Number.isSafeInteger(kakaoId) || kakaoId <= 0) return no("exchange");
  const sealed = await kmSealToken(refresh, uid, conf.ke);
  const ln = await deps.db.rpc("kakao_memo_link", { p_user: uid, p_kakao_id: kakaoId, p_enc: sealed.enc, p_iv: sealed.iv, p_ver: sealed.ver });
  if (ln.error) return no("db");
  if (ln.data === "linked-elsewhere") return no("linked-elsewhere");
  if (ln.data !== "ok") return no("db");
  const w = await kmSend(deps, access, kmWelcomeTemplate());
  if (w.kind === "ok") return { ok: true, env, welcome: true };
  if (w.kind === "person" || w.kind === "system") {
    await deps.db.from(KM_LINKS).delete().eq("user_id", uid).eq("token_iv", sealed.iv);
    await kmRevoke(deps, access);
    return no(Number(w.code) === -501 ? "not-talk-user" : "send-denied");
  }
  return { ok: true, env, welcome: false };
}
```

- [ ] **Step 4: 통과 확인 + 이웃**

```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/kakao-memo-api.test.cjs 2>&1 | tail -8 && node --test tests/kakao-memo-pure.test.cjs tests/api-split.test.cjs 2>&1 | grep -E "^# (pass|fail)"
```
기대: api `# pass 9` · `# fail 0` / 순수 · api-split `# fail 0`.

- [ ] **Step 5: 경로를 하나씩 올리고 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo
git add -- supabase/functions/api/kakao-memo.ts
git add -- tests/kakao-memo-api.test.cjs
git diff --cached --stat
```
기대: 두 파일만.

- [ ] **Step 6: 커밋**(Edit 결과를 본 다음 응답에서)

```bash
cd C:/Projects/v2-wt/kakao-memo
git commit -m "feat(kakao-memo): kmFinish — state 풀기 · 되쓰기 막기 · code 교환 · talk_message 동의 확인 · 회원번호(id 만) · 연결 · 확인 메시지 + 시험

no-consent 는 아무것도 철회하지 않는다 · linked-elsewhere 는 철회하지 않는다 · 확인 메시지가 사람 단위로 거절되면 줄을 지우고 철회(send-denied · -501 은 not-talk-user).
state 가 풀린 뒤의 오류에는 모두 env(스펙과 다른 점 14).

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD
```

---

## Task 12: `kmDaily` — 매일 회차(정리 · 문 · 잡기 · 보내기 · 나누기 · 차단기 · 시간 한도 · push_log)

**왜:** 이 기능이 실제로 하는 일의 전부다. 크론 둘(05:00 `run:"a"` · 05:20 `run:"b"` · T3)이 감싸개(T13)를 거쳐 부른다. 지켜야 할 것: ① 정리는 문 · 명단 · 묵상과 상관없이 **늘 먼저**(「스펙과 다른 점」 1) ② 한 사람에게 하루 한 통(`sent_on` · 잡기는 SQL `kakao_memo_claim` 의 `for update skip locked`) ③ 새 refresh token 은 **보내기 전에 먼저 저장**(저장 못 하면 보내지 않는다 — 다음 날 옛 토큰이 이미 죽어 있다) ④ 시스템 오류(키 · 앱 설정)에는 **토큰을 그대로 두고 회차를 멈춘다**(한 번의 설정 실수로 모두를 끊지 않게) ⑤ 차단기 — 처음 10명 가운데 5명 이상이 「사람 끊김」이면 앱 전체 문제로 보고 끊김 표시를 하지 않는다 ⑥ Edge Function 시간 안에 끝나게 한 분을 시작하기 전마다 `KM_RUN_BUDGET_MS` 를 본다(못 한 분은 잡힌 채 10분 뒤 풀려 05:20 회차가 잡는다) ⑦ push_log 한 줄 `mode:"kakao-daily"` — 건수 · 코드만. ⚠️ `latestVerse` · `dailyPushContent` 는 부르지도 고치지도 않는다(주일 전체발송 사고 — 메모리 `latest-verse-utc-bug-is-false`) — 글은 `getTodayMeditation({})` 하나.

**Files:**
- Modify: `supabase/functions/api/kakao-memo.ts` — 찾을 글 `// ── 카톡 묵상 — 처리 함수 (끝) ──`(T10 · 하나뿐) → 바꿀 글: 아래 블록 + 빈 줄 + 그 줄
- Create: `tests/kakao-memo-daily.test.cjs`(①~⑪ · 가짜 도구 블록은 `tests/kakao-memo-api.test.cjs` 에서 node 명령으로 그대로 옮긴다 — 두 시험이 같은 가짜를 쓴다)
- Modify: `tools/preflight.py` — 찾을 글 `PURE_TESTS += ["tests/kakao-memo-api.test.cjs"]`(T10 · 하나뿐) 바로 아래

**Interfaces:**
- Consumes: SQL(T1) `kakao_memo_cleanup(p_today date) returns int` · `kakao_memo_claim(p_day date, p_limit int, p_all boolean, p_only uuid[]) returns uuid[]` / 순수 `KM_CONFIG_KEY` · `KM_BATCH` · `KM_CONCURRENCY` · `KM_RUN_BUDGET_MS` · `KM_BREAKER` · `kmDoor` · `kmConf` · `kmOpenToken` · `kmSealToken` · `kmFeedTemplate(med, bg)` · `kmDayBg(kmYmdDay(med.date))`(「스펙과 다른 점」 8) · `kmBreaker(kinds)` · `kmRunNote(c)`(`c.total` 로 「그 밖 코드 절반」 셈 — 「스펙과 다른 점」 16) · `kmNoteGet` · 순수 구간 안의 `kmSafeCode`(export 아님 · 같은 파일) / T10 `kmRefresh` · `kmSend` · `kmRevoke` · `kmCas` · `kmAccessForRevoke` · `KM_LINKS` / deps `getTodayMeditation`(index.ts:1103 — `{ok, ready, date, heading, message, question, …}`) · `ministryTesterIds`(Set · 던짐) · `needsGuardian` · `kstDay` · `now`.
- Produces: `export async function kmDaily(b, deps) → { ok, run, state, total, sent, failed, note }` — `state` = `ran` · `closed` · `no-testers` · `tester-read-fail` · `no-key` · `not-ready` · `system` · `breaker` · push_log 한 줄(회차마다 · `{ mode:"kakao-daily", title, total, sent, failed, ok, note }` · note 칸이 없는 옛 DB 면 note 없이 한 번 더).

**정한 것:** `system:` 에 싣는 코드 — `door-read`(문을 못 읽음 · state 는 closed) · `med`(묵상을 못 읽음) · `claim` · `read`(잡은 줄 · users 를 못 읽음) · `decrypt`(토큰을 못 풂 — 키가 틀림) · `refresh-{코드}`(갱신의 시스템 오류) · `send{코드}`(보내기의 `-5`) · `throw`(한 분을 처리하다 뜻밖에 던짐 — 회차를 멈추되 push_log 한 줄은 남긴다) · `sent-write`(보낸 뒤 `sent_on` 을 두 번 다 못 적음 — DB 쓰기 장애 · 줄이 잡힌 채 남아 05:20 회차가 다시 잡으면 두 통이 될 수 있어 회차를 멈추고 감시가 알린다) · `other{코드}`(kmRunNote 가 붙임). `no-key` · `tester-read-fail` 은 `system:` 없이 state 로만(감시가 state 로 따로 알린다 — 두 번 울리지 않게) · 대신 `ok:false`. 차단기는 `breaker:1` 로만(`system:` 아님). 차단기 창(처음 10명)을 지나기 전의 끊김은 표시를 미뤘다가, 창을 지나거나 회차가 끝날 때 차단기가 아니면 표시한다. `unknown`(보낸 뒤 시간 초과)은 `sent_on` 을 적되 `sent` 에는 세지 않는다(이름표 — `sent` 는 `result_code 0` 만). 옛 판(`key_ver` ≠ 지금 판) 줄은 카카오가 새 refresh token 을 주지 않아도 **그 회차에** 같은 토큰을 지금 판으로 다시 봉해 보내기 전에 저장한다(스펙 ④ 「옛 판 줄은 다음 토큰 갱신 때 새 판으로」 — 매일 갱신하니 키를 바꾼 다음 날이면 옛 판 줄이 0 이 되어 PREV 를 지울 수 있다 · 저장 실패 · 0줄은 새 토큰과 같은 `savefail` · `changed`). `last_ok_at` 은 갱신에 성공하면 적는다 — 보내기가 사람 끊김(끊김 표시와 함께) · 일시 · 그 밖으로 끝나도(스펙 「마지막으로 토큰 갱신에 성공한 때」 · 합치기가 이 값을 본다).

- [ ] **Step 1: 실패하는 시험 — `tests/kakao-memo-daily.test.cjs` 를 Write 도구로 만든다**(역빗금이 든다 — heredoc 금지 · `// @@KM_FAKES@@` 한 줄은 Step 2 가 바꾼다)

```js
// 💬 카톡으로 묵상 받기 — 매일 회차 kmDaily(가짜 시계 · 가짜 db · 가짜 카카오)(2026-12-24 · docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md 「매일 회차」 · 「카카오 결과 나누기」)
//
//   node --test tests/kakao-memo-daily.test.cjs
//
// ⚠️ 꾸러미를 쓰지 않는다(node:test·node:assert·node:fs·node:path·node:vm·node:crypto 뿐) — tools/preflight.py 가 배포 앞 그물에 건다.
//
// 무엇을 지키나
//   ① 정리는 늘 먼저 · 문 닫힘 · 못 읽음 · run 표시 · push_log 한 줄
//   ② 문 "on" 은 모두 · "test" 는 명단만(p_only) · 빈 명단 no-testers · 명단 못 읽음 tester-read-fail
//   ③ no-key · not-ready · 묵상 못 읽음
//   ④ 성공 — 카드 · sent_on · claimed_at 비움 · 한 사람 갱신 한 번 · 같은 날 두 번 안 감 · 20명 넘으면 잡기를 되풀이
//   ⑤ 새 refresh token 은 보내기 전에 먼저 저장 · 저장 두 번 실패 savefail · 그사이 꺼짐 changed · 옛 판 줄은 새 토큰 없이도 지금 판으로
//   ⑥ 결과 나누기 — 사람 끊김(token · scope · not-talk-user) · 일시 잡힌 채 · 모름 = 보냄 · 그 밖 줄 그대로 · 갱신이 됐으면 last_ok_at
//   ⑦ 시스템 오류 — 회차 멈춤 · 토큰 그대로 · system: · 보낸 뒤 sent_on 을 못 적음 sent-write
//   ⑧ 차단기 — 처음 10명 가운데 5명 이상 끊김이면 표시하지 않고 멈춤
//   ⑨ 시간 한도 — 한 분을 시작하기 전마다 · 남은 분은 remaining(잡힌 채)
//   ⑩ 어린 부서가 됐으면 철회 + 줄 삭제
//   ⑪ 기록 · 파일 꼴 — push_log 에 uuid · 토큰 없음 · mode kakao-daily · dailyPushContent · latestVerse 를 부르지 않는다
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), nodeCrypto = require('node:crypto');

const DIR = path.resolve(__dirname, '..', 'supabase', 'functions', 'api');
const SRC = fs.readFileSync(path.join(DIR, 'kakao-memo.ts'), 'utf8').replace(/\r\n/g, '\n');
const CODE = SRC.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');   // 주석 줄을 뺀 코드 — 주석은 「부르지 않는다」고 금지 낱말을 적을 수 있다
const J = (x) => JSON.parse(JSON.stringify(x));
const CTX = () => vm.createContext({ crypto: globalThis.crypto, TextEncoder, TextDecoder, atob, btoa, AbortSignal, URLSearchParams });
const F = vm.runInContext(SRC.replace(/^export /gm, '') + '\n;({ kmDaily, kmConf, kmSealToken, kmOpenToken, kmNoteGet, KM_BATCH, KM_RUN_BUDGET_MS, KM_BREAKER })', CTX());
const KAUTH = 'https://kauth.kakao.com', KAPI = 'https://kapi.kakao.com';

// @@KM_FAKES@@ — Task 12 Step 2 의 node 명령이 이 한 줄을 tests/kakao-memo-api.test.cjs 의 가짜 도구 블록으로 바꾼다


// ── 매일 회차 도우미 ──
const TODAY = '2027-01-11';   // T0 = 2027-01-11 05:00 KST
const pid = (i) => 'bbbbbbbb-0000-4000-8000-' + String(i).padStart(12, '0');
async function people(st, n, more) {   // 성도님 n 분 — users 줄 + 연결 줄(refresh token 'rt_{i}')
  for (let i = 1; i <= n; i++) {
    st.tables.users.push({ id: pid(i), type: '교구', bu: '', grade: '', guardian_ok_at: null });
    await mkLink(st, pid(i), 'rt_' + i, more);
  }
}
const daily = (st, body) => F.kmDaily(body === undefined ? { run: 'a' } : body, mkDeps(st));
const note = (r, k) => F.kmNoteGet(r.note, k);
const sends = (st) => st.fetches.filter((f) => f.url === KAPI + '/v2/api/talk/memo/default/send');
const refreshes = (st) => st.fetches.filter((f) => f.url === KAUTH + '/oauth/token').map((f) => new URLSearchParams(f.body).get('refresh_token'));
const row = (st, uid) => st.tables.kakao_memo_links.find((x) => x.user_id === uid);

test('① 정리는 늘 먼저 · 문 닫힘 · 못 읽음은 closed(못 읽음은 system:door-read) · run 표시 · push_log 한 줄', async () => {
  for (const v of [undefined, '', 'true', true, 'off', 'ON']) {
    const st = mkSt({ cleaned: 2 }); setDoor(st, v);
    await people(st, 2);
    const r = J(await daily(st));
    assert.equal(r.state, 'closed', JSON.stringify(v));
    assert.equal(r.ok, true);
    assert.equal(r.total, 0);
    assert.equal(st.dblog[0], 'rpc.kakao_memo_cleanup', '정리가 맨 먼저(문과 상관없이)');
    assert.deepEqual(st.cleanArgs, { p_today: TODAY });
    assert.ok(!st.dblog.includes('rpc.kakao_memo_claim'), '닫히면 잡지 않는다');
    assert.deepEqual(st.medArgs, [], '닫히면 묵상도 안 읽는다');
    assert.deepEqual(st.fetches, []);
    assert.equal(st.tables.push_log.length, 1, '닫힌 회차도 한 줄');
    assert.equal(st.tables.push_log[0].mode, 'kakao-daily');
    assert.equal(note(r, 'state'), 'closed');
    assert.equal(note(r, 'cleaned'), '2');
    assert.equal(note(r, 'run'), 'a');
    assert.equal(note(r, 'system'), '');
  }
  let st = mkSt({ dbFail: (q) => q.table === 'app_config' });
  let r = J(await daily(st));
  assert.equal(r.state, 'closed');
  assert.equal(r.ok, false, '문을 못 읽은 것은 경보 길로');
  assert.equal(note(r, 'system'), 'door-read');
  st = mkSt({ rpcFail: { kakao_memo_cleanup: true } }); setDoor(st, '');
  r = J(await daily(st, { run: 'b' }));
  assert.equal(r.state, 'closed');
  assert.equal(r.run, 'b');
  assert.equal(note(r, 'cleaned'), '0', '정리 실패는 회차를 멈추지 않는다');
  st = mkSt(); setDoor(st, '');
  assert.equal(J(await daily(st, { run: 'zzz' })).run, 'a', '모르는 회차 표시는 a');
  st = mkSt(); setDoor(st, '');
  assert.equal(J(await daily(st, null)).run, 'a');
});

test('② 문 "on" 은 모두 · "test" 는 시험 참여자만(p_only) · 빈 명단 no-testers · 명단 못 읽음 tester-read-fail', async () => {
  let st = mkSt(); await people(st, 3);
  let r = J(await daily(st));
  assert.deepEqual(st.claimArgs[0], { p_day: TODAY, p_limit: 20, p_all: true, p_only: null });
  assert.equal(r.sent, 3);
  st = mkSt({ testers: [pid(2)] }); setDoor(st, 'test'); await people(st, 3);
  r = J(await daily(st));
  assert.deepEqual(st.claimArgs[0], { p_day: TODAY, p_limit: 20, p_all: false, p_only: [pid(2)] });
  assert.equal(r.total, 1);
  assert.equal(r.sent, 1);
  assert.equal(row(st, pid(2)).sent_on, TODAY);
  assert.equal(row(st, pid(1)).sent_on, null, '명단 밖은 안 간다');
  st = mkSt({ testers: [] }); setDoor(st, 'test'); await people(st, 3);
  r = J(await daily(st));
  assert.equal(r.state, 'no-testers');
  assert.equal(r.ok, true);
  assert.ok(!st.dblog.includes('rpc.kakao_memo_claim'), '빈 명단은 「아무도 없음」 — 모두에게 가지 않는다');
  st = mkSt({ testers: [pid(1)], testersThrow: true }); setDoor(st, 'test'); await people(st, 3);
  r = J(await daily(st));
  assert.equal(r.state, 'tester-read-fail');
  assert.equal(r.ok, false);
  assert.equal(note(r, 'system'), '', 'system 은 비운다 — 감시는 state 로 알린다(두 번 울리지 않게)');
  assert.ok(!st.dblog.includes('rpc.kakao_memo_claim'));
  assert.deepEqual(st.fetches, []);
});

test('③ 시크릿 없음 no-key · 묵상 준비 중 not-ready · 묵상을 못 읽음 system — 아무에게도 안 보낸다', async () => {
  let st = mkSt(); await people(st, 2); delete st.env.KAKAO_MEMO_CLIENT_SECRET;
  let r = J(await daily(st));
  assert.equal(r.state, 'no-key');
  assert.equal(r.ok, false);
  assert.equal(note(r, 'system'), '', 'system 은 비운다 — 감시는 state no-key 로 알린다');
  assert.deepEqual(st.medArgs, [], '시크릿이 묵상보다 먼저');
  st = mkSt(); await people(st, 2); st.med = Object.assign({}, st.med, { ready: false, heading: '' });
  r = J(await daily(st));
  assert.equal(r.state, 'not-ready');
  assert.equal(r.ok, true);
  assert.equal(note(r, 'system'), '');
  assert.deepEqual(st.medArgs, [{}], 'getTodayMeditation({}) — 날짜 없이 = 오늘 KST(앱 묵상 창 · 위젯과 같은 규칙)');
  assert.ok(!st.dblog.includes('rpc.kakao_memo_claim'));
  assert.deepEqual(sends(st), []);
  st = mkSt({ medThrow: true }); await people(st, 2);
  r = J(await daily(st));
  assert.equal(r.state, 'system');
  assert.equal(note(r, 'system'), 'med');
  assert.deepEqual(sends(st), []);
});

test('④ 성공 — 카드 · sent_on · claimed_at 비움 · 한 사람 갱신 한 번 · 같은 날 두 번 안 감 · 20명 넘으면 잡기를 되풀이', async () => {
  let st = mkSt(); await people(st, 3);
  let r = J(await daily(st));
  assert.deepEqual({ ok: r.ok, run: r.run, state: r.state, total: r.total, sent: r.sent, failed: r.failed }, { ok: true, run: 'a', state: 'ran', total: 3, sent: 3, failed: 0 });
  for (let i = 1; i <= 3; i++) {
    const x = row(st, pid(i));
    assert.equal(x.sent_on, TODAY);
    assert.equal(x.claimed_at, null);
    assert.equal(x.last_ok_at, new Date(T0).toISOString());
    assert.equal(x.broken_at, null);
  }
  assert.equal(sends(st).length, 3);
  const tpl = JSON.parse(new URLSearchParams(sends(st)[0].body).get('template_object'));
  assert.equal(tpl.object_type, 'feed');
  assert.ok(String(tpl.content.title).includes('말씀 앞에 서는 아침'), '제목은 오늘 묵상 제목');
  assert.ok(sends(st).every((f) => f.auth.startsWith('Bearer at_rt_')), '갱신한 access token 으로 보낸다');
  const rs = refreshes(st);
  assert.equal(new Set(rs).size, rs.length, '한 회차에 한 사람 갱신 한 번');
  for (const f of sends(st)) assert.ok(!UUID_ANY.test(decodeURIComponent(f.body)), '카드에 user_id 가 없다');
  r = J(await daily(st, { run: 'b' }));   // 같은 날 다시(05:20) — 아무도 안 잡힌다
  assert.equal(r.total, 0);
  assert.equal(r.sent, 0);
  assert.equal(sends(st).length, 3);
  assert.equal(st.tables.push_log.length, 2, '회차마다 한 줄');
  st = mkSt(); await people(st, 25);   // 20 + 5 로 두 번 잡는다
  r = J(await daily(st));
  assert.equal(r.total, 25);
  assert.equal(r.sent, 25);
  assert.deepEqual(st.claimArgs.map((a) => a.p_limit), [20, 20], '덜 찬 묶음이 오면 멈춘다');
  noUnlink(st);
});

test('⑤ 새 refresh token 은 보내기 전에 먼저 저장 · 저장 두 번 실패면 savefail(보내지 않음) · 그사이 꺼짐(0줄)은 changed', async () => {
  const rot = { refresh: (rt) => ({ status: 200, body: { access_token: 'at_' + rt, refresh_token: rt + '_2', expires_in: 21599 } }) };
  let st = mkSt({ kakao: rot }); await people(st, 1);
  const iv0 = row(st, pid(1)).token_iv;
  let r = J(await daily(st));
  assert.equal(r.sent, 1);
  const save = st.updates.find((u) => u.keys.includes('token_enc'));
  assert.ok(save, '새 토큰을 저장했다');
  assert.equal(save.n, 1);
  const sendAt = st.fetches.findIndex((f) => f.url === KAPI + '/v2/api/talk/memo/default/send');
  assert.ok(sendAt >= 0 && save.fetchesBefore <= sendAt, '저장이 보내기보다 먼저');
  const conf = await F.kmConf(envOf(st));
  assert.equal(await F.kmOpenToken(row(st, pid(1)), pid(1), conf.ke), 'rt_1_2', '새 토큰으로 바뀌었다');
  assert.notEqual(row(st, pid(1)).token_iv, iv0);
  assert.equal(row(st, pid(1)).sent_on, TODAY, '바뀐 iv 로 sent_on 을 적었다(비교 후 바꾸기)');
  let tries = 0;
  st = mkSt({ kakao: rot, dbFail: (q) => { if (q.op === 'update' && q.patch && 'token_enc' in q.patch) { tries++; return true; } return false; } });
  await people(st, 1);
  r = J(await daily(st));
  assert.equal(tries, 2, '저장은 한 번 더 해 본다');
  assert.equal(r.sent, 0);
  assert.equal(note(r, 'savefail'), '1');
  assert.equal(r.failed, 1);
  assert.deepEqual(sends(st), [], '저장 못 한 토큰으로는 보내지 않는다');
  st = mkSt({ kakao: { refresh: (rt) => { st.tables.kakao_memo_links = []; return rot.refresh(rt); } } });   // 갱신하는 사이 성도님이 껐다
  await people(st, 1);
  r = J(await daily(st));
  assert.equal(r.sent, 0);
  assert.equal(note(r, 'changed'), '1');
  assert.equal(st.tables.kakao_memo_links.length, 0, '끈 줄을 되살리지 않는다(insert · upsert 없음)');
  assert.deepEqual(sends(st), []);
  // 옛 판(key_ver 1) 줄 — 카카오가 새 토큰을 주지 않아도 그 회차에 지금 판으로 다시 봉해 먼저 저장한다(스펙 ④ — 그래야 PREV 를 곧 지울 수 있다)
  st = mkSt(); await people(st, 1);   // 기본 가짜 갱신은 refresh_token 을 주지 않는다
  const keyA = st.env.KAKAO_MEMO_ENC_KEY, keyB = nodeCrypto.randomBytes(32).toString('base64');
  Object.assign(st.env, { KAKAO_MEMO_KEY_VER: '2', KAKAO_MEMO_ENC_KEY: keyB, KAKAO_MEMO_ENC_KEY_PREV: keyA });
  r = J(await daily(st));
  assert.equal(r.sent, 1);
  assert.equal(row(st, pid(1)).key_ver, 2, '옛 판 줄을 지금 판으로');
  assert.equal(await F.kmOpenToken(row(st, pid(1)), pid(1), { cur: keyB, ver: 2, prev: '' }), 'rt_1', '같은 토큰을 새 키로 봉했다(옛 키 없이 풀린다)');
  assert.equal(row(st, pid(1)).sent_on, TODAY, '바뀐 iv 로 sent_on 을 적었다');
});

test('⑥ 결과 나누기 — 끊김 token · scope · not-talk-user(broken_at) · 일시는 잡힌 채 · 모름은 보낸 것으로 · 그 밖은 줄 그대로', async () => {
  const byAuth = {
    'Bearer at_rt_2': { status: 403, body: { code: -402 } }, 'Bearer at_rt_3': { status: 403, body: { code: -501 } },
    'Bearer at_rt_4': { status: 400, body: { code: -10 } }, 'Bearer at_rt_5': { throw: 'timeout' },
    'Bearer at_rt_6': { status: 400, body: { code: -2 } }, 'Bearer at_rt_7': { throw: 'network' },
    'Bearer at_rt_9': { status: 200, bodyTimeout: true },   // 응답 머리는 왔고 본문을 읽다 한도 — 요청은 갔다 = 모름
  };
  const st = mkSt({ kakao: {
    refresh: (rt) => (rt === 'rt_1' ? { status: 400, body: { error: 'invalid_grant', error_code: 'KOE322' } } : { status: 200, body: { access_token: 'at_' + rt } }),
    send: (auth) => byAuth[auth] || { status: 200, body: { result_code: 0 } },
  } });
  await people(st, 9);
  const r = J(await daily(st));
  assert.equal(r.state, 'ran');
  assert.equal(r.ok, true);
  assert.equal(r.total, 9);
  assert.equal(r.sent, 1, '8번만 result_code 0');
  assert.equal(r.failed, 4, '끊김 셋 + 그 밖 하나');
  assert.deepEqual([note(r, 'broken'), note(r, 'temp'), note(r, 'unknown'), note(r, 'other')], ['3', '2', '2', '1']);
  assert.ok(String(r.note).includes('othercode:-2=1'), r.note);
  const b = (i) => row(st, pid(i));
  assert.deepEqual([b(1).broken_reason, b(2).broken_reason, b(3).broken_reason], ['token', 'scope', 'not-talk-user']);
  for (const i of [1, 2, 3]) {
    assert.ok(b(i).broken_at, i + ' 끊김');
    assert.equal(b(i).claimed_at, null);
    assert.ok(b(i).token_enc, '토큰은 바로 지우지 않는다(7일 뒤 정리 때 줄째)');
  }
  for (const i of [4, 7]) {
    assert.equal(b(i).sent_on, null);
    assert.ok(b(i).claimed_at, '일시 — 잡힌 채 둔다(05:20 회차)');
    assert.equal(b(i).broken_at, null);
  }
  assert.equal(b(5).sent_on, TODAY, '모름 — 보낸 것으로 친다(두 통 막기)');
  assert.equal(b(5).claimed_at, null);
  assert.equal(b(9).sent_on, TODAY, '본문을 읽다 한도가 다해도 모름 — 보낸 것으로(kmFetch 가 timeout 으로 돌려준다)');
  assert.equal(b(6).sent_on, null);
  assert.ok(b(6).claimed_at, '그 밖 — 줄 그대로');
  assert.equal(b(6).broken_at, null);
  assert.equal(b(8).sent_on, TODAY);
  const okIso = new Date(T0).toISOString();
  for (const i of [2, 3, 4, 6, 7]) assert.equal(b(i).last_ok_at, okIso, i + ' 갱신은 됐다 — 보내기가 안 돼도 last_ok_at(스펙 「마지막으로 토큰 갱신에 성공한 때」)');
  assert.notEqual(b(1).last_ok_at, okIso, '갱신이 안 된 분은 last_ok_at 그대로');
});

test('⑦ 시스템 오류 — 회차 멈춤 · 토큰 그대로 · system: · 남은 분은 remaining', async () => {
  let st = mkSt({ kakao: { refresh: () => ({ status: 401, body: { error: 'invalid_client', error_code: 'KOE010' } }) } });   // 시크릿이 틀림
  await people(st, 12);
  const snap = JSON.stringify(st.tables.kakao_memo_links.map((x) => [x.token_enc, x.token_iv, x.broken_at]));
  let r = J(await daily(st));
  assert.equal(r.state, 'system');
  assert.equal(r.ok, false);
  assert.ok(note(r, 'system').startsWith('refresh'), r.note);
  assert.equal(JSON.stringify(st.tables.kakao_memo_links.map((x) => [x.token_enc, x.token_iv, x.broken_at])), snap, '시크릿을 바꾼 날 모두를 지우지 않게 — 토큰 · 끊김 표시 그대로');
  assert.ok(Number(note(r, 'remaining')) >= 1, '멈춘 뒤 시작하지 않은 분이 남는다');
  assert.deepEqual(sends(st), []);
  st = mkSt({ kakao: { send: () => ({ status: 403, body: { code: -5 } }) } });   // 권한 없음 — 앱 단위 신호
  await people(st, 3);
  r = J(await daily(st));
  assert.equal(r.state, 'system');
  assert.equal(note(r, 'system'), 'send-5');
  assert.ok(st.tables.kakao_memo_links.every((x) => x.broken_at === null), '-5 는 사람 끊김이 아니다');
  st = mkSt(); await people(st, 2);
  row(st, pid(1)).token_enc = 'AAAA';   // 풀 수 없는 토큰(키가 바뀜)
  r = J(await daily(st));
  assert.equal(r.state, 'system');
  assert.equal(note(r, 'system'), 'decrypt');
  assert.equal(row(st, pid(1)).token_enc, 'AAAA');
  assert.equal(row(st, pid(1)).broken_at, null);
  st = mkSt({ rpcFail: { kakao_memo_claim: true } }); await people(st, 2);
  r = J(await daily(st));
  assert.equal(r.state, 'system');
  assert.equal(note(r, 'system'), 'claim');
  st = mkSt({ kakao: { send: () => ({ status: 400, body: { code: -2 } }) } }); await people(st, 3);   // 같은 그 밖 코드가 절반을 넘음
  r = J(await daily(st));
  assert.equal(r.ok, false);
  assert.equal(note(r, 'system'), 'other-2');
  let tries = 0;   // 보냈는데 sent_on 을 못 적음 — 한 번 더 · 그래도 못 적으면 회차를 멈추고 system:sent-write(05:20 회차가 다시 잡아 두 통이 될 수 있다 — 감시가 알린다)
  st = mkSt({ dbFail: (q) => { if (q.op === 'update' && q.patch && 'sent_on' in q.patch) { tries++; return true; } return false; } }); await people(st, 1);
  r = J(await daily(st));
  assert.equal(tries, 2, 'sent_on 쓰기는 한 번 더 해 본다');
  assert.equal(r.state, 'system');
  assert.equal(r.ok, false);
  assert.equal(note(r, 'system'), 'sent-write');
  st = mkSt(); await people(st, 2);   // 사람을 처리하다 뜻밖에 던짐 — 시스템 오류로 멈추고 push_log 한 줄은 남긴다
  r = J(await F.kmDaily({ run: 'a' }, mkDeps(st, { needsGuardian: () => { throw new Error('x'); } })));
  assert.equal(r.state, 'system');
  assert.equal(note(r, 'system'), 'throw');
  assert.equal(st.tables.push_log.length, 1, '던져도 회차 기록 한 줄');
});

test('⑧ 차단기 — 처음 10명 가운데 5명 이상 끊김이면 끊김 표시를 하지 않고 멈춘다 · 그보다 적으면 표시한다', async () => {
  const dead = (n) => ({ refresh: (rt) => (Number(rt.slice(3)) <= n ? { status: 400, body: { error: 'invalid_grant', error_code: 'KOE322' } } : { status: 200, body: { access_token: 'at_' + rt } }) });
  let st = mkSt({ kakao: dead(6) }); await people(st, 12);
  let r = J(await daily(st));
  assert.equal(r.state, 'breaker');
  assert.equal(r.ok, false);
  assert.equal(note(r, 'breaker'), '1');
  assert.equal(note(r, 'system'), '', '차단기는 system 이 아니라 breaker:1 로만(감시가 두 번 울리지 않게)');
  assert.ok(st.tables.kakao_memo_links.every((x) => x.broken_at === null), '차단기가 걸리면 아무도 끊김으로 적지 않는다');
  st = mkSt({ kakao: dead(4) }); await people(st, 12);
  r = J(await daily(st));
  assert.equal(r.state, 'ran');
  assert.equal(note(r, 'breaker'), '');
  assert.equal(st.tables.kakao_memo_links.filter((x) => x.broken_at).length, 4, '창을 지나면 끊김을 적는다');
  assert.equal(r.sent, 8);
  st = mkSt({ kakao: dead(5) }); await people(st, 5);   // 처리한 분이 10명보다 적어도 같은 규칙
  r = J(await daily(st));
  assert.equal(r.state, 'breaker');
  assert.ok(st.tables.kakao_memo_links.every((x) => x.broken_at === null));
});

test('⑨ 시간 한도 — 한 분을 시작하기 전마다 본다 · 시작 못 한 분은 remaining(잡힌 채 · 다음 회차)', async () => {
  const st = mkSt({ step: 30000 }); await people(st, 12);   // 카카오 한 번에 30초 — 다섯 분이 갱신 · 보내기를 마치면 100초를 넘는다
  const r = J(await daily(st));
  const remaining = Number(note(r, 'remaining'));
  assert.equal(r.state, 'ran');
  assert.equal(r.total, 12);
  assert.ok(remaining > 0, r.note);
  assert.equal(r.sent + remaining, 12, '시작한 분은 끝까지 · 나머지는 남는다');
  const left = st.tables.kakao_memo_links.filter((x) => x.sent_on === null);
  assert.equal(left.length, remaining);
  assert.ok(left.every((x) => x.claimed_at), '남은 분은 잡힌 채(10분 뒤 05:20 회차가 다시 잡는다)');
  assert.equal(st.claimArgs.length, 1, '시간이 다하면 새로 잡지 않는다');
});

test('⑩ 어린 부서가 됐으면 talk_message 철회 + 줄 삭제(guardian) · 보내지 않음 · 연결 끊기 아님', async () => {
  const st = mkSt(); await people(st, 2);
  st.tables.users.find((u) => u.id === pid(1)).type = '교회학교';
  const r = J(await daily(st));
  assert.equal(note(r, 'guardian'), '1');
  assert.equal(r.sent, 1);
  assert.equal(r.failed, 0);
  assert.ok(!row(st, pid(1)), '줄을 지웠다');
  const rv = st.fetches.filter((f) => f.url === KAPI + '/v2/user/revoke/scopes');
  assert.equal(rv.length, 1);
  assert.equal(rv[0].auth, 'Bearer at_rt_1');
  assert.equal(rv[0].body, 'scopes=' + encodeURIComponent('["talk_message"]'));
  assert.ok(!sends(st).some((f) => f.auth === 'Bearer at_rt_1'), '어린 부서에는 보내지 않는다');
  noUnlink(st);
});

test('⑪ push_log 한 줄 — mode kakao-daily · 칸 · 건수만(uuid · 토큰 없음) · 기록 실패는 회차를 멈추지 않는다 · dailyPushContent · latestVerse 를 부르지 않는다', async () => {
  let st = mkSt(); await people(st, 3);
  const r = J(await daily(st));
  assert.equal(st.tables.push_log.length, 1);
  const p = st.tables.push_log[0];
  assert.deepEqual(Object.keys(p).sort(), ['failed', 'mode', 'note', 'ok', 'sent', 'title', 'total']);
  assert.equal(p.mode, 'kakao-daily');
  assert.equal(p.title, '말씀 앞에 서는 아침');
  assert.deepEqual([p.total, p.sent, p.failed, p.ok], [3, 3, 0, true]);
  assert.equal(p.note, r.note);
  assert.ok(p.note.length <= 300);
  for (const k of ['run', 'state', 'cleaned', 'broken', 'temp', 'unknown', 'other', 'guardian', 'changed', 'savefail', 'remaining']) assert.notEqual(F.kmNoteGet(p.note, k), '', 'note 에 ' + k);
  const s = JSON.stringify([p, r]);
  assert.ok(!UUID_ANY.test(s) && !s.includes('rt_') && !s.includes('at_') && !s.includes('user_id'), s);
  st = mkSt({ dbFail: (q) => q.table === 'push_log' }); await people(st, 1);
  assert.equal(J(await daily(st)).sent, 1, '기록을 못 남겨도 회차는 끝까지');
  assert.ok(!CODE.includes('dailyPushContent') && !CODE.includes('latestVerse'), '주일 전체발송 길을 부르지 않는다');
  assert.ok(!SRC.includes('mode: "daily"'), 'mode 는 kakao-daily 만');
});
```

- [ ] **Step 2: 가짜 도구 블록을 api 시험에서 그대로 옮겨 붙인다**(ASCII 만 쓰는 명령 — 명령줄 한글 · 역빗금 함정을 피한다)

```bash
cd C:/Projects/v2-wt/kakao-memo && node -e "
const fs = require('fs');
const NL = String.fromCharCode(10);
const api = fs.readFileSync('tests/kakao-memo-api.test.cjs', 'utf8');
const u = api.indexOf(NL + 'const UID = '), e = api.indexOf(NL + 'const act = ');
if (u < 0 || e < 0) throw new Error('fake block not found');
const a = api.lastIndexOf(NL, u - 1) + 1, b = api.indexOf(NL, e + 1);
const f = 'tests/kakao-memo-daily.test.cjs', s = fs.readFileSync(f, 'utf8');
const i = s.indexOf('// @@KM_FAKES@@'), j = s.indexOf(NL, i);
if (i < 0 || s.indexOf('// @@KM_FAKES@@', j) >= 0) throw new Error('placeholder must appear once');
fs.writeFileSync(f, s.slice(0, i) + api.slice(a, b) + s.slice(j));
console.log('fakes', api.slice(a, b).split(NL).length, 'lines');
"
```
기대: `fakes 163 lines`(`const UID = ` 앞 주석 줄부터 `const act = ` 줄까지).

- [ ] **Step 3: 실패 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/kakao-memo-daily.test.cjs 2>&1 | grep -E "ReferenceError|^# (pass|fail)" | head -4
```
기대: `ReferenceError: kmDaily is not defined` · `# pass 0` · `# fail 1`.

- [ ] **Step 4: 구현 — 처리 구간 끝 표식 위에 더한다**(Edit · 찾을 글 `// ── 카톡 묵상 — 처리 함수 (끝) ──` → 바꿀 글: 아래 블록 + 빈 줄 + 그 줄)

```ts
// ── 매일 회차(internalKakaoMemoDaily · pg_cron kakao-memo-5 05:00 · kakao-memo-5b 05:20 KST · index.ts 감싸개가 x-internal-key 를 본 뒤) ──
//   차례(스펙 「매일 회차」): ① 정리 kakao_memo_cleanup — 문 · 명단 · 묵상과 상관없이 늘 먼저(못 해도 다음 회차에)
//   ② 문 — 닫힘 closed(못 읽음은 closed + system:door-read) · "test" 면 명단 → p_only(빈 명단 no-testers · 못 읽음 tester-read-fail)
//   ③ 시크릿 없음 no-key ④ 글 getTodayMeditation({}) — ready:false 면 not-ready(⚠️ dailyPushContent · latestVerse 는 부르지 않는다)
//   ⑤ 그림 kmDayBg(kmYmdDay(date)) · 카드 kmFeedTemplate ⑥ 잡기 kakao_memo_claim(오늘, 20, …)을 비거나 덜 찰 때까지 → 사람마다(동시 KM_CONCURRENCY)
//   ⑦ push_log 한 줄(mode "kakao-daily" · 건수만 · 기록 실패는 회차를 멈추지 않는다).
//   사람마다: 줄이 없음(그사이 꺼짐) 건너뜀 → 어린 부서면 철회 + 줄 삭제(guardian) → 풀기(못 풀면 시스템 오류 · 토큰 그대로) → 갱신 한 번
//   → 새 refresh token 이거나 옛 판(key_ver) 줄이면 지금 판으로 먼저 저장(실패면 한 번 더 · 또 실패면 savefail · 보내지 않음 · 0줄이면 changed) → 보내기 → 결과 표대로
//   (성공 sent_on — 못 적으면 한 번 더 · 또 못 적으면 system:sent-write 로 멈춤 · 사람 끊김 broken_at · 시스템 회차 멈춤 · 일시 잡힌 채 · 모름 보낸 것으로 · 그 밖 줄 그대로).
//   갱신에 성공했으면 보내기가 끊김 · 일시 · 그 밖으로 끝나도 last_ok_at 을 적는다(스펙 「마지막으로 토큰 갱신에 성공한 때」). 쓰기는 모두 kmCas(비교 후 바꾸기).
//   차단기: 처음 KM_BREAKER.first 명 가운데 KM_BREAKER.person 명 이상이 사람 끊김이면 그 끊김 표시를 하지 않고 멈춘다(state breaker · note breaker:1 — system: 은 달지 않는다).
//   시간: 한 분을 시작하기 전마다 보고 KM_RUN_BUDGET_MS 가 지나면 새로 시작하지 않는다(잡혔지만 시작 못 한 분 = remaining · claimed_at 이 10분 뒤 풀려 05:20 회차가 잡는다).
//   → { ok, run, state, total, sent, failed, note } — ok = note 에 system: · breaker: 가 없고 state 가 no-key · tester-read-fail 이 아님 · failed = 사람 끊김 + 그 밖 + savefail
//   경보는 kmMonitorProblems 가 note 로 가른다 — system:{코드}(door-read · med · claim · read · decrypt · refresh-… · send… · sent-write · throw · other{코드}) · breaker:1 · state no-key · tester-read-fail 은 각각 한 번씩만 울린다.
export async function kmDaily(b, deps) {
  const body = b && typeof b === "object" ? b : {};
  const t0 = deps.now();
  const today = deps.kstDay(new Date(t0).toISOString());
  const c = {
    run: body.run === "b" ? "b" : "a", state: "ran", cleaned: 0, broken: 0, temp: 0, unknown: 0, other: 0,
    guardian: 0, changed: 0, savefail: 0, remaining: 0, system: "", breaker: 0, othercode: {},
  };
  let title = "", total = 0, sent = 0;
  const done = async () => {
    const failed = c.broken + c.other + c.savefail;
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
    if (!cl.error) c.cleaned = Number(cl.data) || 0;
  } catch (_) { /* 다음 회차에 */ }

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
  const markBroken = async (x) => {
    const patch = { broken_at: new Date(deps.now()).toISOString(), broken_reason: x.reason, claimed_at: null };
    if (x.okAt) patch.last_ok_at = x.okAt;                // 갱신은 됐고 보내기에서 끊김 — 갱신에 성공한 때도 적는다
    const n = await kmCas(deps, x.uid, x.iv, patch);
    if (n === 0) c.changed++;
  };
  const judge = async (x) => {
    kinds.push(x.kind);
    if (x.kind === "person") {
      c.broken++;
      if (cleared) await markBroken(x);
      else held.push(x);
    }
    if (!cleared && !stop) {
      if (kmBreaker(kinds)) {
        stop = "breaker"; c.breaker = 1;
      } else if (kinds.length >= KM_BREAKER.first) {
        cleared = true;
        const h = held.splice(0);
        for (const y of h) await markBroken(y);
      }
    }
  };
  const one = async (uid, row, user) => {
    if (!row) return { kind: "skip" };                     // 잡기와 읽기 사이에 꺼졌다
    if (user && deps.needsGuardian(user)) {                // 어린 부서가 됐다 — 철회 + 줄 삭제(연결 끊기 아님)
      const access = await kmAccessForRevoke(deps, conf, row, uid);
      if (access) await kmRevoke(deps, access);
      await deps.db.from(KM_LINKS).delete().eq("user_id", uid).eq("token_iv", row.token_iv);
      return { kind: "guardian" };
    }
    let refresh = "";
    try {
      refresh = await kmOpenToken(row, uid, conf.ke);
    } catch (_) {
      return { kind: "system", code: "decrypt" };          // 키가 틀렸다 — 회차를 멈추고 토큰은 그대로
    }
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
    else if (x.kind === "other") { c.other++; c.othercode[x.code] = (c.othercode[x.code] || 0) + 1; }
    else if (x.kind === "system") { if (!stop) stop = "system"; if (!c.system) c.system = x.code; }
    if (x.kind === "skip" || x.kind === "guardian") return;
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
    if (stop || deps.now() - t0 >= KM_RUN_BUDGET_MS) break;
    const cl = await deps.db.rpc("kakao_memo_claim", { p_day: today, p_limit: KM_BATCH, p_all: all, p_only: only });
    if (cl.error) { stop = "system"; if (!c.system) c.system = "claim"; break; }
    const ids = Array.isArray(cl.data) ? cl.data.filter((x) => typeof x === "string" && x) : [];
    if (!ids.length) break;
    total += ids.length;
    const lr = await deps.db.from(KM_LINKS).select("user_id,token_enc,token_iv,key_ver").in("user_id", ids);
    const ur = await deps.db.from("users").select("id,type,bu,grade,guardian_ok_at").in("id", ids);
    if (lr.error || ur.error) { stop = "system"; if (!c.system) c.system = "read"; c.remaining += ids.length; break; }
    const rows = {}, users = {};
    for (const r of lr.data || []) rows[r.user_id] = r;
    for (const u of ur.data || []) users[u.id] = u;
    await pool(ids.map((id) => ({ uid: id, row: rows[id] || null, user: users[id] || null })));
    if (ids.length < KM_BATCH) break;
  }
  if (!cleared && stop !== "breaker") {                    // 창을 다 채우지 못한 회차 — 끝에서 한 번 판정
    if (kinds.length && kmBreaker(kinds)) {
      stop = "breaker"; c.breaker = 1;
    } else {
      const h = held.splice(0);
      for (const y of h) await markBroken(y);
    }
  }
  if (stop === "breaker") c.state = "breaker";
  else if (stop === "system") c.state = "system";
  return await done();
}
```

- [ ] **Step 5: 통과 확인 + 이웃**

```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/kakao-memo-daily.test.cjs 2>&1 | tail -8 && node --test tests/kakao-memo-api.test.cjs tests/kakao-memo-pure.test.cjs tests/api-split.test.cjs 2>&1 | grep -E "^# (pass|fail)"
```
기대: daily `# pass 11` · `# fail 0` / api 9 · 순수 22 · api-split 8 합쳐 `# fail 0`.

- [ ] **Step 6: `tools/preflight.py` 에 등록**(Edit) — 찾을 글 `PURE_TESTS += ["tests/kakao-memo-api.test.cjs"]` → 바꿀 글:

```python
PURE_TESTS += ["tests/kakao-memo-api.test.cjs"]
# 💬 카톡 묵상 매일 회차 kmDaily(가짜 시계 · 가짜 db · 가짜 카카오) — 정리 먼저 · 문 셋 · 잡기 되풀이 · 새 토큰 먼저 저장 · 결과 나누기 · 차단기 · 시간 한도 · push_log kakao-daily(건수만)
PURE_TESTS += ["tests/kakao-memo-daily.test.cjs"]
```

```bash
cd C:/Projects/v2-wt/kakao-memo && python tools/preflight.py 2>&1 | tail -3
```
기대: `모두 통과 — 배포해도 된다.`

- [ ] **Step 7: 경로를 하나씩 올리고 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo
git add -- supabase/functions/api/kakao-memo.ts
git add -- tests/kakao-memo-daily.test.cjs
git add -- tools/preflight.py
git diff --cached --stat
```
기대: 세 파일만.

- [ ] **Step 8: 커밋**(Edit 결과를 본 다음 응답에서)

```bash
cd C:/Projects/v2-wt/kakao-memo
git commit -m "feat(kakao-memo): kmDaily 매일 회차 — 정리 먼저 · 문 셋 · 잡기 20명씩 · 새 토큰 먼저 저장 · 결과 나누기 · 차단기 · 시간 한도 · push_log kakao-daily + 시험

시스템 오류는 토큰을 그대로 두고 회차를 멈춘다 · 차단기 창(처음 10명)의 끊김은 표시를 미룬다 · 모름(보낸 뒤 시간 초과)은 보낸 것으로(두 통 막기).
latestVerse · dailyPushContent 는 부르지 않는다 — 글은 getTodayMeditation({}) 하나.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD
```

---

## Task 13: index.ts 이음 — import · case 여섯 · 내부 키 감싸개 둘 · `KM_DEPS` · `PUBLIC_CONFIG_KEYS` · `FEATURES`

**왜:** 여기서 처음으로 서버가 카톡 액션을 받는다. 이음은 글자 몇 줄이지만 틀리면 크게 깨진다 — import 이름 하나가 틀리면 함수가 통째로 뜨지 않아 **모든 액션이 멈추고**(Deno 는 모듈을 올릴 때 export 이름을 본다), case 를 한 줄에 둘 두면 `tools/deploy-fn.py` 가드가 그 액션을 못 세어 낡은 체크아웃 배포를 못 막는다(기준점 A4). 내부 둘은 키 확인을 **감싸개 첫 줄**에서 한다(「스펙과 다른 점」 3 · 선례 `internalEduRemind` index.ts:6228) — `INTERNAL_CRON_OK` · `cronOnly` · `INTERNAL_ADMIN_OK` 에 넣으면 본문이 크론 꼴로 다시 만들어지거나 관리자 길로 샌다. `KM_DEPS` 는 `PT_DEPS` 바로 아래 한 줄(함수 선언 · import 만 담는다 — const 도우미는 그 줄보다 위에 있어야 한다). 문 키를 `PUBLIC_CONFIG_KEYS` 에 넣어야 앱이 `getConfig("kakaoMemoOpen")` 을 읽는다(빠지면 「허용되지 않은 키」 — 켜도 앱이 영영 모른다). 앱이 남기는 `logFeature("meditation-kakao")`(T17)는 `FEATURES` 에 없으면 조용히 버려진다 — 스모크 목록 · `feature_log.sql` 머리 표도 같이(`tests/navi.test.cjs` ⑤ 가 스모크 목록 = `FEATURES` 를 본다). 「누가」(`USAGE_FEATURES`)에는 넣지 않는다.

**Files:**
- Modify: `supabase/functions/api/index.ts` — 다섯 자리(아래 Step 3 ①~⑤ · 찾을 글은 모두 파일에 하나뿐): import 줄(19 · verse-emoji import 앞) · case 블록(707 `return json(await ptAction(…))` 아래) · `KM_DEPS` + 감싸개 둘(4735 `PT_DEPS` 아래) · `PUBLIC_CONFIG_KEYS`(3116 한 줄 Set 끝) · `FEATURES`(1953~ · `"meditation-widget"` 다음 줄)
- Modify: `tests/feature-log-smoke.sh:75`(for 목록) · 머리 설명 한 줄
- Modify: `supabase/feature_log.sql` — 머리 표(`meditation-auto` 줄 앞에 두 줄)
- Modify: `tests/kakao-memo-api.test.cjs` — ⑰(끝 표식 위)

**Interfaces:**
- Consumes: T10~T12 의 `kmAction` · `KM_ACTION_NAMES` · `kmDaily` · `kmPurge` · 순수 `KM_CONFIG_KEY` · `kmMonitorProblems`(T9 — import 만 여기서 · 부르는 곳은 T14) / index.ts `getTodayMeditation`(1103) · `ministryTesterIds`(5552) · `needsGuardian`(5212) · `lifeError`(2995) · `storeUid`(5198) · `sameSecret` · `internalEduRemind`(6228) 꼴 · `PT_DEPS`(4735) 자리 · `db` · `kstDay`(_shared.ts import).
- Produces: 서버가 `kmStatus` · `kmStart` · `kmFinish` · `kmOff` · `internalKakaoMemoDaily` · `internalKakaoMemoPurge` 를 받음 · 감싸개 `internalKakaoMemoDaily(req, body)` · `internalKakaoMemoPurge(req, body)`(키가 틀리면 `{ ok:false, error:"unauthorized" }`) · `KM_DEPS`(이름표 글자 그대로) · `getConfig("kakaoMemoOpen")` 허용 · `featureLog` 의 `meditation-kakao` 허용 · ⑰ 시험.

- [ ] **Step 1: 실패하는 시험 — ⑰ 을 끝 표식 위에 더한다**(Edit · 찾을 글 `// ── (다음 Task 의 시험은 이 줄 위에 덧붙인다) ──` → 바꿀 글: 아래 블록 + 그 줄)

```js
// ── index.ts 이음(Task 13) — 글자로 본다(preflight 는 꾸러미 없이 돈다 — deno check 를 걸 수 없다 · import 이름 한 글자가 틀리면 함수가 통째로 뜨지 않아 모든 액션이 멈춘다) ──
const between = (src, a, b) => { const i = src.indexOf(a); assert.ok(i >= 0, a + ' 를 못 찾았다'); const j = src.indexOf(b, i + a.length); assert.ok(j > i, b + ' 를 못 찾았다'); return src.slice(i + a.length, j); };
const fnOf = (name) => { const a = INDEX.indexOf('async function ' + name + '('); assert.ok(a >= 0, name + ' 함수가 없다'); return INDEX.slice(a, INDEX.indexOf('\n}\n', a)); };

test('⑰ index.ts 이음 — import · case 넷(한 줄에 하나) · 내부 둘 감싸개(첫 줄 sameSecret) · KM_DEPS · 공개 설정 키 · 열람 기록 값', () => {
  assert.ok(INDEX.includes('import { kmAction, kmDaily, kmPurge, kmMonitorProblems, KM_CONFIG_KEY } from "./kakao-memo.ts";'), 'import 줄');
  const lines = INDEX.split('\n').map((l) => l.trim());
  for (const n of J(F.KM_ACTION_NAMES)) assert.equal(lines.filter((l) => l === 'case "' + n + '":').length, 1, n + ' 는 한 줄에 case 하나(deploy-fn 가드가 줄 머리의 case 만 센다)');
  const i0 = INDEX.indexOf('case "kmOff":');
  assert.ok(INDEX.slice(i0, i0 + 120).includes('return json(await kmAction(body.action, body, KM_DEPS));'), 'case 넷 바로 아래 한 줄');
  assert.ok(INDEX.includes('      case "internalKakaoMemoDaily": return json(await internalKakaoMemoDaily(req, body));'));
  assert.ok(INDEX.includes('      case "internalKakaoMemoPurge": return json(await internalKakaoMemoPurge(req, body));'));
  assert.ok(INDEX.includes('const KM_DEPS = { db, storeUid, needsGuardian, lifeError, ministryTesterIds, getTodayMeditation, fetch: (u, o) => fetch(u, o), env: (k) => Deno.env.get(k) ?? "", now: () => Date.now(), kstDay };'), 'KM_DEPS 글자 그대로');
  for (const [w, call] of [['internalKakaoMemoDaily', 'return await kmDaily(body, KM_DEPS);'], ['internalKakaoMemoPurge', 'return await kmPurge(body, KM_DEPS);']]) {
    const f = fnOf(w);
    assert.equal(f.split('\n')[1].trim(), 'if (!sameSecret(req.headers.get("x-internal-key") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "")) {', w + ' — 첫 줄이 키 확인');
    assert.equal(f.split('\n')[2].trim(), 'return { ok: false, error: "unauthorized" };');
    assert.ok(f.indexOf('sameSecret(') < f.indexOf(call), w + ' — 키 확인이 처리보다 먼저');
  }
  for (const set of ['INTERNAL_CRON_OK', 'INTERNAL_ADMIN_OK', 'INTERNAL_FN_OK']) assert.ok(!between(INDEX, 'const ' + set + ' = new Set([', ']);').includes('KakaoMemo'), set + ' 에 카톡 묵상이 있다 — 감싸개 첫 줄에서만 본다');
  assert.ok(!between(INDEX, 'function cronOnly(b) {', '\n}\n').includes('KakaoMemo'), 'cronOnly 에 카톡 묵상이 있다');
  const pub = lines.find((l) => l.startsWith('const PUBLIC_CONFIG_KEYS = new Set(['));
  assert.ok(pub && pub.endsWith(']);') && pub.includes('"kakaoMemoOpen"'), 'PUBLIC_CONFIG_KEYS(한 줄)에 kakaoMemoOpen 이 없다 — 앱이 문을 못 읽는다');
  const feats = between(INDEX, 'const FEATURES = new Set([', ']);').split('\n').map((l) => l.trim());
  const w = feats.findIndex((l) => l.startsWith('"meditation-widget",'));
  assert.ok(w >= 0 && feats[w + 1].startsWith('"meditation-kakao",'), 'FEATURES — meditation-widget 다음 줄에 meditation-kakao(앱 logFeature 가 조용히 버려지지 않게)');
  const usage = lines.find((l) => l.startsWith('const USAGE_FEATURES = new Set(['));
  assert.ok(usage && !usage.includes('meditation-kakao'), '「누가」(USAGE_FEATURES)에는 넣지 않는다');
  const smoke = fs.readFileSync(path.join(__dirname, 'feature-log-smoke.sh'), 'utf8').replace(/\r\n/g, '\n');
  assert.ok(smoke.split('\n').some((l) => l.startsWith('for F in ') && l.includes(' meditation-kakao ')), 'feature-log-smoke.sh 목록에 meditation-kakao');
  assert.ok(fs.readFileSync(path.join(__dirname, '..', 'supabase', 'feature_log.sql'), 'utf8').includes('--     meditation-kakao'), 'feature_log.sql 머리 표에 meditation-kakao');
});
```

- [ ] **Step 2: 실패 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/kakao-memo-api.test.cjs 2>&1 | grep -E "^not ok|^# (pass|fail)"
```
기대: `not ok 10 - ⑰ index.ts 이음 …` · `# pass 9` · `# fail 1`(첫 단언 `import 줄`).

- [ ] **Step 3: 이음 여덟 자리**(Edit 여덟 번 · 찾을 글은 모두 그 파일에 하나뿐 — 둘 이상이면 멈추고 둘레를 더 읽는다)

**① import(verse-emoji import 줄 앞에 한 줄)** — `supabase/functions/api/index.ts`

찾을 글:
```text
import { widgetVerseBadge, queueVerseEmojiFill } from "./verse-emoji.ts";
```
바꿀 글:
```ts
import { kmAction, kmDaily, kmPurge, kmMonitorProblems, KM_CONFIG_KEY } from "./kakao-memo.ts";   // 💬 카톡으로 묵상 받기(2026-12-24 · 문 kakaoMemoOpen · 액션 열은 kakao-memo.ts KM_ACTION_NAMES · docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md)
import { widgetVerseBadge, queueVerseEmojiFill } from "./verse-emoji.ts";
```

**② case 넷 + 내부 둘(기도노트 블록의 return 줄 바로 아래)** — `supabase/functions/api/index.ts`

찾을 글:
```text
        return json(await ptAction(body.action, body, PT_DEPS));
```
바꿀 글:
```ts
        return json(await ptAction(body.action, body, PT_DEPS));
      // ---- 💬 카톡으로 묵상 받기(2026-12-24 · 문 kakaoMemoOpen · 처리는 kakao-memo.ts kmAction 한 곳 · 응답에 user_id · 토큰 · 카카오 회원번호 없음) ----
      //   ⚠️ 한 줄에 case 하나 — tools/deploy-fn.py 는 줄 머리의 case 만 센다. 이 열은 KM_ACTION_NAMES 와 같게(tests/kakao-memo-api.test.cjs ⑰).
      case "kmStatus":
      case "kmStart":
      case "kmFinish":
      case "kmOff":
        return json(await kmAction(body.action, body, KM_DEPS));
      case "internalKakaoMemoDaily": return json(await internalKakaoMemoDaily(req, body));   // 매일 회차 — pg_cron kakao-memo-5 · 5b 전용(x-internal-key · 감싸개 첫 줄에서 본다)
      case "internalKakaoMemoPurge": return json(await internalKakaoMemoPurge(req, body));   // 거두기 · 계정 지우기 전 — 운영자 전용(x-internal-key)
```

**③ KM_DEPS · 감싸개 둘(PT_DEPS 줄 바로 아래)** — `supabase/functions/api/index.ts`

찾을 글:
```text
const PT_DEPS = { db, storeUid, needsGuardian, ministryIsTester, lifeError, kstToday: () => kstDay(new Date().toISOString()), aiPrayer: ptAiPrayer };
```
바꿀 글:
```ts
const PT_DEPS = { db, storeUid, needsGuardian, ministryIsTester, lifeError, kstToday: () => kstDay(new Date().toISOString()), aiPrayer: ptAiPrayer };
// 💬 카톡으로 묵상 받기(kakao-memo.ts) — 이 값 한 줄이 kmAction · kmDaily · kmPurge 가 아는 index.ts 의 전부다(들여오기 고리 금지).
//   getTodayMeditation 은 export 되지 않는 index.ts 함수라 여기서 넘긴다(앱 묵상 창 · 위젯과 같은 글). fetch · env · now 는 시험이 가짜로 바꿔 끼운다.
//   ⚠️ 함수 선언(storeUid · needsGuardian · lifeError · ministryTesterIds · getTodayMeditation)과 import(db · kstDay)만 담는다 — const 도우미를 더하려면 그 선언이 이 줄보다 위에 있어야 한다.
const KM_DEPS = { db, storeUid, needsGuardian, lifeError, ministryTesterIds, getTodayMeditation, fetch: (u, o) => fetch(u, o), env: (k) => Deno.env.get(k) ?? "", now: () => Date.now(), kstDay };
// 매일 회차 — pg_cron kakao-memo-5(05:00 KST) · kakao-memo-5b(05:20) 가 Vault edu_remind_service_key 로 부른다(supabase/kakao_memo_cron.sql).
//   키 확인은 이 첫 줄(internalEduRemind 꼴 · 스펙과 다른 점 3) — INTERNAL_CRON_OK · cronOnly · INTERNAL_ADMIN_OK 에는 넣지 않는다.
async function internalKakaoMemoDaily(req: Request, body: any) {
  if (!sameSecret(req.headers.get("x-internal-key") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "")) {
    return { ok: false, error: "unauthorized" };
  }
  return await kmDaily(body, KM_DEPS);
}
// 거두기 · 계정 지우기 전 — 운영자가 서비스 키로 { user_id } 또는 { all: true }(talk_message 철회 → 줄 삭제 · 연결 끊기 아님 · docs/notes/kakao-memo.md).
async function internalKakaoMemoPurge(req: Request, body: any) {
  if (!sameSecret(req.headers.get("x-internal-key") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "")) {
    return { ok: false, error: "unauthorized" };
  }
  return await kmPurge(body, KM_DEPS);
}
```

**④ 공개 설정 키(한 줄 Set 끝)** — `supabase/functions/api/index.ts`

찾을 글:
```text
"relayOpen", "prayerTopicsOpen"]);
```
바꿀 글:
```ts
"relayOpen", "prayerTopicsOpen", "kakaoMemoOpen"]);
```

**⑤ 열람 기록 값(FEATURES 의 meditation-widget 다음 줄)** — `supabase/functions/api/index.ts`

찾을 글:
```text
  "meditation-widget",  // 아이폰 위젯(잠금화면)을 눌러 연 묵상 — 이것도 능동이지만 경로가 달라 따로 센다
```
바꿀 글:
```ts
  "meditation-widget",  // 아이폰 위젯(잠금화면)을 눌러 연 묵상 — 이것도 능동이지만 경로가 달라 따로 센다
  "meditation-kakao",   // 💬 카톡 「나와의 채팅」 묵상 카드를 눌러 연 묵상(?w=kmed) — item = 그 주 구절 번호 (2026-12-24 · 앱 logFeature 가 남긴다 · 「누가」(USAGE_FEATURES)에는 넣지 않는다)
```

**⑥ 스모크 목록** — `tests/feature-log-smoke.sh`

찾을 글:
```text
meditation-widget meditation-auto album
```
바꿀 글:
```bash
meditation-widget meditation-kakao meditation-auto album
```

**⑦ 스모크 설명 한 줄** — `tests/feature-log-smoke.sh`

찾을 글:
```text
#    2026-12-21 — pray-topics(📿 나의 기도제목)를 더했다. item 은 1(열기)로 보낸다.
```
바꿀 글:
```bash
#    2026-12-21 — pray-topics(📿 나의 기도제목)를 더했다. item 은 1(열기)로 보낸다.
#    2026-12-24 — meditation-kakao(💬 카톡 묵상 카드로 연 묵상)를 더했다. item 은 0(구절 번호 자리 — 시험이라 0).
```

**⑧ 머리 표(meditation-auto 줄 앞에 두 줄)** — `supabase/feature_log.sql`

찾을 글:
```text
--     meditation-auto             = 그 주 구절 번호 — 하루 한 번 저절로 뜬 것
```
바꿀 글:
```sql
--     meditation-kakao            = 그 주 구절 번호 — 💬 카톡 「나와의 채팅」 묵상 카드를 눌러 연 것(?w=kmed · 2026-12-24).
--                                    앱(app.js maybeShowWeeklyMeditation 의 source "kakao")이 남긴다. 「누가」(USAGE_FEATURES)에는 넣지 않는다.
--     meditation-auto             = 그 주 구절 번호 — 하루 한 번 저절로 뜬 것
```

- [ ] **Step 4: 통과 확인 + 이웃 시험 + 배포 가드 시험**

```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/kakao-memo-api.test.cjs 2>&1 | tail -8 && node --test tests/api-split.test.cjs tests/pt-api.test.cjs tests/navi.test.cjs tests/feature-usage.test.cjs tests/monitor-guard.test.cjs tests/kakao-memo-daily.test.cjs 2>&1 | grep -E "^not ok|^# (pass|fail)" && python tests/deploy-fn-guard.py 2>&1 | tail -1
```
기대: api `# pass 10` · `# fail 0` / 이웃 여섯 합쳐 `# fail 0`(api-split 8 · pt-api 16 · navi 14 · feature-usage 12 · monitor-guard 7 · daily 11) / 가드 `OK`.

- [ ] **Step 5: TypeScript 문법만 본다**(꾸러미 없이 · 이 PC 의 deno — 타입 검사가 아니라 구문 검사)

```bash
cd C:/Projects/v2-wt/kakao-memo && deno lint --rules-tags= --rules-include=no-unreachable supabase/functions/api/index.ts supabase/functions/api/kakao-memo.ts 2>&1 | grep -E "Error linting|SyntaxError|Checked|Found" | head -5
```
기대: `Checked 2 files` 한 줄뿐(규칙을 하나만 켜 구문만 본다 — 구문 오류면 `Error linting: …` · `SyntaxError: …` 가 나온다 · 고치고 Step 4 부터).

- [ ] **Step 6: preflight**

```bash
cd C:/Projects/v2-wt/kakao-memo && python tools/preflight.py 2>&1 | tail -3
```
기대: `모두 통과 — 배포해도 된다.`

- [ ] **Step 7: 경로를 하나씩 올리고 확인**(worktree 라 index.ts 의 헝크는 내 것뿐 — 그래도 `git diff --cached` 로 본다)

```bash
cd C:/Projects/v2-wt/kakao-memo
git add -- supabase/functions/api/index.ts
git add -- tests/kakao-memo-api.test.cjs
git add -- tests/feature-log-smoke.sh
git add -- supabase/feature_log.sql
git diff --cached --stat
git diff --cached -- supabase/functions/api/index.ts | grep -E "^[+-]" | grep -vE "^(\+\+\+|---)" | cut -c1-120
```
기대: 네 파일 · index.ts 의 `-` 줄은 `PUBLIC_CONFIG_KEYS` 한 줄뿐(나머지는 더한 줄).

- [ ] **Step 8: 커밋**(Edit 결과를 본 다음 응답에서)

```bash
cd C:/Projects/v2-wt/kakao-memo
git commit -m "feat(kakao-memo): index.ts 이음 — import · case 여섯(한 줄에 하나) · 내부 키 감싸개 둘(첫 줄 sameSecret) · KM_DEPS · kakaoMemoOpen 공개 키 · meditation-kakao 열람 값 + 이음 시험

내부 둘은 INTERNAL_CRON_OK · cronOnly · INTERNAL_ADMIN_OK 에 넣지 않는다(스펙과 다른 점 3) · USAGE_FEATURES 에는 넣지 않는다.
배포는 아직 — 개발 배포는 T15.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD
```

---

## Task 14: monitor 배선 — 카톡 점검을 매일 감시에

**왜:** 회차가 조용히 멈추면(크론이 안 걸림 · Vault 키가 틀림 · 카카오 콘솔 설정이 바뀜) 아무도 모른다 — 성도님은 「오늘은 안 왔네」로 넘긴다. 매일 07:12 KST 감시(`monitor` · `.github/workflows/monitor.yml`)가 문 → 보낼 수 있는 연결 수 → 오늘의 `kakao-daily` 줄들을 모아 `kmMonitorProblems`(T9)로 판정하고 경보를 `problems` 에 넣는다. ⚠️ **문을 먼저 본다** — 닫혀 있거나 못 읽으면 표를 읽지 않고 건너뛴다(코드가 운영에 먼저 나가도 · 표가 아직 없어도 조용). ⚠️ mode 는 `"kakao-daily"` — 바로 위 아침 알림 점검(`.eq("mode", "daily")` · 가장 늦은 줄 하나)과 섞지 않는다. 회차가 05:00 · 05:20 이라 **06:00 KST 뒤에만** 본다(사람이 새벽에 monitor 를 손으로 부를 때 「오늘 회차 기록 없음」 헛경보를 막는다). 반환 객체의 `kakaoMemo` 요약은 건수만.

**Files:**
- Modify: `supabase/functions/api/index.ts` — 찾을 글: 「감시의 감시」 블록 끝 두 줄(`monitorWatch = { at: v.at, …` 줄 + `} catch (_) { /* 점검 생략 */ }` · 1823~1830 · 하나뿐) → 바꿀 글: 그 두 줄 + 카톡 점검 · 찾을 글 `    monitorWatch,` + `    problems,`(반환 객체 · 하나뿐) → 바꿀 글: 사이에 `    kakaoMemo,`
- Modify: `tests/monitor-guard.test.cjs` — 찾을 글: 끝 시험(`monitor.yml — …`)의 마지막 두 줄 → 바꿀 글: 그 두 줄 + 새 시험 하나

**Interfaces:**
- Consumes: T9 `kmMonitorProblems(v) → string[]`(`v = { gate: boolean, readError, links, rows }` · `gate !== true` 면 `[]`) · `KM_CONFIG_KEY`(T13 import) · `ministryTesterIds()`(Set · 던지면 catch → `readError`) · monitor 의 `kstHM`(분 · KST) · `kstMidnightUtc`(index.ts 1709~1714) · `problems` 배열 · 표 `kakao_memo_links`(`broken_at`) · `push_log`(`sent, failed, total, note, sent_at`).
- Produces: monitor 응답의 `kakaoMemo = { gate: "on" | "test" | "closed", links, runs, sent, readError? } | null`(06:00 KST 전이면 null) · 경보 글(`💬 카톡 묵상 — …`)이 `problems` 에 · 시험 하나(monitor-guard 8번째).

- [ ] **Step 1: 실패하는 시험 — monitor-guard 끝에 하나 더한다**(Edit · 정규식에 역빗금 — Edit 도구로)

찾을 글(파일에 하나뿐):
```text
  assert.equal(/ADMIN_SECRET|MONITOR_KEY|TG_TOKEN|apikey|Authorization|x-internal-key|x-machine-key/.test(ca), false, '교회 어드민 점검에는 키를 싣지 않는다');
});
```
바꿀 글: 그 두 줄 + 아래 블록
```js
test('💬 카톡 묵상 — monitor 가 문 → 보낼 수 있는 연결 → 오늘 kakao-daily 줄들 → kmMonitorProblems(06:00 KST 뒤 · 건수만)', () => {
  const mon = fn('monitor');
  const at = mon.indexOf('kmMonitorProblems(km)');
  assert.ok(at > 0, 'monitor 가 kmMonitorProblems 를 부르지 않는다');
  assert.ok(mon.includes('for (const p of kmMonitorProblems(km)) problems.push(p);'));
  assert.ok(mon.indexOf('monitorWatchProblems(mw?.value, now.getTime())') < at, '감시의 감시 뒤에');
  const blk = mon.slice(mon.indexOf('// 💬 카톡으로 묵상 받기'), mon.indexOf('\n  return {', at));
  assert.ok(blk.length > 200, '카톡 점검 블록을 못 찾았다');
  assert.ok(blk.includes('.eq("key", KM_CONFIG_KEY)'), '문을 먼저 읽는다');
  assert.ok(blk.indexOf('.eq("key", KM_CONFIG_KEY)') < blk.indexOf('kakao_memo_links'), '문이 연결 수보다 먼저 — 닫힘이면 표를 안 읽는다(코드만 먼저 나가도 조용)');
  assert.ok(blk.includes('.eq("mode", "kakao-daily")') && !blk.includes('.eq("mode", "daily")'), 'mode 는 kakao-daily');
  assert.ok(blk.includes('.is("broken_at", null)'), '보낼 수 있는 연결 = 끊김 아님');
  assert.ok(blk.includes('ministryTesterIds()'), '"test" 면 명단 안만 센다');
  assert.ok(blk.includes('if (kstHM >= 6 * 60)'), '회차(05:00 · 05:20) 전 헛경보 막기');
  assert.ok(mon.includes('.eq("mode", "daily")'), '아침 알림 점검(daily)은 그대로');
  assert.ok(/kakaoMemo,\n\s*problems,/.test(mon), '반환 객체에 kakaoMemo 요약');
  assert.equal(/sb_secret_|eyJhbGci|KAKAO_MEMO_|token_enc|kakao_id/.test(blk), false, '키 · 토큰 · 회원번호 글자가 없다');
  assert.ok(!blk.slice(blk.indexOf('kakaoMemo = {')).split('\n')[0].includes('user_id'), '요약은 건수만');
  assert.ok(API.includes('import { kmAction, kmDaily, kmPurge, kmMonitorProblems, KM_CONFIG_KEY } from "./kakao-memo.ts";'));
});
```

- [ ] **Step 2: 실패 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/monitor-guard.test.cjs 2>&1 | grep -E "^not ok|^# (pass|fail)"
```
기대: `not ok 8 - 💬 카톡 묵상 — monitor 가 문 → …` · `# pass 7` · `# fail 1`.

- [ ] **Step 3: monitor 에 카톡 점검을 넣는다**(Edit 두 번)

**① 감시의 감시 블록 바로 뒤에 카톡 점검** — `supabase/functions/api/index.ts`

찾을 글:
```text
    if (v && typeof v.at === "string") monitorWatch = { at: v.at, state: String(v.state ?? ""), ...(v.mailed ? { mailed: String(v.mailed) } : {}) };
  } catch (_) { /* 점검 생략 */ }
```
바꿀 글:
```ts
    if (v && typeof v.at === "string") monitorWatch = { at: v.at, state: String(v.state ?? ""), ...(v.mailed ? { mailed: String(v.mailed) } : {}) };
  } catch (_) { /* 점검 생략 */ }

  // 💬 카톡으로 묵상 받기(2026-12-24 · kakao-memo.ts · docs/notes/kakao-memo.md) — 문을 먼저 본다(닫힘 · 못 읽음이면 건너뜀 — 코드만 먼저 나가도 조용).
  //   열려 있으면 보낼 수 있는 연결(토큰 있음 · 끊김 아님 · "test" 면 시험 참여자만)을 세고, 오늘(KST)의 kakao-daily 줄들을 모아 kmMonitorProblems 로 판정한다.
  //   ⚠️ mode 는 "kakao-daily" — 위 3) 의 "daily" 점검(가장 늦은 줄 하나)과 섞지 않는다. 회차가 05:00 · 05:20 이라 06:00 KST 뒤에만 본다(이른 부름의 헛경보 막기).
  //   반환 kakaoMemo 는 건수만(user_id · 토큰 · 카카오 회원번호 없음).
  let kakaoMemo: any = null;
  if (kstHM >= 6 * 60) {
    const km: any = { gate: false, readError: false, links: 0, rows: [] };
    let door = "";
    try {
      const { data: kc, error: kcErr } = await db.from("app_config").select("value").eq("key", KM_CONFIG_KEY).maybeSingle();
      const kv = kcErr ? null : kc?.value;
      door = kv === "on" || kv === "test" ? kv : "";
      km.gate = door !== "";
      if (door === "on") {
        const { count, error } = await db.from("kakao_memo_links").select("user_id", { count: "exact", head: true }).is("broken_at", null);
        if (error) km.readError = true; else km.links = count ?? 0;
      } else if (door === "test") {
        const ids = [...(await ministryTesterIds())];
        if (ids.length) {
          const { data: lk, error } = await db.from("kakao_memo_links").select("user_id").is("broken_at", null).in("user_id", ids);
          if (error) km.readError = true; else km.links = (lk ?? []).length;
        }
      }
      if (km.gate && !km.readError && km.links > 0) {
        const { data: kr, error } = await db.from("push_log").select("sent,failed,total,note,sent_at")
          .eq("mode", "kakao-daily").gte("sent_at", kstMidnightUtc.toISOString()).order("sent_at", { ascending: true });
        if (error) km.readError = true; else km.rows = kr ?? [];
      }
    } catch (_) { km.readError = km.gate; }
    for (const p of kmMonitorProblems(km)) problems.push(p);
    kakaoMemo = { gate: door || "closed", links: km.links, runs: km.rows.length, sent: km.rows.reduce((a: number, r: any) => a + (Number(r.sent) || 0), 0), ...(km.readError ? { readError: true } : {}) };
  }
```

**② 반환 객체에 kakaoMemo 요약** — `supabase/functions/api/index.ts`

찾을 글:
```text
    monitorWatch,
    problems,
```
바꿀 글:
```ts
    monitorWatch,
    kakaoMemo,
    problems,
```

- [ ] **Step 4: 통과 확인 + 이웃**

```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/monitor-guard.test.cjs 2>&1 | tail -6 && node --test tests/kakao-memo-api.test.cjs tests/kakao-memo-daily.test.cjs tests/kakao-memo-pure.test.cjs tests/api-split.test.cjs 2>&1 | grep -E "^# (pass|fail)" && deno lint --rules-tags= --rules-include=no-unreachable supabase/functions/api/index.ts 2>&1 | grep -E "Error linting|SyntaxError|Checked"
```
기대: monitor-guard `# pass 8` · `# fail 0` / 넷 합쳐 `# fail 0` / `Checked 1 file`.

- [ ] **Step 5: preflight**

```bash
cd C:/Projects/v2-wt/kakao-memo && python tools/preflight.py 2>&1 | tail -3
```
기대: `모두 통과 — 배포해도 된다.`

- [ ] **Step 6: 경로를 하나씩 올리고 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo
git add -- supabase/functions/api/index.ts
git add -- tests/monitor-guard.test.cjs
git diff --cached --stat
```
기대: 두 파일만.

- [ ] **Step 7: 커밋**(Edit 결과를 본 다음 응답에서)

```bash
cd C:/Projects/v2-wt/kakao-memo
git commit -m "feat(kakao-memo): 매일 감시에 카톡 점검 — 문 먼저(닫힘 · 못 읽음은 건너뜀) · 보낼 수 있는 연결 · 오늘 kakao-daily 줄 → kmMonitorProblems · 06:00 KST 뒤에만 + 시험

반환 kakaoMemo 는 건수만 · 아침 알림 점검(mode daily)과 섞지 않는다.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD
```

---

## Task 15: 개발 배포 · 개발 암호화 키 · 시험 설교 · 스모크 · 손으로 회차 한 번

**왜:** 가짜 db · 가짜 카카오 시험(T10~T14)이 못 보는 것 — 진짜 Deno 가 모듈을 올리는가(import 이름) · 공개 키 · 내부 키 길이 실제로 그렇게 도는가 · 개발 DB 의 SQL 함수(T1)와 칸 이름이 맞는가 · push_log 에 줄이 실제로 들어가는가 — 를 **개발에서** 본다. 운영은 되돌릴 수 없다(스킬 `fn-deploy` — 개발 먼저). 개발 DB 에는 pg_cron 이 없으므로(Global Constraints) 회차는 서비스 키로 손으로 한 번 부른다. 카카오 REST 키 · 클라이언트 시크릿은 친구가 테스트 앱을 만든 뒤(T21)라 지금은 **없다** — 그래서 이 Task 의 어떤 부름도 카카오에 닿지 않는다(`kmConf` 가 null → `no-key`). 개발 묵상이 「준비 중」이면 회차가 `not-ready` 에서 멈춰 보낼 길을 시험할 수 없으므로 시험 설교 한 편을 넣는다(「스펙과 다른 점」 18 — 넣기 · 지우기 SQL 은 저장소 밖 `$SP` · 커밋하지 않음 · 지우기는 T22 끝).

**Files:**
- Create: `tests/kakao-memo-smoke.sh`(개발 · 운영 읽기 스모크 · 키 없이 · 한글 본문 없이)
- Modify(커밋 안 됨): `C:/Projects/bible-memorize-church-app-v2/.env` — `KAKAO_MEMO_ENC_KEY_DEV` 한 줄(Claude 가 만듦 · 값은 찍지 않는다)
- Create(커밋 안 됨 · 저장소 밖): `$SP/km-env.py`(키 만들기 · 꺼내기 — 값을 찍지 않음) · `$SP/km-dev-sermon.tmpl.sql` · `$SP/km-dev-sermon.sql`(sed 가 만듦) · `$SP/km-dev-sermon-drop.sql`(T22 끝에 돌린다)

**Interfaces:**
- Consumes: T1~T14 커밋 · 개발 DB 의 표 `kakao_memo_links` · 함수 셋(T1 이 개발에 넣음) · `tools/deploy-fn.py`(`api --dev --allow-ahead` · `--dry-run`) · 스킬 `fn-deploy` · 선례 `tests/pt-smoke.sh`(머리 · `call` · `chk` · `chk_in` · uuid 셈) · `tests/monitor-watch.dev.sh:66-77`(서비스 키를 찍지 않고 얻는 꼴 · 탐침) · 개발 공개 키(`tests/pt-smoke.sh` 와 같은 값) · `$SP/supa-dev`(T0 link).
- Produces: 개발 api 에 km 액션 여섯 · 개발 시크릿 `KAKAO_MEMO_ENC_KEY` · `KAKAO_MEMO_KEY_VER`(`1`) · `KAKAO_MEMO_REDIRECT`(`http://localhost:8765/kakao/`) — REST 키 · 클라이언트 시크릿은 T21 · `.env` 의 `KAKAO_MEMO_ENC_KEY_DEV` · 개발 시험 설교 `km-dev-sermon`(`getTodayMeditation` → `ready:true`) · 스모크 `통과 18 · 실패 0` · 개발 push_log `kakao-daily` 한 줄(`state:closed`).

**친구께 미리 말씀드릴 것:** 이 Task 는 카카오 메시지를 **한 통도 보내지 않는다**(개발에 카카오 키가 없고 문도 닫혀 있다 — 회차는 `closed` 또는 `no-key` 에서 멈춘다). 실제 카카오를 부르는 시험은 T21 · T22 에서 통수를 먼저 말씀드린 뒤에.

- [ ] **Step 1: 실패하는 스모크부터 — `tests/kakao-memo-smoke.sh` 를 Write 도구로 만든다**(본문 JSON 에 역빗금 따옴표가 든다 — heredoc 금지)

```bash
#!/usr/bin/env bash
# 💬 카톡으로 묵상 받기 — 읽기 전용 스모크(개발 · 운영 공용 · 2026-12-24). 쓰기도 카카오 부름도 하지 않는다.
#   bash tests/kakao-memo-smoke.sh [dev]     개발
#   bash tests/kakao-memo-smoke.sh prod      운영(첫 인자가 먼저 · 모르는 값은 exit 1 · ⚠️ 운영은 읽기만 — 문이 닫혀 있어도 돈다)
# 문 값(kakaoMemoOpen)은 getConfig 로 읽어 기대값을 고른다 — "on" 이면 kmStart 가 계정까지 가서 no-user, 그 밖(없음 · "test" · 빈 값)은 closed.
# 순서(서버 kmFront): user_id 꼴 → no-user · 문(kmStart · kmFinish 만) → closed · users 줄 → no-user · 어린 부서 → guardian · 확인 번호(kmStart 만).
# kmFinish 는 시크릿이 없으면 맨 먼저 no-key(state 를 풀 키가 없다) — 그래서 kmFinish 의 기대는 「bad-state · denied 또는 no-key」다.
# 내부 둘(internalKakaoMemoDaily · internalKakaoMemoPurge)은 키 없이 · 틀린 키로 unauthorized 인지만 본다 — 서비스 키를 이 파일에 쓰지 않는다.
# ⚠️ 응답 어디에도 uuid 꼴(8-4-4-4-12) · 카카오 토큰 칸 · 회원번호 칸이 없어야 한다 — 이 기능은 user_id · 토큰 · 카카오 회원번호를 어떤 응답에도 싣지 않는다.
# ⚠️ 본문에 한글을 넣지 않는다(curl 이 깨뜨린다) · 진짜 연결(kmStart 의 주소 → 카카오 동의 → kmFinish)은 사람 손으로만(T21 · 친구께 보낼 메시지 수를 먼저 말씀드린다).
set -u
TARGET="${1:-${EVT_ENV:-dev}}"
case "$TARGET" in
  prod|dev) ;;
  *) echo "모르는 대상: $TARGET (prod 또는 dev 만)" >&2; exit 1 ;;
esac
if [ "$TARGET" = "prod" ]; then
  echo "대상: 운영(xnom...)"
  BASE="https://xnomlgydifiqiybervtf.supabase.co/functions/v1/api"
  KEY="sb_publishable_oLtieT_jw7Gjb8etEsy0jw_thBaDjl-"
else
  echo "대상: 개발(ktpw...)"
  BASE="https://ktpwthwqzgcqcrmsafdo.supabase.co/functions/v1/api"
  KEY="sb_publishable_eJKP6u95IU9_DBXTvnvYBA_-yGCf-0Y"
fi
OUT=$(mktemp)
trap 'rm -f "$OUT"' EXIT
call() {
  curl -s -X POST "$BASE" -H "Content-Type: application/json" \
    -H "apikey: $KEY" -H "Authorization: Bearer $KEY" -d "$1"
}
# 내부 키 머리를 단 부름 — $1 = 머리 값(빈 글이면 머리 없이) · $2 = 본문
icall() {
  if [ -n "$1" ]; then
    curl -s -X POST "$BASE" -H "Content-Type: application/json" -H "apikey: $KEY" -H "Authorization: Bearer $KEY" -H "x-internal-key: $1" -d "$2"
  else
    call "$2"
  fi
}
# 응답을 검사 파일에도 모은다
rcall() { local r; r=$(call "$1"); printf '%s\n' "$r" >> "$OUT"; printf '%s' "$r"; }
ricall() { local r; r=$(icall "$1" "$2"); printf '%s\n' "$r" >> "$OUT"; printf '%s' "$r"; }
pass=0; fail=0
chk() { if [ "$2" = "$3" ]; then echo "  o $1 = $2"; pass=$((pass+1)); else echo "  X $1 = $2  (기대 $3)"; fail=$((fail+1)); fi; }
chk_in() { case " $3 " in *" $2 "*) echo "  o $1 = $2"; pass=$((pass+1)) ;; *) echo "  X $1 = $2  (기대: $3 중 하나)"; fail=$((fail+1)) ;; esac; }
py() { PYTHONIOENCODING=utf-8 python -c "import sys,json; d=json.loads(sys.stdin.read() or '{}'); print($1)"; }

FAKE="00000000-0000-4000-8000-000000000000"   # 꼴만 맞는 번호 — users 에 없다

DOOR=$(call '{"action":"getConfig","key":"kakaoMemoOpen"}' | py "d.get('value') if d.get('ok') else 'unknown'")
echo "문 kakaoMemoOpen = $DOOR ($TARGET)"
OPEN=0; [ "$DOOR" = "on" ] && OPEN=1

echo "[1] user_id 없음 → no-user(문과 상관없이 — 꼴 검사가 맨 먼저다)"
chk "kmStatus" "$(rcall '{"action":"kmStatus"}' | py "d.get('error')")" "no-user"
chk "kmStart"  "$(rcall '{"action":"kmStart","env":"pc"}' | py "d.get('error')")" "no-user"
chk "kmOff"    "$(rcall '{"action":"kmOff"}' | py "d.get('error')")" "no-user"

echo "[2] user_id 꼴이 틀림 → no-user"
chk "kmStatus(꼴 틀림)" "$(rcall '{"action":"kmStatus","user_id":"not-a-uuid"}' | py "d.get('error')")" "no-user"
chk "kmStart(꼴 틀림)"  "$(rcall '{"action":"kmStart","user_id":"not-a-uuid","env":"pc"}' | py "d.get('error')")" "no-user"

echo "[3] 꼴만 맞는 없는 계정 — kmStatus · kmOff 는 문을 안 본다(no-user) · kmStart 는 문이 먼저(열림 no-user · 그 밖 closed)"
chk "kmStatus(없는 계정)" "$(rcall "{\"action\":\"kmStatus\",\"user_id\":\"$FAKE\"}" | py "d.get('error')")" "no-user"
chk "kmOff(없는 계정)"    "$(rcall "{\"action\":\"kmOff\",\"user_id\":\"$FAKE\"}" | py "d.get('error')")" "no-user"
if [ "$OPEN" = 1 ]; then WANT="no-user"; else WANT="closed"; fi
chk "kmStart(없는 계정)"  "$(rcall "{\"action\":\"kmStart\",\"user_id\":\"$FAKE\",\"env\":\"pc\"}" | py "d.get('error')")" "$WANT"

echo "[4] kmFinish — state 없음 · 거절 · 엉터리 state(시크릿이 없으면 no-key 가 먼저)"
chk_in "kmFinish(state 없음)"   "$(rcall '{"action":"kmFinish","code":"x"}' | py "d.get('error')")" "bad-state no-key"
chk_in "kmFinish(거절)"         "$(rcall '{"action":"kmFinish","error":"access_denied"}' | py "d.get('error')")" "denied no-key"
chk_in "kmFinish(엉터리 state)" "$(rcall '{"action":"kmFinish","code":"x","state":"1.AAAAAAAAAAAAAAAA.BBBBBBBBBBBBBBBBBBBBBB"}' | py "d.get('error')")" "bad-state no-key"

echo "[5] 내부 둘 — 키 없이 · 틀린 키로 unauthorized(감싸개 첫 줄)"
chk "회차(키 없음)"     "$(ricall "" '{"action":"internalKakaoMemoDaily","run":"a"}' | py "d.get('error')")" "unauthorized"
chk "회차(틀린 키)"     "$(ricall "wrong-key" '{"action":"internalKakaoMemoDaily","run":"a"}' | py "d.get('error')")" "unauthorized"
chk "거두기(키 없음)"   "$(ricall "" '{"action":"internalKakaoMemoPurge","all":true}' | py "d.get('error')")" "unauthorized"
chk "거두기(틀린 키)"   "$(ricall "wrong-key" '{"action":"internalKakaoMemoPurge","all":true}' | py "d.get('error')")" "unauthorized"

echo "[6] 응답에 uuid 꼴 · 토큰 칸 · 회원번호 칸이 없다"
chk "uuid 수" "$(PYTHONIOENCODING=utf-8 python -c "import re,sys; print(len(re.findall('[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}', open(sys.argv[1], encoding='utf-8').read())))" "$OUT")" "0"
# ⚠️ grep 을 -i 와 -e 여럿으로 부르지 않는다 — 이 PC Git Bash grep 이 죽는다(종료 134 · 빈 출력 · 2026-12-24 확인) → -i -E 한 정규식으로
chk "토큰 · 회원번호 낱말 수" "$(grep -c -i -E 'access_token|refresh_token|kakao_id|user_id|token_enc' "$OUT")" "0"

echo "[7] 문 값 자체 — getConfig 가 키를 알고 있다(PUBLIC_CONFIG_KEYS)"
chk "getConfig ok" "$(call '{"action":"getConfig","key":"kakaoMemoOpen"}' | py "d.get('ok')")" "True"

echo "통과 $pass · 실패 $fail"
[ "$fail" = "0" ]
```

- [ ] **Step 2: 실패 확인**(개발 api 에 아직 km 액션이 없다)

```bash
cd C:/Projects/v2-wt/kakao-memo && bash -n tests/kakao-memo-smoke.sh && echo "문법 OK" && bash tests/kakao-memo-smoke.sh dev 2>&1 | grep -E "^(  X|통과)" | tail -4
```
기대: `문법 OK` · `  X …` 줄 셋(뒤쪽 [5] 둘 · [7] 꼴) + 끝 줄 `통과 2 · 실패 16`(uuid · 토큰 낱말 두 칸만 통과 — 숫자가 달라도 [1]~[5] · [7] 이 모두 X 면 맞다 · 앞쪽 X 줄(`  X kmStatus = unknown action: kmStatus  (기대 no-user)` 꼴)까지 보려면 `| tail -4` 를 빼고 다시).

- [ ] **Step 3: origin/main 을 합치고 다시 본다**(배포 가드는 「뒤처짐」을 `--allow-ahead` 로도 못 푼다 — `git merge origin/main` 으로 푼다)

```bash
cd C:/Projects/v2-wt/kakao-memo
git fetch origin
git merge --no-edit origin/main 2>&1 | tail -2
git status --short -- supabase/functions
for t in kakao-memo-api kakao-memo-daily kakao-memo-pure monitor-guard api-split pt-api; do node --test tests/$t.test.cjs 2>&1 | grep -E "^# fail" | sed "s|^|$t |"; done
python tools/preflight.py 2>&1 | tail -2
```
기대: `Already up to date.` 또는 `Merge made by …` · `git status` 빈 출력 · 여섯 줄 모두 `# fail 0` · `모두 통과 — 배포해도 된다.` — ⚠️ 충돌이 나면 멈춘다: index.ts 의 우리 헝크는 모두 「더하기」라 양쪽을 다 남기면 되지만, 남의 줄을 지워야 풀리는 충돌이면 친구에게 묻는다.

- [ ] **Step 4: 개발 배포 — 가드 먼저 dry-run**(스킬 `fn-deploy` · 함수 배포는 작업 트리를 올린다 — Step 3 의 `git status` 가 비어야)

```bash
cd C:/Projects/v2-wt/kakao-memo && python tools/deploy-fn.py api --dev --allow-ahead --dry-run 2>&1 | grep -E "배포 가드|더해지는|빠지는|경고|✗|[$] supabase|dry-run —"
```
기대: `[배포 가드] api → 개발(ktpwthwqzgcqcrmsafdo)  · dry-run` · `더해지는 것(로컬에만): kmStatus, kmStart, kmFinish, kmOff, internalKakaoMemoDaily, internalKakaoMemoPurge`(차례는 달라도 이 여섯) · `빠지는 것` 줄 없음 · `경고  origin/main 과 다르지만 --allow-ahead 로 개발에 올린다 …`(main 에 아직 없는 가지라 늘 나온다 — 막는 것이 아님) · `✗` 줄 없음 · `$ supabase functions deploy api --no-verify-jwt --project-ref ktpwthwqzgcqcrmsafdo` · 맨 끝 `(dry-run — 위 명령은 실행하지 않았다)`. (출력이 길어 `tail` 로 자르면 머리 줄이 잘린다 — grep 으로 본다.)

```bash
cd C:/Projects/v2-wt/kakao-memo && python tools/deploy-fn.py api --dev --allow-ahead 2>&1 | grep -E "Deployed Functions|✗|배포 뒤 할 일"
```
기대: `Deployed Functions on project ktpwthwqzgcqcrmsafdo: api` · `배포 뒤 할 일:`(그 아래 목록은 가드가 늘 찍는 안내 — `tail` 로 보면 이 목록만 보여 성공 줄이 안 보인다) · `✗` 줄 없음(`✗ 배포하지 않았다` 가 나오면 그 위 까닭을 고친다 — 손으로 `supabase functions deploy` 금지).

- [ ] **Step 5: 개발 암호화 키 — `.env` 에 만들고(값 안 찍음) 개발 시크릿 셋을 넣는다**

먼저 Write 도구로 `C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad/km-env.py` 를 만든다(다른 세션이면 그 세션의 스크래치 폴더):

```python
# 💬 카톡 묵상 — 이 PC 저장소 .env 의 암호화 키를 만들고 꺼낸다(스크래치 파일 · 커밋하지 않는다 · 값을 화면에 찍지 않는다)
#   python km-env.py has  <.env 경로> <이름>   → "yes" / "no"
#   python km-env.py make <.env 경로> <이름>   → 없으면 32바이트 무작위 base64 를 한 줄 더하고 "made" · 있으면 "exists"(덮어쓰지 않는다)
#   python km-env.py get  <.env 경로> <이름>   → 값을 줄바꿈 없이 표준 출력으로 — ⚠️ 늘 $(...) 안에서만 부른다(화면 · 기록에 찍지 말 것)
import base64, os, sys

cmd, path, name = sys.argv[1], sys.argv[2], sys.argv[3]
raw = open(path, encoding="utf-8").read() if os.path.exists(path) else ""
val = ""
for line in raw.splitlines():
    if line.startswith(name + "="):
        val = line[len(name) + 1:].strip().strip('"').strip("'")
if cmd == "has":
    print("yes" if val else "no")
elif cmd == "get":
    if not val:
        sys.exit("없음: " + name)
    sys.stdout.write(val)
elif cmd == "make":
    if val:
        print("exists")
    else:
        v = base64.b64encode(os.urandom(32)).decode("ascii")
        with open(path, "a", encoding="utf-8", newline="\n") as f:
            f.write(("" if raw == "" or raw.endswith("\n") else "\n") + name + "=" + v + "\n")
        print("made")
else:
    sys.exit("모르는 명령: " + cmd)
```

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
ENVF="C:/Projects/bible-memorize-church-app-v2/.env"
git -C C:/Projects/bible-memorize-church-app-v2 check-ignore -q .env && echo ".env 는 git 이 무시한다" || { echo "⚠️ .env 가 무시 목록에 없다 — 멈춤"; exit 1; }
python "$SP/km-env.py" make "$ENVF" KAKAO_MEMO_ENC_KEY_DEV
cd "$SP" && (
  K=$(python "$SP/km-env.py" get "$ENVF" KAKAO_MEMO_ENC_KEY_DEV) || exit 1
  supabase secrets set --project-ref ktpwthwqzgcqcrmsafdo "KAKAO_MEMO_ENC_KEY=$K" "KAKAO_MEMO_KEY_VER=1" "KAKAO_MEMO_REDIRECT=http://localhost:8765/kakao/" >/dev/null 2>&1 \
    && echo "개발 시크릿 셋을 넣었다(값은 찍지 않았다)" || echo "넣기 실패 — supabase 로그인을 확인(값은 찍지 않았다)"
)
supabase secrets list --project-ref ktpwthwqzgcqcrmsafdo 2>/dev/null | grep -o "KAKAO_MEMO_[A-Z_]*" | sort -u
```
기대: `.env 는 git 이 무시한다` · `made`(이미 있으면 `exists` — 덮어쓰지 않는다) · `개발 시크릿 셋을 넣었다(값은 찍지 않았다)` · 이름 셋 `KAKAO_MEMO_ENC_KEY` · `KAKAO_MEMO_KEY_VER` · `KAKAO_MEMO_REDIRECT`. ⚠️ `get` 은 늘 `$(…)` 안에서만 — 화면 · 대화에 값이 나오면 그 키를 버리고(`.env` 의 그 줄을 지우고) 이 Step 을 다시 한다. `supabase` 는 `$SP` 에서 부른다(저장소 뿌리 `.env` 가 CLI 를 죽인다 — CLAUDE.md).

- [ ] **Step 6: 개발 시험 설교 한 편**(개발 전용 · 커밋 안 함 — `$SP` 의 SQL 파일로 · 한글 SQL 은 명령줄이 아니라 파일로)

Write 도구로 `$SP/km-dev-sermon.tmpl.sql` 을 만든다:

```sql
-- 💬 카톡 묵상 — 개발 시험 설교 한 편(⚠️ 개발 전용 · 커밋하지 않는다 · 지우기는 km-dev-sermon-drop.sql · T22 끝)
--   getTodayMeditation 이 ready:true 를 주려면: summary 가 비지 않음 · svc_date < 오늘(KST) · mem_verse_no = 이번 주 구절 번호 · hidden false · 묵상 칸이 있음.
--   __NO__ 는 sed 가 개발 getWeeklyVerse 의 no 로 바꾼다(T15 Step 6).
do $$
begin
  if (select count(*) from public.users) > 200 then
    raise exception '개발이 아닙니다(users 가 200 을 넘는다) — 아무것도 넣지 않았습니다';
  end if;
  insert into public.sermons (id, title, svc_date, summary, daily_meditations, mem_verse_no, hidden)
  values (
    'km-dev-sermon',
    '카톡 묵상 시험 설교(개발)',
    ((now() at time zone 'Asia/Seoul')::date - 7),
    '카톡 묵상 시험용 요약입니다.',
    '[
      {"heading": "말씀 앞에 머물기", "message": "오늘 하루 말씀 한 구절을 천천히 다시 읽어 봅니다.", "question": "오늘 이 말씀에서 마음에 남는 한 낱말은 무엇인가요?"},
      {"heading": "감사로 시작하기", "message": "받은 은혜를 하나씩 세어 봅니다.", "question": "어제 하루 감사했던 일 한 가지는 무엇인가요?"},
      {"heading": "이웃을 생각하기", "message": "말씀을 이웃의 자리에서 다시 읽어 봅니다.", "question": "오늘 이 말씀으로 위로하고 싶은 사람은 누구인가요?"},
      {"heading": "순종의 한 걸음", "message": "작은 순종 하나를 정해 봅니다.", "question": "오늘 할 수 있는 작은 순종 하나는 무엇인가요?"},
      {"heading": "기도로 잇기", "message": "말씀을 기도의 말로 바꾸어 드립니다.", "question": "이 말씀을 한 줄 기도로 바꾸면 어떻게 될까요?"},
      {"heading": "쉼 가운데", "message": "말씀 안에서 쉬는 시간을 가집니다.", "question": "이번 주 하나님 안에서 쉼을 누린 때는 언제였나요?"},
      {"heading": "예배를 기다리며", "message": "주일 예배를 마음으로 준비합니다.", "question": "이번 주일 예배에 무엇을 가지고 나아가고 싶나요?"}
    ]'::jsonb,
    __NO__,
    false
  )
  on conflict (id) do update
    set svc_date = excluded.svc_date, summary = excluded.summary, daily_meditations = excluded.daily_meditations,
        mem_verse_no = excluded.mem_verse_no, hidden = false, updated_at = now();
end $$;
select id, svc_date, mem_verse_no, hidden, jsonb_array_length(daily_meditations) as days from public.sermons where id = 'km-dev-sermon';
```

Write 도구로 `$SP/km-dev-sermon-drop.sql` 을 만든다(지금은 돌리지 않는다 — T22 끝):

```sql
-- 💬 카톡 묵상 — 개발 시험 설교 지우기(⚠️ 개발 전용 · 커밋하지 않는다 · T22 끝에 돌린다)
do $$
begin
  if (select count(*) from public.users) > 200 then
    raise exception '개발이 아닙니다(users 가 200 을 넘는다) — 아무것도 지우지 않았습니다';
  end if;
  delete from public.sermons where id = 'km-dev-sermon';
end $$;
select count(*) as left_rows from public.sermons where id = 'km-dev-sermon';
```

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
BASE="https://ktpwthwqzgcqcrmsafdo.supabase.co/functions/v1/api"; PUB="sb_publishable_eJKP6u95IU9_DBXTvnvYBA_-yGCf-0Y"
supabase db query --workdir "$SP/supa-dev" --linked "select count(*) as users from users" 2>&1 | grep -oE '"users": ?[0-9]+'
TODAY=$(python -c "import datetime; print((datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=9)).strftime('%Y-%m-%d'))")
NO=$(curl -s -X POST "$BASE" -H "Content-Type: application/json" -H "apikey: $PUB" -H "Authorization: Bearer $PUB" \
  -d "{\"action\":\"getWeeklyVerse\",\"date\":\"$TODAY\"}" | python -c "import sys,json; n=json.load(sys.stdin).get('no'); print(n if isinstance(n, int) else '')")
echo "오늘 $TODAY · 이번 주 구절 번호 = ${NO:-없음}"
rm -f "$SP/km-dev-sermon.sql"   # 지난번 파일이 남아 옛 구절 번호로 넣지 않게 — 번호가 없으면 아래 질의는 「파일 없음」으로 끝난다
[ -n "$NO" ] && sed "s/__NO__/$NO/" "$SP/km-dev-sermon.tmpl.sql" > "$SP/km-dev-sermon.sql"
supabase db query --workdir "$SP/supa-dev" --linked -f "$SP/km-dev-sermon.sql" 2>&1 | tail -3
curl -s -X POST "$BASE" -H "Content-Type: application/json" -H "apikey: $PUB" -H "Authorization: Bearer $PUB" -d '{"action":"getTodayMeditation"}' \
  | PYTHONIOENCODING=utf-8 python -c "import sys,json; d=json.load(sys.stdin); print('ready', d.get('ready'), '· heading', bool(d.get('heading')), '· usingPrev', d.get('usingPrev'))"
```
기대: `"users": 2x`(스물 남짓 = 개발 — 200 을 넘으면 **멈춘다** · 넣기 SQL 도 200 에서 스스로 멈춘다) · `이번 주 구절 번호 = {숫자}`(`없음` 이면 멈추고 친구에게 — 개발 verses 에 이번 주 구절이 없다) · SQL 결과에 `km-dev-sermon` 한 줄(`days` 7) · `ready True · heading True · usingPrev False`. ⚠️ `date` 를 꼭 실어 부른다 — 날짜 없는 `getWeeklyVerse` 는 이모지가 빈 구절에 AI 를 부른다(index.ts `queueVerseEmojiFill`). `relation "public.sermons" does not exist` 가 나오면 개발에 설교 표가 없는 것 — `supabase db query --workdir "$SP/supa-dev" --linked -f "C:/Projects/v2-wt/kakao-memo/supabase/dev-sermons-tables.sql"`(개발 전용 파일 · 머리 ⚠️ 확인) 뒤 위 블록을 다시.

- [ ] **Step 7: 스모크 통과**

```bash
cd C:/Projects/v2-wt/kakao-memo && bash tests/kakao-memo-smoke.sh dev 2>&1 | tail -12
```
기대: `문 kakaoMemoOpen = None (dev)`(개발에 문 값이 없다 — 닫힘) · `kmStart(없는 계정) = closed` · kmFinish 셋은 `no-key`(REST 키 · 클라이언트 시크릿이 아직 없다 — T21 뒤에는 `bad-state` · `denied`) · 내부 넷 `unauthorized` · `uuid 수 = 0` · 끝 줄 `통과 18 · 실패 0`.

- [ ] **Step 8: 매일 회차를 손으로 한 번**(서비스 키는 명령 안에서만 · 찍지 않는다 · 카카오 0통 — 위 「친구께 미리」)

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"   # 다른 세션이면 그 세션의 스크래치 폴더로
cd "$SP" || exit 1   # supabase 는 $SP 에서 부른다(저장소 뿌리 .env 가 CLI 를 죽인다 · 이 도구는 작업 폴더 밖 cd 를 다음 부름에 잇지 않는다)
REF=ktpwthwqzgcqcrmsafdo; BASE="https://$REF.supabase.co/functions/v1/api"
icall() { curl -s -X POST "$BASE" -H "Content-Type: application/json" -H "x-internal-key: $1" -d "$2"; }
probe() { icall "$1" '{"action":"internalKakaoMemoPurge"}' | grep -c '"error":"bad-target"'; }   # 맞는 키면 bad-target(아무것도 안 지운다) · 틀리면 unauthorized
SK=""
if [ -f "$HOME/.church-admin/dev.env" ]; then SK=$(set -a; . "$HOME/.church-admin/dev.env" >/dev/null 2>&1; printf '%s' "${DEV_SERVICE_KEY:-}"); fi
if [ -z "$SK" ] || [ "$(probe "$SK")" != "1" ]; then
  SK=$(supabase projects api-keys --project-ref "$REF" --reveal -o json 2>/dev/null | PYTHONIOENCODING=utf-8 python -c '
import json, sys
d = json.load(sys.stdin)
print(next((k.get("api_key") or "" for k in d if k.get("type") == "secret"), ""))')
fi
if [ -z "$SK" ] || [ "$(probe "$SK")" != "1" ]; then
  echo "서비스 키를 못 찾았거나 api 에 internalKakaoMemoPurge 가 없다 — 중단(키는 찍지 않는다)"
else
  icall "$SK" '{"action":"internalKakaoMemoDaily","run":"a"}' | PYTHONIOENCODING=utf-8 python -c "import sys,json; d=json.load(sys.stdin); print(d.get('ok'), d.get('state'), d.get('total'), d.get('sent')); print(d.get('note'))"
fi
```
기대: `True closed 0 0` · `run:a · state:closed · cleaned:0 · broken:0 · temp:0 · unknown:0 · other:0 · guardian:0 · changed:0 · savefail:0 · remaining:0`(개발에 문 값이 없다). 누가 개발 문을 `"on"`(또는 시험 참여자가 있는 `"test"`)으로 열어 두었으면 `False no-key 0 0`(키가 없어 카카오에 닿지 않는다 — 그래도 맞다) · `"test"` 에 시험 참여자 명단이 비었으면 `True no-testers 0 0`.

- [ ] **Step 9: push_log 한 줄 확인**(ASCII 질의라 명령줄로 된다)

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-dev" --linked "select mode, total, sent, failed, ok, note from push_log where mode = 'kakao-daily' order by sent_at desc limit 1" 2>&1 | tail -12
```
기대: `kakao-daily` · `0` · `0` · `0` · `true` · note 가 Step 8 과 같은 글(user_id · 토큰 없음). 0줄이면 push_log 쓰기가 실패한 것 — api 로그(Supabase 대시보드 · 개발)를 본다.

- [ ] **Step 10: 스모크 파일만 경로 지정 커밋**(`.env` · `$SP` 파일은 커밋하지 않는다 — 저장소 밖이거나 무시 목록)

```bash
cd C:/Projects/v2-wt/kakao-memo
git add -- tests/kakao-memo-smoke.sh
git diff --cached --stat
git commit -m "test(kakao-memo): 카톡 묵상 읽기 스모크 — 앞단 차례 · kmFinish no-key/bad-state/denied · 내부 둘 unauthorized · 응답에 uuid · 토큰 없음(개발 배포 · 손 회차 state:closed 확인)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD
```
기대: 한 파일만. 푸시는 하지 않는다(푸시 = 배포 · 운영 차례는 T24).

## Task 16: 고정 콜백 페이지 `kakao/` — 결과 고정 표 · 돌아가기 단추 · `SITE_DIRS`

**왜:** 카카오 동의가 끝나면 카카오가 `…/kakao/?code=…&state=…` 로 돌려보낸다. 이 페이지는 app.js 를 싣지 않는 작은 정적 페이지라(app.js 의 `promptOpenExternal` 이 code 를 단 주소를 밖으로 튕기고, 소개 화면을 거치게 된다) 따로 만든다. CSP 가 `script-src 'self'` 라 인라인 스크립트 · `on*=` 가 막힌다 — 어두운 모드 한 줄도 `kakao.js` 맨 위에 둔다(cert/ 는 인라인이지만 그 페이지엔 CSP 가 없다). 서버 글자를 그대로 쓰지 않고 결과 코드로 **고정 표**에서 골라 `textContent` 로만 넣는다. 새 폴더라 `SITE_DIRS` 에 없으면 운영에서만 404(카카오가 돌려보낼 곳이 없다).

**Files:**
- Create: `kakao/index.html` · `kakao/kakao.js`
- Create: `tests/kakao-memo-callback.test.cjs`(①~⑥)
- Modify: `tools/site.py:21` — 찾을 글 `"install", "go", ".well-known"]   # install = 앱 설치 안내`(SITE_DIRS 줄 · 하나뿐)
- Modify: `tools/preflight.py` — 찾을 글 `PURE_TESTS += ["tests/kakao-memo-daily.test.cjs"]`(T12 가 넣은 줄 · 하나뿐 — 등록 줄은 sql → pure → bg → api → daily 차례로 이어져 있다) 바로 아래
- Scratch(커밋 안 함): `$SP/km-cb-check.py`(브라우저 확인)

**Interfaces:**
- Consumes: 서버 `kmFinish`(T11 · T15 개발 배포) — `{ ok:true, env, welcome:true|false }` / `{ ok:false, error, env? }`(index.ts `json()` 은 오류도 HTTP 200) · `js/config.js` 의 `window.SUPA = { URL, ANON, env }`(개발이면 「개발 DB」 띠) · 스펙 「결과 · 오류 → 화면 문구」 표(197~) · app.js `PLAY_APP_ID`(10072 · `"kr.onlybible.gocheok"`) · `routeKakaoCard` 의 intent 꼴 · 아이폰 껍데기 `gocheokmemorize://home`(`AppDelegate.swift` — host 가 home 이면 앱만 연다) · 선례 `cert/index.html`
- Produces: 콜백 주소 `/kakao/`(개발 `http://localhost:8765/kakao/` · 운영 `https://gocheok.onlybible.kr/kakao/` — 시크릿 `KAKAO_MEMO_REDIRECT` 와 같은 글자) · 페이지 안 이름 `KMCB_RESULT` · `KMCB_BACK` · `kmcbBack(env, standalone)` · `kmcbShow(code, env)` · `kmcbMain()` · sessionStorage `km-cb-result`(`{code, env}` 한 줄) · `SITE_DIRS` 의 `"kakao"`

- [ ] **Step 1: 실패하는 시험부터 — `tests/kakao-memo-callback.test.cjs` 를 Write 도구로 만든다**(정규식에 역빗금이 든다 — heredoc 금지 · Global Constraints 도구 함정 ②)

```js
// 💬 카톡으로 묵상 받기 — 카카오 동의 뒤 돌아오는 고정 페이지 kakao/(2026-12-24 · docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md)
//
//   node --test tests/kakao-memo-callback.test.cjs
//
// ⚠️ 꾸러미를 쓰지 않는다(node:test·node:assert·node:fs·node:path·node:vm 뿐) — tools/preflight.py 가 배포 앞 그물에 건다.
// ⚠️ 이 파일은 Write 도구로 고친다 — 정규식에 역빗금이 든다(Bash heredoc 은 「역빗금 두 개 + n」을 개행으로 바꾼다).
//
// 무엇을 지키나
//   ① kakao/index.html — referrer · CSP(이름표 글자 그대로) · noindex · 스크립트 둘(config.js → kakao.js · 인라인 없음) · on*= 없음 · 앱 파일 · 웹폰트 없음 · 자리 셋 · SITE_DIRS
//   ② kakao/kakao.js 꼴 — 문법(new vm.Script · preflight [1] 은 이 파일을 안 본다) · innerHTML 류 없음 · replaceState 가 fetch 앞 · 맨 위 이름 다섯 · 로그인 · user_id 없음 · 기기에 쓰는 줄 하나
//   ③ 결과 글 — 설계서 「결과 · 오류 → 화면 문구」 표의 콜백 · kmFinish 줄 = KMCB_RESULT(표 한 줄 = 맞대기 한 줄)
//   ④ 돌아가기 단추 — pushEnv 아홉 값 × standalone · 플레이 앱 intent 가 app.js PLAY_APP_ID · routeKakaoCard 꼴과 같다
//   ⑤ 흐름 — 기다림 → 결과 · 새로 고침(남긴 결과만 · 서버를 안 부름) · 서버 오류 · 망 끊김 · 엉뚱한 답 · SUPA 없음 · 어두운 모드
//   ⑥ copy-truth — 금지 낱말 · 「알림」(「알림 소리」 밖)은 쓰지 않는다
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const read = (...f) => fs.readFileSync(path.join(__dirname, '..', ...f), 'utf8').replace(/\r\n/g, '\n');   // 윈도 체크아웃의 CRLF
const readOr = (...f) => { try { return read(...f); } catch (e) { return ''; } };   // 없으면 빈 글 — 시험마다 따로 빨개지게
const HTML = readOr('kakao', 'index.html');
const KJS = readOr('kakao', 'kakao.js');
const APP = read('app.js');
const SPEC = read('docs', 'superpowers', 'specs', '2026-12-24-kakao-memo-daily-meditation-design.md');
const J = (x) => JSON.parse(JSON.stringify(x));   // 다른 realm(vm) 의 객체를 견줄 때
const codeOnly = (t) => t.split('\n').map((l) => l.replace(/(^|\s)\/\/.*$/, '')).join('\n');
const ENVS = ['ios-app', 'kakao', 'inapp', 'ios-home', 'ios-browser', 'android-app', 'samsung', 'android', 'pc'];   // js/push.js pushEnv 아홉
const BAN = ['카톡 알림', '카카오톡 알림', '알려 드려요', '알려드려요', '내일 새벽 5시부터', '위쪽에 있어요', '카카오 연결까지 지워요'];
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src https://*.supabase.co; base-uri 'none'; form-action 'none'";
const PLAY_APP_ID = (/\nconst PLAY_APP_ID = "([^"]+)";/.exec(APP) || [])[1];

// 설계서 표 「결과 · 오류 → 화면 문구」에서 「어디」 칸에 where 가 든 줄 → { codes, other, msg, raw }
function specRows(where) {
  const a = SPEC.indexOf('### 결과 · 오류 → 화면 문구');
  assert.ok(a >= 0, '설계서에서 「결과 · 오류 → 화면 문구」 표를 못 찾았다 — 이 시험이 낡았다');
  const rows = [];
  for (const line of SPEC.slice(a).split('\n').slice(1)) {
    if (!line.startsWith('|')) { if (rows.length) break; continue; }
    const cells = line.split('|').slice(1, -1).map((s) => s.trim());
    if (cells.length < 3 || /^-+$/.test(cells[0]) || cells[0] === '어디') continue;
    if (!cells[0].split(' · ').includes(where)) continue;
    const codes = [...cells[1].matchAll(/`([^`]+)`/g)].map((m) => m[1]);
    const msg = (/「(.*)」/.exec(cells[2]) || [])[1] || null;   // 바깥 「」(안의 『』 는 그대로)
    rows.push({ codes, other: cells[1].includes('그 밖'), msg, raw: line });
  }
  return rows;
}

// 가짜 DOM 한 칸 — innerHTML · outerHTML · insertAdjacentHTML 을 쓰면 던진다(textContent · setAttribute 만)
function el(id) {
  const e = { id, textContent: '', hidden: false, attrs: {} };
  e.setAttribute = (k, v) => { e.attrs[k] = String(v); };
  e.getAttribute = (k) => (k in e.attrs ? e.attrs[k] : null);
  for (const bad of ['innerHTML', 'outerHTML']) Object.defineProperty(e, bad, { get: () => '', set: () => { throw new Error(bad + ' 를 쓰면 안 된다'); } });
  e.insertAdjacentHTML = () => { throw new Error('insertAdjacentHTML 를 쓰면 안 된다'); };
  return e;
}
// 페이지 하나 — o: search · reply(서버 답) · net('down') · badjson · supa(false = config.js 못 실림) · standalone · session · local
function page(o) {
  o = o || {};
  const els = { 'kmcb-msg': el('kmcb-msg'), 'kmcb-back': el('kmcb-back'), 'kmcb-note': el('kmcb-note') };
  els['kmcb-back'].hidden = true; els['kmcb-note'].hidden = true;   // index.html 의 처음 모습
  const ss = new Map(Object.entries(o.session || {})), ls = new Map(Object.entries(o.local || {}));
  const fetches = [], replaced = [], listeners = {}, classes = [];
  const c = {
    URLSearchParams,
    location: { search: o.search || '', pathname: '/kakao/' },
    sessionStorage: { getItem: (k) => (ss.has(k) ? ss.get(k) : null), setItem: (k, v) => { ss.set(k, String(v)); }, removeItem: (k) => { ss.delete(k); } },
    localStorage: { getItem: (k) => (ls.has(k) ? ls.get(k) : null), setItem: () => { throw new Error('localStorage 에 쓰면 안 된다'); } },
    document: {
      getElementById: (id) => els[id] || null,
      addEventListener: (t, f) => { listeners[t] = f; },
      documentElement: { classList: { add: (k) => { classes.push(k); } } },
    },
    navigator: { standalone: false },
    matchMedia: (q) => ({ matches: !!o.standalone && q === '(display-mode: standalone)' }),
    fetch: (u, opt) => {
      fetches.push({ url: u, opt: { method: opt.method, headers: J(opt.headers), body: JSON.parse(opt.body) } });
      if (o.net === 'down') return Promise.reject(new Error('net'));
      return Promise.resolve({ ok: true, status: 200, json: () => (o.badjson ? Promise.reject(new Error('json')) : Promise.resolve(o.reply)) });
    },
  };
  c.history = { replaceState: (s, t, u) => { replaced.push(u); c.location.search = ''; } };
  c.window = c;
  if (o.supa !== false) c.SUPA = { URL: 'https://dev.supabase.co', ANON: 'anon-key', env: 'dev' };
  vm.createContext(c);
  vm.runInContext(KJS, c);
  return { c, els, ss, fetches, replaced, listeners, classes };
}

test('① kakao/index.html — 머리(referrer · CSP · noindex) · 스크립트 둘(인라인 없음) · on*= 없음 · 앱 파일 · 웹폰트 없음 · 자리 셋 · SITE_DIRS', () => {
  assert.ok(HTML, 'kakao/index.html 이 없다');
  const head = HTML.slice(0, HTML.indexOf('</head>'));
  assert.ok(head.includes('<meta name="referrer" content="no-referrer" />'), 'referrer no-referrer — code · state 가 다른 곳으로 새지 않게');
  assert.ok(head.includes('<meta http-equiv="Content-Security-Policy" content="' + CSP + '" />'), 'CSP 글자가 이름표와 다르다(connect-src 가 없으면 kmFinish fetch 가 막힌다)');
  assert.ok(head.includes('<meta name="robots" content="noindex" />'));
  const live = HTML.replace(/<!--[\s\S]*?-->/g, '');
  const scripts = [...live.matchAll(/<script\b[^>]*>[\s\S]*?<\/script>/g)].map((m) => m[0]);
  assert.deepEqual(scripts, ['<script src="../js/config.js"></script>', '<script src="kakao.js"></script>'], '스크립트는 config.js → kakao.js 둘뿐(인라인은 CSP 가 막는다 · ?v= 없음 — cert 선례)');
  assert.doesNotMatch(live, /\son[a-z]+\s*=/i, 'on*= 속성 — CSP 가 막는다');
  assert.doesNotMatch(live, /app\.js|api\.js|style\.css|fonts\.googleapis|fonts\.gstatic/, '앱 파일 · 웹폰트를 싣지 않는다');
  assert.ok(live.includes('<p id="kmcb-msg" class="msg" role="status" aria-live="polite"></p>'));
  assert.ok(live.includes('<a id="kmcb-back" class="back" href="/" hidden>앱 화면으로</a>'));
  assert.ok(live.includes('<p id="kmcb-note" class="note" hidden></p>'));
  assert.ok(live.includes('[hidden]{display:none !important}'), '[hidden] 이 .back{display:block} 에 덮이지 않게');
  assert.ok(live.includes('html.dark{'), '어두운 모드 짝');
  const dirs = /\nSITE_DIRS = \[([^\]]*)\]/.exec(read('tools', 'site.py'));
  assert.ok(dirs && /"kakao"/.test(dirs[1]), 'tools/site.py SITE_DIRS 에 "kakao" — 빠뜨리면 운영에서만 404(카카오가 돌려보낼 곳이 없다)');
});

test('② kakao/kakao.js 꼴 — 문법 · innerHTML 류 없음 · replaceState 가 fetch 앞 · 맨 위 이름 다섯 · 로그인 · user_id 없음 · 기기에 쓰는 줄 하나', () => {
  assert.ok(KJS, 'kakao/kakao.js 가 없다');
  assert.doesNotThrow(() => new vm.Script(KJS, { filename: 'kakao/kakao.js' }), '문법 — preflight [1](node --check)은 이 파일을 보지 않는다');
  const code = codeOnly(KJS);
  assert.doesNotMatch(code, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(|new Function/, '글은 textContent 로만');
  const iR = code.indexOf('history.replaceState(null, "", location.pathname)'), iF = code.indexOf('fetch(');
  assert.ok(iR > 0 && iF > iR, 'code · state 를 주소에서 먼저 지우고(replaceState) 그다음 서버에');
  const tops = [...code.matchAll(/^(?:var|let|const|function|async function)\s+([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]).sort();
  assert.deepEqual(tops, ['KMCB_BACK', 'KMCB_RESULT', 'kmcbBack', 'kmcbMain', 'kmcbShow'], '맨 위 이름은 이름표의 다섯');
  assert.doesNotMatch(code, /user_id|loadUser|supaCall/, '이 페이지는 로그인을 모른다(state 가 사람을 안다)');
  assert.equal((code.match(/sessionStorage\.setItem\(/g) || []).length, 1, '기기에 쓰는 줄은 하나(km-cb-result)');
  assert.ok(code.includes('sessionStorage.setItem("km-cb-result", JSON.stringify({ code: r, env: env }));'), '남기는 것은 결과 코드 · env 뿐');
  assert.doesNotMatch(code, /localStorage\.setItem|document\.cookie/);
  assert.ok(code.includes('fetch(S.URL + "/functions/v1/api", {'), 'js/config.js 가 고른 api(개발 · 운영)');
  assert.ok(code.includes('action: "kmFinish", code: code, state: state, error: error'));
  assert.match(code, /^\(function \(\) \{ try \{ if \(localStorage\.getItem\("theme"\) === "dark"\) document\.documentElement\.classList\.add\("dark"\); \} catch \(e\) \{\} \}\)\(\);$/m, '어두운 모드 한 줄(cert 선례 · 인라인은 CSP 가 막아 여기로)');
  assert.ok(code.includes('document.addEventListener("DOMContentLoaded", kmcbMain);'));
});

test('③ 결과 글 — 설계서 「결과 · 오류 → 화면 문구」 표의 콜백 · kmFinish 줄 = KMCB_RESULT', () => {
  const R = J(page().c.KMCB_RESULT);
  const pick = (k) => (Object.prototype.hasOwnProperty.call(R, k) ? R[k] : R.retry);
  const rows = specRows('콜백').concat(specRows('kmFinish'));
  assert.ok(rows.length >= 11, '설계서 표를 못 읽었다(' + rows.length + '줄) — 이 시험이 낡았다');
  let n = 0;
  for (const r of rows) {
    assert.ok(r.msg, '「」 글이 없는 줄: ' + r.raw);
    for (const code of r.codes) {
      const key = code === 'welcome:true' ? 'welcome' : code === 'welcome:false' ? 'ok' : code;
      assert.equal(pick(key), r.msg, code + ' 의 글이 설계서와 다르다');
      n++;
    }
    if (r.other) assert.equal(R.retry, r.msg, '「그 밖」 = retry');
  }
  assert.ok(n >= 14, '맞댄 코드가 ' + n + '개뿐');
  assert.equal(R.wait, '카카오 연결을 마무리하고 있어요…');
  for (const [k, v] of Object.entries(R)) assert.equal(typeof v, 'string', k);
});

test('④ 돌아가기 단추 — pushEnv 아홉 값 × standalone · 아이폰 앱 · 플레이 앱 intent(PLAY_APP_ID) · 그 밖은 「앱 화면으로」 /', () => {
  const E = page();
  const B = J(E.c.KMCB_BACK);
  assert.ok(PLAY_APP_ID, 'app.js 에서 PLAY_APP_ID 를 못 찾았다');
  const known = Object.values(B).map((v) => JSON.stringify(v));
  const intent = 'intent://gocheok.onlybible.kr/#Intent;scheme=https;package=' + PLAY_APP_ID + ';S.browser_fallback_url=' + encodeURIComponent('https://gocheok.onlybible.kr/') + ';end';
  for (const env of ENVS.concat(['', 'weird', '<b>x</b>'])) for (const sa of [true, false]) {
    const got = J(E.c.kmcbBack(env, sa));
    assert.ok(known.includes(JSON.stringify(got)), env + ' — 고정 표 밖의 값');
    if (env === 'ios-app') assert.deepEqual(got, { label: '앱으로 돌아가기', href: 'gocheokmemorize://home', note: '이 사파리 창은 닫으셔도 돼요' });
    else if (env === 'android-app' && sa) assert.deepEqual(got, { label: '앱 화면으로', href: '/', note: '' });
    else if (env === 'android-app') assert.deepEqual(got, { label: '앱으로 돌아가기', href: intent, note: '' }, '크롬 탭에 떨어짐 — 플레이 앱 intent');
    else assert.deepEqual(got, { label: '앱 화면으로', href: '/', note: '' });
  }
  assert.ok(APP.includes('"intent://" + u.host + "/#Intent;scheme=https;package=" + PLAY_APP_ID +'), 'app.js routeKakaoCard 의 intent 꼴이 바뀌었다 — KMCB_BACK["android-tab"] 도 함께 본다');
});

test('⑤ 흐름 — 기다림 → 결과 · 새로 고침 · 서버 오류 · 망 끊김 · 엉뚱한 답 · SUPA 없음 · 어두운 모드', async () => {
  const R = J(page().c.KMCB_RESULT);
  // 처음 연결(welcome:true) · 설치 앱(standalone) — 주소부터 지우고 · 머리는 supaCall 꼴 · 남기는 것은 {code, env}
  let E = page({ search: '?code=C1&state=S1', reply: { ok: true, env: 'android-app', welcome: true }, standalone: true });
  assert.equal(E.listeners.DOMContentLoaded, E.c.kmcbMain, 'DOMContentLoaded 에 kmcbMain');
  const p = E.c.kmcbMain();
  assert.equal(E.els['kmcb-msg'].textContent, R.wait, '받는 동안 기다림 글');
  assert.equal(E.els['kmcb-back'].hidden, true, '기다리는 동안 단추는 숨김');
  await p;
  assert.deepEqual(E.replaced, ['/kakao/']);
  assert.equal(E.fetches.length, 1);
  assert.equal(E.fetches[0].url, 'https://dev.supabase.co/functions/v1/api');
  assert.deepEqual(E.fetches[0].opt, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer anon-key', apikey: 'anon-key' },
    body: { action: 'kmFinish', code: 'C1', state: 'S1', error: '' } });
  assert.equal(E.els['kmcb-msg'].textContent, R.welcome);
  assert.equal(E.els['kmcb-msg'].hidden, false);
  assert.deepEqual([E.els['kmcb-back'].hidden, E.els['kmcb-back'].attrs.href, E.els['kmcb-back'].textContent], [false, '/', '앱 화면으로']);
  assert.equal(E.els['kmcb-note'].hidden, true);
  assert.deepEqual(JSON.parse(E.ss.get('km-cb-result')), { code: 'welcome', env: 'android-app' });
  // 다시 연결(welcome:false) · 아이폰 앱 — 사파리 창 안내
  E = page({ search: '?code=C2&state=S2', reply: { ok: true, env: 'ios-app', welcome: false } });
  await E.c.kmcbMain();
  assert.equal(E.els['kmcb-msg'].textContent, R.ok);
  assert.equal(E.els['kmcb-back'].attrs.href, 'gocheokmemorize://home');
  assert.deepEqual([E.els['kmcb-note'].hidden, E.els['kmcb-note'].textContent], [false, '이 사파리 창은 닫으셔도 돼요']);
  // 카카오에서 거절(error=access_denied) — 서버가 denied · env 를 돌려준다
  E = page({ search: '?error=access_denied&state=S3', reply: { ok: false, error: 'denied', env: 'kakao' } });
  await E.c.kmcbMain();
  assert.deepEqual([E.fetches[0].opt.body.code, E.fetches[0].opt.body.error], ['', 'access_denied']);
  assert.equal(E.els['kmcb-msg'].textContent, R.denied);
  assert.equal(E.els['kmcb-back'].attrs.href, '/');
  // 오류에도 env 로 돌아가기 단추를 고른다(스펙과 다른 점 14) — 거절 · 플레이 앱에서 시작했는데 크롬 탭에 떨어짐 → intent
  E = page({ search: '?error=access_denied&state=S4', reply: { ok: false, error: 'denied', env: 'android-app' } });
  await E.c.kmcbMain();
  assert.equal(E.els['kmcb-msg'].textContent, R.denied);
  assert.equal(E.els['kmcb-back'].attrs.href.indexOf('intent://'), 0, 'denied 의 env(android-app) 로 플레이 앱 intent 단추');
  // 15분이 지난 state — kmOpenState 가 지났어도 env 를 실어 서버가 expired · env 를 돌려준다 → 아이폰 앱이면 앱으로 돌아가기 · 사파리 창 안내
  E = page({ search: '?code=C5&state=S5', reply: { ok: false, error: 'expired', env: 'ios-app' } });
  await E.c.kmcbMain();
  assert.equal(E.els['kmcb-msg'].textContent, R.expired);
  assert.deepEqual([E.els['kmcb-back'].attrs.href, E.els['kmcb-note'].hidden], ['gocheokmemorize://home', false]);
  assert.deepEqual(JSON.parse(E.ss.get('km-cb-result')), { code: 'expired', env: 'ios-app' });
  // 표 밖 · 성공 이름을 오류로 · 서버가 지어낸 글 — 모두 retry(서버 글자를 그대로 쓰지 않는다)
  for (const reply of [{ ok: false, error: 'db' }, { ok: false, error: 'exchange' }, { ok: false, error: 'welcome' }, { ok: false, error: 'ok' },
    { ok: false, error: 'wait' }, { ok: false, error: 'retry' }, { ok: false, error: '<img src=x onerror=alert(1)>' }, { ok: false, error: 'toString' },
    { ok: false, error: '__proto__' }, { ok: false }, null, 'text', 7]) {
    E = page({ search: '?code=X&state=Y', reply });
    await E.c.kmcbMain();
    assert.equal(E.els['kmcb-msg'].textContent, R.retry, JSON.stringify(reply));
    assert.equal(JSON.parse(E.ss.get('km-cb-result')).code, 'retry');
  }
  E = page({ search: '?code=X&state=Y', reply: { ok: true, welcome: 'yes', env: 5 } });
  await E.c.kmcbMain();
  assert.equal(E.els['kmcb-msg'].textContent, R.ok, '「방금 보냈어요」는 welcome === true 일 때만');
  assert.deepEqual(JSON.parse(E.ss.get('km-cb-result')), { code: 'ok', env: '' }, 'env 는 글자일 때만');
  // 망 끊김 · json 아님 · config.js 못 실림 — retry · 단추는 늘 보인다
  for (const o of [{ net: 'down' }, { badjson: true }, { supa: false }]) {
    E = page(Object.assign({ search: '?code=X&state=Y' }, o));
    await E.c.kmcbMain();
    assert.equal(E.els['kmcb-msg'].textContent, R.retry, JSON.stringify(o));
    assert.equal(E.els['kmcb-back'].hidden, false, JSON.stringify(o));
  }
  // 새로 고침(code 없음) — 남긴 결과 · 서버를 안 부른다 · 남긴 것이 없거나 깨졌으면 글 없이 단추만 · wait 는 다시 안 보인다
  E = page({ search: '', session: { 'km-cb-result': JSON.stringify({ code: 'expired', env: 'ios-app' }) } });
  await E.c.kmcbMain();
  assert.equal(E.fetches.length, 0);
  assert.deepEqual(E.replaced, [], '지울 것이 없으면 replaceState 도 안 부른다');
  assert.equal(E.els['kmcb-msg'].textContent, R.expired);
  assert.equal(E.els['kmcb-back'].attrs.href, 'gocheokmemorize://home');
  for (const kept of [null, 'not json', JSON.stringify({ code: 'wait', env: 'pc' }), JSON.stringify({ code: 7 }), 'null']) {
    E = page({ search: '', session: kept == null ? {} : { 'km-cb-result': kept } });
    await E.c.kmcbMain();
    assert.equal(E.fetches.length, 0, String(kept));
    assert.equal(E.els['kmcb-msg'].hidden, true, '글 없음: ' + kept);
    assert.deepEqual([E.els['kmcb-back'].hidden, E.els['kmcb-back'].attrs.href], [false, '/'], String(kept));
  }
  // 어두운 모드 — 앱 설정 「어둡게」(theme=dark)일 때만
  assert.deepEqual(page({ local: { theme: 'dark' } }).classes, ['dark']);
  assert.deepEqual(page({ local: { theme: 'light' } }).classes, []);
  assert.deepEqual(page().classes, []);
});

test('⑥ copy-truth — 금지 낱말 · 이 기능을 「알림」이라 부르지 않는다(「알림 소리」 밖)', () => {
  const E = page();
  const R = J(E.c.KMCB_RESULT), B = J(E.c.KMCB_BACK);
  const html = HTML.replace(/<!--[\s\S]*?-->/g, '').replace(/<style>[\s\S]*?<\/style>/, '');
  const visible = Object.values(R).concat(Object.values(B).flatMap((b) => [b.label, b.note])).join('\n') + '\n' + html;
  for (const w of BAN) assert.ok(!visible.includes(w), '금지 낱말: ' + w);
  assert.doesNotMatch(visible, /알림(?! 소리)/, '이 기능을 「알림」이라 부르지 않는다');
  assert.doesNotMatch(codeOnly(KJS), /알림(?! 소리)/);
  assert.ok(!visible.includes('매일'), '「매일」을 쓰면 「묵상이 준비된 날」을 붙여야 한다 — 콜백 글에는 쓰지 않는다');
});
```

- [ ] **Step 2: 실패 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo
node --test tests/kakao-memo-callback.test.cjs 2>&1 | grep -E "^# (pass|fail)"
```
기대: `# pass 0` · `# fail 6`(①② `AssertionError` 「kakao/index.html 이 없다」 · 「kakao/kakao.js 가 없다」 · ③~⑥ 은 빈 글을 vm 에 돌려 `KMCB_RESULT` 가 `undefined` 라 `J(undefined)` 에서 `SyntaxError`).

- [ ] **Step 3: `kakao/index.html` 을 Write 도구로 만든다**

```html
<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="referrer" content="no-referrer" />
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src https://*.supabase.co; base-uri 'none'; form-action 'none'" />
<meta name="robots" content="noindex" />
<meta name="color-scheme" content="light" />
<title>카톡으로 묵상 받기 · 고척교회</title>
<link rel="icon" href="../favicon.png" />
<!--
  💬 카톡으로 묵상 받기 — 카카오 동의 뒤 돌아오는 고정 페이지(2026-12-24 · 설계 docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md)
  ■ 카카오 콘솔의 리다이렉트 주소가 이 페이지다(운영 https://gocheok.onlybible.kr/kakao/ · 개발 http://localhost:8765/kakao/ — 끝 슬래시까지 같아야 한다).
  ■ app.js · api.js · 웹폰트를 싣지 않는다 — app.js 의 promptOpenExternal 이 code 를 단 주소를 밖으로 튕기고, 13,000줄 앱과 소개 화면을 거치게 된다.
  ■ 스크립트는 kakao.js 하나(CSP script-src 'self' — 인라인 스크립트 · on*= 속성은 막힌다 · 어두운 모드 한 줄도 그 파일 맨 위).
  ■ 글은 textContent 로만 · 단추 글과 주소는 kakao.js 의 고정 표에서만 고른다(서버 글자를 그대로 쓰지 않는다).
  ⚠️ tools/bump.py 는 루트 index.html 만 손본다 — 아래 스크립트에 ?v= 를 붙이지 않는다(cert/ 선례).
  ⚠️ 새 폴더라 tools/site.py SITE_DIRS 에 "kakao" 가 있어야 운영에 나간다(빠지면 운영에서만 404).
-->
<script src="../js/config.js"></script>
<script src="kakao.js"></script>
<style>
:root{ --title:#1a3a6b; --cream:#fdf8f0; --gray:#6b7280; --ink:#1f2937; --btn:#1a3a6b; --btn-ink:#ffffff; }
html.dark{ color-scheme:dark; --title:#cdd9f2; --cream:#0f1218; --gray:#9aa6b8; --ink:#e6e9ef; --btn:#cdd9f2; --btn-ink:#0f1218; }
[hidden]{display:none !important}
*{box-sizing:border-box}
body{margin:0;background:var(--cream);color:var(--ink);
  font-family:'Pretendard','Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif;-webkit-text-size-adjust:100%}
.wrap{max-width:520px;margin:0 auto;padding:56px 20px 56px;text-align:center}
h1{font-size:1.3rem;font-weight:800;color:var(--title);margin:0 0 24px;word-break:keep-all}
.msg{margin:0 0 28px;font-size:1.35rem;font-weight:700;line-height:1.6;word-break:keep-all;overflow-wrap:anywhere}
.back{display:block;min-height:56px;padding:16px 18px;border-radius:14px;background:var(--btn);color:var(--btn-ink);
  font-size:1.15rem;font-weight:800;text-decoration:none}
.note{margin:14px 2px 0;font-size:.98rem;color:var(--gray);line-height:1.6;word-break:keep-all}
</style>
</head>
<body>
<main class="wrap">
  <h1>💬 카톡으로 묵상 받기</h1>
  <p id="kmcb-msg" class="msg" role="status" aria-live="polite"></p>
  <a id="kmcb-back" class="back" href="/" hidden>앱 화면으로</a>
  <p id="kmcb-note" class="note" hidden></p>
  <noscript><p class="msg">이 화면은 자바스크립트가 켜져 있어야 해요. 앱에서 다시 눌러 주세요.</p></noscript>
</main>
</body>
</html>
```

- [ ] **Step 4: `kakao/kakao.js` 를 Write 도구로 만든다**(역슬래시 없음 · 맨 위 이름 다섯 + 어두운 모드 한 줄)

```js
// 💬 카톡으로 묵상 받기 — 카카오 동의 뒤 돌아오는 고정 페이지(kakao/index.html)의 스크립트(2026-12-24 · 설계 docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md)
//
// ■ app.js · api.js · 웹폰트를 싣지 않는다. 서버 주소 · 공개 키는 ../js/config.js 의 window.SUPA(개발 · 운영을 주소로 고른다).
// ■ 주소의 code · state · error 를 읽자마자 history.replaceState 로 지운다(새로 고침 · 공유 · 기록에 남지 않게) → 서버 kmFinish 한 번.
// ■ 서버가 돌려준 글자를 그대로 쓰지 않는다 — 결과 코드로 고정 표(KMCB_RESULT · KMCB_BACK)에서 고르고 textContent · setAttribute 로만 넣는다.
// ■ 기기에 남기는 것은 sessionStorage km-cb-result 한 줄({code, env})뿐 — user_id · 토큰 · code · state 는 남기지 않는다.
//   code 없이 다시 열리면(새로 고침 · 뒤로) 남긴 결과(없으면 글 없이)와 돌아가기 단추만 — 서버를 다시 부르지 않는다(code 는 한 번만 쓸 수 있다).
// ⚠️ CSP 가 script-src 'self' 라 인라인 스크립트가 막힌다 — 어두운 모드 한 줄도 여기 맨 위에(cert/ 는 인라인이지만 그 페이지엔 CSP 가 없다).
// ⚠️ preflight [1](node --check)은 이 파일을 보지 않는다 — tests/kakao-memo-callback.test.cjs 가 new vm.Script 로 본다.
// ⚠️ 이 기능을 「알림」이라 부르지 않는다(copy-truth — 시험 ⑥).
(function () { try { if (localStorage.getItem("theme") === "dark") document.documentElement.classList.add("dark"); } catch (e) {} })();

// 결과 코드 → 큰 글씨 한 줄(설계서 「결과 · 오류 → 화면 문구」 콜백 · kmFinish 줄 그대로 — 시험 ③ 이 표와 맞댄다).
//   closed · no-user · exchange · db · 그 밖의 코드는 표에 따로 두지 않는다 — kmcbShow 가 retry 로 바꾼다.
var KMCB_RESULT = {
  wait: "카카오 연결을 마무리하고 있어요…",
  welcome: "✅ 연결됐어요. 방금 카톡 『나와의 채팅』에 확인 메시지를 보냈어요",
  ok: "✅ 연결됐어요. 묵상이 준비된 날 새벽 5시 무렵 『나와의 채팅』으로 와요",
  denied: "카카오에서 동의하지 않으셨어요. 원하시면 앱에서 다시 눌러 주세요",
  expired: "시간이 지났어요. 앱에서 다시 눌러 주세요",
  "bad-state": "시간이 지났어요. 앱에서 다시 눌러 주세요",
  "no-consent": "『카카오톡 메시지 전송』에 동의해 주셔야 보내 드릴 수 있어요",
  "linked-elsewhere": "이 카카오 계정은 이미 다른 이름으로 받고 있어요. 그 이름에서 끄신 뒤 다시 해 주세요",
  "not-talk-user": "카카오톡을 쓰는 카카오 계정으로 해 주세요",
  "send-denied": "카카오가 보내기를 막았어요. 교회에 알려 주세요",
  guardian: "어린이·청소년 부서는 이 기능을 쓰지 않아요",
  "no-key": "준비 중이에요. 잠시 뒤 다시 해 주세요",
  retry: "잠시 뒤 다시 해 주세요"
};
// 시작한 곳(state.env) → 돌아가기 단추(설계서 ③ 표) — 주소는 이 표에서만 고른다.
//   android-tab = 플레이 앱 · 설치 앱에서 시작했는데 크롬 탭에 떨어짐 → app.js routeKakaoCard 꼴의 intent(앱이 없으면 첫 화면 / 로)
var KMCB_BACK = {
  "ios-app": { label: "앱으로 돌아가기", href: "gocheokmemorize://home", note: "이 사파리 창은 닫으셔도 돼요" },
  "android-app": { label: "앱 화면으로", href: "/", note: "" },
  "android-tab": { label: "앱으로 돌아가기", href: "intent://gocheok.onlybible.kr/#Intent;scheme=https;package=kr.onlybible.gocheok;S.browser_fallback_url=https%3A%2F%2Fgocheok.onlybible.kr%2F;end", note: "" },
  web: { label: "앱 화면으로", href: "/", note: "" }
};
function kmcbBack(env, standalone) {
  if (env === "ios-app") return KMCB_BACK["ios-app"];
  if (env === "android-app") return standalone ? KMCB_BACK["android-app"] : KMCB_BACK["android-tab"];
  return KMCB_BACK.web;   // kakao · inapp(카톡 안이면 / 에서 promptOpenExternal 이 다시 넘긴다) · ios-home · ios-browser · samsung · android · pc · 모름
}
// code = KMCB_RESULT 의 열쇠(빈 글이면 글을 숨기고 단추만) · 표 밖이면 retry · wait 이면 단추를 숨긴다
function kmcbShow(code, env) {
  var msg = document.getElementById("kmcb-msg"), back = document.getElementById("kmcb-back"), note = document.getElementById("kmcb-note");
  var k = String(code || "");
  if (k && !Object.prototype.hasOwnProperty.call(KMCB_RESULT, k)) k = "retry";
  if (msg) { msg.textContent = k ? KMCB_RESULT[k] : ""; msg.hidden = !k; }
  var standalone = false;
  try { standalone = !!(window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true; } catch (e) {}
  var b = kmcbBack(String(env || ""), standalone);
  if (back) { back.textContent = b.label; back.setAttribute("href", b.href); back.hidden = k === "wait"; }
  if (note) { note.textContent = b.note; note.hidden = k === "wait" || !b.note; }
}
function kmcbMain() {
  var q = null;
  try { q = new URLSearchParams(location.search || ""); } catch (e) {}
  var code = (q && q.get("code")) || "", state = (q && q.get("state")) || "", error = (q && q.get("error")) || "";
  if (location.search) { try { history.replaceState(null, "", location.pathname); } catch (e) {} }
  if (!code && !error) {
    var kept = null;
    try { kept = JSON.parse(sessionStorage.getItem("km-cb-result") || "null"); } catch (e) {}
    var kc = kept && typeof kept.code === "string" && kept.code !== "wait" ? kept.code : "";
    kmcbShow(kc, kept && typeof kept.env === "string" ? kept.env : "");
    return Promise.resolve();
  }
  kmcbShow("wait", "");
  var S = window.SUPA;
  if (!S || !S.URL || !S.ANON) { kmcbShow("retry", ""); return Promise.resolve(); }
  return fetch(S.URL + "/functions/v1/api", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": "Bearer " + S.ANON, "apikey": S.ANON },
    body: JSON.stringify({ action: "kmFinish", code: code, state: state, error: error })
  }).then(function (res) { return res.json(); }).then(function (d) {
    var r = "retry";
    if (d && d.ok === true) r = d.welcome === true ? "welcome" : "ok";
    else if (d && typeof d.error === "string" && Object.prototype.hasOwnProperty.call(KMCB_RESULT, d.error) &&
      ["welcome", "ok", "wait"].indexOf(d.error) < 0) r = d.error;
    var env = d && typeof d.env === "string" ? d.env : "";
    try { sessionStorage.setItem("km-cb-result", JSON.stringify({ code: r, env: env })); } catch (e) {}
    kmcbShow(r, env);
  }).catch(function () { kmcbShow("retry", ""); });
}
document.addEventListener("DOMContentLoaded", kmcbMain);
```

- [ ] **Step 5: `tools/site.py` — `SITE_DIRS` 에 `"kakao"`**(Edit) — 찾을 글(하나뿐):

```python
"install", "go", ".well-known"]   # install = 앱 설치 안내
```
바꿀 글:
```python
"install", "go", ".well-known", "kakao"]   # kakao = 💬 카톡 묵상 콜백(2026-12-24 · 카카오 리다이렉트 주소 — 빠지면 운영에서만 404) · install = 앱 설치 안내
```

- [ ] **Step 6: 통과 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo
node --test tests/kakao-memo-callback.test.cjs 2>&1 | grep -E "^# (pass|fail)"
```
기대: `# pass 6` · `# fail 0`.

- [ ] **Step 7: `tools/preflight.py` 에 등록**(Edit) — 찾을 글 `PURE_TESTS += ["tests/kakao-memo-daily.test.cjs"]`(T12 · 하나뿐 · 카톡 묵상 등록 줄의 맨 끝) → 바꿀 글: 그 줄 + 아래 두 줄

```python
PURE_TESTS += ["tests/kakao-memo-daily.test.cjs"]
# 💬 카톡 묵상(2026-12-24) — 콜백 페이지 kakao/: CSP · referrer · 스크립트 둘 · textContent 만 · replaceState 가 fetch 앞 · 결과 글 = 설계서 표 · 돌아가기 단추(PLAY_APP_ID) · 새로 고침 · kakao.js 문법(preflight [1] 은 이 파일을 안 본다)
PURE_TESTS += ["tests/kakao-memo-callback.test.cjs"]
```

- [ ] **Step 8: 브라우저로 한 번 — 개발 api 에 가짜 code · state(카카오는 부르지 않는다 · DB 에 쓰지 않는다)**

먼저 포트 8765 를 다른 세션이 쓰는지 본다(쓰고 있으면 멈추고 친구께 — 카카오 개발 리다이렉트가 이 포트다):
```bash
netstat -ano | grep -E ":8765 .*LISTENING" || echo "8765 비어 있음"
```
`$SP/km-cb-check.py` 를 **Write 도구로** 만든다(커밋 안 함):

```python
# 💬 카톡 묵상 콜백 페이지 브라우저 확인(커밋 안 함 · T16) — python km-cb-check.py <작업 폴더> <사진 폴더>
#   127.0.0.1:8765 에 http.server 를 이 스크립트가 띄우고 끝나면 이 스크립트가 끈다(남의 서버를 끄지 않는다) · 주소는 localhost(카카오 개발 리다이렉트와 같은 글자).
#   개발 api kmFinish 를 가짜 code · state 로 한 번 부른다 → 지금(T21 전 · 개발에 카카오 REST 키 · 클라이언트 시크릿이 없다)은 no-key,
#   T21 뒤에는 bad-state(state 가 안 풀린다) — 어느 쪽이든 카카오는 부르지 않고 DB 에 쓰지 않는다(kmFinish 는 no-key 를 맨 앞에서 본다 · T11).
import os, subprocess, sys, time
from playwright.sync_api import sync_playwright

ROOT, OUT = sys.argv[1], sys.argv[2]
PORT = 8765
os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"], cwd=ROOT,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
print("server pid", srv.pid)
time.sleep(1.2)
TXT = ("() => { const m = document.getElementById('kmcb-msg'), b = document.getElementById('kmcb-back');"
       " return [m.hidden, m.textContent, b.hidden, b.getAttribute('href'), b.textContent]; }")
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True)
        for tag, dark in (("light", False), ("dark", True)):
            ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR")
            if dark:
                ctx.add_init_script("try{localStorage.setItem('theme','dark')}catch(e){}")
            page = ctx.new_page()
            posts, errs = [], []
            page.on("request", lambda r: posts.append(r.url) if "/functions/v1/api" in r.url and r.method == "POST" else None)
            page.on("console", lambda m: errs.append(m.text[:160]) if m.type == "error" else None)
            page.on("pageerror", lambda e: errs.append(str(e)[:160]))
            page.goto("http://localhost:%d/kakao/?code=FAKECODE&state=FAKESTATE" % PORT, wait_until="networkidle")
            page.wait_for_timeout(800)
            print(tag, "url", page.url)
            print(tag, "first", page.evaluate(TXT))
            print(tag, "dark", page.evaluate("document.documentElement.classList.contains('dark')"),
                  "dev-mark", page.locator("#dev-env-mark").count())
            page.screenshot(path=os.path.join(OUT, "cb-%s.png" % tag))
            page.reload(wait_until="networkidle")
            page.wait_for_timeout(500)
            print(tag, "reload", page.evaluate(TXT))
            page.evaluate("sessionStorage.clear()")
            page.reload(wait_until="networkidle")
            page.wait_for_timeout(500)
            print(tag, "cleared", page.evaluate(TXT))
            page.screenshot(path=os.path.join(OUT, "cb-%s-cleared.png" % tag))
            print(tag, "api posts", len(posts), "errors", errs)
            ctx.close()
        browser.close()
finally:
    srv.terminate()
    print("server stopped")
```

```bash
SP=C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad
python "$SP/km-cb-check.py" C:/Projects/v2-wt/kakao-memo "$SP/km-cb-shots" 2>&1 | tail -16
```
기대(두 번 — light · dark):
- `url http://localhost:8765/kakao/` — 조회 문자열이 지워졌다
- `first [False, '준비 중이에요. 잠시 뒤 다시 해 주세요', False, '/', '앱 화면으로']`(지금은 개발에 카카오 REST 키 · 클라이언트 시크릿이 없어 kmFinish 가 맨 앞에서 `no-key` — T15 스모크의 kmFinish 셋과 같다 · env 없음 → 「앱 화면으로」 /). T21 뒤에 다시 돌리면 `'시간이 지났어요. 앱에서 다시 눌러 주세요'`(bad-state). 「잠시 뒤 다시 해 주세요」(retry)면 개발 api 에 kmFinish 가 아직 없거나(T15 개발 배포를 먼저) fetch 가 막힌 것(CSP `connect-src`) — 멈추고 `errors` 를 본다
- `dark False dev-mark 1`(light) · `dark True dev-mark 1`(dark)
- `reload` = `first` 와 같다 · `cleared [True, '', False, '/', '앱 화면으로']`
- `api posts 1 errors []`(새로 고침 두 번에도 서버는 한 번 — code 는 한 번만 쓴다) · 마지막 줄 `server stopped`

사진 `$SP/km-cb-shots/cb-light.png` · `cb-dark.png` · `cb-*-cleared.png` 를 Read 로 본다 — 큰 글씨 한 줄 + 남색(어두우면 밝은) 단추 · 「개발 DB」 띠 · 글이 넘치지 않음.

- [ ] **Step 9: preflight 의 [4] — 새 화면이 부르는 파일이 사이트 목록 안에 있나**

```bash
cd C:/Projects/v2-wt/kakao-memo
python tools/preflight.py 2>&1 | grep -E "사이트 목록|실패|모두 통과"
```
기대: `  통과  화면 N개의 src·href 가 모두 사이트 목록(M개) 안`(N 은 전보다 1 많다 — kakao/index.html) · 마지막 `모두 통과 — 배포해도 된다.` · `실패` 줄 없음.

- [ ] **Step 10: 경로를 하나씩 올리고 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo
git add -- kakao/index.html
git add -- kakao/kakao.js
git add -- tests/kakao-memo-callback.test.cjs
git add -- tools/site.py
git add -- tools/preflight.py
git diff --cached --stat
git diff --cached -- tools/site.py tools/preflight.py
```
기대: 다섯 파일만 · site.py 는 한 줄 바뀜 · preflight 는 두 줄 더함.

- [ ] **Step 11: 커밋**(Step 5 · 7 의 Edit 결과를 본 **다음 응답**에서 — 도구 함정 ③)

```bash
cd C:/Projects/v2-wt/kakao-memo
git commit -m "feat(kakao-memo): 카톡 묵상 콜백 페이지 kakao/ — 결과 고정 표 · 돌아가기 단추

카카오 동의 뒤 돌아오는 정적 페이지(app.js 를 싣지 않음 · CSP script-src 'self' · referrer no-referrer).
code · state 를 곧바로 주소에서 지우고 kmFinish 한 번 · 글은 고정 표에서 textContent 로만 · 새로 고침은 남긴 결과만.
SITE_DIRS 에 kakao(빠지면 운영에서만 404) · 시험 kakao-memo-callback(설계서 표와 맞대기).

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD
```

---


## Task 17: app.js — 문 · 상태 캐시 · `?w=kmed` · 열람 기록 · 공용 기기 지우기 · 다시 보일 때 · `LAZY_JS` + `js/api.js` 메서드 셋

**왜:** 첫 화면 띠 · 묵상 창 단추 · 설정 칸(T19)이 모두 같은 두 판정을 본다 — 문(`kmVisible`)과 사람별 연결 상태(`kmState`). 첫 화면은 동기로 그리므로 둘 다 기기 캐시로 두고, 서버에는 칸이 보일 때만 묻는다(문이 닫혀 있고 연결한 적 없으면 **아무것도 묻지 않는다** — 코드만 먼저 main 에 들어가도 아무 일 없게). 상태를 모르면 단추를 안 보인다(잘못된 「꺼짐」 안내를 하지 않게). 아이폰 앱은 카카오 동의가 사파리에서 끝나 앱이 모르므로 다시 보일 때 새로 묻는다. 카드(「묵상 펴 보기」 단추 · 카드 누름)의 `?w=kmed` 는 위젯 묵상과 같은 몸이고(확인 메시지 단추는 「앱 열기」 `/` 라 여기로 안 온다) 기록 이름만 `meditation-kakao` 로 가른다(서버 `FEATURES` 는 T13 이 더했다).

**Files:**
- Modify: `app.js`
  - `LAZY_JS` 끝(205-206) — 찾을 글 `};` + 줄바꿈 + `var _lazyJsP = {};`
  - `ptVisible` 끝(793-796) 바로 아래 — 문 · 상태 덩어리(KM_KEY · KM_STATE_KEY · KM_NUDGE_KEY · kmCached · refreshKakaoMemoOpen · kmVisible · kmState · kmSlotShown · kmSetState · refreshKmState · kmOpen)
  - `routeAfterLoad` refresh 줄 끝(406-407) — 찾을 글 `  refreshMinistryPeriod();` + `  refreshEventOpen();`
  - `getWidgetTarget`(532) — 찾을 글 `    if (w === "meditation" || w === "prayer" || w === "psalm") {`
  - `routeAfterLoad` 위젯 갈래(447) — 찾을 글 `    if (widgetTo === "meditation") {`
  - `maybeShowWeeklyMeditation` 열람 기록(10473-10474) — 찾을 글 `logFeature(source === "widget" ? "meditation-widget"` 두 줄
  - `clearPersonalData`(2349) — 찾을 글 `      if (k && (k.indexOf("event-stamp::") === 0 || k.indexOf("guardian-") === 0 || k.indexOf("board-rules::") === 0 ||`(첫 줄만 — 둘째 줄은 `tests/offering-consent-front.test.cjs` 가 글자로 본다)
  - `enterAfterLogin`(2103) — 찾을 글 `  if (typeof syncPushOwner === "function") syncPushOwner();`
  - 파일 끝 `visibilitychange`(13745) — 찾을 글 `document.addEventListener("visibilitychange", () => { if (!document.hidden) checkForUpdate(); }); // 앱 복귀 시`
- Modify: `js/api.js:244` — 찾을 글 `  // 수료(3단계 · 2026-10-05) — eduCert 는`(하나뿐) 바로 위
- Create: `tests/kakao-memo-front.test.cjs`(①②③ — T18 이 ④⑤⑥, T19 가 ⑦⑧⑨ 를 끝 표지 위에 더한다)
- Modify: `tools/preflight.py` — 찾을 글 `PURE_TESTS += ["tests/kakao-memo-callback.test.cjs"]`(T16 · 하나뿐) 바로 아래

**Interfaces:**
- Consumes: `api.getConfig(key)`(공개 설정 · `PUBLIC_CONFIG_KEYS` 에 `kakaoMemoOpen` — T13) · `api.kmStatus` → `{ ok:true, link:"on"|"off"|"broken" }`(T10) · `ministryTesterCached()`(1728) · `needsGuardian(p)`(2922) · `loadUser()` · `withLazyJs(name, fn)`(231) · `appAlert(msg)` · `logFeature(feature, item)`(4733) · 서버 `FEATURES` 의 `"meditation-kakao"`(T13)
- Produces(app.js): `KM_KEY = "kakaoMemoOpen:v1"` · `KM_STATE_KEY = "km-state::"` · `KM_NUDGE_KEY = "km-nudge-snooze"`(정의를 T17 로 당김 — js/kakao-memo.js `kmDoOff` 가 T18 에서 쓴다) · `kmCached()` · `refreshKakaoMemoOpen()`(Promise) · `kmVisible()` · `kmState()` · `kmSlotShown()` · `kmSetState(v)`(다시 그리기 — `renderKmNudge` · `#km-setting` · `#km-set-body` ← `kmSettingHtml()` · `#km-med-slot` ← `kmMedHtml()` 를 typeof 로 지킨다 · 그리는 함수 셋은 T19) · `refreshKmState()`(Promise → 지금 아는 상태) · `kmOpen(from)` · `LAZY_JS.kakaoMemo` · 위젯 값 `"kmed"` · 열람 기록 `meditation-kakao`
- Produces(js/api.js): `api.kmStatus(user_id)` · `api.kmStart(user_id, env)` · `api.kmOff(user_id)`

- [ ] **Step 1: 실패하는 시험부터 — `tests/kakao-memo-front.test.cjs`(①②③) 를 Write 도구로 만든다**(정규식에 역빗금 — heredoc 금지)

```js
// 💬 카톡으로 묵상 받기 — 앱 화면(2026-12-24 · docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md)
//
//   node --test tests/kakao-memo-front.test.cjs
//
// ⚠️ 꾸러미를 쓰지 않는다(node:test·node:assert·node:fs·node:path·node:vm 뿐) — tools/preflight.py 가 배포 앞 그물에 건다.
// ⚠️ 이 파일은 Write · Edit 도구로 고친다 — 정규식에 역빗금이 든다(Bash heredoc 은 「역빗금 두 개 + n」을 개행으로 바꾼다).
//
// 무엇을 지키나
//   ① app.js 배선 — LAZY_JS · 문 갱신 줄(refreshEventOpen 다음 · 맨 끝) · ?w=kmed(위젯 묵상과 같은 몸) · 열람 기록 meditation-kakao · 공용 기기 지우기 · 로그인 뒤 · 다시 보일 때(T17)
//   ② 문 · 상태 캐시 · 칸 판정 — 「모름」은 닫힘 · 어린 부서 · 연결한 분은 문이 닫혀도 칸 · 문이 닫혀 있으면 서버에 안 묻는다 · 늦은 남의 응답 · 다시 그리기(T17)
//   ③ js/api.js 메서드 셋(T17)
//   ④ js/kakao-memo.js 꼴 · 순수(KM_ERR · kmErrMsg · kmEsc · kmPanelHtml) · copy-truth(T18)
//   ⑤ 연결 판 → 시작(확인 번호 · 문 닫힘 · 카카오 주소만 · 두 번 눌림)(T18)
//   ⑥ 끄기 확인 판 → 끄기(T18)
//   ⑦ 자리 셋 그리기 — 묵상 창 · 설정 · 첫 화면 띠(T19)
//   ⑧ 자리 셋 배선 — 템플릿 · 받이 · SET_LABEL_ICON(T19)
//   ⑨ style.css — .km-* · .dark 짝 · 첫 화면 차례(T19)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const read = (...f) => fs.readFileSync(path.join(__dirname, '..', ...f), 'utf8').replace(/\r\n/g, '\n');   // 윈도 체크아웃의 CRLF
const readOr = (...f) => { try { return read(...f); } catch (e) { return ''; } };   // 없으면 빈 글 — 시험마다 따로 빨개지게
const APP = read('app.js');
const API = read('js', 'api.js');
const J = (x) => JSON.parse(JSON.stringify(x));   // 다른 realm(vm) 의 객체를 견줄 때
const tick = () => new Promise((r) => setImmediate(r));
async function settle() { for (let i = 0; i < 8; i++) await tick(); }
const codeOnly = (t) => t.split('\n').map((l) => l.replace(/(^|\s)\/\/.*$/, '')).join('\n');
const BAN = ['카톡 알림', '카카오톡 알림', '알려 드려요', '알려드려요', '내일 새벽 5시부터', '위쪽에 있어요', '카카오 연결까지 지워요'];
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
const memStore = (init) => {
  const m = new Map(Object.entries(init || {}));
  return { map: m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } };
};

// app.js 의 문 · 상태 · 칸 함수만 잘라 가짜 세상에서 돌린다
//   o: door(getConfig 값) · doorFail · link(kmStatus 값) · statusFail · onStatus(cur) · tester · user(null = 로그인 전 · kid:true = 어린 부서) · home(첫 화면) · ls(기기 저장)
const KM_FNS = ['kmCached', 'refreshKakaoMemoOpen', 'kmVisible', 'kmState', 'kmSlotShown', 'kmSetState', 'refreshKmState', 'kmOpen'];
function kmCtx(o, extraFns) {
  o = o || {};
  const c = {}; vm.createContext(c);
  const calls = [], els = {};
  const cur = { user: o.user === undefined ? { user_id: 'u1', name: '가' } : o.user };
  c.window = c;
  c.localStorage = memStore(o.ls);
  c.document = { querySelector: (q) => (o.home && q === '.todo-go' ? {} : null), getElementById: (id) => els[id] || null };
  c.loadUser = () => cur.user;
  c.needsGuardian = (p) => !!(p && p.kid);
  c.ministryTesterCached = () => !!o.tester;
  c.renderSummary = () => { calls.push('summary'); };
  c.appAlert = (m) => { calls.push(['alert', m]); return Promise.resolve(); };
  c.withLazyJs = (name, fn) => { calls.push(['lazy', name]); fn(); };
  c.Date = Date;
  c.api = {
    getConfig: (k) => { calls.push(['getConfig', k]); return o.doorFail ? Promise.reject(new Error('net')) : Promise.resolve({ ok: true, value: o.door }); },
    kmStatus: (uid) => {
      calls.push(['kmStatus', uid]);
      if (o.onStatus) o.onStatus(cur);
      return o.statusFail ? Promise.reject(new Error('net')) : Promise.resolve({ ok: true, link: o.link });
    },
  };
  vm.runInContext(['KM_KEY', 'KM_STATE_KEY', 'KM_NUDGE_KEY'].map(constLine).join('\n') + '\n' + KM_FNS.concat(extraFns || []).map(fnSrc).join('\n'), c);
  return { c, calls, els, cur };
}

test('① app.js 배선 — LAZY_JS · 문 갱신 줄 · ?w=kmed · 열람 기록 · 공용 기기 · 로그인 뒤 · 다시 보일 때', () => {
  assert.match(APP, /\n  kakaoMemo: \{ src: "js\/kakao-memo\.js", fn: "renderKmPanel" \},/, 'LAZY_JS 에 kakaoMemo 가 없다');
  for (const n of ['KM_KEY = "kakaoMemoOpen:v1"', 'KM_STATE_KEY = "km-state::"', 'KM_NUDGE_KEY = "km-nudge-snooze"'])
    assert.match(APP, new RegExp('\\nconst ' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ';'), n);
  const RA = fnSrc('routeAfterLoad');
  assert.match(RA, /\n  refreshEventOpen\(\);\n  refreshKakaoMemoOpen\(\);/, 'refreshKakaoMemoOpen 이 refreshEventOpen 바로 다음 줄(맨 끝)에 없다 — relay-front · pt-front 의 붙은 줄 검사를 건드리지 않게');
  const iK = RA.indexOf('if (widgetTo === "kmed") {'), iM = RA.indexOf('if (widgetTo === "meditation") {');
  assert.ok(iK > 0 && iM > iK, 'kmed 갈래가 meditation 갈래 앞에 없다');
  const kBody = RA.slice(iK, iM);
  assert.ok(kBody.includes('_skipAutoDaily = true; enterAfterLogin(); _skipAutoDaily = false;'), '하루 한 번 자동 묵상과 겹치지 않게(위젯 묵상과 같은 몸)');
  assert.match(kBody, /maybeShowWeeklyMeditation\(true, true, "kakao"\);\n\s*return;/);
  const gw = (search) => {
    const c = { URLSearchParams, location: { search, pathname: '/' }, n: 0 };
    c.history = { replaceState: () => { c.n++; } };
    vm.createContext(c); vm.runInContext(fnSrc('getWidgetTarget'), c);
    return [c.getWidgetTarget(), c.n];
  };
  assert.deepEqual(gw('?w=kmed'), ['kmed', 1], '?w=kmed 를 받고 주소를 지운다');
  assert.deepEqual(gw('?w=meditation'), ['meditation', 1]);
  assert.deepEqual(gw('?w=kmedx'), [null, 0]);
  assert.match(fnSrc('maybeShowWeeklyMeditation'),
    /logFeature\(source === "widget" \? "meditation-widget"\n\s*: source === "kakao" \? "meditation-kakao"[^\n]*\n\s*: \(force \? "meditation" : "meditation-auto"\), info\.verse\.no\);/,
    '카톡 카드로 연 묵상은 meditation-kakao 로 따로 센다');
  assert.match(APP, /k\.indexOf\("board-rules::"\) === 0 \|\| k\.indexOf\(KM_STATE_KEY\) === 0 \|\|\n\s+k\.indexOf\(MIN_TESTER_KEY\) === 0/,
    '공용 기기 — 「내 정보 지우기」가 km-state::<user_id> 도 지운다(키에 앞사람 user_id 가 남는다)');
  assert.match(fnSrc('enterAfterLogin'), /syncPushOwner\(\);\n  refreshKmState\(\);/, '앱 시작(로그인 뒤)에 한 번 상태를 묻는다');
  assert.ok(APP.includes('\ndocument.addEventListener("visibilitychange", () => { if (!document.hidden && loadUser() && kmSlotShown()) refreshKmState(); });'),
    '다시 보일 때 — 로그인 · 칸이 보일 때만(아이폰 앱은 동의가 사파리에서 끝난다)');
});

test('② 문 · 상태 캐시 · 칸 판정 — 「모름」은 닫힘 · 어린 부서 · 연결한 분은 문이 닫혀도 칸 · 늦은 응답 · 다시 그리기', async () => {
  // 문 — "on" · "test" 만 담는다
  for (const [door, want] of [['on', 'on'], ['test', 'test'], ['', ''], ['true', ''], [true, ''], ['ON', ''], ['off', ''], [undefined, ''], [null, '']]) {
    const E = kmCtx({ door, ls: { 'kakaoMemoOpen:v1': 'on' } });
    await E.c.refreshKakaoMemoOpen();
    await settle();
    assert.equal(E.c.localStorage.getItem('kakaoMemoOpen:v1'), want, 'door ' + String(door));
    assert.deepEqual(J(E.calls[0]), ['getConfig', 'kakaoMemoOpen']);
  }
  let E = kmCtx({ doorFail: true, ls: { 'kakaoMemoOpen:v1': 'test' } });
  await E.c.refreshKakaoMemoOpen(); await settle();
  assert.equal(E.c.localStorage.getItem('kakaoMemoOpen:v1'), 'test', '못 받으면 캐시를 바꾸지 않는다(통신이 끊긴 것을 「닫힘」으로 읽지 않게)');
  E = kmCtx({ door: 'on', link: 'off', home: true });
  await E.c.refreshKakaoMemoOpen(); await settle();
  assert.ok(E.calls.includes('summary'), '여는 날 — 첫 화면을 그 자리에서 다시 그린다');
  assert.ok(E.calls.some((x) => Array.isArray(x) && x[0] === 'kmStatus' && x[1] === 'u1'), '문이 열리면 상태를 묻는다');
  assert.equal(E.c.localStorage.getItem('km-state::u1'), 'off');
  E = kmCtx({ door: 'on', home: true, ls: { 'kakaoMemoOpen:v1': 'on' } });
  await E.c.refreshKakaoMemoOpen(); await settle();
  assert.deepEqual(J(E.calls), [['getConfig', 'kakaoMemoOpen']], '같은 값이면 다시 그리지도 묻지도 않는다');

  // 문 판정
  const vis = (o) => kmCtx(o).c.kmVisible();
  assert.equal(vis({ ls: { 'kakaoMemoOpen:v1': 'on' } }), true);
  assert.equal(vis({ ls: { 'kakaoMemoOpen:v1': 'test' }, tester: true }), true);
  assert.equal(vis({ ls: { 'kakaoMemoOpen:v1': 'test' } }), false, '🧪 명단 밖');
  for (const v of ['', 'true', 'yes', 'ON']) assert.equal(vis({ ls: { 'kakaoMemoOpen:v1': v } }), false, '닫힘: ' + v);
  assert.equal(vis({}), false, '캐시 없음 = 모름 = 닫힘');
  assert.equal(vis({ ls: { 'kakaoMemoOpen:v1': 'on' }, user: { user_id: 'u1', name: '가', kid: true } }), false, '어린 부서는 문이 열려도 안 보인다');
  assert.equal(vis({ ls: { 'kakaoMemoOpen:v1': 'on' }, user: null }), false, '로그인 전');

  // 상태 · 칸
  const st = (o) => { const x = kmCtx(o).c; return [x.kmState(), x.kmSlotShown()]; };
  assert.deepEqual(st({ ls: { 'km-state::u1': 'on' } }), ['on', true], '문이 닫혀도 연결한 분은 칸이 보인다(끌 수 있게)');
  assert.deepEqual(st({ ls: { 'km-state::u1': 'broken' } }), ['broken', true]);
  assert.deepEqual(st({ ls: { 'km-state::u1': 'off' } }), ['off', false]);
  assert.deepEqual(st({ ls: { 'km-state::u1': 'yes' } }), ['', false], '모르는 값은 모름');
  assert.deepEqual(st({ ls: { 'km-state::u2': 'on' } }), ['', false], '남의 캐시는 안 본다');
  assert.deepEqual(st({ user: null, ls: { 'km-state::u1': 'on', 'kakaoMemoOpen:v1': 'on' } }), ['', false], '로그인 전');
  assert.deepEqual(st({ ls: { 'kakaoMemoOpen:v1': 'on' } }), ['', true], '문이 열렸으면 상태를 몰라도 칸(물어보려고) — 그리는 쪽이 모름이면 단추를 안 보인다');

  // 상태 담기 — on · off · broken 만 · 바뀌면 보이는 자리를 다시 그린다
  E = kmCtx({ ls: { 'kakaoMemoOpen:v1': 'on' } });
  const box = { hidden: true }, body = { innerHTML: '' }, med = { innerHTML: '' };
  Object.assign(E.els, { 'km-setting': box, 'km-set-body': body, 'km-med-slot': med });
  let nudges = 0;
  E.c.renderKmNudge = () => { nudges++; };
  E.c.kmSettingHtml = () => 'S:' + E.c.kmState();
  E.c.kmMedHtml = () => 'M:' + E.c.kmState();
  E.c.kmSetState('on');
  assert.equal(E.c.localStorage.getItem('km-state::u1'), 'on');
  assert.deepEqual([box.hidden, body.innerHTML, med.innerHTML, nudges], [false, 'S:on', 'M:on', 1]);
  E.c.kmSetState('on');
  assert.equal(nudges, 1, '같은 값이면 다시 그리지 않는다');
  for (const bad of ['', 'yes', null, undefined, 'ON']) {
    E.c.kmSetState(bad);
    assert.equal(E.c.localStorage.getItem('km-state::u1'), 'on', '모르는 값은 담지 않는다: ' + bad);
  }
  E.c.localStorage.setItem('kakaoMemoOpen:v1', '');
  E.c.kmSetState('off');
  assert.deepEqual([box.hidden, body.innerHTML, med.innerHTML, nudges], [true, 'S:off', 'M:off', 2], '문이 닫혔고 꺼짐이면 설정 칸을 숨긴다');

  // 상태 묻기 — 칸이 보일 때만 · on/off/broken 만 · 못 물으면 그대로 · 그사이 사람이 바뀌면 버린다
  E = kmCtx({ link: 'broken' });
  assert.equal(await E.c.refreshKmState(), '');
  assert.equal(E.calls.length, 0, '문이 닫혀 있고 연결한 적 없으면 서버에 묻지 않는다(코드만 먼저 나가도 아무 일 없게)');
  E = kmCtx({ link: 'broken', ls: { 'kakaoMemoOpen:v1': 'on' } });
  assert.equal(await E.c.refreshKmState(), 'broken');
  assert.deepEqual(J(E.calls), [['kmStatus', 'u1']]);
  E = kmCtx({ link: 'off', ls: { 'km-state::u1': 'on' } });
  assert.equal(await E.c.refreshKmState(), 'off', '문이 닫혀도 연결한 분은 묻는다');
  for (const link of ['', 'yes', undefined, 'ON']) {
    E = kmCtx({ link, ls: { 'kakaoMemoOpen:v1': 'on', 'km-state::u1': 'on' } });
    assert.equal(await E.c.refreshKmState(), 'on', '모르는 답은 담지 않는다: ' + link);
  }
  E = kmCtx({ statusFail: true, ls: { 'kakaoMemoOpen:v1': 'on', 'km-state::u1': 'broken' } });
  assert.equal(await E.c.refreshKmState(), 'broken', '못 물으면 캐시를 바꾸지 않는다');
  E = kmCtx({ link: 'on', ls: { 'kakaoMemoOpen:v1': 'on' }, onStatus: (cur) => { cur.user = { user_id: 'u2', name: '나' }; } });
  await E.c.refreshKmState();
  assert.equal(E.c.localStorage.getItem('km-state::u1'), null, '응답이 오기 전에 다른 분으로 바뀌면(공용 기기) 버린다');
  assert.equal(E.c.localStorage.getItem('km-state::u2'), null);
  E = kmCtx({ link: 'on', user: null, ls: { 'kakaoMemoOpen:v1': 'on' } });
  assert.equal(await E.c.refreshKmState(), '');
  assert.equal(E.calls.length, 0, '로그인 전엔 묻지 않는다');

  // 판 열기 — 지연 파일을 받은 뒤 renderKmPanel(from) · 못 받았으면 안내
  E = kmCtx({});
  const opened = [];
  E.c.renderKmPanel = (from) => { opened.push(from); };
  E.c.kmOpen('nudge');
  assert.deepEqual(opened, ['nudge']);
  assert.deepEqual(J(E.calls), [['lazy', 'kakaoMemo']]);
  E = kmCtx({});
  E.c.kmOpen('med');
  assert.equal(E.calls[1][0], 'alert');
  assert.match(String(E.calls[1][1]), /못 불러왔어요/, '판이 없으면(받기 실패) 안내');
});

test('③ js/api.js — kmStatus · kmStart(user_id, env) · kmOff · 끝내기는 api.js 에 두지 않는다(콜백 페이지가 fetch 로 직접)', async () => {
  const pick = (n) => {
    const m = new RegExp('\\n  ' + n + ': (\\([^)]*\\) => supaCall\\([^\\n]*?\\)),').exec(API);
    assert.ok(m, 'api.' + n + ' 가 없다');
    return m[1];
  };
  const sent = [];
  const c = { supaCall: (a, p) => { sent.push([a, p]); return Promise.resolve({ ok: true }); } };
  vm.createContext(c);
  const A = vm.runInContext('({ kmStatus: ' + pick('kmStatus') + ', kmStart: ' + pick('kmStart') + ', kmOff: ' + pick('kmOff') + ' })', c);
  await A.kmStatus('u1'); await A.kmStart('u1', 'ios-app'); await A.kmOff('u1');
  assert.deepEqual(J(sent), [['kmStatus', { user_id: 'u1' }], ['kmStart', { user_id: 'u1', env: 'ios-app' }], ['kmOff', { user_id: 'u1' }]],
    'device(확인 번호 기기 표식)는 supaCall 이 저절로 싣는다');
  assert.doesNotMatch(codeOnly(API), /kmFinish/, 'kakao/kakao.js 가 fetch 로 직접 부른다(api.js 는 그 페이지에 안 실린다)');
});

// ── 여기부터 Task 18 이 잇는다 ──
```

- [ ] **Step 2: 실패 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo
node --test tests/kakao-memo-front.test.cjs 2>&1 | grep -E "^# (pass|fail)"
```
기대: `# pass 0` · `# fail 3`(① 「LAZY_JS 에 kakaoMemo 가 없다」 · ② 「const KM_KEY 를 app.js 에서 못 찾았다」 · ③ 「api.kmStatus 가 없다」).

- [ ] **Step 3: app.js — `LAZY_JS` 한 줄**(Edit) — 찾을 글(하나뿐):

```js
};
var _lazyJsP = {};
```
바꿀 글:
```js
  kakaoMemo: { src: "js/kakao-memo.js", fn: "renderKmPanel" },   // 💬 카톡으로 묵상 받기(2026-12-24 · 문 · 상태 · 자리 셋은 app.js — 이 파일은 연결 판 · 끄기 판만 · kmOpen 이 받은 뒤 연다)
};
var _lazyJsP = {};
```

- [ ] **Step 4: app.js — 문 · 상태 덩어리를 `ptVisible` 바로 아래에**(Edit) — 찾을 글(하나뿐):

```js
function ptVisible() {
  const v = ptCached();
  return v === "on" || (v === "test" && ministryTesterCached());
}
```
바꿀 글:
```js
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
      if (kmSlotShown()) refreshKmState();
    }
  }).catch(() => {});   // 못 받으면 캐시를 그대로 둔다(통신이 잠깐 끊긴 것을 「닫힘」으로 바꾸지 않는다)
}
function kmVisible() {
  const u = loadUser();
  if (!u || !u.user_id) return false;
  const v = kmCached();
  return (v === "on" || (v === "test" && ministryTesterCached())) && !needsGuardian(u);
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
function kmOpen(from) {   // from = "med" · "settings" · "nudge" — 지연 파일을 받은 뒤 연결 판을 연다
  withLazyJs("kakaoMemo", () => {
    if (typeof renderKmPanel === "function") renderKmPanel(from);
    else appAlert("카톡 묵상 화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요.");
  });
}
```

- [ ] **Step 5: app.js — 문 갱신 줄**(Edit) — 찾을 글(하나뿐):

```js
  refreshMinistryPeriod();
  refreshEventOpen();
```
바꿀 글:
```js
  refreshMinistryPeriod();
  refreshEventOpen();
  refreshKakaoMemoOpen();   // 💬 카톡으로 묵상 받기 문(app_config kakaoMemoOpen) — 맨 끝(relay-front · pt-front 의 붙은 줄 검사를 건드리지 않게) · 바뀌면 첫 화면을 다시 그린다
```

- [ ] **Step 6: app.js — `?w=kmed` 받기**(Edit) — 찾을 글(하나뿐):

```js
    if (w === "meditation" || w === "prayer" || w === "psalm") {
```
바꿀 글:
```js
    if (w === "meditation" || w === "prayer" || w === "psalm" || w === "kmed") {   // kmed = 💬 카톡 묵상 카드(「묵상 펴 보기」 · 카드 누름 — 확인 메시지는 「앱 열기」 / 라 여기로 안 온다 · 2026-12-24)
```

- [ ] **Step 7: app.js — `kmed` 갈래를 `meditation` 갈래 앞에**(Edit) — 찾을 글(하나뿐):

```js
    if (widgetTo === "meditation") {
```
바꿀 글:
```js
    // 💬 카톡으로 묵상 받기(2026-12-24) — 카드(「묵상 펴 보기」 단추 · 카드 누름)의 ?w=kmed. 몸은 아래 meditation 갈래와 같고 기록 이름만 가른다(meditation-kakao).
    if (widgetTo === "kmed") {
      _skipAutoDaily = true; enterAfterLogin(); _skipAutoDaily = false;
      maybeShowWeeklyMeditation(true, true, "kakao");
      return;
    }
    if (widgetTo === "meditation") {
```

- [ ] **Step 8: app.js — 열람 기록**(Edit) — 찾을 글(하나뿐):

```js
        logFeature(source === "widget" ? "meditation-widget"
                                       : (force ? "meditation" : "meditation-auto"), info.verse.no);
```
바꿀 글:
```js
        logFeature(source === "widget" ? "meditation-widget"
                                       : source === "kakao" ? "meditation-kakao"   // 💬 카톡 묵상 카드(「묵상 펴 보기」 · 카드 누름)의 ?w=kmed(2026-12-24) — 위젯처럼 길이 달라 따로 센다
                                       : (force ? "meditation" : "meditation-auto"), info.verse.no);
```

- [ ] **Step 9: app.js — 공용 기기 지우기**(Edit) — 찾을 글(하나뿐 · 첫 줄만):

```js
      if (k && (k.indexOf("event-stamp::") === 0 || k.indexOf("guardian-") === 0 || k.indexOf("board-rules::") === 0 ||
```
바꿀 글:
```js
      if (k && (k.indexOf("event-stamp::") === 0 || k.indexOf("guardian-") === 0 || k.indexOf("board-rules::") === 0 || k.indexOf(KM_STATE_KEY) === 0 ||
```

- [ ] **Step 10: app.js — 로그인 뒤 한 번**(Edit) — 찾을 글(하나뿐):

```js
  if (typeof syncPushOwner === "function") syncPushOwner();
```
바꿀 글:
```js
  if (typeof syncPushOwner === "function") syncPushOwner();
  refreshKmState();   // 💬 카톡 묵상 연결 상태(앱 시작 · 로그인 뒤 한 번) — 칸이 보일 때만 묻는다(문이 닫혀 있고 연결한 적 없으면 아무것도 안 한다)
```

- [ ] **Step 11: app.js — 다시 보일 때**(Edit) — 찾을 글(하나뿐):

```js
document.addEventListener("visibilitychange", () => { if (!document.hidden) checkForUpdate(); }); // 앱 복귀 시
```
바꿀 글:
```js
document.addEventListener("visibilitychange", () => { if (!document.hidden) checkForUpdate(); }); // 앱 복귀 시
// 💬 카톡 묵상 — 다시 보일 때 연결 상태를 새로 받는다(아이폰 앱은 카카오 동의가 사파리에서 끝나 앱이 모른다 · 로그인 · 칸이 보일 때만)
document.addEventListener("visibilitychange", () => { if (!document.hidden && loadUser() && kmSlotShown()) refreshKmState(); });
```

- [ ] **Step 12: js/api.js — 메서드 셋**(Edit) — 찾을 글(하나뿐):

```js
  // 수료(3단계 · 2026-10-05) — eduCert 는
```
바꿀 글:
```js
  // 💬 카톡으로 묵상 받기(2026-12-24) — 상태(on · off · broken) · 연결 시작(카카오 동의 주소) · 끄기(동의 철회 + 우리 줄 삭제).
  //   연결 끝내기는 여기 없다 — 콜백 페이지 kakao/ 가 fetch 로 직접 부른다(이 파일은 그 페이지에 안 실린다).
  kmStatus: (user_id) => supaCall("kmStatus", { user_id }),
  kmStart: (user_id, env) => supaCall("kmStart", { user_id, env }),   // env = pushEnv() 아홉 값 · device(확인 번호)는 supaCall 이 저절로 싣는다
  kmOff: (user_id) => supaCall("kmOff", { user_id }),
  // 수료(3단계 · 2026-10-05) — eduCert 는
```

- [ ] **Step 13: 통과 확인 + 이웃 시험 + 문법**

```bash
cd C:/Projects/v2-wt/kakao-memo
node --test tests/kakao-memo-front.test.cjs 2>&1 | grep -E "^# (pass|fail)"
node --test tests/lazy-load.test.cjs tests/relay-front.test.cjs tests/pt-front.test.cjs tests/ministry-history.test.cjs tests/offering-consent-front.test.cjs tests/store-review.test.cjs tests/pray-share.test.cjs tests/usage-log.test.cjs tests/widget-rotate.test.cjs tests/sermon-agent.test.cjs tests/duty-front.test.cjs 2>&1 | grep -E "^# (pass|fail)"
node --check app.js && node --check js/api.js && echo "문법 통과"
```
기대: 첫 줄 묶음 `# pass 3` · `# fail 0` / 이웃 묶음 `# fail 0`(relay-front · pt-front 의 refresh 붙은 줄 · offering-consent 의 clearPersonalData 둘째 줄 · store-review 의 enterAfterLogin · clearPersonalData 글자 · duty-front 의 enterAfterLogin syncPushOwner 차례 · pray-share 의 med-share 줄을 건드리지 않았다) / `문법 통과`. 빨간 이웃이 있으면 그 시험이 보는 글자를 먼저 읽고 이 Task 의 고친 자리를 맞춘다(이웃 시험을 고치지 않는다).

- [ ] **Step 14: `tools/preflight.py` 에 등록**(Edit) — 찾을 글 `PURE_TESTS += ["tests/kakao-memo-callback.test.cjs"]`(T16 · 하나뿐) → 바꿀 글: 그 줄 + 아래 두 줄

```python
PURE_TESTS += ["tests/kakao-memo-callback.test.cjs"]
# 💬 카톡 묵상(2026-12-24) — 앱 화면: 문(kakaoMemoOpen · 「모름」은 닫힘) · 사람별 상태 캐시 · ?w=kmed · meditation-kakao · 공용 기기 지우기 · api 메서드 셋(T18 판 · T19 자리 셋 · CSS 가 이어 붙인다)
PURE_TESTS += ["tests/kakao-memo-front.test.cjs"]
```

- [ ] **Step 15: 경로를 하나씩 올리고 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo
git add -- app.js
git add -- js/api.js
git add -- tests/kakao-memo-front.test.cjs
git add -- tools/preflight.py
git diff --cached --stat
git diff --cached -- js/api.js tools/preflight.py
git diff --cached -- app.js | grep -E "^-[^-]"
```
기대: 네 파일만 · api.js 다섯 줄 더함 · preflight 두 줄 더함 · app.js 에서 빠진 줄(`-`)은 둘뿐(getWidgetTarget 조건 줄 · clearPersonalData 첫 줄 — 나머지는 모두 더한 줄) — 다른 `-` 줄이 보이면 Edit 가 남의 자리를 건드렸다.

- [ ] **Step 16: 커밋**(Step 3~12 · 14 의 Edit 결과를 본 **다음 응답**에서 — 도구 함정 ③)

```bash
cd C:/Projects/v2-wt/kakao-memo
git commit -m "feat(kakao-memo): 앱 — 카톡 묵상 문 · 사람별 연결 상태 캐시 · ?w=kmed · 열람 기록

문 kakaoMemoOpen(on · test 만 · 모름은 닫힘) · km-state::<user_id>(on · off · broken · 모르면 단추 없음).
문이 닫혀 있고 연결한 적 없으면 서버에 묻지 않는다 · 연결한 분은 문이 닫혀도 칸(끌 수 있게).
?w=kmed = 위젯 묵상과 같은 몸 · 기록 meditation-kakao · 공용 기기 지우기 · 다시 보일 때 상태.
api.kmStatus · kmStart · kmOff(끝내기는 콜백 페이지가 직접) · LAZY_JS.kakaoMemo(판은 T18).

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD
```

---


## Task 18: `js/kakao-memo.js` — 연결 판 · 끄기 확인 판 · 오류 문구

**왜:** 판 둘은 누를 때만 필요하다 — 첫 실행을 가볍게 지연 파일로 둔다(`LAZY_JS.kakaoMemo` · T17). 연결 판은 설계서 문장 넷(「알림 소리는 나지 않아요」가 꼭 있다)과 기기별 한 줄(아이폰 앱 → 사파리 · PC → 폰). 시작은 서버가 확인 번호 · 문 · 어린 부서를 보고 카카오 동의 주소를 준다 — 확인 번호가 필요하면 기존 판(`lifeEnter`)을 거쳐 **한 번만** 다시 부르고, 서버가 준 주소가 `https://kauth.kakao.com/oauth/authorize?` 로 시작할 때만 넘어간다. 끄기는 확인 판(창 `confirm` 금지) → `kmOff` → 첫 화면 띠 30일 접기 → 상태 `off`. 끄기 글에 「카카오 연결까지 지워요」라고 쓰지 않는다(서버는 동의 철회 + 우리 줄 삭제만 한다). 순수 구간은 `var` 로 둔다 — 시험이 vm 맥락의 속성으로 꺼낸다(`const` 는 맥락 속성이 아니다 · `js/pray-topics.js` 선례).

**Files:**
- Create: `js/kakao-memo.js`
- Modify: `tests/kakao-memo-front.test.cjs` — 찾을 글 `// ── 여기부터 Task 18 이 잇는다 ──`(T17 · 하나뿐) 자리에 ④⑤⑥
- Modify: `tests/lazy-load.test.cjs:204` — 찾을 글 `'js/relay.js', 'js/offering-consent.js', 'js/pray-topics.js'])`(이름 겹침 목록 · 하나뿐)

**Interfaces:**
- Consumes: app.js `KM_NUDGE_KEY` · `kmSetState(v)` · `refreshKakaoMemoOpen()`(T17) · `loadUser()` · `lifeEnter(next)`(5765 — off/ok → next · locked → 잠김 판 · new/check → 번호 판) · `appConfirm(msg, { title, okText, cancelText, danger })` → Promise<boolean>(msg 는 HTML · 제목 앞 이모지는 큰 아이콘) · `appAlert(msg)` · `pushEnv()`(js/push.js 아홉 값) · `api.kmStart` · `api.kmOff`(T17) · 서버 오류 코드(이름표 「오류 코드 전체」 · supaCall 이 던진 `e.message`) · `js/pray-topics.js` 의 `PT_ERR['pin-locked']`
- Produces(js/kakao-memo.js): 순수 `KM_ERR` · `KM_AUTH_PREFIX` · `kmEsc(s)` · `kmErrMsg(code)` · `kmPanelHtml({ env, native, pc })` / 화면 `renderKmPanel(from)` · `kmDoStart(again)` · `kmConfirmOff()` · `kmDoOff()` / 안쪽 `kmBusy` · `kmEnvNow()`

- [ ] **Step 1: 실패하는 시험 — ④⑤⑥ 을 표지 자리에**(Edit) — 찾을 글 `// ── 여기부터 Task 18 이 잇는다 ──` → 바꿀 글: 아래 블록 전체(끝에 새 표지 한 줄)

```js
// ── js/kakao-memo.js(T18) ──
const KMJ = readOr('js', 'kakao-memo.js');
const SPEC = read('docs', 'superpowers', 'specs', '2026-12-24-kakao-memo-daily-meditation-design.md');
// 설계서 표 「결과 · 오류 → 화면 문구」에서 「어디」 칸에 where 가 든 줄 → { codes, msg }
function specRows(where) {
  const a = SPEC.indexOf('### 결과 · 오류 → 화면 문구');
  assert.ok(a >= 0, '설계서에서 「결과 · 오류 → 화면 문구」 표를 못 찾았다 — 이 시험이 낡았다');
  const rows = [];
  for (const line of SPEC.slice(a).split('\n').slice(1)) {
    if (!line.startsWith('|')) { if (rows.length) break; continue; }
    const cells = line.split('|').slice(1, -1).map((s) => s.trim());
    if (cells.length < 3 || /^-+$/.test(cells[0]) || cells[0] === '어디') continue;
    if (!cells[0].split(' · ').includes(where)) continue;
    rows.push({ codes: [...cells[1].matchAll(/`([^`]+)`/g)].map((m) => m[1]), msg: (/「(.*)」/.exec(cells[2]) || [])[1] || null });
  }
  return rows;
}
function kmPure() {
  const a = KMJ.indexOf('// ── 카톡 묵상 화면 — 순수 함수 (여기부터) ──'), b = KMJ.indexOf('// ── 카톡 묵상 화면 — 순수 함수 (여기까지) ──');
  assert.ok(a >= 0 && b > a, 'js/kakao-memo.js 의 순수 구간 표식');
  const c = {}; vm.createContext(c); vm.runInContext(KMJ.slice(a, b), c);
  return c;
}
// js/kakao-memo.js 를 통째로 가짜 세상에 싣는다
//   o: user(null = 로그인 전) · env(pushEnv 값) · yes(판에서 누른 것 — false = 닫기) · starts(kmStart 답 차례 — Error 면 그 message 로 거절) · pinOk(번호 판 통과) · offFail
function kmjEnv(o) {
  o = o || {};
  const c = {}; vm.createContext(c);
  const alerts = [], confirms = [], calls = [], timers = [];
  const starts = (o.starts || []).slice();
  c.window = c;
  c.localStorage = memStore();
  c.location = { href: '' };
  c.setTimeout = (f) => { timers.push(f); return timers.length; };
  c.loadUser = () => (o.user === undefined ? { user_id: 'u1', name: '가' } : o.user);
  c.pushEnv = () => (o.env === undefined ? 'android' : o.env);
  c.appAlert = (m) => { alerts.push(m); return Promise.resolve(); };
  c.appConfirm = (m, op) => { confirms.push([m, J(op)]); return Promise.resolve(o.yes !== false); };
  c.lifeEnter = (next) => { calls.push('lifeEnter'); if (o.pinOk) next(); return Promise.resolve(); };
  c.refreshKakaoMemoOpen = () => { calls.push('refreshOpen'); };
  c.kmSetState = (v) => { calls.push(['setState', v]); };
  c.api = {
    kmStart: (uid, env) => {
      calls.push(['kmStart', uid, env]);
      const r = starts.length ? starts.shift() : { ok: true, url: 'https://kauth.kakao.com/oauth/authorize?client_id=k&state=s' };
      return r instanceof Error ? Promise.reject(r) : Promise.resolve(r);
    },
    kmOff: (uid) => { calls.push(['kmOff', uid]); return o.offFail ? Promise.reject(new Error('db')) : Promise.resolve({ ok: true }); },
  };
  vm.runInContext('const KM_NUDGE_KEY = "km-nudge-snooze";', c);   // app.js 가 둔다(T17)
  vm.runInContext(KMJ, c);
  return { c, alerts, confirms, calls, timers };
}
const ERR = (code) => new Error(code);   // supaCall 은 { ok:false, error } 를 Error(error) 로 던진다

test('④ js/kakao-memo.js 꼴 · 순수 — 맨 위 이름 · 창 alert 없음 · 연결 끊기 없음 · KM_ERR = 설계서 · kmEsc · 연결 판 글(copy-truth)', () => {
  assert.ok(KMJ, 'js/kakao-memo.js 가 없다');
  assert.doesNotThrow(() => new vm.Script(KMJ, { filename: 'js/kakao-memo.js' }));
  const code = codeOnly(KMJ);
  const TOP = /^(?:var|let|const|function|async function)\s+([A-Za-z_$][\w$]*)/gm;
  const tops = [...code.matchAll(TOP)].map((m) => m[1]);
  for (const n of tops) assert.match(n, /^(km|KM_|renderKm)/, n + ' — 맨 위 이름은 km · KM_ · renderKm 으로');
  for (const n of ['KM_ERR', 'kmEsc', 'kmErrMsg', 'kmPanelHtml', 'renderKmPanel', 'kmDoStart', 'kmConfirmOff', 'kmDoOff']) assert.ok(tops.includes(n), n + ' 가 없다(이름표)');
  const appTops = new Set([...codeOnly(APP).matchAll(TOP)].map((m) => m[1]));
  for (const n of tops) assert.ok(!appTops.has(n), n + ' — app.js 에도 있다(받는 순간 SyntaxError · 함수끼리면 조용히 덮는다)');
  assert.doesNotMatch(code, /(?<![A-Za-z0-9_$.])(alert|confirm|prompt)\(/, '창 alert · confirm 금지 — appAlert · appConfirm');
  assert.doesNotMatch(code, /unlink|\/v1\/user\/logout|innerHTML|insertAdjacentHTML/, '카카오 연결 끊기 · 로그아웃을 부르지 않는다 · 이 파일은 DOM 에 쓰지 않는다(판은 appConfirm)');
  // 오류 글 — 설계서 kmStart 줄 그대로 · 확인 번호 잠김은 기도노트와 같은 글 · 표 밖은 retry
  const P = kmPure();
  const E = J(P.KM_ERR);
  let n = 0;
  for (const r of specRows('kmStart')) {
    if (!r.msg) continue;   // pin-needed · pin-locked 줄은 「기존 확인 번호 판 · 기존 잠김 문구」
    for (const c of r.codes) { assert.equal(P.kmErrMsg(c), r.msg, c + ' 의 글이 설계서와 다르다'); n++; }
  }
  assert.ok(n >= 4, '설계서 kmStart 줄을 못 읽었다(' + n + ')');
  const PT = read('js', 'pray-topics.js');
  assert.equal(E['pin-locked'], (/\n  'pin-locked': '([^']+)',/.exec(PT) || [])[1], '잠김 글은 기도노트(js/pray-topics.js PT_ERR)와 같다');
  assert.equal(E['pin-needed'], '교회 생활 확인 번호를 먼저 넣어 주세요. 이 단추를 다시 눌러 주세요.');
  for (const c of ['', 'db', 'exchange', 'toString', '__proto__', null, undefined, 7]) assert.equal(P.kmErrMsg(c), '잠시 뒤 다시 해 주세요', String(c));
  assert.equal(P.kmEsc('<b a="1">&\'</b>'), '&lt;b a=&quot;1&quot;&gt;&amp;&#39;&lt;/b&gt;');
  assert.equal(P.kmEsc(null), '');
  // 연결 판 — 설계서 문장 넷 · 아이폰 앱은 사파리 줄 · PC 는 폰 줄
  const base = P.kmPanelHtml({ env: 'android', native: false, pc: false });
  for (const s of ['묵상이 준비된 날 새벽 5시 무렵, 오늘의 묵상 카드를 카카오톡 <b>「나와의 채팅」</b>으로 보내 드려요.', '알림 소리는 나지 않아요.',
    '카카오 화면이 나오면 동의해 주세요(전에 동의하신 분은 바로 돌아와요).', '끄기는 앱 설정에서 언제든 할 수 있어요.']) assert.ok(base.includes(s), s);
  assert.ok(!base.includes('km-panel-tip'), '안드로이드 · 그 밖은 덧붙이는 줄 없음');
  assert.ok(P.kmPanelHtml({ env: 'ios-app', native: true }).includes('<p class="km-panel-tip">사파리가 열려요. 연결을 마치면 『앱으로 돌아가기』를 눌러 주세요.</p>'));
  assert.ok(P.kmPanelHtml({ env: 'pc', pc: true }).includes('<p class="km-panel-tip">폰에서 하시면 더 쉬워요.</p>'));
  // copy-truth — 판 · 오류 글 · 코드 속 글자(주석 밖) 모두
  const words = Object.values(E).join('\n') + '\n' + [base, P.kmPanelHtml({ native: true }), P.kmPanelHtml({ pc: true })].join('\n') + '\n' + code;
  for (const w of BAN) assert.ok(!words.includes(w), '금지 낱말: ' + w);
  assert.doesNotMatch(words, /알림(?! 소리)/, '이 기능을 「알림」이라 부르지 않는다');
  for (const m of words.matchAll(/[^\n]*매일[^\n]*/g)) assert.match(m[0], /묵상이 준비된 날/, '「매일」에는 「묵상이 준비된 날」: ' + m[0]);
});

test('⑤ 연결 판 → 시작 — 판 글 · 카카오 주소만 · 두 번 눌림 · 확인 번호(한 번만 다시) · 문 닫힘 · 오류 글', async () => {
  // 판 — 제목 · 단추 · 기기별 한 줄 · 「닫기」면 아무것도 안 한다
  let E = kmjEnv({ env: 'ios-app', yes: false });
  await E.c.renderKmPanel('settings');
  assert.equal(E.confirms.length, 1);
  assert.deepEqual(E.confirms[0][1], { title: '💬 카톡으로 묵상 받기', okText: '카카오로 연결하기', cancelText: '닫기' });
  assert.ok(E.confirms[0][0].includes('사파리가 열려요'));
  assert.ok(E.confirms[0][0].includes('알림 소리는 나지 않아요'));
  assert.deepEqual(J(E.calls), []);
  E = kmjEnv({ env: 'pc', yes: false });
  await E.c.renderKmPanel('med');
  assert.ok(E.confirms[0][0].includes('폰에서 하시면 더 쉬워요.'));
  // 「카카오로 연결하기」 — env 를 실어 시작 → 카카오 동의 주소로
  E = kmjEnv({ env: 'android-app' });
  await E.c.renderKmPanel('nudge');
  assert.deepEqual(J(E.calls), [['kmStart', 'u1', 'android-app']]);
  assert.equal(E.c.location.href, 'https://kauth.kakao.com/oauth/authorize?client_id=k&state=s');
  assert.deepEqual(E.alerts, []);
  // 넘어가는 동안 다시 누르면 아무것도 안 한다 — 3초 뒤 풀린다(아이폰 앱은 사파리가 열리고 이 화면이 남는다)
  await E.c.kmDoStart(false);
  assert.equal(E.calls.length, 1);
  E.timers.forEach((f) => f());
  await E.c.kmDoStart(false);
  assert.equal(E.calls.length, 2, '3초 뒤에는 다시 누를 수 있다');
  // 서버가 카카오 동의 주소가 아닌 것을 주면 넘어가지 않는다 · 실패 뒤엔 바로 다시 누를 수 있다
  for (const r of [{ ok: true, url: 'https://evil.example/oauth/authorize?x' }, { ok: true, url: 'javascript:alert(1)' }, { ok: true, url: 'http://kauth.kakao.com/oauth/authorize?x' },
    { ok: true }, { ok: true, url: 5 }, null]) {
    E = kmjEnv({ starts: [r] });
    await E.c.kmDoStart(false);
    assert.equal(E.c.location.href, '', JSON.stringify(r));
    assert.deepEqual(E.alerts, ['잠시 뒤 다시 해 주세요']);
    await E.c.kmDoStart(false);
    assert.equal(E.calls.filter((x) => x[0] === 'kmStart').length, 2, JSON.stringify(r));
  }
  // 확인 번호 — 기존 판(lifeEnter)을 거쳐 한 번만 다시 · 잠김은 lifeEnter 가 잠김 판 · 다시도 막히면 글(끝없이 돌지 않게)
  E = kmjEnv({ starts: [ERR('pin-needed')], pinOk: true });
  await E.c.kmDoStart(false); await settle();
  assert.deepEqual(J(E.calls), [['kmStart', 'u1', 'android'], 'lifeEnter', ['kmStart', 'u1', 'android']]);
  assert.equal(E.c.location.href.indexOf('https://kauth.kakao.com/oauth/authorize?'), 0, '번호를 넣은 뒤 이어서 카카오로');
  E = kmjEnv({ starts: [ERR('pin-locked')] });
  await E.c.kmDoStart(false); await settle();
  assert.deepEqual(J(E.calls), [['kmStart', 'u1', 'android'], 'lifeEnter']);
  assert.deepEqual(E.alerts, []);
  E = kmjEnv({ starts: [ERR('pin-needed'), ERR('pin-needed')], pinOk: true });
  await E.c.kmDoStart(false); await settle();
  assert.deepEqual(E.alerts, ['교회 생활 확인 번호를 먼저 넣어 주세요. 이 단추를 다시 눌러 주세요.']);
  // 문 닫힘 — 문 캐시를 새로 받고 글 · 그 밖 오류 글(서버 글자는 쓰지 않는다)
  E = kmjEnv({ starts: [ERR('closed')] });
  await E.c.kmDoStart(false);
  assert.ok(E.calls.includes('refreshOpen'), 'closed — 문 캐시를 새로 받는다(다음에 칸이 사라진다)');
  assert.deepEqual(E.alerts, ['지금은 연결할 수 없어요']);
  for (const [code, want] of [['guardian', '어린이·청소년 부서는 이 기능을 쓰지 않아요'], ['no-key', '준비 중이에요. 잠시 뒤 다시 해 주세요'],
    ['HTTP 500', '잠시 뒤 다시 해 주세요'], ['<img src=x onerror=alert(1)>', '잠시 뒤 다시 해 주세요']]) {
    E = kmjEnv({ starts: [ERR(code)] });
    await E.c.kmDoStart(false);
    assert.deepEqual(E.alerts, [want], code);
  }
  // 로그인 전 · env 를 모를 때
  E = kmjEnv({ user: null });
  await E.c.kmDoStart(false);
  assert.deepEqual([E.calls.length, E.alerts], [0, ['지금은 연결할 수 없어요']]);
  E = kmjEnv({ env: '' });
  await E.c.kmDoStart(false);
  assert.deepEqual(J(E.calls[0]), ['kmStart', 'u1', 'pc'], 'env 를 모르면 pc');
});

test('⑥ 끄기 확인 판 → 끄기 — 「그대로 두기」 · 끈 뒤 띠 30일 접기 · 상태 off · 실패하면 그대로', async () => {
  let E = kmjEnv({ yes: false });
  await E.c.kmConfirmOff();
  assert.equal(E.confirms.length, 1);
  assert.equal(E.confirms[0][0], '끄면 이제 카톡 「나와의 채팅」으로 묵상을 보내지 않아요. 교회 서버의 연결 정보도 바로 지워요.');
  assert.deepEqual(E.confirms[0][1], { title: '💬 카톡으로 묵상 받기 끄기', okText: '끄기', cancelText: '그대로 두기', danger: true });
  assert.deepEqual(J(E.calls), [], '「그대로 두기」면 아무것도 안 한다');
  E = kmjEnv({});
  const t0 = Date.now();
  await E.c.kmConfirmOff();
  assert.deepEqual(J(E.calls), [['kmOff', 'u1'], ['setState', 'off']]);
  const until = Number(E.c.localStorage.getItem('km-nudge-snooze'));
  assert.ok(until >= t0 + 30 * 86400000 - 1000 && until <= Date.now() + 30 * 86400000 + 1000, '끈 뒤 30일은 첫 화면 띠를 안 띄운다');
  assert.equal(E.alerts.length, 1);
  assert.ok(E.alerts[0].startsWith('껐어요. 이제 보내지 않아요(이미 보낸 메시지는 카톡에 남아요).'),
    '끈 뒤 첫 문장은 설계 「② 설정」 그대로(T22 관문 ① 결과에 따라 뒤에 한 문장이 붙을 수 있다 — 그래서 startsWith)');
  E = kmjEnv({ offFail: true });
  await E.c.kmConfirmOff();
  assert.deepEqual(J(E.calls), [['kmOff', 'u1']], '실패하면 상태를 바꾸지 않는다');
  assert.equal(E.c.localStorage.getItem('km-nudge-snooze'), null);
  assert.deepEqual(E.alerts, ['잠시 뒤 다시 해 주세요']);
  E = kmjEnv({ user: null });
  await E.c.kmDoOff();
  assert.deepEqual([E.calls.length, E.alerts], [0, ['잠시 뒤 다시 해 주세요']]);
});

// ── 여기부터 Task 19 가 잇는다 ──
```

- [ ] **Step 2: 실패 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo
node --test tests/kakao-memo-front.test.cjs 2>&1 | grep -E "^# (pass|fail)"
```
기대: `# pass 3` · `# fail 3`(④ 「js/kakao-memo.js 가 없다」 · ⑤⑥ 은 빈 파일이라 `renderKmPanel` · `kmConfirmOff` 가 함수가 아니다).

- [ ] **Step 3: `js/kakao-memo.js` 를 Write 도구로 만든다**(역슬래시 없음 · 순수 구간은 `var`)

```js
// 💬 카톡으로 묵상 받기 — 연결 판 · 끄기 확인 판(2026-12-24 · 설계 docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md)
//
// 지연 파일이다(LAZY_JS.kakaoMemo — 첫 실행에 안 실린다 · app.js kmOpen(from) 이 받은 뒤 renderKmPanel(from) 을 부른다).
// 문(kakaoMemoOpen) · 사람별 상태 캐시(km-state::) · 자리 셋(묵상 창 · 설정 · 첫 화면 띠)은 app.js 에 있다 — 이 파일은 판 둘과 오류 글만.
// ⚠️ 맨 위 이름은 모두 km · KM_ · renderKm 으로 시작하고 app.js 의 이름(KM_KEY · KM_STATE_KEY · KM_NUDGE_KEY · kmCached · kmVisible · kmState ·
//    kmSlotShown · kmSetState · refreshKmState · kmOpen · kmMedHtml · kmSettingHtml · renderKmNudge · refreshKakaoMemoOpen)과 겹치지 않는다(tests/lazy-load.test.cjs).
// ⚠️ appConfirm · appAlert 의 글은 HTML 로 들어간다 — 글은 모두 kmEsc 를 거친다(고정 글도 · 서버 글자는 쓰지 않고 오류 코드로 KM_ERR 에서 고른다).
// ⚠️ 이 기능을 「알림」이라 부르지 않는다 — 연결 판에는 「알림 소리는 나지 않아요」가 꼭 있다(copy-truth · tests/kakao-memo-front.test.cjs ④).
// ⚠️ 카카오 「연결 끊기」 · 로그아웃을 부르지 않는다 — 끄기는 서버 kmOff(talk_message 동의 철회 + 우리 줄 삭제)뿐(교회 어드민 카카오 로그인 연결을 지킨다).
// 창 alert · confirm 을 쓰지 않는다(appAlert · appConfirm).

// ── 카톡 묵상 화면 — 순수 함수 (여기부터) ──
// 오류 코드 → 성도님께 보이는 말(설계서 「결과 · 오류 → 화면 문구」 kmStart 줄 · 확인 번호 잠김은 기도노트와 같은 글) · 표 밖은 retry
var KM_ERR = {
  closed: '지금은 연결할 수 없어요',
  'no-user': '지금은 연결할 수 없어요',
  guardian: '어린이·청소년 부서는 이 기능을 쓰지 않아요',
  'pin-needed': '교회 생활 확인 번호를 먼저 넣어 주세요. 이 단추를 다시 눌러 주세요.',
  'pin-locked': '오늘은 여기까지예요. 내일 다시 하시거나, 담당자에게 풀어 달라고 해 주세요.',
  'no-key': '준비 중이에요. 잠시 뒤 다시 해 주세요',
  retry: '잠시 뒤 다시 해 주세요'
};
var KM_AUTH_PREFIX = 'https://kauth.kakao.com/oauth/authorize?';   // 서버가 준 주소가 이것으로 시작할 때만 넘어간다
function kmEsc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function kmErrMsg(code) {
  var k = String(code == null ? '' : code);
  return Object.prototype.hasOwnProperty.call(KM_ERR, k) ? KM_ERR[k] : KM_ERR.retry;
}
// 연결 판 본문(appConfirm 의 msg — HTML) · ctx = { env, native, pc } — native = 아이폰 앱(사파리가 열린다) · pc = 컴퓨터
function kmPanelHtml(ctx) {
  var c = ctx || {};
  var tip = c.native ? '사파리가 열려요. 연결을 마치면 『앱으로 돌아가기』를 눌러 주세요.' : (c.pc ? '폰에서 하시면 더 쉬워요.' : '');
  return '<div class="km-panel">' +
    '<p>묵상이 준비된 날 새벽 5시 무렵, 오늘의 묵상 카드를 카카오톡 <b>「나와의 채팅」</b>으로 보내 드려요.</p>' +
    '<p>알림 소리는 나지 않아요. 카톡 「나와의 채팅」 방에서 보실 수 있어요.</p>' +
    '<p>카카오 화면이 나오면 동의해 주세요(전에 동의하신 분은 바로 돌아와요).</p>' +
    '<p>끄기는 앱 설정에서 언제든 할 수 있어요.</p>' +
    (tip ? '<p class="km-panel-tip">' + kmEsc(tip) + '</p>' : '') +
    '</div>';
}
// ── 카톡 묵상 화면 — 순수 함수 (여기까지) ──

var kmBusy = false;   // 두 번 눌림 막기(시작 · 끄기) — 카카오로 넘어갈 때는 3초 뒤 푼다(아이폰 앱은 사파리가 열리고 이 화면이 그대로 남는다)
function kmEnvNow() {
  try { return typeof pushEnv === 'function' ? String(pushEnv() || 'pc') : 'pc'; } catch (e) { return 'pc'; }
}
// 연결 판 — 꺼짐 · 끊김에서 연다. from(med · settings · nudge)은 판 글을 바꾸지 않는다(들어온 곳만 받아 둔다).
function renderKmPanel(from) {
  var env = kmEnvNow();
  return appConfirm(kmPanelHtml({ env: env, native: env === 'ios-app', pc: env === 'pc' }),
    { title: '💬 카톡으로 묵상 받기', okText: '카카오로 연결하기', cancelText: '닫기' })
    .then(function (yes) { if (yes) return kmDoStart(false); });
}
// 시작 — 서버가 확인 번호 · 문 · 어린 부서를 보고 카카오 동의 주소를 준다(state 는 서버가 암호화 — user_id 가 주소에 안 보인다).
//   pin-needed · pin-locked 면 기존 확인 번호 판(lifeEnter)을 거쳐 한 번만 다시(again) · closed 면 문 캐시를 새로 받는다.
function kmDoStart(again) {
  var u = typeof loadUser === 'function' ? loadUser() : null;
  if (!u || !u.user_id) return appAlert(kmEsc(kmErrMsg('no-user')));
  if (kmBusy) return Promise.resolve();
  kmBusy = true;
  return api.kmStart(u.user_id, kmEnvNow()).then(function (d) {
    var url = d && typeof d.url === 'string' ? d.url : '';
    if (url.indexOf(KM_AUTH_PREFIX) !== 0) { kmBusy = false; return appAlert(kmEsc(kmErrMsg('retry'))); }
    setTimeout(function () { kmBusy = false; }, 3000);
    location.href = url;   // 카카오 동의 화면(아이폰 앱은 사파리가 열린다) → 콜백 페이지 kakao/
  }, function (e) {
    kmBusy = false;
    var code = (e && e.message) || '';
    if ((code === 'pin-needed' || code === 'pin-locked') && !again && typeof lifeEnter === 'function') {
      return lifeEnter(function () { kmDoStart(true); });
    }
    if (code === 'closed' && typeof refreshKakaoMemoOpen === 'function') refreshKakaoMemoOpen();
    return appAlert(kmEsc(kmErrMsg(code)));
  });
}
// 끄기 확인 판(창 confirm 금지) — 「카카오 연결까지 지워요」라고 쓰지 않는다(서버는 동의 철회 + 우리 줄 삭제만 한다)
function kmConfirmOff() {
  return appConfirm(kmEsc('끄면 이제 카톡 「나와의 채팅」으로 묵상을 보내지 않아요. 교회 서버의 연결 정보도 바로 지워요.'),
    { title: '💬 카톡으로 묵상 받기 끄기', okText: '끄기', cancelText: '그대로 두기', danger: true })
    .then(function (yes) { if (yes) return kmDoOff(); });
}
function kmDoOff() {
  var u = typeof loadUser === 'function' ? loadUser() : null;
  if (!u || !u.user_id) return appAlert(kmEsc(kmErrMsg('retry')));
  if (kmBusy) return Promise.resolve();
  kmBusy = true;
  return api.kmOff(u.user_id).then(function () {
    kmBusy = false;
    try { localStorage.setItem(KM_NUDGE_KEY, String(Date.now() + 30 * 86400000)); } catch (e) {}   // 끈 뒤 30일은 첫 화면 띠를 안 띄운다
    if (typeof kmSetState === 'function') kmSetState('off');
    return appAlert(kmEsc('껐어요. 이제 보내지 않아요(이미 보낸 메시지는 카톡에 남아요).'));
  }, function () {
    kmBusy = false;
    return appAlert(kmEsc(kmErrMsg('retry')));
  });
}
```

- [ ] **Step 4: `tests/lazy-load.test.cjs` — 이름 겹침 목록에 한 파일**(Edit) — 찾을 글(하나뿐):

```js
'js/relay.js', 'js/offering-consent.js', 'js/pray-topics.js'])
```
바꿀 글:
```js
'js/relay.js', 'js/offering-consent.js', 'js/pray-topics.js', 'js/kakao-memo.js'])
```
(이 Task 에서 넣는다 — T17 에 넣으면 파일이 아직 없어 그 시험이 ENOENT 로 깨진다.)

- [ ] **Step 5: 통과 확인 + 이웃 + 문법**

```bash
cd C:/Projects/v2-wt/kakao-memo
node --test tests/kakao-memo-front.test.cjs 2>&1 | grep -E "^# (pass|fail)"
node --test tests/lazy-load.test.cjs tests/pt-front.test.cjs 2>&1 | grep -E "^# (pass|fail)"
node --check js/kakao-memo.js && echo "문법 통과"
```
기대: `# pass 6` · `# fail 0` / 이웃 `# fail 0`(이름 겹침 없음) / `문법 통과`(preflight [1] 도 js/*.js 로 이 파일을 본다).

- [ ] **Step 6: 경로를 하나씩 올리고 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo
git add -- js/kakao-memo.js
git add -- tests/kakao-memo-front.test.cjs
git add -- tests/lazy-load.test.cjs
git diff --cached --stat
git diff --cached -- tests/lazy-load.test.cjs
```
기대: 세 파일만 · lazy-load 는 한 줄 바뀜(`'js/kakao-memo.js'` 더함).

- [ ] **Step 7: 커밋**(Step 1 · 4 의 Edit 결과를 본 **다음 응답**에서)

```bash
cd C:/Projects/v2-wt/kakao-memo
git commit -m "feat(kakao-memo): js/kakao-memo.js — 카톡 묵상 연결 판 · 끄기 확인 판 · 오류 글

연결 판(설계서 문장 넷 · 알림 소리는 나지 않아요 · 아이폰 앱 사파리 줄 · PC 폰 줄) → kmStart → 카카오 동의 주소만.
확인 번호는 기존 판(lifeEnter)을 거쳐 한 번만 다시 · closed 면 문 캐시를 새로 받는다 · 글은 KM_ERR 고정 표 + kmEsc.
끄기 확인 판(appConfirm · 연결까지 지운다고 쓰지 않음) → kmOff → 띠 30일 접기 · 상태 off.
lazy-load 이름 겹침 목록에 js/kakao-memo.js.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD
```

---


## Task 19: 자리 셋 — 묵상 창 단추 · 설정 칸 · 첫 화면 띠 + `style.css`

**왜:** 연결 판으로 들어오는 길이 셋이다. ① 오늘의 묵상 창(「카톡·문자로 보내기」 아래) ② 설정(알림 칸 다음 · `isNativeApp` 갈래 **앞** — 웹 · 아이폰 앱 같은 자리 · A안 「알림」 묶음에 저절로 든다) ③ 첫 화면 띠(상태가 **확실히 꺼짐**일 때만 · ✕ 30일). 상태를 모르면 아무 단추도 그리지 않는다. 묵상 창 · 첫 화면 띠는 문이 열려 있을 때만(「받는 중」도 문이 닫히면 사실이 아닐 수 있다) — 설정 칸만은 연결한 분께 문과 상관없이 보여 끌 수 있게 한다(문이 닫혔으면 「다시 연결」 없이 「끄기」만). 안의 단추는 상태가 바뀌면 `kmSetState` 가 다시 그리므로 받이는 자리마다 하나(이벤트 위임).

**Files:**
- Modify: `app.js`
  - `kmOpen` 끝(T17) 바로 아래 — 찾을 글 `    else appAlert("카톡 묵상 화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요.");` + `  });` + `}`(세 줄 · 하나뿐) → `kmMedHtml()` · `kmSettingHtml(failed)` · `renderKmNudge()`
  - `renderSummary`(4113) — 찾을 글 `    <div id="store-nudge" hidden></div>`
  - `renderSummary`(4230) — 찾을 글 `  renderStoreNudge();   // 웹으로 오신 분께 스토어 앱 안내 한 줄(2026-10-09)`
  - `renderSettings`(6288-6289) — 찾을 글: 저녁 알림 칸을 닫는 줄 + `isNativeApp` 갈래 첫 줄(두 줄 · 하나뿐 — 글자는 Step 5)
  - `renderSettings`(6322) — 찾을 글 `  document.getElementById("test-push").addEventListener("click", () => { if (typeof testMyPush === "function") testMyPush(); });`
  - `SET_LABEL_ICON`(6345) — 찾을 글 `  "tts-rate-row": "speaker", "pushhour-row": "clock", "pushevening-row": "moon" };`
  - `showMeditationModal`(10514-10515) — 찾을 글 `#med-share` 줄 + `        <div class="med-actions">`(두 줄 · 하나뿐)
  - `showMeditationModal`(10571) — 찾을 글 `    const sBtn = wrap.querySelector("#med-sermon");   // 묵상 → 설교 요약으로 이동`
- Modify: `style.css` — 파일 끝에 구간 하나(`/* ── 💬 카톡으로 묵상 받기(2026-12-24 …` … `/* ── 💬 카톡으로 묵상 받기 (끝) ── */`)
- Modify: `tests/kakao-memo-front.test.cjs` — 찾을 글 `// ── 여기부터 Task 19 가 잇는다 ──`(T18 · 하나뿐) 자리에 ⑦⑧⑨

**Interfaces:**
- Consumes: `kmVisible()` · `kmState()` · `kmSlotShown()` · `kmOpen(from)` · `refreshKmState()` · `KM_NUDGE_KEY`(T17) · `kmConfirmOff()`(T18 · typeof 로 지킨다) · `withLazyJs` · `wireModalConfirm` 이 돌려준 `done()`(묵상 창 걷기) · `applySettingsA` 의 `blk(id)`(→ `.setting-block`) · `HA_ICON.message`(1113)
- Produces: `kmMedHtml()` · `kmSettingHtml(failed)` · `renderKmNudge()` · 자리 id `#km-med-slot` · `#med-km` · `#km-setting` · `#km-set-body` · `#km-set-on` · `#km-set-off` · `#km-nudge` · `#km-nudge-go` · `#km-nudge-x` · CSS `.km-med-btn` · `.km-med-on` · `.km-broken` · `.km-panel` · `.km-panel-tip` · `.km-set-*` · `.km-nudge*`

- [ ] **Step 1: 실패하는 시험 — ⑦⑧⑨ 를 표지 자리에**(Edit) — 찾을 글 `// ── 여기부터 Task 19 가 잇는다 ──` → 바꿀 글: 아래 블록 전체

```js
// ── 자리 셋 · CSS(T19) ──
test('⑦ 자리 셋 그리기 — 묵상 창 · 설정 칸 · 첫 화면 띠(모르면 안 그림 · 문 · 어린 부서 · 접기)', () => {
  const draw = (o) => {
    const E = kmCtx(o, ['kmMedHtml', 'kmSettingHtml', 'renderKmNudge']);
    const h = {};
    const mk = (id) => ({ id, hidden: true, innerHTML: '', addEventListener: (t, f) => { h[id] = f; } });
    for (const id of ['km-nudge', 'km-nudge-go', 'km-nudge-x']) E.els[id] = mk(id);
    E.c.renderKmNudge();
    return { E, h, med: E.c.kmMedHtml(), set: E.c.kmSettingHtml(), setFail: E.c.kmSettingHtml(true), nudge: E.els['km-nudge'] };
  };
  const ON = { 'kakaoMemoOpen:v1': 'on' };
  const withState = (s, base) => Object.assign({ 'km-state::u1': s }, base || {});
  // 모름 — 아무 단추도 없다(잘못된 「꺼짐」 안내를 하지 않게)
  let D = draw({ ls: ON });
  assert.equal(D.med, '');
  assert.match(D.set, /<div class="km-set-state">확인하는 중이에요…<\/div><div class="km-set-line">/);
  assert.match(D.setFail, /지금은 확인할 수 없어요\. 잠시 뒤 다시 열어 주세요/);
  assert.equal(D.nudge.hidden, true);
  // 꺼짐 — 묵상 창 단추 · 설정 「켜기」 · 첫 화면 띠
  D = draw({ ls: withState('off', ON) });
  assert.equal(D.med, '<button class="km-med-btn" id="med-km">💬 카톡으로 매일 받기</button>');
  assert.match(D.set, /<div class="km-set-state">꺼져 있어요<\/div><div class="km-set-btns"><button class="km-set-btn" id="km-set-on">켜기<\/button><\/div>/);
  assert.equal(D.nudge.hidden, false);
  assert.match(D.nudge.innerHTML, /💬[\s\S]*오늘의 묵상을 카톡으로 받아 보세요[\s\S]*id="km-nudge-go">받기<[\s\S]*id="km-nudge-x" aria-label="30일 동안 안 보기">✕</);
  const opened = [];
  D.E.c.renderKmPanel = (from) => { opened.push(from); };
  D.h['km-nudge-go']();
  assert.deepEqual(opened, ['nudge'], '띠 「받기」 → 연결 판');
  const t0 = Date.now();
  D.h['km-nudge-x']();
  assert.equal(D.nudge.hidden, true);
  assert.ok(Number(D.E.c.localStorage.getItem('km-nudge-snooze')) >= t0 + 30 * 86400000 - 1000, '✕ — 30일 접기');
  D.E.c.renderKmNudge();
  assert.equal(D.nudge.hidden, true, '접은 동안은 다시 그려도 안 보인다');
  D = draw({ ls: Object.assign(withState('off', ON), { 'km-nudge-snooze': String(Date.now() - 1000) }) });
  assert.equal(D.nudge.hidden, false, '접기가 끝나면 다시');
  // 켜짐
  D = draw({ ls: withState('on', ON) });
  assert.equal(D.med, '<div class="km-med-on">✓ 카톡으로 받는 중</div>');
  assert.match(D.set, /<div class="km-set-state">켜져 있어요<\/div><div class="km-set-btns"><button class="km-set-btn km-set-off" id="km-set-off">끄기<\/button><\/div>/);
  assert.equal(D.nudge.hidden, true, '연결하면 띠는 사라진다');
  // 끊김
  D = draw({ ls: withState('broken', ON) });
  assert.equal(D.med, '<button class="km-med-btn km-broken" id="med-km">카톡 연결이 끊겼어요 · 다시 연결</button>');
  assert.match(D.set, /<div class="km-set-state km-broken">카톡 연결이 끊겼어요<\/div><div class="km-set-btns"><button class="km-set-btn" id="km-set-on">다시 연결<\/button><button class="km-set-btn km-set-off" id="km-set-off">끄기<\/button><\/div>/);
  assert.equal(D.nudge.hidden, true);
  // 문 닫힘 — 연결한 분은 설정에서 끄기만 · 묵상 창 · 띠 없음
  D = draw({ ls: withState('on') });
  assert.equal(D.med, '', '문이 닫히면 「받는 중」도 그리지 않는다');
  assert.match(D.set, /<div class="km-set-state">연결돼 있어요<\/div>[\s\S]*id="km-set-off"/);
  assert.doesNotMatch(D.set, /km-set-on/);
  D = draw({ ls: withState('broken') });
  assert.doesNotMatch(D.set, /km-set-on/, '문이 닫혔으면 「다시 연결」 없음(서버가 closed)');
  assert.match(D.set, /id="km-set-off"/);
  assert.equal(draw({ ls: withState('off') }).nudge.hidden, true);
  // 어린 부서 — 문이 열려도 없다
  D = draw({ ls: withState('off', ON), user: { user_id: 'u1', name: '가', kid: true } });
  assert.deepEqual([D.med, D.nudge.hidden], ['', true]);
  assert.doesNotMatch(D.set, /km-set-on/);
  // 설정 한 줄 · copy-truth
  for (const s of ['on', 'off', 'broken', '']) {
    const x = draw({ ls: s ? withState(s, ON) : ON });
    assert.ok(x.set.includes('<div class="km-set-line">새벽 5시 무렵 · 나와의 채팅 · 알림 소리 없음</div>'), s);
    const all = x.med + x.set + x.setFail + x.nudge.innerHTML;
    for (const w of BAN) assert.ok(!all.includes(w), '금지 낱말: ' + w);
    assert.doesNotMatch(all, /알림(?! 소리)/, '이 기능을 「알림」이라 부르지 않는다');
  }
});

test('⑧ 자리 셋 배선 — 첫 화면 자리 · 설정 칸(저녁 칸 다음 · isNativeApp 앞) · 묵상 창(#med-share 다음) · 받이 · SET_LABEL_ICON', () => {
  const RS = fnSrc('renderSummary');
  assert.match(RS, /<div id="store-nudge" hidden><\/div>\n\s*<div id="km-nudge" hidden><\/div>\n\s*<button class="todo-go/, '#store-nudge 다음 · .todo-go 앞');
  assert.match(RS, /renderStoreNudge\(\);[^\n]*\n\s*renderKmNudge\(\);/, 'renderStoreNudge 옆에서 채운다');
  const ST = fnSrc('renderSettings');
  assert.match(ST, /id="pushevening-msg"[\s\S]*?` : ""\}\n\s*\$\{kmSlotShown\(\) \? `\n\s*<div class="setting-block" id="km-setting">\n\s*<div class="setting-label">💬 카톡으로 묵상 받기<\/div>\n\s*<div id="km-set-body">\$\{kmSettingHtml\(\)\}<\/div>\n\s*<\/div>\n\s*` : ""\}\n\s*\$\{\(typeof isNativeApp === "function" && isNativeApp\(\)\) \? `/,
    '설정 칸 — 저녁 알림 칸 다음 · isNativeApp 갈래 앞(웹 · 아이폰 앱 같은 자리)');
  const iT = ST.indexOf('document.getElementById("test-push").addEventListener("click"'), iK = ST.indexOf('document.getElementById("km-set-body")?.addEventListener("click"');
  assert.ok(iT > 0 && iK > iT, '설정 받이 — 칸 하나에 받이 하나(안의 단추는 다시 그려진다)');
  const kSet = ST.slice(iK, iK + 1400);
  assert.match(kSet, /if \(b\.id === "km-set-on"\) kmOpen\("settings"\);/);
  assert.match(kSet, /else if \(b\.id === "km-set-off"\) withLazyJs\("kakaoMemo", \(\) => \{\n\s*if \(typeof kmConfirmOff === "function"\) kmConfirmOff\(\);/);
  assert.match(kSet, /if \(document\.getElementById\("km-setting"\)\) refreshKmState\(\)\.then\(\(s\) => \{/, '설정을 열 때 상태를 새로 받는다');
  assert.match(APP, /\n  "tts-rate-row": "speaker", "pushhour-row": "clock", "pushevening-row": "moon", "km-set-body": "message" \};/, 'A안 — 칸 제목 선 아이콘');
  assert.match(APP, /\n  message: "M/, 'HA_ICON 에 message 가 있어야 한다');
  const MM = fnSrc('showMeditationModal');
  assert.match(MM, /id="med-share">[^\n]*\n\s*<div id="km-med-slot">\$\{kmMedHtml\(\)\}<\/div>\n\s*<div class="med-actions">/, '묵상 창 — #med-share 다음 · med-actions 앞');
  const iS = MM.indexOf('const kmSlot = wrap.querySelector("#km-med-slot");'), iB = MM.indexOf('const sBtn = wrap.querySelector("#med-sermon");');
  assert.ok(iS > 0 && iB > iS, '묵상 창 받이 — 요약 단추 받이 앞');
  const kMed = MM.slice(iS, iB);
  assert.match(kMed, /closest\("#med-km"\)/);
  assert.match(kMed, /b\.disabled = true;\n\s*done\(\);\n\s*setTimeout\(\(\) => kmOpen\("med"\), 260\);/, '이 창을 먼저 걷고 판을 연다(📤 보내기와 같은 까닭)');
  assert.match(kMed, /\n\s*refreshKmState\(\);/, '묵상 창을 열 때 상태를 새로 받는다');
});

test('⑨ style.css — .km-* 구간 · 새 글자색의 .dark 짝 · 첫 화면 차례 · 빈 자리 숨김', () => {
  const CSS = read('style.css');
  const a = CSS.indexOf('/* ── 💬 카톡으로 묵상 받기('), b = CSS.indexOf('/* ── 💬 카톡으로 묵상 받기 (끝) ── */');
  assert.ok(a >= 0 && b > a, 'style.css 의 카톡 묵상 구간 표식');
  const sec = CSS.slice(a, b);
  for (const s of ['.km-panel', '.km-med-on', '.km-broken', '.km-nudge', '.km-set-']) assert.ok(sec.includes(s), s);
  assert.ok(sec.includes('#km-med-slot:empty { display: none; }'), '상태를 모르면 묵상 창에 빈 틈을 남기지 않는다');
  assert.ok(sec.includes('.home-b .summary-card > #km-nudge { order: 4; }'), '첫 화면 B안 — #store-nudge 와 같은 차례');
  const rules = [...sec.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));
  const darkSels = new Set(rules.filter((r) => /^\.dark /.test(r.sel)).flatMap((r) => r.sel.split(',').map((s) => s.trim().replace(/^\.dark /, ''))));
  let n = 0;
  for (const r of rules) {
    if (/^\.dark /.test(r.sel)) continue;
    if (!/(^|;|\s)color:\s*(#|var\(--(navy|gold|green|error|white)\))/.test(r.body)) continue;
    for (const s of r.sel.split(',').map((x) => x.trim())) { assert.ok(darkSels.has(s), s + ' — 새 글자색에 .dark 짝이 없다(CLAUDE.md)'); n++; }
  }
  assert.ok(n >= 8, '글자색 규칙을 못 읽었다(' + n + ') — 이 시험이 낡았다');
});
```

- [ ] **Step 2: 실패 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo
node --test tests/kakao-memo-front.test.cjs 2>&1 | grep -E "^# (pass|fail)"
```
기대: `# pass 6` · `# fail 3`(⑦ 「kmMedHtml 를 app.js 에서 못 찾았다」 · ⑧ 템플릿 줄 없음 · ⑨ 구간 표식 없음).

- [ ] **Step 3: app.js — 그리는 함수 셋을 `kmOpen` 아래에**(Edit) — 찾을 글(하나뿐 · 세 줄):

```js
    else appAlert("카톡 묵상 화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요.");
  });
}
```
바꿀 글:
```js
    else appAlert("카톡 묵상 화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요.");
  });
}
// 💬 자리 셋 — 상태(kmState)를 모르면 아무 단추도 그리지 않는다(잘못된 「꺼짐」 안내를 하지 않게) · 글은 모두 고정 글(서버 글자 없음).
//   ① 묵상 창 #km-med-slot(kmMedHtml) ② 설정 #km-set-body(kmSettingHtml) ③ 첫 화면 띠 #km-nudge(renderKmNudge). 상태가 바뀌면 kmSetState 가 보이는 자리를 다시 그린다.
//   ⚠️ 이 기능을 「알림」이라 부르지 않는다(「알림 소리 없음」만 — tests/kakao-memo-front.test.cjs ⑦).
function kmMedHtml() {   // ① 묵상 창 — 문이 열려 있을 때만(닫혔으면 「받는 중」도 사실이 아닐 수 있다)
  if (!kmVisible()) return "";
  const s = kmState();
  if (s === "on") return `<div class="km-med-on">✓ 카톡으로 받는 중</div>`;
  if (s === "off") return `<button class="km-med-btn" id="med-km">💬 카톡으로 매일 받기</button>`;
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
    `<div class="km-set-line">새벽 5시 무렵 · 나와의 채팅 · 알림 소리 없음</div>`;
}
function renderKmNudge() {   // ③ 첫 화면 띠 — 상태가 확실히 꺼짐 · 문이 열림 · 접기 안 함일 때만(renderSummary 끝 · kmSetState)
  const el = document.getElementById("km-nudge");
  if (!el) return;
  let snoozed = false;
  try { const t = Number(localStorage.getItem(KM_NUDGE_KEY) || 0); snoozed = !!t && Date.now() < t; } catch (e) {}
  if (kmState() !== "off" || !kmVisible() || snoozed) { el.hidden = true; el.innerHTML = ""; return; }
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
```

- [ ] **Step 4: app.js — 첫 화면 자리 둘**(Edit 두 번)

찾을 글(하나뿐):
```js
    <div id="store-nudge" hidden></div>
```
바꿀 글:
```js
    <div id="store-nudge" hidden></div>
    <div id="km-nudge" hidden></div>
```
찾을 글(하나뿐):
```js
  renderStoreNudge();   // 웹으로 오신 분께 스토어 앱 안내 한 줄(2026-10-09)
```
바꿀 글:
```js
  renderStoreNudge();   // 웹으로 오신 분께 스토어 앱 안내 한 줄(2026-10-09)
  renderKmNudge();   // 💬 카톡으로 묵상 받기 띠(2026-12-24) — 상태가 확실히 꺼짐 · 문 열림 · 접기 안 함일 때만(자리는 T20 에서 격자 첫 화면을 보고 확정)
```

- [ ] **Step 5: app.js — 설정 칸 · 받이 · 제목 아이콘**(Edit 세 번)

찾을 글(하나뿐 · 두 줄 — 저녁 칸 끝과 isNativeApp 갈래 첫 줄):
```js
        ` : ""}
        ${(typeof isNativeApp === "function" && isNativeApp()) ? `
```
바꿀 글:
```js
        ` : ""}
        ${kmSlotShown() ? `
        <div class="setting-block" id="km-setting">
          <div class="setting-label">💬 카톡으로 묵상 받기</div>
          <div id="km-set-body">${kmSettingHtml()}</div>
        </div>
        ` : ""}
        ${(typeof isNativeApp === "function" && isNativeApp()) ? `
```
찾을 글(하나뿐):
```js
  document.getElementById("test-push").addEventListener("click", () => { if (typeof testMyPush === "function") testMyPush(); });
```
바꿀 글:
```js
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
  if (document.getElementById("km-setting")) refreshKmState().then((s) => {   // 설정을 열 때 새로 받는다 · 끝내 모르면 「확인할 수 없어요」
    const body = document.getElementById("km-set-body");
    if (!s && body) body.innerHTML = kmSettingHtml(true);
  });
```
찾을 글(하나뿐):
```js
  "tts-rate-row": "speaker", "pushhour-row": "clock", "pushevening-row": "moon" };
```
바꿀 글:
```js
  "tts-rate-row": "speaker", "pushhour-row": "clock", "pushevening-row": "moon", "km-set-body": "message" };
```

- [ ] **Step 6: app.js — 묵상 창 자리 · 받이**(Edit 두 번)

찾을 글(하나뿐 · 두 줄):
```js
        ${sermon && medShareVisible() ? `<button class="pr-share" id="med-share">${haSvg("share", "pra-ic")}카톡·문자로 보내기</button>` : ""}
        <div class="med-actions">
```
바꿀 글:
```js
        ${sermon && medShareVisible() ? `<button class="pr-share" id="med-share">${haSvg("share", "pra-ic")}카톡·문자로 보내기</button>` : ""}
        <div id="km-med-slot">${kmMedHtml()}</div>
        <div class="med-actions">
```
찾을 글(하나뿐):
```js
    const sBtn = wrap.querySelector("#med-sermon");   // 묵상 → 설교 요약으로 이동
```
바꿀 글:
```js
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
      refreshKmState();
    }
    const sBtn = wrap.querySelector("#med-sermon");   // 묵상 → 설교 요약으로 이동
```

- [ ] **Step 7: style.css — 파일 끝에 구간 하나**(역슬래시가 없어 heredoc 으로 붙인다 · 앞에 빈 줄)

```bash
cd C:/Projects/v2-wt/kakao-memo
tail -c 200 style.css | tail -2
cat >> style.css <<'EOF'

/* ── 💬 카톡으로 묵상 받기(2026-12-24 · docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md) ──────────
   ① 묵상 창 #km-med-slot(꺼짐 · 끊김 단추 / 켜짐 작은 글씨 — app.js kmMedHtml) ② 설정 #km-setting(kmSettingHtml) ③ 첫 화면 띠 #km-nudge(renderKmNudge · store-nudge 꼴)
   · 연결 판 .km-panel(js/kakao-memo.js kmPanelHtml — appConfirm 안). 새 글자색은 .dark 짝을 함께 둔다(CLAUDE.md · tests/kakao-memo-front.test.cjs ⑨). */
#km-med-slot:empty { display: none; }
#km-med-slot { margin: 12px 0 2px; }
.km-med-btn { display: block; width: 100%; min-height: 48px; padding: 12px 14px; border: 1.5px solid #e9cf7a; border-radius: 12px;
  background: #fff8e1; color: #3b2f0b; font-size: 16px; font-weight: 700; font-family: inherit; line-height: 1.4; cursor: pointer; word-break: keep-all; }
.km-med-btn.km-broken { background: #fdf1f0; border-color: #e8b4ae; color: #a8321f; }
.km-med-btn:disabled { opacity: .6; cursor: default; }
.km-med-on { padding: 2px 0; text-align: center; font-size: 13px; color: #2f6b4f; }
.dark .km-med-btn { background: #2e2710; border-color: #6b5a1c; color: #f3dc8a; }
.dark .km-med-btn.km-broken { background: #3a1d1a; border-color: #6b3530; color: #f2a59c; }
.dark .km-med-on { color: #8fd6ab; }
.km-panel p { margin: 0 0 10px; line-height: 1.65; text-align: left; word-break: keep-all; }
.km-panel p:last-child { margin-bottom: 0; }
.km-panel-tip { padding: 8px 10px; border-radius: 10px; background: #f3f0ea; color: #5b4a1f; font-size: 14px; }
.dark .km-panel-tip { background: #232c3f; color: #e8d49a; }
.km-set-state { margin: 2px 0 8px; font-size: 15px; font-weight: 700; color: var(--navy); }
.km-set-state.km-broken { color: var(--error); }
.dark .km-set-state { color: #cdd9f2; }
.dark .km-set-state.km-broken { color: #f2a59c; }
.km-set-btns { display: flex; gap: 8px; margin-bottom: 8px; }
.km-set-btn { flex: 1; min-height: 44px; padding: 0 12px; border: 1.5px solid var(--border); border-radius: 12px; background: #fff; color: var(--navy);
  font-size: 15px; font-weight: 700; font-family: inherit; cursor: pointer; }
.km-set-btn.km-set-off { color: #6b7280; }
.dark .km-set-btn { background: #1b2233; border-color: #33405a; color: #cdd9f2; }
.dark .km-set-btn.km-set-off { color: #9aa6ba; }
.km-set-line { font-size: 13px; color: var(--gray); word-break: keep-all; }
.km-nudge { display: flex; align-items: center; gap: 10px; margin: 10px 0 4px; padding: 10px 12px; text-align: left;
  background: #fff; border: 1px solid var(--border); border-radius: 14px; }
.km-nudge .km-nudge-ic { font-size: 22px; line-height: 1; }
.km-nudge .km-nudge-tx { flex: 1; font-size: 15px; color: var(--navy); word-break: keep-all; }
.km-nudge .km-nudge-go { flex: none; padding: 9px 14px; border: 0; border-radius: 10px; background: var(--navy); color: #fff;
  font-size: 15px; font-weight: 700; font-family: inherit; cursor: pointer; }
.km-nudge .km-nudge-x { flex: none; width: 36px; height: 36px; border: 0; background: transparent; color: #6b7280; font-size: 18px; cursor: pointer; }
.dark .km-nudge { background: #151d2b; border-color: #2f3d55; }
.dark .km-nudge .km-nudge-tx { color: #cdd9f2; }
.dark .km-nudge .km-nudge-go { background: #cdd9f2; color: #0f1218; }
.dark .km-nudge .km-nudge-x { color: #9aa6ba; }
.home-b .summary-card > #km-nudge { order: 4; }
html[data-fs="xl"] .km-nudge { flex-wrap: wrap; }
html[data-fs="xl"] .km-nudge .km-nudge-tx { flex-basis: calc(100% - 80px); }
/* ── 💬 카톡으로 묵상 받기 (끝) ── */
EOF
tail -3 style.css
```
기대: 첫 `tail` 이 파일 끝 줄을 보여 준다(마지막 줄이 줄바꿈 없이 끝났어도 heredoc 첫 빈 줄이 이어 붙음을 막는다) · 마지막 `tail` 이 `/* ── 💬 카톡으로 묵상 받기 (끝) ── */` 로 끝난다. 작업 트리의 style.css 는 CRLF 라 붙인 44줄만 LF 가 된다(섞임) — `git diff`/`git add` 가 `LF will be replaced by CRLF` 경고를 낼 수 있으나 무시한다(core.autocrlf=true 로 저장소에는 모두 LF 로 들어가고 diff 는 더한 44줄뿐 · 검증함).

- [ ] **Step 8: 통과 확인 + 이웃 + 문법**

```bash
cd C:/Projects/v2-wt/kakao-memo
node --test tests/kakao-memo-front.test.cjs 2>&1 | grep -E "^# (pass|fail)"
node --test tests/pray-share.test.cjs tests/med-look.test.cjs tests/home-groups.test.cjs tests/store-review.test.cjs tests/lazy-load.test.cjs tests/pt-front.test.cjs tests/relay-front.test.cjs tests/offering-consent-front.test.cjs 2>&1 | grep -E "^# (pass|fail)"
node --check app.js && echo "문법 통과"
```
기대: `# pass 9` · `# fail 0` / 이웃 `# fail 0`(pray-share 가 보는 `#med-share` 줄 · mShare 받이는 그대로) / `문법 통과`.

- [ ] **Step 9: 경로를 하나씩 올리고 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo
git add -- app.js
git add -- style.css
git add -- tests/kakao-memo-front.test.cjs
git diff --cached --stat
git diff --cached -- app.js | grep -E "^-[^-]"
```
기대: 세 파일만 · app.js 에서 빠진 줄은 `SET_LABEL_ICON` 둘째 줄 하나뿐(나머지는 모두 더한 줄) · style.css 는 끝에 더한 줄만.

- [ ] **Step 10: 커밋**(Step 1 · 3~6 의 Edit 결과를 본 **다음 응답**에서)

```bash
cd C:/Projects/v2-wt/kakao-memo
git commit -m "feat(kakao-memo): 카톡 묵상 자리 셋 — 묵상 창 단추 · 설정 칸 · 첫 화면 띠 + CSS

상태를 모르면 단추 없음 · 묵상 창 · 띠는 문이 열려 있을 때만 · 설정 칸은 연결한 분께 늘(문이 닫혔으면 끄기만).
설정: 저녁 칸 다음 · isNativeApp 앞(A안 알림 묶음) · 열 때 상태를 새로 받고 끝내 모르면 「확인할 수 없어요」.
묵상 창: #med-share 다음 · 창을 먼저 걷고 판 · 띠: 확실히 꺼짐일 때만 · ✕ 30일.
style.css .km-* + .dark 짝 · .home-b 차례 4(store-nudge 와 같다).

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD
```

---


## Task 20: 화면 점검 — screen-sweep 단계 · localhost 한 바퀴 · 첫 화면 띠 자리 확정

**왜:** T16~T19 는 시험이 글자와 차례만 본다. 실제 그림(큰 글씨 · 어두운 모드 · 320px · 앱 모드의 상태바)은 `tools/screen-sweep.py` 가 잰다. 카톡 묵상 자리 셋(설정 칸 · 묵상 창 단추 · 첫 화면 띠) · 연결 판 · 끄기 확인 판 · 콜백 페이지를 단계로 더하고 localhost(= 개발 DB)에서 한 바퀴 돈다. 첫 화면 띠 자리는 1월 1일부터 열리는 격자 첫 화면(`HOME_GRID_FROM`)과 지금 한 줄 첫 화면 두 사진을 보고 친구가 정한다(이름표 「자리 ③」).

**Files:**
- Modify: `tools/screen-sweep.py`
  - 찾을 글 `# (이름, [동작 JS…]) — 각 단계는 첫 화면에서 새로 시작한다(HOME). "NOHOME" 이면 바로 앞 화면에 이어 간다.`(하나뿐) **앞**에 로더 셋 `_KM_LOAD` · `_KM_MED` · `_KM_HOME`
  - 찾을 글 `    ("P1-privacy-page", ["GOTO privacy/"]),`(하나뿐) **앞**에 단계 여덟
- Scratch(커밋 안 함): `$SP/km-sweep/`(사진 · `results.json`)

**Interfaces:**
- Consumes: `KM_KEY = "kakaoMemoOpen:v1"` · `KM_STATE_KEY = "km-state::"` · `KM_NUDGE_KEY = "km-nudge-snooze"` · `kmOpen(from)`(T17) · `LAZY_JS.kakaoMemo` · `loadLazyJs("kakaoMemo")` · `api.kmStatus` · `api.kmStart` · `api.kmOff`(T17) · `kmConfirmOff()`(T18) · `#km-setting` · `#km-set-off` · `#km-med-slot` · `#med-km` · `#km-nudge` · `.km-nudge` · `.km-panel`(T19) · 콜백 `kakao/`(T16 · `KMCB_RESULT`) · 기존 `showMeditationModal(items, startIdx, verse, sermon, showTabs, usingPrev, extra)` · `#open-settings` · `HOME_GRID_KEY = "home-grid:v1"`("1" 격자 · "0" 한 줄) · screen-sweep 의 `clk(sel)` · `NOBTN` · `GOTO`
- Produces: 화면 점검 단계 `60-km-settings` · `61-km-med` · `62-km-nudge` · `62b-km-nudge-list` · `63-km-panel` · `64-km-off` · `P4-kakao-cb` · `P5-kakao-cb-reload` · 첫 화면 띠 자리 결정(👤 친구 — 커밋 글에 한 줄)

**지키는 것:** 로더는 `api.kmStatus` · `kmStart` · `kmOff` 를 **가짜로 바꿔 끼운다** — 개발 api 도 카카오도 부르지 않는다(`kmStart` 는 늘 실패로 돌려 카카오 주소로 넘어갈 길이 없다). 문은 그 브라우저의 `localStorage` 에서만 연다(app_config 는 손대지 않는다). user_id 는 개발 DB 로그인(시험 회원 「화면점검」 · 믿음-99 — 스킬 `screen-check`)이 만든다 — 없으면 지어내지 않고 단계 실패(`NOBTN`)로 남긴다. 콜백 단계 P4 만 개발 api `kmFinish` 를 조건마다 **한 번**(여덟 조건 = 여덟 번 · P5 는 주소에 code 가 없어 안 부른다) 부른다 — 지금(T21 전)은 개발에 카카오 REST 키 · 클라이언트 시크릿이 없어 맨 앞에서 `no-key`, T21 뒤에 다시 돌리면 state 가 `sweep` 이라 `bad-state` 로 돌아온다(어느 쪽이든 카카오 토큰 교환 · DB 쓰기 앞에서 멈춘다 · 구역 C `kmFinish` 차례 — T11 은 `no-key` 를 맨 앞에서 본다).

- [ ] **Step 1: 로더 셋**(Edit) — 찾을 글(하나뿐):

```python
# (이름, [동작 JS…]) — 각 단계는 첫 화면에서 새로 시작한다(HOME). "NOHOME" 이면 바로 앞 화면에 이어 간다.
```

바꿀 글:

```python
# 💬 카톡으로 묵상 받기(2026-12-24) — 문을 이 브라우저에서만 열고(kakaoMemoOpen:v1 = on) 연결 상태를 지어낸 값(on · off · broken)으로 바꿔 끼운다.
#   api.kmStatus · kmStart · kmOff 를 가짜로 — 개발 api 도 카카오도 부르지 않는다(kmStart 는 늘 실패 → 카카오 주소로 넘어가지 않는다).
#   상태 칸 km-state:: 에도 같은 값을 미리 넣어 첫 그림부터 그 상태로 · 앞 단계가 남긴 창(daily-message · app-modal)과 격자 고정(home-grid:v1)은 걷는다.
#   user_id 는 개발 DB 로그인(「화면점검」)이 만든다 — 없으면 지어내지 않고 단계 실패(NOBTN)로 남긴다.
_KM_LOAD = ("if (typeof LAZY_JS !== 'object' || !LAZY_JS.kakaoMemo) throw new Error('NOBTN LAZY_JS.kakaoMemo'); await loadLazyJs('kakaoMemo'); "
            "var _u=loadUser(); if(!_u || !_u.user_id) throw new Error('NOBTN user_id(개발 DB 로그인 — 화면점검 회원)'); "
            "['daily-message','app-modal'].forEach(function(id){ var m=document.getElementById(id); if(m) m.remove(); }); "
            "localStorage.setItem('kakaoMemoOpen:v1','on'); localStorage.removeItem('km-nudge-snooze'); localStorage.removeItem('home-grid:v1'); "
            "api.kmStatus=function(){ return Promise.resolve({ok:true, link:'%(link)s'}); }; "
            "api.kmStart=function(){ return Promise.reject(new Error('retry')); }; "
            "api.kmOff=function(){ return Promise.resolve({ok:true}); }; "
            "localStorage.setItem('km-state::'+_u.user_id,'%(link)s'); ")
# 오늘의 묵상 창 — 지어낸 묵상 한 편(설교 칸이 있어야 보내기 줄 · 카톡 자리가 그려진다)
_KM_MED = ("showMeditationModal([{heading:'화면 점검 묵상', message:'지어낸 묵상 글이에요. 화면 점검에만 씁니다.', question:'오늘 하루 무엇에 감사할까요?'}], 0, "
           "{no:1, refShort:'요 3:16', refFull:'요한복음 3장 16절'}, {title:'화면 점검 설교', preacher:'', date:''}, false, false, {}); "
           "await new Promise(function(r){ setTimeout(r, 500); }); "
           "var s=document.querySelector('#km-med-slot #med-km'); if(!s) throw new Error('NOBTN #km-med-slot #med-km'); s.scrollIntoView({block:'center'});")
# 첫 화면을 격자(1) · 한 줄(0)로 고정해 다시 그린다 — 띠가 그려졌는지만 보고(숨김 · 자리는 사진으로 판단) 맨 위에서 찍는다
_KM_HOME = ("localStorage.setItem('home-grid:v1','%(grid)s'); renderSummary(); window.scrollTo(0,0); "
            "if(!document.querySelector('#km-nudge .km-nudge')) throw new Error('NOBTN #km-nudge .km-nudge');")


# (이름, [동작 JS…]) — 각 단계는 첫 화면에서 새로 시작한다(HOME). "NOHOME" 이면 바로 앞 화면에 이어 간다.
```

`_KM_MED` · `_KM_HOME` 은 `_KM_LOAD` 뒤에 붙여 쓰는 내부 이름이다(머리 「구역에서 더한 이름」 screen-sweep 줄). `%(link)s` · `%(grid)s` 말고는 `%` 가 없다(파이썬 `%` 꼴이 깨지지 않게).

- [ ] **Step 2: 단계 여덟**(Edit) — 찾을 글(하나뿐):

```python
    ("P1-privacy-page", ["GOTO privacy/"]),
```

바꿀 글:

```python
    # 💬 카톡으로 묵상 받기(2026-12-24) — 설정 칸(끊김: 「다시 연결」 · 「끄기」 둘) · 묵상 창 단추 · 첫 화면 띠(격자 · 한 줄) · 연결 판 · 끄기 확인 판
    ("60-km-settings", [_KM_LOAD % {"link": "broken"}, clk("#open-settings"),
                        "var b=document.getElementById('km-setting'); if(!b) throw new Error('NOBTN #km-setting'); b.scrollIntoView({block:'center'});"]),
    ("61-km-med", [_KM_LOAD % {"link": "off"}, _KM_MED]),
    ("62-km-nudge", [_KM_LOAD % {"link": "off"}, _KM_HOME % {"grid": "1"}]),        # 1월 1일부터의 격자 첫 화면 — 띠 자리 결정용
    ("62b-km-nudge-list", [_KM_LOAD % {"link": "off"}, _KM_HOME % {"grid": "0"}]),  # 지금의 한 줄 첫 화면
    ("63-km-panel", [_KM_LOAD % {"link": "off"},
                     "kmOpen('settings'); await new Promise(function(r){ setTimeout(r, 400); }); if(!document.querySelector('#app-modal .km-panel')) throw new Error('NOBTN #app-modal .km-panel');"]),
    ("64-km-off", [_KM_LOAD % {"link": "on"}, clk("#open-settings"),
                   "var b=document.getElementById('km-set-off'); if(!b) throw new Error('NOBTN #km-set-off'); b.scrollIntoView({block:'center'}); b.click(); "
                   "await new Promise(function(r){ setTimeout(r, 400); }); if(!document.getElementById('app-modal')) throw new Error('NOBTN #app-modal(끄기 확인)');"]),
    ("P4-kakao-cb", ["GOTO kakao/?code=sweep&state=sweep"]),   # 콜백 — 개발 api kmFinish 한 번(카카오 키가 없으면 no-key · 있으면 bad-state · 카카오 · DB 안 감)
    ("P5-kakao-cb-reload", ["GOTO kakao/"]),                   # 새로고침 꼴 — 주소에 code 가 없으면 보내지 않고 남겨 둔 결과만 다시
    ("P1-privacy-page", ["GOTO privacy/"]),
```

이름 앞 번호 `60`~`64` 는 기도노트 단계(`60-pray-topics-prayer` …)와 겹치지만 이름 글자는 모두 다르다 — 단계는 이름 글자로 고르고 차례는 `STEPS` 순서라 상관없다. 이름은 이름표 그대로 둔다.

- [ ] **Step 3: 문법 + 단계 이름 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo
python -c "import ast,sys; ast.parse(open('tools/screen-sweep.py',encoding='utf-8').read()); print('ast ok')"
python -c "import re; s=open('tools/screen-sweep.py',encoding='utf-8').read(); n=re.findall(r'^    \(\"([0-9A-Za-z-]+)\"', s, re.M); d=[x for x in set(n) if n.count(x)>1]; print(len(n), 'steps · dup', d); print([x for x in n if 'km' in x or 'kakao' in x])"
```

기대: `ast ok` · `dup []` · 끝 줄 `['60-km-settings', '61-km-med', '62-km-nudge', '62b-km-nudge-list', '63-km-panel', '64-km-off', 'P4-kakao-cb', 'P5-kakao-cb-reload']`.

- [ ] **Step 4: 포트 확인**(함께 쓰는 자원 — 다른 세션이 8766 을 쓰면 8767 처럼 빈 포트로 바꾼다 · 스킬 `screen-check`)

```bash
netstat -ano | grep -E ":8766 " | head -3; echo "8766-checked"
```

기대: `8766-checked` 한 줄만(듣는 프로세스 없음). screen-sweep 은 제 서버를 `127.0.0.1:8766` 에 띄우고 끝나면 스스로 끈다 — 따로 끌 PID 가 없다.

- [ ] **Step 5: 여덟 단계만 한 바퀴**(localhost = 개발 DB · 몇 분 걸린다 — 명령 시간 한도를 10분으로)

```bash
SP=C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad
cd C:/Projects/v2-wt/kakao-memo
python tools/screen-sweep.py --port 8766 --out "$SP/km-sweep" --steps 60-km-settings,61-km-med,62-km-nudge,62b-km-nudge-list,63-km-panel,64-km-off,P4-kakao-cb,P5-kakao-cb-reload 2>&1 | tail -40
```

기대: 조건마다 `== <조건> done in …s` · 단계 줄에 `!! ` 로 시작하는 줄이 없다 · 끝 보고에 「단계 실패(단추 없음·예외)」 · 「JS 오류·콘솔 오류·요청 실패·HTTP 4xx/5xx·대화상자」 · 「화면에 오류 문구」 · 「가로 넘침」 · 「상태바에 가림(위)」 · 「홈 막대에 걸림(아래, 누르는 것)」 묶음이 없거나 `(0)`.
- `단추 없음: user_id(개발 DB 로그인 — 화면점검 회원)` 이 모든 km 단계에 나오면 — 개발 DB 로그인이 안 된 것(스킬 `screen-check` 의 준비물 · 개발 DB 에 확인 번호 `lifePin` 이 켜져 있는지)부터 본다. 번호를 지어 넣지 않는다.
- `단추 없음: #km-nudge .km-nudge` 가 `62-km-nudge` 에만 나오면 — 격자 첫 화면이 `#km-nudge` 를 그리지 않는 것이다. 고치지 말고 Step 7 의 판단 거리로 넘긴다.
- `상태바에 가림(위)` 이 `P4` · `P5` 의 앱 모드 조건에 나오면 — `kakao/index.html` 의 `.wrap` 위 여백(56px · T16)을 본다.
- 다른 `!!` 줄은 `"$SP/km-sweep/results.json"` 에서 그 단계의 `fail` · `events` 를 읽고 고친 뒤 Step 5 를 다시 돈다(같은 단계만).

- [ ] **Step 6: 사진 보기**(Read 로 · 한 장씩)

`$SP/km-sweep/web-390/` 의 여덟 장(`60-km-settings.png` · `61-km-med.png` · `62-km-nudge.png` · `62b-km-nudge-list.png` · `63-km-panel.png` · `64-km-off.png` · `P4-kakao-cb.png` · `P5-kakao-cb-reload.png`), 그리고 `web-390-lg-dark/` 와 `web-320-xl/` 의 `60` · `61` · `63` · `P4` 네 장씩. 볼 것:
- `60` 끊김 — 「카톡 연결이 끊겼어요」(경고색) 아래 「다시 연결」 · 「끄기」 두 단추가 한 줄(320 · 큰 글씨면 두 줄로 내려가도 겹치지 않음) · 줄 「새벽 5시 무렵 · 나와의 채팅 · 알림 소리 없음」 · 칸 제목 앞 말풍선 아이콘(A안 `SET_LABEL_ICON`).
- `61` — 「카톡·문자로 보내기」 아래 「💬 카톡으로 매일 받기」 단추 · 묵상 본문 · 적용 질문을 가리지 않음.
- `63` 연결 판 — 「알림 소리는 나지 않아요」 줄이 있고 단추 「카카오로 연결하기」 · 「닫기」.
- `64` 끄기 확인 판 — 「끄기」(빨강) · 「그대로 두기」.
- `P4` — 지금(T21 전)은 「준비 중이에요. 잠시 뒤 다시 해 주세요」(개발에 카카오 키가 없어 `no-key`) + 「앱 화면으로」 단추 · 위에 「개발 DB」 띠. T21 뒤에 다시 돌리면 「시간이 지났어요. 앱에서 다시 눌러 주세요」(`bad-state`) · 개발 api 에 `kmFinish` 가 아직 없으면 「잠시 뒤 다시 해 주세요」 — 셋 모두 그 자체로 맞는 결과다(오류 문구 감지 `불러오지 못 · 오류가 · 실패했 · 문제가 생` 에 안 걸린다).
- `P5` — `P4` 와 같은 글(주소에 code 가 없어 다시 보내지 않고 남겨 둔 결과를 보여 준다).
- 어두운 모드 — 새 글자(`.km-*`)가 배경에 묻히지 않음(T19 의 `.dark` 짝).

어긋나면 T19(자리 · CSS) 또는 T16(콜백)의 그 자리를 고쳐 **그 Task 의 시험을 다시 돌린 뒤** Step 5 를 다시 돈다. 고친 파일은 Step 8 에서 함께 올린다.

- [ ] **Step 7: 👤 친구 — 첫 화면 띠 자리**

`62-km-nudge.png`(1월 1일부터 모두가 보는 격자 첫 화면) 와 `62b-km-nudge-list.png`(지금 한 줄 첫 화면) 두 장을 보여 드리고 묻는다.

친구에게: 「카톡 묵상을 아직 안 켠 분 첫 화면에 「💬 오늘의 묵상을 카톡으로 받아 보세요」 띠가 이렇게 보여요(첫 장 = 1월 1일부터의 새 첫 화면 · 둘째 장 = 지금 첫 화면). 스토어 앱 안내 띠 바로 다음 자리예요. ✕ 를 누르면 30일 접혀요. 문이 닫혀 있는 동안은 아무에게도 안 보이고, 🧪 시험(test) 때는 시험 참여자에게만, 모두에게(on) 열면 아직 안 켠 분 모두에게 보여요. ① 이 자리 그대로 ② 다른 자리 — 어느 쪽일까요?」

- ① 그대로 → Step 8 로. 커밋 글에 「띠 자리: 지금 자리(#store-nudge 다음) — 친구 확인」.
- ② 다른 자리(또는 격자에서 띠가 안 보였다) → 친구가 고른 자리를 커밋 글에 적고, 옮기는 일은 **이 계획 밖 작은 Task** 로 `docs/backlog.md` 6장에 한 줄(「💬 카톡 묵상 첫 화면 띠 자리 옮기기 — 친구가 고른 자리: …」). 띠는 문이 닫혀 있는 동안 아무에게도 안 보이고 🧪(T25) 때는 시험 참여자에게만 보이므로, 옮기는 Task 는 T25 전에 하거나 🧪 분들이 지금 자리로 본다는 것을 받아들인다(모두에게 여는 T26 전에만 옮기면 🧪 아닌 성도님 화면은 바뀌지 않는다). 그 한 줄은 T24 의 문서 커밋에 함께 싣는다(여기서는 backlog 를 고치지 않는다).

- [ ] **Step 8: 시험 · preflight 다시 + 경로를 하나씩 올리고 확인**

```bash
cd C:/Projects/v2-wt/kakao-memo
node --test tests/kakao-memo-callback.test.cjs tests/kakao-memo-front.test.cjs tests/lazy-load.test.cjs 2>&1 | grep -E "^# (pass|fail)"
python tools/preflight.py 2>&1 | tail -3
git add -- tools/screen-sweep.py
git diff --cached --stat
git diff --cached -- tools/screen-sweep.py | grep -cE "^-[^-]"
```

기대: `# pass` 만 있고 `# fail 0` · preflight 끝 줄 `모두 통과 — 배포해도 된다.` · 올린 파일은 `tools/screen-sweep.py` 하나(Step 6 에서 T16 · T19 파일을 고쳤다면 그 파일도 `git add -- <경로>` 로 하나씩 · 그 Task 시험 통과 뒤) · 빠진 줄 수 `0`(더한 줄만).

- [ ] **Step 9: 커밋**(Step 1 · 2 의 Edit 결과를 본 **다음 응답**에서 · Step 7 의 답을 받은 뒤)

```bash
cd C:/Projects/v2-wt/kakao-memo
git commit -m "test(kakao-memo): 화면 점검 단계 여덟 — 설정 칸 · 묵상 창 단추 · 첫 화면 띠(격자 · 한 줄) · 연결 판 · 끄기 판 · 콜백

로더 _KM_LOAD 가 문을 이 브라우저에서만 열고 api.kmStatus · kmStart · kmOff 를 가짜로(카카오 · 개발 api 안 부름).
콜백 P4 만 조건마다 개발 api kmFinish 한 번(T21 전 no-key · 뒤엔 state=sweep → bad-state · P5 새로고침은 남겨 둔 결과만).
localhost:8766 · web-390 · web-320-xl · web-390-lg-dark 사진 확인.
띠 자리: 지금 자리(#store-nudge 다음) — 친구 확인

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD
```

Step 7 에서 ② 였으면 커밋 글 끝에서 둘째 줄을 「띠 자리: 친구가 …(으)로 옮기기로 — 이 계획 밖 작은 Task(T24 문서 커밋에 backlog 한 줄)」로 바꿔 쓴다.

---

## Task 21: 👤 친구 0단계 — 카카오 콘솔(앱 1639122 · 전용 REST 키 · 개발 키) · `.env` · 개발 시크릿

> **12-24 실제로 한 것**(끝 · 커밋 없음 · 기준 `.superpowers/sdd/km-app-switch-facts.md`)
> - **앱 = 1639122 「성경말씀 암송 (고척교회)」**(회사명 고척교회 · 카테고리 교육 · 대표 도메인 https://gocheok.onlybible.kr · 친구 Owner · 회원 앱 전용 · 비즈 앱 아님 · 카카오 로그인 사용자 0 · Supabase Auth 가 쓰지 않음). **1589758 「고척교회 관리」가 아니다** — 그 앱은 교회 어드민 카카오 로그인(Supabase Auth)용이라 사이트가 다르다(친구 12-24 「고척교회 관리는 admin용으로 사이트가 틀려요」). 1589758 은 손대지 않는다 · 이 기능과 상관없다. 그래서 아래 본문의 Supabase 키 걱정(재발급 · 시크릿 끄기 · 리다이렉트 지우기 금지 · 「바꿀 곳 셋」 · 0단계 10 · 14) · 어드민 로그인 동의항목 · [선택 동의] 걱정은 모두 없어졌다.
> - 콘솔 0단계(모두 끝): 카카오 로그인 **ON** · OpenID Connect OFF(그대로) · `talk_message` **[이용 중 동의]** + 목적 「매일 새벽 오늘의 묵상을 회원님의 카카오톡 『나와의 채팅』으로 보내기 위해」 · 닉네임 · 프로필 사진 「사용 안 함」 · 이메일 등 「권한 없음」(→ 첫 연결 동의 화면에는 메시지 전송 하나만 뜰 것으로 기대 — T22 `nickAsked`) · 운영 REST 키 = 같은 앱의 새 키 「카톡 묵상」(리다이렉트 `https://gocheok.onlybible.kr/kakao/` 하나 · 시크릿 ON · IP 비움) · 웹 도메인(앱 › 제품 링크 관리) `https://gocheok.onlybible.kr` 「기본」 이미 있음(새 콘솔에는 「플랫폼 › Web」 메뉴가 없다) · 사용자 아이디 고정 켜짐 · 웹훅 없음 · [추가 기능 신청] 안 함 · 동의 화면 방침 주소 칸 없음(비즈 앱 아님) · 「로그인 시 앱 자동 연결」 칸 없음(카카오 기본 — T22 첫 연결에서 확정) · 쿼터 월간 3,000,000(12월 23 사용 · 나에게 보내기 건수 제한 없음) · 📤 공유가 쓰는 JavaScript 키가 이 앱 것인지는 모름(키 화면을 열지 않음).
> - **테스트 앱 대신 같은 앱의 개발 키** — 테스트 앱은 「비즈 앱으로 전환 후」에만 만들 수 있어(16 안 됨 · 멈춤 아님) 같은 앱에 두 번째 REST 키 「카톡 묵상 개발」(리다이렉트 `http://localhost:8765/kakao/` · 시크릿 ON · IP 비움)을 만들었다. 테스트 앱 멤버 초대 · 가족 합류는 필요 없다(17 해당 없음 — 관문 ② 는 가족 한 분의 카카오 계정 그대로). ⚠️ 동의는 앱 단위라 개발에서 끄면 같은 카카오 계정의 운영 받기도 끊긴다(사실 표 C).
> - Step 1 답(친구 12-24): 1 = 「모두 사용할 수 있게」 — 보호자 확인을 마친 어린이 · 청소년 부서도 연결 · 받기(T20b `eac9b82` · `17e7222` 로 처리 · 멈춤 아님) · 2 = 예(묵상이 없는 날은 안 보냄) · 3 = 예(시간 고르기 없음). 첫 화면 띠 자리 그대로 · 심사 중인 스토어 판 없음.
> - 기록 `$SP/km-stage0.md`(값 없이 · 위 내용) · `.env` 네 줄(`_PROD` 둘 = 「카톡 묵상」 · `_DEV` 둘 = 「카톡 묵상 개발」 · 운영 · 개발 키가 서로 다름) · `$SP/km-secrets.py`(거절 셋 확인).
> - 개발 api 시크릿 다섯(`KAKAO_MEMO_REST_KEY` · `KAKAO_MEMO_CLIENT_SECRET` 은 새로 · `KAKAO_MEMO_ENC_KEY` · `KAKAO_MEMO_KEY_VER` · `KAKAO_MEMO_REDIRECT` 는 T15) · 개발 스모크 **통과 18 · 실패 0**.
> - 아래 「왜」 · Step 2 체크리스트 · Step 3 표 틀은 옛 앱 1589758 · 테스트 앱 기준으로 쓴 지시문이다 — 기록으로 남긴다.

**왜:** 스펙 「단계」 0단계 2 · 3. 기존 「고척교회」 카카오 앱(앱 ID 1589758)은 교회 어드민 카카오 로그인(Supabase Auth)과 회원 앱 📤 카톡 공유가 **함께 쓰는 앱**이다. 콘솔에서 한 칸만 잘못 만져도(시크릿 재발급 · 기존 리다이렉트 지우기 · 허용 IP) 어드민 로그인이 끊긴다. 그래서 콘솔 일은 **친구 손으로만**, Claude 는 체크리스트를 건네고 결과를 「같다 · 다르다 · 있다 · 없다」로 받는다. 키 · 시크릿 값은 대화창에 붙이지 않고 이 PC `.env` 에만 적고, Claude 는 그 명령 안에서만 읽어 개발 api 시크릿에 넣는다(값은 어디에도 찍지 않는다 — 메모리 `admin-password-in-env`).

**Files:** 저장소 파일은 고치지 않는다(커밋 없음).
- 이 PC · 커밋 안 됨: `C:/Projects/bible-memorize-church-app-v2/.env`(👤 친구가 네 줄 — `KAKAO_MEMO_REST_KEY_PROD` · `KAKAO_MEMO_CLIENT_SECRET_PROD` · `KAKAO_MEMO_REST_KEY_DEV` · `KAKAO_MEMO_CLIENT_SECRET_DEV`)
- Create(저장소 밖): `$SP/km-stage0.md`(0단계 결과표 — T23 GATE · T24 노트가 읽는다) · `$SP/km-secrets.py`(시크릿 넣는 도우미 — T24 도 쓴다)

**Interfaces:**
- Consumes: T0 이 미리 건넨 0단계 체크리스트 · T15 의 개발 api(km 액션 · 개발 시크릿 `KAKAO_MEMO_ENC_KEY` · `KAKAO_MEMO_KEY_VER` · `KAKAO_MEMO_REDIRECT` 이미 있음) · `tests/kakao-memo-smoke.sh`(T15) · 이름표 「시크릿」 · 「`.env` 이름」.
- Produces: `$SP/km-stage0.md`(앱 이름 · 비즈 앱 · 오너 · 자동 연결 · 아이디 고정 · 웹훅 · 권한 신청 안 함 · 방침 주소 · 쿼터 · Supabase 가 쓰는 키 · 이용 중 동의 가능 · 전용 키 추가 됨 · 웹 도메인 · 테스트 앱 · 멤버 · 「설계가 대신 정한 것」 셋 — 모두 값이 아니라 같다/다르다/있다/없다) · `.env` 네 이름 · 개발 api 시크릿 `KAKAO_MEMO_REST_KEY` · `KAKAO_MEMO_CLIENT_SECRET`(개발 키 「카톡 묵상 개발」 값) · `$SP/km-secrets.py <ref> 이름=.env이름|이름=@글자 …`(이름 · 결과만 찍음).

- [x] **Step 1: 👤 친구 — 「설계가 대신 정한 것」 셋을 먼저 확인받는다**

친구에게 한글로 묻는다(스펙 「목적」 끝 줄):
1. 어린이·청소년 부서(보호자 확인 대상)를 어떻게 하나(옛 설계는 막는 쪽) — **12-24 친구 답 「모두 사용할 수 있게」**: 보호자 확인을 마친 분은 연결 · 받기를 쓴다(확인 안 한 분은 `guardian` — 「보호자(부모님) 확인을 마친 뒤에 쓸 수 있어요」 · T20b).
2. 묵상이 준비되지 않은 날은 **보내지 않는다**.
3. 받을 시각을 고르는 칸은 **없다**(새벽 5시 무렵 고정).

기대: 셋 모두 「좋다」. 하나라도 바꾸자고 하면 **여기서 멈추고** 친구와 다시 정한다(바뀌면 서버 `KM_FRONT` · 회차 · 화면 문구가 함께 바뀐다 — 그 Task 들부터 실패 시험으로 다시).

- [x] **Step 2: 👤 친구 — 카카오 콘솔 체크리스트를 건넨다(값은 대화창에 붙이지 않는다)**

⚠️ **T0 Step 6 에서 이미 건넸으면 다시 건네지 않는다**(친구가 같은 일을 두 번 하게 된다). T0 은 아래 목록(A 1~11 · B 12~15 · C 16~20 · D `.env` 네 줄)을 **글자 그대로** 건넨다 — 번호가 같으니 친구의 답을 **그 번호 그대로** Step 3 표에 옮기고, 아직 빈 칸만 그 번호로 묻는다. T0 에서 건넨 적이 없을 때만 아래 글을 그대로 건넨다(번호를 바꾸지 않는다 — 뒤 Task 가 「0단계 1」 · 「0단계 8」 · 「0단계 13」으로 읽는다).

건넨 적이 없으면 친구에게 그대로 건넨다:

(옛 앱 1589758 기준 — 실제는 위 12-24 단락)

> **카카오 디벨로퍼스 › 내 애플리케이션 › 기존 「고척교회」 앱(앱 ID 1589758) — 새 앱은 만들지 않아요.**
>
> **A. 보기만 하고 「같다 · 다르다 · 있다 · 없다」로 알려 주세요(값은 붙이지 마세요)**
> 1. 앱 이름이 「고척교회」인가요(아니면 지금 이름만 — 이름은 값이 아니라 알려 주셔도 됩니다)
> 2. 앱 종류가 「개인 개발자 비즈 앱」인가요
> 3. 친구가 오너인가요(테스트 앱을 만들 조건)
> 4. [카카오 로그인] 「로그인 시 앱 자동 연결」이 「사용」인가요
> 5. 「사용자 아이디 고정」이 켜져 있나요
> 6. 연결 해제 · 계정 상태 변경 **웹훅**이 이미 있나요(있으면 손대지 않아요)
> 7. [추가 기능 신청] 「카카오톡 친구 목록/메시지」가 **신청 안 한 그대로**인가요(신청하지 않아요)
> 8. 동의 화면에 걸리는 「개인정보 처리방침」 주소가 어디인가요(교회 어드민 방침 / 성경암송 앱 방침 / 없음)
> 9. [카카오톡 메시지] 쿼터 화면의 「나에게 보내기」 하루 한도(공개 숫자라 적어 주셔도 됩니다)
> 10. REST API 키 목록에서 **지금 Supabase(개발 · 운영)가 쓰는 키가 어느 것인지** — Supabase 대시보드 › Authentication › Providers › Kakao 의 Client ID 와 「같은 것」이 목록의 몇 번째인지만(값은 붙이지 마세요). 이 키는 아래에서 **손대지 않아요**.
> 11. [동의항목] `talk_message`(카카오톡 메시지 전송) 줄에서 **[이용 중 동의]**를 고를 수 있나요(「제한된 기능 제공」 표시)
>
> **B. 바꾸는 것(이것만)**
> 12. [동의항목] `talk_message` → **[이용 중 동의]** · 동의 목적 「매일 새벽 오늘의 묵상을 회원님의 카카오톡 『나와의 채팅』으로 보내기 위해」. ⚠️ **[선택 동의]로 두지 마세요**(교회 어드민 로그인 화면에 메시지 동의가 낄 수 있어요). [이용 중 동의]를 고를 수 없으면 **멈추고 Claude 에게**(선택 동의로 대신하지 않아요). 닉네임(필수) · 이메일 · 프로필 사진(선택)은 **바꾸지 마세요**(어드민 로그인이 써요).
> 13. [앱 키] REST API 키 「키 추가」 → 이름 `kakao-memo` → 그 키에 **리다이렉트 URI 하나** `https://gocheok.onlybible.kr/kakao/`(끝 슬래시까지 · 「카카오 로그인」 리다이렉트 칸 — 「비즈니스 인증」 칸 아님) · **클라이언트 시크릿 ON** · 호출 허용 IP **비워 둠**. 키 추가가 안 되면 **멈추고 Claude 에게**(그때는 Supabase 가 쓰는 키에 리다이렉트만 하나 더하는 길 — 시크릿을 바꿀 곳이 셋이 돼요).
> 14. ⚠️ Supabase 가 쓰는 키(10번)는 **클라이언트 시크릿 재발급 · 시크릿 끄기 · 키 삭제 · 기존 리다이렉트(`…/auth/v1/callback` 둘) 지우기 · 허용 IP 넣기를 하지 마세요.** 활성화 상태가 「사용함」인지만 보세요. 바꾸는 순간 교회 어드민 로그인이 끊겨요.
> 15. [플랫폼 › Web] 웹 도메인 · JavaScript SDK 도메인에 `https://gocheok.onlybible.kr` 이 **있는지만** 보세요(📤 공유가 이미 써요).
>
> **C. 테스트 앱(개발용)**
> 16. [일반] › [테스트 앱] › 만들기. 메뉴가 안 보이면 **멈추고 Claude 에게**.
> 17. 테스트 앱 [멤버]: 친구(오너라 바로 됨) + **가족 한 분**(카카오계정 이메일로 초대 → 그분이 카카오 디벨로퍼스에 가입해 합류 · 이 테스트 앱에 한 번도 연결된 적 없는 계정 — 관문 ②용).
> 18. 테스트 앱 [카카오 로그인] ON · 「로그인 시 앱 자동 연결」은 원본과 같게 · [동의항목]을 **원본과 똑같이**(닉네임 필수 · 이메일 · 사진 선택) + `talk_message` **[이용 중 동의]**(목적 문장 같게).
> 19. 테스트 앱 REST API 키(기본 키 그대로 써도 됩니다): 리다이렉트 `http://localhost:8765/kakao/` · 클라이언트 시크릿 ON · 허용 IP 비움.
> 20. 테스트 앱 [플랫폼 › Web] 사이트 도메인 `https://gocheok.onlybible.kr`(개발 카드 · 확인 메시지 단추도 운영 주소예요 — 같은 도메인을 못 넣게 하면 「안 됨」으로 알려 주세요. 개발 카드 단추만 카카오 쪽으로 가는 것을 받아들여요). JS SDK 도메인은 **넣지 않아요**.
>
> **D. 키를 `.env` 에(대화창에 붙이지 마세요)** — 메모장으로 `C:\Projects\bible-memorize-church-app-v2\.env` 를 열어 맨 끝에 네 줄:
> ```
> KAKAO_MEMO_REST_KEY_PROD=(13번 kakao-memo 키의 REST API 키)
> KAKAO_MEMO_CLIENT_SECRET_PROD=(13번 키의 클라이언트 시크릿)
> KAKAO_MEMO_REST_KEY_DEV=(19번 테스트 앱 REST API 키)
> KAKAO_MEMO_CLIENT_SECRET_DEV=(19번 테스트 앱 클라이언트 시크릿)
> ```
> 다 되면 「다 했어요」와 A1~A11 · 13 · 15~20 의 결과만 알려 주세요.

- [x] **Step 3: 결과를 `$SP/km-stage0.md` 에 적는다(Write 도구 · 값 없이)**

친구 답을 받아 아래 표를 채워 Write 도구로 만든다(빈칸 없이 — 모르면 「모름」):

```markdown
# 카톡 묵상 0단계 확인 결과 (T21 · 2026-12 · 친구가 콘솔에서 본 것 — 값이 아니라 같다/다르다/있다/없다)

| # | 확인한 것 | 결과 | 갈림 |
|---|---|---|---|
| 1 | 앱 이름 | 「고척교회」 같다 / 다르다(지금 이름: …) | 다르면 T23 GATE.appName · 방침 세 자리 『』 이름을 그 이름으로 |
| 2 | 개인 개발자 비즈 앱 | 같다 / 다르다 | 기록만 |
| 3 | 친구가 오너 | 있다 / 없다 | 없다 → 테스트 앱 못 만듦 → 멈춤 |
| 4 | 로그인 시 앱 자동 연결 | 사용 / 사용안함 | 사용안함 → 멈춤(`/v1/user/signup` 이 더 든다 — 새 작은 계획) |
| 5 | 사용자 아이디 고정 | 켜짐 / 꺼짐 | 기록만 |
| 6 | 연결 해제 · 계정 상태 변경 웹훅 | 있다 / 없다 | 있으면 손대지 않음(교회 어드민과 나눠 씀) · 노트에 기록 |
| 7 | 「카카오톡 친구 목록/메시지」 권한 신청 | 신청 안 함 그대로 / 다르다 | 신청하지 않는다 |
| 8 | 동의 화면 개인정보 처리방침 주소 | 교회 어드민 방침 / 성경암송 앱 방침 / 없음 | 어드민 방침이면 거기에 묵상 문장을 둘지 친구가 정한다(어드민 저장소 일 · T24 에서 알리기만) |
| 9 | 나에게 보내기 쿼터 | (공개 숫자) | 기록만 |
| 10 | Supabase 가 쓰는 REST 키 | 목록의 몇 번째(이름만) | 손대지 않을 키 |
| 11 | talk_message [이용 중 동의] 고를 수 있음 | 있다 / 없다 | 없다 → 멈춤 |
| 12 | talk_message [이용 중 동의] + 목적 문장 | 했다 / 못 했다 | — |
| 13 | 전용 REST 키 `kakao-memo` 추가 · 리다이렉트 하나 · 시크릿 ON · IP 비움 | 됨 / 안 됨 | 안 됨 → 멈춤(Supabase 키 함께 쓰기 · 바꿀 곳 셋 — 노트) |
| 15 | 웹 도메인 · JS SDK 도메인 https://gocheok.onlybible.kr | 있다 / 없다 | 없다 → 친구에게(📤 공유가 쓰는 칸) |
| 16 | 테스트 앱 | 됨 / 메뉴 없음 | 메뉴 없음 → 멈춤 |
| 17 | 테스트 앱 멤버(친구 + 가족 한 분 합류) | 됨 / 아직 | 아직 → 관문 ② 전까지 |
| 18 | 테스트 앱 동의항목이 원본과 같음 + talk_message 이용 중 동의 | 같다 / 다르다 | 다르면 같게 해 달라고 |
| 19 | 테스트 앱 리다이렉트 http://localhost:8765/kakao/ · 시크릿 ON · IP 비움 | 됨 / 안 됨 | — |
| 20 | 테스트 앱 웹 도메인 운영 주소 | 됨 / 안 됨(받아들임) | 안 됨이면 개발 카드 단추만 카카오 쪽으로 |
| — | 설계가 대신 정한 것 셋(Step 1) | 좋다 / 바꿈 | 바꿈 → 멈춤 |
```

12 는 답 목록(A1~A11 · 13 · 15~20)에 없다 — 11 = 있다 이고 친구가 「멈추고 Claude 에게」를 말하지 않았으면 「했다」로 적는다(아니면 그 번호로 묻는다).
기대: 4 = 사용 · 11 = 있다 · 13 = 됨 · 16 = 됨 · Step 1 = 좋다. **이 다섯 가운데 하나라도 아니면 여기서 멈추고** 친구와 다시 정한다(필요하면 새 작은 Task 를 실패 시험부터 더한다 — 이 계획 밖). 1 이 「다르다」면 그 이름을 T23 의 `GATE.appName` 에 쓴다.

- [x] **Step 4: `.env` 에 네 이름이 있는지 — 「있음 · 없음」만 찍는다**

```bash
cd C:/Projects/v2-wt/kakao-memo
git -C C:/Projects/bible-memorize-church-app-v2 check-ignore -q .env && echo ".env 는 git 이 무시한다(좋다)"
PYTHONIOENCODING=utf-8 python - <<'PY'
p = "C:/Projects/bible-memorize-church-app-v2/.env"
raw = open(p, "rb").read().decode("utf-8")
have = {}
for line in raw.splitlines():
    s = line.strip()
    if not s or s.startswith("#") or "=" not in s:
        continue
    k, v = s.split("=", 1)
    have[k.strip()] = v.strip().strip("'").strip('"')
names = ["KAKAO_MEMO_REST_KEY_PROD", "KAKAO_MEMO_CLIENT_SECRET_PROD",
         "KAKAO_MEMO_REST_KEY_DEV", "KAKAO_MEMO_CLIENT_SECRET_DEV", "KAKAO_MEMO_ENC_KEY_DEV"]
for n in names:
    print(n, "있음" if have.get(n) else "없음")
same = have.get("KAKAO_MEMO_REST_KEY_PROD") and have.get("KAKAO_MEMO_REST_KEY_PROD") == have.get("KAKAO_MEMO_REST_KEY_DEV")
print("운영 · 개발 REST 키가", "같다(틀림 — DEV 에는 개발 키 「카톡 묵상 개발」을 넣어야 한다)" if same else "다르다(좋다)")
PY
```
기대: `.env 는 git 이 무시한다(좋다)` · 다섯 줄 모두 `있음`(`KAKAO_MEMO_ENC_KEY_DEV` 는 T15 가 만들었다) · `다르다(좋다)`. `없음` 이 있으면 친구에게 그 **이름만** 알리고 기다린다.

- [x] **Step 5: 시크릿 넣는 도우미 `$SP/km-secrets.py` 를 Write 도구로 만든다**(값을 찍지 않는다 · 역빗금 없음)

```python
# 카톡 묵상 시크릿을 Supabase api 함수에 넣는다(계획 T21 · T24) — 값은 이 프로세스 안에서만 · 어디에도 찍지 않는다
#   python km-secrets.py <project-ref> 시크릿이름=.env이름 [시크릿이름=@글자 ...]
#   예) python km-secrets.py ktpwthwqzgcqcrmsafdo KAKAO_MEMO_REST_KEY=KAKAO_MEMO_REST_KEY_DEV KAKAO_MEMO_KEY_VER=@1
import os
import shutil
import subprocess
import sys
import tempfile

ENV = "C:/Projects/bible-memorize-church-app-v2/.env"
REFS = {"ktpwthwqzgcqcrmsafdo": "개발", "xnomlgydifiqiybervtf": "운영"}
ALLOWED = {"KAKAO_MEMO_REST_KEY", "KAKAO_MEMO_CLIENT_SECRET", "KAKAO_MEMO_REDIRECT",
           "KAKAO_MEMO_ENC_KEY", "KAKAO_MEMO_KEY_VER", "KAKAO_MEMO_ENC_KEY_PREV"}
NL = chr(10)
QUOTES = ("'", '"')


def read_env(path):
    vals = {}
    raw = open(path, "rb").read().decode("utf-8")
    for line in raw.splitlines():
        s = line.strip()
        if not s or s.startswith("#") or "=" not in s:
            continue
        k, v = s.split("=", 1)
        k = k.strip()
        if k.startswith("export "):
            k = k[7:].strip()
        v = v.strip()
        if len(v) >= 2 and v[0] == v[-1] and v[0] in QUOTES:
            v = v[1:-1]
        vals[k] = v
    return vals


def main():
    if len(sys.argv) < 3:
        sys.exit("쓰는 법: python km-secrets.py <project-ref> 시크릿이름=.env이름 | 시크릿이름=@글자 ...")
    ref = sys.argv[1]
    if ref not in REFS:
        sys.exit("모르는 프로젝트 — 개발(ktpw…) · 운영(xnom…)만 받는다")
    env = read_env(ENV)
    pairs = []
    for a in sys.argv[2:]:
        if "=" not in a:
            sys.exit("꼴이 틀렸다(시크릿이름=원본): " + a.split("=")[0])
        target, src = a.split("=", 1)
        if target not in ALLOWED:
            sys.exit("허용하지 않는 시크릿 이름: " + target)
        if src.startswith("@"):
            val = src[1:]
        else:
            val = env.get(src, "")
            if not val:
                sys.exit(".env 에 " + src + " 가 없거나 비었다(값은 찍지 않는다)")
        if not val or NL in val:
            sys.exit(target + " 값이 비었거나 여러 줄이다(값은 찍지 않는다)")
        pairs.append((target, val))
    exe = shutil.which("supabase")
    if not exe:
        sys.exit("supabase CLI 를 못 찾았다")
    here = os.path.dirname(os.path.abspath(__file__))
    fd, tmp = tempfile.mkstemp(prefix="km-sec-", suffix=".env", dir=here)
    try:
        with os.fdopen(fd, "wb") as f:
            for k, v in pairs:
                f.write((k + "=" + v + NL).encode("utf-8"))
        r = subprocess.run([exe, "secrets", "set", "--project-ref", ref, "--env-file", tmp],
                           capture_output=True, text=True, encoding="utf-8", errors="replace")
    finally:
        os.remove(tmp)
    if r.returncode != 0:
        err = r.stderr or r.stdout or ""
        for _, v in pairs:
            err = err.replace(v, "***")
        last = err.strip().splitlines()[-1] if err.strip() else ""
        sys.exit("secrets set 실패(%d): %s" % (r.returncode, last))
    print("넣음(%s): %s" % (REFS[ref], ", ".join(k for k, _ in pairs)))


main()
```

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
python "$SP/km-secrets.py" 2>&1 | tail -1
python "$SP/km-secrets.py" nope KAKAO_MEMO_KEY_VER=@1 2>&1 | tail -1
python "$SP/km-secrets.py" ktpwthwqzgcqcrmsafdo SOMETHING_ELSE=@1 2>&1 | tail -1
```
기대: 쓰는 법 한 줄 · `모르는 프로젝트 …` · `허용하지 않는 시크릿 이름: SOMETHING_ELSE`(세 경우 모두 아무것도 넣지 않는다).

- [x] **Step 6: 개발 api 에 개발 키(「카톡 묵상 개발」) · 시크릿을 넣는다(값 안 찍음)**

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
python "$SP/km-secrets.py" ktpwthwqzgcqcrmsafdo KAKAO_MEMO_REST_KEY=KAKAO_MEMO_REST_KEY_DEV KAKAO_MEMO_CLIENT_SECRET=KAKAO_MEMO_CLIENT_SECRET_DEV
supabase secrets list --project-ref ktpwthwqzgcqcrmsafdo -o json 2>/dev/null | PYTHONIOENCODING=utf-8 python -c "import json,sys; print(sorted(x['name'] for x in json.load(sys.stdin) if x['name'].startswith('KAKAO_MEMO_')))"
```
기대: `넣음(개발): KAKAO_MEMO_REST_KEY, KAKAO_MEMO_CLIENT_SECRET` · 이름 목록 `['KAKAO_MEMO_CLIENT_SECRET', 'KAKAO_MEMO_ENC_KEY', 'KAKAO_MEMO_KEY_VER', 'KAKAO_MEMO_REDIRECT', 'KAKAO_MEMO_REST_KEY']`(다섯 · `PREV` 없음). 넷 이하면 빠진 이름을 T15 Step 대로 넣는다.

- [x] **Step 7: 개발 스모크 — 시크릿을 넣어도 닫힌 문은 그대로 닫힘**

```bash
cd C:/Projects/v2-wt/kakao-memo
bash tests/kakao-memo-smoke.sh dev 2>&1 | tail -5
```
기대: 마지막 줄 `실패 0`(개발 문이 닫혀 있으니 `kmStart` 는 `closed` — 시크릿이 이제 있어도 문이 먼저다. 「`no-key` 가 아닌 URL」은 T22 에서 문을 열고 처음 본다).

- [x] **Step 8: 친구에게 알린다(커밋 없음)**

친구에게 한글로: 0단계 표(`$SP/km-stage0.md` 의 결과 칸만) · 개발 시크릿 두 이름을 넣었다 · 다음은 T22 관문(실제 카카오로 메시지가 4통 안팎 간다 — T22 Step 1 에서 다시 말씀드림).

---

## Task 22: 개발 관문 ①~④ — 실제 카카오로 한 바퀴 · 결과에 따른 고침 · 시험 설교 지우기

**왜:** 스펙 1단계 「관문(모두 통과해야 2단계)」. 카카오 쪽에서 메시지 동의만 거뒀을 때 회차가 정말 `-402`(scope)로 끊김을 알아내는지, 처음 연결하는 분 동의 화면에 무엇이 붙는지, 폰에서 비밀번호 없이 동의 화면까지 가는지, PC 카톡이 webp 그림을 보이는지 — 이 넷이 방침 문장(T23)과 결과 나누기 표의 근거다. 개발은 **운영과 같은 앱(1639122 「성경말씀 암송 (고척교회)」)의 개발 REST 키 「카톡 묵상 개발」**이다 — 테스트 앱이 없어 멤버 초대 · 합류도 없다. 시험 계정은 친구 · 가족 한 분의 카카오 계정 그대로다. 어린 부서 막힘(`KM_GUARDIAN_SINCE` 가 빈 값인 지금은 개발에서도 어린 부서가 모두 막힌다 — 결정 파일 `.superpowers/sdd/km-guardian-decision.md`)은 카카오 메시지 없이 개발 어린이 시험 계정 「카톡시험어린이」로 본다(Step 5b · 그 계정은 T25 Step 1b 가 다시 쓴다).

**Files:**
- Create(저장소 밖): `$SP/km-dev-internal.sh` · `$SP/km-dev-door-test.sql` · `$SP/km-dev-door-on.sql` · `$SP/km-dev-door-restore.sql` · `$SP/km-dev-links.sql` · `$SP/km-dev-reset-sent.sql` · `$SP/km-dev-child.sql`(Step 5b · T25 Step 1b 도 쓴다) · `$SP/km-gates.md`(관문 결과 — T23 · T24 가 읽는다)
- Modify(관문 결과가 갈릴 때만 · 실패 시험부터): `js/kakao-memo.js`(끈 뒤 문구 · 연결 판 앱 이름 한 줄) · `tests/kakao-memo-front.test.cjs`(끝에 블록 덧붙임)

**Interfaces:**
- Consumes: T21 개발 시크릿 다섯(같은 앱의 개발 키 「카톡 묵상 개발」 값) · 가족 한 분의 카카오 계정(이 앱에 한 번도 연결된 적 없는 — 멤버 초대 필요 없음) · 커밋 b34ef1d · T20b(`eac9b82` · `17e7222`) · T20c(`c570bee` · `99e6993` · `1c4b574` — 보호자 확인 다시 받기 · 개발 DB SQL 은 T20c 에서 이미 다시 넣음) — 코드는 Step 0 에서 개발에 올린다 · `KM_GUARDIAN_SINCE`(`supabase/functions/api/kakao-memo.ts` · 지금 빈 값 = 어린 부서 모두 `guardian` · T24 Step 10b 에서 채운다) · 결정 파일 `.superpowers/sdd/km-guardian-decision.md`(지시문과 부딪히면 이것이 맞다) · `tools/deploy-fn.py`(`api --dev --allow-ahead` · `--dry-run`) · `tests/kakao-memo-smoke.sh`(T15) · T15 개발 시험 설교(id `km-dev-sermon` — 머리 이름표 · T15 의 SQL 이 다른 id 를 쓰면 Step 4 에서 그 id 로 맞춘다) · T15 의 `$SP/km-dev-sermon-drop.sql`(지우기 — Step 18 에서 그대로 돌린다) · T16 `kakao/` 콜백 · T17~T19 화면(`kmVisible()` · `#med-km` · `#km-setting` · `#km-set-on` · `#km-set-off` · `renderKmPanel` · `kmConfirmOff`) · 액션 `kmStart` · `kmFinish` · `kmOff` · `internalKakaoMemoDaily {run:"a"}` · `internalKakaoMemoPurge`(키 확인용 — 대상 없으면 `bad-target`) · 표 `kakao_memo_links`(`sent_on` · `claimed_at` · `broken_at` · `broken_reason`) · push_log `mode = 'kakao-daily'` · note 키(`state` · `broken`).
- Produces: 개발 api 최신 판(Step 0) · `$SP/km-gates.md` 의 칸 `appName`(동의 화면에 보인 앱 이름 — 운영과 같은 앱이라 곧 운영 이름) · `nickAsked` · `oneItemRevoke` · `menuPath` · `scope402` · `offRevokes` · `offRevokesFirst` · `revocable` · `meFields` · `phoneNoPw` · `pcWebp` · `childBlocked`(Step 5b) · (갈림이면) 고친 커밋 · 개발 시험 설교 지움 · 개발 문 원래 값 · 개발 어린이 시험 계정 「카톡시험어린이」(교회학교 · 초등부 · 3학년 · 보호자 체크 · `http://127.0.0.1:8765/` 에 로그인된 채 — **지우지 않는다** · T25 Step 1b 가 옛 확인 어린이로 다시 쓴다).

- [ ] **Step 0: 개발 api 다시 올리기 — b34ef1d(감시 배선) · T20b(어린 부서) · T20c(보호자 확인 다시 받기) 포함**(스킬 `fn-deploy` · `tools/deploy-fn.py` 로만 · **개발만 — 운영 금지**)

개발 api 는 아직 T15 때 코드다. b34ef1d(매일 감시 — 정리 실패 경보) · T20b(`eac9b82` · `17e7222` — 보호자 확인을 마친 어린 부서도 연결 · 받기) · T20c(`c570bee` · `99e6993` · `1c4b574` — 옛 보호자 확인은 `guardian-renew` · 카톡 판 확인은 `kakao_memo_links.guardian_ok_at` 에 · `users` 는 읽기만 · `KM_GUARDIAN_SINCE` 빈 값이면 어린 부서 모두 `guardian`)가 개발에 안 올라갔다 — 관문은 올라간 코드로 돈다.
**개발 DB 는 T20c 에서 이미 다시 넣었다**(결정 파일 · 12-24 컨트롤러 확인: 칸 `kakao_memo_links.guardian_ok_at` 있음 · 함수 `kakao_memo_link` 는 여섯 인자 꼴만 · anon/authenticated 실행 ✗ · service_role ✓ · 개발 합치기 시험 통과). 그래서 **Step 0 은 api 다시 올리기뿐**이다 — SQL 은 다시 넣지 않는다.
⚠️ **컨트롤러 먼저(이 Task 를 맡기기 전):** 12-24 사실 맞추기 고침은 `b6e07a6` · `7e788b3`, T20c 는 위 세 커밋으로 이미 들어갔다. 작업 트리에 그 뒤 고침(주석 · 설계서 · 계획서 등)이 남아 있으면 `node --test tests/kakao-memo-*.test.cjs` 가 fail 0 · `python tools/preflight.py` 통과인지 본 뒤 그 경로만 지정해 커밋한다(`git add -A` 금지 · 커밋 직전 `git diff --cached --stat`). 그래야 아래 `status` 가 빈다.

먼저 커밋 안 한 변경이 없는지 본다(함수 배포는 작업 트리를 올린다 — 커밋 안 한 줄이 그대로 개발에 실린다):
```bash
git -C C:/Projects/v2-wt/kakao-memo status --short
git -C C:/Projects/v2-wt/kakao-memo merge-base --is-ancestor b34ef1d HEAD && git -C C:/Projects/v2-wt/kakao-memo merge-base --is-ancestor eac9b82 HEAD && git -C C:/Projects/v2-wt/kakao-memo merge-base --is-ancestor 1c4b574 HEAD && echo "세 커밋 들어 있음"
grep -n 'export const KM_GUARDIAN_SINCE' C:/Projects/v2-wt/kakao-memo/supabase/functions/api/kakao-memo.ts
```
기대: `status` 빈 출력(`.superpowers/` 는 git 이 무시한다) · `세 커밋 들어 있음`(b34ef1d · T20b · T20c 끝 커밋) · `export const KM_GUARDIAN_SINCE = "";`(빈 값 — 채워져 있으면 멈추고 컨트롤러에게: since 는 T24 Step 10b 에서만 채운다). **`status` 에 한 줄이라도 나오면 멈추고 컨트롤러에게**(남의 변경일 수 있다 — stash · checkout · reset 하지 않는다).

```bash
cd C:/Projects/v2-wt/kakao-memo && python tools/deploy-fn.py api --dev --allow-ahead --dry-run 2>&1 | grep -E "배포 가드|더해지는|빠지는|막음|경고|✗|[$] supabase|dry-run —"
```
기대(T15 Step 4 와 같음): `[배포 가드] api → 개발(ktpwthwqzgcqcrmsafdo)  · dry-run` · `더해지는 것(로컬에만): kmStatus, kmStart, kmFinish, kmOff, internalKakaoMemoDaily, internalKakaoMemoPurge`(차례는 달라도 이 여섯) · `빠지는 것` · `막음` · `✗` 줄 없음 · `경고  origin/main 과 다르지만 --allow-ahead 로 개발에 올린다 …`(막는 것 아님) · `$ supabase functions deploy api --no-verify-jwt --project-ref ktpwthwqzgcqcrmsafdo` · `(dry-run — 위 명령은 실행하지 않았다)`. `막음 … 뒤처졌다` 가 나오면(origin/main 에 함수를 고친 커밋이 새로 들어옴) **멈추고 컨트롤러에게** — origin/main 합치기는 컨트롤러가 정한다.

```bash
cd C:/Projects/v2-wt/kakao-memo && python tools/deploy-fn.py api --dev --allow-ahead 2>&1 | grep -E "Deployed Functions|✗|배포 뒤 할 일"
cd C:/Projects/v2-wt/kakao-memo && bash tests/kakao-memo-smoke.sh dev 2>&1 | tail -3
```
기대: `Deployed Functions on project ktpwthwqzgcqcrmsafdo: api` · `배포 뒤 할 일:` · `✗` 줄 없음(나오면 그 위 까닭을 고친다 — 손으로 `supabase functions deploy` 금지) · 스모크 마지막 줄 `통과 18 · 실패 0`(T21 때와 같은 수 · 문이 닫혀 있어 `kmStart` 는 `closed`). `실패` 가 0 이 아니면 멈추고 컨트롤러에게.

- [ ] **Step 1: 친구에게 몇 통이 갈지 먼저 알린다**

친구에게 한글로: 「개발 관문에서 실제 카톡 메시지가 **4통** 갑니다 — 친구 카톡 『나와의 채팅』에 3통(처음 연결 확인 메시지 1 · 오늘의 묵상 카드 1 · 다시 연결 확인 메시지 1), 가족 한 분 카톡 『나와의 채팅』에 확인 메시지 1통. 끄기 · 메시지 동의를 거둔 뒤의 회차 · 폰 시험 · 개발 어린이 계정이 막히는지 보는 확인(Claude 가 이 PC 크롬으로 · 카카오로 넘어가지 않음)은 메시지가 가지 않습니다(글을 고쳐 다시 연결해 보시면 그때마다 1통 더). 운영과 같은 카카오 앱의 개발 키라 메시지에도 「성경말씀 암송 (고척교회)」 이름이 보입니다. 운영은 아직 열리지 않아 운영 받기에는 영향이 없고, 교회 어드민 카카오 로그인은 다른 앱이라 상관없습니다. 가족 한 분은 카카오 계정만 있으면 됩니다(멤버 초대 · 가입 필요 없음) — PC 앞에 함께 계실 때(관문 ②) 한 번 더 불러 주세요.」 답을 받은 뒤 다음 Step.
(내역: 친구 Step 6 · 7 · 9 · 가족 Step 11. 갈림 ㉣ 으로 Step 6 부터 다시 하거나 Step 17 에서 다시 연결하면 그만큼 더.)

- [ ] **Step 2: 개발 문 지금 값을 적어 두고 `"test"` 로 연다(개발 DB 만 · 파일로)**

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-dev" --linked "select count(*) as users from public.users"
supabase db query --workdir "$SP/supa-dev" --linked "select value from public.app_config where key = 'kakaoMemoOpen'"
```
기대: users **백 아래**(12-24 컨트롤러 확인 82 · Step 5b 가 시험 계정 하나를 더한다 · 200 을 넘으면 link 가 운영이다 — 멈춘다). 문 값 0행(T15 가 닫힌 채 두었다) 또는 한 행 — **그 결과를 `$SP/km-gates.md` 맨 위에 「개발 문 처음 값: …」으로 적어 둔다**(Step 18 에서 되돌린다).

Write 도구로 세 파일을 만든다(한글 SQL 은 파일로 — 도구 함정 ④):

`$SP/km-dev-door-test.sql`
```sql
-- 개발 전용(계획 T22) — users 가 200 을 넘으면 운영일 수 있어 멈춘다
do $$ begin
  if (select count(*) from public.users) > 200 then raise exception 'users 가 200 을 넘는다 — 운영일 수 있어 멈춘다'; end if;
end $$;
insert into public.app_config(key, value) values ('kakaoMemoOpen', '"test"'::jsonb)
on conflict (key) do update set value = excluded.value, updated_at = now();
select key, value from public.app_config where key = 'kakaoMemoOpen';
```

`$SP/km-dev-door-on.sql`
```sql
-- 개발 전용(계획 T22) — 친구 개발 계정이 🧪 명단에 없을 때만(개발 DB 에는 시험 계정뿐이다)
do $$ begin
  if (select count(*) from public.users) > 200 then raise exception 'users 가 200 을 넘는다 — 운영일 수 있어 멈춘다'; end if;
end $$;
insert into public.app_config(key, value) values ('kakaoMemoOpen', '"on"'::jsonb)
on conflict (key) do update set value = excluded.value, updated_at = now();
select key, value from public.app_config where key = 'kakaoMemoOpen';
```

`$SP/km-dev-door-restore.sql`(Step 2 에서 0행이었을 때 — 한 행이었으면 Step 18 에서 그 값으로 `km-dev-door-test.sql` 꼴을 다시 쓴다)
```sql
-- 개발 전용(계획 T22 끝) — 문을 처음처럼 없앤다(없음 = 닫힘)
do $$ begin
  if (select count(*) from public.users) > 200 then raise exception 'users 가 200 을 넘는다 — 운영일 수 있어 멈춘다'; end if;
end $$;
delete from public.app_config where key = 'kakaoMemoOpen';
select count(*) as door_rows from public.app_config where key = 'kakaoMemoOpen';
```

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-dev" --linked -f "$SP/km-dev-door-test.sql"
```
기대: `kakaoMemoOpen | "test"`.

- [ ] **Step 3: 콜백 시험 서버 — `localhost:8765` 하나만 · 내가 띄운 것만 끈다**

```bash
netstat -ano | grep -E ':8765 .*LISTENING' || echo "8765 비어 있음"
```
기대: `8765 비어 있음`. 누가 쓰고 있으면 **멈추고** 친구에게 그 PID 만 알린다(남의 서버를 끄지 않는다 — 메모리 `stop-only-own-processes`).

Bash 도구 `run_in_background: true` 로 띄운다(작업 폴더의 파일을 그대로 보인다 · `js/config.js` 가 localhost 를 개발 DB 로 고른다):
```bash
cd C:/Projects/v2-wt/kakao-memo && python -m http.server 8765 --bind 127.0.0.1
```
```bash
sleep 2; netstat -ano | grep -E ':8765 .*LISTENING' | awk '{print $NF}' | head -1 > "C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad/km-8765.pid"
cat "C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad/km-8765.pid"
curl -s -o /dev/null -w "%{http_code} " http://localhost:8765/ ; curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8765/kakao/
```
기대: PID 한 줄 · `200 200`. ⚠️ 브라우저 주소는 **`http://localhost:8765/`**(127.0.0.1 로 열면 콜백이 localhost 로 돌아와 기기 저장이 갈린다 — 리다이렉트는 시크릿 `KAKAO_MEMO_REDIRECT` 글자 그대로라 연결 자체는 끝날 수 있다).

- [ ] **Step 4: 개발 내부 액션 도우미 · 건수만 보는 SQL 을 만든다(Write 도구)**

`$SP/km-dev-internal.sh`
```bash
#!/usr/bin/env bash
# 개발 api 내부 액션을 서비스 키로 한 번 부른다(계획 T22) — 키는 이 셸 안에서만 · 찍지 않는다 · 응답 본문만 찍는다
#   bash km-dev-internal.sh '{"action":"internalKakaoMemoDaily","run":"a"}'
set -u
REF=ktpwthwqzgcqcrmsafdo
URL="https://$REF.supabase.co/functions/v1/api"
BODY="${1:-}"
[ -n "$BODY" ] || { echo "본문 JSON 을 주세요"; exit 2; }
call() { curl -s -X POST "$URL" -H "Content-Type: application/json" -H "x-internal-key: $1" -d "$2"; }
probe() { call "$1" '{"action":"internalKakaoMemoPurge"}' | grep -c '"bad-target"'; }
SK=""
if [ -f "$HOME/.church-admin/dev.env" ]; then SK=$(set -a; . "$HOME/.church-admin/dev.env" >/dev/null 2>&1; printf '%s' "${DEV_SERVICE_KEY:-}"); fi
if [ -z "$SK" ] || [ "$(probe "$SK")" != "1" ]; then
  SK=$(supabase projects api-keys --project-ref "$REF" --reveal -o json 2>/dev/null | PYTHONIOENCODING=utf-8 python -c '
import json, sys
d = json.load(sys.stdin)
print(next((k.get("api_key") or "" for k in d if k.get("type") == "secret"), ""))')
fi
if [ -z "$SK" ] || [ "$(probe "$SK")" != "1" ]; then echo "서비스 키를 못 찾았거나 개발 api 에 internalKakaoMemoPurge 가 없다 — 중단(키는 찍지 않는다)"; exit 2; fi
call "$SK" "$BODY"; echo
```

`$SP/km-dev-links.sql`(건수 · 상태만 — user_id · kakao_id · 토큰 칸은 고르지 않는다)
```sql
-- 개발 kakao_memo_links 를 건수로만 본다(계획 T22)
do $$ begin
  if (select count(*) from public.users) > 200 then raise exception 'users 가 200 을 넘는다 — 운영일 수 있어 멈춘다'; end if;
end $$;
select count(*) as rows,
       count(*) filter (where broken_at is null) as live,
       count(*) filter (where broken_reason = 'scope') as broken_scope,
       count(*) filter (where broken_reason = 'token') as broken_token,
       count(*) filter (where broken_reason = 'not-talk-user') as broken_not_talk,
       count(*) filter (where sent_on = (now() at time zone 'Asia/Seoul')::date) as sent_today
from public.kakao_memo_links;
```

`$SP/km-dev-reset-sent.sql`(같은 날 회차를 한 번 더 돌리려고 — 그대로면 `sent_on` 이 오늘이라 잡히지 않아 -402 를 볼 수 없다)
```sql
-- 개발 전용(계획 T22) — 살아 있는 줄의 「오늘 보냄」 · 잡기 표시만 지운다
do $$ begin
  if (select count(*) from public.users) > 200 then raise exception 'users 가 200 을 넘는다 — 운영일 수 있어 멈춘다'; end if;
end $$;
update public.kakao_memo_links set sent_on = null, claimed_at = null where broken_at is null;
select count(*) as ready_rows from public.kakao_memo_links where broken_at is null and sent_on is null;
```

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
bash "$SP/km-dev-internal.sh" '{"action":"internalKakaoMemoPurge"}'
supabase db query --workdir "$SP/supa-dev" --linked -f "$SP/km-dev-links.sql"
supabase db query --workdir "$SP/supa-dev" --linked "select id from public.sermons where id like 'km-dev%'"
BASE="https://ktpwthwqzgcqcrmsafdo.supabase.co/functions/v1/api"; PUB="sb_publishable_eJKP6u95IU9_DBXTvnvYBA_-yGCf-0Y"
curl -s -X POST "$BASE" -H "Content-Type: application/json" -H "apikey: $PUB" -H "Authorization: Bearer $PUB" -d '{"action":"getTodayMeditation"}' \
  | PYTHONIOENCODING=utf-8 python -c "import sys,json; d=json.load(sys.stdin); print('ready', d.get('ready'), '· heading', bool(d.get('heading')), '· usingPrev', d.get('usingPrev'))"
```
기대: `{"ok":false,"error":"bad-target"}`(키가 맞았다는 뜻 — 키는 찍히지 않는다) · `rows 0` · id 한 줄 `km-dev-sermon`(머리 이름표 · T15 가 넣은 id) · `ready True · heading True`(회차가 실제로 읽는 글 — 설교 줄이 있어도 `mem_verse_no` 가 이번 주(없으면 지난주) 구절 번호가 아니면 `False` 다).
- `ready False` 면(T21 을 기다리는 동안 주가 바뀌어 시험 설교가 낡았다): **T15 Step 6 의 bash 블록을 그대로 한 번 더 돌린다**(이번 주 구절 번호로 `km-dev-sermon.sql` 을 다시 만들어 `on conflict (id) do update` 로 갱신 · users 200 넘으면 스스로 멈춤 · `getWeeklyVerse` 에 `date` 를 싣는 것 그대로) → 위 curl 을 다시 돌려 `ready True` 를 본다. 그래도 `False` 면 멈추고 친구에게(개발 verses 에 이번 주 구절이 없을 수 있다).
- Step 7 · 8 의 회차가 `"state":"not-ready"` · `"total":0` 으로 끝나면(관문 도중 주가 바뀜) 같은 길: 이 Step 의 curl → `False` 면 T15 Step 6 블록 → 회차를 다시.

- [ ] **Step 5: 👤 친구 — 개발 앱에서 칸이 보이는지(문 `"test"` = 🧪 명단만)**

친구에게: 「PC 크롬에서 `http://localhost:8765/` 를 열고(위에 「개발 DB」 띠) 친구 개발 계정으로 로그인 → ⚙️ 설정에 **「💬 카톡으로 묵상 받기」** 칸이 보이나요? 오늘의 묵상 창(🌿 매일 묵상)에도 **「💬 카톡으로 매일 받기」** 단추가 보이나요?」

⚠️ **먼저 신원 — 친구 개발 계정의 로그인 신원은 어린 부서가 아니어야 한다**(교회학교 영아부 · 유아부 · 유치부 · 유년부 · 초등부 · 사랑부 · 중등부 1·2학년이 아님 — 교구 · 청년부 · 고등부 · 그 부서 교사 신원은 괜찮다). `KM_GUARDIAN_SINCE` 가 빈 값인 지금은 개발에서도 어린 부서가 **모두** 막힌다 — 그 신원이면 보호자 확인 전엔 칸이 안 보이고(아래 「🧪 명단」 갈림으로 잘못 읽힌다), 확인을 마쳤어도 kmStart 가 `guardian` 을 돌려 관문 ① · ② 가 카카오와 상관없는 까닭(「보호자(부모님) 확인을 마친 뒤에 쓸 수 있어요」)으로 떨어진다. 친구에게 그 계정의 소속을 여쭈어 어린 부서면 **어린 부서가 아닌 개발 신원으로 다시 로그인**해 달라고 한다. 이 신원을 Step 6~12(가족 단계 Step 11 포함)에서 그대로 쓴다.

기대: 둘 다 보인다. **안 보이면**(신원이 어린 부서가 아닌데도) 친구 개발 계정이 개발 🧪 명단(`ministryTesters`)에 없는 것이다 — 개발 DB 에는 시험 계정뿐이므로 개발 문을 `"on"` 으로 연다(그 사실을 `km-gates.md` 에 적는다):
```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-dev" --linked -f "$SP/km-dev-door-on.sql"
```
그 뒤 친구가 앱을 새로 고쳐 칸이 보이는지 다시 본다.

- [ ] **Step 5b: 어린 부서 막힘 — 개발 어린이 시험 계정 「카톡시험어린이」(카카오 메시지 없음 · 컨트롤러가 이 PC 크롬으로 · 개발 DB)**

`KM_GUARDIAN_SINCE` 가 빈 값인 지금은 **보호자 확인을 마친 어린이도 모두 막혀야** 한다(결정 파일 · T20c — 화면 입구는 보이지만 서버 kmStart 가 `guardian`). 카카오로 넘어가지 않으니 메시지 수(4통)는 그대로다. 이 계정은 **지우지 않고 T25 Step 1b 에서 다시 쓴다** — 앱 전체 보호자 확인 시각(`users.guardian_ok_at` · 처음 한 번만 적히고 다시 로그인해도 바뀌지 않는다)이 since 앞이라 그때 「옛 확인」 어린이가 된다.
- 신원(T25 도 이것으로 다시 로그인한다): 교회학교 · **초등부** · **3학년** · 이름 **「카톡시험어린이」** · 보호자 체크.
- 주소: **`http://127.0.0.1:8765/`** — Step 3 서버 그대로지만 주소(origin)가 달라 기기 저장이 따로다. 같은 크롬의 `localhost:8765` 에 로그인한 친구 개발 계정이 풀리지 않는다(`js/config.js` 는 `gocheok.onlybible.kr` 밖은 모두 개발 DB). 리다이렉트는 시크릿 글자 그대로라 127.0.0.1 에서 시작해도 카카오로 가면 연결이 끝날 수 있다 — 이 Step 은 서버가 `guardian` 으로 먼저 막으니 카카오로 가지 않아야 하고, 가면 셋째 갈림대로 동의하지 않는다.

Write 도구로 `$SP/km-dev-child.sql`(건수만 — user_id · 카카오 칸은 고르지 않는다 · 한글 SQL 은 파일로):
```sql
-- 개발 어린이 시험 계정 「카톡시험어린이」를 건수로만 본다(계획 T22 Step 5b · T25 Step 1b) — user_id · 카카오 칸은 고르지 않는다
do $$ begin
  if (select count(*) from public.users) > 200 then raise exception 'users 가 200 을 넘는다 — 운영일 수 있어 멈춘다'; end if;
end $$;
select (select count(*) from public.users u where u.name = '카톡시험어린이') as child_rows,
       (select count(*) from public.users u where u.name = '카톡시험어린이' and u.bu = '초등부' and u.guardian_ok_at is not null) as guardian_ok,
       (select count(*) from public.kakao_memo_links k join public.users u on u.id = k.user_id where u.name = '카톡시험어린이') as km_links;
```

개발 문을 이 Step 동안만 `"on"` 으로 둔다(어린이 계정은 🧪 명단이 아니다 — `"test"` 면 입구가 안 보이고 서버도 `closed`):
```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-dev" --linked "select value from public.app_config where key = 'kakaoMemoOpen'"
supabase db query --workdir "$SP/supa-dev" --linked -f "$SP/km-dev-child.sql"
```
기대: 문 `"test"`(Step 2) 또는 `"on"`(Step 5 갈림) · `child_rows 0 · guardian_ok 0 · km_links 0`(`child_rows 1` 이면 앞서 만든 같은 계정 — 그대로 쓴다). 문이 `"test"` 일 때만:
```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-dev" --linked -f "$SP/km-dev-door-on.sql"
```
기대: `kakaoMemoOpen | "on"`. (이미 `"on"` 이었으면 건너뛰고, 끝에서 되돌리지도 않는다.)

이 PC 크롬(전역 지침 — `list_connected_browsers` 로 이 PC 를 고른 뒤) 새 탭에서:
1. `http://127.0.0.1:8765/` — 위에 「개발 DB」 띠 → 로그인 화면에서 교회학교 · 초등부 · 3학년 · 「카톡시험어린이」 → 보호자 체크(「보호자(부모님)가 함께 확인했어요.」) → 들어간다.
2. 새로 고침 → ⚙️ 설정에 「💬 카톡으로 묵상 받기」 칸 · 🌿 매일 묵상 창에 「💬 카톡으로 매일 받기」 단추가 **보인다**(어린 부서는 앱 전체 보호자 확인이 있어야 입구가 보인다 — `kmVisible`).
3. 설정 [켜기] → 연결 판 [카카오로 연결하기] → 「보호자(부모님) 확인을 마친 뒤에 쓸 수 있어요」 글(서버 `guardian` — since 빈 값) → [확인]으로 닫는다.
4. 그동안 **보호자 확인 판**(제목 「💬 보호자(부모님) 확인」)은 **안** 뜨고 · 확인 번호 판도 안 뜨고(어린 부서 판정이 확인 번호보다 먼저) · 주소는 그대로 `127.0.0.1:8765`(카카오로 넘어가지 않는다).
5. 로그아웃하지 않고 탭만 닫는다(T25 Step 1b 가 같은 주소로 다시 연다).

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-dev" --linked -f "$SP/km-dev-child.sql"
supabase db query --workdir "$SP/supa-dev" --linked -f "$SP/km-dev-door-test.sql"   # 위에서 문이 "test" 였을 때만
```
기대: `child_rows 1 · guardian_ok 1 · km_links 0` · `kakaoMemoOpen | "test"`. `km-gates.md` 의 `childBlocked` 에 「예」.
갈림(모두 문을 먼저 되돌리고 **멈추고 컨트롤러에게**):
- 2 에서 입구가 안 보임 → `guardian_ok 0` 이면 보호자 체크를 빠뜨렸다(같은 신원으로 다시 로그인) · `1` 인데도 안 보이면 `kmVisible` 이 어긋남.
- 3 에서 **보호자 확인 판**이 뜸 → 개발 api 의 since 가 빈 값이 아니다(Step 0 이 올린 판이 아님) — **「닫기」만** 누른다(「보호자(부모님)가 확인했어요」 금지 — 확인 번호 뒤 카카오로 넘어간다).
- 3 에서 카카오 화면으로 넘어감 → 개발 api 에 T20c 가 없다(T20b 까지는 확인을 마친 어린이를 통과시킨다) 또는 판정이 어긋남. **동의하지 말고 탭을 닫는다** — 이 PC 크롬의 카카오 계정(친구)으로 동의하면 개발 어린이 계정에 친구 카카오가 이어지고 확인 메시지가 한 통 더 간다.

- [ ] **Step 6: 관문 ① 앞 — 👤 친구가 연결한다(확인 메시지 1통)**

친구에게: 「설정의 [켜기](또는 묵상 창 단추) → 연결 판의 [카카오로 연결하기] → 카카오 화면에서 동의 → `localhost:8765/kakao/` 에 「✅ 연결됐어요. 방금 카톡 『나와의 채팅』에 확인 메시지를 보냈어요」가 뜨나요? 카톡 『나와의 채팅』에 확인 메시지(「✅ 카톡으로 묵상 받기가 켜졌어요 …」 · 「앱 열기」 단추)가 왔나요? **이때 카카오 동의 화면에 보인 앱 이름**도 알려 주세요.」(이 앱은 사용자 0 이었으니 친구 계정도 처음 연결이라 동의 화면이 뜰 것이다.)

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-dev" --linked -f "$SP/km-dev-links.sql"
```
기대: 콜백 화면 성공 문구 · 확인 메시지 도착 · `rows 1 live 1 sent_today 0`. 콜백이 「잠시 뒤 다시 해 주세요」 · 「준비 중이에요」로 끝나면 **멈춘다**(`no-key` 면 T21 Step 6 의 이름 다섯 · `exchange` 면 개발 키 「카톡 묵상 개발」의 리다이렉트 `http://localhost:8765/kakao/` · 시크릿 ON 을 친구와 다시 — 그래도 안 되면 `/v2/user/me` 의 `property_keys` 거절일 수 있다 → 「갈림 표」 ㉣). 연결 판 뒤 카카오로 가지 않고 「보호자(부모님) 확인을 마친 뒤에 쓸 수 있어요」가 뜨면 친구 개발 신원이 어린 부서다(since 빈 값이라 막힘) — Step 5 의 ⚠️ 대로 어린 부서가 아닌 신원으로 다시 로그인한 뒤 이 Step 을 다시.

- [ ] **Step 7: 관문 ① — 손으로 회차 한 번 · 카드 도착(카드 1통) · 관문 ④ PC 카톡 그림**

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
bash "$SP/km-dev-internal.sh" '{"action":"internalKakaoMemoDaily","run":"a"}'
supabase db query --workdir "$SP/supa-dev" --linked -f "$SP/km-dev-links.sql"
```
기대: 응답 `"ok":true` · `"run":"a"` · `"state":"ran"` · `"total":1` · `"sent":1` · `"failed":0`(응답 어디에도 uuid · 토큰 꼴 없음) · `sent_today 1`.

친구에게: 「① 폰 카톡 『나와의 채팅』에 「🌿 오늘의 묵상 · …」 카드가 왔나요 — 그림 · 제목 · 질문 · 「묵상 펴 보기」 단추가 보이나요? ② 단추를 누르면 어디로 가나요(운영 앱 묵상 창이 정상 — 개발 카드 단추도 운영 주소이고, 같은 앱에 웹 도메인 `https://gocheok.onlybible.kr` 이 이미 있다 · 0단계 15)? ③ **PC 카카오톡**의 같은 『나와의 채팅』에서 카드 **그림이 보이나요**(관문 ④)?」

결과를 `km-gates.md` 의 `pcWebp`(보인다 / 안 보인다)에 적는다.

② 가 「카카오 쪽」이면 **멈춘다** — 같은 앱 「제품 링크 관리」에 웹 도메인 `https://gocheok.onlybible.kr` 이 있는데도 링크가 안 먹은 것이라 운영 카드도 같다. 친구와 그 화면(키가 안 나오는 화면)을 다시 본다.

- [ ] **Step 8: 관문 ① — 👤 친구가 카카오 쪽에서 메시지 동의만 거둔다 → 회차 → 끊김(scope) 확인**

친구에게: 「폰 카카오톡 › 더보기 › 설정 › 카카오계정 › **연결된 서비스 관리** › 「성경말씀 암송 (고척교회)」 에서 **『카카오톡 메시지 전송』 하나만** 거둘 수 있나요? 거둘 수 있으면 그것만 거둬 주세요(앱째 「연결 끊기」는 하지 마세요). 실제로 지나간 메뉴 이름(위 다섯 칸)도 그대로 알려 주세요.」

결과를 `oneItemRevoke`(된다 / 안 된다 — 안 되면 앱째 「연결 끊기」를 해 주시고 그렇다고 적는다) · `menuPath`(실제 메뉴 이름 · 위와 같다/다르다)에 적는다.

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-dev" --linked -f "$SP/km-dev-reset-sent.sql"
bash "$SP/km-dev-internal.sh" '{"action":"internalKakaoMemoDaily","run":"a"}'
supabase db query --workdir "$SP/supa-dev" --linked -f "$SP/km-dev-links.sql"
supabase db query --workdir "$SP/supa-dev" --linked "select note, total, sent, failed, ok from public.push_log where mode = 'kakao-daily' order by sent_at desc limit 1"
```
기대(메시지 동의만 거둔 경우): `ready_rows 1` → 응답 `"sent":0` · `"failed":1` · note 에 `broken:1` · 링크 `rows 1 live 0 broken_scope 1` → `scope402 = 예`. (앱째 끊은 경우: `broken_token 1` 이 정상 — `scope402 = 확인 못 함(앱째 끊음)`.) **카드는 오지 않아야 한다.**
메시지 동의만 거뒀는데 `broken_scope` 가 아니면(`live 1` 그대로 · `"system"` 이 note 에 있음 · `broken_token`) **멈춘다** → 「갈림 표」 ㉢.

- [ ] **Step 9: 관문 ① — 👤 다시 연결(확인 메시지 1통) · (할 수 있으면) 카카오 REST API 테스트 도구로 칸 이름 보기**

친구에게: 「개발 앱 묵상 창에 「카톡 연결이 끊겼어요 · 다시 연결」이 보이나요? 눌러서 다시 연결해 주세요(카카오가 메시지 동의를 다시 물어야 정상).」

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-dev" --linked -f "$SP/km-dev-links.sql"
```
기대: `rows 1 live 1 broken_scope 0`(다시 연결은 끊김을 지운다 · `sent_today` 는 그대로 — 「스펙과 다른 점」 2) · 확인 메시지 도착.

친구에게(되면 · 안 되면 「모름」): 「카카오 디벨로퍼스 › [도구] › [REST API 테스트] 에서 **앱 1639122 「성경말씀 암송 (고척교회)」**를 고르고 사용자 토큰을 받은 뒤 ① `GET /v2/user/scopes` — `talk_message` 줄의 `agreed` · `revocable` 값(참/거짓) ② `GET /v2/user/me` 에 `property_keys=["has_signed_up"]` — 응답 **맨 위 칸 이름만**(값은 빼고 · 예: id · connected_at …) · 오류면 오류 코드만 알려 주세요.」
→ `revocable` · `meFields`(이름들 또는 「모름」)에 적는다. `property_keys` 가 오류면 「갈림 표」 ㉣.

- [ ] **Step 10: 관문 ① — 👤 끄기 → 우리 줄이 지워지고 카카오 쪽은 메시지 동의만 거둬졌는지**

⚠️ 같은 앱(사실 표 C): 동의는 키가 아니라 **앱 단위**라 개발에서 끄면(talk_message 철회) 같은 카카오 계정의 운영 받기도 끊긴다. 지금은 운영이 안 열려 괜찮다 · 관문 ② 가족 계정은 이 앱에 한 번도 연결된 적이 없다(사용자 0). 운영을 연 뒤의 개발 시험은 운영에 묶이지 않은 계정으로 한다.

친구에게: 「⚙️ 설정 › 「💬 카톡으로 묵상 받기」 › [끄기] → 확인 판에서 끄기 → 「껐어요. 이제 보내지 않아요(이미 보낸 메시지는 카톡에 남아요).」가 뜨나요? 그다음 카카오톡 › 연결된 서비스 관리 › 「성경말씀 암송 (고척교회)」 에서 ① 『카카오톡 메시지 전송』이 **사라졌나요** ② 「성경말씀 암송 (고척교회)」 연결은 **그대로 남았나요**(닉네임 · 사진은 이 앱이 묻지 않아 다른 동의 줄은 없을 수 있어요)?」

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-dev" --linked -f "$SP/km-dev-links.sql"
```
기대: `rows 0` · ① 사라짐 → `offRevokes = 예` · ② 남음(연결 끊기를 부르지 않는다는 증거). ① 이 「그대로 있음」이면 `offRevokes = 아니오` → 「갈림 표」 ㉠. ② 가 「앱째 사라짐」이면 먼저 `grep -c 'user/unlink\|user/logout' supabase/functions/api/kakao-memo.ts` 가 0 인지 본다 — 0 이면 우리가 연결 끊기를 부른 것이 아니라 **이 앱의 동의 항목이 메시지 하나뿐이라 카카오가 목록에서 앱을 뺀 것**으로 보고 `offRevokes` 에 「예 · 앱째 사라짐(동의 항목 하나뿐)」으로 적고 계속한다(T23 Step 9 의 「앱째 사라짐」 줄이 방침 5항 문장을 바꾼다). 0 이 아니면 **멈춘다**(운영에 내면 그분의 이 앱 연결 전체가 지워진다 — 동의 · 회원 앱이 앞으로 쓸 카카오 기능까지).

- [ ] **Step 11: 관문 ② — 👤 가족 한 분(이 앱에 처음 연결 · 앱 멤버 아님)으로 한 바퀴(확인 메시지 1통)**

가족 한 분이 PC 앞에 계실 때(멤버 초대 · 카카오 디벨로퍼스 가입 없이 카카오 계정 그대로). 같은 앱이라 이 한 바퀴가 「앱 멤버가 아닌 계정에게 권한 신청 없이 나에게 보내기가 되는가」도 보여 준다(확인 메시지가 오면 예 — T25 ㉠ 은 운영에서 한 번 더 보는 가벼운 단계). ⚠️ **가족 단계의 개발 로그인 신원도 어린 부서가 아니어야 한다** — 앱 로그인은 Step 5 에서 확인한 친구 개발 계정(어린 부서가 아닌 신원)으로 하고, 카카오 로그인만 가족분 계정으로 한다(가족분 나이 · 소속과 상관없이 · 가족분 소속으로 개발 신원을 새로 만들지 않는다). `KM_GUARDIAN_SINCE` 가 빈 값이라 어린 부서 신원이면 kmStart 가 `guardian` 을 돌려 카카오 동의 화면까지 가지 못하고, 관문 ② 가 카카오와 상관없는 까닭으로 떨어진다. 「보호자(부모님) 확인을 마친 뒤에 쓸 수 있어요」가 뜨면 신원을 바꿔 이 Step 을 다시 한다.

친구에게: 「크롬 **새 시크릿 창**에서 `http://localhost:8765/` → 친구 개발 계정(아까 칸이 보였던 그 신원 — 어린 부서 신원 말고)으로 로그인 → 설정 [켜기] → [카카오로 연결하기] → 카카오 로그인 화면에서 **가족분 카카오계정**으로 로그인 → 동의 화면이 뜨면 **캡처**해 주세요(무엇무엇을 묻는지 · 「필수」 표시 · 앱 이름) → 동의 → 콜백 성공 문구 · 가족분 카톡 『나와의 채팅』에 확인 메시지가 왔나요? → 다시 설정에서 [끄기]. 캡처는 대화창에 올려 주셔도 됩니다(키 · 이메일 칸이 보이면 가려서).」

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-dev" --linked -f "$SP/km-dev-links.sql"
```
기대: 끄기 뒤 `rows 0` · 가족분 확인 메시지 도착. 캡처에서 `nickAsked`(닉네임 동의가 함께 떴다 예/아니오 — 기대 「아니오」(이 앱은 닉네임 「사용 안 함」) · 그래도 본 그대로 적는다) · 동의 화면 항목 목록(기대: 메시지 전송 하나) · `appName`(동의 화면 앱 이름 — 기대 「성경말씀 암송 (고척교회)」 · 운영과 같은 앱이라 이것으로 한 번에 확정 · T25 ㉠ 은 운영에서 한 번 더 본다)을 `km-gates.md` 에 적는다.

끈 뒤 친구에게 하나 더(스펙 관문 ② 「끄기 뒤 철회됐는지」 — Step 10 은 이 앱 Owner(멤버)인 친구 계정으로만 봤다): 「가족분 카카오톡 › 설정 › 카카오계정 › 연결된 서비스 관리 › 「성경말씀 암송 (고척교회)」에서 『카카오톡 메시지 전송』이 **사라지고** 앱 연결은 **남았나요**?」 → `km-gates.md` 의 `offRevokesFirst`(예/아니오)에 적는다. 「아니오」(메시지 동의가 남음)면 「갈림 표」 ㉠ 과 같은 길로 간다. 앱째 사라졌으면 Step 10 과 같이 **멈춘다**.

- [ ] **Step 12: 관문 ③ — 👤 폰에서 비밀번호 없이 동의 화면까지 가는지(메시지 없음)**

친구에게: 「크롬 **새 시크릿 창**(카카오 로그인 안 된 창)에서 `http://localhost:8765/` → 친구 개발 계정 로그인 → [켜기] → [카카오로 연결하기] → 카카오 화면이 뜨면 **주소창 주소를 통째로 복사**해 PC 카톡 『나와의 채팅』으로 폰에 보내 주세요. **15분 안에** 폰에서 ⓐ 카톡 안에서 그 링크를 눌러 열기 ⓑ 링크를 길게 눌러 기본 브라우저(크롬/사파리 · 삼성 인터넷)로 열기 — 두 경우 각각 **카카오 비밀번호를 묻지 않고**(카카오톡으로 로그인 단추 등) 동의 화면 또는 「계속하기」 화면까지 가나요? **거기서 멈추고 그 화면의 단추는 누르지 마세요**(동의를 누르면 콜백은 localhost 로 돌아오려다 실패하지만, 카카오에는 『카카오톡 메시지 전송』 동의가 다시 생깁니다 — 동의는 앱 단위라 운영 첫 관문 ㉡ 에서 동의 화면이 안 뜰 수 있어요). 눌렀으면 눌렀다고 알려 주세요.」

기대: ⓐ ⓑ 모두 「비밀번호 없이」 → `phoneNoPw = 예(ⓐ 예 · ⓑ 예)`. 하나라도 비밀번호 화면이면 「갈림 표」 ㉤. 동의를 눌렀는지도 `phoneNoPw` 칸에 「동의 누름 예/아니오」로 함께 적는다(T25 Step 5 ① 이 읽는다).

- [ ] **Step 13: 관문 결과를 `$SP/km-gates.md` 로 정리하고 친구에게 알린다(Write 도구)**

```markdown
# 카톡 묵상 개발 관문 결과 (T22 · 앱 1639122 의 개발 키 「카톡 묵상 개발」 · 값이 아니라 보인 그대로)

개발 문 처음 값: (Step 2) · 이번에 연 값: "test" / "on"(Step 5 갈림이면)

| 칸 | 결과 | 근거 · 쓰는 곳 |
|---|---|---|
| appName | 동의 화면 앱 이름: …(기대 「성경말씀 암송 (고척교회)」 = km-stage0.md 1 · 같다/다르다) | 관문 ② 캡처 · 운영과 같은 앱이라 곧 운영 이름 · T23 GATE.appName |
| nickAsked | 예 / 아니오(기대 아니오 — 닉네임 「사용 안 함」) | 관문 ② 캡처 · T23 GATE.nickAsked · T25 ㉠ 에서 운영 화면과 다시 |
| 동의 화면 항목 | (캡처에서 본 항목 · 필수/선택 표시) | 관문 ② |
| 앱 멤버 아닌 계정에 나에게 보내기 | 예 / 아니오(가족분 확인 메시지 도착) | 관문 ② Step 11 · T25 ㉠ 은 운영에서 한 번 더 |
| oneItemRevoke | 예 / 아니오 | 관문 ① Step 8 · T23 GATE.oneItemRevoke |
| menuPath | 위와 같다 / 다르다(실제: …) | T23 방침 경로 글 |
| scope402 | 예 / 아니오 / 확인 못 함 | 관문 ① Step 8 · 방침 5항 「두 달 안에」 · 결과 나누기 표 |
| offRevokes | 예 / 아니오 | 관문 ① Step 10 · 끈 뒤 문구 |
| offRevokesFirst | 예 / 아니오 | 관문 ② Step 11(처음 연결한 계정의 끄기 뒤) · 끈 뒤 문구 |
| 앱 연결 남음(연결 끊기 안 함) | 예 / 아니오 | 관문 ① Step 10 |
| revocable | 참 / 거짓 / 모름 | Step 9 도구 |
| meFields | (칸 이름들) / 모름 | Step 9 도구 · 서버는 id 만 읽는다 |
| phoneNoPw | ⓐ 예/아니오 · ⓑ 예/아니오 · 동의 누름 예/아니오 | 관문 ③ · 「동의 누름」은 T25 Step 5 ① |
| pcWebp | 보인다 / 안 보인다 | 관문 ④ |
| 카드 단추가 간 곳 | 운영 묵상 창 / 카카오 쪽 | Step 7 |
| childBlocked | 예 / 아니오(입구 보임 · 「보호자(부모님) 확인을 마친 뒤에 쓸 수 있어요」 · 보호자 확인 판 안 뜸 · 카카오로 안 감 · km_links 0) | Step 5b · since 빈 값 · 개발 어린이 시험 계정 「카톡시험어린이」(초등부 3학년 · `127.0.0.1:8765` · 남겨 둠 — T25 Step 1b) |
```

친구에게 한글로 이 표를 보낸다. **갈림 표에 걸린 칸이 있으면** 다음 Step 에서 그 줄대로.

- [ ] **Step 14: 갈림 표 — 결과에 따라(걸린 줄만 한다)**

| | 걸린 결과 | 하는 일 |
|---|---|---|
| ㉠ | `offRevokes = 아니오` 또는 `offRevokesFirst = 아니오`(끈 뒤에도 카카오에 메시지 동의가 남음) | 우리 줄은 이미 지워진다(철회가 실패해도 줄은 지움 — T10). **끈 뒤 문구에 카카오 쪽에서 거두는 곳을 더한다** → Step 15 |
| ㉡ | 친구가 「연결 판에 카카오 화면 앱 이름을 적자」고 할 때(선택 · 스펙 「확인한 뒤에만 적는다」) | Step 16 |
| ㉢ | 메시지 동의만 거뒀는데 `-402`(broken scope)가 아님 | **멈춘다** — 결과 나누기 표(T7 `kmClassifySend`)와 방침 5항 「두 달 안에」의 근거가 흔들린다. 「두 달 안에」는 정리(보내기 성공 기준 60일)라 그대로 참이지만, 표는 친구와 다시 정하고 고침은 새 작은 Task(실패 시험부터 — `tests/kakao-memo-pure.test.cjs` 의 나누기 줄) |
| ㉣ | `/v2/user/me` 의 `property_keys` 가 거절됨(Step 6 연결 실패 · Step 9 도구 오류) | **멈춘다** — 새 작은 Task: `tests/kakao-memo-api.test.cjs` 에서 me 주소에 `property_keys` 가 **없다**는 실패 시험 → `kakao-memo.ts` 의 me 주소에서 그 꼬리를 뺀다(서버는 그대로 `id` 만 읽고 본문은 버림) → `node --test tests/kakao-memo-api.test.cjs` 통과 확인 → 경로 커밋(다음 응답에서 · 도구 함정 ③: `git add -- supabase/functions/api/kakao-memo.ts` · `git add -- tests/kakao-memo-api.test.cjs` · `git diff --cached --stat` · 커밋 — `deploy-fn.py` 는 올라갈 파일이 커밋되지 않았으면 배포를 막는다) → 개발 배포(`python tools/deploy-fn.py api --dev --allow-ahead`) → Step 6 부터 다시 |
| ㉤ | 폰에서 비밀번호 화면(관문 ③ 실패) | **멈춘다** — 「카카오 SDK 간편로그인」 길(이 앱(1639122)의 JavaScript 키 — 앱 › 플랫폼 키 › JavaScript 키 — 로 `Kakao.Auth.authorize` · 그 code 를 전용 REST 키로 바꿀 수 있는지)은 이 계획 밖(친구와 정한 뒤 새 작은 계획 — 실패 시험부터) · 친구와 다시 |
| ㉥ | PC 카톡에서 그림이 안 보임(관문 ④ 실패) | **멈춘다** — PC 카톡용 JPG 사본(`img/share/kk/` · 도구 · `kmFeedTemplate` 그림 주소)은 이 계획 밖(친구와 정한 뒤 새 작은 계획 — 실패 시험부터) · 친구와 다시(「PC 는 그림 없이 받아들인다」로 정하면 계속) |
| ㉦ | `nickAsked = 예` | 코드 고침 없음 — T23 방침 세 자리에 별명 문장(T23 GATE) |
| ㉧ | `menuPath = 다르다` | 코드 고침 없음 — T23 의 경로 글을 실제 이름으로(T23 Step 9) |

- [ ] **Step 15: (㉠ 일 때만) 끈 뒤 문구 — 실패 시험 → 고침 → 통과 → 커밋**

먼저 덧붙일 둘째 문장(아래 TAIL)을 `km-gates.md` 의 `oneItemRevoke` 로 고른다(스펙 「항목 하나만 철회되는지 … 안 되면 「연결 끊기」로 적는다」 · T23 방침의 `REVOKE` 갈림과 같은 값 — 방침과 화면이 다른 말을 하지 않게):
- `oneItemRevoke = 예` → TAIL = `카카오 쪽 『카카오톡 메시지 전송』 동의는 카카오톡 설정의 『연결된 서비스 관리』에서 거두실 수 있어요.`
- `oneItemRevoke = 아니오` → TAIL = `카카오 쪽 정보는 카카오톡 설정의 『연결된 서비스 관리』에서 『성경말씀 암송 (고척교회)』를 「연결 끊기」 하시면 지워져요.`(『』 안은 `km-gates.md` 의 `appName` — 운영과 같은 앱 · 다르면 그 이름 · 받침에 맞춰 을/를)

시험 블록을 Write 도구로 `$SP/km-t22-off.cjs` 에 만든다(블록으로 감싸 기존 시험 파일의 이름과 겹치지 않는다 · `kmTail22` 는 고른 TAIL 한 줄만 남긴다 · 역빗금 없음):
```javascript
{
  // T22 관문 ① · ② — 앱에서 꺼도 카카오 쪽 『카카오톡 메시지 전송』 동의가 남는 경우(offRevokes · offRevokesFirst = 아니오) 끈 뒤 문구가 거두는 곳을 알린다
  // kmTail22 는 km-gates.md 의 oneItemRevoke 로 고른다 — 「예」 줄 · 「아니오」 줄 가운데 하나만 남긴다
  const kmTail22 = "카카오 쪽 『카카오톡 메시지 전송』 동의는 카카오톡 설정의 『연결된 서비스 관리』에서 거두실 수 있어요.";   // oneItemRevoke 예
  // const kmTail22 = "카카오 쪽 정보는 카카오톡 설정의 『연결된 서비스 관리』에서 『성경말씀 암송 (고척교회)』를 「연결 끊기」 하시면 지워져요.";   // oneItemRevoke 아니오
  const { test: kmT22 } = require("node:test");
  const kmA22 = require("node:assert/strict");
  const kmFs22 = require("node:fs");
  const kmPath22 = require("node:path");
  kmT22("T22 끈 뒤 문구 — 우리 쪽은 바로 지움 · 이미 보낸 메시지는 남음 · 카카오 쪽 동의는 거두는 곳 안내", () => {
    const src = kmFs22.readFileSync(kmPath22.join(__dirname, "..", "js", "kakao-memo.js"), "utf8");
    // 주석 줄은 빼고 본다 — T18 의 주석에 「카카오 연결까지 지워요」라고 쓰지 않는다는 말이 있다(04-D 시험의 codeOnly 와 같은 뜻)
    const code = src.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith("//")).join(" ");
    kmA22.ok(code.includes("껐어요. 이제 보내지 않아요(이미 보낸 메시지는 카톡에 남아요)."), "끈 뒤 첫 문장이 바뀌었다");
    kmA22.ok(code.includes(kmTail22), "카카오 쪽 동의를 거두는 곳 안내가 없다");
    kmA22.ok(!code.includes("카카오 연결까지 지워"), "우리는 연결 끊기를 부르지 않는다");
    kmA22.ok(!code.includes("연결도 끊"), "앱에서 끄면 카카오 연결도 끊긴다고 쓰지 않는다");
  });
}
```
```bash
cd C:/Projects/v2-wt/kakao-memo
node -e "const fs=require('fs'); fs.appendFileSync('tests/kakao-memo-front.test.cjs', fs.readFileSync(process.argv[1],'utf8'))" "C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad/km-t22-off.cjs"
node --test tests/kakao-memo-front.test.cjs 2>&1 | grep -E "^# (pass|fail)"
```
기대: `# fail 1`(새 블록만 — 「카카오 쪽 동의를 거두는 곳 안내가 없다」).

`js/kakao-memo.js` 를 Edit 한다(설계 「② 설정」의 끈 뒤 문장 — T18 이 글자 그대로 넣었다 · 파일에 하나뿐인지 먼저 `grep -c` 로 본다).
찾을 글:
```text
껐어요. 이제 보내지 않아요(이미 보낸 메시지는 카톡에 남아요).
```
바꿀 글(뒤 문장은 위에서 고른 TAIL — 아래는 `oneItemRevoke = 예` 일 때 · 「아니오」면 그 TAIL 로):
```text
껐어요. 이제 보내지 않아요(이미 보낸 메시지는 카톡에 남아요). 카카오 쪽 『카카오톡 메시지 전송』 동의는 카카오톡 설정의 『연결된 서비스 관리』에서 거두실 수 있어요.
```
`oneItemRevoke = 아니오` 일 때 바꿀 글:
```text
껐어요. 이제 보내지 않아요(이미 보낸 메시지는 카톡에 남아요). 카카오 쪽 정보는 카카오톡 설정의 『연결된 서비스 관리』에서 『성경말씀 암송 (고척교회)』를 「연결 끊기」 하시면 지워져요.
```
```bash
cd C:/Projects/v2-wt/kakao-memo
node --test tests/kakao-memo-front.test.cjs tests/lazy-load.test.cjs 2>&1 | grep -E "^# (pass|fail)"
```
기대: `# fail 0`. 다음 응답에서(도구 함정 ③) 커밋:
```bash
cd C:/Projects/v2-wt/kakao-memo
git add -- js/kakao-memo.js
git add -- tests/kakao-memo-front.test.cjs
git diff --cached --stat
git commit -m "fix(kakao-memo): 끈 뒤 문구 — 카카오 쪽 메시지 동의는 연결된 서비스 관리에서 거두는 길을 알림(개발 관문 ①)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD | tail -4
```
기대: 두 파일만.

- [ ] **Step 16: (㉡ 일 때만) 연결 판에 카카오 화면 앱 이름 한 줄 — 실패 시험 → 고침 → 통과 → 커밋**

앱 이름은 `km-gates.md` 의 `appName`(관문 ② 에서 본 이름 — 운영과 같은 앱이라 곧 운영 이름 · 기대 「성경말씀 암송 (고척교회)」 = `km-stage0.md` 1)이다. 아래 글은 그 이름일 때다 — 관문 ② 에서 다른 이름을 봤으면 두 곳(시험 · 고침)을 그 이름으로 쓴다.
`$SP/km-t22-name.cjs`(Write 도구):
```javascript
{
  // T22 ㉡ — 연결 판에 카카오 화면에 보일 앱 이름을 적는다(0단계 1 · 관문 ② 로 확인한 뒤에만 · 처음 연결하는 분 · 다시 연결하는 분 모두 참인 말)
  const { test: kmT22n } = require("node:test");
  const kmA22n = require("node:assert/strict");
  const kmFs22n = require("node:fs");
  const kmPath22n = require("node:path");
  kmT22n("T22 연결 판 — 카카오 화면 앱 이름 한 줄", () => {
    const src = kmFs22n.readFileSync(kmPath22n.join(__dirname, "..", "js", "kakao-memo.js"), "utf8");
    kmA22n.ok(src.includes("카카오 화면이 나오면 동의해 주세요(전에 동의하신 분은 바로 돌아와요). 카카오 화면에는 『성경말씀 암송 (고척교회)』로 보여요."), "연결 판에 카카오 화면 앱 이름이 없다");
  });
}
```
```bash
cd C:/Projects/v2-wt/kakao-memo
node -e "const fs=require('fs'); fs.appendFileSync('tests/kakao-memo-front.test.cjs', fs.readFileSync(process.argv[1],'utf8'))" "C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad/km-t22-name.cjs"
node --test tests/kakao-memo-front.test.cjs 2>&1 | grep -E "^# (pass|fail)"
```
기대: `# fail 1`.

`js/kakao-memo.js` Edit — 찾을 글(설계 연결 판 넷째 줄 · 하나뿐):
```text
카카오 화면이 나오면 동의해 주세요(전에 동의하신 분은 바로 돌아와요).
```
바꿀 글:
```text
카카오 화면이 나오면 동의해 주세요(전에 동의하신 분은 바로 돌아와요). 카카오 화면에는 『성경말씀 암송 (고척교회)』로 보여요.
```
```bash
cd C:/Projects/v2-wt/kakao-memo
node --test tests/kakao-memo-front.test.cjs tests/lazy-load.test.cjs 2>&1 | grep -E "^# (pass|fail)"
```
기대: `# fail 0`. 다음 응답에서 커밋(경로 둘 · `fix(kakao-memo): 연결 판에 카카오 화면 앱 이름(0단계 확인)` · Co-Authored-By 줄) · `git show --stat HEAD | tail -4`.

- [ ] **Step 17: (Step 15 · 16 을 했으면) 개발 화면 다시 확인**

친구에게: 「`http://localhost:8765/` 새로 고침 → 연결 판(설정 [켜기])의 글 · 끄기 뒤 글이 바뀌었나요?」(연결 · 끄기를 다시 하면 메시지가 한 통 더 간다 — 글만 보시려면 [켜기]로 판만 열고 닫는다.) 기대: 바뀐 글.

- [ ] **Step 18: 시험 설교를 지우고 · 개발 문을 처음 값으로 · 서버를 끈다**

지우기 SQL 은 **T15 Step 6 이 이미 만든** `$SP/km-dev-sermon-drop.sql` 을 그대로 돌린다(다시 만들지 않는다 — 이미 있는 파일은 Read 없이 Write 하면 거절되고, 두 판의 지우는 id 가 갈릴 수 있다 · users 200 에서 스스로 멈춤은 그 파일에 있다).
```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
grep -oE "id = '[^']+'" "$SP/km-dev-sermon-drop.sql" | sort | uniq -c
grep -c "users) > 200" "$SP/km-dev-sermon-drop.sql"
```
기대: `2 id = 'km-dev-sermon'`(지우기 한 줄 · 남은 수 한 줄 — Step 4 에서 다른 id 로 맞췄으면 그 id) 한 가지뿐 · `1`. id 가 Step 4 에서 본 시험 설교 id 와 다르거나 두 가지 넘게 나오면 **돌리지 않고 멈춘다**(엉뚱한 설교를 지우지 않게).

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-dev" --linked -f "$SP/km-dev-links.sql"
supabase db query --workdir "$SP/supa-dev" --linked -f "$SP/km-dev-sermon-drop.sql"
supabase db query --workdir "$SP/supa-dev" --linked -f "$SP/km-dev-door-restore.sql"
taskkill //PID "$(cat "$SP/km-8765.pid")" //F
netstat -ano | grep -E ':8765 .*LISTENING' || echo "8765 비어 있음"
```
기대: 링크 `rows 0`(남은 줄이 있으면 먼저 `bash "$SP/km-dev-internal.sh" '{"action":"internalKakaoMemoPurge","all":true}'` → `remaining 0`) · `left_rows 0` · `door_rows 0`(Step 2 에서 한 행이었으면 restore 대신 그 값으로 문을 다시 쓴다) · `8765 비어 있음`. **내가 띄운 PID 만** 끈다.
개발 어린이 시험 계정 「카톡시험어린이」 · `$SP/km-dev-child.sql` · `$SP/km-dev-door-on.sql` · `$SP/km-dev-door-restore.sql` 은 **지우지 않는다**(T25 Step 1b 가 다시 쓴다 · 그 계정은 개발 연결 0줄 — Step 5b 의 `km_links 0`).

- [ ] **Step 19: 친구에게 알린다**

친구에게 한글로: 관문 표(`km-gates.md` · `childBlocked` 포함) · 갈림이 있었으면 고친 커밋 · 「시험 설교 지움 · 개발 문 닫음 · 개발 DB 연결 0줄 · 개발 어린이 시험 계정 「카톡시험어린이」는 T25 에서 보호자 확인 판을 보려고 남겨 둠」 · 다음은 T23(개인정보 안내 세 자리 — **스토어 심사 중인 판이 있는지** 먼저 여쭘).

---

## Task 22b: 카카오 간편로그인으로 연결 — 두 번째 판 「카카오톡 열기」 손길에서 `Kakao.Auth.authorize` · SDK 는 한 곳 · 없으면 서버 주소 · 시간 초과 글(실패 시험부터 · 한 커밋)

> 12-24 갈림 ㉤ 뒤(T22 Step 12 관문 ③: ⓐ 카톡 안 예 · ⓑ 폰 크롬 아니오 — 카카오계정 · 비밀번호 화면). 친구 「간편로그인으로 진행」(조사 B + A 안내 글 · `.superpowers/sdd/km-passwordless-research.md`).
> 구현 한 바퀴(실패 시험 → 구현 → 커밋)는 나누지 않는다. 사람과 함께 하는 확인은 다음 절 **Task 22b-2**.

**보내기 전(컨트롤러 · 12-24 검증 지적):** 원래 worktree 에 계획서(이 절) · 설계서(끝 절 「12-24 갈림 ㉤ 뒤」)가 커밋 안 된 채 있다. 구현 에이전트를 보내기 전에 컨트롤러가 그 두 파일을 **경로를 하나씩** 지정해 먼저 커밋한다(`js/config.js` 는 그대로 둔다). 안 그러면 Step 1(` M js/config.js` 한 줄)과 Step 7(설계서 +1)에서 구현자가 멈춘다.

**확인할 것(맨 앞 — 설계 D1~D9 와 어긋나거나 설계에 없던 것 · 12-24 코드에서 찾음 · 13~15 는 12-24 검증 지적 · 컨트롤러가 먼저 본다):**
1. **pray-share.js 도 지연 파일이다** — `LAZY_JS.prayShare`(`app.js:198` · 보내기 단추를 누를 때만 실림). 카톡 묵상 판을 여는 때엔 `pshKakaoLoad` 가 대개 **없다**. 가장 작은 해법: `kmSdkLoad()` 가 `pshKakaoLoad` 가 없으면 `app.js` 의 `loadLazyJs('prayShare')`(`app.js:217-231` · 같은 파일을 두 번 받지 않음 · 이미 실렸으면 바로 풀림)로 먼저 받은 뒤 `pshKakaoLoad()` 를 부른다. 두 파일 모두 보통 `<script>`(맨 위 `function` = 전역)라 범위 문제는 없다. SDK 를 싣는 곳은 그대로 `pshKakaoLoad` 하나(`js/pray-share.js:1878-1893` — `window.Kakao.Share` 가 이미 있으면 다시 싣지 않고 init 만 · `relay.js` 의 `rlKakaoLoad` 가 먼저 실었어도 같다).
2. **개발 JS 키가 이미 작업 트리에 들어왔다** — 이 브리프를 쓰는 동안 `js/config.js` 가 ` M`(처음 `git status` 는 깨끗했다) · `DEV.KAKAO` **값 있음 · 32자 hex · 운영 키와 다름**(값은 보지 않고 참/거짓만). 그 때문에 `tests/pray-share.test.cjs:668-669`(「localhost → 빈 값」 · 「미리보기 주소 → 빈 값」)가 떨어지고 `python tools/preflight.py` [3] 이 **지금 그 1건으로 막힌다**. ⚠️ **그 시험의 실패 출력은 키 값을 그대로 찍는다**(`assert.equal` 의 actual) — 그 시험 · preflight 는 요약 줄만 본다. → Step 4 에서 두 줄을 「`DEV.KAKAO` 와 같다 · 값은 `assert.ok` 로만」으로 고친다(비어 있어도 · 들어 있어도 통과). `js/config.js` 자체를 커밋할지(공개용 JS 키 · 운영 키는 이미 커밋됨 · 합치면 다른 세션 localhost 에도 📤 카카오 단추가 뜬다)와 `js/config.js:16` 주석 「개발 주소는 콘솔에 등록하지 않아 빈 값」은 **컨트롤러 · 친구가 정한다 — 이 Task 는 `js/config.js` 를 add 하지 않는다.**
3. **두 번째 판 글 — copy-truth 로 D4 와 다르게 쓴 셋:** (a) 카카오톡 간편로그인 화면의 단추 이름 [동의하고 계속하기] 는 본 적이 없다(이미 동의한 분은 다른 화면일 수 있다) → 「동의를 마친 뒤」로 쓰고, T22b-2 가 실제 단추 이름을 `easyLogin` 칸에 적는다. (b) 「저절로 돌아오지 않는다」 → 「저절로 돌아오지 않을 수 있어요」(카카오 FAQ 는 손수 돌아가야 한다지만 안드로이드는 카카오톡이 닫히며 크롬이 다시 보일 수 있다 — 모름). (c) **PC 는 SDK 도 카카오톡을 열지 않는다**(SDK 사본 `kakao.js:2141-2148` `isSupportEasyLogin` = iOS · 안드로이드만) → PC 두 번째 판은 제목 「💬 카카오에서 동의하기」 · 단추 「카카오 화면 열기」 · 대체 링크 없음(같은 계정 로그인 길) · 글은 계정 로그인 안내 한 줄만(「폰에서 하시면 더 쉬워요.」는 연결 판 tip 에 이미 있어 두 판에 걸쳐 되풀이하지 않는다 — 확인할 것 15). 폰 · 아이폰 앱은 D3 그대로 「💬 카카오톡에서 동의하기」 · 「카카오톡 열기」. PC 도 SDK(JS 키) 길은 탄다 — T22b-2 의 「JS 키 code → 전용 REST 키 교환」 관문을 PC 로 본다(D8).
4. **연결 판 두 줄이 SDK 길에서 사실이 아니다** — `kmPanelHtml` 「카카오 화면이 나오면 동의해 주세요(전에 동의하신 분은 바로 돌아와요).」(`js/kakao-memo.js:39`): SDK 길은 카카오톡에서 동의한 뒤 손수 돌아와야 해 「바로 돌아와요」가 거짓 → 「카카오가 『카카오톡 메시지 전송』 동의를 물으면 동의해 주세요.」 · 아이폰 앱 줄 「사파리가 열려요…」(`:35`): SDK 길은 카카오톡이 열릴 수 있다 → 연결 판에서 빼고 두 번째 판에 「카카오톡이 안 열리면 사파리가 열릴 수 있어요」. 시험 `tests/kakao-memo-front.test.cjs:313,315,330` 을 함께 고친다. ⚠️ T22 Step 16(갈림 ㉡ · 앱 이름 한 줄)은 **옛 줄을 찾을 글로** 쓴다(`task-22-brief.md:441,454,458`) — ㉡ 을 하게 되면 새 줄로 바꿔 쓴다. 설계서 `:186 · :189` 의 옛 글은 끝 절 「12-24 갈림 ㉤ 뒤」가 덮는다.
5. **콜백이 아이폰 앱 안에서 열린다(SDK 길)** — SDK 는 code 를 받은 **원래 탭**(아이폰 앱이면 Capacitor 웹뷰)에서 `location.href = redirectUri?code=…` 로 간다. Capacitor 6 은 앱 주소로 시작하는 이동을 웹뷰 안에 둔다(조사 B · `WebViewDelegationHandler.swift`) → `kakao/` 가 **앱 안**에서 열리는데 state.env = `ios-app` 이라 지금은 「앱으로 돌아가기」(`gocheokmemorize://home`) + 「이 사파리 창은 닫으셔도 돼요」(`kakao/kakao.js:33`)가 뜬다 — 사실이 아니다. 가장 가까운 안: `kmcbShow` 가 `window.Capacitor.isNativePlatform()`(= `js/push.js:7-10` `isNativeApp` 과 같은 판별)이면 「앱 화면으로」 `/`(`kmcbBack` 셋째 인자 `inApp`). 앱 밖(사파리 — SDK 가 카톡을 못 열어 사파리로 간 경우 · 대체 링크)이면 지금 그대로. 콜백 페이지에 Capacitor 다리가 주입되는지는 **실기기로만**(T25).
6. **시간 초과** — 서버 `kmFinish` 는 error 가 오면 모두 `denied`(+env)(`supabase/functions/api/kakao-memo.ts:648-650`) → 콜백이 **주소의 error** 로 고른다. 망 끊김 · `SUPA` 없음에도 시간 초과 글(D5 「서버 답과 상관없이」). 글은 D5 의 예가 아니라 「카카오 동의를 기다리다 시간이 지났어요. 아직 연결되지 않았다면 앱에서 [카카오로 연결하기]를 다시 눌러 주세요」 — 연결을 마친 뒤에도 이 글이 뜰 수 있다(확인할 것 14). 글의 원본인 설계서 「결과 · 오류 → 화면 문구」 표(`:198-215`)에 콜백 `timeout` 한 줄을 더해 콜백 시험 ③ 이 글자를 맞댄다(D9 는 끝 절만 말하지만 표가 글의 원본 — 그 한 줄은 구현 커밋에 함께).
7. **SDK 가 state 를 다루는 꼴** — 안드로이드 intent 에 state 를 인코딩 없이 싣는다(SDK 사본 `:2269` `S.com.kakao.sdk.talk.state=${state}`). 우리 state 는 `{판}.{iv}.{암호문}` base64url(`kakao-memo.ts:83,105`)이라 `;` · `#` 가 없어 괜찮다. redirect_uri 는 받은 글자 그대로 인가 주소에 싣는다(`:2213`) → 교환 때 `conf.redirect` 와 같은 글자(KOE303 없음).
8. **SDK `authorize` 는 시간 초과면 거절도 한다**(`:2296-2303` reject + redirect) — 받지 않으면 처리 안 된 거절 → `kmAuthorizeOrGo` 가 삼킨다. 규칙은 optional 칸만(`:2085-2104` `rules$7.authorize`) — 글자가 아닌 값이면 던진다 → 던지면 서버 주소로.
9. **시험의 kauth 이동 고정(front `:340 · :362 · :413 · :438`)은 그대로 둔다** — 가짜 세상 기본값은 SDK 가 없어 두 번째 판 → 서버 주소로 가기 때문. 바뀌는 것은 판 수(`:409 · :437` 의 1 → 2)와 아이폰 판 줄(`:313 · :315 · :330`). `tests/kakao-memo-pure.test.cjs:212` 는 서버 `kmAuthUrl` 이라 그대로.
10. **콜백 CSP(`kakao/index.html:7`)는 그대로** — 콜백은 SDK 를 싣지 않는다. 앱 본체 `index.html` 에는 CSP meta 가 없어 SDK 의 code 묻기(XHR `kauth.kakao.com/apiweb/code.json`)가 막히지 않는다. `appModal`(`app.js:3586-3610`)은 누름 처리 안에서 바로 `resolve` 하므로 `.then` 은 같은 손길 안에서 돈다(사이에 기다림을 넣으면 안 된다 — 시험 ⑤c 의 `syncTap` 이 지킨다: 12-24 검증에서 누름 뒤에 `kmSdkLoad().then` 을 끼워도 옛 시험이 모두 통과했다).
11. **개발 서버** — `127.0.0.1:8765` 에 python(PID 는 `$SP/km-8765.pid` 와 같음 · T22 Step 3 이 띄움)이 **127.0.0.1 에만** 묶여 떠 있다. 폰 포트 포워딩의 대상 칸은 `127.0.0.1:8765` 로 적는다. 폰 · PC 모두 주소창은 `http://localhost:8765`(JavaScript SDK 도메인 · 리다이렉트가 localhost — 127.0.0.1 로 열면 카카오가 거절한다).
12. **교환 실패는 화면에서 까닭이 안 보인다** — 서버는 토큰 응답에 refresh 가 없거나 200 이 아니면 `exchange`(`kakao-memo.ts:673`) → 콜백은 「잠시 뒤 다시 해 주세요」뿐(KOE 코드 없음). JS 키 code 를 전용 REST 키로 바꿀 수 있는지 · 리프레시 토큰이 오는지는 문서에 없다(조사 B 위험 ⑴ ⑸) → T22b-2 갈림 ㉮.
13. **SDK 기다림에 한도를 둔다(Important)** — `kmSdkLoad` 는 거절하지 않지만, 안에서 부르는 `loadLazyJs`(`app.js:217-231`)에는 시간 한도가 없고 `pshKakaoLoad` 는 `KAKAO_LIMIT` 20초다. `Promise.all([api.kmStart, kmSdkLoad()])` 로 그대로 기다리면 pray-share.js(약 197KB) 받기가 멈출 때 `kmBusy` 가 true 로 남아 [카카오로 연결하기]가 새로 고침 전까지 먹지 않는다(전에는 kmStart 만 기다렸다 — 「연결은 늘 할 수 있다」가 깨짐). → `kmSdkWait()` 가 `KM_SDK_WAIT`(4초)와 경주해 넘으면 null(서버 주소 길)로 두 번째 판을 연다. 한도 뒤에 SDK 가 와도 이번 판은 서버 주소 길이고, 다음 누름엔 `pshKakaoLoad` 가 기억해 둔 약속을 바로 준다(`pshKakaoP` · 실패는 잊고 다시). 연결 판을 열 때 미리 받기(`kmSdkLoad()`)는 그대로라 대개 한도 전에 준비된다. 시험 ⑤c `'hang'` · `'lazyhang'`. (다른 안 — 미리 받은 결과를 모듈 변수에 두고 「카카오톡 열기」 때 고르기 — 은 시험이 약속 차례에 기대게 돼 버렸다.)
14. **SDK 의 code 묻기(Poller)가 화면에 남는다(Important)** — `authorize` 를 부른 화면은 1초 × 600번 code 를 묻고, 끝나면 앱 화면 전체를 `redirectUri?error=timeout` 으로 넘긴다(SDK 사본 `:2027-2066` Poller · `:2296-2303`). 공개 stop 이 없어(`poller` 는 SDK 안 변수 · 시험 ④ 가 `.cleanup(` 을 막는다) 화면을 떠나야 끝난다. 다시 누르면 SDK 가 앞 묻기를 멈추고 새로 시작한다(`Poller.start`). 그래서 ⓐ 아이폰 앱에서 카톡이 안 열려 사파리로 연결을 마치고 『앱으로 돌아가기』(`gocheokmemorize://home` · 보던 화면 그대로)로 오면, 앱 안 묻기가 남았다가 나중에 콜백 시간 초과로 넘어갈 수 있다(연결은 이미 됨) ⓑ 카톡을 열었다가 동의하지 않고 돌아와 앱을 계속 쓰면 앞화면 시간으로 약 10분 뒤 하던 화면(암송 등)이 콜백으로 바뀐다. → 시간 초과 글을 어느 경우에도 사실인 말로 쓴다: 「카카오 동의를 기다리다 시간이 지났어요. 아직 연결되지 않았다면 앱에서 [카카오로 연결하기]를 다시 눌러 주세요」(설계서 표 · 콜백 시험 ③ · ⑤b 를 함께 고친다). 화면이 다시 보일 때(visibilitychange) 상태를 물어 on 이면 새로 읽어 묻기를 끊는 길은 **이 Task 에서 만들지 않는다** — 새로 읽기도 하던 화면을 옮기고, ⓑ 는 on 이 아니라 막지 못하며, ⓐ 에서 앱 안 묻기가 code 를 받는지(받으면 이미 쓴 state 로 콜백이 다른 글을 보일 수 있다)부터 모른다. → T22b-2 Step 6 과 T25(설계서 끝 절 T25 줄)에서 먼저 본다.
15. **다듬기 둘(Minor)** — PC 두 번째 판의 「폰에서 하시면 더 쉬워요.」를 뺐다(연결 판 tip 과 두 판에 걸쳐 연달아 되풀이 · 확인할 것 3(c)). 카카오톡 안 브라우저(env `kakao`)에서도 「💬 카카오톡에서 동의하기 / 카카오톡 열기」가 뜨지만 `promptOpenExternal` 이 바깥 브라우저로 내보내 드물고, 거기서 누르면 SDK 가 같은 탭 카카오 화면으로 간다(`isSupportEasyLogin` = 카톡 안이면 거짓 · ⓐ 처럼 세션이 있어 동의 화면) — 거짓은 아니라 그대로 둔다(기록만).

**Global Constraints(이 Task):**
- 작업 장소: worktree `C:/Projects/v2-wt/kakao-memo` · 가지 `feat/kakao-memo` · **푸시 · 배포 금지** · 본 저장소(`c:/Projects/bible-memorize-church-app-v2`)는 손대지 않는다.
- **서버 `supabase/functions/api/kakao-memo.ts` 무변경**(그래서 개발 api 다시 올리기도 없다) · `kakao/index.html`(CSP) 무변경 · `js/pray-share.js` 무변경 · `app.js` 무변경.
- **SDK 는 한 곳에서만 싣는다** — `js/pray-share.js` `pshKakaoLoad`. `js/kakao-memo.js` 에 script 태그 · `Kakao.init` · SDK 주소를 쓰지 않는다(시험 ④ 가 본다).
- 키 · 비밀값은 **출력 · 복사하지 않는다** — `.env` 는 열지 않는다 · `js/config.js` 의 KAKAO 값은 「값 있음/빈 값」만 · `tests/pray-share.test.cjs` · preflight 는 **요약 줄만**(실패 출력이 키를 찍는다) · `js/config.js` 는 add 하지 않는다(친구 몫 · 확인할 것 2).
- user_id · 토큰 · 카카오 회원번호를 쓰지 않는다. **카카오 API · Supabase 를 부르지 않는다**(사람과 하는 확인은 Task 22b-2).
- 문구는 스킬 `copy-truth`(「지금, 어느 경우에도 사실인가」) · 이 기능을 「알림」이라 부르지 않는다(「알림 소리」만) · 「매일」을 쓰면 「묵상이 준비된 날」을 붙인다 — 새 글에는 둘 다 쓰지 않는다.
- 시험 · js 파일은 **Edit 도구로**(정규식 역빗금 — Bash heredoc 금지) · **Edit 와 커밋을 한 응답에 보내지 않는다**(도구 함정 ③).
- `git add -A` 금지 — 경로 하나씩 · 커밋 직전 `git diff --cached --stat`.
- 큰 파일은 grep 으로 자리를 찾아 그 주변만 · 같은 파일을 되풀이해 읽지 않는다 · 시험 출력은 요약 줄만.
- 답 · 주석 · 커밋 메시지는 한글.

**왜:** 스펙 관문 ③(폰에서 비밀번호 없이 동의 화면까지)이 ⓑ 에서 떨어졌다. 카카오 FAQ 「REST API를 사용할 때는 카카오계정 및 비밀번호로만 사용자 인증이 가능합니다」 · JS 문서 「간편로그인은 카카오계정 ID 및 비밀번호 입력 없이 카카오톡으로 사용자를 인증」. 로그인만 SDK 로 하고 교환 · 매일 보내기는 지금 서버 REST 그대로 둔다(D1). 크롬은 손길 없이 다른 앱(intent)을 열지 않으므로(developer.chrome.com/docs/android/intents) 서버 응답을 기다린 뒤가 아니라 **두 번째 판의 누름 안에서** 부른다(D3).

**Files:**
- Modify `js/kakao-memo.js` — `:1-10`(머리 주석) · `:32-39`(`kmPanelHtml`) · `:53`(순수 끝 표식 앞 — 새 순수 `kmTalkHtml` · `kmAuthParts`) · `:55-62`(`kmBusy` · `kmEnvNow` 뒤 새 `kmSdkLoad` · `KM_SDK_WAIT` · `kmSdkWait` · `kmAuthorizeOrGo` · `renderKmPanel` 미리 받기) · `:74-80`(`kmDoStart` 두 단계)
- Modify `kakao/kakao.js` — `:9-10`(머리 주석) · `:21` 뒤(`KMCB_RESULT.timeout`) · `:38-39`(`kmcbBack` 셋째 인자) · `:49-51`(`kmcbShow` 앱 안 판별) · `:58 · :69 · :75-76 · :82`(`kmcbMain` 시간 초과)
- Modify `style.css` — `:9437` 뒤(`.km-alt-row` · `.km-alt` · 카톡 묵상 구간 안)
- Modify `tests/kakao-memo-front.test.cjs` — `:14`(머리) · `:251-265 · :279`(`kmjEnv` 대역 · `:261` 가짜 setTimeout 이 ms 도 적는다) · `:290 · :294`(이름표 · SDK 한 곳) · `:310-318`(연결 판 글) · `:330` · `:336-341` · `:351-353` · `:409-410` · `:437-438` · `:451` 앞(새 시험 ⑤c)
- Modify `tests/kakao-memo-callback.test.cjs` — `:13`(머리) · `:58 · :84`(`page` 대역 `capacitor`) · `:164` 뒤(④ 앱 안) · `:249` 앞(새 시험 ⑤b)
- Modify `tests/pray-share.test.cjs` — `:668-669`(개발 키가 들어 있어도 통과 · 값을 찍지 않게)
- Modify `docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md` — `:209` 뒤(표 한 줄 · 콜백 `timeout`)
- 무변경: `supabase/functions/api/kakao-memo.ts` · `kakao/index.html` · `js/pray-share.js` · `js/config.js`(친구 몫) · `app.js`

**Interfaces:**
- Consumes:
  - 서버 `kmStart` → `{ ok, url }`(그대로 · `url` = `KM_AUTH_PREFIX` + `response_type=code&client_id=…&redirect_uri=…&scope=talk_message&state=…` · `URLSearchParams` 인코딩 · `kakao-memo.ts:171-174`)
  - `pshKakaoLoad()` — `js/pray-share.js:1878` · `Promise<Kakao>` · 거절 `kakao-key`(키 없음) · `kakao-sdk`(못 받음) · `timeout`(`KAKAO_LIMIT` 20초) · 한 번만 싣고 실패는 잊음
  - `loadLazyJs(name)` — `app.js:217` · `Promise` · `LAZY_JS.prayShare = { src: "js/pray-share.js", fn: "openPrayShare" }`(`app.js:198`)
  - `appConfirm(msg, { title, okText, cancelText })` → `Promise<boolean>` — `app.js:3613`(`appModal` `:3586` · 누름 처리에서 바로 `resolve`)
  - `Kakao.Auth.authorize({ redirectUri, state, scope })` — SDK 2.8.4 · `throughTalk` 기본 true · 폰이면 카카오톡(안드로이드 intent · 아이폰 유니버설 링크) · PC 면 계정 로그인 화면 · 1초 × 600번 code 를 묻고 받으면 `redirectUri?code=…&state=…` · 시간 초과면 거절 + `redirectUri?error=timeout&error_description=LOGIN_TIMEOUT&state=…`
  - `kmFinish` — error 가 있으면 `{ ok:false, error:"denied", env }`(`kakao-memo.ts:648-650` · 그대로)
- Produces(이름 고정):
  - `kmTalkHtml(ctx, url)` → `string` — 순수 · 두 번째 판 본문 · `ctx = { env, native, pc }` · 모두 고정 글 + 주소는 `kmEsc`
  - `kmAuthParts(url)` → `{ redirectUri, state } | null` — 순수 · 접두 · `redirect_uri` · `state` · `scope=talk_message` · http(s) 만 · 깨진 `%` 면 null
  - `kmSdkLoad()` → `Promise<Kakao | null>` — **거절하지 않는다**(실패 · 키 없음 · 막힘 = null) · ⚠️ `loadLazyJs` 에 한도가 없어 영영 안 풀릴 수 있다 → 기다릴 때는 `kmSdkWait`(연결 판 미리 받기는 기다리지 않으니 그대로)
  - `KM_SDK_WAIT = 4000` · `kmSdkWait()` → `Promise<Kakao | null>` — **늘 `KM_SDK_WAIT` 안에 풀린다**(넘으면 null = 서버 주소 길 · 확인할 것 13)
  - `kmAuthorizeOrGo(K, url)` → `'sdk' | 'url'` — SDK 길이면 `K.Auth.authorize` 한 번 · 아니면 `location.href = url`
  - 두 번째 판 `appConfirm` 옵션 — 폰 · 아이폰 앱 `{ title: '💬 카카오톡에서 동의하기', okText: '카카오톡 열기', cancelText: '닫기' }` · PC `{ title: '💬 카카오에서 동의하기', okText: '카카오 화면 열기', cancelText: '닫기' }`
  - `kakao/kakao.js` — `KMCB_RESULT.timeout = "카카오 동의를 기다리다 시간이 지났어요. 아직 연결되지 않았다면 앱에서 [카카오로 연결하기]를 다시 눌러 주세요"`(확인할 것 14) · `kmcbBack(env, standalone, inApp)`(inApp 은 `ios-app` 에만 · 참이면 `KMCB_BACK.web`)
  - `style.css` `.km-alt-row` · `.km-alt`
  - 설계서 표 한 줄(콜백 `timeout`) — 콜백 시험 ③ 이 맞댄다

- [ ] **Step 1: 시작 확인(시험 기준선 · 작업 트리)**

```bash
cd C:/Projects/v2-wt/kakao-memo && git status --short && git log --oneline -1
cd C:/Projects/v2-wt/kakao-memo && node --test tests/kakao-memo-front.test.cjs tests/kakao-memo-callback.test.cjs 2>&1 | grep -E "^# (tests|pass|fail)"
```
기대: `git status` 는 ` M js/config.js` **한 줄만**(친구가 넣은 개발 JS 키 — 건드리지 않는다 · 확인할 것 2) · 컨트롤러가 T22b 문서(계획서 · 설계서 끝 절)를 먼저 커밋해 두었으므로(맨 앞 「보내기 전」) 그 둘은 안 보여야 한다 — 계획서 · 설계서가 ` M` 이거나 다른 줄이 보이면 **멈추고 컨트롤러에게**(남의 변경일 수 있다 · stash · checkout 하지 않는다). 시험 `# tests 16` · `# pass 16` · `# fail 0`.

- [ ] **Step 2: 실패 시험 — front · callback · 설계서 표 한 줄(Edit 도구 · 찾을 글은 모두 한 번만 나온다)**

**2-1 `tests/kakao-memo-front.test.cjs` 머리** — 찾을 글:
```javascript
//   ⑤b 보호자 확인 판 — guardian-renew 면 판(보관 다섯) → 「보호자(부모님)가 확인했어요」 → guardian 을 실어 한 번만 다시(T20c)
```
바꿀 글:
```javascript
//   ⑤b 보호자 확인 판 — guardian-renew 면 판(보관 다섯) → 「보호자(부모님)가 확인했어요」 → guardian 을 실어 한 번만 다시(T20c)
//   ⑤c 간편로그인(T22b) — 두 번째 판 · 「카카오톡 열기」 손길 안 Kakao.Auth.authorize · SDK 없으면 서버 주소 · 닫기 · 판 글 · 주소 풀기
```

**2-2 `kmjEnv` 머리** — 찾을 글:
```javascript
// js/kakao-memo.js 를 통째로 가짜 세상에 싣는다
//   o: user(null = 로그인 전) · env(pushEnv 값) · yes(판에서 누른 것 — false = 닫기) · starts(kmStart 답 차례 — Error 면 그 message 로 거절) · pinOk(번호 판 통과) · offFail
function kmjEnv(o) {
  o = o || {};
  const c = {}; vm.createContext(c);
  const alerts = [], confirms = [], calls = [], timers = [];
  const starts = (o.starts || []).slice();
  c.window = c;
  c.localStorage = memStore();
  c.location = { href: '' };
  c.setTimeout = (f) => { timers.push(f); return timers.length; };
```
바꿀 글:
```javascript
// js/kakao-memo.js 를 통째로 가짜 세상에 싣는다
//   o: user(null = 로그인 전) · env(pushEnv 값) · yes(판에서 누른 것 — false = 닫기 · 배열이면 판마다 차례로 · 모자라면 예) · starts(kmStart 답 차례 — Error 면 그 message 로 거절) · pinOk(번호 판 통과) · offFail
//      sdk(T22b) — 없음 = pray-share.js 도 받기 함수도 없음(SDK 없음) · 'ok' = pshKakaoLoad 가 Kakao 를 줌 · 'fail' = pshKakaoLoad 가 거절(키 없음) ·
//      'throw' = authorize 가 던짐 · 'lazy' = loadLazyJs('prayShare') 를 부른 뒤에야 pshKakaoLoad 가 생김(pray-share.js 가 아직 안 실린 앱) ·
//      'hang' = pshKakaoLoad 가 영영 안 풀림(SDK 받기가 멈춤) · 'lazyhang' = loadLazyJs('prayShare') 가 영영 안 풀림(pray-share.js 받기가 멈춤 — app.js loadLazyJs 에는 한도가 없다)
//      syncTap(T22b) — appConfirm 이 진짜 appModal 처럼 누름 처리 안에서 바로 then 을 부른다 · 그동안만 켜지는 표시를 authorize 대역이 taps 에 적는다(기다림 없이 불렸는지)
function kmjEnv(o) {
  o = o || {};
  const c = {}; vm.createContext(c);
  const alerts = [], confirms = [], calls = [], timers = [], waits = [], auths = [], taps = [], lazies = [], sdkLoads = [];
  const starts = (o.starts || []).slice();
  const yeses = Array.isArray(o.yes) ? o.yes.slice() : null;
  let inTap = false;
  c.window = c;
  c.localStorage = memStore();
  c.location = { href: '' };
  c.setTimeout = (f, ms) => { timers.push(f); waits.push(ms); return timers.length; };   // waits = 기다린 ms(T22b — SDK 기다림 한도와 3초 풀기를 가른다)
```

**2-3 `kmjEnv` 판 대역 · SDK 대역** — 찾을 글:
```javascript
  c.appConfirm = (m, op) => { confirms.push([m, J(op)]); return Promise.resolve(o.yes !== false); };
```
바꿀 글:
```javascript
  c.appConfirm = (m, op) => {
    confirms.push([m, J(op)]);
    const v = yeses ? (yeses.length ? yeses.shift() : true) : o.yes !== false;
    if (!o.syncTap) return Promise.resolve(v);
    // syncTap — 누름 처리 안에서 바로(then(f) 가 그 자리에서 f(v) 를 부르고 그동안만 inTap 이 켜진다 · ⑤c 가 authorize 가 기다림 없이 불렸는지 본다)
    return { then: (f) => { inTap = true; try { return Promise.resolve(f ? f(v) : v); } finally { inTap = false; } } };
  };
  // 카카오 SDK 대역 — 진짜 SDK 도 시간 초과면 거절하고 redirectUri 로 넘긴다(화면이 거절을 삼키지 않으면 node 가 unhandled rejection 으로 떨어뜨린다)
  const K = { Auth: { authorize: (s) => { auths.push(J(s)); taps.push(inTap); if (o.sdk === 'throw') throw new Error('KakaoError'); return Promise.reject({ error: 'timeout' }); } } };
  const load = () => { sdkLoads.push(1); return o.sdk === 'fail' ? Promise.reject(new Error('kakao-key')) : o.sdk === 'hang' ? new Promise(() => {}) : Promise.resolve(K); };
  if (o.sdk === 'ok' || o.sdk === 'fail' || o.sdk === 'throw' || o.sdk === 'hang') c.pshKakaoLoad = load;
  if (o.sdk === 'lazy') c.loadLazyJs = (name) => { lazies.push(name); c.pshKakaoLoad = load; return Promise.resolve(); };
  if (o.sdk === 'lazyhang') c.loadLazyJs = (name) => { lazies.push(name); return new Promise(() => {}); };
```

**2-4 `kmjEnv` 돌려줌** — 찾을 글:
```javascript
  return { c, alerts, confirms, calls, timers };
```
바꿀 글:
```javascript
  return { c, alerts, confirms, calls, timers, waits, auths, taps, lazies, sdkLoads };
```

**2-5 시험 ④ 이름표** — 찾을 글:
```javascript
  for (const n of ['KM_ERR', 'kmEsc', 'kmErrMsg', 'kmPanelHtml', 'renderKmPanel', 'kmDoStart', 'kmConfirmOff', 'kmDoOff', 'kmGuardianHtml', 'renderKmGuardianPanel']) assert.ok(tops.includes(n), n + ' 가 없다(이름표)');
```
바꿀 글:
```javascript
  for (const n of ['KM_ERR', 'kmEsc', 'kmErrMsg', 'kmPanelHtml', 'renderKmPanel', 'kmDoStart', 'kmConfirmOff', 'kmDoOff', 'kmGuardianHtml', 'renderKmGuardianPanel',
    'kmTalkHtml', 'kmAuthParts', 'kmAuthorizeOrGo', 'kmSdkLoad', 'KM_SDK_WAIT', 'kmSdkWait']) assert.ok(tops.includes(n), n + ' 가 없다(이름표)');
```

**2-6 시험 ④ SDK 한 곳** — 찾을 글:
```javascript
  assert.doesNotMatch(code, /unlink|\/v1\/user\/logout|innerHTML|insertAdjacentHTML/, '카카오 연결 끊기 · 로그아웃을 부르지 않는다 · 이 파일은 DOM 에 쓰지 않는다(판은 appConfirm)');
```
바꿀 글:
```javascript
  assert.doesNotMatch(code, /unlink|\/v1\/user\/logout|innerHTML|insertAdjacentHTML/, '카카오 연결 끊기 · 로그아웃을 부르지 않는다 · 이 파일은 DOM 에 쓰지 않는다(판은 appConfirm)');
  assert.doesNotMatch(code, /kakao_js_sdk|kakaocdn|createElement|Kakao\.init|\.cleanup\(/, '카카오 SDK 는 js/pray-share.js pshKakaoLoad 한 곳에서만 싣고 init 한다(T22b · 두 번 싣지 않게)');
```

**2-7 시험 ④ 연결 판 글** — 찾을 글:
```javascript
  // 연결 판 — 설계서 문장 넷 · 아이폰 앱은 사파리 줄 · PC 는 폰 줄
  const base = P.kmPanelHtml({ env: 'android', native: false, pc: false });
  for (const s of ['묵상이 준비된 날 새벽 5시 무렵, 오늘의 묵상 카드를 카카오톡 <b>「나와의 채팅」</b>으로 보내 드려요.', '알림 소리는 나지 않아요.',
    '카카오 화면이 나오면 동의해 주세요(전에 동의하신 분은 바로 돌아와요).', '끄기는 앱 설정에서 언제든 할 수 있어요.']) assert.ok(base.includes(s), s);
  assert.ok(!base.includes('km-panel-tip'), '안드로이드 · 그 밖은 덧붙이는 줄 없음');
  assert.ok(P.kmPanelHtml({ env: 'ios-app', native: true }).includes('<p class="km-panel-tip">사파리가 열려요. 연결을 마치면 『앱으로 돌아가기』를 눌러 주세요.</p>'));
  assert.ok(P.kmPanelHtml({ env: 'pc', pc: true }).includes('<p class="km-panel-tip">폰에서 하시면 더 쉬워요.</p>'));
  // copy-truth — 판 · 오류 글 · 코드 속 글자(주석 밖) 모두
  const words = Object.values(E).join('\n') + '\n' + [base, P.kmPanelHtml({ native: true }), P.kmPanelHtml({ pc: true })].join('\n') + '\n' + code;
```
바꿀 글:
```javascript
  // 연결 판 — 설계서 문장 넷 · PC 는 폰 줄 · 아이폰 앱 줄은 두 번째 판(kmTalkHtml)으로 옮겼다(T22b — SDK 길에서는 사파리가 아니라 카카오톡이 열릴 수 있다)
  const base = P.kmPanelHtml({ env: 'android', native: false, pc: false });
  for (const s of ['묵상이 준비된 날 새벽 5시 무렵, 오늘의 묵상 카드를 카카오톡 <b>「나와의 채팅」</b>으로 보내 드려요.', '알림 소리는 나지 않아요.',
    '카카오가 『카카오톡 메시지 전송』 동의를 물으면 동의해 주세요.', '끄기는 앱 설정에서 언제든 할 수 있어요.']) assert.ok(base.includes(s), s);
  assert.ok(!base.includes('바로 돌아와요'), '「바로 돌아와요」는 SDK 길(카카오톡에서 동의 → 손수 돌아옴)에서 사실이 아니다(T22b)');
  assert.ok(!base.includes('km-panel-tip'), '안드로이드 · 그 밖은 덧붙이는 줄 없음');
  assert.ok(!P.kmPanelHtml({ env: 'ios-app', native: true }).includes('km-panel-tip'), '아이폰 앱 줄은 두 번째 판에(T22b)');
  assert.ok(!P.kmPanelHtml({ env: 'ios-app', native: true }).includes('사파리가 열려요'));
  assert.ok(P.kmPanelHtml({ env: 'pc', pc: true }).includes('<p class="km-panel-tip">폰에서 하시면 더 쉬워요.</p>'));
  // 두 번째 판 글도 copy-truth 대상(T22b)
  const TALK_URL = 'https://kauth.kakao.com/oauth/authorize?client_id=k&state=s';
  const talks = [P.kmTalkHtml({ env: 'android' }, TALK_URL), P.kmTalkHtml({ env: 'ios-app', native: true }, TALK_URL), P.kmTalkHtml({ env: 'pc', pc: true }, TALK_URL)];
  // copy-truth — 판 · 오류 글 · 코드 속 글자(주석 밖) 모두
  const words = Object.values(E).join('\n') + '\n' + [base, P.kmPanelHtml({ native: true }), P.kmPanelHtml({ pc: true })].concat(talks).join('\n') + '\n' + code;
```

**2-8 시험 ⑤ 아이폰 앱 연결 판** — 찾을 글:
```javascript
  assert.ok(E.confirms[0][0].includes('사파리가 열려요'));
```
바꿀 글:
```javascript
  assert.ok(!E.confirms[0][0].includes('사파리가 열려요'), '아이폰 앱 줄은 두 번째 판으로(T22b)');
```

**2-9 시험 ⑤ 「카카오로 연결하기」** — 찾을 글:
```javascript
  // 「카카오로 연결하기」 — env 를 실어 시작 → 카카오 동의 주소로
  E = kmjEnv({ env: 'android-app' });
  await E.c.renderKmPanel('nudge');
  assert.deepEqual(J(E.calls), [['kmStart', 'u1', 'android-app']]);
```
바꿀 글:
```javascript
  // 「카카오로 연결하기」 — env 를 실어 시작 → 두 번째 판(카카오톡에서 동의하기) → 「카카오톡 열기」 → SDK 가 없으면 카카오 동의 주소로(T22b)
  E = kmjEnv({ env: 'android-app' });
  await E.c.renderKmPanel('nudge');
  assert.deepEqual(J(E.calls), [['kmStart', 'u1', 'android-app']]);
  assert.equal(E.confirms.length, 2, '연결 판 → 두 번째 판');
  assert.deepEqual(E.confirms[1][1], { title: '💬 카카오톡에서 동의하기', okText: '카카오톡 열기', cancelText: '닫기' });
```

**2-10 시험 ⑤ 카카오 주소가 아닐 때 — 두 번째 판 · SDK 없음(ⓖ)** — 찾을 글:
```javascript
    E = kmjEnv({ starts: [r] });
    await E.c.kmDoStart(false);
    assert.equal(E.c.location.href, '', JSON.stringify(r));
    assert.deepEqual(E.alerts, ['잠시 뒤 다시 해 주세요']);
```
바꿀 글:
```javascript
    E = kmjEnv({ starts: [r], sdk: 'ok' });
    await E.c.kmDoStart(false);
    assert.equal(E.c.location.href, '', JSON.stringify(r));
    assert.deepEqual(E.alerts, ['잠시 뒤 다시 해 주세요']);
    assert.deepEqual([E.confirms.length, E.auths.length], [0, 0], '두 번째 판도 SDK 도 없다(T22b): ' + JSON.stringify(r));
```

**2-11 시험 ⑤b 보호자 판 뒤 두 번째 판** — 찾을 글:
```javascript
  assert.equal(E.confirms.length, 1, '판 한 번');
```
바꿀 글:
```javascript
  assert.equal(E.confirms.length, 2, '보호자 판 한 번 → 두 번째 판(T22b)');
  assert.equal(E.confirms[1][1].title, '💬 카카오톡에서 동의하기');
```

**2-12 시험 ⑤b 확인 번호 뒤 두 번째 판** — 찾을 글:
```javascript
  assert.equal(E.confirms.length, 1, '판은 한 번만');
  assert.equal(E.c.location.href, 'https://kauth.kakao.com/oauth/authorize?client_id=k&state=s', '번호를 넣은 뒤 단추를 다시 누르지 않아도 카카오로');
```
바꿀 글:
```javascript
  assert.equal(E.confirms.length, 2, '보호자 판은 한 번만 · 그 뒤 두 번째 판(T22b)');
  assert.equal(E.confirms[1][1].okText, '카카오톡 열기');
  assert.equal(E.c.location.href, 'https://kauth.kakao.com/oauth/authorize?client_id=k&state=s', '번호를 넣은 뒤 연결 판을 다시 열지 않아도 두 번째 판 → 카카오로');
```

**2-13 새 시험 ⑤c(⑥ 앞)** — 찾을 글:
```javascript
test('⑥ 끄기 확인 판 → 끄기 — 「그대로 두기」 · 끈 뒤 띠 30일 접기 · 상태 off · 실패하면 그대로', async () => {
```
바꿀 글:
```javascript
test('⑤c 간편로그인(T22b) — 두 번째 판 · 「카카오톡 열기」 그 손길에서 Kakao.Auth.authorize · SDK 없으면 서버 주소 · 닫기 · 판 글 · 주소 풀기', async () => {
  const P = kmPure();
  assert.equal(typeof P.kmTalkHtml, 'function', 'kmTalkHtml 은 순수 구간에');
  assert.equal(typeof P.kmAuthParts, 'function', 'kmAuthParts 는 순수 구간에');
  // ⓔ 두 번째 판 글 — 폰 · 아이폰 앱 · PC · 대체 링크(href = kmEsc(서버 주소) · 카카오 계정 로그인 길 · A안)
  const U = 'https://kauth.kakao.com/oauth/authorize?a=1&b="x"<y>';
  const phone = P.kmTalkHtml({ env: 'android', native: false, pc: false }, U);
  const ios = P.kmTalkHtml({ env: 'ios-app', native: true, pc: false }, U);
  const pc = P.kmTalkHtml({ env: 'pc', native: false, pc: true }, U);
  const ALT = '<p class="km-alt-row"><a class="km-alt" href="https://kauth.kakao.com/oauth/authorize?a=1&amp;b=&quot;x&quot;&lt;y&gt;">카카오톡이 안 열리면: 카카오 계정으로 로그인</a></p>';
  for (const h of [phone, ios, pc]) {
    assert.equal(h.indexOf('<div class="km-panel">'), 0);
    assert.ok(!/<script|\son[a-z]+=/i.test(h), '스크립트 · on*= 없음');
    assert.ok(!h.includes('바로 돌아와요'));
    for (const w of BAN) assert.ok(!h.includes(w), '금지 낱말: ' + w);
    assert.doesNotMatch(h, /알림|매일/, '「알림」 · 「매일」을 쓰지 않는다');
  }
  assert.ok(phone.includes(ALT) && ios.includes(ALT), '폰 · 아이폰 앱은 대체 링크(서버 주소 · kmEsc)');
  assert.ok(!pc.includes('km-alt'), 'PC 는 SDK 도 계정 로그인 화면이라 같은 길 — 링크를 두지 않는다');
  for (const s of ['<p>카카오톡이 열리면 동의를 마친 뒤, 이 화면으로 직접 돌아와 주세요(저절로 돌아오지 않을 수 있어요).</p>', '<p>10분 안에 마쳐 주세요.</p>',
    '<p>카카오톡이 없거나 안 열리면 카카오 계정 로그인 화면이 나올 수 있어요.</p>']) assert.ok(phone.includes(s), '폰: ' + s);
  for (const s of ['<p>카카오톡이 열리면 동의를 마친 뒤, 이 앱으로 직접 돌아와 주세요.</p>',
    '<p>카카오톡이 안 열리면 사파리가 열릴 수 있어요. 그때는 사파리에서 연결을 마친 뒤 『앱으로 돌아가기』를 눌러 주세요.</p>', '<p>10분 안에 마쳐 주세요.</p>']) assert.ok(ios.includes(s), '아이폰 앱: ' + s);
  assert.ok(pc.includes('<p>컴퓨터에서는 카카오 계정 로그인 화면이 나올 수 있어요. 그때는 카카오 계정과 비밀번호로 로그인해 주세요.</p>'), 'PC: 계정 로그인 안내');
  assert.ok(!pc.includes('폰에서 하시면'), 'PC 폰 줄은 연결 판 tip 에 이미 있다 — 두 판에 걸쳐 되풀이하지 않는다');
  assert.ok(!pc.includes('카카오톡이 열리면') && !pc.includes('10분'), 'PC 는 카카오톡을 약속하지 않는다(SDK isSupportEasyLogin = 폰만)');
  // 주소 풀기 — 접두 · redirect_uri · state · scope=talk_message · http(s) 만 · 깨진 % 글자
  const FULL = 'https://kauth.kakao.com/oauth/authorize?response_type=code&client_id=rest-k&redirect_uri=http%3A%2F%2Flocalhost%3A8765%2Fkakao%2F&scope=talk_message&state=1.iv_-x.ct-_y';
  assert.deepEqual(J(P.kmAuthParts(FULL)), { redirectUri: 'http://localhost:8765/kakao/', state: '1.iv_-x.ct-_y' });
  for (const bad of ['https://kauth.kakao.com/oauth/authorize?client_id=k&state=s', FULL.replace('scope=talk_message', 'scope=profile'), FULL.replace('state=1.iv_-x.ct-_y', 'state='),
    FULL.replace('http%3A%2F%2Flocalhost', 'javascript%3Aalert(1)%2F%2Flocalhost'), FULL.replace('%2Fkakao', '%E0%A4%A'),
    'https://evil.example/?redirect_uri=http%3A%2F%2Fx%2F&state=y&scope=talk_message', null, 5]) assert.equal(P.kmAuthParts(bad), null, String(bad));
  // ⓐ kmStart 성공 → 두 번째 판(제목 · 단추 · 글 = kmTalkHtml) → ⓑ 「카카오톡 열기」 → Kakao.Auth.authorize 한 번(주소에서 푼 값 그대로 · prompt · throughTalk 없음) · 서버 주소로는 안 간다
  let E = kmjEnv({ starts: [{ ok: true, url: FULL }], sdk: 'ok' });
  await E.c.renderKmPanel('settings'); await settle();
  assert.equal(E.confirms.length, 2);
  assert.deepEqual(E.confirms[1][1], { title: '💬 카카오톡에서 동의하기', okText: '카카오톡 열기', cancelText: '닫기' });
  assert.equal(E.confirms[1][0], P.kmTalkHtml({ env: 'android', native: false, pc: false }, FULL), '두 번째 판 글은 kmTalkHtml 그대로');
  assert.deepEqual(E.auths, [{ redirectUri: 'http://localhost:8765/kakao/', state: '1.iv_-x.ct-_y', scope: 'talk_message' }]);
  assert.equal(E.c.location.href, '', 'SDK 길이면 서버 주소로 가지 않는다');
  assert.deepEqual(E.alerts, []);
  assert.ok(E.sdkLoads.length >= 1, '연결 판을 열 때 SDK 를 미리 부른다');
  await E.c.kmDoStart(false);
  assert.equal(E.calls.length, 1, '넘어간 뒤 3초는 다시 눌러도 아무것도 안 한다');
  // ⓑ 그 손길 안 — appConfirm 대역이 누름 처리 안에서 바로 then 을 부르는 동안만 켜진 표시를 authorize 가 적는다(누름 뒤에 await · setTimeout · kmSdkLoad().then 을 끼우면 떨어진다)
  E = kmjEnv({ starts: [{ ok: true, url: FULL }], sdk: 'ok', syncTap: true });
  await E.c.kmDoStart(false); await settle();
  assert.deepEqual([E.confirms.length, E.taps], [1, [true]], '「카카오톡 열기」 누름 안에서 기다림 없이 authorize(크롬은 손길 밖에서 카카오톡을 열지 않는다)');
  // ⓒ SDK 없음(받기 함수도 없음) · 키 없음(거절) · authorize 가 던짐 · 주소를 못 풂 → 예전처럼 서버 주소로(두 번째 판은 그대로)
  for (const [o, url] of [[{}, FULL], [{ sdk: 'fail' }, FULL], [{ sdk: 'throw' }, FULL], [{ sdk: 'ok' }, 'https://kauth.kakao.com/oauth/authorize?client_id=k&state=s']]) {
    E = kmjEnv(Object.assign({ starts: [{ ok: true, url }] }, o));
    await E.c.kmDoStart(false); await settle();
    assert.equal(E.c.location.href, url, JSON.stringify(o));
    assert.equal(E.confirms.length, 1, '두 번째 판: ' + JSON.stringify(o));
    assert.deepEqual(E.alerts, [], JSON.stringify(o));
  }
  // SDK 받기가 멈춰도(pshKakaoLoad 20초 · loadLazyJs 는 한도 없음) 연결 단추는 멈추지 않는다 — KM_SDK_WAIT(5초 안) 뒤 두 번째 판 → 서버 주소로(연결은 늘 할 수 있다)
  for (const sdk of ['hang', 'lazyhang']) {
    E = kmjEnv({ starts: [{ ok: true, url: FULL }], sdk });
    const p = E.c.kmDoStart(false); await settle();
    assert.equal(E.confirms.length, 0, sdk + ' — 한도 전에는 판을 아직 안 연다');
    assert.ok(E.waits.length === 1 && E.waits[0] === E.c.KM_SDK_WAIT && E.c.KM_SDK_WAIT > 0 && E.c.KM_SDK_WAIT <= 5000, sdk + ' — 기다림 한도 하나(5초 안): ' + JSON.stringify(E.waits));
    E.timers.splice(0).forEach((f) => f()); await settle(); await p;
    assert.equal(E.confirms.length, 1, sdk + ' — 한도가 지나면 두 번째 판');
    assert.deepEqual([E.c.location.href, E.auths.length, E.alerts.length], [FULL, 0, 0], sdk + ' — 서버 주소로');
  }
  // pray-share.js 가 아직 안 실린 앱 — app.js loadLazyJs('prayShare') 로 받은 뒤 그 pshKakaoLoad(SDK 를 싣는 곳은 한 곳)
  E = kmjEnv({ starts: [{ ok: true, url: FULL }], sdk: 'lazy' });
  await E.c.renderKmPanel('med'); await settle();
  assert.ok(E.lazies.length >= 1 && E.lazies.every((n) => n === 'prayShare'), JSON.stringify(E.lazies));
  assert.equal(E.auths.length, 1);
  // ⓓ 「닫기」 — 이동 없음 · SDK 안 부름 · 3초 기다림 없이 바로 다시 누를 수 있다(SDK 기다림 한도 타이머는 따로 — waits 로 가른다)
  E = kmjEnv({ starts: [{ ok: true, url: FULL }], sdk: 'ok', yes: [true, false] });
  await E.c.renderKmPanel('nudge'); await settle();
  assert.deepEqual([E.c.location.href, E.auths.length, E.waits.filter((ms) => ms === 3000).length], ['', 0, 0]);
  await E.c.kmDoStart(false); await settle();
  assert.equal(E.calls.filter((x) => x[0] === 'kmStart').length, 2, '닫으면 바로 다시 누를 수 있다');
  // PC — SDK 도 카카오톡이 아니라 계정 로그인 화면 · 제목 · 단추가 카카오톡을 약속하지 않는다 · 교환 확인을 위해 SDK(JS 키) 길은 그대로(T22b-2)
  E = kmjEnv({ env: 'pc', starts: [{ ok: true, url: FULL }], sdk: 'ok' });
  await E.c.kmDoStart(false); await settle();
  assert.deepEqual(E.confirms[0][1], { title: '💬 카카오에서 동의하기', okText: '카카오 화면 열기', cancelText: '닫기' });
  assert.equal(E.confirms[0][0], P.kmTalkHtml({ env: 'pc', native: false, pc: true }, FULL));
  assert.equal(E.auths.length, 1);
  // 아이폰 앱 — 두 번째 판 글은 아이폰 앱 판
  E = kmjEnv({ env: 'ios-app', starts: [{ ok: true, url: FULL }], sdk: 'ok' });
  await E.c.kmDoStart(false); await settle();
  assert.equal(E.confirms[0][0], P.kmTalkHtml({ env: 'ios-app', native: true, pc: false }, FULL));
});

test('⑥ 끄기 확인 판 → 끄기 — 「그대로 두기」 · 끈 뒤 띠 30일 접기 · 상태 off · 실패하면 그대로', async () => {
```

**2-14 `tests/kakao-memo-callback.test.cjs` 머리** — 찾을 글:
```javascript
//   ⑤ 흐름 — 기다림 → 결과 · 새로 고침(남긴 결과만 · 서버를 안 부름) · 서버 오류 · 망 끊김 · 엉뚱한 답 · SUPA 없음 · 어두운 모드
```
바꿀 글:
```javascript
//   ⑤ 흐름 — 기다림 → 결과 · 새로 고침(남긴 결과만 · 서버를 안 부름) · 서버 오류 · 망 끊김 · 엉뚱한 답 · SUPA 없음 · 어두운 모드
//   ⑤b 시간 초과(T22b) — 주소 error=timeout(카카오 SDK)이면 서버 답과 상관없이 시간 초과 글 · 아이폰 앱 안에서 열린 콜백은 「앱 화면으로」
```

**2-15 `page` 대역 주석** — 찾을 글:
```javascript
// 페이지 하나 — o: search · reply(서버 답) · net('down') · badjson · supa(false = config.js 못 실림) · standalone · session · local
```
바꿀 글:
```javascript
// 페이지 하나 — o: search · reply(서버 답) · net('down') · badjson · supa(false = config.js 못 실림) · standalone · session · local · capacitor(아이폰 앱 웹뷰 안 · T22b)
```

**2-16 `page` 대역 Capacitor** — 찾을 글:
```javascript
  c.window = c;
```
바꿀 글:
```javascript
  c.window = c;
  if (o.capacitor) c.Capacitor = { isNativePlatform: () => true };   // 아이폰 앱(Capacitor) 웹뷰 안에서 열림(T22b — SDK 길은 code 를 받은 앱 화면이 그대로 콜백으로 온다)
```

**2-17 시험 ④ 앱 안 콜백** — 찾을 글:
```javascript
  assert.ok(APP.includes('"intent://" + u.host + "/#Intent;scheme=https;package=" + PLAY_APP_ID +'), 'app.js routeKakaoCard 의 intent 꼴이 바뀌었다 — KMCB_BACK["android-tab"] 도 함께 본다');
```
바꿀 글:
```javascript
  assert.ok(APP.includes('"intent://" + u.host + "/#Intent;scheme=https;package=" + PLAY_APP_ID +'), 'app.js routeKakaoCard 의 intent 꼴이 바뀌었다 — KMCB_BACK["android-tab"] 도 함께 본다');
  // 아이폰 앱(Capacitor) 웹뷰 안에서 열린 콜백(T22b · SDK 간편로그인 길) — 「사파리 창은 닫으셔도」 대신 앱 화면으로 · 앱 밖(사파리)이면 그대로
  assert.deepEqual(J(E.c.kmcbBack('ios-app', false, true)), { label: '앱 화면으로', href: '/', note: '' });
  assert.deepEqual(J(E.c.kmcbBack('ios-app', true, false)), B['ios-app']);
  for (const env of ENVS.filter((x) => x !== 'ios-app')) assert.deepEqual(J(E.c.kmcbBack(env, false, true)), J(E.c.kmcbBack(env, false)), env + ' — inApp 은 아이폰 앱만 본다');
```

**2-18 새 시험 ⑤b(⑥ 앞 · 설계 시험 ⓕ — 콜백 시간 초과)** — 찾을 글:
```javascript
test('⑥ copy-truth — 금지 낱말 · 이 기능을 「알림」이라 부르지 않는다(「알림 소리」 밖)', () => {
```
바꿀 글:
```javascript
test('⑤b 시간 초과(T22b) — 카카오 SDK 가 error=timeout 으로 넘기면 서버 답(denied)과 상관없이 시간 초과 글 · env 로 단추 · 새로 고침 · 망 끊김 · 아이폰 앱 안', async () => {
  // ⓕ(설계 시험) — 글은 어느 경우에도 사실이어야 한다: SDK 의 code 묻기는 화면에 남아, 다른 길(아이폰 앱 → 사파리)로 연결을 마친 뒤에도 이 페이지로 넘길 수 있다(브리프 확인할 것 14)
  const R = J(page().c.KMCB_RESULT);
  assert.equal(R.timeout, '카카오 동의를 기다리다 시간이 지났어요. 아직 연결되지 않았다면 앱에서 [카카오로 연결하기]를 다시 눌러 주세요');
  let E = page({ search: '?error=timeout&error_description=LOGIN_TIMEOUT&state=S6', reply: { ok: false, error: 'denied', env: 'android-app' } });
  await E.c.kmcbMain();
  assert.deepEqual(E.replaced, ['/kakao/'], '주소부터 지운다');
  assert.equal(E.fetches.length, 1, 'kmFinish 는 그대로 부른다(env 로 돌아가기 단추를 고른다)');
  assert.deepEqual([E.fetches[0].opt.body.code, E.fetches[0].opt.body.error, E.fetches[0].opt.body.state], ['', 'timeout', 'S6']);
  assert.equal(E.els['kmcb-msg'].textContent, R.timeout, 'denied(「동의하지 않으셨어요」)가 아니다');
  assert.equal(E.els['kmcb-back'].attrs.href.indexOf('intent://'), 0, 'env(android-app · 크롬 탭)로 단추');
  assert.deepEqual(JSON.parse(E.ss.get('km-cb-result')), { code: 'timeout', env: 'android-app' });
  // 서버가 무엇을 주든(성공 · 다른 오류 · 엉뚱한 답) 시간 초과 글
  for (const reply of [{ ok: true, welcome: true, env: 'pc' }, { ok: false, error: 'expired' }, null]) {
    E = page({ search: '?error=timeout&state=S7', reply });
    await E.c.kmcbMain();
    assert.equal(E.els['kmcb-msg'].textContent, R.timeout, JSON.stringify(reply));
  }
  // 망 끊김 · config.js 못 실림 — 그래도 시간 초과 글(다시 누르면 된다)
  for (const o of [{ net: 'down' }, { supa: false }]) {
    E = page(Object.assign({ search: '?error=timeout&state=S8' }, o));
    await E.c.kmcbMain();
    assert.equal(E.els['kmcb-msg'].textContent, R.timeout, JSON.stringify(o));
    assert.equal(E.els['kmcb-back'].hidden, false, JSON.stringify(o));
  }
  // 새로 고침 — 남긴 결과(timeout) 그대로 · 서버를 안 부른다
  E = page({ search: '', session: { 'km-cb-result': JSON.stringify({ code: 'timeout', env: 'pc' }) } });
  await E.c.kmcbMain();
  assert.deepEqual([E.fetches.length, E.els['kmcb-msg'].textContent], [0, R.timeout]);
  // 다른 error 는 그대로(denied)
  E = page({ search: '?error=access_denied&state=S9', reply: { ok: false, error: 'denied', env: 'pc' } });
  await E.c.kmcbMain();
  assert.equal(E.els['kmcb-msg'].textContent, R.denied);
  // 아이폰 앱 안에서 열린 콜백(SDK 길) — 「사파리 창은 닫으셔도」를 보이지 않는다 · 사파리(앱 밖)면 그대로
  E = page({ search: '?code=C9&state=S9', reply: { ok: true, env: 'ios-app', welcome: true }, capacitor: true });
  await E.c.kmcbMain();
  assert.deepEqual([E.els['kmcb-back'].attrs.href, E.els['kmcb-back'].textContent, E.els['kmcb-note'].hidden], ['/', '앱 화면으로', true]);
  E = page({ search: '?code=C9&state=S9', reply: { ok: true, env: 'ios-app', welcome: true } });
  await E.c.kmcbMain();
  assert.deepEqual([E.els['kmcb-back'].attrs.href, E.els['kmcb-note'].hidden], ['gocheokmemorize://home', false]);
});

test('⑥ copy-truth — 금지 낱말 · 이 기능을 「알림」이라 부르지 않는다(「알림 소리」 밖)', () => {
```

**2-19 설계서 표 한 줄** — `docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md` · 찾을 글:
```markdown
| 콜백 | `expired` · `bad-state` | 「시간이 지났어요. 앱에서 다시 눌러 주세요」 |
```
바꿀 글:
```markdown
| 콜백 | `expired` · `bad-state` | 「시간이 지났어요. 앱에서 다시 눌러 주세요」 |
| 콜백 | `timeout`(카카오 SDK 간편로그인 시간 초과 — 주소의 error 로 고른다 · 서버 답과 상관없이 · 다른 길로 연결을 마친 뒤에도 올 수 있어 조건을 붙인다 · T22b) | 「카카오 동의를 기다리다 시간이 지났어요. 아직 연결되지 않았다면 앱에서 [카카오로 연결하기]를 다시 눌러 주세요」 |
```

다음 응답에서(Edit 결과를 본 뒤):
```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/kakao-memo-front.test.cjs tests/kakao-memo-callback.test.cjs 2>&1 | grep -E "^# (tests|pass|fail)|^not ok"
```
기대(빨강): `not ok` 가 **일곱** — front `④ js/kakao-memo.js 꼴 …` · `⑤ 연결 판 → 시작 …` · `⑤b 보호자 확인 판 …` · `⑤c 간편로그인(T22b) …` · callback `③ 결과 글 …` · `④ 돌아가기 단추 …` · `⑤b 시간 초과(T22b) …` · `# tests 18` · `# pass 11` · `# fail 7`. 다른 시험이 빨개지면(①②③⑥⑦⑧⑨ · callback ①②⑤⑥) Edit 를 다시 본다.

- [ ] **Step 3: 구현 — `js/kakao-memo.js` · `kakao/kakao.js` · `style.css`(Edit 도구)**

**3-1 `js/kakao-memo.js` 머리 주석** — 찾을 글:
```javascript
// 창 alert · confirm 을 쓰지 않는다(appAlert · appConfirm).
```
바꿀 글:
```javascript
// 창 alert · confirm 을 쓰지 않는다(appAlert · appConfirm).
// T22b(12-24 갈림 ㉤ 뒤 · 친구 「간편로그인으로 진행」): 연결은 두 판 — 연결 판 → 서버 kmStart(그대로) → 두 번째 판(kmTalkHtml) → 「카카오톡 열기」 그 손길에서
//   Kakao.Auth.authorize(카카오톡 간편로그인 · 비밀번호 없이). SDK 는 js/pray-share.js pshKakaoLoad 한 곳에서만 싣는다(kmSdkLoad) · 못 받으면 예전처럼 서버 주소로(kmAuthorizeOrGo).
//   서버 kakao-memo.ts 는 고치지 않는다 — 서버가 준 주소에서 redirect_uri · state 를 풀어 SDK 에 넘긴다(kmAuthParts · 교환 때 같은 글자여야 한다 — KOE303).
```

**3-2 연결 판 글(`kmPanelHtml`)** — 찾을 글:
```javascript
// 연결 판 본문(appConfirm 의 msg — HTML) · ctx = { env, native, pc } — native = 아이폰 앱(사파리가 열린다) · pc = 컴퓨터
function kmPanelHtml(ctx) {
  var c = ctx || {};
  var tip = c.native ? '사파리가 열려요. 연결을 마치면 『앱으로 돌아가기』를 눌러 주세요.' : (c.pc ? '폰에서 하시면 더 쉬워요.' : '');
```
바꿀 글:
```javascript
// 연결 판 본문(appConfirm 의 msg — HTML) · ctx = { env, native, pc } — pc = 컴퓨터(폰 줄) · native(아이폰 앱)는 두 번째 판(kmTalkHtml)에서 말한다(T22b — SDK 길은 사파리가 아니라 카카오톡이 열릴 수 있다)
function kmPanelHtml(ctx) {
  var c = ctx || {};
  var tip = c.pc ? '폰에서 하시면 더 쉬워요.' : '';
```
이어서 찾을 글:
```javascript
    '<p>카카오 화면이 나오면 동의해 주세요(전에 동의하신 분은 바로 돌아와요).</p>' +
```
바꿀 글(「바로 돌아와요」는 SDK 길 — 카카오톡에서 동의 → 손수 돌아옴 — 에서 사실이 아니다):
```javascript
    '<p>카카오가 『카카오톡 메시지 전송』 동의를 물으면 동의해 주세요.</p>' +
```

**3-3 새 순수 둘(`kmTalkHtml` · `kmAuthParts`)** — 찾을 글:
```javascript
// ── 카톡 묵상 화면 — 순수 함수 (여기까지) ──
```
바꿀 글:
```javascript
// 두 번째 판 본문(T22b · appConfirm 의 msg — HTML · 모두 고정 글 · 주소는 kmEsc) — 「카카오톡 열기」를 누른 그 손길에서 카카오톡을 연다(크롬은 손길 없이 다른 앱을 열지 않는다).
//   ctx = { env, native, pc } · url = 서버가 준 카카오 동의 주소(KM_AUTH_PREFIX 로 확인한 것) — 아래 작은 링크는 그 주소 그대로(카카오 계정 로그인 길 · A안).
//   ⚠️ 카톡에서 동의한 뒤 저절로 돌아오지 않을 수 있다(카카오 FAQ 「사용자가 직접 서비스 웹 페이지로 돌아가야」) · SDK 는 1초 × 600번 code 를 묻는다(10분).
//   PC 는 SDK 도 카카오톡이 아니라 계정 로그인 화면으로 간다(SDK isSupportEasyLogin = 폰만) — 카카오톡을 약속하지 않고 링크도 두지 않는다(같은 길).
function kmTalkHtml(ctx, url) {
  var c = ctx || {};
  var lines = c.pc ? ['컴퓨터에서는 카카오 계정 로그인 화면이 나올 수 있어요. 그때는 카카오 계정과 비밀번호로 로그인해 주세요.']   // 「폰에서 하시면 더 쉬워요.」는 연결 판 tip 에 이미 있다
    : c.native ? ['카카오톡이 열리면 동의를 마친 뒤, 이 앱으로 직접 돌아와 주세요.',
      '카카오톡이 안 열리면 사파리가 열릴 수 있어요. 그때는 사파리에서 연결을 마친 뒤 『앱으로 돌아가기』를 눌러 주세요.', '10분 안에 마쳐 주세요.']
    : ['카카오톡이 열리면 동의를 마친 뒤, 이 화면으로 직접 돌아와 주세요(저절로 돌아오지 않을 수 있어요).', '10분 안에 마쳐 주세요.',
      '카카오톡이 없거나 안 열리면 카카오 계정 로그인 화면이 나올 수 있어요.'];
  var out = '<div class="km-panel">';
  for (var i = 0; i < lines.length; i++) out += '<p>' + kmEsc(lines[i]) + '</p>';
  if (!c.pc) out += '<p class="km-alt-row"><a class="km-alt" href="' + kmEsc(url) + '">카카오톡이 안 열리면: 카카오 계정으로 로그인</a></p>';
  return out + '</div>';
}
// 서버가 준 카카오 동의 주소에서 SDK 에 넘길 둘을 푼다(T22b · 서버는 고치지 않는다) — 교환 때 redirect_uri 가 인가 때와 같은 글자여야 한다(KOE303).
//   돌려줌 { redirectUri, state } · 못 쓰면 null(접두가 다름 · state · redirect_uri 가 없음 · redirect 가 http(s) 가 아님 · scope 가 talk_message 가 아님 · 깨진 % 글자)
function kmAuthParts(url) {
  var s = typeof url === 'string' ? url : '';
  if (s.indexOf(KM_AUTH_PREFIX) !== 0) return null;
  var q = {}, parts = s.slice(KM_AUTH_PREFIX.length).split('#')[0].split('&');
  for (var i = 0; i < parts.length; i++) {
    var j = parts[i].indexOf('='), k = j > 0 ? parts[i].slice(0, j) : '';
    if (k !== 'redirect_uri' && k !== 'state' && k !== 'scope') continue;
    try { q[k] = decodeURIComponent(parts[i].slice(j + 1).replace(/\+/g, ' ')); } catch (e) { return null; }
  }
  if (!q.state || !q.redirect_uri || q.scope !== 'talk_message' || !/^https?:\/\//.test(q.redirect_uri)) return null;
  return { redirectUri: q.redirect_uri, state: q.state };
}
// ── 카톡 묵상 화면 — 순수 함수 (여기까지) ──
```

**3-4 SDK 받기 · 부르기 · 연결 판 미리 받기** — 찾을 글:
```javascript
var kmBusy = false;   // 두 번 눌림 막기(시작 · 끄기) — 카카오로 넘어갈 때는 3초 뒤 푼다(아이폰 앱은 사파리가 열리고 이 화면이 그대로 남는다)
function kmEnvNow() {
  try { return typeof pushEnv === 'function' ? String(pushEnv() || 'pc') : 'pc'; } catch (e) { return 'pc'; }
}
// 연결 판 — 꺼짐 · 끊김에서 연다. from(med · settings · nudge)은 판 글을 바꾸지 않는다(들어온 곳만 받아 둔다).
function renderKmPanel(from) {
  var env = kmEnvNow();
```
바꿀 글:
```javascript
var kmBusy = false;   // 두 번 눌림 막기(시작 · 끄기) — 카카오로 넘어갈 때는 3초 뒤 푼다(아이폰 앱은 사파리 · 카카오톡이 열리고 이 화면이 그대로 남는다) · 두 번째 판에서 「닫기」면 바로 푼다(T22b)
function kmEnvNow() {
  try { return typeof pushEnv === 'function' ? String(pushEnv() || 'pc') : 'pc'; } catch (e) { return 'pc'; }
}
// 카카오 SDK(T22b) — 싣는 곳은 한 곳: js/pray-share.js pshKakaoLoad(2.8.4 + SRI · KAKAO_JS_KEY 로 init · 기다림 한도 KAKAO_LIMIT · 못 받으면 다음에 다시).
//   그 파일도 지연 파일이라(LAZY_JS.prayShare · 보내기 단추를 누를 때만 실린다) 아직 없으면 app.js loadLazyJs 로 먼저 받는다.
//   거절하지 않는다 — Kakao(Auth.authorize 가 있을 때) 또는 null(받기 실패 · 키 없음 · 막힘 · 20초) — null 이면 예전처럼 서버 주소로 간다.
//   ⚠️ 다만 loadLazyJs 에는 시간 한도가 없어 영영 안 풀릴 수 있다 — 기다릴 때는 kmSdkWait 로(미리 받기는 기다리지 않으니 그대로).
function kmSdkLoad() {
  var ok = function (K) { return K && K.Auth && typeof K.Auth.authorize === 'function' ? K : null; };
  var none = function () { return null; };
  try {
    if (typeof pshKakaoLoad === 'function') return pshKakaoLoad().then(ok, none);
    if (typeof loadLazyJs !== 'function') return Promise.resolve(null);
    return loadLazyJs('prayShare').then(function () {
      return typeof pshKakaoLoad === 'function' ? pshKakaoLoad().then(ok, none) : null;
    }, none);
  } catch (e) { return Promise.resolve(null); }
}
// 두 번째 판을 띄우기 전에 SDK 를 기다리는 한도(T22b) — pray-share.js 받기(loadLazyJs)에는 한도가 없고 SDK 받기는 20초(KAKAO_LIMIT)라,
//   넘으면 SDK 없이(서버 주소 길) 판을 띄운다 — 연결 단추가 멈춰 보이지 않게(연결은 늘 할 수 있다).
var KM_SDK_WAIT = 4000;
//   늘 KM_SDK_WAIT 안에 풀린다 — Kakao 또는 null. 한도 뒤에 SDK 가 와도 이번 판은 서버 주소 길이고, 다음 누름엔 pshKakaoLoad 가 기억해 둔 약속을 바로 준다.
function kmSdkWait() {
  return new Promise(function (res) {
    setTimeout(function () { res(null); }, KM_SDK_WAIT);
    kmSdkLoad().then(res, function () { res(null); });
  });
}
// 「카카오톡 열기」를 누른 그 손길 안에서만 부른다(크롬은 손길 없이 다른 앱을 열지 않는다 — developer.chrome.com/docs/android/intents).
//   SDK 가 있고 주소가 풀리면 간편로그인(scope 만 — prompt · throughTalk 는 넣지 않는다 = 카카오톡으로) · 아니면(SDK 없음 · 못 풂 · SDK 가 던짐) 예전처럼 서버 주소로(비밀번호 화면이 나올 수 있다 — A안).
//   SDK 는 시간 초과면 거절하고 redirectUri?error=timeout 으로 넘긴다 — 거절은 여기서 삼킨다(글은 콜백이 고른다). 돌려줌 'sdk' · 'url'.
function kmAuthorizeOrGo(K, url) {
  var p = kmAuthParts(url);
  if (p && K && K.Auth && typeof K.Auth.authorize === 'function') {
    try {
      var r = K.Auth.authorize({ redirectUri: p.redirectUri, state: p.state, scope: 'talk_message' });
      if (r && typeof r.then === 'function') r.then(null, function () {});
      return 'sdk';
    } catch (e) {}
  }
  location.href = url;   // 카카오 동의 화면(아이폰 앱은 사파리가 열린다) → 콜백 페이지 kakao/
  return 'url';
}
// 연결 판 — 꺼짐 · 끊김에서 연다. from(med · settings · nudge)은 판 글을 바꾸지 않는다(들어온 곳만 받아 둔다).
function renderKmPanel(from) {
  var env = kmEnvNow();
  kmSdkLoad();   // SDK 를 미리 받아 둔다(T22b · 「카카오톡 열기」를 누르는 순간엔 준비돼 있게) — 늘 풀리는 약속이라 기다리지 않는다
```

**3-5 `kmDoStart` 두 단계** — 찾을 글:
```javascript
  kmBusy = true;
  return api.kmStart(u.user_id, kmEnvNow(), guardian === true).then(function (d) {
    var url = d && typeof d.url === 'string' ? d.url : '';
    if (url.indexOf(KM_AUTH_PREFIX) !== 0) { kmBusy = false; return appAlert(kmEsc(kmErrMsg('retry'))); }
    setTimeout(function () { kmBusy = false; }, 3000);
    location.href = url;   // 카카오 동의 화면(아이폰 앱은 사파리가 열린다) → 콜백 페이지 kakao/
  }, function (e) {
```
바꿀 글:
```javascript
  kmBusy = true;
  var env = kmEnvNow();
  //   서버 주소와 SDK 준비(KM_SDK_WAIT 안 — 넘으면 null)를 함께 기다린 뒤 두 번째 판(T22b) — 카카오톡은 그 판의 「카카오톡 열기」를 누른 손길에서 연다(서버를 기다린 뒤 바로 열면 크롬이 막을 수 있다)
  return Promise.all([api.kmStart(u.user_id, env, guardian === true), kmSdkWait()]).then(function (r) {
    var d = r[0], K = r[1];
    var url = d && typeof d.url === 'string' ? d.url : '';
    if (url.indexOf(KM_AUTH_PREFIX) !== 0) { kmBusy = false; return appAlert(kmEsc(kmErrMsg('retry'))); }
    var pc = env === 'pc';
    return appConfirm(kmTalkHtml({ env: env, native: env === 'ios-app', pc: pc }, url),
      { title: pc ? '💬 카카오에서 동의하기' : '💬 카카오톡에서 동의하기', okText: pc ? '카카오 화면 열기' : '카카오톡 열기', cancelText: '닫기' })
      .then(function (yes) {
        if (!yes) { kmBusy = false; return; }   // 닫기 — 아무 데도 안 간다 · 바로 다시 누를 수 있다
        setTimeout(function () { kmBusy = false; }, 3000);
        kmAuthorizeOrGo(K, url);   // ⚠️ 누른 그 손길 안(appModal 이 누름 처리에서 바로 풀고 .then 은 곧바로 돈다) — 이 앞에 기다림(await · setTimeout · 서버 부름)을 넣지 말 것
      });
  }, function (e) {
```
(실패 갈래 — `kmBusy = false` · 확인 번호 · `guardian-renew` · `closed` · 오류 글 — 는 **그대로**. `kmSdkWait` 는 거절하지 않고 늘 `KM_SDK_WAIT` 안에 풀리므로 `Promise.all` 의 거절은 `api.kmStart` 의 거절뿐이고 `e.message` 도 그대로다 · 기다림이 kmStart 보다 4초 넘게 길어지지 않는다.)

**3-6 `kakao/kakao.js` 머리 주석** — 찾을 글:
```javascript
// ⚠️ 이 기능을 「알림」이라 부르지 않는다(copy-truth — 시험 ⑥).
```
바꿀 글:
```javascript
// ⚠️ 이 기능을 「알림」이라 부르지 않는다(copy-truth — 시험 ⑥).
// ■ T22b(카카오 SDK 간편로그인): 주소의 error=timeout(SDK 가 10분 동안 code 를 못 받음)은 서버 답(denied)과 상관없이 시간 초과 글 ·
//   아이폰 앱이면 code 를 받은 앱 화면이 그대로 이 페이지로 올 수 있다 — 그때는 「사파리 창」 안내 대신 「앱 화면으로」(kmcbBack 셋째 인자).
```

**3-7 `KMCB_RESULT.timeout`** — 찾을 글:
```javascript
  "bad-state": "시간이 지났어요. 앱에서 다시 눌러 주세요",
```
바꿀 글:
```javascript
  "bad-state": "시간이 지났어요. 앱에서 다시 눌러 주세요",
  timeout: "카카오 동의를 기다리다 시간이 지났어요. 아직 연결되지 않았다면 앱에서 [카카오로 연결하기]를 다시 눌러 주세요",   // 카카오 SDK 간편로그인 시간 초과(주소 error=timeout · T22b) — 거절이 아니다 · SDK 의 code 묻기는 화면에 남아 다른 길(아이폰 앱 → 사파리)로 연결을 마친 뒤에도 올 수 있어 조건을 붙인다
```

**3-8 `kmcbBack` 셋째 인자** — 찾을 글:
```javascript
function kmcbBack(env, standalone) {
  if (env === "ios-app") return KMCB_BACK["ios-app"];
```
바꿀 글:
```javascript
//   inApp = 아이폰 앱(Capacitor) 웹뷰 안에서 열림 — SDK 간편로그인 길은 code 를 받은 앱 화면이 그대로 이 페이지로 온다(T22b) · 그때 「사파리 창은 닫으셔도」는 사실이 아니다
function kmcbBack(env, standalone, inApp) {
  if (env === "ios-app") return inApp ? KMCB_BACK.web : KMCB_BACK["ios-app"];
```

**3-9 `kmcbShow` 앱 안 판별** — 찾을 글:
```javascript
  var standalone = false;
  try { standalone = !!(window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true; } catch (e) {}
  var b = kmcbBack(String(env || ""), standalone);
```
바꿀 글:
```javascript
  var standalone = false, inApp = false;
  try { standalone = !!(window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true; } catch (e) {}
  try { inApp = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()); } catch (e) {}   // js/push.js isNativeApp 과 같은 판별(T22b)
  var b = kmcbBack(String(env || ""), standalone, inApp);
```

**3-10 `kmcbMain` 시간 초과 — 주소에서** — 찾을 글:
```javascript
  var code = (q && q.get("code")) || "", state = (q && q.get("state")) || "", error = (q && q.get("error")) || "";
```
바꿀 글:
```javascript
  var code = (q && q.get("code")) || "", state = (q && q.get("state")) || "", error = (q && q.get("error")) || "";
  var late = error === "timeout";   // 카카오 SDK 가 10분 동안 code 를 못 받았다(T22b) — 서버는 denied 를 주지만 거절이 아니다 · kmFinish 는 env(돌아가기 단추)를 받으려고 그대로 부른다
```

**3-11 `kmcbMain` — `SUPA` 없음** — 찾을 글:
```javascript
  if (!S || !S.URL || !S.ANON) { kmcbShow("retry", ""); return Promise.resolve(); }
```
바꿀 글:
```javascript
  if (!S || !S.URL || !S.ANON) { kmcbShow(late ? "timeout" : "retry", ""); return Promise.resolve(); }
```

**3-12 `kmcbMain` — 서버 답** — 찾을 글:
```javascript
    var r = "retry";
    if (d && d.ok === true) r = d.welcome === true ? "welcome" : "ok";
```
바꿀 글:
```javascript
    var r = "retry";
    if (late) r = "timeout";
    else if (d && d.ok === true) r = d.welcome === true ? "welcome" : "ok";
```

**3-13 `kmcbMain` — 망 끊김** — 찾을 글:
```javascript
  }).catch(function () { kmcbShow("retry", ""); });
```
바꿀 글:
```javascript
  }).catch(function () { kmcbShow(late ? "timeout" : "retry", ""); });
```

**3-14 `style.css`** — 찾을 글:
```css
.dark .km-panel-tip { background: #232c3f; color: #e8d49a; }
```
바꿀 글(새 글자색 없음 — `color: inherit` · ⑨ 의 `.dark` 짝 대상 아님):
```css
.dark .km-panel-tip { background: #232c3f; color: #e8d49a; }
.km-panel .km-alt-row { margin-top: 14px; font-size: 14px; text-align: center; }   /* 두 번째 판 아래 작은 대체 링크(T22b · 카카오 계정 로그인 길) */
.km-alt { color: inherit; text-decoration: underline; text-underline-offset: 3px; }
```

- [ ] **Step 4: `tests/pray-share.test.cjs` — 개발 JS 키가 들어 있어도 · 비어도 통과 · 값은 찍지 않는다(Edit 도구)**

찾을 글:
```javascript
  assert.equal(d.KAKAO_JS_KEY, '', 'localhost → 빈 값(단추 없음)');
  assert.equal(g.KAKAO_JS_KEY, '', '미리보기 주소 → 빈 값');
```
바꿀 글:
```javascript
  // 개발 키(DEV.KAKAO · T22b 간편로그인 시험 — 친구가 콘솔에서 http://localhost:8765 에 등록한 개발 JavaScript 키)는 비어 있어도 · 들어 있어도 된다 — 값을 찍지 않게 assert.ok 로만
  const devKey = (/\n  var DEV = \{[\s\S]*?\n    KAKAO: "([^"]*)",/.exec(read('js', 'config.js')) || [])[1];
  assert.equal(typeof devKey, 'string', 'config.js 의 DEV.KAKAO 줄을 못 찾았다 — 이 시험이 낡았다');
  assert.ok(d.KAKAO_JS_KEY === devKey, 'localhost → 개발 키(DEV.KAKAO · 비면 단추 없음)');
  assert.ok(g.KAKAO_JS_KEY === devKey, '미리보기 주소 → 개발 키와 같은 값(콘솔에 등록하지 않아 카카오가 거절한다)');
  assert.ok(!devKey || (/^[0-9a-f]{32}$/.test(devKey) && devKey !== p.KAKAO_JS_KEY), '개발 키는 JavaScript 키 꼴(32자)이고 운영 키와 다르다(개발 도메인 · 리다이렉트를 운영 키에 섞지 않게)');
```

- [ ] **Step 5: 통과 확인(다음 응답에서 · 요약 줄만)**

```bash
cd C:/Projects/v2-wt/kakao-memo && node --test tests/kakao-memo-front.test.cjs tests/kakao-memo-callback.test.cjs 2>&1 | grep -E "^# (tests|pass|fail)|^not ok"
cd C:/Projects/v2-wt/kakao-memo && node --test tests/pray-share.test.cjs 2>&1 | grep -E "^# (tests|pass|fail)"
cd C:/Projects/v2-wt/kakao-memo && node --test tests/*.test.cjs 2>&1 | grep -E "^# (tests|pass|fail)|^not ok"
```
기대: ① `# tests 18` · `# pass 18` · `# fail 0` ② `# tests 58` · `# pass 58` · `# fail 0`(⚠️ 이 시험은 `grep` 없이 돌리지 않는다 — 떨어지면 키 값을 찍는다) ③ `not ok … member-merge.test.cjs` · `not ok … member-profile.test.cjs` 두 줄만(worktree 에 pglite 가 없다 — 원래 있던 것) · `# tests 909` · `# pass 907` · `# fail 2`(12-24 기준선 907 · 904 · 3 — 3 가운데 하나가 Step 4 로 풀리고 새 시험 둘). 다른 `not ok` 가 있으면 고친다.

- [ ] **Step 6: preflight(요약 줄만)**

```bash
cd C:/Projects/v2-wt/kakao-memo && python tools/preflight.py 2>&1 | sed -E 's/\x1b\[[0-9;]*m//g' | grep -E "^\[|실패|모두 통과|배포를 멈춘다"
```
기대: `[1]` … `[색인]` 머리 줄들 · `실패` 줄 없음 · 마지막 `모두 통과 — 배포해도 된다.`(12-24 기준선은 `tests/pray-share.test.cjs` 1건으로 막혀 있었다 — Step 4 로 풀린다). 막히면 그 줄만 보고 고친다(키가 찍힐 수 있는 줄은 옮겨 적지 않는다).

- [ ] **Step 7: 커밋(경로를 하나씩 · Edit 결과를 본 다음 응답에서)**

설계서는 **표 한 줄(+1)만** 이 커밋에 들어가야 한다 — 컨트롤러가 T22b 문서(설계서 끝 절 · 계획서 절)를 먼저 커밋해 두었는지 본다:
```bash
cd C:/Projects/v2-wt/kakao-memo && git diff --stat -- docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md
```
기대: `1 file changed, 1 insertion(+)`. 더 많으면(끝 절이 아직 커밋 안 됨) **멈추고 컨트롤러에게** — 컨트롤러가 문서 절을 먼저 커밋한다(`git apply --cached` 로 남의 헝크를 섞지 않는다).

```bash
cd C:/Projects/v2-wt/kakao-memo
git add -- js/kakao-memo.js
git add -- kakao/kakao.js
git add -- style.css
git add -- tests/kakao-memo-front.test.cjs
git add -- tests/kakao-memo-callback.test.cjs
git add -- tests/pray-share.test.cjs
git add -- docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md
git diff --cached --stat
```
기대: 위 **일곱 파일만** · `js/config.js` 는 없다(친구 몫 · 확인할 것 2). 하나라도 다르면 `git restore --staged -- <그 경로>` 로 그 경로만 내린다.

```bash
cd C:/Projects/v2-wt/kakao-memo && git commit -m "$(cat <<'EOF'
feat(kakao-memo): 카카오 간편로그인으로 연결 — 두 번째 판 「카카오톡 열기」 손길에서 Kakao.Auth.authorize · SDK 는 pshKakaoLoad 한 곳 · 없으면 서버 주소 · 시간 초과 글(T22b · 12-24 갈림 ㉤ · 친구 「간편로그인으로 진행」)

- 서버 kakao-memo.ts 그대로 — 화면이 kmStart 주소에서 redirect_uri · state 를 풀어 SDK 에 넘긴다(kmAuthParts · KOE303)
- SDK 는 js/pray-share.js pshKakaoLoad 한 곳(지연 파일이면 loadLazyJs 로 먼저) · 못 받거나 4초(KM_SDK_WAIT) 안에 못 받으면 예전처럼 서버 주소 · 판 아래 작은 링크 = 서버 주소(계정 로그인 길)
- PC 는 SDK 도 계정 로그인 화면 — 「💬 카카오에서 동의하기」 · 「카카오 화면 열기」 · 링크 없음 · 폰 줄은 연결 판에만
- 연결 판 「바로 돌아와요」 · 아이폰 「사파리가 열려요」 줄을 사실인 말로(copy-truth)
- 콜백: error=timeout 이면 서버 답(denied)과 상관없이 시간 초과 글(「아직 연결되지 않았다면」 — SDK 의 code 묻기가 화면에 남는다 · 설계서 표 한 줄) · 아이폰 앱 안에서 열리면 「앱 화면으로」
- pray-share 시험: 개발 JS 키(DEV.KAKAO)가 들어 있어도 통과 · 값은 찍지 않는다(config.js 는 이 커밋에 없음)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
)"
git -C C:/Projects/v2-wt/kakao-memo show --stat --oneline HEAD | head -12
git -C C:/Projects/v2-wt/kakao-memo status --short
```
기대: 커밋 한 줄 · 일곱 파일 · 남은 `status` 는 ` M js/config.js` 한 줄(친구 몫). **푸시하지 않는다.** 컨트롤러에게: 커밋 해시 · 시험 요약 셋 · preflight 마지막 줄 · `js/config.js` 를 커밋할지(확인할 것 2) 물음.

---

## Task 22b-2: 👤 간편로그인 확인 — PC 계정 로그인 길 교환(확인 메시지 1통) · 폰 크롬 간편로그인(1통) · 관문 ③ 다시(0통) → T22 Step 11 · 13 · 18 · 19

**왜:** T22b 는 코드로 고정했지만 ① JS 키로 받은 code 를 전용 REST 키 「카톡 묵상 개발」과 시크릿으로 바꿀 수 있는지(카카오 문서에 없음 · 조사 B 위험 ⑴ · 리프레시 토큰이 오는지 ⑸) ② 폰 크롬에서 카카오톡이 열려 비밀번호 없이 동의 → 손수 돌아와 연결이 끝나는지는 실제 카카오로만 안다. **개발만**(같은 앱 1639122 · 개발 JS 키 · 개발 REST 키 · 개발 DB) · 운영은 손대지 않는다 · 사람(친구)과 함께.

**메시지 수:** 친구 카톡 『나와의 채팅』에 확인 메시지 **2통**(Step 4 PC 1 · Step 5 폰 1) — 다시 하면 그만큼 더. Step 6(관문 ③ 다시) · [끄기] · 대체 링크 보기 · 10분 시간 초과 보기는 **0통**. 그 뒤 T22 Step 11(가족 1통)은 T22 계획 그대로.

**Files:** 저장소 파일은 고치지 않는다(갈림이면 멈추고 새 작은 Task — 실패 시험부터). 기록은 `$SP/km-gates.md`(Edit · 덧붙임) · `$SP` = `C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad`.

**Interfaces:**
- Consumes: T22b 커밋(화면 · 콜백) · 개발 서버 `127.0.0.1:8765`(T22 Step 3 · `$SP/km-8765.pid`) · 개발 api(T22 Step 0 판 — 서버 무변경이라 다시 올리지 않는다) · 개발 문 `"test"`(T22 Step 2) · `$SP/km-dev-links.sql` · 친구 개발 계정(T22 Step 5 — 어린 부서가 아닌 신원) · `js/config.js` `DEV.KAKAO`(친구가 넣음 · 값은 안 봄).
- Produces: `$SP/km-gates.md` 칸 `prodJsKey` · `devJsKey` · `easyLogin` · `phoneNoPw(다시 · T22b)` · (갈림이면) 멈춤 기록.

- [ ] **Step 1: 앞일 — 👤 친구 · 카카오 콘솔 셋(값은 어디에도 적지 않는다)**

친구에게 한글로: 「간편로그인 확인 전에 카카오 콘솔에서 세 가지만 봐 주세요. 키 값은 대화창에도 어디에도 적지 마세요(저도 보지 않습니다).
① 앱 「성경말씀 암송 (고척교회)」(1639122) › 플랫폼 키 › **JavaScript 키** 목록에, 지금 운영 📤 말씀 카톡 보내기에 쓰는 키(`js/config.js` 의 PROD.KAKAO)가 있나요? — 「있다(같다) / 없다(다르다)」만 알려 주세요.
② ①의 그 운영 JavaScript 키 › **리다이렉트 URI** 에 `https://gocheok.onlybible.kr/kakao/`(끝 슬래시까지)를 등록해 주세요. 「JavaScript SDK 도메인」에 `https://gocheok.onlybible.kr` 가 있는지도 봐 주세요(운영 반영 T24 앞일 — 지금 해 두면 됩니다).
③ 개발용 JavaScript 키(같은 앱에 새로 만든 키)에 「JavaScript SDK 도메인」 `http://localhost:8765` · 리다이렉트 URI `http://localhost:8765/kakao/` 가 들어 있나요? (`js/config.js` DEV.KAKAO 에 값이 들어온 것은 확인했습니다 — 32자 · 운영 키와 다름.)」
답을 `km-gates.md` 의 `prodJsKey` · `devJsKey` 에 적는다(Step 7 꼴). ① 이 「없다(다르다)」면 **갈림 ㉲**. ③ 이 「아니오」면 등록을 부탁하고 기다린다(개발 확인은 ③ 없이 안 된다 — KOE006 · 도메인 거절).

- [ ] **Step 2: 준비 확인(에이전트 · 메시지 없음)**

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
cd C:/Projects/v2-wt/kakao-memo && git log --oneline -1 -- js/kakao-memo.js && git log --oneline 1c4b574..HEAD -- supabase/functions/ | wc -l
cd C:/Projects/v2-wt/kakao-memo && node -e "const s=require('fs').readFileSync('js/config.js','utf8');const g=n=>(new RegExp('var '+n+' = [{][^]*?KAKAO: \"([^\"]*)\"').exec(s)||[])[1];const P=g('PROD'),D=g('DEV');console.log('DEV.KAKAO', D?'값 있음':'빈 값', '· 32자 hex', !!D&&/^[0-9a-f]{32}$/.test(D), '· 운영 키와 같다', !!D&&D===P)"
netstat -ano | grep -E ':8765 .*LISTENING'; cat "$SP/km-8765.pid"
curl -s http://localhost:8765/js/kakao-memo.js | grep -c "kmAuthorizeOrGo"
supabase db query --workdir "$SP/supa-dev" --linked "select count(*) as users from public.users"
supabase db query --workdir "$SP/supa-dev" --linked "select value from public.app_config where key = 'kakaoMemoOpen'"
supabase db query --workdir "$SP/supa-dev" --linked -f "$SP/km-dev-links.sql"
```
기대: T22b 커밋 한 줄 · `0`(T22 Step 0 에 올린 뒤 서버 코드가 안 바뀜 — 0 이 아니면 **멈추고 컨트롤러에게**: 개발 api 를 다시 올려야 하는지) · `DEV.KAKAO 값 있음 · 32자 hex true · 운영 키와 같다 false` · 8765 LISTENING 의 PID = 파일의 PID(다르면 남의 서버 — 멈춘다 · 없으면 T22 Step 3 꼴로 띄우고 PID 를 적는다) · `kmAuthorizeOrGo` 1 이상(서버가 이 worktree 를 보여 준다) · users 백 아래(200 을 넘으면 link 가 운영 — 멈춘다) · 문 `"test"` · links `rows 0`.

- [ ] **Step 3: 친구에게 몇 통이 갈지 알린다**

친구에게: 「간편로그인 확인에서 실제 카톡 메시지가 **2통** 갑니다 — 친구 카톡 『나와의 채팅』에 PC 연결 확인 1통 · 폰 연결 확인 1통. 관문 ③ 다시 보기 · [끄기] · 작은 링크 보기는 메시지가 없습니다(다시 연결해 보시면 그때마다 1통 더). 개발 키라도 같은 앱이라 메시지에 「성경말씀 암송 (고척교회)」 이름이 보입니다. 운영은 손대지 않습니다.」

- [ ] **Step 4: PC 계정 로그인 길 — JS 키 code → 전용 REST 키 교환(확인 메시지 1통)**

친구에게: 「PC 크롬 **새 시크릿 창**에서 `http://localhost:8765/`(127.0.0.1 말고 **localhost**) → 친구 개발 계정 로그인 → ⚙️ 설정 「카톡으로 묵상 받기」 [켜기] → 연결 판 [카카오로 연결하기] → 두 번째 판 「💬 카카오에서 동의하기」 글을 읽어 보시고 [카카오 화면 열기] → 카카오 화면 **주소창에 `ka=` 가 들어 있나요?**(예/아니오만 — 주소는 보내지 마세요) → 친구 카카오계정으로 로그인 → 동의 → 콜백 화면 글은? → 카톡 『나와의 채팅』에 확인 메시지가 왔나요? → 그다음 설정에서 [끄기].」
연결 뒤 · 끈 뒤 각각:
```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-dev" --linked -f "$SP/km-dev-links.sql"
```
기대: `ka=` 예(SDK 길 — 서버 주소 길이면 `ka=` 가 없다) · 콜백 「✅ 연결됐어요. 방금 카톡 『나와의 채팅』에 확인 메시지를 보냈어요」 · 확인 메시지 1통 · 연결 뒤 `rows 1 · live 1` · 끈 뒤 `rows 0` → `easyLogin` 의 「PC 교환 예」.
갈림: 「잠시 뒤 다시 해 주세요」 → **㉮** · 카카오 화면이 오류(KOE006 · KOE009 · 「등록되지 않은」) → **㉯** · `ka=` 아니오(SDK 가 안 실림 — 서버 주소 길로 감) → 시크릿 창을 모두 닫고 새 창에서 한 번 더(옛 `kakao-memo.js` 캐시) · 그래도 아니오면 친구 크롬 개발자 도구 콘솔의 빨간 줄(키 값이 보이면 가리고)을 받아 멈추고 컨트롤러에게.

- [ ] **Step 5: 폰 크롬 간편로그인 — 포트 포워딩(확인 메시지 1통)**

친구에게: 「① 폰 설정 › 개발자 옵션 › **USB 디버깅** 켜기(개발자 옵션이 없으면 설정 › 휴대전화 정보 › 소프트웨어 정보 › 빌드번호를 7번 누르기) → USB 로 PC 에 잇고 폰에 뜨는 「USB 디버깅을 허용할까요?」에 허용 ② PC 크롬 주소창에 `chrome://inspect/#devices` → [Port forwarding…] → Port `8765` · IP address and port `127.0.0.1:8765` → [Enable port forwarding] 체크 → [Done] → 목록에 폰이 보이고 8765 옆에 초록 점 ③ 폰 크롬 **새 시크릿 탭**에서 `http://localhost:8765/` → 아래 「개발 DB」 띠가 보이나요 → 친구 개발 계정 로그인(확인 번호) → [켜기] → [카카오로 연결하기] → 두 번째 판 「💬 카카오톡에서 동의하기」 글 확인 → [카카오톡 열기] → ⓐ 카카오톡이 열렸나요? ⓑ 카카오 비밀번호를 물었나요? ⓒ 동의 화면 단추 이름은?(보이는 그대로) → 동의 → ⓓ 크롬으로 **직접** 돌아오셨나요, 저절로 돌아왔나요? → ⓔ 콜백 화면 글은? → 카톡 『나와의 채팅』에 확인 메시지 → 설정에서 [끄기]. USB 는 끝날 때까지 꽂아 두세요(빠지면 localhost 가 끊깁니다).」
연결 뒤 · 끈 뒤 `km-dev-links.sql`(Step 4 와 같은 명령).
기대: ⓐ 예 · ⓑ 아니오 · ⓒ (이름) · ⓓ 직접/저절로 · ⓔ 「✅ 연결됐어요. 방금 카톡 『나와의 채팅』에 확인 메시지를 보냈어요」 · 1통 · 연결 뒤 `rows 1` · 끈 뒤 `rows 0`.
갈림: 폰에서 localhost 가 안 열림(「사이트에 연결할 수 없음」) → **㉳** · 카카오톡이 안 열리고 계정 · 비밀번호 화면 → **㉰** · 카톡에서 동의 → 크롬으로 돌아와도 콜백으로 안 넘어감 → **㉱**.

- [ ] **Step 6: 관문 ③ 다시 — T22 Step 12 ⓑ 조건(0통 · 동의는 누르지 않음)**

친구에게: 「폰 크롬 시크릿 탭을 모두 닫고 **새 시크릿 탭**에서 다시 `http://localhost:8765/` → 로그인 → [켜기] → [카카오로 연결하기] → [카카오톡 열기] → 카카오톡이 **비밀번호 없이** 동의 화면까지 가나요? **거기서 멈추고 동의는 누르지 마세요**(방금 [끄기]로 메시지 동의를 거둬서 동의 화면이 다시 떠야 정상 · 누르면 동의가 다시 생겨 운영 첫 관문에서 동의 화면이 안 뜰 수 있어요) → 크롬으로 돌아와 앱의 **다른 화면**(예: 암송)으로 옮겨 쓰시면서 10분 기다리실 수 있으면, 화면이 저절로 「카카오 동의를 기다리다 시간이 지났어요. 아직 연결되지 않았다면 …」 페이지로 넘어가는지, 넘어가면 아래 단추 글은 무엇인지 봐 주세요(선택 · 메시지 없음 · 크롬이 앞에 있는 시간으로 10분). (선택) 다른 시크릿 탭에서 두 번째 판의 작은 링크 「카카오톡이 안 열리면: 카카오 계정으로 로그인」을 누르면 카카오 계정 · 비밀번호 화면이 뜨나요? — 거기서 멈춤.」
기대: ⓑ 비밀번호 없이 동의 화면까지 → `phoneNoPw(다시)` ⓑ 예 · 동의 누름 아니오(ⓐ 카톡 안은 T22 2차 그대로 예) · (선택) 다른 화면을 쓰는 중 10분 뒤 시간 초과 페이지로 넘어감 예(확인할 것 14 ⓑ — 넘어가는 것이 지금 설계대로다 · 단추 글도 적는다) · (선택) 작은 링크 → 계정 · 비밀번호 화면 예. 끝나고 `km-dev-links.sql` → `rows 0`.
ⓑ 가 비밀번호 화면이면 **㉰**. 동의를 눌렀으면(1통 · 연결됨) 설정 [끄기]로 거두고 「동의 누름 예 → 끄기로 거둠」으로 적는다.

- [ ] **Step 7: `$SP/km-gates.md` 에 적는다(Edit 도구 · 맨 끝에 덧붙임 · 값 · 키 · user_id 없음)**

```markdown

## T22b-2 — 카카오 간편로그인(12-24 · 개발 · 앱 1639122 · 값 · 키 · user_id 없음)
prodJsKey: 운영 JS 키(config PROD.KAKAO)가 1639122 것 — 같다/다르다(친구 콘솔) · 그 키 리다이렉트 https://gocheok.onlybible.kr/kakao/ 등록 예/아니오 · JS SDK 도메인 https://gocheok.onlybible.kr 있음 예/아니오
devJsKey: 개발 JS 키(1639122) 도메인 http://localhost:8765 · 리다이렉트 http://localhost:8765/kakao/ 예/아니오 · DEV.KAKAO 값 있음(32자 · 운영 키와 다름)
easyLogin: PC 교환 예/아니오(ka= 예/아니오 · 콜백 글 …) · 폰 카톡 열림 예/아니오 · 비밀번호 물음 예/아니오 · 동의 단추 「…」 · 돌아옴 직접/저절로 · 콜백 글 … · 확인 메시지 PC 1 · 폰 1 · 끈 뒤 links 0
phoneNoPw(다시 · T22b): ⓐ 예(T22 2차 · 카톡 안) · ⓑ 예/아니오(SDK 길 · 새 시크릿 탭) · 동의 누름 아니오/예 → 끄기로 거둠 · (선택) 동의 없이 돌아와 다른 화면을 쓰는 중 10분 뒤 시간 초과 페이지로 넘어감 예/아니오/안 봄 · 단추 「…」 · (선택) 작은 링크 → 계정 · 비밀번호 화면 예/아니오/안 봄
→ ⓑ 예면 갈림 ㉤ 풀림(관문 ③ 통과 · T25 Step 5 ① 은 이 줄의 「동의 누름」을 읽는다) · 아니면 아래 갈림 줄
```

- [ ] **Step 8: 갈림 표 — 결과에 따라(걸린 줄만)**

| | 걸린 결과 | 하는 일 |
|---|---|---|
| ㉮ | PC 콜백 「잠시 뒤 다시 해 주세요」(교환 실패 — JS 키 code 를 전용 REST 키로 못 바꿈(KOE114 류) · redirect_uri 글자 다름(KOE303) · 리프레시 토큰 없음 — 화면으로는 못 가른다 · `kakao-memo.ts:673`) | **멈춘다** — 컨트롤러 · 친구와: 까닭 가르기는 「교환만 하고 결과 코드(KOE…)만 찍는 개발 전용 일회용 스크립트」(카카오 API 를 부르므로 친구 허락 뒤 · 토큰은 버림) · 또는 조사의 대체 길(아이폰 D · 안드로이드는 D 실험 · C) |
| ㉯ | 카카오 화면이 오류(KOE006 리다이렉트 · KOE009 · 도메인 · 「잘못된 요청」) | 콘솔 ③(개발 JS 키의 SDK 도메인 · 리다이렉트 — 끝 슬래시까지 · `localhost` 로 열었는지) 확인 → Step 4 다시 |
| ㉰ | 폰에서 카카오톡이 안 열리고 계정 · 비밀번호 화면(또는 ⓑ 다시도 비밀번호) | **멈춘다** — 폰 카카오톡에 카카오계정이 연결돼 있는지(카카오톡 › 설정 › 카카오계정) · 크롬 판 · 카카오톡 판을 적고 친구와 다시(SDK 간편로그인 대상 밖 — 조사 B fails_where) |
| ㉱ | 카톡에서 동의 → 크롬으로 돌아와도 콜백으로 안 넘어감 | 2분 기다려 보고 그대로면 **멈춘다** — 누른 탭의 code 묻기가 이어지지 않음(탭이 새로 읽혔는지 · 10분 뒤 시간 초과 글이 뜨는지 적기) · 친구와 다시 |
| ㉲ | `prodJsKey` = 다르다(운영 JS 키가 다른 앱 것) | 이 Task 의 개발 확인은 개발 키라 계속해도 된다 · **T23 으로 넘어가기 전에 멈춘다** — 운영 SDK 길이 다른 앱 동의 화면으로 가고 교환이 막힌다(KOE114) · 한 페이지의 `Kakao.init` 은 키 하나 — 운영 config · 📤 공유 키 정리를 친구와 |
| ㉳ | 포트 포워딩으로 폰에서 localhost 가 안 열림 | 대상 칸 `127.0.0.1:8765` · USB 허용 · inspect 목록의 폰 · [Enable port forwarding] 체크 확인 → 그래도 안 되면 **멈추고 컨트롤러에게**(다른 주소 · PC IP 는 JavaScript SDK 도메인 밖이라 안 된다) |

- [ ] **Step 9: T22 로 돌아간다 — Step 11 · 13 · 18 · 19**

- **T22 Step 11**(가족 · 확인 메시지 1통): 흐름이 두 판이 됐다 — 「[카카오로 연결하기] → 두 번째 판 [카카오 화면 열기] → 카카오 로그인 화면에서 가족분 카카오계정」. PC 는 SDK(JS 키) 길이라 동의 화면 앱 이름이 곧 **JS 키의 앱 이름**이다(`appName` — 「성경말씀 암송 (고척교회)」이 아니면 `devJsKey` 가 다른 앱 것 → 멈춤).
- **T22 Step 13**: 표에 `prodJsKey` · `devJsKey` · `easyLogin` · `phoneNoPw(다시)` 줄을 함께 · `phoneNoPw` 칸은 「다시」 줄 값으로(ⓑ 예면 갈림 ㉤ 풀림).
- **T22 Step 18**(정리): 원래 차례에 더해 PC 크롬 `chrome://inspect` › Port forwarding 체크 해제 · 폰 USB 디버깅은 친구 뜻대로(끄셔도 된다고 알림) · 8765 서버는 **내가 띄운 PID 만** 끈다.
- **T25 로 넘기는 관찰**(설계서 끝 절 T25 줄 · 확인할 것 14): 기기마다 ① 동의 없이 돌아와 앱을 쓰는 중 약 10분 뒤 하던 화면이 콜백으로 넘어가는가 ② 아이폰 앱에서 카톡이 안 열려 사파리로 연결을 마친 뒤 『앱으로 돌아가기』 → 앱 화면이 10분 안에 콜백으로 넘어가는가 · 넘어가면 어떤 글인가(시간 초과 · 다른 글) ③ 플레이 앱에서 콜백이 어느 창(앱 · 크롬 탭)에 열리고 돌아가기 단추가 무엇인가. T25 Step 6 표(`km-devices.md`)에는 T22b 칸이 아직 없다 — T25 전에 컨트롤러가 칸을 더한다.
- **T22 Step 19**: 친구에게 관문 표 · 「간편로그인 PC 교환 · 폰 비밀번호 없이 예/아니오」 · 남은 것(TWA · 아이폰 앱 · 삼성 인터넷은 운영 도메인 실기기 T25) · 다음은 T23(스토어 심사 중인 판이 있는지 먼저 여쭘).

---

## Task 22c: (끝남 · 12-24 밤) 연결 자리는 설정 하나 · 설정 칸 첫 그리기 · T22b 작은 고침 · 만 14세 안내 한 줄

- 지시문 `.superpowers/sdd/task-22c-brief.md` · `task-22c-fix2-brief.md` · 설계서 끝 절 「12-24 밤」.
- [x] 코드 `e51b208c`(KM_ENTRY_HOME · KM_ENTRY_MED = false · 설정 칸 늘 그리고 hidden · noSdk 판 · kmSdkWait clearTimeout · kmSdkLoad 던짐 삼킴 · .km-alt 44px · 두 번째 판 첫 줄) · 고침 2(kmSyncSettingBox · 주소 못 풀면 카카오 화면 꼴 · 연결 판 「만 14세 미만이면 보호자(부모님)와 함께 켜 주세요.」).
- [x] 문서: T24~T26 글을 설정 하나로 · T23 방침 6항에 「다른 소속으로 로그인한 만 14세 미만 어린이도 보호자(부모님)와 함께」(친구 「가」).
- 가족 시험(T22 Step 11)은 친구 뜻으로 뺐다(12-24 밤) — 관문 ②(앱 멤버가 아닌 계정에 나에게 보내기 · 처음 연결한 계정이 끈 뒤 카카오 쪽 동의 철회 `offRevokesFirst`)는 **T25 Step 4 첫 관문 ㉠ 이 처음이자 유일한 확인**이다(막는 관문).

---

## Task 23: 개인정보 안내 세 자리 — 대조 시험과 같은 커밋(🧪 열기 전) · 스토어 판단 줄

**왜:** 스펙 「개인정보 안내 세 자리」. 이 기능은 새로 **카카오 회원번호와 메시지를 보내는 권한 토큰**을 모으고 **카카오**로 그날의 묵상을 보낸다 — 모으는 것을 하나라도 빠뜨리면 스토어 반려 사유이자 성도님께 사실이 아닌 말이다(CLAUDE.md 「개인정보」). 보호자 확인을 마친 어린이 부서도 쓰고(T20b), 카카오 항목이 든 안내 전에 보호자 확인을 마친 어린이는 켤 때 보호자 확인을 한 번 더 받으므로(T20c · 친구 12-24 (가)) 방침 6항(보호자 동의)과 앱 안 안내에 그 말과 「다른 소속으로 로그인한 만 14세 미만 어린이도 보호자(부모님)와 함께」(앱은 나이를 묻지 않고 소속으로만 가린다 · 친구 12-24 밤 「가」(만 14세))를 넣고, 로그인 화면 요약 글에도 「카톡으로 묵상 받기」를 넣는다(since 뒤의 앱 전체 보호자 확인이 카카오 항목을 덮게 — Step 7 A5). 세 자리(`privacy/index.html` · `renderPrivacyInfo` · `renderHelp` 🔒)와 대조 시험을 **한 커밋**에, 문을 🧪 로 열기 **전에** 둔다. 문장은 관문 결과(T21 · T22)대로만 쓴다(copy-truth — 확인 안 된 카카오 화면 모습은 쓰지 않는다).

**Files:**
- Create: `tests/kakao-memo-privacy.test.cjs`
- Modify: `privacy/index.html`(1항 표 · 2항 표 · 3항 · 4항 · 5항 내가 할 수 있는 것 · 지워지는 것 표 · 6항 보호자 · 마지막 수정)
- Modify: `app.js` — `renderPrivacyInfo`(수집 항목 · 새 절 「카톡으로 묵상 받기」 · 이용 목적 · 보관 기간) · 로그인 화면 `privacy-box` 요약 글(「게시판·알림·이벤트」 목록에 「카톡으로 묵상 받기」) · `renderHelp` 🔒 절(「변경·삭제」 앞 한 줄)
- Modify: `tests/store-review.test.cjs`(T4 가 「아직 부르지 않음」에 둔 카카오 두 주소를 `OUTBOUND_IN_POLICY` 로)
- Modify: `tools/preflight.py`(`PURE_TESTS`)
- Modify: `자료/store/README.md`(사이트로 안 나감 — 플레이 판단 한 줄 · 아이폰 담당자 확인 한 줄)

**Interfaces:**
- Consumes: `$SP/km-stage0.md` 1(앱 이름) · `$SP/km-gates.md`(`nickAsked` · `oneItemRevoke` · `menuPath`) · 스킬 `copy-truth` · 선례 `tests/offering-consent-privacy.test.cjs`(`fnSlice`) · `tests/store-review.test.cjs` 의 `OUTBOUND_IN_POLICY`(이름 `name` 이 든 2항 줄에 `sends` 가 있어야) · T4 가 `OUTBOUND_NO_MEMBER_DATA` 에 더한 네 줄.
- Produces: 시험 상수 `GATE = { appName, nickAsked, oneItemRevoke }` · 핵심 문구 `K.FIVE`(「카카오 회원번호·메시지를 보내는 권한 토큰(암호화해 보관)·연결한 때·보낸 날·끊긴 때와 그 까닭」) · `K.ONLY`(「이 다섯(과 그것을 처리한 시각 · 어린이 부서는 켤 때 받은 보호자 확인 시각)뿐」 — 카톡 판 보호자 확인은 `kakao_memo_links.guardian_ok_at` 에 남으니 「다섯뿐」만으로는 거짓) · `K.NICK` · `K.DROP` · `K.SENT_LEFT` · `K.TWO_MONTHS` · `K.OFF` · `K.CHAT` · `K.NO_NAME` · `K.WHERE` · `K.KIDS`(「보호자(부모님) 확인을 마친 뒤에」) · `K.KIDS_AGAIN`(「보호자(부모님) 확인을 한 번 더 받」 — 6항 · 앱 안 안내 카톡 절) · `K.AGE`(「다른 소속으로 로그인한 만 14세 미만 어린이도 보호자(부모님)와 함께」 — 6항 · 앱 안 안내 카톡 절 · 친구 12-24 밤 「가」(만 14세)) · 옛 확인으로 충분하다는 말 `OLD_OK` · 금지 낱말 `BAD` · 2항 줄 이름 「카톡으로 묵상 받기」 · 보내는 것 「그날의 묵상」 · `OUTBOUND_IN_POLICY['kauth.kakao.com' | 'kapi.kakao.com'] = { name: '카톡으로 묵상 받기', sends: '그날의 묵상' }` · `PURE_TESTS += ["tests/kakao-memo-privacy.test.cjs"]`.

- [ ] **Step 1: 👤 친구 — 스토어 심사 중인 판이 있는지 먼저 묻는다(메모리 `no-policy-changes-during-play-review`)**

친구에게: 「플레이스토어 · 앱스토어에 **지금 심사 중인 판**이 있나요? 있으면 방침에 새 문장을 넣지 않고, 코드와 닫힌 문만 먼저 운영에 올린 뒤(T24) 심사가 끝나면 이 방침 커밋을 따로 올립니다.」

**답: 없음(12-24 · 친구)** → 아래 「없다」 갈래로 진행한다.

- **없다** → 이 Task 를 지금 하고, T24 가 함께 올린다.
- **있다** → 이 Task 의 Step 2~13 을 **심사가 끝난 뒤** 한다(그동안 T24 는 이 커밋 없이 진행 — `store-review` 는 T4 의 「아직 부르지 않음」 두 줄로 초록이다). 심사가 끝나면 이 Task 를 하고 `python tools/bump.py` → 경로 커밋 → 푸시 → 라이브 표식(T24 Step 10 꼴) → T24 Step 10b(①~⑦ — since 채우기 · 개발 api · 운영 api 다시)까지 따로 낸다. ⚠️ **T25(🧪 열기)는 이 커밋이 운영에 나간 뒤에만.**

✅ **풀린 결정(친구 12-24 · (가) 「한 번 더 받기」 · 기준 `.superpowers/sdd/km-guardian-decision.md`):** 이 기능 전에 보호자 확인을 마친 어린이(그때 읽은 안내에는 카카오 항목이 없었다)는 카톡 묵상을 켤 때 카카오 항목이 든 **보호자 확인 판**을 한 번 더 거친다 — **T20c 에서 구현했다**: 판은 `js/kakao-memo.js`(「💬 보호자(부모님) 확인」) · 기준 시각은 `supabase/functions/api/kakao-memo.ts` 의 `KM_GUARDIAN_SINCE`(빈 값이면 어린 부서(`needsGuardian`)는 모두 막힘 · 미래여도 막힘) · 판에서 받은 확인은 `kakao_memo_links.guardian_ok_at` 에 따로 적고 기존 표 `users` 는 **읽기만**(`users.guardian_ok_at` 은 고치지 않는다) · 끄면 줄째 지워져 카톡 판 확인도 함께 지워진다(다시 켜면 판이 다시 뜬다). `KM_GUARDIAN_SINCE` 는 **T24 Step 10b** 에서 이 Task 의 방침(6항 카톡 묵상 보호자 문장 `K.KIDS_AGAIN`)이 운영에 나간 것을 Step 10 에서 확인한 시각을 다음 정시로 올려 채운다 — 이 Task 는 since 를 건드리지 않는다. 그래서 이 Task 의 글은 (가)대로 쓴다: 6항(P7) · 앱 안 안내 카톡 절(Step 7 A2)에 「한 번 더 받은 뒤에 켤 수 있다」를 넣고, 옛 확인으로 바로 켤 수 있다는 말은 쓰지 않는다 · 로그인 화면 요약 글에 「카톡으로 묵상 받기」를 넣는다(Step 7 A5 — 보호자 체크가 「위 안내를 함께 읽어 주세요」라서, since 뒤의 앱 전체 보호자 확인이 카카오 항목을 덮으려면 요약에 이름이 보여야 한다). ⚠️ 어린이 문장은 since 가 비었을 때(모두 막힘) · 채운 뒤(옛 확인 어린이에게 판) · 끈 뒤 다시 켤 때 모두 참이도록 「…보여 드리고 보호자(부모님) 확인을 한 번 더 받은 뒤에 켤 수 있습니다」(조건) 꼴로 쓴다 — 「켜시면 … 보여 드립니다」처럼 판이 반드시 뜬다고 약속하는 꼴로 쓰지 않는다(since 가 비었거나 미래면 판 대신 그냥 막힌다).

- [ ] **Step 2: 관문 값 셋을 읽는다**

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
grep -E "^\| 1 \|" "$SP/km-stage0.md"
grep -E "^\| (appName|nickAsked|oneItemRevoke|menuPath|offRevokes) " "$SP/km-gates.md"
```
기대: 앱 이름 「다르다(지금 이름: 「성경말씀 암송 (고척교회)」)」 — **반영함(12-24)** · `nickAsked 아니오`(0단계에서 닉네임 「사용 안 함」이라 그렇게 기대한다 · 관문 ② 결과로 확정) · `oneItemRevoke 예` · `menuPath 위와 같다`. 아래 글은 **앱 이름 「성경말씀 암송 (고척교회)」 · `nickAsked 아니오`(별명 문장 없음) · `oneItemRevoke 예` · `menuPath 같다`를 기준으로 썼다** — `nickAsked` 가 `예` 면 Step 9 첫 줄을 한다. 다른 값도 다르면 Step 9 의 그 갈림 줄을 함께 한다. ⚠️ `km-gates.md` 에 `nickAsked` 줄이 없으면(관문 ② 를 안 했으면) **여기서 멈추고** 친구에게 묻는다 — 확인 안 된 카카오 화면 모습은 방침에 쓰지 않는다(copy-truth).
`km-gates.md` 의 `appName` 이 「성경말씀 암송 (고척교회)」와 다르면(관문 ② 동의 화면에 실제로 보인 이름이 기준) Step 9 의 「앱 이름이 다름」 줄을 그 이름으로 다시 한다(GATE.appName · 세 자리 함께). `offRevokes` 에 「앱째 사라짐」이 적혀 있으면 Step 9 의 그 줄을 한다.

- [ ] **Step 3: 실패하는 시험 — `tests/kakao-memo-privacy.test.cjs` 를 Write 도구로 만든다**(역빗금 없음 — 개행은 `String.fromCharCode`)

`GATE` 세 값은 Step 2 결과로 쓴다(아래는 기준 값).
```javascript
// 💬 카톡으로 묵상 받기 — 개인정보 안내 세 자리(공개 방침 · 앱 안 안내 · 도움말 🔒)가 같은 말을 하는지(2026-12 · 계획 T23 · 설계 「개인정보 안내 세 자리」)
//
//   node --test tests/kakao-memo-privacy.test.cjs
//
// ⚠️ 꾸러미를 쓰지 않는다(node:test · node:assert · node:fs · node:path 뿐) — tools/preflight.py PURE_TESTS 에 걸어 배포 앞에서 돈다.
// GATE 는 친구가 카카오에서 본 것이다(T21 0단계 1 · T22 관문 ① ②). 운영 🧪 첫 관문 ㉠(T25)에서 다르게 보이면 GATE 를 고치고 세 자리를 함께 고친다.
// 우리는 카카오 연결 끊기를 부르지 않는다 — 끄기는 『카카오톡 메시지 전송』 동의 철회 + 교회 서버 줄 삭제뿐이라 「카카오 연결까지 지워」라고 쓰지 않는다.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const GATE = {
  appName: '성경말씀 암송 (고척교회)',   // 카카오 동의 화면 · 연결된 서비스 관리에 보이는 앱 이름(0단계 1 · 개발 · 운영이 같은 앱)
  nickAsked: false,      // 처음 연결하는 분 동의 화면에 닉네임(별명) 동의가 함께 뜨나(관문 ② · 운영은 ㉠ · 0단계 닉네임 「사용 안 함」이라 기대 아니오)
  oneItemRevoke: true,   // 연결된 서비스 관리에서 『카카오톡 메시지 전송』 하나만 거둘 수 있나(관문 ①)
};

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const NL = String.fromCharCode(10);
const CR = String.fromCharCode(13);
function fnSlice(src, head) {
  const s = src.indexOf(head);
  assert.ok(s >= 0, head + ' 를 못 찾았다 — 이 검사가 낡았다');
  const e = src.indexOf(NL + 'function ', s + head.length);
  return src.slice(s, e > s ? e : undefined);
}
function cut(src, a, b, where) {
  const s = src.indexOf(a);
  assert.ok(s >= 0, where + ' 에서 ' + a + ' 를 못 찾았다');
  const e = src.indexOf(b, s + a.length);
  assert.ok(e > s, where + ' 에서 ' + b + ' 를 못 찾았다');
  return src.slice(s, e);
}
// 태그를 벗기고 줄바꿈 · 들여쓰기를 빈칸 하나로(방침 HTML 은 문장 중간에서 줄을 바꾼다)
function plain(s) {
  const one = s.split(CR).join('').split(NL).map((l) => l.trim()).join(' ');
  return one.replace(/<[^>]+>/g, '').split('  ').join(' ');
}

const privacy = read('privacy/index.html');
const app = read('app.js');
const PI = fnSlice(app, 'function renderPrivacyInfo(');
const HELP = cut(fnSlice(app, 'function renderHelp('), '<h3>🔒 개인정보 안내</h3>', '</section>', 'renderHelp');
const PLACES = [['privacy/index.html', privacy], ['app.js renderPrivacyInfo', PI], ['app.js renderHelp 🔒', HELP]];

const K = {
  FIVE: '카카오 회원번호·메시지를 보내는 권한 토큰(암호화해 보관)·연결한 때·보낸 날·끊긴 때와 그 까닭',
  ONLY: '이 다섯(과 그것을 처리한 시각 · 어린이 부서는 켤 때 받은 보호자 확인 시각)뿐',   // 카톡 판 보호자 확인은 kakao_memo_links.guardian_ok_at 에 남는다(T20c)
  NICK: '카카오가 별명 동의를 함께 물을 수 있으나',
  DROP: '저장하지 않고 바로 버',
  SENT_LEFT: '이미 보낸 메시지는 카톡에 남고 교회가 지울 수 없',
  TWO_MONTHS: '두 달 안에 저절로 지워',
  OFF: '교회 서버의 연결 정보가 바로 지워',
  CHAT: '나와의 채팅',
  NO_NAME: '이름·소속은 넣지 않',
  WHERE: '연결된 서비스 관리',
  KIDS: '보호자(부모님) 확인을 마친 뒤에',
  KIDS_AGAIN: '보호자(부모님) 확인을 한 번 더 받',   // 카카오 항목이 든 안내 전에 확인을 마친 어린이(친구 12-24 (가) · T20c 보호자 확인 판 · KM_GUARDIAN_SINCE)
  // 앱은 나이를 묻지 않고 소속으로만 가린다(친구 12-24 밤 「가」(만 14세)) — 6항 카톡 묵상 줄 · 앱 안 「카톡으로 묵상 받기」 절에 함께
  AGE: '다른 소속으로 로그인한 만 14세 미만 어린이도 보호자(부모님)와 함께',
};
// 옛 보호자 확인(카카오 항목이 없던 안내)만으로 켤 수 있다는 말 — (가)로 풀린 뒤에는 쓰지 않는다
const OLD_OK = ['바로 켤', '바로 켜', '다시 받지 않', '그대로 켤'];
const REVOKE = GATE.oneItemRevoke ? '『카카오톡 메시지 전송』 동의만 거두' : '「연결 끊기」 하셔도';
const APP = '『' + GATE.appName + '』';
const BAD = ['카카오 연결까지 지워', '카톡 알림', '카카오톡 알림', '알려 드려요', '알려드려요', '내일 새벽 5시부터', '연결도 끊', '어드민', '이 기능을 쓰지 않', '연결하지 않'];
const MARK = ['카톡으로 묵상 받기', '카카오 회원번호', '카카오 연결 정보', '나와의 채팅', '카카오톡 메시지 전송'];
const ENDS = ['</li>', '</tr>', '</p>', '</section>'];
// 카톡 묵상 이야기를 하는 덩어리(목록 한 줄 · 표 한 줄 · 문단 하나)만
function kmChunks(s) {
  let parts = [s];
  for (const e of ENDS) parts = parts.flatMap((p) => p.split(e));
  return parts.filter((c) => MARK.some((m) => c.includes(m)));
}

test('⓪ 관문 값(GATE)이 채워져 있다 — 0단계 km-stage0.md · 관문 km-gates.md', () => {
  assert.equal(typeof GATE.appName, 'string');
  assert.ok(GATE.appName.length > 0 && !GATE.appName.includes('『'), 'appName 은 『 』 없이 이름만');
  assert.equal(typeof GATE.nickAsked, 'boolean');
  assert.equal(typeof GATE.oneItemRevoke, 'boolean');
});

test('① 세 자리가 같은 말 — 다섯 · 이 다섯뿐 · 받아도 버림 · 나와의 채팅 · 이름·소속 없음 · 앱 이름 · 끄면 바로 지움 · 카카오 쪽 거두기 · 두 달 · 남는 메시지 · 별명 동의는 관문대로', () => {
  for (const [where, s] of PLACES) {
    const t = kmChunks(s).map(plain).join(' | ');
    const must = { FIVE: K.FIVE, ONLY: K.ONLY, DROP: K.DROP, CHAT: K.CHAT, NO_NAME: K.NO_NAME, OFF: K.OFF, WHERE: K.WHERE, TWO_MONTHS: K.TWO_MONTHS, SENT_LEFT: K.SENT_LEFT, APP, REVOKE };
    for (const [k, w] of Object.entries(must)) assert.ok(t.includes(w), where + ' 에 ' + k + '(' + w + ') 가 없다');
    assert.equal(t.includes(K.NICK), GATE.nickAsked, where + ' — 별명 동의 문장은 관문 ②에서 뜰 때만(GATE.nickAsked=' + GATE.nickAsked + ')');
  }
});

test('② 공개 방침 — 1항 · 2항(카카오 줄) · 3항 · 4항(건수만) · 5항(앱 끄기 먼저) · 지워지는 것 · 6항(보호자 확인을 마친 어린이도 · 카카오 안내 전 확인이면 한 번 더 받은 뒤에 · 옛 확인으로 바로 켠다는 말 없음 · 다른 소속 만 14세 미만도 보호자와 함께 · 보호자가 끄거나 지울 수 있음) · 마지막 수정', () => {
  const s1 = plain(cut(privacy, '<h2>1. 무엇을 모으나</h2>', '<h2>2. 어디에 보관하나</h2>', '1항'));
  assert.ok(s1.includes(K.FIVE) && s1.includes(K.ONLY), '1항 표에 모으는 것 다섯과 「이 다섯뿐」이 없다');
  const p2 = cut(privacy, '<h2>2. 어디에 보관하나</h2>', '<h2>3. 얼마나 보관하나</h2>', '2항');
  const row = p2.split('</tr>').map(plain).find((r) => r.includes('카톡으로 묵상 받기'));
  assert.ok(row, '2항 표에 카카오(카톡으로 묵상 받기) 줄이 없다');
  for (const w of ['그날의 묵상', K.CHAT, K.NO_NAME, APP]) assert.ok(row.includes(w), '2항 카카오 줄에 ' + w + ' 가 없다');
  const s3 = plain(cut(privacy, '<h2>3. 얼마나 보관하나</h2>', '<h2>4. 누가 볼 수 있나</h2>', '3항'));
  for (const w of [K.TWO_MONTHS, K.OFF, K.SENT_LEFT]) assert.ok(s3.includes(w), '3항에 ' + w + ' 가 없다');
  const s4 = cut(privacy, '<h2>4. 누가 볼 수 있나</h2>', '<h2 id="delete">', '4항').split('</li>').map(plain).find((x) => x.includes('카톡으로 묵상 받기'));
  assert.ok(s4 && s4.includes('건수'), '4항에 「운영진은 건수만 본다」가 없다');
  const s5 = plain(cut(privacy, '<h2 id="delete">', '<h2 id="children">', '5항'));
  const iOff = s5.indexOf(K.OFF);
  const iRev = s5.indexOf(REVOKE);
  assert.ok(iOff >= 0 && iRev > iOff, '5항 — 「앱에서 끄기」를 카카오 쪽 거두기보다 먼저 안내해야 한다');
  assert.ok(s5.includes(K.SENT_LEFT), '5항에 「이미 보낸 메시지는 남는다」가 없다');
  const del = plain(cut(privacy, '<th>지워지는 것</th>', '</table>', '5항 지워지는 것 표'));
  assert.ok(del.includes('카카오 연결 정보'), '지워지는 것 표에 카카오 연결 정보가 없다');
  const s6 = cut(privacy, '<h2 id="children">', '<h2>7. 문의</h2>', '6항').split('</li>').map(plain).find((x) => x.includes('카톡으로 묵상 받기'));
  assert.ok(s6, '6항에 카톡으로 묵상 받기 줄이 없다');
  for (const w of [K.KIDS, '쓸 수 있습니다', '카카오 회원번호', '끄시거나']) assert.ok(s6.includes(w), '6항 카톡 묵상 줄에 ' + w + ' 가 없다');
  // 옛 보호자 확인(카카오 항목이 없던 안내)만 마친 아이는 켤 때 보호자 확인을 한 번 더 받는다(친구 12-24 (가) · T20c 보호자 확인 판 · KM_GUARDIAN_SINCE) — 옛 확인으로 바로 켤 수 있다고 쓰지 않는다
  assert.ok(s6.includes(K.KIDS_AGAIN), '6항 카톡 묵상 줄에 「' + K.KIDS_AGAIN + '」(카카오 안내 전 확인을 마친 어린이는 한 번 더)가 없다');
  assert.ok(s6.includes(K.AGE), '6항 카톡 묵상 줄에 「' + K.AGE + '」(나이를 모르니 다른 소속 어린이도 보호자와 함께)가 없다');
  for (const w of OLD_OK) assert.ok(!s6.includes(w), '6항 카톡 묵상 줄이 옛 보호자 확인으로 충분하다고 한다: ' + w);
  const m = privacy.match(/마지막 수정: ([0-9]{4})년 ([0-9]{1,2})월 ([0-9]{1,2})일/);
  assert.ok(m, '마지막 수정 날짜를 못 찾았다');
  const ymd = Number(m[1]) * 10000 + Number(m[2]) * 100 + Number(m[3]);
  assert.ok(ymd >= 20261224, '마지막 수정 날짜를 고치지 않았다: ' + m[0]);
});

test('③ 앱 안 안내(renderPrivacyInfo) — 수집 항목 · 「카톡으로 묵상 받기」 절(어린이는 확인 뒤 · 카카오 안내 전 확인이면 한 번 더 · 다른 소속 만 14세 미만도 보호자와 함께) · 이용 목적 · 보관 기간 · 카톡 공유 문장은 그대로', () => {
  const sec = (h) => plain(cut(PI, h, '</section>', 'renderPrivacyInfo'));
  assert.ok(sec('<h3>수집 항목</h3>').includes(K.FIVE), '수집 항목에 카톡 묵상 다섯이 없다');
  const km = sec('<h3>「카톡으로 묵상 받기」</h3>');
  for (const w of [K.CHAT, K.NO_NAME, APP, K.OFF, REVOKE, K.WHERE, K.SENT_LEFT, K.TWO_MONTHS, '알림 소리는 나지 않아요', K.KIDS, K.KIDS_AGAIN]) assert.ok(km.includes(w), '「카톡으로 묵상 받기」 절에 ' + w + ' 가 없다');
  for (const w of OLD_OK) assert.ok(!km.includes(w), '「카톡으로 묵상 받기」 절이 옛 보호자 확인으로 충분하다고 한다: ' + w);
  assert.ok(km.includes(K.AGE), '「카톡으로 묵상 받기」 절에 「' + K.AGE + '」(나이를 모르니 다른 소속 어린이도 보호자와 함께)가 없다');
  assert.ok(sec('<h3>이용 목적</h3>').includes('카톡으로 묵상 받기'), '이용 목적에 카톡 묵상이 없다');
  const keep = sec('<h3>보관 기간</h3>');
  assert.ok(keep.includes(K.TWO_MONTHS) && keep.includes(K.OFF), '보관 기간에 「두 달 안에」 · 「바로 지워」가 없다');
  assert.ok(PI.includes('이름·소속·진도는 카카오로 가지 않아요'), '카카오톡 공유 절의 「이름·소속·진도는 카카오로 가지 않아요」가 사라졌다');
});

test('④ 도움말(renderHelp 🔒) — 카톡 묵상 한 줄이 다섯 · 끄기 · 거두기 · 두 달 · 남는 메시지를 말하고 「변경·삭제」 앞에 있다', () => {
  const li = HELP.split('</li>').find((x) => x.includes('카톡으로 묵상 받기'));
  assert.ok(li, '도움말 🔒 절에 카톡으로 묵상 받기 줄이 없다');
  const t = plain(li);
  for (const w of [K.FIVE, K.ONLY, K.DROP, K.CHAT, K.NO_NAME, APP, K.OFF, REVOKE, K.WHERE, K.TWO_MONTHS, K.SENT_LEFT]) assert.ok(t.includes(w), '도움말 카톡 묵상 줄에 ' + w + ' 가 없다');
  assert.ok(HELP.indexOf('카톡으로 묵상 받기') < HELP.indexOf('<b>변경·삭제</b>'), '카톡 묵상 줄은 「변경·삭제」 앞에 둔다');
});

test('⑤ 금지 낱말 — 카톡 묵상 안내 어디에도 「알림」류 · 「카카오 연결까지 지워」 · 「연결도 끊」 · 「어드민」 · 어린 부서를 막는 옛 문장(「이 기능을 쓰지 않」 · 「연결하지 않」)이 없다', () => {
  for (const [where, s] of PLACES) {
    const chunks = kmChunks(s).map(plain);
    assert.ok(chunks.length > 0, where + ' 에 카톡 묵상 안내가 없다');
    for (const c of chunks) for (const w of BAD) assert.ok(!c.includes(w), where + ' 카톡 묵상 안내에 「' + w + '」: ' + c.slice(0, 80));
  }
});

test('⑥ 스토어 — 바깥 주소 표에서 카카오 두 주소가 방침 2항 줄로 옮겨졌고 · 스토어 README 에 판단 줄 · 아이폰 확인 줄', () => {
  const sr = read('tests/store-review.test.cjs');
  const inPol = cut(sr, 'const OUTBOUND_IN_POLICY = {', '};', 'store-review');
  const noData = cut(sr, 'const OUTBOUND_NO_MEMBER_DATA = {', '};', 'store-review');
  for (const h of ["'kauth.kakao.com'", "'kapi.kakao.com'"]) {
    assert.ok(inPol.includes(h), h + ' 가 OUTBOUND_IN_POLICY 에 없다');
    assert.ok(!noData.includes(h), h + ' 가 아직 OUTBOUND_NO_MEMBER_DATA 에 남아 있다');
  }
  const rd = read('자료/store/README.md');
  assert.ok(rd.split('카톡으로 묵상 받기').length - 1 >= 2, '자료/store/README.md 에 플레이 판단 줄 · 아이폰 확인 줄이 없다');
  assert.ok(rd.includes('tests/kakao-memo-privacy.test.cjs'), '판단 줄이 이 시험을 가리키지 않는다');
});

test('⑦ 로그인 화면 요약(privacy-box)에 「카톡으로 묵상 받기」 · 「자세히 보기」와 보호자 확인 화면의 「개인정보 안내 자세히 보기」는 앱 안 안내(renderPrivacyInfo)를 연다 — since 뒤의 앱 전체 보호자 확인이 카카오 항목을 덮는 근거', () => {
  const box = plain(cut(app, '<div class="privacy-box">', '</p>', '로그인 화면 privacy-box'));
  assert.ok(box.includes('카톡으로 묵상 받기'), '로그인 화면 요약 글에 「카톡으로 묵상 받기」가 없다 — 보호자 체크(「위 안내를 함께 읽어 주세요」)가 카카오 항목을 덮지 못한다');
  for (const id of ['privacy-more', 'gd-more']) assert.ok(app.includes('getElementById("' + id + '").addEventListener("click", () => renderPrivacyInfo('), id + ' 가 앱 안 안내(renderPrivacyInfo)를 열지 않는다 — 「위 안내」에 카톡 묵상 절이 빠진다');
});
```

- [ ] **Step 4: 시험을 돌려 실패를 본다**

```bash
cd C:/Projects/v2-wt/kakao-memo
node --test tests/kakao-memo-privacy.test.cjs 2>&1 | grep -E "^# (pass|fail)"
```
기대: `# pass 1` · `# fail 7`(⓪ 만 통과 — 아직 어디에도 카톡 묵상 안내가 없다 · ⑦ 은 로그인 요약 글에 「카톡으로 묵상 받기」가 없어 실패).

- [ ] **Step 5: `privacy/index.html` — 1항 · 2항 · 3항 · 4항 · 5항 · 지워지는 것 · 6항(Edit 일곱 번 · 찾을 글은 모두 **한 줄**이고 파일에 하나뿐)**

⚠️ 이 저장소 파일은 작업 트리에서 CRLF 다 — 여러 줄을 한꺼번에 찾으면 어긋날 수 있어 찾을 글은 모두 한 줄로 잡았다. P1 · P2 는 그 줄 **뒤에** 원래 있던 `  </tr>` 가 새로 연 줄을 닫는다(바꿀 글이 원래 줄을 먼저 닫고 새 `<tr>` 을 연다).

P1 · 1항 표(나의 기도노트 줄 다음) — 찾을 글:
```text
기도제목과 기도문은 지우시면 바로 지워집니다(3항)</td>
```
바꿀 글:
```text
기도제목과 기도문은 지우시면 바로 지워집니다(3항)</td>
  </tr>
  <tr>
    <td><b>카톡으로 묵상 받기 연결 정보</b><br>(카카오 회원번호·메시지를 보내는 권한 토큰(암호화해 보관)·연결한 때·보낸 날·끊긴 때와 그 까닭)</td>
    <td><b>「카톡으로 묵상 받기」를 켜신 분만</b></td>
    <td>묵상이 준비된 날 새벽 5시 무렵 그날의 묵상 카드를 켜신 분의 카카오톡 「나와의 채팅」으로 보내기 위해<br>
      교회가 저장하는 것은 이 다섯(과 그것을 처리한 시각 · 어린이 부서는 켤 때 받은 보호자 확인 시각)뿐입니다. 카카오가 별명 등을 함께 보내 주더라도 저장하지 않고 바로 버립니다.</td>
```

P2 · 2항 표(카카오톡 공유 줄 다음) — 찾을 글:
```text
      그 보내기 판을 열 때 접속 IP·기기(브라우저) 정보</td>
```
바꿀 글:
```text
      그 보내기 판을 열 때 접속 IP·기기(브라우저) 정보</td>
  </tr>
  <tr>
    <td>카카오<br>(카톡으로 묵상 받기)</td>
    <td>「카톡으로 묵상 받기」를 켜신 분께 묵상이 준비된 날 새벽 5시 무렵 그날의 묵상을 그분의 카카오톡 「나와의 채팅」으로 보냅니다 — 연결하시면 카카오의 『성경말씀 암송 (고척교회)』 앱에 연결됩니다</td>
    <td>그날의 묵상 카드(묵상 그림·묵상 제목·오늘의 질문(없는 날은 묵상 글 앞부분) — 이름·소속은 넣지 않습니다) · 그 카드를 보내는 데 쓰는 그분의 카카오 권한 토큰</td>
```

P3 · 3항(마지막 문단 뒤 새 문단) — 찾을 글:
```text
<h2>4. 누가 볼 수 있나</h2>
```
바꿀 글:
```text
<p>
  <b>카톡으로 묵상 받기</b> 연결 정보는 켜 두신 동안 보관합니다. 앱에서 끄시면 교회 서버의 연결 정보가 바로 지워집니다.
  카카오 쪽에서 동의를 거두시면 교회 서버는 더 보내지 못하고, 남은 연결 정보는 두 달 안에 저절로 지워집니다(끊긴 연결은 7일 뒤, 두 달 동안 한 번도 보내지 못한 연결은 그때 지웁니다).
  이미 보낸 메시지는 카톡에 남고 교회가 지울 수 없습니다.
</p>

<h2>4. 누가 볼 수 있나</h2>
```

P4 · 4항 — 찾을 글:
```text
  <li>암송 기록은 본인과 운영진(신앙운동팀)이 봅니다.
```
바꿀 글:
```text
  <li><b>카톡으로 묵상 받기</b> 연결 정보(카카오 회원번호·암호화한 권한 토큰 등)는 어느 화면에도 나오지 않습니다. 운영진은 날마다 몇 분께 보냈는지·끊긴 연결이 몇인지 같은 <b>건수</b>만 봅니다.</li>
  <li>암송 기록은 본인과 운영진(신앙운동팀)이 봅니다.
```

P5 · 5항 「내가 직접 할 수 있는 것」(앱에서 끄기를 먼저) — 찾을 글:
```text
    <li><b>교육·강좌 신청 취소</b> — 강좌 화면에서 취소(취소 마감 전까지)</li>
```
바꿀 글:
```text
    <li><b>교육·강좌 신청 취소</b> — 강좌 화면에서 취소(취소 마감 전까지)</li>
    <li><b>카톡으로 묵상 받기 끄기</b> — 앱 <b>⚙️ 설정</b>의 「💬 카톡으로 묵상 받기」에서 끄기. 교회 서버의 연결 정보가 바로 지워집니다. 이미 보낸 메시지는 카톡에 남고 교회가 지울 수 없습니다.</li>
    <li><b>카톡으로 묵상 받기 — 카카오 쪽에서 거두기</b> — 카카오톡 설정 &gt; 카카오계정 &gt; 연결된 서비스 관리 &gt; 『성경말씀 암송 (고척교회)』에서 『카카오톡 메시지 전송』 동의만 거두셔도 교회 서버는 더 보내지 못하고, 남은 연결 정보는 두 달 안에 저절로 지워집니다. 앱에서 끄신 뒤에도 그 목록에는 『성경말씀 암송 (고척교회)』가 남습니다(교회 서버의 카카오 연결 정보는 남지 않습니다).</li>
```

P6 · 지워지는 것 표 — 찾을 글:
```text
      보호자 확인 기록<br>
```
바꿀 글:
```text
      보호자 확인 기록<br>
      카카오 연결 정보(카톡으로 묵상 받기 · 이미 보낸 메시지는 카톡에 남습니다)<br>
```

P7 · 6항 보호자(보호자 확인을 마친 어린이도 쓴다 · 카카오 항목이 든 안내 전에 확인을 마친 어린이는 보관할 연결 정보를 보고 보호자 확인을 한 번 더 받은 뒤에 켠다(친구 12-24 (가) · T20c 보호자 확인 판) · 보관하는 연결 정보 · 보호자가 끄거나 지울 수 있다 · 나이를 모르니 다른 소속 어린이도 보호자와 함께(친구 12-24 밤 「가」(만 14세)) — 「위 부서」는 앱의 `needsGuardian` 과 같은 부서다 · ⚠️ 옛 확인으로 바로 켤 수 있다는 말은 쓰지 않는다 · 「…받은 뒤에 켤 수 있습니다」는 조건 문장이라 since 가 비었을 때(모두 막힘) · 채운 뒤(옛 확인 어린이에게 판) · 끈 뒤 다시 켤 때(카톡 판 확인도 지워져 판이 다시 뜬다) 모두 참이다 · 보관하는 연결 정보 목록과 「보호자께서는 5항의 방법으로…」 줄은 그대로) — 찾을 글:
```text
  <li>보호자께서는 5항의 방법으로 아이의 기록을 보여 달라거나 지워 달라고 요청하실 수 있습니다.</li>
```
바꿀 글:
```text
  <li>위 부서의 어린이도 보호자(부모님) 확인을 마친 뒤에 <b>카톡으로 묵상 받기</b>를 쓸 수 있습니다.
    개인정보 안내에 카톡으로 묵상 받기가 들어가기 전에 보호자 확인을 마쳤다면, 보관할 카카오 연결 정보가 무엇인지 보여 드리고 보호자(부모님) 확인을 한 번 더 받은 뒤에 켤 수 있습니다.
    켜시면 연결 정보(카카오 회원번호·메시지를 보내는 권한 토큰(암호화해 보관)·연결한 때·보낸 날·끊긴 때와 그 까닭 — 1항)를 보관하고, 보호자께서는 5항의 방법으로 언제든 끄시거나 지워 달라고 요청하실 수 있습니다.
    앱은 나이를 묻지 않고 로그인할 때 고른 소속으로만 어린이를 가립니다. 다른 소속으로 로그인한 만 14세 미만 어린이도 보호자(부모님)와 함께 켜 주세요.</li>
  <li>보호자께서는 5항의 방법으로 아이의 기록을 보여 달라거나 지워 달라고 요청하실 수 있습니다.</li>
```

- [ ] **Step 6: `privacy/index.html` 마지막 수정 날짜 — 오늘(KST)로(줄이 하나뿐인지 보고 바꾼다)**

```bash
cd C:/Projects/v2-wt/kakao-memo
PYTHONIOENCODING=utf-8 python - <<'PY'
import datetime, pathlib
p = pathlib.Path("privacy/index.html")
s = p.read_bytes().decode("utf-8")
old = "마지막 수정: 2026년 12월 22일"
assert s.count(old) == 1, "마지막 수정 줄이 하나가 아니다 — 손으로 본다"
d = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).date()
s = s.replace(old, "마지막 수정: %d년 %d월 %d일" % (d.year, d.month, d.day))
p.write_bytes(s.encode("utf-8"))
print("마지막 수정 →", d.isoformat())
PY
```
기대: `마지막 수정 → 2026-12-2x`(오늘). 그사이 다른 판이 날짜를 바꿔 `old` 가 없으면 `grep -n "마지막 수정:" privacy/index.html` 로 지금 글을 보고 `old` 를 그 글로 바꿔 다시 돌린다.

- [ ] **Step 7: `app.js` `renderPrivacyInfo` — 수집 항목 · 새 절 · 이용 목적 · 보관 기간 + 로그인 화면 요약 글(Edit 다섯 번 · A5 가 요약 글)**

A1 · 수집 항목 — 찾을 글:
```text
            <li>기기 식별용 임의 ID (알림을 켤 때만)</li>
```
바꿀 글:
```text
            <li><b>카톡으로 묵상 받기</b>를 켜신 분만 — 카카오 회원번호·메시지를 보내는 권한 토큰(암호화해 보관)·연결한 때·보낸 날·끊긴 때와 그 까닭 <small>(교회가 저장하는 것은 이 다섯(과 그것을 처리한 시각 · 어린이 부서는 켤 때 받은 보호자 확인 시각)뿐이에요 · 카카오가 별명 등을 함께 보내 주더라도 저장하지 않고 바로 버려요)</small></li>
            <li>기기 식별용 임의 ID (알림을 켤 때만)</li>
```

A2 · 「이번 주 말씀」 카카오톡 보내기 절 다음 · 「이용 목적」 절 앞에 새 절(이용 목적 절의 여는 `<section>` 을 새 절이 쓰고, 이용 목적은 새로 연다) — 찾을 글(한 줄 · 하나뿐):
```text
          <h3>이용 목적</h3>
```
바꿀 글:
```text
          <h3>「카톡으로 묵상 받기」</h3>
          <ul>
            <li><b>카톡으로 묵상 받기</b>를 켜시면 묵상이 준비된 날 새벽 5시 무렵 그날의 묵상 카드(묵상 그림·묵상 제목·오늘의 질문(없는 날은 묵상 글 앞부분))를 <b>카카오</b>를 거쳐 카카오톡 「나와의 채팅」으로 보내요. 카드에 이름·소속은 넣지 않아요. 알림 소리는 나지 않아요. 보호자 확인이 필요한 어린이 부서는 보호자(부모님) 확인을 마친 뒤에 쓸 수 있어요. 개인정보 안내에 카톡으로 묵상 받기가 들어가기 전에 보호자 확인을 마쳤다면, 보관할 카카오 연결 정보가 무엇인지 보여 드리고 보호자(부모님) 확인을 한 번 더 받은 뒤에 켤 수 있어요. 앱은 나이를 묻지 않고 로그인할 때 고른 소속으로만 어린이를 가려요. 다른 소속으로 로그인한 만 14세 미만 어린이도 보호자(부모님)와 함께 켜 주세요.</li>
            <li>카톡으로 묵상 받기를 연결하시면 카카오의 『성경말씀 암송 (고척교회)』 앱에 연결돼요. 메시지를 보내는 권한 토큰은 교회 서버에 암호화해 보관하고, 연결 정보는 어느 화면에도 나오지 않아요.</li>
            <li><b>카톡으로 묵상 받기</b> 끄기는 <b>⚙️ 설정</b>에서 — 교회 서버의 연결 정보가 바로 지워져요. 이미 보낸 메시지는 카톡에 남고 교회가 지울 수 없어요.</li>
            <li>카카오톡 설정 &gt; 카카오계정 &gt; 연결된 서비스 관리 &gt; 『성경말씀 암송 (고척교회)』에서 『카카오톡 메시지 전송』 동의만 거두셔도 교회 서버는 더 보내지 못하고, 남은 연결 정보는 두 달 안에 저절로 지워져요.</li>
          </ul>
        </section>
        <section class="help-section">
          <h3>이용 목적</h3>
```

A3 · 이용 목적 — 찾을 글:
```text
            <li>「나의 기도노트」 — 본인이 기도제목을
```
바꿀 글:
```text
            <li>「카톡으로 묵상 받기」 — 켜신 분께 묵상이 준비된 날 새벽 그날의 묵상을 카카오톡 「나와의 채팅」으로 보내는 일 <small>(켜신 분만)</small></li>
            <li>「나의 기도노트」 — 본인이 기도제목을
```

A4 · 보관 기간 — 찾을 글:
```text
지난 날 기록은 지워 달라고 하시면 지워요.</p>
```
바꿀 글:
```text
지난 날 기록은 지워 달라고 하시면 지워요.</p>
          <p><b>카톡으로 묵상 받기</b> 연결 정보는 켜 두신 동안 보관해요. 앱에서 끄시면 교회 서버의 연결 정보가 바로 지워지고, 카카오 쪽에서 동의를 거두시면 교회 서버는 더 보내지 못하고 남은 연결 정보는 두 달 안에 저절로 지워져요. 이미 보낸 메시지는 카톡에 남고 교회가 지울 수 없어요.</p>
```

A5 · 로그인 화면 `privacy-box` 요약 글(`renderEntryScreen` 안 · `renderPrivacyInfo` 밖) — 「자세히 보기」(`#privacy-more`)는 `renderPrivacyInfo(renderEntryScreen)` 로 **앱 안 안내**를 연다(공개 방침 `privacy/` 가 아니다 · 보호자 확인 화면 `renderGuardianCheck` 의 「개인정보 안내 자세히 보기」 `#gd-more` 도 `renderPrivacyInfo`). 보호자 체크가 「보호자께서 위 안내를 함께 읽어 주세요」라서, since 뒤의 앱 전체 보호자 확인이 카카오 항목을 덮으려면 요약 글에 「카톡으로 묵상 받기」가 보여야 하고 「자세히 보기」가 여는 곳(A2 절)에 그 내용이 있어야 한다(시험 ⑦). 근처 주석 「⚠️ 글자는 하나도 안 바꾼다」(디자인 개편 감싸기)는 디자인이 글을 바꾸지 말라는 뜻이다 — 이 고침은 copy-truth 로 하는 내용 고침이고 Step 1 답(심사 중인 판 없음)을 거쳤다. 찾을 글(한 줄 · 하나뿐):
```text
            게시판·알림·이벤트 등을 쓰실 때 더 모으는 것과 「오늘의 찬양」(유튜브) 안내는
```
바꿀 글:
```text
            게시판·알림·이벤트·카톡으로 묵상 받기 등을 쓰실 때 더 모으는 것과 「오늘의 찬양」(유튜브) 안내는
```

- [ ] **Step 8: `app.js` `renderHelp` 🔒 절 — 「변경·삭제」 앞 한 줄(Edit)**

도움말 🔒 의 카톡 줄은 어린이(6항) 이야기를 하지 않는다 — 「한 번 더 받은 뒤에 켤 수 있다」 · 「다른 소속으로 로그인한 만 14세 미만 어린이도 보호자(부모님)와 함께」(친구 12-24 밤 「가」(만 14세))는 6항(P7)과 앱 안 안내 카톡 절(Step 7 A2) 두 곳에 있다(시험 ② ③). 도움말에 어린이 문장을 더하면 「옛 확인으로 바로 켤 수 있다」는 뜻의 말은 넣지 않는다.

찾을 글:
```text
            <li><b>변경·삭제</b>: 이름·소속은
```
바꿀 글:
```text
            <li><b>카톡으로 묵상 받기</b>(켜신 분만): 카카오 회원번호·메시지를 보내는 권한 토큰(암호화해 보관)·연결한 때·보낸 날·끊긴 때와 그 까닭을 저장해요 — 교회가 저장하는 것은 이 다섯(과 그것을 처리한 시각 · 어린이 부서는 켤 때 받은 보호자 확인 시각)뿐이에요. 카카오가 별명 등을 함께 보내 주더라도 저장하지 않고 바로 버려요. 묵상이 준비된 날 새벽 그날의 묵상 카드를 <b>카카오</b>를 거쳐 카카오톡 「나와의 채팅」으로 보내요(이름·소속은 넣지 않아요 · 카카오의 『성경말씀 암송 (고척교회)』 앱에 연결돼요). 끄기는 ⚙️ 설정에서 — 교회 서버의 연결 정보가 바로 지워져요. 카카오톡 설정 &gt; 카카오계정 &gt; 연결된 서비스 관리 &gt; 『성경말씀 암송 (고척교회)』에서 『카카오톡 메시지 전송』 동의만 거두셔도 교회 서버는 더 보내지 못하고, 남은 연결 정보는 두 달 안에 저절로 지워져요. 이미 보낸 메시지는 카톡에 남고 교회가 지울 수 없어요.</li>
            <li><b>변경·삭제</b>: 이름·소속은
```

- [ ] **Step 9: 관문 값이 기준과 다를 때만 — 세 자리를 함께 바꾼다(시험의 GATE 도 같이)**

| Step 2 결과 | `tests/kakao-memo-privacy.test.cjs` | `privacy/index.html` · `app.js`(Edit `replace_all: true` — 바꾸기 전 `grep -c` 로 수를 본다) |
|---|---|---|
| `nickAsked 예` | `nickAsked: true` | 「카카오가 별명 등을 함께 보내 주더라도」 앞에 「처음 연결하시는 분께는 카카오가 별명 동의를 함께 물을 수 있으나 교회는 카카오 회원번호만 저장하고, 」를 넣는다(privacy 1곳 · app.js 2곳 — 넣기 전 `grep -c '카카오가 별명 등을 함께 보내 주더라도'` 가 1 · 2) |
| `oneItemRevoke 아니오` | `oneItemRevoke: false` | 「『카카오톡 메시지 전송』 동의만 거두셔도」 → 「「연결 끊기」 하셔도」(privacy 1곳 · app.js 2곳) |
| 앱 이름이 다름 | **반영함(12-24)** — Step 3 `appName: '성경말씀 암송 (고척교회)'` | **반영함(12-24)** — 『성경말씀 암송 (고척교회)』 를 Step 5 · 7 · 8 에 이미 넣었다(privacy 3곳(P2 하나 · P5 둘) · app.js 4곳(Step 7 A2 둘 · Step 8 둘) — 넣은 뒤 `grep -oF '『성경말씀 암송 (고척교회)』' <파일> | wc -l` 이 3 · 4 인지 본다 · `grep -c` 는 줄 수라 2 · 3 이 나온다). 할 일 없음 · T22 Step 15 를 `oneItemRevoke = 아니오` 갈래로 했으면 `js/kakao-memo.js` 의 이름도 이 이름인지만 본다 |
| `menuPath 다르다`(실제 A · B · C) | (그대로 — `연결된 서비스 관리` 가 실제 이름에 없으면 `K.WHERE` 를 그 마지막 칸 이름으로) | 「카카오톡 설정 &gt; 카카오계정 &gt; 연결된 서비스 관리」 → 「A &gt; B &gt; C」(privacy 1곳 · app.js 2곳) |
| `offRevokes` 에 「앱째 사라짐」(동의 항목이 메시지 하나뿐이라 끈 뒤 목록에서 빠짐 · T22 Step 10) | (그대로) | 「앱에서 끄신 뒤에도 그 목록에는 『성경말씀 암송 (고척교회)』가 남습니다(교회 서버의 카카오 연결 정보는 남지 않습니다).」 → 「앱에서 끄시면 그 목록에서도 빠지고, 교회 서버의 카카오 연결 정보도 남지 않습니다.」(privacy 1곳 — 바꾸기 전 `grep -c '그 목록에는' privacy/index.html` 이 1 · app.js 에 같은 문장이 있으면 함께) |

- [ ] **Step 10: `tests/store-review.test.cjs` — 카카오 두 주소를 「방침 2항 줄」 표로 옮긴다(줄 빼기 한 번 · Edit 한 번)**

① 「아직 부르지 않음」에서 T4 가 넣은 네 줄(주석 둘 · 주소 둘)을 뺀다 — 여러 줄이라 줄 단위로(줄 끝 CR 은 줄마다 그대로 둔다 — CRLF · LF 가 섞여 있어도 된다 · 역빗금 없음):
```bash
cd C:/Projects/v2-wt/kakao-memo
PYTHONIOENCODING=utf-8 python - <<'PY'
import pathlib
p = pathlib.Path("tests/store-review.test.cjs")
s = p.read_bytes().decode("utf-8")
CR = chr(13)
lines = s.split(chr(10))
marks = ["// 💬 카톡 묵상(2026-12-24 · 계획 T4)", "//   ⚠️ T23(개인정보 세 자리", "'kauth.kakao.com': '카톡 묵상 인가", "'kapi.kakao.com': '카톡 묵상 보내기"]
hit = [i for i, l in enumerate(lines) if any(l.rstrip(CR).strip().startswith(m) for m in marks)]
assert len(hit) == 4 and hit == list(range(hit[0], hit[0] + 4)), "T4 의 네 줄이 붙어서 하나씩 있어야 한다: %r" % hit
assert lines[hit[0] - 1].rstrip(CR).strip().startswith("'api.github.com':"), "네 줄 바로 위가 api.github.com 줄이 아니다"
del lines[hit[0]:hit[0] + 4]
p.write_bytes(chr(10).join(lines).encode("utf-8"))
print("뺀 줄", len(hit))
PY
```
기대: `뺀 줄 4`.

② 「방침 2항 줄」 표에 더한다(Edit) — 찾을 글:
```text
  'api.push.apple.com': { name: 'Apple 푸시', sends: '알림 등록 정보' },
```
바꿀 글:
```text
  'api.push.apple.com': { name: 'Apple 푸시', sends: '알림 등록 정보' },
  // 💬 카톡으로 묵상 받기(2026-12 · 계획 T23) — 켜신 분의 카카오 권한 토큰으로 그날의 묵상 카드를 보낸다(이름 · 소속은 넣지 않음) · 방침 2항 「카카오(카톡으로 묵상 받기)」 줄
  'kauth.kakao.com': { name: '카톡으로 묵상 받기', sends: '그날의 묵상' },
  'kapi.kakao.com': { name: '카톡으로 묵상 받기', sends: '그날의 묵상' },
```

- [ ] **Step 11: `자료/store/README.md` — 플레이 판단 한 줄 · 아이폰 담당자 확인 한 줄(Edit 두 번)**

S1 · 플레이 5절 판단 줄들 끝(헌금내역조회동의서 줄 다음) — 찾을 글:
```text
`privacy/` 1·3·4·5항 · 앱 안 두 곳과 같은 말이다(`tests/offering-consent-privacy.test.cjs`).
```
바꿀 글:
```text
`privacy/` 1·3·4·5항 · 앱 안 두 곳과 같은 말이다(`tests/offering-consent-privacy.test.cjs`).
- **2026-12 카톡으로 묵상 받기:** 켜신 분의 **카카오 회원번호**를 계정에 묶어 저장한다 → 「개인 정보 → 사용자 ID」(이미 신고 · 서버가 매기는 계정 번호와 같은 범주)로 본다 · 메시지를 보내는 권한 토큰은 카카오가 준 인증 값이라 따로 신고할 칸이 없다 · 카카오로 가는 묵상 카드는 성도님 데이터가 아니다(2026-11-05 카카오톡 공유 때와 같은 판단) → **콘솔은 바꾸지 않았다**(판단 · 다음 제출 때 콘솔 칸 이름으로 다시 볼 것). `privacy/` 1·2·3·4·5·6항(+ 지워지는 것 표) · 앱 안 두 곳과 같은 말이다(`tests/kakao-memo-privacy.test.cjs`). 아이폰은 아래 「4. App Privacy」 ⚠️ 끝 줄.
```

S2 · 아이폰 App Privacy ⚠️ 목록 끝 — 찾을 글:
```text
없으면 더한 뒤 이 표의 답 · 근거 칸도 고친다 — 확인 필요
```
바꿀 글:
```text
없으면 더한 뒤 이 표의 답 · 근거 칸도 고친다 — 확인 필요

⚠️ **2026-12 카톡으로 묵상 받기 — 다음 아이폰 판을 제출할 때 볼 것(담당자 확인):**
- 위 표에 **「식별자 → 사용자 ID」 줄이 없다**(플레이 5절은 「사용자 ID — 서버가 매기는 계정 번호」로 이미 신고). 카톡으로 묵상 받기는 켜신 분의 **카카오 회원번호**도 계정에 묶어 둔다. App Store Connect 「App Privacy」에 「User ID」(목적: 앱 기능 · 사용자와 연결됨 · 추적 아님)가 있는지 보고, 없으면 더한 뒤 이 표에 줄을 더한다 — 확인 필요. 묵상 카드는 성도님 데이터가 아니다(2026-11-05 카카오톡 공유 때와 같은 판단).
```

- [ ] **Step 12: 시험 통과 · 이웃 시험 · preflight 등록**

```bash
cd C:/Projects/v2-wt/kakao-memo
node --test tests/kakao-memo-privacy.test.cjs 2>&1 | grep -E "^# (pass|fail)"
node --test tests/store-review.test.cjs tests/offering-consent-privacy.test.cjs tests/pt-privacy.test.cjs tests/kakao-memo-front.test.cjs 2>&1 | grep -E "^# (pass|fail)"
```
기대: `# pass 8` · `# fail 0` / 이웃 `# fail 0`(store-review 의 「개인정보 2항」 시험이 이제 2항 「카톡으로 묵상 받기」 줄에서 「그날의 묵상」을 찾는다).

`tools/preflight.py` Edit — 찾을 글(T17 이 넣은 줄 · 없으면 `grep -n "PURE_TESTS +=" tools/preflight.py | tail -1` 의 줄 뒤):
```text
PURE_TESTS += ["tests/kakao-memo-front.test.cjs"]
```
바꿀 글:
```text
PURE_TESTS += ["tests/kakao-memo-front.test.cjs"]
# 💬 카톡으로 묵상 받기 — 개인정보 안내 세 자리(privacy/ · renderPrivacyInfo · renderHelp 🔒)가 같은 말 · 스토어 바깥 주소 표(2026-12 · 계획 T23)
PURE_TESTS += ["tests/kakao-memo-privacy.test.cjs"]
```
```bash
cd C:/Projects/v2-wt/kakao-memo
python tools/preflight.py 2>&1 | tail -4
```
기대: 「모두 통과」.

- [ ] **Step 13: 한 커밋(경로를 하나씩 · 다음 응답에서)**

```bash
cd C:/Projects/v2-wt/kakao-memo
git status --short
git diff --stat
git add -- privacy/index.html
git add -- app.js
git add -- tests/kakao-memo-privacy.test.cjs
git add -- tests/store-review.test.cjs
git add -- tools/preflight.py
git add -- "자료/store/README.md"
git diff --cached --stat
git commit -m "docs(privacy): 카톡으로 묵상 받기 — 개인정보 안내 세 자리(1·2·3·4·5·6항 · 앱 안 두 곳) · 대조 시험 · 스토어 판단 줄

모으는 것 다섯(카카오 회원번호 · 암호화한 권한 토큰 · 연결한 때 · 보낸 날 · 끊긴 때와 까닭) · 2항 카카오 줄 ·
앱에서 끄기 먼저 · 카카오 쪽 거두기 · 두 달 안에 저절로 지움 · 이미 보낸 메시지는 남음 ·
6항 보호자 확인을 마친 어린이도 쓰고, 카카오 항목이 든 안내 전에 확인을 마친 어린이는
보호자 확인을 한 번 더 받은 뒤에 켬(친구 12-24 (가) · T20c 보호자 확인 판) · 보호자가 끄거나 지울 수 있음 ·
앱은 나이를 묻지 않으니 다른 소속으로 로그인한 만 14세 미만 어린이도 보호자와 함께(친구 12-24 밤 「가」(만 14세)).
로그인 화면 요약 글에 「카톡으로 묵상 받기」(보호자 체크가 읽는 「위 안내」에 카카오 항목이 들게).
store-review 바깥 주소 표: kauth · kapi 를 방침 2항 줄로 옮김.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD | tail -8
```
기대: 여섯 파일만(`app.js` 의 차이는 `renderPrivacyInfo` 네 자리 · 로그인 화면 요약 글 한 줄 · `renderHelp` 한 줄뿐 — `git diff --cached -U0 -- app.js | grep -c '^+'` 가 열 남짓). 푸시는 T24(심사 중이면 Step 1 의 차례).

---

## Task 24: 운영 반영(문 닫힘) — SQL 표 먼저 · 화면 · 방침 푸시 · api · 시크릿 · 크론 · 보안 점검 · 문서

> ⚠️ **T23 고침 2(검토 · 2026-12-24) 뒤 바뀐 것 — 어린 부서 보호자 확인 기준 시각(since)의 차례를 못 박는다**(12-25 최종 검토 고침 C 가 브리프 사본 머리에서 이 절 머리로 옮기고, since 를 못 쓸 때의 규칙을 지금 코드대로 `closed` 로 고침). 이 Task 의 since 셈은 어디서나 **「라이브에서 확인한 때 + 6시간 뒤 첫 정시(KST)」**다(Step 10b ① 의 셈 줄).
> 1. **Step 8** — `privacy/index.html` 꼬리 「마지막 수정: …」이 푸시하는 날(KST — Step 8 의 python 한 줄 · ⚠️ 이 PC Git Bash 는 시간대 파일이 없어 `TZ=Asia/Seoul date` 가 UTC 날을 준다 — 쓰지 않는다)과 다르면 그 날로 고쳐 bump 커밋에 `git add -- privacy/index.html` 로 함께 싣는다(보호자가 보는 날짜 = 카카오 항목이 운영에 나간 날 · 시험 ② 는 ≥ 20261224 라 통과 · 명령은 Step 8 본문).
> 2. **Step 9 · 10** — 방침 · app.js 를 푸시하고 Pages 배포와 「이번 판 표식」을 라이브에서 확인한다.
> 3. **Step 10b** — since = 확인한 때 + 6시간 뒤 첫 정시(KST `+09:00`). 여유를 두는 까닭: `sw.js` 는 네트워크 먼저라 새로 여는 창은 곧바로 새 판이지만, 푸시 전부터 열려 있던 창은 다시 열 때까지 옛 app.js(카카오 항목 없는 안내)라 그 창에서 받은 보호자 확인을 새 확인으로 치면 6항 문장이 거짓이 된다. 미래 since 는 안전하다(그동안 어린 부서는 확인 기록과 상관없이 `closed` 로 닫힘 — `kakao-memo.ts` `kmFront` 의 `kmSinceReady` · T23 고침 3 F1 · 문도 닫혀 있다). ⚠️ 앞으로 당기지 않는다 — `tests/kakao-memo-privacy.test.cjs` ⑧ 이 2026-12-24 KST 앞을 막는다.
> 4. **Step 10b ⑥ · Step 11** — 그 since 가 든 트리로 개발 · 운영 api 를 올린다.
> 5. **T25 Step 1b** 가 since 가 채워져 있고 **지금보다 앞**인 것을 본 뒤에야 🧪 문을 연다. since 가 빈 값 · 시각 아님 · 미래인 동안에는 어린 부서 🧪 에게 문을 열지 않는다 — 그동안은 보호자 확인을 마친 어린이도 켜기를 누르면 「지금은 연결할 수 없어요」(서버 `closed` → `js/kakao-memo.js` `KM_ERR.closed` · 화면은 문 캐시를 새로 받는다 `refreshKakaoMemoOpen`)를 보고, 매일 회차는 그런 어린이 줄을 철회 + 삭제한다(모으는 것은 없음). `guardian`(「보호자(부모님) 확인을 마친 뒤에 쓸 수 있어요」)은 since 를 쓸 수 있는데 확인이 아예 없을 때 · kmFinish 에 옛 확인만 올 때뿐이다.

**왜:** 스펙 2단계 앞부분 · CLAUDE.md 「배포 순서」 — 새 표 + 새 액션은 **표 먼저**. `tools/deploy-fn.py api --prod` 는 작업 트리가 `origin/main` 과 같아야만 올리므로 차례는 **문서 커밋 → origin/main 합치기 → 운영 SQL(표 · 합치기) → 공개 키로 찌르기 → bump · 푸시(문 닫힘) → 라이브 표식(방침 포함) → **since 채우기(`KM_GUARDIAN_SINCE` · 커밋 · 바로 푸시 · 개발 api — Step 10b)** → api 운영 배포 → 운영 암호화 키 · 시크릿 → 크론 → 스모크 · 보안 점검**이다. 문은 이 Task 내내 **닫혀 있다**(문 값 없음 = 닫힘 — 성도님 화면에는 아무것도 안 보이고, 크론은 `state:closed` 한 줄만 남긴다).

**Files:**
- Create: `docs/notes/kakao-memo.md`
- Modify: `docs/notes/README.md`(색인 한 줄) · `CLAUDE.md`(「⚠️ 가 걸린 자리」 한 줄 — 「스펙과 다른 점」 19) · `docs/notes/backend-api.md`(액션 · 표 · 시크릿 · 기계 호출자) · `docs/backlog.md`(6장 한 줄)
- Modify(도구가): `python tools/bump.py` 가 고치는 판 번호 · `?v=` · `APP_BUILD`
- Modify(Step 10b): `supabase/functions/api/kakao-memo.ts`(`KM_GUARDIAN_SINCE` 한 줄) · `tests/kakao-memo-api.test.cjs` · `tests/kakao-memo-daily.test.cjs` · `tests/kakao-memo-pure.test.cjs`(「since 가 비면」 단언을 운영 상수와 떼기 · ⑦ 은 채운 꼴을 본다 — since 한 줄만 바꾸면 이 시험들이 깨져 preflight 가 푸시를 막는다)
- 이 PC · 커밋 안 됨: `.env` 에 `KAKAO_MEMO_ENC_KEY_PROD`(Claude 가 만듦 · 값 안 찍음) · `$SP/km-enc-key.py` · `$SP/kakao_memo_cron.prod.sql`(주소 자리표를 채운 사본) · `$SP/km-pushlog.sql`

**Interfaces:**
- Consumes: 가지 `feat/kakao-memo`(T1~T23) · `$SP/supa-prod`(users 사백 넘음) · `supabase/kakao_memo.sql` · `supabase/member_merge.sql` · `supabase/kakao_memo_cron.sql`(자리표 `YOUR_API_URL` · 크론 `kakao-memo-5` `'0 20 * * *'` · `kakao-memo-5b` `'20 20 * * *'` · Vault `edu_remind_service_key`) · `$SP/km-secrets.py`(T21) · `.env` `KAKAO_MEMO_REST_KEY_PROD` · `KAKAO_MEMO_CLIENT_SECRET_PROD`(👤 T21) · `tests/kakao-memo-smoke.sh prod` · `tests/smoke-readonly.sh` · `C:/Projects/church-admin/supabase/sql/check-authenticated-exposure.sql` · `tools/security-check.py --only AE` · `tools/sql-applied.py` · `$SP/km-stage0.md` · `$SP/km-gates.md`.
- Produces: 운영 DB `kakao_memo_links`(칸 `guardian_ok_at` 포함) · `kakao_memo_claim` · `kakao_memo_link`(여섯 인자 `(uuid, bigint, text, text, smallint, timestamptz)` · 옛 다섯 인자 꼴 없음) · `kakao_memo_cleanup` · 합치기 갱신 · main 과 운영 · 개발 api 의 `KM_GUARDIAN_SINCE`(Step 10b — 카카오 항목이 든 방침을 라이브에서 확인한 때 + 6시간 뒤 첫 정시 · KST) · `$SP/km-gates.md` 끝 「운영 api since 반영: <since> · <커밋 해시>」 줄(Step 11 — 방침을 미뤘으면 Step 10b ⑦ · T25 Step 1b 가 본다) · 운영 화면(문 닫힘) · 방침(T23 이 들어갔으면) · 운영 api km 액션 여섯 · 운영 시크릿 **다섯**(`KAKAO_MEMO_REST_KEY` · `KAKAO_MEMO_CLIENT_SECRET` · `KAKAO_MEMO_REDIRECT` · `KAKAO_MEMO_ENC_KEY` · `KAKAO_MEMO_KEY_VER` — `KAKAO_MEMO_ENC_KEY_PREV` 는 키를 바꿀 때만) · 크론 둘 · `docs/notes/kakao-memo.md` 와 색인 · push_log `kakao-daily` `state:closed`(다음 날 아침).

- [ ] **Step 1: 친구에게 알리고 시작한다(기다리지 않는다 — 메모리 `deploy-and-commit-autonomously` · 단 심사 질문의 답은 Step 8 전에 받는다)**

친구에게 한글로: 「카톡 묵상을 **문을 닫은 채** 운영에 올립니다 — 운영 DB 에 표 하나와 함수 셋(되돌릴 수 없음 · 비어 있는 새 표라 기존 기록에는 영향 없음), 화면(성도님께는 아무것도 안 보임), api, 시크릿, 새벽 크론 둘(문이 닫혀 있으니 「닫힘」 한 줄만 남김). T23 방침이 들어갔으면 방침도 함께 나가고, 방침이 운영에 보인 것을 확인한 때 + 6시간 뒤 첫 정시를 어린 부서 보호자 확인의 기준 시각으로 적어 한 번 더 푸시합니다(화면은 안 바뀜). 지금 플레이 · 앱스토어에 심사 중인 판이 있나요? 있으면 방침이 든 푸시를 심사 뒤로 미룹니다.」
기대: 심사 질문의 답 — 「없음」이면 그대로 간다. 「있음」(또는 답이 아직 없음)이면 Step 1~7(문서 · 합치기 · 운영 SQL · 찌르기)까지만 하고 **Step 8(bump · 푸시) 앞에서 멈춘다** → 컨트롤러에게(방침이 든 커밋을 심사 뒤로 미루는 길을 정한다 · 메모리 `no-policy-changes-during-play-review` — 심사 중에는 방침에 새 문장을 올리지 않는다 · T23 Step 1 의 답은 12-24 것이다).

- [ ] **Step 2: `docs/notes/kakao-memo.md` 를 Write 도구로 만든다**

「0단계 결과」 · 「관문 결과」 절에는 `$SP/km-stage0.md` · `$SP/km-gates.md` 의 표를 **결과 칸 그대로** 옮긴다(값 · 키는 원래 없다).

````markdown
# 💬 카톡으로 묵상 받기 (2026-12 · 문 `kakaoMemoOpen`)

> 한 줄: 켜신 분께 **묵상이 준비된 날 새벽 5시 무렵** 「오늘의 묵상」 카드(그날 묵상 그림 · 묵상 제목 · 오늘의 질문(없는 날은 묵상 글 앞부분) · 「묵상 펴 보기」)를 그분 카카오톡 **「나와의 채팅」**에 놓는다. 알림 소리는 나지 않는다(「알림」이라 부르지 않는다).
> 설계 `docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md` · 계획 `docs/superpowers/plans/2026-12-24-kakao-memo-daily-meditation.md`.

## ⚠️ 먼저 읽을 것
- ⚠️ **카카오 연결 끊기(`/v1/user/unlink`) · 어드민 키 로그아웃(`/v1/user/logout`)을 절대 부르지 않는다.** 이 기능은 회원 앱 전용 카카오 앱 「성경말씀 암송 (고척교회)」(앱 ID 1639122)에 붙어 있다. 연결 끊기는 그 사람과 이 앱의 연결 전체를 지운다 — 동의 · 회원 앱이 앞으로 쓸 카카오 기능까지. 끄기는 `talk_message` 동의 철회만으로 충분하다. 끄기 · 보호자 확인이 없거나 since 앞뿐인 어린 부서 정리 · 계정 지우기 · 거두는 법은 모두 **`talk_message` 동의 철회(`POST /v2/user/revoke/scopes` · `scopes=["talk_message"]`) + 우리 줄 삭제**다. 순수 시험(`tests/kakao-memo-pure.test.cjs`)이 `kakao-memo.ts` 에 두 주소 글자가 없는지 본다.
- ⚠️ `user_id` · 카카오 토큰(access · refresh) · 카카오 회원번호는 **어떤 응답 · 로그 · push_log 에도** 싣지 않는다. refresh token 은 AES-GCM 암호문으로만 둔다(키는 DB 밖 — api 시크릿 · 원본은 이 PC `.env`).
- ⚠️ 제재 위험을 안고 고른 길이다(친구 2026-12-24 밤 「가」(만 14세)) — 카카오가 「서비스가 보내는 메시지」로 보고 제재하면 **앱 단위**라 이 앱(1639122)의 카카오 기능이 함께 멈춘다 — 📤 카톡 공유도 이 앱 JavaScript 키라면 함께(그 키가 이 앱 것인지는 모름). 교회 어드민 카카오 로그인은 다른 앱이라 상관없다. 통보가 오면 그날 「거두는 법」대로 거두고 친구에게 바로 알린다.
- ⚠️ 어린 부서 보호자 확인의 기준 시각 `KM_GUARDIAN_SINCE`(`kakao-memo.ts` 한 줄)를 **비우거나 앞으로 당기지 않는다** — 비우면 어린 부서가 모두 막히고(`closed` 「지금은 연결할 수 없어요」) 이미 연결한 어린이 줄은 다음 회차가 철회 + 삭제한다 · 앞으로 당기면 카카오 항목이 없던 안내로 받은 확인을 인정하게 된다. api 는 파일 통째로 배포되니 값은 main 에 있어야 한다 → 아래 「어린 부서 보호자 확인(since)」.
- ⚠️ 크론의 쓰기는 모두 **비교 후 바꾸기**(`update … where user_id = $1 and token_iv = $읽은값`) — insert · upsert 금지(끄거나 다시 연결한 줄을 되살리지 않게).
- ⚠️ 개발은 **같은 앱의 개발 REST 키 「카톡 묵상 개발」**(테스트 앱 없음 · 아무 카카오 계정으로 시험 · 회원번호는 운영과 같다) — 동의는 앱 단위라 개발에서 끄면 같은 계정의 운영 받기도 끊긴다(아래 「같은 앱을 개발 · 운영이 함께 쓴다」) · 개발 DB 에는 pg_cron 이 없어 회차는 손으로 부른다.
- 문구(copy-truth): 「카톡 알림」 · 「카카오톡 알림」 · 「알려 드려요」 · 「알려드려요」 · 「내일 새벽 5시부터」 금지 · 「매일」에는 「묵상이 준비된 날」 · 「카카오 연결까지 지워요」 금지 · 「언제든」 금지(끄는 칸은 문 · 연결 상태 · 어린 부서 확인에 따라 안 보일 수 있다 — 최종 검토 고침 B · T26 공지 검사 BAD 목록에도 있다).

## 문
app_config `kakaoMemoOpen` — `"on"` 모두 · `"test"` 🧪 시험 참여자(`ministryTesters`) · 그 밖(없음 · 빈 값 · `"off"` · 읽기 실패 · 명단 읽기 실패)은 **닫힘**. 서버도 같은 문(`closed` · `kakao-memo.ts` `kmGate` · `kmDoor`). `kmStatus` · `kmOff` 는 문과 상관없이 돈다(이미 연결한 분은 문이 닫혀도 끌 수 있게). 문을 닫으면 **그날부터** 회차가 안 보낸다(`state:closed`). 닫는 SQL 은 아래 「거두는 법」 1. 문 값 확인은 `EXPECT_DOOR=closed|test|on bash tests/kakao-memo-smoke.sh prod`(다르면 실패로 센다).
- ⚠️ 문이 닫히면 설정 칸은 **그 기기에 연결 상태 기억(`km-state::`)이 on · broken 인 분께만** 보인다(`kmSlotShown`) — 다른 기기에서 연결한 분은 칸이 안 보여 앱에서 끌 수 없다. 그래서 방침 세 자리가 「설정에 칸이 보이지 않으면 게시판 · 이메일 · 교회 사무실로 『카톡 묵상만 꺼 주세요』」를 약속한다 → 아래 「『카톡 묵상만 꺼 주세요』(운영자)」.

## 어디에 무엇이
| 무엇 | 자리 |
|---|---|
| 표 · 함수 셋 | `supabase/kakao_memo.sql` — `kakao_memo_links`(칸 `guardian_ok_at` = 카톡 판에서 받은 보호자 확인 · 어린 부서만 · `users.guardian_ok_at` 과 따로) · `kakao_memo_claim` · `kakao_memo_link`(여섯 인자 `(uuid, bigint, text, text, smallint, timestamptz)` — 마지막 `p_guardian` 기본 null · 새 줄은 그 값 · 있는 줄은 늦은 것 · 옛 다섯 인자 꼴은 drop) · `kakao_memo_cleanup`(service_role 만 · RLS · revoke) |
| 계정 합치기 | `supabase/member_merge.sql`(네 자리 + 본체 — 둘 다 있으면 남는 쪽 줄(보낸 날 · 카톡 판 보호자 확인 `guardian_ok_at` 은 늦은 것) · 한쪽만이면 옮기되 끊김(`token`) — 토큰 AAD 가 `user_id` 에 묶여 옮긴 암호문은 풀리지 않는다 · 성도님은 「다시 연결」) |
| 크론(운영 전용) | `supabase/kakao_memo_cron.sql` — `kakao-memo-5`(KST 05:00 · `run:"a"`) · `kakao-memo-5b`(05:20 · `run:"b"`) · Vault `edu_remind_service_key` |
| 서버 | `supabase/functions/api/kakao-memo.ts`(순수 구간 + 처리 구간 · 보호자 확인 기준 시각 `KM_GUARDIAN_SINCE`) · `index.ts` 이음(case 여섯 · 감싸개 둘 · `KM_DEPS` · `PUBLIC_CONFIG_KEYS` · `FEATURES` `meditation-kakao` · monitor 점검) |
| 화면 | `app.js`(문 캐시 · 상태 캐시 `km-state::` · 자리 셋: 묵상 창 `#med-km` · 설정 `#km-setting` · 첫 화면 띠 `#km-nudge` — 12-24 숨김: 묵상 창 · 첫 화면 띠는 `KM_ENTRY_MED` · `KM_ENTRY_HOME` = false · 보이는 자리는 설정 하나) · `js/kakao-memo.js`(연결 판 · 끄기 확인 판 · 보호자 확인 판(`guardian-renew`) · 지연 싣기) · 콜백 `kakao/index.html` + `kakao/kakao.js` · 딥링크 `?w=kmed` |
| 시험 | `tests/kakao-memo-*.test.cjs`(PURE_TESTS) · `tests/kakao-memo-smoke.sh [dev|prod]`(읽기만 · `EXPECT_DOOR=closed|test|on` 을 주면 문 값도 단언) · 개발 SQL `supabase/tests/kakao_memo_rules.dev.sql` · `supabase/tests/member_merge_kakao.dev.sql` |
| 개인정보 | `privacy/` 1·2·3·4·5·6항(+ 지워지는 것 표) · `renderPrivacyInfo` · `renderHelp` 🔒 — 대조 `tests/kakao-memo-privacy.test.cjs`(GATE = 관문 결과) |
| 발송 이력 | push_log `mode = 'kakao-daily'` · note `run:a · state:ran · cleaned:0 · broken:0 · temp:0 · unknown:0 · other:0 · guardian:0 · changed:0 · savefail:0 · remaining:0`(+ 있을 때만 `system:{코드}` · `breaker:1` · `cleanfail:1` · `decrypt:N` · `undec:N` · `budget:1` · `othercode:` — `kmRunNote`) · ⚠️ `pushHistory`(교회 어드민 「📣 알림 현황」 발송 이력도 이 액션을 거친다)는 `kakao-daily` 줄을 **뺀다**(최종 검토 고침 A server-8 — mode 가 빈 옛 줄은 그대로) → 회차는 아래 「주마다 보는 법」의 운영 SQL 과 monitor 로 본다 |

## 액션
`kmStatus {user_id}` → `{link:"on"|"off"|"broken"}` · `kmStart {user_id, env, guardian}` → `{url}`(문 → 어린 부서 보호자 확인 → 확인 번호 · 어린 부서 + since 를 못 씀(빈 값 · 시각 아님 · 지금보다 뒤 — `kmSinceReady`) = 확인 기록과 상관없이 `closed`(「지금은 연결할 수 없어요」 · T23 고침 3 F1) / since 를 쓸 수 있을 때 `guardian` = 확인이 아예 없음 / `guardian-renew` = since 앞의 옛 확인뿐 → 화면이 보호자 확인 판 → `guardian:true` 로 한 번 더 — 아래 「어린 부서 보호자 확인(since)」) · `kmFinish {code, state, error}` → `{env, welcome}`(콜백 페이지가 부름 · 어린 부서 판정은 kmStart 와 같고(since 를 못 쓰면 `closed`) 다시 받기 갈래가 없어 g 없는 옛 확인은 `guardian` · state 의 `g` 를 `kakao_memo_link` 의 `p_guardian` 으로 · 같은 카카오가 다른 계정의 **끊긴** 줄에 있으면 그 줄을 지우고 받는다 — 끊기지 않은 줄일 때만 `linked-elsewhere` · 최종 검토 고침 A server-4) · `kmOff {user_id}` → `{ok:true}`(철회 + 줄 삭제) · `internalKakaoMemoDaily {run}` · `internalKakaoMemoPurge {user_id}|{all:true}` → `{removed, revoked, remaining}`(내부 둘은 헤더 `x-internal-key` = 서비스 키 · `{user_id}` 는 계정 지우기 전과 「카톡 묵상만 꺼 주세요」 요청 — 계정 삭제 아님). 오류 코드 · 화면 문구는 설계 「결과 · 오류 → 화면 문구」. `pushHistory` 는 push_log `kakao-daily` 줄을 뺀다(위 「발송 이력」).

## 어린 부서 보호자 확인(since)
- **since** = `kakao-memo.ts` 의 `KM_GUARDIAN_SINCE`(KST `+09:00` ISO 시각 · 값은 코드를 본다) — 카카오 회원번호 · 토큰 보관이 적힌 방침(6항 · 앱 안 안내)을 라이브에서 확인한 때 **+ 6시간 뒤 첫 정시**(T24 Step 10b 가 채움 · 푸시 전부터 열려 있던 옛 창이 옛 안내로 받은 확인을 새 확인으로 치지 않게 여유를 둔다). 그보다 앞의 보호자 확인은 카카오 항목이 없던 안내로 받은 것이라 카톡 묵상에는 인정하지 않는다(친구 2026-12-24 「한 번 더 받기」).
- 판정: 어린 부서(needsGuardian)는 `users.guardian_ok_at`(앱 전체 확인 · 로그인 때 체크) · `kakao_memo_links.guardian_ok_at`(카톡 판 확인) · state 의 `g`(kmStart → kmFinish 사이) 가운데 **가장 늦은 것이 since 와 같거나 뒤**여야 통과. kmStart · kmFinish · 매일 회차가 같은 판정이다.
- **since 를 못 쓰면(빈 값 · 시각 아님 · 지금보다 뒤 — `kmSinceReady`) 어린 부서는 확인 기록과 상관없이 모두 막힌다** — kmStart · kmFinish 모두 `closed`(「지금은 연결할 수 없어요」 · 판을 띄우지 않음 · 줄을 읽지 않음 · T23 고침 3 F1 — 「보호자 확인을 마친 뒤에」는 이미 확인을 마친 어린이에게 거짓이라 쓰지 않는다) · 매일 회차는 철회 + 삭제(모름은 닫힘). since ≤ 지금이면: 확인이 아예 없는 어린이는 `guardian`(「보호자(부모님) 확인을 마친 뒤에 쓸 수 있어요」 — 이 판은 앱 전체 보호자 확인을 대신하지 않는다) · 옛 확인뿐이면 kmStart 가 `guardian-renew` → 화면이 보호자 확인 판(「💬 보호자(부모님) 확인」)을 띄운다 → 「보호자(부모님)가 확인했어요」 → 확인 번호 → kmStart `guardian:true` → state 에 `g` → 카카오 동의 → kmFinish → `kakao_memo_link(…, p_guardian)` → 그 사람 줄의 `guardian_ok_at`. 「닫기」면 아무것도 쓰지 않고, 확인 번호를 통과하기 전에도 아무것도 쓰지 않는다.
- 보호자 확인 판 글은 `js/kakao-memo.js` 의 `kmGuardianHtml`(보관하는 것 · 보관 기간 · 「확인하지 않으셔도 다른 기능은 그대로」 · 📄 전체 안내 링크 — 최종 검토 고침 B front-6) · 어린 부서는 서버가 동의 주소를 준 뒤에만 카카오 SDK 를 받는다(`kmKid` — 고침 B privacy-2).
- `users` 는 **읽기만**(친구 원칙 「새 시스템은 기존 것을 손대지 않는다」) — 카톡 판에서 받은 확인은 `kakao_memo_links.guardian_ok_at` 에만 적는다.
- 끄면(kmOff · 줄 삭제) 카톡 판 확인도 **함께 지워진다** — 옛 확인뿐인 어린이가 다시 켜면 판이 다시 뜬다.
- 매일 회차: 막힌 어린이 줄은 `talk_message` 철회 + 줄 삭제(push_log note `guardian:N`).
- 입구(`kmVisible` · app.js): 어린 부서는 앱 전체 보호자 확인(`guardianOk`)이 있어야 입구가 보인다 — 옛 확인 어린이는 입구가 보이고 누르면 판이 뜬다 · 확인 전 어린이는 입구가 안 보인다.
- ⚠️ **since 를 앞으로 당기지 말 것**(그 사이 확인한 어린이는 카카오 항목 없는 안내를 읽었다) · 비우지 말 것(위 「먼저 읽을 것」). 문(`kakaoMemoOpen`)을 열 때는 since ≤ 지금이어야 다시 받기 판이 뜬다.
- 방침의 카카오 부분을 크게 바꾸면, 바뀐 방침을 라이브에서 확인한 때 + 6시간 뒤 첫 정시로 since 를 **뒤로 밀어** 모두에게 보호자 확인을 다시 받을 수 있다. ⚠️ 그때 확인이 새 since 앞뿐인 **이미 연결한 어린이 줄은 다음 회차가 철회 + 삭제한다**(다시 켜면 판) · 새 since 가 지나기 전까지 어린 부서는 켜기를 누르면 `closed`(「지금은 연결할 수 없어요」)다 — 미는 것은 친구 뜻을 먼저 여쭌 뒤에.

## 카카오 앱 — 「성경말씀 암송 (고척교회)」(앱 ID 1639122)
- 회원 앱 전용 · 회사명 고척교회 · 대표 도메인 `https://gocheok.onlybible.kr` · **비즈 앱 아님**(전환하지 않음) · Supabase Auth 가 쓰지 않는다. 동의 화면 · 카카오톡 「연결된 서비스 관리」에 보이는 이름이 이것이다(방침 세 자리의 『』 이름도).
- 교회 어드민 카카오 로그인(앱 1589758 「고척교회 관리」 · Supabase Auth)은 **다른 앱**이다 — 손대지 않는다 · 이 기능과 상관없다.
- 운영 = 이 앱의 REST 키 **「카톡 묵상」**(리다이렉트 `https://gocheok.onlybible.kr/kakao/` 하나 · 시크릿 ON · 허용 IP 비움 · `.env` `_PROD` 두 줄).
- 개발 = 같은 앱의 두 번째 REST 키 **「카톡 묵상 개발」**(리다이렉트 `http://localhost:8765/kakao/` · 시크릿 ON · 허용 IP 비움 · `.env` `_DEV` 두 줄). **테스트 앱은 없다** — 카카오가 「비즈 앱으로 전환 후 테스트 앱 생성」만 허락한다. 멤버 초대도 필요 없다(아무 카카오 계정으로 시험).
- 웹 도메인(앱 › 제품 링크 관리) `https://gocheok.onlybible.kr` 「기본」 — KM_SITE(운영 주소)가 개발 카드에도 맞다.
- `talk_message` 는 **[이용 중 동의]**(목적 「매일 새벽 오늘의 묵상을 회원님의 카카오톡 『나와의 채팅』으로 보내기 위해」) · 닉네임 · 프로필 사진 「사용 안 함」.
- 📤 카톡 공유가 쓰는 JavaScript 키가 이 앱 것인지는 **모름**(키 화면을 열지 않음). 어느 쪽이든 `talk_message` 철회는 공유(로그인 없음)에 영향이 없다.
- 오너는 친구 개인 계정 — 교회 명의로 옮길 때는 교회 카카오계정을 멤버로 넣고 Owner 로 바꾼다.

### ⚠️ 같은 앱을 개발 · 운영이 함께 쓴다
- 동의는 키가 아니라 **앱 단위**다 — 개발에서 끄기(`kmOff` = `talk_message` 철회)를 하면 같은 카카오 계정의 **운영 받기도 끊긴다**(운영 회차가 scope 로 끊김 → 다시 연결 안내). 운영을 연 뒤 개발 시험은 **운영에 묶이지 않은 계정**으로 한다.
- 카카오 회원번호도 개발 · 운영이 같다. 개발 DB · 운영 DB 는 따로라 섞이지 않는다.
- 개발 시험 메시지도 진짜 앱 이름 「성경말씀 암송 (고척교회)」로 온다.

## 시크릿 · 키
- api 시크릿(개발 · 운영 따로): `KAKAO_MEMO_REST_KEY` · `KAKAO_MEMO_CLIENT_SECRET` · `KAKAO_MEMO_REDIRECT` · `KAKAO_MEMO_ENC_KEY`(32바이트 무작위 base64) · `KAKAO_MEMO_KEY_VER`(지금 `1`) · 선택 `KAKAO_MEMO_ENC_KEY_PREV`.
- 원본은 이 PC `C:/Projects/bible-memorize-church-app-v2/.env` — `KAKAO_MEMO_REST_KEY_PROD/_DEV` · `KAKAO_MEMO_CLIENT_SECRET_PROD/_DEV`(친구) · `KAKAO_MEMO_ENC_KEY_PROD/_DEV`(Claude 가 만듦). ⚠️ **암호화 키를 잃으면 모든 연결을 다시 받아야 한다**(한 판이 통째로 안 풀리면 회차는 그 줄들을 건너뛰기만 한다 — `system:decrypt` · `undec:N` · 토큰 그대로 · 키를 되찾으면 이어진다. 같은 판의 다른 줄이 더 많이 풀릴 때만 못 푼 줄을 끊김 `decrypt` 로 적는다) → `.env` 를 친구가 따로 보관한다.
- ⚠️ `KAKAO_MEMO_ENC_KEY` 를 바꾸면 **`KAKAO_MEMO_KEY_VER` 도 함께 올리고** 옛 키를 `KAKAO_MEMO_ENC_KEY_PREV` 에 둔다(아래 절) — 판은 그대로 키만 바꾸면 그 뒤 연결한 분만 받고 나머지는 매일 건너뛴다.
- ⚠️ `KAKAO_MEMO_ENC_KEY_PREV` 는 **옛 판 줄이 0 이 될 때까지** 둔다(판을 바꾼 뒤 늦어도 61일 — 그동안 한 번도 못 보낸 옛 판 줄은 60일 정리가 지운다). PREV 는 **한 판 앞만** 푼다(`kmRawFor` — 지금 판이 아니면 모두 PREV 키) — 키를 **다시** 바꾸거나 PREV 를 지우기 전에 옛 판 줄을 센다(`select key_ver, count(*) from public.kakao_memo_links group by 1` — 지금 판 아닌 줄이 0 이어야 한다). 남아 있으면 그 줄은 풀 수 없어 매일 건너뛴다(`system:decrypt` · `undec:N` 경보 · 끊김으로 적지 않고 토큰 그대로 — 같은 판에 풀리는 줄이 없으니 차단기가 끊김을 막는다 · PREV 를 되돌리면 이어진다 · 되돌리지 않으면 60일 정리가 지운다).
- 넣는 길: `python <스크래치>/km-secrets.py <ref> KAKAO_MEMO_REST_KEY=KAKAO_MEMO_REST_KEY_PROD …`(값은 그 명령 안에서만 · 이름만 찍는다 — 도우미 글은 계획 T21 Step 5). Supabase CLI 로 값을 명령줄에 쓰지 않는다.

### 암호화 키 바꾸기(KEY_VER 2)
1. `.env` 에서 지금 `KAKAO_MEMO_ENC_KEY_PROD` 줄의 **이름만** `KAKAO_MEMO_ENC_KEY_PROD_V1` 로 바꾼다(값은 그대로 · 친구 또는 값을 찍지 않는 스크립트).
2. `python <스크래치>/km-enc-key.py PROD` 로 새 `KAKAO_MEMO_ENC_KEY_PROD` 를 만든다(계획 T24 Step 12).
3. `km-secrets.py xnomlgydifiqiybervtf KAKAO_MEMO_ENC_KEY=KAKAO_MEMO_ENC_KEY_PROD KAKAO_MEMO_ENC_KEY_PREV=KAKAO_MEMO_ENC_KEY_PROD_V1 KAKAO_MEMO_KEY_VER=@2`.
4. 옛 판 줄은 그 줄을 처리하는 회차가 새 판으로 다시 암호화해 저장한다(보내기 전) — `select key_ver, count(*) from public.kakao_memo_links group by 1` 로 본다. 🧪 명단 밖 · 문 닫힘 등으로 잡히지 않는 줄은 옛 판으로 남다가 60일 정리가 지운다(판을 바꾼 뒤 늦어도 61일).
5. 옛 판 줄이 0 이 되면(그 전에는 안 된다 — 위 ⚠️) `supabase secrets unset KAKAO_MEMO_ENC_KEY_PREV --project-ref xnomlgydifiqiybervtf` · `.env` 의 `_V1` 줄을 지운다. 판 3 으로 또 바꿀 때도 먼저 이 수가 0 인지 본다(PREV 는 한 판 앞만).

### 카카오 클라이언트 시크릿 바꾸기(차례 · 바꿀 곳)
- 운영 키 「카톡 묵상」의 시크릿을 바꿀 곳은 **운영 api 한 곳**: ① 문 닫기(`"off"`) ② 👤 콘솔에서 「카톡 묵상」 키의 클라이언트 시크릿 **끄기** ③ 👤 재발급 ④ 👤 `.env` `KAKAO_MEMO_CLIENT_SECRET_PROD` 갱신 → `km-secrets.py xnomlgydifiqiybervtf KAKAO_MEMO_CLIENT_SECRET=KAKAO_MEMO_CLIENT_SECRET_PROD`(서비스 적용) ⑤ 👤 시크릿 **켜기** ⑥ 문 되돌리기 — 카카오 문서 차례(끄기 → 재발급 → 서비스 적용 → 켜기). ⚠️ **옛 시크릿은 복구되지 않는다**(재발급하면 되돌릴 수 없다). 시크릿 오류(`invalid_client`)는 시스템 오류라 그동안 토큰을 지우지 않는다(차단기 · 회차 멈춤).
- 개발 키 「카톡 묵상 개발」의 시크릿은 개발 api 한 곳(`…_DEV` · `ktpwthwqzgcqcrmsafdo`).

## 끊김 되살리기(시스템 탓으로 잘못 끊긴 줄)
회차가 카카오 장애 · 우리 버그로 많은 줄을 `broken_at` 으로 잘못 표시했을 때(**7일 안에** — 7일이 지나면 정리가 줄째 지운다). 운영 SQL 을 파일로 만들어 `-f` 로(두 시각은 그 회차 앞뒤로 바꾼다):
```sql
-- 끊김 되살리기 — 그 회차가 끊김으로 적은 줄만(시각 창 안) · 토큰은 그대로라 다음 회차가 다시 보낸다
update public.kakao_memo_links
   set broken_at = null, broken_reason = null, claimed_at = null, updated_at = now()
 where broken_at between timestamptz '2027-01-05 05:00:00+09' and timestamptz '2027-01-05 05:40:00+09';
select count(*) as revived from public.kakao_memo_links where broken_at is null and updated_at > now() - interval '1 minute';
```
풀 수 없어 끊김(`decrypt`)으로 적힌 줄(감시 「N줄을 풀 수 없어 끊김으로 표시했습니다」)을 키 · 판 · PREV 를 바로잡은 뒤 되살리기(**7일 안** · 토큰은 그대로라 다음 회차가 다시 보낸다 · 그래도 못 풀면 다음 회차가 다시 적는다):
```sql
update public.kakao_memo_links set broken_at = null, broken_reason = null, claimed_at = null, updated_at = now() where broken_reason = 'decrypt' and broken_at > now() - interval '7 days';
```
⚠️ 성도님이 정말 카카오에서 거두신 줄(scope)도 그 창 안에 섞일 수 있다 — 되살려도 다음 회차가 다시 끊김으로 적을 뿐 메시지는 안 간다.

## 계정 지우기(운영자)
users 줄을 지우기 **전에** 그분의 카카오 메시지 동의를 거둔다(표는 `on delete cascade` 라 줄은 함께 지워지지만 카카오 쪽 동의는 남는다):
`internalKakaoMemoPurge {"user_id":"…"}` 를 운영 api 에 서비스 키(`x-internal-key` — `supabase projects api-keys --project-ref xnomlgydifiqiybervtf --reveal -o json` 의 `type=="secret"`, 그 명령 안에서만)로 부른다 → `{removed:1, revoked:1}`(연결이 없던 분은 `removed:0`). ⚠️ user_id 는 **지금 있는 계정의 것**만 — 계정 합치기로 사라진 옛 user_id 를 넣으면 남은 계정(같은 분)의 연결이 거둬진다(아래 「알려진 한계」). 운영자 삭제 절차가 사는 곳: (T24 Step 15 친구 답).

## 「카톡 묵상만 꺼 주세요」(운영자 — 방침 세 자리가 받는 요청)
방침 5항 · 앱 안 「개인정보 수집·이용 안내」 · 도움말 🔒 가 「설정에 『💬 카톡으로 묵상 받기』 칸이 보이지 않으면 게시판 · 이메일 · 교회 사무실로 『카톡 묵상만 꺼 주세요』라고 말씀해 주세요 — 다른 기록은 지우지 않습니다」를 약속한다(최종 검토 고침 B privacy-1 · 칸은 문이 닫히고 그 기기에 연결 상태 기억이 없으면 숨는다 — 위 「문」).
1. 요청을 가른다 — ⚠️ 이메일은 방침 연락처 링크가 제목을 「기록 삭제 요청」으로 **미리 채운다** → 제목이 아니라 **본문을 읽고** 카톡 묵상만인지(이 절) · 기록 전체인지(계정 · 기록 삭제 절차) 가른다. 모르면 그분께 여쭌다.
2. 그분 user_id(지금 있는 계정의 것 — 합쳐진 옛 id 아님)로 `internalKakaoMemoPurge {"user_id":"…"}` 를 운영 api 에 서비스 키(`x-internal-key` — 「계정 지우기」와 같은 길 · 키는 그 명령 안에서만)로 부른다 → `{removed:1, revoked:1}`(이미 연결이 없으면 `removed:0` — 그래도 「꺼져 있다」가 참). **계정 삭제가 아니다** — users · 암송 · 다른 기록은 그대로다.
3. 처리했다고 답장한다(「카톡으로 묵상 받기를 껐습니다. 교회 서버의 연결 정보를 지웠고, 이미 받으신 메시지는 카톡에 남습니다.」 — 다른 기록은 그대로).

## 알려진 한계(최종 검토 server-5 · server-6 — 그대로 둠)
- 합쳐져 사라진 옛 user_id 로 `internalKakaoMemoPurge {user_id}` 를 부르면, api 첫머리의 계정 합치기 돌림(`user_merges` source → target · `admin*` 아닌 액션 모두)이 남은 계정(같은 분)으로 바꿔 **그 연결을 거둔다**(응답 `removed:1`). 계정 지우기 · 「카톡 묵상만 꺼 주세요」 모두 지금 있는 id 를 쓰니 드물다 — 옛 기록에서 꺼낸 id 를 쓰지 않는다.
- state 는 연결을 시작한 기기 · 브라우저에 묶이지 않는다(15분 안 · SDK · 카카오톡 · 사파리를 오가서 브라우저 저장소로 묶을 수 없다). 남이 자기 계정으로 시작한 카카오 동의 주소를 성도님이 15분 안에 눌러 동의하면 성도님 카카오가 그 사람 계정 줄에 연결될 수 있다 — 피해는 성도님 카톡 「나와의 채팅」에 묵상 카드 · 확인 메시지가 가는 정도다(회원번호 · 토큰은 어떤 응답에도 나오지 않는다 · 성도님은 카카오 「연결된 서비스 관리」에서 메시지 동의를 거두면 끊긴다 · 성도님이 직접 연결하려 하면 `linked-elsewhere`).

## 거두는 법(제재 통보 · 그만둘 때 — 실행은 친구 결정 뒤)
1. 문 닫기(`kakaoMemoOpen` = `"off"` — 서버 `kmDoor` 는 `"on"` · `"test"` 가 아니면 모두 닫힘) — 그날부터 안 보낸다. 운영 SQL 을 파일로 만들어 `-f` 로(스킬 `sql-migrate` 꼴 · 반복 실행 안전 · users 사백 확인):
   ```sql
   -- 운영 전용 — 문을 닫는다(그날부터 안 보낸다 · 이미 연결한 분도 상태 기억이 있는 기기의 설정에서 끌 수 있다)
   do $$ begin
     if (select count(*) from public.users) < 400 then raise exception 'users 가 400 보다 적다 — 운영이 아닐 수 있어 멈춘다'; end if;
   end $$;
   insert into public.app_config(key, value) values ('kakaoMemoOpen', '"off"'::jsonb)
   on conflict (key) do update set value = excluded.value, updated_at = now();
   select key, value from public.app_config where key = 'kakaoMemoOpen';
   ```
   `supabase db query --workdir <운영 link 폴더> --linked -f <그 파일>` → `kakaoMemoOpen | "off"` → `EXPECT_DOOR=closed bash tests/kakao-memo-smoke.sh prod` 의 마지막 줄 `실패 0`.
2. `internalKakaoMemoPurge {"all":true}` — 모두 `talk_message` 동의 철회 → 줄 삭제(20명씩 · `remaining` 이 0 이 될 때까지 다시). ⚠️ 연결 끊기 아님.
3. 크론 둘 내리기 — `select cron.unschedule('kakao-memo-5'); select cron.unschedule('kakao-memo-5b');`(운영).
4. 시크릿 지우기 — `supabase secrets unset KAKAO_MEMO_REST_KEY KAKAO_MEMO_CLIENT_SECRET KAKAO_MEMO_REDIRECT KAKAO_MEMO_ENC_KEY KAKAO_MEMO_KEY_VER --project-ref xnomlgydifiqiybervtf`.
   개발 api 도 같은 다섯을 지운다(`--project-ref ktpwthwqzgcqcrmsafdo`) — 개발 `kakao_memo_links` 에 줄이 남아 있으면 **먼저** 개발 api 에 2번을 부른다(같은 앱이라 개발 줄의 메시지 동의도 앱에 남는다 · 시크릿을 먼저 지우면 철회할 키가 없다).
5. 👤 콘솔: REST 키 「카톡 묵상」 · 「카톡 묵상 개발」만 지우기(다른 키는 손대지 않음) · `talk_message` 를 [사용 안 함]으로.
6. 방침 세 자리에서 문장 걷기 — **같은 커밋에** ⓐ `tests/store-review.test.cjs` 의 `kauth.kakao.com` · `kapi.kakao.com` 두 줄을 `OUTBOUND_IN_POLICY` 에서 `OUTBOUND_NO_MEMBER_DATA` 로 되돌림(까닭 「카톡 묵상 — 문 닫힘 · 시크릿 없음 — 부르지 않음」 · 코드가 그 주소를 그대로 갖고 있어 2항 줄을 찾는 시험이 깨진다) ⓑ `tests/kakao-memo-privacy.test.cjs` 를 `tools/preflight.py` `PURE_TESTS` 에서 빼고 파일을 걷음(세 자리 문장을 찾다 깨진다 · 두 주소가 `OUTBOUND_NO_MEMBER_DATA` 에 없어야 한다고도 본다) → `python tools/preflight.py` 통과 뒤 푸시 → 공지.
7. 📤 카톡 공유가 멈췄는지 친구에게 바로 알린다(같은 앱 JavaScript 키일 수 있다 · 교회 어드민 로그인은 다른 앱이라 해당 없음).

## 담당자 안내(성도님 방침에는 넣지 않는다)
카카오톡 「연결된 서비스 관리」에서 『성경말씀 암송 (고척교회)』를 **연결 끊기** 하면 이 앱 연결 전체가 지워진다(동의 · 회원 앱이 앞으로 쓸 카카오 기능까지) — 카톡 묵상은 다음 회차에 scope · 토큰 오류로 「끊김」 처리되고, 다시 받으려면 앱에서 다시 연결한다. 교회 어드민 카카오 로그인은 다른 앱이라 상관없다. 메시지만 그만 받으려면 앱 설정에서 끄거나 『카카오톡 메시지 전송』 동의만 거둔다.

## 주마다 보는 법
회차 줄은 교회 어드민 「📣 알림 현황」 발송 이력에 **나오지 않는다**(`pushHistory` 가 `kakao-daily` 를 뺀다 — 최종 검토 고침 A server-8). 운영 SQL(읽기만)로 본다:
```sql
select (sent_at at time zone 'Asia/Seoul')::date as day,
       split_part(split_part(note, 'run:', 2), ' ', 1) as run,
       split_part(split_part(note, 'state:', 2), ' ', 1) as state,
       total, sent, failed, ok,
       split_part(split_part(note, 'broken:', 2), ' ', 1) as broken,
       split_part(split_part(note, 'remaining:', 2), ' ', 1) as remaining,
       note
from public.push_log
where mode = 'kakao-daily' and sent_at > now() - interval '7 days'
order by sent_at;
select count(*) as links, count(*) filter (where broken_at is null) as live from public.kakao_memo_links;
```
경보는 monitor(07:12 · `kmMonitorProblems`)가 낸다 — 문이 열려 있고 연결이 있을 때 줄 없음 · `system:` · 차단기(`breaker:1`) · 회차 `state` 가 `no-key` · `tester-read-fail` · 보낸 수 0 · 마지막 줄의 `remaining > 0` 또는 `budget:1` · 끊김이 많음(최소 3 · 30%) · 풀 수 없어 건너뜀(`system:decrypt` · `undec:N`). 문 · 연결 수와 상관없이: 정리 실패(`cleanfail:1`) · 풀 수 없어 끊김(`decrypt:N`). `system:` 코드 가운데 `guardian-del`(어린 부서 줄 지우기 실패) · `broken-write`(끊김 표시 실패) · `sent-write` · `door-read` · `med` · `claim` · `read` · `throw` 는 살필 곳이 DB · api 로그다.

### 경보가 오면
1. **`remaining > 0` · `budget:1`**(시간 한도로 남은 분이 있다 — `budget:1` 은 잡기 고리가 한도로 멈춰 아직 잡지 못한 분이 있을 수 있다는 뜻이고 `remaining` 은 잡힌 분만 센다): 친구께 몇 분께 지금 갈지 먼저 알린 뒤, 운영 api 에 `{"action":"internalKakaoMemoDaily","run":"b"}` 를 서비스 키(`x-internal-key`)로 **한 번** 부른다 — 계획 T22 의 `km-dev-internal.sh` 꼴에서 `REF` 를 운영(`xnomlgydifiqiybervtf`)으로 바꾸고 `$HOME/.church-admin/dev.env` 를 읽는 줄을 지운 사본으로(그 줄이 남으면 개발 서비스 키가 운영 요청 머리에 실린다 · 실패 글의 「개발 api」도 「운영 api」로)(키는 `supabase projects api-keys --project-ref xnomlgydifiqiybervtf --reveal -o json` 의 `type=="secret"` 을 그 셸 안에서만 · 찍지 않는다). 이미 보낸 분은 `sent_on` 으로 건너뛴다. 응답의 `remaining` 이 0 인지 본다 — ⚠️ `remaining` 0 이어도 응답 note 에 `budget:1` 이 있으면 아직 잡지 못한 분이 남았을 수 있다 → 한 번 더 부른다(`budget:1` 이 없을 때까지).
2. **`system:` · 차단기(`breaker:1`)**: 회차가 스스로 멈췄다(카카오 장애 · 시크릿 · DB 쓰기(`guardian-del` · `broken-write` · `sent-write`) 등 — 복호화는 회차를 멈추지 않는다, 아래 줄) — 위 「끊김 되살리기」 절과 카카오 콘솔(「카톡 묵상」 키 · 시크릿 사용 상태) · api 시크릿 · DB · api 로그를 본다. 토큰은 지우지 않았으니 고치면 다음 회차가 잇는다.
   - **「N줄을 풀 수 없어 건너뛰었습니다」**(`system:decrypt` · `undec:N` — 같은 판(key_ver)에서 이번 회차에 푼 줄이 없거나 못 푼 수 ≥ 푼 수 · 끊김으로 적지 않았고 토큰은 그대로 · 회차는 멈추지 않아 다른 분은 받았을 수 있다): 먼저 api 시크릿 `KAKAO_MEMO_ENC_KEY` · `KAKAO_MEMO_KEY_VER` · `KAKAO_MEMO_ENC_KEY_PREV` 를 「암호화 키 바꾸기」 차례대로 바로잡는다 — 되돌리면 다음 회차부터 다시 받는다. 키가 맞다면(최근에 키 · 판을 바꾸지 않았고 그 판의 다른 줄은 받는다) 연결이 적어 차단기가 끊김을 막은 것이다 — 그 줄만 깨졌을 수 있다(계정 합치기 경합) → 그분께 앱에서 끄고 다시 연결해 달라고 부탁한다(경보 글에도 이 갈래가 있다 · 누구인지는 경보에 없다 — 05:20 회차 뒤 운영 SQL(읽기만) `select u.name, l.key_ver, l.claimed_at from public.kakao_memo_links l join public.users u on u.id = l.user_id where l.broken_at is null and l.sent_on is distinct from (now() at time zone 'Asia/Seoul')::date and l.claimed_at > now() - interval '12 hours'` — 일시 오류로 못 받은 분도 섞인다 · 이름은 친구에게만). **「N줄을 풀 수 없어 끊김으로 표시했습니다」**(`decrypt:N`)는 같은 판의 다른 줄은 풀린 경우다(계정 합치기 · 그 줄만 깨짐) — 시크릿 탓이었으면 위 decrypt 되살리기 한 줄.
3. **`no-key`**: 운영 api 시크릿 다섯(`KAKAO_MEMO_REST_KEY` · `_CLIENT_SECRET` · `_REDIRECT` · `_ENC_KEY` · `_KEY_VER`)이 다 있는지 본다(`supabase secrets list --project-ref xnomlgydifiqiybervtf` — 이름만).
4. **`tester-read-fail`**: 문이 `"test"` 인데 시험 참여자 명단을 못 읽었다 — app_config `ministryTesters` 를 본다.
5. **줄 없음**(문이 열렸는데 그날 push_log 줄이 없다): 크론 둘(`kakao-memo-5` · `kakao-memo-5b`)이 있는지 · Vault `edu_remind_service_key` 가 있는지 본다(`net._http_response` 의 그 시각 응답도).

## 0단계 결과(친구 콘솔 · T21)
(`$SP/km-stage0.md` 의 표를 결과 칸 그대로)

## 개발 관문 결과(T22)
(`$SP/km-gates.md` 의 표를 그대로)

## 상태
- 2026-12 운영 반영(문 닫힘) — 표 · 함수 · 합치기 · api · 시크릿 다섯 · 크론 둘 · 방침(T23) · 보호자 확인 기준 `KM_GUARDIAN_SINCE`(T24 Step 10b · 값은 코드 — 이 기능 전에 보호자 확인을 마친 어린이는 켤 때 보호자 확인 판을 한 번 더 본다).
- 다음: 🧪 열기(친구 뜻 · 날짜) → 첫 관문 ㉠㉡ · 실기기 다섯 · 사흘 → 모두에게.
````

- [ ] **Step 3: 색인 · CLAUDE.md · backend-api · backlog(Edit 여섯 번)**

`docs/notes/README.md` — 찾을 글(매일 묵상 줄 · 하나뿐):
```text
| 매일 묵상 · **📤 보내기**(`MED_SHARE_OPEN`) · 🌿 날마다 배경(`MED_BG_OPEN` · 글자는 그림에 안 넣는다) | `docs/notes/meditation.md` · `docs/notes/prayer-book.md` 끝 「🌿 오늘의 묵상도 보내기」 |
```
바꿀 글:
```text
| 매일 묵상 · **📤 보내기**(`MED_SHARE_OPEN`) · 🌿 날마다 배경(`MED_BG_OPEN` · 글자는 그림에 안 넣는다) | `docs/notes/meditation.md` · `docs/notes/prayer-book.md` 끝 「🌿 오늘의 묵상도 보내기」 |
| 💬 **카톡으로 묵상 받기**(문 `kakaoMemoOpen` · 카카오 앱 1639122 「성경말씀 암송 (고척교회)」 — 개발 · 운영이 같은 앱 · ⚠️ 카카오 연결 끊기(`/v1/user/unlink`) 금지 — 끄기 · 정리는 `talk_message` 동의 철회 + 줄 삭제 · 토큰 · 회원번호는 응답 금지) | `docs/notes/kakao-memo.md` |
```

`CLAUDE.md` — 찾을 글:
```text
- 💬 **「내게 주시는 말씀」 AI 에이전트** — ⚠️ AI 부르는 시험 전에 친구께 수를 → `sermon-agent.md`
```
바꿀 글:
```text
- 💬 **「내게 주시는 말씀」 AI 에이전트** — ⚠️ AI 부르는 시험 전에 친구께 수를 → `sermon-agent.md`
- 💬 **카톡으로 묵상 받기**(문 `kakaoMemoOpen`) — ⚠️ 카카오 연결 끊기(`/v1/user/unlink`) 금지(이 앱 연결 전체를 지운다) · 끄기는 `talk_message` 철회 + 줄 삭제 · 토큰 · 회원번호 응답 금지 → `kakao-memo.md`
```

`docs/notes/backend-api.md` ① 액션 — 찾을 글(기도제목 액션 줄의 머리 · 하나뿐):
```text
📿 나의 기도제목 2027(2026-12-21 · `pray-topics.ts`
```
바꿀 글:
```text
💬 카톡으로 묵상 받기(2026-12 · `kakao-memo.ts` · `docs/notes/kakao-memo.md` · 문 app_config `kakaoMemoOpen`) kmStatus(`{user_id}` → `{link:"on"|"off"|"broken"}` · 문과 상관없이) · kmStart(`{user_id, env, guardian}` → `{url}` · 문 → 어린 부서 보호자 확인 → 확인 번호 · 어린 부서 + since 를 못 씀(빈 값 · 시각 아님 · 미래 — `kmSinceReady`) → 확인 기록과 상관없이 `closed` · since 를 쓸 수 있을 때 오류 `guardian`(확인 없음) · `guardian-renew`(since 앞의 옛 확인뿐 → 화면이 보호자 확인 판 → `guardian:true` 로 한 번 더) · 기준 시각 `KM_GUARDIAN_SINCE` · users 는 읽기만) · kmFinish(`{code, state, error}` — 콜백 페이지 `kakao/` 가 부름(20초 안에 답이 없으면 콜백이 「응답이 늦어요」) · `{env, welcome}` · 어린 부서 판정은 kmStart 와 같음(다시 받기 갈래 없음 — 옛 확인은 `guardian`) · state 의 `g` → `kakao_memo_link` `p_guardian` · 같은 카카오의 남의 **끊긴** 줄은 지우고 받음 — `linked-elsewhere` 는 끊기지 않은 줄일 때만) · kmOff(`{user_id}` · 문과 상관없이 · `talk_message` 철회 + 줄 삭제) · internalKakaoMemoDaily(`{run:"a"|"b"}` · 크론 05:00 · 05:20 · 감시 note 는 `docs/notes/kakao-memo.md` 「주마다 보는 법」) · internalKakaoMemoPurge(`{user_id}` 또는 `{all:true}` → `{removed, revoked, remaining}` · `{user_id}` = 계정 지우기 전 · 성도님이 「카톡 묵상만 꺼 주세요」라고 하실 때(계정 삭제 아님) · 지금 있는 id 만 — 합쳐진 옛 id 는 남은 계정의 연결을 거둔다) — 내부 둘은 `x-internal-key`(서비스 키). pushHistory 는 push_log `kakao-daily` 줄을 뺀다(mode 빈 옛 줄은 그대로 · monitor 는 직접 읽음). ⚠️ 응답에 user_id · 토큰 · 카카오 회원번호 없음 · `/v1/user/unlink` 부르지 않음.
📿 나의 기도제목 2027(2026-12-21 · `pray-topics.ts`
```

② 표 — 찾을 글:
```text
📿 나의 기도제목 2027(2026-12-21 · `supabase/prayer_topics.sql`
```
바꿀 글:
```text
💬 카톡으로 묵상 받기(2026-12 · `supabase/kakao_memo.sql` · `docs/notes/kakao-memo.md`) — `kakao_memo_links`(user_id pk · kakao_id unique · refresh token AES-GCM 암호문 · sent_on · broken_at/broken_reason(CHECK `token` · `scope` · `not-talk-user` · `decrypt`) · guardian_ok_at = 카톡 판 보호자 확인(users 는 읽기만)) · 함수 셋 `kakao_memo_claim` · `kakao_memo_link`(여섯 인자 · 마지막 `p_guardian timestamptz` 기본 null · 같은 카카오의 남의 끊긴 줄은 지우고 받음) · `kakao_memo_cleanup`(service_role 만 · 끊긴 지 7일 · `greatest(sent_on, 연결한 날 KST)` 가 60일 넘음) · 크론 `kakao-memo-5` · `kakao-memo-5b`(`supabase/kakao_memo_cron.sql` · 운영 전용) · push_log mode `kakao-daily`.

📿 나의 기도제목 2027(2026-12-21 · `supabase/prayer_topics.sql`
```

③ 시크릿 — 찾을 글:
```text
## 통계 RPC
```
바꿀 글:
```text
💬 카톡 묵상(2026-12): KAKAO_MEMO_REST_KEY · KAKAO_MEMO_CLIENT_SECRET(카카오 앱 1639122 「성경말씀 암송 (고척교회)」의 REST 키 — 운영 「카톡 묵상」 · 개발 「카톡 묵상 개발」 · 같은 앱) · KAKAO_MEMO_REDIRECT(운영 `https://gocheok.onlybible.kr/kakao/` · 개발 `http://localhost:8765/kakao/`) · KAKAO_MEMO_ENC_KEY(32바이트 base64 · 개발 · 운영 다름 · 원본은 이 PC `.env` 의 `KAKAO_MEMO_ENC_KEY_PROD`/`_DEV`) · KAKAO_MEMO_KEY_VER(지금 1) · 선택 KAKAO_MEMO_ENC_KEY_PREV(키 바꿀 때만) — 넣는 길 · 바꾸는 차례는 `docs/notes/kakao-memo.md`.

## 통계 RPC
```

④ 기계 호출자 — 찾을 글:
```text
| 크론 여섯(pg_cron) | `x-internal-key`(Vault `edu_remind_service_key` = 서비스 키) | sendPush · weeklyVersePush · weeklyReport(`cronOnly` 꼴) | DB Vault — 단계로 옮기는 중(`supabase/push_report_cron.sql`) |
```
바꿀 글:
```text
| 크론 여섯(pg_cron) | `x-internal-key`(Vault `edu_remind_service_key` = 서비스 키) | sendPush · weeklyVersePush · weeklyReport(`cronOnly` 꼴) | DB Vault — 단계로 옮기는 중(`supabase/push_report_cron.sql`) |
| 카톡 묵상 크론 둘(pg_cron · 2026-12) | `x-internal-key`(Vault `edu_remind_service_key`) | internalKakaoMemoDaily(감싸개가 `sameSecret` 으로 서비스 키 확인 · `INTERNAL_CRON_OK` · `cronOnly` 에는 없음) | DB Vault(`supabase/kakao_memo_cron.sql`) |
| 사람이 손으로(계정 지우기 · 거두기) | `x-internal-key`(서비스 키 — 그 명령 안에서만) | internalKakaoMemoPurge | CLI 로 꺼냄(값 안 찍음 · `docs/notes/kakao-memo.md`) |
```

`docs/backlog.md` — 찾을 글:
```text
- [ ] 📱 **안드로이드 아래 띠** — 크롬 156 뒤 실기기에서 크림색인지 확인. → `docs/notes/android-app.md`
```
바꿀 글:
```text
- [ ] 💬 **카톡으로 묵상 받기** — 운영 반영(문 닫힘) 끝. 다음: 🧪 열기(친구 뜻 · 날짜) → 첫 관문 ㉠㉡ · 실기기 다섯 · 사흘 → 모두에게. → `docs/notes/kakao-memo.md`
- [ ] 📱 **안드로이드 아래 띠** — 크롬 156 뒤 실기기에서 크림색인지 확인. → `docs/notes/android-app.md`
```

- [ ] **Step 4: 문서 검사 · 커밋**

```bash
cd C:/Projects/v2-wt/kakao-memo
python tools/preflight.py 2>&1 | grep -A2 -E "\[길이\]|\[색인\]"
python tools/preflight.py 2>&1 | tail -3
```
기대: `CLAUDE.md N자 (상한 8000)`(7,400 안팎) · `노트 N개가 모두 docs/notes/README.md 표에 있다` · 「모두 통과」. 다음 응답에서:
```bash
cd C:/Projects/v2-wt/kakao-memo
git add -- docs/notes/kakao-memo.md
git add -- docs/notes/README.md
git add -- CLAUDE.md
git add -- docs/notes/backend-api.md
git add -- docs/backlog.md
git diff --cached --stat
git commit -m "docs(kakao-memo): 노트 · 색인 · CLAUDE.md 한 줄 · backend-api(액션 · 표 · 시크릿 · 기계 호출자) · backlog

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD | tail -7
```
기대: 다섯 파일만.

- [ ] **Step 5: origin/main 을 합치고 전체 검사 · 합치기 파일이 「내 고침뿐」인지**

```bash
cd C:/Projects/v2-wt/kakao-memo
git fetch origin
git status -sb | head -3
git log --oneline HEAD..origin/main | cat
git merge origin/main
python tools/preflight.py 2>&1 | tail -3
git diff origin/main --stat -- supabase/member_merge.sql supabase/kakao_memo.sql supabase/kakao_memo_cron.sql
```
기대: 작업 트리 깨끗 · 합치기 충돌이 있으면 양쪽을 살린다(남의 줄을 지우지 않는다 · 다시 시험) · preflight 「모두 통과」 · `member_merge.sql` 의 차이는 **T2 가 더한 카톡 블록뿐**(`git diff origin/main -- supabase/member_merge.sql | grep '^-' | grep -v '^---' | head` 가 T2 가 바꾼 목록 줄의 옛 모습뿐이어야 한다 — 남이 고친 줄이 사라지면 멈춘다).

- [ ] **Step 6: 운영 SQL — 표 → 합치기(스킬 `sql-migrate` · 한글 SQL 은 `-f` · 절대 경로)**

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-prod" --linked "select count(*) as users from public.users"
```
기대: **사백이 넘는다**(운영). 백 아래면(개발 — 12-24 확인 82) link 가 개발이다 — 멈춘다.

돌리기 전에 운영 적용 기록을 본다(`sql-applied.py` 는 기본이 **개발**이라 `--prod` 를 꼭 준다):
```bash
cd C:/Projects/v2-wt/kakao-memo
python tools/sql-applied.py status --prod 2>&1 | grep -E "kakao_memo|member_merge"
```
기대: `kakao_memo.sql` 기록 없음 · `member_merge.sql` 바뀜(이번 네 자리 고침 — Step 5 에서 「내 고침뿐」임을 봤다). `member_merge.sql` 이 「기록 없음」이거나 Step 5 의 확인과 어긋나면(남이 운영에 아직 안 넣은 바뀜이 섞였을 수 있다) **멈추고** 친구에게.

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-prod" --linked -f "C:/Projects/v2-wt/kakao-memo/supabase/kakao_memo.sql"
supabase db query --workdir "$SP/supa-prod" --linked "select to_regclass('public.kakao_memo_links') as t, (select count(*) from pg_proc where proname in ('kakao_memo_claim','kakao_memo_link','kakao_memo_cleanup')) as fns, (select relrowsecurity from pg_class where oid = 'public.kakao_memo_links'::regclass) as rls, (select count(*) from public.kakao_memo_links) as rows_t"
supabase db query --workdir "$SP/supa-prod" --linked "select (select count(*) from public.users) as users, exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'kakao_memo_links' and column_name = 'guardian_ok_at') as col, to_regprocedure('public.kakao_memo_link(uuid, bigint, text, text, smallint)') is null as old5_gone, has_function_privilege('anon', 'public.kakao_memo_link(uuid, bigint, text, text, smallint, timestamptz)', 'execute') as anon_x, has_function_privilege('authenticated', 'public.kakao_memo_link(uuid, bigint, text, text, smallint, timestamptz)', 'execute') as auth_x, has_function_privilege('service_role', 'public.kakao_memo_link(uuid, bigint, text, text, smallint, timestamptz)', 'execute') as svc_x, (select pg_get_constraintdef(oid) like '%decrypt%' from pg_constraint where conname = 'kakao_memo_links_broken_reason_check') as ck_decrypt, (select pg_get_functiondef('public.kakao_memo_cleanup(date)'::regprocedure) like '%greatest(sent_on%') as clean_greatest"
supabase db query --workdir "$SP/supa-prod" --linked -f "C:/Projects/v2-wt/kakao-memo/supabase/member_merge.sql"
cd C:/Projects/v2-wt/kakao-memo
python tools/sql-applied.py record supabase/kakao_memo.sql --prod
python tools/sql-applied.py record supabase/member_merge.sql --prod
python tools/sql-applied.py status --prod 2>&1 | grep -E "kakao_memo|member_merge"
```
기대: 오류 없음 · `t=kakao_memo_links fns=3 rls=true rows_t=0` · 둘째 질의(T20c 개발 확인과 같은 꼴) `users` **사백 넘음**(운영 — 백 아래면(개발 — 12-24 확인 82) 멈춘다) · `col` true(칸 `guardian_ok_at` 있음) · `old5_gone` true(다섯 인자 꼴 `kakao_memo_link(uuid, bigint, text, text, smallint)` 없음) · `anon_x` false · `auth_x` false · `svc_x` true(여섯 인자 꼴 `kakao_memo_link(uuid, bigint, text, text, smallint, timestamptz)` — 공개 역할은 못 부르고 service_role 만) — 여섯 인자 꼴이 없으면 이 질의가 오류로 멈춘다(그대로 멈추고 `kakao_memo.sql` 을 본다) · 합치기 오류 없음 · `kakao_memo.sql` · `member_merge.sql` 두 파일 모두 **같음**(`kakao_memo_cron.sql` 은 Step 13 전이라 기록 없음이 맞다).

- [ ] **Step 7: 공개 키로 새 표 · 함수 셋을 찔러 본다 — 막혀 있어야 한다(표가 비어 있는 지금만)**

```bash
cd C:/Projects/v2-wt/kakao-memo
ANON="$(grep -o 'sb_publishable_oLtieT[^"]*' js/config.js | head -1)"
B="https://xnomlgydifiqiybervtf.supabase.co/rest/v1"
curl -s -w "\nHTTP %{http_code}\n" "$B/kakao_memo_links?select=*&limit=1" -H "apikey: $ANON" | tail -2
curl -s -w "\nHTTP %{http_code}\n" -X POST "$B/rpc/kakao_memo_claim" -H "apikey: $ANON" -H "Content-Type: application/json" -d '{"p_day":"2000-01-01","p_limit":0,"p_all":false,"p_only":[]}' | tail -2
curl -s -w "\nHTTP %{http_code}\n" -X POST "$B/rpc/kakao_memo_link" -H "apikey: $ANON" -H "Content-Type: application/json" -d '{"p_user":"00000000-0000-4000-8000-000000000000","p_kakao_id":1,"p_enc":"x","p_iv":"x","p_ver":1,"p_guardian":null}' | tail -2
curl -s -w "\nHTTP %{http_code}\n" -X POST "$B/rpc/kakao_memo_cleanup" -H "apikey: $ANON" -H "Content-Type: application/json" -d '{"p_today":"2000-01-01"}' | tail -2
```
기대: 넷 모두 `HTTP 401`(또는 403) · `42501` / `permission denied`. **`[]` + `HTTP 200` 이면 revoke 를 빠뜨렸다 — 바로 멈추고 `kakao_memo.sql` 의 revoke 줄을 본다**(본문은 실행돼도 아무 줄도 건드리지 않는 값이다).

- [ ] **Step 8: 판 올리기 — origin/main 합치기 → 방침 「마지막 수정」 날 → `python tools/bump.py` 한 번(스킬 `release`)**

먼저 합친다 — 방침 날짜를 고치기 **전에**(`privacy/index.html` 은 다른 세션도 고친다 · 고친 채 합치면 「local changes would be overwritten」로 멈추고, 합친 뒤 날짜가 바뀌었으면 앞서 견준 값이 낡는다 · 최종 검토 고침 C 검토):
```bash
cd C:/Projects/v2-wt/kakao-memo
git status --short
git fetch origin && git merge origin/main
```
기대: 첫 줄 비어 있음(작업 트리 깨끗 — 아니면 그 파일이 무엇인지 보고 멈춤) · 합치기 성공. 부딪히면 출력을 읽고 풀어(남의 헝크는 그대로 두고 우리 헝크만 얹는다) 합치기 커밋.

그다음 방침 꼬리 날짜(머리 1 · 보호자가 보는 날짜 = 카카오 항목이 운영에 나간 날):
```bash
cd C:/Projects/v2-wt/kakao-memo
PYTHONIOENCODING=utf-8 python -c "from datetime import datetime, timedelta, timezone; d = datetime.now(timezone(timedelta(hours=9))); print(d.strftime('%Y-%m-%d'), '→ 마지막 수정:', str(d.year) + '년', str(d.month) + '월', str(d.day) + '일')"
grep -n '마지막 수정' privacy/index.html
```
기대: 둘째 줄의 날짜가 첫 줄 끝 「마지막 수정: …」과 같으면 그대로 둔다. 다르면 Edit 도구로 `privacy/index.html` 의 그 줄(찾을 글은 grep 이 보인 줄 그대로 — 12-25 지금 `  마지막 수정: 2026년 12월 24일<br><br>`)에서 날짜만 첫 줄의 날로 바꾸고(`<br><br>` 그대로) `node --test tests/kakao-memo-privacy.test.cjs 2>&1 | grep -E "^# (pass|fail)"` 가 `# fail 0`(시험 ② 는 ≥ 20261224). ⚠️ Step 1 의 심사 답으로 방침을 미룬 푸시면 고치지 않는다. ⚠️ `TZ=Asia/Seoul date` 는 쓰지 않는다(이 PC Git Bash 는 UTC 날을 준다 — 12-25 확인).
```bash
cd C:/Projects/v2-wt/kakao-memo
python tools/bump.py
git status --short
git diff -U0 -- index.html app.js | grep '^[-+]' | grep -v '^+++\|^---' | head -30
python tools/preflight.py 2>&1 | tail -4
```
기대: bump 가 바꾼 것은 판 번호 · `?v=` · `APP_BUILD` 줄뿐 · preflight 「모두 통과」. 다음 응답에서 `git status --short` 의 `M` 파일만 하나씩:
```bash
cd C:/Projects/v2-wt/kakao-memo
git add -- index.html
git add -- app.js
git status --short
git diff --cached --stat
```
(그 밖에 `M` 으로 나온 bump 파일 — `sw.js` · `js/…` 등 — 도 같은 꼴로 하나씩 더하고, 위에서 방침 날짜를 고쳤으면 `git add -- privacy/index.html` 도 더한 뒤 `git diff --cached --stat` 를 다시 본 다음)
```bash
git commit -m "chore: 판 올림 — 카톡으로 묵상 받기(문 닫힘)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 9: 푸시와 배포 대기**

```bash
cd C:/Projects/v2-wt/kakao-memo
git fetch -q origin && git log --oneline HEAD..origin/main | cat
git push origin HEAD:main
ID=$(gh run list --branch main --limit 1 --json databaseId -q '.[0].databaseId')
gh run watch "$ID" --exit-status --interval 15 2>&1 | tail -3
```
기대: 첫 줄 비어 있음(아니면 Step 8 처음부터) · pre-push preflight 통과 · Actions 초록. 막히면 출력을 읽고 고친다(`--no-verify` 금지). 「Found 0 artifact」면 5분 뒤 `gh workflow run deploy.yml --ref main` 한 번(`rerun --failed` 금지). ⚠️ main 작업 트리(`c:/Projects/bible-memorize-church-app-v2`)는 건드리지 않는다.

- [ ] **Step 10: 이번 판에만 있는 표식을 라이브에서**

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
cd C:/Projects/v2-wt/kakao-memo
V=$(grep -o 'app.js?v=[0-9a-z]*' index.html | head -1 | cut -d= -f2); echo "$V"
curl -s "https://gocheok.onlybible.kr/app.js?v=$V" | grep -o 'APP_BUILD = "[0-9a-z]*"'
curl -s "https://gocheok.onlybible.kr/app.js?v=$V" | grep -c 'refreshKakaoMemoOpen'
curl -s -o /dev/null -w "%{http_code} " "https://gocheok.onlybible.kr/js/kakao-memo.js?v=$V"; curl -s -o /dev/null -w "%{http_code}\n" "https://gocheok.onlybible.kr/kakao/"
curl -s "https://gocheok.onlybible.kr/kakao/" | grep -c 'no-referrer'
curl -s "https://gocheok.onlybible.kr/privacy/" -o "$SP/km-privacy-live.html"; grep -c '카톡으로 묵상 받기' "$SP/km-privacy-live.html"
```
기대: `APP_BUILD = "$V"` · `refreshKakaoMemoOpen` 1 이상 · `200 200` · `no-referrer` 1 · 방침 2 이상(T23 이 이 푸시에 들어갔을 때 — 심사 때문에 미뤘으면 0 이 맞다). ⚠️ 이전 판에도 있던 이름으로 확인하지 않는다.

- [ ] **Step 10b: `KM_GUARDIAN_SINCE` 채우기 — 카카오 항목이 든 방침을 라이브에서 확인한 때 + 6시간 뒤 첫 정시(친구 12-24 「한 번 더 받기」)**

**왜:** 어린 부서(needsGuardian)는 `users.guardian_ok_at`(앱 전체 확인 · 읽기만) · `kakao_memo_links.guardian_ok_at`(카톡 판 확인) · state 의 `g` 가운데 가장 늦은 것이 since 와 같거나 뒤여야 켤 수 있다. since 앞의 확인은 카카오 항목이 없던 안내로 받은 것이라 켤 때 보호자 확인 판(`guardian-renew`)을 한 번 더 거친다. 지금은 빈 값 = 어린 부서 모두 막힘(`closed` 「지금은 연결할 수 없어요」 · 새지는 않음). api 는 파일 통째로 배포되므로 값은 **main 에** 있어야 한다 — 없으면 다른 세션이 main 에서 api 를 올릴 때 since 가 빈 값으로 돌아간다(어린 부서 모두 막힘 — 새지는 않지만 고장). 그래서 커밋하고 **바로 푸시**한다.
⚠️ since 를 방침이 나간 때보다 **앞으로** 두지 않는다(그 사이 확인한 어린이는 카카오 항목 없는 안내를 읽었다). 뒤로 미는 것은 안전하다(그 사이 확인한 어린이는 판을 한 번 더 볼 뿐 — 지금은 문이 닫혀 있어 연결된 줄도 없다).
**방침을 미뤘으면(Step 10 방침 0 — 심사 때문에 T23 이 이 푸시에 없음) 이 Step 을 건너뛴다** — since 는 빈 값 그대로(어린 부서 모두 막힘 · 시험도 빈 값 그대로 통과) · 방침이 나간 판의 Step 10 확인 뒤에 이 Step 을 한다 · Step 15 보고에 「since 빈 값 — 어린 부서는 아직 켤 수 없음」. ⚠️ **나중에 이 Step 을 할 때(Step 11 이 이미 지남 — 그때 운영 api 는 since 빈 값으로 올라갔다)는 ⑥ 뒤에 ⑦ 운영 api 를 다시 올린다** — `git status --short`(빈 출력) → `python tools/deploy-fn.py api --prod --dry-run 2>&1 | tail -6`(「통과」) → `python tools/deploy-fn.py api --prod 2>&1 | tail -4` → `EXPECT_DOOR=closed bash tests/kakao-memo-smoke.sh prod`(Step 14 꼴) → `$SP/km-gates.md` 끝에 「운영 api since 반영: <since> · <커밋 해시>」 한 줄(⑦ 의 명령). 이 한 줄이 없으면 T25 Step 1b 가 멈춘다(운영의 옛 확인 어린이가 판 대신 「지금은 연결할 수 없어요」(서버 `closed` — since 빈 값)로 막혀, 6항 · 앱 안 안내 · T26 공지의 「한 번 더 받은 뒤에 켤 수 있습니다」가 사실이 아니게 된다).

① 라이브 방침 6항을 다시 보고, 확인한 시각에서 since 를 셈한다:
```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
curl -s "https://gocheok.onlybible.kr/privacy/" -o "$SP/km-privacy-live.html"
sed -n '/<h2 id="children">/,/<h2>7\. 문의<\/h2>/p' "$SP/km-privacy-live.html" | grep -c '카톡으로 묵상 받기'
sed -n '/<h2 id="children">/,/<h2>7\. 문의<\/h2>/p' "$SP/km-privacy-live.html" | grep -c '보호자(부모님) 확인을 한 번 더 받'
cd C:/Projects/v2-wt/kakao-memo
V=$(grep -o 'app.js?v=[0-9a-z]*' index.html | head -1 | cut -d= -f2); echo "$V"
curl -s "https://gocheok.onlybible.kr/app.js?v=$V" | grep -c '이벤트·카톡으로 묵상 받기'
PYTHONIOENCODING=utf-8 python -c "from datetime import datetime, timedelta, timezone; k = timezone(timedelta(hours=9)); n = datetime.now(k); s = (n + timedelta(hours=6)).replace(minute=0, second=0, microsecond=0) + timedelta(hours=1); print('확인한 때', n.isoformat(timespec='seconds')); print('since', s.isoformat())"
```
기대: 6항 구간 1 이상(라이브 방침 6항에 카톡 묵상 보호자 문장이 보인다 — 0 이면 몇 분 뒤 다시(캐시) · 그래도 0 이면 멈춘다) · 6항 「보호자(부모님) 확인을 한 번 더 받」(`K.KIDS_AGAIN` — since 의 근거 문장) 1 이상 · `V` 는 Step 10 과 같은 값(셸 변수는 이어지지 않아 같은 줄로 다시 셈) · 라이브 app.js 의 로그인 요약 글 「이벤트·카톡으로 묵상 받기」(T23 A5 — 보호자 체크가 가리키는 「위 안내」) 1 이상 — 앞의 둘과 함께 **셋 다 1 이상**(하나라도 0 이면 몇 분 뒤 다시, 그래도 0 이면 멈춘다) · `since 20..-..-..T..:00:00+09:00` 꼴(KST 정시 · 해는 실행한 날) — 확인한 때 **+ 6시간 뒤 첫 정시**(머리 3 — 푸시 전부터 열려 있던 옛 창의 여유 · 예: 10:30 에 확인하면 17:00 — 손으로 11:00 으로 고치지 않는다 · 문을 여는 T25 · T26 때 since ≤ 지금이어야 다시 받기 판이 뜬다). 이 since 글을 아래에 그대로 쓴다.

② Edit 도구로 네 파일 · Edit 여덟 번(api ③ 은 `replace_all` 로 두 곳 · 이 응답에는 Edit 만 — 커밋은 결과를 본 **다음 응답에서** · 도구 함정 ③). since 한 줄만 바꾸면 시험이 깨진다 — 운영 상수가 빈 값이라고 기대던 자리(api ⑩ 의 어린 부서 줄 · ⑩b 끝 · ⑩c 의 「deps 에 없음」 갈래 · ⑭ · daily ⑩c · pure ⑦)다. 그 단언들에 빈 값을 deps 로 직접 주고, pure ⑦ 은 채운 꼴을 보게 바꾼다(그 뒤 누가 since 를 빈 값으로 되돌리면 preflight 가 막는다). 찾을 글은 모두 파일에 하나뿐(api ③ 만 둘 — `replace_all`) — 12-25 최종 검토 고침 C 가 지금 시험 파일에서 grep 으로 확인한 글 그대로다. 찾을 글이 없으면 `grep -n "guardianSince: ''" tests/kakao-memo-*.test.cjs` 로 앞 Task 가 이미 고쳤는지 보고, 다른 꼴이면 멈추고 보고한다.

**채운 뒤 시험이 단언하는 것**(`kakao-memo.ts` 의 `kmGuardianSince`(deps `guardianSince` 가 글이면 그것 · 없으면 운영 상수) · `kmFront` · `kmSinceReady` 로 확인): 판정 시험은 모두 since 를 deps 로 직접 준다 — 지난 since(`'2026-12-28T05:00:00Z'` 등 · 시험 시계 2027-01-11 05:00 KST 앞)면 since 뒤에 보호자 확인을 마친 어린이는 통과(api ⑩ · ⑭ · daily ⑩b · ⑩c) · 옛 확인은 kmStart `guardian-renew` · kmFinish `guardian`(api ⑩b · ⑭) · 확인 없음은 `guardian` / 빈 값 · 시각 아님 · 미래(시험 시계보다 뒤)면 확인 기록과 상관없이 `closed`(api ⑩ · ⑩b · ⑩c · ⑭ — 카카오를 부르지 않고 아무것도 쓰지 않음) · 매일 회차는 철회 + 삭제(daily ⑩c). 운영 상수 자체는 pure ⑦ 이 KST 정시 꼴 · 시각으로 읽힘을, privacy ⑧ 이 2026-12-24 KST 뒤인지를 본다 — 그래서 채운 since 가 시험 시계보다 앞이든 뒤든 통과한다.

`supabase/functions/api/kakao-memo.ts` — 찾을 글:
```text
export const KM_GUARDIAN_SINCE = "";
```
바꿀 글(`<since>` 는 ① 의 값 · 따옴표 안):
```text
export const KM_GUARDIAN_SINCE = "<since>";
```

`tests/kakao-memo-api.test.cjs` ①(⑩ 액션 열 · 앞단의 어린 부서 줄) — 찾을 글:
```text
  assert.deepEqual(J(await start(st)), { ok: false, error: 'closed' }, 'since 가 비면(KM_GUARDIAN_SINCE "") 확인을 마쳤어도 막힘 — 모름은 닫힘 · 「보호자 확인을 마친 뒤에」(guardian)는 거짓이라 closed(T23 고침 3 F1 · 자세히는 ⑩c)');
```
바꿀 글:
```text
  assert.deepEqual(J(await act(st, 'kmStart', { user_id: UID, env: 'kakao' }, { guardianSince: '' })), { ok: false, error: 'closed' }, 'since 가 비면(deps 에 빈 값을 직접 — 운영 상수와 상관없이) 확인을 마쳤어도 막힘 — 모름은 닫힘 · 「보호자 확인을 마친 뒤에」(guardian)는 거짓이라 closed(T23 고침 3 F1 · 자세히는 ⑩c)');
```
②(⑩b 끝) — 찾을 글:
```text
  // since 빈 값(deps 에 없음 = KM_GUARDIAN_SINCE "") — 어린 부서는 모두 막힘 · closed(T23 고침 3 F1)
```
바꿀 글:
```text
  // since 빈 값(deps 에 빈 값을 직접 — 운영 상수 KM_GUARDIAN_SINCE 와 상관없이) — 어린 부서는 모두 막힘 · closed(T23 고침 3 F1)
```
③(⑩b 끝 · `replace_all` · 두 곳) — 찾을 글 `start(st, { guardian: true }, {})` → 바꿀 글 `start(st, { guardian: true }, { guardianSince: '' })`.
④(⑩c · 두 줄) — 찾을 글:
```text
  // 못 쓰는 since — deps 에 없음(= KM_GUARDIAN_SINCE "") · 빈 글 · 시각 아님(NaN) · 미래(하루 뒤 · 1초 뒤)
  const BAD_SINCE = [[undefined, 'KM_GUARDIAN_SINCE ""'], ['', '빈 글'], ['엉뚱한 글', 'NaN'], [FUT, '미래'], [SOON, '1초 뒤']];
```
바꿀 글(「deps 에 없음」 갈래를 뺀다 — 빈 글 갈래가 이미 있다):
```text
  // 못 쓰는 since — 빈 글 · 시각 아님(NaN) · 미래(하루 뒤 · 1초 뒤) — deps 에 직접 준다(운영 상수 KM_GUARDIAN_SINCE 는 T24 Step 10b 뒤 채워져 있다)
  const BAD_SINCE = [['', '빈 글'], ['엉뚱한 글', 'NaN'], [FUT, '미래'], [SOON, '1초 뒤']];
```
⑤(⑭ · kmFinish 의 since 빈 값 줄) — 찾을 글:
```text
  assert.deepEqual(J(await fin(st, { code: 'c1', state: good })), { ok: false, error: 'closed', env: 'kakao' }, 'since 가 비면 closed(T23 고침 3 F1)');
```
바꿀 글:
```text
  assert.deepEqual(J(await fin(st, { code: 'c1', state: good }, { guardianSince: '' })), { ok: false, error: 'closed', env: 'kakao' }, 'since 가 비면 closed(T23 고침 3 F1)');
```

`tests/kakao-memo-daily.test.cjs` — 찾을 글(⑩c 끝 · 네 줄):
```text
  // since 를 안 주면(KM_GUARDIAN_SINCE "") 어린 부서는 확인 시각과 상관없이 정리 — 모름은 닫힘
  st = mkSt(); await people(st, 2);
  kid(1, '2026-12-30T00:00:00Z');
  r = J(await daily(st));
```
바꿀 글:
```text
  // since 가 비면(deps 에 빈 값을 직접 — 운영 상수와 상관없이) 어린 부서는 확인 시각과 상관없이 정리 — 모름은 닫힘
  st = mkSt(); await people(st, 2);
  kid(1, '2026-12-30T00:00:00Z');
  r = J(await daily(st, undefined, { guardianSince: '' }));
```

`tests/kakao-memo-pure.test.cjs`(⑦ 끝) — 찾을 글:
```text
  assert.equal(P.KM_GUARDIAN_SINCE, '', 'T24 가 운영에 방침이 나간 때로 채우기 전에는 빈 값(= 어린 부서 모두 막힘 — 모름은 닫힘)');
```
바꿀 글:
```text
  assert.match(P.KM_GUARDIAN_SINCE, /^20\d\d-\d\d-\d\dT\d\d:00:00\+09:00$/, 'KM_GUARDIAN_SINCE 는 카카오 항목이 든 방침이 운영에 나간 때(라이브에서 확인한 때 + 6시간 뒤 첫 정시 · KST · T24 Step 10b) — 빈 값으로 돌아가면 어린 부서가 모두 막힌다');
  assert.ok(!Number.isNaN(Date.parse(P.KM_GUARDIAN_SINCE)), 'KM_GUARDIAN_SINCE 가 시각으로 읽히지 않는다');
```

③ 확인(다음 응답 · 한 명령으로):
```bash
cd C:/Projects/v2-wt/kakao-memo
grep -c 'KM_GUARDIAN_SINCE = ""' supabase/functions/api/kakao-memo.ts
grep -n 'export const KM_GUARDIAN_SINCE' supabase/functions/api/kakao-memo.ts
node --test tests/kakao-memo-*.test.cjs 2>&1 | grep -E "^# (tests|pass|fail)"
PYTHONIOENCODING=utf-8 python tools/preflight.py 2>&1 | tail -3
git status --short
```
기대: `0` · ① 의 since 한 줄 · `fail 0` · 「모두 통과」 · `M` 은 이 네 파일(`kakao-memo.ts` · 시험 셋)뿐. (12-25 최종 검토 고침 C 가 `git archive HEAD` 로 뽑은 스크래치 사본에서 since 를 `2026-12-26T17:00:00+09:00` · `2027-01-11T05:00:00+09:00`(시험 시계와 같음) · `2027-03-01T17:00:00+09:00`(시험 시계보다 뒤)으로 채워 이 고침으로 `node --test tests/kakao-memo-*.test.cjs` 111/111 통과 · 시험만 고치고 since 를 빈 값으로 두면 pure ⑦ 하나만 깨짐 · since 만 채우고 시험을 그대로 두면 여섯이 깨짐(api ⑩ · ⑩b · ⑩c · ⑭ · daily ⑩c · pure ⑦)을 봤다 — 시험 수는 그 뒤 늘 수 있다.)

④ 경로 지정 커밋(③ 을 본 다음 응답에서):
```bash
cd C:/Projects/v2-wt/kakao-memo
git add -- supabase/functions/api/kakao-memo.ts
git add -- tests/kakao-memo-api.test.cjs
git add -- tests/kakao-memo-daily.test.cjs
git add -- tests/kakao-memo-pure.test.cjs
git diff --cached --stat
git commit -m "chore(kakao-memo): KM_GUARDIAN_SINCE — 카카오 항목이 든 방침이 운영에 나간 시각(T24 Step 10b)

시험 셋의 「since 가 비면」 단언은 빈 값을 deps 로 직접 준다(운영 상수와 떼기) · ⑦ 은 채운 꼴(KST 정시)을 본다.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git show --stat HEAD | tail -6
```
기대: 네 파일만.

⑤ **바로 푸시**(사이트 파일이 아니라 화면은 바뀌지 않는다 — bump 하지 않는다):
```bash
cd C:/Projects/v2-wt/kakao-memo
git fetch -q origin && git log --oneline HEAD..origin/main | cat
git push origin HEAD:main
```
기대: 첫 줄 비어 있음(아니면 `git merge origin/main` → ③ 의 시험 · preflight 다시 → 푸시) · pre-push preflight 통과(`--no-verify` 금지). Actions 가 돌아도 화면은 Step 9 판 그대로다(「Found 0 artifact」면 Step 9 의 꼴대로 한 번).

⑥ 개발 api 도 같은 코드로(작업 트리를 통째로 올리므로 깨끗할 때만):
```bash
cd C:/Projects/v2-wt/kakao-memo
git status --short
python tools/deploy-fn.py api --dev --allow-ahead 2>&1 | tail -4
```
기대: 첫 줄 비어 있음 · 개발(`ktpwthwqzgcqcrmsafdo`)로 올렸다는 줄. 운영 api 는 Step 11 이 이 깨끗한 트리를 올린다(보통 차례 — ⑦ 은 하지 않는다).

이어서 개발 api 의 `pushHistory` 가 `kakao-daily` 줄을 빼는지(최종 검토 고침 A server-8 — 시험 ⑳ 은 글자만 본다). ⚠️ **관리자 암호로는 부르지 않는다** — `pushHistory` 는 `ADMIN_PW_ONLY`(`supabase/functions/api/_shared.ts`) 밖이라 암호가 맞아도 총괄 확인(`index.ts` 의 `staffIsSuper` — 본문에 `staff` 가 없으면 거짓)을 요구해 늘 `unauthorized` 다. **내부 키 길**(`index.ts` 의 `INTERNAL_ADMIN_OK` 에 `"pushHistory"` 가 든다)로, 계획 T22 Step 4 의 `$SP/km-dev-internal.sh` 를 쓴다(서비스 키는 그 셸 안에서만 · 찍지 않는다). 스크래치에서 지워졌으면 계획 T22 Step 4 의 같은 글로 다시 만든 뒤(Write 도구) 이 명령을 다시 돌린다:
```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-dev" --linked "select (select count(*) from public.users) as users, (select count(*) from public.push_log where mode = 'kakao-daily') as km_rows, (select count(*) from (select mode from public.push_log where mode is null or mode <> 'kakao-daily' order by sent_at desc limit 200) t where t.mode is null) as null_in_200"
if [ ! -f "$SP/km-dev-internal.sh" ]; then echo "km-dev-internal.sh 없음 — 계획 T22 Step 4 의 같은 글로 다시 만든 뒤 이 줄부터 다시"; else
bash "$SP/km-dev-internal.sh" '{"action":"pushHistory","limit":200}' | PYTHONIOENCODING=utf-8 python -c "
import json, sys
t = sys.stdin.read()
try: d = json.loads(t)
except Exception: print('JSON 아님:', t.strip()[:80]); sys.exit(1)
r = d.get('rows') or []
print('ok', d.get('ok'), '· error', d.get('error'), '· 줄', len(r), '· kakao-daily', sum(1 for x in r if x.get('mode') == 'kakao-daily'), '· mode null', sum(1 for x in r if x.get('mode') is None))
sys.exit(0 if d.get('ok') is True else 1)" || echo "확인 못 함 — 이 확인만 건너뛰고 Step 15 보고에 적는다(「빼는지 확인함」으로 적지 않는다)"
fi
```
기대: users 백 아래(개발) · `ok True · error None · 줄 <수> · kakao-daily 0 · mode null <null_in_200 과 같은 수>`. ⚠️ `ok False · error unauthorized` 면 **부르는 길이 틀렸다**(내부 키가 안 실렸거나 · 암호 길로 불렀거나 · `INTERNAL_ADMIN_OK` 에서 `pushHistory` 가 빠졌다) — **멈추지 말고** 그 줄을 그대로 적고 넘어간다(Step 15 보고에 「확인 못 함 — unauthorized」). ok 가 참이 아니면 python 이 1 로 끝나 「확인 못 함」 줄이 뒤따른다 — 그때 `kakao-daily 0` · `mode null` 수가 맞아 보여도 「빼는지 확인함」으로 적지 않는다(빈 응답의 0 이다). 「서비스 키를 못 찾았거나 …」(도우미의 말 · `JSON 아님:` 뒤에 나온다)도 같다 — 적고 넘어간다. `km_rows` 가 0 이면 「빼는지」는 볼 수 없다 — 적어 두고 넘어간다(12-25 개발: km_rows 4 · null_in_200 0). `ok True` 인데 `kakao-daily` 가 1 이상이면 개발 api 가 옛 코드다 → ⑥ 을 다시 본다.

⑦ **나중에 이 Step 을 할 때만**(방침을 미뤄 Step 11 이 since 빈 값으로 이미 운영 api 를 올린 뒤 — 보통 차례에서는 건너뛰고 Step 11 이 같은 한 줄을 적는다). 운영 api 를 since 가 든 트리로 다시 올린다(스킬 `fn-deploy` · 작업 트리를 통째로 올리므로 깨끗할 때만):
```bash
cd C:/Projects/v2-wt/kakao-memo
git status --short
grep -n 'export const KM_GUARDIAN_SINCE' supabase/functions/api/kakao-memo.ts
git fetch -q origin && git show origin/main:supabase/functions/api/kakao-memo.ts | grep -n 'export const KM_GUARDIAN_SINCE'
python tools/deploy-fn.py api --prod --dry-run 2>&1 | tail -6
```
기대: 첫 줄 빈 출력 · 다음 두 줄이 ① 의 같은 since · 「통과」뿐(「막음 — origin/main 과 내용이 다르다」면 ⑤ 의 푸시 · `git fetch` 를 다시 본다). 하나라도 어긋나면 멈춘다.
```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
cd C:/Projects/v2-wt/kakao-memo
python tools/deploy-fn.py api --prod 2>&1 | tail -4
EXPECT_DOOR=closed bash tests/kakao-memo-smoke.sh prod 2>&1 | grep -E "^대상|^문 |문 값|^  X|^통과"
S=$(grep -o 'KM_GUARDIAN_SINCE = "[^"]*"' supabase/functions/api/kakao-memo.ts | cut -d'"' -f2); [ -n "$S" ] && echo "운영 api since 반영: $S · $(git rev-parse --short HEAD)" >> "$SP/km-gates.md"; tail -1 "$SP/km-gates.md"
```
기대: 운영(`xnomlgydifiqiybervtf`)으로 올렸다는 줄(개발이라고 찍히면 멈춘다) · 스모크 `대상: 운영` · `o 문 값 = closed` · 마지막 줄 `실패 0`(Step 14 꼴 · ⚠️ `prod` 를 빼면 개발을 본다) · 끝 줄 `운영 api since 반영: 20..-..-..T..:00:00+09:00 · <커밋 해시>`(since 는 ① 의 값). Step 15 보고 4 는 「since 를 채웠다」 쪽으로 친구에게 따로 알린다.

- [ ] **Step 11: 운영 함수 — 점검 → 배포(스킬 `fn-deploy`)**

```bash
cd C:/Projects/v2-wt/kakao-memo
grep -n 'export const KM_GUARDIAN_SINCE' supabase/functions/api/kakao-memo.ts
git fetch -q origin && git show origin/main:supabase/functions/api/kakao-memo.ts | grep -n 'export const KM_GUARDIAN_SINCE'
git status -s supabase/functions | head
python tools/deploy-fn.py api --prod --dry-run 2>&1 | tail -6
```
기대: 앞 두 줄이 같은 since — **빈 값이 아닌** `"20..-..-..T..:00:00+09:00"`(KST 정시 · 해는 Step 10b 를 한 날 — Step 10b 커밋이 작업 트리와 origin/main 에 다 들어 있다). 빈 값이면 Step 10b 로 돌아간다 — 방침을 미뤄 10b 를 건너뛴 때만 빈 값이 맞다(그대로 올리면 어린 부서는 모두 막힌 채 · Step 15 보고에 적는다 · 방침이 나간 뒤 10b 를 할 때 ⑦ 이 운영 api 를 다시 올린다). 셋째 줄 비어 있음 · 「통과」뿐. 「막음 — origin/main 과 내용이 다르다」면 Step 9 푸시 · `git fetch` 를 다시 본다.
```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
cd C:/Projects/v2-wt/kakao-memo
python tools/deploy-fn.py api --prod 2>&1 | tail -4
S=$(grep -o 'KM_GUARDIAN_SINCE = "[^"]*"' supabase/functions/api/kakao-memo.ts | cut -d'"' -f2); [ -n "$S" ] && echo "운영 api since 반영: $S · $(git rev-parse --short HEAD)" >> "$SP/km-gates.md"; tail -1 "$SP/km-gates.md"
```
기대: 운영(`xnomlgydifiqiybervtf`)으로 올렸다는 줄. 개발이라고 찍히면 멈춘다. 끝 줄 `운영 api since 반영: 20..-..-..T..:00:00+09:00 · <커밋 해시>`(Step 10b 의 since — T25 Step 1b 가 이 줄을 본다). since 가 빈 값이면(10b 를 건너뜀) 이 줄은 적히지 않는 것이 맞다 — 그때는 방침이 나간 뒤 Step 10b ⑦ 이 다시 올리고 적는다.

- [ ] **Step 12: 운영 암호화 키를 만들고 시크릿 다섯을 넣는다(값 안 찍음)**

`$SP/km-enc-key.py`(Write 도구 · 역빗금 없음):
```python
# 카톡 묵상 암호화 키(32바이트 무작위 base64)를 .env 끝에 더한다(계획 T24) — 이미 있으면 그대로 · 값은 찍지 않는다
#   python km-enc-key.py PROD | DEV
import base64
import os
import sys

ENV = "C:/Projects/bible-memorize-church-app-v2/.env"
NL = chr(10)
which = sys.argv[1] if len(sys.argv) > 1 else ""
if which not in ("DEV", "PROD"):
    sys.exit("쓰는 법: python km-enc-key.py PROD | DEV")
name = "KAKAO_MEMO_ENC_KEY_" + which
raw = open(ENV, "rb").read().decode("utf-8")
for line in raw.splitlines():
    if "=" in line and line.split("=", 1)[0].strip() == name and line.split("=", 1)[1].strip():
        print(name, "이미 있음 — 그대로 둔다(값은 찍지 않음)")
        sys.exit(0)
val = base64.b64encode(os.urandom(32)).decode("ascii")
sep = "" if raw == "" or raw.endswith(NL) else NL
with open(ENV, "ab") as f:
    f.write((sep + name + "=" + val + NL).encode("utf-8"))
print(name, "만들어 .env 끝에 더함(32바이트 · 값은 찍지 않음)")
```
```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
python "$SP/km-enc-key.py" PROD
python "$SP/km-secrets.py" xnomlgydifiqiybervtf KAKAO_MEMO_REST_KEY=KAKAO_MEMO_REST_KEY_PROD KAKAO_MEMO_CLIENT_SECRET=KAKAO_MEMO_CLIENT_SECRET_PROD KAKAO_MEMO_REDIRECT=@https://gocheok.onlybible.kr/kakao/ KAKAO_MEMO_ENC_KEY=KAKAO_MEMO_ENC_KEY_PROD KAKAO_MEMO_KEY_VER=@1
supabase secrets list --project-ref xnomlgydifiqiybervtf -o json 2>/dev/null | PYTHONIOENCODING=utf-8 python -c "import json,sys; print(sorted(x['name'] for x in json.load(sys.stdin) if x['name'].startswith('KAKAO_MEMO_')))"
```
기대: `KAKAO_MEMO_ENC_KEY_PROD 만들어 .env 끝에 더함` · `넣음(운영): KAKAO_MEMO_REST_KEY, KAKAO_MEMO_CLIENT_SECRET, KAKAO_MEMO_REDIRECT, KAKAO_MEMO_ENC_KEY, KAKAO_MEMO_KEY_VER` · 이름 다섯(`PREV` 없음). 친구에게: 「`.env` 에 운영 암호화 키가 생겼어요 — 이 키를 잃으면 모든 연결을 다시 받아야 하니 `.env` 를 따로 보관해 주세요.」

- [ ] **Step 13: 크론 둘(운영 전용 · 주소 자리표를 채운 사본으로)**

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
cd C:/Projects/v2-wt/kakao-memo
sed 's#YOUR_API_URL#https://xnomlgydifiqiybervtf.supabase.co/functions/v1/api#g' supabase/kakao_memo_cron.sql > "$SP/kakao_memo_cron.prod.sql"
grep -c 'YOUR_API_URL' "$SP/kakao_memo_cron.prod.sql"
supabase db query --workdir "$SP/supa-prod" --linked "select count(*) as users from public.users"
supabase db query --workdir "$SP/supa-prod" --linked -f "$SP/kakao_memo_cron.prod.sql"
supabase db query --workdir "$SP/supa-prod" --linked "select jobname, schedule, (command like '%x-internal-key%') as hdr, (command like '%edu_remind_service_key%') as vault, (command like '%sb_secret%' or command like '%eyJ%') as keytext from cron.job where jobname like 'kakao-memo-%' order by jobname"
python tools/sql-applied.py record supabase/kakao_memo_cron.sql --prod
```
기대: 자리표 `0` · users 사백 넘음 · 두 줄 `kakao-memo-5 | 0 20 * * * | t | t | f` · `kakao-memo-5b | 20 20 * * * | t | t | f`(명령에 키 글자 없음).

- [ ] **Step 14: 운영 스모크(읽기만 · 문 닫힘 기대값) · 보안 점검**

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
cd C:/Projects/v2-wt/kakao-memo
EXPECT_DOOR=closed bash tests/kakao-memo-smoke.sh prod 2>&1 | grep -E "^대상|^문 |문 값|^  X|^통과"
bash tests/smoke-readonly.sh 2>&1 | tail -4
supabase db query --workdir "$SP/supa-prod" --linked -f C:/Projects/church-admin/supabase/sql/check-authenticated-exposure.sql
python tools/security-check.py --only AE 2>&1 | tail -6
```
기대: 스모크 `대상: 운영` · `문 kakaoMemoOpen = None (prod)`(문 값 없음 = 닫힘) · `o 문 값 = closed` · `X` 줄 없음 · 마지막 줄 `실패 0`(⚠️ `prod` 를 빼면 개발을 본다 · 누가 미리 문 값을 `"test"` · `"on"` 으로 넣어 두었으면 `X 문 값 = test  (기대 closed)` — 크론 · 시크릿이 들어간 지금 그 문 값대로 열리니 **바로 멈추고 친구에게**(T25 의 친구 뜻 확인 전) · 스모크는 읽기만 한다 — 문 값을 고치지 않는다) · 읽기 스모크 실패 0 · 노출 점검 **0행** · `✅ A. …` · `✅ E. …` · 「새로 나온 것: 위험 0 · 검토 0」. 한 줄이라도 걸리면 멈추고 친구에게.

- [ ] **Step 15: 👤 친구에게 묻고 알린다**

친구에게 한글로:
1. 「운영자가 성도님 계정을 지울 때의 절차가 어디에 적혀 있나요(교회 어드민 `CLAUDE.md` 96줄 근처 · 다른 노트)? 그 자리에 『지우기 전에 `internalKakaoMemoPurge {user_id}`』 한 줄을 둘지 정해 주세요.」 → 답을 `docs/notes/kakao-memo.md` 「계정 지우기」 끝에 적는다(교회 어드민 저장소는 고치지 않는다 — 친구가 정하면 그 저장소 일로).
2. 알릴 것 없음(해당 없음): 카톡 묵상은 교회 어드민 카카오 로그인과 **다른 앱**(1639122)이라 교회 어드민 `CLAUDE.md` 비상 절차 ④(카카오 시크릿 바꿀 곳) · `privacy.html` 과 상관없고, 0단계 8(동의 화면 방침 주소)은 「없음」(비즈 앱 아님)이다.
3. 보고: 올린 커밋 수(`git log --oneline <옛 origin/main>..HEAD | wc -l`) · 판(`APP_BUILD`) · Step 6~7 · Step 10 표식 · Step 10b since · 크론 둘 · 「문이 닫혀 있어 성도님께는 아직 안 보인다」 · 다음 T25(🧪 열기 — 뜻 · 날짜를 여쭘).
4. 어린 부서 보호자 확인: 「카카오 항목이 든 방침이 운영에 보인 것을 확인하고, 그때 + 6시간 뒤 첫 정시 `<since>`(KST)를 보호자 확인의 기준 시각으로 적었습니다(main · 운영 · 개발 api 모두). 이 기능 전에 보호자 확인을 마친 어린이는 카톡 묵상을 켤 때 보호자 확인 판을 한 번 더 봅니다(그 확인은 카톡 묵상 연결에만 적히고, 끄면 함께 지워져 다시 켤 때 판이 다시 뜹니다).」 — Step 10b 를 건너뛰었으면(방침을 미룸) 대신 「기준 시각이 아직 빈 값이라 어린 부서는 카톡 묵상을 켤 수 없습니다 — 방침이 나간 뒤 채웁니다」.

1 의 답을 노트에 적었으면 (Edit 결과를 본 **다음 응답에서** · 도구 함정 ③ — 그 전에 `git diff --cached --stat`) 경로 커밋(`git add -- docs/notes/kakao-memo.md` · `docs(kakao-memo): 계정 지우기 절차 자리`) → `git push origin HEAD:main`(문서만 — bump 없음).

- [ ] **Step 16: 다음 날 아침 — 크론이 「닫힘」 줄을 남겼는지**

`$SP/km-pushlog.sql`(Write 도구 — T25 도 쓴다)
```sql
-- 카톡 묵상 회차 기록(읽기만 · 계획 T24 · T25) — 최근 사흘
select to_char(sent_at at time zone 'Asia/Seoul', 'MM-DD HH24:MI') as kst, total, sent, failed, ok, note
from public.push_log
where mode = 'kakao-daily' and sent_at > now() - interval '3 days'
order by sent_at;
```
```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-prod" --linked -f "$SP/km-pushlog.sql"
```
기대(배포 다음 날 05:30 뒤): 두 줄 `05:00 … run:a · state:closed …` · `05:20 … run:b · state:closed …` · `total 0`. 줄이 없으면 크론 · Vault 를 본다(`select jobname, status, return_message from cron.job_run_details d join cron.job j using (jobid) where j.jobname like 'kakao-memo-%' order by start_time desc limit 4`).

---

## Task 25: 🧪 문 열기 — 첫 관문 ㉠㉡ · 실기기 다섯 · 사흘 지켜보기

**왜:** 스펙 2단계 뒷부분. 개발 · 운영이 같은 카카오 앱 「성경말씀 암송 (고척교회)」이라, **앱 멤버가 아닌 계정**에게 권한 신청 없이 「나에게 보내기」가 되는지 · 처음 연결한 계정이 끈 뒤 카카오 쪽 메시지 동의가 사라지는지는 개발 관문 ②(가족 계정)를 뺐으므로(친구 12-24 밤 「가족시험은 빼주세요」) **운영 🧪 성도님 계정으로 여기서 처음 본다**(Step 4 ㉠ — 막는 관문 · 통과하지 못하면 T26 으로 가지 않는다). 담당자가 연결 → 끄기를 해도 **📤 공유가 그대로**인지(㉡ · 같은 앱 JS 키일 수 있어서)도 가볍게 본다. 교회 어드민 카카오 로그인은 다른 앱이라 해당 없다. 막히면 문을 닫고 친구와 다시. 메모리 `confirm-go-live-scope-and-date` — 「켜 주세요」 ≠ 모두에게 지금. 운영 문을 열기 전에, 이 기능 전에 보호자 확인을 마친 어린이(옛 확인)에게 **보호자 확인 판**이 뜨는지를 개발에서 카카오 메시지 · 연결 없이 본다(Step 1b — 옛 보호자 확인은 친구 12-24 답 (가) 「한 번 더 받기」 · 결정 파일 `.superpowers/sdd/km-guardian-decision.md`).

**Files:**
- Modify: `docs/notes/kakao-memo.md`(첫 관문 · 실기기 · 사흘 결과 · 상태) · `docs/backlog.md`(상태 줄)
- (실기기에서 고칠 것이 나오면) 그 파일 + 시험 — 실패 시험부터 · release
- Create(저장소 밖): `$SP/km-door-test-prod.sql` · `$SP/km-door-close-prod.sql` · `$SP/km-devices.md`
- 다시 씀(저장소 밖 · T22 가 만든 것 — 없으면 T22 Step 2 · Step 5b 의 같은 글로 Write 도구로 다시): `$SP/km-dev-child.sql` · `$SP/km-dev-door-on.sql` · `$SP/km-dev-door-test.sql` · `$SP/km-dev-door-restore.sql`

**Interfaces:**
- Consumes: T24 운영(문 닫힘 · 크론 · 시크릿) · T23 방침이 **운영에 나감**(T24 Step 10 방침 2 이상 — 아니면 이 Task 를 하지 않는다) · `$SP/km-pushlog.sql` · `tests/kakao-memo-smoke.sh prod` · `tests/kakao-memo-privacy.test.cjs` 의 `GATE` · `$SP/km-gates.md`(`offRevokes` · `phoneNoPw` 의 「동의 누름」 — Step 5 ①) · 옛 보호자 확인 — (가) 「한 번 더 받기」 12-24 풀림(T20c 다시 받는 길 · 결정 파일) · T24 Step 10b `KM_GUARDIAN_SINCE` 채움(빈 값 아님 · since ≤ 지금 — Step 1b 첫 명령으로 확인 · 개발 api 도 같은 코드 · 운영 api 도 실음 — `$SP/km-gates.md` 「운영 api since 반영」 줄 · Step 1b 첫 명령으로 확인) · T22 Step 5b 개발 어린이 시험 계정 「카톡시험어린이」(교회학교 · 초등부 · 3학년 · `http://127.0.0.1:8765/` · 앱 전체 보호자 확인이 since 앞 = 옛 확인) · 👤 친구 「🧪 로 연다」 뜻 · 날짜.
- Produces: 개발 보호자 확인 판 결과(Step 1b · `$SP/km-gates.md` 끝 줄) · 운영 `kakaoMemoOpen = "test"` · 첫 관문 결과(㉠ 동의 화면 캡처 ↔ 관문 ② · 확인 메시지 도착 · ㉡ 📤 공유) · `$SP/km-devices.md`(실기기 다섯 · 카드가 닿는 곳) · 사흘 push_log `kakao-daily` `state:ran` · monitor 조용.

- [ ] **Step 1: 👤 친구 — 뜻과 날짜를 확인받는다**

친구에게: 「카톡 묵상을 **🧪 시험 참여자에게만** 열까요? 오늘 열면 🧪 분들의 ⚙️ 설정에 「💬 카톡으로 묵상 받기」 칸이 보이고(묵상 창 · 첫 화면에는 안 보여요 — 12-24 결정대로 설정 하나), 연결하신 분께 내일 새벽부터 카드가 갑니다. ㉠ 에 함께해 주실 🧪 성도님 한 분(카카오 앱 「성경말씀 암송 (고척교회)」에 연결된 적 없는 분 — 개발 시험에 쓰지 않은 카카오 계정)도 정해 주세요.」
기대: 「🧪 로 · 오늘(또는 날짜)」 · ㉠ 성도님. 「모두에게」라고 하면 이 Task 를 먼저 하고 T26 은 따로라고 다시 말씀드린다.

- [ ] **Step 1b: 개발에서 보호자 확인 판 보기 — 카카오 메시지 없음 · 연결 없음(컨트롤러가 이 PC 크롬으로 · 개발 DB · 운영 문을 열기 전에)**

T24 Step 10b 가 `KM_GUARDIAN_SINCE` 를 채우고 개발 api 도 같은 코드로 올렸다(운영 api 는 T24 Step 11 — 방침을 미뤘으면 Step 10b ⑦ — 이 올리고 `$SP/km-gates.md` 에 「운영 api since 반영」 줄을 적었다). T22 Step 5b 에서 만든 개발 어린이 시험 계정 「카톡시험어린이」는 앱 전체 보호자 확인 시각이 since 앞이라 「옛 확인」이다 — 💬 를 누르면 서버가 `guardian-renew` 를 주고 화면이 **보호자 확인 판**을 띄워야 한다.

먼저 since 가 채워져 있고 지금보다 앞인지(T26 도 이 확인에 기댄다):
```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
cd C:/Projects/v2-wt/kakao-memo
node -e 'const m=require("fs").readFileSync("supabase/functions/api/kakao-memo.ts","utf8").match(/export const KM_GUARDIAN_SINCE = "([^"]*)";/); const v=m?m[1]:null; const t=Date.parse(v||""); console.log("since", v===null?"못 찾음":(v===""?"빈 값":v), "·", isNaN(t)?"시각 아님":(t<=Date.now()?"지금보다 앞(좋다)":"미래"));'
grep -n '운영 api since 반영' "$SP/km-gates.md"
```
기대: `since 20..-..-..T..:00:00+09:00 · 지금보다 앞(좋다)`(KST 정시 · 해는 T24 Step 10b 를 한 날). `빈 값`(T24 Step 10b 를 안 함) · `미래`(그 시각이 지난 뒤에) · `못 찾음` · `시각 아님` 이면 **이 Task 를 멈춘다** — 빈 값이면 어린이는 모두 막히고, 미래면 판 대신 막힘 글이 나온다. 둘째 명령은 `운영 api since 반영: <since> · <커밋 해시>` 꼴 줄이 있고 그 since 가 첫 줄의 since 와 **같은 값**이어야 한다 — 줄이 없거나 since 가 다르면 **이 Task 를 멈춘다**(운영 api 가 since 를 싣지 않았을 수 있다 — 그러면 운영의 옛 확인 어린이가 판 대신 막힘 글을 본다 → 컨트롤러가 T24 Step 10b ⑦ 로 운영 api 를 다시 올린 뒤 이 Step 을 다시).

개발 계정 · 문 · 포트를 본다:
```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-dev" --linked "select count(*) as users from public.users"
supabase db query --workdir "$SP/supa-dev" --linked "select value from public.app_config where key = 'kakaoMemoOpen'"
supabase db query --workdir "$SP/supa-dev" --linked -f "$SP/km-dev-child.sql"
netstat -ano | grep -E ':8765 .*LISTENING' || echo "8765 비어 있음"
```
기대: users 백 아래(200 을 넘으면 link 가 운영 — 멈춘다) · 문 값 0행(T22 Step 18 이 되돌린 값 — 한 행이면 그 값을 적어 두고 끝에서 그 값으로 되돌린다) · `child_rows 1 · guardian_ok 1 · km_links 0`(`child_rows 0` 이면 T22 Step 5b 를 건너뛴 것 — 지금 만들면 확인 시각이 since 뒤라 판이 안 뜬다 · `users` 는 고치지 않는다 → 멈추고 컨트롤러에게) · `8765 비어 있음`(누가 쓰고 있으면 멈추고 친구에게 그 PID 만 알린다).

개발 문을 이 Step 동안만 `"on"`(어린이 계정은 🧪 명단이 아니다):
```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-dev" --linked -f "$SP/km-dev-door-on.sql"
```
기대: `kakaoMemoOpen | "on"`.

Bash 도구 `run_in_background: true` 로 서버를 띄운다(T22 Step 3 과 같다):
```bash
cd C:/Projects/v2-wt/kakao-memo && python -m http.server 8765 --bind 127.0.0.1
```
```bash
sleep 2; netstat -ano | grep -E ':8765 .*LISTENING' | awk '{print $NF}' | head -1 > "C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad/km-8765.pid"
cat "C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad/km-8765.pid"
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8765/
```
기대: PID 한 줄 · `200`.

이 PC 크롬(전역 지침 — `list_connected_browsers` 로 이 PC 를 고른 뒤) 새 탭에서:
1. `http://127.0.0.1:8765/`(T22 Step 5b 와 같은 주소) — 위에 「개발 DB」 띠 · 「카톡시험어린이」로 로그인된 채인지. 나가 있으면 같은 신원(교회학교 · 초등부 · 3학년 · 「카톡시험어린이」)으로 보호자 체크하고 다시 로그인한다 — 서버의 앱 전체 보호자 확인 시각(`users.guardian_ok_at`)은 비었을 때 한 번만 적혀 그대로 since 앞이다(옛 확인).
2. 새로 고침 → ⚙️ 설정 「💬 카톡으로 묵상 받기」 칸이 보인다 → [켜기] → 연결 판 [카카오로 연결하기] → **보호자 확인 판**: 제목 「💬 보호자(부모님) 확인」 · 단추 「보호자(부모님)가 확인했어요」 · 「닫기」.
3. 판 글을 읽어(`get_page_text` 등) **`js/kakao-memo.js` 의 `kmGuardianHtml()` 이 내는 글과 같은지** 본다 — 글을 이 지시문에 옮겨 적지 않는다(T23 고침 1 · 최종 검토 고침 B 로 줄이 늘었다 · 12-25 지금 일곱 줄 + 링크 「📄 전체 개인정보 안내 보기」). 결정 파일(`.superpowers/sdd/km-guardian-decision.md`)의 옛 「판 본문」은 대조에 쓰지 않는다. 그 함수가 내는 글을 줄마다 뽑는다(이 PC · 파일 읽기만):
```bash
cd C:/Projects/v2-wt/kakao-memo
node -e 'const s=require("fs").readFileSync("js/kakao-memo.js","utf8"); const a=s.indexOf("function kmGuardianHtml()"); const b=s.indexOf("\n}", a); const f=new Function(s.slice(a, b + 2) + " return kmGuardianHtml();"); f().replace(/<\/p>/g, "\n").replace(/<[^>]+>/g, "").split("\n").map((x) => x.trim()).filter(Boolean).forEach((x, i) => console.log(i + 1, x));'
```
   기대: 번호 붙은 줄(12-25 지금 여덟 — 끝은 링크 글)이 **모두 판 글에 그 차례대로** 있다(띄어쓰기 · 문장 부호까지 · 「언제든」 없음). 하나라도 없거나 다르면 「판 글이 다르다」 → 아래 갈림.
4. **「닫기」** → 판이 닫히고 아무 일도 없다(확인 번호 판 · 알림 글 없음 · 주소 그대로 `127.0.0.1:8765`). 「보호자(부모님)가 확인했어요」 · 링크는 누르지 않는다. 로그아웃하지 않고 탭을 닫는다.

⚠️ **「보호자(부모님)가 확인했어요」는 누르지 않는다** — 누르면 확인 번호 → 카카오로 넘어간다. 이 PC 크롬의 카카오 계정(친구)이 이미 앱 1639122 에 동의해 있으면 카카오가 묻지 않고 바로 되돌아와(리다이렉트는 시크릿 `KAKAO_MEMO_REDIRECT` 글자 그대로라 127.0.0.1 로 열어도 막히지 않는다) **개발 어린이 계정에 친구 카카오가 연결**되고, 그것을 끄면(`kmOff` = `talk_message` 철회) 동의가 앱 단위라 **친구의 운영 받기까지 끊긴다**. 확인 → 확인 번호 → 카카오 → kmFinish 가 그 사람 줄(`kakao_memo_links.guardian_ok_at`)에 확인을 적는 길은 api 시험 ⑩b(`tests/kakao-memo-api.test.cjs`)가 덮는다(받기 쪽은 `tests/kakao-memo-daily.test.cjs` ⑩b).

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-dev" --linked -f "$SP/km-dev-child.sql"
supabase db query --workdir "$SP/supa-dev" --linked -f "$SP/km-dev-door-restore.sql"   # 처음 값이 0행일 때 — 한 행이었으면 그 값으로(예 "test" 면 km-dev-door-test.sql)
taskkill //PID "$(cat "$SP/km-8765.pid")" //F
netstat -ano | grep -E ':8765 .*LISTENING' || echo "8765 비어 있음"
```
기대: `child_rows 1 · guardian_ok 1 · km_links 0`(「닫기」는 아무것도 쓰지 않는다 — 이 계정의 개발 `kakao_memo_links` 줄 0) · `door_rows 0`(또는 처음 값) · `8765 비어 있음`. **내가 띄운 PID 만** 끈다. `$SP/km-gates.md` 끝에 한 줄: 「T25 Step 1b 개발 보호자 확인 판: 뜸 · 글 같음 · 닫기 뒤 km_links 0」.
갈림(모두 개발 문을 먼저 되돌리고 **운영 문을 열지 않고** 멈춘다 → 컨트롤러에게):
- 판 대신 「지금은 연결할 수 없어요」 글(서버 `closed` · 화면은 문 캐시를 새로 받는다) → 개발 api 에 since 가 안 실렸다(T24 Step 10b 의 개발 배포를 빠뜨림 — since 빈 값) 또는 since 가 아직 미래(어린 부서 + since 를 못 씀 = 확인 기록과 상관없이 `closed` · `kakao-memo.ts` `kmFront` 의 `kmSinceReady`) → 컨트롤러가 `git status` 를 본 뒤 `python tools/deploy-fn.py api --dev --allow-ahead` 로 다시 올리고(미래면 그 시각이 지난 뒤) 이 Step 을 다시. (개발 문 · 문 캐시 탓으로 짚지 않는다 — 문은 위에서 `"on"` 을 봤다.)
- 판 대신 「보호자(부모님) 확인을 마친 뒤에 쓸 수 있어요」 글(서버 `guardian`) → 이 계정에 앱 전체 보호자 확인이 없다(`km-dev-child.sql` 의 `guardian_ok` 를 다시 본다 — `users` 는 고치지 않는다).
- 판 없이 확인 번호 판 · **두 번째 판**(제목 「💬 카카오에서 동의하기」 · 단추 「카카오 화면 열기」 — PC · 폰이면 「💬 카카오톡에서 동의하기」 · 「카카오톡 열기」 · `kmTalkHtml`) · 카카오 화면이 나옴 → 이 계정의 확인 시각이 since 뒤이거나 판정이 어긋남 — **그 자리에서 멈추고 어떤 단추 · 링크도 누르지 않는다**(두 번째 판이면 「닫기」만 · 아니면 탭을 닫는다). ⚠️ 이 PC 크롬의 카카오(친구)는 이미 앱 1639122 에 동의해 있어 **동의 화면 없이 곧바로 연결될 수 있다** — 「카카오 화면 열기」 · 「카카오톡 열기」를 누르면 친구 카톡에 확인 메시지가 가고 개발 어린이 계정에 친구 카카오가 연결된다(지우려면 `kmOff` = 앱 단위 철회라 친구의 운영 받기까지 흔들린다).
- 입구가 안 보임 → 기기의 보호자 표시가 없다(다시 로그인할 때 보호자 체크를 빠뜨림) 또는 문 캐시 — 새로 고침 · 다시 로그인 뒤에도 안 보이면 멈춘다.
- 판 글이 다르거나 `km_links` 가 0 이 아님 → 멈춘다.

- [ ] **Step 2: 운영 문을 `"test"` 로(파일로 · users 사백 확인)**

Write 도구로 두 파일:

`$SP/km-door-test-prod.sql`
```sql
-- 운영 전용(계획 T25) — users 가 400 보다 적으면 운영이 아닐 수 있어 멈춘다
do $$ begin
  if (select count(*) from public.users) < 400 then raise exception 'users 가 400 보다 적다 — 운영이 아닐 수 있어 멈춘다'; end if;
end $$;
insert into public.app_config(key, value) values ('kakaoMemoOpen', '"test"'::jsonb)
on conflict (key) do update set value = excluded.value, updated_at = now();
select key, value from public.app_config where key = 'kakaoMemoOpen';
```

`$SP/km-door-close-prod.sql`(막힐 때 바로 쓰는 닫기 — `docs/notes/kakao-memo.md` 「거두는 법」 1 의 SQL 과 같은 글 · 스크래치가 지워져도 노트에서 다시 만든다)
```sql
-- 운영 전용 — 문을 닫는다(그날부터 안 보낸다 · 이미 연결한 분도 상태 기억이 있는 기기의 설정에서 끌 수 있다)
do $$ begin
  if (select count(*) from public.users) < 400 then raise exception 'users 가 400 보다 적다 — 운영이 아닐 수 있어 멈춘다'; end if;
end $$;
insert into public.app_config(key, value) values ('kakaoMemoOpen', '"off"'::jsonb)
on conflict (key) do update set value = excluded.value, updated_at = now();
select key, value from public.app_config where key = 'kakaoMemoOpen';
```
```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
cd C:/Projects/v2-wt/kakao-memo
supabase db query --workdir "$SP/supa-prod" --linked -f "$SP/km-door-test-prod.sql"
ANON="$(grep -o 'sb_publishable_oLtieT[^"]*' js/config.js | head -1)"
curl -s -X POST "https://xnomlgydifiqiybervtf.supabase.co/functions/v1/api" -H "Content-Type: application/json" -H "apikey: $ANON" -H "Authorization: Bearer $ANON" -d '{"action":"getConfig","key":"kakaoMemoOpen"}'; echo
EXPECT_DOOR=test bash tests/kakao-memo-smoke.sh prod 2>&1 | grep -E "^대상|^문 |문 값|^  X|^통과"
```
기대: `kakaoMemoOpen | "test"` · `{"ok":true,"value":"test"}` · 스모크 `o 문 값 = test` · `X` 줄 없음 · `통과 N · 실패 0`(문 값 test 기대값 — kmStart(없는 계정) 은 closed).

- [ ] **Step 3: 👤 🧪 에게만 보이는지**

친구에게: 「앱을 완전히 닫았다 다시 열어 주세요. ① 친구 폰(🧪) — ⚙️ 설정에 「💬 카톡으로 묵상 받기」 칸이 보이나요? 묵상 창과 첫 화면에는 **안 보이나요**(12-24 친구 결정 — 설정 하나)? ② 🧪 아닌 계정(가족 폰 등) — 설정에도 **안 보이나요**?」
기대: ① 설정에 보임 · 묵상 창 · 첫 화면에 안 보임 ② 설정에도 안 보임. ① 에서 묵상 창 · 첫 화면에 보이면 `KM_ENTRY_MED` · `KM_ENTRY_HOME` 이 `false` 인지 본다(T22c). ② 에서 보이면 **바로 닫는다**(`km-door-close-prod.sql`) → `kmVisible()` 판정(T17)을 실패 시험부터 고친다.

- [ ] **Step 4: 👤 첫 관문 ㉠ — 앱 멤버가 아닌 🧪 성도님(처음 연결 · 끈 뒤 철회 · 확인 메시지 2통)**

⚠️ 개발 관문 ②(가족 계정 · T22 Step 11)는 친구 뜻으로 뺐다(12-24 밤) — **앱 멤버가 아닌 계정에 권한 신청 없이 나에게 보내기가 되는지, 처음 연결한 계정이 끈 뒤 카카오 쪽 『카카오톡 메시지 전송』 동의가 사라지는지(`offRevokesFirst`)를 여기서 처음 본다.** 막는 관문이다 — 통과하지 못하면 T26 으로 가지 않는다.

친구에게: 「㉠ 성도님 폰에서 설정 [켜기] → [카카오로 연결하기] → 카카오 동의 화면을 **캡처**해 주세요(무엇을 묻는지 · 「필수」 표시 · 앱 이름) → 동의 → 「✅ 연결됐어요 …」 → 그분 카톡 『나와의 채팅』에 확인 메시지가 왔나요?」

```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-prod" --linked "select count(*) as links, count(*) filter (where broken_at is null) as live from public.kakao_memo_links"
```
기대: `links 1 live 1` · 확인 메시지 도착 · 캡처가 관문 ②(`km-gates.md` · `GATE.nickAsked`) · 0단계 앱 이름과 **같다**.

이어서 친구에게(`offRevokesFirst` · 확인 메시지 1통 더): 「㉠ 성도님 폰 설정에서 [끄기] → 카카오톡 › 설정 › 카카오계정 › 연결된 서비스 관리 › 「성경말씀 암송 (고척교회)」에서 『카카오톡 메시지 전송』이 **사라지고** 앱 연결은 **남았나요**? → 다시 설정 [켜기] → [카카오로 연결하기](동의 화면이 다시 떠야 정상) → 확인 메시지」 → `km-gates.md` 에 `offRevokesFirst`(예/아니오) · `links 1 live 1` 다시.
- `offRevokesFirst = 아니오`(끈 뒤에도 카카오에 메시지 동의가 남음): 문은 닫지 않아도 된다(우리 줄 · 토큰을 지워 보내기는 이미 멈춘다) — **T26 전에** 끈 뒤 문구에 카카오 쪽에서 거두는 곳을 더하는 고침(T22 Step 15 꼴 · 실패 시험 → 고침 → 커밋 → bump → 푸시)을 한다. 앱째 사라졌으면 `grep -c 'user/unlink\|user/logout' supabase/functions/api/kakao-memo.ts` 가 0 인지 보고 T22 Step 10 과 같이 판단한다.
- 콜백이 「카카오가 보내기를 막았어요. 교회에 알려 주세요」(`send-denied` — 권한 없음 `-5` 등)면 **바로 문을 닫는다**(`km-door-close-prod.sql`) → 친구와 다시: [추가 기능 신청] 권한 신청(심사) 또는 기능 접기(이 계획 밖).
- 캡처가 다르면(별명 동의가 붙음/안 붙음 · 앱 이름이 다름) **문을 닫고**: `tests/kakao-memo-privacy.test.cjs` 의 `GATE` 를 운영 화면대로 고침 → 시험 실패 확인 → 👤 친구에게 **지금 스토어 심사 중인 판이 있는지 다시 여쭘**(T23 Step 1 의 답은 며칠 전 것 · 메모리 `no-policy-changes-during-play-review`) — 있으면 문을 닫은 채 심사가 끝난 뒤에 이어 간다 → T23 Step 9 의 그 줄대로 세 자리 고침 → 통과 → 경로 커밋 → `python tools/bump.py` → 푸시 → 라이브 표식(T24 Step 10 꼴) → 다시 `km-door-test-prod.sql`.

- [ ] **Step 5: 👤 첫 관문 ㉡ — 담당자(친구) 운영 연결 → 끄기 → 📤 공유 → 다시 연결(확인 메시지 2통 — ① 연결 · ④ 다시 연결)**

⚠️ 동의는 앱 단위다 — 이 뒤 친구가 운영에서 다시 켜 두면, 그 뒤 개발 시험에는 친구 카카오 계정을 쓰지 않는다(개발 끄기가 운영 받기를 끊는다).

친구에게: 「① 친구 폰 설정에서 연결(동의 화면에 무엇이 뜨는지도 봐 주세요 — 『카카오톡 메시지 전송』 하나만 물어야 정상 · T22 Step 10 끄기에서 `offRevokes = 예`였고, 그 뒤 Step 12(폰)에서 카카오 동의를 누르지 않았고(`km-gates.md` `phoneNoPw` 칸 「동의 누름 아니오」) 다시 연결하지도 않았으면 메시지 동의가 거둬진 상태라 동의 화면이 떠야 정상 — 그런데 안 뜨면 적어 두고 **문을 닫는다** · Step 12 에서 동의를 눌렀으면 동의가 다시 생겨 안 뜨는 것도 정상이니 적어 두고 계속) → 확인 메시지 ② 설정에서 끄기 → 카카오톡 › 연결된 서비스 관리 › 『성경말씀 암송 (고척교회)』가 **그대로 남고** 『카카오톡 메시지 전송』만 사라졌나요(여기서 항목 하나만 거두는 화면도 봐 주세요 — 관문 ①과 같은지) ③ 회원 앱 「이번 주 말씀」 카카오톡으로 보내기(📤)가 그대로 되나요 ④ 사흘 지켜보기용으로 친구 폰을 **다시 연결**해 주세요(확인 메시지 1통 더).」
기대: ② 남음 · 메시지 동의만 사라짐 ③ 공유 그대로. ② 에서 앱째 사라지거나 ③ 공유가 막히면 **문을 닫고** 멈춘다(철회 코드를 친구와 다시). ② 의 「항목 하나만 거두기」가 관문 ①과 다르면 Step 4 의 「캡처가 다르면」과 같은 길로 `GATE.oneItemRevoke` · 세 자리.

- [ ] **Step 6: 👤 실기기 다섯 — 연결 · 돌아오는 길 · 카드가 닿는 곳**

친구에게 기기 다섯을 정해 달라고 한다(🧪 계정 · 그 기기 주인의 카카오 — 기기마다 확인 메시지 1통 · 연결해 둔 동안 아침 카드 1통): ⓐ 갤럭시 + 플레이 앱 ⓑ 삼성 인터넷이 기본 브라우저인 안드로이드(앱 없음) ⓒ 아이폰 + 앱 ⓓ 아이폰 사파리(앱 없음) ⓔ PC.
각 기기에서: 연결 시작 자리(⚙️ 설정) → 카카오 화면(비밀번호를 물었나) → 콜백의 돌아가기 단추 글 · 누르면 간 곳 → 다음 날 카드 「묵상 펴 보기」를 누르면 간 곳(앱 묵상 창 · 브라우저 묵상 창 · 로그인 화면) → 아이폰 사파리에서 다시 로그인했나.

결과를 `$SP/km-devices.md` 에 Write 도구로:
```markdown
# 카톡 묵상 실기기 다섯(T25 · 운영 🧪)
| 기기 | 연결 시작 | 카카오 화면(비밀번호?) | 콜백 단추 · 간 곳 | 카드 단추 · 간 곳 | 다시 로그인? | 고칠 것 |
|---|---|---|---|---|---|---|
| ⓐ 갤럭시 플레이 앱 | | | | | | |
| ⓑ 삼성 인터넷 기본 폰 | | | | | | |
| ⓒ 아이폰 앱 | | | | | | |
| ⓓ 아이폰 사파리 | | | | | | |
| ⓔ PC | | | | | | |

판단(친구): 아이폰 앱 쓰시는 분이 사파리에서 다시 로그인하는 것을 1판에서 받아들인다 — 예/아니오 · 사파리에 `?w=kmed` 로 왔을 때 「앱에서 열기(gocheokmemorize://meditation)」 띠 — 필요/필요 없음(필요하면 새 작은 Task · 이 계획 밖)
```
기대: 다섯 모두 연결 성공 · 돌아가기 단추가 설계 「돌아가기 표」대로 · 카드가 설계 「기기별로 닿는 곳」대로.

- [ ] **Step 7: 고칠 것이 나오면 — 실패 시험 → 고침 → release(막히면 문부터 닫는다)**

성도님께 틀린 말 · 막힌 길이면 **먼저** `km-door-close-prod.sql`. ⚠️ 개발(localhost)에서 다시 시험할 때는 **운영에 묶이지 않은 카카오 계정**으로 — 같은 앱이라 개발 끄기(`kmOff` = `talk_message` 철회)는 같은 계정의 운영 받기도 끊는다(사실 표 C · 친구 · 🧪 실기기 계정으로 끄면 운영 회차가 말없이 scope 끊김이 되고 Step 8 의 sent · live 수가 흔들린다). 고침은 그 자리의 시험 파일(`tests/kakao-memo-callback.test.cjs` · `tests/kakao-memo-front.test.cjs` · `tests/kakao-memo-api.test.cjs`)에 실패 시험부터 → 고침 → `node --test tests/kakao-memo-*.test.cjs 2>&1 | grep -E "^# (pass|fail)"` 가 `# fail 0` → 경로 커밋 → 화면이면 `python tools/bump.py` · 푸시 · 라이브 표식(T24 Step 8~10) / 서버면 푸시 → `python tools/deploy-fn.py api --prod --dry-run` → 배포 → `EXPECT_DOOR=test bash tests/kakao-memo-smoke.sh prod`(문을 닫아 둔 채면 `EXPECT_DOOR=closed`) → 문을 닫았으면 `km-door-test-prod.sql` 로 다시.

- [ ] **Step 8: 사흘 — 아침마다 회차 기록 · 카드 도착 · monitor**

연 다음 날부터 사흘, 아침(07:30 뒤)마다:
```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-prod" --linked -f "$SP/km-pushlog.sql"
supabase db query --workdir "$SP/supa-prod" --linked "select count(*) as links, count(*) filter (where broken_at is null) as live, count(*) filter (where sent_on = (now() at time zone 'Asia/Seoul')::date) as sent_today from public.kakao_memo_links"
gh run list --workflow monitor.yml --limit 1 --json conclusion,createdAt -q '.[0] | .createdAt + " " + .conclusion'
```
기대: 오늘 05:00 줄 `run:a · state:ran` · `sent` = 연결 수(`live`) · `failed 0` · `ok t` · 05:20 줄 `run:b` 는 `total 0`(다 보냈다) · `sent_today = live` · monitor `success`. 👤 친구에게: 「오늘 새벽 카드가 왔나요(친구 · ㉠ 성도님 · 실기기 분들) · 텔레그램 경보가 왔나요?」 — 묵상이 준비되지 않은 날은 `state` 가 준비 안 됨으로 적히고 아무도 안 받는 것이 맞다.
`system:` · `breaker:1` · `remaining > 0` · 경보가 있으면 **문을 닫고** 노트 「끊김 되살리기」 · 결과 나누기를 친구와 본다.

- [ ] **Step 9: 노트 · backlog 상태 · 커밋 · 푸시(문서만)**

`docs/notes/kakao-memo.md` — 찾을 글(12-25 모두에게 연 뒤 중간 상태 세 줄 · 그날 커밋 — 바꿀 글에 「모두에게 열림」 줄이 없으니 T26 Step 9 에서 되살린다):
```text
- 🧪 열림 2026-12-25 05:16 KST(kakaoMemoOpen "test" · 🧪 명단 1명) — 첫 관문 ㉡ 통과(담당자 연결 → 끄기: 앱 연결은 남고 「카카오톡 메시지 전송」만 사라짐 · 📤 공유 그대로 · 다시 연결) · 05:20 회차가 05:19 에 연결한 담당자에게 그날 카드 1통(정상 — 05:00 을 놓친 분을 챙기는 회차).
- **모두에게 열림 2026-12-25 10:2x KST**(kakaoMemoOpen "on" · 담당자 「다 열어 주세요」 — 🧪 아닌 성도님 폰에 칸이 안 보인다는 말 끝에 · 첫 화면 띠 · 묵상 창 단추는 숨긴 그대로 · 게시판 공지는 사흘 뒤) — 개발 보호자 확인 판 확인(11:0x · 판 글 8줄 같음 · 「닫기」 뒤 연결 0) · 첫 관문 ㉠ 통과(14:1x · 🧪 아닌 성도님 연결 → 확인 메시지 도착 · 운영 연결 2) · 설명서 「매일 묵상」 장에 카톡 한 줄(문이 보일 때만 · v3.850 · 카톡 개인정보 시험의 자르기를 함수 끝까지로 고침).
- 남음: App Store Connect 「App Privacy」 User ID 확인(`자료/store/README.md` — T26 전에 볼 것이었다 · 담당자) · 실기기 다섯 · 사흘 회차(12-26~28) · 게시판 공지(사흘 뒤 · 담당자 승인).
```
바꿀 글(날짜 · 결과는 그날 것으로 — `km-devices.md` 표와 ㉠㉡ 결과를 이 줄 아래 「🧪 결과」 절로 옮겨 적는다):
```text
- 🧪 열림(kakaoMemoOpen "test") — 개발 보호자 확인 판(옛 확인 어린이 · 닫기 뒤 아무것도 안 씀) · 첫 관문 ㉠(앱 멤버 아닌 성도님 · 운영에서도 권한 신청 없이 나에게 보내기 됨) · ㉡(담당자 끄기 뒤 📤 공유 그대로) · 실기기 다섯 · 사흘 회차 통과.
- 다음: 모두에게(친구 뜻 · 날짜) — 문 "on" · 설명서 한 줄 · 게시판 공지.
```
`docs/backlog.md` — 찾을 글(12-25 모두에게 연 뒤 중간 상태):
```text
- [ ] 💬 **카톡으로 묵상 받기** — 모두에게 열림(12-25 · 문 on · 띠 숨김 · 설명서 한 줄 v3.850) · 첫 관문 ㉠㉡ 통과. 남음: App Store Connect User ID 확인 · 실기기 다섯 · 사흘 → 공지. → `docs/notes/kakao-memo.md`
```
바꿀 글:
```text
- [ ] 💬 **카톡으로 묵상 받기** — 🧪 열림 · 첫 관문 · 실기기 · 사흘 통과. 다음: 모두에게(친구 뜻 · 날짜). → `docs/notes/kakao-memo.md`
```
(Edit 결과를 본 **다음 응답에서** · 도구 함정 ③ — 커밋 전에 `git diff --cached --stat` 로 두 파일뿐인지 본다)
```bash
cd C:/Projects/v2-wt/kakao-memo
python tools/preflight.py 2>&1 | tail -3
git add -- docs/notes/kakao-memo.md
git add -- docs/backlog.md
git diff --cached --stat
git commit -m "docs(kakao-memo): 🧪 열림 · 첫 관문 ㉠㉡ · 실기기 다섯 · 사흘 결과

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git fetch -q origin && git merge origin/main && git push origin HEAD:main
```
기대: 두 파일만 · 푸시 성공(문서만이라 bump 없음).

---

## Task 26: 모두에게 — 문 `"on"`(띠는 숨김) · 설명서 한 줄 · 게시판 공지 · 주간 확인

**왜:** 스펙 3단계. 문을 `"on"` 으로 열면 ⚙️ 설정의 「💬 카톡으로 묵상 받기」 칸이 모든 성도님께 보인다(보호자 확인 전 어린이 부서는 빼고 — Step 3 ④)(연결 자리는 설정 하나 — 설계 「12-24 밤」 절). 첫 화면 띠는 숨겨 둔 채(`KM_ENTRY_HOME = false` · 12-24 친구) — 띠를 켤지는 그때 친구에게 묻는다(켜면 `true` 한 줄 · bump). 묵상 창 단추(`KM_ENTRY_MED = false`)도 같은 결정으로 숨긴 채다. 설명서(앱 안 📖 사용 설명서의 「매일 묵상」 장)에 한 줄, 게시판 공지(친구 승인). 교회 어드민 발송 이력의 `kakao-daily` 한글 이름은 **넣지 않는다** — `pushHistory` 가 `kakao-daily` 줄을 빼서(최종 검토 고침 A server-8) 그 화면에 이 회차가 나오지 않는다(Step 8). ⚠️ 설계의 「설명서(`guide/`) 묵상 장」은 실제로 `guide/index.html` 에 묵상 단계가 없다 — 앱 안 설명서는 `app.js` 의 `MANUAL` 「매일 묵상」 장이라 그 자리에 둔다(머리 이름표 「설명서」). `guide/` 의 `HOME_GRID_FROM` 상수는 건드리지 않는다.

⚠️ 개발(localhost)에서 다시 시험할 때는 **운영에 묶이지 않은 카카오 계정**으로 — 같은 앱이라 개발 끄기(`kmOff` = `talk_message` 철회)는 같은 계정의 운영 받기도 끊는다(사실 표 C).

**Files:**
- Modify: `app.js`(`MANUAL` 「매일 묵상」 장 — `steps` 를 `get steps()` 로 · 문이 보일 때만 한 줄) · `tests/kakao-memo-front.test.cjs`(끝에 블록 덧붙임) · `docs/notes/kakao-memo.md` · `docs/backlog.md`
- (교회 어드민 저장소는 건드리지 않는다 — Step 8)
- Create(저장소 밖): `$SP/km-door-on-prod.sql` · `$SP/km-notice.md` · `$SP/km-copy-check.js`

**Interfaces:**
- Consumes: T25 사흘 통과(Step 1b 개발 보호자 확인 판 포함) · 옛 보호자 확인 — (가) 12-24 풀림 · T24 Step 10b since 채움(빈 값 아님 · since ≤ 지금 · 결정 파일 `.superpowers/sdd/km-guardian-decision.md`) · 👤 친구 「모두에게 · 날짜」 · 👤 공지 문구 승인 · `kmVisible()`(T17) · `MANUAL` 「매일 묵상」 장 · 스킬 `copy-truth` · `release`.
- Produces: 운영 `kakaoMemoOpen = "on"` · `MANUAL` 「매일 묵상」 `get steps()`(문이 보일 때만 「💬 카톡으로 묵상 받기」 줄 · 표식 `km-manual`) · 게시판 공지 · 노트 「주마다 보는 법」(T24 에 이미 — 운영 SQL) · 상태.

- [ ] **Step 1: 👤 친구 — 「모두에게 · 날짜」 확인**

친구에게: 「카톡 묵상을 **모든 성도님께** 열까요? 열면 ⚙️ 설정에 「💬 카톡으로 묵상 받기」 칸이 보입니다(묵상 창 · 첫 화면에는 안 보여요 — 12-24 결정대로 설정 하나). 첫 화면 띠(아직 안 켜신 분께 「💬 오늘의 묵상을 카톡으로 받아 보세요」 · ✕ 누르면 30일 접힘)도 이때 켤까요, 그대로 숨겨 둘까요? 날짜와, 게시판 공지를 같은 날 올릴지도 정해 주세요.」
기대: 「모두에게 · 날짜」 · 띠는 「숨김 그대로」(기본). 날짜가 오늘이 아니면 그날 Step 2 부터. 띠를 켜자고 하시면 Step 2 전에 `app.js` `const KM_ENTRY_HOME = false;` → `true` 한 줄(시험 `tests/kakao-memo-front.test.cjs` 의 상수 글자 단언도 함께) → 시험 → release(bump) 로 따로 한 커밋 · (띠를 켜면) 그때 Step 3 ② 를 『첫 화면 띠는 보이나요 · 묵상 창에는 안 보이나요』로 바꾸고, ③ 에 『연결된 폰엔 띠가 안 보이나요』를 되살린다.

- [ ] **Step 2: 운영 문 `"on"`(파일로)**

`$SP/km-door-on-prod.sql`(Write 도구)
```sql
-- 운영 전용(계획 T26) — 모두에게 연다
do $$ begin
  if (select count(*) from public.users) < 400 then raise exception 'users 가 400 보다 적다 — 운영이 아닐 수 있어 멈춘다'; end if;
end $$;
insert into public.app_config(key, value) values ('kakaoMemoOpen', '"on"'::jsonb)
on conflict (key) do update set value = excluded.value, updated_at = now();
select key, value from public.app_config where key = 'kakaoMemoOpen';
```
```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
cd C:/Projects/v2-wt/kakao-memo
supabase db query --workdir "$SP/supa-prod" --linked -f "$SP/km-door-on-prod.sql"
EXPECT_DOOR=on bash tests/kakao-memo-smoke.sh prod 2>&1 | grep -E "^대상|^문 |문 값|^  X|^통과"
```
기대: `kakaoMemoOpen | "on"` · 스모크 `o 문 값 = on` · `X` 줄 없음 · `통과 N · 실패 0`(kmStart(없는 계정) 은 no-user).

- [ ] **Step 3: 👤 칸 확인(띠는 숨김)**

친구에게: 「🧪 아닌 계정(가족 폰)으로 앱을 다시 열어 주세요 — ① ⚙️ 설정에 「💬 카톡으로 묵상 받기」 칸이 보이나요(「꺼져 있어요」 · [켜기]) ② 묵상 창과 첫 화면에는 **안 보이나요**(12-24 친구 결정 — 설정 하나) ③ 이미 연결된 친구 폰 — 설정 칸이 「켜져 있어요」 · [끄기] 로 보이나요 ④ 보호자 확인 대상 부서(영아부~초등부 · 사랑부 · 중등부 1·2학년) 계정이 있으면 — 앱 보호자 확인을 아직 안 한 계정엔 설정 칸도 안 보이나요? 이 기능 전에 보호자 확인을 마친 계정엔 보이고, [켜기] → [카카오로 연결하기]를 누르면 「💬 보호자(부모님) 확인」 판이 뜨나요(보기만 하시고 「닫기」)? 기준 시각 <since>(KST) 뒤에 보호자 확인을 마친 계정은 그 판 없이 확인 번호 판이 뜨나요(뜨면 번호를 넣지 말고 「닫기」 — 이미 확인 번호를 통과한 기기면 그 판 없이 두 번째 판(폰 「💬 카카오톡에서 동의하기」 · [카카오톡 열기] / PC 「💬 카카오에서 동의하기」 · [카카오 화면 열기])이 뜨니 거기서도 단추를 누르지 말고 「닫기」 — 그 단추를 누르면 이미 이 앱에 동의한 카카오는 곧바로 연결되고 확인 메시지가 갑니다 · 그래서 그 폰 카카오가 이 앱에 연결된 적 없는 계정일 때만 해 주세요 · 혹시 카카오 동의 화면이 뜨면 동의하지 말고 닫아 주세요)? 중등부 3학년 · 고등부 계정은 확인 없이 바로 보이나요?」
기대: ① 보임 · ② 안 보임(보이면 `KM_ENTRY_MED` · `KM_ENTRY_HOME` 이 `false` 인지 — T22c) · ③ 켜짐으로 보임 · ④ 어린 부서(needsGuardian) · 앱 전체 확인 전 → 입구 안 보임 / 이 기능 전에 확인을 마친 계정(앱 전체 확인이 since 앞 = 옛 확인) → 입구 보임 · 누르면 보호자 확인 판(서버 `guardian-renew`) / since 뒤에 확인한 계정 → 판 없이 확인 번호 · 카카오로(방침이 나간 때부터 since 사이에 확인한 계정은 판이 뜨는 것이 맞다 · 그 길은 api 시험 ⑩b 가 덮는다) / 고등부 등 대상이 아닌 계정은 바로 보임(입구는 kmVisible = `!needsGuardian(u) || guardianOk(u)` · 판은 서버 kmStart). 어긋나면 `km-door-close-prod.sql` 로 닫고 T19 판정(입구) · T20c 판정(판)을 실패 시험부터. 묻는 글의 `<since>` 는 묻기 전에 `grep -o 'KM_GUARDIAN_SINCE = "[^"]*"' C:/Projects/v2-wt/kakao-memo/supabase/functions/api/kakao-memo.ts` 의 값으로 채운다(시각만 — 친구가 읽기 쉽게 「○월 ○일 오후 ○시」 꼴로 써도 된다).

- [ ] **Step 4: 설명서 한 줄 — 실패 시험부터(Write 도구로 블록 → 덧붙임)**

`$SP/km-t26-manual.cjs`
```javascript
{
  // T26 설명서(앱 안 📖 MANUAL) 「매일 묵상」 장 — 문이 보일 때만(kmVisible) 「💬 카톡으로 묵상 받기」 한 줄 · 「알림」이라 부르지 않는다
  const { test: kmT26 } = require("node:test");
  const kmA26 = require("node:assert/strict");
  const kmFs26 = require("node:fs");
  const kmPath26 = require("node:path");
  const kmVm26 = require("node:vm");
  kmT26("T26 설명서 「매일 묵상」 — 문이 보일 때만 카톡 한 줄(km-manual)", () => {
    const src = kmFs26.readFileSync(kmPath26.join(__dirname, "..", "app.js"), "utf8");
    const head = 'icon: "🌿", title: "매일 묵상",';
    const a = src.indexOf(head);
    kmA26.ok(a > 0, "설명서 「매일 묵상」 장을 못 찾았다");
    const tail = 'tip: "짧아서 아침에 한 번 읽기 좋습니다.",';
    const b = src.indexOf(tail, a);
    kmA26.ok(b > a, "「매일 묵상」 장의 tip 을 못 찾았다");
    const body = "({" + src.slice(a, b + tail.length) + "})";
    const stepsWhen = (on) => kmVm26.runInNewContext(body, { kmVisible: () => on }).steps;
    const off = stepsWhen(false);
    const on = stepsWhen(true);
    kmA26.equal(off.length, 4, "문이 안 보일 때는 원래 네 줄");
    kmA26.equal(on.length, 5, "문이 보일 때만 한 줄 더");
    const line = on[4];
    for (const w of ["카톡으로 묵상 받기", "묵상이 준비된 날", "나와의 채팅", "알림 소리는 나지 않아요", "설정"]) kmA26.ok(line.includes(w), "설명서 카톡 줄에 「" + w + "」가 없다");
    for (const w of ["카톡 알림", "카카오톡 알림", "알려 드려요", "알려드려요", "내일 새벽 5시부터"]) kmA26.ok(!line.includes(w), "설명서 카톡 줄에 금지 낱말 「" + w + "」");
    kmA26.ok(!line.includes("카톡으로 매일 받기"), "설명서 카톡 줄이 숨긴 묵상 창 단추를 켜는 곳으로 말한다(12-24 — 켜는 곳은 ⚙️ 설정 하나)");
    kmA26.ok(src.slice(a - 400, b).includes("km-manual"), "라이브 표식 km-manual 이 없다");
  });
}
```
```bash
cd C:/Projects/v2-wt/kakao-memo
node -e "const fs=require('fs'); fs.appendFileSync('tests/kakao-memo-front.test.cjs', fs.readFileSync(process.argv[1],'utf8'))" "C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad/km-t26-manual.cjs"
node --test tests/kakao-memo-front.test.cjs 2>&1 | grep -E "^# (pass|fail)"
```
기대: `# fail 1`(「문이 보일 때만 한 줄 더」 — 지금은 늘 네 줄).

- [ ] **Step 5: `app.js` `MANUAL` 「매일 묵상」 장 — `get steps()` 로(일곱 줄을 한꺼번에 바꾸므로 줄 단위 · CRLF 그대로 · 역빗금 없음)**

지금 일곱 줄(`app.js` 「매일 묵상」 장 — 이 꼴 그대로여야 바꾼다):
```text
    steps: [
      "첫 화면 <b>🌿 매일 묵상</b>을 누르세요.",
      "그 주 설교가 <b>요일별로 한 조각씩</b> 나뉘어 있어요.",
      "요일 단추를 눌러 다른 날 것도 볼 수 있어요.",
      "금색 <b>카톡·문자로 보내기</b>를 누르면, 지금 보고 있는 요일의 묵상을 <b>그림 한 장</b>으로 카카오톡이나 문자로 보낼 수 있어요.",
    ],
    tip: "짧아서 아침에 한 번 읽기 좋습니다.",
```
```bash
cd C:/Projects/v2-wt/kakao-memo
PYTHONIOENCODING=utf-8 python - <<'PY'
import pathlib
p = pathlib.Path("app.js")
s = p.read_bytes().decode("utf-8")
CR = chr(13)
L = s.split(chr(10))
first = '      "첫 화면 <b>🌿 매일 묵상</b>을 누르세요.",'
idx = [i for i, l in enumerate(L) if l.rstrip(CR) == first]
assert len(idx) == 1, "매일 묵상 첫 줄이 하나가 아니다: %d" % len(idx)
i = idx[0]
end = CR if L[i].endswith(CR) else ""
old = [x.rstrip(CR) for x in L[i - 1:i + 6]]
assert old[0] == "    steps: [" and old[5] == "    ]," and old[6] == '    tip: "짧아서 아침에 한 번 읽기 좋습니다.",', "일곱 줄 꼴이 다르다 — 손으로 본다"
body = [x.strip() for x in old[1:5]]
km = '...(kmVisible() ? ["<b>💬 카톡으로 묵상 받기</b> — <b>⚙️ 설정</b>의 <b>💬 카톡으로 묵상 받기</b>에서 켜시면, 묵상이 준비된 날 새벽 5시 무렵 오늘의 묵상이 카카오톡 <b>「나와의 채팅」</b>으로 와요. 알림 소리는 나지 않아요. 끄기도 <b>⚙️ 설정</b>에서 해요."] : []),'
new = (["    get steps() {   // 💬 카톡으로 묵상 받기 줄은 문이 보일 때만(kmVisible — 설명서를 펼 때 본다 · km-manual · 2026-12 계획 T26)",
        "      return ["]
       + ["        " + x for x in body]
       + ["        " + km, "      ];", "    },", old[6]])
L[i - 1:i + 6] = [x + end for x in new]
p.write_bytes(chr(10).join(L).encode("utf-8"))
print("바꾼 줄", len(old), "→", len(new))
PY
```
기대: `바꾼 줄 7 → 10`. 바뀐 모습:
```text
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
```
```bash
cd C:/Projects/v2-wt/kakao-memo
node --check app.js && node --test tests/kakao-memo-front.test.cjs tests/lazy-load.test.cjs 2>&1 | grep -E "^# (pass|fail)"
python tools/preflight.py 2>&1 | tail -3
```
기대: 문법 통과 · `# fail 0` · 「모두 통과」.

- [ ] **Step 6: 커밋 · release(다음 응답에서)**

```bash
cd C:/Projects/v2-wt/kakao-memo
git add -- app.js
git add -- tests/kakao-memo-front.test.cjs
git diff --cached --stat
git commit -m "feat(manual): 설명서 「매일 묵상」 장에 카톡으로 묵상 받기 한 줄(문이 보일 때만)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git fetch origin && git merge origin/main
python tools/bump.py
git status --short
python tools/preflight.py 2>&1 | tail -3
```
기대: 두 파일 커밋 · bump 는 판 줄만. 그다음 `M` 파일을 하나씩 `git add --` → `git commit -m "chore: 판 올림 — 카톡 묵상 모두에게(설명서 한 줄)" …(Co-Authored-By 줄)` → `git push origin HEAD:main` → `gh run watch` → 라이브:
```bash
cd C:/Projects/v2-wt/kakao-memo
V=$(grep -o 'app.js?v=[0-9a-z]*' index.html | head -1 | cut -d= -f2)
curl -s "https://gocheok.onlybible.kr/app.js?v=$V" | grep -o 'APP_BUILD = "[0-9a-z]*"'
curl -s "https://gocheok.onlybible.kr/app.js?v=$V" | grep -c 'km-manual'
```
기대: `APP_BUILD = "$V"` · `km-manual` 1.

- [ ] **Step 7: 게시판 공지 초안 · 문구 검사 · 👤 승인 · 게시**

`$SP/km-copy-check.js`(Write 도구)
```javascript
// 카톡 묵상 공지 초안 검사(계획 T26 · 스킬 copy-truth) — node km-copy-check.js <파일>
const fs = require("node:fs");
const file = process.argv[2];
const text = fs.readFileSync(file, "utf8");
// 「앱의 오늘 묵상이 열려요」 — 아이폰(앱이 있어도)은 사파리 · 앱 없는 안드로이드는 기본 브라우저 · 로그인 전이면 로그인 화면(스펙 「기기별로 닿는 곳」)이라 늘 참이 아니다
// 「로그인 화면이 먼저」 — 로그인 전이면 ?w=kmed 를 지우고 로그인 화면에 떨어뜨린다(app.js getWidgetTarget · routeAfterLoad) · 로그인한 뒤 묵상 창으로 이어 가지 않는다
const BAD = ["카톡 알림", "카카오톡 알림", "알려 드려요", "알려드려요", "내일 새벽 5시부터", "카카오 연결까지 지워", "연결도 끊", "위쪽에 있어요", "앱의 오늘 묵상이 열려요", "앱이 열려요", "로그인 화면이 먼저", "이 기능을 쓰지 않아요", "어린이·청소년 부서는", "카톡으로 매일 받기", "언제든"];   // 「카톡으로 매일 받기」 — 묵상 창 단추는 숨김(KM_ENTRY_MED · 12-24) · 켜는 곳은 ⚙️ 설정 하나 · 「언제든」 — 앱 · 방침 글에서 뺐다(최종 검토 고침 B · 끄는 칸은 문 · 연결 상태에 따라 안 보일 수 있다)
// 어린이 두 문장 — since(KM_GUARDIAN_SINCE)를 채운 뒤에만 공지한다(T24 Step 10b · since ≤ 지금): 확인 전 어린이는 막힘 · 개인정보 안내에 카톡 묵상이 들어가기 전의 확인(옛 확인)은 켤 때 보호자 확인 판 · 끈 뒤 다시 켜도 판이 다시 뜬다(카톡 판 확인은 끄면 지워진다) — 어느 경우에도 참
const MUST = ["알림 소리는 나지 않아요", "묵상이 준비된 날", "나와의 채팅", "설정", "보호자 확인이 필요한 어린이 부서는 보호자(부모님) 확인을 마친 뒤에 쓸 수 있어요", "개인정보 안내에 카톡 묵상이 들어가기 전에 보호자 확인을 마쳤다면, 켤 때 보호자(부모님)께 카카오 연결 정보를 보여 드리고 한 번 더 확인을 받아요"];
const bad = BAD.filter((w) => text.includes(w));
const miss = MUST.filter((w) => !text.includes(w));
console.log("금지 낱말:", bad.length ? bad.join(", ") : "없음");
console.log("빠진 말:", miss.length ? miss.join(", ") : "없음");
process.exit(bad.length || miss.length ? 1 : 0);
```

`$SP/km-notice.md`(Write 도구 · 초안)
```markdown
제목: 💬 오늘의 묵상을 카톡으로 받아 보세요

「매일 묵상」을 이제 카카오톡으로도 받아 보실 수 있어요.

켜 두시면 묵상이 준비된 날 새벽 5시 무렵, 그날의 묵상 카드(묵상 그림 · 묵상 제목 · 오늘의 질문 — 질문이 없는 날은 묵상 글 앞부분)가 내 카카오톡 「나와의 채팅」으로 와요. 알림 소리는 나지 않아요. 편하실 때 「나와의 채팅」 방을 열어 보세요. 카드의 「묵상 펴 보기」를 누르시면 오늘의 묵상으로 가요. 기기에 따라 앱 대신 인터넷 창으로 열리고, 그 창에서 로그인이 안 돼 있으면 로그인 화면이 나와요.

켜는 곳: 앱 ⚙️ 설정의 「💬 카톡으로 묵상 받기」
카카오 화면이 나오면 동의해 주세요. 끄기도 ⚙️ 설정에서 하실 수 있어요(이미 받은 메시지는 카톡에 남아요).
보호자 확인이 필요한 어린이 부서는 보호자(부모님) 확인을 마친 뒤에 쓸 수 있어요.
개인정보 안내에 카톡 묵상이 들어가기 전에 보호자 확인을 마쳤다면, 켤 때 보호자(부모님)께 카카오 연결 정보를 보여 드리고 한 번 더 확인을 받아요.
```
```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
node "$SP/km-copy-check.js" "$SP/km-notice.md"
```
기대: `금지 낱말: 없음` · `빠진 말: 없음`. 친구에게 초안 전문을 보여 드리고 승인받는다(고치시면 다시 검사). 👤 친구가 교회 어드민 공지에 올린다(Claude 는 게시판에 쓰지 않는다). 올라간 공지 번호를 받아 노트에 적는다.

- [ ] **Step 8: (하지 않는다) 교회 어드민 발송 이력 이름 한 줄**

하지 않는다(최종 검토 고침 C · 12-25). 교회 어드민 「📣 알림 현황」(`C:/Projects/church-admin/js/menus/memorize/push.js`)의 발송 이력은 성경암송 api `pushHistory` 를 부르는데, `pushHistory` 가 push_log 의 `kakao-daily` 줄을 뺀다(`supabase/functions/api/index.ts` 의 `.or("mode.is.null,mode.neq.kakao-daily")` · 최종 검토 고침 A server-8). 그 화면에 `kakao-daily` 줄이 나오지 않으니 한글 이름(`PUSH_MODE` · `pushModeLabel`)을 더해도 쓰이지 않는다 — 교회 어드민 저장소 · worktree 를 만들지 않는다. 회차는 노트 「주마다 보는 법」의 운영 SQL 과 monitor 로 본다. (나중에 그 화면에 회차를 보이기로 하면 `pushHistory` 의 빼기부터 다시 정한다 — 친구 결정.)

- [ ] **Step 9: 노트 · backlog — 모두에게 열린 기록 · 주간 확인 · 커밋 · 푸시(문서만)**

`docs/notes/kakao-memo.md` — 찾을 글(T25 Step 9 가 넣은 줄):
```text
- 다음: 모두에게(친구 뜻 · 날짜) — 문 "on" · 설명서 한 줄 · 게시판 공지.
```
바꿀 글(날짜 · 공지 번호 · 판은 그날 것으로 · Step 1 에서 띠를 켰으면 띠는 켜짐으로):
```text
- 모두에게 열림(kakaoMemoOpen "on") — 연결 자리는 ⚙️ 설정 하나(첫 화면 띠 · 묵상 창 단추는 숨김 `KM_ENTRY_HOME` · `KM_ENTRY_MED` = false — 12-24 친구) · 설명서 「매일 묵상」 한 줄(MANUAL · km-manual) · 게시판 공지.
- 주마다: 위 「주마다 보는 법」 — 운영 SQL 두 질의(보낸 수 · 끊김 수 · 연결 수 — 교회 어드민 발송 이력에는 `kakao-daily` 가 나오지 않는다). 거두는 법은 이 노트에만(실행은 친구 결정 뒤).
```
`docs/backlog.md` — 찾을 글:
```text
- [ ] 💬 **카톡으로 묵상 받기** — 🧪 열림 · 첫 관문 · 실기기 · 사흘 통과. 다음: 모두에게(친구 뜻 · 날짜). → `docs/notes/kakao-memo.md`
```
바꿀 글:
```text
- [ ] 💬 **카톡으로 묵상 받기** — 모두에게 열림. 남은 것: 주마다 보낸 수 · 끊김 수 보기(노트 「주마다 보는 법」) · 아이폰 App Privacy 「사용자 ID」 확인(`자료/store/README.md`). → `docs/notes/kakao-memo.md`
```
(Edit 결과를 본 **다음 응답에서** · 도구 함정 ③ — 커밋 전에 `git diff --cached --stat` 로 두 파일뿐인지 본다)
```bash
cd C:/Projects/v2-wt/kakao-memo
python tools/preflight.py 2>&1 | tail -3
git add -- docs/notes/kakao-memo.md
git add -- docs/backlog.md
git diff --cached --stat
git commit -m "docs(kakao-memo): 모두에게 열림 · 주간 확인 방법

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git fetch -q origin && git merge origin/main && git push origin HEAD:main
```
기대: 두 파일만 · 푸시 성공.

- [ ] **Step 10: 첫 주 확인 · 작업 폴더 정리**

열고 이레 뒤(한 번):
```bash
SP="C:/Users/sewki/AppData/Local/Temp/claude/s/569616840749/scratchpad"
supabase db query --workdir "$SP/supa-prod" --linked -f "$SP/km-pushlog.sql"
supabase db query --workdir "$SP/supa-prod" --linked "select count(*) as links, count(*) filter (where broken_at is null) as live, count(*) filter (where broken_reason = 'scope') as revoked_on_kakao from public.kakao_memo_links"
```
기대: 날마다 `state:ran` 두 줄(05:20 은 0 이 정상) · 연결 수가 는다 · 끊김은 적다. 친구에게 숫자만 보고한다(이름 · 아이디 없이).

작업 폴더는 모두 main 에 들어갔을 때만 걷는다:
```bash
cd C:/Projects/v2-wt/kakao-memo
git fetch -q origin
git status --short | wc -l
git log --oneline origin/main..HEAD | wc -l
```
기대: `0` · `0` → 친구에게 「작업 폴더 `C:/Projects/v2-wt/kakao-memo` 를 걷을까요?」 — 「예」면 `cd C:/Projects/bible-memorize-church-app-v2 && git worktree remove C:/Projects/v2-wt/kakao-memo && git branch -d feat/kakao-memo`. 0 이 아니면 걷지 않는다.
