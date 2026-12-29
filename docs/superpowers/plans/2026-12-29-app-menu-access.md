# 암송앱 메뉴 권한 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 암송앱의 정해 둔 메뉴를, 카카오 확인을 마치고 교회 어드민에서 승인받은 분만 쓰게 한다.

**Architecture:** 암송앱 `api` 의 새 파일 `menu-access.ts` 가 카카오 확인 · 상태 · 권한 검사(`maGuard`)를 맡는다. 새 표 셋(`app_menus` · `app_menu_access` · `app_menu_devices`)을 교회 어드민 `church-admin` 이 같은 DB 에서 읽어 승인 · 거절 · 빼기를 한다. 화면은 지연 파일 `js/menu-access.js` 와 콜백 `kakao/` 가 맡는다.

**Tech Stack:** Vanilla JS PWA · Supabase Edge Function(Deno) · Postgres · Kakao OAuth(REST + JS SDK 2.8.4) · `node:test`

**설계:** `docs/superpowers/specs/2026-12-29-app-menu-access-design.md`

## Global Constraints

- `app_config.menuAccess` = `off`(기본 · 줄 없음) / `test`(🧪 시험 참여자) / `on`. 읽기에 실패하면 닫힘.
- 새 표는 RLS 켜고 `public, anon, authenticated` revoke · `TO authenticated` 금지 · 정책 없음.
- `user_id` · `kakao_key` · 카카오 회원번호 · 토큰은 어떤 응답에도 로그에도 싣지 않는다(기기 토큰은 발급 때 한 번만).
- 카카오 회원번호 원문 · 카카오 토큰 · 닉네임은 저장하지 않는다. `scope` 를 요청하지 않는다. `/v1/user/unlink` 는 부르지 않는다.
- 기기 기억 30일(확인한 때부터). state 15분.
- `menu-access.ts` 는 타입 표기 · `import` 없이 쓴다(시험이 파일을 `node:vm` 에서 통째로 돌린다).
- 화면은 `python tools/bump.py` 로만 판을 올린다(`/release` 차례). Edge Function 은 `tools/deploy-fn.py` 로만. 운영에 닿는 걸음(푸시 · `--prod` · 운영 SQL · 운영 시크릿)은 친구가 `/이름` 을 치거나 그 일을 짚어 시킨 뒤에만.
- 여러 세션이 같은 저장소에서 일한다: `git add -- <파일>` 로 내 파일만 · 커밋 직전 `git diff --cached`.

## 시작 전

- [ ] 두 저장소 모두 `git status` 를 보고, 남의 고침이 있으면 `git worktree add` 로 따로 일한다(superpowers:using-git-worktrees).
- [ ] 읽기: `.claude/rules/supabase.md` · `docs/notes/kakao-memo.md`(문 · 카카오 앱 · 시크릿) · 스킬 파일 `.claude/skills/{new-table,sql-migrate,fn-deploy,gated-feature}/SKILL.md` · church-admin `CLAUDE.md`.

## 파일

| 파일 | 맡는 일 |
|---|---|
| `kakao/probe.html` · `kakao/probe.js` | (Task 1 · 잰 뒤 지움) 시작한 곳으로 돌아오는지 재기 |
| `supabase/app_menu_access.sql` | 표 셋 · 씨앗 |
| `supabase/member_merge.sql` | 합치기에 `app_menu_access` |
| `supabase/functions/api/menu-access.ts` | 서버 규칙 · 액션 |
| `supabase/functions/api/index.ts` | 액션 이음 |
| `js/api.js` · `js/menu-access.js` · `app.js` | 앱 화면 |
| `kakao/index.html` · `kakao/kakao.js` | 콜백 갈래 |
| `tests/menu-access.test.cjs` | 순수 함수 · 서버 흐름 |
| church-admin: `authz.ts` · `index.ts` · `app-menus.ts` · `js/menus/system/app-menus.js` · `js/menus/registry.js` · `tests/server.dev.test.mjs` | 승인 화면 |

---

### Task 1: ⚠️ 실기기 관문 — 시작한 곳으로 돌아오는가

권한 확인은 「시작한 기기에 묶기」(nonce 를 localStorage 에)가 되어야 한다. 되지 않으면 Task 4 의 설계를 바꿔야 하므로 **먼저 잰다.** 서버 · DB 를 건드리지 않는다.

**Files:**
- Create: `kakao/probe.html`, `kakao/probe.js`
- Modify: `kakao/kakao.js`(`kmcbMain` 맨 앞 갈래), 노트 `docs/notes/kakao-memo.md`

- [ ] **Step 1: 시험 페이지를 만든다**

`kakao/probe.html`:
```html
<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex" />
<title>카카오 돌아오기 시험 · 고척교회</title>
</head>
<body style="font:18px/1.6 sans-serif;padding:24px;text-align:center">
<p><button id="go" style="font-size:20px;padding:16px 24px">카카오 돌아오기 시험</button></p>
<p id="msg"></p>
<script src="../js/config.js"></script>
<script src="https://t1.kakaocdn.net/kakao_js_sdk/2.8.4/kakao.min.js" integrity="sha384-BGX7Wb16GmRFagri4bLJV2DgipVZaU2AI812GZtHtHzzDQJnfHasDXN5houxv45w" crossorigin="anonymous"></script>
<script src="probe.js"></script>
</body>
</html>
```

`kakao/probe.js`:
```js
// 잠깐 쓰는 시험(2026-12-29 계획 Task 1) — 잰 뒤 probe.html 과 함께 지운다. 서버를 부르지 않는다.
document.getElementById("go").addEventListener("click", function () {
  var n = String(Date.now());
  try { localStorage.setItem("probe-nonce", n); } catch (e) {}
  if (!window.Kakao) { document.getElementById("msg").textContent = "SDK 를 못 받았어요"; return; }
  if (!Kakao.isInitialized()) Kakao.init(window.KAKAO_JS_KEY);
  Kakao.Auth.authorize({ redirectUri: location.origin + "/kakao/", state: "probe." + n });
});
```

`kakao/kakao.js` 의 `kmcbMain` 에서 `var late = …` 줄 **위**에:
```js
  if (state.indexOf("probe.") === 0) {   // 계획 Task 1 시험 — 잰 뒤 지운다
    try { history.replaceState(null, "", location.pathname); } catch (e) {}
    var kept2 = ""; try { kept2 = localStorage.getItem("probe-nonce") || ""; } catch (e) {}
    var same = kept2 === state.slice(6);
    var el = document.getElementById("kmcb-msg");
    el.textContent = same ? "✅ 시작한 곳으로 돌아왔어요" : "❌ 다른 곳으로 돌아왔어요";
    el.hidden = false;
    return Promise.resolve();
  }
```

아이폰 앱은 주소창이 없어 `app.js` `renderSettings` 끝에 **시험 참여자에게만 보이는 「🧪 카카오 돌아오기 시험」 링크**를 함께 둔다(2026-12-29 더함). Step 5 에서 `probe.*` · `kmcbMain` 갈래와 함께 지운다.

- [ ] **Step 2: 기존 콜백 시험이 그대로 통과하는지**

Run: `node --test tests/kakao-memo-callback.test.cjs` — Expected: `fail 0`

- [ ] **Step 3: 커밋하고 친구에게 `/release` 를 부탁한다**

```bash
git add -- kakao/probe.html kakao/probe.js kakao/kakao.js
git commit -m "chore(시험): 카카오 돌아오기 시험 페이지(잠깐)"
```

