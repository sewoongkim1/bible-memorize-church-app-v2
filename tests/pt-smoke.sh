#!/usr/bin/env bash
# 📿 나의 기도제목 2027 — 읽기 전용 스모크(개발 · 운영 공용). 쓰기는 하지 않는다.
#   bash tests/pt-smoke.sh [dev]                  개발
#   bash tests/pt-smoke.sh prod                   운영(= EVT_ENV=prod · 첫 인자가 먼저 · 모르는 값은 exit 1)
#   (옛 방식) EVT_ENV=prod bash tests/pt-smoke.sh(⚠️ 운영은 읽기만 · 문이 닫혀 있어도 돈다)
#   PT_UID=<users.id> bash tests/pt-smoke.sh      있는 계정 하나로 ptList 대답도 본다
#                                                 (문 "on" — 열린 대답 · "test" 서버의 시험 참여자면 PT_TESTER=1 · 그 밖 — closed)
# 문 값(prayerTopicsOpen)은 getConfig 로 읽어 기대값을 고른다 — "on" 이면 열린 대답, 그 밖(없음 · "test" · 빈 값 · 키를 모르는 옛 판)은 closed.
# 순서(서버 ptFront): user_id 꼴 → no-user · 문 → closed · users 줄 → no-user · 보호자 → guardian · 확인 번호 → pin-needed / pin-locked.
# ⚠️ 응답 어디에도 uuid 꼴(8-4-4-4-12)이 없어야 한다 — 이 기능은 user_id 를 어떤 응답에도 싣지 않는다.
# ⚠️ 본문에 한글을 넣지 않는다(curl 이 깨뜨린다) — 쓰기(등록 · 고치기 · 오늘 기도했어요)는 개발 SQL 시험 · 가짜 db 시험 · 화면에서 본다.
# ⚠️ ptPrayer(기도문 작성 — AI 를 부른다 · 돈이 든다)는 여기서 「문 · 계정 검사에서 막히는 경우」만 부른다(없는 계정 · user_id 없음 → AI 에 닿지 않는다).
#    진짜 AI 를 부르는 시험은 이 스크립트에 넣지 않는다 — 친구께 부를 횟수를 말하고 허락을 받은 뒤 손으로 한다.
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
chk_in() { case " $3 " in *" $2 "*) echo "  o $1 = $2"; pass=$((pass+1)) ;; *) echo "  X $1 = $2  (기대: $3 중 하나)"; fail=$((fail+1)) ;; esac; }

FAKE="00000000-0000-4000-8000-000000000000"   # 꼴만 맞는 번호 — users 에 없다

DOOR=$(call '{"action":"getConfig","key":"prayerTopicsOpen"}' | py "d.get('value') if d.get('ok') else 'unknown'")
echo "문 prayerTopicsOpen = $DOOR ($TARGET)"
OPEN=0; [ "$DOOR" = "on" ] && OPEN=1

echo "[1] user_id 없음 → no-user(문과 상관없이 — 꼴 검사가 문보다 먼저다)"
chk "ptList"   "$(rcall '{"action":"ptList"}' | py "d.get('error')")" "no-user"
chk "ptSave"   "$(rcall '{"action":"ptSave","op":"add","title":"x"}' | py "d.get('error')")" "no-user"
chk "ptDelete" "$(rcall '{"action":"ptDelete","id":"x"}' | py "d.get('error')")" "no-user"
chk "ptDay"    "$(rcall '{"action":"ptDay","on":true}' | py "d.get('error')")" "no-user"
chk "ptPrayer" "$(rcall '{"action":"ptPrayer","op":"make"}' | py "d.get('error')")" "no-user"

echo "[2] user_id 꼴이 틀림 → no-user"
chk "ptList(꼴 틀림)" "$(rcall '{"action":"ptList","user_id":"not-a-uuid"}' | py "d.get('error')")" "no-user"

