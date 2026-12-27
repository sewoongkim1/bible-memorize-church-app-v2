#!/usr/bin/env python3
r"""Claude Code PreToolUse 훅 — 사람이 잊어도 막히는 세 가지(2026-10-12 · 놓친 표기 더함 2026-12-25 · 검토 · 검증 · 두 번째 검증 · 실제 세션 · 끝 검증 뒤 고침 2026-12-25 · autostash 2026-12-26 · 그 검토 뒤 고침 2026-12-26 · 둘째 검토 뒤 고침 2026-12-26 · 셋째 검토 뒤 고침 2026-12-26 · 경로 없는 git stash 2026-12-26 · add 경로의 변수 · 치환 2026-12-27 · 그 검증 두 차례 뒤 고침 2026-12-27).

1. `supabase functions deploy` 를 직접 부르지 않는다 → `python tools/deploy-fn.py <함수> --dev|--prod`(배포 가드).
   직접 부르면 작업 트리를 통째로 올려, 남의 커밋 안 된 코드가 실리거나 낡은 체크아웃이면 남의 액션이 조용히 빠진다.
   (배포 가드는 supabase CLI 를 자기 안에서 부르므로 이 훅에 걸리지 않는다.)
   - 판 번호(`npx supabase@latest …`) · 사이에 낀 옵션(`supabase --debug functions --project-ref x deploy`) ·
     따옴표로 싼 실행 파일 경로(`& "C:/…/supabase.exe" functions deploy`)도 본다.
2. 통째로 담는 git 명령을 쓰지 않는다 → 고친 파일 경로를 하나씩.
   - `git add`(= `git stage`) 의 `-A` · `--all` · `-u` · `--update`(줄여 쓴 `--al` · `--upd` 도) ·
     경로 자리의 `.` · `..` · `*` · `:/` · `:(top)` · `--pathspec-from-file`(줄인 `--pathspec-fr` 도 — 목록 파일 · 표준 입력의 경로를
     모두 담는다: `git diff --name-only | git add --pathspec-from-file=-` 는 `-u` 와 같다 · 2.52 로 잼 · 2026-12-27 친구 결정 · 더 짧은
     `--pathspec-f` 까지는 `--pathspec-file-nul` 과 겹쳐 git 이 거절하니 막아도 해가 없다)
   - `git add` · `git stage` 의 경로에 변수 · 치환이 든 꼴(2026-12-27 친구 결정 — 아래 3 의 stash 와 같은 규칙) — 어디에 들었든
     (`./$F` · `.$F` · `:/$F` · `docs/$F` · `"./$F"` · `$(pwd)` · `"$(pwd)"` · `"$PWD"` · `$(git diff --name-only)` · 백틱 ·
     bash `$'-A'` · `$"-A"` · 파워셸 `$_` · `$args` · `$null` · 낱말 첫머리의 `@(…)` · `@배열` · 괄호 식 `(pwd)` ·
     `(git diff --name-only)` · 단항 쉼표 · 빈 글 뒤의 `,(pwd)` · `'',(pwd)` · `,@(pwd)` · 유니코드 빈칸(NBSP · U+3000 · U+2003 ·
     FF · VT) 뒤의 괄호 식 · 그 안의 `|` 에서 조각이 끊겨 닫히지 않은 `(git status -s | % Substring 3)` · `--%`(따옴표로 싼 것도) 뒤의
     cmd 식 `%F%` · `%A B%` — `--%` 가 없으면 `%…%` 는 글자다: `docs/%EC%A0%9C.md` 는 지나간다) —
     비면 `./` · `:/` · `docs/` 가 되거나 펼치면 전부다(`$(git diff --name-only)` 는 `-u` 와 같다 · `a.md,(pwd)` 는 5.1 이 쉼표째 한
     인자로 넘겨 해 없이 막힌다). 옵션 이름 자리의 변수도 막는다(`--$X` 는
     `--all` 일 수 있다 · stash 의 `--$X` · `-$X` 는 `--staged` · `-S` 일 수 있다 · 값 자리 `--chmod=$M` 은 아니다 — 괄호 식과 이것은
     같은 날 다섯 갈래 검증 뒤에, 쉼표 · 유니코드 빈칸 · `%F%` 는 둘째 검증 뒤에 더했고 `%F%` 를 `--%` 뒤로 좁힌 것은
     셋째 검증 뒤다). 경로는 글자로 — 비지 않는 변수(`"$DIR/a.md"` · 셸 함수 · for 되풀이의 `"$1"` · `"$f"`) ·
     홑따옴표 안의 `$`(`'a$b.md'`) · 파워셸 커밋 글 안의 `` git add ./`$F ``(따옴표 안 글을 명령으로도 읽는다 —
     홑따옴표 · `-m` 에 준 홑따옴표 here-string `@'…'@` · -F <파일> 로 · here-string 을 `-F -` 로 넘기거나 변수에 담으면 막힌다) ·
     위험 꼴을 적은 글(heredoc · 따옴표 없는 echo 의 `git add ./$F` · 파워셸 방식으로 읽는 글의 빈칸 뒤 괄호
     `git add 는 (…)` · 따옴표가 든 주석 글 · 같은 줄 덩이 주석 `<# (a.md) #>` 의 괄호) · 백틱 짝이 어긋난 글
     (```` ``` ```` 를 적은 줄 · 파워셸 here-string 의 끝 줄이 백틱으로 끝난 글) · `git add` 바로 뒤에서 닫는 인라인 코드
     (`` `git add`는 `` — 아래)도 막힌다(해가 없다). 돌려 쓰기 대상(`2>$null` · `> "$LOG"`)과
     git 의 `-C "$W"` 값은 경로가 아니다(돌려 쓰기를 걷은 사본에서만 본다). 주석 글의 `$`(`git add a.md # it's $HOME` — 따옴표가 든
     주석은 _no_comments 가 걷지 않는다)는 해 없이 막힌다 — 주석에서 자른 사본만 믿으면 따옴표 안의 `"#"` · 빈 따옴표 뒤 `""#x` ·
     줄 잇기 뒤의 `#` 뒤에 오는 `./$F` 를 놓친다(따옴표를 벗긴 글에서는 주석 첫머리처럼 보인다 · 같은 날 그렇게 고쳤다가 고친 뒤
     대조가 찾아 되돌렸다). 파워셸은 닫힌 `<# … #>` 를 걷은 사본도 본다 — 인자에서 걷은 사본과 명령 전체에서 걷은 사본(그 뒤의
     `$F` · 하위 명령은 진짜다 · 줄을 넘는 것은 전체 사본이 — 둘째 검증 PS-3 · 전체 사본은 앞 글의 따옴표 안 `'<#'` 와 짝을 지어 git
     낱말째 걷을 수 있어 인자 사본도 둔다 — 셋째 검증 PS-GAP1). 백틱에서는 끊지 않는다 — 글에 적은 인라인 코드(`` `git add`는 ``)도
     끝까지 읽어 해 없이 막힌다(기본 커밋 꼴 `-m "$(cat <<'EOF' …)"` · `-F <파일>` · 파워셸 `-m @'…'@` · 닫는 백틱 앞이 경로인
     `` `git add -- a.md` `` 는 지나간다 · 문서 글은 Write 도구로). 같은 날 닫는 백틱에서 끊던 판은 백틱 홀짝을 bash 와 똑같이 세지
     못해 둘째 · 셋째 검증에서 거듭 전부를 담는 꼴을 지나보냈다(`` X=`true;` git add `true` . `` · 줄 끝 백틱 뒤의
     `` `a;`git add `pwd` `` · heredoc 본문의 외톨이 백틱 · 따옴표 든 주석 · 끊은 뒤 ``git`` `` 에 붙은 낱말 · 파워셸 백틱 벗기기와 겹친
     ``git add `.(pwd)`` — 2.52 · 5.1 로 잼). 그래서 끊기와 파워셸 백틱 벗기기를 걷었다. git 뒤에서 여는 백틱(``git `echo add` -A``)은 치환이다.
     낱말 가운데의 괄호(글의 「담기(변수 없음)」)는 접기만 한다. 따옴표 글 안의 치환(`"$(pwd)"`)은 줄에 add · stage · stash 낱말이
     있을 때 표시를 남겨 본다(ADD_LETTERS — 그 표시의 `$` 는 `-c rebase."x $Y"` 의 앞머리를 읽을 때 뗀다 · 떼기 전 판은 add 낱말이
     든 줄의 그 꼴을 놓쳤다). commit 낱말이 든 줄은 커밋 글(-m · --message 뒤의 따옴표 글) 밖의 따옴표 글에 변수 · 치환이 있을
     때만 남긴다(COMMIT_LETTERS · _commit_quote_var — 커밋 글뿐인 heredoc 줄은 옛 판처럼 사본이 겹쳐 한 번만 훑는다).
   - `git commit` 의 `-a`(`-am`) · `--all` · `--pathspec-from-file`(줄인 `--pathspec-fr` 도 — 목록 파일 · 표준 입력의 파일을 모두
     커밋한다 · 2.52 로 잼 · 2026-12-27 친구 결정 · 더 짧은 `--pa` … `--pathspec-f` 는 `--patch` · `--pathspec-file-nul` 과 겹쳐
     git 이 거절하니 막아도 해가 없다 · `--no-pathspec-from-file` 은 지나간다) ·
     경로 자리의 `.` · 경로에 변수 · 치환이 든 꼴(2026-12-27 친구 결정 — 위 add 와 같은
     규칙: `git commit -m x -- ./$F` 는 F 가 비면 담지 않은 고침까지 추적 파일을 모두 커밋한다 · 2.52 로 잼 · `"$(pwd)"` · 파워셸
     괄호 식 · `@` · `--%` 뒤 `%F%` · 옵션 이름 자리의 `--$X` 도 · 경로는 글자로 — `"$DIR/a.md"` 도 해 없이 막힌다). 커밋 글 ·
     옵션 값(`-m "$MSG"` · heredoc 커밋 글의 `$` · `-F "$TMP/msg"` · `--author=` · `--date` · `--trailer` · `--fixup` · `-C` · `-S` 키)과
     `git -C "$W"` · 돌려 쓰기 대상의 변수는 경로가 아니다. 해 없이 막히는 드문 꼴 — 파워셸에서 줄마다 읽은 사본의 여러 줄 커밋 글
     백틱(`-m "제목 `"인용`"⏎본문"` — `-m @'…'@` · `-F <파일>` 은 지나간다) · 경로 자리에 놓인 here-string(`git commit -F - @'…'@`
     — 5.1 은 그것을 경로로 넘겨 git 도 「pathspec … did not match」 로 멈춘다 · 표준 입력이면 `@'…'@ | git commit -F -`).
   - 빼기 경로만 준 꼴(`git add ':!docs'` · `git commit -m x -- ':!docs'`) — 그 나머지 전부를 담는다.
     빈칸 · `;` 이 든 것도 본다(`git add ':!my file.txt'`). 그런 따옴표 글은 낱말 하나로 접어 읽는데, 앞머리의 빼기 경로 표시와
     옵션 이름은 남긴다 — 한 낱말로 싼 옵션도 그래서 보인다: `git commit "-am 글"` 은 git 에게 `-a` 와 `-m " 글"` 이고,
     `git "--git-dir=my repo/.git" add -A` 의 첫 낱말은 옵션이다(실제 세션에서 지나간 것을 진짜 git 의 --dry-run 으로 확인했다).
     돌려 쓰기가 붙어도 본다(`git add ':!docs' 2>&1` · `> 파일` · `2>/dev/null`) — 돌려 쓰는 곳은 경로가 아니므로,
     돌려 쓰기를 걷은 인자로도 한 번 더 읽는다.
   - `git -C <폴더> add …` 처럼 git 과 add 사이에 옵션이 끼어도 본다(값이 따옴표 없는 `$(git rev-parse …)` 여도
     괄호 짝을 맞춰 읽는다). 그 사이를 풀지 못하면(역빗금으로 끝나는 값 · 모르는 옵션의 값 · `git $변수` ·
     값 자리에 add · stage · commit 이 그대로 온 `git --git-dir add -A`) 같은 명령 조각 뒤쪽의 add · stage · commit 을
     보고 막는다 — 그래서 폴더 이름이 꼭 add · stage · commit 인 `git -C commit log -- .` 도 막힌다(드물다).
   - 명령 조각은 `;` `&` `|` 줄바꿈에서 끊는다. 돌려 쓰기의 `&`(`2>&1` · `>&2`)에서는 끊지 않는다 — 그 뒤에 인자가 더 올 수
     있다(`git add a.js 2>&1 -A`). `&>` · `>|` 가 있는 줄은 거기서 끊지 않은 조각으로도 한 번 더 훑는다
     (`git add a.js &> log.txt -A` · `git add >| out.txt -A`).
   - 한 명령 조각 안에서 괄호 · 중괄호 · 백틱으로 이어 적힌 둘째 git 도 본다 — 조각을 그 자리에서도
     끊어 한 번 더 훑는다(`if (…) { git commit -m "x" -- a.js } else { git add -A }` · `git add a.js $(git commit -a)`).
     git 의 인자는 닫는 `}` 뒤가 else · elseif · catch · finally · while · until 일 때와, git 앞에 열린 `(` 를 닫는 `)` 에서
     끊고 그 뒤의 git 을 이어서 본다(여덟 번까지 — 아래 「느려지지 않게」). 그래서 한 줄 덩이의 다른 명령
     (`if (…) { git add a.js } else { Write-Host "none" -ForegroundColor Red }`)을 git 의 인자로 읽지 않고, 둘째 덩이 git 의
     괄호 식 뒤(`… } else { git commit -m (Get-Content m.txt) -a }`)도 본다. 그 밖의 `}` 뒤에서는 끊지 않는다(아래 「글자여도」).
     그런 것 없이 이어 적힌 `git add a.js git commit -a` 는 셸에서도 명령이 아니다 — 앞 명령의 인자로 읽는다.
     괄호 · 중괄호 바로 앞에서 끊긴 조각의 인자가 그 뒤로 이어지면 거기서 끝난 것으로 읽지 않는다 — `git add ./{a,b}.js` ·
     `git add "./(group)/page.tsx"` 는 파일을 짚은 것이다(잘린 앞머리 `./` 를 「전부」로 읽지 않는다). 이어지는 자리는
     따옴표 안의 `{` `}` `(` `)`(어느 셸에서나 글자다)와, bash 방식으로 읽을 때의 따옴표 밖 `{`(펼침 — 빈칸으로 떨어져 있어도
     인자가 더 온다: `git add ':!x' {a,b}.js` 는 빼기 경로뿐이 아니다) · 역빗금으로 넘긴 것뿐이다.
     파워셸은 따옴표 밖의 `(` `{` 에서 낱말을 끊는다 — `git add .($null)` 은 `git add .` 을 돌리므로 막는다(파워셸 5.1 로 확인).
   - 큰따옴표 글 안의 명령 치환에 큰따옴표가 또 있어도 본다(`echo "$(git add "a b" -A)"` · `OUT="$(git add "my file" . 2>&1)"`).
     따옴표를 평평하게 짝지으면 `"$(git add "` 와 `" -A)"` 두 글이 되어 통째 표기가 글 안에 든다 — 그런 치환은 여는 `$(` 부터
     짝 맞는 `)` 까지를 따로 한 번 더 읽는다(그 자리에서 따옴표를 다시 짝짓는다).
   여러 세션이 같은 체크아웃을 쓴다 — 통째로 담으면 남의 미완성 작업이 함께 나간다(푸시 = 배포).
   커밋은 두 갈래다(막는 까닭 글 WHY_COMMIT 에도 적었다):
   - 나만 고친 파일 → `git commit -m "…" -- <파일>`. 경로를 준 commit 은 그 파일의 지금 작업 파일 내용 전체를 싣는다.
   - 남도 고치는 파일 → `git apply --cached` 로 내 헝크만 담고 `git diff --cached` 로 색인에 내 것만 있는지 본 뒤
     **경로 없이** 커밋한다(경로를 주면 색인에 담아 둔 헝크가 아니라 파일 전체가 나간다). 색인에 남의 것이 있으면
     경로 없는 커밋이 그것까지 싣는다 — 그럴 때는 따로 낸 worktree 에서.
3. autostash 와 경로 없는 git stash 를 쓰지 않는다 → 담긴 것 · 고친 것이 있어 pull --rebase 가 거절되면 멈추고 친구에게(스킬 release 0) ·
   내 worktree 에 내 고침뿐이면 `git stash push -- <내 경로>` 로 내 것만 치운 뒤 받는다(막는 까닭 글 WHY_AUTOSTASH · 경로 없는 git stash 는 WHY_STASH).
   공유 체크아웃에서 autostash 는 남의 고침까지 치웠다 되돌린다 — 되돌릴 때 색인을 살리지 않아 `git apply --cached` 로
   고른 헝크가 흐트러지고, 되돌리다 충돌하면 남의 고침이 stash 에 남는다(2026-12-26 친구 결정 · 메인 폴더는
   branch.main.rebase true 라 맨 `git pull` 도 rebase 로 돈다 — rebase.autoStash 가 켜져 있으면 말없이 치운다).
   잰 것은 git 2.52 · 스크래치 저장소(tests/guard-bash.test.py 의 [autostash] 줄 이름에).
   - `git pull` · `git rebase` · `git merge` 의 `--autostash` — 어디에 적어도(`git pull origin main --autostash`) ·
     줄여 써도(`--au` 부터 — git 은 pull · merge 에서 `--au`, rebase 에서 `--autost` 부터 받는다. rebase 의 `--au` … `--autos` 는
     `--autosquash` 와 겹쳐 git 이 거절하니 막아도 해가 없다) · `--no-autostash` 와 함께 적어도(뒤 것이 이기지만 단순하게).
     `--no-autostash` 와 그 줄인 꼴(`--no-autos`) · `--autostash=값`(git 이 거절한다)은 지나간다.
   - 명령 줄 설정 — git 과 하위 명령 사이의 `-c <키>[=<값>]`(키만 적으면 켠다) · `--config-env=<키>=<변수>` ·
     `--config-env <키>=<변수>`(변수 값은 모르니 키만 보고 막는다). 키는 rebase.autoStash · merge.autoStash · pull.autoStash
     (git help --config · 대소문자 무관). 끄는 값(false · no · off · 0 · 빈 값 · `$false`)은 지나가고, 그 밖의 값(변수 · 치환 ·
     빈칸이 든 따옴표 글 · 끝이 백틱인 값 — 파워셸 ``=` 1`` 은 빈칸을 넘겨 뒤 낱말과 잇는다 · 5.1 로 잼)은 켜는 것으로 읽는다 —
     키=값 전체를 따옴표로 싸도 키는 남기고(`-c "rebase.autostash= 1"` — git 은 정수 앞 빈칸을 건너뛰어 켠다 · 2.52 로 잼),
     따옴표가 낱말 가운데서 열려도 접힌 글 앞까지가 autostash 키의 앞부분이면 켜는 것으로 본다(`-c rebase."autostash= 1"` ·
     `rebase.autostash"= 1"` · `pull.'autostash= 1'` — 2.52 로 잼 · 접힌 글이 `이름=` 으로 시작하면 그 이름은 키로 남긴다:
     `rebase."instructionFormat=%s %an"` 은 지나간다). 그래서 확실하지 않아 막는 것이 있다 — `-c "rebase.autostash= 0"` ·
     `git config rebase.autostash ""` · `''""`(맞붙은 빈 따옴표도 빈 글 자리 하나 — 파워셸 5.1 은 홀로 선 빈 따옴표 인자를 버려
     읽기가 된다) · `git config <다른 키>
     <autostash 키 이름> <켜는 값>`(`git config core.x rebase.autostash yes` · `--replace-all alias.ra rebase.autostash true` —
     2.52 는 core.x · alias.ra 에 그 이름을 적는다) 은 진짜는 켜지 않는데 막힌다. git 이 받지 않는 꼴(`-c rebase."a b"` ·
     `-c "rebase.autostash"" 1"` — invalid key)도 막힌다(해가 없다). 한 줄 안의 별칭
     (`-c "alias.up=pull --rebase --autostash" up` · `'alias.up=!git pull …'`)은 값에 autostash 낱말이 있으면 막는다
     (`--no-autostash` 여도 — 단순하게). 붙여 쓴 `-crebase.autoStash=true` 는 git 이 모르는 옵션이다(지나간다).
   - 오래 남는 설정 — `git config [--local|--global|--system|--worktree|-f 파일] <키> <켜는 값>` · `git config set …` ·
     `--add` · `--replace-all` · `--bool` · `--type` 이 낀 꼴. git config 는 첫 위치 인자(키 — 새 꼴은 맨 앞 하위 명령 다음의 키)
     에서 옵션 읽기를 멈춘다(2.52 로 잼) — 키 다음 낱말은 무엇이든 값이다: 키 뒤에 적은 옵션(`<키> true --global` ·
     `<키> true --get` — git 은 값틀로 읽어 로컬에 적는다) · `-` 로 시작하는 값(`<키> -1` · `-0x1` — 0 이 아닌 정수는 켬)도 막는다.
     값을 띄어 받는 옵션(`-f` · `-t` · `--file` · `--blob` · `--type` · `--value` · `--comment` · `--default` — 긴 것은 줄인 꼴
     `--co` · `--v` 도 git 이 받는다)의 값 자리에 온 `--get` 은 글이다(`--co --get <키> true` 는 설정이다).
     키 앞의 읽기 · 지우기(`--get …` · `--unset …`) · 키만 적은 것(`git config <키>` · `get <키>` · `unset <키>`) ·
     끄는 값은 지나간다.
   - git 과 하위 명령 사이를 풀지 못하면(`git $변수 …`) 뒤쪽의 pull · rebase · merge · config 와 `-c` · `--config-env` 를 보고 막는다
     — 그래서 `git $G grep -c rebase.autostash`(셈) 도 막힌다. `git grep -c <키>` 처럼 하위 명령이 분명하면 그 `-c` 는 설정이 아니다.
   - pull · rebase · merge · config 를 하위 명령으로 읽어도, 그 인자가 조각 끝까지면 뒤의 git 낱말을 계속 찾는다(`git pull --rebase
     git add -A` · 파워셸의 `git pull<CR>git add -A` — 이 낱말들을 하위 명령으로 보지 않던 판처럼 막는다. add · commit 뒤로는
     찾지 않는다 — 아래 「못 보는 것」의 「느려지지 않게」 끝).
   - 낱말에 붙은 빈 따옴표는 지우고 읽는다 — bash · 파워셸이 그렇게 넘긴다(5.1 로 잼: `--autostash""` · `""--autostash` ·
     `--auto''stash` · `-""c` · `""pull` · `git config rebase.auto""stash true` · `git ""add -A` · `git add ''-A`). 맞붙은 따옴표
     글 덩이(앞 글의 끝 = 뒤 글의 시작 — `''''` · `''""`)는 한꺼번에 본다: 덩이 앞이나 뒤에 낱말 글자가 붙거나(빈칸 ·
     `; & | < > ( ) { }` 는 아니다) 덩이에 글이 든 따옴표가 있으면 그 안의 빈 따옴표는 붙은 것이다. 홀로 선 덩이가 빈 따옴표뿐이면
     빈 글 자리 하나로 둔다(`-m "" -a` · `-m '''' -a` · `git -C '''' rebase --autostash` 의 다음 낱말이 값 자리로 밀리지 않게 —
     빈 따옴표마다 앞뒤만 보던 판은 맞붙은 빈 따옴표가 서로를 붙은 글자로 보고 모두 지워 낱말이 사라졌다 · Git Bash 로 잼) —
     그래서 `-c rebase.autostash=""` 는 빈 값(끔)으로 지나간다(2.52: 끔). 없는 것으로 읽은 사본도 본다 — 파워셸 5.1 은 홀로 선
     `""` · `''` · `''""` 인자를 버린다(5.1 로 잼: `git "" version` 이 돈다 — `git "" add -A` 는 git add -A 다 · Git Bash 는
     빈 인자로 넘겨 git 이 멈춘다).
   - 따옴표 밖의 넘긴 글자는 벗겨 읽는다 — bash 는 `\X`(앞의 역빗금이 짝수일 때), 파워셸은 `` `X `` 를 X 로 넘긴다(Git Bash ·
     5.1 로 잼: `git add \-A` · `git ad\d -A` · ``git a`dd -A`` · `--auto\stash`). X 가 글자 · 숫자 · `-` 일 때만이다(점 · 별표 ·
     `:` · `/` · `=` · 빈칸 · 큰따옴표는 아래 「못 보는 것」). 파워셸의 `` `n `` · `` `t `` 같은 제어 글자도 글자로 읽는다(더 막을 뿐이다).
   - 경로 없는 git stash(2026-12-26 친구 결정 · 막는 까닭 글 WHY_STASH — 예전 판은 「git stash 자체는 막지 않는다 · 친구가 정할
     일」이었다) — 공유 체크아웃에서 남이 담아 둔 고침까지 치우고 색인 없이 되돌린다(autostash 와 같은 해). git stash 의 인자를
     읽어 막는다(잰 것은 git 2.52 · 스크래치 저장소 — tests/guard-bash.test.py 의 [stash] 줄 이름에):
     · 맨 `git stash` · 첫 인자가 옵션인 꼴(`-u` · `-k` · `-m x` · `-p` · `-q` …) · `push` — `--` 뒤에 경로가 하나 이상 없으면.
       `--` 를 찾을 때 값을 받는 옵션의 값은 건너뛴다(`-m <글>` · 묶음 끝의 m `-km x` · 붙여 쓴 `-kmx` · `--message` 와 줄인 `--m` …).
       그래서 해 없이 막히는 것이 있다 — `push -m -- a.md`(2.52: -m 이 `--` 를 글로 먹고 a.md 만 치운다) · `push a.md`(`--` 없는
       경로 — 2.52: 그 파일만) · `--pathspec-from-file`(줄인 `--pathspec-fr` 도 — 2.52: 파일 안 경로로 한정 · 경로가 안 보인다).
       막는 글이 고칠 꼴(`git stash push -- <경로>`)을 알려 준다.
     · `--` 뒤 경로가 「전부」(`.` · `:/` · `*` … — add 와 같은 ALL_PATH) · 빼기 경로뿐이거나, 변수 · 치환이 든 경로가 하나라도
       있으면 — 어디에 들었든(`$X` · `./$F` · `:/$F` · `docs/$F` · `"./$F"` · `$(…)` · `"$(…)"` · 백틱 · 파워셸 `$null` · 낱말 첫머리의
       `@(…)` · `@배열` — 비면 `push --` · `./` · `:/` · `docs/` 가 되어 그만큼을 치운다 · revA 가 진짜 셸로 잼 · 2026-12-26 리뷰 뒤).
       경로는 글자로 — 비지 않는 변수(`"$DIR/a.md"`)도 · 저장소 뿌리를 치환으로 만든 경로(`"$(git rev-parse --show-toplevel)/a.md"`
       — `cd` 뒤 상대 경로로)도 · 파워셸 커밋 글 안의 `` `$ ``(``-m "… ./`$F …"`` — 따옴표 안 글을 명령으로도 읽어 백틱을 변수로
       본다 · 홑따옴표 · here-string 으로)도 막힌다(해가 없다 — 둘째 리뷰가 진짜 셸로 잼 · 2026-12-26 적어만 둔다). 돌려 쓰기 대상은
       경로가 아니다 — 변수 검사는 돌려 쓰기를 걷은 사본에서만 한다(파워셸 `2>$null` · `> $null` · bash `> "$LOG"` · `2>"$ERR"` 는
       지나가고, 걷으면 `push --` 만 남는 `push -- 2>$null` · `./$F` 가 남는 `push -- ./$F 2>/dev/null` 은 막힌다 · 2026-12-26 둘째 리뷰 뒤).
       따옴표 안의 `>` `<` 와 넘긴 `\>`(bash) · `` `> ``(파워셸)는 돌려 쓰기가 아니다 — 걷지 않는다(`push -- "a>$F"` · `a.md '>' $F` 는
       막힌다 — 셋째 리뷰가 진짜 셸로 잼: `"a>$F"` 는 F=/.. 이면 전부를 치운다). bash 의 이름 붙인 fd(`{fd}>x`)도 돌려 쓰기다
       (`git stash {fd}>x` 는 맨 stash 다 — 셋째 리뷰가 진짜 셸로 잼 · 2026-12-26).
       bash 방식에서 `@` 는 글자다(`@files` · 파워셸 방식도
       가운데 든 `@` 는 글자 — `file@2x.png`). 빈 따옴표는 변수가 아니다 — bash 방식은 빈 인자를 그대로 넘긴다(`git stash '' -- a.js` ·
       `git stash ""` 는 git 이 거절 · `-m '' -- a.md` 는 a.md 만). 파워셸 방식은 5.1 처럼 버린 사본으로도 읽는다(`push -- ''` 는
       `push --` · `-m '' -- a.md` 는 `-m -- a.md` 라 해 없이 막힌다 — _judge).
       Bash 도구에서 실행기(powershell · pwsh)가 든 줄은 bash 글도 줄 통째로 파워셸 방식으로 읽혀 `push -- @types/a.md` ·
       `push -m '' -- a.md` · `push -- {a,b}.md` 가 해 없이 막힌다(bash 는 `@types/a.md` 를 글자로 넘기고 · `-m ''` 는 a.md 만 ·
       `{a,b}.md` 는 a.md · b.md 만 치운다 — 넷째 리뷰가 진짜 셸로 잼 · 2026-12-26 적어만 둔다).
     · `-S` · `--staged`(줄인 `--s` … · 묶음 안 m 앞의 S `-kS` · `-Sm x` · 옵션 이름 자리의 변수 `--$X` · `-$X` — 2026-12-27 검증 R2 ·
       m 뒤 값 자리의 `-m"$MSG"` · `-km "$M"` · `--message="$M"` 은 아니다) — 경로가 있어도(2.52 로 잼: `push --staged -- a.md` 는
       경로를 무시하고 담긴 것을 모두 stash 에 넣어, 작업 트리는 되돌리고 색인은 남겨 남의 파일을 `MM` 으로 흐트러뜨린다).
     · `save` — 늘(경로를 받지 않는다 — 2.52 로 잼: `save -- a.md` 의 「-- a.md」는 글이 되어 전부를 치운다). 첫 인자에
       변수 · 치환이 들었으면(`git stash $MODE` — 빈 값이면 맨 git stash 다 · 따옴표 안의 `git stash "x $y"` 도 — git 이 거절하는
       꼴이라 해가 없다).
     지나간다 — list · show · pop · apply · drop · clear · branch · create · store · export · import(치우지 않는다 — export · import 는 2.52 로 잼 · pop · apply 는 경로를 준 push 의
     짝이다 · 2.52 로 잼: push -- a.md 뒤 pop 은 a.md 를 담지 않은 고침으로 되돌리고 남이 담아 둔 것은 그대로) · 그 밖의 낱말로
     시작하는 꼴(`git stash a.md` · `git stash li` — 2.52 로 잼: git 이 거절한다 · 하위 명령 이름은 줄여 쓸 수 없다) ·
     `push … -- <경로>` · `git stash … -- <경로>`(`-u` · `-a` · `-k` · `-q` · `-p` · `-m` 과 함께여도).
     pop · apply 는 stash 에 함께 든 남이 담아 둔 고침(색인 스냅숏)도 다시 얹는다 — 그사이 남이 같은 줄을 고쳐 담았으면 남의
     파일에 충돌 표시 · UU 가 남고 내 것도 담긴 채 · stash 도 남는다, 남이 담은 것을 도로 뺐으면 거절된다(2026-12-26 스크래치 저장소에서 2.52 로 잼).
     그래서 남의 고침이 있는 공유 체크아웃에서는(담긴 것이든 아니든 — 남의 고침이 있으면 pull --rebase 는 경로를 준 stash 뒤에도
     거절된다 · 2026-12-27 2.52 로 잼) stash 로 풀지 않는다. 내 worktree 에서는 번호를 짚은 pop 으로 되돌린다
     (받은 고침 위에 3-way 로 얹는다). `git restore --source='stash@{n}' --worktree -- <내 경로>` 도 지나가지만 되돌리기로 쓰지 않는다 —
     그사이 받은 커밋이 그 파일을 고쳤으면 그 고침을 말없이 되돌린다(stash 때의 옛 바탕으로 덮는다 · 2026-12-27 2.52 로 잼).
     막지는 않는다(2026-12-27 친구 결정 — 내 worktree 에서는 번호를 짚은 pop 이 바른 되돌리기다).
     stash 도 pull · rebase · merge · config 처럼 인자가 조각 끝까지면 뒤의 git 낱말을 계속 찾는다(`git stash list git add -A` 는
     막는다). `stash@{0}` · `stash.md` 는 하위 명령 낱말이 아니다. git 과 하위 명령 사이를 풀지 못하면(`git $G stash`) 뒤쪽의 낱말
     stash 를 그 명령으로 보고 막는다 — 그래서 `git $G log -- stash` 도 막힌다(확실하지 않아 막는 것).
     파워셸 5.1 은 홀로 선 빈 따옴표 인자를 버린다(아래 「낱말에 붙은 빈 따옴표」 — `git stash ''` 는 맨 git stash 가 된다 · bash 는
     git 이 거절한다 — 2.52 로 잼) — 걷힌 빈 따옴표는 없는 것으로 읽는다.
     Bash 도구 줄에 powershell · pwsh 실행기가 있으면(따옴표 글을 가린 사본에서 줄마다 한 번 찾는다 — 경로가 붙어도 · 따옴표로 싼
     실행기 경로도 · 다른 따옴표 글 안에만 든 낱말은 아니다) 그 줄의 따옴표 글 모두와 줄 통째를 파워셸 방식으로도 읽는다 — 하나라도
     막으면 막는다(`powershell -Command "git stash push -- ''"` · `'… -- @x'` 는 5.1 이 `''` 를 버리고 빈 `@배열` 을 펼쳐 전부를
     치운다 · 둘째 리뷰가 진짜 셸로 잼 · 2026-12-26 — 지난 판이 bash 방식으로만 읽어 연 틈). 줄 통째로 읽는 것은 따옴표 밖으로 넘긴
     글 때문이다 — 표준 입력(`… | powershell -Command -` · `-Command - <<'EOF'`)과 따옴표 없는 낱말(`powershell -Command git stash
     push -- @x` — 셋째 리뷰가 진짜 셸로 잼: 전부를 치운다 · 2026-12-26). 그런 줄의 bash 글도 파워셸 방식으로 한 번 더 읽힌다(더 막을 뿐이다).

글자일 뿐인 것은 막지 않는다 — `echo "git add -A 는 쓰지 않는다"` · `grep "git add -A" docs/` · 커밋 글에 적은 규칙 이름
(`-m "…"` 한 줄 · `-m "$(cat <<'EOF' … EOF)"` · 파워셸 `-m @'…'@` — 묶은 옵션 `-qm` · 표지 `EOF-MSG` 도) ·
`git log --grep=add -A 3` 처럼 add 가 인자인 것 · 주석(`git add -- a.js   # git add -A 금지` — 맨 바깥 명령 줄의,
줄 맨 앞이나 빈칸 뒤 `#` 부터 줄 끝까지).
⚠️ 그 대신 **확실하지 않으면 예전처럼 글자만 보고 막는다**(진짜 명령을 놓치는 것보다 낫다). 그래서 아래는 글자여도 막힌다:
   - 같은 명령 줄에 글을 명령으로 돌리는 것이 있을 때(bash·sh·eval·cmd·powershell·ssh·xargs·--exec … —
     경로 가운데 낱말이 그 이름이어도: `cd docs/sh` · `-- cmd/a.md`). `git rebase -x "…"` 도 그렇다 — 줄에 낱말 rebase 와
     짧은 옵션 `-x`(묶은 `-ix` · 붙여 쓴 `-x"…"` 도)나 git 이 `--exec` 의 줄인 꼴로 받는 `--ex` · `--exe`(2.52 로 잼 · 따옴표로 싼
     `"--ex"` 도 · 한 빼기 `-ex` 를 `--ex` 로 보지는 않는다 — `set -ex` · `bash -ex` 와 겹친다 · 다만 rebase 줄의
     `-ex` 는 묶은 `-x` 로 읽혀 막힌다)가 함께 있으면(`set -x; git rebase main; echo 'git add -A'`
     줄도 — `set -x` · `grep -x` · `bash -x` 의 `-x` · 다른 명령의 `--ex` 도 그 옵션으로 읽는다). rebase 가 없는 줄의 `--ex` ·
     `--exe` 는 보지 않는다(`mytool --ex a.txt && echo "…"` — 4a1aaebd 는 막았다 · `--exe-name` · `--ex-dir` 은 rebase 줄에서도
     아니다 — 그래서 `git push --ex "…" .` · `git ls-remote --exe "…" .` 도 보지 않는다: push · ls-remote 도 `--ex` · `--exe` 를
     `--exec` 로 받고 지역 경로 원격이면 그 글을 셸로 돌린다 · 온전한 `--exec` 는 어느 줄에서나 본다). 이 이름들도 낱말에 붙은 빈 따옴표 · 넘긴 글자를 지우고 찾는다(`-""x` · `re""base` · `--e""xec`). 따옴표로 싼 실행 파일
     (`"C:\Program Files\Git\bin\bash.exe" -c "…"` · `'bash'` — 따옴표 글 전체가 그 이름이나 그 경로일 때만. 커밋 글 안의
     낱말 bash 는 아니다) · `$SHELL` · `$env:ComSpec` 도 같다 — `echo $SHELL` 이 있는 줄도 그렇게 읽는다. 따옴표 없이 쓴 역빗금
     윈도 경로(`C:\Windows\System32\cmd.exe /c "…"` · `cd C:\tools\sh && echo "…"`)는 bash 방식에서 실행기로 보지 않는다 — 넘긴
     글자를 벗겨 읽으니 이름이 사라지는데, 진짜 bash 도 그렇게 벗겨 경로가 망가지고 돌지 않는다(Git Bash 로 잼: rc 127 ·
     No such file · 해가 없다). 파워셸 방식은 그대로 보고, 따옴표로 싼 경로(`"C:\Windows\System32\cmd.exe" /c "…"`)는 두 방식 다 본다.
     이때는 커밋 글(heredoc · here-string)을 가린 것과 안 가린 것을 둘 다 훑는다(글 뒤에 붙은 `-a` · `.` 을 놓치지 않게).
   - 따옴표 안에 `;` `&` `|` `$(` 백틱이 있을 때 · 따옴표 글이 여러 줄일 때(heredoc·here-string 커밋 글은 뺌 —
     커밋 글이 아닌 heredoc 은 막힌다: `gh pr create --body "$(cat <<'EOF' …)"` · `cat > msg.txt <<'EOF' …`)
   - 앞줄에 짝 없는 큰따옴표가 있을 때 — 여러 줄 따옴표 글은 글 처음부터 따옴표 짝을 맞춰 접어 보므로, 앞줄의 짝 없는
     큰따옴표(`echo 5" 화면` 다음 줄의 `-m "… git add -A 금지"`)가 뒷줄 따옴표와 짝지어지면 그 글이 밖으로 나온다
     (작은따옴표는 낱말에 붙은 것을 따옴표로 치지 않는다 — 주석 · heredoc 본문의 `don't` 는 괜찮다)
   - git 뒤에 옵션이 있고 그 다음 낱말이 git 명령 이름이 아닐 때(역빗금으로 끝나는 -C 값 뒤도 같다) —
     같은 조각 뒤쪽에 낱말 add · commit 과 통째 표기가 있으면
   - 주석인데 걷지 못하는 꼴 — 주석 글에 따옴표 · 백틱 · `$(` · `#>` 가 있을 때(`git status  # don't: git add -A` —
     마지막 그것 뒤에 `#` 가 또 있으면 거기서부터 걷는다. 금지 표기가 닫힌 따옴표 글 안에만 있으면 echo 의 글처럼
     지나간다) · 빈칸 없이 붙은 `;#` · 역빗금 · 백틱 바로 뒤(넘긴 빈칸 `a\ #b` · 이어진 줄의 맨 앞) · `--%` 가 있는 줄 ·
     다른 셸에 넘긴 따옴표 글 안의 주석(`bash -c '… # …'`). 빼기 경로뿐인지는 주석 자리에서 끊은 인자로도 보므로
     (`git add ':!docs'  # don't add docs` 는 막는다), `#` 로 시작하는 이름의 파일을 빼기 경로와 같이 적어도 막히고
     (`git add ':!docs' '#notes.md'`), 빼기 경로와 파일 사이에 닫힌 덩이 주석을 적어도 막힌다(파워셸 `git add ':!docs' <# x #> a.js`
     — 덩이 주석은 닫는 `#>` 를 찾지 않고 `<#` 에서 끊는다: 짝을 찾는 정규식은 닫히지 않은 `<#` 가 많은 줄에서 제곱으로 느려진다)
   - 따옴표 없는 낱말을 옵션 · 경로로 읽는 꼴 — `-m (Get-Content msg.txt -Raw)` 의 `-Raw` 를 `-a` 로,
     `-m "fix<.>"` 의 `.` 을 경로로(`<` `>` 에서 낱말을 가른다). 한 줄 덩이의 닫는 `}` 뒤가 else · catch … 가 아니면
     인자를 거기서 끊지 않아 뒤 덩이의 글도 git 의 것으로 읽는다 — `… ForEach-Object { git add $_.Name } -End { Write-Host
     done -ForegroundColor Green }` 의 `-ForegroundColor` 를 `-u` 로(2026-12-27 부터는 덩이를 여러 줄로 적어도 `$_` 가 경로 자리라 막힌다)
   - 빼기 경로 뒤의 `&>` + 파일(`git add ':!docs' &>/dev/null a.js`) — `&` 에서 끊은 앞 조각이 빼기 경로뿐이다
   - 줄 끝 역빗금을 bash 방식으로 이어 읽은 쪽이 다음 줄을 앞 명령의 인자로 세는 꼴 — 파워셸 도구의 `git add .\docs\`
     다음 줄 `git status -u` · `git >> log.txt commit -m x -- .\docs\` 다음 줄(CRLF) `Set-Location ..`(파워셸에서는 줄 잇기가
     아니다). 낱말에 붙은 백틱 + 줄바꿈도 줄 잇기로 읽는다(``git commit -m x` `` 다음 줄의 `-a` — 파워셸에서는 줄바꿈까지
     한 낱말이고 bash 에서는 문법 오류다) · Bash 도구에서 역빗금 셋으로 끝난 `--\\\` 다음 줄의 `-a` 를 옵션으로 읽는다
     (진짜 git 은 `\` 를 모르는 옵션으로 보고 멈춘다)
   - 커밋 글의 명령 치환 속 따옴표 글에 든 글자 — `git commit -m "$(echo "fix: -a . 처리")" -- a.js`(따옴표가 평평하게
     짝지어져 `fix: -a . 처리` 가 글 밖으로 나온다) · 「전부」 경로 앞머리에 백틱 치환이 붙은 낱말(``git add ./`basename $f` ``)
   - 파워셸 도구에 적은 bash 중괄호 펼침 · 역빗금으로 넘긴 괄호(`git add ./{a,b}.js` · `git add ./\(old\)/x.js`) —
     파워셸에는 그런 문법이 없어 어차피 돌지 않는 꼴이다(Bash 도구에서는 통과한다)
   - 「전부」 경로 앞머리에 따옴표 없는 여는 괄호가 붙은 bash 확장 글롭(`git add *(a|b).js`) — `shopt -s extglob` 을
     켜야 도는 꼴이고(기본은 꺼져 있어 문법 오류다), 파워셸에서는 앞머리 `*` 가 그대로 인자다
   - 옵션 자리에 온, `-a…` 로 시작하는 빈칸 든 따옴표 낱말(`git commit -m x "-a file.txt"`) — git 도 옵션으로 읽어
     오류를 내는 꼴이다. 그런 이름의 파일은 `--` 뒤에 적는다(그러면 통과한다)
   → 그런 글은 명령 줄 밖에 둔다. 커밋 글은 Write 도구로 파일에 적어 `git commit -F <파일>` 로 — Bash 의
     `cat > 파일 <<'EOF'` 로 적으면 그 글자에 다시 막힌다. 실행기 꼴(`powershell -c 'git stash'` · `bash -c 'git stash'`)을 적은
     커밋 글은 `-F -` heredoc(`git commit -F - -- a.md <<'EOF'`)으로 넘겨도 막힐 수 있다(넷째 리뷰가 잼 — 진짜는 a.md 만 커밋한다 ·
     2026-12-26) — `-F <파일>` 로. (막는 까닭 글 끝에도 한 줄 붙인다 — TEXT_HINT)
   여러 줄 따옴표 글(커밋 글 `-m "…"` · `-m '…'` · 파워셸 `-m @"…"@` 과 그 밖의 것 — `python -c "…"` · `--body "…"`)은
   글을 명령처럼 훑되, 낱말 하나로 접은 사본도 훑어 닫는 따옴표 뒤에 이어 적힌 것(`-a` · `.` · `&& git commit … -a`)을 본다.
   따옴표 밖의 넘긴 따옴표(`echo \"hi\"` · `'don'\''t'` — 파워셸 방식은 백틱)는 따옴표 글을 열지 않는다.
   큰따옴표 글 안으로 되들어갈 때는 넘긴 큰따옴표를 푼 사본도 읽는다 — `bash -c "git add \".\""` 의 `\".\"` 는 넘겨받은
   셸에게 `"."` 다(넘긴 백틱 · `$` 는 풀지 않는다: `-m "fix: \`git add -A\` 막기"` 는 글자다).
파워셸 — 도구 이름(tool_name)이 PowerShell 이면 한 번 더, 큰따옴표 글의 넘김 글자를 백틱으로 읽어 본다(bash 는 역빗금).
   `if (Test-Path "C:\x\") { git add . }` 의 `"C:\x\"` 는 파워셸에서 거기서 닫힌 글이다 — bash 방식으로만 읽으면
   뒤의 명령이 다음 따옴표까지 글로 삼켜진다. bash 방식으로도 그대로 읽는다(파워셸 도구에도 bash 습관대로 `\"` 를 쓴
   명령이 들어온다) — 어느 쪽으로든 막을 것이 보이면 막는다. 그 전에 따옴표 밖 `*>` · `*>>`(모든 출력 돌려 쓰기)의 `*` 를
   지운다(`git add a.js *> $null` 의 `*` 는 경로가 아니다 — Bash 도구에서는 글롭이라 막는다).
   줄 끝 역빗금은 파워셸에서 줄 잇기가 아니다(bash 도 역빗금이 짝수 개면 아니다) — 이어 읽어 막을 것이 안 보이면 잇지 않고
   한 번 더 읽는다(`git commit -m "x" -- docs\` 다음 줄의 `git commit -a -m "y"` 를 파워셸 도구에서 막는다 · Bash 도구에서는
   이어진 한 명령이라 지나간다). 그래서 줄 끝이 역빗금인 여러 줄 따옴표 글도 다음 줄의 git 글자로 막힌다(위 「글자여도」의
   여러 줄 따옴표 글과 같다). 따옴표 밖의 따로 쓴 CR(뒤에 LF 가 없는 \r)은 파워셸 방식에서 줄바꿈으로 읽는다 — 5.1 은 거기서
   문장과 주석을 끝내고, 백틱 + CR 은 줄 잇기다(5.1 로 잼: `git commit -m x -- a.js<CR>git add -A` · `git status # x<CR>git add -A`
   는 파워셸 도구에서 막는다). 한 줄 안 따옴표 글 안의 CR 은 글자다. 따옴표 밖의 주석을 건너뛰며 끊은 사본도 읽는다 — 주석 안의
   따옴표(`# don't` · `# say "hi`)가 CR 너머의 따옴표와 짝지어져 그 사이 CR 이 따옴표 안으로 읽히지 않게(5.1 로 잼: 낱말 첫머리의
   `#` 는 CR · LF 까지, `<#` 는 `#>` 까지 · `a#b` 는 글자 · 닫히지 않은 `<#` 는 문법 오류). 훅이 첫머리로 아는 것은 글 맨 앞 · 빈칸 ·
   `; | & ( ) { }` · 닫는 따옴표 뒤뿐이다 — 5.1 은 `= , ] + ! += -and` 같은 연산자 뒤와 블록 주석 끝 `#>` 바로 뒤의 `#` 도 주석으로
   읽는다(아래 「못 보는 것」).
   bash 방식은 끊지 않는다 — CR 은 낱말의 일부다(`-m x<CR> -a` 의 `-a` 는 같은 명령의 옵션이다). 굽은 따옴표(‘ ’ ‚ ‛ · “ ” „)는
   파워셸 방식에서만 ASCII 따옴표로 바꿔 읽는다 — 5.1 은 따옴표로 읽는다(`git add “-A”` · `git ‘’add -A` 가 돈다 — 한글 문서에서
   옮긴 명령에 섞인다 · bash 에서는 글자다). 그 밖의 읽기(주석 · 커밋 글)는 두 도구가 같다.
⚠️ 못 보는 것:
   - 파일에 적어 두고 돌리는 스크립트 · 별칭(alias — `git ci -a`) · `python -c`/`node -e` 안에서 부르는 git ·
     powershell -EncodedCommand(`-enc` · `-ec` …)로 넘긴 글 — stash · add 모두 지나감(셋째 리뷰가 진짜 셸로 잼: stash 꼴은 전부를
     치운다 · 2026-12-26 적어만 둔다).
   - autostash 를 켜는 다른 길 — 환경 변수로 넣는 설정(`GIT_CONFIG_PARAMETERS` · `GIT_CONFIG_COUNT` · `GIT_CONFIG_KEY_<n>` ·
     `GIT_CONFIG_VALUE_<n>` · 파워셸 `$env:`) · `.git/config` 를 손으로 고치기 · `git config --edit` · `include.path` 로 들인 설정
     파일 · 별칭에 넣은 `--autostash`(`git config alias.up "pull --autostash"` · 따옴표를 키 뒤에 붙여 쓴 한 줄 별칭
     `-c alias.up='!git pull --autostash'` — 접힌 값에 그 낱말이 안 남는다) · 절 이름 바꾸기(`git config --rename-section foo rebase` ·
     새 꼴 `rename-section` — foo.autostash 가 rebase.autostash 가 되어 그 뒤 rebase 가 치운다 · 2.52 로 잼) ·
     `git clone -c rebase.autostash=true` · `--config`(새 클론에만 적히고 공유 체크아웃이 아니라 해가 적어 막지 않는다).
   - 공유 체크아웃에서 경로 없는 git stash(`git stash` · `git stash -u` · `git stash push -m tmp`)도 autostash 와 같은 해를 끼친다 —
     남이 담아 둔 고침까지 치우고, pop 은 --index 없이 색인을 살리지 않으며, 충돌하면 남의 고침이 stash 에 남는다. 예전 판은 친구가
     정할 일이라 막지 않았고, 2026-12-26 친구 결정으로 막는다(위 3 의 「경로 없는 git stash」 · WHY_STASH — 내 worktree 에서 내 것만
     치울 때는 `git stash push -- <내 경로>` · 남의 고침이 있는 공유 체크아웃에서는 stash 로 풀지 않고 멈춘다). 그 뒤로도 못 보는 것 — 별칭
     (`git -c alias.st=stash st` · `git config alias.st stash` 뒤의 `git st`) · 글로브(`'*.md'` · `':(glob)**'` — 2.52 로 잼: 맞는 것을
     남의 것까지 · 전부를 치운다) · 펼침(변수로 만든 하위 명령 `S=stash; git $S` · xargs `echo stash | xargs git` · 셸 함수).
     드문 경로 꼴(전부를 치우는데 못 본다 — revA 가 진짜 셸로 잼 · 2026-12-26 적어만 둔다) — `x/..` · `':.'` · `':(icase).'` ·
     `':(top,icase)'` · 빼기만인 `':(attr:x,exclude)a.md'` · 파워셸의 이어 붙인 낱말 `'.'a.md`(5.1 은 `.` 과 `a.md` 로 넘긴다) ·
     bash `{,}` · `~+` · 파워셸 `& (Get-Command git) stash` · `git (echo stash)` · 파워셸 쉼표 배열에 빈 글이 낀 꼴(`.,''` · `'.',''` ·
     `'',.` — 5.1 은 배열로 넘기고 빈 글은 버려 `.` 만 남는다) · bash 낱말 가운데 줄 잇기(`git st\`↵`ash` — bash 가 낱말을 이어 맨
     git stash 가 된다 · 이 둘은 둘째 리뷰가 진짜 셸로 잼 · 2026-12-26 적어만 둔다). `{,}` 밖은 add 도 같다(`git add x/..` · `.,''` ·
     `git ad\`↵`d -A` … 도 지나간다).
     add · stage 의 `./$F` 꼴(비면 전부를 담는 같은 틈)은 2026-12-27 친구 결정으로 함께 막는다(위 2).
     막지 않는 것 — 목록(refs/stash)은 worktree 끼리 함께 쓴다(2.52 로 잼: 한 worktree 에서 넣은 것이 다른 worktree 의 list 에 보인다).
     번호 없는 pop · drop 은 남이 넣은 맨 위 것을 집을 수 있고 그사이 남이 넣으면 번호가 밀리니, 넣을 때 이름을 달고
     (`git stash push -m <이름> -- <내 경로>`) pop · drop 바로 앞에 `git stash list` 로 내 번호를 다시 보고 `stash@{n}` 으로(파워셸에서는
     `'stash@{n}'` 처럼 따옴표로 — 5.1 은 따옴표 없는 `{n}` 을 덩이로 읽어 깨뜨린다 · revA 로 잼), clear 는 쓰지 않는다(남의 것까지
     지운다). `pop --index` 는 남이 담아 둔 것이 있으면 거절된다(2.52 로 잼 · stash 는 남는다). `branch` 는 지나가지만 공유 체크아웃의
     가지를 바꾼다 — 적용이 실패해도(revA 가 2.52 로 잼: 남이 담아 둔 것 때문에 거절돼도 가지는 main 에서 새 가지로 바뀐 채 남는다) ·
     공유 폴더에서는 쓰지 않는다.
   - 셸 읽기 틈 일곱(파워셸 주석 첫머리 · 따옴표로 싼 rebase 옵션 · bash 의 `$'…'` · 그 밖의 넘긴 글자 `\:/` 꼴 · 넘긴 빈칸 ·
     파워셸의 넘긴 큰따옴표 · rebase 를 감춘 줄과 `git push` · `ls-remote` 의 `--ex`)은 2026-12-26 친구 결정으로 고치지 않고 적어만 둔다.
     그 가운데 add · stage 쪽의 `$'…'` · 파워셸 백틱으로 넘긴 글자(``git add `.`` · ``git add `:/`` · ``git add `"-A`"``)는 `$` · 백틱이
     든 경로라 2026-12-27 부터 함께 막힌다(같은 날부터 commit 경로 자리의 `$'-a'` · ``git commit -m x `-a`` 도 — rebase · stash 쪽과
     bash 역빗금 꼴 `git add \.` 은 그대로).
   - 셸이 펼친 뒤에야 전부가 되는 것 — `git add */` · `git add .*` · `?*` · `[!.]*` · 저장소 뿌리의 절대 경로 ·
     `git ls-files -m | xargs git add`(`git add "$PWD"` · `$(pwd)` · `$(git diff --name-only)` · 파워셸 괄호 식 `(pwd)` 는
     2026-12-27 부터 막는다 — 위 2 · 낱말 가운데의 괄호 식 `docs/(pwd)` 는 글의 괄호와 가리지 못해 지나간다 — 파워셸에서는 거기서
     낱말이 끊겨 괄호 식이 따로 인자가 된다). autostash 도 같다 — 펼침
     (백틱 치환 · `$'…'` · 중괄호 펼침 · 낱말 가운데 줄 잇기 · 변수 `A=--autostash; git pull $A` · xargs · 셸 함수)으로 만든
     `--autostash` 와 키는 못 본다(따옴표 밖의 넘긴 글자는 글자 · 숫자 · `-` 만 벗겨 읽는다 — `--auto\stash` · ``--auto`stash`` 는
     보고, `-c rebase\.autostash=1` · `-c rebase.autostash\=1` 은 못 본다).
   - bash 의 `$'…'` · `$"…"` 로 쓴 낱말 — autostash 만이 아니라 commit · 하위 명령도(`git commit -m x $'-a'` · `git $'add' -A` ·
     `git -c $'rebase.autostash=1' rebase main` — add · stage 의 `git add $'-A'` · `$'\055A'` · `$"-A"` 와 commit 의
     `git commit -m x $'-a'` 는 `$` 가 든 경로라 2026-12-27 부터 막힌다).
   - 2026-12-27 둘째 검증(여덟 갈래)이 찾은 옛 틈 — bash 의 치환 · 펼침으로 만든 git 낱말(`$(which git) add -A` · `${GIT:-git}
     add -A` · `` `which git` add -A `` — 파워셸 `& (Get-Command git)` 과 같은 갈래) · git 과 하위 명령 사이 옵션 값의 치환 안에
     든 `|` · `;` · `&&` · `||`(`git -C $(git rev-parse --show-toplevel | tr -d '\r') add -A` — 조각이 그 안에서 끊겨 add · commit
     -a · stash · --autostash 를 못 본다 · 따옴표로 싼 `"$(…)"` 는 막는다)과 아래 「파워셸 배열 인자」의 앞머리 쉼표 · 따옴표 글에
     붙은 괄호 식, 그리고 끝 대조(무작위 명령으로 돌연변이와 견줌)가 찾은 하위 명령 자리의 변수 · 치환(`git $X -A` ·
     `git $(echo add) -A` · 안에 `;` 가 든 ``git `true; echo add` -A`` — 바로 쓴 ``git `echo add` -A`` 는 막는다 · stash 의
     `S=stash; git $S` 와 같은 갈래) — 모두 옛 판부터 지나가던 것이고 진짜는 전부를 담는다(5.1 · 2.52 로 잼 · 시험 [한계] 끝).
     2026-12-27 친구 결정으로 고치지 않고 적어만 둔다(드문 꼴 · 고치다 새 틈을 낼 위험이 더 크다 — 아래 셋째 검증의 둘과 함께 일곱).
   - 2026-12-27 셋째 검증이 찾은 옛 틈 — 파워셸에서 앞 따옴표 글의 `<#` 와 여러 줄 덩이 주석이 엉킨 꼴
     (`echo '<#'; git add a.md <# x`⏎`#> ./$F` — 명령 전체 사본은 따옴표를 가리지 않고 앞의 `'<#'` 부터 `#>` 까지
     git 낱말째 걷고, 인자 사본은 한 줄 안만 본다 · 한 줄 꼴은 인자 사본이 막는다) · cmd 에 넘긴 글의 `%F%`
     (`cmd /c "git add %F%"` — cmd 가 `%F%` 를 펼치는데 실행기 글을 cmd 방식으로 읽지 않는다 · `F=.` 이면 전부를 담는다 —
     같은 날 스크래치 저장소에서 2.52 로 잼) — 둘 다 옛 판부터 지나가던 것이다(시험 [한계] 끝). 2026-12-27 친구 결정으로
     고치지 않고 적어만 둔다.
   - 드문 경로 표기 — 낱 `:` · `:(glob)**`(git 2.52 에서 전부를 담는다) · `':/**'`(전부) · `':(literal).'` · `':(top,literal)'`
     (전부 — 2026-12-27 검증이 진짜 셸로 잼) ·
     역빗금으로 넘긴 점 · 별표 · `:` · `/`(`git add \.` · `git add \*` · `git add :\/` · `git add \:/` — 셸이 넘김 글자를 벗겨 git 에게는
     `.` · `*` · `:/` 다 · 넘긴 글자는 글자 · 숫자 · `-` 만 벗겨 읽는다 · 파워셸 백틱 꼴 ``git add `.`` · ``git add `:/`` 는 백틱이 든
     경로라 2026-12-27 부터 막힌다) ·
     드물게 적은 빼기 경로뿐 — 역빗금으로 빈칸을 넘긴 `:^my\ file.txt` · 따옴표를 이어 붙인 `':!'my\ file.txt` ·
     역빗금으로 넘긴 `:\!docs`.
   - 드문 커밋 글 · 옵션 — 돌려 쓰기 글자만으로 된 커밋 글(`-m ">" -a` · `-m "<" -a` — 뒤의 `-a` 를 돌려 쓰는 곳으로 읽는다) ·
     역빗금으로 넘긴 `&`(`-m R\&D -a`) · Bash 도구에 적은 파워셸 here-string 커밋 글
     (`-m @'…'@` — 그 안의 줄이 bash 에서는 명령이다) · 괄호 식 커밋 글 안의 `|`
     (`git commit -m (Get-Content m.txt | ForEach-Object { $_ }) ':!docs'` — 조각이 `|` 에서 끊겨 뒤의 빼기 경로뿐을 못 본다).
   - 큰따옴표 글 안의 **백틱** 치환 속에 큰따옴표가 또 있는 꼴(``echo "`git add "a b" -A`"`` — `$( )` 꼴은 본다).
   - 드문 실행기에 넘긴 따옴표 글 안의 명령 — `script -c "…"` · `npx -c "…"` · `tmux send-keys "…"` ·
     `source <(echo "…")`(`git rebase --exec` · `-x` 는 본다 — 옵션 · 하위 명령을 따옴표로 싸지 않았을 때만이다).
   - 따옴표로 싼 rebase 옵션 · 하위 명령 — `git rebase "-x" "git add -A" HEAD~2` · `git "rebase" -x "…"` ·
     `git rebase "--exec=git add -A" HEAD~2` · `git rebase "-xgit add -A" HEAD~2`(따옴표 글은 통째로 실행기 이름일 때만 남긴다 —
     따옴표로 싼 `"--ex"` · `'--exec'` 는 본다). 낱말 가운데를 싼 옵션(`git rebase --e"x" "…"` · `--'ex'` · `"--"ex`)과
     낱말 rebase 를 감춘 줄의 `--ex` · `--exe`(`git "rebase" --ex "…"` · `R=rebase; git $R --ex …` · 별칭 — 4a1aaebd 는
     `--ex` 만 보고 막았다)도 못 본다.
   - 넘긴 빈칸으로 이은 낱말 — `eval git\ add\ -A` · `bash -c git\ add\ -A` · `git rebase --exec=git\ add\ -A HEAD~2` ·
     파워셸 ``Invoke-Expression git` add` -A``(셸이 한 낱말로 넘기고 실행기가 다시 쪼갠다).
   - 파워셸의 넘긴 큰따옴표 — ``git add `"-A`"`` · ``git add "`"-A`""``(5.1 이 따옴표째 넘기고 git 의 인자 읽기가 벗긴다 · add · stage 꼴은 백틱이 든 경로라 2026-12-27 부터 막힌다).
   - 파워셸 주석 첫머리 — 훅은 빈칸 · `; | & ( ) { }` · 닫는 따옴표 뒤의 `#` 만 주석으로 본다. 5.1 은 `= , ] + ! += -and` 같은
     연산자 뒤와 블록 주석 끝 `#>` 바로 뒤의 `#` 도 주석으로 읽어, 그 주석 안 따옴표가 CR 너머와 짝지어지는 꼴
     (`$a =# don't<CR>git add -A<CR>echo 'x'`)은 못 본다(`#>` 바로 뒤의 꼴 `<#c#># don't<CR>…` 은 2026-12-27 부터 덩이 주석을
     걷은 사본이 본다 — 둘째 검증 PS-3 고침).
   - 파워셸 배열 인자 — `& git @('add','-A')` · `Start-Process git -ArgumentList "add","-A"` · 앞머리 쉼표(단항 배열 —
     `git add ,-A` · `,.` · `,*` · `,:/` · `git commit ,-a` · `git stash ,-u` — 5.1 은 원소를 그 인자로 넘긴다 · 2026-12-27 둘째 검증이 잼 · 친구
     결정으로 적어만 둔다 · 쉼표 뒤의 `@(…)` · 괄호 식 `,(pwd)` 는 변수 · 치환이라 막는다). 따옴표 글에 바로 붙은 괄호 식(`'a.md'(pwd)` — 5.1 은
     `a.md` 와 `(pwd)` 로 넘긴다 · 위 stash 줄의 「이어 붙인 낱말 `'.'a.md`」와 같은 갈래 · 따옴표를 벗긴 뒤에는 낱말 가운데의 괄호와 못
     가린다)도 지나간다.
   - 경로가 아닌 낱말을 경로로 읽어 해 없이 막는 드문 길(2026-12-27 검증 R5 · 세션 기록에 0번) — `git add a.md 2> >(tee $LOG)`
     (돌려 쓰기 대상의 치환) · `git $X worktree add "$WT"`(확실하지 않은 git 이 worktree 의 add 를 git add 로 읽는다 —
     `git -C "$W" worktree add` 는 지나간다) · Bash 도구의 `powershell … && git add @types/index.d.ts`(실행기가 든 줄은 파워셸
     방식으로도 읽는다) · 파워셸 방식으로 읽은 ``echo `git add a.md` $X``(bash 의 백틱 치환을 모른다) · `git add a.md <# $x #>`
     (bash 방식으로는 `$x` 가 인자다 — bash 에서 `<#` 는 문법 오류라 아무것도 돌지 않는다 · 2.52 · Git Bash 로 잼) · 따옴표가 든
     주석 글의 `$`(`git add a.md # it's $HOME` — 위 2).
   - 앞에 짝 없는 큰따옴표가 있는 줄 — `echo 5" ; git commit -m "제목⏎본문" -a` 는 뒤의 따옴표 짝이 어긋나 글 뒤의 `-a` 를 놓친다.
   - 낱말에 붙여 쓴 여러 줄 작은따옴표 글(`python -c'⏎…⏎' && git commit -m 'msg' -a`) — 접지 않고 줄마다만 읽는다.
   - git 바로 뒤에 옵션 없이 온 모르는 낱말은 하위 명령으로 본다(별칭일 수 있다 — `git $변수 …` 만 막는 쪽으로).
     모르는 옵션의 값이 우연히 git 명령 이름인 꼴(`git --새옵션 log add -A`)도 그 이름을 하위 명령으로 읽는다.
     git 과 하위 명령 사이의 돌려 쓰기 낱말은 건너뛰고 읽는다(`git 2>&1 add -A` · `git > out.txt add .` 는 막는다) —
     배포 줄의 functions 와 deploy 사이는 아니다: `supabase functions 2>&1 deploy api` 를 놓친다.
   - 닫는 `}` 뒤의 else · catch … 가 진짜로 git 의 인자인 꼴(`git commit -m fix} else -a` · `git add a.js } else -A` —
     `& { git add $args } else -A` 는 `$args` 가 경로 자리라 2026-12-27 부터 막힌다) — 덩이가 닫힌 것으로 읽어 뒤를 끊는다. 떼어 쓴 꼴은 그 이름(`}` · `else` · `catch`)의
     파일이 저장소에 있을 때만 구멍이다(없으면 진짜 git 이 멈춘다 · 그런 파일이 있는 저장소에서는 돌려 보지 않았다).
     따옴표 없는 커밋 글 낱말에 붙여 쓴 꼴(`git commit -m fix}else -a` · `-m }catch -a` · `-m x}while -a`)은 Bash 도구에서
     그런 파일 없이도 전부 담긴다(진짜 git 으로 확인 · 파워셸에서는 `}` 가 문법 오류라 돌지 않는다).
   - Bash 도구에서 이름이 글자로 안 보이는 실행기에 넘긴 파워셸 글(`$P -c '…'`) — bash 방식으로만 읽는다(위의 `"C:\x\"` 꼴을
     놓친다 · 줄에(따옴표 글 밖에) 낱말 powershell · pwsh 가 있으면 따옴표 글과 줄 통째를 파워셸 방식으로도 읽는다 — 2026-12-26
     둘째 리뷰 V2 · 셋째 리뷰 A · B · _judge 의 ps_line). 낱말이 있어도 앞이 `-` 면 못 찾는다(`${P:-powershell} -c …` ·
     `${PS-powershell}` — `=` 뒤인 `${PS:=powershell}` 는 찾는다). 따옴표로 쪼갠 이름(`p"owershell"` · `"power"shell`) · 낱말 가운데
     줄 잇기(`power\`↵`shell`) · `"$(command -v powershell)"` · 변수를 붙인 이름(`P=power; ${P}shell`) · 글로브(`…/powershe?l.exe`)도
     같다. 큰따옴표 안 `$( )` 안의 큰따옴표 파워셸 글(`echo "$(powershell -c "git stash push -- @x")"` — 줄 통째는 파워셸 방식으로도
     읽지만 그 안의 따옴표 글까지는 들어가지 않는다 · 홑따옴표면 막는다)도 놓친다. 넷째 리뷰가 진짜 셸로 잼: `-- @x` 를 넘긴 이
     꼴은 모두 전부를 치운다 · 2026-12-26 적어만 둔다.
   - 느려지지 않게 묶어 둔 것 — supabase 와 functions · deploy 사이의 옵션은 12개까지(옵션의 값이 꼭 functions ·
     deploy 라는 낱말이면 값으로 읽지 않는다 — `supabase --workdir functions functions deploy` 를 놓친다),
     한 조각에서 「확실하지 않은」 git 은 넷까지(다섯째부터는 확실한 것만 본다), 그 git 하나마다 뒤쪽의
     add · stage · commit 낱말은 둘까지(pull · rebase · merge · config 낱말도 · stash 낱말도 따로 둘까지), 끊은 자리 뒤의 git 을 이어 보는 것은
     여덟 번까지(한 줄 덩이 열째의 git 부터는 못 본다), 한 조각에서 인자가 조각 끝까지인 pull · rebase · merge · config 를 읽는
     것도 여덟 번까지(아홉째부터는 그 autostash 를 못 본다 — 그 뒤의 git add · commit 은 본다 · stash 는 따로 여덟 번까지). 큰따옴표 글 안의 겹친
     치환(위 2 의 끝 줄)은 한 번 읽을 때 앞에서부터 32개, 따로 읽는 글자는 모두 16,000자, 치환 하나는 4,000자까지 —
     통째 표기가 그 뒤에 있으면 놓친다.

어떤 입력에도 금방 끝나야 한다(훅이 서면 일이 선다) — 정규식은 한 가지로만 읽히게 쓰고, 되풀이는 수를 묶거나
파이썬에서 한 번씩만 훑는다. tests/guard-bash.test.py 의 [속도] 가 못 박는다(점 · 따옴표 · 옵션 · 괄호 · 「supabase@」 수천 개 · 10만 자 heredoc ·
닫히지 않은 덩이 주석 `<#` 10만 개 · stash 되풀이 20만 자).
걸리는 시간은 명령 길이에 비례한다(제곱으로 늘지 않는다) — 20만 자면 1초 안팎이고(시험 줄은 0.5초쯤 · 가장 느린 꼴 1.2초쯤)
100만 자면 그 다섯 배다(가장 느린 꼴 6초쯤). 그런 길이는 도구 부름 하나에 담기지 않으니 따로 끊지 않았다.
Bash 도구에서 실행기(powershell · pwsh)가 든 줄은 줄 통째를 파워셸 방식으로 한 번 더 읽어 약 2배다(넷째 리뷰가 잼: `pwsh -c x; ` 뒤
heredoc 여는 꼴 7000개 20만 자 0.51초 · 실행기를 뺀 같은 줄 0.26초 · [속도] 에 그 줄 · 2026-12-26). 잰 값(2026-12-25 끝 검증 · 이 PC · 판정 함수만 잰 것):
   - [속도] 의 「20만 자」 줄 가운데 가장 느린 꼴(파워셸 도구 · heredoc 여는 꼴 7000개) — 끝 검증에서 고치기 전 판 0.38~0.77초,
     고친 뒤 판 0.84~1.07초(점검자 · 파이썬 3.14 · 낮과 저녁이 두 배쯤 달랐고 느릴 때도 CPU 부하는 3%),
     다른 일이 없을 때 0.49~0.50초(3.14) · 0.51~0.52초(3.11)(마지막 점검). 다른 일과 함께 돌면 더 느리다 — 고친 뒤 판의
     변이 사본을 셋씩 함께 돌릴 때 1.9초까지.
   - 시험에 없는 꼴(따옴표 글 사본 여섯을 만드는 머리 + `git $변수 add b;` 되풀이 · 20만 자) — 고치기 전 판으로 파워셸 도구
     1.04~1.07초(3.14) · 1.15초(3.11)(판정자), 고친 뒤 판(2026-12-25 끝 검증 판)으로 1.16~1.23초(3.14 · 판정자) · 다른 일이 없을 때
     1.18~1.20초(3.14) · 1.29~1.30초(3.11)(마지막 점검). 100만 자면 5.9초(3.14) · 6.2초(3.11)(마지막 점검). 2026-12-27 의 add 변수
     검사 뒤로는 add 낱말이 든 줄의 따옴표 글에 표시를 남겨 겹친 사본을 덜 뺀다 — 비슷한 꼴(그 꼴은 다시 못 만들었다)이 1.3배쯤
     느렸다(검증 D9 가 잼: 0.60 → 0.80초 · [속도] 의 한도 3초 안). 세션 기록 24,297줄의 판정 합은 2.72 → 2.94초.
   기기 상태에 따라 두 배쯤 흔들린다. 그래서 [속도] 의 한도는 줄 하나 3초로 넉넉히 둔다(1초일 때 헛경보가 났다) — 잡으려는
   것은 되짚기 · 되풀이 훑기가 터진 훅이다. 위 「느려지지 않게 묶어 둔 것」의 상한을 하나씩 없앤 사본은 「20만 자」 줄에서
   30초를 넘기거나 끝나지 않았다(겹친 치환의 상한만은 [속도] 가 아니라 [한계] 줄이 잡는다).

등록: .claude/settings.json 의 hooks.PreToolUse 에 matcher "Bash|PowerShell" 로 "timeout": 30 과 함께
      command -v python >/dev/null 2>&1 && python "$CLAUDE_PROJECT_DIR/.claude/hooks/guard-bash.py" || python3 "$CLAUDE_PROJECT_DIR/.claude/hooks/guard-bash.py" || exit 0
      (2026-12-26 친구 결정으로 python3 · 제한 시간을 더했다. 아래는 2.1.206 코드 · 2.1.358 설명 글 · 그날 실제 세션으로 본 것)
      · 셸: Claude Code 는 이 줄을 사용자의 $SHELL 이 아니라 정해진 셸로 돌린다 — 윈도는 Git Bash(`bash -c` · 로그인 셸
        아님), 맥 · 리눅스는 `/bin/sh -c`(우분투는 dash). 그래서 POSIX sh 문법만 쓴다(`[[ ]]` · `&>` · `source` 금지).
        Git Bash 가 없는 윈도에서는 PowerShell 로 돌아 이 줄이 맞게 읽히지 않는다(5.1 은 && · || 부터 못 읽는다) — 가드가
        꺼진다(옛 줄도 같았다).
      · python 을 먼저 부른다 — 윈도의 python3 은 흔히 WindowsApps 껍데기(이 PC: 표준 입력을 읽지 않고 stderr 에 "Python" ·
        끝 코드 49)라, 먼저 부르면 명령마다 껍데기가 한 번 헛돈다(0.4~0.6초 늦다 · 막기는 그대로). python3 만 부르면 이 PC
        에서는 훅이 꺼진다.
      · python 이 없거나 이 스크립트를 끝까지 못 돌리면(파이썬 2 · 껍데기 · 훅 파일이 없는 옛 체크아웃) python3 로 한 번 더
        돈다(이 PC 에서는 그때 껍데기가 한 번 더 떠 0.4초쯤 늦다). 변수로 하나만 고르는 꼴(PY=python; command -v … ||
        PY=python3; "$PY" …)은 쓰지 않는다 — python 이 있는데 넘어지면(파이썬 2) python3 로 넘어가지 않아 훅이 꺼진다(Git Bash ·
        dash · busybox 로 견줌). python 과 python3 이 둘 다 없으면 말없이 꺼진다.
      · ⚠️ 막을 때 JSON 을 찍은 뒤 0 이 아닌 코드로 끝나면 python3 이 다시 돌아 JSON 이 두 번 찍히고, Claude Code 는 그것을
        평문으로 쳐서 막기가 사라진다 — main() 은 찍은 뒤 늘 0 을 돌려준다(바꾸지 말 것).
      · `|| exit 0` — 이것이 없으면 훅 파일이 없는 옛 체크아웃에서 파이썬이 2 로 끝나 「막기」로 읽히고 모든 명령이 멈춘다.
      · 제한 시간 30초(칸이 없으면 2.1.206 은 600초) — 판정만 잰 가장 느린 꼴이 20만 자에서 1.2~1.3초 · 100만 자에서 6초쯤
        (위)이라, 기기가 바빠 몇 배 느려지고 셸을 띄우는 시간이 더해져도 보통 길이의 명령에는 넉넉하다. ⚠️ 넘으면 막지
        못한다 — Claude Code 가 훅을 끊고 명령은 검사 없이 그대로 돈다(2.1.358 은 "A hook didn't answer in time, so it
        didn't check this action." 한 줄을 띄우고 2.1.206 은 말없이 — timeout 3 으로 잼).
막을 때는 permissionDecision "deny" 와 까닭을 돌려준다. 그 밖에는 아무것도 찍지 않고 0 으로 끝난다(그대로 진행).
입력을 못 읽거나 판정하다 넘어져도 0 이다(훅 고장으로 일이 멈추지 않게 — 그때는 막지 못한다).
표준 입력은 UTF-8 로 읽는다(윈도 파이썬이 파이프를 cp949 로 읽는 기본값에 기대지 않는다).
시험: python tests/guard-bash.test.py (몇 초 — 훅을 고치면 꼭 돌린다.
      main 에 올라가거나 main 으로 PR 을 내면 Actions 「도구 시험」(.github/workflows/tool-tests.yml)이 돌린다 — 배포는 막지 않고 그 실행만 빨개진다.
      ⚠️ preflight · pre-push 는 이 시험을 부르지 않는다 — 올리기 전에는 손으로 돌린다.)
"""
import json
import re
import sys
from bisect import bisect_left, bisect_right

