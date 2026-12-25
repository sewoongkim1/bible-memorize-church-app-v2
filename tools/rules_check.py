# -*- coding: utf-8 -*-
r"""경로 조건 규칙(.claude/rules/ 아래 md) 검사 — tools/preflight.py 의 [규칙] 이 부른다.

    check(뿌리 폴더) → {"ok": [글…], "bad": [글…], "note": [글…]}

    bad  = 배포를 멈출 것(글마다 「무엇을 하라」가 있다) · ok = 통과 한 줄 · note = 알림(배포는 막지 않는다)
    찍지 않고 돌려주기만 한다 · 표준 라이브러리만 · 파이썬 3.8 부터 · 윈도와 리눅스 양쪽
    시험: python tests/rules-check.test.py · 규칙 파일 쓰는 법은 이 머리 주석이 원본이다(실패 글의 HOWTO 가 여기를 가리킨다)

경로 조건 규칙은 머리말 paths 에 맞는 파일을 Claude 가 읽을 때만 문맥에 붙는다(2026-12-25). 여기서 막는 것:
  ① 머리말(--- … ---)이 없거나 YAML 이 깨지면 Claude Code 는 오류 없이 그 규칙을 **세션마다 조건 없이** 읽는다
  ② paths 의 패턴에 맞는 파일이 없으면(이름을 바꿨으면) 규칙이 **조용히 죽는다**
  ③ 상한이 없으면 CLAUDE.md 에서 줄인 글이 여기서 다시 자란다 — 파일 하나 1000자(친구 2026-12-25).
     하위 폴더의 CLAUDE.md · CLAUDE.local.md 도 그 폴더의 파일을 읽을 때마다 붙으니 같은 상한이다 — 이름의 대소문자가 달라도 센다
     (윈도 · 맥은 claude.md 를 그 이름으로 연다). 뿌리 CLAUDE.md 는 preflight [길이] 가 보고, .claude/CLAUDE.md 는 뿌리 것과 같은
     자리라 여기서 세지 않고 알리기만 하며, 뿌리 CLAUDE.local.md 도 같은 자리라 세지 않는다(셋 다 UTF-8 로 읽히는지와 ④ 는 여기서 본다).
  ④ 본문의 @경로 는 그 파일을 **통째로 가져온다** — 가져온 글은 ③ 의 상한에도 preflight [길이] 의 상한에도 세이지 않는다.
     조건 규칙이 가져온 글은 그 규칙이 붙지 않아도 세션을 열 때부터 읽힌다(2026-12-25 실제 세션 · 아래 「근거」).
     규칙 파일 · 하위 CLAUDE.md · 뿌리 자리의 CLAUDE.md(.claude/CLAUDE.md · 뿌리 CLAUDE.local.md 도) 본문에서 저장소 파일을 가리키는 @경로 를 막는다.
     @ 앞의 글자는 가리지 않고(백틱 · 괄호 · 굵은 글 · 글자에 붙은 @ 도), 경로 뒤에 붙은 마크다운 표시에서 끊은 앞토막도 대 본다 —
     Claude Code 가 어느 꼴을 가져오는지는 아래 「근거」(이 검사가 더 넓게 막는다 — 안전한 쪽). 노트는 `docs/notes/x.md` 처럼 @ 없이 경로만 적는다.
     막는 것은 @ 뒤가 진짜 파일일 때만이다(메일 주소 · 없는 이름은 통과). 가리키는 파일이 아직 커밋 전이면 알림이다(아래 「판정」).
     .gitignore 된 파일(디스크에만 있다 — .git 안 · 폴더 훑기가 빼는 node_modules 안도 같다)을 가리켜도 실패다 — 2.1.206 코드로는 .gitignore 를 보지 않고 가져온다(그 파일이 없는 PC · Actions 는 통과).

⚠️ 머리말은 **일부러 좁게** 받는다 — 이 꼴 하나뿐이다.

        ---
        paths:
          - "패턴"
          - '패턴'
        ---

  그 안에는 「paths:」 한 줄 · 항목 줄(빈칸 들여쓰기 + 「- 」 + 따옴표로 싼 패턴 · 닫는 따옴표 뒤에는 빈칸만 ·
  큰따옴표 안에 역빗금과 큰따옴표 없음) · 빈 줄 · 첫 칸이 # 인 주석 줄만 둘 수 있다.
  보이지 않는 글자(탭을 뺀 제어 글자 · U+2028 · U+2029 · U+FEFF)는 머리말 어디에도 둘 수 없다 — YAML 이 받지 않거나 줄바꿈으로 읽는다.
  Claude Code 는 더 많은 꼴을 받는다(따옴표 없는 글 · 한 줄 목록 [ … ] · 쉼표로 이은 글 · 다른 키 · 항목 뒤 주석 · 탭 들여쓰기).
  그러나 줄 단위 검사로는 그 꼴들이 YAML 로 맞는지 가릴 수 없다 — `  - *.html` 은 눈에는 멀쩡한데 YAML 에서 맨 앞 * 가
  별칭 표시라 깨지고, 그러면 ① 이 된다(옛 검사는 이것을 통과시켰다). **꼴을 넓히지 말 것** — 파서를 키우면 그 구멍이 다시 생긴다.

패턴 읽는 법(공식 문서의 표와 실제 세션으로 확인 · gitignore 방식):
  빗금이 없으면 어느 폴더의 파일에도 맞는다("*.html" 은 자료/ 아래에도) · 빗금이 있으면 뿌리부터("/*.html" 은 뿌리 바로 아래만) ·
  "guide/**/*.html" 은 guide/index.html 에도 · 맞은 것이 폴더면 그 아래도 맞는다 · 대소문자는 가리지 않는다.
  Claude Code 가 패턴 하나를 다듬는 차례 그대로 읽는다(아래 「근거」 · pattern_re):
    ① {a,b} 를 펼친다 — 갈래마다 앞뒤 빈칸을 뗀다("*.{ ts, tsx }" = "*.ts" 와 "*.tsx"). 펼친 것이 PIECES_MAX(64)개를 넘으면 막는다.
    ② 펼친 것마다 끝의 /** 를 뗀다 — 그래서 "supabase/**" 는 "supabase" 와 **같다**: 빗금이 안 남으니 뿌리의 supabase/ 만이 아니라
       어느 폴더 아래의 supabase 에도 맞는다(뿌리 것만 뜻하면 "/supabase" 로 적는다). 떼고도 빗금이 남는 "docs/notes/**" 는 뿌리부터다.
    ③ 빗금 기준은 펼친 것마다 따로 정한다 — "{js/a.js,page.html}" 의 page.html 은 어느 폴더에 있든 맞는다.
  ** 는 빗금(이나 처음 · 끝)에 붙어 있을 때만 폴더를 넘는다 — "a**b" 는 "a*b" 와 같다.
  [ ](문자 묶음) · 겹친 { } · 역빗금 · ! 로 시작하는 패턴(빼기)은 이 검사가 옮기지 못해 쓰지 못하게 막는다.
  여는 { 없이 온 } 도 막는다 — Claude Code 는 거기서 깊이를 0 아래로 내려 그 뒤의 쉼표를 여기와 다르게 나눈다(닫히지 않은 { 는 글자 그대로라 받는다).
  한 이름(빗금 사이) 안의 별표 묶음이 STARS_MAX(4)개를 넘는 패턴도 막는다 — 맞춰 보는 정규식이 되짚다 선다(안 맞는 'a' 50자 이름
     하나에 "*a*a*a*a*a*a*a*b" 는 5초 · 80자면 1분을 넘는다 · 상한은 이름 단위라 별표 묶음이 여럿인 이름이 여러 개면 경우 수가 곱으로
     늘어 `*?*?*?*?` 꼴 이름 셋은 분 단위다 — 2026-12-25 잼 · preflight 가 서면 그 패턴을 줄로 나눈다).
  ./ · ../ 로 시작하는 패턴(어느 파일에도 안 맞는다)과 # 로 시작하는 패턴(주석으로 버려진다)은 죽은 까닭을 말하며 막는다.
  ⚠️ Claude Code 판마다 다르게 읽을 수 있는 꼴도 막는다 — 끝이 **/ 인 패턴("js/**/") · 별표 셋 이상(***) · 잇단 **/**/ · 빈 중괄호 { } ·
     펼친 패턴의 끝 빈칸("docs /**" · "a {,b}" — ignore 꾸러미가 끝 빈칸을 떼는데 어느 글자까지 떼는지가 판마다 다르다).
     Claude Code 는 맞추기를 ignore 꾸러미에 맡기는데 그 꾸러미가 판마다 다르다: 2.1.206 에 묶인 것(= 7.0.5)은 "js/**/" 를
     js/ 아래 모두로 읽고(실제 세션에서 js/relay.js 에 붙었다), 지금 판(7.0.18)은 js/ 아래 폴더 안의 것으로만 읽는다.
     한 판에 맞춰 통과시키면 다른 판에서는 죽은 규칙이거나 뜻이 넓어지므로, 갈릴 수 있는 꼴은 받지 않는다(pattern_problem —
     같은 꼴 안에서도 두 판이 같게 읽는 패턴이 있다: "a/***" · "**/" 는 같고 "***/a" · "js/**/" 는 갈린다. 꼴째로 막는다).
  알려진 차이(막지 않는다): 대소문자 접기와 ? 는 드문 글자에서 ignore 꾸러미와 다르다 — K(U+212A) · ſ · İ 같은 글자는 여기서만
     k · s · i 와 같고, BMP 밖 글자(그림 글자) 하나는 ignore 에서 ? 둘이다. 커밋된 경로에 그런 글자가 없어 그대로 둔다(2026-12-25).
  알려진 차이(@경로 — 더 막는다): 한글처럼 [a-zA-Z0-9._-] 밖의 글자로 시작하는 경로(~/ · / 머리는 빼고) · 글이 아닌 확장자(.png 등) ·
     HTML 주석 안 · 자기 자신은 2.1.206 코드로는 가져오지 않는데 이 검사는 막는다(안전한 쪽 — `@./자료/x.md` 꼴은 가져온다 · 실제 세션으로는
     재지 않았다).
  「맞는 파일이 하나라도 있는가」만 본다 — 중괄호의 갈래 하나가 죽어 있어도 다른 갈래가 맞으면 통과한다.
  맞추기(pattern_re)는 진짜 ignore 꾸러미 두 판(7.0.5 · 7.0.18)과 무작위 패턴으로 맞대어 확인했다(2026-12-25 · 씨앗 여덟 · 받는 패턴
  1만 2천 개 × 경로 260개쯤 = 323만 쌍 — 파이썬 = 옛 판 = 지금 판, 어긋남 0). _glob · _piece_src · pattern_problem 을 고치면
  tests/rules-check.oracle.py(node 와 npm 이 있어야 돈다 · 손으로)로 다시 맞대 볼 것.

판정은 **커밋(HEAD)** 을 기준으로 한다 — Actions 는 커밋된 것만 받는다. 목록은 둘: 작업 폴더(색인 + 추적 전 파일 · .gitignore 제외)와 커밋.
  실패(bad) = 커밋된 것이 틀렸다(Actions 가 멈춘다) · 커밋된 규칙 파일을 작업 폴더에서 틀리게 고쳤다(손으로 돌릴 때 바로 보이게).
     커밋된 판이 틀렸으면 작업 폴더에서 고쳐 뒀어도 커밋하기 전에는 실패다 — 글머리가 「… 의 커밋된 판(HEAD)」이다(COMMITTED_FAILS).
  알림(note) = 커밋 밖의 일이라 Actions 는 통과한다 — 추적 전인 규칙 파일 · 추적 전인 하위 CLAUDE.md · 방금 더한 패턴과 새 파일 ·
     색인에서만 지웠거나 이름을 바꾸는 중인 파일 · @경로 가 가리키는 파일이 추적 전일 때.
     여러 세션이 한 폴더와 색인을 함께 쓰므로, 남이 쓰다 만 것이 내 푸시를 막지 않게 한다.
     그대로 커밋하면 그때 실패한다(푸시 전에 걸린다).
  git 목록을 못 받으면(git 없음 · 저장소 아님 · git 이 거부) 폴더를 훑어 작업 폴더만 본다 — 규칙 파일은 그대로 실패,
     하위 CLAUDE.md 는 알림(.gitignore 된 폴더의 것까지 훑기 때문이다). 커밋이 하나도 없는 저장소도 작업 폴더만 본다.

검사 밖(알리기만 한다): 하위 폴더의 .claude/rules/ · .claude/rules/ 안의 링크 폴더(들어가지 않는다 · 링크 파일은 본다) ·
  확장자가 .md 가 아닌 .MD 꼴. 규칙은 뿌리 .claude/rules/ 에 소문자 .md 로만 둔다.
  폴더 이름의 대소문자가 다른 규칙 폴더(.claude/Rules/ 꼴)는 알림이 아니라 실패다 — 윈도 · 맥의 Claude Code 는 규칙으로 읽는데
  이 검사(소문자 폴더만 훑는다)와 리눅스의 Actions 는 그 안을 못 본다. 글은 임시 이름을 거치는 두 걸음 git mv 를 말한다(윈도에서는
  폴더째 git mv 가 한 번에 안 된다) · 색인에서 이미 바꿨으면 「… 의 커밋된 판(HEAD)」 실패다(COMMITTED_FAILS).
  커밋된 규칙 파일의 이름을 디스크에서 대소문자만 바꿨으면(Style.md → style.md — 윈도 · 맥의 git 은 같은 파일로 본다) 커밋된 이름으로 본다
  (git mv 로 색인에서 바꾸는 중이면 그대로 — 위 「알림」의 이름을 바꾸는 중인 파일).

Claude Code 쪽 근거(2026-12-25 · 깔린 2.1.206 의 코드로 본 것 — 판이 바뀌면 달라질 수 있다):
  · 머리말은 글의 첫 글자부터 --- 이고 그 뒤에 빈칸(탭 · CR 도 — 그래서 CRLF 도 열린다)만 오다가 LF 로 줄이 바뀌어야 열리고(BOM · 앞 빈 줄이면 머리말 없음),
    **처음 나오는 ---** 에서 닫힌다(줄 첫 칸이 아니어도). 그래서 머리말 안의 줄에 --- 가 있으면 막는다.
  · paths 는 목록의 항목도 중괄호 밖 쉼표에서 나누고 앞뒤 빈칸을 뗀 뒤 { } 를 펼친다 — 첫 { 부터 첫 } 까지를 쉼표로 갈라
    갈래마다 빈칸을 떼고 앞뒤 글에 붙이기를 되풀이한다(안이 빈 { } 와 닫히지 않은 { 는 글자 그대로). 그다음 끝의 /** 를 떼고 빈 것은 버린다.
    남은 것이 없거나 모두 ** 이면 조건 없는 규칙으로 읽는다. 맞추기는 gitignore 방식(ignore 꾸러미 · 대소문자 안 가림 ·
    읽는 파일의 경로는 .claude 의 윗폴더 기준) — 그래서 ! 는 빼기, # 는 주석이 된다.
  · 파일은 utf8 로 읽은 글을 그대로 머리말 찾기에 넣는다(BOM 을 떼는 줄이 안 보인다) — 실제 세션으로도 확인했다 → BOM_FAILS 참고.
  · 2.1.206 의 실제 세션(머리 없는 세션 · 규칙 열두 개)으로도 쟀다 — "foo/**" 는 a/foo/x.js 에, "*.{ ts, tsx }" 는 sub/y.tsx 에,
    "{js/nope.js,page.html}" 는 sub/page.html 에 붙는다. "q**r" 는 q/r 에, "./style.css" 는 style.css 에, "docs/sub/**" 는
    x/docs/sub/a.md 에 붙지 않는다. 여는 줄에 제어 글자가 있거나 BOM 이 붙었거나 따옴표 없는 * 를 쓴 규칙은 시작할 때부터 읽힌다.
  · 묶인 ignore 꾸러미는 npm 의 7.0.5 와 동작이 같다(둘을 패턴 1만 7천 개로 견줘 어긋남 0).
  · 가져오기(@경로)는 「글의 처음이나 빈칸 + @ + 빈칸 아닌 글(역빗금으로 넘긴 빈칸은 이름의 일부)」로 찾고,
    코드 블록과 백틱 구간은 건너뛰며, 경로는 그 파일의 폴더 기준으로 푼다. 저장소 안의 파일은 묻지 않고 가져온다.
    실제 세션 셋으로 쟀다(2.1.206 · 임시 저장소 · 규칙 여덟 — 모두 paths 가 "style.css"):
      도구 없이 연 세션 — 뿌리 CLAUDE.md 가 가져온 글 · 규칙 본문의 줄 머리 @경로 · 글 가운데 @경로 · 대소문자가 다른 @경로 가
        가져온 글이 **이미 읽혀 있다**(규칙 여덟의 본문 자체는 안 읽혔다). 백틱 · 괄호에 붙은 @ · 코드 블록 안 · 백틱 구간 안 ·
        그 폴더 기준으로 없는 경로는 가져오지 않았다.
      sub/x.txt 를 읽은 세션 — sub/CLAUDE.md 와 그것이 가져온 글이 함께 붙었다.
      style.css 를 읽은 세션 — 규칙 여덟이 붙었고, 가져오기는 위와 같았다.
    2.1.206 코드로 본 것 — 실제 세션으로는 재지 않았다: 위의 「글의 처음」은 본문을 마크다운으로 나눈 글 토큰마다의 처음이다.
      글 토큰은 마크다운 표시가 굵게 · 기울임 · 링크 · 백틱 구간 · HTML · 넘긴 글자를 이루는 자리에서 끊긴다(이름 안의 _ · 짝 없는
      * 처럼 표시를 이루지 않으면 이어진다 — @a_b.md 는 a_b.md). 그래서 굵게 · 링크 · 넘긴 글자 · 백틱 구간 바로 뒤의 @
      (**@x.md** · [@x.md](y) · \(@x.md · `a`@x.md)도 가져오고, 경로는 그런 표시에서 끊긴다(@x.md**필독** 은 x.md).
      경로는 앞뒤 빈칸을 떼고 푼다(넘긴 빈칸으로 끝나는 @x.md\ 도 x.md). .gitignore 는 보지 않는다.
    이 검사는 그보다 넓게 막는다(안전한 쪽) — @ 앞을 가리지 않고(_IMPORT), 토큰 그대로와 마크다운 표시 · 닫는 괄호(_CUT)에서 끊은
      앞토막을 긴 것부터 대 본다(앞에서 _CUT_MAX 번째 끊는 자리까지 — 이름 안에 끊는 글자가 그보다 많고 뒤에 표시가 붙으면 놓친다).
      코드 블록 · 백틱 구간 안의 것도 막는다. 2.1.358 로는 재지 못했다.
  · ⚠️ 새 판(VSCode 확장의 2.1.358)은 코드가 글로 남아 있지 않아 읽지 못했다. 보인 것은 펼치는 정규식 상수 하나다 — 묶음 안이
    비어도 되고 { 도 못 들어가는 꼴로 바뀌어 빈 { } 도 받는다(2.1.206 은 안에 } 아닌 글자가 하나 이상 있어야 해서 빈 { } 를
    글자 그대로 둔다 · 겹친 { } 는 이 검사가 막는다). 실제 세션으로는 지금 규칙 다섯과
    bible-note/CLAUDE.md 가 제 파일에 붙는 것만 쟀다(guide/index.html · style.css · supabase/schema.sql · js/relay.js ·
    supabase/offering_consent.sql · bible-note/render.py 를 읽으면 붙고, sw.js 에는 아무것도 안 붙는다). 드문 꼴은 재지 못했다
    (이 판은 세션 스크래치 폴더의 CLAUDE.md · 규칙을 읽지 않는다 — 시험 폴더를 거기 두면 「안 붙는다」로 잘못 읽는다).
    그래서 판마다 갈릴 수 있는 꼴은 받지 않는 쪽으로 좁혔다(위 「패턴 읽는 법」의 ⚠️).
"""
import itertools
import os
import posixpath
import re
import subprocess

