# 새가족 환영카드 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 암송앱 「새가족 → 환영카드」에서 승인받은 분이 새가족 목록을 보고, 한 분을 골라 환영 카드를 보낸다.

**Architecture:** `api` 의 새 파일 `welcome-card.ts` 가 메뉴 권한 검사(`maGuard`)를 거쳐 교회 어드민의 `nf_*` 표를 읽는다. 화면은 지연 파일 `js/welcome-card.js` 가 목록 · 캔버스 카드 · 공유를 맡는다.

**Tech Stack:** Vanilla JS PWA · Supabase Edge Function(Deno) · Canvas · Web Share API · `node:test`

**설계:** `docs/superpowers/specs/2026-12-29-newfamily-welcome-card-design.md`

## Global Constraints

- **먼저:** `docs/superpowers/plans/2026-12-29-app-menu-access.md` 의 Task 1~5 가 끝나 있어야 한다. 실기기 관문(그 Task 1)에서 ❌ 면 이 계획도 착수하지 않는다.
- 앱으로 가는 새가족 칸은 `id · name · regDate · helper · sentOn · sentBy` 뿐. 전화 · 주소 · 생일 · 사진 · 교인ID · `user_id` · `kakao_key` 는 싣지 않는다.
- 새가족 목록을 localStorage 에 저장하지 않는다.
- 목록 = `target` · 중단 안 함 · `reg_date` 최근 92일 · 최근 것부터.
- 새 표는 RLS + `public, anon, authenticated` revoke · `TO authenticated` 금지.
- `welcome-card.ts` 는 타입 표기 · `import` 없이 쓴다(시험이 `node:vm` 에서 통째로 돌린다).
- 판 올리기 · 운영 SQL · `--prod` 배포 · push 는 친구가 `/release` · `/sql-migrate` · `/fn-deploy` 를 친 뒤에만.
- `git add -- <파일>` 로 내 파일만 · 커밋 직전 `git diff --cached`.
- 시험과 개발 DB 에는 **지어낸 이름만**.

## 파일

| 파일 | 맡는 일 |
|---|---|
| `supabase/newfamily_welcome.sql` | 보낸 기록 표 · 메뉴 한 줄 |
| `supabase/functions/api/welcome-card.ts` | 목록 · 보낸 기록 |
| `supabase/functions/api/menu-access.ts` · `index.ts` | `maGuard` 가 `who` 를 함께 돌려줌 · 액션 이음 |
| `js/welcome-card.js` · `js/api.js` · `app.js` | 화면 |
| `tests/welcome-card.test.cjs` | 서버 규칙 · 화면 순수 함수 |

---

### Task 1: 보낸 기록 표와 메뉴 줄

**Files:** Create `supabase/newfamily_welcome.sql`

**Interfaces — Produces:** `nf_welcome_sends(id, person_id uuid, sender_name text, sent_at timestamptz)` · `app_menus.key='welcome'`

- [ ] **Step 1: SQL 을 쓴다** (`.claude/skills/new-table/SKILL.md` 를 먼저 읽는다)

```sql
-- 새가족 환영카드(2026-12-29) — 보낸 기록 · 권한 메뉴 한 줄
--   설계 docs/superpowers/specs/2026-12-29-newfamily-welcome-card-design.md
-- ■ 먼저 있어야 하는 것: church-admin 016_newfamily.sql(nf_people) · app_menu_access.sql(app_menus)
-- ■ 여러 번 돌려도 안전. 되돌리기: delete from app_menus where key='welcome'; drop table public.nf_welcome_sends;
begin;
set local lock_timeout = '5s';
create table if not exists public.nf_welcome_sends (
  id          bigint generated always as identity primary key,
  person_id   uuid not null references public.nf_people(id) on delete cascade,
  sender_name text not null,   -- users 를 가리키지 않는다(계정 합치기와 엮이지 않게)
  sent_at     timestamptz not null default now()
);
create index if not exists nf_welcome_sends_person_idx on public.nf_welcome_sends (person_id, sent_at desc);
alter table public.nf_welcome_sends enable row level security;
revoke all on public.nf_welcome_sends from public, anon, authenticated;
grant all on public.nf_welcome_sends to service_role;
insert into public.app_menus(key, label, sort, test_only) values ('welcome', '환영카드', 10, false)
on conflict (key) do nothing;
commit;
select key, label, test_only from public.app_menus order by sort, key;
```

