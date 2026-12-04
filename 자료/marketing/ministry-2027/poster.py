# -*- coding: utf-8 -*-
"""2027 사역신청 — A4 세로 광고(사무실 프린터로 뽑는 것 · 2026-12-04 친구 「동영상 내용 참조 · QR 넣어」)

흐름은 광고 영상(2026-12-03 · 55초)을 따른다: 머리 글 → 두 분의 대화 → 신청하는 법 → 부서 → 앱 받기(QR).
글은 앱이 실제로 하는 대로 고쳤다(영상 자막 수정 요청과 같은 말) —
  · 고르는 것은 「부서」가 아니라 「사역」 · 최대 3개(이미 낸 2027 신청도 센다 · 하나만 골라도 신청된다)
  · 앱 이름은 「고척교회 성경말씀 암송」(플레이 · 아이폰 1.1.4 부터 앱스토어도)
  · 사역신청에 들어갈 때 교회 생활 확인 번호(숫자 4자리)를 처음에 정한다(app.js lifeEnter)
  · 마감은 적지 않는다(앱 기간 값은 2027-11-30 — 교회가 정한 마감이 따로 있으면 MEMO 에)
QR = https://gocheok.onlybible.kr/go/ministry/ → 지금은 설치 안내(/install/) · 종이를 뽑은 뒤에도 go/ministry/index.html 만 고치면 된다.

뽑기:  python 자료/marketing/ministry-2027/poster.py   → 같은 폴더에 사역신청-A4.pdf · 사역신청-A4.png
       + 엘리베이터 판 사역신청-A4-엘리베이터.pdf · .png(2026-12-04 친구 「엘베는 2~3층만 타고 다녀서 타이틀과 QR 정도만」)
       — 제목 · 한 줄 · 큰 QR 만. 몇 초 안에 읽히게 글을 더하지 말 것(더할 것은 위 A4 판에).
       + 엘리베이터 판 2 사역신청-A4-엘리베이터2.pdf · .png(같은 날 친구 「타이틀은 넣고 아래 내용도 · 다른 파일로」)
       — 머리 글(다양한 사역들 속에서…) · 큰 QR · 아래 「언제 어디서나…」와 앱 이름. 신청하는 법·부서는 넣지 않는다.
"""
import io, os
import qrcode
import qrcode.image.svg

HERE = os.path.dirname(os.path.abspath(__file__))
M = os.path.join(HERE, '..')
LOGO = io.open(os.path.join(M, 'logo-mark-data-uri.txt'), encoding='utf-8').read().strip()
QR_URL = 'https://gocheok.onlybible.kr/go/ministry/'

# 부서 — 앱 「사역 찾아보기」에 보이는 차례 · 이름 그대로(운영 ministryCatalog 2026-12-04 · 18개)
DEPTS = ['교육위원회', '찬양부', '감사위원회', '교회봉사부', '목양부', '문화스포츠부', '방송전산부', '새가족부', '선교부',
         '시설부', '예배부', '재정부', '전도부', '제자양육부', '차량부', '총무부', '희망의복지재단', 'M-12부']
MEMO = ''   # 마감·문의처를 넣고 싶으면 한 줄(예: '신청 마감 12월 27일(주일) · 문의 교회 사무실') — 비우면 줄째 없다


def qr_svg():
    img = qrcode.make(QR_URL, image_factory=qrcode.image.svg.SvgPathImage, box_size=10, border=0,
                      error_correction=qrcode.constants.ERROR_CORRECT_M)
    s = img.to_string(encoding='unicode')
    s = s[s.index('<svg'):]
    return s.replace('<svg ', '<svg class="qr-svg" ', 1)


