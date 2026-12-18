# -*- coding: utf-8 -*-
"""만들기 화면(ui.py) · 설정 한 곳(notebook.py) · 아래쪽 필사형(dictation.py)의 크롬 없이 되는 부분.

크롬 실측 · 인쇄본 확인은 손으로 돌린 화면 시험(2026-11-14 · Playwright)과 시편 전체 세 꼴로 확인했다
(docs/notes/bible-note.md 「만들기 화면」). 「검토 xx-n」 은 2026-11-14 독립 검토(29건 확정)의 번호다.
"""
import io
import json
import os
import sys

import pytest

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, HERE)

import dictation as D  # noqa: E402
import notebook as NB  # noqa: E402
import render as R  # noqa: E402


def _touch(folder, name, text='1:1 x\n'):
    os.makedirs(folder, exist_ok=True)
    with io.open(os.path.join(folder, name), 'w', encoding='utf-8') as f:
        f.write(text)


# ── 번역본 폴더 규칙 ──────────────────────────────────────────────────
def test_scan_books_reads_both_file_name_forms(tmp_path):
    d = str(tmp_path)
    _touch(d, '1-20잠언.txt')
    _touch(d, '2-01마태복음.txt')
    _touch(d, '20-Proverbs (잠언).txt')
    _touch(d, '09-1 Samuel (사무엘상).txt')   # ⚠️ 한글 꼴(숫자-숫자 이름)에도 걸리는 이름
    _touch(d, 'readme.txt')
    books = {b['file']: b for b in NB.scan_books(d)}
    assert set(books) == {'1-20잠언.txt', '2-01마태복음.txt', '20-Proverbs (잠언).txt', '09-1 Samuel (사무엘상).txt'}
    assert books['09-1 Samuel (사무엘상).txt']['fmt'] == 'en'
    assert books['09-1 Samuel (사무엘상).txt']['title'] == '1 Samuel'
    assert books['09-1 Samuel (사무엘상).txt']['name'] == '사무엘상'
    assert books['1-20잠언.txt']['fmt'] == 'ko' and books['1-20잠언.txt']['testament'] == 'old'
    assert books['2-01마태복음.txt']['testament'] == 'new'


def test_translations_folders_info_and_hidden(tmp_path):
    root = str(tmp_path)
    _touch(os.path.join(root, 'NIV'), '20-Proverbs (잠언).txt')
    _touch(os.path.join(root, '개역'), '1-20잠언.txt')
    _touch(os.path.join(root, '_보관'), '1-20잠언.txt')
    _touch(os.path.join(root, '새번역'), '20-Proverbs (잠언).txt')
    with io.open(os.path.join(root, '새번역', '번역본.json'), 'w', encoding='utf-8') as f:
        json.dump({'이름': '새번역 2판', '언어': 'ko'}, f, ensure_ascii=False)
    _touch(root, '1-01창세기.txt')                  # bible/ 바로 아래 파일은 번역본이 아니다
    trs = {t['id']: t for t in NB.translations({'bible_dir': root})}
    assert set(trs) == {'NIV', '개역', '새번역'}
    assert trs['NIV']['lang'] == 'en' and trs['개역']['lang'] == 'ko'
    assert trs['새번역']['name'] == '새번역 2판' and trs['새번역']['lang'] == 'ko'


def test_translations_survive_bad_info_and_odd_language(tmp_path):
    """틀린 번역본.json 하나 · 모르는 「언어」 때문에 목록 전체가 멈추지 않는다(검토 sv-4 · js-2 · nb-5)."""
    root = str(tmp_path)
    _touch(os.path.join(root, 'A'), '20-Proverbs (잠언).txt')
    with io.open(os.path.join(root, 'A', '번역본.json'), 'w', encoding='cp949') as f:
        f.write('{"이름": "깨짐",}')                           # 끝 쉼표 · ANSI 저장
    _touch(os.path.join(root, 'B'), '20-Proverbs (잠언).txt')
    with io.open(os.path.join(root, 'B', '번역본.json'), 'w', encoding='utf-8') as f:
        json.dump({'언어': 'EN'}, f)                           # 대문자도 받는다
    _touch(os.path.join(root, 'C'), '1-20잠언.txt')
    with io.open(os.path.join(root, 'C', '번역본.json'), 'w', encoding='utf-8') as f:
        json.dump({'언어': 'en'}, f)                           # 한글 꼴 파일에는 en 이 안 먹는다
    _touch(os.path.join(root, 'D'), '20-Proverbs (잠언).txt')
    with io.open(os.path.join(root, 'D', '번역본.json'), 'w', encoding='utf-8') as f:
        json.dump({'언어': 'klingon'}, f)
    warnings = []
    trs = {t['id']: t for t in NB.translations({'bible_dir': root}, warnings)}
    assert set(trs) == {'A', 'B', 'C', 'D'}
    assert trs['A']['name'] == 'A' and trs['A']['lang'] == 'en'
    assert trs['B']['lang'] == 'en' and trs['C']['lang'] == 'ko' and trs['D']['lang'] == 'en'
    text = '\n'.join(warnings)
    assert 'A' in text and '번역본.json' in text and 'klingon' in text and '「C」' in text


def test_chapter_count_and_find_book(tmp_path):
    root = str(tmp_path)
    _touch(os.path.join(root, '개역'), '1-20잠언.txt', '잠1:1 <솔로몬의 잠언> 가\n잠1:2 나\n잠31:31 다\n')
    env = {'bible_dir': root}
    assert NB.chapter_count(env, '개역', '1-20잠언.txt') == 31
    with pytest.raises(NB.UserError):
        NB.find_book(env, '개역', '1-99없는책.txt')
    with pytest.raises(NB.UserError):
        NB.find_book(env, '없는번역', '1-20잠언.txt')


# ── 이 PC 환경 · 저장 ─────────────────────────────────────────────────
def test_env_file_broken_warns_in_screen_and_stops_build(tmp_path, monkeypatch):
    bad = tmp_path / '_환경.json'
    bad.write_text('{"out_dir": ', encoding='utf-8')
    monkeypatch.setattr(NB, 'ENV_PATH', str(bad))
    warnings = []
    env = NB.get_env(warnings)                  # 화면 — 기본값으로 열고 알린다
    assert env['out_dir'].endswith('인쇄용') and warnings
    with pytest.raises(NB.UserError):           # 만들기 — 멈춘다
        NB.get_env()


def test_save_json_is_atomic(tmp_path):
    p = tmp_path / 'x.json'
    NB.save_json(str(p), {'a': 1})
    assert json.loads(p.read_text(encoding='utf-8')) == {'a': 1}
    assert not (tmp_path / '_x.json.tmp').exists()


def test_save_json_concurrent_writers(tmp_path):
    """화면의 /api/last 와 만들기의 save_last 가 같은 파일을 함께 써도 서로를 깨뜨리지 않는다(검토 nb-n1 · sv-n3)."""
    import threading
    p = str(tmp_path / '_마지막설정.json')
    errors = []

    def writer(n):
        for i in range(40):
            try:
                NB.save_json(p, {'who': n, 'i': i})
            except Exception as e:      # noqa: BLE001 — 무엇이든 실패면 실패
                errors.append(e)
    ts = [threading.Thread(target=writer, args=(n,)) for n in range(3)]
    for t in ts:
        t.start()
    for t in ts:
        t.join()
    assert not errors
    assert json.loads(open(p, encoding='utf-8').read())['i'] == 39
    assert [f for f in os.listdir(str(tmp_path)) if f != '_마지막설정.json'] == []   # 임시 파일이 안 남는다


