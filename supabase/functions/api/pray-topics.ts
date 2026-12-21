// ============================================================
// 📿 나의 기도제목 2027(2026-12-21) — api 의 한 영역
//   설계 docs/superpowers/specs/2026-12-21-prayer-topics-2027-design.md · 계획 docs/superpowers/plans/2026-12-21-prayer-topics-2027.md · SQL supabase/prayer_topics.sql
//   액션 넷(ptList · ptSave · ptDelete · ptDay)은 index.ts 의 switch 가 ptAction 으로 넘긴다(처리 함수는 이 파일 아래쪽).
//   본인만 다룬다 — 모든 질의에 user_id 가 들어 있고, 남의 기도제목 번호가 오면 not-found 다. 응답에 user_id 를 싣지 않는다(ptRow 가 고른 열 칸만).
//   ⚠️ 파일 전체를 타입 표기 없는 JS 문법으로 쓴다 — tests/pt-api.test.cjs 가 파일을 통째로 node:vm 에 올린다(Deno 는 .ts 로 읽어도 그대로 돈다).
//   ⚠️ index.ts 를 들여오지 않는다(들머리와 고리 — tests/api-split.test.cjs). import 도 없다 — 도우미는 PT_DEPS 로 받는다.
//   ⚠️ 역슬래시 문자를 한 글자도 쓰지 않는다 — 정규식 대신 글자 코드로 거른다(껍데기를 거쳐 풀린 적이 있다 — ministry-view.ts 머리).
//   ⚠️ db 는 늘 deps.db 로 부른다(맨 이름 db 는 tests/api-split.test.cjs ⑤ 가 잡는다).
//   ⚠️ 상한 숫자(PT_LIMITS)는 말과 입력 검사에만 쓴다 — 활성 20 · 전체 300 을 지키는 것은 prayer_topics 의 트리거다(tests/pt-api.test.cjs ⑤ 가 숫자를 맞댄다).
//   앞단 차례(ptFront): ① user_id 꼴 ② 문(app_config prayerTopicsOpen · "test" 면 시험 참여자 — 읽기 실패 · 확인 실패는 닫힘)
//         ③ users 줄(없으면 no-user) · 어린 부서 보호자 확인(needsGuardian · guardian_ok_at) ④ 교회 생활 확인 번호(lifeError — pin-needed · pin-locked).
// ============================================================

// ── 나의 기도제목 — 순수 함수 (여기부터) ──
//   tests/pt-api.test.cjs 가 이 구간만 잘라(export 를 떼고) node:vm 에서 돌린다 — 타입 표기 · import 를 넣지 말 것.
export const PT_CONFIG_KEY = "prayerTopicsOpen";
export const PT_LIMITS = { active: 20, total: 300, title: 60, note: 500, answerNote: 300, dayNote: 200 };

// 문(app_config prayerTopicsOpen) — "on" 모두 · "test" 🧪 시험 참여자 · 그 밖(빈 값 · 없음 · 문자열 "true" · 모르는 값)은 닫힘
export function ptGate(value, isTester) {
  if (value === "on") return true;
  if (value === "test") return isTester === true;
  return false;
}

// 한 줄 글(제목) — NFC · 줄바꿈 · 탭 · 제어 글자 · NBSP · 전각 빈칸은 빈칸 하나로 · 앞뒤 · 겹친 빈칸 정리.
//   0자이거나 60자(코드 포인트 — 이모지 하나 = 한 글자 · DB char_length 와 같은 셈)를 넘으면 "" (받지 않는다) · 글자가 아니어도 "".
export function ptTitle(raw) {
  if (typeof raw !== "string") return "";
  let out = "";
  let gap = false;
  for (const ch of raw.normalize("NFC")) {
    const c = ch.codePointAt(0);
    if (c <= 32 || c === 127 || c === 160 || c === 12288) { gap = out.length > 0; continue; }
    if (gap) { out += " "; gap = false; }
    out += ch;
  }
  return Array.from(out).length > PT_LIMITS.title ? "" : out;
}

