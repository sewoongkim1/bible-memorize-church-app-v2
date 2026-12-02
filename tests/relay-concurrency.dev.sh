#!/usr/bin/env bash
# ✍️ 릴레이 성경쓰기 — 절 맡기기(relay_claim) 동시성 · **개발에서만**.
#   쓰는 법: WORK=<개발을 link 한 스크래치 폴더> bash tests/relay-concurrency.dev.sh
#   하는 일: SQL 로 시험 모임 하나 · run 하나(룻기 앞 30절 = 칸 30) · 시험 계정 열하나(모두 멤버)를 만들고,
#            ① 열 명이 PAR 개씩 동시에 relay_claim(3절)을 불러 받은 칸이 겹치지 않는지(1~30 이 꼭 한 번씩)
#            ② 칸이 다 맡겨지면 열한 번째 분은 빈 결과 ③ 같은 분이 다시 부르면 같은 칸
#            ④ 한 분의 시한을 과거로 돌리면 그 칸이 다시 나간다 ⑤ 쓴 칸은 시한이 지나도 다시 안 나간다 를 본다.
#   겹침을 진짜로 만드는 법: relay_claim 결과 줄마다 pg_sleep(HOLD/3초)을 붙여(같은 문장 — 잠금을 쥔 채) 기다린다.
#            for update skip locked 라 뒤 호출은 기다리지 않고 다음 빈 칸을 가져가야 한다. 시작 시각이 HOLD 안에 겹친 짝 수를 센다(1 이상이어야 시험이 뜻이 있다).
#   ⚠️ supabase CLI 한 번이 DB 연결 하나 — 한꺼번에 많이 띄우면 임시 로그인 연결이 거절된다(tests/edu-concurrency.dev.sh 실측). PAR 개(기본 5)씩.
#   ⚠️ 시험 줄은 끝에 지운다(모임 이름 relayconc · 계정 identity_key relayconc|…). 개발에 룻기 본문(Task 3)이 있어야 한다.
set -euo pipefail
: "${WORK:?WORK=<개발 link 폴더>}"
q() { supabase --workdir "$WORK" db query --linked "$1" 2>&1; }
# 첫 행 첫 칸(없으면 빈 문자열)
q1() {
  q "$1" | PYTHONIOENCODING=utf-8 python -c '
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
USERS=$(q1 "select count(*) from users")
if [ -z "$USERS" ] || [ "$USERS" -ge 200 ]; then echo "users=$USERS — 운영 같다(또는 못 읽음). 멈춘다"; exit 1; fi
RUTH=$(q1 "select count(*) from bible_text where book='ruth'")
if [ -z "$RUTH" ] || [ "$RUTH" -lt 30 ]; then echo "개발에 룻기 본문이 없다 — Task 3 본문 SQL 을 개발에 먼저"; exit 1; fi
TMP=$(mktemp -d)
cleanup() {   # 실패해도 시험 줄을 지운다(모임 → 멤버 · run · 칸은 cascade)
  q "delete from relay_groups where name='relayconc'; delete from users where identity_key like 'relayconc|%'" >/dev/null 2>&1 || true
  rm -rf "$TMP"
}
trap cleanup EXIT
cleanup; TMP=$(mktemp -d)

G=$(q1 "insert into relay_groups(name, invite_code) values ('relayconc', 'ZZRLCONC') returning id")
[ -n "$G" ] || { echo "모임을 못 만들었다"; exit 1; }
q "insert into users(identity_key,type,gu,mok,name) select 'relayconc|'||i, '교구', 'relayconc', '9', 'rc'||i from generate_series(1,11) i on conflict do nothing" >/dev/null
q "insert into relay_members(group_id, user_id) select '$G', id from users where identity_key like 'relayconc|%'" >/dev/null
R=$(q1 "insert into relay_runs(group_id, book) values ('$G', 'ruth') returning id")
[ -n "$R" ] || { echo "run 을 못 만들었다"; exit 1; }
q "insert into relay_cells(run_id, idx, ch, vs) select '$R', rn, ch, vs from (select ch, vs, row_number() over (order by ch, vs) as rn from bible_text where book='ruth') t where rn <= 30" >/dev/null
[ "$(q1 "select count(*) from relay_cells where run_id='$R'")" = "30" ] || { echo "칸 30 을 못 만들었다"; exit 1; }
[ "$(q1 "select count(*) from relay_members where group_id='$G'")" = "11" ] || { echo "멤버 열하나를 못 넣었다"; exit 1; }

uid() { echo "(select id from users where identity_key='relayconc|$1')"; }
PAR=${PAR:-5}
HOLD=${HOLD:-3}   # 잠금을 쥐고 기다리는 초(결과 세 줄에 나눠 잔다)
claim() {   # $1 = 계정 번호 · $2 = 결과 파일
  local t
  for t in 1 2 3 4 5 6 7 8; do
    q "select c.idx, extract(epoch from statement_timestamp()) as t_start from relay_claim('$G', $(uid "$1"), 3) c cross join lateral (select pg_sleep(case when c.idx is null then 0 else $HOLD / 3.0 end)) s order by c.idx" >"$2" || true
    if grep -qE 'ConnectTempRole|Failed to connect' "$2"; then sleep 1; continue; fi
    return 0
  done
}
T0=$(date +%s)
for i in $(seq 1 10); do
  while [ "$(jobs -rp | wc -l)" -ge "$PAR" ]; do sleep 0.2; done
  claim "$i" "$TMP/c$i.json" &
done
wait
T1=$(date +%s)

RES=$(PYTHONIOENCODING=utf-8 python - "$TMP" "$HOLD" <<'PY'
import json, os, sys
tmp, hold = sys.argv[1], float(sys.argv[2])
def rows(p):
    t = open(p, encoding="utf-8", errors="replace").read()
    try:
        d, _ = json.JSONDecoder().raw_decode(t[t.index("{"):])
    except ValueError:
        return None
    return d.get("rows")
idx, starts, bad = [], [], []
for i in range(1, 11):
    r = rows(os.path.join(tmp, "c%d.json" % i))
    if r is None or len(r) != 3:
        bad.append(i)
        continue
    idx += [int(x["idx"]) for x in r]
    starts.append(float(r[0]["t_start"]))
over = sum(1 for a in range(len(starts)) for b in range(a + 1, len(starts)) if abs(starts[a] - starts[b]) < hold)
ok = not bad and sorted(idx) == list(range(1, 31))
print("ok=%s bad=%s dup=%d got=%d overlap=%d" % (ok, bad, len(idx) - len(set(idx)), len(set(idx)), over))
PY
)
echo "① 동시에 열 번: $RES · 전체 $((T1 - T0))초"
FAIL=0
case "$RES" in ok=True*) ;; *) echo "  X 받은 칸이 겹치거나 빠졌다"; FAIL=1 ;; esac
OVER=$(printf '%s' "$RES" | sed -n 's/.*overlap=\([0-9]*\).*/\1/p')
[ "${OVER:-0}" -ge 1 ] || { echo "  X 동시에 돈 짝이 없다 — PAR · HOLD 를 키워 다시"; FAIL=1; }