def test_swap_pair_keeps_old_pair_when_html_fails(tmp_path):
    """HTML 을 바꾸지 못하면 PDF 도 옛것으로 되돌린다 — 「새 PDF + 옛 HTML」 짝이 남았다(검토 nb-n2)."""
    out_html = tmp_path / '잠언.html'
    out_html.mkdir()                                  # 디렉터리라 바꿔 끼우기가 실패한다
    pdf = tmp_path / '잠언.pdf'
    pdf.write_bytes(b'OLD')
    work_html = tmp_path / '_만드는중_잠언.html'
    work_html.write_text('new', encoding='utf-8')
    work_pdf = tmp_path / '_만드는중_잠언.pdf'
    work_pdf.write_bytes(b'NEW')
    with pytest.raises(NB.UserError):
        NB._swap_pair(str(work_html), str(out_html), str(work_pdf), str(pdf))
    assert pdf.read_bytes() == b'OLD'
    assert not [f for f in os.listdir(str(tmp_path)) if '옛것' in f]
    ok_html = tmp_path / '전도서.html'
    ok_html.write_text('old', encoding='utf-8')
    w2 = tmp_path / '_만드는중_전도서.html'
    w2.write_text('new', encoding='utf-8')
    NB._swap_pair(str(w2), str(ok_html), None, None)  # PDF 없이 — HTML 만
    assert ok_html.read_text(encoding='utf-8') == 'new'


def test_save_env_accepts_only_chrome_or_edge(tmp_path, monkeypatch):
    monkeypatch.setattr(NB, 'ENV_PATH', str(tmp_path / '_환경.json'))
    other = tmp_path / 'cmd.exe'
    other.write_bytes(b'')
    with pytest.raises(NB.UserError):           # 아무 프로그램이나 「크롬」으로 저장하지 못한다(검토 sv-1)
        NB.save_env({'chrome': str(other)})
    chrome = tmp_path / 'chrome.exe'
    chrome.write_bytes(b'')
    assert NB.save_env({'chrome': str(chrome)})['chrome'] == str(chrome)


# ── 설정 ──────────────────────────────────────────────────────────────
def test_normalize_defaults_and_rejects():
    s = NB.normalize({})
    assert s['layout'] in ('right', 'below') and s['body_font'].startswith('fonts/')
    for bad in ({'font_pt': 99}, {'text_color': 'red'}, {'body_font': 'C:/Windows/Fonts/a.ttf'},
                {'layout': 'up'}, {'range_mode': 'all'}, {'letter_spacing_em': 'x'},
                {'layout': 'below', 'font_pt': 24, 'text_mm': 7},      # 줄 높이가 글자보다 작다
                {'range_mode': 'chapter', 'ch_from': ''}):
        with pytest.raises(NB.UserError):
            NB.normalize(bad)
    assert NB.normalize({'ch_from': '3', 'range_mode': 'chapter'})['ch_from'] == 3


def test_normalize_ignores_hidden_fields():
    """지금 쓰지 않는 칸(화면에서 숨기거나 막은 칸)의 틀린 값은 기본값으로 — 막지 않는다(검토 js-4)."""
    s = NB.normalize({'range_mode': 'book', 'ch_from': '', 'ch_to': 999,
                      'layout': 'below', 'line_mm': '', 'orig_pct': 5,
                      'footer_like_sub': True, 'footer_pt': '', 'show_date': False, 'date_pt': 'x'})
    d = NB.defaults()
    assert (s['ch_from'], s['ch_to'], s['line_mm'], s['orig_pct'], s['footer_pt'], s['date_pt']) == \
        (d['ch_from'], d['ch_to'], d['line_mm'], d['orig_pct'], d['footer_pt'], d['date_pt'])
    with pytest.raises(NB.UserError):           # 보이는 칸이면 그대로 막는다
        NB.normalize({'layout': 'right', 'line_mm': ''})
    with pytest.raises(NB.UserError):
        NB.normalize({'footer_like_sub': False, 'footer_pt': ''})


def test_letter_spacing_rounded_like_print():
    """인쇄는 소수 둘째 자리(_mm) — 저장 · 견본 · 인쇄가 같은 값이게(검토 nb-6)."""
    assert NB.normalize({'letter_spacing_em': 0.026})['letter_spacing_em'] == 0.03
    assert NB.normalize({'letter_spacing_em': -0.02})['letter_spacing_em'] == -0.02


def test_out_file_name():
    tr, ps, pr = {'name': 'NIV'}, {'name': '시편'}, {'name': '잠언'}
    base = NB.normalize({'layout': 'right'})
    assert NB.out_file_name(dict(base, range_mode='chapter', ch_from=23), tr, ps) == '시편_NIV_23편_오른쪽.html'
    assert NB.out_file_name(dict(base, range_mode='chapters', ch_from=10, ch_to=3, layout='below'), tr, pr) \
        == '잠언_NIV_3-10장_아래쪽.html'
    assert NB.out_file_name(dict(base, out_name='내/노트:1'), tr, pr) == '내_노트_1.html'
    assert NB.out_file_name(dict(base, out_name='노트.html'), tr, pr) == '노트.html'


def test_auto_name_is_cleaned_too():
    """번역본.json 「이름」이 자동 이름에 들어간다 — 그것도 정리한다(검토 nb-3)."""
    base = NB.normalize({'layout': 'below', 'range_mode': 'chapter', 'ch_from': 3})
    assert NB.out_file_name(base, {'name': 'NIV/2011'}, {'name': '잠언'}) == '잠언_NIV_2011_3장_아래쪽.html'
    assert NB.out_file_name(base, {'name': '새번역?'}, {'name': '잠언'}) == '잠언_새번역__3장_아래쪽.html'
    assert NB.safe_file_name('CON') == 'CON_' and NB.safe_file_name('노트. ') == '노트'
    assert NB.safe_file_name('...') == '필사노트'


def test_pair_settings_and_name():
    """한영 · 영한은 오른쪽 필사형만 · 이름은 「책_한글+영어_한영_…」(2026-11-14 친구)."""
    with pytest.raises(NB.UserError):
        NB.normalize({'pair': 'koen', 'layout': 'below'})
    with pytest.raises(NB.UserError):
        NB.normalize({'pair': 'kojp', 'layout': 'right'})
    s = NB.normalize({'pair': 'enko', 'layout': 'right', 'range_mode': 'chapter', 'ch_from': 3})
    name = NB.out_file_name(s, {'name': '개정개역4'}, {'name': '잠언'}, {'name': 'NIV'})
    assert name == '잠언_개정개역4+NIV_영한_3장_오른쪽.html'
    assert 'pair' in NB.LOOK_KEYS_EXCLUDED and 'pair_translation' in NB.LOOK_KEYS_EXCLUDED


def test_load_pair_pieces(tmp_path):
    root = str(tmp_path)
    _touch(os.path.join(root, '개역'), '1-20잠언.txt', '잠1:1 <솔로몬의 잠언> 가나다\n잠1:2 라마바\n')
    _touch(os.path.join(root, 'NIV'), '20-Proverbs (잠언).txt', 'Proverbs\n1:1 The proverbs\n')    # 1:2 가 없다
    _touch(os.path.join(root, 'NIV'), '01-Genesis (창세기).txt', 'Genesis\n1:1 In the beginning\n')
    env = {'bible_dir': root}
    base = {'layout': 'right', 'translation': '개역', 'book': '1-20잠언.txt', 'pair_translation': 'NIV'}
    tr, en_tr, bk, pieces, missing, extra = NB.load_pair_pieces(env, NB.normalize(dict(base, pair='koen')))
    assert (tr['id'], en_tr['id'], bk['name']) == ('개역', 'NIV', '잠언')
    assert [(p['verse'], p['part'], p['body'][:3]) for p in pieces] == [(1, 0, '가나다'), (1, 1, 'The'), (2, 0, '라마바')]
    assert pieces[0].get('keep_with_next') and missing == [(1, 2)] and extra == []
    _t, _e, _b, enko, _m, _x = NB.load_pair_pieces(env, NB.normalize(dict(base, pair='enko')))
    assert enko[0]['body'].startswith('The') and enko[1]['body'] == '가나다'
    assert enko[0]['subtitle'] == '솔로몬의 잠언' and not enko[1].get('subtitle')   # 소제목은 앞 조각 위에
    with pytest.raises(NB.UserError):       # 영어 번역본에 그 책이 없다
        _touch(os.path.join(root, '개역'), '1-21전도서.txt', '전1:1 가\n')
        NB.load_pair_pieces(env, NB.normalize(dict(base, pair='koen', book='1-21전도서.txt')))
    with pytest.raises(NB.UserError):       # 한글 번역본이 아니다
        NB.load_pair_pieces(env, NB.normalize(dict(base, pair='koen', translation='NIV', book='20-Proverbs (잠언).txt')))


