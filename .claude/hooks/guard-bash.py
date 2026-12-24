#!/usr/bin/env python3
"""Claude Code PreToolUse 훅 — 사람이 잊어도 막히는 두 가지(2026-10-12 · 놓친 표기 더함 2026-12-25).

1. `supabase functions deploy` 를 직접 부르지 않는다 → `python tools/deploy-fn.py <함수> --dev|--prod`(배포 가드).
   직접 부르면 작업 트리를 통째로 올려, 남의 커밋 안 된 코드가 실리거나 낡은 체크아웃이면 남의 액션이 조용히 빠진다.
   (배포 가드는 supabase CLI 를 자기 안에서 부르므로 이 훅에 걸리지 않는다.)
2. 통째로 담는 git 명령을 쓰지 않는다 → 고친 파일 경로를 하나씩.
   - `git add`(= `git stage`) 의 `-A` · `--all` · `-u` · `--update` · 경로 자리의 `.` · `..` · `*` · `:/`
   - `git commit` 의 `-a`(`-am`) · `--all` · 경로 자리의 `.`
   - `git -C <폴더> add …` 처럼 git 과 add 사이에 옵션이 끼어도 본다.
   여러 세션이 같은 체크아웃을 쓴다 — 통째로 담으면 남의 미완성 작업이 함께 나간다(푸시 = 배포).

글자일 뿐인 것은 막지 않는다 — `echo "git add -A 는 쓰지 않는다"` · `grep "git add -A" docs/` · 커밋 글에 적은 규칙 이름
(`-m "…"` 한 줄 · `-m "$(cat <<'EOF' … EOF)"` · 파워셸 `-m @'…'@`).
⚠️ 그 대신 **확실하지 않으면 예전처럼 글자만 보고 막는다**(진짜 명령을 놓치는 것보다 낫다). 그래서 아래는 글자여도 막힌다:
   - 같은 명령 줄에 글을 명령으로 돌리는 것이 있을 때(bash·sh·eval·cmd·powershell·ssh·xargs·--exec …)
   - 따옴표 안에 `;` `&` `|` `$(` 백틱이 있을 때 · 따옴표 글이 여러 줄일 때(heredoc·here-string 커밋 글은 뺌)
   → 그런 커밋 글은 파일에 적어 `git commit -F <파일> -- <경로>` 로.
⚠️ 못 보는 것: 파일에 적어 두고 돌리는 스크립트 · 별칭(alias) · `python -c`/`node -e` 안에서 부르는 git.

등록: .claude/settings.json 의 hooks.PreToolUse 에 matcher "Bash|PowerShell" 로
      python "$CLAUDE_PROJECT_DIR/.claude/hooks/guard-bash.py"
막을 때는 permissionDecision "deny" 와 까닭을 돌려준다. 그 밖에는 아무것도 찍지 않고 0 으로 끝난다(그대로 진행).
시험: python tests/guard-bash.test.py
"""
import json
import re
import sys

WHY_DEPLOY = (
    "Edge Function 은 배포 가드로 올립니다: python tools/deploy-fn.py <함수> --dev [--allow-ahead] / --prod "
    "(직접 deploy 는 작업 트리를 통째로 올려 남의 코드가 실리거나 남의 액션이 빠집니다 · docs/notes/backend-api.md 「배포 가드」)")
WHY_ADD = (
    "git add 는 고친 파일 경로를 하나씩 적습니다(git add -- <파일>). -A · --all · -u · . · * · :/ 처럼 "
    "통째로 담으면, 여러 세션이 같은 체크아웃을 써서 남의 미완성 작업이 함께 나갑니다(푸시 = 배포).")
WHY_COMMIT = (
    "git commit 은 경로를 적어 커밋합니다(git commit -m \"...\" -- <파일>). -a(-am) · --all · 경로 자리의 . 은 "
    "추적 중인 고친 파일을 모두 담아, 여러 세션이 같은 체크아웃을 써서 남의 미완성 작업이 함께 나갑니다(푸시 = 배포).")

DEPLOY = re.compile(r"\bsupabase(?:\.cmd|\.exe)?\s+functions\s+deploy\b", re.I)

# git [-C 폴더 | -c 이름=값 | --옵션 …] add|stage|commit <인자 — 다음 명령 앞까지>
GIT = re.compile(
    r"\bgit(?:\.exe)?"
    r"(?:\s+(?:-[Cc]\s*\S+|--(?:git-dir|work-tree|namespace)\s+\S+|--[\w-]+(?:=\S+)?|-[pP]))*"
    r"\s+(?P<sub>add|stage|commit)(?![\w-])(?P<args>[^;&|\n]*)", re.I)

# 경로 자리에 오면 「전부」인 것: .  ./  ..  ../..  *  ./*  **  **/*  *.*  :/  :/.  :(top)
ALL_PATH = re.compile(
    r"^(?:(?:\.{1,2}[\\/]*)+|(?:\.{1,2}[\\/]+)*\*{1,2}(?:[\\/]+\*{1,2})?|\*\.\*|:(?:/|\(top\))[.*]?)$")

COMMIT_VALUE_LONG = {"--message", "--file", "--author", "--date", "--reuse-message", "--reedit-message",
                     "--fixup", "--squash", "--template", "--cleanup", "--trailer", "--pathspec-from-file"}

