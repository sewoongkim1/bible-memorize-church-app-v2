#!/usr/bin/env bash
# ✍️ 릴레이 성경쓰기 — 개발 DB 끝까지 한 바퀴(쓰기 포함). ⚠️ 개발 전용: users 가 200 이상이면 멈춘다.
#   bash tests/relay-e2e.dev.sh                (E2E_WORKDIR=<개발 link 폴더> 를 주면 그 폴더를 쓴다 · 없으면 임시로 link)
# 준비: supabase CLI 로그인 · 개발에 supabase/relay.sql(Task 2) · 룻기 · 요나 본문(Task 3) · api 개발 배포(Task 7 Step 5).
# 하는 일: relayOpen 을 "on" 으로(끝나면 원래대로) · 시험 계정 셋(어른 A · 어른 B · 보호자 확인 없는 초등부 K)을 SQL 로 만들고
#   relayBooks → relayCreate(룻기) → relayPeek(로그인 없이) → B relayJoin → relayHome → relayClaim(3절 · 겹치지 않음 · 다시 불러도 같은 절)
#   → relayWrite(본문 그대로 · 띄어쓰기 빼고 문장부호 더함 · 다른 절 · 틀린 글 · 남이 맡은 칸) → 남은 칸을 SQL 로 쓴 것으로 → 마지막 절 → finished
#   → relayNext(요나) → relayManage(rename · recode · kick) → relayLeave(마지막 분 → 모임 닫힘). 끝에 시험 모임 · 계정을 지운다.
# ⚠️ curl 본문에 한글을 넣지 않는다(curl 이 깨뜨린다). 본문을 치는 relayWrite 는 파이썬이 ASCII JSON(한글은 유니코드 이스케이프)으로
#    파일에 써서 --data-binary @파일 로 보낸다. 모임 이름도 영문. SQL(supabase CLI 인자)의 한글은 괜찮다(tests/duty-e2e.dev.sh 와 같은 길).
set -u
REF=ktpwthwqzgcqcrmsafdo
BASE="https://$REF.supabase.co/functions/v1/api"
KEY="sb_publishable_eJKP6u95IU9_DBXTvnvYBA_-yGCf-0Y"

W="${E2E_WORKDIR:-}"
if [ -z "$W" ]; then
  W=$(mktemp -d); mkdir -p "$W/supabase"
  supabase --workdir "$W" link --project-ref "$REF" >/dev/null 2>&1 || { echo "link 실패"; exit 2; }
fi
TMP=$(mktemp -d)

# SQL 한 줄 -> 첫 행 첫 칸(없으면 빈 문자열)
sq() {
  supabase --workdir "$W" db query --linked "$1" 2>/dev/null | PYTHONIOENCODING=utf-8 python -c '
import json, sys
t = sys.stdin.read()
try:
    d, _ = json.JSONDecoder().raw_decode(t[t.index("{"):])
except ValueError:
    print(""); sys.exit(0)
r = d.get("rows") or []
v = list(r[0].values())[0] if r else ""
print("" if v is None else v)
'
}
sx() { supabase --workdir "$W" db query --linked "$1" >/dev/null 2>&1; }
call() { curl -s -X POST "$BASE" -H "Content-Type: application/json" -H "apikey: $KEY" -H "Authorization: Bearer $KEY" -d "$1"; }
callf() { curl -s -X POST "$BASE" -H "Content-Type: application/json" -H "apikey: $KEY" -H "Authorization: Bearer $KEY" --data-binary @"$1"; }
jqn() {
  PYTHONIOENCODING=utf-8 python -c '
import json, sys
d = json.load(sys.stdin)
print(eval(sys.argv[1]))
' "$1" <<< "$2"
}
# relayWrite 본문 파일 — $1 맡은 절 응답 파일 · $2 user_id · $3 group · $4 쓸 idx · $5 본문을 가져올 idx · $6 꾸밈(asis|squash|wrong) · $7 낼 파일
wbody() {
  PYTHONIOENCODING=utf-8 python - "$@" <<'PY'
import json, sys
f, uid, grp, idx, src, mode, out = sys.argv[1:8]
d = json.load(open(f, encoding="utf-8"))
v = {int(x["idx"]): x["text"] for x in d["verses"]}
t = v[int(src)]
if mode == "squash":
    t = t.replace(" ", "") + "!!"
if mode == "wrong":
    t = "abc"
body = {"action": "relayWrite", "user_id": uid, "group": grp, "runId": d["runId"], "idx": int(idx), "typed": t}
open(out, "w", encoding="ascii").write(json.dumps(body, ensure_ascii=True))
PY
}
pass=0; fail=0
chk() { if [ "$2" = "$3" ]; then echo "  PASS $1 = $2"; pass=$((pass+1)); else echo "  FAIL $1 = $2 (expected $3)"; fail=$((fail+1)); fi; }

