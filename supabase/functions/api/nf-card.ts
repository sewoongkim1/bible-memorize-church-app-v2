// 새가족 카드(2026-12-31) — 설계 docs/superpowers/specs/2026-12-31-newfamily-card-app-design.md
// ⚠️ 타입 표기 · import 를 넣지 않는다(시험이 node:vm 에서 통째로 돌린다).
// ⚠️ 저장 규칙은 교회 어드민 church-admin nf-rules.ts checkCard 와 같은 것 — 한쪽을 바꾸면 다른 쪽도.
// ⚠️ 앱에서는 카드도, 이미 있는 가족도 지우지 않는다(지우기 · 사진 · 섬김이 배정은 어드민). 사진 경로 · 섬김이 번호는 내보내지 않는다.
const NK_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const NK_SERVICES = ["1부", "2부", "3부", "찬양", "수요", "그 밖"];
const NK_LIMIT = { name: 20, relation: 10, address: 120, car: 20, note: 500, mok: 20 };
const NK_PEOPLE_MAX = 8;
export const NK_MAX_DAYS = 365;   // 고칠 수 있는 카드 — 교육현황의 목록과 같은 1년
const NK_BAD = /["\\,()|]/;
const nkDay = (ms) => new Date(ms + 9 * 3600000).toISOString().slice(0, 10);
const nkText = (v) => String(v ?? "").normalize("NFC").replace(/\s+/g, " ").trim();
const nkIsDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s + "T00:00:00Z").toISOString().slice(0, 10) === s;
// 전화 — 빈칸 "" · 모양이 아니면 null
function nkPhone(v) {
  const d = String(v ?? "").replace(/\D/g, "");
  if (!d) return "";
  if (d.length === 11 && d.startsWith("01")) return d.slice(0, 3) + "-" + d.slice(3, 7) + "-" + d.slice(7);
  if (d.length === 10 && d.startsWith("02")) return "02-" + d.slice(2, 6) + "-" + d.slice(6);
  if (d.length === 10) return d.slice(0, 3) + "-" + d.slice(3, 6) + "-" + d.slice(6);
  if (d.length === 9 && d.startsWith("02")) return "02-" + d.slice(2, 5) + "-" + d.slice(5);
  return null;
}
function nkCheck(x, today) {
  const no = (error) => ({ ok: false, error });
  const o = x && typeof x === "object" ? x : {};
  if (o.consent !== true) return no("no-consent");
  const reg = nkText(o.reg_date);
  if (!nkIsDate(reg) || reg > today) return no("bad-date");
  const service = nkText(o.service);
  if (service && !NK_SERVICES.includes(service)) return no("bad-service");
  const address = nkText(o.address), car = nkText(o.car_no), note = String(o.note ?? "").normalize("NFC").trim();
  if (address.length > NK_LIMIT.address || car.length > NK_LIMIT.car || note.length > NK_LIMIT.note) return no("too-long");
  const raw = Array.isArray(o.people) ? o.people : [];
  if (!raw.length) return no("no-name");
  if (raw.length > NK_PEOPLE_MAX) return no("too-many");
  const people = [];
  for (let i = 0; i < raw.length; i++) {
    const r = raw[i] && typeof raw[i] === "object" ? raw[i] : {};
    const name = nkText(r.name);
    if (!name) return no("no-name");
    if (NK_BAD.test(name)) return no("bad-name");
    const relation = i === 0 ? "본인" : nkText(r.relation);
    if (name.length > NK_LIMIT.name || relation.length > NK_LIMIT.relation) return no("too-long");
    const gender = nkText(r.gender);
    if (gender && gender !== "남" && gender !== "여") return no("bad-gender");
    const birth = nkText(r.birth);
    if (birth && (!nkIsDate(birth) || birth > today)) return no("bad-birth");
    const phone = nkPhone(r.phone), tel = nkPhone(r.tel);
    if (phone === null || tel === null) return no("bad-phone");
    const baptized = nkText(r.baptized) || "unknown";
    if (!["yes", "no", "unknown"].includes(baptized)) return no("bad-baptized");
    if (typeof r.target !== "boolean") return no("no-target");
    const id = nkText(r.id).toLowerCase();
    people.push({ id, row: { relation, name, gender, birth: birth || null, birth_lunar: birth ? r.birth_lunar === true : false, phone, tel, baptized, target: r.target } });
  }
  const selfCome = o.self_come === true;
  const rawGuides = Array.isArray(o.guides) ? o.guides.filter((g) => g && (nkText(g.name) || nkText(g.mok) || nkText(g.phone))) : [];
  if (selfCome && rawGuides.length) return no("self-and-guide");
  if (rawGuides.length > 2) return no("too-many");
  const guides = [];
  for (let i = 0; i < rawGuides.length; i++) {
    const name = nkText(rawGuides[i].name), mok = nkText(rawGuides[i].mok);
    if (!name) return no("bad-guide");
    if (NK_BAD.test(name) || NK_BAD.test(mok)) return no("bad-name");
    if (name.length > NK_LIMIT.name || mok.length > NK_LIMIT.mok) return no("too-long");
    const phone = nkPhone(rawGuides[i].phone);
    if (phone === null) return no("bad-phone");
    guides.push({ seq: i + 1, name, mok, phone });
  }
  return { ok: true, card: { reg_date: reg, service, address, car_no: car, note, consent: true, self_come: selfCome, draft: o.draft === true }, people, guides };
}

