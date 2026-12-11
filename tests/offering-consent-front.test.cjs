// 📝 헌금내역조회동의서(앱으로 받기) — 화면 쪽 시험(2026-12-11 · 설계 docs/superpowers/specs/2026-12-11-offering-consent-design.md §3)
//
//   node --test tests/offering-consent-front.test.cjs
//
// ⚠️ 꾸러미를 쓰지 않는다(node:test·node:assert·node:fs·node:path·node:vm 뿐) — tools/preflight.py 가 배포 앞 그물에 건다.
// ⚠️ 예시 이름은 꾸민 값(홍길동 · 믿음교구 99목장)만 — 저장소가 공개다.
//
// 무엇을 지키나
//   ① js/api.js 메서드 셋 — 액션 이름 · body 칸(이름 표 그대로) · 취소 메서드는 없다(친구 2026-12-11)
//   ② 문 — 캐시가 없으면 숨김 · "1" 일 때만 보임 · 못 물으면 캐시 그대로 · 값이 바뀌면 첫 화면을 다시 그림
//   ③ 배선 — HA_GROUPS 「교회 생활」 끝 · 줄 아이콘 · 옛 첫 화면 단추 · 제목 조건 · 누름(확인 번호 문 + 지연 파일) · LAZY_JS · 부르는 자리 · 로그아웃 때 지움
//   ④ (Task 8) js/offering-consent.js 순수 함수 · 글 · 「동의 확인」 화면 · 들어오는 길 · OC_FORM_VER 가 서버 상수와 같은가
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const read = (...f) => fs.readFileSync(path.join(__dirname, '..', ...f), 'utf8').replace(/\r\n/g, '\n');
const APP = read('app.js');
const API = read('js', 'api.js');
const J = (x) => JSON.parse(JSON.stringify(x));   // 다른 realm(vm) 의 객체를 견줄 때
// app.js 에서 함수 하나를 떼어 온다 — 줄 맨 앞 「function 이름(」부터 줄 맨 앞 「}」까지
function fnSrc(name) {
  const m = new RegExp('\\n((?:async )?function ' + name + '\\([^)]*\\) \\{[\\s\\S]*?\\n\\})').exec(APP);
  assert.ok(m, name + ' 를 app.js 에서 못 찾았다');
  return m[1];
}
function constLine(name) {
  const m = new RegExp('\\nconst ' + name + ' = [^\\n]*;').exec(APP);
  assert.ok(m, 'const ' + name + ' 를 app.js 에서 못 찾았다');
  return m[0].slice(1);
}
const tick = () => new Promise((ok) => setTimeout(ok, 5));

test('① js/api.js — 헌금내역조회동의서 메서드 셋(액션 이름 · body 칸 = 이름 표) · 취소 메서드 없음', () => {
  const s = API.indexOf('const api = {'), e = API.indexOf('\n};', s);
  assert.ok(s >= 0 && e > s, 'api 객체를 못 찾았다 — 이 검사가 낡았다');
  const api = vm.runInNewContext('(' + API.slice(s + 'const api = '.length, e + 2) + ')', { supaCall: (a, p) => [a, p] });
  assert.deepEqual(J(api.ocVisible('u1')), ['ocVisible', { user_id: 'u1' }]);
  assert.deepEqual(J(api.ocStatus('u1')), ['ocStatus', { user_id: 'u1' }]);
  assert.deepEqual(J(api.ocSubmit('u1', '010-1234-5678', '2026-12-v2')), ['ocSubmit', { user_id: 'u1', phone: '010-1234-5678', agree: true, formVer: '2026-12-v2' }]);
  assert.equal(api.ocCancel, undefined, '「제출 취소」는 없다(친구 2026-12-11 — 거두기는 선거관리위원회 「빼기」)');
  assert.ok(!API.includes('ocCancel'), 'js/api.js 에 ocCancel 글자가 없다');
});

// 문 구간만 잘라 돌린다 — localStorage · loadUser · api · document · renderSummary 만 쓴다
function mkDoor(opts) {
  opts = opts || {};
  const store = Object.assign({}, opts.store || {});
  const log = { render: 0, asked: [] };
  const ctx = {
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    loadUser: () => (opts.noUser ? null : { user_id: opts.uid || 'u1' }),
    window: { api: {} },
    document: { querySelector: (sel) => (opts.onHome && sel === '.todo-go' ? {} : null) },
    renderSummary: () => { log.render++; },
  };
  ctx.window.api.ocVisible = (uid) => { log.asked.push(uid); return opts.reply ? opts.reply() : Promise.resolve({ ok: true, show: true }); };
  ctx.api = ctx.window.api;
  vm.createContext(ctx);
  vm.runInContext([constLine('OC_SHOW_KEY'), fnSrc('ocVisibleCached'), fnSrc('refreshOcVisible')].join('\n'), ctx);
  return { ctx, store, log };
}