- [ ] **Step 4: 친구가 다섯 곳에서 누른다** — `https://gocheok.onlybible.kr/kakao/probe.html`

| 곳 | 여는 법 | 결과 |
|---|---|---|
| 안드로이드 크롬 | 주소 직접 | |
| 플레이 앱 | 카톡 나에게 주소를 보내 누르기 | |
| 아이폰 사파리 | 주소 직접 | |
| 아이폰 앱 | 앱 안에서 그 주소를 여는 길(Task 안에서 정함: 게시판 글의 링크) | |
| 홈 화면 추가 | 추가한 아이콘에서 | |

각 결과(✅/❌)를 `docs/notes/kakao-memo.md` 끝 「메뉴 권한 — 돌아오기 시험」에 적는다. 앱 안에서 그 주소를 열 길이 없는 곳은 「못 잼」이라 적는다(되는 것으로 치지 않는다).

- [ ] **Step 5: 판정** — 하나라도 ❌ 면 **여기서 멈추고** 친구와 방법을 다시 정한다(Task 2~4 는 착수하지 않는다). 모두 ✅ 면 `kakao/probe.*` 와 `kmcbMain` 의 갈래를 지우고 커밋한다.

---

### Task 2: 표 셋과 계정 합치기

**Files:**
- Create: `supabase/app_menu_access.sql`
- Modify: `supabase/member_merge.sql`
- Test: `tests/member-merge-coverage.test.cjs`(고치지 않음 · 돌려서 확인)

**Interfaces — Produces:**
- `app_menus(key text pk, label text, sort int, test_only boolean)`
- `app_menu_access(id bigint, menu_key, kakao_key text, user_id uuid, status 'pending'|'active'|'rejected', requested_at, decided_at, decided_by uuid)`
- `app_menu_devices(id bigint, kakao_key text, token_hash text unique, created_at)`

설계의 `seen_at` 칸은 넣지 않는다(30일은 `created_at` 으로 센다).

- [ ] **Step 1: SQL 을 쓴다** — `supabase/app_menu_access.sql`

```sql
-- 암송앱 메뉴 권한(2026-12-29) — 표 셋 · 씨앗 하나
--   설계 docs/superpowers/specs/2026-12-29-app-menu-access-design.md
-- ■ 순서: 개발 → 운영. 이 파일 뒤에 supabase/member_merge.sql 을 다시 돌린다. 여러 번 돌려도 안전.
-- ■ 지킬 것: RLS + anon·authenticated revoke · TO authenticated 금지. kakao_key 는 카카오 회원번호의 HMAC(원문 저장 안 함).
-- ■ 되돌리기(아무도 안 쓸 때만): drop table public.app_menu_devices, public.app_menu_access, public.app_menus;
begin;
set local lock_timeout = '5s';

create table if not exists public.app_menus (
  key        text primary key check (key ~ '^[a-z][a-z0-9-]{0,29}$'),
  label      text not null,
  sort       int not null default 0,
  test_only  boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.app_menu_access (
  id           bigint generated always as identity primary key,
  menu_key     text not null references public.app_menus(key) on delete cascade,
  kakao_key    text not null,
  user_id      uuid not null references public.users(id) on delete cascade,   -- 담당자 화면의 이름·소속 표시용(권한 판정에 쓰지 않는다)
  status       text not null default 'pending' check (status in ('pending','active','rejected')),
  requested_at timestamptz not null default now(),
  decided_at   timestamptz,
  decided_by   uuid,
  unique (menu_key, kakao_key)
);
create table if not exists public.app_menu_devices (
  id         bigint generated always as identity primary key,
  kakao_key  text not null,
  token_hash text not null unique,
  created_at timestamptz not null default now()
);
alter table public.app_menus enable row level security;
alter table public.app_menu_access enable row level security;
alter table public.app_menu_devices enable row level security;
revoke all on public.app_menus, public.app_menu_access, public.app_menu_devices from public, anon, authenticated;
grant all on public.app_menus, public.app_menu_access, public.app_menu_devices to service_role;

insert into public.app_menus(key, label, sort, test_only) values ('test', '권한 시험', 0, true)
on conflict (key) do nothing;
commit;

select key, label, test_only from public.app_menus order by sort, key;
```

- [ ] **Step 2: 합치기 시험이 실패하는 것을 본다**

Run: `node --test tests/member-merge-coverage.test.cjs` — Expected: FAIL(`app_menu_access` 를 모른다)

- [ ] **Step 3: `member_merge.sql` 다섯 곳에 `app_menu_access` 를 더한다**

`'kakao_memo_links'` 로 끝나는 배열마다 그 뒤에 `,'app_menu_access'` 를 붙인다:
1. 쓰기 연결 트리거 `foreach t in array array[…] loop`
2. `member_merge_counts` 의 `foreach t in array array[…]`
3. users FK 허용 목록 `if ref.tbl::text not in (…)`
4. `user_id` 칸 허용 목록 `and c.table_name not in (…)`

그리고 5. 소유자만 옮기는 루프(`and column_name='user_id' and table_name in ('challenge_log',…,'prayer_topics')`)의 목록 끝에 `,'app_menu_access'` 를 붙인다(`user_id` 에 unique 가 없어 그대로 옮겨진다).

머리의 「실행 순서 2)」 목록에 `app_menu_access.sql (2026-12-29 · 메뉴 권한)` 을 더한다.

- [ ] **Step 4: 시험 통과** — Run: `node --test tests/member-merge-coverage.test.cjs tests/member-merge.test.cjs` — Expected: `fail 0`

- [ ] **Step 5: 개발 DB 에 넣는다** — `.claude/skills/sql-migrate/SKILL.md` 0~⑥ 대로 `app_menu_access.sql` → `member_merge.sql`. Expected: `test | 권한 시험 | t`

- [ ] **Step 6: 커밋**

```bash
git add -- supabase/app_menu_access.sql supabase/member_merge.sql
git commit -m "feat(sql): 메뉴 권한 표 셋 · 계정 합치기"
```

---

### Task 3: 서버 `menu-access.ts`

**Files:**
- Create: `supabase/functions/api/menu-access.ts`, `tests/menu-access.test.cjs`
- Modify: `supabase/functions/api/index.ts`, `tools/preflight.py`(`PURE_TESTS`)

**Interfaces — Produces:**
- `maAction(name, body, deps)` · 이름 `MA_ACTION_NAMES`
- `maGuard(body, key, deps) → { ok:true } | { ok:false, error:'closed'|'verify'|'denied' }` — 권한 메뉴의 모든 데이터 액션 첫 줄
- `deps = { db, storeUid, lifeDeviceOk(uid, device), ministryTesterIds(), fetch, env(name), now() }`
- 요청 칸: `menu_device`(카카오 확인한 기기 · 64hex) · `device`(확인 번호 기기 · `supaCall` 이 저절로 싣는다)
- 액션: `menuList{user_id}→{menus:[{key,label}]}` · `menuAuthStart{user_id,menu,nonce}→{url}` · `menuAuthFinish{code,state,nonce}→{token,menu}` · `menuState{user_id,menu,menu_device}→{state:'ok'|'verify'|'none'|'pending'|'rejected'}` · `menuRequest{user_id,menu,menu_device}→{state}` · `menuTestData{user_id,menu_device}→{message}`
- 새 시크릿 `MENU_ACCESS_SECRET`(32자 이상) + 카카오는 `KAKAO_MEMO_REST_KEY`·`_CLIENT_SECRET`·`_REDIRECT`

