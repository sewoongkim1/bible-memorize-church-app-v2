// 💬 카톡 묵상 — 카드 그림(kmDayBg)이 앱 묵상 창(app.js medDayLook)과 같은 날 같은 그림을 고르는가(2026-12-24 · 꾸러미 없음 · preflight 가 건다)
//
//   node --test tests/kakao-memo-bg.test.cjs
//
// 왜: 서버(supabase/functions/api/kakao-memo.ts)는 app.js 를 들여올 수 없어 표(KM_BG)와 고르기(kmDayBg)를 사본으로 둔다.
//   app.js 의 MED_BG · medDayLook · MED_BG_OPEN 을 고치고 사본을 잊으면 카드 그림과 묵상 창 그림이 조용히 갈린다 — 800일을 맞대어 빨개진다.
//   빨개지면 kakao-memo.ts 의 KM_BG · KM_BG_OPEN · kmDayBg 를 app.js 와 같게 고친다.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const ROOT = path.join(__dirname, '..');
const APP = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8').replace(/\r\n/g, '\n');
const SRC = fs.readFileSync(path.join(ROOT, 'supabase', 'functions', 'api', 'kakao-memo.ts'), 'utf8').replace(/\r\n/g, '\n');

const cut = (src, a, b) => { const i = src.indexOf(a); assert.ok(i >= 0, a + ' 를 못 찾았다 — 이 검사가 낡았다'); const j = src.indexOf(b, i + a.length); assert.ok(j > i, a + ' 끝을 못 찾았다'); return src.slice(i, j + b.length); };
const box = {};
vm.runInNewContext(cut(APP, 'const MED_BG = {', '\n};\n') + cut(APP, 'const MED_FONTS = [', '\n];\n') + cut(APP, 'function medDayLook(day) {', '\n}\n')
  + '\nthis.MED_BG = MED_BG; this.medDayLook = medDayLook;', box);
const S = SRC.indexOf('// ── 카톡 묵상 — 순수 함수 (여기부터) ──');
const E = SRC.indexOf('// ── 카톡 묵상 — 순수 함수 (여기까지) ──');
assert.ok(S >= 0 && E > S, 'kakao-memo.ts 에서 순수 구간 표식을 못 찾았다');
const ctx = vm.createContext({ crypto: globalThis.crypto, TextEncoder, TextDecoder, atob, btoa, AbortSignal, URLSearchParams });
const K = vm.runInContext(SRC.slice(S, E).replace(/^export /gm, '') + '\n;({ KM_BG, KM_BG_OPEN, kmYmdDay, kmDayBg })', ctx);
const J = (x) => JSON.parse(JSON.stringify(x));
const dayOf = (s) => Math.floor(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 86400000);   // app.js kstDayNumber 와 같은 셈
const ymdOf = (d) => new Date(d * 86400000).toISOString().slice(0, 10);

test('표 — KM_BG 는 app.js MED_BG 와 같다 · KM_BG_OPEN 은 MED_BG_OPEN 과 같다 · 그림 파일이 있다', () => {
  assert.deepEqual(J(K.KM_BG), J(box.MED_BG), 'app.js MED_BG 를 고쳤으면 kakao-memo.ts KM_BG 사본도');
  const m = /const MED_BG_OPEN = (true|false);/.exec(APP);
  assert.ok(m, 'app.js 에서 MED_BG_OPEN 을 못 찾았다 — 이 검사가 낡았다');
  assert.equal(K.KM_BG_OPEN, m[1] === 'true', 'MED_BG_OPEN 을 바꿨으면 KM_BG_OPEN 도');
  for (const id of Object.values(J(K.KM_BG)).flat()) assert.ok(fs.existsSync(path.join(ROOT, 'img', 'share', id + '.webp')), id + '.webp 가 없다 — 카드 그림이 깨진다');
});

test('kmYmdDay — 앱 셈과 같다 · 꼴이 틀리거나 없는 날이면 null', () => {
  for (const s of ['1970-01-01', '2026-12-24', '2027-01-01', '2028-02-29', '2026-11-23']) assert.equal(K.kmYmdDay(s), dayOf(s), s);
  for (const s of ['2026-13-01', '2026-02-30', '2027-02-29', '20261224', '2026/12/24', '2026-1-01', '', null, 20261224, '0000-01-01'])
    assert.equal(K.kmYmdDay(s), null, JSON.stringify(s));
});

test('kmDayBg — 800일 동안 앱 medDayLook 과 같은 그림(성탄 11/23~12/31 두 번 · 철 바뀌는 날 포함) · 날 수가 아니면 첫 그림', () => {
  const want = (d) => (K.KM_BG_OPEN ? box.medDayLook(d).bg : J(K.KM_BG).all[0]);
  const check = (from, n) => { for (let d = from; d < from + n; d++) assert.equal(K.kmDayBg(d), want(d), ymdOf(d) + ' 그림이 앱과 다르다'); };
  check(dayOf('2026-01-01'), 800);                      // 2026-01-01 ~ 2028-03-10 — 성탄 2026 · 2027 · 철 바뀌는 날 여럿
  check(Math.floor(Date.now() / 86400000) - 400, 800);  // 오늘 앞뒤 — 해가 바뀌어도 시험이 낡지 않게
  assert.equal(K.kmDayBg(K.kmYmdDay('2026-12-24')), want(dayOf('2026-12-24')), '쓰는 꼴 그대로 — kmDayBg(kmYmdDay(med.date))');
  for (const v of [null, undefined, NaN, 1.5, '20000']) assert.equal(K.kmDayBg(v), J(K.KM_BG).all[0], JSON.stringify(v));
});