// 여러 줄 글(메모 · 감사 메모 · 하루 메모) — NFC · 줄 끝(CR · CRLF)은 줄바꿈 하나로 · 탭은 빈칸 · 그 밖의 제어 글자는 버림 ·
//   줄바꿈이 셋 이상 이어지면 둘로(빈 줄 하나까지) · 앞뒤 빈칸 정리. 없음(undefined · null)은 "" · 글자가 아니면 null · max 자(코드 포인트)를 넘으면 null.
export function ptNote(raw, max) {
  if (raw === undefined || raw === null) return "";
  if (typeof raw !== "string") return null;
  const NL = String.fromCharCode(10);
  let out = "";
  let afterCr = false;
  for (const ch of raw.normalize("NFC")) {
    const c = ch.codePointAt(0);
    if (c === 13) { out += NL; afterCr = true; continue; }
    if (c === 10) { if (!afterCr) out += NL; afterCr = false; continue; }   // CRLF 의 LF 는 CR 에서 이미 셌다
    afterCr = false;
    if (c === 9) { out += " "; continue; }
    if (c < 32 || c === 127) continue;
    out += ch;
  }
  const NL3 = NL + NL + NL;
  while (out.indexOf(NL3) >= 0) out = out.split(NL3).join(NL + NL);
  out = out.trim();
  return Array.from(out).length > max ? null : out;
}

// SQL prayer_list 의 jsonb 한 칸 → 응답 한 줄 — 고른 열 칸만(다른 칸은 옮기지 않는다 · user_id 가 들어 있어도 안 간다)
export function ptRow(x) {
  const o = x && typeof x === "object" ? x : {};
  const str = (v) => String(v == null ? "" : v);
  const answered = o.status === "answered";
  const week = Array.isArray(o.week) ? o.week.slice(0, 7).map((v) => v === true) : [];
  while (week.length < 7) week.push(false);
  return {
    id: str(o.id), title: str(o.title), note: str(o.note),
    status: answered ? "answered" : "praying",
    answeredAt: answered && o.answeredAt ? str(o.answeredAt).slice(0, 10) : null,
    answerNote: answered ? str(o.answerNote) : "",
    days: Number.isInteger(o.days) && o.days > 0 ? o.days : 0,
    week, todayDone: o.todayDone === true, todayNote: str(o.todayNote),
  };
}
// ── 나의 기도제목 — 순수 함수 (여기까지) ──

// ── 나의 기도제목 — 처리 함수 ──
//   index.ts 의 switch 가 case 넷을 모아 ptAction(body.action, body, PT_DEPS) 하나로 부른다.
//   deps = { db, storeUid, needsGuardian, ministryIsTester, lifeError, kstToday } — index.ts 의 도우미를 받는다(이 파일은 index.ts 를 들여오지 않는다 · 고리).
//   ⚠️ 타입 표기 · import · 역슬래시를 넣지 않는다 — tests/pt-api.test.cjs 가 이 파일을 통째로(export 만 떼고) node:vm 에서 가짜 db 로 돌린다.
//   오류: DB 가 던진 raise exception 'prayer-limit-total' · 'prayer-limit' 은 limit-total · limit 로(ptRaised) · 그 밖의 DB 오류는 던진다 —
//         index.ts 바깥 catch 가 { error: 메시지 } 500 으로 돌려준다(화면은 「지금은 저장하지 못했어요」로 본다).
export const PT_ACTION_NAMES = ["ptList", "ptSave", "ptDelete", "ptDay"];
const PT_OPS = ["add", "edit", "answer", "reopen"];

// raise exception 글 → 오류 코드. 아는 둘이 아니면 "" (받는 쪽이 던진다). 'prayer-limit-total' 이 'prayer-limit' 으로 시작하므로 total 을 먼저 본다.
function ptRaised(error) {
  const msg = String(error && error.message ? error.message : (error || ""));
  if (msg.indexOf("prayer-limit-total") >= 0) return "limit-total";
  if (msg.indexOf("prayer-limit") >= 0) return "limit";
  return "";
}

