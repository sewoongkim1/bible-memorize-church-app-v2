# 백업 — 운영 DB·Storage 를 암호화해 한 파일로 (2026-10-12)

> **언제 읽나:** 백업을 돌릴 때 · 되살려야 할 때 · `tools/backup-db.py` 를 고칠 때

## 왜 따로 받나
- 운영(Pro)의 자동 백업은 **매일 한 번(새벽 3:54 KST 무렵) · 7일**이다(`supabase backups list --project-ref xnomlgydifiqiybervtf`). 시점 복구(PITR)는 꺼져 있다.
- 자동 백업은 **프로젝트 통째로만** 되돌린다 — 표 하나를 살리려고 되돌리면 그 사이 다섯 앱(암송·찬양·말씀·어드민·MCP)의 기록이 함께 사라지고, 되돌리는 동안 접속이 끊긴다.
- **Storage 파일은 자동 백업에 없다**(공식 문서: DB 에는 파일의 정보만 있다). `newfamily`(새가족 카드)·`board`(게시판 사진)·`verse-img` 는 지금 유일본이다.
  교인 사진 `church-people-photos` 는 원본이 dimode·`C:\Projects\교인명부_작업\` 에도 있어 `--with-photos` 일 때만 받는다.

## 돌리기
```bash
python tools/backup-db.py --prod                  # → C:\Projects\백업\gocheok-prod-YYYY-MM-DD-HHMM.7z
python tools/backup-db.py --prod --with-photos    # 교인 사진까지(크다)
python tools/backup-db.py --dev                   # 개발(가짜) — 흐름 시험
```
준비: 7-Zip(`C:\Program Files\7-Zip`) · PostgreSQL 클라이언트(pg_dump 18) · 암호 파일 `~/.gocheok-backup/pass`(첫 줄) · Supabase CLI 로그인.
**DB 비밀번호는 필요 없다** — CLI 가 그때그때 임시 로그인 역할(`cli_login_postgres`)을 만든다. 그래서 CLI 가 로그인된 이 PC 에서만 돈다.
Docker 도 필요 없다 — CLI 의 `--dry-run` 스크립트를 이 PC 의 pg_dump 로 돌린다.

안에 드는 것: `roles.sql` · `schema.sql` · `data.sql`(public·auth·storage 메타) · `cron-jobs.json`(운영만) · `storage/<버킷>/` · `manifest.txt`(주요 표 행 수 — 되살린 뒤 견줄 기준).

## ⚠️ 지킬 것
- **교인명부가 들어 있다**(어느 교회 교인인가 = 종교 = 개인정보보호법의 민감정보). 7z 는 AES-256 · 파일 이름까지 숨긴다(`-mhe=on`). 평문 폴더는 끝나면 지운다.
- **암호는 저장소·대화·스크립트 어디에도 적지 않는다.** 비밀번호 관리자 + `~/.gocheok-backup/pass`. **잃으면 백업도 잃는다 — 두 사람이 알 것**(교회 명의로 옮길 때 정하는 공동 관리자).
- 보관 폴더를 저장소 안으로 주면 스크립트가 멈춘다(저장소는 공개다).
- **개발 DB 에 되살리지 말 것** — 개발에는 가짜 사람만 둔다는 원칙. 되살리기 연습은 버릴 곳(새 프로젝트·로컬 Postgres)에서.

## 되살리기
1. 7-Zip 으로 연다(암호).
2. 표 하나만 살릴 때: `data.sql` 에서 그 표의 `COPY "public"."표" … FROM stdin;` ~ `\.` 덩어리만 꺼내 임시 표에 넣고 비교한 뒤 옮긴다. **운영에 바로 붓지 말 것.** 임시 표 만들기 · 옮기기는 운영 DB 쓰기다 — 친구가 `/sql-migrate` 를 친 뒤에만.
3. 통째로(새 프로젝트에):
   ```bash
   psql --single-transaction --variable ON_ERROR_STOP=1 \
     --file roles.sql --file schema.sql \
     --command 'SET session_replication_role = replica' \
     --file data.sql --dbname "<새 프로젝트 연결 주소>"
   ```
   `admin_members` 에 순환 외래키 경고가 찍히는데, 위 `session_replication_role = replica` 가 그 때문이다.
4. Storage: `supabase storage cp -r storage/<버킷> ss:///<버킷> --experimental --linked`(새 프로젝트에 link 한 폴더에서).
5. 크론: `cron-jobs.json` 의 `command` 를 보고 다시 건다(Vault 의 값은 새 프로젝트에서 다시 넣어야 한다 — 백업의 Vault 는 그 프로젝트의 키로만 풀린다).
   ⚠️ 2026-10-12 이전 백업의 `cron-jobs.json` 에는 관리자 암호가 평문으로 있다(아침 알림 넷 · 주일 말씀 · 주간 리포트 작업의 명령) — 7z 안이어도 그 파일을 비밀로 다룬다 · 그 명령을 그대로 다시 걸지 않는다.
   이 여섯은 Vault 키(`edu_remind_service_key`)를 먼저 넣고 `supabase/push_report_cron.sql` 사본을 `v_create := true` · `v_apply := true` 로 돌려 건다.
