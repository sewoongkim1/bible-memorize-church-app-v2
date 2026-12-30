// 새가족 교육현황(2026-12-29) — 설계 docs/superpowers/specs/2026-12-29-newfamily-edu-check-design.md
// ⚠️ 타입 표기 · import 를 넣지 않는다(시험이 node:vm 에서 통째로 돌린다).
// ⚠️ 권한(환영카드와 같다)을 받은 분은 최근 1년 새가족 전체를 보고 상태를 바꾼다(2026-12-29 친구 — 섬김이 칸을 비우면 전체).
//    카드에 나가는 것은 등록카드 내용(2026-12-29 친구 — 전화·문자·자세히 보기). 주소·교역자·차량은 뺀다(친구). 번호(card_id · helper_id)와 사진은 안 나간다.
const NC_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
// 상태는 한 분에 하나 — 고른 상태의 칸만 남긴다(교육전은 모두 비움)
// 수료완료는 교회 어드민에서만 — 여기 목록에 없고, 수료완료한 분은 locked(친구 2026-12-29)
// none = 대상아님: 수료 대상에서 빼고 체크를 비운다. 다른 상태를 고르면 다시 수료 대상이 된다(친구 2026-12-29)
const NC_STATUS = { before: "", learning: "learning_on", class: "class_on", stop: "stopped_on", none: "" };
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
  const cards = await ncRows(deps.db.from("nf_cards").select("id,reg_date,service,note").gte("reg_date", ncKstDay(deps.now() - NC_MAX_DAYS * 86400000)));
  const people = await ncInChunks(cards.map((c) => c.id), (part) =>
    deps.db.from("nf_people").select("id,card_id,seq,name,relation,helper_id,stopped_at,cert_no,target,gender,birth,birth_lunar,phone,tel,baptized").in("card_id", part));
  return { cards, people };
}
// 「수료완료」는 done_on 하나. 예전에 따로 있던 「등록완료」(registered_on) 줄은 수료완료로 읽는다.
const ncOut = (c) => ({ learningOn: (c && c.learning_on) || "", classOn: (c && c.class_on) || "", doneOn: (c && (c.done_on || c.registered_on)) || "", stoppedOn: (c && c.stopped_on) || "" });

async function nfCheckList(b, deps, who) {
  const me = await ncMyName(deps, who);
  const { cards, people } = await ncPeople(deps);
  const helpers = await ncInChunks([...new Set(people.map((p) => p.helper_id).filter(Boolean))], (part) =>
    deps.db.from("nf_helpers").select("id,name").in("id", part));
  const helperOf = new Map(helpers.map((h) => [h.id, h.name]));
  const guides = await ncInChunks(cards.map((c) => c.id), (part) =>
    deps.db.from("nf_guides").select("card_id,seq,name,mok,phone").in("card_id", part));
  const checks = await ncInChunks(people.map((p) => p.id), (part) =>
    deps.db.from("nf_app_checks").select("person_id,learning_on,done_on,class_on,registered_on,stopped_on").in("person_id", part));
  const checkOf = new Map(checks.map((c) => [c.person_id, c]));
  const families = cards.sort((a, z) => (a.reg_date < z.reg_date ? 1 : a.reg_date > z.reg_date ? -1 : 0)).map((c) => {
    const members = people.filter((p) => p.card_id === c.id).sort((x, y) => (x.seq || 0) - (y.seq || 0));
    const mine = guides.filter((g) => g.card_id === c.id).sort((x, y) => x.seq - y.seq);
    return {
      regDate: c.reg_date, service: c.service || "", note: c.note || "",
      guides: mine.map((g) => g.name), guideInfo: mine.map((g) => ({ name: g.name, mok: g.mok || "", phone: g.phone || "" })),
      people: members.map((p) => ({ id: p.id, name: p.name, relation: p.relation || "", helper: helperOf.get(p.helper_id) || "", target: p.target === true,
        gender: p.gender || "", birth: p.birth || "", birthLunar: p.birth_lunar === true, phone: p.phone || "", tel: p.tel || "", baptized: p.baptized || "unknown",
        family: members.filter((m) => m.id !== p.id).map((m) => ({ name: m.name, relation: m.relation || "", gender: m.gender || "", birth: m.birth || "", birthLunar: m.birth_lunar === true,
          phone: m.phone || "", tel: m.tel || "", baptized: m.baptized || "unknown" })),
        stoppedAdmin: !!p.stopped_at, certified: !!p.cert_no, ...ncOut(checkOf.get(p.id)) })),
    };
  }).filter((f) => f.people.length);
  return { ok: true, me, families };
}