// 문 — 읽기 실패 · 시험 참여자 확인 실패는 닫힘 쪽(「모름」을 「열림」으로 뭉개지 않는다)
async function ptOpenFor(deps, uid) {
  let value = null;
  try {
    const r = await deps.db.from("app_config").select("value").eq("key", PT_CONFIG_KEY).maybeSingle();
    if (r.error) return false;
    value = r.data ? r.data.value : null;
  } catch (_) {
    return false;
  }
  let tester = false;
  if (value === "test" && uid) {
    try { tester = (await deps.ministryIsTester(uid)) === true; } catch (_) { tester = false; }
  }
  return ptGate(value, tester);
}

// 공통 앞단 → { error } 또는 { uid }
async function ptFront(b, deps) {
  const uid = deps.storeUid(b.user_id);
  if (!uid) return { error: "no-user" };
  if (!(await ptOpenFor(deps, uid))) return { error: "closed" };
  const r = await deps.db.from("users").select("id,type,bu,grade,guardian_ok_at").eq("id", uid).maybeSingle();
  if (r.error) throw r.error;
  if (!r.data) return { error: "no-user" };
  if (deps.needsGuardian(r.data) && !r.data.guardian_ok_at) return { error: "guardian" };
  const le = await deps.lifeError(b);
  if (le) return { error: le };
  return { uid };
}

// 본인 목록 → 응답 — 모든 변경 액션이 끝에서 이것을 돌려준다(화면은 받은 목록으로 통째로 다시 그린다)
async function ptReply(deps, uid, today) {
  const r = await deps.db.rpc("prayer_list", { p_user: uid, p_today: today });
  if (r.error) throw r.error;
  const rows = Array.isArray(r.data) ? r.data : [];
  return { ok: true, today, topics: rows.map(ptRow), limits: { active: PT_LIMITS.active, total: PT_LIMITS.total } };
}

// 본인의 기도제목 한 줄(번호 · 상태) — 남의 번호 · 꼴이 틀린 번호는 null
async function ptOwn(deps, uid, rawId) {
  const id = deps.storeUid(rawId);
  if (!id) return null;
  const r = await deps.db.from("prayer_topics").select("id,status").eq("id", id).eq("user_id", uid).maybeSingle();
  if (r.error) throw r.error;
  return r.data || null;
}

async function ptList(b, deps, f) {
  return await ptReply(deps, f.uid, deps.kstToday());
}

// 등록 · 고치기 · 응답 · 다시 기도 중 — op 로 가른다
async function ptSave(b, deps, f) {
  const op = String(b.op || "");
  if (PT_OPS.indexOf(op) < 0) return { ok: false, error: "bad-op" };
  const today = deps.kstToday();
  const now = new Date().toISOString();
  if (op === "add") {
    const title = ptTitle(b.title);
    if (!title) return { ok: false, error: "bad-title" };
    const note = ptNote(b.note, PT_LIMITS.note);
    if (note === null) return { ok: false, error: "bad-note" };
    const ins = await deps.db.from("prayer_topics").insert({ user_id: f.uid, title, note });
    if (ins.error) {
      const e = ptRaised(ins.error);
      if (e) return { ok: false, error: e };
      throw ins.error;
    }
    return await ptReply(deps, f.uid, today);
  }
  const row = await ptOwn(deps, f.uid, b.id);
  if (!row) return { ok: false, error: "not-found" };
  if (op === "edit") {
    const patch = { updated_at: now };   // 안 준 칸은 그대로 둔다
    if (b.title !== undefined) {
      const title = ptTitle(b.title);
      if (!title) return { ok: false, error: "bad-title" };
      patch.title = title;
    }
    if (b.note !== undefined) {
      const note = ptNote(b.note, PT_LIMITS.note);
      if (note === null) return { ok: false, error: "bad-note" };
      patch.note = note;
    }
    const up = await deps.db.from("prayer_topics").update(patch).eq("id", row.id).eq("user_id", f.uid);
    if (up.error) throw up.error;
  } else if (op === "answer") {
    if (row.status === "praying") {   // 이미 응답받은 줄이면(두 번 눌림 · 두 기기) 처음 것을 그대로 둔다
      const answerNote = ptNote(b.answerNote, PT_LIMITS.answerNote);
      if (answerNote === null) return { ok: false, error: "bad-note" };
      const up = await deps.db.from("prayer_topics")
        .update({ status: "answered", answered_at: today, answer_note: answerNote, updated_at: now }).eq("id", row.id).eq("user_id", f.uid);
      if (up.error) throw up.error;
    }
  } else {   // reopen — 응답 날짜 · 감사 메모는 지운다(기도 중인데 감사 메모가 남은 줄을 만들지 않는다). 기도한 날은 그대로
    if (row.status === "answered") {
      const up = await deps.db.from("prayer_topics")
        .update({ status: "praying", answered_at: null, answer_note: "", updated_at: now }).eq("id", row.id).eq("user_id", f.uid);
      if (up.error) {
        const e = ptRaised(up.error);
        if (e) return { ok: false, error: e };
        throw up.error;
      }
    }
  }
  return await ptReply(deps, f.uid, today);
}