test('② 문 — 캐시가 없으면 숨김 · 값이 "1" 일 때만 보임 · 사람마다 따로', () => {
  assert.equal(mkDoor().ctx.ocVisibleCached(), false, '캐시 없음 = 모름 = 숨김');
  assert.equal(mkDoor({ store: { 'oc-show-u1': '1' } }).ctx.ocVisibleCached(), true);
  for (const bad of ['0', '', 'true', 'on', 'yes', '2']) assert.equal(mkDoor({ store: { 'oc-show-u1': bad } }).ctx.ocVisibleCached(), false, JSON.stringify(bad) + ' 는 참이 아니다');
  assert.equal(mkDoor({ store: { 'oc-show-u2': '1' } }).ctx.ocVisibleCached(), false, '다른 분의 캐시는 안 본다');
  assert.equal(mkDoor({ noUser: true, store: { 'oc-show-u1': '1' } }).ctx.ocVisibleCached(), false, '로그인 전');
});

test('② 문 — 서버 값을 담는다 · show 가 true 일 때만 "1" · 못 물으면 캐시 그대로 · 바뀌면 첫 화면을 다시 그린다', async () => {
  let d = mkDoor({ reply: () => Promise.resolve({ ok: true, show: true }), onHome: true });
  d.ctx.refreshOcVisible(); await tick();
  assert.deepEqual(d.log.asked, ['u1']);
  assert.equal(d.store['oc-show-u1'], '1'); assert.equal(d.log.render, 1, '0 → 1 로 바뀌었고 첫 화면이 떠 있다');
  d = mkDoor({ store: { 'oc-show-u1': '1' }, reply: () => Promise.resolve({ ok: true, show: true }), onHome: true });
  d.ctx.refreshOcVisible(); await tick();
  assert.equal(d.log.render, 0, '값이 그대로면 다시 그리지 않는다');
  d = mkDoor({ store: { 'oc-show-u1': '1' }, reply: () => Promise.resolve({ ok: true, show: false }), onHome: true });
  d.ctx.refreshOcVisible(); await tick();
  assert.equal(d.store['oc-show-u1'], '0'); assert.equal(d.log.render, 1, '명단에서 빠졌다 — 단추가 사라지게 다시 그린다');
  d = mkDoor({ reply: () => Promise.resolve({ ok: true, show: 'true' }) });
  d.ctx.refreshOcVisible(); await tick();
  assert.equal(d.store['oc-show-u1'], '0', 'show 는 불리언 true 만 참');
  d = mkDoor({ reply: () => Promise.resolve({ ok: true, show: true }), onHome: false });
  d.ctx.refreshOcVisible(); await tick();
  assert.equal(d.log.render, 0, '첫 화면이 아니면 그리지 않는다(늦게 온 값이 다른 화면을 덮지 않게)');
  // 모름 — 캐시를 그대로 둔다
  for (const reply of [() => Promise.reject(new Error('net')), () => Promise.resolve({ ok: false, error: 'no-user' }), () => Promise.resolve(null)]) {
    d = mkDoor({ store: { 'oc-show-u1': '1' }, reply, onHome: true });
    d.ctx.refreshOcVisible(); await tick();
    assert.equal(d.store['oc-show-u1'], '1', '못 물으면 캐시를 바꾸지 않는다'); assert.equal(d.log.render, 0);
  }
  d = mkDoor({ noUser: true }); d.ctx.refreshOcVisible(); await tick();
  assert.deepEqual(d.log.asked, [], '로그인 전에는 묻지 않는다');
});

