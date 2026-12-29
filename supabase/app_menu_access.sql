-- 암송앱 메뉴 권한(2026-12-29) — 표 셋 · 씨앗 하나
--   설계 docs/superpowers/specs/2026-12-29-app-menu-access-design.md · 계획 docs/superpowers/plans/2026-12-29-app-menu-access.md Task 2
--
-- ■ 무엇: 암송앱의 정해 둔 메뉴를, 카카오 확인을 마치고 교회 어드민에서 승인받은 분만 쓴다.
--   app_menus(권한 메뉴 목록) · app_menu_access(누가 · 요청/승인/거절) · app_menu_devices(카카오 확인을 마친 기기 · 30일).
--   api(service role · menu-access.ts)와 church-admin(service role)만 읽고 쓴다.
-- ■ 실행 순서(개발 → 운영) — 여러 번 돌려도 안전하다(if not exists · on conflict do nothing)
--   1) 이 파일  2) supabase/member_merge.sql 을 다시(app_menu_access 를 옮기게)
--   새 표를 새 코드가 읽으므로 운영도 표가 먼저.
-- ■ 지킬 것: RLS + public·anon·authenticated revoke · TO authenticated 금지 · 정책·뷰 없음.
--   kakao_key 는 카카오 회원번호의 HMAC(원문은 저장하지 않는다) · user_id 는 담당자 화면의 이름·소속 표시에만(권한 판정에 쓰지 않는다).
-- ■ 되돌리는 법(아무도 안 쓸 때만): drop table public.app_menu_devices, public.app_menu_access, public.app_menus;
begin;
set local lock_timeout = '5s';

create table if not exists public.app_menus (
  key        text primary key check (key ~ '^[a-z][a-z0-9-]{0,29}$'),
  label      text not null,
  sort       int not null default 0,
  test_only  boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.app_menus enable row level security;
revoke all on public.app_menus from public, anon, authenticated;
grant all on public.app_menus to service_role;

create table if not exists public.app_menu_access (
  id           bigint generated always as identity primary key,
  menu_key     text not null references public.app_menus(key) on delete cascade,
  kakao_key    text not null,
  user_id      uuid not null references public.users(id) on delete cascade,
  status       text not null default 'pending' check (status in ('pending', 'active', 'rejected')),
  requested_at timestamptz not null default now(),
  decided_at   timestamptz,
  decided_by   uuid,
  unique (menu_key, kakao_key)
);
alter table public.app_menu_access enable row level security;
revoke all on public.app_menu_access from public, anon, authenticated;
grant all on public.app_menu_access to service_role;
revoke all on sequence public.app_menu_access_id_seq from public, anon, authenticated;

create table if not exists public.app_menu_devices (
  id         bigint generated always as identity primary key,
  kakao_key  text not null,
  token_hash text not null unique,
  created_at timestamptz not null default now()
);
alter table public.app_menu_devices enable row level security;
revoke all on public.app_menu_devices from public, anon, authenticated;
grant all on public.app_menu_devices to service_role;
revoke all on sequence public.app_menu_devices_id_seq from public, anon, authenticated;

insert into public.app_menus(key, label, sort, test_only) values ('test', '권한 시험', 0, true)
on conflict (key) do nothing;

-- ■ 2026-12-29 바뀜(친구 「ADMIN 에서 미리 정한 사람만 · 신청하지 않습니다」): 요청·승인 → 총괄이 미리 넣기.
--   kakao_key 는 처음 들어올 때 채운다(그 전에는 null) · 한 메뉴에 한 사람 한 줄. 옛 요청·거절 줄은 지운다.
alter table public.app_menu_access alter column kakao_key drop not null;
alter table public.app_menu_access add column if not exists linked_at timestamptz;
alter table public.app_menu_access alter column status set default 'active';
delete from public.app_menu_access where status <> 'active';
update public.app_menu_access set linked_at = coalesce(decided_at, requested_at) where kakao_key is not null and linked_at is null;
create unique index if not exists app_menu_access_menu_user on public.app_menu_access (menu_key, user_id);

commit;

select key, label, test_only from public.app_menus order by sort, key;