async function nkRows(q) {
  const r = await q;
  if (r.error) throw r.error;
  return r.data || [];
}
// 권한 줄의 계정 이름(화면이 보낸 이름은 믿지 않는다)
async function nkMyName(deps, who) {
  const acc = await deps.db.from("app_menu_access").select("user_id").eq("menu_key", "welcome").eq("kakao_key", who).maybeSingle();
  if (acc.error) throw acc.error;
  if (!acc.data) return "";
  const u = await deps.db.from("users").select("name").eq("id", acc.data.user_id).maybeSingle();
  if (u.error) throw u.error;
  return u.data ? u.data.name : "";
}
const nkSince = (deps) => nkDay(deps.now() - NK_MAX_DAYS * 86400000);
// 섬김이 이름 · 교육 상태 — 보기만(바꾸기는 환영카드 · 교육현황). 상태 차례는 화면 js/nf-check.js nfStatus 와 같다.
async function nkProgress(deps, people) {
  const ids = people.map((p) => p.id), checks = [], helpers = [];
  for (let i = 0; i < ids.length; i += 200) checks.push(...(await nkRows(deps.db.from("nf_app_checks").select("person_id,learning_on,done_on,class_on,registered_on,stopped_on").in("person_id", ids.slice(i, i + 200)))));
  const hids = [...new Set(people.map((p) => p.helper_id).filter(Boolean))];
  for (let i = 0; i < hids.length; i += 200) helpers.push(...(await nkRows(deps.db.from("nf_helpers").select("id,name").in("id", hids.slice(i, i + 200)))));
  return (p) => {
    const c = checks.find((x) => x.person_id === p.id) || {};
    const status = p.target === false ? "대상아님" : p.stopped_at || c.stopped_on ? "교육중단" : p.cert_no || c.done_on || c.registered_on ? "수료완료"
      : c.class_on ? "통합교육" : c.learning_on ? "교육중" : "교육전";
    return { helper: (helpers.find((h) => h.id === p.helper_id) || {}).name || "", status };
  };
}
const NK_CARD_COLS = "id,reg_date,service,address,car_no,note,self_come,draft,updated_at";
const NK_PERSON_COLS = "id,card_id,seq,relation,name,gender,birth,birth_lunar,phone,tel,baptized,target,helper_id,stopped_at,cert_no";

