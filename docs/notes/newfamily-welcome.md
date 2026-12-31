# 새가족 환영카드 (암송앱 「새가족 → 환영카드」)

> **언제 읽나:** `js/welcome-card.js` · `api/welcome-card.ts` 를 손보거나, 교회 어드민의 `nf_*` 표 칸을 바꿀 때
> 설계 `docs/superpowers/specs/2026-12-29-newfamily-welcome-card-design.md` · 계획 `docs/superpowers/plans/2026-12-29-newfamily-welcome-card.md`

- 권한 메뉴 `welcome` — 문 `app_config.menuAccess` + 카카오 확인 + 교회 어드민 「🔐 앱 메뉴 권한」에서 **미리 넣은 분만**(요청 없음). 그분은 목록 전체를 본다.
- 액션 `welcomeList` · `welcomeSent` · `welcomeAssign`(배정 · 바꾸기 — 보고서 전 · 바꾸기는 `from` 이름이 맞을 때 · 명단의 섬김이 · 담당자 모두 · `admin_audit` 에 `via:app`). 첫 줄에서 `maGuard(body,"welcome")`. ⚠️ 앱으로 등록카드 글 칸 전부(전화 · 주소 · 생일 · 가족 · 비고 · 인도자 전화)가 나간다(2026-12-29 친구) — 사진 · 교인ID · 줄 번호는 안 나간다. 칸을 더하면 개인정보 안내 세 자리 · 교회 어드민 `privacy.html` 도.
- 목록 = 수료 대상 · 중단 안 함 · 카드 쓴 날은 화면이 고른 기간(기본 최근 한 달 · 서버 상한 1년). 이름(새가족·섬김이·인도자)·미배정 거르기는 화면에서.
- 카드 앞면의 「교육」 줄(2026-12-30) — `welcomeList` 의 `status`(교육현황 `nfStatus` 와 같은 차례) · 보기만. 옛 함수면 줄이 안 뜬다.
- 섬김이 칸 옆 단추(환영카드 · 교육현황 · 등록식 — `wcHelperField`·`wcMineBind`): 글씨는 누르면 될 것 — 칸에 이름이 있으면 「전체」, 비었으면 「본인」(로그인 이름). 배경은 안 바꾼다. 카드 머리는 옅게 — 진한 남색은 환영카드 버튼만(친구).
- ⚠️ `nf_cards.reg_date` · `nf_people.name/target/stopped_at/helper_id/card_id` · `nf_helpers.name/resting` · `nf_guides.card_id/seq/name` · `nf_people.assigned_at/report_sent_at` · 배정 규칙(`nf-db.ts nfAssign`)을 바꾸면 `welcome-card.ts` 도 함께.
- 보낸 기록 `nf_welcome_sends`(SQL `supabase/newfamily_welcome.sql`) — 보낸 분은 이름 글자만. 개발 · 운영 적용 2026-12-29.
- 카드 모양 여섯(`WC_THEMES` 들꽃·백합·잎사귀 · 남색·청년·십자가 — 뒤 셋은 `img/frame/card-*.webp` 바탕 한 장 · Gemini 2026-12-30) · 섬김이 기본값 「{로그인 이름} 섬김이」 · 때는 고르기+직접 입력. 글꼴은 OFL 만(`files/fonts/` · 빙그레체는 수정·재배포 금지라 뺐다).
- 새가족 목록은 기기에 저장하지 않는다. 카드 그림은 폰 안에서만 만든다(아이폰은 누른 손길 안에서만 공유 창이 열려 미리 만든다).

## 여는 차례
- 2026-12-29 끝: 개인정보 안내 · 운영 SQL 셋 · 시크릿 `MENU_ACCESS_SECRET` · 화면 v3.858 · `api` 배포 · **`menuAccess="test"`**(🧪 시험 명단만 · 되돌리기 `"off"`).
- 2026-12-29 **`menuAccess="on"`**(친구 `/sql-migrate` — `test` 는 사역신청 시험 참여자만이라 넣은 14분 중 13분이 안 보였다) · 어드민에 넣은 분께만 보인다 · 운영 `menuList` 확인 · 되돌리기 `"test"`(또는 `"off"`).
- 남음: 실기기(확인 번호 · 카카오 확인 → 목록 → 공유 창).

## 「새가족 → 교육현황」 (2026-12-29)

환영카드와 같은 메뉴 권한(`welcome`). 최근 1년 새가족(가족 포함)의 교육중·통합교육·수료완료·교육중단을 체크한다(상태 차례는 설계 문서).
- 2차(12-29): 환영카드와 같은 틀(한 분에 한 카드 · 전화·문자·자세히 — `wcAct`·`wcMoreHtml` 을 함께 쓴다) · 이름 옆에서 상태 하나를 고른다(`nfCheckSet` = `{person_id, status}`). 등록카드 내용이 나가므로 개인정보 안내 세 곳과 함께 고친다.
- 저장은 `nf_app_checks`(`supabase/newfamily_check.sql`) · 액션 `nfCheckList`·`nfCheckSet`(`nf-check.ts`) · 화면 `js/nf-check.js`.
- ⚠️ **교회 어드민이 이 표를 읽는다**(단계 · 교구 배정 · 통계). 칸 이름을 바꾸거나 지우면 어드민이 먼저 깨진다.
- 설계: `docs/superpowers/specs/2026-12-29-newfamily-edu-check-design.md`

## 세 화면의 모양 (2026-12-30)
- 조회 조건 `.wc-search` · 결과 제목 `.wc-result` · 대표 카드(남색 띠) / 가족 카드 `.wc-sub`(금색 줄). 가족 묶음·카드 머리는 `welcome-card.js` 의 `wcGroups`·`wcCardTop` 을 세 화면이 함께 쓴다.
- 정보 수정(2026-12-30): 카드 「수정」 → 생년월일·세례(그분만) · 인도자·비고(가족 전체). 액션 `nfInfoSave` 가 어드민과 같은 표를 고친다(검사 규칙은 `nf-rules.ts` 와 짝) · 고친 분·때 `nf_cards.app_edited_by/at`(`supabase/newfamily_app_edit.sql`). 설계 `docs/superpowers/specs/2026-12-30-newfamily-info-edit-design.md`.

## 📇 새가족 카드 입력(2026-12-31)
- `js/nf-card.js` · `api/nf-card.ts`(`nfCardList`·`nfCardGet`·`nfCardSave`) · 권한은 환영카드와 같은 `welcome`. 설계 `docs/superpowers/specs/2026-12-31-newfamily-card-app-design.md`.
- ⚠️ 저장 규칙은 교회 어드민 `nf-rules.ts` `checkCard` 와 같은 것 — 한쪽을 바꾸면 다른 쪽도.
- ⚠️ 앱에서는 카드 · 이미 있는 가족을 지우지 않는다. 지우기 · 사진 · 섬김이 배정은 어드민.
