#!/usr/bin/env bash
# 📝 헌금내역조회동의서 api — 스모크. 개발 기본(쓰기 포함) · OC_ENV=prod 는 읽기만.
#   bash tests/oc-smoke.sh                  개발 — 시험 명단 줄 · 시험 계정을 만들어 끝까지 돌리고 모두 지운다
#   OC_ENV=prod bash tests/oc-smoke.sh      운영 — 없는 계정으로 읽기 몇 개만(운영에 시험 줄을 만들지 않는다)
# 준비(개발): supabase CLI 로그인. 작업 폴더(E2E_WORKDIR)가 없으면 임시로 만들어 개발에 link 한다.
# 하는 일(개발): offeringConsent 기간을 오늘 둘레로 · lifePin 을 "off" 로 넣고(둘 다 끝나면 원래 값을 다시 넣는다 — 없던 줄은 지운다) 시험 계정 · 명단 줄을 만들어
#   ocVisible → ocStatus → 제출 거절(old-form · need-agree · bad-phone) → ocSubmit → 다시 내도 덮어쓰지 않음(at · phone 그대로 · 한 줄) →
#   종이 줄(paper-done · 종이 줄 그대로) → 확인 번호(lifePin on: 확인 안 된 기기는 pin-needed · 번호를 정한 기기는 통과 — 개발에 LIFE_PIN_SECRET 이 없으면 건너뜀) →
#   기간 밖(ocVisible false · closed) → 📋 현황 보기(볼 분 아님 not-viewer → 볼 분 줄 → view · ocViewList(앱 · 오늘 · 번호 없음 · 직분은 교인명부 시험 줄로 — 없음/안수집사/갈림/장로) · 기간 밖에도 · 확인 번호 · 빼면 다시 not-viewer) →
#   명단에서 빼면(not-listed · 기록 cascade) → 응답 어디에도 user_id · 계정 번호 없음 → 시험 줄 정리.
# 동의 취소(ocCancel · 2026-12-15) — 앱 줄만 지워지고 종이 줄은 남는다.
# ⚠️ 본문에 한글을 쓰지 않는다(curl 이 깨뜨린다) · 키·비밀번호는 찍지 않는다.
set -u
TARGET="${OC_ENV:-dev}"
case "$TARGET" in
  prod|dev) ;;
  *) echo "모르는 대상: $TARGET (prod 또는 dev 만)" >&2; exit 1 ;;
esac
if [ "$TARGET" = "prod" ]; then
  REF=xnomlgydifiqiybervtf; KEY="sb_publishable_oLtieT_jw7Gjb8etEsy0jw_thBaDjl-"; echo "대상: 운영(xnom...) — 읽기만"
else
  REF=ktpwthwqzgcqcrmsafdo; KEY="sb_publishable_eJKP6u95IU9_DBXTvnvYBA_-yGCf-0Y"; echo "대상: 개발(ktpw...)"
fi
BASE="https://$REF.supabase.co/functions/v1/api"
OUT=$(mktemp); trap 'rm -f "$OUT"' EXIT
call() { curl -s -X POST "$BASE" -H "Content-Type: application/json" -H "apikey: $KEY" -H "Authorization: Bearer $KEY" -d "$1"; }
rcall() { local r; r=$(call "$1"); printf '%s\n' "$r" >> "$OUT"; printf '%s' "$r"; }   # 응답을 user_id 검사 파일에도 모은다
py() { PYTHONIOENCODING=utf-8 python -c "import sys,json; d=json.loads(sys.stdin.read() or '{}'); print($1)"; }
pass=0; fail=0
chk() { if [ "$2" = "$3" ]; then echo "  o $1 = $2"; pass=$((pass+1)); else echo "  X $1 = $2  (기대 $3)"; fail=$((fail+1)); fi; }
FV="2026-12-v3"   # 서버 OC_FORM_VER 와 같아야 한다(2026-12-15 v3)

