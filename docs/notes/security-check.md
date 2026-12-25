# 보안 점검 — 무엇을, 얼마나 자주, 어떻게 (2026-10-08)

성경암송(이 저장소)과 교회 어드민(`c:\Projects\church-admin`)을 **한 번에** 본다.
같은 Supabase 프로젝트를 쓰고, 한쪽에서 연 구멍이 다른 쪽 자료를 내보내기 때문이다.

범위 밖: dimode(교인 사진 서버 — 우리가 손댈 수 없다) · 형제 앱(찬양·말씀·digest)의 코드.
다만 **DB 권한**은 같은 프로젝트라 그 앱들의 표도 함께 걸린다.

## 세 가지 주기

| 주기 | 누가 | 무엇 | 어떻게 |
|---|---|---|---|
| **매주** 월 07:40 | GitHub Actions | 「위험」만 — 공개 키로 행이 오는 표 · 응답에 실린 `user_id` · 저장소의 키 · 열리면 안 되는 주소 | `.github/workflows/security-check.yml` · 나오면 텔레그램 경보 |
| **매달** 첫 주 | 친구 + Claude | 「검토」까지 — 새 액션 · 새 표 · 새 문서 파일 · HTML 끼워 넣기 자리 | `python tools/security-check.py` → 결과 파일을 보고 하나씩 판정 → `--accept` |
| **분기** · 큰 기능을 연 뒤 | Claude(코드 읽기) | 기계가 못 보는 것 — 아래 「손으로 보는 것」 | 이 문서의 목록을 차례로 |

## 돌리는 법

```bash
python tools/security-check.py              # 운영 DB(공개 키 · 읽기만) + 두 저장소의 origin/main
python tools/security-check.py --history    # git 이력까지(달에 한 번이면 된다)
python tools/security-check.py --env dev --probe-guards   # 틀린 암호로 관리자 액션 86개를 불러 본다(개발에서만)
python tools/security-check.py --accept     # 지금 나온 것을 「본 것」으로 — **하나씩 판정한 뒤에만**
```

- 결과는 `C:\Projects\보안점검\결과\날짜-prod.md`, 「본 것」 목록은 `C:\Projects\보안점검\baseline.json`.
- ⚠️ **둘 다 저장소에 넣지 않는다.** 이 저장소는 공개다 — 「여기가 열려 있다」를 적은 파일을 GitHub 에서 누구나 읽는다.
  같은 까닭으로 Actions 기록에도 내용을 찍지 않는다(`--ci`). 사이트에는 2026-10-08 부터 화면 파일만 나가고(`tools/site.py`),
  D 절이 `CLAUDE.md`·`docs/`·`supabase/`·`자료/` 가 도로 열리지 않는지도 함께 본다.
- ⚠️ **작업 폴더가 아니라 `origin/main` 을 읽는다.** 공유 체크아웃은 수백 커밋 뒤처져 있기 일쑤다
  (2026-10-08 — 252커밋 뒤의 폴더를 읽고 액션 164개를 134개로 셌다).
- 끝 코드: 새로 나온 「위험」·「검토」가 있으면 1. `--ci` 는 「위험」만 본다.

## 기계가 보는 일곱 절

| 절 | 보는 것 | 등급 |
|---|---|---|
| A | SQL·코드에서 모은 표·뷰 이름마다 공개 키로 `?select=*&limit=1` · storage 칸의 파일 목록 | 행이 오면 검토, 민감한 칸이 있으면 **위험** |
| B | `api` 의 액션마다 암호 확인이 있나(관리자·담당자 / 내부 / user_id / 공개) · 교회 어드민 `ACTION_ROLES` · 공개 읽기 액션 응답에 `user_id`·`phone` 이 실려 나오나 | 암호 없는 액션은 검토, 응답에 실리면 **위험** |
| C | 추적 파일의 키 모양(Supabase secret·service_role JWT·PEM·GitHub·Anthropic·Google·텔레그램·Resend) · 키 파일 이름 · 표·문서 파일 · 휴대폰 번호 5개 이상 · (`--history`) 이력 | 키는 **위험**, 나머지 검토 |
| D | 두 사이트에서 `/.env` · `/.git/config` · `/migrate/v1dump.json` 같은 주소가 열리나 | 열리면 **위험** |
| E | SQL 파일 기준 — RLS 를 안 켠 표 · `security_invoker`/revoke 없는 뷰 · `to authenticated` · revoke 없는 SECURITY DEFINER | 검토 |
| F | `innerHTML` 류가 지난번보다 늘어난 파일 · 바깥 스크립트 | 검토 |
| G | **운영에 올라간 함수**(`api`·`mcp`·`church-admin`)를 임시 폴더에 내려받아 저장소와 파일마다 대조 — supabase CLI 로그인이 있는 PC 에서만(Actions 는 건너뛴다) | 다르면 검토 |