CSS = """
@page { size: 210mm 297mm; margin: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body { font-family: "Noto Sans KR", sans-serif; color: #1b2333; word-break: keep-all;
       -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.page { width: 210mm; height: 297mm; padding: 13mm 14mm 12mm; position: relative; overflow: hidden; background: #fff; }
.mag { color: #b2008c; }

.top { display: flex; align-items: center; justify-content: space-between; }
.brand { display: flex; align-items: center; gap: 2.4mm; font-size: 11pt; font-weight: 700; color: #1e3a6b; }
.brand img { width: 9mm; height: 9mm; }
.pill { font-size: 11pt; font-weight: 800; color: #fff; background: #b2008c; border-radius: 99mm; padding: 1.4mm 4.2mm; }

.intro { margin: 8mm 0 0; display: grid; grid-template-columns: 1fr 74mm; gap: 6mm; align-items: center; }
.hero { font-size: 27pt; line-height: 1.34; font-weight: 500; letter-spacing: -0.02em; }
.hero b { font-weight: 900; }
.hero .dot { color: #b2008c; }
.sub { margin: 4mm 0 0; font-size: 12.5pt; line-height: 1.55; color: #4a5468; }

.chat { display: flex; flex-direction: column; gap: 2.4mm; }
.bub { max-width: 64mm; padding: 2.4mm 4mm; border-radius: 4.5mm; font-size: 11pt; line-height: 1.45; font-weight: 500; }
.bub.l { align-self: flex-start; background: #2b2f38; color: #fff; border-bottom-left-radius: 1.2mm; }
.bub.r { align-self: flex-end; background: #b2008c; color: #fff; border-bottom-right-radius: 1.2mm; }

.sec { margin: 9mm 0 0; font-size: 15pt; font-weight: 900; color: #1e3a6b; display: flex; align-items: center; gap: 2.5mm; }
.sec::after { content: ""; flex: 1; height: 0.5mm; background: #e4d2df; }
.steps { margin: 4mm 0 0; display: grid; grid-template-columns: 1fr 1fr; gap: 3.4mm; }
.step { border: 0.45mm solid #ead7e5; border-radius: 4mm; padding: 3.6mm 4mm 3.8mm; background: #fdf8fc; }
.step .no { display: inline-flex; align-items: center; justify-content: center; width: 7.4mm; height: 7.4mm; border-radius: 50%;
            background: #b2008c; color: #fff; font-size: 12pt; font-weight: 900; margin-right: 2mm; vertical-align: -1.6mm; }
.step .t { font-size: 13.5pt; font-weight: 900; }
.step p { margin: 2.2mm 0 0; font-size: 10.6pt; line-height: 1.55; color: #3a4356; }
.step p b { color: #1b2333; }

.depts { margin: 4mm 0 0; display: grid; grid-template-columns: repeat(6, 1fr); gap: 1.8mm; }
.depts span { text-align: center; white-space: nowrap; font-size: 10pt; font-weight: 700; color: #1e3a6b; border: 0.35mm solid #c9d4e8; border-radius: 99mm; padding: 1mm 1mm; background: #f6f8fc; }

.foot { position: absolute; left: 14mm; right: 14mm; bottom: 12mm; display: flex; align-items: center; gap: 7mm;
        border-top: 0.5mm solid #ead7e5; padding-top: 6mm; }
.qrbox { flex: 0 0 auto; width: 40mm; text-align: center; }
.qr-svg { display: block; width: 40mm; height: 40mm; }
.qrbox .cap { margin-top: 1.6mm; font-size: 9pt; color: #5b6577; }
.fx { flex: 1; min-width: 0; }
.fx .slogan { font-size: 20pt; font-weight: 900; letter-spacing: -0.01em; }
.fx .name { margin: 2.4mm 0 0; font-size: 12.5pt; line-height: 1.55; }
.fx .name b { color: #b2008c; }
.fx .web { margin: 2mm 0 0; font-size: 10.5pt; line-height: 1.5; color: #4a5468; }
.fx .memo { margin: 2mm 0 0; font-size: 10.5pt; font-weight: 700; color: #1e3a6b; }
"""


# 엘리베이터 판 — 몇 초 안에: 제목 · 한 줄 · 큰 QR(2026-12-04)
CSS_SIMPLE = """
.page.s { display: flex; flex-direction: column; align-items: center; text-align: center; padding: 16mm 16mm 14mm; }
.s .brand { font-size: 13pt; }
.s .brand img { width: 10mm; height: 10mm; }
.s .t1 { margin: 16mm 0 0; font-size: 36pt; font-weight: 800; color: #b2008c; letter-spacing: -0.01em; line-height: 1.2; }
.s .t2 { margin: 1mm 0 0; font-size: 92pt; font-weight: 900; letter-spacing: -0.03em; line-height: 1.1; }
.s .sub { margin: 7mm 0 0; font-size: 22pt; font-weight: 500; color: #3a4356; }
.s .qrwrap { margin: 14mm 0 0; padding: 7mm; border: 1.3mm solid #b2008c; border-radius: 8mm; background: #fff; }
.s .qr-svg { width: 100mm; height: 100mm; }
.s .cap { margin: 7mm 0 0; font-size: 21pt; font-weight: 800; color: #1e3a6b; }
.s .app { margin: auto 0 0; font-size: 12.5pt; color: #5b6577; }
.s .app b { color: #b2008c; }
"""


