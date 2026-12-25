# -*- coding: utf-8 -*-
"""tools/rules_check.py 의 pattern_re 를 진짜 ignore 꾸러미 두 판과 맞대 본다 — 손으로 돌리는 확인(준비물: node · npm · 인터넷).

    python tests/rules-check.oracle.py [씨앗 …]          기본 씨앗 1 2 3 · 씨앗 하나에 패턴 2000개

Claude Code 는 규칙 파일의 paths 를 다듬은 뒤(중괄호 펼치기 → 끝의 /** 떼기 → 빈 것 버리기) ignore 꾸러미(gitignore 방식)로 맞춘다.
이 검사는 그 맞추기를 정규식으로 옮겼다(tools/rules_check.py 의 _piece_src · _glob). 옮긴 것이 실제와 같은지 무작위 패턴 × 경로로 견준다.

    파이썬:  pattern_re(패턴).match(경로)
    실제:    ignore().add(펼치고 다듬은 패턴들).ignores(경로)          ← 옛 판(OLD)과 지금 판(npm 의 latest) 둘 다

⚠️ ignore 꾸러미는 판마다 읽는 법이 다르다 — 그래서 두 판으로 본다.
  · 옛 판 = 7.0.5. Claude Code 2.1.206 실행 파일에 묶인 것과 동작이 같다(2026-12-25 · 그 실행 파일에서 꺼낸 코드와
    패턴 1만 7천 개 × 경로 260개를 견줘 어긋남 0 · 실제 세션에서도 "js/**/" 가 js/relay.js 에 붙었다).
  · 지금 판 = 7.0.18(2026-12-15). 7.0.6 부터 크게 다시 쓰였다 — 끝이 **/ 인 패턴 · *** · 잇단 **/**/ 를 옛 판과 다르게 읽는다.
  · 새 Claude Code(2.1.358)는 코드가 글로 남아 있지 않아 어느 판을 묶었는지 읽지 못했다. 그래서 두 판이 갈리는 꼴은
    pattern_problem 이 아예 막고(받지 않고), 받는 패턴은 두 판 모두와 같게 읽는지 여기서 본다.

보는 것 셋(모두 0 이어야 한다):
  ① 받는 패턴에서 파이썬 ↔ 옛 판   ② 받는 패턴에서 파이썬 ↔ 지금 판   ③ 받는 패턴인데 두 판이 서로 갈리는 것
  · 「파이썬만 맞음」 = 죽은 규칙을 통과시킬 수 있다 · 「실제만 맞음」 = 멀쩡한 규칙을 막을 수 있다.
  · ③ 이 나오면 새로 갈리는 꼴이 생긴 것이다 — pattern_problem 에 막을 꼴을 더한다(정규식을 한 판에 맞추지 말 것).
  · 펼치기는 모듈의 _pieces 를 그대로 쓴다 — 펼치기 자체는 tests/rules-check.test.py 의 [글롭] · [중괄호] 묶음이 본다.
  · pattern_problem 이 막는 패턴은 ①②③ 에서 빼고, 그 가운데 두 판이 갈리는 것이 몇인지만 알린다(막은 까닭마다 따로 센다).
    만드는 패턴에는 막히는 꼴도 일부러 섞는다 — 끝 빈칸이 남는 것(" /**" · " {,b}") · 한 이름에 별표가 많은 것.

임시 폴더에 package.json 을 두고 그 안에 두 판을 깐 뒤(npm install … --prefix 임시폴더) 끝나면 지운다 — 저장소와 홈 폴더는 건드리지 않는다.
node 나 npm 이 없거나 설치가 안 되면 「건너뜀」으로 끝난다(끝 코드 0).
⚠️ preflight · 훅 · Actions 에는 걸지 않는다 — 준비물이 필요한 검사다. _glob · _piece_src · pattern_re · pattern_problem 을 고쳤을 때 손으로 돌린다.
"""
import importlib.util
import io
import json
import os
import random
import shutil
import subprocess
import sys
import tempfile

