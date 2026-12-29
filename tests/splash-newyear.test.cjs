// 새해 스플래시 두 판(② 빛 · ③ 크림 · 2026-12-22 친구 「스플래시도 변경 · 두 판 다 · 2027 표어와 말씀」) — preflight 가 건다
//
//   node --test tests/splash-newyear.test.cjs
//
// 스플래시는 app.js 보다 먼저 떠야 해서 index.html 인라인 스크립트가 #splash 에 판 클래스(ny-a · ny-b)와 문구를 칠한다.
//   · 문구·기간은 한 곳(NEWYEAR_COPY) — 표어·말씀은 친구가 알려 주면 그 줄만 바꾼다.
//   · 기간(from~until)이 아니면 아무것도 안 붙는다 = 옛 스플래시 그대로(자동 복귀). ?splash=a|b|off 로 이 기기만 미리 보기(기간 앞에서도 · until 뒤에는 안 보인다).
// 읽을 것: docs/superpowers/specs/2026-12-22-newyear-home-splash-design.md
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const HTML = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').replace(/\r\n/g, '\n');
const CSS = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8').replace(/\r\n/g, '\n');
const between = (a, b) => { const i = HTML.indexOf(a), j = HTML.indexOf(b, i + a.length); assert.ok(i >= 0 && j > i, a + ' 를 못 찾았다 — 이 검사가 낡았다'); return HTML.slice(i + a.length, j); };
const CONFIG = between('/* ny-config:begin */', '/* ny-config:end */');
const RUN = between('/* ny-run:begin */', '/* ny-run:end */');

// 가짜 화면 — #splash 와 그 안의 .ny-year · .ny-motto · .ny-verse · .ny-ref
function world({ date = '2027-01-10', search = '', stored = null, cfg = {}, throwLS = false } = {}) {
  const kids = {};
  for (const k of ['.ny-year', '.ny-motto', '.ny-verse', '.ny-ref']) kids[k] = { textContent: '', hidden: true };
  const cls = new Set();
  const splash = {
    get className() { return [...cls].join(' '); },
    set className(v) { cls.clear(); String(v).split(/\s+/).filter(Boolean).forEach((c) => cls.add(c)); },
    classList: { add: (c) => cls.add(c), contains: (c) => cls.has(c) },
    querySelector: (sel) => kids[sel] || null,
  };
  const store = {};
  if (stored) store['splash-ny:v2'] = stored;
  const [Y, M, D] = date.split('-').map(Number);
  class FakeDate extends Date { constructor(...a) { super(...(a.length ? a : [Y, M - 1, D, 12, 0, 0])); } }
  const ctx = vm.createContext({
    window: {}, Date: FakeDate,
    document: { getElementById: (id) => (id === 'splash' ? splash : null) },
    location: { search },
    localStorage: throwLS
      ? { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } }
      : { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
  });
  vm.runInContext(CONFIG, ctx);
  Object.assign(ctx.window.NEWYEAR_COPY, cfg);
  vm.runInContext(RUN, ctx);
  return { cls: [...cls].sort(), kids, store, c: ctx.window.NEWYEAR_COPY, y: ctx.window.YEAR_MOTTO };
}