if [ "$TARGET" = "prod" ]; then
  NOUSER="00000000-0000-4000-8000-000000000000"
  echo "[P1] ocVisible user_id 없음 · 없는 계정 → no-user"
  chk "없음" "$(rcall '{"action":"ocVisible"}' | py "d.get('error')")" "no-user"
  chk "없는 계정" "$(rcall "{\"action\":\"ocVisible\",\"user_id\":\"$NOUSER\"}" | py "d.get('error')")" "no-user"
  echo "[P2] ocStatus · ocSubmit 없는 계정 → no-user(확인 번호가 켜져 있으면 pin-needed 가 먼저)"
  for a in ocStatus ocSubmit; do
    e=$(rcall "{\"action\":\"$a\",\"user_id\":\"$NOUSER\",\"device\":\"x\",\"phone\":\"01012345678\",\"agree\":true,\"formVer\":\"$FV\"}" | py "d.get('error')")
    if [ "$e" = "pin-needed" ]; then chk "$a (확인 번호가 먼저 막음)" "$e" "pin-needed"; else chk "$a" "$e" "no-user"; fi
  done
  echo "[P3] 응답에 user_id 글자가 없다"
  chk "user_id" "$(grep -c 'user_id' "$OUT")" "0"
  echo "통과 $pass · 실패 $fail"; [ "$fail" = "0" ]; exit $?
fi

# ───────── 개발 ─────────
W="${E2E_WORKDIR:-}"
if [ -z "$W" ]; then
  W=$(mktemp -d); mkdir -p "$W/supabase"
  supabase --workdir "$W" link --project-ref "$REF" >/dev/null 2>&1 || { echo "link 실패"; exit 2; }
fi
sq() {   # SQL 한 줄 -> 첫 행 첫 칸(없으면 빈 문자열)
  supabase --workdir "$W" db query --linked "$1" 2>/dev/null | PYTHONIOENCODING=utf-8 python -c '
import json, sys
t = sys.stdin.read()
d, _ = json.JSONDecoder().raw_decode(t[t.index("{"):])
r = d.get("rows") or []
v = list(r[0].values())[0] if r else ""
print("" if v is None else v)
'
}
sx() { supabase --workdir "$W" db query --linked "$1" >/dev/null 2>&1; }
N=$(sq "select count(*) from users")
if [ -z "$N" ] || [ "$N" -ge 200 ]; then echo "users=$N — 개발이 아닌 것 같다. 중단."; exit 2; fi
echo "dev users=$N"

TAG="oc$(date +%s)"; NAME="OCT$TAG"; IKEY="oc-test|$TAG"
today() { PYTHONIOENCODING=utf-8 python -c "import datetime as d; print((d.datetime.utcnow()+d.timedelta(hours=9)+d.timedelta(days=$1)).strftime('%Y-%m-%d'))"; }
setcfg() { sx "insert into app_config(key,value) values('$1','$2'::jsonb) on conflict (key) do update set value=excluded.value"; }   # 줄이 없어도 되살린다(upsert)
setperiod() { setcfg offeringConsent "{\"open\":\"$1\",\"close\":\"$2\"}"; }
setpin() { setcfg lifePin "\"$1\""; }

# 원래 문 값을 적어 둔다 — 끝나면 줄이 없었으면 지우고, 있었으면 그 값을 다시 넣는다(upsert — 중간에 줄이 지워졌어도 돌아온다)
OLD_CFG_HAS=$(sq "select count(*) from app_config where key='offeringConsent'"); OLD_CFG=$(sq "select value::text from app_config where key='offeringConsent'")
OLD_PIN_HAS=$(sq "select count(*) from app_config where key='lifePin'");         OLD_PIN=$(sq "select value::text from app_config where key='lifePin'")
if [ -z "$OLD_CFG_HAS" ] || [ -z "$OLD_PIN_HAS" ]; then echo "원래 값을 못 읽었다 — 아무것도 바꾸지 않고 중단"; exit 2; fi
RID=""; UID_=""
PID1=$((2140000000 + RANDOM)); PID2=$((PID1 + 1))   # 교인명부 시험 줄(직분) — 교인ID 는 진짜 번호와 겹치지 않게 큰 수
cleanup() {
  sx "delete from church_people where person_id in ($PID1,$PID2) and name='$NAME'"
  sx "delete from offering_consent_roster where key=public.oc_key('$NAME','OCG','018')"     # 기록은 cascade
  sx "delete from offering_consent_viewers where key=public.oc_key('$NAME','OCG','018')"
  if [ -n "$UID_" ]; then   # 확인 번호 표는 users 와 FK 가 없어 따라 지워지지 않는다
    sx "delete from life_devices where user_id='$UID_'"; sx "delete from life_pins where user_id='$UID_'"
  fi
  sx "delete from users where identity_key='$IKEY'"
  if [ "$OLD_CFG_HAS" = "0" ]; then sx "delete from app_config where key='offeringConsent'"; else setcfg offeringConsent "$OLD_CFG"; fi
  if [ "$OLD_PIN_HAS" = "0" ]; then sx "delete from app_config where key='lifePin'"; else setcfg lifePin "$OLD_PIN"; fi
}
trap 'cleanup; rm -f "$OUT"' EXIT

