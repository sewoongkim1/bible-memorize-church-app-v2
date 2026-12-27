# -*- coding: utf-8 -*-
"""2026 가을 말씀암송 동행 — A3 포스터(게시판) / 16:9 슬라이드(예배 전 광고화면)
   A3 는 '옅은 보라색 색지'에 인쇄 — 배경색 없이(투명) · 글씨는 어두운 남색(LIGHT 테마).
   슬라이드는 예배 화면 투사용이라 어두운판(DARK) 그대로."""
import io, os

# ⚠️ PER_DAY 와 주/주수(WEEKS·NEED)를 바꾸면 함께 고칠 곳(문구.md 머리 목록):
#   문구.md 네 절 · event_autumn_2026_perday.sql · event_autumn_2026_test.sql(10/17 까지) ·
#   확인 명령 EXPECT_PER_DAY.  2026-10-10 결정: 10/11 시작 · 8주 중 5주(세 주는 쉬어도) · 공지 10/18.
PER_DAY = 3

HERE = os.path.dirname(os.path.abspath(__file__))
M = os.path.join(HERE, '..') + '/'
QR = io.open(os.path.join(M, 'qr-data-uri.txt'), encoding='utf-8').read().strip()
LOGO = io.open(os.path.join(M, 'logo-data-uri.txt'), encoding='utf-8').read().strip()
# QR 3종 — 웹(PWA, 폰 공통) · 아이폰 App Store · 안드로이드 Google Play
QR_WEB  = io.open(os.path.join(M, 'qr-web.txt'),  encoding='utf-8').read().strip()
QR_IOS  = io.open(os.path.join(M, 'qr-ios.txt'),  encoding='utf-8').read().strip()
QR_PLAY = io.open(os.path.join(M, 'qr-play.txt'), encoding='utf-8').read().strip()

# 단풍잎 SVG — 남색→금색→빨강으로 물들어가는 그라데이션(이모지는 색을 못 바꿔 SVG 로)
_MAPLE = "M50 4 L56 20 L62 30 L70 26 L90 32 L74 44 L66 50 L76 58 L82 74 L64 70 L56 78 L53 86 L47 86 L44 78 L36 70 L18 74 L24 58 L34 50 L26 44 L10 32 L30 26 L38 30 L44 20 Z"
_EARLY = [("0", "#23508f"), (".5", "#cfa44e"), ("1", "#b23321")]
_MID   = [("0", "#2b5490"), (".42", "#cf9a44"), ("1", "#a82c1b")]
_LATE  = [("0", "#3f5e92"), (".32", "#c76a2e"), ("1", "#9a2214")]
def _leaf(gid, top, right, size, rot, stops, op="1", stem="#8a4a1a"):
    gs = "".join('<stop offset="%s" stop-color="%s"/>' % (o, c) for o, c in stops)
    return ('<div style="position:absolute;top:%s;right:%s;opacity:%s;transform:rotate(%sdeg)">'
            '<svg width="%s" viewBox="0 0 100 106">'
            '<defs><linearGradient id="%s" x1="0" y1="0" x2="0.18" y2="1">%s</linearGradient></defs>'
            '<rect x="48.5" y="80" width="3" height="24" rx="1.3" fill="%s"/>'
            '<path fill="url(#%s)" d="%s"/></svg></div>') % (top, right, op, rot, size, gid, gs, stem, gid, _MAPLE)

A3_LEAVES = (_leaf("la1","50mm","18mm","20mm","22",_EARLY)
    + _leaf("la2","40mm","64mm","13mm","-14",_LATE,"0.92")
    + _leaf("la3","78mm","46mm","16mm","40",_MID,"0.9")
    + _leaf("la4","100mm","26mm","14mm","-28",_LATE,"0.85")
    + _leaf("la5","120mm","56mm","11mm","16",_EARLY,"0.8")
    + _leaf("la6","132mm","30mm","12mm","48",_MID,"0.78")
    + '<div style="position:absolute;top:64mm;right:36mm;font-size:30pt;transform:rotate(-8deg);opacity:.92">🍂</div>'
    + '<div style="position:absolute;top:114mm;right:44mm;font-size:24pt;transform:rotate(26deg);opacity:.85">🍂</div>')
