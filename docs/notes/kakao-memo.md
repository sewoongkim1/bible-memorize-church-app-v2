# 💬 카톡으로 묵상 받기 (2026-12 · 문 `kakaoMemoOpen`)

> 한 줄: 켜신 분께 **묵상이 준비된 날 새벽 5시 무렵** 「오늘의 묵상」 카드(그날 묵상 그림 · 묵상 제목 · 오늘의 질문(없는 날은 묵상 글 앞부분) · 「묵상 펴 보기」)를 그분 카카오톡 **「나와의 채팅」**에 놓는다. 알림 소리는 나지 않는다(「알림」이라 부르지 않는다).
> 설계 `docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md` · 계획 `docs/superpowers/plans/2026-12-24-kakao-memo-daily-meditation.md`.

## ⚠️ 먼저 읽을 것
- ⚠️ **카카오 연결 끊기(`/v1/user/unlink`) · 어드민 키 로그아웃(`/v1/user/logout`)을 절대 부르지 않는다.** 이 기능은 회원 앱 전용 카카오 앱 「성경말씀 암송 (고척교회)」(앱 ID 1639122)에 붙어 있다. 연결 끊기는 그 사람과 이 앱의 연결 전체를 지운다 — 동의 · 회원 앱이 앞으로 쓸 카카오 기능까지. 끄기는 `talk_message` 동의 철회만으로 충분하다. 끄기 · 보호자 확인이 없거나 since 앞뿐인 어린 부서 정리 · 계정 지우기 · 거두는 법은 모두 **`talk_message` 동의 철회(`POST /v2/user/revoke/scopes` · `scopes=["talk_message"]`) + 우리 줄 삭제**다. 순수 시험(`tests/kakao-memo-pure.test.cjs`)이 `kakao-memo.ts` 에 두 주소 글자가 없는지 본다.
- ⚠️ `user_id` · 카카오 토큰(access · refresh) · 카카오 회원번호는 **어떤 응답 · 로그 · push_log 에도** 싣지 않는다. refresh token 은 AES-GCM 암호문으로만 둔다(키는 DB 밖 — api 시크릿 · 원본은 이 PC `.env`).
- ⚠️ 제재 위험을 안고 고른 길이다(친구 2026-12-24 밤 「가」(만 14세)) — 카카오가 「서비스가 보내는 메시지」로 보고 제재하면 **앱 단위**라 이 앱(1639122)의 카카오 기능이 함께 멈춘다 — 📤 카톡 공유도 이 앱 JavaScript 키라면 함께(그 키가 이 앱 것인지는 모름). 교회 어드민 카카오 로그인은 다른 앱이라 상관없다. 통보가 오면 그날 「거두는 법」대로 거두고 친구에게 바로 알린다.
- ⚠️ 어린 부서 보호자 확인의 기준 시각 `KM_GUARDIAN_SINCE`(`kakao-memo.ts` 한 줄)를 **비우거나 앞으로 당기지 않는다** — 비우면 어린 부서가 모두 막히고(`closed` 「지금은 연결할 수 없어요」) 이미 연결한 어린이 줄은 다음 회차가 철회 + 삭제한다 · 앞으로 당기면 카카오 항목이 없던 안내로 받은 확인을 인정하게 된다. api 는 파일 통째로 배포되니 값은 main 에 있어야 한다 → 아래 「어린 부서 보호자 확인(since)」.
- ⚠️ 크론의 쓰기는 모두 **비교 후 바꾸기**(`update … where user_id = $1 and token_iv = $읽은값`) — insert · upsert 금지(끄거나 다시 연결한 줄을 되살리지 않게).
- ⚠️ 개발은 **같은 앱의 개발 REST 키 「카톡 묵상 개발」**(테스트 앱 없음 · 아무 카카오 계정으로 시험 · 회원번호는 운영과 같다) — 동의는 앱 단위라 개발에서 끄면 같은 계정의 운영 받기도 끊긴다(아래 「같은 앱을 개발 · 운영이 함께 쓴다」) · 개발 DB 에는 pg_cron 이 없어 회차는 손으로 부른다.
- 문구(copy-truth): 「카톡 알림」 · 「카카오톡 알림」 · 「알려 드려요」 · 「알려드려요」 · 「내일 새벽 5시부터」 금지 · 「매일」에는 「묵상이 준비된 날」 · 「카카오 연결까지 지워요」 금지 · 「언제든」 금지(끄는 칸은 문 · 연결 상태 · 어린 부서 확인에 따라 안 보일 수 있다 — 최종 검토 고침 B · T26 공지 검사 BAD 목록에도 있다).

## 문
app_config `kakaoMemoOpen` — `"on"` 모두 · `"test"` 🧪 시험 참여자(`ministryTesters`) · 그 밖(없음 · 빈 값 · `"off"` · 읽기 실패 · 명단 읽기 실패)은 **닫힘**. 서버도 같은 문(`closed` · `kakao-memo.ts` `kmGate` · `kmDoor`). `kmStatus` · `kmOff` 는 문과 상관없이 돈다(이미 연결한 분은 문이 닫혀도 끌 수 있게). 문을 닫으면 **그날부터** 회차가 안 보낸다(`state:closed`). 닫는 SQL 은 아래 「거두는 법」 1. 문 값 확인은 `EXPECT_DOOR=closed|test|on bash tests/kakao-memo-smoke.sh prod`(다르면 실패로 센다).
- ⚠️ 문이 닫히면 설정 칸은 **그 기기에 연결 상태 기억(`km-state::`)이 on · broken 인 분께만** 보인다(`kmSlotShown`) — 다른 기기에서 연결한 분은 칸이 안 보여 앱에서 끌 수 없다. 그래서 방침 세 자리가 「설정에 칸이 보이지 않으면 게시판 · 이메일 · 교회 사무실로 『카톡 묵상만 꺼 주세요』」를 약속한다 → 아래 「『카톡 묵상만 꺼 주세요』(운영자)」.

## 어디에 무엇이
| 무엇 | 자리 |
|---|---|
| 표 · 함수 셋 | `supabase/kakao_memo.sql` — `kakao_memo_links`(칸 `guardian_ok_at` = 카톡 판에서 받은 보호자 확인 · 어린 부서만 · `users.guardian_ok_at` 과 따로) · `kakao_memo_claim` · `kakao_memo_link`(여섯 인자 `(uuid, bigint, text, text, smallint, timestamptz)` — 마지막 `p_guardian` 기본 null · 새 줄은 그 값 · 있는 줄은 늦은 것 · 옛 다섯 인자 꼴은 drop) · `kakao_memo_cleanup`(service_role 만 · RLS · revoke) |
| 계정 합치기 | `supabase/member_merge.sql`(네 자리 + 본체 — 둘 다 있으면 남는 쪽 줄(보낸 날 · 카톡 판 보호자 확인 `guardian_ok_at` 은 늦은 것) · 한쪽만이면 옮기되 끊김(`token`) — 토큰 AAD 가 `user_id` 에 묶여 옮긴 암호문은 풀리지 않는다 · 성도님은 「다시 연결」) |
| 크론(운영 전용) | `supabase/kakao_memo_cron.sql` — `kakao-memo-5`(KST 05:00 · `run:"a"`) · `kakao-memo-5b`(05:20 · `run:"b"`) · Vault `edu_remind_service_key` |
| 서버 | `supabase/functions/api/kakao-memo.ts`(순수 구간 + 처리 구간 · 보호자 확인 기준 시각 `KM_GUARDIAN_SINCE`) · `index.ts` 이음(case 여섯 · 감싸개 둘 · `KM_DEPS` · `PUBLIC_CONFIG_KEYS` · `FEATURES` `meditation-kakao` · monitor 점검) |
| 화면 | `app.js`(문 캐시 · 상태 캐시 `km-state::` · 자리 셋: 묵상 창 `#med-km` · 설정 `#km-setting` · 첫 화면 띠 `#km-nudge` — 12-24 숨김: 묵상 창 · 첫 화면 띠는 `KM_ENTRY_MED` · `KM_ENTRY_HOME` = false · 보이는 자리는 설정 하나) · `js/kakao-memo.js`(연결 판 · 끄기 확인 판 · 보호자 확인 판(`guardian-renew`) · 지연 싣기) · 콜백 `kakao/index.html` + `kakao/kakao.js` · 딥링크 `?w=kmed` |
| 시험 | `tests/kakao-memo-*.test.cjs`(PURE_TESTS) · `tests/kakao-memo-smoke.sh [dev|prod]`(읽기만 · `EXPECT_DOOR=closed|test|on` 을 주면 문 값도 단언) · 개발 SQL `supabase/tests/kakao_memo_rules.dev.sql` · `supabase/tests/member_merge_kakao.dev.sql` |
| 개인정보 | `privacy/` 1·2·3·4·5·6항(+ 지워지는 것 표) · `renderPrivacyInfo` · `renderHelp` 🔒 — 대조 `tests/kakao-memo-privacy.test.cjs`(GATE = 관문 결과) |
| 발송 이력 | push_log `mode = 'kakao-daily'` · note `run:a · state:ran · cleaned:0 · broken:0 · temp:0 · unknown:0 · other:0 · guardian:0 · changed:0 · savefail:0 · remaining:0`(+ 있을 때만 `system:{코드}` · `breaker:1` · `cleanfail:1` · `decrypt:N` · `undec:N` · `budget:1` · `othercode:` — `kmRunNote`) · ⚠️ `pushHistory`(교회 어드민 「📣 알림 현황」 발송 이력도 이 액션을 거친다)는 `kakao-daily` 줄을 **뺀다**(최종 검토 고침 A server-8 — mode 가 빈 옛 줄은 그대로) → 회차는 아래 「주마다 보는 법」의 운영 SQL 과 monitor 로 본다 |

