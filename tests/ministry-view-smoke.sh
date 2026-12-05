#!/usr/bin/env bash
# 2027년 사역신청 현황 — 읽기 전용 스모크. 기본은 개발 DB.
#   bash tests/ministry-view-smoke.sh                       개발(문이 닫혔을 때의 대답)
#   MV_UID=<users.id> bash tests/ministry-view-smoke.sh     문을 열어 둔 서버에서 열린 대답(문 "on" 또는 "test"+시험 참여자)
#   EVT_ENV=prod bash tests/ministry-view-smoke.sh          운영
# ⚠️ 쓰기는 하지 않는다. 열린 대답의 검사는 응답에 user_id·phone 같은 칸이 없는지가 핵심이다.
set -u
if [ "${EVT_ENV:-dev}" = "prod" ]; then
  BASE="https://xnomlgydifiqiybervtf.supabase.co/functions/v1/api"
  KEY="sb_publishable_oLtieT_jw7Gjb8etEsy0jw_thBaDjl-"
else
  BASE="https://ktpwthwqzgcqcrmsafdo.supabase.co/functions/v1/api"
  KEY="sb_publishable_eJKP6u95IU9_DBXTvnvYBA_-yGCf-0Y"
fi
call() {
  curl -s -X POST "$BASE" -H "Content-Type: application/json" \
    -H "apikey: $KEY" -H "Authorization: Bearer $KEY" -d "$1"
}
pass=0; fail=0
chk() { if [ "$2" = "$3" ]; then echo "  o $1 = $2"; pass=$((pass+1)); else echo "  X $1 = $2  (기대 $3)"; fail=$((fail+1)); fi; }
# 확인 번호(lifePin)가 켜진 서버는 user_id 액션을 먼저 pin-needed 로 막는다 — 그 대답도 통과로 본다
chkp() { if [ "$2" = "pin-needed" ]; then chk "$1 (확인 번호가 먼저 막음)" "$3" "$3"; else chk "$1" "$2" "$3"; fi; }
py() { python -c "import sys,json; d=json.loads(sys.stdin.read() or '{}'); print($1)"; }

echo "[1] user_id 없음 → no-user"
r=$(call '{"action":"ministryView2027"}')
chkp "error" "$(echo "$r" | py "d.get('error')")" "no-user"

echo "[2] users 에 없는 UUID → no-user"
r=$(call '{"action":"ministryView2027","user_id":"00000000-0000-4000-8000-000000000000"}')
chkp "error" "$(echo "$r" | py "d.get('error')")" "no-user"

if [ -n "${MV_UID:-}" ]; then
  echo "[3] 열린 대답 (MV_UID)"
  r=$(call "{\"action\":\"ministryView2027\",\"user_id\":\"$MV_UID\"}")
  ok=$(echo "$r" | py "d.get('ok')")
  if [ "$ok" = "True" ]; then
    chk "ok·truncated·teams·rows 키가 있다" "$(echo "$r" | py "all(k in d for k in ('ok','truncated','teams','rows'))")" "True"
    chk "truncated 는 참/거짓" "$(echo "$r" | py "isinstance(d.get('truncated'), bool)")" "True"
    # 데이터가 비어 있으면 칸 검사를 건너뛴다(부분집합 검사 — 빈 서버에서도 열린 길은 위에서 확인)
    if [ "$(echo "$r" | py "len(d['rows'])")" = "0" ]; then echo "  - rows 가 비어 있어 칸 이름 검사는 건너뜀"; else
      chk "rows 칸 ⊆ 허용 칸" "$(echo "$r" | py "sorted({k for x in d['rows'] for k in x} - {'committee','day','gu','mine','name','status','team','who'})")" "[]"
      chk "상태는 셋뿐" "$(echo "$r" | py "sorted({x['status'] for x in d['rows']} - {'신청완료','접수완료','임명확정'})")" "[]"
    fi
    if [ "$(echo "$r" | py "len(d['teams'])")" = "0" ]; then echo "  - teams 가 비어 있어 칸 이름 검사는 건너뜀"; else
      chk "teams 칸 ⊆ 허용 칸" "$(echo "$r" | py "sorted({k for x in d['teams'] for k in x} - {'committee','group','kind','team'})")" "[]"
    fi
    chk "user_id 가 응답에 없다" "$(echo "$r" | grep -c 'user_id')" "0"
    chk "연락처가 응답에 없다" "$(echo "$r" | grep -c '010-')" "0"
  else
    chk "문이 닫힌 서버" "$(echo "$r" | py "d.get('error')")" "closed"
  fi
else
  echo "[3] MV_UID 가 없어 열린 대답 검사는 건너뜀"
fi
echo "통과 $pass · 실패 $fail"
[ "$fail" = "0" ]
