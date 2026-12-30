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
      update(v) { return { eq(c, x) { rows.filter((r) => r[c] === x).forEach((r) => Object.assign(r, v)); return Promise.resolve({ error: null }); } }; },
      insert(v) { rows.push(Object.assign({}, v)); return Promise.resolve({ error: null }); },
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

const load = () => vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'nf-check.js'), 'utf8') + '\n;({ nfFilter, nfStatus, nfLabel })', vm.createContext({}));

test('권한이 없으면 읽기도 쓰기도 없다', async () => {
  const s = mk({ guard: async () => ({ ok: false, error: 'denied' }) });
  for (const a of ['nfCheckList', 'nfCheckSet']) {
    assert.deepEqual(J(await F.nfCheckAction(a, { person_id: P1, status: 'learning' }, s.deps)), { ok: false, error: 'denied' });
  }
  assert.equal(s.t.nf_app_checks.length, 0);
});

test('목록 — 최근 1년 가족 전원(어드민에서 중단한 분 포함) · 내 이름 · 섬김이 · 인도자 · 등록카드 내용 · 번호(id)는 안 나간다', async () => {
  const s = mk();
  s.t.nf_people.push(person('66666666-6666-4666-8666-666666666666', '옛새로', 'old', 1));
  const r = await F.nfCheckAction('nfCheckList', {}, s.deps);
  assert.deepEqual(names(r), [['가새로', '가아이', '나남편'], ['다새로', '라새로']]);
  const stoppedOne = J(r).families[0].people[2];
  assert.equal(stoppedOne.stoppedAdmin, true);
  assert.equal(J(r).me, '마섬김');
  const f = J(r).families[0];
  assert.deepEqual(Object.keys(f).sort(), ['guideInfo', 'guides', 'note', 'people', 'regDate', 'service']);
  assert.deepEqual(f.guides, ['아인도']);
  assert.deepEqual(Object.keys(f.people[0]).sort(), ['baptized', 'birth', 'birthLunar', 'certified', 'classOn', 'doneOn', 'family', 'gender', 'helper', 'id', 'learningOn', 'name', 'phone', 'relation', 'stoppedAdmin', 'stoppedOn', 'target', 'tel']);
  assert.equal(f.people[0].helper, '마섬김');
  assert.deepEqual(f.people[0].family.map((m) => m.name), ['가아이', '나남편']);
  assert.deepEqual(Object.keys(f.people[0].family[0]).sort(), ['baptized', 'birth', 'birthLunar', 'gender', 'name', 'phone', 'relation', 'tel']);
  for (const k of ['card_id', 'helper_id', 'report_sent']) assert.equal(JSON.stringify(r).includes(k), false, k);
});

test('상태는 한 분에 하나 — 고른 칸만 남고 교육전은 모두 비운다 · 같은 상태는 처음 날 · 이름을 남긴다', async () => {
  const s = mk();
  const set = (status) => F.nfCheckAction('nfCheckSet', { person_id: P2, status }, s.deps);
  const out = (l, c, d, x, t = true) => ({ ok: true, target: t, learningOn: l, classOn: c, doneOn: d, stoppedOn: x });
  const day = '2026-12-30';
  assert.deepEqual(J(await set('learning')), out(day, '', '', ''));
  assert.deepEqual(J(await set('class')), out('', day, '', ''));
  assert.deepEqual(J(await set('done')), { ok: false, error: 'bad-op' });   // 수료완료는 어드민에서만
  s.t.nf_app_checks[0].class_on = '2026-12-01';
  assert.deepEqual(J(await set('class')), out('', '2026-12-01', '', ''));
  assert.deepEqual(J(await set('stop')), out('', '', '', day));
  assert.deepEqual(J(await set('before')), out('', '', '', ''));
  assert.equal(s.t.nf_app_checks.length, 1);
  assert.equal(s.t.nf_app_checks[0].updated_by, '마섬김');
});

test('수료완료한 분(예전 「등록완료」 줄 · 수료번호 포함)은 앱에서 못 바꾼다', async () => {
  const s = mk();
  s.t.nf_app_checks.push({ person_id: P1, learning_on: null, done_on: null, class_on: null, registered_on: '2026-12-20', stopped_on: null });
  s.t.nf_people.find((p) => p.id === P4).cert_no = '26-001';
  const r = J(await F.nfCheckAction('nfCheckList', {}, s.deps));
  assert.equal(r.families[0].people[0].doneOn, '2026-12-20');
  assert.equal(r.families[1].people[0].certified, true);
  for (const id of [P1, P4]) assert.deepEqual(J(await F.nfCheckAction('nfCheckSet', { person_id: id, status: 'before' }, s.deps)), { ok: false, error: 'locked' });
  assert.equal(s.t.nf_app_checks[0].registered_on, '2026-12-20');
});

