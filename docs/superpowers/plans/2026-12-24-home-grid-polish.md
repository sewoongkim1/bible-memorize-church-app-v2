# 새해 첫 화면 격자 다듬기 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 2027-01-01 에 열릴 첫 화면 격자를 「진한 색 아이콘 · 카드 걷기 · 작은 묶음 나란히」 모습으로 다듬고, 한 줄 스위치로 12/22 격자로 되돌릴 수 있게 한다.

**Architecture:** `haApplyGrid` 가 스위치 `HOME_GRID_STYLE === "solid"` 일 때만 `.ha-grid` 옆에 `.ha-solid` 를 붙이고, 묶음에 색 이름(`data-hue`)과 짝 표시(`.ha-half`)를 단다. 모습은 전부 `style.css` 의 새 덩이(`.home-a.ha-grid.ha-solid` 아래)가 정한다. 12/22 격자의 CSS · 묶음표(`HA_GROUPS` · `HA_NEWS`) · `applyHomeA` 는 한 글자도 고치지 않는다.

**Tech Stack:** Vanilla JS(`app.js` 단일 파일) · CSS(`style.css`) · `node --test`(꾸러미 없음 · `vm` 으로 함수만 잘라 돌린다) · `python tools/preflight.py`.

설계서: `docs/superpowers/specs/2026-12-24-home-grid-polish-design.md`

## Global Constraints

- 묶음표 줄(`HA_GROUPS` · `HA_NEWS` · `haGroupsFor`)의 글자를 바꾸지 않는다 — `tests/pt-front.test.cjs` · `tests/offering-consent-front.test.cjs` · `tests/home-groups.test.cjs` 가 줄을 글자 그대로 견준다. 색은 따로 표 `HA_HUE`(묶음 이름 → 색 이름)에 둔다.
- 새 CSS 규칙은 모두 `.home-a.ha-grid.ha-solid` 아래(어두운 모드는 `.dark .home-a.ha-grid.ha-solid`). 12/22 격자 덩이(`/* 새해 첫 화면 격자(` ~ `/* ── 새해 첫 화면 격자 끝 ── */`)는 고치지 않는다.
- `color-mix()` 를 쓰지 않는다(낡은 안드로이드 웹뷰 · iOS 16.1 이하가 모른다). 색은 설계서 표의 값 그대로.
- 색 이름은 넷뿐: `gold` · `navy` · `green` · `gray`. 배치: 새 소식 · 내 기록 = `gold` / 매일 기도-묵상 · 함께 = `navy` / 교회 생활 · 암송 과정 = `green` / 교회 사이트 = `gray`.
- 구절 띠(`.test-ref-sticky`) · `.weekly-title` 템플릿 · `haCompactTop` · 날짜 문 `HOME_GRID_FROM` · `guide/index.html` 의 상수는 건드리지 않는다.
- 여러 세션이 같은 폴더 · 같은 `main` 에서 일한다. 내 커밋은 남의 푸시에 실려 곧바로 배포될 수 있으니 **커밋마다 `python tools/preflight.py` 가 통과해야 한다.** `git add -A` 금지. 색인(index)에 남의 파일이 올라가 있으므로 커밋은 늘 `git commit --only -- <내 경로>` 로 하고, 커밋 뒤 `git show --stat HEAD` 로 내 파일만 들어갔는지 본다. `app.js` · `style.css` 에 내 것이 아닌 고침이 섞여 있으면(`git diff -- app.js style.css` 로 먼저 본다) 커밋하지 말고 멈춰서 알린다.
- Edit 와 커밋 명령을 한 응답에 함께 보내지 않는다(차례가 엇갈린다).
- 에이전트로 맡길 때: `app.js` · `style.css` 는 크다 — grep 으로 자리를 찾아 주변만 읽고 같은 파일을 되풀이해 읽지 않는다. 시험 · preflight 출력은 요약 줄만 받는다(`| tail -5`). localhost 서버 · push 는 한 번에 한 세션만.
- 기한: 2026-12-30 까지 친구 폰 확인이 끝나지 않으면 `HOME_GRID_STYLE = "card"` 로 돌려 올린다(Task 5).

## 고치는 파일

| 파일 | 하는 일 |
|---|---|
| `app.js` | 스위치 `HOME_GRID_STYLE` · 색 표 `HA_HUE` · 짝 판단 `haPairPlan` · `haPairGroups` · `haWatchPairs` · `haApplyGrid` 에 다섯 줄 |
| `style.css` | 새 덩이 「격자 다듬기」(12/22 격자 덩이 바로 뒤) |
| `tests/home-grid.test.cjs` | 가짜 화면(`runGrid`) 넓히기 · 새 시험 여섯 |
| `docs/notes/home-screen.md` · `docs/notes/README.md` | 기록 한 덩이 · 색인 한 줄 고침 |
| `guide/shots/home-grid.png` | 친구 확정 뒤 다시 찍기 |

---

### Task 1: 스위치 · 묶음 색 표 · `.ha-solid` 붙이기

**Files:**
- Modify: `app.js`(`const HOME_GRID_FROM` 줄 바로 아래 · `const HA_SHORT = {…};` 바로 아래 · `function haApplyGrid(card) {` 안)
- Test: `tests/home-grid.test.cjs`

**Interfaces:**
- Consumes: 지금 있는 `haApplyGrid(card)` · `HA_SHORT`
- Produces: `const HOME_GRID_STYLE = "solid"`(`"solid"` | `"card"`) · `const HA_HUE = { 묶음 이름: 색 이름 }` · `haApplyGrid` 안의 지역 변수 `solid`(Task 2 가 쓴다) · 묶음 `section.ha-group` 의 `data-hue` · 뿌리의 `.ha-solid`

