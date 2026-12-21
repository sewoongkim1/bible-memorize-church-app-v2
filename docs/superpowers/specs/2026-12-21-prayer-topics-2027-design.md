# 나의 기도제목 2027 — 설계 (2026-12-21 · 친구 승인)

## 목적
성도님이 2027년 기도제목을 앱에 등록하고, 날마다 「오늘 기도했어요」를 누르고, 응답받은 기도를 표시한다. 본인만 본다.

## 기능
1. **등록**: 제목 한 줄(필수) + 메모(선택). 수정·삭제. 활성 기도제목은 한 사람당 20개까지.
2. **오늘 기도했어요**: 기도제목마다 단추. 하루 한 번(같은 날 다시 누르면 취소). 한 줄 메모 선택.
3. **응답 여부**: 「기도 중」 ↔ 「응답받음」. 응답받으면 날짜 + 감사 메모(선택). 「응답받은 기도」 목록으로 모인다.
4. **보여주기**: 제목마다 「기도한 날 N일」 + 이번 주 7칸. 위쪽에 「오늘 기도한 제목 a/b」.

## 하지 않는 것(다음 단계)
기도 나눔 · 알림 · 연말 돌아보기 · 다른 사람과 공유.

## 데이터
- `prayer_topics`(id, user_id, title, note, status `praying|answered`, answered_at, answer_note, created_at, updated_at)
- `prayer_days`(topic_id, user_id, day date, note, created_at) — 기본키 (topic_id, day)
- 날짜는 한국 날짜(KST) 기준으로 계산한다. ⚠️ `verses.date` 처럼 UTC 로 잘못 읽지 않도록 서버가 KST 날짜를 만든다.
- ⚠️ 새 표를 만드는 자리에서 `enable row level security` + `revoke all … from public, anon, authenticated` + `grant all … to service_role`. `TO authenticated` 로 열지 않는다.
- ⚠️ 어떤 응답에도 `user_id` 를 싣지 않는다.
- 지우면 정말 지운다(하드 삭제 — 개인정보 안내의 「지우면 지워진다」). 기도한 날은 cascade.

## 서버(api)
액션 넷: `ptList` · `ptSave`(op: add·edit·answer·reopen) · `ptDelete` · `ptDay`(오늘 체크 켜기/끄기).
모두 본인 `user_id` 만 다루고, 남의 번호가 오면 거절한다. 개수 제한(활성 20)은 서버가 막는다.

## 계정 합치기
`supabase/member_merge.sql` 에 두 표를 더한다 — ① 합치기 본체 옮기기 ② 두 허용 목록(FK·user_id) ③ `member_merge_counts` ④ 쓰기 연결 트리거. 기도제목 번호째 그대로 옮긴다(같은 제목을 한 줄로 합치지는 않는다).

## 화면
첫 화면에 단추 하나(위치·이름은 구현 때 화면을 보고). 목록 + 「오늘 기도했어요」 단추 + 응답 표시. `PRAYER_TOPICS_LAYOUT` 식 롤백 상수는 두지 않는다(새 화면).

## 공개
- 처음부터 문(게이트) `prayerTopicsOpen`: `"test"`(시험 참여자) → `"on"`(모두 — 그 밖은 닫힘). 서버도 같은 문. 열림·닫힘·모름 세 값.
- 목표: 1월 첫 주일(2027-01-03)에 모두에게.
- 개인정보 안내 세 자리(`privacy/` · 앱 안 `renderPrivacyInfo`·`renderHelp`)를 같은 커밋에서 고친다. 스토어 심사 중이면 문구 추가는 심사 뒤로 미룬다.

## 시험
서버: 본인만 · 남의 번호 거절 · 하루 한 번 · 20개 제한 · 응답 표시 · 삭제. 합치기: 개발에서 가상 성도로(BEGIN…ROLLBACK). 화면: 개발 DB 에서 localhost 로 한 바퀴.

## 구현 계획에서 확정한 것 (2026-12-21)
- 계정 합치기는 **번호째 옮기고 줄을 합치지 않는다** — 충돌이 없고, 같은 제목이 둘 남으면 본인이 지운다. 합친 뒤 활성이 20 을 넘어도 그대로 두고 새 글만 막는다.
- 「이번 주 7칸」 = **최근 7일**(오른쪽 끝이 오늘).
- 전체 300개 안전 상한(활성 20 과 별개) · 다시 기도 중으로 돌리면 응답 날짜·감사 메모는 지워진다(확인 창) · 오늘 체크는 서버 KST 오늘만.
- 열람 기록 `feature_log` 값 `pray-topics`(item 1)를 더한다.
- 계획서 `docs/superpowers/plans/2026-12-21-prayer-topics-2027.md` 「스펙과 다른 점」 표 참고.
