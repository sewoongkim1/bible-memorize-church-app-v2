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
import re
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
    '103': ('{주}의 {말씀}의 {맛}이 내게 어찌 그리 단지요|내 입에 {꿀}보다 더 다니이다', '시편 119편 103절'),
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


def _page(inner, cls='cover', land=False):
    return ('<div class="page %s" style="position:relative; overflow:hidden; box-sizing:border-box; width:%smm; height:%smm;'
            ' padding:0; margin:0; background:#fff; color:%s;">%s%s</div>' % (cls, 297 if land else 210, 210 if land else 297, INK, FACES, inner))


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


def break_lines(text, lo=2, hi=6, per=26):
    """말씀을 띄어쓰기에서 고르게 나눈다 — 글자 수 ÷ per 줄(lo~hi)."""
    words = str(text).split()
    n = max(lo, min(hi, int(round(len(str(text)) / float(per)) or lo)))
    n = min(n, max(1, len(words)))
    target = len(str(text)) / float(n)
    lines, cur = [], ''
    for w in words:
        if cur and len(cur) + 1 + len(w) / 2.0 > target and len(lines) < n - 1:
            lines.append(cur)
            cur = w
        else:
            cur = (cur + ' ' + w) if cur else w
    lines.append(cur)
    return lines


def _slot_html(line, d_mm=7.5):
    """줄 안의 ◯◯◯ 자리를 작은 동그라미 셋으로(글줄 높이는 그대로)."""
    c = ''.join('<span style="display:inline-block; width:%smm; height:%smm; border:0.4mm solid %s; border-radius:50%%;'
                ' margin:0 0.8mm; vertical-align:-1.6mm;"></span>' % (d_mm, d_mm, NAVY) for _ in range(3))
    return esc(line).replace(SLOT, c)


def _circles(d_mm, gap_mm):
    return ''.join('<span style="display:inline-block; width:%smm; height:%smm; border:0.7mm solid %s; border-radius:50%%;'
                   ' margin-right:%smm; vertical-align:middle;"></span>' % (d_mm, d_mm, NAVY, gap_mm) for _ in range(3))


def _logo_center(h_mm, page_w, y):
    _src, ratio = logo_src()
    return _logo(h_mm, _abs(round((page_w - h_mm * ratio) / 2.0, 2), y))


def trans_label(name):
    """번역본 이름 → 표지에 보일 이름 — 「개정개역4」 → 「개정개역」(끝의 숫자는 판 번호라 뗀다) · NIV 는 그대로."""
    return re.sub(r'\s*\d+$', '', str(name or '')).strip()


# 말씀 첫머리의 「…하는 자는 / …있는 사람은」 · 「너는 / 너희는 / 네가」 가 이름 자리(◯◯◯)로 바뀌는 곳 — 글자는 하나도 바꾸지 않고 그 낱말만 동그라미로 옮긴다
_SUBJ = re.compile(r'^(\S+(?:\s+\S+){0,3}?)\s+(자는|자들은|사람은|사람들은)\s+(.+)$', re.S)
SLOT = '◯◯◯'
_JOSA = {'로': '(이)로', '를': '(을)를', '와': '(과)와', '는': '(은)는', '가': '(이)가'}      # 이름 끝소리에 따라 달라지는 조사는 (은)는 처럼 둘 다 보인다
_MID = re.compile(r'(?<!\S)(?:(너희|너)(로|를|와|도|에게|의|는|가)?|네(게|가))(?=\s)')
_YOU = (('너희는', '(은)는'), ('너는', '(은)는'), ('네가', '(이)가'), ('너희가', '(이)가'))


_HAND_SLOT = re.compile(r'[OoＯ○〇◯]{3}')
_BREAKS = re.compile(r'[\\₩＼|]')            # 줄바꿈 글자 — 「\」(한글 자판에서는 ₩ 로 보이기도) · 「|」
_REF = re.compile(r'\d+\s*(?:장|편|:)\s*\d+')    # 「민수기 6장 24~26절」 꼴의 위치


