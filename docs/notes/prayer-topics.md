# 📿 나의 기도제목 2027

> **언제 읽나:** `js/pray-topics.js` · `supabase/functions/api/pray-topics.ts` · `supabase/prayer_topics.sql` · 문 `prayerTopicsOpen` 을 손댈 때.
> 설계 `docs/superpowers/specs/2026-12-21-prayer-topics-2027-design.md` · 계획 `docs/superpowers/plans/2026-12-21-prayer-topics-2027.md`

## 한 줄
성도님이 2027년 기도제목을 **팝업**으로 적고(분류 여섯: 나의 기도·교회·가족·친구·직장/학교·기타 · 제목 3줄 100자 · 상태 기도중/응답/지움), **하루 한 번** 「오늘 기도했어요」(전체에 하나 · 제목마다가 아니다)를 누르고, 응답받은 기도를 표시한다. 주는 **주일(일)~토요일**. 「기도문 작성」 단추는 제목이 바뀌었고 오늘 3번 미만일 때만 켜진다(AI · 사람당 한 건 저장). **본인만 본다.** 기도 중(활성)은 20개까지 · 전체 300개까지.

**2026-12-22 고침(친구 요청):** 화면 순서 = 「기도한 날 N일」 → 주 띠 + 오늘 기도했어요 → 제목들(제목마다 입력한 날). 「지움」은 하드 삭제(위험 확인 창 뒤) — 보관함 없음. 기도한 날은 제목과 상관없이 따로 남는다(제목을 지워도 기도한 날은 그대로 → 지난 날 기록은 방침의 삭제 요청 길로).

## 문
`app_config.prayerTopicsOpen` — `"on"` 모두 · `"test"` 🧪 시험 참여자(공용 명단 `ministryTesters`) · 그 밖(없음 · 빈 값 · 문자열 `"true"` · 모르는 값) 닫힘.
앱(`ptVisible`)은 단추만 숨기고 막는 것은 서버다(`ptFront`: user_id 꼴 → 문 → 사람 → 보호자 → 확인 번호 — 문이 닫혀 있으면 `users` 도 읽지 않고 `closed`).
되돌리기: 운영에서 그 키의 줄을 지우면(`delete from app_config where key = 'prayerTopicsOpen'`) 닫힘 — 단추는 성도님 앱이 다음에 첫 화면을 그릴 때 사라진다.
NEW 배지는 `FEAT_SINCE.pt`(여는 날 한 줄 — 개발 날짜를 적지 않는다 · 이미 쓴 키를 다시 쓰지 않는다).

## 어디에 무엇이
| 자리 | 일 |
|---|---|
| `supabase/prayer_topics.sql` | 표 셋(`prayer_topics`(category·title 100·note 500·created_at) · `prayer_checkins`(사람×날 한 줄) · `prayer_texts`(사람당 한 줄 — 기도문 · `source_hash` · 하루 횟수)) · 옛 `prayer_days` 는 마이그레이션이 `prayer_checkins` 로 접는다 · 함수 `prayer_text_claim`/`prayer_text_release`(AI 부르기 전 횟수 잡기 · 실패하면 돌려줌 · 잠금 7240931) · 개수 제한 트리거 `trg_prayer_topics_limit`(활성 20 · 전체 300 · 잠금 7240930) · 함수 `prayer_list`(본인 목록 + `daily` + 기도문 — service_role 만) |
| `supabase/member_merge.sql` | 합치기 블록(옮기기 · 허용 목록 둘 · 기록 수 · 쓰기 연결 트리거) — 기도제목 번호가 그대로라 충돌 없이 남는 계정으로 옮긴다(같은 제목은 합치지 않는다 · 합친 뒤 활성이 20 을 넘어도 그대로 두고 새 글만 막는다) |
| `supabase/functions/api/pray-topics.ts` | 순수 규칙(`ptGate` · `ptTitle` · `ptNote` · `ptRow` · `ptHash` · `PT_CATEGORIES` · `PT_LIMITS`) + `ptAction`(index.ts 의 case 다섯 `ptList`·`ptSave`·`ptDelete`·`ptDay`·`ptPrayer` 가 부른다 · 도우미 `PT_DEPS` · AI 는 `ptAiPrayer`·모델 `PRAYER_MODEL` 기본 `claude-sonnet-5`) |
| `js/pray-topics.js`(지연 · `LAZY_JS.prayTopics`) | 순수 함수(`ptEsc` · `ptWeekLabels` · `ptSummary` …) + 화면(목록 · 추가 · 오늘 기도했어요 · 응답 · 고치기 · 지우기) |
| `app.js` | 문(`PT_KEY` · `ptCached` · `refreshPtOpen` · `ptVisible`) · 첫 화면 「매일 기도-묵상」 묶음 **맨 앞** 단추 `#open-pray-topics`(2026-12-22 친구 「매일 기도-묵상에 기도노트 옮겨주세요 · 첫번째로」 — 같은 날 「내 기록」 앨범 아래 → 묶음 맨 아래 → 「새 소식」 맨 위를 거쳤다 · 자리는 `HA_GROUPS` 첫 묶음) · 누름(`lifeEnter` 확인 번호 문을 지난다) |
| `style.css` 끝 `/* ── 📿 나의 기도제목 2027 ── */` | `.pt-*` + `.dark` 짝 + 큰 글씨 |
| 시험 | `tests/pt-sql.test.cjs` · `pt-api.test.cjs` · `pt-front.test.cjs` · `pt-privacy.test.cjs`(preflight · 방침 세 자리를 올릴 때 생긴다) · `pt-smoke.sh [dev\|prod]`(읽기 전용) · `supabase/tests/prayer_rules.dev.sql` · `member_merge_prayer.dev.sql` · 화면 점검 단계 `59-pray-topics` ~ `64-pray-topics-delete`(기도문 · 추가 · 고치기 · 응답 · 지우기 팝업) |