- [ ] **Step 1: 실패하는 시험** — `tests/menu-access.test.cjs`

```js
// 메뉴 권한 — 서버 규칙(가짜 db · 가짜 카카오). 꾸러미를 쓰지 않는다.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'functions', 'api', 'menu-access.ts'), 'utf8').replace(/\r\n/g, '\n');
const F = vm.runInContext(SRC.replace(/^export /gm, '') + '\n;({ maAction, maGuard, maSealState, maOpenState, MA_ACTION_NAMES })',
  vm.createContext({ crypto: globalThis.crypto, TextEncoder, TextDecoder, atob, btoa, URLSearchParams, AbortSignal }));
const J = (x) => JSON.parse(JSON.stringify(x));
const UID = '11111111-1111-4111-8111-111111111111';
const NONCE = 'a'.repeat(32), OTHER = 'b'.repeat(32), T0 = 1700000000000, KEY = 'k'.repeat(40);

function mkDb(t) {
  return { from(name) {
    const rows = t[name] || (t[name] = []);
    let op = 'select', patch = null; const where = [];
    const q = {
      select() { return q; }, order() { return q; },
      eq(c, v) { where.push([c, v]); return q; },
      insert(r) { rows.push(Object.assign({ id: rows.length + 1 }, r)); return Promise.resolve({ error: null }); },
      delete() { op = 'delete'; return q; },
      update(p) { op = 'update'; patch = p; return q; },
      maybeSingle() { return Promise.resolve({ data: hit()[0] || null, error: null }); },
      then(res) {
        const h = hit();
        if (op === 'delete') h.forEach((r) => rows.splice(rows.indexOf(r), 1));
        if (op === 'update') h.forEach((r) => Object.assign(r, patch));
        res({ data: h, error: null });
      },
    };
    const hit = () => rows.filter((r) => where.every(([c, v]) => r[c] === v));
    return q;
  } };
}
function mk(door, over) {
  const t = { app_config: [{ key: 'menuAccess', value: door }], app_menus: [{ key: 'test', label: '권한 시험', sort: 0, test_only: false }] };
  let now = T0;
  const env = { MENU_ACCESS_SECRET: KEY, KAKAO_MEMO_REST_KEY: 'r', KAKAO_MEMO_CLIENT_SECRET: 's', KAKAO_MEMO_REDIRECT: 'https://x/kakao/' };
  const deps = Object.assign({
    db: mkDb(t), storeUid: (v) => (v === UID ? UID : ''), lifeDeviceOk: async () => true,
    ministryTesterIds: async () => new Set(), env: (k) => env[k] || '', now: () => now,
    fetch: async (u) => ({ status: 200, json: async () => (String(u).includes('/oauth/token') ? { access_token: 'a' } : { id: 12345 }) }),
  }, over || {});
  return { t, deps, tick: (ms) => { now += ms; } };
}
const act = (s, name, body) => F.maAction(name, body, s.deps);
async function verify(s) {
  const st = await act(s, 'menuAuthStart', { user_id: UID, menu: 'test', nonce: NONCE });
  const state = new URL(st.url).searchParams.get('state');
  return await act(s, 'menuAuthFinish', { code: 'c', state, nonce: NONCE });
}

test('문 — 닫힘 · 모름 · 명단 밖은 닫힘', async () => {
  for (const door of ['off', undefined, 'yes']) {
    const s = mk(door);
    assert.deepEqual(J(await act(s, 'menuList', { user_id: UID })), { ok: true, menus: [] });
    assert.equal((await act(s, 'menuAuthStart', { user_id: UID, menu: 'test', nonce: NONCE })).error, 'closed');
    assert.equal((await F.maGuard({ user_id: UID }, 'test', s.deps)).error, 'closed');
  }
  assert.deepEqual(J((await act(mk('test'), 'menuList', { user_id: UID })).menus), []);
});

test('state — 다른 기기 · 만료 · 위조', async () => {
  const s = await F.maSealState({ menu: 'test', nonce: NONCE, iat: T0 }, KEY);
  assert.equal((await F.maOpenState(s, KEY, T0, NONCE)).menu, 'test');
  assert.equal((await F.maOpenState(s, KEY, T0, OTHER)).error, 'other-device');
  assert.equal((await F.maOpenState(s, KEY, T0 + 16 * 60000, NONCE)).error, 'expired');
  assert.equal((await F.maOpenState(s + '0', KEY, T0, NONCE)).error, 'bad-state');
});

test('흐름 — 확인 → 요청 → 승인 → 통과 → 빼면 막힘 → 30일 뒤 다시 확인', async () => {
  const s = mk('on');
  assert.equal((await F.maGuard({ user_id: UID }, 'test', s.deps)).error, 'verify');
  const f = await verify(s);
  assert.equal(f.ok, true);
  const b = { user_id: UID, menu: 'test', menu_device: f.token };
  assert.equal((await act(s, 'menuState', b)).state, 'none');
  assert.equal((await F.maGuard(b, 'test', s.deps)).error, 'denied');
  assert.equal((await act(s, 'menuRequest', b)).state, 'pending');
  assert.equal((await act(s, 'menuRequest', b)).state, 'pending');
  assert.equal(s.t.app_menu_access.length, 1);
  assert.equal((await F.maGuard(b, 'test', s.deps)).error, 'denied');
  s.t.app_menu_access[0].status = 'active';
  assert.equal((await act(s, 'menuState', b)).state, 'ok');
  assert.equal((await F.maGuard(b, 'test', s.deps)).ok, true);
  assert.equal((await act(s, 'menuTestData', b)).ok, true);
  s.t.app_menu_access.length = 0;
  assert.equal((await F.maGuard(b, 'test', s.deps)).error, 'denied');
  s.tick(31 * 86400000);
  assert.equal((await act(s, 'menuState', b)).state, 'verify');
});

test('요청 — 확인 번호를 안 지난 기기는 pin-needed', async () => {
  const s = mk('on', { lifeDeviceOk: async () => false });
  const f = await verify(s);
  assert.equal((await act(s, 'menuRequest', { user_id: UID, menu: 'test', menu_device: f.token })).error, 'pin-needed');
});

test('응답과 표 — user_id · kakao_key · 회원번호가 새지 않는다 · unlink 를 부르지 않는다', async () => {
  const s = mk('on');
  const f = await verify(s);
  const b = { user_id: UID, menu: 'test', menu_device: f.token };
  const out = JSON.stringify([f, await act(s, 'menuRequest', b), await act(s, 'menuState', b), await act(s, 'menuList', b)]);
  for (const bad of [UID, '12345', 'kakao_key', s.t.app_menu_access[0].kakao_key]) assert.ok(!out.includes(bad), bad);
  assert.ok(!JSON.stringify(s.t.app_menu_devices).includes(f.token), '토큰 원문을 저장하지 않는다');
  assert.ok(!SRC.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n').includes('unlink'));
});
```

- [ ] **Step 2: 실패 확인** — Run: `node --test tests/menu-access.test.cjs` — Expected: FAIL(`ENOENT … menu-access.ts`)

- [ ] **Step 3: 구현** — `supabase/functions/api/menu-access.ts`

