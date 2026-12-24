#!/usr/bin/env bash
# 💬 카톡으로 묵상 받기 — 읽기 전용 스모크(개발 · 운영 공용 · 2026-12-24). 쓰기도 카카오 부름도 하지 않는다.
#   bash tests/kakao-memo-smoke.sh [dev]     개발
#   bash tests/kakao-memo-smoke.sh prod      운영(첫 인자가 먼저 · 모르는 값은 exit 1 · ⚠️ 운영은 읽기만 — 문이 닫혀 있어도 돈다)
#   EXPECT_DOOR=closed|test|on bash tests/kakao-memo-smoke.sh prod   기대 문 값을 단언한다(다르면 실패로 센다 · 없으면 찍기만 · 그 밖의 값은 exit 1)
#     closed = 문 값이 "on" · "test" 가 아님(없음 · 빈 값 · "off" 등 — 서버 kmDoor 와 같은 셈) · getConfig 를 못 읽으면(unknown) 어느 기대와도 다르다.
#     계획 T24 Step 14 = closed · T25 = test · T26 = on(최종 검토 고침 C ops-10 — 누가 미리 "test" 를 넣어 둔 채 T24 를 마치지 않게).
# 문 값(kakaoMemoOpen)은 getConfig 로 읽어 기대값을 고른다 — "on" 이면 kmStart 가 계정까지 가서 no-user, 그 밖(없음 · "test" · 빈 값)은 closed.
# 순서(서버 kmFront): user_id 꼴 → no-user · 문(kmStart · kmFinish 만) → closed · users 줄 → no-user · 어린 부서 → closed(since 를 못 씀 — 빈 값 · 시각 아님 · 미래) · guardian(확인 없음 · kmFinish 의 옛 확인) · guardian-renew(kmStart 의 옛 확인) · 확인 번호(kmStart 만).
# kmFinish 는 시크릿이 없으면 맨 먼저 no-key(state 를 풀 키가 없다) — 그래서 kmFinish 의 기대는 「bad-state · denied 또는 no-key」다.
# 내부 둘(internalKakaoMemoDaily · internalKakaoMemoPurge)은 키 없이 · 틀린 키로 unauthorized 인지만 본다 — 서비스 키를 이 파일에 쓰지 않는다.
# ⚠️ 응답 어디에도 uuid 꼴(8-4-4-4-12) · 카카오 토큰 칸 · 회원번호 칸이 없어야 한다 — 이 기능은 user_id · 토큰 · 카카오 회원번호를 어떤 응답에도 싣지 않는다.
# ⚠️ 본문에 한글을 넣지 않는다(curl 이 깨뜨린다) · 진짜 연결(kmStart 의 주소 → 카카오 동의 → kmFinish)은 사람 손으로만(T21 · 친구께 보낼 메시지 수를 먼저 말씀드린다).
set -u
TARGET="${1:-${EVT_ENV:-dev}}"
case "$TARGET" in
  prod|dev) ;;
  *) echo "모르는 대상: $TARGET (prod 또는 dev 만)" >&2; exit 1 ;;
esac
EXPECT_DOOR="${EXPECT_DOOR:-}"
case "$EXPECT_DOOR" in
  ""|closed|test|on) ;;
  *) echo "모르는 기대 문 값: $EXPECT_DOOR (closed · test · on 만)" >&2; exit 1 ;;
esac
if [ "$TARGET" = "prod" ]; then
  echo "대상: 운영(xnom...)"
  BASE="https://xnomlgydifiqiybervtf.supabase.co/functions/v1/api"
  KEY="sb_publishable_oLtieT_jw7Gjb8etEsy0jw_thBaDjl-"
else
  echo "대상: 개발(ktpw...)"
  BASE="https://ktpwthwqzgcqcrmsafdo.supabase.co/functions/v1/api"
  KEY="sb_publishable_eJKP6u95IU9_DBXTvnvYBA_-yGCf-0Y"
fi
OUT=$(mktemp)
trap 'rm -f "$OUT"' EXIT
call() {
  curl -s -X POST "$BASE" -H "Content-Type: application/json" \
    -H "apikey: $KEY" -H "Authorization: Bearer $KEY" -d "$1"
}
# 내부 키 머리를 단 부름 — $1 = 머리 값(빈 글이면 머리 없이) · $2 = 본문
icall() {
  if [ -n "$1" ]; then
    curl -s -X POST "$BASE" -H "Content-Type: application/json" -H "apikey: $KEY" -H "Authorization: Bearer $KEY" -H "x-internal-key: $1" -d "$2"
  else
    call "$2"
  fi
}
# 응답을 검사 파일에도 모은다
rcall() { local r; r=$(call "$1"); printf '%s\n' "$r" >> "$OUT"; printf '%s' "$r"; }
ricall() { local r; r=$(icall "$1" "$2"); printf '%s\n' "$r" >> "$OUT"; printf '%s' "$r"; }
pass=0; fail=0
chk() { if [ "$2" = "$3" ]; then echo "  o $1 = $2"; pass=$((pass+1)); else echo "  X $1 = $2  (기대 $3)"; fail=$((fail+1)); fi; }
chk_in() { case " $3 " in *" $2 "*) echo "  o $1 = $2"; pass=$((pass+1)) ;; *) echo "  X $1 = $2  (기대: $3 중 하나)"; fail=$((fail+1)) ;; esac; }
py() { PYTHONIOENCODING=utf-8 python -c "import sys,json; d=json.loads(sys.stdin.read() or '{}'); print($1)"; }

