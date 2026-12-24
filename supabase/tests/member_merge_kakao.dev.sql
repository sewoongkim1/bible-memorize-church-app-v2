-- 💬 카톡 묵상 × 기록 합치기 — **개발에서만**(BEGIN … ROLLBACK). 결과에 「통과」 한 줄이 나오면 끝.
-- ⚠️ 이 저장소는 공개입니다 — 아래 이름 · 카카오 번호 · 토큰 글은 모두 가상입니다. 한글이 든 SQL 은 명령줄에 붙이지 말고 -f 로만 돌린다.
--   ⓪ kakao_memo_links 에 쓰기 연결 트리거가 붙어 있다(kakao_memo.sql 뒤에 member_merge.sql 을 다시 돌렸는가)
--   ① 원본에만 줄 → 남는 쪽으로 옮기되 끊김(token · 토큰 AAD 가 user_id 에 묶여 새 번호로는 풀리지 않는다) · 카카오 번호 · 토큰 · 보낸 날은 그대로 · 잡기에 안 잡힘 · before/after 기록 수
--   ② 둘 다 · 원본이 더 늦게 갱신됐어도 → 남는 쪽 줄을 남긴다 · 보낸 날은 둘 중 늦은 날(원본의 오늘) · 원본 줄은 없다 · 기록 수
--   ③ 둘 다 · 원본은 끊김 → 남는 쪽 줄(끊김 없음 그대로)
--   ④ 둘 다 · last_ok_at 이 같다 → 남는 쪽 줄
--   ⑤ 남는 쪽에만 줄 → 그대로
--   ⑥ 합친 뒤 옛 번호(원본)로 온 쓰기 → 남는 번호로 간다(쓰기 연결 트리거)
--   ⑦ 카톡 판 보호자 확인 guardian_ok_at(T20c 고친 판) — ① 한쪽만이면 줄째 그대로 옮겨진다 · ② 둘 다 · 남는 쪽 null → 원본 값 · ④ 둘 다 값 → 늦은 것(원본)
-- 개발 연결 확인: users 가 200명이 넘으면 운영으로 보고 멈춘다.
begin;
do $check$
declare
  tag text := upper(left(md5(random()::text || clock_timestamp()::text), 6));
  base bigint := 9000000000 + (floor(random() * 900000000))::bigint;   -- 가상 카카오 번호(개발의 진짜 연결과 겹치지 않게 큰 수)
  ids uuid[] := array[]::uuid[]; ks text[] := array[]::text[]; u uuid; k text;
  n int; r jsonb; x record;
  today date := (now() at time zone 'Asia/Seoul')::date;
