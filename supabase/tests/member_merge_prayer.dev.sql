-- 나의 기도제목 × 기록 합치기 — **개발에서만**(BEGIN … ROLLBACK). 결과에 「통과」 한 줄이 나오면 끝.
-- ⚠️ 이 저장소는 공개입니다 — 아래 이름은 모두 가상입니다. 한글이 든 SQL 은 명령줄에 붙이지 말고 -f 로만 돌린다.
-- (2026-12-22 고침 — 기도한 날은 기도제목마다가 아니라 하루 한 줄 prayer_checkins · 기도문 prayer_texts)
--   ⓪ 세 표(prayer_topics · prayer_checkins · prayer_texts) 모두에 쓰기 연결 트리거가 붙어 있다(prayer_topics.sql 뒤에 member_merge.sql 을 다시 돌렸는가)
--   ① 원본(s)의 기도제목 둘(하나는 응답받음) · 기도한 날 셋 · 기도문이 남는 쪽(t)으로 — 내용 그대로 · 같은 날은 한 줄로
--      (남는 쪽 메모가 이기고 비었으면 원본 메모 · 이른 시각을 남긴다) · before/after 기록 수
--   ② 기도문 — 남는 쪽 글이 비었으면 원본 글을 가져오고 · 같은 날의 하루 횟수는 더해 3 까지(합쳐서 횟수를 되살리지 못하게)
--   ③ 합친 뒤 옛 번호(s)로 온 쓰기는 남는 번호(t)로 바뀐다 — 기도제목 · 기도한 날 · 같은 날을 다시 쓰는 upsert 도
--   ④ 기도문의 날이 다른 세 경우 — 원본이 더 늦은 날이면 그날의 횟수 · 더 이른 날이면 남는 쪽 횟수 · 남는 쪽 글이 있으면 그 글 · 남는 쪽에 줄이 없으면 통째로
--   ⑤ 두 계정을 합쳐 활성이 20 을 넘어도 합치기는 된다(제한은 새로 넣을 때만) — 그 뒤 새 기도제목은 prayer-limit
-- 개발 연결 확인: users 가 200명이 넘으면 운영으로 보고 멈춘다.
begin;
do $check$
declare
  tag text := upper(left(md5(random()::text || clock_timestamp()::text), 6));
  n int; r jsonb; msg text; k text; pr public.prayer_texts%rowtype;
  s uuid; t uuid; s2 uuid; t2 uuid; s3 uuid; t3 uuid; s4 uuid; t4 uuid;
  ks text; kt text; ks2 text; kt2 text; ks3 text; kt3 text; ks4 text; kt4 text;
  ta uuid; tb uuid; tc uuid; today date := date '2027-01-12';
