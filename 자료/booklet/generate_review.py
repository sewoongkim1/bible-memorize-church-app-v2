# -*- coding: utf-8 -*-
"""2026 말씀 암송 복습 수첩 — A5 44쪽 · 흑백 · 가정 프린터 중철.

    cd 자료/booklet
    PYTHONIOENCODING=utf-8 python generate_review.py            # 운영에서 구절을 읽어 만든다
    PYTHONIOENCODING=utf-8 python generate_review.py --offline  # 지난번에 받은 것으로
    PYTHONIOENCODING=utf-8 python generate_review.py --gray 8c8c8c   # 따라 쓰기 글씨를 더 진하게

설계: docs/superpowers/specs/2026-12-25-verse-review-booklet-design.md

쪽 배치(44쪽 = A4 11장 · 표지와 뒷장 빼고 속 42쪽)
    1 표지 · 2 쓰는 법 · 3 차례 · 4~29 52주 말씀(한 쪽 2구절) ·
    30~41 분기별 외워 쓰기(분기마다 3쪽) · 42~43 마음에 남은 말씀 · 44 뒷장

⚠️ 받은 본문(_review_verses.cache)·만든 HTML·PDF 는 커밋하지 않는다(.gitignore 가 가린다 — 저장소 공개).
⚠️ 줄 수는 글자 수로 어림하지 않는다 — 한 번 그려서 PDF 에서 잰다(고전 소책자 교훈).
⚠️ 장식은 border 로만 — 이모지·gradient 는 쓰지 않는다(헤드리스 PDF 가 조용히 실패한다 · 8월 교훈).
⚠️ 운영 자료는 읽기만 한다. 비어 있는 힌트는 여기서 만들 뿐 운영을 고치지 않는다.
"""
import io, os, re, sys, json, html, time, datetime, subprocess, urllib.request

os.chdir(os.path.dirname(os.path.abspath(__file__)))

# ── 정하는 값 ───────────────────────────────────────────────────────────
YEAR = 2026
WEEK1 = datetime.date(2026, 1, 4)          # 1주 주일
WEEKS = 52
TITLE_MAIN = '성경말씀 암송 52주'
TITLE_SUB = '따라 쓰고 외워 쓰는 복습 수첩'      # 임시 제목(친구가 바꾸면 이 두 줄만)
TEAM = '고척교회 제자양육부'                  # 친구 12/25 — 「신앙운동팀」은 뺀다
BOOK_VER = 'V1.0'
INSTALL_URL = 'https://gocheok.onlybible.kr/install/'
OUT = '말씀암송_복습수첩_%d_A5' % YEAR
CACHE = '_review_verses.cache'             # .json 이 아니라야 .gitignore 에 걸린다
FOOT_TEXT = '2026 오직 성경! 말씀이 답이다.'      # 바닥글(친구 12/25)
MOTTO_HTML = '오직 성경!<br>말씀이 답이다.'          # 뒷장에 크게 — 바닥글과 같은 말
PAGES = 44
Q_PAGES = 3                                # 분기 시험지 쪽수(분기마다)


def arg_val(flag, default=None):
    if flag in sys.argv:
        i = sys.argv.index(flag)
        if i + 1 < len(sys.argv):
            return sys.argv[i + 1]
    return default


OFFLINE = '--offline' in sys.argv
TRACE_GRAY = '#' + arg_val('--gray', 'a6a6a6').lstrip('#').lower()   # 따라 쓰기 글씨 농도
INK = '#111111'
# 표지·뒷장만 컬러(친구 12/25) — 속지는 흑백. 남색은 교회 마크의 파랑에 맞췄다.
NAVY, GOLD, GOLD_D, TINT = '#033884', '#d9952a', '#a86a12', '#eef3fb'
LOGO = io.open('ci-h-data-uri.txt', encoding='utf-8').read().strip() if os.path.exists('ci-h-data-uri.txt') else ''
RULE = '#8f8f8f'

# 쪽 치수(mm)
PW, PH = 148, 210
M_TOP, M_BOTTOM, M_IN, M_OUT = 13, 15, 15, 11       # 본문 폭 122
Y_LIMIT = PH - M_BOTTOM                             # 본문이 내려갈 수 있는 끝
FOOT_PT = 7.5

# 구절 쪽의 단계 — 넘치는 쪽만 한 단계씩 줄인다. (말씀 pt, 말씀 줄 mm, 따라 쓰기 pt, 쓰는 줄 mm)
#   쓰는 줄 mm 는 **바닥값**이다 — 쪽에 남는 자리는 쓰는 줄 높이로 돌린다(LINE_CAP 까지 · 친구 12/25 「여유를 많이」).
TIERS = [(13.5, 6.8, 19.0, 10.5), (12.5, 6.3, 17.0, 9.5), (11.5, 5.8, 15.0, 8.5)]
Q_TIER = 0                                           # 분기 시험지의 빈 줄 수는 이 단계의 줄 수(큰 글씨 기준 — 넉넉하게)
LINE_CAP = 13.0                                      # 쓰는 줄이 이보다 높아지지는 않는다(mm)
Q_LINE_MIN, Q_LINE_MAX = 8.5, 12.5                   # 분기 시험지의 줄 높이(mm)

CHROME_CANDS = [
    r'C:\Program Files\Google\Chrome\Application\chrome.exe',
    r'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe',
    os.path.join(os.environ.get('LOCALAPPDATA', ''), r'Google\Chrome\Application\chrome.exe'),
    r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
]


