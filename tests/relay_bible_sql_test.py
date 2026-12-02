"""✍️ 릴레이 성경쓰기 본문 생성기(tools/relay-bible-sql.py) — 진짜 원본 대신 문자열 표본으로 본다.

    python -m unittest tests/relay_bible_sql_test.py -v

⚠️ preflight 에는 넣지 않는다 — 맨 끝 「실제 원본」 검사는 bible/ 가 있는 이 PC 에서만 돈다(없으면 건너뛴다).
생성기 파일 이름에 대시가 있어 import 대신 importlib.util.spec_from_file_location 으로 올린다.
"""
import importlib.util
import os
import re
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_spec = importlib.util.spec_from_file_location("relay_bible_sql", os.path.join(ROOT, "tools", "relay-bible-sql.py"))
M = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(M)


class ParseBook(unittest.TestCase):
    def test_basic_crlf_and_title(self):
        v, info = M.parse_book("빌1:1 <인사> 그리스도 예수의 종 바울과\r\n빌1:2 하나님 우리 아버지와\r\n", "빌")
        self.assertEqual(v, [(1, 1, "그리스도 예수의 종 바울과"), (1, 2, "하나님 우리 아버지와")])
        self.assertEqual(info, {"omitted": [], "joined": []})

    def test_two_letter_head(self):
        v, _ = M.parse_book("요일1:1 <생명의 말씀> 태초부터 있는\n요일1:2 이 생명이 나타내신 바 된지라", "요일")
        self.assertEqual(v[0], (1, 1, "태초부터 있는"))
        self.assertEqual(len(v), 2)

    def test_title_anywhere_and_spaces(self):
        v, _ = M.parse_book("욘1:1   앞  <가운데 소제목>   뒤   \n", "욘")
        self.assertEqual(v, [(1, 1, "앞 뒤")])

    def test_continuation_line_joins_previous_verse(self):
        # 실제 원본은 6장이지만 표본은 1장으로(장은 1부터 빠짐없이 — 생성기가 본다)
        src = "".join("막1:%d 앞 절\n" % k for k in range(1, 6)) + (
            "막1:6 그들이 믿지 않음을 이상히 여기셨더라\n"
            "막1:이에 <열두 제자를 부르사 둘씩 보내시다(마 10:1, 5-15; 눅 9:1-6)> 모든 촌에 두루 다니시며 가르치시더라\n"
            "막1:7 열두 제자를 부르사\n")
        v, info = M.parse_book(src, "막")
        self.assertEqual([x[:2] for x in v], [(1, k) for k in range(1, 8)])
        self.assertEqual(v[5], (1, 6, "그들이 믿지 않음을 이상히 여기셨더라 이에 모든 촌에 두루 다니시며 가르치시더라"))
        self.assertEqual(info["joined"], [(1, 6)])

    def test_continuation_without_previous_verse_stops(self):
        with self.assertRaises(M.SourceError):
            M.parse_book("막6:이에 모든 촌에\n", "막")

    def test_continuation_from_other_chapter_stops(self):
        with self.assertRaises(M.SourceError):
            M.parse_book("막1:1 가\n막2:이에 나\n", "막")

    def test_omitted_verse_is_left_out(self):
        # 실제로는 9:44 · 표본은 1장으로(장은 1부터 빠짐없이)
        src = "".join("막1:%d 본문%d\n" % (k, k) for k in range(1, 44)) + "막1:44 (없음)\n막1:45 다음 절\n"
        v, info = M.parse_book(src, "막")
        self.assertNotIn((1, 44), [x[:2] for x in v])
        self.assertEqual(len(v), 44)
        self.assertEqual(v[-1], (1, 45, "다음 절"))
        self.assertEqual(info["omitted"], [(1, 44)])

    def test_duplicate_stops(self):
        with self.assertRaises(M.SourceError):
            M.parse_book("빌1:1 가\n빌1:1 나\n", "빌")

    def test_gap_stops(self):
        with self.assertRaises(M.SourceError):
            M.parse_book("빌1:1 가\n빌1:3 다\n", "빌")
        with self.assertRaises(M.SourceError):
            M.parse_book("빌1:1 가\n빌3:1 다\n", "빌")

    def test_bad_lines_stop(self):
        for src in ["룻1:1 다른 책\n", "빌가:1 장 번호\n", "빌1:1본문 붙음\n", "빌1:1 <닫히지 않은 소제목\n",
                    "빌1:1 닫는 > 만\n", "빌1:1 <소제목만>\n", ""]:
            with self.subTest(src=src), self.assertRaises(M.SourceError):
                M.parse_book(src, "빌")


