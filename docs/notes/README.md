# 노트 색인 (docs/notes/)

> **언제 읽나:** 어느 기능·도구를 **손대기 전에** — 해당 노트를 아래 표에서 찾는다. 「이 앱이 하는 일」도 이 문서 끝에 있다.
> 2026-12-22 — CLAUDE.md 에 있던 「어디에 무엇이 적혀 있나」 표와 「주요 기능」 절을 **한 글자도 안 고치고** 이리로 옮겼다(줄이기 전 CLAUDE.md 는 커밋 `04d5709`). CLAUDE.md 에는 ⚠️ 가 걸린 자리만 남겼다(상한 8,000자).
> 2026-12-25 — CLAUDE.md 에 사연을 쌓지 않는 까닭: 5만 자까지 불어 한 번 나눴다(2026-09-12 · 49,880자 → 15,521자 · 커밋 `a6bd0c91`). 그 뒤로도 세 번 더 덜어 냈다(10-12 · 12-16 · 12-22). CLAUDE.md 의 그 목록 이름은 「함정이 적힌 자리」로 바꿨다.

⚠️ **그 자리를 손대기 전에 해당 노트를 먼저 읽는다.** 여기 한 줄 요약만 보고 고치면, 그 노트에 적힌 「한 번씩 사고를 낸 자리」를 그대로 다시 밟는다.
⚠️ **노트를 새로 만들면 아래 표의 맞는 갈래에 한 줄(무엇을 손댈 때 | 읽을 것)을 더한다.** `python tools/preflight.py` 의 [색인] 이 노트마다 이 표에 있는지 본다 — 없으면 배포가 멈춘다. 기능을 만들거나 함정을 발견했을 때도 같다: **자세한 것은 노트에, 여기에는 한 줄 + 읽을 곳만**(CLAUDE.md 에는 더하지 않는다 — 이 표에서 ⚠️ 가 걸린 자리만 거기 「함정이 적힌 자리」 목록에 한 줄로 두고, 그 파일을 읽을 때만 필요한 주의는 `.claude/rules/` 에 둔다. CLAUDE.md 안의 ⚠️ 는 「한 번 어기면 사고인 규칙」에만 붙인다 — 2026-12-25 친구 결정).

