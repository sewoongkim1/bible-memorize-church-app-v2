# 💬 카톡으로 묵상 받기 — 설계 (2026-12-24 · 친구와 정한 넷 + 「묻지 말고 진행」 · 다섯 눈 검토 77건 반영)

## 목적
카톡은 매일 여시지만 앱 알림은 안 켜신 분들(특히 어르신)께, 묵상이 준비된 날 새벽마다 「오늘의 묵상」 카드를 각자의 카카오톡 **「나와의 채팅」**에 놓아 드린다. 카드 단추로 오늘의 묵상 창을 연다.
- 지금 앱 알림을 받는 분은 적다(구독 약 35명 · 활동자 225명 가운데 27명 — 2026-09 분석). 카톡은 거의 모두 쓰신다.
- 친구가 정한 것(2026-12-24): ① 대상 = 모두(알림 못 켜신 분 · 알림 받는 분의 보관본 · 가족에게 「전달」하기 쉽게) ② **새벽 5시 고정**(고르는 칸 없음) ③ 연결 자리 = **오늘의 묵상 창 + 설정 + 첫 화면 안내 띠**(연결한 분께는 숨김) ④ 카드 = **그날 묵상 그림 + 묵상 제목 + 오늘의 질문 + 「묵상 펴 보기」 단추**.
- 설계가 대신 정한 것(친구 확인 필요): 어린 부서(보호자 확인 대상)는 연결하지 않음 · 묵상이 준비 안 된 날은 보내지 않음 · 받을 시각을 고르는 칸 없음.

## 12-24 시험에서 안 것 (카카오 데모 앱 · 친구 계정)
- 「나에게 보내기」 텍스트·피드 카드 모두 도착 · webp 그림(`img/share/card-christmas-1.webp`) 폰에서 잘 보임.
- **알림이 울리지 않는다**(화면 끈 폰 · 카톡 닫은 채). 데브톡 카카오 답변도 같다 — 「나에게 보내기는 메모 용도라 알림이 발생하지 않는다」(devtalk.kakao.com/t/api/139246 · 공식 문서에는 없음).
  → 이 기능은 「깨워 주는 알림」이 아니라 **「카톡 『나와의 채팅』 방에 와 있는 묵상」**이다.

## ⚠️ 먼저 정할 것 — 카카오 정책 (0단계 관문 · 개발 품을 들이기 전에 친구가)
- **공식 문서 본문**(카카오톡 메시지 공통 · developers.kakao.com/docs/ko/kakaotalk-message/common): 「두 제품 모두 사용자간 메시지 전송만 지원하며, **서비스가 사용자에게 메시지를 발송할 수 없습니다.**」 권장 용도도 「사용자간 상호작용」이다.
  매일 새벽 서버(크론)가 보내는 이 기능은 성도님이 스스로 켜셨어도 「서비스가 사용자에게 보내는 것」으로 읽힐 수 있다 — **회색 지대가 아니라 위반으로 볼 여지가 크다.**
- 「나에게 발송」은 공식 쿼터 표에서 「발송 건수 제한 없음」이다. 「검수 없이 보낼 수 있다」는 **데브톡 답변**이다(공식 문서 아님).
- 위반이면 운영정책 제8조(경고 → 데이터 삭제 요구 → 일시정지 → 해지)로 **앱 단위** 제재 — 그래서 아래 ① 전용 카카오 앱으로 떼어 둔다.
- 고를 길:
  - **가. 그대로 만든다** — 위험을 안고, 전용 앱 · 본인이 켜고 끔 · 하루 한 통 · 광고 없음 · 문을 닫으면 즉시 멈춤으로 줄인다.
  - **나. 카카오에 먼저 묻는다** — 데브톡(공개 게시판 · 교회 이름 없이 「사용자가 켜면 하루 한 통 나에게 보내기를 서버가 보내도 되나」) 또는 카카오 고객센터. 답을 받고 가/다를 고른다. **게시는 친구 허락 뒤에만.**
  - **다. 정책 안쪽의 다른 길** — 앱 안 「오늘 묵상 카톡 나에게 보내기」 단추(성도님이 누를 때만 · 서버 자동 발송 없음) 또는 교회 카카오 채널 브랜드 메시지(유료 · 1통 100원+부가세).
- 이 설계서는 **가**(또는 나의 답이 「된다」)를 전제로 쓴다.

## 하지 않는 것 (지금은)
받을 시각 고르기 · 이번 주 암송 말씀 줄 · 가족·친구에게 보내기(친구 발송 — 검수·쿼터) · 저녁 묵상 · 카카오 연결 끊기 웹훅(아래 「정리」가 대신) · 교회 어드민 새 통계 화면(발송 이력 `push_log` 로 본다) · 어린 부서 연결 · 카드에 성도님 이름 · 카카오 SDK 간편로그인(1단계 관문 ③ 결과로 필요할 때만) · 이 연결을 로그인 식별자로 쓰기(⚠️ 쓰려면 state 를 한 번만 쓰기로 다시 설계해야 한다).

## 큰 결정 넷

### ① 카카오 앱을 **새로 둘** 만든다 — 운영 「고척교회 매일 묵상」 · 개발 「고척교회 매일 묵상(개발)」
지금 「고척교회」 카카오 앱(📤 공유 카드 JavaScript 키)은 **교회 어드민 카카오 로그인 앱과 같은 앱**이다(church-admin `js/core/auth.js` · `docs/notes/prayer-book.md` 203줄). 거기에 붙이면 ① 「끄기」의 카카오 연결 끊기(`/v1/user/unlink`)가 담당자의 **교회 어드민 로그인 연결까지 끊고** ② 정책 제재가 📤 공유 · 어드민 로그인까지 멈추고 ③ 클라이언트 시크릿 · 동의 화면이 어드민과 엮인다.
- 새 앱의 동의항목은 **`talk_message` 하나**. 개인정보 동의항목이 없으니 비즈 앱 전환 없이 시작할 수 있어 **보인다**. 다만 공식 동의항목 표는 `talk_message` 를 「제한된 기능 제공 · 사용 권한 신청」으로 표시한다 — 권한을 받기 전에는 앱 멤버만 되거나 쿼터가 걸릴 수 있고, 그 제한을 푸는 신청은 비즈 앱 + 심사다. → 1단계 관문 ②에서 앱 멤버가 아닌 계정으로 확인한다.
- **개발 앱을 따로** 두는 까닭: 연결 끊기와 토큰은 카카오 앱 단위라, 한 앱을 같이 쓰면 개발에서 「끄기」를 누르는 순간 같은 분(친구 · 🧪 참여자)의 운영 연결까지 죽는다.
- 오너는 친구 계정으로 시작한다. 교회 명의로 옮길 때는 교회 카카오계정을 멤버로 넣고 역할을 Owner 로 바꾼다(카카오 문서 「오너 변경」).
- ⚠️ **이 결정은 카카오 답을 받기 전까지 보류**(2026-12-24 조사): 카카오 앱 설정 문서(developers.kakao.com/docs/ko/app-setting/app)는 앱을 서비스마다 하나 두고, 이미 로그인 · 공유를 쓰면 기존 앱을 쓰라고 안내한다. 운영정책 제5조는 같은 서비스(같은 사이트 도메인이면 같은 서비스로 본다)에 앱 여럿을 운영하는 것을 금지하고, 제8조 단서는 제5조 위반을 경고 없이 해지할 수 있게 둔다. 오너 계정이 차단되면 그 오너의 앱이 모두 막히므로 앱을 떼어도 격리가 완전하지 않다.
  → 데브톡 질문(5번)에 답을 받기 전에는 **카카오 앱을 새로 만들지 않는다.** 「기존 앱에 붙여라」는 답이면 다음처럼 바꾼다. 끄기는 연결 끊기(unlink) 대신 **동의 철회**(`POST /v2/user/revoke/scopes` · `talk_message` 만)로 해서 교회 어드민 로그인 연결을 건드리지 않는다. 시크릿 · 동의 화면은 어드민과 같이 쓴다. 개발은 공식 「테스트 앱」(비즈 앱 · 테스트 앱 멤버만)으로 한다.