- **A 의 「빈 응답」은 「막혔다」가 아니다.** RLS 로 걸러진 것과 「열려 있는데 표가 비어 있는 것」을 공개 키로는
  못 가린다. 진짜 상태는 교회 어드민의 `supabase/sql/check-authenticated-exposure.sql`(운영에서 **0행**)이 본다.
- **B 의 분류는 「함수 몸통에 확인 함수 이름이 있나」다.** 확인이 맨 앞에 있는지, 확인 전에 무슨 일을 하는지는
  못 본다. 그래서 `--probe-guards`(틀린 암호로 실제로 불러 본다)가 따로 있고, **개발에서만** 돈다.
- **G 가 「다르다」고 하면 둘 중 하나다.** 커밋은 했는데 아직 안 올린 것이거나, 낡은 체크아웃에서 올려 액션이 빠진 것이다.
  뒤쪽이면 B·E 가 본 코드와 실제로 도는 코드가 다르다 — 점검 결과를 믿기 전에 이것부터 맞춘다.
  (2026-10-08 첫 대조: 26개 가운데 `api/index.ts` 의 주석 한 줄만 달랐다 — 그날 폴더를 `자료/` 로 옮긴 것)
- **E 는 파일을 읽는 것이지 DB 를 보는 것이 아니다.** SQL Editor 에 손으로 넣고 파일로 안 남긴 것은 안 보인다.

### 헛걸렸던 것(고쳐 둠 — 같은 모양이 또 나오면 여기부터)
- `needs.phone: false` — 「번호를 받는다」는 깃발이다. 참·거짓 값은 넘긴다.
- `.replace(/-----BEGIN PRIVATE KEY-----/, "")` — 머리글을 떼어 내는 코드다. 다음 줄에 base64 몸통이 있을 때만 키로 본다.
- `foreach t in array[...] loop execute format('alter table public.%I enable row level security', t)` — 반복문으로 켠 RLS.
- `const isAdmin = !adminError(b)` — 거절이 아니라 「관리자면 숨긴 글도 본다」는 갈래다. 이런 액션은 「공개(관리자면 더 봄)」로 따로 센다
  (`boardList`·`eventOpenList` 가 틀린 암호 시험에서 「통과」로 걸렸었다 — 볼 것은 **관리자 갈래에서만 나가야 할 것이 공개 갈래로 새는가**다).
- 이력 검사에 `service_role` 낱말을 넣으면 `grant … to service_role` 이 든 커밋이 전부 걸린다.

## 손으로 보는 것 (기계가 못 본다)

매달 결과의 B 절이 **이 목록의 재료**다 — 새 액션이 뜨면 그 액션만 아래 질문에 넣어 보면 된다.

1. **`user_id` 를 받는 액션(2026-10-08 에 51개)** — 남의 `user_id` 를 넣으면 그분 기록을 읽거나 바꿀 수 있나.
   이 API 는 JWT 가 없어 `user_id` 가 곧 신원이다. 그래서 진짜 질문은 「`user_id` 가 어디서 새나」다 —
   응답 · 뷰 · 로그 · 알림 글 · 내려받기 파일.
2. **암호 없이 부르는 액션(20개)** — 돈이 드는 것(`passageHelp`·`passageHelpAll`·`sermonChat` — AI 호출),
   쓰는 것(`boardUpload`·`removePush`·`sermonAnswerReport`), 횟수 제한이 있나.
