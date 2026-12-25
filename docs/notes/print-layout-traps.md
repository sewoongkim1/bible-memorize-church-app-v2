# 인쇄물(HTML → 크롬 → PDF) — 조용히 틀어지는 자리

> **언제 읽나:** 인쇄물을 만들거나 고칠 때 — 소책자(`자료/booklet/`) · 포스터·주보(`자료/marketing/`) · 양식(`tools/*-gen.py`) · 필사노트(`bible-note/`).
> 자동 메모리 `print-layout-traps`(2026-09-09)를 옮겨 왔다(2026-12-25). 코드 주석의 「메모 print-layout-traps」(`tools/ministry-dept-intro-form-gen.py` · `자료/booklet/generate_thanks.py` · `자료/marketing/install-poster/poster.py`)가 이 문서다.
> 사고가 난 자리의 자세한 기록은 `docs/superpowers/specs/2026-09-09-classics-booklet-design.md`(68 · 71 · 134 · 193~209 · 251 · 269~282줄).

이 저장소의 인쇄물(소책자·핸드북)은 HTML → 크롬 헤드리스 → PDF 로 만든다. 2026-09-09 에 한 소책자에서만 **여섯 가지가 조용히 틀어졌다.** 전부 화면에서는 티가 안 나고 뽑아 봐야 보이는 종류다.
이 함정들은 오류를 내지 않는다. 그냥 잘못 나온다 — 그래서 「만들었다」와 「맞게 만들었다」 사이에 반드시 재는 단계가 있어야 한다.

## 여섯 자리
- **서체 cmap 에 있다고 그려지는 게 아니다.** 빙그레체의 `❖`(U+2756)는 cmap 에 등록돼 있는데 **윤곽이 빈 글리프**라 아무것도 안 그려졌다(`✚`도). 장식 글자는 `fontTools.pens.boundsPen` 으로 **윤곽까지** 볼 것. 반대로 cmap 에 없으면 조용히 다른 서체로 대체된다.
- **서체 name 레코드(id1·id4)가 비면 크롬이 Type3 로 박는다.** 프리플라이트에서 경고로 잡는 인쇄소가 있다. `get_fonts()` 가 **Type0** 를 내놓는지 확인할 것.
- **`text-align:justify` + `word-break:keep-all`** = 한글 낱말 사이가 크게 벌어진다. 쓰지 말 것.
- **`justify-content:center` 안의 `margin-top:auto`** — auto 마진이 남는 공간을 통째로 먹어 글이 위로 쏠린다. 아래에 붙일 것은 `position:absolute; bottom:` 으로.
- **`@font-face` 의 `font-family` 에는 CSS 변수를 못 쓴다** — 서체가 등록조차 안 된 채 조용히 대체 서체가 된다.
- **`repeating-linear-gradient` 로 괘선을 그리지 말 것** — 크롬이 PDF 로 구울 때 래스터로 바꿔 간격·굵기가 뭉개진다. 낱개 `<div>` + `flex:0 0 <높이>` 로 둘 것(`height` 만 주면 flex 가 누른다).

## 재는 법
그때(2026-09-09) 쓴 스크립트는 스크래치패드에 짰고 저장소에 없다 — 다시 필요하면 다시 짠다. 본뜰 것: 쪽수 · `get_fonts()` · 쪽마다 첫 줄은 `tools/ministry-tester-guide-gen.py` 끝, 4의 배수 경고는 `자료/booklet/generate_thanks.py`, 넘침 재기는 `자료/booklet/generate_classics.py` 의 `measure()`(`--fit`).
PyMuPDF 로 완성 PDF 를 열어 ① 쪽수·4의 배수 ② 중철 순서를 **꼬리말 숫자를 읽어** 대조 ③ `get_fonts()` 타입 ④ 원고 문자열이 해당 쪽에 실제로 있는지 ⑤ 글자 블록이 쪽 밖으로 나갔는지. PyMuPDF 없이 크롬이 구운 PDF 의 쪽수를 셀 때는 `/Type\s*/Page(?![s\w])` 가 걸리는 수를 센다(`bible-note/booklet.py` 의 `pdf_sides()` 가 이렇게 센다) — `(?!…)` 없이 세면 `/Type /Pages` 마디 수만큼 더 나온다. `/Type /Pages … /Count N` 으로 읽으려면 **가장 큰 N** 을 읽는다 — 크롬은 8쪽이 넘으면 쪽을 8개씩 묶은 마디를 여럿 쓰고 뿌리를 맨 뒤에 둔다(44쪽 = 8·8·8·8·8·4·44). 처음 만나는 값은 8 이라 78쪽짜리도 「4의 배수」로 보인다(2026-12-25 크롬 PDF 325개로 잼). 크롬이 굽지 않은 PDF 가운데 객체를 묶어 쓴 것(`/ObjStm`)은 둘 다 0 이 나올 수 있다(2026-12-25 재 봄: ALPDF 로 합친 여섯은 둘 다 0 · 파워포인트가 낸 것은 바로 세졌다) — 0 이면 PyMuPDF 로 센다.
**글자 크기는 크롬 `--dump-dom` + `document.fonts.ready` 로 넘침을 재서 정한다**(어림으로 정하면 넘친 글자가 경고 없이 잘린다). 본보기는 `자료/booklet/generate_classics.py` 의 `measure()` — `--virtual-time-budget` 을 함께 주고 결과를 `<title>` 에 적어 읽는다.