```ts
// 암송앱 메뉴 권한(2026-12-29) — 설계 docs/superpowers/specs/2026-12-29-app-menu-access-design.md
// ⚠️ 타입 표기 · import 를 넣지 않는다 — tests/menu-access.test.cjs 가 파일을 통째로 node:vm 에서 돌린다.
// ⚠️ user_id · kakao_key · 회원번호는 어떤 응답에도 싣지 않는다. 카카오 연결을 끊는 주소는 부르지 않는다.
export const MA_ACTION_NAMES = ["menuList", "menuAuthStart", "menuAuthFinish", "menuState", "menuRequest", "menuTestData"];
export const MA_DEVICE_DAYS = 30;
export const MA_STATE_TTL_MS = 15 * 60 * 1000;
const MA_KAUTH = "https://kauth.kakao.com";
const MA_KAPI = "https://kapi.kakao.com";
const MA_FORM = { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" };

const maKey = (v) => (typeof v === "string" && /^[a-z][a-z0-9-]{0,29}$/.test(v) ? v : "");
const maNonce = (v) => (typeof v === "string" && /^[0-9a-f]{32}$/.test(v) ? v : "");
const maToken = (v) => (typeof v === "string" && /^[0-9a-f]{64}$/.test(v) ? v : "");

function maConf(env) {
  const g = (k) => String(env(k) || "").trim();
  const c = { rest: g("KAKAO_MEMO_REST_KEY"), secret: g("KAKAO_MEMO_CLIENT_SECRET"), redirect: g("KAKAO_MEMO_REDIRECT"), key: g("MENU_ACCESS_SECRET") };
  return c.rest && c.secret && c.redirect && c.key.length >= 32 ? c : null;
}
async function maHmac(key, msg) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(msg)));
  return Array.from(sig).map((x) => x.toString(16).padStart(2, "0")).join("");
}
// state = "mn.{base64url JSON}.{HMAC}" — 안에는 메뉴 이름 · nonce 해시 · 만든 때뿐(사람 정보 없음)
export async function maSealState(st, key) {
  const body = btoa(JSON.stringify({ m: st.menu, n: await maHmac(key, "nonce|" + st.nonce), iat: st.iat }))
    .split("+").join("-").split("/").join("_").split("=").join("");
  return "mn." + body + "." + await maHmac(key, "state|" + body);
}
export async function maOpenState(s, key, now, nonce) {
  const bad = { error: "bad-state" };
  const p = typeof s === "string" && s.length < 600 ? s.split(".") : [];
  if (p.length !== 3 || p[0] !== "mn" || p[2] !== await maHmac(key, "state|" + p[1])) return bad;
  let o = null;
  try { o = JSON.parse(atob(p[1].split("-").join("+").split("_").join("/"))); } catch (_) { return bad; }
  if (!o || !maKey(o.m) || typeof o.iat !== "number") return bad;
  if (now - o.iat > MA_STATE_TTL_MS) return { error: "expired" };
  if (!maNonce(nonce) || o.n !== await maHmac(key, "nonce|" + nonce)) return { error: "other-device" };
  return { menu: o.m };
}

// 문 값 — 읽기에 실패하면 닫힘
async function maDoor(deps) {
  const r = await deps.db.from("app_config").select("value").eq("key", "menuAccess").maybeSingle();
  const v = !r.error && r.data ? r.data.value : "";
  return v === "on" || v === "test" ? v : "";
}
async function maTester(deps, uid) {
  if (!uid) return false;
  try { return (await deps.ministryTesterIds()).has(uid); } catch (_) { return false; }
}
async function maOpen(deps, uid) {
  const d = await maDoor(deps);
  return d === "on" || (d === "test" && await maTester(deps, uid));
}
async function maMenu(deps, key, uid) {
  if (!maKey(key)) return null;
  const r = await deps.db.from("app_menus").select("key,label,test_only").eq("key", key).maybeSingle();
  if (r.error || !r.data) return null;
  return r.data.test_only && !(await maTester(deps, uid)) ? null : r.data;
}
// 확인을 마친 기기 → kakao_key(없거나 30일이 지났으면 "")
async function maWho(deps, conf, token) {
  if (!maToken(token)) return "";
  const r = await deps.db.from("app_menu_devices").select("kakao_key,created_at").eq("token_hash", await maHmac(conf.key, "dev|" + token)).maybeSingle();
  if (r.error || !r.data) return "";
  return deps.now() - Date.parse(r.data.created_at) > MA_DEVICE_DAYS * 86400000 ? "" : r.data.kakao_key;
}
async function maStatus(deps, key, who) {
  const r = await deps.db.from("app_menu_access").select("status").eq("menu_key", key).eq("kakao_key", who).maybeSingle();
  if (r.error) throw r.error;
  return r.data ? r.data.status : "";
}

// 권한 메뉴의 모든 데이터 액션 첫 줄. 모르면 막는다.
export async function maGuard(b, key, deps) {
  const uid = deps.storeUid(b.user_id);
  if (!(await maOpen(deps, uid))) return { ok: false, error: "closed" };
  const conf = maConf(deps.env);
  if (!conf) return { ok: false, error: "closed" };
  const who = await maWho(deps, conf, b.menu_device);
  if (!who) return { ok: false, error: "verify" };
  return (await maStatus(deps, key, who)) === "active" ? { ok: true } : { ok: false, error: "denied" };
}

async function menuList(b, deps) {
  const uid = deps.storeUid(b.user_id);
  if (!(await maOpen(deps, uid))) return { ok: true, menus: [] };
  const r = await deps.db.from("app_menus").select("key,label,sort,test_only").order("sort");
  if (r.error) return { ok: false, error: "db" };
  const tester = await maTester(deps, uid);
  return { ok: true, menus: (r.data || []).filter((m) => tester || !m.test_only).map((m) => ({ key: m.key, label: m.label })) };
}
async function menuAuthStart(b, deps) {
  const uid = deps.storeUid(b.user_id);
  if (!(await maOpen(deps, uid))) return { ok: false, error: "closed" };
  const conf = maConf(deps.env);
  if (!conf) return { ok: false, error: "no-key" };
  const nonce = maNonce(b.nonce);
  if (!nonce || !(await maMenu(deps, b.menu, uid))) return { ok: false, error: "bad-op" };
  const state = await maSealState({ menu: b.menu, nonce, iat: deps.now() }, conf.key);
  const q = new URLSearchParams({ response_type: "code", client_id: conf.rest, redirect_uri: conf.redirect, state });
  return { ok: true, url: MA_KAUTH + "/oauth/authorize?" + q.toString() };
}
async function maKakao(deps, url, init) {
  try {
    const res = await deps.fetch(url, Object.assign({ signal: AbortSignal.timeout(8000) }, init));
    return res.status === 200 ? await res.json() : null;
  } catch (_) { return null; }
}
// 콜백에는 user_id 가 없다 — 문이 아주 닫혔는지만 본다. 토큰은 「누구인지」일 뿐 권한은 maGuard 가 따로 본다.
async function menuAuthFinish(b, deps) {
  if (!(await maDoor(deps))) return { ok: false, error: "closed" };
  const conf = maConf(deps.env);
  if (!conf) return { ok: false, error: "no-key" };
  const s = await maOpenState(b.state, conf.key, deps.now(), b.nonce);
  if (s.error) return { ok: false, error: s.error };
  const code = typeof b.code === "string" ? b.code : "";
  if (!code) return { ok: false, error: "exchange" };
  const form = "grant_type=authorization_code&client_id=" + encodeURIComponent(conf.rest) +
    "&redirect_uri=" + encodeURIComponent(conf.redirect) + "&code=" + encodeURIComponent(code) +
    "&client_secret=" + encodeURIComponent(conf.secret);
  const t = await maKakao(deps, MA_KAUTH + "/oauth/token", { method: "POST", headers: MA_FORM, body: form });
  if (!t || !t.access_token) return { ok: false, error: "exchange" };
  const me = await maKakao(deps, MA_KAPI + "/v2/user/me?property_keys=" + encodeURIComponent('["has_signed_up"]'),
    { method: "GET", headers: { Authorization: "Bearer " + t.access_token } });
  const id = me ? Number(me.id) : NaN;
  if (!Number.isSafeInteger(id) || id <= 0) return { ok: false, error: "exchange" };
  const who = await maHmac(conf.key, "kakao|" + id);
  const token = Array.from(crypto.getRandomValues(new Uint8Array(32))).map((x) => x.toString(16).padStart(2, "0")).join("");
  const ins = await deps.db.from("app_menu_devices").insert({ kakao_key: who, token_hash: await maHmac(conf.key, "dev|" + token), created_at: new Date(deps.now()).toISOString() });
  if (ins.error) return { ok: false, error: "db" };
  return { ok: true, token, menu: s.menu };
}
async function menuState(b, deps) {
  const uid = deps.storeUid(b.user_id);
  if (!(await maOpen(deps, uid)) || !(await maMenu(deps, b.menu, uid))) return { ok: false, error: "closed" };
  const conf = maConf(deps.env);
  if (!conf) return { ok: false, error: "no-key" };
  const who = await maWho(deps, conf, b.menu_device);
  if (!who) return { ok: true, state: "verify" };
  const st = await maStatus(deps, b.menu, who);
  return { ok: true, state: st === "active" ? "ok" : st || "none" };
}
async function menuRequest(b, deps) {
  const uid = deps.storeUid(b.user_id);
  if (!uid) return { ok: false, error: "no-user" };
  const cur = await menuState(b, deps);
  if (!cur.ok || cur.state !== "none") return cur;
  if (!(await deps.lifeDeviceOk(uid, b.device))) return { ok: false, error: "pin-needed" };   // 남의 이름으로 요청하지 못하게
  const conf = maConf(deps.env);
  const who = await maWho(deps, conf, b.menu_device);
  const ins = await deps.db.from("app_menu_access").insert({ menu_key: b.menu, kakao_key: who, user_id: uid, status: "pending" });
  if (ins.error) return { ok: false, error: "db" };
  return { ok: true, state: "pending" };
}
async function menuTestData(b, deps) {
  const g = await maGuard(b, "test", deps);
  return g.ok ? { ok: true, message: "권한이 확인됐어요" } : g;
}

const MA_HANDLERS = { menuList, menuAuthStart, menuAuthFinish, menuState, menuRequest, menuTestData };
export async function maAction(name, b, deps) {
  const fn = Object.prototype.hasOwnProperty.call(MA_HANDLERS, name) ? MA_HANDLERS[name] : null;
  if (!fn) return { ok: false, error: "bad-op" };
  try { return await fn(b && typeof b === "object" ? b : {}, deps); } catch (_) { return { ok: false, error: "db" }; }
}
```