### ② 연결은 **Supabase Auth 없이**, 서버(api)가 카카오 REST 로 직접 한다
Supabase Auth 카카오 로그인(교회 어드민 방식)은 성도님마다 `auth.users` · `authenticated` JWT 를 만들고(⚠️ CLAUDE.md 「authenticated = 카카오 계정만 있으면 누구나」의 범위가 넓어짐), 이메일·프로필 동의를 억지로 받으며, refresh token 을 보관해 주지 않아 매일 보내기에 맞지 않는다.
- 흐름: 앱 「카카오로 연결하기」 → api `kmStart` 가 카카오 인가 주소를 만들어 줌(`scope=talk_message` · 암호화 `state`) → 그 주소로 이동 → 카카오 동의 → **고정 콜백 페이지 `/kakao/`** → api `kmFinish` 가 REST API 키 + 클라이언트 시크릿으로 code→토큰 교환 → 응답 `scope` 에 `talk_message` 가 있는지 확인 → `/v2/user/me` 한 번(카카오 회원번호 · 24시간 안에 안 부르면 카카오가 「가입 미완료」로 끊는다) → refresh token 암호화 저장 → 확인 메시지 한 통.
- 앱은 **카카오 SDK 를 쓰지 않는다** — REST 주소로 바로 이동한다. 앱 본체의 📤 공유용 `Kakao.init`(옛 앱 키)과 부딪히지 않고, 개발(localhost)에서도 끝까지 시험할 수 있다. 폰에서 카카오 비밀번호를 쳐야 하는 길이면(관문 ③) `/kakao/` 쪽에서 새 앱 JavaScript 키로 `Kakao.Auth.authorize`(간편로그인)를 부르는 길을 더한다 — 그때 0단계에 JS SDK 도메인 등록을 더한다.
- **state** = 서버 키(AES-GCM · ④)로 암호화한 `{uid, env, iat}` · 15분 유효. 주소 · 카카오 서버 · 사파리 기록에 user_id 가 **보이지 않는다.**
  - 되쓰기 막기: 그 계정에 이미 연결 줄이 있고 `state.iat` 가 그 줄의 `connected_at` 보다 이르면 `expired` 로 거절 — 연결을 마친 뒤 기록에서 state 를 되쓰는 길이 막힌다(표를 늘리지 않음).
  - 같은 카카오가 이미 **다른 계정**에 이어져 있으면 말없이 옮기지 않고 `linked-elsewhere` 로 거절한다(부부가 같이 쓰는 기기에서 가족의 카카오 세션이 남아 조용히 이어지는 경우 · 남의 state 로 빼앗기 · 두 계정 사이를 오가는 일을 막는다).
  - `env` 는 앱이 보낸 값이라 **pushEnv 아홉 값**(ios-app · kakao · inapp · ios-home · ios-browser · android-app · samsung · android · pc — `js/push.js` 158-172) 밖이면 `pc` 로 바꿔 싣는다.
- 콜백 페이지는 **app.js 를 싣지 않는 작은 정적 페이지**다(app.js 의 `promptOpenExternal` 이 code 를 단 주소를 밖으로 튕기고, 13,000줄 앱과 소개 화면을 거치게 되므로). 받자마자 `history.replaceState` 로 code · state 를 주소에서 지운다. 새 폴더라 `tools/site.py` `SITE_DIRS` 에 `kakao` 를 더한다(빠뜨리면 운영에서만 404 — preflight 가 못 잡는다).

### ③ 껍데기(스토어) 새 판 없이, 기기별 돌아오는 길을 안내한다
| 시작한 곳(state.env) | 카카오 동의는 어디서 | 콜백 페이지의 돌아가기 단추 |
|---|---|---|
| `ios-app`(아이폰 Capacitor · `allowNavigation` 없음) | **사파리**로 넘어감 | 「앱으로 돌아가기」 = `gocheokmemorize://home`(위젯용으로 이미 있는 주소 체계) + 「이 사파리 창은 닫으셔도 돼요」 |
| `android-app`(플레이 앱 TWA · 설치 PWA) | 같은 창 위 주소줄 | 페이지가 `display-mode: standalone` 이면 「앱 화면으로」 = `/` · 아니면(크롬 탭에 떨어짐) 플레이 앱 intent(`routeKakaoCard` 꼴) |
| `kakao` · `inapp`(카톡 안 브라우저) | 같은 창 | 「앱 화면으로」 = `/`(카톡 안이면 `/` 에서 기존 `promptOpenExternal` 이 다시 넘긴다) |
| 그 밖(`ios-home` · `ios-browser` · `samsung` · `android` · `pc`) | 같은 창(PC 는 카카오계정 아이디·비밀번호 화면이 뜰 수 있음) | 「앱 화면으로」 = `/` |
- 앱은 다시 보일 때(`visibilitychange`) 연결 상태를 서버에 다시 묻는다(아이폰 앱은 사파리에서 끝나므로).
- 단추 글 · 주소는 콜백 페이지의 **고정 표에서만** 고르고, 글은 `textContent` 로만 넣는다.

