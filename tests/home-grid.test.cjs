// 새해 첫 화면 격자(HOME_GRID · 2026-12-22 친구 「홈 디자인을 최신 트렌드로」 · 시안 B 앱 아이콘 격자) — preflight 가 건다
//
//   node --test tests/home-grid.test.cjs
//
// 격자는 새로 그리지 않는다 — applyHomeA 가 옮겨 담은 단추(.ha-row)를 CSS 가 4열 칸으로 보이게 하고,
// JS 는 ① 짧은 이름 표(HA_SHORT) ② 묶음 칩(화면에서만 거름) 둘만 더한다. 스위치를 끄면 옛 한 줄 메뉴 그대로.
// (칩 줄은 2026-12-22 친구 「여길 숨겨봐」로 CSS 가 감춘다 — 만드는 코드는 남았다)
// 읽을 것: docs/superpowers/specs/2026-12-22-newyear-home-splash-design.md · docs/notes/home-screen.md
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const APP = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8').replace(/\r\n/g, '\n');
const CSS = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8').replace(/\r\n/g, '\n');
const slice = (a, b) => { const i = APP.indexOf(a), j = APP.indexOf(b, i + a.length); assert.ok(i >= 0 && j > i, a + ' 를 못 찾았다 — 이 검사가 낡았다'); return APP.slice(i, j); };

const haIds = [...new Set([
  ...slice('const HA_NEWS = [', '];').matchAll(/"(open-[^"]+)"/g),
  ...slice('const HA_GROUPS = [', '\n];').matchAll(/"(open-[^"]+)"/g),
].map((x) => x[1]))];
const shortTable = () => {
  const m = /const HA_SHORT = \{([\s\S]*?)\n\};/.exec(APP); assert.ok(m, 'HA_SHORT 를 못 찾았다');
  return Object.fromEntries([...m[1].matchAll(/"([^"]+)":\s*"([^"]+)"/g)].map((x) => [x[1], x[2]]));
};

test('스위치 — HOME_GRID 스위치 · 날짜 문(HOME_GRID_FROM)이 있고 homeGridOn 이 이 기기 표식(?home=grid · ?home=list)을 먼저 본다', () => {
  assert.match(APP, /^const HOME_GRID = (true|false);/m, 'HOME_GRID 스위치가 없다');   // 2026-12-22: false — 날짜 문(HOME_GRID_FROM = 2027-01-01)이 저절로 연다(친구 「1월 1일 오픈」 · 「네」)
  assert.match(APP, /^const HOME_GRID_FROM = "(\d{4}-\d{2}-\d{2})?";/m, 'HOME_GRID_FROM 날짜 문이 없다(YYYY-MM-DD 또는 빈 값)');
  const f = slice('function homeGridOn() {', '\n}\n');
  assert.match(f, /HOME_GRID_KEY/);
  assert.match(f, /return HOME_GRID \|\| homeGridFromReached\(\) \|\| /, '표식이 없으면 스위치 · 날짜(그리고 새가족부 먼저 열기)를 따른다');
  const r = slice('function readHomePreviewParam() {', '\n}\n');
  assert.match(r, /h === "grid" \|\| h === "list"/, '?home=grid · ?home=list 를 받는다');
});

test('HA_SHORT — 묶음의 모든 단추(날마다 이름이 바뀌는 이벤트 줄만 빼고)에 짧은 이름(2~9자)이 있다', () => {
  const short = shortTable();
  assert.ok(haIds.length >= 24, '묶음 단추 id 를 못 읽었다 — 이 검사가 낡았다: ' + haIds.length);
  for (const id of haIds) {
    if (id === 'open-event-list') { assert.equal(short[id], undefined, '이벤트 줄 이름은 날마다 바뀌어(eventLabelCached) 건드리지 않는다'); continue; }
    assert.ok(short[id], id + ' 의 짧은 이름이 없다');
    const n = [...short[id]].length;
    assert.ok(n >= 2 && n <= 9, id + ' 이름 길이 ' + n + ' — 칸이 좁아 두 줄까지만');
  }
  for (const id of Object.keys(short)) assert.ok(haIds.includes(id), id + ' 는 HA_NEWS · HA_GROUPS 에 없는 id (오타?)');
});

test('applyHomeA — 격자가 켜져 있을 때만 haApplyGrid 를 부른다(끄면 옛 한 줄 메뉴 그대로)', () => {
  const f = slice('function applyHomeA() {', '\n}\n');
  assert.match(f, /if \(homeGridOn\(\)\) haApplyGrid\(card\);/);
  assert.ok(f.indexOf('haApplyGrid(card)') < f.indexOf('if (HOME_LAYOUT === "a") return;'), '미리보기 줄 return 보다 먼저 불러야 모두의 화면에서 걸린다');
});

