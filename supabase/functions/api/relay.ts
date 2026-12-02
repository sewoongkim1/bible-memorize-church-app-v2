// ============================================================
// ✍️ 릴레이 성경쓰기(2026-12-02) — api 의 한 영역
//   설계 docs/superpowers/specs/2026-12-02-relay-bible-writing-design.md
//   액션 열(relayHome … relayManage)은 index.ts 의 switch 가 relayAction 으로 넘긴다(처리 함수는 이 파일 아래쪽 — 계획 Task 5·6).
//   원자성이 필요한 일(모임 · 들어가기 · 나가기 · 절 맡기 · 쓰기 · 다음 책 · 관리 · 첫 화면 자료)은 supabase/relay.sql 의 함수 아홉이 한다.
//   ⚠️ 파일 전체를 타입 표기 없는 JS 문법으로 쓴다 — tests/relay.test.cjs 가 파일을 통째로 node:vm 에 올린다(Deno 는 .ts 로 읽어도 그대로 돈다).
//   ⚠️ index.ts 를 들여오지 않는다(들머리와 고리 — tests/api-split.test.cjs). import 도 없다 — 도우미는 RELAY_DEPS 로 받는다.
//   ⚠️ 역슬래시 문자를 한 글자도 쓰지 않는다 — 정규식 대신 글자 코드로 거른다(껍데기를 거쳐 풀린 적이 있다 — ministry-view.ts 머리).
//   ⚠️ 상한 숫자(RELAY_LIMITS)는 말과 입력 검사에만 쓴다 — 지키는 것은 relay.sql 의 함수다. 둘이 같은지는 tests/relay-sql.test.cjs 가 맞댄다.
//   ⚠️ 응답에 user_id 를 싣지 않는다(이름 · me · mid 만). 친 글(typed)은 견주기만 하고 저장하지 않는다.
// ============================================================

// ── 릴레이 성경쓰기 — 순수 함수 (여기부터) ──
//   tests/relay.test.cjs 가 이 구간만 잘라(export 를 떼고) node:vm 에서 돌린다 — 타입 표기 · import 를 넣지 말 것.
export const RELAY_LIMITS = { members: 30, own: 3, join: 5, name: 20, claim: 3, minutes: 30 };
// 초대 코드 글자표 — 32자 · 0 · O · 1 · I 는 뺐다(카톡 글을 보고 손으로 옮겨 칠 때 헷갈린다)
export const RELAY_CODE_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const RELAY_CODE_LEN = 8;

// 문(app_config relayOpen) — "on" 모두 · "test" 🧪 시험 참여자 · 그 밖(빈 값 · 없음 · 문자열 "true" · 모르는 값)은 닫힘
export function relayGate(value, isTester) {
  if (value === "on") return true;
  if (value === "test") return isTester === true;
  return false;
}

// 모임 이름 — 앞뒤 · 겹친 빈칸을 정리한다. 줄바꿈 · 탭(그 밖의 제어 글자)이 있거나 0자 · 21자 이상이면 "" (받지 않는다).
//   글자 수는 DB char_length 와 같은 셈(코드 포인트 — 이모지 하나 = 한 글자) · 자모가 풀린(NFD) 이름은 먼저 모은다(NFC).
export function relayName(raw) {
  if (typeof raw !== "string") return "";
  const s = raw.normalize("NFC");
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 32 || c === 127) return "";
  }
  const name = s.split(" ").filter(Boolean).join(" ");
  const n = Array.from(name).length;
  if (n < 1 || n > RELAY_LIMITS.name) return "";
  return name;
}

// 새 초대 코드 — 무작위 바이트 8개 → 8자(바이트 % 32 · 256 은 32 로 나누어떨어져 글자마다 같은 몫). 바이트가 모자라면 "".
//   api 는 relayCodeNew(crypto.getRandomValues(new Uint8Array(8))) 로 부른다.
export function relayCodeNew(bytes) {
  if (!bytes || typeof bytes.length !== "number" || bytes.length < RELAY_CODE_LEN) return "";
  let out = "";
  for (let i = 0; i < RELAY_CODE_LEN; i++) out += RELAY_CODE_ABC[(Number(bytes[i]) & 255) % RELAY_CODE_ABC.length];
  return out;
}

