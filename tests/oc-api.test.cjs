// 📝 헌금내역조회동의서(2026-12-11 · docs/superpowers/specs/2026-12-11-offering-consent-design.md) — 서버 순수 규칙 · 처리 함수 · index.ts 이음
//
//   node --test tests/oc-api.test.cjs
//
// ⚠️ 꾸러미를 쓰지 않는다(node:test·node:assert·node:fs·node:path·node:vm 뿐) — tools/preflight.py 가 배포 앞 그물에 건다.
//
// 무엇을 지키나
//   ① ocPhoneNorm — 010-1234-5678 · 011-123-4567 꼴 · 숫자 아닌 글자 무시 · 01 로 시작 아니면 null · 9자리 · 12자리 null
//   ② ocOpenNow — 기간 양 끝 포함 · JSON 문자열도 읽음 · 없음 · 꼴이 틀림 · 닫는 날이 여는 날보다 앞이면 닫힘
//   ③ ocSoText — 「믿음」 「99」 → 「믿음교구 99목장」 · 이미 붙어 있으면 두 번 안 붙임
//   ④ 파일 꼴 — 역슬래시 없음 · import 없음 · 타입 없는 JS · OC_FORM_VER · 이름 열
//   ⑤ index.ts 이음 — 들여오기 · case 셋(한 줄에 하나) · OC_DEPS · case "ocCancel" 없음
//   ⑥ 처리 함수 — 가짜 db 로: ocVisible 세 조건 · 확인 번호는 ocVisible 만 안 본다 · ocStatus · ocSubmit 오류 차례 · 다시 내도 덮어쓰지 않음 · 경쟁(먼저 든 줄이 남는다) · 종이
//   ⑦ 어떤 응답에도 user_id 도 계정 번호도 없다
//   ⑧ 현황 보기(2026-12-12) — ocVisible 의 view(볼 분 · 기간과 상관없음 · 모르면 칸째 없음) · ocViewList(확인 번호 → 계정 → 볼 분 · 번호 없이 이름 · 교구 · 목장 · 동의한 곳 · 동의일) · ocViewRow
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const DIR = path.resolve(__dirname, '..', 'supabase', 'functions', 'api');
const SRC = fs.readFileSync(path.join(DIR, 'offering-consent.ts'), 'utf8').replace(/\r\n/g, '\n');
const INDEX = fs.readFileSync(path.join(DIR, 'index.ts'), 'utf8').replace(/\r\n/g, '\n');
const S = SRC.indexOf('// ── 헌금내역조회동의서 — 순수 함수 (여기부터) ──');
const E = SRC.indexOf('// ── 헌금내역조회동의서 — 순수 함수 (여기까지) ──');
assert.ok(S >= 0 && E > S, 'offering-consent.ts 에서 순수 구간 표식을 못 찾았다');
const J = (x) => JSON.parse(JSON.stringify(x));   // vm 쪽 객체 → 이쪽 객체
const P = vm.runInContext(SRC.slice(S, E).replace(/^export /gm, '') + '\n;({ OC_FORM_VER, OC_CONFIG_KEY, ocPhoneNorm, ocOpenNow, ocSoText, ocViewRow })', vm.createContext({}));
// 처리 함수까지 쓰는 시험은 파일 통째로(줄 머리 export 만 뗀다)
const F = vm.runInContext(SRC.replace(/^export /gm, '') + '\n;({ ocAction, OC_ACTION_NAMES })', vm.createContext({}));

test('① ocPhoneNorm', () => {
  assert.equal(P.ocPhoneNorm('01012345678'), '010-1234-5678');
  assert.equal(P.ocPhoneNorm('010-1234-5678'), '010-1234-5678');
  assert.equal(P.ocPhoneNorm(' 010 1234 5678 '), '010-1234-5678');
  assert.equal(P.ocPhoneNorm('0111234567'), '011-123-4567');
  assert.equal(P.ocPhoneNorm('010.1234.5678'), '010-1234-5678');
  assert.equal(P.ocPhoneNorm('0212345678'), null, '01 로 시작하지 않으면(지역번호) 받지 않는다');
  assert.equal(P.ocPhoneNorm('010123456'), null, '9자리');
  assert.equal(P.ocPhoneNorm('010123456789'), null, '12자리');
  assert.equal(P.ocPhoneNorm(''), null);
  assert.equal(P.ocPhoneNorm(null), null);
  assert.equal(P.ocPhoneNorm(12345), null, '문자열이 아니면 받지 않는다');
});

