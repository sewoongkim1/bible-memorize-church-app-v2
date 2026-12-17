# -*- coding: utf-8 -*-
"""소책자의 앞뒤 쪽 — 표지 · 속표지(앞) / 완주·묵상 쪽 · 뒷표지(뒤). (2026-12-17 친구 「첫장과 마지막 장」 · 추천대로)

⚠️ 본문 쪽(render · dictation 이 만든 .page)은 건드리지 않는다 — 여기서 만든 쪽을 booklet.booklet_html 이 본문 앞뒤에 붙일 뿐이다.
   A4 세로(210×297mm) 한 쪽이 `<div class="page">` 하나 — 본문 쪽과 같은 크기라 소책자의 배율·접는 차례가 그대로 맞는다.
   글자만 · 그림은 교회 로고(img/church-logo.png)를 data URI 로 박아 옆에 파일이 따로 필요 없다(소책자 HTML 은 인쇄본 옆 임시 파일).
   본문 서체 NSKB/NSK 는 인쇄본 head 의 @font-face 를 쓴다(없으면 serif).
"""
import base64
import html
import os

HERE = os.path.dirname(os.path.abspath(__file__))
LOGO = os.path.join(HERE, '..', 'img', 'church-logo.png')
CHURCH = '고척교회'
TEAM = '제자양육부'
COVER_VERSE = ('지혜 있는', ('궁창의 빛과 같이 빛날 것이요', '많은 사람을 옳은 데로 돌아오게 한 자는', '별과 같이 영원토록 빛나리라'),
               '다니엘 12장 3절')
BACK_VERSE = ('주의 말씀은 내 발에 등이요 내 길에 빛이니이다', '시편 119편 105절')
FONT = "font-family:'NSKB','NSK','Noto Serif KR','Batang',serif; font-weight:700;"
FONT_REG = "font-family:'NSK','Noto Serif KR','Batang',serif;"
_logo_cache = []


def esc(s):
    return html.escape(str(s), quote=True)


def has_batchim(word):
    """마지막 글자에 받침이 있나 — 한글이 아니면 없다고 본다(「은/는」 고르기)."""
    for ch in reversed(word.strip()):
        if '가' <= ch <= '힣':
            return (ord(ch) - 0xAC00) % 28 != 0
        if ch.isalnum():
            return False
    return False


def logo_src():
    if not _logo_cache:
        try:
            with open(LOGO, 'rb') as f:
                _logo_cache.append('data:image/png;base64,' + base64.b64encode(f.read()).decode('ascii'))
        except OSError:
            _logo_cache.append('')          # 로고가 없어도 만들기는 이어 간다 — 글자만
    return _logo_cache[0]


def _logo(width_mm, style=''):
    src = logo_src()
    if not src:
        return '<div style="%s%s font-size:20pt;">%s</div>' % (FONT, style, esc(CHURCH))
    return '<img src="%s" alt="%s" style="width:%smm; display:block;%s">' % (src, esc(CHURCH), width_mm, style)


def _page(inner, cls='cover'):
    return ('<div class="page %s" style="position:relative; overflow:hidden; padding:0; background:#fff; color:#111;">%s</div>'
            % (cls, inner))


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
    return 34 if n <= 4 else 28 if n <= 6 else 22 if n <= 9 else 17


def _abs(x, y, w=None, h=None, style=''):
    return 'position:absolute; left:%smm; top:%smm;%s%s%s' % (
        x, y, ' width:%smm;' % w if w is not None else '', ' height:%smm;' % h if h is not None else '', style)


