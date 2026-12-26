---
name: reflect-sermon
description: 유튜브 설교 영상 URL을 받아 말씀 아카이브(gocheok-sermons)에 반영하고, 필요하면 이번 주 암송구절 연상 그림까지 만든다. "설교 반영해줘", "이 설교 넣어줘", "설교 URL ...", "이번주 암송말씀 그림 넣어줘" 같은 요청에 사용.
---

# 설교 URL 반영

> **2026-09-30 부터 담당자는 관리자 화면(설교·찬양 관리 — `admin-stats.html?only=sermon`)으로 올린다.**
> 이 스킬·절차는 친구 PC 방식(급할 때)이다. ⚠️ 담당자가 같은 설교를 올리는 중이면 동시에 돌리지 말 것(rebase 충돌).
> **담당자가 올린 설교가 멈췄다는 제보면** `sermon_jobs` 표와 gocheok-sermons 「설교 올리기 (관리자 화면)」(`sermon-job.yml`) 실행 기록부터 본다 —
> `docs/notes/sermon-staff-upload.md`.

유튜브 설교 링크 하나를 받으면, 전체 절차는 **반드시**
`c:\Projects\gocheok-sermons\docs\설교-url-반영-절차.md` 를 열어 그 순서대로 따른다.
그 문서가 원본이고, 아래는 이 스킬이 매칭돼야 할 트리거와 절대 잊으면 안 되는
세 가지만 남긴 요약이다 — 자세한 명령어·검증 방법은 반드시 원본 문서에서 본다.

⚠️ 원본 문서의 `node scripts/add-local.mjs` 는 **운영 적재와 gocheok-sermons 의 커밋·푸시까지** 한 번에 한다 — 친구가 URL 을 준 그 설교 하나에만 돌린다(2026-12-26 친구 결정 — `/이름` 차례가 아니라 `docs/notes/dev-deploy.md` 의 「넷에도 셋에도 들지 않는 운영 쓰기」다: 친구가 그 설교를 짚어 시킨 뒤에만). 원본 문서 끝의 「`tools/bump.py` → 커밋·푸시」(이 저장소 쪽)는 따르지 않는다 — 이 저장소 main 푸시는 `/release`(아래).

## 언제 이 스킬인가

- "설교 [URL] 반영해줘" / "이 설교 넣어줘" / "설교 아카이브에도 반영"
- "이번주 암송말씀 그림 넣어줘" (그림만 요청해도, 먼저 그 구절 설교가
  아카이브에 반영돼 있는지 0단계 확인부터 한다 — 그림과 설교는 같은 구절을 다룬다)

## 잊으면 안 되는 세 가지 (원본 문서 0·2·6장)

1. **순서**: `verses.sermon_url`이 먼저 채워져 있어야 설교 쪽 매칭(`4-link.mjs`)이
   그 구절 번호로 연결된다. 반대 순서면 매칭이 비어서 나온다.
   ⚠️ 비어 있으면 `saveVerse` 를 API 로 불러 채우지 않는다 — 한 줄을 통째로 upsert 해 안 보낸 칸(본문 · 영어 · 힌트)이
   지워진다. 한 칸 `update verses set sermon_url=… where no=N and sermon_url is null` 을 준비해 `/sql-migrate` 를 부탁한다.
2. **`yt-dlp` 없으면 조용히 "완료"만 찍고 실제로는 빈 항목**이 들어간다.
   `node scripts/add-local.mjs`를 돌린 뒤 로그에서 반드시
   `✓ 자막 <id>` / `✓ <id> (1/1) <제목>` / DB 적재 편수가 **+1** 됐는지 세 줄을 확인한다.
3. **저장소가 이 컴퓨터에 없을 수 있다** — `gh repo clone sewoongkim1/gocheok-sermons`로
   받고, `.env`(ANTHROPIC_API_KEY·AZURE_SPEECH_KEY·AZURE_SPEECH_REGION·SERMON_ADMIN,
   `bible-memorize-church-app-v2/.env`와 동일 값)를 만든 뒤 진행한다.

## 말씀 연상 그림까지 요청받았다면

> **2026-09-30 부터 담당자는 관리자 화면 ③ 연상 그림**(Gemini)으로 만든다 — `docs/notes/verse-image-staff.md`.
> 아래는 옛 파일 방식이다. DB 그림이 옛 파일보다 앞서므로, 담당자가 ③ 에서 만든 구절이면 옛 방식으로 덧대지 않는다.

`img/verse/암송말씀_그림_만들기.md`(이 저장소 안)를 열어 그 순서(심상 문장 →
Higgsfield 생성 → 사람 눈 검수 → `tools/verse-img.py` → `app.js` 등록 →
커밋)로 따르고, 화면 배포(bump · 푸시)는 친구에게 `/release` 를 부탁한다.
