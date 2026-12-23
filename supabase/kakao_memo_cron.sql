-- 💬 카톡으로 묵상 받기 — 매일 회차 크론(2026-12-24 · 설계 docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md 「크론 · 기록 · 감시」) — pg_cron + pg_net
-- ⚠️ **운영 전용** — 개발 DB(ktpwthwqzgcqcrmsafdo)에는 pg_cron · pg_net 이 없다(이 파일은 걸지 않고 알리기만 한다). 개발 회차는 api 의
--   internalKakaoMemoDaily 를 서비스 키로 손으로 부른다(계획 T15 · T22). 운영 적용은 계획 T24 — **표(kakao_memo.sql) · api 운영 배포 · 시크릿 뒤에**.
-- 매일 20:00 · 20:20 UTC = 05:00 · 05:20 KST 에 성경암송 api 의 내부 액션 internalKakaoMemoDaily 를 부른다(본문 run "a" · "b" — push_log note 의 run:).
--   두 번 거는 까닭: 첫 회차가 그 순간의 일시 오류(배포 중 · api 5xx · 시간 한도)로 다 못 보내면 그날 카드가 통째로 없다 — 다시 부르는 주체가 없어서다.
--   같은 분께 두 통 가지는 않는다(kakao_memo_claim — 오늘 보낸 줄(sent_on) · 10분 안에 잡힌 줄은 둘째 회차가 건너뛴다).
-- 무엇을 고르고 무엇을 보내는지는 api(supabase/functions/api/kakao-memo.ts kmDaily) 한 곳 — 여기는 부르기만 한다.
--   문(app_config kakaoMemoOpen)이 닫혀 있거나 묵상이 준비 중이면 api 가 아무에게도 보내지 않는다(정리만 하고 push_log 'kakao-daily' 한 줄 · state 칸).
--
-- ⚠️ 이 저장소는 공개(public)입니다 — 키를 이 파일(이나 그 사본)에 적지 않는다.
-- 키는 Vault 에 둔다 — 아침 알림(push_report_cron.sql) · 교육 · 당번 전날 알림과 **같은 비밀 이름**(edu_remind_service_key)을 읽는다:
--   모두 같은 api 의 같은 문(x-internal-key = 그 프로젝트 api 가 보는 SUPABASE_SERVICE_ROLE_KEY)을 지나므로 키가 하나면 된다(로테이션도 한 번).
--   ⚠️ 이 이름을 읽는 작업은 **열하나**다(2026-12-24 부터): kakao-memo-5 · kakao-memo-5b(이 파일) · duty-remind · edu-first-day-remind · monitor-watch ·
--      push_report_cron.sql 의 여섯(아침 알림 넷 daily-push-5~8 · 주일 말씀 weekly-verse-push · 주간 리포트 weekly-report-email)
--      — 지우거나 틀린 값으로 바꾸면 열하나가 함께 조용히 멈춘다(지우는 조건은 edu_remind_cron.sql 「해제」).
--   · 그 이름이 Vault 에 없으면 이 파일은 아무것도 걸지 않고 멈춘다(다시 돌려도 안전) — 먼저 edu_remind_cron.sql 머리말대로 넣는다.
--   · 키 확인은 api 의 감싸개 internalKakaoMemoDaily 첫 줄(sameSecret)이 한다 — INTERNAL_CRON_OK · cronOnly 에는 넣지 않았다.
-- 주소(YOUR_API_URL)는 자리표다 — 돌릴 때 그 프로젝트의 api 주소로 바꾼 사본으로 돌린다(키가 아니라 비밀은 아니다 · 박아 두지 않는 것은
--   개발에 돌렸다가 운영 api 를 부르는 일이 없게). 운영 https://xnomlgydifiqiybervtf.supabase.co/functions/v1/api — 꼴이 아니면 멈춘다.
-- timeout_milliseconds 120000 — 회차는 최대 100초(KM_RUN_BUDGET_MS) 돈다. pg_net 의 기본 기다림(몇 초)이면 회차는 끝까지 돌아도
--   net._http_response 에 「시간 초과」로 남아 아래 「지난 실행」 확인이 헷갈린다.
-- 다시 돌려도 안전 — 같은 이름의 작업을 먼저 지우고(unschedule) 다시 건다(schedule).
-- 작업 이름 kakao-memo-5 · kakao-memo-5b — 다른 작업(daily-push-5~8 · weekly-verse-push · weekly-report-email · duty-remind · edu-first-day-remind ·
--   monitor-watch · board-reports-purge · sermon-answer-reports-purge · ministry-phone-expire …)과 겹치지 않는다.
do $$
declare
  v_url text := 'YOUR_API_URL';
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron') or not exists (select 1 from pg_extension where extname = 'pg_net') then
    raise notice 'pg_cron·pg_net 이 없어 카톡 묵상 작업(kakao-memo-5 · kakao-memo-5b)을 걸지 않았습니다 — 개발이면 정상입니다. api internalKakaoMemoDaily 를 서비스 키로 부르면 같은 일을 합니다.';
    return;
  end if;
  if v_url !~ '^https://[a-z0-9]{20}\.supabase\.co/functions/v1/api$' then
    raise exception 'YOUR_API_URL 을 그 프로젝트의 api 주소로 바꾼 사본으로 돌리세요(아무것도 걸지 않았습니다)';
  end if;
  if not exists (select 1 from pg_extension where extname = 'supabase_vault') then
    raise exception 'Vault(supabase_vault)가 없어 키를 둘 곳이 없습니다(아무것도 걸지 않았습니다)';
  end if;
  -- 키가 Vault 에 그 이름으로 있는지 · 빈 값 · 자리표 그대로 넣은 것은 막는다(길이 · 빈칸만 본다 · 값은 어디에도 찍지 않는다)
  if not exists (select 1 from vault.decrypted_secrets where name = 'edu_remind_service_key'
                   and length(coalesce(decrypted_secret, '')) >= 30 and decrypted_secret !~ '\s') then
    raise exception 'Vault 에 edu_remind_service_key 가 없습니다(또는 비었습니다) — edu_remind_cron.sql 머리말대로 먼저 넣으세요(아무것도 걸지 않았습니다)';
  end if;
  perform cron.unschedule(jobid) from cron.job where jobname in ('kakao-memo-5', 'kakao-memo-5b');
  perform cron.schedule('kakao-memo-5', '0 20 * * *',   -- 20:00 UTC = 05:00 KST(매일 · 첫 회차 run a)
    format($cmd$select net.http_post(
    url := %L,
    headers := jsonb_build_object('Content-Type','application/json',
      'x-internal-key',(select decrypted_secret from vault.decrypted_secrets where name = 'edu_remind_service_key')),
    body := jsonb_build_object('action','internalKakaoMemoDaily','run','a'),
    timeout_milliseconds := 120000
  )$cmd$, v_url));
  perform cron.schedule('kakao-memo-5b', '20 20 * * *',   -- 20:20 UTC = 05:20 KST(둘째 회차 run b — 첫 회차가 빗나갔거나 시간이 다해 남은 분)
    format($cmd$select net.http_post(
    url := %L,
    headers := jsonb_build_object('Content-Type','application/json',
      'x-internal-key',(select decrypted_secret from vault.decrypted_secrets where name = 'edu_remind_service_key')),
    body := jsonb_build_object('action','internalKakaoMemoDaily','run','b'),
    timeout_milliseconds := 120000
  )$cmd$, v_url));
