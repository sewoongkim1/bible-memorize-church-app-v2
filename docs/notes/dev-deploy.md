# 개발 · 배포 · 여러 세션 · 협업

> CLAUDE.md 에서 옮김(2026-12-16). 줄인 판은 CLAUDE.md 에 있다 — 다르면 함께 고친다.

## 개발 · 배포 체크리스트

### 어디를 보고 있나 (2026-08-27 분리)
`js/config.js`가 **주소를 보고 저절로 고른다.** 사람이 손으로 바꾸지 않는다.

| 주소 | Supabase | |
|---|---|---|
| `gocheok.onlybible.kr` | `xnomlgydifiqiybervtf` | 운영 — 성도님 기록 |
| **그 밖의 모든 주소** | `ktpwthwqzgcqcrmsafdo` | 개발 — 비어 있음 |

localhost·미리보기·브랜치·github.io는 전부 개발이다. 개발일 때는 화면 오른쪽 위에 **「개발 DB」 띠**가 뜬다 — 그게 안 보이면 운영을 보고 있는 것이다. 관리자 화면(`admin.html`·`admin-stats.html`)도 같은 규칙을 따른다. 자세한 것은 `supabase/dev-setup.md`.

### 프론트를 고쳤을 때
1. 고친다 → `python -m http.server`로 **localhost에서 확인**(자동으로 개발 DB를 본다)
2. **`python tools/bump.py`** — 캐시태그·판 번호·APP_BUILD 일괄. 손으로 고치지 말 것
   · 여러 화면에 걸친 CSS·레이아웃이면 **`python tools/screen-sweep.py`**(화면 39개 × 8조건, 개발 DB) — ⚠️ 읽을 것 `docs/notes/capture-tools.md`
   · ⚠️ **새 글자색을 `--navy`·`--gold`·`--green`·`--error` 나 `var(--white)` 로 쓰면 `.dark` 짝을 같이 둔다** — 이 토큰들은 어두운 모드에서 안 바뀌어 글씨가 바탕에 묻힌다(2026-10-12 전수 조사에서 410곳 · `docs/notes/design-refresh.md`)
3. 커밋·푸시 → Actions가 자동 배포
4. **「이번 판에만 있는 표식」으로 배포를 확인한다**(아래)