test('목록 밖의 분(1년 넘음) · 모르는 상태는 못 쓴다', async () => {
  const s = mk();
  const OLD = '66666666-6666-4666-8666-666666666666';
  s.t.nf_people.push(person(OLD, '옛새로', 'old', 1));
  for (const b of [{ person_id: OLD, status: 'learning' }, { person_id: P1, status: 'registered' }, { person_id: P1, field: 'done', on: true }]) {
    assert.deepEqual(J(await F.nfCheckAction('nfCheckSet', b, s.deps)), { ok: false, error: 'bad-op' });
  }
  assert.equal(s.t.nf_app_checks.length, 0);
});

test('상태 — 교육전 · 교육중 · 통합교육 · 수료완료 · 교육중단', () => {
  const G = load();
  const p = (x) => Object.assign({ learningOn: '', doneOn: '', classOn: '', stoppedOn: '' }, x);
  const steps = [[{}, '교육전'], [{ learningOn: 'd' }, '교육중'], [{ learningOn: 'd', classOn: 'd' }, '통합교육'], [{ classOn: 'd', doneOn: 'd' }, '수료완료'],
    [{ doneOn: 'd', stoppedOn: 'd' }, '교육중단'], [{ learningOn: 'd', stoppedAdmin: true }, '교육중단']];
  for (const [x, want] of steps) assert.equal(G.nfLabel(G.nfStatus(p(x))), want, JSON.stringify(x));
});

test('조회 — 섬김이 · 이름(새가족·인도자) · 지금 상태', () => {
  const G = load();
  const who = (name, helper, extra) => Object.assign({ name, helper, learningOn: '', doneOn: '', classOn: '', stoppedOn: '' }, extra || {});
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
  assert.deepEqual(got({ state: 'learning' }), []);              // 통합교육까지 간 분은 교육중이 아니다
  assert.deepEqual(got({ state: 'before' }), [['가아이']]);
  fam[0].people[1].stoppedOn = 'd';
  assert.deepEqual(got({ state: 'stop' }), [['가아이']]);
  assert.deepEqual(got({ helper: '바섬김', state: 'done' }), []);
});

test('섬김이 조회 — 분마다 거른다 · 섬김이를 두지 않는 가족만 가족을 따라 나온다', () => {
  const G = load();
  const who = (name, helper, target) => ({ name, helper, target, learningOn: '', doneOn: '', classOn: '', stoppedOn: '' });
  const fam = [{ guides: [], people: [who('가새로', '바섬김', true), who('가배우', '마섬김', true), who('가아이', '', false), who('가미정', '', true)] }];
  const got = (h) => J(G.nfFilter(fam, { helper: h, name: '', state: '' })).map((f) => f.people.map((p) => p.name));
  assert.deepEqual(got('마섬김'), [['가배우', '가아이']]);
  assert.deepEqual(got('바섬김'), [['가새로', '가아이']]);
  assert.deepEqual(got(''), [['가새로', '가배우', '가아이', '가미정']]);
});

test('대상아님 — 수료 대상에서 빼고 체크를 비운다 · 다른 상태를 고르면 다시 대상 · 옛 수료 기록이 남은 비대상은 잠그지 않는다', async () => {
  const s = mk();
  const set = (id, status) => F.nfCheckAction('nfCheckSet', { person_id: id, status }, s.deps);
  const target = (id) => s.t.nf_people.find((p) => p.id === id).target;
  await set(P1, 'learning');
  const r = J(await set(P1, 'none'));
  assert.deepEqual([r.ok, r.target, r.learningOn], [true, false, '']);
  assert.equal(target(P1), false);
  assert.equal(J(await set(P1, 'before')).target, true);
  assert.equal(target(P1), true);
  s.t.nf_app_checks.push({ person_id: P2, learning_on: null, done_on: '2026-12-20', class_on: null, registered_on: null, stopped_on: null });
  assert.equal(J(await set(P2, 'class')).ok, true);   // P2 는 대상이 아니었다
  assert.equal(target(P2), true);
  const G = load();
  assert.equal(G.nfLabel(G.nfStatus({ target: false, doneOn: 'd', stoppedOn: 'd' })), '대상아님');
});

