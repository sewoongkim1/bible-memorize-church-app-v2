# 🔒 메뉴 권한 (암송앱 — 정해진 분만 쓰는 메뉴)

> **언제 읽나:** `api/menu-access.ts` · `js/menu-access.js` · `kakao/menu.*` 를 손보거나, 새 🔒 메뉴를 더할 때
> 설계 `docs/superpowers/specs/2026-12-29-app-menu-access-design.md`(끝의 「바뀜」이 지금 흐름)

- 총괄이 교회 어드민 「🔐 앱 메뉴 권한」에서 **미리 넣은 분만**. 성도님이 요청하는 화면은 없다. 넣지 않은 분께는 메뉴가 안 보인다.
- 첫 진입: 확인 번호를 지난 기기 + 방금(15분) 한 카카오 확인 → 그 카카오 계정이 연결된다. 그 뒤로는 그 계정만 · 바꾸셨으면 어드민 「연결 풀기」.
- ⚠️ `app_config.lifePin` 이 꺼져 있으면 확인 번호를 못 지나 **처음 연결이 안 된다**(개발 DB 에서 시험할 때 걸린다).
- 문 `app_config.menuAccess` — `off`(줄 없음) · `test`(사역신청 시험 명단만) · `on`. 말로 닫을 수 있고, 여는 것은 `/sql-migrate`.
- 새 🔒 메뉴: `app_menus` 에 한 줄 → 서버 데이터 액션 첫 줄에 `maGuard(body,"키")` → 첫 화면 단추는 `menuListCached().includes("키")`.
- ⚠️ 응답에 `user_id` · `kakao_key` 를 싣지 않는다. 카카오 연결 끊기(`/v1/user/unlink`)를 부르지 않는다. 시크릿 `MENU_ACCESS_SECRET` 을 바꾸면 모두 다시 확인·연결해야 한다.
- 액션: `menuList` · `menuAuthStart` · `menuAuthFinish` · `menuState` · `menuTestData`(api) · `appMenuList/Find/Add/Unlink/Remove`(church-admin · 총괄).
