---
name: release
description: 성경암송 앱(gocheok.onlybible.kr) 화면을 고친 뒤 운영에 내보내고 배포를 확인한다 — bump → preflight → 경로 지정 커밋 → 푸시 → Actions 대기 → 「이번 판에만 있는 표식」 확인. 협업자 PR 머지(gh pr merge)도 이 차례 안에서 한다. 친구가 /release 를 쳐서 시작한다(Claude 는 스스로 부르지 못한다 — 「배포해 줘」라는 말만으로는 하지 않는다). Edge Function(api) 배포는 /fn-deploy.
disable-model-invocation: true
---

# 화면 배포 (release)

> 이 저장소는 **푸시 = 배포**다. 아래 차례는 2026-08~10 에 한 번씩 사고를 내고 생긴 것이다 — 건너뛰지 말 것.
> 문서·도구만 바꾼 커밋(사이트로 안 나가는 것 — `python tools/site.py` 로 확인)은 ①을 건너뛰고 ②부터.

## 0. 먼저 볼 것
- `git fetch origin` → `git status -sb` — 내 main 이 origin/main 보다 **뒤처졌으면** 먼저 맞춘다(남의 커밋 위에 올린다). worktree 가지에서 일했으면 `git merge origin/main` 으로 맞춘다. 맞춘 뒤에는 **그 폴더의** 이 파일(`.claude/skills/release/SKILL.md`)을 다시 읽는다 — `/release` 로 붙은 글은 세션을 연 폴더의 사본이라, 그 폴더가 뒤처져 있으면 낡은 글이다.
- `git status -s` — **남의 변경**(내가 안 고친 파일)이 보이면 그 파일은 담지 않는다. 공유 체크아웃이다.
- 같은 파일을 남도 고치는 중이면(`app.js`·`style.css`·`index.html`) `git apply --cached` 로 **내 헝크만** 담는다.
- **어느 폴더인가부터 적는다.** worktree 가지에서 일했으면 아래 모든 명령을 그 폴더에서(`cd C:/Projects/v2-wt/<이름> && …` 를 명령마다 — 도구는 매번 세션 기본 폴더로 돌아온다). 기본 폴더에서 `bump.py` 를 돌리면 공유 체크아웃의 판이 오른다. 이 세션이 한 일이 아니고 친구가 폴더를 말하지 않았으면 `git worktree list` 로 짐작하지 말고 묻는다.
- 공유 체크아웃이 맞춰지지 않으면(남의 대기 파일 때문에 합치기가 안 됨) 억지로 맞추지 않는다 — `git worktree add C:/Projects/v2-wt/<이름> -b <가지> origin/main` 뒤 내 커밋만 `git cherry-pick` 해 거기서 올린다. 옮긴 커밋의 원래 것은 로컬 main 에 남는다 — 그 폴더가 나중에 origin/main 을 받기 전에 `git log --oneline --cherry-mark --right-only origin/main...main` 으로 본다. `=` 줄은 `git pull --rebase` 때 같은 고침으로 저절로 빠진다(「skipped previously applied commit」). `+` 줄은 cherry-pick 충돌을 손으로 풀었거나 남이 그 곁(앞뒤 세 줄 안)을 먼저 고쳐 같은 고침으로 안 보이는 것 — 다시 얹히다 충돌로 멈출 수 있다(공유 폴더가 rebase 중인 채 남는다 → `git rebase --abort` 로 되돌리고 친구에게). merge 로 받으면 가지에서 그 줄을 더 고쳤을 때 부딪히고(origin 쪽이 맞다), 아니면 merge 커밋이 생겨 원래 커밋과 함께 그 폴더의 다음 푸시에 나간다. 추적하는 파일에 커밋 안 된 고침(남의 대기 파일 — `git status -s` 의 M · A 줄)이 있으면 `pull --rebase` 는 거절되고(「cannot pull with rebase: You have unstaged changes.」 · 「… Your index contains uncommitted changes.」), 색인에 담긴 것이 있으면 merge 도 거절된다 — `--autostash` 나 경로 없는 `git stash` 로 밀지 말고(남의 고침을 치웠다가 되돌리는 일이다) — 가드 훅이 둘 다 막는다 — 친구에게 묻는다.
- ①을 했으면: ④에서 합치기 전에 `git log --oneline HEAD..origin/main -- index.html` 에 줄이 있으면(남이 그사이 bump 했다) 합친 뒤 — 충돌이 없어도 — `python tools/bump.py` 를 다시 돌리고 ②부터 다시 한다. 같은 날 같은 글자면 두 bump 가 조용히 합쳐져 내 화면이 이미 나간 태그로 실린다.
- **협업자 PR 을 넣을 때** — `gh pr merge` 도 main 에 넣는 일(= 배포)이라 이 차례 안에서만 한다(2026-12-26 친구 결정) — 친구가 번호로 짚은 PR 만. 저장소는 squash 머지만 받는다(`docs/notes/dev-deploy.md` 「협업」).
  1. 승인 · base · 머리를 **Bash 도구로 한 덩이로** 본다 — 이 저장소 폴더에서 `<번호>` 만 바꿔 돌리고 찍힌 한 줄로 판단한다(해시를 눈으로 견주지 말 것).
     ```bash
     N=<번호>; R=sewoongkim1/bible-memorize-church-app-v2
     H=$(gh pr view $N --repo $R --json headRefOid -q .headRefOid)
     B=$(gh pr view $N --repo $R --json baseRefName -q .baseRefName)
     D=$(gh pr view $N --repo $R --json reviewDecision -q .reviewDecision)
     A=$(gh api "repos/$R/pulls/$N/reviews" --paginate --jq '.[] | select(.state=="APPROVED" and .user.id==82726920) | "\(.commit_id) \(.submitted_at)"')
     T=$(printf '%s\n' "$A" | awk -v h="$H" '$1""==h {print $2}' | sort | tail -1)
     L=$(gh api graphql -F n=$N -f query='query($n:Int!){repository(owner:"sewoongkim1",name:"bible-memorize-church-app-v2"){pullRequest(number:$n){timelineItems(itemTypes:[BASE_REF_CHANGED_EVENT,AUTOMATIC_BASE_CHANGE_SUCCEEDED_EVENT],last:100){nodes{... on BaseRefChangedEvent{createdAt} ... on AutomaticBaseChangeSucceededEvent{createdAt}}}}}}' --jq '[.data.repository.pullRequest.timelineItems.nodes[].createdAt] | max // ""') || L=실패
     if [ ${#H} = 40 ] && [ "$B" = main ] && [ "$D" = APPROVED ] && [[ $T == 2???-??-??T??:??:??Z ]] && [ "$L" != 실패 ] && { [ -z "$L" ] || { [[ $L == 2???-??-??T??:??:??Z ]] && [[ "$L" < "$T" ]]; }; }; then echo "통과 H=$H 친구승인=$T"; else echo "멈춤 H=$H base=$B 결정=$D 친구승인(지금 머리)=[$T] 마지막base바뀜=[$L]"; fi
     ```
     「통과」 = 친구 계정(sewoongkim1 · 계정 번호 82726920)의 승인이 지금 머리(40자)에 있고 · 그 승인 뒤로 base 가 바뀌지 않았고 · base 가 `main` 이고 · `reviewDecision` 이 `APPROVED` 다. 「멈춤」이면 멈추고, 찍힌 줄에서 어긋난 칸을 짚어 친구에게 — `친구승인(지금 머리)` 이 비었으면 「지금 머리 <7자>에 친구 승인이 없습니다 — GitHub 에서 지금 머리에 승인하시거나 손수 머지해 주세요」 · `마지막base바뀜` 이 승인보다 늦으면 「승인 뒤에 base 가 바뀌었습니다 — 다시 승인해 주세요」 · `base` · `결정` 이 다르면 그 값 그대로 · `실패` 면 조회가 실패한 것이니 한 번 다시 돌리고, 또 그러면 친구에게. 까닭(2026-12-26~27 `gh api` 로 봄): main 보호는 승인 1개를 요구한다 · 옛 승인 지우기(`dismiss_stale_reviews`)는 2026-12-27 친구가 켰지만(그 전에는 승인 뒤에 커밋이 더 와도 `reviewDecision` 이 그대로 `APPROVED` 였다) 저장소 설정은 바뀔 수 있어 이 덩이가 지금 머리를 직접 본다 · 공개 저장소라 셈에 안 드는 사람 · 앱의 승인도 목록에 `APPROVED` 로 뜬다 · base 를 바꿔도 승인과 머리는 그대로인데 squash 에는 옛 base 에만 있던 커밋까지 실린다 · 이 PC 의 gh 는 관리자 계정이라(`enforce_admins=false`) 서버가 끝까지 막아 주지 않는다 — 지금 머리를 묶는 것은 이 덩이뿐이다. 「고치지」 말 것: 파워셸 5.1 에서는 이 덩이가 읽히지도 않는다(오류 17개 · 줄을 떼어 돌려도 jq 안의 큰따옴표가 지워져 `accepts 1 arg(s), received 2` 로 끝난다 — 그래서 Bash) · awk 의 `$1""==h` 에서 `""` 를 빼면 숫자처럼 보이는 해시(`…e3…` 꼴은 inf · `0e…` 꼴은 0)끼리 숫자로 견줘 다른 커밋의 승인으로도 통과한다(그런 해시의 커밋은 몇 초면 만들어진다 · 2026-12-27 잼) · `.user.id` 를 login 으로 바꾸지 말 것(login 은 바꿀 수 있고, 버린 이름은 남이 가질 수 있다) · 시각 꼴 검사(`2???-…Z`)를 `-n` 으로 바꾸면 `null` 이 견주기를 지나간다 · `select` 를 빼면 머리에 남긴 의견 · 변경 요청까지 승인으로 센다 · jq 는 쪽마다 따로 도니 `last` · `length` 로 모아 세지 말 것 · GraphQL 의 `totalCount` 는 itemTypes 를 거르지 않는다(PR 1 에서 4 — 그래서 `nodes`) · `|| L=실패` 를 빼면 조회가 실패해도 통과한다. 승인할 사람이 늘면 그 계정 번호(`gh api users/<login> --jq .id`)를 괄호로 묶어 더한다 — `select(.state=="APPROVED" and (.user.id==82726920 or .user.id==<번호>))`(괄호가 없으면 `and` 가 먼저 묶여 새 사람의 의견 · 변경 요청까지 승인으로 센다). Claude 는 `gh pr review --approve` 로 승인하지 않는다 — 이 PC 의 gh 로 한 승인은 친구 계정의 승인이라 이 덩이를 스스로 통과시키는 셈이다.
     이어서 `gh pr checks <번호>` — 도구 시험(`tool-tests.yml` 의 작업 `test` · main 으로 가는 PR 에도 돈다)이 pass 인지(도는 중이면 `--watch`). 빨갛거나 없으면 멈추고 친구에게(main 보호는 시험 통과를 요구하지 않아 여기서 본다).
  2. `gh pr diff <번호> --name-only` — 나가는 파일. `gh pr diff <번호>` 에 `APP_BUILD` · `?v=` 가 바뀐 줄이 있으면 bump 가 들었을 수 있다(bump 는 PR 에 넣지 않는다 — ③) → 멈추고 친구에게.
  3. `gh pr merge <번호> --squash --match-head-commit <1 에서 찍힌 40자 H>` — 1 뒤에 커밋이 더 왔으면 거절된다. `--auto`(차례 밖에서 저절로 머지된다) · `--admin`(못 채운 요건을 건너뛴다)은 쓰지 않는다 — gh 의 거절 글이 둘을 권해도(`--auto` 는 저장소에서 꺼져 있다). 거절되면 멈추고 친구에게.
  4. ④ 덩이를 `SHA=` 줄부터 돌린다 — `SHA=` 만 `SHA=$(gh pr view <번호> --json mergeCommit -q .mergeCommit.oid)` 로 바꾼다(squash 로 main 에 생긴 커밋에도 배포 · 도구 시험이 돈다 — 두 워크플로가 main 푸시에 돈다).
  5. 화면 파일이 들었으면 이 폴더를 위 첫 걸음으로 origin/main 에 맞춘 뒤 ①(bump)부터 한 번 — 머지만으로는 캐시 태그가 안 올라 옛 파일이 남는다(③ 「협업자 PR 은 머지한 뒤 한 번」). 아니면 ⑥.