- [ ] **Step 1: 가짜 화면을 넓히고 실패하는 시험을 쓴다**

`tests/home-grid.test.cjs` 의 `runGrid` 를 고친다. 함수 머리와 두 줄만 바뀐다.

```js
function runGrid(style = 'solid') {
```

`const groups = …` 줄을 다음으로 바꾼다(`dataset` 추가).

```js
  const groups = ['새 소식', '내 기록'].map((t) => ({ hidden: false, dataset: {}, querySelector() { return { textContent: t }; } }));
```

`const ctx = vm.createContext(…)` 줄을 다음으로 바꾼다(`HOME_GRID_STYLE` 추가).

```js
  const ctx = vm.createContext({ document: { createElement: () => bar }, HOME_GRID_STYLE: style });
```

파일 맨 끝에 덧붙인다.

```js

// ── 격자 다듬기(2026-12-24 · HOME_GRID_STYLE "solid" — 진한 색 아이콘 · 카드 걷기 · 작은 묶음 나란히) ──
//   읽을 것: docs/superpowers/specs/2026-12-24-home-grid-polish-design.md
//   ⚠️ 색은 묶음표(HA_GROUPS)가 아니라 따로 표 HA_HUE 에 둔다 — 다른 시험 셋이 묶음표 줄을 글자 그대로 견준다.
const HUES = ['gold', 'navy', 'green', 'gray'];
const hueTable = () => {
  const m = /const HA_HUE = \{([^}]*)\};/.exec(APP); assert.ok(m, 'HA_HUE 를 못 찾았다');
  return Object.fromEntries([...m[1].matchAll(/"([^"]+)":\s*"([^"]+)"/g)].map((x) => [x[1], x[2]]));
};

test('격자 다듬기 — 스위치 HOME_GRID_STYLE("solid" | "card") · 모든 묶음에 색 이름이 있다(HA_HUE)', () => {
  assert.match(APP, /^const HOME_GRID_STYLE = "(solid|card)";/m, 'HOME_GRID_STYLE 스위치가 없다');
  const hue = hueTable();
  const titles = [...slice('const HA_GROUPS = [', '\n];').matchAll(/\{ title: "([^"]+)"/g)].map((m) => m[1]);
  assert.ok(titles.length >= 6, '묶음 이름을 못 읽었다 — 이 검사가 낡았다');
  assert.match(slice('function haGroupsFor() {', '\n}\n'), /title: "새 소식"/, '「새 소식」 묶음을 못 찾았다');
  for (const t of ['새 소식', ...titles]) assert.ok(HUES.includes(hue[t]), '「' + t + '」 묶음에 색 이름이 없다 — 묶음을 더하면 HA_HUE 에도 한 줄');
  for (const t of Object.keys(hue)) assert.ok(t === '새 소식' || titles.includes(t), 'HA_HUE 의 「' + t + '」 는 없는 묶음 이름(바뀌었나)');
  const want = { '새 소식': 'gold', '내 기록': 'gold', '매일 기도-묵상': 'navy', '함께': 'navy', '교회 생활': 'green', '암송 과정': 'green', '교회 사이트': 'gray' };
  for (const [t, h] of Object.entries(want)) assert.equal(hue[t], h, '「' + t + '」 색 — 친구가 고른 세 색 배치(2026-12-24). 바꾸려면 이 검사도 함께');
});

test('haApplyGrid — HOME_GRID_STYLE 이 "solid" 일 때만 .ha-solid 를 붙이고 묶음에 data-hue 를 단다("card" 는 12/22 흰 카드 격자 그대로)', () => {
  const s = runGrid('solid');
  assert.ok(s.root.classList.contains('ha-grid') && s.root.classList.contains('ha-solid'));
  assert.deepEqual(s.groups.map((g) => g.dataset.hue), ['gold', 'gold'], '새 소식 · 내 기록');
  const c = runGrid('card');
  assert.ok(c.root.classList.contains('ha-grid') && !c.root.classList.contains('ha-solid'), '"card" 면 .ha-solid 가 없다');
  assert.deepEqual(c.groups.map((g) => g.dataset.hue), [undefined, undefined], '"card" 면 data-hue 도 안 단다');
});
```

- [ ] **Step 2: 시험이 실패하는지 본다**

Run: `node --test tests/home-grid.test.cjs 2>&1 | tail -8`
Expected: FAIL — 새 시험 둘이 `HOME_GRID_STYLE 스위치가 없다` · `ha-solid` 로 떨어진다. 옛 시험은 모두 통과(`runGrid` 를 넓힌 것만으로는 깨지지 않는다).

- [ ] **Step 3: 구현한다**

`app.js` — `const HOME_GRID_FROM = "2027-01-01";` 줄 **바로 아래**에 한 줄을 넣는다.

```js
const HOME_GRID_STYLE = "solid";   // 격자 다듬기(2026-12-24 친구 「나」 앱 아이콘처럼 · 세 색) — "solid" = 진한 색 아이콘 · 카드 걷기 · 작은 묶음 나란히 / "card" = 12/22 흰 카드 격자. 롤백은 "card" 한 줄 + bump. 읽을 것 docs/superpowers/specs/2026-12-24-home-grid-polish-design.md
```

`app.js` — `const HA_SHORT = {` 로 시작하는 표가 끝나는 `};` **바로 아래**에 넣는다.