## 응답 꼴
`{ ok, today:"YYYY-MM-DD"(한국 날짜), topics:[{id,category,title,note,status,answeredAt,answerNote,createdAt}], daily:{total,week[7](일~토),todayDone,todayNote}, prayer:{body,hash,madeAt,usedToday}|null, limits:{active:20,total:300} }`.
**변경 액션(`ptSave` · `ptDelete` · `ptDay`)도 전체 목록을 돌려준다** — 화면은 받은 목록으로 통째로 다시 그린다(내 쪽 계산을 믿지 않는다).
오류 코드(기도문 `no-topics` · `unchanged` · `limit-day` · `ai-failed` · 분류 `bad-category` 가 늘었다): `closed` · `no-user` · `guardian` · `pin-needed` · `pin-locked` · `bad-op` · `bad-title` · `bad-note` · `limit` · `limit-total` · `not-found` · `not-praying` · `db`(화면 말은 `PT_ERR`).

## ⚠️ 함정
- **응답 어디에도 `user_id` 를 싣지 않는다**(이 API 에는 JWT 가 없다). 남의 번호가 오면 `not-found`.
- 오늘 날짜는 **서버(KST)** 만 정한다 — 화면이 `new Date()` 로 날짜를 만들지 않는다. 지난 날 채우기는 없다(하루 한 번 · 같은 날 다시 누르면 취소).
- 활성 20 · 전체 300 은 **DB 트리거**가 막는다(서버 코드는 `prayer-limit` 오류를 `limit` · `limit-total` 로 번역할 뿐). 계정 합치기로 20 을 넘을 수 있다 — 합치기는 막지 않고 그 뒤 새 글만 막힌다.
- 지우면 **정말 지운다**(하드 삭제 · `deleted_at` 없음 · 기도한 날 `prayer_checkins` 는 제목과 따로라 남는다). 개인정보 안내의 「지우시면 바로 지워집니다」가 이 말에 기댄다 — 소프트 삭제로 바꾸면 방침 세 자리를 먼저 고친다.
- 응답받음 → 기도 중으로 되돌리면 응답 날짜 · 감사 메모가 **지워진다**(화면이 확인 창을 거친다).
- 화면 전역 이름은 `pt` · `PT_` · `renderPt…` 로만 시작한다(지연 파일 — 겹치면 받는 순간 통째로 안 실린다). 서버 글자는 모두 `ptEsc` 를 거쳐 그린다(`appConfirm` 의 `msg` 도 HTML 이다). 이 글을 localStorage 에 담지 않는다(담는 것은 문 캐시 `PT_KEY` 뿐).
- 열람 기록은 `logFeature("pray-topics", 1)`(누른 횟수만 — 내용 없음 · 「누가」 `USAGE_FEATURES` 에는 안 넣었다). `FEATURES`(index.ts) · `tests/feature-log-smoke.sh` 목록 · `supabase/feature_log.sql` 머리 표에 이름이 있다.
- 새 글자색은 `.dark` 짝을 같이 둔다(`tests/pt-front.test.cjs` ⑦ 이 본다).
- 개인정보 안내 세 자리(`privacy/index.html` · 앱 `renderPrivacyInfo` · `renderHelp`)가 이 기능을 말한다 — 모으는 것이 늘면 세 자리를 같은 커밋으로(`tests/pt-privacy.test.cjs`). 스토어 심사 중에는 방침에 새 문장을 더하지 않는다.

