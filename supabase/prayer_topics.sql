-- 📿 나의 기도제목 2027(2026-12-21) — 표 둘 · 함수 둘(개수 제한 트리거 · 목록)
--   설계 docs/superpowers/specs/2026-12-21-prayer-topics-2027-design.md · 계획 docs/superpowers/plans/2026-12-21-prayer-topics-2027.md
--
-- ■ 무엇
--   성도님이 본인의 기도제목을 적고(prayer_topics) 날마다 「오늘 기도했어요」를 남긴다(prayer_days · 하루 한 줄).
--   본인만 본다 — 교회 어드민 · 목자 화면 · 다른 성도님 어느 쪽에도 내보내지 않는다. api(service role)만 읽고 쓴다(pray-topics.ts 의 ptAction).
--   날짜(day · answered_at)는 **한국 날짜(KST)** — api 가 만들어 넘긴다(DB 의 current_date 는 UTC 라 밤에 하루가 밀린다).
--
-- ■ 숫자 — 활성(기도 중) 20 · 전체 300 은 **여기서** 지킨다(트리거). pray-topics.ts 의 PT_LIMITS 는 같은 숫자를 말과 입력 검사에만 쓴다(tests/pt-api.test.cjs 가 맞댄다).
--
-- ■ 실행 순서(개발 먼저 → 운영) — 여러 번 돌려도 안전하다(if not exists · create or replace · drop trigger if exists)
--   1) 이 파일
--   2) supabase/member_merge.sql 을 **다시**(쓰기 연결 트리거가 두 표에 붙는다 · 합치기 본체 · 허용 목록 · 기록 수에 두 표가 들어 있다)
--   3) 개발에서만: supabase/tests/prayer_rules.dev.sql · supabase/tests/member_merge_prayer.dev.sql (BEGIN … ROLLBACK)
--   새 표에 새 액션만 얹으므로 **표가 먼저**(빈 표는 아무도 안 읽는다 — 스킬 sql-migrate ⑦).
--
-- ■ 지킬 것
--   · 표마다 RLS + public · anon · authenticated revoke · **TO authenticated 금지**(운영 카카오 로그인 — authenticated = 누구나) · 정책 없음.
--   · 함수는 security invoker(기본) + set search_path = public + execute revoke — service_role 만 부른다.
--   · prayer_list 의 jsonb 에 user_id 를 싣지 않는다.
--   · 지우면 정말 지운다(deleted_at 없음) — 개인정보 안내의 「지우면 지워진다」가 사실이어야 한다. prayer_days 는 기도제목을 지우면 cascade.
--   · 잠금: pg_advisory_xact_lock(7240930, hashtext(user_id)) — 같은 분의 두 기기가 동시에 20번째를 넣어도 21개가 되지 않게(7240910~7240920 은 합치기 · 릴레이가 쓴다).
--
-- ■ 되돌리는 법(개발 · 아무도 안 쓸 때만): drop table public.prayer_days, public.prayer_topics; drop function public.prayer_list(uuid, date), public.prayer_topics_limit();
--   (표를 먼저 지운다 — 함수를 먼저 지우면 트리거가 기대고 있어 2BP01 로 멈춘다)
begin;
set local lock_timeout = '5s';

-- ── 표 ──────────────────────────────────────────────────────
create table if not exists public.prayer_topics (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.users(id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 60 and position(chr(10) in title) = 0),
  note        text not null default '' check (char_length(note) <= 500),
  status      text not null default 'praying' check (status in ('praying', 'answered')),
  answered_at date,                                      -- 응답받은 날(KST) — status 가 answered 일 때만
  answer_note text not null default '' check (char_length(answer_note) <= 300),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check ((status = 'answered') = (answered_at is not null))
);
alter table public.prayer_topics enable row level security;
revoke all on public.prayer_topics from public, anon, authenticated;
grant all on public.prayer_topics to service_role;
create index if not exists prayer_topics_user on public.prayer_topics(user_id, created_at desc);