- [ ] **Step 4: 통과 확인** — Run: `node --test tests/menu-access.test.cjs` — Expected: `pass 5` · `fail 0`

- [ ] **Step 5: `index.ts` 에 잇는다**

import 줄(`kakao-memo.ts` import 아래):
```ts
import { maAction } from "./menu-access.ts";   // 암송앱 메뉴 권한(2026-12-29 · 문 menuAccess)
```
`const KM_DEPS = {…}` 아래:
```ts
// 메뉴 권한 — lifeDeviceOk 는 비밀값이 없으면 false(요청을 받지 않는다)
const MA_DEPS = {
  db, storeUid, ministryTesterIds, fetch: (u: any, o: any) => fetch(u, o), env: (k: string) => Deno.env.get(k) ?? "", now: () => Date.now(),
  lifeDeviceOk: async (uid: string, device: unknown) => {
    const secret = Deno.env.get("LIFE_PIN_SECRET") ?? "";
    return !!secret && await lifeDeviceOk(secret, uid, device);
  },
};
```
`switch` 에:
```ts
      case "menuList": case "menuAuthStart": case "menuAuthFinish": case "menuState": case "menuRequest": case "menuTestData":
        return json(await maAction(body.action, body, MA_DEPS));
```
`tools/preflight.py` 의 `PURE_TESTS` 묶음 끝에:
```python
# 메뉴 권한(2026-12-29) — 서버 규칙(가짜 db · 가짜 카카오)
PURE_TESTS += ["tests/menu-access.test.cjs"]
```

- [ ] **Step 6:** Run: `python tools/preflight.py` — Expected: 통과. `store-review` 시험이 새 주소 · 새 표를 지적하면 그 글대로 목록을 더한다(`kauth`·`kapi` 는 이미 방침 목록에 있다).

- [ ] **Step 7: 커밋 → 개발 배포**

```bash
git add -- supabase/functions/api/menu-access.ts supabase/functions/api/index.ts tests/menu-access.test.cjs tools/preflight.py
git commit -m "feat(api): 메뉴 권한 — 카카오 확인 · 상태 · 요청 · 검사"
python tools/deploy-fn.py api --dev --allow-ahead
```
개발 시크릿 `MENU_ACCESS_SECRET`: 32바이트 무작위(hex 64자)를 만들어 `.env` 에 `MENU_ACCESS_SECRET_DEV` 로 두고 개발 프로젝트에 넣는다(값을 화면 · 명령줄에 찍지 않는다 — `docs/notes/kakao-memo.md` 「넣는 길」의 방법).

---

### Task 4: 암송앱 화면과 콜백

**Files:**
- Create: `js/menu-access.js`
- Modify: `js/api.js`, `app.js`, `kakao/kakao.js`, `kakao/index.html`
- Test: `tests/menu-access.test.cjs`(콜백 갈래 · 더하기)

**Interfaces:**
- Consumes: Task 3 의 액션
- Produces: `openMenuGate(key, onOk)` · `menuDevice()` · localStorage `menu-device`(토큰) · `menu-nonce` · `menu-list`(캐시)

- [ ] **Step 1: `js/api.js`** — `window.api` 객체의 `dutyList` 줄 근처에:
```js
  // 🔒 메뉴 권한(2026-12-29) — device(확인 번호)는 supaCall 이 저절로 싣는다. menu_device = 카카오 확인을 마친 기기.
  menuList: (user_id) => supaCall("menuList", { user_id }),
  menuAuthStart: (user_id, menu, nonce) => supaCall("menuAuthStart", { user_id, menu, nonce }),
  menuState: (user_id, menu, menu_device) => supaCall("menuState", { user_id, menu, menu_device }),
  menuRequest: (user_id, menu, menu_device) => supaCall("menuRequest", { user_id, menu, menu_device }),
  menuTestData: (user_id, menu_device) => supaCall("menuTestData", { user_id, menu_device }),
```