### ④ refresh token 은 **암호화해서** 둔다 — 저장소의 첫 선례
refresh token 은 「그분 카톡 『나와의 채팅』에 아무 글이나 보낼 수 있는 열쇠」다. 평문이면 DB · service_role 키 · 백업(`tools/backup-db.py` data.sql) 하나만 새어도 연결한 모든 성도님 카톡이 피싱 통로가 된다.
- api 안에서 **AES-GCM(crypto.subtle)**. 시크릿 `KAKAO_MEMO_ENC_KEY` = **32바이트 무작위 값의 base64**(암호 문장 아님 · 개발·운영 다른 값). 여기서 **HKDF 로 키 둘**을 끌어낸다 — state 용(`info "km-state-v{판}"`) · 토큰용(`"km-token-v{판}"`).
- IV 는 매번 12바이트 무작위 · AAD(추가 인증 데이터) = state 는 `"km-state|{판}"`, 토큰은 `"km-token|{판}|{user_id}"` — 다른 줄의 암호문을 옮겨 붙이면 풀리지 않는다.
- 키 바꾸기: `KAKAO_MEMO_KEY_VER`(지금 판) + 선택 `KAKAO_MEMO_ENC_KEY_PREV`(옛 판 · 읽기만). 옛 판 줄은 다음 토큰 갱신 때 새 판으로 다시 암호화된다. 옛 판 줄이 0이 되면 PREV 를 지운다. 절차는 노트에.
- 키 원본: 이 PC 저장소 `.env`(커밋 안 됨 · 관리자 암호와 같은 자리). Supabase 함수 시크릿은 다시 읽어 올 수 없으니 원본을 잃으면 모든 토큰이 풀리지 않는다.
- 카카오 refresh token 은 2개월짜리이고, 남은 기간이 1개월 아래일 때 갱신하면 **새 refresh token 이 오고 옛 것은 그 자리에서 폐기된다.** 새 값은 **보내기보다 먼저 저장**하고(실패하면 한 번 더), 두 번 다 실패하면 그날 그분은 보내지 않고 note 에 `save-fail` — 다음 갱신은 `invalid_grant` 로 끊김이 되어 앱이 「다시 연결」을 알린다.
- 응답 · 로그 · push_log 어디에도 토큰 · 카카오 회원번호 · user_id 를 싣지 않는다.

## 데이터 (SQL `supabase/kakao_memo.sql` · 새 표 하나 · 함수 둘)
```
kakao_memo_links
  user_id        uuid primary key references users(id) on delete cascade   -- 한 사람 한 줄
  kakao_id       bigint not null unique      -- 카카오 회원번호(운영 앱 기준) · 한 카카오는 한 계정에만
  token_enc      text not null               -- refresh token AES-GCM 암호문(base64)
  token_iv       text not null
  key_ver        smallint not null default 1
  connected_at   timestamptz not null default now()
  last_ok_at     timestamptz not null default now()   -- 마지막으로 토큰 갱신에 성공한 때
  claimed_at     timestamptz                 -- 이번 회차가 잡은 때(10분 지나면 다시 잡을 수 있음)
  sent_on        date                        -- 마지막으로 보낸 날(KST)
  broken_at      timestamptz                 -- 카카오 쪽에서 끊김을 안 때 → 앱이 「다시 연결」 · 7일 뒤 줄째 지움
  broken_reason  text                        -- 짧은 코드만: token · scope · not-talk-user
  updated_at     timestamptz not null default now()
```
- 만드는 자리 바로 아래 `enable row level security` + `revoke all … from public, anon, authenticated` + `grant all … to service_role`. 정책 · 뷰 없음. `TO authenticated` 금지(스킬 `new-table` · 선례 `prayer_topics.sql`).
- ⚠️ `users` 에 칸을 더하지 않는다 — login 응답이 users 줄을 통째로 앱에 돌려준다.
- 함수 둘 — **`security invoker` · `set search_path = public` · `revoke all on function … from public, anon, authenticated` · `grant execute … to service_role`**(Postgres 함수는 기본으로 PUBLIC 에 EXECUTE 가 붙는다 — public 을 빼면 anon 이 공개 키로 부를 수 있다):
  - `kakao_memo_claim(p_day date, p_limit int, p_all boolean, p_only uuid[]) returns uuid[]` — `broken_at is null` · `sent_on is distinct from p_day` · (`claimed_at is null` 또는 10분 지남) · (`p_all` 또는 `user_id = any(p_only)`)인 줄을 `for update skip locked` 로 `p_limit` 개 잡아 `claimed_at = now()` 로 바꾸고 user_id 배열을 돌려준다(⚠️ 표로 돌려주면 1,000줄에서 잘린다 — edu 선례). **`p_all = false` 에 빈 `p_only` 는 「아무도 없음」**이다(null 로 「모두」를 뜻하지 않는다 — 시험 명단이 비었을 때 모두에게 가는 실수를 막는다).
  - `kakao_memo_link(p_user uuid, p_kakao_id bigint, p_enc text, p_iv text, p_ver smallint) returns text` — 한 트랜잭션에서: 그 카카오가 다른 계정 줄에 있으면 `'linked-elsewhere'`(아무것도 안 바꿈) · 아니면 이 계정 줄을 넣거나 덮어쓴다(같은 카카오로 다시 연결이면 `sent_on` 은 그대로 둬 같은 날 두 통을 막는다 · `broken_at` · `claimed_at` 은 비움) → `'ok'`.
- 크론의 쓰기는 **모두 `update … where user_id = $1 and token_iv = $읽은 값`**(비교 후 바꾸기)이다. insert · upsert 는 하지 않는다 — 크론이 처리하는 사이 성도님이 끄거나(줄 삭제) 다시 연결(새 토큰)해도 되살리거나 덮어쓰지 않는다. 0줄이 바뀌면 그분은 건너뛴다(`changed`).
- **정리**(일일 크론의 첫머리 · 문 · 명단 · 묵상 준비와 **상관없이** 늘 돈다): `broken_at` 이 7일 지난 줄 · `last_ok_at` 이 60일 지난 줄(토큰이 이미 죽었을 것)을 지운다. → 개인정보의 「두 달 안에 지움」이 어느 경우에도 참이 된다.
- 끄기 = **정말 지운다**(줄 삭제 + 카카오 연결 끊기).
- **계정 합치기**(`member_merge.sql` 네 자리: 쓰기 연결 트리거 · `member_merge_counts` · 허용 목록 둘 · 본체): 남는 계정에 줄이 없으면 옮긴다. 둘 다 있으면 **끊기지 않았고 `last_ok_at` 이 늦은 쪽**을 남기고 다른 쪽을 지운다(지운 쪽의 카카오 연결 기록은 카카오에 남지만 토큰이 없어 보내지 못한다). 시험은 개발 전용 파일(`supabase/tests/member_merge_kakao.dev.sql` — `member_merge_prayer.dev.sql` 선례).
- **계정 지우기**: 운영자가 users 줄을 지우기 **전에** `internalKakaoMemoPurge {user_id}` 로 카카오 연결을 끊는다(삭제 절차 노트에 한 줄). 잊어도 cascade 로 줄은 지워진다.