N=$(sq "select count(*) from users")
if [ -z "$N" ] || [ "$N" -ge 200 ]; then echo "users=$N — 개발이 아닌 것 같다. 중단."; rm -rf "$TMP"; exit 2; fi
for bk in ruth jonah; do
  c=$(sq "select count(*) from bible_text where book='$bk'")
  if [ -z "$c" ] || [ "$c" -lt 1 ]; then echo "개발에 $bk 본문이 없다 — Task 3 본문 SQL 을 개발에 먼저"; rm -rf "$TMP"; exit 2; fi
done
RUTH_N=$(sq "select count(*) from bible_text where book='ruth'")
echo "dev users=$N · ruth=$RUTH_N"

OLD_STATE=""; OLD_VAL=""; TAG=""; G=""; TST_STATE=""; TST_VAL=""
cleanup() {
  if [ "$TST_STATE" = "missing" ]; then sx "delete from app_config where key='ministryTesters'"
  elif [ "$TST_STATE" = "had" ]; then sx "update app_config set value='$TST_VAL'::jsonb where key='ministryTesters'"; fi
  [ -n "$G" ] && sx "delete from relay_groups where id='$G'"
  if [ -n "$TAG" ]; then
    sx "delete from relay_groups where name like 'e2e$TAG%'"
    sx "delete from users where identity_key like 'relaye2e|$TAG|%'"
  fi
  if [ "$OLD_STATE" = "missing" ]; then sx "delete from app_config where key='relayOpen'"
  elif [ "$OLD_STATE" = "had" ]; then sx "update app_config set value='$OLD_VAL'::jsonb where key='relayOpen'"; fi
  rm -rf "$TMP"
}
trap cleanup EXIT

if [ "$(sq "select count(*) from app_config where key='relayOpen'")" = "0" ]; then OLD_STATE=missing
else OLD_VAL=$(sq "select value::text from app_config where key='relayOpen'"); OLD_STATE=had; fi
echo "relayOpen 원래: $OLD_STATE $OLD_VAL"
sx "insert into app_config(key,value) values('relayOpen','\"on\"'::jsonb) on conflict (key) do update set value='\"on\"'::jsonb"

TAG=r$RANDOM
UA=$(sq "insert into users(identity_key,type,gu,mok,name) values ('relaye2e|$TAG|a','교구','relaye2e','1','rlA$TAG') returning id")
UB=$(sq "insert into users(identity_key,type,gu,mok,name) values ('relaye2e|$TAG|b','교구','relaye2e','2','rlB$TAG') returning id")
UK=$(sq "insert into users(identity_key,type,bu,grade,name) values ('relaye2e|$TAG|k','교회학교','초등부','3','rlK$TAG') returning id")
if [ -z "$UA" ] || [ -z "$UB" ] || [ -z "$UK" ]; then echo "시험 계정을 못 만들었다"; exit 2; fi

echo "1) 사람"
chk "user_id 없음" "$(jqn 'd.get("error")' "$(call '{"action":"relayHome"}')")" "no-user"
chk "없는 계정" "$(jqn 'd.get("error")' "$(call '{"action":"relayHome","user_id":"00000000-0000-4000-8000-000000000000"}')")" "no-user"

