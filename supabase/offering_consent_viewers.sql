-- 📋 헌금내역조회동의서 현황 보기(2026-12-12) — 표 하나 · 함수 셋
--   설계 docs/superpowers/specs/2026-12-11-offering-consent-design.md §11(현황 보기)
--
-- ■ 무엇
--   선거관리위원회가 정한 분(교회 어드민 「앱에서 현황을 볼 분」)이 성경암송 앱에서 동의서 현황(이름 · 교구-목장 · 동의일 · 동의한 곳)을 본다
--   (친구 2026-12-12 「조회화면을 앱에 · 조회할 수 있는 대상자는 어드민에 · 목록 이름, 교구-목장, 동의일, 종이-앱 · 조회는 이름 · 동의 여부」).
--   볼 분도 명단과 같은 열쇠(oc_key — offering_consent.sql)로 맞댄다. 전화번호 · 교적 대조 · 앱 계정은 앱에 내보내지 않는다(그건 교회 어드민에만).
--
-- ■ 실행 순서 — offering_consent.sql 다음(oc_key · oc_roster_set_key · 명단 · 기록 표가 먼저 있어야 한다). 개발 먼저 → 운영.
--   운영은 api(ocVisible 의 view · ocViewList)와 교회 어드민(ocViewerAdd · ocViewerRemove · ocList 의 viewers)을 올리기 **전에**
--   (새 표에 새 액션만 얹으므로 표가 먼저 — 스킬 sql-migrate ⑦). 여러 번 돌려도 안전하다(if not exists · create or replace · drop trigger if exists).
--   python tools/sql-applied.py record supabase/offering_consent_viewers.sql --dev|--prod
--
-- ■ 지킬 것 — offering_consent.sql 과 같다
--   · RLS + public · anon · authenticated revoke · **TO authenticated 금지**(운영 카카오 로그인 — authenticated = 누구나) · 정책 없음.
--   · 함수 execute 는 service_role 에만. user_id 칸 없음.
--   · 선거가 끝나면 교회 어드민 「기록 모두 지우기」(ocWipe)가 이 표도 비운다.
--
-- ■ 되돌리는 법(개발 · 아무도 안 쓸 때만): drop table offering_consent_viewers(트리거도 함께) →
--   drop function oc_viewer_find(text,text,text), oc_viewer_list(), oc_view_list()

begin;
set local lock_timeout = '5s';

-- ── 볼 분 — 선관위 담당자가 교회 어드민에서 더하고 뺀다. key 는 아래 트리거가 채운다 ─────────────────
create table if not exists public.offering_consent_viewers (
  id         bigserial primary key,
  name       text not null,
  gu         text not null,
  mok        text not null,
  key        text not null unique,          -- oc_key(name, gu, mok) — 같은 분을 두 번 더하면 23505
  added_at   timestamptz not null default now()
);
alter table public.offering_consent_viewers enable row level security;
revoke all on public.offering_consent_viewers from public, anon, authenticated;
grant all on public.offering_consent_viewers to service_role;
revoke all on sequence public.offering_consent_viewers_id_seq from public, anon, authenticated;
grant all on sequence public.offering_consent_viewers_id_seq to service_role;

-- 열쇠는 명단과 같은 트리거 함수(oc_roster_set_key — new.key := oc_key(new.name, new.gu, new.mok))
drop trigger if exists oc_viewer_set_key on public.offering_consent_viewers;
create trigger oc_viewer_set_key before insert or update of name, gu, mok on public.offering_consent_viewers
  for each row execute function public.oc_roster_set_key();

-- ── 명단 줄의 성별(2026-12-15) — 후보 명단의 구분. 교회 어드민의 「명단에 더하기」는 넣지 않는다(빈칸 → 교인명부)
alter table public.offering_consent_roster add column if not exists sex text check (sex in ('남', '여'));
alter table public.offering_consent_roster add column if not exists birth_year smallint check (birth_year between 1900 and 2100);
alter table public.offering_consent_roster add column if not exists pos text check (char_length(pos) <= 20);

-- ── 볼 분인가 — 앱 api(ocVisible · ocViewList)가 users 줄의 이름 · 교구 · 목장으로 부른다 ─────────────
create or replace function public.oc_viewer_find(p_name text, p_gu text, p_mok text) returns bigint
language sql stable security definer
set search_path = public
as $$
  select v.id from public.offering_consent_viewers v where v.key = public.oc_key(p_name, p_gu, p_mok) limit 1;
$$;

-- ── 볼 분 목록 — 교회 어드민용. app_accounts = 같은 열쇠의 교구 계정 수(0 이면 그분이 앱에서 못 본다) ──────
create or replace function public.oc_viewer_list()
returns table(id bigint, name text, gu text, mok text, app_accounts int)
language plpgsql security definer
set search_path = public
as $$
#variable_conflict use_column
begin
  return query
  with ukeys as (
    select public.oc_key(u.name, u.gu, u.mok) as k, count(*)::int as n from public.users u where u.type = '교구' group by 1
  )
  select v.id, v.name, v.gu, v.mok, coalesce((select ukeys.n from ukeys where ukeys.k = v.key), 0)
  from public.offering_consent_viewers v
  order by v.id;
