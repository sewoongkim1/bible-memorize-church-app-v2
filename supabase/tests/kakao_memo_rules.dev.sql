-- 💬 카톡 묵상 SQL 규칙 — **개발에서만**(BEGIN … ROLLBACK). 결과에 「통과」 한 줄이 나오면 끝.
-- ⚠️ 이 저장소는 공개입니다 — 아래 이름 · 카카오 번호 · 토큰 글은 모두 가상입니다. 한글이 든 SQL 은 명령줄에 붙이지 말고 -f 로만 돌린다.
--   ⓪ 권한 — RLS 켜짐 · anon · authenticated 가 표 · 함수 셋에 아무 권한이 없다 · service_role 은 부른다 · 함수 셋은 security invoker
--   ③ 연결 — 새 줄 ok · 그 카카오가 다른 계정에 있으면 linked-elsewhere(아무것도 안 바뀜 · 있는 줄 덮어쓰기로도 못 가져감) ·
--            다시 연결(같은 카카오 · 다른 카카오) 때 sent_on 그대로 · 끊김 · 잡기 비움 · 시각 · 토큰 새로 · 놓은 카카오는 남이 쓸 수 있다
--   ① 잡기 — 명단 안 · 오늘 보낸 줄 빼고 · 잡힌 줄은 10분 안에 다시 안 잡힘(같은 날 두 번 안 잡힘) · 10분 지나면 다시 · 9분은 아직 ·
--            보낸 줄 · 끊긴 줄은 안 잡힘 · 다음 날이면 다시 · p_limit · 수 0 · 날짜 없음은 아무도
--   ② 명단 — p_all=false 에 빈 배열 · null = 0명 · p_all null 도 0명 · 명단 안만 · p_all=true 는 명단과 상관없이(잡힌 · 끊긴 줄은 빼고)
--   ④ 정리 — 끊긴 지 8일 지움 · 6일 남김 · 보낸 지 61일 지움 · 60일 남김 · 한 번도 못 보낸 줄은 연결한 날(KST) 기준 61일 지움 · 59일 남김 ·
--            연결은 오래됐어도 어제 보냈으면 남김 · 날짜 없으면 아무것도 안 지움
--   ⑤ 계정을 지우면 줄도 지워진다(cascade)
--   ⑥ 카톡 판 보호자 확인(T20c 고친 판) — guardian_ok_at 칸 · 옛 다섯 인자 꼴 없음 · 새 줄은 p_guardian · 다섯 인자로 부르면 null ·
--            다시 연결은 greatest(null · 더 이른 값은 줄 값을 지킨다 · 더 늦은 값은 바꾼다 · 빈 줄에는 적힌다) · linked-elsewhere 면 아무것도 안 바뀜
--   ⑦ 끊긴 다른 계정 줄(최종 검토 server-4) — 같은 카카오가 다른 계정의 끊긴 줄에 있으면 그 줄을 지우고 새 연결 · 끊기지 않았으면 linked-elsewhere ·
--            줄이 있는 계정도 같다 · 끊김 까닭 'decrypt' 는 CHECK 를 지나고 모르는 까닭은 막힌다(최종 검토 daily-5)
--   ⑧ 정리 기준 greatest(마지막으로 보낸 날, 연결한 날)(최종 검토 daily-4) — 오래된 sent_on 에 오늘 다시 연결한 줄은 남는다 ·
--            보낸 날 · 연결한 날이 모두 61일 지나면 지운다 · 보낸 지 61일이어도 연결한 지 59일이면 남긴다
-- 개발 연결 확인: users 가 200명이 넘으면 운영으로 보고 멈춘다.
begin;
do $check$
declare
  tag text := upper(left(md5(random()::text || clock_timestamp()::text), 6));
  base bigint := 9000000000 + (floor(random() * 900000000))::bigint;   -- 가상 카카오 번호(개발의 진짜 연결과 겹치지 않게 큰 수)
  us uuid[] := array[]::uuid[]; u uuid;
  a uuid; b uuid; c uuid; d uuid; e uuid; f uuid; g uuid;
  n int; got uuid[]; r text; x record;
  today date := (now() at time zone 'Asia/Seoul')::date;
