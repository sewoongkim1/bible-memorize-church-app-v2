# 못 보낸 기록 다시 보내기 (save-outbox · 2026-12-24)

> **언제 읽나:** 암송·도전·복습 저장(`postProgress` · `postChallenge` · 서버 `saveProgress` · `challenge`)이나 `challenge_log` 에 줄을 넣는 코드를 손대기 전에.
> 시험 `node --test tests/save-outbox.test.cjs`(preflight 가 건다) · SQL `supabase/challenge_log_cid.sql`.

## 무슨 일이 있었나

2026-12-24 아침, 한 분이 주간 말씀 51구절을 처음부터 끝까지 쓰셨는데 「오늘 50회」로 나왔다. 서버를 보니 11·12·16번이
진도(`progress`)에도 기록(`challenge_log`)에도 없었다 — 그 세 번의 저장 요청이 서버에 닿지 않았다.

- 서버는 한 요청에서 진도와 기록을 함께 쓴다. 둘 다 없으면 요청이 오지 않았거나 첫 쓰기 전에 실패한 것이다.
- 저장 앞에 횟수 제한 같은 문은 없고, 그 시각에 배포도 없었다. 서비스워커는 POST 를 건드리지 않는다.
- 전 구절을 한 번에 도시는 분들을 견주면 기기마다 갈린다(45일 — 61번 중 60번 깨끗한 분도, 27번 중 16번인 분도 있다).
  빠질 때는 1~2분 동안 붙어서 빠진다(11·12번 · 15·16·17번). → 기기와 서버 사이 통신이 잠깐씩 끊기는 모양이다.
- **고장 난 자리는 앱이었다**: 저장을 한 번만 시도하고, 실패하면 상태 글 한 줄만 바꾼 채 그 기록을 잃었다.
  기기에는 「마침」으로 남아 화면은 멀쩡하고, 서버의 「오늘 N회」· 순위 · 통계에서만 조용히 빠진다.

⚠️ **실패한 까닭 자체(통신인지 서버의 순간 오류인지)는 끝내 못 봤다** — 서버 호출 기록을 CLI 로 볼 길이 없다.
이제는 다시 온 기록마다 서버 로그에 `late-save <mode> <까닭> <늦은 분>` 한 줄이 찍힌다(Supabase 대시보드 → Edge Functions → api → Logs).

## 어떻게 고쳤나

**앱(`app.js` 「못 보낸 기록 다시 보내기」 · `js/api.js`)**

- `postProgress` · `postChallenge` 가 기록마다 고유 번호 `cid` 를 만들어 함께 보낸다.
- 실패하면 기기의 기록함(localStorage `save-outbox:v1`)에 넣는다 — 한 줄 = `{ cid, u, a, p, at, why, rej }`.
- 다시 보내는 때: 실패한 뒤 8초 · 30초 · 2분 · 5분마다 / 다른 저장이 성공한 직후 / 통신이 돌아왔을 때(`online`) /
  앱으로 돌아왔을 때(`visibilitychange`) / 앱을 열고 6초 뒤.
- 쓴 차례대로 보낸다. 통신이 끊겨 있으면 첫 줄에서 멈추고, 서버가 답은 했는데 거절하면 그 줄은 두고 다음 줄로 간다
  (여덟 번 거절한 줄은 버린다 — 뒤의 줄을 막지 않게). 이레가 넘은 줄 · 300줄이 넘는 오래된 줄도 버린다.
- 저장 부름(`saveProgress` · `challenge`)만 20초에 끊는다(`SAVE_CALL_OPTS`) — 멈춘 요청이 기록을 붙잡고 있지 않게.
- 다시 보내져 들어가면 「오늘 N회」를 서버 수로 다시 맞춘다(`loadTodayCount`). 축하 창(오늘 10회 …)은 띄우지 않는다.

**서버(`supabase/functions/api/index.ts` 「못 보낸 기록」 · `challengeLogInsert` · `challengeLogHas`)**