- [ ] **Step 2: 개발 DB 에 넣는다** — `.claude/skills/sql-migrate/SKILL.md` 0~⑥. Expected: `welcome | 환영카드 | f` 줄이 보인다.
- [ ] **Step 3: 확인** — 공개 키로 개발 `GET /rest/v1/nf_welcome_sends?select=*&limit=1` → 권한 거절.
- [ ] **Step 4: 커밋** — `git add -- supabase/newfamily_welcome.sql` · `git commit -m "feat(sql): 환영카드 보낸 기록 · 메뉴 줄"`

---

### Task 2: 서버 `welcome-card.ts`

**Files:** Create `supabase/functions/api/welcome-card.ts`, `tests/welcome-card.test.cjs` · Modify `supabase/functions/api/menu-access.ts`, `supabase/functions/api/index.ts`, `tools/preflight.py`

**Interfaces:**
- Consumes: `maGuard(body, key, MA_DEPS)`
- Produces:
  - `maGuard` 통과 값 `{ ok: true, who: <kakao_key> }`(서버 안에서만 · 응답에 싣지 않는다)
  - `wcAction(name, body, deps)` · `deps = { db, guard(body), now() }`
  - `welcomeList{user_id,menu_device}` → `{ ok, people: [{id,name,regDate,helper,sentOn,sentBy}] }` (`sentOn` = `'YYYY-MM-DD'` KST 또는 `''`)
  - `welcomeSent{user_id,menu_device,person_id}` → `{ ok, sentOn, sentBy }`

- [ ] **Step 1: 실패하는 시험** — `tests/welcome-card.test.cjs`

```js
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
    const q = {
      select() { return q; }, order() { return q; },
      eq(c, v) { where.push((r) => r[c] === v); return q; },
      is(c, v) { where.push((r) => (r[c] ?? null) === v); return q; },
      gte(c, v) { where.push((r) => r[c] >= v); return q; },
      in(c, v) { where.push((r) => v.includes(r[c])); return q; },
      insert(r) { rows.push(Object.assign({ id: rows.length + 1 }, r)); return Promise.resolve({ error: null }); },
      maybeSingle() { return Promise.resolve({ data: hit()[0] || null, error: null }); },
      then(res) { res({ data: hit(), error: null }); },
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

test('목록 — 수료 대상 · 최근 92일 · 최근 것부터 · 정한 칸만', async () => {
  const d = await F.wcAction('welcomeList', {}, mk().deps);
  assert.deepEqual(J(d.people), [
    { id: P2, name: '나새로', regDate: '2026-12-27', helper: '마섬김', sentOn: '', sentBy: '' },
    { id: P1, name: '가새로', regDate: '2026-12-06', helper: '', sentOn: '', sentBy: '' },
  ]);
});

test('보냄 — 이름은 서버가 정하고, 목록에 가장 최근 것이 보인다', async () => {
  const s = mk();
  const r = await F.wcAction('welcomeSent', { person_id: P2, sender_name: '거짓이름' }, s.deps);
  assert.deepEqual(J(r), { ok: true, sentOn: '2026-12-29', sentBy: '바보냄' });
  const d = await F.wcAction('welcomeList', {}, s.deps);
  assert.equal(d.people[0].sentBy, '바보냄');
  assert.ok(!JSON.stringify([r, d]).match(/KK|u1|010-/));
});

test('보냄 — 목록에 없는 분은 받지 않는다', async () => {
  const s = mk();
  for (const id of [P3, P4, 'x', undefined]) {
    assert.equal((await F.wcAction('welcomeSent', { person_id: id }, s.deps)).error, 'bad-op');
  }
});
```