⚠️ **깨진 판은 배포되지 않는다(2026-09-12).** Actions 가 `python tools/preflight.py` 를 먼저 돌려
**문법(`node --check`)과 캐시태그(`?v=` 끼리 · `APP_BUILD` 와)**를 보고, 하나라도 걸리면 **배포 단계가 아예 안 돈다**(1.8초 — 순수 함수 검사가 붙어 늘었다).
푸시 전에 손으로도 돌릴 수 있다. 검사를 더 세우려면 그 파일에 더한다 — **준비물이 필요한 검사는 넣지 말 것**
(`tests/*.cjs` 는 npm 꾸러미가 있어야 해서 못 넣었다).
**푸시 전에도 저절로 돈다(2026-10-12)** — `.githooks/pre-push` 가 main 으로 가는 푸시마다 preflight 를 돌려, 걸리면 푸시를 멈춘다(깨진 판이 main 에 올라 **모든 세션의 배포가 막히는 것**을 그 앞에서 막는다). 체크아웃마다 한 번 `git config core.hooksPath .githooks` (이 PC 의 공유 체크아웃은 켜 둠).
**위 1~4 차례는 스킬 `release` 로 — 친구가 `/release` 로 시작한다**(2026-12-25부터 `release`·`fn-deploy`·`sql-migrate`·`store-release` 넷은 머리말에 `disable-model-invocation: true` 가 있어 Claude 가 스스로 부르지 못한다 — 운영에 닿는 절차는 사람이 시작한다) — bump → preflight → 경로 지정 커밋 → 푸시 → Actions 대기 → 이번 판 표식 확인(`.claude/skills/release/SKILL.md`).
**운영에 닿는 걸음은 친구가 `/이름` 을 친 뒤에만 한다(2026-12-25 친구 결정).** main 푸시(`/release`) · `--prod` 함수 배포(`/fn-deploy`) · 운영 DB 쓰기(`/sql-migrate`) · 스토어 제출(`/store-release`)이 그렇다. 「배포해 줘」라는 말이나 계획서·노트의 「스킬 `release`」 단계만으로는 하지 않는다 — Claude 는 커밋 · 개발 배포 · 개발 SQL 까지 해 두고 멈춰 `/이름` 을 부탁한다(Skill 도구로 넷을 부르면 거절된다 — 차례 글은 **일하는 폴더의** `.claude/skills/<이름>/SKILL.md` 를 파일로 읽는다 · 세션을 연 폴더가 origin/main 보다 뒤처져 있으면 그 폴더의 사본과 `/이름` 으로 붙는 글은 낡은 글이다 — `git fetch origin` 뒤 `git diff --stat origin/main -- .claude/skills CLAUDE.md` 에 줄이 있으면 낡았다). 친구가 말로 시키면 되는 것은 셋 — 문서만 바꾼 푸시(= **나가는 범위 전체** `git diff --name-only origin/main...HEAD` 가 `*.md` 이거나 `docs/` 아래뿐일 때 — 내 커밋만이 아니라 함께 나가는 남의 커밋까지 본다. 폴더가 아니라 파일 하나하나로 가른다 — `*.md` 도 아니고 `docs/` 아래도 아닌 파일이 하나라도 있으면(`tools/` · `tests/` · `supabase/` 의 SQL·함수 · `자료/` 의 스크립트·산출물 · `.github/` · `.githooks/` · `.claude/hooks/` · `.claude/settings.json` · 화면 파일) `/release`. `supabase/README.md` · `자료/store/README.md` 처럼 그 폴더 아래의 `*.md` 는 문서 쪽이다. `*.md` 라도 `.claude/skills/*/SKILL.md` · `.claude/rules/*.md` 의 머리말(`disable-model-invocation` · `paths`)을 바꾼 커밋이 섞였으면 푸시 전에 그 줄을 친구에게 짚어 말한다 — 글이 아니라 설정이다. 걸음은 `.claude/skills/release/SKILL.md` 의 0 · ② · ④를 파일로 읽고 그대로 한다(① bump 와 ⑤ 표식 확인만 뺀다) — `git fetch origin` 을 먼저 하고, 푸시 앞에 `gh run list --branch main --limit 1` 이 도는 중이면 끝나기를 기다린다(`deploy.yml` 은 문서 푸시에도 돌고, 돌던 배포를 취소한다)) · 운영 읽기 질의 · 급히 문 닫기(`app_config` 한 줄 — 차례는 스킬 `gated-feature` 「급히 닫기」). 옛 계획서(`docs/superpowers/plans/`)와 노트에 남은 「스킬 `release` 로 올린다」·「bump → 푸시」·「👤 친구 확인 → 운영 SQL」도 이 규칙으로 읽는다 — 친구의 「예」는 말이고, 운영 DB 쓰기는 `/sql-migrate` 뒤다. 멈출 때 화면 · 서버 코드 커밋은 worktree 가지에 둔다 — 공유 체크아웃의 main 에 두면 남의 푸시에 bump 없이 실려 나간다. worktree 가지에서 올릴 때는 `git merge origin/main` 뒤 `git push origin HEAD:main`(`main` 이라고 쓰면 여러 worktree 가 함께 쓰는 로컬 main 이 올라간다).
**넷에도 셋에도 들지 않는 운영 쓰기(2026-12-25 임시 — 친구가 정하면 고친다):** 운영 api 의 쓰기 액션을 관리자 암호 · 서비스 키로 부르기(`docs/notes/kakao-memo.md` 「카톡 묵상만 꺼 주세요」 · 설교 반영의 `saveVerse`) · 운영 시크릿 넣기/지우기 · 형제 저장소(gocheok-sermons 등) main 푸시 · 교회 어드민 화면을 크롬으로 조작해 넣기 — 는 친구가 **그 일을 짚어** 시킨 뒤에만 한다. 묶음 말(「다 해 주세요」)이나 노트의 단계만으로는 하지 않는다.