# 막는 까닭 글마다 끝에 붙이는 한 줄 — 명령이 아니라 글자 때문에 막혔을 때 헛돌지 않게
TEXT_HINT = "\n글자(주석 · 커밋 글 · echo)뿐이면: 명령 줄에서 빼거나 git commit -F <파일>"
WHY_DEPLOY = (
    "Edge Function 은 배포 가드로 올립니다: python tools/deploy-fn.py <함수> --dev [--allow-ahead] / --prod "
    "(직접 deploy 는 작업 트리를 통째로 올려 남의 코드가 실리거나 남의 액션이 빠집니다 · docs/notes/backend-api.md 「배포 가드」)"
    + TEXT_HINT)
WHY_ADD = (
    "git add 는 고친 파일 경로를 글자로 적습니다(git add -- <파일> · 폴더는 git -C <폴더> add -- <파일>). "
    "-A · -u · . · :/ · --pathspec-from-file 로 통째로 담거나 경로 · 옵션에 변수 · 치환($F · $(…) · 파워셸 (…) — 비지 않아도)을 "
    "넣으면 여러 세션의 미완성 작업도 나갑니다(푸시 = 배포)."
    + TEXT_HINT)
WHY_COMMIT = (
    "git commit -a(-am) · --all · --pathspec-from-file · 경로 자리의 . · 변수 · 치환($F · $(…))은 남의 작업까지 담습니다. 나만 고친 파일은 "
    "-- <파일>(글자로) 로, 남도 고치는 파일은 git apply --cached 로 헝크만 담고 git diff --cached 로 내 것만인지 본 뒤 경로 없이 "
    "커밋(경로를 주면 파일 전체가 나감)."
    + TEXT_HINT)
