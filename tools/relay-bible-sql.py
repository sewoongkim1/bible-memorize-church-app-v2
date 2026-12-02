#!/usr/bin/env python3
"""✍️ 릴레이 성경쓰기 — 개역개정 본문 SQL 만들기(2026-12-02)

    python tools/relay-bible-sql.py                     # bible/개정개역4 → supabase/relay_bible_text.sql
    python tools/relay-bible-sql.py --src <폴더> --out <파일>

원본: bible/개정개역4/<번호><책>.txt (CP949 · 저장소 밖 — bible/ 는 .gitignore). 줄 꼴:
    빌1:1 <소제목> 본문…        요일1:1 <생명의 말씀> 본문…        욘1:1 본문…
- 줄머리는 책 short(relay.sql 의 relay_books.short)와 같아야 한다. 아니면 멈춘다.
- <…> 소제목은 줄 어디에 있든 뺀다(따라 치기에 섞이면 안 된다). 빈칸은 하나로 모은다.
- 「이어지는 줄」 — 장 뒤에 절 번호가 없는 줄(막6:이에 <소제목> 모든 촌에…)은 같은 장 앞 절의 뒷부분이다.
  절 가운데 소제목이 끼어 원본이 줄을 둘로 나눈 것이라 앞 절 본문에 붙인다(마가복음 6:6 — 줄은 679 · 절은 678 의 까닭).
- 「(없음)」 절(사본에 없는 절 — 마가복음 9:44 · 9:46 · 11:26 · 15:28)은 넣지 않는다 — 칠 글자가 없다. 칸도 생기지 않는다.
- (장, 절) 겹침 · 빠진 절 · 못 읽는 줄 · 닫히지 않은 소제목 · 빈 본문은 멈춘다(조용히 건너뛰지 않는다).
만든 SQL 은 한 트랜잭션: 일곱 책의 bible_text 를 지우고 넣은 뒤 relay_books.verse_count 를 bible_text 셈으로 맞춘다.
⚠️ 만든 SQL 은 커밋하지 않는다(.gitignore — 저장소가 공개다 · 네비게이토 NIV 데이터와 같은 방식).
⚠️ supabase/relay.sql 다음에 돌린다(relay_books 가 있어야 한다 — 없으면 FK 오류로 통째로 되돌려진다).
"""
import argparse
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DIR = os.path.join(ROOT, "bible", "개정개역4")
OUT = os.path.join(ROOT, "supabase", "relay_bible_text.sql")

# 책 코드 · 원본 파일 · 줄머리 — supabase/relay.sql 의 relay_books 일곱 줄과 같아야 한다(tests/relay_bible_sql_test.py 가 맞댄다)
BOOKS = [
    ("ruth", "1-08룻기.txt", "룻"),
    ("jonah", "1-32요나.txt", "욘"),
    ("mark", "2-02마가복음.txt", "막"),
    ("eph", "2-10에베소서.txt", "엡"),
    ("phil", "2-11빌립보서.txt", "빌"),
    ("jas", "2-20야고보서.txt", "약"),
    ("1john", "2-23요한일서.txt", "요일"),
]
OMITTED = "(없음)"
DIGITS = "0123456789"
CHUNK = 200   # insert 한 문에 넣는 줄 수


class SourceError(Exception):
    """원본을 믿을 수 없을 때 — 생성기는 멈춘다."""


def strip_titles(s):
    """<…> 소제목을 어디에 있든 빼고 빈칸을 하나로 모은다. 짝이 안 맞는 < > 는 멈춤."""
    out = []
    depth = 0
    for ch in s:
        if ch == "<":
            if depth:
                raise SourceError("소제목 안에 또 < 가 있다")
            depth = 1
        elif ch == ">":
            if not depth:
                raise SourceError("여는 < 없이 > 가 있다")
            depth = 0
        elif not depth:
            out.append(ch)
    if depth:
        raise SourceError("소제목 < 가 닫히지 않았다")
    return " ".join("".join(out).split())