SLIDE_LEAVES = (_leaf("ls1","44px","360px","58px","14",_EARLY,"0.9")
    + _leaf("ls2","150px","78px","76px","-18",_LATE)
    + _leaf("ls3","270px","240px","48px","38",_MID,"0.85")
    + '<div style="position:absolute;top:96px;right:190px;font-size:52px;transform:rotate(-10deg);opacity:.92">🍂</div>')


# 테마 색 — DARK(슬라이드) / LIGHT(A3 · 옅은 보라 색지, 배경 없음)
DARK = dict(
    c_bg='linear-gradient(165deg, #12294f 0%, #1a3a6b 45%, #0f2545 100%)',
    c_glow='rgba(201,162,75,.30)', c_ink='#fff', c_brand='#e7d6a8', c_em='#ffd875',
    c_sub='#cfdcf2', c_prizebg='rgba(255,255,255,.10)', c_stbg='rgba(255,255,255,.07)',
    c_cardbd='transparent', c_gold='#c9a24b', c_pillink='#12294f', c_foot='#9fb4d6',
)
LIGHT = dict(
    c_bg='transparent',   # ← 배경색 없음: 옅은 보라 색지가 그대로 비친다
    c_glow='transparent', c_ink='#12294f', c_brand='#7a5a1a', c_em='#9a6a00',
    c_sub='#3a4a66', c_prizebg='rgba(201,162,75,.12)', c_stbg='rgba(26,58,107,.055)',
    c_cardbd='rgba(26,58,107,.20)', c_gold='#b8860b', c_pillink='#ffffff', c_foot='#5a6273',
)

HEAD = """<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8">
<link href="https://fonts.googleapis.com/css2?family=Nanum+Myeongjo:wght@700;800&family=Noto+Sans+KR:wght@400;500;700;800;900&display=swap" rel="stylesheet">
<style>
@page { size: %(size)s; margin: 0; }
* { box-sizing: border-box; margin: 0; }
body { font-family: "Noto Sans KR", sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.p { width: %(w)s; height: %(h)s; position: relative; overflow: hidden;
     background: %(c_bg)s; color: %(c_ink)s; }
.p::before { content: ""; position: absolute; inset: 0;
  background: radial-gradient(120%% 60%% at 50%% -10%%, %(c_glow)s, transparent 60%%); }
.in { position: relative; height: 100%%; display: flex; flex-direction: column; }
.brand { display: flex; align-items: center; gap: %(g1)s; }
.brand img { width: %(logo)s; height: %(logo)s; object-fit: cover; object-position: top; }
.brand span { font-size: %(f_brand)s; font-weight: 700; letter-spacing: .02em; color: %(c_brand)s; }
.kicker { display: inline-block; align-self: flex-start; background: %(c_gold)s; color: %(c_pillink)s;
  font-weight: 900; font-size: %(f_kick)s; padding: %(p_kick)s; border-radius: 999px; letter-spacing: .01em; }
.h1 { font-family: "Nanum Myeongjo", serif; font-weight: 800; font-size: %(f_h1)s; line-height: 1.14;
      letter-spacing: -.02em; word-break: keep-all; }
.h1 em { font-style: normal; color: %(c_em)s; }
.sub { font-size: %(f_sub)s; font-weight: 500; color: %(c_sub)s; line-height: 1.5; word-break: keep-all; }
.prize { background: %(c_prizebg)s; border: %(bd)s solid %(c_gold)s; border-radius: %(r)s;
         padding: %(p_prize)s; }
.prize .lb { font-size: %(f_plb)s; font-weight: 700; color: %(c_em)s; letter-spacing: .02em; word-break: keep-all; }
.prize .bg { font-size: %(f_pbg)s; font-weight: 900; margin-top: .18em; word-break: keep-all; }
.prize .sm { font-size: %(f_psm)s; color: %(c_sub)s; margin-top: .35em; }
.steps { display: flex; gap: %(g2)s; }
.st { flex: 1; background: %(c_stbg)s; border: 1px solid %(c_cardbd)s; border-radius: %(r)s; padding: %(p_st)s; }
.st b { display: flex; align-items: center; justify-content: center; width: %(nsz)s; height: %(nsz)s;
        border-radius: 50%%; background: %(c_gold)s; color: %(c_pillink)s; font-size: %(f_n)s; font-weight: 900; }
.st p { font-size: %(f_st)s; font-weight: 700; line-height: 1.45; margin-top: %(g1)s; word-break: keep-all; }
.qrbox { background: #fff; border: 1px solid %(c_cardbd)s; border-radius: %(r)s; padding: %(p_qr)s; text-align: center; }
.qrbox img { width: %(qr)s; height: %(qr)s; display: block; image-rendering: pixelated; }
.qrbox .u { font-size: %(f_url)s; font-weight: 600; color: #12294f; margin-top: .35em; letter-spacing: -.01em; }
.when { font-size: %(f_when)s; font-weight: 600; word-break: keep-all; }
.when b { color: %(c_em)s; }
.foot { font-size: %(f_foot)s; color: %(c_foot)s; }
</style></head><body>"""