- [ ] **Step 2: 실패 확인** — `node --test tests/welcome-card.test.cjs` → FAIL(`ENOENT … welcome-card.ts`)

- [ ] **Step 3: 구현** — `supabase/functions/api/welcome-card.ts`

```ts
// 새가족 환영카드(2026-12-29) — 설계 docs/superpowers/specs/2026-12-29-newfamily-welcome-card-design.md
// ⚠️ 타입 표기 · import 를 넣지 않는다(시험이 node:vm 에서 통째로 돌린다).
// ⚠️ 새가족의 전화 · 주소 · 생일 · 사진은 읽지도 않는다. 응답은 아래 여섯 칸뿐.
export const WC_DAYS = 92;
const WC_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const wcKstDay = (ms) => new Date(ms + 9 * 3600000).toISOString().slice(0, 10);

async function wcRows(q) {
  const r = await q;
  if (r.error) throw r.error;
  return r.data || [];
}
async function wcInChunks(ids, fn) {
  const out = [];
  for (let i = 0; i < ids.length; i += 200) out.push(...(await wcRows(fn(ids.slice(i, i + 200)))));
  return out;
}
// 목록에 드는 분들(화면과 「보냄」이 같은 잣대를 쓴다)
async function wcPeople(deps) {
  const since = wcKstDay(deps.now() - WC_DAYS * 86400000);
  const cards = await wcRows(deps.db.from("nf_cards").select("id,reg_date").gte("reg_date", since));
  const regOf = new Map(cards.map((c) => [c.id, c.reg_date]));
  const people = await wcInChunks([...regOf.keys()], (part) =>
    deps.db.from("nf_people").select("id,name,card_id,helper_id").eq("target", true).is("stopped_at", null).in("card_id", part));
  return people.map((p) => ({ id: p.id, name: p.name, regDate: regOf.get(p.card_id), helperId: p.helper_id }))
    .sort((a, b) => (a.regDate < b.regDate ? 1 : a.regDate > b.regDate ? -1 : a.name.localeCompare(b.name, "ko")));
}

async function welcomeList(b, deps) {
  const people = await wcPeople(deps);
  const helpers = await wcInChunks([...new Set(people.map((p) => p.helperId).filter(Boolean))], (part) =>
    deps.db.from("nf_helpers").select("id,name").in("id", part));
  const helperOf = new Map(helpers.map((h) => [h.id, h.name]));
  const sends = await wcInChunks(people.map((p) => p.id), (part) =>
    deps.db.from("nf_welcome_sends").select("person_id,sender_name,sent_at").in("person_id", part));
  const last = new Map();
  for (const s of sends) if (!last.has(s.person_id) || last.get(s.person_id).sent_at < s.sent_at) last.set(s.person_id, s);
  return { ok: true, people: people.map((p) => {
    const s = last.get(p.id);
    return { id: p.id, name: p.name, regDate: p.regDate, helper: helperOf.get(p.helperId) || "",
      sentOn: s ? wcKstDay(Date.parse(s.sent_at)) : "", sentBy: s ? s.sender_name : "" };
  }) };
}

async function welcomeSent(b, deps, who) {
  const id = typeof b.person_id === "string" && WC_UUID.test(b.person_id) ? b.person_id : "";
  if (!id || !(await wcPeople(deps)).some((p) => p.id === id)) return { ok: false, error: "bad-op" };
  const acc = await deps.db.from("app_menu_access").select("user_id").eq("menu_key", "welcome").eq("kakao_key", who).maybeSingle();
  if (acc.error || !acc.data) return { ok: false, error: "db" };
  const u = await deps.db.from("users").select("name").eq("id", acc.data.user_id).maybeSingle();
  if (u.error || !u.data) return { ok: false, error: "db" };
  const now = deps.now();
  const ins = await deps.db.from("nf_welcome_sends").insert({ person_id: id, sender_name: u.data.name, sent_at: new Date(now).toISOString() });
  if (ins.error) return { ok: false, error: "db" };
  return { ok: true, sentOn: wcKstDay(now), sentBy: u.data.name };
}

const WC_HANDLERS = { welcomeList, welcomeSent };
export async function wcAction(name, b, deps) {
  const fn = Object.prototype.hasOwnProperty.call(WC_HANDLERS, name) ? WC_HANDLERS[name] : null;
  if (!fn) return { ok: false, error: "bad-op" };
  try {
    const body = b && typeof b === "object" ? b : {};
    const g = await deps.guard(body);
    if (!g.ok) return { ok: false, error: g.error };
    return await fn(body, deps, g.who);
  } catch (_) { return { ok: false, error: "db" }; }
}
```

