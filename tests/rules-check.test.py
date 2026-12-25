# -*- coding: utf-8 -*-
"""tools/rules_check.py 시험 — 준비물 없이 돈다(파이썬 표준 라이브러리 · git 이 있으면 [커밋 목록] 묶음까지).

    python tests/rules-check.test.py

임시 폴더에 작은 저장소 꼴(.claude/rules/x.md 와 맞는 파일들)을 지어 check(뿌리) 를 부른다. 끝나면 임시 폴더를 지운다.
독립 검토(2026-12-25)가 찾은 꼴이 그대로 들어 있다 — P1(커밋 목록) · P2(글자 판) · P3 · P5(머리말 꼴) · P4(넓은 패턴) ·
P6(글롭) · P8(문구) · P9(규칙 파일 찾기) · C10(하위 CLAUDE.md) · 검증자의 c1~c19.
재현 검증에서 남은 것도 — V1(색인에서만 지움) · V2(커밋된 판이 틀렸다) · V3 · V4(커밋 전인 파일은 알림만) · V6(시험 구멍) ·
V7(줄 꼴에 맞는 글 · 건너뛴 수) · V8(.claude/CLAUDE.md) · V9(검사 밖 알림) · V10(모듈이 빠졌다) · V11(보이지 않는 글자).
두 번째 재현 검증에서 남은 것도 — V2-1(중괄호를 Claude Code 처럼 펼친다) · V2-2(여는 줄의 보이지 않는 글자) · V2-3(끝의 /** 를 뗀다) ·
V2-4(죽은 까닭을 말한다) · V2-5(통과 줄의 커밋 전 파일) · V2-6(실패를 적은 뒤 넘어짐) · V2-7(시험 구멍). BOM 은 실제 세션으로 재서 실패로 바꿨다.
V3-1 — Claude Code 판마다 다르게 읽는 꼴(끝의 **/ · *** · 잇단 **/**/ · 빈 { })은 받지 않는다(묶인 ignore 꾸러미가 판마다 다르다).
끝 검증(2026-12-25)에서 남은 것도 — 살아남은 변이를 잡는 줄([더함]) · 펼친 조각의 끝 빈칸 · 짝 없는 } · 한 이름 안의 별표 수 ·
본문의 @경로([가져오기] — 실제 세션으로 쟀다) · CR CR LF · 정션 · claude.md / CLAUDE.local.md · 폴더 이름 대소문자 · 건너뛴 검사를 끝 줄에.
패턴 맞추기가 진짜 ignore 꾸러미 두 판과 같은지는 tests/rules-check.oracle.py 가 본다(node · npm 이 있어야 해서 따로 손으로 돌린다).

⚠️ [커밋 목록] 묶음은 임시 폴더에서 git init · commit 을 한다. 이 시험이 git 훅 안에서 불려도 진짜 저장소를 건드리지 않게
   맨 먼저 GIT_* 환경 변수를 모두 지운다(GIT_DIR 가 남아 있으면 임시 폴더의 커밋이 진짜 저장소로 간다). 설정도 빈 것으로 돌린다.
"""
import importlib.util
import io
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time

sys.dont_write_bytecode = True          # tools/__pycache__ 를 남기지 않는다
for _s in (sys.stdout, sys.stderr):
    try: _s.reconfigure(encoding="utf-8")
    except Exception: pass

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

_spec = importlib.util.spec_from_file_location("rules_check", os.path.join(ROOT, "tools", "rules_check.py"))
RC = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(RC)

# ── git 을 진짜 저장소 · 내 설정에서 떼어 놓는다 ─────────────────────
for _k in [k for k in os.environ if k.upper().startswith("GIT_")]:
    del os.environ[_k]
BASE = os.path.realpath(tempfile.mkdtemp(prefix="rules-check-"))
_HOME = os.path.join(BASE, "_home")
os.makedirs(_HOME)
open(os.path.join(_HOME, "gitconfig"), "w").close()
os.environ.update({
    "GIT_CEILING_DIRECTORIES": BASE,                        # 임시 폴더 위쪽의 저장소를 찾아 올라가지 않는다
    "GIT_CONFIG_NOSYSTEM": "1",
    "GIT_CONFIG_GLOBAL": os.path.join(_HOME, "gitconfig"),  # 빈 설정(서명 · 훅 경로 · 편집기가 끼어들지 않게)
    "HOME": _HOME, "XDG_CONFIG_HOME": os.path.join(_HOME, "xdg"),
    "GIT_TERMINAL_PROMPT": "0",
})

R = ".claude/rules/"
NOFM = "# 머리말 없음\n늘 읽히는 규칙\n"
GOOD = '---\npaths:\n  - "style.css"\n---\n\n글자색 주의 한글 본문\n'

# ── 시험대 ──────────────────────────────────────────────────────────
fails, total, _mark = [], [0], [0, 0]

def begin(title):
    print("[" + title)
    _mark[0], _mark[1] = total[0], len(fails)

def end():
    n, f = total[0] - _mark[0], len(fails) - _mark[1]
    print("  통과 %d개" % n if not f else "  %d개 가운데 실패 %d개" % (n, f))

def t(name, cond, detail=""):
    total[0] += 1
    if not cond:
        fails.append(name)
        print("  실패  %s%s" % (name, ("\n        " + detail) if detail else ""))

_seq = [0]

def put(root, files):
    """files = {빗금 경로: 글 | bytes | None(폴더)}. 글은 UTF-8 로, 줄 끝은 적힌 그대로 쓴다."""
    for rel, body in files.items():
        p = os.path.join(root, *rel.split("/"))
        if body is None:
            os.makedirs(p, exist_ok=True)
            continue
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, "wb") as f:
            f.write(body if isinstance(body, bytes) else body.encode("utf-8"))

def make(files, name=None):
    _seq[0] += 1
    root = os.path.join(BASE, name or "c%03d" % _seq[0])
    os.makedirs(root)
    put(root, files)
    return root

def rule(*pats, **kw):
    """지금 규칙 다섯과 같은 꼴 — 빈칸 둘 + 큰따옴표."""
    nl = kw.get("nl", "\n")
    return nl.join(["---", "paths:"] + ['  - "%s"' % p for p in pats] + ["---", "본문 한 줄", ""])

def fm(*lines):
    """머리말 안의 줄을 그대로 받아 규칙 파일 하나를 만든다."""
    return "\n".join(("---",) + lines + ("---", "본문 한 줄", ""))

def pad(text, n, nl="\n"):
    """글자 수(줄 끝을 LF 로 셌을 때)가 꼭 n 이 되게 본문을 채운다."""
    return text + "가" * (n - len(text.replace("\r\n", "\n")) - 1) + nl

def mine(res, key, rel):
    return [m for m in res[key] if m.startswith(rel + " ")]

def one_bad(res, rel, *subs):
    ms = mine(res, "bad", rel)
    return (len(ms) == 1 and all(s in ms[0] for s in subs),
            "기대: 실패 1건 · 들어 있을 글 %r\n        실제: %r" % (subs, ms))

def has(msgs, *subs):
    return any(all(s in m for s in subs) for m in msgs)

def ok_line(nrule, npat, longest, nchars, sub):
    return ("규칙 파일 %d개 — 머리말 · 경로 패턴 %d개에 맞는 파일 · 길이(가장 긴 것 %s %d자 · 상한 1000) · %s"
            % (nrule, npat, longest, nchars, sub))

def cleanup():
    for d, dirs, names in os.walk(BASE):          # git 이 읽기 전용으로 둔 파일을 풀고 지운다
        for n in dirs + names:
            try: os.chmod(os.path.join(d, n), 0o700)
            except OSError: pass
    shutil.rmtree(BASE, ignore_errors=True)
    if os.path.exists(BASE):
        print("  (임시 폴더를 다 지우지 못했다: %s)" % BASE)


