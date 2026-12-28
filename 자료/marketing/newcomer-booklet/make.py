# -*- coding: utf-8 -*-
"""새가족 교회 소개 소책자에 넣는 앱 소개 — A4 세로 1쪽 판 · 2쪽 판.
   만들기: python 자료/marketing/newcomer-booklet/make.py  →  intro-1p.pdf · intro-2p.pdf · 쪽별 PNG(300dpi)
   QR 은 https://gocheok.onlybible.kr/install/ (안드로이드 · 아이폰 · 설치 없이 바로 쓰기). 화면 사진은 guide/shots/."""
import base64, io, os
import qrcode
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
M = os.path.join(HERE, "..")
ROOT = os.path.join(HERE, "..", "..", "..")
URL = "https://gocheok.onlybible.kr/install/"


def read(name):
    return io.open(os.path.join(M, name), encoding="utf-8").read().strip()


def shot(name):
    with open(os.path.join(ROOT, "guide", "shots", name), "rb") as f:
        return "data:image/png;base64," + base64.b64encode(f.read()).decode()


def shot_long():
    """첫 화면 전체(맨 아래 도구 칸까지) — 이 폴더의 home-long.png(가짜 이름 홍길동 · 2027 새 홈)."""
    with open(os.path.join(HERE, "home-long.png"), "rb") as f:
        return "data:image/png;base64," + base64.b64encode(f.read()).decode()


def qr_svg(size_mm):
    q = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, border=4)
    q.add_data(URL)
    q.make(fit=True)
    m = q.get_matrix()
    n = len(m)
    d = "".join("M%d %dh1v1h-1z" % (x, y) for y, row in enumerate(m) for x, v in enumerate(row) if v)
    return ('<svg width="%smm" height="%smm" viewBox="0 0 %d %d" shape-rendering="crispEdges">'
            '<rect width="%d" height="%d" fill="#fff"/><path fill="#12294f" d="%s"/></svg>') % (size_mm, size_mm, n, n, n, n, d)


CSS = """
@page { size: 210mm 297mm; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: "Noto Sans KR", sans-serif; color: #1d2534; word-break: keep-all;
       -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.page { position: relative; width: 210mm; height: 297mm; padding: 15mm 16mm; overflow: hidden; break-after: page; background: #fff; }
.kicker { display: flex; align-items: center; gap: 2.5mm; font-size: 12pt; font-weight: 700; color: #1a3a6b; }
.kicker img { width: 8mm; height: 8mm; object-fit: contain; }
h1 { font-family: "Nanum Myeongjo", serif; font-weight: 800; color: #12294f; font-size: 30pt; line-height: 1.3; margin-top: 5mm; }
h2 { font-family: "Nanum Myeongjo", serif; font-weight: 800; color: #12294f; font-size: 19pt; line-height: 1.3; }
.lead { margin-top: 3mm; font-size: 12.5pt; line-height: 1.65; }
.rule { height: .7mm; width: 18mm; background: #c9a84c; margin-top: 4mm; }
.feat { list-style: none; display: flex; flex-direction: column; }
.feat li { border-top: .3mm solid #dcd5c4; padding: 3.2mm 0; }
.feat b { display: block; font-size: 13.5pt; color: #1a3a6b; }
.feat span { display: block; font-size: 11.5pt; line-height: 1.55; margin-top: .6mm; }
.phone { border: 1.4mm solid #12294f; border-radius: 7mm; overflow: hidden; background: #fbf8f1; }
.phone img { display: block; width: 100%; }
.cap { font-size: 9.5pt; color: #5b6477; text-align: center; margin-top: 2mm; }
.install { background: #f6f1e4; border-radius: 5mm; display: flex; gap: 7mm; align-items: center; }
.qr svg { display: block; border-radius: 2mm; }
.newbie { background: #fff; border: .6mm solid #c9a84c; border-radius: 3mm; padding: 2mm 3.5mm 2.4mm; }
.newbie em { display: block; font-style: normal; font-weight: 900; color: #8a6a12; }
.steps small { display: block; font-size: .85em; color: #5b6477; margin-top: .8mm; }
.url { font-size: 9.5pt; font-weight: 700; color: #1a3a6b; text-align: center; margin-top: 1.5mm; }
.steps { list-style: none; counter-reset: s; display: flex; flex-direction: column; }
.steps li { counter-increment: s; position: relative; padding-left: 10mm; line-height: 1.55; }
.steps li::before { content: counter(s); position: absolute; left: 0; top: .2mm; width: 6.6mm; height: 6.6mm; border-radius: 50%;
  background: #12294f; color: #fff; font-size: 10.5pt; font-weight: 700; display: flex; align-items: center; justify-content: center; }
.one .feat li { padding: 2mm 0; }
.one .feat span { font-size: 11pt; line-height: 1.45; margin-top: .3mm; }
"""