## 액션
`kmStatus {user_id}` → `{link:"on"|"off"|"broken"}` · `kmStart {user_id, env, guardian}` → `{url}`(문 → 어린 부서 보호자 확인 → 확인 번호 · 어린 부서 + since 를 못 씀(빈 값 · 시각 아님 · 지금보다 뒤 — `kmSinceReady`) = 확인 기록과 상관없이 `closed`(「지금은 연결할 수 없어요」 · T23 고침 3 F1) / since 를 쓸 수 있을 때 `guardian` = 확인이 아예 없음 / `guardian-renew` = since 앞의 옛 확인뿐 → 화면이 보호자 확인 판 → `guardian:true` 로 한 번 더 — 아래 「어린 부서 보호자 확인(since)」) · `kmFinish {code, state, error}` → `{env, welcome}`(콜백 페이지가 부름 · 어린 부서 판정은 kmStart 와 같고(since 를 못 쓰면 `closed`) 다시 받기 갈래가 없어 g 없는 옛 확인은 `guardian` · state 의 `g` 를 `kakao_memo_link` 의 `p_guardian` 으로 · 같은 카카오가 다른 계정의 **끊긴** 줄에 있으면 그 줄을 지우고 받는다 — 끊기지 않은 줄일 때만 `linked-elsewhere` · 최종 검토 고침 A server-4) · `kmOff {user_id}` → `{ok:true}`(철회 + 줄 삭제) · `internalKakaoMemoDaily {run}` · `internalKakaoMemoPurge {user_id}|{all:true}` → `{removed, revoked, remaining}`(내부 둘은 헤더 `x-internal-key` = 서비스 키 · `{user_id}` 는 계정 지우기 전과 「카톡 묵상만 꺼 주세요」 요청 — 계정 삭제 아님). 오류 코드 · 화면 문구는 설계 「결과 · 오류 → 화면 문구」. `pushHistory` 는 push_log `kakao-daily` 줄을 뺀다(위 「발송 이력」).

## 어린 부서 보호자 확인(since)
- **since** = `kakao-memo.ts` 의 `KM_GUARDIAN_SINCE`(KST `+09:00` ISO 시각 · 값은 코드를 본다) — 카카오 회원번호 · 토큰 보관이 적힌 방침(6항 · 앱 안 안내)을 라이브에서 확인한 때 **+ 6시간 뒤 첫 정시**(T24 Step 10b 가 채움 · 푸시 전부터 열려 있던 옛 창이 옛 안내로 받은 확인을 새 확인으로 치지 않게 여유를 둔다). 그보다 앞의 보호자 확인은 카카오 항목이 없던 안내로 받은 것이라 카톡 묵상에는 인정하지 않는다(친구 2026-12-24 「한 번 더 받기」).
- 판정: 어린 부서(needsGuardian)는 `users.guardian_ok_at`(앱 전체 확인 · 로그인 때 체크) · `kakao_memo_links.guardian_ok_at`(카톡 판 확인) · state 의 `g`(kmStart → kmFinish 사이) 가운데 **가장 늦은 것이 since 와 같거나 뒤**여야 통과. kmStart · kmFinish · 매일 회차가 같은 판정이다.
- **since 를 못 쓰면(빈 값 · 시각 아님 · 지금보다 뒤 — `kmSinceReady`) 어린 부서는 확인 기록과 상관없이 모두 막힌다** — kmStart · kmFinish 모두 `closed`(「지금은 연결할 수 없어요」 · 판을 띄우지 않음 · 줄을 읽지 않음 · T23 고침 3 F1 — 「보호자 확인을 마친 뒤에」는 이미 확인을 마친 어린이에게 거짓이라 쓰지 않는다) · 매일 회차는 철회 + 삭제(모름은 닫힘). since ≤ 지금이면: 확인이 아예 없는 어린이는 `guardian`(「보호자(부모님) 확인을 마친 뒤에 쓸 수 있어요」 — 이 판은 앱 전체 보호자 확인을 대신하지 않는다) · 옛 확인뿐이면 kmStart 가 `guardian-renew` → 화면이 보호자 확인 판(「💬 보호자(부모님) 확인」)을 띄운다 → 「보호자(부모님)가 확인했어요」 → 확인 번호 → kmStart `guardian:true` → state 에 `g` → 카카오 동의 → kmFinish → `kakao_memo_link(…, p_guardian)` → 그 사람 줄의 `guardian_ok_at`. 「닫기」면 아무것도 쓰지 않고, 확인 번호를 통과하기 전에도 아무것도 쓰지 않는다.
- 보호자 확인 판 글은 `js/kakao-memo.js` 의 `kmGuardianHtml`(보관하는 것 · 보관 기간 · 「확인하지 않으셔도 다른 기능은 그대로」 · 📄 전체 안내 링크 — 최종 검토 고침 B front-6) · 어린 부서는 서버가 동의 주소를 준 뒤에만 카카오 SDK 를 받는다(`kmKid` — 고침 B privacy-2).
- `users` 는 **읽기만**(친구 원칙 「새 시스템은 기존 것을 손대지 않는다」) — 카톡 판에서 받은 확인은 `kakao_memo_links.guardian_ok_at` 에만 적는다.
- 끄면(kmOff · 줄 삭제) 카톡 판 확인도 **함께 지워진다** — 옛 확인뿐인 어린이가 다시 켜면 판이 다시 뜬다.
- 매일 회차: 막힌 어린이 줄은 `talk_message` 철회 + 줄 삭제(push_log note `guardian:N`).
- 입구(`kmVisible` · app.js): 어린 부서는 앱 전체 보호자 확인(`guardianOk`)이 있어야 입구가 보인다 — 옛 확인 어린이는 입구가 보이고 누르면 판이 뜬다 · 확인 전 어린이는 입구가 안 보인다.
- ⚠️ **since 를 앞으로 당기지 말 것**(그 사이 확인한 어린이는 카카오 항목 없는 안내를 읽었다) · 비우지 말 것(위 「먼저 읽을 것」). 문(`kakaoMemoOpen`)을 열 때는 since ≤ 지금이어야 다시 받기 판이 뜬다.
- 방침의 카카오 부분을 크게 바꾸면, 바뀐 방침을 라이브에서 확인한 때 + 6시간 뒤 첫 정시로 since 를 **뒤로 밀어** 모두에게 보호자 확인을 다시 받을 수 있다. ⚠️ 그때 확인이 새 since 앞뿐인 **이미 연결한 어린이 줄은 다음 회차가 철회 + 삭제한다**(다시 켜면 판) · 새 since 가 지나기 전까지 어린 부서는 켜기를 누르면 `closed`(「지금은 연결할 수 없어요」)다 — 미는 것은 친구 뜻을 먼저 여쭌 뒤에.

## 카카오 앱 — 「성경말씀 암송 (고척교회)」(앱 ID 1639122)
- 회원 앱 전용 · 회사명 고척교회 · 대표 도메인 `https://gocheok.onlybible.kr` · **비즈 앱 아님**(전환하지 않음) · Supabase Auth 가 쓰지 않는다. 동의 화면 · 카카오톡 「연결된 서비스 관리」에 보이는 이름이 이것이다(방침 세 자리의 『』 이름도).
- 교회 어드민 카카오 로그인(앱 1589758 「고척교회 관리」 · Supabase Auth)은 **다른 앱**이다 — 손대지 않는다 · 이 기능과 상관없다.
- 운영 = 이 앱의 REST 키 **「카톡 묵상」**(리다이렉트 `https://gocheok.onlybible.kr/kakao/` 하나 · 시크릿 ON · 허용 IP 비움 · `.env` `_PROD` 두 줄).
- 개발 = 같은 앱의 두 번째 REST 키 **「카톡 묵상 개발」**(리다이렉트 `http://localhost:8765/kakao/` · 시크릿 ON · 허용 IP 비움 · `.env` `_DEV` 두 줄). **테스트 앱은 없다** — 카카오가 「비즈 앱으로 전환 후 테스트 앱 생성」만 허락한다. 멤버 초대도 필요 없다(아무 카카오 계정으로 시험).
- 웹 도메인(앱 › 제품 링크 관리) `https://gocheok.onlybible.kr` 「기본」 — KM_SITE(운영 주소)가 개발 카드에도 맞다.
- `talk_message` 는 **[이용 중 동의]**(목적 「매일 새벽 오늘의 묵상을 회원님의 카카오톡 『나와의 채팅』으로 보내기 위해」) · 닉네임 · 프로필 사진 「사용 안 함」.
- 📤 카톡 공유가 쓰는 JavaScript 키가 이 앱 것인지는 **모름**(키 화면을 열지 않음). 어느 쪽이든 `talk_message` 철회는 공유(로그인 없음)에 영향이 없다.
- 오너는 친구 개인 계정 — 교회 명의로 옮길 때는 교회 카카오계정을 멤버로 넣고 Owner 로 바꾼다.