WHY_AUTOSTASH = (
    "autostash(--autostash · -c/git config 의 *.autoStash)와 경로 없는 git stash 는 공유 체크아웃에서 남이 담아 둔 고침을 "
    "치우고 색인 없이 되돌립니다. pull 이 거절되면 멈추고 친구에게(스킬 release 0) · 내 worktree 의 내 고침뿐이면 "
    "git stash push -- <내 경로> 로 치운 뒤 받습니다."
    + TEXT_HINT)
WHY_STASH = (
    "경로로 좁히지 않은 git stash(맨 · -u · -m · push · -- . · -S/--staged · --$X)는 남이 담아 둔 고침까지 치우고 색인 없이 "
    "되돌립니다. 공유 체크아웃이면 멈추고 친구에게 · 내 worktree 의 내 것뿐이면 git stash push -- <내 경로>"
    "(경로는 글자로) 뒤 git stash pop 'stash@{n}'."
    + TEXT_HINT)

# ── 배포 줄 ─────────────────────────────────────────────────────────────────────────────
# supabase[@판] [옵션 …] functions [옵션 …] deploy. 옵션은 「-이름」 「-이름=값」 「-이름 값」.
# 이름 첫 글자를 글자로 못 박고(값과 헷갈리지 않게) 되풀이를 12번으로 묶는다 — 한 가지로만 읽히고 되짚기가 폭발하지 않는다.
# 판 자리(@…)는 다음 @ 앞에서 끊는다 — 끊지 않으면 「supabase@」 가 이어진 글에서 낱말마다 글 끝까지 읽고 되짚어 제곱으로 느려진다.
_SB_OPTS = (r"(?:\s+--?[A-Za-z][\w-]*"
            r"(?:=[^\s;&|]+|\s+(?!(?:functions|deploy)(?![\w-]))[^\s;&|-][^\s;&|]*)?){0,12}")