- [ ] **Step 4: `menu-access.ts` 의 `maGuard` 마지막 줄을 바꾼다**

```ts
  // who 는 서버 안에서만 쓴다(응답에 싣지 않는다)
  return (await maStatus(deps, key, who)) === "active" ? { ok: true, who } : { ok: false, error: "denied" };
```

- [ ] **Step 5: `index.ts` 에 잇는다**

```ts
import { wcAction } from "./welcome-card.ts";   // 새가족 환영카드(2026-12-29 · 권한 메뉴 welcome)
```
import 줄의 `maAction` 옆에 `maGuard` 를 더하고, `MA_DEPS` 아래에:
```ts
const WC_DEPS = { db, now: () => Date.now(), guard: (b: any) => maGuard(b, "welcome", MA_DEPS) };
```
`switch` 에:
```ts
      case "welcomeList": case "welcomeSent":
        return json(await wcAction(body.action, body, WC_DEPS));
```
`tools/preflight.py` 의 `PURE_TESTS` 끝에 `PURE_TESTS += ["tests/welcome-card.test.cjs"]   # 새가족 환영카드(2026-12-29)`

- [ ] **Step 6: 통과 확인** — `node --test tests/welcome-card.test.cjs tests/menu-access.test.cjs` → `fail 0` · `python tools/preflight.py` → 통과
- [ ] **Step 7: 커밋 → 개발 배포**

```bash
git add -- supabase/functions/api/welcome-card.ts supabase/functions/api/menu-access.ts supabase/functions/api/index.ts tests/welcome-card.test.cjs tools/preflight.py
git commit -m "feat(api): 새가족 환영카드 — 목록 · 보낸 기록"
python tools/deploy-fn.py api --dev --allow-ahead
```

---

### Task 3: 화면

**Files:** Create `js/welcome-card.js` · Modify `js/api.js`, `app.js`, `tests/welcome-card.test.cjs`

**Interfaces:**
- Consumes: `openMenuGate(key, onOk)` · `menuDevice()` · `menuListCached()` · `api.welcomeList/welcomeSent`
- Produces: `openWelcome()` · `renderWelcomeList()` · 순수 함수 `wcNextSunday(ymd)` · `wcDayLabel(ymd)`

- [ ] **Step 1: 실패하는 시험** — `tests/welcome-card.test.cjs` 끝에

```js
test('화면 — 다음 주일 · 날짜 말', () => {
  const ctx = vm.createContext({ Date });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'welcome-card.js'), 'utf8'), ctx);
  assert.equal(ctx.wcNextSunday('2026-12-29'), '2027-01-03');
  assert.equal(ctx.wcNextSunday('2027-01-03'), '2027-01-10');
  assert.equal(ctx.wcDayLabel('2027-01-03'), '1월 3일 주일');
  assert.equal(ctx.wcDayLabel('2027-01-06'), '1월 6일 (수)');
});
```
`node --test tests/welcome-card.test.cjs` → 이 시험만 FAIL

