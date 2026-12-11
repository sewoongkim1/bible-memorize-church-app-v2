-- 📝 헌금내역조회동의서(2026-12-11) — 표 둘 · 함수 넷
--   설계 docs/superpowers/specs/2026-12-11-offering-consent-design.md
--
-- ■ 무엇
--   항존직 선거관리위원회가 종이로 받던 「개인정보(헌금내역)조회 동의서」를 앱으로도 받는다.
--   명단(성명 · 교구 · 목장)에 든 분만 앱에 메뉴가 뜬다 — 명단이 곧 문이다. 명단 · 기간은 교회 어드민에서 담당자가 다룬다.
--   두 서버(성경암송 api · 교회 어드민 church-admin)가 서비스 키로 읽고 쓴다. 앱(공개 키)은 이 표를 직접 못 읽는다.
--   맞대기(oc_key)는 **여기 한 곳**에서만 줄인다 — 두 저장소가 각자 줄이면 갈라진다.
--
-- ■ 받는 기간은 app_config 키 offeringConsent = {"open":"YYYY-MM-DD","close":"YYYY-MM-DD"} (KST · 양 끝 포함) — PUBLIC_CONFIG_KEYS 에 넣지 않는다(서버가 ocVisible 로 판정).
--
-- ■ 실행 순서(개발 먼저 → 운영) — 여러 번 돌려도 안전하다(if not exists · create or replace · drop trigger if exists)
--   1) 이 파일(개발) → python tools/sql-applied.py record supabase/offering_consent.sql --dev
--   2) 운영은 api 액션을 올리기 **전에**(새 표에 새 액션만 얹으므로 표가 먼저 — 스킬 sql-migrate ⑦)
--   ⚠️ oc_roster_list() 는 교회 어드민 SQL 003_church_people.sql 의 church_people 을 읽는다 — 그 표가 같은 DB 에 먼저 있어야 한다.
--
-- ■ 지킬 것
--   · 표마다 RLS + public · anon · authenticated revoke · **TO authenticated 금지**(운영 카카오 로그인 — authenticated = 누구나) · 정책 없음.
--   · 함수는 execute 를 public · anon · authenticated 에서 거두고 service_role 에만 준다(함수는 기본이 PUBLIC 실행 허용이다).
--   · 동의 기록에 user_id 를 두지 않는다(member_merge.sql 에 넣을 일이 없게) — 누가 냈나는 by_key(users.identity_key)로만.
--   · 선거가 끝나면 교회 어드민 「기록 모두 지우기」(ocWipe)가 명단을 지운다 — 기록은 cascade 로 함께 지워진다.
--
-- ■ 되돌리는 법(개발 · 아무도 안 쓸 때만): 표 먼저 — drop table offering_consent_records, offering_consent_roster(트리거도 함께 지워진다) →
--   drop function oc_roster_list(), oc_roster_find(text,text,text), oc_roster_find_many(jsonb), oc_roster_set_key(), oc_key(text,text,text) → delete from app_config where key = 'offeringConsent'
--   (함수를 먼저 지우면 트리거가 oc_roster_set_key 에 기대고 있어 2BP01 로 멈춘다)
begin;
set local lock_timeout = '5s';

-- ── 열쇠 함수 — 명단과 계정을 같은 법으로 줄인다 ───────────────────────────────
--   NFC → 모든 공백(NBSP · 전각 포함) 없앰 → 교구 끝 「교구」 뗌 → 목장 끝 「목장」 뗌 → 목장이 숫자뿐이면 앞 0 뗌(「0」 하나는 남김) → 목장이 남성 · 남성1 · 남성2 … 면 남성
--   예) oc_key('홍 길동', '믿음교구', '099목장') = '홍길동|믿음|99'
create or replace function public.oc_key(p_name text, p_gu text, p_mok text) returns text
language plpgsql immutable
set search_path = public
as $$
declare
  n text; g text; m text;
begin
  n := regexp_replace(normalize(coalesce(p_name, ''), NFC), '[\s\u00a0\u3000]', '', 'g');
  g := regexp_replace(normalize(coalesce(p_gu, ''), NFC), '[\s\u00a0\u3000]', '', 'g');
  m := regexp_replace(normalize(coalesce(p_mok, ''), NFC), '[\s\u00a0\u3000]', '', 'g');
  g := regexp_replace(g, '교구$', '');
  m := regexp_replace(m, '목장$', '');
  if m ~ '^남성[0-9]*$' then m := '남성'; end if;   -- 소망교구 교적 「남성1」「남성2」 ↔ 앱 계정 「남성」(교회 어드민 people-match 와 같은 규칙 · 2026-12-11 리뷰 F1)
  if m ~ '^[0-9]+$' then
    m := ltrim(m, '0');
    if m = '' then m := '0'; end if;
  end if;
  return n || '|' || g || '|' || m;