RULE_MAX = 1000                 # 규칙 파일 하나 · 하위 폴더 CLAUDE.md 하나의 글자 상한
PIECES_MAX = 64                 # 패턴 하나의 { } 를 펼친 수의 상한 — 묶음이 많으면 곱으로 불어나 검사가 선다(넘으면 줄을 나누게 한다)
STARS_MAX = 4                   # 펼친 패턴의 한 이름(빗금 사이) 안 별표 묶음 수의 상한(이름 단위 — 이름이 여럿이면 곱으로 는다) — 많으면 맞춰 보는
                                # 정규식이 되짚다 선다(안 맞는 'a' 80자 이름 하나에 여섯이면 2초 · 일곱이면 20초 · 여덟이면 1분 넘게)
WIDE_NUM, WIDE_DEN = 9, 10      # 패턴 하나가 저장소 파일의 90% 이상에 맞으면 조건 없는 규칙으로 본다
#   절반 같은 낮은 문턱은 쓰지 않는다 — 자료/ 가 22% · img 가 20% 인 저장소라 폴더 하나가 자라면 멀쩡한 규칙이 걸린다.
HOWTO = "규칙 파일 쓰는 법: tools/rules_check.py 머리 주석(받는 꼴 · 패턴 읽는 법 · 상한 · 커밋 기준)"
# 맨 앞에 BOM 이 붙은 규칙 파일 — True: 실패로 한다 · False: 받아 주고 알리기만 한다. 두 갈래 모두 시험이 있다.
#   2026-12-25 실제 세션(2.1.206 · 머리 없는 세션 셋)으로 쟀다 — 머리말이 멀쩡해도 BOM 이 붙으면 그 규칙이 시작할 때부터 읽힌다
#   (BOM + 머리말 → 읽힘 · 머리말만 → 안 읽힘 · 머리말 없음 → 읽힘). PowerShell 5.1 의 > 와 Out-File 이 BOM 을 붙인다.
BOM_FAILS = True
# 커밋된 판(HEAD)이 틀렸는데 작업 폴더에서만 고쳐 둔(또는 지운) 경우 — True: 실패 · False: 알리기만 한다.
#   True 인 까닭: 그대로 푸시하면 Actions 가 커밋된 판을 받아 멈춘다(이 PC 통과 → Actions 실패). 멀쩡한 커밋을 막는 일은 없다.
#   커밋 전에 손으로 돌렸을 때 빨간 줄이 싫으면 False 로 — 두 갈래 모두 시험이 있다.
COMMITTED_FAILS = True