| 무엇을 손댈 때 | 읽을 것 |
|---|---|
| 지나온 길 · **다음 작업·남은 일** · 앞으로 계획 | `docs/backlog.md` |
| **성도님 앱 — 암송 · 말씀** | |
| 암송·도전·복습 화면, 카드 입력, 단계 완료 창 | `docs/notes/memorize-flow.md` |
| **암송·도전·복습 저장**(2026-12-24 · 실패한 저장을 기기 기록함 `save-outbox:v1` 에 두고 다시 보낸다 · 고유 번호 `cid` — ⚠️ `challenge_log` 에 직접 넣지 말고 `challengeLogInsert` · 처음 보낸 기록에 기기 시각을 받지 말 것) | `docs/notes/save-outbox.md` |
| 📚 네비게이토 — 화면 이름 **「주제별 성경암송」**(`js/navi.js` · 10/13 열림) · ⚠️ 구절 번호 판정 둘(`isPsalmNo`·`isNonWeeklyNo`) · 진도 언어 `nvLang` 을 꼭 넘긴다 | `docs/notes/navigators.md` |
| 쉴만한 물가(시편·잠언·전도서 액자) | `docs/notes/psalm-still-waters.md` |
| 영어(NIV) 모드 | `docs/notes/english-niv.md` |
| 앨범 이어 듣기·TTS | `docs/notes/album-audio.md` |
| 오늘의 찬양(하루 한 곡·앱 안 유튜브 재생) | `docs/notes/today-song.md` |
| 순위·응원·「지금 N명」 | `docs/notes/ranking-cheer.md` |
| 🧑‍🤝‍🧑 성경 인물 찾기(2026-12-22 · 문 `PEOPLE_LIVE` 닫힘 + 🧪 · `js/bible-people.js` · ⚠️ CC BY-SA 출처 문구 지우지 말 것 · 개역개정 본문 금지) | `docs/notes/bible-people.md` |
| **성도님 앱 — 묵상 · 기도 · 함께 · 첫 화면** | |
| 매일 묵상 · **📤 보내기**(`MED_SHARE_OPEN`) · 🌿 날마다 배경(`MED_BG_OPEN` · 글자는 그림에 안 넣는다) | `docs/notes/meditation.md` · `docs/notes/prayer-book.md` 끝 「🌿 오늘의 묵상도 보내기」 |
| 💬 **카톡으로 묵상 받기**(문 `kakaoMemoOpen` · 카카오 앱 1639122 「성경말씀 암송 (고척교회)」 — 개발 · 운영이 같은 앱 · ⚠️ 카카오 연결 끊기(`/v1/user/unlink`) 금지 — 끄기 · 정리는 `talk_message` 동의 철회 + 줄 삭제 · 토큰 · 회원번호는 응답 금지) | `docs/notes/kakao-memo.md` |
| 🔒 **메뉴 권한**(어드민에서 미리 넣은 분만 · `maGuard` · 문 `menuAccess`) | `docs/notes/menu-access.md` |
| 🌱 **새가족 환영카드**(권한 메뉴 `welcome` · 새가족 이름을 다룬다 — 앱으로 가는 칸을 늘리지 말 것) | `docs/notes/newfamily-welcome.md` |
| 가정 축복 기도문 · **📤 보내기**(`PRAY_SHARE_OPEN` · ⚠️ 옛 이름 `PRAY_SHARE_PUBLIC` 금지 · 공유는 미리 만든 Blob 으로) | `docs/notes/prayer-book.md` 끝 「2026-11 보내기」 |
| 📿 **나의 기도제목 2027**(문 `prayerTopicsOpen` · 본인만 · ⚠️ 응답에 `user_id` 금지 · 변경 액션도 전체 목록을 돌려줌 · 지우면 정말 지움 — 방침이 그 말에 기댐) | `docs/notes/prayer-topics.md` |
| 🎓 💌 **말씀카드**(수험생 · 기념일 · 철 카드 — 문 `CARD_SHARE_OPEN`·`CARD_MORE_OPEN`·`CARD_TOPICS_OPEN` · 기간 `cardSeasons` · ⚠️ `// ⟪card-data⟫` 는 통째로 갈아 끼운다) | `docs/notes/occasion-card.md` |
| ✍️ **릴레이 성경쓰기**(문 `relayOpen` · ⚠️ 절 고르기는 SQL `relay_claim` · 본문 SQL 커밋 금지 · 따라 치기에 `readOnly` 금지) | `docs/notes/relay.md` |
| 💬 「내게 주시는 말씀」 **AI 에이전트**(문 `scAgent` · `sermon-agent.ts`·`js/sc-agent.js` · ⚠️ AI 부르는 시험 전에 친구께 수를) | `docs/notes/sermon-agent.md` |
| 게시판 글·답글·사진 | `docs/notes/board.md` |
| 첫 화면·묶음·색·아래 고정 단추 · 「새 소식」(`HA_NEWS`) · 「💬 나눔」 · 게시판 이름 「문의·응원·기도」 | `docs/notes/home-screen.md` 끝 「나눔」 |
| 🎆 **새해 첫 화면 격자**(`HOME_GRID` 꺼 둠 · **날짜 문 `HOME_GRID_FROM` = 2027-01-01 이 저절로 연다** — 안내 `guide/index.html` ② 걸음도 같은 규칙 · 두 곳 상수 같게 · `?home=grid`(미리 보기 · 그 폰에 고정) · `?home=reset`(고정 풀기)) · **격자 다듬기**(2026-12-24 · `HOME_GRID_STYLE` `"solid"`/`"card"` · 묶음 색 `HA_HUE` — ⚠️ 묶음표에 칸을 넣지 말 것) · 새해 스플래시(`NEWYEAR_COPY` · 임시 문구) | `docs/notes/home-screen.md` 끝 「새해 첫 화면」 |
| 「이번 주 말씀」 보내기(`VERSE_SHARE_OPEN` · 카카오 SDK) | `docs/notes/prayer-book.md` 끝 「📖 이번 주 말씀도 보내기」 |
| 디자인(A안 운영 중) — 화면별 롤백 상수 `*_LAYOUT` · ⚠️ 구절 띠(`.test-ref-sticky`)에는 아무것도 넣지 말 것(아이폰 앱이 읽는다) | `docs/notes/design-refresh.md` |
| **교회 일 — 사역 · 교육 · 행사 · 명부** | |
| 사역신청(2027) · 시험 참여자 · 🔔 새 신청 알림(app_config `ministryApplyNotify` — ⚠️ `ministryAdmins` 아님) | `docs/notes/ministry-2027.md` 「🔔 새 신청 알림」 |
| 2027 사역신청 — 진행 공유·기획(안)·어드민 안내 Word 문서(2026-09-20) | `docs/notes/2026-09-20-work-ministry-docx.md` |
| 사역관리 시험 사용 안내 PDF(2026-10-02 · 시험 참여자 + 사역 담당자 한 권 · A4 11쪽) | `docs/notes/2026-10-02-work-ministry-tester-guide.md` |
| 사역신청 **관리 화면**(단추·여백·구조 표준) | `docs/notes/ministry-admin-ui.md` |
| 첫 화면 「사역현황」 · 사역 이력 확인 · 정정 신청(2026-10-01 · 문은 사역신청과 하나) | `docs/notes/ministry-history-check.md` |
| 사역 이력(교회 어드민 「📜 사역 이력」) — 성경암송 `ministry_orders` 에 지난 해를 넣지 말 것 | `docs/notes/ministry-history.md` |
| 사역 통계(교회 어드민 「📊 사역 통계」 · 2026-10-06) | `docs/notes/ministry-stats.md` |
| 교육신청(2026-10-05 운영 · 2026-10-27 성도님께 열림 `eduOpen`) | `docs/notes/education.md` |
| 📝 **헌금내역조회동의서**(12/11 운영 · 📋 현황 보기 · ⚠️ 취소는 받는 기간 안 · 앱으로 낸 계정만(`ocCancel`) · 기록에 `user_id` 없음 · 맞대기는 SQL `oc_key` · 관리는 교회 어드민 「선거」) | `docs/notes/offering-consent.md` |
| 봉사 당번(2026-10-06 운영 · 문 닫힘 — 🧪만) — `duty_signups` 에 직접 쓰지 말 것 | `docs/notes/duty-roster.md` |
| 이벤트 명단(사순절·썸머·소책자·가을 동행) — 교회 어드민 「성경필사(암송)」으로 옮겼다 · `eventImport`·`eventSave`·`eventSetNote` 는 얼림 | `docs/notes/bible-events-admin.md` |
| 교인명부(어드민 · 2026-09-29 운영) · 「자세히」 창 사역·성경필사 탭 · 잇기 표 | `docs/notes/people-directory.md` · church-admin `CLAUDE.md` 「교인명부」 절 |
| **교회 어드민 · 관리자 화면** | |
| 교회 어드민(admin.onlybible.kr · 별도 저장소 `c:\Projects\church-admin`) — 카카오 로그인·담당자 승인, 관리 화면은 이쪽으로 옮기는 중(사역신청 관리는 2026-10-13 옛 화면을 걷어 옮김 끝) | 설계 `docs/superpowers/specs/2026-09-28-church-admin-design.md` · 그 저장소 `CLAUDE.md` |
| 관리 기능을 교회 어드민으로 옮기기(2026-10-08 결정) | `docs/notes/admin-migration.md` · `docs/backlog.md` 4-5 |
| 관리자 통계 '카드' 열 | `docs/notes/stats-admin.md` |
| 설교·찬양 관리(담당자 — 설교 올리기 · 찬양 · 2026-09-30 운영) | `docs/notes/sermon-staff-upload.md` |
| 연상 그림(담당자 ③ · Gemini · DB 그림이 옛 파일보다 앞섬) | `docs/notes/verse-image-staff.md` |
| 측정(카드 쓰임·전환율·열람 기록) · **보내기 · 게시판 이용 기록(2026-11-06 · feature_log 값 다섯 · 어린 부서 제외 · 교회 어드민 📊 통계 탭)** | `docs/notes/metrics.md` · `docs/superpowers/specs/2026-11-06-share-board-usage-log-design.md` |
| **서버 · 보안 · 운영 · 도구 · 인쇄물** | |
| 개발·배포 체크리스트 · 폴더(`자료/`)·사이트 목록 · 첫 실행 속도(글꼴 CSS) · 여러 세션 동시에 · 저장소 협업 · 가드 훅(`.claude/settings.json`) · 경로 조건 규칙(`.claude/rules/` — 붙는 때 · 무엇을 두나) · 판 번호·캐시태그 사연 | `docs/notes/dev-deploy.md` |
| 액션·테이블·시크릿 목록 | `docs/notes/backend-api.md` |
| 보안 점검(매주 자동 · 매달 손으로 — `tools/security-check.py` · 결과는 **저장소 밖** `C:\Projects\보안점검`) | `docs/notes/security-check.md` |
| 백업(`tools/backup-db.py --prod` → 저장소 밖 `C:\Projects\백업` · 작업 스케줄러 `gocheok-weekly-backup`) | `docs/notes/backup.md` |
| **반영 현황 한 장**(`python tools/status.py [--dev]` — 운영 화면 판·api 파일·문(스위치)·Actions 를 origin/main 과 견준다 · 「다름」이면 종료코드 1) | `tools/status.py` 머리 |
| **SQL 적용 기록**(SQL 을 넣은 뒤 `python tools/sql-applied.py record <파일> --dev\|--prod` · `status` — 운영 표 `schema_applied`) | `docs/notes/sql-applied.md` |
| **매일 점검**(`monitor.yml` 07:12 KST · 텔레그램 경보 · 관리자 암호가 아니라 전용 키 `MONITOR_KEY`) · **감시의 감시**(크론 `monitor-watch` · GitHub 60일 멈춤 대비) | `docs/notes/monitor-guard.md` |
| **화면 오류 모으기**(2026-10-12 운영 · **문 `errorLogOn` 닫힘** — 켜기 전에 개인정보 방침 세 자리를 먼저 · 표 `client_errors` 90일) | `docs/notes/client-errors.md` |
| 화면 캡처·안내 그림 만들기 | `docs/notes/capture-tools.md` |
| style.css 쓰이지 않는 규칙 걷기(2026-10 · 걷어 낸 모양을 되살릴 때 · 같은 정리를 다시 할 때) | `docs/notes/css-cleanup-2026-10.md` |
| 필요할 때 받는 화면 코드(지연 로딩 · 2026-10-12 — `index.html` 의 `<script>` 를 더하거나 뺄 때) | `docs/notes/lazy-load.md` |
| 사용 설명서·guide/·인쇄물 | `docs/notes/manual-guide.md` |
| 인쇄물(HTML → 크롬 → PDF)을 만들거나 고칠 때 — 조용히 틀어지는 자리 · 재는 법 · PDF 로 구울 때 | `docs/notes/print-layout-traps.md` |
| 필사 노트 신청 | `docs/notes/pilsa-orders.md` |
| 성경 필사노트(`bible-note/` · 만든 HTML·PDF·원문 커밋 금지 · 만들기 화면 `필사노트_화면.bat` · ⚠️ render·generate 는 고치지 않는다) | `docs/notes/bible-note.md` 「⚠️ 손대기 전에」 · 「만들기 화면」 |
| 성경 필사노트 표지 말씀 후보(개정개역4 · 책마다 · 2026-12-17) | `docs/notes/cover-verse-candidates.md` |
| 기독교 고전 소책자(2026-09-14 완료 · 다시 뽑을 때만) | `docs/notes/classics-booklet.md` |
| 말씀 암송 복습 수첩(A5 · 표지 한 장 컬러 + 속지 40쪽 흑백 중철 · `자료/booklet/generate_review.py` · 52주 말씀이 올라오면 다시 뽑는다 · 본문·PDF 커밋 금지 · 「분기」·주소·테두리 박스는 친구가 뺐다) | `docs/notes/review-booklet.md` |
| **스토어 · 앱 껍데기** | |
| 구글 출시 심사 전 고친 것(2026-10-01) — 어린 부서 **보호자 확인** · 게시판 **이용 규칙**·**🙈 가리기** · AI **답 알리기** · 방침의 유튜브 문구 | `docs/notes/store-review.md` · 결정 근거 `자료/store/README.md` 「구글 출시 심사 전 결정」 |
| 아이폰 앱(Swift)·「앱이면 …」 웹 코드·껍데기 판 표식 | `docs/notes/ios-app.md` |
| 안드로이드 앱(TWA)·위젯·플레이스토어(새 앱 `kr.onlybible.gocheok`) | `docs/notes/android-app.md` |

