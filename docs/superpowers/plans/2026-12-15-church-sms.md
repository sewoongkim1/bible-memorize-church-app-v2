# 교회 어드민 「✉️ 문자 보내기」 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 담당자가 교회 어드민에서 교인명부 조건이나 붙여넣은 명단에게 안내 문자를 보내고 결과를 남긴다.

**Architecture:** `church-admin` Edge Function 에 규칙(순수)·업체 호출·DB 세 파일을 더하고, 화면은 `js/menus/sms/`. 전화번호는 서버에서만 다룬다. 업체는 솔라피, 개발은 가짜 보내기.

**Tech Stack:** Deno Edge Function(TypeScript) · Supabase Postgres · Vanilla JS · `node --test`

설계: `docs/superpowers/specs/2026-12-15-church-sms-design.md` (성경암송 저장소). 코드는 `church-admin` 저장소의 새 worktree(`.worktrees/sms`)에서.

## Global Constraints

- SMS 는 90바이트(EUC-KR 셈: 한글 2 · 영숫자 1) 이하, 넘으면 LMS, 2,000바이트 초과는 거절.
- 요금 어림: SMS 18원 · LMS 45원, 부가세 10% 더해 보여 준다.
- 한 번 500명 · 하루(KST) 1,000통 (`app_config` `smsLimit` = `{"batch":500,"day":1000}` · 없으면 이 값).
- 문 `app_config` `smsOpen`: `"test"`(「나에게」만) · `"on"` · 그 밖/없음 = 닫힘.
- 받는 분 번호는 90일 뒤 지운다. 21:00~08:00(KST)은 한 번 더 묻는다.
- 새 역할 `sms`(「문자」). 화면에 나가는 칸은 이름·구분·소속·직분, 번호는 뒤 네 자리만.
- 응답·`admin_audit` detail 에 전화번호·이름·본문을 싣지 않는다.
- `SB_REGION` 이 `ap-northeast-2` 가 아니면 진짜 보내기를 하지 않는다. 화면은 문자 액션에 `x-region: ap-northeast-2`.
- 시크릿 `SOLAPI_KEY`·`SOLAPI_SECRET`·`SMS_FROM` 은 친구가 직접 넣는다. 대화·커밋에 값을 두지 않는다. 시험의 번호는 `01000000000` 꼴 꾸민 값만.
- 새 표는 RLS 켜고 anon·authenticated revoke. SQL 은 개발 먼저.

---

### Task 1: 업체 호출과 한 통 확인 (여기서 막히면 멈춘다)

**Files:**
- Create: `supabase/functions/church-admin/sms-solapi.ts`
- Test: `tests/sms-solapi.test.mjs`

**Interfaces:**
- Produces: `solapiAuth(key, secret, date, salt): Promise<string>` · `sendMany({key,secret,from,fetchFn}, messages: {to:string,text:string}[]): Promise<{ok:boolean, results:{to:string,ok:boolean,code:string}[], error?:string}>`

- [ ] **Step 0: 공식 문서 확인** — web-fetch 로 developers.solapi.com 의 인증(HMAC)과 `/messages/v4/send-many/detail` 요청·응답 꼴을 읽고, 아래 코드와 다르면 문서를 따른다.
- [ ] **Step 1: 실패하는 시험**

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { solapiAuth, sendMany } from "../supabase/functions/church-admin/sms-solapi.ts";

test("인증 머리 — HMAC-SHA256(date+salt)", async () => {
  const sig = createHmac("sha256", "s").update("2026-12-15T00:00:00Zabc").digest("hex");
  assert.equal(await solapiAuth("k", "s", "2026-12-15T00:00:00Z", "abc"),
    `HMAC-SHA256 apiKey=k, date=2026-12-15T00:00:00Z, salt=abc, signature=${sig}`);
});

