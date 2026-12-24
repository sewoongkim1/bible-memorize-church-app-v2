// 💬 카톡으로 묵상 받기 — 카카오 동의 뒤 돌아오는 고정 페이지 kakao/(2026-12-24 · docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md)
//
//   node --test tests/kakao-memo-callback.test.cjs
//
// ⚠️ 꾸러미를 쓰지 않는다(node:test·node:assert·node:fs·node:path·node:vm 뿐) — tools/preflight.py 가 배포 앞 그물에 건다.
// ⚠️ 이 파일은 Write 도구로 고친다 — 정규식에 역빗금이 든다(Bash heredoc 은 「역빗금 두 개 + n」을 개행으로 바꾼다).
//
// 무엇을 지키나
//   ① kakao/index.html — referrer · CSP(이름표 글자 그대로) · noindex · 스크립트 둘(config.js → kakao.js · 인라인 없음) · on*= 없음 · 앱 파일 · 웹폰트 없음 · 자리 셋 · SITE_DIRS
//   ② kakao/kakao.js 꼴 — 문법(new vm.Script · preflight [1] 은 이 파일을 안 본다) · innerHTML 류 없음 · replaceState 가 fetch 앞 · 맨 위 이름 다섯 · 로그인 · user_id 없음 · 기기에 쓰는 줄 하나
//   ③ 결과 글 — 설계서 「결과 · 오류 → 화면 문구」 표의 콜백 · kmFinish 줄 = KMCB_RESULT(표 한 줄 = 맞대기 한 줄)
//   ④ 돌아가기 단추 — pushEnv 아홉 값 × standalone · 플레이 앱 intent 가 app.js PLAY_APP_ID · routeKakaoCard 꼴과 같다
//   ⑤ 흐름 — 기다림 → 결과 · 새로 고침(남긴 결과만 · 서버를 안 부름) · 서버 오류 · 망 끊김 · 엉뚱한 답 · SUPA 없음 · 어두운 모드
//   ⑤b 시간 초과(T22b) — 주소 error=timeout(카카오 SDK)이면 서버 답과 상관없이 시간 초과 글 · 아이폰 앱 안에서 열린 콜백은 「앱 화면으로」
//   ⑥ copy-truth — 금지 낱말 · 「알림」(「알림 소리」 밖)은 쓰지 않는다
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const read = (...f) => fs.readFileSync(path.join(__dirname, '..', ...f), 'utf8').replace(/\r\n/g, '\n');   // 윈도 체크아웃의 CRLF
const readOr = (...f) => { try { return read(...f); } catch (e) { return ''; } };   // 없으면 빈 글 — 시험마다 따로 빨개지게
const HTML = readOr('kakao', 'index.html');
const KJS = readOr('kakao', 'kakao.js');
const APP = read('app.js');
const SPEC = read('docs', 'superpowers', 'specs', '2026-12-24-kakao-memo-daily-meditation-design.md');
const J = (x) => JSON.parse(JSON.stringify(x));   // 다른 realm(vm) 의 객체를 견줄 때
const codeOnly = (t) => t.split('\n').map((l) => l.replace(/(^|\s)\/\/.*$/, '')).join('\n');
const ENVS = ['ios-app', 'kakao', 'inapp', 'ios-home', 'ios-browser', 'android-app', 'samsung', 'android', 'pc'];   // js/push.js pushEnv 아홉
const BAN = ['카톡 알림', '카카오톡 알림', '알려 드려요', '알려드려요', '내일 새벽 5시부터', '위쪽에 있어요', '카카오 연결까지 지워요'];
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src https://*.supabase.co; base-uri 'none'; form-action 'none'";
const PLAY_APP_ID = (/\nconst PLAY_APP_ID = "([^"]+)";/.exec(APP) || [])[1];

