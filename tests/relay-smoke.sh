#!/usr/bin/env bash
# ✍️ 릴레이 성경쓰기 — 읽기 전용 스모크(개발 · 운영 공용). 쓰기는 하지 않는다.
#   bash tests/relay-smoke.sh [dev]                 개발
#   bash tests/relay-smoke.sh prod                  운영(= EVT_ENV=prod · 첫 인자가 먼저 · 모르는 값은 exit 1)
#   (옛 방식) EVT_ENV=prod bash tests/relay-smoke.sh(⚠️ 친구 허락 뒤 — Task 13)
#   RL_UID=<users.id> bash tests/relay-smoke.sh     있는 계정 하나로 relayHome 대답도 본다
#                                                   (문 "on" — ok · 멤버 칸 여섯 / 그 밖 — closed · "test" 서버의 시험 참여자면 RL_TESTER=1)
# 문 값(relayOpen)은 getConfig 로 읽어 기대값을 고른다 — "on" 이면 열린 대답, 그 밖(없음 · "test" · 빈 값 · 키를 모르는 옛 판)은 closed.
# ⚠️ [1]~[6] 응답 어디에도 uuid 꼴(8-4-4-4-12)이 없어야 한다 — 책 목록 · 오류 · 엿보기는 id 를 싣지 않는다.
# ⚠️ 본문에 한글을 넣지 않는다(curl 이 깨뜨린다).
set -u
# 대상: 첫 인자(prod | dev) 가 먼저, 없으면 EVT_ENV, 둘 다 없으면 개발. 모르는 값이면 멈춘다(조용히 개발로 가지 않게).
TARGET="${1:-${EVT_ENV:-dev}}"
case "$TARGET" in
  prod|dev) ;;
  *) echo "모르는 대상: $TARGET (prod 또는 dev 만)" >&2; exit 1 ;;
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
# 응답을 uuid 검사 파일에도 모은다
rcall() { local r; r=$(call "$1"); printf '%s\n' "$r" >> "$OUT"; printf '%s' "$r"; }
pass=0; fail=0
chk() { if [ "$2" = "$3" ]; then echo "  o $1 = $2"; pass=$((pass+1)); else echo "  X $1 = $2  (기대 $3)"; fail=$((fail+1)); fi; }
py() { PYTHONIOENCODING=utf-8 python -c "import sys,json; d=json.loads(sys.stdin.read() or '{}'); print($1)"; }

DOOR=$(call '{"action":"getConfig","key":"relayOpen"}' | py "d.get('value') if d.get('ok') else 'unknown'")
echo "문 relayOpen = $DOOR ($TARGET)"
OPEN=0; [ "$DOOR" = "on" ] && OPEN=1

echo "[1] relayBooks(사람 없이)"
r=$(rcall '{"action":"relayBooks"}')
if [ "$OPEN" = 1 ]; then
  chk "ok" "$(echo "$r" | py "d.get('ok')")" "True"
  chk "칸 이름" "$(echo "$r" | py "sorted({k for x in d.get('books',[]) for k in x})")" "['book', 'short', 'title', 'verseCount']"
  chk "책이 하나 이상" "$(echo "$r" | py "len(d.get('books',[]))>0")" "True"
else
  chk "닫힘" "$(echo "$r" | py "d.get('error')")" "closed"
fi

echo "[2] relayHome user_id 없음 → no-user(문과 상관없이)"
chk "error" "$(rcall '{"action":"relayHome"}' | py "d.get('error')")" "no-user"

echo "[3] relayHome 없는 계정(시험 참여자 아님)"
r=$(rcall '{"action":"relayHome","user_id":"00000000-0000-4000-8000-000000000000"}')
if [ "$OPEN" = 1 ]; then chk "error" "$(echo "$r" | py "d.get('error')")" "no-user"
else chk "error(닫힌 서버)" "$(echo "$r" | py "d.get('error')")" "closed"; fi

echo "[4] relayPeek 꼴이 틀린 코드 · 없는 코드"
r1=$(rcall '{"action":"relayPeek","code":"x"}')
r2=$(rcall '{"action":"relayPeek","code":"ZZZZ-ZZZZ"}')
if [ "$OPEN" = 1 ]; then
  chk "꼴" "$(echo "$r1" | py "d.get('error')")" "bad-code"
  chk "없음" "$(echo "$r2" | py "d.get('error')")" "no-code"
else
  chk "꼴(닫힌 서버)" "$(echo "$r1" | py "d.get('error')")" "closed"
  chk "없음(닫힌 서버)" "$(echo "$r2" | py "d.get('error')")" "closed"
fi

echo "[5] relayClaim · relayWrite user_id 없음 → no-user"
chk "claim" "$(rcall '{"action":"relayClaim","group":"00000000-0000-4000-8000-000000000000"}' | py "d.get('error')")" "no-user"
chk "write" "$(rcall '{"action":"relayWrite","runId":"x","idx":1,"typed":"abc"}' | py "d.get('error')")" "no-user"

echo "[6] 응답에 uuid 꼴이 없다"
chk "uuid 수" "$(PYTHONIOENCODING=utf-8 python -c "import re,sys; print(len(re.findall('[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}', open(sys.argv[1], encoding='utf-8').read())))" "$OUT")" "0"

if [ -n "${RL_UID:-}" ]; then
  echo "[7] relayHome 있는 계정(RL_UID)"
  r=$(call "{\"action\":\"relayHome\",\"user_id\":\"$RL_UID\"}")
  if [ "$OPEN" = 1 ] || [ "${RL_TESTER:-0}" = 1 ]; then
    chk "ok" "$(echo "$r" | py "d.get('ok')")" "True"
    chk "멤버 칸은 여섯 안에서" "$(echo "$r" | py "sorted({k for g in d.get('groups',[]) for m in g['members'] for k in m} - {'mid','name','label','count','today','me'})")" "[]"
    chk "user_id 가 응답에 없다" "$(printf '%s' "$r" | grep -c -e 'user_id' -e "$RL_UID")" "0"
  else
    chk "닫힌 서버" "$(echo "$r" | py "d.get('error')")" "closed"
  fi
else
  echo "[7] RL_UID 가 없어 있는 계정 검사는 건너뜀"
fi
echo "통과 $pass · 실패 $fail"
[ "$fail" = "0" ]
