-- ✍️ 릴레이 성경쓰기(2026-12-02) — 표 여섯 · 함수 아홉 · 처음 책 일곱
--   설계 docs/superpowers/specs/2026-12-02-relay-bible-writing-design.md · 계획 docs/superpowers/plans/2026-12-02-relay-bible-writing.md
--
-- ■ 무엇
--   초대 모임이 교회가 고른 책 한 권을 앱에서 따라 치며 이어 쓴다. 원자성이 필요한 일은 모두 이 파일의 함수가 한 트랜잭션으로 한다 —
--   api(service role)만 부른다(relay.ts 의 relayAction). 상한 숫자(모임당 30명 · 만든 열린 모임 3 · 들어간 열린 모임 5 · 이름 20자 ·
--   한 번에 맡는 절 3 · 맡는 시간 30분)는 **여기서** 지킨다 — relay.ts 의 RELAY_LIMITS 는 같은 숫자를 말에만 쓴다(tests/relay-sql.test.cjs 가 맞댄다).
--
-- ■ 실행 순서(개발 먼저 → 운영) — 여러 번 돌려도 안전하다(if not exists · create or replace · on conflict do nothing)
--   1) 이 파일
--   2) 본문: python tools/relay-bible-sql.py → supabase/relay_bible_text.sql(커밋 안 함) 을 같은 DB 에
--   3) supabase/member_merge.sql 을 **다시**(쓰기 연결 트리거가 relay_members · relay_groups 에 붙는다)
--   4) 개발에서만: supabase/tests/relay_rules.dev.sql · supabase/tests/member_merge_relay.dev.sql (BEGIN … ROLLBACK)
--   새 표에 새 액션만 얹으므로 **표가 먼저**(빈 표는 아무도 안 읽는다 — 스킬 sql-migrate ⑦).
--
-- ■ 지킬 것
--   · 표마다 RLS + public · anon · authenticated revoke · **TO authenticated 금지**(운영 카카오 로그인 — authenticated = 누구나) · 정책 없음.
--   · 함수는 security invoker(기본) + set search_path = public + execute revoke — service_role 만 부른다.
--   · 응답 jsonb 에 user_id · owner_id · claimed_by · written_by 를 싣지 않는다(이름 · me · mid 만).
--   · 쓰기는 challenge_log · daily_activity(암송 순위 · 「오늘 N회」 · 가을 동행 도장)에 넣지 않는다.
--   · 잠금 차례: 사람 잠금(pg_advisory_xact_lock(7240920, hashtext(user))) → 모임 줄 for update → 칸. run 줄은 relay_write 만 잠근다.
--
-- ■ 되돌리는 법(개발 · 아무도 안 쓸 때만): drop function 아홉 → drop table relay_cells, relay_runs, relay_members, relay_groups, bible_text, relay_books.
begin;
set local lock_timeout = '5s';

-- ── 표 ──────────────────────────────────────────────────────
-- 책 목록(교회가 고른 것) — 1단계는 SQL 로만 · 2단계에 교회 어드민 화면
create table if not exists public.relay_books (
  book        text primary key,                 -- 영문 코드(ruth · mark …)
  title       text not null,                    -- 「빌립보서」
  short       text not null,                    -- 원본 줄머리 「빌」 · 화면 「빌 3:12」
  verse_count int not null default 0,           -- 본문을 넣은 뒤 relay_bible_text.sql 이 맞춘다
  sort_order  int not null default 0,
  is_active   boolean not null default true
);
alter table public.relay_books enable row level security;
revoke all on public.relay_books from public, anon, authenticated;
grant all on public.relay_books to service_role;

-- 본문(고른 책만) — ⚠️ 넣는 SQL(relay_bible_text.sql)은 커밋하지 않는다(공개 저장소 · 개역개정)
create table if not exists public.bible_text (
  book text not null references public.relay_books(book),
  ch   int not null,
  vs   int not null,
  body text not null,
  primary key (book, ch, vs)
);
alter table public.bible_text enable row level security;
revoke all on public.bible_text from public, anon, authenticated;
grant all on public.bible_text to service_role;