async function nfCardList(b, deps) {
  const cards = await nkRows(deps.db.from("nf_cards").select("id,reg_date,service,draft,self_come").gte("reg_date", nkSince(deps)));
  const ids = cards.map((c) => c.id), people = [];
  for (let i = 0; i < ids.length; i += 200) people.push(...(await nkRows(deps.db.from("nf_people").select("id,card_id,seq,name,gender,birth,target,helper_id,stopped_at,cert_no").in("card_id", ids.slice(i, i + 200)))));
  const guides = [];
  for (let i = 0; i < ids.length; i += 200) guides.push(...(await nkRows(deps.db.from("nf_guides").select("card_id,seq,name,mok").in("card_id", ids.slice(i, i + 200)))));
  const progress = await nkProgress(deps, people);
  const out = cards.sort((a, z) => (a.reg_date < z.reg_date ? 1 : a.reg_date > z.reg_date ? -1 : 0)).map((c) => ({
    id: c.id, regDate: c.reg_date, service: c.service || "", draft: c.draft === true,
    selfCome: c.self_come === true,
    guides: guides.filter((g) => g.card_id === c.id).sort((x, y) => x.seq - y.seq).map((g) => ({ name: g.name, mok: g.mok || "" })),
    people: people.filter((p) => p.card_id === c.id).sort((x, y) => x.seq - y.seq).map((p) => ({ relation: p.relation || "", name: p.name, gender: p.gender || "", birth: p.birth || "", ...progress(p) })),
  })).filter((c) => c.people.length).map((c) => ({ ...c, names: c.people.map((p) => p.name) }));
  return { ok: true, cards: out };
}

async function nkCard(deps, id) {
  if (!NK_UUID.test(String(id || ""))) return null;
  const c = await deps.db.from("nf_cards").select(NK_CARD_COLS).eq("id", id).gte("reg_date", nkSince(deps)).maybeSingle();
  if (c.error) throw c.error;
  return c.data || null;
}

async function nfCardGet(b, deps) {
  const c = await nkCard(deps, b.card_id);
  if (!c) return { ok: false, error: "not-found" };
  const people = (await nkRows(deps.db.from("nf_people").select(NK_PERSON_COLS).eq("card_id", c.id))).slice().sort((x, y) => x.seq - y.seq);
  const progress = await nkProgress(deps, people);
  const guides = (await nkRows(deps.db.from("nf_guides").select("seq,name,mok,phone").eq("card_id", c.id))).slice().sort((x, y) => x.seq - y.seq);
  return { ok: true, card: {
    id: c.id, base: c.updated_at, regDate: c.reg_date, service: c.service || "", address: c.address || "", carNo: c.car_no || "",
    note: c.note || "", selfCome: c.self_come === true, draft: c.draft === true,
    people: people.map((p) => ({ id: p.id, relation: p.relation || "", name: p.name, gender: p.gender || "", birth: p.birth || "", birthLunar: p.birth_lunar === true,
      phone: p.phone || "", tel: p.tel || "", baptized: p.baptized || "unknown", target: p.target === true, ...progress(p) })),
    guides: guides.map((g) => ({ name: g.name, mok: g.mok || "", phone: g.phone || "" })),
  } };
}

// 같은 분인지 — 이름 + 전화 뒷자리 4(전화가 없으면 묻지 않는다)
const nkDupKey = (name, phone) => { const d = String(phone || "").replace(/\D/g, ""); return d ? nkText(name).replace(/\s+/g, "") + "|" + d.slice(-4) : ""; };

