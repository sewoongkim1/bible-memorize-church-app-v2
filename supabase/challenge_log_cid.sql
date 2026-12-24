-- 못 보낸 기록 다시 받기(2026-12-24 · docs/notes/save-outbox.md · tests/save-outbox.test.cjs)
--
-- 사고: 앱이 암송·도전 저장을 한 번만 시도하고, 실패하면 그 기록을 그대로 잃었다
--       (12/24 아침 한 분의 51구절 가운데 셋이 progress · challenge_log 어디에도 없었다).
-- 고침: 앱이 실패한 저장을 다시 보낸다. 그러려면 서버가 「같은 기록」을 알아봐야 한다
--       (응답만 잃고 저장은 된 경우에 다시 보내면 두 번 세어진다).
--
--   cid      — 앱이 기록마다 만든 고유 번호(무작위 글자 · 사람·기기를 가리키지 않는다). 옛 줄은 비어 있다.
--   late_min — 다시 보내져 늦게 도착한 기록이면, 쓴 때부터 도착까지 몇 분(처음에 바로 들어온 줄은 비어 있다).
--              「다시 보내기가 실제로 기록을 건지고 있는가」를 세는 데만 쓴다.
--
-- 여러 번 돌려도 안전하다. 권한은 손대지 않는다(challenge_log 는 RLS 로 닫혀 있고 Edge Function 만 쓴다).
-- 되돌리는 법: 서버 코드는 칸이 없어도 돌므로 급히 되돌릴 일은 없다. 꼭 걷어야 하면
--   drop index if exists public.challenge_log_user_cid_uq;
--   alter table public.challenge_log drop column if exists cid, drop column if exists late_min;
--   (걷으면 다시 보내진 기록이 두 번 세어질 수 있다 — 화면의 다시 보내기도 함께 끈다)
-- 순서: 이 SQL 먼저(칸이 생겨도 옛 서버 코드는 그대로 돈다) → 서버(api) → 화면.
--       서버 코드는 칸이 아직 없는 DB 에서도 기록을 넣는다(challengeLogInsert 의 되돌리기).

alter table public.challenge_log add column if not exists cid text;
alter table public.challenge_log add column if not exists late_min smallint;

-- 같은 분의 같은 기록은 한 줄만 — 탭 둘이 함께 다시 보내도 하나만 들어간다.
create unique index if not exists challenge_log_user_cid_uq
  on public.challenge_log (user_id, cid) where cid is not null;

-- PostgREST 가 새 칸을 바로 알게(안 그러면 「칸을 못 찾음」으로 되돌리기 길을 탄다)
notify pgrst, 'reload schema';