-- 모임 — 모임지기 = owner_id
create table if not exists public.relay_groups (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 20 and position(chr(10) in name) = 0),
  invite_code text not null unique check (char_length(invite_code) = 8),
  owner_id    uuid references public.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  closed_at   timestamptz
);
alter table public.relay_groups enable row level security;
revoke all on public.relay_groups from public, anon, authenticated;
grant all on public.relay_groups to service_role;
create index if not exists relay_groups_owner on public.relay_groups(owner_id) where closed_at is null;

-- 멤버 — 모임·사람에 한 줄. 나가면 left_at · 내보내면 left_at + kicked_at(다시 못 들어온다) · mid 는 화면이 멤버를 가리키는 번호
create table if not exists public.relay_members (
  mid       bigint generated always as identity unique,
  group_id  uuid not null references public.relay_groups(id) on delete cascade,
  user_id   uuid not null references public.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  left_at   timestamptz,
  kicked_at timestamptz,
  primary key (group_id, user_id)
);
alter table public.relay_members enable row level security;
revoke all on public.relay_members from public, anon, authenticated;
grant all on public.relay_members to service_role;
revoke all on sequence public.relay_members_mid_seq from public, anon, authenticated;
grant usage, select on sequence public.relay_members_mid_seq to service_role;
create index if not exists relay_members_user on public.relay_members(user_id);

-- 한 권 쓰기 — 진행 중인 책은 모임당 하나(부분 unique)
create table if not exists public.relay_runs (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public.relay_groups(id) on delete cascade,
  book        text not null references public.relay_books(book),
  started_at  timestamptz not null default now(),
  finished_at timestamptz
);
alter table public.relay_runs enable row level security;
revoke all on public.relay_runs from public, anon, authenticated;
grant all on public.relay_runs to service_role;
create unique index if not exists relay_runs_one_active on public.relay_runs(group_id) where finished_at is null;
create index if not exists relay_runs_group on public.relay_runs(group_id, started_at desc);

-- 절 칸 — 책을 시작할 때 절 수만큼 한꺼번에(relay_start_run). 맡기는 relay_claim 한 곳 · 쓰기는 relay_write 한 곳
create table if not exists public.relay_cells (
  run_id        uuid not null references public.relay_runs(id) on delete cascade,
  idx           int not null,
  ch            int not null,
  vs            int not null,
  claimed_by    uuid references public.users(id) on delete set null,
  claimed_until timestamptz,
  written_by    uuid references public.users(id) on delete set null,
  written_at    timestamptz,
  primary key (run_id, idx)
);
alter table public.relay_cells enable row level security;
revoke all on public.relay_cells from public, anon, authenticated;
grant all on public.relay_cells to service_role;
create index if not exists relay_cells_open on public.relay_cells(run_id, idx) where written_at is null;
create index if not exists relay_cells_writer on public.relay_cells(written_by) where written_by is not null;
create index if not exists relay_cells_claimer on public.relay_cells(claimed_by) where claimed_by is not null;

-- 처음 책 일곱(성경 차례) — verse_count 는 0 · 본문을 넣은 뒤 맞춘다. 다시 돌려도 켬/끔 · 차례를 덮지 않는다.
insert into public.relay_books(book, title, short, verse_count, sort_order, is_active) values
  ('ruth', '룻기', '룻', 0, 1, true),
  ('jonah', '요나', '욘', 0, 2, true),
  ('mark', '마가복음', '막', 0, 3, true),
  ('eph', '에베소서', '엡', 0, 4, true),
  ('phil', '빌립보서', '빌', 0, 5, true),
  ('jas', '야고보서', '약', 0, 6, true),
  ('1john', '요한일서', '요일', 0, 7, true)
on conflict (book) do nothing;