// 받은 코드 다듬기 — 대문자로 · 글자표에 없는 글자(대시 · 빈칸 · 0 · O · 1 · I …)는 버린다 · 8자가 아니면 "".
//   ⚠️ 앱 relayCodeNormClient(app.js)와 같은 규칙이어야 한다.
export function relayCodeNorm(raw) {
  const s = String(raw == null ? "" : raw).toUpperCase();
  let out = "";
  for (const ch of s) if (RELAY_CODE_ABC.indexOf(ch) >= 0) out += ch;
  return out.length === RELAY_CODE_LEN ? out : "";
}

// 보이는 꼴 — "K7MP3QXA" → "K7MP-3QXA" (틀린 코드면 "")
export function relayCodeShow(code) {
  const c = relayCodeNorm(code);
  return c ? c.slice(0, 4) + "-" + c.slice(4) : "";
}

// 따라 치기 견주기용 — NFC 로 모은 뒤 한글 음절(가~힣) · 영문(소문자로) · 숫자만 남긴다(띄어쓰기 · 문장부호 · 괄호 · 낱자모는 버린다).
//   ⚠️ 화면 rlNorm(js/relay.js)과 같은 결과여야 한다.
export function relayNorm(s) {
  const t = String(s == null ? "" : s).normalize("NFC");
  let out = "";
  for (const ch of t) {
    const c = ch.charCodeAt(0);
    if (c >= 0xAC00 && c <= 0xD7A3) out += ch;
    else if (c >= 97 && c <= 122) out += ch;
    else if (c >= 65 && c <= 90) out += String.fromCharCode(c + 32);
    else if (c >= 48 && c <= 57) out += ch;
  }
  return out;
}

// 끝까지 맞았나 — 본문에 견줄 글자가 하나도 없으면 맞은 것으로 치지 않는다
export function relayMatch(typed, body) {
  const b = relayNorm(body);
  return b.length > 0 && relayNorm(typed) === b;
}

// 멤버 이름표 — 소속은 숨긴다. 같은 이름이 둘 이상일 때만 「이름(화평)」(교구) · 「이름(중등부)」(교회학교)를 붙인다 · 소속이 비면 이름 그대로.
//   members = [{ name, type, gu, bu }] (relay_home 의 멤버 꼴) → 같은 차례의 글자 배열
export function relayLabels(members) {
  const list = Array.isArray(members) ? members : [];
  const nameOf = (m) => String((m && m.name) || "").trim();
  const seen = new Map();
  for (const m of list) seen.set(nameOf(m), (seen.get(nameOf(m)) || 0) + 1);
  return list.map((m) => {
    const name = nameOf(m);
    if ((seen.get(name) || 0) < 2) return name;
    const where = String((m && (m.type === "교회학교" ? m.bu : m.gu)) || "").trim();
    return where ? name + "(" + where + ")" : name;
  });
}
// ── 릴레이 성경쓰기 — 순수 함수 (여기까지) ──

// ── 릴레이 성경쓰기 — 처리 함수 ──
//   index.ts 의 switch 가 case 열 줄을 모아 relayAction(body.action, body, RELAY_DEPS) 하나로 부른다.
//   deps = { db, storeUid, needsGuardian, ministryIsTester } — index.ts 의 도우미를 받는다(이 파일은 index.ts 를 들여오지 않는다 · 고리).
//   ⚠️ 타입 표기 · import · 역슬래시를 넣지 않는다 — tests/relay.test.cjs ⑦⑨ 가 이 파일을 통째로(export 만 떼고) node:vm 에서 가짜 db 로 돌린다.
//   ⚠️ db 는 늘 deps.db 로 부른다(맨 이름 db 는 tests/api-split.test.cjs ⑤ 가 잡는다).
//   ⚠️ 응답에 user_id 를 싣지 않는다 — 멤버 줄은 relayMemberOut 이 고른 여섯 칸(mid · name · label · count · today · me)만.
//   ⚠️ 친 글(typed)은 견주기만 한다 — rpc 인자 · 오류 말 · console 어디에도 넘기지 않는다.
//   오류: SQL 함수가 돌려준 { ok:false, error } 는 그대로 · raise 'relay-active' 는 active · 'relay-no-text' 는 book ·
//         그 밖의 DB 오류는 던진다 — index.ts 바깥 catch 가 { error: 메시지 } 500 으로 돌려준다(화면은 db 로 본다).
//   앞단 차례(relayFront): ① user_id 꼴(relayBooks · relayPeek 는 없어도 됨 — DB 를 읽기 전에 no-user)
//         ② 문(app_config relayOpen · "test" 면 시험 참여자 — 읽기 실패 · 확인 실패는 닫힘) ③ users 줄(없으면 no-user)
//         ④ 만들기 · 들어가기만 보호자 확인(needsGuardian · guardian_ok_at). 교회 생활 확인 번호(lifeError)는 걸지 않는다.