test("보내기 — 실패한 번호만 ok=false · 국외 IP 는 overseas", async () => {
  const msgs = [{ to: "01000000001", text: "a" }, { to: "01000000002", text: "a" }];
  const some = await sendMany({ key: "k", secret: "s", from: "01000000000",
    fetchFn: async () => new Response(JSON.stringify({ failedMessageList: [{ to: "01000000002", statusCode: "3058" }] })) }, msgs);
  assert.deepEqual(some.results.map((r) => r.ok), [true, false]);
  const blocked = await sendMany({ key: "k", secret: "s", from: "01000000000",
    fetchFn: async () => new Response(JSON.stringify({ errorCode: "OverseasAccessBlocked" }), { status: 403 }) }, msgs);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.error, "overseas");
});
```

- [ ] **Step 2:** `node --experimental-strip-types --test tests/sms-solapi.test.mjs` → FAIL(모듈 없음)
- [ ] **Step 3: 구현**

```ts
// 솔라피 호출 — npm import 없이(Node 시험이 그대로 읽는다). 번호·본문을 로그에 찍지 않는다.
const URL_ = "https://api.solapi.com/messages/v4/send-many/detail";

export async function solapiAuth(key: string, secret: string, date: string, salt: string): Promise<string> {
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(date + salt)));
  const hex = [...sig].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `HMAC-SHA256 apiKey=${key}, date=${date}, salt=${salt}, signature=${hex}`;
}

export async function sendMany(
  cfg: { key: string; secret: string; from: string; fetchFn?: typeof fetch },
  messages: { to: string; text: string }[],
) {
  const salt = crypto.randomUUID().replace(/-/g, "");
  const auth = await solapiAuth(cfg.key, cfg.secret, new Date().toISOString(), salt);
  const all = (ok: boolean, code: string) => messages.map((m) => ({ to: m.to, ok, code }));
  let res: Response, body: any;
  try {
    res = await (cfg.fetchFn ?? fetch)(URL_, {
      method: "POST",
      headers: { Authorization: auth, "Content-Type": "application/json" },
      body: JSON.stringify({ messages: messages.map((m) => ({ to: m.to, from: cfg.from, text: m.text })) }),
    });
    body = await res.json();
  } catch {
    return { ok: false, error: "unknown", results: all(false, "unknown") };   // 보내졌는지 모른다 — 다시 보내지 않는다
  }
  if (!res.ok) {
    const error = body?.errorCode === "OverseasAccessBlocked" ? "overseas" : "vendor";
    return { ok: false, error, results: all(false, String(body?.errorCode ?? res.status)) };
  }
  const bad = new Map<string, string>((body?.failedMessageList ?? []).map((f: any) => [String(f.to), String(f.statusCode ?? "failed")]));
  return { ok: true, results: messages.map((m) => ({ to: m.to, ok: !bad.has(m.to), code: bad.get(m.to) ?? "" })) };
}
```

- [ ] **Step 4:** 시험 PASS → 커밋 `feat(sms): 솔라피 호출`
- [ ] **Step 5: 친구가 할 일 뒤 한 통 확인** — 친구가 운영에 시크릿 셋을 넣으면, 임시 함수 `sms-probe`(총괄 토큰만 · `x-region: ap-northeast-2` · 받는 번호는 `SMS_FROM` 자신 · 응답에 `SB_REGION` 과 `ok/error` 만)를 올려 한 통 보낸다. 친구가 받았는지 답한 뒤 함수를 지운다. `overseas` 면 **멈추고** 친구와 다시 정한다. (키가 아직 없으면 Task 2~5 를 먼저 하고 Task 6 전에 확인한다.)

### Task 2: 규칙(순수 함수)

**Files:**
- Create: `supabase/functions/church-admin/sms-rules.ts`
- Test: `tests/sms-rules.test.mjs`

**Interfaces:**
- Produces: `smsBytes(text): number` · `smsType(text): "SMS"|"LMS"|null` · `cleanPhone(v): string`(휴대폰 아니면 "") · `estimateWon(type, n): number` · `parseList(text): {rows:{name,gu,mok,phone}[], bad:string[]}` · `dedupe(rows): rows` · `isNight(date): boolean`

- [ ] **Step 1: 실패하는 시험**

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { smsBytes, smsType, cleanPhone, estimateWon, parseList, dedupe, isNight } from "../supabase/functions/church-admin/sms-rules.ts";

test("바이트·종류", () => {
  assert.equal(smsBytes("가a "), 4);
  assert.equal(smsType("가".repeat(45)), "SMS");
  assert.equal(smsType("가".repeat(45) + "a"), "LMS");
  assert.equal(smsType("가".repeat(1001)), null);
  assert.equal(smsType("   "), null);
});
test("번호", () => {
  assert.equal(cleanPhone("010-0000-0001"), "01000000001");
  for (const v of ["02-000-0000", "010-1234", "", null]) assert.equal(cleanPhone(v), "");
});
test("요금(부가세 포함)", () => { assert.equal(estimateWon("SMS", 100), 1980); assert.equal(estimateWon("LMS", 10), 495); });
test("붙여넣기", () => {
  const r = parseList("홍길동 믿음 99\n010-0000-0002\n\n이상한 줄");
  assert.deepEqual(r.rows, [{ name: "홍길동", gu: "믿음", mok: "99", phone: "" }, { name: "", gu: "", mok: "", phone: "01000000002" }]);
  assert.deepEqual(r.bad, ["이상한 줄"]);
});
test("같은 번호는 한 번 · 번호 없는 줄은 남긴다", () => {
  assert.equal(dedupe([{ phone: "01000000001" }, { phone: "01000000001" }, { phone: "" }, { phone: "" }]).length, 3);
});
test("밤(KST 21~08)", () => {
  assert.equal(isNight(new Date("2026-12-15T12:00:00Z")), true);   // 21:00
  assert.equal(isNight(new Date("2026-12-14T23:00:00Z")), false);  // 08:00
});
```