-- ── 함수 ────────────────────────────────────────────────────
-- 새 run — 칸은 bible_text 를 장 · 절 차례로 idx 1부터. 부르는 쪽(relay_create · relay_next)이 모임 줄을 잡은 뒤 부른다.
create or replace function public.relay_start_run(p_group uuid, p_book text)
returns uuid language plpgsql set search_path = public as $$
declare v_run uuid;
begin
  if exists (select 1 from relay_runs where group_id = p_group and finished_at is null) then
    raise exception 'relay-active';
  end if;
  if not exists (select 1 from bible_text where book = p_book) then
    raise exception 'relay-no-text';
  end if;
  insert into relay_runs(group_id, book) values (p_group, p_book) returning id into v_run;
  insert into relay_cells(run_id, idx, ch, vs)
    select v_run, (row_number() over (order by t.ch, t.vs))::int, t.ch, t.vs
      from bible_text t where t.book = p_book;
  return v_run;
end;
$$;

-- 모임 만들기 — 모임 + 모임지기 멤버 줄 + 첫 run 을 한 번에
create or replace function public.relay_create(p_user uuid, p_name text, p_book text, p_code text)
returns jsonb language plpgsql set search_path = public as $$
declare v_group uuid; n int;
begin
  perform pg_advisory_xact_lock(7240920, hashtext(p_user::text));   -- 같은 분이 두 기기로 동시에 만들어도 상한을 넘지 않게
  if not exists (select 1 from relay_books where book = p_book and is_active)
     or not exists (select 1 from bible_text where book = p_book) then
    return jsonb_build_object('ok', false, 'error', 'book');
  end if;
  select count(*) into n from relay_groups where owner_id = p_user and closed_at is null;
  if n >= 3 then return jsonb_build_object('ok', false, 'error', 'limit-own'); end if;
  select count(*) into n from relay_members m join relay_groups g on g.id = m.group_id
   where m.user_id = p_user and m.left_at is null and g.closed_at is null;
  if n >= 5 then return jsonb_build_object('ok', false, 'error', 'limit-join'); end if;
  if exists (select 1 from relay_groups where invite_code = p_code) then
    return jsonb_build_object('ok', false, 'error', 'code-taken');
  end if;
  insert into relay_groups(name, invite_code, owner_id) values (p_name, p_code, p_user) returning id into v_group;
  insert into relay_members(group_id, user_id) values (v_group, p_user);
  perform relay_start_run(v_group, p_book);
  return jsonb_build_object('ok', true, 'group_id', v_group);
exception when unique_violation then
  -- 같은 코드를 두 분이 동시에 받은 경우 — api 가 새 코드로 한 번 더 부른다
  return jsonb_build_object('ok', false, 'error', 'code-taken');
end;
$$;

-- 들어가기 — 모임 줄을 for update 로 잡고 센다(30명째 둘이 동시에 들어와도 31명이 되지 않는다). 나갔던 분은 left_at 을 비운다.
create or replace function public.relay_join(p_code text, p_user uuid)
returns jsonb language plpgsql set search_path = public as $$
declare g record; m record; n int;
begin
  perform pg_advisory_xact_lock(7240920, hashtext(p_user::text));   -- 같은 분이 여러 모임에 동시에 들어가도 5개를 넘지 않게
  select id, closed_at, owner_id into g from relay_groups where invite_code = p_code for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'no-code'); end if;
  if g.closed_at is not null then return jsonb_build_object('ok', false, 'error', 'closed-group'); end if;
  select left_at, kicked_at into m from relay_members where group_id = g.id and user_id = p_user for update;
  if found and m.kicked_at is not null then return jsonb_build_object('ok', false, 'error', 'kicked'); end if;
  if found and m.left_at is null then
    return jsonb_build_object('ok', true, 'group_id', g.id, 'already', true);
  end if;
  select count(*) into n from relay_members where group_id = g.id and left_at is null;
  if n >= 30 then return jsonb_build_object('ok', false, 'error', 'full'); end if;
  select count(*) into n from relay_members x join relay_groups y on y.id = x.group_id
   where x.user_id = p_user and x.left_at is null and y.closed_at is null;
  if n >= 5 then return jsonb_build_object('ok', false, 'error', 'limit-join'); end if;
  -- (위 select count 가 found 를 덮었다 — 줄이 있는지는 다시 본다: 있으면 나갔던 분)
  if exists (select 1 from relay_members where group_id = g.id and user_id = p_user) then
    -- 다시 들어오면 들어온 날도 새로 — 멤버 차례 · 모임지기 잇는 차례(「가장 먼저 들어온 분」)에서 옛 날짜로 맨 앞에 서지 않게
    update relay_members set left_at = null, joined_at = now() where group_id = g.id and user_id = p_user;
  else
    insert into relay_members(group_id, user_id) values (g.id, p_user);
  end if;
  -- 모임지기 계정이 지워져 비어 있으면(owner_id on delete set null) 가장 먼저 들어온 분이 맡는다
  if g.owner_id is null then
    update relay_groups set owner_id = (select x.user_id from relay_members x where x.group_id = g.id and x.left_at is null
                                         order by x.joined_at, x.mid limit 1)
     where id = g.id;
  end if;
  return jsonb_build_object('ok', true, 'group_id', g.id, 'already', false);