```js
// 격자 다듬기(2026-12-24 · HOME_GRID_STYLE "solid") — 묶음 이름 → 아이콘 칸 색 이름(gold · navy · green · gray). CSS 가 [data-hue] 로 읽는다.
//   ⚠️ 묶음표(HA_GROUPS · HA_NEWS)에 칸을 더하지 않고 따로 둔다 — 시험 셋(pt-front · offering-consent-front · home-groups)이 묶음표 줄을 글자 그대로 견준다.
//   묶음을 더하거나 이름을 바꾸면 여기에도 한 줄(tests/home-grid.test.cjs 가 빠짐을 잡는다). 표에 없는 묶음은 남색(CSS 기본)으로 보인다.
const HA_HUE = { "새 소식": "gold", "매일 기도-묵상": "navy", "내 기록": "gold", "교회 생활": "green", "함께": "navy", "암송 과정": "green", "교회 사이트": "gray" };
```

`app.js` — `function haApplyGrid(card) {` 안. `root.classList.add("ha-grid");` 줄 **바로 아래**에 두 줄을 넣는다.

```js
  const solid = HOME_GRID_STYLE === "solid";   // 격자 다듬기(2026-12-24) — "card" 면 아래 덧붙임이 하나도 안 걸린다
  if (solid) root.classList.add("ha-solid");
```

같은 함수의 `const groups = Array.from(card.querySelectorAll(".ha-group"));` 줄 **바로 아래**(`if (groups.length < 2) return;` 보다 위)에 넣는다.

```js
  if (solid) {
    groups.forEach((g) => {
      const t = g.querySelector(".ha-group-title span");
      const hue = t && HA_HUE[String(t.textContent).trim()];
      if (hue) g.dataset.hue = hue;
    });
  }
```

- [ ] **Step 4: 시험이 통과하는지 본다**

Run: `node --test tests/home-grid.test.cjs 2>&1 | tail -8`
Expected: `# fail 0`

- [ ] **Step 5: preflight 뒤 커밋한다**

```bash
git diff --stat -- app.js tests/home-grid.test.cjs     # 내 고침만인지 먼저 본다
python tools/preflight.py 2>&1 | tail -5               # 통과해야 한다
git add -- app.js tests/home-grid.test.cjs
git commit --only -m "feat(home): 격자 다듬기 ① 스위치 HOME_GRID_STYLE · 묶음 색 표 HA_HUE · .ha-solid(모습은 아직 그대로)" -- app.js tests/home-grid.test.cjs
git show --stat --oneline HEAD | head -5
```

Expected: 파일 둘만.

---

### Task 2: 작은 묶음 나란히 — 짝 판단

**Files:**
- Modify: `app.js`(`// 새해 격자(HOME_GRID) — applyHomeA 가 단추를 옮겨 담은 뒤 부른다.` 주석 줄 바로 위에 함수 셋 · `haApplyGrid` 의 `if (solid) {…}` 안에 한 줄)
- Test: `tests/home-grid.test.cjs`

**Interfaces:**
- Consumes: Task 1 의 `solid`(`haApplyGrid` 지역 변수) · `if (solid) { groups.forEach(…); }` 덩이
- Produces: `haPairPlan(counts: number[]): boolean[]` · `haPairGroups(card): void`(묶음에 `.ha-half` 를 붙였다 뗀다) · `haWatchPairs(card): void`

- [ ] **Step 1: 가짜 화면을 넓히고 실패하는 시험을 쓴다**

`tests/home-grid.test.cjs` 의 `runGrid` 안 `const groups = …` 줄을 다음으로 바꾼다(`classList` · `querySelectorAll` 추가).

```js
  const groups = ['새 소식', '내 기록'].map((t) => ({ hidden: false, dataset: {}, classList: mkSet(), querySelector() { return { textContent: t }; }, querySelectorAll: () => [] }));
```

파일 맨 끝에 덧붙인다.

