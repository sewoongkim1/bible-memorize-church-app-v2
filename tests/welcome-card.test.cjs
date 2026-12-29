// 새가족 환영카드 — 서버 규칙(가짜 db). 지어낸 이름만.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'functions', 'api', 'welcome-card.ts'), 'utf8').replace(/\r\n/g, '\n');
const F = vm.runInContext(SRC.replace(/^export /gm, '') + '\n;({ wcAction })', vm.createContext({}));
const J = (x) => JSON.parse(JSON.stringify(x));
const NOW = Date.parse('2026-12-29T03:00:00Z');
const P1 = '11111111-1111-4111-8111-111111111111', P2 = '22222222-2222-4222-8222-222222222222';
const P3 = '33333333-3333-4333-8333-333333333333', P4 = '44444444-4444-4444-8444-444444444444';

function mkDb(t) {
  return { from(name) {
    const rows = t[name] || (t[name] = []);
    const where = [];
    let upd = null;
    const q = {
      select() { return q; }, order() { return q; },
      update(v) { upd = v; return q; },
      eq(c, v) { where.push((r) => r[c] === v); return q; },
      is(c, v) { where.push((r) => (r[c] ?? null) === v); return q; },
      gte(c, v) { where.push((r) => r[c] >= v); return q; },
      lte(c, v) { where.push((r) => r[c] <= v); return q; },
      in(c, v) { where.push((r) => v.includes(r[c])); return q; },
      insert(r) { rows.push(Object.assign({ id: rows.length + 1 }, r)); return Promise.resolve({ error: null }); },
      maybeSingle() { return Promise.resolve({ data: hit()[0] || null, error: null }); },
      then(res) { const h = hit(); if (upd) h.forEach((r) => Object.assign(r, upd)); res({ data: h, error: null }); },
    };
    const hit = () => rows.filter((r) => where.every((f) => f(r)));
    return q;
  } };
}
const person = (id, name, card, extra) => Object.assign({ id, name, card_id: card, helper_id: 'h1', target: true, stopped_at: null, phone: '010-0000-0000' }, extra || {});
function mk(guard) {
  const t = {
    nf_cards: [{ id: 'c1', reg_date: '2026-12-27' }, { id: 'c2', reg_date: '2026-12-06' }, { id: 'old', reg_date: '2026-08-01' }],
    nf_people: [person(P1, '가새로', 'c2', { helper_id: null }), person(P2, '나새로', 'c1'),
      person(P3, '다아이', 'c1', { target: false }), person(P4, '라옛날', 'old')],
    nf_helpers: [{ id: 'h1', name: '마섬김' }],
    nf_guides: [{ card_id: 'c1', seq: 2, name: '사인도', phone: '010-1' }, { card_id: 'c1', seq: 1, name: '아인도', mok: '믿음-1' }],
    app_menu_access: [{ menu_key: 'welcome', kakao_key: 'KK', user_id: 'u1', status: 'active' }],
    users: [{ id: 'u1', name: '바보냄' }],
  };
  const deps = { db: mkDb(t), now: () => NOW, guard: guard || (async () => ({ ok: true, who: 'KK' })) };
  return { t, deps };
}

test('권한이 없으면 목록도 기록도 없다', async () => {
  const s = mk(async () => ({ ok: false, error: 'denied' }));
  for (const a of ['welcomeList', 'welcomeSent']) {
    assert.deepEqual(J(await F.wcAction(a, { person_id: P2 }, s.deps)), { ok: false, error: 'denied' });
  }
  assert.equal((s.t.nf_welcome_sends || []).length, 0);
});

