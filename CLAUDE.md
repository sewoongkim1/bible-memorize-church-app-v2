# 고척교회 성경말씀 암송 앱 (v2 · gocheok.onlybible.kr)

고척교회 제자양육부 신앙운동팀의 **성경말씀 암송** 웹앱(로그인/회원용). v1(Google Apps Script+Sheets)을 계승해 백엔드를 **Supabase**로 전환한 2차 버전이며 **현재 운영 중**. v1 저장소(bible-memorize-church-app)는 이 앱으로 가는 **리다이렉트 껍데기**. 로그인은 식별자 방식(비번 없음 · `users.identity_key`).

> **회원(로그인) 앱 수정은 이 v2 저장소만** 한다. (익명 앱은 요청 시에만)

## 어디에 무엇이 적혀 있나 (2026-12-22 — 색인은 `docs/notes/README.md`)

이 문서는 **지도**다 — 매 세션이 통째로 읽으니 **8,000자 안**으로 둔다(`preflight` 가 막는다). 기능별 상세·함정·「이 앱이 하는 일」은 `docs/notes/` 에 있고, **어느 노트인지는 `docs/notes/README.md` 표에서 찾는다**.
- **그 자리를 손대기 전에 해당 노트를 먼저 읽는다**(한 줄 요약만 보고 고치면 「한 번씩 사고를 낸 자리」를 그대로 다시 밟는다).
- **새로 적을 때도 두 겹으로** — 자세한 것은 노트에, 색인에는 **한 줄 + 읽을 곳**(빠지면 `preflight` [색인] 이 막는다).
- 이 문서에 사연을 쌓지 말 것. 경고 표시는 「한 번 어기면 사고인 규칙」에만 붙인다(2026-12-25 친구 결정).
- 원칙: 기능 추가 전 docs/PRODUCT.md, 화면 작업 전 docs/DESIGN.md, 로그인·권한·개인정보 작업 전 docs/THREAT-MODEL.md 를 읽는다

색인 가운데 **함정이 적힌 자리**(노트는 `docs/notes/` 아래 · 전체 줄은 색인에):
- 📚 **네비게이토**(「주제별 성경암송」) — 구절 번호 판정 둘(`isPsalmNo`·`isNonWeeklyNo`) · 진도 언어 `nvLang` 을 꼭 넘긴다 → `navigators.md`
- 🧑‍🤝‍🧑 **성경 인물 찾기**(문 `PEOPLE_LIVE` 닫힘 + 🧪) — CC BY-SA 출처 문구 지우지 말 것 · 개역개정 본문 금지 → `bible-people.md`
- **가정 축복 기도문 · 📤 보내기** — 옛 이름 `PRAY_SHARE_PUBLIC` 금지 · 공유는 미리 만든 Blob 으로 → `prayer-book.md` 끝 「2026-11 보내기」
- 📿 **나의 기도제목 2027**(본인만) — 응답에 `user_id` 금지 · 변경 액션도 전체 목록을 돌려줌 · 지우면 정말 지움 — 방침이 그 말에 기댐 → `prayer-topics.md`
- 🎓 💌 **말씀카드** — `// ⟪card-data⟫` 는 통째로 갈아 끼운다 → `occasion-card.md`
- 💬 **「내게 주시는 말씀」 AI 에이전트** — AI 부르는 시험 전에 친구께 수를 → `sermon-agent.md`
- 💬 **카톡으로 묵상 받기**(문 `kakaoMemoOpen`) — ⚠️ 카카오 연결 끊기(`/v1/user/unlink`) 금지(이 앱 연결 전체를 지운다) · 끄기는 `talk_message` 철회 + 줄 삭제 · 토큰 · 회원번호 응답 금지 → `kakao-memo.md`
- **디자인**(A안 운영 중 · 화면별 롤백 상수 `*_LAYOUT`) — 구절 띠(`.test-ref-sticky`)에는 아무것도 넣지 말 것(아이폰 앱이 읽는다) → `design-refresh.md`
- **사역신청(2027)** · 🔔 새 신청 알림(app_config `ministryApplyNotify` — `ministryAdmins` 아님) → `ministry-2027.md` 「🔔 새 신청 알림」

