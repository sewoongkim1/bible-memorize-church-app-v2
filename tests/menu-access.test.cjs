// 메뉴 권한 — 서버 규칙(가짜 db · 가짜 카카오). 꾸러미를 쓰지 않는다.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'functions', 'api', 'menu-access.ts'), 'utf8').replace(/\r\n/g, '\n');
const F = vm.runInContext(SRC.replace(/^export /gm, '') + '\n;({ maAction, maGuard, maSealState, maOpenState, MA_ACTION_NAMES })',
  vm.createContext({ crypto: globalThis.crypto, TextEncoder, TextDecoder, atob, btoa, URLSearchParams, AbortSignal }));
const J = (x) => JSON.parse(JSON.stringify(x));
const UID = '11111111-1111-4111-8111-111111111111';
const NONCE = 'a'.repeat(32), OTHER = 'b'.repeat(32), T0 = 1700000000000, KEY = 'k'.repeat(40);

function mkDb(t) {
  return { from(name) {
    const rows = t[name] || (t[name] = []);
    let op = 'select', patch = null; const where = [];
    const q = {
      select() { return q; }, order() { return q; },
      eq(c, v) { where.push([c, v]); return q; },
      lt(c, v) { where.push([c, v, 'lt']); return q; },
      insert(r) { rows.push(Object.assign({ id: rows.length + 1 }, r)); return Promise.resolve({ error: null }); },
      delete() { op = 'delete'; return q; },
      update(p) { op = 'update'; patch = p; return q; },
      maybeSingle() { return Promise.resolve({ data: hit()[0] || null, error: null }); },
      then(res) {
        const h = hit();
        if (op === 'delete') h.forEach((r) => rows.splice(rows.indexOf(r), 1));
        if (op === 'update') h.forEach((r) => Object.assign(r, patch));
        res({ data: h, error: null });
      },
    };
    const hit = () => rows.filter((r) => where.every(([c, v, op2]) => (op2 === 'lt' ? r[c] < v : r[c] === v)));
    return q;
  } };
}
function mk(door, over) {
  const t = { app_config: [{ key: 'menuAccess', value: door }], app_menus: [{ key: 'test', label: '권한 시험', sort: 0, test_only: false }] };
  let now = T0;
  const env = { MENU_ACCESS_SECRET: KEY, KAKAO_MEMO_REST_KEY: 'r', KAKAO_MEMO_CLIENT_SECRET: 's', KAKAO_MEMO_REDIRECT: 'https://x/kakao/' };
  const deps = Object.assign({
    db: mkDb(t), storeUid: (v) => (v === UID ? UID : ''), lifeDeviceOk: async () => true,
    ministryTesterIds: async () => new Set(), env: (k) => env[k] || '', now: () => now,
    fetch: async (u) => ({ status: 200, json: async () => (String(u).includes('/oauth/token') ? { access_token: 'a' } : { id: 12345 }) }),
  }, over || {});
  return { t, deps, tick: (ms) => { now += ms; } };
}
const act = (s, name, body) => F.maAction(name, body, s.deps);
async function verify(s) {
  const st = await act(s, 'menuAuthStart', { user_id: UID, menu: 'test', nonce: NONCE });
  const state = new URL(st.url).searchParams.get('state');
  return await act(s, 'menuAuthFinish', { code: 'c', state, nonce: NONCE });
}

test('문 — 닫힘 · 모름 · 명단 밖은 닫힘', async () => {
  for (const door of ['off', undefined, 'yes']) {
    const s = mk(door);
    assert.deepEqual(J(await act(s, 'menuList', { user_id: UID })), { ok: true, menus: [] });
    assert.equal((await act(s, 'menuAuthStart', { user_id: UID, menu: 'test', nonce: NONCE })).error, 'closed');
    assert.equal((await F.maGuard({ user_id: UID }, 'test', s.deps)).error, 'closed');
  }
  assert.deepEqual(J((await act(mk('test'), 'menuList', { user_id: UID })).menus), []);
});

test('state — 다른 기기 · 만료 · 위조', async () => {
  const s = await F.maSealState({ menu: 'test', nonce: NONCE, iat: T0 }, KEY);
  assert.equal((await F.maOpenState(s, KEY, T0, NONCE)).menu, 'test');
  assert.equal((await F.maOpenState(s, KEY, T0, OTHER)).error, 'other-device');
  assert.equal((await F.maOpenState(s, KEY, T0 + 16 * 60000, NONCE)).error, 'expired');
  assert.equal((await F.maOpenState(s + '0', KEY, T0, NONCE)).error, 'bad-state');
});

