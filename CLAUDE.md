# 고척교회 성경말씀 암송 앱 (v2 · gocheok.onlybible.kr)

고척교회 제자양육부 신앙운동팀의 **성경말씀 암송** 웹앱(로그인/회원용). v1(Google Apps Script+Sheets)을 계승해 백엔드를 **Supabase**로 전환한 2차 버전이며 **현재 운영 중**. v1 저장소(bible-memorize-church-app)는 이 앱으로 가는 **리다이렉트 껍데기**.

> ⚠️ **회원(로그인) 앱 수정은 이 v2 저장소만** 한다. (익명 앱은 요청 시에만)

## 어디에 무엇이 적혀 있나 (2026-09-12 — 두 겹으로 나눴다)

이 문서는 **지도**다. 매 세션이 통째로 읽으므로 짧게 둔다 — 기능별 상세 기록과 ⚠️ 함정은
`docs/notes/` 에 **한 글자도 안 버리고** 옮겼다(옮긴 커밋을 보면 원본이 그대로 있다).
⚠️ **그 자리를 손대기 전에 해당 문서를 먼저 읽는다.** 여기 한 줄 요약만 보고 고치면,
그 문서에 적힌 「한 번씩 사고를 낸 자리」를 그대로 다시 밟는다.

⚠️ **이 문서는 18,000자를 넘을 수 없다**(`preflight` 가 막는다). ⚠️ **새로 적을 때도 두 겹으로.** 기능을 만들거나 함정을 발견하면 **자세한 것은 `docs/notes/` 에** 적고,
여기에는 **한 줄 + 「손대기 전에 읽을 것」 링크**만, 표의 맞는 갈래에 더한다. 이 문서에 사연을 쌓으면 매 세션이 그만큼
더 읽게 되고, 정작 중요한 ⚠️ 가 묻힌다(2026-09-12에 5만 자까지 불어나 한 번 나눴다).