# 준비 — 기간(어제~내일) · lifePin "off" · 명단 줄(목장 018) · 교구 계정(목장 18 — 앞 0 이 달라도 같은 열쇠)
setperiod "$(today -1)" "$(today 1)"
setpin off
sx "insert into offering_consent_roster(name,gu,mok) values('$NAME','OCG','018')"
UID_=$(sq "insert into users(type,gu,mok,name,identity_key) values (U&'\\AD50\\AD6C','OCG','18','$NAME','$IKEY') returning id")
RID=$(sq "select id from offering_consent_roster where key=public.oc_key('$NAME','OCG','018')")
if [ -z "$UID_" ] || [ -z "$RID" ]; then echo "시험 줄을 못 만들었다(UID='$UID_' RID='$RID')"; exit 2; fi

V="{\"action\":\"ocVisible\",\"user_id\":\"$UID_\"}"
S="{\"action\":\"ocStatus\",\"user_id\":\"$UID_\",\"device\":\"x\"}"
sub() { echo "{\"action\":\"ocSubmit\",\"user_id\":\"$UID_\",\"device\":\"x\",\"phone\":\"$1\",\"agree\":$2,\"formVer\":\"$3\"}"; }

echo "[1] ocVisible — 기간 안 · 명단에 있음 → true"
chk "show" "$(rcall "$V" | py "d.get('show')")" "True"
chk "user_id 없음" "$(rcall '{"action":"ocVisible"}' | py "d.get('error')")" "no-user"
chk "없는 계정" "$(rcall '{"action":"ocVisible","user_id":"00000000-0000-4000-8000-000000000000"}' | py "d.get('error')")" "no-user"

echo "[2] ocStatus — 열림 · 이름 · 소속 · 기록 없음 · formVer"
r=$(rcall "$S")
chk "ok" "$(echo "$r" | py "d.get('ok')")" "True"
chk "이름" "$(echo "$r" | py "d['who']['name']")" "$NAME"
chk "소속이 OCG 로 시작" "$(echo "$r" | py "d['who']['so'].startswith('OCG')")" "True"
chk "기록 없음" "$(echo "$r" | py "d.get('record')")" "None"
chk "formVer" "$(echo "$r" | py "d.get('formVer')")" "$FV"

echo "[3] ocSubmit 거절 셋(저장 안 됨)"
chk "old-form" "$(rcall "$(sub 01012345678 true 2026-01-v0)" | py "d.get('error')")" "old-form"
chk "need-agree" "$(rcall "$(sub 01012345678 false $FV)" | py "d.get('error')")" "need-agree"
chk "bad-phone" "$(rcall "$(sub 123 true $FV)" | py "d.get('error')")" "bad-phone"
chk "기록 0줄" "$(sq "select count(*) from offering_consent_records where roster_id=$RID")" "0"

echo "[4] ocSubmit → 기록 · 다시 내도 덮어쓰지 않음(at · phone 그대로 · 한 줄)"
r=$(rcall "$(sub 01012345678 true $FV)")
chk "ok" "$(echo "$r" | py "d.get('ok')")" "True"
chk "번호 맞춤" "$(echo "$r" | py "d['record']['phone']")" "010-1234-5678"
chk "via" "$(echo "$r" | py "d['record']['via']")" "app"
AT1=$(echo "$r" | py "d['record']['at']")
chk "at 있음" "$(echo "$r" | py "bool(d['record'].get('at'))")" "True"
chk "by_key = 계정 identity_key" "$(sq "select by_key from offering_consent_records where roster_id=$RID")" "$IKEY"
chk "ocStatus 에 같은 기록" "$(rcall "$S" | py "d['record']['at']")" "$AT1"
r=$(rcall "$(sub 010-9999-8888 true $FV)")
chk "다시 내도 ok" "$(echo "$r" | py "d.get('ok')")" "True"
chk "번호 그대로" "$(echo "$r" | py "d['record']['phone']")" "010-1234-5678"
chk "시각 그대로" "$(echo "$r" | py "d['record']['at']")" "$AT1"
chk "DB 번호 그대로" "$(sq "select phone from offering_consent_records where roster_id=$RID")" "010-1234-5678"
chk "여전히 한 줄" "$(sq "select count(*) from offering_consent_records where roster_id=$RID")" "1"