### 백엔드(Edge Function)를 고쳤을 때 — **개발 먼저**
```bash
python tools/deploy-fn.py api --dev [--allow-ahead]   # 1) 개발
# localhost에서 확인한 뒤
python tools/deploy-fn.py api --prod                  # 2) 운영 — origin/main 과 같은 판만 올라간다
```
⚠️ **`supabase functions deploy` 를 직접 부르지 말고 배포 가드로(2026-10-12).** 작업 트리를 통째로 올리므로 남의 커밋 안 된 코드가 실려 나가거나, 낡은 체크아웃이면 남의 액션이 조용히 빠진다 — 가드가 둘 다 막고 빠지는 액션 이름을 찍는다. 읽을 것 `docs/notes/backend-api.md` 「배포 가드」
차례는 스킬 `fn-deploy` — 친구가 `/fn-deploy` 로 시작한다(`.claude/skills/fn-deploy/SKILL.md` — 개발 배포까지는 Claude 가 이 파일을 읽고 따른다 · `--prod` 는 친구가 시작한 뒤).

### SQL(마이그레이션)을 만들었을 때 — **개발 먼저** ⚠️
지금까지는 운영 SQL Editor에 바로 붙여 넣었다. **이제 개발에서 먼저 돌린다.**
운영 DB의 마이그레이션은 되돌릴 수 없고, 성도님 기록 위에서 실패하면 손쓸 방법이 없다.
개발에서 한 번 돌려 보는 데 드는 시간이 그 위험보다 훨씬 싸다.
넣는 법 · 적용 기록은 `docs/notes/sql-applied.md`. 차례는 스킬 `sql-migrate` — 친구가 `/sql-migrate` 로 시작한다(`.claude/skills/sql-migrate/SKILL.md` — 개발 DB 까지는 Claude 가 이 파일을 읽고 따른다 · 운영에 넣는 것은 친구가 시작한 뒤).

### 멈춘 뒤 부탁할 `/이름` 의 차례 (2026-12-25)
Claude 는 커밋 · 개발 배포 · 개발 SQL 까지 해 두고 멈춘다. 그때 보고에 **폴더 · 가지 · 나가는 커밋 수 · 친구가 칠 차례**를 적는다(worktree 가 여럿이라, 친구가 다른 세션에서 치면 어느 폴더의 일인지 알 길이 없다). 아래 차례는 Claude 가 이 문서와 스킬의 규칙을 이어 정리한 것이다 — 친구가 따로 정하면 이 표를 고치고, 스킬들은 이 표를 가리킨다.

| 무엇을 바꿨나 | 친구가 치는 차례 | 까닭 |
|---|---|---|
| 화면만 | `/release` | bump 는 그 차례 ① |
| 서버 코드만(새 표·새 칸 없음) | `/release`(bump 건너뜀) → `/fn-deploy` | 운영 함수는 `origin/main` 과 같은 판만 올라간다 |
| 새 표·새 칸을 **새 코드가 읽는다** | `/sql-migrate` → `/release` → `/fn-deploy` | main 에 들어간 코드는 SQL 없이도 남의 배포에 실려 나간다(2026-09-10 `verses.track`) |
| 이미 쓰는 표에 **행·값**을 더해 옛 코드가 주워 간다 | `/release` → (서버 코드가 있으면 `/fn-deploy`) → `/sql-migrate` | 옛 코드가 새 행을 주워 화면 숫자가 조용히 틀어진다 |
| 서버와 화면이 한 가지에 | `/release` → `/fn-deploy` | `/release` 는 그 가지의 HEAD 를 통째로 올려 화면도 함께 나간다 — 운영 함수가 올라갈 때까지의 틈은 문이 닫혀 있으면 🧪 시험 참여자에게만 보인다 |

