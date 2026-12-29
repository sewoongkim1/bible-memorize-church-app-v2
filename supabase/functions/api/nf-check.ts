// 새가족 교육현황(2026-12-29) — 설계 docs/superpowers/specs/2026-12-29-newfamily-edu-check-design.md
// ⚠️ 타입 표기 · import 를 넣지 않는다(시험이 node:vm 에서 통째로 돌린다).
// ⚠️ 권한(환영카드와 같다)을 받은 분은 최근 1년 새가족 전체를 보고 체크한다(2026-12-29 친구 — 섬김이 칸을 비우면 전체). 나가는 것은 이름 · 관계 · 섬김이 · 인도자 이름 · 체크뿐.
const NC_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const NC_FIELDS = { learning: "learning_on", done: "done_on", class: "class_on", registered: "registered_on", stop: "stopped_on" };
export const NC_MAX_DAYS = 365;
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
// 목록에 드는 분 — 최근 1년 등록카드의 사람 전원(수료 대상이 아닌 가족 · 교육중단한 분 포함). 목록과 저장이 같은 잣대를 쓴다.
async function ncPeople(deps) {
  const cards = await ncRows(deps.db.from("nf_cards").select("id,reg_date").gte("reg_date", ncKstDay(deps.now() - NC_MAX_DAYS * 86400000)));
  const people = await ncInChunks(cards.map((c) => c.id), (part) =>
    deps.db.from("nf_people").select("id,card_id,seq,name,relation,helper_id,stopped_at,parish,cert_no").in("card_id", part));
  return { cards, people };
}
const ncOut = (c) => ({ learningOn: (c && c.learning_on) || "", doneOn: (c && c.done_on) || "", classOn: (c && c.class_on) || "", registeredOn: (c && c.registered_on) || "", stoppedOn: (c && c.stopped_on) || "" });

async function nfCheckList(b, deps, who) {
  const me = await ncMyName(deps, who);
  const { cards, people } = await ncPeople(deps);
  const helpers = await ncInChunks([...new Set(people.map((p) => p.helper_id).filter(Boolean))], (part) =>
    deps.db.from("nf_helpers").select("id,name").in("id", part));
  const helperOf = new Map(helpers.map((h) => [h.id, h.name]));
  const guides = await ncInChunks(cards.map((c) => c.id), (part) =>
    deps.db.from("nf_guides").select("card_id,seq,name").in("card_id", part));
  const checks = await ncInChunks(people.map((p) => p.id), (part) =>
    deps.db.from("nf_app_checks").select("person_id,learning_on,done_on,class_on,registered_on,stopped_on").in("person_id", part));
  const checkOf = new Map(checks.map((c) => [c.person_id, c]));
  const families = cards.sort((a, z) => (a.reg_date < z.reg_date ? 1 : a.reg_date > z.reg_date ? -1 : 0)).map((c) => ({
    regDate: c.reg_date,
    guides: guides.filter((g) => g.card_id === c.id).sort((x, y) => x.seq - y.seq).map((g) => g.name),
    people: people.filter((p) => p.card_id === c.id).sort((x, y) => (x.seq || 0) - (y.seq || 0))
      .map((p) => ({ id: p.id, name: p.name, relation: p.relation || "", helper: helperOf.get(p.helper_id) || "",
        // 교구·환영식은 교회 어드민이 정한다 — 여기서는 「했는지」만 싣는다(교구 이름·수료번호는 내보내지 않는다)
        parished: !!p.parish, welcomed: !!p.cert_no, stoppedAdmin: !!p.stopped_at, ...ncOut(checkOf.get(p.id)) })),
  })).filter((f) => f.people.length);
  return { ok: true, me, families };
}

async function nfCheckSet(b, deps, who) {
  const id = typeof b.person_id === "string" && NC_UUID.test(b.person_id) ? b.person_id : "";
  const col = Object.prototype.hasOwnProperty.call(NC_FIELDS, b.field) ? NC_FIELDS[b.field] : "";
  if (!id || !col || typeof b.on !== "boolean") return { ok: false, error: "bad-op" };
  const name = await ncMyName(deps, who);
  if (!name) return { ok: false, error: "db" };
  if (!(await ncPeople(deps)).people.some((p) => p.id === id)) return { ok: false, error: "bad-op" };
  const old = await deps.db.from("nf_app_checks").select("person_id,learning_on,done_on,class_on,registered_on,stopped_on").eq("person_id", id).maybeSingle();
  if (old.error) return { ok: false, error: "db" };
  const now = deps.now();
  const row = { person_id: id, learning_on: null, done_on: null, class_on: null, registered_on: null, stopped_on: null, ...(old.data || {}), updated_by: name, updated_at: new Date(now).toISOString() };
  row[col] = b.on ? row[col] || ncKstDay(now) : null;
  // 교육중과 완료는 하나만(표의 CHECK 와 같다)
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
