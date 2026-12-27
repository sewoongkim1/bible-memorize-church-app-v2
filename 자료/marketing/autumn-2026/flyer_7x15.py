# -*- coding: utf-8 -*-
"""2026 가을 말씀암송 동행 — 7×15cm 꼴(가로 70 · 세로 148.5mm) 양면 안내지 · A4 한 장에 6장(3×2) + 절취선 셋
   1쪽 = 앞면(QR 셋) · 2쪽 = 뒷면(함께하는 방법). 양면 인쇄는 「긴 쪽으로 넘기기」.
   여섯 장이 모두 같고 칸이 좌우·상하 대칭이라 앞뒤가 조금 밀려도 안쪽 여백(6mm)이 받아 준다.
   문구는 poster.py(A3)·flyer.py(6장) 와 같은 말만 쓴다."""
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from poster import PER_DAY, LOGO, QR_WEB, QR_IOS, QR_PLAY, _leaf, _EARLY, _MID, _LATE   # noqa: E402

NAVY, GOLD, GOLD_D, SUB = "#12294f", "#b8860b", "#9a6a00", "#3a4a66"
CW, CH = 70, 148.5                     # 카드 mm — A4 를 3×2 로 꼭 나눈 크기(양면이 대칭)
LEAVES = (_leaf("a", "7mm", "5mm", "8mm", "22", _EARLY)
          + _leaf("b", "17mm", "12mm", "5.5mm", "-14", _LATE, "0.9")
          + _leaf("c", "23mm", "4mm", "6mm", "40", _MID, "0.85"))

CSS = """
@page { size: 210mm 297mm; margin: 0 }
* { box-sizing: border-box; margin: 0; padding: 0 }
body { font-family: "Noto Sans KR", sans-serif; color: %(navy)s;
       -webkit-print-color-adjust: exact; print-color-adjust: exact }
.sheet { position: relative; width: 210mm; height: 297mm; overflow: hidden; page-break-after: always }
.sheet:last-child { page-break-after: auto }
.card { position: absolute; width: %(cw)smm; height: %(ch)smm; padding: 6.5mm 6mm 5.5mm; overflow: hidden;
        display: flex; flex-direction: column }
.my { font-family: "Nanum Myeongjo", serif; font-weight: 700 }
.ka { word-break: keep-all }
b, strong { font-weight: 600 }
/* 재단 표시 — 긴 줄 대신 종이 가장자리의 짧은 눈금 + 칸이 만나는 곳의 십자 */
.mk { position: absolute; background: #7a8394 }
/* 앞면 */
.brand { display: flex; align-items: center; gap: 1.6mm; font-size: 8.6pt; font-weight: 500; color: #1d4e9e }
.brand img { width: 6mm; height: 6mm; object-fit: cover; object-position: top }
.title { font-size: 21pt; line-height: 1.18; letter-spacing: -.02em; margin-top: 2mm }
.title em { font-style: normal; color: %(gold_d)s }
.qrs { display: flex; flex-direction: column; gap: 1.5mm; margin-top: auto }
.qr { display: flex; align-items: center; gap: 3mm; border: .25mm solid rgba(26,58,107,.22); border-radius: 2.2mm; padding: 1mm 2.4mm }
.qr img { width: 18.5mm; height: 18.5mm; flex: none; image-rendering: pixelated }
.qr b { display: block; font-size: 8.4pt; font-weight: 600 }
.qr span { display: block; font-size: 6.4pt; color: %(sub)s; margin-top: .8mm; line-height: 1.4 }
/* 뒷면 */
.stat { display: flex; align-items: center; border: .25mm solid rgba(26,58,107,.22); border-radius: 2.2mm;
        padding: 2.1mm 3mm; margin-top: 1.8mm }
.stat b { flex: none; width: 25mm; font-size: 13pt; font-weight: 600 }
.stat span { font-size: 7.8pt; color: %(sub)s; line-height: 1.45 }
.stat span strong { color: %(navy)s }
.step { display: flex; align-items: center; gap: 2mm; font-size: 8.6pt; font-weight: 500; margin-top: 1.8mm }
.step i { flex: none; font-style: normal; width: 5mm; height: 5mm; border-radius: 50%%; background: %(gold)s;
          color: #fff; font-size: 8pt; font-weight: 700; display: flex; align-items: center; justify-content: center }
.gift { border: .45mm solid %(gold)s; background: rgba(201,162,75,.10); border-radius: 2.2mm;
        text-align: center; font-size: 9.6pt; line-height: 1.5; padding: 2.6mm 1mm }
.label { font-size: 7.6pt; font-weight: 600; color: %(gold)s; letter-spacing: .04em; margin-top: 3.2mm }
""" % dict(navy=NAVY, gold=GOLD, gold_d=GOLD_D, sub=SUB, cw=CW, ch=CH)

