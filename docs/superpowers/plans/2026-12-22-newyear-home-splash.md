# 새해 홈(앱 아이콘 격자) · 새 스플래시 두 판 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 첫 화면의 「묶음별 한 줄 메뉴」를 둥근 아이콘 4열 격자(+ 묶음 칩 · 큰 말씀 히어로)로 바꾸고, 새해 스플래시 두 판(② 빛 · ③ 크림)을 더한다. 둘 다 한 줄 스위치로 되돌릴 수 있다.

**Architecture:** 새로 그리지 않는다 — `applyHomeA()` 가 이미 단추를 `.ha-groups > .ha-group > .ha-card > button.ha-row`(아이콘 `.ha-ic` · 이름 `.ha-label` · 배지 `.ha-sub`)로 옮겨 담으므로, `HOME_GRID` 가 켜지면 `.home-a` 에 `ha-grid` 클래스를 달고 **CSS 로 같은 DOM 을 4열 격자로 보이게** 하며, 짧은 이름 표(`HA_SHORT`)와 묶음 칩(화면에서만 거름)만 JS 로 더한다. 스플래시는 `index.html` 인라인 스크립트가 `#splash` 에 판 클래스(`ny-a`/`ny-b`)와 새해 문구를 칠한다(app.js 보다 먼저 떠야 하므로).

**Tech Stack:** Vanilla JS · CSS · `node --test`(vm 으로 app.js 조각 읽기) · 서버·SQL 변경 없음.

## Global Constraints

- 서버(Edge Function) · SQL · 개인정보 방침 변경 없음. 새 글자색은 `.dark` 짝을 같이 둔다.
- ⚠️ 구절 띠 `.test-ref-sticky` 에는 아무것도 넣지 않는다(아이폰 앱이 읽는다). 스플래시의 `__splashStart` · `SPLASH_MIN_MS` · `.splash-ver` · `#splash-logo` · `.splash-denom` 은 남긴다.
- 메뉴 id · 문(게이트) · NEW 배지 · 「새글 N」 배지 · 닫힌 단추 줄째 빠짐은 건드리지 않는다(`HA_NEWS` · `HA_GROUPS` 가 원천).
- 롤백: `HOME_GRID = false` · `NEWYEAR_ON = false` 한 줄씩. 미리보기: `?home=grid` · `?splash=a|b|off`(이 기기만 · localStorage).
- 2027 표어 · 말씀은 **임시 문구**(`NEWYEAR_COPY`) — 친구가 알려 주면 상수만 바꾼다.
- 커밋은 경로를 명시(`git add -A` 금지) · 한 응답에 Edit 와 커밋을 같이 보내지 않는다 · 푸시 전 `python tools/bump.py` 한 번 + `python tools/preflight.py`. 줄바꿈은 기존 파일 그대로(CRLF 면 CRLF) — 커밋 뒤 `git show --stat` 이 작은지 본다.

---

## 구역 1 — 홈 격자

### Task 1: 스위치 · 짧은 이름 표 · 칩 (JS)

**Files:**
- Modify: `app.js` (`HOME_LAYOUT` 근처 상수 · `HA_ROW_ICON` 아래 `HA_SHORT` · `applyHomeA` 끝)
- Test: `tests/home-grid.test.cjs` (새로)

**Interfaces:**
- Produces: `const HOME_GRID = true;` · `function homeGridOn()` · `const HA_SHORT = { id: "짧은이름" }` · `function haApplyGrid(card)`(`applyHomeA` 안에서 부른다) · 칩 단추 `button.ha-chip[data-chip="all"|묶음번호]`.

- [ ] **Step 1: 실패하는 시험을 쓴다** — `tests/home-grid.test.cjs`

