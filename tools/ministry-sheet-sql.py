# -*- coding: utf-8 -*-
"""2027 사역 목록 — 「사역소개(앱)」 엑셀 시트를 DB 반영 SQL 로 뽑는다(2026-10-25 친구 「반영해 주세요」).

자료: 자료/사역신청/2027년사역신청(20271025).xlsx 의 「사역소개(앱)」 시트
      열 = 부서순번 · 팀명순번 · 부서 · 팀명 · 사역내용 및 소개 · 사역시간 · 주일(Y) · 임명직
출력: supabase/ministry_catalog_2027_sheet.sql

규칙
  · 팀명에 「-」 가 있으면 앞은 묶음(group_name), 뒤는 팀 — 「사역팀-운영」 → 묶음 사역팀 · 팀 운영(첫 「-」 에서만 자른다: 「어와나-스팍스/티엔티」)
  · 「임명직」 열이 임명직이면 kind='appoint'(성도님이 신청하지 않는 회색 칸) · 그 밖은 apply · 임명직 줄의 사역시간(「임명직」)은 시간 칸에 싣지 않는다
  · 열은 **머리 이름으로** 읽는다(2026-10-25 시트에 「순번」 열이 맨 앞에 생겨 열 위치가 밀렸다 · 머리 앞뒤 공백은 뗀다)
  · 「주일」 열 Y → day_sun=true · 「사역시작시간」·「사역종료시간」(시각 칸)은 **주일 Y 줄에만** 싣는다(DB 제약 ministry_catalog_time_sun_chk — 주일이 아니면 시각을 못 둔다 ·
    주일이 아닌 줄의 시각은 버리고 알린다 — 교회학교 전도 수요일 12~15시, 친구 「시각 칸을 지음」)
  · 요일은 「사역시간」 글자에서 읽는다(2026-10-25 친구) — 「(수)」·「수요」 → day_week(앱 필터 「수요일」) · 「(금)」·「금요」 → day_fri(「금요일」). 목·토·화는 필터 칩이 없어 읽지 않는다
  · SHEET_TIME_OVERRIDE — 시트 시각을 고쳐 싣는 줄(주일예배찬양 08:00~10:30 은 2부만 덮어 08:00~16:00 · 친구 「예」 · ⚠️ 시트도 같이 고쳐 두면 이 줄은 지워도 된다)
  · 주기(freq)는 시트에 열이 없어 「사역시간」 글자에서 읽는다(친구 2026-10-25 · 앱 필터 「얼마나 자주」 + 값이 채워진 팀 비율 장치 — 모든 팀에 하나는 있어야 한다):
      그때그때 = 「수시로·필요시·장례시」 + 「년 N회·상/하반기·하반기·봄/가을」(행사성 — 친구 「그때그때」) · 격주 = 「격주」 · 매주 = 그 밖 전부(임명직 줄 포함)
      ⚠️ 그때그때인 팀은 매주를 **끈다**(친구 「네」) — 단 「주일·(수)·(금)·매주·예배」 같은 매주 글자가 함께 있으면(주차안내 「주일 및 필요시」) 둘 다 체크
      매달은 읽지 않는다(글자가 없다). 전에 있던 예시 값은 비운다
  · 셀 안의 줄바꿈은 <br> (하는 일 칸은 HTML 을 받는다 — 새가족부 설명이 이미 그렇다)
  · sort_order = 시트 줄 차례(0부터)
  · ⚠️ 만든 SQL 은 반복해 돌려도 안전하다 — 신청(ministry_orders)은 건드리지 않고, 신청이 걸린 팀은 지우지 않는다
⚠️ 2026-11-22 부터 쓰지 않는다(친구 결정) — 2027 목록의 원본은 이제 교회 어드민 「🗂️ 사역팀 정보」다
   (팀 이름 · 신청직/임명직 · 설명을 어드민에서 고친다). 이 도구는 팀을 **이름**으로 맞추므로, 어드민에서
   이름을 바꾼 뒤 돌리면 옛 이름 팀이 새로 생기고 바꾼 팀은 (신청이 없으면) 지워지며, 임명직 · 차례도 시트로 되돌아간다.
   그래서 --force 없이는 멈춘다. 꼭 돌려야 하면 먼저 운영 DB 목록을 시트에 옮겨 맞춘 뒤 --force 로.
사용법: python tools/ministry-sheet-sql.py [엑셀경로] --force
"""
import datetime
import glob
import io
import os
import re
import sys