- [ ] **Step 2: `js/menu-access.js`**
```js
// 🔒 메뉴 권한(2026-12-29 · 설계 docs/superpowers/specs/2026-12-29-app-menu-access-design.md) — 지연 파일.
//   여기서 막는 것은 편의일 뿐, 막는 것은 서버(menu-access.ts maGuard).
var MENU_ERR = {
  closed: "아직 열리지 않았어요.",
  "no-key": "준비 중이에요. 잠시 뒤 다시 해 주세요.",
};
function menuDevice() { try { return localStorage.getItem("menu-device") || ""; } catch (e) { return ""; } }
function menuNewNonce() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16))).map(function (x) { return x.toString(16).padStart(2, "0"); }).join("");
}
function menuFail(e) { return appAlert(MENU_ERR[(e && e.message) || ""] || "지금은 확인하지 못했어요. 잠시 뒤 다시 눌러 주세요."); }

function openMenuGate(key, onOk) {
  var u = loadUser();
  if (!u || !u.user_id) return appAlert("로그인한 뒤에 쓸 수 있어요.");
  return api.menuState(u.user_id, key, menuDevice()).then(function (d) {
    if (d.state === "ok") return onOk();
    if (d.state === "pending") return appAlert("권한 요청을 보냈어요. 담당자가 확인하면 쓸 수 있어요.");
    if (d.state === "rejected") return appAlert("이 메뉴는 정해진 분만 쓸 수 있어요.");
    if (d.state === "verify") return menuVerify(u, key);
    return menuAsk(u, key);
  }, menuFail);
}
// ⚠️ 카카오톡은 「누른 그 손길」 안에서만 열린다 — 주소와 SDK 를 먼저 받아 두고, 판을 누른 뒤에는 기다림 없이 연다(js/kakao-memo.js 와 같은 까닭).
function menuVerify(u, key) {
  var nonce = menuNewNonce();
  try { localStorage.setItem("menu-nonce", nonce); } catch (e) { return appAlert("이 브라우저에서는 확인할 수 없어요."); }
  return api.menuAuthStart(u.user_id, key, nonce).then(function (d) {
    return menuSdk().then(function (K) {
      return appConfirm("정해진 분만 쓰는 메뉴예요. 카카오로 본인 확인을 해 주세요.", { title: "🔒 카카오 확인", okText: "카카오로 확인", cancelText: "닫기" })
        .then(function (yes) { if (yes) menuGo(K, d.url); });
    });
  }, menuFail);
}
// SDK 는 js/pray-share.js 한 곳에서만 싣는다. 못 받으면 서버 주소로 간다.
function menuSdk() {
  return loadLazyJs("prayShare").then(function () { return pshKakaoLoad(); }).catch(function () { return null; });
}
function menuGo(K, url) {
  var q = null;
  try { q = new URL(url).searchParams; } catch (e) {}
  if (K && K.Auth && q) {
    try {
      var r = K.Auth.authorize({ redirectUri: q.get("redirect_uri"), state: q.get("state") });
      if (r && r.then) r.then(null, function () {});
      return;
    } catch (e) {}
  }
  location.href = url;
}
function menuAsk(u, key) {
  return appConfirm("이 메뉴는 정해진 분만 쓸 수 있어요. 쓰셔야 하면 담당자에게 요청해 주세요.", { title: "🔒 권한 없음", okText: "권한 요청", cancelText: "닫기" })
    .then(function (yes) {
      if (!yes) return;
      return api.menuRequest(u.user_id, key, menuDevice()).then(function () {
        return appAlert("권한 요청을 보냈어요. 담당자가 확인하면 쓸 수 있어요.");
      }, function (e) {
        if (e && (e.message === "pin-needed" || e.message === "pin-locked")) return lifeEnter(function () { menuAsk(u, key); });
        return menuFail(e);
      });
    });
}
function openTestMenu() {
  var u = loadUser();
  return api.menuTestData(u.user_id, menuDevice()).then(function (d) { return appAlert("✅ " + d.message); }, menuFail);
}
```

- [ ] **Step 3: `app.js`** (각 자리는 `open-duty` 를 grep 해 찾는다)

`LAZY_JS` 에: `menuAccess: { src: "js/menu-access.js", fn: "openMenuGate" },`

`dutyVisible` 근처에:
```js
// 🔒 메뉴 권한(2026-12-29) — 보일 메뉴는 서버가 정한다(menuList · 문 menuAccess · 시험 메뉴는 시험 참여자만). 모르면 숨긴다.
function menuListCached() {
  try { const u = loadUser(); const c = JSON.parse(localStorage.getItem("menu-list") || "null"); return c && u && c.uid === u.user_id ? c.keys : []; } catch (e) { return []; }
}
function refreshMenuList() {
  const u = loadUser();
  if (!u || !u.user_id || !window.api || !api.menuList) return;
  const before = menuListCached().join();
  api.menuList(u.user_id).then((d) => {
    const keys = (d.menus || []).map((m) => m.key);
    try { localStorage.setItem("menu-list", JSON.stringify({ uid: u.user_id, keys })); } catch (e) {}
    if (keys.join() !== before && document.querySelector(".todo-go")) renderSummary();
  }).catch(() => {});
}
```
`refreshDutyOpen();` 호출 다음 줄에 `refreshMenuList();`

첫 화면 단추(`open-duty` 단추 줄 아래):
```js
    ${menuListCached().includes("test") ? '<button class="summary-help" id="open-menu-test">🔒 권한 시험</button>' : ""}
```
`HA_GROUPS` 「교회 생활」 `ids` 끝에 `"open-menu-test"` · `HA_ICON` 배정 표에 `"open-menu-test": "list",` · `HA_SHORT` 에 `"open-menu-test": "권한 시험",`

누름 처리(`open-duty` 처리 아래):
```js
  { const b = document.getElementById("open-menu-test"); if (b) b.addEventListener("click", () => {
      withLazyJs("menuAccess", () => {
        if (typeof openMenuGate === "function") openMenuGate("test", openTestMenu);
        else appAlert("화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요.");
      });
    }); }
```

- [ ] **Step 4: 콜백 갈래의 실패하는 시험** — `tests/menu-access.test.cjs` 끝에:
```js
test('콜백 — mn. state 는 menuAuthFinish 로 가고 토큰을 남긴다', async () => {
  const js = fs.readFileSync(path.join(__dirname, '..', 'kakao', 'kakao.js'), 'utf8');
  const store = { 'menu-nonce': NONCE }, sent = [], els = {};
  const el = () => ({ textContent: '', hidden: false, setAttribute() {}, classList: { add() {} } });
  const ctx = vm.createContext({
    window: { SUPA: { URL: 'u', ANON: 'a' } }, URLSearchParams, setTimeout, clearTimeout,
    location: { search: '?code=c&state=mn.x.y', pathname: '/kakao/' }, history: { replaceState() {} },
    localStorage: { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } },
    sessionStorage: { getItem: () => null, setItem() {} },
    document: { documentElement: el(), addEventListener() {}, getElementById: (i) => els[i] || (els[i] = el()), querySelector: () => el() },
    fetch: async (u, o) => { sent.push(JSON.parse(o.body)); return { json: async () => ({ ok: true, token: 't'.repeat(64), menu: 'test' }) }; },
  });
  vm.runInContext(js, ctx);
  await vm.runInContext('kmcbMain()', ctx);
  assert.equal(sent[0].action, 'menuAuthFinish');
  assert.equal(sent[0].nonce, NONCE);
  assert.equal(store['menu-device'], 't'.repeat(64));
  assert.equal(store['menu-nonce'], undefined);
});
```
Run: `node --test tests/menu-access.test.cjs` — Expected: 이 시험만 FAIL