- [ ] **Step 2: `js/api.js`** — 메뉴 권한 줄 아래에

```js
  // 🌱 새가족 환영카드(2026-12-29 · 권한 메뉴 welcome)
  welcomeList: (user_id, menu_device) => supaCall("welcomeList", { user_id, menu_device }),
  welcomeSent: (user_id, menu_device, person_id) => supaCall("welcomeSent", { user_id, menu_device, person_id }),
```

- [ ] **Step 3: `js/welcome-card.js`**

`.claude/rules/style.md` 를 먼저 읽고 색·글자 크기를 그 규칙에 맞춘다. 화면 틀(머리말 · 뒤로 가기)은 `js/duty.js` 의 `dutyShell` 과 같은 꼴로 만든다.

```js
// 🌱 새가족 환영카드(2026-12-29 · 설계 docs/superpowers/specs/2026-12-29-newfamily-welcome-card-design.md) — 지연 파일.
//   ⚠️ 새가족 목록은 기기에 저장하지 않는다(메모리에만).
var wcState = { people: [], blob: null, seq: 0 };
var WC_SERIF = '"Nanum Myeongjo", serif', WC_SANS = '"Noto Sans KR", sans-serif';

function wcNextSunday(ymd) {
  var d = new Date(ymd + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + (7 - d.getUTCDay() || 7));
  return d.toISOString().slice(0, 10);
}
function wcDayLabel(ymd) {
  var d = new Date(ymd + 'T00:00:00Z'), w = d.getUTCDay();
  var base = (d.getUTCMonth() + 1) + '월 ' + d.getUTCDate() + '일';
  return base + (w === 0 ? ' 주일' : ' (' + '일월화수목금토'[w] + ')');
}
function wcToday() { return new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10); }
function wcEsc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

function wcShell(title, back, body) {
  var app = document.getElementById('app');
  app.innerHTML = '<div class="wc-wrap"><button type="button" class="summary-help" id="wc-back">← 뒤로</button>' +
    '<h2>' + wcEsc(title) + '</h2>' + body + '</div>';
  document.getElementById('wc-back').addEventListener('click', back);
  window.scrollTo(0, 0);
}
function openWelcome() { return openMenuGate('welcome', renderWelcomeList); }

function renderWelcomeList() {
  var u = loadUser(); if (!u) return renderEntryScreen();
  var my = ++wcState.seq;
  wcShell('새가족 환영카드', renderSummary, '<p>불러오는 중이에요…</p>');
  api.welcomeList(u.user_id, menuDevice()).then(function (d) {
    if (my !== wcState.seq || !document.querySelector('.wc-wrap')) return;
    wcState.people = d.people || [];
    var rows = wcState.people.map(function (p, i) {
      return '<button type="button" class="summary-help wc-row" data-i="' + i + '"><b>' + wcEsc(p.name) + '</b> · ' + wcDayLabel(p.regDate) + ' 등록' +
        '<br><small>섬김이 ' + wcEsc(p.helper || '아직 없음') + (p.sentOn ? ' · ' + wcDayLabel(p.sentOn) + ' 보냄(' + wcEsc(p.sentBy) + ')' : '') + '</small></button>';
    }).join('');
    wcShell('새가족 환영카드', renderSummary, rows || '<p>최근 석 달 안에 등록한 새가족이 없어요.</p>');
    document.querySelectorAll('.wc-row').forEach(function (b) {
      b.addEventListener('click', function () { renderWelcomeCard(wcState.people[Number(b.dataset.i)]); });
    });
  }, function () {
    if (my !== wcState.seq || !document.querySelector('.wc-wrap')) return;
    wcShell('새가족 환영카드', renderSummary, '<p>지금은 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.</p>');
  });
}

function wcImg(src) {
  return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = src; });
}
// B 시안(수채 잎사귀와 아치) · 1080×1350
function wcDraw(cv, v) {
  var want = ['44px ' + WC_SERIF, '800 92px ' + WC_SERIF, '33px ' + WC_SANS];
  var fonts = document.fonts && document.fonts.load
    ? Promise.all(want.map(function (f) { return document.fonts.load(f, Object.values(v).join('') + '님어서오세요함께할섬김이만나는곳').catch(function () {}); }))
    : Promise.resolve();
  return Promise.all([wcImg('img/logo-gocheok.png'), wcImg('img/frame/leaf2.webp'), wcImg('img/frame/leaf3.webp'), fonts]).then(function (r) {
    cv.width = 1080; cv.height = 1350;
    var c = cv.getContext('2d');
    c.fillStyle = '#eef0e8'; c.fillRect(0, 0, 1080, 1350);
    c.beginPath(); c.moveTo(110, 500); c.arc(540, 500, 430, Math.PI, 0);
    c.lineTo(970, 1252); c.arcTo(970, 1280, 942, 1280, 28); c.lineTo(138, 1280); c.arcTo(110, 1280, 110, 1252, 28); c.closePath();
    c.fillStyle = '#fffdf8'; c.fill(); c.strokeStyle = '#c9cfbd'; c.lineWidth = 2; c.stroke();
    var lw = r[0].width * 150 / r[0].height;
    c.drawImage(r[0], 540 - lw / 2, 170, lw, 150);
    c.textAlign = 'center';
    function text(s, y, font, color) {
      var size = Number(font.match(/(\d+)px/)[1]);
      c.font = font;
      while (size > 20 && c.measureText(s).width > 780) { size -= 2; c.font = font.replace(/\d+px/, size + 'px'); }
      c.fillStyle = color; c.fillText(s, 540, y);
    }
    text(v.name + ' 님', 418, '44px ' + WC_SERIF, '#2f3b30');
    text('어서 오세요', 532, '800 92px ' + WC_SERIF, '#3f5a3c');
    text('고척교회 가족이 되신 것을', 624, '33px ' + WC_SANS, '#2f3b30');
    text('마음 다해 환영합니다.', 682, '33px ' + WC_SANS, '#2f3b30');
    c.fillStyle = '#b9a46a'; c.fillRect(500, 742, 80, 3);
    text('함께할 섬김이', 830, '30px ' + WC_SANS, '#6b7563');
    text(v.helper, 900, '800 54px ' + WC_SERIF, '#2f3b30');
    text('만나는 곳', 986, '30px ' + WC_SANS, '#6b7563');
    text(v.place, 1056, '800 54px ' + WC_SERIF, '#2f3b30');
    text(v.day + (v.time ? ' · ' + v.time : ''), 1130, '34px ' + WC_SANS, '#2f3b30');
    text('“너희도 서로 받으라” · 로마서 15장 7절', 1224, '27px ' + WC_SERIF, '#7c8572');
    [[r[1], -35], [r[2], -1]].forEach(function (l, i) {
      var w = l[0].width * 430 / l[0].height;
      if (i === 0) { c.drawImage(l[0], l[1], 950, w, 430); return; }
      c.save(); c.translate(1115, 950); c.scale(-1, 1); c.drawImage(l[0], 0, 0, w, 430); c.restore();
    });
    return new Promise(function (ok, no) { cv.toBlob(function (b) { if (b) ok(b); else no(new Error('blob')); }, 'image/png'); });
  });
}

function renderWelcomeCard(p) {
  if (!p.helper) { appAlert('교회 어드민에서 섬김이를 먼저 배정해 주세요.'); return; }
  var day = wcNextSunday(wcToday());
  function field(id, label, value, type) {
    return '<label class="wc-field">' + label + '<input id="' + id + '" type="' + (type || 'text') + '" value="' + wcEsc(value) + '" maxlength="30"></label>';
  }
  wcShell(p.name + ' 님께 보내기', renderWelcomeList,
    field('wc-helper', '섬김이(직분을 붙일 수 있어요)', p.helper) + field('wc-place', '만나는 곳', '4층 새가족실') +
    field('wc-day', '만나는 날', day, 'date') + field('wc-time', '때', '2부 예배를 마친 뒤') +
    '<canvas id="wc-cv" style="width:100%;height:auto"></canvas>' +
    '<button type="button" class="summary-help" id="wc-share" disabled>카톡·문자로 보내기</button>' +
    '<button type="button" class="summary-help" id="wc-save" disabled>그림 저장</button>' +
    '<button type="button" class="summary-help" id="wc-done">보냈어요</button>');
  var el = function (id) { return document.getElementById(id); };
  var file = null, timer = 0, gen = 0;
  // ⚠️ 아이폰은 누른 손길 안에서만 공유 창이 열린다 — 그림은 미리 만들어 둔다.
  function redraw() {
    var my = ++gen; file = null; el('wc-share').disabled = true; el('wc-save').disabled = true;
    var cv = document.createElement('canvas');
    wcDraw(cv, { name: p.name, helper: el('wc-helper').value.trim() || p.helper, place: el('wc-place').value.trim() || '4층 새가족실',
      day: wcDayLabel(el('wc-day').value || day), time: el('wc-time').value.trim() }).then(function (blob) {
      if (my !== gen || !el('wc-cv')) return;
      var view = el('wc-cv'); view.width = 1080; view.height = 1350; view.getContext('2d').drawImage(cv, 0, 0);
      wcState.blob = blob; el('wc-save').disabled = false;
      try { file = new File([blob], '환영카드.png', { type: 'image/png' }); } catch (e) {}
      var can = false; try { can = !!(file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })); } catch (e) {}
      el('wc-share').hidden = !can; el('wc-share').disabled = !can;
    }, function () { if (my === gen) appAlert('카드를 만들지 못했어요. 잠시 뒤 다시 해 주세요.'); });
  }
  ['wc-helper', 'wc-place', 'wc-day', 'wc-time'].forEach(function (id) {
    el(id).addEventListener('input', function () { file = null; el('wc-share').disabled = true; clearTimeout(timer); timer = setTimeout(redraw, 400); });
  });
  function mark() {
    var u = loadUser();
    return api.welcomeSent(u.user_id, menuDevice(), p.id).then(function (d) {
      p.sentOn = d.sentOn; p.sentBy = d.sentBy; appAlert('보냄으로 적어 두었어요.');
    }, function () { appAlert('보낸 표시를 남기지 못했어요. 잠시 뒤 「보냈어요」를 눌러 주세요.'); });
  }
  el('wc-share').addEventListener('click', function () {
    if (!file) return;
    navigator.share({ files: [file] }).then(mark, function (e) { if (!e || e.name !== 'AbortError') appAlert('공유 창을 열지 못했어요. 「그림 저장」으로 보내 주세요.'); });
  });
  el('wc-save').addEventListener('click', function () {
    var a = document.createElement('a'); a.href = URL.createObjectURL(wcState.blob); a.download = '환영카드.png';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
  });
  el('wc-done').addEventListener('click', mark);
  redraw();
}
```