sys.dont_write_bytecode = True
for _s in (sys.stdout, sys.stderr):
    try: _s.reconfigure(encoding="utf-8")
    except Exception: pass

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PER_SEED = 2000
OLD = "7.0.5"                   # Claude Code 2.1.206 에 묶인 것과 동작이 같은 판(머리 주석)

_spec = importlib.util.spec_from_file_location("rules_check", os.path.join(ROOT, "tools", "rules_check.py"))
RC = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(RC)

# 경로 이름 · 패턴 조각 — 평범한 것과 드문 것(빗금에 안 붙은 ** · 정규식 글자 · 한글 · 빈칸)을 섞는다
NAMES = ["a", "b", "js", "css", "x.js", "a.js", "a.css", "relay.js", "page.html", "foo", "supabase", ".claude", "rules", "index.ts", "A.JS",
         "자료", "한 글.md", "a b", "x{}.js", "a!b", "a#b", ".js", "a.ts", "y.tsx", "ab", "jas", "jss", "a.", "$x", "a+b", "(a)", "a|b", "^a",
         "a$", "a~", "@a", "a=b", "a;b", "a&b", "%20", "a.b.c", "-a", "--", "a..b", "..a", "a..", "{a}", "aXb", "xa", "ax", "s", "j"]
FIXED = ["a", "a/b", "js/a.js", "css/a.js", "x/css/a.js", "sub/page.html", "page.html", "js/relay.js", "a/foo/x.js", "foo/x.js",
         "supabase/a.sql", "docs/supabase/x.md", "docs/supabase.md", "supabase", "x.ts", "sub/y.tsx", ".claude/rules/a.md", "style.css",
         "x/style.css", "#a.css", "!x.js", "a/b/c/d/e.js", "JS/RELAY.JS", "js/a.JS", "a b/c d.md", "자료/소책자/a.html", "x{}.js", "a{b.js",
         ".js", "a/.js", "j", "jx/y", "axb", "a/x/y/b"]
SEG = ["a", "b", "js", "css", "*.js", "*", "**", "?", "a*", "*.css", "x.js", "a.js", "relay.js", "page.html", "foo", "supabase", ".claude",
       "rules", "*.{js,ts}", "*.{ ts, tsx }", "{js,css}", "{ js, css }", "{a,b}", "{a, b }", "{a,}", "{}", "a?", "?.js", "*.*", "A.JS", "자료",
       "한 글.md", "a b", "{js/a.js,page.html}", "{relay.js,foo/x.js}", "{a,/**}", "{**,a}", "{a/**,b}", "***", "a!b", "a#b", "x{}.js",
       "{.js,a.js}", "*.ts", "y.tsx", "a**", "**a", "a**b", "*a*", "??", "*?", ".*", "*.", "a.*", "**.js", "j**", "**s", "*.JS", "S*",
       "{a**,b}", "{ **a , b }", "{*,x}", "a..b", "$x", "a+b", "(a)", "a|b", "^a", "a$", "a~", "@a", "a=b", "a;b", "a&b", "%20", "{a}",
       "{ a }", "a.b.c", "-a", "--", "ab", "*a*b*", "*a*b*c*", "a*b*c*d*e", "*a*b*c*d*", "*.{a*b*c,js}"]

JS = r"""
const libs = [require('ignore-old'), require('ignore-new')];
const fs = require('fs');
const job = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const out = [];
for (const globs of job.globs) {
  const pair = [];
  for (const ignore of libs) {
    let ig;
    try { ig = ignore().add(globs); } catch (e) { pair.push(null); continue; }
    let row = '';
    for (const p of job.paths) {
      try { row += ig.ignores(p) ? '1' : '0'; } catch (e) { row += '2'; }      // 2 = ignore 가 받지 않는 경로
    }
    pair.push(row);
  }
  out.push(pair);
}
fs.writeFileSync(process.argv[3], JSON.stringify({
  versions: [require('ignore-old/package.json').version, require('ignore-new/package.json').version], rows: out}));
"""


def w(s):
    print(s)