echo "[3] 꼴만 맞는 없는 계정 — 열린 서버는 no-user · 닫힌 서버는 closed(문이 계정보다 먼저다)"
if [ "$OPEN" = 1 ]; then WANT="no-user"; else WANT="closed"; fi
chk "ptList"   "$(rcall "{\"action\":\"ptList\",\"user_id\":\"$FAKE\"}" | py "d.get('error')")" "$WANT"
chk "ptSave"   "$(rcall "{\"action\":\"ptSave\",\"user_id\":\"$FAKE\",\"op\":\"add\",\"title\":\"x\"}" | py "d.get('error')")" "$WANT"
chk "ptDelete" "$(rcall "{\"action\":\"ptDelete\",\"user_id\":\"$FAKE\",\"id\":\"$FAKE\"}" | py "d.get('error')")" "$WANT"
chk "ptDay"    "$(rcall "{\"action\":\"ptDay\",\"user_id\":\"$FAKE\",\"on\":true}" | py "d.get('error')")" "$WANT"
chk "ptPrayer" "$(rcall "{\"action\":\"ptPrayer\",\"user_id\":\"$FAKE\",\"op\":\"make\"}" | py "d.get('error')")" "$WANT"

echo "[4] 응답에 uuid 꼴이 없다"
chk "uuid 수" "$(PYTHONIOENCODING=utf-8 python -c "import re,sys; print(len(re.findall('[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}', open(sys.argv[1], encoding='utf-8').read())))" "$OUT")" "0"

echo "[5] 문 값 자체 — getConfig 가 키를 알고 있다(PUBLIC_CONFIG_KEYS)"
chk "getConfig ok" "$(call '{"action":"getConfig","key":"prayerTopicsOpen"}' | py "d.get('ok')")" "True"

if [ -n "${PT_UID:-}" ]; then
  echo "[6] ptList 있는 계정(PT_UID)"
  r=$(call "{\"action\":\"ptList\",\"user_id\":\"$PT_UID\"}")
  if [ "$OPEN" = 1 ] || [ "${PT_TESTER:-0}" = 1 ]; then
    # 열린 대답이거나, 확인 번호 · 보호자 문에서 멈춘 대답(번호를 모르니 거기까지가 읽기 전용의 끝이다)
    ST=$(echo "$r" | py "'ok' if d.get('ok') is True else d.get('error')")
    chk_in "대답" "$ST" "ok pin-needed pin-locked guardian"
    if [ "$ST" = "ok" ]; then
      chk "맨 칸" "$(echo "$r" | py "sorted(d.keys())")" "['daily', 'limits', 'ok', 'prayer', 'today', 'topics']"
      chk "제목 칸" "$(echo "$r" | py "sorted({k for t in d.get('topics',[]) for k in t} - {'id','title','note','category','status','createdAt','answeredAt','answerNote'})")" "[]"
      chk "기도한 날 칸" "$(echo "$r" | py "sorted(d.get('daily',{}).keys())")" "['todayDone', 'todayNote', 'total', 'week']"
      chk "이번 주 일곱 칸" "$(echo "$r" | py "len(d.get('daily',{}).get('week',[]))")" "7"
      chk "기도문 칸" "$(echo "$r" | py "sorted(d.get('prayer',{}).keys())")" "['body', 'canMake', 'fresh', 'has', 'left', 'madeAt', 'max', 'reason']"
      chk "하루 기도문 한도" "$(echo "$r" | py "d.get('prayer',{}).get('max')")" "3"
      chk "한도" "$(echo "$r" | py "d.get('limits')")" "{'active': 20, 'total': 300}"
    fi
    chk "user_id 가 응답에 없다" "$(printf '%s' "$r" | grep -c -e 'user_id' -e "$PT_UID")" "0"
  else
    chk "닫힌 서버" "$(echo "$r" | py "d.get('error')")" "closed"
  fi
else
  echo "[6] PT_UID 가 없어 있는 계정 검사는 건너뜀"
fi
echo "통과 $pass · 실패 $fail"
[ "$fail" = "0" ]