def kicker(logo):
    return '<div class="kicker"><img src="%s" alt="">고척교회 성경말씀 암송 앱</div>' % logo


def feats(items):
    return '<ul class="feat">%s</ul>' % "".join("<li><b>%s</b><span>%s</span></li>" % x for x in items)


F_WORD = [
    ("말씀 암송", "빈칸을 1단계 → 2단계 → 3단계로 채우며 외워요. 글자를 쓰기 어려우면 낱말 카드를 눌러도 돼요."),
    ("듣고 말하기", "말씀을 소리로 듣고, 외운 말씀을 소리 내어 말해 볼 수 있어요."),
    ("이번 주 말씀", "주일 설교 말씀을 첫 화면에서 바로 외우고, 설교 영상도 볼 수 있어요."),
]
F_LIFE = [
    ("매일 묵상 · 기도노트", "날마다 묵상을 읽고, 나만 보는 기도제목을 적어 둘 수 있어요."),
    ("내게 주시는 말씀", "마음에 있는 것을 물으면 AI가 우리 교회 설교에서 찾아 답해 드려요."),
    ("말씀카드 · 축복 기도문", "가족과 이웃에게 말씀과 기도를 전해요."),
]
F_FUN = [
    ("말씀 도전 · 말씀 앨범", "무작위로 나온 말씀에 도전하고, 다 외운 말씀은 앨범에 모여요."),
]

FIRST = [
    "휴대폰 <b>카메라로 QR</b>을 비추고, 내 휴대폰에 맞는 단추를 누르세요.",
    '<div class="newbie"><em>새가족 로그인 안내</em>구분 <b>교구</b> → 교구는 <b>새가족</b>, 목장이 없으면 <b>99</b></div>'
    "<small>교회학교는 구분에서 교회학교를 고르고 부서 · 학년을 넣어요.</small>",
    "<b>이름</b>을 넣고 개인정보 안내에 동의한 뒤 <b>시작하기</b>를 누르면 끝!",
]


def steps(gap, size):
    return '<ol class="steps" style="gap:%smm;font-size:%spt">%s</ol>' % (gap, size, "".join("<li>%s</li>" % s for s in FIRST))


def page_one(logo):
    return """<div class="page">%s
<h1 style="font-size:28pt">말씀을 마음에, 휴대폰 안에</h1>
<div class="lead">이번 주 말씀을 보고 · 듣고 · 빈칸을 채우며 외우는 우리 교회 앱입니다.</div><div class="rule"></div>
<div style="display:flex;gap:9mm;margin-top:5mm">
  <div class="one" style="flex:1">%s</div>
  <div style="flex:0 0 57mm"><div class="phone"><img src="%s"></div><div class="cap">앱 첫 화면</div></div>
</div>
<div class="install" style="position:absolute;left:16mm;right:16mm;bottom:15mm;padding:5mm 6mm">
  <div class="qr">%s<div class="url">gocheok.onlybible.kr/install</div></div>
  <div style="flex:1"><h2 style="font-size:16pt;margin-bottom:3mm">설치하고 시작하기</h2>%s</div>
</div></div>""" % (kicker(logo), feats(F_WORD + F_LIFE[:2] + F_FUN + F_LIFE[2:]), shot_long(), qr_svg(44), steps(2.2, 11))