```js

// 짝 판단 — 보이는 단추가 둘 이하인 묶음 둘이 이어지면 한 줄에 반씩(.ha-half). 따를지는 CSS 가 정한다(3칸 모드에서는 안 따른다).
function pairFns() {
  const a = APP.indexOf('function haPairPlan(counts) {'), b = APP.indexOf('function haWatchPairs(card) {', a);
  assert.ok(a >= 0 && b > a, 'haPairPlan · haPairGroups · haWatchPairs 를 못 찾았다');
  const ctx = vm.createContext({});
  vm.runInContext(APP.slice(a, b) + '\n;this.haPairPlan = haPairPlan; this.haPairGroups = haPairGroups;', ctx);
  return ctx;
}

test('haPairPlan — 보이는 단추가 둘 이하인 묶음 둘이 이어지면 짝 · 위에서부터 · 한 번 짝이 된 묶음은 다시 쓰지 않는다', () => {
  const plan = (c) => Array.from(pairFns().haPairPlan(c));   // vm 안의 배열은 다른 세계의 것이라 옮겨 담아 견준다
  assert.deepEqual(plan([3, 3, 2, 2, 3, 4, 3]), [false, false, true, true, false, false, false], '보통 성도님 화면 — 내 기록 + 교회 생활');
  assert.deepEqual(plan([2, 2, 2]), [true, true, false], '셋이 이어지면 앞 둘만');
  assert.deepEqual(plan([1, 3, 2]), [false, false, false], '사이에 큰 묶음이 끼면 없음');
  assert.deepEqual(plan([1, 2, 4]), [true, true, false], '하나짜리도 짝이 된다');
  assert.deepEqual(plan([2, 0, 2]), [false, false, false], '보이는 단추가 없는 묶음은 짝이 아니다');
  assert.deepEqual(plan([2]), [false]);
  assert.deepEqual(plan([]), []);
});

test('haPairGroups — 숨긴 단추(hidden)는 세지 않는다 · 단추 수가 바뀌면 .ha-half 를 뗀다', () => {
  const mkSet = () => ({ s: new Set(), toggle(c, on) { if (on) this.s.add(c); else this.s.delete(c); }, contains(c) { return this.s.has(c); } });
  const grp = (flags) => ({ classList: mkSet(), rows: flags.map((h) => ({ hidden: h })), querySelectorAll(sel) { return sel === '.ha-row' ? this.rows : []; } });
  const gs = [grp([false, false, false]), grp([false, false, true]), grp([false, false])];   // 보이는 단추 3 · 2 · 2
  const card = { querySelectorAll: (sel) => (sel === '.ha-group' ? gs : []) };
  const fns = pairFns();
  fns.haPairGroups(card);
  assert.deepEqual(gs.map((g) => g.classList.contains('ha-half')), [false, true, true]);
  gs[1].rows[2].hidden = false;   // 문이 열려 셋이 됐다
  fns.haPairGroups(card);
  assert.deepEqual(gs.map((g) => g.classList.contains('ha-half')), [false, false, false], '셋이 되면 각자 한 줄로 돌아간다');
});

test('haApplyGrid — "solid" 일 때만 짝을 본다(haWatchPairs) · 묶음이 하나뿐이라 칩을 안 만드는 경우보다 먼저 · 지켜보는 속성은 hidden 뿐', () => {
  const f = slice('function haApplyGrid(card) {', '\n}\n');
  assert.match(f, /if \(solid\) \{[\s\S]*?haWatchPairs\(card\);\n  \}/, 'haWatchPairs 는 if (solid) 덩이 안에서 부른다');
  assert.ok(f.indexOf('haWatchPairs(card)') < f.indexOf('if (groups.length < 2) return;'));
  const w = slice('function haWatchPairs(card) {', '\n}\n');
  assert.match(w, /attributeFilter: \["hidden"\]/, 'class 를 지켜보면 .ha-half 를 붙일 때마다 제 꼬리를 문다');
  assert.match(w, /typeof MutationObserver !== "function"/, '지켜보기가 없는 곳(시험 · 낡은 브라우저)에서도 던지지 않는다');
  assert.doesNotThrow(() => runGrid('solid'));
});
```

- [ ] **Step 2: 시험이 실패하는지 본다**

Run: `node --test tests/home-grid.test.cjs 2>&1 | tail -8`
Expected: FAIL — 새 시험 셋이 `haPairPlan · haPairGroups · haWatchPairs 를 못 찾았다` 로 떨어진다.

- [ ] **Step 3: 구현한다**

`app.js` — `// 새해 격자(HOME_GRID) — applyHomeA 가 단추를 옮겨 담은 뒤 부른다.` 로 시작하는 주석 줄 **바로 위**에 넣는다(`haCompactTop` 이 끝난 뒤 · `haApplyGrid` 보다 앞 — 시험의 `runGrid` 가 `HA_SHORT` 부터 `haApplyGrid` 끝까지를 잘라 돌리므로 이 사이에 있어야 한다).

```js
// 격자 다듬기(2026-12-24 · HOME_GRID_STYLE "solid") — 작은 묶음 나란히.
//   보이는 단추가 둘 이하(하나도 됨)인 묶음 둘이 위아래로 이어지면 한 줄에 반씩 놓는다. 위에서부터 보고, 짝이 된 묶음은 다시 쓰지 않는다.
//   여기서는 표시(.ha-half)만 한다 — 실제로 나란히 놓을지는 CSS(.ha-grid.ha-solid)가 정한다(3칸 모드: 좁은 폰 · 글씨 아주 크게에서는 안 놓는다).
function haPairPlan(counts) {   // [3, 3, 2, 2, 3] → [false, false, true, true, false]
  const half = counts.map(() => false);
  for (let i = 0; i + 1 < counts.length; i++) {
    const a = counts[i], b = counts[i + 1];
    if (a >= 1 && a <= 2 && b >= 1 && b <= 2) { half[i] = true; half[i + 1] = true; i++; }
  }
  return half;
}
function haPairGroups(card) {
  const groups = Array.from(card.querySelectorAll(".ha-group"));
  const counts = groups.map((g) => Array.from(g.querySelectorAll(".ha-row")).filter((b) => !b.hidden).length);
  const half = haPairPlan(counts);
  groups.forEach((g, i) => g.classList.toggle("ha-half", half[i]));
}
// 처음 한 번 표시하고, 단추가 늦게 생기거나 숨겨지면 다시 센다. ⚠️ 지켜보는 속성은 hidden 뿐 — class 를 지켜보면 .ha-half 를 붙일 때마다 다시 불린다.
function haWatchPairs(card) {
  haPairGroups(card);
  const wrap = card.querySelector(".ha-groups");
  if (!wrap || wrap._haPairObs || typeof MutationObserver !== "function") return;
  wrap._haPairObs = new MutationObserver(() => haPairGroups(card));
  wrap._haPairObs.observe(wrap, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
}
```

`app.js` — `haApplyGrid` 안, Task 1 이 넣은 덩이의 `groups.forEach(…);` **바로 아래**(닫는 `}` 앞)에 한 줄을 넣는다. 넣은 뒤의 덩이:

```js
  if (solid) {
    groups.forEach((g) => {
      const t = g.querySelector(".ha-group-title span");
      const hue = t && HA_HUE[String(t.textContent).trim()];
      if (hue) g.dataset.hue = hue;
    });
    haWatchPairs(card);
  }
```

- [ ] **Step 4: 시험이 통과하는지 본다**