DEPLOY = re.compile(
    r"\bsupabase(?:@[^\s;&|@]+)?(?:\.cmd|\.exe|\.ps1)?" + _SB_OPTS + r"\s+functions(?![\w-])" + _SB_OPTS
    + r"\s+deploy\b", re.I)

# ── git ────────────────────────────────────────────────────────────────────────────────
# 명령 조각 — 다음 명령 앞까지. 돌려 쓰기의 & (2>&1 · >&2 · <&3)는 명령을 끊지 않는다 — 그 뒤에 인자가 더 올 수 있다
# (git add a.js 2>&1 -A). 되풀이 안의 낱글자 묶음은 한 가지로만 읽힌다(뒤에 이어지는 것이 없어 되짚지 않는다).
SEGMENT = re.compile(r"(?:[^;&|\n]+|(?<=[<>])&)+")
# 괄호 · 중괄호 · 백틱에서도 끊은 조각 — 그 안에 이어 적힌 둘째 git 을 앞 명령의 인자로 읽지 않게, 이것으로도 한 번 더 훑는다
SEGMENT_FINE = re.compile(r"(?:[^;&|\n{}()`]+|(?<=[<>])&)+")
SEGMENT_REDIR = re.compile(r"(?:[^;&|\n]+|(?<=[<>])&|&(?=>)|(?<=>)\|)+")
FINE_AT = re.compile(r"[{}()`]")
WORD = re.compile(r"\S+")
HAS_GIT = re.compile(r"(?<!\w)git(?:\.exe)?\s", re.I)
GIT_WORD = re.compile(r"(?<!\w)git(?:\.exe)?$", re.I)     # 낱말의 끝이 git — git · /usr/bin/git · (git · $(git
# 하위 명령 낱말 — 「add)」 「add>파일」 처럼 뒤가 붙은 것도. 「commit.gpgsign=false」 「add.txt」 같은 값 · 파일 이름은 아니다.
# pull · rebase · merge · config 는 autostash 를 본다(merge-base · rebase.autostash 는 아니다). stash 는 경로 없는 git stash 를
# 본다(stash@{0} · stash.md 는 아니다 — @ 뒤는 다른 하위 명령의 판정이 바뀌지 않게 stash 에만 둔다). 인자를 읽는 법은 TAKES 에.
SUB = re.compile(r"(add|stage|commit|pull|rebase|merge|config|stash(?!@))(?![\w.=:/\\-])", re.I)
SUB_NAMES = frozenset(("add", "stage", "commit"))
# git 과 하위 명령 사이의 옵션 — 값을 띄어 받는 것(-C 폴더 · -c 이름=값 · --git-dir 폴더 …)과 낱말 하나짜리
GIT_VALUE_OPTS = frozenset(("-C", "-c"))
GIT_VALUE_LONG = frozenset(("--git-dir", "--work-tree", "--namespace", "--config-env", "--attr-source", "--super-prefix"))
GIT_FLAG = re.compile(r"--[\w-]+(?:=.*)?|-[pP]|-[Cc].+|--%")    # --no-pager · --git-dir=x · -p · 파워셸 --%
MAX_UNSURE = 4        # 한 조각에서 「확실하지 않음」으로 뒤쪽을 훑는 횟수(그 뒤로는 확실한 것만 본다 — 느려지지 않게)
SHORT_OPT = re.compile(r"-[A-Za-z]")                      # 짧은 옵션(묶음)으로 시작하는 낱말
SHORT_OPTS = re.compile(r"-[A-Za-z]+")                    # 낱말 전체가 짧은 옵션 묶음
ARG_SPLIT = re.compile(r"[\s<>\x01]+")                    # 인자 가르기 — 돌려 쓰기(> <)에 붙은 것도 뗀다 · 따옴표 안의 > < 자리(QUOTED_REDIR)도
# 돌려 쓰기 하나 — 앞의 번호(2> · 낱말에 붙은 숫자는 그 낱말이다: v2>out) · bash 의 이름 붙인 fd({fd}>x — bash 가 새 fd 를 잡아
# 변수 fd 에 넣고 git 에는 인자가 가지 않는다 · 2026-12-26 셋째 리뷰 D) · 표시(> >> <) · 돌려 쓰는 곳(파일 · &1 · $null).
# 넘긴 표시(bash \> · 파워셸 `>)는 글자다 — 걷지 않는다(셋째 리뷰 V1-quoted-gt · 따옴표 안의 > < 는 _skeleton 이 QUOTED_REDIR 로 바꾼다).
# 이것을 걷은 인자로도 한 번 더 본다(_args_take_all) — 돌려 쓰는 곳을 경로로 세면 「빼기 경로뿐」(git add ':!docs' 2>&1)을 놓친다
_REDIR_HEAD = r"(?:(?<!\S)(?:\d+|\{[A-Za-z_]\w*\})|&)?"
REDIRECT = {ps: re.compile(_REDIR_HEAD + r"(?<!" + esc + r")(?:>>?|<)[&|]?[ \t]*[^\s<>]*") for ps, esc in ((False, r"\\"), (True, "`"))}
QUOTED_REDIR = str.maketrans("<>", "\x01\x01")    # 따옴표 안의 > < 자리 — 돌려 쓰기가 아니다(ARG_SPLIT 은 거기서도 가른다)
# 옵션 뒤에 온 낱말이 이 가운데 하나면 그것이 하위 명령이다(뒤의 add · commit 은 인자 글자). 아니면 앞 옵션의 값일 수 있다.
GIT_COMMANDS = frozenset("""
    am annotate apply archive bisect blame branch bugreport bundle cat-file check-attr check-ignore check-mailmap
    check-ref-format checkout checkout-index cherry cherry-pick citool clean clone column commit-graph commit-tree
    config count-objects credential describe diagnose diff diff-files diff-index diff-tree difftool fast-export
    fast-import fetch filter-branch filter-repo flow fmt-merge-msg for-each-ref for-each-repo format-patch fsck gc
    grep gui hash-object help hook init interpret-trailers lfs log ls-files ls-remote ls-tree maintenance merge
    merge-base merge-file merge-tree mergetool mv name-rev notes pack-refs prune pull push range-diff read-tree
    rebase reflog refs remote repack replace replay request-pull rerere reset restore rev-list rev-parse revert rm
    send-email shortlog show show-branch show-ref sparse-checkout stash status stripspace submodule subtree svn
    switch symbolic-ref tag update-index update-ref var verify-commit verify-tag version whatchanged worktree
    write-tree""".split())

# 경로 자리에 오면 「전부」인 것: .  ./  ..  ../..  *  ./*  **  **/*  *.*  :/  :/.  :(top)
# 점 묶음 사이에는 빗금이 꼭 있어야 한다 — 그래야 한 가지로만 읽힌다(점 5000개 · ../ 2000개에도 금방 끝난다).
# :(top) 의 닫는 괄호는 없어도 된다 — _clean 이 낱말 끝의 ) 를 떼어 「:(top」 으로 온다.
ALL_PATH = re.compile(
    r"^(?:(?:\.{1,2}[\\/]+)*\.{1,2}[\\/]*"
    r"|(?:\.{1,2}[\\/]+)*\*{1,2}(?:[\\/]+\*{1,2})?"
    r"|\*\.\*"
    r"|:(?:/|\(top\)?)[.*]?)$")
# 빼기 경로 — :!docs · :^docs · :/!docs · :(exclude)docs · :(top,exclude)docs. 경로가 이것뿐이면 「그 나머지 전부」다.
EXCLUDE_PATH = re.compile(r":(?:/?[!^]|\((?:\w+,)*exclude\b)", re.I)
# git add 의 긴 옵션은 겹치지 않는 앞머리만 적어도 받는다(--al · --upd · --no-ignore-rem)
ADD_ALL_LONG = ("--all", "--update", "--no-ignore-removal")

# --pathspec-from-file 도 값을 받지만 _commit_takes_all 이 먼저 막는다(2026-12-27 친구 결정 — 목록의 파일을 모두 커밋한다)
COMMIT_VALUE_LONG = {"--message", "--file", "--author", "--date", "--reuse-message", "--reedit-message",
                     "--fixup", "--squash", "--template", "--cleanup", "--trailer"}