test('② ocOpenNow — 양 끝 포함 · 모르면 닫힘', () => {
  const v = { open: '2026-12-14', close: '2026-12-31' };
  assert.equal(P.ocOpenNow(v, '2026-12-13'), false);
  assert.equal(P.ocOpenNow(v, '2026-12-14'), true, '여는 날 포함');
  assert.equal(P.ocOpenNow(v, '2026-12-20'), true);
  assert.equal(P.ocOpenNow(v, '2026-12-31'), true, '닫는 날 포함');
  assert.equal(P.ocOpenNow(v, '2027-01-01'), false);
  assert.equal(P.ocOpenNow(JSON.stringify(v), '2026-12-20'), true, 'JSON 문자열도 읽는다');
  assert.equal(P.ocOpenNow(null, '2026-12-20'), false, '설정이 없으면 닫힘');
  assert.equal(P.ocOpenNow('', '2026-12-20'), false);
  assert.equal(P.ocOpenNow('not json', '2026-12-20'), false);
  assert.equal(P.ocOpenNow({ open: '2026-12-14' }, '2026-12-20'), false, 'close 가 없으면 닫힘');
  assert.equal(P.ocOpenNow({ open: '2026/12/14', close: '2026-12-31' }, '2026-12-20'), false, '날짜 꼴이 틀리면 닫힘');
  assert.equal(P.ocOpenNow({ open: '2026-12-31', close: '2026-12-14' }, '2026-12-20'), false, '닫는 날이 앞이면 닫힘');
});

test('③ ocSoText', () => {
  assert.equal(P.ocSoText('믿음', '99'), '믿음교구 99목장');
  assert.equal(P.ocSoText('믿음교구', '99목장'), '믿음교구 99목장', '이미 붙어 있으면 두 번 안 붙인다');
  assert.equal(P.ocSoText('믿음', '099'), '믿음교구 099목장', '계정 값 그대로 보여 준다');
  assert.equal(P.ocSoText('믿음', ''), '믿음교구');
  assert.equal(P.ocSoText(null, null), '');
});

test('④ 파일 꼴 — 역슬래시 없음 · import 없음 · 타입 없는 JS · 상수', () => {
  assert.equal(SRC.indexOf(String.fromCharCode(92)), -1, 'offering-consent.ts 에 역슬래시가 있다 — 글자 코드로 바꿀 것');
  assert.doesNotMatch(SRC, /^import /m, 'import 하지 않는다 — 도우미는 OC_DEPS 로');
  assert.doesNotThrow(() => new vm.Script(SRC.replace(/^export /gm, '')), '파일 전체가 타입 표기 없는 JS 로 읽혀야 한다');
  assert.equal(P.OC_FORM_VER, '2026-12-v3');
  assert.equal(P.OC_CONFIG_KEY, 'offeringConsent');
  assert.deepEqual(J(F.OC_ACTION_NAMES), ['ocVisible', 'ocStatus', 'ocSubmit', 'ocCancel', 'ocViewList']);
});

test('⑤ index.ts 이음 — import · case 넷 · OC_DEPS', () => {
  assert.match(INDEX, /^import \{ ocAction \} from "\.\/offering-consent\.ts";/m);
  const names = J(F.OC_ACTION_NAMES);
  const i0 = INDEX.indexOf('case "' + names[0] + '":');
  assert.ok(i0 > 0, 'case "ocVisible": 를 못 찾았다');
  for (const n of names) assert.match(INDEX, new RegExp('^\\s*case "' + n + '":\\s*$', 'm'), n + ' 는 한 줄에 case 하나(deploy-fn 가드가 줄 머리의 case 만 센다)');
  assert.match(INDEX.slice(i0), /return json\(await ocAction\(body\.action, body, OC_DEPS\)\);/);
  assert.match(INDEX, /const OC_DEPS = \{ db, storeUid, lifeError, kstToday: \(\) => kstDay\(new Date\(\)\.toISOString\(\)\) \};/);
});

