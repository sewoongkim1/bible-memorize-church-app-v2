-- 2027 전도부 「행복전도대」를 「행복전도대(금)」·「행복전도대(토)」 두 팀으로 나눈다 (친구 2026-11-29)
-- 실행 순서: 개발(ktpwthwqzgcqcrmsafdo) → 운영(xnomlgydifiqiybervtf). 반복해 돌려도 안전하다.
-- ⚠️ 2027 시드·시트 SQL(ministry_catalog_2027_sheet.sql)은 돌리지 말 것 — 원본은 교회 어드민 「🗂️ 사역팀 정보」(11/22).
-- ① 옛 줄은 이름만 바꾼다 → id 가 그대로라 이미 낸 신청서(team_id)가 「금」 쪽에 남는다. 신청서의 team 글자도 맞춘다.
-- ② 「토」 줄은 옛 줄을 복사해 새로 만든다(하는 일·필요 인원·주기 칸을 그대로 — 담당(문의)·섬기는 분은 어드민에서 따로 적는다), 시간·요일만 토요일로.
-- 되돌리는 법: 「토」 줄 지우기 + 「금」 줄 이름을 「행복전도대」로(그 팀에 신청서가 없을 때).
-- ⚠️ 이 줄에 이미 신청한 분(운영 확인 필요)은 모두 「금」으로 남는다 — 토요일을 원한 분은 신청 현황에서 따로 확인.

begin;
set local lock_timeout = '5s';

-- ① 금 — 이름 · 시간·요일 문장 · 요일 칸
update public.ministry_catalog
   set team = '행복전도대(금)',
       schedule_note = '(금) 오후 1시 20분',
       day_fri = true, day_sat = false, day_sun = false, day_week = false
 where year = 2027 and committee = '전도부' and group_name = '' and team = '행복전도대';

update public.ministry_orders o
   set team = '행복전도대(금)'
  from public.ministry_catalog c
 where c.year = 2027 and c.committee = '전도부' and c.group_name = '' and c.team = '행복전도대(금)'
   and o.team_id = c.id and o.year = c.year and o.team <> '행복전도대(금)';

-- ② 토 — 금 줄 바로 뒤(차례 하나씩 밀기 → 새 줄)
do $$
declare s int;
begin
  if exists (select 1 from public.ministry_catalog
              where year = 2027 and committee = '전도부' and group_name = '' and team = '행복전도대(토)') then
    return;                                            -- 이미 있다 — 다시 돌려도 두 번 안 만든다
  end if;
  select sort_order into s from public.ministry_catalog
   where year = 2027 and committee = '전도부' and group_name = '' and team = '행복전도대(금)';
  if s is null then raise exception '행복전도대(금) 줄을 못 찾았다'; end if;
  update public.ministry_catalog set sort_order = sort_order + 1 where year = 2027 and sort_order > s;
  insert into public.ministry_catalog
    (year, committee, group_name, team, kind, schedule_note, desc_note, capacity_note, option_note, sort_order,
     day_sun, day_fri, day_sat, day_week, time_from, time_to, freq_weekly, freq_biweekly, freq_monthly, freq_adhoc)
  select year, committee, group_name, '행복전도대(토)', kind, '(토) 오전 11시', desc_note, capacity_note, option_note, s + 1,
         false, false, true, false, null, null, freq_weekly, freq_biweekly, freq_monthly, freq_adhoc
    from public.ministry_catalog
   where year = 2027 and committee = '전도부' and group_name = '' and team = '행복전도대(금)';
end $$;

-- 확인 — 두 줄이 보여야 한다
select id, team, kind, schedule_note, day_fri, day_sat, sort_order
  from public.ministry_catalog where year = 2027 and committee = '전도부' order by sort_order;

commit;