end
$$;

-- ── 표 ───────────────────────────────────────────────────────────────────────
-- 명단 — 선관위 담당자가 올린다. key 는 아래 트리거가 채운다(넣는 쪽은 name · gu · mok 만 준다)
create table if not exists public.offering_consent_roster (
  id         bigserial primary key,
  name       text not null,
  gu         text not null,
  mok        text not null,
  key        text not null unique,          -- oc_key(name, gu, mok) — 같은 열쇠가 두 줄이면 올리기에서 막힌다
  added_at   timestamptz not null default now()
);
alter table public.offering_consent_roster enable row level security;
revoke all on public.offering_consent_roster from public, anon, authenticated;
grant all on public.offering_consent_roster to service_role;
revoke all on sequence public.offering_consent_roster_id_seq from public, anon, authenticated;
grant all on sequence public.offering_consent_roster_id_seq to service_role;

-- 동의 기록 — 한 사람 한 줄. user_id 칸 없음
create table if not exists public.offering_consent_records (
  roster_id    bigint primary key references public.offering_consent_roster(id) on delete cascade,
  via          text not null check (via in ('app', 'paper')),
  phone        text not null default '',     -- 앱: 입력한 번호(010-…) · 종이: 비움
  form_ver     text not null default '',     -- 앱: 동의한 문구 판 · 종이: 'paper'
  by_key       text not null default '',     -- 앱: 낸 계정의 identity_key(user_id 대신) · 종이: 표시한 담당자
  submitted_at timestamptz not null default now()
);
alter table public.offering_consent_records enable row level security;
revoke all on public.offering_consent_records from public, anon, authenticated;
grant all on public.offering_consent_records to service_role;

-- ── 열쇠 채우기 트리거 ─────────────────────────────────────────────────────────
create or replace function public.oc_roster_set_key() returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.key := public.oc_key(new.name, new.gu, new.mok);
  return new;
end
$$;
drop trigger if exists oc_roster_set_key on public.offering_consent_roster;
create trigger oc_roster_set_key before insert or update of name, gu, mok on public.offering_consent_roster
  for each row execute function public.oc_roster_set_key();

-- ── 명단 줄 찾기 — 앱 api 가 users 줄의 이름 · 교구 · 목장으로 부른다 ──────────────────
create or replace function public.oc_roster_find(p_name text, p_gu text, p_mok text) returns bigint
language sql stable security definer
set search_path = public
as $$
  select r.id from public.offering_consent_roster r where r.key = public.oc_key(p_name, p_gu, p_mok) limit 1;
$$;

-- ── 명단 줄 여럿 찾기 — 교회 어드민 「종이 일괄 등록」(친구 2026-12-11)이 붙여 넣은 줄들로 부른다 ────────────
--   p_rows = [{"name":…,"gu":…,"mok":…}, …] → (i = 넣은 차례 0 부터, id = 명단 줄 id · 없으면 null). 배열이 아니면 빈 결과.
--   맞대기는 oc_key 한 곳(교회 어드민에서 따로 줄이지 않는다).
create or replace function public.oc_roster_find_many(p_rows jsonb)
returns table(i int, id bigint)
language sql stable security definer
set search_path = public
as $$
  select (e.ord - 1)::int,
         (select r.id from public.offering_consent_roster r
           where r.key = public.oc_key(e.v->>'name', e.v->>'gu', e.v->>'mok') limit 1)
  from jsonb_array_elements(case when jsonb_typeof(p_rows) = 'array' then p_rows else '[]'::jsonb end) with ordinality as e(v, ord)
  order by e.ord;
$$;