```js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const APP = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8').replace(/\r\n/g, '\n');
const slice = (a, b) => { const i = APP.indexOf(a), j = APP.indexOf(b, i + a.length); assert.ok(i >= 0 && j > i, a + ' 를 못 찾았다'); return APP.slice(i, j); };

test('HOME_GRID 스위치가 있고 기본은 켜짐', () => {
  assert.match(APP, /^const HOME_GRID = true;/m);
  assert.match(APP, /function homeGridOn\(\)/);
});
test('HA_SHORT — 모든 묶음 단추 id 에 짧은 이름(2~6자)이 있다', () => {
  const m = /const HA_SHORT = \{([\s\S]*?)\};/.exec(APP); assert.ok(m, 'HA_SHORT 를 못 찾았다');
  const short = Object.fromEntries([...m[1].matchAll(/"([^"]+)":\s*"([^"]+)"/g)].map((x) => [x[1], x[2]]));
  const ids = [...slice('const HA_NEWS = [', '];').matchAll(/"(open-[^"]+)"/g), ...slice('const HA_GROUPS = [', '\n];').matchAll(/"(open-[^"]+)"/g)].map((x) => x[1]);
  assert.ok(ids.length >= 20, '단추 id 를 못 읽었다');
  for (const id of new Set(ids)) { assert.ok(short[id], id + ' 의 짧은 이름이 없다'); assert.ok([...short[id]].length >= 2 && [...short[id]].length <= 6, id + ' 이름 길이'); }
});
test('haApplyGrid — 칩 · 격자 클래스 · 전체 이름은 aria-label 로 보존', () => {
  const f = slice('function haApplyGrid(card) {', '\n}\n');
  assert.match(f, /classList\.add\("ha-grid"\)/);
  assert.match(f, /ha-chip/);
  assert.match(f, /setAttribute\("aria-label"/);
  assert.match(APP, /if \(homeGridOn\(\)\) haApplyGrid\(card\);/);
});
```

- [ ] **Step 2: 돌려서 실패를 본다** — `node --test tests/home-grid.test.cjs` → FAIL (HOME_GRID 없음)

- [ ] **Step 3: 구현** — `app.js`

`const HOME_LAYOUT = "a";` 바로 아래:

```js
// 새해 첫 화면 — 앱 아이콘 격자(2026-12-22 친구 「최신 트렌드로」 · 시안 B). 끄면 지금의 한 줄 메뉴. 미리보기 ?home=grid (이 기기만 · HOME_GRID_KEY)
const HOME_GRID = true;
const HOME_GRID_KEY = "home-grid:v1";
function homeGridOn() {
  try { const v = localStorage.getItem(HOME_GRID_KEY); if (v === "0") return false; if (v === "1") return true; } catch (e) {}
  return HOME_GRID;
}
```

`readHomePreviewParam()` 맨 앞에 `?home=grid` / `?home=list` 를 받는 줄을 더한다(기존 `a|b|old|off|0` 검사 앞):

```js
    const g = url.searchParams.get("home");
    if (g === "grid" || g === "list") { localStorage.setItem(HOME_GRID_KEY, g === "grid" ? "1" : "0"); url.searchParams.delete("home"); history.replaceState(null, "", url.pathname + url.search + url.hash); return; }
```

(⚠️ 이 줄은 `const h = …` 선언 뒤 · `if (h !== "a" …) return;` 앞에 둔다.)

`HA_ROW_ICON` 객체 아래:

```js
// 격자 칸 이름(2026-12-22) — 칸이 좁아 2~6자. 전체 이름은 aria-label · title 에 그대로 둔다.
const HA_SHORT = {
  "open-pray-topics": "기도노트", "open-offering-consent": "헌금동의서", "open-oc-view": "동의 현황",
  "open-ministry": "사역신청", "open-ministry-view": "사역현황", "open-board": "나눔",
  "open-cards": "말씀카드", "open-sermon-chat": "내게 주신 말씀", "open-meditation": "매일 묵상",
  "open-event-list": "참여 현황", "open-album": "말씀 앨범", "open-ranking": "순위",
  "open-ministry-history": "사역 이력", "open-edu": "교육신청", "open-duty": "봉사 당번",
  "open-prayer": "축복기도", "open-pilsa": "필사 노트", "open-relay": "릴레이",
  "open-psalm": "쉴만한 물가", "open-passages": "거하는 말씀", "open-navi": "주제별 암송", "open-quiz": "퀴즈",
  "open-praise": "찬양", "open-sermon-archive": "설교", "open-youtube": "유튜브"
};
function haApplyGrid(card) {
  const root = card.closest(".summary-screen") || card;
  root.classList.add("ha-grid");
  card.querySelectorAll(".ha-row").forEach((b) => {
    const lab = b.querySelector(".ha-label"); if (!lab) return;
    const full = lab.textContent.trim();
    b.setAttribute("aria-label", full); b.title = full;
    if (HA_SHORT[b.id]) lab.textContent = HA_SHORT[b.id];
  });
  const groups = Array.from(card.querySelectorAll(".ha-group")); if (groups.length < 2) return;
  const bar = document.createElement("div"); bar.className = "ha-chips";
  const mk = (key, text) => `<button type="button" class="ha-chip${key === "all" ? " on" : ""}" data-chip="${key}">${text}</button>`;
  bar.innerHTML = mk("all", "전체") + groups.map((g, i) => mk(String(i), g.querySelector(".ha-group-title span").textContent)).join("");
  bar.addEventListener("click", (e) => {
    const c = e.target.closest(".ha-chip"); if (!c) return;
    bar.querySelectorAll(".ha-chip").forEach((x) => x.classList.toggle("on", x === c));
    const k = c.dataset.chip;
    groups.forEach((g, i) => { g.hidden = !(k === "all" || String(i) === k); });
  });
  card.querySelector(".ha-zone").insertBefore(bar, card.querySelector(".ha-groups"));
}
```