def make_patterns(rnd, n):
    pats, seen = [], set()
    while len(pats) < n:
        p = "/".join(rnd.choice(SEG) for _ in range(rnd.randint(1, 4)))
        if rnd.random() < 0.15: p = "/" + p
        r = rnd.random()
        if r < 0.12: p += "/"
        elif r < 0.30: p += "/**"
        elif r < 0.34: p += "/**/"
        elif r < 0.38: p += "/*"
        elif r < 0.40: p += " /**"                      # 끝의 /** 를 떼면 끝 빈칸이 남는다 — pattern_problem 이 막는 꼴(두 판이 갈리는지 센다)
        elif r < 0.41: p += "\t/**"
        elif r < 0.43: p += " {,b}"                     # 펼치면 한 갈래의 끝에 빈칸이 남는다
        if rnd.random() < 0.08: p = " " + p + "  "
        if p not in seen:
            seen.add(p)
            pats.append(p)
    return pats


def refined(pat):
    """Claude Code 가 ignore 에 넘기는 목록 — 펼치고, 끝의 /** 를 떼고, 빈 것을 버린다. 남는 것이 없거나 모두 ** 면 None(조건 없는 규칙)."""
    out = [q for q in (p[:-3] if p.endswith("/**") else p for p in RC._pieces(pat.strip())) if q]
    return None if not out or all(q == "**" for q in out) else out