// ── 가짜 db — 처리 함수가 쓰는 만큼만 ──
//   offering_consent_records 의 upsert 는 { onConflict: 'roster_id', ignoreDuplicates: true } 이면 줄이 이미 있을 때 아무것도 안 한다(insert … on conflict do nothing).
//   submitted_at 은 DB 가 넣는다(default now()) — 가짜에서는 st.now.
//   st.race  : 넣기 바로 앞에 한 번 불린다 — 그사이 다른 요청 · 담당자 「종이로 받음」이 먼저 넣은 경우.
//   st.after : 넣은 바로 뒤에 한 번 불린다 — 그사이 명단에서 빠져 기록이 cascade 로 지워진 경우.
const UID = '11111111-1111-4111-8111-111111111111';
function mkDeps(st) {
  const run = (f) => {
    if (f.table === 'users') {
      const u = st.users[f.eq.id];
      return { data: u ? J(u) : null, error: null };
    }
    if (f.table === 'user_identity_aliases') { const a = (st.aliases || {})[f.eq.identity_key]; return { data: a ? { user_id: a } : null, error: null }; }
    if (f.table === 'app_config') return { data: st.cfg === undefined ? null : { value: st.cfg }, error: null };
    if (f.table === 'offering_consent_records') {
      if (f.op === 'select') { const r = st.records[f.eq.roster_id]; return { data: r ? J(r) : null, error: null }; }
      if (f.op === 'upsert') {
        st.upserts.push({ row: J(f.row), opts: J(f.opts || {}) });
        if (st.race) { const g = st.race; st.race = null; g(st); }
        const has = Object.prototype.hasOwnProperty.call(st.records, f.row.roster_id);
        if (!(has && f.opts && f.opts.ignoreDuplicates === true)) st.records[f.row.roster_id] = Object.assign({ submitted_at: st.now }, J(f.row));
        if (st.after) { const g = st.after; st.after = null; g(st); }
        return { data: null, error: null };
      }
      if (f.op === 'delete') { const r = st.records[f.eq.roster_id]; if (r && r.via === f.eq.via) delete st.records[f.eq.roster_id]; return { data: null, error: null }; }
    }
    throw new Error('가짜 db 가 모르는 부름: ' + f.table + ' ' + f.op);
  };
  const from = (table) => {
    const f = { table, op: 'select', eq: {}, row: null, opts: null };
    const api = {
      select() { return api; },
      eq(c, v) { f.eq[c] = v; return api; },
      delete() { f.op = 'delete'; return api; },
      upsert(row, opts) { f.op = 'upsert'; f.row = row; f.opts = opts || null; return api; },
      maybeSingle() { return Promise.resolve(run(f)); },
      then(res, rej) { return Promise.resolve(run(f)).then(res, rej); },
    };
    return api;
  };
  const rpc = (name, args) => {
    if (name === 'oc_viewer_find') {
      st.vfinds.push(J(args));
      if (st.viewerErr) return Promise.resolve({ data: null, error: { message: 'no fn' } });
      return Promise.resolve({ data: st.viewer(args), error: null });
    }
    if (name === 'oc_view_list') { st.lists++; return Promise.resolve({ data: J(st.viewRows), error: null }); }
    if (name !== 'oc_roster_find') throw new Error('모르는 rpc ' + name);
    st.finds.push(J(args));
    return Promise.resolve({ data: st.find(args), error: null });
  };
  return {
    db: { from, rpc },
    storeUid: (v) => { const s = String(v == null ? '' : v).trim().toLowerCase(); return /^[0-9a-f-]{36}$/.test(s) ? s : ''; },
    lifeError: async () => st.pin || null,
    kstToday: () => st.today,
  };
}
const APP_REC = (phone, at) => ({ roster_id: 7, via: 'app', phone, form_ver: '2026-12-v3', by_key: 'k|믿음|99|김시험', submitted_at: at });
const PAPER_REC = () => ({ roster_id: 7, via: 'paper', phone: '', form_ver: 'paper', by_key: 'x', submitted_at: '2026-12-18T00:00:00.000Z' });
function mkState(over) {
  return Object.assign({
    today: '2026-12-20',
    now: '2026-12-20T06:25:00.000Z',     // DB 가 넣는 시각(submitted_at default now())
    cfg: { open: '2026-12-14', close: '2026-12-31' },
    users: { [UID]: { id: UID, type: '교구', gu: '믿음', mok: '99', name: '김시험', identity_key: 'k|믿음|99|김시험' } },
    find: () => 7,                       // 명단 줄 id
    viewer: () => null,                  // 볼 분 줄 id(없으면 null)
    viewRows: [], lists: 0, vfinds: [], viewerErr: false,
    records: {}, upserts: [], finds: [], pin: null, race: null, after: null,
  }, over || {});
}
const call = async (st, name, extra) => {
  const deps = mkDeps(st);
  return J(await F.ocAction(name, Object.assign({ action: name, user_id: UID, device: 'd' }, extra || {}), deps));
};
const GOOD = { phone: '010-1234-5678', agree: true, formVer: '2026-12-v3' };