3. **`login`** — 이름·소속만 알면 그분 계정으로 들어가 `user_id` 를 받는다. 모르는 이름이면 계정을 만든다
   (`login` → `member_login` RPC · `supabase/member_profile.sql` — 비번이 없어 로그인이 곧 가입이다).
   → 대량으로 만들기 · 남의 기록 받기.
   ⚠️ **그래서 「로그인한 성도만」·「`user_id` 를 받아라」는 공개 액션을 막는 통제가 못 된다** — 공개 키를 가진 누구든
   아무 이름으로 `login` 을 한 번 더 부르면 통과한다(요청이 하나 늘 뿐이다). 확인 번호(`lifePin`)를 켜도 같다 —
   새로 만든 계정은 번호도 스스로 정한다(`lifePinSet`). 고칠 안을 낼 때 **「로그인 요구」를 선택지로 내놓지 않는다**
   (2026-09-10 이벤트 명단 `eventRosterPublic` 무인증 지적에 「로그인한 성도만 받게」를 권했다가 검증기 셋이 모두
   이 까닭으로 반증했다).
   공개로 나가는 개인정보를 줄이는 **실제 수단은 넷**이다 — ① 화면이 안 쓰는 칸을 응답에서 뺀다(내보낼 칸을 손으로 못 박는다)
   ② 공개 기간을 둔다(`list_until` 같은 날짜 문) ③ 담당자만 보게 한다(이 앱 안에서는 관리자 암호 `adminError` ·
   새로 만드는 관리 기능은 교회 어드민 쪽) ④ `privacy/` 에 공개 사실을 적는다.
   `user_id` 를 응답에 싣지 않는 규칙은 그대로다(남 행세를 막는 것은 별개 문제).
   (2026-12-25 자동 메모리 「로그인은 통제가 아니다」를 이리로 옮겼다.)
4. **암호 셋**(`ADMIN_SECRET`·`MINISTRY_SECRET`·`CONTENT_STAFF_SECRET`) — 틀린 횟수 제한 · 비교가 일정 시간인가 ·
   담당자 암호가 관리자 암호와 같게 들어가 있지 않나 · `sessionStorage` 에 남는 것 · 세 앱이 함께 쓰는 관리자 암호를 바꾼 날.
5. **교회 어드민 역할** — `ACTION_ROLES` 는 문 하나다. 그 안에서 「맡은 것만」(`not-assigned`·`chief-only`)을
   액션마다 다시 보는가 · 승인 전·정지된 계정이 `me`·`register` 로 무엇을 얻나 · 총괄 전용이 화면에서만 숨겨지지 않았나.
6. **XSS** — F 절이 늘었다고 한 파일에서, 새 `innerHTML` 에 성도님이 쓴 글(이름·게시판·메모·사역 한마디)이
   `esc()` 없이 들어가나. **관리자 화면이 먼저다** — 거기서 터지면 `sessionStorage` 의 관리자 암호가 나간다.
7. **사진 올리기** — 파일 종류·크기를 서버가 보나 · EXIF GPS · 칸이 공개인데 주소를 짐작할 수 있나.
8. **Actions·시크릿** — 저장소 시크릿이 Environment 밖에 남았나 · 협업자 권한 · 새 워크플로가 시크릿을 `echo` 하나.
9. **내부 액션 7개**(`internal…`) — `x-internal-key` 를 일정 시간 비교로 보나 · 크론 키가 Vault 에 있나.
   (2026-10-12 더함 — 아침 알림 넷 · 주일 말씀 · 주간 리포트 크론을 Vault 내부 키로 옮기며)
   (a) **크론 명령에 암호 · 키가 없나**: `select count(*) from cron.job where command ~ '''pw'''` → 0 ·
       같은 꼴로 키 모양 `command ~ 'sb_(publishable|secret)_|eyJ[A-Za-z0-9_-]{10,}\.'` → 0(여섯을 다 옮긴 10/18 뒤부터 · 명령 원문은 찍지 않는다).
   (b) **들머리 내부 키 문 둘**(`INTERNAL_ADMIN_OK` · `INTERNAL_CRON_OK`)이 그 이름의 액션만 여는가 · `cronOnly` 규칙(시각 5~8 · 표어 · 주소 고정 ·
       diag 는 user_id 와만 · extra 없음)이 그대로인가 — 글자는 `tests/push-report-cron.test.cjs` 가 본다.
   (c) **서비스 키를 바꿀 때**: Vault `edu_remind_service_key` 를 같은 날 바꾼다(읽는 작업 열하나 — 아침 알림 넷 · 주일 말씀 · 주간 리포트 · 교육 · 당번 · 감시 · 카톡 묵상 둘 kakao-memo-5 · kakao-memo-5b) ·
       다른 앱의 `daily_digest_service_role_key` 는 같은 값인지 모른다 — 그 앱 주인과 · 바꾼 직후 `push_report_cron.sql` ① 손 부름 + monitor-watch dry 를 한 번 돌린다.
   (d) **남용 흔적**: 지난 35일 `push_log` 에서 mode `daily` 인데 KST 05~08시 정각 5분 안이 아닌 줄, mode `weekly-verse` 인데 주일 08시 정각 5분 안이 아닌 줄(값은 시각 · mode · total 만):
       ```sql
       select to_char(sent_at at time zone 'Asia/Seoul', 'MM-DD Dy HH24:MI:SS') as kst, mode, total from push_log
        where sent_at > now() - interval '35 days'
          and ((mode = 'daily' and not (extract(hour from sent_at at time zone 'Asia/Seoul') between 5 and 8
                                        and extract(minute from sent_at at time zone 'Asia/Seoul') < 5))
            or (mode = 'weekly-verse' and not (extract(dow from sent_at at time zone 'Asia/Seoul') = 0
                                        and extract(hour from sent_at at time zone 'Asia/Seoul') = 8
                                        and extract(minute from sent_at at time zone 'Asia/Seoul') < 5)))
        order by sent_at;
       ```