### ⚠️ 같은 앱을 개발 · 운영이 함께 쓴다
- 동의는 키가 아니라 **앱 단위**다 — 개발에서 끄기(`kmOff` = `talk_message` 철회)를 하면 같은 카카오 계정의 **운영 받기도 끊긴다**(운영 회차가 scope 로 끊김 → 다시 연결 안내). 운영을 연 뒤 개발 시험은 **운영에 묶이지 않은 계정**으로 한다.
- 카카오 회원번호도 개발 · 운영이 같다. 개발 DB · 운영 DB 는 따로라 섞이지 않는다.
- 개발 시험 메시지도 진짜 앱 이름 「성경말씀 암송 (고척교회)」로 온다.

## 시크릿 · 키
- api 시크릿(개발 · 운영 따로): `KAKAO_MEMO_REST_KEY` · `KAKAO_MEMO_CLIENT_SECRET` · `KAKAO_MEMO_REDIRECT` · `KAKAO_MEMO_ENC_KEY`(32바이트 무작위 base64) · `KAKAO_MEMO_KEY_VER`(지금 `1`) · 선택 `KAKAO_MEMO_ENC_KEY_PREV`.
- 원본은 이 PC `C:/Projects/bible-memorize-church-app-v2/.env` — `KAKAO_MEMO_REST_KEY_PROD/_DEV` · `KAKAO_MEMO_CLIENT_SECRET_PROD/_DEV`(친구) · `KAKAO_MEMO_ENC_KEY_PROD/_DEV`(Claude 가 만듦). ⚠️ **암호화 키를 잃으면 모든 연결을 다시 받아야 한다**(한 판이 통째로 안 풀리면 회차는 그 줄들을 건너뛰기만 한다 — `system:decrypt` · `undec:N` · 토큰 그대로 · 키를 되찾으면 이어진다. 같은 판의 다른 줄이 더 많이 풀릴 때만 못 푼 줄을 끊김 `decrypt` 로 적는다) → `.env` 를 친구가 따로 보관한다.
- ⚠️ `KAKAO_MEMO_ENC_KEY` 를 바꾸면 **`KAKAO_MEMO_KEY_VER` 도 함께 올리고** 옛 키를 `KAKAO_MEMO_ENC_KEY_PREV` 에 둔다(아래 절) — 판은 그대로 키만 바꾸면 그 뒤 연결한 분만 받고 나머지는 매일 건너뛴다.
- ⚠️ `KAKAO_MEMO_ENC_KEY_PREV` 는 **옛 판 줄이 0 이 될 때까지** 둔다(판을 바꾼 뒤 늦어도 61일 — 그동안 한 번도 못 보낸 옛 판 줄은 60일 정리가 지운다). PREV 는 **한 판 앞만** 푼다(`kmRawFor` — 지금 판이 아니면 모두 PREV 키) — 키를 **다시** 바꾸거나 PREV 를 지우기 전에 옛 판 줄을 센다(`select key_ver, count(*) from public.kakao_memo_links group by 1` — 지금 판 아닌 줄이 0 이어야 한다). 남아 있으면 그 줄은 풀 수 없어 매일 건너뛴다(`system:decrypt` · `undec:N` 경보 · 끊김으로 적지 않고 토큰 그대로 — 같은 판에 풀리는 줄이 없으니 차단기가 끊김을 막는다 · PREV 를 되돌리면 이어진다 · 되돌리지 않으면 60일 정리가 지운다).
- 넣는 길: `python <스크래치>/km-secrets.py <ref> KAKAO_MEMO_REST_KEY=KAKAO_MEMO_REST_KEY_PROD …`(값은 그 명령 안에서만 · 이름만 찍는다 — 도우미 글은 계획 T21 Step 5). Supabase CLI 로 값을 명령줄에 쓰지 않는다.

### 암호화 키 바꾸기(KEY_VER 2)
1. `.env` 에서 지금 `KAKAO_MEMO_ENC_KEY_PROD` 줄의 **이름만** `KAKAO_MEMO_ENC_KEY_PROD_V1` 로 바꾼다(값은 그대로 · 친구 또는 값을 찍지 않는 스크립트).
2. `python <스크래치>/km-enc-key.py PROD` 로 새 `KAKAO_MEMO_ENC_KEY_PROD` 를 만든다(계획 T24 Step 12).
3. `km-secrets.py xnomlgydifiqiybervtf KAKAO_MEMO_ENC_KEY=KAKAO_MEMO_ENC_KEY_PROD KAKAO_MEMO_ENC_KEY_PREV=KAKAO_MEMO_ENC_KEY_PROD_V1 KAKAO_MEMO_KEY_VER=@2`.
4. 옛 판 줄은 그 줄을 처리하는 회차가 새 판으로 다시 암호화해 저장한다(보내기 전) — `select key_ver, count(*) from public.kakao_memo_links group by 1` 로 본다. 🧪 명단 밖 · 문 닫힘 등으로 잡히지 않는 줄은 옛 판으로 남다가 60일 정리가 지운다(판을 바꾼 뒤 늦어도 61일).
5. 옛 판 줄이 0 이 되면(그 전에는 안 된다 — 위 ⚠️) `supabase secrets unset KAKAO_MEMO_ENC_KEY_PREV --project-ref xnomlgydifiqiybervtf` · `.env` 의 `_V1` 줄을 지운다. 판 3 으로 또 바꿀 때도 먼저 이 수가 0 인지 본다(PREV 는 한 판 앞만).

### 카카오 클라이언트 시크릿 바꾸기(차례 · 바꿀 곳)
- 운영 키 「카톡 묵상」의 시크릿을 바꿀 곳은 **운영 api 한 곳**: ① 문 닫기(`"off"`) ② 👤 콘솔에서 「카톡 묵상」 키의 클라이언트 시크릿 **끄기** ③ 👤 재발급 ④ 👤 `.env` `KAKAO_MEMO_CLIENT_SECRET_PROD` 갱신 → `km-secrets.py xnomlgydifiqiybervtf KAKAO_MEMO_CLIENT_SECRET=KAKAO_MEMO_CLIENT_SECRET_PROD`(서비스 적용) ⑤ 👤 시크릿 **켜기** ⑥ 문 되돌리기 — 카카오 문서 차례(끄기 → 재발급 → 서비스 적용 → 켜기). ⚠️ **옛 시크릿은 복구되지 않는다**(재발급하면 되돌릴 수 없다). 시크릿 오류(`invalid_client`)는 시스템 오류라 그동안 토큰을 지우지 않는다(차단기 · 회차 멈춤).
- 개발 키 「카톡 묵상 개발」의 시크릿은 개발 api 한 곳(`…_DEV` · `ktpwthwqzgcqcrmsafdo`).

## 끊김 되살리기(시스템 탓으로 잘못 끊긴 줄)
회차가 카카오 장애 · 우리 버그로 많은 줄을 `broken_at` 으로 잘못 표시했을 때(**7일 안에** — 7일이 지나면 정리가 줄째 지운다). 운영 SQL 을 파일로 만들어 둔다 — 넣는 것은 친구가 `/sql-migrate` 를 친 뒤(7일 안이라 발견한 날 바로 부탁한다 · 두 시각은 그 회차 앞뒤로 바꾼다):
```sql
-- 끊김 되살리기 — 그 회차가 끊김으로 적은 줄만(시각 창 안) · 토큰은 그대로라 다음 회차가 다시 보낸다
update public.kakao_memo_links
   set broken_at = null, broken_reason = null, claimed_at = null, updated_at = now()
 where broken_at between timestamptz '2027-01-05 05:00:00+09' and timestamptz '2027-01-05 05:40:00+09';
select count(*) as revived from public.kakao_memo_links where broken_at is null and updated_at > now() - interval '1 minute';
```
풀 수 없어 끊김(`decrypt`)으로 적힌 줄(감시 「N줄을 풀 수 없어 끊김으로 표시했습니다」)을 키 · 판 · PREV 를 바로잡은 뒤 되살리기(**7일 안** · 토큰은 그대로라 다음 회차가 다시 보낸다 · 그래도 못 풀면 다음 회차가 다시 적는다):
```sql
update public.kakao_memo_links set broken_at = null, broken_reason = null, claimed_at = null, updated_at = now() where broken_reason = 'decrypt' and broken_at > now() - interval '7 days';
```
⚠️ 성도님이 정말 카카오에서 거두신 줄(scope)도 그 창 안에 섞일 수 있다 — 되살려도 다음 회차가 다시 끊김으로 적을 뿐 메시지는 안 간다.

