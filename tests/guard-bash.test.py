""".claude/hooks/guard-bash.py 시험 — 준비물 없이 돈다(훅 스크립트에 도구 입력 JSON 을 표준 입력으로 넣어 본다).

  python tests/guard-bash.test.py

2026-12-25: 스터디에서 16개 명령을 넣어 보니 6개를 놓치고(`git add -u` · `git add *` · `git add :/` ·
  `git commit -am` · `git stage -A` · `git -C . add -A`) 1개를 잘못 막았다(echo 로 찍는 글자).
  앞 16줄이 그 표다(번호 그대로). 그 뒤는 고치면서 더한 것 —
  ① 따옴표 안을 가려내다 진짜 명령을 놓치지 않는지 ② 커밋 글에 규칙 이름을 적어도 막히지 않는지.
"""
import json
import subprocess
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
sys.stderr.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
HOOK = ROOT / ".claude" / "hooks" / "guard-bash.py"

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

fails = 0


def run_hook(stdin_text):
    p = subprocess.run([sys.executable, str(HOOK)], input=stdin_text.encode("utf-8"),
                       capture_output=True, timeout=30)
    return p.returncode, p.stdout.decode("utf-8", "replace")


def verdict(command, tool="Bash"):
    code, out = run_hook(json.dumps({"tool_name": tool, "tool_input": {"command": command}}))
    if code != 0:
        return "오류(종료 %d)" % code
    if not out.strip():
        return PASS
    try:
        deny = json.loads(out)["hookSpecificOutput"]["permissionDecision"] == "deny"
    except Exception:
        return "오류(출력을 못 읽음)"
    return BLOCK if deny else PASS


def check(name, got, want):
    global fails
    ok = got == want
    print(("  통과 " if ok else "  실패 ") + name + ("" if ok else "  — 기대 %s · 지금 %s" % (want, got)))
    if not ok:
        fails += 1


print("[표] 스터디의 16줄")
for no, cmd, want in TABLE:
    check("%2d  %s" % (no, cmd), verdict(cmd), want)

print("[더한 것] 진짜 명령은 놓치지 않고, 글자는 막지 않는다")
for name, cmd, want in MORE:
    check(name, verdict(cmd), want)

print("[파워셸 도구] 같은 판정")
check("PowerShell: git add -A; git commit -m 'x'", verdict("git add -A; git commit -m 'x'", "PowerShell"), BLOCK)
check("PowerShell: git add -- app.js", verdict("git add -- app.js", "PowerShell"), PASS)

print("[원칙] 입력을 읽지 못하면 막지 않는다")
code, out = run_hook("JSON 이 아닌 글")
check("깨진 입력 → 종료 0 · 출력 없음", (code, out.strip()), (0, ""))
code, out = run_hook(json.dumps({"tool_name": "Read", "tool_input": {"file_path": "a.txt"}}))
check("command 없는 도구 → 종료 0 · 출력 없음", (code, out.strip()), (0, ""))

print()
print("모두 통과" if not fails else "실패 %d개" % fails)
sys.exit(1 if fails else 0)