def split_verse(text, vref=''):
    """말씀 칸 글 → (줄 목록 또는 None, 말씀 글, 위치). 줄바꿈 글자가 있으면 거기서 나누고, 맨 끝 조각이 「민수기 6장 24~26절」 꼴이고
    위치 칸이 비었으면 그것을 위치로 쓴다(친구가 말씀 한 칸에 다 적는다 · 2026-12-18)."""
    text = str(text or '')
    if not _BREAKS.search(text):
        return None, text, vref
    parts = [x.strip() for x in _BREAKS.split(text) if x.strip()]
    if not str(vref).strip() and len(parts) > 1 and _REF.search(parts[-1]) and parts[-1].endswith('절'):
        vref = parts.pop()
    return parts, ' | '.join(parts), vref       # 「 | 」 로 이어 verse_form 에 넣는다 — 이름 자리 찾기가 줄 끝의 「너를」도 본다


def verse_form(text, lead=''):
    """말씀 → (동그라미 앞 글, 동그라미 뒤 글, 이어 보일 말씀). 이름 자리를 말씀에서 만든다.
      lead 를 직접 적었으면 그대로(「◯◯◯(은)는」 + 말씀 전체) ·
      「지혜 있는 자는 궁창의 빛과…」 → ('지혜 있는', '(은)는', '궁창의 빛과…') ·
      「너는 마음을 다하여…」 → ('', '(은)는', '마음을 다하여…') ·
      그 밖의 말씀 → ('', '성도님께 주시는 말씀', 말씀 전체)."""
    text = ' '.join(str(text).split())
    if _HAND_SLOT.search(text):              # 손으로 적은 이름 자리 — 「OOO에게」 · 「○○○는」 → 동그라미(조사는 적은 그대로)
        return '', '', _HAND_SLOT.sub(SLOT, text)
    if lead.strip():
        return lead.strip(), '(은)는', text
    m = _SUBJ.match(text)
    if m and len(m.group(1)) <= 20:
        return m.group(1), '(은)는', m.group(3)
    for you, josa in _YOU:
        if text.startswith(you + ' '):
            return '', josa, text[len(you) + 1:]
    m = _MID.search(text)
    if m:                                    # 말씀 가운데의 「너로 · 너를 · 네게」 → 그 자리가 이름 자리 (예: 내가 ◯◯◯로 큰 민족을 이루고)
        if m.group(3):                       # 네게 → ◯◯◯에게 · 네가 → ◯◯◯(이)가
            j = '에게' if m.group(3) == '게' else '(이)가'
        else:
            j = _JOSA.get(m.group(2), m.group(2) or '')
        return '', '', text[:m.start()] + SLOT + j + text[m.end():]
    return '', '성도님께 주시는 말씀', text


KIND_LABEL = {'right': '오른쪽 필사형', 'below': '아래쪽 필사형'}


def top_label(kind=''):
    """표지 맨 위 작은 글 — 「성경말씀 필사노트 · 오른쪽 필사형」 / 「… · 아래쪽 필사형」(꼴을 모르면 앞부분만)."""
    return ' · '.join(x for x in ('성경말씀 필사노트', KIND_LABEL.get(kind, '')) if x)


