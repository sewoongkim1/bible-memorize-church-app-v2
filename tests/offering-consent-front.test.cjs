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
//   ⑤ 📋 현황 보기(2026-12-12) — api 메서드 · 문(view · 모르면 그대로) · 「새 소식」 동의서 바로 아래 · 순수 함수(교구-목장 · 동의일 · 셈 · 동의 여부 · 이름 찾기 · 정렬) · 화면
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

test('① js/api.js — 헌금내역조회동의서 메서드(액션 이름 · body 칸 = 이름 표) · 취소 포함', () => {
  const s = API.indexOf('const api = {'), e = API.indexOf('\n};', s);
  assert.ok(s >= 0 && e > s, 'api 객체를 못 찾았다 — 이 검사가 낡았다');
  const api = vm.runInNewContext('(' + API.slice(s + 'const api = '.length, e + 2) + ')', { supaCall: (a, p) => [a, p] });
  assert.deepEqual(J(api.ocVisible('u1')), ['ocVisible', { user_id: 'u1' }]);
  assert.deepEqual(J(api.ocStatus('u1')), ['ocStatus', { user_id: 'u1' }]);
  assert.deepEqual(J(api.ocSubmit('u1', '010-1234-5678', '2026-12-v3')), ['ocSubmit', { user_id: 'u1', phone: '010-1234-5678', agree: true, formVer: '2026-12-v3' }]);
  assert.deepEqual(J(api.ocCancel('u1')), ['ocCancel', { user_id: 'u1' }]);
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
  vm.runInContext([constLine('OC_SHOW_KEY'), constLine('OC_VIEW_KEY'), fnSrc('ocVisibleCached'), fnSrc('ocViewCached'), fnSrc('refreshOcVisible')].join('\n'), ctx);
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
  assert.deepEqual(ids, ['open-ministry', 'open-ministry-view', 'open-ministry-history', 'open-edu', 'open-duty', 'open-menu-test'], '「교회 생활」에는 없다(2026-12-11 친구 「새 소식 제일 위로」)');
  const news = /const HA_NEWS = \[([^\]]*)\];/.exec(APP);
  assert.ok(news, 'HA_NEWS 를 못 찾았다');
  assert.equal([...news[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]).filter((x) => x !== 'open-pray-topics')[0], 'open-offering-consent', '「새 소식」 맨 위(친구 2026-12-11)');
  const icon = APP.slice(APP.indexOf('const HA_ROW_ICON = {'), APP.indexOf('};', APP.indexOf('const HA_ROW_ICON = {')));
  assert.ok(icon.includes('"open-offering-consent": "pen"'), '줄 아이콘(기존 그림 pen)');
  assert.ok(APP.includes('${ocVisibleCached() ? \'<button class="summary-help" id="open-offering-consent">📝 헌금내역조회동의서</button>\' : ""}'), '옛 첫 화면 단추');
  assert.ok(APP.includes('${ministryVisible() || eduVisible() || dutyVisible() || ocVisibleCached() || ocViewCached() ? `<div class="grp-title">교회 생활</div>` : ""}'), '제목 조건');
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
  assert.ok(APP.includes('k.indexOf(MIN_TESTER_KEY) === 0 || k.indexOf(OC_SHOW_KEY) === 0 || k.indexOf(OC_VIEW_KEY) === 0)) {'), 'clearPersonalData 가 oc-show- · oc-view- 를 지운다');
});