_BS = chr(92)                   # 역빗금 — 글 안에 역빗금 표기를 직접 적지 않으려고 따로 둔다
_BOM = chr(0xFEFF)
_ALWAYS = "이대로면 조건 없이 세션마다 읽힌다"
_SHAPE = 'paths: 아래에 한 줄에 하나씩 `  - "패턴"` 꼴로만 적는다(패턴은 따옴표로 싼다)'
_UTF8 = "UTF-8 로 읽히지 않는다 — UTF-8 로 저장할 것(메모장 · PowerShell 5.1 의 Set-Content 와 > 는 ANSI 나 UTF-16 으로 저장한다)"
_DRAFT = " · 아직 커밋 전인 파일이라 막지 않는다 — 이대로 커밋하면 실패한다"
_ACT = "(Actions 는 커밋된 판을 본다)"

_MARK = re.compile(r"---\s*\Z")                                      # 머리말을 여닫는 줄(--- 뒤에는 빈칸만)
_ITEM = re.compile(r"""( *)- +(?:"([^"\\]+)"|'([^']+)') *\Z""")      # 항목 줄 — 들여쓰기 · 큰따옴표 패턴 · 작은따옴표 패턴
_QUOTED = re.compile(r""" *- +(?:"[^"\\]*"|'[^']*')""")              # 항목 줄의 앞머리 — 닫는 따옴표까지(글을 가를 때만 쓴다)
_KEY = re.compile(r"([A-Za-z_][\w.-]*) *:")                          # 첫 칸에서 시작하는 키
_BRACE = re.compile(r"([^{]*)\{([^}]+)\}(.*)\Z", re.S)               # 첫 { } — 앞 · 안 · 뒤로 나눈다(안이 빈 { } 와는 맞지 않는다 · 2.1.206 이 펼치는 것과 같게)
_GROUP = re.compile(r"\{([^{}]+)\}")                                 # 펼쳐질 묶음 하나(갈래 수를 셀 때)
_CURLY = "\u201c\u201d\u2018\u2019"                                  # 둥근 따옴표 — 문서 편집기가 곧은 따옴표를 바꿔 놓는다
_DEEP_END = re.compile(r"(?:\A|/)\*\*/\Z")                            # 끝이 **/ — 폴더를 넘는 ** 뒤에 끝 빗금
_DEEP_TWICE = re.compile(r"(?:\A|/)\*\*/\*\*(?:/|\Z)")                 # 폴더를 넘는 ** 가 잇달아 — a/**/**/b
_VERSIONS = "Claude Code 판마다 다르게 읽힐 수 있다(묶인 ignore 꾸러미가 판마다 다르다)"
_STAR_RUN = re.compile(r"\*+")                                     # 별표 묶음 하나(* · **)
_IMPORT = re.compile(r"@((?:[^\s\ufeff\\]|\\ )+)")                  # 가져오기(@경로) 후보 — @ 앞은 가리지 않는다(Claude Code 보다 넓게 · 머리 주석 「근거」)
_CUT = re.compile(r"[*_\[\]<>()!~|\"'" + chr(96) + "\u300d\u300f\u3009\u300b]")   # 경로 뒤에 붙는 마크다운 표시 · 닫는 괄호 — 여기서 끊은 앞토막도 대 본다
_CUT_MAX = 32                   # 끊는 자리는 앞에서 이만큼까지만 본다 — 모두 대 보면 끊는 글자가 긴 토큰에서 제곱으로 늘어 검사가 선다


def _show(s, limit=60):
    """화면에 찍을 글 — 탭 · 전각 빈칸 · 끊김 없는 빈칸 · 제어 글자를 눈에 보이게 바꾸고, 길면 자른다."""
    out = []
    for ch in s[:limit]:
        if ch == "\t": out.append(_BS + "t")
        elif ch.isprintable(): out.append(ch)
        else: out.append(_BS + "u%04x" % ord(ch))
    return "".join(out) + ("…" if len(s) > limit else "")


def _clean(text):
    """BOM 을 떼고 CRLF 를 LF 로 바꾼다 → (글, BOM 이 있었나). 줄 끝이 달라도 글자 수가 윈도와 리눅스에서 같다."""
    bom = text.startswith(_BOM)
    return (text[1:] if bom else text).replace("\r\n", "\n"), bom


def _decode(raw):
    """UTF-8 로 읽는다. 아니면 None — BOM 없는 UTF-16 은 UTF-8 로도 읽히지만 NUL 이 섞여 있어 가려낸다."""
    try: text = raw.decode("utf-8")
    except UnicodeDecodeError: return None
    return None if chr(0) in text else text


def _hidden(s):
    """머리말에 둘 수 없는 보이지 않는 글자가 있으면 그 글자, 없으면 "" — 탭을 뺀 제어 글자 · U+2028 · U+2029 · U+FEFF · U+FFFE · U+FFFF.

    YAML 은 이런 글자를 받지 않거나 줄바꿈으로 읽고, 파이썬 strip() 과 자바스크립트 trim() 이 서로 다르게 뗀다.
    빈칸 판정도 갈린다 — 파이썬 정규식은 U+001C~U+001F · U+0085 를 빈칸으로 보고 자바스크립트 정규식은 보지 않는다(여는 --- 줄에서 갈린다).
    isprintable() 로 가르지 않는다 — 파이썬 판마다 유니코드 표가 달라 이 PC 와 Actions 의 판정이 갈릴 수 있다.
    """
    for ch in s:
        c = ord(ch)
        if (c < 0x20 and c != 0x09) or 0x7F <= c <= 0x9F or c in (0x2028, 0x2029, 0xFEFF, 0xFFFE, 0xFFFF):
            return ch
    return ""


