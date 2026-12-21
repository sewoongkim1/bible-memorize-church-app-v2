-- 나의 기도제목 규칙 — **개발에서만**(BEGIN … ROLLBACK). 결과에 「통과」 한 줄이 나오면 끝.
-- ⚠️ 이 저장소는 공개입니다 — 아래 이름은 모두 가상입니다. 한글이 든 SQL 은 명령줄에 붙이지 말고 -f 로만 돌린다.
--   ① 활성 20 — 21번째는 prayer-limit · 응답받음 한 칸이 비면 다시 넣을 수 있다
--   ② 다시 기도 중으로 돌릴 때도 20 을 넘으면 prayer-limit · 제목 고치기는 막지 않는다
--   ③ 전체 300 — 301번째는 prayer-limit-total
--   ④ 같은 날 두 줄은 안 된다(topic_id, day) · 기도제목을 지우면 기도한 날도 지워진다
--   ⑤ prayer_list — 최근 7일 칸 · 기도한 날 수 · 오늘 · 오늘 메모 · user_id 칸이 없다
--   ⑥ check — answered 인데 날짜가 없거나 praying 인데 날짜가 있으면 거절
begin;
do $check$
declare
  tag text := upper(left(md5(random()::text || clock_timestamp()::text), 6));
  n int; u uuid; tid uuid; t2 uuid; x jsonb; msg text; st text;
  today date := date '2027-01-10';