10. **얼린 액션** — `eventImport`·`eventSave`·`eventSetNote` 와 담당자용 사역 액션이 정말 거절하나(개발에서 불러 본다).
11. **AI 로 가는 글** — 질문 글이 어디까지 가나 · 프롬프트에 성도님 이름이 들어가나 · 방침(`privacy/`)과 맞나.
12. **앱 껍데기** — 아이폰 오버레이가 넣는 JS · `assetlinks.json` · 위젯이 부르는 액션 · 서명 키가 저장소 밖에 있나.
13. **`mcp` 함수** — 누가 부를 수 있고 무엇을 읽나(교인 찾기 도구가 붙어 있다).

## 판정하는 법

- 결과 파일의 `- [ ]` 를 하나씩 본다. **괜찮다고 본 것만** `--accept` 로 넘긴다 —
  `--accept` 는 지금 나온 것을 **전부** 넘기므로, 안 본 것이 남았으면 `baseline.json` 에서 그 줄을 지운다.
- 「본 것」으로 넘긴 뒤에도 **분류가 바뀌면 다시 뜬다**(예: 관리자 액션이 공개로 바뀜).
- 고쳐야 하는 것은 넘기지 않는다. 고친 뒤 다시 돌려 사라졌는지 본다(결과의 「사라진 것」).
- 「위험」이 운영에서 나오면 **먼저 닫고**(revoke·RLS — 개발 → 운영) 그다음 원인을 본다.

## 로그인 횟수 제한 (2026-10-08 · **만들어 두고 꺼 놓았다**)

한 접속 주소에서 하루(한국 날짜)에 로그인할 수 있는 **서로 다른 계정 수**를 묶는다. 순위 명단을 통째로 넣어
모든 분의 `user_id` 를 한 번에 긁어 가는 것을 막는다. 한 분을 겨냥한 것은 못 막는다(그쪽은 「교회 생활 확인 번호」 설계).

- 설정 하나로 돈다 — `app_config` 의 `loginLimit` = `{ "perDay": 5, "allow": ["주소", …] }`. **없으면 꺼진 것이다.**
  숫자는 배포 없이 바뀐다(관리자 비번으로 `saveConfig` · 또는 `supabase/login_seen.sql` 머리의 SQL).
  공개 설정 목록에 넣지 않았다 — 비번 없이 읽으면 「허용되지 않은 키」(교회 주소가 든다).
- ⚠️ **부른 횟수가 아니라 서로 다른 계정 수다.** 앱은 열 때마다 `login` 으로 기록을 맞춘다(`syncProgress`).
  횟수로 세면 하루에 앱을 여섯 번 여신 분이 막힌다.
- ⚠️ **켜기 전에 둘.**
  ① **교회 와이파이.** 주일에는 수십 분이 한 주소로 들어온다. 그 주소를 `allow` 에 넣지 않고 켜면 여섯 번째 분부터
     「이 인터넷에서 오늘 로그인한 분이 많아요」를 본다(이미 로그인해 둔 분의 기록 맞추기도 그날은 멈춘다 — 기록은 폰에 남는다).
     주소는 교회에서 「내 IP」를 찾아보면 나온다. 통신사가 주소를 바꾸면 다시 넣어야 한다.
  ② **개인정보 안내.** 접속 주소를 다루게 된다 — 그대로 두지 않고 날짜를 섞어 바꾼 값만 이틀 둔다. 그래도 안내에
     「부정 사용을 막으려고 접속 주소를 바꾼 값으로 이틀 보관한다」는 말이 먼저 들어가야 한다.
     ⏸ 플레이 심사가 끝날 때까지 방침에 새 문장을 넣지 않으므로 **심사 뒤에 켠다.**
