-- 💬 카톡으로 묵상 받기(2026-12-24) — 표 하나 · 함수 셋(잡기 · 연결 · 정리)
--   설계 docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md 「데이터」 · 계획 docs/superpowers/plans/2026-12-24-kakao-memo-daily-meditation.md T1
--
-- ■ 무엇
--   성도님이 앱에서 「카톡으로 매일 받기」를 켜면 카카오 refresh token 을 **암호문으로** 한 줄 둔다(kakao_memo_links · 한 사람 한 줄).
--   매일 KST 05:00 · 05:20 크론(kakao_memo_cron.sql · 운영 전용)이 api 의 internalKakaoMemoDaily 를 부르고, api 가 kakao_memo_claim 으로
--   20명씩 잡아 「나에게 보내기」로 오늘의 묵상 카드를 보낸다. api(service role · kakao-memo.ts)만 읽고 쓴다.
--   토큰을 푸는 키는 DB 에 없다(api 시크릿 KAKAO_MEMO_ENC_KEY) — 이 표만 새어도 토큰은 쓸 수 없다.
--
-- ■ 숫자 — 잡기 풀림 10분(함수가 죽어도 05:20 회차가 다시 잡는다) · 정리: 끊김 7일 · 보내기 없이 60일(개인정보 안내 「61일 안에 지움」 — 「두 달」은 2월이 끼면 59~60일이라 쓰지 않는다)
--   날짜(p_day · p_today · sent_on)는 **한국 날짜(KST)** — api 가 만들어 넘긴다(DB 의 current_date 는 UTC 라 새벽 5시가 전날로 밀린다).
--
-- ■ 실행 순서(개발 먼저 → 운영 · 운영은 계획 T24) — 여러 번 돌려도 안전하다(if not exists · create or replace)
--   1) 이 파일(T20c 고친 판부터 kakao_memo_links.guardian_ok_at 칸 · kakao_memo_link 여섯째 인자 — 이미 넣은 DB 도 다시 돌리면 붙는다)
--   2) supabase/member_merge.sql 을 **다시**(쓰기 연결 트리거가 이 표에 붙는다 · 합치기 본체 · 허용 목록 둘 · 기록 수 — 계획 T2)
--   3) 개발에서만: supabase/tests/kakao_memo_rules.dev.sql · supabase/tests/member_merge_kakao.dev.sql (BEGIN … ROLLBACK)
--   새 표에 새 액션만 얹으므로 운영도 **표가 먼저**(빈 표는 아무도 안 읽는다 · 표가 없을 때 api 는 off · closed 로 조용히 삼킨다).
--
-- ■ 지킬 것
--   · RLS + public · anon · authenticated revoke · **TO authenticated 금지**(운영 카카오 로그인 — authenticated = 카카오 계정만 있으면 누구나) · 정책 · 뷰 없음.
--   · 함수 셋은 security invoker + set search_path = public + revoke(public 까지 — Postgres 함수는 기본으로 PUBLIC 에 EXECUTE) — service_role 만 부른다.
--   · users 에 칸을 더하지 않는다(login 응답이 users 줄을 통째로 앱에 돌려준다).
--   · 크론의 쓰기는 api 가 늘 「비교 후 바꾸기」(update … where user_id = ? and token_iv = ?) — 넣기(insert · on conflict)는 kakao_memo_link 하나뿐.
--   · kakao_id(카카오 회원번호)는 어떤 응답에도 싣지 않는다 — 「한 카카오는 한 계정에만」 맞대기에만 쓴다(교회 어드민 auth.identities 와도 맞대지 않는다).
--   · 끄기 = 줄을 정말 지운다(deleted_at 없음) + api 가 카카오 talk_message 동의 철회. ⚠️ 카카오 연결 끊기(unlink)는 어디서도 부르지 않는다.
--
-- ■ 되돌리는 법(개발 · 아무도 안 쓸 때만):
--   drop function public.kakao_memo_claim(date, int, boolean, uuid[]), public.kakao_memo_link(uuid, bigint, text, text, smallint, timestamptz), public.kakao_memo_cleanup(date);
--   drop table public.kakao_memo_links;
begin;
set local lock_timeout = '5s';

