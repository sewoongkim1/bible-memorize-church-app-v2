# ✍️ 릴레이 성경쓰기

> **언제 읽나:** `js/relay.js` · `supabase/functions/api/relay.ts` · `supabase/relay.sql` · 문 `relayOpen` 을 손댈 때.
> 설계 `docs/superpowers/specs/2026-12-02-relay-bible-writing-design.md` · 계획 `docs/superpowers/plans/2026-12-02-relay-bible-writing.md`

## 한 줄
초대 모임(카톡 링크 · 코드 8자)이 교회가 고른 책 한 권을 앱에서 타자로 「따라 치며」 이어 쓴다. 차례는 없고, 들어오면 다음 빈 3절을 30분 맡는다.

## 문
`app_config.relayOpen` — `"on"` 모두 · `"test"` 🧪 시험 참여자(공용 명단 `ministryTesters` — 친구 2026-12-02 「공용 명단 그대로」) · 그 밖 닫힘.
앱(`relayVisible`)은 단추만 숨기고 막는 것은 서버(`relayAction` 앞단: 꼴 → 문 → 사람 → 보호자)다. 문이 닫혀 있으면 `users` 도 읽지 않고 `closed`.
⚠️ 🧪 기간에는 **초대받는 분도 시험 참여자여야** 한다 — 아니면 그분 앱에는 단추가 없고 초대 링크도 아무 일을 안 한다.

## 어디에 무엇이
| 자리 | 일 |
|---|---|
| `supabase/relay.sql` | 표 여섯(`relay_books` · `bible_text` · `relay_groups` · `relay_members` · `relay_runs` · `relay_cells`) · 함수 아홉(`relay_home` · `relay_create` · `relay_join` · `relay_leave` · `relay_manage` · `relay_start_run` · `relay_next` · `relay_claim` · `relay_write`) · 책 일곱 줄 · 상한 30/3/5 는 여기서 지킨다 |
| `tools/relay-bible-sql.py` → `supabase/relay_bible_text.sql`(.gitignore) | 본문 — 원본 `bible/개정개역4/`(CP949 · 저장소 밖) · 소제목 `<…>` 뺌 · 「(없음)」 절 뺌 · 이어지는 줄 붙임 |
| `supabase/member_merge.sql` | 계정 합치기 릴레이 블록 — 같은 모임 두 줄은 남는 쪽 하나(joined_at 이른 것 · 하나라도 활동 중이면 left_at null · 둘 다 내보내졌을 때만 kicked) · `relay_cells` 에는 쓰기 연결 트리거를 달지 않는다(SQL 주석에 까닭) |
| `supabase/functions/api/relay.ts` | 순수 규칙 + `relayAction`(index.ts 의 case 열 줄이 부른다 · 도우미는 `RELAY_DEPS` · 사람 번호는 늘 `b.user_id` — 입구가 합친 번호로 바꾸는 칸) |
| `js/relay.js`(지연 · `LAZY_JS.relay`) | 순수 함수(`rlMarks` 등) + 화면 여덟 |
| `app.js` | 문(`RELAY_KEY` · `relayVisible`) · 「함께」 단추 `#open-relay` · 초대 링크 `?relay=`(`relayTakeInvite` · `relayInviteMaybeOpen`) |
| `style.css` 끝 `/* ── ✍️ 릴레이 성경쓰기 ── */` | `.rl-*` + `.dark` 짝 · 따라 칠 본문(todo)은 대비 4.5:1 이상(라이트 `#736d62` 5.13 · 어두운 `#8f9bb3` 5.67) |
| 시험 | `tests/relay.test.cjs` · `relay-sql.test.cjs` · `relay-front.test.cjs`(preflight) · `relay_bible_sql_test.py` · `relay-e2e.dev.sh` · `relay-concurrency.dev.sh` · `relay-smoke.sh [dev\|prod]` · `supabase/tests/relay_rules.dev.sql` · `member_merge_relay.dev.sql` · 화면 점검 `55-relay-home`~`58-relay-done` |