async function nfCheckSet(b, deps, who) {
  const id = typeof b.person_id === "string" && NC_UUID.test(b.person_id) ? b.person_id : "";
  const known = Object.prototype.hasOwnProperty.call(NC_STATUS, b.status);
  if (!id || !known) return { ok: false, error: "bad-op" };
  const col = NC_STATUS[b.status];
  const name = await ncMyName(deps, who);
  if (!name) return { ok: false, error: "db" };
  const person = (await ncPeople(deps)).people.find((p) => p.id === id);
  if (!person) return { ok: false, error: "bad-op" };
  const old = await deps.db.from("nf_app_checks").select("person_id,learning_on,done_on,class_on,registered_on,stopped_on").eq("person_id", id).maybeSingle();
  if (old.error) return { ok: false, error: "db" };
  const now = deps.now();
  const was = old.data || {};
  // 대상이 아닌 분에게 남은 옛 수료 기록은 잠그지 않는다(어드민에서도 풀 길이 없다)
  if (person.cert_no || (person.target && (was.done_on || was.registered_on))) return { ok: false, error: "locked" };
  const row = { person_id: id, learning_on: null, done_on: null, class_on: null, registered_on: null, stopped_on: null, updated_by: name, updated_at: new Date(now).toISOString() };
  // 같은 상태를 다시 고르면 처음 날짜를 지킨다.
  if (col) row[col] = was[col] || ncKstDay(now);
  const up = await deps.db.from("nf_app_checks").upsert(row, { onConflict: "person_id" });
  if (up.error) return { ok: false, error: "db" };
  const target = b.status !== "none";
  if (target !== (person.target === true)) {
    const t = await deps.db.from("nf_people").update({ target, updated_at: new Date(now).toISOString() }).eq("id", id);
    if (t.error) return { ok: false, error: "db" };
  }
  return { ok: true, target, ...ncOut(row) };
}

// ── 등록식(2026-12-29 친구) — 지금 「통합교육」 상태인 분께 안내 카드를 보낸다. 설계 docs/superpowers/specs/2026-12-29-newfamily-invite-card-design.md
//   화면에는 카드에 적힐 것만 나간다(전화 · 생일 따위는 싣지 않는다).
const NC_KINDS = ["class", "ceremony"];
// 화면 nfStatus 가 'class' 인 분과 같은 잣대
const ncInClass = (p, c) => p.target === true && !p.stopped_at && !p.cert_no && !!c && !!c.class_on && !c.done_on && !c.registered_on && !c.stopped_on;
async function ncClassPeople(deps) {
  const { cards, people } = await ncPeople(deps);
  const checks = await ncInChunks(people.map((p) => p.id), (part) =>
    deps.db.from("nf_app_checks").select("person_id,learning_on,done_on,class_on,registered_on,stopped_on").in("person_id", part));
  const checkOf = new Map(checks.map((c) => [c.person_id, c]));
  return { cards, people, list: people.filter((p) => ncInClass(p, checkOf.get(p.id))) };
}

async function nfInviteList(b, deps, who) {
  const me = await ncMyName(deps, who);   // 섬김이 조회 칸의 처음 값
  const { cards, people, list } = await ncClassPeople(deps);
  const cardOf = new Map(cards.map((c) => [c.id, c]));
  const helpers = await ncInChunks([...new Set(list.map((p) => p.helper_id).filter(Boolean))], (part) =>
    deps.db.from("nf_helpers").select("id,name").in("id", part));
  const helperOf = new Map(helpers.map((h) => [h.id, h.name]));
  const guides = await ncInChunks([...new Set(list.map((p) => p.card_id))], (part) =>
    deps.db.from("nf_guides").select("card_id,seq,name").in("card_id", part));
  const sends = await ncInChunks(list.map((p) => p.id), (part) =>
    deps.db.from("nf_invite_sends").select("person_id,kind,sender_name,sent_at").in("person_id", part));
  const lastOf = (id, kind) => {
    const s = sends.filter((x) => x.person_id === id && x.kind === kind).sort((x, y) => (x.sent_at < y.sent_at ? 1 : -1))[0];
    return s ? { on: ncKstDay(Date.parse(s.sent_at)), by: s.sender_name } : null;
  };
  const out = list.map((p) => {
    const card = cardOf.get(p.card_id);
    const head = p.relation === "본인" ? null : people.find((m) => m.card_id === p.card_id && m.relation === "본인");
    return { id: p.id, name: p.name, regDate: card.reg_date, service: card.service || "", helper: helperOf.get(p.helper_id) || "",
      guides: guides.filter((g) => g.card_id === p.card_id).sort((x, y) => x.seq - y.seq).map((g) => g.name),
      head: head ? head.name : "", sent: { class: lastOf(p.id, "class"), ceremony: lastOf(p.id, "ceremony") } };
  }).sort((a, z) => (a.regDate < z.regDate ? 1 : a.regDate > z.regDate ? -1 : a.name.localeCompare(z.name, "ko")));
  return { ok: true, me, people: out };
}

async function nfInviteSent(b, deps, who) {
  const id = typeof b.person_id === "string" && NC_UUID.test(b.person_id) ? b.person_id : "";
  if (!id || !NC_KINDS.includes(b.kind) || !(await ncClassPeople(deps)).list.some((p) => p.id === id)) return { ok: false, error: "bad-op" };
  const name = await ncMyName(deps, who);
  if (!name) return { ok: false, error: "db" };
  const now = deps.now();
  const ins = await deps.db.from("nf_invite_sends").insert({ person_id: id, kind: b.kind, sender_name: name, sent_at: new Date(now).toISOString() });
  if (ins.error) return { ok: false, error: "db" };
  return { ok: true, on: ncKstDay(now), by: name };
}

