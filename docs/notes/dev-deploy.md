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
**문법(`node --check`)과 캐시태그(`?v=` 끼리 · `APP_BUILD` 와)**를 보고, 하나라도 걸리면 **배포 단계가 아예 안 돈다**(이 PC 에서 40~50초 — 대부분 [3] 순수 함수 검사 · 2026-12-25 잼).
푸시 전에 손으로도 돌릴 수 있다. 검사를 더 세우려면 그 파일에 더한다 — **준비물이 필요한 검사는 넣지 말 것**
(`tests/*.cjs` 는 npm 꾸러미가 있어야 해서 못 넣었다).
**푸시 전에도 저절로 돈다(2026-10-12)** — `.githooks/pre-push` 가 main 으로 가는 푸시마다 preflight 를 돌려, 걸리면 푸시를 멈춘다(깨진 판이 main 에 올라 **모든 세션의 배포가 막히는 것**을 그 앞에서 막는다). 체크아웃마다 한 번 `git config core.hooksPath .githooks` (이 PC 의 공유 체크아웃은 켜 둠).
**도구 시험은 Actions 에서 따로 돈다(2026-12-26 친구 결정).** `.github/workflows/tool-tests.yml` 이 main 푸시마다, 그리고 main 으로 가는 PR 마다(PR 은 2026-12-26 친구 결정 — 협업자 PR 이 합치기 전에 시험된다 · 비밀을 쓰지 않고 토큰은 읽기뿐이니 `pull_request_target` 으로 바꾸지 않는다) 가드 훅 · 규칙 검사의 시험(`tests/guard-bash.test.py` · `tests/rules-check.test.py`)을 돌린다 — **배포는 막지 않는다**(속도를 재는 줄이 있어 러너가 느린 날 헛실패가 날 수 있고, pre-push 는 이 시험을 부르지 않아 올리기 전에 잡히지 않는다 — 막게 두면 훅을 건드리지 않은 화면 배포까지 멈춘다). Actions 는 리눅스라 윈도에서만 서는 장면(규칙 시험의 정션 · 대소문자 장면 — 그래서 542개가 아니라 537개)을 건너뛴다 — 규칙 검사를 고쳤으면 윈도에서도 한 번 돌린다. main 푸시마다 실행이 **둘** 생긴다 — 배포를 지켜볼 때는 `gh run list --workflow deploy.yml --commit <푸시한 해시>` 로 그 커밋의 배포 실행을 찾는다(스킬 `release` ④). main 의 가장 새 실행은 도구 시험이거나 매일 도는 모니터 · 월요일 아침의 보안 점검 · 손 실행일 수 있고, 예약 실행도 그때의 main 머리 해시를 단다 — `--workflow` 와 `--commit` 을 함께 준다. 옛 계획서(`docs/superpowers/plans/` — 이 저장소를 보는 여덟 곳 · `-R …` 가 붙은 꼴 포함)의 `gh run list … --branch main --limit 1` 도 그렇게 읽는다. 두 실행은 서로 기다리지도 취소하지도 않는다 — 배포가 됐는지는 deploy.yml 실행으로 본다. 도구 시험만 빨가면 배포를 다시 돌리지 말고 친구에게 알린다.
**위 1~4 차례는 스킬 `release` 로 — 친구가 `/release` 로 시작한다**(2026-12-25부터 `release`·`fn-deploy`·`sql-migrate`·`store-release` 넷은 머리말에 `disable-model-invocation: true` 가 있어 Claude 가 스스로 부르지 못한다 — 운영에 닿는 절차는 사람이 시작한다) — bump → preflight → 경로 지정 커밋 → 푸시 → Actions 대기 → 이번 판 표식 확인(`.claude/skills/release/SKILL.md`).
**운영에 닿는 걸음은 친구가 `/이름` 을 친 뒤에만 한다(2026-12-25 친구 결정).** main 푸시와 PR 머지(`/release` — `gh pr merge` 는 2026-12-26 친구 결정) · `--prod` 함수 배포(`/fn-deploy`) · 운영 DB 쓰기(`/sql-migrate`) · 스토어 제출(`/store-release`)이 그렇다. 「배포해 줘」라는 말이나 계획서·노트의 「스킬 `release`」 단계만으로는 하지 않는다 — Claude 는 커밋 · 개발 배포 · 개발 SQL 까지 해 두고 멈춰 `/이름` 을 부탁한다(Skill 도구로 넷을 부르면 거절된다 — 차례 글은 **일하는 폴더의** `.claude/skills/<이름>/SKILL.md` 를 파일로 읽는다 · 세션을 연 폴더가 origin/main 보다 뒤처져 있으면 그 폴더의 사본과 `/이름` 으로 붙는 글은 낡은 글이다 — `git fetch origin` 뒤 `git diff --stat HEAD...origin/main -- .claude/skills CLAUDE.md` 에 줄이 있으면 낡았다). 친구가 말로 시키면 되는 것은 셋 — 문서만 바꾼 푸시(= **나가는 범위 전체** `git diff --name-only origin/main...HEAD` 가 `*.md` 이거나 `docs/` 아래뿐일 때 — 내 커밋만이 아니라 함께 나가는 남의 커밋까지 본다. 폴더가 아니라 파일 하나하나로 가른다 — `*.md` 도 아니고 `docs/` 아래도 아닌 파일이 하나라도 있으면(`tools/` · `tests/` · `supabase/` 의 SQL·함수 · `자료/` 의 스크립트·산출물 · `.github/` · `.githooks/` · `.claude/hooks/` · `.claude/settings.json` · 화면 파일) `/release`. `supabase/README.md` · `자료/store/README.md` 처럼 그 폴더 아래의 `*.md` 는 문서 쪽이다. `*.md` 라도 `.claude/skills/*/SKILL.md` · `.claude/rules/*.md` 의 머리말(`disable-model-invocation` · `paths`)을 바꾼 커밋이 섞였으면 푸시 전에 그 줄을 친구에게 짚어 말한다 — 글이 아니라 설정이다. 걸음은 `.claude/skills/release/SKILL.md` 의 0 · ② · ③(아직 커밋 전이면) · ④ · ⑥을 파일로 읽고 그대로 한다(① bump 와 ⑤ 표식 확인만 뺀다) — `git fetch origin` 을 먼저 하고, 푸시 앞에 `gh run list --workflow deploy.yml --limit 1` 이 도는 중이면 끝나기를 기다린다(`deploy.yml` 은 문서 푸시에도 돌고, 돌던 배포를 취소한다)) · 운영 읽기 질의 · 급히 문 닫기(`app_config` 한 줄 — 차례는 스킬 `gated-feature` 「급히 닫기」). 옛 계획서(`docs/superpowers/plans/`)와 노트에 남은 「스킬 `release` 로 올린다」·「bump → 푸시」·「한 줄 + bump」·「👤 친구 확인 → 운영 SQL」도 이 규칙으로 읽는다 — 친구의 「예」는 말이고, 운영 DB 쓰기는 `/sql-migrate` 뒤다. 멈출 때 화면 · 서버 코드 커밋은 worktree 가지에 둔다 — 공유 체크아웃의 main 에 두면 남의 푸시에 bump 없이 실려 나간다. worktree 가지에서 올릴 때는 `git merge origin/main` 뒤 `git push origin HEAD:main`(`main` 이라고 쓰면 여러 worktree 가 함께 쓰는 로컬 main 이 올라간다).
**넷에도 셋에도 들지 않는 운영 쓰기(2026-12-26 친구 결정):** 운영 api 의 쓰기 액션을 관리자 암호 · 서비스 키로 부르기(`docs/notes/kakao-memo.md` 「카톡 묵상만 꺼 주세요」 · 설교 반영의 `add-local`(운영 적재)) · 운영 시크릿 넣기/지우기 · 형제 저장소(말씀 · 찬양 · 교회 어드민) main 푸시와 함수 배포 · 교회 어드민 화면을 크롬으로 조작해 넣기 — 는 친구가 **그 일을 짚어** 시킨 뒤에만 한다. 묶음 말(「다 해 주세요」)이나 노트의 단계만으로는 하지 않는다. PR 머지(`gh pr merge`)는 여기 들지 않는다 — main 에 넣는 일이라 위 넷의 `/release` 차례 안에서만 한다(걸음은 스킬 `release` 0). Actions 워크플로 켜기 · 손 실행(`gh workflow enable` · `gh workflow run` · `gh run rerun`)은 시켜도 하기 전에 친구에게 먼저 묻는다(PR 머지 · 워크플로 모두 2026-12-26 친구 결정 · `/release` 차례 안에서 멈춘 배포를 다시 돌리는 것은 그 차례의 일이다).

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
| 서버와 화면이 한 가지에 | `/release` → `/fn-deploy` | `/release` 는 그 가지의 HEAD 를 통째로 올려 화면도 함께 나간다 — 운영 함수가 올라갈 때까지의 틈은 문이 닫혀 있으면 🧪 시험 참여자에게만 보인다 · 문이 열려 있거나 문이 없는 기능에서 새 화면이 새 액션(또는 새 응답 칸)을 부르면 아래처럼 세 번으로 나눈다 — 화면이 먼저 나가면 운영 함수가 올라갈 때까지 모든 성도님께 그 액션이 `unknown action` 으로 실패한다 |

