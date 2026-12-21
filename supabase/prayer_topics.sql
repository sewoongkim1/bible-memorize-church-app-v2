-- 📿 나의 기도제목 2027(2026-12-21 · 2026-12-22 고침) — 표 셋(기도제목 · 기도한 날 · 기도문) · 함수 넷(개수 제한 트리거 · 목록 · 기도문 횟수 둘)
--   설계 docs/superpowers/specs/2026-12-21-prayer-topics-2027-design.md(끝의 「2026-12-22 고침」) · 계획 docs/superpowers/plans/2026-12-21-prayer-topics-2027.md
--
-- ■ 무엇
--   성도님이 본인의 기도제목을 적고(prayer_topics · 분류 여섯 · 3줄 · 100자) 날마다 「오늘 기도했어요」를 남긴다(prayer_checkins).
--   「기도문 작성」 — 적어 둔 기도제목으로 AI 가 쓴 기도문을 성도 한 분에 하나(마지막 것) 저장한다(prayer_texts · 하루 3번 — 아래 prayer_text_claim).
--   ⚠️ 기도한 날은 **기도제목마다가 아니라 하루 한 줄**(기본키 (user_id, day) — 2026-12-22 친구 「기도제목별로 하지 말고 하루 하나 전체로」).
--      그래서 기도제목을 지워도 기도한 날은 남는다(개인정보 안내 세 자리가 그렇게 말한다 — tests/pt-privacy.test.cjs).
--   본인만 본다 — 교회 어드민 · 목자 화면 · 다른 성도님 어느 쪽에도 내보내지 않는다. api(service role)만 읽고 쓴다(pray-topics.ts 의 ptAction).
--   날짜(day · answered_at · 입력한 날)는 **한국 날짜(KST)** — api 가 만들어 넘긴다(DB 의 current_date 는 UTC 라 밤에 하루가 밀린다).
--   한 주는 **주일(일요일)부터 토요일까지** — prayer_list 의 daily.week 는 오늘이 든 그 주의 일곱 칸(맨 앞 = 주일).
--
-- ■ 숫자 — 활성(기도 중) 20 · 전체 300 은 **여기서** 지킨다(트리거). pray-topics.ts 의 PT_LIMITS 는 같은 숫자를 말과 입력 검사에만 쓴다(tests/pt-api.test.cjs 가 맞댄다).
--   제목은 1~100자(줄바꿈 가능 — 3줄 칸) · 분류는 여섯 코드(me · church · family · friend · work · etc — 화면 PT_CATS · 서버 PT_CATEGORIES 와 같다).
--
-- ■ 실행 순서(개발 먼저 → 운영) — 여러 번 돌려도 안전하다(if not exists · create or replace · drop … if exists)
--   1) 이 파일 — 옛 판(기도한 날이 기도제목마다 prayer_days)에서 올라오면 줄을 (성도, 날짜)로 합쳐 prayer_checkins 에 옮기고 prayer_days 를 지운다
--   2) supabase/member_merge.sql 을 **다시**(쓰기 연결 트리거가 두 표에 붙는다 · 합치기 본체 · 허용 목록 · 기록 수에 두 표가 들어 있다)
--      ⚠️ 1) 과 2) 를 **연달아** — 옛 합치기 함수는 prayer_checkins 를 모른다(그 기록이 있는 계정의 합치기가 merge-unsupported-records 로 멈춘다 · 기록은 안 잃는다)
--   3) 개발에서만: supabase/tests/prayer_rules.dev.sql · supabase/tests/member_merge_prayer.dev.sql (BEGIN … ROLLBACK)
--   ⚠️ 이 파일을 올린 **뒤 · 새 api 함수를 올리기 전**에는 옛 api 가 prayer_list 를 못 읽는다(돌려주는 꼴이 바뀌었다) — 연달아 올린다(문이 "test" 인 동안은 시험 참여자만 겪는다).
--
-- ■ 지킬 것
--   · 표마다 RLS + public · anon · authenticated revoke · **TO authenticated 금지**(운영 카카오 로그인 — authenticated = 누구나) · 정책 없음.
--   · 함수는 security invoker(기본) + set search_path = public + execute revoke — service_role 만 부른다.
--   · prayer_list 의 jsonb 에 user_id 를 싣지 않는다.
--   · 지우면 정말 지운다(deleted_at 없음) — 개인정보 안내의 「지우면 지워진다」가 사실이어야 한다.
--   · 잠금: pg_advisory_xact_lock(7240930, hashtext(user_id)) — 같은 분의 두 기기가 동시에 20번째를 넣어도 21개가 되지 않게(7240910~7240920 은 합치기 · 릴레이가 쓴다).
--     7240931 = 기도문 하루 3번(prayer_text_claim) — 두 기기가 동시에 눌러도 4번째가 AI 를 부르지 못하게.
--
-- ■ 되돌리는 법(개발 · 아무도 안 쓸 때만): drop table public.prayer_texts, public.prayer_checkins, public.prayer_topics;
--   drop function public.prayer_list(uuid, date), public.prayer_topics_limit(), public.prayer_text_claim(uuid, date), public.prayer_text_release(uuid, date);
--   (표를 먼저 지운다 — 함수를 먼저 지우면 트리거가 기대고 있어 2BP01 로 멈춘다)
begin;
set local lock_timeout = '5s';

