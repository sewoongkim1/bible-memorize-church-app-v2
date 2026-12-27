# -*- coding: utf-8 -*-
"""2026 가을 말씀암송 동행 — A4 한 장에 6장(2×3 · 105×99mm) 양면 안내지 + 절취선
   1쪽 = 앞면(QR 셋) · 2쪽 = 뒷면(함께하는 방법). 양면 인쇄는 「긴 쪽으로 넘기기」.
   여섯 장이 모두 같고 칸이 좌우·상하 대칭이라, 앞뒤가 조금 밀려도 절취선 안쪽 여백(7mm)이 받아 준다.
   문구는 poster.py(A3) 와 같은 말만 쓴다 — 「선물 대상」 같은 말은 쓰지 않는다(문구.md 머리)."""
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from poster import PER_DAY, LOGO, QR_WEB, QR_IOS, QR_PLAY, _leaf, _EARLY, _MID, _LATE   # noqa: E402

NAVY, GOLD, GOLD_D, SUB = "#12294f", "#b8860b", "#9a6a00", "#3a4a66"
LEAVES = (_leaf("a", "6mm", "7mm", "8mm", "22", _EARLY)
          + _leaf("b", "15mm", "15mm", "5.5mm", "-14", _LATE, "0.9")
          + _leaf("c", "19mm", "6mm", "6.5mm", "40", _MID, "0.85"))

CSS = """
@page { size: 210mm 297mm; margin: 0 }
* { box-sizing: border-box; margin: 0; padding: 0 }
body { font-family: "Noto Sans KR", sans-serif; color: %(navy)s;
       -webkit-print-color-adjust: exact; print-color-adjust: exact }
.sheet { position: relative; width: 210mm; height: 297mm; overflow: hidden; page-break-after: always }
.sheet:last-child { page-break-after: auto }
.card { position: absolute; width: 105mm; height: 99mm; padding: 7mm 8mm 6mm; overflow: hidden;
        display: flex; flex-direction: column }
.my { font-family: "Nanum Myeongjo", serif; font-weight: 700 }
.ka { word-break: keep-all }
b, strong { font-weight: 600 }
/* 절취선 */
.cut { position: absolute; border: 0 dashed #9aa3b2 }
.cut.v { left: 105mm; top: 0; height: 297mm; border-left-width: .3mm }
.cut.h { left: 0; width: 210mm; border-top-width: .3mm }
.sc { position: absolute; font-size: 9pt; color: #7a8394; background: #fff; line-height: 1 }
/* 앞면 */
.brand { display: flex; align-items: center; gap: 1.6mm; font-size: 6.5pt; font-weight: 500; color: #7a5a1a }
.brand img { width: 5.5mm; height: 5.5mm; object-fit: cover; object-position: top }
.title { font-size: 25pt; line-height: 1.1; letter-spacing: -.02em; margin-top: 2.5mm }
.title em { font-style: normal; color: %(gold_d)s }
.qrs { display: flex; gap: 2.5mm; margin-top: auto }
.qr { flex: 1; border: .25mm solid rgba(26,58,107,.22); border-radius: 2.2mm; padding: 2mm 1mm 1.6mm; text-align: center }
.qr img { width: 22mm; height: 22mm; display: block; margin: 0 auto; image-rendering: pixelated }
.qr div { font-size: 7pt; font-weight: 500; margin-top: 1.2mm }
/* 뒷면 */
.stats { display: flex; border: .25mm solid rgba(26,58,107,.22); border-radius: 2.4mm; margin-top: 3.4mm }
.stats > div { flex: 1; text-align: center; padding: 3mm 1mm 2.8mm }
.stats > div + div { border-left: .3mm dashed rgba(26,58,107,.3) }
.stats b { display: block; font-size: 13pt; font-weight: 600 }
.stats span { display: block; font-size: 7.4pt; color: %(sub)s; margin-top: .9mm; line-height: 1.4 }
.steps { display: flex; gap: 1.8mm; margin-top: 3.4mm }
.steps > div { flex: 1; background: rgba(26,58,107,.055); border-radius: 2.2mm; padding: 2.4mm 1.6mm;
               font-size: 7.6pt; font-weight: 500; line-height: 1.4; display: flex; gap: 1.3mm; align-items: flex-start }
.steps i { flex: none; font-style: normal; width: 4.2mm; height: 4.2mm; border-radius: 50%%; background: %(gold)s;
           color: #fff; font-size: 7pt; font-weight: 700; display: flex; align-items: center; justify-content: center }
.gift { margin-top: 3.4mm; border: .45mm solid %(gold)s; background: rgba(201,162,75,.10); border-radius: 2.4mm;
        text-align: center; font-size: 9.8pt; padding: 2.2mm 1mm }
""" % dict(navy=NAVY, gold=GOLD, gold_d=GOLD_D, sub=SUB)

