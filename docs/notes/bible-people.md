# 🧑‍🤝‍🧑 성경 인물 찾기 (2026-12-22)

> **언제 읽나:** `js/bible-people.js` · `files/bible-people.json` · `tools/people-data-gen.py` · 문 `PEOPLE_LIVE` 를 손댈 때.

## 한 줄
이름을 쓰면 인물 500분의 가족(아버지·어머니·배우자·자녀·형제)과 성경에 나오는 곳(장절)을 보여 준다. 서버·DB 를 안 부른다 — 자료는 정적 파일 한 개(186KB).

## 문
코드 상수 `PEOPLE_LIVE`(app.js · 지금 `false`) 또는 🧪 시험 참여자(`ministryTesterCached`) · 미리보기 `?people=1`. 첫 화면 「함께」 맨 끝 단추 `#open-people`.
**여는 날:** `PEOPLE_LIVE = true` → `python tools/bump.py` → 푸시. 서버 문은 없다(새로 모으는 정보 · 읽는 서버가 없음). 열 때 `FEAT_SINCE` 에 날짜를 적는다.

## 자료
- 원본 Theographic(**CC BY-SA 4.0**) people.json · verses.json — 저장소에 넣지 않는다(37MB). `python tools/people-data-gen.py --people … --verses …` 로 다시 만든다.
- 한글 이름표 `자료/성경인물/한글이름표_500.csv`(개역개정 이름 · 손으로 고침). 별칭은 생성기 `ALIAS` 에.
- ⚠️ **개역개정 본문을 넣지 않는다**(구절 번호만). 장절은 영어 KJV 기준이라 개역개정과 한두 절 다를 수 있다 — 화면 아래에 적어 두었다.
- ⚠️ **출처 문구(CC BY-SA)를 지우지 말 것** — 라이선스 조건이다. 고친 자료 파일도 같은 조건으로 공개된다.
- 생몰년은 일부러 뺐다(원본이 한 학자의 연대표를 따른다 — 논쟁이 있는 값).
- 같은 한글 이름의 다른 사람(요한·야고보·마리아·바로·요셉)은 id 로 가른다. 목록 둘째 줄에 영어 이름 · 아버지를 보인다.

## 남은 것
- 구절을 눌러 본문 보기(개역개정은 DB 에 없다) · 소개글(영어뿐 — 한글은 검수 필요) · 열람 기록(`feature_log` 값 늘리면 SQL 머리 표도) · 500명 밖 인물.