## 서버 (api — 새 모듈 `supabase/functions/api/kakao-memo.ts`)
기도노트 `pray-topics.ts` 꼴 — 타입 표기 없는 JS 문법 · index.ts 를 들여오지 않음(`tests/api-split.test.cjs`) · 역슬래시 금지 · 순수 함수 구간은 node:vm 시험. index.ts 의 switch 가 `km*` 액션을 넘기고, 모듈이 쓰는 것은 deps 로 받는다: `db` · `storeUid` · `needsGuardian` · `lifeError` · `ministryTesterIds` · **`getTodayMeditation`**(index.ts 안 함수 — export 되지 않으므로 deps 로) · `fetch` · `env` · `now` · `kstDay`.
**코드만 먼저 main 에 들어가도 아무 일이 없어야 한다**: 문 값이 없으면 닫힘, 표가 없으면 읽기 오류를 `off`/`closed` 로 조용히 삼킨다(다른 세션의 운영 api 배포에 실려 나가도 안전).

### 액션과 앞단
| 액션 | 받는 것 | user_id 꼴·사람 | 문 `kakaoMemoOpen` | 어린 부서 | 확인 번호 | 돌려주는 것 |
|---|---|---|---|---|---|---|
| `kmStatus` | user_id | ✓ | ✗(줄이 있으면 문과 상관없이) | ✗ | ✗ | `{ok, link: on\|off\|broken}` 만 |
| `kmStart` | user_id · env · device | ✓ | ✓ | **✓ 막음**(`guardian_ok_at` 과 **상관없이** — ptFront 와 다름) | ✓ `lifeError` | `{ok, url}` |
| `kmFinish` | code · state · error | state 의 uid 로 | ✓ | ✓ 막음 | ✗(사파리에는 기기 표식이 없다 — 확인 번호는 kmStart 에서 봤다) | `{ok, env, welcome}` |
| `kmOff` | user_id | ✓ | ✗ | ✗ | ✗(남이 끄는 피해는 「안 받게 됨」뿐) | `{ok}` |
| `internalKakaoMemoDaily` | — | — | 안에서 봄 | 안에서 봄 | — | 회차 집계 |
| `internalKakaoMemoPurge` | user_id 또는 all | — | ✗ | — | — | 지운 수 |
- `internal*` 둘은 index.ts 가 switch 전에 `x-internal-key` 를 `sameSecret` 으로 본다(`internalEduRemind` 꼴 · `INTERNAL_CRON_OK`/`cronOnly` 에는 넣지 않음).
- `kmFinish` 순서: `error` 가 오면 → state 를 풀 수 있으면 env 와 함께 `denied` · state 깨짐 `bad-state` · 15분 지남 · 되쓰기 `expired` → 문 · 사람 · 어린 부서 → 시크릿 없음 `no-key` → code 교환(실패 `exchange`) → `scope` 에 `talk_message` 없음 → 카카오 연결 끊고 `no-consent` → `/v2/user/me`(실패 `exchange`) → `kakao_memo_link`(`linked-elsewhere` 면 그대로 돌려줌 · 카카오 연결은 끊지 않는다 — 다른 계정이 쓰는 연결이다) → 확인 메시지: 성공 `welcome: true` · 사람 단위 거절(-402 · -501 · -401)이면 줄 지우고 카카오 연결 끊고 `send-denied`/`not-talk-user` · 일시 오류면 줄은 두고 `welcome: false`.
- `kmOff`: 줄이 있으면 토큰 갱신 → access token 으로 `/v1/user/unlink`(fetch 8초 한도 · 실패해도 계속) → 줄 삭제.

### 매일 회차 `internalKakaoMemoDaily`
1. **정리**(위 데이터 절) — 늘 먼저.
2. 문: 닫힘이면 push_log `note closed` 남기고 끝. `"test"` 면 `ministryTesterIds()` → 배열(읽기 실패면 `tester-read-fail` 로 끝 · 비면 `no-testers` 로 끝 · `p_all=false`). `"on"` 이면 `p_all=true`.
3. 시크릿이 없으면 `no-key` 로 끝(push_log 의 「묵상 준비 중」 `not-ready` 와 다른 이름).
4. 글: **`getTodayMeditation({})`**(날짜 없이 = 오늘 KST · 앱 묵상 창 · 위젯과 같은 규칙 — `tests/widget-parity.py`). `ready:false` 면 아무에게도 안 보내고 `not-ready`. ⚠️ `dailyPushContent` · `latestVerse` 는 손대지 않는다(주일 전체발송 사고 경고 · 메모리 latest-verse-utc-bug-is-false).
5. 그림: 앱 `medDayLook`(app.js — 그날의 배경)과 같은 고르기를 서버로 옮긴 `kmDayBg(dayNumber)` — 800일 동안 같은 그림을 고르는지 시험이 맞댄다.
6. 잡기: `kakao_memo_claim(오늘, KM_BATCH=20, …)` → 잡은 분들의 users 줄을 읽어 **어린 부서가 됐으면** 카카오 연결 끊고 줄 삭제(`guardian`) → 나머지를 동시 `KM_CONCURRENCY=5` 로: 복호화 → 토큰 갱신 → (새 refresh token 이면 먼저 저장) → 피드 보내기 → 아래 표로 나누기. 카카오 fetch 마다 `AbortSignal.timeout(KM_FETCH_TIMEOUT_MS=8000)`. **한 분을 시작하기 전마다** 시간을 보고, `KM_RUN_BUDGET_MS=100000` 이 지나면 새로 시작하지 않는다(잡혔지만 시작 못 한 분은 `claimed_at` 이 10분 뒤 풀려 05:20 회차가 잡는다 — 함수가 150초에 죽어도 마찬가지).
7. 끝에 push_log 한 줄(③ 참고).

### 카카오 결과 나누기 (HTTP 상태가 아니라 kauth 의 `error`·`error_code`, kapi 의 `code` 로)
| 단계 | 오는 것 | 나눔 | 하는 일 |
|---|---|---|---|
| 복호화 | 실패 | **시스템 오류** | 회차를 멈추고 경보 · 토큰은 그대로 |
| 토큰 갱신 | 성공 | — | 새 refresh token 이 있으면 먼저 저장 · `last_ok_at` |
| 토큰 갱신 | `invalid_grant`(KOE322 등) | **사람 끊김**(token) | `broken_at` · 토큰은 7일 뒤 정리 때 줄째 지움 |
| 토큰 갱신 | `invalid_client`(KOE010 · KOE101) · `unauthorized_client` · KOE004 · 그 밖 KOE | **시스템 오류** | 회차 멈춤 · 경보 · 토큰 그대로(시크릿을 바꾼 날 모두를 지우지 않게) |
| 토큰 갱신 | KOE237(요청 많음) · 5xx · 망 오류 · 시간 초과 | 일시 | 잡힌 채 둠 → 05:20 회차 |
| 보내기(갱신 성공 직후) | `result_code 0` | 성공 | `sent_on = 오늘` · `claimed_at` 비움 |
| 보내기 | -401 · -402 | **사람 끊김**(token · scope) | 위와 같음 |
| 보내기 | -501(카카오톡 미가입·유예) | **사람 끊김**(not-talk-user) | 위와 같음 |
| 보내기 | -1 · -7 · -10 · -603 · -9798 · 5xx · **보내기 전** 망 오류 | 일시 | 잡힌 채 둠 |
| 보내기 | 요청을 보낸 **뒤** 시간 초과(도착 모름) | 모름 | **보낸 것으로 친다**(두 통 막기) · note `unknown` |
| 보내기 | 그 밖(-2 템플릿 오류 등) | 실패(그 밖) | 줄 그대로 · note 에 코드별 건수 · 같은 코드가 회차의 절반을 넘으면 경보 |
- **차단기**: 한 회차에서 처음 처리한 10명 가운데 5명 이상이 「사람 끊김」이면 앱 전체 문제로 보고 그 10명의 끊김 표시를 하지 않은 채 회차를 멈추고 경보. (끊김 표시도 토큰을 바로 지우지 않으니, 잘못 나눠도 노트의 SQL 한 줄로 되살릴 수 있다.)

