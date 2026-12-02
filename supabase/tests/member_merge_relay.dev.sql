-- 릴레이 성경쓰기 × 기록 합치기 — **개발에서만**(BEGIN … ROLLBACK). 결과에 「통과」 한 줄이 나오면 끝.
-- ⚠️ 이 저장소는 공개입니다 — 아래 이름은 모두 가상입니다.
--   ⓪ relay_members · relay_groups 에 쓰기 연결 트리거가 붙어 있고 relay_cells 에는 없다(relay.sql 뒤에 member_merge.sql 을 다시 돌렸는가)
--   ① 같은 모임의 두 줄 → 남는 쪽 한 줄(멤버 번호는 남는 쪽 · 들어온 날은 이른 것 · 한쪽이라도 활동 중이면 활동 중)
--   ② 두 계정 다 내보내진 모임 → 내보낸 채 한 줄 · 한쪽만 내보내졌으면 남는다
--   ③ 원본만 있던 모임 → 옮겨진다
--   ④ 모임지기 · 맡은 칸 · 쓴 칸이 남는 번호로 · before/after 기록 수
--   ⑤ 합친 뒤 남는 번호로 이어 쓰기(맡기 → 쓰기)가 된다
-- 개발 연결 확인: users 가 200명이 넘으면 운영으로 보고 멈춘다. 본문(룻기)이 없으면 relay_bible_text.sql 을 먼저.
-- ⚠️ 한글이 든 SQL 은 명령줄에 붙이지 말고 -f 로만 돌린다.
begin;
do $check$
declare
  tag text := upper(left(md5(random()::text || clock_timestamp()::text), 6));
  n int; r jsonb; s uuid; t uuid; o uuid; g1 uuid; g2 uuid; g3 uuid; g4 uuid; run1 uuid;
  ks text; kt text; ko text; tmid bigint; sjoined timestamptz; x record;
