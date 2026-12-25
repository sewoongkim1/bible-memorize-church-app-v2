---
paths:
  - "supabase/**"
---
크론 줄의 원문은 `docs/notes/backend-api.md` 끝.

- ⚠️ **크론 여섯(아침 알림 넷 · 주일 말씀 · 주간 리포트)은 Vault 내부 키로 옮기는 중**(`supabase/push_report_cron.sql` · `INTERNAL_CRON_OK`·`cronOnly`). **옛 크론 SQL 넷은 되살리지 말 것**(관리자 암호가 크론 명령에 다시 들어간다).
- ⚠️ **허용 목록은 세 곳에 산다** — 화면 상수 · `api` 허용 목록 · DB `CHECK`. 값을 더하기 전에 그 칸의 CHECK 부터 찾고, 고친 뒤 **실제로 저장해 본다**(화면이 열리는 것은 증거가 아니다 — 2026-09-10 「사모」: 저장이 500 · 성도님께는 「연결이 고르지 않아」). 찾는 질의·사연 `docs/notes/ministry-2027.md` 「직분 목록은 네 곳에 있다」.
- ⚠️ **`latestVerse()` 를 `weeklyVerseKst` 로 갈아끼우지 말 것 · 그 안의 `.filter((v: any) => v.date)` 도 빼지 말 것** — 「UTC 자정 버그」는 없다(2026-09-23 정정). 그 한 줄이 날짜 없는 구절을 주일 08:00 전체 발송(`weeklyVersePush`)에서 막는다 → `index.ts` 의 `weeklyVerseKst` 머리 주석.
- 조회의 `error` 를 삼키지 않는다(`const { data } = …` 는 실패를 「0건」으로 둔갑시킨다) · `.in()` 에 값을 수십 개 넘게 넣지 않는다(한글 키면 URL 이 한도를 넘어 조회가 통째로 실패한다 — 2026-09-10 명단 164명) → `index.ts` 의 「164개만 넣어도」 주석.