echo "[4b] 동의 취소 — 앱 기록이 지워지고 다시 낼 수 있다"
chk "cancel" "$(rcall "{\"action\":\"ocCancel\",\"user_id\":\"$UID_\",\"device\":\"x\"}" | py "d.get('ok')")" "True"
chk "DB 줄 없음" "$(sq "select count(*) from offering_consent_records where roster_id=$RID")" "0"
chk "다시 제출" "$(rcall "$(sub 01012345678 true $FV)" | py "d['record']['via']")" "app"

echo "[5] 종이로 받음 — 앱 제출은 paper-done · 종이 줄 그대로"
sx "delete from offering_consent_records where roster_id=$RID"
sx "insert into offering_consent_records(roster_id,via,form_ver,by_key) values($RID,'paper','paper','oc-smoke')"
chk "status via" "$(rcall "$S" | py "d['record']['via']")" "paper"
chk "submit" "$(rcall "$(sub 01012345678 true $FV)" | py "d.get('error')")" "paper-done"
chk "종이는 취소 안 됨" "$(rcall "{\"action\":\"ocCancel\",\"user_id\":\"$UID_\",\"device\":\"x\"}" | py "d.get('error')")" "paper-done"
chk "종이 줄 그대로" "$(sq "select via || '/' || phone from offering_consent_records where roster_id=$RID")" "paper/"
sx "delete from offering_consent_records where roster_id=$RID"

echo "[6] 확인 번호 — lifePin on: 확인 안 된 기기는 pin-needed(ocVisible 은 그대로) · 번호를 정한 기기는 통과"
setpin on
e=$(rcall "$S" | py "d.get('error')")
if [ "$e" = "pin-needed" ]; then
  chk "status" "$e" "pin-needed"
  chk "submit" "$(rcall "$(sub 01012345678 true $FV)" | py "d.get('error')")" "pin-needed"
  chk "visible 은 안 막힘" "$(rcall "$V" | py "d.get('show')")" "True"
  DEVTOK=$(call "{\"action\":\"lifePinSet\",\"user_id\":\"$UID_\",\"pin\":\"5678\"}" | py "d.get('device') or ''")
  chk "번호 정하기 → 기기 토큰" "$([ -n "$DEVTOK" ] && echo y || echo n)" "y"
  chk "확인된 기기 status" "$(rcall "{\"action\":\"ocStatus\",\"user_id\":\"$UID_\",\"device\":\"$DEVTOK\"}" | py "d.get('ok')")" "True"
  chk "확인된 기기 submit" "$(rcall "{\"action\":\"ocSubmit\",\"user_id\":\"$UID_\",\"device\":\"$DEVTOK\",\"phone\":\"01012345678\",\"agree\":true,\"formVer\":\"$FV\"}" | py "d.get('ok')")" "True"
  sx "delete from offering_consent_records where roster_id=$RID"
else
  echo "  - 건너뜀: 개발에 LIFE_PIN_SECRET 이 없어 확인 번호가 켜져도 막지 않는다(대답 error=$e)"
fi
setpin off

echo "[7] 기간 밖 — ocVisible false · closed"
setperiod "$(today -10)" "$(today -5)"
chk "visible" "$(rcall "$V" | py "d.get('show')")" "False"
chk "status" "$(rcall "$S" | py "d.get('error')")" "closed"
chk "submit" "$(rcall "$(sub 01012345678 true $FV)" | py "d.get('error')")" "closed"
setperiod "$(today -1)" "$(today 1)"
chk "다시 열면 true" "$(rcall "$V" | py "d.get('show')")" "True"