### 크론 · 기록 · 감시
- **크론**(`supabase/kakao_memo_cron.sql` · **운영 전용**: 개발 DB 에는 pg_cron · pg_net 이 없다 — 개발은 손으로 부른다): `kakao-memo-5` = `'0 20 * * *'`(UTC → **KST 05:00**) · `kakao-memo-5b` = `'20 20 * * *'`(05:20). Vault `edu_remind_service_key` 를 `x-internal-key` 로 싣는 아침 알림 꼴 · 명령에 암호를 넣지 않는다. ⚠️ 이 키를 읽는 작업 수가 문서에 「아홉」으로 적혀 있다 → 열로 고친다(서비스 키를 바꾸는 날 이 크론을 빠뜨리지 않게).
- **push_log**: 회차마다(닫힘 · not-ready · no-testers 포함) 한 줄 — `mode 'kakao-daily'`(⚠️ `'daily'` 금지 — monitor 가 그 mode 의 가장 늦은 줄 하나만 본다) · title(묵상 제목) · total(잡은 수) · sent · failed · ok(시스템 오류 없음) · note 에 건수만: 회차(`run:a`/`b`) · 끊김 · 일시 · 모름 · 그 밖 코드 · `remaining`(시간이 다해 남은 수) · `cleaned` · `system:{코드}`.
- **monitor**(매일 07:12 · 순수 함수 `kmMonitorProblems` 로 떼어 `tests/monitor-guard.test.cjs`): 문을 먼저 읽고 닫힘이면 건너뜀 · 표 · 기록 읽기 오류는 경보 문구 하나. 열려 있고 보낼 수 있는 연결(토큰 있음 · 끊김 아님 · test 면 명단 안)이 있을 때 **오늘의 kakao-daily 줄들을 모아서** 본다: 줄이 없음 · `system:` 이 있음 · not-ready 아닌 줄들의 sent 합 0 이고 total 합 > 0 · 마지막 줄의 remaining > 0 · 끊김 합 ≥ max(3, total 합의 30%) — 하나라도면 텔레그램 경보.
- **새 시크릿**(api 개발·운영 · `docs/notes/backend-api.md` 시크릿 절): `KAKAO_MEMO_REST_KEY` · `KAKAO_MEMO_CLIENT_SECRET` · `KAKAO_MEMO_REDIRECT`(개발 `http://localhost:8765/kakao/` · 운영 `https://gocheok.onlybible.kr/kakao/`) · `KAKAO_MEMO_ENC_KEY` · `KAKAO_MEMO_KEY_VER` · (선택) `KAKAO_MEMO_ENC_KEY_PREV`. 넣는 길: 친구가 키를 이 PC `.env` 에 적고(대화창에 붙이지 않는다) → Claude 가 그 명령 안에서만 읽어 `supabase secrets set`(값은 찍지 않음 · `tools/deploy-fn.py` 는 시크릿을 다루지 않는다).

## 카드 (피드 기본 템플릿 · 이름 · 소속은 넣지 않는다)
- 제목 `🌿 오늘의 묵상 · {heading}`(비면 `🌿 오늘의 묵상`) · 설명 = 오늘의 질문(없으면 묵상 글) — 피드는 제목+설명 합쳐 4줄까지라 설명은 `KM_DESC_MAX=60` 자(코드 포인트)에서 자르고 「…」.
- 그림 = 그날 묵상 배경 `https://gocheok.onlybible.kr/img/share/{bg}.webp`(폭 · 높이 함께). PC 카카오톡이 webp 를 못 보인다는 데브톡 의견(공식 아님) → 관문 ④에서 보고, 안 보이면 JPG 사본을 도구로 만들어 `img/share/kk/` 에 둔다.
- 단추 「묵상 펴 보기」 · 카드 누름 모두 `web_url` · `mobile_web_url` **둘 다** `https://gocheok.onlybible.kr/?w=kmed`. 링크 도메인은 새 앱 「웹 도메인」에 등록된 것이어야 한다(12-24 데모에서 단추가 카카오 쪽으로 간 까닭으로 추정).
  - **기존 딥링크 꼴에 값 하나**: `getWidgetTarget` 이 받는 값(meditation · prayer · psalm)에 `kmed` 를 더해 `meditation` 과 똑같이 연다(`_skipAutoDaily` 로 하루 한 번 저절로 뜨는 묵상과 겹치지 않게) · 기록 이름만 `meditation-kakao`(feature_log 값 표도 함께). 이 값은 `routeAfterLoad` 에서 읽히는데, 그것은 `promptOpenExternal` **뒤**라 카톡 안 브라우저에서 바깥으로 넘어갈 때 주소째 살아남는다.
  - 기기별로 닿는 곳 — **안드로이드 + 플레이 앱**: 카톡 안 브라우저 → 플레이 앱 → 묵상 창 · **안드로이드 앱 없음**: 기본 브라우저 → 로그인돼 있으면 묵상 창, 아니면 로그인 화면 · **아이폰(앱이 있어도)**: 유니버설 링크가 없어 **사파리** → 로그인돼 있으면 묵상 창, 아니면 로그인 화면 · **PC 카톡**: 기본 브라우저.
  - 아이폰 앱을 쓰시는 분이 사파리에서 다시 로그인해야 하는 것은 1판에서 받아들인다. 2단계 실기기에서 보고, 필요하면 사파리에 `kmed` 로 왔을 때 「앱에서 열기(`gocheokmemorize://meditation` — 지금 껍데기로 된다)」 띠를 더한다. 앱 설치로 이끄는 것은 이번 범위가 아니다(카드는 묵상을 여는 데 집중).
- 확인 메시지(연결 직후 · 텍스트 템플릿 200자 안 · link 필수): 「✅ 카톡으로 묵상 받기가 켜졌어요. 이제부터 묵상이 준비된 날 새벽 5시 무렵 오늘의 묵상이 이 『나와의 채팅』에 와요. 알림 소리는 나지 않아요. 끄기: 앱 설정 > 카톡으로 묵상 받기」 · 단추 「앱 열기」(`/`).

