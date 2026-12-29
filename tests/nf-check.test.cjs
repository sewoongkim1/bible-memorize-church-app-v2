// 새가족 교육현황 — 서버 규칙(가짜 db). 지어낸 이름만.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'functions', 'api', 'nf-check.ts'), 'utf8').replace(/\r\n/g, '\n');
const F = vm.runInContext(SRC.replace(/^export /gm, '') + '\n;({ nfCheckAction })', vm.createContext({}));
const J = (x) => JSON.parse(JSON.stringify(x));
const NOW = Date.parse('2026-12-29T16:00:00Z');   // 한국은 12-30
const P1 = '11111111-1111-4111-8111-111111111111', P2 = '22222222-2222-4222-8222-222222222222';
const P3 = '33333333-3333-4333-8333-333333333333', P4 = '44444444-4444-4444-8444-444444444444';
const P5 = '55555555-5555-4555-8555-555555555555';

function mkDb(t) {
  return { from(name) {
    const rows = t[name] || (t[name] = []);
    const where = [];
    const q = {
      select() { return q; },
      eq(c, v) { where.push((r) => r[c] === v); return q; },
      is(c, v) { where.push((r) => (r[c] ?? null) === v); return q; },
      in(c, v) { where.push((r) => v.includes(r[c])); return q; },
      gte(c, v) { where.push((r) => r[c] >= v); return q; },
      upsert(v) { const old = rows.find((r) => r.person_id === v.person_id); if (old) Object.assign(old, v); else rows.push(Object.assign({}, v)); return Promise.resolve({ error: null }); },
      maybeSingle() { return Promise.resolve({ data: hit()[0] || null, error: null }); },
      then(res) { res({ data: hit(), error: null }); },
    };
    const hit = () => rows.filter((r) => where.every((f) => f(r)));
    return q;
  } };
}
const person = (id, name, card, seq, extra) => Object.assign({ id, name, card_id: card, seq, relation: seq === 1 ? '본인' : '자녀', helper_id: null, target: true, stopped_at: null }, extra || {});
function mk({ me = '마섬김', guard } = {}) {
  const t = {
    nf_cards: [{ id: 'c1', reg_date: '2026-12-27' }, { id: 'c2', reg_date: '2026-12-06' }, { id: 'old', reg_date: '2025-01-05' }],
    nf_guides: [{ card_id: 'c1', seq: 1, name: '아인도' }],
    nf_people: [person(P1, '가새로', 'c1', 1, { helper_id: 'h1' }), person(P2, '가아이', 'c1', 2, { target: false }),
      person(P3, '나남편', 'c1', 3, { stopped_at: '2026-12-28' }), person(P4, '다새로', 'c2', 1, { helper_id: 'h2' }),
      person(P5, '라새로', 'c2', 2)],
    nf_helpers: [{ id: 'h1', name: '마섬김', resting: false }, { id: 'h2', name: '바섬김', resting: false }],
    app_menu_access: [{ menu_key: 'welcome', kakao_key: 'KK', user_id: 'u1' }],
    users: [{ id: 'u1', name: me }],
    nf_app_checks: [],
  };
  const deps = { db: mkDb(t), now: () => NOW, guard: guard || (async () => ({ ok: true, who: 'KK' })) };
  return { t, deps };
}
const names = (r) => J(r).families.map((f) => f.people.map((p) => p.name));

test('권한이 없으면 읽기도 쓰기도 없다', async () => {
  const s = mk({ guard: async () => ({ ok: false, error: 'denied' }) });
  for (const a of ['nfCheckList', 'nfCheckSet']) {
    assert.deepEqual(J(await F.nfCheckAction(a, { person_id: P1, field: 'done', on: true }, s.deps)), { ok: false, error: 'denied' });
  }
  assert.equal(s.t.nf_app_checks.length, 0);
});

