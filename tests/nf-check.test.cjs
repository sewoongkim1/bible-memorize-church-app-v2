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
    nf_cards: [{ id: 'c1', reg_date: '2026-12-27' }, { id: 'c2', reg_date: '2026-12-06' }],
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

test('목록 — 나에게 배정된 분의 카드 가족 전원(대상 아닌 분 포함 · 멈춘 분 빼고) · 번호는 안 나간다', async () => {
  const r = await F.nfCheckAction('nfCheckList', {}, mk().deps);
  assert.deepEqual(names(r), [['가새로', '가아이']]);
  const p = J(r).families[0].people[0];
  assert.deepEqual(Object.keys(p).sort(), ['classOn', 'doneOn', 'id', 'learningOn', 'mine', 'name', 'relation']);
  assert.equal(J(r).families[0].regDate, '2026-12-27');
  assert.equal(JSON.stringify(r).includes('card_id'), false);
});

test('섬김이 이름이 없거나 둘이면 아무것도 안 준다', async () => {
  const none = await F.nfCheckAction('nfCheckList', {}, mk({ me: '없는이' }).deps);
  assert.deepEqual(J(none), { ok: true, helper: false, families: [] });
  const s = mk(); s.t.nf_helpers.push({ id: 'h3', name: '마 섬김', resting: false });
  assert.deepEqual(J(await F.nfCheckAction('nfCheckList', {}, s.deps)), { ok: true, helper: false, families: [] });
});

test('체크 — 진행중과 완료는 하나만 · 통합교육은 따로 · 날은 한국 날 · 이름을 남긴다', async () => {
  const s = mk();
  const set = (field, on) => F.nfCheckAction('nfCheckSet', { person_id: P2, field, on }, s.deps);
  assert.deepEqual(J(await set('learning', true)), { ok: true, learningOn: '2026-12-30', doneOn: '', classOn: '' });
  await set('class', true);
  assert.deepEqual(J(await set('done', true)), { ok: true, learningOn: '', doneOn: '2026-12-30', classOn: '2026-12-30' });
  assert.deepEqual(J(await set('done', false)), { ok: true, learningOn: '', doneOn: '', classOn: '2026-12-30' });
  assert.equal(s.t.nf_app_checks.length, 1);
  assert.equal(s.t.nf_app_checks[0].updated_by, '마섬김');
});

test('내 목록 밖의 분 · 모르는 칸은 못 쓴다', async () => {
  const s = mk();
  for (const b of [{ person_id: P4, field: 'done', on: true }, { person_id: P3, field: 'done', on: true },
    { person_id: P1, field: 'cert', on: true }, { person_id: P1, field: 'done', on: 'yes' }]) {
    assert.deepEqual(J(await F.nfCheckAction('nfCheckSet', b, s.deps)), { ok: false, error: 'bad-op' });
  }
  assert.equal(s.t.nf_app_checks.length, 0);
});
