-- 2027 사역 목록 — 제자양육부의 묶음 구분(단계별 제자양육 · 신앙운동 · 학사관리(운영))을 빼고, 학사관리팀을 지운다(친구 2026-11-22).
--   묶음을 빼면 성도님 화면에서 제자양육부 팀들이 묶음 제목 없이 한 줄로 이어진다(차례는 sort_order 그대로).
-- 같은 줄(id)의 group_name 만 '' 로 바꾼다 — 팀 이름 · 시간 · 하는 일 · 담당 · 차례 · 신청(team_id) 그대로.
--   묶음 없는 팀은 group_name = '' 로 적는다(다른 위원회 68팀과 같은 꼴 · 열은 not null).
-- 학사관리팀은 **신청서가 한 건도 없을 때만** 지운다 — 있으면(취소 포함) 아무것도 바꾸지 않고 멈춘다.
--   그때는 그 신청서를 어떻게 할지(다른 팀으로 옮기기 · 취소로 두고 남기기) 먼저 정한다.
-- 묶음을 비워 같은 이름 팀이 겹치면 멈춘다(유일 열쇠 year · committee · group_name · team).
-- 실행 순서: 개발(ktpwthwqzgcqcrmsafdo) → 운영(xnomlgydifiqiybervtf). 반복해 돌려도 안전하다(두 번째부터 바꿀 줄이 없다).
-- ⚠️ 2027 목록의 원본은 2026-11-22 부터 교회 어드민이다 — 시트 도구(tools/ministry-sheet-sql.py)는 다시 돌리지 않는다.
--
-- 되돌리는 법(지운 학사관리팀은 돌아오지 않는다 — 실행 전 아래 「실행 전에 볼 것」 결과를 남겨 둔다):
--   update public.ministry_catalog set group_name = '단계별 제자양육'
--    where year = 2027 and committee = '제자양육부' and group_name = '' and team in ('1단계','2단계','학사관리','전교인운동','마더와이즈');
--   update public.ministry_catalog set group_name = '신앙운동'
--    where year = 2027 and committee = '제자양육부' and group_name = '' and team = '신앙운동팀';
--
-- 실행 전에 볼 것(읽기만):
--   select c.id, c.group_name, c.team, c.kind, c.sort_order,
--          (select count(*) from public.ministry_orders o where o.team_id = c.id) as orders
--     from public.ministry_catalog c where c.year = 2027 and c.committee = '제자양육부' order by c.sort_order;

begin;
set local lock_timeout = '5s';

-- ① 학사관리팀에 신청서가 있으면 멈춘다(취소 · 미채택도 센다 — 지우면 신청서가 가리킬 팀이 없어진다)
do $$
declare n int;
begin
  select count(*) into n
    from public.ministry_orders o
    join public.ministry_catalog c on c.id = o.team_id
   where c.year = 2027 and c.committee = '제자양육부' and c.team = '학사관리팀';
  if n > 0 then
    raise exception '학사관리팀에 신청서 %건이 있어 멈춘다 — 신청서를 어떻게 할지 먼저 정한다', n;
  end if;
end $$;

-- ② 학사관리팀을 지운다
delete from public.ministry_catalog
 where year = 2027 and committee = '제자양육부' and team = '학사관리팀';

-- ③ 묶음을 비우면 이름이 겹치는 팀이 있는지 먼저 본다
do $$
declare d text;
begin
  select string_agg(team, ', ') into d from (
    select team from public.ministry_catalog
     where year = 2027 and committee = '제자양육부'
     group by team having count(*) > 1) x;
  if d is not null then
    raise exception '묶음을 빼면 제자양육부 안에서 이름이 겹친다: %', d;
  end if;
end $$;

-- ④ 묶음 구분을 뺀다
update public.ministry_catalog set group_name = ''
 where year = 2027 and committee = '제자양육부'
   and group_name in ('단계별 제자양육', '신앙운동', '학사관리(운영)');

commit;

-- 확인
--   select id, group_name, team, sort_order from public.ministry_catalog where year = 2027 and committee = '제자양육부' order by sort_order;
--   → 6줄(1단계 · 2단계 · 학사관리 · 전교인운동 · 마더와이즈 · 신앙운동팀), group_name 모두 ''
