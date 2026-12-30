-- 새가족 정보 수정(2026-12-30) — 암송앱 교육현황에서 고친 분 · 때. 설계 docs/superpowers/specs/2026-12-30-newfamily-info-edit-design.md
-- ■ 먼저 있어야 하는 것: church-admin 016_newfamily.sql(nf_cards)
-- ■ 순서: 개발 → 운영, 함수 배포보다 SQL 먼저. 여러 번 돌려도 안전.
-- ■ 되돌리기: alter table public.nf_cards drop column app_edited_by, drop column app_edited_at;
-- ■ user_id 를 담지 않는다(이름 글자만). 권한은 nf_cards 그대로(RLS · service_role 만).
begin;
set local lock_timeout = '5s';
alter table public.nf_cards add column if not exists app_edited_by text not null default '';
alter table public.nf_cards add column if not exists app_edited_at timestamptz;
commit;
select count(*) filter (where app_edited_at is not null) as edited, count(*) as cards from public.nf_cards;