- 문이 열린 기능이거나 마지막 줄의 틈까지 없애려면 세 번으로 나눈다 — 서버 커밋만 든 가지에서 `/release` → `/fn-deploy` → 화면 커밋이 든 가지에서 `/release`. 서버 커밋만 든 가지는 `git worktree add C:/Projects/v2-wt/<이름>-srv -b <가지>-srv origin/main` 뒤 서버 커밋만 `git cherry-pick`(스킬 `release` 0 의 꼴).
- 칸을 지우거나 이름을 바꿀 때는 그 칸을 안 읽는 코드가 먼저 운영에 — 세 경우의 표는 `.claude/skills/sql-migrate/SKILL.md` ⑦.

### 협업(2026-08-27~)
`main`은 PR로만 들어간다(관리자는 예외 — 친구는 그대로 푸시하면 되고 `Bypassed rule violations` 줄이 함께 뜬다).
협업자는 **브랜치 → 로컬에서 개발 DB로 확인 → PR**. 친구가 보고 머지한다 — Claude 가 `gh pr merge` 로 머지하는 것은 친구가 `/release` 를 친 뒤 그 차례 안에서만이고, 화면 파일이 들었으면 아래 bump 도 그 차례에서 이어 한 번 한다(스킬 `release` 0 · 2026-12-26 친구 결정). 저장소는 squash 머지만 받고(머지 커밋 · rebase 머지는 꺼져 있다 · 머지하면 PR 가지가 지워진다 — 같은 저장소 가지만, 협업자 fork 의 가지는 남는다), main 은 승인 1개가 있어야 머지된다(`required_approving_review_count=1` · 관리자는 건너뛸 수 있다 · 승인 뒤 커밋이 더 와도 승인이 남는다 · 도구 시험 통과는 요구하지 않는다 — 모두 2026-12-26 `gh api` 로 봄). 그래서 `/release` 차례는 친구 계정의 승인이 지금 머리에 있는지 · 그 뒤로 base 가 바뀌지 않았는지를 한 덩이로 본다(스킬 `release` 0 의 1 — 공개 저장소라 셈에 안 드는 승인도 목록에 뜬다 · 2026-12-27 올리기 전 검토가 짚음). 아니면 멈추고 친구에게 — 친구가 GitHub 에서 지금 머리에 승인하거나 손수 머지한다(Claude 는 `gh pr review --approve` 로 승인하지 않는다). ⚠️ 승인이 남으니 협업자는 친구의 옛 승인 하나로 GitHub 에서 스스로 머지할 수도 있다 — 닫는 것은 main 보호 설정(「Dismiss stale pull request approvals when new commits are pushed」 · 「Require approval of the most recent reviewable push」)이라 친구가 정한다(백로그 「main 보호」 줄).