def parse_book(text, short):
    """원본 한 권의 글 → (verses, info)
    verses = [(장, 절, 본문)] 장 · 절 차례 · (없음) 절은 뺐다
    info = {"omitted": [(장, 절)], "joined": [(장, 절)]} — 뺀 절 · 이어지는 줄을 붙인 절
    """
    rows = []       # [장, 절, 본문] — (없음) 도 일단 담는다(빠진 절 검사에 쓴다)
    seen = set()
    joined = []
    for no, raw in enumerate(text.lstrip("﻿").splitlines(), 1):
        line = raw.strip()
        if not line:
            continue
        if not line.startswith(short):
            raise SourceError("%d줄: 줄머리가 「%s」가 아니다 — %r" % (no, short, line[:30]))
        rest = line[len(short):]
        colon = rest.find(":")
        ch_s = rest[:colon] if colon > 0 else ""
        if not ch_s or any(c not in DIGITS for c in ch_s):
            raise SourceError("%d줄: 장 번호를 못 읽었다 — %r" % (no, line[:30]))
        ch = int(ch_s)
        after = rest[colon + 1:]
        i = 0
        while i < len(after) and after[i] in DIGITS:
            i += 1
        if i == 0:
            # 이어지는 줄 — 같은 장 앞 절의 뒷부분(절 가운데 소제목)
            if not rows or rows[-1][0] != ch:
                raise SourceError("%d줄: 절 번호가 없는데 이을 앞 절(같은 장)이 없다 — %r" % (no, line[:30]))
            more = strip_titles(after)
            if not more:
                raise SourceError("%d줄: 이어지는 줄에 본문이 없다" % no)
            rows[-1][2] = (rows[-1][2] + " " + more).strip()
            joined.append((rows[-1][0], rows[-1][1]))
            continue
        vs = int(after[:i])
        if i >= len(after) or after[i] != " ":
            raise SourceError("%d줄: 절 번호 뒤에 빈칸이 없다 — %r" % (no, line[:30]))
        if (ch, vs) in seen:
            raise SourceError("%d줄: %d:%d 가 두 번 나온다" % (no, ch, vs))
        seen.add((ch, vs))
        rows.append([ch, vs, strip_titles(after[i + 1:])])
    if not rows:
        raise SourceError("절이 하나도 없다")
    # 장은 1부터 빠짐없이 · 장마다 절은 1부터 빠짐없이(차례대로 나왔는지도)
    if [r[:2] for r in rows] != sorted(r[:2] for r in rows):
        raise SourceError("장 · 절 차례가 뒤섞였다")
    chapters = sorted(set(r[0] for r in rows))
    if chapters != list(range(1, len(chapters) + 1)):
        raise SourceError("빠진 장이 있다 — %s" % chapters)
    for c in chapters:
        vss = [r[1] for r in rows if r[0] == c]
        if vss != list(range(1, len(vss) + 1)):
            raise SourceError("%d장에 빠진 절이 있다" % c)
    omitted = [(r[0], r[1]) for r in rows if r[2] == OMITTED]
    verses = []
    for ch, vs, body in rows:
        if body == OMITTED:
            continue
        if not body:
            raise SourceError("%d:%d 본문이 비었다" % (ch, vs))
        verses.append((ch, vs, body))
    return verses, {"omitted": omitted, "joined": joined}


def sql_quote(s):
    return "'" + s.replace("'", "''") + "'"


def build_sql(books):
    """books = [(책 코드, verses)] → SQL 글 하나(한 트랜잭션)"""
    codes = ", ".join(sql_quote(code) for code, _ in books)
    out = [
        "-- ✍️ 릴레이 성경쓰기 본문 — tools/relay-bible-sql.py 가 만든 파일(손으로 고치지 말 것)",
        "-- ⚠️ 커밋하지 않는다(.gitignore — 저장소가 공개다 · 개역개정 본문).",
        "-- 차례: supabase/relay.sql 다음 · 개발 먼저 → 운영. 다시 돌려도 된다(지우고 다시 넣는다 · verse_count 를 본문 셈으로 맞춘다).",
        "-- ⚠️ 이미 시작한 책(relay_cells)이 있는데 원본에서 절이 빠지면 그 칸은 본문을 못 찾는다 — 절 수가 바뀌는 판은 진행 중인 run 을 먼저 볼 것.",
        "begin;",
        "delete from public.bible_text where book in (%s);" % codes,
    ]
    for code, verses in books:
        for k in range(0, len(verses), CHUNK):
            rows = ",\n".join("  (%s, %d, %d, %s)" % (sql_quote(code), ch, vs, sql_quote(body))
                              for ch, vs, body in verses[k:k + CHUNK])
            out.append("insert into public.bible_text(book, ch, vs, body) values\n" + rows + ";")
    out.append("update public.relay_books b set verse_count = (select count(*) from public.bible_text t where t.book = b.book)"
               " where b.book in (%s);" % codes)
    out.append("commit;")
    out.append("select book, title, verse_count from public.relay_books where book in (%s) order by sort_order;" % codes)
    return "\n".join(out) + "\n"


def main(argv=None):
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description="릴레이 성경쓰기 본문 SQL 만들기(개역개정 · CP949 원본)")
    ap.add_argument("--src", default=SRC_DIR, help="원본 폴더(기본 bible/개정개역4)")
    ap.add_argument("--out", default=OUT, help="만들 SQL(기본 supabase/relay_bible_text.sql — 커밋 금지)")
    a = ap.parse_args(argv)
    books = []
    for code, fn, short in BOOKS:
        path = os.path.join(a.src, fn)
        if not os.path.exists(path):
            sys.exit("멈춤 — 원본이 없다: %s (bible/ 는 저장소 밖 · 이 PC 에만 있다)" % path)
        with open(path, "rb") as f:
            try:
                text = f.read().decode("cp949")
            except UnicodeDecodeError as e:
                sys.exit("멈춤 — %s: CP949 로 못 읽었다(%s)" % (fn, e))
        try:
            verses, info = parse_book(text, short)
        except SourceError as e:
            sys.exit("멈춤 — %s: %s" % (fn, e))
        books.append((code, verses))
        note = []
        if info["omitted"]:
            note.append("(없음) %d절 뺌: %s" % (len(info["omitted"]), " ".join("%d:%d" % x for x in info["omitted"])))
        if info["joined"]:
            note.append("이어지는 줄 붙임: %s" % " ".join("%d:%d" % x for x in info["joined"]))
        print("%-6s %-10s %4d절%s" % (code, fn, len(verses), ("  · " + " · ".join(note)) if note else ""))
    with open(a.out, "w", encoding="utf-8", newline="\n") as f:
        f.write(build_sql(books))
    print("→ %s (%d절 · 커밋하지 말 것)" % (a.out, sum(len(v) for _, v in books)))


if __name__ == "__main__":
    main()