test('목록 — 가족 전원(대상 아닌 분 포함) · 최근 92일 · 최근 것부터 · 정한 칸만', async () => {
  const s = mk();
  Object.assign(s.t.nf_cards[1], { service: '2부', address: '시험로 1', note: '메모' });
  Object.assign(s.t.nf_people[0], { birth: '1980-01-02', gender: '여', church_person_id: 7 });
  const d = J(await F.wcAction('welcomeList', {}, s.deps));
  assert.deepEqual(d.people.map((p) => p.id), [P2, P3, P1]);
  const [a, child, b] = d.people;
  assert.deepEqual([child.target, child.helper, child.familyHelpers], [false, '마섬김', []]);
  assert.deepEqual(d.people.map((p) => p.status), ['before', 'none', 'before']);   // 교육 상태 — 대상이 아니면 대상아님
  s.t.nf_app_checks = [{ person_id: P2, learning_on: '2026-12-20' }, { person_id: P1, class_on: '2026-12-20' }];
  assert.deepEqual(J(await F.wcAction('welcomeList', {}, s.deps)).people.map((p) => p.status), ['learning', 'none', 'class']);
  s.t.nf_app_checks = [{ person_id: P2, class_on: '2026-12-20', done_on: '2026-12-21' }, { person_id: P1, stopped_on: '2026-12-20' }];
  assert.deepEqual(J(await F.wcAction('welcomeList', {}, s.deps)).people.map((p) => p.status), ['done', 'none', 'stop']);
  delete s.t.nf_app_checks;
  assert.equal(a.helper, '마섬김'); assert.deepEqual(a.guides, ['아인도', '사인도']);
  assert.deepEqual(a.guideInfo[0], { name: '아인도', mok: '믿음-1', phone: '' });
  assert.equal(a.phone, '010-0000-0000');
  assert.deepEqual(a.family.map((f) => f.name), ['다아이']);
  assert.equal(b.birth, '1980-01-02'); assert.equal(b.service, '2부'); assert.deepEqual(['address', 'pastor', 'carNo'].filter((k) => k in b), [], '주소·교역자·차량은 안 나간다'); assert.equal(b.note, '메모');
  assert.ok(!JSON.stringify(d).match(/card_id|cardId|helper_id|helperId|church_person|photo/));
});

test('목록 — 기간을 고를 수 있고 1년보다 먼 날은 열리지 않는다', async () => {
  const s = mk();
  const ids = async (b) => J(await F.wcAction('welcomeList', b, s.deps)).people.map((p) => p.id);
  assert.deepEqual(await ids({ from: '2026-12-01', to: '2026-12-10' }), [P1]);
  assert.deepEqual(await ids({ from: '2026-08-01', to: '2026-08-31' }), [P4]);
  s.t.nf_cards[2].reg_date = '2025-01-01';
  assert.deepEqual(await ids({ from: '2000-01-01' }), [P2, P3, P1]);
});

test('보냄 — 이름은 서버가 정하고, 목록에 가장 최근 것이 보인다', async () => {
  const s = mk();
  const r = await F.wcAction('welcomeSent', { person_id: P2, sender_name: '거짓이름' }, s.deps);
  assert.deepEqual(J(r), { ok: true, sentOn: '2026-12-29', sentBy: '바보냄' });
  const d = await F.wcAction('welcomeList', {}, s.deps);
  assert.equal(d.people[0].sentBy, '바보냄');
  assert.ok(!JSON.stringify([r, d]).match(/KK|u1\b/));
});

test('보냄 — 목록에 없는 분은 받지 않는다', async () => {
  const s = mk();
  s.t.nf_cards[2].reg_date = '2025-01-01';   // 1년보다 먼 분
  s.t.nf_people.push(person('77777777-7777-4777-8777-777777777777', '멈춘분', 'c1', { stopped_at: '2026-12-28' }));
  for (const id of ['77777777-7777-4777-8777-777777777777', P4, 'x', undefined]) {
    assert.equal((await F.wcAction('welcomeSent', { person_id: id }, s.deps)).error, 'bad-op');
  }
});

test('배정 — 비어 있을 때만 · 본인이 명단에 있으면 기본 · 기록을 남긴다', async () => {
  const s = mk();
  const H = '55555555-5555-4555-8555-555555555555', R = '66666666-6666-4666-8666-666666666666';
  s.t.nf_helpers = [{ id: 'h1', name: '마섬김', resting: false }, { id: H, name: '바보냄', resting: false }, { id: R, name: '쉬는분', resting: true }];
  const d = J(await F.wcAction('welcomeList', {}, s.deps));
  assert.equal(d.me, H);
  assert.deepEqual(d.helpers.map((h) => h.name), ['마섬김', '바보냄']);
  const go = async (person_id, helper_id) => J(await F.wcAction('welcomeAssign', { person_id, helper_id }, s.deps));
  assert.equal((await go(P1, R)).error, 'resting');
  assert.equal((await go(P3, H)).error, 'bad-op');
  assert.deepEqual(await go(P1, H), { ok: true, helper: '바보냄' });
  assert.equal((await go(P1, H)).error, 'already');
  assert.equal(s.t.admin_audit.filter((r) => r.target === P1).length, 1);
  assert.equal(s.t.admin_audit[0].member_id, null);
});