## 계정 지우기(운영자)
users 줄을 지우기 **전에** 그분의 카카오 메시지 동의를 거둔다(표는 `on delete cascade` 라 줄은 함께 지워지지만 카카오 쪽 동의는 남는다):
`internalKakaoMemoPurge {"user_id":"…"}` 를 운영 api 에 서비스 키(`x-internal-key` — `supabase projects api-keys --project-ref xnomlgydifiqiybervtf --reveal -o json` 의 `type=="secret"`, 그 명령 안에서만)로 부른다 → `{removed:1, revoked:1}`(연결이 없던 분은 `removed:0`). ⚠️ user_id 는 **지금 있는 계정의 것**만 — 계정 합치기로 사라진 옛 user_id 를 넣으면 남은 계정(같은 분)의 연결이 거둬진다(아래 「알려진 한계」). 운영자 삭제 절차가 사는 곳: (T24 Step 15 친구 답).

## 「카톡 묵상만 꺼 주세요」(운영자 — 방침 세 자리가 받는 요청)
방침 5항 · 앱 안 「개인정보 수집·이용 안내」 · 도움말 🔒 가 「설정에 『💬 카톡으로 묵상 받기』 칸이 보이지 않으면 게시판 · 이메일 · 교회 사무실로 『카톡 묵상만 꺼 주세요』라고 말씀해 주세요 — 다른 기록은 지우지 않습니다」를 약속한다(최종 검토 고침 B privacy-1 · 칸은 문이 닫히고 그 기기에 연결 상태 기억이 없으면 숨는다 — 위 「문」).
1. 요청을 가른다 — ⚠️ 이메일은 방침 연락처 링크가 제목을 「기록 삭제 요청」으로 **미리 채운다** → 제목이 아니라 **본문을 읽고** 카톡 묵상만인지(이 절) · 기록 전체인지(계정 · 기록 삭제 절차) 가른다. 모르면 그분께 여쭌다.
2. 그분 user_id(지금 있는 계정의 것 — 합쳐진 옛 id 아님)로 `internalKakaoMemoPurge {"user_id":"…"}` 를 운영 api 에 서비스 키(`x-internal-key` — 「계정 지우기」와 같은 길 · 키는 그 명령 안에서만)로 부른다 → `{removed:1, revoked:1}`(이미 연결이 없으면 `removed:0` — 그래도 「꺼져 있다」가 참). **계정 삭제가 아니다** — users · 암송 · 다른 기록은 그대로다.
3. 처리했다고 답장한다(「카톡으로 묵상 받기를 껐습니다. 교회 서버의 연결 정보를 지웠고, 이미 받으신 메시지는 카톡에 남습니다.」 — 다른 기록은 그대로).

## 알려진 한계(최종 검토 server-5 · server-6 — 그대로 둠)
- 합쳐져 사라진 옛 user_id 로 `internalKakaoMemoPurge {user_id}` 를 부르면, api 첫머리의 계정 합치기 돌림(`user_merges` source → target · `admin*` 아닌 액션 모두)이 남은 계정(같은 분)으로 바꿔 **그 연결을 거둔다**(응답 `removed:1`). 계정 지우기 · 「카톡 묵상만 꺼 주세요」 모두 지금 있는 id 를 쓰니 드물다 — 옛 기록에서 꺼낸 id 를 쓰지 않는다.
- state 는 연결을 시작한 기기 · 브라우저에 묶이지 않는다(15분 안 · SDK · 카카오톡 · 사파리를 오가서 브라우저 저장소로 묶을 수 없다). 남이 자기 계정으로 시작한 카카오 동의 주소를 성도님이 15분 안에 눌러 동의하면 성도님 카카오가 그 사람 계정 줄에 연결될 수 있다 — 피해는 성도님 카톡 「나와의 채팅」에 묵상 카드 · 확인 메시지가 가는 정도다(회원번호 · 토큰은 어떤 응답에도 나오지 않는다 · 성도님은 카카오 「연결된 서비스 관리」에서 메시지 동의를 거두면 끊긴다 · 성도님이 직접 연결하려 하면 `linked-elsewhere`).

## 거두는 법(제재 통보 · 그만둘 때 — 실행은 친구 결정 뒤 · 걸음마다 따로: 1은 친구 말로 · 2 · 4는 그 걸음을 짚어 시킨 뒤 · 3은 `/sql-migrate` · 6의 푸시는 `/release`)
1. 문 닫기(`kakaoMemoOpen` = `"off"` — 서버 `kmDoor` 는 `"on"` · `"test"` 가 아니면 모두 닫힘) — 그날부터 안 보낸다. 운영 SQL 을 파일로 만들어 `-f` 로(스킬 `sql-migrate` 꼴 · 반복 실행 안전 · users 사백 확인):
   ```sql
   -- 운영 전용 — 문을 닫는다(그날부터 안 보낸다 · 이미 연결한 분도 상태 기억이 있는 기기의 설정에서 끌 수 있다)
   do $$ begin
     if (select count(*) from public.users) < 400 then raise exception 'users 가 400 보다 적다 — 운영이 아닐 수 있어 멈춘다'; end if;
   end $$;
   insert into public.app_config(key, value) values ('kakaoMemoOpen', '"off"'::jsonb)
   on conflict (key) do update set value = excluded.value, updated_at = now();
   select key, value from public.app_config where key = 'kakaoMemoOpen';
   ```
   `supabase db query --workdir <운영 link 폴더> --linked -f <그 파일>` → `kakaoMemoOpen | "off"` → `EXPECT_DOOR=closed bash tests/kakao-memo-smoke.sh prod` 의 마지막 줄 `실패 0`.
2. `internalKakaoMemoPurge {"all":true}` — 모두 `talk_message` 동의 철회 → 줄 삭제(20명씩 · `remaining` 이 0 이 될 때까지 다시). ⚠️ 연결 끊기 아님.
3. 크론 둘 내리기 — `select cron.unschedule('kakao-memo-5'); select cron.unschedule('kakao-memo-5b');`(운영).
4. 시크릿 지우기 — `supabase secrets unset KAKAO_MEMO_REST_KEY KAKAO_MEMO_CLIENT_SECRET KAKAO_MEMO_REDIRECT KAKAO_MEMO_ENC_KEY KAKAO_MEMO_KEY_VER --project-ref xnomlgydifiqiybervtf`.
   개발 api 도 같은 다섯을 지운다(`--project-ref ktpwthwqzgcqcrmsafdo`) — 개발 `kakao_memo_links` 에 줄이 남아 있으면 **먼저** 개발 api 에 2번을 부른다(같은 앱이라 개발 줄의 메시지 동의도 앱에 남는다 · 시크릿을 먼저 지우면 철회할 키가 없다).
5. 👤 콘솔: REST 키 「카톡 묵상」 · 「카톡 묵상 개발」만 지우기(다른 키는 손대지 않음) · `talk_message` 를 [사용 안 함]으로.
6. 방침 세 자리에서 문장 걷기 — **같은 커밋에** ⓐ `tests/store-review.test.cjs` 의 `kauth.kakao.com` · `kapi.kakao.com` 두 줄을 `OUTBOUND_IN_POLICY` 에서 `OUTBOUND_NO_MEMBER_DATA` 로 되돌림(까닭 「카톡 묵상 — 문 닫힘 · 시크릿 없음 — 부르지 않음」 · 코드가 그 주소를 그대로 갖고 있어 2항 줄을 찾는 시험이 깨진다) ⓑ `tests/kakao-memo-privacy.test.cjs` 를 `tools/preflight.py` `PURE_TESTS` 에서 빼고 파일을 걷음(세 자리 문장을 찾다 깨진다 · 두 주소가 `OUTBOUND_NO_MEMBER_DATA` 에 없어야 한다고도 본다) → `python tools/preflight.py` 통과 → 커밋 → 친구가 `/release`(`app.js` 를 고치니 그 차례의 ① bump 를 한다) → 공지.
7. 📤 카톡 공유가 멈췄는지 친구에게 바로 알린다(같은 앱 JavaScript 키일 수 있다 · 교회 어드민 로그인은 다른 앱이라 해당 없음).

## 담당자 안내(성도님 방침에는 넣지 않는다)
카카오톡 「연결된 서비스 관리」에서 『성경말씀 암송 (고척교회)』를 **연결 끊기** 하면 이 앱 연결 전체가 지워진다(동의 · 회원 앱이 앞으로 쓸 카카오 기능까지) — 카톡 묵상은 다음 회차에 scope · 토큰 오류로 「끊김」 처리되고, 다시 받으려면 앱에서 다시 연결한다. 교회 어드민 카카오 로그인은 다른 앱이라 상관없다. 메시지만 그만 받으려면 앱 설정에서 끄거나 『카카오톡 메시지 전송』 동의만 거둔다.

