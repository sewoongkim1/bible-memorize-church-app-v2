-- 2027 교육위원회에 「엘가든」 팀을 더한다 — 교육위원회 맨 끝(은빛시니어학교 아래) · 봉사는 주일 (친구 2026-12-05)
-- 실행 순서: 개발(ktpwthwqzgcqcrmsafdo) → 운영(xnomlgydifiqiybervtf). 반복해 돌려도 안전하다.
-- ⚠️ 2027 시드·시트 SQL 은 돌리지 말 것 — 원본은 교회 어드민 「🗂️ 사역팀 정보」(11/22).
-- 묶음(group_name)은 비운다 — 친구가 정하지 않았다. 화면에는 교육위원회 끝에 묶음 머리 없이 뜬다.
-- 하는 일·시각은 비워 두었다 — 담당자가 어드민 「사역팀 정보」에서 채운다. 「② 언제」는 주일 · 매주.
-- 차례 번호(sort_order)는 2027 전체에 걸친 하나의 줄이라, 끼워 넣을 자리 뒤를 모두 한 칸씩 민다(월삭찬양팀과 같은 꼴).
-- 되돌리는 법: 그 팀에 신청서가 없을 때 이 줄 지우기.
begin;
set local lock_timeout = '5s';

do $$
declare s int;
begin
  if exists (select 1 from public.ministry_catalog
              where year = 2027 and committee = '교육위원회' and team = '엘가든') then
    return;
  end if;
  select max(sort_order) into s from public.ministry_catalog
   where year = 2027 and committee = '교육위원회';
  if s is null then raise exception '2027 교육위원회 줄을 못 찾았다'; end if;
  update public.ministry_catalog set sort_order = sort_order + 1 where year = 2027 and sort_order > s;
  insert into public.ministry_catalog
    (year, committee, group_name, team, kind, schedule_note, desc_note, capacity_note, option_note, sort_order,
     day_sun, day_fri, day_sat, day_week, time_from, time_to, freq_weekly, freq_biweekly, freq_monthly, freq_adhoc)
  values
    (2027, '교육위원회', '', '엘가든', 'apply', '(주일)', '', '', '', s + 1,
     true, false, false, false, null, null, true, false, false, false);
end $$;

select id, committee, group_name, team, schedule_note, sort_order from public.ministry_catalog
 where year = 2027 and sort_order between 18 and 23 order by sort_order;

commit;