- [ ] **Step 4: `app.js`** (자리는 `open-menu-test` 를 grep 해 찾는다 — 메뉴 권한 계획이 같은 자리에 넣었다)

1. `LAZY_JS`: `welcome: { src: "js/welcome-card.js", fn: "openWelcome" },`
2. 첫 화면 단추(`open-menu-test` 줄 아래) — 모두에게 🔒 로 보인다:
```js
    ${menuListCached().includes("welcome") ? '<button class="summary-help" id="open-welcome">🔒 환영카드</button>' : ""}
```
3. `HA_GROUPS` 「교회 생활」 줄 **아래**에 새 묶음: `{ title: "새가족", ids: ["open-welcome"] },`
4. `HA_ICON` 배정 표에 `"open-welcome": "list",` · `HA_SHORT` 에 `"open-welcome": "환영카드",`
5. 누름 처리(`open-menu-test` 처리 아래):
```js
  { const b = document.getElementById("open-welcome"); if (b) b.addEventListener("click", () => {
      Promise.all([loadLazyJs("menuAccess"), loadLazyJs("welcome")]).then(() => openWelcome())
        .catch(() => appAlert("화면을 아직 못 불러왔어요. 잠시 뒤 다시 눌러 주세요."));
    }); }
```

- [ ] **Step 5: 시험** — `node --test tests/welcome-card.test.cjs tests/home-groups.test.cjs tests/home-grid.test.cjs tests/lazy-load.test.cjs` → `fail 0`(묶음 · 지연 파일 시험이 새 것을 지적하면 그 시험의 목록에 더한다)
- [ ] **Step 6: localhost 확인**(스킬 `screen-check`) — 개발 DB 에 `menuAccess="test"` · 시험 참여자 1명 · 교회 어드민 개발에서 지어낸 새가족 카드 1장과 섬김이 배정. 확인: 🔒 환영카드 → 카카오 확인 → 요청 → 승인 → 목록 → 카드 → 칸 고치면 다시 그려짐 → 「보냈어요」 → 목록에 보낸 날·이름 → 승인 빼면 막힘. 끝나면 지어낸 카드를 지우고 내가 띄운 서버만 끈다.
- [ ] **Step 7: 커밋** — `git add -- js/welcome-card.js js/api.js app.js tests/welcome-card.test.cjs` · `git commit -m "feat(앱): 새가족 환영카드 — 목록 · 카드 · 보내기"`