## 주마다 보는 법
회차 줄은 교회 어드민 「📣 알림 현황」 발송 이력에 **나오지 않는다**(`pushHistory` 가 `kakao-daily` 를 뺀다 — 최종 검토 고침 A server-8). 운영 SQL(읽기만)로 본다:
```sql
select (sent_at at time zone 'Asia/Seoul')::date as day,
       split_part(split_part(note, 'run:', 2), ' ', 1) as run,
       split_part(split_part(note, 'state:', 2), ' ', 1) as state,
       total, sent, failed, ok,
       split_part(split_part(note, 'broken:', 2), ' ', 1) as broken,
       split_part(split_part(note, 'remaining:', 2), ' ', 1) as remaining,
       note
from public.push_log
where mode = 'kakao-daily' and sent_at > now() - interval '7 days'
order by sent_at;
select count(*) as links, count(*) filter (where broken_at is null) as live from public.kakao_memo_links;
```
경보는 monitor(07:12 · `kmMonitorProblems`)가 낸다 — 문이 열려 있고 연결이 있을 때 줄 없음 · `system:` · 차단기(`breaker:1`) · 회차 `state` 가 `no-key` · `tester-read-fail` · 보낸 수 0 · 마지막 줄의 `remaining > 0` 또는 `budget:1` · 끊김이 많음(최소 3 · 30%) · 풀 수 없어 건너뜀(`system:decrypt` · `undec:N`). 문 · 연결 수와 상관없이: 정리 실패(`cleanfail:1`) · 풀 수 없어 끊김(`decrypt:N`). `system:` 코드 가운데 `guardian-del`(어린 부서 줄 지우기 실패) · `broken-write`(끊김 표시 실패) · `sent-write` · `door-read` · `med` · `claim` · `read` · `throw` 는 살필 곳이 DB · api 로그다.

### 경보가 오면
1. **`remaining > 0` · `budget:1`**(시간 한도로 남은 분이 있다 — `budget:1` 은 잡기 고리가 한도로 멈춰 아직 잡지 못한 분이 있을 수 있다는 뜻이고 `remaining` 은 잡힌 분만 센다): 친구께 몇 분께 지금 갈지 먼저 알린 뒤, 운영 api 에 `{"action":"internalKakaoMemoDaily","run":"b"}` 를 서비스 키(`x-internal-key`)로 **한 번** 부른다 — 계획 T22 의 `km-dev-internal.sh` 꼴에서 `REF` 를 운영(`xnomlgydifiqiybervtf`)으로 바꾸고 `$HOME/.church-admin/dev.env` 를 읽는 줄을 지운 사본으로(그 줄이 남으면 개발 서비스 키가 운영 요청 머리에 실린다 · 실패 글의 「개발 api」도 「운영 api」로)(키는 `supabase projects api-keys --project-ref xnomlgydifiqiybervtf --reveal -o json` 의 `type=="secret"` 을 그 셸 안에서만 · 찍지 않는다). 이미 보낸 분은 `sent_on` 으로 건너뛴다. 응답의 `remaining` 이 0 인지 본다 — ⚠️ `remaining` 0 이어도 응답 note 에 `budget:1` 이 있으면 아직 잡지 못한 분이 남았을 수 있다 → 한 번 더 부른다(`budget:1` 이 없을 때까지).
2. **`system:` · 차단기(`breaker:1`)**: 회차가 스스로 멈췄다(카카오 장애 · 시크릿 · DB 쓰기(`guardian-del` · `broken-write` · `sent-write`) 등 — 복호화는 회차를 멈추지 않는다, 아래 줄) — 위 「끊김 되살리기」 절과 카카오 콘솔(「카톡 묵상」 키 · 시크릿 사용 상태) · api 시크릿 · DB · api 로그를 본다. 토큰은 지우지 않았으니 고치면 다음 회차가 잇는다.
   - **「N줄을 풀 수 없어 건너뛰었습니다」**(`system:decrypt` · `undec:N` — 같은 판(key_ver)에서 이번 회차에 푼 줄이 없거나 못 푼 수 ≥ 푼 수 · 끊김으로 적지 않았고 토큰은 그대로 · 회차는 멈추지 않아 다른 분은 받았을 수 있다): 먼저 api 시크릿 `KAKAO_MEMO_ENC_KEY` · `KAKAO_MEMO_KEY_VER` · `KAKAO_MEMO_ENC_KEY_PREV` 를 「암호화 키 바꾸기」 차례대로 바로잡는다 — 되돌리면 다음 회차부터 다시 받는다. 키가 맞다면(최근에 키 · 판을 바꾸지 않았고 그 판의 다른 줄은 받는다) 연결이 적어 차단기가 끊김을 막은 것이다 — 그 줄만 깨졌을 수 있다(계정 합치기 경합) → 그분께 앱에서 끄고 다시 연결해 달라고 부탁한다(경보 글에도 이 갈래가 있다 · 누구인지는 경보에 없다 — 05:20 회차 뒤 운영 SQL(읽기만) `select u.name, l.key_ver, l.claimed_at from public.kakao_memo_links l join public.users u on u.id = l.user_id where l.broken_at is null and l.sent_on is distinct from (now() at time zone 'Asia/Seoul')::date and l.claimed_at > now() - interval '12 hours'` — 일시 오류로 못 받은 분도 섞인다 · 이름은 친구에게만). **「N줄을 풀 수 없어 끊김으로 표시했습니다」**(`decrypt:N`)는 같은 판의 다른 줄은 풀린 경우다(계정 합치기 · 그 줄만 깨짐) — 시크릿 탓이었으면 위 decrypt 되살리기 한 줄.
3. **`no-key`**: 운영 api 시크릿 다섯(`KAKAO_MEMO_REST_KEY` · `_CLIENT_SECRET` · `_REDIRECT` · `_ENC_KEY` · `_KEY_VER`)이 다 있는지 본다(`supabase secrets list --project-ref xnomlgydifiqiybervtf` — 이름만).
4. **`tester-read-fail`**: 문이 `"test"` 인데 시험 참여자 명단을 못 읽었다 — app_config `ministryTesters` 를 본다.
5. **줄 없음**(문이 열렸는데 그날 push_log 줄이 없다): 크론 둘(`kakao-memo-5` · `kakao-memo-5b`)이 있는지 · Vault `edu_remind_service_key` 가 있는지 본다(`net._http_response` 의 그 시각 응답도).

## 0단계 결과(친구 콘솔 · T21)
카톡 묵상 0단계 확인 결과 (T21 · 2026-12-24 · 콘솔에서 본 것 — 값이 아니라 같다/다르다/있다/없다)

⚠️ 앱이 바뀌었다: 1589758 「고척교회 관리」(교회 어드민 전용 · 다른 사이트 — 친구 12-24)가 아니라
**1639122 「성경말씀 암송 (고척교회)」**(회원 앱 전용 · 비즈 앱 아님 · 사용자 0 · Supabase Auth 가 쓰지 않음).
그래서 「Supabase 키 손대지 않기(10 · 14)」·「어드민 로그인과 동의항목 나눠 쓰기」 걱정은 없다.
테스트 앱은 비즈 앱이어야 만들 수 있어(16) **같은 앱에 개발용 REST 키를 하나 더** 만들었다.