# ── 작은 규칙들 ─────────────────────────────────────────────────────────
def esc(t):
    return html.escape(t or '')


def sunday(no):
    """N주 주일 — 운영 verses.date 는 요일이 들쭉날쭉해(주일·토·금·수) 주차에서 셈한다."""
    return WEEK1 + datetime.timedelta(days=7 * (no - 1))


def auto_hint(text):
    """앱 vlAutoHint 와 같은 규칙 — 첫 낱말은 그대로, 다음 두 낱말은 글자 수만큼 O."""
    words = (text or '').split()
    if not words:
        return ''
    mask = lambda w: 'O' * (len(re.sub(r'[.,!?·:;"\'()…“”‘’]', '', w)) or 1)
    return ' '.join([words[0]] + [mask(w) for w in words[1:3]])


def hint_of(v):
    h = re.sub(r'[ㅇo○〇◯]', 'O', (v.get('hintText') or '').strip())
    return h or auto_hint(v['text'])


def hint_html(h):
    """O 는 글자가 아니라 border 로 그린 동그라미 — 서체에 ○ 가 없어도 같은 모양."""
    return ''.join('<i class="o"></i>' if c == 'O' else esc(c) for c in h)


def squash(t):
    return re.sub(r'\s+', '', t or '')


def selftest():
    assert sunday(1) == datetime.date(2026, 1, 4) and sunday(52) == datetime.date(2026, 12, 27)
    assert auto_hint('주의 말씀은 내 발에 등이요') == '주의 OOO O'
    assert auto_hint('내가 그를 부르며, 그를 인도하였나니') == '내가 OO OOO'
    assert hint_of({'hintText': '이 ㅇㅇ ○○', 'text': 'x'}) == '이 OO OO'
    assert hint_of({'hintText': '', 'text': '지혜는 그 행한 일로'}) == '지혜는 O OO'
    assert verse_page(1) == 4 and verse_page(2) == 4 and verse_page(52) == 29
    assert [quarter_page(q) for q in range(4)] == [30, 33, 36, 39]


def verse_page(no):
    return 4 + (no - 1) // 2


def quarter_page(q):
    return 30 + Q_PAGES * q


# ── 자료 받기(읽기만) ───────────────────────────────────────────────────
def fetch_verses():
    cfg = io.open(os.path.join('..', '..', 'js', 'config.js'), encoding='utf-8').read()
    prod = re.search(r'var PROD\s*=\s*\{(.*?)\}', cfg, re.S).group(1)
    url = re.search(r'URL:\s*"([^"]+)"', prod).group(1)
    anon = re.search(r'ANON:\s*"([^"]+)"', prod).group(1)
    req = urllib.request.Request(
        url + '/functions/v1/api', data=json.dumps({'action': 'getVerses'}).encode('utf-8'),
        headers={'Content-Type': 'application/json', 'apikey': anon, 'Authorization': 'Bearer ' + anon})
    r = json.loads(urllib.request.urlopen(req, timeout=30).read().decode('utf-8'))
    vs = r.get('verses') if isinstance(r, dict) else r
    if not isinstance(vs, list) or not vs:
        raise SystemExit('!! 구절을 받지 못했습니다 — 응답 꼴이 다릅니다.')
    json.dump(vs, io.open(CACHE, 'w', encoding='utf-8'), ensure_ascii=False)
    return vs


def load_verses():
    if OFFLINE:
        if not os.path.exists(CACHE):
            raise SystemExit('!! %s 가 없습니다 — --offline 없이 한 번 돌리세요.' % CACHE)
        raw = json.load(io.open(CACHE, encoding='utf-8'))
    else:
        raw = fetch_verses()
    by_no = {}
    for v in raw:
        if not str(v.get('no', '')).isdigit():
            continue
        no = int(v['no'])
        if not 1 <= no <= WEEKS:
            continue
        text = ' '.join((v.get('text') or '').split())
        if not text:
            continue
        by_no[no] = {'no': no, 'ref': (v.get('refFull') or v.get('refShort') or '').strip(),
                     'text': text, 'hintText': v.get('hintText') or '', 'date': v.get('date') or ''}
    KST = datetime.timezone(datetime.timedelta(hours=9))
    for no, v in sorted(by_no.items()):
        try:
            d = datetime.datetime.fromisoformat(v['date'].replace('Z', '+00:00')).astimezone(KST).date()
            if abs((d - sunday(no)).days) > 7:
                print('  !! %d주 날짜가 셈한 주일과 %d일 어긋납니다(%s ↔ %s) — 주차가 맞는지 보세요.'
                      % (no, (d - sunday(no)).days, d, sunday(no)))
        except Exception:
            pass
    return by_no


# ── 서체 · PDF ──────────────────────────────────────────────────────────
def check_fonts():
    for f in ('fonts/NotoSerifKR-400.woff', 'fonts/NotoSerifKR-700.woff'):
        if not os.path.exists(f):
            raise SystemExit('!! %s 가 없습니다 — generate_classics.py 를 한 번 돌리면 받아 둡니다.' % f)


def to_pdf(html_path, pdf_path):
    chrome = next((c for c in CHROME_CANDS if c and os.path.exists(c)), None)
    if not chrome:
        raise SystemExit('!! 크롬(또는 엣지)을 못 찾았습니다.')
    if os.path.exists(pdf_path):
        os.remove(pdf_path)
    subprocess.run([chrome, '--headless', '--disable-gpu', '--no-pdf-header-footer',
                    '--print-to-pdf=' + os.path.abspath(pdf_path), '--virtual-time-budget=30000',
                    'file:///' + os.path.abspath(html_path).replace(os.sep, '/')], capture_output=True)
    for _ in range(20):                       # 막 생긴 큰 PDF 가 잠깐 안 보일 때가 있다(8월)
        if os.path.exists(pdf_path) and os.path.getsize(pdf_path) > 1000:
            return
        time.sleep(0.5)
    raise SystemExit('!! PDF 가 만들어지지 않았습니다 — %s' % pdf_path)