export const RELAY_ACTION_NAMES = ["relayHome", "relayBooks", "relayCreate", "relayPeek", "relayJoin", "relayLeave", "relayClaim", "relayWrite", "relayNext", "relayManage"];
const RELAY_NO_USER_OK = ["relayBooks", "relayPeek"];          // 사람이 없어도 되는 둘(초대 화면은 로그인 전에도 연다) — 문은 본다
const RELAY_GUARDIAN_ACTIONS = ["relayCreate", "relayJoin"];   // 어린 부서 보호자 확인을 보는 둘
const RELAY_CODE_TRIES = 4;                                     // 초대 코드가 부딪히면(code-taken) 새 코드로 — 처음 + 다시 세 번
const RELAY_RAISED = [["relay-active", "active"], ["relay-no-text", "book"]];   // relay_start_run 의 raise exception → 오류 코드

// raise exception 글 → 오류 코드. 아는 둘이 아니면 "" (받는 쪽이 던진다)
function relayRaised(error) {
  const msg = String(error && error.message ? error.message : (error || ""));
  for (const pair of RELAY_RAISED) if (msg.indexOf(pair[0]) >= 0) return pair[1];
  return "";
}
// SQL 함수의 jsonb 답 → 오류 코드("" 이면 ok)
function relayRpcErr(data) {
  return data && data.ok === true ? "" : String((data && data.error) || "db");
}
// 책 코드 — 영문 소문자 · 숫자 1~20자(「1john」). 정규식 없이 글자 코드로 거른다. 틀리면 ""
function relayBookArg(v) {
  const s = String(v == null ? "" : v).trim();
  if (!s || s.length > 20) return "";
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (!((c >= 97 && c <= 122) || (c >= 48 && c <= 57))) return "";
  }
  return s;
}
function relayNewCode() {
  return relayCodeNew(crypto.getRandomValues(new Uint8Array(RELAY_CODE_LEN)));
}

// 문 — 읽기 실패 · 시험 참여자 확인 실패는 닫힘 쪽(「모름」을 「열림」으로 뭉개지 않는다)
async function relayOpenFor(deps, uid) {
  let value = null;
  try {
    const r = await deps.db.from("app_config").select("value").eq("key", "relayOpen").maybeSingle();
    if (r.error) return false;
    value = r.data ? r.data.value : null;
  } catch (_) {
    return false;
  }
  let tester = false;
  if (value === "test" && uid) {
    try { tester = (await deps.ministryIsTester(uid)) === true; } catch (_) { tester = false; }
  }
  return relayGate(value, tester);
}

// 공통 앞단 → { error } 또는 { uid, user }
async function relayFront(name, b, deps) {
  const uid = deps.storeUid(b.user_id);
  const needUser = RELAY_NO_USER_OK.indexOf(name) < 0;
  if (needUser && !uid) return { error: "no-user" };
  if (!(await relayOpenFor(deps, uid))) return { error: "closed" };
  if (!needUser) return { uid, user: null };
  const r = await deps.db.from("users").select("id,name,type,gu,bu,grade,guardian_ok_at").eq("id", uid).maybeSingle();
  if (r.error) throw r.error;
  if (!r.data) return { error: "no-user" };
  if (RELAY_GUARDIAN_ACTIONS.indexOf(name) >= 0 && deps.needsGuardian(r.data) && !r.data.guardian_ok_at) return { error: "guardian" };
  return { uid, user: r.data };
}

export async function relayAction(name, b, deps) {
  const fn = Object.prototype.hasOwnProperty.call(RELAY_HANDLERS, name) ? RELAY_HANDLERS[name] : null;
  if (!fn) return { ok: false, error: "bad-op" };
  const body = b && typeof b === "object" ? b : {};
  const f = await relayFront(name, body, deps);
  if (f.error) return { ok: false, error: f.error };
  return await fn(body, deps, f);
}