## 화면 (기도노트 선례 — 문 · 상태 · 띠 판정은 app.js, 판은 `js/kakao-memo.js` 지연 싣기)
- **app.js**: 문(`kakaoMemoOpen` — `PUBLIC_CONFIG_KEYS` · 캐시 · `refreshKakaoMemoOpen` · 시작 때 refresh 줄은 **맨 끝에** 붙인다 — `tests/relay-front.test.cjs` 가 줄 순서를 본다) · `kmVisible() = (on || (test && ministryTesterCached())) && !어린 부서` · 계정마다 상태 캐시(`km-state::{uid}`: on · off · broken · 없음=모름) · 설정 칸 · 묵상 창 단추 · 첫 화면 띠 · `getWidgetTarget` 의 `kmed`.
- **`js/kakao-memo.js`**(`LAZY_JS.kakaoMemo` · `tests/lazy-load.test.cjs`): 연결 판 · 끄기 확인 판 · `kmStatus` 부르기. index.html 에 동기 스크립트를 더하지 않는다.
- 칸이 보이는 조건: `kmVisible()` **또는** 상태 캐시가 on · broken(문이 닫혀도 · 명단에서 빠져도 이미 연결한 분은 끌 수 있게).
- 상태는 설정 · 묵상 창을 열 때, 첫 화면을 그릴 때(앱 시작에 한 번), 앱이 다시 보일 때 `kmStatus` 로 새로 받는다. **모르면 단추를 보이지 않는다**(잘못된 「꺼짐」 안내를 하지 않게).
- **연결 판**(묵상 창 · 설정 · 첫 화면 띠가 모두 이 판을 연다):
  > 💬 **카톡으로 묵상 받기**
  > 묵상이 준비된 날 새벽 5시 무렵, 오늘의 묵상 카드를 카카오톡 **「나와의 채팅」**으로 보내 드려요.
  > 알림 소리는 나지 않아요. 카톡 「나와의 채팅」 방에서 보실 수 있어요.
  > 카카오 화면이 나오면 동의해 주세요(전에 동의하신 분은 바로 돌아와요).
  > 끄기는 앱 설정에서 언제든 할 수 있어요.
  > [ 카카오로 연결하기 ]
  - 아이폰 앱이면 한 줄 더: 「사파리가 열려요. 연결을 마치면 『앱으로 돌아가기』를 눌러 주세요.」 · PC 면 「폰에서 하시면 더 쉬워요.」
  - `pin-needed` 면 기존 확인 번호 판을 먼저(기도노트와 같은 길).
- **① 오늘의 묵상 창**: 「카톡·문자로 보내기」(`#med-share`) 아래. 꺼짐 → 「💬 카톡으로 매일 받기」 · 켜짐 → 작은 글씨 「✓ 카톡으로 받는 중」 · 끊김 → 「카톡 연결이 끊겼어요 · 다시 연결」.
- **② 설정**: 알림 칸(「🕖 아침 알림 시간」 · 저녁 칸) 다음, `isNativeApp` 갈래 **앞**(웹 · 아이폰 앱 같은 자리). 「💬 카톡으로 묵상 받기」 상태 + [켜기]/[끄기] + 한 줄 「새벽 5시 무렵 · 나와의 채팅 · 알림 소리 없음」. 끄기는 확인 판(창 `alert` 금지) → 「껐어요. 이제 보내지 않아요(이미 보낸 메시지는 카톡에 남아요).」
- **③ 첫 화면 안내 띠**: 상태가 **확실히 꺼짐**일 때만 · ✕ 누르면 30일 접기 · 연결하면 사라짐. 「💬 오늘의 묵상을 카톡으로 받아 보세요 [받기]」. 자리는 1월 1일에 열리는 새 격자 첫 화면(`HOME_GRID_FROM`)에서 구현 때 화면을 보고 정한다(옛 알림 권유 띠 `showPushNudge` 는 홈 정리로 숨겨져 있다 — 되살리지 않는다).
- **콜백 페이지** `kakao/index.html` + `kakao/kakao.js`: `../js/config.js` 로 개발·운영 api 를 고르고 fetch 로 `kmFinish` · `<meta name="referrer" content="no-referrer">` · CSP(`script-src 'self'` — 그래서 스크립트는 따로 파일) · 결과는 큰 글씨 + ③의 돌아가기 단추. 결과를 sessionStorage 에 남겨, code 없이 다시 열리면(새로 고침) 그 결과나 돌아가기 단추만 보인다.
- ⚠️ 문구 규칙(copy-truth): 이 기능을 「알림」이라 부르지 않는다. 시험이 막는 낱말 — 「카톡 알림」 · 「카카오톡 알림」 · 「알려 드려요」 · 「알려드려요」 · 「내일 새벽 5시부터」. 연결 판과 확인 메시지에는 「알림 소리는 나지 않아요」가 꼭 있다. 「매일」에는 「묵상이 준비된 날」을 붙인다. 「위쪽에 있어요」처럼 확인 안 된 카카오 화면 모습은 쓰지 않는다.

### 결과 · 오류 → 화면 문구
| 어디 | 코드 | 성도님께 보이는 말 |
|---|---|---|
| kmStart | `closed` · `no-user` | 「지금은 연결할 수 없어요」(칸은 대개 숨겨져 있다) |
| kmStart · kmFinish | `guardian` | 「어린이·청소년 부서는 이 기능을 쓰지 않아요」 |
| kmStart | `pin-needed` · `pin-locked` | 기존 확인 번호 판 · 기존 잠김 문구 |
| kmStart · kmFinish | `no-key` | 「준비 중이에요. 잠시 뒤 다시 해 주세요」 |
| 콜백 | 성공 `welcome:true` | 「✅ 연결됐어요. 방금 카톡 『나와의 채팅』에 확인 메시지를 보냈어요」 |
| 콜백 | 성공 `welcome:false` | 「✅ 연결됐어요. 묵상이 준비된 날 새벽 5시 무렵 『나와의 채팅』으로 와요」 |
| 콜백 | `denied` | 「카카오에서 동의하지 않으셨어요. 원하시면 앱에서 다시 눌러 주세요」 |
| 콜백 | `expired` · `bad-state` | 「시간이 지났어요. 앱에서 다시 눌러 주세요」 |
| 콜백 | `no-consent` | 「『카카오톡 메시지 전송』에 동의해 주셔야 보내 드릴 수 있어요」 |
| 콜백 | `linked-elsewhere` | 「이 카카오 계정은 이미 다른 이름으로 받고 있어요. 그 이름에서 끄신 뒤 다시 해 주세요」 |
| 콜백 | `not-talk-user` | 「카카오톡을 쓰는 카카오 계정으로 해 주세요」 |
| 콜백 | `send-denied` | 「카카오가 보내기를 막았어요. 교회에 알려 주세요」 |
| 콜백 | `closed` · `no-user` · `exchange` · 그 밖 | 「잠시 뒤 다시 해 주세요」 |