test('⑥-1 ocVisible — 기간 · 교구 계정 · 명단 셋이 모두 맞을 때만', async () => {
  assert.deepEqual(await call(mkState(), 'ocVisible'), { ok: true, show: true, view: false });
  assert.deepEqual(await call(mkState({ cfg: { open: '2027-01-01', close: '2027-01-02' } }), 'ocVisible'), { ok: true, show: false, view: false }, '기간 밖');
  assert.deepEqual(await call(mkState({ cfg: undefined }), 'ocVisible'), { ok: true, show: false, view: false }, '기간 설정 없음');
  assert.deepEqual(await call(mkState({ find: () => null }), 'ocVisible'), { ok: true, show: false, view: false }, '명단에 없음');
  const kid = mkState(); kid.users[UID].type = '교회학교';
  assert.deepEqual(await call(kid, 'ocVisible'), { ok: true, show: false, view: false }, '교회학교 계정');
  assert.equal((await call(mkState(), 'ocVisible', { user_id: '' })).error, 'no-user');
  assert.equal((await call(mkState(), 'ocVisible', { user_id: '22222222-2222-4222-8222-222222222222' })).error, 'no-user');
  assert.deepEqual(await call(mkState({ pin: 'pin-needed' }), 'ocVisible'), { ok: true, show: true, view: false }, 'ocVisible 은 확인 번호를 안 본다(첫 화면 단추용)');
});

test('⑥-2 화면이 보낸 이름 · 소속은 안 쓴다 — 명단은 users 줄의 값으로 찾는다', async () => {
  const st = mkState();
  await call(st, 'ocVisible', { name: '남', gu: '다른', mok: '12' });
  assert.deepEqual(st.finds, [{ p_name: '김시험', p_gu: '믿음', p_mok: '99' }]);
});

test('⑥-3 ocStatus', async () => {
  const st = mkState();
  const r = await call(st, 'ocStatus');
  assert.deepEqual(r, { ok: true, open: true, who: { name: '김시험', so: '믿음교구 99목장' }, record: null, close: '2026-12-31', formVer: '2026-12-v3' });
  st.records[7] = APP_REC('010-1234-5678', '2026-12-19T03:04:05.000Z');
  assert.deepEqual((await call(st, 'ocStatus')).record, { via: 'app', at: '2026-12-19T03:04:05.000Z', phone: '010-1234-5678', mine: true });
  st.records[7] = PAPER_REC();
  assert.deepEqual((await call(st, 'ocStatus')).record, { via: 'paper', at: '2026-12-18T00:00:00.000Z', phone: '', mine: true });
  assert.equal((await call(mkState({ pin: 'pin-needed' }), 'ocStatus')).error, 'pin-needed');
  assert.equal((await call(mkState({ pin: 'pin-locked' }), 'ocStatus')).error, 'pin-locked');
  assert.equal((await call(mkState({ cfg: { open: '2026-12-01', close: '2026-12-02' } }), 'ocStatus')).error, 'closed');
  assert.equal((await call(mkState({ find: () => null }), 'ocStatus')).error, 'not-listed');
  const kid = mkState(); kid.users[UID].type = '교회학교';
  assert.equal((await call(kid, 'ocStatus')).error, 'not-listed');
  assert.equal((await call(mkState(), 'ocStatus', { user_id: 'x' })).error, 'no-user');
});

