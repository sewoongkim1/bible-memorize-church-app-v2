// 💬 카톡으로 묵상 받기 — 서버 순수 부품(2026-12-24 · docs/superpowers/specs/2026-12-24-kakao-memo-daily-meditation-design.md)
//
//   node --test tests/kakao-memo-pure.test.cjs
//
// ⚠️ 꾸러미를 쓰지 않는다(node:test·node:assert·node:fs·node:path·node:vm 뿐) — tools/preflight.py 가 배포 앞 그물에 건다.
// ⚠️ 이 파일은 Write 도구로 고친다 — 정규식에 역빗금이 든다(Bash heredoc 은 「역빗금 두 개 + n」을 개행으로 바꾼다).
//
// 무엇을 지키나
//   ① 파일 꼴 — 역슬래시 없음 · import 없음 · 타입 없는 JS · 맨 db 없음 · 카카오 연결 끊기 · 로그아웃 주소 없음 · copy-truth 금지 낱말 없음
//   ② 상수(이름표 그대로) · 문(kmGate · kmDoor — 「모름」은 닫힘) · env(KM_ENVS = js/push.js pushEnv 아홉 · 밖이면 pc)
//   ③ 암호 — kmConf · base64 · state(15분 · 한 글자 · 다른 키) · 토큰(AAD 에 user_id · 용도 섞임 · 판 바꾸기)(T5)
//   ④ 카카오 글 — 인가 주소(늘 scope=talk_message) · 철회 본문(talk_message 하나) · 카드 · 60자 · 확인 메시지 · 그림 크기(T6)
//   ⑤ 결과 나누기(설계 표 한 줄 = 시험 한 줄) · 차단기 · push_log note(T7)
//   ⑥ 감시 판정 kmMonitorProblems ⑦ 이름표 — 구역 B 의 이름이 모두 export(T9)
//   (kmDayBg ↔ app.js medDayLook 800일은 tests/kakao-memo-bg.test.cjs — T8)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const read = (...f) => fs.readFileSync(path.join(ROOT, ...f), 'utf8').replace(/\r\n/g, '\n');
const SRC = read('supabase', 'functions', 'api', 'kakao-memo.ts');
const S = SRC.indexOf('// ── 카톡 묵상 — 순수 함수 (여기부터) ──');
const E = SRC.indexOf('// ── 카톡 묵상 — 순수 함수 (여기까지) ──');
assert.ok(S >= 0 && E > S, 'kakao-memo.ts 에서 순수 구간 표식을 못 찾았다');
// 순수 구간이 export 하는 이름을 모두 꺼내 vm 에서 돌려받는다 — 뒤 Task 가 함수를 더해도 이 줄은 그대로다
const NAMES = [...SRC.slice(S, E).matchAll(/^export (?:async )?(?:function|const) ([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]);
// 빈 vm 맥락에는 crypto · TextEncoder · atob 같은 것이 없다 — Deno 에 있는 것만 넣어 준다(이름표 「시험 vm 맥락」)
const CTX = () => vm.createContext({ crypto: globalThis.crypto, TextEncoder, TextDecoder, atob, btoa, AbortSignal, URLSearchParams });
const P = vm.runInContext(SRC.slice(S, E).replace(/^export /gm, '') + '\n;({ ' + NAMES.join(', ') + ' })', CTX());
const J = (x) => JSON.parse(JSON.stringify(x));   // vm 쪽 객체 → 이쪽 객체

test('① 파일 꼴 — 역슬래시 · import 없음 · 타입 없는 JS · 맨 db 없음 · 연결 끊기 · 로그아웃 주소 없음 · 금지 낱말 없음', () => {
  assert.equal(SRC.indexOf(String.fromCharCode(92)), -1, 'kakao-memo.ts 에 역슬래시가 있다 — 글자 코드 · split/join 으로 바꿀 것');
  assert.doesNotMatch(SRC, /^import /m, 'import 하지 않는다 — 도우미는 KM_DEPS 로');
  assert.doesNotThrow(() => new vm.Script(SRC.replace(/^export /gm, '')), '파일 전체가 타입 표기 없는 JS 로 읽혀야 한다');
  assert.doesNotMatch(SRC.replace(/\/\/.*$/gm, ''), /(^|[^.\w])db\./m, '맨 이름 db 를 쓰지 않는다 — deps.db');
  for (const p of ['/v1/user/' + 'unlink', '/v1/user/' + 'logout'])
    assert.ok(!SRC.includes(p), p + ' — 카카오 연결 끊기 · 로그아웃은 그 사람이 「고척교회」 앱에 건 동의를 모두 지워 교회 어드민 로그인까지 끊는다. 동의 철회(revoke/scopes)만');
  for (const w of ['카톡 알림', '카카오톡 알림', '알려 드려요', '알려드려요', '내일 새벽 5시부터'])
    assert.ok(!SRC.includes(w), '「' + w + '」 — 이 기능은 알림이 아니다(copy-truth)');
  assert.ok(NAMES.length >= 15, '순수 구간의 export 를 못 읽었다 — 이 검사가 낡았다');
});

test('② 상수 — 이름표 그대로', () => {
  assert.equal(P.KM_CONFIG_KEY, 'kakaoMemoOpen');
  assert.equal(P.KM_BATCH, 20);
  assert.equal(P.KM_CONCURRENCY, 5);
  assert.equal(P.KM_FETCH_TIMEOUT_MS, 8000);
  assert.equal(P.KM_RUN_BUDGET_MS, 100000);
  assert.equal(P.KM_DESC_MAX, 60);
  assert.equal(P.KM_STATE_TTL_MS, 15 * 60 * 1000);
  assert.deepEqual(J(P.KM_BREAKER), { first: 10, person: 5 });
  assert.equal(P.KM_SITE, 'https://gocheok.onlybible.kr');
  assert.equal(P.KM_KAUTH, 'https://kauth.kakao.com');
  assert.equal(P.KM_KAPI, 'https://kapi.kakao.com');
});

test('② 문 — kmGate: "on" 모두 · "test" 시험 참여자만 · 그 밖은 닫힘 / kmDoor: "on" · "test" · ""', () => {
  assert.equal(P.kmGate('on', false), true);
  assert.equal(P.kmGate('test', true), true);
  assert.equal(P.kmGate('test', false), false);
  assert.equal(P.kmGate('test', undefined), false);
  assert.equal(P.kmGate('test', 'yes'), false, '시험 참여자 확인 값이 true 가 아니면 닫힘');
  for (const v of [undefined, null, '', 'true', true, 'ON', 'open', 'off', 1, {}, []]) {
    assert.equal(P.kmGate(v, true), false, JSON.stringify(v) + ' 는 닫힘 — 「모름」을 「열림」으로 뭉개지 않는다');
    assert.equal(P.kmDoor(v), '', JSON.stringify(v) + ' 는 닫힘');
  }
  assert.equal(P.kmDoor('on'), 'on');
  assert.equal(P.kmDoor('test'), 'test');
});

test('② env — KM_ENVS 는 js/push.js pushEnv() 의 아홉 값 그대로 · 밖이면 pc', () => {
  const PUSH = read('js', 'push.js');
  const a = PUSH.indexOf('function pushEnv() {');
  const b = PUSH.indexOf('\n}\n', a);
  assert.ok(a >= 0 && b > a, 'js/push.js 에서 pushEnv 를 못 찾았다 — 이 검사가 낡았다');
  const vals = [];
  for (const line of PUSH.slice(a, b).split('\n')) {
    const i = line.indexOf('return ');
    if (i < 0) continue;
    for (const m of line.slice(i).matchAll(/"([a-z-]+)"/g)) vals.push(m[1]);
  }
  assert.equal(vals.length, 9, 'pushEnv 의 돌려주는 값을 못 읽었다 — 이 검사가 낡았다');
  assert.deepEqual(J(P.KM_ENVS), vals, 'pushEnv 가 바뀌면 KM_ENVS 와 콜백 페이지 돌아가기 표(KMCB_BACK)를 같이 고친다');
  for (const v of vals) assert.equal(P.kmEnv(v), v);
  for (const v of [undefined, null, '', 'ios', 'PC', 'android-app ', 'javascript:alert(1)', 3, {}]) assert.equal(P.kmEnv(v), 'pc', JSON.stringify(v) + ' → pc');
});

// ── (다음 Task 의 시험은 이 줄 위에 덧붙인다) ──