test('③ app.js 배선 — 묶음 · 줄 아이콘 · 옛 첫 화면 단추 · 제목 조건 · 누름 · 지연 파일 · 부르는 자리 · 지움', () => {
  const ha = APP.slice(APP.indexOf('const HA_GROUPS = ['), APP.indexOf('];', APP.indexOf('const HA_GROUPS = [')));
  const life = /\{ title: "교회 생활", ids: \[([^\]]*)\]/.exec(ha);
  assert.ok(life, '「교회 생활」 묶음을 못 찾았다');
  const ids = [...life[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
  assert.deepEqual(ids, ['open-ministry-history', 'open-edu', 'open-duty'], '「교회 생활」에는 없다(2026-12-11 친구 「새 소식 제일 위로」)');
  const news = /const HA_NEWS = \[([^\]]*)\];/.exec(APP);
  assert.ok(news, 'HA_NEWS 를 못 찾았다');
  assert.equal([...news[1].matchAll(/"([^"]+)"/g)].map((x) => x[1])[0], 'open-offering-consent', '「새 소식」 맨 위(친구 2026-12-11)');
  const icon = APP.slice(APP.indexOf('const HA_ROW_ICON = {'), APP.indexOf('};', APP.indexOf('const HA_ROW_ICON = {')));
  assert.ok(icon.includes('"open-offering-consent": "pen"'), '줄 아이콘(기존 그림 pen)');
  assert.ok(APP.includes('${ocVisibleCached() ? \'<button class="summary-help" id="open-offering-consent">📝 헌금내역조회동의서</button>\' : ""}'), '옛 첫 화면 단추');
  assert.ok(APP.includes('${ministryVisible() || eduVisible() || dutyVisible() || ocVisibleCached() ? `<div class="grp-title">교회 생활</div>` : ""}'), '제목 조건');
  assert.ok(APP.includes('lifeEnter(() => withLazyJs("offeringConsent", () => {'), '확인 번호 문 → 지연 파일');
  assert.ok(APP.includes('if (typeof openOfferingConsent === "function") openOfferingConsent();'), '부르는 자리는 typeof 로 지킨다');
  assert.ok(APP.includes('loadLazyJs("offeringConsent").catch(() => {});'), '확인 번호 문을 묻는 동안 함께 받는다');
  assert.ok(/offeringConsent: \{ src: "js\/offering-consent\.js", fn: "openOfferingConsent" \},/.test(APP), 'LAZY_JS 한 줄');
  const bl = APP.slice(APP.indexOf('const b = document.getElementById("open-offering-consent")'), APP.indexOf('const b = document.getElementById("open-offering-consent")') + 900);
  assert.ok(!bl.includes('lazyJsSoon'), '미리 받지 않는다(명단에 든 소수만 보는 단추)');
  // 부르는 자리 — 로그인한 뒤 refreshMinistryTester 바로 뒤 · 사람이 바뀐 자리
  assert.ok(/refreshMinistryTester\(\); \/\/ 사역신청 시험 참여자[^\n]*\n  refreshOcVisible\(\);/.test(APP), 'enterAfterLogin 에서');
  assert.ok(APP.includes('{ refreshMinistryTester(); refreshOcVisible(); }'), 'user_id 가 바뀐 자리에서도');
  // 지움
  assert.ok(APP.includes('k.indexOf(MIN_TESTER_KEY) === 0 || k.indexOf(OC_SHOW_KEY) === 0)) {'), 'clearPersonalData 가 oc-show- 를 지운다');
});

// ───────── ④ js/offering-consent.js (Task 8) ─────────
const OCJS = read('js', 'offering-consent.js');
const CSS = read('style.css');
const NET = '지금 보낼 수 없어요. 잠시 뒤 다시 해 주세요.';
const ASK = '동의를 거두시거나 전화번호를 고치시려면 선거관리위원회에 말씀해 주세요.';
const txt = (h) => String(h).replace(/<[^>]+>/g, '');   // 그려진 글(태그를 뺀 것)
function ocCtx() {   // 맨 위가 선언뿐이라 DOM 없이 돌아간다
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(OCJS, ctx);
  return ctx;
}
// 들어오는 길을 가짜 화면으로 돌린다 — document 는 .oc-wrap 하나와 id 로 찾는 칸만 · 단추의 누름은 on<이름> 으로 남긴다
function ocRun(status, submit) {
  const wrap = { innerHTML: '' }, els = {}, calls = [], store = {};
  const el = (id) => els[id] || (els[id] = { id, value: '', checked: false, disabled: false, hidden: false, innerHTML: '', textContent: '',
    addEventListener(t, f) { this['on' + t] = f; }, focus() {} });
  const ctx = {
    document: { querySelector: (s) => (s === '.oc-wrap' ? wrap : null), getElementById: el },
    window: { scrollTo() {} },
    localStorage: { setItem: (k, v) => { store[k] = String(v); }, getItem: (k) => (k in store ? store[k] : null) },
    loadUser: () => ({ user_id: 'u1' }), homeFabLabel: () => '첫 화면으로', renderSummary() {}, renderEntryScreen() {},
    api: {
      ocStatus: (uid) => { calls.push(['ocStatus', uid]); return status(); },
      ocSubmit: (uid, phone, ver) => { calls.push(['ocSubmit', uid, phone, ver]); return submit(); },
    },
  };
  vm.createContext(ctx);
  vm.runInContext('const OC_SHOW_KEY = "oc-show-";', ctx);   // app.js 의 것(브라우저에선 전역 이름으로 보인다)
  vm.runInContext(OCJS, ctx);
  return { ctx, wrap, els, calls, store };
}

test('④ OC_FORM_VER — 서버 상수(supabase/functions/api/offering-consent.ts)와 글자까지 같다', () => {
  const srv = /OC_FORM_VER\s*=\s*"([^"]+)"/.exec(read('supabase', 'functions', 'api', 'offering-consent.ts'));
  const cli = /\nvar OC_FORM_VER = "([^"]+)";/.exec(OCJS);
  assert.ok(srv, '서버 상수를 못 찾았다'); assert.ok(cli, '화면 상수를 못 찾았다');
  assert.equal(cli[1], srv[1], '문구 판이 갈렸다 — 서버가 old-form 으로 모두 돌려보낸다');
  assert.equal(ocCtx().OC_FORM_VER, srv[1]);
});