# ── 머리말 ──────────────────────────────────────────────────────────
def _shape_why(line, item, pat, seen):
    """꼴이 다른 줄이 왜 안 되는지 한마디 — 글만 가른다(판정은 어느 갈래든 실패다)."""
    lead = line[:len(line) - len(line.lstrip())]
    body = line.lstrip(" ")
    if lead.strip(" ") or not line.strip():
        return "탭 · 전각 빈칸 같은 글자로는 들여쓰지 못한다(빈칸만 쓴다)"
    if item:                    # 꼴은 맞는 항목 줄
        return "패턴이 비어 있다" if not pat else "paths: 줄보다 앞에 있다 — paths: 를 먼저 적는다"
    if body.startswith("#"):
        return "주석은 첫 칸이 # 인 줄로만 적는다(들여쓴 주석은 받지 않는다)"
    if body == "-" or body.startswith("- "):
        rest = body[1:].lstrip(" ")
        q = _QUOTED.match(line)
        if q:
            tail = line[q.end():].lstrip(" ")
            if tail.startswith("#"):
                return "항목 뒤에 주석을 붙이지 못한다 — 주석은 첫 칸이 # 인 줄로만 적는다"
            return "닫는 따옴표 뒤에는 아무것도 적지 않는다(따옴표 안에 같은 따옴표도 쓰지 못한다)" if tail else "패턴이 비어 있다"
        if not rest:
            return "패턴이 비어 있다"
        if rest[0] in _CURLY:
            return "둥근 따옴표(%s%s)로는 싸지 못한다 — 곧은 따옴표(\" 또는 ')로 바꾼다" % (_CURLY[0], _CURLY[1])
        if rest[0] == '"':
            return "큰따옴표 안에 역빗금과 큰따옴표는 쓰지 못한다 — 작은따옴표로 싸거나 빗금(/)으로 적는다(닫는 따옴표가 빠졌는지도 본다)"
        if rest[0] == "'":
            return "닫는 작은따옴표가 없다"
        return "패턴을 따옴표로 싸지 않았다 — 따옴표를 빼면 * 로 시작하는 패턴에서 YAML 이 깨져 규칙이 세션마다 읽힌다"
    k = _KEY.match(line)
    if k and k.group(1) == "paths":
        return "paths: 줄에는 다른 글을 붙이지 못한다(한 줄 목록 [ ] · 쉼표로 이은 글 · 주석) — 항목은 아래 줄에 하나씩 적는다"
    if k:
        return "paths: 말고 다른 키(%s)는 둘 수 없다 — 설명은 머리말 아래 본문에 적는다" % _show(k.group(1), 20)
    return "이 검사가 받는 꼴이 아니다(키는 첫 칸에 따옴표 없이 paths: 하나뿐이다)"


def front_paths(text):
    """머리말의 paths → (패턴 목록, None). 정해진 꼴에서 벗어나면 (None, 무엇이 틀렸고 어떻게 적는지).

    text 는 _clean 을 거친 글(BOM 없음 · 줄 끝 LF). 줄 끝이 CR 하나뿐인 글은 한 줄로 보여 「머리말 없음」이 된다 —
    Claude Code 도 여는 --- 뒤에 LF 가 있어야 머리말로 읽는다.
    """
    lines = text.split("\n")
    if not _MARK.match(lines[0]) or _hidden(lines[0]):
        if _MARK.match(lines[0]) and _hidden(lines[0]) == "\r":
            # 여는 줄이 --- 와 CR 뿐이다 = 글에 LF 가 있다(CR CR LF). Claude Code 는 이 꼴에서 머리말을 찾는다 — 그 뒤 YAML 이 어떻게 읽힐지는 모른다
            return None, ("줄 끝에 CR 이 하나 더 있다(CR CR LF — CRLF 를 한 번 더 바꿔 쓴 꼴) — 줄 끝을 LF 나 CRLF 로 바꿔 다시 저장한다"
                          "(머리말이 다르게 읽혀 규칙이 조건 없이 읽힐 수 있다)")
        if lines[0].startswith("---\r"):
            return None, "줄 끝이 CR 하나뿐이라(옛 맥 꼴) 머리말을 읽을 수 없다 — 줄 끝을 LF 나 CRLF 로 바꿔 다시 저장한다(%s)" % _ALWAYS
        if lines[0].startswith("---") and _hidden(lines[0]):
            # 파이썬의 \s 는 받는데 Claude Code(자바스크립트)의 \s 는 안 받는 글자가 있다 — 그러면 머리말을 못 찾는다
            return None, ("여는 --- 줄에 보이지 않는 글자(U+%04X)가 있다 — 그 줄을 지우고 --- 만 다시 적는다"
                          "(Claude Code 가 머리말을 못 찾을 수 있다 · %s)" % (ord(_hidden(lines[0])), _ALWAYS))
        return None, "머리말이 없다 — 첫 줄을 --- 로 열고 paths: 목록을 적은 뒤 --- 로 닫는다(%s)" % _ALWAYS
    end = next((i for i in range(1, len(lines)) if _MARK.match(lines[i])), None)
    if end is None:
        return None, "머리말을 닫는 --- 줄이 없다 — paths 목록 바로 아래 줄에 --- 를 적는다(%s)" % _ALWAYS
    pats, seen, indent, wrong = [], False, None, []
    for line in lines[1:end]:
        m = _ITEM.match(line)
        pat = (m.group(2) or m.group(3)).strip() if m else ""               # 따옴표 안 앞뒤 빈칸은 Claude Code 도 뗀다
        if "---" in line: wrong.append((line, "dash", ""))
        elif _hidden(line): wrong.append((line, "hidden", "U+%04X" % ord(_hidden(line))))
        elif not line.strip(" ") or line.startswith("#"): continue          # 빈 줄 · 첫 칸 # 주석
        elif line.rstrip(" ") == "paths:":
            if seen: wrong.append((line, "twice", ""))
            seen = True
        elif not (pat and seen):                                            # 꼴이 다른 줄 · 빈 패턴 · paths: 보다 앞선 항목
            wrong.append((line, "shape", _shape_why(line, bool(m), pat, seen)))
        elif indent not in (None, m.group(1)): wrong.append((line, "indent", ""))
        else:
            indent = m.group(1)
            pats.append(pat)
    if wrong:
        line, kind, why = wrong[0]
        more = " (이런 줄이 %d개 더 있다)" % (len(wrong) - 1) if len(wrong) > 1 else ""
        if kind == "dash":      # 머리말이 그 자리에서 닫히면 아래 항목이 잘린다
            return None, "머리말 안의 '%s' 에 --- 가 있다 — 그 줄에서 --- 를 뺀다(머리말이 거기서 닫혀 아래 paths 가 잘릴 수 있다)%s" % (_show(line), more)
        if kind == "hidden":
            return None, ("머리말의 '%s' 에 보이지 않는 글자(%s)가 있다 — 그 글자를 지우고 그 줄을 다시 적는다"
                          "(YAML 이 깨지거나 패턴이 다르게 읽힌다)%s" % (_show(line), why, more))
        if kind == "twice":
            return None, "머리말에 paths: 가 두 번 있다 — 한 번만 적고 항목을 그 아래에 모은다(YAML 파서마다 다르게 읽는다)%s" % more
        if kind == "indent":
            return None, ("머리말의 '%s' 은 들여쓰기가 앞 항목과 다르다 — 항목은 모두 같은 칸에서 시작한다"
                          "(YAML 이 깨지면 규칙이 세션마다 읽힌다)%s" % (_show(line), more))
        return None, "머리말의 '%s' 을 읽을 수 없다%s — %s. %s" % (_show(line), more, why, _SHAPE)
    if not pats:
        return None, ("머리말에 paths 항목이 없다 — paths: 아래에 `  - \"패턴\"` 을 한 줄 이상 적는다"
                      "(%s · 늘 읽혀야 하는 글이면 CLAUDE.md 에 둔다)" % _ALWAYS)
    return pats, None


# ── 패턴 ────────────────────────────────────────────────────────────
def _pieces(pat):
    """패턴 하나를 Claude Code 가 펼치는 그대로 편다 — 첫 { } 를 쉼표로 갈라 갈래마다 앞뒤 빈칸을 떼고, 남은 { } 도 되풀이한다.

    펼칠 것이 없는 { }(빈 묶음 · 닫히지 않은 묶음)는 글자 그대로 남는다. 겹친 { } 는 pattern_problem 이 먼저 막는다.
    PIECES_MAX 개를 넘으면 ValueError — 묶음이 많은 패턴이 검사를 세우지 않게(이것도 pattern_problem 이 먼저 막는다).
    """
    out, todo = [], [pat]
    while todo:
        p = todo.pop()
        m = _BRACE.match(p)
        if not m:
            out.append(p)
        else:                       # 뒤집어 쌓아 앞 갈래부터 꺼낸다(차례는 Claude Code 와 같다)
            todo += [m.group(1) + alt.strip() + m.group(3) for alt in reversed(m.group(2).split(","))]
        if len(out) + len(todo) > PIECES_MAX:
            raise ValueError("중괄호를 펼치면 %d개가 넘는다" % PIECES_MAX)
    return out


def _piece_count(pat):
    """중괄호를 펼치면 패턴이 몇 개가 되는지 — 펼치지 않고 센다(묶음마다 갈래 수를 곱한다)."""
    n = 1
    for inner in _GROUP.findall(pat):
        n *= inner.count(",") + 1
    return n