## ① 판 올리기 — 화면 파일을 고쳤을 때만
```bash
python tools/bump.py
```
`?v=` 캐시 태그 · 스플래시 판 번호 · `APP_BUILD` 가 함께 오른다. **손으로 고치지 말 것.**
bump 가 바꾼 파일(`index.html`·`app.js`·`admin*.html` 등)의 diff 가 **태그·판 번호 줄뿐인지** 본다:
```bash
git diff -U0 -- index.html app.js admin.html | grep '^[-+]' | grep -v '^+++\|^---'
```

## ② 점검
```bash
python tools/preflight.py      # 「모두 통과 — 배포해도 된다」가 나와야 한다
```
걸리면 고친 뒤 다시. ⚠️ 깨진 채 푸시하면 **다른 세션의 배포까지 막힌다**(2026-10-04~05 다섯 번).

## ③ 커밋 — 경로를 못 박는다
```bash
git add -- <내가 고친 파일들>          # git add -A · git add . 금지
git diff --cached --stat               # 남의 파일이 없는지
git commit -m "..."                    # 메시지 끝에 Co-Authored-By 줄
git show --stat HEAD                   # 들어간 것 다시 확인
```
기능 커밋과 bump 커밋은 나눠도 되고 합쳐도 된다. bump 는 **PR 에 넣지 않는다**(협업자 PR 은 머지한 뒤 한 번).