begin
  select count(*) into n from public.users;
  if n > 200 then raise exception 'prayer_rules: users 가 %명 — 운영으로 보여 멈춥니다.', n; end if;
  if to_regclass('public.prayer_topics') is null then raise exception 'prayer_rules: prayer_topics.sql 을 먼저 돌리세요.'; end if;
  insert into public.users(type, gu, mok, name, identity_key)
    values ('교구', '기도제목점검', '0', '가상' || tag, '교구|기도제목점검|0|||가상' || tag) returning id into u;

  -- ① 활성 20
  for i in 1..20 loop insert into public.prayer_topics(user_id, title) values (u, '제목 ' || i); end loop;
  begin
    insert into public.prayer_topics(user_id, title) values (u, '스물한째');
    raise exception '① 21번째가 들어갔다';
  exception when others then
    get stacked diagnostics msg = message_text;
    if msg <> 'prayer-limit' then raise exception '① 기대와 다른 오류: %', msg; end if;
  end;
  select id into tid from public.prayer_topics where user_id = u and title = '제목 1';
  update public.prayer_topics set status = 'answered', answered_at = today where id = tid;
  insert into public.prayer_topics(user_id, title) values (u, '스물한째');   -- 한 칸이 비었으니 들어간다
  select count(*) into n from public.prayer_topics where user_id = u and status = 'praying';
  if n <> 20 then raise exception '① 활성 20 이어야: %', n; end if;

  -- ② 다시 기도 중으로 — 20 이라 막힌다 · 제목 고치기는 막지 않는다
  begin
    update public.prayer_topics set status = 'praying', answered_at = null, answer_note = '' where id = tid;
    raise exception '② 21번째 활성이 되었다';
  exception when others then
    get stacked diagnostics msg = message_text;
    if msg <> 'prayer-limit' then raise exception '② 기대와 다른 오류: %', msg; end if;
  end;
  update public.prayer_topics set title = '고친 제목', updated_at = now() where user_id = u and title = '제목 2';   -- status 를 안 건드리니 트리거가 안 돈다
  update public.prayer_topics set status = 'answered', answered_at = today where user_id = u and title = '제목 3';
  update public.prayer_topics set status = 'praying', answered_at = null, answer_note = '' where id = tid;   -- 한 칸이 비었으니 돌아온다
  update public.prayer_topics set status = 'answered', answered_at = today where user_id = u and title = '제목 4';   -- 한 칸 더 비운다(아래 ⑥ 이 개수 제한이 아니라 check 에서 걸리게)

  -- ⑥ check
  begin
    insert into public.prayer_topics(user_id, title, status) values (u, '날짜 없는 응답', 'answered');
    raise exception '⑥ 날짜 없는 answered 가 들어갔다';
  exception when others then
    get stacked diagnostics st = returned_sqlstate;
    if st <> '23514' then raise exception '⑥ check_violation 이어야: %', st; end if;
  end;
  begin
    insert into public.prayer_topics(user_id, title, status, answered_at) values (u, '날짜 있는 기도 중', 'praying', today);
    raise exception '⑥ 날짜 있는 praying 이 들어갔다';
  exception when others then
    get stacked diagnostics st = returned_sqlstate;
    if st <> '23514' then raise exception '⑥ check_violation 이어야: %', st; end if;
  end;

  -- ④ 하루 한 줄 · cascade
  insert into public.prayer_days(topic_id, user_id, day) values (tid, u, today);
  begin
    insert into public.prayer_days(topic_id, user_id, day) values (tid, u, today);
    raise exception '④ 같은 날 두 줄이 들어갔다';
  exception when others then
    get stacked diagnostics st = returned_sqlstate;
    if st <> '23505' then raise exception '④ unique_violation 이어야: %', st; end if;
  end;
  delete from public.prayer_topics where id = tid;
  if exists (select 1 from public.prayer_days where topic_id = tid) then raise exception '④ 기도제목을 지웠는데 기도한 날이 남았다'; end if;

  -- ⑤ prayer_list — 최근 7일: 오늘 · 어제 · 3일 전
  insert into public.prayer_topics(user_id, title) values (u, '목록 점검')   -- 활성이 19 로 줄어 있어 들어간다
    returning id into t2;
  insert into public.prayer_days(topic_id, user_id, day, note) values (t2, u, today, '오늘 메모');
  insert into public.prayer_days(topic_id, user_id, day) values (t2, u, today - 1), (t2, u, today - 3), (t2, u, today - 30);
  select e into x from jsonb_array_elements(public.prayer_list(u, today)) e where e->>'id' = t2::text;
  if x is null then raise exception '⑤ 목록에 없다'; end if;
  if (x->>'days')::int <> 4 then raise exception '⑤ 기도한 날 수 4(30일 전 포함): %', x->>'days'; end if;
  if x->'week' <> '[false,false,false,true,false,true,true]'::jsonb then raise exception '⑤ 최근 7일 칸: %', x->'week'; end if;
  if (x->>'todayDone')::boolean is not true or x->>'todayNote' <> '오늘 메모' then raise exception '⑤ 오늘: %', x; end if;
  if jsonb_exists(x, 'user_id') then raise exception '⑤ user_id 칸이 있다'; end if;
  if (select count(*) from jsonb_array_elements(public.prayer_list(u, today))) <> (select count(*) from public.prayer_topics where user_id = u) then
    raise exception '⑤ 목록 수가 표와 다르다'; end if;
  if jsonb_array_length(public.prayer_list(gen_random_uuid(), today)) <> 0 then raise exception '⑤ 남의 목록이 보인다'; end if;

  -- ③ 전체 300 — 응답받음으로 채운다
  select count(*) into n from public.prayer_topics where user_id = u;
  for i in 1..(300 - n) loop
    insert into public.prayer_topics(user_id, title, status, answered_at) values (u, '응답 ' || i, 'answered', today);
  end loop;
  begin
    insert into public.prayer_topics(user_id, title, status, answered_at) values (u, '301번째', 'answered', today);
    raise exception '③ 301번째가 들어갔다';
  exception when others then
    get stacked diagnostics msg = message_text;
    if msg <> 'prayer-limit-total' then raise exception '③ 기대와 다른 오류: %', msg; end if;
  end;
end $check$;
rollback;
select '통과 — prayer_rules' as result;