def front_cover(title, chapters, unit, trans='', verse=None, show_range=True, lead='', land=False, kind=''):
    """표지 — 왼쪽 남색 띠 · 책 이름 · 번역본 · 말씀(이름 자리는 큰 동그라미 셋 · 말씀에서 만든 「…는 ◯◯◯(은)는」) · 가운데 가로 로고.
    verse = (말씀, 위치) — 없으면 다니엘 12:3. 범위는 표지에 안 쓴다(번역본 이름만 · 친구). land=True 면 A4 가로(297×210).
    show_range 는 속표지 · 완주 쪽과 같은 인자 꼴을 맞추려 남겨 둔다."""
    text, vref = verse if verse else (COVER_VERSE[0] + ' 자는 ' + ' '.join(COVER_VERSE[1]), COVER_VERSE[2])
    _, text, vref = split_verse(text, vref)         # 말씀에 「\」 · 「|」 를 넣으면 거기서 줄을 바꾼다(손으로 · 2026-12-18 친구)
    pre, post, rest = verse_form(text, lead)
    sub = trans_label(trans)
    hand = [x.strip() for x in rest.split('|') if x.strip()] if '|' in rest else None
    rest = ' '.join(hand) if hand else rest
    short = len(rest) <= (60 if land else 70)          # 짧은 말씀은 더 크게
    vlines = hand or break_lines(rest, hi=8, per=(14 if short else 17) if land else (16 if short else 20))
    nl = len(vlines)
    band = '<div style="%s width:12mm; height:%smm; background:%s;"></div>' % (_abs(0, 0), 210 if land else 297, NAVY)
    mark = ('<div style="%s width:0.9mm; height:%smm; background:%s;"></div><div style="%s width:%smm; height:0.9mm; background:%s;"></div>'
            % (_abs(round((270 if land else 185) + 7.5, 2), 18), 24, NAVY, _abs(270 if land else 185, 18 + 8.5), 15, NAVY))
    lab = '<div style="%s %s font-weight:700; font-size:9.5pt; letter-spacing:0.2em; color:%s;">%s</div>'
    head = bool(post)
    pre_html = ('%s<span style="margin-right:3.5mm;"></span>' % esc(pre)) if pre else ''
    if land:
        circ = _circles(14, 2.6)
        p = [band, mark, lab % (_abs(30, 20), SANS, NAVY, esc(top_label(kind))),
             '<div style="%s %s font-weight:700; font-size:%dpt; line-height:1.1; letter-spacing:-0.01em; color:%s;">%s</div>'
             % (_abs(30, 46, 112), SANS, int(_title_pt(title) * 0.85), NAVY, esc(title)),
             '<div style="%s width:24mm; height:1.2mm; background:%s;"></div>' % (_abs(30, 86), NAVY),
             '<div style="%s %s font-size:14pt; color:#444;">%s</div>' % (_abs(30, 93), SANS, esc(sub)),
             ('<div style="%s %s font-size:16pt; line-height:1.5;">%s%s<span style="margin-left:2mm;">%s</span></div>'
              % (_abs(150, 36, 127), SERIF, pre_html, circ, esc(post))) if head else '',
             '<div style="%s %s font-size:%dpt; line-height:2.05; color:#222;">%s'
             '<div style="%s font-size:13pt; text-align:right; color:%s; margin-top:3mm;">%s</div></div>'
             % (_abs(150, 66 if head else 46, 127), SERIF, (19 if short else 17) if nl <= 5 else 15, '<br>'.join(_slot_html(x, 6.5) for x in vlines), SANS, SOFT, esc(vref)),
             '<div style="%s width:247mm; height:0.3mm; background:#bbb;"></div>' % _abs(30, 168),
             _logo_center(14, 297, 178)]
        return _page(''.join(p), land=True)
    pt = 21 if short and nl <= 4 else 18 if nl <= 4 else 16.5 if nl <= 6 else 15
    p = [band, mark, lab % (_abs(28, 26), SANS, NAVY, esc(top_label(kind))),
         '<div style="%s %s font-weight:700; font-size:%dpt; line-height:1.1; letter-spacing:-0.01em; color:%s;">%s</div>'
         % (_abs(28, 58, 150), SANS, _title_pt(title), NAVY, esc(title)),
         '<div style="%s width:30mm; height:1.2mm; background:%s;"></div>' % (_abs(28, 102), NAVY),
         '<div style="%s %s font-size:15pt; color:#444;">%s</div>' % (_abs(28, 110), SANS, esc(sub)),
         '<div style="%s %s">'
         '%s'
         '<div style="font-size:%spt; line-height:1.95; color:#222; margin-top:%smm;">%s</div>'
         '<div style="%s font-size:13.5pt; text-align:right; color:%s; margin-top:3mm;">%s</div></div>'
         % (_abs(28, 142, 162), SERIF,
            ('<div style="font-size:19pt; line-height:1.55;">%s%s<span style="margin-left:2mm;">%s</span></div>'
             % (pre_html, _circles(17, 3), esc(post))) if head else '', pt, 8 if head else 0,
            '<br>'.join(_slot_html(x) for x in vlines), SANS, SOFT, esc(vref)),
         '<div style="%s width:162mm; height:0.3mm; background:#bbb;"></div>' % _abs(28, 252),
         _logo_center(15, 210, 262)]
    return _page(''.join(p))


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


