-- 나의 기도제목 × 기록 합치기 — **개발에서만**(BEGIN … ROLLBACK). 결과에 「통과」 한 줄이 나오면 끝.
-- ⚠️ 이 저장소는 공개입니다 — 아래 이름은 모두 가상입니다. 한글이 든 SQL 은 명령줄에 붙이지 말고 -f 로만 돌린다.
--   ⓪ prayer_topics · prayer_days 에 쓰기 연결 트리거가 붙어 있다(prayer_topics.sql 뒤에 member_merge.sql 을 다시 돌렸는가)
--   ① 원본(s)의 기도제목 둘(하나는 응답받음) · 기도한 날 셋이 남는 쪽(t)으로 — 번호 · 날짜 · 메모 그대로 · before/after 기록 수
--   ② 합친 뒤 옛 번호(s)로 온 쓰기는 남는 번호(t)로 바뀐다 — 기도제목도 기도한 날도
--   ③ 두 계정을 합쳐 활성이 20 을 넘어도 합치기는 된다(제한은 새로 넣을 때만) — 그 뒤 새 기도제목은 prayer-limit
-- 개발 연결 확인: users 가 200명이 넘으면 운영으로 보고 멈춘다.
begin;
do $check$
declare
  tag text := upper(left(md5(random()::text || clock_timestamp()::text), 6));
  n int; r jsonb; s uuid; t uuid; s2 uuid; t2 uuid; ks text; kt text; ks2 text; kt2 text;
  ta uuid; tb uuid; tc uuid; msg text; today date := date '2027-01-10';
begin
  select count(*) into n from public.users;
  if n > 200 then raise exception 'member_merge_prayer: users 가 %명 — 운영으로 보여 멈춥니다.', n; end if;
  if to_regclass('public.prayer_days') is null then raise exception 'member_merge_prayer: prayer_topics.sql 을 먼저 돌리세요.'; end if;
  if not exists (select 1 from pg_trigger where tgrelid = 'public.prayer_topics'::regclass and tgname = 'redirect_merged_member_write')
     or not exists (select 1 from pg_trigger where tgrelid = 'public.prayer_days'::regclass and tgname = 'redirect_merged_member_write') then
    raise exception '⓪ prayer_topics · prayer_days 에 쓰기 연결 트리거가 없습니다 — prayer_topics.sql 뒤에 member_merge.sql 을 다시 돌리세요.';
  end if;

  ks := '교구|기도합치기점검|0|||가상s' || tag;  kt := '교구|기도합치기점검|0|||가상t' || tag;
  ks2 := '교구|기도합치기점검|0|||가상u' || tag; kt2 := '교구|기도합치기점검|0|||가상v' || tag;
  insert into public.users(type, gu, mok, name, identity_key) values ('교구', '기도합치기점검', '0', '가상s' || tag, ks) returning id into s;
  insert into public.users(type, gu, mok, name, identity_key) values ('교구', '기도합치기점검', '0', '가상t' || tag, kt) returning id into t;
  insert into public.users(type, gu, mok, name, identity_key) values ('교구', '기도합치기점검', '0', '가상u' || tag, ks2) returning id into s2;
  insert into public.users(type, gu, mok, name, identity_key) values ('교구', '기도합치기점검', '0', '가상v' || tag, kt2) returning id into t2;

  -- ① s: A(기도 중 · 기도한 날 둘) · B(응답받음 · 하나) / t: C(기도 중 · 하나)
  insert into public.prayer_topics(user_id, title, note) values (s, '합치기 A', '메모A') returning id into ta;
  insert into public.prayer_topics(user_id, title, status, answered_at, answer_note) values (s, '합치기 B', 'answered', today, '감사B') returning id into tb;
  insert into public.prayer_topics(user_id, title) values (t, '합치기 C') returning id into tc;
  insert into public.prayer_days(topic_id, user_id, day, note) values (ta, s, today, '하루A'), (ta, s, today - 1, ''), (tb, s, today - 5, '');
  insert into public.prayer_days(topic_id, user_id, day) values (tc, t, today);

  r := public.admin_merge_members(s, t, ks, kt, '개발 점검 — 기도제목(되돌림)');
  if (r->>'ok')::boolean is not true then raise exception '합치기: %', r; end if;

  if (select count(*) from public.prayer_topics where user_id = t) <> 3 then raise exception '① 기도제목 셋이 t 에'; end if;
  if exists (select 1 from public.prayer_topics where user_id = s) or exists (select 1 from public.prayer_days where user_id = s) then
    raise exception '① 원본 번호가 남았다'; end if;
  if (select count(*) from public.prayer_days where user_id = t) <> 4 then raise exception '① 기도한 날 넷이 t 에'; end if;
  if (select note from public.prayer_topics where id = ta) <> '메모A' or (select answer_note from public.prayer_topics where id = tb) <> '감사B'
     or (select status from public.prayer_topics where id = tb) <> 'answered' then raise exception '① 내용이 그대로'; end if;
  if (select note from public.prayer_days where topic_id = ta and day = today) <> '하루A' then raise exception '① 하루 메모가 그대로'; end if;
  if (r->'before_counts'->'source'->>'prayer_topics')::int <> 2 or (r->'before_counts'->'source'->>'prayer_days')::int <> 3
     or (r->'before_counts'->'target'->>'prayer_topics')::int <> 1 or (r->'before_counts'->'target'->>'prayer_days')::int <> 1
     or (r->'after_counts'->>'prayer_topics')::int <> 3 or (r->'after_counts'->>'prayer_days')::int <> 4 then
    raise exception '① 기록 수: %', r; end if;

  -- ② 합친 뒤 옛 번호(s)로 온 쓰기 — 남는 번호(t)로 바뀐다
  insert into public.prayer_topics(user_id, title) values (s, '옛 번호로 온 글') returning id into ta;
  if (select user_id from public.prayer_topics where id = ta) <> t then raise exception '② 기도제목이 남는 번호로 바뀌지 않았다'; end if;
  insert into public.prayer_days(topic_id, user_id, day) values (ta, s, today);
  if (select user_id from public.prayer_days where topic_id = ta and day = today) <> t then raise exception '② 기도한 날이 남는 번호로 바뀌지 않았다'; end if;

  -- ③ 활성 20 을 넘기는 합치기 — t2 에 활성 19 · s2 에 활성 2 → 합친 뒤 21 · 합치기는 되고 새 글은 막힌다
  for i in 1..19 loop insert into public.prayer_topics(user_id, title) values (t2, '남는 ' || i); end loop;
  insert into public.prayer_topics(user_id, title) values (s2, '원본 1'), (s2, '원본 2');
  r := public.admin_merge_members(s2, t2, ks2, kt2, '개발 점검 — 기도제목 20 초과(되돌림)');
  if (r->>'ok')::boolean is not true then raise exception '③ 합치기: %', r; end if;
  select count(*) into n from public.prayer_topics where user_id = t2 and status = 'praying';
  if n <> 21 then raise exception '③ 활성 21 이어야: %', n; end if;
  begin
    insert into public.prayer_topics(user_id, title) values (t2, '스물두째');
    raise exception '③ 20 을 넘긴 계정에 새 글이 들어갔다';
  exception when others then
    get stacked diagnostics msg = message_text;
    if msg <> 'prayer-limit' then raise exception '③ 기대와 다른 오류: %', msg; end if;
  end;
end $check$;
rollback;
select '통과 — member_merge_prayer' as result;