def test_pair_book_by_canon_remap_and_extra(tmp_path):
    """이름이 다른 책은 권 번호로(아가 · 아가서 — 검토 pn-1) · 고린도후서 13장 NIV 절 나눔 바로잡기(pn-2) ·
    영어에만 있는 절은 알림(pn-2) · 영어 쪽 범위가 비어도 멈추지 않음(pn-3)."""
    root = str(tmp_path)
    ko, en = os.path.join(root, '개역'), os.path.join(root, 'NIV')
    _touch(ko, '1-22아가.txt', '아1:1 노래\n')
    _touch(en, '22-Song of Songs (아가서).txt', 'Song of Songs\n1:1 Song\n')
    _touch(ko, '2-08고린도후서.txt', '고후13:11 평안하라 입맞춤하라\n고후13:12 문안하라\n고후13:13 은혜가\n')
    _touch(en, '47-2 Corinthians (고린도후서).txt',
           '2 Corinthians\n13:11 Finally\n13:12 Greet with a kiss.\n13:13 All the saints\n13:14 May the grace\n')
    _touch(ko, '1-20잠언.txt', '잠1:1 가\n잠1:2 나\n잠2:1 다\n')
    _touch(en, '20-Proverbs (잠언).txt', 'Proverbs\n1:1 A\n1:2 B\n1:3 C\n')            # 1:3 은 영어에만 · 2장은 영어에 없다
    env = {'bible_dir': root}
    base = {'layout': 'right', 'translation': '개역', 'pair_translation': 'NIV', 'pair': 'koen'}
    _t, en_tr, _b, pieces, missing, extra = NB.load_pair_pieces(env, NB.normalize(dict(base, book='1-22아가.txt')))
    assert [p['body'] for p in pieces] == ['노래', 'Song'] and not missing and not extra
    _t, _e, _b, pieces, missing, extra = NB.load_pair_pieces(env, NB.normalize(dict(base, book='2-08고린도후서.txt')))
    pairs = [(p['verse'], p['body']) for p in pieces]
    assert pairs == [(11, '평안하라 입맞춤하라'), (11, 'Finally Greet with a kiss.'), (12, '문안하라'), (12, 'All the saints'),
                     (13, '은혜가'), (13, 'May the grace')]
    assert not missing and not extra
    _t, _e, _b, pieces, missing, extra = NB.load_pair_pieces(env, NB.normalize(dict(base, book='1-20잠언.txt')))
    assert extra == [(1, 3)] and missing == [(2, 1)]
    _t, _e, _b, pieces, missing, extra = NB.load_pair_pieces(               # 영어에 2장이 통째로 없다 — 한글만
        env, NB.normalize(dict(base, book='1-20잠언.txt', range_mode='chapter', ch_from=2)))
    assert [p['body'] for p in pieces] == ['다'] and missing == [(2, 1)]


def test_preset_keeps_look_only(tmp_path, monkeypatch):
    monkeypatch.setattr(NB, 'PRESET_PATH', str(tmp_path / '설정묶음.json'))
    data = NB.save_preset('큰 글씨', {'font_pt': 18, 'book': '1-20잠언.txt', 'out_name': 'x'})
    assert data['큰 글씨']['font_pt'] == 18
    assert 'book' not in data['큰 글씨'] and 'out_name' not in data['큰 글씨']
    assert NB.delete_preset('큰 글씨') == {}
    with pytest.raises(NB.UserError):
        NB.save_preset('', {})


# ── 오른쪽 필사형에 값 바꿔 넣기(render 는 고치지 않는다) ─────────────
PATCHED = ('FONT_PT', 'LETTER_SPACING_EM', 'LINE_MM', 'ORIG_PCT', 'HEADER_PT', 'DATE_PT', 'CHAP_SUB_INLINE',
           'base_css', '_page_html', 'usable_body_mm', '_avail_width_mm', 'page_css', 'PAGE_W_MM', 'PAGE_H_MM')


def test_orient_setting_and_name():
    """A4 세로(좁은 쪽 · 2026-11-16 친구) — 두 필사형 모두 · 이름에 「_세로」(가로판을 덮지 않게)."""
    assert NB.normalize({})['orient'] == 'landscape'
    with pytest.raises(NB.UserError):
        NB.normalize({'orient': 'square'})
    s = NB.normalize({'layout': 'below', 'orient': 'portrait', 'range_mode': 'chapter', 'ch_from': 1})
    assert NB.out_file_name(s, {'name': '개정개역4'}, {'name': '잠언'}) == '잠언_개정개역4_1장_아래쪽_세로.html'
    assert NB.ORIENTS['portrait'] == (210, 297)


def test_dictation_page_follows_paper_size(monkeypatch):
    assert 'size: A4 landscape' in D.page_css() and D.page_orient() == 'landscape'
    monkeypatch.setattr(R, 'PAGE_W_MM', 210)
    monkeypatch.setattr(R, 'PAGE_H_MM', 297)
    css = D.page_css()
    assert D.page_orient() == 'portrait' and 'size: A4 portrait' in css and 'width:210mm; height:297mm' in css
    assert D.width_mm() == 210 - 2 * R.MARGIN_MM


def test_patch_right_portrait(restore_render):
    s = NB.normalize({'layout': 'right', 'font_pt': 12, 'orient': 'portrait'})
    R.PAGE_W_MM, R.PAGE_H_MM = NB.ORIENTS['portrait']       # _apply_common 이 하는 일
    NB._patch_right(s)
    css = R.page_css()
    assert '@page { size: A4 portrait;' in css and 'size: A4 landscape' not in css
    assert 'width:210mm; height:297mm' in css
    assert R.orig_width_mm() == round((210 - 2 * R.MARGIN_MM) * R.ORIG_PCT / 100.0, 2)


@pytest.fixture
def restore_render(monkeypatch):
    for name in PATCHED:              # 끝나면 되돌린다(다른 시험이 render 를 쓴다)
        if hasattr(R, name):
            monkeypatch.setattr(R, name, getattr(R, name))


# ── 장이 바뀌면 — 다음 쪽에서 · 이어서(2026-11-16 친구) ─────────────────
def test_chapter_page_setting_per_layout():
    """꼴마다 따로 기억 — 기본은 지금까지 모양 그대로(오른쪽 = 다음 쪽에서 · 아래쪽 = 이어서)."""
    s = NB.normalize({})
    assert s['chap_new_page_right'] is True and s['chap_new_page_below'] is False
    s = NB.normalize({'chap_new_page_right': 0, 'chap_new_page_below': 'yes'})
    assert s['chap_new_page_right'] is False and s['chap_new_page_below'] is True
    assert not {'chap_new_page_right', 'chap_new_page_below'} & set(NB.LOOK_KEYS_EXCLUDED)   # 설정 묶음에 함께 간다


def _rp(ch, vs, lines, **kw):
    return dict({'chapter': ch, 'verse': vs, 'part': 0, 'lines': lines}, **kw)


def _cv(pages):
    return [[(p['chapter'], p['verse'], p['part']) for p in pg] for pg in pages]


def test_paginate_right_new_page_or_continue():
    ps = [_rp(1, 1, 5), _rp(1, 2, 5), _rp(2, 1, 5), _rp(2, 2, 5)]
    assert _cv(NB.paginate_right(ps, 17, True)) == [[(1, 1, 0), (1, 2, 0)], [(2, 1, 0), (2, 2, 0)]]
    cont = NB.paginate_right(ps, 17, False)
    assert _cv(cont) == [[(1, 1, 0), (1, 2, 0), (2, 1, 0)], [(2, 2, 0)]]
    # 쪽에는 원래 조각 그대로 — 장 표시 · 머리글 범위(「잠언 1:1 ~ 2:1」)가 장 번호를 쓴다
    assert all(any(p is q for q in ps) for pg in cont for p in pg)