import openpyxl

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..')
YEAR = 2027
OUT = os.path.join(ROOT, 'supabase', 'ministry_catalog_2027_sheet.sql')
SHEET = '사역소개(앱)'
if '--force' not in sys.argv[1:]:
    sys.exit('멈춤: 2026-11-22 부터 2027 사역 목록의 원본은 교회 어드민이다. 이 도구를 돌리면 어드민에서 고친 '
             '팀 이름 · 임명직 · 차례가 시트 값으로 되돌아간다. 맨 위 설명을 읽고, 꼭 필요하면 --force 를 붙인다.')
ARGS = [a for a in sys.argv[1:] if a != '--force']
src = ARGS[0] if ARGS else (glob.glob(os.path.join(ROOT, '자료', '사역신청', '2027년사역신청*.xlsx')) or [''])[0]
if not src or not os.path.exists(src):
    sys.exit('엑셀을 찾지 못했다: 자료/사역신청/2027년사역신청*.xlsx')

# 담당자가 화면에서 직접 쓴 설명·시간은 시트로 덮지 않는다(방송실·새가족부 4팀 — 2026-10-25 확인)
PROTECT = [('방송전산부', '', '방송실운영'), ('새가족부', '', '운영'), ('새가족부', '', '새가족영접'),
           ('새가족부', '', '새가족정착'), ('새가족부', '', '이단대응')]
# 이름이 바뀌는 줄 — 같은 줄을 이름만 바꿔 담당 한 줄·필요 인원·섬기는 분·「하나만 신청」을 지킨다 (committee, 옛 group, 옛 team) → (새 group, 새 team)
RENAMES = [
    (('교육위원회', '사랑부·어와나', '퍼글'), ('어와나', '퍼플')),
    (('교육위원회', '사랑부·어와나', '커비'), ('어와나', '커비')),
    (('교육위원회', '사랑부·어와나', '스팍스/티엔티'), ('어와나', '스팍스/티엔티')),
    (('교육위원회', '사랑부·어와나', '트랙/저니'), ('어와나', '트랙/저니')),
    (('방송전산부', '', '방송실 운영'), ('', '방송실운영')),
    (('제자양육부', '', '신앙운동'), ('신앙운동', '신앙운동팀')),
    (('교회봉사부', '', '카페운영'), ('', '데코팀')),   # 2026-11-22 친구 「카페운영 → 데코팀」
    # 2026-11-22 친구 「제자양육부 팀 수정」 — 부르심반(1단계) → 1단계 · 동행반(2단계) → 2단계 · 사명반(3단계) → 학사관리 · 5060하프타임 → 전교인운동
    (('제자양육부', '단계별 제자양육', '부르심반(1단계)'), ('단계별 제자양육', '1단계')),
    (('제자양육부', '단계별 제자양육', '동행반(2단계)'), ('단계별 제자양육', '2단계')),
    (('제자양육부', '단계별 제자양육', '사명반(3단계)'), ('단계별 제자양육', '학사관리')),
    (('제자양육부', '단계별 제자양육', '5060하프타임'), ('단계별 제자양육', '전교인운동')),
]
# 시트(엑셀)의 팀명을 고쳐 읽는 줄 — 엑셀은 친구 파일이라 손대지 않고 여기서 바꾼다. (부서, 시트 팀명) → 새 팀명
#   ⚠️ 엑셀도 같은 이름으로 고쳐 두면 이 줄은 지운다(안 지워도 결과는 같다).
SHEET_TEAM_OVERRIDE = {('교회봉사부', '카페운영'): '데코팀',   # 2026-11-22 친구
                       ('제자양육부', '단계별 제자양육-부르심반(1단계)'): '단계별 제자양육-1단계',
                       ('제자양육부', '단계별 제자양육-동행반(2단계)'): '단계별 제자양육-2단계',
                       ('제자양육부', '단계별 제자양육-사명반(3단계)'): '단계별 제자양육-학사관리',
                       ('제자양육부', '단계별 제자양육-5060하프타임'): '단계별 제자양육-전교인운동'}
