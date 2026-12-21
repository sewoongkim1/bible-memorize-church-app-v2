# 📿 나의 기도제목 2027

> **언제 읽나:** `js/pray-topics.js` · `supabase/functions/api/pray-topics.ts` · `supabase/prayer_topics.sql` · 문 `prayerTopicsOpen` 을 손댈 때.
> 설계 `docs/superpowers/specs/2026-12-21-prayer-topics-2027-design.md` · 계획 `docs/superpowers/plans/2026-12-21-prayer-topics-2027.md`

## 한 줄
성도님이 2027년 기도제목을 앱에 적고, 제목마다 날마다 「오늘 기도했어요」(한 줄 메모는 선택)를 누르고, 응답받은 기도를 표시한다. **본인만 본다.** 기도 중(활성)은 20개까지 · 전체 300개까지.

## 문
`app_config.prayerTopicsOpen` — `"on"` 모두 · `"test"` 🧪 시험 참여자(공용 명단 `ministryTesters`) · 그 밖(없음 · 빈 값 · 문자열 `"true"` · 모르는 값) 닫힘.
앱(`ptVisible`)은 단추만 숨기고 막는 것은 서버다(`ptFront`: user_id 꼴 → 문 → 사람 → 보호자 → 확인 번호 — 문이 닫혀 있으면 `users` 도 읽지 않고 `closed`).
되돌리기: 운영에서 그 키의 줄을 지우면(`delete from app_config where key = 'prayerTopicsOpen'`) 닫힘 — 단추는 성도님 앱이 다음에 첫 화면을 그릴 때 사라진다.
NEW 배지는 `FEAT_SINCE.pt`(여는 날 한 줄 — 개발 날짜를 적지 않는다 · 이미 쓴 키를 다시 쓰지 않는다).

## 어디에 무엇이
| 자리 | 일 |
|---|---|
| `supabase/prayer_topics.sql` | 표 둘(`prayer_topics` · `prayer_days`) · 개수 제한 트리거 `trg_prayer_topics_limit`(활성 20 · 전체 300 · 잠금 7240930) · 함수 `prayer_list`(본인 목록 + 7칸 + 기도한 날 수 — service_role 만) |
| `supabase/member_merge.sql` | 합치기 블록(옮기기 · 허용 목록 둘 · 기록 수 · 쓰기 연결 트리거) — 기도제목 번호가 그대로라 충돌 없이 남는 계정으로 옮긴다(같은 제목은 합치지 않는다 · 합친 뒤 활성이 20 을 넘어도 그대로 두고 새 글만 막는다) |
| `supabase/functions/api/pray-topics.ts` | 순수 규칙(`ptGate` · `ptTitle` · `ptNote` · `ptRow` · `PT_LIMITS`) + `ptAction`(index.ts 의 case 넷이 부른다 · 도우미는 `PT_DEPS`) |
| `js/pray-topics.js`(지연 · `LAZY_JS.prayTopics`) | 순수 함수(`ptEsc` · `ptWeekLabels` · `ptSummary` …) + 화면(목록 · 추가 · 오늘 기도했어요 · 응답 · 고치기 · 지우기) |
| `app.js` | 문(`PT_KEY` · `ptCached` · `refreshPtOpen` · `ptVisible`) · 첫 화면 「매일 기도-묵상」 묶음 맨 아래 단추 `#open-pray-topics`(2026-12-22 친구 — 처음엔 「내 기록」 앨범 아래였다) · 누름(`lifeEnter` 확인 번호 문을 지난다) |
| `style.css` 끝 `/* ── 📿 나의 기도제목 2027 ── */` | `.pt-*` + `.dark` 짝 + 큰 글씨 |
| 시험 | `tests/pt-sql.test.cjs` · `pt-api.test.cjs` · `pt-front.test.cjs` · `pt-privacy.test.cjs`(preflight · 방침 세 자리를 올릴 때 생긴다) · `pt-smoke.sh [dev\|prod]`(읽기 전용) · `supabase/tests/prayer_rules.dev.sql` · `member_merge_prayer.dev.sql` · 화면 점검 단계 `59-pray-topics` · `60-pray-topics-forms` |

## 응답 꼴
`{ ok, today:"YYYY-MM-DD"(한국 날짜), topics:[{id,title,note,status,answeredAt,answerNote,days,week[7](맨 오른쪽 = 오늘),todayDone,todayNote}], limits:{active:20,total:300} }`.
**변경 액션(`ptSave` · `ptDelete` · `ptDay`)도 전체 목록을 돌려준다** — 화면은 받은 목록으로 통째로 다시 그린다(내 쪽 계산을 믿지 않는다).
오류 코드: `closed` · `no-user` · `guardian` · `pin-needed` · `pin-locked` · `bad-op` · `bad-title` · `bad-note` · `limit` · `limit-total` · `not-found` · `not-praying` · `db`(화면 말은 `PT_ERR`).