def qr_svg(url):
    import qrcode
    q = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, border=1)
    q.add_data(url)
    q.make(fit=True)
    m = q.get_matrix()
    n, d = len(m), []
    for y, row in enumerate(m):
        x = 0
        while x < n:
            if not row[x]:
                x += 1
                continue
            s = x
            while x < n and row[x]:
                x += 1
            d.append('M%d %dh%dv1h-%dz' % (s, y, x - s, x - s))
    return ('<svg viewBox="0 0 %d %d" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">'
            '<path d="%s" fill="#000"/></svg>' % (n, n, ''.join(d)))


# ── 모양 ────────────────────────────────────────────────────────────────
def css():
    tiers = ''.join(
        '.t%d .vt{font-size:%spt;line-height:%smm}.t%d .trace{font-size:%spt}\n' % (i, a, b, i, c)
        for i, (a, b, c, d) in enumerate(TIERS))
    return r'''
@font-face{font-family:'BookKR';src:url('fonts/NotoSerifKR-400.woff') format('woff');font-weight:400;font-display:block}
@font-face{font-family:'BookKRB';src:url('fonts/NotoSerifKR-700.woff') format('woff');font-weight:400;font-display:block}
@page{size:__PW__mm __PH__mm;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:'Malgun Gothic','맑은 고딕',sans-serif;color:__INK__;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{width:__PW__mm;height:__PH__mm;position:relative;overflow:hidden;page-break-after:always;break-after:page}
.body{position:absolute;top:__MT__mm;bottom:__MB__mm;display:flex;flex-direction:column}
.odd .body{left:__MI__mm;right:__MO__mm}
.even .body{left:__MO__mm;right:__MI__mm}
.foot{position:absolute;bottom:7.5mm;font-size:__FOOT__pt;line-height:1;color:#444;display:flex;justify-content:space-between}
.odd .foot{left:__MI__mm;right:__MO__mm}
.even .foot{left:__MO__mm;right:__MI__mm}
i.bx{display:inline-block;width:3.4mm;height:3.4mm;border:.3mm solid #222;vertical-align:-.4mm}
i.o{display:inline-block;width:.78em;height:.78em;border:.28mm solid #222;border-radius:50%;margin:0 .06em;vertical-align:-.06em}

/* 구절 쪽 */
.verse{flex:1 1 auto;display:flex;flex-direction:column;padding:3.2mm 0 2.2mm}
.verse+.verse{border-top:.35mm solid #222}
.vh{display:flex;align-items:baseline;gap:2.4mm;margin-bottom:2.6mm}
.wk{font-size:9pt;font-weight:700;border:.3mm solid #222;border-radius:1.2mm;padding:.5mm 2mm;line-height:1.2;white-space:nowrap}
.ref{font-family:'BookKRB',serif;font-size:12pt;line-height:1.2}   /* 말씀 단계 크기(13.5·12.5·11.5)와 겹치지 않게 — 검수가 크기로 가른다 */
.dt{margin-left:auto;font-size:8.5pt;color:#444;white-space:nowrap}
.vt{font-family:'BookKRB',serif;word-break:keep-all}
.lab{font-size:7.6pt;font-weight:700;letter-spacing:.3pt;color:#333;margin:2.6mm 0 0;line-height:1.2}
.lab small{font-weight:400;font-size:7.2pt;color:#555;margin-left:1.2mm}
.tw{position:relative}
/* --lh 쓰는 줄 높이 · --sh 줄이 높아진 만큼 글씨를 내려 밑줄과의 거리를 지킨다 */
.trace{position:relative;top:var(--sh,0mm);font-family:'BookKR',serif;color:__TRACE__;word-break:keep-all;line-height:var(--lh,10.5mm)}
.rules{position:absolute;left:0;right:0;top:0}
.rules div,.mem div{height:var(--lh,10.5mm);border-bottom:.25mm solid __RULE__}
.wait{font-size:9.5pt;color:#555;margin:2mm 0}
__TIERS__
/* 분기 외워 쓰기 */
.qt{display:flex;align-items:baseline;gap:3mm;border-bottom:.5mm solid #222;padding-bottom:1.8mm}
.qt b{font-family:'BookKRB',serif;font-weight:400;font-size:15pt}
.qt span{font-size:8.2pt;color:#444}
.qt em{margin-left:auto;font-style:normal;font-size:8.2pt;color:#444}
.qi{display:flex;flex-direction:column;padding-top:3.4mm;flex:1 1 auto}
.qh{display:flex;align-items:baseline;gap:2mm;line-height:1.25}
.qh .wk{font-size:8pt;padding:.3mm 1.6mm}
.qh .ref{font-size:10.5pt}
.qh .hint{font-family:'BookKR',serif;font-size:10.5pt;margin-left:2.5mm;white-space:nowrap}
.qh i.bx{margin-left:auto;flex:none}
.ql{flex:1 1 0;min-height:__QMIN__mm;max-height:__QMAX__mm;border-bottom:.25mm solid __RULE__}

/* 차례 */
.toc h2,.how h2,.note h2{font-family:'BookKRB',serif;font-weight:400;font-size:17pt;border-bottom:.5mm solid #222;padding-bottom:2mm}
.cols{flex:1;display:flex;gap:6mm;margin-top:1.5mm}
.col{flex:1;display:flex;flex-direction:column}
.qb{flex:1.25 1 0;display:flex;align-items:flex-end;justify-content:space-between;border-bottom:.35mm solid #222;font-size:8.2pt;padding-bottom:.7mm}
.qb b{font-size:9pt}
.tr{flex:1 1 0;display:flex;align-items:center;gap:1.6mm;font-size:8.6pt;border-bottom:.15mm solid #bbb;white-space:nowrap}
.tr b{width:7.4mm;text-align:right;font-weight:700;font-size:8pt}
.tr .r{font-family:'BookKR',serif;font-size:9.2pt}
.tr .pg{margin-left:auto;font-size:7.4pt;color:#555}
.tr i.bx{width:3mm;height:3mm;flex:none}

/* 쓰는 법 */
.how ol{list-style:none;margin-top:5mm}
.how li{display:flex;gap:3.2mm;padding:3.6mm 0;border-bottom:.15mm solid #bbb}
.how li .n{flex:none;width:7.4mm;height:7.4mm;border:.35mm solid #222;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:10pt}
.how li b{display:block;font-family:'BookKRB',serif;font-weight:400;font-size:12.5pt;margin-bottom:.8mm}
.how li p{font-size:9.6pt;line-height:1.65;word-break:keep-all}
.how .tip{margin-top:6mm;border:.3mm solid #222;padding:3.4mm 4mm;font-size:9.2pt;line-height:1.7;word-break:keep-all}

/* 줄 노트 */
.note .sub{font-size:9pt;color:#444;margin-top:2mm;line-height:1.5}
.nl{flex:1;display:flex;flex-direction:column;margin-top:1mm}
.nl div{flex:1 1 0;border-bottom:.25mm solid __RULE__}

/* 표지 · 뒷장 — 컬러 · 테두리 박스 없음 · 글자 크게 · 교회 마크(친구 12/25) */
.cover .in,.back .in{position:absolute;left:12mm;right:12mm;top:12mm;bottom:12mm;display:flex;flex-direction:column;align-items:center;text-align:center}
.orn{display:flex;align-items:center;gap:3mm}
.orn span{width:16mm;border-top:.5mm solid __GOLD__}
.orn i{width:2.6mm;height:2.6mm;background:__GOLD__;transform:rotate(45deg)}
.cv-logo{margin-top:9mm;height:17mm}
.cv-logo img{height:100%;display:block}
.cv-logo b{font-family:'BookKRB',serif;font-weight:400;font-size:22pt;color:__NAVY__}
.cv-year{margin-top:15mm;font-family:'BookKRB',serif;font-size:72pt;line-height:1;letter-spacing:2pt;color:__NAVY__}
.cv-main{margin-top:8mm;font-family:'BookKRB',serif;font-size:32pt;line-height:1.3;color:__NAVY__}
.cover .orn{margin:8mm 0}
.cv-sub{font-size:16pt;letter-spacing:.8pt;color:#222}
.cv-verse{margin-top:auto;font-family:'BookKR',serif;font-size:15pt;line-height:1.75;word-break:keep-all}
.cv-verse small{display:block;font-family:'Malgun Gothic',sans-serif;font-size:11.5pt;color:__GOLDD__;font-weight:700;margin-top:1.5mm}
.cv-name{margin-top:13mm;font-size:13pt;display:flex;align-items:flex-end;gap:3.5mm}
.cv-name span{display:inline-block;width:56mm;border-bottom:.35mm solid __NAVY__;height:7mm}
.cv-team{margin:10mm 0 6mm;font-size:12.5pt;letter-spacing:.6pt;color:__NAVY__;font-weight:700}
.bk-year{margin-top:11mm;font-size:14pt;letter-spacing:4pt;color:__GOLDD__;font-weight:700}
.bk-motto{margin-top:4mm;font-family:'BookKRB',serif;font-size:31pt;line-height:1.38;color:__NAVY__}
.back .orn{margin:6mm 0 7mm}
.bk-card{width:114mm;background:__TINT__;border-radius:5mm;padding:7mm 8mm 6.5mm;display:flex;flex-direction:column;align-items:center}
.bk-t{font-family:'BookKRB',serif;font-size:18pt;line-height:1.3;color:__NAVY__}
.bk-qr{margin-top:5mm;width:42mm;height:42mm;background:#fff;padding:2.5mm;border-radius:2.5mm}
.bk-qr svg{width:100%;height:100%;display:block}
.bk-p{margin-top:5mm;font-size:11pt;line-height:1.7;word-break:keep-all}
.bk-url{margin-top:2mm;font-size:12.5pt;letter-spacing:.3pt;color:__NAVY__;font-weight:700}
.bk-foot{margin-top:auto;margin-bottom:2mm;display:flex;flex-direction:column;align-items:center;gap:2.5mm}
.bk-foot img{height:11mm;display:block}
.bk-team{font-size:12pt;letter-spacing:1.2pt;color:__NAVY__;font-weight:700}
.bk-ver{position:absolute;right:0;bottom:0;font-size:8pt;color:#777}
'''.replace('__TIERS__', tiers).replace('__PW__', str(PW)).replace('__PH__', str(PH)) \
   .replace('__MT__', str(M_TOP)).replace('__MB__', str(M_BOTTOM)).replace('__MI__', str(M_IN)) \
   .replace('__MO__', str(M_OUT)).replace('__FOOT__', str(FOOT_PT)).replace('__INK__', INK) \
   .replace('__TRACE__', TRACE_GRAY).replace('__RULE__', RULE) \
   .replace('__TINT__', TINT).replace('__NAVY__', NAVY).replace('__GOLDD__', GOLD_D).replace('__GOLD__', GOLD) \
   .replace('__QMIN__', str(Q_LINE_MIN)).replace('__QMAX__', str(Q_LINE_MAX))