// relay_home 의 멤버 한 줄 → 응답 여섯 칸(type · gu · bu · 그 밖의 칸은 버린다)
function relayMemberOut(m, label) {
  return {
    mid: Number(m.mid) || 0, name: String(m.name || ""), label: String(label || m.name || ""),
    count: Number(m.count) || 0, today: m.today === true, me: m.me === true,
  };
}
function relayGroupOut(g) {
  const members = Array.isArray(g.members) ? g.members : [];
  const labels = relayLabels(members);
  return {
    id: g.id, name: g.name, code: relayCodeShow(String(g.code || "")), owner: g.owner === true, created_at: g.created_at,
    run: g.run || null, finished: Array.isArray(g.finished) ? g.finished : [],
    members: members.map((m, i) => relayMemberOut(m, labels[i])),
  };
}

async function relayHome(b, deps, f) {
  const r = await deps.db.rpc("relay_home", { p_user: f.uid });
  if (r.error) throw r.error;
  const groups = r.data && Array.isArray(r.data.groups) ? r.data.groups : [];
  return { ok: true, groups: groups.map((g) => relayGroupOut(g)) };
}

// 켜진 책 · sort_order 차례. 본문이 아직 없는 책(verse_count 0)은 뺀다 — 고르면 relay-no-text 로 막히기만 한다
async function relayBooks(b, deps) {
  const r = await deps.db.from("relay_books").select("book,title,short,verse_count,sort_order")
    .eq("is_active", true).order("sort_order", { ascending: true });
  if (r.error) throw r.error;
  const books = (r.data || []).filter((x) => Number(x.verse_count) > 0)
    .map((x) => ({ book: x.book, title: x.title, short: x.short, verseCount: Number(x.verse_count) }));
  return { ok: true, books };
}

async function relayCreate(b, deps, f) {
  const name = relayName(typeof b.name === "string" ? b.name : "");
  if (!name) return { ok: false, error: "bad-name" };
  const book = relayBookArg(b.book);
  if (!book) return { ok: false, error: "book" };
  for (let i = 0; i < RELAY_CODE_TRIES; i++) {
    const code = relayNewCode();
    const r = await deps.db.rpc("relay_create", { p_user: f.uid, p_name: name, p_book: book, p_code: code });
    if (r.error) {
      const k = relayRaised(r.error);
      if (k) return { ok: false, error: k };
      throw r.error;
    }
    const err = relayRpcErr(r.data);
    if (!err) return { ok: true, groupId: r.data.group_id, code: relayCodeShow(code) };
    if (err !== "code-taken") return { ok: false, error: err };
  }
  return { ok: false, error: "code-taken" };
}

// 초대 화면 — 모임 이름 · 책(진행 중이거나 마지막 책) · 인원만. 멤버 이름 · id 는 싣지 않는다
async function relayPeek(b, deps) {
  const code = relayCodeNorm(typeof b.code === "string" ? b.code : "");
  if (!code) return { ok: false, error: "bad-code" };
  const g = await deps.db.from("relay_groups").select("id,name,closed_at").eq("invite_code", code).maybeSingle();
  if (g.error) throw g.error;
  if (!g.data) return { ok: false, error: "no-code" };
  const m = await deps.db.from("relay_members").select("mid").eq("group_id", g.data.id).is("left_at", null).is("kicked_at", null);
  if (m.error) throw m.error;
  const run = await deps.db.from("relay_runs").select("book").eq("group_id", g.data.id)
    .order("started_at", { ascending: false }).limit(1).maybeSingle();
  if (run.error) throw run.error;
  let title = "";
  if (run.data) {
    const bk = await deps.db.from("relay_books").select("title").eq("book", run.data.book).maybeSingle();
    if (bk.error) throw bk.error;
    title = bk.data ? String(bk.data.title || "") : "";
  }
  const members = (m.data || []).length;
  return { ok: true, group: { name: g.data.name, title, members, full: members >= RELAY_LIMITS.members, closed: !!g.data.closed_at } };
}

