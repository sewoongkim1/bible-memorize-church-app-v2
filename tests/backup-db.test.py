"""tools/backup-db.py 순수 부분 시험 — 준비물 없이 돈다(CLI·7-Zip·DB 를 부르지 않는다).

  python tests/backup-db.test.py

2026-11-30: 주간 자동 백업이 7번 중 4번 「Initialising login role...」 에서 멈췄다(CLI 의 첫 인터넷 요청).
  ① 덤프 스크립트 받기는 시간 제한 + 세 번까지 다시 한다
  ② 끝내 실패하면 CLI 가 한 말을 남긴다 — 단, 임시 비밀번호가 든 출력은 남기지 않는다
  ③ --weekly: 이번 주(금요일 0시부터) 백업이 이미 있으면 건너뛴다
"""
import datetime as dt
import importlib.util
import subprocess
import sys
import tempfile
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
sys.stderr.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("backup_db", ROOT / "tools" / "backup-db.py")
bk = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bk)

fails = 0


def check(name, cond):
    global fails
    print(("  통과 " if cond else "  실패 ") + name)
    if not cond:
        fails += 1


def fake_runner(results):
    """results: 차례대로 돌려줄 (returncode, stdout, stderr) 또는 "timeout"."""
    calls = []

    def run(cmd, cwd=None, **kw):
        calls.append(kw.get("timeout"))
        r = results[len(calls) - 1]
        if r == "timeout":
            raise subprocess.TimeoutExpired(cmd, kw.get("timeout"))
        return subprocess.CompletedProcess(cmd, r[0], r[1], r[2])
    return run, calls


GOOD = (0, "export PGPASSWORD=secret\npg_dump --schema-only\n", "Initialising login role...\n")
BAD = (1, "", "Initialising login role...\nTry rerunning the command with --debug\n")

print("① 두 번 실패 · 세 번째 성공 → 스크립트를 돌려준다")
bk.run, calls = fake_runner([BAD, "timeout", GOOD])
slept = []
bk.time.sleep = slept.append
out = bk.dump_script(Path("."), ["--role-only"])
check("세 번째 결과의 스크립트", "pg_dump" in out)
check("세 번 불렀다", len(calls) == 3)
check("부를 때마다 시간 제한이 있다", all(t for t in calls))
check("사이에 두 번 쉬었다(점점 길게)", len(slept) == 2 and slept[0] < slept[1])

print("② 세 번 다 실패 → 멈추고, CLI 가 한 말을 남긴다")
bk.run, calls = fake_runner([BAD, (1, "unexpected status 503: upstream connect error", "Initialising login role...\n"), BAD])
slept.clear()
try:
    bk.dump_script(Path("."), [])
    check("멈춘다", False)
except bk.BackupError as e:
    msg = str(e)
    check("멈춘다", True)
    check("세 번 불렀다", len(calls) == 3)
    check("stderr 를 남긴다", "Initialising login role" in msg)
    check("실패한 시도의 stdout 도 남긴다", "503" in msg)

print("② 비밀번호가 든 stdout 은 실패해도 남기지 않는다")
bk.run, calls = fake_runner([(1, "export PGPASSWORD=secret\npg_dump --x\n", "boom\n")] * 3)
try:
    bk.dump_script(Path("."), [])
    check("멈춘다", False)
except bk.BackupError as e:
    check("secret 이 메시지에 없다", "secret" not in str(e) and "PGPASSWORD" not in str(e))

print("③ --weekly: 이번 주(금 0시부터) 백업이 있나")
with tempfile.TemporaryDirectory() as d:
    d = Path(d)
    fri = dt.datetime(2026, 12, 4, 12, 0)          # 금요일
    sat = dt.datetime(2026, 12, 5, 12, 0)
    thu = dt.datetime(2026, 12, 3, 12, 0)
    check("아무것도 없으면 없음", bk.this_week_backup(d, "prod", fri) is None)
    (d / "gocheok-prod-2026-11-30-1331.7z").write_bytes(b"x")   # 월요일 손 백업
    check("월요일 것은 그 주 금요일 몫이 아니다", bk.this_week_backup(d, "prod", fri) is None)
    check("목요일엔 지난 금요일부터 — 월요일 것이 있음", bk.this_week_backup(d, "prod", thu) is not None)
    (d / "gocheok-dev-2026-12-04-1200.7z").write_bytes(b"x")
    check("개발 백업은 세지 않는다", bk.this_week_backup(d, "prod", sat) is None)
    (d / "gocheok-prod-2026-12-04-1200.7z").write_bytes(b"x")
    check("금요일 정오 것 → 금요일에 있음", bk.this_week_backup(d, "prod", fri) is not None)
    check("토요일에도 있음", bk.this_week_backup(d, "prod", sat) is not None)
    (d / ".tmp-gocheok-prod-2026-12-11-1200").mkdir()
    check("남은 .tmp 폴더는 백업이 아니다", bk.this_week_backup(d, "prod", dt.datetime(2026, 12, 11, 13)) is None)

print("모두 통과" if not fails else f"실패 {fails}")
sys.exit(1 if fails else 0)