// ───────── ④ js/offering-consent.js (Task 8) ─────────
const OCJS = read('js', 'offering-consent.js');
const CSS = read('style.css');
const NET = '지금 보낼 수 없어요. 잠시 뒤 다시 해 주세요.';
const ASK = '전화번호를 고치시려면 동의를 취소한 뒤 다시 동의해 주세요.';
const txt = (h) => String(h).replace(/<[^>]+>/g, '');   // 그려진 글(태그를 뺀 것)
function ocCtx() {   // 맨 위가 선언뿐이라 DOM 없이 돌아간다
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(OCJS, ctx);
  return ctx;
}
// 들어오는 길을 가짜 화면으로 돌린다 — document 는 .oc-wrap 하나와 id 로 찾는 칸만 · 단추의 누름은 on<이름> 으로 남긴다
function ocRun(status, submit, answer) {
  const wrap = { innerHTML: '' }, els = {}, calls = [], store = {};
  const el = (id) => els[id] || (els[id] = { id, value: '', checked: false, disabled: false, hidden: false, innerHTML: '', textContent: '',
    addEventListener(t, f) { this['on' + t] = f; }, focus() {} });
  const asked = [];
  const ctx = {
    appConfirm: (msg, o) => { asked.push([msg, o]); return Promise.resolve(answer !== false); }, appAlert() {},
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
  return { ctx, wrap, els, calls, store, asked };
}

test('④ 제출 전에 한 번 더 묻는다 — 넣은 번호를 보여 주고 · 「돌아가기」면 서버에 보내지 않는다(친구 2026-12-15)', async () => {
  const d = ocRun(() => Promise.resolve({ ok: true, open: true, who: { name: '홍길동', so: '믿음교구 99목장' }, record: null, close: '2026-12-27' }),
    () => Promise.resolve({ ok: true }), false);
  d.ctx.openOfferingConsent(); await tick();
  d.els['oc-agree'].checked = true; d.els['oc-phone'].value = '01012345678'; d.els['oc-submit'].onclick(); await tick();
  assert.equal(d.asked.length, 1);
  assert.ok(d.asked[0][0].includes('동의서를 제출할까요?') && d.asked[0][0].includes('010-1234-5678') && d.asked[0][0].includes('12월 27일까지는 취소'));
  assert.equal(d.asked[0][1].okText, '제출');
  assert.equal(d.calls.length, 1, '돌아가기 — ocSubmit 을 부르지 않는다');
  assert.equal(d.els['oc-submit'].disabled, false, '단추는 다시 눌린다');
});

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
  assert.equal(c.ocErrMsg('no-record'), NET, '모르는 코드');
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
    assert.ok(p.includes(s === ASK ? '종이로 내신 동의를 거두시려면 선거관리위원회에 말씀해 주세요.' : s), '종이 — 빠진 글: ' + s);
  assert.ok(!p.includes('동의 일시') && !p.includes('전화번호 :') && !/\d+시 \d+분/.test(p) && !p.includes('동의한 곳 : 앱'), '종이는 날짜만 — 서명하신 시각이 아니다 · 전화번호 줄 없음');
  assert.ok(app.includes('id="oc-cancel"') && !app.includes('<input'), '앱으로 낸 분에게는 「동의 취소」 단추');
  assert.ok(!paper.includes('<button') && !paper.includes('<input'), '종이는 취소 단추가 없다');
  assert.ok(!c.ocDoneHtml({ via: 'app', at: '2026-12-11T06:25:00.000Z', phone: '', mine: false }, WHO).includes('<button'), '다른 계정이 낸 것은 취소 단추가 없다');
  // 받는 마지막 날 — 서버 close 를 따라간다 · 없으면 줄째 없다
  const UNTIL = '헌금내역조회는 12월 27일까지 동의 및 취소를 할 수 있습니다.';
  for (const h of [c.ocDoneHtml({ via: 'app', at: '2026-12-11T06:25:00.000Z', phone: '010-1234-5678' }, WHO, '2026-12-27'), c.ocFormHtml(WHO, '2026년 12월 15일', '2026-12-27')])
    assert.ok(h.includes(UNTIL), UNTIL);
  assert.ok(!c.ocFormHtml(WHO, '2026년 12월 15일').includes('까지 동의 및 취소'));
  const esc = c.ocDoneHtml({ via: 'app', at: '2026-12-11T06:25:00.000Z', phone: '<i>' }, { name: '홍<b>길동', so: '' });
  assert.ok(esc.includes('&lt;i&gt;') && esc.includes('홍&lt;b&gt;길동') && !esc.includes('<i>') && !esc.includes('홍<b>'), '번호·이름도 이스케이프');
});