6. `manifest.txt` 의 행 수와 견준다.

## 함정(만들며 겪은 것)
- 윈도 pg_dump 는 CLI 스크립트의 줄인 옵션 `--quote-all-identifier` 를 못 알아듣는다 → 스크립트가 `…identifiers` 로 바꿔 돌린다.
- `supabase storage cp` 의 받을 곳을 `C:\…` 절대 경로로 주면 「Unsupported operation」 — 상대 경로 + `--workdir`.
- 파이썬에서 `supabase` 는 이름만으로 못 부른다(`supabase.CMD`) — `shutil.which` 로 전체 경로.
- pg_dump 의 한국어 메시지는 CP949 로 나와 깨진다 → `LC_ALL=C`.

## 자동으로 받기 — 작업 스케줄러 `gocheok-weekly-backup` (2026-10-12 · 2026-11-30 고침)
- 작업이 `C:\Users\sewki\.gocheok-backup\run-backup.cmd`(저장소 밖 · PATH 에 fnm 노드·Git bash 를 넣는다)를 부르고, 그것이 `backup-db.py --prod --weekly` 를 돌린다. 기록은 같은 폴더의 `backup-log.txt`.
- **날마다 12:00** · `--weekly` 는 **이번 주(금요일 0시부터) 백업이 이미 있으면 바로 끝난다** — 그래서 실제로 받는 날은 금요일이고, 금요일에 실패하면 다음 날 다시 받는다. 손으로 받은 백업(예: 월요일)은 그 주 금요일 몫으로 치지 않는다.
- ⚠️ 2026-10-12~11-27 은 **매주 금 12:00 한 번**이었고 **7번 중 4번 실패**했다(10/23 · 11/06 · 11/13 · 11/27) — 모두 CLI 의 첫 인터넷 요청 「Initialising login role...」(임시 로그인 역할 만들기)에서. 세 번은 바로 실패, 10/23 은 한 시간 멈춰 스케줄러 시간 제한(1시간)에 끊겼다(그래서 `.tmp-…-10-23-1200` 에 roles.sql 만 남았다).
  실패가 Modern Standby(대기)에서 막 깬 때·대기 중에 몰렸지만 11/27 은 깨어 있었다 — **원인을 못 박지 못했다**. 그때 스크립트가 CLI 의 stdout 을 버리고 stderr 끝만 남겨 CLI 가 한 말이 없었다.
  → 덤프 스크립트 받기에 **시간 제한 120초 + 세 번까지 다시(30초 · 120초 쉬고)** · 끝내 실패하면 세 번의 stderr·stdout 을 남긴다(임시 비밀번호가 든 출력은 버린다 — `_secret_free`). 다음에 실패하면 `backup-log.txt` 에 진짜 까닭이 찍힌다.
- ⚠️ 시간 제한은 프로세스 나무째 끊는다(`taskkill /T`) — 윈도의 supabase 는 `supabase.cmd → node → supabase.exe` 세 겹이라 `subprocess.run(timeout=)` 은 맨 위만 죽이고 파이프를 기다리다 그대로 멈춘다.
- ⚠️ 전에는 cmd 가 마지막 `echo` 의 0 을 돌려줘 **실패해도 스케줄러에 「성공(0)」** 으로 찍혔다 — 이제 파이썬 끝 코드를 그대로 돌려준다(작업 스케줄러 「마지막 실행 결과」 0x1). 그래도 누구에게 알리지는 않는다 — 이 PC 밖의 감시(매일 점검)는 이 PC 의 파일을 못 본다.
- 출력을 `| tail` 같은 파이프로 받으면 윈도 콘솔 글자(cp949)가 「✓」를 못 찍어 멈췄다 → `main()` 머리에서 utf-8 로 바꾼다(2026-11-30 교인명부 #3 직전 손 백업에서 겪음).
- 시험: `python tests/backup-db.test.py`(준비물 없음 — 다시 하기 · 비밀번호 거르기 · --weekly 의 주 셈).

## CLAUDE.md 에서 옮김 (2026-12-16)

- 백업(`tools/backup-db.py --prod` · 운영 DB + Storage 유일본 → 7-Zip AES-256 · **저장소 밖** `C:\Projects\백업` · 자동 백업은 7일·통째 복원·Storage 없음 · **작업 스케줄러 `gocheok-weekly-backup` 날마다 12:00 · `--weekly` 라 금요일에 받고 실패하면 다음 날(2026-11-30)**)