**그 파일을 읽을 때만 붙는 주의**는 여기 없다 — `.claude/rules/`(글자색 · 글꼴(느리다는 제보가 오면 서버보다 여기부터) · Supabase 크론·허용 목록·`latestVerse` · 릴레이 성경쓰기 · 헌금내역조회동의서)와 `bible-note/CLAUDE.md`(성경 필사노트).
- 다른 worktree(`C:/Projects/v2-wt/…`)의 파일에는 안 붙는다(세션을 연 폴더 안의 파일에만 붙는다) — 거기서 손대기 전에 `.claude/rules/` 의 해당 파일과 `bible-note/CLAUDE.md` 를 직접 읽는다.

**그 밖의 금지**(색인에 경고 표시 없이 적힌 것):
- `duty_signups` 에 직접 쓰지 말 것
- 성경암송 `ministry_orders` 에 지난 해를 넣지 말 것
- `errorLogOn` 을 켜기 전에 개인정보 방침 세 자리를 먼저
- `eventImport`·`eventSave`·`eventSetNote` 는 얼림
- `HOME_GRID_FROM` 은 `guide/index.html` 상수와 같게

## 개발 · 배포 (자세한 것 `docs/notes/dev-deploy.md`)
- **스택:** Vanilla JS PWA(프레임워크 없음 · `index.html` + `app.js` 대형 단일 파일 + `sw.js`) · GitHub Pages 배포(push→Actions · repo `sewoongkim1/bible-memorize-church-app-v2` · 도메인 gocheok.onlybible.kr).
- **운영은 `gocheok.onlybible.kr` 하나**, 그 밖의 주소는 모두 개발 DB(`js/config.js` 가 고른다 · 화면에 「개발 DB」 띠).
- **화면:** localhost 확인 → `python tools/bump.py`(손으로 고치지 말 것) → 커밋·푸시=배포 → 이번 판 표식 확인. 차례는 스킬 `release` — 친구가 `/release` 로 시작한다.
- `bump.py` 는 `?v=` 캐시태그 · 스플래시 판 · `APP_BUILD` 를 함께 올린다(하나를 빠뜨리면 옛 파일이 브라우저에 남는다). 판 번호는 항상 **소수점 3자리**(`v3.000 → v3.001`).
- **Edge Function:** 개발 먼저 · `tools/deploy-fn.py` 로만(Supabase CLI 로 직접 올리기 금지) — 스킬 `fn-deploy`(친구가 `/fn-deploy` 로 시작한다).
- ⚠️ **SQL:** 개발 먼저 · 운영은 되돌릴 수 없다 — 스킬 `sql-migrate`(친구가 `/sql-migrate` 로 시작한다).
- **운영에 닿는 걸음은 친구가 `/이름` 을 친 뒤에만(2026-12-25 친구 결정):** main 푸시와 PR 머지(`/release` · 머지는 12-26) · `--prod` 함수 배포(`/fn-deploy`) · 운영 DB 쓰기(`/sql-migrate`) · 스토어 제출(`/store-release`). 이 넷은 Claude 가 Skill 도구로 못 부른다.
- 「배포해 줘」라는 말이나 계획서·노트의 「스킬 `release`」 단계만으로는 하지 않는다 — 커밋 · 개발 배포 · 개발 SQL 까지 해 두고 멈춰 `/이름` 을 부탁한다.
- 차례 글은 **일하는 폴더의** `.claude/skills/<이름>/SKILL.md` 를 파일로 읽는다 — 세션을 연 폴더가 뒤처져 있으면 그 사본과 `/이름` 으로 붙는 글은 낡은 글이다.
- 친구가 말로 시키면 되는 것: 문서만 바꾼 푸시 · 운영 읽기 질의 · 급히 문 닫기(`app_config` 한 줄).
- 그 밖의 운영 쓰기(운영 api 의 쓰기 액션 · 운영 시크릿 · 형제 저장소 main 푸시와 함수 배포 · 교회 어드민 화면에 넣기)는 친구가 **그 일을 짚어** 시킨 뒤에만 — 묶음 말이나 노트의 단계만으로는 하지 않는다(2026-12-26 친구 결정).
- **깨진 판은 배포되지 않는다:** `python tools/preflight.py`(Actions · pre-push 훅). 준비물이 필요한 검사는 넣지 말 것.

