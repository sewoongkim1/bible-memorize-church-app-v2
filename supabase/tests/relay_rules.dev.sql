-- ✍️ 릴레이 성경쓰기 함수 아홉 — **개발에서만**(BEGIN … ROLLBACK). 결과에 「통과」 한 줄이 나오면 끝.
-- ⚠️ 이 저장소는 공개입니다 — 아래 이름은 모두 가상입니다. 가상 책(4절)도 이 트랜잭션 안에서만 있다.
--   ① 만들기 — 책 없음 · 코드 겹침 · 만든 열린 모임 3 · 들어간 열린 모임 5
--   ② 들어가기 — 이미 · 꽉 참(30) · 내보낸 분 · 없는 코드 · 나갔다 다시
--   ③ 맡기 — 두 분이 다른 칸 · 다시 부르면 같은 칸 · 시한이 지나면 다른 분이 받는다 · 멤버가 아니면 빈 결과
--   ④ 쓰기 — 남이 맡은 칸 taken · 두 번 눌러도 같은 답 · 없는 칸 · 없는 run · 마지막 칸에서 완주 · 완주 뒤 맡기는 빈 결과
--   ⑤ 다음 책 — 멤버 아님 · 진행 중이면 active · 완주 뒤 새 run
--   ⑥ 첫 화면 자료 — 칸 꼴 · 바통 · 오늘 · 계정 번호가 실리지 않는다
--   ⑦ 관리 — 모임지기만 · 모르는 일 · 이름 · 자기 자신 · 없는 멤버 · 코드 새로(옛 코드 막힘 · 겹침) · 닫기
--   ⑧ 나가기 — 모임지기가 나가면 먼저 들어온 분이 잇는다 · 마지막 분이 나가면 닫힌다 · 닫힌 모임엔 못 들어간다
-- 개발 연결 확인: users 가 200명이 넘으면 운영으로 보고 멈춘다.
-- ⚠️ 한글이 든 SQL 은 명령줄에 붙이지 말고 -f 로만 돌린다.
begin;
do $check$
declare
  tag text := upper(left(md5(random()::text || clock_timestamp()::text), 5));
  bk text;
  n int; r jsonb; h jsonb; grp jsonb; g1 uuid; g2 uuid; run1 uuid; run2 uuid; mid1 bigint; mid30 bigint;
  u uuid[] := array[]::uuid[]; aid uuid; i int; c1 int[]; c2 int[];
