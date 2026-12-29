# 새가족 환영카드 (암송앱 「새가족 → 환영카드」)

> **언제 읽나:** `js/welcome-card.js` · `api/welcome-card.ts` 를 손보거나, 교회 어드민의 `nf_*` 표 칸을 바꿀 때
> 설계 `docs/superpowers/specs/2026-12-29-newfamily-welcome-card-design.md` · 계획 `docs/superpowers/plans/2026-12-29-newfamily-welcome-card.md`

- 권한 메뉴 `welcome` — 문 `app_config.menuAccess` + 카카오 확인 + 교회 어드민 「🔐 앱 메뉴 권한」 승인. 승인받은 분은 목록 전체를 본다.
- 액션 `welcomeList` · `welcomeSent`. 첫 줄에서 `maGuard(body,"welcome")`. 앱으로 가는 칸은 `id·name·regDate·helper·sentOn·sentBy` 뿐 — 전화 · 주소 · 생일 · 사진은 읽지도 않는다.
- 목록 = 수료 대상 · 중단 안 함 · 카드 쓴 날 최근 92일.
- ⚠️ `nf_cards.reg_date` · `nf_people.name/target/stopped_at/helper_id/card_id` · `nf_helpers.name` 을 바꾸면 `welcome-card.ts` 도 함께.
- 보낸 기록 `nf_welcome_sends`(SQL `supabase/newfamily_welcome.sql`) — 보낸 분은 이름 글자만. 개발 적용 2026-12-29 · **운영 미적용**.
- 새가족 목록은 기기에 저장하지 않는다. 카드 그림은 폰 안에서만 만든다(아이폰은 누른 손길 안에서만 공유 창이 열려 미리 만든다).

## 여는 차례 (남은 일)
1. 개인정보 안내: `privacy/` · 앱 안 안내 · 도움말 · 교회 어드민 `privacy.html` 새가족 항목
2. `/sql-migrate`(`app_menu_access.sql` → `member_merge.sql` → `newfamily_welcome.sql`) → 운영 시크릿 `MENU_ACCESS_SECRET` → `/fn-deploy` → `/release`
3. `menuAccess="test"` 로 실기기(카카오 확인 → 요청 → 승인 → 공유 창) → 새가족팀 승인 → `on`