`applyHomeA()` 안, `if (HOME_LAYOUT === "a") return;` 바로 위에:

```js
  if (homeGridOn()) haApplyGrid(card);
```

- [ ] **Step 4: 시험 통과** — `node --test tests/home-grid.test.cjs tests/home-groups.test.cjs` → PASS
- [ ] **Step 5: 커밋** — `git add -- app.js tests/home-grid.test.cjs && git diff --cached --stat && git commit -m "feat(home): 새해 첫 화면 격자 — 스위치 · 짧은 이름 · 묶음 칩"`

### Task 2: 격자 CSS (밝은 · 어두운)

**Files:**
- Modify: `style.css` (파일 끝 `.home-a .ha-…` 블록 아래에 더한다)

**Interfaces:**
- Consumes: Task 1 의 `.home-a.ha-grid`(= `.summary-screen.home-a.ha-grid`) · `.ha-chips` · `.ha-chip.on` · `.ha-card > button.ha-row` · `.ha-ic` · `.ha-label` · `.ha-sub` · `.ha-trail`.

- [ ] **Step 1: CSS 를 더한다** (색은 기존 `.ha-*` 의 값을 따른다; 모든 글자색에 `.dark` 짝)

```css
/* 새해 첫 화면 격자(2026-12-22 · HOME_GRID) — 같은 DOM 을 4열 아이콘 칸으로. 끄면 이 블록은 안 걸린다(.ha-grid 클래스가 없다). */
.home-a.ha-grid .ha-chips { display: flex; gap: 6px; overflow-x: auto; padding: 2px 2px 10px; scrollbar-width: none; }
.home-a.ha-grid .ha-chips::-webkit-scrollbar { display: none; }
.home-a.ha-grid .ha-chip { flex: none; border: 0; border-radius: 999px; padding: 7px 13px; background: #fff; color: #1a3a6b; font: inherit; font-size: .85rem; font-weight: 700; box-shadow: 0 1px 4px rgba(26,58,107,.14); cursor: pointer; }
.home-a.ha-grid .ha-chip.on { background: #1a3a6b; color: #fff; }
.home-a.ha-grid .ha-card { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px 6px; padding: 14px 8px; background: #fff; border: 1px solid #e5dfd4; border-radius: 18px; overflow: visible; }
.home-a.ha-grid .ha-card > button.ha-row { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; gap: 6px; padding: 0; border: 0; background: transparent; text-align: center; min-height: 0; }
.home-a.ha-grid .ha-card > button.ha-row:hover { background: transparent; }
.home-a.ha-grid .ha-ic { width: 52px; height: 52px; border-radius: 16px; box-shadow: 0 3px 8px rgba(26,58,107,.16); }
.home-a.ha-grid .ha-main { display: block; width: 100%; }
.home-a.ha-grid .ha-label { display: block; font-size: .74rem; font-weight: 700; line-height: 1.25; word-break: keep-all; overflow-wrap: anywhere; }
.home-a.ha-grid .ha-trail { display: none; }
.home-a.ha-grid .ha-sub { position: absolute; top: -4px; right: 6px; display: flex; gap: 2px; }
.home-a.ha-grid .ha-group-title { padding-left: 4px; }
@media (max-width: 340px) { .home-a.ha-grid .ha-card { grid-template-columns: repeat(3, 1fr); } }
.dark .home-a.ha-grid .ha-chip { background: #212938; color: #f1eee7; box-shadow: none; }
.dark .home-a.ha-grid .ha-chip.on { background: #c8a84b; color: #0d1b3e; }
.dark .home-a.ha-grid .ha-card { background: #212938; border-color: #313a4a; }
.dark .home-a.ha-grid .ha-card > button.ha-row { color: #f1eee7; background: transparent; }
```