def poster_a3():
    v = dict(size='297mm 420mm', w='297mm', h='420mm', logo='13mm', g1='4mm', g2='6mm',
             f_brand='11pt', f_kick='14pt', p_kick='5mm 12mm', f_h1='64pt', f_sub='17pt',
             bd='1.2mm', r='6mm', p_prize='7mm 10mm', f_plb='13pt', f_pbg='30pt', f_psm='12pt',
             p_st='8mm 5mm', nsz='13mm', f_n='19pt', f_st='16pt',
             p_qr='6mm', qr='32mm', f_url='12pt', f_when='16pt', f_foot='11pt', **LIGHT)
    return (HEAD % v) + """
<div class="p"><!--LEAVES--><div class="in" style="padding:20mm 20mm 18mm">
  <div class="brand" style="justify-content:flex-end"><span style="font-size:13pt">오직 성경, 말씀이 답이다!</span><img src="%(logo)s"></div>

  <div style="margin-top:8mm;font-size:16pt;font-weight:800;color:#b8860b;word-break:keep-all">고척교회 성경암송 앱이 출시되었습니다</div>
  <h1 class="h1" style="margin-top:4mm">가을 <em>말씀암송</em> 동행</h1>
  <p style="margin-top:7mm;font-family:'Nanum Myeongjo',serif;font-size:23pt;font-weight:700;color:#12294f;line-height:1.7;word-break:keep-all">올해 받은 말씀을 기억하고, 말씀 앞에 머무는 시간.<br>이번 주 말씀을 한 주 내내 마음에 품는 시간.</p>
  <div style="margin-top:6mm;font-size:21pt;font-weight:600;color:#12294f;word-break:keep-all">🍂 온 가족이 함께 — <span style="color:#b8860b">어른도 아이도</span> 말씀암송과 동행해요</div>
  <div style="display:flex;margin-top:6mm;border:1px solid rgba(26,58,107,.20);border-radius:6mm">
    <div style="flex:1;text-align:center;padding:7mm 4mm">
      <div style="font-size:28pt;font-weight:700;color:#12294f;word-break:keep-all">하루 %(per_day)s번</div>
      <div style="font-size:15pt;color:#3a4a66;margin-top:4mm;line-height:1.55">말씀을 암송하시면<br><b style="color:#12294f">그날 한 칸</b></div>
    </div>
    <div style="flex:1;text-align:center;padding:7mm 4mm;border-left:1.5px dashed rgba(26,58,107,.28)">
      <div style="font-size:28pt;font-weight:700;color:#12294f;word-break:keep-all">한 주에 3일</div>
      <div style="font-size:15pt;color:#3a4a66;margin-top:4mm;line-height:1.55">채우시면<br><b style="color:#12294f">그 주가 채워짐</b></div>
    </div>
    <div style="flex:1;text-align:center;padding:7mm 4mm;border-left:1.5px dashed rgba(26,58,107,.28)">
      <div style="font-size:28pt;font-weight:700;color:#12294f;word-break:keep-all">8주 중 5주</div>
      <div style="font-size:15pt;color:#3a4a66;margin-top:4mm;line-height:1.55">채우시면<br><b style="color:#12294f">기준을 채움</b></div>
    </div>
  </div>
  <div style="text-align:center;font-size:14pt;color:#5a6273;margin-top:5mm;word-break:keep-all">여덟 주 가운데 <b style="color:#12294f">세 주는 쉬어도</b> 괜찮아요</div>

  <div class="prize" style="margin-top:6mm;text-align:center">
    <div class="bg" style="font-size:31pt;font-weight:400">🍂 꾸준히 참여하신 성도님께 소정의 선물</div>
  </div>

  <div class="steps" style="margin-top:7mm">
    <div class="st"><b>1</b><p>QR을 찍고<br>교구·목장·이름 입력</p></div>
    <div class="st"><b>2</b><p>하루 %(per_day)s번<br>말씀 암송</p></div>
    <div class="st"><b>3</b><p>첫 화면 🏅에서<br>도장 확인</p></div>
  </div>

  <div style="height:14mm"></div>

  <div class="when">가을 말씀암송 동행은 <b>12월 5일(토)까지</b></div>
  <div class="sub" style="font-size:13pt;margin-top:2.5mm">QR을 비추면 앱이 바로 열려요 · 설치는 언제든, 중간에 오셔도 함께해요</div>
  <div style="display:flex;gap:8mm;margin-top:6mm">
    <div class="qrbox" style="flex:1"><img src="%(qr_play)s" style="margin:0 auto"><div class="u">안드로이드 앱</div></div>
    <div class="qrbox" style="flex:1"><img src="%(qr_ios)s" style="margin:0 auto"><div class="u">아이폰 앱</div></div>
    <div class="qrbox" style="flex:1"><img src="%(qr_web)s" style="margin:0 auto"><div class="u">웹에서 바로</div></div>
  </div>
  <div style="margin-top:5mm;text-align:center;font-family:'Nanum Myeongjo',serif;font-size:16pt;font-weight:700;color:#12294f;line-height:1.5;word-break:keep-all">주의 말씀은 내 발에 등이요 내 길에 빛이니이다 <span style="font-size:13pt">(시편 119편 105절)</span></div><div style="text-align:right;font-size:11pt;color:#5a6273;margin-top:3mm">제자양육부 신앙운동팀</div>
  <div style="flex:1;min-height:6mm"></div>
</div></div>""" % dict(logo=LOGO, qr_web=QR_WEB, qr_ios=QR_IOS, qr_play=QR_PLAY, per_day=PER_DAY) + "</body></html>"