begin
  select count(*) into n from public.users;
  if n > 200 then raise exception 'member_merge_relay: users 가 %명 — 운영으로 보여 멈춥니다.', n; end if;
  if to_regclass('public.relay_cells') is null then raise exception 'member_merge_relay: relay.sql 을 먼저 돌리세요.'; end if;
  if not exists (select 1 from public.bible_text where book = 'ruth') then raise exception 'member_merge_relay: 룻기 본문이 없습니다 — relay_bible_text.sql 을 먼저.'; end if;
  if not exists (select 1 from pg_trigger where tgrelid = 'public.relay_members'::regclass and tgname = 'redirect_merged_member_write')
     or not exists (select 1 from pg_trigger where tgrelid = 'public.relay_groups'::regclass and tgname = 'redirect_merged_member_write') then
    raise exception '⓪ relay_members · relay_groups 에 쓰기 연결 트리거가 없습니다 — relay.sql 뒤에 member_merge.sql 을 다시 돌리세요.';
  end if;
  if exists (select 1 from pg_trigger where tgrelid = 'public.relay_cells'::regclass and tgname = 'redirect_merged_member_write') then
    raise exception '⓪ relay_cells 에 쓰기 연결 트리거가 있습니다 — 두 칸 트리거가 맡은 분의 쓰기를 버립니다(member_merge.sql 주석).';
  end if;

  ks := '교구|릴레이합치기점검|0|||가상s' || tag; kt := '교구|릴레이합치기점검|0|||가상t' || tag; ko := '교구|릴레이합치기점검|0|||가상o' || tag;
  insert into public.users(type, gu, mok, name, identity_key) values ('교구', '릴레이합치기점검', '0', '가상s' || tag, ks) returning id into s;
  insert into public.users(type, gu, mok, name, identity_key) values ('교구', '릴레이합치기점검', '0', '가상t' || tag, kt) returning id into t;
  insert into public.users(type, gu, mok, name, identity_key) values ('교구', '릴레이합치기점검', '0', '가상o' || tag, ko) returning id into o;

  -- g1 — s 가 만들고(모임지기 · 먼저) t 는 나중에 들어왔다 나갔다 · s 가 세 칸을 맡고 한 칸을 썼다
  r := public.relay_create(s, '합치기 점검', 'ruth', tag || 'A1');   g1 := (r->>'group_id')::uuid;
  update public.relay_members set joined_at = now() - interval '2 days' where group_id = g1 and user_id = s;
  select joined_at into sjoined from public.relay_members where group_id = g1 and user_id = s;
  perform public.relay_join(tag || 'A1', t);
  select mid into tmid from public.relay_members where group_id = g1 and user_id = t;
  perform public.relay_leave(g1, t);
  perform public.relay_claim(g1, s, 3);
  select id into run1 from public.relay_runs where group_id = g1 and finished_at is null;
  r := public.relay_write(g1, run1, 1, s);
  if (r->>'ok')::boolean is not true then raise exception '준비 — 쓰기: %', r; end if;
  -- g2 — o 의 모임 · 둘 다 내보내짐 · g3 — o 의 모임 · s 만 · g4 — t 의 모임 · s 만 내보내짐(t 는 모임지기로 남아 있다)
  r := public.relay_create(o, '둘 다 내보냄', 'ruth', tag || 'A2');  g2 := (r->>'group_id')::uuid;
  r := public.relay_create(o, '원본만', 'ruth', tag || 'A3');        g3 := (r->>'group_id')::uuid;
  r := public.relay_create(t, '한쪽만 내보냄', 'ruth', tag || 'A4'); g4 := (r->>'group_id')::uuid;
  perform public.relay_join(tag || 'A2', s); perform public.relay_join(tag || 'A2', t); perform public.relay_join(tag || 'A3', s);
  perform public.relay_join(tag || 'A4', s);
  for x in select mid from public.relay_members where group_id = g2 and user_id in (s, t) loop
    perform public.relay_manage(g2, o, 'kick', null, x.mid, null);
  end loop;
  select mid into x from public.relay_members where group_id = g4 and user_id = s;
  perform public.relay_manage(g4, t, 'kick', null, x.mid, null);

  r := public.admin_merge_members(s, t, ks, kt, '개발 점검 — 릴레이(되돌림)');
  if (r->>'ok')::boolean is not true then raise exception '합치기: %', r; end if;

  -- ① g1
  if (select count(*) from public.relay_members where group_id = g1 and user_id in (s, t)) <> 1 then raise exception '① 한 줄'; end if;
  select * into x from public.relay_members where group_id = g1 and user_id = t;
  if x.mid <> tmid then raise exception '① 멤버 번호는 남는 쪽 것: % / %', x.mid, tmid; end if;
  if x.joined_at <> sjoined then raise exception '① 들어온 날은 이른 것'; end if;
  if x.left_at is not null or x.kicked_at is not null then raise exception '① 활동 중'; end if;
  -- ② g2(둘 다 내보냄) · g4(한쪽만)
  select * into x from public.relay_members where group_id = g2 and user_id = t;
  if x.kicked_at is null or x.left_at is null or (select count(*) from public.relay_members where group_id = g2 and user_id in (s, t)) <> 1 then
    raise exception '② 둘 다 내보내졌으면 내보낸 채 한 줄'; end if;
  select * into x from public.relay_members where group_id = g4 and user_id = t;
  if x.kicked_at is not null or x.left_at is not null then raise exception '② 한쪽만 내보내졌으면 남는다'; end if;
  -- ③ g3
  if not exists (select 1 from public.relay_members where group_id = g3 and user_id = t and left_at is null) then raise exception '③ 옮겨진다'; end if;
  -- ④ 모임지기 · 칸 · 기록 수
  if (select owner_id from public.relay_groups where id = g1) <> t then raise exception '④ 모임지기'; end if;
  if (select written_by from public.relay_cells where run_id = run1 and idx = 1) <> t then raise exception '④ 쓴 칸'; end if;
  if (select count(*) from public.relay_cells where run_id = run1 and claimed_by = t) <> 2 then raise exception '④ 맡은 칸'; end if;
  if exists (select 1 from public.relay_cells where claimed_by = s or written_by = s) or exists (select 1 from public.relay_members where user_id = s)
     or exists (select 1 from public.relay_groups where owner_id = s) then raise exception '④ 원본 번호가 남았다'; end if;
  if (r->'before_counts'->'source'->>'relay_members')::int <> 4 or (r->'before_counts'->'source'->>'relay_groups')::int <> 1
     or (r->'before_counts'->'source'->>'relay_cells')::int <> 3 or (r->'after_counts'->>'relay_members')::int <> 4
     or (r->'after_counts'->>'relay_groups')::int <> 2 or (r->'after_counts'->>'relay_cells')::int <> 3 then
    raise exception '④ 기록 수: %', r; end if;
  -- ⑤ 남는 번호로 이어 쓰기
  select count(*) into n from public.relay_claim(g1, t, 3);
  if n <> 2 then raise exception '⑤ 맡아 둔 두 칸을 그대로: %', n; end if;
  r := public.relay_write(g1, run1, 2, t);
  if (r->>'ok')::boolean is not true or (r->>'written')::int <> 2 then raise exception '⑤ 쓰기: %', r; end if;
end $check$;
rollback;
select '통과 — member_merge_relay' as result;