test('바꾸기 — 화면에서 본 섬김이가 그대로일 때만 · 보고서를 보낸 뒤에는 안 된다', async () => {
  const s = mk();
  const A = '55555555-5555-4555-8555-555555555555', B = '66666666-6666-4666-8666-666666666666';
  s.t.nf_helpers = [{ id: A, name: '마섬김', resting: false }, { id: B, name: '바보냄', resting: false }];
  s.t.nf_people[1].helper_id = A;
  const d = J(await F.wcAction('welcomeList', {}, s.deps));
  assert.equal(d.helpers.length, 2);   // 미배정이 없어도 바꾸려면 명단이 있어야 한다
  assert.equal(d.me, B);
  const go = async (helper_id, from) => J(await F.wcAction('welcomeAssign', { person_id: P2, helper_id, from }, s.deps));
  assert.equal((await go(B)).error, 'already');          // 옛 화면(from 없음)은 덮어쓰지 않는다
  assert.equal((await go(B, '딴사람')).error, 'already');
  assert.deepEqual(await go(B, '마섬김'), { ok: true, helper: '바보냄' });
  assert.equal(s.t.nf_people[1].helper_id, B);
  assert.equal(s.t.admin_audit[0].detail.op, 'change');
  s.t.nf_people[1].report_sent_at = '2026-12-29T00:00:00Z';
  assert.equal((await go(A, '바보냄')).error, 'sent');
  assert.equal(J(await F.wcAction('welcomeList', {}, s.deps)).people.find((p) => p.id === P2).locked, true);
});

test('섬김이 인원 — 교육전 + 교육중만 센다(대상 아님 · 중단 · 통합교육 이후 · 수료증 제외)', async () => {
  const s = mk();
  const H = '55555555-5555-4555-8555-555555555555';
  s.t.nf_helpers = [{ id: H, name: '마섬김', resting: false }];
  const id = (n) => '88888888-8888-4888-8888-88888888888' + n;
  s.t.nf_people = [person(id(1), '교육전', 'c1', { helper_id: H }), person(id(2), '교육중', 'c2', { helper_id: H }),
    person(id(3), '통합교육', 'c1', { helper_id: H }), person(id(4), '수료', 'c1', { helper_id: H }), person(id(5), '중단', 'c1', { helper_id: H }),
    person(id(6), '대상아님', 'c1', { helper_id: H, target: false }), person(id(7), '수료증', 'c1', { helper_id: H, cert_no: 3 })];
  s.t.nf_app_checks = [{ person_id: id(2), learning_on: '2026-12-20' }, { person_id: id(3), class_on: '2026-12-20' },
    { person_id: id(4), done_on: '2026-12-20' }, { person_id: id(5), stopped_on: '2026-12-20' }];
  const d = J(await F.wcAction('welcomeList', {}, s.deps));
  assert.deepEqual(d.helpers, [{ id: H, name: '마섬김', count: 2 }]);
  assert.deepEqual(d.people.filter((p) => p.waiting).map((p) => p.name).sort(), ['교육전', '교육중']);
});

test('배정 — 권한이 없으면 안 된다', async () => {
  const s = mk(async () => ({ ok: false, error: 'denied' }));
  assert.equal((await F.wcAction('welcomeAssign', { person_id: P1, helper_id: P1 }, s.deps)).error, 'denied');
  assert.equal(s.t.nf_people[0].helper_id, null);
});