def pattern_problem(pat):
    """이 검사가 받지 않는 패턴이면 까닭과 고칠 방법, 받으면 None.

    받지 않는 것은 셋이다 — 이 검사가 옮기지 못하는 꼴([ ] · 겹친 { } · 역빗금 · 짝 없는 } · ! 빼기 · 너무 많이 펼쳐지는 { } ·
    한 이름 안에 별표가 STARS_MAX 개를 넘는 것), 죽은 꼴(./ · ../ · # 머리), 그리고 Claude Code 판마다 다르게 읽을 수 있는 꼴
    (끝의 **/ · *** · 잇단 **/**/ · 빈 { } · 펼친 패턴의 끝 빈칸).
    마지막 것은 한 판에서 맞는 파일이 있어도 받지 않는다 — 다른 판에서는 죽은 규칙이거나 뜻이 넓어진다.
    pattern_re 는 여기서 None 이 나온 패턴만 옳게 읽는다.
    """
    pat = pat.strip()
    depth, nested, comma, stray = 0, False, False, False
    for ch in pat:
        if ch == "{":
            depth += 1
            nested = nested or depth > 1
        elif ch == "}":
            if depth: depth -= 1
            else: stray = True      # 여는 { 없이 온 } — Claude Code 는 깊이를 0 아래로 내려, 그 뒤의 쉼표와 { } 를 여기와 다르게 나눈다
        elif ch == "," and depth == 0: comma = True
    if "[" in pat or "]" in pat or nested:
        return "패턴에 [ ] 와 겹친 { } 는 쓰지 않는다 — 이 검사가 읽지 못한다. * · ? · {a,b} 로 풀어 적거나 패턴을 여러 줄로 나눈다"
    if _BS in pat:
        return "패턴에 역빗금(%s)은 쓰지 않는다 — 폴더는 빗금(/)으로 적는다" % _BS
    if stray:
        return "여는 { 없이 } 가 있다 — 짝을 맞추거나 지운다(Claude Code 가 그 뒤의 쉼표와 중괄호를 다르게 나눈다)"
    if comma:
        return "한 줄에 패턴 하나만 적는다 — 쉼표로 잇지 말고 줄을 나눈다(중괄호 {a,b} 안의 쉼표는 된다)"
    if "{}" in pat:
        return ("빈 중괄호 { } 는 쓰지 않는다 — Claude Code 판에 따라 다르게 읽힐 수 있다"
                "(2.1.206 은 글자 그대로 둔다 · 2.1.358 의 펼치는 정규식은 빈 묶음도 받는다). 지우거나 갈래를 채운다")
    n = _piece_count(pat)
    if n > PIECES_MAX:
        return "중괄호를 펼치면 패턴이 %d개가 된다 — %d개까지만 받는다. 줄을 나눠 적는다" % (n, PIECES_MAX)
    for p in _pieces(pat):          # 펼친 패턴마다 — Claude Code 가 gitignore 방식(ignore 꾸러미)으로 읽을 때 죽거나 뜻이 달라지는 머리
        if p.startswith("./") or p.startswith("../"):
            return ("./ · ../ 로 시작하는 패턴은 어느 파일에도 맞지 않는다 — ./ 를 뗀다"
                    "(경로는 저장소 뿌리 기준으로 적는다 · 예: \"style.css\" · \"js/relay.js\")")
        if p.startswith("!"):
            return ("! 로 시작하는 패턴(빼기)은 쓰지 않는다 — 이 검사가 읽지 못한다. "
                    "빼려던 파일이 들지 않게 패턴을 좁혀 적는다(이름이 ! 로 시작하는 파일이면 앞에 폴더를 붙인다)")
        if p.startswith("#"):
            return ("# 로 시작하는 패턴은 Claude Code 가 주석으로 버린다 — 그 줄은 없는 것과 같다. "
                    "주석이면 첫 칸이 # 인 줄로 옮기고, 이름이 # 로 시작하는 파일이면 앞에 폴더나 * 를 붙인다")
        tail = p[:-3] if p.endswith("/**") else p       # 끝의 /** 를 뗀 것 — 실제로 맞춰 보는 글
        if tail != tail.rstrip() or tail.endswith(_BOM):
            return ("펼친 패턴의 끝에 빈칸이 남는다 — 그 빈칸을 지운다(ignore 꾸러미는 끝 빈칸을 떼고 읽는데, "
                    "어느 글자까지 떼는지가 판마다 다르다)")
        # 판마다 갈리는 꼴 — 펼친 그대로와 끝의 /** 를 뗀 것을 둘 다 본다
        for q in (p, tail):
            if "***" in q:
                return "별표를 셋 이상 잇지 않는다(***) — %s. 폴더를 넘는 것은 ** 로, 이름 안의 것은 * 로 적는다" % _VERSIONS
            if _DEEP_TWICE.search(q):
                return "**/ 를 잇달아 적지 않는다(**/**/) — %s. ** 는 하나만 적는다" % _VERSIONS
            if _DEEP_END.search(q):
                return ("끝이 **/ 인 패턴은 %s — 끝의 빗금을 뗀다(\"폴더/**\" 는 그 폴더 아래 모두 — 이름 하나짜리 폴더면 "
                        "어느 깊이의 같은 이름에도 붙으니 뿌리 것만이면 \"/폴더\" · 그 아래 폴더들 안의 것만이면 \"폴더/*/*\")" % _VERSIONS)
        if any(len(_STAR_RUN.findall(name)) > STARS_MAX for name in tail.split("/")):
            return ("한 이름 안에 별표가 너무 많다(%d개까지) — 맞춰 보는 정규식이 되짚다 선다. 별표를 줄이거나 패턴을 나눈다" % STARS_MAX)
    return None


def _stars(frag, i):
    """i 에서 시작하는 별표 묶음 → (끝 자리, 폴더를 넘는 ** 인가). ** 는 앞이 처음이나 빗금이고 뒤가 끝이나 빗금일 때만 폴더를 넘는다."""
    j = i
    while j < len(frag) and frag[j] == "*": j += 1
    return j, j - i >= 2 and (i == 0 or frag[i - 1] == "/") and (j == len(frag) or frag[j] == "/")


def _glob(frag):
    """펼친 패턴 조각 → 정규식 글(gitignore 방식). 빗금에 붙지 않은 별표 둘("a**b")은 * 하나와 같아 폴더를 넘지 못한다."""
    out, i = "", 0
    while i < len(frag):
        c = frag[i]
        if c == "*":
            j, deep = _stars(frag, i)
            if not deep: out += "[^/]*"
            elif j == len(frag): out += ".*"          # 끝의 ** — 그 아래 모두
            else:
                out += "(?:.*/)?"                     # **/ — 폴더 0개 이상(잇단 **/**/ 는 pattern_problem 이 막는다)
                j += 1
            i = j
        elif c == "?": out += "[^/]"; i += 1
        else: out += re.escape(c); i += 1             # { } 는 pattern_re 가 이미 펼쳤다 — 남은 것은 글자 그대로다
    return out


def _piece_src(p):
    """펼친 패턴 하나 → 정규식 글. 빗금이 앞이나 가운데에 없으면 어느 폴더든, 있으면 뿌리부터(끝 빗금은 세지 않는다)."""
    if "//" in p:
        return "(?!)"                                 # 빈 폴더 이름 — 어느 경로에도 맞지 않는다(ignore 꾸러미도 그렇다)
    head = "" if p.startswith("/") or "/" in p.strip("/") else "(?:.*/)?"
    p = p.lstrip("/")
    if p.endswith("/"): p += "**"                     # 끝 빗금 = 폴더만 — 그 폴더 아래의 것에 맞는다(끝이 **/ 인 꼴은 pattern_problem 이 막는다)
    # 끝의 (?:/.*)? — 맞은 것이 폴더면 그 아래 파일도 맞는다(폴더 이름만 적은 패턴 · gitignore 방식)
    return head + _glob(p) + r"(?:/.*)?"


def pattern_re(pat):
    """패턴 → 뿌리 기준 빗금 경로에 .match 로 대 보는 정규식 — Claude Code 가 패턴을 다듬는 차례 그대로.

    pattern_problem 이 None 인 패턴만 넣는다(막힌 꼴은 판마다 뜻이 달라 여기서 읽는 뜻이 정해져 있지 않다).

    ① 앞뒤 빈칸을 뗀다 ② { } 를 펼친다(갈래마다 빈칸을 뗀다) ③ 펼친 것마다 끝의 /** 를 뗀다("foo/**" = "foo")
    ④ 남는 것이 없는 갈래는 버린다 ⑤ 펼친 것마다 따로 빗금 기준을 정해, 어느 하나라도 맞으면 맞는 것이다.
    떼고 나서 아무것도 안 남으면(예: "/**") 조건 없는 규칙이 되므로, 모든 파일에 맞는 것으로 쳐서 「넓은 패턴」으로 걸리게 한다.
    """
    srcs = []
    for p in _pieces(pat.strip()):                    # 너무 많이 펼쳐지면 ValueError(pattern_problem 이 먼저 막는다)
        if p.endswith("/**"): p = p[:-3]
        if p: srcs.append(_piece_src(p))
    return re.compile("(?:" + "|".join(srcs or [".*"]) + r")\Z", re.I | re.S)