⚠️ **`bump.py`는 PR에 넣지 않는다.** 두 사람이 각자 bump하면 `index.html`·`app.js`가 매번 충돌한다.
**머지한 뒤 한 번** 돌려 푸시한다(`/release` — Claude 가 그 차례에서 머지했으면 같은 차례의 5 · 스킬 `release` 0). 머지 푸시만으로는 캐시태그가 안 올라 브라우저에 옛 파일이 남는다.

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

**worktree(`C:/Projects/v2-wt/<이름>`)에서 일할 때 (2026-12-25)**
- 올릴 때는 `git push origin HEAD:main` — `main` 이라고 쓰면 내 가지가 아니라 여러 worktree 가 함께 쓰는 로컬 main 이 올라간다(스킬 `release` ④).
- **가드 훅 · 스킬 · CLAUDE.md 는 세션을 연 폴더의 것이 읽힌다.** 메인 폴더에서 연 세션은 worktree 에서 일해도 메인 폴더의 훅이 돈다. worktree 에서 세션을 열면 그 폴더에 `.claude/settings.json` 이 있어야 훅이 돈다 — 2026-12-22 전에 딴 가지에는 없다(2026-12-25 에 세어 보니 다른 worktree 열 곳 가운데 여덟 곳 · 스킬 넷의 잠금 `disable-model-invocation` 은 열 곳 모두 없다). `git merge origin/main` 으로 받기 전까지 그 폴더의 세션에서는 `git add -A` 가 막히지 않고, Claude 가 `release` 같은 스킬을 스스로 부를 수 있다.
- **경로 조건 규칙(`.claude/rules/`)과 하위 폴더 `CLAUDE.md` 는 세션을 연 폴더 안의 파일에만 붙는다.** 메인 폴더에서 연 세션이 worktree 의 파일을 읽으면 안 붙는다 — 그 worktree 에서 세션을 열거나 규칙 파일을 직접 읽는다(아래 「경로 조건 규칙」).

## 저장소 협업 (2026-08-27)
`uichan8`(김의찬)을 **쓰기 협업자**로 초대했다. 함께 main은 **PR로만** 고치도록 보호를 걸었다 — 직접 푸시하면 gocheok.onlybible.kr에 곳바로 배포되는 저장소라 눈을 한 번은 거쳐야 한다. **관리자(sewoongkim1)는 그대로 푸시한다**(`enforce_admins: false`) — `python tools/bump.py` → 푸시 → 배포 흐름은 달라지지 않는다. main 강제 푸시·삭제는 둘 다 막았다.
⚠️ **main 보호는 시크릿을 지키지 못한다.** 저장소 시크릿(`ADMIN_SECRET`·`TELEGRAM_*`)은 **어느 가지의 워크플로에서든** 읽힌다 — 협업자가 새 가지에 워크플로 하나를 올리면 그만이다. 그리고 `ADMIN_SECRET`은 세 앱이 함께 쓰는 관리자 비번이다. 막으려면 시크릿을 **Environment로 옮기고 배포 브랜치를 main으로 제한**해야 한다(승인 절차 없이도 다른 가지에서는 안 읽힌다).

## 가드 훅 — `.claude/settings.json` (2026-12-22 저장소에 올림 · 2026-12-25 넓힘 · 2026-12-26 autostash · 경로 없는 git stash)