test('⑥-4 ocSubmit — 오류 차례 · 넣는 값 · 다시 내도 덮어쓰지 않음', async () => {
  let st = mkState();
  const r = await call(st, 'ocSubmit', Object.assign({}, GOOD, { phone: '01012345678' }));
  assert.deepEqual(r, { ok: true, record: { via: 'app', at: '2026-12-20T06:25:00.000Z', phone: '010-1234-5678', mine: true } }, '돌려주는 기록은 DB 에서 다시 읽은 것(시각은 DB 가 넣은 값)');
  assert.equal(st.upserts.length, 1);
  assert.deepEqual(st.upserts[0].opts, { onConflict: 'roster_id', ignoreDuplicates: true }, 'insert … on conflict (roster_id) do nothing');
  assert.deepEqual(Object.keys(st.upserts[0].row).sort(), ['by_key', 'form_ver', 'phone', 'roster_id', 'via'], 'submitted_at 은 DB 가 넣는다');
  assert.equal(st.upserts[0].row.roster_id, 7); assert.equal(st.upserts[0].row.by_key, 'k|믿음|99|김시험'); assert.equal(st.upserts[0].row.form_ver, '2026-12-v3');
  // 다시 내면(두 번 눌림 · 통신 재시도 · 번호가 달라도) 덮어쓰지 않고 처음 기록을 돌려준다 — 「제출 취소」가 없으므로 번호 고치기는 선관위 「빼기」 뒤 다시
  st.now = '2026-12-20T07:00:00.000Z';
  const r2 = await call(st, 'ocSubmit', Object.assign({}, GOOD, { phone: '010-9999-8888' }));
  assert.deepEqual(r2, r, '두 번째 제출에도 at · phone 이 처음 그대로');
  assert.deepEqual(st.records[7], Object.assign({ submitted_at: '2026-12-20T06:25:00.000Z' }, st.upserts[0].row), 'DB 줄도 처음 그대로(한 줄)');
  assert.equal(Object.keys(st.records).length, 1);
  // 오류 차례
  assert.equal((await call(mkState(), 'ocSubmit', Object.assign({}, GOOD, { formVer: '2026-11-v0' }))).error, 'old-form');
  assert.equal((await call(mkState(), 'ocSubmit', Object.assign({}, GOOD, { agree: false }))).error, 'need-agree');
  assert.equal((await call(mkState(), 'ocSubmit', Object.assign({}, GOOD, { agree: 'true' }))).error, 'need-agree', '문자열 "true" 는 동의가 아니다');
  assert.equal((await call(mkState(), 'ocSubmit', Object.assign({}, GOOD, { phone: '123' }))).error, 'bad-phone');
  assert.equal((await call(mkState({ pin: 'pin-needed' }), 'ocSubmit', GOOD)).error, 'pin-needed');
  assert.equal((await call(mkState({ cfg: { open: '2026-12-01', close: '2026-12-02' } }), 'ocSubmit', GOOD)).error, 'closed');
  assert.equal((await call(mkState({ find: () => null }), 'ocSubmit', GOOD)).error, 'not-listed');
  // 종이로 받음이면 앱 제출 칸이 없다 — 종이 줄은 그대로
  st = mkState(); st.records[7] = PAPER_REC();
  assert.equal((await call(st, 'ocSubmit', GOOD)).error, 'paper-done');
  assert.deepEqual(st.records[7], PAPER_REC(), '종이 줄은 덮지 않는다');
  // 거절된 요청은 아무것도 넣지 않는다
  st = mkState(); await call(st, 'ocSubmit', Object.assign({}, GOOD, { phone: '1' }));
  assert.equal(st.upserts.length, 0); assert.deepEqual(st.records, {});
});

test('⑥-5 ocSubmit 경쟁 — 넣기 바로 앞에 다른 줄이 먼저 들어와도 먼저 든 줄이 남는다', async () => {
  // 같은 분의 다른 요청(두 번 눌림 · 두 기기)이 먼저 넣었다 → 그 기록 그대로 · ok
  let st = mkState({ race: (s) => { s.records[7] = APP_REC('010-1111-2222', '2026-12-20T06:24:59.000Z'); } });
  assert.deepEqual(await call(st, 'ocSubmit', GOOD), { ok: true, record: { via: 'app', at: '2026-12-20T06:24:59.000Z', phone: '010-1111-2222', mine: true } });
  assert.equal(st.records[7].phone, '010-1111-2222', '먼저 든 줄을 덮지 않는다');
  // 담당자가 그사이 「종이로 받음」을 눌렀다 → paper-done · 종이 줄 그대로
  st = mkState({ race: (s) => { s.records[7] = PAPER_REC(); } });
  assert.equal((await call(st, 'ocSubmit', GOOD)).error, 'paper-done');
  assert.deepEqual(st.records[7], PAPER_REC());
  // 넣은 뒤 다시 읽을 때 줄이 없다(그사이 명단에서 빠져 기록도 cascade) → not-listed
  st = mkState({ after: (s) => { delete s.records[7]; } });
  assert.equal((await call(st, 'ocSubmit', GOOD)).error, 'not-listed');
});