- 마지막 줄의 틈까지 없애려면 세 번으로 나눈다 — 서버 커밋만 든 가지에서 `/release` → `/fn-deploy` → 화면 커밋이 든 가지에서 `/release`. 서버 커밋만 든 가지는 `git worktree add C:/Projects/v2-wt/<이름>-srv -b <가지>-srv origin/main` 뒤 서버 커밋만 `git cherry-pick`(스킬 `release` 0 의 꼴).
- 칸을 지우거나 이름을 바꿀 때는 그 칸을 안 읽는 코드가 먼저 운영에 — 세 경우의 표는 `.claude/skills/sql-migrate/SKILL.md` ⑦.

### 협업(2026-08-27~)
`main`은 PR로만 들어간다(관리자는 예외 — 친구는 그대로 푸시하면 되고 `Bypassed rule violations` 줄이 함께 뜬다).
협업자는 **브랜치 → 로컬에서 개발 DB로 확인 → PR**. 친구가 보고 머지한다.

⚠️ **`bump.py`는 PR에 넣지 않는다.** 두 사람이 각자 bump하면 `index.html`·`app.js`가 매번 충돌한다.
**머지한 뒤 친구가 한 번** 돌려 푸시한다. 머지 푸시만으로는 캐시태그가 안 올라 브라우저에 옛 파일이 남는다.

### 배포 확인
**「이번 판에만 있는 표식」으로** 한다. 새로 넣은 문구·상수처럼 **이전 판에는 없던 것**을 찾거나, 지운 문구가 **사라졌는지**를 본다. 이전 판에도 있던 이름(함수명·클래스명)으로 검사하면 CDN이 옛 파일을 내보내도 그대로 통과해 「배포 완료」로 오인한다(2026-08-25에 두 번 그랬다). 가장 확실한 것은 라이브 `app.js`의 `APP_BUILD`가 `index.html`의 `?v=`와 같은지 보는 것이다.
```bash
V=$(grep -o 'app.js?v=[0-9a-z]*' index.html | head -1 | cut -d= -f2)
curl -s "https://gocheok.onlybible.kr/app.js?v=$V" | grep -o 'APP_BUILD = "[0-9a-z]*"'
```

## 여러 세션이 같은 저장소에서 동시에 일한다 (2026-09-10)
세 세션(시편 액자·사역신청/관리자·이벤트 플랫폼)이 **같은 체크아웃**에서 동시에 일하다 사고가 났다.

⚠️ **`git add <파일>` 도 안전하지 않다.** 남이 그 파일을 통째로 스테이징하면 내 미완성 작업이 함께 나간다. 실제로 시편 액자가 사역신청 커밋에 딸려 나가 **푸시=배포**로 성도님 첫 화면에 떴고, 운영 서버는 옛 판이라 「 에 시작해요」(날짜가 빈 채)로 보였다.
→ **공용 파일(`app.js`·`style.css`·`index.ts`·`index.html`)은 `git apply --cached` 로 내 헝크만 담는다.** 커밋 직전 `git diff --cached` 로 남의 것이 없는지 본다.
→ **미완성 기능은 처음부터 노출 게이트를 달고 시작한다**(`psalmVisible()`·`passagesVisible()`). 이 저장소는 push 가 곧 배포라 「아직 안 끝났으니 괜찮다」가 성립하지 않는다.
→ **배포는 git 이 아니라 작업 트리를 올린다.** `supabase functions deploy` 를 하면 **남의 커밋 안 된 코드도 함께 나간다.** 배포 전에 `git status` 를 본다.
→ **배포 순서는 기능마다 다르다.** 새 표에 새 액션만 얹으면 **표가 먼저**(빈 표는 아무도 안 읽는다). 이미 성도님이 쓰는 표에 행이나 값을 더하면 **코드가 먼저**(옛 코드가 그 행을 주워 간다). 새 칸을 새 코드가 읽는 경우는 SQL 이 먼저다(2026-09-10 `verses.track` 을 읽는 코드가 SQL 없이 나가 `getVerses` 가 통째로 실패했다 — 세 경우의 표는 `.claude/skills/sql-migrate/SKILL.md` ⑦ · 「칸이나 행」이라 적혀 있던 것을 2026-12-25 에 갈랐다). 「SQL 먼저」를 규칙으로 외우면 두 번째 경우에 화면이 **오류가 아니라 숫자가 달라지는 식으로 조용히** 틀어진다.