test('등록식 — 권한이 없으면 읽기도 쓰기도 없다', async () => {
  const s = mk({ guard: async () => ({ ok: false, error: 'denied' }) });
  for (const a of ['nfInviteList', 'nfInviteSent']) {
    assert.deepEqual(J(await F.nfCheckAction(a, { person_id: P1, kind: 'class' }, s.deps)), { ok: false, error: 'denied' });
  }
  assert.equal((s.t.nf_invite_sends || []).length, 0);
});

test('등록식 — 「통합교육」 상태인 분만 · 카드에 필요한 것만 · 보냄은 종류마다 마지막 것', async () => {
  const s = mk();
  const set = (id, status) => F.nfCheckAction('nfCheckSet', { person_id: id, status }, s.deps);
  const list = async () => J(await F.nfCheckAction('nfInviteList', {}, s.deps)).people;
  assert.equal(J(await F.nfCheckAction('nfInviteList', {}, s.deps)).me, '마섬김');
  const send = async (id, kind) => J(await F.nfCheckAction('nfInviteSent', { person_id: id, kind }, s.deps));
  assert.deepEqual(await list(), []);
  await set(P1, 'class'); await set(P4, 'class'); await set(P5, 'learning');
  let people = await list();
  assert.deepEqual(people.map((p) => p.name), ['가새로', '다새로']);
  assert.deepEqual(Object.keys(people[0]).sort(), ['guides', 'head', 'helper', 'id', 'name', 'regDate', 'sent', 'service']);
  assert.deepEqual([people[0].helper, people[0].guides, people[0].head, people[0].sent], ['마섬김', ['아인도'], '', { class: null, ceremony: null }]);
  assert.deepEqual(await send(P1, 'class'), { ok: true, on: '2026-12-30', by: '마섬김' });
  people = await list();
  assert.deepEqual(people[0].sent, { class: { on: '2026-12-30', by: '마섬김' }, ceremony: null });
  // 통합교육이 아닌 분 · 모르는 종류는 적지 않는다
  assert.equal((await send(P5, 'class')).error, 'bad-op');
  assert.equal((await send(P1, 'welcome')).error, 'bad-op');
  s.t.nf_people.find((p) => p.id === P4).cert_no = 7;
  assert.deepEqual((await list()).map((p) => p.name), ['가새로']);
  assert.equal(s.t.nf_invite_sends.length, 1);
});

test('등록식 화면 — 섬김이 칸은 섬김이만 · 이름 칸은 새가족 · 인도자 · 대표', () => {
  const G = vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'nf-invite.js'), 'utf8') + '\n;({ niFilter })', vm.createContext({}));
  const people = [{ name: '가새로', helper: '마섬김', guides: ['아인도'], head: '' }, { name: '가아이', helper: '', guides: [], head: '가새로' }];
  const got = (helper, name) => J(G.niFilter(people, { helper, name })).map((p) => p.name);
  assert.deepEqual(got('', ''), ['가새로', '가아이']);
  assert.deepEqual(got('마섬', ''), ['가새로']);
  assert.deepEqual(got('', '가새로'), ['가새로', '가아이']);
  assert.deepEqual(got('', '아인도'), ['가새로']);
  assert.deepEqual(got('', '마섬김'), []);
  assert.deepEqual(got('마섬김', '가아이'), []);
});

// ── 정보 수정(2026-12-30) — 생년월일 · 세례(그분만) / 인도자 · 비고(카드 = 가족 전체)
function mkEdit(opt) {
  const s = mk(opt), db = s.deps.db;
  s.deps.db = { from(name) {
    const q = db.from(name);
    q.delete = () => ({ eq(c, v) { s.t[name] = s.t[name] || []; for (let i = s.t[name].length - 1; i >= 0; i--) if (s.t[name][i][c] === v) s.t[name].splice(i, 1); return Promise.resolve({ error: null }); } });
    const ins = q.insert;
    q.insert = (v) => Array.isArray(v) ? (v.forEach(ins), Promise.resolve({ error: null })) : ins(v);
    return q;
  } };
  Object.assign(s.t.nf_cards[0], { note: '', self_come: false });
  s.t.nf_guides[0] = { card_id: 'c1', seq: 1, name: '아인도', mok: '믿음-1', phone: '010-1111-2222', church_person_id: 7 };
  s.save = async (x) => J(await F.nfCheckAction('nfInfoSave', Object.assign({ person_id: P1, birth: '', birth_lunar: false, baptized: 'unknown',
    guides: [{ name: '아인도', mok: '믿음-1', phone: '010-1111-2222' }], note: '' }, x || {}), s.deps));
  return s;
}