// 설계서 표 「결과 · 오류 → 화면 문구」에서 「어디」 칸에 where 가 든 줄 → { codes, other, msg, raw }
function specRows(where) {
  const a = SPEC.indexOf('### 결과 · 오류 → 화면 문구');
  assert.ok(a >= 0, '설계서에서 「결과 · 오류 → 화면 문구」 표를 못 찾았다 — 이 시험이 낡았다');
  const rows = [];
  for (const line of SPEC.slice(a).split('\n').slice(1)) {
    if (!line.startsWith('|')) { if (rows.length) break; continue; }
    const cells = line.split('|').slice(1, -1).map((s) => s.trim());
    if (cells.length < 3 || /^-+$/.test(cells[0]) || cells[0] === '어디') continue;
    if (!cells[0].split(' · ').includes(where)) continue;
    const codes = [...cells[1].matchAll(/`([^`]+)`/g)].map((m) => m[1]);
    const msg = (/「(.*)」/.exec(cells[2]) || [])[1] || null;   // 바깥 「」(안의 『』 는 그대로)
    rows.push({ codes, other: cells[1].includes('그 밖'), msg, raw: line });
  }
  return rows;
}

// 가짜 DOM 한 칸 — innerHTML · outerHTML · insertAdjacentHTML 을 쓰면 던진다(textContent · setAttribute 만)
function el(id) {
  const e = { id, textContent: '', hidden: false, attrs: {} };
  e.setAttribute = (k, v) => { e.attrs[k] = String(v); };
  e.getAttribute = (k) => (k in e.attrs ? e.attrs[k] : null);
  for (const bad of ['innerHTML', 'outerHTML']) Object.defineProperty(e, bad, { get: () => '', set: () => { throw new Error(bad + ' 를 쓰면 안 된다'); } });
  e.insertAdjacentHTML = () => { throw new Error('insertAdjacentHTML 를 쓰면 안 된다'); };
  return e;
}
// 페이지 하나 — o: search · reply(서버 답) · net('down') · badjson · supa(false = config.js 못 실림) · standalone · session · local · capacitor(아이폰 앱 웹뷰 안 · T22b)
function page(o) {
  o = o || {};
  const els = { 'kmcb-msg': el('kmcb-msg'), 'kmcb-back': el('kmcb-back'), 'kmcb-note': el('kmcb-note') };
  els['kmcb-back'].hidden = true; els['kmcb-note'].hidden = true;   // index.html 의 처음 모습
  const ss = new Map(Object.entries(o.session || {})), ls = new Map(Object.entries(o.local || {}));
  const fetches = [], replaced = [], listeners = {}, classes = [], timers = [], cleared = [];
  const c = {
    // 시간 한도(최종 검토 고침 B front-2) — 타이머는 저절로 돌지 않는다(시험이 timers[i].f() 로 부른다) · AbortController 는 바깥 것(o.noAbort 면 없는 옛 브라우저)
    setTimeout: (f, ms) => { timers.push({ f, ms }); return timers.length; },
    clearTimeout: (id) => { cleared.push(id); },
    AbortController: o.noAbort ? undefined : AbortController,
    URLSearchParams,
    location: { search: o.search || '', pathname: '/kakao/' },
    sessionStorage: { getItem: (k) => (ss.has(k) ? ss.get(k) : null), setItem: (k, v) => { ss.set(k, String(v)); }, removeItem: (k) => { ss.delete(k); } },
    localStorage: { getItem: (k) => (ls.has(k) ? ls.get(k) : null), setItem: () => { throw new Error('localStorage 에 쓰면 안 된다'); } },
    document: {
      getElementById: (id) => els[id] || null,
      addEventListener: (t, f) => { listeners[t] = f; },
      documentElement: { classList: { add: (k) => { classes.push(k); } } },
    },
    navigator: { standalone: false },
    matchMedia: (q) => ({ matches: !!o.standalone && q === '(display-mode: standalone)' }),
    fetch: (u, opt) => {
      fetches.push({ url: u, opt: { method: opt.method, headers: J(opt.headers), body: JSON.parse(opt.body) }, signal: opt.signal });
      if (o.net === 'down') return Promise.reject(new Error('net'));
      // hang — 망이 멈춰 풀리지 않는다(끊으면 AbortError 로 거절) · late — 끊지 못하는 옛 브라우저에서 늦게 오는 답(시험이 c.lateReply() 로 보낸다)
      if (o.net === 'hang') return new Promise((res, rej) => { if (opt.signal) opt.signal.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' }))); });
      if (o.net === 'late') return new Promise((res) => { c.lateReply = () => res({ ok: true, status: 200, json: () => Promise.resolve(o.reply) }); });
      return Promise.resolve({ ok: true, status: 200, json: () => (o.badjson ? Promise.reject(new Error('json')) : Promise.resolve(o.reply)) });
    },
  };
  c.history = { replaceState: (s, t, u) => { replaced.push(u); c.location.search = ''; } };
  c.window = c;
  if (o.capacitor) c.Capacitor = { isNativePlatform: () => true };   // 아이폰 앱(Capacitor) 웹뷰 안에서 열림(T22b — SDK 길은 code 를 받은 앱 화면이 그대로 콜백으로 온다)
  if (o.supa !== false) c.SUPA = { URL: 'https://dev.supabase.co', ANON: 'anon-key', env: 'dev' };
  vm.createContext(c);
  vm.runInContext(KJS, c);
  return { c, els, ss, fetches, replaced, listeners, classes, timers, cleared };
}

test('① kakao/index.html — 머리(referrer · CSP · noindex) · 스크립트 둘(인라인 없음) · on*= 없음 · 앱 파일 · 웹폰트 없음 · 자리 셋 · SITE_DIRS', () => {
  assert.ok(HTML, 'kakao/index.html 이 없다');
  const head = HTML.slice(0, HTML.indexOf('</head>'));
  assert.ok(head.includes('<meta name="referrer" content="no-referrer" />'), 'referrer no-referrer — code · state 가 다른 곳으로 새지 않게');
  assert.ok(head.includes('<meta http-equiv="Content-Security-Policy" content="' + CSP + '" />'), 'CSP 글자가 이름표와 다르다(connect-src 가 없으면 kmFinish fetch 가 막힌다)');
  assert.ok(head.includes('<meta name="robots" content="noindex" />'));
  const live = HTML.replace(/<!--[\s\S]*?-->/g, '');
  const scripts = [...live.matchAll(/<script\b[^>]*>[\s\S]*?<\/script>/g)].map((m) => m[0]);
  assert.deepEqual(scripts, ['<script src="../js/config.js"></script>', '<script src="kakao.js"></script>'], '스크립트는 config.js → kakao.js 둘뿐(인라인은 CSP 가 막는다 · ?v= 없음 — cert 선례)');
  assert.doesNotMatch(live, /\son[a-z]+\s*=/i, 'on*= 속성 — CSP 가 막는다');
  assert.doesNotMatch(live, /app\.js|api\.js|style\.css|fonts\.googleapis|fonts\.gstatic/, '앱 파일 · 웹폰트를 싣지 않는다');
  assert.ok(live.includes('<p id="kmcb-msg" class="msg" role="status" aria-live="polite"></p>'));
  assert.ok(live.includes('<a id="kmcb-back" class="back" href="/" hidden>앱 화면으로</a>'));
  assert.ok(live.includes('<p id="kmcb-note" class="note" hidden></p>'));
  assert.ok(live.includes('[hidden]{display:none !important}'), '[hidden] 이 .back{display:block} 에 덮이지 않게');
  assert.ok(live.includes('html.dark{'), '어두운 모드 짝');
  const dirs = /\nSITE_DIRS = \[([^\]]*)\]/.exec(read('tools', 'site.py'));
  assert.ok(dirs && /"kakao"/.test(dirs[1]), 'tools/site.py SITE_DIRS 에 "kakao" — 빠뜨리면 운영에서만 404(카카오가 돌려보낼 곳이 없다)');
});

test('② kakao/kakao.js 꼴 — 문법 · innerHTML 류 없음 · replaceState 가 fetch 앞 · 맨 위 이름 다섯 · 로그인 · user_id 없음 · 기기에 쓰는 줄 하나', () => {
  assert.ok(KJS, 'kakao/kakao.js 가 없다');
  assert.doesNotThrow(() => new vm.Script(KJS, { filename: 'kakao/kakao.js' }), '문법 — preflight [1](node --check)은 이 파일을 보지 않는다');
  const code = codeOnly(KJS);
  assert.doesNotMatch(code, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(|new Function/, '글은 textContent 로만');
  const iR = code.indexOf('history.replaceState(null, "", location.pathname)'), iF = code.indexOf('fetch(');
  assert.ok(iR > 0 && iF > iR, 'code · state 를 주소에서 먼저 지우고(replaceState) 그다음 서버에');
  const tops = [...code.matchAll(/^(?:var|let|const|function|async function)\s+([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]).sort();
  assert.deepEqual(tops, ['KMCB_BACK', 'KMCB_RESULT', 'kmcbBack', 'kmcbMain', 'kmcbShow'], '맨 위 이름은 이름표의 다섯');
  assert.doesNotMatch(code, /user_id|loadUser|supaCall/, '이 페이지는 로그인을 모른다(state 가 사람을 안다)');
  assert.equal((code.match(/sessionStorage\.setItem\(/g) || []).length, 1, '기기에 쓰는 줄은 하나(km-cb-result)');
  assert.ok(code.includes('sessionStorage.setItem("km-cb-result", JSON.stringify({ code: r, env: env }));'), '남기는 것은 결과 코드 · env 뿐');
  assert.doesNotMatch(code, /localStorage\.setItem|document\.cookie/);
  assert.ok(code.includes('fetch(S.URL + "/functions/v1/api", {'), 'js/config.js 가 고른 api(개발 · 운영)');
  assert.ok(code.includes('action: "kmFinish", code: code, state: state, error: error'));
  assert.match(code, /^\(function \(\) \{ try \{ if \(localStorage\.getItem\("theme"\) === "dark"\) document\.documentElement\.classList\.add\("dark"\); \} catch \(e\) \{\} \}\)\(\);$/m, '어두운 모드 한 줄(cert 선례 · 인라인은 CSP 가 막아 여기로)');
  assert.ok(code.includes('document.addEventListener("DOMContentLoaded", kmcbMain);'));
});

test('③ 결과 글 — 설계서 「결과 · 오류 → 화면 문구」 표의 콜백 · kmFinish 줄 = KMCB_RESULT', () => {
  const R = J(page().c.KMCB_RESULT);
  const pick = (k) => (Object.prototype.hasOwnProperty.call(R, k) ? R[k] : R.retry);
  const rows = specRows('콜백').concat(specRows('kmFinish'));
  assert.ok(rows.length >= 11, '설계서 표를 못 읽었다(' + rows.length + '줄) — 이 시험이 낡았다');
  let n = 0;
  for (const r of rows) {
    assert.ok(r.msg, '「」 글이 없는 줄: ' + r.raw);
    for (const code of r.codes) {
      const key = code === 'welcome:true' ? 'welcome' : code === 'welcome:false' ? 'ok' : code;
      assert.equal(pick(key), r.msg, code + ' 의 글이 설계서와 다르다');
      n++;
    }
    if (r.other) assert.equal(R.retry, r.msg, '「그 밖」 = retry');
  }
  assert.ok(n >= 14, '맞댄 코드가 ' + n + '개뿐');
  assert.equal(R.wait, '카카오 연결을 마무리하고 있어요…');
  for (const [k, v] of Object.entries(R)) assert.equal(typeof v, 'string', k);
});

test('④ 돌아가기 단추 — pushEnv 아홉 값 × standalone · 아이폰 앱 · 플레이 앱 intent(PLAY_APP_ID) · 그 밖은 「앱 화면으로」 /', () => {
  const E = page();
  const B = J(E.c.KMCB_BACK);
  assert.ok(PLAY_APP_ID, 'app.js 에서 PLAY_APP_ID 를 못 찾았다');
  const known = Object.values(B).map((v) => JSON.stringify(v));
  const intent = 'intent://gocheok.onlybible.kr/#Intent;scheme=https;package=' + PLAY_APP_ID + ';S.browser_fallback_url=' + encodeURIComponent('https://gocheok.onlybible.kr/') + ';end';
  for (const env of ENVS.concat(['', 'weird', '<b>x</b>'])) for (const sa of [true, false]) {
    const got = J(E.c.kmcbBack(env, sa));
    assert.ok(known.includes(JSON.stringify(got)), env + ' — 고정 표 밖의 값');
    if (env === 'ios-app') assert.deepEqual(got, { label: '앱으로 돌아가기', href: 'gocheokmemorize://home', note: '이 사파리 창은 닫으셔도 돼요' });
    else if (env === 'android-app' && sa) assert.deepEqual(got, { label: '앱 화면으로', href: '/', note: '' });
    else if (env === 'android-app') assert.deepEqual(got, { label: '앱으로 돌아가기', href: intent, note: '' }, '크롬 탭에 떨어짐 — 플레이 앱 intent');
    else assert.deepEqual(got, { label: '앱 화면으로', href: '/', note: '' });
  }
  assert.ok(APP.includes('"intent://" + u.host + "/#Intent;scheme=https;package=" + PLAY_APP_ID +'), 'app.js routeKakaoCard 의 intent 꼴이 바뀌었다 — KMCB_BACK["android-tab"] 도 함께 본다');
  // 아이폰 앱(Capacitor) 웹뷰 안에서 열린 콜백(T22b · SDK 간편로그인 길) — 「사파리 창은 닫으셔도」 대신 앱 화면으로 · 앱 밖(사파리)이면 그대로
  assert.deepEqual(J(E.c.kmcbBack('ios-app', false, true)), { label: '앱 화면으로', href: '/', note: '' });
  assert.deepEqual(J(E.c.kmcbBack('ios-app', true, false)), B['ios-app']);
  for (const env of ENVS.filter((x) => x !== 'ios-app')) assert.deepEqual(J(E.c.kmcbBack(env, false, true)), J(E.c.kmcbBack(env, false)), env + ' — inApp 은 아이폰 앱만 본다');
});

test('⑤ 흐름 — 기다림 → 결과 · 새로 고침 · 서버 오류 · 망 끊김 · 엉뚱한 답 · SUPA 없음 · 어두운 모드', async () => {
  const R = J(page().c.KMCB_RESULT);
  // 처음 연결(welcome:true) · 설치 앱(standalone) — 주소부터 지우고 · 머리는 supaCall 꼴 · 남기는 것은 {code, env}
  let E = page({ search: '?code=C1&state=S1', reply: { ok: true, env: 'android-app', welcome: true }, standalone: true });
  assert.equal(E.listeners.DOMContentLoaded, E.c.kmcbMain, 'DOMContentLoaded 에 kmcbMain');
  const p = E.c.kmcbMain();
  assert.equal(E.els['kmcb-msg'].textContent, R.wait, '받는 동안 기다림 글');
  assert.equal(E.els['kmcb-back'].hidden, true, '기다리는 동안 단추는 숨김');
  await p;
  assert.deepEqual(E.replaced, ['/kakao/']);
  assert.equal(E.fetches.length, 1);
  assert.equal(E.fetches[0].url, 'https://dev.supabase.co/functions/v1/api');
  assert.deepEqual(E.fetches[0].opt, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer anon-key', apikey: 'anon-key' },
    body: { action: 'kmFinish', code: 'C1', state: 'S1', error: '' } });
  assert.equal(E.els['kmcb-msg'].textContent, R.welcome);
  assert.equal(E.els['kmcb-msg'].hidden, false);
  assert.deepEqual([E.els['kmcb-back'].hidden, E.els['kmcb-back'].attrs.href, E.els['kmcb-back'].textContent], [false, '/', '앱 화면으로']);
  assert.equal(E.els['kmcb-note'].hidden, true);
  assert.deepEqual(JSON.parse(E.ss.get('km-cb-result')), { code: 'welcome', env: 'android-app' });
  // 다시 연결(welcome:false) · 아이폰 앱 — 사파리 창 안내
  E = page({ search: '?code=C2&state=S2', reply: { ok: true, env: 'ios-app', welcome: false } });
  await E.c.kmcbMain();
  assert.equal(E.els['kmcb-msg'].textContent, R.ok);
  assert.equal(E.els['kmcb-back'].attrs.href, 'gocheokmemorize://home');
  assert.deepEqual([E.els['kmcb-note'].hidden, E.els['kmcb-note'].textContent], [false, '이 사파리 창은 닫으셔도 돼요']);
  // 카카오에서 거절(error=access_denied) — 서버가 denied · env 를 돌려준다
  E = page({ search: '?error=access_denied&state=S3', reply: { ok: false, error: 'denied', env: 'kakao' } });
  await E.c.kmcbMain();
  assert.deepEqual([E.fetches[0].opt.body.code, E.fetches[0].opt.body.error], ['', 'access_denied']);
  assert.equal(E.els['kmcb-msg'].textContent, R.denied);
  assert.equal(E.els['kmcb-back'].attrs.href, '/');
  // 오류에도 env 로 돌아가기 단추를 고른다(스펙과 다른 점 14) — 거절 · 플레이 앱에서 시작했는데 크롬 탭에 떨어짐 → intent
  E = page({ search: '?error=access_denied&state=S4', reply: { ok: false, error: 'denied', env: 'android-app' } });
  await E.c.kmcbMain();
  assert.equal(E.els['kmcb-msg'].textContent, R.denied);
  assert.equal(E.els['kmcb-back'].attrs.href.indexOf('intent://'), 0, 'denied 의 env(android-app) 로 플레이 앱 intent 단추');
  // 15분이 지난 state — kmOpenState 가 지났어도 env 를 실어 서버가 expired · env 를 돌려준다 → 아이폰 앱이면 앱으로 돌아가기 · 사파리 창 안내
  E = page({ search: '?code=C5&state=S5', reply: { ok: false, error: 'expired', env: 'ios-app' } });
  await E.c.kmcbMain();
  assert.equal(E.els['kmcb-msg'].textContent, R.expired);
  assert.deepEqual([E.els['kmcb-back'].attrs.href, E.els['kmcb-note'].hidden], ['gocheokmemorize://home', false]);
  assert.deepEqual(JSON.parse(E.ss.get('km-cb-result')), { code: 'expired', env: 'ios-app' });
  // 표 밖 · 성공 이름을 오류로 · 서버가 지어낸 글 — 모두 retry(서버 글자를 그대로 쓰지 않는다)
  for (const reply of [{ ok: false, error: 'db' }, { ok: false, error: 'exchange' }, { ok: false, error: 'welcome' }, { ok: false, error: 'ok' },
    { ok: false, error: 'wait' }, { ok: false, error: 'retry' }, { ok: false, error: '<img src=x onerror=alert(1)>' }, { ok: false, error: 'toString' },
    { ok: false, error: '__proto__' }, { ok: false }, null, 'text', 7]) {
    E = page({ search: '?code=X&state=Y', reply });
    await E.c.kmcbMain();
    assert.equal(E.els['kmcb-msg'].textContent, R.retry, JSON.stringify(reply));
    assert.equal(JSON.parse(E.ss.get('km-cb-result')).code, 'retry');
  }
  E = page({ search: '?code=X&state=Y', reply: { ok: true, welcome: 'yes', env: 5 } });
  await E.c.kmcbMain();
  assert.equal(E.els['kmcb-msg'].textContent, R.ok, '「방금 보냈어요」는 welcome === true 일 때만');
  assert.deepEqual(JSON.parse(E.ss.get('km-cb-result')), { code: 'ok', env: '' }, 'env 는 글자일 때만');
  // 망 끊김 · json 아님 · config.js 못 실림 — retry · 단추는 늘 보인다
  for (const o of [{ net: 'down' }, { badjson: true }, { supa: false }]) {
    E = page(Object.assign({ search: '?code=X&state=Y' }, o));
    await E.c.kmcbMain();
    assert.equal(E.els['kmcb-msg'].textContent, R.retry, JSON.stringify(o));
    assert.equal(E.els['kmcb-back'].hidden, false, JSON.stringify(o));
  }
  // 새로 고침(code 없음) — 남긴 결과 · 서버를 안 부른다 · 남긴 것이 없거나 깨졌으면 글 없이 단추만 · wait 는 다시 안 보인다
  E = page({ search: '', session: { 'km-cb-result': JSON.stringify({ code: 'expired', env: 'ios-app' }) } });
  await E.c.kmcbMain();
  assert.equal(E.fetches.length, 0);
  assert.deepEqual(E.replaced, [], '지울 것이 없으면 replaceState 도 안 부른다');
  assert.equal(E.els['kmcb-msg'].textContent, R.expired);
  assert.equal(E.els['kmcb-back'].attrs.href, 'gocheokmemorize://home');
  for (const kept of [null, 'not json', JSON.stringify({ code: 'wait', env: 'pc' }), JSON.stringify({ code: 7 }), 'null']) {
    E = page({ search: '', session: kept == null ? {} : { 'km-cb-result': kept } });
    await E.c.kmcbMain();
    assert.equal(E.fetches.length, 0, String(kept));
    assert.equal(E.els['kmcb-msg'].hidden, true, '글 없음: ' + kept);
    assert.deepEqual([E.els['kmcb-back'].hidden, E.els['kmcb-back'].attrs.href], [false, '/'], String(kept));
  }
  // 어두운 모드 — 앱 설정 「어둡게」(theme=dark)일 때만
  assert.deepEqual(page({ local: { theme: 'dark' } }).classes, ['dark']);
  assert.deepEqual(page({ local: { theme: 'light' } }).classes, []);
  assert.deepEqual(page().classes, []);
});

test('⑤b 시간 초과(T22b) — 카카오 SDK 가 error=timeout 으로 넘기면 서버 답(denied)과 상관없이 시간 초과 글 · env 로 단추 · 새로 고침 · 망 끊김 · 아이폰 앱 안', async () => {
  // ⓕ(설계 시험) — 글은 어느 경우에도 사실이어야 한다: SDK 의 code 묻기는 화면에 남아, 다른 길(아이폰 앱 → 사파리)로 연결을 마친 뒤에도 이 페이지로 넘길 수 있다(브리프 확인할 것 14)
  const R = J(page().c.KMCB_RESULT);
  assert.equal(R.timeout, '카카오 동의를 기다리다 시간이 지났어요. 아직 연결되지 않았다면 앱에서 [카카오로 연결하기]를 다시 눌러 주세요');
  let E = page({ search: '?error=timeout&error_description=LOGIN_TIMEOUT&state=S6', reply: { ok: false, error: 'denied', env: 'android-app' } });
  await E.c.kmcbMain();
  assert.deepEqual(E.replaced, ['/kakao/'], '주소부터 지운다');
  assert.equal(E.fetches.length, 1, 'kmFinish 는 그대로 부른다(env 로 돌아가기 단추를 고른다)');
  assert.deepEqual([E.fetches[0].opt.body.code, E.fetches[0].opt.body.error, E.fetches[0].opt.body.state], ['', 'timeout', 'S6']);
  assert.equal(E.els['kmcb-msg'].textContent, R.timeout, 'denied(「동의하지 않으셨어요」)가 아니다');
  assert.equal(E.els['kmcb-back'].attrs.href.indexOf('intent://'), 0, 'env(android-app · 크롬 탭)로 단추');
  assert.deepEqual(JSON.parse(E.ss.get('km-cb-result')), { code: 'timeout', env: 'android-app' });
  // 서버가 무엇을 주든(성공 · 다른 오류 · 엉뚱한 답) 시간 초과 글
  for (const reply of [{ ok: true, welcome: true, env: 'pc' }, { ok: false, error: 'expired' }, null]) {
    E = page({ search: '?error=timeout&state=S7', reply });
    await E.c.kmcbMain();
    assert.equal(E.els['kmcb-msg'].textContent, R.timeout, JSON.stringify(reply));
  }
  // 망 끊김 · config.js 못 실림 — 그래도 시간 초과 글(다시 누르면 된다)
  for (const o of [{ net: 'down' }, { supa: false }]) {
    E = page(Object.assign({ search: '?error=timeout&state=S8' }, o));
    await E.c.kmcbMain();
    assert.equal(E.els['kmcb-msg'].textContent, R.timeout, JSON.stringify(o));
    assert.equal(E.els['kmcb-back'].hidden, false, JSON.stringify(o));
  }
  // 새로 고침 — 남긴 결과(timeout) 그대로 · 서버를 안 부른다
  E = page({ search: '', session: { 'km-cb-result': JSON.stringify({ code: 'timeout', env: 'pc' }) } });
  await E.c.kmcbMain();
  assert.deepEqual([E.fetches.length, E.els['kmcb-msg'].textContent], [0, R.timeout]);
  // 다른 error 는 그대로(denied)
  E = page({ search: '?error=access_denied&state=S9', reply: { ok: false, error: 'denied', env: 'pc' } });
  await E.c.kmcbMain();
  assert.equal(E.els['kmcb-msg'].textContent, R.denied);
  // 아이폰 앱 안에서 열린 콜백(SDK 길) — 「사파리 창은 닫으셔도」를 보이지 않는다 · 사파리(앱 밖)면 그대로
  E = page({ search: '?code=C9&state=S9', reply: { ok: true, env: 'ios-app', welcome: true }, capacitor: true });
  await E.c.kmcbMain();
  assert.deepEqual([E.els['kmcb-back'].attrs.href, E.els['kmcb-back'].textContent, E.els['kmcb-note'].hidden], ['/', '앱 화면으로', true]);
  E = page({ search: '?code=C9&state=S9', reply: { ok: true, env: 'ios-app', welcome: true } });
  await E.c.kmcbMain();
  assert.deepEqual([E.els['kmcb-back'].attrs.href, E.els['kmcb-note'].hidden], ['gocheokmemorize://home', false]);
});

// 최종 검토 고침 B front-2 — 망이 멈춰 kmFinish 가 풀리지 않으면 돌아가기 단추 없는 「마무리하고 있어요…」에 갇힌다 → 20초 한도
test('⑤c 시간 한도(최종 검토 고침 B front-2) — kmFinish 가 20초 안에 안 오면 끊고 「응답이 늦어요」 + 돌아가기 단추 · 다시 부르지 않음 · 늦은 답은 덮지 않음', async () => {
  const R = J(page().c.KMCB_RESULT);
  const SLOW = '응답이 늦어요. 앱으로 돌아가 ⚙️ 설정에서 연결됐는지 확인해 주세요';
  assert.equal(R.slow, SLOW, '어느 경우에도 사실인 말 — 서버는 이미 연결했을 수도 있다(그래서 「안 됐어요」가 아니라 확인하는 곳을 알린다)');
  // 망이 멈춤 — 기다림 · 단추 숨김 → 20초 타이머 → 끊고(abort) 「응답이 늦어요」 · 단추 보임 · 서버를 다시 부르지 않음(code 는 한 번만 쓸 수 있다)
  let E = page({ search: '?code=C1&state=S1', net: 'hang' });
  let run = E.c.kmcbMain();
  await new Promise((r) => setImmediate(r));
  assert.equal(E.els['kmcb-msg'].textContent, R.wait);
  assert.equal(E.els['kmcb-back'].hidden, true, '기다리는 동안은 단추를 숨긴다(그대로)');
  const lim = E.timers.filter((t) => t.ms === 20000);
  assert.equal(lim.length, 1, '20초 한도 타이머 하나');
  assert.ok(E.fetches[0].signal && typeof E.fetches[0].signal.aborted === 'boolean', 'fetch 에 끊는 신호(AbortController)를 싣는다');
  lim[0].f();
  await run;
  assert.equal(E.fetches[0].signal.aborted, true, '한도가 지나면 요청을 끊는다');
  assert.equal(E.els['kmcb-msg'].textContent, SLOW, '끊은 뒤 「잠시 뒤 다시 해 주세요」(retry)로 덮지 않는다');
  assert.deepEqual([E.els['kmcb-back'].hidden, E.els['kmcb-back'].attrs.href], [false, '/'], '돌아가기 단추가 보인다(env 를 모르니 「앱 화면으로」 /)');
  assert.equal(E.fetches.length, 1, '서버를 다시 부르지 않는다');
  assert.equal(E.ss.get('km-cb-result'), undefined, '결과를 모르니 기기에 남기지 않는다(망 끊김과 같다)');
  // 카카오 SDK 시간 초과(error=timeout)였으면 — 끊어도 시간 초과 글(그대로)
  E = page({ search: '?error=timeout&state=S2', net: 'hang' });
  run = E.c.kmcbMain();
  await new Promise((r) => setImmediate(r));
  E.timers.find((t) => t.ms === 20000).f();
  await run;
  assert.equal(E.els['kmcb-msg'].textContent, R.timeout);
  assert.equal(E.els['kmcb-back'].hidden, false);
  // 제때 온 답 — 타이머를 지운다 · 결과 그대로
  E = page({ search: '?code=C3&state=S3', reply: { ok: true, env: 'android-app', welcome: true }, standalone: true });
  await E.c.kmcbMain();
  assert.equal(E.els['kmcb-msg'].textContent, R.welcome);
  assert.ok(E.cleared.includes(E.timers.findIndex((t) => t.ms === 20000) + 1), '답이 오면 한도 타이머를 지운다');
  // 망 끊김(바로 거절) — 그대로 retry · 타이머 지움
  E = page({ search: '?code=C4&state=S4', net: 'down' });
  await E.c.kmcbMain();
  assert.equal(E.els['kmcb-msg'].textContent, R.retry);
  assert.ok(E.cleared.length >= 1);
  // 끊지 못하는 옛 브라우저(AbortController 없음) — 한도에 「응답이 늦어요」 · 뒤늦게 답이 오면 그 답(사실)으로 바꾼다
  E = page({ search: '?code=C5&state=S5', net: 'late', noAbort: true, reply: { ok: true, env: 'android-app', welcome: false }, standalone: true });
  run = E.c.kmcbMain();
  await new Promise((r) => setImmediate(r));
  assert.equal(E.fetches[0].signal, undefined, 'AbortController 가 없으면 신호 없이');
  E.timers.find((t) => t.ms === 20000).f();
  assert.equal(E.els['kmcb-msg'].textContent, SLOW);
  assert.equal(E.els['kmcb-back'].hidden, false);
  E.c.lateReply();
  await run;
  assert.equal(E.els['kmcb-msg'].textContent, R.ok, '늦게 온 답은 사실이라 그것으로 바꾼다');
  assert.deepEqual(JSON.parse(E.ss.get('km-cb-result')), { code: 'ok', env: 'android-app' });
  // 서버가 「slow」를 돌려줘도 그 글로 고르지 않는다(화면만 고르는 코드)
  E = page({ search: '?code=C6&state=S6', reply: { ok: false, error: 'slow' } });
  await E.c.kmcbMain();
  assert.equal(E.els['kmcb-msg'].textContent, R.retry);
});

test('⑥ copy-truth — 금지 낱말 · 이 기능을 「알림」이라 부르지 않는다(「알림 소리」 밖)', () => {
  const E = page();
  const R = J(E.c.KMCB_RESULT), B = J(E.c.KMCB_BACK);
  const html = HTML.replace(/<!--[\s\S]*?-->/g, '').replace(/<style>[\s\S]*?<\/style>/, '');
  const visible = Object.values(R).concat(Object.values(B).flatMap((b) => [b.label, b.note])).join('\n') + '\n' + html;
  for (const w of BAN) assert.ok(!visible.includes(w), '금지 낱말: ' + w);
  assert.doesNotMatch(visible, /알림(?! 소리)/, '이 기능을 「알림」이라 부르지 않는다');
  assert.doesNotMatch(codeOnly(KJS), /알림(?! 소리)/);
  assert.ok(!visible.includes('매일'), '「매일」을 쓰면 「묵상이 준비된 날」을 붙여야 한다 — 콜백 글에는 쓰지 않는다');
});
