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