## 개인정보 안내 세 자리 (같은 커밋 · 2단계에서 🧪 문을 열기 **전에**)
`privacy/index.html` · 앱 안 `renderPrivacyInfo` · `renderHelp` 🔒 절. 대조 시험 `tests/kakao-memo-privacy.test.cjs` 도 같은 커밋.
- 1항 모으는 것: 「카톡으로 묵상 받기를 켜신 분만 — 카카오 회원번호 · 메시지를 보내는 권한 토큰(암호화 보관) · 연결한 때 · 보낸 날 · 끊긴 때」.
- 2항 맡기는 곳: 「카카오(카톡으로 묵상 받기) — 켜신 분께 묵상이 준비된 날 새벽 그날의 묵상(이름 · 소속 없음)을 그분의 『나와의 채팅』으로 보냄」.
- 5항 직접 할 수 있는 것: 「앱 설정에서 끄기 — 연결 정보를 바로 지움」 · 「카카오톡 설정 > 카카오계정 > 연결된 서비스 관리에서 끊기 — 교회 서버는 더 보내지 못하고, 남은 연결 정보는 두 달 안에 저절로 지움」 · 지워지는 것 표에 「카카오 연결 정보」.
- 함께 적는다: **이미 보낸 메시지는 성도님 카톡에 남고 교회가 지울 수 없다.**
- 기존 「이름 · 소속 · 진도는 카카오로 가지 않아요」가 계속 참이 되게 카드에 이름을 넣지 않는다.
- 스토어: 플레이 데이터 보안의 「사용자 ID」는 이미 신고됨(카카오 회원번호도 그 범주로 본다) · 아이폰 App Store 「App Privacy」도 같은 판단 · 묵상 글은 성도님 데이터가 아니다(11/05 공유 때와 같은 판단) → `자료/store/README.md` 에 판단 한 줄 · 담당자 확인 목록에 한 줄. **방침 문장을 올리는 날 스토어 심사 중인 판이 있는지 친구에게 확인**(심사 중이면 방침 문장 추가 금지 — 코드와 닫힌 문은 먼저 올려도 된다).

## 단계
**0단계 — 친구가**(코드 없음 · Claude 는 체크리스트만)
1. **정책 판단**(위 「먼저 정할 것」 가 · 나 · 다). 다면 여기서 이 설계를 접고 다른 설계로.
2. 카카오 콘솔(⚠️ **데브톡 답을 받은 뒤** — ① 끝 ⚠️ 참고 · 기존 앱에 붙이라는 답이면 아래를 기존 앱과 그 테스트 앱에) — 앱 둘(운영 · 개발) 각각: [카카오 로그인] 사용 ON · 동의항목 `talk_message`(카카오톡 메시지 전송) **[이용 중 동의]** + 동의 목적 「매일 새벽 오늘의 묵상을 회원님의 카카오톡 『나와의 채팅』으로 보내기 위해」 · 리다이렉트 URI(운영 `https://gocheok.onlybible.kr/kakao/` · 개발 `http://localhost:8765/kakao/` — 끝 슬래시까지 똑같이) · 웹 도메인(운영 `https://gocheok.onlybible.kr` · 개발 `http://localhost:8765`) · 클라이언트 시크릿 ON · 호출 허용 IP 는 **비워 둔다**(Edge Function 나가는 IP 가 고정이 아님) · 앱 아이콘은 교회 마크.
3. REST API 키 · 클라이언트 시크릿을 이 PC 저장소 `.env` 에 적는다 — `KAKAO_MEMO_REST_KEY_PROD` · `KAKAO_MEMO_CLIENT_SECRET_PROD` · `KAKAO_MEMO_REST_KEY_DEV` · `KAKAO_MEMO_CLIENT_SECRET_DEV`(대화창에 붙이지 않음). 암호화 키 `KAKAO_MEMO_ENC_KEY_PROD` · `KAKAO_MEMO_ENC_KEY_DEV` 는 Claude 가 만들어 같은 `.env` 에 적는다(값은 찍지 않음).

**1단계 — 개발에서**(운영은 건드리지 않음)
개발 DB 에 시험용 설교 한 편(요일 묵상 7개 · `mem_verse_no` = 이번 주 구절 — 개발엔 설교가 0건이라 `getTodayMeditation` 이 늘 준비 중이다 · 끝나면 지움) → 표 · 함수(개발) → api 모듈(개발 배포 · `tools/deploy-fn.py`) · 시크릿 → 콜백 페이지 → 화면(문 닫힘인 채 — 운영에 푸시돼도 안 보이고 아무 일도 없다) → 시험.
**관문(모두 통과해야 2단계)**: ① 친구 계정으로 localhost 에서 연결 → 확인 메시지 → 일일 액션을 손으로 한 번 → 카드 도착 → 끄기 → 개발 앱이 카카오 「연결된 서비스」에서 사라짐 ② **앱 멤버가 아닌 카카오 계정**(가족 한 분)으로 ①과 같은 한 바퀴 ③ 개발 `kmStart` 가 준 인가 주소를 **폰에서 열어** 카카오 비밀번호 없이 동의 화면까지 가는지(돌아오는 것은 localhost 라 안 됨 — 상관없다 · 기기별 끝까지는 2단계) ④ PC 카카오톡에서 webp 그림이 보이는지.
막히면 멈추고 친구와 다시(② → 권한 신청은 비즈 앱 + 심사 · ③ → SDK 간편로그인 길 · ④ → JPG 사본).

**2단계 — 운영 🧪 시험 참여자**
SQL 운영(**표 먼저**) → api 운영 배포 · 시크릿 → 크론 SQL → 화면 · 방침 세 자리 bump · 푸시(문은 아직 닫힘) → 배포 확인 뒤 **따로** 문 `"test"` → 실기기 다섯(갤럭시 플레이 앱 · 삼성 인터넷이 기본인 폰 · 아이폰 앱 · 아이폰 사파리 · PC) → 공개 키로 표 · RPC 두 개를 찔러 401/42501 · 운영 `check-authenticated-exposure.sql` 0행 · `security-check.py --only AE` → 사흘 동안 push_log `kakao-daily` 와 카드 도착 확인.

**3단계 — 모두에게**
문 `"on"` → 첫 화면 띠 · 설명서 묵상 장 한 줄 · 게시판 공지(문구는 친구 승인 · 「알림」이라 쓰지 않음) → 주마다 교회 어드민 발송 이력(push_log `kakao-daily`)으로 보낸 수 · 끊김 수를 본다(교회 어드민 `status-format.js` 에 mode 한글 이름 한 줄 — 다른 저장소).

**거두는 법**(정책 제재 · 그만둘 때): 문 닫기(그날부터 안 보냄) → `internalKakaoMemoPurge {all:true}`(모두 카카오 연결 끊고 줄 삭제) → 크론 둘 내리기 → 시크릿 지우기 → 방침 세 자리에서 문장 걷기 · 공지.