## ⚠️ 함정
- **응답 어디에도 `user_id` 를 싣지 않는다**(이 API 에는 JWT 가 없다). 남의 번호가 오면 `not-found`.
- 오늘 날짜는 **서버(KST)** 만 정한다 — 화면이 `new Date()` 로 날짜를 만들지 않는다. 지난 날 채우기는 없다(하루 한 번 · 같은 날 다시 누르면 취소).
- 활성 20 · 전체 300 은 **DB 트리거**가 막는다(서버 코드는 `prayer-limit` 오류를 `limit` · `limit-total` 로 번역할 뿐). 계정 합치기로 20 을 넘을 수 있다 — 합치기는 막지 않고 그 뒤 새 글만 막힌다.
- 지우면 **정말 지운다**(하드 삭제 · `deleted_at` 없음 · `prayer_days` 는 cascade). 개인정보 안내의 「지우시면 바로 지워집니다」가 이 말에 기댄다 — 소프트 삭제로 바꾸면 방침 세 자리를 먼저 고친다.
- 응답받음 → 기도 중으로 되돌리면 응답 날짜 · 감사 메모가 **지워진다**(화면이 확인 창을 거친다).
- 화면 전역 이름은 `pt` · `PT_` · `renderPt…` 로만 시작한다(지연 파일 — 겹치면 받는 순간 통째로 안 실린다). 서버 글자는 모두 `ptEsc` 를 거쳐 그린다(`appConfirm` 의 `msg` 도 HTML 이다). 이 글을 localStorage 에 담지 않는다(담는 것은 문 캐시 `PT_KEY` 뿐).
- 열람 기록은 `logFeature("pray-topics", 1)`(누른 횟수만 — 내용 없음 · 「누가」 `USAGE_FEATURES` 에는 안 넣었다). `FEATURES`(index.ts) · `tests/feature-log-smoke.sh` 목록 · `supabase/feature_log.sql` 머리 표에 이름이 있다.
- 새 글자색은 `.dark` 짝을 같이 둔다(`tests/pt-front.test.cjs` ⑦ 이 본다).
- 개인정보 안내 세 자리(`privacy/index.html` · 앱 `renderPrivacyInfo` · `renderHelp`)가 이 기능을 말한다 — 모으는 것이 늘면 세 자리를 같은 커밋으로(`tests/pt-privacy.test.cjs`). 스토어 심사 중에는 방침에 새 문장을 더하지 않는다.

## 일부러 안 한 것(다음 단계 후보)
기도 나눔 · 알림 · 연말 돌아보기 · 다른 사람과 공유 · 지난 날 채우기.

## 상태
2026-12-21 설계 → 2026-12-22 계획 · 구현 · 개발에서 화면·서버 확인 · 운영 반영(v3.794 — 표 둘 · 합치기 · 서버 · 화면 코드).
2026-12-22 **개인정보 안내 세 자리 + `tests/pt-privacy.test.cjs` 운영(v3.795)** — 친구 「네」로 올렸다(스토어 심사 중인 판이 없다고 보았다: 아이폰 1.1.4 는 12/04 공개 · 플레이는 10/09 출시). 같은 날 첫 화면 묶음을 「매일 기도-묵상」으로 바꾸고 📿 를 그 맨 아래로 옮겼다(친구).
2026-12-22 **문 `"test"` — 운영 시험 참여자 명단(지금 한 분)에게만 보인다**(친구 「ADMIN만 오픈」). 시험 참여자가 아닌 분은 단추가 없고 서버도 `closed`.
남은 것: 친구 폰 실기기 확인(앱 껐다 켜기 → 첫 화면 「매일 기도-묵상」 맨 아래 📿 → 확인 번호 → 적기 · 오늘 기도했어요 · 응답받았어요 · 지우기 — 시험으로 만든 것은 친구가 앱에서 직접 지운다) → 2027-01-03 모두에게(`FEAT_SINCE.pt: "2027-01-03"` 한 줄을 올린 뒤 문 `"on"` — 친구가 분명히 말한 뒤에만) → 열람 기록(`select count(*), coalesce(sum(cnt),0) from public.feature_log where feature = 'pray-topics'`). 여는 날은 이 줄 아래에 날짜와 함께 적는다.