LINE_JOIN = re.compile(r"[\\`]\r?\n")                     # 줄 잇기(bash 역빗금 · 파워셸 백틱)
QUOTED = re.compile(r"""'[^'\n]*'|"(?:[^"\\\n]|\\.)*\"""")  # 한 줄 안의 따옴표 글
# 커밋 글 두 꼴 — cat 이 읽는 heredoc(따옴표 친 표지) · 파워셸 here-string. 글일 뿐이다.
MSG_HEREDOC = re.compile(
    r"""(?P<opt>(?:-m|--message)(?:=|\s*))"\$\(\s*cat\s+<<-?\s*(?P<q>['"])(?P<tag>\w+)(?P=q)[ \t]*\r?\n"""
    r"""(?P<body>.*?)\r?\n[ \t]*(?P=tag)[ \t]*\r?\n?\s*\)\"""", re.S)
MSG_HERESTRING = re.compile(r"(?P<opt>(?:-m|--message)(?:=|\s*))@'\r?\n.*?\r?\n'@", re.S)
# 글을 명령으로 돌리는 것 — 하나라도 있으면 따옴표 안도 명령으로 본다
RUNS_TEXT = re.compile(
    r"(?<![\w.-])(?:bash|sh|zsh|dash|ksh|fish|eval|cmd|powershell|pwsh|iex|invoke-expression|invoke-command|icm"
    r"|ssh|wsl|su|sudo|xargs|watch|foreach)(?:\.exe)?(?![\w.-])|--?exec\b", re.I)
RISKY_IN_QUOTES = re.compile(r"[;&|`]|\$\(")
QUOTED_GIT = re.compile(r"(?:^|[\\/])git(?:\.exe)?$", re.I)   # "C:\Program Files\Git\bin\git.exe"
TEXT = '"_"'                              # 글이 있던 자리 — 낱말 하나로 남긴다(-m 의 값 자리가 밀리지 않게)


def _clean(tok: str) -> str:
    return tok.strip("'\"").rstrip(")}`").strip("'\"")


def _add_takes_all(tokens) -> bool:
    opts = True
    for t in tokens:
        if opts and t == "--":
            opts = False
        elif opts and t.startswith("--"):
            if t in ("--all", "--update", "--no-ignore-removal"):
                return True
        elif opts and re.fullmatch(r"-[A-Za-z]+", t):
            if "A" in t or "u" in t:      # 묶어 쓴 것도(-Av · -nu) — git add 의 짧은 옵션은 값을 받지 않는다
                return True
        elif ALL_PATH.match(t):
            return True
    return False


def _commit_takes_all(tokens) -> bool:
    opts, skip = True, False
    for t in tokens:
        if skip:                          # 앞 옵션의 값(커밋 글 등)
            skip = False
        elif opts and t == "--":
            opts = False
        elif opts and t.startswith("--"):
            if t == "--all":
                return True
            skip = t in COMMIT_VALUE_LONG
        elif opts and re.match(r"-[A-Za-z]", t):
            for i, ch in enumerate(t[1:], 1):
                if ch == "a":
                    return True
                if ch in "mFCct":         # 값을 받는다 — 붙여 썼으면 나머지가 값, 아니면 다음 낱말이 값
                    skip = i == len(t) - 1
                    break
                if ch in "uS":            # 값을 붙여 쓸 수 있다(-uno · -S<키>)
                    break
        elif ALL_PATH.match(t):
            return True
    return False


def _scan(text: str):
    """따옴표를 걷어 낸 명령 줄에서 막을 것을 찾는다."""
    if DEPLOY.search(text):
        return WHY_DEPLOY
    for m in GIT.finditer(text):
        tokens = [_clean(t) for t in re.split(r"[\s<>]+", m.group("args")) if t]
        if m.group("sub").lower() == "commit":
            if _commit_takes_all(tokens):
                return WHY_COMMIT
        elif _add_takes_all(tokens):
            return WHY_ADD
    return None


def _skeleton(m) -> str:
    inner = m.group()[1:-1]
    if QUOTED_GIT.search(inner):
        return "git"
    if inner and not re.search(r"\s", inner) and not RISKY_IN_QUOTES.search(inner):
        return inner                      # 낱말 하나 — 따옴표만 벗긴다(git add "." · '-A')
    return TEXT


def _heredoc_msg(m) -> str:
    # 글 안에 표지 줄이 또 있으면 끝을 잘못 짚은 것이다 — 비우지 않는다(사이에 낀 진짜 명령을 삼키지 않게)
    if re.search(r"^[ \t]*%s[ \t]*\r?$" % re.escape(m.group("tag")), m.group("body"), re.M):
        return m.group()
    return m.group("opt") + TEXT


def verdict(cmd: str, depth: int = 0):
    """막을 까닭(글) 또는 None."""
    s = LINE_JOIN.sub(" ", cmd)
    masked = MSG_HERESTRING.sub(lambda m: m.group("opt") + TEXT, MSG_HEREDOC.sub(_heredoc_msg, s))
    runs_text = bool(RUNS_TEXT.search(QUOTED.sub(TEXT, masked)))
    if not runs_text:
        s = masked                        # 글을 명령으로 돌리는 것이 없을 때만 커밋 글을 비운다
    why = _scan(QUOTED.sub(_skeleton, s))
    if why or depth >= 3:
        return why
    for m in QUOTED.finditer(s):          # 따옴표 안 — 확실히 글일 때만 넘어간다
        inner = m.group()[1:-1]
        if re.search(r"\s", inner) and (runs_text or RISKY_IN_QUOTES.search(inner)):
            why = verdict(inner, depth + 1)
            if why:
                return why
    return None


def main() -> int:
    try:
        data = json.load(sys.stdin)
    except Exception:
        return 0  # 읽지 못하면 막지 않는다 — 훅이 고장 나서 일을 멈추게 하지 않는다
    try:
        cmd = (data.get("tool_input") or {}).get("command") or ""
        why = verdict(cmd) if isinstance(cmd, str) else None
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