- [ ] **Step 2:** FAIL 확인
- [ ] **Step 3: 구현**

```ts
export type Row = { name: string; gu: string; mok: string; phone: string };
export const smsBytes = (t: string): number => { let n = 0; for (const c of t) n += c.codePointAt(0)! > 0x7f ? 2 : 1; return n; };
export function smsType(t: string): "SMS" | "LMS" | null {
  if (!t.trim()) return null;
  const n = smsBytes(t);
  return n <= 90 ? "SMS" : n <= 2000 ? "LMS" : null;
}
export function cleanPhone(v: unknown): string {
  const d = String(v ?? "").replace(/[^0-9]/g, "");
  return /^01[016789]\d{7,8}$/.test(d) ? d : "";
}
export const estimateWon = (type: "SMS" | "LMS", n: number): number => Math.round((type === "SMS" ? 18 : 45) * n * 11 / 10);
export function parseList(text: string): { rows: Row[]; bad: string[] } {
  const rows: Row[] = [], bad: string[] = [];
  for (const line of String(text).split(/\r?\n/).map((s) => s.trim()).filter(Boolean)) {
    const phone = cleanPhone(line);
    if (phone && /^[\d\s-]+$/.test(line)) { rows.push({ name: "", gu: "", mok: "", phone }); continue; }
    const p = line.split(/[\s,\t]+/);
    if (p.length === 3 && /\d|남성|청년|^\S+$/.test(p[2]) && /^[가-힣A-Za-z]{2,}$/.test(p[0]) && /\d|남성/.test(p[2])) rows.push({ name: p[0], gu: p[1], mok: p[2], phone: "" });
    else bad.push(line);
  }
  return { rows, bad };
}
export function dedupe<T extends { phone: string }>(rows: T[]): T[] {
  const seen = new Set<string>();
  return rows.filter((r) => !r.phone || (!seen.has(r.phone) && !!seen.add(r.phone)));
}
export function isNight(d: Date): boolean { const h = (d.getUTCHours() + 9) % 24; return h >= 21 || h < 8; }
```

- [ ] **Step 4:** PASS → 커밋 `feat(sms): 규칙`

### Task 3: 표·역할(SQL)

**Files:**
- Create: `supabase/sql/021_sms.sql`
- Test: `tests/sms-sql.test.mjs`(파일 글을 읽어 RLS·revoke·역할 줄을 확인)