end $$;

-- 확인(키는 찍지 않는다 — 명령에 키가 없어야 한다):
--   select jobname, schedule, active, position('vault.decrypted_secrets' in command) > 0 as reads_vault
--     from cron.job where jobname in ('kakao-memo-5', 'kakao-memo-5b') order by jobname;
-- 지난 실행:  select j.jobname, d.status, d.return_message, d.start_time from cron.job_run_details d join cron.job j on j.jobid = d.jobid
--               where j.jobname in ('kakao-memo-5', 'kakao-memo-5b') order by d.start_time desc limit 6;
--            (크론은 net.http_post 를 넣기만 하면 succeeded 다 — 키가 틀려 api 가 unauthorized 를 준 것은 아래 push_log 줄이 없는 것으로 안다)
--            api 응답:  select id, status_code, left(content, 200) as content from net._http_response order by id desc limit 4;
--                      (content 는 {ok, run, state, total, sent, failed, note} — user_id · 토큰이 없다)
-- 보낸 기록:  select sent_at, title, sent, failed, total, ok, note from push_log where mode = 'kakao-daily' order by sent_at desc limit 10;
--            (회차마다 한 줄 — 문이 닫혀 있어도 · 묵상이 준비 중이어도 state 와 함께 남는다 · note 꼴은 kakao-memo.ts kmRunNote ·
--             monitor 가 매일 07:12 에 그날 줄들을 모아 본다 — kmMonitorProblems)
-- 해제:      select cron.unschedule('kakao-memo-5'); select cron.unschedule('kakao-memo-5b');
--            ⚠️ Vault 의 edu_remind_service_key 는 지우지 않는다(다른 작업들이 읽는다 — edu_remind_cron.sql 「해제」).
--            거두는 법 전체(문 닫기 → internalKakaoMemoPurge {all:true} → 크론 내리기 → 시크릿 지우기)는 docs/notes/kakao-memo.md.