## ⚠️ 함정
- 목장 칸(`users.mok`)으로 모임을 묶지 말 것 — 자유 입력이다(2026-09-23 실측: 목장당 활동자 중위 1명).
- 「다음 빈 절」은 SQL `relay_claim` 한 곳에서만 고른다 — 화면이 고르면 두 분이 같은 절을 쓴다.
- `relay_write` 는 run 줄을 먼저 잠근다 — 마지막 절 둘이 겹쳐도 완주를 한 번 적는다. `relay_write` 는 멤버를 보지 않는다 — **TS 의 `relayMemberErr` 가 쓰기 앞에서 막는 것이 계약**이다.
- `relayClaim` 의 빈 결과가 곧 완주가 아니다 — 남은 칸을 다른 분들이 다 맡았을 수 있다(진행 중인 run 이 있으면 `ok` + 빈 verses).
- 잠금 차례는 사람(advisory 7240920) → 모임 줄 → 칸이다. 계정 합치기 트리거가 `relay_members` · `relay_groups` 쓰기마다 전역 잠금(7240910)을 잡아, 관리자 합치기와 들어가기 · 나가기 · 관리가 드물게 교착(40P01)할 수 있다 — 한쪽이 되돌려질 뿐 기록은 안 상한다.
- 「만든 열린 모임 3」은 `owner_id = 나` 로 센다 — 넘겨받은 모임도 세진다(친구 2026-12-02 「그대로」).
- **진행 중인 책의 절 목록을 바꾸지 말 것.** 본문 SQL 을 다시 만들면서 절이 빠지면 그 run 에 본문 없는 칸이 생겨 영영 끝나지 않는다. 글자만 고칠 때는 같은 (책, 장, 절)로.
- 본문 SQL 을 커밋하지 말 것(공개 저장소).
- 쓰기를 `challenge_log`·`daily_activity` 에 넣지 말 것 — 순위 · 가을 동행 셈이 조용히 바뀐다.
- 초대 링크에 `kk=1` 을 붙이지 말 것 — `routeKakaoCard` 가 주소를 버리고 첫 화면(아이폰은 설치 안내)으로 보낸다.
- 아이폰 앱은 링크로 안 열린다(유니버설 링크 없음) — 그래서 「초대 코드 넣기」 칸이 있다(링크를 통째로 붙여도 코드만 뗀다).
- 위 구절 띠에 `.test-ref-sticky` 를 쓰지 말 것(아이폰 앱이 읽는다) — `.rl-ref`.
- 따라 치기: 조합 중인 글자는 빨갛게 칠하지 않는다(`rlMarks` 의 `"pending"`) · **`readOnly` 를 쓰지 않는다**(폰 자판이 내려간다 — 보내는 동안은 입력을 무시하고, 조합 중이면 `compositionend` 뒤에 칸을 비운다) · 붙여 넣기 · 끌어 놓기는 막는다(친구 2026-12-02 — 자판의 클립보드 추천처럼 이벤트 없이 들어오는 길까지는 못 막는다).
- 스모크: `bash tests/relay-smoke.sh prod` 가 운영 · 인자 없으면 개발 · 모르는 값이면 멈춘다(2026-12-02 전에는 인자를 안 읽어 늘 개발을 봤다).

## 본문
운영 2026-12-02 넣음(일곱 권 1,279절 — 룻기 85 · 요나 48 · 마가복음 674 · 에베소서 155 · 빌립보서 104 · 야고보서 108 · 요한일서 105).
마가복음은 「(없음)」 네 절(9:44 · 9:46 · 11:26 · 15:28)을 빼 674칸 · 6:6 은 소제목이 끼어 두 줄로 나뉜 것을 한 절로 잇는다.
책을 더하려면 `relay_books` 한 줄 + 생성기 책 표 한 줄 → 개발 → 운영 · 2단계에서 교회 어드민 화면으로 옮긴다. 다시 만들려면 `python tools/relay-bible-sql.py`.

