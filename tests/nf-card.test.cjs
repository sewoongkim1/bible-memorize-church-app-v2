// 새가족 카드 입력 — 서버 규칙(가짜 db) · 화면 순수 함수. 지어낸 이름만.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8').replace(/\r\n/g, '\n');
const F = vm.runInContext(read('supabase/functions/api/nf-card.ts').replace(/^export /gm, '') + '\n;({ nfCardAction })', vm.createContext({}));
const J = (x) => JSON.parse(JSON.stringify(x));
const NOW = Date.parse('2026-12-31T01:00:00Z');

function mkDb(t) {
  let n = 0;
  const uuid = () => '00000000-0000-4000-8000-' + String(++n).padStart(12, '0');
  return { from(name) {
    const rows = t[name] || (t[name] = []);
    const where = [];
    let op = 'select', val = null;
    const hit = () => rows.filter((r) => where.every((f) => f(r)));
    const run = () => {
      if (op === 'insert') {
        const added = [].concat(val).map((v) => Object.assign({ id: uuid() }, v));
        rows.push(...added);
        return { data: added, error: null };
      }
      const found = hit();
      if (op === 'update') found.forEach((r) => Object.assign(r, val));
      if (op === 'delete') found.forEach((r) => rows.splice(rows.indexOf(r), 1));
      return { data: found, error: null };
    };
    const q = {
      select() { return q; },
      eq(c, v) { where.push((r) => r[c] === v); return q; },
      in(c, v) { where.push((r) => v.includes(r[c])); return q; },
      gte(c, v) { where.push((r) => r[c] >= v); return q; },
      insert(v) { op = 'insert'; val = v; return q; },
      update(v) { op = 'update'; val = v; return q; },
      delete() { op = 'delete'; return q; },
      single() { return Promise.resolve({ data: run().data[0], error: null }); },
      maybeSingle() { return Promise.resolve({ data: run().data[0] || null, error: null }); },
      then(res) { res(run()); },
    };
    return q;
  } };
}
function mk(guard) {
  const t = { app_menu_access: [{ menu_key: 'welcome', kakao_key: 'KK', user_id: 'u1' }], users: [{ id: 'u1', name: '마섬김' }] };
  return { t, deps: { db: mkDb(t), now: () => NOW, guard: guard || (async () => ({ ok: true, who: 'KK' })) } };
}
const card = (extra) => Object.assign({
  consent: true, reg_date: '2026-12-27', service: '2부',
  people: [{ name: '가새로', phone: '01011112222', target: true }],
  guides: [{ name: '아인도', mok: '기쁨-25', phone: '01033334444' }, { name: '', mok: '', phone: '' }],
}, extra);
const save = async (s, body) => J(await F.nfCardAction('nfCardSave', body, s.deps));

test('권한이 없으면 읽기도 쓰기도 없다', async () => {
  const s = mk(async () => ({ ok: false, error: 'denied' }));
  for (const a of ['nfCardList', 'nfCardGet', 'nfCardSave']) assert.deepEqual(J(await F.nfCardAction(a, card(), s.deps)), { ok: false, error: 'denied' });
  assert.equal(s.t.nf_cards, undefined);
});

test('새 카드 — 사람·인도자까지 저장하고 적은 분의 이름을 남긴다', async () => {
  const s = mk();
  assert.equal((await save(s, card())).ok, true);
  assert.equal(s.t.nf_cards[0].app_edited_by, '마섬김');
  assert.equal(s.t.nf_people[0].phone, '010-1111-2222');
  assert.equal(s.t.nf_people[0].relation, '본인');
  assert.equal(s.t.nf_guides.length, 1);
  const list = J(await F.nfCardAction('nfCardList', {}, s.deps));
  assert.deepEqual(list.cards.map((c) => c.names), [['가새로']]);
});

test('저장 규칙 — 동의·수료 대상·전화·인도자 이름', async () => {
  const s = mk();
  assert.equal((await save(s, card({ consent: false }))).error, 'no-consent');
  assert.equal((await save(s, card({ people: [{ name: '가새로' }] }))).error, 'no-target');
  assert.equal((await save(s, card({ people: [{ name: '가새로', target: true, phone: '12' }] }))).error, 'bad-phone');
  assert.equal((await save(s, card({ guides: [{ name: '', mok: '기쁨-25' }] }))).error, 'bad-guide');
  assert.equal((await save(s, card({ self_come: true }))).error, 'self-and-guide');
  assert.equal(s.t.nf_cards, undefined);
});

test('같은 이름·전화 뒷자리는 한 번 묻는다', async () => {
  const s = mk();
  await save(s, card());
  assert.equal((await save(s, card())).error, 'dup');
  assert.equal((await save(s, card({ force: true }))).ok, true);
});

test('고치기 — 그사이 바뀌었으면 덮지 않고, 있던 분은 뺄 수 없다', async () => {
  const s = mk();
  const id = (await save(s, card())).card_id;
  const got = J(await F.nfCardAction('nfCardGet', { card_id: id }, s.deps)).card;
  const body = card({ card_id: id, base: got.base, people: [{ ...got.people[0], name: '가고침' }, { name: '가가족', relation: '자녀', target: false }] });
  assert.equal((await save(s, { ...body, base: '2020-01-01T00:00:00Z' })).error, 'changed');
  assert.equal((await save(s, body)).ok, true);
  assert.deepEqual(s.t.nf_people.map((p) => p.name), ['가고침', '가가족']);
  const again = J(await F.nfCardAction('nfCardGet', { card_id: id }, s.deps)).card;
  assert.equal((await save(s, { ...body, base: again.base, people: [again.people[0]] })).error, 'bad-op');
  assert.equal(s.t.nf_people.length, 2);
});

test('섬김이 · 교육 상태를 함께 준다', async () => {
  const s = mk();
  const id = (await save(s, card())).card_id;
  const get = async () => J(await F.nfCardAction('nfCardGet', { card_id: id }, s.deps)).card.people[0];
  assert.deepEqual([(await get()).helper, (await get()).status], ['', '교육전']);
  s.t.nf_helpers = [{ id: 'h1', name: '바섬김' }];
  s.t.nf_people[0].helper_id = 'h1';
  s.t.nf_app_checks = [{ person_id: s.t.nf_people[0].id, learning_on: '2026-12-28' }];
  assert.deepEqual([(await get()).helper, (await get()).status], ['바섬김', '교육중']);
  const list = J(await F.nfCardAction('nfCardList', {}, s.deps));
  assert.deepEqual(list.cards[0].people, [{ relation: '본인', name: '가새로', gender: '', birth: '', helper: '바섬김', status: '교육중' }]);
  assert.deepEqual(list.cards[0].guides, [{ name: '아인도', mok: '기쁨-25' }]);
});

test('화면 — 생년월일 꼴·이름 찾기', () => {
  const s = vm.runInContext(read('js/nf-card.js') + '\n;({ nkDash, nkFilter })', vm.createContext({}));
  assert.equal(s.nkDash('19591015'), '1959-10-15');
  assert.equal(s.nkFilter([{ names: ['가 새로'] }, { names: ['나새로'] }], '가새').length, 1);
});