# ── 본문의 @경로 ────────────────────────────────────────────────────
def _body(text):
    """머리말(--- … ---) 아래의 본문. 머리말을 여닫는 줄을 못 찾으면 글 전체가 본문이다(Claude Code 도 그때는 글 전체를 읽는다)."""
    lines = text.split("\n")
    if _MARK.match(lines[0]):
        end = next((i for i in range(1, len(lines)) if _MARK.match(lines[i])), None)
        if end is not None:
            return "\n".join(lines[end + 1:])
    return text


def _disk_finder(root):
    """git 목록에 없는 파일(.gitignore 된 것)을 디스크에서 찾는 함수 → find(소문자 경로) = 진짜 경로 또는 None.

    경로 조각마다 그 폴더의 목록을 읽어(폴더마다 한 번) 소문자로 견줘 따라 내려간다 — 윈도 · 맥처럼 대소문자는 가리지 않는다.
    os.path.isfile 로만 보지 않는다 — 윈도는 끝의 점 · 빈칸을 떼고 열어 "big.md." 도 있다고 한다.
    """
    listed = {}

    def names(d):
        if d not in listed:
            try: listed[d] = dict((n.lower(), n) for n in os.listdir(d))
            except OSError: listed[d] = {}
        return listed[d]

    def find(key):
        cur, real = root, []
        for part in key.split("/"):
            n = names(cur).get(part)
            if n is None: return None
            cur = os.path.join(cur, n)
            real.append(n)
        return "/".join(real) if os.path.isfile(cur) else None
    return find


def _imports(text, name, low_work, low_head, disk=None):
    """글 안의 @경로 가운데 저장소 파일을 가리키는 것 → (커밋된 파일을 가리키는 것들, 작업 폴더에만 있는 파일을 가리키는 것들).

    항목 = (적힌 글, 가리키는 파일). 경로는 그 글이 든 파일(name)의 폴더 기준으로 푼다 — Claude Code 가 그렇게 푼다.
    low_* = {소문자 경로: 진짜 경로} — 윈도 · 맥은 대소문자가 달라도 그 파일을 연다. low_head 가 None 이면(커밋 목록 없음) 모두 앞쪽이다.
    disk = _disk_finder 가 만든 함수 또는 None — 두 목록에 없는 파일(.gitignore 된 것 · .git 안 · 폴더 훑기가 빼는 node_modules 안)이
    디스크에 있으면 앞쪽(실패)이다.
    @ 앞은 가리지 않고, 토큰 그대로 → 마크다운 표시(_CUT)에서 끊은 앞토막을 긴 것부터(앞에서 _CUT_MAX 번째 끊는 자리까지) 대 본다.
    # 뒤는 잘라 읽고, 역빗금으로 넘긴 빈칸은 빈칸으로 읽고, 앞뒤 빈칸 · BOM 은 뗀다. 같은 파일은 한 번만 센다.
    절대 경로 · ~/ · 저장소 밖으로 나가는 경로는 이 검사가 알 수 없어 넘긴다. 없는 파일 · 폴더를 가리키면 가져오기가 아니다.
    """
    base = posixpath.dirname(name)
    hard, soft, seen = [], [], set()
    for m in _IMPORT.finditer(text):
        whole = m.group(1)
        cuts = [c.start() for c in itertools.islice(_CUT.finditer(whole), _CUT_MAX)]
        for token in itertools.chain((whole,), (whole[:i] for i in reversed(cuts))):
            path = token.split("#", 1)[0].replace(_BS + " ", " ").strip().strip(_BOM)
            if not path or path[0] in "/~":
                continue
            key = posixpath.normpath(posixpath.join(base, path)).lower()
            if key in seen:
                break
            if low_head is not None and key in low_head:
                hard.append((token, low_head[key]))
            elif key in low_work:
                (hard if low_head is None else soft).append((token, low_work[key]))
            elif disk is not None and key != ".." and not key.startswith("../") and (real := disk(key)):
                hard.append((token, real + " (목록에 없는 파일 — .gitignore 됐거나 .git · node_modules 안 · 이 PC 에서만 딸려 온다)"))
            else:
                continue
            seen.add(key)
            break
    return hard, soft


def _import_msgs(name, kind, text, low_work, low_head, disk=None):
    """본문의 @경로 → (실패 글 또는 None, 알림 글 또는 None). kind = "rule"(조건 규칙) · "sub"(하위 CLAUDE.md) · "root"(뿌리 자리의 CLAUDE.md).

    2026-12-25 실제 세션(2.1.206)으로 쟀다 — 조건 규칙 본문의 @경로 는 그 규칙이 붙지 않아도 세션을 열 때부터 가져온 글이 읽히고,
    뿌리 CLAUDE.md 의 것도 세션마다, 하위 CLAUDE.md 의 것은 그 폴더의 파일을 읽을 때 함께 붙는다. 그 세션에서 백틱 · 괄호에 붙은 @ 는
    가져오지 않았지만, 굵게 · 링크 · 넘긴 글자 · 백틱 구간 바로 뒤의 @ 는 가져온다고 2.1.206 코드로 본다(실제 세션으로는 재지 않았다 —
    머리 주석 「근거」). 그래서 이 검사는 @ 앞을 가리지 않고, 코드 블록 · 백틱 구간 안의 것도 막는다(막는 쪽이 안전하다 — 글이 고치는 법을 말한다).
    """
    why = {"rule": "조건 규칙이어도 가져온 글은 세션을 열 때부터 읽히고, 이 검사의 %d자 상한에도 들지 않는다" % RULE_MAX,
           "sub": "그 폴더의 파일을 읽을 때마다 함께 붙고, 이 검사의 %d자 상한에도 들지 않는다" % RULE_MAX,
           "root": "세션마다 함께 읽히고, preflight [길이] 의 상한에도 세이지 않는다"}[kind]
    fix = "@ 를 빼고 경로만 적는다(백틱 · 괄호 · 굵은 글 안이어도 이 검사는 가져오기로 본다)"
    out = []
    for hits, draft in zip(_imports(text, name, low_work, low_head, disk),
                           ("", "(그 파일이 아직 커밋 전이라 막지 않는다 — 함께 커밋하면 실패한다)")):
        if not hits:
            out.append(None)
            continue
        more = " (이런 @경로 가 %d개 더 있다)" % (len(hits) - 1) if len(hits) > 1 else ""
        out.append("%s — 본문의 @%s 는 %s 를 통째로 가져온다%s — %s. %s%s"
                   % (name, _show(hits[0][0]), hits[0][1], draft, why, fix, more))
    return out[0], out[1]


# ── 파일 목록 ───────────────────────────────────────────────────────
def _git(root, *args):
    """git 을 뿌리 폴더에서 부른다 → 표준 출력(bytes). git 이 없거나 실패하면 None. 색인을 고쳐 쓰지 않게 선택 잠금은 끈다."""
    try:
        r = subprocess.run(("git",) + args, cwd=root, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                           stderr=subprocess.DEVNULL, timeout=60, env=dict(os.environ, GIT_OPTIONAL_LOCKS="0"))
    except Exception:
        return None
    return r.stdout if r.returncode == 0 else None


def _names(out):
    return sorted(set(f for f in out.decode("utf-8", "replace").split("\0") if f))


def _walk(root):
    out = []
    for d, dirs, names in os.walk(root):
        dirs[:] = [x for x in dirs if x not in (".git", "node_modules")]
        out += [os.path.relpath(os.path.join(d, n), root).replace(os.sep, "/") for n in names if n != ".git"]
    return sorted(out)


def _lists(root):
    """(작업 폴더 목록, 커밋 목록 또는 None, git 으로 받았나, 커밋된 것 가운데 링크인 이름들)."""
    out = _git(root, "ls-files", "-z", "--cached", "--others", "--exclude-standard")
    if out is None:
        return _walk(root), None, False, frozenset()  # git 이 없다 · 저장소가 아니다 · git 이 거부했다
    work = _names(out)
    out = _git(root, "ls-tree", "-r", "-z", "HEAD")   # 한 줄 = 「모드 종류 해시<탭>이름」
    if out is None:
        return work, None, True, frozenset()          # 커밋이 하나도 없다
    head, links = set(), set()
    for rec in out.decode("utf-8", "replace").split("\0"):
        meta, tab, path = rec.partition("\t")
        if tab and path:
            head.add(path)
            if meta.startswith("120000"): links.add(path)   # 링크 — 커밋된 것은 가리키는 경로 글이라 내용을 견줄 수 없다
    return work, sorted(head), True, frozenset(links)


def _is_link(path):
    """링크 폴더인가 — 심볼릭 링크 · 윈도의 정션(파이썬 3.12 부터는 isjunction, 그 앞 판은 재분석 표시로 가린다)."""
    try:
        if os.path.islink(path):
            return True
        isjunction = getattr(os.path, "isjunction", None)
        if isjunction:
            return bool(isjunction(path))
        return getattr(os.lstat(path), "st_reparse_tag", 0) == 0xA0000003    # 정션(IO_REPARSE_TAG_MOUNT_POINT) — 윈도에서만 있는 칸
    except OSError:
        return False


