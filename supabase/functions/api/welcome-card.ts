// 새가족 환영카드(2026-12-29) — 설계 docs/superpowers/specs/2026-12-29-newfamily-welcome-card-design.md
// ⚠️ 타입 표기 · import 를 넣지 않는다(시험이 node:vm 에서 통째로 돌린다).
// ⚠️ 새가족 카드의 글 칸(전화 · 생일 · 가족 · 비고 … — 주소 · 교역자 · 차량은 뺀다 · 2026-12-30)이 승인받은 담당자에게 나간다(2026-12-29 친구). 사진 · 교인명부 번호 · 줄 번호(card_id · helper_id)는 싣지 않는다.
//   칸을 더 내보내면 개인정보 안내 세 자리를 함께 고친다.
// ⚠️ 새가족 표에 쓰는 것은 welcomeAssign 하나 — 비어 있는 섬김이를 채울 때만(바꾸기 · 풀기는 교회 어드민).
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
// 목록에 드는 분들(화면과 「보냄」이 같은 잣대를 쓴다) — 가족 전원(수료 대상이 아닌 자녀 등 포함 · 2026-12-29 친구) · 중단한 분은 뺀다.
//   섬김이 배정 · 바꾸기는 그중 수료 대상(target)만.
async function wcPeople(deps, from, to) {
  const floor = wcKstDay(deps.now() - WC_MAX_DAYS * 86400000);
  const want = wcYmd(from) || wcKstDay(deps.now() - WC_DAYS * 86400000);
  let q = deps.db.from("nf_cards").select("id,reg_date,service,note").gte("reg_date", want < floor ? floor : want);
  if (wcYmd(to)) q = q.lte("reg_date", to);
  const cards = await wcRows(q);
  const regOf = new Map(cards.map((c) => [c.id, c.reg_date]));
  const cardOf = new Map(cards.map((c) => [c.id, c]));
  const people = await wcInChunks([...regOf.keys()], (part) =>
    deps.db.from("nf_people").select("id,name,card_id,seq,target,helper_id,relation,gender,birth,birth_lunar,phone,tel,baptized,report_sent_at,cert_no").is("stopped_at", null).in("card_id", part));
  return people.map((p) => ({ id: p.id, name: p.name, cardId: p.card_id, card: cardOf.get(p.card_id), row: p,
      regDate: regOf.get(p.card_id), helperId: p.helper_id }))
    // 최근 것부터 · 한 가족은 붙여서 · 가족 안에서는 등록카드 차례
    .sort((a, b) => (a.regDate < b.regDate ? 1 : a.regDate > b.regDate ? -1 : String(a.cardId).localeCompare(String(b.cardId)) || (a.row.seq || 0) - (b.row.seq || 0)));
}

// 섬김이가 지금 가르치고 있는 분 = 「교육전 + 교육중」(2026-12-29 친구 — 섬김이 고르기 창의 인원). 교육현황 상태와 같은 잣대 · 최근 1년.
async function wcWaiting(deps) {
  const all = (await wcPeople(deps, wcKstDay(deps.now() - WC_MAX_DAYS * 86400000))).filter((p) => p.row.target === true && !p.row.cert_no);
  const checks = await wcInChunks(all.map((p) => p.id), (part) =>
    deps.db.from("nf_app_checks").select("person_id,class_on,done_on,registered_on,stopped_on").in("person_id", part));
  const past = new Set(checks.filter((c) => c.class_on || c.done_on || c.registered_on || c.stopped_on).map((c) => c.person_id));
  return all.filter((p) => !past.has(p.id));
}

// 권한 줄에서 읽는 보낸 분 · 배정한 분의 이름(화면이 보낸 이름은 믿지 않는다)
async function wcMyName(deps, who) {
  const acc = await deps.db.from("app_menu_access").select("user_id").eq("menu_key", "welcome").eq("kakao_key", who).maybeSingle();
  if (acc.error || !acc.data) return "";
  const u = await deps.db.from("users").select("name").eq("id", acc.data.user_id).maybeSingle();
  return u.error || !u.data ? "" : u.data.name;
}
const wcKey = (s) => String(s || "").replace(/\s+/g, "");