def _marked_lines(marked, lines):
    """{강조} 표시가 든 말씀을 break_lines 가 나눈 줄에 다시 입힌다(글자는 그대로 · 표시만 옮긴다 — 띄어쓰기 아닌 글자 순서로 맞춘다)."""
    flags, on = [], False
    for ch in marked:
        if ch == '{': on = True
        elif ch == '}': on = False
        elif ch != ' ': flags.append(on)
    out, k = [], 0
    for ln in lines:
        buf, cur = '', False
        for ch in ln:
            if ch == ' ':
                if cur: buf += '}'; cur = False
                buf += ch
                continue
            f = flags[k] if k < len(flags) else False
            k += 1
            if f and not cur: buf += '{'; cur = True
            if not f and cur: buf += '}'; cur = False
            buf += ch
        out.append(buf + ('}' if cur else ''))
    return out


def _em(html):
    return re.sub(r'\{(.*?)\}', r'<span style="color:%s; font-size:1.3em; font-weight:700;">\1</span>' % NAVY, html)


def _back_church(verse, land=False):
    v, ref = BACK_VERSES.get(verse) or BACK_VERSES['105']
    # 말씀 · 짧은 줄 · 위치를 한 덩이로 흘려 보낸다 — 말씀 길이가 달라도 사이가 일정하다
    def block(x, y, w, pt, per):
        pv = v.replace('{', '').replace('}', '')
        if '|' in pv:                         # 말씀에 | 가 있으면 거기서 줄을 바꾼다(손으로 나눈 줄)
            lines = [x_.strip() for x_ in pv.split('|')]
        else:
            lines = break_lines(pv, lo=1, hi=5, per=per)
        v2 = '<br>'.join(_em(esc(x_)) for x_ in _marked_lines(v.replace('|', ' '), lines))
        return ('<div style="%s text-align:center;"><div style="%s font-size:%spt; line-height:1.8;">%s</div>'
                '<div style="width:18mm; height:0.8mm; background:%s; margin:11mm auto 6mm;"></div>'
                '<div style="%s font-size:13.5pt; color:%s;">%s</div></div>'
                % (_abs(x, y, w), SERIF, pt, v2, INK, SANS, SOFT, esc(ref)))
    if land:
        return _page(block(36, 52, 225, 25, 24) + _logo_center(16, 297, 168), 'backcover', True)
    return _page(block(25, 96, 160, 24, 14) + _logo_center(17, 210, 252), 'backcover')