| 무엇을 손댈 때 | 읽을 것 |
|---|---|
| 지나온 길 · **다음 작업·남은 일** · 앞으로 계획 | `docs/backlog.md` |
| **성도님 앱 — 암송 · 말씀** | |
| 암송·도전·복습 화면, 카드 입력, 단계 완료 창 | `docs/notes/memorize-flow.md` |
| 📚 네비게이토 — 화면 이름 **「주제별 성경암송」**(`js/navi.js` · 10/13 열림) · ⚠️ 구절 번호 판정 둘(`isPsalmNo`·`isNonWeeklyNo`) · 진도 언어 `nvLang` 을 꼭 넘긴다 | `docs/notes/navigators.md` |
| 쉴만한 물가(시편·잠언·전도서 액자) | `docs/notes/psalm-still-waters.md` |
| 영어(NIV) 모드 | `docs/notes/english-niv.md` |
| 앨범 이어 듣기·TTS | `docs/notes/album-audio.md` |
| 오늘의 찬양(하루 한 곡·앱 안 유튜브 재생) | `docs/notes/today-song.md` |
| 순위·응원·「지금 N명」 | `docs/notes/ranking-cheer.md` |
| 🧑‍🤝‍🧑 성경 인물 찾기(2026-12-22 · 문 `PEOPLE_LIVE` 닫힘 + 🧪 · `js/bible-people.js` · ⚠️ CC BY-SA 출처 문구 지우지 말 것 · 개역개정 본문 금지) | `docs/notes/bible-people.md` |
| **성도님 앱 — 묵상 · 기도 · 함께 · 첫 화면** | |
| 매일 묵상 · **📤 보내기**(`MED_SHARE_OPEN`) · 🌿 날마다 배경(`MED_BG_OPEN` · 글자는 그림에 안 넣는다) | `docs/notes/meditation.md` · `docs/notes/prayer-book.md` 끝 「🌿 오늘의 묵상도 보내기」 |
| 가정 축복 기도문 · **📤 보내기**(`PRAY_SHARE_OPEN` · ⚠️ 옛 이름 `PRAY_SHARE_PUBLIC` 금지 · 공유는 미리 만든 Blob 으로) | `docs/notes/prayer-book.md` 끝 「2026-11 보내기」 |
| 📿 **나의 기도제목 2027**(문 `prayerTopicsOpen` · 본인만 · ⚠️ 응답에 `user_id` 금지 · 변경 액션도 전체 목록을 돌려줌 · 지우면 정말 지움 — 방침이 그 말에 기댐) | `docs/notes/prayer-topics.md` |
| 🎓 💌 **말씀카드**(수험생 · 기념일 · 철 카드 — 문 `CARD_SHARE_OPEN`·`CARD_MORE_OPEN`·`CARD_TOPICS_OPEN` · 기간 `cardSeasons` · ⚠️ `// ⟪card-data⟫` 는 통째로 갈아 끼운다) | `docs/notes/occasion-card.md` |
| ✍️ **릴레이 성경쓰기**(문 `relayOpen` · ⚠️ 절 고르기는 SQL `relay_claim` · 본문 SQL 커밋 금지 · 따라 치기에 `readOnly` 금지) | `docs/notes/relay.md` |
| 💬 「내게 주시는 말씀」 **AI 에이전트**(문 `scAgent` · `sermon-agent.ts`·`js/sc-agent.js` · ⚠️ AI 부르는 시험 전에 친구께 수를) | `docs/notes/sermon-agent.md` |
| 게시판 글·답글·사진 | `docs/notes/board.md` |
| 첫 화면·묶음·색·아래 고정 단추 · 「새 소식」(`HA_NEWS`) · 「💬 나눔」 · 게시판 이름 「문의·응원·기도」 | `docs/notes/home-screen.md` 끝 「나눔」 |
| 🎆 **새해 첫 화면 격자**(`HOME_GRID` 꺼 둠 · **날짜 문 `HOME_GRID_FROM` = 2027-01-01 이 저절로 연다** — 안내 `guide/index.html` ② 걸음도 같은 규칙 · 두 곳 상수 같게 · `?home=grid`(미리 보기 · 그 폰에 고정) · `?home=reset`(고정 풀기)) · 새해 스플래시(`NEWYEAR_COPY` · 임시 문구) | `docs/notes/home-screen.md` 끝 「새해 첫 화면」 |
| 「이번 주 말씀」 보내기(`VERSE_SHARE_OPEN` · 카카오 SDK) | `docs/notes/prayer-book.md` 끝 「📖 이번 주 말씀도 보내기」 |
| 디자인(A안 운영 중) — 화면별 롤백 상수 `*_LAYOUT` · ⚠️ 구절 띠(`.test-ref-sticky`)에는 아무것도 넣지 말 것(아이폰 앱이 읽는다) | `docs/notes/design-refresh.md` |
| **교회 일 — 사역 · 교육 · 행사 · 명부** | |
| 사역신청(2027) · 시험 참여자 · 🔔 새 신청 알림(app_config `ministryApplyNotify` — ⚠️ `ministryAdmins` 아님) | `docs/notes/ministry-2027.md` 「🔔 새 신청 알림」 |
| 사역신청 **관리 화면**(단추·여백·구조 표준) | `docs/notes/ministry-admin-ui.md` |
| 첫 화면 「사역현황」 · 사역 이력 확인 · 정정 신청(2026-10-01 · 문은 사역신청과 하나) | `docs/notes/ministry-history-check.md` |
| 사역 이력(교회 어드민 「📜 사역 이력」) — 성경암송 `ministry_orders` 에 지난 해를 넣지 말 것 | `docs/notes/ministry-history.md` |
| 사역 통계(교회 어드민 「📊 사역 통계」 · 2026-10-06) | `docs/notes/ministry-stats.md` |
| 교육신청(2026-10-05 운영 · 2026-10-27 성도님께 열림 `eduOpen`) | `docs/notes/education.md` |
| 📝 **헌금내역조회동의서**(12/11 운영 · 📋 현황 보기 · ⚠️ 성도님 앱에 취소 없음 · 기록에 `user_id` 없음 · 맞대기는 SQL `oc_key` · 관리는 교회 어드민 「선거」) | `docs/notes/offering-consent.md` |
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
| 액션·테이블·시크릿 목록 | `docs/notes/backend-api.md` |
| 보안 점검(매주 자동 · 매달 손으로 — `tools/security-check.py` · 결과는 **저장소 밖** `C:\Projects\보안점검`) | `docs/notes/security-check.md` |
| 백업(`tools/backup-db.py --prod` → 저장소 밖 `C:\Projects\백업` · 작업 스케줄러 `gocheok-weekly-backup`) | `docs/notes/backup.md` |
| **반영 현황 한 장**(`python tools/status.py [--dev]` — 운영 화면 판·api 파일·문(스위치)·Actions 를 origin/main 과 견준다 · 「다름」이면 종료코드 1) | `tools/status.py` 머리 |
| **SQL 적용 기록**(SQL 을 넣은 뒤 `python tools/sql-applied.py record <파일> --dev\|--prod` · `status` — 운영 표 `schema_applied`) | `docs/notes/sql-applied.md` |
| **감시의 감시**(크론 `monitor-watch` · GitHub 60일 멈춤 대비) | `docs/notes/monitor-guard.md` |
| **화면 오류 모으기**(2026-10-12 운영 · **문 `errorLogOn` 닫힘** — 켜기 전에 개인정보 방침 세 자리를 먼저 · 표 `client_errors` 90일) | `docs/notes/client-errors.md` |
| 화면 캡처·안내 그림 만들기 | `docs/notes/capture-tools.md` |
| 사용 설명서·guide/·인쇄물 | `docs/notes/manual-guide.md` |
| 필사 노트 신청 | `docs/notes/pilsa-orders.md` |
| 성경 필사노트(`bible-note/` · 만든 HTML·PDF·원문 커밋 금지 · 만들기 화면 `필사노트_화면.bat` · ⚠️ render·generate 는 고치지 않는다) | `docs/notes/bible-note.md` 끝 「만들기 화면」 |
| 기독교 고전 소책자(2026-09-14 완료 · 다시 뽑을 때만) | `docs/notes/classics-booklet.md` |
| **스토어 · 앱 껍데기** | |
| 구글 출시 심사 전 고친 것(2026-10-01) — 어린 부서 **보호자 확인** · 게시판 **이용 규칙**·**🙈 가리기** · AI **답 알리기** · 방침의 유튜브 문구 | `docs/notes/store-review.md` · 결정 근거 `자료/store/README.md` 「구글 출시 심사 전 결정」 |
| 아이폰 앱(Swift)·「앱이면 …」 웹 코드·껍데기 판 표식 | `docs/notes/ios-app.md` |
| 안드로이드 앱(TWA)·위젯·플레이스토어(새 앱 `kr.onlybible.gocheok`) | `docs/notes/android-app.md` |