test('화면 — 다음 주일 · 날짜 말', () => {
  const ctx = vm.createContext({ Date });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'welcome-card.js'), 'utf8'), ctx);
  assert.equal(ctx.wcNextSunday('2026-12-29'), '2027-01-03');
  assert.equal(ctx.wcNextSunday('2027-01-03'), '2027-01-10');
  assert.equal(ctx.wcDayLabel('2027-01-03'), '1월 3일 주일');
  assert.equal(ctx.wcDayLabel('2027-01-06'), '1월 6일 (수)');
  assert.equal(ctx.wcHelperName(' 마섬김 '), '마섬김 섬김이');
  assert.equal(ctx.wcHelperName(''), '');
  const w = (s) => J(ctx.wcWrap(s, 5, (x) => x.length));
  assert.deepEqual(w('가나 다라 마바\n사'), ['가나 다라', '마바', '사']);
  assert.deepEqual(w('가나다라마바사'), ['가나다라마', '바사']);
  assert.equal(ctx.wcAge('1980-12-30', '2026-12-29'), '만 45세');
  assert.equal(ctx.wcAge('1980-12-29', '2026-12-29'), '만 46세');
  assert.equal(ctx.wcAge('', '2026-12-29'), '');
  assert.equal(ctx.wcAddMonth('2026-12', 1), '2027-01');
  assert.equal(ctx.wcAddMonth('2027-01', -1), '2026-12');
  const cells = J(ctx.wcMonthCells('2027-01'));   // 1월 1일은 금요일
  assert.deepEqual(cells.slice(0, 6), ['', '', '', '', '', '2027-01-01']);
  assert.equal(cells.length, 5 + 31);
  assert.equal(J(ctx.wcMonthCells('2027-02')).filter(Boolean).length, 28);
  assert.equal(ctx.wcMonthAgo('2026-12-29'), '2026-11-29');
  assert.equal(ctx.wcMonthAgo('2027-03-31'), '2027-02-28');
  const list = [{ name: '가새로', helper: '', guides: ['아인도'] }, { name: '나새로', helper: '마섬김', guides: [] }];
  // 조회 조건 — 섬김이 칸과 「새가족 · 인도자 이름」 칸(교육현황과 같다)
  const by = (from) => (helper, name, unassigned) => J(ctx.wcFilter(from, { helper, name, unassigned })).map((p) => p.name);
  const names = by(list);
  assert.deepEqual(names('', '아인', false), ['가새로']);
  assert.deepEqual(names('마섬', '', false), ['나새로']);
  assert.deepEqual(names('', '마섬', false), []);          // 섬김이 이름은 이름 칸에서 찾지 않는다
  assert.deepEqual(names('마 섬 김', '나새', false), ['나새로']);
  assert.deepEqual(names('', '', true), ['가새로']);
  assert.deepEqual(names('마섬김', '', true), ['가새로']);   // 미배정만 — 섬김이 칸은 보지 않는다
  assert.deepEqual(names('', '나새', true), []);
  const fam = [{ name: '가새로', helper: '마섬김', target: true, family: [{ name: '가아이' }] }, { name: '가아이', helper: '', target: false, familyHelpers: ['마섬김'], family: [{ name: '가새로' }] }];
  const got = by(fam);
  assert.deepEqual(got('마섬김', '', false), ['가새로', '가아이']);
  assert.deepEqual(got('', '가아이', false), ['가새로', '가아이']);
  assert.deepEqual(got('', '', true), []);
  // 섬김이 칸 옆 단추 — 글씨는 누르면 될 것
  assert.equal(ctx.wcMineLabel(''), '본인');
  assert.equal(ctx.wcMineLabel('마섬김'), '전체');
  assert.equal(ctx.wcMineNext('', '마섬김'), '마섬김');
  assert.equal(ctx.wcMineNext('마섬김', '마섬김'), '');
  assert.equal(ctx.wcMineNext('바보냄', '마섬김'), '');
});

test('카드 모양 여섯 — 그림 파일이 실제로 있고, 새 셋은 바탕 그림을 쓴다', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'welcome-card.js'), 'utf8');
  const ctx = vm.createContext({ document: {} });
  vm.runInContext(src, ctx);
  const themes = vm.runInContext('WC_THEMES', ctx);
  assert.deepEqual(Object.keys(themes), ['flower', 'lily', 'leaf', 'navy', 'young', 'faith']);
  for (const [k, t] of Object.entries(themes)) {
    const files = t.art.map((a) => 'img/frame/leaf' + a[0] + '.webp').concat(t.bg ? [t.bg] : []);
    assert.ok(files.length, k + ' 에 그림이 없다');
    for (const f of files) assert.ok(fs.existsSync(path.join(__dirname, '..', f)), f);
    assert.ok(t.label && t.ink && t.title && typeof t.divider === 'function', k);
  }
  for (const k of ['navy', 'young', 'faith']) assert.ok(themes[k].bg, k);
});