begin
  select count(*) into n from public.users;
  if n > 200 then raise exception 'relay_rules: users 가 %명 — 운영으로 보여 멈춥니다.', n; end if;
  if to_regclass('public.relay_cells') is null then raise exception 'relay_rules: relay.sql 을 먼저 돌리세요.'; end if;
  bk := 'zz' || lower(tag);
  insert into public.relay_books(book, title, short, verse_count, sort_order, is_active) values (bk, '시험책', '시', 0, 99, true);
  insert into public.bible_text(book, ch, vs, body) values (bk, 1, 1, '가나'), (bk, 1, 2, '다라'), (bk, 2, 1, '마바'), (bk, 2, 2, '사아');
  for i in 1..32 loop
    insert into public.users(type, gu, mok, name, identity_key)
      values ('교구', '릴레이점검', '0', '가상' || i || tag, '교구|릴레이점검|0|||가상' || i || tag) returning id into aid;
    u := u || aid;
  end loop;

  -- ① 만들기
  r := public.relay_create(u[1], '점검 모임', bk, tag || 'AAA');
  if (r->>'ok')::boolean is not true then raise exception '① 만들기: %', r; end if;
  g1 := (r->>'group_id')::uuid;
  select id into run1 from public.relay_runs where group_id = g1 and finished_at is null;
  if (select count(*) from public.relay_cells where run_id = run1) <> 4 then raise exception '① 칸 넷'; end if;
  if (select string_agg(ch || ':' || vs, ',' order by idx) from public.relay_cells where run_id = run1) <> '1:1,1:2,2:1,2:2' then raise exception '① 칸 차례'; end if;
  r := public.relay_create(u[1], '책 없음', 'no-such-book', tag || 'AAB');
  if r->>'error' is distinct from 'book' then raise exception '① 책 없음: %', r; end if;
  r := public.relay_create(u[2], '코드 겹침', bk, tag || 'AAA');
  if r->>'error' is distinct from 'code-taken' then raise exception '① 코드 겹침: %', r; end if;
  perform public.relay_create(u[1], '둘째', bk, tag || 'AAC');
  perform public.relay_create(u[1], '셋째', bk, tag || 'AAD');
  r := public.relay_create(u[1], '넷째', bk, tag || 'AAE');
  if r->>'error' is distinct from 'limit-own' then raise exception '① 만든 모임 3: %', r; end if;
  r := public.relay_create(u[2], '둘의 모임', bk, tag || 'AAF');   g2 := (r->>'group_id')::uuid;
  perform public.relay_create(u[2], '둘의 둘째', bk, tag || 'AAG');
  perform public.relay_create(u[2], '둘의 셋째', bk, tag || 'AAH');
  perform public.relay_join(tag || 'AAF', u[1]);
  perform public.relay_join(tag || 'AAG', u[1]);   -- u[1] 은 이제 다섯 모임
  r := public.relay_join(tag || 'AAH', u[1]);
  if r->>'error' is distinct from 'limit-join' then raise exception '① 들어간 모임 5: %', r; end if;

  -- ② 들어가기(g1 = 코드 AAA)
  r := public.relay_join(tag || 'AAA', u[2]);
  if (r->>'ok')::boolean is not true or (r->>'already')::boolean then raise exception '② 들어가기: %', r; end if;
  r := public.relay_join(tag || 'AAA', u[2]);
  if (r->>'already')::boolean is not true then raise exception '② 이미: %', r; end if;
  for i in 3..30 loop perform public.relay_join(tag || 'AAA', u[i]); end loop;
  r := public.relay_join(tag || 'AAA', u[31]);
  if r->>'error' is distinct from 'full' then raise exception '② 꽉 참: %', r; end if;
  select mid into mid30 from public.relay_members where group_id = g1 and user_id = u[30];
  r := public.relay_manage(g1, u[1], 'kick', null, mid30, null);
  if (r->>'ok')::boolean is not true then raise exception '② 내보내기: %', r; end if;
  r := public.relay_join(tag || 'AAA', u[30]);
  if r->>'error' is distinct from 'kicked' then raise exception '② 내보낸 분: %', r; end if;
  r := public.relay_join('ZZZZZZZZ', u[32]);
  if r->>'error' is distinct from 'no-code' then raise exception '② 없는 코드: %', r; end if;
  perform public.relay_leave(g1, u[3]);
  r := public.relay_join(tag || 'AAA', u[3]);
  if (r->>'ok')::boolean is not true or (r->>'already')::boolean then raise exception '② 나갔다 다시: %', r; end if;

  -- ③ 맡기
  select array_agg(idx order by idx) into c1 from public.relay_claim(g1, u[1], 99);
  if c1 is distinct from array[1, 2, 3] then raise exception '③ 첫 분 세 칸(p_n 은 3 까지): %', c1; end if;
  select array_agg(idx order by idx) into c2 from public.relay_claim(g1, u[2], 3);
  if c2 is distinct from array[4] then raise exception '③ 둘째 분은 남은 칸: %', c2; end if;
  select array_agg(idx order by idx) into c1 from public.relay_claim(g1, u[1], 3);
  if c1 is distinct from array[1, 2, 3] then raise exception '③ 다시 부르면 같은 칸: %', c1; end if;
  select count(*) into n from public.relay_claim(g1, u[4], 3);
  if n <> 0 then raise exception '③ 다 맡겨졌으면 빈 결과: %', n; end if;
  select count(*) into n from public.relay_claim(g1, u[32], 3);
  if n <> 0 then raise exception '③ 멤버가 아니면 빈 결과'; end if;
  update public.relay_cells set claimed_until = now() - interval '1 minute' where run_id = run1 and idx = 4;
  select array_agg(idx order by idx) into c2 from public.relay_claim(g1, u[4], 3);
  if c2 is distinct from array[4] then raise exception '③ 시한이 지난 칸은 다른 분에게: %', c2; end if;

  -- ④ 쓰기
  r := public.relay_write(g1, run1, 4, u[2]);
  if r->>'error' is distinct from 'taken' then raise exception '④ 남이 다시 맡은 칸: %', r; end if;
  r := public.relay_write(g1, run1, 99, u[1]);
  if r->>'error' is distinct from 'no-cell' then raise exception '④ 없는 칸: %', r; end if;
  r := public.relay_write(g1, gen_random_uuid(), 1, u[1]);
  if r->>'error' is distinct from 'no-run' then raise exception '④ 없는 run: %', r; end if;
  for i in 1..3 loop r := public.relay_write(g1, run1, i, u[1]); end loop;
  if r is distinct from '{"ok": true, "finished": false, "written": 3, "total": 4}'::jsonb then raise exception '④ 세 칸: %', r; end if;
  r := public.relay_write(g1, run1, 1, u[1]);
  if (r->>'ok')::boolean is not true or (r->>'written')::int <> 3 then raise exception '④ 두 번 눌러도 같은 답: %', r; end if;
  r := public.relay_write(g1, run1, 4, u[4]);
  if (r->>'finished')::boolean is not true or (r->>'written')::int <> 4 then raise exception '④ 완주: %', r; end if;
  if (select finished_at from public.relay_runs where id = run1) is null then raise exception '④ finished_at'; end if;
  select count(*) into n from public.relay_claim(g1, u[5], 3);
  if n <> 0 then raise exception '④ 완주 뒤 맡기는 빈 결과'; end if;

  -- ⑤ 다음 책
  r := public.relay_next(g1, u[32], bk);
  if r->>'error' is distinct from 'not-member' then raise exception '⑤ 멤버 아님: %', r; end if;
  r := public.relay_next(g1, u[2], bk);
  if (r->>'ok')::boolean is not true then raise exception '⑤ 다음 책: %', r; end if;
  run2 := (r->>'run_id')::uuid;
  r := public.relay_next(g1, u[3], bk);
  if r->>'error' is distinct from 'active' then raise exception '⑤ 진행 중: %', r; end if;

  -- ⑥ 첫 화면 자료(u[2] 가 새 책 첫 절을 쓴 뒤)
  perform public.relay_claim(g1, u[2], 3);
  perform public.relay_write(g1, run2, 1, u[2]);
  h := public.relay_home(u[2]);
  select e into grp from jsonb_array_elements(h->'groups') e where e->>'id' = g1::text;
  if grp is null then raise exception '⑥ g1 이 첫 화면에 없다: %', h; end if;
  if grp->>'code' <> tag || 'AAA' or (grp->>'owner')::boolean then raise exception '⑥ 코드 · 모임지기: %', grp; end if;
  if (grp->'run'->>'id')::uuid <> run2 or (grp->'run'->>'total')::int <> 4 or (grp->'run'->>'written')::int <> 1
     or jsonb_array_length(grp->'run'->'chapters') <> 2 or grp->'run'->>'short' <> '시' then raise exception '⑥ run: %', grp->'run'; end if;
  if grp->'run'->'baton'->>'name' <> '가상2' || tag or (grp->'run'->'baton'->>'ch')::int <> 1 or (grp->'run'->'baton'->>'vs')::int <> 1 then
    raise exception '⑥ 바통: %', grp->'run'->'baton'; end if;
  if jsonb_array_length(grp->'finished') <> 1 or (grp->'finished'->0->>'run_id')::uuid <> run1 then raise exception '⑥ 완주한 책: %', grp->'finished'; end if;
  if jsonb_array_length(grp->'members') <> 29 then raise exception '⑥ 멤버 29(30 − 내보낸 한 분): %', jsonb_array_length(grp->'members'); end if;
  if grp->'members'->0->>'name' <> '가상1' || tag then raise exception '⑥ 멤버는 들어온 차례: %', grp->'members'->0; end if;
  select e into r from jsonb_array_elements(grp->'members') e where (e->>'me')::boolean;
  if (r->>'count')::int <> 1 or (r->>'today')::boolean is not true then raise exception '⑥ 내 셈 · 오늘: %', r; end if;
  for i in 1..32 loop
    if position(u[i]::text in h::text) > 0 then raise exception '⑥ 계정 번호가 첫 화면 자료에 실렸다'; end if;
  end loop;
  if position('user_id' in h::text) > 0 then raise exception '⑥ user_id 칸'; end if;

  -- ⑦ 관리(g1 · 모임지기 u[1])
  r := public.relay_manage(g1, u[2], 'rename', '남이 바꿈', null, null);
  if r->>'error' is distinct from 'not-owner' then raise exception '⑦ 모임지기만: %', r; end if;
  r := public.relay_manage(g1, u[1], 'paint', null, null, null);
  if r->>'error' is distinct from 'bad-op' then raise exception '⑦ 모르는 일: %', r; end if;
  r := public.relay_manage(g1, u[1], 'rename', '새 이름', null, null);
  if (r->>'ok')::boolean is not true or (select name from public.relay_groups where id = g1) <> '새 이름' then raise exception '⑦ 이름: %', r; end if;
  select mid into mid1 from public.relay_members where group_id = g1 and user_id = u[1];
  r := public.relay_manage(g1, u[1], 'kick', null, mid1, null);
  if r->>'error' is distinct from 'self' then raise exception '⑦ 자기 자신: %', r; end if;
  r := public.relay_manage(g1, u[1], 'kick', null, -1, null);
  if r->>'error' is distinct from 'no-member' then raise exception '⑦ 없는 멤버: %', r; end if;
  r := public.relay_manage(g1, u[1], 'recode', null, null, tag || 'AAC');
  if r->>'error' is distinct from 'code-taken' then raise exception '⑦ 코드 겹침: %', r; end if;
  r := public.relay_manage(g1, u[1], 'recode', null, null, tag || 'AAJ');
  if (r->>'ok')::boolean is not true then raise exception '⑦ 코드 새로: %', r; end if;
  r := public.relay_join(tag || 'AAA', u[31]);
  if r->>'error' is distinct from 'no-code' then raise exception '⑦ 옛 코드는 막힌다: %', r; end if;
  r := public.relay_manage(g1, u[1], 'close', null, null, null);
  if (r->>'ok')::boolean is not true then raise exception '⑦ 닫기: %', r; end if;
  h := public.relay_home(u[2]);
  if exists (select 1 from jsonb_array_elements(h->'groups') e where e->>'id' = g1::text) then raise exception '⑦ 닫힌 모임은 첫 화면에서 빠진다'; end if;
  select count(*) into n from public.relay_claim(g1, u[2], 3);
  if n <> 0 then raise exception '⑦ 닫힌 모임은 맡기 빈 결과'; end if;

  -- ⑧ 나가기(g2 = 코드 AAF · 모임지기 u[2] · 멤버 u[1])
  r := public.relay_leave(g2, u[2]);
  if (r->>'ok')::boolean is not true or (select owner_id from public.relay_groups where id = g2) <> u[1] then raise exception '⑧ 먼저 들어온 분이 잇는다: %', r; end if;
  r := public.relay_leave(g2, u[2]);
  if r->>'error' is distinct from 'not-member' then raise exception '⑧ 이미 나간 분: %', r; end if;
  perform public.relay_leave(g2, u[1]);
  if (select closed_at from public.relay_groups where id = g2) is null then raise exception '⑧ 마지막 분이 나가면 닫힌다'; end if;
  r := public.relay_join(tag || 'AAF', u[5]);
  if r->>'error' is distinct from 'closed-group' then raise exception '⑧ 닫힌 모임: %', r; end if;

  -- ⑨ 모임지기 계정이 지워짐(owner_id → null) — 남은 분 가운데 먼저 들어온 분이 첫 화면에서 모임지기 · 관리하면 그분이 이어받는다
  r := public.relay_create(u[31], '지기 없음', bk, tag || 'AAK');
  if (r->>'ok')::boolean is not true then raise exception '⑨ 만들기: %', r; end if;
  g2 := (r->>'group_id')::uuid;
  r := public.relay_join(tag || 'AAK', u[32]);
  if (r->>'ok')::boolean is not true then raise exception '⑨ 들어가기: %', r; end if;
  delete from public.users where id = u[31];
  if (select owner_id from public.relay_groups where id = g2) is not null then raise exception '⑨ owner_id 가 비어야 한다'; end if;
  h := public.relay_home(u[32]);
  if not exists (select 1 from jsonb_array_elements(h->'groups') e where e->>'id' = g2::text and (e->>'owner')::boolean) then
    raise exception '⑨ 남은 분이 첫 화면에서 모임지기: %', h;
  end if;
  r := public.relay_manage(g2, u[32], 'rename', '새 이름', null, null);
  if (r->>'ok')::boolean is not true or (select owner_id from public.relay_groups where id = g2) is distinct from u[32] then
    raise exception '⑨ 관리하면 이어받는다: %', r;
  end if;
end $check$;
rollback;
select '통과 — relay_rules' as result;