def poster_simple():
    return f"""<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8">
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700;800;900&display=swap" rel="stylesheet">
<style>{CSS}{CSS_SIMPLE}</style></head><body><div class="page s">
  <div class="brand"><img src="{LOGO}" alt="">고척교회</div>
  <div class="t1">2027년</div>
  <div class="t2">사역신청</div>
  <div class="sub">휴대폰으로 바로 신청하세요</div>
  <div class="qrwrap">{qr_svg()}</div>
  <div class="cap">카메라로 비춰 보세요</div>
  <div class="app">앱 <b>“고척교회 성경말씀 암송”</b></div>
</div></body></html>"""


# 엘리베이터 판 2 — 머리 글 · 큰 QR · 아래 문구(2026-12-04 · 친구 「타이틀은 넣고 아래 내용도 · 다른 파일로」)
# 같은 날 친구: 교회 마크 오른쪽 · 머리 글 더 크게 · QR 조금 작게 · QR 위에 「2027년에 섬길 사역을…」(한 줄 · 자주색 굵게)
#   · 「2027년 사역신청」 띠는 빼고 가운데 제목 「온라인 사역신청」 · 머리 글은 제목보다 작게 · 줄 간격 넓게 · 제목은 자주색 상자
CSS_SIMPLE2 = """
.page.s { display: flex; flex-direction: column; padding: 12mm 15mm 13mm; }
.s .brand { font-size: 13pt; }
.s .brand img { width: 10mm; height: 10mm; }
.s .top { justify-content: flex-end; }
.s .title { margin: 2mm 0 0; text-align: center; }
.s .title .box { display: inline-block; background: #b2008c; color: #fff; border-radius: 6mm; padding: 2.6mm 12mm 3.4mm;
                 font-size: 42pt; font-weight: 900; letter-spacing: -0.02em; line-height: 1.2; }   /* 제목 상자(친구 「박스로 포인트」) */
.s .title .box .lt { color: #ffe14d; }   /* 「온라인」 — 연분홍은 자주색에 묻혀 노랑으로(친구 2026-12-04 「눈에 잘 안 띄어요」) */
.s .hero { margin: 7mm 0 0; font-size: 38pt; line-height: 1.55; text-align: center; }   /* 제목(44pt)보다 작게 · 줄 간격 넓게 */
.s .lead { margin: 7mm 0 0; font-size: 20pt; font-weight: 800; color: #b2008c; text-align: center; letter-spacing: -0.02em; white-space: nowrap; }
.s .qrarea { margin: 6mm 0 0; display: flex; flex-direction: column; align-items: center; }
.s .qrwrap { padding: 6mm; border: 1.3mm solid #b2008c; border-radius: 8mm; background: #fff; }
.s .qr-svg { width: 70mm; height: 70mm; }
.s .cap { margin: 4mm 0 0; font-size: 18pt; font-weight: 800; color: #1e3a6b; }
.s .bottom { margin: auto 0 0; text-align: center; border-top: 0.5mm solid #ead7e5; padding-top: 6mm; }
.s .slogan { font-size: 27pt; font-weight: 900; letter-spacing: -0.01em; }
.s .name { margin: 3mm 0 0; font-size: 16pt; line-height: 1.55; }
.s .name b { color: #b2008c; }
"""


def poster_simple2():
    return f"""<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8">
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700;800;900&display=swap" rel="stylesheet">
<style>{CSS}{CSS_SIMPLE2}</style></head><body><div class="page s">
  <div class="top">
    <div class="brand"><img src="{LOGO}" alt="">고척교회</div>
  </div>
  <div class="title"><span class="box"><span class="lt">온라인</span> 사역신청</span></div>
  <div class="hero">다양한 <b>사역</b>들 속에서<br>나의 <b class="mag">달란트</b>를 펼칠<br>귀한 <b>섬김</b>의 기회<span class="dot">.</span></div>
  <div class="lead">2027년에 섬길 사역을 휴대폰으로 바로 신청할 수 있어요.</div>
  <div class="qrarea">
    <div class="qrwrap">{qr_svg()}</div>
    <div class="cap">카메라로 비춰 보세요</div>
  </div>
  <div class="bottom">
    <div class="slogan">언제 어디서나<span class="mag">.</span> 쉽고 간편하게<span class="mag">.</span></div>
    <div class="name">플레이스토어·앱스토어에서<br><b>“고척교회 성경말씀 암송”</b> 검색 · 지금 다운로드 받으세요.</div>
  </div>
</div></body></html>"""