def main():
    seeds = [int(a) for a in sys.argv[1:]] or [1, 2, 3]
    node, npm = shutil.which("node"), shutil.which("npm")
    if not node or not npm:
        w("건너뜀 — node 와 npm 이 있어야 돈다(없어도 배포와는 상관없다 · 이 확인은 손으로 돌리는 것이다)")
        return 0
    tmp = tempfile.mkdtemp(prefix="rules-oracle-")
    try:
        # ⚠️ package.json 을 먼저 둔다 — 없으면 npm 이 윗폴더를 거슬러 올라가 package.json 이 있는 곳(예: 홈 폴더)에 깐다(2026-12-25 한 번 그랬다)
        with io.open(os.path.join(tmp, "package.json"), "w", encoding="utf-8") as f:
            f.write('{"name": "rules-oracle", "version": "0.0.0", "private": true}\n')
        r = subprocess.run([npm, "install", "ignore-old@npm:ignore@" + OLD, "ignore-new@npm:ignore@latest",
                            "--prefix", tmp, "--no-audit", "--no-fund", "--no-save"], cwd=tmp,
                           stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=300)
        if r.returncode or not all(os.path.isdir(os.path.join(tmp, "node_modules", d)) for d in ("ignore-old", "ignore-new")):
            w("건너뜀 — ignore 꾸러미를 깔지 못했다(인터넷 · npm 설정을 볼 것): " + " ".join(r.stdout.decode("utf-8", "replace").split())[:200])
            return 0
        with io.open(os.path.join(tmp, "oracle.js"), "w", encoding="utf-8") as f:
            f.write(JS)
        WHO = ("옛 판", "지금 판")
        total = {"받는 패턴": 0, "막은 패턴": 0, "쌍": 0, "두 판이 갈림": 0, "막은 것 가운데 갈림": 0}
        miss = {(who, kind): 0 for who in WHO for kind in ("파이썬만 맞음", "실제만 맞음")}
        shown, versions, why = 0, ["?", "?"], {}          # why = 막은 까닭마다 [막은 수, 그 가운데 두 판이 갈리는 수]
        for seed in seeds:
            rnd = random.Random(seed)
            paths = sorted(set(["/".join(rnd.choice(NAMES) for _ in range(rnd.randint(1, 4))) for _ in range(260)] + FIXED))
            pats, globs, open_ = [], [], []
            for p in make_patterns(rnd, PER_SEED):
                try: g = refined(p)
                except ValueError: continue                      # 너무 많이 펼쳐지는 패턴 — 견줄 것이 없다
                pats.append(p); globs.append(g); open_.append(RC.pattern_problem(p))
            job, res = os.path.join(tmp, "job.json"), os.path.join(tmp, "res.json")
            with io.open(job, "w", encoding="utf-8") as f:
                json.dump({"globs": [g or ["**"] for g in globs], "paths": paths}, f, ensure_ascii=False)
            r = subprocess.run([node, "oracle.js", job, res], cwd=tmp, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                               stderr=subprocess.STDOUT, timeout=600)
            if r.returncode:
                w("건너뜀 — node 가 넘어졌다: " + " ".join(r.stdout.decode("utf-8", "replace").split())[:300])
                return 0
            with io.open(res, encoding="utf-8") as f:
                got = json.load(f)
            versions = got["versions"]
            for pat, g, ok, rows in zip(pats, globs, open_, got["rows"]):
                if None in rows:
                    continue
                # 조건 없는 규칙이 되는 패턴은 두 판 모두 「모든 파일에 맞는다」로 친다
                real = [[True if g is None else ch == "1" for ch in row] for row in rows]
                skip = [("2" in (a, b)) for a, b in zip(*rows)]
                split = [i for i in range(len(paths)) if not skip[i] and real[0][i] != real[1][i]]
                if ok is not None:                               # ok = 막은 까닭(받는 패턴이면 None)
                    total["막은 패턴"] += 1
                    total["막은 것 가운데 갈림"] += bool(split)
                    row = why.setdefault(ok.split(" — ")[0][:34], [0, 0])
                    row[0] += 1; row[1] += bool(split)
                    continue
                total["받는 패턴"] += 1
                if split:
                    total["두 판이 갈림"] += 1
                    if shown < 40:
                        shown += 1
                        w("  두 판이 갈림  %r 대 %r  (옛 판 %s · 지금 판 %s · ignore 에 넘긴 것 %s)"
                          % (pat, paths[split[0]], real[0][split[0]], real[1][split[0]], json.dumps(g, ensure_ascii=False)))
                rx = RC.pattern_re(pat)
                for i, path in enumerate(paths):
                    if skip[i]:
                        continue
                    mine = bool(rx.match(path))
                    total["쌍"] += 1
                    for k, who in enumerate(WHO):
                        if mine != real[k][i]:
                            kind = "파이썬만 맞음" if mine else "실제만 맞음"
                            miss[(who, kind)] += 1
                            if shown < 40:
                                shown += 1
                                w("  %s ↔ %s  %r 대 %r  (ignore 에 넘긴 것 %s)" % (kind, who, pat, path, json.dumps(g, ensure_ascii=False)))
        bad = sum(miss.values()) + total["두 판이 갈림"]
        w("ignore 옛 판 %s · 지금 판 %s · 씨앗 %s · 받는 패턴 %d개 · %d쌍"
          % (versions[0], versions[1], " ".join(str(s) for s in seeds), total["받는 패턴"], total["쌍"]))
        for who in WHO:
            w("  파이썬 ↔ %s: 파이썬만 맞음 %d · 실제만 맞음 %d" % (who, miss[(who, "파이썬만 맞음")], miss[(who, "실제만 맞음")]))
        w("  받는 패턴인데 두 판이 갈리는 것: %d개" % total["두 판이 갈림"])
        w("  (pattern_problem 이 막은 패턴 %d개 — 그 가운데 두 판이 갈리는 것 %d개)" % (total["막은 패턴"], total["막은 것 가운데 갈림"]))
        for k in sorted(why, key=lambda k: -why[k][0]):          # 까닭마다 — 갈림이 0 인 까닭은 「옮기지 못해서 · 죽은 꼴이라서 · 느려서 · Claude Code 의 펼치기가 판마다 달라서(빈 { })」 막는 것이다
            w("      %5d개 · 갈림 %4d개  %s" % (why[k][0], why[k][1], k))
        if not bad:
            w("모두 일치")
        else:
            w("어긋남 — 파이썬 ↔ 실제는 tools/rules_check.py 의 _piece_src · _glob 을, 두 판이 갈리는 꼴은 pattern_problem 을 볼 것")
        return 1 if bad else 0
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


sys.exit(main())