def _rule_files(root):
    """.claude/rules/ 아래 → (.md 파일들, 들어가 보지 않은 링크 폴더들, 확장자가 .MD 꼴인 파일들) — 뿌리 기준 · 빗금.

    끝까지 훑고 점 폴더도 본다 — 이름이 x.md 인 폴더는 파일이 아니라 빠진다. 링크 파일은 가리키는 파일을 읽는다.
    링크 폴더 안으로는 들어가지 않는다 — os.walk 는 정션을 따라 들어가는데, 뿌리를 가리키는 정션이면 같은 파일을 수십 번 센다.
    """
    out, odd, links = [], [], []
    rel = lambda d, n: os.path.relpath(os.path.join(d, n), root).replace(os.sep, "/")
    for d, dirs, names in os.walk(os.path.join(root, ".claude", "rules")):
        linked = [x for x in dirs if _is_link(os.path.join(d, x))]
        links += [rel(d, x) for x in linked]
        dirs[:] = [x for x in dirs if x not in linked]
        out += [rel(d, n) for n in names if n.endswith(".md")]
        odd += [rel(d, n) for n in names if not n.endswith(".md") and n.lower().endswith(".md")]
    return sorted(out), sorted(links), sorted(odd)


def _read(root, name):
    with open(os.path.join(root, *name.split("/")), "rb") as f:
        return f.read()


def _same(a, b):
    """두 판(bytes)이 같은 글인가 — 줄 끝(CRLF · LF)만 다르면 같다고 본다. 한쪽이 없으면 다르다."""
    if a is None or b is None: return False
    if a == b: return True
    ta, tb = _decode(a), _decode(b)
    return ta is not None and tb is not None and _clean(ta) == _clean(tb)


def _head_pats(hraw):
    """커밋된 판의 paths → 패턴 묶음. 커밋된 판을 못 받았으면 None(있다고 본다) · 깨져 있으면(지금 고치는 중) 빈 묶음."""
    if hraw is None: return None
    text = _decode(hraw)
    if text is None: return frozenset()
    return frozenset(front_paths(_clean(text)[0])[0] or ())


# ── 검사 ────────────────────────────────────────────────────────────
def _check_pattern(label, pat, work, head, in_head, bad, note):
    shown = _show(pat)
    why = pattern_problem(pat)
    if why:
        bad.append('%s — paths 의 "%s": %s' % (label, shown, why))
        return
    rx = pattern_re(pat)
    hit = [f for f in work if rx.match(f)]
    cnt = len(hit) if head is None else sum(1 for f in head if rx.match(f))   # Actions 가 보는 것은 커밋 목록이다
    if not hit:
        if head is not None and cnt:                  # 색인에서만 지웠거나 이름을 바꾸는 중 — 커밋은 멀쩡하다
            note.append('%s — paths 의 "%s" 에 맞는 파일이 작업 폴더에 없다(커밋에는 아직 있어 막지 않는다) — 지웠거나 이름을 바꾸는 중이면 '
                        '이 규칙의 paths 도 같은 커밋에서 고친다 · 그대로 커밋하면 실패한다' % (label, shown))
        else:
            bad.append('%s — paths 의 "%s" 에 맞는 파일이 없다 — 규칙이 조용히 죽는다. 이름을 바꿨으면 이 규칙 파일의 paths 를 새 이름으로 고치고, '
                       '없앤 기능이면 그 줄을 뺀다(커밋되는 파일에 맞아야 한다 · .gitignore 된 파일은 세지 않는다)' % (label, shown))
        return
    judge = work if head is None else head
    if head is not None and cnt == 0:
        if in_head(pat):
            bad.append('%s — paths 의 "%s" 에 맞는 파일이 작업 폴더에만 있다: %s — 규칙 파일과 같은 커밋에 넣는다(Actions 는 커밋된 파일만 본다)'
                       % (label, shown, hit[0]))
        else:
            note.append('%s — paths 의 "%s" 에 맞는 파일(%s)이 아직 커밋 전 — 규칙 파일과 맞는 파일을 같은 커밋에 넣을 것' % (label, shown, hit[0]))
    elif cnt * WIDE_DEN >= len(judge) * WIDE_NUM:
        bad.append('%s — paths 의 "%s" 은 저장소 파일 %d/%d 에 맞는다 — 조건 없는 규칙과 같다. 폴더나 확장자로 좁히거나, '
                   '늘 읽혀야 하는 글이면 CLAUDE.md 에 둔다' % (label, shown, cnt, len(judge)))


def _judge(label, text, bom, work, head, in_head, skip, bad, note, low):
    """규칙 글 하나를 본다(BOM · 머리말 · 패턴마다 맞는 파일 · 길이 · 본문의 @경로) → 머리말에서 읽은 패턴 목록(못 읽었으면 None).

    text 는 _clean 을 거친 글. in_head(패턴) = 커밋된 판에도 있는 패턴인가. skip = 보지 않고 넘길 패턴들.
    low = (작업 폴더의 {소문자 경로: 경로}, 커밋의 것 또는 None, 디스크에서 찾는 함수 또는 None) — @경로 가 가리키는 파일을 찾을 때 쓴다.
    """
    if bom and BOM_FAILS:
        bad.append("%s — 맨 앞에 BOM 이 있다 — BOM 없는 UTF-8 로 다시 저장할 것"
                   "(Claude Code 가 머리말을 못 찾아 조건 없이 세션마다 읽힌다)" % label)
    elif bom:
        note.append("%s — 맨 앞에 BOM 이 있다. 이 검사는 받아 주지만 Claude Code 는 머리말을 못 찾아 이 규칙을 조건 없이 읽을 수 있다"
                    " — BOM 없는 UTF-8 로 다시 저장할 것" % label)
    pats, err = front_paths(text)
    if err:
        bad.append("%s — %s" % (label, err))
    for pat in pats or ():
        if pat not in skip:
            _check_pattern(label, pat, work, head, in_head, bad, note)
    if len(text) > RULE_MAX:
        bad.append("%s 가 %d자 — %d자를 넘었다. 사연은 docs/notes/ 로 옮기고 여기에는 주의 한두 줄과 노트 경로만 둔다"
                   "(경로 앞에 @ 는 붙이지 않는다 — 붙이면 그 노트가 통째로 딸려 온다)" % (label, len(text), RULE_MAX))
    hard, soft = _import_msgs(label, "rule", _body(text), *low)
    if hard: bad.append(hard)
    if soft: note.append(soft)
    return pats


def _sub_problem(name, raw, kind, low_work, low_head, disk=None):
    """CLAUDE.md 한 판(bytes) → (틀렸으면 그 글, 알림 글). 멀쩡하거나 없으면 (None, None).

    kind "sub" = 하위 폴더의 것(글자 판 · 길이 · 본문의 @경로) · "root" = 뿌리 자리의 것(글자 판 · @경로 — 길이는 preflight [길이] 가 본다).
    """
    if raw is None: return None, None
    text = _decode(raw)
    if text is None:
        return "%s — %s" % (name, _UTF8), None
    text = _clean(text)[0]
    if kind == "sub" and len(text) > RULE_MAX:
        return ("%s 가 %d자 — %d자를 넘었다. 그 폴더의 파일을 읽을 때마다 붙는다. 주의 한두 줄과 노트 경로만 둔다"
                "(경로 앞에 @ 는 붙이지 않는다)" % (name, len(text), RULE_MAX)), None
    return _import_msgs(name, kind, text, low_work, low_head, disk)


def _core(msg):
    """@경로 글에서 끝의 「(이런 @경로 가 N개 더 있다)」를 뗀 몸통 — 커밋된 판과 작업 폴더의 판이 같은 것을 말하는지 견줄 때 쓴다."""
    return (msg or "").split(" (이런 @경로 가", 1)[0]


def _late(name, msg, on_disk):
    """커밋된 판이 틀렸다는 글 — 작업 폴더의 판을 본 글(msg)의 글머리를 바꾸고 무엇을 커밋할지 붙인다."""
    todo = "작업 폴더의 판은 다르다 — 고쳤으면 그 파일을 커밋할 것" if on_disk else "작업 폴더에서는 지워졌다 — 지운 것을 커밋할 것"
    return "%s 의 커밋된 판(HEAD)%s · %s%s" % (name, msg[len(name):], todo, _ACT)


