-- 2027 사역 목록 — 교육위원회 묶음 이름 「사역팀」 → 「행정」(친구 2026-11-22).
--   그 묶음의 네 팀(운영 · 장학 · 교회학교 전도 · 사랑부)은 그대로, 묶음 제목만 바뀐다.
-- 같은 줄(id)의 group_name 만 바꾼다 — 팀 이름 · 시간 · 하는 일 · 담당 · 차례 · 신청(team_id) 그대로.
--   신청서(ministry_orders)에는 묶음 이름이 없어서 함께 바꿀 것이 없다.
-- 「행정」 묶음에 같은 이름 팀이 이미 있으면 멈춘다(유일 열쇠 year · committee · group_name · team).
-- 실행 순서: 개발(ktpwthwqzgcqcrmsafdo) → 운영(xnomlgydifiqiybervtf). 반복해 돌려도 안전하다(두 번째부터 바꿀 줄이 없다).
-- ⚠️ 2027 목록의 원본은 2026-11-22 부터 교회 어드민이다 — 시트 도구(tools/ministry-sheet-sql.py)는 다시 돌리지 않는다.
-- 되돌리는 법: 아래 update 의 두 이름을 맞바꿔 돌린다.

begin;
set local lock_timeout = '5s';

do $$
declare d text;
begin
  select string_agg(a.team, ', ') into d
    from public.ministry_catalog a
    join public.ministry_catalog b
      on b.year = a.year and b.committee = a.committee and b.team = a.team and b.group_name = '행정'
   where a.year = 2027 and a.committee = '교육위원회' and a.group_name = '사역팀';
  if d is not null then
    raise exception '「행정」 묶음에 같은 이름 팀이 이미 있다: %', d;
  end if;
end $$;

update public.ministry_catalog set group_name = '행정'
 where year = 2027 and committee = '교육위원회' and group_name = '사역팀';

commit;

-- 확인
--   select id, group_name, team, sort_order from public.ministry_catalog where year = 2027 and committee = '교육위원회' and group_name in ('사역팀','행정') order by sort_order;
--   → 4줄(운영 · 장학 · 교회학교 전도 · 사랑부), group_name 모두 '행정'
