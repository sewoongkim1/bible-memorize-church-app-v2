-- 2027 찬양부 「수요기도회찬양」을 「수요찬양오전」·「수요찬양오후」 두 팀으로 나눈다 (친구 2026-11-29)
-- 실행 순서: 개발(ktpwthwqzgcqcrmsafdo) → 운영(xnomlgydifiqiybervtf). 반복해 돌려도 안전하다.
-- ⚠️ 2027 시드·시트 SQL 은 돌리지 말 것 — 원본은 교회 어드민 「🗂️ 사역팀 정보」(11/22).
-- ① 옛 줄은 이름만 바꾼다(id 그대로 → 신청서가 있으면 오전 쪽에 남는다 · 적용 때 0건이었다) ② 오후 줄은 옛 줄을 복사해 새로 만든다.
-- 시간 칸(time_from/to)은 주일(day_sun) 사역에만 쓸 수 있다(ministry_catalog_time_sun_chk) → 비운다.
-- 되돌리는 법: 오후 줄 지우기 + 오전 줄 이름을 「수요기도회찬양」·시간 문장을 원래대로(그 팀들에 신청서가 없을 때).
begin;
set local lock_timeout = '5s';

update public.ministry_catalog
   set team = '수요찬양오전', schedule_note = '(수) 오전 10:00'
 where year = 2027 and committee = '찬양부' and group_name = '' and team = '수요기도회찬양';

update public.ministry_orders o
   set team = '수요찬양오전'
  from public.ministry_catalog c
 where c.year = 2027 and c.committee = '찬양부' and c.group_name = '' and c.team = '수요찬양오전'
   and o.team_id = c.id and o.year = c.year and o.team <> '수요찬양오전';

do $$
declare s int;
begin
  if exists (select 1 from public.ministry_catalog
              where year = 2027 and committee = '찬양부' and group_name = '' and team = '수요찬양오후') then
    return;
  end if;
  select sort_order into s from public.ministry_catalog
   where year = 2027 and committee = '찬양부' and group_name = '' and team = '수요찬양오전';
  if s is null then raise exception '수요찬양오전 줄을 못 찾았다'; end if;
  update public.ministry_catalog set sort_order = sort_order + 1 where year = 2027 and sort_order > s;
  insert into public.ministry_catalog
    (year, committee, group_name, team, kind, schedule_note, desc_note, capacity_note, option_note, sort_order,
     day_sun, day_fri, day_sat, day_week, time_from, time_to, freq_weekly, freq_biweekly, freq_monthly, freq_adhoc)
  select year, committee, group_name, '수요찬양오후', kind, '(수) 오후 7:30', desc_note, capacity_note, option_note, s + 1,
         day_sun, day_fri, day_sat, day_week, time_from, time_to, freq_weekly, freq_biweekly, freq_monthly, freq_adhoc
    from public.ministry_catalog
   where year = 2027 and committee = '찬양부' and group_name = '' and team = '수요찬양오전';
end $$;

select id, team, schedule_note, sort_order from public.ministry_catalog
 where year = 2027 and committee = '찬양부' and team like '수요%' order by sort_order;

commit;
