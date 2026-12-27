-- 2026-12-27 주일설교 「웰컴 조이」(W8J7SBF-SWo)의 설교 구절 바로잡기
-- 무엇을: 설교 올리기(#13) 때 「설교 구절」 칸에 유튜브 주소가 들어가 앱 「성경말씀」 자리에 주소가 보였다.
--         본문은 누가복음 2:25-35(3분 대본의 「본문은 누가복음 2장 25절부터 35절」 · 친구 확인 뒤 실행).
--         sermon_chunks.scripture 는 「내게 주시는 말씀」 챗봇이 인용할 때 쓰는 사본이라 함께 고친다.
-- 실행 순서: 개발 → 운영(개발에는 이 설교가 없으면 0행이 정상).
-- 다시 돌려도 되나: 된다 — 값이 주소(http…)일 때만 고친다.
-- 되돌리는 법: 옛 값은 'https://www.youtube.com/watch?v=W8J7SBF-SWo'(잘못된 값이라 되돌릴 일은 없다).
begin;
set local lock_timeout = '5s';

update public.sermons set scripture = '누가복음 2:25-35', updated_at = now()
 where id = 'W8J7SBF-SWo' and scripture like 'http%';

update public.sermon_chunks set scripture = '누가복음 2:25-35'
 where sermon_id = 'W8J7SBF-SWo' and scripture like 'http%';

commit;

select
  (select scripture from public.sermons where id = 'W8J7SBF-SWo') as sermon_scripture,
  (select svc_date::text from public.sermons where id = 'W8J7SBF-SWo') as svc_date,
  (select count(*) from public.sermon_chunks where sermon_id = 'W8J7SBF-SWo') as chunks,
  (select count(*) from public.sermon_chunks where sermon_id = 'W8J7SBF-SWo' and scripture = '누가복음 2:25-35') as chunks_ok,
  (select count(*) from public.sermons where scripture like 'http%') as sermons_still_url,
  (select count(*) from public.sermon_chunks where scripture like 'http%') as chunks_still_url;