echo "2) relayBooks"
B=$(call "{\"action\":\"relayBooks\",\"user_id\":\"$UA\"}")
chk "ok" "$(jqn 'd.get("ok")' "$B")" "True"
chk "칸 이름" "$(jqn 'sorted({k for x in d["books"] for k in x})' "$B")" "['book', 'short', 'title', 'verseCount']"
chk "룻기 절 수 = 본문 줄 수" "$(jqn '[x["verseCount"] for x in d["books"] if x["book"]=="ruth"]' "$B")" "[$RUTH_N]"
chk "요나 있음" "$(jqn 'any(x["book"]=="jonah" for x in d["books"])' "$B")" "True"

echo "3) relayCreate"
chk "어린 부서(보호자 확인 없음) → guardian" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayCreate\",\"user_id\":\"$UK\",\"name\":\"e2e${TAG}k\",\"book\":\"ruth\"}")")" "guardian"
chk "빈 이름 → bad-name" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayCreate\",\"user_id\":\"$UA\",\"name\":\"   \",\"book\":\"ruth\"}")")" "bad-name"
chk "없는 책 → book" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayCreate\",\"user_id\":\"$UA\",\"name\":\"e2e${TAG}x\",\"book\":\"nope\"}")")" "book"
C=$(call "{\"action\":\"relayCreate\",\"user_id\":\"$UA\",\"name\":\"e2e$TAG\",\"book\":\"ruth\"}")
chk "만들기 ok" "$(jqn 'd.get("ok")' "$C")" "True"
G=$(jqn 'd.get("groupId") or ""' "$C")
CODE=$(jqn 'd.get("code") or ""' "$C")
chk "코드 꼴 XXXX-XXXX" "$(jqn 'len(d.get("code",""))==9 and d["code"][4]=="-"' "$C")" "True"
if [ -z "$G" ]; then echo "모임을 못 만들어 멈춘다: $C"; exit 1; fi

echo "4) relayPeek(로그인 없이)"
P=$(call "{\"action\":\"relayPeek\",\"code\":\"$CODE\"}")
chk "ok" "$(jqn 'd.get("ok")' "$P")" "True"
chk "칸 이름" "$(jqn 'sorted(d["group"].keys())' "$P")" "['closed', 'full', 'members', 'name', 'title']"
chk "이름" "$(jqn 'd["group"]["name"]' "$P")" "e2e$TAG"
chk "인원" "$(jqn 'd["group"]["members"]' "$P")" "1"
chk "멤버 이름이 없다" "$(printf '%s' "$P" | grep -c "rlA$TAG")" "0"

echo "5) relayJoin(소문자 코드도 된다)"
LC=$(printf '%s' "$CODE" | tr 'A-Z' 'a-z')
J1=$(call "{\"action\":\"relayJoin\",\"user_id\":\"$UB\",\"code\":\"$LC\"}")
chk "B ok" "$(jqn 'd.get("ok")' "$J1")" "True"
chk "같은 모임" "$(jqn 'd.get("groupId")' "$J1")" "$G"
chk "처음" "$(jqn 'd.get("already")' "$J1")" "False"
chk "다시 → already" "$(jqn 'd.get("already")' "$(call "{\"action\":\"relayJoin\",\"user_id\":\"$UB\",\"code\":\"$CODE\"}")")" "True"
chk "어린 부서 → guardian" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayJoin\",\"user_id\":\"$UK\",\"code\":\"$CODE\"}")")" "guardian"

echo "6) relayHome"
H=$(call "{\"action\":\"relayHome\",\"user_id\":\"$UA\"}")
chk "모임 하나" "$(jqn 'len(d["groups"])' "$H")" "1"
chk "모임지기" "$(jqn 'd["groups"][0]["owner"]' "$H")" "True"
chk "멤버 둘" "$(jqn 'len(d["groups"][0]["members"])' "$H")" "2"
chk "멤버 칸 여섯" "$(jqn 'sorted({k for m in d["groups"][0]["members"] for k in m})' "$H")" "['count', 'label', 'me', 'mid', 'name', 'today']"
chk "진행 중 책" "$(jqn 'd["groups"][0]["run"]["book"]' "$H")" "ruth"
chk "전체 절" "$(jqn 'd["groups"][0]["run"]["total"]' "$H")" "$RUTH_N"
chk "코드 보이는 꼴" "$(jqn 'd["groups"][0]["code"]' "$H")" "$CODE"
chk "user_id 가 응답에 없다" "$(printf '%s' "$H" | grep -c -e "$UA" -e "$UB" -e 'user_id' -e 'identity_key')" "0"