end;
$$;

-- 나가기 — 맡아 둔 칸은 놓는다 · 모임지기면 가장 먼저 들어온 남은 분에게 넘기고, 남은 분이 없으면 모임을 닫는다
create or replace function public.relay_leave(p_group uuid, p_user uuid)
returns jsonb language plpgsql set search_path = public as $$
declare g record; v_next uuid;
begin
  select id, owner_id into g from relay_groups where id = p_group for update;
  if not found or not exists (select 1 from relay_members where group_id = p_group and user_id = p_user and left_at is null) then
    return jsonb_build_object('ok', false, 'error', 'not-member');
  end if;
  update relay_members set left_at = now() where group_id = p_group and user_id = p_user;
  update relay_cells c set claimed_by = null, claimed_until = null
    from relay_runs r
   where r.id = c.run_id and r.group_id = p_group and c.claimed_by = p_user and c.written_at is null;
  if g.owner_id is null or g.owner_id = p_user then
    select m.user_id into v_next from relay_members m
     where m.group_id = p_group and m.left_at is null order by m.joined_at, m.mid limit 1;
    if v_next is null then
      update relay_groups set closed_at = coalesce(closed_at, now()) where id = p_group;
    else
      update relay_groups set owner_id = v_next where id = p_group;
    end if;
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- 모임지기의 관리 — rename(p_name) · kick(p_mid) · recode(p_code) · close
create or replace function public.relay_manage(p_group uuid, p_user uuid, p_op text, p_name text, p_mid bigint, p_code text)
returns jsonb language plpgsql set search_path = public as $$
declare g record; v_target uuid; v_first uuid;
begin
  if p_op is null or p_op not in ('rename', 'kick', 'recode', 'close') then
    return jsonb_build_object('ok', false, 'error', 'bad-op');
  end if;
  select id, owner_id, closed_at into g from relay_groups where id = p_group for update;
  -- 모임지기 계정이 지워져 비어 있으면(owner_id on delete set null) 가장 먼저 들어온 남은 분이 맡는다(relay_join · relay_home 과 같은 규칙)
  --   — 그러지 않으면 누가 들어오거나 나가기 전까지 아무도 이름 · 내보내기 · 코드 · 닫기를 못 한다
  if found and g.closed_at is null and g.owner_id is null then
    select m.user_id into v_first from relay_members m
     where m.group_id = p_group and m.left_at is null order by m.joined_at, m.mid limit 1;
    if v_first is not null then
      update relay_groups set owner_id = v_first where id = p_group;
      g.owner_id := v_first;
    end if;
  end if;
  if not found or g.closed_at is not null or g.owner_id is distinct from p_user
     or not exists (select 1 from relay_members where group_id = p_group and user_id = p_user and left_at is null) then
    return jsonb_build_object('ok', false, 'error', 'not-owner');
  end if;
  if p_op = 'rename' then
    update relay_groups set name = p_name where id = p_group;
  elsif p_op = 'kick' then
    select m.user_id into v_target from relay_members m where m.group_id = p_group and m.mid = p_mid and m.left_at is null;
    if v_target is null then return jsonb_build_object('ok', false, 'error', 'no-member'); end if;
    if v_target = p_user then return jsonb_build_object('ok', false, 'error', 'self'); end if;
    update relay_members set left_at = now(), kicked_at = now() where group_id = p_group and user_id = v_target;
    update relay_cells c set claimed_by = null, claimed_until = null
      from relay_runs r
     where r.id = c.run_id and r.group_id = p_group and c.claimed_by = v_target and c.written_at is null;
  elsif p_op = 'recode' then
    if exists (select 1 from relay_groups where invite_code = p_code and id <> p_group) then
      return jsonb_build_object('ok', false, 'error', 'code-taken');
    end if;
    update relay_groups set invite_code = p_code where id = p_group;
  else
    update relay_groups set closed_at = now() where id = p_group;
  end if;
  return jsonb_build_object('ok', true);