| # | 확인한 것 | 결과 | 갈림 |
|---|---|---|---|
| 1 | 앱 이름 | 다르다(지금 이름: 「성경말씀 암송 (고척교회)」 · 회사명 고척교회 · 카테고리 교육 · 대표 도메인 https://gocheok.onlybible.kr) | T23 GATE.appName · 방침 세 자리 『』 이름 = 「성경말씀 암송 (고척교회)」 |
| 2 | 개인 개발자 비즈 앱 | 다르다(비즈 앱 아님 · 전환 안 함) | 기록만 — 테스트 앱 없음의 까닭 |
| 3 | 친구가 오너 | 있다(Owner) | — |
| 4 | 로그인 시 앱 자동 연결 | 화면에 설정 칸 없음 → 카카오 기본값(자동 연결) | T22 첫 연결에서 /v2/user/me 가 되면 확정 |
| 5 | 사용자 아이디 고정 | 켜짐(「사용자 아이디(ID)가 고정된 상태」) | 기록만 |
| 6 | 연결 해제 · 계정 상태 변경 웹훅 | 없다 | 기록만(설계는 웹훅에 기대지 않음) |
| 7 | 「카카오톡 친구 목록/메시지」 권한 신청 | 신청 안 함 그대로 | 신청하지 않는다 |
| 8 | 동의 화면 개인정보 처리방침 주소 | 없음(비즈 앱이 아니라 칸 없음) | 방침은 앱 privacy/ 세 자리만 |
| 9 | 나에게 보내기 쿼터 | 일간 표에는 쓴 API 만(카카오톡 공유 0/30,000) · 월간 3,000,000(12월 23 사용) · 나에게 보내기 건수 제한 없음(설계 17줄) | 기록만 |
| 10 | Supabase 가 쓰는 REST 키 | 해당 없음(이 앱은 Supabase Auth 가 쓰지 않음) | — |
| 11 | talk_message [이용 중 동의] 고를 수 있음 | 있다 | — |
| 12 | talk_message [이용 중 동의] + 목적 문장 | 했다(상태 「이용 중 동의」 확인 · 목적 「매일 새벽 오늘의 묵상을 회원님의 카카오톡 『나와의 채팅』으로 보내기 위해」) · 닉네임 · 사진 「사용 안 함」 그대로 | — |
| 13 | 전용 REST 키 「카톡 묵상」 추가 · 리다이렉트 https://gocheok.onlybible.kr/kakao/ · 시크릿 ON · IP 비움 | 됨(.env PROD 두 줄 32자 · 서로 다름) | — |
| 15 | 웹 도메인(제품 링크 관리) https://gocheok.onlybible.kr | 있다(「기본」) | — |
| 16 | 테스트 앱 | 안 됨(비즈 앱 전환 뒤에만) → **대신 같은 앱에 개발용 REST 키 「카톡 묵상 개발」** | 친구 12-24 그 길로 진행 |
| 17 | 테스트 앱 멤버 | 해당 없음(같은 앱이라 아무 카카오 계정이나 시험 가능) | 관문 ②(처음 연결하는 계정)는 가족 계정으로 — 멤버 초대 필요 없음 |
| 18 | 동의항목 | 같은 앱이라 운영과 같다 | — |
| 19 | 개발 키 리다이렉트 http://localhost:8765/kakao/ · 시크릿 ON · IP 비움 | 됨(.env DEV 두 줄 32자 · 운영 키 · 시크릿과 다름) | — |
| 20 | 개발 웹 도메인 운영 주소 | 됨(같은 앱 · KM_SITE 운영 주소 그대로 맞음) | — |
| — | 설계가 대신 정한 것 셋(Step 1) | 바꿈 1개: 1 = 「모두 사용할 수 있게」(어린 부서도 보호자 확인 뒤 — T20b 로 반영 끝) · 2 예 · 3 예 | T20b 로 처리 — 멈춤 아님 |

⚠️ 같은 앱을 개발 · 운영이 함께 쓰는 데서 오는 것: 동의는 키가 아니라 **앱 단위**다. 개발에서 끄기(kmOff · talk_message 철회)를 하면
같은 카카오 계정의 운영 쪽 받기도 끊긴다(운영 회차가 scope 로 끊김 → 다시 연결 안내). 운영을 연 뒤 개발 시험은 운영에 묶이지 않은 계정으로.
회원번호도 개발 · 운영이 같다(같은 앱) — 개발 DB · 운영 DB 는 따로라 섞이지 않는다.

## 개발 관문 결과(T22)
카톡 묵상 개발 관문 결과 (T22 · 12-24 · 값 · 키 · user_id 없음)

개발 문 처음 값: 0행(없음 = 닫힘) → Step 18 에서 km-dev-door-restore.sql(지우기)

### Step 5b — 어린 부서 막힘(12-24 · 컨트롤러 · 이 PC 크롬 · http://127.0.0.1:8765/ · 카카오 메시지 0)
childBlocked: 예
- 「카톡시험어린이」(교회학교 · 초등부 · 3학년 · 보호자 체크) 로그인 → 개발 users 에 1줄 · guardian_ok 1 · km_links 0
- kmVisible true(문 on · needsGuardian · guardianOk) → 🌿 묵상 창 「💬 카톡으로 매일 받기」 보임 · ⚙️ 설정 「카톡으로 묵상 받기 · 꺼져 있어요 · [켜기]」 보임
- 먼저 페이지 안에서 api.kmStart(…, false) → 오류 `guardian`(주소 안 옴) 확인 뒤 연결 판 [카카오로 연결하기] → 「보호자(부모님) 확인을 마친 뒤에 쓸 수 있어요」 → [확인]
- 보호자 확인 판 · 확인 번호 판 안 뜸 · 주소 그대로 127.0.0.1:8765(카카오로 안 감) · 로그아웃 안 하고 탭만 닫음(T25 Step 1b 가 다시 씀)
- 개발 문: Step 5b 동안 "on" → 끝나고 "test" 로 되돌림

### Step 5 — 친구 「설정에 칸이 안 보여요」(12-24)
- 이 PC 크롬 localhost:8765 에 로그인된 계정 없음(컨트롤러 확인 · 문 캐시 "test" · tester false) → 친구가 본 화면은 다른 주소/기기일 수 있음
- 갈림대로 개발 문 "on"(개발 🧪 명단에 친구 개발 계정이 없을 수 있음) — Step 18 에서 restore(지우기)

### Step 6 — 친구 연결(12-24 · 확인 메시지 1통 · 이 PC 크롬 localhost:8765)
appName: 「성경말씀 암송 (고척교회)」 · 옆에 회사명 「고척교회」(친구 그림)
nickAsked: 아니오 — 「카카오 로그인 동의: … 회원번호가 제공됩니다」 + 「(필수) 서비스 접근권한 동의 · 카카오톡 메시지 전송」 둘뿐 · 「전체 선택하기」 단추 · 안내사항(책임은 서비스에 · 이용 약관 및 개인정보처리방침)
- 콜백 성공 · 친구 「메시지까지 확인」 · 개발 links rows 1 live 1 sent_today 0

### Step 7 — 회차 · 카드(12-24 · 카드 1통)
- 회차 응답 ok · ran · total 1 · sent 1 · failed 0 · note guardian:0 · uuid/토큰 없음 · sent_today 1
- ① 폰 카드: 그림 · 제목 · 질문 · 「묵상 펴 보기」 다 보임(친구 「네」)
- ② 「묵상 펴 보기」 → **운영 앱 첫 화면**(카카오 쪽 아님 → 멈춤 아님). 까닭: 단추 주소 `?w=kmed` 를 받는 getWidgetTarget 은 가지에만(origin/main · 라이브 app.js kmed 0건). 가지 코드는 localhost:8765/?w=kmed 로 확인 → 🌿 오늘의 묵상 창이 바로 열림 · 「✓ 카톡으로 받는 중」. 창 글 「준비하고 있어요」는 개발 프로젝트에 sermon 함수가 없어(404) 앱이 설교 목록을 못 받는 개발 빈틈 — 운영은 앱 · 서버가 같은 운영 sermons 를 같은 규칙(findSermonForVerse · summary)으로 읽음. → **T25 실기기에서 「묵상 펴 보기」가 운영 묵상 창(실제 글)을 여는지 확인할 것**
pcWebp: 보인다(친구 「네」 · PC 카카오톡 같은 방에서 카드 그림 보임) — 관문 ④ 통과

### Step 8 — 카카오 쪽 메시지 동의 거두기(12-24 · 1차)
oneItemRevoke: 된다 — 다만 **「카카오톡 메시지 전송」을 거두면 「성경말씀 암송 (고척교회)」가 연결된 서비스 관리 목록에서 통째로 사라짐**(친구 「아니요」 · 동의 항목이 메시지 하나뿐)
menuPath: 같다 — 폰 카카오톡 › 더보기 › 설정 › 카카오계정 › 연결된 서비스 관리 › 「성경말씀 암송 (고척교회)」(친구 「네」)
- 1차 회차: reset 때 ready_rows 1 → 회차 total 0 · sent 0 → 줄 rows 0. 회차 · 정리 SQL 은 지우지 않음(guardian:0 · cleaned:0 · cleanup 은 7일 끊김/60일 안 보냄만). 그 사이 친구가 개발 앱에서 [끄기] 또는 [다시 연결]을 누름(친구 답) → kmOff 또는 kmFinish 실패 갈래가 줄을 지운 것 → scope402 는 2차로 다시 본다(메시지 +1 · 모두 5통 — 친구에게 알림)

### 다시 연결(12-24 15:25 · 확인 메시지 1통 · 폰 계정)
- 친구 크롬에 카카오 계정 둘(폰 계정 · 다른 계정 — 주소는 적지 않음). 폰 카카오톡 = 둘째 계정. 2:30 카드 · 3:25 확인 메시지 모두 폰 계정 『나와의 채팅』에 도착(친구 그림)
- 동의 화면 표시가 계정마다 갈림: 다른 계정(이 앱 처음) = 「(필수) 서비스 접근권한 동의 · 카카오톡 메시지 전송」 + [전체 선택하기] / 폰 계정(메시지 동의를 카카오에서 거둔 뒤 다시) = 「(선택) …」 + 체크된 채 [확인하고 계속하기]. 카카오 문서에 표시 규칙 없음 → 단정 안 함. 「선택」이라 체크를 빼고 계속할 수 있음 → 서버 no-consent · 콜백 「『카카오톡 메시지 전송』에 동의해 주셔야 보내 드릴 수 있어요」(kakao/kakao.js) — 이미 다룸
- ⚠️ 앞선 [끄기]→[다시 연결] 때 다른 계정으로 연결돼 그 계정 『나와의 채팅』에 확인 메시지 1통이 더 갔을 수 있음(친구 「연결됐다 · 폰엔 안 옴」) — 그 계정 카카오 쪽 연결은 남았을 수 있음(우리 줄은 지금 폰 계정 하나)
- 개발 links rows 1 live 1 sent_today 0 · connected 15:25

### Step 8 — 2차(12-24 · 폰 계정 · 메시지 0)
- 친구가 폰 카카오톡에서 「카카오톡 메시지 전송」을 거둠 → 앱이 목록에서 통째로 사라짐(1차와 같음) · 앱은 안 누름
- reset ready_rows 1 → 회차 ok · ran · total 1 · sent 0 · failed 1 · note broken:1 · system/unknown/other 0 · 브레이커 없음 → 링크 rows 1 live 0 **broken_token 1** (broken_scope 0)
scope402: 확인 못 함(앱째 끊김 — 이 앱의 동의 항목이 메시지 하나뿐이라 거두면 카카오가 앱 연결째 없앰 → 토큰 갱신이 사람 단위 실패 → reason token) · **사람 단위 끊김으로 바르게 분류됨(정상)**
- 갈림 ㉢ 아님(컨트롤러 판단): ㉢ 의 전제 「메시지 동의만 거둠」이 이 앱에서는 성립하지 않음 — 지시문 Step 8 「앱째 끊은 경우 broken_token 1 이 정상」 줄에 해당. 방침 5항은 T23 Step 9 「앱째 사라짐」 갈림으로 맞춘다. -402(scope) 갈래는 동의 항목이 둘 이상이 될 때만 생김(지금 코드가 이미 다룸 · 순수 시험 있음).

### Step 9 — 끊긴 뒤 다시 연결(12-24 15:32 · 확인 메시지 1통)
- 설정 칸: 「카톡 연결이 끊겼어요」(붉은 글) · [다시 연결] · [끄기] · 「새벽 5시 무렵 · 나와의 채팅 · 알림 소리 없음」(친구 그림)
- [다시 연결] → 폰 계정 · 확인 메시지 3:32 도착(친구 그림)
revocable: 모름(REST API 테스트 도구는 친구 수고를 덜려고 건너뜀 — Step 10 의 실제 끄기로 대신 봄)
meFields: 모름(도구 건너뜀) — 다만 property_keys 를 실은 me 로 연결이 네 번 성공 → 갈림 ㉣ 아님

### Step 10 — 앱에서 끄기(12-24 15:35 · 메시지 0)
- 앱 [끄기] → 「껐어요 …」 떴음(친구 「떴어요」) · 개발 links rows 0
offRevokes: 예 — 폰 카카오톡 › 연결된 서비스 관리 › 「성경말씀 암송 (고척교회)」 상세에 『카카오톡 메시지 전송』 없음(회원번호 · 연결일자만 · [연결 해제] 단추) — 값은 적지 않음
앱 연결 남음(연결 끊기 안 함): 예 — 목록에 그대로 남음(친구 그림) · kakao-memo.ts 의 user/unlink · user/logout 0곳
- 대비: 사용자가 카카오 쪽에서 메시지 동의를 거두면 앱째 목록에서 사라짐(Step 8) · 우리 끄기(revoke/scopes)는 동의만 거두고 연결은 남김(Step 10)

### Step 12 — 폰에서 비밀번호 없이(12-24 15:40~ · 1차)
- PC 시크릿 창 [카카오로 연결하기] → 카카오 로그인 = **아이디·비밀번호로 로그인**(친구 답) → 그대로 연결까지 감 → 개발 links connected 15:41:18 · **확인 메시지 3:41 폰 계정 도착(친구 그림 · 예정에 없던 1통)**
- ⓐ 카톡 안에서 링크 열기: **비밀번호 안 물음** — 「바로 연결됨」· 끝 화면 「성경암송 첫화면」(친구 답). 이미 15:41 에 동의가 다시 생긴 뒤라 동의 화면 없이 넘어감 → 동의 화면이 뜨는지는 이 회차로 못 봄 · 끝 화면이 첫 화면인 까닭은 모름(폰은 localhost 콜백에 못 닿음)
- ⓑ 폰 크롬: 1차 못 함 — 카톡에서 복사하니 주소 없는 글만(확인 메시지 글을 복사한 듯) → 2차 진행
- 동의 누름: 예 — PC 시크릿 창에서(연결까지 감). ⚠️ 동의는 앱 단위 → Step 18 에서 친구 [끄기](revoke/scopes)로 거둔 뒤 운영 ㉡ 로 간다(T25 Step 5 ① 이 읽는다)
- ⚠️ 바로잡음(12-24 15:55): 폰 『나와의 채팅』에 주소 메시지가 없음(친구 그림 — 2:29 확인 · 2:30 카드 · 확인 메시지들뿐). → 위 ⓐ 「바로 연결됨 · 성경암송 첫화면」은 카톡 메시지 단추([앱 열기]/[묵상 펴 보기])를 누른 것으로 보임 = 카카오 동의 화면 시험이 아님 → **ⓐ 도 아직 안 봄**. 2차: 친구 [끄기](동의 거둠 · 메시지 0) → 새 시크릿 창에서 주소만 복사(PC 로그인 ✗) → PC 카톡 『나와의 채팅』으로 → 폰 ⓐ·ⓑ
- 2차 준비(12-24 ~16:00): 친구 [끄기] → 개발 links rows 0 live 0(동의 거둠 · 메시지 0) · 새 시크릿 창에서 authorize 주소 복사됨(kauth · scope=talk_message · 값은 적지 않음) → 폰으로 보내는 중
- 2차 ⓐ 카톡 안에서 열기: **비밀번호 안 물음 → 동의 화면까지 감 · 누르지 않음**(친구 답 · 12-24 ~16:00) → ⓐ 예
- 2차 ⓑ 폰 크롬에 붙여 넣기: **카카오계정·비밀번호 입력 화면**(친구 답) → ⓑ 아니오
phoneNoPw: 아니오(ⓐ 예 — 카톡 안에서는 비밀번호 없이 동의 화면까지 · ⓑ 아니오 — 폰 크롬은 계정·비밀번호 화면) · 동의 누름: 2차 아니오(1차는 PC 시크릿 창에서 예 → [끄기]로 거둠 · links 0)
→ **갈림 ㉤ — 멈춤**(지시문: 카카오 SDK 간편로그인 길은 이 계획 밖 · 친구와 정한 뒤 새 작은 계획). 다른 단추(「카카오톡으로 로그인」·QR) 있는지 친구 그림으로 확인 중 · Step 11(가족)은 결정 뒤로 미룸

### T22b 앞일 — 친구 콘솔(12-24 ~16:40 · 값 없음)
- 친구 「반영했음」: ⓐ 1639122 JavaScript 키 = config.js PROD.KAKAO(ⓑ 를 했으니 같다로 이해 — 친구에게 확인 말함) · ⓑ 그 키 리다이렉트에 https://gocheok.onlybible.kr/kakao/ 더함 · ⓒ 개발 JS 키 「카톡 묵상 개발」(도메인 http://localhost:8765 · 리다이렉트 http://localhost:8765/kakao/) → worktree js/config.js:26 DEV.KAKAO 채움(32자 16진수 · 21줄과 다름 · 커밋 전)

### T22b-2 — 카카오 간편로그인(12-24 · 개발 · 앱 1639122 · 값 · 키 · user_id 없음)
prodJsKey: 같다(친구 콘솔 ⓐ — ⓑ 운영 JS 키에 리다이렉트 https://gocheok.onlybible.kr/kakao/ 더함)
devJsKey: 예(친구 콘솔 ⓒ — 도메인 http://localhost:8765 · 리다이렉트 http://localhost:8765/kakao/ · config.js DEV.KAKAO 32자 hex · 운영 키와 다름 · 커밋 37981510)
- 준비(Step 2): kakao-memo.js 487324a2 · 서버는 8dbaf19a 뒤 무변경(개발 api 는 8dbaf19a 판 — 다시 안 올림) · 8765 LISTENING PID = 파일 PID · 서버가 새 kakao-memo.js 를 줌 · users 83 · 문 "on" · links rows 0
- ⚠️ 12-24 19:56 다른 세션이 개발 api 를 main(4006e789) 판으로 다시 올려 km 액션이 개발에서 빠짐(getConfig kakaoMemoOpen → 허용되지 않은 키 · kmStatus → unknown action) → 친구 설정 칸 안 보임. 가지에 origin/main(5fcf847c) 합침 = 3358b02f(충돌 app.js 한 곳 · 둘 다 살림 · 시험 940/938 · preflight 통과) → 개발 api 다시 올림(--allow-ahead · 더해진 것 km* 여섯만) → getConfig on · kmStatus no-user · 스모크 18/0. 바쁜 다른 세션에 알림 보냄(그 세션이 올린 쪽인지는 모름)
- 상대 세션 답(20:1x): 19:56 개발 api 배포는 save-outbox 세션 · 일 끝남(운영 v3.847) · 오늘 밤 개발 api 다시 올릴 계획 없음 · 올리면 kakao-memo worktree 에서 하거나 먼저 알림
easyLogin: PC 교환 예 — 12-24 20:22 PC 크롬 시크릿 창 · 주소 ka=sdk/2.8.4 · auth_tran_id(SDK 길) · PC 라 계정 로그인 화면(through_account=true · talk_login=hidden — PC 는 카톡 로그인 단추 숨김) · 동의 화면 「성경말씀 암송 (고척교회) | 고척교회」 · (필수) 서비스 접근권한 동의 · 카카오톡 메시지 전송 · [전체 선택하기] → 연결됨 · 확인 메시지 8:22 폰 계정 도착(친구 그림) → **JS 키 code 를 전용 REST 키(카톡 묵상 개발)+시크릿으로 바꿀 수 있다**(갈림 ㉮ 아님)
- PC [끄기] → links rows 0 · live 0(메시지 0) · 친구 chrome://inspect 포트 포워딩 8765 → 127.0.0.1:8765 넣음
- 폰 잇기: chrome://inspect 는 허용 창이 안 떠 Pending 그대로 → 친구 허락 뒤 구글 공식 platform-tools(7.8MB · Google LLC 서명 Valid · $SP/platform-tools-dl) adb → unauthorized → 친구 [허용] → device(SM-S918N) · adb reverse tcp:8765 tcp:8765 · 폰 안에서 localhost:8765 → 200

### T22b-2 Step 5 — 폰 크롬 간편로그인 (12-24 밤)
- 1차(시크릿 탭): SDK 길은 탔으나(ka=sdk · auth_tran_id) accounts.kakao.com 계정 로그인 화면(through_account=true · talk_login=hidden) → 카톡 intent 가 막혀 browser_fallback_url 로 감. UA = Android 10; K · Chrome 159 · mobile=true → isSupportEasyLogin 은 참. 원인 = 시크릿 탭(다른 앱 열기 막힘)으로 봄.
- 2차(일반 탭): ⓐ 카톡 열림 = 예(adb 로 맨 앞 화면 com.kakao.talk/com.kakao.sdk.CapriLoggedInActivity 확인) · ⓑ 비밀번호 = 안 물음 · ⓒ 동의 단추 = 「동의하고 계속하기」(카카오 로그인 동의 · (필수) 서비스 접근권한 · 카카오톡 메시지 전송) · ⓓ 돌아옴 = 크롬으로 저절로 · ⓔ 크롬 = 앱 첫 화면(localhost:8765/) · 개발 DB kakao_memo_links rows 1 · live 1.
- ⇒ 관문 ③ phoneNoPw(다시) = 예(일반 탭). 시크릿 탭은 계정 로그인으로 떨어진다(안내문 후보 아님 — 성도님은 시크릿 탭을 안 씀 · 기록만).
- 환영 메시지 도착 = 예(폰 「나와의 채팅」 오후 8:59 · 카드 「앱 열기」 단추 · 아래 앱 이름 「성경말씀 암송 (고척교회)」). 이번 밤 실제 보낸 메시지 누계: 8:22(PC) · 8:59(폰 크롬).
- 취소 시험(메시지 0): [끄기] → [켜기] → 카톡 동의 화면 「취소」 → 크롬으로 저절로 · localhost:8765/kakao/ 에 「카카오에서 동의하지 않으셨어요. 원하시면 앱에서 다시 눌러 주세요」 + [앱 화면으로] (denied 글 · 정상).
- 삼성 인터넷(메시지 1): 카톡 동의 → 삼성 인터넷으로 저절로 돌아옴 · 환영 메시지 오후 9:06 도착 · 비밀번호 언급 없음(안 물음으로 봄). ⇒ 폰 크롬·삼성 인터넷 둘 다 간편로그인 통과. 이번 밤 메시지 누계 3(8:22 PC · 8:59 크롬 · 9:06 삼성).
easyLogin(폰): 폰 카톡 열림 예(크롬 일반 탭 · 삼성 인터넷 일반 탭) · 비밀번호 물음 아니오 · 동의 단추 「동의하고 계속하기」 · 돌아옴 저절로(크롬 · 삼성 둘 다) · 콜백 → 앱 첫 화면 · 확인 메시지 폰 크롬 8:59 · 삼성 9:06 · 취소 → 저절로 돌아와 「카카오에서 동의하지 않으셨어요…」 + [앱 화면으로] · 시크릿 탭은 카톡이 안 열리고 계정 로그인 화면(browser_fallback_url)
phoneNoPw(다시 · T22b): ⓐ 예(T22 2차 · 카톡 안) · ⓑ 예(SDK 길 · 일반 탭 · 크롬·삼성 둘 다) — 시크릿 탭은 아니오(카톡 앱을 못 열어 계정 로그인으로 떨어짐 · 성도님 평소 길 아님 · 기록만) · 동의 누름 예 → [끄기]로 거둠(크롬) · 10분 시간 초과 안 봄(T25 관찰 ①로) · 작은 링크 안 봄(REST 주소 = T22 ⓑ 에서 계정·비밀번호 화면 확인됨)
→ 갈림 ㉤ 풀림(관문 ③ 통과). 갈림 ㉮~㉳ 걸린 것 없음(시크릿 탭 ㉰ 은 일반 탭에서 풀림).
- 삼성 [끄기] 1차: 서버에 안 닿음(links 줄 connected=updated=21:06 그대로 · 까닭 모름 — 친구 답 없음) → 문 다시 test 로 열고 2차 [끄기] → 「껐어요」 · rows 0 · 문 다시 0행(처음 값).
- 시험 설교 km-dev-sermon 지움(left 0) · 개발 문 0행(처음 값). 가족 시험(T22 Step 11)은 친구 뜻으로 다음에 — 그때 km-dev-door-test.sql 로 문을 열고 8765 서버를 다시 띄운다(설교는 필요 없음).

## 상태
- 2026-12 운영 반영(문 닫힘) — 표 · 함수 · 합치기 · api · 시크릿 다섯 · 크론 둘 · 방침(T23) · 보호자 확인 기준 `KM_GUARDIAN_SINCE`(T24 Step 10b · 값은 코드 — 이 기능 전에 보호자 확인을 마친 어린이는 켤 때 보호자 확인 판을 한 번 더 본다).
- 🧪 열림 2026-12-25 05:16 KST(kakaoMemoOpen "test" · 🧪 명단 1명) — 첫 관문 ㉡ 통과(담당자 연결 → 끄기: 앱 연결은 남고 「카카오톡 메시지 전송」만 사라짐 · 📤 공유 그대로 · 다시 연결) · 05:20 회차가 05:19 에 연결한 담당자에게 그날 카드 1통(정상 — 05:00 을 놓친 분을 챙기는 회차).
- **모두에게 열림 2026-12-25 10:2x KST**(kakaoMemoOpen "on" · 담당자 「다 열어 주세요」 — 🧪 아닌 성도님 폰에 칸이 안 보인다는 말 끝에 · 첫 화면 띠 · 묵상 창 단추는 숨긴 그대로 · 게시판 공지는 사흘 뒤) — 개발 보호자 확인 판 확인(11:0x · 판 글 8줄 같음 · 「닫기」 뒤 연결 0) · 첫 관문 ㉠ 통과(14:1x · 🧪 아닌 성도님 연결 → 확인 메시지 도착 · 운영 연결 2) · 설명서 「매일 묵상」 장에 카톡 한 줄(문이 보일 때만 · v3.850 · 카톡 개인정보 시험의 자르기를 함수 끝까지로 고침).
- 남음: App Store Connect 「App Privacy」 User ID 확인(`자료/store/README.md` — T26 전에 볼 것이었다 · 담당자) · 실기기 다섯 · 사흘 회차(12-26~28) · 게시판 공지(사흘 뒤 · 담당자 승인).

## 메뉴 권한 — 돌아오기 시험 (2026-12-29)
🔒 메뉴의 카카오 확인을 만들기 전에, 카카오에 다녀온 뒤 **시작한 곳**(같은 기기 저장소)으로 돌아오는지를 실기기에서 쟀다 — **친구 확인: 모두 ✅**.
시험 페이지(`kakao/probe.*`) · `kmcbMain` 의 `probe.` 갈래 · 설정의 「🧪 카카오 돌아오기 시험」 링크는 잰 뒤 지웠다(다시 재려면 `git log -- kakao/probe.js`).