# git stash 의 하위 명령 가운데 치우지 않는 것(pop · apply 는 경로를 준 push 의 짝이다 · 2.52 의 export · import 도 — 2.52 로 잼:
# 작업 트리 · 색인 그대로). git 은 하위 명령 이름을 줄여 받지 않는다
# (git stash li 는 거절 — 2.52 로 잼). push 의 긴 옵션은 겹치지 않는 앞부분만 적어도 받는다(--m = --message · --pathspec-fr =
# --pathspec-from-file — 2.52 로 잼 · s 로 시작하는 긴 옵션은 --staged 뿐이다 — 2.52 의 git stash push -h). 겹치는 앞부분
# (--pathspec-f — 2.52 로 잼: 거절 · --p 도 --patch 와 겹친다)은 막아도 해가 없다. -U · --unified · --inter-hunk-context 도 값을
# 받지만 모른 채 둔다(값 자리의 -- 는 git 이 숫자가 아니라고 거절한다 — 2.52 로 잼: push -U -- a.md 는 rc 129 · 안 치움)
STASH_KEEP = frozenset(("list", "show", "pop", "apply", "drop", "clear", "branch", "create", "store", "export", "import"))
STASH_STAGED = "--staged"
FROM_FILE = "--pathspec-from-file"   # stash push · add · stage · commit 이 받는다(목록 파일 · 표준 입력의 경로 — 무엇을 담는지 안 보인다)
STASH_MESSAGE = "--message"

# ── autostash ─────────────────────────────────────────────────────────────────────────
# pull · rebase · merge 의 --autostash 는 겹치지 않는 앞부분만 적어도 받는다(git 2.52 로 잼: pull · merge 는 --au 부터,
# rebase 는 --autost 부터 — rebase 의 --au … --autos 는 --autosquash 와 겹쳐 git 이 거절한다). 셋 다 --au 부터 막는다
# (거절되는 꼴은 막아도 해가 없다). --autostash=값 은 git 이 거절한다. --no-autostash 와 그 줄인 꼴은 지나간다.
STASH_OPT = "--autostash"
STASH_KEYS = frozenset(("rebase.autostash", "merge.autostash", "pull.autostash"))   # git help --config(2.52) · 대소문자 무관
STASH_TEXT = re.compile(r"autostash", re.I)
# 끄는 값(git 2.52 로 잼 — 빈 값도 끈다). $false 는 파워셸이 False 로, bash 가 (보통) 빈 값으로 넘긴다 — 어느 쪽이든 끈다.
# 그 밖의 값(true · yes · on · 1 · 2 · 1k · 변수 · 치환 · 접힌 따옴표 글)은 켜는 것으로 읽는다(모르면 막는다)
STASH_OFF = frozenset(("false", "no", "off", "0", "", "$false"))
# 줄에 stash 낱말이 있을 수 있는가 — 따옴표 · 넘긴 글자가 사이에 끼어도(st\ash · s''tash · 'stash' · 파워셸 st`ash).
# 없으면(ADD_LETTERS 도 없으면) 접은 따옴표 글에 변수 표시를 남기지 않는다(_fold · _judge)
STASH_LETTERS = re.compile(r"s[\\`'\"]*t[\\`'\"]*a[\\`'\"]*s[\\`'\"]*h", re.I)
# 줄에 add · stage 낱말이 있을 수 있는가(사이에 낀 따옴표 · 넘긴 글자도) — 있으면 접은 따옴표 글에도 변수 표시를 남긴다
# (git add "$(pwd)" · "./$(basename "$f")" — 2026-12-27 · _fold · _judge)
ADD_LETTERS = re.compile(r"a[\\`'\"]*d[\\`'\"]*d|s[\\`'\"]*t[\\`'\"]*a[\\`'\"]*g[\\`'\"]*e", re.I)
# commit 낱말 — 있으면 커밋 글 밖의 따옴표 글에 변수 · 치환이 들 때만 표시를 남긴다(git commit -m x -- "$(pwd)" · 2026-12-27
# 친구 결정 · _commit_quote_var — 커밋 글뿐인 heredoc 줄은 옛 판처럼 사본이 겹쳐 한 번만 훑는다: 늘 남기면 Bash 도구의
# pwsh … heredoc 여는 꼴 20만 자가 두 배쯤 느려졌다)
COMMIT_LETTERS = re.compile(r"c[\\`'\"]*o[\\`'\"]*m[\\`'\"]*m[\\`'\"]*i[\\`'\"]*t", re.I)
STASH = "autostash"       # _git_step 이 돌려주는 표시 — git 과 하위 명령 사이의 -c · --config-env 가 autostash 를 켠다
# git config 의 값을 띄어 받는 옵션(git config -h · set -h · 2.52 — --value 는 새 꼴, --default 는 읽기) — 그 값은 건너뛴다
# (--comment --get 키 값 은 설정이다 · 2.52 로 잼). 긴 것은 겹치지 않는 앞부분만 적어도 받는다(--co = --comment · set 의
# --v = --value — 2.52 로 잼). 겹쳐 git 이 거절하는 앞부분(--f: --file · --fixed-value · --b: --blob · --bool …)은 어느 쪽으로
# 읽어도 해가 없다. --bool · --int · --fixed-value 같은 것은 값을 받지 않는다 — 여기에 넣으면 키를 값으로 삼킨다
CONFIG_VALUE_SHORT = frozenset(("-f", "-t"))
CONFIG_VALUE_LONG = ("--file", "--blob", "--type", "--value", "--comment", "--default")
CONFIG_READS = ("--get", "--unset")       # 키 · 값틀을 받는 읽기 · 지우기(앞머리 — --get-all · --get-regexp · --unset-all 도)
# 새 꼴의 하위 명령(git config -h · 2.52) — 맨 앞에 와야 새 꼴이다(git config --global set … 은 키 set 으로 읽혀 거절된다).
# 적는 것은 set 뿐이다(rename-section 은 머리말 「못 보는 것」)
CONFIG_SUBS = frozenset(("list", "get", "set", "unset", "rename-section", "remove-section", "edit"))
# 접는 따옴표 글의 앞머리가 설정 키= 이면 그것은 남긴다(-c "rebase.autostash= 1" — _fold). 글자 · 숫자 · - 와 점만 —
# 셸에 뜻이 있는 글자가 접힌 글 밖으로 나오지 않게. 점으로 나뉜 마디라 되짚기가 커지지 않는다. 점 없는 이름= 도 남긴다 —
# 따옴표가 키 가운데서 열린 꼴(rebase."instructionFormat=%s %an" · rebase."autostash= 1")의 키 나머지다
CONFIG_HEAD = re.compile(r"[A-Za-z][A-Za-z0-9-]*(?:\.[A-Za-z0-9-]+)*=")

# ── 글과 명령 가르기 ────────────────────────────────────────────────────────────────────
LINE_JOIN = re.compile(r"[\\`]\r?\n")                     # 줄 잇기(bash 역빗금 · 파워셸 백틱)
# 한 줄 안의 따옴표 글. 큰따옴표는 닫히지 않은 것도 줄 끝까지 한 번에 읽는다(close 가 비면 글이 아니다) —
# 닫히지 않은 따옴표 뒤의 \" 마다 처음부터 다시 훑지 않게(제곱으로 느려지던 자리). 읽는 법은 _quoted 에.
# 큰따옴표 글의 넘김 글자는 bash 가 역빗금, 파워셸이 백틱이다 — 그래서 둘을 두고 QUOTED[파워셸인가] 로 고른다.
# 따옴표 밖의 넘긴 글자(esc — \" · \' · \\)는 먼저 건너뛴다. 넘긴 따옴표는 따옴표 글을 열지 않는다(echo \"hi\" · 'a'\''b') —
# 건너뛰지 않으면 그 뒤의 따옴표 짝이 하나씩 밀려, 진짜 명령이 글이 되고 글이 명령이 된다.
_SQ = r"'[^'\n]*'"
_ESC = {False: r"(?P<esc>\\.)|", True: r"(?P<esc>`.)|"}
QUOTED = {False: re.compile(_ESC[False] + _SQ + r'''|"(?:[^"\\\n]|\\.)*(?P<close>"?)'''),
          True: re.compile(_ESC[True] + _SQ + r'''|"(?:[^"`\n]|`.)*(?P<close>"?)''')}
SQUOTED = {False: re.compile(_ESC[False] + _SQ), True: re.compile(_ESC[True] + _SQ)}
# 여러 줄에 걸친 따옴표 글까지 — 글 처음부터 짝을 맞춘다(_fold_all). 닫히지 않은 큰따옴표는 글 끝까지 한 번에 읽는다.
# 작은따옴표는 낱말에 붙은 것을 치지 않는다 — 앞이 글자면 여는 따옴표가 아니고(주석 · heredoc 본문의 아포스트로피 don't),
# 뒤가 글자면 닫는 따옴표가 아니다(그것은 뒷줄 글의 여는 따옴표다). 치면 앞줄의 짝 없는 ' 가 뒷줄의 여는 ' 와 짝지어져
# 그 글이 밖으로 나온다(# quote char is ' 다음 줄의 -m '… git add -A 금지').
_SQ_ANY = r"(?<!\w)'[^']*'(?!\w)"
ANY_QUOTED = {False: re.compile(_ESC[False] + _SQ_ANY + r'''|"(?:[^"\\]|\\.)*(?P<close>"?)''', re.S),
              True: re.compile(_ESC[True] + _SQ_ANY + r'''|"(?:[^"`]|`.)*(?P<close>"?)''', re.S)}
# 커밋 글 두 꼴 — cat 이 읽는 heredoc(따옴표 친 표지) · 파워셸 here-string. 글일 뿐이다.
# 옵션은 묶어 써도 된다(-qm · -sm · -am — 가린 뒤에도 옵션은 남으므로 -am 의 a 는 그대로 본다).
# 옵션과 글 사이에는 빈칸 · 줄 잇기가 올 수 있다(가리기를 줄 잇기보다 먼저 하므로 여기서 받아 준다).
_MSG_OPT = r"(?:-[A-Za-z]*m|--message)"
_MSG_GAP = r"(?:=|(?:\s|[\\`]\r?\n)*)"
_TAG = r"[\w-]+"
HEREDOC_OPEN = re.compile(
    r"(?P<opt>" + _MSG_OPT + _MSG_GAP + r""")"\$\(\s*cat\s+<<-?\s*(?P<q>['"])(?P<tag>""" + _TAG + r""")(?P=q)[ \t]*\r?\n""")
HEREDOC_END = re.compile(r"\r?(?P<nl>\n)[ \t]*(?P<tag>" + _TAG + r""")\s*\)\"""")    # 표지 줄 + )"
HERESTRING_OPEN = re.compile(r"(?P<opt>" + _MSG_OPT + _MSG_GAP + r")@'\r?\n")
# 여러 줄 따옴표 커밋 글(-m "…" · -m '…' · 파워셸 -m @"…"@) — 가리지는 않고, 접은 사본을 한 번 더 훑는다(_fold_msgs)
_FOLD_OPT = r"(?P<opt>(?<![\w-])(?:-[A-Za-z]*m|--message)(?:=|[ \t]*))"
MSG_QUOTED = {False: re.compile(_FOLD_OPT + r"""(?:"(?:[^"\\]|\\.)*"|'[^']*')""", re.S),
              True: re.compile(_FOLD_OPT + r"""(?:"(?:[^"`]|`.)*"|'[^']*')""", re.S)}
PS_HERE_OPEN = re.compile(_FOLD_OPT + r"""@"\r?\n""")
# 글을 명령으로 돌리는 것 — 하나라도 있으면 따옴표 안도 명령으로 본다
RUNS_TEXT = re.compile(
    r"(?<![\w.-])(?:(?:git-)?bash|sh|zsh|dash|ksh|csh|tcsh|fish|eval|cmd|powershell|pwsh|iex|invoke-expression"
    r"|invoke-command|icm|ssh|wsl|su|sudo|xargs|watch|foreach)(?:\.exe)?(?![\w.-])|--?exec\b"
    r"|\$(?:env:)?\{?(?:SHELL|ComSpec)\b\}?|%COMSPEC%", re.I)
# 아래 둘은 낱말 rebase(REBASE_WORD)가 함께 있을 때만 본다 — git rebase -x <명령> · 묶은 -ix, 그리고 git 이 --exec 의 줄인 꼴로
# 받는 --ex · --exe(2.52 로 잼 · 한 빼기 -ex 는 아니다 — set -ex · bash -ex 와 겹친다 · --e 는 --edit-todo · --empty 와 겹쳐 git 이
# 거절한다). --ex · --exe 를 RUNS_TEXT 에 경계 없이 두었던 판(4a1aaebd)은 mytool --ex a.txt && echo "…" 의 글까지 명령으로 읽었다
REBASE_X = re.compile(r"(?<![\w.-])-[A-Za-z]*x(?![\w.-])")
REBASE_EX = re.compile(r"(?<![\w.-])--exe?(?![\w.-])", re.I)     # --exe-name · --ex-dir · build--exe.log 는 아니다
REBASE_WORD = re.compile(r"(?<![\w.-])rebase(?![\w.-])", re.I)
WORD_EDGE = frozenset(";&|<>(){}")        # 빈칸과 함께 낱말을 끊는 글자 — 그 옆의 빈 따옴표는 홀로 선 것이다(_requote)
BARE_CR = re.compile(r"\r(?!\n)")         # 따로 쓴 CR — 파워셸은 거기서 문장을 끝낸다(_cr_breaks)
# 파워셸 방식의 한 줄 따옴표 글 · 주석(_ps_spans) — 넘긴 글자 · 따옴표 글 · 낱말 첫머리의 # · <#. 첫머리는 글 맨 앞 · 빈칸 ·
# ; | & ( ) { } · 닫는 따옴표 뒤다(5.1 로 잼: Write-Output 'a'#b 의 #b 는 주석 · a#b · a<#b#>c 는 글자). 훅이 아는 것만이다 —
# 5.1 은 = , ] + ! += -and 같은 연산자 뒤와 블록 주석 끝 #> 바로 뒤의 # 도 주석으로 읽는다(머리말 「못 보는 것」 · [한계] 틈1 —
# #> 바로 뒤의 것은 덩이 주석을 걷은 사본이 본다 · _judge_once ⓪-2)
PS_SCAN = re.compile(_ESC[True] + _SQ + r'''|"(?:[^"`\n]|`.)*(?P<close>"?)|(?:^|(?<=[\s;|&(){}\x27\x22]))(?P<cmt><?#)''')
LINE_END = re.compile(r"[\r\n]")
# 따옴표 밖의 넘긴 글자 — bash 는 \X 를, 파워셸은 `X 를 X 로 넘긴다(앞의 넘김 글자가 짝수 개일 때 · _requote 의 glue).
# X 가 글자 · 숫자 · - 일 때만 벗긴다 — 점 · 별표는 [한계] 그대로(git add \. · grep \.). 파워셸의 `n · `t 같은 제어 글자도
# 글자로 읽는다(더 막을 뿐이다). 앞이 넘김 글자인 자리에서는 시작하지 않으므로 넘김 글자가 이어져도 한 번 훑는다
UNESC = {False: re.compile(r"(?<!\\)((?:\\\\)*)\\([A-Za-z0-9-])"), True: re.compile(r"(?<!`)((?:``)*)`([A-Za-z0-9-])")}
# 파워셸 5.1 이 따옴표로 읽는 굽은 따옴표(‘ ’ ‚ ‛ · “ ” „) — 파워셸 방식으로 읽을 때만 ASCII 따옴표로 바꾼다(verdict ·
# bash 에서는 글자다: Bash 도구의 git add “-A” 는 그 이름의 경로)
SMART_QUOTES = str.maketrans("\u2018\u2019\u201a\u201b\u201c\u201d\u201e", "''''\"\"\"")
RUNNER = " eval "                         # 따옴표 글이 통째로 그런 것의 이름일 때 그 자리에 남기는 표시(_runner_or_text)
PS_MARK = " pwsh "                        # 그 이름이 powershell · pwsh 일 때(_judge 가 줄의 실행기로 찾는다 — ps_line)
ESCAPED_DQ = {False: '\\"', True: '`"'}   # 큰따옴표 글 안의 넘긴 큰따옴표 — 그 글을 넘겨받은 셸에게는 그냥 큰따옴표다
RISKY_IN_QUOTES = re.compile(r"[;&|`]|\$\(")
PS_RUNNER = re.compile(r"(?<![\w.-])(?:powershell|pwsh)(?:\.exe)?(?![\w.-])", re.I)   # 글을 파워셸 방식으로 돌리는 실행기(_judge 의 ps_line)
QUOTED_GIT = re.compile(r"(?:^|[\\/])git(?:\.exe)?$", re.I)   # "C:\Program Files\Git\bin\git.exe"
QUOTED_SUPABASE = re.compile(r"(?:^|[\\/])supabase(?:\.exe|\.cmd|\.ps1)?$", re.I)
TEXT = '"_"'                              # 글이 있던 자리 — 낱말 하나로 남긴다(-m 의 값 자리가 밀리지 않게)
# 접는 글의 앞머리가 뜻을 가질 때 남기는 것(_skeleton) — 통째로 "_" 로 접으면 빼기 경로가 보통 경로로, 옵션이 경로나 하위 명령으로 읽힌다
EXCLUDED = ":!_"                          # 빼기 경로였다(':!a b.txt' · ':(exclude)a b' — 이것뿐이면 그 나머지 전부를 담는다)
OPT_HEAD = re.compile(r"--?[A-Za-z][\w-]*")       # 옵션 이름("-am 글" 의 -am · "--git-dir=my repo/.git" 의 --git-dir)
# 주석 — 줄 맨 앞이나 빈칸 뒤의 # 에서 시작한다(a#b · ${#a} · "#" 는 아니다)
COMMENT_AT = re.compile(r"(?<![^ \t])#")
# 주석 글에 이것이 있으면 거기까지는 걷지 않는다 — 여러 줄 따옴표 글의 끝 줄(닫는 따옴표 뒤에 진짜 명령이 온다) ·
# 명령 치환 · 파워셸 덩이 주석 <# … #> 의 끝일 수 있다
COMMENT_UNSURE = re.compile(r"""['"`]|\$\(|#>""")
# 큰따옴표 글 안의 명령 치환을 따로 읽을 때(_open_subs) — 괄호 짝을 세는 자리와, 느려지지 않게 묶는 수
SUB_EDGE = re.compile(r"\$\(|[()]")
# 치환의 끝을 찾을 때(_sub_end) 건너뛸 것(넘긴 글자 · 따옴표 글 — 닫힌 것만)과 셀 것(괄호). QUOTED 와 같은 방식으로 읽는다
SUB_TOKEN = {False: re.compile(_ESC[False] + _SQ + r'''|"(?:[^"\\\n]|\\.)*"|\$\(|[()]'''),
             True: re.compile(_ESC[True] + _SQ + r'''|"(?:[^"`\n]|`.)*"|\$\(|[()]''')}
SUB_MAX = 4000        # 치환 하나에서 읽는 글자 수(닫는 괄호를 못 찾으면 여기까지)
SUB_COUNT = 32        # 한 번 읽을 때 살펴보는 치환 수(앞에서부터)
SUB_TOTAL = 16000     # 한 번 읽을 때 따로 읽는 글자 수의 합(같은 치환은 한 번만 읽는다)


LINE_JOIN_STRICT = {False: re.compile(r"(?<!\\)((?:\\\\)*)\\\r?\n|()`\r?\n"), True: re.compile(r"()`\r?\n")}
BS_NL = {True: re.compile(r"\\\r?\n"), False: re.compile(r"(?<!\\)(?:\\\\)+\r?\n")}


PS_ALL_STREAMS = re.compile(r"(?<![^\s;|&(){}])\*(?=>)")


def _no_all_streams(cmd: str) -> str:
    if "*>" not in cmd:
        return cmd
    out, last = [], 0
    for a, b in _quoted(cmd, True):
        out.append(PS_ALL_STREAMS.sub("", cmd[last:a]))
        out.append(cmd[a:b])
        last = b
    out.append(PS_ALL_STREAMS.sub("", cmd[last:]))
    return "".join(out)


def _ps_text(cmd: str) -> str:
    """파워셸 방식으로 읽을 글 — 굽은 따옴표를 ASCII 따옴표로(SMART_QUOTES) 바꾸고 *> 의 * 를 걷는다(_no_all_streams)."""
    return _no_all_streams(cmd.translate(SMART_QUOTES))


OWN_EDGE = re.compile(r'[\\`].|["(){}]', re.S)
PS_EDGE = re.compile(r'`.|["(){}]', re.S)          # 파워셸 방식 — 넘김 글자는 백틱뿐이다(\( 는 글자 \ 뒤의 괄호 식)
PCT_VAR = re.compile(r"%[^%\r\n]+%")                 # 파워셸 --% 뒤 글의 cmd 식 환경 변수(%F% · %ProgramFiles(x86)% · %A B%)
BLOCK_NEXT = re.compile(r"\s*(?:else|elseif|catch|finally|while|until)(?![\w-])", re.I)
MAX_CHAIN = 8


def _paren_open(before: str) -> bool:
    depth, quoted = 0, False
    for m in OWN_EDGE.finditer(before):
        ch = m.group()
        if ch == '"':
            quoted = not quoted
        elif quoted or len(ch) > 1:
            continue
        elif ch == "(":
            depth += 1
        elif ch == ")" and depth:
            depth -= 1
    return depth > 0


def _own_end(before: str, args: str):
    inner, quoted = 0, False
    for m in OWN_EDGE.finditer(args):
        ch = m.group()
        if ch == '"':
            quoted = not quoted
        elif quoted or len(ch) > 1:
            continue
        elif ch in "({":
            inner += 1
        elif inner:
            inner -= 1
        elif ch == "}":
            return m.start() if BLOCK_NEXT.match(args, m.end()) else None
        else:
            return m.start() if _paren_open(before) else None
    return None


def _no_block_comments(text: str) -> str:
    """파워셸 덩이 주석 <# … #> 을 빈칸으로 바꾼 사본 — 닫힌 것만(#> 가 없으면 그 뒤는 그대로 · 한 번 훑는다 — 정규식
    <#.*?#> 는 닫히지 않은 <# 가 많으면 제곱으로 늘어 10만 개에 40초였다 · 시험 [속도]). 따옴표 안의 "<#" 도 걷는다 — 더 읽는
    사본일 뿐이라(_judge_once ⓪-2) 걷지 않은 줄도 그대로 읽는다."""
    out, pos = [], 0
    while True:
        a = text.find("<#", pos)
        b = text.find("#>", a + 2) if a >= 0 else -1
        if b < 0:
            break
        out += [text[pos:a], " "]
        pos = b + 2
    out.append(text[pos:])
    return "".join(out)