exception when unique_violation then
  return jsonb_build_object('ok', false, 'error', 'code-taken');
end;
$$;

-- 다음 책 — 완주한 모임의 멤버 누구나. 모임 줄을 잡아 두 분이 동시에 눌러도 run 이 하나만 생긴다.
create or replace function public.relay_next(p_group uuid, p_user uuid, p_book text)
returns jsonb language plpgsql set search_path = public as $$
declare g record; v_run uuid;
begin
  select id, closed_at into g from relay_groups where id = p_group for update;
  if not found or g.closed_at is not null
     or not exists (select 1 from relay_members where group_id = p_group and user_id = p_user and left_at is null) then
    return jsonb_build_object('ok', false, 'error', 'not-member');
  end if;
  if exists (select 1 from relay_runs where group_id = p_group and finished_at is null) then
    return jsonb_build_object('ok', false, 'error', 'active');
  end if;
  if not exists (select 1 from relay_books where book = p_book and is_active)
     or not exists (select 1 from bible_text where book = p_book) then
    return jsonb_build_object('ok', false, 'error', 'book');
  end if;
  v_run := relay_start_run(p_group, p_book);
  return jsonb_build_object('ok', true, 'run_id', v_run);
end;
$$;

-- 절 맡기 — 「이어서 쓰기」는 여기 한 곳. 그분이 시한 안에 맡은 칸이 있으면 그것을(두 기기 · 새로고침에도 같은 절),
--   없으면 다음 빈 칸(안 쓰였고 · 맡은 분이 없거나 시한이 지난 칸)을 idx 차례로 p_n(1~3)개 30분 맡긴다.
--   for update skip locked — 두 분이 동시에 불러도 같은 칸이 나가지 않는다. 시한이 지난 칸은 지우는 크론 없이 시한으로 다시 빈칸.
--   멤버가 아니거나 · 닫힌 모임이거나 · 진행 중인 run 이 없으면 빈 결과.
create or replace function public.relay_claim(p_group uuid, p_user uuid, p_n int)
returns table(run_id uuid, idx int, ch int, vs int, body text, claimed_until timestamptz)
language plpgsql set search_path = public as $$
#variable_conflict use_column
declare v_run uuid; v_n int := least(greatest(coalesce(p_n, 3), 1), 3);
begin
  perform pg_advisory_xact_lock(7240920, hashtext(p_user::text));   -- 같은 분의 두 기기가 동시에 불러도 3절만
  if not exists (select 1 from relay_members m join relay_groups g on g.id = m.group_id
                  where m.group_id = p_group and m.user_id = p_user and m.left_at is null and g.closed_at is null) then
    return;
  end if;
  select r.id into v_run from relay_runs r where r.group_id = p_group and r.finished_at is null;
  if v_run is null then return; end if;
  if not exists (select 1 from relay_cells c where c.run_id = v_run and c.claimed_by = p_user
                    and c.written_at is null and c.claimed_until > now()) then
    with pick as (
      select c2.idx from relay_cells c2
       where c2.run_id = v_run and c2.written_at is null
         and (c2.claimed_by is null or c2.claimed_until is null or c2.claimed_until <= now())
       order by c2.idx
       limit v_n
       for update skip locked
    )
    update relay_cells c set claimed_by = p_user, claimed_until = now() + interval '30 minutes'
      from pick where c.run_id = v_run and c.idx = pick.idx;
  end if;
  return query
    select c.run_id, c.idx, c.ch, c.vs, t.body, c.claimed_until
      from relay_cells c
      join relay_runs r on r.id = c.run_id
      join bible_text t on t.book = r.book and t.ch = c.ch and t.vs = c.vs
     where c.run_id = v_run and c.claimed_by = p_user and c.written_at is null and c.claimed_until > now()
     order by c.idx;
