-- member_profile.sql 다음. 개발 검증 후 운영에 적용한다.
-- 실제 병합은 관리자 미리보기/동일인 확인을 거친 RPC 호출에서만 수행한다.
-- ⚠️ 이 파일은 함수 넷과 쓰기 연결 트리거를 **통째로 갈아 끼운다** — 나중에 돌린 사본이 이긴다. 운영에 돌리기 전에 **origin/main 의 것과 같은지** 볼 것.
--    옛 사본(교육·봉사 당번을 모르는 판 — 오래된 가지·체크아웃)을 돌리면 그 기록이 있는 계정의 합치기가 merge-unsupported-records 로 멈춘다
--    (오류도 경보도 없다 · 2026-10-06 봉사 당번 운영 반영 때 다른 가지의 옛 사본을 보고 적는다).
--
-- ■ 실행 순서(개발 먼저 → 운영) — 여러 번 돌려도 안전하다(create or replace · 트리거는 지우고 다시 단다)
--   1) schema.sql · app_config.sql · member_profile.sql (처음 한 번)
--   2) 사용자 연관 표·칸을 만드는 SQL — users_consents.sql · board_blocks.sql · board_reports.sql ·
--      sermon_answer_reports.sql (2026-10-01) · ios_push_tokens.sql · push_evening.sql (2026-09-15·23) ·
--      교회 어드민 저장소 supabase/sql/008_ministry_history_requests.sql (2026-10-01 · 정정 신청) ·
--      edu.sql (2026-10-05 · 교육신청) · duty.sql (2026-10-06 · 봉사 당번) · relay.sql (2026-12-02 · 릴레이 성경쓰기) · prayer_topics.sql (2026-12-21 · 나의 기도제목 · 12-22 기도한 날은 하루 한 줄 prayer_checkins · 기도문 prayer_texts) · kakao_memo.sql (2026-12-24 · 카톡으로 묵상 받기) · app_menu_access.sql (2026-12-29 · 앱 메뉴 권한).
--      ⚠️ 표가 **먼저** 있어야 아래 쓰기 연결 트리거가 그 표에 붙는다. 없는 표는 건너뛴다(to_regclass) —
--      나중에 그 표를 만들면 이 파일을 **다시** 돌린다(교회 어드민이 008 표를 지웠다 다시 만들어도 마찬가지).
--   3) 이 파일 전체
--   4) **개발에서만** — 가상 성도로 합쳐 보고 전부 되돌린다(BEGIN … ROLLBACK). 운영에서는 돌리지 않는다.
--      supabase/tests/member_merge_consents.dev.sql          (가리기·신고·AI 답 알림·동의 날짜)
--      supabase/tests/member_merge_requests_devices.dev.sql  (정정 신청 · 아이폰 알림 기기 · 합친 뒤 옛 번호로 온 가리기)
--      supabase/tests/member_merge_edu.dev.sql               (교육신청 · 같은 강좌 충돌 · 취소 줄 정리와 납부·메모·출석 이어받기 · 출석 상태가 다르면 멈춤 ·
--                                                             수료번호가 있는 취소 겹침 줄은 지우지 않고 멈춤 — 2026-10-05 3단계)
--      supabase/tests/member_merge_duty.dev.sql              (봉사 당번 · 같은 자리의 두 줄은 한 줄로 · 앞날의 겹치는 자리는 멈춤 — 2026-10-06)
--      supabase/tests/member_merge_relay.dev.sql             (릴레이 성경쓰기 · 같은 모임의 두 줄은 한 줄로 · 모임지기 · 맡은 칸 · 쓴 칸 — 2026-12-02)
--      supabase/tests/member_merge_prayer.dev.sql            (나의 기도제목 · 기도한 날(같은 날은 한 줄로) · 기도문 · 합친 뒤 옛 번호로 온 쓰기 · 활성 20 을 넘긴 합치기 — 2026-12-21 · 12-22)
--      supabase/tests/member_merge_kakao.dev.sql             (카톡 묵상 연결 · 원본에만 있으면 옮기고 끊김 · 둘 다면 남는 쪽 · 보낸 날 · 카톡 판 보호자 확인은 늦은 것 · 합친 뒤 옛 번호로 온 쓰기 — 2026-12-24)
--      「통과」 줄이 나오거나 오류 없이 끝나야 한다.
--   ⚠️ 새 사용자 연관 표를 만들면 ① 합치기 본체의 옮기기 ② 두 허용 목록(FK·user_id) ③ member_merge_counts
--      ④ 쓰기 연결 트리거 — 넷을 함께 더하고 이 파일을 다시 돌린다. 빠뜨리면 그 기록이 있는 계정은
--      merge-unsupported-records 로 멈춘다(기록은 안 잃는다 — 2026-10-01 가리기·신고·AI 답 알림이 그랬고,
--      감사해 보니 아이폰 알림 기기(2026-09-15)·정정 신청(2026-10-01)도 그랬다 — 둘째 판에서 넣었다).
begin;
set local lock_timeout = '5s';   -- 표 스물한 개에 트리거를 다시 다는 DDL 이 긴 질의 뒤에 줄 서서 앱 쓰기까지 멈춰 세우지 않게 5초만 기다린다(넘으면 이 파일 전체가 되돌려진다 — 그대로 다시 돌리면 된다)
create table if not exists public.user_merges (
  source_user_id uuid primary key,
  target_user_id uuid not null references public.users(id),
  source_profile jsonb not null,
  target_profile jsonb not null,
  reason text not null,
  created_at timestamptz not null default now(),
  check (source_user_id <> target_user_id)
);
alter table public.user_merges enable row level security;
revoke all on public.user_merges from public, anon, authenticated;
grant all on public.user_merges to service_role;
create index if not exists user_merges_target on public.user_merges(target_user_id);

-- 예전 앱이 합치기 전 번호로 저장하더라도 대상 사용자에게 기록된다.
-- 합치기와 저장이 겹치면 트랜잭션 잠금을 기다린 뒤 최신 연결을 확인한다.
-- 두 사람 사이의 줄(칸 둘 — 가리기 board_blocks · 응원 rank_cheers)이 **옮긴 결과** 두 칸이 같은 사람이 되면 그 줄은 버린다
--   (return null — 넣지도 고치지도 않는다 · 오류 없음). 합치기 본체도 두 계정 사이 줄을 버리고(가리기) 자기 응원을 지운다(응원).
--   2026-10-01 검토 F2: 합치는 바로 그 순간 옛 기기가 「남는 쪽 글」을 가리면 api 는 (옛 번호, 남는 번호)를 넣고, 이 트리거가
--   (남는, 남는)으로 바꿔 CHECK board_blocks_not_self(23514)에 걸려 HTTP 500 이 났다. 이제 0줄로 끝나고 api 는 { ok:true } 를 준다
--   (api 입구가 옛 번호를 먼저 남는 번호로 바꾸므로, 평소에는 api 의 own 검사가 먼저 막는다 — 이 길은 그 사이의 경합뿐이다).
--   옮기지 않은 줄(처음부터 같은 사람)은 그대로 두어 CHECK 가 계속 지킨다.
create or replace function public.redirect_merged_member_write()
returns trigger language plpgsql security invoker set search_path = public as $$
declare col text; original text; resolved uuid; row_data jsonb := to_jsonb(new); saved_stage integer; moved boolean := false;
begin
  perform pg_advisory_xact_lock(7240910, 1);
  foreach col in array tg_argv loop
    original := row_data->>col;
    if original ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      select target_user_id into resolved from public.user_merges where source_user_id = original::uuid;
      if found then row_data := jsonb_set(row_data, array[col], to_jsonb(resolved::text)); moved := true; end if;
    end if;
  end loop;
  if moved and tg_nargs = 2 and lower(row_data->>tg_argv[0]) = lower(row_data->>tg_argv[1]) then
    return null;
  end if;
  if tg_table_name='progress' then
    select stage into saved_stage from public.progress where user_id=(row_data->>'user_id')::uuid
      and verse_no=(row_data->>'verse_no')::int and lang=row_data->>'lang';
    if found then row_data := jsonb_set(row_data, '{stage}', to_jsonb(greatest(saved_stage,(row_data->>'stage')::int))); end if;
  end if;
  new := jsonb_populate_record(new, row_data);
  return new;