def _fold_parens(text: str, mark: bool = False) -> str:
    """따옴표 밖의 ( … ) 를 낱말 하나(TEXT)로 접는다. mark — 파워셸 방식으로 add · stage · stash 의 인자를 읽을 때다: 낱말 첫머리의
    괄호 식은 치환이라(git add (git diff --name-only) 는 -u · (pwd) 는 전부 · a.md (pwd) · (,'.') — 2026-12-27 검증 RS-1) 변수
    표시($"_")로 남기고, 넘김 글자는 백틱만이다(PS_EDGE). 낱말 가운데의 괄호(글의 「담기(변수 없음)」)는 접기만 한다 — 앞머리가
    . · ./ · :/ 인 꼴(.($null))은 괄호에서 끊은 조각이 본다(_goes_on). 낱말 첫머리에서 열려 닫히지 않은 괄호 식도 치환이다 —
    조각이 그 안의 | 에서 끊겼다(git add (git status -s | % Substring 3) · 진짜는 전부 · RS-1)."""
    out, depth, start, last, quoted, head = [], 0, 0, 0, False, False
    for m in (PS_EDGE if mark else OWN_EDGE).finditer(text):
        ch = m.group()
        if ch == '"':
            quoted = not quoted
        elif quoted or len(ch) > 1 or ch in "{}":
            continue
        elif ch == "(":
            if depth == 0:
                start = m.start()
                # \ 는 파워셸의 넘김 글자가 아니다(\(pwd) 는 \ 와 괄호 식). 유니코드 빈칸(NBSP · U+3000 · U+2003 · FF · VT)도
                # 파워셸은 낱말 사이로 읽는다(12-27 둘째 검증 PS-2 · 5.1 로 잼 — 진짜는 전부)
                head = not start or text[start - 1].isspace() or text[start - 1] in ",\\"
            depth += 1
        elif depth:
            depth -= 1
            if depth == 0:
                out.append(text[last:start])
                out.append("$" + TEXT if mark and head else TEXT)
                last = m.end()
    if mark and depth and head:
        out.append(text[last:start])
        last = len(text)
        out.append("$" + TEXT)
    out.append(text[last:])
    return "".join(out)


REDIR_WORD = re.compile(r"(?:\d+|\{[A-Za-z_]\w*\}|&)?(?:>>?|<)[&|]?(.*)")     # {fd}>x — bash 의 이름 붙인 fd(셋째 리뷰 D)


def _clean(tok: str) -> str:
    return tok.strip("'\"").rstrip(")}`").strip("'\"")


def _only_excludes(paths) -> bool:
    return bool(paths) and all(EXCLUDE_PATH.match(p) for p in paths)


def _add_takes_all(tokens, ps: bool = False, var: bool = True) -> bool:
    """git add · stage 의 인자가 통째로 담는 꼴인가 — -A · --all · -u · --update(줄인 꼴 · 묶음도) · 「전부」 경로(ALL_PATH) ·
    빼기 경로뿐 · 변수 · 치환이 든 경로(2026-12-27 친구 결정 — _stash_takes_all 과 같은 규칙: 어디에 들었든 · 비면 ./ · :/ ·
    docs/ 가 되고 $(git diff --name-only) 는 -u 와 같다 · 경로는 글자로). 옵션 이름 자리의 변수도(--$X 는 --all 일 수 있다 —
    값 자리 --chmod=$M 은 아니다 · 2026-12-27 검증 R2). --pathspec-from-file(줄인 꼴도 — 2.52 는 --pathspec-fr 부터 받고 더 짧은
    꼴은 --pathspec-file-nul 과 겹쳐 거절한다)은 목록 파일 · 표준 입력의 경로를 모두 담는다(= -u 일 수 있다 · 2026-12-27 친구
    결정). ps — 파워셸 방식으로 읽는가(@ 로 시작하는 낱말도 변수 · --% 뒤의 %F% ·
    None 은 bash 방식). var — 경로의 변수 · 치환을 보는가(돌려 쓰기를 걷지 않은 사본만 보지 않는다 · 주석이 있을지 모르는
    사본도 본다 — _args_take_all · AV-14)."""
    if ps and var and _stop_parsing_var(tokens):
        return True
    opts, paths = True, []
    for t in tokens:
        if opts and t == "--":
            opts = False
        elif opts and t.startswith("--"):
            if var and _has_var(t.partition("=")[0], ps):
                return True
            if len(t) > 2 and any(f.startswith(t) for f in ADD_ALL_LONG):
                return True
            name = t.partition("=")[0].rstrip("_")    # 접어 싼 "--pathspec-from-file=my list.txt" 는 --pathspec-from-file_ 로 온다(_fold)
            if len(name) > 2 and FROM_FILE.startswith(name):
                return True               # 목록 파일 · 표준 입력으로 받는 경로 — 무엇을 담는지 안 보인다(2026-12-27 친구 결정)
        elif opts and SHORT_OPTS.fullmatch(t):
            if "A" in t or "u" in t:      # 묶어 쓴 것도(-Av · -nu) — git add 의 짧은 옵션은 값을 받지 않는다
                return True
        elif t[:1] in ".*:" and ALL_PATH.match(t):
            return True
        elif t:
            paths.append(t)
    if var and any(_has_var(p, ps) for p in paths):
        return True                       # 변수 · 치환이 든 경로 — 비면 ./ · :/ · docs/ 다(경로는 글자로 · 2026-12-27)
    return _only_excludes(paths)


def _commit_takes_all(tokens, ps: bool = False, var: bool = True) -> bool:
    """git commit 의 인자가 남의 것까지 담는 꼴인가 — -a(-am) · --all · 「전부」 경로(ALL_PATH) · 빼기 경로뿐 · 변수 · 치환이 든 경로
    (2026-12-27 친구 결정 — add 와 같은 규칙: git commit -m x -- ./$F 는 F 가 비면 담지 않은 고침까지 추적 파일을 모두 커밋한다 ·
    2.52 로 잼 · 경로는 글자로) · 옵션 이름 자리의 변수(--$X 는 --all 일 수 있다 · -$X 는 경로로 읽혀 막힌다). 값을 받는 옵션의
    값(커밋 글 -m · -F 파일 · --author · --date · --trailer · -C …)은 경로가 아니라 건너뛴다 — 커밋 글의 $ 는 지나간다. ps · var 은
    _add_takes_all 과 같다. --pathspec-from-file(줄인 꼴도 — 2.52 는 --pathspec-fr 부터 받고 더 짧은 꼴은 --patch ·
    --pathspec-file-nul 과 겹쳐 거절한다)은 목록 파일 · 표준 입력의 파일을 모두 커밋한다(2026-12-27 친구 결정 — add 와 같다 ·
    --no-pathspec-from-file 은 목록을 쓰지 않으니 지나간다)."""
    if ps and var and _stop_parsing_var(tokens):
        return True
    opts, skip, paths = True, False, []
    for t in tokens:
        if skip:                          # 앞 옵션의 값(커밋 글 등)
            skip = False
        elif opts and t == "--":
            opts = False
        elif opts and t.startswith("--"):
            if t == "--all":              # 줄여 쓴 --al 은 --allow-empty 와 겹쳐 git 이 받지 않는다
                return True
            if var and _has_var(t.partition("=")[0], ps):
                return True               # 옵션 이름 자리의 변수(--$X 는 --all 일 수 있다 · 2026-12-27)
            name = t.partition("=")[0].rstrip("_")    # 접어 싼 "--pathspec-from-file=my list.txt" 는 --pathspec-from-file_ 로 온다(_fold)
            if len(name) > 2 and FROM_FILE.startswith(name):
                return True               # 목록 파일 · 표준 입력의 파일을 모두 커밋한다(2.52 로 잼 · 2026-12-27 친구 결정)
            # 값을 띄어 받는 긴 옵션 — 줄여 쓴 것도(--mess "글"). 값이 -a 로 시작하는 글이어도 옵션으로 읽지 않게
            skip = any(f.startswith(t) for f in COMMIT_VALUE_LONG)
        elif opts and SHORT_OPT.match(t):
            for i, ch in enumerate(t[1:], 1):
                if ch == "a":
                    return True
                if ch in "mFCct":         # 값을 받는다 — 붙여 썼으면 나머지가 값, 아니면 다음 낱말이 값
                    skip = i == len(t) - 1
                    break
                if ch in "uS":            # 값을 붙여 쓸 수 있다(-uno · -S<키>)
                    break
        elif t[:1] in ".*:" and ALL_PATH.match(t):
            return True
        elif t:
            paths.append(t)
    if var and any(_has_var(p, ps) for p in paths):
        return True                       # 변수 · 치환이 든 경로 — 비면 ./ 가 되어 추적 파일을 모두 커밋한다(경로는 글자로 · 2026-12-27)
    return _only_excludes(paths)


def _maybe_empty(t: str, ps: bool) -> bool:
    """변수 · 치환으로 시작하는 낱말인가 — 비어 펼쳐질 수 있다($X · $(…) · 접힌 "$(…)" — _fold · 백틱 · 파워셸 방식에서는 @(…) ·
    @배열도 — bash 의 @files 는 글자다 · 파워셸 방식에서는 앞머리 쉼표를 떼고 본다 — _has_var)."""
    if ps:
        t = t.lstrip(",")
    return t[:1] in ("$", "`") or (ps and t[:1] == "@")


def _has_var(t: str, ps: bool) -> bool:
    """변수 · 치환이 든 낱말인가 — 어디에 들었든(./$F · :/$F · docs/$F 는 비면 ./ · :/ · docs/ 다 · 접힌 "./$F b" 는 $"_" — _fold).
    @ 는 파워셸 방식에서 낱말 첫머리일 때만 변수다(file@2x.png 는 글자). 백틱은 파워셸에서 넘김 글자지만 그대로 변수로 친다
    (`. 은 . 이다 · 벗겨 읽던 판은 `.(pwd) 를 지나보냈다 — 12-27 셋째 검증 R1). 파워셸 방식에서는 앞머리 쉼표(단항 배열)를 떼고
    본다 — 5.1 은 ,@(pwd) · '',@(pwd) 의 원소를 따로 넘긴다(PS-1 · 전부를 담는다). 쉼표 뒤의 -A · . 은 아직 못 본다(머리말
    「못 보는 것」). --% 뒤의 %F% 는 _stop_parsing_var."""
    if ps:
        t = t.lstrip(",")
    return "$" in t or "`" in t or (ps and t[:1] == "@")


def _stop_parsing_var(tokens) -> bool:
    """파워셸 --%(따옴표로 싼 '--%' · "--%" 도 — 5.1 로 잼) 뒤의 글에 cmd 식 %이름% 이 있는가 — 그 뒤는 cmd 처럼 환경 변수를
    펼친다(git add --% %F% · 12-27 둘째 검증 PS-4 · 이름에 빈칸이 든 %A B% 도 — 낱말을 이어 붙여 본다 · 셋째 검증 PS-GAP2).
    --% 가 없으면 %…% 는 글자다(5.1 은 docs/%EC%A0%9C.md · 'a%20b.md' 를 그대로 넘긴다 — 늘 보던 판은 해 없이 막았다 · 셋째
    검증 FB1)."""
    return "--%" in tokens and PCT_VAR.search(" ".join(tokens[tokens.index("--%") + 1:])) is not None


def _stash_takes_all(tokens, ps: bool = False, var: bool = True) -> bool:
    """git stash 의 인자가 경로 없이 치우는 꼴인가(2026-12-26 친구 결정 — 공유 체크아웃에서 남이 담아 둔 고침까지 치운다).
    맨 git stash · 옵션으로 시작하는 꼴 · push 는 -- 뒤에 경로가 하나 이상 있어야 지나간다. -- 를 찾을 때 값을 받는 옵션의 값은
    건너뛴다(-m 글 · 묶음 끝의 m · 붙여 쓴 -kmx · --message 와 줄인 --m … — 그래서 -m -- a.md 는 막힌다 · 해가 없다). -- 없는 경로
    (push a.md)는 경로로 치지 않는다. 경로가 전부(ALL_PATH) · 빼기 경로뿐이거나 변수 · 치환이 든 경로가 하나라도 있으면(어디에
    들었든 — ./$F 는 비면 ./ 다 · 경로는 글자로) 막는다. -S · --staged(줄인 --s … · 묶음 안 m 앞의 S)는 경로를 무시하니 늘, --pathspec-from-file(줄인 꼴도)은 경로가 안 보여 막는다.
    save 는 경로를 받지 않으니 늘 막는다. 치우지 않는 하위 명령(STASH_KEEP — export · import 도)과 그 밖의 낱말(git 이 거절한다)은
    지나간다. ps — 파워셸 방식으로 읽는가(@ 로 시작하는 낱말도 변수다 — @배열 · @(…) · bash 의 @files 는 글자). var — 경로의
    변수 · 치환을 보는가(돌려 쓰기를 걷지 않은 사본은 보지 않는다 — 2>$null · > "$LOG" 의 대상은 경로가 아니다 · _args_take_all)."""
    tokens = [t for t in tokens if t]     # 걷힌 } ) 는 없는 것으로(빈 따옴표는 "_" 로 남는다 — 5.1 이 버리는 것은 _judge 의 버린 사본)
    if not tokens:
        return True                       # 맨 git stash
    if ps and var and _stop_parsing_var(tokens):
        return True                       # --% 뒤의 %F%(비면 맨 stash 일 수 있다)
    head = tokens[0].lower()
    if _maybe_empty(head, ps) or head == "save":
        return True                       # 첫 인자가 변수 · 치환이면 빈 값일 때 맨 git stash 다
    if head in STASH_KEEP or (head != "push" and head[:1] != "-"):
        return False
    skip, paths = False, None
    for t in (tokens[1:] if head == "push" else tokens):
        if skip:                          # 앞 옵션의 값(-m 글)
            skip = False
        elif paths is not None:
            paths.append(t)
        elif t == "--":
            paths = []
        elif t[:2] == "--":
            name, eq, _ = t.partition("=")
            if var and _has_var(name, ps):
                return True               # 옵션 이름 자리의 변수(--$X 는 --staged 일 수 있다 — 2026-12-27 검증 R2)
            if len(name) > 2 and (STASH_STAGED.startswith(name) or FROM_FILE.startswith(name)):
                return True
            skip = not eq and len(name) > 2 and STASH_MESSAGE.startswith(name)
        elif t[:1] == "-":
            for i, ch in enumerate(t[1:], 1):
                if ch == "S" or (var and ch in "$`"):   # -$X 는 -S 일 수 있다(2026-12-27 검증 R2 · m 뒤는 값이다)
                    return True
                if ch == "m":             # 값을 받는다 — 붙여 썼으면 나머지가 값(-mS 의 S 는 글), 아니면 다음 낱말이 값
                    skip = i == len(t) - 1
                    break
    if not paths:
        return True                       # -- 가 없거나 그 뒤에 경로가 없다
    if var and any(_has_var(p, ps) for p in paths):
        return True                       # 변수 · 치환이 든 경로 — 비면 ./ · :/ · docs/ · push -- 가 된다(경로는 글자로)
    return any(p[:1] in ".*:" and ALL_PATH.match(p) for p in paths) or _only_excludes(paths)


def _stash_opt(tokens) -> bool:
    """pull · rebase · merge 의 인자에 --autostash(줄인 --au … 도)가 있는가 — 어디에 있든(git 은 인자 뒤의 옵션도 받는다).
    -- 뒤는 옵션이 아니다. --no-autostash 와 함께 적어도 막는다(뒤 것이 이기지만 단순하게)."""
    for t in tokens:
        if t == "--":
            return False
        if len(t) > 3 and STASH_OPT.startswith(t):
            return True
    return False


def _stash_on(value: str) -> bool:
    return _clean(value).lower() not in STASH_OFF


def _config_value_opt(t: str) -> bool:
    """t 가 값을 띄어 받는 git config 옵션인가 — -f · -t · 긴 것은 앞부분만 적어도(--co = --comment). = 가 붙으면 값도 붙었다."""
    if t in CONFIG_VALUE_SHORT:
        return True
    return len(t) > 2 and t[:2] == "--" and "=" not in t and any(o.startswith(t) for o in CONFIG_VALUE_LONG)


def _config_sets_stash(tokens) -> bool:
    """git config 의 인자가 autostash 키를 켜는 값으로 적는가 — git config [범위] <키> <값> · set … · --add · --replace-all ·
    --bool · --type 이 낀 꼴. git 은 첫 위치 인자(키 — 새 꼴은 맨 앞 하위 명령 다음의 키)에서 옵션 읽기를 멈춘다(2.52 로 잼).
    그 앞에서만 옵션을 읽는다 — 읽기 · 지우기(--get … · --unset …)면 아니고, 값을 띄어 받는 옵션은 그 값을 건너뛴다. 키부터는
    무엇이든 위치 인자다(<키> true --get · <키> -1 · <키> -2 --global — git 은 값 · 값틀로 읽어 적는다). 키 다음이 값이다 — 없으면
    읽기다(git config 키). 새 꼴은 set 만 적는다(get 키 · unset 키는 아니다). 값을 띄어 받는 옵션을 모르면 그 값을 키로 읽는다 —
    그래서 키 하나가 아니라 위치 인자에서 이웃한 둘(키 · 켜는 값)을 모두 본다(막는 쪽으로)."""
    pos, skip, opts = [], False, True
    for t in tokens:
        if skip:                          # 앞 옵션의 값(-f 파일 · --type bool · --comm 글)
            skip = False
        elif not opts or (pos and pos != ["set"]):
            pos.append(t)                 # 키부터는 위치 인자다(-1 · --get · --global 도)
        elif t == "--":
            opts = False
        elif t[:1] == "-" and len(t) > 1:
            if t.startswith(CONFIG_READS):
                return False
            skip = _config_value_opt(t)
        elif t:
            pos.append(t)
    if pos[:1] == ["set"]:
        pos = pos[1:]
    elif pos[:1] and pos[0] in CONFIG_SUBS:
        return False                      # 새 꼴의 읽기 · 지우기 · 목록 · 편집 · 절 다루기
    return any(p.lower() in STASH_KEYS and _stash_on(v) for p, v in zip(pos, pos[1:]))


def _stash_setting(words, i: int) -> bool:
    """words[i] 가 git 의 명령 줄 설정으로 autostash 를 켜는가 — -c <키>[=<값>](값 없이 키만 적으면 켜고 빈 값은 끈다) ·
    --config-env=<키>=<변수> · --config-env <키>=<변수>(변수 값은 모르니 키만 본다). 붙여 쓴 -c<키>=… 는 git 이 모르는 옵션이다.
    한 줄 안의 별칭 alias.<이름>=<값> 은 값에 autostash 낱말이 있으면 켜는 것으로 본다(--no-autostash 여도 — 단순하게 ·
    따옴표로 싼 키=값은 _fold 가 그 낱말을 표시로 남긴다)."""
    w = words[i]
    if w[:13].lower() == "--config-env=":
        value, plain = w[13:], False
    elif i + 1 < len(words) and (w == "-c" or w.lower() == "--config-env"):
        value, plain = words[i + 1], w == "-c"
    else:
        return False
    if TEXT in value:                     # 따옴표가 낱말 가운데서 열렸다(rebase."autostash= 1" — 접힌 글은 "_" 로 남는다)
        pre = _clean(value.split(TEXT, 1)[0]).lower()
        pre = pre[:-1] if pre.endswith("$") else pre   # 변수 표시($"_" — _fold)의 $ 는 뗀다(rebase."x $Y" 의 앞머리는 rebase. · 2026-12-27 검증 R1)
        if pre and any(k.startswith(pre) or pre.startswith(k + "=") for k in STASH_KEYS):
            return True                   # 그 앞까지가 autostash 키의 앞부분이다 — 값은 모른다(막는 쪽으로)
    key, eq, val = _clean(value).partition("=")
    key = key.lower()
    if key.startswith("alias."):
        return bool(STASH_TEXT.search(val))
    # 값 끝의 백틱은 파워셸에서 다음 글자(빈칸)를 넘겨 뒤 낱말과 잇는다(rebase.autostash=` 1 — 5.1 로 잼) — 값을 모르니 켠다
    return key in STASH_KEYS and (not plain or not eq or value.endswith("`") or _stash_on(val))


# 하위 명령마다 인자를 읽는 법과 막는 까닭
TAKES = {"add": (_add_takes_all, WHY_ADD), "stage": (_add_takes_all, WHY_ADD), "commit": (_commit_takes_all, WHY_COMMIT),
         "pull": (_stash_opt, WHY_AUTOSTASH), "rebase": (_stash_opt, WHY_AUTOSTASH), "merge": (_stash_opt, WHY_AUTOSTASH),
         "config": (_config_sets_stash, WHY_AUTOSTASH), "stash": (_stash_takes_all, WHY_STASH)}


def _value_end(words, i: int):
    """words[i] 에서 시작한 값이 끝나는 낱말 번호. 빈칸이 든 명령 치환은 괄호 · 백틱의 짝이 맞을 때까지 잇는다
    (-C $(git rev-parse --show-toplevel)). 어디서 끝나는지 모르면 None — 따옴표 짝이 안 맞거나, 역빗금으로 끝나거나
    (bash 의 넘긴 빈칸인지 윈도 경로의 끝인지 모른다), 32낱말 안에 닫히지 않을 때."""
    depth = ticks = 0
    for j in range(i, min(len(words), i + 32)):
        w = words[j]
        if w.count('"') % 2 or w.count("'") % 2 or (len(w) - len(w.rstrip("\\"))) % 2:
            return None
        depth += w.count("(") - w.count(")")
        ticks += w.count("`")
        if depth <= 0 and ticks % 2 == 0:
            return j
    return None


