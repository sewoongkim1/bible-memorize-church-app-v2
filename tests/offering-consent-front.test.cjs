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
  assert.deepEqual(J(api.ocSubmit('u1', '010-1234-5678', '2026-12-v1')), ['ocSubmit', { user_id: 'u1', phone: '010-1234-5678', agree: true, formVer: '2026-12-v1' }]);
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
  assert.deepEqual(ids, ['open-ministry-history', 'open-edu', 'open-duty', 'open-offering-consent'], '「교회 생활」 끝에');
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