# 부서 이름이 바뀌는 것 — (옛 부서, 새 부서) · 그 부서의 팀을 모두 옮긴다(id · 신청 그대로) · 시트도 새 부서로 고쳐 읽는다
COMMITTEE_RENAMES = [('L-12부', '목양부')]   # 2026-11-22 친구 「L-12부 → 목양부」(처음엔 「목양지원」으로 받았다가 바로잡음)
# 시트(엑셀)에서 읽지 않는 팀 — 시트에 없으면 ③ 에서 지워진다(신청이 걸린 팀은 남는다) · (시트 부서, 시트 팀명)
SHEET_SKIP = {('L-12부', '소그룹 리더교육'), ('총무부', '상담실'), ('시설부', '안전관리')}   # 2026-11-22 친구 「소그룹 리더교육은 삭제」 · 「총무부 상담실 삭제」 · 「시설부 안전관리 삭제」
# 팀 하나를 다른 부서로 옮기는 것 — (시트 부서, 시트 팀명) → 새 부서 · 같은 줄(id · 신청 그대로) · 없는 부서면 새 부서가 된다
TEAM_MOVES = {('M-12부', '주차안내'): '차량부'}   # 2026-11-22 친구 「M-12 의 주차안내를 차량부로 빼주세요」
# 시트에 없는 팀을 더하는 것 — (이 팀 바로 뒤에 (부서, 묶음, 팀), 새 줄) · 엑셀에 넣으면 이 줄은 지운다
SHEET_ADD = [
    (('희망의복지재단', '복지재단', '고척 재미난 지역아동센터'),
     dict(committee='희망의복지재단', group='복지재단', team='카페운영', kind='apply', schedule='필요시', desc='카페운영에 관한 제반활동',
          sun=False, fri=False, week=False, wk=False, bi=False, ah=True, tf=None, tt=None, option='')),
]   # 2026-11-22 친구 「희망의 복지재단 → 복지재단 → 카페운영 추가」(내용은 옛 교회봉사부 카페운영 것)
OPTION_NOTE = {'어와나': '어와나 4개 중 하나만 신청'}   # 묶음 → 안내(전에 있던 것 그대로)
SHEET_TIME_OVERRIDE = {('찬양부', '', '주일예배찬양'): ('08:00', '16:00')}   # 2부·3부·오후찬양 — 시트의 08:00~10:30 은 2부만 덮는다


def q(s):
    return "'" + (s or '').replace("'", "''") + "'"


def cell(v):
    s = '' if v is None else str(v).replace('\r\n', '\n').strip()
    s = s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
    return s.replace('\n', '<br>')


wb = openpyxl.load_workbook(src, data_only=True)
ws = wb[SHEET]
# 머리 이름 → 열 번호(앞뒤 공백을 뗀다 — 「 사역시작시간」처럼 공백이 붙은 머리가 있다)
hdr = {str(c.value).strip(): i for i, c in enumerate(ws[1]) if c.value is not None}
for need in ('부서', '팀명', '사역내용 및 소개', '사역시간', '주일', '임명직', '사역시작시간', '사역종료시간'):
    assert need in hdr, '시트에 「%s」 열이 없다 — 머리: %s' % (need, list(hdr))


def col(r, name):
    i = hdr[name]
    return r[i] if i < len(r) else None