- 세지 못하면(표가 없다 · 오류) 막지 않는다. 관리자 비번이 든 요청은 세지 않는다 — 운영에서 시험 계정을 여럿 만드는
  스모크 스크립트는 비번을 함께 보내거나 그 PC 주소를 `allow` 에 넣는다.
- IPv6 은 앞 /64 로 묶는다(기기가 뒤 절반을 수시로 바꾼다). `allow` 에는 IPv4 는 그대로, IPv6 은 `2001:db8:1:2::/64` 꼴로.
- 개발 시험 10가지(꺼짐 · 켬 · 이미 센 계정 · 숫자 올리기 · 틀린 설정 모양) 통과.

---

## 관리자 문 — 안쪽 부름 전수와 남은 빈틈 (2026-10-13)

관리 함수가 다른 관리 함수를 새 객체로 불러 문의 표(`SUPER_OK`·`INTERNAL_OK`)가 끊기던 자리를 두 저장소(성경암송 `api` · 교회 어드민 함수)에서 전수로 훑었다(에이전트 셋이 서로 다른 방식 + 검증). 깨진 곳은 신고 「숨기기」·저녁 알림 둘뿐이었고 둘 다 고쳤다(79657c5 · `docs/notes/backend-api.md` 머리). 교회 어드민 프록시의 46 액션은 api `INTERNAL_ADMIN_OK` 와 정확히 같다. 같은 종류는 아니지만 남은 것:
- ~~**찬양 함수(`c:\Projects\praise-songs` `supabase/functions/praise`)는 관리자 암호 하나로 관리자다**~~ → **2026-10-13 닫았다**(praise-songs 6ff4948 · 내부 키 + 「암호 + 총괄」만 · 옛 admin-praise.html 은 안내 · 운영 확인: 암호만으로 adminList·authCheck·deleteSong 403). 설교 아카이브 함수(`sermon`)도 같은 꼴이지만 손 반영 도구(`add-local`)가 쓰는 길이라 남겼다 — 10/25 암호 교체로 지킨다(`docs/notes/backend-api.md` 「기계 호출자」 끝). 원래 줄:(`isAdmin = () => b.secret === ADMIN_SECRET || internalOk` — 직접 확인). 10/08 「암호 + 총괄」은 `api` 에만 걸렸다. 막는 길: 같은 총괄 확인을 붙이거나, 관리 이전(교회 어드민 내부 키) 뒤 암호 길을 걷는다. 그때까지는 `ADMIN_SECRET` 교체(크론 옮기기 끝 · 10/25 뒤)가 위험을 줄인다.
- (에이전트 관찰 · 직접 확인 전) 교회 어드민 `memorizeadmin` 역할은 `saveConfig` 로 문 값(`dutyOpen`·`eduOpen`·`ministry`·`errorLogOn`·`naviPublic`)과 `loginLimit`·`lifePin` 을 바꿀 수 있다 — 그 역할을 누구에게 주는지에 걸린 일.
- (에이전트 관찰 · 직접 확인 전) 내부 키 길에서 `staffLabel` 이 「관리자」를 돌려 `sermon_jobs`·`verse_image_gens` 의 `created_by` 에 실제 담당자 이름이 안 남는다(교회 어드민 `admin_audit` 에는 남는다).

## CLAUDE.md 에서 옮김 2026-10-12

> CLAUDE.md 에서 옮겨 온 원문이다(2026-10-12, 다시 두 겹으로 나눔 — 내용은 한 글자도 안 고쳤다). 들여쓰기·체크 상자·「~~취소선~~」도 그대로다. 지금 상태는 CLAUDE.md 「다음 작업」의 한 줄을 볼 것.

### 「다음 작업」