def front_cover(title, chapters, unit, name='', trans=''):
    """표지 — 십자가(책 이름 · 범위) · 말씀 · 로고. 이름이 없으면 ○○○ 세 칸(손으로 쓴다)."""
    rng = range_label(chapters, unit)
    bar = '#0e1c24'
    parts = [
        '<div style="%s background:%s;"></div>' % (_abs(83, 0, 2.4, 133), bar),        # 십자가 세로
        '<div style="%s background:%s;"></div>' % (_abs(0, 38, 131, 2.4), bar),        # 십자가 가로
        '<div style="%s display:flex; align-items:center; justify-content:center; text-align:center; %s font-size:%dpt;'
        ' line-height:1.15;">%s</div>' % (_abs(0, 0, 83, 38), FONT, _title_pt(title), esc(title)),
        '<div style="%s display:flex; flex-direction:column; align-items:center; justify-content:flex-start; padding-top:10mm;'
        ' text-align:center; %s">'
        '<div style="font-size:22pt;">%s</div><div style="font-size:11pt; color:#444; margin-top:4mm;">%s</div></div>'
        % (_abs(0, 40.4, 83, 92), FONT, esc(rng), esc(trans)),
        '<div style="%s background:#aaa;"></div>' % _abs(62, 150, 123, 2.5),
    ]
    if name.strip():
        josa = '은' if has_batchim(name) else '는'
        who_html = '지혜 있는 <span style="%s">%s</span>%s' % (FONT, esc(name.strip()), josa)
    else:
        circles = ''.join('<span style="display:inline-block; width:11mm; height:11mm; border:0.9mm solid #111; border-radius:50%;'
                          ' margin-right:1.6mm; vertical-align:middle;"></span>' for _ in range(3))
        who_html = '지혜 있는 <span style="margin:0 3mm 0 5mm;">%s</span>(은)는' % circles
    head, lines, ref = COVER_VERSE
    parts.append('<div style="%s %s font-size:19pt; line-height:1.5;">%s</div>' % (_abs(64, 156, 130), FONT_REG, who_html))
    parts.append('<div style="%s %s font-size:14pt; line-height:2.1;">%s</div>'
                 % (_abs(70, 171, 120), FONT_REG, '<br>'.join(esc(x) for x in lines)))
    parts.append('<div style="%s %s font-size:11.5pt; text-align:right;">%s</div>' % (_abs(70, 214, 108), FONT_REG, esc(ref)))
    parts.append(_logo(40, _abs(70, 232)))
    return _page(''.join(parts))


def title_page(title, chapters, unit, name=''):
    """속표지 — 이 노트의 주인 · 필사 기간 · 쓰는 법 · 진도 표(장마다 칸 하나)."""
    cs = sorted(set(int(c) for c in chapters))
    owner = esc(name.strip()) if name.strip() else '&nbsp;'
    line = 'border-bottom:0.4mm solid #111;'
    rows = [
        '<div style="%s %s font-size:20pt; text-align:center;">%s 필사노트</div>' % (_abs(20, 22, 170), FONT, esc(title)),
        '<div style="%s %s font-size:13pt;">이 노트는</div>' % (_abs(30, 48), FONT_REG),
        '<div style="%s %s %s font-size:16pt; text-align:center; padding-bottom:1mm;">%s</div>' % (_abs(52, 46, 70), line, FONT, owner),
        '<div style="%s %s font-size:13pt;">성도님의 것입니다.</div>' % (_abs(126, 48), FONT_REG),
        '<div style="%s %s font-size:13pt;">필사 기간</div>' % (_abs(30, 66), FONT_REG),
        '<div style="%s %s font-size:13pt; white-space:nowrap;">20 &nbsp;&nbsp; 년 &nbsp;&nbsp; 월 &nbsp;&nbsp; 일 &nbsp;~&nbsp; 20 &nbsp;&nbsp; 년 &nbsp;&nbsp; 월 &nbsp;&nbsp; 일</div>'
        % (_abs(54, 66), FONT_REG),
        '<div style="%s %s font-size:12pt; line-height:1.9; color:#222;">'
        '한 절씩 천천히 소리 내어 읽으며 씁니다.<br>쓰고 나서 한 번 더 읽고, 마음에 남은 말씀에 밑줄을 긋습니다.<br>'
        '하루에 한 %s씩, 마친 %s은 아래 칸에 표시합니다.</div>' % (_abs(30, 86, 150), FONT_REG, unit, unit),
    ]
    if cs:
        n = len(cs)
        cols = 10 if n <= 40 else 15
        cell = 12 if n <= 40 else 9.4
        grid_w = cols * cell
        x0 = (210 - grid_w) / 2.0
        boxes = ''.join(
            '<div style="width:%smm; height:%smm; border:0.3mm solid #666; box-sizing:border-box; font-size:8pt; color:#555;'
            ' padding:0.8mm 1mm; line-height:1;">%d</div>' % (cell, cell, c) for c in cs)
        rows.append('<div style="%s display:flex; flex-wrap:wrap; align-content:flex-start;">%s</div>'
                    % (_abs(round(x0, 2), 122, grid_w), boxes))
        rows.append('<div style="%s %s font-size:11pt; color:#444;">진도 표 — 마친 %s에 ✓</div>' % (_abs(round(x0, 2), 114), FONT_REG, unit))
    return _page(''.join(rows), 'titlepage')