## ④ 푸시와 배포 대기
```bash
git fetch -q origin && git log --oneline HEAD..origin/main   # 그사이 남이 올렸으면 먼저 합친다
git log --oneline origin/main..HEAD      # 나가는 커밋 — 내 것뿐인가. 남의 커밋이 섞였으면 멈추고 친구에게
git diff --stat origin/main...HEAD       # 나가는 파일 — 화면 파일(index.html · app.js · style.css · js/ …)이 있으면 ①(bump)을 했는지 본다
git push origin main
SHA=$(git rev-parse HEAD)    # 방금 올린 커밋 — main 에는 도구 시험 · 모니터 · 보안 점검 실행도 있고, 예약 실행도 그때의 main 머리 해시를 단다
for i in 1 2 3 4 5 6 7 8 9 10; do ID=$(gh run list --workflow deploy.yml --commit "$SHA" --limit 1 --json databaseId -q '.[0].databaseId'); [ -n "$ID" ] && break; python -c "import time;time.sleep(3)"; done
if [ -n "$ID" ]; then echo "run=$ID"; gh run watch "$ID" --exit-status --interval 15; DEPLOY=$?; else echo "배포 실행을 못 찾음 — 멈추고 Actions 화면을 본다"; DEPLOY=1; fi
T=$(gh run list --workflow tool-tests.yml --commit "$SHA" --limit 1 --json databaseId -q '.[0].databaseId' 2>/dev/null)
if [ -n "$T" ]; then gh run watch "$T" --exit-status --interval 15 || echo "도구 시험 빨강 — 배포와 따로 · ⑥에서 친구에게"; else echo "도구 시험 실행 없음 — Actions 화면을 본다"; fi
[ "$DEPLOY" = 0 ]             # 덩이의 끝 코드 = 배포 결과(도구 시험이 가리지 않게)
```
푸시가 실패했으면(pre-push 의 preflight 가 막았거나 남이 먼저 올렸거나) `SHA=` 부터는 돌리지 않는다 — 한 번에 돌렸어도 배포 실행을 못 찾아 1 로 끝난다. 배포 실행이 아직 안 보이면 고리가 3초씩 열 번(44초쯤) 다시 찾는다. `T=` 두 줄은 도구 시험(가드 훅 · 규칙 검사 — 배포를 막지 않는다)이다 — 「도구 시험 빨강」이 찍혀도 배포가 초록이면 배포는 된 것이니 배포를 다시 돌리지 말고 ⑥에서 친구에게 알린다. 덩이의 끝 코드는 배포 결과다. 두 대기를 합하면 2분을 넘을 수 있으니 Bash 도구의 제한 시간을 넉넉히(10분) 준다.
worktree 가지에서 올릴 때는 `git push origin main` 대신 `git push origin HEAD:main` — `main` 이라고 쓰면 내 HEAD 가 아니라 여러 worktree 가 함께 쓰는 로컬 main 이 올라간다.

