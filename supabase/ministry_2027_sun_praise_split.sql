-- 2027 찬양부 「주일예배찬양」을 「주일찬양2부」·「주일찬양3부」·「주일찬양오후」 세 팀으로 나눈다 (친구 2026-11-29)
-- 실행 순서: 개발(ktpwthwqzgcqcrmsafdo) → 운영(xnomlgydifiqiybervtf). 반복해 돌려도 안전하다.
-- ⚠️ 2027 시드·시트 SQL 은 돌리지 말 것 — 원본은 교회 어드민 「🗂️ 사역팀 정보」(11/22).
-- ① 옛 줄은 이름만 바꾼다(id 그대로 · 적용 때 신청 0건) ② 3부·오후는 옛 줄을 복사해 새로 만든다.
-- 시간 문장은 예배 이름만 적는다(정확한 시각은 어드민 「사역팀 정보」에서 고친다).
-- 되돌리는 법: 3부·오후 줄 지우기 + 2부 줄 이름·시간 문장을 원래대로(그 팀들에 신청서가 없을 때).
begin;
set local lock_timeout = '5s';

update public.ministry_catalog
   set team = '주일찬양2부', schedule_note = '(주일) 2부 예배'
 where year = 2027 and committee = '찬양부' and group_name = '' and team = '주일예배찬양';

update public.ministry_orders o
   set team = '주일찬양2부'
  from public.ministry_catalog c
 where c.year = 2027 and c.committee = '찬양부' and c.group_name = '' and c.team = '주일찬양2부'
   and o.team_id = c.id and o.year = c.year and o.team <> '주일찬양2부';

do $$
declare s int; nm text; nt text; k int := 0;
begin
  select sort_order into s from public.ministry_catalog
   where year = 2027 and committee = '찬양부' and group_name = '' and team = '주일찬양2부';
  if s is null then raise exception '주일찬양2부 줄을 못 찾았다'; end if;
  foreach nm in array array['주일찬양3부', '주일찬양오후'] loop
    k := k + 1;
    nt := case nm when '주일찬양3부' then '(주일) 3부 예배' else '(주일) 오후 예배' end;
    if not exists (select 1 from public.ministry_catalog
                    where year = 2027 and committee = '찬양부' and group_name = '' and team = nm) then
      update public.ministry_catalog set sort_order = sort_order + 1 where year = 2027 and sort_order > s + k - 1;
      insert into public.ministry_catalog
        (year, committee, group_name, team, kind, schedule_note, desc_note, capacity_note, option_note, sort_order,
         day_sun, day_fri, day_sat, day_week, time_from, time_to, freq_weekly, freq_biweekly, freq_monthly, freq_adhoc)
      select year, committee, group_name, nm, kind, nt, desc_note, capacity_note, option_note, s + k,
             day_sun, day_fri, day_sat, day_week, time_from, time_to, freq_weekly, freq_biweekly, freq_monthly, freq_adhoc
        from public.ministry_catalog
       where year = 2027 and committee = '찬양부' and group_name = '' and team = '주일찬양2부';
    end if;
  end loop;
end $$;

select id, team, schedule_note, sort_order from public.ministry_catalog
 where year = 2027 and committee = '찬양부' and team like '주일%' order by sort_order;

commit;