end;
$$;

-- 쓰기 — **run 줄을 먼저 잠근다**(마지막 절 둘이 동시에 들어와도 완주를 한 번만 적는다 — 칸을 먼저 잠그면 둘이 서로 「하나 남았다」로 본다).
--   맞는지 견주기는 api(relayMatch)가 한다. 여기는 칸 차지만: 그분이 맡은 칸(시한이 지났어도 아무도 다시 안 맡았으면)만 쓴다.
--   이미 그분이 쓴 칸이면 ok(두 번 눌러도 같은 답) · 남이 맡았거나 쓴 칸은 taken.
create or replace function public.relay_write(p_group uuid, p_run uuid, p_idx int, p_user uuid)
returns jsonb language plpgsql set search_path = public as $$
declare r record; c record; v_written int; v_total int;
begin
  select x.id, x.finished_at into r
    from relay_runs x join relay_groups g on g.id = x.group_id
   where x.id = p_run and x.group_id = p_group and g.closed_at is null
   for update of x;
  if not found then return jsonb_build_object('ok', false, 'error', 'no-run'); end if;
  select written_by, written_at, claimed_by into c from relay_cells where run_id = p_run and idx = p_idx for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'no-cell'); end if;
  if c.written_at is not null then
    if c.written_by is distinct from p_user then return jsonb_build_object('ok', false, 'error', 'taken'); end if;
    select count(*) filter (where written_at is not null), count(*) into v_written, v_total from relay_cells where run_id = p_run;
    return jsonb_build_object('ok', true, 'finished', r.finished_at is not null, 'written', v_written, 'total', v_total);
  end if;
  if r.finished_at is not null then return jsonb_build_object('ok', false, 'error', 'finished'); end if;
  if c.claimed_by is distinct from p_user then return jsonb_build_object('ok', false, 'error', 'taken'); end if;
  update relay_cells set written_by = p_user, written_at = now(), claimed_by = null, claimed_until = null
   where run_id = p_run and idx = p_idx;
  select count(*) filter (where written_at is not null), count(*) into v_written, v_total from relay_cells where run_id = p_run;
  if v_written = v_total then
    update relay_runs set finished_at = now() where id = p_run;
  end if;
  return jsonb_build_object('ok', true, 'finished', v_written = v_total, 'written', v_written, 'total', v_total);
end;
$$;