def poster():
    steps = [
        ('앱 받기', '휴대폰 카메라로 <b>아래 QR</b>을 비추거나, 플레이스토어·앱스토어에서 <b>“고척교회 성경말씀 암송”</b>을 찾아 받으세요.'),
        ('“2027년 사역신청” 누르기', '앱 첫 화면 <b>“새 소식”</b>에 있어요. 처음이면 소속과 이름만 넣으면 돼요(비밀번호 없음). '
                                  '처음 들어갈 땐 숫자 4자리 <b>확인 번호</b>를 정해요.'),
        ('사역 고르기', '원하시는 <b>부서</b>를 누르면 그 부서의 <b>사역</b>이 펼쳐져요. <b>최대 3개</b>까지 고를 수 있어요.'),
        ('신청하기', '다 고르셨다면 화면 아래 <b>“신청하기”</b>를 누르면 끝! 하나만 골라도 신청할 수 있어요.'),
    ]
    step_html = ''.join(
        f'<div class="step"><span class="no">{i}</span><span class="t">{t}</span><p>{p}</p></div>'
        for i, (t, p) in enumerate(steps, 1))
    dept_html = ''.join(f'<span>{d}</span>' for d in DEPTS)
    memo_html = f'<div class="memo">{MEMO}</div>' if MEMO else ''
    return f"""<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8">
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700;800;900&display=swap" rel="stylesheet">
<style>{CSS}</style></head><body><div class="page">
  <div class="top">
    <div class="brand"><img src="{LOGO}" alt="">고척교회</div>
    <div class="pill">2027년 사역신청</div>
  </div>

  <div class="intro"><div>
  <div class="hero">다양한 <b>사역</b>들 속에서<br>나의 <b class="mag">달란트</b>를 펼칠<br>귀한 <b>섬김</b>의 기회<span class="dot">.</span></div>
  <p class="sub">2027년에 섬길 사역을<br>휴대폰으로 바로 신청할 수 있어요.</p>
  </div>
  <div class="chat">
    <div class="bub l">집사님, 사역 신청서 내셨어요?</div>
    <div class="bub r">네! 저는 앱으로 신청했어요.</div>
    <div class="bub l">앱이요? 어떻게 하는 건데요?</div>
    <div class="bub r">설명해 드릴게요.<br>잘 따라 해 보세요!</div>
  </div></div>

  <div class="sec">이렇게 신청해요</div>
  <div class="steps">{step_html}</div>

  <div class="sec">18개 부서의 다양한 사역</div>
  <div class="depts">{dept_html}</div>

  <div class="foot">
    <div class="qrbox">{qr_svg()}<div class="cap">카메라로 비춰 보세요</div></div>
    <div class="fx">
      <div class="slogan">언제 어디서나<span class="mag">.</span> 쉽고 간편하게<span class="mag">.</span></div>
      <div class="name">플레이스토어·앱스토어에서<br><b>“고척교회 성경말씀 암송”</b> 검색 · 지금 다운로드 받으세요.</div>
      <div class="web">앱을 깔지 않아도 인터넷 주소 <b>gocheok.onlybible.kr</b> 에서 똑같이 신청할 수 있어요.</div>
      {memo_html}
    </div>
  </div>
</div></body></html>"""


if __name__ == '__main__':
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel='chrome', headless=True)
        for name, html, last_sel, foot_sel in (('사역신청-A4', poster(), '.depts', '.foot'),
                                               ('사역신청-A4-엘리베이터', poster_simple(), '.cap', '.app'),
                                               ('사역신청-A4-엘리베이터2', poster_simple2(), '.cap', '.bottom')):
            p = b.new_page(viewport={'width': 794, 'height': 1123}, device_scale_factor=2)
            p.set_content(html, wait_until='networkidle')
            p.evaluate('document.fonts.ready')
            p.wait_for_timeout(800)
            # 넘침 재기 — 아래 띠와 본문이 겹치면 안 된다
            m = p.evaluate("""([lastSel, footSel]) => { const pg = document.querySelector('.page').getBoundingClientRect();
                const last = document.querySelector(lastSel).getBoundingClientRect();
                const foot = document.querySelector(footSel).getBoundingClientRect();
                const over = [...document.querySelectorAll('.page *')].filter(e => { const r = e.getBoundingClientRect();
                    return r.right > pg.right + 0.5 || r.bottom > pg.bottom + 0.5; }).map(e => e.className || e.tagName).slice(0, 5);
                return { gap_px: Math.round(foot.top - last.bottom), over,
                         fonts: [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family + ' ' + f.weight).filter((v, i, a) => a.indexOf(v) === i).slice(0, 8) }; }""",
                [last_sel, foot_sel])
            print(name, '| 본문 끝 ~ 아래 줄 사이(px, 96dpi):', m['gap_px'], '| 쪽 밖으로 나간 것:', m['over'] or '없음')
            print('  실린 글꼴:', m['fonts'])
            p.pdf(path=os.path.join(HERE, name + '.pdf'), print_background=True, format='A4')
            p.screenshot(path=os.path.join(HERE, name + '.png'), full_page=False)
            p.close()
        b.close()
    print('ok')