## 폴더 — 참고·산출물은 `자료/` (2026-10-08)
화면이 안 쓰는 참고·산출물은 모두 `자료/` 아래다 — GitHub 에 올라가는 폴더(`marketing`·`ministry`·`store`·`psalm`·`migrate`·`booklet`·`navi`·`ai-ask`·`성경인물`·`옛화면`·`2027사역신청도움말`)와 이 PC 에만 두는 폴더(`education`·`newfamily`·`AppForm`·`Picture`·`당회보고` 등 — `.gitignore` 로 막았거나 아직 안 올린 것). **`자료/` 는 사이트로 안 나간다.**
- ⚠️ **화면이 부르는 파일을 `자료/` 에 두지 말 것** — localhost 에서는 열리고 운영에서만 404 가 난다. 화면용은 `img/`(그림 · `img/screenshots/` 는 manifest)·`files/`(내려받는 파일)에.
- ⚠️ 새 참고 폴더를 루트에 만들지 말고 `자료/` 아래에. 개인정보가 든 것은 `.gitignore` 에 **`자료/…` 경로로** 막는다(사이트에서 빠져도 GitHub 저장소는 공개다).
- `자료/booklet/`(소책자 생성기 · 2026-10-08 옮김)은 **코드·설정만** 올린다 — PDF·그림·만든 HTML 은 이 PC 에만 있다. 읽을 것 `docs/notes/classics-booklet.md` 끝.
- ⚠️ **사이트에는 화면이 쓰는 파일만 나간다(2026-10-08 · 808개 → 190개).** 목록은 `tools/site.py` 한 곳 — 루트의 화면 파일(html·js·css·json·그림·ics) + `js`·`img`·`music`·`files`·`guide`·`privacy`·`quiz`·`cert`·`install`(앱 설치 안내 · 2026-10-15 · `docs/notes/manual-guide.md` 끝)·`go`(인쇄물 QR 짧은 주소 → 유튜브 · 2026-10-28 · `go/README.md`)·`.well-known`. `CLAUDE.md`·`docs/`·`supabase/`·`tools/`·`tests/`·`자료/booklet/`·`bible-note/`·`android-app/`·`ios-app/` 는 주소로 안 열린다(GitHub 저장소는 여전히 공개). **새 화면 폴더를 만들면 `SITE_DIRS` 에 더할 것** — `preflight` [4] 가 src·href 는 잡지만 코드가 조립하는 주소는 못 본다. `python tools/site.py` 로 무엇이 나가는지 세어 볼 수 있다.

