-- 새가족 「등록식」(2026-12-29) — 통합교육 · 환영식 안내 카드를 보낸 기록
--   설계 docs/superpowers/specs/2026-12-29-newfamily-invite-card-design.md
-- ■ 먼저 있어야 하는 것: church-admin 016_newfamily.sql(nf_people)
-- ■ 실행 순서: 개발 → 운영. 여러 번 돌려도 안전. 되돌리기: drop table public.nf_invite_sends;
begin;
set local lock_timeout = '5s';
create table if not exists public.nf_invite_sends (
  id          bigint generated always as identity primary key,
  person_id   uuid not null references public.nf_people(id) on delete cascade,
  kind        text not null check (kind in ('class', 'ceremony')),   -- 통합교육 안내 · 환영식 초대
  sender_name text not null,   -- users 를 가리키지 않는다(계정 합치기와 엮이지 않게)
  sent_at     timestamptz not null default now()
);
create index if not exists nf_invite_sends_person_idx on public.nf_invite_sends (person_id, sent_at desc);
alter table public.nf_invite_sends enable row level security;
revoke all on public.nf_invite_sends from public, anon, authenticated;
revoke all on sequence public.nf_invite_sends_id_seq from public, anon, authenticated;
grant all on public.nf_invite_sends to service_role;
grant all on sequence public.nf_invite_sends_id_seq to service_role;
commit;
select c.relrowsecurity as rls, count(p.*) as rows
  from pg_class c left join public.nf_invite_sends p on true
 where c.oid = 'public.nf_invite_sends'::regclass group by 1;