-- 기도한 날 — 기도제목마다 하루 한 줄(기본키 (topic_id, day)). user_id 는 기도제목의 주인과 같다(api 가 주인을 확인한 뒤 넣는다)
create table if not exists public.prayer_days (
  topic_id   uuid not null references public.prayer_topics(id) on delete cascade,
  user_id    uuid not null references public.users(id) on delete cascade,
  day        date not null,                              -- 기도한 날(KST)
  note       text not null default '' check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  primary key (topic_id, day)
);
alter table public.prayer_days enable row level security;
revoke all on public.prayer_days from public, anon, authenticated;
grant all on public.prayer_days to service_role;
create index if not exists prayer_days_user_day on public.prayer_days(user_id, day);

-- ── 개수 제한 — 활성(기도 중) 20 · 전체 300 ─────────────────
--   넣을 때 · status 를 바꿀 때만 센다. 제목 · 메모 고치기와 계정 합치기의 user_id 옮기기는 안 건드린다(합친 계정이 20 을 넘을 수 있고 그대로 둔다).
--   트리거 이름이 trg_ 로 시작해 합치기의 redirect_merged_member_write 보다 **뒤에** 돈다(트리거는 이름 차례 — 합친 뒤 옛 번호로 온 쓰기가
--   남는 번호로 바뀐 다음에 센다). 말이 prayer-limit-total 로 시작하는 것을 api 가 먼저 가른다(pray-topics.ts ptRaised).
create or replace function public.prayer_topics_limit() returns trigger
language plpgsql set search_path = public as $$
declare n int;
begin
  perform pg_advisory_xact_lock(7240930, hashtext(new.user_id::text));
  if tg_op = 'INSERT' then
    select count(*) into n from public.prayer_topics where user_id = new.user_id;
    if n >= 300 then raise exception 'prayer-limit-total'; end if;
  end if;
  if new.status = 'praying' and (tg_op = 'INSERT' or old.status is distinct from 'praying') then
    select count(*) into n from public.prayer_topics where user_id = new.user_id and status = 'praying';
    if n >= 20 then raise exception 'prayer-limit'; end if;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_prayer_topics_limit on public.prayer_topics;
create trigger trg_prayer_topics_limit before insert or update of status on public.prayer_topics
  for each row execute function public.prayer_topics_limit();

-- ── 목록 — 본인의 기도제목 전부(새것 먼저) + 기도한 날 수 · 최근 7일 · 오늘 ──────────
--   p_today 는 api 가 만든 한국 날짜. week 는 오래된 날 → 오늘(맨 끝 = 오늘) 일곱 칸. 응답에 user_id 를 싣지 않는다.
--   정렬은 새것 먼저(created_at desc) — 기도 중 · 응답받음으로 가르는 것은 화면이 한다.
create or replace function public.prayer_list(p_user uuid, p_today date)
returns jsonb language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', t.id,
      'title', t.title,
      'note', t.note,
      'status', t.status,
      'answeredAt', t.answered_at,
      'answerNote', t.answer_note,
      'days', (select count(*) from prayer_days d where d.topic_id = t.id),
      'week', (select jsonb_agg(exists (select 1 from prayer_days d where d.topic_id = t.id and d.day = p_today - g) order by g desc)
                 from generate_series(0, 6) g),
      'todayDone', exists (select 1 from prayer_days d where d.topic_id = t.id and d.day = p_today),
      'todayNote', coalesce((select d.note from prayer_days d where d.topic_id = t.id and d.day = p_today), '')
    ) order by t.created_at desc, t.id
  ), '[]'::jsonb)
  from prayer_topics t where t.user_id = p_user;
$$;

-- ── 권한 — service_role 만 ─────────────────────────────────────
revoke execute on function public.prayer_list(uuid, date) from public, anon, authenticated;
revoke execute on function public.prayer_topics_limit() from public, anon, authenticated;
grant execute on function public.prayer_list(uuid, date) to service_role;
grant execute on function public.prayer_topics_limit() to service_role;
commit;
