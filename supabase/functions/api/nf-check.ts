// 새가족 교육현황(2026-12-29) — 설계 docs/superpowers/specs/2026-12-29-newfamily-edu-check-design.md
// ⚠️ 타입 표기 · import 를 넣지 않는다(시험이 node:vm 에서 통째로 돌린다).
// ⚠️ 보이는 것도 고치는 것도 「나에게 배정된 분의 카드 가족」뿐 — 이름이 섬김이 꼭 한 분과 같을 때만 나를 안다.
const NC_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const NC_FIELDS = { learning: "learning_on", done: "done_on", class: "class_on" };
const ncKstDay = (ms) => new Date(ms + 9 * 3600000).toISOString().slice(0, 10);
const ncKey = (s) => String(s || "").replace(/\s+/g, "");

async function ncRows(q) {
  const r = await q;
  if (r.error) throw r.error;
  return r.data || [];
}
async function ncInChunks(ids, fn) {
  const out = [];
  for (let i = 0; i < ids.length; i += 200) out.push(...(await ncRows(fn(ids.slice(i, i + 200)))));
  return out;
}
// 권한 줄의 계정 이름(화면이 보낸 이름은 믿지 않는다)
async function ncMyName(deps, who) {
  const acc = await deps.db.from("app_menu_access").select("user_id").eq("menu_key", "welcome").eq("kakao_key", who).maybeSingle();
  if (acc.error) throw acc.error;
  if (!acc.data) return "";
  const u = await deps.db.from("users").select("name").eq("id", acc.data.user_id).maybeSingle();
  if (u.error) throw u.error;
  return u.data ? u.data.name : "";
}
// 내 것 — { name, helper: 섬김이를 찾았나, people: 내게 배정된 분의 카드 가족 전원 }
async function ncMine(deps, who) {
  const name = await ncMyName(deps, who);
  const all = await ncRows(deps.db.from("nf_helpers").select("id,name").eq("resting", false));
  const same = ncKey(name) ? all.filter((h) => ncKey(h.name) === ncKey(name)) : [];
  if (same.length !== 1) return { name, helper: false, people: [] };
  const mine = await ncRows(deps.db.from("nf_people").select("card_id").eq("helper_id", same[0].id).is("stopped_at", null));
  const people = await ncInChunks([...new Set(mine.map((p) => p.card_id))], (part) =>
    deps.db.from("nf_people").select("id,card_id,seq,name,relation,helper_id").is("stopped_at", null).in("card_id", part));
  return { name, helper: true, helperId: same[0].id, people };
}
const ncOut = (c) => ({ learningOn: (c && c.learning_on) || "", doneOn: (c && c.done_on) || "", classOn: (c && c.class_on) || "" });

async function nfCheckList(b, deps, who) {
  const me = await ncMine(deps, who);
  if (!me.people.length) return { ok: true, helper: me.helper, families: [] };
  const cards = await ncInChunks([...new Set(me.people.map((p) => p.card_id))], (part) =>
    deps.db.from("nf_cards").select("id,reg_date").in("id", part));
  const checks = await ncInChunks(me.people.map((p) => p.id), (part) =>
    deps.db.from("nf_app_checks").select("person_id,learning_on,done_on,class_on").in("person_id", part));
  const checkOf = new Map(checks.map((c) => [c.person_id, c]));
  const families = cards.sort((a, z) => (a.reg_date < z.reg_date ? 1 : a.reg_date > z.reg_date ? -1 : 0)).map((c) => ({
    regDate: c.reg_date,
    people: me.people.filter((p) => p.card_id === c.id).sort((x, y) => (x.seq || 0) - (y.seq || 0))
      .map((p) => ({ id: p.id, name: p.name, relation: p.relation || "", mine: p.helper_id === me.helperId, ...ncOut(checkOf.get(p.id)) })),
  }));
  return { ok: true, helper: true, families };
}

async function nfCheckSet(b, deps, who) {
  const id = typeof b.person_id === "string" && NC_UUID.test(b.person_id) ? b.person_id : "";
  const col = Object.prototype.hasOwnProperty.call(NC_FIELDS, b.field) ? NC_FIELDS[b.field] : "";
  if (!id || !col || typeof b.on !== "boolean") return { ok: false, error: "bad-op" };
  const me = await ncMine(deps, who);
  if (!me.people.some((p) => p.id === id)) return { ok: false, error: "bad-op" };
  const old = await deps.db.from("nf_app_checks").select("person_id,learning_on,done_on,class_on").eq("person_id", id).maybeSingle();
  if (old.error) return { ok: false, error: "db" };
  const now = deps.now();
  const row = { person_id: id, learning_on: null, done_on: null, class_on: null, ...(old.data || {}), updated_by: me.name, updated_at: new Date(now).toISOString() };
  row[col] = b.on ? row[col] || ncKstDay(now) : null;
  // 진행중과 완료는 하나만(표의 CHECK 와 같다)
  if (b.on && col === "done_on") row.learning_on = null;
  if (b.on && col === "learning_on") row.done_on = null;
  const up = await deps.db.from("nf_app_checks").upsert(row, { onConflict: "person_id" });
  if (up.error) return { ok: false, error: "db" };
  return { ok: true, ...ncOut(row) };
}

const NC_HANDLERS = { nfCheckList, nfCheckSet };
export async function nfCheckAction(name, b, deps) {
  const fn = Object.prototype.hasOwnProperty.call(NC_HANDLERS, name) ? NC_HANDLERS[name] : null;
  if (!fn) return { ok: false, error: "bad-op" };
  try {
    const body = b && typeof b === "object" ? b : {};
    const g = await deps.guard(body);
    if (!g.ok) return { ok: false, error: g.error };
    return await fn(body, deps, g.who);
  } catch (_) { return { ok: false, error: "db" }; }
}