-- ── 표 ──────────────────────────────────────────────────────
--   제목 · 분류의 검사는 아래에서 **이름을 붙여** 따로 건다 — 이미 있는 표(옛 판)도 같은 규칙이 되게(create table if not exists 는 있는 표를 안 고친다).
create table if not exists public.prayer_topics (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.users(id) on delete cascade,
  title       text not null,
  category    text not null default 'me',                -- 분류 — me 나의 기도 · church 교회 · family 가족 · friend 친구 · work 직장/학교 · etc 기타
  note        text not null default '' check (char_length(note) <= 500),
  status      text not null default 'praying' check (status in ('praying', 'answered')),
  answered_at date,                                      -- 응답받은 날(KST) — status 가 answered 일 때만
  answer_note text not null default '' check (char_length(answer_note) <= 300),
  created_at  timestamptz not null default now(),        -- 입력한 날 — 화면에는 KST 날짜(prayer_list 의 createdAt)로 보인다
  updated_at  timestamptz not null default now(),
  check ((status = 'answered') = (answered_at is not null))
);
alter table public.prayer_topics add column if not exists category text not null default 'me';
alter table public.prayer_topics drop constraint if exists prayer_topics_title_check;   -- 옛 판의 이름 없는 검사(1~60자 · 줄바꿈 없음)
alter table public.prayer_topics drop constraint if exists prayer_topics_title_len;
alter table public.prayer_topics add constraint prayer_topics_title_len check (char_length(title) between 1 and 100);
alter table public.prayer_topics drop constraint if exists prayer_topics_category_chk;
alter table public.prayer_topics add constraint prayer_topics_category_chk check (category in ('me', 'church', 'mission', 'family', 'friend', 'work', 'etc'));
alter table public.prayer_topics enable row level security;
revoke all on public.prayer_topics from public, anon, authenticated;
grant all on public.prayer_topics to service_role;
create index if not exists prayer_topics_user on public.prayer_topics(user_id, created_at desc);