def page(pno, cls, body, foot=True, style=''):
    side = 'odd' if pno % 2 else 'even'
    f = ''
    if foot:
        a, b = (esc(FOOT_TEXT), str(pno)) if side == 'odd' else (str(pno), esc(FOOT_TEXT))
        f = '<div class="foot"><span>%s</span><span>%s</span></div>' % (a, b)
    st = ' style="%s"' % style if style else ''
    return '<div class="page %s %s" data-p="%d"%s><div class="body">%s</div>%s</div>' % (side, cls, pno, st, body, f)


def rules(n):
    return '<div></div>' * n


def verse_block(v, no, n_lines):
    d = sunday(no)
    head = ('<div class="vh"><span class="wk">%d주</span><span class="ref">%s</span>'
            '<span class="dt">%d/%d</span></div>') % (no, esc(v['ref']) if v else '', d.month, d.day)
    if not v:
        return ('<div class="verse">%s<div class="wait">(말씀이 올라오면 다시 뽑습니다)</div>'
                '<div class="mem">%s</div></div>') % (head, rules(4))
    return ('<div class="verse">%s<div class="vt">%s</div>'
            '<div class="lab">따라 쓰기<small>흐린 글씨 위에 덧씁니다</small></div>'
            '<div class="tw"><div class="rules">%s</div><div class="trace">%s</div></div>'
            '<div class="lab">외워 쓰기<small>위 말씀을 가리고 씁니다</small></div>'
            '<div class="mem">%s</div>'
            '</div>') % (head, esc(v['text']), rules(n_lines), esc(v['text']), rules(n_lines))