// 교육 상태 — 교육현황(화면 nfStatus)과 같은 차례. 교회 어드민에서 중단한 분은 목록에 들지 않는다.
function wcStatus(row, c) {
  if (row.target === false) return "none";
  if (c && c.stopped_on) return "stop";
  if ((c && (c.done_on || c.registered_on)) || row.cert_no) return "done";
  if (c && c.class_on) return "class";
  return c && c.learning_on ? "learning" : "before";
}

async function welcomeList(b, deps, who) {
  const people = await wcPeople(deps, b.from, b.to);
  const guides = await wcInChunks([...new Set(people.map((p) => p.cardId))], (part) =>
    deps.db.from("nf_guides").select("card_id,seq,name,mok,phone").in("card_id", part));
  // 같은 카드의 가족(수료 대상이 아닌 자녀 포함)
  const members = await wcInChunks([...new Set(people.map((p) => p.cardId))], (part) =>
    deps.db.from("nf_people").select("id,card_id,seq,name,relation,gender,birth,birth_lunar").in("card_id", part));
  const guidesOf = new Map();
  for (const g of [...guides].sort((x, y) => x.seq - y.seq)) guidesOf.set(g.card_id, [...(guidesOf.get(g.card_id) || []), g]);
  const familyOf = (p) => members.filter((m) => m.card_id === p.cardId && m.id !== p.id).sort((x, y) => (x.seq || 0) - (y.seq || 0))
    .map((m) => ({ name: m.name, relation: m.relation || "", gender: m.gender || "", birth: m.birth || "", birthLunar: m.birth_lunar === true }));
  const helpers = await wcInChunks([...new Set(people.map((p) => p.helperId).filter(Boolean))], (part) =>
    deps.db.from("nf_helpers").select("id,name").in("id", part));
  const helperOf = new Map(helpers.map((h) => [h.id, h.name]));
  const sends = await wcInChunks(people.map((p) => p.id), (part) =>
    deps.db.from("nf_welcome_sends").select("person_id,sender_name,sent_at").in("person_id", part));
  const checks = await wcInChunks(people.map((p) => p.id), (part) =>
    deps.db.from("nf_app_checks").select("person_id,learning_on,done_on,class_on,registered_on,stopped_on").in("person_id", part));
  const checkOf = new Map(checks.map((c) => [c.person_id, c]));
  const last = new Map();
  for (const s of sends) if (!last.has(s.person_id) || last.get(s.person_id).sent_at < s.sent_at) last.set(s.person_id, s);
  // 배정 · 바꾸기에 고를 섬김이 명단(쉬는 분 뺌). me = 이름이 꼭 한 분과 같을 때만 본인.
  let pick = [], me = "", waiting = [];
  if (people.length) {
    waiting = await wcWaiting(deps);
    pick = (await wcRows(deps.db.from("nf_helpers").select("id,name").eq("resting", false)))
      .map((h) => ({ id: h.id, name: h.name, count: waiting.filter((p) => p.helperId === h.id).length })).sort((x, y) => x.name.localeCompare(y.name, "ko"));
    const mine = wcKey(await wcMyName(deps, who));
    const same = mine ? pick.filter((h) => wcKey(h.name) === mine) : [];
    if (same.length === 1) me = same[0].id;
  }
  // 섬김이를 두지 않는 가족은 섬김이 조회에서 가족의 섬김이를 따른다(교육현황과 같다)
  const familyHelpers = (p) => p.row.target === true || p.helperId ? [] :
    [...new Set(people.filter((m) => m.cardId === p.cardId).map((m) => helperOf.get(m.helperId)).filter(Boolean))];
  const waitingIds = new Set(waiting.map((p) => p.id));
  return { ok: true, helpers: pick, me, people: people.map((p) => {
    const s = last.get(p.id);
    return { id: p.id, name: p.name, regDate: p.regDate, helper: helperOf.get(p.helperId) || "", locked: !!p.row.report_sent_at,
      target: p.row.target === true, status: wcStatus(p.row, checkOf.get(p.id)), familyHelpers: familyHelpers(p), waiting: waitingIds.has(p.id),
      guides: (guidesOf.get(p.cardId) || []).map((g) => g.name),
      guideInfo: (guidesOf.get(p.cardId) || []).map((g) => ({ name: g.name, mok: g.mok || "", phone: g.phone || "" })),
      relation: p.row.relation || "", gender: p.row.gender || "", birth: p.row.birth || "", birthLunar: p.row.birth_lunar === true,
      phone: p.row.phone || "", tel: p.row.tel || "", baptized: p.row.baptized || "unknown",
      service: p.card.service || "", note: p.card.note || "",
      family: familyOf(p),
      sentOn: s ? wcKstDay(Date.parse(s.sent_at)) : "", sentBy: s ? s.sender_name : "" };
  }) };
}