**Interfaces:**
- Produces: 역할 `sms` · 표 `sms_batches(id bigserial, member_id uuid, body text, type text, total int, sent int, failed int, status text, req_key text unique, created_at timestamptz)` · `sms_recipients(id bigserial, batch_id bigint → cascade, person_id int null, name text, so text, phone text, ok boolean null, code text)` · `sms_optout(phone text primary key, created_at timestamptz)` · 함수 `sms_purge()`(90일 지난 `sms_recipients.phone` 을 '' 로) · `sms_today_count()`(KST 오늘 `total` 합)

- [ ] **Step 1:** 시험 — 세 표 각각 `enable row level security` 와 `revoke all on … from anon, authenticated`, `insert into admin_roles` 에 `'sms', '문자'`, 끝의 확인 질의. FAIL 확인.
- [ ] **Step 2:** `020_election_role.sql` 의 머리·꼴을 따라 SQL 작성(if not exists · 두 번 돌려도 안전 · 함수는 `revoke all … from public, anon, authenticated` + `grant execute … to service_role`).
- [ ] **Step 3:** 개발에 적용(스킬 `sql-migrate`) → 확인 질의 → `check-authenticated-exposure.sql` 0행 → 커밋. 운영은 Task 6 에서.

### Task 4: 액션

**Files:**
- Create: `supabase/functions/church-admin/sms-db.ts`
- Modify: `authz.ts`(`ACTION_ROLES`) · `index.ts`(import · `makeSms` · case 다섯) · `tests/authz.test.mjs`(knownRoles 에 `sms`) · `tests/server.dev.test.mjs`(PROBE)
- Test: `tests/sms-db.test.mjs`(가짜 db · 가짜 send)

**Interfaces:**
- Consumes: Task 1 `sendMany`, Task 2 전부, Task 3 표.
- Produces: `makeSms(db, audit, {allRows, send, env, now})` — 
  - `smsPreview(ctx,{filter:{gu:string[],position:string[],gender:""|"남"|"여",mok:string}|null, text:string, body:string, exclude:string[]})` → `{ok, rows:[{key,name,kind,so,position,tail}], counts:{send,noPhone,optout}, bad, type, bytes, won, night, today, limit}` (`key` = 사람 번호 `p<id>` 또는 붙여넣기 `t<n>`)
  - `smsTest(ctx,{body,to})` → 본문 한 통을 `to`(담당자가 친 본인 번호)로 · `{ok, testKey}`(body+명단 조건의 해시)
  - `smsSend(ctx,{filter,text,body,exclude,expect:number,reqKey:string,testKey:string,nightOk:boolean})` → `{ok,batchId,sent,failed}` · 거절: `closed`·`test-only`·`need-test`·`changed`(다시 센 수 ≠ expect)·`over-batch`·`over-day`·`night`·`duplicate`·`wrong-region`·`no-key`·`overseas`
  - `smsHistory()` → 최근 50 batch(번호 없음) · `smsOptout({phone,on})`
- 역할: 다섯 모두 `"sms"`.