## 🧪 시험(2026-12-02 ~ · 운영 `relayOpen = "test"` · 시험 참여자 명단 30명 — 모두 계정과 이어짐)
열기 전 개발에서 「test」 문 길을 확인했다(`tests/relay-e2e.dev.sh` 13) — 시험 참여자는 책 목록 · 만들기 · 첫 화면 ok · 아닌 분 · 로그인 안 한 분은 closed).
- [ ] 갤럭시 · 삼성 키보드: 따라 치기 중 조합 글자가 빨갛게 깜박이지 않는다 · 끝까지 맞으면 다음 절 · **절마다 자판이 닫히지 않는다**
- [ ] 아이폰 · 한글 키보드: 같은 것 · 자동 고침 · 추천 단어가 안 끼어든다 · 마지막 음절은 빈칸을 쳐야 넘어간다
- [ ] 「✓」 뒤 곧바로 다음 절을 치기 시작해도 앞 절 글자가 끼어들지 않는다 · 새 절의 첫 음절이 사라지지 않는다
- [ ] 따라 칠 본문(흐린 글자)이 밝은 곳 · 어두운 모드에서 읽힌다 · 큰 글씨 · 말씀 글꼴(명조)
- [ ] 마가복음의 긴 절 · 아주 큰 글씨 · 자판이 올라온 상태에서 본문을 보며 칠 수 있다
- [ ] 붙여 넣기 하면 「붙여 넣기는 쓸 수 없어요…」가 뜨고 칸이 그대로다
- [ ] 플레이 앱: 카톡 초대 링크를 누르면 앱이 열리고 「○○ 모임에 들어갈까요?」
- [ ] 아이폰 앱: 카톡 메시지의 코드(또는 링크 통째)를 「초대 코드 넣기」에 붙여 넣어 들어가기
- [ ] 카톡 인앱 브라우저 → 앱 넘김 뒤에도 코드가 남는다 · 로그인 전에 링크를 연 기기는 로그인 뒤 첫 화면에서 한 번 묻는다
- [ ] 시험 참여자 아닌 계정으로 초대 링크: 아무 일도 없다(기대)
- [ ] 두 분이 동시에 「이어 쓰기」: 서로 다른 절 · 30분 넘게 둔 뒤 쓰기: 「앞 절은 맡은 시간(30분)이 지나…」 → 새 절
- [ ] 통신을 끊고 쓰기: 친 글이 지워지지 않고 「다시 보내기」가 뜬다
- [ ] 마지막 절: 완주 카드 · 다른 멤버는 다음에 열 때 한 번 · 카톡으로 알리기
- [ ] 모임지기: 이름 바꾸기 · 내보내기 · 초대 코드 새로 만들기(옛 링크 막힘) · 나가면 다음 분이 이어받음
- [ ] 묵상 · 첫 로그인 · 가을 안내 창이 뜨는 날 초대 링크: 창을 닫으면 「들어갈까요?」가 보인다

## 🧪 기간에 고칠 것(2026-12-02 최종 검토 — 모두에게 열기 전)
이름 칸의 보이지 않는 글자(U+2028 · U+0085 · 방향 글자) · `relay_manage` 가 FOUND 에 기댐(→ `v_found`) · 관리 화면 두 번 누름 · 만들기 화면 closed 때 캐시 · `rlReclaim` 20초 시한 · 보조 글자 큰 글씨 · 초대 화면이 묵상 · 첫 로그인 · 가을 창 뒤에 그려짐 · 완주 카드 이름(끝난 뒤 들어온 분도 오름) · 닫힌 모임에서 보이는 말 · 만들기 · 닫기 응답이 끊긴 뒤 다시 누름 · 합치기 시험 보강. 목록 원본은 worktree 진행 기록(`.superpowers/sdd/progress.md`)에 있었다.

## 지나온 길
- 2026-12-02 설계 · 계획(친구 「릴레이 성경쓰기부터」 · 책 목록은 제안대로) → Task 1~12 구현(가지 `relay-bible-writing` · Task 마다 검토 · 가지 전체 최종 검토) → 운영 반영(문 닫힘 · **v3.762** · 운영 SQL 셋 · api 운영 · 스모크 8/0 · 공개 키 42501 · 노출 점검 0행).
- 2026-12-02 🧪 열림(운영 `relayOpen = "test"` · 친구 「명단에 넣었어요, 🧪로 열어 주세요」 · 스모크 8/0 · status 다름 0).