-- 첫 화면 자료 — 들어가 있는(left_at null) 열린(closed_at null) 모임만 · 들어온 차례.
--   멤버는 들어온 차례 · count · today 는 진행 중인 책 기준 · today 는 KST 오늘 · finished 는 최근 것부터.
--   baton.name 이 null 이면 그 절을 쓴 분이 모임을 나갔거나 계정을 지웠다(화면은 「함께했던 분」).
--   ⚠️ user_id · owner_id · claimed_by · written_by 를 싣지 않는다 — type · gu · bu 는 api 가 relayLabels 에 쓰고 뗀다.
create or replace function public.relay_home(p_user uuid)
returns jsonb language plpgsql stable set search_path = public as $$
declare v_today date := (now() at time zone 'Asia/Seoul')::date; v jsonb;
begin
  select coalesce(jsonb_agg(x.j order by x.joined_at, x.mid), '[]'::jsonb) into v from (
    select me.joined_at, me.mid, jsonb_build_object(
      'id', g.id,
      'name', g.name,
      'code', g.invite_code,
      -- 모임지기 계정이 지워져 비었으면 가장 먼저 들어온 남은 분을 모임지기로 보여 준다(관리하면 relay_manage 가 그분께 넘긴다)
      'owner', coalesce(g.owner_id = p_user, false)
               or coalesce(g.owner_id is null and p_user = (select m2.user_id from relay_members m2
                    where m2.group_id = g.id and m2.left_at is null order by m2.joined_at, m2.mid limit 1), false),
      'created_at', g.created_at,
      'run', (
        select jsonb_build_object(
          'id', r.id, 'book', r.book, 'title', b.title, 'short', b.short,
          'total', (select count(*) from relay_cells c where c.run_id = r.id),
          'written', (select count(*) from relay_cells c where c.run_id = r.id and c.written_at is not null),
          'started_at', r.started_at,
          'chapters', (
            select coalesce(jsonb_agg(jsonb_build_object('ch', q.ch, 'total', q.total, 'written', q.written) order by q.ch), '[]'::jsonb)
              from (select c.ch, count(*) as total, count(c.written_at) as written
                      from relay_cells c where c.run_id = r.id group by c.ch) q),
          'baton', (
            select jsonb_build_object('name', u.name, 'ch', c.ch, 'vs', c.vs, 'at', c.written_at)
              from relay_cells c
              left join relay_members wm on wm.group_id = g.id and wm.user_id = c.written_by and wm.left_at is null
              left join users u on u.id = wm.user_id
             where c.run_id = r.id and c.written_at is not null
             order by c.written_at desc, c.idx desc
             limit 1))
          from relay_runs r join relay_books b on b.book = r.book
         where r.group_id = g.id and r.finished_at is null),
      'finished', (
        select coalesce(jsonb_agg(jsonb_build_object(
                 'run_id', r.id, 'book', r.book, 'title', b.title, 'started_at', r.started_at, 'finished_at', r.finished_at,
                 'total', (select count(*) from relay_cells c where c.run_id = r.id)) order by r.finished_at desc), '[]'::jsonb)
          from relay_runs r join relay_books b on b.book = r.book
         where r.group_id = g.id and r.finished_at is not null),
      'members', (
        select coalesce(jsonb_agg(jsonb_build_object(
                 'mid', m.mid, 'name', u.name, 'type', u.type, 'gu', u.gu, 'bu', u.bu,
                 'count', (select count(*) from relay_cells c join relay_runs r on r.id = c.run_id
                            where r.group_id = g.id and r.finished_at is null and c.written_by = m.user_id),
                 'today', exists (select 1 from relay_cells c join relay_runs r on r.id = c.run_id
                                   where r.group_id = g.id and r.finished_at is null and c.written_by = m.user_id
                                     and (c.written_at at time zone 'Asia/Seoul')::date = v_today),
                 'me', m.user_id = p_user) order by m.joined_at, m.mid), '[]'::jsonb)
          from relay_members m join users u on u.id = m.user_id
         where m.group_id = g.id and m.left_at is null)
    ) as j
    from relay_members me join relay_groups g on g.id = me.group_id
    where me.user_id = p_user and me.left_at is null and g.closed_at is null
  ) x;
  return jsonb_build_object('groups', v);
end;
$$;

-- ── 권한 — service_role 만 ─────────────────────────────────────
revoke execute on function public.relay_home(uuid) from public, anon, authenticated;
revoke execute on function public.relay_create(uuid, text, text, text) from public, anon, authenticated;
revoke execute on function public.relay_join(text, uuid) from public, anon, authenticated;
revoke execute on function public.relay_leave(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.relay_manage(uuid, uuid, text, text, bigint, text) from public, anon, authenticated;
revoke execute on function public.relay_start_run(uuid, text) from public, anon, authenticated;
revoke execute on function public.relay_next(uuid, uuid, text) from public, anon, authenticated;
revoke execute on function public.relay_claim(uuid, uuid, int) from public, anon, authenticated;
revoke execute on function public.relay_write(uuid, uuid, int, uuid) from public, anon, authenticated;
grant execute on function public.relay_home(uuid) to service_role;
grant execute on function public.relay_create(uuid, text, text, text) to service_role;
grant execute on function public.relay_join(text, uuid) to service_role;
grant execute on function public.relay_leave(uuid, uuid) to service_role;
grant execute on function public.relay_manage(uuid, uuid, text, text, bigint, text) to service_role;
grant execute on function public.relay_start_run(uuid, text) to service_role;
grant execute on function public.relay_next(uuid, uuid, text) to service_role;
grant execute on function public.relay_claim(uuid, uuid, int) to service_role;
grant execute on function public.relay_write(uuid, uuid, int, uuid) to service_role;
commit;
