-- 새가족 교육현황(2026-12-29) — 암송앱에서 섬김이가 체크한 상태. 설계 docs/superpowers/specs/2026-12-29-newfamily-edu-check-design.md
-- ■ 먼저 있어야 하는 것: church-admin 016_newfamily.sql(nf_people)
-- ■ 순서: 개발 → 운영. 여러 번 돌려도 안전. 되돌리기: drop table public.nf_app_checks;
-- ■ user_id 를 담지 않는다(계정 합치기와 엮이지 않게 — 체크한 분은 이름 글자만).
begin;
set local lock_timeout = '5s';
create table if not exists public.nf_app_checks (
  person_id   uuid primary key references public.nf_people(id) on delete cascade,
  learning_on date,
  done_on     date,
  class_on    date,
  registered_on date,   -- 등록완료
  updated_by  text not null,
  updated_at  timestamptz not null default now(),
  constraint nf_app_checks_one_state check (learning_on is null or done_on is null)
);
-- 먼저 만든 표(개발)에도 칸을 더한다
alter table public.nf_app_checks add column if not exists registered_on date;
alter table public.nf_app_checks add column if not exists stopped_on date;   -- 교육중단
alter table public.nf_app_checks enable row level security;
revoke all on public.nf_app_checks from public, anon, authenticated;
grant all on public.nf_app_checks to service_role;
commit;
select count(*) as checks from public.nf_app_checks;