## 저장소 협업 (2026-08-27)
`uichan8`(김의찬)을 **쓰기 협업자**로 초대했다. 함께 main은 **PR로만** 고치도록 보호를 걸었다 — 직접 푸시하면 gocheok.onlybible.kr에 곳바로 배포되는 저장소라 눈을 한 번은 거쳐야 한다. **관리자(sewoongkim1)는 그대로 푸시한다**(`enforce_admins: false`) — `python tools/bump.py` → 푸시 → 배포 흐름은 달라지지 않는다. main 강제 푸시·삭제는 둘 다 막았다.
⚠️ **main 보호는 시크릿을 지키지 못한다.** 저장소 시크릿(`ADMIN_SECRET`·`TELEGRAM_*`)은 **어느 가지의 워크플로에서든** 읽힌다 — 협업자가 새 가지에 워크플로 하나를 올리면 그만이다. 그리고 `ADMIN_SECRET`은 세 앱이 함께 쓰는 관리자 비번이다. 막으려면 시크릿을 **Environment로 옮기고 배포 브랜치를 main으로 제한**해야 한다(승인 절차 없이도 다른 가지에서는 안 읽힌다).

## 가드 훅 — `.claude/settings.json` (2026-12-22 저장소에 올림)

Claude 가 실수하기 쉬운 두 가지를 **사람이 잊어도 막는다**(PreToolUse 훅 · 2026-10-12 만듦 · 스크립트는 `.claude/hooks/guard-bash.py`).
- 막는 것: ① `supabase functions deploy` 직접 호출(→ `python tools/deploy-fn.py <함수> --dev|--prod`) ② 변경을 통째로 담는 `git add` 꼴 `-A`·`--all`·`.`(→ 고친 파일 경로를 하나씩). 둘 다 위 「여러 세션이 같은 저장소에서 동시에 일한다」 사고에서 나왔다.
- 등록은 이 저장소의 `.claude/settings.json` 한 곳이고 **훅만** 든다. 경로는 `$CLAUDE_PROJECT_DIR` 기준, 도구는 `Bash|PowerShell` 만, 끝에 `|| exit 0`(훅이 고장 나도 일을 막지 않는다 — 스크립트 방침과 같다). 전에는 메인 폴더에만 있던 커밋 안 된 파일이라, 작업 폴더(worktree)에서 시작한 세션에는 가드가 없었다.
- ⚠️ **이 파일에 절대 경로(`c:\Projects\…`)를 넣지 말 것.** python 이 스크립트를 못 찾으면 종료코드 **2** 로 끝나고, 훅에서 2 는 「막기」다 — 다른 PC·폴더에서 모든 도구 호출이 막힌다(2026-12-22 직접 재 봄). `|| exit 0` 도 지우지 말 것.
- ⚠️ **개인 허용 규칙(`permissions.allow` — 예 `Bash(supabase db query:*)` 는 운영 DB 질의까지 묻지 않고 통과)은 이 파일에 넣지 말고** `.claude/settings.local.json`(커밋 안 됨)에 둔다. 이 저장소는 공개고, 올리면 협업자·모든 세션이 같이 받는다.
- 이 PC 의 메인 폴더에는 커밋 안 된 옛 `.claude/settings.json`(절대 경로 훅 + 개인 허용 4줄)이 있었다. 이 파일이 main 에 올라온 뒤 메인 폴더에서 pull 하려면 **그 파일을 먼저 옆으로 치운다**(안 치우면 「untracked working tree files would be overwritten」 로 pull 이 멈춘다). 허용 4줄은 `settings.local.json` 으로 옮기면 유지된다.
- 시험: 훅은 **세션을 시작할 때** 읽는다 — 새 작업 폴더 세션에서 금지된 명령(`git add -A`)을 시켜 「git add 는 고친 파일 경로를 하나씩…」 으로 막히는지 본다. 안 막히면 `$CLAUDE_PROJECT_DIR` 이 안 풀린 것(훅은 조용히 건너뛴다).