## ⑤ 배포 확인 — 「이번 판에만 있는 표식」
```bash
V=$(grep -o 'app.js?v=[0-9a-z]*' index.html | head -1 | cut -d= -f2)
curl -s "https://gocheok.onlybible.kr/app.js?v=$V" | grep -o 'APP_BUILD = "[0-9a-z]*"'   # = $V 이어야 한다
```
그리고 **이번에 새로 넣은 것**(새 함수 이름·새 문구)이 라이브에 있는지, 지운 것이 **사라졌는지** `curl … | grep` 으로 본다.
⚠️ 이전 판에도 있던 이름으로 확인하면 CDN 이 옛 파일을 줘도 통과한다(2026-08-25 두 번 오인).
배포 뒤 성도님께 틀린 글이 보이거나 닫혀야 할 것이 보이면 스스로 되돌리거나 닫지 않는다 — 무엇이 어디에 보이는지와 되돌릴 커밋(또는 닫는 SQL 한 줄)을 적어 친구에게 바로 알린다(2026-12-26 친구 결정).

## ⑥ 친구에게 보고
- 올린 커밋 범위(`옛..새`) · 판(`v3.xxx` · 태그) · ⑤의 결과.
- 실기기에서 볼 것이 있으면 목록으로(예: 시험 참여자 폰 · 아이폰 앱 · 알림 눌러 들어오기).
- 문이 닫힌 기능이면 「성도님께는 아직 안 보인다」를 함께.
- 남은 `/이름` 이 있으면 함께 — 서버 코드(`supabase/functions/`)가 나갔으면 「운영 함수는 아직 옛 판 · `/fn-deploy` 가 남았다」, SQL 파일이 나갔으면 운영에 넣었는지(`/sql-migrate`).

## 하지 않는 것
- Edge Function 은 `python tools/deploy-fn.py api --dev|--prod`(배포 가드) — `supabase functions deploy` 직접 금지.
- SQL 은 `/sql-migrate` — 이 스킬 밖.
- 자동 권한 검사가 커밋·푸시를 막으면 우회하지 말고 친구에게 알린다.