echo "7) relayClaim — 3절씩 · 겹치지 않음 · 다시 불러도 같은 절"
call "{\"action\":\"relayClaim\",\"user_id\":\"$UB\",\"group\":\"$G\"}" > "$TMP/cB.json"
call "{\"action\":\"relayClaim\",\"user_id\":\"$UA\",\"group\":\"$G\"}" > "$TMP/cA.json"
chk "B 맡은 절" "$(jqn '[v["idx"] for v in d["verses"]]' "$(cat "$TMP/cB.json")")" "[1, 2, 3]"
chk "A 맡은 절" "$(jqn '[v["idx"] for v in d["verses"]]' "$(cat "$TMP/cA.json")")" "[4, 5, 6]"
chk "시한 있음" "$(jqn 'bool(d.get("until"))' "$(cat "$TMP/cB.json")")" "True"
chk "B 다시 → 같은 절" "$(jqn '[v["idx"] for v in d["verses"]]' "$(call "{\"action\":\"relayClaim\",\"user_id\":\"$UB\",\"group\":\"$G\"}")")" "[1, 2, 3]"
chk "멤버 아님(K) → not-member" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayClaim\",\"user_id\":\"$UK\",\"group\":\"$G\"}")")" "not-member"
RUN=$(jqn 'd["runId"]' "$(cat "$TMP/cB.json")")

echo "8) relayWrite"
wbody "$TMP/cB.json" "$UB" "$G" 1 1 asis "$TMP/w1.json"
chk "본문 그대로 → ok" "$(jqn '(d.get("ok"), d.get("written"), d.get("finished"))' "$(callf "$TMP/w1.json")")" "(True, 1, False)"
wbody "$TMP/cB.json" "$UB" "$G" 2 2 squash "$TMP/w2.json"
chk "띄어쓰기 빼고 문장부호 더함 → ok" "$(jqn 'd.get("written")' "$(callf "$TMP/w2.json")")" "2"
wbody "$TMP/cB.json" "$UB" "$G" 3 1 asis "$TMP/w3.json"
chk "다른 절 본문 → mismatch" "$(jqn 'd.get("error")' "$(callf "$TMP/w3.json")")" "mismatch"
wbody "$TMP/cB.json" "$UB" "$G" 3 3 wrong "$TMP/w4.json"
chk "틀린 글 → mismatch" "$(jqn 'd.get("error")' "$(callf "$TMP/w4.json")")" "mismatch"
chk "두 번 눌러도 ok" "$(jqn 'd.get("ok")' "$(callf "$TMP/w1.json")")" "True"
wbody "$TMP/cB.json" "$UA" "$G" 3 3 asis "$TMP/w5.json"
chk "남이 맡은 칸 → taken" "$(jqn 'd.get("error")' "$(callf "$TMP/w5.json")")" "taken"
chk "쓴 칸 둘(DB)" "$(sq "select count(*) from relay_cells where run_id='$RUN' and written_at is not null")" "2"