test('④ ocPhoneOk — 숫자만 세어 10~11자리 · 01 로 시작(서버 ocPhoneNorm 과 같은 판정)', () => {
  const c = ocCtx();
  for (const ok of ['010-1234-5678', '01012345678', '010 1234 5678', '011-123-4567', '0111234567', ' 010.1234.5678 ', '010-1234-567']) assert.equal(c.ocPhoneOk(ok), true, ok);
  for (const bad of ['', '010-123-456', '010-1234-56789', '02-2686-5871', '110-1234-5678', '번호', null, undefined, '010-1234-5678-9']) assert.equal(c.ocPhoneOk(bad), false, String(bad));
});

test('④ ocPhoneFmt — 010-1234-5678 / 011-123-4567 꼴 · 맞지 않으면 그대로', () => {
  const c = ocCtx();
  assert.equal(c.ocPhoneFmt('01012345678'), '010-1234-5678');
  assert.equal(c.ocPhoneFmt('010 1234 5678'), '010-1234-5678');
  assert.equal(c.ocPhoneFmt('0111234567'), '011-123-4567');
  assert.equal(c.ocPhoneFmt('010123'), '010123', '다 안 쳤으면 손대지 않는다');
});

test('④ 날짜·시각 글(KST) — ocAtText 해·요일·오전/오후·시·분 · ocDayText 날짜만(서버 ISO 글) · ocDateText 오늘', () => {
  const c = ocCtx();
  // 시각은 서버 record.at 꼴(ISO 글)로 넘긴다 — 이 폰 시계·시간대와 상관없이 같은 글
  assert.equal(c.ocAtText('2026-12-11T06:25:00.000Z'), '2026년 12월 11일(금) 오후 3시 25분', '설계서 §3-3 의 꼴');
  assert.equal(c.ocAtText('2026-12-11T06:05:00Z'), '2026년 12월 11일(금) 오후 3시 5분');
  assert.equal(c.ocAtText('2026-12-11T00:30:00Z'), '2026년 12월 11일(금) 오전 9시 30분');
  assert.equal(c.ocAtText('2026-12-10T15:00:00Z'), '2026년 12월 11일(금) 오전 12시 0분', 'UTC 로는 어제 — KST 자정은 오전 12시');
  assert.equal(c.ocAtText('2026-12-11T03:00:00Z'), '2026년 12월 11일(금) 오후 12시 0분', '정오는 오후 12시');
  assert.equal(c.ocAtText('2026-12-13T01:00:00Z'), '2026년 12월 13일(일) 오전 10시 0분', '일요일');
  assert.equal(c.ocAtText('2026-12-31T15:30:00Z'), '2027년 1월 1일(금) 오전 12시 30분', 'KST 로 해가 바뀐 밤');
  assert.equal(c.ocAtText('엉뚱'), ''); assert.equal(c.ocAtText(null), ''); assert.equal(c.ocAtText(undefined), '');
  assert.equal(c.ocDayText('2026-12-09T03:00:00.000Z'), '2026년 12월 9일');
  assert.equal(c.ocDayText('2026-12-08T15:00:00Z'), '2026년 12월 9일', 'UTC 로는 어제여도 KST 로는 그날');
  assert.equal(c.ocDayText('x'), ''); assert.equal(c.ocDayText(null), '');
  // ocDateText(Date) — 동의서의 「오늘」. Date 는 vm 안에서 만든다(바깥 Date 는 다른 realm)
  const day = (iso) => vm.runInContext('ocDateText(new Date(' + JSON.stringify(iso) + '))', c);
  assert.equal(day('2026-12-11T00:00:00+09:00'), '2026년 12월 11일');
  assert.equal(day('2026-12-10T15:30:00Z'), '2026년 12월 11일', 'UTC 로는 어제여도 KST 로는 오늘');
  assert.equal(day('2026-12-11T14:59:59Z'), '2026년 12월 11일');
  assert.equal(day('2026-12-11T15:00:00Z'), '2026년 12월 12일');
  assert.equal(c.ocDateText(new Date('2026-12-11T00:00:00+09:00')), '2026년 12월 11일', '바깥 realm 의 Date 도 받는다(instanceof 를 안 쓴다)');
  assert.equal(c.ocDateText(new Date('x')), ''); assert.equal(c.ocDateText(null), ''); assert.equal(c.ocDateText('2026-12-11'), '');
});