FAKE="00000000-0000-4000-8000-000000000000"   # 꼴만 맞는 번호 — users 에 없다

DOOR=$(call '{"action":"getConfig","key":"kakaoMemoOpen"}' | py "d.get('value') if d.get('ok') else 'unknown'")
echo "문 kakaoMemoOpen = $DOOR ($TARGET)"
OPEN=0; [ "$DOOR" = "on" ] && OPEN=1

if [ -n "$EXPECT_DOOR" ]; then
  echo "[0] 문 값 — 기대 $EXPECT_DOOR"
  case "$DOOR" in
    on|test|unknown) DOOR_KIND="$DOOR" ;;
    *) DOOR_KIND="closed" ;;
  esac
  chk "문 값" "$DOOR_KIND" "$EXPECT_DOOR"
fi

echo "[1] user_id 없음 → no-user(문과 상관없이 — 꼴 검사가 맨 먼저다)"
chk "kmStatus" "$(rcall '{"action":"kmStatus"}' | py "d.get('error')")" "no-user"
chk "kmStart"  "$(rcall '{"action":"kmStart","env":"pc"}' | py "d.get('error')")" "no-user"
chk "kmOff"    "$(rcall '{"action":"kmOff"}' | py "d.get('error')")" "no-user"

echo "[2] user_id 꼴이 틀림 → no-user"
chk "kmStatus(꼴 틀림)" "$(rcall '{"action":"kmStatus","user_id":"not-a-uuid"}' | py "d.get('error')")" "no-user"
chk "kmStart(꼴 틀림)"  "$(rcall '{"action":"kmStart","user_id":"not-a-uuid","env":"pc"}' | py "d.get('error')")" "no-user"

echo "[3] 꼴만 맞는 없는 계정 — kmStatus · kmOff 는 문을 안 본다(no-user) · kmStart 는 문이 먼저(열림 no-user · 그 밖 closed)"
chk "kmStatus(없는 계정)" "$(rcall "{\"action\":\"kmStatus\",\"user_id\":\"$FAKE\"}" | py "d.get('error')")" "no-user"
chk "kmOff(없는 계정)"    "$(rcall "{\"action\":\"kmOff\",\"user_id\":\"$FAKE\"}" | py "d.get('error')")" "no-user"
if [ "$OPEN" = 1 ]; then WANT="no-user"; else WANT="closed"; fi
chk "kmStart(없는 계정)"  "$(rcall "{\"action\":\"kmStart\",\"user_id\":\"$FAKE\",\"env\":\"pc\"}" | py "d.get('error')")" "$WANT"

echo "[4] kmFinish — state 없음 · 거절 · 엉터리 state(시크릿이 없으면 no-key 가 먼저)"
chk_in "kmFinish(state 없음)"   "$(rcall '{"action":"kmFinish","code":"x"}' | py "d.get('error')")" "bad-state no-key"
chk_in "kmFinish(거절)"         "$(rcall '{"action":"kmFinish","error":"access_denied"}' | py "d.get('error')")" "denied no-key"
chk_in "kmFinish(엉터리 state)" "$(rcall '{"action":"kmFinish","code":"x","state":"1.AAAAAAAAAAAAAAAA.BBBBBBBBBBBBBBBBBBBBBB"}' | py "d.get('error')")" "bad-state no-key"

echo "[5] 내부 둘 — 키 없이 · 틀린 키로 unauthorized(감싸개 첫 줄)"
chk "회차(키 없음)"     "$(ricall "" '{"action":"internalKakaoMemoDaily","run":"a"}' | py "d.get('error')")" "unauthorized"
chk "회차(틀린 키)"     "$(ricall "wrong-key" '{"action":"internalKakaoMemoDaily","run":"a"}' | py "d.get('error')")" "unauthorized"
chk "거두기(키 없음)"   "$(ricall "" '{"action":"internalKakaoMemoPurge","all":true}' | py "d.get('error')")" "unauthorized"
chk "거두기(틀린 키)"   "$(ricall "wrong-key" '{"action":"internalKakaoMemoPurge","all":true}' | py "d.get('error')")" "unauthorized"

echo "[6] 응답에 uuid 꼴 · 토큰 칸 · 회원번호 칸이 없다"
chk "uuid 수" "$(PYTHONIOENCODING=utf-8 python -c "import re,sys; print(len(re.findall('[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}', open(sys.argv[1], encoding='utf-8').read())))" "$OUT")" "0"
# ⚠️ grep 을 -i 와 -e 여럿으로 부르지 않는다 — 이 PC Git Bash grep 이 죽는다(종료 134 · 빈 출력 · 2026-12-24 확인) → -i -E 한 정규식으로
chk "토큰 · 회원번호 낱말 수" "$(grep -c -i -E 'access_token|refresh_token|kakao_id|user_id|token_enc' "$OUT")" "0"

echo "[7] 문 값 자체 — getConfig 가 키를 알고 있다(PUBLIC_CONFIG_KEYS)"
chk "getConfig ok" "$(call '{"action":"getConfig","key":"kakaoMemoOpen"}' | py "d.get('ok')")" "True"

echo "통과 $pass · 실패 $fail"
[ "$fail" = "0" ]