Run: `node --test tests/home-grid.test.cjs 2>&1 | tail -8`
Expected: `# fail 0`

- [ ] **Step 5: preflight 뒤 커밋한다**

```bash
git diff --stat -- app.js tests/home-grid.test.cjs
python tools/preflight.py 2>&1 | tail -5
git add -- app.js tests/home-grid.test.cjs
git commit --only -m "feat(home): 격자 다듬기 ② 작은 묶음 나란히 — haPairPlan · haPairGroups · haWatchPairs(표시만 · 모습은 CSS 가)" -- app.js tests/home-grid.test.cjs
git show --stat --oneline HEAD | head -5
```

---

### Task 3: 모습 — CSS 덩이

**Files:**
- Modify: `style.css`(`/* ── 새해 첫 화면 격자 끝 ── */` 줄 바로 아래)
- Test: `tests/home-grid.test.cjs`

**Interfaces:**
- Consumes: 뿌리의 `.ha-solid` · 묶음의 `data-hue`(Task 1) · 묶음의 `.ha-half`(Task 2) · 지금 있는 `.ha-groups` · `.ha-group` · `.ha-group-title` · `.ha-card` · `.ha-ic` · `.ha-sub`
- Produces: 덩이 표시 `/* 격자 다듬기(2026-12-24` ~ `/* ── 격자 다듬기 끝 ── */`

- [ ] **Step 1: 실패하는 시험을 쓴다**

`tests/home-grid.test.cjs` 맨 끝에 덧붙인다.

```js

test('CSS — 격자 다듬기 덩이: 모든 규칙이 .ha-grid.ha-solid 아래 · 묶음 색 넷과 어두운 모드 짝 · color-mix 없음 · 3칸 모드에서는 나란히 놓지 않는다', () => {
  const a = CSS.indexOf('/* 격자 다듬기(2026-12-24'), b = CSS.indexOf('/* ── 격자 다듬기 끝', a);
  assert.ok(a >= 0 && b > a, '격자 다듬기 CSS 덩이(시작 · 끝 표시)를 못 찾았다');
  const blk = CSS.slice(a, b);
  const sels = [...blk.matchAll(/(^|\n)\s*([^\n{}@/\s][^{}]*)\{/g)].map((m) => m[2].trim());
  assert.ok(sels.length >= 20, '규칙을 못 읽었다: ' + sels.length);
  for (const s of sels) for (const one of s.split(',').map((x) => x.trim())) assert.match(one, /\.home-a\.ha-grid\.ha-solid/, '이 덩이의 규칙은 모두 .ha-grid.ha-solid 아래여야 한다("card" 로 돌리면 하나도 안 걸리게): ' + one);
  assert.ok(!/color-mix/.test(blk), 'color-mix() 는 낡은 웹뷰가 모른다 — 색 값을 그대로 적는다');
  assert.match(blk, /\.home-a\.ha-grid\.ha-solid \.ha-group \{[^}]*--hue-a: #51698f; --hue-b: #1a3a6b; --hue-ink: #fff;/, '기본(남색) 칸 색');
  assert.match(blk, /\.home-a\.ha-grid\.ha-solid \.ha-group\[data-hue="gold"\] \{[^}]*--hue-a: #d5bd76; --hue-b: #c8a84b; --hue-ink: #1a2540;/, '금색 칸 · 남색 그림');
  assert.match(blk, /\.home-a\.ha-grid\.ha-solid \.ha-group\[data-hue="green"\] \{[^}]*--hue-a: #5f855f; --hue-b: #2c5f2d;/);
  assert.match(blk, /\.home-a\.ha-grid\.ha-solid \.ha-group\[data-hue="gray"\] \{[^}]*--hue-a: #828996; --hue-b: #5a6475;/);
  assert.match(blk, /\.dark \.home-a\.ha-grid\.ha-solid \.ha-group \{/, '어두운 모드 짝(기본 남색)');
  for (const h of ['gold', 'green', 'gray']) assert.match(blk, new RegExp('\\.dark \\.home-a\\.ha-grid\\.ha-solid \\.ha-group\\[data-hue="' + h + '"\\] \\{'), '어두운 모드 짝(' + h + ') — 빠지면 어두운 기본(남색)이 이 색을 덮는다');
  assert.match(blk, /\.dark \.home-a\.ha-grid\.ha-solid \.ha-group-title \{/, '어두운 모드 짝(묶음 이름)');
  assert.match(blk, /\.dark \.home-a\.ha-grid\.ha-solid \.ha-card \{/, '어두운 모드 짝(카드 바탕 걷기)');
  assert.match(blk, /\.home-a\.ha-grid\.ha-solid \.ha-group\.ha-half \{ grid-column: auto; \}/, '짝은 한 칸씩');
  const m = /@media \(max-width: 340px\) \{([\s\S]*?)\n\}/.exec(blk);
  assert.ok(m && /\.ha-group\.ha-half \{ grid-column: 1 \/ -1; \}/.test(m[1]), '좁은 폰(3칸)에서는 나란히 놓지 않는다');
  assert.match(blk, /html\[data-fs="xl"\] \.home-a\.ha-grid\.ha-solid \.ha-group\.ha-half \{ grid-column: 1 \/ -1; \}/, '글씨 아주 크게(3칸)에서는 나란히 놓지 않는다');
});
```

- [ ] **Step 2: 시험이 실패하는지 본다**

Run: `node --test tests/home-grid.test.cjs 2>&1 | tail -8`
Expected: FAIL — `격자 다듬기 CSS 덩이(시작 · 끝 표시)를 못 찾았다`

- [ ] **Step 3: 구현한다**