def test_paginate_right_continue_keeps_pairs_and_names():
    """한영 · 영한 — 이어서여도 한 절의 짝(keep_with_next)은 한 쪽에 · 멈출 때 이름은 「장:절」 그대로."""
    a = [_rp(1, 1, 4, keep_with_next=True), _rp(1, 1, 4, part=1), _rp(2, 1, 4, keep_with_next=True), _rp(2, 1, 4, part=1)]
    assert [len(pg) for pg in NB.paginate_right(a, 17, False)] == [4]
    assert [len(pg) for pg in NB.paginate_right(a, 17, True)] == [2, 2]
    b = [_rp(1, 1, 6, keep_with_next=True), _rp(1, 1, 6, part=1), _rp(2, 1, 4, keep_with_next=True), _rp(2, 1, 4, part=1)]
    assert _cv(NB.paginate_right(b, 17, False)) == [[(1, 1, 0), (1, 1, 1)], [(2, 1, 0), (2, 1, 1)]]   # 남은 5줄에 짝 8줄 — 함께
    with pytest.raises(ValueError, match='2:1절'):
        NB.paginate_right([_rp(1, 1, 3), _rp(2, 1, 30)], 17, False)


def _it(kind, mm=10):
    return {'kind': kind, 'mm': mm, 'html': kind}


def test_paginate_items_chapter_new_page():
    items = [_it('chap'), _it('line'), _it('line'), _it('chap'), _it('line'), _it('line')]
    assert [len(pg) for pg in D.paginate_items(items, 100)] == [6]           # 옛 부름(dictation_enko) — 늘 이어서
    pages = D.paginate_items(items, 100, True)                               # 장마다 새 쪽 — 「2 장」이 맨 위
    assert [len(pg) for pg in pages] == [3, 3] and pages[1][0]['kind'] == 'chap'
    assert len(D.paginate_items(items[:3], 100, True)) == 1                   # 첫 장 앞에 빈 쪽을 만들지 않는다
    ps = [_it('head'), _it('chap'), _it('line'), _it('sub'), _it('line'), _it('head'), _it('chap'), _it('line')]
    pages = D.paginate_items(ps, 200, True)                                  # 시편 권 제목도 장과 함께 · 장 안 소제목은 그대로
    assert [[it['kind'] for it in pg] for pg in pages] == [['head', 'chap', 'line', 'sub', 'line'], ['head', 'chap', 'line']]


class _Stop(Exception):
    pass


def test_dictation_build_uses_chapter_new_page(monkeypatch):
    seen = []

    def fake_paginate(items, cap_mm, new_page=False):
        seen.append(new_page)
        raise _Stop()
    monkeypatch.setattr(D, 'fonts_used', lambda: [])
    monkeypatch.setattr(D, 'measure', lambda paras, chrome, lang='ko': (
        {i: [0] for i in range(len(paras))},
        {(i, h): 1 for i, p in enumerate(paras) for h in range(len(D.head_blocks(p)))}))
    monkeypatch.setattr(D, 'paginate_items', fake_paginate)
    for flag in (True, False):
        monkeypatch.setattr(D, 'CHAPTER_NEW_PAGE', flag)
        with pytest.raises(_Stop):
            D.build([_piece(1, 1, '가나', chapter_start=True)], '잠언', 'x.html', 'chrome')
    assert seen == [True, False]


def test_apply_below_sets_chapter_new_page(monkeypatch):
    for name in ('FONT_PT', 'LETTER_SPACING_EM', 'TEXT_MM', 'WRITE_MM', 'HEAD_PT', 'HEAD_MM', 'HEADER_PT', 'DATE_PT',
                 'SHOW_DATE', 'DATE_PREFIX', 'PARA_MARK', 'JUSTIFY', 'KEEP_WORDS', 'CHAP_SUB_INLINE', 'VERSE_BREAK',
                 'TEXT_COLOR', 'BIND_TOP_MM', 'BIND_LEFT_MM', 'BODY_FONT', 'BOLD_FONT', 'HEADER_FONT', 'FOOTER_FONT',
                 'FOOTER_LIKE_SUB', 'CHAPTER_NEW_PAGE'):
        monkeypatch.setattr(D, name, getattr(D, name))        # 끝나면 되돌린다
    assert D.CHAPTER_NEW_PAGE is False                         # 받아쓰기 처음부터의 모양(이어서)
    NB._apply_below(NB.normalize({'layout': 'below', 'chap_new_page_below': True}))
    assert D.CHAPTER_NEW_PAGE is True
    # (기본값은 defaults() 가 D.CHAPTER_NEW_PAGE 를 그때 읽는다 — 만들기는 늘 새 프로세스라 바뀐 값이 남지 않는다)
    NB._apply_below(NB.normalize({'layout': 'below', 'chap_new_page_below': False}))
    assert D.CHAPTER_NEW_PAGE is False


def test_booklet_sides_order():
    """가운데 접어 철하는 책의 면 차례 — 종이 s 의 앞면 (끝-2s, 1+2s) · 뒷면 (2+2s, 끝-1-2s) · 모자라는 쪽은 빈 쪽(None)."""
    import booklet as BK
    assert BK.sides(8) == [(8, 1), (2, 7), (6, 3), (4, 5)]
    assert BK.sides(4) == [(4, 1), (2, 3)]
    assert BK.sides(5) == [(None, 1), (2, None), (None, 3), (4, 5)]
    assert BK.sides(1) == [(None, 1), (None, None)]
    for n in range(1, 30):
        got = [x for side in BK.sides(n) for x in side if x]
        assert sorted(got) == list(range(1, n + 1))            # 모든 쪽이 꼭 한 번
        assert all((l is None or l % 2 == 0) and (r is None or r % 2 == 1) for l, r in BK.sides(n))  # 왼쪽 면 = 짝수 쪽


def _fake_print(n):
    pages = ''.join('<div class="page"><div class="hd">P%d</div></div>' % i for i in range(1, n + 1))
    return ('<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>@page { size: A4 portrait; margin: 0; }'
            '</style></head><body><div id="font-warn"></div>%s</body></html>' % pages)


def test_booklet_html_imposes_pages():
    import re
    import booklet as BK
    out, n, sides = BK.booklet_html(_fake_print(5), 'A4', 0)
    assert (n, sides) == (5, 4)
    assert out.count('<div class="sheet">') == 4 and '<div id="font-warn">' in out
    order = [re.findall(r'P(\d)', s) for s in out.split('<div class="sheet">')[1:]]
    assert order == [['1'], ['2'], ['3'], ['4', '5']]          # (빈, 1) (2, 빈) (빈, 3) (4, 5)
    assert '@page { size: A4 landscape' in out and 'scale(0.70707)' in out
    assert 'translateX' not in out                              # 제본 여백이 없으면 옮기지 않는다
    out3, _n, _s = BK.booklet_html(_fake_print(4), 'A3', 10)
    assert '@page { size: A3 landscape' in out3 and 'scale(1)' in out3
    assert '.slot.even > .page { transform:scale(1) translateX(-10mm)' in out3   # 왼쪽 면(짝수 쪽)은 안쪽이 오른쪽
    assert out3.index('class="slot even"') < out3.index('P4')
    with pytest.raises(SystemExit):
        BK.booklet_html('<html><body>쪽 없음</body></html>', 'A4', 0)


