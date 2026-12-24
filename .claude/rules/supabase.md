---
paths:
  - "supabase/**"
---
원문 `docs/notes/backend-api.md` 끝.

- ⚠️ **순위·`mydays` 는 `challenge_log` 가 아니라 집계표 `daily_activity` 를 읽는다** — 집계를 안 거치는 질의를 새로 짜면 숫자가 조용히 갈린다.
- ⚠️ **크론 여섯(아침 알림 넷 · 주일 말씀 · 주간 리포트)은 Vault 내부 키로 옮기는 중**(`supabase/push_report_cron.sql` · `INTERNAL_CRON_OK`·`cronOnly`). **옛 크론 SQL 넷은 되살리지 말 것**(관리자 암호가 크론 명령에 다시 들어간다).