def _git_step(words, i: int, first: bool):
    """git 뒤의 낱말 하나(words[i])를 읽는다 → (끝났나, 값).
    안 끝났으면 값은 다음에 읽을 자리. 끝났으면 값은
      (낱말 번호, True)  — 그 낱말이 add · stage · commit(· pull · rebase · merge · config · stash — SUB)이다
      (낱말 번호, False) — 풀지 못했다. 그 낱말 뒤 어딘가에 하위 명령이 있을 수 있다
      (낱말 번호, STASH) — 그 낱말이 명령 줄 설정으로 autostash 를 켠다(-c rebase.autoStash=true — 하위 명령과 상관없이 막는다)
      None               — 그런 하위 명령이 아니다.
    first 는 git 바로 다음 낱말인가 — 옵션 없이 온 낱말은 그대로 하위 명령이다(별칭이어도)."""
    w = words[i]
    if SUB.match(w):
        return True, (i, True)
    if w in GIT_VALUE_OPTS or w.lower() in GIT_VALUE_LONG:
        if i + 1 >= len(words):
            return True, None
        if _stash_setting(words, i):
            return True, (i, STASH)
        end = _value_end(words, i + 1)
        if end is None:
            return True, (i + 1, False)   # 값이 어디서 끝나는지 모른다
        if end == i + 1 and _clean(words[end]).lower() in SUB_NAMES:
            return True, (i, False)       # 값 자리에 add · commit — 값인지 명령인지 모른다(git --git-dir add -A)
        return False, end + 1
    if GIT_FLAG.fullmatch(w):
        if _stash_setting(words, i):      # --config-env=rebase.autoStash=변수
            return True, (i, STASH)
        end = _value_end(words, i)        # --git-dir=$(…) 처럼 값이 빈칸을 품을 수 있다
        return (True, (i, False)) if end is None else (False, end + 1)
    if w[0] in "$`" or (not first and _clean(w).lower() not in GIT_COMMANDS):
        return True, (i, False)           # 변수이거나, 앞 옵션의 값일 수 있다
    if w[0] in "<>&0123456789{":
        r = REDIR_WORD.match(w)
        if r:
            return False, i + (1 if r.group(1) else 2)
    return True, None


def _git_sub(words, g: int, memo: dict):
    """git 낱말(words[g]) 다음에서 하위 명령 자리를 찾는다(값의 뜻은 _git_step).
    옵션을 지난 뒤의 자리는 memo 에 적어 두어 한 번만 읽는다 — 「git -C 」 가 수천 번 이어져도 낱말 수만큼만 걸린다."""
    i, first, path, res = g + 1, True, [], None
    while i < len(words):
        if not first and i in memo:
            res = memo[i]
            break
        if not first:
            path.append(i)
        done, val = _git_step(words, i, first)
        if done:
            res = val
            break
        i, first = val, False
    for p in path:
        memo[p] = res
    return res


def _args_take_all(seg: str, spans, words, k: int, ps=False):
    """하위 명령 낱말(words[k]) 뒤 — 조각 끝까지 — 가 통째로 담는 표기면 막을 까닭, 아니면 None. ps — stash · add · stage 를 읽는 방식(_scan_git).
    백틱에서는 끊지 않는다 — 글에 적은 인라인 코드(`git add`는)도 끝까지 읽어 해 없이 막힌다. 닫는 백틱에서 끊던 판(12-27
    검증 C1 뒤)은 백틱 홀짝을 bash 와 똑같이 세지 못해(줄 끝 백틱 · heredoc 본문 · 따옴표 든 주석 · 끊은 뒤 git`` 에 붙은 낱말)
    둘째 · 셋째 검증에서 거듭 전부를 담는 꼴을 지나보내 걷었다(진짜는 모두 전부 — 2.52 로 잼)."""
    m = SUB.match(words[k])
    start = spans[k][0] + m.end()
    args = seg[start:]
    name = m.group(1).lower()
    cut = _own_end(seg[:spans[k][0]], args)
    if cut is not None:
        args = args[:cut]
    takes, why = TAKES[name]
    stash = name == "stash"
    reads = stash or name in SUB_NAMES   # 읽는 방식(ps — 파워셸 방식이면 @ 도 변수)과 변수 검사를 받는 것(add · stage · commit 은 2026-12-27)
    if stash and ps is None:              # bash 방식으로 빈 인자를 버린 사본 — 보지 않는다(bash 는 빈 인자를 넘긴다 · _judge)
        return None, (None if cut is None else start + cut)
    # 돌려 쓰기가 있으면 그것을 걷은 인자로도 본다 — 걷지 않은 것도 그대로 본다(돌려 쓰기에 붙은 -A>/dev/null · 글자인 < >).
    # stash · add · stage 의 변수 검사는 걷은 사본에서만 — 돌려 쓰기 대상은 경로가 아니다(2>$null · > "$LOG" — 2026-12-26 둘째 리뷰 V1).
    # 주석이 있을지 모르면(# — 따옴표가 든 주석은 _no_comments 가 걷지 않는다) 주석에서 자른 사본도 본다 — 더 보기만 한다.
    # 변수 검사는 사본마다 그대로 한다 — 주석 글의 $(git add a.md # it's $HOME)는 해 없이 막힌다. 따옴표를 벗긴 글 · 빈 따옴표를
    # 지운 글 · 이은 줄에서는 따옴표 안의 "#" · ""#x · a\⏎#x 의 # 가 주석 첫머리처럼 보여, 주석에서 자른 사본만 믿으면 뒤의 ./$F 를
    # 놓친다(2026-12-27 검증 R5 를 그렇게 고쳤다가 고친 뒤 대조가 찾아 24604ed3 처럼 되돌림). 파워셸의 닫힌 <# … #> 뒤의 ./$F 는
    # 진짜 인자다 — 인자에서 그 주석을 걷은 사본도 본다(명령 전체에서 걷은 사본 _judge_once ⓪-2 는 줄을 넘는 것을 본다 — 다만
    # 앞 글의 따옴표 안 '<#' 와 짝을 지어 git 낱말째 걷을 수 있어 인자 사본도 둔다: echo '<#'; git add a.md <# x #> ./$F ·
    # 12-27 셋째 검증 PS-GAP1 · bash 의 <# 는 돌려 쓰기 뒤 주석이라 문법 오류다)
    sure = "#" not in args
    cuts = [args]
    if not sure:
        cuts += [COMMENT_AT.split(args, maxsplit=1)[0], args.split("<#", 1)[0]]
        if ps is True and "<#" in args:
            cuts.append(_no_block_comments(args))
    texts = []
    for c in cuts:
        raw = "<" in c or ">" in c        # 돌려 쓰기를 걷지 않은 사본인가
        texts.append((c, raw))
        if raw:
            texts.append((REDIRECT[bool(ps)].sub(" ", c), False))
    if "(" in args:
        texts += [(_fold_parens(t, reads and ps is True), raw) for t, raw in texts]
    for text, raw in texts:
        tokens = [_clean(t) for t in ARG_SPLIT.split(text) if t]
        if (takes(tokens, ps, not raw) if reads else takes(tokens)):
            return why, None
    return None, (None if cut is None else start + cut)


def _scan_git(seg: str, ps=False):
    """명령 조각 하나에서 통째로 담는 git add · stage · commit 과 autostash 를 켜는 git · 경로 없는 git stash 를 찾는다.
    ps — stash · add · stage 를 읽는 방식(파워셸 방식이면 @ 로 시작하는 낱말도 변수 · None 이면 빈 인자를 버린 bash 사본 —
    stash 인자는 보지 않는다 — _scan)."""
    spans = [m.span() for m in WORD.finditer(seg)]
    words = [seg[a:b] for a, b in spans]
    memo, subs, sets, tried, unsure_left = {}, None, None, set(), MAX_UNSURE
    # 인자가 조각 끝까지인 pull · rebase · merge · config 를 읽는 횟수와 stash 를 읽는 횟수 — 따로 센다(stash 가 옛 판의 여덟 번을 쓰지 않게)
    skip_to, chain, tail_left = 0, MAX_CHAIN, [MAX_CHAIN, MAX_CHAIN]
    for g, w in enumerate(words):
        if spans[g][0] < skip_to or not GIT_WORD.search(w):
            continue
        hit = _git_sub(words, g, memo)
        if not hit:
            continue
        k, sure = hit
        if sure == STASH:
            return WHY_AUTOSTASH
        if sure:                          # 그 뒤는 조각 끝까지 이 명령의 인자다
            # pull · rebase · merge · config 는 autostash 를 보려고 하위 명령으로 읽는다. 그 인자가 조각 끝까지면 옛 판(이 낱말을
            # 하위 명령으로 보지 않던 때)처럼 뒤의 git 낱말을 계속 찾는다 — 그 뒤의 git add · commit 을 놓치지 않게.
            # 그렇게 인자를 읽는 것은 여덟 번까지(느려지지 않게) — 그 뒤로는 옛 판처럼 하위 명령으로 보지 않고 지나간다.
            # stash 도 그렇게 읽는다(add · stage · commit 이 아니다 — git stash list git add -A 는 옛 판처럼 막는다)
            name = SUB.match(words[k]).group(1).lower()
            tail, own = name not in SUB_NAMES, name == "stash"
            if tail and not tail_left[own]:
                continue
            why, end = _args_take_all(seg, spans, words, k, ps)
            if why:
                return why
            if end is None:
                if not tail:
                    return None           # add · stage · commit — 이 조각은 여기서 끝
                tail_left[own] -= 1
                continue
            if not chain:
                return None
            skip_to, chain = end, chain - 1
            continue
        if unsure_left:                   # 확실하지 않다 — 뒤쪽의 하위 명령 낱말(둘까지)을 그 명령으로 보고 훑는다
            unsure_left -= 1
            if subs is None:
                # add · stage · commit 낱말 · pull · rebase · merge · config 낱말 · stash 낱말은 창을 따로 둔다 — 뒤의 것이 옛 판의
                # 창(둘)을 채우지 않게(git $G stash 를 본다 · stash@{0} 은 SUB 가 아니다)
                subs = ([], [], [])
                for j, x in enumerate(words):
                    m = SUB.match(x)
                    if m:
                        name = m.group(1).lower()
                        subs[0 if name in SUB_NAMES else 2 if name == "stash" else 1].append(j)
                # 뒤쪽의 -c · --config-env 도 git 의 설정으로 본다(git $X -c rebase.autoStash=true pull) — 낱말이 있는 조각에서만 센다
                # (접힌 따옴표 글이 있으면 그 낱말이 접혀 안 보일 수 있다 — git $X -c rebase."autostash= 1" pull)
                sets = [j for j in range(len(words)) if _stash_setting(words, j)] if STASH_TEXT.search(seg) or TEXT in seg else []
            if sets and sets[-1] > k:
                return WHY_AUTOSTASH
            for found in subs:
                p = bisect_right(found, k)
                for j in found[p:p + 2]:
                    if j not in tried:
                        tried.add(j)
                        why = _args_take_all(seg, spans, words, j, ps)[0]
                        if why:
                            return why
    return None


def _goes_on(seg: str, nxt: str, ps: bool) -> bool:
    """조각이 { } ( ) 앞에서 끊겼다 — 이 명령의 인자가 그 뒤로 꼭 이어지는가(이어지면 _scan 이 표시를 붙인다).
    - 따옴표 안의 { } ( ) 는 어느 셸에서나 글자다("./(group)/page.tsx") — _skeleton 이 그런 낱말을 큰따옴표로 싸 둔다
    - bash: 따옴표 밖의 { 는 펼침이다 — 붙어 있으면 낱말이 이어지고(./{a,b}.js), 떨어져 있어도 인자가 하나 이상 더 온다
      (git add ':!x' {a,b}.js 는 빼기 경로뿐이 아니다). 역빗금으로 넘긴 것은 글자다(./\\(old\\)/x.js). 따옴표 밖의 ( 는 문법 오류다
    - 파워셸: 따옴표 밖의 ( { 에서 낱말이 끝나고, 그 뒤는 없을 수도 있는 인자다 — `git add .($null)` 은 `git add .` 을 돌린다
    - 따옴표 밖의 닫는 ) } 는 묶음의 끝이다 — 낱말도 명령도 거기서 끝난다((git add .) · { git add . })"""
    if seg[-1].isspace():
        return not ps and nxt == "{"
    if seg.rsplit(None, 1)[-1].count('"') % 2:
        return True
    if ps:
        return False
    return nxt == "{" or (len(seg) - len(seg.rstrip("\\"))) % 2 == 1


def _scan(text: str, ps: bool = False, stash: bool = True):
    """따옴표를 걷어 낸 명령 줄에서 막을 것을 찾는다. ps — 파워셸 방식으로 읽는가(낱말이 어디서 끝나는지가 다르다).
    stash — git stash 의 인자를 보는가(bash 방식으로 빈 인자를 버린 사본은 보지 않는다 — _judge)."""
    if DEPLOY.search(text):
        return WHY_DEPLOY
    passes = [SEGMENT, SEGMENT_FINE] if FINE_AT.search(text) else [SEGMENT]
    if "&>" in text or ">|" in text:
        passes.append(SEGMENT_REDIR)
    for segment in passes:
        for m in segment.finditer(text):
            seg = m.group()
            if HAS_GIT.search(seg):
                # 인자가 더 이어지는 자리에서 끊겼으면 표시를 붙인다 — 끝나지 않은 낱말의 잘린 앞머리(./ · . · * · :/)를
                # 「전부」 경로로, 뒤에 인자가 더 있는 빼기 경로를 「빼기 경로뿐」으로 읽지 않게
                if segment is SEGMENT_FINE:
                    nxt = text[m.end():m.end() + 1]
                    if nxt and nxt in "{}()" and _goes_on(seg, nxt, ps):
                        seg += "_"
                why = _scan_git(seg, ps if stash else None)
                if why:
                    return why
    return None


def _quoted(text: str, ps: bool):
    """한 줄 안의 따옴표 글 자리 (시작, 끝) 들. ps — 파워셸 방식(넘김 글자 = 백틱)으로 읽는가."""
    for m in QUOTED[ps].finditer(text):
        if m.group("esc"):
            continue                      # 따옴표 밖의 넘긴 글자 — 따옴표 글을 열지 않는다
        a, b = m.span()
        if text[a] == "'" or m.group("close"):
            yield a, b
        else:
            # 닫히지 않은 큰따옴표 — 글이 아니다. 여기서 줄 끝까지의 다른 큰따옴표(모두 넘긴 것이다)에서 시작해도
            # 똑같이 닫히지 않으므로, 그 사이에서는 작은따옴표 글만 다시 찾는다.
            for k in SQUOTED[ps].finditer(text, a + 1, b):
                if not k.group("esc"):
                    yield k.span()


def _word_edge(ch: str) -> bool:
    return ch.isspace() or ch in WORD_EDGE


def _requote(text: str, fn, ps: bool, glue: bool = False, drop: bool = False) -> str:
    """따옴표 글마다 fn(안의 글) 이 돌려준 것으로 바꾼다. glue — 셸이 넘기는 대로 읽는다(Git Bash · 파워셸 5.1 로 잼):
    ① 낱말에 붙은 빈 따옴표("" · '')는 지운다(--autostash"" · ""pull · -""c · git add ''-A · -c 키=""). 맞붙은 따옴표 글 덩이
    (앞 글의 끝 = 뒤 글의 시작)는 한꺼번에 본다 — 덩이 앞이나 뒤에 낱말 글자가 붙어 있거나 덩이에 글이 든 따옴표가 있으면
    그 안의 빈 따옴표는 붙은 것이다. 홀로 선 덩이가 빈 따옴표뿐이면('' · '''' · ''"") 첫 것만 fn 이 읽는다 — 빈 글 자리
    (-m "" -a · -m '''' -a · git -C '''' rebase 의 다음 낱말이 값 자리로 밀리지 않게 · 파워셸 5.1 은 '''' 를 글자 ' 로 넘기고
    홀로 선 "" 인자는 버린다). 빈 따옴표마다 앞뒤 글자만 보면 맞붙은 빈 따옴표가 서로를 붙은 글자로 보고 모두 지워 낱말이
    사라진다(지난 판의 구멍). drop — 홀로 선 빈 따옴표 덩이를 없는 것으로 읽는다(파워셸 5.1 은 "" · '' · ''"" 인자를 버린다 —
    git "" version 이 돈다 · Git Bash 는 빈 인자로 넘겨 git 이 멈춘다 · 5.1 · Git Bash 로 잼 — _judge 가 두 사본을 다 읽는다).
    ② 따옴표 밖의 넘긴 글자를 벗긴다(UNESC — git add \\-A · git a`dd -A)."""
    spans = list(_quoted(text, ps))
    keep = [True] * len(spans)
    i = 0
    while glue and i < len(spans):        # 덩이마다 한 번 — 한 번 훑는다
        j = i
        while j + 1 < len(spans) and spans[j][1] == spans[j + 1][0]:
            j += 1
        a, b = spans[i][0], spans[j][1]
        empty = [k for k in range(i, j + 1) if spans[k][1] - spans[k][0] == 2]
        if len(empty) == j - i + 1 and (not a or _word_edge(text[a - 1])) and (b >= len(text) or _word_edge(text[b])):
            empty = empty if drop else empty[1:]
        for k in empty:
            keep[k] = False
        i = j + 1
    out, last = [], 0
    for (a, b), kept in zip(spans, keep):
        out.append(_unesc(text[last:a], ps) if glue else text[last:a])
        if kept:
            out.append(fn(text[a + 1:b - 1]))
        last = b
    out.append(_unesc(text[last:], ps) if glue else text[last:])
    return "".join(out)


def _unesc(part: str, ps: bool) -> str:
    """따옴표 밖 조각의 넘긴 글자를 벗긴다(UNESC)."""
    return UNESC[ps].sub(r"\1\2", part) if ("`" if ps else "\\") in part else part


def _cr_breaks(text: str, comments: bool = False) -> str:
    """파워셸은 따옴표 밖의 따로 쓴 CR(뒤에 LF 가 없는 \\r)에서 문장을 끝낸다 — 주석도 거기서 끝나고 백틱 + CR 은 줄 잇기다
    (5.1 로 잼). 그 CR 을 줄바꿈으로 바꾼 사본. 한 줄 안 따옴표 글(_quoted) 안의 CR 은 글자라 그대로 둔다(5.1 로 잼 — 글 길이
    그대로). CRLF 는 그대로다. bash 는 CR 에서 끊지 않는다 — 낱말의 일부다(-m x<CR> -a 의 -a 는 같은 명령의 옵션).
    comments — 따옴표 밖의 주석을 건너뛰며 따옴표 글을 찾는다(_ps_spans). _quoted 는 주석을 몰라, 주석 안의 ' · "(don't · "hi)가
    CR 너머의 따옴표와 짝지어지면 그 사이 CR 을 따옴표 안으로 읽는다(_judge 는 두 사본을 다 읽는다)."""
    if not BARE_CR.search(text):
        return text
    out, last = [], 0
    for a, b in (_ps_spans(text) if comments else _quoted(text, True)):
        out.append(BARE_CR.sub("\n", text[last:a]))
        out.append(text[a:b])
        last = b
    out.append(BARE_CR.sub("\n", text[last:]))
    return "".join(out)


def _ps_spans(text: str):
    """파워셸 방식의 한 줄 따옴표 글 자리 (시작, 끝) 들 — _quoted(…, True) 와 같되 따옴표 밖의 주석은 건너뛴다(5.1 로 잼:
    낱말 첫머리의 # 는 CR · LF 까지, <# 는 #> 까지 — CR 을 건너 이어진다. 닫히지 않은 <# 는 문법 오류라 아무것도 돌지 않는다 —
    주석으로 보지 않는다). 한 번 훑는다 — #> 를 못 찾으면 그 뒤의 <# 에서는 다시 찾지 않는다."""
    pos, closes = 0, True
    while True:
        m = PS_SCAN.search(text, pos)
        if not m:
            return
        a, b = m.span()
        cmt = m.group("cmt")
        if m.group("esc"):
            pos = b
        elif cmt == "#":
            end = LINE_END.search(text, b)
            pos = end.start() if end else len(text)
        elif cmt:
            end = text.find("#>", b) if closes else -1
            closes = end >= 0
            pos = end + 2 if closes else b
        elif text[a] == "'" or m.group("close"):
            yield a, b
            pos = b
        else:                             # 닫히지 않은 큰따옴표 — _quoted 처럼 그 안의 작은따옴표 글만
            for k in SQUOTED[True].finditer(text, a + 1, b):
                if not k.group("esc"):
                    yield k.span()
            pos = b


def _skeleton(inner: str, mark: bool = False) -> str:
    if QUOTED_GIT.search(inner):
        return "git"
    if QUOTED_SUPABASE.search(inner):
        return "supabase"
    if inner and not re.search(r"\s", inner) and not RISKY_IN_QUOTES.search(inner):
        if "<" in inner or ">" in inner:  # 글자인 > < — 돌려 쓰기로 걷지 않게 표시로 바꾼다(push -- "a>$F" — 2026-12-26 셋째 리뷰 V1)
            inner = inner.translate(QUOTED_REDIR)
        if FINE_AT.search(inner):         # 글자인 { } ( ) 가 들었다 — 큰따옴표로 싸 둔다(_scan 이 거기서 끊어도 글자임을 알게)
            return '"' + inner + '"'
        return inner                      # 낱말 하나 — 따옴표만 벗긴다(git add "." · '-A')
    return _fold(inner, mark)             # 빈칸 · ; & | 백틱 · $( 가 든 글 — 낱말 하나로 접는다


def _fold(inner: str, mark: bool = False) -> str:
    """접는 따옴표 글 자리에 남길 낱말 하나. 앞머리가 빼기 경로 표시나 옵션 이름 · 설정 키= 이면 그것은 남긴다(그 뒤는 글이다) —
    git 에게 ':!a b.txt' 는 빼기 경로이고, "-am 글" 은 -a 와 -m " 글" 이며, "--git-dir=my repo/.git" 은 옵션이고,
    -c "rebase.autostash= 1" 은 그 키를 켠다(값 자리 _ 는 켜는 것으로 읽힌다). 키 뒤 글에 autostash 낱말이 있으면 그것도
    남긴다(-c "alias.up=pull --autostash" — _stash_setting). 커밋 글 · 경로 자리에서는 낱말 하나일 뿐이라 판정이 그대로다."""
    if EXCLUDE_PATH.match(inner):
        return EXCLUDED
    head = OPT_HEAD.match(inner)
    if head:
        return head.group() + "_"
    key = CONFIG_HEAD.match(inner)
    if key:
        return key.group() + ("_autostash" if STASH_TEXT.search(inner, key.end()) else "_")
    # mark 이면 변수 · 치환이 든 글("./$F b" · "$(git diff --name-only)" · "`…`" — 어디에 들었든)은 그 표시를 앞에 남긴다 — 비어
    # 펼쳐질 수 있다(./$F 가 비면 ./ · 파워셸 5.1 은 빈 인자를 버려 push -- "$(…)" 가 push -- 다 · _stash_takes_all · add 의 "$(pwd)" 는 그 폴더 전부 · _add_takes_all). 빈 글('' · "")은
    # 변수가 아니다. mark 는 줄에 stash · add · stage 낱말이 있을 때만이다(_judge — 그 밖의 줄은 옛 판과 같은 사본이 되어 겹친 사본을 뺀다).
    # 표시가 있어도 낱말 하나다(TEXT 를 품으니 _stash_setting 이 「낱말 가운데서 열린 따옴표」로 읽는다 — 그 앞의 $ 는 떼고 ·
    # 2026-12-27 검증 R1: 떼기 전에는 add 낱말이 든 줄의 git -c rebase."x $Y" pull 이 지나갔다)
    return "$" + TEXT if mark and ("$" in inner or "`" in inner) else TEXT