def slide_169():
    v = dict(size='1920px 1080px', w='1920px', h='1080px', logo='84px', g1='12px', g2='18px',
             f_brand='22px', f_kick='24px', p_kick='12px 30px', f_h1='96px', f_sub='30px',
             bd='3px', r='20px', p_prize='26px 32px', f_plb='24px', f_pbg='52px', f_psm='21px',
             p_st='22px 18px', nsz='40px', f_n='24px', f_st='23px',
             p_qr='20px', qr='190px', f_url='20px', f_when='34px', f_foot='19px', **DARK)
    return (HEAD % v) + """
<div class="p">
  <!--LEAVES-->
  <div class="in" style="padding:50px 72px;display:flex;flex-direction:column">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <div style="font-size:26px;font-weight:800;color:#ffd875">고척교회 성경암송 앱이 출시되었습니다</div>
      <div style="display:flex;align-items:center;gap:14px"><span style="font-size:22px;font-weight:700;color:#e7d6a8">오직 성경, 말씀이 답이다!</span><img src="%(logo)s" style="width:58px;height:58px;object-fit:cover;object-position:top"></div>
    </div>
    <div style="display:flex;gap:60px;margin-top:20px;flex:1">
      <div style="flex:1.15;display:flex;flex-direction:column">
        <h1 class="h1" style="font-size:86px;line-height:1.08">가을 <em>말씀암송</em> 동행</h1>
        <p style="margin-top:16px;font-family:'Nanum Myeongjo',serif;font-size:29px;font-weight:700;color:#fff;line-height:1.5;word-break:keep-all">올해 받은 말씀을 기억하고, 말씀 앞에 머무는 시간.<br>이번 주 말씀을 한 주 내내 마음에 품는 시간.</p>
        <div style="margin-top:14px;font-size:28px;font-weight:600;color:#fff;word-break:keep-all">🍂 온 가족이 함께 — <span style="color:#ffd875">어른도 아이도</span> 말씀암송과 동행해요</div>
        <div style="display:flex;margin-top:22px;border:2px solid rgba(255,255,255,.25);border-radius:18px">
          <div style="flex:1;text-align:center;padding:20px 10px"><div style="font-size:38px;font-weight:900;color:#fff">하루 %(per_day)s번</div><div style="font-size:20px;color:#cfdcf2;margin-top:8px;line-height:1.5">말씀을 암송하시면<br><b style="color:#fff">그날 한 칸</b></div></div>
          <div style="flex:1;text-align:center;padding:20px 10px;border-left:2px dashed rgba(255,255,255,.28)"><div style="font-size:38px;font-weight:900;color:#fff">한 주에 3일</div><div style="font-size:20px;color:#cfdcf2;margin-top:8px;line-height:1.5">채우시면<br><b style="color:#fff">그 주가 채워짐</b></div></div>
          <div style="flex:1;text-align:center;padding:20px 10px;border-left:2px dashed rgba(255,255,255,.28)"><div style="font-size:38px;font-weight:900;color:#fff">8주 중 5주</div><div style="font-size:20px;color:#cfdcf2;margin-top:8px;line-height:1.5">채우시면<br><b style="color:#fff">기준을 채움</b></div></div>
        </div>
        <div style="text-align:center;font-size:21px;color:#cfdcf2;margin-top:10px">여덟 주 가운데 <b style="color:#fff">세 주는 쉬어도</b> 괜찮아요</div>
      </div>
      <div style="flex:.9;display:flex;flex-direction:column;gap:20px;justify-content:center">
        <div class="prize" style="text-align:center"><div class="bg" style="font-size:40px;font-weight:400">🍂 꾸준히 참여하신 성도님께 소정의 선물</div></div>
        <div style="display:flex;gap:16px">
          <div class="qrbox" style="flex:1"><img src="%(qr_play)s" style="margin:0 auto;width:148px;height:148px"><div class="u">안드로이드 앱</div></div>
          <div class="qrbox" style="flex:1"><img src="%(qr_ios)s" style="margin:0 auto;width:148px;height:148px"><div class="u">아이폰 앱</div></div>
          <div class="qrbox" style="flex:1"><img src="%(qr_web)s" style="margin:0 auto;width:148px;height:148px"><div class="u">웹에서 바로</div></div>
        </div>
        <div style="text-align:center"><div class="when">가을 말씀암송 동행은 <b>12월 5일(토)까지</b></div><div class="sub" style="font-size:20px;margin-top:6px">QR을 비추면 앱이 바로 열려요 · 설치는 언제든</div></div>
      </div>
    </div>
    <div style="display:flex;align-items:center;margin-top:10px">
      <div style="flex:1"></div>
      <div style="font-family:'Nanum Myeongjo',serif;font-size:27px;font-weight:700;color:#fff;word-break:keep-all">주의 말씀은 내 발에 등이요 내 길에 빛이니이다 <span style="font-size:21px">(시편 119편 105절)</span></div>
      <div style="flex:1;text-align:right;font-size:19px;color:#9fb4d6">제자양육부 신앙운동팀</div>
    </div>
  </div>
</div>""" % dict(logo=LOGO, qr_web=QR_WEB, qr_ios=QR_IOS, qr_play=QR_PLAY, per_day=PER_DAY) + "</body></html>"


if __name__ == "__main__":
    from playwright.sync_api import sync_playwright
    OUT = os.path.dirname(os.path.abspath(__file__))
    pages = [('poster-a3', poster_a3(), dict(width='297mm', height='420mm'), (1123, 1587)),
             ('slide-16x9', slide_169(), dict(width='1920px', height='1080px'), (1920, 1080))]
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel='chrome', headless=True)
        for name, html, pdf_size, (w, h) in pages:
            html = html.replace("<!--LEAVES-->", A3_LEAVES if name.startswith("poster") else SLIDE_LEAVES)
            p = b.new_page(viewport={'width': w, 'height': h})
            p.set_content(html, wait_until='networkidle')
            p.wait_for_timeout(800)   # 글꼴
            # A3 는 배경 투명(색지 인쇄) — PDF·PNG 모두 배경 없이. 슬라이드는 배경 있음.
            omit = (name == 'poster-a3')
            p.pdf(path=os.path.join(OUT, name + '.pdf'), print_background=not omit, **pdf_size)
            p.screenshot(path=os.path.join(OUT, name + '.png'), full_page=False, omit_background=omit)
            p.close()
        b.close()
    print('ok')