begin
  select count(*) into n from public.users;
  if n > 200 then raise exception 'member_merge_prayer: users 가 %명 — 운영으로 보여 멈춥니다.', n; end if;
  if to_regclass('public.prayer_checkins') is null or to_regclass('public.prayer_texts') is null then
    raise exception 'member_merge_prayer: prayer_topics.sql 을 먼저 돌리세요.'; end if;
  foreach k in array array['prayer_topics', 'prayer_checkins', 'prayer_texts'] loop
    if not exists (select 1 from pg_trigger where tgrelid = ('public.' || k)::regclass and tgname = 'redirect_merged_member_write') then
      raise exception '⓪ % 에 쓰기 연결 트리거가 없습니다 — prayer_topics.sql 뒤에 member_merge.sql 을 다시 돌리세요.', k;
    end if;
  end loop;

  ks  := '교구|기도합치기점검|0|||가상s' || tag;  kt  := '교구|기도합치기점검|0|||가상t' || tag;
  ks2 := '교구|기도합치기점검|0|||가상u' || tag;  kt2 := '교구|기도합치기점검|0|||가상v' || tag;
  ks3 := '교구|기도합치기점검|0|||가상w' || tag;  kt3 := '교구|기도합치기점검|0|||가상x' || tag;
  ks4 := '교구|기도합치기점검|0|||가상y' || tag;  kt4 := '교구|기도합치기점검|0|||가상z' || tag;
  insert into public.users(type, gu, mok, name, identity_key) values ('교구', '기도합치기점검', '0', '가상s' || tag, ks)  returning id into s;
  insert into public.users(type, gu, mok, name, identity_key) values ('교구', '기도합치기점검', '0', '가상t' || tag, kt)  returning id into t;
  insert into public.users(type, gu, mok, name, identity_key) values ('교구', '기도합치기점검', '0', '가상u' || tag, ks2) returning id into s2;
  insert into public.users(type, gu, mok, name, identity_key) values ('교구', '기도합치기점검', '0', '가상v' || tag, kt2) returning id into t2;
  insert into public.users(type, gu, mok, name, identity_key) values ('교구', '기도합치기점검', '0', '가상w' || tag, ks3) returning id into s3;
  insert into public.users(type, gu, mok, name, identity_key) values ('교구', '기도합치기점검', '0', '가상x' || tag, kt3) returning id into t3;
  insert into public.users(type, gu, mok, name, identity_key) values ('교구', '기도합치기점검', '0', '가상y' || tag, ks4) returning id into s4;
  insert into public.users(type, gu, mok, name, identity_key) values ('교구', '기도합치기점검', '0', '가상z' || tag, kt4) returning id into t4;

  -- ① s: 기도제목 A(기도 중) · B(응답받음) · 기도한 날 오늘 · 어제 · 닷새 전 · 기도문(글 있음 · 오늘 2번 센 것)
  --    t: 기도제목 C · 기도한 날 오늘(겹침 · 메모 있음) · 어제(겹침 · 메모 비었음) · 이틀 전 · 기도문 줄(글은 지웠고 오늘 2번 센 것만 남은 줄)
  insert into public.prayer_topics(user_id, title, note) values (s, '합치기 A', '메모A') returning id into ta;
  insert into public.prayer_topics(user_id, title, status, answered_at, answer_note) values (s, '합치기 B', 'answered', today, '감사B') returning id into tb;
  insert into public.prayer_topics(user_id, title) values (t, '합치기 C') returning id into tc;
  insert into public.prayer_checkins(user_id, day, note, created_at) values
    (s, today, '원본 메모', timestamptz '2027-01-12 00:10:00+00'), (s, today - 1, '원본 어제', now()), (s, today - 5, '', now());
  insert into public.prayer_checkins(user_id, day, note, created_at) values
    (t, today, '남는 메모', timestamptz '2027-01-12 05:00:00+00'), (t, today - 1, '', now()), (t, today - 2, '', now());
  insert into public.prayer_texts(user_id, body, source_hash, made_at, made_day, day_count)
    values (s, '원본 기도문', 'hs', timestamptz '2027-01-12 01:00:00+09', today, 2);
  insert into public.prayer_texts(user_id, body, source_hash, made_at, made_day, day_count)
    values (t, '', '', null, today, 2);

  r := public.admin_merge_members(s, t, ks, kt, '개발 점검 — 기도제목(되돌림)');
  if (r->>'ok')::boolean is not true then raise exception '합치기: %', r; end if;

  if (select count(*) from public.prayer_topics where user_id = t) <> 3 then raise exception '① 기도제목 셋이 t 에'; end if;
  if exists (select 1 from public.prayer_topics where user_id = s) or exists (select 1 from public.prayer_checkins where user_id = s)
     or exists (select 1 from public.prayer_texts where user_id = s) then
    raise exception '① 원본 번호가 남았다'; end if;
  if (select note from public.prayer_topics where id = ta) <> '메모A' or (select answer_note from public.prayer_topics where id = tb) <> '감사B'
     or (select status from public.prayer_topics where id = tb) <> 'answered' then raise exception '① 기도제목 내용이 그대로'; end if;
  if (select count(*) from public.prayer_checkins where user_id = t) <> 4 then
    raise exception '① 기도한 날 넷(같은 날은 한 줄)이 t 에: %', (select count(*) from public.prayer_checkins where user_id = t); end if;
  if (select note from public.prayer_checkins where user_id = t and day = today) <> '남는 메모' then raise exception '① 같은 날은 남는 쪽 메모가 이긴다'; end if;
  if (select note from public.prayer_checkins where user_id = t and day = today - 1) <> '원본 어제' then raise exception '① 남는 쪽 메모가 비었으면 원본 메모를 쓴다'; end if;
  if (select created_at from public.prayer_checkins where user_id = t and day = today) <> timestamptz '2027-01-12 00:10:00+00' then
    raise exception '① 같은 날은 이른 시각을 남긴다'; end if;
  if not exists (select 1 from public.prayer_checkins where user_id = t and day = today - 5)
     or not exists (select 1 from public.prayer_checkins where user_id = t and day = today - 2) then
    raise exception '① 겹치지 않는 날은 그대로 t 에'; end if;
  if (r->'before_counts'->'source'->>'prayer_topics')::int <> 2 or (r->'before_counts'->'source'->>'prayer_checkins')::int <> 3
     or (r->'before_counts'->'source'->>'prayer_texts')::int <> 1
     or (r->'before_counts'->'target'->>'prayer_topics')::int <> 1 or (r->'before_counts'->'target'->>'prayer_checkins')::int <> 3
     or (r->'before_counts'->'target'->>'prayer_texts')::int <> 1
     or (r->'after_counts'->>'prayer_topics')::int <> 3 or (r->'after_counts'->>'prayer_checkins')::int <> 4
     or (r->'after_counts'->>'prayer_texts')::int <> 1 then
    raise exception '① 기록 수: %', r; end if;

  -- ② 기도문 — 남는 쪽 글이 비어 있었으니 원본 글 · 오늘 횟수는 2 + 2 = 4 → 3 까지
  select * into pr from public.prayer_texts where user_id = t;
  if pr.body <> '원본 기도문' or pr.source_hash <> 'hs' or pr.made_at <> timestamptz '2027-01-12 01:00:00+09' then
    raise exception '② 남는 쪽 글이 비었으면 원본 글을 가져온다: %', pr; end if;
  if pr.made_day <> today or pr.day_count <> 3 then raise exception '② 같은 날 횟수는 더해 3 까지(2 + 2 → 3): %', pr; end if;

  -- ③ 합친 뒤 옛 번호(s)로 온 쓰기 — 남는 번호(t)로 바뀐다
  insert into public.prayer_topics(user_id, title) values (s, '옛 번호로 온 글') returning id into ta;
  if (select user_id from public.prayer_topics where id = ta) <> t then raise exception '③ 기도제목이 남는 번호로 바뀌지 않았다'; end if;
  insert into public.prayer_checkins(user_id, day, note) values (s, today + 1, '옛 번호 메모');
  if not exists (select 1 from public.prayer_checkins where user_id = t and day = today + 1 and note = '옛 번호 메모')
     or exists (select 1 from public.prayer_checkins where user_id = s) then
    raise exception '③ 기도한 날이 남는 번호로 바뀌지 않았다'; end if;
  insert into public.prayer_checkins(user_id, day, note) values (s, today, '다시 쓴 메모')   -- 같은 날을 옛 번호로 다시 쓰면(upsert) 남는 번호의 그날 줄이 고쳐진다
    on conflict (user_id, day) do update set note = excluded.note;
  if (select count(*) from public.prayer_checkins where user_id = t and day = today) <> 1
     or (select note from public.prayer_checkins where user_id = t and day = today) <> '다시 쓴 메모'
     or exists (select 1 from public.prayer_checkins where user_id = s) then
    raise exception '③ 옛 번호의 같은 날 upsert 가 남는 번호의 줄을 고치지 못했다'; end if;

  -- ④-1 원본이 더 늦은 날 · 남는 쪽에 글이 있다 → 글은 남는 쪽 · 횟수는 늦은 날(원본)의 것
  --      (⑤ 도 같은 쌍으로 — t2 에 활성 19 · s2 에 활성 2 → 합친 뒤 21 · 합치기는 되고 새 글은 막힌다)
  for i in 1..19 loop insert into public.prayer_topics(user_id, title) values (t2, '남는 ' || i); end loop;
  insert into public.prayer_topics(user_id, title) values (s2, '원본 1'), (s2, '원본 2');
  insert into public.prayer_texts(user_id, body, source_hash, made_at, made_day, day_count)
    values (t2, '남는 쪽 기도문', 'ht2', timestamptz '2027-01-11 10:00:00+09', today - 1, 3);
  insert into public.prayer_texts(user_id, body, source_hash, made_at, made_day, day_count)
    values (s2, '원본 기도문 2', 'hs2', timestamptz '2027-01-12 10:00:00+09', today, 1);
  r := public.admin_merge_members(s2, t2, ks2, kt2, '개발 점검 — 기도제목 20 초과(되돌림)');
  if (r->>'ok')::boolean is not true then raise exception '⑤ 합치기: %', r; end if;
  select count(*) into n from public.prayer_topics where user_id = t2 and status = 'praying';
  if n <> 21 then raise exception '⑤ 활성 21 이어야: %', n; end if;
  begin
    insert into public.prayer_topics(user_id, title) values (t2, '스물두째');
    raise exception '⑤ 20 을 넘긴 계정에 새 글이 들어갔다';
  exception when others then
    get stacked diagnostics msg = message_text;
    if msg <> 'prayer-limit' then raise exception '⑤ 기대와 다른 오류: %', msg; end if;
  end;
  select * into pr from public.prayer_texts where user_id = t2;
  if pr.body <> '남는 쪽 기도문' or pr.source_hash <> 'ht2' then raise exception '④-1 남는 쪽에 글이 있으면 그 글을 둔다: %', pr; end if;
  if pr.made_day <> today or pr.day_count <> 1 then raise exception '④-1 원본이 더 늦은 날이면 그날의 횟수(1): %', pr; end if;

  -- ④-2 원본이 더 이른 날 → 남는 쪽 횟수 그대로 · 겹치지 않는 기도한 날 둘은 모두 t3 에
  insert into public.prayer_texts(user_id, body, source_hash, made_at, made_day, day_count)
    values (t3, '남는 쪽 기도문 3', 'ht3', timestamptz '2027-01-12 09:00:00+09', today, 1);
  insert into public.prayer_texts(user_id, body, source_hash, made_at, made_day, day_count)
    values (s3, '원본 기도문 3', 'hs3', timestamptz '2027-01-09 09:00:00+09', today - 3, 3);
  insert into public.prayer_checkins(user_id, day, note) values (s3, today - 9, '아홉'), (t3, today - 8, '');
  r := public.admin_merge_members(s3, t3, ks3, kt3, '개발 점검 — 기도문 날짜(되돌림)');
  if (r->>'ok')::boolean is not true then raise exception '④-2 합치기: %', r; end if;
  select * into pr from public.prayer_texts where user_id = t3;
  if pr.body <> '남는 쪽 기도문 3' or pr.made_day <> today or pr.day_count <> 1 then
    raise exception '④-2 원본이 더 이른 날이면 남는 쪽 글 · 횟수(1) 그대로: %', pr; end if;
  if (select count(*) from public.prayer_checkins where user_id = t3) <> 2 then raise exception '④-2 기도한 날 둘이 t3 에'; end if;

  -- ④-3 남는 쪽에 기도문 줄이 아예 없다 → 원본 줄이 통째로 옮겨 온다
  insert into public.prayer_texts(user_id, body, source_hash, made_at, made_day, day_count)
    values (s4, '원본 기도문 4', 'hs4', timestamptz '2027-01-12 08:00:00+09', today, 2);
  r := public.admin_merge_members(s4, t4, ks4, kt4, '개발 점검 — 기도문 옮기기(되돌림)');
  if (r->>'ok')::boolean is not true then raise exception '④-3 합치기: %', r; end if;
  select * into pr from public.prayer_texts where user_id = t4;
  if pr.body <> '원본 기도문 4' or pr.source_hash <> 'hs4' or pr.made_day <> today or pr.day_count <> 2 then
    raise exception '④-3 원본 기도문 줄이 통째로 옮겨 오지 않았다: %', pr; end if;
  if exists (select 1 from public.prayer_texts where user_id = s4) then raise exception '④-3 원본 줄이 남았다'; end if;
end $check$;
rollback;
select '통과 — member_merge_prayer' as result;
