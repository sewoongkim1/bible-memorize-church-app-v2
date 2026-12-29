// 새가족 환영카드(2026-12-29) — 설계 docs/superpowers/specs/2026-12-29-newfamily-welcome-card-design.md
// ⚠️ 타입 표기 · import 를 넣지 않는다(시험이 node:vm 에서 통째로 돌린다).
// ⚠️ 새가족의 전화 · 주소 · 생일 · 사진은 읽지도 않는다. 응답은 아래 일곱 칸뿐(인도자는 이름만 — 목장 · 전화는 읽지 않는다).
export const WC_DAYS = 92;       // 기간을 안 보낸 화면
export const WC_MAX_DAYS = 365;  // 조회할 수 있는 가장 먼 날
const WC_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const wcKstDay = (ms) => new Date(ms + 9 * 3600000).toISOString().slice(0, 10);
const wcYmd = (v) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : "");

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
async function wcPeople(deps, from, to) {
  const floor = wcKstDay(deps.now() - WC_MAX_DAYS * 86400000);
  const want = wcYmd(from) || wcKstDay(deps.now() - WC_DAYS * 86400000);
  let q = deps.db.from("nf_cards").select("id,reg_date").gte("reg_date", want < floor ? floor : want);
  if (wcYmd(to)) q = q.lte("reg_date", to);
  const cards = await wcRows(q);
  const regOf = new Map(cards.map((c) => [c.id, c.reg_date]));
  const people = await wcInChunks([...regOf.keys()], (part) =>
    deps.db.from("nf_people").select("id,name,card_id,helper_id").eq("target", true).is("stopped_at", null).in("card_id", part));
  return people.map((p) => ({ id: p.id, name: p.name, cardId: p.card_id, regDate: regOf.get(p.card_id), helperId: p.helper_id }))
    .sort((a, b) => (a.regDate < b.regDate ? 1 : a.regDate > b.regDate ? -1 : a.name.localeCompare(b.name, "ko")));
}

async function welcomeList(b, deps) {
  const people = await wcPeople(deps, b.from, b.to);
  const guides = await wcInChunks([...new Set(people.map((p) => p.cardId))], (part) =>
    deps.db.from("nf_guides").select("card_id,seq,name").in("card_id", part));
  const guidesOf = new Map();
  for (const g of [...guides].sort((x, y) => x.seq - y.seq)) guidesOf.set(g.card_id, [...(guidesOf.get(g.card_id) || []), g.name]);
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
      guides: guidesOf.get(p.cardId) || [],
      sentOn: s ? wcKstDay(Date.parse(s.sent_at)) : "", sentBy: s ? s.sender_name : "" };
  }) };
}

async function welcomeSent(b, deps, who) {
  const id = typeof b.person_id === "string" && WC_UUID.test(b.person_id) ? b.person_id : "";
  if (!id || !(await wcPeople(deps, wcKstDay(deps.now() - WC_MAX_DAYS * 86400000))).some((p) => p.id === id)) return { ok: false, error: "bad-op" };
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
