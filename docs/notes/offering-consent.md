# 헌금내역조회동의서 (2026-12 · 항존직 선거)

설계 `docs/superpowers/specs/2026-12-11-offering-consent-design.md` · 계획 `docs/superpowers/plans/2026-12-11-offering-consent.md`(둘 다 이 기능과 같은 푸시로 main 에 들어갔다).
종이 동의서와 함께 앱으로도 받는다 — 앱으로 내시면 종이는 따로 안 내도 된다. 앱은 동의를 받는 데까지, 헌금 내역 조회는 교회 사무실.
운영 반영 2026-12-11(v3.773 · api · 교회 어드민) · 명단이 빈 채로 올렸다(선관위 담당자가 명단·받는 기간을 넣으면 그 명단의 분들께만 보인다).
같은 날 친구 폰 확인 중 고침 — v3.774·v3.775: 한 화면에(위 제목줄 뺌 · 줄 간격 1.55 · 여백 · 큰 글씨에서도 조금만 커짐) · 「목적」 「범위」 「교구/목장」으로 짧게 · 귀중은 동의 체크 아래 두 줄 · 동의 일시 두 줄(날짜 / 시각) · 전화번호 치는 동안 「-」 저절로 · 동의서 판 `2026-12-v2` · 교회 어드민 「동의 취소」 · 「목적」「범위」 진한 글씨(v3.776) · 단추를 「새 소식」 맨 위로(v3.777 — 새 소식 차례를 글자로 보는 시험이 셋: home-groups · ministry-view-front · offering-consent-front).

## 어디에 무엇이
- 표·함수: `supabase/offering_consent.sql`(명단 `offering_consent_roster` · 기록 `offering_consent_records` · `oc_key` · `oc_roster_find` · `oc_roster_find_many` · `oc_roster_list`) — 모두 서비스 키만(공개 키는 42501).
- api: `supabase/functions/api/offering-consent.ts` — 성도님 액션 `ocVisible` · `ocStatus` · `ocSubmit` · `ocCancel`.
- 화면: 첫 화면 **「새 소식」 맨 위**(`HA_NEWS` 첫 줄 · v3.777 — 처음엔 「교회 생활」 끝) `open-offering-consent` · 지연 파일 `js/offering-consent.js` — 내기 전엔 동의서, 낸 뒤·다시 들어올 때는 「동의 확인」(동의 일시 = 서버 `record.at` 의 KST · 「동의한 곳 : 앱/종이」 · 종이는 「선거관리위원회 확인 : 날짜」만).
- 받는 기간: `app_config` `offeringConsent` = `{open, close}`(KST · 양 끝 포함) — 교회 어드민에서만 바꾼다.
- 담당자 화면: 교회 어드민 「선거 → 📝 헌금내역조회동의서」(역할 `election` · 상태 칸 「동의한 곳」 앱·종이·아직 · 종이 일괄 등록 · 엑셀로 받기 · 「기록 모두 지우기」 `ocWipe` 는 총괄만) — 그 저장소 `docs/notes/consent.md`.
- 개인정보 안내 네 곳: 공개 방침 1·3·4·5항 · `renderPrivacyInfo`(수집 항목 · 이용 목적) · `renderHelp` 🔒 · 교회 어드민 `privacy.html` 6절·12절 — 시험 `tests/offering-consent-privacy.test.cjs`(preflight) · 교회 어드민 `tests/consent-privacy.test.mjs`.
- 시험: `tests/oc-sql.test.cjs` · `tests/oc-api.test.cjs` · `tests/offering-consent-front.test.cjs`(모두 preflight) · 스모크 `tests/oc-smoke.sh`(개발 기본 · 44개 · 4분쯤 · `OC_ENV=prod` 는 없는 계정으로 읽기만 5개).