- [ ] 🔐 **보안 점검 뒤 남은 것(2026-10-08)** — ① **로그인 횟수 제한을 켠다**(만들어 두고 꺼 놓았다 · 하루 5계정 · 교회 와이파이 주소를 `allow` 에 · ⏸ 방침에 접속 주소 문장이 들어간 뒤 = 플레이 심사 뒤) ② **교회 생활 확인 번호**(휴대폰 뒷자리 4자리 · Plan 1~5 개발 완료 · **스위치 off 라 성도님껜 필사 「내 신청」 번호 가림 하나만 보임** · Plan 1~3·관리자 문·**Plan 5(사역신청 번호 걷기·연락처·번호 가리기)는 운영 반영됨(2026-10-09 v3.555)** · **Plan 4(교적 맞대기) church-admin 은 운영 미반영 — 스위치 test 전에 운영 배포 필수** · 다음은 church-admin Plan4 운영→스위치 test(친구가 🧪 시험 참여자)→방침 뒤 on) ③ `user_id` 액션 51개 읽기 ④ 검토 113건 판정(`C:\Projects\보안점검\결과`). 읽을 것 `docs/notes/security-check.md` 「로그인 횟수 제한」 · `docs/superpowers/specs/2026-10-08-church-life-pin-design.md`

## CLAUDE.md 에서 옮김 (2026-12-16)

- 🔐 **보안 점검 뒤 남은 것(2026-10-08)** — 로그인 횟수 제한 켜기(⏸ 플레이 심사·방침 뒤) · 교회 생활 확인 번호(**2026-10-27 운영 `lifePin`="on"으로 모두에게 켬** — 교회 생활 메뉴 전체 · 번호를 잊은 분은 교회 어드민 🔑 확인 번호 풀기 · 끄려면 `lifePin` 을 "test" 나 비움) · `user_id` 액션 51개 · 검토 113건. 읽을 것 `docs/notes/security-check.md` 끝

## CLAUDE.md 에서 옮김 (2026-12-22 · 지도 줄이기)

> CLAUDE.md 를 줄이면서 덜어 낸 절의 **원문**이다 — 글자는 한 글자도 안 고쳤고 절 제목만 한 단계 낮췄다(`##` → `###`). CLAUDE.md 에는 ⚠️ 규칙만 줄여 남겼다. 줄이기 전 판은 커밋 `04d5709`.

### 보안 · 새어 나가는 길 (2026-08-25)

이 API는 **JWT가 없다**(`--no-verify-jwt`). 클라이언트가 준 `user_id`를 그대로 믿으므로 **남의 `user_id` 하나면 그 사람 행세가 된다**(게시판 글쓰기·진도 저장·순위 응원·필사 신청). 공개 키는 앱 코드 안에 있어 누구나 가진 것이나 같다. 그래서 `user_id`는 **어떤 응답에도, 어떤 표·뷰에도** 노출되면 안 된다.
- ⚠️ **뷰(view)는 RLS 대상이 아니다.** 만든 사람(postgres) 권한으로 실행되어 밑 테이블의 RLS를 지나간다 — `anon`·`authenticated`에게 SELECT 권한이 남아 있으면 PostgREST가 그대로 내보낸다. Supabase 표 목록의 **UNRESTRICTED 표시**가 그 뜻이다. 뷰를 만들면 **반드시** `revoke all ... from anon, authenticated` + `security_invoker = on`.
- ⚠️ **표를 새로 만들면 `enable row level security`를 그 자리에서 켠다.** `event_entries`가 그걸 빠뜨려 `user_id` 47건이 공개 키로 읽혔다.
- 2026-08-25에 막은 것: `v_ranking_all`(133행 · user_id·이름·교구·목장) · `event_entries`(47행 · user_id) · `v_verse_status`(34행 · 개인정보 없음). → `supabase/security_close_public_views.sql`
- **점검하는 법:** 공개 키로 `GET {URL}/rest/v1/{이름}?select=*&limit=1`. 행이 오면 열려 있는 것이다. 나머지 표는 모두 RLS로 막혀 있었다.
- ⚠️ **2026-09-28 부터 운영에 카카오 로그인이 켜졌다(교회 어드민).** 이제 `authenticated` = **카카오 계정만 있으면 누구나**다.
  새 표·뷰·함수·storage 정책을 **`TO authenticated` 로 열지 말 것**, revoke 는 `anon`·`authenticated` **둘 다**.
  같은 프로젝트의 다른 앱(digest.onlybible.kr · `memos` 등 다섯 표)은 그 앱 허가 명단 `legacy_app_users` 로 묶어 두었다.
  바꾼 뒤엔 `c:\Projects\church-admin\supabase\sql\check-authenticated-exposure.sql` 을 운영에서 돌려 **0행**인지 본다.