def page_two_a(logo):
    return """<div class="page">%s
<h1>말씀을 마음에, 휴대폰 안에</h1>
<div class="lead"><span style="font-family:'Nanum Myeongjo',serif;font-weight:800">“내가 주께 범죄하지 아니하려 하여 주의 말씀을 내 마음에 두었나이다”</span> (시편 119편 11절)<br>
주일에 들은 말씀이 한 주 동안 마음에 남도록, 우리 교회가 함께 쓰는 암송 앱입니다.</div><div class="rule"></div>
<div style="display:flex;gap:9mm;margin-top:8mm;justify-content:center">
  <div style="width:50mm"><div class="phone"><img src="%s"></div><div class="cap">첫 화면 — 이번 주 말씀과 메뉴</div></div>
  <div style="width:84mm"><div class="phone"><img src="%s"></div><div class="cap">암송 — 빈칸 채우기 · 듣기 · 말하기</div></div>
</div>
<div style="margin-top:6mm"><h2 style="margin-bottom:2mm">말씀 외우기</h2>%s</div></div>""" % (
        kicker(logo), shot_long(), shot("stage1.png"), feats(F_WORD))


def page_two_b(logo):
    return """<div class="page">%s
<div style="margin-top:7mm"><h2 style="margin-bottom:2mm">말씀과 함께하는 하루</h2>%s</div>
<div class="install" style="margin-top:6mm;padding:6mm 8mm;flex-direction:column;gap:3.5mm">
  <h2>설치하고 시작하기</h2>
  <div class="qr">%s<div class="url" style="font-size:11.5pt">gocheok.onlybible.kr/install</div></div>
  <div style="align-self:stretch">%s</div>
</div>
<div class="lead" style="margin-top:5mm;font-size:11pt">· 설치하지 않고 인터넷으로 바로 쓰셔도 됩니다.<br>
· 글씨가 작으면 <b>⚙️ 설정</b>에서 크게 바꾸고, 알림을 켜면 정한 시간에 말씀을 알려 드려요.<br>
· 잘 안 되시면 교회 사무실로 말씀해 주세요.</div></div>""" % (
        kicker(logo), feats(F_LIFE + F_FUN), qr_svg(50), steps(2.4, 12))


def doc(body):
    return ('<!doctype html><html lang="ko"><head><meta charset="utf-8">'
            '<link href="https://fonts.googleapis.com/css2?family=Nanum+Myeongjo:wght@800&display=swap" rel="stylesheet">'
            "<style>%s</style></head><body>%s</body></html>") % (CSS, body)


def main():
    logo = read("logo-mark-data-uri.txt")
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel="chrome", headless=True)
        p = b.new_page(viewport={"width": 794, "height": 1123}, device_scale_factor=3.125)
        for name, body in (("intro-1p", page_one(logo)), ("intro-2p", page_two_a(logo) + page_two_b(logo))):
            p.set_content(doc(body), wait_until="networkidle")
            p.evaluate("document.fonts.ready")
            p.wait_for_timeout(600)
            # 쪽마다 아래 여유(mm) — 음수면 내용이 바닥 글줄 · 설치 상자를 덮는다
            room = p.evaluate("""() => [...document.querySelectorAll('.page')].map(pg => {
              const box = pg.querySelector('.install');
              const fixed = box && getComputedStyle(box).position === 'absolute';
              const limit = fixed ? box.getBoundingClientRect().top : pg.getBoundingClientRect().bottom - 12 * 96 / 25.4;
              const low = Math.max(...[...pg.children].filter(e => !(fixed && e === box)).map(e => e.getBoundingClientRect().bottom));
              return Math.round((limit - low) * 25.4 / 96);
            })""")
            p.pdf(path=os.path.join(HERE, name + ".pdf"), print_background=True, prefer_css_page_size=True)
            pages = p.query_selector_all(".page")
            for i, pg in enumerate(pages):
                suffix = "" if len(pages) == 1 else "-%d" % (i + 1)
                pg.screenshot(path=os.path.join(HERE, name + suffix + ".png"))
            print(name, "아래 여유(mm):", room)
        b.close()


if __name__ == "__main__":
    main()