`style.css` — `/* ── 새해 첫 화면 격자 끝 ── */` 줄 **바로 아래**에 넣는다. 주석은 모두 한 줄로 둔다(시험이 줄 머리로 규칙을 읽는다).

```css
/* 격자 다듬기(2026-12-24 · app.js HOME_GRID_STYLE "solid" · 친구 「나」 앱 아이콘처럼 · 세 색) — 묶음 카드를 걷고 진한 색 아이콘을 크림 바탕에 바로 놓는다. 이 덩이는 모두 .ha-grid.ha-solid 아래라 스위치를 "card" 로 돌리면 하나도 안 걸린다(12/22 격자 그대로). 읽을 것 docs/superpowers/specs/2026-12-24-home-grid-polish-design.md */
/* 묶음 — 두 칸 격자에 보통 묶음은 두 칸을 다, 작은 묶음 짝(.ha-half · app.js haPairGroups)은 한 칸씩. 기본 칸 색은 남색(매일 기도-묵상 · 함께 · 표에 없는 묶음). */
.home-a.ha-grid.ha-solid .ha-groups { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 22px 16px; }
.home-a.ha-grid.ha-solid .ha-group { grid-column: 1 / -1; min-width: 0; --hue-a: #51698f; --hue-b: #1a3a6b; --hue-ink: #fff; --hue-sh: rgba(26, 58, 107, .32); }
.home-a.ha-grid.ha-solid .ha-group.ha-half { grid-column: auto; }
.home-a.ha-grid.ha-solid .ha-group.ha-half .ha-card { grid-template-columns: repeat(2, minmax(0, 1fr)); }
/* 묶음 색(app.js HA_HUE → data-hue). ⚠️ color-mix() 금지 — 낡은 웹뷰가 모른다. 값을 그대로 적는다. 금색은 위 「말씀 도전」 단추와 같은 금색 · 남색 짝. */
.home-a.ha-grid.ha-solid .ha-group[data-hue="gold"] { --hue-a: #d5bd76; --hue-b: #c8a84b; --hue-ink: #1a2540; --hue-sh: rgba(200, 168, 75, .32); }
.home-a.ha-grid.ha-solid .ha-group[data-hue="green"] { --hue-a: #5f855f; --hue-b: #2c5f2d; --hue-sh: rgba(44, 95, 45, .32); }
.home-a.ha-grid.ha-solid .ha-group[data-hue="gray"] { --hue-a: #828996; --hue-b: #5a6475; --hue-sh: rgba(90, 100, 117, .32); }
/* 묶음 이름 — 오른쪽으로 가는 줄을 긋는다 */
.home-a.ha-grid.ha-solid .ha-group-title { align-items: center; gap: 10px; margin: 0 0 13px; color: #2a3550; white-space: nowrap; }
.home-a.ha-grid.ha-solid .ha-group-title::after { content: ""; flex: 1 1 auto; min-width: 12px; height: 1px; background: #e2d9c6; }
/* 카드 걷기 — 흰 바탕 · 테두리 없이 아이콘을 바탕에 바로 */
.home-a.ha-grid.ha-solid .ha-card { padding: 0 0 2px; gap: 16px 2px; background: transparent; border: 0; border-radius: 0; }
/* 아이콘 — 진한 색 칸에 그림(그림 경로는 그대로 · 선만 조금 굵게). 배지 자리는 칸이 54 → 56px 로 커진 만큼만. */
.home-a.ha-grid.ha-solid .ha-group .ha-ic { width: 56px; height: 56px; border-radius: 18px; background: linear-gradient(150deg, var(--hue-a), var(--hue-b)); color: var(--hue-ink); box-shadow: 0 5px 12px var(--hue-sh); }
.home-a.ha-grid.ha-solid .ha-group .ha-ic svg { width: 27px; height: 27px; stroke-width: 2; }
.home-a.ha-grid.ha-solid .ha-sub { right: calc(50% - 36px); }
/* 3칸 모드(폭 340px 이하 · 글씨 아주 크게) — 나란히 놓지 않는다. 짝 표시(.ha-half)는 남아 있어도 한 줄을 다 쓴다. */
@media (max-width: 340px) {
  .home-a.ha-grid.ha-solid .ha-group.ha-half { grid-column: 1 / -1; }
  .home-a.ha-grid.ha-solid .ha-group.ha-half .ha-card { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
html[data-fs="xl"] .home-a.ha-grid.ha-solid .ha-group.ha-half { grid-column: 1 / -1; }
html[data-fs="xl"] .home-a.ha-grid.ha-solid .ha-group.ha-half .ha-card { grid-template-columns: repeat(3, minmax(0, 1fr)); }
/* 어두운 모드 짝 — 남색 · 초록 · 회색은 어두운 바탕에 묻히지 않게 한 단계 밝게, 그림자는 없다. ⚠️ 색 넷을 모두 적는다(기본 줄이 [data-hue] 줄과 무게가 같아 뒤에 온 쪽이 이긴다). */
.dark .home-a.ha-grid.ha-solid .ha-group { --hue-a: #5b78a8; --hue-b: #2f5aa8; --hue-sh: transparent; }
.dark .home-a.ha-grid.ha-solid .ha-group[data-hue="gold"] { --hue-a: #d5bd76; --hue-b: #c8a84b; --hue-sh: transparent; }
.dark .home-a.ha-grid.ha-solid .ha-group[data-hue="green"] { --hue-a: #6f9a70; --hue-b: #3a7a3c; --hue-sh: transparent; }
.dark .home-a.ha-grid.ha-solid .ha-group[data-hue="gray"] { --hue-a: #8d95a3; --hue-b: #6a7486; --hue-sh: transparent; }
.dark .home-a.ha-grid.ha-solid .ha-group-title { color: #c9d0dc; }
.dark .home-a.ha-grid.ha-solid .ha-group-title::after { background: #313a4a; }
.dark .home-a.ha-grid.ha-solid .ha-card { background: transparent; border: 0; }
/* ── 격자 다듬기 끝 ── */
```

