# -*- coding: utf-8 -*-
"""소책자의 앞뒤 쪽 — 표지 · 속표지(앞) / 완주·묵상 쪽 · 뒷표지(뒤). (2026-12-17 친구 「첫장과 마지막 장」 · 12-17 다시 깔끔하게)

⚠️ 본문 쪽(render · dictation 이 만든 .page)은 건드리지 않는다 — 여기서 만든 쪽을 booklet.booklet_html 이 본문 앞뒤에 붙이거나
   표지 · 뒷장만 따로 PDF 로 뽑을 뿐이다. A4 세로(210×297mm) 한 쪽이 `<div class="page">` 하나(크기를 쪽마다 박아 둔다 — 인쇄본이 가로여도 맞다).
⚠️ 이름은 넣지 않는다(친구) — 표지는 큰 동그라미 셋(손으로 쓴다) · 속표지 · 완주 쪽은 빈 줄이다.
   글자 서체는 bible-note/fonts/ 의 NotoSansKR · NotoSerifKR(인쇄본 옆에 함께 복사된다) — 못 찾으면 기기 기본 글꼴.
   로고(img/church-logo.png)는 위 마크 + 아래 글씨를 갈라 「마크 + 오른쪽 글씨」 가로꼴로 다시 놓는다(Pillow 가 없으면 세로 로고 그대로).
   뒷장은 둘 중 하나 — 'church'(교회 마크 + 시편 119편 말씀) · 'app'(성경암송 앱 알림 + QR · qrcode 가 없으면 주소만).
"""
import base64
import html
import io
import os

HERE = os.path.dirname(os.path.abspath(__file__))
LOGO = os.path.join(HERE, '..', 'img', 'church-logo.png')
CHURCH = '고척교회'
TEAM = '제자양육부'
APP_NAME = '고척교회 성경말씀 암송'
APP_URL = 'https://gocheok.onlybible.kr/'
APP_SHOW = 'gocheok.onlybible.kr'
COVER_VERSE = ('지혜 있는', ('궁창의 빛과 같이 빛날 것이요', '많은 사람을 옳은 데로 돌아오게 한 자는', '별과 같이 영원토록 빛나리라'),
               '다니엘 12장 3절')
# 뒷장 「교회 마크 + 말씀」 — 시편 119편 가운데(개역개정) · 번호 → (말씀, 위치)
BACK_VERSES = {
    '105': ('주의 말씀은 내 발에 등이요 내 길에 빛이니이다', '시편 119편 105절'),
    '11': ('내가 주께 범죄하지 아니하려 하여 주의 말씀을 내 마음에 두었나이다', '시편 119편 11절'),
    '103': ('주의 말씀의 맛이 내게 어찌 그리 단지요 내 입에 꿀보다 더 다니이다', '시편 119편 103절'),
    '130': ('주의 말씀을 열면 빛이 비치어 우둔한 사람들을 깨닫게 하나이다', '시편 119편 130절'),
}
BACK_STYLES = ('church', 'app')
INK = '#1a1a1a'
SOFT = '#6b6b6b'
NAVY = '#0b3a82'
SANS = "font-family:'CVS','Noto Sans KR','Malgun Gothic',sans-serif;"
SERIF = "font-family:'CVK','Noto Serif KR','Batang',serif;"
FACES = ("<style>@font-face{font-family:'CVS';font-weight:400;src:url('fonts/NotoSansKR-400.woff') format('woff');}"
         "@font-face{font-family:'CVS';font-weight:700;src:url('fonts/NotoSansKR-700.woff') format('woff');}"
         "@font-face{font-family:'CVK';font-weight:400;src:url('fonts/NotoSerifKR-400.woff') format('woff');}"
         "@font-face{font-family:'CVK';font-weight:700;src:url('fonts/NotoSerifKR-700.woff') format('woff');}</style>")
_cache = {}


def esc(s):
    return html.escape(str(s), quote=True)


def _data_uri(png_bytes):
    return 'data:image/png;base64,' + base64.b64encode(png_bytes).decode('ascii')