begin
  select count(*) into n from public.users;
  if n > 200 then raise exception 'member_merge_kakao: users 가 %명 — 운영으로 보여 멈춥니다.', n; end if;
  if to_regclass('public.kakao_memo_links') is null then raise exception 'member_merge_kakao: kakao_memo.sql 을 먼저 돌리세요.'; end if;
  if not exists (select 1 from pg_trigger where tgrelid = 'public.kakao_memo_links'::regclass and tgname = 'redirect_merged_member_write') then
    raise exception '⓪ kakao_memo_links 에 쓰기 연결 트리거가 없습니다 — kakao_memo.sql 뒤에 member_merge.sql 을 다시 돌리세요.';
  end if;

  -- 가상 계정 열(쌍: 1→2 · 3→4 · 5→6 · 7→8 · 9→10 — 원본 → 남는 쪽)
  for i in 1..10 loop
    k := '교구|카톡합치기점검|0|||가상' || i || tag;
    insert into public.users(type, gu, mok, name, identity_key) values ('교구', '카톡합치기점검', '0', '가상' || i || tag, k) returning id into u;
    ids := ids || u; ks := ks || k;
  end loop;

  -- ① 원본에만 줄
  insert into public.kakao_memo_links(user_id, kakao_id, token_enc, token_iv, key_ver, sent_on, claimed_at, guardian_ok_at) values (ids[1], base + 1, 'enc1', 'iv1', 1, today - 1, now() - interval '1 minute', now() - interval '5 days');   -- 잡힌 채 — 옮기면 claimed_at 을 비워야
  r := public.admin_merge_members(ids[1], ids[2], ks[1], ks[2], '개발 점검 — 카톡 묵상 한쪽(되돌림)');
  if (r->>'ok')::boolean is not true then raise exception '① 합치기: %', r; end if;
  select * into x from public.kakao_memo_links where user_id = ids[2];
  if not found or x.kakao_id <> base + 1 or x.token_enc <> 'enc1' or x.token_iv <> 'iv1' or x.sent_on is distinct from today - 1 then
    raise exception '① 원본 줄이 남는 쪽으로 옮겨져야(카카오 번호 · 토큰 · 보낸 날 그대로)'; end if;
  if x.broken_at is null or x.broken_reason is distinct from 'token' or x.claimed_at is not null then
    raise exception '① 옮긴 줄은 끊김(token)이어야 — 토큰 AAD 가 user_id 에 묶여 새 번호로는 풀리지 않는다'; end if;
  if x.guardian_ok_at is distinct from now() - interval '5 days' then raise exception '⑦① 한쪽만 — 카톡 판 보호자 확인이 줄째 그대로 옮겨져야: %', x.guardian_ok_at; end if;
  if coalesce(cardinality(public.kakao_memo_claim(today, 10, false, array[ids[2]])), 0) <> 0 then
    raise exception '① 끊긴 줄이 잡기에 잡혔다(회차가 system:decrypt 로 멈춘다)'; end if;
  if exists (select 1 from public.kakao_memo_links where user_id = ids[1]) then raise exception '① 원본 번호 줄이 남았다'; end if;
  if (r->'before_counts'->'source'->>'kakao_memo_links')::int <> 1 or (r->'before_counts'->'target'->>'kakao_memo_links')::int <> 0
     or (r->'after_counts'->>'kakao_memo_links')::int <> 1 then raise exception '① 기록 수(미리보기 · before/after): %', r; end if;

  -- ② 둘 다 · 원본이 더 늦게 갱신됐어도 → 남는 쪽 줄 · 보낸 날은 늦은 날(원본의 오늘 — greatest 가 실제로 도는지 보려고 원본 쪽을 늦게)
  insert into public.kakao_memo_links(user_id, kakao_id, token_enc, token_iv, sent_on, last_ok_at, guardian_ok_at) values
    (ids[3], base + 3, 'enc3', 'iv3', today, now() - interval '1 hour', now() - interval '1 hour'),
    (ids[4], base + 4, 'enc4', 'iv4', today - 5, now() - interval '2 days', null);
  r := public.admin_merge_members(ids[3], ids[4], ks[3], ks[4], '개발 점검 — 카톡 묵상 둘 다(되돌림)');
  if (r->>'ok')::boolean is not true then raise exception '② 합치기: %', r; end if;
  if (select count(*) from public.kakao_memo_links where user_id in (ids[3], ids[4])) <> 1 then raise exception '② 한 줄만 남아야'; end if;
  select * into x from public.kakao_memo_links where user_id = ids[4];
  if not found or x.kakao_id <> base + 4 or x.token_iv <> 'iv4' or x.broken_at is not null then raise exception '② 남는 쪽 줄(끊김 없음)을 남겨야 — 원본 토큰은 옮겨도 풀리지 않는다'; end if;
  if x.sent_on is distinct from today then raise exception '② 보낸 날은 둘 중 늦은 날(오늘)이어야: %', x.sent_on; end if;
  if x.guardian_ok_at is distinct from now() - interval '1 hour' then raise exception '⑦② 남는 쪽이 null 이면 원본의 카톡 판 보호자 확인을 받아야(greatest): %', x.guardian_ok_at; end if;
  if exists (select 1 from public.kakao_memo_links where kakao_id = base + 3) then raise exception '② 원본 줄이 남았다'; end if;
  if (r->'before_counts'->'source'->>'kakao_memo_links')::int <> 1 or (r->'before_counts'->'target'->>'kakao_memo_links')::int <> 1
     or (r->'after_counts'->>'kakao_memo_links')::int <> 1 then raise exception '② 기록 수: %', r; end if;

  -- ③ 둘 다 · 원본이 더 늦지만 끊김 → 남는 쪽 줄
  insert into public.kakao_memo_links(user_id, kakao_id, token_enc, token_iv, last_ok_at, broken_at, broken_reason) values
    (ids[5], base + 5, 'enc5', 'iv5', now(), now() - interval '1 day', 'token');
  insert into public.kakao_memo_links(user_id, kakao_id, token_enc, token_iv, last_ok_at) values
    (ids[6], base + 6, 'enc6', 'iv6', now() - interval '3 days');
  r := public.admin_merge_members(ids[5], ids[6], ks[5], ks[6], '개발 점검 — 카톡 묵상 끊긴 원본(되돌림)');
  if (r->>'ok')::boolean is not true then raise exception '③ 합치기: %', r; end if;
  select * into x from public.kakao_memo_links where user_id = ids[6];
  if not found or x.kakao_id <> base + 6 or x.broken_at is not null then raise exception '③ 끊긴 원본 대신 남는 쪽 줄을 남겨야'; end if;
  if exists (select 1 from public.kakao_memo_links where kakao_id = base + 5) then raise exception '③ 끊긴 원본 줄이 남았다'; end if;

  -- ④ 둘 다 · 끊김 없음 · last_ok_at 이 같다(둘 다 now()) → 남는 쪽 줄
  insert into public.kakao_memo_links(user_id, kakao_id, token_enc, token_iv, guardian_ok_at) values
    (ids[7], base + 7, 'enc7', 'iv7', now() - interval '1 hour'),
    (ids[8], base + 8, 'enc8', 'iv8', now() - interval '2 days');
  r := public.admin_merge_members(ids[7], ids[8], ks[7], ks[8], '개발 점검 — 카톡 묵상 같은 때(되돌림)');
  if (r->>'ok')::boolean is not true then raise exception '④ 합치기: %', r; end if;
  if (select kakao_id from public.kakao_memo_links where user_id = ids[8]) is distinct from base + 8 then raise exception '④ 둘 다면 남는 쪽 줄을 남겨야'; end if;
  if exists (select 1 from public.kakao_memo_links where kakao_id = base + 7) then raise exception '④ 원본 줄이 남았다'; end if;
  if (select guardian_ok_at from public.kakao_memo_links where user_id = ids[8]) is distinct from now() - interval '1 hour' then
    raise exception '⑦④ 둘 다 값이면 카톡 판 보호자 확인은 늦은 것(원본)이어야'; end if;

  -- ⑤ 남는 쪽에만 줄 → 그대로
  insert into public.kakao_memo_links(user_id, kakao_id, token_enc, token_iv, sent_on) values (ids[10], base + 10, 'enc10', 'iv10', today - 3);
  r := public.admin_merge_members(ids[9], ids[10], ks[9], ks[10], '개발 점검 — 카톡 묵상 남는 쪽만(되돌림)');
  if (r->>'ok')::boolean is not true then raise exception '⑤ 합치기: %', r; end if;
  select * into x from public.kakao_memo_links where user_id = ids[10];
  if not found or x.kakao_id <> base + 10 or x.token_iv <> 'iv10' or x.sent_on is distinct from today - 3 then raise exception '⑤ 남는 쪽 줄이 그대로여야'; end if;

  -- ⑥ 합친 뒤 옛 번호(ids[9])로 온 쓰기 → 남는 번호(ids[10])로 (트리거가 없으면 지운 계정을 가리켜 FK 오류로 멈춘다)
  delete from public.kakao_memo_links where user_id = ids[10];
  insert into public.kakao_memo_links(user_id, kakao_id, token_enc, token_iv) values (ids[9], base + 99, 'enc99', 'iv99');
  if not exists (select 1 from public.kakao_memo_links where user_id = ids[10] and kakao_id = base + 99) then
    raise exception '⑥ 옛 번호로 온 쓰기가 남는 번호로 가지 않았다'; end if;
end $check$;
rollback;
select '통과 — member_merge_kakao' as result;