- [ ] **Step 5: `kakao/kakao.js`** — `kmcbMain` 의 `var late = …` 줄 위에:
```js
  if (state.indexOf("mn.") === 0) {
    if (location.search) { try { history.replaceState(null, "", location.pathname); } catch (e) {} }
    return mncbFinish(code, state);
  }
```
파일의 `document.addEventListener` 위에:
```js
// 🔒 메뉴 권한 확인(2026-12-29) — 시작한 기기에 남긴 nonce 를 함께 보낸다. 토큰은 이 브라우저에만 남는다.
var MNCB_RESULT = {
  ok: "✅ 확인됐어요. 앱으로 돌아가 메뉴를 다시 눌러 주세요",
  "other-device": "시작한 곳과 다른 곳이에요. 앱에서 다시 눌러 주세요",
  expired: "시간이 지났어요. 앱에서 다시 눌러 주세요",
  closed: "아직 열리지 않았어요",
  retry: "확인하지 못했어요. 앱에서 다시 눌러 주세요"
};
function mncbShow(k) {
  var t = document.querySelector("h1"); if (t) t.textContent = "🔒 카카오 확인";
  var msg = document.getElementById("kmcb-msg"), back = document.getElementById("kmcb-back");
  msg.textContent = MNCB_RESULT[k] || MNCB_RESULT.retry; msg.hidden = false;
  back.textContent = "앱 화면으로"; back.setAttribute("href", "/"); back.hidden = false;
}
function mncbFinish(code, state) {
  var nonce = "";
  try { nonce = localStorage.getItem("menu-nonce") || ""; } catch (e) {}
  var S = window.SUPA;
  if (!code || !S || !S.URL) { mncbShow("retry"); return Promise.resolve(); }
  return fetch(S.URL + "/functions/v1/api", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": "Bearer " + S.ANON, "apikey": S.ANON },
    body: JSON.stringify({ action: "menuAuthFinish", code: code, state: state, nonce: nonce })
  }).then(function (res) { return res.json(); }).then(function (d) {
    if (d && d.ok === true) {
      try { localStorage.setItem("menu-device", d.token); localStorage.removeItem("menu-nonce"); } catch (e) {}
      return mncbShow("ok");
    }
    mncbShow((d && d.error) || "retry");
  }).catch(function () { mncbShow("retry"); });
}
```
`kakao/index.html` 머리 주석의 첫 줄 아래에 `메뉴 권한 확인(state 가 mn. 으로 시작)도 이 페이지로 돌아온다` 한 줄.

- [ ] **Step 6: 시험** — Run: `node --test tests/menu-access.test.cjs tests/kakao-memo-callback.test.cjs tests/home-groups.test.cjs tests/home-grid.test.cjs tests/lazy-load.test.cjs` — Expected: `fail 0`(묶음 · 지연 파일 시험이 새 단추를 지적하면 그 목록에 더한다)

- [ ] **Step 7: localhost 확인** — 개발 DB 에 `menuAccess="test"` · `lifePin="on"` · 시험 참여자 1명. `python -m http.server 8765` → 「개발 DB」 띠 → 🔒 권한 시험 → 카카오 확인 → [권한 요청] → SQL 로 `update app_menu_access set status='active'` → 다시 눌러 「✅ 권한이 확인됐어요」 → `delete` 후 다시 눌러 권한 없음. 끝나면 내가 띄운 서버만 끈다.

- [ ] **Step 8: 커밋** — `git add -- js/menu-access.js js/api.js app.js kakao/kakao.js kakao/index.html tests/menu-access.test.cjs` · `git commit -m "feat(앱): 권한 메뉴 — 카카오 확인 · 권한 요청 (시험 메뉴)"`. 판은 올리지 않는다(`/release` 에서).

---

### Task 5: 교회 어드민 「🔐 앱 메뉴 권한」 (church-admin 저장소)

**Files:**
- Create: `supabase/functions/church-admin/app-menus.ts`, `js/menus/system/app-menus.js`
- Modify: `supabase/functions/church-admin/authz.ts`, `index.ts`, `js/menus/registry.js`, `tests/server.dev.test.mjs`

**Interfaces — Produces:** `appMenuList → {menus:[{key,label,rows:[{id,name,who,status,at}]}]}` · `appMenuDecide{id, decision:'active'|'rejected'}` · `appMenuRemove{id}` — 모두 `super`. 응답에 `user_id`·`kakao_key` 없음.

- [ ] **Step 1: 권한표와 PROBE** — `authz.ts` `ACTION_ROLES` 의 `lifeResetDo` 아래:
```ts
  // 암송앱 메뉴 권한(2026-12-29) — 누가 어떤 앱 메뉴를 쓰나. 총괄만.
  appMenuList: "super",
  appMenuDecide: "super",
  appMenuRemove: "super",
```
`tests/server.dev.test.mjs` `PROBE` 의 `lifeResetDo` 아래:
```js
  appMenuList: {},
  appMenuDecide: { id: 0, decision: "active" },                    // 없는 줄 → not-found
  appMenuRemove: { id: 0 },                                        // 없는 줄 → not-found
```

- [ ] **Step 2: `app-menus.ts`**
```ts
// 암송앱 메뉴 권한(2026-12-29) — 표는 성경암송 supabase/app_menu_access.sql 의 것.
// ⚠️ 응답에 user_id · kakao_key 를 싣지 않는다.
const COLS = "id,menu_key,user_id,status,requested_at";
export function makeAppMenus({ db, audit }: { db: any; audit: (ctx: any, a: string, t: string, d?: Record<string, unknown>) => Promise<void> }) {
  async function list() {
    const m = await db.from("app_menus").select("key,label,sort").order("sort");
    if (m.error) throw m.error;
    const a = await db.from("app_menu_access").select(COLS).order("requested_at").limit(500);
    if (a.error) throw a.error;
    const rows = (a.data ?? []) as any[];
    const who = new Map<string, any>();
    const ids = [...new Set(rows.map((r) => r.user_id))];
    for (let i = 0; i < ids.length; i += 50) {
      const u = await db.from("users").select("id,name,gu,mok,bu,grade,type").in("id", ids.slice(i, i + 50));
      if (u.error) throw u.error;
      for (const x of (u.data ?? []) as any[]) who.set(x.id, x);
    }
    const out = (r: any) => {
      const x = who.get(r.user_id);
      return {
        id: r.id, status: r.status, at: r.requested_at, name: x ? x.name : "(알 수 없음)",
        who: !x ? "" : x.type === "교구" ? [x.gu, x.mok].filter(Boolean).join("-") : [x.bu, x.grade].filter(Boolean).join(" "),
      };
    };
    return { ok: true, menus: ((m.data ?? []) as any[]).map((x) => ({ key: x.key, label: x.label, rows: rows.filter((r) => r.menu_key === x.key).map(out) })) };
  }
  async function decide(ctx: any, b: any) {
    const id = Number(b.id), decision = String(b.decision);
    if (!Number.isInteger(id) || !["active", "rejected"].includes(decision)) return { ok: false, error: "bad-args" };
    const r = await db.from("app_menu_access").update({ status: decision, decided_at: new Date().toISOString(), decided_by: ctx.member?.id ?? null }).eq("id", id).select("menu_key");
    if (r.error) throw r.error;
    if (!r.data?.length) return { ok: false, error: "not-found" };
    await audit(ctx, decision === "active" ? "appmenu.approve" : "appmenu.reject", String(id), { menu: r.data[0].menu_key });
    return { ok: true };
  }
  async function remove(ctx: any, b: any) {
    const id = Number(b.id);
    if (!Number.isInteger(id)) return { ok: false, error: "bad-args" };
    const r = await db.from("app_menu_access").delete().eq("id", id).select("menu_key");
    if (r.error) throw r.error;
    if (!r.data?.length) return { ok: false, error: "not-found" };
    await audit(ctx, "appmenu.remove", String(id), { menu: r.data[0].menu_key });
    return { ok: true };
  }
  return { list, decide, remove };
}
```
`index.ts`: `import { makeAppMenus } from "./app-menus.ts";` · `const historyApi = …` 아래 `const appMenus = makeAppMenus({ db, audit });` · `switch` 에
```ts
      case "appMenuList":      return json(await appMenus.list());
      case "appMenuDecide":    return json(await appMenus.decide(ctx, b));
      case "appMenuRemove":    return json(await appMenus.remove(ctx, b));
```