end;
$$;
revoke all on function public.redirect_merged_member_write() from public, anon, authenticated;
grant execute on function public.redirect_merged_member_write() to service_role;
do $$
declare t text;
begin
  -- 2026-10-02 둘째 판 — 아이폰 알림 기기(ios_push_tokens) · 정정 신청(ministry_history_requests · 교회 어드민 008).
  --   정정 신청에도 다는 까닭: 「새 사용자 연관 표는 넷(옮기기·허용 목록·기록 수·트리거)을 함께」가 이 파일의 규칙이고,
  --   이 표엔 FK 가 없어 합친 뒤 옛 번호로 들어온 신청은 **아무 오류 없이** 사라진 계정 번호에 붙어 성도님 화면에서 안 보인다.
  --   트리거가 남는 번호로 옮긴다 — 남는 쪽에 같은 줄의 열린 신청이 이미 있으면 부분 unique 가 23505 로 막고,
  --   교회 어드민 internalHistoryRequest 가 already-open 으로 답한다(500 아님).
  foreach t in array array['progress','challenge_log','reviews','passage_progress','blessing_log','feature_log',
    'board_posts','board_replies','board_reactions','event_entries','push_subscriptions',
    'pilsa_orders','ministry_orders','event_signups','daily_activity',
    'ios_push_tokens','ministry_history_requests','edu_enrollments','duty_signups',
    'life_devices','life_pins','life_reset_requests','life_contacts','relay_members','prayer_topics','prayer_checkins','prayer_texts','app_menu_access','kakao_memo_links'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists redirect_merged_member_write on public.%I', t);
      execute format('create trigger redirect_merged_member_write before insert or update on public.%I for each row execute function public.redirect_merged_member_write(''user_id'')', t);
    end if;
  end loop;
  if to_regclass('public.rank_cheers') is not null then
    drop trigger if exists redirect_merged_member_write on public.rank_cheers;
    create trigger redirect_merged_member_write before insert or update on public.rank_cheers
      for each row execute function public.redirect_merged_member_write('from_user_id','target_user_id');
  end if;
  -- 2026-10-01 — 사용자 칸 이름이 user_id 가 아닌 표(구글 출시 심사 전): 가리기 · 게시판 신고 · AI 답 알림
  if to_regclass('public.board_blocks') is not null then
    drop trigger if exists redirect_merged_member_write on public.board_blocks;
    create trigger redirect_merged_member_write before insert or update on public.board_blocks
      for each row execute function public.redirect_merged_member_write('blocker_id','blocked_id');
  end if;
  foreach t in array array['board_reports','sermon_answer_reports'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists redirect_merged_member_write on public.%I', t);
      execute format('create trigger redirect_merged_member_write before insert or update on public.%I for each row execute function public.redirect_merged_member_write(''reporter_id'')', t);
    end if;
  end loop;
  -- ✍️ 릴레이 성경쓰기(2026-12-02) — 모임지기 칸(owner_id). 멤버 줄(relay_members)은 위 user_id 목록에 있다.
  --   ⚠️ 절 칸(relay_cells)에는 달지 않는다 — 사용자 칸이 둘(claimed_by · written_by)이라 두 칸 트리거의
  --   「옮긴 결과 두 칸이 같은 사람이면 줄을 버린다」(tg_nargs = 2 → return null)에 걸려, 맡은 분이 쓰는 평범한 쓰기가 말없이 사라진다.
  --   칸은 relay_claim · relay_write 만 쓰고, 둘 다 api 입구(Deno.serve)가 남는 번호로 바꾼 p_user 로 「맡은 사람 = p_user」를 견주므로
  --   합치는 순간 옛 번호로 온 쓰기는 taken 으로 끝난다(고아 줄이 생기지 않는다 — 다시 맡으면 된다).
  if to_regclass('public.relay_groups') is not null then
    drop trigger if exists redirect_merged_member_write on public.relay_groups;
    create trigger redirect_merged_member_write before insert or update on public.relay_groups
      for each row execute function public.redirect_merged_member_write('owner_id');
  end if;
end $$;

create or replace function public.member_merge_counts(p_id uuid)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare t text; n bigint; result jsonb := '{}';
begin
  -- ⚠️ 이 목록은 **합치기 본체가 실제로 옮기는 표**와 같아야 한다. 여기 없는 표는 미리보기
  --    (adminPreviewMemberMerge)에 아예 안 보이고 합친 뒤 before/after 에도 흔적이 안 남는다 —
  --    옮기기는 제대로 되는데 담당자 눈에는 「그런 기록이 없었다」로 보인다.
  --    2026-09-23 에 blessing_log·daily_activity·feature_log 셋이 이렇게 빠져 있었다.
  --    2026-10-02 둘째 판: ios_push_tokens(아이폰 알림 기기) · ministry_history_requests(정정 신청 — 원본 수 + 대상 수 −
  --    합친 뒤 수 = 지운 열린 신청 수. 남는 쪽에 같은 줄의 열린 신청이 있던 것만 지운다).
  foreach t in array array['challenge_log','progress','reviews','passage_progress','board_posts',
    'board_replies','event_entries','pilsa_orders','ministry_orders','event_signups','push_subscriptions',
    'blessing_log','daily_activity','feature_log','ios_push_tokens','ministry_history_requests','edu_enrollments','duty_signups',
    'life_pins','life_devices','life_reset_requests','life_contacts','relay_members','prayer_topics','prayer_checkins','prayer_texts','app_menu_access','kakao_memo_links'] loop
    if to_regclass('public.' || t) is not null then
      execute format('select count(*) from public.%I where user_id::text=$1',t) into n using p_id::text;
      result := result || jsonb_build_object(t,n);
    end if;
  end loop;
  -- 사용자 칸 이름이 다른 표(2026-10-01). 가리기는 가린 줄과 가려진 줄을 함께 센다(합치면 둘 다 옮긴다).
  if to_regclass('public.board_blocks') is not null then
    select count(*) into n from public.board_blocks where blocker_id=p_id or blocked_id=p_id;
    result := result || jsonb_build_object('board_blocks',n);
  end if;
  if to_regclass('public.board_reports') is not null then
    select count(*) into n from public.board_reports where reporter_id=p_id;
    result := result || jsonb_build_object('board_reports',n);
  end if;
  if to_regclass('public.sermon_answer_reports') is not null then
    select count(*) into n from public.sermon_answer_reports where reporter_id=p_id;
    result := result || jsonb_build_object('sermon_answer_reports',n);
  end if;
  -- ✍️ 릴레이(2026-12-02) — 모임지기인 모임 · 맡거나 쓴 칸(멤버 줄은 위 user_id 목록)
  if to_regclass('public.relay_groups') is not null then
    select count(*) into n from public.relay_groups where owner_id=p_id;
    result := result || jsonb_build_object('relay_groups',n);
  end if;
  if to_regclass('public.relay_cells') is not null then
    select count(*) into n from public.relay_cells where claimed_by=p_id or written_by=p_id;
    result := result || jsonb_build_object('relay_cells',n);
  end if;
  return result;
end;
$$;

create or replace function public.admin_preview_member_merge(p_source_id uuid, p_source_key text, p_target_key text)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare s public.users; t public.users;
begin
  select * into s from public.users where id=p_source_id;
  if not found or s.identity_key is distinct from p_source_key then
    return jsonb_build_object('ok',false,'error','member-changed');
  end if;
  select * into t from public.users where identity_key=p_target_key;
  if not found then
    select u.* into t from public.user_identity_aliases a join public.users u on u.id=a.user_id where a.identity_key=p_target_key;
  end if;
  if t.id is null or t.id=s.id then return jsonb_build_object('ok',false,'error','merge-target-missing'); end if;
  return jsonb_build_object('ok',true,'source',to_jsonb(s),'target',to_jsonb(t),
    'source_counts',public.member_merge_counts(s.id),'target_counts',public.member_merge_counts(t.id));
end;
$$;

create or replace function public.admin_merge_members(p_source_id uuid, p_target_id uuid,
  p_source_key text, p_target_key text, p_reason text)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare s public.users; t public.users; ref record; n bigint; before_counts jsonb;
begin
  if p_source_id = p_target_id or nullif(btrim(p_reason),'') is null or length(p_reason)>300 then
    return jsonb_build_object('ok',false,'error','invalid-merge');
  end if;
  perform pg_advisory_xact_lock(7240910, 1);
  select * into s from public.users where id=p_source_id for update;
  select * into t from public.users where id=p_target_id for update;
  -- 통신 오류 뒤 같은 요청을 다시 보내도 합치기는 한 번만 수행한다.
  if s.id is null and t.id is not null and exists(select 1 from public.user_merges
    where source_user_id=p_source_id and target_user_id=p_target_id) then
    return jsonb_build_object('ok',true,'merged',true,'already_merged',true,'user',to_jsonb(t));
  end if;
  if s.id is null or t.id is null or s.identity_key is distinct from p_source_key or t.identity_key is distinct from p_target_key then
    return jsonb_build_object('ok',false,'error','member-changed');
  end if;
  -- 사역/상세 이벤트 신청은 답변·연락처·관리 상태를 임의로 덮어쓸 수 없다.
  if to_regclass('public.ministry_orders') is not null then
    if exists(select 1 from public.ministry_orders a join public.ministry_orders b
      on a.year=b.year and a.team_id=b.team_id where a.user_id=s.id::text and b.user_id=t.id::text) then
      return jsonb_build_object('ok',false,'error','merge-ministry-conflict');
    end if;
  end if;
  if to_regclass('public.event_signups') is not null then
    if exists(select 1 from public.event_signups a join public.event_signups b on a.event_id=b.event_id
      where a.user_id=s.id and b.user_id=t.id) then
      return jsonb_build_object('ok',false,'error','merge-signup-conflict');
    end if;
  end if;
  if to_regclass('public.edu_enrollments') is not null then
    -- 두 계정이 같은 강좌에 **살아 있는** 신청(신청·확정·대기 · 그리고 반려 — 2026-10-05 친구 「반려 유지」: 반려는 담당자가 정한 기록이라
    --   합치면서 지우거나 덮지 않는다)을 함께 가지면 멈춘다 — 담당자가 한쪽을 정리한 뒤 합친다.
    if exists(select 1 from public.edu_enrollments a join public.edu_enrollments b on a.course_id=b.course_id
      where a.user_id=s.id and b.user_id=t.id
        and a.status in ('applied','confirmed','waitlisted','declined') and b.status in ('applied','confirmed','waitlisted','declined')) then
      return jsonb_build_object('ok',false,'error','merge-edu-conflict');
    end if;
    -- 수료(3단계 · 검토 반영 2026-10-05): 아래에서 지울 **취소 겹침 줄**(원본이 취소면 원본 줄 · 원본이 살아 있고 남는 쪽이 취소면
    --   남는 쪽 줄)에 수료번호가 있으면(수료를 취소한 뒤 신청도 취소한 줄) 지우지 않고 멈춘다 — 지우면 진위 확인의 「취소됨」 기록이 사라진다.
    --   어느 줄을 남길지는 사람이 정한다(merge-edu-conflict). 살아 있는 수료 줄은 늘 확정이라 위 검사가 이미 멈춘다(edu.sql 칸 제약).
    --   cert_no 칸은 edu.sql 3단계에서 생긴다 — 그 전 DB 에서도 합치기가 돌도록 to_jsonb(줄)->>'cert_no' 로 읽는다(칸이 없으면 null ·
    --   a.cert_no 로 적으면 이 파일만 먼저 돌린 DB 에서 **모든** 합치기가 「칸 없음」 오류로 멈춘다).
    if exists(select 1 from public.edu_enrollments a join public.edu_enrollments b on a.course_id=b.course_id
      where a.user_id=s.id and b.user_id=t.id
        and ((a.status='cancelled' and to_jsonb(a)->>'cert_no' is not null)
          or (b.status='cancelled' and a.status<>'cancelled' and to_jsonb(b)->>'cert_no' is not null))) then
      return jsonb_build_object('ok',false,'error','merge-edu-conflict');
    end if;
    -- 출석부(2단계 · 2026-10-05 · 검토 반영): 아래에서 지울 **취소 겹침 줄**(원본이 취소면 원본 줄 · 원본이 살아 있고 남는 쪽이 취소면
    --   남는 쪽 줄)의 출석은 지우기 전에 남는 줄로 옮긴다(edu_attendance 는 신청 줄을 cascade 로 따라가 조용히 사라지므로).
    --   두 줄에 **같은 회차의 서로 다른 상태**가 있으면 어느 쪽이 맞는지 모르니 멈춘다(merge-edu-attendance) — 담당자가 한쪽 칸을
    --   지운 뒤(edu_attendance_set 의 null 은 확정이 아닌 줄에도 된다) 다시 합친다. 같은 상태면 그대로 하나로 합친다.
    --   (한쪽이 취소인 짝만 본다 — 둘 다 살아 있거나 반려면 위에서 이미 merge-edu-conflict.) 쓰기 전에 검사한다(뒤 오류 반환에 쓴 것이 남지 않게).
    if to_regclass('public.edu_attendance') is not null then
      if exists(select 1 from public.edu_enrollments a join public.edu_enrollments b on a.course_id=b.course_id
        join public.edu_attendance xa on xa.enrollment_id=a.id
        join public.edu_attendance xb on xb.enrollment_id=b.id and xb.session_id=xa.session_id
        where a.user_id=s.id and b.user_id=t.id and (a.status='cancelled' or b.status='cancelled') and xa.state <> xb.state) then
        return jsonb_build_object('ok',false,'error','merge-edu-attendance');
      end if;
    end if;
  end if;
  -- 봉사 당번(duty_signups · 2026-10-06) — 두 계정이 **앞날의 같은 날 시각이 겹치는 서로 다른 자리**에 둘 다 살아 있으면 멈춘다
  --   (합치면 한 분이 겹친 두 자리에 서게 된다 — 담당자가 한쪽을 뺀 뒤 다시 합친다). 쉬는 날·쉬는 자리의 줄도 본다(다시 열면 살아나므로).
  --   같은 자리의 두 줄은 멈추지 않고 아래에서 한 줄로 정리한다(자리·사람에 한 줄 — unique(slot_id, user_id)).
  if to_regclass('public.duty_signups') is not null then
    if exists(select 1 from public.duty_signups a
        join public.duty_slots sa on sa.id=a.slot_id join public.duty_lines la on la.id=sa.line_id
        join public.duty_signups b on b.user_id=t.id and b.status='active'
        join public.duty_slots sb on sb.id=b.slot_id join public.duty_lines lb on lb.id=sb.line_id
      where a.user_id=s.id and a.status='active' and sa.id<>sb.id and sa.on_date=sb.on_date
        and sa.on_date >= (now() at time zone 'Asia/Seoul')::date
        and la.start_time < lb.end_time and lb.start_time < la.end_time) then
      return jsonb_build_object('ok',false,'error','merge-duty-conflict');
    end if;
  end if;
  -- 새 기능이 추가되어도 모르는 FK를 cascade 삭제하지 않는다. auth.users 참조는 제외.
  for ref in select c.conrelid::regclass as tbl, a.attname as col
    from pg_constraint c join pg_attribute a on a.attrelid=c.conrelid and a.attnum=any(c.conkey)
    where c.contype='f' and c.confrelid='public.users'::regclass and c.conrelid not in
      ('public.user_merges'::regclass,'public.user_identity_aliases'::regclass,'public.user_profile_changes'::regclass)
  loop
    if ref.tbl::text not in ('progress','challenge_log','reviews','passage_progress','blessing_log','feature_log',
      'push_subscriptions','board_posts','board_replies','event_signups',
      'board_blocks','board_reports','sermon_answer_reports',
      'ios_push_tokens','ministry_history_requests','edu_enrollments','duty_signups',
      'relay_groups','relay_members','relay_cells','prayer_topics','prayer_checkins','prayer_texts','app_menu_access','kakao_memo_links') then
      execute format('select count(*) from %s where %I::text=$1',ref.tbl,ref.col) into n using s.id::text;
      if n>0 then return jsonb_build_object('ok',false,'error','merge-unsupported-records'); end if;
    end if;
  end loop;
  for ref in select c.table_name as tbl,c.column_name as col
    from information_schema.columns c join information_schema.tables b
      on b.table_schema=c.table_schema and b.table_name=c.table_name
    where c.table_schema='public' and b.table_type='BASE TABLE' and c.column_name='user_id'
      and c.table_name not in ('progress','challenge_log','reviews','passage_progress','blessing_log','feature_log',
        'push_subscriptions','board_posts','board_replies','board_reactions','event_entries',
        'daily_activity','pilsa_orders','ministry_orders','event_signups','user_identity_aliases','user_profile_changes',
        'board_blocks','board_reports','sermon_answer_reports',
        'ios_push_tokens','ministry_history_requests','edu_enrollments','duty_signups',
        'life_pins','life_devices','life_reset_requests','life_contacts','relay_members','prayer_topics','prayer_checkins','prayer_texts','app_menu_access','kakao_memo_links')
  loop
    execute format('select count(*) from public.%I where %I::text=$1',ref.tbl,ref.col) into n using s.id::text;
    if n>0 then return jsonb_build_object('ok',false,'error','merge-unsupported-records'); end if;
  end loop;
  before_counts := jsonb_build_object('source',public.member_merge_counts(s.id),'target',public.member_merge_counts(t.id));

  insert into public.progress(user_id,verse_no,lang,stage,updated_at,hearted,hearted_at)
    select t.id,verse_no,lang,stage,updated_at,hearted,hearted_at from public.progress where user_id=s.id
    on conflict(user_id,verse_no,lang) do update set
      stage=greatest(progress.stage,excluded.stage),updated_at=greatest(progress.updated_at,excluded.updated_at),
      hearted=coalesce(progress.hearted,false) or coalesce(excluded.hearted,false),
      hearted_at=least(progress.hearted_at,excluded.hearted_at);
  delete from public.progress where user_id=s.id;
  -- 마지막으로 복습한 쪽의 일정 한 벌을 유지한다(날짜와 상자를 섞지 않는다).
  insert into public.reviews(user_id,verse_no,box,due_at,last_at)
    select t.id,verse_no,box,due_at,last_at from public.reviews where user_id=s.id
    on conflict(user_id,verse_no) do update set box=excluded.box,due_at=excluded.due_at,last_at=excluded.last_at
    where coalesce(excluded.last_at,'-infinity'::date)>coalesce(reviews.last_at,'-infinity'::date);
  delete from public.reviews where user_id=s.id;
  if to_regclass('public.passage_progress') is not null then
    insert into public.passage_progress(user_id,passage_id,done_seq,completed_at,updated_at)
      select t.id,passage_id,done_seq,completed_at,updated_at from public.passage_progress where user_id=s.id
      on conflict(user_id,passage_id) do update set
        done_seq=array(select distinct x from unnest(passage_progress.done_seq || excluded.done_seq) as x order by x),
        completed_at=least(passage_progress.completed_at,excluded.completed_at),
        updated_at=now();
    delete from public.passage_progress where user_id=s.id;
  end if;
  if to_regclass('public.blessing_log') is not null then
    insert into public.blessing_log(user_id,day,no,cnt)
      select t.id,day,no,cnt from public.blessing_log where user_id=s.id
      on conflict(user_id,day,no) do update set cnt=blessing_log.cnt+excluded.cnt;
    delete from public.blessing_log where user_id=s.id;
  end if;
  if to_regclass('public.feature_log') is not null then
    insert into public.feature_log(user_id,day,feature,item,cnt)
      select t.id,day,feature,item,cnt from public.feature_log where user_id=s.id
      on conflict(user_id,day,feature,item) do update set cnt=feature_log.cnt+excluded.cnt;
    delete from public.feature_log where user_id=s.id;
  end if;
  if to_regclass('public.event_entries') is not null then
    insert into public.event_entries(event_id,user_id,entered_at)
      select event_id,t.id::text,entered_at from public.event_entries where user_id=s.id::text
      on conflict(event_id,user_id) do update set entered_at=least(event_entries.entered_at,excluded.entered_at);
    delete from public.event_entries where user_id=s.id::text;
  end if;
  if to_regclass('public.board_reactions') is not null then
    insert into public.board_reactions(target,target_id,user_id,emoji,who,created_at)
      select target,target_id,t.id::text,emoji,who,created_at from public.board_reactions where user_id=s.id::text
      on conflict(target,target_id,user_id,emoji) do nothing;
    delete from public.board_reactions where user_id=s.id::text;
  end if;
  if to_regclass('public.rank_cheers') is not null then
    insert into public.rank_cheers(target_user_id,from_user_id,cheer_date,from_name,created_at)
      select case when target_user_id=s.id::text then t.id::text else target_user_id end,
        case when from_user_id=s.id::text then t.id::text else from_user_id end,cheer_date,from_name,created_at
      from public.rank_cheers where target_user_id=s.id::text or from_user_id=s.id::text
      on conflict(target_user_id,from_user_id,cheer_date) do nothing;
    delete from public.rank_cheers where target_user_id=s.id::text or from_user_id=s.id::text;
    delete from public.rank_cheers where target_user_id=t.id::text and from_user_id=t.id::text;
  end if;
  -- 게시판 가리기(2026-10-01 board_blocks.sql) — 응원처럼 두 사람 사이의 줄이다. 가린 쪽·가려진 쪽 칸을 모두 남는 번호로.
  -- 두 계정 사이의 줄(원본↔대상)은 옮기면 자기 자신을 가리게 되므로 버린다(CHECK board_blocks_not_self).
  -- 같은 분을 두 계정이 다 가렸으면(또는 같은 분이 두 계정을 다 가렸으면) 남는 쪽 줄 하나만(unique board_blocks_once).
  if to_regclass('public.board_blocks') is not null then
    insert into public.board_blocks(blocker_id,blocked_id,blocked_name,created_at)
      select case when blocker_id=s.id then t.id else blocker_id end,
        case when blocked_id=s.id then t.id else blocked_id end,blocked_name,created_at
      from public.board_blocks where (blocker_id=s.id or blocked_id=s.id)
        and not (blocker_id in (s.id,t.id) and blocked_id in (s.id,t.id))
      on conflict(blocker_id,blocked_id) do nothing;
    delete from public.board_blocks where blocker_id=s.id or blocked_id=s.id;
  end if;
  -- 게시판 신고 · AI 답 알림(2026-10-01) — 줄 번호와 처리 상태를 지킨 채 신고한 분만 옮긴다(관리자가 줄 번호로 처리한다).
  -- 같은 글(답글) · 같은 질문을 두 계정이 다 신고했으면 한 줄만 남긴다(unique — 한 분이 한 번만):
  --   처리 전 줄이 원본에만 있으면 그 줄을 남기고(처리 전 신고가 관리자 목록에서 사라지면 안 된다), 아니면 남는 쪽 줄을 남긴다.
  if to_regclass('public.board_reports') is not null then
    delete from public.board_reports b using public.board_reports a
      where a.reporter_id=s.id and b.reporter_id=t.id and b.post_id=a.post_id
        and coalesce(b.reply_id,0)=coalesce(a.reply_id,0) and a.resolved_at is null and b.resolved_at is not null;
    delete from public.board_reports a where a.reporter_id=s.id and exists(select 1 from public.board_reports b
      where b.reporter_id=t.id and b.post_id=a.post_id and coalesce(b.reply_id,0)=coalesce(a.reply_id,0));
    update public.board_reports set reporter_id=t.id where reporter_id=s.id;
  end if;
  if to_regclass('public.sermon_answer_reports') is not null then
    delete from public.sermon_answer_reports b using public.sermon_answer_reports a
      where a.reporter_id=s.id and b.reporter_id=t.id and md5(b.question)=md5(a.question)
        and a.resolved_at is null and b.resolved_at is not null;
    delete from public.sermon_answer_reports a where a.reporter_id=s.id and exists(select 1 from public.sermon_answer_reports b
      where b.reporter_id=t.id and md5(b.question)=md5(a.question));
    update public.sermon_answer_reports set reporter_id=t.id where reporter_id=s.id;
  end if;
  -- 아이폰 알림 기기(ios_push_tokens · 2026-09-15) — 기기 줄을 그대로 두고 주인만 남는 번호로.
  --   알림 시각(hour)·저녁(evening)은 기기 줄의 것 그대로(웹 알림 push_subscriptions 와 같은 대접).
  --   device_token 은 표 전체에서 unique 라 두 계정이 같은 기기를 가질 수 없다 — 그래도 겹치면(unique 를 바꾼 DB)
  --   남는 쪽 줄 하나만 둔다. ⚠️ 옮기지 않으면 맨 아래 users 삭제의 on delete cascade 가 이 줄을 **조용히** 지운다.
  if to_regclass('public.ios_push_tokens') is not null then
    delete from public.ios_push_tokens a where a.user_id=s.id and exists(select 1 from public.ios_push_tokens b
      where b.user_id=t.id and b.device_token=a.device_token);
    update public.ios_push_tokens set user_id=t.id where user_id=s.id;
  end if;
  -- 사역 이력 정정 신청(ministry_history_requests · 교회 어드민 008 · 2026-10-01) — 정한 규칙(그 표의 주인 세션 a8 과 맞춤):
  --   ① 남는 쪽에 **같은 줄**(history_id)의 열린 신청이 이미 있으면 — find_me 는 남는 쪽에 열린 find_me 가 있으면 —
  --      원본의 그 **열린** 신청은 지운다. 「반영 안 함」으로 닫지 않는다(성도님 화면에 거절로 보인다).
  --   ② 나머지(닫힌 신청 · 남는 쪽에 짝이 없는 열린 신청 · missing)는 user_id 만 남는 번호로. 상태는 절대 안 바꾼다.
  --      줄 번호·updated_at·교인ID(person_id)·신청 때 이름 사본(who_*)은 그대로 — 게시글 이름처럼 그때의 기록이다.
  --   열린 = status in ('신청','확인 중') — 008 의 부분 unique 둘(mhr_open_line_uq (user_id,history_id) ·
  --   mhr_open_find_uq (user_id) where kind='find_me')과 같은 조건이라 ①을 지우고 나면 ②가 unique 에 걸리지 않는다.
  --   ⚠️ 교회 어드민 history-check.ts REQ_OPEN 과 같은 글자다 — 그쪽이 상태를 늘리면 여기도 고친다.
  --   표가 없는 DB(개발·다른 DB · 008 전)에서는 건너뛴다.
  if to_regclass('public.ministry_history_requests') is not null then
    delete from public.ministry_history_requests a
      where a.user_id=s.id and a.status in ('신청','확인 중')
        and exists(select 1 from public.ministry_history_requests b
          where b.user_id=t.id and b.status in ('신청','확인 중')
            and ((a.history_id is not null and b.history_id=a.history_id) or (a.kind='find_me' and b.kind='find_me')));
    update public.ministry_history_requests set user_id=t.id where user_id=s.id;
  end if;
  -- 보호자 확인 · 게시판 이용 규칙 동의 날짜(2026-10-01 users_consents.sql) — users 칸이라 남는 쪽 행에 받아 둔다.
  --   보호자 확인은 「처음 한 번」 — 남는 쪽에 있으면 그대로, 없으면 원본 날짜(coalesce).
  --   규칙 동의는 「마지막」 — 더 늦은 날짜(greatest 는 null 을 건너뛴다). 서버가 BOARD_RULES_SINCE 보다 이르면 다시 묻기
  --   때문에, 남는 쪽의 옛 동의를 고집하면 원본에서 새 규칙에 동의한 분께 한 번 더 묻게 된다.
  --   칸이 없는 DB(users_consents.sql 전)에서는 건너뛴다. user_merges.source_profile 에는 원본 날짜가 그대로 남는다.
  --   (칸 확인은 pg_attribute 로 — information_schema 는 부르는 역할의 권한으로 걸러 보여 주어, 권한이 어긋나면 조용히 건너뛴다.)
  if (select count(*) from pg_attribute where attrelid='public.users'::regclass
      and attname in ('guardian_ok_at','board_rules_at') and attnum>0 and not attisdropped)=2 then
    update public.users u set guardian_ok_at=coalesce(u.guardian_ok_at,s.guardian_ok_at),
      board_rules_at=greatest(u.board_rules_at,s.board_rules_at) where u.id=t.id;
  end if;
  -- 교육신청 — 같은 강좌에 두 줄이 남지 않게(unique(course_id,user_id)) 한쪽이 **취소** 줄이면 취소 줄을 지운다
  --   (반려·살아 있는 줄이 함께인 경우는 위 충돌 검사가 이미 멈췄다). 원본이 취소면 원본 줄을, 남는 쪽이 취소면 남는 쪽 줄을,
  --   둘 다 취소면 원본 줄만(남는 쪽 기록을 남긴다). 뒤 오류 반환에 지운 줄이 남지 않게 검사가 모두 끝난 여기서 지운다.
  --   지우기 전에 취소 줄의 납부(fee_paid)·담당자 메모(staff_note)를 남는 줄에 얹는다(납부는 or · 메모는 덧붙임 · edu_enrollments 의 staff_note 500자 제한 때문에 left(…,500)) — 정보가 같이 사라지지 않게.
  --   출석(2단계)도 지우기 전에 남는 줄로 옮긴다 — 같은 회차가 이미 있으면 그대로(서로 다른 상태는 위 검사가 merge-edu-attendance 로 멈췄다).
  if to_regclass('public.edu_enrollments') is not null then
    if to_regclass('public.edu_attendance') is not null then
      insert into public.edu_attendance(enrollment_id, session_id, state, marked_by, marked_at)
        select b.id, x.session_id, x.state, x.marked_by, x.marked_at
        from public.edu_enrollments a join public.edu_enrollments b on a.course_id=b.course_id
          join public.edu_attendance x on x.enrollment_id=a.id
        where a.user_id=s.id and b.user_id=t.id and a.status = 'cancelled'
      on conflict (enrollment_id, session_id) do nothing;
    end if;
    update public.edu_enrollments b set fee_paid = b.fee_paid or a.fee_paid, updated_at = now(),
        staff_note = case when coalesce(a.staff_note,'')='' then b.staff_note
          else left(concat_ws(' / ', nullif(b.staff_note,''), '합치기 전 취소 신청: ' || a.staff_note), 500) end
      from public.edu_enrollments a
      where a.course_id=b.course_id and a.user_id=s.id and b.user_id=t.id and a.status = 'cancelled';
    -- 수료번호가 있는 줄은 지우지 않는다(3단계 · 위 검사가 이미 merge-edu-conflict 로 멈췄다 — 혹시 남으면 아래 주인 옮기기가
    --   unique(course_id,user_id) 로 멈춰 통째로 되돌린다 · 칸이 없는 DB 를 위해 to_jsonb 로 읽는다)
    delete from public.edu_enrollments a using public.edu_enrollments b
      where a.course_id=b.course_id and a.user_id=s.id and b.user_id=t.id and a.status = 'cancelled'
        and to_jsonb(a)->>'cert_no' is null;
    if to_regclass('public.edu_attendance') is not null then
      insert into public.edu_attendance(enrollment_id, session_id, state, marked_by, marked_at)
        select a.id, x.session_id, x.state, x.marked_by, x.marked_at
        from public.edu_enrollments a join public.edu_enrollments b on a.course_id=b.course_id
          join public.edu_attendance x on x.enrollment_id=b.id
        where a.user_id=s.id and b.user_id=t.id and b.status = 'cancelled'
      on conflict (enrollment_id, session_id) do nothing;
    end if;
    update public.edu_enrollments a set fee_paid = a.fee_paid or b.fee_paid, updated_at = now(),
        staff_note = case when coalesce(b.staff_note,'')='' then a.staff_note
          else left(concat_ws(' / ', nullif(a.staff_note,''), '합치기 전 취소 신청: ' || b.staff_note), 500) end
      from public.edu_enrollments b
      where a.course_id=b.course_id and a.user_id=s.id and b.user_id=t.id and b.status = 'cancelled';
    delete from public.edu_enrollments b using public.edu_enrollments a
      where a.course_id=b.course_id and a.user_id=s.id and b.user_id=t.id and b.status = 'cancelled'
        and to_jsonb(b)->>'cert_no' is null;
    -- 주인 옮기기는 아래 일반 반복에만 맡기지 않는다 — FK 가 on delete cascade 라 그 반복이 이 표를 건너뛰면(권한 어긋남 등)
    --   원본 사용자를 지울 때 신청이 **조용히** 함께 지워진다(ios_push_tokens 처럼 명시).
    update public.edu_enrollments set user_id=t.id where user_id=s.id;
  end if;
  -- 봉사 당번(duty_signups · 2026-10-06) — **자리·사람에 한 줄**(unique(slot_id, user_id))이라 두 계정이 같은 자리에 줄을 가지면 한 줄만 남긴다:
  --   남는 쪽 줄이 살아 있거나 둘 다 끝난 줄이면 원본 줄을 지우고, 원본만 살아 있으면 남는 쪽의 끝난 줄을 지운 뒤 원본 줄을 옮긴다.
  --   지우는 줄의 담당자 메모는 남는 줄에 얹는다(500자 · 교육과 같다). 알림 기록(duty_notify_log)은 지원 줄을 따라간다(cascade).
  --   앞날의 겹치는 서로 다른 자리에 둘 다 살아 있는 경우는 위 검사가 이미 merge-duty-conflict 로 멈췄다.
  --   주인 옮기기는 아래 일반 반복에만 맡기지 않는다 — FK 가 on delete cascade 라 건너뛰면 원본 사용자를 지울 때 줄이 **조용히** 함께 지워진다.
  if to_regclass('public.duty_signups') is not null then
    update public.duty_signups b set updated_at = now(),
        staff_note = left(concat_ws(' / ', nullif(b.staff_note,''), '합치기 전 줄: ' || a.staff_note), 500)
      from public.duty_signups a
      where a.slot_id=b.slot_id and a.user_id=s.id and b.user_id=t.id and coalesce(a.staff_note,'')<>''
        and (b.status='active' or a.status<>'active');
    -- 둘 다 끝난 줄인데 원본 줄이 「담당자가 뺌」이면 그 사실을 남는 줄로 옮긴다(안 그러면 본인 취소 줄만 남아 스스로 되살릴 수 있게 된다 — 검토 반영 2026-10-06)
    update public.duty_signups b set status = 'removed', end_reason = 'staff', updated_at = now()
      from public.duty_signups a
      where a.slot_id=b.slot_id and a.user_id=s.id and b.user_id=t.id and b.status<>'active' and a.end_reason='staff';
    delete from public.duty_signups a using public.duty_signups b
      where a.slot_id=b.slot_id and a.user_id=s.id and b.user_id=t.id and (b.status='active' or a.status<>'active');
    update public.duty_signups a set updated_at = now(),
        staff_note = left(concat_ws(' / ', nullif(a.staff_note,''), '합치기 전 줄: ' || b.staff_note), 500)
      from public.duty_signups b
      where a.slot_id=b.slot_id and a.user_id=s.id and b.user_id=t.id and coalesce(b.staff_note,'')<>'';
    delete from public.duty_signups b using public.duty_signups a
      where a.slot_id=b.slot_id and a.user_id=s.id and b.user_id=t.id;
    update public.duty_signups set user_id=t.id where user_id=s.id;
  end if;
  -- ✍️ 릴레이 성경쓰기(2026-12-02) — 멤버 줄은 **모임·사람에 한 줄**(PK(group_id, user_id))이라 두 계정이 같은 모임에 줄을 가지면
  --   남는 쪽(t) 줄 하나만 남긴다: 들어온 날은 이른 것(멤버 차례 · 모임지기 잇기 차례) · 둘 중 하나라도 활동 중이면 활동 중(left_at null) ·
  --   내보냄(kicked_at)은 **둘 다** 내보내졌을 때만(한쪽 계정으로는 아직 그 모임에 있었다). 멤버 번호(mid)는 남는 쪽 것.
  --   차례: 남는 줄 고치기 → 원본 겹친 줄 지우기 → 나머지 옮기기(거꾸로면 옮기는 순간 PK 23505 로 합치기가 멈춘다).
  --   모임지기(owner_id) · 맡은 칸(claimed_by) · 쓴 칸(written_by)도 남는 번호로. 주인 옮기기는 아래 일반 반복에만 맡기지 않는다 —
  --   멤버 줄은 FK 가 on delete cascade 라 건너뛰면 원본 사용자를 지울 때 **조용히** 함께 지워지고,
  --   모임지기 · 칸은 on delete set null 이라 「쓴 분」이 비워진다(진행 막대는 그대로지만 그분 셈이 사라진다).
  --   합친 뒤 한 분이 만든 열린 모임이 3개를 · 들어간 열린 모임이 5개를 넘을 수 있다 — 상한은 만들기 · 들어가기 때만 본다(그대로 둔다).
  if to_regclass('public.relay_members') is not null then
    update public.relay_members b set
        joined_at = least(a.joined_at, b.joined_at),
        left_at   = case when a.left_at is null or b.left_at is null then null else greatest(a.left_at, b.left_at) end,
        kicked_at = case when a.kicked_at is not null and b.kicked_at is not null then greatest(a.kicked_at, b.kicked_at) else null end
      from public.relay_members a
      where a.group_id=b.group_id and a.user_id=s.id and b.user_id=t.id;
    delete from public.relay_members a using public.relay_members b
      where a.group_id=b.group_id and a.user_id=s.id and b.user_id=t.id;
    update public.relay_members set user_id=t.id where user_id=s.id;
  end if;
  if to_regclass('public.relay_groups') is not null then
    update public.relay_groups set owner_id=t.id where owner_id=s.id;
  end if;
  if to_regclass('public.relay_cells') is not null then
    update public.relay_cells set claimed_by=t.id where claimed_by=s.id;
    update public.relay_cells set written_by=t.id where written_by=s.id;
  end if;
  -- 나의 기도제목(2026-12-21) — prayer_topics 는 아래 일반 반복(owner 만 옮기기)이 맡는다. 기도제목 번호(id)가 그대로라
  --   두 계정이 같은 줄을 가질 수 없고 충돌이 없다 — 합친 뒤 활성이 20 을 넘을 수 있고 그대로 둔다
  --   (제한은 새로 넣을 때 · 다시 기도 중으로 돌릴 때만 본다 — prayer_topics.sql 의 트리거는 user_id 옮기기에 안 돈다).
  --   기도한 날(prayer_checkins · 2026-12-22 — 기도제목마다가 아니라 **하루 한 줄**: 기본키 (user_id, day))은 두 계정이 같은 날을 가질 수 있어
  --   일반 반복으로 옮기면 23505 로 합치기가 멈춘다 — 날짜별로 합친다: 같은 날이면 남는 쪽 한 줄 메모를 두고(비었으면 원본 것) 이른 시각을 남긴다.
  --   기도문(prayer_texts · 성도 한 줄)은 남는 쪽에 글이 있으면 그것을 두고 없으면 원본 것을 가져온다. 하루 횟수(0~3)는 **같은 날이면 더해 3 까지**
  --   (합쳐서 횟수를 되살리지 못하게) · 날이 다르면 더 늦은 날의 횟수. 둘 다 옮기기 전에 지우면 원본 사용자를 지울 때 cascade 로 조용히 사라진다.
  if to_regclass('public.prayer_checkins') is not null then
    insert into public.prayer_checkins(user_id,day,note,created_at)
      select t.id,day,note,created_at from public.prayer_checkins where user_id=s.id
      on conflict(user_id,day) do update set
        note=case when prayer_checkins.note='' then excluded.note else prayer_checkins.note end,
        created_at=least(prayer_checkins.created_at,excluded.created_at);
    delete from public.prayer_checkins where user_id=s.id;
  end if;
  if to_regclass('public.prayer_texts') is not null then
    insert into public.prayer_texts(user_id,body,source_hash,made_at,made_day,day_count)
      select t.id,body,source_hash,made_at,made_day,day_count from public.prayer_texts where user_id=s.id
      on conflict(user_id) do update set
        body=case when prayer_texts.body='' then excluded.body else prayer_texts.body end,
        source_hash=case when prayer_texts.body='' then excluded.source_hash else prayer_texts.source_hash end,
        made_at=case when prayer_texts.body='' then excluded.made_at else prayer_texts.made_at end,
        day_count=case when prayer_texts.made_day is not distinct from excluded.made_day then least(3,prayer_texts.day_count+excluded.day_count)
                       when excluded.made_day>coalesce(prayer_texts.made_day,date '1900-01-01') then excluded.day_count
                       else prayer_texts.day_count end,
        made_day=greatest(prayer_texts.made_day,excluded.made_day);
    delete from public.prayer_texts where user_id=s.id;
  end if;
  -- 카톡으로 묵상 받기(2026-12-24 · kakao_memo.sql) — kakao_memo_links 는 한 사람 한 줄(user_id 기본키) · kakao_id 도 unique.
  --   ⚠️ 토큰 암호문은 user_id 에 묶여 있다(AAD km-token|{판}|{user_id}) — 다른 계정으로 옮긴 줄은 api 가 풀지 못해(system:decrypt) 매일 회차가 멈춘다.
  --   그래서 둘 다 있으면 남는 쪽 줄을 두고 원본 줄을 지운다(보낸 날 sent_on 은 둘 중 늦은 날 — 합친 계정이 그날 두 통을 받지 않게 ·
  --   카톡 판 보호자 확인 guardian_ok_at 도 둘 중 늦은 것 — T20c 고친 판 · 원본에서 받은 확인을 잃지 않게 · 한쪽만 있으면 줄째 옮겨져 그대로 간다).
  --   남는 쪽에 없으면 원본 줄을 옮기되 끊김(token)으로 둔다 — 회차는 끊긴 줄을 잡지 않고 · 앱은 「다시 연결」을 보이고 · 7일 뒤 정리가 지운다.
  --   (옮기지 않으면 원본 사용자를 지울 때 cascade 로 조용히 사라져 「다시 연결」도 못 보인다.) SQL 안이라 카카오를 부르지 않는다 — 지운 쪽의
  --   talk_message 동의는 카카오에 남지만 토큰이 없어 보내지 못한다(⚠️ 카카오 연결 끊기는 어디서도 부르지 않는다).
  if to_regclass('public.kakao_memo_links') is not null then
    if exists (select 1 from public.kakao_memo_links where user_id=t.id) then
      update public.kakao_memo_links w set sent_on=greatest(w.sent_on, l.sent_on), guardian_ok_at=greatest(w.guardian_ok_at, l.guardian_ok_at), updated_at=now()
        from public.kakao_memo_links l where w.user_id=t.id and l.user_id=s.id;
      delete from public.kakao_memo_links where user_id=s.id;
    else
      update public.kakao_memo_links set user_id=t.id, broken_at=now(), broken_reason='token', claimed_at=null, updated_at=now() where user_id=s.id;
    end if;
  end if;
  -- 🔒 메뉴 권한(2026-12-29) — 한 메뉴에 한 사람 한 줄. 남는 쪽에 같은 메뉴 줄이 있으면 원본 줄은 지운다.
  if to_regclass('public.app_menu_access') is not null then
    delete from public.app_menu_access a using public.app_menu_access b
      where a.user_id=s.id and b.user_id=t.id and a.menu_key=b.menu_key;
  end if;
  -- 로그/게시물/신청/구독은 행을 삭제하거나 다시 생성하지 않고 소유자만 옮긴다.
  for ref in select table_name,data_type from information_schema.columns where table_schema='public'
    and column_name='user_id' and table_name in ('challenge_log','board_posts','board_replies',
      'push_subscriptions','pilsa_orders','ministry_orders','event_signups','user_profile_changes','user_identity_aliases','edu_enrollments','duty_signups','app_menu_access','prayer_topics')
  loop
    execute format('update public.%I set user_id=$1::%s where user_id=$2::%s',ref.table_name,ref.data_type,ref.data_type)
      using t.id::text,s.id::text;
  end loop;
  -- 확인 번호(2026-10-08): 기기는 둘 다 지워 다시 맞히게 한다 · 번호는 남는 쪽이 있으면 그것, 없으면 옮긴다 · 풀기 요청은 옮긴다.
  if to_regclass('public.life_devices') is not null then
    delete from public.life_devices where user_id in (s.id, t.id);
  end if;
  if to_regclass('public.life_pins') is not null then
    delete from public.life_pins where user_id=s.id and exists (select 1 from public.life_pins where user_id=t.id);
    update public.life_pins set user_id=t.id where user_id=s.id;
  end if;
  if to_regclass('public.life_reset_requests') is not null then
    update public.life_reset_requests set user_id=t.id where user_id=s.id;
  end if;
  -- 연락처(2026-10-08 Plan 5): 새것(updated_at 최신)을 남긴다.
  if to_regclass('public.life_contacts') is not null then
    delete from public.life_contacts c where c.user_id=s.id
      and exists (select 1 from public.life_contacts d where d.user_id=t.id and d.updated_at >= c.updated_at);
    delete from public.life_contacts where user_id=t.id
      and exists (select 1 from public.life_contacts d where d.user_id=s.id);
    update public.life_contacts set user_id=t.id where user_id=s.id;
  end if;
  -- challenge_log의 기존 트리거는 UPDATE를 집계하지 않는다. 두 사람의 집계를 로그로 재생성.
  if to_regclass('public.daily_activity') is not null then
    delete from public.daily_activity where user_id in(s.id::text,t.id::text);
    insert into public.daily_activity(day,user_id,mode,cnt)
      select (created_at at time zone 'Asia/Seoul')::date,t.id::text,mode,count(*)::int
      from public.challenge_log where user_id=t.id group by 1,3;
  end if;
  update public.app_config c set value=(select jsonb_agg(distinct case when k=s.identity_key then t.identity_key else k end)
    from jsonb_array_elements_text(c.value) as keys(k)),updated_at=now()
    where c.key='pilsaAdmins' and c.value ? s.identity_key;
  insert into public.user_identity_aliases(identity_key,user_id) values(s.identity_key,t.id)
    on conflict(identity_key) do update set user_id=excluded.user_id;
  update public.user_merges set target_user_id=t.id where target_user_id=s.id;
  insert into public.user_merges(source_user_id,target_user_id,source_profile,target_profile,reason)
    values(s.id,t.id,to_jsonb(s),to_jsonb(t),p_reason);
  -- user_merges 에는 합치기 **전** 두 프로필을 남겼다. 이력과 돌려주는 user 는 받아 둔 동의 날짜가 든 지금 행으로.
  select * into t from public.users where id=t.id;
  insert into public.user_profile_changes(user_id,before_profile,after_profile,reason)
    values(t.id,to_jsonb(s),to_jsonb(t),'기록 합치기: ' || p_reason);
  delete from public.users where id=s.id;
  return jsonb_build_object('ok',true,'merged',true,'user',to_jsonb(t),'before_counts',before_counts,
    'after_counts',public.member_merge_counts(t.id));
end;
$$;
revoke all on function public.member_merge_counts(uuid) from public,anon,authenticated;
revoke all on function public.admin_preview_member_merge(uuid,text,text) from public,anon,authenticated;
revoke all on function public.admin_merge_members(uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.member_merge_counts(uuid) to service_role;
grant execute on function public.admin_preview_member_merge(uuid,text,text) to service_role;
grant execute on function public.admin_merge_members(uuid,uuid,text,text,text) to service_role;
commit;