test('④ ocErrMsg — 오류 말(성도님 탓으로 들리지 않게) · 코드 문자열도 Error 도 받는다', () => {
  const c = ocCtx();
  assert.equal(c.ocErrMsg(new Error('closed')), '받는 기간이 끝났어요. 선거관리위원회에 문의해 주세요.');
  assert.equal(c.ocErrMsg('not-listed'), '이 동의서를 낼 수 있는 분이 아니에요.');
  assert.equal(c.ocErrMsg('bad-phone'), '휴대폰 번호를 다시 확인해 주세요.');
  assert.equal(c.ocErrMsg('need-agree'), '동의에 체크해 주세요.');
  assert.match(c.ocErrMsg('old-form'), /새로 고쳐/);
  assert.match(c.ocErrMsg('pin-needed'), /교회 생활 확인 번호/, '기존 lifeEnter 흐름의 말 — 확인 번호');
  assert.match(c.ocErrMsg('pin-locked'), /오늘은 여기까지예요/);
  assert.match(c.ocErrMsg('paper-done'), /종이 동의서/);
  assert.equal(c.ocErrMsg(new Error('Failed to fetch')), NET, '통신 실패 · 모르는 코드');
  assert.equal(c.ocErrMsg('no-record'), NET, '취소 액션이 없으니 그 코드도 모르는 코드');
  assert.equal(c.ocErrMsg(undefined), NET);
});

test('④ 동의서 글 — 종이 양식 그대로 · 안내 세 줄 글자 그대로 · 제출 장소 문장은 뺌 · 성명·소속은 입력칸이 아님 · 「본인 확인」이란 말 없음', () => {
  const c = ocCtx();
  const html = c.ocFormHtml({ name: '홍<b>길동', so: '믿음교구 99목장' }, '2026년 12월 11일');
  assert.ok(txt(html).includes('대한예수교 장로회 고척교회 선거관리위원회 귀중'), '귀중 — 두 줄로 그려도 글은 한 문장');
  for (const s of ['1. 목적 : 항존직 선거관리위원회가 조회', '2. 범위 : 2024~2026년 헌금내역']) assert.ok(txt(html).includes(s), '빠진 글: ' + s);
  assert.ok(html.includes('1. <b>목적</b> : ') && html.includes('2. <b>범위</b> : '), '「목적」「범위」는 진한 글씨(친구 2026-12-11)');
  assert.ok(CSS.includes('.oc-items b') && CSS.includes('.dark .oc-items b'), '진한 색 · 어두운 모드 짝');
  for (const s of ['개인정보(헌금내역)조회 동의서',
    '본인은 교회에 있는 아래의 사용목적에 맞게 헌금내역(24~26년)을 조회하는데 대하여 동의합니다.',
    '— 아 래 —',
    '2026년 12월 11일', '전화번호', '위 내용을 읽고 동의합니다'])
    assert.ok(html.includes(s), '빠진 글: ' + s);
  assert.ok(txt(html).includes('동의자 성명 : 홍&lt;b&gt;길동'), '성명 줄 · 이름은 이스케이프해서 그린다');
  assert.ok(txt(html).includes('교구/목장 : 믿음교구 99목장')); assert.ok(!txt(html).includes('소속교구'), '줄 이름은 「교구/목장」(친구 2026-12-11) — 「소속교구/목장」이 아니다'); assert.ok(html.includes('<span>대한예수교 장로회 고척교회</span> <span>선거관리위원회 귀중</span>'), '귀중은 두 줄 — 「…고척교회」 / 「선거관리위원회 귀중」(친구 2026-12-11)');
  assert.ok(!html.includes('홍<b>'));
  // 안내 세 줄 — 글자 그대로(친구 결정 2026-12-11). 파일에도 · 그려진 글에도
  const NOTES = ['동의하지 않으실 수 있습니다. 다만 동의서를 제출하지 않으시면 후보에 오르지 못할 수 있습니다.',
    '앱으로 내신 동의 기록은 항존직 선거가 끝나면 지웁니다.', '앱으로 내시면 종이 동의서는 따로 내지 않으셔도 됩니다.'];
  for (const s of NOTES) { assert.ok(OCJS.includes(s), 'js/offering-consent.js 에 없다: ' + s); assert.ok(html.includes(s), '화면에 안 그려진다: ' + s); }
  assert.deepEqual(Array.from(c.OC_NOTES), NOTES, '순서도 이 차례');
  assert.ok(!OCJS.includes('비치함'), '종이 양식의 「사무실 비치함」 문장은 앱에서 뺀다');
  assert.ok(!OCJS.includes('본인 확인'), '「본인 확인」이라는 말을 쓰지 않는다(전화번호는 본인 확인이 아니다 — 설계서 §2)');
  assert.ok(!/<input[^>]*id="oc-name"/.test(html) && !/<input[^>]*id="oc-so"/.test(html), '성명·소속은 입력칸이 아니다');
  assert.ok(/<input[^>]*id="oc-phone"[^>]*inputmode="tel"/.test(html), '전화번호 칸 inputmode=tel');
  assert.ok(/id="oc-submit"[^>]*disabled/.test(html), '체크 전에는 제출 단추가 눌리지 않는다');
  assert.ok(html.includes('id="oc-agree"'));
});