- [ ] **Step 3: `js/menus/system/app-menus.js`**
```js
// 🔐 앱 메뉴 권한 — 성경암송 앱의 🔒 메뉴를 누가 쓰나. 총괄만.
import { esc, kstTime, toast, dialog, busy, errorText } from "../../core/ui.js";

const TITLE = `<h2 class="page-title">🔐 앱 메뉴 권한</h2>`;
const LABEL = { pending: "요청", active: "사용 중", rejected: "거절" };
const btn = (act, text, primary) => `<button type="button" class="btn${primary ? " primary" : ""}" data-act="${act}">${text}</button>`;

function card(r) {
  const acts = r.status === "pending" ? btn("active", "승인", true) + btn("rejected", "거절") : btn("remove", r.status === "active" ? "빼기" : "줄 지우기");
  return `<div class="card" data-id="${r.id}">
    <div><b>${esc(r.name)}</b> <span class="muted">${esc(r.who)}</span> · ${LABEL[r.status] || ""}</div>
    <div class="muted">요청 ${esc(kstTime(r.at))}</div>
    <div class="acts">${acts}</div></div>`;
}

export async function render(el, { call }) {
  el.innerHTML = TITLE + `<p class="empty">불러오는 중…</p>`;
  const r = await call("appMenuList");
  if (!r.ok) { el.innerHTML = TITLE + `<p class="empty">${esc(errorText(r))}</p>`; return; }
  const order = { pending: 0, active: 1, rejected: 2 };
  el.innerHTML = TITLE
    + `<p class="muted">⚠️ 이름은 앱 계정의 것이에요. <b>본인이 요청했는지 직접 확인하고</b> 승인해 주세요.</p>`
    + r.menus.map((m) => `<h3>🔒 ${esc(m.label)}</h3>`
      + (m.rows.length ? m.rows.sort((a, b) => order[a.status] - order[b.status]).map(card).join("") : `<p class="empty">아직 요청이 없어요.</p>`)).join("");
  el.querySelectorAll("[data-act]").forEach((b) => b.addEventListener("click", async () => {
    const wrap = b.closest(".card"), id = Number(wrap.dataset.id), name = wrap.querySelector("b").textContent, act = b.dataset.act;
    const ok = await dialog({
      title: act === "active" ? "승인할까요?" : act === "rejected" ? "거절할까요?" : "뺄까요?",
      text: act === "active" ? `${name} 본인이 요청한 것을 확인하셨나요?` : `${name}`,
      ok: "네", cancel: "그만두기",
    });
    if (!ok) return;
    await busy(el, async () => {
      const d = act === "remove" ? await call("appMenuRemove", { id }) : await call("appMenuDecide", { id, decision: act });
      if (!d.ok) return toast(errorText(d));
      toast("처리했어요.");
      await render(el, { call });
    });
  }));
}
```
`js/menus/registry.js` — `life-reset` 줄 아래:
```js
  { id: "app-menus", group: "시스템", icon: "🔐", label: "앱 메뉴 권한", desc: "성경암송 앱의 🔒 메뉴를 쓸 분 승인·빼기",
    role: "super", load: () => import("./system/app-menus.js") },
```

- [ ] **Step 4: 시험** — Run: `node --test tests/authz.test.mjs tests/registry.test.mjs` — Expected: `fail 0`

- [ ] **Step 5: 커밋 → 개발 배포 → localhost 확인**

```bash
git add -- supabase/functions/church-admin/app-menus.ts supabase/functions/church-admin/authz.ts supabase/functions/church-admin/index.ts js/menus/system/app-menus.js js/menus/registry.js tests/server.dev.test.mjs
git commit -m "feat(시스템): 앱 메뉴 권한 — 승인 · 거절 · 빼기"
python tools/deploy-fn.py church-admin --dev --allow-ahead
```
server.dev 시험은 church-admin `CLAUDE.md` 의 방법으로 돌린다. localhost 에서 Task 4 가 만든 요청을 승인 → 앱에서 통과 → 빼기 → 앱에서 막힘.

---

### Task 6: 개인정보 · 노트 · 운영 반영

**Files:** `privacy/index.html`, `app.js`(`renderPrivacyInfo`·`renderHelp`), Create `docs/notes/menu-access.md`, Modify `docs/notes/README.md` · `docs/notes/backend-api.md` · `docs/backlog.md`

- [ ] **Step 1: 안내 문구** — 스킬 파일 `.claude/skills/copy-truth/SKILL.md` 를 읽고 세 자리에 **같은 커밋**으로 더한다(심사 중이면 친구에게 먼저 묻는다):
> 정해진 분만 쓰는 메뉴(🔒)를 쓰실 때: 카카오 회원번호를 알아볼 수 없게 바꾼 값, 권한을 요청한 기록, 확인한 기기 표식(30일)을 보관합니다. 권한에서 빼 드리면 요청 기록을 지웁니다.

「빼면 지운다」는 `appMenuRemove` 가 줄을 지우는 것과 맞다. 30일 지난 `app_menu_devices` 줄이 실제로 지워지도록 `menuAuthFinish` 의 insert 앞에 한 줄을 더하고 시험한다:
```js
  await deps.db.from("app_menu_devices").delete().lt("created_at", new Date(deps.now() - MA_DEVICE_DAYS * 86400000).toISOString());
```
가짜 db 에 `lt(c, v) { where.push([c, v, 'lt']); return q; }` 를 더하고 `hit` 을 `where.every(([c, v, op2]) => (op2 === 'lt' ? r[c] < v : r[c] === v))` 로 바꾼다.

- [ ] **Step 2: 노트** — `docs/notes/menu-access.md` 에 문 · 표 · 액션 · 시크릿 · **새 권한 메뉴 더하는 법**(① `app_menus` 한 줄 ② 화면 단추 + `HA_GROUPS`·아이콘·짧은 이름 ③ 데이터 액션 첫 줄에 `maGuard(body, "<key>", MA_DEPS)` ④ 내용은 서버에서 — 앱 파일에 적으면 공개다)를 적고, `docs/notes/README.md` 표에 한 줄 · `backend-api.md` 에 액션과 표 · `backlog.md` 6장에 「새가족 메뉴 내용 정하기」.

- [ ] **Step 3:** Run: `python tools/preflight.py` — 통과. 커밋.

- [ ] **Step 4: 운영(친구가 시킨 뒤에만 · 이 차례)**
  1. `/sql-migrate` — `app_menu_access.sql` → `member_merge.sql` → church-admin `check-authenticated-exposure.sql` 0행.
  2. 운영 시크릿 `MENU_ACCESS_SECRET`(친구가 짚어 시킨 뒤 · 값은 `.env` `_PROD`).
  3. `/fn-deploy` — api · church-admin. `app_config.menuAccess` 줄이 없으니 닫힌 채다.
  4. `/release` — 암송앱 · church-admin 푸시.
  5. `menuAccess="test"` → 친구 폰에서 한 바퀴(요청 → 어드민 승인 → 통과 → 빼기 → 막힘) · 확인 번호가 켜져 있는지 확인.
  6. `on` 은 첫 진짜 메뉴(새가족) 내용이 생긴 뒤 친구가 날짜를 정해 연다.