C11=$(q1 "select count(*) from relay_claim('$G', $(uid 11), 3)")
echo "② 칸이 다 맡겨진 뒤 열한 번째: $C11 줄"; [ "$C11" = "0" ] || FAIL=1

MINE1=$(q1 "select string_agg(idx::text, ',' order by idx) from relay_cells where run_id='$R' and claimed_by=$(uid 1)")
AGAIN1=$(q1 "select string_agg(idx::text, ',' order by idx) from relay_claim('$G', $(uid 1), 3)")
echo "③ 1번이 다시: $AGAIN1 (맡은 것 $MINE1)"; [ -n "$MINE1" ] && [ "$AGAIN1" = "$MINE1" ] || FAIL=1

OLD2=$(q1 "select string_agg(idx::text, ',' order by idx) from relay_cells where run_id='$R' and claimed_by=$(uid 2)")
q "update relay_cells set claimed_until = now() - interval '1 minute' where run_id='$R' and claimed_by=$(uid 2)" >/dev/null
GOT11=$(q1 "select string_agg(idx::text, ',' order by idx) from relay_claim('$G', $(uid 11), 3)")
echo "④ 2번 시한을 지나게 한 뒤 열한 번째: $GOT11 (2번이 맡았던 것 $OLD2)"; [ -n "$OLD2" ] && [ "$GOT11" = "$OLD2" ] || FAIL=1

q "update relay_cells set written_by=claimed_by, written_at=now(), claimed_until = now() - interval '1 minute' where run_id='$R' and claimed_by=$(uid 11)" >/dev/null
C2=$(q1 "select count(*) from relay_claim('$G', $(uid 2), 3)")
echo "⑤ 쓴 칸은 시한이 지나도 다시 안 나간다: 2번이 받은 $C2 줄"; [ "$C2" = "0" ] || FAIL=1

if [ "$FAIL" = "0" ]; then echo "통과 — 겹침 없음 · 다 맡겨지면 빈 결과 · 같은 분은 같은 칸 · 시한이 지나면 다시 · 쓴 칸은 안 나감"
else echo "실패"; exit 1; fi