-- ── 표 — 한 사람 한 줄 ──────────────────────────────────────
create table if not exists public.kakao_memo_links (
  user_id       uuid primary key references public.users(id) on delete cascade,   -- 계정을 지우면 함께 지워진다
  kakao_id      bigint not null unique,                 -- 카카오 회원번호(앱 1639122 「성경말씀 암송 (고척교회)」 기준 · 개발 · 운영이 같은 앱이라 번호도 같다) · 한 카카오는 한 계정에만
  token_enc     text not null,                          -- refresh token AES-GCM 암호문(base64)
  token_iv      text not null,                          -- 그 IV(base64 · 12바이트) — 크론의 「비교 후 바꾸기」 열쇠
  key_ver       smallint not null default 1,            -- 암호화 키 판(api 시크릿 KAKAO_MEMO_KEY_VER)
  connected_at  timestamptz not null default now(),     -- 연결(다시 연결 포함)한 때 — api 가 이보다 앞서 만든 state 를 거절한다
  last_ok_at    timestamptz not null default now(),     -- 마지막 토큰 갱신 성공(진단용 — 정리 기준은 greatest(sent_on, 연결한 날) · 합치기도 보지 않는다)
  claimed_at    timestamptz,                            -- 회차가 잡은 때 — 10분 지나면 다시 잡을 수 있다
  sent_on       date,                                   -- 마지막으로 보낸 날(KST)
  broken_at     timestamptz,                            -- 카카오 쪽 끊김을 안 때 — 앱이 「다시 연결」 · 7일 뒤 줄째 지움
  broken_reason text check (broken_reason in ('token', 'scope', 'not-talk-user', 'decrypt')),   -- 짧은 코드만(api kmClassifyRefresh · kmClassifySend 의 person 이유 · decrypt = 그 줄만 풀 수 없음 · kmDaily)
  updated_at    timestamptz not null default now()
);
alter table public.kakao_memo_links enable row level security;
revoke all on public.kakao_memo_links from public, anon, authenticated;
grant all on public.kakao_memo_links to service_role;

-- 카톡 묵상 보호자 확인 판에서 받은 확인 시각(T20c 고친 판 · 12-24 · 어린 부서만) — users.guardian_ok_at(앱 전체 보호자 확인 · 처음 한 번)과 따로 둔다.
--   친구 원칙 「새 시스템은 기존 표를 읽기만」 — api 는 users 를 고치지 않고, 다시 받은 확인은 kakao_memo_link(p_guardian)로 이 칸에만 적는다.
--   api 판정 = users.guardian_ok_at · 이 칸 · state 의 g 가운데 가장 늦은 것이 KM_GUARDIAN_SINCE 뒤인가. 끄기(줄 삭제)면 이 확인도 함께 지워진다.
--   표가 이미 있는 DB(개발)에도 붙도록 create table 이 아니라 칸 더하기로 둔다(여러 번 돌려도 안전).
alter table public.kakao_memo_links add column if not exists guardian_ok_at timestamptz;

-- 끊김 까닭 'decrypt'(최종 검토 고침 A · 12-24) — 같은 판(key_ver)의 다른 줄은 더 많이 풀리는데 그 줄만 풀 수 없을 때(합치기 경합 · 그 줄만 깨짐) 매일 회차가 그 줄만 끊김으로 적는다(그분은 다시 연결).
--   키 · 판 · PREV 를 잘못 넣어 한 판이 통째로 안 풀리면 끊지 않고 건너뛰기만 한다(api kmDaily 끝의 차단기 · system:decrypt · undec:N · 토큰 그대로).
--   표가 이미 있는 DB(개발)에도 붙도록 CHECK 를 지우고 다시 단다(여러 번 돌려도 안전 · 이름은 Postgres 가 칸 CHECK 에 붙이는 기본 이름).
--   허용 목록은 세 곳 — 이 CHECK · api(kakao-memo.ts 의 person 이유 · reason: "decrypt") · 화면은 까닭을 보이지 않는다(kmStatus 는 on · off · broken 만).
alter table public.kakao_memo_links drop constraint if exists kakao_memo_links_broken_reason_check;
alter table public.kakao_memo_links add constraint kakao_memo_links_broken_reason_check check (broken_reason in ('token', 'scope', 'not-talk-user', 'decrypt'));