- **AI 를 부르는 시험은 친구께 횟수를 말하고 OK 받은 뒤에만**(돈이 든다). 하루 3번 한도는 서버가 KST 로 센다 — 기도문 지우기는 글만 지우고 횟수는 남긴다(한도 되돌리기 불가).
- 기도 제목·기도문이 Anthropic(AI) 으로 간다 — 스토어 신고(플레이 데이터 보안 CSV · iOS App Privacy)를 담당자가 확인할 것.

## 일부러 안 한 것(다음 단계 후보)
기도 나눔 · 알림 · 연말 돌아보기 · 다른 사람과 공유 · 지난 날 채우기.

## 상태
2026-12-21 설계 → 2026-12-22 계획 · 구현 · 개발에서 화면·서버 확인 · 운영 반영(v3.794 — 표 둘 · 합치기 · 서버 · 화면 코드).
2026-12-22 **개인정보 안내 세 자리 + `tests/pt-privacy.test.cjs` 운영(v3.795)** — 친구 「네」로 올렸다(스토어 심사 중인 판이 없다고 보았다: 아이폰 1.1.4 는 12/04 공개 · 플레이는 10/09 출시). 같은 날 첫 화면 묶음을 「매일 기도-묵상」으로 바꾸고 📿 를 그 맨 아래로 옮겼다(친구).
2026-12-22 **문 `"test"` — 운영 시험 참여자 명단(지금 한 분)에게만 보인다**(친구 「ADMIN만 오픈」). 시험 참여자가 아닌 분은 단추가 없고 서버도 `closed`.
남은 것: 친구 폰 실기기 확인(앱 껐다 켜기 → 첫 화면 「매일 기도-묵상」 맨 아래 📿 → 확인 번호 → 적기 · 오늘 기도했어요 · 응답받았어요 · 지우기 — 시험으로 만든 것은 친구가 앱에서 직접 지운다) → 2027-01-03 모두에게(`FEAT_SINCE.pt: "2027-01-03"` 한 줄을 올린 뒤 문 `"on"` — 친구가 분명히 말한 뒤에만) → 열람 기록(`select count(*), coalesce(sum(cnt),0) from public.feature_log where feature = 'pray-topics'`). 여는 날은 이 줄 아래에 날짜와 함께 적는다.
2026-12-22 **화면 고침 개발 확인 끝**(팝업·분류·하루 한 줄·기도문 · 서버 `ptPrayer` · AI 는 가짜로만 시험 · 개발 스모크 통과). 운영 반영은 문 `"test"` 그대로.

## 2026-12-22 늦게 — 이름 · 문 열림 · 달력 · 읽어주기 · 어드민 사용현황
- 이름 「나의 기도노트」(단추 · 화면 제목 · 보내기 꼬리말 · 방침 세 자리). 첫 화면 묶음 「매일 기도-묵상」(`MANUAL_GROUPS` 도). `FEAT_SINCE.pt: "2026-12-22"`.
- **문 `prayerTopicsOpen` = `"on"`(운영 · 모두에게)** — 친구 「지금부터 사용할 수 있게」. 되돌리기는 `'"test"'::jsonb`(jsonb 라 따옴표째 쓴다). 게시판 공지 1건(「📿 새해에는 나의 기도노트에…」)은 친구 허락으로 올렸다.
- 📅 달력: 「기도한 날 N일」 옆 `.pt-cal-b` → 달 달력. 서버 `ptDay` 에 `month:"YYYY-MM"` 를 주면 읽기만 하고 그 달의 기도한 날 번호를 돌려준다(SQL 변경 없음).
- 🔊 읽어주기: 기도문 카드 맨 끝 단추. 기기 음성(`speechSynthesis`)만 쓰고 서버를 안 부른다. 아이폰은 `ttsUnmute()`(무음 WAV 먼저 재생 · app.js)와 cancel 없이 시작이 있어야 소리가 난다 — 친구 아이폰에서 확인됨. 3초 안에 시작 안 하면 상태 글을 띄운다.
- 🎙 목소리 고르기: 만들었으나 **숨김**(`PT_VOICE_PICK_ON=false`) — 다른 나라 음성도 목록에 보여서(친구). 켜려면 한국어 음성만 거르는 것을 더 좁힌 뒤.
- 어드민 사용현황: api `ptUsage`(관리자 전용 · `INTERNAL_ADMIN_OK` · 교회 어드민 프록시 통해서만 — 관리자 암호만으로는 `unauthorized`). 제목·메모·기도문 글은 **읽지 않고** 이름·소속·개수·기도한 날 수·기도문 만든 적 여부만. user_id 없음 · 어린 부서 제외. 교회 어드민 성경암송 → 📊 통계 「📿 기도노트」 탭. 방침 세 자리 + 교회 어드민 `privacy.html` 에 「운영진이 이름·소속·개수는 본다 · 적은 글은 못 본다」 문장을 더했다(`tests/pt-privacy.test.cjs`).