async function relayJoin(b, deps, f) {
  const code = relayCodeNorm(typeof b.code === "string" ? b.code : "");
  if (!code) return { ok: false, error: "bad-code" };
  const r = await deps.db.rpc("relay_join", { p_code: code, p_user: f.uid });
  if (r.error) throw r.error;
  const err = relayRpcErr(r.data);
  if (err) return { ok: false, error: err };
  return { ok: true, groupId: r.data.group_id, already: r.data.already === true };
}

async function relayLeave(b, deps, f) {
  const group = deps.storeUid(b.group);
  if (!group) return { ok: false, error: "not-member" };
  const r = await deps.db.rpc("relay_leave", { p_group: group, p_user: f.uid });
  if (r.error) throw r.error;
  const err = relayRpcErr(r.data);
  return err ? { ok: false, error: err } : { ok: true };
}

const RELAY_TYPED_MAX = 2000;   // 한 절을 친 글의 상한 — 가장 긴 절도 수백 자다. 넘으면 견주지 않고 mismatch
const RELAY_OPS = ["rename", "kick", "recode", "close"];

// 지금 이 모임의 멤버인가 — relayClaim · relayWrite 의 문지기(한 곳). "" 이면 멤버.
//   ⚠️ 이 둘의 멤버 확인은 TS 가 한다: relay_claim 은 표를 돌려줘 오류 코드를 실을 자리가 없고 relay_write 의 오류 열에는 not-member 가 없다.
//      relayLeave · relayNext · relayManage 는 SQL 함수가 not-member · not-owner 를 준다.
async function relayMemberErr(deps, group, uid) {
  if (!group) return "not-member";
  const g = await deps.db.from("relay_groups").select("id,closed_at").eq("id", group).maybeSingle();
  if (g.error) throw g.error;
  if (!g.data) return "not-member";
  if (g.data.closed_at) return "closed-group";
  const m = await deps.db.from("relay_members").select("mid")
    .eq("group_id", group).eq("user_id", uid).is("left_at", null).is("kicked_at", null).maybeSingle();
  if (m.error) throw m.error;
  return m.data ? "" : "not-member";
}

// 이어서 쓰기 — 다음 빈 3절(또는 시한 안에 이미 맡은 절)을 relay_claim 한 곳이 고른다. 화면은 절을 고르지 않는다
async function relayClaim(b, deps, f) {
  const group = deps.storeUid(b.group);
  const me = await relayMemberErr(deps, group, f.uid);
  if (me) return { ok: false, error: me };
  const r = await deps.db.rpc("relay_claim", { p_group: group, p_user: f.uid, p_n: RELAY_LIMITS.claim });
  if (r.error) throw r.error;
  const rows = (Array.isArray(r.data) ? r.data : []).slice().sort((x, y) => Number(x.idx) - Number(y.idx));
  if (!rows.length) {
    // ⚠️ 빈 결과가 곧 완주는 아니다 — 남은 칸을 다른 분들이 모두 맡아 쓰는 중일 수 있다(30분 맡김).
    //   진행 중인 run 이 있으면 ok + 빈 verses(화면 RL_ALL_TAKEN 「다른 분들이 맡아 쓰고 계세요」) · 없을 때만 finished.
    const a = await deps.db.from("relay_runs").select("id").eq("group_id", group).is("finished_at", null).maybeSingle();
    if (a.error) throw a.error;
    if (a.data) return { ok: true, runId: a.data.id, until: "", verses: [] };
    return { ok: false, error: "finished" };
  }
  let until = "";
  for (const x of rows) {
    const t = String(x.claimed_until || "");
    if (t && (!until || Date.parse(t) > Date.parse(until))) until = t;
  }
  return {
    ok: true, runId: rows[0].run_id, until,
    verses: rows.map((x) => ({ idx: Number(x.idx), ch: Number(x.ch), vs: Number(x.vs), text: String(x.body || "") })),
  };
}