Claude 가 실수하기 쉬운 세 가지를 **사람이 잊어도 막는다**(PreToolUse 훅 · 2026-10-12 만듦 · 스크립트는 `.claude/hooks/guard-bash.py` — **막는 꼴 · 못 보는 꼴의 원본은 그 파일 머리 주석**이다).
- 막는 것: ① `supabase functions deploy` 직접 호출(→ `python tools/deploy-fn.py <함수> --dev|--prod`) — 판 번호(`npx supabase@latest`) · 사이에 낀 옵션 · 따옴표로 싼 실행 파일 경로도 본다. ② 통째로 담는 git(→ 고친 파일 경로를 하나씩) — `git add`(= `git stage`)의 `-A`·`--all`·`-u`·`--update` · 경로 자리의 `.`·`..`·`*`·`:/`·`:(top)` · 빼기 경로만 준 꼴(`git add ':!docs'` — 빈칸이 든 것도), 경로에 변수 · 치환이 든 꼴(`git add ./$F` · `$(pwd)` · `"$PWD"` · `$(git diff --name-only)` · 파워셸 `$_` · `$args` — 비면 `./` 가 되거나 펼치면 전부다 · 2026-12-27 친구 결정 · 경로는 글자로: 셸 함수 · for 되풀이의 `"$f"` 도 해 없이 막힌다 · 돌려 쓰기 대상 `2>$null` 과 `git -C "$W"` 의 값은 경로가 아니다), `git commit` 의 `-a`(`-am`)·`--all`·경로 자리의 `.`. `git -C <폴더> add …` 처럼 사이에 옵션이 끼어도, 한 낱말로 싼 옵션(`git commit "-am 글"`)이어도, 돌려 쓰기(`2>&1`) 뒤에 인자가 더 와도 본다. 둘 다 위 「여러 세션이 같은 저장소에서 동시에 일한다」 사고에서 나왔다(`-u` · `commit -a` 는 2026-12-25 친구 결정으로 더했다).
- 막는 것 ③ autostash · 경로 없는 `git stash`(2026-12-26 친구 결정 → 담긴 것 · 고친 것이 있어 `pull --rebase` 가 거절되면 멈추고 친구에게 — 스킬 `release` 0) — `git pull` · `git rebase` · `git merge` 의 `--autostash`(어디에 적어도 · 줄여 쓴 `--au` … 도 — git 2.52 는 pull · merge 에서 `--au`, rebase 에서 `--autost` 부터 받는다), 명령 줄 설정 `-c rebase.autoStash[=켜는 값]`(키만 적어도 켠다) · `merge.autoStash` · `pull.autoStash` · `--config-env=<키>=<변수>`, 오래 남는 설정 `git config [--local|--global|--system|--worktree|-f 파일] <키> <켜는 값>` · `git config set …` · `--add` · `--replace-all` · `--bool` · `--type`(git config 는 첫 위치 인자에서 옵션 읽기를 멈추니 키 다음 낱말은 무엇이든 값이다 — `<키> true --get` · `<키> -1` 도 막는다 · 값을 받는 긴 옵션은 줄인 꼴 `--co` 도 git 이 받는다), 따옴표로 싼 `-c "rebase.autostash= 1"`(git 은 정수 앞 빈칸을 건너뛰어 켠다) · 따옴표가 낱말 가운데서 열린 `-c rebase."autostash= 1"` · 파워셸의 값 끝 백틱 ``-c rebase.autostash=` 1`` · 한 줄 별칭 `-c "alias.up=pull --rebase --autostash" up`. 낱말에 붙은 빈 따옴표는 셸처럼 지우고 읽는다(`--autostash""` · `git ""pull` · `git add ''-A` 도 막는다). 빈 따옴표만 맞붙은 낱말(`-m """" -a` · `git -C """" rebase --autostash`)은 빈 글 자리 하나로 읽고, 홀로 선 빈 따옴표는 없는 것으로도 읽는다(파워셸 5.1 은 `""` · `''` 인자를 버려 `git "" add -A` 가 git add -A 로 돈다 · 2026-12-26 셋째 검토). `--no-autostash` · 끄는 값(false · no · off · 0 · 빈 값 — `-c rebase.autostash=""` 도) · 키 앞의 읽기(`--get` · 키만) · 지우기(`--unset`)는 지나간다(빈칸이 든 따옴표 값 · 홀로 선 빈 따옴표 값은 확실하지 않아 막는다 — `-c "rebase.autostash= 0"` · `git config rebase.autostash ""` · `''""`). pull · rebase · merge · config 뒤 같은 조각의 git 도 본다(`git pull --rebase git add -A`) · 파워셸 도구는 따옴표 밖의 따로 쓴 CR 을 문장 끝으로 읽는다(5.1 이 그렇게 돈다 — `git pull<CR>git add -A` · 주석 안의 따옴표는 따옴표로 보지 않는다 — `git status # don't<CR>git add -A`). 공유 체크아웃에서 autostash 는 남이 담아 둔 고침까지 치웠다 되돌린다 — 되돌릴 때 색인을 살리지 않아 `git apply --cached` 로 고른 헝크가 흐트러지고, 되돌리다 충돌하면 남의 고침이 stash 에 남는다(메인 폴더는 `branch.main.rebase true` 라 맨 `git pull` 도 rebase 로 돈다 — `rebase.autoStash` 가 켜져 있으면 말없이 치운다). 내 worktree 에 내 고침뿐이면 `git stash push -- <내 경로>` 로 내 것만 치운 뒤 받는다(경로 없는 `git stash` · `-S`/`--staged` · `save` 는 훅이 막는다 — 2026-12-26 친구 결정 · 까닭 글 `WHY_STASH` · 막는 꼴은 훅 머리 주석 3).
- **커밋은 두 갈래다(2026-12-25).** 나만 고친 파일은 `git commit -m "…" -- <파일>`(그 파일의 작업본 전체가 실린다). 남도 고치는 파일은 `git apply --cached` 로 내 헝크만 담고 `git diff --cached` 로 색인에 내 것만 있는지 본 뒤 **경로 없이** 커밋한다 — 경로를 주면 담아 둔 헝크가 아니라 파일 전체가 나간다.
- 글자일 뿐인 것(`echo` · `grep` · 한 줄 커밋 글 · heredoc 커밋 글 · 주석)은 막지 않는다. 다만 **확실하지 않으면 글자만 보고 막는다**(진짜 명령을 놓치는 것보다 낫다) — 명령이 아니라 글자 때문에 막혔으면 그 글을 명령 줄 밖에 둔다: 커밋 글은 Write 도구로 파일에 적어 `git commit -F <파일>`.
- 파워셸 도구의 명령은 bash 방식과 파워셸 방식으로 **두 번** 읽는다(어느 쪽으로든 막을 것이 보이면 막는다) — 그래서 파워셸 도구에 bash 문법(`git add ./{a,b}.js`)을 적으면 막힌다. Bash 도구에서도 줄에(따옴표 글 밖에) 낱말 `powershell` · `pwsh` 가 있으면(실행기에 경로가 붙어도 · 따옴표로 싼 실행기 경로도) 그 줄의 따옴표 글 모두와 줄 통째를 파워셸 방식으로 한 번 더 읽는다 — `-Command` · `-c` · 위치 인자로 넘긴 글도, 따옴표 밖으로 넘긴 표준 입력(`… | powershell -Command -` · `-Command - <<'EOF'`)과 따옴표 없는 낱말(`powershell -Command git stash push -- @x`)도 본다(2026-12-26 둘째 · 셋째 리뷰 뒤 — 5.1 은 홀로 선 `''` 를 버려 `powershell -Command "git stash push -- ''"` 가 전부를 치운다 · 그 글 안의 굽은 따옴표도 따옴표고, 그런 줄의 bash 글도 파워셸 방식으로 읽혀 더 막힐 수 있다 · 이름이 글자로 안 보이는 실행기 `$P -c '…'` 와 앞이 `-` 인 `${P:-powershell}` 는 bash 방식으로만 · 큰따옴표 안 `$( )` 안의 큰따옴표 글(`echo "$(powershell -c "…")"`)은 파워셸 방식으로 읽지 않는다 — 넷째 리뷰가 진짜 셸로 잼: `-- @x` 면 전부를 치운다 · 2026-12-27 친구 결정으로 적어만 둔다 · 목록은 훅 머리 주석 「못 보는 것」). 줄 끝 역빗금이 있으면 한 번 더 읽는다 — 파워셸에서는 줄 잇기가 아니고 bash 도 역빗금이 짝수 개면 아니므로, 이어 읽어 막을 것이 안 보이면 잇지 않고 다시 읽는다(2026-12-25 끝 검증 · 그래서 줄 끝이 역빗금인 여러 줄 따옴표 글은 다음 줄의 git 글자로 막힐 수 있다). 낱말 가운데서 이은 줄(`git ad\`↵`d -A` · `git st\`↵`ash` — bash 는 이어 붙여 git add -A · 맨 git stash 로 돌린다)은 못 본다(2026-12-26 둘째 리뷰가 `git st\`↵`ash` 를 진짜 셸로 잼: 전부를 치운다 · 2026-12-27 친구 결정으로 적어만 둔다). 파워셸 도구에서는 `*>`(모든 출력 돌려 쓰기)의 `*` 를 경로로 읽지 않는다. 파워셸은 따옴표 밖의 `(` 에서 낱말을 끊는다: `git add .($null)` 은 `git add .` 을 돌린다(5.1 로 확인 · 막는다). 굽은 따옴표(‘ ’ “ ” …)는 파워셸 방식에서 따옴표로 읽는다 — 5.1 이 그렇게 돈다(`git add “-A”` 를 막는다 · Bash 도구에서는 글자다). 따옴표 밖의 넘긴 글자는 셸처럼 벗겨 읽는다(`git add \-A` · ``git a`dd -A`` · `--auto\stash` — 글자 · 숫자 · `-` 만).
- 못 보는 것: 파일에 적어 돌리는 스크립트 · 별칭 · `powershell -EncodedCommand`(`-enc` · `-ec` …)로 넘긴 글(add · stash 모두 지나간다 — 셋째 리뷰가 진짜 셸로 잼: stash 꼴은 전부를 치운다 · 2026-12-26 적어만 둔다 · 2026-12-27 친구 결정으로 고치지 않는다) · 셸이 펼친 뒤에야 전부가 되는 것(`git add */` · `git add .*` — `$(git diff --name-only)` 같은 치환은 2026-12-27 부터 막는다) · 역빗금으로 넘긴 점 · 별표 · `:` · `/` · `=`(`git add \.` · `git add \:/` · `git -c rebase\.autostash=1 …` — 넘긴 글자는 글자 · 숫자 · `-` 만 벗겨 읽는다 · 파워셸 백틱 꼴 ``git add `.`` 은 2026-12-27 부터 백틱이 든 경로라 막힌다) · 넘긴 빈칸으로 이은 낱말(`eval git\ add\ -A` · ``Invoke-Expression git` add` -A``) · 파워셸의 넘긴 큰따옴표(add 의 ``git add `"-A`"`` 는 2026-12-27 부터 백틱이 든 경로라 막힌다) · bash 의 `$'…'` · `$"…"`(`git $'add' -A` · `git commit -m x $'-a'` — add 경로 자리의 `git add $'-A'` 는 2026-12-27 부터 막힌다) · 따옴표로 싼 rebase 옵션 · 하위 명령(`git rebase "-x" "…"` · `git "rebase" -x …` · `"--exec=…"` · `--e"x"` · rebase 를 감춘 줄의 `--ex` — `git "rebase" --ex …`) · rebase 줄이 아닌 `--ex` · `--exe`(`git push --ex "…" .` · `git ls-remote --exe "…" .` — git 이 `--exec` 로 받아 지역 경로 원격이면 그 글을 돌린다 · 온전한 `--exec` 는 본다) · 파워셸에서 연산자 뒤 · `#>` 뒤의 `#` 주석(`$a =# don't<CR>git add -A` — 훅은 빈칸 · `; | & ( ) { }` · 닫는 따옴표 뒤만 주석 첫머리로 본다) · 드문 실행기에 넘긴 글(`script -c` · `npx -c`) · 파워셸 배열 인자(`& git @('add','-A')`) · 큰따옴표 글 안의 백틱 치환 속 큰따옴표 · 아주 많이 겹친 치환 · 한 줄 덩이 열째의 git(이어 보기는 여덟 번까지 — 한도는 머리 주석) · 드문 경로 · 커밋 글 표기(`git add ':/**'` · 파워셸 쉼표 배열 `git add .,''`(2026-12-27 친구 결정으로 고치지 않는다) · `git commit -m ">" -a` 같은 것 — 목록은 머리 주석) · 닫는 `}` 뒤의 `else` · `catch` 가 진짜 git 인자인 꼴(떼어 쓰면 그 이름의 파일이 저장소에 있을 때만 구멍이다 — 다만 따옴표 없는 커밋 글에 붙여 쓴 `git commit -m fix}else -a` 는 Bash 도구에서 그런 파일 없이도 전부 담긴다) · `supabase functions 2>&1 deploy api` · autostash 를 켜는 다른 길(환경 변수 `GIT_CONFIG_PARAMETERS` · `GIT_CONFIG_COUNT`/`KEY_<n>`/`VALUE_<n>` · `.git/config` 를 손으로 고치기 · `git config --edit` · `include.path` · 별칭에 넣은 `--autostash` · 절 이름 바꾸기 `git config --rename-section foo rebase` · 새 클론의 `git clone -c` · `--config`(공유 체크아웃이 아니라 해가 적다) · 펼침으로 만든 `--autostash` 와 키 — 백틱 치환 · `$'…'` · 중괄호 펼침 · 변수 · xargs · 셸 함수). 이 가운데 셸 읽기 틈 일곱(이름은 훅 머리 주석 「못 보는 것」 · `docs/backlog.md` 「가드 훅 · 경로 조건 규칙」 줄)은 2026-12-26 친구 결정으로 고치지 않고 적어만 둔다. 넷째 리뷰까지 더 찾은 틈 여섯(낱말 가운데 줄 잇기 · 파워셸 쉼표 배열 · `-EncodedCommand` · 이름이 글자로 안 보이는 실행기 둘 · 큰따옴표 안 `$( )` 안의 파워셸 글)도 2026-12-27 친구 결정으로 그대로 둔다. 공유 체크아웃에서는 경로 없는 `git stash`(`git stash` · `-u` · `push -m tmp`)도 autostash 와 같은 해를 끼친다 — 남이 담아 둔 고침까지 치우고, pop 은 `--index` 없이 색인을 살리지 않으며, 충돌하면 남의 고침이 stash 에 남는다. 그래서 훅이 막는다(위 ③). 내 worktree 에서 내 것만 치울 때는 `git stash push -- <내 경로>` — 경로는 글자로 쓴다(변수 · 치환이 든 경로는 막힌다 — 비면 `push --` · `./` · `docs/` 가 되어 남의 것까지 치울 수 있다 · `"$(git rev-parse --show-toplevel)/a.md"` 대신 `cd` 뒤 상대 경로로). 그래도 못 보는 것 — 별칭(`git config alias.st stash` 뒤의 `git st`) · 글로브(`'*.md'` · `':(glob)**'` — 2.52 로 잼: 남의 것까지 치운다) · 펼침(`S=stash; git $S` · xargs · 셸 함수) · 드문 경로 꼴(훅 머리 주석 「못 보는 것」). 막지 않는 것도 조심한다 — 경로를 준 stash 에도 남이 담아 둔 고침이 함께 든다(색인을 통째로 찍는다). pop 은 그것까지 다시 얹다가, 그사이 남이 같은 줄을 고쳐 담았으면 남의 파일에 충돌 표시를 남기고 담아 둔 것도 흐트러뜨린다(내 것도 담긴 채 남는다 · 2026-12-26 · 2.52 로 잼) — 그래서 남의 고침이 있는 공유 체크아웃에서는(담긴 것이든 아니든 — 남의 고침이 작업 트리에만 있어도 `pull --rebase` 는 거절되고, 경로를 준 stash 뒤에도 그대로다 · 2026-12-27 · 2.52 로 잼) stash 로 풀지 않고 멈추고 친구에게(훅은 pop · apply 를 막지 않는다 — 2026-12-27 친구 결정). 내 worktree 에서 되돌릴 때는 번호를 짚은 `git stash pop 'stash@{n}'` — 받은 고침 위에 내 것을 3-way 로 얹는다(부딪치면 내 파일에 충돌 표시 · UU 가 나고 stash 는 남는다 — 풀고 `git restore --staged -- <내 경로>` 로 UU 를 지운 뒤 `git stash drop 'stash@{n}'`). `git restore --source='stash@{n}' --worktree -- <내 경로>` 로 되돌리지 말 것 — 그사이 받은 커밋이 그 파일을 고쳤으면 그 고침을 말없이 되돌린다(stash 때의 옛 바탕으로 덮는다 · 2026-12-27 · 2.52 로 잼). stash 목록은 worktree 끼리 함께 쓰니(2.52 로 잼 · 그사이 남이 넣으면 번호가 밀린다) 넣을 때 이름을 달고(`git stash push -m <이름> -- <내 경로>`) 번호 없는 `pop` · `drop` 대신 바로 앞에 `git stash list` 로 내 번호를 다시 보고 `stash@{n}` 으로(파워셸에서는 `'stash@{n}'` 처럼 따옴표로 — 5.1 은 따옴표 없는 `stash@{n}` 을 깨뜨려 git 이 돌지 않고, `$LASTEXITCODE` 는 앞 명령의 값 그대로다 — 앞이 0 이면 된 것처럼 보인다), `clear` 는 쓰지 않는다. `git stash branch` 는 공유 폴더의 가지를 바꾼다(적용이 실패해도 — 2026-12-26 진짜 셸로 잼) — 공유 체크아웃에서는 쓰지 않는다. 훅은 실수를 막는 것이지 통제가 아니다.
- 걸리는 시간은 명령 길이에 비례한다 — 20만 자면 시험 [속도] 의 가장 느린 줄이 0.5초쯤이고, 시험에 없는 가장 느린 꼴(파워셸 도구 · 따옴표 글 사본 여섯 + `git $a add b;` 되풀이)은 1.2초쯤이다. 100만 자면 그 다섯 배(가장 느린 꼴 6초쯤)다(2026-12-25 이 PC 가 조용할 때 잼 · 파이썬 3.11 은 1할 안쪽으로 느리다 · 다른 일과 함께 돌면 몇 배 느려진다 — 잰 값은 훅 머리 주석 끝). 시험 [속도] 의 한도는 줄 하나에 3초다(1초일 때는 다른 일과 함께 돌면 헛경보가 났다). [속도] 가 잡으려는 것은 되짚기 · 되풀이 훑기가 터진 훅이다 — 묶어 둔 상한을 없앤 사본은 「20만 자」 줄에서 30초를 넘기거나 끝나지 않는다(겹친 치환의 상한만은 [속도] 가 아니라 [한계] 줄이 잡는다).
- 등록은 이 저장소의 `.claude/settings.json` 한 곳이고 **훅만** 든다. 경로는 `$CLAUDE_PROJECT_DIR` 기준, 도구는 `Bash|PowerShell` 만, `python` 을 먼저 부르고 없거나 넘어지면 `python3`(2026-12-26 친구 결정 — 전에는 `python3` 만 있는 맥 · 리눅스에서 훅이 말없이 꺼졌다 · 윈도의 `python3` 은 흔히 WindowsApps 껍데기라 먼저 부르면 명령마다 한 번 헛돌아 0.4~0.6초 늦다), 끝에 `|| exit 0`(훅이 고장 나도 일을 막지 않는다 — 스크립트 방침과 같다), 제한 시간 `"timeout": 30`(초 · 칸이 없으면 2.1.206 은 600초 — 보통 1초 안팎이고 바쁠 때 몇 초). ⚠️ **30초를 넘기면 막지 못한다** — Claude Code 가 훅을 끊고 명령은 검사 없이 그대로 돈다(2.1.358 은 「A hook didn't answer in time, so it didn't check this action.」 한 줄 · 2.1.206 은 말없이 — 2026-12-26 실제 세션). `python` · `python3` 이 둘 다 없거나 Git Bash 가 없는 윈도(PowerShell 로 돌아 이 줄을 읽지 못한다)에서는 여전히 말없이 꺼진다. Claude Code 는 이 줄을 사용자의 `$SHELL` 이 아니라 **윈도는 Git Bash · 맥 · 리눅스는 `/bin/sh`(우분투는 dash)** 로 돌린다 — POSIX sh 문법만 쓰고, 변수로 하나만 고르는 꼴(`PY=python; … "$PY"`)은 쓰지 말 것(`python` 이 있는데 넘어지면 `python3` 로 넘어가지 않는다). 줄 · 제한 시간을 바꾸면 머리 주석의 「등록」도 함께(시험 [등록] 이 맞대 본다). 전에는 메인 폴더에만 있던 커밋 안 된 파일이라, 작업 폴더(worktree)에서 시작한 세션에는 가드가 없었다.
- ⚠️ **이 파일에 절대 경로(`c:\Projects\…`)를 넣지 말 것.** python 이 스크립트를 못 찾으면 종료코드 **2** 로 끝나고, 훅에서 2 는 「막기」다 — 다른 PC·폴더에서 모든 도구 호출이 막힌다(2026-12-22 직접 재 봄). `|| exit 0` 도 지우지 말 것.
- ⚠️ **개인 허용 규칙(`permissions.allow` — 예 `Bash(supabase db query:*)` 는 운영 DB 질의까지 묻지 않고 통과)은 이 파일에 넣지 말고** `.claude/settings.local.json`(커밋 안 됨)에 둔다. 이 저장소는 공개고, 올리면 협업자·모든 세션이 같이 받는다.
- 이 PC 의 메인 폴더에 있던 커밋 안 된 옛 `.claude/settings.json`(절대 경로 훅 + 개인 허용 4줄)은 **2026-12-25 에 옆으로 치웠다**(사본 `c:/Projects/memory/v2-claude-settings.old-2026-11-30.json` · 허용 줄은 `settings.local.json` 에). 다른 PC · 다른 폴더에서 pull 이 「untracked working tree files would be overwritten」 으로 멈추면 같은 까닭이다 — 그 파일을 먼저 옆으로 치운다.
- 시험: `python tests/guard-bash.test.py`(1,845개 — 스킬 · 이 노트의 명령 덩이도 세므로 그 글이 바뀌면 수가 바뀐다 · 윈도 8~11초 · Actions 10초쯤 — 훅을 고치면 꼭 돌린다 · 속도도 못 박는다 · main 에 올라가거나 main 으로 PR 을 내면 Actions 「도구 시험」이 돌린다(배포는 막지 않는다 — 위 「깨진 판은 배포되지 않는다」 끝) · `preflight` · pre-push 는 부르지 않으니 올리기 전에는 손으로). 실제 세션으로는 — 훅은 **세션을 시작할 때** 읽는다: 새 작업 폴더 세션에서 금지된 명령을 해 없는 꼴(`git add -A --dry-run`)로 시켜 「git add 는 고친 파일 경로를 하나씩…」 으로 막히는지 본다(2.1.358 은 앞에 「PreToolUse:Bash hook error:」 가 붙는다 — 고장이 아니라 막은 것이다 · 훅이 꺼져 있어도 `--dry-run` 이라 아무것도 담기지 않는다). 안 막히면 훅이 건너뛴 것이다 — `python` · `python3` 이 둘 다 없거나 · 훅 파일이 없거나 · `$CLAUDE_PROJECT_DIR` 이 안 풀렸거나(이 셋은 화면에 아무 말이 없고, `claude -p … --debug-file <파일>` 기록의 「Hook PreToolUse:Bash (PreToolUse) success:」 뒤 stderr 에 까닭이 보인다 — 예 `python3: command not found` · `can't open file`) · 30초를 넘겼거나(위 「등록」).

## 경로 조건 규칙 — `.claude/rules/` (2026-12-25)

파일 · 폴더 하나에 묶이는 주의를 CLAUDE.md 에서 덜어 여기에 둔다 — 머리말 `paths` 에 맞는 파일을 Claude 가 **읽을 때만** 문맥에 붙는다(지금 다섯: `style.md` · `html-fonts.md` · `supabase.md` · `relay.md` · `offering-consent.md`). 하위 폴더의 `CLAUDE.md`(`bible-note/CLAUDE.md`)도 같은 구실을 한다 — 그 폴더의 파일을 읽을 때 붙는다(같은 상한으로 센다 · 이름의 대소문자가 달라도 · `CLAUDE.local.md` 도).
- **쓰는 꼴 · 패턴 읽는 법 · 상한(파일 하나 1,000자 — 친구 2026-12-25)의 원본은 `tools/rules_check.py` 머리 주석**이다. `preflight` [규칙] 이 그 검사를 돌린다(시험 `python tests/rules-check.test.py` · 윈도 542개 · 1분쯤 — 리눅스는 정션 시험 하나와 대소문자 장면 넷이 빠져 537개(1초 안), 맥은 정션 시험만 빠져 541개(코드로 센 수)). 머리말이 깨지면 그 규칙은 **오류 없이 세션마다 조건 없이** 읽히고, `paths` 에 맞는 파일이 없으면(이름을 바꿨으면) **조용히 죽는다** — 둘 다 여기서 막는다. 파일 이름을 바꾸면 같은 커밋에서 `paths` 도 고친다. 시험과 대조 도구(`tests/rules-check.oracle.py` — 진짜 `ignore` 꾸러미 두 판과 맞대 본다 · node · npm 이 있어야 돈다)는 `preflight` 에 걸려 있지 않다 — 검사를 고치면 손으로 돌린다(시험은 main 에 올라가거나 main 으로 PR 을 내면 Actions 「도구 시험」도 돌린다 — 배포는 막지 않는다 · 대조 도구는 손으로만). 검사 자체가 넘어지면 배포는 막지 않지만 `preflight` 끝 줄이 「모두 통과」 대신 「[규칙] 검사는 돌지 못했다」고 말한다(Actions 에는 경고 표시).
- **쓸 때 밟는 자리:** ① 패턴은 따옴표로 싼다 — `  - *.html` 은 눈에는 멀쩡한데 YAML 이 깨져 조건 없는 규칙이 된다. ② `"폴더/**"` 는 뿌리의 그 폴더만이 아니라 **어느 폴더 아래의 같은 이름에도** 맞는다(Claude Code 가 끝의 `/**` 를 떼고 읽는다 — 뿌리 것만 뜻하면 `"/폴더"`). ③ 끝이 `**/` 인 패턴 · `***` · 잇단 `**/**/` · 빈 `{}` · 끝에 빈칸이 남는 패턴(`"docs /**"`)은 Claude Code 판마다 다르게 읽힐 수 있어 검사가 받지 않는다(묶인 `ignore` 꾸러미가 판마다 다르다). ④ BOM 없는 UTF-8 로 저장한다 — PowerShell 5.1 의 `>` · `Out-File` 이 붙이는 BOM 이 있으면 조건 없이 읽힌다. 뿌리 `CLAUDE.md` 가 UTF-8 로 안 읽히면(PowerShell 5.1 의 `Set-Content` 처럼 ANSI 로 다시 저장한 날) `preflight` [길이] 가 넘어지지 않고 실패로 적는다([규칙] 이 건너뜀이어도 배포를 멈춘다). ⑤ 판정은 **커밋 기준**이다 — 규칙 파일과 그 패턴에 맞는 파일을 같은 커밋에 넣는다(아직 커밋에 없는 새 규칙 파일의 틀림은 알림으로만 나온다 · 커밋된 규칙 파일을 틀리게 고친 것은 커밋 전에도 실패다 — 디스크에서 파일 이름의 대소문자만 바꿔도 같은 파일로 본다). 규칙 폴더 이름은 소문자 `.claude/rules/` 로 둔다 — 대소문자가 다르면(`.claude/Rules/`) 실패다(윈도 · 맥의 Claude Code 는 규칙으로 읽는데 이 검사(소문자 폴더만 훑는다)와 리눅스의 Actions 는 그 안을 못 본다). 윈도에서는 폴더째 `git mv` 가 한 번에 안 되니 검사 글대로 임시 이름을 거쳐 두 번 바꾸고(`git mv .claude/Rules .claude/rules-tmp` → `git mv .claude/rules-tmp .claude/rules`) 커밋한다 — 커밋하기 전에는 「커밋된 판(HEAD)」 실패로 남는다. ⑥ **본문에 `@경로` 를 적지 않는다** — Claude Code 가 그 파일을 통째로 가져온다. 조건 규칙이어도 가져온 글은 **세션을 열 때부터** 읽히고 1,000자 상한에도 세이지 않는다(2026-12-25 실제 세션으로 잼 · 검사가 막는다). 노트는 `docs/notes/x.md` 처럼 **@ 없이** 경로만 적는다 — 하위 폴더 `CLAUDE.md` 와 뿌리 `CLAUDE.md` · `CLAUDE.local.md` 에서도 같다(뿌리 `CLAUDE.local.md` 는 `.gitignore` 하지 않았을 때만 본다 — 길이는 세지 않고 UTF-8 과 `@경로` 만). 검사는 **@ 앞을 가리지 않는다** — 백틱 · 괄호 · 굵은 글(`**@…**`) · 링크 안이나 글자에 붙은 @ 도 막고, 경로 바로 뒤에 마크다운 표시나 닫는 괄호가 붙은 꼴(`@…md**필독**`)은 그 글자(`* _ [ ] < > ( ) ! ~ | " '` · 백틱 · 」 』 〉 》)에서 끊은 앞토막을 긴 것부터 대 보고 막는다(앞에서 32번째 끊는 자리까지 — 이름 안에 그 글자가 그보다 많고 뒤에 표시가 붙으면 놓친다). 굵게 · 링크 · 백틱 구간 바로 뒤의 @ 를 Claude Code 가 가져오는 것은 2.1.206 코드로 본 것이고 실제 세션으로는 재지 않았다 — 막는 쪽이 안전하다. 막는 것은 @ 뒤가 진짜 파일일 때만이다(메일 주소 · 없는 이름 · 폴더는 통과). **`.gitignore` 된 파일**(디스크에만 있다 — `@.env` 꼴 · `.git` 안의 파일도 같다)을 가리켜도 실패다 — Claude Code 는 `.gitignore` 를 보지 않고 가져온다(코드로 본 것 · 그 파일이 없는 PC 와 Actions 는 통과). git 목록이 없어 폴더를 훑을 때도 훑기가 빼는 `.git` · `node_modules` 안은 디스크에서 찾아 막는다.
- **붙는 때:** Read · Write · Edit 도구와 `cat` · `head` 로 그 파일 하나를 볼 때. **안 붙는 때:** `sed -i` 같은 셸 고침 · **다른 worktree 의 파일**(세션을 연 폴더 밖 — 2026-12-25 메인 폴더 세션에서 재 봄: 메인 폴더의 `style.css` 를 읽으면 붙고, worktree 의 `style.css` · `bible-note/render.py` 를 읽으면 안 붙는다) · 요약(compaction) 뒤(그 파일을 다시 건드려야 돌아온다). 지금 규칙 다섯과 `bible-note/CLAUDE.md` 는 이 PC 의 두 판(터미널 `claude` 2.1.206 · VSCode 확장 2.1.358) 세션 기록으로 붙는 것을 확인했다(2026-12-25).
- **무엇을 두나:** 그 파일을 열어야만 어길 수 있는 주의만. 파일을 열지 않고도 어길 수 있는 것(「느리다는 제보가 오면 글꼴부터」 · 「순위는 집계표를 읽는다」처럼 질의를 새로 짜는 일)은 CLAUDE.md 나 스킬에 둔다 — 규칙에 두면 필요한 순간에 안 붙는다.
- `html-fonts.md` 의 `paths` 는 화면 폴더 목록(`tools/site.py` `SITE_DIRS` 가운데 HTML 이 든 폴더)과 **손으로 맞춘다** — 새 화면 폴더를 만들면 둘 다에 더한다.
- 붙었는지 확인하는 법: **모델에게 묻지 않는다**(`git status` 에 보이는 파일 이름으로 지어낸다). 새 머리 없는 세션(`claude -p … --output-format stream-json`)에 그 파일을 읽힌 뒤, 그 세션 기록(`~/.claude/projects/<폴더>/<세션 id>.jsonl`)에서 `nested_memory` 줄을 찾는다(2026-12-25 `style.md` 로 확인 — 시작 때와 다른 파일(`sw.js`)에는 안 붙고 `style.css` 를 읽으면 붙는다). ⚠️ 시험 폴더를 **세션 스크래치 폴더에 두지 않는다** — 새 판(2.1.358)은 그 안의 CLAUDE.md · 규칙을 일부러 읽지 않아 「안 붙는다」로 잘못 읽게 된다(`--debug-file` 기록에 까닭이 찍힌다).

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