FRONT = f"""
<div class="card">{LEAVES}
  <div class="brand"><img src="{LOGO}"><span>오직 성경, 말씀이 답이다!</span></div>
  <div class="ka" style="font-size:9.2pt;font-weight:400;color:{GOLD};margin-top:3.2mm">고척교회 성경암송 앱과 함께</div>
  <div class="title my">가을<br><em>말씀암송</em> 동행</div>
  <div class="my ka" style="font-size:10.6pt;font-weight:400;line-height:1.55;margin-top:2.4mm">올해 받은 말씀을 기억하고,<br>말씀 앞에 머무는 시간.</div>
  <div class="ka" style="font-size:9.8pt;font-weight:500;margin-top:2.6mm;margin-bottom:2.6mm;line-height:1.5">
    🍂 <span style="color:{GOLD}">12월 5일(토)까지</span><br>어른도 아이도 온 가족이 함께</div>
  <div class="qrs">
    <div class="qr"><img src="{QR_PLAY}"><div><b>안드로이드 앱</b><span>Play 스토어에서<br>바로 받기</span></div></div>
    <div class="qr"><img src="{QR_IOS}"><div><b>아이폰 앱</b><span>App Store에서<br>바로 받기</span></div></div>
    <div class="qr"><img src="{QR_WEB}"><div><b>웹에서 바로</b><span>설치 없이<br>바로 열기</span></div></div>
  </div>
  <div class="ka" style="font-size:6.2pt;color:{SUB};text-align:center;margin-top:2mm;line-height:1.5">
    앱 마켓에서 「고척교회 암송」 · 뒷면에 함께하는 방법</div>
</div>"""

BACK = f"""
<div class="card">
  <div style="font-size:7.4pt;font-weight:600;color:{GOLD}">가을 말씀암송 동행</div>
  <div class="my" style="font-size:15.5pt;margin-top:1mm">🍂 이렇게 함께해요</div>
  <div class="stat" style="margin-top:3.4mm"><b>하루 {PER_DAY}번</b><span>말씀을 암송하시면<br><strong>그날 한 칸</strong></span></div>
  <div class="stat"><b>한 주에 3일</b><span>채우시면<br><strong>그 주가 채워짐</strong></span></div>
  <div class="stat"><b>8주 중 5주</b><span>채우시면<br><strong>기준을 채움</strong></span></div>
  <div class="ka" style="font-size:7.8pt;color:{SUB};margin-top:2.4mm;line-height:1.6">
    여덟 주 가운데 <b style="color:{NAVY}">세 주는 쉬어도</b> 괜찮아요.<br>
    늦어도 <b style="color:{NAVY}">11월 5일(목)</b>에는 시작해 주세요.</div>
  <div class="label">함께하는 순서</div>
  <div class="step"><i>1</i><span>QR을 찍고 교구·목장·이름 입력</span></div>
  <div class="step"><i>2</i><span>하루 {PER_DAY}번 말씀 암송</span></div>
  <div class="step"><i>3</i><span>첫 화면 🏅에서 도장 확인</span></div>
  <div class="gift ka" style="margin-top:3.2mm">🍂 꾸준히 참여하신 성도님께<br>소정의 선물</div>
  <div style="margin-top:auto;padding-top:5.5mm;text-align:center" class="ka">
    <div class="my" style="font-size:9pt;font-weight:400;line-height:1.55">주의 말씀은 내 발에 등이요<br>내 길에 빛이니이다 <span style="font-size:7pt">(시 119:105)</span></div>
    <div style="font-size:6.8pt;color:#5a6273;margin-top:1.6mm">고척교회 제자양육부 신앙운동팀</div>
  </div>
</div>"""


def sheet(card, cut=True):
    card = card.replace('<div class="card">', '<div class="card" style="left:0;top:0">')
    cells = "".join(f'<div style="position:absolute;left:{c*CW}mm;top:{r*CH}mm">{card}</div>'
                    for r in range(2) for c in range(3))
    T, E, A = 0.25, (4, 10), 3.5          # 선 굵기 · 가장자리 눈금(종이 끝에서 4~10mm — 프린터가 못 찍는 가장자리를 피해) · 십자 팔 길이
    def vl(x, y0, y1): return f'<div class="mk" style="left:{x-T/2}mm;top:{y0}mm;width:{T}mm;height:{y1-y0}mm"></div>'
    def hl(y, x0, x1): return f'<div class="mk" style="top:{y-T/2}mm;left:{x0}mm;height:{T}mm;width:{x1-x0}mm"></div>'
    cuts = ""
    for x in (CW, CW * 2):                                   # 세로로 자를 자리: 위·아래 끝
        cuts += vl(x, E[0], E[1]) + vl(x, 297 - E[1], 297 - E[0])
    cuts += hl(CH, E[0], E[1]) + hl(CH, 210 - E[1], 210 - E[0])   # 가로로 자를 자리: 왼·오른 끝
    for x in (CW, CW * 2):                                   # 칸이 만나는 곳: 십자
        cuts += vl(x, CH - A, CH + A) + hl(CH, x - A, x + A)
    return f'<section class="sheet">{cells}{cuts if cut else ""}</section>'


HTML = f"""<!doctype html><html lang="ko"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Nanum+Myeongjo:wght@400;700;800&family=Noto+Sans+KR:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">
<style>{CSS}</style></head><body>{sheet(FRONT)}{sheet(BACK, cut=False)}</body></html>"""

if __name__ == "__main__":
    from playwright.sync_api import sync_playwright
    out = os.path.join(HERE, "flyer-7x15-a4-6up.pdf")
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel="chrome", headless=True)
        p = b.new_page(viewport={"width": 794, "height": 1123})
        p.set_content(HTML, wait_until="networkidle")
        p.wait_for_timeout(800)   # 글꼴
        p.pdf(path=out, width="210mm", height="297mm", print_background=True)
        b.close()
    print("ok", out)