// 한 절 쓰기 — 서버가 칸의 책 · 장 · 절로 본문을 찾아 relayMatch 로 견준 뒤에만 relay_write. typed 는 어디에도 남기지 않는다
async function relayWrite(b, deps, f) {
  const group = deps.storeUid(b.group);
  const me = await relayMemberErr(deps, group, f.uid);
  if (me) return { ok: false, error: me };
  const runId = deps.storeUid(b.runId);
  if (!runId) return { ok: false, error: "no-run" };
  const idx = typeof b.idx === "number" || typeof b.idx === "string" ? Number(b.idx) : NaN;
  if (!Number.isSafeInteger(idx) || idx < 1 || idx > 2147483647) return { ok: false, error: "no-cell" };
  const typed = typeof b.typed === "string" ? b.typed : "";
  if (!typed || typed.length > RELAY_TYPED_MAX) return { ok: false, error: "mismatch" };
  const run = await deps.db.from("relay_runs").select("id,book").eq("id", runId).eq("group_id", group).maybeSingle();
  if (run.error) throw run.error;
  if (!run.data) return { ok: false, error: "no-run" };
  const cell = await deps.db.from("relay_cells").select("ch,vs").eq("run_id", runId).eq("idx", idx).maybeSingle();
  if (cell.error) throw cell.error;
  if (!cell.data) return { ok: false, error: "no-cell" };
  const text = await deps.db.from("bible_text").select("body")
    .eq("book", run.data.book).eq("ch", cell.data.ch).eq("vs", cell.data.vs).maybeSingle();
  if (text.error) throw text.error;
  if (!text.data) return { ok: false, error: "no-cell" };
  if (!relayMatch(typed, String(text.data.body || ""))) return { ok: false, error: "mismatch" };
  const r = await deps.db.rpc("relay_write", { p_group: group, p_run: runId, p_idx: idx, p_user: f.uid });
  if (r.error) throw r.error;
  const err = relayRpcErr(r.data);
  if (err) return { ok: false, error: err };
  return { ok: true, finished: r.data.finished === true, written: Number(r.data.written) || 0, total: Number(r.data.total) || 0 };
}

// 완주한 모임이 다음 책을 시작 — 멤버 확인 · 진행 중 확인은 relay_next 가 한다
async function relayNext(b, deps, f) {
  const group = deps.storeUid(b.group);
  if (!group) return { ok: false, error: "not-member" };
  const book = relayBookArg(b.book);
  if (!book) return { ok: false, error: "book" };
  const r = await deps.db.rpc("relay_next", { p_group: group, p_user: f.uid, p_book: book });
  if (r.error) {
    const k = relayRaised(r.error);
    if (k) return { ok: false, error: k };
    throw r.error;
  }
  const err = relayRpcErr(r.data);
  return err ? { ok: false, error: err } : { ok: true, runId: r.data.run_id };
}

// 모임지기 — rename(이름) · kick(멤버 번호 mid) · recode(새 초대 코드 — 옛 링크가 막힌다) · close. 모임지기인지는 relay_manage 가 본다
async function relayManage(b, deps, f) {
  const group = deps.storeUid(b.group);
  if (!group) return { ok: false, error: "not-owner" };
  const op = String(b.op == null ? "" : b.op);
  if (RELAY_OPS.indexOf(op) < 0) return { ok: false, error: "bad-op" };
  let name = null;
  let mid = null;
  if (op === "rename") {
    name = relayName(typeof b.name === "string" ? b.name : "");
    if (!name) return { ok: false, error: "bad-name" };
  }
  if (op === "kick") {
    mid = typeof b.mid === "number" || typeof b.mid === "string" ? Number(b.mid) : NaN;
    if (!Number.isSafeInteger(mid) || mid < 1) return { ok: false, error: "no-member" };
  }
  const tries = op === "recode" ? RELAY_CODE_TRIES : 1;
  for (let i = 0; i < tries; i++) {
    const code = op === "recode" ? relayNewCode() : null;
    const r = await deps.db.rpc("relay_manage", { p_group: group, p_user: f.uid, p_op: op, p_name: name, p_mid: mid, p_code: code });
    if (r.error) throw r.error;
    const err = relayRpcErr(r.data);
    if (!err) return op === "recode" ? { ok: true, code: relayCodeShow(code) } : { ok: true };
    if (err !== "code-taken") return { ok: false, error: err };
  }
  return { ok: false, error: "code-taken" };
}

// 이름 → 처리 함수. ⚠️ RELAY_ACTION_NAMES 와 같은 열이어야 한다 — tests/relay.test.cjs ⑨ 가 맞댄다.
const RELAY_HANDLERS = { relayHome, relayBooks, relayCreate, relayPeek, relayJoin, relayLeave, relayClaim, relayWrite, relayNext, relayManage };
// ── 릴레이 성경쓰기 — 처리 함수 (끝) ──