## 이 앱이 하는 일 (CLAUDE.md 「주요 기능」 에서 옮김 · 2026-12-22)

- **로그인(식별자 방식, 비번 없음):** 교구→교구·목장·이름 / 교회학교→부서·학년·이름. `users.identity_key`로 식별, 서버 기록 동기화
- **3단계 암송:** 보기 → 듣기(TTS) → 암송(1단계 25%·2단계 65%·3단계 전체 빈칸). 완료 시 이전/다시암송/다음
- **복습(간격반복):** 3단계 완료 구절을 주 단위로 다시 암송(reviews) — 2026-10-11 첫 화면 단추는 뺐다(코드는 남김). 읽을 것 `docs/notes/home-screen.md` 끝
- **주간 구절:** verses의 date 기준 이번 주 구절 배지
- **랭킹:** 말씀 도전 순위(ranking), 내 순위 바
- **푸시 알림:** Web Push(VAPID), pg_cron daily-push(20~23 UTC=아침) 발송, admin에서 testPush/sendPush
- **주간 리포트 메일:** Resend로 **매주 금요일 오전 8시**(cron job 7), 전주 금~이번주 목 범위. 신규참여자·주간참여자·누적참여자·주간활동 KPI + 주차별 그래프
- **딥링크:** `gocheok.onlybible.kr/?v=구절번호` → 로그인 없이 해당 구절 암송화면(startTest) 바로 진입 (말씀 아카이브 sermon.onlybible.kr에서 연동). `&lang=en`이면 영어(NIV) 모드로 진입
- **그 밖의 기능**(암송·도전 화면 · 앨범 이어 듣기 · 순위·응원 · 캡처 도구 · 게시판·🚩 신고 · 영어(NIV) · 오늘의 찬양 · 쉴만한 물가 · 축복 기도문 · 첫 화면)은 맨 위 표에서 문서를 찾아 **손대기 전에 읽는다.** 이 절에 있던 사연·⚠️ 는 2026-10-12 에 각 문서 끝 「CLAUDE.md 에서 옮김」 절로 옮겼다.
