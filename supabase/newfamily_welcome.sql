-- 새가족 환영카드(2026-12-29) — 보낸 기록 · 권한 메뉴 한 줄
--   설계 docs/superpowers/specs/2026-12-29-newfamily-welcome-card-design.md
-- ■ 먼저 있어야 하는 것: church-admin 016_newfamily.sql(nf_people) · app_menu_access.sql(app_menus)
-- ■ 여러 번 돌려도 안전. 되돌리기: delete from app_menus where key='welcome'; drop table public.nf_welcome_sends;
begin;
set local lock_timeout = '5s';
create table if not exists public.nf_welcome_sends (
  id          bigint generated always as identity primary key,
  person_id   uuid not null references public.nf_people(id) on delete cascade,
  sender_name text not null,   -- users 를 가리키지 않는다(계정 합치기와 엮이지 않게)
  sent_at     timestamptz not null default now()
);
create index if not exists nf_welcome_sends_person_idx on public.nf_welcome_sends (person_id, sent_at desc);
alter table public.nf_welcome_sends enable row level security;
revoke all on public.nf_welcome_sends from public, anon, authenticated;
grant all on public.nf_welcome_sends to service_role;
insert into public.app_menus(key, label, sort, test_only) values ('welcome', '환영카드', 10, false)
on conflict (key) do nothing;
commit;
select key, label, test_only from public.app_menus order by sort, key;