def check(root):
    """뿌리 폴더의 경로 조건 규칙과 하위 CLAUDE.md 를 본다 → {"ok": […], "bad": […], "note": […]}."""
    ok, bad, note = [], [], []
    work, head, by_git, head_links = _lists(root)
    if not by_git:
        note.append("git 목록을 못 받아 폴더를 훑었다 — .gitignore 된 파일까지 세고, 커밋된 파일인지는 가리지 못한다")
    head_set, work_set = set(head or ()), set(work)
    late = bad if COMMITTED_FAILS else note           # 커밋된 판이 틀렸을 때 글이 갈 곳
    # @경로 가 가리키는 파일을 찾는 표 — 윈도 · 맥은 대소문자가 달라도 그 파일을 연다(커밋된 파일은 low_head 가 먼저 받는다)
    low_work = dict((f.lower(), f) for f in sorted(work_set, reverse=True))
    low_head = dict((f.lower(), f) for f in sorted(head_set, reverse=True)) if head is not None else None
    # git 목록에는 .gitignore 된 파일이 없다 — Claude Code 는 .gitignore 를 보지 않고 가져오니 디스크에서 한 번 더 찾는다.
    # 작업 폴더의 판에만 쓴다 — 커밋된 판을 볼 때 쓰면 추적 전(무시되지 않은) 파일까지 「.gitignore 된 파일」로 적는다.
    # git 목록이 없을 때(폴더 훑기)도 만든다 — 훑기(_walk)는 .git · node_modules 안을 빼니 그 안을 가리키는 @경로 를 놓친다.
    disk = _disk_finder(root)

    rules, links, odd = _rule_files(root)
    in_head = set(f for f in head_set if f.startswith(".claude/rules/") and f.endswith(".md"))
    low_rule = dict((f.lower(), f) for f in in_head)

    def as_head(n):
        """디스크 이름이 커밋된 이름과 대소문자만 다르고 그 이름으로도 열리면(윈도 · 맥 — git 도 같은 파일로 본다 · status 는 M) 커밋된 이름으로 본다.
        두 이름이 함께 있거나 커밋된 이름으로 안 열리면(리눅스) · 디스크 이름이 색인에 있으면(git mv 로 바꾸는 중 — 알림) 디스크 이름 그대로다."""
        h = low_rule.get(n.lower())
        return (h if h and n not in head_set and n not in work_set and h not in rules and os.path.isfile(os.path.join(root, *h.split("/")))
                else n)
    on_disk = set(as_head(n) for n in rules)
    npat, longest, skipped, drafts = 0, (0, ""), 0, 0
    for name in sorted(on_disk | in_head):
        committed = name in head_set
        hraw = _git(root, "cat-file", "blob", "HEAD:./" + name) if committed else None
        if committed and hraw is None:
            note.append("%s — 커밋된 판을 읽지 못했다 — 작업 폴더의 판만 봤다" % name)

        # 작업 폴더의 판
        wraw, wpats, fbad, fnote = None, None, [], []
        if name in on_disk:
            try:
                wraw = _read(root, name)
            except OSError as e:
                skipped += 1
                note.append("%s — 읽지 못해 건너뛰었다(%s)" % (name, type(e).__name__))
        if wraw is not None:
            text = _decode(wraw)
            if text is None:                          # 그 파일만 실패로 하고 다음 파일로 간다
                fbad.append("%s — %s" % (name, _UTF8))
            else:
                try:
                    text, bom = _clean(text)
                    known = _head_pats(hraw) if committed else frozenset()
                    wpats = _judge(name, text, bom, work, head, (lambda p, k=known: k is None or p in k), (), fbad, fnote,
                                   (low_work, low_head, disk))
                    npat += len(wpats or ())
                    longest = max(longest, (len(text), name))
                except Exception as e:                # 검사 버그 — 이 파일만 건너뛰고 나머지는 본다
                    skipped += 1
                    note.append("%s — 검사하다 넘어졌다(%s) · 이 파일만 건너뛰었다" % (name, type(e).__name__))
            if head is not None and not committed:    # 아직 커밋 전인 규칙 파일 — Actions 는 이 파일을 받지 않는다
                note += [m + _DRAFT for m in fbad]
                drafts += 1 if fbad else 0            # 통과 줄이 이 파일을 멀쩡한 것처럼 세지 않게 수를 밝힌다
            else:
                bad += fbad
            note += fnote

        # 커밋된 판 — 작업 폴더의 판과 다르거나 작업 폴더에 없으면, Actions 가 보는 그대로(커밋 목록에 대어) 한 번 더 본다
        if hraw is not None and name not in head_links and not _same(wraw, hraw):
            hbad = []
            htext = _decode(hraw)
            if htext is None:
                hbad.append("%s — %s" % (name, _UTF8))
            else:
                try:
                    htext, hbom = _clean(htext)       # 작업 폴더의 판에도 있는 패턴은 위에서 커밋 목록으로 이미 봤다
                    _judge(name, htext, hbom, head, head, (lambda p: True), frozenset(wpats or ()), hbad, [], (low_head, low_head, None))
                except Exception as e:
                    note.append("%s — 커밋된 판을 검사하다 넘어졌다(%s) · 건너뛰었다" % (name, type(e).__name__))
            fcore = set(_core(x) for x in fbad)       # 같은 @경로 를 「N개 더」만 다른 글로 두 번 찍지 않는다
            late.extend(_late(name, m, name in on_disk) for m in hbad if _core(m) not in fcore)

    # 하위 폴더의 CLAUDE.md · CLAUDE.local.md — 그 폴더의 파일을 읽을 때 붙는다. 윈도 · 맥은 대소문자가 달라도 그 이름으로 연다(claude.md).
    # 뿌리 자리의 것(CLAUDE.md · CLAUDE.local.md · .claude/CLAUDE.md — 세션마다 읽힌다)은 여기서 길이를 세지 않고(뿌리 CLAUDE.md 는
    # preflight [길이] 가 8000자로 본다) 글자 판과 본문의 @경로 만 본다.
    def memos(files):
        return set(f for f in files if f.rsplit("/", 1)[-1].lower() in ("claude.md", "claude.local.md"))

    nsub = 0
    for name in sorted(memos(work) | memos(head_set)):
        kind = "root" if name.lower() in ("claude.md", "claude.local.md", ".claude/claude.md") else "sub"
        committed = name in head_set
        wraw = None
        if name in work_set:
            try:
                wraw = _read(root, name)
                if kind == "sub": nsub += 1
            except OSError:
                pass                                  # 색인에만 남고 작업 폴더에서는 지워진 파일
        msg, soft = _sub_problem(name, wraw, kind, low_work, low_head, disk)
        if soft:
            note.append(soft)
        if msg and not by_git and kind == "sub":      # 폴더를 훑은 목록이라 .gitignore 된 폴더의 것일 수 있다
            note.append(msg + " · git 목록을 못 받아 커밋된 파일인지 몰라 막지 않는다")
        elif msg and head is not None and not committed:
            note.append(msg + _DRAFT + ("(이 저장소의 글이 아니면 .gitignore 에 넣는다)" if kind == "sub" else ""))
        elif msg:
            bad.append(msg)
        if committed and name not in head_links:
            hraw = _git(root, "cat-file", "blob", "HEAD:./" + name)
            hmsg = None if hraw is None or _same(wraw, hraw) else _sub_problem(name, hraw, kind, low_head, low_head)[0]
            if hmsg and _core(hmsg) != _core(msg):
                late.append(_late(name, hmsg, wraw is not None))

    # 이름의 대소문자가 다른 규칙 폴더(.claude/Rules/ …) — 윈도 · 맥의 Claude Code 는 규칙으로 읽는데, 이 검사(소문자 폴더만 훑는다)와
    # 리눅스(Actions)는 그 파일을 못 본다. 그대로 두면 틀린 규칙이 「아직 커밋 전」 알림으로만 지나간다.
    # 윈도에서는 폴더째 git mv 가 한 번에 안 된다(대소문자만 다른 이름 — fatal: … Invalid argument) → 임시 이름을 거치는 두 걸음을 말한다.
    for f in sorted(f for f in work_set | head_set if f.lower().startswith(".claude/rules/") and not f.startswith(".claude/rules/")):
        staged = head is not None and f in head_set and f not in work_set      # 색인에서는 이미 바꿨거나 지웠다 — 커밋만 남았다
        msg = ("%s%s — 폴더 이름의 대소문자가 다르다 — .claude/rules/ 는 소문자로 적는다(윈도에서는 폴더째 git mv 가 한 번에 안 된다 — "
               "임시 이름을 거쳐 두 번: git mv %s .claude/rules-tmp 다음 git mv .claude/rules-tmp .claude/rules). 윈도 · 맥에서는 규칙으로 읽히는데 "
               "이 검사와 Actions(리눅스)는 이 파일을 보지 못한다" % (f, " 의 커밋된 판(HEAD)" if staged else "", "/".join(f.split("/")[:2])))
        if staged: late.append(msg + " · 색인에서는 이미 바꿨거나 지웠다 — 그 변경을 커밋할 것" + _ACT)
        elif head is None or f in head_set: bad.append(msg)
        else: note.append(msg + _DRAFT)

    # 검사 밖 — 알리기만 한다
    for f in sorted(f for f in work_set if f.lower() == ".claude/claude.md"):       # 윈도 · 맥은 .claude/claude.md 도 그 자리로 연다
        note.append("%s — 뿌리 CLAUDE.md 와 같은 자리다(세션마다 읽힌다). 이 검사의 %d자 상한에도 "
                    "preflight [길이] 의 상한에도 들지 않는다 — 짧게 둘 것" % (f, RULE_MAX))
    nested = sorted(f for f in work if "/.claude/rules/" in f and f.endswith(".md"))
    if nested:
        note.append("하위 폴더의 .claude/rules/ 는 이 검사가 보지 않는다 — 규칙은 뿌리 .claude/rules/ 에만 둔다(%d개 · %s)"
                    % (len(nested), nested[0]))
    for p in links:
        note.append("%s — 링크 폴더 안은 이 검사가 보지 않는다(Claude Code 는 링크를 따라가 읽는다) — 그 안의 규칙 파일은 손으로 확인할 것" % p)
    for p in odd:
        note.append("%s — 확장자가 소문자 .md 가 아니라 이 검사가 보지 않는다 — 규칙 파일이면 이름을 .md 로 바꿀 것" % p)

    if bad:
        note.append(HOWTO)
    else:
        sub = "하위 CLAUDE.md %d개" % nsub if nsub else "하위 CLAUDE.md 없음"
        if rules:
            aside = [w % n for w, n in (("%d개는 건너뜀", skipped), ("%d개는 커밋 전이라 알림만", drafts)) if n]
            skip = " (그 가운데 %s)" % " · ".join(aside) if aside else ""
            ok.append("규칙 파일 %d개%s — 머리말 · 경로 패턴 %d개에 맞는 파일 · 길이(가장 긴 것 %s %d자 · 상한 %d) · %s"
                      % (len(rules), skip, npat, os.path.basename(longest[1]), longest[0], RULE_MAX, sub))
        else:
            ok.append("규칙 파일 없음 · " + sub)
    return {"ok": ok, "bad": bad, "note": note}
