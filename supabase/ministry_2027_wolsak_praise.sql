-- 2027 찬양부에 「월삭찬양팀」을 더한다 — 「금요성령집회찬양」 바로 아래 (친구 2026-11-29)
-- 실행 순서: 개발(ktpwthwqzgcqcrmsafdo) → 운영(xnomlgydifiqiybervtf). 반복해 돌려도 안전하다.
-- ⚠️ 2027 시드·시트 SQL 은 돌리지 말 것 — 원본은 교회 어드민 「🗂️ 사역팀 정보」(11/22).
-- 월삭 = 매월 첫째 날(친구 2026-11-29). 시간 문장·하는 일은 담당자가 어드민 「사역팀 정보」에서 더 고친다. 「② 언제」 칸은 수시(freq_adhoc)로 둔다.
-- 되돌리는 법: 그 팀에 신청서가 없을 때 이 줄 지우기.
begin;
set local lock_timeout = '5s';

do $$
declare s int;
begin
  if exists (select 1 from public.ministry_catalog
              where year = 2027 and committee = '찬양부' and group_name = '' and team = '월삭찬양팀') then
    return;
  end if;
  select sort_order into s from public.ministry_catalog
   where year = 2027 and committee = '찬양부' and group_name = '' and team = '금요성령집회찬양';
  if s is null then raise exception '금요성령집회찬양 줄을 못 찾았다'; end if;
  update public.ministry_catalog set sort_order = sort_order + 1 where year = 2027 and sort_order > s;
  insert into public.ministry_catalog
    (year, committee, group_name, team, kind, schedule_note, desc_note, capacity_note, option_note, sort_order,
     day_sun, day_fri, day_sat, day_week, time_from, time_to, freq_weekly, freq_biweekly, freq_monthly, freq_adhoc)
  values
    (2027, '찬양부', '', '월삭찬양팀', 'apply', '매월 첫째 날', '월삭(매월 첫째 날) 찬양', '', '', s + 1,
     false, false, false, false, null, null, false, false, false, true);
end $$;

update public.ministry_catalog set schedule_note = '매월 첫째 날', desc_note = '월삭(매월 첫째 날) 찬양'
 where year = 2027 and committee = '찬양부' and group_name = '' and team = '월삭찬양팀' and schedule_note = '월삭 예배 시';

select id, team, schedule_note, sort_order from public.ministry_catalog
 where year = 2027 and committee = '찬양부' and sort_order >= 78 order by sort_order limit 6;

commit;