## 스택 · 도메인
- **Vanilla JS PWA**(프레임워크 없음) — `index.html` + `app.js`(대형 단일 파일) + `sw.js`
- **GitHub Pages** 배포: repo `sewoongkim1/bible-memorize-church-app-v2`, 도메인 **gocheok.onlybible.kr**(CNAME), push→Actions 배포
- 배포 규칙: **`python tools/bump.py` 한 번**이면 `?v=` 캐시태그(app.js·style.css·js/*.js) · 스플래시 `.splash-ver` +0.001 · app.js의 `APP_BUILD`가 함께 올라간다. 손으로 고치지 말 것 — 태그 하나를 빠뜨리면 옛 파일이 브라우저에 남는다.
  - 판 번호는 항상 **소수점 3자리**(예 `v3.000 → v3.001` · 절대 `v3.0`/`v3.01` 로 줄이지 않음).
  - 까닭과 사연 — 태그를 **하나만** 셈하는 것 · `?v=` 가 못 고르는 CDN 옛 파일과 `APP_BUILD` 안전장치 · 서비스워커 `no-store` — 은 `docs/notes/dev-deploy.md` 끝 「CLAUDE.md 에서 옮김 (2026-12-22)」.

## 백엔드 (Supabase 통합 프로젝트 `xnomlgydifiqiybervtf`)
성경암송·찬양·말씀 3앱이 공유하는 프로젝트. 이 앱은 Edge Function **`api`** 사용.
- 배포: `python tools/deploy-fn.py api --prod`(속은 `supabase functions deploy api --no-verify-jwt --project-ref xnomlgydifiqiybervtf` — 직접 부르지 말 것 · 아래 「개발 · 배포」 · 스킬 `fn-deploy`)
- **액션·테이블·시크릿 목록은 `docs/notes/backend-api.md`** — 원본은 `supabase/functions/api/index.ts` 의 `switch` 와 `supabase/schema.sql` 이다. 적어 둔 목록은 금세 낡으니 **다르면 코드가 맞다.**
- ⚠️ **순위·`mydays` 는 `challenge_log` 가 아니라 집계표 `daily_activity` 를 읽는다**(`daily-activity.sql` · 2,903ms → 516ms). 로그에 넣고 지우는 것은 트리거가 맞춰 주지만, **집계를 안 거치는 질의를 새로 짜면 숫자가 조용히 갈린다.** `monitor` 가 매일 `v2_activity_drift()` 로 대조한다.
- ⚠️ **크론 여섯(아침 알림 넷 · 주일 말씀 · 주간 리포트)은 2026-10-12 부터 단계로 Vault 내부 키로 옮긴다**(`supabase/push_report_cron.sql` · api `INTERNAL_CRON_OK` · `cronOnly` — 내부 키 길은 본문을 크론의 꼴로 다시 만든다). **옛 크론 SQL 넷은 되살리지 말 것**(관리자 암호가 크론 명령에 다시 들어간다). 읽을 것 `docs/notes/backend-api.md`

## 주요 기능
- **로그인(식별자 방식, 비번 없음):** 교구→교구·목장·이름 / 교회학교→부서·학년·이름. `users.identity_key`로 식별, 서버 기록 동기화
- **3단계 암송:** 보기 → 듣기(TTS) → 암송(1단계 25%·2단계 65%·3단계 전체 빈칸). 완료 시 이전/다시암송/다음
- **복습(간격반복):** 3단계 완료 구절을 주 단위로 다시 암송(reviews) — 2026-10-11 첫 화면 단추는 뺐다(코드는 남김). 읽을 것 `docs/notes/home-screen.md` 끝
- **주간 구절:** verses의 date 기준 이번 주 구절 배지
- **랭킹:** 말씀 도전 순위(ranking), 내 순위 바
- **푸시 알림:** Web Push(VAPID), pg_cron daily-push(20~23 UTC=아침) 발송, admin에서 testPush/sendPush
- **주간 리포트 메일:** Resend로 **매주 금요일 오전 8시**(cron job 7), 전주 금~이번주 목 범위. 신규참여자·주간참여자·누적참여자·주간활동 KPI + 주차별 그래프
- **딥링크:** `gocheok.onlybible.kr/?v=구절번호` → 로그인 없이 해당 구절 암송화면(startTest) 바로 진입 (말씀 아카이브 sermon.onlybible.kr에서 연동). `&lang=en`이면 영어(NIV) 모드로 진입
- **그 밖의 기능**(암송·도전 화면 · 앨범 이어 듣기 · 순위·응원 · 캡처 도구 · 게시판·🚩 신고 · 영어(NIV) · 오늘의 찬양 · 쉴만한 물가 · 축복 기도문 · 첫 화면)은 맨 위 표에서 문서를 찾아 **손대기 전에 읽는다.** 이 절에 있던 사연·⚠️ 는 2026-10-12 에 각 문서 끝 「CLAUDE.md 에서 옮김」 절로 옮겼다.

## 관리자 (통합 허브)
`gocheok.onlybible.kr/admin.html` = 허브(비번1개→authCheck→도구 버튼, sessionStorage `admin-pw` 공유):
⚠️ **관리 기능은 모두 교회 어드민(admin.onlybible.kr)으로 옮기고, 앱(이 저장소)에서는 관리 기능을 모두 뺀다(2026-10-08 친구 결정 · 추후 작업).** 그래서 **이 관리자 화면들에 새 기능을 더하지 말 것** — 새 관리 기능은 교회 어드민에 만든다. 옮길 목록·차례는 `docs/backlog.md` 4-5.
- `admin-stats.html` — 성경암송 통계·알림발송·주간리포트·게시판
- **걷은 것(2026-10-13 · 교회 어드민으로 옮긴 화면):** `admin-ministry.html`(사역신청 · 사역 암호 걷음 · 담당자용 사역 액션 얼림 — `docs/notes/ministry-2027.md` 끝 절) · `admin-praise.html`+`praise-api.js`·`praise-config.js`(찬양 아카이브) · `admin-event.html`(이벤트 명단 · 자격 인정은 친구 「나중에」) · `admin-sermon-chat.html`(말씀 질문 기록·색인). ⚠️ **교회 어드민으로 가는 타일·카드·단추는 두지 않는다**(2026-10-13 친구 · v3.614 — 담당자는 admin.onlybible.kr 로 직접 들어간다 · 허브·admin-stats·앱 「🔒 관리」 모두 걷음). 남은 화면 걷기는 `docs/notes/admin-migration.md` 끝
  ⚠ 찬양 한글 이름은 **완성형(NFC)으로 통일**한다(교회 어드민 🎵 찬양 아카이브에서도) — 맥에서 온 자모분리(NFD)가 섞여 찬양대가 콤보에 두 번 뜨고 48곡이 성도님 앱 필터·검색에서 빠졌다(`docs/analysis/2026-09-20-praise-choir-nfc-nfd-duplicate.md`)
- `admin-sermon.html` → **설교·찬양 관리**(`admin-stats.html?only=sermon`) — 담당자 전용 암호 + 역할 `content`. ⚠️ 담당자 암호를 관리자 암호와 같게 넣으면 담당자가 관리자가 된다. 읽을 것 `docs/notes/sermon-staff-upload.md`
- (옛 방식) 확장: admin.html의 `TOOLS` 배열에 한 줄 추가 — ⚠️ 위 2026-10-08 결정으로 **새 도구는 여기에 더하지 않는다**(교회 어드민에)

## 모니터링
`.github/workflows/monitor.yml` — 매일 07:12 KST monitor 액션 점검, 문제 시 텔레그램 경보. weekly_test/force_alert 수동 실행 입력 있음(diag_send 는 2026-10-13 뺌). 관리자 암호가 아니라 점검 전용 키 `MONITOR_KEY` 로 부른다(`docs/notes/backend-api.md` 「기계 호출자」). push_log 기록.

## 첫 실행 속도 (2026-08-27)
⚠️ **글꼴 CSS는 절대 `rel="stylesheet"`로 두지 말 것.** 한글 웹폰트 넷을 부르면 구글이 돌려주는 CSS 하나가 **765KB**다(app.js 523KB + style.css 273KB보다 크다 — 한글은 조각이 597개, `@font-face`가 1,107개라 그렇다). 그걸 그대로 두면 **다 받을 때까지 스플래시조차 안 뜬다** — 처음 설치한 분이 느린 통신에서 흰 화면만 본다(테스터 제보로 발견).
→ `media="print" onload="this.media='all'"` 로 받아 두었다가 나중에 적용한다. `display=swap`이라 그전까지는 기기 기본 글꼴로 보이고 준비되면 바뀐다. `<noscript>` 폴백을 함께 둔다. `fonts.gstatic.com` **preconnect**도 필요하다(폰트 파일은 거기서 온다).
→ 쓰지 않는 굵기는 뺀다(`font-weight:300`은 한 곳도 안 써서 뺐다 · 765→672KB).
→ **서버는 범인이 아니었다** — `getVerses`는 0.22~0.36초이고 인트로 슬라이드와 병렬로 돈다. 느리다는 제보가 오면 **글꼴부터** 볼 것.

## 개발 · 배포 (자세한 것 `docs/notes/dev-deploy.md`)
- **운영은 `gocheok.onlybible.kr` 하나**, 그 밖의 주소는 모두 개발 DB(`js/config.js` 가 고른다 · 화면에 「개발 DB」 띠).
- **화면:** localhost 확인 → `python tools/bump.py`(손으로 고치지 말 것) → 커밋·푸시=배포 → 이번 판 표식 확인. 차례는 스킬 `release`.
- ⚠️ 새 글자색을 `--navy`·`--gold`·`--green`·`--error`·`var(--white)` 로 쓰면 `.dark` 짝을 같이 둔다.
- **Edge Function:** 개발 먼저 · `tools/deploy-fn.py` 로만(Supabase CLI 로 직접 올리기 금지) — 스킬 `fn-deploy`.
- **SQL:** 개발 먼저 · 운영은 되돌릴 수 없다 — 스킬 `sql-migrate`.
- **깨진 판은 배포되지 않는다:** `python tools/preflight.py`(Actions · pre-push 훅). 준비물이 필요한 검사는 넣지 말 것.

## 다음 작업
**목록은 `docs/backlog.md` 6장**(할 일 · 남은 일 · 보류). 새 할 일도 끝난 일도 거기에만 적는다.

## 보안 · 새어 나가는 길 (2026-08-25)
이 API는 **JWT가 없다**(`--no-verify-jwt`). 클라이언트가 준 `user_id`를 그대로 믿으므로 **남의 `user_id` 하나면 그 사람 행세가 된다**(게시판 글쓰기·진도 저장·순위 응원·필사 신청). 공개 키는 앱 코드 안에 있어 누구나 가진 것이나 같다. 그래서 `user_id`는 **어떤 응답에도, 어떤 표·뷰에도** 노출되면 안 된다.
- ⚠️ **뷰(view)는 RLS 대상이 아니다.** 만든 사람(postgres) 권한으로 실행되어 밑 테이블의 RLS를 지나간다 — `anon`·`authenticated`에게 SELECT 권한이 남아 있으면 PostgREST가 그대로 내보낸다. Supabase 표 목록의 **UNRESTRICTED 표시**가 그 뜻이다. 뷰를 만들면 **반드시** `revoke all ... from anon, authenticated` + `security_invoker = on`.
- ⚠️ **표를 새로 만들면 `enable row level security`를 그 자리에서 켠다.** `event_entries`가 그걸 빠뜨려 `user_id` 47건이 공개 키로 읽혔다.
- 2026-08-25에 막은 것: `v_ranking_all`(133행 · user_id·이름·교구·목장) · `event_entries`(47행 · user_id) · `v_verse_status`(34행 · 개인정보 없음). → `supabase/security_close_public_views.sql`
- **점검하는 법:** 공개 키로 `GET {URL}/rest/v1/{이름}?select=*&limit=1`. 행이 오면 열려 있는 것이다. 나머지 표는 모두 RLS로 막혀 있었다.
- ⚠️ **2026-09-28 부터 운영에 카카오 로그인이 켜졌다(교회 어드민).** 이제 `authenticated` = **카카오 계정만 있으면 누구나**다.
  새 표·뷰·함수·storage 정책을 **`TO authenticated` 로 열지 말 것**, revoke 는 `anon`·`authenticated` **둘 다**.
  같은 프로젝트의 다른 앱(digest.onlybible.kr · `memos` 등 다섯 표)은 그 앱 허가 명단 `legacy_app_users` 로 묶어 두었다.
  바꾼 뒤엔 `c:\Projects\church-admin\supabase\sql\check-authenticated-exposure.sql` 을 운영에서 돌려 **0행**인지 본다.

## 여러 세션 · 협업 (자세한 것 `docs/notes/dev-deploy.md`)
- ⚠️ 여러 세션이 같은 저장소에서 일한다. `git add -A` 금지 · 남도 고치는 파일은 `git apply --cached` 로 내 헝크만 · 커밋 직전 `git diff --cached`.
- ⚠️ **push 가 곧 배포** — 미완성 기능은 처음부터 노출 게이트(스킬 `gated-feature`). 함수 배포는 작업 트리를 올리므로 `git status` 먼저.
- ⚠️ 배포 순서: 새 표+새 액션은 **표 먼저**, 이미 쓰는 표에 칸·행 추가는 **코드 먼저**.
- 협업자(`uichan8`)는 PR, 친구는 그대로 푸시. `bump.py` 는 PR 에 넣지 않는다. ⚠️ main 보호는 저장소 시크릿을 지키지 못한다.

## 개인정보 (2026-08-24)
공개 방침은 **`privacy/`**(gocheok.onlybible.kr/privacy/) 한 곳이다 — 로그인 없이 열려야 플레이스토어 심사에 낼 수 있다. 앱 안 개인정보 화면의 「📄 전체 안내 보기」가 같은 곳을 가리키니 **문구를 고칠 때 두 곳을 함께** 본다. 삭제 요청은 이메일(sewkim00@gmail.com)·게시판·교회 사무실(02-2686-5871~3)·로비 넷. **담당자 휴대폰 번호는 싣지 않는다**(수집 로봇이 HTML 주석까지 읽는다). ⚠️ **모으는 것을 하나라도 빠뜨리면 그게 심사 반려 사유이고, 성도님께 사실이 아닌 말을 한 것이 된다** — 2026-08-24에 도움말이 「연락처는 받지 않습니다」(필사에서 받는다)·「교회 내부 시트에 저장」(v1 이야기)·「다른 시스템과 연동하지 않아요」(질문 글이 AI로 간다) 셋을 틀리게 적고 있었다.

## 참고
- 형제 앱: 찬양 `c:\Projects\praise-songs`(worship.onlybible.kr), 말씀 `c:\Projects\gocheok-sermons`(sermon.onlybible.kr) — 각 CLAUDE.md 참고
- **설교 URL을 받아 반영하는 절차**: `c:\Projects\gocheok-sermons\docs\설교-url-반영-절차.md`(스킬 `reflect-sermon`도 있음) — 이 저장소 세션에서는 그쪽 CLAUDE.md가 자동으로 안 읽히므로 여기 적어 둔다