test('정보 수정 — 권한이 없거나 목록 밖의 분이면 아무것도 안 바뀐다', async () => {
  const no = mkEdit({ guard: async () => ({ ok: false, error: 'denied' }) });
  assert.deepEqual(await no.save({ note: '가' }), { ok: false, error: 'denied' });
  const s = mkEdit();
  s.t.nf_people.push(person('66666666-6666-4666-8666-666666666666', '옛새로', 'old', 1));
  assert.deepEqual(await s.save({ person_id: '66666666-6666-4666-8666-666666666666', note: '가' }), { ok: false, error: 'bad-op' });
  assert.equal(s.t.nf_cards[0].note, '');
  assert.equal(s.t.nf_cards[0].app_edited_by, undefined);
});

test('정보 수정 — 생년월일 · 세례는 그분만, 비고 · 인도자는 카드에 · 누가 언제 고쳤는지 남는다', async () => {
  const s = mkEdit();
  assert.deepEqual(await s.save({ birth: '19850312', birth_lunar: true, baptized: 'yes', note: ' 첫 줄\n둘째 ',
    guides: [{ name: '아인도', mok: '소망-2', phone: '01033334444' }, { name: ' 새인도 ', mok: '', phone: '' }] }), { ok: true });
  const p = s.t.nf_people.find((x) => x.id === P1);
  assert.deepEqual([p.birth, p.birth_lunar, p.baptized], ['1985-03-12', true, 'yes']);
  assert.equal(s.t.nf_people.find((x) => x.id === P2).birth, undefined);
  const c = s.t.nf_cards[0];
  assert.deepEqual([c.note, c.self_come, c.app_edited_by], ['첫 줄\n둘째', false, '마섬김']);
  assert.equal(c.app_edited_at, new Date(NOW).toISOString());
  // 이름이 그대로인 인도자는 교인명부 연결을 지킨다
  assert.deepEqual(J(s.t.nf_guides).map((g) => [g.seq, g.name, g.mok, g.phone, g.church_person_id]),
    [[1, '아인도', '소망-2', '010-3333-4444', 7], [2, '새인도', '', '', null]]);
});

test('정보 수정 — 인도자를 모두 비우면 스스로 · 손대지 않았으면 인도자 줄과 스스로 표시를 건드리지 않는다', async () => {
  const s = mkEdit();
  await s.save({ guides: [{ name: '', mok: '', phone: '' }] });
  assert.deepEqual([s.t.nf_guides.length, s.t.nf_cards[0].self_come], [0, true]);
  const d = mkEdit();   // 마저 채울 카드 — 인도자도 없고 스스로도 아닌 채
  d.t.nf_guides.length = 0;
  await d.save({ guides: [], note: '가' });
  assert.equal(d.t.nf_cards[0].self_come, false);
});

test('정보 수정 — 틀린 값은 아무것도 저장하지 않는다', async () => {
  const s = mkEdit();
  const g = (x) => [Object.assign({ name: '아인도', mok: '', phone: '' }, x)];
  const bad = [[{ birth: '1985-13-01' }, 'bad-birth'], [{ birth: '2027-01-01' }, 'bad-birth'], [{ birth: '850312' }, 'bad-birth'],
    [{ baptized: 'maybe' }, 'bad-baptized'], [{ note: '가'.repeat(501) }, 'too-long'], [{ guides: g({ phone: '123' }) }, 'bad-phone'],
    [{ guides: g({ name: '', mok: '믿음' }) }, 'bad-guide'], [{ guides: g({ name: '가'.repeat(21) }) }, 'too-long'],
    [{ guides: [g()[0], g()[0], g()[0]] }, 'bad-guide'], [{ guides: null }, 'bad-op'], [{ note: undefined }, 'bad-op']];
  for (const [x, error] of bad) assert.deepEqual(await s.save(x), { ok: false, error }, JSON.stringify(x));
  assert.equal(s.t.nf_cards[0].app_edited_by, undefined);
  assert.equal(s.t.nf_people[0].birth, undefined);
});