def main():
    # ── 글롭: 패턴 읽는 법 ───────────────────────────────────────────
    begin("글롭] 패턴 읽는 법 — 공식 문서의 표 · gitignore 방식(P6)")
    for pat, path, want in [
        ("*.html", "index.html", True), ("*.html", "자료/x/a.html", True),            # 빗금이 없으면 어느 폴더든
        ("/*.html", "index.html", True), ("/*.html", "guide/index.html", False),       # 앞 빗금 = 뿌리 바로 아래만
        ("guide/**/*.html", "guide/index.html", True), ("guide/**/*.html", "guide/a/b/c.html", True),
        ("guide/**/*.html", "x/guide/index.html", False),
        ("js/*.{js,ts}", "js/a.ts", True), ("js/*.{js,ts}", "js/a.css", False),        # 중괄호는 펼친다
        ("supabase/**", "supabase/functions/api/index.ts", True),
        # V2-3 — Claude Code 는 끝의 /** 를 먼저 뗀다: "supabase/**" = "supabase"(빗금이 없어 어느 폴더 아래든)
        ("supabase/**", "docs/supabase/x.md", True), ("foo/**", "a/foo/x.js", True), ("foo", "a/foo/x.js", True), ("foo/", "a/foo/x.js", True),
        ("a/foo/**", "a/foo/x.js", True), ("a/foo/**", "b/a/foo/x.js", False),         # 떼고도 빗금이 남으면 뿌리부터
        ("supabase/**", "docs/supabase.md", False), ("supabase/**/*.sql", "docs/supabase/a.sql", False),   # 가운데 ** 는 떼지 않는다
        ("supabase/relay*.sql", "supabase/relay_claim.sql", True), ("supabase/relay*.sql", "supabase/x/relay.sql", False),
        # V2-1 — 중괄호는 갈래마다 앞뒤 빈칸을 떼고 펼친 뒤, 펼친 패턴마다 따로 빗금 기준을 정한다
        ("*.{ ts, tsx }", "x.ts", True), ("*.{ ts, tsx }", "sub/y.tsx", True), ("*.{ ts, tsx }", "x.js", False),
        ("{ js, css }/a.js", "js/a.js", True), ("{js, css}/a.js", "css/a.js", True), ("{js, css}/a.js", "x/css/a.js", False),
        ("{js/nope.js,page.html}", "sub/page.html", True), ("{js/nope.js,page.html}", "sub/js/nope.js", False),
        ("{relay.js,nope/x}", "js/relay.js", True), ("{relay.js,nope/x}", "sub/nope/x", False), ("{relay.js,nope/x}", "nope/x", True),
        ("{a,b}/{c,d}.js", "b/c.js", True), ("{a,b}/{c,d}.js", "x/b/c.js", False), ("{a,}.js", ".js", True),
        ("a{b.js", "a{b.js", True),                                                     # 닫히지 않은 { 는 글자 그대로
        ("{a,/**}", "a", True), ("{a,/**}", "zzz", False),                              # 떼고 남는 것이 없는 갈래는 버린다
        # 진짜 ignore 꾸러미 두 판(Claude Code 2.1.206 에 묶인 7.0.5 · 지금 판)과 맞대어 맞춘 꼴(2026-12-25 · tests/rules-check.oracle.py)
        #   — 죽은 규칙을 통과시키지 않게. 두 판이 다르게 읽는 꼴(끝의 **/ · *** · **/**/)은 pattern_problem 이 막는다(아래 표).
        ("a**b", "axb", True), ("a**b", "a/b", False), ("**a", "x/ya", True), ("a/**.js", "a/x.js", True), ("a/**.js", "a/b/x.js", False),
        ("j**/*", "jx/y", True), ("j**/*", "j", False),                                 # 빗금에 붙지 않은 ** 는 * 하나와 같다(폴더를 못 넘는다)
        ("a**/", "ax/y.js", True), ("a**/", "ax", False), ("a**/", "b/y.js", False),    # 빗금에 안 붙은 ** 뒤의 끝 빗금은 그냥 폴더 표시(파일 ax 는 아니다)
        ("**/a/**/b", "a/b", True), ("**/a/**/b", "x/a/y/z/b", True), ("**/a/**/b", "x/ab", False),   # 떨어져 있는 ** 둘은 된다
        ("/{a,}/js", "a/js/x", True), ("/{a,}/js", "js/x", False), ("a//b", "a/b", False),    # 빈 폴더 이름(//)이 든 갈래는 죽는다
        ("a/*", "a/x/y", True), ("a*", "x/ab/c", True), ("guide/**/*.html", "guide/a/b/c.html", True),
        ("style.css", "style.css", True), ("style.css", "x/style.css", True),
        ("style.css", "mystyle.css", False), ("style.css", "style.css.bak", False),
        ("js/relay.js", "js/relay.js", True), ("js/relay.js", "x/js/relay.js", False), ("js/relay.js", "js/relay.jsx", False),
        ("a?.js", "ab.js", True), ("a?.js", "a/.js", False),
        # P6 — 폴더 이름만 적은 패턴 · 끝 빗금 · 대소문자
        ("supabase", "supabase/a.sql", True), ("supabase", "x/supabase/a.sql", True),
        ("/supabase", "supabase/a.sql", True), ("/supabase", "x/supabase/a.sql", False),
        ("supabase/functions", "supabase/functions/api/index.ts", True), ("supabase/functions", "x/supabase/functions/a.ts", False),
        ("supabase/", "supabase/a.sql", True), ("tools", "tools/site.py", True), ("tools", "tools2/site.py", False),
        ("JS/RELAY.JS", "js/relay.js", True), ("*.HTML", "guide/index.html", True),
        # [더함] 별표 하나는 폴더를 못 넘는다 · 별표는 빈 글에도 맞는다 · 점 · + · ( ) 는 글자 그대로 · 앞뒤 빈칸은 뗀다
        ("guide/*/index.html", "guide/a/index.html", True), ("guide/*/index.html", "guide/a/b/index.html", False), ("*/b.js", "x/y/b.js", False),
        ("js/relay*.js", "js/relay.js", True), ("a.js", "axjs", False), ("a+b(c).js", "a+b(c).js", True), (" style.css ", "style.css", True),
        # 끝 검증(G-F1) — 끝의 /** 를 떼므로 "js/*/**" 는 "js/*" 다(js/ 바로 아래 파일에도 붙는다). 폴더들 안의 것만은 "js/*/*"
        ("js/*/**", "js/a.js", True), ("js/*/*", "js/a.js", False), ("js/*/*", "js/x/a.js", True), ("js/*/*", "js/x/y/a.js", True),
        ("js/**", "x/js/a.js", True), ("/js", "x/js/a.js", False), ("/js", "js/x/a.js", True),
        # 변이 뒤 — 펼친 조각의 **앞** 빈칸은 글자 그대로다(막는 것은 끝 빈칸뿐) · 이름 안의 ** 는 * 하나다. 진짜 ignore 두 판과 맞대 봤다(2026-12-25)
        ("{,a} b", " b", True), ("{,a} b", "x/ b", True), ("{,a} b", "a b", True), ("{,a} b", "b", False),
        ("a**b**c**d.js", "axbxcxd.js", True), ("a**b**c**d.js", "abcd.js", True), ("a**b**c**d.js", "a/b/c/d.js", False),
    ]:
        got = bool(RC.pattern_re(pat).match(path))
        t('"%s" 대 %s → %s' % (pat, path, want), got == want, "실제: %s" % got)
    for pat, sub in [("js/[a-m]*.js", "[ ]"), ("{a,{b,c}}.zzz", "겹친 { }"), ("js\\relay.js", "역빗금"),
                     ("js/relay.js, style.css", "한 줄에 패턴 하나"),
                     # V2-4 — 죽은 까닭을 말한다(「맞는 파일이 없다 — 이름을 바꿨으면 …」이 아니라)
                     ("./style.css", "./ 를 뗀다"), ("../style.css", "뿌리 기준"), ("!style.css", "! 로 시작"), ("#a.css", "# 로 시작"),
                     ("{!a,b}.css", "! 로 시작"), ("{#a,b}.css", "# 로 시작"), (" ./style.css", "./ 를 뗀다"),
                     ("{a,b}{c,d}{e,f}{g,h}{i,j}{k,l}{m,n}.css", "128개"),
                     # V3-1 — Claude Code 판마다 다르게 읽는 꼴(묶인 ignore 7.0.5 대 지금 판 · 펼치는 정규식)은 받지 않는다
                     ("js/**/", "끝의 빗금을 뗀다"), ("**/", "끝의 빗금을 뗀다"), ("/**/", "끝의 빗금을 뗀다"),
                     ("{a/**,b}/", "끝의 빗금을 뗀다"), ("a/**//**", "끝의 빗금을 뗀다"),      # 펼친 뒤 · 끝의 /** 를 뗀 뒤에 그 꼴이 돼도
                     ("a/***/b", "별표를 셋 이상"), ("***/b", "별표를 셋 이상"), ("a***", "별표를 셋 이상"), ("{***,a}.js", "별표를 셋 이상"),
                     ("a/**/**/b", "잇달아"), ("**/**/x", "잇달아"), ("{**,a}/**/x", "잇달아"), ("a/**/**", "잇달아"),
                     ("x{}.js", "빈 중괄호"), ("{}", "빈 중괄호"), ("a{}{b,c}", "빈 중괄호"),
                     ("a[b.js", "[ ]"), ("a]b.js", "[ ]"), ("{!a,#b}.css", "! 로 시작"), ("js\\a.js, b.css", "역빗금"),
                     ("{a,b,c,d,e}{1,2,3,4,5,6,7,8,9,10,11,12,13}.css", "65개"),
                     # 끝 검증 — G-F2 펼친 조각의 끝 빈칸(ignore 두 판이 갈린다) · G-F3 짝 없는 }(Claude Code 가 쉼표를 다르게 나눈다) ·
                     #   G-F5 한 이름 안의 별표 묶음 수(정규식이 되짚다 선다)
                     ("docs /**", "끝에 빈칸"), ("docs" + chr(9) + "/**", "끝에 빈칸"), ("a {,b}", "끝에 빈칸"),
                     ("docs" + chr(0x3000) + "/**", "끝에 빈칸"), ("docs" + chr(0xFEFF) + "/**", "끝에 빈칸"), ("{a,b} /**", "끝에 빈칸"),
                     ("}{a,b}", "여는 { 없이"), ("x}/*.{js,ts}", "여는 { 없이"), ("{a,b}}/{c,d}", "여는 { 없이"), ("a}{b,c}.js", "여는 { 없이"),
                     ("*.{js,ts}}", "여는 { 없이"), ("a}, b", "여는 { 없이"),
                     ("*a*a*a*a*a*b", "별표가 너무 많다"), ("*?*?*?*?*?.zzz", "별표가 너무 많다"), ("js/*a*a*a*a*a.js", "별표가 너무 많다"),
                     ("{x,*a*a*a*a*a}", "별표가 너무 많다"), ("a/*b*c*d*e*f/**", "별표가 너무 많다"), ("a**b**c**d**e**f", "별표가 너무 많다")]:
        why = RC.pattern_problem(pat)
        t('읽지 못하는 패턴 "%s" → 까닭에 「%s」' % (pat, sub), bool(why) and sub in why, "실제: %r" % (why,))
    for pat in ["*.html", "/*.html", "guide/**/*.html", "js/*.{js,ts}", "supabase/**", "자료/**/*.html", "a?.js", "supabase/", " style.css ",
                "*.{ ts, tsx }", "{js/nope.js,page.html}", "a!b.css", "a#b.css", ".claude/rules/*.md",
                "a**/", "**/a/**/b", "a{b.js", "{a,}.js", "{ }.js", "js/*/", "a**b",   # V3-1 의 이웃 — 판이 갈리지 않는 꼴은 그대로 받는다
                "{a,b}{c,d}{e,f}{g,h}{i,j}{k,l}.css", "js/**/**.js",
                # 끝 검증 — 막는 꼴의 이웃: 가운데 빈칸 · 갈래 안의 빈칸 · 닫히지 않은 { · 별표 넷까지 · 이름마다 하나씩인 별표
                "a b.css", "docs /x/**", "{js ,css }x/{a, }", "a{b,c", "*a*a*a*a.js", "*/*/*/*/*/*.js", "a*b*c*d*/e*f*g*h*", "*?*?*?*?.zzz",
                "{,a} b", "a**b**c**d.js"]:                      # 변이 뒤 — 앞 빈칸이 남는 조각 · 별표는 글자 수가 아니라 묶음 수로 센다(묶음 셋 · 글자 여섯)                                   # 64개까지는 받는다
        t('읽을 수 있는 패턴 "%s" → 까닭 없음' % pat, RC.pattern_problem(pat) is None, "실제: %r" % (RC.pattern_problem(pat),))
    t("중괄호를 펼친 수가 상한을 넘는 패턴도 정규식을 만들다 느려지지 않는다(막는 것은 pattern_problem)",
      RC.pattern_problem("{a,b}" * 40 + ".css") is not None)
    try:
        RC.pattern_re("{a,b}" * 7 + ".css")
        over = False
    except ValueError:
        over = True
    t("[더함] 상한을 넘는 패턴을 pattern_re 에 바로 넣으면 ValueError(끝없이 펼치지 않는다)", over)
    why = RC.pattern_problem("js/**/") or ""
    t('끝이 **/ 인 패턴의 안내 — 폴더들 안의 것만은 "폴더/*/*" · 뿌리 것만은 "/폴더"(G-F1: "폴더/*/**" 는 "폴더/*" 와 같아 틀린 안내였다)',
      '"폴더/*/*"' in why and '"/폴더"' in why and '"폴더/*/**"' not in why, "실제: %r" % why)
    for pat in ["js/**/", "a/***", "a/**/**/b"]:
        why = RC.pattern_problem(pat) or ""
        t('판마다 갈릴 수 있는 꼴 "%s" — 「읽힐 수 있다」(늘 갈리는 것은 아니다 · G-F6)' % pat, "판마다 다르게 읽힐 수 있다" in why, "실제: %r" % why)
    t("별표와 물음표가 번갈아 나오는 긴 패턴도 막는다(맞춰 보다 서지 않는다 · G-F5)", RC.pattern_problem("*?" * 30 + ".zzz") is not None)
    t("별표 상한은 넷(STARS_MAX)", getattr(RC, "STARS_MAX", None) == 4)
    res = RC.check(make({R + "a.md": rule("*a*a*a*a*a*a*b"), "a" * 44: "x", "style.css": "x"}))
    t("별표가 많은 패턴의 규칙 → 실패 1건 「별표가 너무 많다」(맞춰 보기 전에 막는다)",
      *one_bad(res, R + "a.md", '"*a*a*a*a*a*a*b"', "별표가 너무 많다", "나눈다"))
    end()

    # ── 중괄호 · 끝의 /** ────────────────────────────────────────────
    begin("중괄호 · 끝의 /**] V2-1 · V2-3 — Claude Code 가 패턴을 다듬는 차례 그대로(살아 있는 규칙을 「맞는 파일이 없다」로 막지 않는다)")
    for title, pats, files in [
        ('갈래 안의 빈칸 "*.{ ts, tsx }"', ["*.{ ts, tsx }"], ["x.ts", "y.tsx"]),
        ('갈래 안의 빈칸 "{ js, css }/a.js"', ["{ js, css }/a.js"], ["js/a.js", "css/a.js"]),
        ('뒤 갈래 앞의 빈칸 "{js, css}/a.js" — 뒤 갈래의 파일만 있다', ["{js, css}/a.js"], ["css/a.js"]),
        ('빗금 든 갈래와 안 든 갈래 "{js/nope.js,page.html}" — 하위 폴더의 page.html 만', ["{js/nope.js,page.html}"], ["sub/page.html"]),
        ('빗금 든 갈래와 안 든 갈래 "{relay.js,nope/x}" — js/relay.js 만', ["{relay.js,nope/x}"], ["js/relay.js"]),
        ('끝의 /** 를 뗀다 "foo/**" — foo 가 하위 폴더에만', ["foo/**"], ["a/foo/x.js"]),
    ]:
        fs = {f: "x" for f in files}
        fs[R + "a.md"] = rule(*pats)
        res = RC.check(make(fs))
        t(title + " → 통과", res["bad"] == [] and len(res["ok"]) == 1, "실제: %r" % res["bad"])
    res = RC.check(make({R + "a.md": rule("{js, css}/a.js"), "x/css/a.js": "x"}))
    t("펼친 갈래가 모두 죽었으면 그대로 실패", *one_bad(res, R + "a.md", '"{js, css}/a.js"', "맞는 파일이 없다"))
    res = RC.check(make({R + "a.md": rule("{a,/**}"), "a": "x", "b": "x", "c": "x", "d": "x"}))
    t('"{a,/**}" — 버려지는 갈래(/**)는 넓음 셈에 넣지 않는다 → 통과', res["bad"] == [] and len(res["ok"]) == 1, "실제: %r" % res["bad"])
    end()

    # ── 머리말: 받는 꼴 ──────────────────────────────────────────────
    begin("머리말 · 받는 꼴] 지금 다섯 파일의 꼴 · CRLF · 작은따옴표 · 들여쓰기 없는 항목 · BOM")
    body = '---\npaths:\n  - "style.css"\n---\n'
    A = [  # (파일, 내용, 패턴 수)
        ("a01.md", rule("style.css", "js/relay.js", "supabase/**"), 3),              # 지금 규칙 다섯과 같은 꼴
        ("a02.md", rule("style.css", nl="\r\n"), 1),                                 # CRLF(style.md 가 이렇다)
        ("a03.md", fm("paths:", "  - 'style.css'"), 1),                              # 작은따옴표
        ("a04.md", fm("paths:", '- "style.css"', '- "js/relay.js"'), 2),             # 들여쓰기 없는 항목
        ("a06.md", fm("# 글자색", "paths:", "", "# 화면", '  - "style.css"', "", '  - "/*.html"', "# 끝"), 2),  # 빈 줄 · 첫 칸 # 주석
        ("a07.md", '--- \npaths:  \n  - "style.css"   \n---  \n본문\n', 1),           # 줄 끝 빈칸
        ("a08.md", fm("paths:", '    -   "style.css"'), 1),                          # 더 깊은 들여쓰기 · - 뒤 빈칸 여럿
        ("a09.md", fm("paths:", '  - "supabase"', '  - "supabase/"', '  - "JS/RELAY.JS"'), 3),   # c14 — 폴더 이름만 · 끝 빗금 · 대소문자
        ("a10.md", fm("paths:", '  - "js/*.{js,ts}"', '  - "자료/**/*.html"', '  - "guide/**/*.html"'), 3),
        ("sub/a11.md", rule("style.css"), 1),                                        # 하위 폴더의 규칙 파일
        ("a12.md", pad(body, 1000), 1),                                              # c8 — 꼭 1000자
        ("a13.md", pad(body.replace("\n", "\r\n"), 1000, nl="\r\n"), 1),             # CRLF 는 LF 로 세어 1000자
        ("a15.md", fm("paths:", '  - "style.css' + chr(9) + '"'), 1),                # 따옴표 안의 탭은 받는다(YAML 도 받고 앞뒤 것은 Claude Code 가 뗀다)
        ("a14.md", fm("paths:", '  - " style.css "'), 1),                            # 따옴표 안 앞뒤 빈칸 — Claude Code 도 떼고 읽는다
    ]
    files = {"style.css": "x", "index.html": "x", "js/relay.js": "x", "js/a.ts": "x", "guide/index.html": "x",
             "supabase/a.sql": "x", "자료/소책자/a.html": "x"}
    files.update({R + n: c for n, c, _ in A})
    res = RC.check(make(files))
    for n, _c, _k in A:
        t("%s → 실패 없음" % n, mine(res, "bad", R + n) == [], "실제: %r" % mine(res, "bad", R + n))
    t("실패 0건", res["bad"] == [], "실제: %r" % res["bad"])
    want = ok_line(len(A), sum(k for _n, _c, k in A), "a13.md", 1000, "하위 CLAUDE.md 없음")
    t("통과 줄이 한 줄 · 정해진 꼴", res["ok"] == [want], "기대: %s\n        실제: %r" % (want, res["ok"]))
    t("실패가 없으면 「규칙 파일 쓰는 법」 줄이 없다", not has(res["note"], "규칙 파일 쓰는 법"), "실제: %r" % res["note"])
    t("git 저장소가 아니면 「폴더를 훑었다」를 알린다", has(res["note"], "git 목록을 못 받아", "훑었다"), "실제: %r" % res["note"])
    # c7 — BOM 붙은 UTF-8: 머리말이 멀쩡해도 Claude Code 는 그 규칙을 시작할 때부터 읽는다(2026-12-25 실제 세션으로 확인) → 실패
    BOMMED = {R + "a.md": b"\xef\xbb\xbf" + rule("style.css").encode("utf-8"), "style.css": "x"}
    t("BOM_FAILS 는 켜져 있다", RC.BOM_FAILS is True)
    res2 = RC.check(make(BOMMED))
    t("BOM 이 붙은 규칙 파일은 실패 — 「BOM 없는 UTF-8 로 다시 저장」", *one_bad(res2, R + "a.md", "BOM 이 있다", "BOM 없는 UTF-8 로 다시 저장", "세션마다 읽힌다"))
    t("그때 실패는 그 1건뿐(BOM 을 뗀 글의 머리말 · 패턴은 그대로 본다)", len(res2["bad"]) == 1 and res2["ok"] == [], "실제: %r" % res2["bad"])
    RC.BOM_FAILS = False                                 # 끄면 받아 주고 알리기만 한다
    try: res2 = RC.check(make(BOMMED))
    finally: RC.BOM_FAILS = True
    t("BOM_FAILS 를 끄면 받아 주되 알린다", res2["bad"] == [] and len(res2["ok"]) == 1
      and len(mine(res2, "note", R + "a.md")) == 1 and has(mine(res2, "note", R + "a.md"), "BOM"), "실제: %r" % (res2,))
    t("돌려주는 꼴 = ok · bad · note 글 목록", sorted(res) == ["bad", "note", "ok"]
      and all(isinstance(m, str) for k in res for m in res[k]), "실제: %r" % sorted(res))
    end()

    # ── 머리말: 막는 꼴 ──────────────────────────────────────────────
    begin("머리말 · 막는 꼴] P3 · P5 · P6 · P8 — 파일마다 실패 1건, 글에 「어떻게 적는지」")
    GEN = ("읽을 수 없다", '`  - "패턴"` 꼴로만', "따옴표")
    ALWAYS = "세션마다 읽힌다"
    B = [  # (파일, 내용, 실패 글에 들어 있을 것)
        ("b01.md", fm("paths:", "  - *.html"), GEN + ("'  - *.html'",)),             # c6 — 따옴표 없는 * (YAML 별칭)
        ("b02.md", fm("paths:", "  - **/*.html"), GEN),
        ("b03.md", fm("paths:", "  - {js,css}/*.js"), GEN),
        ("b04.md", fm("paths:", "  - !x.js"), GEN),
        ("b05.md", fm("paths:", "  - style.css"), GEN),                              # 따옴표 없는 평범한 글 — 일부러 좁혔다
        ("b06.md", fm("paths:", '\t- "style.css"'), GEN + ("\\t",)),                 # 탭 들여쓰기
        ("b07.md", fm("paths:", '\u3000\u3000- "style.css"'), GEN + ("\\u3000",)),   # 전각 빈칸
        ("b08.md", fm("paths:", '\u00a0\u00a0- "style.css"'), GEN + ("\\u00a0",)),   # 끊김 없는 빈칸
        ("b09.md", fm("paths:", '  - "js\\d.js"'), GEN),                             # 큰따옴표 안 역빗금
        ("b10.md", fm("paths:", '  - "supabase/**"  # 서버'), GEN),                  # c13 — 항목 뒤 주석
        ("b11.md", fm("paths:", '  - "style.css" x'), GEN),                          # 닫는 따옴표 뒤 글
        ("b12.md", fm('paths: "js/relay.js, style.css"'), GEN),                      # c15 — 쉼표로 이은 글
        ("b13.md", fm('paths: ["style.css"]'), GEN),                                 # 한 줄 목록
        ("b14.md", fm('paths: ["js/*.{js,ts}", "style.css"]'), GEN),
        ("b15.md", fm('paths: ["style.css"] # 메모'), GEN),
        ("b16.md", fm("paths: [", '  "style.css",', '  "js/relay.js"', "]"), GEN + ("3개 더",)),   # 여러 줄 [ ]
        ("b17.md", fm('"paths":', '  - "style.css"'), GEN),                          # 따옴표 친 키
        ("b18.md", fm("  paths:", '    - "style.css"'), GEN),                        # 들여쓴 키
        ("b19.md", fm("paths:  # 대상", '  - "style.css"'), GEN),
        ("b20.md", fm("description: 글자색", "paths:", '  - "style.css"'), GEN),     # 다른 키
        ("b21.md", fm("paths:", '  - "style.css"', 'note: "닫지 않음'), GEN),        # 다른 키의 닫지 않은 따옴표
        ("b22.md", fm("paths:", '  - "style.css"', "paths:", '  - "js/relay.js"'), ("paths: 가 두 번", "한 번만")),
        ("b23.md", fm("Paths:", '  - "style.css"'), GEN),
        ("b24.md", fm("globs:", '  - "style.css"'), GEN),
        ("b25.md", fm("paths: []"), GEN),
        ("b26.md", fm("paths:"), ("paths 항목이 없다", "한 줄 이상", ALWAYS)),
        ("b27.md", "---\n---\n본문\n", ("paths 항목이 없다", ALWAYS)),
        ("b28.md", '---\npaths:\n  - "style.css"\n본문\n', ("닫는 --- 줄이 없다", ALWAYS)),
        ("b29.md", "", ("머리말이 없다", "첫 줄을 --- 로", ALWAYS)),
        ("b30.md", "\n" + rule("style.css"), ("머리말이 없다",)),                    # 머리말 앞 빈 줄
        ("b31.md", NOFM, ("머리말이 없다", ALWAYS)),
        ("b32.md", fm("paths:", '  - "style.css"', '    - "js/relay.js"'), ("들여쓰기", "같은 칸")),
        ("b33.md", fm('  - "style.css"', "paths:"), GEN),                            # paths: 보다 앞선 항목
        ("b34.md", fm("paths:", "# --- 화면 ---", '  - "style.css"'), ("--- 가 있다", "뺀다")),
        ("b35.md", rule("style.css").replace("\n", "\r"), ("CR", "LF 나 CRLF")),     # 줄 끝이 CR 하나
        ("b36.md", fm("paths:", '  - ""'), GEN),
        ("b37.md", fm("paths:", '  - "js/[a-m]*.js"'), ("[ ]", "읽지 못한다")),      # P6 — 문자 묶음
        ("b38.md", fm("paths:", '  - "{a,{b,c}}.zzz"'), ("겹친 { }", "읽지 못한다")),
        ("b39.md", fm("paths:", "  - 'js\\relay.js'"), ("역빗금", "빗금(/)")),
        ("b40.md", fm("paths:", '  - "js/relay.js, style.css"'), ("한 줄에 패턴 하나",)),
        ("b41.md", fm("paths:", '  - "kakao/**/*.html"'), ("맞는 파일이 없다", "새 이름으로 고치", "그 줄을 뺀다")),   # P8
        ("b42.md", fm("paths:", '  - "/*.sql"'), ("맞는 파일이 없다",)),             # 뿌리 바로 아래에는 sql 이 없다
        ("b43.md", pad(body, 1001), ("1001자", "1000자를 넘었다", "docs/notes/")),   # c9
        ("b44.md", '---\npaths:\n  - "style.css"\n---\nbody\n'.encode("utf-16-le"), ("UTF-8 로 저장",)),   # BOM 없는 UTF-16
        # 재현 검증에서 남은 것 — V6(빈 줄 · 주석 · 작은따옴표 갈래의 시험 구멍) · V11(보이지 않는 글자)
        ("b46.md", fm("paths:", chr(9), '  - "style.css"'), GEN + ("들여쓰지 못한다",)),               # 탭뿐인 줄은 빈 줄이 아니다
        ("b47.md", fm("paths:", chr(0x3000), '  - "style.css"'), GEN + ("들여쓰지 못한다",)),          # 전각 빈칸뿐인 줄
        ("b48.md", fm("paths:", "  # 화면", '  - "style.css"'), GEN + ("주석은 첫 칸이 # 인 줄로만",)),   # 들여쓴 주석
        ("b49.md", fm("paths:", "  - 'it''s'"), GEN + ("닫는 따옴표 뒤",)),                            # 작은따옴표 안의 ''
        ("b50.md", fm("paths:", '  - "style.css' + chr(0x0C) + '"'), ("보이지 않는 글자(U+000C)", "지우고")),   # 폼 피드 — strip() 이 떼어 내던 글자
        ("b51.md", fm("paths:", '  - "sty' + chr(0x85) + 'le.css"'), ("보이지 않는 글자(U+0085)",)),
        ("b52.md", fm("paths:", "  - 'style.css" + chr(0x2028) + "'"), ("보이지 않는 글자(U+2028)",)),
        ("b53.md", fm("# 화면" + chr(7), "paths:", '  - "style.css"'), ("보이지 않는 글자(U+0007)",)),   # 주석 줄 안이어도
        ("b54.md", fm("paths:", '  - "style.css' + chr(0xFEFF) + '"'), ("보이지 않는 글자(U+FEFF)",)),   # 자바스크립트 trim() 만 떼는 글자
        ("b45.md", fm("paths:", '  - "  "'), GEN),                                    # 빈칸뿐인 패턴
        # 두 번째 재현 검증에서 남은 것 — V2-2(여는 줄의 보이지 않는 글자: 파이썬 \s 는 받고 자바스크립트 \s 는 안 받는다) · V2-4(까닭을 말한다)
        ("b55.md", "---" + chr(0x1F) + '\npaths:\n  - "style.css"\n---\n본문\n', ("여는 --- 줄", "보이지 않는 글자(U+001F)", ALWAYS)),
        ("b56.md", "---" + chr(0x1C) + '\npaths:\n  - "style.css"\n---\n본문\n', ("여는 --- 줄", "보이지 않는 글자(U+001C)")),
        ("b57.md", "---" + chr(0x85) + '\npaths:\n  - "style.css"\n---\n본문\n', ("여는 --- 줄", "보이지 않는 글자(U+0085)")),
        ("b58.md", "---" + chr(0xFEFF) + '\npaths:\n  - "style.css"\n---\n본문\n', ("여는 --- 줄", "보이지 않는 글자(U+FEFF)")),
        ("b59.md", fm("# 화면" + chr(0xFFFE), "paths:", '  - "style.css"'), ("보이지 않는 글자(U+FFFE)",)),
        ("b60.md", fm("paths:", '  - "./style.css"'), ('"./style.css"', "./ 를 뗀다")),
        ("b61.md", fm("paths:", '  - "*.css"', '  - "!style.css"'), ('"!style.css"', "! 로 시작", "읽지 못한다")),
        ("b62.md", fm("paths:", '  - "#style.css"'), ('"#style.css"', "# 로 시작", "주석으로 버린다")),
        ("b63.md", fm("paths:", "  - \u201cstyle.css\u201d"), GEN + ("둥근 따옴표", "곧은 따옴표")),
        ("b64.md", fm("paths:", "  - \u2018style.css\u2019"), GEN + ("둥근 따옴표", "곧은 따옴표")),
        ("b65.md", fm("paths:", '  - "{a,b}{c,d}{e,f}{g,h}{i,j}{k,l}{m,n}.css"'), ("펼치면", "128개", "줄을 나눠")),
        # V3-1 — 판마다 다르게 읽는 꼴: 한 판에서는 맞는 파일이 있어도 받지 않는다(다른 판에서는 죽은 규칙일 수 있다)
        ("b66.md", fm("paths:", '  - "js/**/"'), ('"js/**/"', "끝의 빗금을 뗀다", "판마다")),
        ("b67.md", fm("paths:", '  - "js/***/a.js"'), ('"js/***/a.js"', "별표를 셋 이상", "판마다")),
        ("b68.md", fm("paths:", '  - "js/**/**/a.js"'), ('"js/**/**/a.js"', "잇달아", "판마다")),
        ("b69.md", fm("paths:", '  - "style{}.css"'), ('"style{}.css"', "빈 중괄호", "판")),
        # [더함] 여는 줄이 --- 뿐이 아닌 꼴 · 줄표 뒤 빈칸 없는 항목 · 닫는 따옴표 뒤 글자 · 경계 글자 · 틀린 줄 둘 · 긴 줄 · 빈 항목
        ("b70.md", '---x\npaths:\n  - "style.css"\n---\n본문\n', ("머리말이 없다", ALWAYS)),
        ("b71.md", '----\npaths:\n  - "style.css"\n----\n본문\n', ("머리말이 없다",)),
        ("b72.md", 'x ---\npaths:\n  - "style.css"\n---\n본문\n', ("머리말이 없다",)),
        ("b73.md", fm("paths:", '  -"style.css"'), GEN),
        ("b74.md", fm("paths:", '  - "style.css"' + chr(0xA0)), GEN + ("닫는 따옴표 뒤",)),
        ("b75.md", fm("# 화면" + chr(0x7F), "paths:", '  - "style.css"'), ("보이지 않는 글자(U+007F)",)),
        ("b76.md", fm("# 화면" + chr(0x9F), "paths:", '  - "style.css"'), ("보이지 않는 글자(U+009F)",)),
        ("b77.md", fm("# 화면" + chr(0x2029), "paths:", '  - "style.css"'), ("보이지 않는 글자(U+2029)",)),
        ("b78.md", fm("# 화면" + chr(0xFFFF), "paths:", '  - "style.css"'), ("보이지 않는 글자(U+FFFF)",)),
        ("b79.md", fm("paths:", "  - *.html", "note: x"), GEN + ("'  - *.html'", "1개 더", "싸지 않았다")),
        ("b80.md", fm("paths:", "  - " + "x" * 900), GEN),
        ("b81.md", fm("paths:", "  - "), GEN + ("패턴이 비어 있다",)),
        # 끝 검증(P-F5) — CR CR LF(CRLF 를 한 번 더 바꿔 쓴 꼴)는 「CR 하나뿐」이 아니다
        ("b82.md", rule("style.css").replace("\n", "\r\r\n"), ("CR 이 하나 더", "LF 나 CRLF")),
    ]
    files = {"style.css": "x", "index.html": "x", "js/relay.js": "x", "js/a.js": "x", "supabase/a.sql": "x"}
    files.update({R + n: c for n, c, _ in B})
    res = RC.check(make(files))
    for n, _c, subs in B:
        t("%s → 실패 1건" % n, *one_bad(res, R + n, *subs))
    t("실패 수 = 파일 수(%d)" % len(B), len(res["bad"]) == len(B), "실제 %d건" % len(res["bad"]))
    t("[더함] 틀린 줄이 하나뿐이면 「더 있다」가 없다", not has(mine(res, "bad", R + "b01.md"), "더 있다"), "실제: %r" % mine(res, "bad", R + "b01.md"))
    t("CR CR LF 의 글에는 「옛 맥 꼴」이 없고 「읽힐 수 있다」고 말한다 · CR 하나뿐인 글은 그대로(P-F5)",
      not has(mine(res, "bad", R + "b82.md"), "옛 맥") and has(mine(res, "bad", R + "b82.md"), "읽힐 수 있다")
      and has(mine(res, "bad", R + "b35.md"), "CR 하나뿐", "옛 맥", "세션마다 읽힌다"), "실제: %r" % (mine(res, "bad", R + "b82.md") + mine(res, "bad", R + "b35.md"),))
    t("실패가 있으면 통과 줄이 없다", res["ok"] == [], "실제: %r" % res["ok"])
    t("실패가 있으면 끝에 「규칙 파일 쓰는 법」 한 줄(P8)", res["note"][-1:] == [RC.HOWTO] and RC.HOWTO.startswith("규칙 파일 쓰는 법: "),
      "실제: %r" % res["note"][-1:])
    refs = re.findall(r"[A-Za-z0-9_./-]+\.(?:py|md)", RC.HOWTO)          # V5 — 그 줄이 없는 곳을 가리키지 않는다
    docs = []
    for ref in refs:
        try:
            with open(os.path.join(ROOT, *ref.split("/")), encoding="utf-8") as f: docs.append(f.read())
        except OSError: pass
    t("「쓰는 법」 줄이 가리키는 파일이 있다(%s)" % ", ".join(refs), bool(refs) and len(docs) == len(refs))
    sects = re.findall("「([^」]+)」", RC.HOWTO)
    t("「쓰는 법」 줄이 절 이름을 대면 그 절이 가리킨 파일에 있다", all(any(s in d for d in docs) for s in sects), "절: %r" % sects)
    t("실패 글이 파일 바이트를 통째로 싣지 않는다(가장 긴 글 %d자)" % max(len(m) for m in res["bad"]),
      max(len(m) for m in res["bad"]) < 400)
    BS = chr(92)
    for line, sub in [   # V7 — 줄 꼴에 맞는 한마디(판정은 모두 실패 · 글만 다르다)
        ("description: 글자색", "다른 키(description)는 둘 수 없다"), ("Paths:", "다른 키(Paths)는 둘 수 없다"),
        ('  - "style.css"  # 글자색', "항목 뒤에 주석을 붙이지 못한다"), ("  # 주석", "들여쓴 주석은 받지 않는다"),
        ('  - "js' + BS + 'd.js"', "큰따옴표 안에 역빗금과 큰따옴표는 쓰지 못한다"),
        ("  - *.html", "따옴표로 싸지 않았다"), ("  - style.css", "따옴표로 싸지 않았다"),
        ('paths: ["style.css"]', "paths: 줄에는 다른 글을 붙이지 못한다"), ("paths:  # 대상", "paths: 줄에는 다른 글을 붙이지 못한다"),
        ('  - ""', "패턴이 비어 있다"), ('  - "style.css" x', "닫는 따옴표 뒤에는 아무것도 적지 않는다"),
        ('"paths":', "받는 꼴이 아니다"), (chr(9) + '- "style.css"', "들여쓰지 못한다"),
        ("  - ''", "패턴이 비어 있다"), ("description : 글자색", "다른 키(description)는 둘 수 없다"), ('  - "  "', "패턴이 비어 있다"),
        ("  -", "패턴이 비어 있다"), ("  - 'style.css", "닫는 작은따옴표가 없다"),
        ("  - \u201cstyle.css\u201d", "곧은 따옴표"), ("  - \u2019style.css\u2019", "곧은 따옴표"),      # V2-4 — 둥근 따옴표
    ]:
        pats, err = RC.front_paths(fm("paths:", line, '  - "style.css"'))
        err = err or ""
        t("줄 꼴에 맞는 한마디(V7): %s → 「%s」" % (line.replace(chr(9), BS + "t"), sub),
          pats is None and sub in err and '`  - "패턴"` 꼴로만' in err and ("YAML 이 깨져" in err) == ("싸지 않았다" in sub), "실제: %s" % err)
    pats, err = RC.front_paths(fm('  - "style.css"', "paths:"))
    t("줄 꼴에 맞는 한마디(V7): paths: 보다 앞선 항목 → 「paths: 를 먼저 적는다」", pats is None and "paths: 를 먼저 적는다" in (err or ""), "실제: %s" % err)
    end()

    # ── 본문의 @경로 ────────────────────────────────────────────────
    begin("가져오기] 끝 검증(P-F1 · X1) — 본문의 @경로 는 그 파일을 통째로 가져온다(상한 밖에서 세션 문맥이 자란다 · 실제 세션으로 쟀다)")
    BIG = {"docs/notes/big.md": "가" * 3000, "docs/notes/my file.md": "x", "style.css": "x"}
    AT = "통째로 가져온다"

    def imp(tail, **more):
        files = dict(BIG)
        files[R + "a.md"] = GOOD + tail
        files.update(more)
        return RC.check(make(files))

    for title, txt, hit in [
        ("줄 머리", "@../../docs/notes/big.md\n", "@../../docs/notes/big.md"),
        ("글 가운데(빈칸 뒤)", "자세한 것은 @../../docs/notes/big.md 에\n", "@../../docs/notes/big.md"),
        ("탭 뒤", "보기" + chr(9) + "@../../docs/notes/big.md\n", "@../../docs/notes/big.md"),
        ("# 뒤(절 이름)는 잘라 읽는다", "@../../docs/notes/big.md#절\n", "docs/notes/big.md 를"),
        ("대소문자가 달라도(윈도 · 맥은 연다)", "@../../DOCS/notes/BIG.md\n", "docs/notes/big.md 를"),
        ("./ 로 시작", "@./../../docs/notes/big.md\n", "docs/notes/big.md 를"),
        ("넘긴 빈칸(역빗금 + 빈칸)이 든 이름", "@../../docs/notes/my" + chr(92) + " file.md\n", "docs/notes/my file.md 를"),
        ("목록 항목 안", "- @../../docs/notes/big.md\n", "docs/notes/big.md 를"),
        ("코드 블록 안(Claude Code 는 건너뛰지만 이 검사는 가리지 않는다 — 안전한 쪽)", chr(96) * 3 + "\nsee @../../docs/notes/big.md\n" + chr(96) * 3 + "\n",
         "docs/notes/big.md 를"),
        # 끝 검증 (나) F1 · X1 — 이 검사는 @ 앞을 가리지 않고, 경로 뒤에 붙은 마크다운 표시에서 끊은 앞토막도 대 본다(안전한 쪽)
        ("백틱 안(Claude Code 는 백틱 구간을 건너뛰지만 이 검사는 가리지 않는다)", chr(96) + "@../../docs/notes/big.md" + chr(96) + "\n",
         "@../../docs/notes/big.md"),
        ("괄호 안((@…) — @ 앞을 가리지 않는다)", "(@../../docs/notes/big.md)\n", "@../../docs/notes/big.md"),
        ("글자 뒤(a@… — @ 앞을 가리지 않는다)", "a@../../docs/notes/big.md\n", "@../../docs/notes/big.md"),
        ("굵게 안(**@…**)", "자세한 것은 **@../../docs/notes/big.md** 를 본다\n", "@../../docs/notes/big.md"),
        ("링크 글 안([@…](x.md))", "[@../../docs/notes/big.md](x.md)\n", "@../../docs/notes/big.md"),
        ("백틱 구간 바로 뒤", chr(96) + "참고" + chr(96) + "@../../docs/notes/big.md\n", "@../../docs/notes/big.md"),
        ("경로 바로 뒤에 굵은 글(@…**필독**)", "자세한 것은 @../../docs/notes/big.md**필독**\n", "@../../docs/notes/big.md"),
        ("역빗금으로 넘긴 ( 뒤", BS + "(@../../docs/notes/big.md\n", "@../../docs/notes/big.md"),
        ("넘긴 빈칸으로 끝난다(경로의 앞뒤 빈칸은 뗀다)", "@../../docs/notes/big.md" + BS + " \n다음 줄\n", "docs/notes/big.md 를"),
        ("전각 빈칸 뒤(F10 ①)", "보기" + chr(0x3000) + "@../../docs/notes/big.md\n", "@../../docs/notes/big.md"),
        ("BOM 뒤에 글이 이어진다(BOM 은 이름 글자가 아니다 — 거기서 끊는다)", "@../../docs/notes/big.md" + chr(0xFEFF) + "뒤 글\n",
         "@../../docs/notes/big.md"),
    ]:
        res = imp(txt)
        t("규칙 본문의 @경로 — %s → 실패 1건" % title, one_bad(res, R + "a.md", AT, hit, "@ 를 빼")[0] and len(res["bad"]) == 1, "실제: %r" % res["bad"])
    for title, txt in [
        ("그 폴더 기준으로 없는 파일(@docs/notes/big.md — 규칙 폴더 아래에는 없다)", "@docs/notes/big.md\n"),
        ("메일 주소 · 굵게 싼 없는 이름(막는 것은 @ 뒤가 저장소 파일일 때만)", "메일 a@b.c · **@../../docs/notes/nope.md** · [@x](y.md)\n"),
        ("끝에 마침표가 붙어 다른 이름이 된다", "@../../docs/notes/big.md.\n"),
        ("폴더를 가리킨다", "@../../docs/notes/\n"),
        ("저장소 밖을 가리킨다", "@../../../outside.md @~/notes.md @/etc/hosts\n"),
        ("사람 이름 · 꾸러미 이름", "@홍길동 @types/node\n"),
        ("@ 뿐", "@ 와 @\n"),
    ]:
        res = imp(txt)
        t("규칙 본문의 %s → 통과" % title, res["bad"] == [] and len(res["ok"]) == 1, "실제: %r" % res["bad"])
    res = RC.check(make(dict(BIG, **{R + "a.md": fm("# @../../docs/notes/big.md", "paths:", '  - "style.css"')})))
    t("머리말 안 주석 줄의 @경로 는 본문이 아니다 → 통과", res["bad"] == [] and len(res["ok"]) == 1, "실제: %r" % res["bad"])
    res = RC.check(make(dict(BIG, **{R + "a.md": "@../../docs/notes/big.md\n"})))
    t("머리말이 없는 규칙은 글 전체가 본문이다 → 「머리말이 없다」 + 가져오기 = 2건", len(mine(res, "bad", R + "a.md")) == 2
      and has(res["bad"], "머리말이 없다") and has(res["bad"], AT), "실제: %r" % res["bad"])
    res = imp("@../../docs/notes/big.md 와 @../../style.css 와 @../../docs/notes/big.md\n")
    t("가져오기가 여럿이면 한 건에 첫째를 들고 수를 밝힌다(같은 파일은 한 번만 센다)",
      *one_bad(res, R + "a.md", AT, "@../../docs/notes/big.md", "1개 더"))
    res = imp("@../../node_modules/p/x.md\n", **{"node_modules/p/x.md": "x"})
    t("git 목록이 없어도(폴더 훑기) 훑기가 빼는 node_modules 안을 가리키는 @경로 는 디스크에서 찾아 실패",
      *one_bad(res, R + "a.md", AT, "node_modules/p/x.md"))
    n31, n32 = "a" + "_a" * 31 + ".md", "a" + "_a" * 32 + ".md"       # 이름 안의 _ 31개 · 32개 + 끝의 * — _CUT_MAX(32) 의 경계
    r31 = imp("@../../docs/notes/" + n31 + "*\n", **{"docs/notes/" + n31: "x"})
    r32 = imp("@../../docs/notes/" + n32 + "*\n", **{"docs/notes/" + n32: "x"})
    t("끊는 자리는 앞에서 32번째(_CUT_MAX)까지 — 32번째에서 끊은 앞토막은 대 보고(실패) 33번째는 대 보지 않는다(통과)",
      one_bad(r31, R + "a.md", AT)[0] and r32["bad"] == [], "실제: %r / %r" % (r31["bad"], r32["bad"]))
    cutc = "*_[]<>()!~|\"'" + chr(96) + "\u300d\u300f\u3009\u300b"      # _CUT 의 글자 하나하나
    miss = [c for c in cutc if not one_bad(imp("@../../docs/notes/big.md" + c + "뒤\n"), R + "a.md", AT, "docs/notes/big.md 를")[0]]
    t("끊는 글자(마크다운 표시 · 닫는 괄호 %d개) 하나하나가 경로 바로 뒤에 붙어도 그 앞토막을 대 본다 → 실패" % len(cutc), miss == [],
      "못 막은 글자: %r" % miss)
    # 끝 검증 (나) 변이 다시 — 앞토막은 긴 것부터 대 보고, 맞으면 그 @ 는 거기서 끝이고, 이미 센 파일이면 더 짧은 앞토막을 대 보지 않는다
    res = imp("@../../docs/notes/a_b.md** 와 @../../docs/notes/a_b.md\n", **{"docs/notes/a": "x", "docs/notes/a_b.md": "x"})
    t("앞토막은 긴 것부터 — a_b.md** 는 a_b.md 한 건(끊는 자리 _ 앞의 a 가 아니다) · 같은 파일을 다시 가리켜도 더 짧은 앞토막을 세지 않는다",
      one_bad(res, R + "a.md", AT, "docs/notes/a_b.md 를")[0] and not has(res["bad"], "개 더"), "실제: %r" % res["bad"])
    res = imp("@../../docs/notes/big.md\n")
    t("규칙의 가져오기 글 — 조건 없이 읽힌다는 것과 상한 밖이라는 것을 말한다",
      *one_bad(res, R + "a.md", "세션을 열 때부터", "1000자 상한", "백틱"))
    t("가져오기가 하나뿐이면 「더 있다」가 없다", not has(res["bad"], "더 있다"), "실제: %r" % res["bad"])
    res = RC.check(make(dict(BIG, **{R + "a.md": fm("paths:", '  - "style.css"').replace("본문 한 줄", "@../../docs/notes/big.md")})))
    t("머리말 바로 다음 줄(본문의 첫 줄)의 @경로 도 본다", *one_bad(res, R + "a.md", AT, "@../../docs/notes/big.md"))
    res = RC.check(make(dict(BIG, **{"CLAUDE.md": "지도\n@docs/notes/big.md\n", R + "a.md": GOOD})))
    t("뿌리 CLAUDE.md 의 @docs/notes/big.md → 실패 — preflight [길이] 의 상한에 세이지 않는다(X1)",
      *one_bad(res, "CLAUDE.md", AT, "@docs/notes/big.md", "[길이]"))
    res = RC.check(make(dict(BIG, **{".claude/CLAUDE.md": "@../docs/notes/big.md\n", R + "a.md": GOOD})))
    t(".claude/CLAUDE.md 의 @경로 → 실패", has(mine(res, "bad", ".claude/CLAUDE.md"), AT, "docs/notes/big.md 를") and len(res["bad"]) == 1, "실제: %r" % res["bad"])
    res = RC.check(make(dict(BIG, **{"CLAUDE.md": "메일 a@b.c 는 가져오기가 아니다\n", R + "a.md": GOOD})))
    t("뿌리 CLAUDE.md — 메일 주소는 통과", res["bad"] == [] and mine(res, "note", "CLAUDE.md") == [], "실제: %r" % (res,))
    res = RC.check(make(dict(BIG, **{"CLAUDE.md": "메일 a@b.c · " + chr(96) + "@docs/notes/big.md" + chr(96) + " 는 백틱 안\n", R + "a.md": GOOD})))
    t("뿌리 CLAUDE.md — 백틱에 붙은 @ 는 실패(이 검사는 @ 앞을 가리지 않는다) · 메일 주소는 세지 않는다",
      one_bad(res, "CLAUDE.md", AT, "@docs/notes/big.md", "docs/notes/big.md 를")[0] and len(res["bad"]) == 1
      and not has(res["bad"], "1개 더"), "실제: %r" % (res,))
    t0 = time.perf_counter()
    res = imp("@" + "_" * 200000 + "\n")
    took = time.perf_counter() - t0
    t("끊는 글자로 된 20만 자 토큰 하나 → 1초 안(끊는 자리는 앞에서 _CUT_MAX 개까지만 — 모두 대 보면 제곱으로 는다) · 가져오기 아님",
      took < 1.0 and not has(res["bad"], AT), "실제: %.2f초 · %r" % (took, [m[:80] for m in res["bad"]]))
    res = RC.check(make(dict(BIG, **{"bible-note/CLAUDE.md": "주의\n@../docs/notes/big.md\n", R + "a.md": GOOD})))
    t("하위 CLAUDE.md 의 @경로 — git 목록이 없으면 알림(「막지 않는다」)", res["bad"] == []
      and has(mine(res, "note", "bible-note/CLAUDE.md"), AT, "docs/notes/big.md 를", "막지 않는다"), "실제: %r" % (res,))
    end()

    # ── 글자 판 ──────────────────────────────────────────────────────
    begin("글자 판] P2 — UTF-8 이 아닌 파일은 그 파일만 실패, 다음 파일은 그대로 검사")
    for name, a, b in [("c1: a.md UTF-16 + b.md 머리말 없음", GOOD.encode("utf-16"), NOFM),
                       ("c3: a.md cp949 + b.md 머리말 없음", GOOD.encode("cp949"), NOFM)]:
        res = RC.check(make({R + "a.md": a, R + "b.md": b, "style.css": "x"}))
        t(name + " → a.md 「UTF-8 로 저장」", *one_bad(res, R + "a.md", "UTF-8 로 읽히지 않는다", "UTF-8 로 저장"))
        t(name + " → b.md 「머리말이 없다」", *one_bad(res, R + "b.md", "머리말이 없다"))
        t(name + " → 실패 2건", len(res["bad"]) == 2, "실제: %r" % res["bad"])
    res = RC.check(make({R + "a.md": NOFM, R + "b.md": GOOD.encode("utf-16"), "style.css": "x"}))
    t("c2: 순서 반대 → 실패 2건 · 「넘어졌다」 없음", len(res["bad"]) == 2 and one_bad(res, R + "b.md", "UTF-8 로 저장")[0]
      and not has(res["note"], "넘어졌다"), "실제: %r / %r" % (res["bad"], res["note"]))
    res = RC.check(make({R + "a.md": None, R + "b.md": NOFM, "style.css": "x"}))
    t("c17: 이름이 a.md 인 폴더 → 건너뛰고 b.md 만 실패", len(res["bad"]) == 1 and one_bad(res, R + "b.md", "머리말이 없다")[0]
      and not has(res["note"], "넘어졌다") and not has(res["note"], "건너뛰었다"), "실제: %r / %r" % (res["bad"], res["note"]))
    end()

    # ── 넓은 패턴 ────────────────────────────────────────────────────
    begin("넓은 패턴] P4 — 저장소 파일의 90% 이상에 맞으면 조건 없는 규칙과 같다")
    wide = [("w1.md", "**"), ("w2.md", "*"), ("w3.md", "/**"), ("w4.md", "**/*")]      # c4 · c5
    files = {"x.txt": "x"}
    files.update({R + n: rule(p) for n, p in wide})
    res = RC.check(make(files))
    for n, p in wide:
        t('"%s" → 실패(5/5)' % p, *one_bad(res, R + n, '"%s"' % p, "5/5", "조건 없는 규칙과 같다", "좁히거나", "CLAUDE.md"))
    files = {R + "a.md": rule("d/**")}
    files.update({"d/f%d.txt" % i: "x" for i in range(9)})
    res = RC.check(make(files))
    t("10개 가운데 9개(90%) → 실패", *one_bad(res, R + "a.md", "9/10", "조건 없는 규칙과 같다"))
    files = {R + "a.md": rule("d/**"), "e/x.txt": "x"}
    files.update({"d/f%d.txt" % i: "x" for i in range(8)})
    res = RC.check(make(files))
    t("10개 가운데 8개(80%) → 통과(절반 같은 낮은 문턱은 쓰지 않는다)", res["bad"] == [] and len(res["ok"]) == 1, "실제: %r" % res["bad"])
    files = {R + "a.md": rule("d/**"), "e/x.txt": "x"}
    files.update({"d/f%02d.txt" % i: "x" for i in range(17)})
    res = RC.check(make(files))
    t("[더함] 19개 가운데 17개(89.5%) → 통과(문턱은 꼭 90%)", res["bad"] == [] and len(res["ok"]) == 1, "실제: %r" % res["bad"])
    end()

    # ── 규칙 파일 찾기 ───────────────────────────────────────────────
    begin("규칙 파일 찾기] P9 — 끝까지 훑는다 · 점 폴더 · 뿌리 경로의 [ · 이름이 x.md 인 폴더")
    res = RC.check(make({R + ".old/x.md": NOFM, R + "sub/y.md": NOFM, R + "dir.md/z.md": NOFM, R + "README.txt": NOFM, "style.css": "x"}))
    t("c11: 점 폴더 안(.old/x.md)", *one_bad(res, R + ".old/x.md", "머리말이 없다"))
    t("c12: 하위 폴더(sub/y.md)", *one_bad(res, R + "sub/y.md", "머리말이 없다"))
    t("이름이 dir.md 인 폴더는 파일이 아니다 — 그 안의 z.md 만", *one_bad(res, R + "dir.md/z.md", "머리말이 없다"))
    t("md 가 아닌 파일은 보지 않는다 → 실패 3건", len(res["bad"]) == 3 and not has(res["note"], "넘어졌다"), "실제: %r / %r" % (res["bad"], res["note"]))
    res = RC.check(make({R + "a.md": NOFM, "style.css": "x"}, name="r[1]"))
    t("c18: 뿌리 폴더 이름에 [1]", *one_bad(res, R + "a.md", "머리말이 없다"))
    res = RC.check(make({"bible-note/.claude/rules/x.md": NOFM, "style.css": "x"}))
    t("c19: 하위 폴더의 .claude/rules/ 는 보지 않는다(알고 둔 범위 — 규칙은 뿌리 .claude/rules/ 에만 둔다)",
      res["bad"] == [] and res["ok"] == ["규칙 파일 없음 · 하위 CLAUDE.md 없음"], "실제: %r / %r" % (res["bad"], res["ok"]))
    t("V9: 그 대신 「검사 밖」이라고 알린다", has(res["note"], "하위 폴더의 .claude/rules/", "보지 않는다", "bible-note/.claude/rules/x.md"),
      "실제: %r" % res["note"])
    res = RC.check(make({R + "UP.MD": NOFM, R + "a.md": GOOD, "style.css": "x"}))
    t("V9: 확장자가 대문자인 UP.MD 는 보지 않고 알린다", res["bad"] == [] and len(res["ok"]) == 1
      and has(res["note"], R + "UP.MD", "소문자 .md", "바꿀 것"), "실제: %r / %r" % (res["bad"], res["note"]))
    lk = make({R + "a.md": GOOD, "style.css": "x", "shared/nofm.md": NOFM})
    src, dst = os.path.join(lk, "shared"), os.path.join(lk, ".claude", "rules", "linked")
    try:
        os.symlink(src, dst, target_is_directory=True)
        linked = True
    except (OSError, NotImplementedError, AttributeError):
        try:                                       # 윈도에서 링크 권한이 없으면 정션으로
            import _winapi
            _winapi.CreateJunction(src, dst)
            linked = True
        except Exception:
            linked = False
    if not linked:
        print("  건너뜀 — 링크 폴더를 만들 수 없다")
    else:
        res = RC.check(lk)
        inside = bool(mine(res, "bad", R + "linked/nofm.md"))
        t("V9: 링크 폴더 — 들어가지 않았으면 「검사 밖」이라고 알리고, 들어갔으면 그 안의 파일을 본다(둘 중 하나)",
          inside != has(res["note"], R + "linked", "링크 폴더 안은", "보지 않는다"), "실제: %r / %r" % (res["bad"], res["note"]))
        _islink, _isj, _key = os.path.islink, getattr(os.path, "isjunction", None), os.path.normcase(os.path.abspath(dst))
        os.path.islink = lambda p: True if os.path.normcase(os.path.abspath(p)) == _key else _islink(p)
        if _isj: os.path.isjunction = lambda p: False
        try: res = RC.check(lk)
        finally:
            os.path.islink = _islink
            if _isj: os.path.isjunction = _isj
        t("[더함] 들어가지 않는 링크 폴더(심볼릭 링크 흉내) → 그 안은 보지 않고 「검사 밖」이라고 알린다",
          not mine(res, "bad", R + "linked/nofm.md") and has(res["note"], R + "linked", "링크 폴더 안은", "보지 않는다"), "실제: %r / %r" % (res["bad"], res["note"]))
    try:
        import _winapi as _wa
        bj = make({R + "a.md": GOOD, "style.css": "x", "gone/x.md": NOFM})
        _wa.CreateJunction(os.path.join(bj, "gone"), os.path.join(bj, ".claude", "rules", "linked"))
        shutil.rmtree(os.path.join(bj, "gone"))
    except (ImportError, OSError, AttributeError):
        bj = None
    if bj:
        res = RC.check(bj)
        t("[더함] 끊긴 정션(들어갈 수 없는 링크 폴더)도 「검사 밖」이라고 알린다", res["bad"] == [] and has(res["note"], R + "linked", "링크 폴더 안은"),
          "실제: %r / %r" % (res["bad"], res["note"]))
    lp = make({R + "a.md": GOOD, "style.css": "x"})
    loop = os.path.join(lp, ".claude", "rules", "loop")
    try:
        import _winapi as _wa2
        _wa2.CreateJunction(lp, loop)                # 뿌리를 가리키는 정션 — 들어가면 같은 규칙 파일을 수십 번 센다
        looped = True
    except (ImportError, OSError, AttributeError):
        try:
            os.symlink(lp, loop, target_is_directory=True)
            looped = True
        except (OSError, NotImplementedError, AttributeError):
            looped = False
    if not looped:
        print("  건너뜀 — 뿌리를 가리키는 링크 폴더를 만들 수 없다")
    else:
        try: res = RC.check(lp)
        finally:
            try: os.rmdir(loop)                      # 임시 폴더를 지울 때 돌지 않게 링크부터 뗀다
            except OSError:
                try: os.unlink(loop)
                except OSError: pass
        t("끝 검증(P-F7): 뿌리를 가리키는 링크 폴더 안으로 들어가지 않는다 → 규칙 파일 1개 · 「검사 밖」 알림",
          res["bad"] == [] and len(res["ok"]) == 1 and res["ok"][0].startswith("규칙 파일 1개 —")
          and has(res["note"], R + "loop", "링크 폴더 안은", "보지 않는다"), "실제: %r / %r" % (res["ok"], res["note"]))
    res = RC.check(make({R + "a.md": rule("*.zzz"), "style.css": "x", ".git/only.zzz": "x", "node_modules/p/only.zzz": "x"}))
    t("git 없이 폴더를 훑을 때 .git · node_modules 안의 파일은 세지 않는다(V6)", one_bad(res, R + "a.md", "맞는 파일이 없다")[0]
      and has(res["note"], "훑었다"), "실제: %r / %r" % (res["bad"], res["note"]))
    res = RC.check(make({R + "a.md": rule(".git"), "style.css": "x", ".git": "gitdir: /nowhere/none\n"}))
    t("git 없이 폴더를 훑을 때 worktree 의 .git 파일도 세지 않는다(V2-7)", one_bad(res, R + "a.md", '".git"', "맞는 파일이 없다")[0]
      and has(res["note"], "훑었다"), "실제: %r / %r" % (res["bad"], res["note"]))
    res = RC.check(make({"style.css": "x"}))
    t(".claude 가 없는 폴더 → 「규칙 파일 없음」", res["bad"] == [] and res["ok"] == ["규칙 파일 없음 · 하위 CLAUDE.md 없음"], "실제: %r" % (res,))
    res = RC.check(os.path.join(BASE, "없는-폴더"))
    t("없는 폴더를 줘도 넘어지지 않는다", res["bad"] == [] and len(res["ok"]) == 1, "실제: %r" % (res,))
    buf, old = io.StringIO(), sys.stdout
    sys.stdout = buf
    try: RC.check(make({R + "a.md": NOFM, R + "b.md": GOOD, "style.css": "x"}))
    finally: sys.stdout = old
    t("check 는 찍지 않는다(돌려주기만)", buf.getvalue() == "", "찍힌 것: %r" % buf.getvalue()[:200])
    res = RC.check(make({".claude/Rules/a.md": GOOD, "style.css": "x"}))
    t("끝 검증(P-F3): 폴더 이름의 대소문자가 다른 규칙 폴더 — git 목록이 없어도 실패(커밋 목록이 없으면 작업 폴더로 판정한다)",
      has(res["bad"], ".claude/Rules/a.md", "대소문자", "소문자"), "실제: %r" % (res,))
    res = RC.check(make({".claude/RULES/a.md": GOOD, "style.css": "x"}))
    t("끝 검증 (나) F5: 폴더 이름 대소문자 글의 git mv 는 그 파일의 실제 폴더 이름으로 시킨다(.claude/RULES)",
      has(res["bad"], ".claude/RULES/a.md", "git mv .claude/RULES .claude/rules-tmp"), "실제: %r" % (res,))
    end()

    # ── 하위 폴더 CLAUDE.md ──────────────────────────────────────────
    begin("하위 CLAUDE.md] C10 — 뿌리 밖 CLAUDE.md 도 1000자")
    res = RC.check(make({"CLAUDE.md": "가" * 9000, "bible-note/CLAUDE.md": "가" * 1000, "자료/깊은/폴더/CLAUDE.md": "나" * 10,
                         "y/CLAUDE.md": "가\r\n" * 500, "docs/claude-notes.md": "가" * 5000, "docs/CLAUDE.md.bak": "가" * 5000}))
    t("1000자까지 통과 · 뿌리 CLAUDE.md 와 이름이 다른 파일은 세지 않는다 · CRLF 는 LF 로 센다",
      res["bad"] == [] and res["ok"] == ["규칙 파일 없음 · 하위 CLAUDE.md 3개"], "실제: %r / %r" % (res["bad"], res["ok"]))
    res = RC.check(make({"docs/claude.md": "가" * 1001, "x/CLAUDE.local.md": "가" * 1001, "y/Claude.MD": "가" * 10, "CLAUDE.local.md": "가" * 5000,
                         "claude.md": "가" * 5000}))
    t("끝 검증(P-F4): 하위 폴더의 claude.md(소문자) · CLAUDE.local.md 도 같은 자리다(윈도 · 맥은 그 이름으로 연다) → 넘으면 알림(git 목록 없음)",
      res["bad"] == [] and res["ok"] == ["규칙 파일 없음 · 하위 CLAUDE.md 3개"]
      and has(mine(res, "note", "docs/claude.md"), "1001자") and has(mine(res, "note", "x/CLAUDE.local.md"), "1001자")
      and not has(res["note"], "5000자"), "실제: %r" % (res,))
    res = RC.check(make({"CLAUDE.md": "가" * 9000, "bible-note/CLAUDE.md": "가" * 1001, "x/CLAUDE.md": "한글 본문".encode("cp949"),
                         R + "a.md": GOOD, "style.css": "x"}))
    t("V3: git 목록이 없으면(폴더를 훑었다) 넘은 것도 실패가 아니라 알림 — .gitignore 된 폴더의 것일 수 있다",
      res["bad"] == [] and len(res["ok"]) == 1 and has(mine(res, "note", "bible-note/CLAUDE.md"), "1001자", "1000자를 넘었다", "막지 않는다")
      and has(mine(res, "note", "x/CLAUDE.md"), "UTF-8 로 저장", "막지 않는다"), "실제: %r / %r" % (res["bad"], res["note"]))
    t("뿌리 CLAUDE.md 는 이 검사가 보지 않는다(커밋된 하위 CLAUDE.md 의 실패는 [커밋 목록] 묶음에)",
      not has(res["bad"] + res["note"], "9000자") and mine(res, "note", "CLAUDE.md") == [], "실제: %r" % (res,))
    res = RC.check(make({"bible-note/CLAUDE.md": "가" * 320, R + "a.md": GOOD, "style.css": "x"}))
    want = ok_line(1, 1, "a.md", len(GOOD), "하위 CLAUDE.md 1개")
    res8 = RC.check(make({".claude/CLAUDE.md": "가" * 3000, "bible-note/CLAUDE.md": "가" * 320, R + "a.md": GOOD, "style.css": "x"}))
    t("V8: .claude/CLAUDE.md 는 뿌리 것과 같은 자리 — 1000자 상한에 넣지 않고 알리기만", res8["bad"] == []
      and res8["ok"] == [ok_line(1, 1, "a.md", len(GOOD), "하위 CLAUDE.md 1개")]
      and has(mine(res8, "note", ".claude/CLAUDE.md"), "뿌리 CLAUDE.md 와 같은 자리"), "실제: %r" % (res8,))
    t("통과 줄에 「하위 CLAUDE.md 1개」", res["ok"] == [want], "기대: %s\n        실제: %r" % (want, res["ok"]))
    res = RC.check(make({".claude/CLAUDE.md": "한글 본문".encode("cp949"), "CLAUDE.md": "한글 본문".encode("utf-16"), R + "a.md": GOOD, "style.css": "x"}))
    t("뿌리 자리의 CLAUDE.md 가 UTF-8 이 아니면 실패(세션마다 깨진 글로 읽힌다) — 길이는 여전히 여기서 세지 않는다",
      one_bad(res, ".claude/CLAUDE.md", "UTF-8 로 읽히지 않는다")[0] and one_bad(res, "CLAUDE.md", "UTF-8 로 읽히지 않는다")[0] and len(res["bad"]) == 2,
      "실제: %r" % res["bad"])
    end()

    # ── 커밋 목록 ────────────────────────────────────────────────────
    begin("커밋 목록] P1 — Actions 는 커밋된 파일만 본다")
    try: have_git = subprocess.run(["git", "--version"], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=30).returncode == 0
    except Exception: have_git = False
    if not have_git:
        print("  건너뜀 — git 이 없다")
    else:
        def git(*args):
            r = subprocess.run(["git", "-c", "user.name=rules-check", "-c", "user.email=rules-check@example.invalid"] + list(args),
                               cwd=g, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, timeout=60)
            if r.returncode:
                raise RuntimeError("git %s → %d: %s" % (" ".join(args), r.returncode, r.stdout.decode("utf-8", "replace")[:300]))
            return r.stdout.decode("utf-8", "replace")

        def fresh(files):
            """새 임시 저장소를 짓고 있는 파일을 모두 커밋한다 — 그 뒤의 git() 은 이 저장소에서 돈다."""
            nonlocal g
            g = make(files)
            git("init", "-q")
            git("add", "--", ".")
            git("commit", "-q", "-m", "c0")

        A_MD = R + "a.md"
        g = make({A_MD: rule("style.css"), "style.css": "x", "other.txt": "x"})
        git("init", "-q")
        res = RC.check(g)
        t("커밋이 하나도 없는 저장소(커밋 목록 없음) → 작업 폴더로만 판정 · 통과", res["bad"] == [] and len(res["ok"]) == 1
          and not has(res["note"], "커밋 전"), "실제: %r" % (res,))
        t("git 으로 목록을 받으면 「폴더를 훑었다」가 없다", not has(res["note"], "훑었다"), "실제: %r" % res["note"])

        git("add", "--", A_MD, "style.css", "other.txt")
        git("commit", "-q", "-m", "1")
        res = RC.check(g)
        t("모두 커밋됨 → 통과 · 알림 없음", res["bad"] == [] and res["note"] == [] and len(res["ok"]) == 1, "실제: %r" % (res,))

        put(g, {A_MD: rule("style.css", "js/new.js"), "js/new.js": "x"})
        res = RC.check(g)
        t("커밋된 규칙에 새 패턴 + 새 파일(둘 다 커밋 전 — 커밋 전 손 실행) → 실패 아님 · 「아직 커밋 전」 알림",
          res["bad"] == [] and len(res["ok"]) == 1 and has(mine(res, "note", A_MD), "js/new.js", "아직 커밋 전", "같은 커밋"), "실제: %r" % (res,))

        git("add", "--", A_MD)
        git("commit", "-q", "-m", "2")
        res = RC.check(g)
        t("규칙만 먼저 커밋(맞는 파일은 추적 전) → 실패", *one_bad(res, A_MD, '"js/new.js"', "작업 폴더에만 있다: js/new.js", "같은 커밋에 넣는다", "Actions"))
        git("add", "--", "js/new.js")
        res = RC.check(g)
        t("맞는 파일이 스테이징만 됨 → 실패", *one_bad(res, A_MD, "작업 폴더에만 있다: js/new.js"))
        t("그때 실패는 그 1건뿐", len(res["bad"]) == 1 and res["ok"] == [], "실제: %r" % res["bad"])

        git("commit", "-q", "-m", "3")
        res = RC.check(g)
        t("맞는 파일까지 커밋 → 통과 · 알림 없음", res["bad"] == [] and res["note"] == [], "실제: %r" % (res,))

        git("rm", "-q", "--cached", "--", "js/new.js")
        os.remove(os.path.join(g, "js", "new.js"))
        res = RC.check(g)
        t("V1: 색인에서만 지움(커밋 전 — 커밋은 멀쩡하다) → 실패 아님 · 「커밋에는 아직 있어 막지 않는다」 알림",
          res["bad"] == [] and len(res["ok"]) == 1
          and has(mine(res, "note", A_MD), '"js/new.js"', "커밋에는 아직 있어 막지 않는다", "같은 커밋", "그대로 커밋하면 실패한다"), "실제: %r" % (res,))
        git("commit", "-q", "-m", "4")
        res = RC.check(g)
        t("V1: 지운 것을 커밋하면 → 「맞는 파일이 없다」 실패(푸시 전에 걸린다)", *one_bad(res, A_MD, '"js/new.js"', "맞는 파일이 없다", "새 이름으로 고치"))
        put(g, {"js/new.js": "x"})
        git("add", "--", "js/new.js")
        git("commit", "-q", "-m", "5")
        git("mv", "js/new.js", "js/renamed.js")
        res = RC.check(g)
        t("V1: 이름 바꾸기를 스테이징만 → 실패 아님 · 알림", res["bad"] == [] and len(res["ok"]) == 1
          and has(mine(res, "note", A_MD), "커밋에는 아직 있어 막지 않는다"), "실제: %r" % (res,))
        git("mv", "js/renamed.js", "js/new.js")
        res = RC.check(g)
        t("이름을 되돌리면 통과 · 알림 없음", res["bad"] == [] and res["note"] == [], "실제: %r" % (res,))

        put(g, {"js/new.js": "x", R + "b.md": rule("js/other.js"), "js/other.js": "x"})
        git("add", "--", "js/new.js")
        res = RC.check(g)
        t("새 규칙 파일 + 새 파일(둘 다 추적 전) → 실패 아님 · 「아직 커밋 전」 알림",
          res["bad"] == [] and has(mine(res, "note", R + "b.md"), "js/other.js", "아직 커밋 전"), "실제: %r" % (res,))

        put(g, {".gitignore": "secret.sql\n", "secret.sql": "x", R + "c.md": rule("secret.sql")})
        # V4 — 추적 전인 규칙 파일의 틀림은 알리기만 한다(남이 쓰다 만 규칙이 내 푸시를 막지 않게) · 커밋하면 실패
        put(g, {R + "draft.md": NOFM})
        res = RC.check(g)
        t("V4: 추적 전인 규칙 파일(.gitignore 된 파일만 가리킨다 · 머리말 없음) → 실패 아님 · 「이대로 커밋하면 실패한다」 알림",
          res["bad"] == [] and len(res["ok"]) == 1
          and has(mine(res, "note", R + "c.md"), "맞는 파일이 없다", ".gitignore", "아직 커밋 전", "이대로 커밋하면 실패한다")
          and has(mine(res, "note", R + "draft.md"), "머리말이 없다", "아직 커밋 전", "이대로 커밋하면 실패한다"), "실제: %r" % (res,))
        git("add", "--", R + "c.md", R + "draft.md")
        res = RC.check(g)
        t("V4: 스테이징만 해도 아직 알림", res["bad"] == [] and len(mine(res, "note", R + "draft.md")) == 1, "실제: %r" % (res,))
        git("commit", "-q", "-m", "6")
        res = RC.check(g)
        t("V4: 커밋하면 실패 — .gitignore 된 파일만 가리키는 패턴 「맞는 파일이 없다」", *one_bad(res, R + "c.md", "맞는 파일이 없다", ".gitignore"))
        t("V4: 커밋하면 실패 — 「머리말이 없다」", *one_bad(res, R + "draft.md", "머리말이 없다"))
        t("그때 실패는 그 2건뿐 · 「커밋 전」 꼬리가 없다", len(res["bad"]) == 2 and not has(res["bad"], "아직 커밋 전"), "실제: %r" % res["bad"])

        # V2 — 커밋된 판이 틀렸는데 작업 폴더에서만 고쳤다(지웠다): Actions 는 커밋된 판을 받아 멈춘다
        HEADV = "의 커밋된 판(HEAD)"
        for title, old, new, staged, subs in [
            ("머리말 없음 → 작업 폴더에서만 고침", NOFM, GOOD, False, ("머리말이 없다", "작업 폴더의 판은 다르다", "커밋할 것")),
            ("죽은 패턴 → 고침", rule("js/old.js"), GOOD, False, ('"js/old.js"', "맞는 파일이 없다")),
            ("따옴표 없는 패턴 → 고쳐서 스테이징만", fm("paths:", "  - *.css"), rule("*.css"), True, ("읽을 수 없다", "따옴표로 싸지 않았다")),
            ("1001자 → 줄임", pad(body, 1001), pad(body, 900), False, ("1001자", "1000자를 넘었다")),
            ("죽은 패턴의 규칙을 작업 폴더에서 지움", rule("js/old.js"), None, False, ("맞는 파일이 없다", "작업 폴더에서는 지워졌다", "지운 것을 커밋할 것")),
            ("[더함] BOM 붙은 판 → BOM 을 뗌", b"\xef\xbb\xbf" + GOOD.encode("utf-8"), GOOD, False, ("BOM 이 있다",)),
            ("UTF-8 이 아님 → 고침", GOOD.encode("utf-16"), GOOD, False, ("UTF-8 로 읽히지 않는다",)),
        ]:
            fresh({A_MD: old, "style.css": "x", "other.txt": "x"})
            if new is None: os.remove(os.path.join(g, ".claude", "rules", "a.md"))
            else: put(g, {A_MD: new})
            if staged: git("add", "--", A_MD)
            res = RC.check(g)
            t("V2: %s → 실패 「커밋된 판(HEAD)」" % title, *one_bad(res, A_MD, HEADV, "Actions 는 커밋된 판을 본다", *subs))
            t("V2: %s → 실패는 그 1건뿐" % title, len(res["bad"]) == 1 and res["ok"] == [], "실제: %r" % (res,))
        git("add", "--", A_MD)
        git("commit", "-q", "-m", "fix")
        res = RC.check(g)
        t("V2: 고친 것을 커밋하면 통과 · 알림 없음", res["bad"] == [] and res["note"] == [] and len(res["ok"]) == 1, "실제: %r" % (res,))

        fresh({A_MD: NOFM, "style.css": "x"})
        put(g, {A_MD: GOOD})
        RC.COMMITTED_FAILS = False                       # 손으로 돌릴 때 빨간 줄이 싫으면 끌 스위치 — 끄면 같은 글이 알림이다
        try: res = RC.check(g)
        finally: RC.COMMITTED_FAILS = True
        t("COMMITTED_FAILS 를 끄면 「커밋된 판」은 알림", res["bad"] == [] and len(res["ok"]) == 1
          and has(mine(res, "note", A_MD), HEADV, "머리말이 없다", "커밋할 것"), "실제: %r" % (res,))
        put(g, {A_MD: rule("js/none.js")})
        res = RC.check(g)
        t("V2: 커밋된 판도 작업 폴더의 판도 틀렸다(까닭이 다르다) → 실패 2건", len(mine(res, "bad", A_MD)) == 2 and len(res["bad"]) == 2
          and has(res["bad"], HEADV, "머리말이 없다") and has(res["bad"], '"js/none.js"', "맞는 파일이 없다"), "실제: %r" % res["bad"])
        put(g, {A_MD: NOFM + "덧붙인 줄\n"})
        res = RC.check(g)
        t("V2: 두 판이 같은 까닭으로 틀렸으면 실패 1건(되풀이하지 않는다)", len(res["bad"]) == 1 and not has(res["bad"], HEADV), "실제: %r" % res["bad"])
        fresh({A_MD: rule("js/new.js"), "style.css": "x"})
        put(g, {A_MD: rule("js/new.js", "style.css"), "js/new.js": "x"})
        res = RC.check(g)
        t("V2: 두 판에 다 있는 패턴은 한 번만 말한다 — 「작업 폴더에만 있다」 1건", one_bad(res, A_MD, "작업 폴더에만 있다: js/new.js")[0]
          and len(res["bad"]) == 1, "실제: %r" % res["bad"])

        fresh({A_MD: rule("js/old.js"), "js/old.js": "x", "style.css": "x"})
        git("mv", "js/old.js", "js/new.js")
        put(g, {A_MD: rule("js/new.js")})
        res = RC.check(g)
        t("멀쩡한 커밋 + 이름 바꾸기와 규칙 고치기를 함께 하는 중(커밋 전) → 실패 아님 · 「아직 커밋 전」 알림",
          res["bad"] == [] and len(res["ok"]) == 1 and has(mine(res, "note", A_MD), "js/new.js", "아직 커밋 전"), "실제: %r" % (res,))

        fresh({A_MD: rule("style.css", "js/new.js"), "style.css": "x"})
        put(g, {"js/new.js": "x"})
        real = RC._git
        RC._git = lambda root, *a: None if a[:1] == ("cat-file",) else real(root, *a)
        try: res = RC.check(g)
        finally: RC._git = real
        t("커밋된 판을 못 받으면(cat-file 실패) 그 패턴이 커밋에 있다고 보고 실패 · 못 읽었다고 알린다(V6)",
          one_bad(res, A_MD, "작업 폴더에만 있다: js/new.js")[0] and has(mine(res, "note", A_MD), "커밋된 판을 읽지 못했다"), "실제: %r" % (res,))

        fresh({A_MD: GOOD.encode("utf-16"), "style.css": "x"})
        put(g, {A_MD: rule("style.css", "js/new.js"), "js/new.js": "x"})
        res = RC.check(g)
        t("커밋된 판이 UTF-8 이 아니면(고치는 중) 새 패턴은 「아직 커밋 전」 알림 · 실패는 커밋된 판 1건뿐(V6)",
          len(res["bad"]) == 1 and has(res["bad"], HEADV, "UTF-8 로 읽히지 않는다")
          and has(mine(res, "note", A_MD), "js/new.js", "아직 커밋 전"), "실제: %r" % (res,))

        files = {A_MD: rule("d/**")}
        files.update({"d/f%d.txt" % i: "x" for i in range(9)})
        fresh(files)
        put(g, {"e/x%02d.txt" % i: "x" for i in range(30)})
        res = RC.check(g)
        t("넓은 패턴의 분모는 커밋 목록 — 추적 전 파일이 30개 있어도 9/10(V6)", *one_bad(res, A_MD, "9/10", "조건 없는 규칙과 같다"))

        fresh({A_MD: GOOD, "style.css": "x"})
        put(g, {"t.txt": "../../shared/x.md"})
        sha = git("hash-object", "-w", "--", "t.txt").strip()
        os.remove(os.path.join(g, "t.txt"))
        git("update-index", "--add", "--cacheinfo", "120000,%s,%slink.md" % (sha, R))
        git("commit", "-q", "-m", "link")
        put(g, {R + "link.md": GOOD})
        res = RC.check(g)
        t("커밋된 규칙 파일이 링크(커밋된 것은 가리키는 경로 글)면 커밋된 판을 내용으로 견주지 않는다 → 실패 아님",
          res["bad"] == [] and len(res["ok"]) == 1, "실제: %r" % (res,))

        fresh({A_MD: GOOD, "style.css": "x", "bible-note/CLAUDE.md": "가" * 10})
        os.remove(os.path.join(g, ".claude", "rules", "a.md"))
        os.remove(os.path.join(g, "bible-note", "CLAUDE.md"))
        res = RC.check(g)
        t("멀쩡한 커밋 + 규칙 파일 · 하위 CLAUDE.md 를 작업 폴더에서만 지움 → 실패 아님 · 알림 없음",
          res["bad"] == [] and res["note"] == [] and len(res["ok"]) == 1, "실제: %r" % (res,))
        put(g, {A_MD: NOFM, "bible-note/CLAUDE.md": "가" * 1001})
        res = RC.check(g)
        t("커밋된(추적 중인) 파일을 작업 폴더에서 틀리게 고치면 실패 — 손으로 돌릴 때 바로 보인다(알고 둔 것 · 다른 preflight 검사와 같다)",
          one_bad(res, A_MD, "머리말이 없다")[0] and one_bad(res, "bible-note/CLAUDE.md", "1001자")[0] and len(res["bad"]) == 2
          and not has(res["bad"], HEADV) and not has(res["bad"], "커밋 전"), "실제: %r" % res["bad"])

        # C10 · V2 · V3 — 하위 CLAUDE.md: 커밋된 것이 넘으면 실패, 커밋 밖의 것은 알림
        fresh({A_MD: GOOD, "style.css": "x", ".gitignore": "vendor/\n", "bible-note/CLAUDE.md": "가" * 1001})
        res = RC.check(g)
        t("C10: 커밋된 하위 CLAUDE.md 1001자 → 실패", *one_bad(res, "bible-note/CLAUDE.md", "1001자", "1000자를 넘었다", "읽을 때마다 붙는다", "노트 경로만"))
        t("C10: 그 실패에 「커밋된 판」 · 「커밋 전」 꼬리가 없다", len(res["bad"]) == 1 and not has(res["bad"], HEADV) and not has(res["bad"], "커밋 전"),
          "실제: %r" % res["bad"])
        put(g, {"bible-note/CLAUDE.md": "가" * 500, "scratch/CLAUDE.md": "가" * 1001, "vendor/pkg/CLAUDE.md": "가" * 3003,
                "x/CLAUDE.md": "한글 본문".encode("cp949")})
        res = RC.check(g)
        t("V2: 커밋된 하위 CLAUDE.md 가 1001자인데 작업 폴더에서만 줄임 → 실패 「커밋된 판(HEAD)」",
          *one_bad(res, "bible-note/CLAUDE.md", HEADV, "1001자", "커밋할 것", "Actions 는 커밋된 판을 본다"))
        t("V3: 추적 전인 하위 CLAUDE.md(1001자 · UTF-8 아님) → 알림만 — 「이대로 커밋하면 실패한다」",
          mine(res, "bad", "scratch/CLAUDE.md") == [] and mine(res, "bad", "x/CLAUDE.md") == []
          and has(mine(res, "note", "scratch/CLAUDE.md"), "1001자", "아직 커밋 전", "이대로 커밋하면 실패한다")
          and has(mine(res, "note", "x/CLAUDE.md"), "UTF-8 로 저장", "아직 커밋 전"), "실제: %r" % (res,))
        t("V3: .gitignore 된 폴더의 CLAUDE.md 는 보지 않는다 · 실패는 1건뿐", len(res["bad"]) == 1 and not has(res["bad"] + res["note"], "vendor/"),
          "실제: %r" % (res,))
        real = RC._git
        RC._git = lambda root, *a: None                  # git 이 거부한다(남의 폴더 · git 없음) → 폴더를 훑는다
        try: res = RC.check(g)
        finally: RC._git = real
        t("V3: git 목록을 못 받으면 하위 CLAUDE.md 는 알림만 — .gitignore 된 폴더의 것까지 훑기 때문이다",
          res["bad"] == [] and len(res["ok"]) == 1 and has(res["note"], "훑었다")
          and has(mine(res, "note", "vendor/pkg/CLAUDE.md"), "3003자", "막지 않는다"), "실제: %r" % (res,))

        # V2-7 — 시험 구멍: 커밋된 하위 CLAUDE.md 의 경계(꼭 1000자) · CRLF 로 커밋된 것은 LF 로 센다
        fresh({A_MD: GOOD, "style.css": "x", "bible-note/CLAUDE.md": "가" * 1000, "y/CLAUDE.md": "가\r\n" * 500})
        res = RC.check(g)
        t("V2-7: 커밋된 하위 CLAUDE.md 가 꼭 1000자 · CRLF 째로는 1500자(LF 로 세면 1000자) → 통과 · 알림 없음",
          res["bad"] == [] and res["note"] == [] and res["ok"] == [ok_line(1, 1, "a.md", len(GOOD), "하위 CLAUDE.md 2개")], "실제: %r" % (res,))
        put(g, {"y/CLAUDE.md": "가\r\n" * 500 + "나"})
        res = RC.check(g)
        t("V2-7: 거기에 한 글자를 더하면(1001자) 실패", *one_bad(res, "y/CLAUDE.md", "1001자", "1000자를 넘었다"))

        # V2-5 — 통과 줄은 알림으로 돌린 「커밋 전」 규칙 파일을 멀쩡한 것처럼 세지 않는다
        fresh({A_MD: GOOD, "style.css": "x"})
        put(g, {R + "draft.md": NOFM})
        res = RC.check(g)
        t("V2-5: 틀린 초안(커밋 전)이 있으면 통과 줄이 그 수를 밝힌다", res["bad"] == [] and len(res["ok"]) == 1
          and res["ok"][0].startswith("규칙 파일 2개 (그 가운데 1개는 커밋 전이라 알림만) — 머리말 · 경로 패턴 1개에 맞는 파일")
          and has(mine(res, "note", R + "draft.md"), "머리말이 없다", "아직 커밋 전"), "실제: %r" % (res,))
        put(g, {R + "draft.md": GOOD})
        res = RC.check(g)
        t("V2-5: 멀쩡한 초안(커밋 전)은 따로 밝히지 않는다", res["bad"] == [] and res["ok"] == [ok_line(2, 2, "draft.md", len(GOOD), "하위 CLAUDE.md 없음")],
          "실제: %r" % (res,))
        # [더함] 살아남은 변이를 잡는 줄
        fresh({A_MD: rule("js/gone.js", "also/gone.js"), "style.css": "x"})
        res = RC.check(g)
        t("[더함] 커밋된 규칙의 죽은 패턴 둘 → 실패 2건 · 「넘어졌다」 없음", len(mine(res, "bad", A_MD)) == 2 and not has(res["note"], "넘어졌다"), "실제: %r" % (res,))
        fresh({A_MD: rule("js/*.js"), "style.css": "x"})
        put(g, {"js/a.js": "x", "js/b.js": "x"})
        res = RC.check(g)
        t("[더함] 「작업 폴더에만 있다」는 맞는 파일 가운데 첫째를 보기로 든다", *one_bad(res, A_MD, "작업 폴더에만 있다: js/a.js"))
        fresh({A_MD: NOFM, "style.css": "x"})
        put(g, {A_MD: GOOD})
        ms = mine(RC.check(g), "bad", A_MD)
        t("[더함] 「커밋된 판」 글머리에 이름이 한 번만 나온다", len(ms) == 1 and ms[0].startswith(A_MD + " " + HEADV + " — "), "실제: %r" % ms)
        fresh({A_MD: GOOD, "style.css": "x", R + "README.txt": "메모\n", R + "UP.MD": NOFM})
        res = RC.check(g)
        t("[더함] .claude/rules/ 에 커밋된 md 아닌 파일(README.txt · UP.MD)은 규칙 파일로 보지 않는다", res["bad"] == [] and len(res["ok"]) == 1, "실제: %r" % (res,))
        fresh({"sub/" + A_MD: NOFM, "sub/style.css": "x"})
        put(g, {"sub/" + A_MD: GOOD})
        res = RC.check(os.path.join(g, "sub"))
        t("[더함] 뿌리가 저장소의 하위 폴더여도 커밋된 판을 읽는다", one_bad(res, A_MD, HEADV, "머리말이 없다")[0] and not has(res["note"], "읽지 못했다"), "실제: %r" % (res,))
        fresh({"style.css": "x"})
        put(g, {R + "b.md": rule("js/other.js"), "js/other.js": "x"})
        res = RC.check(g)
        t("[더함] 새 규칙 파일 + 새 파일(둘 다 추적 전)의 알림 글 · 통과 줄", res["bad"] == [] and len(res["ok"]) == 1
          and has(mine(res, "note", R + "b.md"), "아직 커밋 전", "같은 커밋에 넣을 것") and not has(res["note"], "작업 폴더에만 있다")
          and "알림만" not in res["ok"][0], "실제: %r" % (res,))
        fresh({A_MD: rule("js/old.js"), "style.css": "x"})
        put(g, {A_MD: GOOD, "js/old.js": "x"})
        res = RC.check(g)
        t("[더함] 커밋된 판의 패턴은 커밋 목록에 댄다 — 추적 전 파일이 있어도 「맞는 파일이 없다」", *one_bad(res, A_MD, HEADV, '"js/old.js"', "맞는 파일이 없다"))
        fresh({A_MD: GOOD, "style.css": "x", "bible-note/CLAUDE.md": "가" * 1001})
        os.remove(os.path.join(g, "bible-note", "CLAUDE.md"))
        res = RC.check(g)
        t("[더함] 넘은 하위 CLAUDE.md 를 작업 폴더에서만 지움 → 실패 「커밋된 판 … 지워졌다」", *one_bad(res, "bible-note/CLAUDE.md", HEADV, "1001자", "작업 폴더에서는 지워졌다"))
        git("rm", "-q", "--cached", "--", "bible-note/CLAUDE.md")
        res = RC.check(g)
        t("[더함] 색인에서도 지움(커밋 전) → 여전히 실패", *one_bad(res, "bible-note/CLAUDE.md", HEADV, "1001자", "작업 폴더에서는 지워졌다"))
        g = make({A_MD: GOOD, "style.css": "x", "bible-note/CLAUDE.md": "가" * 1001})
        git("init", "-q")
        res = RC.check(g)
        t("[더함] 커밋이 하나도 없는 저장소의 넘은 하위 CLAUDE.md → 실패(알림 아님)", one_bad(res, "bible-note/CLAUDE.md", "1001자")[0] and not has(res["note"], "커밋 전"),
          "실제: %r" % (res,))
        fresh({A_MD: GOOD, "style.css": "x", "bible-note/CLAUDE.md": "가" * 1001})
        put(g, {"bible-note/CLAUDE.md": "나" * 1001})
        res = RC.check(g)
        t("[더함] 하위 CLAUDE.md 두 판이 같은 글자 수로 넘었으면 실패 1건", len(res["bad"]) == 1, "실제: %r" % res["bad"])
        fresh({A_MD: rule("js/relay.js"), "js/relay.js": "x", "style.css": "x"})
        put(g, {A_MD: GOOD})
        real_fp = RC.front_paths

        def boom2(text):
            if "relay" in text: raise RuntimeError("검사 버그")
            return real_fp(text)

        RC.front_paths = boom2
        try: res = RC.check(g)
        finally: RC.front_paths = real_fp
        t("[더함] 커밋된 판을 보다 넘어지면 그렇게 알린다", res["bad"] == [] and has(mine(res, "note", A_MD), "커밋된 판을 검사하다 넘어졌다", "RuntimeError"),
          "실제: %r" % (res,))
        # 끝 검증(P-F1 · X1) — 가져오기도 커밋 기준
        NOTE = "docs/notes/big.md"
        fresh({A_MD: GOOD + "@../../docs/notes/big.md\n", "style.css": "x", NOTE: "가" * 3000,
               "bible-note/CLAUDE.md": "@../docs/notes/big.md\n", "CLAUDE.md": "@docs/notes/big.md\n"})
        res = RC.check(g)
        t("커밋된 규칙 · 하위 CLAUDE.md · 뿌리 CLAUDE.md 의 @경로 → 실패 3건", len(res["bad"]) == 3 and one_bad(res, A_MD, AT)[0]
          and one_bad(res, "bible-note/CLAUDE.md", AT, "읽을 때마다")[0] and one_bad(res, "CLAUDE.md", AT)[0]
          and not has(res["bad"], HEADV), "실제: %r" % res["bad"])
        put(g, {A_MD: GOOD, "bible-note/CLAUDE.md": "주의\n", "CLAUDE.md": "지도\n"})
        res = RC.check(g)
        t("작업 폴더에서만 고쳤다 → 셋 다 「커밋된 판(HEAD)」 실패", len(res["bad"]) == 3 and all(HEADV in m and AT in m for m in res["bad"]),
          "실제: %r" % res["bad"])
        git("add", "--", A_MD, "bible-note/CLAUDE.md", "CLAUDE.md")
        git("commit", "-q", "-m", "fix-import")
        res = RC.check(g)
        t("고친 것을 커밋하면 통과 · 알림 없음", res["bad"] == [] and res["note"] == [], "실제: %r" % (res,))
        put(g, {R + "b.md": GOOD + "@../../docs/notes/big.md\n", "x/CLAUDE.md": "@../docs/notes/big.md\n"})
        res = RC.check(g)
        t("추적 전인 규칙 · 하위 CLAUDE.md 의 @경로 → 알림만(「이대로 커밋하면 실패한다」)", res["bad"] == []
          and has(mine(res, "note", R + "b.md"), AT, "아직 커밋 전") and has(mine(res, "note", "x/CLAUDE.md"), AT, "아직 커밋 전"), "실제: %r" % (res,))
        fresh({A_MD: GOOD + "@../../notes.md\n", "style.css": "x", "CLAUDE.md": "@notes.md\n"})
        res = RC.check(g)
        t("가리키는 파일이 없으면 가져오기가 아니다 → 통과", res["bad"] == [] and res["note"] == [], "실제: %r" % (res,))
        put(g, {"notes.md": "x"})
        res = RC.check(g)
        t("가리키는 파일이 추적 전(커밋 밖의 일 — Actions 는 통과한다) → 실패 아님 · 알림 2건", res["bad"] == []
          and has(mine(res, "note", A_MD), AT, "notes.md", "아직 커밋 전") and has(mine(res, "note", "CLAUDE.md"), AT, "아직 커밋 전"), "실제: %r" % (res,))
        git("add", "--", "notes.md")
        git("commit", "-q", "-m", "note")
        res = RC.check(g)
        t("그 파일까지 커밋하면 실패 2건", len(res["bad"]) == 2 and one_bad(res, A_MD, AT)[0] and one_bad(res, "CLAUDE.md", AT)[0], "실제: %r" % res["bad"])
        # 끝 검증 (나) F2 — .gitignore 된(디스크에만 있는) 파일을 가리키는 @경로 도 이 PC 의 세션마다 딸려 온다 → 실패
        fresh({A_MD: GOOD + "@../../private/big.md\n", "style.css": "x", ".gitignore": "private/\n.env\n",
               "private/big.md": "가" * 3000, ".env": "KEY=x\n", "CLAUDE.md": "키는 @.env 에 있다\n"})
        res = RC.check(g)
        t("F2: .gitignore 된 private/big.md 를 가리키는 규칙의 @경로 → 실패 1건(글에 「.gitignore」)",
          *one_bad(res, A_MD, AT, "private/big.md", ".gitignore"))
        t("F2: 뿌리 CLAUDE.md 의 @.env(.gitignore 된 파일) → 실패 · 실패는 둘뿐", one_bad(res, "CLAUDE.md", AT, ".env", ".gitignore")[0]
          and len(res["bad"]) == 2, "실제: %r" % (res,))
        fresh({A_MD: GOOD + "@../../notes.md\n", "style.css": "x", "CLAUDE.md": "@notes.md\n"})     # 커밋된 판은 (그때 없던) notes.md 를 가리킨다
        put(g, {A_MD: GOOD, "CLAUDE.md": "지도\n", "notes.md": "x"})                              # 작업 폴더에서는 @ 를 뺐고 notes.md 는 추적 전(무시 안 됨)
        res = RC.check(g)
        t("F2: 디스크에서 찾기는 작업 폴더의 판에만 — 커밋된 판이 추적 전 파일을 가리켜도 「.gitignore」 실패가 아니다",
          res["bad"] == [] and not has(res["note"], ".gitignore"), "실제: %r" % (res,))
        # 끝 검증 (나) 변이 다시 — 디스크에서 찾기는 대소문자를 가리지 않고 글에는 진짜 이름을 적는다 · 폴더는 파일이 아니다 ·
        # 파일 뒤에 더 붙은 경로(그 파일을 폴더로 읽는다)에 넘어지지 않는다
        fresh({A_MD: GOOD + "@../../private/big.md\n", "style.css": "x", ".gitignore": "private/\n", "private/Big.md": "가" * 3000,
               R + "b.md": GOOD + "@../../private/ 와 @../../private/Big.md/x\n"})
        res = RC.check(g)
        t("F2: 디스크에서 찾기 — 대소문자가 달라도 찾고 글에는 진짜 이름(private/Big.md) · .gitignore 된 폴더 · 파일 뒤에 더 붙은 경로는 통과",
          one_bad(res, A_MD, AT, "private/Big.md (목록에 없는 파일 — .gitignore")[0] and len(res["bad"]) == 1
          and not has(res["note"], "넘어졌다") and "건너뜀" not in "".join(res["ok"]), "실제: %r" % (res,))
        # 마지막 점검 N2 — .git 안의 파일도 디스크에서 찾아 막는다(Claude Code 는 가져온다) · 글은 「.gitignore 된 파일」이 아니다
        fresh({A_MD: GOOD + "@../../.git/config\n", "style.css": "x"})
        res = RC.check(g)
        t("N2: .git 안의 파일(.git/config)을 가리키는 @경로 → 실패 1건 · 글은 「목록에 없는 파일 — … .git …」",
          one_bad(res, A_MD, AT, ".git/config (목록에 없는 파일", ".git ·")[0] and len(res["bad"]) == 1, "실제: %r" % (res,))
        # 끝 검증 (나) F9 — 커밋된 판에 @ 하나 · 작업 폴더에서 하나 더 → 같은 @경로 를 「커밋된 판(HEAD)」 줄로 한 번 더 찍지 않는다
        fresh({A_MD: GOOD + "@../../docs/notes/big.md\n", "style.css": "x", NOTE: "가" * 3000, "sub/CLAUDE.md": "메모 @../docs/notes/big.md\n"})
        put(g, {A_MD: GOOD + "@../../docs/notes/big.md\n그리고 @../../style.css 도\n", "sub/CLAUDE.md": "메모 @../docs/notes/big.md\n그리고 @../style.css 도\n"})
        res = RC.check(g)
        t("F9: 커밋된 판에 @ 하나 + 작업 폴더에서 하나 더 → 실패 줄은 넷이 아니라 둘(「1개 더」 쪽만)", len(res["bad"]) == 2
          and one_bad(res, A_MD, AT, "1개 더")[0] and one_bad(res, "sub/CLAUDE.md", AT, "1개 더")[0] and not has(res["bad"], HEADV),
          "실제: %r" % res["bad"])
        put(g, {A_MD: GOOD + "@../../style.css 와 @../../docs/notes/big.md\n"})
        res = RC.check(g)
        t("F9: 작업 폴더의 첫 @ 가 다른 파일이면 커밋된 판의 줄도 그대로 나온다", len(mine(res, "bad", A_MD)) == 2
          and has(mine(res, "bad", A_MD), HEADV, "docs/notes/big.md 를") and has(mine(res, "bad", A_MD), "style.css 를", "1개 더"),
          "실제: %r" % res["bad"])
        # 끝 검증 (나) F10 ② — 커밋 목록 표는 소문자로 찾는다(대문자가 든 커밋된 파일을 가리키는 @ 가 알림으로 내려가지 않게)
        fresh({A_MD: GOOD + "@../../docs/big.md\n", "style.css": "x", "Docs/Big.md": "가" * 3000})
        res = RC.check(g)
        t("F10 ②: 커밋된 Docs/Big.md 를 가리키는 @../../docs/big.md → 실패 1건(글에 「Docs/Big.md 를」) · 알림에 가져오기 글 없음",
          one_bad(res, A_MD, AT, "Docs/Big.md 를")[0] and len(res["bad"]) == 1 and not has(res["note"], AT), "실제: %r" % (res,))
        # 끝 검증(P-F4) — 커밋된 하위 claude.md · CLAUDE.local.md 도 상한을 본다
        fresh({A_MD: GOOD, "style.css": "x", "docs/claude.md": "가" * 1001, "x/CLAUDE.local.md": "가" * 1001})
        res = RC.check(g)
        t("P-F4: 커밋된 하위 claude.md · CLAUDE.local.md 1001자 → 실패 2건", len(res["bad"]) == 2
          and one_bad(res, "docs/claude.md", "1001자")[0] and one_bad(res, "x/CLAUDE.local.md", "1001자")[0], "실제: %r" % res["bad"])
        # 끝 검증(P-F3) — 폴더 이름의 대소문자가 다른 규칙 폴더(.claude/Rules/): 윈도 · 맥은 규칙으로 읽고 리눅스(Actions)는 못 본다
        fresh({".claude/Rules/a.md": NOFM, "style.css": "x"})
        res = RC.check(g)
        t("P-F3: 커밋된 .claude/Rules/a.md → 실패 「대소문자」(틀린 규칙이 알림으로만 지나가지 않는다)",
          has(res["bad"], ".claude/Rules/a.md", "대소문자", "소문자") and res["ok"] == [], "실제: %r" % (res,))
        git("rm", "-q", "--", ".claude/Rules/a.md")
        res = RC.check(g)
        t("P-F3: 지웠어도 커밋하기 전에는 실패 그대로(커밋된 판에 남아 있다 — Actions 가 보는 것)",
          has(res["bad"], ".claude/Rules/a.md", "대소문자"), "실제: %r" % (res,))
        git("commit", "-q", "-m", "rm")
        res = RC.check(g)
        t("P-F3: 지운 것을 커밋하면 통과", res["bad"] == [] and not has(res["note"], "대소문자"), "실제: %r" % (res,))
        put(g, {".claude/Rules/b.md": GOOD})
        res = RC.check(g)
        t("P-F3: 커밋 전인 .claude/Rules/b.md → 실패 아님 · 알림(「이대로 커밋하면 실패한다」)", not has(res["bad"], "대소문자")
          and has(res["note"], ".claude/Rules/b.md", "대소문자", "이대로 커밋하면 실패한다"), "실제: %r" % (res,))
        fresh({A_MD: GOOD, "style.css": "x"})
        put(g, {".Claude/rules2/x.md": NOFM, "docs/.claude/Rules/y.md": NOFM})
        res = RC.check(g)
        t("P-F3: 이름이 다른 폴더(.Claude/rules2/ · 하위 폴더의 것)는 그 까닭으로 막지 않는다", not has(res["bad"] + res["note"], "대소문자"), "실제: %r" % (res,))
        # 끝 검증 (나) F5 — 윈도에서는 폴더째 git mv 가 한 번에 안 된다 → 글이 임시 이름을 거치는 두 걸음을 시킨다 ·
        # 색인에서 이미 바꾼 뒤(커밋 전)에는 「… 의 커밋된 판(HEAD)」 — 무엇을 커밋할지 말한다
        fresh({".claude/Rules/a.md": GOOD, "style.css": "x"})
        res = RC.check(g)
        t("F5: 폴더 이름 대소문자 실패 글이 임시 이름을 거치는 두 걸음 git mv 를 시킨다", len(res["bad"]) == 1
          and has(res["bad"], ".claude/Rules/a.md", "git mv .claude/Rules .claude/rules-tmp", "git mv .claude/rules-tmp .claude/rules")
          and not has(res["bad"], HEADV), "실제: %r" % (res,))
        git("mv", ".claude/Rules", ".claude/rules-tmp")
        git("mv", ".claude/rules-tmp", ".claude/rules")
        res = RC.check(g)
        t("F5: 글대로 두 걸음 바꾼 뒤(커밋 전) → 「… 의 커밋된 판(HEAD) … 색인에서는 이미 바꿨거나 지웠다 — 그 변경을 커밋할 것」 1건",
          one_bad(res, ".claude/Rules/a.md", HEADV, "대소문자", "색인에서는 이미 바꿨거나 지웠다 — 그 변경을 커밋할 것")[0] and len(res["bad"]) == 1,
          "실제: %r" % (res,))
        git("commit", "-q", "-m", "mv")
        res = RC.check(g)
        t("F5: 커밋하면 통과", res["bad"] == [] and not has(res["note"], "대소문자") and len(res["ok"]) == 1, "실제: %r" % (res,))
        # 끝 검증 (나) F6 — 커밋된 규칙 파일의 이름을 디스크에서 대소문자만 바꿨다(윈도 · 맥의 git 은 같은 파일로 본다)
        fresh({R + "Style.md": GOOD, "style.css": "x"})
        os.rename(os.path.join(g, ".claude", "rules", "Style.md"), os.path.join(g, ".claude", "rules", "style.md"))
        if not os.path.isfile(os.path.join(g, ".claude", "rules", "Style.md")):
            print("  건너뜀 — 대소문자를 가리는 파일 시스템이라 F6 장면(이름의 대소문자만 바꾼 파일)이 서지 않는다")
        else:
            put(g, {R + "style.md": NOFM, R + "new.md": NOFM})
            res = RC.check(g)
            t("F6: 커밋된 Style.md 를 디스크에서 style.md 로 바꾸고 틀리게 고쳤다 → 커밋 전에도 실패 한 줄(커밋된 이름) · 추적 전인 new.md 는 알림 그대로",
              one_bad(res, R + "Style.md", "머리말이 없다")[0] and len(res["bad"]) == 1 and not has(res["bad"], HEADV)
              and has(mine(res, "note", R + "new.md"), "머리말이 없다", "아직 커밋 전"), "실제: %r" % (res,))
            git("add", "--", R + "Style.md")                 # git status 가 보이는 이름(색인의 이름)으로 — 디스크 이름으로는 아무것도 안 올라간다
            git("commit", "-q", "-m", "edit")
            res = RC.check(g)
            t("F6: 그것을 커밋한 뒤에도 같은 한 줄(「지워졌다」가 아니다)", one_bad(res, R + "Style.md", "머리말이 없다")[0] and len(res["bad"]) == 1
              and not has(res["bad"], HEADV) and has(mine(res, "note", R + "new.md"), "아직 커밋 전"), "실제: %r" % (res,))
            fresh({R + "Style.md": GOOD, "style.css": "x"})
            git("mv", R + "Style.md", R + "style.md")
            put(g, {R + "style.md": NOFM})
            res = RC.check(g)
            t("F6: git mv 로 색인에서 이름을 바꾸는 중이면 커밋된 이름으로 보지 않는다 — 알림 그대로(이름을 바꾸는 중인 파일)",
              res["bad"] == [] and has(mine(res, "note", R + "style.md"), "머리말이 없다", "아직 커밋 전"), "실제: %r" % (res,))
            fresh({R + "style.md": GOOD, "style.css": "x"})          # 거꾸로 — 커밋된 이름은 소문자 · 디스크 이름에 대문자(찾기는 소문자로)
            os.rename(os.path.join(g, ".claude", "rules", "style.md"), os.path.join(g, ".claude", "rules", "Style.md"))
            put(g, {R + "Style.md": NOFM})
            res = RC.check(g)
            t("F6: 거꾸로(커밋된 style.md 를 디스크에서 Style.md 로) 바꿔도 커밋된 이름으로 본다 → 실패 한 줄(style.md)",
              one_bad(res, R + "style.md", "머리말이 없다")[0] and len(res["bad"]) == 1 and not has(res["bad"], HEADV), "실제: %r" % (res,))
        # 끝 검증 (나) F3 — 뿌리 CLAUDE.local.md 도 뿌리 자리다(세션마다 읽힌다) — 글자 판 · @경로 는 보고 길이는 세지 않는다
        fresh({A_MD: GOOD, "style.css": "x", NOTE: "가" * 3000, "CLAUDE.local.md": "@docs/notes/big.md\n" + "가" * 3000})
        res = RC.check(g)
        t("F3: 커밋된 뿌리 CLAUDE.local.md 의 @경로 → 실패 1건 · 길이(3000자)는 세지 않는다", one_bad(res, "CLAUDE.local.md", AT)[0]
          and len(res["bad"]) == 1 and not has(res["bad"] + res["note"], "자를 넘었다"), "실제: %r" % (res,))
        fresh({A_MD: GOOD, "style.css": "x", "CLAUDE.local.md": "한글 본문".encode("cp949")})
        res = RC.check(g)
        t("F3: 커밋된 뿌리 CLAUDE.local.md 를 cp949 로 저장했다 → 실패(UTF-8)", *one_bad(res, "CLAUDE.local.md", "UTF-8 로 읽히지 않는다"))
        fresh({A_MD: GOOD, "style.css": "x", NOTE: "가" * 3000})
        put(g, {"CLAUDE.local.md": "@docs/notes/big.md\n" + "가" * 3000})
        res = RC.check(g)
        t("F3: 추적 전인 뿌리 CLAUDE.local.md 의 @경로 → 알림만(「아직 커밋 전」) · 하위 CLAUDE.md 로 세지 않는다", res["bad"] == []
          and has(mine(res, "note", "CLAUDE.local.md"), AT, "아직 커밋 전") and res["ok"] == [ok_line(1, 1, "a.md", len(GOOD), "하위 CLAUDE.md 없음")],
          "실제: %r" % (res,))
        # 끝 검증 (나) X2 — 소문자 이름의 .claude/claude.md 도 뿌리 CLAUDE.md 와 같은 자리다(윈도 · 맥은 그 이름으로 연다)
        fresh({A_MD: GOOD, "style.css": "x", ".claude/claude.md": "가" * 3000})
        res = RC.check(g)
        t("X2: 커밋된 .claude/claude.md 3000자 → 실패 아님 · 알림에 「같은 자리」(글머리는 실제 이름)", res["bad"] == []
          and has(mine(res, "note", ".claude/claude.md"), "뿌리 CLAUDE.md 와 같은 자리"), "실제: %r" % (res,))
    end()

    # ── preflight 배선 ───────────────────────────────────────────────
    begin("건너뜀 · 알림] V6 · V7 — 못 읽은 파일 · 검사가 넘어진 파일은 그 파일만 건너뛰고 수를 밝힌다")
    sk = make({R + "a.md": GOOD, R + "b.md": rule("js/relay.js"), "style.css": "x", "js/relay.js": "x"})
    want = "규칙 파일 2개 (그 가운데 1개는 건너뜀) — 머리말 · 경로 패턴 1개에 맞는 파일"
    real_read = RC._read

    def deny(root, name):
        if name.endswith("/b.md"): raise PermissionError("denied")
        return real_read(root, name)

    RC._read = deny
    try: res = RC.check(sk)
    finally: RC._read = real_read
    t("읽지 못한 규칙 파일 → 실패 아님 · 「읽지 못해 건너뛰었다(PermissionError)」", res["bad"] == []
      and has(mine(res, "note", R + "b.md"), "읽지 못해 건너뛰었다", "PermissionError"), "실제: %r" % (res,))
    t("통과 줄에 건너뛴 수가 드러난다(V7)", len(res["ok"]) == 1 and res["ok"][0].startswith(want), "실제: %r" % res["ok"])
    real_front = RC.front_paths

    def boom(text):
        if "relay" in text: raise RuntimeError("검사 버그")
        return real_front(text)

    RC.front_paths = boom
    try: res = RC.check(sk)
    finally: RC.front_paths = real_front
    t("검사가 넘어진 파일 → 실패 아님 · 「검사하다 넘어졌다(RuntimeError) · 이 파일만 건너뛰었다」", res["bad"] == []
      and has(mine(res, "note", R + "b.md"), "검사하다 넘어졌다", "RuntimeError", "이 파일만 건너뛰었다")
      and len(res["ok"]) == 1 and res["ok"][0].startswith(want), "실제: %r" % (res,))
    envs, real_run = [], subprocess.run

    def spy(cmd, **kw):
        envs.append((kw.get("env") or {}).get("GIT_OPTIONAL_LOCKS"))
        return real_run(cmd, **kw)

    subprocess.run = spy
    try: RC.check(sk)
    finally: subprocess.run = real_run
    t("git 은 늘 선택 잠금을 끄고 부른다(GIT_OPTIONAL_LOCKS=0 — 색인을 고쳐 쓰지 않는다)", len(envs) >= 1 and set(envs) == {"0"}, "실제: %r" % envs)
    end()

    # ── preflight 배선(아래) ─────────────────────────────────────────
    begin("배선] tools/preflight.py 의 [규칙] 은 부르고 찍기만 한다")
    with open(os.path.join(ROOT, "tools", "preflight.py"), encoding="utf-8") as f:
        src = f.read()
    a, b = src.find("# ── 경로 조건 규칙"), src.find("# ── 노트 색인")
    block = src[a:b] if 0 <= a < b else ""
    t("[규칙] 블록이 있다", bool(block))
    t("tools/rules_check.py 를 불러 check(ROOT) 를 부른다", '"rules_check.py"' in block and ".check(ROOT)" in block)
    t("옛 검사 코드가 남아 있지 않다", "_rule_glob" not in src and "_rule_paths" not in src and "_repo_files" not in src)
    t("넘어지면 노란 「건너뜀」 — 예외 종류와 짧은 글만(%r 로 바이트를 통째로 찍지 않는다)",
      "건너뜀" in block and "except Exception" in block and "%r" not in block and "__name__" in block)

    def run_block(root, bad=None):
        """preflight 의 [규칙] 블록만 떼어 돌린다 → (ok() · bad() 가 받은 글, 화면에 찍힌 글). bad = 실패를 받는 함수를 바꿔 끼울 때."""
        got = {"ok": [], "bad": []}
        buf, old = io.StringIO(), sys.stdout
        sys.stdout = buf
        env = {"os": os, "ROOT": root, "ok": got["ok"].append, "bad": (bad(got) if bad else got["bad"].append)}
        try:
            exec(compile(block, "preflight.py [규칙]", "exec"), env)
        finally:
            sys.stdout = old
        skipped_flag[0] = env.get("_rc_skipped")
        return got, buf.getvalue()

    skipped_flag = [None]

    with open(os.path.join(ROOT, "tools", "rules_check.py"), "rb") as f:
        module = f.read()
    got, out = run_block(make({R + "a.md": GOOD, "style.css": "x", "tools/rules_check.py": module}))
    t("블록만 떼어 돌려도 된다(다른 검사의 변수에 기대지 않는다) — 통과 줄은 ok() 로", got["bad"] == [] and len(got["ok"]) == 1
      and got["ok"][0].startswith("규칙 파일 1개") and "건너뜀" not in out, "실제: %r / %r" % (got, out))
    t("끝 검증(P-F2): 검사가 돌았으면 「건너뜀」 표시가 꺼져 있다", skipped_flag[0] is False, "실제: %r" % (skipped_flag[0],))
    got, out = run_block(make({R + "a.md": NOFM, "style.css": "x", "tools/rules_check.py": module}))
    t("틀린 규칙 파일 → bad() 1건 · 알림은 노란 「주의」 줄", len(got["bad"]) == 1 and got["ok"] == []
      and "주의" in out and "규칙 파일 쓰는 법" in out and "건너뜀" not in out, "실제: %r / %r" % (got, out))
    got, out = run_block(make({R + "a.md": NOFM}))
    t("모듈이 없으면 「건너뜀」 한 줄 — 검사 버그가 아니라 파일이 빠졌다고 말한다 · bad() 는 부르지 않는다(V10)", got == {"ok": [], "bad": []}
      and out.count("건너뜀") == 1 and "tools/rules_check.py 가 없다" in out and "같은 커밋" in out and "검사 버그" not in out
      and "이 검사로는 배포를 막지 않는다" in out,
      "실제: %r / %r" % (got, out))
    got, out = run_block(make({R + "a.md": NOFM, "tools/rules_check.py": 'def check(root):\n    raise ValueError("\\xff\\xfe-\\x00" * 3000)\n'}))
    t("check 가 넘어지면 「건너뜀」 한 줄 — 예외 종류와 짧은 글만", got == {"ok": [], "bad": []} and out.count("건너뜀") == 1
      and "ValueError" in out and len(out) < 400, "실제: %r / 찍힌 글 %d자" % (got, len(out)))
    t("그때는 「이 검사로는 배포를 막지 않는다」고 말한다(실패가 하나도 적히지 않았다 · 다른 검사의 실패는 그대로 막는다)",
      "이 검사로는 배포를 막지 않는다" in out, "실제: %r" % out)
    t("끝 검증(P-F2): 검사가 넘어졌으면 「건너뜀」 표시가 켜진다", skipped_flag[0] is True, "실제: %r" % (skipped_flag[0],))
    got, out = run_block(make({R + "a.md": NOFM}))
    t("끝 검증(P-F2): 모듈이 없어도 「건너뜀」 표시가 켜진다", skipped_flag[0] is True and out.count("건너뜀") == 1, "실제: %r / %r" % (skipped_flag[0], out))
    a2 = src.find("# ── 결과")
    tail = src[a2:] if a2 > 0 else ""

    def run_tail(skipped, fail=()):
        """preflight 의 끝(결과) 블록만 떼어 돌린다 → (끝 코드, 찍힌 글)."""
        buf, old = io.StringIO(), sys.stdout
        sys.stdout = buf
        code = 0
        try:
            exec(compile(tail, "preflight.py 결과", "exec"), {"sys": sys, "os": os, "fail": list(fail), "_rc_skipped": skipped})
        except SystemExit as e:
            code = e.code or 0
        finally:
            sys.stdout = old
        return code, buf.getvalue()

    t("결과 블록이 있다", bool(tail) and "_rc_skipped" in tail)
    code, out = run_tail(False)
    t("끝 검증(P-F2): 모두 돌고 통과 → 「모두 통과 — 배포해도 된다」 · 끝 코드 0", code == 0 and "모두 통과 — 배포해도 된다" in out and "[규칙]" not in out, "실제: %r / %r" % (code, out))
    code, out = run_tail(True)
    t("끝 검증(P-F2): [규칙] 검사가 건너뛰어졌으면 끝 줄이 그것을 밝힌다(끝 코드는 0 그대로 — 배포는 막지 않는다)",
      code == 0 and "모두 통과" not in out and "[규칙] 검사는 돌지 못했다" in out and "건너뜀" in out, "실제: %r / %r" % (code, out))
    code, out = run_tail(True, fail=["x"])
    t("끝 검증(P-F2): 실패가 있으면 그대로 멈춘다(끝 코드 1)", code == 1 and "배포를 멈춘다" in out, "실제: %r / %r" % (code, out))
    saved = os.environ.pop("GITHUB_ACTIONS", None)
    try:
        code, out = run_tail(True)
        t("끝 검증(P-F2): Actions 밖에서는 경고 표시 줄(::warning)을 찍지 않는다", "::warning" not in out, "실제: %r" % out)
        os.environ["GITHUB_ACTIONS"] = "true"
        code, out = run_tail(True)
        t("끝 검증(P-F2): Actions 에서는 경고 표시 한 줄을 단다(요약 화면에 보인다 · 끝 코드 0)",
          code == 0 and out.count("::warning ") == 1 and "[규칙]" in out.split("::warning ")[1].split("\n")[0], "실제: %r / %r" % (code, out))
        code, out = run_tail(False)
        t("끝 검증(P-F2): 검사가 돌았으면 Actions 에서도 경고 표시가 없다", "::warning" not in out and "모두 통과" in out, "실제: %r" % out)
    finally:
        if saved is None: os.environ.pop("GITHUB_ACTIONS", None)
        else: os.environ["GITHUB_ACTIONS"] = saved
    # V2-6 — 실패를 이미 적은 뒤에 넘어지면 「배포는 막지 않는다」고 말하지 않는다(끝 코드는 그 실패 때문에 1 이다)
    got, out = run_block(make({R + "a.md": NOFM, "tools/rules_check.py": 'def check(root):\n    return {"ok": [], "bad": ["x"]}\n'}))
    t("V2-6: note 가 빠진 결과도 넘어지지 않고 받는다", got == {"ok": [], "bad": ["x"]} and "건너뜀" not in out, "실제: %r / %r" % (got, out))

    def second_raises(got):
        def bad(msg):
            got["bad"].append(msg)
            if len(got["bad"]) == 2: raise UnicodeEncodeError("cp949", "x", 0, 1, "찍지 못하는 글자")
        return bad

    fake = 'def check(root):\n    return {"ok": [], "bad": ["첫째", "둘째", "셋째"], "note": []}\n'
    got, out = run_block(make({R + "a.md": NOFM, "tools/rules_check.py": fake}), bad=second_raises)
    t("V2-6: 실패를 적다가 넘어지면 「건너뜀」 줄이 「위에 적힌 실패는 그대로다」라고 말한다", got["bad"] == ["첫째", "둘째"] and out.count("건너뜀") == 1
      and "UnicodeEncodeError" in out and "위에 적힌 실패" in out and "막지 않는다" not in out, "실제: %r / %r" % (got, out))
    # 끝 검증 (나) F7 — 뿌리 CLAUDE.md 가 UTF-8 이 아니면 [길이] 가 넘어지지 않고 스스로 실패를 적는다([규칙] 이 건너뜀이어도 끝 코드 1)
    a3, b3 = src.find("def read(p):"), src.find("# ── 1)")
    a4, b4 = src.find("# ── CLAUDE.md 길이"), src.find("# ── 경로 조건 규칙")
    lblock = src[a3:b3] + src[a4:b4] if 0 <= a3 < b3 and 0 <= a4 < b4 else ""

    def run_len(root):
        """preflight 의 read() 와 [길이] 블록만 떼어 돌린다 → (ok() · bad() 가 받은 글, 넘어졌으면 그 예외)."""
        got, err = {"ok": [], "bad": []}, None
        buf, old = io.StringIO(), sys.stdout
        sys.stdout = buf
        try:
            exec(compile(lblock, "preflight.py [길이]", "exec"), {"os": os, "ROOT": root, "ok": got["ok"].append, "bad": got["bad"].append})
        except Exception as e:
            err = e
        finally:
            sys.stdout = old
        return got, err

    got, err = run_len(make({"CLAUDE.md": "가" * 8001}))
    t("F7: [길이] 블록(read 와 함께)만 떼어 돌려도 된다 — 8000자를 넘으면 bad() 1건", bool(lblock) and err is None and len(got["bad"]) == 1
      and "8000자를 넘었다" in got["bad"][0], "실제: %r / %r" % (err, got))
    got, err = run_len(make({"CLAUDE.md": "가" * 8000}))
    t("F7: 8000자는 통과(상한까지는 된다) — bad() 없이 ok() 1건", err is None and got["bad"] == [] and len(got["ok"]) == 1
      and "8000자 (상한 8000)" in got["ok"][0], "실제: %r / %r" % (err, got))
    got, err = run_len(make({"CLAUDE.md": "한글 본문".encode("cp949")}))
    code, out = run_tail(True, fail=got["bad"])
    t("F7: 뿌리 CLAUDE.md 가 cp949 → [길이] 가 넘어지지 않고 「UTF-8 로 읽히지 않아 길이를 세지 못했다」 · [규칙] 이 건너뜀이어도 끝 코드 1",
      err is None and len(got["bad"]) == 1 and "UTF-8 로 읽히지 않아 길이를 세지 못했다" in got["bad"][0] and code == 1 and "배포를 멈춘다" in out,
      "실제: %r / %r / 끝 코드 %r" % (err, got, code))
    end()


try:
    main()
finally:
    cleanup()

print()
print("모두 통과 — 시험 %d개" % total[0] if not fails else "실패 %d개 / 시험 %d개" % (len(fails), total[0]))
sys.exit(1 if fails else 0)