- [ ] **Step 1: 실패하는 시험** — 가짜 db(표를 배열로) · `send` 는 부른 messages 를 모으는 함수. 확인할 것: ① 미리보기 응답 JSON 에 11자리 번호가 없다 ② `expect` 가 다르면 `changed` 이고 send 를 안 부른다 ③ 같은 `reqKey` 두 번째는 `duplicate` ④ `smsOpen="test"` 면 `smsSend` 는 `test-only`, `smsTest` 는 된다 ⑤ 수신거부 번호는 messages 에 없다 ⑥ 501명 → `over-batch`, 오늘 999 + 2 → `over-day` ⑦ `SB_REGION` 이 다르면 `wrong-region` ⑧ audit detail 은 `{total,sent,failed}` 뿐. FAIL 확인.
- [ ] **Step 2: 구현** — 순서: 문 → 지역·키 → 본문 → 명단 다시 만들기(미리보기와 같은 함수 `collect(filter,text,exclude)`) → 한도 → `sms_batches` 를 `req_key` unique 로 먼저 넣기(23505 = `duplicate`) → `sms_recipients` 넣기 → 100명씩 `send` → 결과 적기 → audit. 업체가 `unknown` 이면 status `unknown` 으로 남기고 **다시 보내지 않는다**. 교인명부는 `deps.allRows(() => db.from("church_people").select("person_id,name,kind2,mok1,mok3,position,gender,phone1,phone2").order("person_id"))` 뒤 조건을 코드에서 거른다(`phone1` 이 휴대폰이 아니면 `phone2`). 붙여넣은 「이름 교구 목장」은 `mok3 = 교구-두자리목장` 과 이름이 같은 분이 **꼭 한 분**일 때만 번호를 쓴다(아니면 noPhone). `env.SMS_FAKE === "on"` 이면 `send` 대신 모두 성공으로.
- [ ] **Step 3:** `authz.ts`·`index.ts`·PROBE(`smsPreview:{}` · `smsTest:{}` · `smsSend:{}` · `smsOptout:{}` — 모두 아무것도 안 바꾸고 거절) → `npm test`·`python tools/preflight.py`
- [ ] **Step 4:** `python tools/deploy-fn.py church-admin --dev`, 개발에 `SMS_FAKE=on`·`smsOpen="on"` → 커밋

### Task 5: 화면

**Files:**
- Create: `js/menus/sms/send.js` · `js/menus/sms/sms-logic.js`
- Modify: `js/menus/registry.js`(묶음 「문자」 · `{ id:"sms-send", icon:"✉️", label:"문자 보내기", role:"sms" }`) · `js/core/api.js`(`action` 이 `sms` 로 시작하면 머리 `x-region: ap-northeast-2`) · 함수의 CORS `Access-Control-Allow-Headers` 에 `x-region` · `css`
- Test: `tests/sms-logic.test.mjs`

**Interfaces:**
- Consumes: Task 4 의 응답 꼴.
- Produces: `sms-logic.js` — `lengthText(body)`(「SMS 12/90바이트」) · `confirmText({send,noPhone,optout,won})` · `errorFor(code)`(거절 코드마다 한 문장).

- [ ] **Step 1:** 시험 — 위 세 함수의 글(모든 거절 코드에 글이 있다). FAIL → 구현 → PASS.
- [ ] **Step 2:** `consent.js` 꼴로 화면: ① 받는 분(조건 체크 · 붙여넣기 · 미리보기 목록에서 빼기) ② 글(길이 즉시 · 처음 값 `[고척교회] `) ③ 「나에게 먼저 보내기」(번호 칸) → 「보내기」는 글·명단을 바꾸면 다시 잠긴다 → `dialog` 확인(밤이면 한 번 더) → `busy` ④ 보낸 기록 · 받지 않는 번호. 서버 글자는 모두 `esc`.
- [ ] **Step 3:** localhost 에서 개발 DB 로 한 바퀴(가짜 보내기) · 좁은 화면 캡처 → `python tools/stamp.py` → preflight → 커밋

### Task 6: 개인정보 안내 · 운영

**Files:**
- Modify: church-admin `privacy.html` · 성경암송 `privacy/index.html`·`app.js`(`renderPrivacyInfo`·`renderHelp`) · 두 저장소의 안내 시험 · church-admin `CLAUDE.md`
- Create: `supabase/sql/022_sms_purge_cron.sql`(날마다 `sms_purge()`)

- [ ] **Step 1:** 스토어 심사 중인지 친구에게 묻는다. 아니면 「교적 휴대폰 번호를 교회 안내 문자에 써요 · 문자 발송 위탁: 솔라피 · 받는 분 번호는 90일 뒤 지워요」를 네 자리에 넣고 시험 갱신(스킬 `copy-truth`).
- [ ] **Step 2:** Task 1 Step 5 가 아직이면 지금 한다.
- [ ] **Step 3:** 운영 SQL 021·022 → 함수 `--prod` → `smsOpen="test"` → 화면 푸시 → 친구가 「나에게 먼저 보내기」
- [ ] **Step 4:** 친구 확인 뒤 `smsOpen="on"`, 역할 「문자」는 친구가 담당자에게 준다. 설계 문서·메모 갱신.