-- 기도한 날 — **성도 한 분에 하루 한 줄**(기본키 (user_id, day) · 기도제목과 상관없이 전체로)
create table if not exists public.prayer_checkins (
  user_id    uuid not null references public.users(id) on delete cascade,
  day        date not null,                              -- 기도한 날(KST)
  note       text not null default '' check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.prayer_checkins enable row level security;
revoke all on public.prayer_checkins from public, anon, authenticated;
grant all on public.prayer_checkins to service_role;

-- 기도문(2026-12-22) — 「기도문 작성」으로 AI 가 기도제목들로 쓴 글. **성도 한 분에 한 줄**(마지막으로 만든 것만 · 새로 만들면 바뀐다).
--   body '' = 기도문 없음(아직 안 만들었거나 지운 것 — 횟수만 남은 줄). 지워도 횟수(made_day · day_count)는 안 지운다 — 지워서 하루 3번을 되살리지 못하게.
--   source_hash = 만들 때 쓴 기도제목들의 지문(pray-topics.ts ptHash) — 지금 것과 다르면 「기도제목이 바뀌었어요」(= 버튼이 켜진다).
--   made_day · day_count = 횟수를 센 한국 날짜와 그날 센 횟수(0~3). 하루가 바뀌면 처음부터.
create table if not exists public.prayer_texts (
  user_id     uuid primary key references public.users(id) on delete cascade,
  body        text not null default '' check (char_length(body) <= 4000),
  source_hash text not null default '',
  made_at     timestamptz,
  made_day    date,
  day_count   int not null default 0 check (day_count between 0 and 3)
);
alter table public.prayer_texts enable row level security;
revoke all on public.prayer_texts from public, anon, authenticated;
grant all on public.prayer_texts to service_role;

-- 옛 판(2026-12-21 · 기도제목마다 기도한 날 prayer_days)에서 올라오는 길 — 줄을 (성도, 날짜)로 합쳐 옮기고 옛 표를 지운다.
--   같은 날 여러 기도제목에 적은 한 줄 메모는 ' / ' 로 이어 200자까지. 옛 표가 없으면(새 DB · 이미 옮긴 DB) 아무것도 안 한다.
do $mig$
begin
  if to_regclass('public.prayer_days') is not null then
    insert into public.prayer_checkins (user_id, day, note, created_at)
      select d.user_id, d.day, left(coalesce(string_agg(nullif(d.note, ''), ' / ' order by d.created_at), ''), 200), min(d.created_at)
        from public.prayer_days d
        group by d.user_id, d.day
      on conflict (user_id, day) do nothing;
    drop table public.prayer_days;
  end if;
end
$mig$;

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

-- ── 기도문 하루 3번 — AI 를 부르기 **전에** 한 번을 먼저 센다(claim) · 부르다 실패하면 돌려준다(release) ──────────
--   잠금으로 한 분의 두 기기가 동시에 눌러도 3번을 넘지 않는다. 오늘이 아닌 줄은 0 부터. 넘으면 'prayer-text-day-limit'(api 가 limit-day 로).
create or replace function public.prayer_text_claim(p_user uuid, p_today date) returns int
language plpgsql set search_path = public as $$
declare r public.prayer_texts%rowtype; used int;
begin
  perform pg_advisory_xact_lock(7240931, hashtext(p_user::text));
  select * into r from public.prayer_texts where user_id = p_user;
  used := case when found and r.made_day = p_today then r.day_count else 0 end;
  if used >= 3 then raise exception 'prayer-text-day-limit'; end if;
  insert into public.prayer_texts (user_id, made_day, day_count) values (p_user, p_today, used + 1)
    on conflict (user_id) do update set made_day = p_today, day_count = used + 1;
  return used + 1;
end;
$$;
create or replace function public.prayer_text_release(p_user uuid, p_today date) returns void
language sql set search_path = public as $$
  update public.prayer_texts set day_count = greatest(day_count - 1, 0) where user_id = p_user and made_day = p_today;
$$;

-- ── 목록 — { topics: 본인의 기도제목 전부(새것 먼저), daily: 기도한 날, prayer: 기도문 } ──────────
--   p_today 는 api 가 만든 한국 날짜. 응답에 user_id 를 싣지 않는다.
--   topics 의 createdAt = 입력한 날(KST 날짜). 정렬은 새것 먼저(created_at desc) — 기도 중 · 응답받음 · 분류로 가르는 것은 화면이 한다.
--   daily.total = 기도한 날 수(전부) · daily.week = 오늘이 든 **주일~토요일** 일곱 칸(맨 앞 = 주일 · extract(dow) 0 = 일요일) ·
--   daily.todayDone · todayNote = 오늘 것. prayer = 저장된 기도문 { body · hash · madeAt(KST 날짜) · usedToday(오늘 센 횟수) } — 줄이 없으면 null
--   (「바뀌었나」는 api 가 기도제목들로 지문을 만들어 hash 와 견준다).
create or replace function public.prayer_list(p_user uuid, p_today date)
returns jsonb language sql stable set search_path = public as $$
  select jsonb_build_object(
    'topics', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id,
        'title', t.title,
        'note', t.note,
        'category', t.category,
        'status', t.status,
        'createdAt', (t.created_at at time zone 'Asia/Seoul')::date,
        'answeredAt', t.answered_at,
        'answerNote', t.answer_note
      ) order by t.created_at desc, t.id)
      from prayer_topics t where t.user_id = p_user
    ), '[]'::jsonb),
    'daily', jsonb_build_object(
      'total', (select count(*) from prayer_checkins c where c.user_id = p_user),
      'week', (select jsonb_agg(exists (select 1 from prayer_checkins c where c.user_id = p_user and c.day = p_today - extract(dow from p_today)::int + g) order by g)
                 from generate_series(0, 6) g),
      'todayDone', exists (select 1 from prayer_checkins c where c.user_id = p_user and c.day = p_today),
      'todayNote', coalesce((select c.note from prayer_checkins c where c.user_id = p_user and c.day = p_today), '')
    ),
    'prayer', (select jsonb_build_object(
        'body', x.body,
        'hash', x.source_hash,
        'madeAt', case when x.made_at is null then null else (x.made_at at time zone 'Asia/Seoul')::date end,
        'usedToday', case when x.made_day = p_today then x.day_count else 0 end
      ) from prayer_texts x where x.user_id = p_user)
  );
$$;

-- ── 권한 — service_role 만 ─────────────────────────────────────
revoke execute on function public.prayer_list(uuid, date) from public, anon, authenticated;
revoke execute on function public.prayer_topics_limit() from public, anon, authenticated;
revoke execute on function public.prayer_text_claim(uuid, date) from public, anon, authenticated;
revoke execute on function public.prayer_text_release(uuid, date) from public, anon, authenticated;
grant execute on function public.prayer_list(uuid, date) to service_role;
grant execute on function public.prayer_topics_limit() to service_role;
grant execute on function public.prayer_text_claim(uuid, date) to service_role;
grant execute on function public.prayer_text_release(uuid, date) to service_role;
commit;