## 여러 세션 · 협업 (자세한 것 `docs/notes/dev-deploy.md`)
- ⚠️ 여러 세션이 같은 저장소에서 일한다. `git add -A` 금지 · 남도 고치는 파일은 `git apply --cached` 로 내 헝크만 · 커밋 직전 `git diff --cached`.
- ⚠️ **push 가 곧 배포** — 미완성 기능은 처음부터 노출 게이트(스킬 `gated-feature`). 함수 배포는 작업 트리를 올리므로 `git status` 먼저.
- 배포 순서: 새 표·새 칸을 새 코드가 읽으면 **SQL 먼저**, 이미 쓰는 표에 행·값을 더해 옛 코드가 주워 가면 **코드 먼저**(세 경우의 표는 `.claude/skills/sql-migrate/SKILL.md` ⑦).
- 협업자(`uichan8`)는 PR, 친구는 그대로 푸시. Claude 의 PR 머지도 `/release` 차례에서. `bump.py` 는 PR 에 넣지 않는다. main 보호는 저장소 시크릿을 지키지 못한다.

## 보안 · 새어 나가는 길 (2026-08-25 · 원문 `docs/notes/security-check.md` 끝)
⚠️ 이 API는 **JWT가 없다**(`--no-verify-jwt`) — 클라이언트가 준 `user_id` 를 그대로 믿으므로 남의 `user_id` 하나면 그 사람 행세가 된다. 그래서 **`user_id` 는 어떤 응답에도, 어떤 표·뷰에도** 노출되면 안 된다.
- ⚠️ **뷰(view)는 RLS 대상이 아니다**(만든 사람 권한으로 실행돼 밑 표의 RLS 를 지나간다). 뷰를 만들면 **반드시** `revoke all ... from anon, authenticated` + `security_invoker = on`.
- ⚠️ **표를 새로 만들면 `enable row level security` 를 그 자리에서 켠다**(스킬 `new-table`).
- ⚠️ **운영에 카카오 로그인(교회 어드민)이 켜져 `authenticated` = 카카오 계정만 있으면 누구나다**(2026-09-28~). 새 표·뷰·함수·storage 정책을 **`TO authenticated` 로 열지 말 것**.
- 새 표·뷰·함수의 revoke 는 `anon`·`authenticated` **둘 다**.
- 표·뷰·함수·storage 정책을 바꾼 뒤엔 `c:\Projects\church-admin\supabase\sql\check-authenticated-exposure.sql` 을 운영에서 돌려 **0행**인지 본다.
- **점검:** 공개 키로 `GET {URL}/rest/v1/{이름}?select=*&limit=1` — 행이 오면 열려 있는 것이다.

## 개인정보 (2026-08-24)
- 공개 방침은 **`privacy/`**(gocheok.onlybible.kr/privacy/) 한 곳이다 — 로그인 없이 열려야 플레이스토어 심사에 낼 수 있다.
- 앱 안 개인정보 화면의 「📄 전체 안내 보기」가 같은 곳(`privacy/`)을 가리킨다. **문구를 고칠 때는 세 자리를 함께** 본다(`privacy/` · 앱 안 개인정보 화면 · 도움말 — 스킬 `copy-truth` ②).
- 삭제 요청은 이메일(sewkim00@gmail.com)·게시판·교회 사무실(02-2686-5871~3)·로비 넷.
- **담당자 휴대폰 번호는 싣지 않는다**(수집 로봇이 HTML 주석까지 읽는다).
- ⚠️ **모으는 것을 하나라도 빠뜨리면 그게 심사 반려 사유이고, 성도님께 사실이 아닌 말을 한 것이 된다**(2026-08-24 도움말이 셋을 틀리게 적고 있었다 — 경위는 스킬 `copy-truth`).