- [ ] **Step 4: 시험이 통과하는지 본다**

Run: `node --test tests/home-grid.test.cjs 2>&1 | tail -8`
Expected: `# fail 0`

- [ ] **Step 5: preflight 뒤 커밋한다**

```bash
git diff --stat -- style.css tests/home-grid.test.cjs
python tools/preflight.py 2>&1 | tail -5
git add -- style.css tests/home-grid.test.cjs
git commit --only -m "feat(home): 격자 다듬기 ③ 모습 — 진한 색 아이콘 · 카드 걷기 · 묶음 이름 옆 줄 · 어두운 모드 짝(.ha-grid.ha-solid 아래만)" -- style.css tests/home-grid.test.cjs
git show --stat --oneline HEAD | head -5
```

---

### Task 4: 눈으로 확인 → 친구에게 사진 → 배포

이 Task 는 친구 확인이 끼어 있어 에이전트에게 맡기지 않고 이 세션에서 한다.

**Files:**
- Modify: `bump.py` 가 고치는 파일들(캐시태그 · 스플래시 판 · `APP_BUILD`)

- [ ] **Step 1: localhost 에 띄워 찍는다**

스킬 `screen-check` 를 따른다(8000 이 아닌 포트 · 「개발 DB」 띠 확인 · 헤드리스 크롬 폭 함정 · 끝나면 내가 띄운 PID 만 끈다). 첫 화면을 `?home=grid` 로 열어 세 장을 찍는다.

| 사진 | 조건 |
|---|---|
| ① | 폭 390px · 밝게 · 글씨 보통 |
| ② | 폭 390px · 어둡게 · 글씨 보통 |
| ③ | 폭 320px · 밝게 · 글씨 「아주 크게」 |

각 사진에서 본다: 넘침 · 잘림 0 · 콘솔 오류 0 · 묶음 색이 표대로 · 「내 기록」과 「교회 생활」이 한 줄에 나란히(①②) · ③에서는 모든 묶음이 한 줄씩 3칸 · NEW · 「새글 N」 배지가 아이콘 오른쪽 위 모서리에 걸친다 · 묶음 이름 옆 가는 줄.

- [ ] **Step 2: "card" 로 돌렸을 때 12/22 격자와 같은지 본다**

코드는 건드리지 않는다. ①의 화면에서 콘솔로 클래스만 뗀다.

```js
document.querySelector(".summary-screen").classList.remove("ha-solid");
```

Expected: `guide/shots/home-grid.png` 와 같은 흰 카드 격자(짝 표시 `.ha-half` 가 남아 있어도 모습은 그대로여야 한다 — 새 규칙이 모두 `.ha-solid` 아래라서).

- [ ] **Step 3: 친구에게 사진 셋을 보이고 답을 기다린다**

사진 셋의 전체 경로를 적고, 어두운 모드 칸 색(설계서가 「사진을 보고 확정」이라 적은 값)을 봐 달라고 한다. 고칠 곳이 나오면 `style.css` 새 덩이의 값만 고치고 Step 1 부터 다시(시험이 색 값을 못 박았으니 값이 바뀌면 `tests/home-grid.test.cjs` 의 같은 값도 함께).

- [ ] **Step 4: 배포한다**

스킬 `release` 를 따른다: `python tools/bump.py` → `python tools/preflight.py` → 경로를 못 박아 커밋 → 푸시 → Actions 대기 → 「이번 판에만 있는 표식」 확인(표식은 운영 `style.css` 안의 글자 `격자 다듬기(2026-12-24`).

이때 성도님 화면은 그대로다(격자는 날짜 문 `HOME_GRID_FROM` 이 닫혀 있다).

- [ ] **Step 5: 친구에게 폰 확인을 청한다**

친구 폰이 `?home=grid` 로 고정돼 있으면 앱을 다시 열면 새 모습이 보인다. 고정이 풀려 있으면 `https://gocheok.onlybible.kr/?home=grid` 로 한 번 연다(플레이 앱 · 아이폰 앱은 저장 공간이 따로라 그 앱 안에서 열어야 한다). 확인 뒤 `?home=reset` 으로 풀어 두면 1/1 에 날짜 문을 따라 저절로 열린다.

---

### Task 5: 친구 폰 확인 뒤 — 사진 다시 찍기 · 기록

**Files:**
- Modify: `guide/shots/home-grid.png` · `docs/notes/home-screen.md` · `docs/notes/README.md`
- 커밋 안 함: `자료/2027새해/게시판/새홈열림/1_새첫화면.png` · `미리보기.png`

- [ ] **Step 1: 갈래를 정한다**

- 친구가 폰에서 보고 「좋다」 → Step 2 로.
- 2026-12-30 까지 확인이 끝나지 않았다 → `app.js` 의 `const HOME_GRID_STYLE = "solid";` 를 `"card"` 로 바꾸고 스킬 `release` 로 올린다. 사진은 다시 찍지 않는다(지금 `home-grid.png` 가 그대로 맞다). Step 4 의 기록에는 「"card" 로 돌려 1/1 을 열었다 · 다듬은 판은 보류」라고 적는다.

- [ ] **Step 2: 안내 페이지 사진을 다시 찍는다**