-- ── 잡기 — 이번 회차에 보낼 분을 p_limit 명 잡는다 ─────────────────
--   끊기지 않았고 · 오늘(p_day) 아직 안 보냈고 · 아무도 안 잡았거나 잡은 지 10분이 지난 줄.
--   p_all = true 면 모두(문 "on") · 아니면 p_only 명단 안만(문 "test" — 🧪 시험 참여자).
--   ⚠️ p_all 이 false · null 에 빈 · null p_only 는 「아무도 없음」 — null 로 「모두」를 뜻하지 않는다(시험 명단이 비었을 때 모두에게 가는 실수를 막는다).
--   for update skip locked — 05:00 회차가 늦어져 05:20 회차와 겹쳐도 같은 줄을 둘이 잡지 않는다.
--   uuid[] 로 돌려준다(표로 돌려주면 PostgREST 가 1,000줄에서 자른다 — edu 선례).
create or replace function public.kakao_memo_claim(p_day date, p_limit int, p_all boolean, p_only uuid[])
returns uuid[] language plpgsql security invoker set search_path = public as $$
declare ids uuid[];
begin
  if p_day is null or coalesce(p_limit, 0) <= 0 then return '{}'::uuid[]; end if;
  with picked as (
    select k.user_id from kakao_memo_links k
     where k.broken_at is null
       and k.sent_on is distinct from p_day
       and (k.claimed_at is null or k.claimed_at < now() - interval '10 minutes')
       and (p_all is true or k.user_id = any(coalesce(p_only, '{}'::uuid[])))
     order by k.connected_at, k.user_id
     limit p_limit
     for update skip locked
  ), took as (
    update kakao_memo_links k set claimed_at = now()
      from picked where k.user_id = picked.user_id
    returning k.user_id
  )
  select coalesce(array_agg(took.user_id), '{}'::uuid[]) into ids from took;
  return ids;
end;
$$;

-- ── 연결 — 이 계정 줄을 넣거나 덮어쓴다(api kmFinish 가 토큰을 받은 뒤 한 번) ─────────
--   그 카카오가 **다른 계정** 줄에 있으면 'linked-elsewhere' 를 돌려주고 아무것도 바꾸지 않는다(동시에 둘이 넣어 unique 에 걸려도 같은 답).
--   단 그 다른 계정 줄이 **끊김(broken_at 있음)** 이면 그 줄을 지우고 새 연결을 받는다(최종 검토 server-4) — 그 줄은 이미 받지 않고 있으니
--   「이미 다른 이름으로 받고 있어요」가 사실이 아니다(끊긴 줄의 토큰은 쓸 수 없다 · 철회는 하지 않는다 · 7일 뒤 정리를 앞당길 뿐).
--   kakao_id 는 unique 라 그런 줄은 많아야 하나 · unique_violation 으로 빠지면 지운 것도 되돌아간다(예외 블록 = 하위 트랜잭션).
--   줄이 있으면(다시 연결) 토큰 · 카카오 · 키 판을 바꾸고 connected_at · last_ok_at · updated_at = now() · 잡기 · 끊김은 비운다.
--   ⚠️ sent_on 은 **늘 그대로**(카카오가 바뀌어도) — 그날 이미 받은 분이 다시 연결해도 같은 날 두 통이 가지 않는다(「한 계정 하루 한 통」).
--   connected_at 을 새로 하는 것은 state 되쓰기 막기(api 가 iat < connected_at 인 state 를 거절)가 기댄다.
--   p_guardian(T20c 고친 판) — 카톡 보호자 확인 판에서 받은 확인 시각(api state 의 g · 없으면 null). 새 줄은 그 값 · 있는 줄은 greatest(줄 값, p_guardian)
--   (greatest 는 null 을 건너뛴다 — 다시 받기 없이 다시 연결해도 줄의 확인이 지워지지 않는다).
--   ⚠️ 인자가 다섯 → 여섯으로 바뀌었다 — create or replace 는 겹치기 꼴을 하나 더 만들므로 옛 다섯 인자 꼴을 먼저 지운다(없으면 아무 일 없음).
drop function if exists public.kakao_memo_link(uuid, bigint, text, text, smallint);
create or replace function public.kakao_memo_link(p_user uuid, p_kakao_id bigint, p_enc text, p_iv text, p_ver smallint, p_guardian timestamptz default null)
returns text language plpgsql security invoker set search_path = public as $$
begin
  delete from kakao_memo_links where kakao_id = p_kakao_id and user_id <> p_user and broken_at is not null;
  if exists (select 1 from kakao_memo_links where kakao_id = p_kakao_id and user_id <> p_user) then
    return 'linked-elsewhere';
  end if;
  insert into kakao_memo_links(user_id, kakao_id, token_enc, token_iv, key_ver, guardian_ok_at)
    values (p_user, p_kakao_id, p_enc, p_iv, p_ver, p_guardian)
  on conflict (user_id) do update set
    kakao_id = excluded.kakao_id,
    token_enc = excluded.token_enc,
    token_iv = excluded.token_iv,
    key_ver = excluded.key_ver,
    guardian_ok_at = greatest(kakao_memo_links.guardian_ok_at, excluded.guardian_ok_at),
    connected_at = now(),
    last_ok_at = now(),
    updated_at = now(),
    claimed_at = null,
    broken_at = null,
    broken_reason = null;
  return 'ok';