def hhmm(v):
    if v is None or v == '':
        return None
    if isinstance(v, (datetime.time, datetime.datetime)):
        return v.strftime('%H:%M')
    t = str(v).strip()
    m = re.fullmatch(r'(\d{1,2}):(\d{2})(?::\d{2})?', t)
    assert m, '시각 꼴이 아니다: %r' % t
    return '%02d:%s' % (int(m.group(1)), m.group(2))


rows = []
dropped = []   # 주일이 아닌데 시각이 적힌 줄(DB 에 못 둔다)
for r in ws.iter_rows(min_row=2, values_only=True):
    com, name = str(col(r, '부서') or '').strip(), str(col(r, '팀명') or '').strip()
    if not com or not name:
        continue
    if (com, name) in SHEET_SKIP:
        continue
    moved = TEAM_MOVES.get((com, name))
    name = SHEET_TEAM_OVERRIDE.get((com, name), name)
    com = moved or dict(COMMITTEE_RENAMES).get(com, com)
    grp, team = name.split('-', 1) if '-' in name else ('', name)
    appoint = str(col(r, '임명직') or '').strip() == '임명직'
    when = cell(col(r, '사역시간'))
    sun = str(col(r, '주일') or '').strip().upper() == 'Y'
    tf, tt = hhmm(col(r, '사역시작시간')), hhmm(col(r, '사역종료시간'))
    assert bool(tf) == bool(tt), '시작·종료 한쪽만 있다: %s' % name
    if tf and tt:
        assert tf < tt, '시작이 종료보다 늦다: %s %s~%s' % (name, tf, tt)
    key = (com, grp.strip(), team.strip())
    if key in SHEET_TIME_OVERRIDE:
        tf, tt = SHEET_TIME_OVERRIDE[key]
    if tf and not sun:
        dropped.append((name, tf, tt))
        tf = tt = None
    if sun and not (tf and tt):
        tf = tt = None   # 시각을 안 적은 주일 줄 — 시각 칸은 비운다
    plain = re.sub(r'<br>', ' ', when)
    bi = '격주' in plain
    ah = bool(re.search(r'수시로|필요시|장례시|년\s*\d|상/하반기|하반기|봄/가을', plain))
    wk_mark = bool(re.search(r'주일|\(수\)|\(금\)|매주|예배', plain))
    wk = (not ah and not bi) or (ah and wk_mark)   # 그때그때·격주가 아니면 매주 · 그때그때여도 매주 글자가 함께면 둘 다
    rows.append(dict(committee=com, group=grp.strip(), team=team.strip(), kind='appoint' if appoint else 'apply',
                     schedule='' if (appoint and when == '임명직') else when, desc=cell(col(r, '사역내용 및 소개')),
                     sun=sun, fri=bool(re.search(r'\(금\)|금요', plain)), week=bool(re.search(r'\(수\)|수요', plain)),
                     wk=wk, bi=bi, ah=ah,
                     tf=tf, tt=tt, option=OPTION_NOTE.get(grp.strip(), '')))

for after, nr in SHEET_ADD:
    at = next(k for k, r_ in enumerate(rows) if (r_['committee'], r_['group'], r_['team']) == after)
    rows.insert(at + 1, nr)
keys = [(r['committee'], r['group'], r['team']) for r in rows]
assert len(keys) == len(set(keys)), '같은 팀이 두 줄이다: %s' % [k for k in keys if keys.count(k) > 1]
for k in PROTECT:
    assert k in keys, '보호할 팀이 시트에 없다: %s' % (k,)