test('⑥-6 다른 계정이 낸 동의 — 전화번호를 가린다(뒷자리도) · 같은 키나 별칭이면 보인다 · by_key 는 응답에 없다', async () => {
  const other = () => { const s = mkState(); s.records[7] = Object.assign(APP_REC('010-1234-5678', '2026-12-19T03:04:05.000Z'), { by_key: 'k|믿음|099|김 시험' }); return s; };
  const hidden = { via: 'app', at: '2026-12-19T03:04:05.000Z', phone: '', mine: false };
  let st = other();
  assert.deepEqual((await call(st, 'ocStatus')).record, hidden, '다른 키(별칭 없음) → 번호 없음 · mine false');
  assert.deepEqual(await call(other(), 'ocSubmit', GOOD), { ok: true, record: hidden }, 'ocSubmit 도 같다(덮어쓰지 않고 가린 기록)');
  st = other(); await call(st, 'ocSubmit', GOOD);
  assert.equal(st.records[7].phone, '010-1234-5678', '덮어쓰지 않았다');
  // 같은 키 → 보인다
  st = mkState(); st.records[7] = APP_REC('010-1234-5678', '2026-12-19T03:04:05.000Z');
  assert.equal((await call(st, 'ocStatus')).record.mine, true);
  assert.equal((await call(st, 'ocStatus')).record.phone, '010-1234-5678');
  // 별칭이 이 계정이면 보인다(계정 고치기 · 합치기로 키가 바뀐 같은 분)
  st = other(); st.aliases = { 'k|믿음|099|김 시험': UID };
  assert.deepEqual((await call(st, 'ocStatus')).record, { via: 'app', at: '2026-12-19T03:04:05.000Z', phone: '010-1234-5678', mine: true });
  // 별칭이 다른 계정이면 가린다
  st = other(); st.aliases = { 'k|믿음|099|김 시험': '22222222-2222-4222-8222-222222222222' };
  assert.equal((await call(st, 'ocStatus')).record.phone, '');
  // 응답에 by_key 글자 없음
  for (const o of [await call(other(), 'ocStatus'), await call(other(), 'ocSubmit', GOOD)]) assert.ok(!JSON.stringify(o).includes('099|김'), 'by_key 가 응답에 있다');
});

test('⑦ 어떤 응답에도 user_id · 계정 번호 · identity_key 가 없다 · 모르는 액션', async () => {
  const st = mkState();
  const outs = [];
  outs.push(await call(st, 'ocVisible'), await call(st, 'ocStatus'), await call(st, 'ocSubmit', GOOD), await call(st, 'ocStatus'),
    await call(st, 'ocSubmit', GOOD), await call(mkState({ find: () => null }), 'ocStatus'));
  for (const o of outs) {
    const s = JSON.stringify(o);
    assert.ok(!s.includes('user_id') && !s.includes(UID) && !s.includes('identity_key') && !s.includes('k|믿음'), '응답에 계정 표지가 있다: ' + s);
  }
  assert.deepEqual(await call(st, 'ocNope'), { ok: false, error: 'bad-op' });
});

// ───────── ⑧ 현황 보기(2026-12-12 친구 「조회화면을 앱에 · 조회할 수 있는 대상자는 어드민에」) ─────────
const VROWS = [
  { name: '홍길동', gu: '믿음', mok: '99', via: 'app', day: '2026-12-11', pos: '안수집사', sex: '여' },
  { name: '김시험', gu: '소망교구', mok: '98목장', via: 'paper', day: '2026-12-12', pos: '장로' },
  { name: '이아직', gu: '믿음', mok: '97', via: null, day: null },
];