## CLAUDE.md 에서 옮김 (2026-12-22)

> CLAUDE.md 「스택 · 도메인」 의 「배포 규칙」 아래에 있던 네 줄을 옮겨 온 원문이다(2026-12-22 · 지도를 가볍게 하려고 — 글자는 한 글자도 안 고쳤고 들여쓰기만 풀었다). CLAUDE.md 에는 「판 번호는 소수점 3자리」 한 줄과 이 자리로 오는 길만 남겼다.

- 태그는 **하나만** 셈한다(2026-10-06) — 가지를 합치다 `index.html` 이 부딪혀 한 줄만 옛 태그로 남아도 `bump.py` 를 한 번 돌리면 모두 같은 새 태그로 모인다(전에는 줄마다 따로 셈해, 같은 날에는 다시 돌려도 계속 갈려 preflight 가 배포를 막았다).
- 판 번호는 항상 **소수점 3자리** (예 `v3.000 → v3.001`, 절대 `v3.0`/`v3.01`로 줄이지 않음). 2026-07-21 `v3.02`에서 `v3.000`으로 리셋해 3자리 체계 시작.
- `?v=`는 브라우저 캐시만 무력화할 뿐, **파일 내용을 고르지 않는다**. 배포 직후 CDN이 옛 app.js를 내보내면 브라우저가 그 옛 내용을 새 주소 아래 캐시해 최대 10분간 옛 화면이 남는다. 그래서 app.js는 자신의 `APP_BUILD`와 index.html이 부른 `?v=`를 비교해, 다르면 `cache:"reload"`로 다시 받아 한 번만 새로고침한다(마지막 안전장치).
- 서비스워커는 화면(HTML) 요청을 `no-store`로 넘긴다 — 옛 index.html이 남으면 그 안의 태그도 옛것이라 통째로 옛 화면이 되기 때문.

## CLAUDE.md 에서 옮김 (2026-12-22 · 지도 줄이기)

> CLAUDE.md 를 줄이면서 덜어 낸 절의 **원문**이다 — 글자는 한 글자도 안 고쳤고 절 제목만 한 단계 낮췄다(`##` → `###`). CLAUDE.md 에는 ⚠️ 규칙만 줄여 남겼다. 줄이기 전 판은 커밋 `04d5709`.

### 폴더 — 참고·산출물은 `자료/` (2026-10-08)