class BuildSql(unittest.TestCase):
    def test_one_transaction_quote_and_count(self):
        s = M.build_sql([("phil", [(1, 1, "그가 'x' 라 하니")]), ("jas", [(1, 1, "가")])])
        self.assertIn("begin;", s)
        self.assertIn("commit;", s)
        self.assertLess(s.index("begin;"), s.index("delete from public.bible_text"))
        self.assertIn("delete from public.bible_text where book in ('phil', 'jas');", s)
        self.assertIn("('phil', 1, 1, '그가 ''x'' 라 하니')", s)
        self.assertRegex(s, r"update public\.relay_books b set verse_count = \(select count\(\*\) from public\.bible_text t where t\.book = b\.book\) where b\.book in \('phil', 'jas'\);")
        self.assertLess(s.index("update public.relay_books"), s.index("commit;"))

    def test_chunks(self):
        verses = [(1, k, "절%d" % k) for k in range(1, 451)]
        s = M.build_sql([("mark", verses)])
        self.assertEqual(s.count("insert into public.bible_text"), 3)   # 200 · 200 · 50
        self.assertEqual(s.count("('mark', 1, "), 450)


class Contract(unittest.TestCase):
    def test_books_match_relay_sql(self):
        sql = open(os.path.join(ROOT, "supabase", "relay.sql"), encoding="utf-8").read()
        rows = re.findall(r"\('([a-z0-9]+)', '([^']+)', '([^']+)', 0, (\d+), true\)", sql)
        self.assertEqual([(c, s, int(o)) for c, _, s, o in rows],
                         [(c, s, k + 1) for k, (c, _, s) in enumerate(M.BOOKS)],
                         "생성기 BOOKS 와 relay.sql 의 relay_books 일곱 줄(코드 · 줄머리 · 차례)이 다르다")

    def test_output_is_gitignored(self):
        lines = [x.strip() for x in open(os.path.join(ROOT, ".gitignore"), encoding="utf-8")]
        self.assertIn("supabase/relay_bible_text.sql", lines, "만든 본문 SQL 이 커밋될 수 있다(공개 저장소)")


@unittest.skipUnless(os.path.isdir(M.SRC_DIR), "bible/개정개역4 가 없다(저장소 밖 · 이 PC 에만)")
class RealSource(unittest.TestCase):
    """실제 원본(읽기만) — 책마다 절 수 · 마가복음의 이어지는 줄 · (없음) 넷"""
    EXPECT = {"ruth": 85, "jonah": 48, "mark": 674, "eph": 155, "phil": 104, "jas": 108, "1john": 105}

    def test_counts(self):
        for code, fn, short in M.BOOKS:
            with open(os.path.join(M.SRC_DIR, fn), "rb") as f:
                v, info = M.parse_book(f.read().decode("cp949"), short)
            with self.subTest(book=code):
                self.assertEqual(len(v), self.EXPECT[code])
                self.assertFalse(any("<" in b or ">" in b for _, _, b in v), "소제목이 남았다")
                if code == "mark":
                    self.assertEqual(info["joined"], [(6, 6)])
                    self.assertEqual(info["omitted"], [(9, 44), (9, 46), (11, 26), (15, 28)])
                else:
                    self.assertEqual(info, {"omitted": [], "joined": []})


if __name__ == "__main__":
    unittest.main()