## ⚠️ 손대기 전에
- **명단이 곧 문이다.** 따로 스위치가 없다 — 명단이 비면 아무에게도 안 보인다. 시험은 명단에 한 줄 넣어서 한다.
- **맞대기(이름·교구·목장 줄이기)는 SQL `oc_key` 한 곳.** api·교회 어드민에서 따로 줄이지 말 것(두 저장소에 두 벌이면 갈라진다). 줄이는 법: NFC · 띄어쓰기 · 「교구」「목장」 끝 · 숫자 목장 앞 0 · **「남성」「남성1」「남성2」… → 「남성」**(앱 계정 목장은 숫자나 「남성」만 받는데 교적은 「소망-남성1」「소망-남성2」 — 2026-12-11 운영 전 리뷰).
- **철자만 다른 계정**(「홍 길동」·목장 「099」)이 새로 생겨도 같은 명단 줄에 닿는다(앱 identity_key 는 가운데 띄어쓰기·앞 0 을 남긴다). 그래서 ① 낸 계정(`by_key` = 지금 계정 `identity_key`, 또는 `user_identity_aliases` 로 이어진 계정)이 아니면 **전화번호를 주지 않는다**(`mine:false` · 뒷자리도 안 보임 — 뒷자리 4자리는 그분의 교회 생활 확인 번호) ② 교회 어드민 현황에 같은 열쇠의 앱 계정 수(`oc_roster_list` 맨 끝 칸 `app_accounts`)를 「있음 · 계정 N」으로 보인다. 철자만 바꾼 계정이 **먼저 내는 것**은 못 막는다 — 선관위가 「계정 N」·「교적 번호 다름」을 보고 전화로 확인한다.
- **기록에 `user_id` 가 없다**(일부러 — 누가 냈는지는 `by_key`: 앱은 낸 계정의 `identity_key` · 종이는 표시한 담당자 이름) — 그래서 `member_merge.sql` 에 이 표를 넣지 않는다. 계정을 지워도 기록은 남는다 → 삭제 요청(방침 5항 · 7일 안)을 받으면 교회 어드민에서 그 줄을 「빼기」(기록도 함께 지워진다).
- **제출 전에 한 번 더 묻는다**(친구 2026-12-15) — 「동의서를 제출할까요?」에 넣은 번호를 보여 주고 「제출」을 눌러야 보낸다. 동의서 글이 아니라 확인 창이라 `OC_FORM_VER` 는 올리지 않았다.
- **동의 취소(`ocCancel` · 친구 2026-12-15 — 12-11 의 「취소 없음」을 바꿨다).** 받는 기간 안에 · **앱으로 낸 계정(`mine`)만** 「동의 취소」를 눌러 기록을 지운다(「아직」으로 돌아가고 명단은 그대로 · 누가 취소했는지는 남기지 않는다). 종이 동의는 `paper-done` · 다른 계정이 낸 것은 `not-mine`. 화면의 「M월 D일까지 동의 및 취소」는 `ocStatus.close`(받는 기간)에서 나온다 — 날짜를 글에 박지 말 것. 이미 앱으로 낸 분의 `ocSubmit` 은 여전히 덮어쓰지 않는다. 번호를 고치려면 취소하고 다시. 교회 어드민 「동의 취소」(`ocRevoke`)·「빼기」는 그대로.
- **`OC_FORM_VER` 는 두 곳**(`js/offering-consent.js` · `supabase/functions/api/offering-consent.ts` — 지금 `2026-12-v3`) — 동의서 글을 고치면 판을 올리고 두 곳을 같이(시험이 맞대 본다) · 화면 푸시 **바로 뒤** api 도 올린다(그 사이 옛 화면은 `old-form`). 귀중 줄바꿈·줄 간격처럼 글자가 그대로인 고침은 판을 올리지 않는다.
- **한 화면에**(친구 2026-12-11): 393×753 · 아주 큰 글씨에서도 「첫 화면으로」 위에 다 들어오게 맞췄다 — 동의서에 줄을 더하면 다시 잰다(헤드리스 크롬으로 `.oc-paper` 마지막 줄 bottom 과 `.home-fab` top 을 견준다 · 입력칸 글자 16px 아래 금지).
- 확인 번호(`lifeError`)는 `ocStatus`·`ocSubmit` 에만 — `ocVisible` 은 첫 화면 단추용이라 안 본다(돌려주는 것은 `show` 하나).
- `oc_roster_list` 의 반환 꼴을 바꾸면 `create or replace` 가 안 된다 — SQL 파일처럼 `drop function if exists` 를 앞에 두고, 칸은 **맨 끝에만** 더한다(교회 어드민 옛 판이 앞 칸을 읽는다).
- 교적 대조 `phone_check`: `''`(입력 번호 없음 · 종이) · `none`(교적에서 못 찾았거나 찾은 교적에 번호가 없음 — 화면 「교적에서 확인 못 함」) · `same` · `diff`.
- 화면 글을 고치면 스킬 `copy-truth` — 개인정보 안내 네 곳을 같은 커밋 묶음에.
- 본인 확인의 세기: 전화번호 입력은 본인 확인이 아니다. 확인 번호 + 교적 번호 같음/다름 · 계정 수 표시까지. 문자 인증은 `docs/superpowers/specs/2026-10-18-household-sms-verify-design.md`.

## 운영에 올릴 때(2026-12-11 에 한 차례)
배포 가드는 운영 함수를 origin/main 과 같을 때만 올리므로 차례가 정해져 있다: 성경암송 SQL(`~/.gocheok-backup/supa-prod` · `sql-applied.py record --prod`) → 교회 어드민 역할 SQL(`~/.church-admin/supa-prod`) → 성경암송 화면(bump · main 푸시) → 성경암송 api(`deploy-fn.py api --prod`) → 교회 어드민 main 푸시 → **곧바로** `deploy-fn.py church-admin --prod`(Pages 보다 먼저 서게). 화면이 먼저 나가도 문이 닫혀 있다(서버에 액션이 없으면 「모름」 → 숨김 · 기간 설정이 없으면 show:false).
- 그날 운영 스모크: oc 5/0 · edu 13/0 · event 39/0(건너뜀 5) · **duty 10/7 — 실패 7은 모두 `pin-needed`**(확인 번호를 10-27 모두에게 켠 뒤로 「없는 계정」 시험 요청이 확인 번호 단계에서 먼저 막힌다 · 스모크 기대값이 낡은 것 · 이 기능과 무관).
- 교회 어드민 Pages 가 「Fetching artifact metadata failed」로 한 번 실패 → 5분 뒤 `gh workflow run deploy.yml --ref main` 한 번(메모리 `github-pages-artifact-race`).