// ── haApplyGrid 를 가짜 화면으로 돌려 본다(이름 바꾸기 · 칩 만들기 · 거르기) ──
function runGrid(style = 'solid') {
  const a = APP.indexOf('const HA_SHORT = {'), b = APP.indexOf('\n}\n', APP.indexOf('function haApplyGrid(card) {')) + 3;
  assert.ok(a >= 0 && b > a, 'HA_SHORT · haApplyGrid 를 못 찾았다');
  const mkSet = () => ({ s: new Set(), add(c) { this.s.add(c); }, toggle(c, on) { if (on) this.s.add(c); else this.s.delete(c); }, contains(c) { return this.s.has(c); } });
  const row = (id, text) => { const lab = { textContent: text }; return { id, lab, attrs: {}, title: '', setAttribute(k, v) { this.attrs[k] = v; }, querySelector(sel) { return sel === '.ha-label' ? lab : null; } }; };
  const rows = [row('open-pray-topics', '나의 기도노트'), row('open-offering-consent', '헌금내역조회동의서'), row('open-event-list', '가을 말씀암송 동행')];
  const groups = ['새 소식', '내 기록'].map((t) => ({ hidden: false, dataset: {}, classList: mkSet(), querySelector() { return { textContent: t }; }, querySelectorAll: () => [] }));
  const root = { classList: mkSet() };
  const zone = { inserted: null, insertBefore(bar, ref) { this.inserted = [bar, ref]; } };
  const marker = {};
  const card = {
    closest: () => root,
    querySelectorAll: (sel) => (sel === '.ha-row' ? rows : sel === '.ha-group' ? groups : []),
    querySelector: (sel) => (sel === '.ha-zone' ? zone : sel === '.ha-groups' ? marker : null),
  };
  let handler = null; const chips = [];
  const bar = {
    className: '', _h: '',
    set innerHTML(h) {
      this._h = h; chips.length = 0;
      for (const m of h.matchAll(/<button type="button" class="ha-chip( on)?" data-chip="([^"]+)">([^<]*)<\/button>/g)) chips.push({ key: m[2], text: m[3], classList: mkSet(), dataset: { chip: m[2] }, closest() { return this; } });
    },
    get innerHTML() { return this._h; },
    addEventListener(t, f) { if (t === 'click') handler = f; },
    querySelectorAll: () => chips,
  };
  const ctx = vm.createContext({ document: { createElement: () => bar }, HOME_GRID_STYLE: style });
  vm.runInContext(APP.slice(a, b) + '\n;this.haApplyGrid = haApplyGrid;', ctx);
  ctx.haApplyGrid(card);
  return { root, rows, groups, zone, marker, bar, chips, click: (k) => handler({ target: chips.find((c) => c.key === k) }) };
}

test('haApplyGrid — 격자 클래스 · 짧은 이름 · 전체 이름 보존 · 이벤트 줄은 그대로', () => {
  const g = runGrid();
  assert.ok(g.root.classList.contains('ha-grid'), 'ha-grid 클래스');
  assert.equal(g.rows[0].lab.textContent, '기도노트');
  assert.equal(g.rows[0].attrs['aria-label'], '나의 기도노트', '전체 이름은 aria-label 에');
  assert.equal(g.rows[0].title, '나의 기도노트', '전체 이름은 title 에');
  assert.equal(g.rows[1].lab.textContent, '헌금 동의서');
  assert.equal(g.rows[2].lab.textContent, '가을 말씀암송 동행', '이벤트 줄은 날마다 이름이 바뀌어 그대로');
});

test('haApplyGrid — 묶음 칩: 전체 + 묶음마다 하나 · 누르면 그 묶음만 보이고 전체는 다시 모두', () => {
  const g = runGrid();
  assert.deepEqual(g.chips.map((c) => c.text), ['전체', '새 소식', '내 기록']);
  assert.ok(/class="ha-chip on" data-chip="all"/.test(g.bar.innerHTML), '전체가 처음에 켜져 있다');
  assert.equal(g.zone.inserted[0], g.bar, '칩 줄은 묶음 바로 위(.ha-zone 안)');
  assert.equal(g.zone.inserted[1], g.marker);
  g.click('1');
  assert.deepEqual(g.groups.map((x) => x.hidden), [true, false], '「내 기록」만');
  assert.ok(g.chips[2].classList.contains('on') && !g.chips[0].classList.contains('on'), '눌린 칩만 켜진다');
  g.click('all');
  assert.deepEqual(g.groups.map((x) => x.hidden), [false, false], '전체로 돌아오면 모두 보인다');
});