// ── 정보 수정(2026-12-30 친구) — 생년월일 · 세례는 그분만, 인도자 · 비고는 등록카드(가족 전체). 설계 docs/superpowers/specs/2026-12-30-newfamily-info-edit-design.md
//   검사 규칙은 교회 어드민 nf-rules.ts 와 같게(날짜 · 전화 · 글자 수 · 인도자 두 분).
const NC_LIMIT = { name: 20, mok: 20, note: 500 };
const ncText = (v) => (v ?? "").toString().normalize("NFC").trim();
// 빈칸은 "" · 모양이 아니면 null
function ncPhone(v) {
  const d = ncText(v).replace(/\D/g, "");
  if (!d) return "";
  if (d.length === 11 && d.startsWith("01")) return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
  if (d.length === 10 && d.startsWith("02")) return `02-${d.slice(2, 6)}-${d.slice(6)}`;
  if (d.length === 10) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
  if (d.length === 9 && d.startsWith("02")) return `02-${d.slice(2, 5)}-${d.slice(5)}`;
  return null;
}
// 생년월일 — 숫자 8자리나 YYYY-MM-DD. 빈칸은 "" · 없는 날 · 앞날은 null
function ncBirth(v, today) {
  const t = ncText(v);
  if (!t) return "";
  const m = /^(\d{4})[-.]?(\d{2})[-.]?(\d{2})$/.exec(t);
  if (!m) return null;
  const day = `${m[1]}-${m[2]}-${m[3]}`;
  const d = new Date(day + "T00:00:00Z");
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === day && m[1] >= "1900" && day <= today ? day : null;
}
async function nfInfoSave(b, deps, who) {
  const id = typeof b.person_id === "string" && NC_UUID.test(b.person_id) ? b.person_id : "";
  if (!id || !Array.isArray(b.guides) || typeof b.note !== "string") return { ok: false, error: "bad-op" };
  const now = deps.now();
  const birth = ncBirth(b.birth, ncKstDay(now));
  if (birth === null) return { ok: false, error: "bad-birth" };
  if (!["yes", "no", "unknown"].includes(b.baptized)) return { ok: false, error: "bad-baptized" };
  const note = ncText(b.note);
  if (note.length > NC_LIMIT.note) return { ok: false, error: "too-long" };
  const guides = [];
  for (const g of b.guides) {
    const name = ncText(g && g.name), mok = ncText(g && g.mok), raw = ncText(g && g.phone);
    if (!name && !mok && !raw) continue;
    if (!name) return { ok: false, error: "bad-guide" };
    if (name.length > NC_LIMIT.name || mok.length > NC_LIMIT.mok) return { ok: false, error: "too-long" };
    const phone = ncPhone(raw);
    if (phone === null) return { ok: false, error: "bad-phone" };
    guides.push({ name, mok, phone });
  }
  if (guides.length > 2) return { ok: false, error: "bad-guide" };
  const me = await ncMyName(deps, who);
  if (!me) return { ok: false, error: "db" };
  const person = (await ncPeople(deps)).people.find((p) => p.id === id);
  if (!person) return { ok: false, error: "bad-op" };
  const stamp = new Date(now).toISOString();
  const old = (await ncRows(deps.db.from("nf_guides").select("card_id,seq,name,mok,phone,church_person_id").eq("card_id", person.card_id)))
    .slice().sort((x, y) => x.seq - y.seq);
  const changed = JSON.stringify(old.map((g) => [g.name, g.mok || "", g.phone || ""])) !== JSON.stringify(guides.map((g) => [g.name, g.mok, g.phone]));
  const card = { note, app_edited_by: me, app_edited_at: stamp, updated_at: stamp };
  if (changed) card.self_come = !guides.length;
  const c = await deps.db.from("nf_cards").update(card).eq("id", person.card_id);
  if (c.error) return { ok: false, error: "db" };
  const p = await deps.db.from("nf_people").update({ birth: birth || null, birth_lunar: birth ? b.birth_lunar === true : false, baptized: b.baptized, updated_at: stamp }).eq("id", id);
  if (p.error) return { ok: false, error: "db" };
  if (changed) {
    const del = await deps.db.from("nf_guides").delete().eq("card_id", person.card_id);
    if (del.error) return { ok: false, error: "db" };
    if (guides.length) {
      // 이름이 그대로인 분은 교인명부 연결을 지킨다
      const ins = await deps.db.from("nf_guides").insert(guides.map((g, i) => ({ card_id: person.card_id, seq: i + 1, ...g,
        church_person_id: (old.find((o) => o.name === g.name) || {}).church_person_id ?? null })));
      if (ins.error) return { ok: false, error: "db" };
    }
  }
  return { ok: true };
}

const NC_HANDLERS = { nfCheckList, nfCheckSet, nfInfoSave, nfInviteList, nfInviteSent };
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
