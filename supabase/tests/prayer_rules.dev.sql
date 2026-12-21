-- 나의 기도제목 규칙 — **개발에서만**(BEGIN … ROLLBACK). 결과에 「통과」 한 줄이 나오면 끝.
-- ⚠️ 이 저장소는 공개입니다 — 아래 이름은 모두 가상입니다. 한글이 든 SQL 은 명령줄에 붙이지 말고 -f 로만 돌린다.
-- (2026-12-22 고침 — 기도한 날은 기도제목마다가 아니라 **하루 한 줄** prayer_checkins · 분류 여섯 · 기도문 prayer_texts)
--   ⓪ 표 셋 RLS · 공개 역할(anon · authenticated) 권한 없음 · 함수 넷 service_role 만 · 옛 표 prayer_days 는 없다(옮겨졌다)
--   ① 활성 20 — 21번째는 prayer-limit · 응답받음 한 칸이 비면 다시 넣을 수 있다
--   ② 다시 기도 중으로 돌릴 때도 20 을 넘으면 prayer-limit · 제목 고치기는 막지 않는다
--   ③ 전체 300 — 301번째는 prayer-limit-total
--   ④ 제목 1~100자(줄바꿈 가능) · 분류 기본 me · 여섯 코드만 · 모르는 분류는 거절
--   ⑤ 기도한 날 — 하루 한 줄(user_id, day) · 기도제목을 지워도 남는다 · 성도를 지우면 기도제목 · 기도한 날 · 기도문이 함께 지워진다
--   ⑥ check — answered 인데 날짜가 없거나 praying 인데 날짜가 있으면 거절
--   ⑦ prayer_list — 모양(topics · daily · prayer) · 주일~토요일 한 주 · 기도한 날 수 · 오늘 메모 · 입력한 날(KST) · user_id 칸이 없다
--   ⑧ 기도문 하루 3번 — claim 1·2·3 → 4번째는 prayer-text-day-limit · release 로 돌려주면 다시 · 날이 바뀌면 처음부터
begin;
do $check$
declare
  tag text := upper(left(md5(random()::text || clock_timestamp()::text), 6));
  n int; u uuid; u2 uuid; u3 uuid; tid uuid; t2 uuid; x jsonb; y jsonb; msg text; st text; k text;
  today date := date '2027-01-12';   -- 화요일 — 그 주의 주일은 2027-01-10