test('목록 — 최근 1년 가족 전원(멈춘 분 빼고) · 내 이름 · 섬김이 · 인도자 · 번호는 안 나간다', async () => {
  const s = mk();
  s.t.nf_people.push(person('66666666-6666-4666-8666-666666666666', '옛새로', 'old', 1));
  const r = await F.nfCheckAction('nfCheckList', {}, s.deps);
  assert.deepEqual(names(r), [['가새로', '가아이'], ['다새로', '라새로']]);
  assert.equal(J(r).me, '마섬김');
  const f = J(r).families[0];
  assert.deepEqual(Object.keys(f).sort(), ['guides', 'people', 'regDate']);
  assert.deepEqual(f.guides, ['아인도']);
  assert.deepEqual(Object.keys(f.people[0]).sort(), ['classOn', 'doneOn', 'helper', 'id', 'learningOn', 'name', 'registeredOn', 'relation']);
  assert.equal(f.people[0].helper, '마섬김');
  assert.equal(JSON.stringify(r).includes('card_id'), false);
});

test('체크 — 진행중과 완료는 하나만 · 통합교육은 따로 · 날은 한국 날 · 이름을 남긴다', async () => {
  const s = mk();
  const set = (field, on) => F.nfCheckAction('nfCheckSet', { person_id: P2, field, on }, s.deps);
  assert.deepEqual(J(await set('learning', true)), { ok: true, learningOn: '2026-12-30', doneOn: '', classOn: '', registeredOn: '' });
  await set('class', true);
  assert.deepEqual(J(await set('done', true)), { ok: true, learningOn: '', doneOn: '2026-12-30', classOn: '2026-12-30', registeredOn: '' });
  assert.deepEqual(J(await set('done', false)), { ok: true, learningOn: '', doneOn: '', classOn: '2026-12-30', registeredOn: '' });
  assert.equal(s.t.nf_app_checks.length, 1);
  assert.equal(s.t.nf_app_checks[0].updated_by, '마섬김');
});

test('목록 밖의 분(멈춤 · 1년 넘음) · 모르는 칸은 못 쓴다', async () => {
  const s = mk();
  const OLD = '66666666-6666-4666-8666-666666666666';
  s.t.nf_people.push(person(OLD, '옛새로', 'old', 1));
  for (const b of [{ person_id: OLD, field: 'done', on: true }, { person_id: P3, field: 'done', on: true },
    { person_id: P1, field: 'cert', on: true }, { person_id: P1, field: 'done', on: 'yes' }]) {
    assert.deepEqual(J(await F.nfCheckAction('nfCheckSet', b, s.deps)), { ok: false, error: 'bad-op' });
  }
  assert.equal(s.t.nf_app_checks.length, 0);
});

test('조회 — 섬김이 · 이름(새가족·인도자) · 상태', () => {
  const C = fs.readFileSync(path.join(__dirname, '..', 'js', 'nf-check.js'), 'utf8');
  const G = vm.runInContext(C + '\n;({ nfFilter })', vm.createContext({}));
  const who = (name, helper, extra) => Object.assign({ name, helper, learningOn: '', doneOn: '', classOn: '', registeredOn: '' }, extra || {});
  const fam = [
    { guides: ['아인도'], people: [who('가새로', '마섬김', { doneOn: 'd' }), who('가아이', '')] },
    { guides: [], people: [who('다새로', '바섬김', { learningOn: 'd', classOn: 'd' })] },
  ];
  const got = (q) => J(G.nfFilter(fam, Object.assign({ helper: '', name: '', state: '' }, q))).map((f) => f.people.map((p) => p.name));
  assert.deepEqual(got({}), [['가새로', '가아이'], ['다새로']]);
  assert.deepEqual(got({ helper: '마 섬' }), [['가새로', '가아이']]);
  assert.deepEqual(got({ name: '아인' }), [['가새로', '가아이']]);
  assert.deepEqual(got({ name: '다새' }), [['다새로']]);
  assert.deepEqual(got({ state: 'done' }), [['가새로']]);
  assert.deepEqual(got({ state: 'class' }), [['다새로']]);
  assert.deepEqual(got({ state: 'none' }), [['가아이']]);
  fam[0].people[1].registeredOn = 'd';
  assert.deepEqual(got({ state: 'registered' }), [['가아이']]);
  assert.deepEqual(got({ state: 'none' }), []);
  assert.deepEqual(got({ helper: '바섬김', state: 'done' }), []);
});