## 2026-12-24 — 안내 팝업(「2027년 기도제목을 적어 보세요」)
친구 「로그인 시 팝업 · 적으러 갈 때까지 · 오늘부터」. 화면 코드만(app.js `ptPromoDue` · `maybeShowPtPromo` · `openPrayTopics` · `showAfterDailyMessage`) — 서버 · SQL · 방침은 그대로.
- **누구에게:** 로그인 + 문(`ptVisible`) + 오늘 아직 안 띄움(`pt-promo-day::<user_id>` = 띄운 한국 날짜). 하루 한 번. 이 기기에서 📿 를 이미 눌러 보신 분(`feat-seen-pt`)께는 **딱 한 번만**(친구 같은 날 「이미 눌러 본 분께도 한 번은 뜨게」 — 날짜 표시가 아직 없을 때만 뜬다).
- **그침:** 「지금 적기」(= 첫 화면 📿 단추와 같은 길 `openPrayTopics` · 확인 번호 문 · `logFeature("pray-topics", 1)`)나 첫 화면 📿 단추를 누르면 그 기기에는 다시 안 뜬다(아직 한 번도 안 뜬 기기라면 한 번은 뜬다). 「나중에」 · 바깥 누름은 닫기만 → 다음 날 다시(눌러 보신 분은 다시 안 뜬다).
- **새해 첫날 한 번 더:** `PT_PROMO_AGAIN_FROM = "2027-01-01"`(한국 날짜) — 그날부터는 📿 를 눌러 보셨고 안내를 이미 보신 분께도 한 번 더 뜬다(마지막으로 띄운 날이 그날 앞일 때 · 친구 같은 날 「1월 1일에 모두에게 한 번 더」). 그날 안 여신 분은 처음 여시는 날에. 빈 값이면 없음.
- **차례:** 공지 → 오늘의 묵상 → 📿 안내. 옛 첫 화면(한 줄 메뉴) · 새해 격자 첫 화면(`HOME_GRID_FROM`) 둘 다에서 뜬다(둘 다 `.todo-go` 가 있다 — 개발에서 `?home=grid` 로 확인). 묵상 창은 설교 자료를 받은 뒤에야 떠서, 안내는 `maybeShowWeeklyMeditation` 이 돌려준 약속이 끝난 뒤에 부르고 `_medModalPending`(묵상이 공지 뒤에서 기다리는 중) 동안은 끼어들지 않는다. 기다린 사이 다른 화면이면(`.todo-go` 없음) 쉬고 날짜도 안 적는다.
- ⚠️ 「적으셨는지」는 서버(확인 번호 문 뒤)만 안다 — 팝업은 「눌러 보셨는지」로만 가른다. 그래서 다른 기기에서 이미 적으신 분께도 한 번 누를 때까지 뜬다. 서버에 물어 고치려 들지 말 것(앱을 열 때마다 확인 번호를 묻게 된다).
- ⚠️ 팝업에는 정해 둔 문구만 — 기도제목 글 · 개수를 싣지 않는다. 기기에 남는 것은 날짜 하나(서버로 안 간다 · 새로 모으는 것 없음).
- 되돌리기: `PT_PROMO_ON = false` 한 줄 + 배포. 문을 닫으면 팝업도 함께 안 뜬다.
- 같은 날 친구 「내게 주시는 말씀은 이제 띄우지 마세요」 — 💬 홍보 팝업(`maybeShowSermonChatPromo`)은 부르는 곳을 걷었다(함수 · `.sc-promo-*` 스타일은 남김 · 되살리려면 `showAfterDailyMessage` 에서 부른다).
- 시험: `tests/pt-front.test.cjs` ⑱ 넷(판정 · 팝업 동작 · 기다리기 · 차례). 개발 localhost 에서 밝은 · 어두운 화면 · 「나중에」 · 다음 날 · 「지금 적기」 확인.