echo "9) 완주 — 남은 칸을 SQL 로 쓴 것으로 하고 마지막 절을 A 가 쓴다"
TOTAL=$(sq "select count(*) from relay_cells where run_id='$RUN'")
sx "update relay_cells set written_by='$UA', written_at=now(), claimed_by=null, claimed_until=null where run_id='$RUN' and written_at is null and idx < $TOTAL"
call "{\"action\":\"relayClaim\",\"user_id\":\"$UA\",\"group\":\"$G\"}" > "$TMP/cL.json"
chk "A 가 받은 것은 마지막 절 하나" "$(jqn '[v["idx"] for v in d["verses"]]' "$(cat "$TMP/cL.json")")" "[$TOTAL]"
wbody "$TMP/cL.json" "$UA" "$G" "$TOTAL" "$TOTAL" asis "$TMP/wL.json"
chk "완주" "$(jqn '(d.get("ok"), d.get("finished"), d.get("written")==d.get("total"))' "$(callf "$TMP/wL.json")")" "(True, True, True)"
chk "run 끝 표시(DB)" "$(sq "select count(*) from relay_runs where id='$RUN' and finished_at is not null")" "1"
chk "더 맡을 절 없음 → finished" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayClaim\",\"user_id\":\"$UB\",\"group\":\"$G\"}")")" "finished"
chk "첫 화면 — 진행 중 없음 · 완주 하나" "$(jqn '(d["groups"][0]["run"], len(d["groups"][0]["finished"]))' "$(call "{\"action\":\"relayHome\",\"user_id\":\"$UA\"}")")" "(None, 1)"

echo "10) relayNext"
NX=$(call "{\"action\":\"relayNext\",\"user_id\":\"$UB\",\"group\":\"$G\",\"book\":\"jonah\"}")
chk "다음 책(요나) ok" "$(jqn 'd.get("ok")' "$NX")" "True"
NRUN=$(jqn 'd.get("runId") or ""' "$NX")
chk "요나 칸 수 = 본문 줄 수" "$(sq "select count(*) from relay_cells where run_id='$NRUN'")" "$(sq "select count(*) from bible_text where book='jonah'")"
chk "진행 중이면 → active" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayNext\",\"user_id\":\"$UA\",\"group\":\"$G\",\"book\":\"ruth\"}")")" "active"
chk "멤버 아님 → not-member" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayNext\",\"user_id\":\"$UK\",\"group\":\"$G\",\"book\":\"ruth\"}")")" "not-member"

echo "11) relayManage"
chk "모임지기 아님 → not-owner" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayManage\",\"user_id\":\"$UB\",\"group\":\"$G\",\"op\":\"rename\",\"name\":\"e2e${TAG}b\"}")")" "not-owner"
chk "이름 바꾸기" "$(jqn 'd.get("ok")' "$(call "{\"action\":\"relayManage\",\"user_id\":\"$UA\",\"group\":\"$G\",\"op\":\"rename\",\"name\":\"e2e${TAG}b\"}")")" "True"
chk "바뀐 이름(DB)" "$(sq "select name from relay_groups where id='$G'")" "e2e${TAG}b"
NEWCODE=$(jqn 'd.get("code") or ""' "$(call "{\"action\":\"relayManage\",\"user_id\":\"$UA\",\"group\":\"$G\",\"op\":\"recode\"}")")
chk "새 코드" "$([ -n "$NEWCODE" ] && [ "$NEWCODE" != "$CODE" ] && echo yes || echo no)" "yes"
chk "옛 코드 → no-code" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayPeek\",\"code\":\"$CODE\"}")")" "no-code"
H3=$(call "{\"action\":\"relayHome\",\"user_id\":\"$UA\"}")
AMID=$(jqn '[m["mid"] for m in d["groups"][0]["members"] if m["me"]][0]' "$H3")
BMID=$(jqn '[m["mid"] for m in d["groups"][0]["members"] if not m["me"]][0]' "$H3")
chk "나를 내보내기 → self" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayManage\",\"user_id\":\"$UA\",\"group\":\"$G\",\"op\":\"kick\",\"mid\":$AMID}")")" "self"
chk "B 내보내기" "$(jqn 'd.get("ok")' "$(call "{\"action\":\"relayManage\",\"user_id\":\"$UA\",\"group\":\"$G\",\"op\":\"kick\",\"mid\":$BMID}")")" "True"
chk "내보낸 분이 새 코드로 → kicked" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayJoin\",\"user_id\":\"$UB\",\"code\":\"$NEWCODE\"}")")" "kicked"
chk "내보낸 분의 첫 화면에서 모임이 빠짐" "$(jqn 'len(d["groups"])' "$(call "{\"action\":\"relayHome\",\"user_id\":\"$UB\"}")")" "0"
chk "내보낸 분은 절을 못 맡는다" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayClaim\",\"user_id\":\"$UB\",\"group\":\"$G\"}")")" "not-member"