def _back_app(land=False):
    qr = qr_src()
    feats = ('이번 주 말씀을 보기 · 듣기 · 암송 세 단계로', '말씀 앞에 쉬어 가는 매일 묵상', '함께 암송하는 순위와 응원')
    if land:
        rows = [
            '<div style="%s %s font-size:10pt; letter-spacing:0.18em; color:%s;">%s</div>' % (_abs(20, 20), SANS, SOFT, esc(CHURCH)),
            '<div style="%s %s font-weight:700; font-size:36pt; line-height:1.25;">성경말씀<br>암송 앱</div>' % (_abs(20, 36, 140), SANS),
            '<div style="%s width:24mm; height:1.1mm; background:%s;"></div>' % (_abs(20, 82), INK),
            '<div style="%s %s font-size:20pt; line-height:1.7;">하루 한 구절,<br>말씀을 마음에 새깁니다.</div>' % (_abs(20, 90, 150), SERIF),
            '<div style="%s %s font-size:16pt; line-height:2.1; color:#333;">%s</div>'
            % (_abs(20, 122, 165), SANS, '<br>'.join('· %s' % esc(x) for x in feats)),
        ]
        if qr:
            rows.append('<img src="%s" alt="QR" style="%s width:52mm; height:52mm; display:block;">' % (qr, _abs(202, 28)))
            rows.append('<div style="%s %s font-size:13.5pt; line-height:1.8; color:#333; text-align:center;">카메라로 QR 을 비추면 열립니다.<br>'
                        '<span style="font-weight:700;">%s</span></div>' % (_abs(185, 86, 90), SANS, esc(APP_SHOW)))
        else:
            rows.append('<div style="%s %s font-size:13pt; font-weight:700;">%s</div>' % (_abs(185, 60, 90), SANS, esc(APP_SHOW)))
        rows.append('<div style="%s width:257mm; height:0.3mm; background:#bbb;"></div>' % _abs(20, 168))
        rows.append(_logo_center(14, 297, 178))
        return _page(''.join(rows), 'backcover', True)
    rows = [
        '<div style="%s %s font-size:10pt; letter-spacing:0.18em; color:%s;">%s</div>' % (_abs(24, 28), SANS, SOFT, esc(CHURCH)),
        '<div style="%s %s font-weight:700; font-size:40pt; line-height:1.25;">성경말씀<br>암송 앱</div>' % (_abs(24, 56, 162), SANS),
        '<div style="%s width:26mm; height:1.1mm; background:%s;"></div>' % (_abs(24, 102), INK),
        '<div style="%s %s font-size:21pt; line-height:1.7;">하루 한 구절,<br>말씀을 마음에 새깁니다.</div>' % (_abs(24, 112, 162), SERIF),
        '<div style="%s %s font-size:16.5pt; line-height:2.1; color:#333;">%s</div>'
        % (_abs(24, 150, 162), SANS, '<br>'.join('· %s' % esc(x) for x in feats)),
    ]
    if qr:
        rows.append('<img src="%s" alt="QR" style="%s width:44mm; height:44mm; display:block;">' % (qr, _abs(24, 202)))
        rows.append('<div style="%s %s font-size:14.5pt; line-height:1.8; color:#333;">카메라로 QR 을 비추면 열립니다.<br>'
                    '<span style="font-weight:700;">%s</span></div>' % (_abs(76, 216, 120), SANS, esc(APP_SHOW)))
    else:
        rows.append('<div style="%s %s font-size:13pt; font-weight:700;">%s</div>' % (_abs(24, 215, 162), SANS, esc(APP_SHOW)))
    rows.append('<div style="%s width:162mm; height:0.3mm; background:#bbb;"></div>' % _abs(24, 252))
    rows.append(_logo_center(15, 210, 262))
    return _page(''.join(rows), 'backcover')


def back_cover(style='church', verse='105', land=False):
    """뒷장 — 'church'(교회 마크 + 시편 119편 말씀) · 'app'(성경암송 앱 알림). land=True 면 A4 가로."""
    return _back_app(land) if style == 'app' else _back_church(verse, land)


def front_pages(title, chapters, unit, trans='', verse=None, show_range=True, lead='', kind=''):
    return [front_cover(title, chapters, unit, trans, verse, show_range, lead, False, kind), title_page(title, chapters, unit, show_range)]


def back_pages(title, chapters, unit, style='church', verse='105', show_range=True):
    """(본문 뒤에 붙일 쪽들, 맨 끝 뒷장) — 빈 쪽은 둘 사이에 booklet 이 채운다(뒷장이 늘 마지막 쪽)."""
    return [finish_page(title, chapters, unit, show_range)], back_cover(style, verse)