def _mask_heredocs(cmd: str) -> str:
    """커밋 글 heredoc(-m "$(cat <<'EOF' … EOF)")을 「옵션 + 낱말 하나」로 바꾼다.
    끝 표지 자리를 먼저 한 번 훑어 두고 여는 꼴마다 찾아 쓴다 — 끝 없는 여는 꼴이 수천 개여도 느려지지 않는다."""
    if "<<" not in cmd:
        return cmd
    ends = {}
    for e in HEREDOC_END.finditer(cmd):
        ends.setdefault(e.group("tag"), []).append((e.end("nl"), e.start(), e.end()))
    out, last, pos = [], 0, 0
    while True:
        m = HEREDOC_OPEN.search(cmd, pos)
        if not m:
            break
        found = ends.get(m.group("tag"), ())
        i = bisect_left(found, (m.end(),))    # 글 첫 줄부터 처음 나오는 끝 표지(빈 글이면 여는 줄 바로 다음 줄)
        if i == len(found):
            pos = m.end()                     # 끝 표지가 없다 — 가리지 않는다
            continue
        _, end_from, pos = found[i]
        # 글 안에 표지 줄이 또 있으면 끝을 잘못 짚은 것이다 — 가리지 않는다(사이에 낀 진짜 명령을 삼키지 않게)
        if re.search(r"^[ \t]*%s[ \t]*\r?$" % re.escape(m.group("tag")), cmd[m.end():end_from], re.M):
            continue
        out.append(cmd[last:m.start()])
        out.append(m.group("opt") + TEXT)
        last = pos
    out.append(cmd[last:])
    return "".join(out)


def _mask_here(text: str, opener, close: str) -> str:
    """파워셸 here-string — 여는 꼴(opener)부터 줄 맨 앞의 닫는 표지(close)까지를 「옵션 + 낱말 하나」로 바꾼다."""
    if close not in text:
        return text
    out, last, pos = [], 0, 0
    while True:
        m = opener.search(text, pos)
        if not m:
            break
        end = text.find("\n" + close, m.end() - 1)    # 빈 글이면 여는 줄의 줄바꿈이 곧 닫는 줄 앞이다
        if end < 0:
            break                                     # 닫는 표지가 더 없다 — 뒤의 여는 꼴도 마찬가지
        out.append(text[last:m.start()])
        out.append(m.group("opt") + TEXT)
        last = pos = end + 1 + len(close)
    out.append(text[last:])
    return "".join(out)


def _fold_msgs(s: str, ps: bool) -> str:
    """-m · --message 뒤의 여러 줄 따옴표 글("…" · '…' · 파워셸 @"…"@)을 낱말 하나로 접은 사본.
    글 뒤에 붙은 -a · . 을 보려는 것이다 — 글 자체는 접기 전 사본에서 그대로 명령처럼 훑는다."""
    if "\n" not in s:
        return s
    s = _mask_here(s, PS_HERE_OPEN, '"@')
    return MSG_QUOTED[ps].sub(lambda m: m.group("opt") + TEXT if "\n" in m.group() else m.group(), s)


def _commit_quote_var(cmd: str, ps: bool) -> bool:
    """커밋 글(-m · --message 뒤의 따옴표 글 — MSG_QUOTED)이 아닌 따옴표 글에 변수 · 치환($ · 백틱)이 있는가 —
    git commit -m x -- "$(pwd)" · "./$F b" 는 접은 글에 표시를 남겨야 경로의 변수로 읽힌다(2026-12-27). 커밋 글의 $ 는 경로가 아니다."""
    rest = MSG_QUOTED[bool(ps)].sub(lambda m: m.group("opt") + TEXT, cmd)
    return any("$" in rest[a:b] or "`" in rest[a:b] for a, b in _quoted(rest, bool(ps)))


def _fold_all(s: str, ps: bool, mark: bool = False) -> str:
    """여러 줄에 걸친 따옴표 글을 모두(-m 뒤가 아니어도) 낱말 하나로 접은 사본 — 닫는 따옴표 뒤에 이어 적힌 것을 보려는 것이다
    (`python -c "⏎…⏎" && git commit -m "msg" -a`). 줄마다 읽으면 닫는 따옴표가 그 줄의 여는 따옴표가 되어 뒤의 명령을 삼킨다.
    따옴표는 글 처음부터 짝을 맞춘다. 한 줄짜리 글 · 닫히지 않은 큰따옴표는 그대로 두고, 낱말에 붙은 작은따옴표는
    따옴표로 치지 않는다(ANY_QUOTED 위의 풀이). 더 막는 쪽으로만 쓰인다 — 접지 않은 사본도 그대로 훑는다."""
    if "\n" not in s:
        return s

    def fold(m):
        g = m.group()
        if m.group("esc") or "\n" not in g or (g[0] == '"' and not m.group("close")):
            return g
        return _fold(g[1:-1], mark)
    return ANY_QUOTED[ps].sub(fold, s)


def _runner_or_text(inner: str) -> str:
    """runs_text 를 찾을 때 따옴표 글 자리에 남길 것. 글이 통째로 「글을 명령으로 돌리는 것」의 이름이나 그 경로면
    ("C:\\Program Files\\Git\\bin\\bash.exe" · 'bash' · "$SHELL") 표시를 남긴다 — 글 안의 낱말은 보지 않는다(커밋 글의 bash).
    글이 통째로 --ex · --exe 면 그 글을 남긴다 — 낱말 rebase 가 함께 있을 때만 runs_text 다(git rebase "--ex" "…")."""
    name = inner.replace("\\", "/").rsplit("/", 1)[-1]
    if RUNS_TEXT.fullmatch(name):
        return PS_MARK if PS_RUNNER.fullmatch(name) else RUNNER   # 따옴표로 싼 powershell · pwsh 경로도 줄의 실행기다(_judge 의 ps_line)
    return " %s " % inner if REBASE_EX.fullmatch(inner) else TEXT


def _no_comments(text: str) -> str:
    """주석(줄 맨 앞이나 빈칸 뒤의 # 부터 줄 끝까지)을 걷는다 — 확실할 때만. 아니면 그대로 둔다(= 글자만 보고 막는다).
    줄마다, 마지막 따옴표 · 백틱 · $( · #> 뒤에서 처음 나오는 # 부터 걷는다. 걷는 글에 그런 것이 없으므로, 그 # 가
    여러 줄 따옴표 글 안이었더라도 진짜 명령을 삼키지 않는다(글 밖으로 나오려면 따옴표가 있어야 한다).
    주석 줄 끝의 역빗금은 줄을 잇지 않는다(bash) — 그래서 줄 잇기보다 먼저 걷는다."""
    if "#" not in text:
        return text
    lines = text.split("\n")
    for n, line in enumerate(lines):
        if "#" not in line or "--%" in line:      # 파워셸 --% 뒤는 # 도 글자 그대로 넘어간다
            continue
        start = 0
        for m in COMMENT_UNSURE.finditer(line):
            start = m.end()
        for m in COMMENT_AT.finditer(line, start):
            a = m.start()
            if a == 0:
                if n and lines[n - 1].rstrip("\r").endswith(("\\", "`")):
                    continue                      # 이어진 줄의 맨 앞 — 앞 줄 끝 낱말에 붙는 글자일 수 있다(foo\⏎#bar)
            elif line[a - 2:a - 1] in ("\\", "`"):
                continue                          # 넘긴 빈칸 뒤(a\ #b) — 낱말의 일부다
            lines[n] = line[:a]
            break
    return "\n".join(lines)


def _unclosed_sub(inner: str) -> int:
    """글 안에서 열리고 닫히지 않은 $( 의 자리(가장 바깥 것). 없으면 -1."""
    stack = []
    for m in SUB_EDGE.finditer(inner):
        g = m.group()
        if g == "$(":
            stack.append(m.start())
        elif stack:
            if g == "(":
                stack.append(-1)
            else:
                stack.pop()
    for pos in stack:
        if pos >= 0:
            return pos
    return -1


def _sub_end(t: str, start: int, ps: bool) -> int:
    """t[start] 에서 여는 $( 와 짝 맞는 닫는 괄호 바로 뒤 자리. 따옴표를 그 자리에서부터 다시 짝짓고 글 밖의 괄호만 센다
    (넘긴 글자 · 따옴표 글은 건너뛴다). SUB_MAX 자 안에서 못 찾으면 거기까지. 실제 길이만큼만 훑는다."""
    limit = min(len(t), start + SUB_MAX)
    depth = 0
    for m in SUB_TOKEN[ps].finditer(t, start, limit):
        g = m.group()
        if g == ")":
            depth -= 1
            if depth <= 0:
                return m.end()
        elif g == "(" or g == "$(":
            depth += 1
    return limit


def _open_subs(t: str, ps: bool, seen: set, left: list):
    """큰따옴표 글 안에서 열렸는데 그 글 안에서 닫히지 않은 명령 치환들 — 치환 안에 큰따옴표가 또 있어 따옴표 짝이 어긋난 것이다
    ("$(git add "a b" -A)" 는 "$(git add " 와 " -A)" 두 글로 읽혀, 뒤의 통째 표기가 글 안에 든다).
    여는 $( 부터 짝 맞는 닫는 괄호까지를 돌려준다(_sub_end). seen 은 이미 돌려준 것(같은 것은 다시 읽지 않는다),
    left 는 남은 [살펴볼 수, 돌려줄 글자 수] — 느려지지 않게 묶는다(SUB_COUNT · SUB_TOTAL)."""
    if "$(" not in t:
        return
    for a, b in _quoted(t, ps):
        if t[a] != '"' or t.find("$(", a, b) < 0:
            continue
        k = _unclosed_sub(t[a + 1:b - 1])
        if k < 0:
            continue
        if left[0] <= 0:
            return
        left[0] -= 1
        start = a + 1 + k
        sub = t[start:_sub_end(t, start, ps)]
        if sub in seen:
            continue
        if left[1] < len(sub):
            return
        left[1] -= len(sub)
        seen.add(sub)
        yield sub


_QE = r"[\\`'\"\u2018-\u201e]*"           # 붙여 읽는 꼴의 따옴표 · 넘김 글자(g""it · g\it · g`it — 훅은 그 낱말로 읽는다)
MAY_BLOCK = re.compile(_QE.join("git") + "|" + _QE.join("supabase"), re.I)   # 막는 것은 모두 이 낱말을 거친다(_scan 의 HAS_GIT · DEPLOY)
_MEMO = {}    # 판정 한 번(verdict) 안의 _judge 결과 — 실행기가 든 줄은 같은 따옴표 글을 파워셸 방식으로 두 번 읽는다(따옴표 글 · 줄 통째)


def verdict(cmd: str, ps: bool = False):
    """막을 까닭(글) 또는 None. ps — 파워셸 도구의 명령인가.
    늘 bash 방식으로 읽고, 파워셸 도구면 파워셸 방식으로 한 번 더 읽는다 — 어느 쪽으로든 막을 것이 보이면 막는다
    (파워셸 도구에도 bash 습관대로 \\" 를 쓴 명령이 들어온다. 어느 방식으로 썼는지는 모른다).
    파워셸 방식으로 읽을 때는 굽은 따옴표를 ASCII 따옴표로 바꿔 읽는다(SMART_QUOTES — 5.1 은 따옴표로 읽는다 · bash 에서는 글자다)."""
    pcmd = cmd
    if ps:
        cmd, pcmd = _no_all_streams(cmd), _ps_text(cmd)
    _MEMO.clear()
    try:
        why = _judge(cmd, False, 0) or (_judge(pcmd, True, 0) if ps else None)
        if why is None and BS_NL[ps].search(cmd):
            why = _judge(pcmd, ps, 0, True)
        return why
    finally:
        _MEMO.clear()


def _judge(cmd: str, ps: bool, depth: int, strict: bool = False, crs: bool = True):
    """한 가지 방식으로 읽은 판정(_judge_once). 막는 것은 모두 낱말 git · supabase 를 거치니(_scan — HAS_GIT · DEPLOY) 그 낱말이
    없는 글은 읽지 않는다 — 사이에 든 따옴표 · 넘김 글자는 건너뛰고 찾는다(훅이 붙여 읽는 g""it · g\\it · g`it 도 그 낱말이다 ·
    2026-12-26 셋째 리뷰 V2-speed — 실행기가 든 줄은 따옴표 글마다 두 방식으로 읽는다). 같은 판정은 판정 한 번(verdict) 안에서
    한 번만 한다(_MEMO)."""
    if not MAY_BLOCK.search(cmd):
        return None
    key = (cmd, ps, depth, strict, crs)
    if key not in _MEMO:
        _MEMO[key] = _judge_once(cmd, ps, depth, strict, crs)
    return _MEMO[key]


def _judge_once(cmd: str, ps: bool, depth: int, strict: bool = False, crs: bool = True):
    """한 가지 방식으로 읽은 판정. ps — 큰따옴표 글의 넘김 글자를 백틱으로 읽는가(아니면 역빗금).
    crs — 파워셸 방식에서 따로 쓴 CR 을 끊는가(주석을 건너뛰며 끊은 사본은 끊은 채로 한 번 더 읽는다)."""
    line = cmd                            # 받은 줄 그대로(실행기가 든 Bash 도구 줄은 통째로 파워셸 방식으로도 읽는다 — ps_line)
    if ps and crs:
        broken = _cr_breaks(cmd)          # ⓪ 파워셸 — 따옴표 밖의 따로 쓴 CR 은 줄바꿈이다(주석 걷기 · 줄 잇기 · 조각 가르기 모두)
        if "#" in cmd and BARE_CR.search(cmd):
            alt = _cr_breaks(cmd, True)   # 주석 안의 따옴표를 따옴표로 보지 않고 끊은 사본 — 다르면 그것도 읽는다(어느 쪽이든 막으면 막는다)
            why = alt != broken and _judge(alt, ps, depth, strict, False)
            if why:
                return why
        cmd = broken
    # ⓪-2 파워셸 — 닫힌 덩이 주석 <# … #> 은 줄을 넘어도 주석이다. 명령 전체에서 걷은 사본도 읽는다(그 뒤의 인자 · 하위 명령은
    #     진짜다 — git add a.md <#⏎#> $F · git <# x⏎#> add -A · 12-27 둘째 검증 PS-3 · 5.1 로 잼 · 같은 줄의 git add a.md <# x #> $F 도
    #     이 사본이 본다). 따옴표 안의 "<#" 도 걷는다 — 더 읽는 사본일 뿐이라 걷지 않은 줄도 그대로 읽는다
    if ps and "<#" in cmd and "#>" in cmd:
        bare = _no_block_comments(cmd)
        why = bare != cmd and _judge(bare, ps, depth, strict, crs)
        if why:
            return why
    # ① 커밋 글(heredoc · here-string)을 가린다 — 줄 잇기보다 먼저(글의 끝 줄이 백틱 · 역빗금으로 끝나도 끝 표지를 찾게)
    masked = _mask_here(_mask_heredocs(cmd), HERESTRING_OPEN, "'@")
    # ② 주석을 걷는다 — 맨 바깥에서만(따옴표 안의 글은 어느 셸이 읽을지 모른다: cmd /c "echo #x & …")
    if depth == 0:
        cmd, masked = _no_comments(cmd), _no_comments(masked)
    # ③ 줄을 잇는다
    if strict:
        join = lambda m: (m.group(1) or "") + " "
        plain, masked = LINE_JOIN_STRICT[ps].sub(join, cmd), LINE_JOIN_STRICT[ps].sub(join, masked)
    else:
        plain, masked = LINE_JOIN.sub(" ", cmd), LINE_JOIN.sub(" ", masked)
    runners = _requote(masked, _runner_or_text, ps, True)   # 낱말에 붙은 빈 따옴표 · 넘긴 글자를 지우고(-""x · re""base · --e""xec)
    # git rebase 의 짧은 -x 와 줄인 --ex · --exe 도 --exec 처럼 글을 명령으로 돌린다 — 줄에 낱말 rebase 와 -x(묶은 -ix 도) ·
    # --ex · --exe 가 함께 있으면
    runs_text = bool(RUNS_TEXT.search(runners) or ((REBASE_X.search(runners) or REBASE_EX.search(runners))
                                                   and REBASE_WORD.search(runners)))
    # Bash 도구 줄의 powershell · pwsh — 따옴표 글을 가린 사본(runners — 따옴표로 싼 실행기 경로는 PS_MARK 로 남는다)에 그 낱말이
    # 있으면(경로가 붙어도) 그 줄의 따옴표 글 모두와 줄 통째를 파워셸 방식으로도 읽는다 — 하나라도 막으면 막음. 줄 통째는 따옴표 밖으로
    # 넘긴 글 때문이다(표준 입력 … | powershell -Command - · -Command - <<'EOF' · 따옴표 없는 -Command git stash push -- @x — 2026-12-26
    # 셋째 리뷰 A · B). 다른 따옴표 글 안에만 든 낱말(커밋 글의 powershell)은 실행기가 아니다 · 줄마다 한 번 찾는다(셋째 리뷰 V2-speed)
    ps_line = not ps and runs_text and bool(PS_RUNNER.search(runners))
    # ④ 훑는다 — 글을 명령으로 돌리는 것이 없으면 커밋 글을 가린 것만, 있으면 안 가린 것도(가린 것을 빼지는 않는다 —
    #    안 가린 글의 따옴표가 줄마다 짝이 어긋나면 글 뒤에 붙은 -a · . 을 삼킨다). 그대로 한 번씩, 여러 줄 따옴표 글을
    #    접은 사본(커밋 글만 · 모두)으로 한 번씩 더
    #    접은 글에 변수 표시를 남기는 것은 stash · add · stage 낱말이 있는 줄과, commit 낱말이 있고 커밋 글 밖의 따옴표 글에 변수가
    #    든 줄만(_fold · _commit_quote_var — 없으면 두 사본이 옛 판처럼 같아 한 번만 훑는다)
    mark = bool(STASH_LETTERS.search(cmd) or ADD_LETTERS.search(cmd)
                or (COMMIT_LETTERS.search(cmd) and _commit_quote_var(cmd, ps)))
    skel = (lambda inner: _skeleton(inner, True)) if mark else _skeleton
    texts = []
    for s in ((plain, masked) if runs_text else (masked,)):
        for t in (s, _fold_msgs(s, ps), _fold_all(s, ps, mark)):
            if t not in texts:
                texts.append(t)
    for t in texts:
        glued = _requote(t, skel, ps, True)
        why = _scan(glued, ps)
        if not why and ('""' in t or "''" in t):   # 홀로 선 빈 따옴표를 버린 사본도(git "" add -A — 파워셸 5.1 은 git add -A 가 돈다).
            # bash 방식은 빈 인자를 넘기니 이 사본으로 stash 는 보지 않는다(git stash push -m '' -- a.md 는 a.md 만 — revA 로 잼)
            dropped = _requote(t, skel, ps, True, True)
            why = dropped != glued and _scan(dropped, ps, ps)
        if why:
            return why
    if depth >= 3:
        return _judge(_ps_text(line), True, depth, strict) if ps_line else None
    # 큰따옴표 글 안의 명령 치환에 큰따옴표가 또 있는 꼴("$(git add "a b" -A)") — 치환을 통째로 한 번 더 읽는다.
    # 접은 사본도 본다(접힌 글 자리 "_" 가 바로 그런 큰따옴표다). 치환 안은 더 들어가지 않는다(깊이 3 으로 읽는다)
    subs, left = set(), [SUB_COUNT, SUB_TOTAL]
    for t in texts:
        for sub in _open_subs(t, ps, subs, left):
            why = _judge(sub, ps, 3)
            if why:
                return why
    seen = set()
    for t in texts:                       # 따옴표 안 — 확실히 글일 때만 넘어간다
        for a, b in _quoted(t, ps):
            inner = t[a + 1:b - 1]
            if inner not in seen and re.search(r"\s", inner) and (runs_text or RISKY_IN_QUOTES.search(inner)):
                seen.add(inner)
                # 큰따옴표 글은 넘긴 따옴표를 푼 사본으로도 읽는다 — 넘겨받은 셸이 읽는 글이 그것이다(bash -c "git add \".\"").
                # 그대로도 읽는다(풀면 글이 되어 가려지는 것을 예전처럼 막으려고).
                bare = inner.replace(ESCAPED_DQ[ps], '"') if t[a] == '"' else inner
                why = _judge(inner, ps, depth + 1) or (bare != inner and _judge(bare, ps, depth + 1))
                # 실행기가 든 Bash 도구 줄의 따옴표 글은 파워셸 방식으로도 읽는다 — 5.1 은 홀로 선 '' 를 버리고 빈 @배열을 펼친다
                # (powershell -Command "git stash push -- ''" 는 전부를 치운다 · 2026-12-26 둘째 리뷰 V2 · 하나라도 막으면 막음)
                if not why and ps_line:
                    why = _judge(_ps_text(bare), True, depth + 1)
                if why:
                    return why
    return _judge(_ps_text(line), True, depth, strict) if ps_line else None


def _stdin_text() -> str:
    """표준 입력을 UTF-8 로 읽는다 — 플랫폼 기본값(윈도는 cp949)으로 읽으면 한글이 든 명령에서 넘어지거나 글자가 바뀐다."""
    raw = getattr(sys.stdin, "buffer", None)
    return raw.read().decode("utf-8-sig", "replace") if raw is not None else sys.stdin.read()


def main() -> int:
    try:
        data = json.loads(_stdin_text())
    except Exception:
        return 0  # 읽지 못하면 막지 않는다 — 훅이 고장 나서 일을 멈추게 하지 않는다
    try:
        cmd = (data.get("tool_input") or {}).get("command") or ""
        ps = data.get("tool_name") == "PowerShell"
        why = verdict(cmd, ps) if isinstance(cmd, str) else None
    except Exception:
        return 0  # 판정하다 넘어져도 막지 않는다(같은 까닭)
    if why:
        print(json.dumps({"hookSpecificOutput": {
            "hookEventName": "PreToolUse",
            "permissionDecision": "deny",
            "permissionDecisionReason": why,
        }}, ensure_ascii=True))   # 윈도 훅 출력이 cp949 로 읽혀도 깨지지 않게
    return 0


if __name__ == "__main__":
    sys.exit(main())