begin
  select count(*) into n from public.users;
  if n > 200 then raise exception 'prayer_rules: users 가 %명 — 운영으로 보여 멈춥니다.', n; end if;
  if to_regclass('public.prayer_topics') is null or to_regclass('public.prayer_checkins') is null or to_regclass('public.prayer_texts') is null then
    raise exception 'prayer_rules: prayer_topics.sql 을 먼저 돌리세요.'; end if;
  insert into public.users(type, gu, mok, name, identity_key)
    values ('교구', '기도제목점검', '0', '가상' || tag, '교구|기도제목점검|0|||가상' || tag) returning id into u;
  insert into public.users(type, gu, mok, name, identity_key)
    values ('교구', '기도제목점검', '0', '가상둘' || tag, '교구|기도제목점검|0|||가상둘' || tag) returning id into u2;
  insert into public.users(type, gu, mok, name, identity_key)
    values ('교구', '기도제목점검', '0', '가상셋' || tag, '교구|기도제목점검|0|||가상셋' || tag) returning id into u3;

  -- ⓪ 닫혀 있다 — 표마다 RLS · 공개 역할은 읽지도 쓰지도 못한다 · 함수는 service_role 만 · 옛 표는 없다
  foreach k in array array['prayer_topics', 'prayer_checkins', 'prayer_texts'] loop
    if not (select c.relrowsecurity from pg_class c where c.oid = ('public.' || k)::regclass) then raise exception '⓪ % 에 RLS 가 꺼져 있다', k; end if;
    if has_table_privilege('anon', 'public.' || k, 'select') or has_table_privilege('authenticated', 'public.' || k, 'select')
       or has_table_privilege('anon', 'public.' || k, 'insert') or has_table_privilege('authenticated', 'public.' || k, 'insert') then
      raise exception '⓪ % 를 공개 역할이 읽거나 쓸 수 있다', k; end if;
    if not has_table_privilege('service_role', 'public.' || k, 'select') then raise exception '⓪ % 를 service_role 이 못 읽는다', k; end if;
  end loop;
  foreach k in array array['public.prayer_list(uuid,date)', 'public.prayer_topics_limit()', 'public.prayer_text_claim(uuid,date)', 'public.prayer_text_release(uuid,date)'] loop
    if has_function_privilege('anon', k, 'execute') or has_function_privilege('authenticated', k, 'execute') then
      raise exception '⓪ % 를 공개 역할이 부를 수 있다', k; end if;
    if not has_function_privilege('service_role', k, 'execute') then raise exception '⓪ % 를 service_role 이 못 부른다', k; end if;
  end loop;
  if to_regclass('public.prayer_days') is not null then raise exception '⓪ 옛 표 prayer_days 가 남아 있다 — prayer_topics.sql 의 옮기기가 안 돌았다'; end if;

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
  update public.prayer_topics set title = '고친 제목', category = 'church', updated_at = now() where user_id = u and title = '제목 2';   -- status 를 안 건드리니 트리거가 안 돈다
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

  -- ④ 제목 · 분류(u2 — 아직 아무것도 없는 계정이라 20 제한에 안 걸린다)
  insert into public.prayer_topics(user_id, title) values (u2, repeat('가', 100));   -- 100자는 들어간다
  insert into public.prayer_topics(user_id, title) values (u2, '첫째 줄' || chr(10) || '둘째 줄' || chr(10) || '셋째 줄');   -- 3줄(줄바꿈)도 들어간다
  begin
    insert into public.prayer_topics(user_id, title) values (u2, repeat('가', 101));
    raise exception '④ 101자가 들어갔다';
  exception when others then
    get stacked diagnostics st = returned_sqlstate;
    if st <> '23514' then raise exception '④ 101자: check_violation 이어야: %', st; end if;
  end;
  begin
    insert into public.prayer_topics(user_id, title) values (u2, '');
    raise exception '④ 빈 제목이 들어갔다';
  exception when others then
    get stacked diagnostics st = returned_sqlstate;
    if st <> '23514' then raise exception '④ 빈 제목: check_violation 이어야: %', st; end if;
  end;
  select category into k from public.prayer_topics where user_id = u2 and title = repeat('가', 100);
  if k <> 'me' then raise exception '④ 분류 기본값은 me 여야: %', k; end if;
  foreach k in array array['me', 'church', 'family', 'friend', 'work', 'etc'] loop
    insert into public.prayer_topics(user_id, title, category) values (u2, '분류 ' || k, k);
  end loop;
  begin
    insert into public.prayer_topics(user_id, title, category) values (u2, '모르는 분류', 'etcetera');
    raise exception '④ 모르는 분류가 들어갔다';
  exception when others then
    get stacked diagnostics st = returned_sqlstate;
    if st <> '23514' then raise exception '④ 분류: check_violation 이어야: %', st; end if;
  end;

  -- ⑤ 기도한 날 — 하루 한 줄 · 기도제목과 따로 · 성도를 지우면 함께 지워진다
  insert into public.prayer_checkins(user_id, day, note) values (u2, today, '오늘');
  begin
    insert into public.prayer_checkins(user_id, day) values (u2, today);
    raise exception '⑤ 같은 날 두 줄이 들어갔다';
  exception when others then
    get stacked diagnostics st = returned_sqlstate;
    if st <> '23505' then raise exception '⑤ unique_violation 이어야: %', st; end if;
  end;
  begin
    insert into public.prayer_checkins(user_id, day, note) values (u2, today - 1, repeat('가', 201));
    raise exception '⑤ 201자 메모가 들어갔다';
  exception when others then
    get stacked diagnostics st = returned_sqlstate;
    if st <> '23514' then raise exception '⑤ 메모 201자: check_violation 이어야: %', st; end if;
  end;
  delete from public.prayer_topics where user_id = u2;   -- 기도제목을 모두 지워도
  if not exists (select 1 from public.prayer_checkins where user_id = u2 and day = today) then
    raise exception '⑤ 기도제목을 지웠더니 기도한 날이 같이 지워졌다 — 이제 기도한 날은 기도제목과 따로다'; end if;
  insert into public.prayer_topics(user_id, title) values (u2, '지울 때 함께');
  insert into public.prayer_texts(user_id, body, source_hash) values (u2, '기도문', 'h');
  delete from public.users where id = u2;   -- 성도를 지우면 셋 다 지워진다(cascade)
  if exists (select 1 from public.prayer_topics where user_id = u2) or exists (select 1 from public.prayer_checkins where user_id = u2)
     or exists (select 1 from public.prayer_texts where user_id = u2) then
    raise exception '⑤ 성도를 지웠는데 기록이 남았다'; end if;

  -- ⑦ prayer_list(u3) — 오늘은 2027-01-12(화) → 한 주는 주일 01-10 ~ 토요일 01-16
  --   기도제목 둘: 새것(UTC 01-12 16:30 = 한국 01-13 01:30 → 입력한 날은 한국 날짜 01-13) · 응답받음
  --   기도한 날 다섯: 2026-12-13 · 01-09(지난 토요일 — 이번 주 밖) · 01-10(주일) · 01-11(월) · 01-12(오늘 · 메모)
  insert into public.prayer_topics(user_id, title, category, note, created_at)
    values (u3, '입력한 날 점검', 'family', '메모', timestamptz '2027-01-12 16:30:00+00') returning id into t2;
  insert into public.prayer_topics(user_id, title, status, answered_at, answer_note, created_at)
    values (u3, '응답 점검', 'answered', date '2027-01-11', '감사', timestamptz '2027-01-05 03:00:00+00');
  insert into public.prayer_checkins(user_id, day, note) values (u3, today, '오늘 메모');
  insert into public.prayer_checkins(user_id, day) values (u3, today - 1), (u3, today - 2), (u3, today - 3), (u3, today - 30);
  x := public.prayer_list(u3, today);
  if jsonb_typeof(x) <> 'object' or not jsonb_exists_all(x, array['topics', 'daily', 'prayer']) or (select count(*) from jsonb_object_keys(x)) <> 3 then
    raise exception '⑦ 맨 칸은 topics · daily · prayer 셋: %', x; end if;
  if jsonb_array_length(x->'topics') <> 2 then raise exception '⑦ 기도제목 둘이어야: %', x; end if;
  if x->'topics'->0->>'id' <> t2::text then raise exception '⑦ 새것(입력한 날이 늦은 것)이 먼저여야: %', x->'topics'; end if;
  y := x->'topics'->0;
  if not jsonb_exists_all(y, array['id', 'title', 'note', 'category', 'status', 'createdAt', 'answeredAt', 'answerNote']) or (select count(*) from jsonb_object_keys(y)) <> 8 then
    raise exception '⑦ 기도제목 칸: %', y; end if;
  if y->>'category' <> 'family' or y->>'note' <> '메모' or y->>'status' <> 'praying' or jsonb_typeof(y->'answeredAt') <> 'null' then
    raise exception '⑦ 기도제목 내용: %', y; end if;
  if y->>'createdAt' <> '2027-01-13' then raise exception '⑦ 입력한 날은 한국 날짜(2027-01-13)여야: %', y->>'createdAt'; end if;
  if x->'topics'->1->>'createdAt' <> '2027-01-05' or x->'topics'->1->>'answeredAt' <> '2027-01-11' or x->'topics'->1->>'answerNote' <> '감사' then
    raise exception '⑦ 응답받은 기도제목: %', x->'topics'->1; end if;
  y := x->'daily';
  if not jsonb_exists_all(y, array['total', 'week', 'todayDone', 'todayNote']) or (select count(*) from jsonb_object_keys(y)) <> 4 then
    raise exception '⑦ 기도한 날 칸: %', y; end if;
  if (y->>'total')::int <> 5 then raise exception '⑦ 기도한 날 5(한 달 전 포함): %', y->>'total'; end if;
  if y->'week' <> '[true,true,true,false,false,false,false]'::jsonb then raise exception '⑦ 주일~토요일 일곱 칸(오늘 화요일 · 지난 토요일은 밖): %', y->'week'; end if;
  if (y->>'todayDone')::boolean is not true or y->>'todayNote' <> '오늘 메모' then raise exception '⑦ 오늘: %', y; end if;
  if jsonb_typeof(x->'prayer') <> 'null' then raise exception '⑦ 기도문이 없으면 null 이어야: %', x->'prayer'; end if;
  if x::text like '%user_id%' or position(u3::text in x::text) > 0 then raise exception '⑦ user_id 가 응답에 있다'; end if;
  --   한 주의 경계 — 토요일이면 같은 주(끝 칸 = 오늘) · 다음 날 주일이면 새 주(모두 비었다) · 지난 토요일이면 그 전 주의 끝 칸만 찼다
  if public.prayer_list(u3, date '2027-01-16')->'daily'->'week' <> '[true,true,true,false,false,false,false]'::jsonb then
    raise exception '⑦ 토요일(01-16)도 같은 주여야'; end if;
  if public.prayer_list(u3, date '2027-01-17')->'daily'->'week' <> '[false,false,false,false,false,false,false]'::jsonb
     or (public.prayer_list(u3, date '2027-01-17')->'daily'->>'todayDone')::boolean is not false
     or public.prayer_list(u3, date '2027-01-17')->'daily'->>'todayNote' <> '' then
    raise exception '⑦ 일요일(01-17)은 새 주 · 오늘은 아직'; end if;
  if public.prayer_list(u3, date '2027-01-09')->'daily'->'week' <> '[false,false,false,false,false,false,true]'::jsonb then
    raise exception '⑦ 토요일(01-09)이 끝 칸이어야'; end if;
  --   없는 계정(남의 것) — 아무것도 안 보인다
  x := public.prayer_list(gen_random_uuid(), today);
  if jsonb_array_length(x->'topics') <> 0 or (x->'daily'->>'total')::int <> 0 or jsonb_typeof(x->'prayer') <> 'null'
     or x->'daily'->'week' <> '[false,false,false,false,false,false,false]'::jsonb then
    raise exception '⑦ 없는 계정에 무엇이 보인다: %', x; end if;

  -- ⑧ 기도문 하루 3번(u3) — claim 은 센 뒤의 횟수를 돌려준다
  n := public.prayer_text_claim(u3, today); if n <> 1 then raise exception '⑧ 첫 번째는 1: %', n; end if;
  n := public.prayer_text_claim(u3, today); if n <> 2 then raise exception '⑧ 두 번째는 2: %', n; end if;
  n := public.prayer_text_claim(u3, today); if n <> 3 then raise exception '⑧ 세 번째는 3: %', n; end if;
  begin
    perform public.prayer_text_claim(u3, today);
    raise exception '⑧ 4번째가 셈에 들어갔다';
  exception when others then
    get stacked diagnostics msg = message_text;
    if msg <> 'prayer-text-day-limit' then raise exception '⑧ 기대와 다른 오류: %', msg; end if;
  end;
  y := public.prayer_list(u3, today)->'prayer';
  if (y->>'usedToday')::int <> 3 or y->>'body' <> '' or jsonb_typeof(y->'madeAt') <> 'null' or y->>'hash' <> '' then
    raise exception '⑧ 목록 속 기도문 줄(글 없이 횟수만): %', y; end if;
  if (public.prayer_list(u3, today + 1)->'prayer'->>'usedToday')::int <> 0 then raise exception '⑧ 다음 날은 처음부터(0)여야'; end if;
  perform public.prayer_text_release(u3, today);   -- AI 가 실패하면 돌려준다
  if (public.prayer_list(u3, today)->'prayer'->>'usedToday')::int <> 2 then raise exception '⑧ release 뒤 2 여야'; end if;
  perform public.prayer_text_release(u3, today + 1);   -- 다른 날의 release 는 센 것을 깎지 않는다
  if (select day_count from public.prayer_texts where user_id = u3) <> 2 then raise exception '⑧ 다른 날 release 가 센 것을 깎았다'; end if;
  n := public.prayer_text_claim(u3, today); if n <> 3 then raise exception '⑧ 돌려준 뒤 다시 3번째: %', n; end if;
  --   글을 저장하면(api 가 한다) 목록에 글 · 지문 · 만든 날(한국 날짜)이 보인다
  update public.prayer_texts set body = '가상 기도문입니다.', source_hash = 'abc123', made_at = timestamptz '2027-01-12 16:30:00+00' where user_id = u3;
  y := public.prayer_list(u3, today)->'prayer';
  if y->>'body' <> '가상 기도문입니다.' or y->>'hash' <> 'abc123' or y->>'madeAt' <> '2027-01-13' or (y->>'usedToday')::int <> 3 then
    raise exception '⑧ 저장된 기도문 줄: %', y; end if;
  if not jsonb_exists_all(y, array['body', 'hash', 'madeAt', 'usedToday']) or (select count(*) from jsonb_object_keys(y)) <> 4 then
    raise exception '⑧ 기도문 칸: %', y; end if;
  n := public.prayer_text_claim(u3, today + 1); if n <> 1 then raise exception '⑧ 날이 바뀌면 1 부터: %', n; end if;
  if (select body from public.prayer_texts where user_id = u3) <> '가상 기도문입니다.' then raise exception '⑧ 횟수를 세다 글이 지워졌다'; end if;
  perform public.prayer_text_release(u3, today + 1);
  perform public.prayer_text_release(u3, today + 1);   -- 0 아래로는 내려가지 않는다
  if (select day_count from public.prayer_texts where user_id = u3) <> 0 then raise exception '⑧ release 는 0 아래로 못 간다'; end if;

  -- ③ 전체 300 — 응답받음으로 채운다(u)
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