def verse_pages(V, L, tiers, LH):
    out = []
    for i in range(WEEKS // 2):
        pno, t = 4 + i, tiers[4 + i]
        a, b = 2 * i + 1, 2 * i + 2
        base = TIERS[t][3]
        lh = LH.get(pno, base)
        body = ''.join(verse_block(V.get(n), n, L.get((n, t), 2)) for n in (a, b))
        out.append(page(pno, 'vp t%d' % t, body, style='--lh:%.2fmm;--sh:%.2fmm' % (lh, (lh - base) / 2)))
    return out


def page_lines(V, L, tiers, pno):
    """그 구절 쪽의 쓰는 줄 수(따라 쓰기 + 외워 쓰기) — 남는 자리를 나눌 때 쓴다."""
    i, t = pno - 4, tiers[pno]
    return sum(2 * L[(n, t)] if n in V else 4 for n in (2 * i + 1, 2 * i + 2))


def quarter_split(nos, L):
    """13구절을 Q_PAGES 쪽에 차례대로 — 가장 무거운 쪽이 가장 가볍도록 끊는다."""
    w = lambda ns: sum(L.get((n, Q_TIER), 2) + 0.9 for n in ns)
    best, best_key = None, None

    def go(start, left, acc):
        nonlocal best, best_key
        if left == 1:
            parts = acc + [nos[start:]]
            if all(parts):
                ws = [w(x) for x in parts]
                key = (max(ws), max(ws) - min(ws))
                if best_key is None or key < best_key:
                    best, best_key = parts, key
            return
        for cut in range(start + 1, len(nos)):
            go(cut, left - 1, acc + [nos[start:cut]])

    go(0, Q_PAGES, [])
    return best


def quarter_pages(V, L):
    out = []
    for q in range(4):
        nos = list(range(13 * q + 1, 13 * q + 14))
        for j, part in enumerate(quarter_split(nos, L)):
            pno = quarter_page(q) + j
            items = []
            for n in part:
                v = V.get(n)
                k = L.get((n, Q_TIER), 2)
                items.append(
                    '<div class="qi" style="flex-grow:%d"><div class="qh"><span class="wk">%d주</span>'
                    '<span class="ref">%s</span><span class="hint">%s</span><i class="bx"></i></div>%s</div>'
                    % (k, n, esc(v['ref']) if v else '', hint_html(hint_of(v)) if v else '',
                       '<div class="ql"></div>' * k))
            head = ('<div class="qt"><b>%d분기 외워 쓰기</b><span>장절과 첫 낱말만 보고 써 봅니다</span>'
                    '<em>%d~%d주</em></div>') % (q + 1, part[0], part[-1])
            out.append(page(pno, 'qp', head + ''.join(items)))
    return out


def toc_page(V):
    cols = []
    for c in range(2):
        rows = []
        for q in (2 * c, 2 * c + 1):
            a = 13 * q + 1
            rows.append('<div class="qb"><b>%d분기 · %d~%d주</b><span>외워 쓰기 %d쪽</span></div>'
                        % (q + 1, a, a + 12, quarter_page(q)))
            for n in range(a, a + 13):
                v = V.get(n)
                rows.append('<div class="tr"><i class="bx"></i><b>%d주</b><span class="r">%s</span>'
                            '<span class="pg">%d</span></div>' % (n, esc(v['ref']) if v else '', verse_page(n)))
        cols.append('<div class="col">%s</div>' % ''.join(rows))
    return page(3, 'toc', '<h2>차례</h2><div class="cols">%s</div>' % ''.join(cols))


def how_page():
    steps = [
        ('읽기', '그 주의 말씀을 소리 내어 천천히 읽습니다.'),
        ('따라 쓰기', '흐린 글씨 위에 한 자 한 자 덧씁니다.'),
        ('외워 쓰기', '위 말씀을 손이나 종이로 가리고, 빈 줄에 외워서 씁니다. 막히면 가린 것을 잠깐 열어 봅니다.'),
        ('확인', '안 보고 끝까지 썼으면 차례(3쪽)에서 그 주의 네모에 표시합니다.'),
        ('분기마다', '13주를 마치면 책 뒤쪽 「외워 쓰기」(30쪽부터)로 갑니다. 장절과 첫 낱말만 보고 한 분기 말씀을 써 봅니다.'),
    ]
    li = ''.join('<li><span class="n">%d</span><div><b>%s</b><p>%s</p></div></li>' % (i + 1, esc(a), esc(b))
                 for i, (a, b) in enumerate(steps))
    tip = ('<div class="tip">한 쪽에 두 주, 펼치면 네 주의 말씀이 있습니다. '
           '○ 하나는 가려진 글자 하나입니다(예: 「주의 ○○○ ○」).</div>')
    return page(2, 'how', '<h2>쓰는 법</h2><ol>%s</ol>%s' % (li, tip))


def note_page(pno):
    head = ('<h2>마음에 남은 말씀</h2><div class="sub">올해 가장 마음에 남은 말씀을 안 보고 써 봅니다.</div>'
            if pno == PAGES - 2 else '')
    return page(pno, 'note', head + '<div class="nl">%s</div>' % rules(15 if pno == PAGES - 2 else 17))


ORN = '<div class="orn"><span></span><i></i><span></span></div>'


def cover_page(V):
    v1 = V.get(1)
    verse = ('<div class="cv-verse">%s<small>%s</small></div>' % (esc(v1['text']), esc(v1['ref']))) if v1 \
        else '<div class="cv-verse"></div>'
    logo = '<img src="%s" alt="">' % LOGO if LOGO else '<b>고척교회</b>'
    return ('<div class="page odd cover" data-p="1"><div class="in">'
            '<div class="cv-logo">%s</div><div class="cv-year">%d</div><div class="cv-main">%s</div>'
            '%s<div class="cv-sub">%s</div>%s'
            '<div class="cv-name">이름<span></span></div><div class="cv-team">%s</div>'
            '</div></div>') % (logo, YEAR, esc(TITLE_MAIN), ORN, esc(TITLE_SUB), verse, esc(TEAM))


def back_page():
    """뒷장 — 위에 올해 표어, 가운데 앱 안내 카드(QR), 아래 교회 마크. QR 은 읽히게 검정 그대로."""
    logo = '<img src="%s" alt="">' % LOGO if LOGO else ''
    team = esc(TEAM.replace('고척교회 ', '') if LOGO else TEAM)       # 마크에 「고척교회」가 있다
    return ('<div class="page even back" data-p="%d"><div class="in">'
            '<div class="bk-year">%d</div><div class="bk-motto">%s</div>%s'
            '<div class="bk-card"><div class="bk-t">고척교회 성경말씀 암송</div>'
            '<div class="bk-qr">%s</div>'
            '<div class="bk-p">이번 주 말씀을 휴대폰에서 날마다 외울 수 있습니다.<br>'
            '카메라로 QR 을 비추면 설치 안내가 열립니다.</div>'
            '<div class="bk-url">%s</div></div>'
            '<div class="bk-foot">%s<div class="bk-team">%s</div></div>'
            '<div class="bk-ver">%s</div>'
            '</div></div>') % (PAGES, YEAR, MOTTO_HTML, ORN, qr_svg(INSTALL_URL),
                               esc(INSTALL_URL.replace('https://', '').rstrip('/')), logo, team, esc(BOOK_VER))


def wrap(pages):
    return ('<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>%s</title><style>%s</style>'
            '</head><body>%s</body></html>') % (esc(OUT), css(), ''.join(pages))


def build(V, L, tiers, LH):
    pages = [cover_page(V), how_page(), toc_page(V)]
    pages += verse_pages(V, L, tiers, LH)
    pages += quarter_pages(V, L)
    pages += [note_page(PAGES - 2), note_page(PAGES - 1), back_page()]
    assert len(pages) == PAGES
    return wrap(pages)


# ── 재기 ────────────────────────────────────────────────────────────────
def rgb_int(hexs):
    return int(hexs.lstrip('#'), 16)


def spans_of(pg):
    out = []
    for b in pg.get_text('dict')['blocks']:
        for ln in b.get('lines', []):
            for s in ln['spans']:
                if s['text'].strip():
                    out.append(s)
    return out


def mm(pt):
    return pt * 25.4 / 72


def trace_lines(pg):
    """그 쪽에 따라 쓰기 글씨가 몇 줄로 찍혔나 — 줄의 위쪽 좌표를 모아 센다."""
    ys = sorted(round(mm(s['bbox'][1]), 0) for s in spans_of(pg) if s['color'] == rgb_int(TRACE_GRAY))
    n, last = 0, None
    for y in ys:
        if last is None or y - last > 3:
            n += 1
        last = y
    return n


def measure_lines(V):
    """구절마다 · 단계마다 따라 쓰기 줄 수를 브라우저에 물어본다(한 쪽에 구절 하나)."""
    import fitz
    keys, pages = [], []
    for no in sorted(V):
        for t in range(len(TIERS)):
            keys.append((no, t))
            pages.append(page(4, 'vp t%d' % t,
                              '<div class="verse"><div class="tw"><div class="trace">%s</div></div></div>'
                              % esc(V[no]['text']), foot=False))
    io.open('_review_measure.html', 'w', encoding='utf-8').write(wrap(pages))
    to_pdf('_review_measure.html', '_review_measure.pdf')
    doc = fitz.open('_review_measure.pdf')
    if len(doc) != len(keys):
        raise SystemExit('!! 재는 쪽 수가 다릅니다(%d ≠ %d).' % (len(doc), len(keys)))
    L = {k: trace_lines(doc[i]) for i, k in enumerate(keys)}
    doc.close()
    for f in ('_review_measure.html', '_review_measure.pdf'):
        os.remove(f)
    if min(L.values()) < 1:
        raise SystemExit('!! 따라 쓰기 줄을 못 잰 구절이 있습니다 — 글씨 색(--gray)을 보세요.')
    return L


def content_bottom(pg):
    """본문에서 가장 아래에 찍힌 것의 위치(mm). 꼬리말 글자와 쪽 바탕은 뺀다."""
    low = 0.0
    for sp in spans_of(pg):
        if mm(sp['bbox'][1]) >= Y_LIMIT and abs(sp['size'] - FOOT_PT) < 0.3:
            continue                                         # 꼬리말
        # 글자 상자는 줄 높이 여유를 품는다 — 글자 밑(기준선 근처)으로 본다
        low = max(low, mm(sp['origin'][1]) + 0.6)
    for d in pg.get_drawings():
        if mm(d['rect'].height) > PH - 5:                    # 쪽 바탕(브라우저가 깔 때가 있다)
            continue
        low = max(low, mm(d['rect'].y1) - 0.3)
    return low


def overflow_mm(pg):
    """본문 끝(Y_LIMIT)을 넘은 깊이(mm). 0 이면 안 넘쳤다."""
    return max(content_bottom(pg) - Y_LIMIT, 0.0)


# ── 중철 배치 ───────────────────────────────────────────────────────────
def impose(src_pdf, dst_pdf):
    """A5 순서판 → A4 가로 중철 배치판. 한 장의 앞면은 (끝쪽 | 첫쪽), 뒷면은 (둘째쪽 | 끝에서 둘째쪽)."""
    from pypdf import PdfReader, PdfWriter, PageObject, Transformation
    rd = PdfReader(src_pdf)
    n = len(rd.pages)
    if n % 4:
        raise SystemExit('!! %d쪽은 4의 배수가 아니라 중철로 접을 수 없습니다.' % n)
    W5, H5 = 148 * 72 / 25.4, 210 * 72 / 25.4
    W4, H4 = 297 * 72 / 25.4, 210 * 72 / 25.4
    gap = (W4 - 2 * W5) / 2
    wr = PdfWriter()
    for i in range(n // 4):
        for left, right in ((n - 2 * i, 1 + 2 * i), (2 + 2 * i, n - 1 - 2 * i)):
            sheet = PageObject.create_blank_page(width=W4, height=H4)
            for pg, x in ((left, gap), (right, gap + W5)):
                sheet.merge_transformed_page(rd.pages[pg - 1], Transformation().translate(tx=x, ty=0))
            wr.add_page(sheet)
    with open(dst_pdf, 'wb') as f:
        wr.write(f)


def split_cover(imposed, cover_pdf, inner_pdf):
    """중철판을 표지 한 장(앞뒤 2면 · 컬러로 찍는다)과 속지(흑백)로 가른다. 포개는 차례는 그대로."""
    from pypdf import PdfReader, PdfWriter
    rd = PdfReader(imposed)
    for path, faces in ((cover_pdf, range(0, 2)), (inner_pdf, range(2, len(rd.pages)))):
        wr = PdfWriter()
        for i in faces:
            wr.add_page(rd.pages[i])
        with open(path, 'wb') as f:
            wr.write(f)


# ── 검수 ────────────────────────────────────────────────────────────────
def verify(V, L, tiers, pdf, imposed):
    import fitz
    bad = []
    doc = fitz.open(pdf)
    if len(doc) != PAGES:
        bad.append('쪽수가 %d 이 아닙니다(%d)' % (PAGES, len(doc)))
    for i in range(1, min(len(doc), PAGES - 1)):             # 표지와 뒷장 사이
        o = overflow_mm(doc[i])
        if o > 0:
            bad.append('%d쪽이 %.1fmm 넘칩니다' % (i + 1, o))
    for i in range(WEEKS // 2):
        pno = 4 + i
        if pno > len(doc):
            break
        t = tiers[pno]
        pg, nos = doc[pno - 1], [n for n in (2 * i + 1, 2 * i + 2) if n in V]
        want = ''.join(squash(V[n]['text']) for n in nos)
        sp = sorted(spans_of(pg), key=lambda s: (round(s['bbox'][1], 0), s['bbox'][0]))
        got_text = ''.join(squash(s['text']) for s in sp
                           if s['color'] == rgb_int(INK) and abs(s['size'] - TIERS[t][0]) < 0.3)
        got_trace = ''.join(squash(s['text']) for s in sp if s['color'] == rgb_int(TRACE_GRAY))
        if got_text != want:
            bad.append('%d쪽 말씀이 원문과 다릅니다' % pno)
        if got_trace != want:
            bad.append('%d쪽 따라 쓰기 글씨가 원문과 다릅니다' % pno)
        if trace_lines(pg) != sum(L[(n, t)] for n in nos):
            bad.append('%d쪽 따라 쓰기 줄 수(%d)가 그린 빈 줄 수(%d)와 다릅니다'
                       % (pno, trace_lines(pg), sum(L[(n, t)] for n in nos)))
    # 중철 순서 — 첫 면 (끝쪽 | 1), 둘째 면 (2 | 끝에서 둘째), 마지막 면은 가운데 펼침
    imp = fitz.open(imposed)
    if len(doc) != PAGES:
        pass
    elif len(imp) != PAGES // 2:
        bad.append('중철판이 %d면이 아닙니다(%d)' % (PAGES // 2, len(imp)))
    else:
        half = imp[0].rect.width / 2
        for face, (lp, rp) in ((0, (PAGES, 1)), (1, (2, PAGES - 1)),
                               (PAGES // 2 - 1, (PAGES // 2, PAGES // 2 + 1))):
            r = imp[face].rect
            for p, clip in ((lp, fitz.Rect(0, 0, half, r.height)), (rp, fitz.Rect(half, 0, r.width, r.height))):
                if squash(imp[face].get_text(clip=clip)) != squash(doc[p - 1].get_text()):
                    bad.append('중철판 %d면의 %d쪽 자리가 다릅니다' % (face + 1, p))
    imp.close()
    doc.close()
    return bad


# ── 차례대로 ────────────────────────────────────────────────────────────
def main():
    selftest()
    check_fonts()
    V = load_verses()
    missing = [n for n in range(1, WEEKS + 1) if n not in V]
    print('  구절 %d개%s' % (len(V), (' · 아직 없는 주: %s' % missing) if missing else ''))
    made = [n for n in sorted(V) if not re.sub(r'[ㅇo○〇◯O\s]', '', V[n]['hintText'] or '') and
            not (V[n]['hintText'] or '').strip()]
    if made:
        print('  힌트를 여기서 만든 주: %s' % made)

    L = measure_lines(V)
    import fitz
    tiers = {p: 0 for p in range(4, 30)}
    html_path, pdf_path = OUT + '.html', OUT + '.pdf'
    LH = {}
    for _ in range(len(TIERS)):
        io.open(html_path, 'w', encoding='utf-8').write(build(V, L, tiers, LH))
        to_pdf(html_path, pdf_path)
        doc = fitz.open(pdf_path)
        over = [p for p in range(4, 30) if overflow_mm(doc[p - 1]) > 0]
        doc.close()
        bump = [p for p in over if tiers[p] < len(TIERS) - 1]
        if not bump:
            break
        for p in bump:
            tiers[p] += 1

    # 남는 자리를 쓰는 줄 높이로 돌린다. 두 칸이 남는 자리를 반씩 나눠 가지므로(flex 1:1)
    #   아래 칸 끝에서 본문 끝까지 = 남는 자리의 절반 + 칸 아래 여백(2.2mm).
    doc = fitz.open(pdf_path)
    extra = {}
    for p in range(4, 30):
        free = 2 * (Y_LIMIT - content_bottom(doc[p - 1]) - 2.2)
        extra[p] = max(free, 0.0) * 0.94 / page_lines(V, L, tiers, p)
    doc.close()
    for _ in range(5):
        LH = {p: min(TIERS[tiers[p]][3] + extra[p], LINE_CAP) for p in extra}
        io.open(html_path, 'w', encoding='utf-8').write(build(V, L, tiers, LH))
        to_pdf(html_path, pdf_path)
        doc = fitz.open(pdf_path)
        over = [p for p in extra if overflow_mm(doc[p - 1]) > 0]
        doc.close()
        if not over:
            break
        for p in over:                                       # 넘치면 그 쪽만 덜 늘린다
            extra[p] *= 0.7
    lows = sorted(LH.values())
    print('  쓰는 줄 높이: 가장 낮은 쪽 %.1fmm · 가운데 %.1fmm · 가장 높은 쪽 %.1fmm'
          % (lows[0], lows[len(lows) // 2], lows[-1]))
    small = {p: t for p, t in tiers.items() if t}
    if small:
        print('  글씨를 줄인 쪽(쪽: 단계): %s' % small)

    imposed = OUT + '_중철A4.pdf'
    impose(pdf_path, imposed)
    cover_pdf, inner_pdf = OUT + '_중철A4_표지(컬러).pdf', OUT + '_중철A4_속지(흑백).pdf'
    split_cover(imposed, cover_pdf, inner_pdf)
    bad = verify(V, L, tiers, pdf_path, imposed)
    print('  만든 것: %s(쪽 순서) · %s(한꺼번에)' % (pdf_path, imposed))
    print('          %s(1장) · %s(%d장)' % (cover_pdf, inner_pdf, PAGES // 4 - 1))
    if missing:
        print('  !! %d주가 아직 없습니다 — 말씀이 올라오면 다시 돌리세요.' % missing[0])
    if bad:
        print('  !! 검수에서 걸린 것 %d건' % len(bad))
        for b in bad:
            print('     - ' + b)
        sys.exit(1)
    print('  검수 통과 — %d쪽 · 넘침 0 · 본문 원문과 같음 · 줄 수 같음 · 중철 순서 맞음' % PAGES)
    print('  인쇄: 표지(컬러) 1장 + 속지(흑백) %d장을 A4 · 실제 크기 · 양면 「짧은 쪽으로 넘김」으로 찍어,'
          ' 표지를 맨 바깥에 두고 포개 반 접습니다.' % (PAGES // 4 - 1))


if __name__ == '__main__':
    main()