- [ ] **Step 2: 눈으로 확인**(스킬 `screen-check` · 8000 아닌 포트 · 「개발 DB」 띠) — 기본/어두운/큰 글씨 · 320px 폭에서 이름이 칸을 안 넘는지 · 배지가 아이콘 모서리에 걸리는지 · 닫힌 문 단추 줄째 빠짐.
- [ ] **Step 3: 시험 + 커밋** — `node --test tests/*.test.cjs`(실패 2개 member-merge · member-profile 은 전부터) → `git add -- style.css && git commit -m "feat(home): 새해 첫 화면 격자 CSS"`

### Task 3: 이번 주 말씀 히어로 키우기

**Files:** Modify: `style.css`(같은 블록 아래) — JS 변경 없음(`haTop` 가 이미 말씀 카드를 만든다).

- [ ] **Step 1:** `.home-a.ha-grid` 아래 말씀 카드 클래스(`haTop` 가 쓰는 `.weekly-text` · `.ha-wref` · 말씀 카드 래퍼)를 `grep -n "ha-wref\|weekly" style.css` 로 찾아, 격자일 때만 남색 그라데이션 바탕 · 흰 글씨 · 큰 글자로 덮는다(어두운 모드 짝 포함). 구절 띠 `.test-ref-sticky` 는 건드리지 않는다.
- [ ] **Step 2:** 눈으로 확인 → 커밋 `feat(home): 격자일 때 이번 주 말씀 히어로`.

---

## 구역 2 — 스플래시 두 판

### Task 4: 새해 문구 상수 · 판 고르기 (index.html)

**Files:**
- Modify: `index.html`(`#splash` 마크업 + 인라인 스크립트)
- Test: `tests/splash-newyear.test.cjs`(새로)

**Interfaces:**
- Produces: `window.NEWYEAR_COPY = { on, until, motto, verse, ref }` · `#splash.ny-a | .ny-b` · `.ny-year` · `.ny-motto` · `.ny-verse` 요소.

- [ ] **Step 1: 실패하는 시험** — index.html 의 splash 인라인 스크립트를 `vm.runInNewContext` 로 돌려 (a) `until` 이 지나면 `ny-*` 클래스가 안 붙는다 (b) `?splash=b` 면 `ny-b` + 기억 (c) 기본은 `ny-a` (d) `on:false` 면 안 붙는다를 검사한다(가짜 `document`/`location`/`localStorage` 로).

- [ ] **Step 2: 구현** — `index.html` `#splash` 안에 `<div class="ny-year" hidden>2027</div>` · `<div class="ny-motto" hidden></div>` · `<div class="ny-verse" hidden></div>` 를 `splash-title` 위에 더하고, 스플래시 인라인 스크립트(맨 위, `window.__splashStart` 앞)에:

```js
window.NEWYEAR_COPY = { on: true, until: "2027-02-28", motto: "임시 표어 — 2027 표어", verse: "임시 말씀 — 2027 말씀", ref: "" };   // ⚠️ 친구가 표어·말씀을 알려 주면 이 줄만 바꾼다 · until 이 지나면 옛 스플래시로 자동 복귀
(function () {
  try {
    var c = window.NEWYEAR_COPY, s = document.getElementById("splash"); if (!c || !c.on || !s) return;
    var now = new Date(), ymd = now.getFullYear() + "-" + ("0" + (now.getMonth() + 1)).slice(-2) + "-" + ("0" + now.getDate()).slice(-2);
    if (ymd > c.until) return;
    var m = /[?&]splash=(a|b|off)\b/.exec(location.search), pick = "";
    if (m) { try { localStorage.setItem("splash-ny:v1", m[1]); } catch (e) {} pick = m[1]; }
    else { try { pick = localStorage.getItem("splash-ny:v1") || ""; } catch (e) {} }
    if (pick === "off") return;
    var v = pick === "b" ? "b" : "a";
    s.className = (s.className ? s.className + " " : "") + "ny-" + v;
    var set = function (sel, txt) { var el = s.querySelector(sel); if (el) { el.textContent = txt; el.hidden = !txt; } };
    set(".ny-year", "2027"); set(".ny-motto", c.motto); set(".ny-verse", c.verse + (c.ref ? " — " + c.ref : ""));
  } catch (e) {}
})();
```