FRONT = f"""
<div class="card">{LEAVES}
  <div class="brand"><img src="{LOGO}"><span>오직 성경, 말씀이 답이다!</span></div>
  <div class="ka" style="font-size:7.6pt;font-weight:400;color:{GOLD};margin-top:3mm">고척교회 성경암송 앱과 함께</div>
  <div class="title my">가을 <em>말씀암송</em> 동행</div>
  <div class="my ka" style="font-size:8.6pt;font-weight:400;line-height:1.55;margin-top:2mm">올해 받은 말씀을 기억하고,<br>말씀 앞에 머무는 시간.</div>
  <div class="ka" style="font-size:8pt;font-weight:500;margin-top:2.2mm">
    🍂 <span style="color:{GOLD}">12월 5일(토)까지</span> · 어른도 아이도 온 가족이 함께</div>
  <div class="qrs">
    <div class="qr"><img src="{QR_PLAY}"><div>안드로이드 앱</div></div>
    <div class="qr"><img src="{QR_IOS}"><div>아이폰 앱</div></div>
    <div class="qr"><img src="{QR_WEB}"><div>웹에서 바로</div></div>
  </div>
  <div class="ka" style="font-size:6.6pt;color:{SUB};text-align:center;margin-top:1.8mm">
    QR을 비추면 바로 열려요 · 앱 마켓에서 「고척교회 암송」 · 뒷면에 함께하는 방법</div>
</div>"""

BACK = f"""
<div class="card">
  <div style="display:flex;align-items:baseline;justify-content:space-between">
    <div class="my" style="font-size:14pt">🍂 이렇게 함께해요</div>
    <div style="font-size:6.6pt;font-weight:500;color:{GOLD}">가을 말씀암송 동행</div>
  </div>
  <div class="stats">
    <div><b>하루 {PER_DAY}번</b><span>말씀을 암송하시면<br><b style="display:inline;font-size:inherit;color:{NAVY}">그날 한 칸</b></span></div>
    <div><b>한 주에 3일</b><span>채우시면<br><b style="display:inline;font-size:inherit;color:{NAVY}">그 주가 채워짐</b></span></div>
    <div><b>8주 중 5주</b><span>채우시면<br><b style="display:inline;font-size:inherit;color:{NAVY}">기준을 채움</b></span></div>
  </div>
  <div class="ka" style="font-size:7.4pt;color:{SUB};text-align:center;margin-top:2.2mm;line-height:1.5">
    여덟 주 가운데 <b style="color:{NAVY}">세 주는 쉬어도</b> 괜찮아요 · 늦어도 <b style="color:{NAVY}">11월 5일(목)</b>에는 시작해 주세요</div>
  <div class="steps">
    <div><i>1</i><span>QR을 찍고<br>교구·목장·이름</span></div>
    <div><i>2</i><span>하루 {PER_DAY}번<br>말씀 암송</span></div>
    <div><i>3</i><span>첫 화면 🏅<br>도장 확인</span></div>
  </div>
  <div class="gift ka">🍂 꾸준히 참여하신 성도님께 소정의 선물</div>
  <div style="margin-top:auto;text-align:center" class="ka">
    <div class="my" style="font-size:8pt;font-weight:400">주의 말씀은 내 발에 등이요 내 길에 빛이니이다 <span style="font-size:6.4pt">(시 119:105)</span></div>
    <div style="font-size:6.2pt;color:#5a6273;margin-top:1.2mm">고척교회 제자양육부 신앙운동팀</div>
  </div>
</div>"""


def sheet(card):
    cells = "".join(f'<div style="position:absolute;left:{c*105}mm;top:{r*99}mm">{card}</div>'
                    for r in range(3) for c in range(2))
    # 카드 div 가 position:absolute 라 감싼 div 기준으로 놓인다
    cells = cells.replace('<div class="card">', '<div class="card" style="left:0;top:0">')
    cuts = ('<div class="cut v"></div>'
            '<div class="cut h" style="top:99mm"></div><div class="cut h" style="top:198mm"></div>'
            '<div class="sc" style="left:103.4mm;top:6mm">✂</div>'
            '<div class="sc" style="left:6mm;top:97.4mm">✂</div>'
            '<div class="sc" style="left:6mm;top:196.4mm">✂</div>')
    return f'<section class="sheet">{cells}{cuts}</section>'


HTML = f"""<!doctype html><html lang="ko"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Nanum+Myeongjo:wght@400;700;800&family=Noto+Sans+KR:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">
<style>{CSS}</style></head><body>{sheet(FRONT)}{sheet(BACK)}</body></html>"""

if __name__ == "__main__":
    from playwright.sync_api import sync_playwright
    out = os.path.join(HERE, "flyer-a4-6up.pdf")
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel="chrome", headless=True)
        p = b.new_page(viewport={"width": 794, "height": 1123})
        p.set_content(HTML, wait_until="networkidle")
        p.wait_for_timeout(800)   # 글꼴
        p.pdf(path=out, width="210mm", height="297mm", print_background=True)
        b.close()
    print("ok", out)