-- ── 현황 목록 — 교회 어드민용. 사용자 번호는 내보내지 않는다 ───────────────────────────
--   has_app    : users.type='교구' 이고 oc_key(users.name, gu, mok) 가 명단 열쇠와 같은 계정이 있나
--   app_accounts: 그런 계정이 몇 개인가(맨 끝 칸 · 철자만 다른 「홍 길동」/「홍길동」 · 「099」/「99」 가 한 줄에 닿는 것을 알아채게)
--   phone_check: 입력 번호가 없으면 '' · 교적(church_people)을 못 찾거나 찾은 교적에 번호가 없으면 'none'(화면 글 「교적에서 확인 못 함」 · 2026-12-11) · 교적 번호들(phone_digits — 띄어쓰기로 이은 숫자들)에 같은 번호가 있으면 'same' · 아니면 'diff'
--   ⚠️ 사람 수만큼 oc_key 를 다시 부르지 않게 열쇠 모음(ukeys · cp)을 먼저 만들어 합친다.
drop function if exists public.oc_roster_list();
create or replace function public.oc_roster_list()
returns table(id bigint, name text, gu text, mok text, via text, phone text, submitted_at timestamptz, has_app boolean, phone_check text, app_accounts int)
language plpgsql security definer
set search_path = public
as $$
#variable_conflict use_column
begin
  return query
  with ukeys as (
    select public.oc_key(u.name, u.gu, u.mok) as k, count(*)::int as n from public.users u where u.type = '교구' group by 1
  ),
  cp as (
    select public.oc_key(p.name, split_part(p.mok3, '-', 1), split_part(p.mok3, '-', 2)) as k, p.phone_digits as digits
    from public.church_people p
  )
  select r.id, r.name, r.gu, r.mok, c.via, coalesce(c.phone, ''), c.submitted_at,
    coalesce((select ukeys.n from ukeys where ukeys.k = r.key), 0) > 0,
    case
      when coalesce(c.phone, '') = '' then ''
      when not exists (select 1 from cp where cp.k = r.key and coalesce(cp.digits, '') <> '') then 'none'
      when exists (
        select 1 from cp
        where cp.k = r.key
          and regexp_replace(c.phone, '[^0-9]', '', 'g') = any (string_to_array(cp.digits, ' '))
      ) then 'same'
      else 'diff'
    end,
    coalesce((select ukeys.n from ukeys where ukeys.k = r.key), 0)
  from public.offering_consent_roster r
  left join public.offering_consent_records c on c.roster_id = r.id
  order by r.id;
end
$$;

-- ── 함수 실행 권한 — 서비스 키에만 ──────────────────────────────────────────────────
revoke all on function public.oc_key(text, text, text) from public, anon, authenticated;
grant execute on function public.oc_key(text, text, text) to service_role;
revoke all on function public.oc_roster_set_key() from public, anon, authenticated;
grant execute on function public.oc_roster_set_key() to service_role;
revoke all on function public.oc_roster_find(text, text, text) from public, anon, authenticated;
grant execute on function public.oc_roster_find(text, text, text) to service_role;
revoke all on function public.oc_roster_list() from public, anon, authenticated;
grant execute on function public.oc_roster_list() to service_role;
revoke all on function public.oc_roster_find_many(jsonb) from public, anon, authenticated;
grant execute on function public.oc_roster_find_many(jsonb) to service_role;

commit;

-- ── 확인 질의(맨 끝 select 하나만 보인다) — 기대: all_ok = true · n = 18 ─────────────────
select bool_and(ok) as all_ok, count(*) as n from (
  select public.oc_key('홍 길동', '믿음교구', '099목장') = '홍길동|믿음|99' as ok          -- 설계서 사례(꾸민 값)
  union all select public.oc_key('홍길동', '믿음', '99') = '홍길동|믿음|99'
  union all select public.oc_key('홍길동', '믿음교구', '099') = '홍길동|믿음|99'
  union all select public.oc_key(normalize('홍길동', NFD), '믿음', '99') = '홍길동|믿음|99'   -- NFD(맥에서 온 자모 분리) 이름
  union all select public.oc_key('가', '믿음', '0목장') = '가|믿음|0'                         -- 「0목장」
  union all select public.oc_key('가', '믿음', '000') = '가|믿음|0'
  union all select public.oc_key('가', '믿음', '새가족목장') = '가|믿음|새가족'               -- 숫자가 아닌 목장은 0 을 안 뗀다
  union all select public.oc_key('가', E'믿음\u00a0교구', '9 9목장') = '가|믿음|99'           -- NBSP · 가운데 공백
  union all select public.oc_key('가', '소망', '남성1') = '가|소망|남성'                       -- 남성 목장
  union all select public.oc_key('가', '소망교구', '남성2목장') = '가|소망|남성'
  union all select relrowsecurity from pg_class where oid = 'public.offering_consent_roster'::regclass
  union all select relrowsecurity from pg_class where oid = 'public.offering_consent_records'::regclass
  union all select not has_table_privilege('anon', 'public.offering_consent_roster', 'select')
  union all select not has_table_privilege('authenticated', 'public.offering_consent_records', 'select')
  union all select not has_function_privilege('anon', 'public.oc_roster_list()', 'execute')
  union all select not has_function_privilege('authenticated', 'public.oc_key(text,text,text)', 'execute')
  union all select to_regprocedure('public.oc_roster_find_many(jsonb)') is not null
  union all select not has_function_privilege('anon', 'public.oc_roster_find_many(jsonb)', 'execute')
) t;