def finish_page(title, chapters, unit, name=''):
    """완주 · 묵상 쪽 — 마쳤다는 글 · 날짜 · 서명 · 은혜를 적는 줄 노트."""
    rng = range_label(chapters, unit)
    who = esc(name.strip()) if name.strip() else '<span style="display:inline-block; width:42mm; border-bottom:0.4mm solid #111;">&nbsp;</span>'
    lines = ''.join('<div style="height:10mm; border-bottom:0.3mm solid #999;"></div>' for _ in range(17))
    rows = [
        '<div style="%s %s font-size:19pt; text-align:center; line-height:1.7;">%s 성도님이<br>%s %s 필사를 마쳤습니다</div>'
        % (_abs(20, 26, 170), FONT, who, esc(title), esc(rng)),
        '<div style="%s %s font-size:12.5pt;">20 &nbsp;&nbsp; 년 &nbsp;&nbsp; 월 &nbsp;&nbsp; 일 &nbsp;&nbsp;&nbsp;&nbsp;&nbsp; 서명 '
        '<span style="display:inline-block; width:50mm; border-bottom:0.4mm solid #111;">&nbsp;</span></div>' % (_abs(30, 66), FONT_REG),
        '<div style="%s %s font-size:13pt;">이 말씀을 쓰며 받은 은혜</div>' % (_abs(30, 92), FONT),
        '<div style="%s">%s</div>' % (_abs(25, 102, 160), lines),
    ]
    return _page(''.join(rows), 'finishpage')


def back_cover():
    """뒷표지 — 로고 · 말씀 한 줄 · 앱 주소."""
    v, ref = BACK_VERSE
    inner = ('<div style="%s display:flex; flex-direction:column; align-items:center; text-align:center;">'
             '<div style="%s font-size:14pt; line-height:1.7;">%s</div><div style="%s font-size:11pt; color:#444; margin-top:2mm;">%s</div>'
             '</div>' % (_abs(0, 96, 210), FONT_REG, esc(v), FONT_REG, esc(ref)))
    inner += '<div style="%s">%s</div>' % (_abs(85, 150, 40), _logo(40))
    inner += ('<div style="%s %s font-size:10.5pt; text-align:center; color:#444;">%s %s · gocheok.onlybible.kr</div>'
              % (_abs(0, 262, 210), FONT_REG, esc(CHURCH), esc(TEAM)))
    return _page(inner, 'backcover')


def front_pages(title, chapters, unit, name='', trans=''):
    return [front_cover(title, chapters, unit, name, trans), title_page(title, chapters, unit, name)]


def back_pages(title, chapters, unit, name=''):
    """(본문 뒤에 붙일 쪽들, 맨 끝 뒷표지) — 빈 쪽은 둘 사이에 booklet 이 채운다(뒷표지가 늘 마지막 쪽)."""
    return [finish_page(title, chapters, unit, name)], back_cover()