L = []
L.append("-- 2027 사역 목록 — 「사역소개(앱)」 시트 반영 (%d팀) — tools/ministry-sheet-sql.py 가 만든다. 손으로 고치지 말 것." % len(rows))
L.append("-- 자료: 자료/사역신청/%s (친구 2026-10-25 「반영해 주세요」)" % os.path.basename(src))
L.append("-- 실행 순서: 개발(ktpwthwqzgcqcrmsafdo) → 운영(xnomlgydifiqiybervtf). 반복해 돌려도 안전하다(신청은 건드리지 않는다).")
L.append("-- ⚠️ 이 파일은 신청(ministry_orders)을 지우지 않는다 — 테스트 신청을 비우는 일은 이 파일 밖에서 따로 했다(2026-10-25 · 운영 7건).")
L.append("-- 하는 일: ① 이름이 바뀌는 줄은 이름만 바꾼다(id·담당 한 줄·필요 인원·섬기는 분을 지킨다) ② 시트 %d팀을 upsert(시간·하는 일·요일은 시트가 이긴다 — 단 담당자가 쓴 5팀의 하는 일·시간은 지킨다)" % len(rows))
L.append("--          ③ 시트에 없는 팀은 신청이 없는 것만 지운다 ④ 「예시」 표시가 붙은 담당 한 줄(홍길동)을 비운다.")
L.append("-- 되돌리는 법: 없음(옛 값은 운영 백업 JSON 이 PC 에 있다 — 저장소 밖).")
L.append("")
L.append("begin;")
L.append("set local lock_timeout = '5s';")
L.append("")
L.append("-- ① 이름만 바뀌는 줄")
for oc, nc in COMMITTEE_RENAMES:
    L.append("update public.ministry_catalog set committee = %s where year = %d and committee = %s;" % (q(nc), YEAR, q(oc)))
for (oc, nm), nc in TEAM_MOVES.items():
    og, ot = nm.split('-', 1) if '-' in nm else ('', nm)
    L.append("update public.ministry_catalog set committee = %s where year = %d and committee = %s and group_name = %s and team = %s;"
             % (q(nc), YEAR, q(oc), q(og.strip()), q(ot.strip())))
for (c, g, t), (ng, nt) in RENAMES:
    L.append("update public.ministry_catalog set group_name = %s, team = %s where year = %d and committee = %s and group_name = %s and team = %s;"
             % (q(ng), q(nt), YEAR, q(c), q(g), q(t)))
L.append("")
L.append("-- ② 시트 반영")
L.append("insert into public.ministry_catalog")
L.append("  (year, committee, group_name, team, kind, schedule_note, desc_note, capacity_note, option_note, sort_order,")
L.append("   day_sun, day_fri, day_sat, day_week, time_from, time_to, freq_weekly, freq_biweekly, freq_monthly, freq_adhoc)")
L.append("values")
vals = []
for i, r in enumerate(rows):
    b = lambda v: 'true' if v else 'false'
    vals.append("  (%d, %s, %s, %s, %s, %s, %s, '', %s, %d, %s, %s, false, %s, %s, %s, %s, %s, false, %s)" % (
        YEAR, q(r['committee']), q(r['group']), q(r['team']), q(r['kind']), q(r['schedule']), q(r['desc']),
        q(r['option']), i, b(r['sun']), b(r['fri']), b(r['week']),
        q(r['tf']) if r['tf'] else 'null', q(r['tt']) if r['tt'] else 'null', b(r['wk']), b(r['bi']), b(r['ah'])))