echo "[7b] 📋 현황 보기 — 볼 분만 · 기간과 상관없음 · 번호 없이"
VL="{\"action\":\"ocViewList\",\"user_id\":\"$UID_\",\"device\":\"x\"}"
chk "볼 분 아님 view" "$(rcall "$V" | py "d.get('view')")" "False"
chk "볼 분 아님 list" "$(rcall "$VL" | py "d.get('error')")" "not-viewer"
sx "insert into offering_consent_viewers(name,gu,mok) values('$NAME','OCG','18')"
chk "볼 분 view" "$(rcall "$V" | py "d.get('view')")" "True"
rcall "$(sub 01012345678 true $FV)" >/dev/null
r=$(rcall "$VL")
chk "list ok" "$(echo "$r" | py "d.get('ok')")" "True"
chk "내 줄 동의한 곳" "$(echo "$r" | py "next((x['state'] for x in d['rows'] if x['name']=='$NAME'),'')")" "app"
chk "내 줄 동의일 = 오늘(KST)" "$(echo "$r" | py "next((x['day'] for x in d['rows'] if x['name']=='$NAME'),'')")" "$(today 0)"
chk "줄 칸은 여덟" "$(echo "$r" | py "sorted(next((x for x in d['rows'] if x['name']=='$NAME'),{}).keys())==['birth','day','gu','mok','name','pos','sex','state']")" "True"
chk "교인명부에 없으면 직분 빈칸" "$(echo "$r" | py "repr(next((x['pos'] for x in d['rows'] if x['name']=='$NAME'),None))")" "''"
sx "insert into church_people(person_id,name,position,mok3) values($PID1,'$NAME',U&'\C548\C218\C9D1\C0AC','OCG-018')"
chk "교인명부 직분(mok3 · 앞 0 달라도)" "$(rcall "$VL" | py "next((x['pos'] for x in d['rows'] if x['name']=='$NAME'),'')")" "안수집사"
sx "insert into church_people(person_id,name,position,mok3) values($PID2,'$NAME',U&'\C9D1\C0AC','OCG-18')"
chk "같은 열쇠에 직분이 갈리면 빈칸" "$(rcall "$VL" | py "repr(next((x['pos'] for x in d['rows'] if x['name']=='$NAME'),None))")" "''"
sx "update church_people set position=U&'\C7A5\B85C' where person_id in ($PID1,$PID2) and name='$NAME'"
chk "장로도 그대로" "$(rcall "$VL" | py "next((x['pos'] for x in d['rows'] if x['name']=='$NAME'),'')")" "장로"
sx "delete from church_people where person_id in ($PID1,$PID2) and name='$NAME'"
chk "번호 없음" "$(echo "$r" | grep -c '010-1234')" "0"
setperiod "$(today -10)" "$(today -5)"
chk "기간 밖에도 view" "$(rcall "$V" | py "d.get('view')")" "True"
chk "기간 밖에도 list" "$(rcall "$VL" | py "d.get('ok')")" "True"
setperiod "$(today -1)" "$(today 1)"
setpin on
e=$(rcall "$VL" | py "d.get('error')")
if [ "$e" = "pin-needed" ]; then chk "확인 번호" "$e" "pin-needed"; else echo "  - 건너뜀: 개발에 LIFE_PIN_SECRET 이 없다(대답 error=$e)"; fi
setpin off
sx "delete from offering_consent_viewers where key=public.oc_key('$NAME','OCG','018')"
chk "빼면 view" "$(rcall "$V" | py "d.get('view')")" "False"
chk "빼면 list" "$(rcall "$VL" | py "d.get('error')")" "not-viewer"
sx "delete from offering_consent_records where roster_id=$RID"

echo "[8] 명단에서 빼면 — not-listed · 기록도 함께(cascade)"
rcall "$(sub 01012345678 true $FV)" >/dev/null
chk "기록이 생김" "$(sq "select count(*) from offering_consent_records where roster_id=$RID")" "1"
sx "delete from offering_consent_roster where id=$RID"
chk "기록 cascade" "$(sq "select count(*) from offering_consent_records where roster_id=$RID")" "0"
chk "visible" "$(rcall "$V" | py "d.get('show')")" "False"
chk "status" "$(rcall "$S" | py "d.get('error')")" "not-listed"
chk "submit" "$(rcall "$(sub 01012345678 true $FV)" | py "d.get('error')")" "not-listed"

echo "[9] 응답 어디에도 user_id · 계정 번호가 없다"
chk "user_id 글자" "$(grep -c 'user_id' "$OUT")" "0"
chk "계정 번호" "$(grep -c "$UID_" "$OUT")" "0"
chk "identity_key" "$(grep -c "$IKEY" "$OUT")" "0"

echo "통과 $pass · 실패 $fail"
[ "$fail" = "0" ]