test('CSS — 묶음 칩 줄은 감춘다(2026-12-22 친구 「여길 숨겨봐」) · 칩 선택은 저장하지 않는다(감춘 채 거른 상태로 갇힐 길이 없다)', () => {
  assert.match(CSS, /\.home-a\.ha-grid \.ha-chips \{ display: none;/, '칩 줄이 다시 보인다 — 일부러 되살린 거라면 이 검사도 함께 고칠 것');
  const f = slice('function haApplyGrid(card) {', '\n}\n');
  assert.ok(!/localStorage|sessionStorage/.test(f), '칩 선택을 저장하면, 줄을 감춘 지금 거른 채로 갇힌다(풀 칩이 안 보인다)');
});

test('CSS — 격자 규칙은 .ha-grid 아래에만 걸리고(끄면 안 걸린다) 어두운 모드 짝이 있다', () => {
  const a = CSS.indexOf('/* 새해 첫 화면 격자('), b = CSS.indexOf('/* ── 새해 첫 화면 격자 끝', a);
  assert.ok(a >= 0 && b > a, '격자 CSS 덩이(시작 · 끝 표시)를 못 찾았다');
  const blk = CSS.slice(a, b);
  const sels = [...blk.matchAll(/(^|\n)([^\n{}@/][^{}]*)\{/g)].map((m) => m[2].trim()).filter((s) => !/^(from|to|\d+%)/.test(s));
  assert.ok(sels.length >= 12, '규칙을 못 읽었다');
  for (const s of sels) for (const one of s.split(',').map((x) => x.trim())) assert.match(one, /\.ha-grid/, '격자 덩이의 규칙은 모두 .ha-grid 아래여야 한다: ' + one);
  assert.match(blk, /\.dark \.home-a\.ha-grid \.ha-card/, '어두운 모드 짝(.ha-card)');
  assert.match(blk, /\.dark \.home-a\.ha-grid \.ha-chip/, '어두운 모드 짝(.ha-chip)');
  assert.match(blk, /\.dark \.home-a\.ha-grid \.weekly-card/, '어두운 모드 짝(.weekly-card)');
});

// ── 윗부분 줄이기(2026-12-22 친구 「B안」 · 「이번 주 말씀 옆에 구절, 아직 안 함은 빼고」) ──
test('haApplyGrid — 윗부분 줄이기(haCompactTop)를 묶음이 하나뿐이어도 늘 부른다', () => {
  const f = slice('function haApplyGrid(card) {', '\n}\n');
  assert.match(f, /haCompactTop\(card\);/);
  assert.ok(f.indexOf('haCompactTop(card)') < f.indexOf('if (groups.length < 2) return;'), '칩이 안 만들어지는 경우에도 윗부분은 줄인다');
  assert.ok(!/test-ref-sticky/.test(slice('function haCompactTop(card) {', '\n}\n')), '⚠️ 구절 띠(.test-ref-sticky)에는 아무것도 넣지 않는다(아이폰 앱이 읽는다)');
});

function runCompact({ sermon, preWrapped } = {}) {
  const a = APP.indexOf('function haCompactTop(card) {'), b = APP.indexOf('\n}\n', a) + 3;
  assert.ok(a >= 0 && b > a, 'haCompactTop 을 못 찾았다');
  const ops = [];
  const mkSet = () => ({ s: new Set(), add(c) { this.s.add(c); }, contains(c) { return this.s.has(c); } });
  const el = (name) => ({ name, classList: mkSet(), className: '' });
  const head = Object.assign(el('head'), { appendChild(x) { ops.push(['head.appendChild', x.name]); } });
  const ui = el('ui'), sub = el('sub'), wref = el('wref'), title = el('title');
  const go = Object.assign(el('go'), { before(x) { ops.push(['go.before', x.className]); } });
  const kicker = Object.assign(el('kicker'), { after(x) { ops.push(['kicker.after', x.name]); } });
  const document = { createElement() { return Object.assign(el('pair'), { append(...xs) { ops.push(['pair.append', xs.map((x) => x.name).join('+')]); } }); } };
  const map = { ':scope > .summary-headrow': head, ':scope > #user-info': ui, ':scope > #go-list': go, ':scope > .summary-actions.sub-actions': sub, '.weekly-kicker': kicker, '.ha-wref': wref, '.weekly-title': title };
  const card = { querySelector: (sel) => (sel === ':scope > .ha-cta2' ? (preWrapped ? {} : null) : map[sel] || null) };
  const ctx = vm.createContext({ document, getWeeklyVerseInfo: () => ({ verse: { sermonTitle: sermon } }) });
  vm.runInContext(APP.slice(a, b) + '\n;this.haCompactTop = haCompactTop;', ctx);
  ctx.haCompactTop(card);
  return { ops, title, ctx };
}

test('haCompactTop — 알약을 인사 줄로 · 두 단추를 한 상자에 · 구절 표기를 「이번 주 말씀」 바로 옆으로(노드만 옮긴다)', () => {
  const r = runCompact({ sermon: '대림절의 믿음' });
  assert.deepEqual(r.ops, [['head.appendChild', 'ui'], ['go.before', 'ha-cta2'], ['pair.append', 'go+sub'], ['kicker.after', 'wref']]);
  assert.ok(!r.title.classList.contains('is-ref'), '설교 제목이 있으면 제목 줄은 그대로');
});

test('haCompactTop — 설교 제목이 없어 구절 이름이 제목 자리를 채운 줄은 .is-ref(겹쳐서 CSS 가 뺀다)', () => {
  assert.ok(runCompact({ sermon: '' }).title.classList.contains('is-ref'));
  assert.ok(runCompact({ sermon: undefined }).title.classList.contains('is-ref'));
});

test('haCompactTop — 두 번 불려도 두 단추 상자는 하나 · 없는 것이 있어도 던지지 않는다', () => {
  const r = runCompact({ sermon: 'x', preWrapped: true });
  assert.ok(!r.ops.some((o) => o[0] === 'go.before' || o[0] === 'pair.append'), '이미 상자가 있으면 다시 싸지 않는다');
  assert.doesNotThrow(() => r.ctx.haCompactTop({ querySelector: () => null }), '이번 주 말씀이 없는 날 · 인사가 없는 화면');
});

test('CSS — 윗부분 줄이기: 알약 상자 걷기 · 두 단추는 폭 300px↑ 에서 글씨 크기와 상관없이 한 줄 · 「아직 안 함」 · 「마음에 둠」 빼기 · 구절 표기 옆으로 · 띠는 첫 화면에서만', () => {
  const a = CSS.indexOf('/* 윗부분 줄이기(2026-12-22'), b = CSS.indexOf('/* ── 새해 첫 화면 격자 끝', a);
  assert.ok(a >= 0 && b > a, '윗부분 줄이기 CSS 덩이를 못 찾았다');
  const blk = CSS.slice(a, b);
  assert.match(blk, /\.home-a\.ha-grid \.summary-headrow > #user-info \{[^}]*background: transparent/, '알약을 감싼 크림 상자는 걷는다(밝은 · 어두운 모드 모두 — id 규칙이 .dark .user-info 를 이긴다)');
  assert.match(blk, /\.home-a\.ha-grid \.ha-cta2 \{ display: contents; \}/, '300px 미만은 상자 없이 풀린다 = 옛 위아래');
  const m = /@media \(min-width: 300px\) \{([\s\S]*?)\n\}/.exec(blk);
  assert.ok(m, '두 단추 한 줄은 폭 300px 이상에서');
  assert.match(m[1], /\.home-a\.ha-grid \.ha-cta2 \{ display: grid;/, '두 단추를 한 줄(grid)에');
  assert.ok(!/data-fs/.test(blk.slice(blk.indexOf('/* 두 단추'), blk.indexOf('/* 이번 주 말씀 — '))), '⚠️ 글씨 크기 설정(data-fs)으로 갈라 위아래로 되돌리지 않는다 — 친구 「같은 줄에 나오게」(2026-12-22)');
  for (const one of [...m[1].matchAll(/(^|\n)\s*([^\n{}]+)\{/g)].flatMap((x) => x[2].split(',').map((y) => y.trim()))) assert.match(one, /^\.home-a\.ha-grid /, 'media 안의 규칙은 모두 .ha-grid 아래: ' + one);
  assert.match(blk, /\.home-a\.ha-grid \.weekly-card \.heart-ribbon \{ display: none; \}/, '「👑 마음에 둠」 리본은 뺀다(친구 「한 줄을 차지해요」)');
  assert.match(blk, /\.home-a\.ha-grid \.weekly-state \{ display: none; \}/, '「아직 안 함」 알약은 뺀다(친구)');
  assert.match(blk, /\.home-a\.ha-grid \.weekly-title\.is-ref \{ display: none; \}/, '구절 이름이 제목 자리를 채운 줄은 구절 표기와 겹쳐 뺀다');
  assert.match(blk, /\.home-a\.ha-grid \.weekly-kicks \.ha-wref \{/, '구절 표기가 「이번 주 말씀」 옆에 놓인다');
  assert.match(blk, /body:has\(\.summary-screen\.ha-grid\) \.page-header/, '맨 위 띠는 첫 화면(.ha-grid)일 때만 얇게');
});

// ── 「말씀 암송」 둘째 줄 줄이기(fitTodoSub) — 두 단추 한 줄(.ha-cta2 grid)이면 12px 까지만, 그래도 넘치면 두 줄로 ──
function runFit({ grid, clientWidth, chars }) {
  const a = APP.indexOf('function fitTodoSub() {'), b = APP.indexOf('\n}\n', a) + 3;
  assert.ok(a >= 0 && b > a, 'fitTodoSub 를 못 찾았다');
  const el = {
    style: { fontSize: '', whiteSpace: '' }, clientWidth,
    get scrollWidth() { if (this.style.whiteSpace === 'normal') return this.clientWidth; return Math.round(chars * (parseFloat(this.style.fontSize) || 14)); },
    closest: (sel) => (grid !== undefined && sel === '.ha-cta2' ? { _d: grid } : null),
  };
  const ctx = vm.createContext({ document: { querySelector: () => el }, getComputedStyle: (x) => (x === el ? { fontSize: el.style.fontSize || '14px' } : { display: x._d }), parseFloat });
  vm.runInContext(APP.slice(a, b) + '\n;this.fitTodoSub = fitTodoSub;', ctx);
  ctx.fitTodoSub();
  return el.style;
}

test('fitTodoSub — 두 단추 한 줄이면 12px 까지만 줄이고, 그래도 넘치면 10px 로 깎지 않고 원래 크기로 두 줄로 꺾는다', () => {
  const fit = runFit({ grid: 'grid', clientWidth: 139, chars: 10 });
  assert.equal(fit.fontSize, '13.5px', '한 줄에 들어갈 만큼만 줄인다');
  assert.equal(fit.whiteSpace, '');
  const wrap = runFit({ grid: 'grid', clientWidth: 90, chars: 10 });
  assert.equal(wrap.whiteSpace, 'normal', '12px 로도 안 들어가면 두 줄로');
  assert.equal(wrap.fontSize, '', '글씨는 원래 크기로(10px 까지 깎지 않는다)');
});

test('fitTodoSub — 옛 위아래(격자 아님 · .ha-cta2 가 풀린 좁은 폰)는 예전 그대로 10px 까지 줄이고 꺾지 않는다', () => {
  for (const grid of [undefined, 'contents']) {
    const s = runFit({ grid, clientWidth: 90, chars: 10 });
    assert.equal(s.fontSize, '10px', '꼭 한 줄 — 10px 까지');
    assert.equal(s.whiteSpace, '', '꺾지 않는다(친구 2026-10-12)');
  }
});

// ── 이 기기 표식(?home=grid · ?home=list · ?home=reset) — 2026-12-22 친구 「?home=grid → 원래로 돌아가려면」 ──
//   ?home=list 는 「옛 화면으로 고정」이라 켜는 날(HOME_GRID = true)에도 그 폰만 옛 화면에 남는다 — 고정을 푸는 길이 ?home=reset 이다.
//   opts.from = 날짜 문(HOME_GRID_FROM · 기본 "" = 날짜 문 없음 — 표식 · 스위치만 보는 시험) · opts.now = 가짜 오늘(로컬 시각 'YYYY-MM-DDTHH:MM:SS')
const fakeDate = (iso) => class extends Date { constructor(...a) { if (a.length) super(...a); else super(iso); } };
function runHomeParam(search, stored, homeGrid, opts = {}) {
  const a = APP.indexOf('function homeGridFromReached() {'), b = APP.indexOf('function homeBPreview()', a);
  assert.ok(a >= 0 && b > a, 'homeGridFromReached · homeGridOn · readHomePreviewParam 을 못 찾았다');
  const store = new Map(Object.entries(stored || {})), hist = [];
  const sandbox = {
    URL, location: { href: 'https://gocheok.onlybible.kr/' + search },
    localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
    history: { replaceState: (s, t, u) => hist.push(u) },
    HOME_GRID: homeGrid, HOME_GRID_FROM: opts.from || '', HOME_GRID_KEY: 'home-grid:v1', HOME_A_KEY: 'home-a-preview', HOME_B_KEY: 'home-b-preview', HOME_OLD_KEY: 'home-old-view', HOME_LAYOUT: 'a',
  };
  if (opts.now) sandbox.Date = fakeDate(opts.now);
  const ctx = vm.createContext(sandbox);
  vm.runInContext(APP.slice(a, b) + '\n;this.homeGridOn = homeGridOn; this.readHomePreviewParam = readHomePreviewParam;', ctx);
  ctx.readHomePreviewParam();
  return { store, hist, on: ctx.homeGridOn() };
}

test('?home=grid · ?home=list — 이 기기를 격자 · 옛 화면으로 고정한다(스위치보다 앞선다) · 주소에서 home 만 걷는다', () => {
  const g = runHomeParam('?home=grid&v=1', {}, false);
  assert.equal(g.store.get('home-grid:v1'), '1'); assert.equal(g.on, true, '스위치가 꺼져 있어도 이 기기는 격자');
  assert.deepEqual(g.hist, ['/?v=1']);
  const l = runHomeParam('?home=list', {}, true);
  assert.equal(l.store.get('home-grid:v1'), '0'); assert.equal(l.on, false, '스위치가 켜져 있어도 이 기기는 옛 화면(고정)');
  assert.deepEqual(l.hist, ['/']);
});

test('?home=reset — 이 기기의 격자 고정(표식)만 지운다 · 지우면 다시 스위치를 따른다 · 다른 첫 화면 표식은 건드리지 않는다', () => {
  assert.match(slice('function readHomePreviewParam() {', '\n}\n'), /h === "reset"/, '?home=reset 을 받는다');
  for (const mark of ['1', '0']) {
    for (const sw of [false, true]) {
      const x = runHomeParam('?home=reset&v=12', { 'home-grid:v1': mark, 'home-old-view': '1' }, sw);
      assert.equal(x.store.has('home-grid:v1'), false, '표식 ' + mark + ' 를 지운다');
      assert.equal(x.on, sw, '지운 뒤에는 스위치(' + sw + ')를 따른다 — 1월 1일에 켜면 이 폰도 새 화면');
      assert.equal(x.store.get('home-old-view'), '1', '다른 첫 화면 표식(?home=old)은 건드리지 않는다');
      assert.deepEqual(x.hist, ['/?v=12'], '주소에서 home 만 걷고 나머지는 둔다');
    }
  }
  const none = runHomeParam('?home=reset', {}, false);   // 표식이 없던 폰도 탈 없이
  assert.equal(none.on, false); assert.deepEqual(none.hist, ['/']);
  const plain = runHomeParam('', { 'home-grid:v1': '0' }, true);   // 주소에 home 이 없으면 아무것도 안 바꾼다
  assert.equal(plain.store.get('home-grid:v1'), '0'); assert.deepEqual(plain.hist, []);
});

// ── 날짜 문(HOME_GRID_FROM) — 새 홈이 2027-01-01 에 저절로 열린다(친구 2026-12-22 「1월 1일 오픈」 · 날짜 문 「네」) ──
const gate = (now, mark, o = {}) => runHomeParam('', mark === undefined ? {} : { 'home-grid:v1': mark }, o.sw === true, { from: o.from === undefined ? '2027-01-01' : o.from, now }).on;

test('날짜 문 — 2026-12-31 밤까지는 옛 목록 · 2027-01-01 0시부터 새 홈(표식이 없는 기기 — 성도님 폰)', () => {
  assert.equal(gate('2026-12-22T14:00:00'), false, '오늘(12/22)은 옛 목록');
  assert.equal(gate('2026-12-31T23:59:59'), false, '12/31 밤까지');
  assert.equal(gate('2027-01-01T00:00:00'), true, '1/1 0시부터');
  assert.equal(gate('2027-01-01T09:00:00'), true);
  assert.equal(gate('2027-03-15T09:00:00'), true, '그 뒤로도 계속(끝나는 날 없음 — 새해 스플래시는 2/28 까지지만 새 홈은 계속)');
});

test('날짜 문 — 이 기기 표식이 날짜보다 앞선다(?home=list 는 새해에도 옛 목록 · ?home=grid 는 열리기 전에도 새 홈)', () => {
  assert.equal(gate('2027-02-01T09:00:00', '0'), false, '옛 화면으로 고정한 폰은 새해에도 그대로');
  assert.equal(gate('2026-12-22T14:00:00', '1'), true, '미리 보기 폰은 열리기 전에도 새 홈');
  assert.equal(gate('2027-02-01T09:00:00', '1'), true);
});

test('날짜 문 — ?home=reset 으로 고정을 풀면 날짜를 따른다(열리기 전엔 옛 목록 · 열린 뒤엔 새 홈)', () => {
  const before = runHomeParam('?home=reset', { 'home-grid:v1': '1' }, false, { from: '2027-01-01', now: '2026-12-22T14:00:00' });
  assert.equal(before.on, false, '열리기 전 — 새 홈으로 고정했던 폰도 옛 목록으로');
  const after = runHomeParam('?home=reset', { 'home-grid:v1': '0' }, false, { from: '2027-01-01', now: '2027-01-02T09:00:00' });
  assert.equal(after.on, true, '?home=list 로 고정했던 폰도 reset 하면 새해에는 새 홈');
  assert.equal(after.store.has('home-grid:v1'), false);
});

test('날짜 문 — HOME_GRID_FROM 을 비우면 날짜 문이 없다(롤백) · HOME_GRID true 는 날짜와 상관없이 켠다', () => {
  assert.equal(gate('2027-06-01T09:00:00', undefined, { from: '' }), false, '날짜 문을 비우면 새해가 지나도 옛 목록');
  assert.equal(gate('2026-12-22T14:00:00', undefined, { from: '', sw: true }), true, '스위치 true 는 날짜와 상관없이');
});

test('날짜 문 — 새해 스플래시와 같은 날 함께 열린다(NEWYEAR_COPY.from === HOME_GRID_FROM · 친구 2026-12-22 「1월 1일」)', () => {
  const idx = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const sp = /window\.NEWYEAR_COPY = \{[^}]*?from: "(\d{4}-\d{2}-\d{2})"/.exec(idx);
  const gm = /^const HOME_GRID_FROM = "(\d{4}-\d{2}-\d{2})";/m.exec(APP);
  assert.ok(sp && gm, 'NEWYEAR_COPY.from · HOME_GRID_FROM 을 못 읽었다 — 이 검사가 낡았다');
  assert.equal(gm[1], sp[1], '새 홈이 열리는 날과 새해 스플래시 시작일이 다르다 — 둘은 같은 날 함께 열기로 했다(바꾸려면 친구 확인 · 이 시험과 안내 페이지도)');
  assert.equal(gm[1], '2027-01-01');
});

test('안내 페이지(guide/index.html) ② 첫 화면 — 앱과 같은 규칙(표식 → 날짜)으로 새 홈 모습이 된다 · 상수가 앱과 같다 · 사진이 있다', () => {
  const G = fs.readFileSync(path.join(__dirname, '..', 'guide', 'index.html'), 'utf8').replace(/\r\n/g, '\n');
  const gFrom = /^var HOME_GRID_FROM = "([^"]*)";/m.exec(G), gSw = /^var HOME_GRID = (true|false);/m.exec(G);
  const aFrom = /^const HOME_GRID_FROM = "([^"]*)";/m.exec(APP), aSw = /^const HOME_GRID = (true|false);/m.exec(APP);
  assert.ok(gFrom && gSw && aFrom && aSw, '상수를 못 읽었다 — 이 검사가 낡았다');
  assert.equal(gFrom[1], aFrom[1], '안내 페이지 HOME_GRID_FROM 이 앱과 다르다 — 앱 화면과 안내가 어긋난다');
  assert.equal(gSw[1], aSw[1], '안내 페이지 HOME_GRID 가 앱과 다르다');
  const gi = G.indexOf('function guideHomeGridOn() {'), gj = G.indexOf('\n}\n', gi) + 3;
  assert.ok(gi >= 0 && gj > gi, '안내 페이지의 guideHomeGridOn 을 못 찾았다');
  const guideSrc = G.slice(gi, gj);
  // 같은 규칙인지 — 날짜 · 표식 · 스위치 여러 경우에 앱과 안내 페이지가 같은 답을 내야 한다
  for (const now of ['2026-12-22T14:00:00', '2026-12-31T23:59:59', '2027-01-01T00:00:00', '2027-05-05T09:00:00']) {
    for (const mark of [undefined, '0', '1']) {
      for (const sw of [false, true]) {
        for (const from of ['2027-01-01', '']) {
          const store = new Map(mark === undefined ? [] : [['home-grid:v1', mark]]);
          const ctx = vm.createContext({ Date: fakeDate(now), HOME_GRID: sw, HOME_GRID_FROM: from, localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null) } });
          vm.runInContext(guideSrc + '\n;this.on = guideHomeGridOn();', ctx);
          const app = runHomeParam('', mark === undefined ? {} : { 'home-grid:v1': mark }, sw, { from, now }).on;
          assert.equal(ctx.on, app, '앱과 안내 페이지의 답이 다르다 — now=' + now + ' mark=' + mark + ' sw=' + sw + ' from=' + from);
        }
      }
    }
  }
  assert.match(G, /if \(guideHomeGridOn\(\)\) STEPS\[1\] = \{ img:"shots\/home-grid\.png"/, '② 걸음(STEPS[1])을 새 홈 모습으로 바꾸는 줄이 없다');
  assert.ok(fs.existsSync(path.join(__dirname, '..', 'guide', 'shots', 'home-grid.png')), 'guide/shots/home-grid.png 사진이 없다');
  assert.ok(!/바로 밑/.test(G.slice(G.indexOf('if (guideHomeGridOn())'), G.indexOf('var i = (function')) ), '새 홈 모습의 글에 「바로 밑」(옛 위아래 단추 말)이 남았다');
});

// ── 격자 다듬기(2026-12-24 · HOME_GRID_STYLE "solid" — 진한 색 아이콘 · 카드 걷기 · 작은 묶음 나란히) ──
//   읽을 것: docs/superpowers/specs/2026-12-24-home-grid-polish-design.md
//   ⚠️ 색은 묶음표(HA_GROUPS)가 아니라 따로 표 HA_HUE 에 둔다 — 다른 시험 셋이 묶음표 줄을 글자 그대로 견준다.
const HUES = ['gold', 'navy', 'green', 'gray', 'coral'];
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
  const want = { '새 소식': 'gold', '내 기록': 'gold', '매일 기도-묵상': 'navy', '함께': 'navy', '교회 생활': 'green', '암송 과정': 'green', '교회 사이트': 'gray', '새가족부': 'coral' };
  for (const [t, h] of Object.entries(want)) assert.equal(hue[t], h, '「' + t + '」 색 — 친구가 고른 색 배치(2026-12-24 · 새가족은 12-30 산호색). 바꾸려면 이 검사도 함께');
});

