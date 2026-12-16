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
**위 1~4 차례는 스킬 `release` 로** — bump → preflight → 경로 지정 커밋 → 푸시 → Actions 대기 → 이번 판 표식 확인(`.claude/skills/release/SKILL.md`).

### 백엔드(Edge Function)를 고쳤을 때 — **개발 먼저**
```bash
python tools/deploy-fn.py api --dev [--allow-ahead]   # 1) 개발
# localhost에서 확인한 뒤
python tools/deploy-fn.py api --prod                  # 2) 운영 — origin/main 과 같은 판만 올라간다
```
⚠️ **`supabase functions deploy` 를 직접 부르지 말고 배포 가드로(2026-10-12).** 작업 트리를 통째로 올리므로 남의 커밋 안 된 코드가 실려 나가거나, 낡은 체크아웃이면 남의 액션이 조용히 빠진다 — 가드가 둘 다 막고 빠지는 액션 이름을 찍는다. 읽을 것 `docs/notes/backend-api.md` 「배포 가드」

### SQL(마이그레이션)을 만들었을 때 — **개발 먼저** ⚠️
지금까지는 운영 SQL Editor에 바로 붙여 넣었다. **이제 개발에서 먼저 돌린다.**
운영 DB의 마이그레이션은 되돌릴 수 없고, 성도님 기록 위에서 실패하면 손쓸 방법이 없다.
개발에서 한 번 돌려 보는 데 드는 시간이 그 위험보다 훨씬 싸다.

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
→ **배포 순서는 기능마다 다르다.** 새 표에 새 액션만 얹으면 **표가 먼저**(빈 표는 아무도 안 읽는다). 이미 성도님이 쓰는 표에 칸이나 행을 더하면 **코드가 먼저**(옛 코드가 그 행을 주워 간다). 「SQL 먼저」를 규칙으로 외우면 두 번째 경우에 화면이 **오류가 아니라 숫자가 달라지는 식으로 조용히** 틀어진다.

## 저장소 협업 (2026-08-27)
`uichan8`(김의찬)을 **쓰기 협업자**로 초대했다. 함께 main은 **PR로만** 고치도록 보호를 걸었다 — 직접 푸시하면 gocheok.onlybible.kr에 곳바로 배포되는 저장소라 눈을 한 번은 거쳐야 한다. **관리자(sewoongkim1)는 그대로 푸시한다**(`enforce_admins: false`) — `python tools/bump.py` → 푸시 → 배포 흐름은 달라지지 않는다. main 강제 푸시·삭제는 둘 다 막았다.
⚠️ **main 보호는 시크릿을 지키지 못한다.** 저장소 시크릿(`ADMIN_SECRET`·`TELEGRAM_*`)은 **어느 가지의 워크플로에서든** 읽힌다 — 협업자가 새 가지에 워크플로 하나를 올리면 그만이다. 그리고 `ADMIN_SECRET`은 세 앱이 함께 쓰는 관리자 비번이다. 막으려면 시크릿을 **Environment로 옮기고 배포 브랜치를 main으로 제한**해야 한다(승인 절차 없이도 다른 가지에서는 안 읽힌다).