echo "12) relayLeave — 마지막 한 분이 나가면 모임이 닫힌다"
chk "멤버 아님 → not-member" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayLeave\",\"user_id\":\"$UK\",\"group\":\"$G\"}")")" "not-member"
chk "A 나가기" "$(jqn 'd.get("ok")' "$(call "{\"action\":\"relayLeave\",\"user_id\":\"$UA\",\"group\":\"$G\"}")")" "True"
chk "모임 닫힘(DB)" "$(sq "select count(*) from relay_groups where id='$G' and closed_at is not null")" "1"
chk "A 첫 화면 비었다" "$(jqn 'len(d["groups"])' "$(call "{\"action\":\"relayHome\",\"user_id\":\"$UA\"}")")" "0"
chk "엿보기 — closed" "$(jqn 'd["group"]["closed"]' "$(call "{\"action\":\"relayPeek\",\"code\":\"$NEWCODE\"}")")" "True"

echo "13) test 문 — 시험 참여자(A)만 들어간다 · B · 사람 없음은 closed"
if [ "$(sq "select count(*) from app_config where key='ministryTesters'")" = "0" ]; then TST_STATE=missing
else TST_VAL=$(sq "select value::text from app_config where key='ministryTesters'"); TST_STATE=had; fi
echo "ministryTesters 원래: $TST_STATE"
sx "insert into app_config(key,value) values('ministryTesters', jsonb_build_array('relaye2e|$TAG|a')) on conflict (key) do update set value = (case when jsonb_typeof(app_config.value)='array' then app_config.value else '[]'::jsonb end) || to_jsonb('relaye2e|$TAG|a'::text)"
sx "update app_config set value='\"test\"'::jsonb where key='relayOpen'"
chk "문 값 test(DB)" "$(sq "select value::text from app_config where key='relayOpen'")" '"test"'
TB=$(call "{\"action\":\"relayBooks\",\"user_id\":\"$UA\"}")
chk "A relayBooks ok" "$(jqn 'd.get("ok")' "$TB")" "True"
chk "A 책 목록 7" "$(jqn 'len(d["books"])' "$TB")" "7"
TC=$(call "{\"action\":\"relayCreate\",\"user_id\":\"$UA\",\"name\":\"e2e${TAG}t\",\"book\":\"jonah\"}")
chk "A relayCreate ok" "$(jqn 'd.get("ok")' "$TC")" "True"
TCODE=$(jqn 'd.get("code") or ""' "$TC")
chk "A relayHome ok" "$(jqn 'd.get("ok")' "$(call "{\"action\":\"relayHome\",\"user_id\":\"$UA\"}")")" "True"
chk "B relayBooks → closed" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayBooks\",\"user_id\":\"$UB\"}")")" "closed"
chk "B relayHome → closed" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayHome\",\"user_id\":\"$UB\"}")")" "closed"
chk "B relayJoin(A 코드) → closed" "$(jqn 'd.get("error")' "$(call "{\"action\":\"relayJoin\",\"user_id\":\"$UB\",\"code\":\"$TCODE\"}")")" "closed"
chk "user_id 없이 relayBooks → closed" "$(jqn 'd.get("error")' "$(call '{"action":"relayBooks"}')")" "closed"
# 되돌림(trap 도 같은 일을 한다)
if [ "$TST_STATE" = "missing" ]; then sx "delete from app_config where key='ministryTesters'"; else sx "update app_config set value='$TST_VAL'::jsonb where key='ministryTesters'"; fi
TST_STATE=""
sx "update app_config set value='\"on\"'::jsonb where key='relayOpen'"

echo "통과 $pass · 실패 $fail"
[ "$fail" = "0" ]