## 시험
- 순수(node:vm · `tools/preflight.py` 의 PURE_TESTS 에 등록): state 암호화 · 복호화 · 15분 · 되쓰기(iat < connected_at) · 용도 섞임 · 다른 줄 암호문 거절 · env 허용 목록 · 카드 만들기(제목 · 60자 · 이름 없음) · 결과 나누기 표의 모든 줄 · 차단기 · 어린 부서(`guardian_ok_at` 있어도 거절) · 문 판정 · 빈 명단 = 아무도 없음 · `kmDayBg` ↔ app.js `medDayLook` 800일 · `kmMonitorProblems` · 방침 세 자리 대조 · 화면 문구 금지 낱말 · 콜백 페이지 고정 표(textContent).
- SQL(개발 · BEGIN…ROLLBACK): 공개 키로 표 · `kakao_memo_claim` · `kakao_memo_link` 를 찔러 401/42501 · 같은 날 두 번 안 잡힘 · 10분 지난 잡기는 다시 잡힘 · `p_all=false` 빈 배열 = 0명 · `linked-elsewhere` · 다시 연결 때 `sent_on` 유지 · 정리(7일 · 60일) · 합치기(개발 전용 파일).
- 개발 한 바퀴 · 운영 실기기 — 위 관문과 같다.

## 위험과 대응
| 위험 | 대응 |
|---|---|
| **카카오가 「서비스가 보내는 메시지」로 보고 제재** | 0단계 정책 판단(가 · 나 · 다) · 전용 앱 · 본인이 켜고 끔 · 하루 한 통 · 광고 없음 · 문 닫기 · 거두는 법 |
| 앱 멤버만 보내기가 됨(제한된 기능) | 관문 ② — 막히면 권한 신청(비즈 앱 + 심사) 또는 접기 |
| 어르신이 카카오 비밀번호를 모름 | 관문 ③ — SDK 간편로그인 길 |
| 시크릿을 바꾼 날 모두의 토큰을 지움 | 시스템 오류와 사람 끊김을 코드로 가름 · 차단기 · 끊김도 토큰을 7일 남김 |
| refresh token 유출 | AES-GCM(HKDF 키 둘 · AAD) · 키는 DB 밖 · RLS + revoke(표 · 함수 public 까지) · 어떤 응답 · 로그에도 없음 |
| 암호화 키 분실 | 원본을 `.env` 에 · 복호화 실패는 시스템 오류(지우지 않음) |
| 함수가 150초에 죽음 · 일부 놓침 | 20명씩 · 동시 5 · 한 분마다 시간 확인 · fetch 8초 · 잡기 10분 뒤 풀림 · 05:20 회차 · monitor 의 remaining |
| 같은 날 두 통 | `sent_on` · 도착 모름은 보낸 것으로 · 다시 연결해도 `sent_on` 유지 |
| 끄거나 다시 연결한 줄을 크론이 되살림 | 크론은 비교 후 바꾸기만 · insert/upsert 금지 |
| 아이폰 앱 → 사파리에서 끝남 · 카드도 사파리로 | state 덕에 사파리가 로그인을 몰라도 연결됨 · 큰 「앱으로 돌아가기」 · 카드는 2단계에서 보고 「앱에서 열기」 띠 |
| 「알림」으로 오해 · 사실 아닌 문구 | 금지 낱말 시험 · 「알림 소리는 나지 않아요」 · 「묵상이 준비된 날」 · 「이제부터」 |
| 방침이 사실과 어긋남 | 세 자리 + 대조 시험 같은 커밋 · 정리 단계로 「두 달 안에」를 늘 참으로 · 「이미 보낸 메시지는 남음」 |
| 개발과 운영이 서로의 연결을 끊음 | 카카오 앱을 둘로 |

## 손대는 곳 (구현 계획에서 Task 로 나눈다)
- SQL: `supabase/kakao_memo.sql`(새) · `supabase/kakao_memo_cron.sql`(새 · 운영 전용) · `supabase/member_merge.sql`(네 자리) · `supabase/tests/member_merge_kakao.dev.sql`(새).
- 서버: `supabase/functions/api/kakao-memo.ts`(새) · `supabase/functions/api/index.ts`(switch · internal 키 확인 · deps · `PUBLIC_CONFIG_KEYS` · monitor 판정).
- 화면: `app.js`(문 · 상태 · 설정 칸 · 묵상 창 단추 · 첫 화면 띠 · `getWidgetTarget` 의 `kmed` · `LAZY_JS`) · `js/kakao-memo.js`(새) · `kakao/index.html` · `kakao/kakao.js`(새) · `tools/site.py`(`SITE_DIRS`) · `privacy/index.html` · `renderPrivacyInfo` · `renderHelp`.
- 시험: `tests/kakao-memo-*.test.cjs`(새) · `tests/kakao-memo-privacy.test.cjs`(새) · `tests/lazy-load.test.cjs` · `tests/relay-front.test.cjs`(refresh 줄) · `tests/monitor-guard.test.cjs` · `tools/preflight.py`(PURE_TESTS).
- 문서: `docs/notes/kakao-memo.md`(새 — 키 바꾸기 · 되살리기 SQL · 계정 지우기 · 거두는 법) + `docs/notes/README.md` 색인 한 줄 · `docs/notes/backend-api.md`(액션 · 시크릿) · Vault 키를 쓰는 작업 수 「아홉」을 적은 두 곳 · 계정 삭제 절차 노트 · feature_log 값 표(`meditation-kakao`) · `자료/store/README.md` 판단 줄 · `docs/backlog.md` 6장 · 3단계에 설명서(`guide/`) 묵상 장 한 줄.
- 다른 저장소: 교회 어드민 `status-format.js` 에 `kakao-daily` 한글 이름.

## 검토 반영 기록 (2026-12-24 · 다섯 눈 검토 77건 — 막는 것 6 · 중요 28 · 작은 것 43 · 모두 반박 검증 통과)
초안에서 바뀐 것: 정책 문장을 공식 공통 문서로 바로잡고 판단을 0단계로 · 함수 권한에 public · invoker · 끊김 때 줄 정리(7일 · 60일)와 방침 「두 달 안에」 · kmStatus/kmOff 는 문과 상관없이 · 어린 부서는 보호자 확인과 상관없이 막음 · env 허용 목록과 콜백 고정 표 · 카카오 결과를 코드로 나누는 표와 차단기(시크릿 바꾼 날 모두를 지우는 사고) · 잡기를 `claimed_at`/`sent_on` 둘로(함수가 죽어도 05:20 이 잡음) · monitor 는 그날 줄을 모아서 · 크론은 비교 후 바꾸기만 · 같은 카카오가 다른 계정이면 거절 · state 되쓰기 막기 · HKDF 키 둘과 AAD · 키 바꾸기 · 개발용 카카오 앱 따로 · 개발 설교 한 편 · 크론은 운영 전용 · 카드 링크는 기존 `?w=` 꼴(`kmed`)과 기기별 실제 결과 · 「내일부터」 · 「위쪽에」 문구 걷음 · 지연 싣기 꼴 · 손대는 곳 빠진 자리.