end
$$;

-- ── 현황 — 앱 api(ocViewList)용. 한 덩이 jsonb 배열이라 PostgREST max_rows(1000)에 잘리지 않는다 ──────────
--   줄마다 name · gu · mok · via('app' | 'paper' | null = 아직) · day(KST 'YYYY-MM-DD' · 기록 없으면 null).
--   전화번호 · by_key · 명단 id 는 싣지 않는다. 아직 안 낸 분도 줄로 준다(앱이 동의 여부로 거른다).
--   pos(직분 · 2026-12-12 친구 「교인명부에서 저절로」): 교인명부(church_people)에서 열쇠가 같은 줄의 직분 — 열쇠는 oc_roster_list 의 교적 대조와 같은 법(mok3 「교구-목장」).
--     교인명부 글자 그대로(장로 · 목사 … 도 — 친구 「2」 · 앱의 고르기 칩만 성도 · 집사 · 권사 · 안수집사 넷) · 같은 열쇠의 교적 줄들이 직분이 갈리거나(동명이인) 못 찾으면 ''(화면은 빈칸).
--   sex(성별 · 2026-12-15 친구 「남여를 필터로」 → 「남 40 · 여 200」): 명단 줄의 sex(후보 명단의 구분 — 안수집사 = 남 · 권사 = 여)가 앞서고,
--     비어 있으면 pos 와 같은 법으로 교인명부에서 · 갈리거나 못 찾으면 ''.
--   ⚠️ pos 는 명단 줄의 pos 가 앞선다(2026-12-15 친구 「모두 집사로」 — 후보는 모두 집사) · 비어 있을 때만 아래의 교인명부 값.
--   birth(생년 · 2026-12-15 친구 「엑셀에 있는 생년」): 명단 줄의 birth_year(후보 명단) 그대로 · 없으면 null. 교인명부에서 끌어오지 않는다.
create or replace function public.oc_view_list() returns jsonb
language sql stable security definer
set search_path = public
as $$
  with pk as (
    select public.oc_key(p.name, split_part(p.mok3, '-', 1), split_part(p.mok3, '-', 2)) as k,
           min(btrim(p.position)) as lo, max(btrim(p.position)) as hi,
           min(btrim(p.gender)) as glo, max(btrim(p.gender)) as ghi
    from public.church_people p
    group by 1
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'name', r.name, 'gu', r.gu, 'mok', r.mok, 'via', c.via,
           'day', case when c.submitted_at is null then null
                       else to_char(c.submitted_at at time zone 'Asia/Seoul', 'YYYY-MM-DD') end,
           'pos', coalesce(nullif(btrim(r.pos), ''), case when pk.lo = pk.hi then coalesce(pk.lo, '') else '' end),
           'sex', coalesce(r.sex, case when pk.glo = pk.ghi then pk.glo end, ''),
           'birth', r.birth_year)
           order by r.id), '[]'::jsonb)
  from public.offering_consent_roster r
  left join public.offering_consent_records c on c.roster_id = r.id
  left join pk on pk.k = r.key;
$$;

-- ── 함수 실행 권한 — 서비스 키에만 ──────────────────────────────────────────────────
revoke all on function public.oc_viewer_find(text, text, text) from public, anon, authenticated;
grant execute on function public.oc_viewer_find(text, text, text) to service_role;
revoke all on function public.oc_viewer_list() from public, anon, authenticated;
grant execute on function public.oc_viewer_list() to service_role;
revoke all on function public.oc_view_list() from public, anon, authenticated;
grant execute on function public.oc_view_list() to service_role;

commit;

-- ── 확인 질의(맨 끝 select 하나만 보인다) — 기대: all_ok = true · n = 10 ─────────────────
select bool_and(ok) as all_ok, count(*) as n from (
  select relrowsecurity as ok from pg_class where oid = 'public.offering_consent_viewers'::regclass
  union all select not has_table_privilege('anon', 'public.offering_consent_viewers', 'select')
  union all select not has_table_privilege('authenticated', 'public.offering_consent_viewers', 'select')
  union all select not has_function_privilege('anon', 'public.oc_view_list()', 'execute')
  union all select not has_function_privilege('authenticated', 'public.oc_view_list()', 'execute')
  union all select not has_function_privilege('anon', 'public.oc_viewer_find(text,text,text)', 'execute')
  union all select not has_function_privilege('authenticated', 'public.oc_viewer_list()', 'execute')
  union all select exists (select 1 from pg_trigger where tgname = 'oc_viewer_set_key' and tgrelid = 'public.offering_consent_viewers'::regclass)
  union all select jsonb_typeof(public.oc_view_list()) = 'array'
  union all select to_regprocedure('public.oc_viewer_find(text,text,text)') is not null
) t;