async function nfCardSave(b, deps, who) {
  const now = deps.now();
  const chk = nkCheck(b, nkDay(now));
  if (!chk.ok) return chk;
  const me = await nkMyName(deps, who);
  if (!me) return { ok: false, error: "db" };
  const cardId = b.card_id ? String(b.card_id) : "";
  let before = [], stampWas = "";
  if (cardId) {
    const c = await nkCard(deps, cardId);
    if (!c) return { ok: false, error: "not-found" };
    if (!b.base || Date.parse(b.base) !== Date.parse(c.updated_at)) return { ok: false, error: "changed" };
    stampWas = c.updated_at;
    before = await nkRows(deps.db.from("nf_people").select("id").eq("card_id", cardId));
  }
  const had = new Set(before.map((p) => p.id));
  const sent = chk.people.filter((p) => p.id);
  // 남의 카드의 사람 번호 · 같은 번호 두 번 · 있던 분을 뺀 몸통은 받지 않는다
  if (sent.some((p) => !had.has(p.id)) || new Set(sent.map((p) => p.id)).size !== sent.length || sent.length !== had.size) return { ok: false, error: "bad-op" };

  if (b.force !== true) {
    const fresh = chk.people.filter((p) => !p.id).map((p) => ({ name: p.row.name, key: nkDupKey(p.row.name, p.row.phone) })).filter((x) => x.key);
    if (fresh.length) {
      const same = await nkRows(deps.db.from("nf_people").select("name,phone,card_id").in("name", [...new Set(fresh.map((x) => x.name))]));
      const keys = new Set(fresh.map((x) => x.key));
      if (same.some((r) => keys.has(nkDupKey(r.name, r.phone)) && r.card_id !== cardId)) return { ok: false, error: "dup" };
    }
  }

  const stamp = new Date(now).toISOString();
  const row = { ...chk.card, app_edited_by: me, app_edited_at: stamp, updated_at: stamp };
  let id = cardId;
  if (id) {
    const up = await deps.db.from("nf_cards").update(row).eq("id", id).eq("updated_at", stampWas).select("id");
    if (up.error) return { ok: false, error: "db" };
    if (!up.data || !up.data.length) return { ok: false, error: "changed" };
  } else {
    const ins = await deps.db.from("nf_cards").insert(row).select("id").single();
    if (ins.error) return { ok: false, error: "db" };
    id = ins.data.id;
  }
  try {
    for (let i = 0; i < chk.people.length; i++) {
      const p = chk.people[i];
      const r = p.id
        ? await deps.db.from("nf_people").update({ ...p.row, seq: i + 1, updated_at: stamp }).eq("id", p.id).eq("card_id", id)
        : await deps.db.from("nf_people").insert({ ...p.row, card_id: id, seq: i + 1, updated_at: stamp });
      if (r.error) throw r.error;
    }
    const old = await nkRows(deps.db.from("nf_guides").select("seq,name,mok,phone,church_person_id").eq("card_id", id));
    const flat = (list) => JSON.stringify(list.slice().sort((x, y) => x.seq - y.seq).map((g) => [g.name, g.mok || "", g.phone || ""]));
    if (flat(old) !== flat(chk.guides)) {
      const del = await deps.db.from("nf_guides").delete().eq("card_id", id);
      if (del.error) throw del.error;
      if (chk.guides.length) {
        // 이름이 그대로인 분은 교인명부 연결을 지킨다
        const g = await deps.db.from("nf_guides").insert(chk.guides.map((x) => ({ card_id: id, ...x,
          church_person_id: (old.find((o) => o.name === x.name) || {}).church_person_id ?? null })));
        if (g.error) throw g.error;
      }
    }
  } catch (e) {
    // 새 카드가 반쯤 들어갔으면 통째로 걷는다(사람 · 인도자는 카드를 따라 지워진다)
    if (!cardId) await deps.db.from("nf_cards").delete().eq("id", id);
    throw e;
  }
  return { ok: true, card_id: id };
}

const NK_HANDLERS = { nfCardList, nfCardGet, nfCardSave };
export async function nfCardAction(name, b, deps) {
  const fn = Object.prototype.hasOwnProperty.call(NK_HANDLERS, name) ? NK_HANDLERS[name] : null;
  if (!fn) return { ok: false, error: "bad-op" };
  try {
    const body = b && typeof b === "object" ? b : {};
    const g = await deps.guard(body);
    if (!g.ok) return { ok: false, error: g.error };
    return await fn(body, deps, g.who);
  } catch (_) { return { ok: false, error: "db" }; }
}