def logo_src():
    """가로 로고(마크 + 오른쪽 글씨) PNG data URI → (src, 가로÷세로). 만들지 못하면 세로 로고 그대로."""
    if 'logo' in _cache:
        return _cache['logo']
    res = ('', 1.0)
    try:
        with open(LOGO, 'rb') as f:
            raw = f.read()
        res = (_data_uri(raw), 477 / 605.0)          # 못 가르면 세로 로고
        from PIL import Image
        im = Image.open(io.BytesIO(raw)).convert('RGBA')
        w, h = im.size
        cut = int(h * 0.82)                           # 위 마크 · 아래 「고척교회」 글씨 사이의 빈 띠
        mark = im.crop((0, 0, w, cut))
        mark = mark.crop(mark.getchannel('A').getbbox())
        text = im.crop((0, cut, w, h))
        text = text.crop(text.getchannel('A').getbbox())
        th = int(mark.height * 0.36)                  # 글씨 높이 = 마크의 36%
        text = text.resize((max(1, int(text.width * th / text.height)), th), Image.LANCZOS)
        gap = int(mark.height * 0.12)
        canvas = Image.new('RGBA', (mark.width + gap + text.width, mark.height), (255, 255, 255, 0))
        canvas.paste(mark, (0, 0))
        canvas.paste(text, (mark.width + gap, (mark.height - th) // 2))
        buf = io.BytesIO()
        canvas.save(buf, 'PNG')
        res = (_data_uri(buf.getvalue()), canvas.width / float(canvas.height))
    except Exception:       # 로고가 없거나 Pillow 가 없어도 만들기는 이어 간다
        pass
    _cache['logo'] = res
    return res


def qr_src():
    """앱 주소 QR PNG data URI — qrcode 가 없으면 ''(주소 글씨만)."""
    if 'qr' not in _cache:
        src = ''
        try:
            import qrcode
            buf = io.BytesIO()
            qrcode.make(APP_URL, box_size=10, border=1).save(buf, 'PNG')
            src = _data_uri(buf.getvalue())
        except Exception:
            pass
        _cache['qr'] = src
    return _cache['qr']


def _logo(height_mm, style=''):
    src, ratio = logo_src()
    if not src:
        return '<div style="%s font-size:20pt; %s">%s</div>' % (SANS + 'font-weight:700;', style, esc(CHURCH))
    return '<img src="%s" alt="%s" style="height:%smm; width:%smm; display:block; %s">' % (
        src, esc(CHURCH), height_mm, round(height_mm * ratio, 2), style)


def has_batchim(word):
    """마지막 글자에 받침이 있나 — 한글이 아니면 없다고 본다."""
    for ch in reversed(word.strip()):
        if '가' <= ch <= '힣':
            return (ord(ch) - 0xAC00) % 28 != 0
        if ch.isalnum():
            return False
    return False


def _page(inner, cls='cover'):
    return ('<div class="page %s" style="position:relative; overflow:hidden; box-sizing:border-box; width:210mm; height:297mm;'
            ' padding:0; margin:0; background:#fff; color:%s;">%s%s</div>' % (cls, INK, FACES, inner))


def blank_page():
    return _page('', 'blankpage')


def range_label(chapters, unit):
    """쪽에 나온 장 → 「1~31장」 · 한 장이면 「3장」."""
    cs = sorted(set(int(c) for c in chapters))
    if not cs:
        return ''
    return '%d%s' % (cs[0], unit) if cs[0] == cs[-1] else '%d~%d%s' % (cs[0], cs[-1], unit)


def _title_pt(title):
    n = len(title)
    return 54 if n <= 3 else 46 if n <= 5 else 38 if n <= 7 else 30 if n <= 10 else 24


def _abs(x, y, w=None, style=''):
    return 'position:absolute; left:%smm; top:%smm;%s %s' % (x, y, ' width:%smm;' % w if w is not None else '', style)


def front_cover(title, chapters, unit, trans='', verse=None, show_range=True):
    """표지 — 맨 위 작은 글씨 · 큰 책 이름과 범위 · 말씀 · 가로 로고. 이름 자리는 큰 동그라미 셋.
    verse = (말씀, 위치) — 없으면 다니엘 12:3 의 「지혜 있는 ◯◯◯(은)는」 꼴. show_range=False 면(타이틀을 직접 적음) 범위를 뺀다."""
    rng = range_label(chapters, unit) if show_range else ''
    circles = ''.join('<span style="display:inline-block; width:19mm; height:19mm; border:0.7mm solid %s; border-radius:50%%;'
                      ' margin-right:3.2mm; vertical-align:middle;"></span>' % INK for _ in range(3))
    head, lines, ref = COVER_VERSE
    p = [
        '<div style="%s %s font-size:10pt; letter-spacing:0.18em; color:%s;">%s %s · 성경말씀 필사노트</div>'
        % (_abs(24, 28), SANS, SOFT, esc(CHURCH), esc(TEAM)),
        '<div style="%s %s font-weight:700; font-size:%dpt; line-height:1.1; letter-spacing:-0.01em;">%s</div>'
        % (_abs(24, 58, 162), SANS, _title_pt(title), esc(title)),
        '<div style="%s width:26mm; height:1.1mm; background:%s;"></div>' % (_abs(24, 100), INK),
        '<div style="%s %s font-size:17pt; color:#333;">%s%s</div>'
        % (_abs(24, 108), SANS, esc(' · '.join(x for x in (rng, trans) if x)), ''),
        '@@VERSE@@',
        '<div style="%s width:162mm; height:0.3mm; background:#bbb;"></div>' % _abs(24, 252),
        _logo(15, _abs(24, 262)),
    ]
    if verse:
        text, vref = verse
        pt = 16 if len(text) <= 110 else 14 if len(text) <= 200 else 12
        who = ('<div style="%s %s font-size:17pt; line-height:1;">%s<span style="margin-left:2mm; vertical-align:middle;">성도님</span></div>'
               % (_abs(24, 150), SANS, circles.replace('margin-right:3.2mm', 'margin-right:2.4mm')))
        body = ('<div style="%s %s font-size:%dpt; line-height:1.95; color:#222;">%s'
                '<div style="%s font-size:11.5pt; text-align:right; color:%s; margin-top:4mm;">%s</div></div>'
                % (_abs(24, 182, 162), SERIF, pt, esc(text), SANS, SOFT, esc(vref)))
    else:
        who = ('<div style="%s %s font-size:20pt; line-height:1;">%s<span style="margin:0 4mm 0 5mm;">%s</span>(은)는</div>'
               % (_abs(24, 160), SERIF, esc(head), circles))
        body = ('<div style="%s %s font-size:15pt; line-height:2.15; color:#222;">%s</div>'
                '<div style="%s %s font-size:11.5pt; text-align:right; color:%s;">%s</div>'
                % (_abs(24, 186, 162), SERIF, '<br>'.join(esc(x) for x in lines), _abs(24, 231, 162), SANS, SOFT, esc(ref)))
    return _page(''.join(p).replace('@@VERSE@@', who + body))


def title_page(title, chapters, unit, show_range=True):
    """속표지 — 필사노트 이름 · 주인 · 필사 기간 · 쓰는 법 · 진도 표(장마다 칸 하나). 이름은 빈 줄."""
    cs = sorted(set(int(c) for c in chapters)) if show_range else []      # 여러 책을 한 권으로 적었으면 진도 표는 뺀다
    line = 'display:inline-block; border-bottom:0.35mm solid %s;' % INK
    rows = [
        '<div style="%s %s font-weight:700; font-size:24pt;">%s 필사노트</div>' % (_abs(24, 28), SANS, esc(title)),
        '<div style="%s %s font-size:12.5pt; line-height:2.6;">이 노트의 주인 <span style="%s width:70mm;">&nbsp;</span><br>'
        '필사 기간 &nbsp;<span style="%s width:20mm;">&nbsp;</span> 년 <span style="%s width:12mm;">&nbsp;</span> 월 '
        '<span style="%s width:12mm;">&nbsp;</span> 일 &nbsp;~&nbsp; <span style="%s width:12mm;">&nbsp;</span> 월 '
        '<span style="%s width:12mm;">&nbsp;</span> 일</div>' % ((_abs(24, 52, 162), SANS) + (line,) * 6),
        '<div style="%s %s font-size:11.5pt; line-height:1.95; color:#333;">'
        '한 절씩 천천히 소리 내어 읽으며 씁니다.<br>쓴 뒤에 한 번 더 읽고, 마음에 남은 말씀에 밑줄을 긋습니다.<br>'
        '마친 %s은 아래 칸에 표시합니다.</div>' % (_abs(24, 88, 162), SERIF, unit),
    ]
    if cs:
        n = len(cs)
        cols = 10 if n <= 40 else 15
        cell = 12 if n <= 40 else 9.6
        grid_w = cols * cell
        boxes = ''.join(
            '<div style="width:%smm; height:%smm; border:0.3mm solid #888; box-sizing:border-box; font-size:8pt; color:%s;'
            ' padding:0.8mm 1mm; line-height:1; %s">%d</div>' % (cell, cell, SOFT, SANS, c) for c in cs)
        rows.append('<div style="%s display:flex; flex-wrap:wrap; align-content:flex-start;">%s</div>'
                    % (_abs(round((210 - grid_w) / 2.0, 2), 128, grid_w), boxes))
    return _page(''.join(rows), 'titlepage')


def finish_page(title, chapters, unit, show_range=True):
    """완주 · 묵상 쪽 — 마쳤다는 글 · 날짜 · 서명 · 은혜를 적는 줄 노트."""
    rng = range_label(chapters, unit) if show_range else ''
    line = 'display:inline-block; border-bottom:0.35mm solid %s;' % INK
    lines = ''.join('<div style="height:10mm; border-bottom:0.3mm solid #aaa;"></div>' for _ in range(17))
    rows = [
        '<div style="%s %s font-weight:700; font-size:20pt; line-height:1.6;"><span style="%s width:48mm;">&nbsp;</span> 성도님이<br>'
        '%s %s 필사를 마쳤습니다</div>' % (_abs(24, 28, 162), SANS, line, esc(title), esc(rng)),
        '<div style="%s %s font-size:12pt;"><span style="%s width:18mm;">&nbsp;</span> 년 <span style="%s width:12mm;">&nbsp;</span> 월 '
        '<span style="%s width:12mm;">&nbsp;</span> 일 &nbsp;&nbsp;&nbsp; 서명 <span style="%s width:50mm;">&nbsp;</span></div>'
        % ((_abs(24, 66, 162), SANS) + (line,) * 4),
        '<div style="%s %s font-weight:700; font-size:13pt;">이 말씀을 쓰며 받은 은혜</div>' % (_abs(24, 92), SANS),
        '<div style="%s">%s</div>' % (_abs(24, 102, 162), lines),
    ]
    return _page(''.join(rows), 'finishpage')


def _back_church(verse):
    v, ref = BACK_VERSES.get(verse) or BACK_VERSES['105']
    inner = [
        '<div style="%s %s font-size:19pt; line-height:1.85; text-align:center;">%s</div>' % (_abs(35, 98, 140), SERIF, esc(v)),
        '<div style="%s width:18mm; height:0.8mm; background:%s;"></div>' % (_abs(96, 151), INK),
        '<div style="%s %s font-size:11.5pt; text-align:center; color:%s;">%s</div>' % (_abs(0, 160, 210), SANS, SOFT, esc(ref)),
    ]
    src, ratio = logo_src()
    h = 17
    inner.append(_logo(h, _abs(round((210 - h * ratio) / 2.0, 2), 252)))
    return _page(''.join(inner), 'backcover')


def _back_app():
    qr = qr_src()
    feats = ('이번 주 말씀을 보기 · 듣기 · 암송 세 단계로', '말씀 앞에 쉬어 가는 매일 묵상', '함께 암송하는 순위와 응원')
    rows = [
        '<div style="%s %s font-size:10pt; letter-spacing:0.18em; color:%s;">%s</div>' % (_abs(24, 28), SANS, SOFT, esc(CHURCH)),
        '<div style="%s %s font-weight:700; font-size:34pt; line-height:1.25;">성경말씀<br>암송 앱</div>' % (_abs(24, 56, 162), SANS),
        '<div style="%s width:26mm; height:1.1mm; background:%s;"></div>' % (_abs(24, 106), INK),
        '<div style="%s %s font-size:15pt; line-height:1.7;">하루 한 구절,<br>말씀을 마음에 새깁니다.</div>' % (_abs(24, 116, 162), SERIF),
        '<div style="%s %s font-size:12pt; line-height:2.3; color:#333;">%s</div>'
        % (_abs(24, 150, 162), SANS, '<br>'.join('· %s' % esc(x) for x in feats)),
    ]
    if qr:
        rows.append('<img src="%s" alt="QR" style="%s width:38mm; height:38mm; display:block;">' % (qr, _abs(24, 205)))
        rows.append('<div style="%s %s font-size:11pt; line-height:1.8; color:#333;">카메라로 QR 을 비추면 열립니다.<br>'
                    '<span style="font-weight:700;">%s</span></div>' % (_abs(70, 218, 120), SANS, esc(APP_SHOW)))
    else:
        rows.append('<div style="%s %s font-size:13pt; font-weight:700;">%s</div>' % (_abs(24, 215, 162), SANS, esc(APP_SHOW)))
    rows.append('<div style="%s width:162mm; height:0.3mm; background:#bbb;"></div>' % _abs(24, 252))
    rows.append(_logo(15, _abs(24, 262)))
    return _page(''.join(rows), 'backcover')


def back_cover(style='church', verse='105'):
    """뒷장 — 'church'(교회 마크 + 시편 119편 말씀) · 'app'(성경암송 앱 알림)."""
    return _back_app() if style == 'app' else _back_church(verse)


def front_pages(title, chapters, unit, trans='', verse=None, show_range=True):
    return [front_cover(title, chapters, unit, trans, verse, show_range), title_page(title, chapters, unit, show_range)]


def back_pages(title, chapters, unit, style='church', verse='105', show_range=True):
    """(본문 뒤에 붙일 쪽들, 맨 끝 뒷장) — 빈 쪽은 둘 사이에 booklet 이 채운다(뒷장이 늘 마지막 쪽)."""
    return [finish_page(title, chapters, unit, show_range)], back_cover(style, verse)