L.append(",\n".join(vals))
prot = ", ".join("(%s, %s, %s)" % (q(c), q(g), q(t)) for c, g, t in PROTECT)
L.append("on conflict (year, committee, group_name, team) do update set")
L.append("  kind = excluded.kind, option_note = excluded.option_note, sort_order = excluded.sort_order,")
L.append("  -- 담당자가 화면에서 쓴 5팀은 하는 일·시간을 지킨다(시트가 더 짧다)")
L.append("  schedule_note = case when (ministry_catalog.committee, ministry_catalog.group_name, ministry_catalog.team) in (%s) then ministry_catalog.schedule_note else excluded.schedule_note end," % prot)
L.append("  desc_note     = case when (ministry_catalog.committee, ministry_catalog.group_name, ministry_catalog.team) in (%s) then ministry_catalog.desc_note else excluded.desc_note end," % prot)
L.append("  -- 요일·시각은 시트가 정한다(주일 열 · 사역시작·종료 시각 · 사역시간 글자의 수·금) — 전에 있던 예시 값은 여기서 지워진다. 토요일 칸·횟수는 시트에 없어 false")
L.append("  day_sun = excluded.day_sun, day_fri = excluded.day_fri, day_sat = false, day_week = excluded.day_week, time_from = excluded.time_from, time_to = excluded.time_to,")
L.append("  freq_weekly = excluded.freq_weekly, freq_biweekly = excluded.freq_biweekly, freq_monthly = false, freq_adhoc = excluded.freq_adhoc;")
L.append("")
L.append("-- ③ 시트에 없는 팀 — 신청이 걸린 팀은 둔다")
L.append("delete from public.ministry_catalog c")
L.append(" where c.year = %d" % YEAR)
L.append("   and (c.committee, c.group_name, c.team) not in (" + ", ".join("(%s, %s, %s)" % (q(c), q(g), q(t)) for c, g, t in keys) + ")")
L.append("   and not exists (select 1 from public.ministry_orders o where o.year = c.year and o.team_id = c.id);")
L.append("")
L.append("-- ④ 예시 담당 한 줄(「홍길동 …  · 예시」) 비우기 — 실제로 쓴 담당 한 줄은 그대로")
L.append("update public.ministry_catalog set leader_note = '' where year = %d and leader_note like '%%예시%%';" % YEAR)
L.append("")
L.append("commit;")
L.append("")
L.append("-- 확인")
L.append("--   select count(*) from ministry_catalog where year = %d;   -- %d 이어야 한다(신청이 걸린 옛 팀이 남아 있으면 그만큼 더)" % (YEAR, len(rows)))
L.append("--   select kind, count(*) from ministry_catalog where year = %d group by 1;   -- appoint %d" % (YEAR, sum(1 for r in rows if r['kind'] == 'appoint')))
L.append("--   select count(*) from ministry_catalog where year = %d and day_sun;   -- %d" % (YEAR, sum(1 for r in rows if r['sun'])))
L.append("--   select count(*) filter (where freq_weekly) weekly, count(*) filter (where freq_biweekly) bi, count(*) filter (where freq_adhoc) adhoc, count(*) filter (where not (freq_weekly or freq_biweekly or freq_monthly or freq_adhoc)) none from ministry_catalog where year = %d;   -- %d · %d · %d · 0" % (
    YEAR, sum(1 for r in rows if r['wk']), sum(1 for r in rows if r['bi']), sum(1 for r in rows if r['ah'])))
L.append("--   select count(*) filter (where time_from is not null) tm, count(*) filter (where day_fri) fri, count(*) filter (where day_week) wed from ministry_catalog where year = %d;   -- %d · %d · %d" % (
    YEAR, sum(1 for r in rows if r['tf']), sum(1 for r in rows if r['fri']), sum(1 for r in rows if r['week'])))

with io.open(OUT, 'w', encoding='utf-8', newline='\n') as f:
    f.write("\n".join(L) + "\n")
print('%d팀 · 임명직 %d · 주일 %d · 시각 %d · 금 %d · 수 %d · 매주 %d · 격주 %d · 그때그때 %d → %s' % (len(rows), sum(1 for r in rows if r['kind'] == 'appoint'),
      sum(1 for r in rows if r['sun']), sum(1 for r in rows if r['tf']), sum(1 for r in rows if r['fri']), sum(1 for r in rows if r['week']),
      sum(1 for r in rows if r['wk']), sum(1 for r in rows if r['bi']), sum(1 for r in rows if r['ah']), OUT))
assert all(r['wk'] or r['bi'] or r['ah'] for r in rows), '주기가 하나도 없는 팀이 있다'
print('  그때그때·매주 둘 다: %s' % [r['team'] for r in rows if r['ah'] and r['wk']])
print('  격주: %s' % [r['team'] for r in rows if r['bi']])
for d in dropped:
    print('  ⚠ 주일이 아니라 시각을 싣지 않았다: %s %s~%s' % d)