⚠️ **중철 순서만은 PDF 로 다 못 본다** — 프린터의 양면 넘김 방향을 알 수 없으니 **첫 부는 접어 봐야 한다.**

## PDF 로 구울 때
메모리 `pilsa-booklet-plan`(2026-08-30 암송 필사 소책자)과 `headless-chrome-viewport`(2026-08-21)에서 옮겼다(2026-12-25 — 옮기며 다시 해 보지는 않았다).

- ⚠️ **`--print-to-pdf` 는 대상 PDF 가 뷰어에 열려 있으면 조용히 실패한다** — 종료 코드 0 · 메시지 없음 · 옛 파일 그대로(2026-08-21 사탕카드 재단선 작업에서 9종 중 4종이 이렇게 밀렸다). **바이트 수가 그대로면 안 바뀐 것이다** → 임시 이름으로 뽑아 `mv -f` 로 갈아 끼우면 실패가 드러난다(`Device or resource busy`).
- ⚠️ **인라인 SVG 의 `radialGradient`/`linearGradient`** — 가정용 판 뒤표지 램프의 `fill="url(#glow)"` 때문에 헤드리스 엣지 `--print-to-pdf` 가 **exit 0 으로 끝나는데 PDF 가 안 생겼다**(오류 글 없음). 그때는 `fill="#f6c945" opacity=".28"`(그라디언트 없는 반투명 채움)로 바꿔 구웠다. ⚠️ **그 고침은 생성기에 없다** — `자료/booklet/generate_print.py` 에는 지금도 `fill="url(#glow)"` 와 `<radialGradient id="glow">` 가 있다(2026-12-25 확인). 가정용 판을 다시 구울 때 PDF 가 안 나오면 여기부터 본다.
- **헤드리스 크롬·엣지는 파이썬 `subprocess` 로 부른다**(`자료/booklet/generate_blessing.py` 의 `to_pdf` 꼴 — 한글 경로는 파이썬이 넘긴다). PowerShell `Start-Process -Wait` 는 78쪽짜리에서 파일이 쓰였는데도 직후 확인이 「없음」으로 나온 적이 있다 — 몇 초 뒤 다시 본다. ⚠️ `to_pdf` 는 파일이 있기만 하면 성공으로 본다 — 옛 PDF 가 열려 있어도 「→ …pdf」가 찍히고, PDF 가 안 생기면 말없이 넘어간다. 구운 뒤 바이트 수·고친 시각을 본다.
- 암송 필사 소책자(`자료/booklet/generate.py` · `generate_print.py`)에는 `--pdf` 가 없다 — `booklet.html` · `booklet_print.html` 만 쓰고 PDF 는 따로 굽는다. 내용 범위는 2026-08-11 에 정했다 — `sermons.json` 의 `dailyMeditations` · `conclusion` · `keyVerse` · `tags` · `audioScript` 는 싣지 않는다(생성기 둘 다 읽지 않는다).
- **판이 한 면에 들어가는지 재는 법** — CSS 의 `mm` 는 창 너비에 맞춰 늘어나지 않는다(`1mm = 3.7795px` 고정 · A4 는 늘 **794×1123px**). `.page` 의 `height:297mm` 를 `height:auto` 로 바꿔 한 면만 그린 뒤 마지막 어두운 픽셀 행 + 아래 여백을 A4 와 견준다. `--window-size=760` 으로 찍고 「760px = 210mm」로 환산하면 종이 끝을 1075px 로 잘못 본다(2026-08-21 사용설명서 A4 — 멀쩡한 판을 조였다가 다시 풀었다).