test('haApplyGrid — HOME_GRID_STYLE 이 "solid" 일 때만 .ha-solid 를 붙이고 묶음에 data-hue 를 단다("card" 는 12/22 흰 카드 격자 그대로)', () => {
  const s = runGrid('solid');
  assert.ok(s.root.classList.contains('ha-grid') && s.root.classList.contains('ha-solid'));
  assert.deepEqual(s.groups.map((g) => g.dataset.hue), ['gold', 'gold'], '새 소식 · 내 기록');
  const c = runGrid('card');
  assert.ok(c.root.classList.contains('ha-grid') && !c.root.classList.contains('ha-solid'), '"card" 면 .ha-solid 가 없다');
  assert.deepEqual(c.groups.map((g) => g.dataset.hue), [undefined, undefined], '"card" 면 data-hue 도 안 단다');
});

// 짝 판단 — 보이는 단추가 둘 이하인 묶음 둘이 이어지면 한 줄에 반씩(.ha-half). 따를지는 CSS 가 정한다(2026-12-24 친구 「3칸 모드 빈 자리도」 뒤로는 좁은 폰 · 큰 글씨에서도 따른다).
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

test('CSS — 격자 다듬기 덩이: 모든 규칙이 .ha-grid.ha-solid 아래 · 묶음 색 넷과 어두운 모드 짝 · color-mix 없음 · 좁은 폰은 4칸 · 큰 글씨에서도 나란히', () => {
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
  // 2026-12-24 친구 폰(폭 320px · 보통 글씨)에서 3칸으로 떨어져 빈 자리가 컸다 → 카드 여백이 없어 칸이 넓으니 좁은 폰도 4칸 · 나란히 놓기도 그대로.
  const m = /@media \(max-width: 340px\) \{([\s\S]*?)\n\}/.exec(blk);
  assert.ok(m && /\.home-a\.ha-grid\.ha-solid \.ha-card \{ grid-template-columns: repeat\(4, /.test(m[1]), '좁은 폰(340px 이하 · 보통 글씨)도 4칸 — 12/22 덩이의 3칸 줄을 누른다');
  assert.ok(m && /\.ha-group\.ha-half \.ha-card \{ grid-template-columns: repeat\(2, /.test(m[1]), '좁은 폰에서도 반쪽 묶음 안은 2칸(바로 위 4칸 줄이 누르지 않게 다시 적는다)');
  assert.match(blk, /html\[data-fs="xl"\] \.home-a\.ha-grid\.ha-solid \.ha-group\.ha-half \.ha-card \{ grid-template-columns: repeat\(2, /, '글씨 아주 크게 — 반쪽 묶음 안은 2칸(12/22 덩이의 xl 3칸 줄을 누른다)');
  assert.ok(!/grid-column: 1 \/ -1; \}[\s\S]*grid-column: 1 \/ -1; \}/.test(blk), '나란히 놓기를 되돌리는 줄(.ha-half 를 한 줄 다 쓰게)은 이제 없다 — 묶음 기본 줄 하나뿐');
  assert.ok(!/html\[data-fs="xl"\] \.home-a\.ha-grid\.ha-solid \.ha-card \{/.test(blk), '큰 글씨 3칸은 12/22 덩이의 줄이 맡는다 — 이 덩이에서 다시 정하지 않는다');
});

test('새가족부 먼저 열기 — homeGridOn 은 이 기기 표식 다음에 newYearEarly 를 본다(?home=list 가 이긴다)', () => {
  const f = slice('function homeGridOn() {', '\n}\n');
  assert.match(f, /window\.newYearEarly && window\.newYearEarly\(\)/);
  assert.ok(f.indexOf('v === "0"') < f.indexOf('newYearEarly'));
});