test('④ 「동의 확인」 — 다른 앱 계정이 낸 동의(mine false)는 전화번호 줄 없이 안내 한 줄 · mine true · mine 없음은 그대로', () => {
  const c = ocCtx();
  const WHO = { name: '홍길동', so: '믿음교구 99목장' }, NOTE = '다른 앱 계정으로 내신 동의예요. 전화번호는 그 계정에서만 보여요.';
  const at = '2026-12-11T06:25:00.000Z';
  const other = txt(c.ocDoneHtml({ via: 'app', at, phone: '', mine: false }, WHO));
  assert.ok(other.includes(NOTE) && other.includes('동의하신 계정에서 취소') && other.includes('동의 일시 :') && other.includes('동의한 곳 : 앱'));
  assert.ok(!other.includes('전화번호 :'), '번호 줄이 없다');
  assert.ok(other.indexOf(NOTE) < other.indexOf('동의하신 계정에서 취소'), '안내 목록 맨 앞');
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
  let d = ocRun(() => Promise.resolve({ ok: true, open: true, who: WHO, record: REC, formVer: '2026-12-v3' }));
  d.ctx.openOfferingConsent(); await tick();
  assert.deepEqual(d.calls, [['ocStatus', 'u1']]);
  assert.ok(d.wrap.innerHTML.includes('✅ 동의하셨어요'), '「동의 확인」 화면');
  assert.ok(txt(d.wrap.innerHTML).includes('동의 일시 : 2026년 12월 11일(금) 오후 3시 25분'), '서버 at 의 시각');
  assert.ok(!d.wrap.innerHTML.includes('id="oc-submit"') && !d.wrap.innerHTML.includes('id="oc-phone"'), '제출 칸이 없다');
  // 아직 — 동의서 → 체크 · 번호 → 제출(화면의 OC_FORM_VER 로) → 서버가 준 기록으로 「동의 확인」
  d = ocRun(() => Promise.resolve({ ok: true, open: true, who: WHO, record: null, formVer: '2026-12-v3' }), () => Promise.resolve({ ok: true, record: REC }));
  d.ctx.openOfferingConsent(); await tick();
  assert.ok(d.wrap.innerHTML.includes('id="oc-submit"'), '동의서');
  d.els['oc-agree'].checked = true; d.els['oc-agree'].onchange();
  assert.equal(d.els['oc-submit'].disabled, false, '체크하면 단추가 풀린다');
  d.els['oc-phone'].value = '123'; d.els['oc-submit'].onclick();
  assert.equal(d.calls.length, 1, '번호가 맞지 않으면 서버에 보내지 않는다');
  assert.equal(d.els['oc-err'].textContent, '휴대폰 번호를 다시 확인해 주세요.');
  d.els['oc-phone'].value = '010 1234 5678'; d.els['oc-submit'].onclick(); await tick();
  assert.deepEqual(d.calls[1], ['ocSubmit', 'u1', '010 1234 5678', '2026-12-v3'], '제출은 화면의 OC_FORM_VER 로');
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

test('④ 배선 — 서버 액션은 api 메서드로만 · 취소는 한 번 더 묻는다 · 교육 화면 틀 · 아이폰 띠 안 씀 · 큰 글씨 · 어두운 모드 짝', () => {
  assert.ok(OCJS.includes('api.ocStatus(') && OCJS.includes('api.ocSubmit(uid, phone.value, OC_FORM_VER)'));
  assert.ok(OCJS.indexOf('appConfirm(') > 0 && OCJS.indexOf('appConfirm(') < OCJS.indexOf('api.ocCancel(uid)'), '묻고 나서 지운다');
  assert.ok(OCJS.includes(ASK));
  assert.ok(OCJS.includes('edu-wrap') && OCJS.includes('home-fab'), '교육 화면의 틀을 빌린다');
  assert.ok(!OCJS.includes('test-ref-sticky'), '아이폰 앱이 읽는 띠는 쓰지 않는다');
  for (const s of ['html[data-fs="lg"] .oc-paper', 'html[data-fs="xl"] .oc-paper', 'html[data-fs="lg"] .oc-phone', 'html[data-fs="xl"] .oc-phone',
    '.dark .oc-paper', '.dark .oc-v', '.dark .oc-err', '.dark .oc-btn', '.dark .oc-btn.oc-cancel', '.dark .oc-paper .oc-until'])
    assert.ok(CSS.includes(s), 'style.css 에 없다: ' + s);
});

test('④ 전화번호 칸 — 치는 동안 「-」를 저절로(친구 2026-12-11) · 11자리 3-4-4 · 010 아닌 10자리 3-3-4 · 숫자만 · 11자리까지', async () => {
  const c = ocCtx();
  const cases = [['', ''], ['010', '010'], ['0101', '010-1'], ['0101234', '010-1234'], ['01012345', '010-1234-5'],
    ['01012345678', '010-1234-5678'], ['010-1234-5678', '010-1234-5678'], ['010123456789', '010-1234-5678'],
    ['0111234567', '011-123-4567'], ['0101234567', '010-1234-567'], ['abc010 12', '010-12']];
  for (const [i, o] of cases) assert.equal(c.ocPhoneLive(i), o, i);
  // 배선 — 칸에 치면(input) 그 자리에서 바뀐다
  const d = ocRun(() => Promise.resolve({ ok: true, open: true, who: { name: '홍길동', so: '믿음교구 99목장' }, record: null, formVer: '2026-12-v3' }));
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


// ───────── ⑤ 📋 현황 보기(2026-12-12 친구 「조회화면을 앱에 · 조회할 수 있는 대상자는 어드민에 · 목록 이름, 교구-목장, 동의일, 종이-앱 · 조회는 이름 · 정렬은 이름, 교구」 · 「동의여부를 조회조건으로」) ─────────
const VROWS = [
  { name: '홍길동', gu: '화평', mok: '20', state: 'app', day: '2026-12-11' },
  { name: '가나다', gu: '믿음교구', mok: '99목장', state: 'paper', day: '2026-12-12' },
  { name: '김 시험', gu: '소망', mok: '3', state: 'none', day: '' },
  { name: '나다라', gu: '믿음', mok: '7', state: 'none', day: '' },
  { name: '다라마', gu: '모르는', mok: '1', state: 'app', day: '2027-01-05' },
];

test('⑤-1 js/api.js — ocViewList(user_id) 하나', () => {
  const s = API.indexOf('const api = {'), e = API.indexOf('\n};', s);
  const api = vm.runInNewContext('(' + API.slice(s + 'const api = '.length, e + 2) + ')', { supaCall: (a, p) => [a, p] });
  assert.deepEqual(J(api.ocViewList('u1')), ['ocViewList', { user_id: 'u1' }]);
});

test('⑤-2 문 — 볼 분 캐시(oc-view-<user_id>)는 "1" 만 참 · view 가 불리언일 때만 담는다(없으면 모름 — 그대로) · 바뀌면 첫 화면을 다시 그린다', async () => {
  assert.equal(mkDoor().ctx.ocViewCached(), false, '캐시 없음 = 숨김');
  assert.equal(mkDoor({ store: { 'oc-view-u1': '1' } }).ctx.ocViewCached(), true);
  assert.equal(mkDoor({ store: { 'oc-view-u2': '1' } }).ctx.ocViewCached(), false, '다른 분의 캐시는 안 본다');
  assert.equal(mkDoor({ store: { 'oc-view-u1': 'true' } }).ctx.ocViewCached(), false);
  let d = mkDoor({ reply: () => Promise.resolve({ ok: true, show: false, view: true }), onHome: true });
  d.ctx.refreshOcVisible(); await tick();
  assert.equal(d.store['oc-view-u1'], '1'); assert.equal(d.store['oc-show-u1'], '0'); assert.equal(d.log.render, 1, '볼 분이 됐다 — 다시 그린다');
  d = mkDoor({ store: { 'oc-view-u1': '1', 'oc-show-u1': '0' }, reply: () => Promise.resolve({ ok: true, show: false, view: true }), onHome: true });
  d.ctx.refreshOcVisible(); await tick();
  assert.equal(d.log.render, 0, '그대로면 다시 그리지 않는다');
  d = mkDoor({ store: { 'oc-view-u1': '1', 'oc-show-u1': '0' }, reply: () => Promise.resolve({ ok: true, show: false, view: false }), onHome: true });
  d.ctx.refreshOcVisible(); await tick();
  assert.equal(d.store['oc-view-u1'], '0'); assert.equal(d.log.render, 1, '볼 분에서 빠졌다 — 단추가 사라지게');
  d = mkDoor({ store: { 'oc-view-u1': '1', 'oc-show-u1': '0' }, reply: () => Promise.resolve({ ok: true, show: false }), onHome: true });
  d.ctx.refreshOcVisible(); await tick();
  assert.equal(d.store['oc-view-u1'], '1', 'view 칸이 없으면(옛 서버 · 볼 분 함수 실패) 모름 — 캐시를 그대로'); assert.equal(d.log.render, 0);
  d = mkDoor({ reply: () => Promise.resolve({ ok: true, show: false, view: 'true' }) });
  d.ctx.refreshOcVisible(); await tick();
  assert.equal(d.store['oc-view-u1'], undefined, '불리언이 아니면 모름');
});

test('⑤-3 배선 — 「새 소식」 동의서 바로 아래 · 줄 아이콘 list · 옛 첫 화면 단추 · 누름(확인 번호 문 + 같은 지연 파일) · 로그아웃 때 지움', () => {
  const news = /const HA_NEWS = \[([^\]]*)\];/.exec(APP);
  assert.deepEqual([...news[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]).filter((x) => x !== 'open-pray-topics').slice(0, 2), ['open-offering-consent', 'open-oc-view']);
  const icon = APP.slice(APP.indexOf('const HA_ROW_ICON = {'), APP.indexOf('};', APP.indexOf('const HA_ROW_ICON = {')));
  assert.ok(icon.includes('"open-oc-view": "list"'), '줄 아이콘(기존 그림 list)');
  assert.ok(APP.includes('${ocViewCached() ? \'<button class="summary-help" id="open-oc-view">📋 헌금내역조회동의서 현황</button>\' : ""}'), '옛 첫 화면 단추(A안이 옮겨 담는다)');
  const at = APP.indexOf('const b = document.getElementById("open-oc-view")');
  assert.ok(at > 0, '누름을 못 찾았다');
  const bl = APP.slice(at, at + 900);
  assert.ok(bl.includes('loadLazyJs("offeringConsent").catch(() => {});'), '확인 번호 문을 묻는 동안 함께 받는다');
  assert.ok(bl.includes('lifeEnter(() => withLazyJs("offeringConsent", () => {'), '확인 번호 문 → 같은 지연 파일');
  assert.ok(bl.includes('if (typeof openOcView === "function") openOcView();'), '부르는 자리는 typeof 로 지킨다');
  assert.ok(!bl.slice(0, bl.indexOf('}); }') + 5).includes('lazyJsSoon'), '미리 받지 않는다(볼 분은 몇 분뿐)');
  assert.ok(/const OC_VIEW_KEY = "oc-view-";/.test(APP));
});

test('⑤-4 순수 함수 — 교구-목장 · 동의일 · 동의한 곳 · 셈', () => {
  const c = ocCtx();
  assert.equal(c.ocViewSo('화평', '20'), '화평-20');
  assert.equal(c.ocViewSo('믿음교구', '99목장'), '믿음-99', '끝 글자 「교구」 「목장」은 뗀다');
  assert.equal(c.ocViewSo('소망', '남성1목장'), '소망-남성1');
  assert.equal(c.ocViewSo('믿음', ''), '믿음');
  assert.equal(c.ocViewSo(null, null), '');
  assert.equal(c.ocViewDay('2026-12-11'), '12/11'); assert.equal(c.ocViewDay('2027-01-05'), '1/5');
  assert.equal(c.ocViewDay(''), ''); assert.equal(c.ocViewDay('nope'), '');
  assert.equal(c.ocViewPlace('app'), '앱'); assert.equal(c.ocViewPlace('paper'), '종이'); assert.equal(c.ocViewPlace('none'), '아직'); assert.equal(c.ocViewPlace('x'), '아직');
  assert.deepEqual(J(c.ocViewCounts(VROWS)), { all: 5, yes: 3, app: 2, paper: 1, none: 2 });
  assert.deepEqual(J(c.ocViewCounts([])), { all: 0, yes: 0, app: 0, paper: 0, none: 0 });
});

test('⑤-5 동의 여부(전체 · 동의 · 아직) · 이름 찾기(빈칸 무시 · 한 글자도) · 정렬(이름순 · 교구순 = 교구 차례 → 목장 번호 → 이름)', () => {
  const c = ocCtx();
  const names = (st) => J(c.ocViewPick(VROWS, st)).map((r) => r.name);
  assert.deepEqual(names({ agree: 'all', q: '', sort: 'name' }), ['가나다', '김 시험', '나다라', '다라마', '홍길동'], '이름순(가나다)');
  assert.deepEqual(names({ agree: 'all', q: '', sort: 'gu' }), ['나다라', '가나다', '김 시험', '홍길동', '다라마'], '교구순 — 믿음(7 · 99) → 소망 → 화평 → 모르는 교구는 뒤');
  assert.deepEqual(names({ agree: 'yes', q: '', sort: 'name' }), ['가나다', '다라마', '홍길동'], '동의 = 앱 + 종이');
  assert.deepEqual(names({ agree: 'none', q: '', sort: 'name' }), ['김 시험', '나다라'], '아직');
  assert.deepEqual(names({ agree: 'all', q: '김시', sort: 'name' }), ['김 시험'], '이름 가운데 빈칸 무시');
  assert.deepEqual(names({ agree: 'all', q: ' 다 ', sort: 'name' }), ['가나다', '나다라', '다라마'], '한 글자로도 찾는다 · 앞뒤 빈칸 무시');
  assert.deepEqual(names({ agree: 'none', q: '다', sort: 'gu' }), ['나다라'], '조건은 함께 건다');
  assert.deepEqual(names({}), ['가나다', '김 시험', '나다라', '다라마', '홍길동'], '기본 = 전체 · 이름순');
  assert.deepEqual(J(c.OC_VIEW_GU), ['믿음', '소망', '사랑', '섬김', '은혜', '화평', '기쁨'], '교구 차례 — 새가족은 없다(친구 2026-12-12)');
  assert.equal(J(c.ocViewPick(VROWS, { agree: 'all' })).length, 5, '원본은 그대로(새 배열)');
  assert.deepEqual(VROWS.map((r) => r.name), ['홍길동', '가나다', '김 시험', '나다라', '다라마']);
});

test('⑤-6 화면 글 — 머리 셈(동의 여부 단추 셋) · 목록 네 칸 · 번호 없음 · 동의일 안내 · 서버 글자는 거른다 · 빈 목록', () => {
  const c = ocCtx();
  const h = c.ocViewHtml(VROWS, { agree: 'all', q: '', sort: 'name' });
  const t = txt(h);
  for (const w of ['📋 동의내역서 조회', '전체 5', '동의 3', '아직 2', '앱 2 · 종이 1', '이름순', '교구순', '이름', '교구-목장', '동의일', '동의한 곳']) assert.ok(t.includes(w), w + ' 가 없다');
  assert.ok(h.includes('data-agree="all"') && h.includes('data-agree="yes"') && h.includes('data-agree="none"'), '동의 여부 단추 셋');
  assert.ok(/class="oc-v-chip on"[^>]*data-agree="all"/.test(h), '고른 단추 표시');
  assert.ok(h.includes('data-sort="name"') && h.includes('data-sort="gu"'));
  assert.ok(h.includes('id="oc-v-q"') && h.includes('placeholder="이름 찾기"'));
  const L = c.ocViewListHtml(J(c.ocViewPick(VROWS, { agree: 'all', q: '', sort: 'name' })));
  const lt = txt(L);
  assert.ok(lt.includes('홍길동') && lt.includes('화평-20') && lt.includes('12/11') && lt.includes('앱'));
  assert.ok(lt.includes('가나다') && lt.includes('믿음-99') && lt.includes('12/12') && lt.includes('종이'));
  assert.ok(lt.includes('아직'));
  assert.ok(!/010|전화/.test(t + lt), '번호 · 전화라는 말이 없다');
  assert.ok(txt(c.ocViewNote()).includes('종이는 선거관리위원회가 받은 것으로 표시한 날'), '종이의 동의일이 무엇인지 알린다(서명하신 날이 아니다)');
  const x = c.ocViewListHtml([{ name: '<b>x</b>', gu: '믿음', mok: '1', state: 'app', day: '2026-12-11' }]);
  assert.ok(x.includes('&lt;b&gt;x&lt;/b&gt;') && !x.includes('<b>x</b>'), '서버 글자는 ocEsc');
  assert.ok(txt(c.ocViewListHtml([])).includes('맞는 분이 없어요'), '거른 뒤 빈 목록');
  assert.ok(txt(c.ocViewHtml([], { agree: 'all', q: '', sort: 'name' })).includes('명단이 비어 있어요'), '명단 자체가 빈 경우');
  // 고른 값이 남는다 — 찾는 글은 칸에 그대로(다시 그려도)
  assert.ok(c.ocViewHtml(VROWS, { agree: 'none', q: '"김', sort: 'gu' }).includes('value="&quot;김"'));
  assert.ok(/class="oc-v-chip on"[^>]*data-sort="gu"/.test(c.ocViewHtml(VROWS, { agree: 'none', q: '', sort: 'gu' })));
});

test('⑤-7 들어오는 길 — 목록을 받아 그린다 · 볼 분이 아니면 문을 닫는다 · 확인 번호 · 통신 실패', async () => {
  const run = (reply) => {
    const wrap = { innerHTML: '', on: {}, addEventListener(t, f) { this.on[t] = f; } }, calls = [], store = {};
    const els = {};
    const ctx = {
      document: { querySelector: (s) => (s === '.oc-wrap' ? wrap : null), getElementById: (id) => els[id] || (els[id] = { id, innerHTML: '', value: '', addEventListener() {} }) },
      window: { scrollTo() {} },
      localStorage: { setItem: (k, v) => { store[k] = String(v); }, getItem: (k) => (k in store ? store[k] : null) },
      loadUser: () => ({ user_id: 'u1' }), homeFabLabel: () => '첫 화면으로', renderSummary() {}, renderEntryScreen() {},
      api: { ocViewList: (uid) => { calls.push(uid); return reply(); } },
    };
    vm.createContext(ctx);
    vm.runInContext('const OC_SHOW_KEY = "oc-show-"; const OC_VIEW_KEY = "oc-view-";', ctx);
    vm.runInContext(OCJS, ctx);
    return { ctx, wrap, els, calls, store };
  };
  let r = run(() => Promise.resolve({ ok: true, rows: VROWS }));
  r.ctx.openOcView(); await tick();
  assert.deepEqual(r.calls, ['u1']);
  assert.ok(txt(r.wrap.innerHTML).includes('전체 5'), '머리를 그렸다');
  assert.ok(txt(r.els['oc-v-list'].innerHTML).includes('홍길동'), '목록을 그렸다');
  // 동의 여부 단추 → 목록만 다시
  r.wrap.on.click({ target: { closest: (sel) => (sel === 'button[data-agree]' ? { getAttribute: () => 'none', dataset: { agree: 'none' } } : null) } });
  assert.ok(!txt(r.els['oc-v-list'].innerHTML).includes('홍길동') && txt(r.els['oc-v-list'].innerHTML).includes('나다라'), '아직만');
  // 이름 찾기 → 목록만 다시
  r.wrap.on.input({ target: { id: 'oc-v-q', value: '나다' } });
  assert.ok(txt(r.els['oc-v-list'].innerHTML).includes('나다라') && !txt(r.els['oc-v-list'].innerHTML).includes('김 시험'));
  // 볼 분이 아님 → 문을 닫고 안내
  r = run(() => Promise.resolve({ ok: false, error: 'not-viewer' }));
  r.ctx.openOcView(); await tick();
  assert.equal(r.store['oc-view-u1'], '0', '단추가 사라지게');
  assert.ok(txt(r.wrap.innerHTML).includes('현황을 볼 수 있는 분이 아니에요'));
  r = run(() => Promise.reject(new Error('pin-needed')));
  r.ctx.openOcView(); await tick();
  assert.ok(txt(r.wrap.innerHTML).includes('교회 생활 확인 번호를 먼저 넣어 주세요')); assert.equal(r.store['oc-view-u1'], undefined);
  r = run(() => Promise.reject(new Error('net')));
  r.ctx.openOcView(); await tick();
  assert.ok(txt(r.wrap.innerHTML).includes('지금 불러올 수 없어요'), '목록은 「보낼」 수 없다가 아니라 「불러올」 수 없다');
});

test('⑤-9 직분(2026-12-12 친구 「성도, 집사, 권사, 안수집사」 · 교인명부에서 저절로 · 「2」 목록에는 그대로) — 조회조건 칩 줄은 넷 · 교구-목장 아래 작게 교인명부 직분 그대로(2026-12-15 친구)', async () => {
  const c = ocCtx();
  const PR = [
    { name: '홍길동', gu: '화평', mok: '20', state: 'app', day: '2026-12-11', pos: '안수집사' },
    { name: '가나다', gu: '믿음', mok: '99', state: 'paper', day: '2026-12-12', pos: '집사' },
    { name: '나다라', gu: '믿음', mok: '7', state: 'none', day: '', pos: '집사' },
    { name: '다라마', gu: '소망', mok: '1', state: 'none', day: '', pos: '' },
    { name: '라마바', gu: '소망', mok: '2', state: 'app', day: '2026-12-11' },
    { name: '마바사', gu: '은혜', mok: '7', state: 'app', day: '2026-12-11', pos: '장로' },
  ];
  assert.deepEqual(J(c.OC_VIEW_POS), ['장로', '집사', '권사', '안수집사']);
  assert.deepEqual(J(c.ocViewPosCounts(PR)), { '장로': 1, '집사': 2, '권사': 0, '안수집사': 1 });
  const names = (st) => J(c.ocViewPick(PR, st)).map((r) => r.name);
  assert.deepEqual(names({ pos: '집사' }), ['가나다', '나다라']);
  assert.deepEqual(names({ pos: '안수집사' }), ['홍길동'], '집사와 안수집사는 다르다');
  assert.deepEqual(names({ pos: '권사' }), []);
  assert.equal(names({ pos: 'all' }).length, 6); assert.equal(names({}).length, 6, '기본 = 직분 전체');
  assert.deepEqual(names({ pos: '장로' }), ['마바사'], '장로 칩(12-22 「성도를 장로로」)');
  assert.deepEqual(names({ pos: '성도' }), names({}), '넷 밖의 값으로는 거르지 않는다(칩은 넷뿐 — 성도 칩은 뺐다)');
  assert.deepEqual(names({ pos: '집사', agree: 'none' }), ['나다라'], '동의 여부와 함께 건다');
  const h = c.ocViewHtml(PR, { agree: 'all', q: '', sort: 'name', pos: '집사' });
  const t = txt(h);
  for (const w of ['직분', '장로 1', '집사 2', '권사 0', '안수집사 1']) assert.ok(t.includes(w), w + ' 가 없다');
  assert.ok(h.includes('aria-label="직분"') && h.includes('data-pos="all"') && h.includes('data-pos="안수집사"'));
  assert.ok(/class="oc-v-chip on"[^>]*data-pos="집사"/.test(h), '고른 직분 표시');
  assert.ok(/class="oc-v-chip on"[^>]*data-pos="all"/.test(c.ocViewHtml(PR, {})), '기본 = 전체');
  const L = c.ocViewListHtml(J(c.ocViewPick(PR, {})));
  assert.ok(L.includes('<small class="oc-v-pos">안수집사</small></span><span class="oc-v-day">'), '교구-목장 아래 작게');
  assert.ok(L.includes('<small class="oc-v-pos">장로</small></span><span class="oc-v-day">'), '장로도 그대로(친구 「2」)');
  assert.ok(L.includes('<span class="oc-v-name">다라마</span>') && L.includes('<span class="oc-v-name">라마바</span>'), '직분이 없으면 붙이지 않는다');
  const xe = c.ocViewListHtml([{ name: 'x', gu: 'g', mok: '1', state: 'app', day: '', pos: '<i>' }]);
  assert.ok(xe.includes('&lt;i&gt;') && !xe.includes('<i>'), '직분 글자도 ocEsc');
  assert.ok(!c.ocViewListHtml([{ name: 'x', gu: 'g', mok: '1', state: 'app', day: '', pos: 3 }]).includes('oc-v-pos'), '글자가 아니면 붙이지 않는다');
  const nt = txt(c.ocViewNote());
  assert.ok(nt.includes('직분은 후보 명단에 정해 둔 것이고, 없으면 교인명부에서 이름·교구·목장이 같은 분의 직분을 가져와요') && nt.includes('비워 둬요'), '어디서 온 직분인지 알린다');
  assert.ok(!nt.includes('성도·집사·권사·안수집사가 아니면'), '넷 밖도 보이니 그 말은 뺀다');
  // 화면에서 직분 칩을 누르면 걸러진다(틀째 다시 · 고른 값 유지)
  const wrap = { innerHTML: '', on: {}, addEventListener(tp, f) { this.on[tp] = f; } }, els = {};
  const ctx = {
    document: { querySelector: (q) => (q === '.oc-wrap' ? wrap : null), getElementById: (id) => els[id] || (els[id] = { id, innerHTML: '', value: '', addEventListener() {} }) },
    window: { scrollTo() {} }, localStorage: { setItem() {}, getItem: () => null },
    loadUser: () => ({ user_id: 'u1' }), homeFabLabel: () => '첫 화면으로', renderSummary() {}, renderEntryScreen() {},
    api: { ocViewList: () => Promise.resolve({ ok: true, rows: PR }) },
  };
  vm.createContext(ctx);
  vm.runInContext('const OC_SHOW_KEY = "oc-show-"; const OC_VIEW_KEY = "oc-view-";', ctx);
  vm.runInContext(OCJS, ctx);
  ctx.openOcView(); await tick();
  wrap.on.click({ target: { closest: (q) => (q === 'button[data-pos]' ? { getAttribute: () => '안수집사' } : null) } });
  const lt = txt(els['oc-v-list'].innerHTML);
  assert.ok(lt.includes('홍길동') && !lt.includes('가나다'), '안수집사만');
  assert.ok(/class="oc-v-chip on"[^>]*data-pos="안수집사"/.test(wrap.innerHTML), '고른 칩 표시');
  for (const sel of ['.oc-v-pos', '.oc-v-lab']) assert.ok(CSS.includes(sel), sel + ' 꼴이 없다');
});

test('⑤-8 CSS — 목록 네 칸 · 어두운 모드 짝 · 큰 글씨', () => {
  for (const sel of ['.oc-v-chip', '.oc-v-line', '.oc-v-head', '.oc-v-q']) assert.ok(CSS.includes(sel + ' {') || CSS.includes(sel + ','), sel + ' 꼴이 없다');
  assert.ok(/\.dark \.oc-v-/.test(CSS), '어두운 모드 짝');
  assert.ok(/html\[data-fs="xl"\] \.oc-v-/.test(CSS), '아주 큰 글씨');
});

test('⑤-10 성별 고르기(2026-12-15 친구) — 남·여 셈 · 다른 조건과 함께 · 빈 분은 「전체」에만', () => {
  const c = ocCtx();
  const R = [{ name: '가', gu: '믿음', mok: '1', state: 'app', day: '', pos: '집사', sex: '남' },
    { name: '나', gu: '믿음', mok: '1', state: 'none', day: '', pos: '집사', sex: '여' },
    { name: '다', gu: '믿음', mok: '1', state: 'none', day: '', pos: '', sex: '' }];
  const names = (st) => J(c.ocViewPick(R, st)).map((r) => r.name);
  assert.deepEqual(names({ sex: '남' }), ['가']);
  assert.deepEqual(names({ sex: '여', agree: 'none', pos: '집사' }), ['나']);
  assert.equal(names({ sex: 'all' }).length, 3); assert.equal(names({ sex: 'x' }).length, 3);
  const h = c.ocViewHtml(R, {});
  assert.ok(h.includes('aria-label="성별"') && h.includes('data-sex="남"') && h.includes('data-sex="여"'));
  assert.ok(txt(h).includes('남 1') && txt(h).includes('여 1'));
  assert.ok(/class="oc-v-chip on"[^>]*data-sex="여"/.test(c.ocViewHtml(R, { sex: '여' })));
  assert.ok(OCJS.includes("t.closest('button[data-sex]')"), '누르면 거른다');
});

test('⑤-11 생년(2026-12-15 친구) — 이름 아래 「1975」 · 생년순은 이른 해부터 · 모르는 분은 뒤', () => {
  const c = ocCtx();
  const R = [{ name: '나', gu: '믿음', mok: '1', state: 'none', day: '', pos: '집사', birth: 1975 },
    { name: '다', gu: '믿음', mok: '1', state: 'none', day: '', pos: '', birth: 0 },
    { name: '라', gu: '믿음', mok: '1', state: 'none', day: '', pos: '', birth: 1962 },
    { name: '가', gu: '믿음', mok: '1', state: 'none', day: '', pos: '', birth: 1975 }];
  assert.deepEqual(J(c.ocViewPick(R, { sort: 'birth' })).map((r) => r.name), ['라', '가', '나', '다']);
  const L = c.ocViewListHtml(R);
  assert.ok(L.includes('<small class="oc-v-pos">1975</small>') && L.includes('<small class="oc-v-pos">1962</small>'));
  assert.ok(L.includes('<span class="oc-v-name">다</span>'), '모르면 붙이지 않는다');
  const S = c.ocViewListHtml([{ name: '마', gu: 'g', mok: '1', state: 'none', day: '', birth: 1975, sex: '남' }, { name: '바', gu: 'g', mok: '1', state: 'none', day: '', sex: '여' }]);
  assert.ok(S.includes('<small class="oc-v-pos">1975 (남)</small>') && S.includes('<small class="oc-v-pos">(여)</small>'), '생년 옆에 (남)·(여)');
  const h = c.ocViewHtml(R, { sort: 'birth' });
  assert.ok(/class="oc-v-chip on"[^>]*data-sort="birth"/.test(h) && h.includes('생년순'));
});

test('⑤-12 동의순(2026-12-15 친구) — 동의하신 분 먼저(동의일 빠른 순) · 아직인 분은 뒤에 이름순', () => {
  const c = ocCtx();
  const R = [{ name: '가', gu: 'g', mok: '1', state: 'none', day: '' }, { name: '나', gu: 'g', mok: '1', state: 'paper', day: '2026-12-16' },
    { name: '다', gu: 'g', mok: '1', state: 'app', day: '2026-12-15' }, { name: '라', gu: 'g', mok: '1', state: 'app', day: '2026-12-16' }];
  assert.deepEqual(J(c.ocViewPick(R, { sort: 'agree' })).map((r) => r.name), ['다', '나', '라', '가']);
  const h = c.ocViewHtml(R, { sort: 'agree' });
  assert.ok(/class="oc-v-chip on"[^>]*data-sort="agree"/.test(h) && h.includes('동의순'));
});

test('⑤-13 현황 맨 위 「새로 불러오기」 단추(친구 2026-12-15)', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'js', 'offering-consent.js'), 'utf8');
  assert.ok(src.includes('data-refresh="1">불러오기</button>'), '단추 글');
  assert.ok(src.includes("closest('button[data-refresh]')") && src.includes('openOcView(); return;'), '누르면 다시 받는다');
});