## 선거가 끝나면
1. 총괄(친구)이 교회 어드민 「기록 모두 지우기」(「지움」 입력) — 명단·기록·받는 기간이 함께 지워진다. 그 뒤 다음 선거까지 코드는 그대로 둬도 아무에게도 안 보인다.
2. 선관위 담당자께 내려받은 엑셀 파일(이름 · 입력 번호)을 지워 달라고 전한다(교회 어드민 방침 12절).
3. 암호화 백업(`tools/backup-db.py`)에는 지우기 전 판이 남는다 — 「지웁니다」는 운영 DB 기준이다. 백업은 `docs/notes/backup.md` 의 지금 규칙대로.

## 📋 현황 보기(2026-12-12 · 설계서 §11)
- 선거관리위원회가 교회 어드민 「앱에서 현황을 볼 분」에 넣은 분(교구 계정 · 이름·교구·목장 열쇠)만 「새 소식」 동의서 아래 「📋 헌금내역조회동의서 현황」. 문은 `ocVisible.view`(기간과 상관없음) → 캐시 `oc-view-<user_id>`(`OC_VIEW_KEY` · 로그아웃 때 지움).
- 서버 `ocViewList`(확인 번호 필요) · SQL `supabase/offering_consent_viewers.sql`(표 `offering_consent_viewers` · `oc_viewer_find` · `oc_viewer_list` · `oc_view_list`).
- 조건: 동의 여부(전체 · 동의 · 아직) · 이름 찾기 · 이름순/교구순(새가족 없음). 칸: 이름 · 교구-목장 · 동의일 · 동의한 곳.
- ⚠️ 앱에 번호 · 시·분 · 교적 대조 · 앱 계정을 보내지 않는다(`ocViewRow` 가 다섯 칸만 옮긴다 · `tests/oc-api.test.cjs` ⑧).
- ⚠️ `ocVisible` 은 볼 분 함수가 실패해도 `show` 를 지킨다(`view` 칸만 뺀다) — 동의서 단추가 볼 분 일로 죽지 않게.
- **직분(2026-12-12)** — 교인명부에서 저절로(`oc_view_list` 의 `pos` · mok3 열쇠 · **목록에는 교인명부 글자 그대로**(장로 · 목사 …도 — 친구 「2」) · 갈리거나 못 찾으면 빈칸 · 명단 표에 칸 없음). 조건 「직분」 칩 줄은 성도 · 집사 · 권사 · 안수집사 넷뿐 · 이름 아래 작게. ⚠️ 교적 열쇠 법을 바꾸면 `oc_roster_list` 와 `oc_view_list` 두 곳을 같이(`tests/oc-sql.test.cjs` ⑨-5 가 본다).
- **성별(2026-12-15)** — `oc_view_list` 의 `sex` = 명단 칸 `offering_consent_roster.sex`(후보 명단의 구분 · 친구 「남 40 · 여 200」 · 운영 240줄은 SQL 로 채움) → 비어 있으면 교인명부 `gender`(직분과 같은 법 · 갈리거나 못 찾으면 빈칸). ⚠️ 교회 어드민 「명단에 더하기」는 sex 를 넣지 않는다 — 명단을 다시 올리면 SQL 로 다시 채워야 한다. · 「성별」 칩 줄(전체 · 남 · 여) · 목록에는 따로 안 적는다. 개인정보 안내 네 곳에 두 값의 출처.
- **직분(2026-12-15 친구 「모두 집사로」)** — 명단 칸 `offering_consent_roster.pos` 가 교인명부 직분보다 앞선다(240명 「집사」로 채움 · SQL). 「명단에 더하기」로 넣는 분은 비어 있어 교인명부 값이 나온다. 교인명부는 안 고친다.
- **생년(2026-12-15)** — 명단 칸 `offering_consent_roster.birth_year`(후보 명단 엑셀 · SQL 로 채움 · 교인명부에서 끌어오지 않음) · 이름 아래 「1975」(년생 글자 없이 · 12-15 친구) · 정렬 「생년순」(이른 해부터). 「명단에 더하기」는 넣지 않는다.
- 스모크 `tests/oc-smoke.sh` [7b] — 개발 57/0(2026-12-12) · 직분 넷 더해 61/0(교인명부 시험 줄을 큰 교인ID 로 넣고 지운다 — 없음 · 안수집사 · 갈림 · 장로).
