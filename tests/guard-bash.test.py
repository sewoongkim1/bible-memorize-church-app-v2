""".claude/hooks/guard-bash.py 시험 — 준비물 없이 돈다(몇 초).

  python tests/guard-bash.test.py
  python tests/guard-bash.test.py --hook <다른 사본>      갈래를 망가뜨린 사본이 잡히는지 볼 때

표의 줄은 훅을 모듈로 읽어 판정 함수(verdict)를 직접 부른다(한 줄에 프로세스를 하나씩 띄우던 때는 20초가 넘었다).
줄마다 두 도구(Bash · PowerShell)로 판정한다 — 같아야 하는 줄이 갈리면 실패다. 달라야 하는 줄은 기대를 (bash, 파워셸) 로 적는다
(파워셸 도구의 명령은 bash 방식 · 파워셸 방식 둘 다로 읽어 어느 쪽이든 막으므로, 갈릴 수 있는 것은 「bash 통과 · 파워셸 막음」뿐이다).
표준 입력에서 출력까지는 [main] 이 프로세스 안에서, [훅 프로세스] 의 몇 줄이 진짜 프로세스로 본다.
프로세스는 한 번에 하나씩만 띄운다(훅 여섯 번 + [속도] 한 번) — 한꺼번에 띄우면 윈도에서 5초씩 멈추는 때가 있었다.

2026-12-25: 스터디에서 16개 명령을 넣어 보니 6개를 놓치고(`git add -u` · `git add *` · `git add :/` ·
  `git commit -am` · `git stage -A` · `git -C . add -A`) 1개를 잘못 막았다(echo 로 찍는 글자).
  앞 16줄이 그 표다(번호 그대로). 그 뒤는 고치면서 더한 것 —
  ① 따옴표 안을 가려내다 진짜 명령을 놓치지 않는지 ② 커밋 글에 규칙 이름을 적어도 막히지 않는지.
2026-12-25(검토 뒤): 독립 검토가 찾은 놓침 · 느려짐을 [검토] 표와 [속도] 로 못 박았다
  (H2 가리기와 줄 잇기의 차례 · H3 여러 줄 커밋 글 뒤 · H4 배포 줄 사이에 낀 것 · H5 · H14 느려짐 ·
   H7 git 과 add 사이 · H8 :(top) · H9 줄여 쓴 긴 옵션과 빼기 경로). 막는 줄마다 통과해야 할 흔한 명령을 짝으로 둔다.
  [속도] 는 되짚기가 폭발하면 끝나지 않으므로, 따로 띄운 프로세스에서 재고 기다리는 시간을 둔다
  (멈추면 그때까지 잰 것만 돌아온다).
2026-12-25(검토 뒤 ②): H1 주석 걷기 · H6 파워셸 큰따옴표 · H10 까닭 글과 묶은 옵션 -qm · H12 빠르게 · H13 등록 줄.
  H11 — 훅의 갈래를 하나씩 망가뜨린 사본이 이 표에 잡히는지 보고, 못 잡던 갈래마다 [갈래] 에 줄을 더했다.
  [한계] 는 머리말에 적은 한계 그대로다(바람이 아니라 지금 동작) — 판정이 바뀌면 훅 머리말도 함께 고친다.
2026-12-25(검증 뒤 ③): 재현 검증이 찾은 것을 [검증 뒤] 표와 [속도] 로 못 박았다
  (R1 따옴표로 싼 셸 실행 파일 · $SHELL · R2 괄호 · 중괄호 · 백틱으로 이어 적힌 둘째 git · N1 「supabase@」 되풀이 ·
   N2 여러 줄 따옴표 글이 닫힌 줄의 명령 · 따옴표 밖의 넘긴 따옴표 · N3 글 돌리는 낱말 + 커밋 글 뒤의 -a ·
   W1 넘긴 따옴표로 싼 낱 인자). [한계] 셋(경로를 적은 add 뒤의 git · -m 바로 뒤가 아닌 여러 줄 글 뒤의 -a 둘)은
  이제 막으므로 [검증 뒤] 로 옮겼고, 새로 생긴 「글자여도 막힌다」 · 「못 보는 것」은 [한계] 에 더했다.
2026-12-25(검증 뒤 ④): 두 번째 재현 검증이 찾은 것을 [검증 뒤 ②] 와 [속도] 로 못 박았다
  (V2-1 큰따옴표 글 안의 명령 치환 속 큰따옴표 — 옛 판이 막던 꼴을 놓쳤다 · V2-2 여는 { ( 앞에서 끊긴 낱말을 「전부」 경로로
   읽어 파일을 짚은 명령을 막았다 — 낱말이 정말 이어지는 자리에서만 고쳤다(파워셸의 따옴표 밖 ( { 는 낱말의 끝이다) ·
   V2-3 · V2-4 망가뜨린 사본 둘이 살아남던 자리 · V2-5 시간은 길이에 비례한다 — 「20만 자」 줄).
  새 한계(백틱 치환 · 겹친 치환의 수와 길이 · 역빗금으로 넘긴 별표 · 치환 속 따옴표 글의 글자)는 [한계] 에 더했다.
2026-12-25(실제 세션 뒤 ⑤): 최종 훅을 실제 세션(임시 저장소 · --dry-run)에 걸어 보다 찾은 것을 [실제 세션 뒤] 와 [속도] 로 못 박았다
  (V3-1 빈칸 · ; 이 든 빼기 경로 — 따옴표 글을 낱말 하나로 접을 때 빼기 경로 표시가 사라져 「빼기 경로뿐」을 놓쳤다 ·
   V3-2 한 낱말로 싼 옵션 — "-am 글" · "--git-dir=my repo/.git" 의 옵션 이름이 사라져 경로 · 하위 명령으로 읽혔다.
   고치며 생긴 이웃: 줄여 쓴 긴 옵션(--mess)도 값을 받는 것으로 읽는다 — 값이 -a 로 시작하는 글이어도 옵션이 아니다 ·
   V3-3 빼기 경로뿐인 명령에 붙은 돌려 쓰기(2>&1 · > 파일) — 돌려 쓰는 곳을 경로로 세어 놓쳤다. 돌려 쓰기를 걷은 인자로도
   한 번 더 읽고, 돌려 쓰기의 & (>&)에서는 명령 조각을 끊지 않는다 ·
   V3-4 조각 정규식을 고쳤으니 잔 조각도 ; | & 에서 끊는 것을 못 박았다 · 여러 줄 따옴표 낱말도 같은 앞머리를 남긴다).
  예전 [한계] 줄 하나(빼기 경로에 붙여 쓴 >파일)는 이제 막으므로 [실제 세션 뒤] 로 옮겼다.
2026-12-25(끝 검증 뒤 ⑥): 끝 검증(진짜 git · 파워셸 · bash 로 재현)이 찾은 것을 [끝 검증 뒤] 표로 못 박았다 —
  줄 이름 앞의 id(A1 · B4 · N6 …)는 그 판정의 사례 번호다(HB-1 줄 끝 역빗금 · HB-2 한 줄 덩이 · 괄호에서 인자 끊기 +
   X1 끊은 뒤의 git 이어 보기 · HB-3 파워셸 *> · HB-4 걷지 못하는 주석 · HB-5 &> · >| · HB-6 git 뒤 돌려 쓰기 ·
   HB-8 망가뜨린 사본 넷이 살아남던 자리 · HB-9 괄호 식 · 치환 커밋 글). 고치며 생긴 「글자여도 막힌다」(J52)와
  「못 보는 것」(K1 K2 K3 K5), 그대로 남은 것(A5 B6 E6 · 드문 표기 H1~H11 — H4 는 이제 막는다)은
  [한계] 에 더했다.
2026-12-25(끝 검증 뒤 ⑦): 이번 묶음이 더한 자리마다 한 자리씩 틀리게 바꾼 훅 사본(변이 59개)을 돌려, 살아남은 변이를
  가르는 꼴을 진짜 git 으로 확인해 [끝 검증 뒤] 끝(MU-…)에 더했다. 이어 보기 횟수(MAX_CHAIN)를 넘는 덩이 · 낱말에 붙은
  백틱 + 줄바꿈 · 괄호 식 안의 | · 견주기에서 본 「끝이 역빗금인 폴더 + CRLF 다음 줄의 ..」은 [한계] 에 더했다.
2026-12-25(끝 검증 뒤 ⑧): [속도] 의 한도(SPEED_LIMIT)를 1.0초에서 3.0초로, 기다리는 시간(SPEED_WAIT)을 30초에서 60초로 올렸다.
  가장 느린 줄(파워셸 · 20만 자 heredoc 여는 꼴 7000개)은 기기 상태에 따라 두 배쯤 흔들리고 이번 묶음 뒤로 더 느려져, 다른 일과
  함께 돌면 1초를 넘었다(헛경보 — ⑦ 에서 변이 사본 59개를 돌린 출력 가운데 53개가 이 줄에서 1.01~1.90초).
  [속도] 가 잡으려는 것은 되짚기 · 되풀이 훑기가 터진 훅이다. 묶어 둔 상한을 하나씩 없앤 훅 사본 다섯(이어 보기 · supabase 사이의
  옵션 · 확실하지 않은 git · 그 뒤쪽 낱말 둘 · 겹친 치환의 수와 글자 합)으로 보니, 수천 번 꼴의 줄로는 4~9초라 한도와 가깝고
  이어 보기는 그런 줄이 없었다. 그래서 상한마다 「20만 자」 줄을 더했다(셋) — 상한을 없앤 사본은 그 줄에서 30초를 넘기거나
  끝나지 않는다. 겹친 치환 사본은 [속도] 로는 느려지지 않고 [한계] 두 줄이 잡는다.
2026-12-25(끝 검증 뒤 ⑨): 마지막 점검 · 되짚기가 진짜 git 으로 확인한 것을 [한계] 에 더했다(코드는 그대로) —
  K20 K21 K24 따옴표 없는 커밋 글에 붙여 쓴 }else · }catch · }while 뒤의 -a(Bash 도구 · 그 이름의 파일 없이도 전부 담긴다) ·
  C10 C11 빼기 경로와 파일 사이의 닫힌 덩이 주석(파워셸 · 진짜는 그 파일만인데 막는다) · S9 S9b 줄 끝이 역빗금인 여러 줄
  커밋 글의 다음 줄 git 글자(진짜는 그 파일만인데 막는다). C10 C11 을 풀려고 닫힌 덩이 주석을 정규식(<#.*?#>)으로 걷는 안은
  닫히지 않은 <# 가 많은 줄에서 제곱으로 느려(20만 자에 41초 · 파워셸 도구 82초) 넣지 않았고, 그 꼴을 [속도] 의 「20만 자」 줄로
  못 박았다. E6 줄 이름의 까닭을 바로잡았다(& 에서 끊은 앞 조각).
2026-12-26(autostash): 친구 결정으로 autostash 를 막는다 — 공유 체크아웃에서 남이 담아 둔 고침을 치웠다 되돌린다(색인을
  살리지 않아 apply --cached 로 고른 헝크가 흐트러지고, 되돌리다 충돌하면 남의 고침이 stash 에 남는다). [autostash] 표 —
  AS-1 pull · rebase · merge 의 --autostash(줄인 꼴 · 뒤에 적은 것) · AS-2 -c · --config-env · AS-3 git config 로 켜는 꼴 ·
  AS-4 글자 · AS-5 범위 밖(git stash — → 12-26 경로 없는 것은 막음 · [stash]). 「git 이 받는다 · 거절」은 git 2.52 를 스크래치 저장소에서 돌려 잰 것이다(pull · merge 는
  --au 부터, rebase 는 --autost 부터 받는다 · -c 키만 적으면 켬 · 빈 값은 끔 · pull.autoStash 키도 있다).
  못 보는 것(환경 변수로 넣는 설정 · .git/config 를 손으로 · --edit · 별칭 · include.path)과 확실하지 않아 막는 것은 [한계] 에.
2026-12-26(autostash 검토 뒤): 검토자가 진짜 git 2.52 로 짚은 구멍 셋을 [autostash] 에 못 박았다 — ① git config 는 첫 위치
  인자(새 꼴은 맨 앞 하위 명령 다음의 키)에서 옵션 읽기를 멈춘다(키 · 값 뒤의 --get · --unset-all 은 값틀, -1 · -0x1 은 값 —
  0 이 아닌 정수는 켬) · ② 값을 받는 긴 옵션의 줄인 꼴(--co … = --comment · set 의 --v = --value)의 값 자리에 온 --get ·
  ③ 키=값 전체를 따옴표로 싸고 빈칸(-c "rebase.autostash= 1" — git 은 정수 앞 빈칸을 건너뛴다). ③ 은 접는 글의 앞머리
  설정 키= 를 남겨 고쳤고(_fold), 키=값 꼴의 커밋 글 · 경로 줄(AS-4)로 add · commit 판정이 그대로임을 보인다. 한 줄 안의 별칭
  (-c "alias.up=… --autostash")도 막는다. --default 는 값을 받는다(--default yes --get 키 yes 는 읽기 — 지나감 줄).
  못 보는 것(절 이름 바꾸기 · git clone -c · 키 뒤에 붙여 쓴 따옴표 별칭 · 넘긴 글자 · 변수 · 경로 없는 git stash — → 12-26 막음)과 확실하지
  않아 막는 것(-c 값 자리의 빈 따옴표 · 따옴표 안 빈칸 뒤의 0 · 별칭의 --no-autostash)은 [한계] 에. WHY_AUTOSTASH 에
  「경로 없는 git stash 도 같다」를 넣고 다른 말을 줄여 길이(261)는 그대로다.
2026-12-26(autostash 둘째 검토 뒤): 다시 깨 보기 · 옛 훅(0ef71ca0)과 견주기에서 나온 것을 [autostash 둘째 검토 뒤] 표(AUTOSTASH2)에
  못 박았다 — AS-6 약해진 곳 되돌리기(pull · rebase · merge · config 를 하위 명령으로 읽으며 그 인자 뒤 같은 조각의 git 을 못 보던 것 ·
  파워셸 5.1 은 따옴표 밖의 따로 쓴 CR 에서 문장과 주석을 끝낸다 — 전부터 있던 틈 `-- a.js<CR>git add -A` 도 · 풀지 못한 git 의 창) ·
  AS-7 낱말 가운데서 열린 따옴표(-c rebase."autostash= 1") · AS-8 낱말에 붙은 빈 따옴표(--autostash"" · git ""add -A) · AS-9 값 끝의
  백틱(파워셸 =` 1) · AS-10 git rebase -x. 예전 [한계] 셋(git add ''-A 지나감 · -c rebase.autostash="" 막음 · rebase -x 지나감)은
  진짜 git 쪽으로 바뀌어 AS-8 · AS-10 으로 옮겼고, 확실하지 않아 막는 것(<다른 키> <autostash 키 이름> <켜는 값> · 파워셸 5.1 이 버리는
  홀로 선 빈 따옴표)과 add 뒤로는 git 을 찾지 않는 것은 [한계] 에 더했다.
2026-12-26(autostash 셋째 검토 뒤): 셋째 검토가 진짜 Git Bash · 파워셸 5.1 · git 2.52 로 찾은 것을 [autostash 셋째 검토 뒤]
  표(AUTOSTASH3)와 [속도] 의 「20만 자」 줄에 못 박았다 — AS-11 빈 따옴표만으로 된 낱말(지난 판 ea7194ac 가 연 구멍: -m '''' -a ·
  git -C '''' rebase --autostash) · AS-12 파워셸: 주석 안 따옴표가 CR 너머의 따옴표와 짝지어 CR 끊기를 막던 것 · AS-13 git rebase
  -x · --exec 를 쪼개거나(-""x · re""base) 줄여 쓴(--ex · --exe) 꼴 · AS-14 파워셸의 굽은 따옴표 · AS-15 따옴표 밖의 넘긴 글자
  (\\-A · `-A). 뒤의 셋은 전부터 있던 틈이다. 예전 [한계] 하나(--auto\\stash 지나감)는 진짜 쪽으로 바뀌어 AS-15 로 옮겼고,
  확실하지 않아 막는 것(git config rebase.autostash ''"" · set -x 가 있는 줄의 rebase)은 [한계] 에 더했다.
2026-12-26(autostash 넷째 검토 뒤): 지난 판(4a1aaebd)이 RUNS_TEXT 에 경계 없이 더한 --ex · --exe 가 어느 명령 줄에서나 따옴표 글을
  명령으로 읽게 한 거짓 막음(mytool --ex a.txt && echo "…")을 풀었다 — 낱말 rebase 가 함께 있을 때만 본다(AS-16 · 따옴표로 싼
  "--ex" 도 rebase 줄에서는 그대로 막는다). 넷째 검토가 진짜 Git Bash · 파워셸 5.1 로 돈 것을 확인한 전부터 있던 틈 여섯(파워셸
  연산자 뒤 · #> 뒤의 # 주석 · 따옴표로 싼 rebase 옵션 · 하위 명령 · bash 의 $'…' · $"…" · 글자 · 숫자 · - 밖의 넘긴 글자 · 넘긴
  빈칸으로 이은 낱말 · 파워셸의 넘긴 큰따옴표)과 해 없이 덜 막는 것(따옴표 없는 역빗금 윈도 경로 — bash 방식은 실행기로 보지
  않는다), 확실하지 않아 막는 것(rebase 가 있는 줄의 --ex)은 [한계] 에 더했다.
2026-12-26(마지막 견주기 뒤): 9fd6f0af 를 옛 훅 · 지난 훅과 견주어 짚은 것을 [한계] 에 적었다 — 낱말 가운데를 싼 --e"x" ·
  rebase 를 감춘 줄의 --ex(4a1aaebd 는 막았다) · rebase 줄이 아닌 git push · ls-remote 의 --ex · --exe(git 이 --exec 로 받는다)는
  지나감, 온전한 --exec(rebase 가 없어도)와 rebase 줄의 묶은 -ex(set -ex)는 막음. 코드는 바꾸지 않았다.
2026-12-26(경로 없는 git stash · 친구 결정): 공유 체크아웃에서 남이 담아 둔 고침까지 치우고 색인 없이 되돌리니(autostash 와
  같은 해) 막는다 — [stash] 표(STASH). ST-1 맨 git stash · 옵션으로 시작하는 꼴 · push 는 -- 뒤에 경로가 없으면 막고 ·
  ST-2 -S · --staged 는 경로가 있어도 막는다(2.52 로 잼: 경로를 무시하고 담긴 것을 모두 stash 에 넣어 남의 파일을 MM 으로) ·
  ST-3 save 는 늘 · ST-4 -- 뒤 경로가 전부 · 빼기 경로뿐 · 변수 · 치환뿐(비어 펼쳐지면 push --) · ST-5 확실하지 않아 막는 것
  (-m -- a.md · push a.md · --pathspec-from-file — 해가 없다) · ST-6 길(git 과 stash 사이 옵션 · git $G · 셸에 넘긴 글 · 따옴표 ·
  줄 잇기 · 덩이 · 주석 · 조각). 지나가는 것 — ST-7 list · show · pop · apply · drop · clear · branch · create · store · ST-8 경로를
  준 push · ST-9 git 이 거절하는 꼴(git stash a.md · li) · stash@{0} · ST-10 글자. 예전 [한계] 하나(경로 없는 git stash 지나감)와
  AS-5 의 맨 stash 줄은 막음으로 옮겼다. 목록(refs/stash)은 worktree 끼리 함께 쓴다(2.52 로 잼) — 번호 없는 pop · drop · clear 는
  막지 않고, 못 보는 것(별칭 · 글로브 · 변수로 만든 하위 명령 · xargs)과 확실하지 않아 막는 것(git $G 뒤의 낱말 stash 등)은
  [한계] 에. 셸 읽기 틈 일곱은 2026-12-26 친구 결정으로 고치지 않고 적어만 둔다.
2026-12-26(stash 리뷰 뒤): 세 리뷰(진짜 셸 · 옛 판 견주기 · 문서)가 짚은 것을 못 박았다 — ST-4 변수 · 치환이 든 경로는 어디에
  들었든 막는다(./$F · :/$F · "./$F" · ./${F} · 파워셸 ./$null · .\\$($null) — revA 가 진짜 셸로 잼: 비면 전부를 치움 · a.md ./$F · docs/$F 도 ·
  예전 ST-8 「경로 + 변수」는 막음으로 옮겼다 · 경로는 글자로). 지나가게 바로잡은 것 — 빈 따옴표는 변수가 아니다(git stash '' -- a.js) ·
  bash 방식은 빈 인자를 버리지 않는다(-m '' -- a.md · git stash "" · push -- '' 는 Bash 도구에서 지나간다 — a.md 만 치우거나 git 이
  거절한다 · 파워셸 도구는 5.1 이 버리니 그대로 막는다) · @ 는 파워셸 방식에서 낱말 첫머리일 때만 변수다(bash 의 @files ·
  file@2x.png 는 글자). ST-7 에 export · import(2.52 로 잼: 치우지 않는다). [한계] 에 드문 경로 꼴(x/.. · ':.' · ':(icase).' ·
  ':(top,icase)' · ':(attr:x,exclude)a.md' · 파워셸 '.'a.md · bash {,} · ~+ · & (Get-Command git) stash · git (echo stash))과
  git add ./$F 를 적어만 두었다. [속도] 에 stash 되풀이 20만 자 둘(git stash list; · git stash push -- a.md;)과 heredoc 여는 꼴의
  _scan 부름 수(bash 2 · 파워셸 4 — stash 낱말이 없는 줄은 접은 사본이 옛 판과 같아 겹친 사본을 뺀다 · 지난 판은 3 · 6)를 더했다.
2026-12-26(둘째 리뷰 뒤): 둘째 리뷰(진짜 셸 · 견주기 · 문서)가 짚은 것을 못 박았다 — V1 돌려 쓰기 대상은 경로가 아니다(파워셸
  push -- a.md 2>$null · > $null · *> $null · $null = … · bash > "$LOG" · 2>"$ERR" · &>"$LOG" · >> $LOG 는 지나간다 — 진짜로 a.md 만 ·
  변수 검사는 돌려 쓰기를 걷은 사본에서만 · push -- 2>$null · ./$F 2>/dev/null · ./$F>/dev/null 은 그대로 막는다). V2 Bash 도구에서
  부른 powershell · pwsh 의 따옴표 글은 파워셸 방식으로도 읽는다(-Command "git stash push -- ''" · '… -- @x' — 5.1 이 '' 를 버리고
  빈 @배열을 펼쳐 전부를 치운다 · 지난 판이 연 틈 — 그래서 H6 · AS-6 의 Bash 도구 줄(pwsh -c 의 "C:\\x\\" — 있는 경로면 진짜로 git add 가 돈다 ·
  powershell -Command 글 안의 CR — Git Bash 에서 넘기면 CR 이 사라져 git add 는 돌지 않는다 · 셋째 리뷰가 잼 · 해 없이 막는 줄)도 이제 막는다 · 예전에는 bash 통과). [한계] 에 파워셸 쉼표 배열(.,'' · '.','' · '',.) · bash 낱말 가운데 줄 잇기
  (git st\\↵ash · git ad\\↵d -A)와 해 없이 막히는 것(파워셸 커밋 글의 `$ · 저장소 뿌리를 치환으로 만든 경로)을 적어만 두었다.
2026-12-26(셋째 리뷰 뒤): 셋째 리뷰(진짜 셸 · 견주기)가 짚은 것을 못 박았다 — V2 Bash 도구 줄의 실행기(powershell · pwsh)는 줄마다
  한 번, 따옴표 글을 가린 사본에서 찾는다(다른 따옴표 글 안에만 든 낱말은 실행기가 아니다 · 따옴표 글마다 4000자 창을 다시 훑던 것은
  없앴다 — V2-speed). 찾으면 그 줄의 따옴표 글 모두와 줄 통째를 파워셸 방식으로도 읽는다 — A 표준 입력(… | powershell -Command - ·
  -Command - <<'EOF') · B 따옴표 없는 낱말(-Command git stash push -- @x · bash -c 'powershell -c …')을 막는다(3735412a 가 막고
  13f236bb 가 연 틈). V1 따옴표 안의 > < 와 넘긴 \\> · `> 는 돌려 쓰기가 아니다(push -- "a>$F" · a.md '>' $F 는 막는다). D bash 의
  이름 붙인 fd({fd}>x)도 돌려 쓰기다. [한계] 에 -EncodedCommand(-enc · -ec)를 적어만 두었다. [속도] 에 Bash 도구 pwsh -c 'x y' 뒤
  서로 다른 따옴표 글 20만 자를 더했다.
2026-12-26(넷째 리뷰 뒤 — 판정은 그대로): 넷째 리뷰(진짜 셸 · 견주기 · 문서)가 짚은 것을 [한계] 와 [속도] 에 적었다(훅은 머리말만
  고쳤다) — 이름이 글자로 안 보이는 실행기(${P:-powershell} · p"owershell" · "$(command -v powershell)")와 큰따옴표 안 $( ) 안의
  큰따옴표 파워셸 글은 지나간다(넷째 리뷰가 진짜 셸로 잼: 전부를 치운다 · 적어만 둠). 실행기가 든 Bash 줄은 bash 글도 파워셸 방식으로
  읽혀 push -- @types/a.md · -m '' -- a.md · push -- {a,b}.md 가 해 없이 막힌다. git restore --source='stash@{0}'
  --worktree -- a.md · git stash drop 'stash@{0}' 는 지나간다(restore 는 되돌리기로 권하지 않는다 — 받은 고침을 덮는다 · 12-27). [속도] 에 Bash 도구 pwsh -c x; 뒤
  heredoc 여는 꼴 7000개(20만 자 — 실행기가 든 줄은 줄 통째를 한 번 더 읽어 약 2배)를 더했다.
2026-12-27(git add · stage 경로의 변수 · 치환 · 친구 결정): ./$F 는 비면 ./ 가 되어 남의 고침까지 담는다(stash 와 같은 틈) —
  [add 경로 변수] 표(ADDVAR)에 막는 꼴(AV-1~5) · 해 없이 막히는 꼴(AV-6) · 지나가는 꼴(AV-7)을 못 박았다. 예전에 지나가던 줄
  (V2-2 ./$(…) · [한계] 의 git add "$PWD" · $(pwd) · $(git diff --name-only) · K3 파워셸 & { git add $args } else -A · AS 틈3 의
  add 셋 · ST [한계] git add ./$F)은 막음으로 옮겼다. 따옴표 글 안의 치환(git add "$(pwd)")은 줄에 add · stage 낱말이 있으면
  변수 표시를 남겨 본다(ADD_LETTERS). 셸 틈 여섯(낱말 가운데 줄 잇기 · 파워셸 쉼표 배열 · -EncodedCommand · 이름이 글자로 안
  보이는 실행기 둘 · 큰따옴표 안 $( ) 안의 파워셸 글)은 고치지 않고 적어만 두고, 공유 체크아웃의 pop · apply 도 막지 않는다(같은 날
  친구 결정 — 그 [한계] 줄은 그대로). 까닭 글 WHY_ADD 는 240자 안으로(검증 뒤 267자 — WHY_MAX). [속도] 에 add 줄의 따옴표 변수 표시 넷을 더했다.
  곁에서 바뀐 것 — R2 함수의 "$1" · V2-1 치환 뒤의 "$x" 는 해 없이 막혀 AV-6 으로(두 줄은 경로를 글자로 바꿔 남겼다), 셸 읽기 틈
  가운데 add 쪽 넷(파워셸 백틱 꼴 `. · `:/ · 넘긴 큰따옴표 둘 — 진짜는 전부를 담는다)은 백틱이 든 경로라 막혀 AV-8 로, H6 · AS-15 는
  bash 방식으로도 막는다(닫히지 않은 백틱 치환 — 문법 오류라 해 없음). 한도 줄 UNSURE4 는 $ 없는 꼴(git --x y)로 바꿨다 — git $a 꼴은
  뒤의 $a 가 add 의 경로 자리라 막혀 한도를 못 잰다(한도를 다섯으로 올린 사본은 여전히 막는다 — 12-27 잼).
  다섯 갈래 검증 뒤(같은 날) — 고친 것을 AV-9~13 에 못 박았다: AV-9 파워셸 괄호 식 경로(git add (git diff --name-only) 는 -u ·
  (pwd) 는 전부 — 옛 판도 지나가던 틈 · 예전 대조 줄 X-i (Get-ChildItem *.js) 도 막음으로 옮겼다), AV-10 옵션 이름 자리의 변수
  (git add --$X · stash 의 --$X · -$X — --staged 일 수 있다), AV-11 글에 적은 인라인 코드(`git add`는 — 닫는 백틱에서 끊어
  지나가게 했다가 셋째 검증 뒤 걷어 v1 처럼 해 없이 막는다 · 아래), AV-12 파워셸 닫힌 덩이 주석 뒤의 $F(24604ed3 은 지나감 — 주석 글의 $ 는 예전처럼
  막는다: 「변수는 주석에서 자른 사본에서만」으로 고친 첫 판은 AV-14 의 git add "#" ./$F · ""#x · 줄 잇기 뒤 # 꼴을 놓쳐 되돌렸다 —
  고친 뒤 대조가 찾은 이번 판의 회귀), AV-13 add 낱말이 든 줄의
  -c rebase."x $Y"(접은 글의 변수 표시 $ 때문에 앞머리를 못 읽어 지나가던 것 — 24604ed3 이 만든 회귀). [한계] 의 「확실하지 않은
  git 넷째」 줄도 git --x y 꼴로 바꿨다(git $a 꼴은 add 의 경로 $a 로 막혀 한도를 낮춘 사본을 못 잡았다). [속도] 에 인라인 코드
  줄 · 닫힌 덩이 주석 줄을 더했다(덩이 주석을 정규식으로 걷은 첫 고침은 닫히지 않은 <# 10만 개에서 40초 — 한 번 훑는 꼴로 바꿨다).
  둘째 검증 뒤(같은 날 · 여덟 갈래) — AV-15: 인라인 코드 끊기의 첫 판은 하위 명령 앞의 가장 가까운 git 낱말을 조각
  첫머리부터 세어, 치환 가운데서 시작한 조각(X=`true;` git add `true` .) · 앞 옵션 값의 치환 안 git(git -C `git rev-parse …` add `…`)
  · 넘긴 것처럼 보이는 백틱(X='\\'`true` …) · 결과가 명령인 치환(`echo git add` -A)을 지나보냈다(진짜는 전부 — 24604ed3 은 막았다).
  그 판은 그 git 낱말이 여는 백틱으로 시작할 때만 끊고 조각 앞 글의 백틱도 세게 고쳤다(셋째 검증 뒤 끊기째 걷었다 · 아래). AV-16: 5.1 로 잰 파워셸 틈 — 단항 쉼표
  · 빈 글 뒤의 @(…) · 쉼표 뒤의 괄호 식 · 유니코드 빈칸 뒤의 괄호 식 · --% 뒤의 %F% · 여러 줄 덩이 주석(v1 · 옛 판도 지나갔다).
  AV-9 의 a.md,(pwd) 는 5.1 이 한 인자로 넘겨 해 없이 막는 줄로 이름을 바로잡았다. [한계] 끝에 친구 결정 전인 옛 틈 여덟 줄(쉼표 뒤의
  -A · . · 'a.md'(pwd) · docs/(pwd) · $(which git) · ${GIT:-git} · 옵션 값 치환 안의 | — 대조 한 줄)을 더했다. 끝 대조(무작위
  명령으로 돌연변이와 견줌)가 찾은 옛 틈 셋 — 하위 명령 자리의 변수 · $( ) 치환 · 안에 ; 가 든 백틱 치환(git $X -A ·
  git $(echo add) -A · git `true; echo add` -A) — 도 [한계] 끝에 적었다. [속도] 에 조각 앞 글의 백틱 줄 · 덩이 주석을 걷은
  사본 줄 둘을 더했다.
  셋째 검증 뒤(같은 날 · 네 갈래 + 반박) — AV-17: 인라인 코드 끊기는 백틱 홀짝을 bash 와 똑같이 세지 못해(줄 끝 백틱을 줄 잇기로
  지운다 · 커밋 글이 아닌 heredoc 본문 · 따옴표 든 주석 · $'…\\'…' · 겹친 큰따옴표) X=`pwd`⏎`a;`git add `pwd` 같은 꼴을 다시
  지나보냈고, 끊은 뒤 git`` 에 붙은 낱말(`git add a.md`git`` add -A)과 파워셸 백틱 벗기기와 겹친 ``git add `.(pwd)`` 도 그랬다
  (진짜는 모두 전부 — 2.52 · 5.1 로 잼 · v1 은 막았다). 끊기와 벗기기를 걷어 v1 처럼 읽는다 — AV-11 · AV-15 의 인라인 코드 글은
  해 없이 막히는 줄로 옮겼다(기본 커밋 꼴 -m "$(cat <<'EOF' …)" · -F 파일 · 파워셸 -m @'…'@ 은 지나간다 — 지나감 줄을 더했다).
  --% 뒤의 %F% 는 --% 가 있을 때만 본다(늘 보던 판은 docs/%EC%A0%9C.md · 'a%20b.md' 를 해 없이 막았다 · 따옴표로 싼 '--%' 와 이름에
  빈칸이 든 %A B% 도 막는다). 인자에서 닫힌 덩이 주석을 걷은 사본을 되살렸다(명령 전체의 사본은 앞 글의 따옴표 안 '<#' 와 짝을
  지어 git 낱말째 걷는다 — echo '<#'; git add a.md <# x #> ./$F · 옛 판부터의 틈). 같은 줄 덩이 주석 안의 괄호 · here-string 글의
  빈칸 뒤 괄호는 해 없이 막히는 줄로 못 박았다.
2026-12-27(commit 경로 자리의 변수 · 치환과 add · stage 의 --pathspec-from-file · 친구 결정 「두 가지 다 막아 주세요」) — AV-18:
  git commit -m x -- ./$F 는 F 가 비면 추적 파일을 모두 커밋하고, git add --pathspec-from-file=list 는 목록의 경로를 모두 담는다
  (2.52 로 잼 · 줄인 --pathspec-fr 부터 받고 더 짧은 꼴은 겹쳐 거절 — 막아도 해가 없다). commit 도 add 와 같은 변수 검사를 받는다
  (경로 · 옵션 이름 자리 --$X · 파워셸 괄호 식 · @ · --% 뒤 %F% · 따옴표 글 안의 치환은 줄에 commit 낱말이 있으면 표시를 남긴다) —
  커밋 글 · 옵션 값(-m · -F · --author · --date · --trailer · --fixup · -C · -S 키)과 git -C · 돌려 쓰기 대상의 변수는 경로가 아니다.
  예전 줄 AS [한계] 틈3 의 commit $'-a' · V3-2 의 한 낱말로 싼 "--pathspec-from-file=…" 는 막음으로 옮겼다. commit 의
  --pathspec-from-file(목록의 파일을 모두 커밋 — 2.52 로 잼)은 친구가 정할 일이라 [한계] 끝에 지나감으로 적었다.
2026-12-27(commit 의 --pathspec-from-file · 친구 결정 「네」) — AV-19: git commit -m x --pathspec-from-file=list.txt 도 목록의
  파일을 모두 커밋한다(2.52 로 잼 · 줄인 --pathspec-fr 부터 받고 더 짧은 --pa … --pathspec-f 는 --patch · --pathspec-file-nul 과
  겹쳐 거절 — 막아도 해가 없다 · --no-pathspec-from-file 은 목록을 쓰지 않아 지나간다). [한계] 끝의 그 줄을 막음으로 옮기고,
  값 옵션 목록(COMMIT_VALUE_OPTS — 값이 점이어도 지나간다)에서 뺐다.
"""
import contextlib
import importlib.util
import io
import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path

T0 = time.perf_counter()
sys.stdout.reconfigure(encoding="utf-8")
sys.stderr.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
HOOK = ROOT / ".claude" / "hooks" / "guard-bash.py"
if "--hook" in sys.argv:
    HOOK = Path(sys.argv[sys.argv.index("--hook") + 1]).resolve()

BLOCK, PASS = "막음", "통과"

# (번호, 명령, 기대) — 스터디 표 16줄
TABLE = [
    (1, "git add -A", BLOCK),
    (2, "git add --all", BLOCK),
    (3, "git add .", BLOCK),
    (4, "git  add   -A", BLOCK),
    (5, "git add app.js -A", BLOCK),
    (6, "git add -- app.js style.css", PASS),
    (7, "git add -u", BLOCK),
    (8, "git add *", BLOCK),
    (9, "git add :/", BLOCK),
    (10, 'git commit -am "msg"', BLOCK),
    (11, "git stage -A", BLOCK),
    (12, "git -C . add -A", BLOCK),
    (13, "supabase functions deploy api", BLOCK),
    (14, "npx supabase functions deploy api --no-verify-jwt", BLOCK),
    (15, "python tools/deploy-fn.py api --dev", PASS),
    (16, 'echo "git add -A 는 쓰지 않는다"', PASS),
]

HEREDOC_COMMIT = (
    'git commit -m "$(cat <<\'EOF\'\n'
    "훅: git add -u 와 git commit -a 도 막는다\n"
    "\n"
    "supabase functions deploy 직접 부르기는 그대로 막는다.\n"
    "EOF\n"
    ')" -- .claude/hooks/guard-bash.py'
)
PS_HERESTRING_COMMIT = (
    "git commit -m @'\n"
    "훅: git add -u 와 git commit -a 도 막는다\n"
    "'@ -- .claude/hooks/guard-bash.py"
)

# (이름, 명령, 기대) — 고치면서 더한 것
MORE = [
    # ① 진짜 명령은 따옴표·이음줄·다른 명령 뒤에 있어도 막는다
    ("셸에 글로 넘긴 명령", 'bash -c "git add -A"', BLOCK),
    ("찍은 글을 셸로 넘김", 'echo "git add -A" | sh', BLOCK),
    ("따옴표로 싼 점", 'git add "."', BLOCK),
    ("따옴표로 싼 -A", "git add '-A'", BLOCK),
    ("다른 명령 뒤", 'cd sub && git add . && git commit -m "x"', BLOCK),
    ("커밋 글 뒤의 -a", 'git commit -m "msg" -a', BLOCK),
    ("commit --all", "git commit --all -m x", BLOCK),
    ("commit -a 만", "git commit -a", BLOCK),
    ("add --update", "git add --update", BLOCK),
    ("add -u --dry-run", "git add -u --dry-run", BLOCK),
    ("묶은 짧은 옵션 -nu", "git add -nu", BLOCK),
    ("커밋 글에 ; 가 있고 뒤에 진짜 명령", 'git commit -m "a; b" && git add -A', BLOCK),
    ("명령 치환 안", 'echo "$(git add -A)"', BLOCK),
    ("줄 잇기(역빗금)", "git add \\\n  -A", BLOCK),
    ("git -c 옵션 뒤", "git -c core.autocrlf=false add -A", BLOCK),
    ("경로 자리에 점 — commit", "git commit -m x -- .", BLOCK),
    ("윗 폴더 통째", "git add ..", BLOCK),
    ("git.exe", "git.exe add -A", BLOCK),
    ("커밋 글을 붙여 쓴 뒤의 -a", 'git commit -m"two words" -a', BLOCK),
    ("빈 커밋 글 뒤의 -a", 'git commit -m "" -a', BLOCK),
    ("묶은 짧은 옵션 -qam", 'git commit -qam "x"', BLOCK),
    ("따옴표로 싼 점 — commit", 'git commit -m x -- "."', BLOCK),
    ("돌려 쓰기에 붙은 -A", "git add -A>/dev/null", BLOCK),
    ("따옴표로 싼 git 경로", '& "C:\\Program Files\\Git\\bin\\git.exe" add -A', BLOCK),
    ("따옴표로 싼 git", '"git" add -A', BLOCK),
    ("heredoc 커밋 글 뒤의 진짜 명령", "git commit -m \"$(cat <<'EOF'\nmsg\nEOF\n)\" && git add -A", BLOCK),
    ("heredoc 끝이 어긋난 꼴", "git commit -m \"$(cat <<'EOF'\nmsg\nEOF\n)x\"; git add -A; "
                        "echo \"$(cat <<'EOF'\nfoo\nEOF\n)\"", BLOCK),
    ("파워셸 따옴표 넘기기(`\")", 'Write-Host "a `" b" ; git add -A ; Write-Host "c `" d"', BLOCK),
    ("작은따옴표가 든 글 뒤", "echo \"it's\" && git add -A && echo 'ok'", BLOCK),
    ("then 뒤", "if true; then git add -A; fi", BLOCK),
    ("괄호 안", "(git add -A)", BLOCK),
    ("글을 변수에 담아 돌림", '$c = "git add -A"; iex $c', BLOCK),
    ("--dry-run 을 붙여도", "git add -A --dry-run", BLOCK),
    # ② 글자일 뿐인 것 · 경로를 적은 것은 막지 않는다
    ("판 올리기 커밋", 'git commit -m "release: v3.849" -- index.html app.js sw.js', PASS),
    ("커밋 글을 파일로", "git commit -F msg.txt -- a.js b.js", PASS),
    ("커밋 글에 & 가 있어도 규칙 이름이 없으면", 'git commit -m "A & B 를 고침" -- a.js', PASS),
    ("--author 에 따옴표", 'git commit -m "x" --author="A B <a@b.c>" -- a.js', PASS),
    ("-m 두 번", 'git commit -m "a" -m "b c" -- x.js', PASS),
    ("-uno 는 -a 가 아니다", "git commit -uno -m x -- a.js", PASS),
    ("diff 의 점은 add 가 아니다", "git diff --cached -- .", PASS),
    ("일부만 고르는 패턴", "git add '*.md'", PASS),
    ("뿌리부터 적은 파일 하나", "git add :/docs/notes/a.md", PASS),
    ("조각 골라 담기", "git add -p app.js", PASS),
    ("내 헝크만 담기", "git apply --cached my.patch", PASS),
    ("커밋 글에 규칙 이름", 'git commit -m "docs: git add -A 금지를 적음" -- docs/notes/dev-deploy.md', PASS),
    ("커밋 글에 배포 명령 이름", 'git commit -m "fix: supabase functions deploy 를 직접 부르지 않는다" -- a.md', PASS),
    ("커밋 글을 heredoc 으로", HEREDOC_COMMIT, PASS),
    ("커밋 글을 파워셸 here-string 으로", PS_HERESTRING_COMMIT, PASS),
    ("글자 찾기", 'grep -rn "git add -A" docs/', PASS),
    ("commit --amend", "git commit --amend --no-edit", PASS),
    ("경로를 적은 커밋", 'git commit -m "msg" -- app.js', PASS),
    ("경로 둘을 담기", "git add .claude/hooks/guard-bash.py tests/guard-bash.test.py", PASS),
    ("./ 로 시작하는 파일", "git add ./app.js", PASS),
    ("점으로 시작하는 파일", "git add .gitignore", PASS),
    ("폴더 하나", "git add -- docs/", PASS),
    ("log --all 은 add 가 아니다", "git log --all --oneline", PASS),
    ("상태 보기", "git status; git diff --cached", PASS),
]

EOFQ = "git commit -m \"$(cat <<'EOF'\n%s\nEOF\n)\""     # heredoc 커밋 글(%s = 글)
PSQ = "git commit -m @'\n%s\n'@"                         # 파워셸 here-string 커밋 글

# (이름, 명령, 기대) — 독립 검토가 찾은 것(2026-12-25). 이름 앞머리가 발견 번호다.
REVIEW = [
    # H2 — 커밋 글 가리기가 줄 잇기보다 먼저다(글의 끝 줄이 백틱 · 역빗금으로 끝나도 끝 표지를 찾는다)
    ("H2 heredoc 글 끝 줄이 백틱 — 뒤의 진짜 명령", EOFQ % "fix: `foo`" + " -- a.js && git add -A && " + EOFQ % "둘째", BLOCK),
    ("H2 here-string 글 끝 줄이 백틱 — 뒤의 진짜 명령", PSQ % "fix: `foo`" + " -- a.js; git add -A; " + PSQ % "둘째", BLOCK),
    ("H2 heredoc(끝 줄 백틱) 뒤의 -a", EOFQ % "fix: `foo`" + " -a", BLOCK),
    ("H2 here-string(끝 줄 백틱) 뒤의 -a", PSQ % "fix: `foo`" + " -a", BLOCK),
    ("H2 heredoc 글 끝 줄이 역빗금 — 뒤의 진짜 명령", EOFQ % "경로 C:\\x\\" + " -- a.js && git add -A && " + EOFQ % "둘째", BLOCK),
    ("H2 끝 줄이 백틱인 글에 적은 규칙 이름", EOFQ % "끝이 백틱: git add -A 는 `막는다`" + " -- a.js", PASS),
    ("H2 가운데 줄이 백틱으로 끝나는 글", EOFQ % "`git add -A`\n를 막는다" + " -- a.js", PASS),
    ("H2 명령 줄을 이은 heredoc 커밋 뒤의 -a", "git commit \\\n  -m \"$(cat <<'EOF'\nmsg\nEOF\n)\" \\\n  -a", BLOCK),
    ("H2 -m 뒤에서 줄을 이은 heredoc 뒤의 -a", "git commit -m \\\n\"$(cat <<'EOF'\nmsg\nEOF\n)\" -a", BLOCK),
    ("H2 -m 뒤에서 줄을 이은 heredoc 글의 규칙 이름", "git commit -m \\\n\"$(cat <<'EOF'\ngit add -A 금지\nEOF\n)\" -- a.js", PASS),
    ("H2 백틱으로 줄을 이은 here-string 커밋 뒤의 -a", "git commit `\n -m @'\nmsg\n'@ `\n -a", BLOCK),
    ("H2 빈 here-string 이 뒤의 진짜 명령을 삼키지 않는다", "git commit -m @'\n'@ -- a.js; git add -A; " + PSQ % "둘째", BLOCK),
    ("H2 빈 heredoc 뒤의 진짜 명령", "git commit -m \"$(cat <<'EOF'\nEOF\n)\" -- a.js && git add -A && " + EOFQ % "둘째", BLOCK),
    # H3 — 여러 줄 따옴표 커밋 글 뒤에 붙은 -a · . 도 본다
    ("H3 여러 줄 큰따옴표 글 뒤의 -a", 'git commit -m "여러 줄\n\n본문" -a', BLOCK),
    ("H3 여러 줄 큰따옴표 글 뒤의 점", 'git commit -m "여러 줄\n\n본문" .', BLOCK),
    ("H3 여러 줄 큰따옴표 글 뒤의 -- 점", 'git commit -m "여러 줄\n\n본문" -- .', BLOCK),
    ("H3 여러 줄 작은따옴표 글 뒤의 -a", "git commit -m '여러 줄\n\n본문' -a", BLOCK),
    ("H3 파워셸 @\"…\"@ 글 뒤의 -a", 'git commit -m @"\n제목\n"@ -a', BLOCK),
    ("H3 표지에 따옴표 없는 heredoc 뒤의 -a", 'git commit -m "$(cat <<EOF\nmsg\nEOF\n)" -a', BLOCK),
    ("H3 -qm heredoc 뒤의 -a", "git commit -qm \"$(cat <<'EOF'\n고침\nEOF\n)\" -a", BLOCK),
    ("H3 --message= 여러 줄 글 뒤의 -a", 'git commit --message="제목\n본문" -a', BLOCK),
    ("H3 셸에 넘긴 글 안의 여러 줄 커밋 글 뒤 -a", "bash -c 'git commit -m \"제목\n본문\" -a'", BLOCK),
    ("H3 여러 줄 큰따옴표 글 + 경로", 'git commit -m "여러 줄\n\n본문" -- a.js', PASS),
    ("H3 여러 줄 작은따옴표 글 + 경로 둘", "git commit -m '여러 줄\n본문' -- a.js b.js", PASS),
    ("H3 글 안의 - 항목 줄", 'git commit -m "제목\n\n- 항목 하나\n- 항목 둘" -- a.js', PASS),
    ("H3 -m 둘(뒤가 여러 줄)", 'git commit -m "a" -m "b\nc" -- x.js', PASS),
    ("H3 글 안에 넘긴 따옴표", 'git commit -m "say \\"hi\\"\nbody" -- a.js', PASS),
    ("H3 글 안의 점", 'git commit -m "첫 줄\n둘째 줄 . 끝" -- a.js', PASS),
    ("H3 담고 · 여러 줄 글로 커밋하고 · 올리기", 'git add -- a.js && git commit -m "제목\n\n본문" && git push origin main', PASS),
    ("H3 파워셸 @\"…\"@ 글 + 경로", 'git commit -m @"\n제목\n\n본문\n"@ -- a.js', PASS),
    ("H3 tag -a 의 여러 줄 글(commit 이 아니다)", 'git tag -a v1 -m "릴리스\n본문"', PASS),
    # H14 — 따옴표 글 읽기를 다시 짰다: 닫지 않은 큰따옴표 뒤의 작은따옴표 글은 여전히 글이다
    ("H14 닫지 않은 큰따옴표 뒤의 작은따옴표 글", "echo \\\" ; git add 'a . b'", PASS),
    ("H14 닫지 않은 큰따옴표 뒤의 진짜 명령", "echo \\\" ; git add -A ; echo 'ok'", BLOCK),
    # H4 — supabase 와 functions · deploy 사이에 판 번호 · 옵션이 끼어도 본다
    ("H4 npx supabase@latest", "npx supabase@latest functions deploy api", BLOCK),
    ("H4 npx -y supabase@2", "npx -y supabase@2 functions deploy api", BLOCK),
    ("H4 --project-ref 를 앞세움", "supabase --project-ref abc functions deploy api", BLOCK),
    ("H4 --workdir . 을 앞세움", "supabase --workdir . functions deploy api", BLOCK),
    ("H4 --debug 를 앞세움", "supabase --debug functions deploy api", BLOCK),
    ("H4 --experimental 을 앞세움", "supabase --experimental functions deploy api", BLOCK),
    ("H4 functions 와 deploy 사이의 옵션", "supabase functions --project-ref x deploy api", BLOCK),
    ("H4 따옴표로 싼 실행 파일 경로", '& "C:\\Program Files\\Supabase\\supabase.exe" functions deploy api', BLOCK),
    ("H4 supabase.ps1", "supabase.ps1 functions deploy api", BLOCK),
    ("H4 functions list", "supabase functions list", PASS),
    ("H4 functions serve", "supabase functions serve api --env-file .env", PASS),
    ("H4 functions download", "supabase functions download api", PASS),
    ("H4 functions new deploy-helper", "supabase functions new deploy-helper", PASS),
    ("H4 --debug functions list", "supabase --debug functions list", PASS),
    ("H4 functions logs --project-ref", "supabase functions logs api --project-ref abc", PASS),
    ("H4 경로 글자 supabase/functions", "grep -rn x supabase/functions --include=deploy*", PASS),
    ("H4 경로 글자 뒤의 배포 가드", "ls supabase/functions/api && python tools/deploy-fn.py api --dev", PASS),
    ("H4 db push", "supabase db push --dry-run", PASS),
    # H5 — 경로 '전부' 표기는 그대로 막고, 깊은 상대 경로는 통과한다(느려짐은 아래 [속도])
    ("H5 ./", "git add ./", BLOCK),
    ("H5 ../..", "git add ../..", BLOCK),
    ("H5 ./.", "git add ./.", BLOCK),
    ("H5 .\\ (파워셸)", "git add .\\", BLOCK),
    ("H5 ./*", "git add ./*", BLOCK),
    ("H5 **/*", "git add **/*", BLOCK),
    ("H5 깊은 상대 경로의 파일", "git add ../../docs/notes/a.md", PASS),
    # H7 — git 과 add 사이를 풀지 못하면 막는 쪽으로. add · commit 이 인자 글자일 뿐인 흔한 꼴은 통과
    ("H7 -C 값이 따옴표 없는 명령 치환", "git -C $(git rev-parse --show-toplevel) add -A", BLOCK),
    ("H7 -C 값에 역빗금으로 넘긴 빈칸", "git -C /c/My\\ Folder add -A", BLOCK),
    ("H7 --attr-source HEAD", "git --attr-source HEAD add -A", BLOCK),
    ("H7 --config-env 이름=변수", "git --config-env core.x=VAR add -A", BLOCK),
    ("H7 --super-prefix x/", "git --super-prefix x/ add -A", BLOCK),
    ("H7 파워셸 --%", "git --% add -A", BLOCK),
    ("H7 겹친 명령 치환 값", 'git -C "$(dirname "$(git rev-parse --git-common-dir)")" add -A', BLOCK),
    ("H7 모르는 옵션의 값 뒤", "git --some-new-option value commit -am x", BLOCK),
    ("H7 -C 값이 백틱 명령 치환", "git -C `pwd -P` add -A", BLOCK),
    ("H7 값 자리에 add(값인지 명령인지 모른다)", "git --git-dir add -A", BLOCK),
    ("H7 git 바로 뒤가 변수", "git $GIT_OPTS add -A", BLOCK),
    ("H7 낱말 하나짜리 옵션 둘 뒤", "git --no-pager -P add -A", BLOCK),
    ("H7 git 바로 뒤가 변수 + 경로를 적은 add", "git $GIT_OPTS add -- a.js", PASS),
    ("H7 -c commit.설정 값은 하위 명령이 아니다", "git -c commit.gpgsign=false diff --stat -- .", PASS),
    ("H7 -c commit.설정 뒤의 진짜 commit -a", "git -c commit.gpgsign=false commit -a -m x", BLOCK),
    ("H7 -C 명령 치환 뒤 grep commit -- .", "git -C $(git rev-parse --show-toplevel) grep -n commit -- .", PASS),
    ("H7 --git-dir=명령 치환 뒤 add -A", "git --git-dir=$(git rev-parse --git-dir) add -A", BLOCK),
    ("H7 -C $(pwd) status", "git -C $(pwd) status", PASS),
    ("H7 -C 넘긴 빈칸 status", "git -C /c/My\\ Folder status", PASS),
    ("H7 -C 명령 치환 status", "git -C $(git rev-parse --show-toplevel) status", PASS),
    ("H7 -C 넘긴 빈칸 + 경로를 적은 add", "git -C /c/My\\ Folder add -- a.js", PASS),
    ("H7 -C 명령 치환 + 경로를 적은 add", "git -C $(git rev-parse --show-toplevel) add -- a.js", PASS),
    ("H7 log --grep=add -A 3", "git log --grep=add -A 3", PASS),
    ("H7 grep -A 2 commit", "git grep -A 2 commit", PASS),
    ("H7 --no-pager log --grep add -A 3", "git --no-pager log --grep add -A 3", PASS),
    ("H7 -C 폴더 grep -A 2 commit -- .", "git -C ../x grep -n -A 2 commit -- .", PASS),
    ("H7 --no-pager show -- .", "git --no-pager show --stat HEAD -- .", PASS),
    ("H7 -c 값 diff -- .", "git -c core.quotepath=false diff --stat -- .", PASS),
    ("H7 -C 폴더 worktree add", "git -C ../x worktree add ../wt -b fix", PASS),
    ("H7 -C 폴더 remote add", "git -C . remote add origin ../x.git", PASS),
    ("H7 -C 폴더 log --all -- .", "git -C C:/Projects/v2-wt/claude-md log --all --oneline -5 -- .", PASS),
    ("H7 옵션 없이 온 모르는 낱말은 하위 명령이다(별칭)", "git lg --grep add -A 3", PASS),
    # H8 — :(top) 갈래가 실제로 맞는다
    ("H8 ':(top)'", "git add ':(top)'", BLOCK),
    ("H8 :(top) 따옴표 없이", "git add :(top)", BLOCK),
    ("H8 \":(top)\"", 'git add ":(top)"', BLOCK),
    ("H8 commit -- ':(top)'", "git commit -m x -- ':(top)'", BLOCK),
    ("H8 ':(top)*'", "git add ':(top)*'", BLOCK),
    ("H8 뿌리부터 적은 파일 하나", "git add ':(top)docs/a.md'", PASS),
    # H9 — 줄여 쓴 긴 옵션 · 빼기 경로만 준 꼴(git 2.52 임시 저장소에서 확인: 전부 또는 그 나머지 전부를 담는다)
    ("H9 --a", "git add --a", BLOCK),
    ("H9 --al", "git add --al", BLOCK),
    ("H9 --u", "git add --u", BLOCK),
    ("H9 --upd", "git add --upd", BLOCK),
    ("H9 --no-ignore-rem", "git add --no-ignore-rem", BLOCK),
    ("H9 빼기 경로만 ':!docs'", "git add ':!docs'", BLOCK),
    ("H9 빼기 경로만 ':^docs'", "git add ':^docs'", BLOCK),
    ("H9 빼기 경로만 ':(exclude)docs'", "git add ':(exclude)docs'", BLOCK),
    ("H9 빼기 경로만 — commit", "git commit -m x -- ':!docs'", BLOCK),
    ("H9 --dry-run", "git add --dry-run a.js", PASS),
    ("H9 --no-all", "git add --no-all a.js", PASS),
    ("H9 --ignore-removal", "git add --ignore-removal a.js", PASS),
    ("H9 --no-ignore-errors", "git add --no-ignore-errors a.js", PASS),
    ("H9 --intent-to-add", "git add --intent-to-add a.js", PASS),
    ("H9 --chmod=+x", "git add --chmod=+x a.sh", PASS),
    ("H9 --patch", "git add --patch a.js", PASS),
    ("H9 --renormalize", "git add --renormalize a.js", PASS),
    ("H9 경로 + 빼기 경로", "git add -- a.js ':!docs'", PASS),
    ("H9 폴더 + 그 안의 빼기 경로", "git add docs ':!docs/x.md'", PASS),
    ("H9 commit --amend 는 --all 이 아니다", "git commit --amend -m x -- a.js", PASS),
    ("H9 commit --allow-empty", "git commit --allow-empty -m x", PASS),
]

# ── H1 — 주석을 걷는다(맨 바깥 명령 줄 · 줄 맨 앞이나 빈칸 뒤의 # 부터 줄 끝까지 · 확실할 때만) ──────────────
# 스킬 release ③ 의 커밋 덩이(.claude/skills/release/SKILL.md) — 문서 그대로. 실제 파일은 아래 [문서] 가 따로 읽는다.
SKILL_BLOCK = (
    "git add -- <내가 고친 파일들>          # git add -A · git add . 금지\n"
    "git diff --cached --stat               # 남의 파일이 없는지\n"
    'git commit -m "..."                    # 메시지 끝에 Co-Authored-By 줄\n'
    "git show --stat HEAD                   # 들어간 것 다시 확인"
)
SKILL_FILLED = SKILL_BLOCK.replace("<내가 고친 파일들>", "index.html app.js sw.js").replace('"..."', '"release: v3.850"')

COMMENTS = [
    # 걷는다 — 주석의 글자는 막지 않는다
    ("H1 스킬 release ③ 커밋 덩이(문서 그대로 · 주석째)", SKILL_BLOCK, PASS),
    ("H1 스킬 release ③ 커밋 덩이(경로 · 글을 채움)", SKILL_FILLED, PASS),
    ("H1 그 첫 줄만", SKILL_FILLED.split("\n")[0], PASS),
    ("H1 주석 줄을 따로 둠", "# git add -A 대신 경로만 적는다\ngit add -- app.js", PASS),
    ("H1 줄 끝 주석의 -A", "git add app.js  # -A 는 쓰지 않는다", PASS),
    ("H1 줄 끝 주석의 점", "git add -- app.js  # . 은 쓰지 않는다", PASS),
    ("H1 줄 끝 주석의 별표", "git add -- a.js # * 표는 뺌", PASS),
    ("H1 다른 명령 뒤 주석의 규칙 이름", "git status --short # git add -A 하지 말 것", PASS),
    ("H1 주석 줄의 commit -a", "# git commit -a 는 막힌다\ngit commit -m 'x' -- a.js", PASS),
    ("H1 주석 줄의 배포 명령 이름", "# supabase functions deploy 는 직접 부르지 않는다\npython tools/deploy-fn.py api --dev", PASS),
    ("H1 탭 뒤의 주석", "git add -- a.js\t# git add -A 금지", PASS),
    ("H1 들여 쓴 주석 줄", "if true; then\n    # git add -A 금지\n    git add -- a.js\nfi", PASS),
    ("H1 줄을 이은 명령 끝의 주석", 'git commit -m "x" \\\n  -- a.js   # git add -A 금지', PASS),
    ("H1 줄바꿈이 CRLF", "git add -- a.js  # git add -A 금지\r\ngit status", PASS),
    ("H1 따옴표 글(안에 #) 뒤의 주석", 'git commit -m "fix #12" -- a.js   # git add -A 금지', PASS),
    ("H1 여러 줄 커밋 글 뒤의 주석", 'git commit -m "제목\n\n본문" -- a.js   # git commit -a 금지', PASS),
    ("H1 heredoc 커밋 뒤의 주석", EOFQ % "제목" + " -- a.js   # git add -A 금지", PASS),
    ("H1 명령 치환 뒤의 주석", "echo $(date) # git add -A 금지", PASS),
    ("H1 주석 안의 따옴표 글(글자일 뿐이다)", 'git status  # "git add -A" 금지', PASS),
    ("H1 주석 안의 #", "git status # git add -A # 금지", PASS),
    ("H1 탭 뒤의 #", "git status\t# git add -A 금지", PASS),
    ("H1 셸 스크립트를 돌리는 줄의 주석", "bash tools/x.sh  # git add -A 금지", PASS),
    ("H1 주석에만 있는 셸 이름(글을 명령으로 돌리는 것이 아니다)",
     'git commit -m "docs: git add -A 금지" -- a.md   # sh 로 돌리지 않는다', PASS),
    # 걷지 않는다 — 진짜 명령은 그대로 막는다
    ("H1 주석 앞의 진짜 명령", "git add -A # 모두 담기", BLOCK),
    ("H1 주석 앞의 진짜 점", "git add . # 전부", BLOCK),
    ("H1 주석 앞의 진짜 배포", "supabase functions deploy api # 직접", BLOCK),
    ("H1 주석 앞의 진짜 -a", "git commit -m 'x' -a # 주석", BLOCK),
    ("H1 빈 주석", "git add -A #", BLOCK),
    ("H1 주석 줄 끝의 역빗금은 줄을 잇지 않는다", "# note \\\ngit add -A", BLOCK),
    ("H1 주석 줄 다음 줄", "x=1 #c\ngit add -A", BLOCK),
    ("H1 따옴표 안의 #", 'echo "#"; git add -A', BLOCK),
    ("H1 따옴표 안의 빈칸 뒤 #", 'echo "a # b"; git add -A', BLOCK),
    ("H1 작은따옴표 안의 #", "echo '# x'; git add -A", BLOCK),
    ("H1 여러 줄 큰따옴표 글의 끝 줄", 'echo "a\n # b" ; git add -A', BLOCK),
    ("H1 여러 줄 작은따옴표 글의 끝 줄", "echo 'a\n # b' && git add -A", BLOCK),
    ("H1 여러 줄 글 안의 백틱 명령 치환", 'echo "a\n # `git add -A`\n"', BLOCK),
    ("H1 여러 줄 글 안의 $( 명령 치환", 'echo "a\n # $(git add -A)\n"', BLOCK),
    ("H1 파워셸 덩이 주석 뒤", "<# block #> git add -A", BLOCK),
    ("H1 여러 줄 파워셸 덩이 주석 뒤", "<#\n여러 줄\n#> git add -A", BLOCK),
    ("H1 파워셸 here-string 뒤", '@"\n # x\n"@ | Out-Null; git add -A', BLOCK),
    ("H1 낱말에 붙은 #", "echo a#b; git add -A", BLOCK),
    ("H1 ${#a}", "echo ${#a} ; git add -A", BLOCK),
    ("H1 역빗금으로 넘긴 #", "echo \\# ; git add -A", BLOCK),
    ("H1 백틱으로 넘긴 #", "Write-Host `# ; git add -A", BLOCK),
    ("H1 역빗금으로 넘긴 빈칸 뒤의 #", "echo a\\ #b; git add -A", BLOCK),
    ("H1 백틱으로 넘긴 빈칸 뒤의 #", "echo a` #b; git add -A", BLOCK),
    ("H1 이어진 줄 맨 앞의 #(역빗금)", "echo foo\\\n#bar; git add -A", BLOCK),
    ("H1 이어진 줄 맨 앞의 #(백틱)", "echo foo`\n#bar; git add -A", BLOCK),
    ("H1 이어진 줄 맨 앞의 #(역빗금 · CRLF)", "echo foo\\\r\n#bar; git add -A", BLOCK),
    ("H1 파워셸 --% 뒤의 #", "git --% add a.js # -A", BLOCK),
    ("H1 다른 셸에 넘긴 글 안의 #(cmd 는 주석이 아니다)", 'cmd /c "echo #x & git add -A"', BLOCK),
    ("H1 셸에 넘긴 여러 줄 글", "bash -c 'cd x # go\n git add -A'", BLOCK),
    ("H1 주석을 걷으면 빼기 경로만 남는다", "git add ':!docs' # 주석", BLOCK),
]

# ── H6 — 파워셸 도구의 큰따옴표 글은 넘김 글자가 백틱이다 ───────────────────────────────────────────────
PS_ROW = 'git add a.js "x \\" -A \\" y"'      # bash: 따옴표 글 하나(파일 이름) · 파워셸: "x \" 에서 닫히고 -A 가 진짜 옵션
POWERSHELL = [
    # 기대가 (bash, 파워셸) — 두 방식이 달라야 하는 줄
    ("H6 역빗금으로 끝나는 큰따옴표 글 뒤의 명령(파워셸 문법이라 bash 방식으로는 못 본다)",
     'if (Test-Path "C:\\x\\") { git add . } else { Write-Host "없음" }', (PASS, BLOCK)),
    ("H6 역빗금으로 끝나는 큰따옴표 글 뒤의 -A", PS_ROW, (PASS, BLOCK)),
    ("H6 역빗금으로 넘긴 따옴표가 든 글(bash 에서는 글자일 뿐)", 'echo "a \\" git add -A \\" b"', (PASS, BLOCK)),
    ("H6 따옴표 안으로 되들어갈 때도 같은 방식(Bash 도구의 pwsh -c 도 파워셸 방식으로 읽는다 — 2026-12-26 둘째 리뷰 V2 · 예전 줄은 bash 통과)",
     "pwsh -c 'if (Test-Path \"C:\\x\\\") { git add . } else { Write-Host \"none\" }'", BLOCK),
    ("H6 앞줄에 짝 없는 큰따옴표 + 백틱으로 넘긴 따옴표가 든 여러 줄 커밋 글 뒤의 -a(-m 에 붙여 접은 사본만 본다)",
     'echo 5" x\ngit commit -m "제목 `"인용`"\n본문" -a', (PASS, BLOCK)),
    ("H6 백틱으로 넘긴 따옴표가 든 글 뒤의 -A(bash 에서는 닫히지 않은 백틱 치환 — 12-27 부터 백틱이 든 경로라 bash 방식으로도 막는다 · 해 없음)", 'git add "x `" y" -A "z"', BLOCK),
    ("H6 넘긴 글 안의 백틱 따옴표(따옴표 안도 파워셸 방식으로 다시 읽는다 · Bash 도구는 줄 통째를 파워셸 방식으로도 읽어 막는다 — bash 에서는 큰따옴표 안 백틱이 치환이라 셸이 거절 · 해 없이 막음 · 셋째 리뷰 뒤)",
     'powershell -Command "git add `"my file`" -A"', BLOCK),
    ("H6 역빗금으로 끝나는 큰따옴표 글 뒤의 bash — 글을 명령으로 돌리니 here-string 커밋 글도 훑는다",
     'if (Test-Path "C:\\x\\") { bash run.sh; Write-Host "done" }; git commit -m @\'\ngit add -A 금지\n\'@ -- a.js', (PASS, BLOCK)),
    ("H6 역빗금으로 끝나는 큰따옴표 글 뒤, 작은따옴표 여러 줄 커밋 글 뒤의 -a",
     'if (Test-Path "C:\\x\\") { git commit -m \'제목\n본문\' -a }', (PASS, BLOCK)),
    # 두 방식이 같은 줄
    ("H6 백틱으로 넘긴 따옴표가 든 여러 줄 커밋 글 뒤의 -a(bash 방식은 여러 줄 글을 모두 접은 사본에서 본다)",
     'git commit -m "제목 `"인용`"\n본문" -a', BLOCK),
    ("H3 앞줄에 짝 없는 큰따옴표 + 여러 줄 커밋 글 뒤의 -a(-m 에 붙여 접은 사본만 본다)",
     'echo 5" x\ngit commit -m "제목\n본문" -a', BLOCK),
    ("H3 앞에 짝 없는 아포스트로피 + 여러 줄 커밋 글 뒤의 -a", "echo don't; git commit -m \"it's\nbody\" -a", BLOCK),
    ("H6 역빗금으로 끝나는 글 뒤 ; 로 이은 명령", 'Set-Location "C:\\Projects\\x\\"; git add -A; git commit -m "msg"', BLOCK),
    ("H6 역빗금으로 끝나는 글 뒤 줄바꿈으로 이은 명령", 'Set-Location "C:\\Projects\\x\\"\ngit add -A\ngit commit -m "msg"', BLOCK),
    ("H6 역빗금으로 끝나지 않는 글 뒤", 'if (Test-Path "C:\\x") { git add . } else { Write-Host "없음" }', BLOCK),
    ("H6 역빗금으로 끝나는 글 뒤의 경로를 적은 명령",
     'Set-Location "C:\\Projects\\x\\"; git add -- a.js; git commit -m "msg" -- a.js', PASS),
    ("H6 백틱으로 넘긴 따옴표가 든 글 뒤의 진짜 명령", 'Write-Host "a `" b"; git add -A', BLOCK),
    ("H6 파워셸 도구에 bash 습관대로 쓴 \\\" — 여러 줄 커밋 글 뒤의 -a(두 방식으로 다 읽는다)",
     'git commit -m "say \\"hi\\"\nbody" -a', BLOCK),
    # 파워셸은 줄마다 읽은 사본에서 닫히지 않은 커밋 글 뒤의 `"인용 을 경로로 읽어, 12-27 부터 백틱이 든 commit 경로라 해 없이 막는다
    # (커밋 글을 접은 사본은 지나간다 · 파워셸의 여러 줄 커밋 글은 -m @'…'@ · -F <파일> 로 — 그 꼴은 지나간다)
    ("H6 백틱으로 넘긴 따옴표가 든 여러 줄 커밋 글 + 경로(파워셸은 해 없이 막힘 · 12-27)", 'git commit -m "제목 `"인용`"\n본문" -- a.js',
     (PASS, BLOCK)),
    ("H6 파워셸 here-string 여러 줄 커밋 글의 `\" + 경로", "git commit -m @'\n제목 `\"인용`\"\n본문\n'@ -- a.js", PASS),
]

# ── H10 — 묶은 옵션(-qm) · 표지에 - 가 든 heredoc 커밋 글도 글이다 ──────────────────────────────────────
MESSAGES = [
    ("H10 -qm heredoc 커밋 글의 규칙 이름", "git commit -qm \"$(cat <<'EOF'\ngit add -A 금지\nEOF\n)\" -- a.js", PASS),
    ("H10 -sm heredoc 커밋 글의 규칙 이름", "git commit -sm \"$(cat <<'EOF'\ngit add -A 금지\nEOF\n)\" -- a.js", PASS),
    ("H10 -qm here-string 커밋 글의 규칙 이름", "git commit -qm @'\ngit add -A 금지\n'@ -- a.js", PASS),
    ("H10 표지에 - 가 든 heredoc", "git commit -m \"$(cat <<'EOF-MSG'\ngit add -A 금지\nEOF-MSG\n)\" -- a.js", PASS),
    ("H10 --message= heredoc", "git commit --message=\"$(cat <<'EOF'\ngit add -A 금지\nEOF\n)\" -- a.js", PASS),
    ("H10 --message here-string", "git commit --message @'\ngit add -A 금지\n'@ -- a.js", PASS),
    ("H10 -am heredoc 은 -a 라 막는다", "git commit -am \"$(cat <<'EOF'\n고침\nEOF\n)\"", BLOCK),
    ("H10 -am here-string 은 -a 라 막는다", "git commit -am @'\n고침\n'@", BLOCK),
    ("H10 -qm heredoc 뒤의 진짜 명령", "git commit -qm \"$(cat <<'EOF'\n고침\nEOF\n)\" -- a.js && git add -A", BLOCK),
    ("H10 표지 EOF-MSG 뒤의 -a", "git commit -m \"$(cat <<'EOF-MSG'\n고침\nEOF-MSG\n)\" -a", BLOCK),
]

# ── H11 — 갈래마다 한 줄(갈래를 망가뜨린 사본이 그냥 통과하던 자리) ────────────────────────────────────
RULE_MSG = 'git commit -m "docs: git add -A 금지" -- '      # 규칙 이름이 든 한 줄 커밋 글 + 경로 자리
RUNNERS = ("bash git-bash sh zsh dash ksh csh tcsh fish eval cmd powershell pwsh iex invoke-expression invoke-command icm "
           "ssh wsl su sudo xargs watch foreach").split()
# --pathspec-from-file 도 값을 받지만 2026-12-27 부터 막는다(목록의 파일을 모두 커밋한다 — AV-19)
COMMIT_VALUE_OPTS = ("--message --file --author --date --reuse-message --reedit-message --fixup --squash --template "
                     "--cleanup --trailer").split()
GIT_VALUE_OPTS = "--git-dir --work-tree --namespace --config-env --attr-source --super-prefix".split()

BRANCH = [
    # add — 옵션 · 경로
    ("add --no-ignore-removal", "git add --no-ignore-removal", BLOCK),
    ("add -Av(묶은 옵션)", "git add -Av", BLOCK),
    ("add -- 뒤의 -Aux 는 파일 이름", "git add -- -Aux", PASS),
    ("add '*.*'", "git add '*.*'", BLOCK),
    ("add **", "git add **", BLOCK),
    ("add ':/*'", "git add ':/*'", BLOCK),
    ("add :/.", "git add :/.", BLOCK),
    ("add ..\\..", "git add ..\\..", BLOCK),
    ("add 다음 줄의 점은 인자가 아니다", "git add -- a.js\nls .", PASS),
    ("add -A<파일(돌려 읽기에 붙음)", "git add -A<in.txt", BLOCK),
    ("중괄호에 붙은 -A", "if ($x) { git add -A}", BLOCK),
    ("백틱 명령 치환", "echo `git add -A`", BLOCK),
    ("줄 잇기(백틱)", "git add `\n  -A", BLOCK),
    ("줄 잇기(역빗금 · CRLF)", "git add \\\r\n  -A", BLOCK),
    ("; 뒤는 다른 명령", "git add a.js; ls .", PASS),
    ("&& 뒤는 다른 명령", "git add a.js && ls .", PASS),
    ("| 뒤는 다른 명령", "git add a.js | tee .", PASS),
    ("빼기 경로 :/!docs", "git add ':/!docs'", BLOCK),
    ("빼기 경로 :(top,exclude)docs", "git add ':(top,exclude)docs'", BLOCK),
    ("빼기 경로 둘", "git add ':!docs' ':^tools'", BLOCK),
    # commit — 값을 받는 옵션 뒤
    ("commit -F 파일 뒤의 -a", "git commit -F msg.txt -a", BLOCK),
    ("commit -C HEAD 뒤의 -a", "git commit -C HEAD -a", BLOCK),
    ("commit --author 값 뒤의 -a", 'git commit --author "A B <a@b.c>" -m x -a', BLOCK),
    ("commit -F 에 붙여 쓴 값", "git commit -Fa.txt -- x.js", PASS),
    ("commit -m 에 붙여 쓴 값 뒤의 점", "git commit -mx .", BLOCK),
    ("commit -uall 은 -a 가 아니다", "git commit -uall -m x -- a.js", PASS),
    ("commit -Sabc 는 -a 가 아니다", "git commit -Sabc -m x -- a.js", PASS),
    ("commit -- 뒤의 -a.txt 는 파일 이름", "git commit -m x -- -a.txt", PASS),
    ("commit 경로 자리의 별표", "git commit -m x -- *", BLOCK),
    ("대문자 COMMIT", "GIT COMMIT -a", BLOCK),
    ("대문자 ADD", "GIT ADD -A", BLOCK),
] + [
    ("commit -%s 의 값이 점" % ch, "git commit -%s . -- a.js" % ch, PASS) for ch in "mFCct"
] + [
    ("commit %s 의 값이 점" % o, "git commit %s . -m x -- a.js" % o, PASS) for o in COMMIT_VALUE_OPTS
] + [
    # git 과 add 사이
    ("git -p 뒤", "git -p add -A", BLOCK),
    ("git -C 에 붙여 쓴 값 뒤", "git -C../x add -A", BLOCK),
    ("git -c 에 붙여 쓴 값 뒤", "git -ccore.x=1 add -A", BLOCK),
    ("git --git-dir 값 --work-tree 값 뒤", "git --git-dir /x/.git --work-tree /x add -A", BLOCK),
    ("git -C 뿐(값이 없다)", "git -C", PASS),
    ("git 바로 뒤가 백틱", "git `echo add` -A", BLOCK),
    ("git -C 값의 큰따옴표 짝이 안 맞음", 'git -C "a log add -A', BLOCK),
    ("git -C 값의 작은따옴표 짝이 안 맞음", "git -C 'a log add -A", BLOCK),
    ("git -C 값이 역빗금으로 끝나고 다음 낱말이 git 명령 이름", "git -C /c/My\\ log add -A", BLOCK),
    ("git -C 백틱 값 안의 git 명령 이름", "git -C `dirname log` add -A", BLOCK),
    ("git -C 명령 치환 값 안의 git 명령 이름", "git -C $(dirname log) add -A", BLOCK),
    ("git -C 값이 git 명령 이름", "git -C log add -A", BLOCK),
    ("/usr/bin/git", "/usr/bin/git add -A", BLOCK),
    ("git 으로 끝나는 다른 낱말", "legit add -A", PASS),
    ("같은 조각의, git 으로 끝나는 다른 낱말", "git show digit add -A", PASS),
    ("값 자리에 stage", "git --git-dir stage -A", BLOCK),
    ("배포: 한 줄표 옵션이 사이에 낀 꼴", "supabase -d functions deploy api", BLOCK),
    ("배포: 따옴표로 싼 대문자 SUPABASE.EXE 경로(빈칸이 든 경로)", '& "C:/Program Files/SUPABASE.EXE" functions deploy api', BLOCK),
    ("git 으로 시작하는 다른 낱말(같은 조각)", "git log gitk add -A", PASS),
    ("git -P(--no-pager) 뒤의 add", "git -P add -A", BLOCK),
    ("여러 줄 큰따옴표 글의 끝 줄 — $(…) 안의 명령", 'echo "첫 줄\n$(git add .)"', BLOCK),
    ("괄호 안, 닫히지 않은 따옴표가 붙은 경로", '(git add .")', BLOCK),
    ("--옵션=값 의 따옴표가 닫히지 않으면 뒤쪽을 본다", 'git --git-dir="a log -- add .', BLOCK),
    ("명령 치환 안의 git — 닫는 괄호가 붙은 명령 이름 뒤의 글자 add", "echo $(git -c x=y status) add .", PASS),
    ("heredoc 커밋 글 — 표지 뒤에 빈칸", "git commit -m \"$(cat <<'EOF'  \ngit add -A 금지\nEOF\n)\" -- a.js", PASS),
    ("heredoc 커밋 글 — $( 뒤에 빈칸", "git commit -m \"$( cat <<'EOF'\ngit add -A 금지\nEOF\n)\" -- a.js", PASS),
    ("묶은 옵션 -qm 의 여러 줄 커밋 글 뒤 -a", 'git commit -qm "제목\n본문" -a', BLOCK),
    ("커밋 글에만 있는 셸 이름(글을 명령으로 돌리는 것이 아니다)", 'git commit -m "bash 스크립트 고침 — git add -A 금지" -- a.js', PASS),
    ("[너그러움] 대문자 :(EXCLUDE) — git 은 받지 않는 표기", "git add ':(EXCLUDE)docs'", BLOCK),
    ("[너그러움] 값 자리의 대문자 ADD", "git -C ADD -A", BLOCK),
    ("[너그러움] 옵션 뒤 대문자 명령 이름 LOG", "git --no-pager LOG -- add .", PASS),
    ("풀지 못한 git 뒤 둘째 하위 명령 낱말", "git $a add x commit -a", BLOCK),
    ("따옴표로 싼 대문자 GIT.EXE 경로", '& "C:\\Program Files\\Git\\bin\\GIT.EXE" add -A', BLOCK),
    ("파워셸 @\"…\"@ 글(CRLF) 뒤의 -a", 'git commit -m @"\r\n제목\r\n"@ -a', BLOCK),
    ("따옴표로 싼, git 으로 끝나는 다른 낱말", '"legit" add -A', PASS),
    ("commit-graph 는 commit 이 아니다", "git commit-graph write --reachable", PASS),
] + [
    ("git %s 의 값이 git 명령 이름" % o, "git %s log add -A" % o, BLOCK) for o in GIT_VALUE_OPTS
] + [
    # 풀지 못한 git 뒤 — add · commit 으로 시작하는 파일 이름은 하위 명령이 아니다
    ("풀지 못한 git 뒤의 파일 이름 commit.txt", "git $OPTS diff -- commit.txt .", PASS),
    ("풀지 못한 git 뒤의 값 commit=x", "git $OPTS log --grep commit=x -- .", PASS),
    ("풀지 못한 git 뒤의 commit:경로", "git $OPTS show commit:a.js -- .", PASS),
    ("풀지 못한 git 뒤의 폴더 add/", "git $OPTS diff -- add/x.js .", PASS),
    ("풀지 못한 git 뒤의 폴더 add\\", "git $OPTS diff -- add\\x.js .", PASS),
    ("풀지 못한 git 뒤의 파일 이름 address.js", "git $OPTS diff -- address.js .", PASS),
    ("풀지 못한 git 뒤의 파일 이름 add-on.js", "git $OPTS diff -- add-on.js .", PASS),
    # 글을 명령으로 돌리는 것
    ("두 겹으로 넘긴 글", "bash -c \"bash -c 'git add -A'\"", BLOCK),
    ("bash.exe", "bash.exe -c 'git add -A'", BLOCK),
    ("대문자 BASH", "BASH -c 'git add -A'", BLOCK),
    ("--exec 에 넘긴 글", "git rebase --exec 'git add -A' HEAD~1", BLOCK),
    ("-exec 에 넘긴 글", "find . -name x -exec 'git add -A' ';'", BLOCK),
    ("글을 명령으로 돌리는 것이 있으면 heredoc 커밋 글도 훑는다", EOFQ % "git add -A 금지" + " -- a.js; bash x.sh", BLOCK),
    ("낱말 가운데의 sh(push)", RULE_MSG + "a.md && git push", PASS),
    ("낱말 앞머리의 sh(shasum)", RULE_MSG + "a.md && shasum a.md", PASS),
    ("파일 이름 run.sh", RULE_MSG + "tools/run.sh", PASS),
    ("파일 이름 sh.md", RULE_MSG + "docs/sh.md", PASS),
    ("파일 이름 a-sh", RULE_MSG + "docs/a-sh", PASS),
    ("파일 이름 sh-a.md", RULE_MSG + "docs/sh-a.md", PASS),
    ("--exec 로 시작하는 다른 옵션", RULE_MSG + "a.md --executable", PASS),
] + [
    ("글을 명령으로 돌리는 것: %s" % w, "%s 'git add -A'" % w, BLOCK) for w in RUNNERS
] + [
    # 따옴표 안
    ("따옴표 안의 &&", 'echo "a && git add -A"', BLOCK),
    ("따옴표 안의 |", 'echo "a | git add -A"', BLOCK),
    ("따옴표 안의 백틱", 'echo "a `git add -A`"', BLOCK),
    ("위험 글자가 든 한 낱말 따옴표 글은 글이다", 'echo "x;git" add -A', PASS),
    # heredoc 커밋 글의 꼴
    ("heredoc <<- 꼴", "git commit -m \"$(cat <<-'EOF'\ngit add -A 금지\nEOF\n)\" -- a.js", PASS),
    ("heredoc << 뒤 빈칸", "git commit -m \"$(cat << 'EOF'\ngit add -A 금지\nEOF\n)\" -- a.js", PASS),
    ("heredoc 표지를 큰따옴표로", "git commit -m \"$(cat <<\"EOF\"\ngit add -A 금지\nEOF\n)\" -- a.js", PASS),
    ("heredoc 끝 표지를 들여 씀", "git commit -m \"$(cat <<'EOF'\ngit add -A 금지\n  EOF\n  )\" -- a.js", PASS),
    ("heredoc 이 CRLF", "git commit -m \"$(cat <<'EOF'\r\ngit add -A 금지\r\nEOF\r\n)\" -- a.js", PASS),
    ("here-string 이 CRLF", "git commit -m @'\r\ngit add -A 금지\r\n'@ -- a.js", PASS),
    # 배포 줄
    ("supabase.exe", "supabase.exe functions deploy api", BLOCK),
    ("supabase.cmd", "supabase.cmd functions deploy api", BLOCK),
    ("대문자 배포 줄", "Supabase Functions Deploy api", BLOCK),
    ("--workdir=. 을 앞세움", "supabase --workdir=. functions deploy api", BLOCK),
    ("배포 줄 사이의 옵션 12개", "supabase" + " --a" * 12 + " functions deploy api", BLOCK),
    ("functions-x 는 functions 가 아니다", "supabase functions-x deploy api", PASS),
    ("deployments 는 deploy 가 아니다", "supabase functions deployments list", PASS),
    ("supabase 로 끝나는 다른 낱말", "mysupabase functions deploy api", PASS),
    ("따옴표로 싼, supabase 로 끝나는 다른 낱말", '& "mysupabase" functions deploy api', PASS),
]

# ── 검증 뒤(2026-12-25 ③) — 재현 검증이 찾은 것. 막는 줄마다 통과해야 할 흔한 명령을 짝으로 둔다 ───────────
BASH_EXE = '"C:\\Program Files\\Git\\bin\\bash.exe"'      # 따옴표로 싼 실행 파일 경로(빈칸이 든 경로는 이렇게 쓴다)
VERIFY = [
    # R1 — 따옴표로 싼 셸 실행 파일 · $SHELL 도 「글을 명령으로 돌리는 것」이다
    ("R1 따옴표로 싼 bash.exe 경로", BASH_EXE + ' -c "git add -A"', BLOCK),
    ("R1 따옴표로 싼 bash.exe 경로 -lc", BASH_EXE + ' -lc "git add ."', BLOCK),
    ("R1 파워셸 & 로 부른 bash.exe", "& " + BASH_EXE + ' -c "git add -A"', BLOCK),
    ("R1 작은따옴표로 싼 pwsh.exe", "& 'C:\\Program Files\\PowerShell\\7\\pwsh.exe' -Command \"git add -A\"", BLOCK),
    ("R1 따옴표로 싼 /bin/bash", '"/bin/bash" -c "git add -A"', BLOCK),
    ("R1 작은따옴표로 싼 bash", "'bash' -c 'git add -A'", BLOCK),
    ("R1 따옴표로 싼 sh.exe 로 배포", '"C:/Program Files/Git/usr/bin/sh.exe" -c "supabase functions deploy api"', BLOCK),
    ("R1 따옴표로 싼 sudo", '"/usr/bin/sudo" git commit -m "x y" -a', BLOCK),
    ('R1 "$SHELL"', '"$SHELL" -c "git add -A"', BLOCK),
    ("R1 $SHELL", '$SHELL -c "git add -A"', BLOCK),
    ('R1 "${SHELL}"', '"${SHELL}" -c "git commit -a"', BLOCK),
    ("R1 $env:ComSpec", '& $env:ComSpec /c "git add -A"', BLOCK),
    ("R1 %COMSPEC%", '%COMSPEC% /c "git add -A"', BLOCK),
    ("R1 csh", 'csh -c "git add -A"', BLOCK),
    ("R1 tcsh", 'tcsh -c "git commit -a"', BLOCK),
    ("R1 git-bash", 'git-bash -c "git add -A"', BLOCK),
    ("R1 따옴표로 싼 bash.exe 로 스크립트를 돌림", BASH_EXE + " tools/x.sh", PASS),
    ('R1 "$SHELL" -c "ls"', '"$SHELL" -c "ls"', PASS),
    ("R1 파워셸 & 로 부른 bash.exe 의 ls", "& " + BASH_EXE + ' -c "ls -la"', PASS),
    ("R1 커밋 글 안의 낱말 bash(글 전체가 실행 파일 이름인 것만 본다)",
     'git commit -m "fix(훅): bash -c 안의 git add -A 도 막는다" -- a.py', PASS),
    ("R1 커밋 글 안의 경로 docs/sh", 'git commit -m "docs: docs/sh 폴더의 git add -A 금지" -- a.md', PASS),
    ("R1 다른 변수 $SHELLY", "echo $SHELLY && " + RULE_MSG + "a.md", PASS),
    # R2 — 한 조각 안에서 괄호 · 중괄호 · 백틱으로 이어 적힌 둘째 git
    ("R2 파워셸 if/else 의 둘째 갈래", 'if ($x) { git commit -m "a" -- a.js } else { git add -A }', BLOCK),
    ("R2 파워셸 try/catch", 'try { git commit -m "x" -- a.js } catch { git add -A }', BLOCK),
    ("R2 ; 뒤 if/else 의 둘째 갈래", 'git add a.js; if ($?) { git commit -m "x" -- a.js } else { git add -A }', BLOCK),
    ("R2 else 갈래의 commit -a", 'if ($x) { git add a.js } else { git commit -a -m "x" }', BLOCK),
    ("R2 경로를 적은 commit 뒤 명령 치환 안의 add -A", "git commit -m x -- a.js $(git add -A)", BLOCK),
    ("R2 경로를 적은 add 뒤 명령 치환 안의 commit -a", "git add a.js $(git commit -a)", BLOCK),
    ("R2 경로를 적은 add 뒤 백틱 치환 안의 commit -a", "git add a.js `git commit -a -m x`", BLOCK),
    ("R2 두 갈래 모두 경로를 적음", 'if ($x) { git add a.js } else { git commit -m "x" -- a.js }', PASS),
    ("R2 중괄호 펼침", "git add src/{a,b}.js", PASS),
    ("R2 HEAD@{1}", "git show HEAD@{1} -- .", PASS),
    ("R2 stash@{0}", "git stash show -p stash@{0}", PASS),
    ("R2 --format=%(refname)", "git for-each-ref --format=%(refname) refs/heads", PASS),
    ("R2 -C $(…) 뒤의 log -- .", "git -C $(git rev-parse --show-toplevel) log --oneline -- .", PASS),
    ("R2 -C $(…) 뒤 경로를 적은 add", "git -C $(git rev-parse --show-toplevel) add -- a.js", PASS),
    ("R2 명령 치환이 인자인 diff -- .", "git diff $(git merge-base main HEAD) -- .", PASS),
    ("R2 괄호로 묶은 명령", "(cd sub && git add -- a.js) && git status", PASS),
    ("R2 함수(경로를 글자로 — 예전 줄의 \"$1\" 꼴은 12-27 부터 해 없이 막힘 · [add 경로 변수] AV-6)", "foo() { git add -- a.js; }; foo", PASS),
    ("R2 커밋 글의 괄호", 'git commit -m "fix(훅)" -- a.js', PASS),
    # N2 — 여러 줄 따옴표 글이 닫히는 줄에 이어 적힌 명령(글을 모두 낱말 하나로 접은 사본에서 본다)
    ("N2 여러 줄 글이 닫힌 줄의 commit -a", 'echo "multi\nline" && git commit -m "msg" -a', BLOCK),
    ("N2 python -c 여러 줄 뒤의 commit -a", 'python -c "\nimport os\nprint(1)\n" && git commit -m "msg" -a', BLOCK),
    ("N2 node -e 여러 줄 뒤의 add \".\"", 'node -e "\nconsole.log(1)\n" && git add "."', BLOCK),
    ("N2 gh --body 여러 줄 뒤의 --all", 'gh pr create --title "x" --body "line1\nline2" && git commit -m "msg" --all', BLOCK),
    ("N2 ; 로 이은 commit -- .", 'echo "multi\nline"; git commit -m "msg" -- .', BLOCK),
    ("N2 작은따옴표 여러 줄 뒤", "python -c '\nprint(1)\n' && git commit -m 'msg' -a", BLOCK),
    ("N2 여러 줄 뒤 경로를 적은 add 뒤의 commit -a", 'python -c "\nprint(1)\n" && git add -- a.js && git commit -m "msg" -a', BLOCK),
    ("N2 파워셸 Write-Host 여러 줄 뒤", 'Write-Host "multi\nline"; git commit -m "msg" -a', BLOCK),
    ("N2 -m 바로 뒤가 아닌 여러 줄 따옴표 글 뒤의 -a", "git commit -m \"a\"'\nb' -a", BLOCK),
    ("N2 --author 의 여러 줄 따옴표 글 뒤의 -a", 'git commit --author "A\nB" -a', BLOCK),
    ("N2 낱말 끝의 -m(옵션이 아니다) 뒤 여러 줄 따옴표 글 뒤의 -a", 'git commit x-m "제목\n본문" -a', BLOCK),
    ("N2 파워셸 방식으로만 닫히는 여러 줄 글 뒤(백틱으로 넘긴 따옴표)", 'Write-Host "a `" \n b"; git commit -m "msg" -a', (PASS, BLOCK)),
    ("N2 여러 줄 글 뒤 경로를 적은 커밋", 'echo "multi\nline" && git commit -m "msg" -- a.js', PASS),
    ("N2 여러 줄 글 뒤 아포스트로피가 든 한 줄 커밋 글", 'echo "a\nb" && git commit -m "fix: don\'t use -a" -- a.js', PASS),
    ("N2 여러 줄 커밋 글 + 경로 뒤의 push", 'git commit -m "제목\n\n본문" -- a.js && git push', PASS),
    ("N2 heredoc 본문의 아포스트로피 뒤", "cat <<'EOF' > a.txt\nit's\nEOF\ngit add -- a.txt && git commit -m 'x' -- a.txt", PASS),
    ("N2 python -c 여러 줄 뒤의 status", 'python -c "\nimport json\nprint(json.dumps({1: 2}))\n" && git status --short', PASS),
    ("N2 node -e 작은따옴표 여러 줄 뒤의 diff -- .", "node -e '\nconsole.log(1)\n' ; git diff --stat -- .", PASS),
    ("N2 주석의 아포스트로피 + 뒷줄의 작은따옴표 커밋 글(낱말에 붙은 ' 는 여러 줄 글을 열지 않는다)",
     "# don't\ngit commit -m 'docs: git commit -a 금지' -- a.md", PASS),
    ("N2 주석의 아포스트로피 + 뒷줄의 ^ 로 시작하는 작은따옴표 글", "# don't\ngrep -rn '^git add -A' docs/", PASS),
    ("N2 낱말에 붙여 쓴 작은따옴표 글 + 뒷줄의 작은따옴표 커밋 글",
     "sed -e's/a/b./' f\ngit commit -m 'docs: git add -A 금지' -- a.md", PASS),
    ("N2 주석 끝의 낱 작은따옴표 + 뒷줄의 작은따옴표 커밋 글(닫는 ' 뒤가 글자면 닫는 것이 아니다)",
     "# quote char is '\ngit commit -m 'docs: git add -A 금지' -- a.md", PASS),
    ("N2 heredoc 본문의 아포스트로피 + 뒷줄의 작은따옴표 커밋 글",
     "cat > n.txt <<'EOF'\ndon't do this\nEOF\ngit commit -m 'docs: git add -A 금지' -- n.txt", PASS),
    ("N2 낱말에 붙은 아포스트로피 뒤의 여러 줄 작은따옴표 글 뒤", "echo it's fine\npython -c '\nprint(1)\n' && git commit -m \"msg\" -a", BLOCK),
    # N2 — 따옴표 밖의 넘긴 따옴표(\" · \')는 따옴표 글을 열지 않는다
    ("N2 파워셸 방식 — 따옴표 밖의 백틱으로 넘긴 큰따옴표 뒤", 'echo `"x && git commit -m "msg" -a', (PASS, BLOCK)),
    ("N2 파워셸 방식 — 백틱으로 넘긴 큰따옴표 뒤의 여러 줄 글 뒤", 'echo `"x && python -c "\nprint(1)\n"; git commit -m "msg" -a', (PASS, BLOCK)),
    ("N2 따옴표 밖의 넘긴 큰따옴표 뒤의 commit -a", 'echo \\"hi\\" && git commit -m "msg" -a', BLOCK),
    ("N2 따옴표 밖의 넘긴 큰따옴표 뒤의 add \".\"", 'echo \\"x\\" && git add "."', BLOCK),
    ("N2 따옴표 밖의 넘긴 작은따옴표 뒤의 commit -a", "echo don\\'t; git commit -m 'msg' -a", BLOCK),
    ("N2 따옴표 밖의 넘긴 큰따옴표 뒤 규칙 이름이 든 커밋 글", 'echo \\"hi\\" && ' + RULE_MSG + "a.md", PASS),
    ("N2 작은따옴표 글에 작은따옴표를 넣는 꼴('\\'' — bash 문법이라 파워셸 방식으로는 글이 밖으로 나온다)",
     "git commit -m 'don'\\''t use git commit -a' -- a.js", (PASS, BLOCK)),
    ("N2 닫히지 않은 큰따옴표 뒤의 넘긴 작은따옴표(따옴표 글을 열지 않는다)", "echo \"abc \\'git add -A' x", BLOCK),
    ("N2 넘긴 따옴표 뒤의 여러 줄 글 뒤의 commit -a", 'echo \\"x && python -c "\nprint(1)\n" && git commit -m "msg" -a', BLOCK),
    ("N2 넘긴 역빗금 뒤의 따옴표 글은 글이다", 'echo \\\\"git add -A 금지"', PASS),
    # N3 — 글을 명령으로 돌리는 낱말이 있어도 커밋 글(heredoc · here-string) 뒤에 붙은 통째 표기를 본다
    ("N3 sudo + 큰따옴표가 든 heredoc 커밋 글 뒤의 -a", "sudo " + EOFQ % 'fix: "quoted" word' + " -a", BLOCK),
    ("N3 경로 낱말 sh + 큰따옴표가 든 heredoc 커밋 글 뒤의 -a", "cd docs/sh && " + EOFQ % 'fix: "quoted" word' + " -a", BLOCK),
    ("N3 xargs + heredoc 커밋 글 뒤의 --all", "xargs echo < f; " + EOFQ % 'say "hi"' + " --all", BLOCK),
    ("N3 sudo + 짝 없는 큰따옴표가 든 heredoc 커밋 글 뒤의 -a(가린 사본만 본다)", "sudo " + EOFQ % '5" 화면' + " -a", BLOCK),
    ("N3 watch + heredoc 커밋 글 뒤의 .", "npm run watch; " + EOFQ % 'fix: "x"' + " .", BLOCK),
    ("N3 foreach + here-string 커밋 글 뒤의 -a", "foreach ($f in 1..2) { " + PSQ % "msg" + " -a }", BLOCK),
    ("N3 foreach + 작은따옴표가 든 here-string 커밋 글 뒤의 -a", "foreach ($f in 1..2) { " + PSQ % "don't" + " -a }", BLOCK),
    ("N3 cmd + here-string 커밋 글 뒤의 --all", "cmd /c ver; " + PSQ % "msg" + " --all", BLOCK),
    ("N3 foreach + here-string 커밋 글 뒤의 .", "Get-ChildItem | foreach { $_ }; " + PSQ % "msg" + " .", BLOCK),
    ("N3 sudo + 큰따옴표가 든 heredoc 커밋 글 + 경로", "sudo " + EOFQ % 'fix: "quoted" word' + " -- a.js", PASS),
    ("N3 foreach + here-string 커밋 글 + 경로", "foreach ($f in 1..2) { " + PSQ % "msg" + " -- a.js }", PASS),
    # W1 — 다른 셸에 넘긴 글 안에서 넘긴 따옴표로 싼 낱 인자
    ("W1 셸에 넘긴 글 안의 \\\".\\\"", 'bash -c "git add \\".\\""', BLOCK),
    ("W1 셸에 넘긴 글 안의 \\\"-A\\\"", 'bash -c "git add \\"-A\\""', BLOCK),
    ("W1 ssh 에 넘긴 글 안의 \\\".\\\"", 'ssh host "cd /x && git add \\".\\""', BLOCK),
    ("W1 세 겹으로 넘긴 글", "bash -c \"sh -c 'eval \\\"git add -A\\\"'\"", BLOCK),
    ("W1 파워셸 백틱으로 넘긴 따옴표로 싼 .(Bash 도구는 줄 통째를 파워셸 방식으로도 읽어 막는다 — bash 에서는 큰따옴표 안 백틱이 치환이라 셸이 거절 · 해 없이 막음 · 셋째 리뷰 뒤)", 'powershell -Command "git add `".`""', BLOCK),
    ("W1 넘긴 따옴표 안의 글자(풀면 따옴표 글이다 — 낱말 끝의 \\\" 를 벗겨 읽지 않는다)", 'ssh host "grep -rn \\"git add -A\\" docs"', PASS),
    ("W1 큰따옴표 커밋 글 안의 넘긴 백틱(글자다 — 풀지 않는다)", 'git commit -m "fix: \\`git add -A\\` 를 막는다" -- a.js', PASS),
    ("W1 글 돌리는 낱말이 있는 줄의 grep \\.(역빗금은 벗기지 않는다)", 'sudo grep -n "git add \\." CLAUDE.md', PASS),
    ("W1 여러 줄 글 뒤의 grep \\.", 'echo "multi\nline" && grep -n "git add \\." CLAUDE.md', PASS),
    ("W1 작은따옴표로 넘긴 글 안의 \\\" 는 풀지 않는다(넘겨받은 셸의 큰따옴표 글 안이다)",
     "bash -c 'echo \"say \\\"git add -A \\\" 금지\"'", (PASS, BLOCK)),
    ("W1 넘긴 따옴표로 싼 파일 이름", 'ssh host "cd /x && git add -- \\"my file.js\\" && git status"', PASS),
    ("W1 넘긴 따옴표로 싼 커밋 글 + 경로", 'bash -c "git commit -m \\"msg\\" -- a.js"', PASS),
    ("W1 넘긴 빈칸이 든 파일 이름", "git add my\\ file.js", PASS),
    # N1 — 판 번호 자리는 @ 에서 끊어 읽는다(「supabase@」 되풀이에 느려지지 않게 — 느려짐은 아래 [속도])
    ("N1 긴 판 번호", "npx supabase@" + "1" * 100 + " functions deploy api", BLOCK),
    ("N1 판 번호 뒤 .cmd", "supabase@2.1.0.cmd functions deploy api", BLOCK),
    ("N1 「supabase@」 되풀이 뒤의 진짜 배포 줄", "echo supabase@supabase@ && npx supabase@latest functions deploy api", BLOCK),
    ("N1 판 번호를 적은 다른 명령", "npx supabase@latest functions list && npx supabase@latest db diff", PASS),
]

# ── 두 번째 검증(2026-12-25)이 찾은 것 ──────────────────────────────────────────────────────────────────
# V2-1 — 큰따옴표 글 안의 명령 치환 속에 큰따옴표가 또 있는 꼴. 따옴표를 평평하게 짝지으면 "$(git add " 와 " -A)" 두 글이 되어
#        뒤의 통째 표기가 글 안에 든다 → 그런 치환은 여는 $( 부터 짝 맞는 ) 까지를 따로 한 번 더 읽는다.
# V2-2 — 괄호 · 중괄호에서 끊어 읽을 때, 여는 { ( 바로 앞에서 끊긴 낱말(./{a,b}.js 의 ./)을 「전부」 경로로 읽지 않는다.
#        다만 낱말이 정말 이어지는 자리에서만이다 — 따옴표 안의 { ( (글자다) · bash 의 따옴표 밖 { (펼침) · 역빗금으로 넘긴 것.
#        파워셸은 따옴표 밖의 ( { 에서 낱말을 끊는다: `git add .($null)` 은 `git add .` 을 돌린다(파워셸 5.1 로 확인) → 막는다.
# V2-3 · V2-4 — 훅의 갈래를 망가뜨린 사본 둘이 살아남던 자리(따옴표 없는 heredoc 표지 · 파워셸 @"…"@ 접기).
NESTED = ['x%d="$(basename "$a%d")"; ' % (i, i) for i in range(32)]     # 흔한 꼴의 겹친 치환(서로 다른 것 32개)
LONGSUB = ['x="$(echo "a%d b" ' % i + "y " * 2000 + ')"; ' for i in range(4)]   # 치환 하나가 4000자를 넘는 것(서로 다른 것 4개)
BAD_SUB = 'y="$(git add "a b" -A)"'
SAME_LONG = ('x="$(echo "a b" ' + "y " * 300 + ')"; ') * 30     # 같은 치환(600자 남짓) 서른 번 — 한 번만 읽고 한 번만 센다
VERIFY2 = [
    ("V2-1 큰따옴표 글 안의 치환 속 큰따옴표 뒤의 -A", 'echo "$(git add "a b.txt" -A)"', BLOCK),
    ("V2-1 변수에 받는 꼴 뒤의 .", 'OUT="$(git add "docs/a b.md" . 2>&1)"; echo "$OUT"', BLOCK),
    ("V2-1 글 가운데의 치환 --all", 'echo "총 $(git add "a b" --all | wc -l) 개"', BLOCK),
    ("V2-1 돌려 쓰기가 붙은 꼴", 'echo "$(git add "a b.txt" -A)" > log.txt', BLOCK),
    ("V2-1 || 가 붙은 꼴", 'LOG="$(git add "my file.txt" . 2>&1)" || echo "실패"', BLOCK),
    ("V2-1 파워셸 변수에 받는 꼴", '$o = "$(git add "a b" -A)"', BLOCK),
    ("V2-1 따옴표로 싼 .", 'echo "$(git add ".")"', BLOCK),
    ("V2-1 따옴표로 싼 -A", 'echo "$(git add "-A")"', BLOCK),
    ("V2-1 commit -a", 'echo "$(git commit -m "msg" -a)"', BLOCK),
    ("V2-1 commit -a 2>&1", 'x="$(git commit -m "wip" -a 2>&1)"', BLOCK),
    ("V2-1 -C \"$dir\" 뒤의 add -A", 'echo "$(git -C "$dir" add -A)"', BLOCK),
    ("V2-1 stage .", 'echo "$(git stage "a b" .)"', BLOCK),
    ("V2-1 Write-Host", 'Write-Host "$(git commit -m "x" -a)"', BLOCK),
    ("V2-1 치환 속 여러 줄 작은따옴표 커밋 글 뒤의 -a(접힌 자리가 같은 꼴을 만든다)", 'echo "$(git commit -m \'feat\n\n본문\' -a)"', BLOCK),
    ("V2-1 치환 속 여러 줄 큰따옴표 커밋 글 뒤의 -a", 'echo "$(git commit -m "feat\n\n본문" -a)"', BLOCK),
    ("V2-1 다른 셸에 넘긴 글 안", "bash -c 'echo \"$(git add \"a b\" -A)\"'", BLOCK),
    ("V2-1 치환 안에서 && 로 이은 둘째 명령", 'echo "$(git add "a b" && git commit -m "x y" -a)"', BLOCK),
    ("V2-1 치환 안의 줄 잇기 뒤", 'echo "$(git add "a b" \\\n  -A)"', BLOCK),
    ("V2-1 따옴표 글 둘 뒤", 'echo "$(git add "a b" "c d" -A)"', BLOCK),
    ("V2-1 뒤에 경로를 적은 커밋이 이어져도", 'echo "$(git add "a b" -A)" && git commit -m "docs: 정리" -- a.md', BLOCK),
    ("V2-1 겹친 치환의 안쪽", 'echo "값 $(echo "x y" $(git commit -m "m n" -a))"', BLOCK),
    ("V2-1 흔한 겹친 치환 둘 뒤의 셋째", "".join(NESTED[:2]) + BAD_SUB, BLOCK),
    ("V2-1 겹친 치환 서른하나 뒤의 서른둘째(살펴보는 수의 끝)", "".join(NESTED[:31]) + BAD_SUB, BLOCK),
    ("V2-1 4000자를 넘는 치환 셋 뒤(따로 읽는 글자 수 안)", "".join(LONGSUB[:3]) + BAD_SUB, BLOCK),
    ("V2-1 같은 치환이 서른 번 되풀이된 뒤", NESTED[0] * 30 + BAD_SUB, BLOCK),
    ("V2-1 통째 표기가 치환의 3900자째에", 'echo "$(git add "a b" ' + "y " * 1940 + '-A)"', BLOCK),
    ("V2-1 치환 속 따옴표로 싼 이름의 배포", 'echo "$(npx supabase@latest functions deploy "api name")"', BLOCK),
    ("V2-1 $(dirname \"$0\") 뒤의 add -A", 'cd "$(dirname "$0")" && git add "a b" -A', BLOCK),
    ("V2-1 $(cat \"…\") 커밋 글 뒤의 -a", 'git commit -m "$(cat "msg file.txt")" -a', BLOCK),
    # 통과해야 할 것 — 겹친 따옴표 치환은 흔하다
    ("V2-1 $(dirname \"$0\") 뒤 경로를 적은 커밋", 'cd "$(dirname "$0")" && git commit -m "fix: 점 . 처리" -- a.js', PASS),
    ("V2-1 $(dirname \"$0\")/.. 뒤 경로를 적은 add", 'cd "$(dirname "$0")/.." && git add -- "docs/a b.md"', PASS),
    ("V2-1 $(basename \"$PWD\") 뒤 괄호가 든 커밋 글", 'echo "$(basename "$PWD")" && git commit -m "docs: (.) 정리" -- a.md', PASS),
    ("V2-1 치환 속 git log --format=\"%s\"", 'echo "$(git log -1 --format="%s")"', PASS),
    ("V2-1 치환 속 git log -- .", 'MSG="$(git log -1 --format="%s" -- .)"', PASS),
    ("V2-1 치환 속 git diff -- \"a b.md\" .", 'echo "$(git diff --stat -- "a b.md" .)"', PASS),
    ("V2-1 $(printf …) 커밋 글 + 경로", 'git commit -m "$(printf "%s\\n" "제목" "본문")" -- a.js', PASS),
    ("V2-1 $(cat \"…\") 커밋 글 + 경로", 'git commit -m "$(cat "msg file.txt")" -- a.js', PASS),
    ("V2-1 치환 속 git status 뒤 경로를 적은 add(경로를 글자로 — 예전 줄의 \"$x\" 꼴은 12-27 부터 해 없이 막힘 · [add 경로 변수] AV-6)", 'x="$(git status --short "a b")"; git add -- a.md', PASS),
    ("V2-1 치환 속 경로를 적은 커밋(글에 . 과 -a)", 'echo "$(git commit -m "docs: 표 . 정리 -a" -- a.md)"', PASS),
    ("V2-1 치환 속 경로를 적은 add", 'echo "$(git add -- "a b.txt")"', PASS),
    ("V2-1 치환 속 경로를 적은 커밋", 'echo "$(git commit -m "x y" -- "a b.txt")"', PASS),
    ("V2-1 치환 속 grep 의 글자", 'echo "$(grep -c "git add -A" "docs/a b.md")"', PASS),
    ("V2-1 치환 속 git log | wc", 'N="$(git log --oneline -- "docs/a b.md" | wc -l)"; echo "$N"', PASS),
    ("V2-1 치환 뒤 echo 의 글자", 'echo "$(git add "a b.txt")" && echo "-A 는 쓰지 않는다"', PASS),
    ("V2-1 $(git rev-parse …) 뒤 경로를 적은 add · 커밋",
     'cd "$(git rev-parse --show-toplevel)" && git add -- "a b.md" && git commit -m "fix: x" -- "a b.md"', PASS),
    ("V2-1 두 겹 치환 뒤 경로를 적은 add", 'python tools/x.py --root "$(cd "$(dirname "$0")" && pwd)" && git add -- a.js', PASS),
    ("V2-1 $(date \"+…\") 뒤 글에 . 과 -a 가 든 커밋", 'echo "$(date "+%Y-%m-%d")" && git commit -m "chore: . -a" -- a.js', PASS),
    ("V2-1 커밋 글 안의 넘긴 따옴표와 $(x)", 'git commit -m "docs: \\"$(x)\\" 꼴 -a ." -- a.md', PASS),
    # V2-2 — 파일을 짚은 것이다(통째가 아니다)
    # bash 는 따옴표 밖의 중괄호를 펼친다(파일을 짚은 것) — 파워셸에는 펼침이 없고 거기서 낱말이 끊긴다(파워셸 도구에서는 막는다)
    ("V2-2 ./{a,b}", "git add ./{index.html,app.js}", (PASS, BLOCK)),
    ("V2-2 .{a,b}", "git add .{gitignore,gitattributes}", (PASS, BLOCK)),
    ("V2-2 ../{a,b}/x.js", "git add ../{a,b}/x.js", (PASS, BLOCK)),
    ("V2-2 *{.js,.css}", "git add *{.js,.css}", (PASS, BLOCK)),
    ("V2-2 -- .{a,b}.json", "git add -- .{eslintrc,prettierrc}.json", (PASS, BLOCK)),
    ("V2-2 stage ./{a,b}.js", "git stage ./{a,b}.js", (PASS, BLOCK)),
    ("V2-2 commit -- .{a,b}", 'git commit -m "x" -- .{gitignore,gitattributes}', (PASS, BLOCK)),
    ("V2-2 commit -- ./{a,b}.js", "git commit -m x -- ./{a,b}.js", (PASS, BLOCK)),
    ("V2-2 :/{a,b}", "git add :/{a,b}", (PASS, BLOCK)),
    ("V2-2 역빗금으로 넘긴 괄호", "git add ./\\(group\\)/page.tsx", (PASS, BLOCK)),
    ("V2-2 역빗금으로 넘긴 중괄호", "git add .\\{a}.txt", (PASS, BLOCK)),
    ("V2-2 역빗금으로 넘긴 괄호 — .\\(x)", "git add .\\(x)", (PASS, BLOCK)),
    # 따옴표 안의 괄호 · 중괄호는 어느 셸에서나 글자다
    ("V2-2 큰따옴표로 싼 ./(group)/…", 'git add "./(group)/page.tsx"', PASS),
    ("V2-2 작은따옴표로 싼 ./(group)/…", "git add './(group)/page.tsx'", PASS),
    ("V2-2 큰따옴표로 싼 ../(old)/…", 'git add "../(old)/x.js"', PASS),
    ("V2-2 commit -- \"./(x)/a.js\"", 'git commit -m "fix: 고침" -- "./(x)/a.js"', PASS),
    ("V2-2 파워셸 경로 \".\\(old)\\x.js\"", 'git add ".\\(old)\\x.js"', PASS),
    ("V2-2 큰따옴표로 싼 ./{a,b}.js", 'git add "./{a,b}.js"', PASS),
    ("V2-2 작은따옴표로 싼 ./{a}.txt", "git add './{a}.txt'", PASS),
    ("V2-2 큰따옴표로 싼 .(x)", 'git add ".(x)"', PASS),
    ("V2-2 괄호가 든 한 낱말 커밋 글 + 경로", 'git commit -m "fix(app)" -- a.js', PASS),
    ("V2-2 괄호 안에 점이 든 한 낱말 커밋 글 + 경로", 'git commit -m "fix(.)" -- a.js', PASS),
    ("V2-2 작은따옴표 한 낱말 커밋 글 + 경로", "git commit -m 'fix(app):x' -- a.js", PASS),
    ("V2-2 괄호가 든 -C 값 + 경로를 적은 add", 'git -C "C:/My(x)/repo" add -- a.js', PASS),
    ("V2-2 괄호 · 중괄호가 든 파일 이름 둘", 'git add "a(b).txt" "c{d}.txt"', PASS),
    # (예전 줄 「V2-2 ./$(…)」 통과는 12-27 막음 — [add 경로 변수] 의 AV-2 로 옮겼다)
    ("V2-2 가운데의 중괄호 펼침", "git add src/{a,b}.js -- b{1,2}.js", PASS),
    # 파워셸은 따옴표 밖의 ( 에서 낱말을 끊는다 — 앞의 . · -A 가 그대로 인자다(bash 에서는 문법 오류라 돌지 않는다)
    ("V2-2 .($null)", "git add .($null)", BLOCK),
    ("V2-2 .(\"\")", 'git add .("")', BLOCK),
    ("V2-2 -A(1)", "git add -A(1)", BLOCK),
    ("V2-2 --all($null)", "git add --all($null)", BLOCK),
    ("V2-2 ./(\"g\")/page.tsx", 'git add ./("g")/page.tsx', BLOCK),
    ("V2-2 stage .(\"\")", 'git stage .("")', BLOCK),
    ("V2-2 :/($null)", "git add :/($null)", BLOCK),
    ("V2-2 commit .($null)", 'git commit -m "x" .($null)', BLOCK),
    ("V2-2 commit -a($null)", "git commit -a($null)", BLOCK),
    # 따옴표 안의 괄호가 있어도 통째는 통째다
    ("V2-2 괄호가 든 파일 이름 뒤의 -A", 'git add "a(b)" -A', BLOCK),
    ("V2-2 중괄호가 든 파일 이름 뒤의 .", 'git add "a{b}" .', BLOCK),
    ("V2-2 따옴표로 싼 . 뒤의 괄호 이름", 'git add "." "a(b)"', BLOCK),
    ("V2-2 괄호가 든 한 낱말 커밋 글 뒤의 -a", 'git commit -m "fix(app)" -a', BLOCK),
    ("V2-2 괄호가 든 -C 값 뒤의 add -A", 'git -C "C:/My(x)/repo" add -A', BLOCK),
    ("V2-2 따옴표로 싼 :(top)", 'git add ":(top)"', BLOCK),
    ("V2-2 따옴표로 싼 :(exclude)x 뿐", 'git add ":(exclude)x"', BLOCK),
    ("V2-2 묶음 안 — 괄호가 든 이름 뒤의 .", '(git add "a(b)" .)', BLOCK),
    ("V2-2 파워셸 if — 괄호가 든 경로 뒤", 'if (Test-Path "x(1)") { git add . }', BLOCK),
    ("V2-2 치환 속 — 괄호가 든 이름 뒤의 -A", 'echo "$(git add "./(x)" -A)"', BLOCK),
    # 빼기 경로 뒤에 떨어져 있는 중괄호 펼침 — bash 는 인자를 하나 이상 더 만든다(빼기 경로뿐이 아니다) · 파워셸은 아니다
    ("V2-2 빼기 경로 뒤의 중괄호 펼침", "git add ':!secret' {a,b}.js", (PASS, BLOCK)),
    ("V2-2 commit — 빼기 경로 뒤의 중괄호 펼침", "git commit -m x -- ':!a.js' {b,c}.js", (PASS, BLOCK)),
    ("V2-2 빼기 경로 뒤의 따옴표로 싼 중괄호 이름", "git add ':!secret' \"{a}.js\"", PASS),
    ("V2-2 빼기 경로 뒤의 괄호(파워셸에서는 없을 수도 있는 인자다)", "git add ':!secret' ($null)", BLOCK),
    ("V2-2 역빗금 둘 뒤의 괄호(넘긴 것이 아니다)", "git add .\\\\(x)", BLOCK),
    # 변이 시험(훅의 갈래를 하나씩 망가뜨린 사본)이 살아남던 자리 — V2-1 의 치환 읽기
    ("V2-1 치환 안의 괄호 식 뒤(파워셸 꼴)", '$o = "$(git add (Get-Item x) "a b" -A)"', BLOCK),
    ("V2-1 치환 속 따옴표 글 안의 닫는 괄호", 'echo "$(git add "a)b" -A)"', BLOCK),
    ("V2-1 치환 앞에 괄호 글자가 있는 큰따옴표 글", 'echo "결과(1): $(git add "a b" -A)"', BLOCK),
    ("V2-1 치환 앞에 닫는 괄호 글자가 있는 큰따옴표 글", 'echo "a) b $(git add "a b" -A)"', BLOCK),
    ("V2-1 같은 긴 치환 서른 번 뒤(같은 것은 한 번만 센다)", SAME_LONG + BAD_SUB, BLOCK),
    ("V2-1 작은따옴표 글의 $( 는 치환이 아니다", "echo '$(git add '-A')'", PASS),
    ("V2-1 치환 뒤의 글자(치환은 짝 맞는 괄호에서 끝난다)", 'x="$(basename "$a")"; echo "git add -A 는 쓰지 않는다"', PASS),
    ("V2-1 치환 속 넘긴 따옴표가 든 글의 -A(bash 에서는 글자다 — 치환도 바깥과 같은 방식으로 읽는다)",
     'echo "$(git add "x y" "a\\" -A")"', (PASS, BLOCK)),
    ("V2-1 닫힌 치환 마흔 개 뒤(닫힌 것은 세지 않는다)", 'a="$(date)"; ' * 40 + BAD_SUB, BLOCK),
    ("V2-1 안쪽 치환이 닫힌 뒤의 -A(가장 바깥 치환부터 읽는다)", 'echo "$(git add $(echo "a b") -A)"', BLOCK),
    # 닫는 괄호 · 중괄호도 따옴표 안이거나 bash 에서 역빗금으로 넘겼으면 글자다(낱말이 이어진다)
    ("V2-2 따옴표로 싼 닫는 괄호 이름", 'git add "./)x"', PASS),
    ("V2-2 작은따옴표로 싼 닫는 중괄호 이름", "git add './}x'", PASS),
    ("V2-2 commit -- 따옴표로 싼 닫는 괄호 이름", 'git commit -m "fix" -- "./)x"', PASS),
    ("V2-2 역빗금으로 넘긴 닫는 괄호", "git add ./\\)x", (PASS, BLOCK)),
    ("V2-2 묶음 안 — 윈도 경로 .\\ 뒤의 닫는 괄호(bash 에서는 문법 오류 · 파워셸에서는 통째)", "(git add .\\)", BLOCK),
    ("V2-2 묶음 안 — 따옴표로 싼 . 뒤의 닫는 괄호", '(git add ".")', BLOCK),
    ("V2-2 파워셸 덩이 안 — 따옴표로 싼 .", 'if ($x) { git add "." }', BLOCK),
    # 닫는 쪽 · 빈칸으로 떨어진 것은 그대로 막는다
    ("V2-2 (git add .)", "(git add .)", BLOCK),
    ("V2-2 { git add .; }", "{ git add .; }", BLOCK),
    ("V2-2 $(git add .)", "echo $(git add .)", BLOCK),
    ("V2-2 if ($?) { git add . }", "if ($?) { git add . }", BLOCK),
    ("V2-2 함수 안의 add -A", "f() { git add -A; }", BLOCK),
    ("V2-2 빈칸으로 떨어진 ./ 뒤의 중괄호", "git add ./ {a,b}.js", BLOCK),
    ("V2-2 빈칸으로 떨어진 . 뒤의 괄호", "git add . (x)", BLOCK),
    ("V2-2 괄호로 묶은 명령 안의 add .", "(cd x && git add .) && echo ok", BLOCK),
    ("V2-2 if/else 의 첫 갈래", "if (Test-Path x) { git add -A } else { git add -- a.js }", BLOCK),
    ("V2-2 닫는 괄호 뒤에 붙은 여는 괄호", "$(git commit -a)(x)", BLOCK),
    # V2-3 · V2-4
    ("V2-3 따옴표 없는 표지(<<EOF)의 heredoc 은 가리지 않는다 — 본문의 $( ) 가 실행된다",
     'git commit -m "$(cat <<EOF\n$(git add -A)\nEOF\n)" -- a.js', BLOCK),
    ("V2-4 본문에 큰따옴표가 든 파워셸 @\"…\"@ 커밋 글 뒤의 -a", 'git commit -m @"\n제목 "따옴표\n"@ -a', BLOCK),
    ("V2-4 본문에 큰따옴표가 든 파워셸 @\"…\"@ 커밋 글 + 경로", 'git commit -m @"\n제목 "따옴표\n"@ -- a.js', PASS),
    # 실제 세션에서 본 것 — 글자로 적힌 배포 명령
    ("grep 무늬에 적힌 배포 명령", 'grep -n "supabase functions deploy" docs/notes/backend-api.md', PASS),
    ("echo 에 적힌 배포 명령", 'echo "supabase functions deploy 는 직접 부르지 않는다"', PASS),
    ("작은따옴표 grep 무늬에 적힌 배포 명령", "grep -rn 'supabase functions deploy' .claude/skills", PASS),
]

# ── 실제 세션(최종 훅 · 2026-12-25)에서 찾은 것 — 접히는 따옴표 낱말의 앞머리 ──────────────────────────
# 빈칸 · ; & | 백틱 · $( 가 든 따옴표 글은 낱말 하나로 접어 읽는다. 그때 앞머리(빼기 경로 표시 · 옵션 이름)까지 사라져
# 빼기 경로가 보통 경로로, 옵션이 경로나 하위 명령으로 읽혔다 — 진짜 git 에 --dry-run 으로 대 보면 모두 통째로 담긴다.
VERIFY3 = [
    # V3-1 빈칸 · ; · 치환이 든 빼기 경로 — 접어도 빼기 경로다
    ("V3-1 빈칸이 든 빼기 경로뿐", "git add ':!a b.txt'", BLOCK),
    ("V3-1 큰따옴표 — 빈칸이 든 빼기 경로뿐", 'git add ":!a b.txt"', BLOCK),
    ("V3-1 빈칸이 든 :(exclude) 뿐", "git add ':(exclude)a b.txt'", BLOCK),
    ("V3-1 빈칸이 든 :^ 뿐", "git add ':^a b.txt'", BLOCK),
    ("V3-1 빈칸이 든 :(top,exclude) 뿐", "git add ':(top,exclude)a b'", BLOCK),
    ("V3-1 빈칸이 든 빼기 경로 둘", "git add ':!a b.txt' ':!c d.txt'", BLOCK),
    ("V3-1 ; 이 든 빼기 경로뿐", "git add ':!a;b'", BLOCK),
    ("V3-1 치환이 든 빼기 경로뿐", 'git add ":!$(cat skip.txt)"', BLOCK),
    ("V3-1 -- 뒤의 빈칸이 든 빼기 경로뿐", "git add -- ':!a b.txt'", BLOCK),
    ("V3-1 stage — 빈칸이 든 빼기 경로뿐", "git stage ':!a b.txt'", BLOCK),
    ("V3-1 commit -- 빈칸이 든 빼기 경로뿐", "git commit -m 'x' -- ':!a b.txt'", BLOCK),
    ("V3-1 commit — 빈칸이 든 글 뒤의 빈칸이 든 빼기 경로", 'git commit -m "x y" ":!a b.txt"', BLOCK),
    ("V3-1 빈칸이 든 빼기 경로 뒤의 ($null)(실제 세션의 파워셸 도구에서 지나간 줄)", "git add --dry-run ':!a b.txt' ($null)", BLOCK),
    ("V3-1 빈칸이 든 빼기 경로 + 파일", "git add ':!a b.txt' x.js", PASS),
    ("V3-1 빈칸이 든 빼기 경로 + 빈칸이 든 파일", "git add ':!a b.txt' 'c d.txt'", PASS),
    ("V3-1 빈칸이 든 빼기 경로 뒤의 중괄호 펼침", "git add ':!a b.txt' {a,b}.js", (PASS, BLOCK)),
    ("V3-1 빈칸이 든 파일 하나", "git add 'a b.txt'", PASS),
    ("V3-1 빈칸으로 시작하는 글은 빼기 경로가 아니다", "git add ' :!a b'", PASS),
    ("V3-1 커밋 글이 :! 로 시작한다", "git commit -m ':! 로 시작하는 경로 설명' -- a.js", PASS),
    ("V3-1 커밋 글이 :! 로 시작하고 경로가 없다(색인에 담아 둔 것만)", 'git commit -m ":! 설명 글"', PASS),
    ("V3-1 echo 의 글", "echo ':!a b' && git add -- a.js", PASS),
    # V3-2 한 낱말로 싼 옵션 — 앞머리의 옵션 이름은 남긴다("-am 글" 은 git commit 에게 -a 와 -m " 글" 이다)
    ("V3-2 한 낱말로 싼 -am 글", 'git commit "-am msg"', BLOCK),
    ("V3-2 작은따옴표 — 한 낱말로 싼 -am 글", "git commit '-am fix it'", BLOCK),
    ("V3-2 한 낱말로 싼 -qam 글", 'git commit "-qam fix it"', BLOCK),
    ("V3-2 한 낱말로 싼 -am;글", 'git commit "-am;x"', BLOCK),
    ("V3-2 한 낱말로 싼 -aF 파일", 'git commit "-aF msg.txt"', BLOCK),
    ("V3-2 글을 붙여 쓴 -amfix 글", 'git commit "-amfix it"', BLOCK),
    ("V3-2 한 낱말로 싼 --git-dir=값 뒤의 add -A", 'git "--git-dir=my repo/.git" add -A', BLOCK),
    ("V3-2 한 낱말로 싼 --work-tree=값 뒤의 add .", 'git "--work-tree=my tree" add .', BLOCK),
    ("V3-2 한 낱말로 싼 --message=글 뒤의 빼기 경로뿐", "git commit \"--message=fix it\" ':!x'", BLOCK),
    ("V3-2 한 낱말로 싼 -m 글 뒤의 -a", 'git commit "-m fix it" -a', BLOCK),
    ("V3-2 한 낱말로 싼 -m 글 + 경로", 'git commit "-m fix it" -- a.js', PASS),
    ("V3-2 한 낱말로 싼 -m 글 안의 -a(글자다)", 'git commit "-m fix -a thing" -- a.js', PASS),
    ("V3-2 -m 의 값이 -am 으로 시작하는 글", 'git commit -m "-am 을 쓰지 않는다" -- a.js', PASS),
    ("V3-2 -m 에 붙여 쓴 값이 -a 로 시작하는 글", 'git commit -m"-a 금지" -- a.js', PASS),
    ("V3-2 둘째 -m 의 값이 -a 로 시작하는 글", 'git commit -m "fix" -m "-a 금지" -- a.js', PASS),
    ("V3-2 --author 의 값이 -a 로 시작하는 글", 'git commit --author "-a B <a@b.c>" -m x -- a.js', PASS),
    # 줄여 쓴 긴 옵션(--mess = --message)도 값을 받는다 — 그 값이 -a 로 시작하는 글이어도 옵션으로 읽지 않는다
    ("V3-2 줄여 쓴 --mess 의 값이 -am 으로 시작하는 글", 'git commit --mess "-am 을 쓰지 않는다" -- a.js', PASS),
    ("V3-2 줄여 쓴 --auth 의 값이 -a 로 시작하는 글", 'git commit --auth "-a B <a@b.c>" -m x -- a.js', PASS),
    ("V3-2 줄여 쓴 --mess 의 값 뒤의 -a", 'git commit --mess "fix it" -a', BLOCK),
    ("V3-2 줄여 쓴 --mess 의 값 뒤의 . ", "git commit --mess fix .", BLOCK),
    ("V3-2 값을 받지 않는 --amend 뒤의 -a", "git commit --amend -a", BLOCK),
    ("V3-2 값을 받지 않는 --no-edit 뒤의 .", "git commit --amend --no-edit .", BLOCK),
    ("V3-2 --edit 뒤의 -a(--reedit-message 의 가운데 글자와 같아도 값을 받는 옵션이 아니다)", "git commit --edit -a", BLOCK),
    ("V3-2 글 가운데의 -a 는 옵션이 아니다(빈칸이 든 파일 이름)", 'git commit -m x "my -a file.txt"', PASS),
    ("V3-2 한 낱말로 싼 --git-dir=값 뒤의 경로를 적은 add", 'git "--git-dir=my repo/.git" add -- a.js', PASS),
    ("V3-2 한 낱말로 싼 --message=글 + 경로", 'git commit "--message=fix it" -- a.js', PASS),
    ("V3-2 한 낱말로 싼 --message=글뿐(색인에 담아 둔 것만)", 'git commit "--message=fix it"', PASS),
    ("V3-2 commit -- 뒤의 - 로 시작하는 빈칸 든 파일 이름", 'git commit -m x -- "-a file.txt"', PASS),
    ("V3-2 add -- 뒤의 - 로 시작하는 빈칸 든 파일 이름", 'git add -- "-A file.txt"', PASS),
    ("V3-2 한 낱말로 싼 --pathspec-from-file=값(12-27 막음 — 목록의 경로를 모두 담는다 · AV-18)",
     'git add "--pathspec-from-file=my list.txt"', BLOCK),
    ("V3-2 echo 의 글", 'echo "-am msg"; git commit -m x -- a.js', PASS),
    ("V3-2 다른 명령의 -m 값", 'git stash push -m "-a b" -- a.js', PASS),
    # V3-3 빼기 경로뿐인 명령에 돌려 쓰기가 붙은 꼴 — 돌려 쓰는 곳(2 · 파일 이름)은 경로 인자가 아니다
    ("V3-3 빼기 경로뿐 + 2>&1", "git add ':!docs' 2>&1", BLOCK),
    ("V3-3 빼기 경로뿐 + 2>&1 | tail", "git add ':!docs' 2>&1 | tail -3", BLOCK),
    ("V3-3 빼기 경로뿐 + > 파일", "git add ':!docs' > out.txt", BLOCK),
    ("V3-3 빼기 경로뿐 + >파일(붙여 씀 — 예전 [한계] 줄)", "git add ':!docs'>out.txt", BLOCK),
    ("V3-3 빼기 경로뿐 + 2>/dev/null", "git add ':!docs' 2>/dev/null", BLOCK),
    ("V3-3 빼기 경로뿐 + >> 파일", "git add ':!docs' >> log.txt", BLOCK),
    ("V3-3 빼기 경로뿐 + < 파일", "git add ':!docs' < /dev/null", BLOCK),
    ("V3-3 빼기 경로뿐 + 따옴표로 싼 빈칸 든 파일로 돌려 쓰기", "git add ':!docs' > \"my log.txt\"", BLOCK),
    ("V3-3 빈칸이 든 빼기 경로뿐 + 2>&1", 'git add ":!a b.txt" 2>&1', BLOCK),
    ("V3-3 commit -- 빼기 경로뿐 + 2>&1", "git commit -m x -- ':!docs' 2>&1", BLOCK),
    ("V3-3 파워셸 — 빼기 경로뿐 + 2>$null", "git add ':!docs' 2>$null", BLOCK),
    ("V3-3 파워셸 — 빼기 경로뿐 + 2>&1 | Out-Null", "git add ':!docs' 2>&1 | Out-Null", BLOCK),
    ("V3-3 2>&1 뒤에 온 -A(>& 는 명령을 끊지 않는다)", "git add a.js 2>&1 -A", BLOCK),
    ("V3-3 2>&1 뒤에 온 commit 의 -a", 'git commit -m "x" 2>&1 -a', BLOCK),
    ("V3-3 <&3 뒤에 온 -A", "git add a.js <&3 -A", BLOCK),
    ("V3-3 2>&- 뒤에 온 -A(번호가 아닌 것이 와도 >& 는 돌려 쓰기다)", "git add a.js 2>&- -A", BLOCK),
    ("V3-3 덩이 안 — 2>&1 뒤에 온 -A(괄호 · 중괄호에서 끊은 조각도 >& 에서 끊지 않는다)",
     "if ($ok) { git commit -m x -- a.js } else { git add b.js 2>&1 -A }", BLOCK),
    ("V3-3 >&2 뒤의 && 는 명령을 끊는다", "echo x >&2 && git add -A", BLOCK),
    ("V3-3 2>&1 뒤의 & 는 명령을 끊는다", "sleep 1 2>&1 & git add -A", BLOCK),
    ("V3-3 빼기 경로 + 파일 + 2>&1", "git add ':!docs' a.js 2>&1", PASS),
    ("V3-3 빼기 경로 + 2>&1 뒤의 파일", "git add ':!docs' 2>&1 a.js", PASS),
    ("V3-3 빼기 경로 + > 파일 뒤의 파일", "git add ':!docs' > out.txt a.js", PASS),
    ("V3-3 빼기 경로 + 숫자로 끝나는 파일 이름에 붙은 돌려 쓰기", "git add ':!docs' v2>out.txt", PASS),
    ("V3-3 빼기 경로 + 이름이 숫자인 파일(빈칸 뒤의 > 는 그 숫자와 따로다)", "git add ':!docs' 2 > out.txt", PASS),
    ("V3-3 파일 + 2>&1 | tail", "git add -- a.js 2>&1 | tail -3", PASS),
    ("V3-3 commit -- 파일 + 2>&1", "git commit -m x -- a.js 2>&1", PASS),
    ("V3-3 커밋 글 뒤의 2>&1(경로 없음)", 'git commit -m "x y" 2>&1 | tail -2', PASS),
    ("V3-3 커밋 글 안의 > 는 글자다", 'git commit -m "a > b" -- a.js', PASS),
    ("V3-3 2>&1 뒤에 이어 적은 다른 명령", "git status 2>&1; git add -- a.js", PASS),
    ("V3-3 >&2 로 끝나는 echo 뒤의 경로를 적은 add", "echo 시작 >&2; git add -- a.js", PASS),
    # V3-4 — 괄호 · 중괄호 · 백틱에서 끊은 잔 조각도 ; | & 에서 끊는다(조각 정규식을 고쳤으니 못 박아 둔다):
    #   다음 명령의 인자(점 · -A)를 앞 git 의 인자로 읽지 않는다
    ("V3-4 덩이 안 — ; 뒤 다른 명령의 점", "if ($ok) { git add a.js; Write-Host . }", PASS),
    ("V3-4 명령 치환 안 — ; 뒤 다른 명령의 점", "$(git add a.js; echo .)", PASS),
    ("V3-4 괄호 안 — | 뒤 다른 명령의 점", "(git add a.js | grep .)", PASS),
    ("V3-4 백틱 안 — | 뒤 다른 명령의 점", "`git add a.js | wc -l .`", PASS),
    ("V3-4 괄호 안 — && 뒤 다른 명령의 점", "(git add a.js && ls .)", PASS),
    ("V3-4 괄호 안 — & 뒤 다른 명령의 -A", "(git add a.js & echo -A)", PASS),
    ("V3-4 괄호 안 — 경로를 적은 commit 뒤 && 다른 명령의 점", "(git commit -m x -- a.js && echo .)", PASS),
    ("V3-4 덩이 안 — ; 뒤의 진짜 add -A", "{ git add a.js; git add -A; }", BLOCK),
    ("V3-4 괄호 안 — && 뒤의 진짜 commit -am", "(git add a.js && git commit -am x)", BLOCK),
    ("V3-4 괄호 안 — | 뒤의 진짜 add 점", "(git add a.js | git add .)", BLOCK),
    # 여러 줄 따옴표 낱말도 같은 앞머리를 남긴다(이름에 줄바꿈이 든 파일을 뺀 나머지 전부)
    ("V3-1 줄바꿈이 든 빼기 경로뿐", "git add ':!a b\nc'", BLOCK),
    ("V3-1 줄바꿈이 든 빼기 경로 + 파일", "git add ':!a b\nc' x.js", PASS),
    ("V3-2 여러 줄 글을 한 낱말로 싼 -am", 'git commit "-am 제목\n본문"', BLOCK),
    ("V3-2 여러 줄 커밋 글이 -a 로 시작하는 줄을 품는다", 'git commit -m "제목\n\n-a 를 쓰지 않는다" -- a.js', PASS),
]

# ── 끝 검증(2026-12-25)에서 찾은 것 — 줄 이름 앞은 판정의 사례 번호 ─────────────────────────────────────
# J · X 로 시작하는 줄(판정만 본 대조 · 반례)을 빼고는 진짜 git(임시 저장소)으로 무엇이 담기는지 확인한 꼴이다.
# (대조) 는 고치기 전에도 같던 줄.
# 덩이 여덟(if + elseif 일곱) — 이어 보기(MAX_CHAIN 8)의 끝을 재는 줄에 쓴다
CHAIN8 = "if ($a) { git add a.js }" + "".join(" elseif ($b%d) { git add a.js }" % i for i in range(7))
VERIFY4 = [
    # HB-1 줄 끝 역빗금 — 파워셸에서는 폴더 경로의 끝(줄 잇기는 백틱)이고 bash 도 역빗금 둘은 글자다.
    # 이어 읽어 막을 것이 안 보이면 잇지 않고 한 번 더 읽는다(이어 읽기는 그대로 — 넘겨받은 bash 에게는 줄 잇기다: A8)
    ("A1 HB-1 파워셸: add 폴더\\ 다음 줄의 commit -am", 'git add sub\\\ngit commit -am "sub"', (PASS, BLOCK)),
    ("A2 HB-1 파워셸: add .\\폴더\\ 다음 줄의 commit -am", 'git add .\\docs\\\ngit commit -am "docs"', (PASS, BLOCK)),
    ("A3 HB-1 파워셸: commit -- .\\폴더\\ 다음 줄의 add -A", 'git commit -m "x" -- .\\docs\\\ngit add -A', (PASS, BLOCK)),
    ("K11 HB-1 파워셸: commit -- 폴더\\ 다음 줄의 commit -a", 'git commit -m "x" -- docs\\\ngit commit -a -m "y"', (PASS, BLOCK)),
    ("A7 HB-1 파워셸: add 폴더\\ + CRLF 다음 줄의 commit -a", 'git add sub\\\r\ngit commit -a -m "x"', (PASS, BLOCK)),
    ("A4 HB-1 bash: 역빗금 둘(글자)로 끝난 add 다음 줄의 commit -am", "git add sub\\\\\ngit commit -am x", BLOCK),
    ("A8 HB-1 넘겨받은 bash 에게는 줄 잇기 — 역빗금 둘 + 줄바꿈 뒤의 -A", 'bash -c "git add \\\\\n-A"', BLOCK),
    ("A9 HB-1 (대조) Set-Location 폴더\\ 다음 줄의 commit -a", "Set-Location .\\sub\\\ngit commit -a -m x", BLOCK),
    ("K12 HB-1 (대조) bash 진짜 줄 잇기 — 짚은 것 sub/ · a.js", "git add sub/ \\\n  a.js", PASS),
    ("X-n HB-1 (대조) 역빗금 둘 다음 줄의 파일", "git add sub\\\\\n  a.js", PASS),
    ("X-n2 HB-1 (대조) 파워셸 폴더\\ 다음 줄의 git log", "git status .\\docs\\\ngit log -1", PASS),
    # HB-2 (나) 한 줄 덩이 · 괄호 — 묶음을 닫는 자리(} 뒤가 else · elseif · catch · finally · while · until /
    # git 앞에 열린 ( 를 닫는 ))에서만 인자를 끊는다. 그 밖의 } ) 는 글자일 수 있다(B4 B7 B8 B10)
    ("B1 HB-2 한 줄 if/else — else 덩이의 -ForegroundColor 는 git 의 인자가 아니다", 'if (Test-Path a.js) { git add a.js } else { Write-Host "none" -ForegroundColor Red }', PASS),
    ("B2 HB-2 한 줄 try/catch — catch 덩이의 -ErrorAction", "try { git add a.js } catch { Write-Error $_ -ErrorAction Stop }", PASS),
    ("B3 HB-2 한 줄 if/else — 경로 없는 commit 뒤 else 덩이의 -ea", 'git add a.js; if ($true) { git commit -m "msg" } else { Remove-Item tmp.txt -ea 0 }', PASS),
    ("B5 HB-2 bash 치환 — 닫는 ) 뒤의 점은 echo 의 인자", "echo $(git add a.js) .", PASS),
    ("B9 HB-2 if 조건 괄호 안의 add — 닫는 ) 뒤의 -ForegroundColor", "if ((git add a.js) -or $true) { Write-Host ok -ForegroundColor Green }", PASS),
    ("K4 HB-2 앞줄에서 열린 try 덩이 — catch 덩이의 -ErrorAction", "try {\n    git add a.js } catch { Write-Error $_ -ErrorAction Stop }", PASS),
    ("X-j HB-2 한 줄 if/else — 두 덩이 모두 파일", "if ($x) { git add a.js } else { git add b.js }", PASS),
    ("B4 HB-2 덩이에 넘긴 인자 — & { git add $args } -A", "& { git add $args } -A", BLOCK),
    ("B7 HB-2 백틱으로 넘긴 ) 는 글자 — 커밋 글 뒤의 -a", "git commit -m fix`) -a", BLOCK),
    ("B8 HB-2 따옴표 없는 커밋 글의 } — 뒤가 else 가 아니면 끊지 않는다", "git commit -m fix} -a", BLOCK),
    ("B10 HB-2 cmd 에 넘긴 글의 ) — git 앞에 열린 ( 가 없으면 끊지 않는다", 'cmd /c "git commit -m fix) -a"', BLOCK),
    ("X-k HB-2 한 줄 if/else — 둘째 덩이의 add -A", "if ($x) { git add a.js } else { git add -A }", BLOCK),
    # X1 끊은 자리 뒤의 git 을 이어서 본다(MAX_CHAIN) — 둘째 덩이 git 의 괄호 식 인자 뒤도 보인다
    ("N6 X1 else 덩이의 commit (식) -a", "if ($false) { git add a.js } else { git commit -m (Get-Content extra.txt) -a }", BLOCK),
    ("N7 X1 else 덩이의 commit (식) 점 — 이어 보기가 없으면 새로 놓친다", "if ($false) { git add a.js } else { git commit -m (Get-Content extra.txt) . }", BLOCK),
    ("N9 X1 else 덩이의 add (식) --all", 'if ($false) { git commit -m "x" -- a.js } else { git add (Get-Item b.js) --all }', BLOCK),
    ("N10 X1 finally 덩이의 commit (식) -a", "try { git add a.js } finally { git commit -m (Get-Content extra.txt) -a }", BLOCK),
    ("N8 X1 (대조) 괄호 없는 else 덩이의 commit -a", 'if ($false) { git add a.js } else { git commit -m "msg" -a }', BLOCK),
    ("N11 X1 (대조) else 덩이의 commit (식) -- 파일", "if ($false) { git add a.js } else { git commit -m (Get-Content extra.txt) -- b.js }", PASS),
    # HB-3 파워셸의 모든 줄기 돌려 쓰기 *> — 따옴표 밖의 별표는 경로가 아니다(다른 셸에 넘긴 따옴표 글 안은 그대로 읽는다)
    ("C1 HB-3 파일 + *>&1", "git add a.js *>&1", (BLOCK, PASS)),
    ("C2 HB-3 파일 + *> $null", "git add a.js *> $null", (BLOCK, PASS)),
    ("C3 HB-3 commit -- 파일 + *>&1", 'git commit -m "msg" -- a.js *>&1', (BLOCK, PASS)),
    ("X-m HB-3 파일 + *>>", "git add a.js *>> log.txt", (BLOCK, PASS)),
    ("C4 HB-3 cmd 에 넘긴 글의 *> — 그 셸에서는 글롭", 'cmd /c "git add *>out.txt"', BLOCK),
    ("J42 HB-3 bash 에 넘긴 글의 *>", "bash -c 'git add *>out.txt'", BLOCK),
    ("X-m2 HB-3 -A + *>", "git add -A *> $null", BLOCK),
    ("X-m3 HB-3 (대조) 따옴표 밖 별표 경로 + >", "git add * > out.txt", BLOCK),
    ("N3 HB-3 · HB-9 괄호 식 커밋 글 + 빼기 경로뿐 + *> — 별표를 걷어도 막는다", "git commit -m ('x' + 'y') -- ':!docs' *> $null", BLOCK),
    # HB-4 걷지 못하는 주석(따옴표 · 백틱이 든 것) 뒤의 빼기 경로뿐 — 주석 자리에서 끊은 인자로도 본다
    ("D1 HB-4 빼기 경로뿐 + 작은따옴표가 든 주석", "git add ':!docs'  # don't add docs", BLOCK),
    ("D2 HB-4 commit 빼기 경로뿐 + 작은따옴표가 든 주석", "git commit -m x -- ':!docs' # don't", BLOCK),
    ("D3 HB-4 빼기 경로뿐 + 파워셸 덩이 주석", "git add ':!docs' <# rest #>", BLOCK),
    ("D4 HB-4 빼기 경로뿐 + 큰따옴표가 든 주석", "git add ':!docs' # \"docs\" 는 빼고", BLOCK),
    ("D6 HB-4 빼기 경로뿐 + 백틱이 든 주석", "git add ':!docs' # `docs` 는 빼고", BLOCK),
    ("X-b HB-4 빼기 경로뿐 + 돌려 쓰기 + 덩이 주석", "git add -- ':!docs' 2>$null <# c #>", BLOCK),
    ("D5 HB-4 (대조) 빼기 경로뿐 + 따옴표 없는 주석", "git add ':!docs' # 나머지 전부", BLOCK),
    ("X-c HB-4 (대조) 파일 + 작은따옴표가 든 주석", "git add a.js # don't add docs", PASS),
    ("X-c2 HB-4 (대조) 파일 + 덩이 주석", "git add a.js <# rest #>", PASS),
    ("X-d HB-4 (대조) 따옴표 커밋 글의 #", 'git commit -m "fix #12" -- a.js', PASS),
    # HB-5 bash 의 &> · >| · >& · 2>& 1 — &> · >| 가 있는 줄은 거기서 끊지 않은 조각으로도 한 번 더 훑는다
    # (조각 가르기는 그대로 — cmd 에 넘긴 글에서 & 는 명령 가르기다: E8)
    ("E1 HB-5 &>/dev/null 뒤의 -A", "git add &>/dev/null -A", BLOCK),
    ("E2 HB-5 >| 파일 뒤의 -A", "git add >| out.txt -A", BLOCK),
    ("E3 HB-5 commit &> 뒤의 -a", "git commit -m x &> /dev/null -a", BLOCK),
    ("E4 HB-5 빼기 경로뿐 + >& 파일", "git add ':!docs' >& log.txt", BLOCK),
    ("E5 HB-5 빼기 경로뿐 + 2>& 1", "git add ':!docs' 2>& 1", BLOCK),
    ("E9 HB-5 &> 파일 뒤의 점", "git add &> log.txt .", BLOCK),
    ("E8 HB-5 cmd 에 넘긴 글의 &>nul 뒤 둘째 git", 'cmd /c "git add a.js &>nul git commit -am x"', BLOCK),
    ("E7 HB-5 (대조) -A + &>/dev/null", "git add -A &>/dev/null", BLOCK),
    ("X-l HB-5 (대조) 파일 + &>", "git add a.js &>/dev/null", PASS),
    ("X-l2 HB-5 (대조) 파일 + >|", "git add a.js >| out.txt", PASS),
    ("X-l3 HB-5 (대조) commit -- 파일 + &>>", "git commit -m x -- a.js &>> log.txt", PASS),
    # HB-6 git 과 하위 명령 사이의 돌려 쓰기 낱말 — 하위 명령으로 읽지 않는다
    ("F1 HB-6 git 2>&1 add -A", "git 2>&1 add -A", BLOCK),
    ("F2 HB-6 git > 파일 add 점", "git > out.txt add .", BLOCK),
    ("K7 HB-6 git &> 파일 add ./", "git &> out.txt add ./", BLOCK),
    ("K8 HB-6 git <<< 글 commit -a", "git <<< x commit -m x -a", BLOCK),
    ("K10 HB-6 git >| 파일 다음 옵션 · add -u", "git >| out.txt -C . add -u", BLOCK),
    ("K6 HB-6 · HB-3 git *>$null add -A(파워셸은 별표를 걷은 뒤 git >$null add -A)", "git *>$null add -A", (PASS, BLOCK)),
    ("X-a HB-6 (대조) git 2>파일 log", "git 2>err.txt log --oneline -- a.js", PASS),
    ("X-a2 HB-6 (대조) git 2>&1 add 파일", "git 2>&1 add a.js", PASS),
    # HB-9 ② 괄호 식 · 치환 커밋 글 뒤의 빼기 경로뿐 — 따옴표 밖의 짝 맞는 ( … ) 를 낱말 하나로 접은 사본으로도 본다
    ("H4 HB-9 괄호 식 커밋 글 + 빼기 경로뿐", "git commit -m ('x' + 'y') -- ':!docs'", BLOCK),
    ("N1 HB-9 bash 따옴표 없는 치환 커밋 글 + 빼기 경로뿐", "git commit -m $(cat extra.txt) -- ':!docs'", BLOCK),
    ("X-i2 HB-9 괄호 식 커밋 글 + -a", "git commit -m (Get-Content extra.txt) -a", BLOCK),
    ("N5 HB-9 (대조) 괄호 식 커밋 글 + 파일", "git commit -m (Get-Content extra.txt) -- a.js", PASS),
    ("X-h HB-9 (대조) 괄호 식 뒤 .메서드() 커밋 글 + 파일", "git commit -m (Get-Date).ToString() -- a.js", PASS),
    # (예전 줄 「X-i HB-9 (대조) 괄호 식 경로」 통과는 12-27 막음 — 파워셸 괄호 식은 치환이다 · [add 경로 변수] 의 AV-9 로 옮겼다)
    # HB-8 시험이 지키지 않던 네 자리(망가뜨린 사본 m01 · m04 · m06 · m14 가 1,002개를 모두 통과했다)
    ("M01 HB-8 빼기 경로뿐 + 돌려 쓰기 둘", "git add ':!docs' > /dev/null 2>&1", BLOCK),
    ("M01b HB-8 commit 빼기 경로뿐 + 돌려 쓰기 둘", "git commit -m x -- ':!docs' >/dev/null 2>&1", BLOCK),
    ("M04 HB-8 치환 둘 — 둘째 git 의 <&0 뒤 -A", "echo $(git commit -m x -- a.js) $(git add <&0 -A)", BLOCK),
    ("M06 HB-8 --me 의 값이 -a 로 시작", 'git commit --me "-a 금지" -- a.js', PASS),
    ("M06b HB-8 --au 의 값이 -a 로 시작", 'git commit --au "-a <a@b.c>" -m x -- a.js', PASS),
    ("M14 HB-8 빼기 경로뿐 + 두 자리 번호", "git add ':!docs' 10>&1", BLOCK),
    # 훅 2/3 변이(2026-12-25) — 한 자리씩 틀리게 바꾼 사본이 살아남던 자리. 줄 이름 앞은 변이 이름(MU-…)이고
    # 모두 진짜 git(임시 저장소 · bash · 파워셸 5.1)으로 무엇이 담기는지 확인한 꼴이다
    ('MU-m04 HB-8 백틱 둘 — 둘째 git 의 <&0 뒤 -A(조각을 백틱에서 끊을 때 <& 를 끊지 않아야 보인다)', 'echo `git commit -m x -- a.js` `git add <&0 -A`', BLOCK),
    ('MU-v1b HB-1 bash: 역빗금 넷(글자 둘)으로 끝난 add 다음 줄의 commit -am', 'git add sub\\\\\\\\\ngit commit -am x', BLOCK),
    ('MU-v1e HB-1 bash: 역빗금 다섯(글자 둘 + 줄 잇기) 뒤 다음 줄의 -a(파워셸은 다음 줄이 따로 — 짚은 것만)', 'git add sub\\\\\ngit commit -m x\\\\\\\\\\\n -a', (BLOCK, PASS)),
    ('MU-v1d HB-1 bash: 역빗금 둘로 끝난 add 다음 줄의 역빗금 + CRLF 잇기 뒤 -a(파워셸은 짚은 것만)', 'git add sub\\\\\ngit commit \\\r\n-a -m x', (BLOCK, PASS)),
    ('MU-v1f HB-1 파워셸: 폴더\\ 다음 줄의 백틱 + CRLF 잇기 뒤 -a(bash 는 문법 오류)', 'git add sub\\\ngit commit -m "x" `\r\n-a', (PASS, BLOCK)),
    ('MU-v3c HB-3 } 바로 뒤 *> — 괄호 식 커밋 글 + 빼기 경로뿐(bash 는 문법 오류)', "& { git commit -m (Get-Content extra.txt) -- ':!docs' }*> $null", (PASS, BLOCK)),
    ('MU-v5e HB-5 &> 파일 뒤의 빼기 경로뿐', "git add &>/dev/null ':!docs'", BLOCK),
    ('MU-v5f HB-5 >| 빈칸 파일 뒤의 빼기 경로뿐', "git add >| out.txt ':!docs'", BLOCK),
    ('MU-v6b HB-6 git 2> 다음 파일 이름이 하위 명령(log)', 'git 2> log add -A', BLOCK),
    ('MU-v6c HB-6 git >& 다음 파일 이름이 하위 명령(log)', 'git >& log add -A', BLOCK),
    ('MU-v6d HB-6 git 뒤 두 자리 번호 돌려 쓰기 10>', 'git 10>/dev/null add -A', BLOCK),
    ('MU-v7a HB-9 괄호 식 커밋 글 바로 뒤의 빼기 경로뿐(-- 없음)', "git commit -m (Get-Content extra.txt) ':!docs'", BLOCK),
    ('MU-v7b HB-9 괄호 식 안의 { } — 커밋 글 뒤 빼기 경로뿐', "git commit -m ([string]{ x }) ':!docs'", BLOCK),
    ('MU-v7c HB-9 괄호 식 안의 괄호 식 — 커밋 글 뒤 빼기 경로뿐', "git commit -m (Join-Path (Get-Location) x) ':!docs'", BLOCK),
    ('MU-v7e HB-9 괄호 식 안 따옴표 글의 ) — 커밋 글 뒤 빼기 경로뿐', 'git commit -m ("a)" + "b") \':!docs\'', BLOCK),
    ('MU-v8b X1 덩이 아홉째(add 여덟 뒤) else 의 commit (식) -a — 이어 보기 여덟 번', CHAIN8 + " else { git commit -m (Get-Content extra.txt) -a }", BLOCK),
    ('MU-v8e X1 첫 덩이 인자 안의 { } 뒤 else 덩이의 commit (식) -a', 'if ($t) { git add ([string]{a.js}) } else { git commit -m (Get-Content extra.txt) -a }', BLOCK),
    ('MU-v8g X1 bash case 의 짝 없는 ) 뒤 치환 — 닫는 ) 뒤의 점은 echo 의 인자', 'case a in a) echo $(git commit -m x -- a.js) . ;; esac', PASS),
    ('MU-v8k X1 괄호 안 — 백틱으로 넘긴 ) 뒤의 -a', '(git commit -m fix`) -a)', BLOCK),
    ('MU-v8l X1 do-until 조건 괄호 안의 commit (식) -a', 'do { git add a.js } until (git commit -m (Get-Content extra.txt) -a)', BLOCK),
    ('MU-v8m X1 } 뒤가 else 로 시작하는 다른 낱말이면 끊지 않는다 — 덩이에 넘긴 -A(진짜는 경로가 없어 오류 · -A 는 경로가 있어도 막는다: N9)', '& { git add $args } elsewhere -A', BLOCK),
    ('MU-v8n X1 끊은 인자 안의 git 낱말은 다시 읽지 않는다(진짜는 add 가 -a 를 몰라 오류)', 'if ($true) { git add git commit -a } else { git status }', PASS),
]

# ── 머리말에 적은 한계 그대로(바람이 아니라 지금 동작) — 판정이 바뀌면 훅 머리말도 함께 고친다 ───────────
UNSURE4 = "git --x y add x add y " * 4     # 확실하지 않은 git 넷(12-27 — git $a 꼴은 뒤의 $a 가 add 의 경로 자리라 막혀 한도를 못 잰다)
LIMITS = [
    # 글자여도 막힌다
    ("[한계] 따옴표 안의 ;", 'echo "a; git add -A"', BLOCK),
    ("[한계] 여러 줄 따옴표 글", 'echo "여러 줄\ngit add -A"', BLOCK),
    ("[한계] 폴더 이름이 commit", "git -C commit log -- .", BLOCK),
    ("[한계] 커밋 글이 아닌 heredoc(파일에 적기)",
     "cat > msg.txt <<'EOF'\n훅: git add -A 를 막는다\nEOF\ngit commit -F msg.txt -- a.js", BLOCK),
    ("[한계] 커밋 글이 아닌 heredoc(gh pr create --body)",
     "gh pr create --title \"훅\" --body \"$(cat <<'EOF'\n- git add -A 를 막는다\nEOF\n)\"", BLOCK),
    ("[한계] 경로 가운데 낱말이 sh", "cd docs/sh && " + RULE_MSG + "a.md", BLOCK),
    ("[한계] 경로 첫 낱말이 cmd", RULE_MSG + "cmd/a.md", BLOCK),
    ("[한계] 따옴표 없는 커밋 글 자리의 -Raw", "git commit -m (Get-Content msg.txt -Raw) -- a.js", BLOCK),
    ("[한계] 커밋 글의 <.>", 'git commit -m "fix<.>" -- a.js', BLOCK),
    ("[한계] 주석 글에 작은따옴표", "git add a.js  # don't use -A", BLOCK),
    ("[한계] 빈칸 없이 붙은 ;#", "git status ;# git add -A 금지", BLOCK),
    ("[한계] 셸에 넘긴 글 안의 주석", "bash -c 'echo hi # git add -A 금지'", BLOCK),
    ("[한계] 이어진 줄 맨 앞의 주석", "echo a \\\n# git add -A 금지", BLOCK),
    ("[한계] 따옴표로 싼 실행 파일이 있는 줄의 커밋 글", BASH_EXE + " tools/x.sh && " + RULE_MSG + "a.md", BLOCK),
    ("[한계] $SHELL 이 있는 줄의 커밋 글", "echo $SHELL && " + RULE_MSG + "a.md", BLOCK),
    ("[한계] 셸에 넘긴 글 안의 넘긴 따옴표로 싼 글자(푼 사본에서는 글이지만 그대로도 읽는다)", 'bash -c "echo \\"git add -A 금지\\""', BLOCK),
    ("[한계] 앞줄의 짝 없는 큰따옴표가 뒷줄 따옴표와 짝지어진다", 'echo 5" x\n' + RULE_MSG + "a.md", BLOCK),
    ("[한계] 커밋 글의 치환 속 따옴표 글에 든 글자(따옴표가 평평하게 짝지어져 글이 밖으로 나온다)",
     'git commit -m "$(echo "fix: -a . 처리")" -- a.js', BLOCK),
    ("[한계] 「전부」 경로 앞머리에 붙은 백틱 치환", "git add ./`basename $f`", BLOCK),
    ("[한계] 「전부」 경로 앞머리에 붙은 bash 확장 글롭(extglob 를 켜야 돈다)", "git add *(a|b).js", BLOCK),
    ("[한계] 파워셸 도구에 적은 bash 중괄호 펼침(파워셸에서는 돌지 않는다)", "git add ./{a,b}.js", (PASS, BLOCK)),
    # 글자여도 막힌다(끝 검증 뒤) — 진짜로는 짚은 것만 담긴다
    ("A5 [한계] 파워셸: add 폴더\\ 다음 줄의 git(역빗금을 줄 잇기로 읽은 쪽이 다음 줄을 add 의 인자로 센다 — 진짜는 폴더만)", "git add .\\docs\\\ngit status -u", BLOCK),
    ("B6 [한계] 한 줄 덩이 뒤의 -End 덩이(} 뒤가 else · catch … 가 아니면 인자를 끊지 않는다 — 진짜는 그 파일만)", "Get-ChildItem a.js | ForEach-Object { git add $_.Name } -End { Write-Host -Object done -ForegroundColor Green }", BLOCK),
    ("J52 [한계] 빼기 경로 + '#이름' 파일(주석 자리에서 끊은 인자로도 본다 — 진짜는 그 파일만)", "git add ':!docs' '#notes.md'", BLOCK),
    ("E6 [한계] 빼기 경로 + &> + 파일(& 에서 끊은 앞 조각이 빼기 경로뿐 — 진짜는 그 파일만)", "git add ':!docs' &>/dev/null a.js", BLOCK),
    ("C11 [한계] 파워셸: 빼기 경로와 파일 사이의 닫힌 덩이 주석(주석을 <# 에서 끊는다 — 진짜는 그 파일만)", "git add ':!docs' <# x #> a.js", BLOCK),
    ("C10 [한계] 파워셸: 같은 꼴 · 주석 안에 작은따옴표(진짜는 그 파일만)", "git add ':!docs' <# don't #> a.js", BLOCK),
    ("S9 [한계] 줄 끝이 역빗금인 여러 줄 커밋 글의 다음 줄 git 글자(파워셸 도구 — 잇지 않고 한 번 더 읽는다 · 진짜는 그 파일만)", 'git commit -m "docs: C:\\x\\\ngit add -A 는 쓰지 않는다" -- a.js', (PASS, BLOCK)),
    ("S9b [한계] 같은 꼴 · bash 의 역빗금 둘(줄 잇기가 아니다 · 진짜는 그 파일만)", 'git commit -m "docs: x\\\\\ngit add -A 금지" -- a.js', BLOCK),
    # 못 보는 것
    ("[한계] 별칭", "git ci -a", PASS),
    ("[한계] python -c 안의 git", "python -c \"import subprocess as s; s.run(['git','add','-A'])\"", PASS),
    ("[한계] 셸이 펼치는 */", "git add */", PASS),
    ("[한계] 셸이 펼치는 .*", "git add .*", PASS),
    # (예전 줄 「[한계] 변수 $PWD」 · 「명령 치환 $(pwd)」 는 12-27 막음 — [add 경로 변수] 의 AV-2 로 옮겼다)
    ("[한계] 저장소 뿌리의 절대 경로", "git add /c/Projects/bible-memorize-church-app-v2", PASS),
    # (예전 줄 「[한계] 명령 치환으로 만든 목록」 은 12-27 막음 — [add 경로 변수] 의 AV-2 로 옮겼다)
    ("[한계] xargs 로 넘긴 목록", "git ls-files -m | xargs git add", PASS),
    ("[한계] 낱 :", "git add :", PASS),
    ("[한계] 역빗금으로 넘긴 점", "git add \\.", PASS),
    ("[한계] 역빗금으로 넘긴 별표", "git add \\*", PASS),
    # (예전 줄 「[한계] 파워셸 백틱으로 넘긴 점」 은 12-27 부터 막힘 — 백틱이 든 경로다 · [add 경로 변수] 의 AV-8 로 옮겼다)
    ("[한계] :(glob)**", "git add ':(glob)**'", PASS),
    ("[한계] 옵션 자리의 -a 로 시작하는 빈칸 든 따옴표 낱말(git 도 옵션으로 읽어 오류를 낸다)", 'git commit -m x "-a file.txt"', BLOCK),
    ("[한계] 괄호 · 중괄호 · 백틱 없이 이어 적힌 둘째 git(셸에서도 명령이 아니다)", "git add a.js git commit -a", PASS),
    ("[한계] 모르는 옵션의 값이 git 명령 이름", "git --새옵션 log add -A", PASS),
    ("[한계] 배포 줄 사이의 옵션 13개", "supabase" + " --a" * 13 + " functions deploy api", PASS),
    # 넷째 줄도 $ 없는 꼴로(12-27 — git $a 꼴은 add 의 경로 $a 로 막혀, 한도를 낮춘 사본에서도 막는다 · 검증 D2)
    ("[한계] 「확실하지 않은」 git 넷째까지는 본다", "git --x y add x add y " * 3 + "git --x y commit -a", BLOCK),
    ("[한계] 「확실하지 않은」 git 다섯째", UNSURE4 + "git --x y commit -a", PASS),
    ("[한계] 풀지 못한 git 뒤의 하위 명령 낱말은 둘까지", "git $a add x add y commit -a", PASS),
    ("[한계] 앞에 짝 없는 큰따옴표가 있는 줄의 여러 줄 커밋 글 뒤의 -a", 'echo 5" ; git commit -m "제목\n본문" -a', PASS),
    ("[한계] 낱말에 붙여 쓴 여러 줄 작은따옴표 글 뒤", "python -c'\nprint(1)\n' && git commit -m 'msg' -a", PASS),
    ("[한계] 파워셸 배열 인자", "& git @('add','-A')", PASS),
    ("[한계] Start-Process 의 인자 목록", 'Start-Process git -ArgumentList "add","-A"', PASS),
    ("[한계] 드문 실행기 script -c", 'script -c "git add -A"', PASS),
    ("[한계] 드문 실행기 npx -c", 'npx -c "git add -A"', PASS),
    ("[한계] 드문 실행기 tmux send-keys", 'tmux send-keys "git add -A" Enter', PASS),
    ("[한계] source <(…)", 'source <(echo "git add -A")', PASS),
    ("[한계] 옵션의 값이 꼭 functions 라는 낱말인 배포 줄", "supabase --workdir functions functions deploy api", PASS),
    ("[한계] 큰따옴표 글 안의 백틱 치환 속 큰따옴표($( ) 꼴은 본다)", 'echo "`git add "a b" -A`"', PASS),
    ("[한계] 겹친 치환 서른둘 뒤의 서른셋째(한 번에 서른둘까지 살펴본다)", "".join(NESTED) + BAD_SUB, PASS),
    ("[한계] 4000자를 넘는 치환 넷 뒤(따로 읽는 글자는 모두 16000자까지)", "".join(LONGSUB) + BAD_SUB, PASS),
    ("[한계] 통째 표기가 치환의 4000자 뒤에", 'echo "$(git add "a b" ' + "y " * 2000 + '-A)"', PASS),
    # 못 보는 것(끝 검증 뒤) — } 뒤 else · catch 를 덩이 닫기로 읽는다(떼어 쓰면 진짜 git 은 그 이름의 파일이 없을 때 멈춘다 ·
    # 따옴표 없는 커밋 글에 붙여 쓴 K20 K21 K24 는 그런 파일 없이도 전부 담긴다)
    ("K1 [한계] } 뒤 else 가 git 의 인자인 꼴(bash) — 뒤의 -a", "git commit -m fix} else -a", PASS),
    ("K2 [한계] } · else 가 add 의 경로 인자인 꼴(bash) — 뒤의 -A", "git add a.js } else -A", PASS),
    # (예전 줄 「K3 [한계] 덩이에 넘긴 else -A(파워셸)」 는 12-27 막음 — $args 가 경로 자리다 · [add 경로 변수] 의 AV-4 로 옮겼다)
    ("K5 [한계] } 뒤 catch 가 git 의 인자인 꼴(bash) — 뒤의 -a", "git commit -m x } catch -a", PASS),
    ("K20 [한계] 따옴표 없는 커밋 글에 붙은 }else 뒤의 -a(bash — 진짜는 파일 없이도 전부 · 파워셸은 문법 오류)", 'git commit -m fix}else -a', PASS),
    ("K21 [한계] 커밋 글 }catch 뒤의 -a(bash — 진짜는 전부)", 'git commit -m }catch -a', PASS),
    ("K24 [한계] 커밋 글 x}while 뒤의 -a(bash — 진짜는 전부)", 'git commit -m x}while -a', PASS),
    # 못 보는 것(끝 검증 뒤 · HB-9 ③) — 드문 표기(진짜로는 전부 또는 하나 뺀 전부가 담긴다)
    ('H1 · H3 [한계] 돌려 쓰기 글자만으로 된 커밋 글 -m ">" 뒤의 -a(뒤의 -a 를 돌려 쓰는 곳으로 읽는다 — H3 은 같은 명령의 파워셸 도구 쪽)', 'git commit -m ">" -a', PASS),
    ('H2 [한계] 돌려 쓰기 글자만으로 된 커밋 글 -m "<" 뒤의 -a', 'git commit -m "<" -a', PASS),
    ("H5 [한계] 역빗금으로 넘긴 & 가 든 커밋 글 뒤의 -a", "git commit -m R\\&D -a", PASS),
    ("H7 [한계] 역빗금으로 빈칸을 넘긴 :^이름 뿐", "git add :^my\\ file.txt", PASS),
    ("H8 [한계] 따옴표를 이어 붙인 ':!'이름 뿐", "git add ':!'my\\ file.txt", PASS),
    ("H9 [한계] 역빗금으로 넘긴 :\\!이름 뿐", "git add :\\!docs", PASS),
    ("H10 [한계] ':/**'(전부)", "git add ':/**'", PASS),
    ("H11 [한계] Bash 도구에 적은 파워셸 here-string 커밋 글(그 안의 줄이 bash 에서는 명령이다)", "git commit -m @'\ndon't forget\ngit add -A\nthat's all\n'@ -- a.js", PASS),
    # 훅 2/3 변이 · 견주기(2026-12-25)에서 본 것 — 진짜 git 으로 확인한 값은 줄 이름에
    ('MU-v8o [한계] 덩이 열째(add 아홉 뒤) else 의 commit (식) -a — 이어 보기는 여덟 번까지(MAX_CHAIN · 진짜는 전부)', CHAIN8 + " elseif ($b9) { git add a.js }" + " else { git commit -m (Get-Content extra.txt) -a }", PASS),
    ('MU-v1g [한계] 낱말에 붙은 백틱 + 줄바꿈도 줄 잇기로 읽는다(진짜는 한 낱말 — bash 는 문법 오류 · 파워셸은 짚은 것만)', 'git add sub\\\\\ngit commit -m x`\n-a', BLOCK),
    ('F1 [한계] 파워셸: -- 폴더\\ + CRLF 다음 줄의 .. 을 이어 읽어 commit 의 경로로 본다(진짜는 그 폴더만 · git >> 파일 뒤라 이제 보인다)', 'git >> log.txt commit -m x -- .\\docs\\\r\nSet-Location ..', BLOCK),
    ('Q8 [한계] 괄호 식 안의 | — 조각이 거기서 끊겨 커밋 글 뒤 빼기 경로뿐을 못 본다(진짜는 하나 뺀 전부)', "git commit -m (Get-Content extra.txt | ForEach-Object { $_ }) ':!docs'", PASS),
    ('MU-v1h [한계] 줄 잇기 앞 역빗금 짝이 붙은 -- 뒤의 -a 를 옵션으로 읽는다(진짜는 모르는 옵션이라 멈춘다 — 짚은 것만)', 'git add sub\\\\\ngit commit -m x --\\\\\\\n -a', (BLOCK, PASS)),
    # autostash(2026-12-26) — 못 보는 것 · 확실하지 않아 막는 것
    ("AS [한계] 환경 변수로 넣는 설정 GIT_CONFIG_PARAMETERS", "GIT_CONFIG_PARAMETERS=\"'rebase.autostash'='true'\" git pull --rebase", PASS),
    ("AS [한계] 환경 변수로 넣는 설정 GIT_CONFIG_COUNT · KEY · VALUE",
     "GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=rebase.autostash GIT_CONFIG_VALUE_0=true git pull --rebase", PASS),
    ("AS [한계] 파워셸 $env: 로 넣는 설정",
     "$env:GIT_CONFIG_COUNT='1'; $env:GIT_CONFIG_KEY_0='rebase.autostash'; $env:GIT_CONFIG_VALUE_0='true'; git pull --rebase", PASS),
    ("AS [한계] .git/config 를 손으로 고치기", "printf '[rebase]\\n\\tautoStash = true\\n' >> .git/config", PASS),
    ("AS [한계] git config --edit(편집기로 고치기)", "git config --edit", PASS),
    ("AS [한계] 별칭에 넣은 --autostash(별칭은 못 본다)", 'git config alias.up "pull --rebase --autostash"; git up', PASS),
    ("AS [한계] include.path 로 들인 설정 파일", "git config include.path ../shared.gitconfig", PASS),
    ("AS [한계] 빈 따옴표 값(진짜는 끔 — 따옴표 글은 접혀 값을 모르니 막는다)", 'git config rebase.autostash ""', BLOCK),
    ("AS [한계] git $변수 뒤의 grep -c 키(하위 명령을 모르면 뒤쪽 -c 를 설정으로 읽는다 · 진짜는 셈)",
     "git $G grep -c rebase.autostash", BLOCK),
    # autostash 검토 뒤(2026-12-26) — git 2.52 로 잰 것
    ("AS [한계] 절 이름 바꾸기(foo.autostash 가 rebase.autostash 가 된다 — 2.52 로 잼: 그 뒤 rebase 가 치운다)",
     "git config --rename-section foo rebase", PASS),
    ("AS [한계] 새 꼴 rename-section(같다)", "git config rename-section foo rebase", PASS),
    ("AS [한계] git clone -c(새 클론에만 적힌다 — 공유 체크아웃이 아니다)",
     "git clone -c rebase.autostash=true https://example.com/r.git", PASS),
    ("AS [한계] git clone --config", "git clone --config rebase.autostash=true https://example.com/r.git", PASS),
    ("AS [한계] 따옴표를 키 뒤에 붙여 쓴 한 줄 별칭(접힌 값에 autostash 낱말이 안 남는다 — 진짜는 치운다)",
     "git -c alias.up='!git pull --rebase --autostash' up", PASS),
    ("AS [한계] 변수로 만든 --autostash", "A=--autostash; git pull --rebase $A", PASS),
    ("AS [한계] 따옴표 안 빈칸 뒤의 0(진짜는 끔 — 빈칸이 든 따옴표 값은 켜는 것으로 읽는다)",
     'git -c "rebase.autostash= 0" pull --rebase', BLOCK),
    ("AS [한계] 한 줄 별칭의 --no-autostash(진짜는 안 치운다 — 값에 autostash 낱말이 있으면 막는다)",
     'git -c "alias.up=pull --rebase --no-autostash" up', BLOCK),
    # autostash 둘째 검토 뒤(2026-12-26) — 확실하지 않아 막는 것(git 2.52 로 잼: 둘 다 종료 0 · rebase.autostash 는 그대로)
    ("AS [한계] <다른 키> <autostash 키 이름> <켜는 값>(값틀이 켜는 값처럼 보인다 — 진짜는 core.x 에 키 이름이 적힌다)",
     "git config core.x rebase.autostash yes", BLOCK),
    ("AS [한계] 같은 꼴 · --replace-all(진짜는 alias.ra 에 적힌다)", "git config --replace-all alias.ra rebase.autostash true", BLOCK),
    ("AS [한계] 파워셸 5.1 은 홀로 선 빈 따옴표 인자를 버린다(진짜는 키만 남아 읽기 — 빈 글 자리는 켜는 값으로 읽는다)",
     "git config rebase.autostash ''", BLOCK),
    ("AS [한계] pull · rebase · merge · config 뒤로는 같은 조각의 git 을 찾는다 · add · commit 뒤로는 아니다(둘 다 셸에서 명령이 아니다)",
     "git add a.js git pull --autostash", PASS),
    # (예전 줄 「경로 없는 git stash — 친구가 정할 일이라 막지 않는다」는 12-26 막음 — [stash] 의 ST-1 로 옮겼다)
    # autostash 셋째 검토 뒤(2026-12-26) — 확실하지 않아 막는 것
    ("AS [한계] 맞붙은 빈 따옴표 값 ''\"\"(진짜는 빈 값 — 파워셸 5.1 은 인자를 버려 읽기 · 빈 글 자리 하나로 두어 켜는 값으로 읽는다)",
     "git config rebase.autostash ''\"\"", BLOCK),
    ("AS [한계] set -x 가 있는 줄의 rebase(짧은 옵션 -x 와 낱말 rebase 가 함께 있으면 따옴표 글도 명령으로 읽는다 — 진짜는 글자)",
     "set -x; git rebase main; echo 'git add -A'", BLOCK),
    # autostash 넷째 검토 뒤(2026-12-26) — 확실하지 않아 막는 것 · 전부터 있던 틈 여섯(옛 훅 0ef71ca0 · 지난 훅 4a1aaebd 도 지나보낸다 ·
    # 넷째 검토가 진짜 Git Bash · 파워셸 5.1 로 돈 것을 확인했다) · 해 없이 덜 막는 것(머리말 「글자여도 막힌다」 · 「못 보는 것」)
    ("AS [한계] rebase 가 있는 줄의 --ex(낱말 rebase 와 --ex · --exe 가 함께 있으면 따옴표 글도 명령으로 읽는다 — 진짜는 글자)",
     'git rebase main; mytool --ex a.txt; echo "git add -A"', BLOCK),
    ("AS [한계] 틈1 파워셸: = 뒤의 # 주석(5.1 은 연산자 뒤의 # 도 주석으로 읽는다 — 주석 안 ' 가 CR 너머 따옴표와 짝지어진다)",
     "$a =# don't\rgit add -A\recho 'x'", PASS),
    # (예전 줄 「AS [한계] 틈1 파워셸: #> 바로 뒤의 # 주석」은 12-27 부터 막는다 — 덩이 주석을 걷은 사본 · AV-16 으로 옮겼다)
    ('AS [한계] 틈2 따옴표로 싼 rebase 옵션 "-x"', 'git rebase "-x" "git add -A" HEAD~2', PASS),
    ('AS [한계] 틈2 따옴표로 싼 하위 명령 "rebase"', 'git "rebase" -x "git add -A" HEAD~2', PASS),
    ('AS [한계] 틈2 옵션째 싼 "--exec=…"', 'git rebase "--exec=git add -A" HEAD~2', PASS),
    ('AS [한계] 틈2 값을 붙여 싼 "-x…"', 'git rebase "-xgit add -A" HEAD~2', PASS),
    ('AS [한계] 틈2 낱말 가운데를 싼 옵션 --e"x"', 'git rebase --e"x" "git add -A" HEAD~2', PASS),
    ('AS [한계] 틈2 rebase 를 감춘 줄의 --ex(4a1aaebd 는 --ex 만 보고 막았다)', 'git "rebase" --ex "git add -A" HEAD~2', PASS),
    ("AS [한계] rebase 줄이 아닌 --ex — git push(--exec 로 받아 지역 경로 원격이면 그 글을 돌린다)",
     'git push --ex "git add -A" . HEAD:refs/heads/tmp', PASS),
    ("AS [한계] rebase 줄이 아닌 --exe — git ls-remote", "git ls-remote --exe 'git add -A' .", PASS),
    ("AS [한계] 온전한 --exec 는 rebase 가 없어도 본다 — git push", 'git push --exec "git add -A" . HEAD:refs/heads/tmp', BLOCK),
    ("AS [한계] rebase 줄의 묶은 -ex(set -ex 의 -ex 를 -x 로 읽는다 — 진짜는 글자)", "set -ex; git rebase main; echo 'git add -A'", BLOCK),
    # (예전 줄 「AS [한계] 틈3 bash 의 $'-A'」 · 「$'\\055A'」 는 12-27 막음 — $ 가 든 경로다 · [add 경로 변수] 의 AV-3 으로 옮겼다)
    ("AS 틈3 bash 의 commit $'-a'(예전 [한계] — 12-27 막음: $ 가 든 경로다 · AV-18)", "git commit -m x $'-a'", BLOCK),
    ("AS [한계] 틈3 bash 의 하위 명령 $'add'", "git $'add' -A", PASS),
    ("AS [한계] 틈3 bash 의 -c $'rebase.autostash=1'", "git -c $'rebase.autostash=1' rebase main", PASS),
    # (예전 줄 「AS [한계] 틈3 bash 의 $"-A"」 는 12-27 막음 — [add 경로 변수] 의 AV-3 으로 옮겼다)
    ("AS [한계] 틈4 넘긴 / — :\\/", "git add :\\/", PASS),
    ("AS [한계] 틈4 넘긴 : — \\:/", "git add \\:/", PASS),
    # (예전 줄 「AS [한계] 틈4 파워셸: 넘긴 : — `:/」 는 12-27 부터 막힘 — 백틱이 든 경로다 · [add 경로 변수] 의 AV-8 로 옮겼다)
    ("AS [한계] 틈4 넘긴 점 — rebase\\.autostash", "git -c rebase\\.autostash=1 rebase main", PASS),
    ("AS [한계] 틈4 넘긴 = — autostash\\=1", "git -c rebase.autostash\\=1 rebase main", PASS),
    ("AS [한계] 틈5 넘긴 빈칸 — eval", "eval git\\ add\\ -A", PASS),
    ("AS [한계] 틈5 넘긴 빈칸 — bash -c", "bash -c git\\ add\\ -A", PASS),
    ("AS [한계] 틈5 넘긴 빈칸 — rebase --exec=", "git rebase --exec=git\\ add\\ -A HEAD~2", PASS),
    ("AS [한계] 틈5 파워셸: 넘긴 빈칸 — Invoke-Expression", "Invoke-Expression git` add` -A", PASS),
    # (예전 줄 「AS [한계] 틈6 파워셸: 넘긴 큰따옴표」 둘은 12-27 부터 막힘 — 백틱이 든 경로다 · [add 경로 변수] 의 AV-8 로 옮겼다)
    ("AS [한계] 따옴표 없는 역빗금 윈도 경로의 cmd.exe(bash 방식은 넘긴 글자를 벗겨 실행기로 보지 않는다 — bash 도 경로를 망가뜨려 rc 127)",
     'C:\\Windows\\System32\\cmd.exe /c "git add -A"', (PASS, BLOCK)),
    ("AS [한계] 따옴표 없는 역빗금 경로 가운데 sh(cd: No such file)", 'cd C:\\tools\\sh && echo "git add -A"', (PASS, BLOCK)),
    # 경로 없는 git stash(2026-12-26) — 못 보는 것 · 확실하지 않아 막는 것 · 막지 않는 것(머리말 「못 보는 것」의 git stash 줄)
    ("ST [한계] 별칭 -c alias.st=stash(별칭은 못 본다 — 진짜는 맨 stash)", "git -c alias.st=stash st", PASS),
    ("ST [한계] git config alias.st stash 뒤의 git st", "git config alias.st stash; git st -u", PASS),
    ("ST [한계] 글로브 '*.md'(2.52 로 잼: 맞는 것을 남의 것까지 치운다)", "git stash push -- '*.md'", PASS),
    ("ST [한계] ':(glob)**'(2.52 로 잼: 전부를 치운다)", "git stash push -- ':(glob)**'", PASS),
    ("ST [한계] 변수로 만든 하위 명령", "S=stash; git $S", PASS),
    ("ST [한계] xargs 로 넘긴 하위 명령", "echo stash | xargs git", PASS),
    ("ST [한계] git $변수 뒤의 낱말 stash(하위 명령을 모르면 뒤쪽 stash 를 그 명령으로 읽는다 — 진짜는 경로)",
     "git $G log -- stash", BLOCK),
    ('ST [한계] 변수로 시작하는 경로 "$DIR/a.md"(비지 않는데 변수로 읽는다)', 'git stash push -- "$DIR/a.md"', BLOCK),
    ("ST [한계] 낱말 하나를 싼 꺾쇠 <경로>(돌려 쓰기로 읽어 경로가 없다 — 셸에서는 문법 오류라 해가 없다)",
     "git stash push -- <경로>", BLOCK),
    ("ST [한계] 번호 없는 pop · drop(목록은 worktree 끼리 함께 쓴다 — 2.52 로 잼 · 남이 넣은 맨 위 것을 집을 수 있다 · 막지는 않는다)",
     "git stash pop; git stash drop", PASS),
    ("ST [한계] clear(남이 넣은 것까지 지운다 · 막지는 않는다)", "git stash clear", PASS),
    # stash 리뷰 뒤(2026-12-26) — 드문 경로 꼴(전부를 치우는데 못 본다 — revA 가 진짜 셸로 잼) · 「add 도 같다」는 git add 꼴도 지나감을 본 것
    ("ST [한계] x/..(적어만 둠 · 12-26 — add 도 같다)", "git stash push -- x/..", PASS),
    ("ST [한계] ':.'(적어만 둠 · 12-26 — add 도 같다)", "git stash push -- ':.'", PASS),
    ("ST [한계] ':(icase).'(적어만 둠 · 12-26 — add 도 같다)", "git stash push -- ':(icase).'", PASS),
    ("ST [한계] ':(top,icase)'(적어만 둠 · 12-26 — add 도 같다)", "git stash push -- ':(top,icase)'", PASS),
    ("ST [한계] 빼기만인 ':(attr:x,exclude)a.md'(적어만 둠 · 12-26 — add 도 같다)", "git stash push -- ':(attr:x,exclude)a.md'", PASS),
    ("ST [한계] 파워셸의 이어 붙인 낱말 '.'a.md(5.1 은 . 과 a.md 로 넘긴다 · 적어만 둠 · 12-26 — add 도 같다)", "git stash push -- '.'a.md", PASS),
    ("ST [한계] bash {,}(빈 글 둘이 사라져 push -- · 적어만 둠 · 12-26 · 파워셸 방식은 { 에서 끊어 막는다)", "git stash push -- {,}", (PASS, BLOCK)),
    ("ST [한계] bash ~+(현재 폴더 · 적어만 둠 · 12-26 — add 도 같다)", "git stash push -- ~+", PASS),
    ("ST [한계] 파워셸 & (Get-Command git) stash(적어만 둠 · 12-26 — add 도 같다)", "& (Get-Command git) stash", PASS),
    ("ST [한계] 파워셸 git (echo stash)(적어만 둠 · 12-26 — add 도 같다)", "git (echo stash)", PASS),
    # (예전 줄 「ST [한계] git add ./$F」 는 12-27 친구 결정으로 막음 — [add 경로 변수] 의 AV-1 로 옮겼다)
    # 둘째 리뷰 뒤(2026-12-26) — 고치지 않고 적어만 둔다(V3 · V4 못 보는 것 · V5 · V6 해 없이 막히는 것 — 둘째 리뷰가 진짜 셸로 잼)
    ("ST [한계] 파워셸 쉼표 배열 .,''(5.1 은 배열로 넘기고 빈 글은 버려 . 만 남는다 — 전부를 치움 · 적어만 둠 · 12-26)", "git stash push -- .,''", PASS),
    ("ST [한계] 파워셸 쉼표 배열 '.',''(같다 · 적어만 둠 · 12-26)", "git stash push -- '.',''", PASS),
    ("ST [한계] 파워셸 쉼표 배열 '',.(같다 · 적어만 둠 · 12-26)", "git stash push -- '',.", PASS),
    # 셋째 리뷰 뒤(2026-12-26) — powershell -EncodedCommand 로 넘긴 글(base64 · UTF-16LE)은 못 본다(셋째 리뷰가 진짜 셸로 잼: stash 꼴은
    # rc 0 · 전부를 치운다 · add 꼴은 훅 판정만 봤다 · 적어만 둠 · 12-26)
    ("ST [한계] powershell -EncodedCommand <git stash push -- ''>(적어만 둠 · 12-26)",
     "powershell -NoProfile -EncodedCommand ZwBpAHQAIABzAHQAYQBzAGgAIABwAHUAcwBoACAALQAtACAAJwAnAA==", PASS),
    ("ST [한계] powershell -enc <git stash>(적어만 둠 · 12-26)", "powershell -NoProfile -enc ZwBpAHQAIABzAHQAYQBzAGgA", PASS),
    ("ST [한계] powershell -ec <git add -A>(적어만 둠 · 12-26 — add 도 같다)", "powershell -NoProfile -ec ZwBpAHQAIABhAGQAZAAgAC0AQQA=", PASS),
    ('ST [한계] bash 낱말 가운데 줄 잇기 git st\\↵ash(bash 가 낱말을 이어 맨 git stash — 전부를 치움 · 적어만 둠 · 12-26)', 'git st\\\nash', PASS),
    ('ST [한계] 같은 꼴의 add git ad\\↵d -A(적어만 둠 · 12-26)', 'git ad\\\nd -A', PASS),
    ('ST [한계] 파워셸 커밋 글의 `$(해 없이 막힘 — 진짜로는 커밋만 · 홑따옴표 · here-string 으로 · 적어만 둠 · 12-26)', 'git commit -q -m "x: git stash push -- ./`$F 막기" -- a.md', BLOCK),
    ('ST [한계] 저장소 뿌리를 치환으로 만든 경로(해 없이 막힘 — 진짜로는 a.md 만 · cd 뒤 상대 경로로 · 적어만 둠 · 12-26)', 'git stash push -- "$(git rev-parse --show-toplevel)/a.md"', BLOCK),
    # 넷째 리뷰 뒤(2026-12-26) — 고치지 않고 적어만 둔다(S4-1 · S4-2 이름이 글자로 안 보이는 실행기 · S4-3 겹친 큰따옴표 — 넷째 리뷰가
    # 진짜 셸로 잼: 전부를 치운다 · S4-4 실행기가 든 줄은 bash 글도 파워셸 방식으로 읽혀 해 없이 막힌다 · restore · drop 이 지나가는지 — restore 는 되돌리기로 권하지 않는다 · 12-27)
    ("ST [한계] 낱말 앞이 - 인 실행기 ${P:-powershell}(적어만 둠 · 12-26 넷째 리뷰)", "${P:-powershell} -c 'git stash push -- @x'", PASS),
    ('ST [한계] 따옴표로 쪼갠 실행기 이름 p"owershell"(적어만 둠 · 12-26 넷째 리뷰)', "p\"owershell\" -c 'git stash push -- @x'", PASS),
    ('ST [한계] 치환으로 만든 실행기 "$(command -v powershell)"(적어만 둠 · 12-26 넷째 리뷰)',
     "\"$(command -v powershell)\" -c 'git stash push -- @x'", PASS),
    ("ST [한계] 큰따옴표 안 $( ) 안의 큰따옴표 파워셸 글(적어만 둠 · 12-26 넷째 리뷰 · 파워셸 방식은 막는다)",
     'echo "$(powershell -c "git stash push -- @x")"', (PASS, BLOCK)),
    ("ST [한계] 실행기가 든 줄의 push -- @types/a.md(해 없이 막힘 — 실행기 줄은 bash 글도 파워셸로 · 12-26)",
     'git stash push -- @types/a.md; powershell -c "Get-Date"', BLOCK),
    ("ST [한계] 실행기가 든 줄의 push -m '' -- a.md(해 없이 막힘 — 실행기 줄은 bash 글도 파워셸로 · 12-26)",
     "git stash push -m '' -- a.md; powershell -c \"Get-Date\"", BLOCK),
    ("ST [한계] 실행기가 든 줄의 push -- {a,b}.md(해 없이 막힘 — 실행기 줄은 bash 글도 파워셸로 · 12-26)",
     'git stash push -- {a,b}.md; powershell -c "Get-Date"', BLOCK),
    ("ST [한계] git restore --source='stash@{0}' --worktree 는 지나간다(되돌리기로 권하지는 않는다 — 받은 고침을 덮는다 · 12-27)",
     "git restore --source='stash@{0}' --worktree -- a.md", PASS),
    ("ST [한계] 번호를 짚은 git stash drop 'stash@{0}'(지나간다 · 부딪친 pop 을 푼 뒤의 꼴 · 12-26)", "git stash drop 'stash@{0}'", PASS),
    # 둘째 검증 뒤(2026-12-27) — 옛 판부터 있던 틈 · 고치지 않고 적어만 둔다(친구 결정 전 · 5.1 · git 2.52 로 잼 — 진짜는 전부를 담는다)
    ("[한계] 파워셸 앞머리 쉼표 ,-A(5.1 은 -A 로 넘긴다 · 적어만 둠 · 12-27 — 쉼표 뒤의 @(…) · 괄호 식은 막는다 AV-16)", "git add ,-A", PASS),
    ("[한계] 파워셸 앞머리 쉼표 ,.(같다 · 12-27)", "git add ,.", PASS),
    ("[한계] 파워셸 따옴표 낱말에 붙은 괄호 식 'a.md'(pwd)(5.1 은 a.md 와 (pwd) 로 넘긴다 · '.'a.md 와 같은 갈래 · 12-27)",
     "git add 'a.md'(pwd)", PASS),
    ("[한계] 파워셸 낱말 가운데의 괄호 식 docs/(pwd)(5.1 은 docs/ 와 (pwd) 로 넘긴다 — 글의 괄호와 못 가린다 · 12-27)", "git add docs/(pwd)", PASS),
    ("[한계] bash 치환으로 만든 git 낱말 $(which git)(둘째 검증 I1 · 파워셸 & (Get-Command git) 와 같은 갈래 · 12-27)", "$(which git) add -A", PASS),
    ("[한계] bash 펼침으로 만든 git 낱말 ${GIT:-git}(같다 · 12-27)", "${GIT:-git} add -A", PASS),
    ("[한계] 옵션 값 치환 안의 | 에서 조각이 끊긴 add(둘째 검증 M1 · 따옴표로 싼 \"$(…)\" 는 막는다 · 12-27)",
     "git -C $(git rev-parse --show-toplevel | tr -d '\\r') add -A", PASS),
    ("[한계] 같은 꼴 — 따옴표로 싼 값은 막는다(대조)", "git -C \"$(git rev-parse --show-toplevel | tr -d '\\r')\" add -A", BLOCK),
    # 끝 대조 뒤(같은 날 · 무작위 명령 14만 5천 개로 돌연변이 M21 과 견주다 찾음) — 하위 명령 자리의 변수 · 치환(옛 판부터 · 진짜는 git add -A)
    ("[한계] 하위 명령 자리의 변수 git $X -A(stash 의 S=stash; git $S 와 같은 갈래 · 12-27)", "git $X -A", PASS),
    ("[한계] 하위 명령 자리의 $( ) 치환(같다 · 백틱 꼴 git `echo add` -A 는 막는다 · 12-27)", "git $(echo add) -A", PASS),
    ("[한계] 하위 명령 자리 백틱 치환 안의 ;(조각이 그 안에서 끊긴다 — 옵션 값 치환 안의 | 와 같은 갈래 · 12-27)",
     "git `true; echo add` -A", PASS),
    # 셋째 검증 뒤(같은 날) — 앞 글의 따옴표 안 '<#' 가 명령 전체 사본에서 줄을 넘는 진짜 덩이 주석의 #> 와 짝을 지으면 git 낱말째
    # 걷힌다(같은 줄의 것은 인자 사본이 본다 — AV-16 · 옛 판부터 · 5.1 로 잼: 남의 고침까지 담는다)
    ("[한계] 앞 글의 '<#' 뒤 줄을 넘는 덩이 주석의 ./$F(셋째 검증 PS-GAP1 · 12-27)", "echo '<#'; git add a.md <# x\n#> ./$F", PASS),
    # cmd 에 넘긴 글의 %F% — cmd 가 펼치는데 실행기 글을 cmd 방식으로 읽지 않는다(옛 판부터 · 2.52 로 잼: F=. 이면 전부를 담는다)
    ("[한계] cmd /c 에 넘긴 글의 %F%(셋째 검증 · 12-27)", 'F=. cmd /c "git add %F%"', PASS),
]

# autostash(2026-12-26) — 공유 체크아웃에서 남이 담아 둔 고침을 치웠다 되돌린다(색인을 살리지 않는다).
# 줄 이름의 「git 이 받는다 · 거절」은 git 2.52 를 스크래치 저장소에서 돌려 잰 것이다(dirty 한 작업 트리 · 「Created autostash」 로 확인).
AUTOSTASH = [
    # 1. pull · rebase · merge 의 --autostash — 긴 옵션은 겹치지 않는 앞부분만 적어도 받는다
    ("AS-1 git pull --autostash", "git pull --autostash", BLOCK),
    ("AS-1 pull --rebase --autostash", "git pull --rebase --autostash", BLOCK),
    ("AS-1 뒤에 적은 --autostash(git 이 받는다)", "git pull origin main --autostash", BLOCK),
    ("AS-1 rebase --autostash", "git rebase --autostash origin/main", BLOCK),
    ("AS-1 merge --autostash", "git merge --autostash origin/main", BLOCK),
    ("AS-1 pull --au(pull 이 받는 가장 짧은 꼴)", "git pull --au", BLOCK),
    ("AS-1 pull --rebase --autos", "git pull --rebase --autos", BLOCK),
    ("AS-1 merge --au(merge 가 받는 가장 짧은 꼴)", "git merge --au origin/main", BLOCK),
    ("AS-1 rebase --autost(rebase 가 받는 가장 짧은 꼴)", "git rebase --autost origin/main", BLOCK),
    ("AS-1 rebase --autos(--autosquash 와 겹쳐 git 이 거절 — 막아도 해가 없다)", "git rebase --autos origin/main", BLOCK),
    ("AS-1 rebase --au(겹쳐 git 이 거절 — 막아도 해가 없다)", "git rebase --au origin/main", BLOCK),
    ("AS-1 --no-autostash 뒤의 --autostash(뒤 것이 이긴다 — git 이 치운다)", "git pull --rebase --no-autostash --autostash", BLOCK),
    ("AS-1 --autostash 뒤의 --no-autostash(git 은 안 치운다 — 단순하게 막는다)", "git pull --rebase --autostash --no-autostash", BLOCK),
    ("AS-1 따옴표로 싼 --autostash", 'git pull "--autostash"', BLOCK),
    ("AS-1 git 과 pull 사이의 -C", 'git -C "C:/Projects/bible-memorize-church-app-v2" pull --rebase --autostash', BLOCK),
    ("AS-1 git $변수 pull — 하위 명령을 모르면 뒤쪽 pull 을 본다", "git $G pull --autostash", BLOCK),
    ("AS-1 && 뒤", "git fetch origin && git rebase --autostash origin/main", BLOCK),
    ("AS-1 bash -c 안", "bash -c 'git pull --rebase --autostash'", BLOCK),
    ("AS-1 rebase --exec 에 넘긴 글", "git rebase --exec 'git pull --autostash' HEAD~1", BLOCK),
    ("AS-1 한 줄 덩이의 else 쪽", "if (git diff --quiet) { git pull --rebase } else { git pull --rebase --autostash }", BLOCK),
    ("AS-1 줄 잇기(역빗금) 뒤", "git pull --rebase \\\n  --autostash", BLOCK),
    ("AS-1 줄 잇기(백틱) 뒤", "git pull --rebase `\n  --autostash", BLOCK),
    ("AS-1 돌려 쓰기 · | 앞", "git pull --autostash 2>&1 | tail -3", BLOCK),
    ("AS-1 파워셸 & 로 부른 git.exe", '& "C:\\Program Files\\Git\\cmd\\git.exe" pull --autostash', BLOCK),
    ("AS-1 대문자 PULL(git 이 모르는 명령 — 막아도 해가 없다)", "git PULL --autostash", BLOCK),
    ("AS-1 pull --rebase", "git pull --rebase", PASS),
    ("AS-1 pull", "git pull", PASS),
    ("AS-1 pull --rebase --no-autostash", "git pull --rebase --no-autostash", PASS),
    ("AS-1 줄인 --no-autos(pull · merge 가 받는다)", "git pull --no-autos", PASS),
    ("AS-1 rebase --no-autostash", "git rebase --no-autostash origin/main", PASS),
    ("AS-1 merge --no-autostash", "git merge --no-autostash origin/main", PASS),
    ("AS-1 rebase --autosquash", "git rebase --autosquash origin/main", PASS),
    ("AS-1 pull --a(겹쳐 git 이 거절)", "git pull --a", PASS),
    ("AS-1 pull --autostash=true(값을 받지 않아 git 이 거절)", "git pull --autostash=true", PASS),
    ("AS-1 pull --all · merge --abort · rebase --continue", "git pull --all; git merge --abort; git rebase --continue", PASS),
    ("AS-1 merge-base(merge 가 아니다)", "git merge-base --is-ancestor HEAD origin/main", PASS),
    # 2. 명령 줄 설정 — -c 이름[=값] · --config-env[=]이름=변수. 키는 대소문자를 가리지 않고, 값이 없으면 켬 · 빈 값이면 끔
    ("AS-2 -c rebase.autoStash=true", "git -c rebase.autoStash=true pull --rebase", BLOCK),
    ("AS-2 값 없는 -c rebase.autostash(= 켬)", "git -c rebase.autostash pull --rebase", BLOCK),
    ("AS-2 대문자 키 · yes", "git -c REBASE.AUTOSTASH=yes rebase origin/main", BLOCK),
    ("AS-2 merge.autoStash=on", "git -c merge.autoStash=on merge origin/main", BLOCK),
    ("AS-2 pull.autoStash=1(git 2.52 에 있는 키 · pull 이 따른다)", "git -c pull.autoStash=1 pull", BLOCK),
    ("AS-2 따옴표로 싼 -c 값", 'git -c "rebase.autoStash=true" pull --rebase', BLOCK),
    ("AS-2 둘째 -c", "git -c core.quotepath=false -c rebase.autostash=true pull --rebase", BLOCK),
    ("AS-2 하위 명령과 상관없이", "git -c rebase.autostash=true status", BLOCK),
    ("AS-2 값을 모르면 막는다(치환)", "git -c rebase.autostash=$(cat flag.txt) pull --rebase", BLOCK),
    ("AS-2 파워셸 $true(bash 는 빈 값 — 막는 쪽으로)", "git -c rebase.autostash=$true pull --rebase", BLOCK),
    ("AS-2 --config-env=이름=변수(변수 값은 모른다)", "git --config-env=rebase.autoStash=AS pull --rebase", BLOCK),
    ("AS-2 --config-env 이름=변수(띄어 씀 · git 이 받는다)", "git --config-env rebase.autostash=AS pull --rebase", BLOCK),
    ("AS-2 git $변수 뒤의 -c — 하위 명령을 모르면 뒤쪽을 본다", "git $G -c rebase.autostash=true pull --rebase", BLOCK),
    ("AS-2 -c false", "git -c rebase.autostash=false pull --rebase", PASS),
    ("AS-2 -c no · off · 0", "git -c rebase.autoStash=no -c merge.autostash=off -c pull.autostash=0 pull", PASS),
    ("AS-2 -c 빈 값(= 끔)", "git -c rebase.autostash= pull --rebase", PASS),
    ("AS-2 파워셸 $false(bash 는 빈 값 — 둘 다 끔)", "git -c rebase.autostash=$false pull --rebase", PASS),
    ("AS-2 다른 키", "git -c core.quotepath=false -c rebase.autosquash=true pull --rebase", PASS),
    ("AS-2 --config-env 다른 키", "git --config-env=core.editor=ED pull --rebase", PASS),
    ("AS-2 붙여 쓴 -crebase.autostash=true(git 이 모르는 옵션이라 멈춘다)", "git -crebase.autostash=true pull --rebase", PASS),
    ("AS-2 하위 명령의 -c(git grep -c 는 셈)", "git grep -c rebase.autostash -- docs", PASS),
    # 키=값 전체를 따옴표로 싸고 그 안에 빈칸 — 접어도 키는 남긴다(git 은 정수 앞 빈칸을 건너뛴다 — 2.52 로 잼: " 1" 은 켬 ·
    # " true" 는 bad boolean 으로 멈춘다)
    ("AS-2 따옴표로 싼 키=값 · 값 앞의 빈칸(\" 1\" = 켬)", 'git -c "rebase.autostash= 1" pull --rebase', BLOCK),
    ("AS-2 같은 꼴 · 작은따옴표 · rebase", "git -c 'rebase.autostash= 1' rebase origin/main", BLOCK),
    ("AS-2 같은 꼴 · -C 뒤의 merge.autostash", 'git -C . -c "merge.autostash= 1" merge origin/main', BLOCK),
    ("AS-2 같은 꼴 · 값 앞의 탭", 'git -c "rebase.autostash=\t1" pull --rebase', BLOCK),
    ("AS-2 같은 꼴 · 값에 빈칸 · 다른 키(core.editor)", 'git -c "core.editor=code --wait" pull --rebase', PASS),
    ("AS-2 같은 꼴 · 다른 키(user.name) · 경로를 적은 커밋", 'git -c "user.name=A B" commit -m x -- a.md', PASS),
    # 한 줄 안의 별칭 — -c alias.<이름>=… 의 값에 autostash 낱말이 있으면 막는다(2.52 로 잼: 둘 다 치운다)
    ("AS-2 한 줄 안의 별칭(따옴표로 싼 alias.up=pull … --autostash)", 'git -c "alias.up=pull --rebase --autostash" up', BLOCK),
    ("AS-2 한 줄 안의 ! 별칭", "git -c 'alias.up=!git pull --rebase --autostash' up", BLOCK),
    ("AS-2 별칭 값에 autostash 가 없다", 'git -c "alias.st=status -sb" st', PASS),
    ("AS-2 따옴표 없는 별칭 값", "git -c alias.up=pull up", PASS),
    # 3. 오래 남는 설정 — git config [범위] <키> <켜는 값> · git config set … · --add · --replace-all · --bool · --type
    ("AS-3 git config rebase.autostash true", "git config rebase.autostash true", BLOCK),
    ("AS-3 --global rebase.autoStash true", "git config --global rebase.autoStash true", BLOCK),
    ("AS-3 --local pull.autostash yes", "git config --local pull.autostash yes", BLOCK),
    ("AS-3 --system merge.autostash on", "git config --system merge.autostash on", BLOCK),
    ("AS-3 --worktree", "git config --worktree rebase.autostash 1", BLOCK),
    ("AS-3 -f 파일", "git config -f .git/config rebase.autostash true", BLOCK),
    ("AS-3 --file=파일", "git config --file=.git/config rebase.autostash true", BLOCK),
    ("AS-3 git config set", "git config set rebase.autostash true", BLOCK),
    ("AS-3 git config set --global", "git config set --global rebase.autostash true", BLOCK),
    ("AS-3 git config set --append", "git config set --append rebase.autostash true", BLOCK),
    ("AS-3 --add", "git config --add rebase.autostash true", BLOCK),
    ("AS-3 --replace-all", "git config --replace-all rebase.autostash true", BLOCK),
    ("AS-3 줄인 --ad(git 이 받는다)", "git config --ad rebase.autostash true", BLOCK),
    ("AS-3 --bool", "git config --bool rebase.autostash yes", BLOCK),
    ("AS-3 --type=bool", "git config --type=bool rebase.autostash yes", BLOCK),
    ("AS-3 --type bool(띄어 쓴 값)", "git config --type bool rebase.autostash yes", BLOCK),
    ("AS-3 뒤에 적은 --global(값틀로 읽혀 로컬에 적힌다)", "git config rebase.autostash true --global", BLOCK),
    ("AS-3 --comment 의 값 자리에 온 --get(주석 글이다 — 설정된다)", "git config --comment --get rebase.autostash true", BLOCK),
    ("AS-3 -- 뒤", "git config -- rebase.autostash true", BLOCK),
    ("AS-3 git -C 폴더 config", "git -C ../shared config rebase.autostash true", BLOCK),
    ("AS-3 값이 변수", "git config --global rebase.autostash $AS", BLOCK),
    ("AS-3 파워셸 $true", "git config --global rebase.autostash $true", BLOCK),
    ("AS-3 git $변수 config — 하위 명령을 모르면 뒤쪽 config 를 본다", "git $G config rebase.autostash true", BLOCK),
    ("AS-3 ; 뒤", "git status -s; git config rebase.autostash true", BLOCK),
    # git config 는 첫 위치 인자(키 — 새 꼴은 하위 명령 다음의 키)에서 옵션 읽기를 멈춘다 — 키 다음은 무엇이든 값 · 값틀이다
    # (2.52 로 잼: 아래 막는 줄은 모두 로컬에 적히고 --type=bool 로 읽으면 true)
    ("AS-3 키 · 값 뒤의 --get(값틀로 읽혀 적힌다)", "git config rebase.autostash true --get", BLOCK),
    ("AS-3 키 · 값 뒤의 --unset-all(값틀)", "git config rebase.autostash true --unset-all", BLOCK),
    ("AS-3 키 · 값 뒤의 --get-regexp(값틀)", "git config rebase.autostash yes --get-regexp", BLOCK),
    ("AS-3 - 로 시작하는 값 -1(0 이 아닌 정수 = 켬)", "git config rebase.autostash -1", BLOCK),
    ("AS-3 set … -1", "git config set rebase.autostash -1", BLOCK),
    ("AS-3 --bool … -1(true 로 적힌다)", "git config --bool rebase.autostash -1", BLOCK),
    ("AS-3 -2 --global(--global 은 값틀 — 로컬에 적힌다)", "git config rebase.autostash -2 --global", BLOCK),
    ("AS-3 -0x1(16진 · 0 이 아니다)", "git config rebase.autostash -0x1", BLOCK),
    ("AS-3 키 뒤의 --get 은 값이다(값 --get 이 적힌다 — 막아도 해가 없다)", "git config rebase.autostash --get", BLOCK),
    ("AS-3 set 키 값 뒤의 --local(git 이 거절 — 막아도 해가 없다)", "git config set rebase.autostash true --local", BLOCK),
    # 값을 받는 긴 옵션은 겹치지 않는 앞부분만 적어도 받는다 — 그 값 자리의 --get · --unset 은 글이다(2.52 로 잼: 모두 적힌다)
    ("AS-3 줄인 --co(= --comment) 의 값 자리에 온 --get", "git config --co --get rebase.autostash true", BLOCK),
    ("AS-3 줄인 --com 의 값 자리에 온 --unset", "git config --com --unset rebase.autostash true", BLOCK),
    ("AS-3 줄인 --comm 의 값 자리에 온 --get", "git config --comm --get rebase.autostash true", BLOCK),
    ("AS-3 줄인 --comme 의 값 자리에 온 --unset", "git config --comme --unset rebase.autostash true", BLOCK),
    ("AS-3 set 의 줄인 --comm 의 값 자리에 온 --get", "git config set --comm --get rebase.autostash true", BLOCK),
    ("AS-3 set 의 줄인 --v(= --value) 의 값 자리에 온 --get", "git config set --v --get rebase.autostash true", BLOCK),
    ("AS-3 --unset-all", "git config --unset-all rebase.autostash", PASS),
    ("AS-3 --default 의 값 뒤의 --get 은 읽기(--default 는 값을 받는다 · 2.52 로 잼)",
     "git config --default yes --get rebase.autostash yes", PASS),
    ("AS-3 줄인 --fix(= --fixed-value · 값을 받지 않는다) 뒤의 --get 은 읽기", "git config --fix --get rebase.autostash yes", PASS),
    ("AS-3 get --default 값(읽기)", "git config get --default yes rebase.autostash", PASS),
    ("AS-3 --get", "git config --get rebase.autostash", PASS),
    ("AS-3 키만(읽기)", "git config rebase.autostash", PASS),
    ("AS-3 get", "git config get rebase.autostash", PASS),
    ("AS-3 --get 키 값틀(읽기)", "git config --get rebase.autostash true", PASS),
    ("AS-3 --get-regexp", "git config --get-regexp autostash", PASS),
    ("AS-3 --show-origin --get-all", "git config --show-origin --get-all rebase.autostash", PASS),
    ("AS-3 --list · -l", "git config --list --show-origin; git config -l", PASS),
    ("AS-3 --unset", "git config --unset rebase.autostash", PASS),
    ("AS-3 --unset 키 값틀", "git config --unset rebase.autostash true", PASS),
    ("AS-3 --global --unset-all 키 값틀", "git config --global --unset-all rebase.autostash true", PASS),
    ("AS-3 unset", "git config unset rebase.autostash", PASS),
    ("AS-3 끄는 값 false", "git config rebase.autostash false", PASS),
    ("AS-3 --global no", "git config --global rebase.autostash no", PASS),
    ("AS-3 set … off", "git config set rebase.autostash off", PASS),
    ("AS-3 파워셸 $false", "git config --global rebase.autostash $false", PASS),
    ("AS-3 --bool 읽기", "git config --bool rebase.autostash", PASS),
    ("AS-3 --type bool 읽기", "git config --type bool rebase.autostash", PASS),
    ("AS-3 다른 키 pull.rebase", "git config --global pull.rebase true", PASS),
    ("AS-3 다른 키 rebase.autosquash", "git config rebase.autosquash true", PASS),
    ("AS-3 다른 키 core.hooksPath", "git config core.hooksPath .githooks", PASS),
    # 4. 글자일 뿐인 것
    ("AS-4 커밋 글", 'git commit -m "docs: git pull --autostash 금지 · -c rebase.autostash=true 도" -- docs/a.md', PASS),
    ("AS-4 heredoc 커밋 글", EOFQ % "feat(훅): --autostash 막기\n\ngit config rebase.autostash true 도 막는다" + " -- a.md", PASS),
    # 키=값 꼴의 따옴표 글 — 접어도 키를 남기게 됐다(-c 값 자리). add · commit 의 판정은 그대로다
    ("AS-4 키=값 꼴의 커밋 글 · 경로를 적은 커밋", 'git commit -m "a.b= c" -- x.md', PASS),
    ("AS-4 키=값 꼴의 커밋 글 + -a", 'git commit -m "a.b= c" -a', BLOCK),
    ("AS-4 키=값 꼴의 경로", 'git add "x.y= z"', PASS),
    ("AS-4 키=값 꼴의 경로 + 그 뒤의 . (전부)", 'git add "x.y= z" .', BLOCK),
    ("AS-4 autostash 키=값 꼴의 커밋 글", 'git commit -m "rebase.autostash= 1 도 막는다" -- docs/a.md', PASS),
    ("AS-4 한 줄 별칭 꼴의 커밋 글", 'git commit -m "alias.up=pull --autostash 는 막는다" -- docs/a.md', PASS),
    ("AS-4 echo 키=값", 'echo "rebase.autostash= 1"', PASS),
    ("AS-4 파일로 적는 키=값", 'printf "rebase.autostash= 1\\n" > notes.txt', PASS),
    ("AS-4 파워셸 here-string 커밋 글", PSQ % "feat(훅): git pull --autostash 막기" + " -- a.md", PASS),
    ("AS-4 echo", 'echo "git pull --autostash 는 쓰지 않는다"', PASS),
    ("AS-4 git log --grep", "git log --oneline --grep autostash", PASS),
    ("AS-4 git log --grep=--autostash", "git log --grep=--autostash -i", PASS),
    ("AS-4 grep", "grep -rn autostash docs/", PASS),
    ("AS-4 git grep", "git grep -n -i -- --autostash", PASS),
    ("AS-4 도움말", "git pull --help; git help config", PASS),
    # 5. git stash — 예전 머리말 「범위 밖 — git stash 자체는 막지 않는다」 → 12-26 경로 없는 것은 막는다(경로를 준 push 는 지나간다 · [stash])
    ("AS-5 git stash push -- 내 경로", "git stash push -- a.js", PASS),
    ("AS-5 git stash · -u · pop(12-26 막음 — [stash])", "git stash; git stash -u; git stash pop", BLOCK),
]

# autostash 둘째 검토 뒤(2026-12-26) — 다시 깨 보기 · 옛 훅(0ef71ca0)과 견주기에서 나온 것. 「5.1 로 잼」은 Windows PowerShell 5.1
# (-EncodedCommand) · 「2.52 로 잼」은 git 2.52 를 스크래치 저장소에서 돌려 잰 것이다.
AUTOSTASH2 = [
    # 6. 약해진 곳 되돌리기 — pull · rebase · merge · config 를 하위 명령으로 읽게 되며 그 인자(조각 끝까지) 뒤의 git 을 못 보던 것.
    #    옛 판처럼 뒤의 git 낱말을 계속 찾는다. 파워셸은 따옴표 밖의 따로 쓴 CR(뒤에 LF 가 없는 \r)에서 문장을 끝낸다(5.1 로 잼 ·
    #    주석도 거기서 끝난다 · 백틱 + CR 은 줄 잇기). bash 에서 CR 은 낱말의 일부다(-m x<CR> -a 의 -a 는 같은 명령의 옵션)
    ("AS-6 파워셸: git pull<CR>git add -A(옛 판 막음 · 5.1 로 잼 — 다 담긴다)", "git pull\rgit add -A", BLOCK),
    ("AS-6 파워셸: git config --get 뒤 CR(스크래치 클론에서 다 담겼다)", "git config --get user.name\rgit add -A", BLOCK),
    ("AS-6 파워셸: git pull --no-rebase origin main 뒤 CR", "git pull --no-rebase origin main\rgit add -A", BLOCK),
    ("AS-6 파워셸: git rebase --continue 뒤 CR · commit -a", "git rebase --continue\rgit commit -a", BLOCK),
    ("AS-6 파워셸: git merge --abort 뒤 CR · add .", "git merge --abort\rgit add .", BLOCK),
    ("AS-6 파워셸: git config 키 false 뒤 CR", "git config rebase.autostash false\rgit add -A", BLOCK),
    ("AS-6 파워셸: git pull origin main 뒤 CR · commit -am", "git pull origin main\rgit commit -am x", BLOCK),
    ("AS-6 파워셸: CR 뒤의 -c 키(autostash)", "git pull\rgit -c rebase.autostash=true pull", BLOCK),
    ("AS-6 파워셸: 경로를 적은 커밋 뒤 CR · add -A(전부터 있던 틈 — bash 에서는 CR 이 경로 낱말의 일부라 경로 오류)",
     "git commit -m x -- a.js\rgit add -A", (PASS, BLOCK)),
    ("AS-6 파워셸: 경로를 적은 add 뒤 CR · commit -a(전부터 있던 틈)", "git add a.js\rgit commit -a", (PASS, BLOCK)),
    ("AS-6 파워셸: 주석은 CR 에서 끝난다(5.1 로 잼 — bash 에서는 줄 끝까지 주석)", "git status  # x\rgit add -A", (PASS, BLOCK)),
    ("AS-6 파워셸: 넘긴 글 안의 CR(Bash 도구에서 부른 powershell 글도 파워셸 방식으로 — 5.1 은 CR 에서 끊는다 · 2026-12-26 둘째 리뷰 V2 · Git Bash 에서 넘기면 CR 이 사라져 git add 는 돌지 않는다 — 셋째 리뷰가 잼 · 해 없이 막는 줄)",
     'powershell -Command "git commit -m x -- a.js\rgit add -A"', BLOCK),
    ("AS-6 백틱 + CR 은 줄 잇기(5.1 로 잼 — 한 명령의 -a)", "git commit -m x `\r-a", BLOCK),
    ("AS-6 bash: CR 은 낱말의 일부(-a 는 같은 명령의 옵션 — 그래서 Bash 도구는 CR 에서 끊지 않는다)", "git commit -m x\r -a", BLOCK),
    ("AS-6 CRLF 로 이은 줄(그대로)", "git pull\r\ngit add -A", BLOCK),
    ("AS-6 CRLF 로 이은 경로 커밋 뒤의 status(그대로)", "git commit -m x -- a.js\r\ngit status\r\n", PASS),
    ("AS-6 CR 뒤의 흔한 명령", "git pull\rgit status", PASS),
    ("AS-6 CR 뒤 경로를 적은 커밋", "git add a.js\rgit commit -m x -- a.js", PASS),
    ("AS-6 따옴표 안 CR 은 글자(5.1 로 잼 — 글 길이 그대로)", 'git commit -m "제목\r본문 git add -A 금지" -- a.js', PASS),
    ("AS-6 작은따옴표 안 CR", "git commit -m 'x\rgit add -A' -- a.js", PASS),
    # 한 조각 안 빈칸 이음 — bash 는 git 명령 하나로 넘기고 git 이 거절한다(해 없음). 옛 판처럼 막는다
    ("AS-6 한 조각: pull --rebase 뒤의 git add -A", "git pull --rebase git add -A", BLOCK),
    ("AS-6 한 조각: pull --no-autostash 뒤의 git add .", "git pull --no-autostash git add .", BLOCK),
    ("AS-6 한 조각: rebase -c 뒤의 git add -u", "git -c core.editor=true rebase --continue git add -u", BLOCK),
    ("AS-6 한 조각: merge --ff-only 뒤의 git stage -A", "git merge --ff-only origin/main git stage -A", BLOCK),
    ("AS-6 한 조각: config alias 뒤의 git commit -am", "git config --global alias.st status git commit -am 'msg'", BLOCK),
    ("AS-6 한 조각: config --get 뒤의 git -C . add -A", "git config --get rebase.autostash git -C . add -A", BLOCK),
    ("AS-6 한 조각: merge 뒤의 git commit -a", "git merge git commit -a", BLOCK),
    ("AS-6 한 조각: 돌려 쓰기 뒤", "git pull --rebase origin main 2>&1 git add .", BLOCK),
    ("AS-6 한 조각: merge -m 글 뒤", "git merge --no-ff -m 'x' feat git add -A", BLOCK),
    ("AS-6 줄 잇기로 한 명령", "git pull origin main \\\n git add -A", BLOCK),
    ("AS-6 CR 자리에 VT", "git pull\x0bgit add -A", BLOCK),
    ("AS-6 CR 자리에 FF", "git pull\x0cgit add -A", BLOCK),
    ("AS-6 CR 자리에 TAB", "git pull\tgit add -A", BLOCK),
    ("AS-6 CR 자리에 U+2028", "git pull\u2028git add -A", BLOCK),
    ("AS-6 CR 자리에 NEL", "git pull\x85git add -A", BLOCK),
    ("AS-6 한 조각: pull 여럿 뒤의 --autostash", "git pull git pull git pull --autostash", BLOCK),
    ("AS-6 한 조각: 흔한 둘", "git pull --rebase git status", PASS),
    # 풀지 못한 git(git $변수) — add · stage · commit 낱말의 창(둘까지)을 pull · rebase · merge · config 낱말이 채우지 않는다
    ("AS-6 git $변수 merge rebase add -A", "git $OPTS merge rebase add -A", BLOCK),
    ("AS-6 git $변수 config pull add -A", "git $OPTS config pull add -A", BLOCK),
    ("AS-6 git $변수 pull rebase commit -a", "git $OPTS pull rebase commit -a", BLOCK),
    ("AS-6 git $변수 log --grep pull --grep merge add -A", "git $OPTS log --grep pull --grep merge add -A", BLOCK),
    ("AS-6 git $변수 pull rebase merge config --autostash", "git $OPTS log pull rebase merge config --autostash", BLOCK),
    # 7. 낱말 가운데서 열린 따옴표 — -c 값 · --config-env 값의 접힌 글 앞까지가 autostash 키의 앞부분이면 켜는 것으로 본다
    #    (2.52 로 잼: 앞 여덟 꼴 모두 Created autostash · 5.1 에서도 rebase."autostash= 1" 은 한 인자)
    ('AS-7 rebase."autostash= 1"', 'git -c rebase."autostash= 1" pull --rebase', BLOCK),
    ('AS-7 rebase.autostash"= 1"', 'git -c rebase.autostash"= 1" pull --rebase', BLOCK),
    ('AS-7 rebase.auto"stash= 1"', 'git -c rebase.auto"stash= 1" rebase main', BLOCK),
    ("AS-7 'rebase.'\"autostash= 1\"(파워셸 5.1 은 두 인자로 넘긴다 — 막아도 해가 없다)", "git -c 'rebase.'\"autostash= 1\" rebase main", BLOCK),
    ('AS-7 rebase.autostash"= "1', 'git -c rebase.autostash"= "1 rebase main', BLOCK),
    ('AS-7 merge."autostash= 1"', 'git -c merge."autostash= 1" merge main', BLOCK),
    ("AS-7 pull.'autostash= 1'", "git -c pull.'autostash= 1' pull --rebase", BLOCK),
    ('AS-7 다른 -c 뒤', 'git -c "core.editor=code --wait" -c rebase."autostash= 1" pull --rebase', BLOCK),
    ("AS-7 bash -c 안", "bash -c 'git -c rebase.\"autostash= 1\" pull --rebase'", BLOCK),
    ('AS-7 git $변수 뒤(접힌 조각에는 autostash 낱말이 없다)', 'git $G -c rebase."autostash= 1" pull --rebase', BLOCK),
    ('AS-7 --config-env=키 가운데의 따옴표', 'git --config-env=rebase."autostash=A B" pull --rebase', BLOCK),
    ('AS-7 키=값 뒤의 따옴표 값(2.52: 0 뒤 빈칸은 bad boolean — 막아도 해가 없다)', 'git -c rebase.autostash"=1 " pull --rebase', BLOCK),
    ('AS-7 따옴표 둘로 낸 키(2.52: invalid key — 막아도 해가 없다)', 'git -c "rebase.autostash"" 1" pull --rebase', BLOCK),
    ('AS-7 다른 키 가운데의 따옴표', 'git -c core."editor=code --wait" pull --rebase', PASS),
    ('AS-7 rebase 절의 다른 키 가운데 따옴표(키 나머지 이름= 는 남긴다)', 'git -c rebase."instructionFormat=%s %an" rebase -i HEAD~3', PASS),
    ('AS-7 키가 따옴표 안에서 끝나지 않는 꼴(2.52: invalid key — 막아도 해가 없다)', 'git -c rebase."a b" pull --rebase', BLOCK),
    ('AS-7 다른 키 · 경로를 적은 커밋', 'git -c user.name"=A B" commit -m x -- a.md', PASS),
    ('AS-7 비슷한 키 rebase.autosquash', 'git -c rebase.autosquash"= 1" pull --rebase', PASS),
    ('AS-7 키 이름이 더 긴 것', 'git -c rebase.autostashx"= 1" pull --rebase', PASS),
    # 8. 낱말에 붙은 빈 따옴표 — bash · 파워셸 모두 지운다(5.1 로 잼: --autostash"" · ""--autostash · --auto''stash · -""c · ""pull).
    #    홀로 선 빈 따옴표는 빈 글 자리로 둔다(bash 는 빈 인자 · 파워셸 5.1 은 버린다)
    ('AS-8 --autostash""', 'git pull --rebase --autostash""', BLOCK),
    ('AS-8 ""--autostash', 'git pull --rebase ""--autostash', BLOCK),
    ("AS-8 --auto''stash", "git rebase --auto''stash main", BLOCK),
    ("AS-8 --autostash''", "git merge --autostash'' main", BLOCK),
    ('AS-8 -c rebase.autostash""', 'git -c rebase.autostash"" pull --rebase', BLOCK),
    ("AS-8 -c rebase.autostash''", "git -c rebase.autostash'' pull --rebase", BLOCK),
    ("AS-8 -c ''rebase.autostash=1", "git -c ''rebase.autostash=1 pull --rebase", BLOCK),
    ("AS-8 -c \"rebase.autostash\"''", "git -c \"rebase.autostash\"'' pull --rebase", BLOCK),
    ('AS-8 -""c', 'git -""c rebase.autostash=1 pull --rebase', BLOCK),
    ('AS-8 ""pull', 'git ""pull --rebase --autostash', BLOCK),
    ('AS-8 git config 키""', 'git config rebase.autostash"" true', BLOCK),
    ('AS-8 git config 키 가운데 ""', 'git config rebase.auto""stash true', BLOCK),
    ('AS-8 git config set ""키', 'git config set ""rebase.autostash true', BLOCK),
    ('AS-8 --config-env 키""', 'git --config-env rebase.autostash""=V pull --rebase', BLOCK),
    ('AS-8 git ""add -A(전부터 있던 틈)', 'git ""add -A', BLOCK),
    ('AS-8 commit -""a(전부터 있던 틈)', 'git commit -""a -m x', BLOCK),
    ("AS-8 git add ''-A(예전 [한계] H6 — 진짜는 git add -A)", "git add ''-A", BLOCK),
    ('AS-8 -c 키="" 는 빈 값(예전 [한계] — 2.52: 끔)', 'git -c rebase.autostash="" pull --rebase', PASS),
    ('AS-8 홀로 선 "" 는 빈 글 자리 — -m "" -a', 'git commit -m "" -a', BLOCK),
    ('AS-8 -m "" + 경로', 'git commit -m "" -- a.js', PASS),
    ("AS-8 -m ''-a 의 -a 는 커밋 글(진짜는 글 -a)", "git commit -m ''-a", PASS),
    ('AS-8 붙은 "" 뒤 경로', 'git commit -m x"" -- a.js', PASS),
    ('AS-8 pull --rebase ""', 'git pull --rebase ""', PASS),
    ("AS-8 git add ''", "git add ''", PASS),
    ('AS-8 echo ""--autostash', 'echo ""--autostash', PASS),
    # 9. 값 끝의 백틱 — 파워셸에서 다음 글자(빈칸)를 넘겨 뒤 낱말과 잇는다(5.1 로 잼: rebase.autostash=` 1 은 한 인자 · Created autostash)
    ("AS-9 파워셸 -c 키=` 1", "git -c rebase.autostash=` 1 pull --rebase", BLOCK),
    ("AS-9 bash 의 빈 백틱 치환 =``(끔 — 막아도 해가 없다)", "git -c rebase.autostash=`` pull --rebase", BLOCK),
    ("AS-9 끄는 값", "git -c rebase.autostash=0 pull --rebase", PASS),
    # 10. git rebase 의 짧은 -x 도 --exec 처럼 글을 명령으로 돌린다(예전 [한계]) — 줄에 낱말 rebase 와 -x 가 함께 있으면
    ('AS-10 git rebase -x "git add -A"(예전 [한계])', 'git rebase -x "git add -A" HEAD~3', BLOCK),
    ("AS-10 git rebase -x 'git pull --autostash'", "git rebase -x 'git pull --autostash' HEAD~1", BLOCK),
    ('AS-10 묶은 -ix', 'git rebase -ix "git commit -a" HEAD~2', BLOCK),
    ('AS-10 붙여 쓴 -x"…"', 'git rebase -x"git add -A" HEAD~2', BLOCK),
    ("AS-10 -x 'npm test'", "git rebase -x 'npm test' main", PASS),
    ('AS-10 -x "npm run build"', 'git rebase -x "npm run build" HEAD~2', PASS),
]

# autostash 셋째 검토 뒤(2026-12-26) — 진짜 Git Bash · 파워셸 5.1 · git 2.52 로 잰 값은 줄 이름에
AUTOSTASH3 = [
    # 11. 빈 따옴표만으로 된 낱말 — 지난 판(ea7194ac)이 연 구멍. 빈 따옴표마다 앞뒤 글자만 보면 맞붙은 빈 따옴표가 서로를 붙은 글자로
    #     보고 모두 지워 낱말이 통째로 사라진다 — 값을 받는 옵션(-m · --trailer · git -C)이 다음 낱말(-a · rebase · -c)을 값으로 삼킨다.
    #     맞붙은 따옴표 글 덩이가 홀로 서고 빈 따옴표뿐이면 빈 글 자리 하나로 둔다(Git Bash 로 잼: commit 은 -a 로 담기고 -C 둘은 치웠다)
    ('AS-11 -m x -m """" -a', 'git commit -m x -m """" -a', BLOCK),
    ("AS-11 -m x -m '''' -a(파워셸 5.1 은 글자 ' 로 넘긴다 — 두 도구 다 -a 로 담긴다)", "git commit -m x -m '''' -a", BLOCK),
    ('AS-11 --allow-empty-message -m """" -a', 'git commit --allow-empty-message -m """" -a', BLOCK),
    ('AS-11 --trailer """" -a', 'git commit -m x --trailer """" -a', BLOCK),
    ('AS-11 git -C """" rebase --autostash', 'git -C """" rebase --autostash main', BLOCK),
    ('AS-11 git -C """" -c rebase.autostash=1 rebase', 'git -C """" -c rebase.autostash=1 rebase main', BLOCK),
    ("AS-11 파워셸: -m '''' -a(5.1 — 글자 ' 가 커밋 글)", "git commit -m '''' -a", BLOCK),
    ('AS-11 파워셸: -m x -m """""" -a(5.1 은 빈 글로 넘긴다)', 'git commit -m x -m """""" -a', BLOCK),
    ("AS-11 섞인 덩이 \"\"'' 도 빈 글 자리 하나", "git commit -m x -m \"\"'' -a", BLOCK),
    ('AS-11 글자가 붙은 덩이는 지운다 — """"--autostash', 'git pull --rebase """"--autostash', BLOCK),
    ('AS-11 글이 든 덩이 "a""" 는 그 글만', 'git commit -m "a""" -- a.js', PASS),
    ('AS-11 홀로 선 덩이 뒤 경로', 'git commit -m """" -- a.js', PASS),
    ("AS-11 git add '''' 는 빈 경로 하나", "git add ''''", PASS),
    # 파워셸 5.1 은 홀로 선 빈 따옴표 인자("" · '' · ''"")를 버린다 — 하위 명령 자리면 뒤 낱말이 하위 명령이 된다(5.1 로 잼:
    # git "" version · git ''"" version 이 돈다 · """" 는 글자 " 다). Git Bash 는 빈 인자로 넘겨 git 이 멈춘다(막아도 해가 없다).
    # 빈 글 자리로 읽은 사본과 없는 것으로 읽은 사본을 둘 다 읽는다(전부터 있던 틈 · ''"" 꼴은 지난 판이 막던 것)
    ("AS-11 git '' add -A(파워셸 5.1 — git add -A 가 돈다)", "git '' add -A", BLOCK),
    ('AS-11 git "" commit -a', 'git "" commit -a', BLOCK),
    ("AS-11 git ''\"\" add -A", "git ''\"\" add -A", BLOCK),
    ('AS-11 git "" pull --autostash', 'git "" pull --autostash', BLOCK),
    ("AS-11 supabase ''\"\" functions deploy api", "supabase ''\"\" functions deploy api", BLOCK),
    ('AS-11 버린 사본에서도 경로를 준 commit -m "" -- a.js 는 지나간다', 'git commit -m "" -- a.js', PASS),
    ("AS-11 버린 사본 — git add '' a.js", "git add '' a.js", PASS),
    # 12. 파워셸: 주석 안의 따옴표(don't · "hi)가 CR 너머의 따옴표와 짝지어져 그 사이 CR 이 따옴표 안으로 읽히던 것. 따옴표 밖의 주석을
    #     건너뛰며 CR 을 끊은 사본도 읽는다(5.1 로 잼: 낱말 첫머리 — 빈칸 · ; · ( · 닫는 따옴표 뒤 — 의 # 는 CR · LF 까지 · <# 는 #> 까지 ·
    #     a#b · a<#b#>c 는 글자). 앞의 넷은 5.1 에서 git add -A 가 돌았다. bash 에서는 # 부터 줄 끝(LF)까지가 주석이다
    ("AS-12 파워셸: 주석의 don't 뒤 CR", "git status # don't\rgit add -A\recho 'ok'", (PASS, BLOCK)),
    ('AS-12 파워셸: 주석의 "hi 뒤 CR', 'git status # say "hi\rgit add -A\recho "bye"', (PASS, BLOCK)),
    ("AS-12 파워셸: 덩이 주석의 it's 뒤 CR", "<# it's #> git status\rgit add -A\recho 'x'", (PASS, BLOCK)),
    ("AS-12 파워셸: 경로를 적은 commit 뒤 주석의 it's", "git commit -m x -- a.txt # it's\rgit add -A\rWrite-Output 'done'", (PASS, BLOCK)),
    ("AS-12 파워셸: 닫는 따옴표에 붙은 #(5.1 — 'a'#b 의 #b 는 주석)", "Write-Output 'a'# don't\rgit add -A\recho 'b'", (PASS, BLOCK)),
    ('AS-12 따옴표 안의 # 와 CR 은 글자', 'git commit -m "fix #12\rgit add -A 금지" -- a.js', PASS),
    ("AS-12 주석 뒤 문장의 따옴표 안 CR 은 글자", "git status # note\rgit commit -m 'a\rgit add -A 금지' -- a.js", PASS),
    ("AS-12 낱말 가운데 # 는 주석이 아니다(a#b)", "Write-Output a#b'\rgit add -A'", PASS),
    # 13. git rebase -x · --exec 를 쪼개거나 줄여 쓴 꼴 — 글을 명령으로 돌리는 것을 찾을 때도 낱말에 붙은 빈 따옴표를 지우고 읽고,
    #     두 빼기의 줄인 꼴(--ex · --exe)도 --exec 로 본다(git 2.52 로 잼 — 다섯 다 「Executing: git add -A」 · --e 는 --edit-todo ·
    #     --empty 와 겹쳐 git 이 거절한다). 한 빼기 -ex 는 보지 않는다(set -ex · bash -ex 와 겹친다)
    ('AS-13 -""x', 'git rebase -""x "git add -A" HEAD~2', BLOCK),
    ('AS-13 re""base -x', 'git re""base -x "git add -A" HEAD~2', BLOCK),
    ('AS-13 --e""xec', 'git rebase --e""xec "git add -A" HEAD~2', BLOCK),
    ('AS-13 줄여 쓴 --exe', 'git rebase --exe "git add -A" HEAD~2', BLOCK),
    ('AS-13 줄여 쓴 --ex', 'git rebase --ex "git add -A" HEAD~2', BLOCK),
    ("AS-13 --exclude 는 --ex 가 아니다", "git rebase main; grep --exclude=x 'git add -A' docs", PASS),
    ("AS-13 --ex 'npm test'", "git rebase --ex 'npm test' main", PASS),
    # 14. 파워셸의 굽은 따옴표 — 5.1 은 ‘ ’ ‚ ‛ 를 작은따옴표로, “ ” „ 를 큰따옴표로 읽는다(한글 문서에서 옮긴 명령에 섞인다).
    #     파워셸 방식으로 읽을 때만 ASCII 따옴표로 바꿔 읽는다 — bash 에서는 글자다(그 이름의 경로 · 하위 명령). 앞의 넷은 5.1 에서 돌았다
    #     (add 셋은 색인에 올렸고 commit 은 a.txt 를 커밋했다)
    ("AS-14 파워셸: git add \u201c-A\u201d", "git add \u201c-A\u201d", (PASS, BLOCK)),
    ("AS-14 파워셸: git add \u2018-A\u2019", "git add \u2018-A\u2019", (PASS, BLOCK)),
    ("AS-14 파워셸: commit -m x \u2018-a\u2019", "git commit -m x \u2018-a\u2019", (PASS, BLOCK)),
    ("AS-14 파워셸: git \u2018\u2019add -A", "git \u2018\u2019add -A", (PASS, BLOCK)),
    ("AS-14 파워셸: \u201e \u201c 짝", "git add \u201e-A\u201c", (PASS, BLOCK)),
    ("AS-14 굽은 큰따옴표 커밋 글", "git commit -m \u201cfix it\u201d -- a.js", PASS),
    ("AS-14 굽은 큰따옴표 글 안의 \u2019", "Write-Output \u201cit\u2019s\u201d; git status", PASS),
    # 15. 따옴표 밖의 넘긴 글자 — bash 는 역빗금을(\-A → -A · 앞의 역빗금이 짝수일 때), 파워셸은 백틱을(`-A → -A) 벗겨 넘긴다.
    #     넘긴 글자가 [A-Za-z0-9-] 일 때만 벗겨 읽는다(점 · 별표는 [한계] 그대로 — git add \. · git add \*). 앞의 여섯은 진짜 셸에서
    #     add -A · commit -a 가 돌았다
    ("AS-15 git add \\-A", "git add \\-A", BLOCK),
    ("AS-15 commit -m x \\-a", "git commit -m x \\-a", BLOCK),
    ("AS-15 git ad\\d -A", "git ad\\d -A", BLOCK),
    ("AS-15 파워셸: git add `-A(bash 에서는 닫히지 않은 백틱 치환 — 문법 오류라 아무것도 돌지 않는다 · 12-27 부터 백틱이 든 경로라 bash 방식으로도 막는다)", "git add `-A", BLOCK),
    ("AS-15 파워셸: commit -m x `-a(bash 에서는 닫히지 않은 백틱 치환 — 문법 오류 · 12-27 부터 백틱이 든 commit 경로라 bash 방식으로도 막는다)",
     "git commit -m x `-a", BLOCK),
    ("AS-15 파워셸: git a`dd -A", "git a`dd -A", (PASS, BLOCK)),
    ("AS-15 --auto\\stash(예전 [한계] — bash 가 역빗금을 벗겨 --autostash 가 된다)", "git pull --rebase --auto\\stash", BLOCK),
    ("AS-15 역빗금 둘 + -A 는 글자 \\-A(bash)", "git add \\\\-A", PASS),
    ("AS-15 커밋 글 x\\-y", "git commit -m x\\-y -- a.js", PASS),
    ("AS-15 파워셸 경로 .\\docs\\a.js", "git add .\\docs\\a.js", PASS),
    # 16. --ex · --exe 는 rebase 줄에서만 — 지난 판(4a1aaebd)이 RUNS_TEXT 에 --exe?\b 를 왼쪽 경계도 rebase 조건도 없이 더해, 어느 명령
    #     줄이든 --ex · --exe 가 있으면 따옴표 안 글자까지 명령으로 읽었다(옛 훅 0ef71ca0 · ea7194ac 는 지나보냈다 · 넷째 검토 192쌍).
    #     낱말 rebase 가 함께 있을 때만 본다(REBASE_EX — --exe-name · --ex-dir 은 아니다). 따옴표로 싼 "--ex" 도 rebase 줄에서는 막는다
    ("AS-16 rebase 없는 줄의 --ex", 'mytool --ex a.txt && echo "git add -A"', PASS),
    ("AS-16 npm 인자 --exe", "npm run pack -- --exe out.exe; echo 'git commit -a'", PASS),
    ("AS-16 --ex=값 뒤의 커밋 글", 'pkg --ex=main.js; git commit -m "git add -A 금지" -- a.js', PASS),
    ("AS-16 --exe-name", 'cargo run -- --exe-name app; echo "git add -A"', PASS),
    ("AS-16 --ex-dir", 'tool --ex-dir out && grep -n "git add -A" docs/a.md', PASS),
    ("AS-16 python build.py --exe", "python build.py --exe; echo 'git add -A'", PASS),
    ("AS-16 따옴표 안의 --exe", 'grep -n "--exe" a.txt; echo "git add -A"', PASS),
    ("AS-16 글 뒤의 --ex", 'echo "git add -A" --ex', PASS),
    ("AS-16 낱말 가운데의 --exe", 'ls build--exe.log; echo "git add -A"', PASS),
    ("AS-16 rebase --ex=값", 'git rebase --ex="git add -A" HEAD~2', BLOCK),
    ("AS-16 rebase --exe=값", "git rebase --exe='git add -A' HEAD~2", BLOCK),
    ('AS-16 rebase --e""x', 'git rebase --e""x "git add -A" HEAD~2', BLOCK),
    ('AS-16 rebase 따옴표로 싼 "--ex"(지난 판이 막던 꼴)', 'git rebase "--ex" "git add -A" HEAD~2', BLOCK),
    ("AS-16 따옴표로 싼 실행기 경로 cmd.exe", '"C:\\Windows\\System32\\cmd.exe" /c "git add -A"', BLOCK),
]

# 경로 없는 git stash(2026-12-26 친구 결정) — 공유 체크아웃에서 남이 담아 둔 고침까지 치우고 색인 없이 되돌린다(autostash 와 같은 해).
# 줄 이름의 「2.52 로 잼」은 git 2.52 를 스크래치 저장소에서 돌려 잰 것이다(내 고침 a.md · 남이 담아 둔 b.md · y.md · 남의 담지 않은
# 고침 z.md · 추적 안 하는 c.md · d.md). 「파워셸 5.1 은 빈 인자를 버린다」는 훅 머리말의 5.1 로 잰 것이다(git "" version 이 돈다 —
# 그래서 git stash '' 는 맨 git stash 가 된다 · Git Bash 는 빈 인자로 넘겨 git 이 거절한다).
PSC = "powershell.exe -NoProfile -NonInteractive -Command "     # Bash 도구에서 부른 파워셸(V2 줄)
STASH = [
    # 1. 맨 git stash · 옵션으로 시작하는 꼴 · push — -- 뒤에 경로가 하나 이상 없으면 막는다
    ("ST-1 맨 git stash(2.52 로 잼: a · b · z 를 다 치운다)", "git stash", BLOCK),
    ("ST-1 -u(2.52 로 잼: 추적 안 하는 c 까지)", "git stash -u", BLOCK),
    ("ST-1 -k(2.52 로 잼: 남이 담아 둔 b 는 색인에 남기되 stash 에도 든다)", "git stash -k", BLOCK),
    ("ST-1 -m tmp(2.52 로 잼)", "git stash -m tmp", BLOCK),
    ("ST-1 -p(경로 없음)", "git stash -p", BLOCK),
    ("ST-1 -q", "git stash -q", BLOCK),
    ("ST-1 push(2.52 로 잼)", "git stash push", BLOCK),
    ("ST-1 push -m tmp", "git stash push -m tmp", BLOCK),
    ("ST-1 push --m x(2.52 로 잼: 줄인 --message)", "git stash push --m x", BLOCK),
    ("ST-1 push --message=x", "git stash push --message=x", BLOCK),
    ("ST-1 push -m x --(-- 뒤에 경로가 없다)", "git stash push -m x --", BLOCK),
    ("ST-1 git stash -u --", "git stash -u --", BLOCK),
    ("ST-1 맨 stash 로 치우고 받기(예전 [한계] — 친구가 정할 일이라 지나보냈다 · 12-26 막음)",
     "git stash; git pull --rebase; git stash pop", BLOCK),
    # 2. -S · --staged — 경로가 있어도 막는다(2.52 로 잼: 경로를 무시하고 담긴 것 a · b · y 를 다 넣어 남의 파일을 MM 으로)
    ("ST-2 push --staged(2.52 로 잼: 담긴 것을 모두 치운다)", "git stash push --staged", BLOCK),
    ("ST-2 push --staged -- a.md(2.52 로 잼: 경로를 무시한다)", "git stash push --staged -- a.md", BLOCK),
    ("ST-2 push -S -- b.md(2.52 로 잼: 같다)", "git stash push -S -- b.md", BLOCK),
    ("ST-2 묶음 안의 S — -kS", "git stash push -kS -- a.md", BLOCK),
    ("ST-2 묶음 안의 S — -Sm x", "git stash push -Sm x -- a.md", BLOCK),
    ("ST-2 줄인 --st(stash 의 긴 옵션 가운데 s 로 시작하는 것은 --staged 뿐)", "git stash push --st -- a.md", BLOCK),
    ("ST-2 push 없이 --staged -- a.md", "git stash --staged -- a.md", BLOCK),
    ("ST-2 짝: -mS 의 S 는 글", "git stash push -mS -- a.md", PASS),
    ("ST-2 짝: -- 뒤의 -S 는 옵션이 아니다", "git stash push -- -S", PASS),
    # 3. save — 늘 막는다(경로를 받지 않는다 — 뒤의 낱말은 글이다)
    ("ST-3 save(2.52 로 잼)", "git stash save", BLOCK),
    ("ST-3 save -- a.md(2.52 로 잼: 「-- a.md」가 글이 된다)", "git stash save -- a.md", BLOCK),
    ("ST-3 save a.md(2.52 로 잼: 글)", "git stash save a.md", BLOCK),
    ("ST-3 save -u wip", "git stash save -u wip", BLOCK),
    # 4. -- 뒤 경로가 전부 · 빼기 경로뿐 · 변수 · 치환뿐 — 막는다(비어 펼쳐지면 push -- 다)
    ("ST-4 push -- .(2.52 로 잼: 전부)", "git stash push -- .", BLOCK),
    ("ST-4 push -- :/(2.52 로 잼: 전부)", "git stash push -- :/", BLOCK),
    ("ST-4 push -- *", "git stash push -- *", BLOCK),
    ("ST-4 경로 하나 + .", "git stash push -- a.md .", BLOCK),
    ("ST-4 빼기 경로뿐 ':!docs'(2.52 로 잼: ':!a.md' 는 a 만 남기고 b · z 를 치운다)", "git stash push -- ':!docs'", BLOCK),
    ("ST-4 빼기 경로뿐 — 빈칸 든 ':!my file.md'", "git stash push -- ':!my file.md'", BLOCK),
    ("ST-4 변수뿐 $FILES", "git stash push -- $FILES", BLOCK),
    ('ST-4 따옴표로 싼 변수 "$F"', 'git stash push -- "$F"', BLOCK),
    ("ST-4 치환뿐 $(…)", "git stash push -- $(git diff --name-only)", BLOCK),
    ('ST-4 따옴표로 싼 치환 "$(…)"(파워셸 5.1 은 빈 인자를 버린다 · bash 는 빈 글이면 git 이 거절 — 2.52 로 잼)',
     'git stash push -- "$(git diff --name-only)"', BLOCK),
    ("ST-4 백틱 치환뿐", "git stash push -- `git diff --name-only`", BLOCK),
    ("ST-4 파워셸 @(…) 뿐(@ 는 파워셸 방식에서만 변수 — bash 는 문법 오류)", "git stash push -- @(git diff --name-only)", (PASS, BLOCK)),
    ("ST-4 빼기 경로 + 변수(비면 빼기 경로뿐)", "git stash push -- ':!docs' $X", BLOCK),
    ("ST-4 첫 인자가 변수 $MODE(빈 값이면 맨 git stash)", "git stash $MODE", BLOCK),
    ("ST-4 첫 인자가 치환", "git stash $(echo push)", BLOCK),
    # 변수 · 치환이 든 경로는 어디에 들었든 막는다 — 경로는 글자로(2026-12-26 리뷰 뒤 · 비면 ./ · . · :/ · docs/ 가 된다)
    ("ST-4 ./$F(revA 가 진짜 셸로 잼: 비면 전부를 치움)", "git stash push -- ./$F", BLOCK),
    ("ST-4 .$F(revA 가 진짜 셸로 잼: 비면 전부를 치움)", "git stash push -- .$F", BLOCK),
    ("ST-4 :/$F(revA 가 진짜 셸로 잼: 비면 전부를 치움)", "git stash push -- :/$F", BLOCK),
    ('ST-4 "./$F"(revA 가 진짜 셸로 잼: 비면 전부를 치움)', 'git stash push -- "./$F"', BLOCK),
    ("ST-4 ./${F}(revA 가 진짜 셸로 잼: 비면 전부를 치움)", "git stash push -- ./${F}", BLOCK),
    ("ST-4 .${F:-}(revA 가 진짜 셸로 잼: 비면 전부를 치움)", "git stash push -- .${F:-}", BLOCK),
    ("ST-4 파워셸 $f='' 뒤 ./$f(revA 가 진짜 셸로 잼: 비면 전부를 치움)", "$f=''; git stash push -- ./$f", BLOCK),
    ("ST-4 파워셸 정의 안 된 ./$f(revA 가 진짜 셸로 잼: 비면 전부를 치움 — 오타 변수도 빈 값)", "git stash push -- ./$f", BLOCK),
    ('ST-4 파워셸 ".\\$f"(revA 가 진짜 셸로 잼: 비면 전부를 치움)', 'git stash push -- ".\\$f"', BLOCK),
    ("ST-4 파워셸 .$f(revA 가 진짜 셸로 잼: 비면 전부를 치움)", "git stash push -- .$f", BLOCK),
    ("ST-4 파워셸 :/$f(revA 가 진짜 셸로 잼: 비면 전부를 치움)", "git stash push -- :/$f", BLOCK),
    ("ST-4 파워셸 ./$null(revA 가 진짜 셸로 잼: 비면 전부를 치움)", "git stash push -- ./$null", BLOCK),
    ("ST-4 파워셸 .\\$($null)(revA 가 진짜 셸로 잼: 비면 전부를 치움)", "git stash push -- .\\$($null)", BLOCK),
    ("ST-4 파워셸 \"./$(Write-Output '')\"(revA 가 진짜 셸로 잼: 비면 전부를 치움)", "git stash push -- \"./$(Write-Output '')\"", BLOCK),
    ("ST-4 경로 + 변수가 든 경로 a.md ./$F(하나라도 있으면 막음 — 경로는 글자로)", "git stash push -- a.md ./$F", BLOCK),
    ("ST-4 docs/$F(비면 docs/ 전체)", "git stash push -- docs/$F", BLOCK),
    ("ST-4 경로 + 변수 a.md $X(예전 ST-8 줄 — 12-26 리뷰 뒤 막음)", "git stash push -- a.md $X", BLOCK),
    ("ST-4 push -- ''(파워셸 5.1 은 '' 를 버려 push -- · bash 는 git 이 거절 — 2.52 로 잼 · bash 방식은 빈 인자를 버리지 않는다)",
     "git stash push -- ''", (PASS, BLOCK)),
    # 5. 확실하지 않아 막는 것 — 해가 없다(막는 글이 고칠 꼴 git stash push -- <경로> 를 알려 준다)
    ("ST-5 push -m -- a.md(2.52 로 잼: -m 이 -- 를 글로 먹고 a.md 만 치운다 — -- 를 찾을 때 -m 의 값은 건너뛴다)",
     "git stash push -m -- a.md", BLOCK),
    ("ST-5 push a.md(2.52 로 잼: -- 없이도 그 파일만 — 권고 꼴은 -- <경로>)", "git stash push a.md", BLOCK),
    ("ST-5 --pathspec-from-file=list.txt(2.52 로 잼: 파일 안 경로로 한정 — 경로가 안 보인다)",
     "git stash push --pathspec-from-file=list.txt", BLOCK),
    ("ST-5 줄인 --pathspec-fr=(2.52 로 잼: git 이 받는다)", "git stash push --pathspec-fr=list.txt", BLOCK),
    # 6. 길 — git 과 stash 사이의 옵션 · 확실하지 않은 길 · 셸에 넘긴 글 · 따옴표 · 줄 잇기 · 덩이 · 주석 · 조각 · 돌려 쓰기
    ("ST-6 git -C ../wt stash", "git -C ../wt stash", BLOCK),
    ("ST-6 git -c core.quotepath=false stash -u", "git -c core.quotepath=false stash -u", BLOCK),
    ("ST-6 git --no-pager stash", "git --no-pager stash", BLOCK),
    ("ST-6 확실하지 않은 길 git $G stash", "git $G stash", BLOCK),
    ("ST-6 셸에 넘긴 글 bash -c 'git stash'", "bash -c 'git stash'", BLOCK),
    ("ST-6 따옴표로 싼 git.exe", '& "C:\\Program Files\\Git\\cmd\\git.exe" stash', BLOCK),
    ('ST-6 낱말에 붙은 빈 따옴표 git ""stash', 'git ""stash', BLOCK),
    ('ST-6 홀로 선 빈 따옴표 git stash ""(파워셸 5.1 은 빈 인자를 버려 맨 stash · bash 는 git 이 거절 — 2.52 로 잼)',
     'git stash ""', (PASS, BLOCK)),
    ("ST-6 줄 잇기 뒤의 -u", "git stash \\\n-u", BLOCK),
    ("ST-6 한 줄 덩이 else 의 맨 stash", "if (Test-Path a) { git stash list } else { git stash }", BLOCK),
    ("ST-6 주석 뒤는 경로가 아니다", "git stash # push -- a.md", BLOCK),
    ("ST-6 ; 뒤", "git stash list; git stash", BLOCK),
    ("ST-6 && 사이", "git fetch && git stash && git pull --rebase", BLOCK),
    ("ST-6 돌려 쓰기만 붙은 맨 stash", "git stash 2>&1", BLOCK),
    ("ST-6 > 파일", "git stash > out.txt", BLOCK),
    ("ST-6 -- 뒤가 돌려 쓰기뿐", "git stash push -- 2>/dev/null", BLOCK),
    ("ST-6 stash 인자 뒤의 git 낱말(옛 판처럼 뒤의 git add 를 본다)", "git stash list git add -A", BLOCK),
    # 둘째 리뷰 뒤(2026-12-26) — V1 돌려 쓰기 대상은 경로가 아니다(변수 검사는 걷은 사본에서만) · 걷어도 막히는 꼴은 그대로
    ('ST-6 V1 -- 뒤가 2>$null 뿐(걷으면 push -- — 경로가 남지 않는다)', 'git stash push -- 2>$null', BLOCK),
    ('ST-6 V1 ./$F 뒤의 2>/dev/null(걷은 사본에 ./$F 가 남는다)', 'git stash push -- ./$F 2>/dev/null', BLOCK),
    ('ST-6 V1 ./$F 에 붙은 >/dev/null(걷은 사본에 ./$F 가 남는다)', 'git stash push -- ./$F>/dev/null', BLOCK),
    # V2 Bash 도구에서 부른 powershell · pwsh 의 따옴표 글은 파워셸 방식으로도 읽는다(둘째 리뷰가 진짜 셸로 잼: 5.1 이 '' 를
    # 버리고 빈 @배열을 펼쳐 전부를 치운다 · stash@{0} 에 남의 것까지 든다)
    ('ST-6 V2 powershell.exe -Command "… push -- \'\'"', PSC + '"git stash push -- \'\'"', BLOCK),
    ('ST-6 V2 powershell.exe -Command "git stash \'\'"', PSC + '"git stash \'\'"', BLOCK),
    ('ST-6 V2 powershell.exe -Command "git stash -- \'\'"', PSC + '"git stash -- \'\'"', BLOCK),
    ('ST-6 V2 powershell.exe -Command "git stash \'\' -m x"', PSC + '"git stash \'\' -m x"', BLOCK),
    ('ST-6 V2 powershell.exe -Command \'… push -- ""\'', PSC + '\'git stash push -- ""\'', BLOCK),
    ("ST-6 V2 powershell.exe -Command '… push -- @()'", PSC + "'git stash push -- @()'", BLOCK),
    ("ST-6 V2 powershell.exe -Command '… push -- @x'", PSC + "'git stash push -- @x'", BLOCK),
    ("ST-6 V2 powershell.exe -Command '… push -- @files'", PSC + "'git stash push -- @files'", BLOCK),
    ("ST-6 V2 pwsh -Command '… @x'", "pwsh -Command 'git stash push -- @x'", BLOCK),
    ('ST-6 V2 powershell -Command "… push -- \'\'"', 'powershell -Command "git stash push -- \'\'"', BLOCK),
    # 셋째 리뷰 뒤(2026-12-26) — V2 Bash 도구 줄에 powershell · pwsh 실행기가 있으면 따옴표 글 모두와 줄 통째를 파워셸 방식으로도
    # 읽는다(셋째 리뷰가 진짜 셸로 잼: rc 0 · 전부를 치운다 — 3735412a 가 막고 13f236bb 가 연 틈). A 표준 입력으로 넘긴 글
    ('ST-6 V2-A echo "…" | powershell -Command -', "echo \"git stash push -- ''\" | powershell -NoProfile -Command -", BLOCK),
    ("ST-6 V2-A printf '…' | powershell -Command -", "printf '%s\\n' 'git stash push -- @x' | powershell -NoProfile -Command -", BLOCK),
    ("ST-6 V2-A powershell -Command - <<'EOF'", "powershell -NoProfile -Command - <<'EOF'\ngit stash push -- ''\nEOF", BLOCK),
    ("ST-6 V2-A cat <<'EOF' | powershell -Command -", "cat <<'EOF' | powershell -NoProfile -Command -\ngit stash push -- @x\nEOF", BLOCK),
    # B 따옴표 없이 넘긴 낱말(bash 가 @x · @() 를 글자로 넘기면 5.1 이 빈 @배열로 펼친다)
    ("ST-6 V2-B powershell -Command git stash push -- @x", "powershell -NoProfile -Command git stash push -- @x", BLOCK),
    ("ST-6 V2-B powershell -Command git stash push -- '@()'", "powershell -NoProfile -Command git stash push -- '@()'", BLOCK),
    ("ST-6 V2-B bash -c 'powershell -c …'", "bash -c 'powershell -c git stash push -- @x'", BLOCK),
    # V1 따옴표 안의 > < 와 넘긴 \> · `> 는 돌려 쓰기가 아니다 — 걷지 않는다(셋째 리뷰가 진짜 셸로 잼: "a>$F" 는 F=/.. 이면 전부)
    ('ST-6 V1 따옴표 안의 > — "a>$F"', 'git stash push -- "a>$F"', BLOCK),
    ("ST-6 V1 따옴표로 싼 '>' 뒤의 $F", "git stash push -- a.md '>' $F", BLOCK),
    ('ST-6 V1 따옴표로 싼 ">" 뒤의 $F', 'git stash push -- a.md ">" $F', BLOCK),
    ("ST-6 V1 bash 의 넘긴 \\> 뒤의 $F", "git stash push -- a.md \\> $F", BLOCK),
    ("ST-6 V1 파워셸의 넘긴 `> 뒤의 $F(bash 에서는 닫히지 않은 백틱 — 셸이 거절한다)", "git stash push -- a.md `> $F", (PASS, BLOCK)),
    # D bash 의 이름 붙인 fd 는 돌려 쓰기다(셋째 리뷰가 진짜 셸로 잼: git 에는 인자가 가지 않아 전부를 치운다)
    ("ST-6 D git stash {fd}>x", "git stash {fd}>x", BLOCK),
    ("ST-6 D push -- {fd}>x", "git stash push -- {fd}>x", BLOCK),
    # 7. 치우지 않는 하위 명령 — 지나간다(pop · apply 는 경로를 준 push 의 짝이다)
    ("ST-7 list", "git stash list", PASS),
    ("ST-7 list --stat", "git stash list --stat", PASS),
    ("ST-7 show -p stash@{0}", "git stash show -p stash@{0}", PASS),
    ("ST-7 pop(2.52 로 잼: 경로를 준 push 뒤 — a.md 가 돌아오고 남이 담아 둔 b.md 는 그대로)", "git stash pop", PASS),
    ("ST-7 pop stash@{1}", "git stash pop stash@{1}", PASS),
    ("ST-7 pop 'stash@{1}'(따옴표 — 파워셸 5.1 에서 깨지지 않는 꼴 · 12-27)", "git stash pop 'stash@{1}'", PASS),
    ("ST-7 보기 글 pop 'stash@{n}'(WHY_STASH 의 꼴 · 12-27)", "git stash pop 'stash@{n}'", PASS),
    ("ST-7 apply --index", "git stash apply --index", PASS),
    ("ST-7 drop stash@{0}", "git stash drop stash@{0}", PASS),
    ("ST-7 clear", "git stash clear", PASS),
    ("ST-7 branch tmp", "git stash branch tmp", PASS),
    ("ST-7 create(2.52 로 잼: 작업 트리 · refs 그대로)", "git stash create", PASS),
    ("ST-7 store -m x abc123", "git stash store -m x abc123", PASS),
    ("ST-7 export --print(2.52 로 잼: 치우지 않는다)", "git stash export --print", PASS),
    ("ST-7 import abc123(2.52 로 잼: 치우지 않는다)", "git stash import abc123", PASS),
    # 8. 경로를 준 push — 지나간다(2.52 로 잼: 남의 것은 그대로)
    ("ST-8 push -- a.js(2.52 로 잼)", "git stash push -- a.js", PASS),
    ("ST-8 git stash -- a.js(2.52 로 잼)", "git stash -- a.js", PASS),
    ('ST-8 push -m "x y" -- a.js', 'git stash push -m "x y" -- a.js', PASS),
    ("ST-8 push -u -- d.md(2.52 로 잼)", "git stash push -u -- d.md", PASS),
    ("ST-8 push -a -- d.md(2.52 로 잼)", "git stash push -a -- d.md", PASS),
    ("ST-8 push -k -q -- a.md", "git stash push -k -q -- a.md", PASS),
    ("ST-8 -km x -- a.md(2.52 로 잼: 묶음 끝 m 의 값)", "git stash push -km x -- a.md", PASS),
    ("ST-8 -kmx -- a.md(2.52 로 잼: 붙여 쓴 값)", "git stash push -kmx -- a.md", PASS),
    ("ST-8 --mess x -- a.md(2.52 로 잼: 줄인 --message)", "git stash --mess x -- a.md", PASS),
    ("ST-8 push -p -- a.md(2.52 로 잼: stdin 이 없으면 아무것도 안 한다)", "git stash push -p -- a.md", PASS),
    ("ST-8 push -- a.md ':!b.md'(2.52 로 잼)", "git stash push -- a.md ':!b.md'", PASS),
    ("ST-8 push -- docs/", "git stash push -- docs/", PASS),
    ("ST-8 push -- :/a.md(2.52 로 잼)", "git stash push -- :/a.md", PASS),
    ("ST-8 push -- 'a*'(2.52 로 잼: 맞는 a.md 만)", "git stash push -- 'a*'", PASS),
    ('ST-8 빈칸 든 경로 "my file.md"', 'git stash push -- "my file.md"', PASS),
    ("ST-8 빈 따옴표는 변수가 아니다 '' -- a.js(bash 는 git 이 빈 첫 인자로 거절 · 파워셸 5.1 은 버려 -- a.js 로 한정)",
     "git stash '' -- a.js", PASS),
    ("ST-8 bash 의 -m '' -- a.md(revA 로 잼: a.md 만 · 파워셸 5.1 은 '' 를 버려 -m 이 -- 를 먹는다 — 해 없이 막음)",
     "git stash push -m '' -- a.md", (PASS, BLOCK)),
    ('ST-8 bash 의 -m "" -- a.md(같다)', 'git stash push -m "" -- a.md', (PASS, BLOCK)),
    ("ST-8 bash 의 @files 는 글자 그대로의 경로(파워셸은 @배열 — 비면 push --)", "git stash -- @files", (PASS, BLOCK)),
    ("ST-8 가운데 든 @ 는 글자(file@2x.png)", "git stash push -- file@2x.png", PASS),
    ("ST-8 경로 뒤 돌려 쓰기", "git stash push -- a.md 2>&1", PASS),
    ("ST-8 git -C ../wt stash push -- a.md", "git -C ../wt stash push -- a.md", PASS),
    ("ST-8 내 것만 치우고 받기 — 번호 없는 pop 도 지나간다(권하는 꼴은 아래 줄 · 12-27)", "git stash push -- a.md && git pull --rebase && git stash pop", PASS),
    ("ST-8 내 worktree 에서 치우고 받기(권하는 꼴 — 이름을 달고 번호를 짚은 pop · 12-27)",
     "git stash push -m mine -- a.md && git pull --rebase && git stash pop 'stash@{0}'", PASS),
    ("ST-8 부딪친 pop 을 푼 뒤 UU 지우기(git restore --staged -- a.md · 12-27)", "git restore --staged -- a.md", PASS),
    ("ST-8 보기 글 <내 경로>(낱말 둘 — 셸에서는 문법 오류다)", "git stash push -- <내 경로>", PASS),
    # 둘째 리뷰 뒤(2026-12-26) — V1 돌려 쓰기 대상의 변수는 경로가 아니다(둘째 리뷰가 진짜 셸로 잼: 모두 rc 0 · a.md 만 치운다)
    ('ST-8 V1 파워셸 2>$null', 'git stash push -- a.md 2>$null', PASS),
    ('ST-8 V1 파워셸 > $null', 'git stash push -- a.md > $null', PASS),
    ('ST-8 V1 파워셸 *> $null(bash 에서는 * 가 글로브라 막음)', 'git stash push -- a.md *> $null', (BLOCK, PASS)),
    ('ST-8 V1 파워셸 2> $null', 'git stash push -- a.md 2> $null', PASS),
    ('ST-8 V1 파워셸 > $out', "$out='out.txt'; git stash push -- a.md > $out", PASS),
    ('ST-8 V1 파워셸 $null = … 2>$null', '$null = git stash push -- a.md 2>$null', PASS),
    ('ST-8 V1 파워셸 2>&1 >$null', 'git stash push -- a.md 2>&1 >$null', PASS),
    ('ST-8 V1 bash > "$LOG"', 'LOG=out.txt; git stash push -- a.md > "$LOG"', PASS),
    ('ST-8 V1 bash > "$LOG" 2>&1', 'LOG=out.txt; git stash push -- a.md > "$LOG" 2>&1', PASS),
    ('ST-8 V1 bash 2>"$ERR"', 'ERR=err.txt; git stash push -- a.md 2>"$ERR"', PASS),
    ('ST-8 V1 bash &>"$LOG"', 'LOG=out.txt; git stash push -- a.md &>"$LOG"', PASS),
    ('ST-8 V1 bash >> $LOG', 'git stash push -- a.md >> $LOG', PASS),
    ('ST-8 V1 Bash 도구의 powershell.exe -Command "… 2>`$null"', 'powershell.exe -Command "git stash push -- a.md 2>`$null"', PASS),
    ('ST-8 V2 Bash 도구의 powershell -Command "… push -- a.md"', 'powershell -NoProfile -Command "git stash push -- a.md"', PASS),
    ('ST-8 V2 Bash 도구의 powershell -Command "git stash list"', 'powershell -NoProfile -Command "git stash list"', PASS),
    ('ST-8 V2 Bash 도구의 powershell -Command "git status --short"', 'powershell -NoProfile -Command "git status --short"', PASS),
    # 셋째 리뷰 뒤(2026-12-26) — 흔한 Bash 도구 파워셸 꼴은 줄 통째를 파워셸 방식으로 읽어도 지나간다 · D 경로 뒤의 {fd}>x
    ('ST-8 V2 흔한 꼴 powershell.exe -Command "Get-ChildItem -Name"', 'powershell.exe -NoProfile -Command "Get-ChildItem -Name"', PASS),
    ('ST-8 V2 흔한 꼴 powershell -c "git status --short"', 'powershell -c "git status --short"', PASS),
    ('ST-8 V2 흔한 꼴 경로를 적은 커밋 && powershell -Command "Get-Date"',
     'git commit -F msg.txt -- a.md && powershell -NoProfile -Command "Get-Date"', PASS),
    ('ST-8 V2 흔한 꼴 powershell -Command "git log --oneline -3"', 'powershell -NoProfile -Command "git log --oneline -3"', PASS),
    ("ST-8 D push -- a.md {fd}>x(셋째 리뷰가 잼: a.md 만)", "git stash push -- a.md {fd}>x", PASS),
    # 9. git 이 거절하는 꼴 — 지나간다(하위 명령 이름은 줄여 쓸 수 없다) · stash@{0} 은 하위 명령 낱말이 아니다
    ("ST-9 git stash a.md(2.52 로 잼: git 이 거절 — 「unexpected token」)", "git stash a.md", PASS),
    ("ST-9 git stash li(2.52 로 잼: git 이 거절)", "git stash li", PASS),
    ("ST-9 bash 의 @args 는 그 밖의 낱말(git 이 거절 · 파워셸은 @배열 — 비면 맨 stash)", "git stash @args", (PASS, BLOCK)),
    ("ST-9 git $G show stash@{0}(확실하지 않은 길에서도 stash@{0} 은 하위 명령이 아니다)", "git $G show stash@{0}", PASS),
    # 10. 글자뿐 — 지나간다
    ("ST-10 echo", 'echo "git stash 는 쓰지 않는다"', PASS),
    ("ST-10 grep", 'grep -n "git stash" docs', PASS),
    ("ST-10 커밋 글", 'git commit -m "docs: git stash 막음" -- a.md', PASS),
    ("ST-10 git log --grep=stash", "git log --grep=stash", PASS),
    ("ST-10 파일 이름 stash.md", "git add stash.md", PASS),
    ("ST-10 git diff stash@{0} -- a.md", "git diff stash@{0} -- a.md", PASS),
    ("ST-10 경로 이름 stash", "git log -- stash", PASS),
    ("ST-10 git reflog show stash", "git reflog show stash", PASS),
    ("ST-10 주석", "git status  # git stash 는 쓰지 않는다", PASS),
    ("ST-10 V2 다른 따옴표 글 안의 powershell 낱말은 실행기가 아니다(셋째 리뷰 · 파워셸 도구는 글 안의 -m '' 를 ST-8 처럼 막는다)",
     "git commit -m \"fix: powershell 글\" -m \"보기: git stash push -m '' -- a.md\" -- a.js && bash x.sh", (PASS, BLOCK)),
]

# git add · stage 의 경로에 든 변수 · 치환(2026-12-27 친구 결정 — stash 와 같은 규칙 · 경로는 글자로 · 훅 머리 주석 2)
ADDVAR = [
    # AV-1 비면 전부가 되는 꼴(./$F 는 비면 ./ — 남의 고침까지 담는다 · 12-26 리뷰가 진짜 셸로 잼)
    ("AV-1 ./$F(비면 ./)", "git add ./$F", BLOCK),
    ("AV-1 .$F(비면 .)", "git add .$F", BLOCK),
    ("AV-1 :/$F(비면 :/ — 저장소 전부)", "git add :/$F", BLOCK),
    ("AV-1 ./${F}", "git add ./${F}", BLOCK),
    ("AV-1 .${F:-}", "git add .${F:-}", BLOCK),
    ("AV-1 docs/$F(비면 docs/ 전체)", "git add docs/$F", BLOCK),
    ("AV-1 -- 뒤 ./$F", "git add -- ./$F", BLOCK),
    ('AV-1 따옴표로 싼 "./$F"', 'git add "./$F"', BLOCK),
    ('AV-1 따옴표로 싼 "$F"(비면 git 이 거절하지만 — 경로는 글자로)', 'git add -- "$F"', BLOCK),
    ("AV-1 경로 + 변수가 든 경로 a.md ./$F(하나라도 있으면)", "git add -- a.md ./$F", BLOCK),
    ("AV-1 변수뿐 $FILES", "git add $FILES", BLOCK),
    ("AV-1 빼기 경로 + 변수(비면 빼기 경로뿐)", "git add ':!docs' $X", BLOCK),
    ('AV-1 bash 배열 "${files[@]}"', 'git add -- "${files[@]}"', BLOCK),
    ("AV-1 git stage ./$F", "git stage ./$F", BLOCK),
    # AV-2 펼치면 전부가 되는 꼴 — 치환(예전 [한계] 셋 · V2-2 한 줄)
    ("AV-2 $(pwd)(예전 [한계])", "git add $(pwd)", BLOCK),
    ('AV-2 따옴표로 싼 "$(pwd)"(따옴표 글의 변수 표시 — ADD_LETTERS)', 'git add "$(pwd)"', BLOCK),
    ('AV-2 "$PWD"(예전 [한계])', 'git add "$PWD"', BLOCK),
    ("AV-2 $(git diff --name-only)(= -u · 예전 [한계])", "git add $(git diff --name-only)", BLOCK),
    ("AV-2 -- 뒤 $(git diff --name-only)", "git add -- $(git diff --name-only)", BLOCK),
    ('AV-2 "$(git rev-parse --show-toplevel)"(저장소 뿌리)', 'git add "$(git rev-parse --show-toplevel)"', BLOCK),
    ("AV-2 ./$(basename $f)(예전 V2-2 통과 줄)", "git add ./$(basename $f)", BLOCK),
    ('AV-2 "./$(basename "$f")"(따옴표 안 치환 · 안쪽 따옴표)', 'git add "./$(basename "$f")"', BLOCK),
    ("AV-2 백틱 치환", "git add `git diff --name-only`", BLOCK),
    # AV-3 bash 의 $'…' · $"…"(예전 [한계] 틈3 — $ 가 든 경로라 막힌다)
    ("AV-3 bash 의 $'-A'", "git add $'-A'", BLOCK),
    ("AV-3 bash 의 $'\\055A'(8진수로 쓴 -)", "git add $'\\055A'", BLOCK),
    ('AV-3 bash 의 $"-A"', 'git add $"-A"', BLOCK),
    # AV-4 파워셸
    ("AV-4 파워셸 $f='' 뒤 ./$f", "$f=''; git add ./$f", BLOCK),
    ("AV-4 파워셸 ./$null", "git add ./$null", BLOCK),
    ("AV-4 파워셸 .\\$($null)", "git add .\\$($null)", BLOCK),
    ("AV-4 파워셸 ForEach-Object 의 $_(= -u)", "git diff --name-only | ForEach-Object { git add $_ }", BLOCK),
    ("AV-4 파워셸 덩이에 넘긴 $args(예전 K3 [한계] — else -A 가 넘어간다)", "& { git add $args } else -A", BLOCK),
    ("AV-4 파워셸 @배열(bash 의 @files 는 글자)", "git add @files", (PASS, BLOCK)),
    ("AV-4 파워셸 @(…)(bash 에서는 글자)", "git add @(git diff --name-only)", (PASS, BLOCK)),
    # AV-5 길 — 돌려 쓰기 · git 과 add 사이 옵션 · 셸에 넘긴 글 · 주석 · 조각 · 따옴표를 끼운 add
    ("AV-5 ./$F 뒤의 2>/dev/null(걷은 사본에 ./$F 가 남는다)", "git add -v -- ./$F 2>/dev/null", BLOCK),
    ("AV-5 ./$F 에 붙은 >/dev/null", "git add -- ./$F>/dev/null", BLOCK),
    ('AV-5 git -C "$W" 뒤의 ./$F', 'git -C "$W" add ./$F', BLOCK),
    ("AV-5 bash -c 로 넘긴 글", "bash -c 'git add ./$F'", BLOCK),
    ("AV-5 주석 앞", "git add -- ./$F # 주석", BLOCK),
    ("AV-5 ; 뒤 조각", "echo x; git add ./$F", BLOCK),
    ("AV-5 && 앞 조각", "git add ./$F && git commit -m x -- a.md", BLOCK),
    ('AV-5 낱말 가운데 빈 따옴표 a""dd', 'git a""dd ./$F', BLOCK),
    ('AV-5 따옴표로 싼 "add"', 'git "add" ./$F', BLOCK),
    ("AV-5 --chmod 뒤", "git add --chmod=+x $F", BLOCK),
    # AV-6 해 없이 막히는 꼴(경로는 글자로 — 막는 글이 고칠 꼴을 알려 준다)
    ('AV-6 비지 않는 변수 "$DIR/a.md"', 'git add -f -- "$DIR/a.md"', BLOCK),
    ("AV-6 홑따옴표 안의 $(글자다)", "git add 'a$b.md'", BLOCK),
    ('AV-6 빈칸이 든 따옴표 글 "$F b"(비어도 " b" 한 낱말 — 전부가 아니다)', 'git add "$F b"', BLOCK),
    ('AV-6 for 되풀이의 "$f"', 'for f in a.md b.md; do git add -- "$f"; done', BLOCK),
    ("AV-6 파워셸 커밋 글 안의 `$F(따옴표 안 글을 명령으로도 읽는다 — 홑따옴표 · here-string · -F 로 · 예전부터 막힘)",
     'git commit -q -m "x: git add ./`$F 막기" -- a.md', BLOCK),
    ("AV-6 파워셸 @ 로 시작하는 파일 이름(bash 에서는 글자)", "git add -- @types.d.ts", (PASS, BLOCK)),
    ('AV-6 셸 함수의 "$1"(예전 R2 통과 줄)', 'foo() { git add -- "$1"; }; foo a.js', BLOCK),
    ('AV-6 치환 뒤의 "$x"(예전 V2-1 통과 줄)', 'x="$(git status --short "a b")"; git add -- "$x"', BLOCK),
    # AV-7 지나가는 꼴 — 돌려 쓰기 대상 · git 의 -C 값 · 다른 명령의 변수 · 커밋 글 · 글자로 적은 경로
    ("AV-7 경로를 글자로", "git add -- a.md", PASS),
    ("AV-7 git stage 도", "git stage -- a.md", PASS),
    ("AV-7 파워셸 2>$null(돌려 쓰기 대상은 경로가 아니다)", "git add -- a.md 2>$null", PASS),
    ("AV-7 파워셸 > $null", "git add -- a.md > $null", PASS),
    ("AV-7 파워셸 2>&1 >$null", "git add -- a.md 2>&1 >$null", PASS),
    ("AV-7 파워셸 $null = … 2>$null", "$null = git add -- a.md 2>$null", PASS),
    ("AV-7 bash >> $LOG", "git add -- a.md >> $LOG", PASS),
    ('AV-7 bash 2>"$ERR"', 'git add -- a.md 2>"$ERR"', PASS),
    ('AV-7 bash > "$LOG" 2>&1', 'git add -- a.md > "$LOG" 2>&1', PASS),
    ('AV-7 git -C "$W" 값', 'git -C "$W" add -- a.md', PASS),
    ("AV-7 git -C $W 값", "git -C $W add -- a.md", PASS),
    ('AV-7 cd "$W" 뒤', 'cd "$W" && git add -- a.md', PASS),
    ("AV-7 변수에 넣기만 하고 경로는 글자로", "F=a.md; git add -- a.md", PASS),
    ("AV-7 파워셸 변수에 넣기만", "$f = 'a.md'; git add -- a.md", PASS),
    ('AV-7 다음 명령의 변수(echo "$X")', 'git add -- a.md && echo "$X"', PASS),
    ("AV-7 커밋 글의 변수", 'git add -- a.md; git commit -m "fix: $X 고침" -- a.md', PASS),
    ("AV-7 커밋 글의 치환", 'git add -- a.md && git commit -m "a $(date) b" -- a.md', PASS),
    ("AV-7 heredoc 커밋 글의 변수", "git add -- a.md && git commit -m \"$(cat <<'EOF'\n고침 $X\nEOF\n)\" -- a.md", PASS),
    ("AV-7 커밋 -F 값의 변수", 'git add -- a.md && git commit -F "$TMP/msg.txt" -- a.md', PASS),
    ("AV-7 bash 커밋 글이 이 규칙을 적음(넘긴 \\$)", 'git commit -m "docs: git add ./\\$F 막음" -- a.md', PASS),
    ("AV-7 홑따옴표 커밋 글이 이 규칙을 적음", "git commit -m 'docs: git add ./$F 막음' -- a.md", PASS),
    ("AV-7 빈칸이 든 파일 이름", 'git add -- "a b.md"', PASS),
    ("AV-7 파워셸 다음 명령의 변수", 'git add -- a.md; Write-Host "added $n"', PASS),
    ("AV-7 bash 의 낱말 가운데 @ 는 글자(file@2x.png)", "git add -- file@2x.png", PASS),
    ("AV-7 치환 안의 add(경로는 글자)", 'echo "$(git add -- a.md)"', PASS),
    ("AV-7 push 의 변수(add 가 아니다)", 'git add -- a.md; git push origin "$B"', PASS),
    # AV-8 예전 셸 읽기 틈 가운데 add 쪽 — 백틱이 든 경로라 함께 막힌다(12-26 에 적어만 두기로 한 틈 · bash 에서는 닫히지 않은 백틱
    # 치환이라 문법 오류 — 해 없음 · commit · rebase · stash 쪽과 bash 역빗금 꼴 git add \. 은 그대로 — [한계])
    ("AV-8 파워셸 백틱으로 넘긴 점(진짜는 git add .)", "git add `.", BLOCK),
    ("AV-8 파워셸 백틱으로 넘긴 : — `:/(진짜는 git add :/)", "git add `:/", BLOCK),
    ('AV-8 파워셸 넘긴 큰따옴표 `"-A`"(5.1 이 따옴표째 넘기고 git 이 벗긴다)', 'git add `"-A`"', BLOCK),
    ('AV-8 파워셸 큰따옴표 글 안의 `"-A`"', 'git add "`"-A`""', BLOCK),
    # AV-9 파워셸 괄호 식 경로 — 치환이다(5.1 로 잼: (git diff --name-only) 는 -u · (pwd) 는 전부 · 검증 RS-1 · RS-2 · D1).
    # bash 에서는 인자 자리의 ( 가 문법 오류라 지나간다
    ("AV-9 파워셸 (git diff --name-only)", "git add (git diff --name-only)", (PASS, BLOCK)),
    ("AV-9 파워셸 (pwd)", "git add (pwd)", (PASS, BLOCK)),
    ("AV-9 파워셸 -- (pwd)", "git add -- (pwd)", (PASS, BLOCK)),
    ("AV-9 파워셸 글자 경로 뒤의 (pwd)", "git add a.md (pwd)", (PASS, BLOCK)),
    ("AV-9 파워셸 stage", "git stage (git diff --name-only)", (PASS, BLOCK)),
    ("AV-9 파워셸 돌려 쓰기가 붙은 괄호 식", "git add (git diff --name-only) 2>$null", (PASS, BLOCK)),
    ("AV-9 파워셸 덩이 안", "if ($true) { git add (git diff --name-only) }", (PASS, BLOCK)),
    ("AV-9 파워셸 bump 뒤 꼴(글자 경로 + 좁힌 괄호 식)",
     "git add -- index.html sw.js (git diff --name-only -- 'js/*.js' 'admin*.html')", (PASS, BLOCK)),
    ("AV-9 파워셸 괄호 안 글자 ('.')", "git add ('.')", (PASS, BLOCK)),
    ("AV-9 파워셸 괄호 안 ([char]46)", "git add ([char]46)", (PASS, BLOCK)),
    ("AV-9 파워셸 (Get-ChildItem *.js)(예전 대조 줄 X-i)", "git add (Get-ChildItem *.js)", (PASS, BLOCK)),
    ("AV-9 파워셸 \\ 뒤의 괄호 식(파워셸에서 \\ 는 넘김 글자가 아니다)", "git add \\(pwd)", (PASS, BLOCK)),
    ("AV-9 파워셸 stash 글자 경로 뒤의 (pwd)", "git stash push -- a.md (pwd)", (PASS, BLOCK)),
    ("AV-9 파워셸 괄호 안의 | (조각이 끊겨 닫히지 않은 괄호 식)", "git add (git status -s | % Substring 3)", (PASS, BLOCK)),
    ("AV-9 막음(해 없음): 파워셸 a.md,(pwd) — 5.1 은 쉼표째 한 인자로 넘겨 git 이 거절한다(둘째 검증 DT-4 · 위험한 꼴 ,(pwd) 은 AV-16)",
     "git add a.md,(pwd)", (PASS, BLOCK)),
    ("AV-9 Bash 도구의 파워셸 실행기", 'powershell -NoProfile -Command "git add (git diff --name-only)"', BLOCK),
    ("AV-9 지나감: 홑따옴표 안 괄호(글자)", "git add 'docs/(group)/a.md'", PASS),
    ("AV-9 지나감: 큰따옴표 안 괄호(글자)", 'git add "docs/(group)/a.md"', PASS),
    ("AV-9 지나감: 명령을 싼 괄호", "(git add -- a.md)", PASS),
    ("AV-9 지나감: if 조건의 괄호", "if (Test-Path a.md) { git add -- a.md }", PASS),
    ("AV-9 지나감: commit 의 괄호 식 커밋 글", "git commit -m (Get-Content m.txt) -- a.md", PASS),
    ("AV-9 지나감: 뒤의 | Out-Null", "git add -- a.md | Out-Null", PASS),
    ("AV-9 지나감: 명령을 싼 괄호 뒤의 |", "(git add -- a.md) | Out-Null", PASS),
    # 낱말 가운데의 괄호는 글이다(한글 글은 괄호를 낱말에 붙여 쓴다) — 접기만 한다
    ("AV-9 지나감: heredoc 글의 「담기(변수 없음)」", "cat > a.md <<'EOF'\n- git add 로 담기(변수 없음)\nEOF", PASS),
    ("AV-9 지나감: here-string 글의 「이름으로(변수 없이)」", "@'\n- git add 는 파일 이름으로(변수 없이)\n'@ | Set-Content a.md", PASS),
    # AV-10 옵션 이름 자리의 변수 — --$X 는 --all · --update 일 수 있다(진짜 bash 로 잼 · 검증 R2). stash 의 --$X · -$X 는
    # --staged · -S 일 수 있다(경로를 무시한다). 값 자리(--chmod=$M · -m"$MSG")는 아니다
    ("AV-10 --$X", "git add --$X", BLOCK),
    ('AV-10 --"$X"', 'git add --"$X"', BLOCK),
    ("AV-10 --$(echo all)", "git add --$(echo all)", BLOCK),
    ('AV-10 "--$MODE"', 'git add "--$MODE"', BLOCK),
    ("AV-10 경로 앞의 --$X", "git add -v --$X a.md", BLOCK),
    ("AV-10 stash --$X", "git stash push --$X -- a.md", BLOCK),
    ("AV-10 stash -$X", "git stash push -$X -- a.md", BLOCK),
    ("AV-10 지나감: --chmod=+x", "git add --chmod=+x -- a.sh", PASS),
    ("AV-10 지나감: 값 자리의 변수 --chmod=$M", "git add --chmod=$M -- a.sh", PASS),
    ('AV-10 지나감: stash 붙여 쓴 -m"$MSG"', 'git stash push -m"$MSG" -- a.md', PASS),
    ('AV-10 지나감: stash --message="$M"', 'git stash push --message="$M" -- a.md', PASS),
    ('AV-10 지나감: stash 묶음 끝 m 의 값', 'git stash push -km "$M" -- a.md', PASS),
    # AV-11 글에 적은 인라인 코드 — 백틱에서 끊지 않는다: `git add` 바로 뒤에서 닫는 인라인 코드(`git add`는)는 v1 처럼 해 없이
    # 막힌다(닫는 백틱에서 끊던 판은 12-27 둘째 · 셋째 검증이 거듭 우회 길을 찾아 걷었다 — AV-15 · AV-17). 기본 커밋 꼴
    # -m "$(cat <<'EOF' …)" · -F 파일 · 파워셸 -m @'…'@ 과 닫는 백틱 앞이 경로인 꼴은 지나간다. git 뒤에서 여는 백틱은 치환이다
    ("AV-11 heredoc 의 `git add`는 — 해 없이 막힘(v1 처럼)", "cat > a.md <<'EOF'\n- `git add`는 파일 이름으로만.\nEOF", BLOCK),
    ("AV-11 heredoc 의 `git stage`를 — 해 없이 막힘(v1 처럼)", "cat > a.md <<'EOF'\n`git stage`를 쓰지 않는다\nEOF", BLOCK),
    ("AV-11 커밋 글 heredoc(-F -) — 해 없이 막힘(v1 처럼)", "git commit -F - -- a.md <<'EOF'\ndocs: `git add`는 경로로\nEOF", BLOCK),
    ("AV-11 파워셸 here-string — 해 없이 막힘(v1 처럼)", "@'\n- `git add`는 파일 이름으로만.\n'@ | Set-Content a.md", BLOCK),
    ("AV-11 한 줄에 인라인 코드 둘 — 해 없이 막힘(v1 처럼)", "cat > p.md <<'EOF'\n담기: `git add -- a.md` · 확인: `git diff --cached`\nEOF", BLOCK),
    ("AV-11 인라인 코드 둘(꺾쇠 · 화살표) — 해 없이 막힘(v1 처럼)", "cat > p.md <<'EOF'\n- `git add -- <파일>` → `git commit -F <msg> -- <파일>`\nEOF", BLOCK),
    ("AV-11 홑따옴표 echo 글 — 해 없이 막힘(v1 처럼)", "echo '`git add -- a.md` · `git status`'", BLOCK),
    ("AV-11 앞의 인라인 코드 뒤의 `git add`는 — 해 없이 막힘(v1 처럼)", "cat > a.md <<'EOF'\n`git status` 다음 `git add`는 파일로\nEOF", BLOCK),
    ("AV-11 큰따옴표 커밋 글 — 해 없이 막힘(v1 처럼)", 'git commit -m "docs: `git add`는 경로로" -- a.md', BLOCK),
    ("AV-11 bash 치환 뒤의 $X(echo 의 인자 — 끝까지 읽어 add 의 경로로 본다 · 해 없이 막힘)",
     "echo `git add a.md` $X", BLOCK),
    ("AV-11 막음: git 뒤에서 여는 백틱(치환의 결과가 경로)", "git add `pwd`", BLOCK),
    ("AV-11 막음: 치환 안의 -A", "echo `git add -A`", BLOCK),
    ("AV-11 막음: 치환 안의 ./$F", "x=`git add ./$F`", BLOCK),
    ("AV-11 막음: 치환 안에 넘긴 백틱 치환", "echo `git add \\`pwd\\``", BLOCK),
    ("AV-11 막음: 닫는 백틱 뒤의 둘째 git", "echo `git add -- a.md` git add -A", BLOCK),
    ("AV-11 막음: 따옴표 없는 heredoc 의 치환(진짜로 돈다)", "cat <<EOF\n`git add -A`\nEOF", BLOCK),
    ("AV-11 막음: 인라인 코드 안의 위험 꼴", "cat > a.md <<'EOF'\n`git -C x add -A`\nEOF", BLOCK),
    ("AV-11 지나감: 기본 커밋 꼴의 인라인 코드(커밋 글 heredoc 은 가린다)",
     "git commit -m \"$(cat <<'EOF'\ndocs: `git add`는 경로로\nEOF\n)\" -- a.md", PASS),
    ("AV-11 지나감: 파워셸 here-string 커밋 글의 인라인 코드", "git commit -m @'\ndocs: `git add`는 경로로\n'@ -- a.md", PASS),
    ("AV-11 지나감: 닫는 백틱 앞이 경로인 인라인 코드", "cat > a.md <<'EOF'\n- `git add -- a.md` 로 담기\nEOF", PASS),
    ("AV-11 지나감: 백틱 없이 적은 글", "cat > a.md <<'EOF'\n- git add 는 파일 이름으로만.\nEOF", PASS),
    # AV-12 주석 — 따옴표가 든 주석은 _no_comments 가 걷지 않는다. 주석 글의 $ 는 24604ed3 처럼 막는다(해 없음 — 검증 R5 를
    # 「변수는 주석에서 자른 사본에서만」으로 고쳤다가 AV-14 꼴을 놓쳐 되돌렸다). bash 의 <# 는 문법 오류(돌려 쓰기 뒤가 주석)라
    # 아무것도 돌지 않는다 · 파워셸은 닫힌 <# … #> 를 걷은 사본도 본다(그 뒤의 $F 는 진짜 인자 — 24604ed3 은 지나갔다)
    ("AV-12 막음(해 없음): 주석 글의 $HOME", "git add -- a.md # it's $HOME", BLOCK),
    ("AV-12 막음(해 없음): 주석 글의 $PATH", "git add -- a.md  # don't forget $PATH", BLOCK),
    ("AV-12 막음(해 없음): 주석 글의 백틱", "git add -- a.md # see `x`", BLOCK),
    ("AV-12 지나감: 따옴표 없는 주석은 _no_comments 가 걷는다", "git add -- a.md # see $HOME", PASS),
    ("AV-12 막음: 주석 앞의 $F", "git add $F # note", BLOCK),
    ("AV-12 막음: 주석 글의 -A(예전대로 — 주석인지 모르면 막는다 · -- 뒤라면 글자 경로다)", "git add a.md # it's -A", BLOCK),
    ("AV-12 파워셸 닫힌 덩이 주석 뒤의 $F(bash 는 문법 오류)", "git add -- a.md <# c #> $F", (PASS, BLOCK)),
    # AV-14 주석 첫머리처럼 보이지만 주석이 아닌 # — 따옴표를 벗긴 글 · 빈 따옴표를 지운 글 · 이은 줄에서는 이 # 들이 빈칸 뒤에
    # 온다. 변수 검사를 주석에서 자른 사본에서만 하던 고침은 뒤의 ./$F 를 놓쳤다(12-27 고친 뒤 대조가 찾음 · 24604ed3 은 막았다)
    ('AV-14 막음: 큰따옴표 안의 # 뒤 ./$F', 'git add "#" ./$F', BLOCK),
    ("AV-14 막음: 홑따옴표 안의 # 뒤 $(pwd)", "git add '#' $(pwd)", BLOCK),
    ("AV-14 막음: 넘긴 빈칸 뒤의 #(bash 는 한 낱말 「x #y」)", "git add x\\ #y ./$F", BLOCK),
    ('AV-14 막음: 빈칸이 든 따옴표 안의 #', 'git add "x # y" ./$F', BLOCK),
    ("AV-14 막음: 파워셸 백틱으로 넘긴 빈칸 뒤의 #", "git add x` #y ./$F", BLOCK),
    ('AV-14 막음: 파워셸 따옴표 안의 <# 는 덩이 주석이 아니다', 'git add "<#" ./$F "#>"', BLOCK),
    ('AV-14 막음: stage · 큰따옴표 안의 # 뒤 "$PWD"', 'git stage "#" "$PWD"', BLOCK),
    ('AV-14 지나감: 따옴표 경로 뒤 주석 — # 뒤에 따옴표가 없으면 _no_comments 가 걷는다', 'git add -- "a b.md" # $X', PASS),
    ('AV-14 막음: 빈 따옴표 뒤의 #(bash 는 낱말 「#x」)', 'git add ""#x ./$F', BLOCK),
    ("AV-14 막음: 줄 잇기 뒤의 #(bash 는 한 낱말 「a#x」)", "git add a\\\n#x ./$F", BLOCK),
    ("AV-14 파워셸: 따옴표가 든 덩이 주석 뒤의 $F(bash 는 문법 오류)", "git add -- a.md <# it's #> $F", (PASS, BLOCK)),
    ('AV-14 막음(해 없음): 주석 안의 따옴표 · 괄호 뒤 $', 'git add -- a.md # "$X" (x)', BLOCK),
    # AV-13 곁에서 — add 낱말이 든 줄은 접은 따옴표 글에 변수 표시($"_")를 남긴다. -c 의 「낱말 가운데서 열린 따옴표」 앞머리는
    # 그 $ 를 떼고 읽는다(떼기 전 판은 아래 꼴이 지나갔다 · 진짜 bash 로 펼치면 rebase.autostash · 검증 R1)
    ('AV-13 add 낱말이 든 줄의 -c rebase."x $Y"', 'git -c rebase."x $Y" pull origin add-x', BLOCK),
    ('AV-13 printf 로 만든 키', 'git -c rebase."auto$(printf %s st ash)" pull origin add-x', BLOCK),
    ('AV-13 merge 쪽', 'git -c merge."auto$(printf %s st ash)" merge feature-add', BLOCK),
    ('AV-13 stash 낱말이 든 줄(12-26 부터 있던 틈)', 'git -c rebase."x $Y" pull; git stash list', BLOCK),
    # AV-15 인라인 코드 끊기(닫는 백틱에서 add 인자를 끊던 판)의 첫 판이 지나보낸 꼴(12-27 둘째 검증 B1 · B2 · B3 · FP-R1 — 진짜는
    # 모두 전부를 담는다 · 24604ed3 은 막았다). 끊기는 셋째 검증 뒤 걷었다(AV-17) — 모두 막는다
    ("AV-15 막음: 치환 가운데서 시작한 조각(; 로 끊김)", "X=`true;` git add `true` .", BLOCK),
    ("AV-15 막음: 치환 가운데서 시작한 조각(| 로 끊김)", "MSG=`git log -1 --format=%s | head -1` git add `git diff --name-only`", BLOCK),
    ("AV-15 막음: env 앞의 치환", "env X=`true;` git add `true` .", BLOCK),
    ("AV-15 막음: eval 글", "eval 'X=`true;` git add `true` .'", BLOCK),
    ("AV-15 막음: 두 줄에 걸친 치환", "X=`true\n` git add `true` .", BLOCK),
    ("AV-15 막음: -C 값의 치환 안 git", "git -C `git rev-parse --show-toplevel` add `git diff --name-only`", BLOCK),
    ("AV-15 막음: --work-tree= 값의 치환 안 git", "git --work-tree=`git rev-parse --show-toplevel` add `true` -u", BLOCK),
    ("AV-15 막음: 확실하지 않은 git 뒤 치환 안 git", "git $X `git status >/dev/null` add `true` .", BLOCK),
    ("AV-15 막음: 앞 옵션 값의 치환 안 git 뒤의 진짜 하위 명령(빈 치환이 사라져 진짜는 git -C . add -A)",
     "git -C `git add` . add -A", BLOCK),
    ("AV-15 막음: 넘긴 것처럼 보이는 백틱(홑따옴표 글 끝의 \\)", "X='\\'`true` git add `true` .", BLOCK),
    ("AV-15 막음: 결과가 명령인 치환 -A", "`echo git add` -A", BLOCK),
    ("AV-15 막음: 결과가 명령인 치환 .", "`echo git add` .", BLOCK),
    ("AV-15 막음: 결과가 명령인 치환 stage", "`echo git stage` -A", BLOCK),
    ("AV-15 막음: 결과가 명령인 치환 ./$F", "`echo git add` ./$F", BLOCK),
    ("AV-15 막음: 조각 앞 글의 백틱 — git 의 백틱이 닫는 것(치환 결과에 붙은 낱말)", "`a;`git add `pwd`", BLOCK),
    ("AV-15 막음: 끊기를 아홉 번 넘게 이은 뒤의 -A(백틱에서 끊은 조각이 본다)",
     "echo " + "".join("`git add %s` " % c for c in "abcdefghi") + "`git add -A`", BLOCK),
    ("AV-15 앞 인라인 코드에 ; 가 든 줄 — 해 없이 막힘(v1 처럼)", "cat > a.md <<'EOF'\n`a; b` 다음 `git add`는 파일로\nEOF", BLOCK),
    ("AV-15 인라인 코드 열 개 — 해 없이 막힘(v1 처럼)",
     "cat > a.md <<'EOF'\n" + "".join("`git add %s` " % c for c in "abcdefghij") + "는 따로\nEOF", BLOCK),
    # AV-17 셋째 검증(12-27 · 네 갈래 + 반박)이 찾은, 인라인 코드 끊기 · 파워셸 백틱 벗기기의 우회 길 — 진짜는 모두 전부(2.52 · 5.1 로
    # 잼 · v1 은 막았다). 끊기와 벗기기를 걷어 막는다. F1-R1 줄 끝 백틱(훅의 줄 잇기가 지웠다) · F1-R2 heredoc 본문의 외톨이 백틱 ·
    # F1-R3 따옴표 든 주석 · $'…' · 겹친 큰따옴표 · R2 끊은 뒤 git`` 에 붙은 낱말 · R1 파워셸 백틱 낱말 + 괄호 식
    ("AV-17 막음: 앞 줄이 백틱으로 끝난 뒤의 `a;`git add `pwd`", "X=`pwd`\n`a;`git add `pwd`", BLOCK),
    ("AV-17 막음: 앞 줄이 백틱으로 끝난 뒤의 `cd .;`git add `true` .", "X=`pwd`\n`cd .;`git add `true` .", BLOCK),
    ("AV-17 막음: heredoc 본문의 외톨이 백틱 뒤", "cat <<'EOF'\na ` b\nEOF\n`true;`git add `true` -A", BLOCK),
    ("AV-17 막음: heredoc 본문의 ```bash 펜스 뒤", "cat > a.md <<'EOF'\n```bash\nEOF\nenv `true;`git add `true` -A", BLOCK),
    ("AV-17 막음: 따옴표 든 주석의 백틱 뒤", "true\n# don't use ` here\n`cd .;`git add `true` .", BLOCK),
    ("AV-17 막음: $'…' 글의 백틱 뒤", "echo $'don\\'t `'; `cd .;`git add `true` .", BLOCK),
    ("AV-17 막음: 겹친 큰따옴표의 백틱 뒤", 'echo "a`b"c`d"; `true;`git add `true` -A', BLOCK),
    ("AV-17 막음: 끊은 뒤 git`` 에 붙은 낱말 add -A", "`git add a.md`git`` add -A", BLOCK),
    ("AV-17 막음: 끊은 뒤 git`` 에 붙은 낱말 commit -am", "`git add `git`` commit -am x", BLOCK),
    ("AV-17 막음: 끊은 뒤 git`` 에 붙은 낱말 stash", "`git add `git`` stash", BLOCK),
    ("AV-17 막음: 파워셸 백틱 낱말 + 괄호 식(5.1 은 . 과 (pwd) 로 넘긴다)", "`git add `.(pwd)", BLOCK),
    ("AV-17 막음: 파워셸 & 백틱 낱말 + 괄호 식", "& `git add `.(pwd)", BLOCK),
    ("AV-17 막음: 파워셸 stage 백틱 낱말 + 괄호 식", "`git stage `.(pwd)", BLOCK),
    # AV-16 파워셸 — 5.1 로 잰 틈(12-27 둘째 검증 · 진짜는 모두 전부를 담거나 치운다 · v1 · 옛 판도 지나갔다). PS-1 단항 쉼표 · 빈 글
    # 뒤의 @(…)(_has_var 가 앞머리 쉼표를 뗀다) · PS-6 쉼표 뒤의 괄호 식 · PS-2 유니코드 빈칸 뒤의 괄호 식 · PS-4 --% 뒤의 %F% ·
    # PS-3 여러 줄 덩이 주석(명령 전체에서 걷은 사본도 읽는다 — _judge_once ⓪-2). 쉼표 뒤의 -A · . 은 아직 못 본다([한계])
    ("AV-16 파워셸 단항 쉼표 뒤 @(pwd)", "git add ,@(pwd)", (PASS, BLOCK)),
    ("AV-16 파워셸 글자 경로 뒤 ,@(pwd)", "git add a.md ,@(pwd)", (PASS, BLOCK)),
    ("AV-16 파워셸 빈 글 · 쉼표 뒤 @(pwd)", "git add '',@(pwd)", (PASS, BLOCK)),
    ("AV-16 파워셸 stage ,@(pwd)", "git stage ,@(pwd)", (PASS, BLOCK)),
    ("AV-16 파워셸 stash 경로 뒤 ,@(pwd)", "git stash push -- a.md ,@(pwd)", (PASS, BLOCK)),
    ("AV-16 파워셸 stash 첫 인자 ,@($S)(비면 맨 git stash — _maybe_empty 도 쉼표를 뗀다)", "git stash ,@($S)", (PASS, BLOCK)),
    ("AV-16 Bash 도구의 파워셸 실행기 ,@(pwd)", 'powershell -NoProfile -Command "git add ,@(pwd)"', BLOCK),
    ("AV-16 파워셸 단항 쉼표 뒤 (pwd)", "git add ,(pwd)", (PASS, BLOCK)),
    ("AV-16 파워셸 빈 글 · 쉼표 뒤 (pwd)", "git add '',(pwd)", (PASS, BLOCK)),
    ("AV-16 파워셸 경로 뒤 ,(pwd)", "git add -- a.md ,(pwd)", (PASS, BLOCK)),
    ("AV-16 파워셸 NBSP 뒤 (pwd)", "git add a.md\u00a0(pwd)", (PASS, BLOCK)),
    ("AV-16 파워셸 U+3000 뒤 (pwd)", "git add\u3000(pwd)", (PASS, BLOCK)),
    ("AV-16 파워셸 U+2003 뒤 (pwd)", "git add a.md\u2003(pwd)", (PASS, BLOCK)),
    ("AV-16 파워셸 FF 뒤 (pwd)", "git add a.md\x0c(pwd)", (PASS, BLOCK)),
    ("AV-16 파워셸 VT 뒤 (pwd)", "git add a.md\x0b(pwd)", (PASS, BLOCK)),
    ("AV-16 파워셸 stash NBSP 뒤 (pwd)", "git stash push -- a.md\u00a0(pwd)", (PASS, BLOCK)),
    ("AV-16 파워셸 --% 뒤 %F%(cmd 식 환경 변수)", "git add --% %F%", (PASS, BLOCK)),
    ("AV-16 파워셸 stash --% 뒤 %F%", "git stash push --% -- %F%", (PASS, BLOCK)),
    ("AV-16 지나감: --% 뒤 글자 경로", "git add --% a.md", PASS),
    ("AV-16 지나감: % 하나가 든 경로", "git add -- 50%.md", PASS),
    ("AV-16 파워셸 여러 줄 덩이 주석 뒤 -A", "git add <#\n#> -A", (PASS, BLOCK)),
    ("AV-16 파워셸 여러 줄 덩이 주석 뒤 하위 명령", "git <# x\n#> add -A", (PASS, BLOCK)),
    ("AV-16 파워셸 여러 줄 덩이 주석 뒤 $F", "git add a.md <# x\n#> $F", (PASS, BLOCK)),
    ("AV-16 파워셸 stash 여러 줄 덩이 주석 뒤 $F", "git stash push -- a.md <# x\n#> $F", (PASS, BLOCK)),
    ("AV-16 파워셸 여러 줄 덩이 주석이 가린 맨 stash", "git <# x\n#> stash", (PASS, BLOCK)),
    ("AV-16 지나감: 여러 줄 덩이 주석", "git add -- a.md <#\n주석\n#>", PASS),
    ("AV-16 파워셸 #> 바로 뒤의 # 주석 뒤 CR 너머의 -A(예전 [한계] 틈1 — 5.1 은 CR 다음 줄의 git add -A 를 돌린다)",
     "<#c#># don't\rgit add -A\recho 'x'", (PASS, BLOCK)),
    ("AV-16 지나감: 쉼표가 든 파일 이름", "git add -- 'a,b.md'", PASS),
    ("AV-16 막음(해 없음): 파워셸 글의 빈칸 뒤 괄호(5.1 은 see 를 명령으로 돌린다 · 둘째 검증 FP-T1)",
     "git add -- a.md (see notes)", (PASS, BLOCK)),
    ("AV-16 막음(해 없음): 파워셸 따옴표가 든 주석 글의 괄호(_no_comments 가 걷지 않는다 · 둘째 검증 PS-5)",
     "git add -- a.md # it's (x)", (PASS, BLOCK)),
    ("AV-16 막음(해 없음): 파워셸 here-string 끝 줄이 백틱으로 끝난 인라인 코드(둘째 검증 DT-1 · v1 도 막았다)",
     "@'\n- 담기는 `git add`\n'@ | Set-Content a.md", (PASS, BLOCK)),
    # 셋째 검증 뒤(12-27) — --% 뒤의 %F% 만 본다(--% 가 없으면 5.1 은 %…% 를 글자로 넘긴다 · FB1 · PS-FB2) · 따옴표로 싼 '--%' 도
    # 멈춤 표지다(5.1 로 잼) · 이름에 빈칸이 든 %A B%(PS-GAP2) · 앞 글의 따옴표 안 '<#'(PS-GAP1 — 인자 사본이 본다)
    ("AV-16 지나감: --% 없는 %…% 글자 경로(5.1 은 그대로 넘긴다)", "git add -- docs/%EC%A0%9C.md", PASS),
    ("AV-16 지나감: 따옴표로 싼 %20 경로", "git add -- 'a%20b%20c.md'", PASS),
    ("AV-16 지나감: stash 의 %…% 글자 경로", "git stash push -- docs/%EC%A0%9C.md", PASS),
    ("AV-16 지나감: 덩이 주석 안의 %…%", "git add -- a.md <# 50%~100% #>", PASS),
    ("AV-16 파워셸 따옴표로 싼 '--%' 뒤 %F%", "git add '--%' %F%", (PASS, BLOCK)),
    ('AV-16 파워셸 큰따옴표로 싼 "--%" 뒤 %F%', 'git add "--%" %F%', (PASS, BLOCK)),
    ("AV-16 파워셸 --% 뒤 이름에 빈칸이 든 %A B%(5.1 은 펼친다)", "git add --% %A B%", (PASS, BLOCK)),
    ("AV-16 파워셸 앞 글의 따옴표 안 '<#' 뒤 같은 줄 덩이 주석의 ./$F", "echo '<#'; git add a.md <# x #> ./$F", (PASS, BLOCK)),
    ('AV-16 파워셸 앞 글의 "<#" 뒤 stash', 'Write-Host "<#"; git stash push -- a.md <# x #> ./$F', (PASS, BLOCK)),
    ("AV-16 파워셸 앞 here-string 의 <# 뒤 stash", "$m = @'\n<#\n'@\ngit stash push -m $m -- a.md <# x #> ./$F", (PASS, BLOCK)),
    ("AV-16 막음(해 없음): 같은 줄 덩이 주석 안의 괄호(셋째 검증 PS-FB1 · 덩이 주석 글을 인자로도 읽는다)",
     "git add -- a.md <# (a.md) #>", (PASS, BLOCK)),
    ("AV-16 막음(해 없음): here-string 글의 빈칸 뒤 괄호(셋째 검증 FB-2 · 파워셸 방식은 글 줄도 명령으로 읽는다)",
     "@'\n- git add 는 (변수 없이)\n'@ | Set-Content a.md", (PASS, BLOCK)),
    # AV-18 commit 경로 자리의 변수 · 치환 · add · stage 의 --pathspec-from-file(12-27 친구 결정 「두 가지 다 막아 주세요」).
    # 2.52 로 잼: F 가 비면 git commit -m x -- ./$F 는 추적 파일을 모두 커밋하고, git add --pathspec-from-file=list 는 목록의 경로를
    # 모두 담는다(줄인 --pathspec-fr 부터 받고 --p … --pathspec-f 는 --pathspec-file-nul 과 겹쳐 거절 — 막아도 해가 없다).
    # 커밋 글 · 옵션 값 · git -C · 돌려 쓰기 대상의 변수는 경로가 아니다
    ("AV-18 commit -- 뒤 ./$F(비면 추적 파일을 모두 커밋)", "git commit -m x -- ./$F", BLOCK),
    ("AV-18 commit -- 없는 ./$F", "git commit -m x ./$F", BLOCK),
    ('AV-18 commit 큰따옴표로 싼 "$F"', 'git commit -m x -- "$F"', BLOCK),
    ("AV-18 commit docs/$F", "git commit -m x -- docs/$F", BLOCK),
    ("AV-18 commit $(git diff --name-only)", "git commit -m x -- $(git diff --name-only)", BLOCK),
    ('AV-18 commit 따옴표로 싼 "$(pwd)"', 'git commit -m x -- "$(pwd)"', BLOCK),
    ("AV-18 commit 백틱 치환", "git commit -m x -- `pwd`", BLOCK),
    ("AV-18 commit 옵션 이름 자리의 --$X(--all 일 수 있다)", "git commit -m x --$X", BLOCK),
    ("AV-18 commit 짧은 옵션 자리의 -$X(-a 일 수 있다)", "git commit -m x -$X", BLOCK),
    ("AV-18 commit heredoc 커밋 글 뒤 ./$F", "git commit -m \"$(cat <<'EOF'\n고침\nEOF\n)\" -- ./$F", BLOCK),
    ("AV-18 commit -qm 뒤 ./$F", "git commit -qm x -- ./$F", BLOCK),
    ("AV-18 commit -F 파일 뒤 ./$F", "git commit -F msg.txt -- ./$F", BLOCK),
    ("AV-18 git -C 폴더 commit 뒤 ./$F", 'git -C "$W" commit -m x -- ./$F', BLOCK),
    ("AV-18 commit ./$F 뒤의 2>/dev/null(걷은 사본에 ./$F 가 남는다)", "git commit -m x -- ./$F 2>/dev/null", BLOCK),
    ("AV-18 commit 덩이 안의 $args", "& { git commit -m x -- $args }", BLOCK),
    ("AV-18 파워셸 commit 괄호 식 (pwd)", "git commit -m x -- (pwd)", (PASS, BLOCK)),
    ("AV-18 파워셸 commit @배열", "git commit -m x -- @files", (PASS, BLOCK)),
    ("AV-18 파워셸 commit --% 뒤 %F%", "git commit -m x --% -- %F%", (PASS, BLOCK)),
    ("AV-18 막음(해 없음): commit 경로의 비지 않는 변수(경로는 글자로 — add 와 같다)", 'git commit -m x -- "$DIR/a.md"', BLOCK),
    ("AV-18 지나감: 커밋 글의 변수", 'git commit -m "$MSG" -- a.md', PASS),
    ("AV-18 지나감: heredoc 커밋 글의 $ · 규칙 이름", "git commit -m \"$(cat <<'EOF'\n$HOME 고침 · git add ./$F 막음\nEOF\n)\" -- a.md", PASS),
    ("AV-18 지나감: --message= 커밋 글의 변수", 'git commit --message="$MSG" -- a.md', PASS),
    ("AV-18 지나감: -F 변수 파일", 'git commit -F "$TMP/msg.txt" -- a.md', PASS),
    ("AV-18 지나감: --author= 값의 변수", 'git commit -m x --author="$A" -- a.md', PASS),
    ("AV-18 지나감: --date 띄어 쓴 값의 변수", 'git commit -m x --date "$D" -- a.md', PASS),
    ("AV-18 지나감: --trailer 값의 변수", 'git commit -m x --trailer "Co-authored-by: $N" -- a.md', PASS),
    ("AV-18 지나감: --fixup 값의 변수", 'git commit --fixup "$SHA"', PASS),
    ("AV-18 지나감: -C 값의 변수", 'git commit -C "$REV" -- a.md', PASS),
    ("AV-18 지나감: -S 에 붙인 키 변수", 'git commit -S"$KEY" -m x -- a.md', PASS),
    ("AV-18 지나감: git -C 값의 변수", 'git -C "$W" commit -m x -- a.md', PASS),
    ("AV-18 지나감: 돌려 쓰기 대상의 변수", 'git commit -m x -- a.md > "$LOG" 2>&1', PASS),
    ("AV-18 지나감: 파워셸 2>$null", "git commit -m x -- a.md 2>$null", PASS),
    ("AV-18 지나감: 파워셸 괄호 식 커밋 글", "git commit -m (Get-Content msg.txt) -- a.md", PASS),
    ("AV-18 지나감: 파워셸 here-string 커밋 글의 $", "git commit -m @'\n$x 고침\n'@ -- a.md", PASS),
    ("AV-18 지나감: 파워셸 here-string 을 표준 입력으로", "@'\n고침\n'@ | git commit -q -F - -- a.md", PASS),
    ("AV-18 지나감: 파워셸 -F 변수 파일", "git commit -q -F $msgFile -- a.md", PASS),
    ("AV-18 지나감: 파워셸 -m 변수 · 식", 'git commit -m "$($title)" -- a.md', PASS),
    ('AV-18 지나감: 빈칸 든 글자 경로', 'git -C "$WT" commit -q -F "$MSG" -- "a b.md"', PASS),
    ("AV-18 지나감: --amend --no-edit", "git commit --amend --no-edit", PASS),
    ("AV-18 막음: 배열 펼침 경로", 'git commit -m x -- "${FILES[@]}"', BLOCK),
    ("AV-18 막음: 파일 목록 치환", "git commit -m x -- $(cat files.txt)", BLOCK),
    # 세션 기록(다른 저장소)의 한 줄 — 파워셸은 -F - 뒤의 here-string 을 경로 인자로 넘긴다(git 은 「pathspec … did not match」 로
    # 멈추고 아무것도 커밋하지 않는다 — 12-27 스크래치에서 5.1 · 2.52 로 잼). @ 로 시작하는 경로라 해 없이 막힌다
    ("AV-18 막음(해 없음): 파워셸 -F - 뒤 경로 자리의 here-string(git 도 멈춘다)", "git commit -q -F - @'\ndocs: 글\n'@", (PASS, BLOCK)),
    ("AV-18 add --pathspec-from-file=파일(목록의 경로를 모두 담는다)", "git add --pathspec-from-file=list.txt", BLOCK),
    ("AV-18 add --pathspec-from-file 띄어 쓴 값", "git add --pathspec-from-file list.txt", BLOCK),
    ("AV-18 표준 입력으로 받는 --pathspec-from-file=-(-u 와 같다)", "git diff --name-only | git add --pathspec-from-file=-", BLOCK),
    ("AV-18 줄인 --pathspec-fr=(2.52 가 받는다)", "git add --pathspec-fr=list.txt", BLOCK),
    ("AV-18 겹치는 --pathspec-f=(2.52 는 거절 — 막아도 해가 없다)", "git add --pathspec-f=list.txt", BLOCK),
    ("AV-18 stage --pathspec-from-file", "git stage --pathspec-from-file=list.txt", BLOCK),
    ("AV-18 --pathspec-file-nul 과 함께", "git add --pathspec-from-file=list.txt --pathspec-file-nul", BLOCK),
    ('AV-18 붙여 쓴 따옴표 값 ="$LIST"', 'git add --pathspec-from-file="$LIST"', BLOCK),
    ("AV-18 돌려 쓰기 뒤", "git add --pathspec-from-file=list.txt 2>$null", BLOCK),
    ("AV-18 지나감: --pathspec-file-nul 만(git 이 거절한다)", "git add --pathspec-file-nul -- a.md", PASS),
    ("AV-18 지나감: --patch 뒤 경로", "git add --patch -- a.md", PASS),
    ("AV-18 지나감: -- 뒤 --pathspec-from-file 이름의 파일", "git add -- --pathspec-from-file", PASS),
    # AV-19 commit 의 --pathspec-from-file(12-27 친구 결정 「네」) — 2.52 로 잼: --pathspec-fr= · 온 이름 · 띄어 쓴 값 · 표준 입력
    # =- 은 목록의 파일을 모두 커밋한다. 더 짧은 --pa … --pathspec-f 는 --patch · --pathspec-file-nul 과 겹쳐 거절(rc 129 — 막아도
    # 해가 없다) · --no-pathspec-from-file 은 목록을 쓰지 않는다(준 경로 c.md 만 커밋)
    ("AV-19 commit --pathspec-from-file=파일(목록의 파일을 모두 커밋한다)", "git commit -m x --pathspec-from-file=list.txt", BLOCK),
    ("AV-19 commit --pathspec-from-file 띄어 쓴 값", "git commit -m x --pathspec-from-file list.txt", BLOCK),
    ("AV-19 표준 입력으로 받는 =-", "git diff --name-only | git commit -m x --pathspec-from-file=-", BLOCK),
    ("AV-19 줄인 --pathspec-fr=(2.52 가 받는다)", "git commit -qm x --pathspec-fr=list.txt", BLOCK),
    ("AV-19 겹치는 --pa=(2.52 는 거절 — 막아도 해가 없다)", "git commit -m x --pa=list.txt", BLOCK),
    ('AV-19 한 낱말로 싼 "--pathspec-from-file=…"', 'git commit -m x "--pathspec-from-file=my list.txt"', BLOCK),
    ("AV-19 홑따옴표로 싼 것", "git commit -m x '--pathspec-from-file=list.txt'", BLOCK),
    ("AV-19 --pathspec-file-nul 과 함께", "git commit -m x --pathspec-from-file=list.txt --pathspec-file-nul", BLOCK),
    ("AV-19 커밋 글 파일 -F 와 함께", "git commit -F msg.txt --pathspec-from-file=list.txt", BLOCK),
    ("AV-19 git -C 뒤", 'git -C "$W" commit -m x --pathspec-from-file=list.txt', BLOCK),
    ("AV-19 heredoc 커밋 글 뒤", "git commit -m \"$(cat <<'EOF'\n고침\nEOF\n)\" --pathspec-from-file=list.txt", BLOCK),
    ("AV-19 값이 점(예전 COMMIT_VALUE_OPTS 줄)", "git commit --pathspec-from-file . -m x -- a.js", BLOCK),
    ("AV-19 지나감: --no-pathspec-from-file(목록을 쓰지 않는다)", "git commit -m x --no-pathspec-from-file -- c.md", PASS),
    ("AV-19 지나감: -- 뒤 --pathspec-from-file 이름의 파일", "git commit -m x -- --pathspec-from-file", PASS),
    ("AV-19 지나감: 커밋 글의 --pathspec-from-file", 'git commit -m "가드 훅: --pathspec-from-file 도 막는다" -- a.md', PASS),
    ("AV-19 지나감: -m 값 자리의 --pathspec-from-file=-", "git commit -m --pathspec-from-file=- -- a.md", PASS),
    ("AV-19 지나감: --pathspec-file-nul 만(git 이 거절한다)", "git commit -m x --pathspec-file-nul -- a.md", PASS),
    ("AV-19 지나감: --patch 뒤 경로", "git commit --patch -m x -- a.md", PASS),
    ("AV-19 지나감: --porcelain 뒤 경로", "git commit --porcelain -m x -- a.md", PASS),
]

# (명령, 까닭 글 이름) — 어느 까닭으로 막는가
KINDS = [
    ("git add -A", "WHY_ADD"), ("git stage -A", "WHY_ADD"), ("git add .", "WHY_ADD"), ("git $X add -A", "WHY_ADD"),
    ("git add ./$F", "WHY_ADD"), ("git stage $(pwd)", "WHY_ADD"), ("git add --pathspec-from-file=-", "WHY_ADD"),
    ("git commit -m x -- ./$F", "WHY_COMMIT"), ("git commit -m x --pathspec-from-file=list.txt", "WHY_COMMIT"),
    ("git commit -a", "WHY_COMMIT"), ("git commit -m x -- .", "WHY_COMMIT"), ("GIT COMMIT -a", "WHY_COMMIT"),
    ("git $X commit -a", "WHY_COMMIT"), ("supabase functions deploy api", "WHY_DEPLOY"),
    ("git add -A && supabase functions deploy api", "WHY_DEPLOY"), ("bash -c 'git commit -a'", "WHY_COMMIT"),
    ("git pull --autostash", "WHY_AUTOSTASH"), ("git -c rebase.autostash pull --rebase", "WHY_AUTOSTASH"),
    ("git config --global rebase.autostash true", "WHY_AUTOSTASH"), ("git $X pull --autostash", "WHY_AUTOSTASH"),
    ("git stash", "WHY_STASH"), ("git stash push --staged -- a.md", "WHY_STASH"), ("git $X stash", "WHY_STASH"),
]
# 까닭 글은 짧게 — 2026-12-25 에 한 줄(TEXT_HINT)과 커밋 두 갈래를 더하기 전 길이(178 · 135 · 152)의 1.5배 안.
# WHY_AUTOSTASH 는 처음(2026-12-26) 길이 그대로(검토 뒤 「경로 없는 git stash 도」를 넣으며 다른 말을 줄였다) · WHY_STASH 는 260자 안(2026-12-26)
# WHY_ADD 는 경로의 변수 · 치환과 푸는 길(-C · 비지 않아도 막는다)을 더해 267자 안(2026-12-27 — 다른 까닭 글 228~267자 안 · 검증 D3)
# WHY_COMMIT 는 경로의 변수 · 치환을 더해 252자 안 · WHY_ADD 는 --pathspec-from-file 을 더하고 말을 줄여 267자 안 그대로(2026-12-27)
# WHY_COMMIT 는 같은 날 --pathspec-from-file 을 더해 275자 안(AV-19 — 다른 말을 줄이면 푸는 길이 흐려진다)
WHY_MAX = {"WHY_DEPLOY": 267, "WHY_ADD": 267, "WHY_COMMIT": 275, "WHY_AUTOSTASH": 261, "WHY_STASH": 260}

# 초 — 판정 한 번에 드는 시간(프로세스 띄우는 시간은 빼고). 넉넉히 둔다 — 잡으려는 것은 되짚기 · 되풀이 훑기가 터진
# 훅(줄 하나에 수 초~수십 초 · 끝나지 않기도 한다)이지 조금 느려진 판이 아니다. 가장 느린 줄(파워셸 · 20만 자 heredoc
# 여는 꼴)은 기기 상태에 따라 두 배쯤 흔들리고 다른 일과 함께 돌면 더 느려, 1.0초 한도는 헛경보를 냈다(2026-12-25 ·
# 잰 값은 훅 머리말 끝). 한도를 바꾸면 상한을 없앤 훅 사본(이 파일 머리말 ⑧)이 여전히 잡히는지 본다.
SPEED_LIMIT = 3.0
SPEED_WAIT = 60       # 초 — [속도] 아이 프로세스를 기다리는 시간(모든 줄을 더한 시간이다 — 다른 일과 함께 돌면 몇 배가 된다)


def speed_cases():
    """(이름, 명령, 파워셸 방식인가) — 되짚기가 늘어지던 꼴과 그 이웃. 모두 판정 SPEED_LIMIT 초 안이어야 한다."""
    line = "가나다 abc def ghi jkl mno pqr stu vwx yz 0123456789 가나다라마바사 아자차카타파하\n"
    body = line * (100000 // len(line) + 1)
    bash = [
        ("점 5000개", "git add " + "." * 5000 + "x"),
        ("../ 2000개", "git add " + "../" * 2000 + "a.js"),
        ("큰따옴표 5000개", '"' * 5000),
        ("작은따옴표 5001개", "'" * 5001),
        ("닫지 않은 큰따옴표 + 넘긴 큰따옴표 20000개", 'echo "' + '\\"' * 20000),
        ("역빗금 5000개", "git add " + "\\" * 5000),
        ("빈칸 5000개", "git add" + " " * 5000 + "a.js"),
        ("-m 뒤 빈칸 5000개", "git commit -m" + " " * 5000 + "x -- a.js"),
        ("줄 첫 낱말 뒤 빈칸 5000개", "echo x\nEOF" + " " * 5000 + "x"),
        ("대시 5000개", "git add " + "-" * 5000),
        ("git 뒤 옵션 꼴 500개", "git" + " -C x" * 500 + " status"),
        ("git 뒤 옵션 꼴 5000개", "git" + " -C x" * 5000 + " add -A"),
        ("git 뒤 -c 5000개(autostash 끄는 값)", "git" + " -c rebase.autostash=false" * 5000 + " pull --rebase"),
        ("「git pull x 」 3000번 + --autostash", "git pull x " * 3000 + "--autostash"),
        ("「git $X -c 」 3000번 + autostash 키", "git $X -c " * 3000 + "rebase.autostash"),
        ("「git -C 」 5000번", "git -C " * 5000),
        ("「git --x y add z 」 3000번", "git --x y add z " * 3000),
        ("「supabase --a 」 5000번", "supabase --a " * 5000),
        ("10만 자 heredoc 커밋 글", EOFQ % body + " -- a.js"),
        ("끝 표지 없는 10만 자 heredoc", "git commit -m \"$(cat <<'EOF'\n" + body),
        ("10만 자 여러 줄 큰따옴표 커밋 글", 'git commit -m "' + body + '" -- a.js'),
        ("heredoc 여는 꼴 3000개(끝 없음)", "git commit -m \"$(cat <<'EOF'\n" * 3000),
        ("here-string 여는 꼴 3000개(끝 없음)", "git commit -m @'\n" * 3000),
        ("파워셸 @\" 여는 꼴 3000개(끝 없음)", 'git commit -m @"\n' * 3000),
        ("「 #」 5000개", "git add a.js" + " #" * 5000),
        ("「 #」 5000개 뒤에 따옴표", "echo" + " #" * 5000 + ' "'),
        ("주석 줄 20000개", "# x\n" * 20000 + "git status"),
        ("주석이 붙은 10만 자 heredoc 커밋 글", EOFQ % body.replace("abc", "# abc") + " -- a.js | sh"),
        ("「-qm」 5000개", "git commit" + " -qm" * 5000),
        ("-글자 5000자 뒤 m", "git commit -" + "a" * 5000 + "m" + " " * 5000 + "x"),
        ("표지에 - 5000개", "git commit -m \"$(cat <<'" + "E-" * 2500 + "'\nx\n" + "E-" * 2500 + "\n"),
        ("「supabase@」 5000번", "supabase@" * 5000),
        ("「latest,supabase@」 5000번", "npx supabase@" + "latest,supabase@" * 5000),
        ("「supabase@ + 64자 」 3000번", ("supabase@" + "x" * 64 + " ") * 3000),
        ("「{}()」 50000번", "{}()" * 50000),
        ("「(git --x y add z) 」 3000번", "(git --x y add z) " * 3000),
        ("「git commit -m x -- a.js { 」 3000번", "git commit -m x -- a.js { " * 3000),
        ("「`git add 」 5000번", "`git add " * 5000),
        ("따옴표로 싼 bash 10000개", '"bash" ' * 10000),
        ("「\"$SHELL\" -c \"x y\" 」 5000번", '"$SHELL" -c "x y" ' * 5000),
        ("「'a + 줄바꿈」 20000번", "'a\n" * 20000),
        ("「\"a + 줄바꿈」 20001번", '"a\n' * 20001),
        ("여러 줄 큰따옴표 글 5000개", 'echo "a\nb" && ' * 5000 + "git status"),
        ("넘긴 큰따옴표 20000개(여는 따옴표 없음)", '\\"' * 20000 + " x"),
        ("글 돌리는 낱말 + 큰따옴표 줄이 든 10만 자 heredoc 커밋 글", "sudo " + EOFQ % body.replace("abc", '"abc def"') + " -- a.js"),
        # 큰따옴표 글 안의 치환을 다시 읽는 자리(V2-1) · 여는 { ( 앞에서 끊긴 낱말(V2-2)
        ("「\"$(git log \"」 5000번", '"$(git log "' * 5000),
        ("「\"$(\"\")\" 」 5000번", '"$("")" ' * 5000),
        ("서로 다른 겹친 치환 5000개", "".join('x="$(basename "$a%d")"; ' % i for i in range(5000))),
        ("「\"$(((」 5000번", '"$(((' * 5000),
        ("닫는 괄호 없는 겹친 치환 + 10만 자", 'echo "$(git log "a b" ' + "x y " * 25000),
        ("「bash -c 'echo \"$(git log \"a b\")\"' 」 3000번", "bash -c 'echo \"$(git log \"a b\")\"' " * 3000),
        ("「git add ./{a,b} 」 5000번", "git add ./{a,b} " * 5000),
        ("「./{」 20000번", "git add " + "./{" * 20000),
        ("「git log .(」 5000번", "git log .(" * 5000),
        ("괄호가 든 따옴표 낱말 20000개", "git add -- " + '"a(b).js" ' * 20000),
        ("「git add \"./(」 5000번", 'git add "./(' * 5000),
        ("빈칸 없는 10만 자 낱말 뒤의 여는 괄호 2000번", ("git log " + "x" * 50 + "(") * 2000),
        # 접히는 따옴표 낱말의 앞머리를 읽는 자리(V3) — 빼기 경로 표시 · 옵션 이름
        ("「:(a,a,…」 5만 번으로 시작하는 따옴표 글", "git add ':(" + "a," * 50000 + " x'"),
        ("「:(aaaa…」 10만 자로 시작하는 따옴표 글", "git add ':(" + "a" * 100000 + " x'"),
        ("- 뒤 글자 10만 자로 시작하는 따옴표 글", 'git commit "-' + "b" * 100000 + ' x" -- a.js'),
        ("「\"-m x y\" 」 20000번", "git commit " + '"-m x y" ' * 20000 + "-- a.js"),
        ("「':!a b' 」 20000번", "git add " + "':!a b' " * 20000 + "x.js"),
        ("「--mess \"x y\" 」 10000번", "git commit " + '--mess "x y" ' * 10000 + "-- a.js"),
        # 돌려 쓰기를 걷는 자리 · >& 에서 끊지 않는 조각(V3-3)
        ("「2>&1 」 2만 번 뒤의 인자", "git add a.js " + "2>&1 " * 20000 + "b.js"),
        ("숫자 10만 자 낱말 + 돌려 쓰기 하나", "git add a.js " + "1" * 100000 + " > x"),
        ("숫자 10만 자에 붙은 돌려 쓰기", "git add a.js " + "1" * 100000 + ">x"),
        ("「1 」 5만 번 + 돌려 쓰기 하나", "git add a.js " + "1 " * 50000 + "> x"),
        ("「>」 10만 번", "git add a.js " + ">" * 100000),
        ("「>&」 5만 번", "git add a.js " + ">&" * 50000),
        ("「<&」 5만 번(git 없음)", "echo " + "<&" * 50000),
        ("「> x 」 3만 번", "git commit -m x -- a.js " + "> x " * 30000),
        # 셋째 리뷰 뒤(2026-12-26) — Bash 도구 줄의 실행기는 줄마다 한 번 찾는다(따옴표 글마다 4000자 창을 다시 훑던 판은 옛 판의 6.6배)
        ("Bash 도구 pwsh -c 'x y' 뒤 서로 다른 따옴표 글 2만 1천 개 + git status", "pwsh -c 'x y' " + "".join('"a %d" ' % i for i in range(21000))
         + "; git status"),
        # 넷째 리뷰 뒤(2026-12-26) — 실행기가 든 Bash 줄은 줄 통째를 파워셸 방식으로 한 번 더 읽어 약 2배(넷째 리뷰가 잼: 0.51초 ·
        # 실행기를 뺀 같은 줄 0.26초 — V4-runner-reread-speed)
        ("20만 자 — Bash 도구 pwsh -c x; 뒤 heredoc 여는 꼴 7000개(끝 없음)", "pwsh -c x; " + "git commit -m \"$(cat <<'EOF'\n" * 7000),
        # add · stage 경로의 변수(2026-12-27) — add 낱말이 있는 줄은 따옴표 글에도 변수 표시를 남겨 접는다(ADD_LETTERS)
        ('「echo "$a b" 」 15000번 + git add -- a.md(add 줄의 따옴표 변수 표시)', 'echo "$a b" ' * 15000 + "; git add -- a.md"),
        ('「git add -- "a b" 」 15000번 + $F(경로의 변수는 끝에)', "git add -- " + '"a b" ' * 15000 + "$F"),
        ("10만 자 여러 줄 큰따옴표 커밋 글 + git add(add 줄의 접은 사본)", 'git add -- a.md && git commit -m "' + body + '$x" -- a.md'),
        # 검증 뒤(2026-12-27) — 인라인 코드 줄(닫는 백틱에서 끊던 판은 add 마다 백틱을 셌다 · 셋째 검증 뒤 걷음)
        ("「`git add`는 」 18000번(인라인 코드의 닫는 백틱)", "`git add`는 " * 18000),
        ("「`git add -- a.md` · 」 12000번 + $F", "`git add -- a.md` · " * 12000 + "$F"),
        # 둘째 검증 뒤(2026-12-27) — 조각 앞 글에 백틱이 든 줄(한때 조각마다 세던 홀짝 · 셋째 검증 뒤 걷음)
        ("「`x;`git add a.md; 」 12000번(조각 앞 글의 백틱)", "`x;`git add a.md; " * 12000),
    ] + [("20만 자 — " + n, c) for n, c in big_cases()]
    ps = [
        # 둘째 검증 뒤(2026-12-27) — 명령 전체에서 닫힌 덩이 주석을 걷은 사본을 한 번 더 읽는다(_judge_once ⓪-2)
        ("「<# x⏎#> git add -- a.md; 」 8000번(여러 줄 덩이 주석을 걷은 사본)", "<# x\n#> git add -- a.md; " * 8000),
        ("「git add a.js #> 」 뒤 닫히지 않은 「<#」 10만 개(명령 전체의 덩이 주석 사본도 한 번 훑는다 — 정규식이면 제곱)",
         "git add a.js #> " + "<#" * 100000),
        ("닫지 않은 큰따옴표 + 백틱으로 넘긴 큰따옴표 20000개", 'echo "' + '`"' * 20000),
        ("백틱 5000개", "git add " + "`" * 5000),
        ("큰따옴표 5000개", '"' * 5000),
        ("10만 자 여러 줄 큰따옴표 커밋 글", 'git commit -m "' + body + '" -- a.js'),
        ("닫지 않은 10만 자 큰따옴표 커밋 글", 'git commit -m "' + body),
        ("「supabase@」 5000번", "supabase@" * 5000),
        ("「`\" + 줄바꿈」 20000번", '`" \n' * 20000),
        ("여러 줄 큰따옴표 글 5000개", 'Write-Host "a\nb"; ' * 5000 + "git status"),
        ("「{}()」 50000번", "{}()" * 50000),
        ("「\"$(git log \"」 5000번", '"$(git log "' * 5000),
        ("서로 다른 겹친 치환 5000개", "".join('$x = "$(Split-Path "$a%d")"; ' % i for i in range(5000))),
        ("괄호가 든 따옴표 낱말 20000개", "git add -- " + '"a(b).js" ' * 20000),
        ("「git add .(」 5000번", "git add .(" * 5000),
        ('「git add -- "$a b" 」 15000번(add 줄의 따옴표 변수 표시 · 2026-12-27)', "git add -- " + '"$a b" ' * 15000),
        # 검증 뒤(2026-12-27) — 파워셸 인자에 <# 가 있으면 닫힌 덩이 주석을 걷은 사본도 본다(명령 전체의 사본은 _judge_once ⓪-2 ·
        # _no_block_comments 는 한 번 훑는다)
        ("「git add -- a.md <# c #> 」 9000번(닫힌 덩이 주석)", "git add -- a.md " + "<# c #> " * 9000 + "$F"),
        ("「git add -- a.md <# it's #> 」 9000번(따옴표가 든 덩이 주석)", "git add -- a.md " + "<# it's #> " * 9000 + "$F"),
        ('「git add -- a.md "#" 」 9000번(따옴표 안의 #)', "git add -- a.md " + '"#" ' * 9000 + "# $F"),
        ("「git add -- a.md # it's $x 」 줄 9000개", "git add -- a.md # it's $x\n" * 9000),
    ] + [("20만 자 — " + n, c) for n, c in big_cases()]
    return [(n, c, False) for n, c in bash] + [("파워셸: " + n, c, True) for n, c in ps]


def big_cases():
    """(이름, 명령) — 20만 자짜리. 판정 시간은 길이에 비례한다(두 번째 검증이 잰 것: 100만 자쯤이면 1초를 넘는다 · 제곱으로
    늘지는 않는다). 도구 부름 하나에 담길 만한 길이의 끝에서 SPEED_LIMIT 초 안인지를 못 박는다."""
    return [
        ("긴 이름의 옵션이 붙은 supabase 200번", ("supabase --a" + "-b" * 500 + " ") * 200),
        ("heredoc 여는 꼴 7000개(끝 없음)", "git commit -m \"$(cat <<'EOF'\n" * 7000),
        ("글 돌리는 낱말 + 넘긴 따옴표가 든 큰따옴표 줄 1150개",
         "eval x\n" + "".join('echo "y%d ' % i + '\\"a b\\" ' * 20 + '"\n' for i in range(1150))),
        ("; 과 작은따옴표 글이 든 큰따옴표 줄 2600개", "".join('echo "x%d ; ' % i + "'p q' " * 10 + '"\n' for i in range(2600))),
        ("경로 4만 개를 적은 add", "git add " + "a.js " * 40000),
        # 수를 묶어 둔 되풀이(훅 머리말 「느려지지 않게 묶어 둔 것」) — 상한이 없으면 제곱으로 늘어 이 길이에서 수십 초가 된다.
        # 위 [속도] 의 수천 번 꼴은 상한을 없앤 사본에서도 수 초라 한도(SPEED_LIMIT)와 너무 가깝다(이어 보기는 그런 줄이 없었다)
        ("「(git add a.js) 」 13333번 — 이어 보기는 여덟 번까지", "(git add a.js) " * 13333),
        ("「supabase --a 」 15000번 — 사이의 옵션은 12개까지", "supabase --a " * 15000),
        ("「git --x y add z 」 12500번 — 확실하지 않은 git 은 넷까지 · 뒤쪽 낱말은 둘까지", "git --x y add z " * 12500),
        # 주석 자리에서 끊기(HB-4) — 닫힌 덩이 주석만 걷는 정규식 <#.*?#> 는 닫히지 않은 <# 가 많으면 제곱으로 늘어 이 줄에서
        # 41초(파워셸 도구 82초)였다(2026-12-25 마지막 점검 뒤 · 넣지 않은 안). 지금은 <# 에서 한 번 끊는다
        ("닫히지 않은 덩이 주석 「<#」 10만 개 — 주석 자리는 한 번씩만 훑는다", "git add a.js " + "<#" * 100000),
        # autostash 셋째 검토 뒤(2026-12-26) — 맞붙은 빈 따옴표 덩이 · 넘긴 글자 · 굽은 따옴표 · 주석을 건너뛰는 CR 끊기는 한 번씩만 훑는다
        ('맞붙은 빈 따옴표 「""」 10만 개(덩이 하나)', "git commit -m x -m " + '""' * 100000 + " -a"),
        ("따옴표 밖 넘긴 글자 「\\x」 10만 개", "git add " + "\\x" * 100000),
        ("따옴표 밖 넘긴 글자 「`x」 10만 개", "git add " + "`x" * 100000),
        ("굽은 큰따옴표 쌍 10만 개", "git add " + "\u201c\u201d" * 100000),
        ("「# x<CR>」 5만 번", "# x\r" * 50000),
        ("「git status # don't<CR>'」 1만 번", "git status # don't\r'" * 10000),
        ("「<# '<CR> #> 」 2만 2천 번", "<# '\r #> " * 22000),
        # stash 리뷰 뒤(2026-12-26) — stash 인자를 읽는 만큼 옛 판보다 느리다(revB 가 잼: 길이에 비례 · 20만 자 0.25초 안)
        ("「git stash list; 」 12500번", "git stash list; " * 12500),
        ("「git stash push -- a.md; 」 8333번", "git stash push -- a.md; " * 8333),
    ]


def load_hook():
    """훅을 모듈로 읽는다(파일 이름에 - 가 있어 import 문으로는 못 읽는다)."""
    sys.dont_write_bytecode = True        # .claude/hooks/ 에 __pycache__ 를 남기지 않는다
    spec = importlib.util.spec_from_file_location("guard_bash", str(HOOK))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


if "--speed-child" in sys.argv:           # [속도] 의 아이 프로세스 — 판정 함수를 직접 불러 잰다
    child = load_hook()
    for name, cmd, ps in speed_cases():
        t0 = time.perf_counter()
        child.verdict(cmd, ps)
        print("%.3f\t%s" % (time.perf_counter() - t0, name), flush=True)
    sys.exit(0)


def speed_run():
    """[속도] 를 따로 띄운 프로세스에서 잰다 → {이름: 초}. 멈추면 그때까지 잰 것만 돌아온다."""
    args = [sys.executable, "-B", str(Path(__file__).resolve()), "--speed-child", "--hook", str(HOOK)]
    try:
        out = subprocess.run(args, capture_output=True, timeout=SPEED_WAIT).stdout
    except subprocess.TimeoutExpired as e:
        out = e.stdout or b""
    took = {}
    for row in out.decode("utf-8", "replace").splitlines():
        sec, tab, name = row.partition("\t")
        if tab:
            took[name] = float(sec)
    return took


def run_hook(stdin_bytes, env=None):
    """훅을 진짜 프로세스로 돌린다 → (종료 코드, 출력 바이트)."""
    full = dict(os.environ)
    full.update(env or {})
    p = subprocess.run([sys.executable, "-B", str(HOOK)], input=stdin_bytes, capture_output=True, timeout=60, env=full)
    return p.returncode, p.stdout


def payload(cmd, tool="Bash", raw=False):
    """도구 입력 JSON 바이트. raw — 한글을 그대로 둔 UTF-8 인가(아니면 한글이 역빗금-u 꼴로 바뀐다)."""
    return json.dumps({"tool_name": tool, "tool_input": {"command": cmd}}, ensure_ascii=not raw).encode("utf-8")


KO_BLOCK = 'cd "C:/자료/한글 폴더" && git add -A'
KO_PASS = 'git commit -m "문서: 한글 커밋 글" -- "자료/한글 파일.md"'
READ_TOOL = json.dumps({"tool_name": "Read", "tool_input": {"file_path": "a.txt"}}).encode("utf-8")

# (이름, 표준 입력 바이트, 더할 환경 변수, 기대) — 진짜 프로세스로 끝에서 끝까지.
# 프로세스 하나에 0.1초쯤 든다(윈도) — 갈래마다 하나씩만 두고(ㄷ 은 둘), 같은 갈래의 다른 경우
# (통과 쪽 · bash 방식 · 빈 입력 …)는 아래 MAIN 이 프로세스 안에서 본다.
PROCESS = [
    ("(ㄱ) Bash: 막는 출력의 꼴(JSON · deny · 종료 0)", payload("git add -A"), None, "막음:WHY_ADD"),
    ("(ㄴ) PowerShell: 큰따옴표 글을 파워셸 방식으로 읽는다", payload(PS_ROW, "PowerShell"), None, "막음:WHY_ADD"),
    ("(ㄷ) 한글을 그대로 둔 UTF-8 입력 — 막음", payload(KO_BLOCK, raw=True), None, "막음:WHY_ADD"),
    ("(ㄷ) 플랫폼 기본 인코딩이 한글을 못 읽어도(PYTHONIOENCODING=ascii:strict)",
     payload(KO_BLOCK, raw=True), {"PYTHONIOENCODING": "ascii:strict"}, "막음:WHY_ADD"),
    ("(ㄹ) 깨진 입력 → 출력 없이 종료 0", "JSON 이 아닌 글".encode("utf-8"), None, PASS),
    ("(ㅁ) Bash · PowerShell 이 아닌 도구(command 없음) → 통과", READ_TOOL, None, PASS),
]

# (이름, 표준 입력 — 바이트면 .buffer 가 있는 흉내 · 글이면 글자 층만, 기대) — main() 을 프로세스 안에서
MAIN = [
    ("add → WHY_ADD", payload("git add -A"), "막음:WHY_ADD"),
    ("commit -a → WHY_COMMIT", payload("git commit -a"), "막음:WHY_COMMIT"),
    ("배포 → WHY_DEPLOY", payload("supabase functions deploy api"), "막음:WHY_DEPLOY"),
    ("autostash → WHY_AUTOSTASH", payload("git pull --rebase --autostash"), "막음:WHY_AUTOSTASH"),
    ("경로 없는 stash → WHY_STASH", payload("git stash"), "막음:WHY_STASH"),
    ("경로를 적은 add → 통과", payload("git add -- app.js"), PASS),
    ("도구 이름 PowerShell → 파워셸 방식", payload(PS_ROW, "PowerShell"), "막음:WHY_ADD"),
    ("도구 이름 Bash → bash 방식", payload(PS_ROW, "Bash"), PASS),
    ("도구 이름이 없으면 bash 방식", json.dumps({"tool_input": {"command": PS_ROW}}).encode("utf-8"), PASS),
    ("도구 이름이 없어도 command 는 본다", json.dumps({"tool_input": {"command": "git add -A"}}).encode("utf-8"), "막음:WHY_ADD"),
    ("한글을 그대로 둔 UTF-8 — 막음", payload(KO_BLOCK, raw=True), "막음:WHY_ADD"),
    ("한글을 그대로 둔 UTF-8 — 통과", payload(KO_PASS, raw=True), PASS),
    ("UTF-8 BOM 이 붙은 입력", b"\xef\xbb\xbf" + payload("git add -A"), "막음:WHY_ADD"),
    ("UTF-8 로 못 읽는 바이트가 섞여도 판정한다", payload("git add -A # @@").replace(b"@@", b"\xff"), "막음:WHY_ADD"),
    ("글자 층만 있는 표준 입력(.buffer 없음)", payload("git add -A").decode("ascii"), "막음:WHY_ADD"),
    ("깨진 JSON", "JSON 이 아닌 글".encode("utf-8"), PASS),
    ("빈 입력", b"", PASS),
    ("JSON 이 객체가 아니다", b'["git add -A"]', PASS),
    ("tool_input 이 없다", b'{"tool_name": "Bash"}', PASS),
    ("tool_input 이 null", b'{"tool_name": "Bash", "tool_input": null}', PASS),
    ("tool_input 이 글", b'{"tool_name": "Bash", "tool_input": "git add -A"}', PASS),
    ("command 가 목록", b'{"tool_name": "Bash", "tool_input": {"command": ["git", "add", "-A"]}}', PASS),
    ("command 가 null", b'{"tool_name": "Bash", "tool_input": {"command": null}}', PASS),
    ("command 없는 도구", READ_TOOL, PASS),
]

fails = []            # 실패한 줄 이름
count = 0


def check(name, got, want):
    global count
    count += 1
    ok = got == want
    print(("  통과 " if ok else "  실패 ") + name + ("" if ok else "  — 기대 %s · 지금 %s" % (want, got)))
    if not ok:
        fails.append(name)


def judge(cmd, ps):
    try:
        return BLOCK if guard.verdict(cmd, ps) else PASS
    except Exception as e:  # noqa — 판정하다 넘어지면 그 줄이 실패다
        return "오류(%s)" % type(e).__name__


def _pair(pair):
    return pair[0] if pair[0] == pair[1] else "bash %s · 파워셸 %s" % pair


def check_row(name, cmd, want):
    """한 줄을 두 방식으로 판정한다. want 가 (bash, 파워셸) 이면 두 방식이 달라야 하는 줄이다."""
    both = want if isinstance(want, tuple) else (want, want)
    got = (judge(cmd, False), judge(cmd, True))
    if isinstance(want, tuple):
        name += "  [bash %s · 파워셸 %s]" % want
    check(name, _pair(got), _pair(both))


def read_out(code, out):
    """훅의 (종료 코드, 출력 바이트) → 통과 · 막음:까닭 이름 · 오류(…). 막는 출력은 꼴까지 본다."""
    if code != 0:
        return "오류(종료 %s)" % code
    if not out.strip():
        return PASS
    if any(b > 127 for b in out):
        return "오류(출력에 ASCII 밖 글자)"
    try:
        hook_out = json.loads(out.decode("ascii"))["hookSpecificOutput"]
        if hook_out["hookEventName"] != "PreToolUse" or hook_out["permissionDecision"] != "deny":
            return "오류(막는 출력의 꼴이 다르다)"
        why = hook_out["permissionDecisionReason"]
    except Exception:  # noqa
        return "오류(출력을 못 읽음)"
    for kind in WHY_MAX:
        if why == getattr(guard, kind, None):
            return "막음:" + kind
    return "오류(모르는 까닭 글)"


def call_main(stdin):
    """main() 을 프로세스 안에서 부른다 → (종료 코드, 출력 바이트)."""
    # 글자 층은 일부러 ascii 다 — 훅은 글자 층이 아니라 바이트를 UTF-8 로 읽어야 한다
    fake = io.TextIOWrapper(io.BytesIO(stdin), encoding="ascii") if isinstance(stdin, bytes) else io.StringIO(stdin)
    keep, out = sys.stdin, io.StringIO()
    sys.stdin = fake
    try:
        with contextlib.redirect_stdout(out):
            code = guard.main()
    except BaseException as e:  # noqa — main 은 어떤 입력에도 넘어지지 않아야 한다
        code = "예외 %s" % type(e).__name__
    finally:
        sys.stdin = keep
    return code, out.getvalue().encode("utf-8")


def doc_blocks():
    """스킬 · 노트에 적힌 명령 덩이(```bash · ```sh · ```powershell …) → (자리, 덩이) 들."""
    files = sorted((ROOT / ".claude" / "skills").glob("*/SKILL.md")) + [ROOT / "docs" / "notes" / "dev-deploy.md"]
    found = []
    for f in files:
        if not f.is_file():
            continue
        text = f.read_text(encoding="utf-8")
        for m in re.finditer(r"^```(?:bash|sh|shell|powershell|pwsh|ps1)[ \t]*\r?\n(.*?)^```", text, re.M | re.S):
            found.append(("%s:%d" % (f.relative_to(ROOT).as_posix(), text.count("\n", 0, m.start()) + 2), m.group(1).rstrip()))
    return found


def registered():
    """.claude/settings.json 에 적힌 이 훅의 (matcher, 명령 줄, 제한 시간 — 칸이 없으면 None) 들."""
    cfg = json.loads((ROOT / ".claude" / "settings.json").read_text(encoding="utf-8"))
    return [(entry.get("matcher", ""), h.get("command", ""), h.get("timeout"))
            for entry in cfg.get("hooks", {}).get("PreToolUse", [])
            for h in entry.get("hooks", []) if "guard-bash.py" in h.get("command", "")]


try:
    guard = load_hook()
except Exception as e:  # noqa
    print("  실패 훅을 읽지 못함 — %s: %s" % (type(e).__name__, e))
    print("\n실패 1개")
    sys.exit(1)

print("[표] 스터디의 16줄")
for no, cmd, want in TABLE:
    check_row("%2d  %s" % (no, cmd), cmd, want)

print("[더한 것] 진짜 명령은 놓치지 않고, 글자는 막지 않는다")
for name, cmd, want in MORE:
    check_row(name, cmd, want)

print("[검토] 독립 검토가 찾은 놓침 — 막을 것은 막고, 늘 쓰는 명령은 통과한다")
for name, cmd, want in REVIEW:
    check_row(name, cmd, want)

print("[주석] 주석의 글자는 막지 않고, 주석 곁의 진짜 명령은 막는다")
for name, cmd, want in COMMENTS:
    check_row(name, cmd, want)

print("[파워셸] 큰따옴표 글의 넘김 글자 — bash 는 역빗금, 파워셸은 백틱")
for name, cmd, want in POWERSHELL:
    check_row(name, cmd, want)

print("[커밋 글] 묶은 옵션 · 표지에 - 가 든 heredoc")
for name, cmd, want in MESSAGES:
    check_row(name, cmd, want)

print("[갈래] 갈래마다 한 줄")
for name, cmd, want in BRANCH:
    check_row(name, cmd, want)

print("[검증 뒤] 따옴표로 싼 실행 파일 · 괄호로 이어 적힌 git · 여러 줄 글이 닫힌 줄 · 글 돌리는 낱말 + 커밋 글 · 넘긴 따옴표")
for name, cmd, want in VERIFY:
    check_row(name, cmd, want)

print("[검증 뒤 ②] 큰따옴표 글 안의 치환 속 큰따옴표 · 여는 { ( 앞에서 끊긴 낱말 · 살아남던 갈래 둘 · 글자로 적힌 배포 명령")
for name, cmd, want in VERIFY2:
    check_row(name, cmd, want)

print("[실제 세션 뒤] 접히는 따옴표 낱말의 앞머리(빈칸이 든 빼기 경로 · 한 낱말로 싼 옵션) · 돌려 쓰기 · 조각 가르기")
for name, cmd, want in VERIFY3:
    check_row(name, cmd, want)

print("[끝 검증 뒤] 줄 끝 역빗금 · 한 줄 덩이 · 괄호 · *> · 걷지 못하는 주석 · &> · >| · git 뒤 돌려 쓰기 · 괄호 식 커밋 글")
for name, cmd, want in VERIFY4:
    check_row(name, cmd, want)

print("[autostash] pull · rebase · merge 의 --autostash · -c / git config 의 autostash 키 — 켜는 꼴만 막고 끄기 · 읽기 · 글자는 지나간다")
for name, cmd, want in AUTOSTASH:
    check_row(name, cmd, want)

print("[autostash 둘째 검토 뒤] pull · rebase · merge · config 뒤의 git · 파워셸의 따로 쓴 CR · 낱말 가운데 따옴표 · 붙은 빈 따옴표 · 값 끝 백틱 · rebase -x")
for name, cmd, want in AUTOSTASH2:
    check_row(name, cmd, want)

print("[autostash 셋째 검토 뒤] 빈 따옴표만으로 된 낱말 · 주석 안 따옴표와 CR · rebase -x 쪼개 쓰기 · 굽은 따옴표 · 따옴표 밖 넘긴 글자")
for name, cmd, want in AUTOSTASH3:
    check_row(name, cmd, want)

print("[stash] 경로 없는 git stash · --staged · save 는 막고, 경로를 준 push · 치우지 않는 하위 명령 · 글자는 지나간다")
for name, cmd, want in STASH:
    check_row(name, cmd, want)

print("[add 경로 변수] git add · stage 의 경로에 든 변수 · 치환은 막고(2026-12-27 친구 결정), 돌려 쓰기 대상 · 다른 명령의 변수 · 글자는 지나간다")
for name, cmd, want in ADDVAR:
    check_row(name, cmd, want)

print("[한계] 머리말에 적은 한계 그대로(판정이 바뀌면 머리말도 고친다)")
for name, cmd, want in LIMITS:
    check_row(name, cmd, want)

print("[문서] 스킬 · 노트에 적힌 명령 덩이는 막히지 않는다(보기로만 적는 금지 명령은 ```text 덩이에)")
blocks = doc_blocks()
if not blocks:
    print("  (건너뜀 — .claude/skills · docs/notes/dev-deploy.md 에서 명령 덩이를 찾지 못했다)")
for where, block in blocks:
    check_row("%s 덩이 통째" % where, block, PASS)
    for row in block.split("\n"):
        if re.search(r"\bgit\b|supabase|deploy-fn", row):
            check_row("%s 의 줄: %s" % (where, row.strip()[:60]), row.strip(), PASS)

print("[까닭 글] 어느 까닭으로 막는가 · 글자 때문일 때 할 일 · 커밋 두 갈래 · 길이")
for cmd, kind in KINDS:
    check("%s → %s" % (cmd, kind), guard.verdict(cmd), getattr(guard, kind, "(%s 없음)" % kind))
for kind, limit in WHY_MAX.items():
    why = getattr(guard, kind, "")
    check("%s 끝에 글자 때문일 때 할 일 한 줄" % kind, why.endswith(guard.TEXT_HINT) and why.count(guard.TEXT_HINT) == 1, True)
    check("%s 길이 %d자 — %d자 안" % (kind, len(why), limit), len(why) <= limit, True)
check("한 줄에 주석 · 커밋 글 · echo 와 git commit -F 가 있다",
      [w for w in ("주석", "커밋 글", "echo", "명령 줄", "git commit -F <파일>") if w not in guard.TEXT_HINT], [])
check("WHY_COMMIT 에 두 갈래(경로를 적어 · 헝크만 담고 색인을 본 뒤 경로 없이)",
      [w for w in ("-- <파일>", "git apply --cached", "git diff --cached", "경로 없이", "파일 전체") if w not in guard.WHY_COMMIT], [])
check("WHY_ADD 에 경로를 적는 꼴", "git add -- <파일>" in guard.WHY_ADD, True)
check("WHY_DEPLOY 에 배포 가드", "python tools/deploy-fn.py" in guard.WHY_DEPLOY, True)
check("WHY_AUTOSTASH 에 까닭과 할 일(남이 담아 둔 고침 · 경로 없는 git stash 도 같다 · 친구에게 · 스킬 release 0 · 내 경로만 치우기)",
      [w for w in ("남이 담아 둔", "경로 없는 git stash", "친구에게", "release 0", "git stash push -- <내 경로>")
       if w not in getattr(guard, "WHY_AUTOSTASH", "")], [])
check("WHY_STASH 에 까닭과 할 일(남이 담아 둔 고침 · 내 경로만 치우기 · --staged 는 경로가 있어도 · 경로는 글자로)",
      [w for w in ("남이 담아 둔", "git stash push -- <내 경로>", "--staged", "경로는 글자로")
       if w not in getattr(guard, "WHY_STASH", "")], [])

print("[main] 표준 입력을 읽어 판정하고, 못 읽으면 막지 않는다")
for name, stdin, want in MAIN:
    check(name, read_out(*call_main(stdin)), want)

print("[등록] 훅 머리말의 등록 줄 = .claude/settings.json 의 줄(명령 줄 · matcher · 제한 시간)")
try:
    reg = registered()
except Exception as e:  # noqa
    reg = None
    check(".claude/settings.json 을 읽는다", "%s: %s" % (type(e).__name__, e), "읽음")
if reg is not None:
    check("settings.json 에 이 훅이 적혀 있다", len(reg) >= 1, True)
    for matcher, command, timeout in reg:
        check("머리말에 명령 줄: %s" % command, command in (guard.__doc__ or ""), True)
        check("머리말에 matcher: %s" % matcher, '"%s"' % matcher in (guard.__doc__ or ""), True)
        # 제한 시간(초)을 바꾸면 머리말의 「"timeout": 30」 도 함께 — 칸을 지웠으면 머리말에서도 뺀다.
        if timeout is None:
            check("제한 시간 칸이 없으면 머리말에도 없다", '"timeout":' in (guard.__doc__ or ""), False)
        else:
            check("머리말에 제한 시간: %s" % timeout, '"timeout": %s' % timeout in (guard.__doc__ or ""), True)

# 프로세스는 한 번에 하나씩만 띄운다(스레드로 미리 한꺼번에 띄워 두지 않는다) — 한꺼번에 띄우면 윈도에서 띄우기 하나가
# 꼭 5초씩 멈추는 때가 있었다(2026-12-25 · 파이썬 3.14: 6개씩 4번에 4~5번 멈춤 · 하나씩 120번에는 0번).
print("[훅 프로세스] 진짜 프로세스로 끝에서 끝까지")
for name, data, env, want in PROCESS:
    try:
        got = read_out(*run_hook(data, env))
    except Exception as e:  # noqa
        got = "오류(%s)" % type(e).__name__
    check(name, got, want)

print("[속도] 어떤 입력도 판정 %g초 안(판정 함수를 직접 불러 잰다)" % SPEED_LIMIT)
# heredoc 커밋 글 여는 꼴 — stash 낱말이 없는 줄은 접은 사본 둘(커밋 글만 · 모두)이 같아 겹친 것을 뺀다(_scan 을 bash 2번 · 파워셸
# 4번 · 2026-12-26 리뷰 뒤 — 접은 글에 변수 표시를 늘 남기던 판은 3번 · 6번이라 20만 자 7000개 꼴이 1.3배 느렸다)
_scans, _real_scan = [0], guard._scan


def _count_scan(*args, **kw):
    _scans[0] += 1
    return _real_scan(*args, **kw)


guard._scan = _count_scan
try:
    for _ps, _want in ((False, 2), (True, 4)):
        _scans[0] = 0
        guard.verdict("git commit -m \"$(cat <<'EOF'\n" * 50, _ps)
        check("heredoc 여는 꼴 50개 — _scan %d번(%s)" % (_want, "파워셸" if _ps else "bash"), _scans[0], _want)
finally:
    guard._scan = _real_scan
took = speed_run()
for name, _, _ in speed_cases():
    if name in took:
        check("%s — %.2f초" % (name, took[name]), took[name] < SPEED_LIMIT, True)
    else:
        check("%s — 끝나지 않음(앞의 것에서 멈췄을 수 있다)" % name, False, True)

print()
print("시험 %d개 · %.1f초" % (count, time.perf_counter() - T0))
if fails:
    print("실패한 줄:")
    for name in fails:
        print("  - " + name)
print("모두 통과" if not fails else "실패 %d개" % len(fails))
sys.exit(1 if fails else 0)