async function ptDelete(b, deps, f) {
  const row = await ptOwn(deps, f.uid, b.id);
  if (!row) return { ok: false, error: "not-found" };
  const del = await deps.db.from("prayer_topics").delete().eq("id", row.id).eq("user_id", f.uid);   // 기도한 날은 cascade 로 함께 지워진다
  if (del.error) throw del.error;
  return await ptReply(deps, f.uid, deps.kstToday());
}

// 오늘 기도했어요 켜기 · 끄기 — 서버가 만든 KST 오늘 하루만(지난 날 채우기 없음 · 하루 한 줄 — 기본키 (topic_id, day)).
//   켤 때 메모(note)를 같이 주면 그 글로 바꾸고, 안 주면 이미 있는 메모는 그대로 둔다(ignoreDuplicates). 응답받은 줄은 not-praying.
async function ptDay(b, deps, f) {
  if (b.on !== true && b.on !== false) return { ok: false, error: "bad-op" };
  const today = deps.kstToday();
  const row = await ptOwn(deps, f.uid, b.id);
  if (!row) return { ok: false, error: "not-found" };
  if (row.status !== "praying") return { ok: false, error: "not-praying" };
  if (b.on === true) {
    const note = ptNote(b.note, PT_LIMITS.dayNote);
    if (note === null) return { ok: false, error: "bad-note" };
    const withNote = b.note !== undefined && b.note !== null;
    const opts = withNote ? { onConflict: "topic_id,day" } : { onConflict: "topic_id,day", ignoreDuplicates: true };
    const up = await deps.db.from("prayer_days").upsert({ topic_id: row.id, user_id: f.uid, day: today, note }, opts);
    if (up.error) {
      if (up.error.code === "23503") return { ok: false, error: "not-found" };   // 그사이 기도제목이 지워졌다
      throw up.error;
    }
  } else {
    const del = await deps.db.from("prayer_days").delete().eq("topic_id", row.id).eq("user_id", f.uid).eq("day", today);
    if (del.error) throw del.error;
  }
  return await ptReply(deps, f.uid, today);
}

// 이름 → 처리 함수. ⚠️ PT_ACTION_NAMES 와 같은 열이어야 한다 — tests/pt-api.test.cjs ⑥ 이 맞댄다.
const PT_HANDLERS = { ptList, ptSave, ptDelete, ptDay };

export async function ptAction(name, b, deps) {
  const fn = Object.prototype.hasOwnProperty.call(PT_HANDLERS, name) ? PT_HANDLERS[name] : null;
  if (!fn) return { ok: false, error: "bad-op" };
  const body = b && typeof b === "object" ? b : {};
  const f = await ptFront(body, deps);
  if (f.error) return { ok: false, error: f.error };
  return await fn(body, deps, f);
}
// ── 나의 기도제목 — 처리 함수 (끝) ──