test('⑧-1 ocViewRow — 동의한 곳은 app · paper · none 셋 · 아직이면 날짜 없음 · 직분은 교인명부 글자 그대로(2026-12-12 · 20자까지) · 칸은 여덟만 · 성별은 남·여만', () => {
  assert.deepEqual(J(P.ocViewRow(VROWS[0])), { name: '홍길동', gu: '믿음', mok: '99', state: 'app', day: '2026-12-11', pos: '안수집사', sex: '여', birth: 0 });
  assert.deepEqual(J(P.ocViewRow(VROWS[1])), { name: '김시험', gu: '소망교구', mok: '98목장', state: 'paper', day: '2026-12-12', pos: '장로', sex: '', birth: 0 }, '장로도 그대로(친구 「2」)');
  assert.deepEqual(J(P.ocViewRow(VROWS[2])), { name: '이아직', gu: '믿음', mok: '97', state: 'none', day: '', pos: '', sex: '', birth: 0 });
  assert.deepEqual(J(P.ocViewRow({ name: 'x', gu: 'g', mok: 'm', via: 'weird', day: '2026-12-11' })).state, 'none', '모르는 값은 아직');
  assert.equal(P.ocViewRow({ name: 'x', via: null, day: '2026-12-11' }).day, '', '아직이면 날짜를 비운다');
  for (const v of ['성도', '집사', '권사', '안수집사', '장로', '목사', '은퇴협동권사']) assert.equal(P.ocViewRow({ pos: v }).pos, v);
  assert.equal(P.ocViewRow({ pos: ' 집사 ' }).pos, '집사', '앞뒤 빈칸은 뗀다');
  for (const v of ['', '   ', null, 3, {}, 'ㄱ'.repeat(21)]) assert.equal(P.ocViewRow({ pos: v }).pos, '', JSON.stringify(v) + ' 는 비운다(글자가 아니거나 20자를 넘으면)');
  assert.equal(P.ocViewRow({ birth: 1975 }).birth, 1975);
  for (const v of [null, '1975', 1899, 2101, 75]) assert.equal(P.ocViewRow({ birth: v }).birth, 0, String(v));
  for (const v of ['남', '여']) assert.equal(P.ocViewRow({ sex: v }).sex, v);
  for (const v of ['M', '', null, 1, '남자']) assert.equal(P.ocViewRow({ sex: v }).sex, '');
  assert.deepEqual(J(P.ocViewRow(null)), { name: '', gu: '', mok: '', state: 'none', day: '', pos: '', sex: '', birth: 0 });
  assert.deepEqual(Object.keys(J(P.ocViewRow(Object.assign({ phone: '010', by_key: 'k', id: 3 }, VROWS[0])))).sort(), ['birth', 'day', 'gu', 'mok', 'name', 'pos', 'sex', 'state'], '번호 · by_key · id 는 옮기지 않는다');
});

test('⑧-2 ocVisible 의 view — 볼 분이면 기간 · 명단과 상관없이 참 · 교구 계정만 · 볼 분 함수가 없으면 칸째 뺀다(모름)', async () => {
  const yes = { viewer: () => 3 };
  assert.deepEqual(await call(mkState(yes), 'ocVisible'), { ok: true, show: true, view: true });
  assert.deepEqual(await call(mkState(Object.assign({ cfg: undefined, find: () => null }, yes)), 'ocVisible'), { ok: true, show: false, view: true }, '기간 밖 · 명단 밖이어도 본다(선거가 끝나 지우기 전까지)');
  const kid = mkState(yes); kid.users[UID].type = '교회학교';
  assert.deepEqual(await call(kid, 'ocVisible'), { ok: true, show: false, view: false }, '교회학교 계정은 묻지도 않는다');
  assert.deepEqual(kid.vfinds, []);
  const st = mkState(yes);
  await call(st, 'ocVisible', { name: '남', gu: '다른', mok: '12' });
  assert.deepEqual(st.vfinds, [{ p_name: '김시험', p_gu: '믿음', p_mok: '99' }], '화면이 보낸 이름이 아니라 users 줄의 값으로');
  assert.deepEqual(await call(mkState({ viewerErr: true }), 'ocVisible'), { ok: true, show: true }, '볼 분 함수가 없거나 실패하면 view 칸째 뺀다 — 동의서 단추는 그대로');
});