test('NEWYEAR_COPY — 켜짐 · 기간(from~until)이 날짜 꼴 · 표어와 말씀 칸이 있다', () => {
  const w = world();
  assert.equal(w.c.on, true);
  assert.match(w.c.from, /^\d{4}-\d{2}-\d{2}$/); assert.match(w.c.until, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(w.c.from < w.c.until, '시작이 끝보다 앞');
  for (const k of ['year', 'motto', 'verse', 'ref']) assert.equal(typeof w.c[k], 'string', k + ' 칸');
  assert.ok(w.c.motto.length > 0 && w.c.verse.length > 0, '표어 · 말씀은 비어 있지 않다(임시 문구라도)');
});

test('기간 안 — 기본은 줄기(ny-c) · 연도 · 표어 · 말씀 · 구절이 칠해진다', () => {
  const w = world({ date: '2027-01-10' });
  assert.deepEqual(w.cls, ['ny-c', 'ny-has-verse']);
  assert.equal(w.kids['.ny-year'].textContent, w.c.year); assert.equal(w.kids['.ny-year'].hidden, false);
  assert.equal(w.kids['.ny-motto'].textContent, w.y.mottoNarrow); assert.equal(w.kids['.ny-motto'].hidden, false);
  assert.equal(w.kids['.ny-verse'].textContent, w.y.verseNarrow);
  assert.equal(w.kids['.ny-ref'].textContent, w.c.ref);
});

test('기간 앞 · 뒤 — 아무것도 안 붙는다(옛 스플래시 그대로 · 자동 복귀)', () => {
  const c = world().c;
  assert.deepEqual(world({ date: '2026-12-31' }).cls, [], 'from 하루 전');
  assert.deepEqual(world({ date: c.from }).cls, ['ny-c', 'ny-has-verse'], 'from 당일부터');
  assert.deepEqual(world({ date: c.until }).cls, ['ny-c', 'ny-has-verse'], 'until 당일까지');
  assert.deepEqual(world({ date: '2027-03-01' }).cls, [], 'until 지난 뒤');
  assert.equal(world({ date: '2027-03-01' }).kids['.ny-year'].hidden, true, '칸도 숨은 채');
});

test('스위치 on:false — 기간 안이어도 안 붙는다', () => {
  assert.deepEqual(world({ cfg: { on: false } }).cls, []);
});

test('?splash=b — ③ 크림으로 보고 이 기기에 기억 · 기간 앞에서도 미리 볼 수 있다', () => {
  const w = world({ date: '2026-12-23', search: '?splash=b' });
  assert.deepEqual(w.cls, ['ny-b', 'ny-has-verse']);
  assert.equal(w.store['splash-ny:v2'], 'b');
  const w2 = world({ date: '2027-01-10', stored: 'b' });   // 주소 없이 다시 열어도
  assert.deepEqual(w2.cls, ['ny-b', 'ny-has-verse']);
});

test('?splash=a · off — a 는 ②, off 는 끄기(기억) · until 이 지나면 미리 보기 표식이 있어도 안 보인다', () => {
  assert.deepEqual(world({ search: '?x=1&splash=a' }).cls, ['ny-a', 'ny-has-verse']);
  const off = world({ search: '?splash=off' });
  assert.deepEqual(off.cls, []); assert.equal(off.store['splash-ny:v2'], 'off');
  assert.deepEqual(world({ date: '2027-01-10', stored: 'off' }).cls, []);
  assert.deepEqual(world({ date: '2027-03-01', stored: 'b' }).cls, [], 'until 뒤에는 표식이 있어도 옛 스플래시');
});

test('말씀이 비어 있으면 옛 말씀(.splash-sub)을 그대로 둔다 · 저장소가 막혀도 죽지 않는다', () => {
  const w = world({ cfg: { verse: '', ref: '' } });
  assert.deepEqual(w.cls, ['ny-c'], 'ny-has-verse 가 없어야 옛 말씀이 안 숨는다');
  assert.equal(w.kids['.ny-verse'].hidden, true);
  assert.deepEqual(world({ throwLS: true }).cls, ['ny-c', 'ny-has-verse']);
});

test('index.html — 칸 넷(.ny-year · .ny-motto · .ny-verse · .ny-ref)이 처음에는 hidden · 옛 요소와 판 표식(splash-ver)은 그대로', () => {
  const sp = between('<div id="splash">', '</div>\n  <script>');
  for (const c of ['ny-year', 'ny-motto', 'ny-verse', 'ny-ref']) assert.match(sp, new RegExp('class="' + c + '" hidden'), c + ' 칸');
  for (const c of ['splash-inner', 'splash-title', 'splash-sub', 'splash-ver', 'splash-denom']) assert.ok(sp.includes(c), c + ' 가 남아 있어야 한다(옛 스플래시 · bump.py · 아이폰 앱)');
  assert.match(sp, /id="splash-logo"/);
  assert.match(HTML, /class="splash-ver">v\d+\.\d{3}</, 'bump.py 가 읽는 꼴');
  assert.ok(HTML.indexOf('window.__splashStart') > 0, '최소 노출 시간 장치는 그대로');
});

test('CSS — 두 판 규칙은 #splash.ny-a / .ny-b 아래에만 걸린다(클래스가 없으면 옛 스플래시) · 움직임 줄이기 존중', () => {
  const a = CSS.indexOf('/* 새해 스플래시('), b = CSS.indexOf('/* ── 새해 스플래시 끝', a);
  assert.ok(a >= 0 && b > a, '새해 스플래시 CSS 덩이(시작 · 끝 표시)를 못 찾았다');
  const blk = CSS.slice(a, b);
  const sels = [...blk.matchAll(/(^|\n)([^\n{}@/][^{}]*)\{/g)].map((m) => m[2].trim());
  assert.ok(sels.length >= 14, '규칙을 못 읽었다');
  for (const s of sels) for (const one of s.split(',').map((x) => x.trim())) assert.match(one, /#splash\.ny-[abc]|\.ny-(year|motto|verse|ref|stem|church)|\.ny-has-verse/, '덩이의 규칙은 새해 클래스 아래여야 한다: ' + one);
  assert.match(blk, /prefers-reduced-motion/, '움직임 줄이기(reduced-motion) 규칙');
  assert.match(blk, /@keyframes nyGlow/);
});

// 올해 표어 · 말씀(YEAR_MOTTO · 2026-12-27) — 날짜 문
function mottoWorld(date, search = '') {
  const el = { '.splash-title': { textContent: '옛 표어' }, '.splash-sub': { textContent: '옛 말씀', style: {} } }, top = { textContent: '옛 표어' }, head = new Set();
  const [Y, M, D] = date.split('-').map(Number);
  class FakeDate extends Date { constructor(...a) { super(...(a.length ? a : [Y, M - 1, D, 0, 0, 5])); } }
  const ctx = vm.createContext({ window: {}, Date: FakeDate, location: { search },
    document: { getElementById: () => ({ querySelector: (q) => el[q] }), querySelector: (q) => (q === '.tagline-main' ? top : q === '.page-header' ? { classList: head } : null) } });
  for (const code of [CONFIG, between('/* motto-run:begin */', '/* motto-run:end */'), between('/* motto-top:begin */', '/* motto-top:end */')]) vm.runInContext(code, ctx);
  return { now: ctx.window.MOTTO_NOW, y: ctx.window.YEAR_MOTTO, ny: ctx.window.NEWYEAR_COPY, title: el['.splash-title'].textContent, sub: el['.splash-sub'].textContent, top: top.textContent, stem: head.has('mt-stem') };
}

test('YEAR_MOTTO — from 전날까지는 옛 표어, 당일부터 스플래시 · 맨 위 띠가 함께 바뀐다(until 뒤에도)', () => {
  const a = mottoWorld('2026-12-31');
  assert.deepEqual([a.now, a.title, a.sub, a.top], [undefined, '옛 표어', '옛 말씀', '옛 표어']);
  for (const d of ['2027-01-01', '2027-03-01']) {
    const b = mottoWorld(d);
    assert.deepEqual([b.title, b.sub, b.top], [b.y.motto, b.y.verse, b.y.motto], d);
  }
  assert.ok(mottoWorld('2026-12-28', '?motto=2027').now, '미리 보기');
  assert.equal(mottoWorld('2026-12-28', '?motto=2026').now, undefined);
});

test('YEAR_MOTTO — 새해 스플래시와 같은 문구 · 같은 날 · app.js 도 여기서 읽는다', () => {
  const { y, ny } = mottoWorld('2027-01-01');
  for (const k of ['from', 'year', 'motto', 'verse', 'ref']) assert.equal(ny[k], y[k], k);
  const APP = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.match(APP, /const SHARE_TITLE = .*window\.MOTTO_NOW/); assert.match(APP, /const mn = window\.MOTTO_NOW;/);
});

test('줄기 판(ny-c) — 좁은 줄바꿈은 글자가 원문과 같다 · 옛 미리 보기 표식은 새 기본을 막지 않는다', () => {
  const { y } = world(), flat = (v) => v.replace(/\s+/g, ' ');
  assert.equal(flat(y.mottoNarrow), flat(y.motto)); assert.equal(flat(y.verseNarrow), flat(y.verse));
  assert.deepEqual(world({ date: '2026-12-28', search: '?splash=c' }).cls, ['ny-c', 'ny-has-verse']);
  assert.equal(world({ search: '?splash=a' }).kids['.ny-verse'].textContent, y.verse, '다른 판은 원래 줄바꿈');
  assert.ok(!RUN.includes('splash-ny:v1"'), 'v1 표식을 읽지 않는다');
});

test('맨 위 띠 줄기 밑선(mt-stem) — 표어와 같은 날 붙고 한 해 내내 간다 · 그 전에는 안 붙는다', () => {
  assert.equal(mottoWorld('2026-12-31').stem, false);
  for (const d of ['2027-01-01', '2027-03-01', '2027-12-31']) assert.equal(mottoWorld(d).stem, true, d);
  assert.match(CSS, /\n\.top-stem \{ display: none; \}/, '클래스가 없으면 안 보인다');
});

// 새가족부 먼저 열기(2026-12-30 친구) — 환영카드 메뉴 권한이 있는 기기는 새해 전에도 새 첫 화면 · 스플래시 · 표어
function early(ls, date = '2026-12-30') {
  const kids = {}, cls = new Set(), el = { '.splash-title': { textContent: '옛 표어' }, '.splash-sub': { textContent: '옛 말씀', style: {} } };
  for (const k of ['.ny-year', '.ny-motto', '.ny-verse', '.ny-ref']) kids[k] = { textContent: '', hidden: true };
  const splash = { get className() { return [...cls].join(' '); }, set className(v) { cls.clear(); String(v).split(/\s+/).filter(Boolean).forEach((c) => cls.add(c)); },
    querySelector: (s) => kids[s] || el[s] || null };
  const [Y, M, D] = date.split('-').map(Number);
  class FakeDate extends Date { constructor(...a) { super(...(a.length ? a : [Y, M - 1, D, 12, 0, 0])); } }
  const ctx = vm.createContext({ window: {}, Date: FakeDate, location: { search: '' }, document: { getElementById: () => splash },
    localStorage: { getItem: (k) => (k in ls ? ls[k] : null), setItem() {} } });
  for (const code of [CONFIG, between('/* motto-run:begin */', '/* motto-run:end */'), RUN]) vm.runInContext(code, ctx);
  return { early: ctx.window.newYearEarly(), cls: [...cls].sort(), motto: !!ctx.window.MOTTO_NOW };
}
const who = (keys, uid = 'u1') => ({ 'memorize-user': JSON.stringify({ name: '시험', user_id: 'u1' }), 'menu-list': JSON.stringify({ uid, keys }) });

test('새가족부 먼저 열기 — welcome 권한이 있으면 새해 전에도 스플래시 · 표어가 새것', () => {
  assert.deepEqual(early(who(['welcome'])), { early: true, cls: ['ny-c', 'ny-has-verse'], motto: true });
});
test('새가족부 먼저 열기 — 권한이 없거나 · 남의 기록이거나 · 기록이 없으면 그대로', () => {
  for (const ls of [who(['other']), who(['welcome'], 'u2'), {}, { 'memorize-user': 'x', 'menu-list': 'y' }]) {
    assert.deepEqual(early(ls), { early: false, cls: [], motto: false });
  }
});