(이 블록은 `#splash` 마크업 **뒤**의 스크립트 안에 둔다 — 요소가 있어야 칠한다.)

- [ ] **Step 3: 시험 통과 · 커밋** — `git add -- index.html tests/splash-newyear.test.cjs`.

### Task 5: 두 판 CSS

**Files:** Modify: `style.css`(스플래시 블록 아래)

- [ ] **Step 1:** 

```css
/* 새해 스플래시(2026-12-22) — #splash.ny-a(빛) · .ny-b(크림). 클래스가 없으면 옛 스플래시 그대로(until 이 지나면 안 붙는다). */
#splash.ny-a { background: linear-gradient(180deg,#0d1b3e 0%,#1a3a6b 58%,#7d6a2c 135%); }
#splash.ny-a::before { content:""; position:absolute; top:-60px; left:50%; width:340px; height:340px; margin-left:-170px; background:radial-gradient(circle,rgba(255,236,170,.5),transparent 65%); animation: nyGlow 3s ease-in-out infinite alternate; }
#splash.ny-a .splash-inner, #splash.ny-b .splash-inner { position: relative; }
.ny-year { font-family:"Nanum Myeongjo",serif; font-weight:800; font-size:3.2rem; letter-spacing:3px; color:#c8a84b; line-height:1; margin-bottom:14px; }
.ny-motto { font-family:"Nanum Myeongjo",serif; font-weight:800; font-size:1.15rem; color:#fff; margin-bottom:10px; }
.ny-verse { font-size:.92rem; color:rgba(255,255,255,.85); line-height:1.6; margin-bottom:18px; }
#splash.ny-b { background:#fdf8f0; }
#splash.ny-b .ny-year { font-size:4rem; }
#splash.ny-b .ny-motto, #splash.ny-b .splash-title { color:#1a3a6b; }
#splash.ny-b .ny-verse, #splash.ny-b .splash-sub { color:#4a5a78; }
#splash.ny-b .splash-ver { color:rgba(26,58,107,.5); }
#splash.ny-b #splash-logo { box-shadow:0 6px 18px rgba(26,58,107,.18); background:#fff; }
@keyframes nyGlow { from { opacity:.55; transform:scale(.95); } to { opacity:1; transform:scale(1.05); } }
@media (prefers-reduced-motion: reduce) { #splash.ny-a::before { animation:none; } }
```

(스플래시는 글자색이 고정이라 `.dark` 짝이 필요 없다 — 시스템 어두운 모드와 무관하게 판 색을 쓴다.)

- [ ] **Step 2: 눈으로 확인** — localhost `?splash=a` · `?splash=b` · `?splash=off` 로 세 가지 · 느린 통신(스플래시가 오래 뜰 때) · 아이폰 앱 껍데기 폭. 로고 · 교단 로고 · 판 번호가 가려지지 않는지.
- [ ] **Step 3: 커밋** `feat(splash): 새해 스플래시 두 판(빛 · 크림)`.

---

## 구역 3 — 올리기

### Task 6: 시험 · 문서 · 올리기

- [ ] **Step 1:** `node --test tests/*.test.cjs` · `python tools/preflight.py`(CLAUDE.md 18,000자 상한 확인).
- [ ] **Step 2:** `docs/notes/home-screen.md` 끝에 「2026-12-22 새해 격자 · 스플래시」 절(스위치 · 미리보기 · 롤백 · ⚠️ 구절 띠 · 임시 문구) · `docs/notes/design-refresh.md` 한 줄 · CLAUDE.md 지도 표의 「첫 화면」 줄에 한 마디(길이 주의) · 메모리 파일.
- [ ] **Step 3:** 스킬 `release` 차례 — `python tools/bump.py` → 경로 명시 커밋 → 푸시 → Actions → 판 표식 확인. 올리기 전에 친구 폰에서 `?home=grid` · `?splash=b` 로 먼저 보게 하고 싶으면 `HOME_GRID = false` · `NEWYEAR_COPY.on = false` 로 올린 뒤 미리보기 주소로만 연다(친구가 정함).
- [ ] **Step 4:** 친구에게 보고 — 100차례 넘은 에이전트 수 0 · 토큰 사용량.