---

### Task 4: 개인정보 · 노트 · 운영 반영

**Files:** Modify `privacy/index.html`, `app.js`(`renderPrivacyInfo` · `renderHelp`), `docs/notes/` (새 `newfamily-welcome.md` · 색인 `README.md`), church-admin `privacy.html` · `docs/notes/newfamily.md` · `supabase/sql/016_newfamily.sql`(머리말 주석)

- [ ] **Step 1: 문구** — 스킬 `copy-truth` 를 먼저 읽는다. 세 자리에 같은 뜻으로:
  > 새가족 환영카드를 맡은 분(교회가 승인한 분)은 새가족의 이름 · 등록한 날 · 담당 섬김이를 볼 수 있습니다. 카드를 보내면 받는 분의 이름이 든 그림이 카카오톡이나 문자로 전달되며, 보낸 날과 보낸 분의 이름을 남깁니다.

  교회 어드민 `privacy.html` 새가족 항목에도 같은 문장을 더한다. 스토어 심사 중이면 방침 문장을 더하지 않고 친구에게 알린다.
- [ ] **Step 2: 사실 고치기** — 016 머리말의 「성도님 앱은 이 표를 읽지 않는다」를 「성도님 앱은 `api/welcome-card.ts` 가 이름 · 카드 쓴 날 · 섬김이 이름만 읽는다(권한 메뉴)」로. 새가족 노트의 「성도님 앱에는 아무것도 없다」도 같게.
- [ ] **Step 3: 노트** — `docs/notes/newfamily-welcome.md` 에 설계 링크 · 보내는 칸 · `nf_welcome_sends` · 「nf 표 칸 이름을 바꾸면 `welcome-card.ts` 도」를 적고 색인에 한 줄.
- [ ] **Step 4: 시험** — `python tools/preflight.py` → 통과
- [ ] **Step 5: 커밋**(두 저장소 각각)
- [ ] **Step 6: 운영(친구가 /이름 을 친 뒤)** — `/sql-migrate`(`newfamily_welcome.sql`) → `/fn-deploy`(`api`) → `/release` → `menuAccess="test"` 로 실기기(안드로이드 · 아이폰 공유 창) → 교회 어드민 「🔐 앱 메뉴 권한」에서 새가족팀 승인 → `on`.