def test_wire_orders():
    """와이어 — A5 는 A4 한 면에 두 쪽 · 다 찍어 가운데를 잘라 왼쪽 묶음을 오른쪽 묶음 위에 얹으면 1쪽부터(cut & stack).
    종이 i 앞면 (2i+1, 2(S+i)+1) · 뒷면 (2(S+i)+2, 2i+2) — 짧은 쪽으로 넘기면 앞면 왼쪽 반의 뒤가 뒷면 오른쪽 반.
    A4 는 한 면에 한 쪽 · 읽는 차례(양면이라 짝수로 채운다)."""
    import booklet as BK
    assert BK.impose(8, 'wire-A5') == [(1, 5), (6, 2), (3, 7), (8, 4)]
    assert BK.impose(5, 'wire-A5') == [(1, 5), (None, 2), (3, None), (None, 4)]
    assert BK.impose(3, 'wire-A4') == [(1,), (2,), (3,), (None,)]
    assert BK.impose(8, 'A4') == BK.sides(8) and BK.impose(8, 'A3') == BK.sides(8)
    for n in range(1, 40):
        sd = BK.impose(n, 'wire-A5')
        assert sorted(x for side in sd for x in side if x) == list(range(1, n + 1))
        assert all(all(x is None or x % 2 == 1 for x in side) for side in sd[0::2])     # 앞면은 홀수 쪽
        assert all(all(x is None or x % 2 == 0 for x in side) for side in sd[1::2])     # 뒷면은 짝수 쪽
        left = [(sd[2 * i][0], sd[2 * i + 1][1]) for i in range(len(sd) // 2)]            # 왼쪽 반 낱장(앞, 뒤)
        right = [(sd[2 * i][1], sd[2 * i + 1][0]) for i in range(len(sd) // 2)]           # 오른쪽 반 낱장
        flat = [x for leaf in left + right for x in leaf if x]                              # 왼쪽 묶음 위에 오른쪽 묶음
        assert flat == list(range(1, n + 1))


def test_wire_booklet_html():
    import re
    import booklet as BK
    out, n, sides = BK.booklet_html(_fake_print(3), 'wire-A4', 7)
    assert (n, sides) == (3, 4) and '@page { size: A4 portrait' in out and 'scale(1)' in out
    assert [re.findall(r'P(\d)', s) for s in out.split('<div class="sheet">')[1:]] == [['1'], ['2'], ['3'], []]
    assert '.slot.even > .page { transform:scale(1) translateX(-7mm)' in out
    assert out.count('class="slot even"') == 1 and out.count('class="slot odd"') == 2   # 쪽 번호로 안쪽을 가른다(자리가 아니라)
    out5, n5, s5 = BK.booklet_html(_fake_print(8), 'wire-A5', 0)
    assert '@page { size: A4 landscape' in out5 and 'scale(0.70707)' in out5 and s5 == 4
    assert [re.findall(r'P(\d)', s) for s in out5.split('<div class="sheet">')[1:]] == [['1', '5'], ['6', '2'], ['3', '7'], ['8', '4']]
    assert '.sheet::before' in out5                    # 가운데 자를 자리 표시(와이어 A5 만)
    cut_rule = out5[out5.index('.sheet::before, .sheet::after'):].split('}')[0]
    assert 'z-index:1' in cut_rule                     # 쪽(흰 바탕 · transform 이라 따로 쌓임) 위에 — 없으면 위 금이 오른쪽 쪽 밑에 깔렸다(검토)
    assert '.sheet::before' not in BK.booklet_html(_fake_print(8), 'A4', 0)[0]
    with pytest.raises(SystemExit):
        BK.booklet_html(_fake_print(2), 'B5', 0)


def test_booklet_pdf_check(tmp_path):
    import booklet as BK
    p = tmp_path / 'b.pdf'
    page = b'<< /Type /Page /MediaBox [0 0 841.91998 594.95996] >>'
    p.write_bytes(b'%PDF-1.4 << /Type /Pages /Count 2 >> ' + page + page)
    assert BK.pdf_sides(str(p)) == (2, [(841.91998, 594.95996)] * 2)
    BK.check_pdf(str(p), 'A4', 2)
    with pytest.raises(SystemExit):
        BK.check_pdf(str(p), 'A4', 4)                           # 면 수가 다르면 멈춘다
    with pytest.raises(SystemExit):
        BK.check_pdf(str(p), 'A3', 2)                           # 종이 크기가 다르면 멈춘다


def test_booklet_settings_and_name():
    s = NB.normalize({})
    assert s['make_booklet'] is False and s['booklet_paper'] == 'A4'
    assert NB.normalize({'make_booklet': True, 'orient': 'landscape'})['make_booklet'] is False   # 세로만
    s = NB.normalize({'make_booklet': True, 'orient': 'portrait', 'booklet_paper': 'A3'})
    assert s['make_booklet'] is True and s['booklet_paper'] == 'A3'
    with pytest.raises(NB.UserError):
        NB.normalize({'make_booklet': True, 'orient': 'portrait', 'booklet_paper': 'B5'})
    assert NB.normalize({'make_booklet': False, 'booklet_paper': 'B5'})['booklet_paper'] == 'A4'  # 안 쓰는 칸은 막지 않는다
    assert NB.booklet_path(r'C:\x\잠언_개정개역4_아래쪽_세로.html', 'A4').endswith('잠언_개정개역4_아래쪽_세로_소책자.pdf')
    assert NB.booklet_path(r'C:\x\잠언.html', 'A3').endswith('잠언_소책자_A3.pdf')
    # 와이어(2026-11-16) — 제본 칸 · 와이어 책 크기 · 꼴 이름 · 파일 이름
    s = NB.normalize({})
    assert (s['booklet_bind'], s['wire_size']) == ('saddle', 'A5')
    on = {'make_booklet': True, 'orient': 'portrait'}
    assert NB.booklet_kind(NB.normalize(dict(on, booklet_paper='A3'))) == 'A3'
    assert NB.booklet_kind(NB.normalize(dict(on, booklet_bind='wire'))) == 'wire-A5'
    assert NB.booklet_kind(NB.normalize(dict(on, booklet_bind='wire', wire_size='A4', booklet_paper='B5'))) == 'wire-A4'
    for bad in ({'booklet_bind': 'glue'}, {'booklet_bind': 'wire', 'wire_size': 'B6'}):
        with pytest.raises(NB.UserError):
            NB.normalize(dict(on, **bad))
    assert NB.normalize({'booklet_bind': 'glue', 'wire_size': 'B6'})['booklet_bind'] == 'saddle'  # 끈 채면 막지 않는다
    assert NB.booklet_path(r'C:\x\잠언.html', 'wire-A5').endswith('잠언_소책자_와이어.pdf')
    assert NB.booklet_path(r'C:\x\잠언.html', 'wire-A4').endswith('잠언_소책자_와이어_A4.pdf')


def test_typed_name_cannot_end_like_booklet():
    """직접 적은 이름이 「_소책자」로 끝나면 그 보통 PDF 가 다른 날 만든 소책자 PDF 와 같은 이름이 되어 말없이 덮었다(2026-11-16 검토)."""
    base = NB.normalize({'layout': 'below', 'orient': 'portrait'})
    tr, bk = {'name': '개정개역4'}, {'name': '잠언'}
    for bad in ('잠언_소책자', '잠언_소책자.html', '잠언_소책자_A3', '잠언_소책자_a3 ', '잠언_소책자. ',
                '잠언_소책자_와이어', '잠언_소책자_와이어_A4'):
        with pytest.raises(NB.UserError):
            NB.out_file_name(dict(base, out_name=bad), tr, bk)
    assert NB.out_file_name(dict(base, out_name='소책자'), tr, bk) == '소책자.html'
    assert NB.out_file_name(dict(base, out_name='잠언_소책자용'), tr, bk) == '잠언_소책자용.html'
    assert NB.out_file_name(base, tr, bk) == '잠언_개정개역4_아래쪽_세로.html'      # 자동 이름은 늘 꼴 · 방향으로 끝난다
    assert all(NB.booklet_path(r'C:\x\a.html', p).endswith(('_소책자.pdf', '_소책자_A3.pdf')) for p in ('A4', 'A3'))


def test_swap_files_rolls_back_every_pdf(tmp_path, monkeypatch):
    """HTML · PDF · 소책자 PDF — 모두 바뀌거나 모두 옛것. 소책자 넣기가 실패하면 앞서 바꾼 PDF 도 옛것으로."""
    html, pdf, bk = tmp_path / '잠언.html', tmp_path / '잠언.pdf', tmp_path / '잠언_소책자.pdf'
    html.write_text('old', encoding='utf-8')
    pdf.write_bytes(b'OLD')
    bk.write_bytes(b'OLDB')
    wh, wp, wb = tmp_path / '_w.html', tmp_path / '_w.pdf', tmp_path / '_wb.pdf'
    wh.write_text('new', encoding='utf-8')
    wp.write_bytes(b'NEW')
    wb.write_bytes(b'NEWB')
    real = NB._swap_in

    def flaky(src, dst):                             # 소책자 자리에 넣을 때만 실패(PDF 보기가 열어 둔 것 흉내)
        if dst == str(bk):
            raise NB.UserError('잠김')
        return real(src, dst)
    monkeypatch.setattr(NB, '_swap_in', flaky)
    with pytest.raises(NB.UserError):
        NB._swap_files(str(wh), str(html), [(str(wp), str(pdf)), (str(wb), str(bk))])
    assert (html.read_text(encoding='utf-8'), pdf.read_bytes(), bk.read_bytes()) == ('old', b'OLD', b'OLDB')
    assert not [f for f in os.listdir(str(tmp_path)) if '옛것' in f]
    monkeypatch.setattr(NB, '_swap_in', real)
    wh.write_text('new', encoding='utf-8')           # 되돌릴 때 넣었던 새 PDF 는 치운다 — 만들기는 실패하면 작업 파일을 어차피 지운다
    wp.write_bytes(b'NEW')
    wb.write_bytes(b'NEWB')
    NB._swap_files(str(wh), str(html), [(str(wp), str(pdf)), (str(wb), str(bk))])
    assert (html.read_text(encoding='utf-8'), pdf.read_bytes(), bk.read_bytes()) == ('new', b'NEW', b'NEWB')
    assert not [f for f in os.listdir(str(tmp_path)) if '옛것' in f or f.startswith('_w')]


def test_preview_takes_following_chapters_when_short():
    """미리보기(앞 2쪽)는 첫 장이 짧으면 다음 장까지 — 장 나눔(다음 쪽에서 · 이어서)이 미리보기에서 보이게."""
    n = NB.PREVIEW_PIECES
    ps = ([_rp(1, v, 1) for v in range(1, 6)] + [_rp(2, v, 1) for v in range(1, n - 9)]
          + [_rp(3, v, 1) for v in range(1, 11)] + [_rp(4, v, 1) for v in range(1, 6)])
    assert NB.preview_chapters(ps) == {1, 2, 3}               # 3장에 들어설 때 아직 n 개 아래 · 4장 앞에서 넘는다
    assert NB.preview_chapters([_rp(1, v, 1) for v in range(1, n + 5)] + [_rp(2, 1, 1)]) == {1}
    assert NB.preview_chapters([_rp(7, 1, 1)]) == {7}


def test_patch_right_fonts_color_bind(restore_render):
    before = R.usable_body_mm()
    s = NB.normalize({'layout': 'right', 'font_pt': 12, 'body_font': 'fonts/NanumMyeongjo-400.woff',
                      'text_color': '#808080', 'bind_top_mm': 10, 'bind_left_mm': 5})
    NB._patch_right(s)
    css = R.base_css()
    assert "url('fonts/NanumMyeongjo-400.woff') format('woff')" in css
    assert "NotoSerifKR-400" not in css
    assert '.orig-col { color:#808080; }' in css
    assert R.usable_body_mm() == before - 10
    assert 'padding-top:23mm; padding-left:18mm;' in R.page_css()
    assert 'line-height:1.15' in R.page_css()     # 16pt 소제목 같은 바닥글이 칸 밖으로 안 나가게(render 가 싣는다)


@pytest.mark.parametrize('body,bold', [
    ('fonts/NotoSerifKR-700.woff', 'fonts/NanumGothic-700.woff'),   # 본문에 「본명조 굵게」
    ('fonts/NotoSerifKR-700.woff', 'fonts/NotoSerifKR-400.woff'),   # 맞바꿈
])
def test_patch_right_font_swap_each_slot_once(restore_render, body, bold):
    """두 자리를 한 번에 — 차례로 바꾸면 본문 자리까지 바뀌었다(검토 nb-1)."""
    NB._patch_right(NB.normalize({'layout': 'right', 'font_pt': 12, 'body_font': body, 'bold_font': bold}))
    css = R.base_css()
    import re
    faces = dict(re.findall(r"font-family:'(NSKB?)'; src:url\('([^']+)'\)", css))
    assert faces == {'NSK': body, 'NSKB': bold}


# ── 아래쪽 필사형 ─────────────────────────────────────────────────────
def _piece(ch, vs, body, **kw):
    p = {'book': '잠언', 'chapter': ch, 'verse': vs, 'subtitle': None, 'body': body, 'part': 0, 'verse_end': None,
         'heading': None, 'label': str(vs), 'chapter_start': False}
    p.update(kw)
    return p


def test_head_blocks_inline_and_separate(monkeypatch):
    p = {'heads': [('head', '제일권'), ('chap', '1 편'), ('sub', '다윗의 시')], 'tokens': []}
    monkeypatch.setattr(D, 'CHAP_SUB_INLINE', True)
    assert D.head_blocks(p) == [('head', '제일권'), ('chap', '1 편<span class="cs">다윗의 시</span>')]
    monkeypatch.setattr(D, 'CHAP_SUB_INLINE', False)
    assert [r for r, _h in D.head_blocks(p)] == ['head', 'chap', 'sub']


def test_paragraphs_marks_and_labels(monkeypatch):
    monkeypatch.setattr(D, 'VERSE_BREAK', True)
    monkeypatch.setattr(D, 'PARA_MARK', '\u25cb')
    paras = D.build_paragraphs([_piece(1, 1, '가나', chapter_start=True), _piece(1, 2, '다라')])
    assert len(paras) == 2                                   # 절마다 줄을 바꾼다
    assert '\u25cb' in paras[0]['tokens'][0]['html']         # ○ 는 진짜 문단 첫머리에만
    assert '\u25cb' not in paras[1]['tokens'][0]['html']
    assert '<sup>2)</sup>' in paras[1]['tokens'][0]['html']
    en = D.build_paragraphs([_piece(1, 1, 'In', chapter_start=True, lang='en', book='Proverbs')])
    assert '<sup>1</sup>' in en[0]['tokens'][0]['html']      # 영어는 「1)」이 아니라 「1」


def test_double_space_is_one_cell(monkeypatch):
    """두 칸 띄어쓰기(누가복음 20:42)를 끝 맞춤 칸에서 한 칸으로 — 1차는 한 칸 폭으로 잰다(검토 dc-1)."""
    monkeypatch.setattr(D, 'JUSTIFY', True)
    paras = D.build_paragraphs([_piece(20, 42, '가나  다라\t마', chapter_start=True)])
    assert [t['html'] for t in paras[0]['tokens'] if t['space']] == [' ', ' ']   # 공백 여럿 · 탭 → 한 칸씩
    # 남이 짠 토큰(dictation_enko)에 두 칸이 그대로 있어도 build_items 가 한 칸으로 만든다
    toks = [dict(t) for t in paras[0]['tokens']]
    toks.insert(2, dict(toks[2]))           # 가 나 ␣ ␣ 다 라 ␣ 마
    p = {'heads': [], 'tokens': toks}
    first = D.build_items([p], {0: [0, 7]}, 'ko')[0]    # 첫 줄 = 마지막 줄이 아니라 끝 맞춤
    assert first['html'].startswith('<div class="jl">')
    assert first['html'].count('<span> </span>') == 1


def test_build_items_old_call_still_works(monkeypatch):
    """dictation_enko.py(다른 세션)가 쓰는 옛 모양 — build_items(paras, breaks, lang) · 머리 칸 한 줄."""
    monkeypatch.setattr(D, 'CHAP_SUB_INLINE', True)
    paras = D.build_paragraphs([_piece(1, 1, '가나다', chapter_start=True, subtitle='솔로몬의 잠언')])
    old = D.build_items(paras, {0: [0]}, 'ko')
    assert [it['kind'] for it in old] == ['chap', 'line'] and old[0]['mm'] == D.HEAD_MM
    new = D.build_items(paras, {0: [0]}, 'ko', {(0, 0): 2})  # 잰 줄 수가 둘이면 두 줄 높이
    assert new[0]['mm'] == D.HEAD_MM * 2


def test_footer_check_is_horizontal_only():
    """바닥글은 가로 잘림만 — 16pt 이상 바닥글 글씨가 칸보다 커도 잘리지 않으니 막지 않는다(검토 dc-n1)."""
    probe = D.CHECK_PROBE
    assert "bad.push('FOOT'" in probe and 'scrollWidth > sp.clientWidth' in probe
    assert 'bottom > fb' not in probe


def test_footer_font_not_loaded_when_footer_empty(monkeypatch):
    """바닥글 글이 하나도 없으면 바닥글 서체를 싣지 않는다 — 안 쓰는 서체는 FONT 로 멈췄다(검토 dc-2)."""
    monkeypatch.setattr(D, 'FOOTER_FONT', 'fonts/NanumGothic-400.woff')
    for k in ('FOOTER_LEFT', 'FOOTER_CENTER', 'FOOTER_CENTER_EVEN', 'FOOTER_RIGHT'):
        monkeypatch.setattr(R, k, '')
    assert 'NSKF' not in D.page_css(3) and 'NSKF' not in D.page_css()
    monkeypatch.setattr(R, 'FOOTER_LEFT', 'God is Love')
    assert "font-family:'NSKF'" in D.page_css(3) and "font-family:'NSKF'" in D.page_css()


# ── 화면 서버 ─────────────────────────────────────────────────────────
def test_safe_parts_blocks_escapes():
    """파일 시스템에 닿기 전에 거른다 — 역슬래시 · 드라이브 · UNC · '..'(검토 sv-2 · sv-5)."""
    import ui
    assert ui.safe_parts('fonts/a.woff') == ['fonts', 'a.woff']
    for bad in ('fonts/..\\ui\\index.html', '\\\\attacker\\s\\x.pdf', '//h/s/x.pdf', 'C:/x.pdf', 'c:x.pdf',
                '../x.html', 'a//b.html', './a.html', ''):
        assert ui.safe_parts(bad) is None, bad


def test_cookie_value_survives_odd_cookies():
    """127.0.0.1 의 다른 도구가 남긴 이상한 쿠키 하나 때문에 비밀값을 못 찾지 않는다(검토 sv-n1)."""
    import ui
    for header in ('abc; nbui_8770=T', 'nbui_8770=T; abc', 'x={"a":1}; nbui_8770=T', 'a=b c; nbui_8770=T',
                   'path=/x; nbui_8770=T', 'lang=한; nbui_8770=T', 'nbui_8771=U; nbui_8770=T'):
        assert ui.cookie_value(header, 'nbui_8770') == 'T', header
    assert ui.cookie_value('', 'nbui_8770') == '' and ui.cookie_value(None, 'nbui_8770') == ''


def test_stale_server_warns_after_code_changes(tmp_path, monkeypatch):
    """서버를 켠 뒤 프로그램 파일이 바뀌면 화면에 「다시 열어 주세요」 — 옛 서버 기본값에 새 설정 칸이 없어 「장이 바뀌면」이
    오른쪽도 「이어서」로 굳었다(2026-11-16 검토)."""
    import ui
    # 진짜 목록 — 화면(index.html) · 서버 · 설정 · 두 꼴 파일이 다 든다
    assert {'ui.py', 'notebook.py', 'dictation.py', 'booklet.py', 'render.py', 'paginate.py',
            os.path.join('ui', 'index.html')} <= set(ui.CODE_FILES)
    assert ui.code_signature() == ui.STARTED_SIG                       # 켠 뒤 안 바뀌었으면 경고 없음
    f = tmp_path / 'notebook.py'
    f.write_text('a', encoding='utf-8')
    monkeypatch.setattr(ui, 'HERE', str(tmp_path))
    monkeypatch.setattr(ui, 'CODE_FILES', ('notebook.py', 'ui.py'))      # ui.py 는 없는 파일 — 그래도 멈추지 않는다
    before = ui.code_signature()
    f.write_text('ab', encoding='utf-8')
    assert ui.code_signature() != before
    monkeypatch.setattr(ui, 'STARTED_SIG', before)
    assert ui.STALE_WARNING in ui.state()['warnings']
    monkeypatch.setattr(ui, 'STARTED_SIG', ui.code_signature())
    assert ui.STALE_WARNING not in ui.state()['warnings']


def test_resolve_inside_and_job_url(tmp_path):
    import ui
    out = tmp_path / '인쇄용'
    (out / '_미리보기').mkdir(parents=True)
    f = out / '_미리보기' / '미리보기.html'
    f.write_text('x', encoding='utf-8')
    assert ui.resolve_inside(str(out), ['_미리보기', '미리보기.html']) == os.path.realpath(str(f))
    url = ui.job_url('abc123', str(out), str(f))
    assert url.startswith('/files/job/abc123/') and url.endswith('.html') and '%' in url
    assert ui.job_url('abc123', str(out), str(tmp_path / '밖.html')) is None


def test_booklet_cover_pages():
    """표지 · 끝장 — 뒷장이 늘 마지막 쪽 · 빈 쪽은 그 앞 · 총 쪽은 4의 배수(중철) · 이름 자리는 큰 동그라미 셋."""
    import booklet as BK
    import cover as CV
    chs = list(range(1, 32))
    for style in CV.BACK_STYLES:
        back, last = CV.back_pages('잠언', chs, '장', style, '105')
        extra = {'front': CV.front_pages('잠언', chs, '장', '개역개정'), 'back': back, 'last': last, 'blank': CV.blank_page()}
        for n in (1, 4, 5, 9):
            out, total, _sides = BK.booklet_html(_fake_print(n), 'A4', 0, extra)
            assert total % 4 == 0 and total == n + 3 + (-(n + 3 + 1)) % 4 + 1, (n, total)
            seq = BK.wrap_pages(['B%d' % i for i in range(1, n + 1)], 'A4', extra)
            assert seq[0] == extra['front'][0] and seq[-1] == last and seq[2:2 + n] == ['B%d' % i for i in range(1, n + 1)]
            assert seq[2 + n] == back[0] and all(x == extra['blank'] for x in seq[3 + n:-1])
            assert 'backcover' in out and 'finishpage' in out and 'titlepage' in out
        assert BK.booklet_html(_fake_print(3), 'wire-A4', 0, extra)[1] % 2 == 0
    assert BK.booklet_html(_fake_print(5), 'A4', 0)[1] == 5          # extra 없으면 본문만
    front = CV.front_cover('잠언', chs, '장', '개정개역4')
    assert front.count('border-radius:50%') == 3 and '(은)는' in front and '1~31장' not in front and '개정개역4' not in front and '개정개역' in front and '210mm' in front
    assert 'QR' in CV.back_cover('app') or CV.qr_src() == ''
    assert '시편 119편 11절' in CV.back_cover('church', '11') and '시편 119편 105절' in CV.back_cover('church', 'x')
    assert CV.range_label([3], '장') == '3장' and CV.range_label(chs, '편') == '1~31편'
    s = NB.normalize({'booklet_cover': True, 'cover_pdf': True, 'back_style': 'zzz', 'back_verse': '1'})
    assert s['cover_pdf'] is True and s['back_style'] == 'church' and s['back_verse'] == '103'


def test_covers_only_entry_points():
    """「표지 · 뒷장만 만들기」 — notebook.build_covers 와 화면 서버의 covers 표시 · 명령줄 --covers 가 이어져 있나(크롬은 안 부른다)."""
    import inspect
    import ui as UI
    assert callable(NB.build_covers) and '--covers' in inspect.getsource(NB.main)
    j = UI.Job(False, {}, True)
    assert j.covers is True and UI.Job(True).covers is False
    assert "cmd.append('--covers')" in inspect.getsource(UI.run_job)


def test_cover_verse_candidates():
    """책마다 표지 말씀 후보 — 66권 모두 있고, 두 번역본(NIV 의 「아가서」 이름 차이 포함) 어디서나 본문에서 찾아진다 · 각주 표시는 뗀다."""
    import cover as CV
    import cover_verses as CVS
    assert len(CVS.VERSES) == 66 and CVS.parse_ref('3:5-6') == (3, 5, 6) and CVS.parse_ref('3:1') == (3, 1, 1)
    assert CVS.ref_label('시편', '23:1') == '시편 23편 1절' and CVS.ref_label('잠언', '3:5-6') == '잠언 3장 5~6절'
    assert CVS.ref_label('Proverbs', '3:5-6', True) == 'Proverbs 3:5-6'
    pieces = [{'chapter': 3, 'verse': 18, 'body': '영광이 그에게 있을지어다3)'}, {'chapter': 3, 'verse': 19, 'body': '다음'}]
    assert CVS.pick_text(pieces, '3:18') == '영광이 그에게 있을지어다' and CVS.pick_text(pieces, '3:18-19').endswith('다음')
    assert CVS.pick_text(pieces, '9:9') == ''
    env = NB.get_env()
    for tr in NB.translations(env):
        for b in tr['books']:
            got = {o['ref'] for o in NB.cover_verse_options(env, tr['id'], b['file'])}
            assert got == set(CVS.by_canon(b['canon'])) and got, (tr['id'], b['name'])
    # 타이틀을 직접 적으면 범위 · 진도 표를 뺀다 / 말씀을 직접 쓸 수 있다
    s = NB.normalize({'cover_title': '잠언 · 전도서', 'cover_verse': 'custom', 'cover_verse_text': '범사에 기한이 있고', 'cover_verse_ref': '전도서 3장 1절'})
    assert s['cover_title'] == '잠언 · 전도서'
    front = CV.front_cover('잠언 · 전도서', [1, 2], '장', '개정개역4', ('범사에 기한이 있고', '전도서 3장 1절'), False)
    assert '전도서 3장 1절' in front and '1~2장' not in front and '성도님께 주시는 말씀' in front
    assert 'titlepage' in CV.title_page('잠언 · 전도서', [1, 2], '장', False) and 'width:12mm; height:12mm' not in CV.title_page('잠언', [1, 2], '장', False)
    import pytest
    with pytest.raises(NB.UserError):
        NB.normalize({'cover_verse_text': 'x' * 301})


def test_cover_landscape_and_five_lines():
    """표지 — 「지혜 있는 ◯◯◯(은)는」 + 말씀 줄 + 위치 · 세로/가로 · 로고는 가운데."""
    import cover as CV
    lines = CV.break_lines('너는 마음을 다하여 여호와를 신뢰하고 네 명철을 의지하지 말라 너는 범사에 그를 인정하라 그리하면 네 길을 지도하시리라')
    assert 2 <= len(lines) <= 4 and ' '.join(lines).split() == '너는 마음을 다하여 여호와를 신뢰하고 네 명철을 의지하지 말라 너는 범사에 그를 인정하라 그리하면 네 길을 지도하시리라'.split()
    assert len(CV.break_lines('태초에 하나님이 천지를 창조하시니라')) == 2
    por = CV.front_cover('잠언', [1, 2], '장', '개정개역4', ('말씀 본문 입니다', '잠언 1장 1절'))
    lan = CV.front_cover('잠언', [1, 2], '장', '개정개역4', ('말씀 본문 입니다', '잠언 1장 1절'), True, '믿음의', True)
    assert 'width:210mm; height:297mm' in por and 'width:297mm; height:210mm' in lan
    assert '성도님께 주시는 말씀' in por and '믿음의' in lan and por.count('border-radius:50%') == 3 and lan.count('border-radius:50%') == 3
    assert '(은)는' in lan
    for style in CV.BACK_STYLES:
        assert 'width:297mm; height:210mm' in CV.back_cover(style, '105', True) and 'width:210mm; height:297mm' in CV.back_cover(style, '105')
    s = NB.normalize({'cover_orient': 'zzz', 'cover_lead': '지혜 있는'})
    assert s['cover_orient'] == 'portrait' and s['cover_lead'] == ''          # 옛 기본값은 「말씀에서 자동」으로


def test_cover_top_label_by_layout():
    import cover as CV
    assert CV.top_label('right') == '성경말씀 필사노트 · 오른쪽 필사형' and CV.top_label('below') == '성경말씀 필사노트 · 아래쪽 필사형'
    assert CV.top_label('') == '성경말씀 필사노트'
    f = CV.front_cover('잠언', [1], '장', '', None, True, '지혜 있는', False, 'below')
    assert '성경말씀 필사노트 · 아래쪽 필사형' in f and '제자양육부' not in f


def test_cover_name_slot_from_verse():
    """이름 자리(◯◯◯)를 말씀에서 만든다 — 「…하는 자는 / 너는」만 동그라미로 옮기고 나머지 글자는 그대로."""
    import cover as CV
    assert CV.verse_form('지혜 있는 자는 궁창의 빛과 같이 빛날 것이요') == ('지혜 있는', '(은)는', '궁창의 빛과 같이 빛날 것이요')
    assert CV.verse_form('복 있는 사람은 악인들의 꾀를 따르지 아니하며')[:2] == ('복 있는', '(은)는')
    assert CV.verse_form('오직 여호와를 앙망하는 자는 새 힘을 얻으리니') == ('오직 여호와를 앙망하는', '(은)는', '새 힘을 얻으리니')
    assert CV.verse_form('너는 마음을 다하여 여호와를 신뢰하고') == ('', '(은)는', '마음을 다하여 여호와를 신뢰하고')
    assert CV.verse_form('네가 가는 길을 그가 아시나니')[:2] == ('', '(이)가')
    assert CV.verse_form('태초에 하나님이 천지를 창조하시니라') == ('', '성도님께 주시는 말씀', '태초에 하나님이 천지를 창조하시니라')
    assert CV.verse_form('너는 가라', '믿음의') == ('믿음의', '(은)는', '너는 가라')           # 직접 적으면 그대로
    assert CV.trans_label('개정개역4') == '개정개역' and CV.trans_label('NIV') == 'NIV' and CV.trans_label('') == ''
    f = CV.front_cover('다니엘', [12], '장', '개정개역4', ('지혜 있는 자는 궁창의 빛과 같이 빛날 것이요', '다니엘 12장 3절'))
    assert '지혜 있는' in f and '(은)는' in f and '지혜 있는 자는' not in f and f.count('border-radius:50%') == 3


def test_cover_verse_hand_line_breaks():
    """표지 말씀에 「|」 를 넣으면 거기서 줄을 바꾼다(민수기 6장 24~26절 · 2026-12-18 친구)."""
    import cover as CV
    html = CV.front_cover('민수기', [], '', '개정개역4',
                          ('여호와는 네게 복을 주시고|너를 지키시기를 원하며|여호와는 그의 얼굴을', '민수기 6장 24~26절'))
    assert '|' not in html
    assert html.count('지키시기를 원하며') == 1 and '여호와는 그의 얼굴을' in html
    assert '<br>' in html


def test_cover_verse_backslash_slot_and_ref():
    """말씀 한 칸에 「\\」 줄바꿈 · 「OOO」 이름 자리 · 맨 끝 위치를 다 적어도 된다(2026-12-18 친구)."""
    import cover as CV
    t = '여호와는 OOO에게 복을 주시고\\너를 지키시기를 원하며\\평강 주시기를 원하노라\\ 할지니라 하라\\민수기 6장 24~26절'
    lines, text, ref = CV.split_verse(t)
    assert '민수기 6장 24~26절' not in lines and lines[-1] == '할지니라 하라' and ref == '민수기 6장 24~26절'
    html = CV.front_cover('민수기', [], '', '개정개역4', (t, ''))
    assert '\\' not in html and html.count('<br>') == 3 and '민수기 6장 24~26절' in html
    assert CV.split_verse('가\\나', '민수기 6장')[2] == '민수기 6장'