화면이 안 쓰는 참고·산출물은 모두 `자료/` 아래다 — GitHub 에 올라가는 폴더(`marketing`·`ministry`·`store`·`psalm`·`migrate`·`booklet`·`navi`·`ai-ask`·`성경인물`·`옛화면`·`2027사역신청도움말`)와 이 PC 에만 두는 폴더(`education`·`newfamily`·`AppForm`·`Picture`·`당회보고` 등 — `.gitignore` 로 막았거나 아직 안 올린 것). **`자료/` 는 사이트로 안 나간다.**
- ⚠️ **화면이 부르는 파일을 `자료/` 에 두지 말 것** — localhost 에서는 열리고 운영에서만 404 가 난다. 화면용은 `img/`(그림 · `img/screenshots/` 는 manifest)·`files/`(내려받는 파일)에.
- ⚠️ 새 참고 폴더를 루트에 만들지 말고 `자료/` 아래에. 개인정보가 든 것은 `.gitignore` 에 **`자료/…` 경로로** 막는다(사이트에서 빠져도 GitHub 저장소는 공개다).
- `자료/booklet/`(소책자 생성기 · 2026-10-08 옮김)은 **코드·설정만** 올린다 — PDF·그림·만든 HTML 은 이 PC 에만 있다. 읽을 것 `docs/notes/classics-booklet.md` 끝.
- ⚠️ **사이트에는 화면이 쓰는 파일만 나간다(2026-10-08 · 808개 → 190개).** 목록은 `tools/site.py` 한 곳 — 루트의 화면 파일(html·js·css·json·그림·ics) + `js`·`img`·`music`·`files`·`guide`·`privacy`·`quiz`·`cert`·`install`(앱 설치 안내 · 2026-10-15 · `docs/notes/manual-guide.md` 끝)·`go`(인쇄물 QR 짧은 주소 → 유튜브 · 2026-10-28 · `go/README.md`)·`.well-known`. `CLAUDE.md`·`docs/`·`supabase/`·`tools/`·`tests/`·`자료/booklet/`·`bible-note/`·`android-app/`·`ios-app/` 는 주소로 안 열린다(GitHub 저장소는 여전히 공개). **새 화면 폴더를 만들면 `SITE_DIRS` 에 더할 것** — `preflight` [4] 가 src·href 는 잡지만 코드가 조립하는 주소는 못 본다. `python tools/site.py` 로 무엇이 나가는지 세어 볼 수 있다.

### 스택 · 도메인

- **Vanilla JS PWA**(프레임워크 없음) — `index.html` + `app.js`(대형 단일 파일) + `sw.js`
- **GitHub Pages** 배포: repo `sewoongkim1/bible-memorize-church-app-v2`, 도메인 **gocheok.onlybible.kr**(CNAME), push→Actions 배포
- 배포 규칙: **`python tools/bump.py` 한 번**이면 `?v=` 캐시태그(app.js·style.css·js/*.js) · 스플래시 `.splash-ver` +0.001 · app.js의 `APP_BUILD`가 함께 올라간다. 손으로 고치지 말 것 — 태그 하나를 빠뜨리면 옛 파일이 브라우저에 남는다.
  - 판 번호는 항상 **소수점 3자리**(예 `v3.000 → v3.001` · 절대 `v3.0`/`v3.01` 로 줄이지 않음).
  - 까닭과 사연 — 태그를 **하나만** 셈하는 것 · `?v=` 가 못 고르는 CDN 옛 파일과 `APP_BUILD` 안전장치 · 서비스워커 `no-store` — 은 `docs/notes/dev-deploy.md` 끝 「CLAUDE.md 에서 옮김 (2026-12-22)」.

### 첫 실행 속도 (2026-08-27)

⚠️ **글꼴 CSS는 절대 `rel="stylesheet"`로 두지 말 것.** 한글 웹폰트 넷을 부르면 구글이 돌려주는 CSS 하나가 **765KB**다(app.js 523KB + style.css 273KB보다 크다 — 한글은 조각이 597개, `@font-face`가 1,107개라 그렇다). 그걸 그대로 두면 **다 받을 때까지 스플래시조차 안 뜬다** — 처음 설치한 분이 느린 통신에서 흰 화면만 본다(테스터 제보로 발견).
→ `media="print" onload="this.media='all'"` 로 받아 두었다가 나중에 적용한다. `display=swap`이라 그전까지는 기기 기본 글꼴로 보이고 준비되면 바뀐다. `<noscript>` 폴백을 함께 둔다. `fonts.gstatic.com` **preconnect**도 필요하다(폰트 파일은 거기서 온다).
→ 쓰지 않는 굵기는 뺀다(`font-weight:300`은 한 곳도 안 써서 뺐다 · 765→672KB).
→ **서버는 범인이 아니었다** — `getVerses`는 0.22~0.36초이고 인트로 슬라이드와 병렬로 돈다. 느리다는 제보가 오면 **글꼴부터** 볼 것.