async function welcomeSent(b, deps, who) {
  const id = typeof b.person_id === "string" && WC_UUID.test(b.person_id) ? b.person_id : "";
  if (!id || !(await wcPeople(deps, wcKstDay(deps.now() - WC_MAX_DAYS * 86400000))).some((p) => p.id === id)) return { ok: false, error: "bad-op" };
  const name = await wcMyName(deps, who);
  if (!name) return { ok: false, error: "db" };
  const now = deps.now();
  const ins = await deps.db.from("nf_welcome_sends").insert({ person_id: id, sender_name: name, sent_at: new Date(now).toISOString() });
  if (ins.error) return { ok: false, error: "db" };
  return { ok: true, sentOn: wcKstDay(now), sentBy: name };
}

// 교회 어드민 nfAssign 과 같은 잣대(수료 대상 · 중단 안 함 · 보고서 전 · 쉬는 섬김이 안 됨).
//   바꾸기는 화면에서 본 섬김이 이름(from)이 지금도 그대로일 때만 — 그사이 남이 바꾼 것을 덮어쓰지 않는다.
async function welcomeAssign(b, deps, who) {
  const id = typeof b.person_id === "string" && WC_UUID.test(b.person_id) ? b.person_id : "";
  const helperId = typeof b.helper_id === "string" && WC_UUID.test(b.helper_id) ? b.helper_id : "";
  if (!id || !helperId || !(await wcPeople(deps, wcKstDay(deps.now() - WC_MAX_DAYS * 86400000))).some((p) => p.id === id && p.row.target === true)) {
    return { ok: false, error: "bad-op" };
  }
  const h = await deps.db.from("nf_helpers").select("id,name,resting").eq("id", helperId).maybeSingle();
  if (h.error) return { ok: false, error: "db" };
  if (!h.data || h.data.resting) return { ok: false, error: "resting" };
  const p = await deps.db.from("nf_people").select("helper_id,report_sent_at").eq("id", id).maybeSingle();
  if (p.error || !p.data) return { ok: false, error: "db" };
  const cur = p.data.helper_id || null;
  if (cur) {
    const was = await deps.db.from("nf_helpers").select("name").eq("id", cur).maybeSingle();
    if (was.error) return { ok: false, error: "db" };
    if (!was.data || wcKey(b.from) !== wcKey(was.data.name)) return { ok: false, error: "already" };
  }
  if (p.data.report_sent_at) return { ok: false, error: "sent" };
  const name = await wcMyName(deps, who);
  if (!name) return { ok: false, error: "db" };
  const stamp = new Date(deps.now()).toISOString();
  const q = deps.db.from("nf_people").update({ helper_id: helperId, assigned_at: stamp, updated_at: stamp }).eq("id", id);
  const upd = await (cur ? q.eq("helper_id", cur) : q.is("helper_id", null)).select("id");
  if (upd.error) return { ok: false, error: "db" };
  if (!upd.data || !upd.data.length) return { ok: false, error: "already" };
  // 교회 어드민 작업 기록 — 앱에는 운영자 계정이 없어 member_id 는 비우고 이름을 적는다. 새가족 이름은 싣지 않는다.
  const log = await deps.db.from("admin_audit").insert({ member_id: null, action: "nf.assign", target: id,
    detail: { op: cur ? "change" : "set", helper: helperId, via: "app", by: name } });
  if (log.error) console.error("welcomeAssign audit", log.error.message);
  return { ok: true, helper: h.data.name };
}

const WC_HANDLERS = { welcomeList, welcomeSent, welcomeAssign };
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
