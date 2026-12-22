#!/usr/bin/env python3
"""성경 인물 검색 자료 files/bible-people.json 만들기 (2026-12-22).
원본: Theographic Bible Metadata (CC BY-SA 4.0) people.json · verses.json + 자료/성경인물/한글이름표_500.csv(개역개정 이름).
쓰는 법: python tools/people-data-gen.py --people <people.json> --verses <verses.json>
  (두 json 은 https://github.com/robertrouse/theographic-bible-metadata/tree/master/json — 저장소에 넣지 않는다 · 37MB)
⚠️ 개역개정 본문은 싣지 않는다 — 인물·가족 관계·구절 번호(장절 위치)뿐이다. 구절 번호 = 책(1~66)*1000000 + 장*1000 + 절."""
import argparse, csv, json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ALIAS = {   # 한글 별칭(검색용) — 같은 사람을 다르게 부르는 이름. 검색할 때만 쓴다.
    "israel_682": ["이스라엘"], "abraham_58": ["아브람"], "peter_2745": ["시몬", "게바", "시몬 베드로"],
    "paul_2479": ["사울"], "sarah_2473": ["사래"], "jesus_905": ["그리스도", "메시아", "예수 그리스도"],
    "judas_1760": ["유다", "가룟 유다"], "jethro_2431": ["르우엘"], "gideon_1314": ["여룹바알"],
    "jehoiachin_791": ["여고냐", "고니야"], "mark_1679": ["요한 마가"], "timotheus_2863": ["디모데"],
    "zerubbabel_3054": ["스룹바벨"], "mary_1943": ["막달라 마리아"], "uzziah_375": ["아사랴"],
    "solomon_2762": ["여디디야"], "joshua_1727": ["호세아", "눈의 아들"], "matthew": ["레위"],
}
def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--people", required=True); ap.add_argument("--verses", required=True)
    ap.add_argument("--names", default=os.path.join(ROOT, "자료", "성경인물", "한글이름표_500.csv"))
    ap.add_argument("--out", default=os.path.join(ROOT, "files", "bible-people.json")); a = ap.parse_args()
    names = {}
    for r in csv.DictReader(open(a.names, encoding="utf-8-sig")):
        names[r["theographic_id"]] = r
    extra = os.path.join(os.path.dirname(a.names), "한글이름표_추가_족보.csv")   # 예수님·다윗 족보에 빠진 열 분(2026-12-22)
    if os.path.exists(extra):
        for r in csv.DictReader(open(extra, encoding="utf-8-sig")):
            names[r["theographic_id"]] = {"theographic_id": r["theographic_id"], "영어이름": r["영어이름"], "한글이름(개역개정)": r["한글이름(개역개정)"]}
    people = json.load(open(a.people, encoding="utf-8")); verses = json.load(open(a.verses, encoding="utf-8"))
    vcode = {v["id"]: int(v["fields"]["verseID"]) for v in verses}
    pm = {p["id"]: p["fields"] for p in people}
    pid_of = {p["id"]: p["fields"]["personLookup"] for p in people}
    out = []
    for lid, r in names.items():
        f = next((x for x in pm.values() if x["personLookup"] == lid), None)
        if not f: print("MISSING", lid); continue
        def rel(k): return [pid_of[i] for i in (f.get(k) or []) if i in pid_of and pid_of[i] in names]
        codes = sorted({vcode[i] for i in f["verses"] if i in vcode})
        # 66권 번호는 verseID 앞 두 자리(01001001 = 창 1:1) 그대로다
        e = {"id": lid, "ko": r["한글이름(개역개정)"], "en": r["영어이름"], "g": f.get("gender", "")[:1],
             "n": len(codes), "v": codes}
        if f.get("alsoCalled"): e["alt"] = f["alsoCalled"].split(",")[0:6] if isinstance(f["alsoCalled"], str) else f["alsoCalled"][:6]
        if lid in ALIAS: e["al"] = ALIAS[lid]
        for k, key in (("father", "f"), ("mother", "m"), ("partners", "sp"), ("children", "ch"), ("siblings", "sb")):
            x = rel(k)
            if x: e[key] = x if key in ("sp", "ch", "sb") else x[0]
        if f.get("birthYear"): e["by"] = f["birthYear"]
        if f.get("deathYear"): e["dy"] = f["deathYear"]
        out.append(e)
    out.sort(key=lambda e: -e["n"])
    doc = {"v": 1, "src": "Theographic Bible Metadata (https://github.com/robertrouse/theographic-bible-metadata) · CC BY-SA 4.0 · 한글 이름 개역개정 · 2026-12-22", "p": out}
    os.makedirs(os.path.dirname(a.out), exist_ok=True)
    json.dump(doc, open(a.out, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(len(out), "명", os.path.getsize(a.out) // 1024, "KB")
main()