test('④ 「동의 확인」 화면 — 동의서 머리 · 성명 · 소속 · 전화번호 · 동의 일시(서버 at · 해·요일·오전/오후·시·분) · 동의한 곳 : 앱 / 종이는 날짜만 · 취소 단추 없음 · 안내 한 줄', () => {
  const c = ocCtx();
  const WHO = { name: '홍길동', so: '믿음교구 99목장' };
  const app = c.ocDoneHtml({ via: 'app', at: '2026-12-11T06:25:00.000Z', phone: '010-1234-5678' }, WHO);
  const a = txt(app);
  for (const s of ['✅ 동의하셨어요', '개인정보(헌금내역)조회 동의서', '대한예수교 장로회 고척교회 선거관리위원회 귀중',
    '1. 목적 : 항존직 선거관리위원회가 조회', '2. 범위 : 2024~2026년 헌금내역',
    '동의자 성명 : 홍길동', '교구/목장 : 믿음교구 99목장', '전화번호 : 010-1234-5678',
    '동의 일시 : 2026년 12월 11일(금) 오후 3시 25분', '동의한 곳 : 앱', ASK])
    assert.ok(a.includes(s), '앱 — 빠진 글: ' + s);
  assert.ok(!a.includes('동의한 곳 : 종이') && !a.includes('선거관리위원회 확인 :'));
  const paper = c.ocDoneHtml({ via: 'paper', at: '2026-12-09T03:00:00.000Z', phone: '' }, WHO);
  const p = txt(paper);
  for (const s of ['✅ 동의하셨어요', '개인정보(헌금내역)조회 동의서', '대한예수교 장로회 고척교회 선거관리위원회 귀중',
    '동의자 성명 : 홍길동', '교구/목장 : 믿음교구 99목장', '동의한 곳 : 종이', '선거관리위원회 확인 : 2026년 12월 9일', ASK])
    assert.ok(p.includes(s), '종이 — 빠진 글: ' + s);
  assert.ok(!p.includes('동의 일시') && !p.includes('전화번호 :') && !/\d+시 \d+분/.test(p) && !p.includes('동의한 곳 : 앱'), '종이는 날짜만 — 서명하신 시각이 아니다 · 전화번호 줄 없음');
  for (const h of [app, paper]) {
    assert.ok(!h.includes('제출 취소') && !h.includes('<button') && !h.includes('<input'), '취소 단추·입력칸이 없다(친구 2026-12-11)');
  }
  const esc = c.ocDoneHtml({ via: 'app', at: '2026-12-11T06:25:00.000Z', phone: '<i>' }, { name: '홍<b>길동', so: '' });
  assert.ok(esc.includes('&lt;i&gt;') && esc.includes('홍&lt;b&gt;길동') && !esc.includes('<i>') && !esc.includes('홍<b>'), '번호·이름도 이스케이프');
});

