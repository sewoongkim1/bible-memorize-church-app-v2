# -*- coding: utf-8 -*-
"""2026 말씀 암송 복습 수첩 — A5 40쪽 · 흑백 · 가정 프린터 중철.

    cd 자료/booklet
    PYTHONIOENCODING=utf-8 python generate_review.py            # 운영에서 구절을 읽어 만든다
    PYTHONIOENCODING=utf-8 python generate_review.py --offline  # 지난번에 받은 것으로
    PYTHONIOENCODING=utf-8 python generate_review.py --gray 8c8c8c   # 따라 쓰기 글씨를 더 진하게

설계: docs/superpowers/specs/2026-12-25-verse-review-booklet-design.md

쪽 배치(40쪽 = A4 10장)
    1 표지 · 2 쓰는 법 · 3 차례 · 4~29 52주 말씀(한 쪽 2구절) ·
    30~37 분기별 외워 쓰기(분기마다 펼침면) · 38~39 마음에 남은 말씀 · 40 뒷장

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
TITLE_TOP = '고척교회 성경말씀 암송'
TITLE_MAIN = '성경말씀 암송 52주'
TITLE_SUB = '따라 쓰고 외워 쓰는 복습 수첩'      # 임시 제목(친구가 바꾸면 이 세 줄만)
TEAM = '고척교회 제자양육부 신앙운동팀'
BOOK_VER = 'V1.0'
INSTALL_URL = 'https://gocheok.onlybible.kr/install/'
OUT = '말씀암송_복습수첩_%d_A5' % YEAR
CACHE = '_review_verses.cache'             # .json 이 아니라야 .gitignore 에 걸린다
FOOT_TEXT = '%d 말씀 암송 복습 수첩' % YEAR


def arg_val(flag, default=None):
    if flag in sys.argv:
        i = sys.argv.index(flag)
        if i + 1 < len(sys.argv):
            return sys.argv[i + 1]
    return default


OFFLINE = '--offline' in sys.argv
TRACE_GRAY = '#' + arg_val('--gray', 'a6a6a6').lstrip('#').lower()   # 따라 쓰기 글씨 농도
INK = '#111111'
RULE = '#8f8f8f'

# 쪽 치수(mm)
PW, PH = 148, 210
M_TOP, M_BOTTOM, M_IN, M_OUT = 13, 15, 15, 11       # 본문 폭 122
Y_LIMIT = PH - M_BOTTOM                             # 본문이 내려갈 수 있는 끝
FOOT_PT = 7.5

# 구절 쪽의 단계 — 넘치는 쪽만 한 단계씩 줄인다. (말씀 pt, 말씀 줄 mm, 따라 쓰기 pt, 쓰는 줄 mm)
TIERS = [(13.5, 6.8, 19.0, 10.5), (12.5, 6.3, 17.0, 9.5), (11.5, 5.8, 15.0, 8.5)]
Q_TIER = 1                                           # 분기 시험지의 빈 줄 수는 이 단계의 줄 수(2 는 24자에 한 줄 — 손글씨로 빠듯했다)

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
    assert [quarter_page(q) for q in range(4)] == [30, 32, 34, 36]


def verse_page(no):
    return 4 + (no - 1) // 2


def quarter_page(q):
    return 30 + 2 * q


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
        '.t%d .vt{font-size:%spt;line-height:%smm}'
        '.t%d .trace{font-size:%spt;line-height:%smm}'
        '.t%d .rules div,.t%d .mem div{height:%smm}\n' % (i, a, b, i, c, d, i, i, d)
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
.trace{position:relative;font-family:'BookKR',serif;color:__TRACE__;word-break:keep-all}
.rules{position:absolute;left:0;right:0;top:0}
.rules div,.mem div{border-bottom:.25mm solid __RULE__}
.chk{margin-top:2.4mm;text-align:right;font-size:7.6pt;color:#333;line-height:1.2}
.chk i.bx{margin-left:1.6mm}
.wait{font-size:9.5pt;color:#555;margin:2mm 0}
__TIERS__
/* 분기 외워 쓰기 */
.qt{display:flex;align-items:baseline;gap:3mm;border-bottom:.5mm solid #222;padding-bottom:1.8mm}
.qt b{font-family:'BookKRB',serif;font-weight:400;font-size:15pt}
.qt span{font-size:8.2pt;color:#444}
.qt em{margin-left:auto;font-style:normal;font-size:8.2pt;color:#444}
.qi{display:flex;flex-direction:column;padding-top:2.6mm;flex:1 1 auto}
.qh{display:flex;align-items:baseline;gap:2mm;line-height:1.25}
.qh .wk{font-size:8pt;padding:.3mm 1.6mm}
.qh .ref{font-size:10.5pt}
.qh .hint{font-family:'BookKR',serif;font-size:10.5pt;margin-left:2.5mm;white-space:nowrap}
.qh i.bx{margin-left:auto;flex:none}
.ql{flex:1 1 0;min-height:7.4mm;max-height:10.5mm;border-bottom:.25mm solid __RULE__}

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

/* 표지 · 뒷장 */
.cover .frame,.back .frame{position:absolute;left:10mm;right:10mm;top:10mm;bottom:10mm;border:.6mm solid #111;padding:1.2mm}
.cover .in,.back .in{width:100%;height:100%;border:.2mm solid #111;display:flex;flex-direction:column;align-items:center;text-align:center;padding:0 9mm}
.cv-top{margin-top:19mm;font-size:10pt;letter-spacing:3.2pt}
.cv-year{margin-top:15mm;font-family:'BookKRB',serif;font-size:50pt;line-height:1;letter-spacing:2pt}
.cv-main{margin-top:7mm;font-family:'BookKRB',serif;font-size:23pt;line-height:1.3}
.cv-rule{width:22mm;border-top:.5mm solid #111;margin:7mm 0}
.cv-sub{font-size:12pt;letter-spacing:.8pt}
.cv-verse{margin-top:auto;font-family:'BookKR',serif;font-size:11.5pt;line-height:1.8;word-break:keep-all}
.cv-verse small{display:block;font-family:'Malgun Gothic',sans-serif;font-size:8.6pt;color:#333;margin-top:1mm}
.cv-name{margin-top:15mm;font-size:10pt;display:flex;align-items:flex-end;gap:3mm}
.cv-name span{display:inline-block;width:46mm;border-bottom:.3mm solid #111;height:6mm}
.cv-team{margin:9mm 0 11mm;font-size:9.4pt;letter-spacing:.6pt}
.bk-t{margin-top:38mm;font-family:'BookKRB',serif;font-size:16pt;line-height:1.5}
.bk-p{margin-top:5mm;font-size:9.6pt;line-height:1.75;word-break:keep-all}
.bk-qr{margin-top:11mm;width:38mm;height:38mm}
.bk-qr svg{width:100%;height:100%;display:block}
.bk-url{margin-top:3mm;font-size:8.6pt;letter-spacing:.3pt}
.bk-team{margin-top:auto;margin-bottom:9mm;align-self:flex-end;font-size:7.8pt;color:#333}
'''.replace('__TIERS__', tiers).replace('__PW__', str(PW)).replace('__PH__', str(PH)) \
   .replace('__MT__', str(M_TOP)).replace('__MB__', str(M_BOTTOM)).replace('__MI__', str(M_IN)) \
   .replace('__MO__', str(M_OUT)).replace('__FOOT__', str(FOOT_PT)).replace('__INK__', INK) \
   .replace('__TRACE__', TRACE_GRAY).replace('__RULE__', RULE)


def page(pno, cls, body, foot=True):
    side = 'odd' if pno % 2 else 'even'
    f = ''
    if foot:
        a, b = (esc(FOOT_TEXT), str(pno)) if side == 'odd' else (str(pno), esc(FOOT_TEXT))
        f = '<div class="foot"><span>%s</span><span>%s</span></div>' % (a, b)
    return '<div class="page %s %s" data-p="%d"><div class="body">%s</div>%s</div>' % (side, cls, pno, body, f)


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
            '<div class="chk">외워 쓴 날<i class="bx"></i><i class="bx"></i><i class="bx"></i></div>'
            '</div>') % (head, esc(v['text']), rules(n_lines), esc(v['text']), rules(n_lines))


def verse_pages(V, L, tiers):
    out = []
    for i in range(WEEKS // 2):
        pno, t = 4 + i, tiers[4 + i]
        a, b = 2 * i + 1, 2 * i + 2
        body = ''.join(verse_block(V.get(n), n, L.get((n, t), 2)) for n in (a, b))
        out.append(page(pno, 'vp t%d' % t, body))
    return out


def quarter_split(nos, L):
    """13구절을 두 쪽에 — 7·6 과 6·7 가운데 줄 수가 고른 쪽."""
    w = lambda ns: sum(L.get((n, Q_TIER), 2) + 0.8 for n in ns)
    k = min((7, 6), key=lambda k: abs(w(nos[:k]) - w(nos[k:])))
    return nos[:k], nos[k:]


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
        ('확인', '안 보고 끝까지 쓴 날, 「외워 쓴 날」 네모 하나에 표시합니다. 차례(3쪽)의 네모는 그 말씀을 다 외웠을 때 표시합니다.'),
        ('분기마다', '13주를 마치면 책 뒤쪽 「외워 쓰기」(30쪽부터)로 갑니다. 장절과 첫 낱말만 보고 한 분기 말씀을 써 봅니다.'),
    ]
    li = ''.join('<li><span class="n">%d</span><div><b>%s</b><p>%s</p></div></li>' % (i + 1, esc(a), esc(b))
                 for i, (a, b) in enumerate(steps))
    tip = ('<div class="tip">한 쪽에 두 주, 펼치면 네 주의 말씀이 있습니다. '
           '○ 하나는 가려진 글자 하나입니다(예: 「주의 ○○○ ○」).</div>')
    return page(2, 'how', '<h2>쓰는 법</h2><ol>%s</ol>%s' % (li, tip))


def note_page(pno):
    head = ('<h2>마음에 남은 말씀</h2><div class="sub">올해 가장 마음에 남은 말씀을 안 보고 써 봅니다.</div>'
            if pno == 38 else '')
    return page(pno, 'note', head + '<div class="nl">%s</div>' % rules(17 if pno == 38 else 19))


def cover_page(V):
    v1 = V.get(1)
    verse = ('<div class="cv-verse">%s<small>%s</small></div>' % (esc(v1['text']), esc(v1['ref']))) if v1 \
        else '<div class="cv-verse"></div>'
    return ('<div class="page odd cover" data-p="1"><div class="frame"><div class="in">'
            '<div class="cv-top">%s</div><div class="cv-year">%d</div><div class="cv-main">%s</div>'
            '<div class="cv-rule"></div><div class="cv-sub">%s</div>%s'
            '<div class="cv-name">이름<span></span></div><div class="cv-team">%s</div>'
            '</div></div></div>') % (esc(TITLE_TOP), YEAR, esc(TITLE_MAIN), esc(TITLE_SUB), verse, esc(TEAM))


def back_page():
    return ('<div class="page even back" data-p="40"><div class="frame"><div class="in">'
            '<div class="bk-t">고척교회 성경말씀 암송</div>'
            '<div class="bk-p">이번 주 말씀을 휴대폰에서 날마다 외울 수 있습니다.<br>'
            '카메라로 QR 을 비추면 설치 안내가 열립니다.</div>'
            '<div class="bk-qr">%s</div><div class="bk-url">%s</div>'
            '<div class="bk-team">제자양육부 신앙운동팀 %s</div>'
            '</div></div></div>') % (qr_svg(INSTALL_URL), esc(INSTALL_URL.replace('https://', '').rstrip('/')),
                                     esc(BOOK_VER))


def wrap(pages):
    return ('<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>%s</title><style>%s</style>'
            '</head><body>%s</body></html>') % (esc(OUT), css(), ''.join(pages))


def build(V, L, tiers):
    pages = [cover_page(V), how_page(), toc_page(V)]
    pages += verse_pages(V, L, tiers)
    pages += quarter_pages(V, L)
    pages += [note_page(38), note_page(39), back_page()]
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


def overflow_mm(pg):
    """본문 끝(Y_LIMIT)을 넘은 깊이(mm). 꼬리말 글자는 뺀다. 0 이면 안 넘쳤다."""
    worst = 0.0
    for s in spans_of(pg):
        y0, y1 = mm(s['bbox'][1]), mm(s['bbox'][3])
        if y0 >= Y_LIMIT and abs(s['size'] - FOOT_PT) < 0.3:
            continue                                         # 꼬리말
        # 글자 상자는 줄 높이 여유를 품는다 — 글자 밑(기준선 근처)으로 본다
        worst = max(worst, mm(s['origin'][1]) + 0.6 - Y_LIMIT)
    for d in pg.get_drawings():
        if mm(d['rect'].height) > PH - 5:                    # 쪽 바탕(브라우저가 깔 때가 있다)
            continue
        worst = max(worst, mm(d['rect'].y1) - Y_LIMIT - 0.3)
    return max(worst, 0.0)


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


# ── 검수 ────────────────────────────────────────────────────────────────
def verify(V, L, tiers, pdf, imposed):
    import fitz
    bad = []
    doc = fitz.open(pdf)
    if len(doc) != 40:
        bad.append('쪽수가 40 이 아닙니다(%d)' % len(doc))
    for i in range(1, min(len(doc), 39)):                    # 2~39쪽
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
    # 중철 순서 — 첫 면 (40 | 1), 둘째 면 (2 | 39)
    imp = fitz.open(imposed)
    if len(imp) != 20:
        bad.append('중철판이 20면이 아닙니다(%d)' % len(imp))
    else:
        half = imp[0].rect.width / 2
        for face, (lp, rp) in ((0, (40, 1)), (1, (2, 39)), (19, (20, 21))):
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
    for _ in range(len(TIERS)):
        io.open(html_path, 'w', encoding='utf-8').write(build(V, L, tiers))
        to_pdf(html_path, pdf_path)
        doc = fitz.open(pdf_path)
        over = [p for p in range(4, 30) if p <= len(doc) and overflow_mm(doc[p - 1]) > 0]
        doc.close()
        bump = [p for p in over if tiers[p] < len(TIERS) - 1]
        if not bump:
            break
        for p in bump:
            tiers[p] += 1
    small = {p: t for p, t in tiers.items() if t}
    if small:
        print('  글씨를 줄인 쪽(쪽: 단계): %s' % small)

    imposed = OUT + '_중철A4.pdf'
    impose(pdf_path, imposed)
    bad = verify(V, L, tiers, pdf_path, imposed)
    print('  만든 것: %s · %s' % (pdf_path, imposed))
    if missing:
        print('  !! %d주가 아직 없습니다 — 말씀이 올라오면 다시 돌리세요.' % missing[0])
    if bad:
        print('  !! 검수에서 걸린 것 %d건' % len(bad))
        for b in bad:
            print('     - ' + b)
        sys.exit(1)
    print('  검수 통과 — 40쪽 · 넘침 0 · 본문 원문과 같음 · 줄 수 같음 · 중철 순서 맞음')
    print('  인쇄: 중철A4 판을 A4 · 실제 크기 · 양면 「짧은 쪽으로 넘김」으로 찍어 반 접습니다(10장).')


if __name__ == '__main__':
    main()