`docs/notes/capture-tools.md` 를 읽고 그 차례대로 `guide/shots/home-grid.png` 한 장만 다시 찍는다(526×925 · `SHOT_H=925` · 시드에 표식 `home-grid:v1=1` · 홍길동 가짜 자료 · 임시 폴더에 찍어 이 파일만 옮긴다 · 옛 `home.png` 는 건드리지 않는다).

Run: `node --test tests/home-grid.test.cjs 2>&1 | tail -4`
Expected: `# fail 0`(사진이 있는지 보는 시험이 그대로 통과).

- [ ] **Step 3: 1/1 게시판 공지 사진을 다시 찍는다**

`자료/2027새해/게시판/새홈열림/사진_목록.txt` 의 「올리기 전 확인」대로 `1_새첫화면.png` 와 `미리보기.png` 를 새 모습으로 다시 만든다(운영과 같은 문 상태로 · 커밋하지 않는다). `새홈열림.txt` 글에 「흰 카드」처럼 옛 모습을 말하는 낱말이 있으면 친구에게 알린다(공개 글이라 고치는 것은 친구 확인 뒤).

- [ ] **Step 4: 기록한다**

`docs/notes/home-screen.md` 맨 끝에 덧붙인다.

```markdown

## 2026-12-24 격자 다듬기 — 진한 색 아이콘 · 카드 걷기(`HOME_GRID_STYLE`)

친구 「디자인 스킬들로 첫 화면 시안」 → 고른 답: 새해 격자 다듬기 · 셋 다(빈 자리 · 아이콘 · 분위기) · 1/1 에 함께 · 「나」 앱 아이콘처럼 · 세 색(남색 · 금색 · 초록). 설계 `docs/superpowers/specs/2026-12-24-home-grid-polish-design.md` · 계획 `docs/superpowers/plans/2026-12-24-home-grid-polish.md`.

- **스위치** `app.js` `HOME_GRID_STYLE` — `"solid"`(다듬은 모습) · `"card"`(12/22 흰 카드 격자). 롤백은 `"card"` 한 줄 + bump. `haApplyGrid` 가 `"solid"` 일 때만 `.ha-solid` 를 붙인다 — 새 CSS 는 모두 `.home-a.ha-grid.ha-solid` 아래(`style.css` 「격자 다듬기」 덩이 · 12/22 격자 덩이 바로 뒤).
- **묶음 색** `HA_HUE`(묶음 이름 → `gold` · `navy` · `green` · `gray`) → 묶음의 `data-hue` → CSS 변수 `--hue-a` · `--hue-b` · `--hue-ink` · `--hue-sh`.
  - ⚠️ 색을 묶음표(`HA_GROUPS`)에 칸으로 넣지 말 것 — `pt-front` · `offering-consent-front` · `home-groups` 시험이 묶음표 줄을 글자 그대로 견준다.
  - ⚠️ 묶음을 더하거나 이름을 바꾸면 `HA_HUE` 에도 한 줄(`tests/home-grid.test.cjs` 가 빠짐을 잡는다 · 빠지면 남색으로 보인다).
  - ⚠️ `color-mix()` 금지(낡은 웹뷰). 어두운 모드 짝은 색 넷을 모두 적는다(기본 줄이 `[data-hue]` 줄과 무게가 같다).
- **작은 묶음 나란히** — `haPairPlan`(순수 판단) · `haPairGroups`(`.ha-half` 표시) · `haWatchPairs`(단추가 늦게 생기거나 숨겨지면 다시). 보이는 단추가 둘 이하인 묶음 둘이 이어지면 한 줄에 반씩. JS 는 표시만 하고, 따를지는 CSS — 3칸 모드(폭 340px 이하 · 글씨 「아주 크게」)에서는 나란히 놓지 않는다.
- 사진: `guide/shots/home-grid.png` 를 새 모습으로 다시 찍었다(1/1 게시판 공지 사진 `자료/2027새해/게시판/새홈열림/` 도).
- 하지 않은 것: 시안 「다」(줄을 꽉 채우는 흰 칸 · 위 두 단추까지) · 여섯 색 · 위쪽 손보기.
```

같은 파일 「2027-01-01 오픈」 확인 목록에 한 줄을 더한다: 「격자가 다듬은 모습(진한 색 아이콘 · 카드 없음)으로 열렸는지」.

`docs/notes/README.md` 의 「🎆 **새해 첫 화면 격자**」 줄에서 `· 새해 스플래시(` 바로 앞에 다음 글을 끼운다(줄은 하나 그대로).

```markdown
 · **격자 다듬기**(2026-12-24 · `HOME_GRID_STYLE` `"solid"`/`"card"` · 묶음 색 `HA_HUE` — ⚠️ 묶음표에 칸을 넣지 말 것)
```

- [ ] **Step 5: preflight 뒤 커밋 · 푸시한다**

```bash
python tools/preflight.py 2>&1 | tail -5
git add -- guide/shots/home-grid.png docs/notes/home-screen.md docs/notes/README.md
git commit --only -m "docs(home): 격자 다듬기 기록 · 안내 페이지 사진(home-grid.png)을 새 모습으로" -- guide/shots/home-grid.png docs/notes/home-screen.md docs/notes/README.md
git show --stat --oneline HEAD | head -6
```

사진은 화면이 부르는 파일이라 캐시가 걸린다 — 스킬 `release` 대로 `python tools/bump.py` 뒤 푸시하고, 운영 안내 페이지(`https://gocheok.onlybible.kr/guide/`)의 ② 걸음은 1/1 전에는 옛 사진이 나오는 것이 맞다(날짜 문).