test('④ 「동의 확인」 — 다른 앱 계정이 낸 동의(mine false)는 전화번호 줄 없이 안내 한 줄 · mine true · mine 없음은 그대로', () => {
  const c = ocCtx();
  const WHO = { name: '홍길동', so: '믿음교구 99목장' }, NOTE = '다른 앱 계정으로 내신 동의예요. 전화번호는 그 계정에서만 보여요.';
  const at = '2026-12-11T06:25:00.000Z';
  const other = txt(c.ocDoneHtml({ via: 'app', at, phone: '', mine: false }, WHO));
  assert.ok(other.includes(NOTE) && other.includes(ASK) && other.includes('동의 일시 :') && other.includes('동의한 곳 : 앱'));
  assert.ok(!other.includes('전화번호 :'), '번호 줄이 없다');
  assert.ok(other.indexOf(NOTE) < other.indexOf(ASK), '안내 목록 맨 앞');
  for (const rec of [{ via: 'app', at, phone: '010-1234-5678', mine: true }, { via: 'app', at, phone: '010-1234-5678' }]) {
    const t = txt(c.ocDoneHtml(rec, WHO));
    assert.ok(t.includes('전화번호 : 010-1234-5678') && !t.includes(NOTE));
  }
  assert.ok(!txt(c.ocDoneHtml({ via: 'paper', at, phone: '', mine: true }, WHO)).includes(NOTE));
});

test('④ 들어오는 길 — 낸 분은 바로 「동의 확인」 · 아직이면 동의서 → 제출 → 「동의 확인」 · 명단에서 빠지거나 기간이 끝나면 문을 닫는다', async () => {
  const WHO = { name: '홍길동', so: '믿음교구 99목장' };
  const REC = { via: 'app', at: '2026-12-11T06:25:00.000Z', phone: '010-1234-5678' };
  // 이미 앱으로 낸 분 — 다시 열면 동의서가 아니라 「동의 확인」으로 바로
  let d = ocRun(() => Promise.resolve({ ok: true, open: true, who: WHO, record: REC, formVer: '2026-12-v2' }));
  d.ctx.openOfferingConsent(); await tick();
  assert.deepEqual(d.calls, [['ocStatus', 'u1']]);
  assert.ok(d.wrap.innerHTML.includes('✅ 동의하셨어요'), '「동의 확인」 화면');
  assert.ok(txt(d.wrap.innerHTML).includes('동의 일시 : 2026년 12월 11일(금) 오후 3시 25분'), '서버 at 의 시각');
  assert.ok(!d.wrap.innerHTML.includes('id="oc-submit"') && !d.wrap.innerHTML.includes('id="oc-phone"'), '제출 칸이 없다');
  // 아직 — 동의서 → 체크 · 번호 → 제출(화면의 OC_FORM_VER 로) → 서버가 준 기록으로 「동의 확인」
  d = ocRun(() => Promise.resolve({ ok: true, open: true, who: WHO, record: null, formVer: '2026-12-v2' }), () => Promise.resolve({ ok: true, record: REC }));
  d.ctx.openOfferingConsent(); await tick();
  assert.ok(d.wrap.innerHTML.includes('id="oc-submit"'), '동의서');
  d.els['oc-agree'].checked = true; d.els['oc-agree'].onchange();
  assert.equal(d.els['oc-submit'].disabled, false, '체크하면 단추가 풀린다');
  d.els['oc-phone'].value = '123'; d.els['oc-submit'].onclick();
  assert.equal(d.calls.length, 1, '번호가 맞지 않으면 서버에 보내지 않는다');
  assert.equal(d.els['oc-err'].textContent, '휴대폰 번호를 다시 확인해 주세요.');
  d.els['oc-phone'].value = '010 1234 5678'; d.els['oc-submit'].onclick(); await tick();
  assert.deepEqual(d.calls[1], ['ocSubmit', 'u1', '010 1234 5678', '2026-12-v2'], '제출은 화면의 OC_FORM_VER 로');
  const t = txt(d.wrap.innerHTML);
  assert.ok(t.includes('✅ 동의하셨어요') && t.includes('동의자 성명 : 홍길동') && t.includes('동의한 곳 : 앱') && t.includes(ASK), '낸 뒤 「동의 확인」(성명은 ocStatus 의 who)');
  // 명단에서 빠짐 · 기간 끝 — 문 캐시를 "0" 으로(첫 화면으로 돌아가면 단추가 사라지게) · 말
  for (const [st, msg] of [[() => Promise.reject(new Error('not-listed')), '이 동의서를 낼 수 있는 분이 아니에요.'],
    [() => Promise.resolve({ ok: false, error: 'closed' }), '받는 기간이 끝났어요. 선거관리위원회에 문의해 주세요.']]) {
    d = ocRun(st); d.ctx.openOfferingConsent(); await tick();
    assert.equal(d.store['oc-show-u1'], '0', msg);
    assert.ok(d.wrap.innerHTML.includes(msg));
  }
  d = ocRun(() => Promise.reject(new Error('Failed to fetch'))); d.ctx.openOfferingConsent(); await tick();
  assert.equal(d.store['oc-show-u1'], undefined, '통신 실패는 문을 건드리지 않는다'); assert.ok(d.wrap.innerHTML.includes(NET));
});