## 백엔드 (Supabase `xnomlgydifiqiybervtf` · 원문 `docs/notes/backend-api.md` 끝)
성경암송·찬양·말씀 3앱이 공유하고, 이 앱은 Edge Function **`api`**(배포는 `tools/deploy-fn.py` 로만). **액션·표·시크릿 목록은 `docs/notes/backend-api.md`** — 원본은 `supabase/functions/api/index.ts` 의 `switch` 와 `supabase/schema.sql` 이니 **다르면 코드가 맞다.**
- **순위·`mydays` 는 `challenge_log` 가 아니라 집계표 `daily_activity` 를 읽는다** — 집계를 안 거치는 질의를 새로 짜면 숫자가 조용히 갈린다.

## 폴더 — 참고·산출물은 `자료/` (2026-10-08 · 원문 `docs/notes/dev-deploy.md` 끝)
- **화면이 부르는 파일을 `자료/` 에 두지 말 것**(`자료/` 는 **사이트로 안 나간다** — localhost 에서는 열리고 운영에서만 404). 화면용은 `img/`·`files/` 에.
- 새 참고 폴더는 루트가 아니라 `자료/` 아래에.
- ⚠️ 개인정보가 든 것은 `.gitignore` 에 **`자료/…` 경로로** 막는다(GitHub 저장소는 공개다).
- **사이트에는 화면이 쓰는 파일만 나간다**(목록은 `tools/site.py` 한 곳). **새 화면 폴더를 만들면 `SITE_DIRS` 에 더할 것** — `preflight` [4] 는 코드가 조립하는 주소를 못 본다.

## 관리자 (통합 허브 `admin.html` · 원문 `docs/notes/admin-migration.md` 끝)
- **관리 기능은 모두 교회 어드민(admin.onlybible.kr)으로 옮기고 앱(이 저장소)에서는 뺀다(친구 결정).**
- **이 관리자 화면들에 새 기능을 더하지 말 것** — 새 관리 기능은 교회 어드민에(목록 `docs/backlog.md` 4-5).
- **교회 어드민으로 가는 타일·카드·단추는 두지 않는다.**
- 찬양 한글 이름은 **완성형(NFC)으로 통일**(자모분리 NFD 가 섞여 48곡이 앱 필터·검색에서 빠졌다 — `docs/analysis/2026-09-20-praise-choir-nfc-nfd-duplicate.md`).
- 설교·찬양 관리(`admin-stats.html?only=sermon`)는 담당자 전용 암호 + 역할 `content`. ⚠️ **담당자 암호를 관리자 암호와 같게 넣으면 담당자가 관리자가 된다**(`docs/notes/sermon-staff-upload.md`).

## 다음 작업
**목록은 `docs/backlog.md` 6장**(할 일 · 남은 일 · 보류). 새 할 일도 끝난 일도 거기에만 적는다.

## 참고
- 형제 앱: 찬양 `c:\Projects\praise-songs`(worship.onlybible.kr), 말씀 `c:\Projects\gocheok-sermons`(sermon.onlybible.kr) — 각 CLAUDE.md 참고
- **설교 URL 반영**: 스킬 `reflect-sermon` 을 먼저(원본 `c:\Projects\gocheok-sermons\docs\설교-url-반영-절차.md` 의 `saveVerse` · 「bump → 커밋·푸시」 걸음은 스킬이 바꿔 읽는다) — 이 저장소 세션에서는 그쪽 CLAUDE.md가 자동으로 안 읽히므로 여기 적어 둔다