exception when unique_violation then
  return 'linked-elsewhere';
end;
$$;

-- ── 정리 — 회차 첫머리에 늘(문 · 명단 · 묵상 준비와 상관없이) ─────────
--   끊긴 지 7일 지난 줄 · 60일 동안 한 번도 보내지 못한 줄을 지우고 지운 수를 돌려준다.
--   60일은 greatest(마지막으로 보낸 날, 연결한 날의 KST 날짜)부터 센다(최종 검토 daily-4) — 다시 연결하면 connected_at 이 새로 되므로(kakao_memo_link)
--   옛 sent_on 때문에 새 연결이 며칠 만에 지워지지 않는다(한 번도 못 보낸 줄은 sent_on 이 null — greatest 가 건너뛴다).
--   connected_at 은 새 동의(다시 연결)가 있어야만 바뀌므로 「카카오에서 동의를 거두면 61일 안에 지움」은 그대로 참이다.
--   기준이 토큰 갱신(last_ok_at)이 아니라 **보내기 성공(sent_on)** 이다 — 성도님이 카카오에서 동의를 거둔 뒤 보내기가 예상 밖 코드로
--   실패해도 갱신은 계속 될 수 있어, 갱신 기준이면 줄이 남는다 → 개인정보 안내의 「61일 안에 지움」(마지막으로 보낸 날 · 연결한 날 가운데 늦은 날 D → D+61 새벽)이 결과 코드와 상관없이 참.
--   (문을 60일 넘게 닫거나 🧪 명단에서 빠진 분도 지워진다 — 다시 열면 다시 연결하면 된다 · 의도한 것)
--   SQL 안이라 카카오를 부르지 않는다 — 카카오에 남은 talk_message 동의는 토큰이 없어 쓸 수 없다.
create or replace function public.kakao_memo_cleanup(p_today date)
returns int language plpgsql security invoker set search_path = public as $$
declare n int;
begin
  if p_today is null then return 0; end if;
  delete from kakao_memo_links
   where broken_at < now() - interval '7 days'
      or greatest(sent_on, (connected_at at time zone 'Asia/Seoul')::date) < p_today - 60;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- ── 권한 — service_role 만 ─────────────────────────────────────
revoke all on function public.kakao_memo_claim(date, int, boolean, uuid[]) from public, anon, authenticated;
revoke all on function public.kakao_memo_link(uuid, bigint, text, text, smallint, timestamptz) from public, anon, authenticated;
revoke all on function public.kakao_memo_cleanup(date) from public, anon, authenticated;
grant execute on function public.kakao_memo_claim(date, int, boolean, uuid[]) to service_role;
grant execute on function public.kakao_memo_link(uuid, bigint, text, text, smallint, timestamptz) to service_role;
grant execute on function public.kakao_memo_cleanup(date) to service_role;
commit;