test('④ 배선 — 서버 액션은 api 메서드 둘로만 · 취소 길 없음(친구 2026-12-11) · 교육 화면 틀 · 아이폰 띠 안 씀 · 큰 글씨 · 어두운 모드 짝', () => {
  assert.ok(OCJS.includes('api.ocStatus(') && OCJS.includes('api.ocSubmit(uid, phone.value, OC_FORM_VER)'));
  for (const s of ['ocCancel', 'oc-cancel', '제출 취소', 'appConfirm']) assert.ok(!OCJS.includes(s), '취소 길은 없다: ' + s);
  assert.ok(OCJS.includes(ASK), '취소 단추 대신 안내 한 줄');
  assert.ok(OCJS.includes('edu-wrap') && OCJS.includes('home-fab'), '교육 화면의 틀을 빌린다');
  assert.ok(!OCJS.includes('test-ref-sticky'), '아이폰 앱이 읽는 띠는 쓰지 않는다');
  for (const s of ['html[data-fs="lg"] .oc-paper', 'html[data-fs="xl"] .oc-paper', 'html[data-fs="lg"] .oc-phone', 'html[data-fs="xl"] .oc-phone',
    '.dark .oc-paper', '.dark .oc-v', '.dark .oc-err', '.dark .oc-btn'])
    assert.ok(CSS.includes(s), 'style.css 에 없다: ' + s);
});

test('④ 전화번호 칸 — 치는 동안 「-」를 저절로(친구 2026-12-11) · 11자리 3-4-4 · 010 아닌 10자리 3-3-4 · 숫자만 · 11자리까지', async () => {
  const c = ocCtx();
  const cases = [['', ''], ['010', '010'], ['0101', '010-1'], ['0101234', '010-1234'], ['01012345', '010-1234-5'],
    ['01012345678', '010-1234-5678'], ['010-1234-5678', '010-1234-5678'], ['010123456789', '010-1234-5678'],
    ['0111234567', '011-123-4567'], ['0101234567', '010-1234-567'], ['abc010 12', '010-12']];
  for (const [i, o] of cases) assert.equal(c.ocPhoneLive(i), o, i);
  // 배선 — 칸에 치면(input) 그 자리에서 바뀐다
  const d = ocRun(() => Promise.resolve({ ok: true, open: true, who: { name: '홍길동', so: '믿음교구 99목장' }, record: null, formVer: '2026-12-v2' }));
  d.ctx.openOfferingConsent(); await tick();
  d.els['oc-phone'].value = '01012345678'; d.els['oc-phone'].oninput();
  assert.equal(d.els['oc-phone'].value, '010-1234-5678');
});

test('④ 「동의 확인」 동의 일시는 두 줄 — 첫 줄 날짜(요일) · 둘째 줄 시각(친구 2026-12-11) · 글로 읽으면 한 줄', () => {
  const c = ocCtx();
  assert.deepEqual(JSON.parse(JSON.stringify(c.ocAtParts('2026-12-11T06:25:00.000Z'))), { day: '2026년 12월 11일(금)', time: '오후 3시 25분' });
  assert.deepEqual(JSON.parse(JSON.stringify(c.ocAtParts('nope'))), { day: '', time: '' });
  const html = c.ocDoneHtml({ via: 'app', at: '2026-12-11T06:25:00.000Z', phone: '010-1234-5678' }, { name: '홍길동', so: '믿음교구 99목장' });
  assert.ok(html.includes('<span class="oc-vv"><b class="oc-v">2026년 12월 11일(금)</b> <b class="oc-v">오후 3시 25분</b></span>'), '두 줄 꼴');
  assert.ok(txt(html).includes('동의 일시 : 2026년 12월 11일(금) 오후 3시 25분'));
  assert.ok(CSS.includes('.oc-vv'), 'style.css 에 두 줄 꼴');
});