test('⑧-3 ocViewList — 확인 번호 → 계정 → 볼 분 차례 · 기간과 상관없음 · 줄은 ocViewRow 꼴', async () => {
  const st = mkState({ viewer: () => 3, viewRows: VROWS, cfg: undefined, find: () => null });
  const r = await call(st, 'ocViewList');
  assert.deepEqual(r, { ok: true, rows: VROWS.map((x) => J(P.ocViewRow(x))) });
  assert.equal(st.lists, 1);
  assert.deepEqual(await call(mkState({ viewer: () => 3, viewRows: [] }), 'ocViewList'), { ok: true, rows: [] });
  assert.deepEqual(await call(mkState({ viewer: () => 3, viewRows: null }), 'ocViewList'), { ok: true, rows: [] }, '배열이 아니면 빈 목록');
  // 거절 — 목록 함수는 부르지 않는다
  let s = mkState({ viewRows: VROWS });
  assert.deepEqual(await call(s, 'ocViewList'), { ok: false, error: 'not-viewer' }); assert.equal(s.lists, 0);
  s = mkState({ viewer: () => 3, viewRows: VROWS, pin: 'pin-needed' });
  assert.equal((await call(s, 'ocViewList')).error, 'pin-needed', '확인 번호가 먼저'); assert.equal(s.lists, 0); assert.deepEqual(s.vfinds, []);
  assert.equal((await call(mkState({ viewer: () => 3, pin: 'pin-locked' }), 'ocViewList')).error, 'pin-locked');
  assert.equal((await call(mkState({ viewer: () => 3 }), 'ocViewList', { user_id: '' })).error, 'no-user');
  assert.equal((await call(mkState({ viewer: () => 3 }), 'ocViewList', { user_id: '22222222-2222-4222-8222-222222222222' })).error, 'no-user');
  const kid = mkState({ viewer: () => 3, viewRows: VROWS }); kid.users[UID].type = '교회학교';
  assert.equal((await call(kid, 'ocViewList')).error, 'not-viewer', '교구 계정만');
  // 응답에 번호 · 계정 표지 없음
  const s2 = mkState({ viewer: () => 3, viewRows: VROWS.map((x) => Object.assign({ phone: '010-1234-5678', by_key: 'k|믿음|99|김시험' }, x)) });
  const out = JSON.stringify(await call(s2, 'ocViewList'));
  for (const bad of ['010-1234', 'k|믿음', UID, 'user_id', 'identity_key']) assert.ok(!out.includes(bad), bad + ' 가 응답에 있다');
});

// ───────── ⑨ 동의 취소(2026-12-15 친구) — 받는 기간 안 · 앱으로 낸 계정만 ─────────
test('⑨ ocCancel — 앱으로 낸 계정은 기록이 지워지고 다시 낼 수 있다 · 두 번 눌려도 성공', async () => {
  const st = mkState({ records: { 7: APP_REC('010-1234-5678', '2026-12-20T00:00:00.000Z') } });
  assert.deepEqual(await call(st, 'ocCancel'), { ok: true, record: null });
  assert.equal(st.records[7], undefined);
  assert.deepEqual(await call(st, 'ocCancel'), { ok: true, record: null }, '이미 없으면 그대로 성공');
  assert.equal((await call(st, 'ocSubmit', GOOD)).record.via, 'app', '취소한 뒤 다시 낼 수 있다');
});

test('⑨ ocCancel — 종이 · 다른 계정 · 기간 밖 · 명단 밖 · 확인 번호는 지우지 않는다', async () => {
  const other = Object.assign(APP_REC('010-1234-5678', '2026-12-20T00:00:00.000Z'), { by_key: 'k|다른' });
  for (const [over, error] of [
    [{ records: { 7: PAPER_REC() } }, 'paper-done'],
    [{ records: { 7: other } }, 'not-mine'],
    [{ records: { 7: APP_REC('010-1234-5678', '2026-12-20T00:00:00.000Z') }, today: '2027-01-01' }, 'closed'],
    [{ records: { 7: APP_REC('010-1234-5678', '2026-12-20T00:00:00.000Z') }, find: () => null }, 'not-listed'],
    [{ records: { 7: APP_REC('010-1234-5678', '2026-12-20T00:00:00.000Z') }, pin: 'pin-needed' }, 'pin-needed'],
  ]) {
    const st = mkState(over);
    assert.deepEqual(await call(st, 'ocCancel'), { ok: false, error });
    assert.ok(st.records[7], error + ' — 기록은 남는다');
  }
});

test('⑨ ocStatus 는 받는 마지막 날(close)을 준다 — 화면이 「M월 D일까지」로 말한다', async () => {
  assert.equal((await call(mkState(), 'ocStatus')).close, '2026-12-31');
});