- `cid` 가 같은 기록은 한 번만 넣는다 — 다시 온 것(`late`)은 먼저 있는지 보고, 거의 동시에 둘이 오면 고유 색인이 막는다(23505 → 「이미 있음」).
- 다시 온 것만 앱이 적은 쓴 시각 `at` 을 `created_at` 으로 받는다(이레 안 · 기기 시계가 5분까지 앞서면 지금으로 맞춤).
  밤 11:58 에 쓴 것이 자정 넘어 도착해도 쓴 날로 세어진다(`daily_activity` 트리거가 `created_at` 의 날짜를 쓴다).
- 다시 온 기록은 진도를 낮추지 않는다(2단계 저장이 3단계 저장보다 늦게 도착하는 경우).

**DB(`supabase/challenge_log_cid.sql` · 개발·운영 2026-12-24)** — `challenge_log.cid text` · `late_min smallint` · 고유 색인 `(user_id, cid) where cid is not null`.

## ⚠️ 손댈 때

- **`challenge_log` 에 직접 `insert` 하지 말고 `challengeLogInsert` 를 쓴다**(암송 · 도전 · 복습) — 직접 넣으면 다시 온 기록이 두 번 세어진다. 시험이 `saveProgress` · `challenge` 를 본다.
- **처음 보낸 기록에는 기기 시각을 받지 않는다.** 받으면 휴대폰 시계를 돌려 지난 날을 채울 수 있다(연속 일수 · 이벤트).
  쓴 시각은 「한 번 실패한 뒤 다시 온 것」(`late`)만, 그것도 이레 안의 것만 받는다. 앱의 `SAVE_OUTBOX_KEEP_MS` 와 서버의 `SAVE_LATE_MAX_MS` 는 같아야 한다(시험이 본다).
- **기록함의 줄에는 계정 번호(`u`)가 들어 있다.** 화면 · 오류 글 · 서버 로그에 내보내지 않는다(`late-save` 로그는 방식 · 까닭 · 늦은 분만).
  다른 분으로 로그인하면 그분 줄만 보내고, 남의 줄은 이레 뒤 저절로 버려진다.
- **「순수 함수」 구간(앱 · 서버 둘 다)에는 타입 표기 · 화면 · 저장소를 쓰지 않는다** — 시험이 잘라 `node:vm` 에서 돌린다.
- 저장 실패 때의 상태 글은 사실이어야 한다 — 기록함에 넣었을 때만 「잠시 뒤 다시 보냅니다」, 못 넣었으면(시크릿 창) 옛 글.
- 서버는 칸(`cid` · `late_min`)이 없는 DB 에서도 기록을 넣는다(되돌리기 길) — 새 DB 를 만들면 SQL 을 돌려야 두 번 세기가 막힌다.

## 잘 되고 있는지 보는 법

```sql
-- 다시 보내져 건진 기록(날마다) — 0 이 아니면 예전에는 잃던 기록이다
select (created_at at time zone 'Asia/Seoul')::date as day, count(*) as rescued, max(late_min) as max_late_min
from challenge_log where late_min is not null group by 1 order by 1 desc limit 14;
```

전 구절을 도시는 분의 묶음에 구멍이 나는지는 `challenge_log` 를 오전·오후로 묶어 빠진 번호를 세면 된다(12/24 조사 때 쓴 질의 — 위 「무슨 일이 있었나」의 표가 그 결과).

## 하지 않은 것

- 12/24 아침에 빠진 세 줄은 채워 넣지 않았다(친구 「앞으로 빠지지 않으면 됩니다」).
- 마음에 둠(`saveHeart`) · 복습 상자(`advanceReview`) · 긴 본문 활동(`logPassageActivity`)은 예전 그대로 한 번만 보낸다 — 횟수 · 순위에 들어가는 것은 암송 · 도전 · 복습 기록뿐이라 그 둘만 고쳤다.
- 옛 판 앱(번호 없이 보냄)은 예전처럼 한 번만 보낸다 — 새 판을 받아야 다시 보내기가 생긴다.