begin
  select count(*) into n from public.users;
  if n > 200 then raise exception 'kakao_memo_rules: users 가 %명 — 운영으로 보여 멈춥니다.', n; end if;
  if to_regclass('public.kakao_memo_links') is null then raise exception 'kakao_memo_rules: kakao_memo.sql 을 먼저 돌리세요.'; end if;

  -- ⓪ 권한
  if not (select relrowsecurity from pg_class where oid = 'public.kakao_memo_links'::regclass) then raise exception '⓪ RLS 가 꺼져 있다'; end if;
  if has_table_privilege('anon', 'public.kakao_memo_links', 'select') or has_table_privilege('authenticated', 'public.kakao_memo_links', 'select')
     or has_table_privilege('anon', 'public.kakao_memo_links', 'insert') or has_table_privilege('authenticated', 'public.kakao_memo_links', 'update')
     or has_table_privilege('authenticated', 'public.kakao_memo_links', 'delete') then
    raise exception '⓪ 공개 역할에 표 권한이 남아 있다(revoke 를 빠뜨렸다)'; end if;
  foreach r in array array['public.kakao_memo_claim(date, integer, boolean, uuid[])',
                           'public.kakao_memo_link(uuid, bigint, text, text, smallint, timestamptz)',
                           'public.kakao_memo_cleanup(date)'] loop
    if has_function_privilege('anon', r, 'execute') or has_function_privilege('authenticated', r, 'execute') then
      raise exception '⓪ 공개 역할이 % 를 부를 수 있다(public 까지 revoke 했나)', r; end if;
    if not has_function_privilege('service_role', r, 'execute') then raise exception '⓪ service_role 이 % 를 못 부른다', r; end if;
    if (select prosecdef from pg_proc where oid = r::regprocedure) then raise exception '⓪ % 가 security definer 다', r; end if;
  end loop;

  if to_regprocedure('public.kakao_memo_link(uuid, bigint, text, text, smallint)') is not null then
    raise exception '⓪ 옛 다섯 인자 kakao_memo_link 가 남아 있다(겹치기 꼴 — kakao_memo.sql 의 drop 을 빠뜨렸다)'; end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'kakao_memo_links' and column_name = 'guardian_ok_at') then
    raise exception '⓪ kakao_memo_links.guardian_ok_at 칸이 없다(kakao_memo.sql 을 다시 돌리세요)'; end if;

  -- 가상 계정 일곱
  for i in 1..7 loop
    insert into public.users(type, gu, mok, name, identity_key)
      values ('교구', '카톡묵상점검', '0', '가상' || i || tag, '교구|카톡묵상점검|0|||가상' || i || tag) returning id into u;
    us := us || u;
  end loop;
  a := us[1]; b := us[2]; c := us[3]; d := us[4]; e := us[5]; f := us[6]; g := us[7];

  -- ③ 연결 — 새 줄
  if public.kakao_memo_link(a, base + 1, 'enc-a', 'iv-a', 1::smallint) <> 'ok' then raise exception '③ 새 줄 a 가 ok 가 아니다'; end if;
  if public.kakao_memo_link(b, base + 2, 'enc-b', 'iv-b', 1::smallint) <> 'ok' then raise exception '③ 새 줄 b 가 ok 가 아니다'; end if;
  if public.kakao_memo_link(c, base + 3, 'enc-c', 'iv-c', 1::smallint) <> 'ok' then raise exception '③ 새 줄 c 가 ok 가 아니다'; end if;
  -- 그 카카오(base+1)가 다른 계정(a)에 있다 → d 로는 안 된다 · 아무것도 안 바뀐다
  r := public.kakao_memo_link(d, base + 1, 'enc-d', 'iv-d', 1::smallint);
  if r <> 'linked-elsewhere' then raise exception '③ 다른 계정의 카카오인데 %', r; end if;
  if exists (select 1 from public.kakao_memo_links where user_id = d) then raise exception '③ linked-elsewhere 인데 d 줄이 생겼다'; end if;
  if (select token_iv from public.kakao_memo_links where user_id = a) <> 'iv-a' then raise exception '③ linked-elsewhere 인데 a 줄이 바뀌었다'; end if;
  -- 줄이 있는 b 가 a 의 카카오로 덮어쓰려 해도 거절 · b 줄 그대로
  r := public.kakao_memo_link(b, base + 1, 'enc-b2', 'iv-b2', 1::smallint);
  if r <> 'linked-elsewhere' or (select token_iv from public.kakao_memo_links where user_id = b) <> 'iv-b' then
    raise exception '③ 있는 줄 덮어쓰기로 남의 카카오를 가져갔다: %', r; end if;
  -- 다시 연결(같은 카카오) — sent_on 그대로 · 끊김 · 잡기 비움 · 시각 · 토큰 · 키 판 새로
  update public.kakao_memo_links set sent_on = today, claimed_at = now() - interval '1 minute', broken_at = now() - interval '1 day',
    broken_reason = 'token', connected_at = now() - interval '30 days', last_ok_at = now() - interval '2 days', updated_at = now() - interval '2 days'
    where user_id = a;
  if public.kakao_memo_link(a, base + 1, 'enc-a2', 'iv-a2', 2::smallint) <> 'ok' then raise exception '③ 다시 연결이 ok 가 아니다'; end if;
  select * into x from public.kakao_memo_links where user_id = a;
  if x.sent_on is distinct from today then raise exception '③ 다시 연결에 sent_on 이 바뀌었다: %', x.sent_on; end if;
  if x.broken_at is not null or x.broken_reason is not null or x.claimed_at is not null then raise exception '③ 다시 연결에 끊김 · 잡기가 남았다'; end if;
  if x.connected_at <> now() or x.last_ok_at <> now() or x.updated_at <> now() then raise exception '③ 다시 연결에 시각이 새로 되지 않았다'; end if;
  if x.token_enc <> 'enc-a2' or x.token_iv <> 'iv-a2' or x.key_ver <> 2 then raise exception '③ 다시 연결에 토큰 · 키 판이 바뀌지 않았다'; end if;
  -- 다시 연결(다른 카카오) — 그래도 sent_on 그대로(스펙과 다른 점 2) · 놓은 카카오(base+1)는 이제 d 가 쓸 수 있다
  if public.kakao_memo_link(a, base + 4, 'enc-a3', 'iv-a3', 1::smallint) <> 'ok' then raise exception '③ 다른 카카오로 다시 연결이 ok 가 아니다'; end if;
  if (select sent_on from public.kakao_memo_links where user_id = a) is distinct from today then raise exception '③ 다른 카카오로 다시 연결에 sent_on 이 바뀌었다'; end if;
  if public.kakao_memo_link(d, base + 1, 'enc-d', 'iv-d', 1::smallint) <> 'ok' then raise exception '③ a 가 놓은 카카오를 d 가 못 쓴다'; end if;

  -- 지금 줄: a(base+4 · 오늘 보냄) · b(base+2) · c(base+3) · d(base+1) — 넷 다 끊김 없음 · e 는 줄 없음
  update public.kakao_memo_links set claimed_at = null where user_id in (a, b, c, d);

  -- ① 잡기 — 명단 안만 · 오늘 보낸 a 는 빠진다
  got := public.kakao_memo_claim(today, 10, false, array[a, b, c, d, e]);
  if cardinality(got) <> 3 or not (got @> array[b, c, d]) then raise exception '① 오늘 안 보낸 셋(b c d)이 잡혀야: %', got; end if;
  if (select count(*) from public.kakao_memo_links where user_id in (b, c, d) and claimed_at = now()) <> 3 then raise exception '① 잡은 줄에 claimed_at = now()'; end if;
  -- 잡힌 줄은 10분 안에 다시 안 잡힌다(같은 날 두 번 안 잡힘)
  got := public.kakao_memo_claim(today, 10, false, array[a, b, c, d, e]);
  if cardinality(got) <> 0 then raise exception '① 잡힌 줄이 또 잡혔다: %', got; end if;
  -- 10분 지난 잡기(함수가 죽은 회차)는 다시 잡힌다 — 9분은 아직
  update public.kakao_memo_links set claimed_at = now() - interval '11 minutes' where user_id = b;
  update public.kakao_memo_links set claimed_at = now() - interval '9 minutes' where user_id = c;
  got := public.kakao_memo_claim(today, 10, false, array[a, b, c, d, e]);
  if got <> array[b] then raise exception '① 10분 지난 b 만 다시 잡혀야: %', got; end if;
  -- 보낸 줄(sent_on = 오늘)은 잡은 지 20분이 지나도 안 잡힌다 · 끊긴 줄도
  update public.kakao_memo_links set sent_on = today, claimed_at = now() - interval '20 minutes' where user_id = b;
  update public.kakao_memo_links set broken_at = now(), broken_reason = 'scope', claimed_at = null where user_id = d;
  update public.kakao_memo_links set claimed_at = now() - interval '20 minutes' where user_id = c;
  got := public.kakao_memo_claim(today, 10, false, array[a, b, c, d, e]);
  if got <> array[c] then raise exception '① 보낸 b · 끊긴 d 는 빠지고 c 만: %', got; end if;
  -- 다음 날이면 보낸 줄도 다시 잡힌다 · p_limit 을 지킨다
  update public.kakao_memo_links set claimed_at = null where user_id in (a, b, c);
  got := public.kakao_memo_claim(today + 1, 2, false, array[a, b, c, d, e]);
  if cardinality(got) <> 2 then raise exception '① p_limit 2 를 넘었다: %', got; end if;
  got := public.kakao_memo_claim(today + 1, 10, false, array[a, b, c, d, e]);
  if cardinality(got) <> 1 then raise exception '① 남은 하나만: %', got; end if;
  if public.kakao_memo_claim(today + 1, 0, true, null) <> '{}'::uuid[] then raise exception '① 수 0 은 아무도'; end if;
  if public.kakao_memo_claim(null, 10, true, null) <> '{}'::uuid[] then raise exception '① 날짜가 없으면 아무도'; end if;

  -- ② 명단
  update public.kakao_memo_links set claimed_at = null, sent_on = null where user_id in (a, b, c);
  if public.kakao_memo_claim(today, 10, false, array[]::uuid[]) <> '{}'::uuid[] then raise exception '② 빈 명단은 아무도 없음이어야'; end if;
  if public.kakao_memo_claim(today, 10, false, null) <> '{}'::uuid[] then raise exception '② null 명단은 아무도 없음이어야(모두가 아니다)'; end if;
  if public.kakao_memo_claim(today, 10, null, null) <> '{}'::uuid[] then raise exception '② p_all null 도 아무도 없음이어야'; end if;
  if public.kakao_memo_claim(today, 10, false, array[a]) <> array[a] then raise exception '② 명단 안 a 만'; end if;
  got := public.kakao_memo_claim(today, 1000, true, array[]::uuid[]);
  if not (got @> array[b, c]) or got @> array[a] or got @> array[d] then
    raise exception '② p_all=true 는 명단과 상관없이(방금 잡힌 a · 끊긴 d 는 빼고): %', got; end if;

  -- ④ 정리
  delete from public.kakao_memo_links where user_id in (a, b, c, d);
  insert into public.kakao_memo_links(user_id, kakao_id, token_enc, token_iv, broken_at, broken_reason) values
    (a, base + 11, 'e', 'i11', now() - interval '8 days', 'token'),
    (b, base + 12, 'e', 'i12', now() - interval '6 days', 'token');
  insert into public.kakao_memo_links(user_id, kakao_id, token_enc, token_iv, connected_at, sent_on) values   -- 연결은 오래전(기준은 보낸 날 · 연결한 날 가운데 늦은 날 — ⑧)
    (c, base + 13, 'e', 'i13', now() - interval '200 days', today - 61),
    (d, base + 14, 'e', 'i14', now() - interval '200 days', today - 60);
  insert into public.kakao_memo_links(user_id, kakao_id, token_enc, token_iv, connected_at) values
    (e, base + 15, 'e', 'i15', now() - interval '61 days'),
    (f, base + 16, 'e', 'i16', now() - interval '59 days');
  insert into public.kakao_memo_links(user_id, kakao_id, token_enc, token_iv, connected_at, sent_on) values
    (g, base + 17, 'e', 'i17', now() - interval '200 days', today - 1);
  if public.kakao_memo_cleanup(null) <> 0 then raise exception '④ 날짜가 없으면 아무것도 안 지운다'; end if;
  n := public.kakao_memo_cleanup(today);
  if n < 3 then raise exception '④ 지운 수가 적다: %', n; end if;
  if exists (select 1 from public.kakao_memo_links where user_id in (a, c, e)) then
    raise exception '④ 끊김 8일 · 보낸 지 61일 · 연결만 61일 줄이 남았다'; end if;
  if (select count(*) from public.kakao_memo_links where user_id in (b, d, f, g)) <> 4 then
    raise exception '④ 끊김 6일 · 보낸 지 60일 · 연결만 59일 · 어제 보낸 줄은 남아야'; end if;

  -- ⑥ 카톡 판 보호자 확인(T20c 고친 판) — ④ 뒤라 a · c · e 는 줄이 없다
  if exists (select 1 from public.kakao_memo_links where user_id in (a, c, e)) then raise exception '⑥ 준비 — a · c · e 줄이 남아 있다'; end if;
  if public.kakao_memo_link(a, base + 21, 'enc', 'iv-a21', 1::smallint, now() - interval '1 day') <> 'ok' then raise exception '⑥ 새 줄(p_guardian)이 ok 가 아니다'; end if;
  if (select guardian_ok_at from public.kakao_memo_links where user_id = a) is distinct from now() - interval '1 day' then
    raise exception '⑥ 새 줄에 p_guardian 이 적히지 않았다'; end if;
  if public.kakao_memo_link(c, base + 23, 'enc', 'iv-c23', 1::smallint) <> 'ok' then raise exception '⑥ 다섯 인자로 부르기가 ok 가 아니다(p_guardian 기본 null)'; end if;
  if (select guardian_ok_at from public.kakao_memo_links where user_id = c) is not null then raise exception '⑥ 다섯 인자로 부르면 guardian_ok_at 은 null 이어야'; end if;
  -- 다시 연결 · p_guardian null → 줄의 확인 그대로(greatest 는 null 을 건너뛴다)
  if public.kakao_memo_link(a, base + 21, 'enc', 'iv-a22', 1::smallint, null) <> 'ok' then raise exception '⑥ null 로 다시 연결이 ok 가 아니다'; end if;
  if (select guardian_ok_at from public.kakao_memo_links where user_id = a) is distinct from now() - interval '1 day' then
    raise exception '⑥ null 로 다시 연결했는데 카톡 판 확인이 지워졌다'; end if;
  -- 더 이른 값 → 줄 값 그대로 · 더 늦은 값 → 바뀐다
  if public.kakao_memo_link(a, base + 21, 'enc', 'iv-a23', 1::smallint, now() - interval '3 days') <> 'ok' then raise exception '⑥ 더 이른 값으로 다시 연결이 ok 가 아니다'; end if;
  if (select guardian_ok_at from public.kakao_memo_links where user_id = a) is distinct from now() - interval '1 day' then
    raise exception '⑥ 더 이른 값이 카톡 판 확인을 덮었다'; end if;
  if public.kakao_memo_link(a, base + 21, 'enc', 'iv-a24', 1::smallint, now()) <> 'ok' then raise exception '⑥ 더 늦은 값으로 다시 연결이 ok 가 아니다'; end if;
  if (select guardian_ok_at from public.kakao_memo_links where user_id = a) is distinct from now() then raise exception '⑥ 더 늦은 값으로 바뀌지 않았다'; end if;
  -- 빈 줄(c · null)에 다시 받은 확인 → 적힌다
  if public.kakao_memo_link(c, base + 23, 'enc', 'iv-c24', 1::smallint, now() - interval '2 hours') <> 'ok' then raise exception '⑥ 빈 줄 다시 연결이 ok 가 아니다'; end if;
  if (select guardian_ok_at from public.kakao_memo_links where user_id = c) is distinct from now() - interval '2 hours' then
    raise exception '⑥ 빈 줄에 다시 받은 확인이 적히지 않았다'; end if;
  -- 그 카카오가 다른 계정(a)에 있으면 아무것도 안 바뀐다(확인도)
  r := public.kakao_memo_link(e, base + 21, 'enc', 'iv-e', 1::smallint, now());
  if r <> 'linked-elsewhere' or exists (select 1 from public.kakao_memo_links where user_id = e) then raise exception '⑥ linked-elsewhere 인데 e 줄이 생겼다: %', r; end if;
  if (select token_iv from public.kakao_memo_links where user_id = a) <> 'iv-a24' then raise exception '⑥ linked-elsewhere 인데 a 줄이 바뀌었다'; end if;

  -- ⑦ 끊긴 다른 계정 줄(최종 검토 server-4) — ⑥ 뒤 줄: a(base+21) · c(base+23) · d · f · g · e 는 줄 없음
  update public.kakao_memo_links set broken_at = now() - interval '1 day', broken_reason = 'scope' where user_id = a;
  r := public.kakao_memo_link(e, base + 21, 'enc-e7', 'iv-e7', 1::smallint);
  if r <> 'ok' then raise exception '⑦ 끊긴 다른 계정 줄인데 %', r; end if;
  if exists (select 1 from public.kakao_memo_links where user_id = a) then raise exception '⑦ 끊긴 a 줄이 남았다'; end if;
  if (select kakao_id from public.kakao_memo_links where user_id = e) is distinct from base + 21 then raise exception '⑦ e 가 그 카카오로 연결되지 않았다'; end if;
  -- 끊기지 않은 줄(e)은 그대로 — a 가 되찾으려 해도 linked-elsewhere · 아무것도 안 바뀜
  r := public.kakao_memo_link(a, base + 21, 'enc-a7', 'iv-a7', 1::smallint);
  if r <> 'linked-elsewhere' or exists (select 1 from public.kakao_memo_links where user_id = a) then raise exception '⑦ 끊기지 않은 남의 줄을 가져갔다: %', r; end if;
  if (select token_iv from public.kakao_memo_links where user_id = e) <> 'iv-e7' then raise exception '⑦ linked-elsewhere 인데 e 줄이 바뀌었다'; end if;
  -- 줄이 있는 계정(c)이 끊긴 남의 줄(e)의 카카오로 다시 연결 — 남의 줄은 지우고 c 줄이 그 카카오로
  update public.kakao_memo_links set broken_at = now(), broken_reason = 'token' where user_id = e;
  if public.kakao_memo_link(c, base + 21, 'enc-c7', 'iv-c7', 1::smallint) <> 'ok' then raise exception '⑦ 줄이 있는 c 가 끊긴 남의 카카오로 다시 연결이 ok 가 아니다'; end if;
  if exists (select 1 from public.kakao_memo_links where user_id = e) then raise exception '⑦ 끊긴 e 줄이 남았다'; end if;
  if (select kakao_id from public.kakao_memo_links where user_id = c) is distinct from base + 21 then raise exception '⑦ c 가 그 카카오로 바뀌지 않았다'; end if;
  -- 끊김 까닭 'decrypt'(최종 검토 daily-5)는 CHECK 를 지난다 · 모르는 까닭은 막힌다
  update public.kakao_memo_links set broken_at = now(), broken_reason = 'decrypt' where user_id = c;
  if (select broken_reason from public.kakao_memo_links where user_id = c) is distinct from 'decrypt' then raise exception '⑦ decrypt 를 적지 못했다'; end if;
  begin
    update public.kakao_memo_links set broken_reason = 'zzz' where user_id = c;
    raise exception '⑦ 모르는 끊김 까닭이 CHECK 를 지났다';
  exception when check_violation then null;
  end;

  -- ⑧ 정리 기준 greatest(마지막으로 보낸 날, 연결한 날)(최종 검토 daily-4)
  --   c — 오래전에 보냈고(100일) 오늘 다시 연결(kakao_memo_link 가 connected_at 을 새로 한다 · sent_on 은 그대로) → 남는다
  update public.kakao_memo_links set sent_on = today - 100, connected_at = now() - interval '100 days' where user_id = c;
  if public.kakao_memo_link(c, base + 21, 'enc-c8', 'iv-c8', 1::smallint) <> 'ok' then raise exception '⑧ c 다시 연결이 ok 가 아니다'; end if;
  select * into x from public.kakao_memo_links where user_id = c;
  if x.sent_on is distinct from today - 100 or x.connected_at <> now() or x.broken_at is not null then
    raise exception '⑧ 다시 연결 — sent_on 그대로 · connected_at 새로 · 끊김 비움이어야'; end if;
  --   f — 보낸 날 · 연결한 날 모두 61일 전 → 지운다 · g — 보낸 지 61일 · 연결한 지 59일 → 남긴다
  update public.kakao_memo_links set sent_on = today - 61, connected_at = now() - interval '61 days' where user_id = f;
  update public.kakao_memo_links set sent_on = today - 61, connected_at = now() - interval '59 days' where user_id = g;
  perform public.kakao_memo_cleanup(today);
  if not exists (select 1 from public.kakao_memo_links where user_id = c) then raise exception '⑧ 오래된 sent_on 에 오늘 다시 연결한 줄이 지워졌다'; end if;
  if not exists (select 1 from public.kakao_memo_links where user_id = g) then raise exception '⑧ 연결한 지 59일인 줄이 지워졌다'; end if;
  if exists (select 1 from public.kakao_memo_links where user_id = f) then raise exception '⑧ 보낸 날 · 연결한 날 모두 61일 지난 줄이 남았다'; end if;

  -- ⑤ 계정을 지우면 줄도 지워진다
  delete from public.users where id = b;
  if exists (select 1 from public.kakao_memo_links where user_id = b) then raise exception '⑤ 계정을 지웠는데 줄이 남았다(cascade)'; end if;
end $check$;
rollback;
select '통과 — kakao_memo_rules' as result;