test('흐름 — 확인 → 요청 → 승인 → 통과 → 빼면 막힘 → 30일 뒤 다시 확인', async () => {
  const s = mk('on');
  assert.equal((await F.maGuard({ user_id: UID }, 'test', s.deps)).error, 'verify');
  const f = await verify(s);
  assert.equal(f.ok, true);
  const b = { user_id: UID, menu: 'test', menu_device: f.token };
  assert.equal((await act(s, 'menuState', b)).state, 'none');
  assert.equal((await F.maGuard(b, 'test', s.deps)).error, 'denied');
  assert.equal((await act(s, 'menuRequest', b)).state, 'pending');
  assert.equal((await act(s, 'menuRequest', b)).state, 'pending');
  assert.equal(s.t.app_menu_access.length, 1);
  assert.equal((await F.maGuard(b, 'test', s.deps)).error, 'denied');
  s.t.app_menu_access[0].status = 'active';
  assert.equal((await act(s, 'menuState', b)).state, 'ok');
  const g = await F.maGuard(b, 'test', s.deps);
  assert.equal(g.ok, true);
  assert.equal(g.who, s.t.app_menu_access[0].kakao_key, '통과 값의 who 는 서버 안에서만 쓴다');
  assert.deepEqual(J(await act(s, 'menuTestData', b)), { ok: true, message: '권한이 확인됐어요' }, 'who 를 응답에 싣지 않는다');
  assert.equal((await act(s, 'menuTestData', b)).ok, true);
  s.t.app_menu_access.length = 0;
  assert.equal((await F.maGuard(b, 'test', s.deps)).error, 'denied');
  s.tick(31 * 86400000);
  assert.equal((await act(s, 'menuState', b)).state, 'verify');
});

test('요청 — 확인 번호를 안 지난 기기는 pin-needed', async () => {
  const s = mk('on', { lifeDeviceOk: async () => false });
  const f = await verify(s);
  assert.equal((await act(s, 'menuRequest', { user_id: UID, menu: 'test', menu_device: f.token })).error, 'pin-needed');
});

test('응답과 표 — user_id · kakao_key · 회원번호가 새지 않는다 · unlink 를 부르지 않는다', async () => {
  const s = mk('on');
  const f = await verify(s);
  const b = { user_id: UID, menu: 'test', menu_device: f.token };
  const out = JSON.stringify([f, await act(s, 'menuRequest', b), await act(s, 'menuState', b), await act(s, 'menuList', b)]);
  for (const bad of [UID, '12345', 'kakao_key', s.t.app_menu_access[0].kakao_key]) assert.ok(!out.includes(bad), bad);
  assert.ok(!JSON.stringify(s.t.app_menu_devices).includes(f.token), '토큰 원문을 저장하지 않는다');
  assert.ok(!SRC.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n').includes('unlink'));
});

test('30일 지난 기기 줄은 다음 확인 때 지운다', async () => {
  const s = mk('on');
  await verify(s);
  s.tick(31 * 86400000);
  await verify(s);
  assert.equal(s.t.app_menu_devices.length, 1);
});

test('콜백 — kakao/ 는 mn. state 를 menu.html 로 넘기기만 한다', async () => {
  const gone = [];
  const el = () => ({ classList: { add() {} } });
  const ctx = vm.createContext({ window: {}, URLSearchParams, localStorage: { getItem: () => null },
    location: { search: '?code=c&state=mn.x.y', pathname: '/kakao/', replace: (u) => gone.push(u) },
    document: { documentElement: el(), addEventListener() {} }, fetch: () => { throw new Error('부르면 안 된다'); } });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'kakao', 'kakao.js'), 'utf8'), ctx);
  await vm.runInContext('kmcbMain()', ctx);
  assert.deepEqual(gone, ['menu.html?code=c&state=mn.x.y']);
});

test('콜백 — menu.js 는 nonce 를 실어 menuAuthFinish 를 부르고 토큰을 남긴다', async () => {
  const store = { 'menu-nonce': NONCE }, sent = [], cleared = [], els = {};
  const ctx = vm.createContext({
    window: { SUPA: { URL: 'u', ANON: 'a' } }, URLSearchParams,
    location: { search: '?code=c&state=mn.x.y', pathname: '/kakao/menu.html' }, history: { replaceState: (a, b, u) => cleared.push(u) },
    localStorage: { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } },
    document: { addEventListener() {}, getElementById: (i) => els[i] || (els[i] = { textContent: '', hidden: true }) },
    fetch: async (u, o) => { sent.push(JSON.parse(o.body)); return { json: async () => ({ ok: true, token: 't'.repeat(64), menu: 'test' }) }; },
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'kakao', 'menu.js'), 'utf8'), ctx);
  await vm.runInContext('mncbMain()', ctx);
  assert.deepEqual(cleared, ['/kakao/menu.html'], '주소의 code 를 먼저 지운다');
  assert.equal(sent[0].action, 'menuAuthFinish');
  assert.equal(sent[0].nonce, NONCE);
  assert.equal(store['menu-device'], 't'.repeat(64));
  assert.equal(store['menu-nonce'], undefined);
  assert.equal(els['mncb-back'].hidden, false);
});
