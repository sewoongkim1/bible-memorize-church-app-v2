// ============================================================
// 📝 헌금내역조회동의서(2026-12-11) — api 의 한 영역
//   설계 docs/superpowers/specs/2026-12-11-offering-consent-design.md · SQL supabase/offering_consent.sql
//   액션 셋(ocVisible · ocStatus · ocSubmit)은 index.ts 의 switch 가 ocAction 으로 넘긴다. 「제출 취소」(ocCancel)는 없다(친구 2026-12-11).
//   명단(성명·교구·목장)에 든 교구 계정에게만 메뉴가 뜬다 — 명단이 곧 문이다. 받는 기간은 app_config 키 offeringConsent.
//   맞대기(oc_key)는 SQL 한 곳에서만 줄인다 — 여기서는 users 줄의 name · gu · mok 를 oc_roster_find 에 그대로 넘긴다.
//   ⚠️ 파일 전체를 타입 표기 없는 JS 문법으로 쓴다 — tests/oc-api.test.cjs 가 파일을 통째로 node:vm 에 올린다(Deno 는 .ts 로 읽어도 그대로 돈다).
//   ⚠️ index.ts 를 들여오지 않는다(들머리와 고리 — tests/api-split.test.cjs). import 도 없다 — 도우미는 OC_DEPS 로 받는다.
//   ⚠️ 역슬래시 문자를 한 글자도 쓰지 않는다 — 정규식 대신 글자 코드로 거른다(껍데기를 거쳐 풀린 적이 있다 — ministry-view.ts 머리).
//   ⚠️ 화면이 보낸 이름 · 소속은 쓰지 않는다 — user_id 로 users 줄을 꺼내 맞댄다. 응답에 user_id 를 싣지 않는다(동의 기록에도 없다 — by_key 는 identity_key).
//   ⚠️ 확인 번호(lifeError)는 ocStatus · ocSubmit 만 본다. ocVisible 은 첫 화면 단추용이라 안 본다(돌려주는 것이 show 하나뿐).
// ============================================================

// ── 헌금내역조회동의서 — 순수 함수 (여기부터) ──
//   tests/oc-api.test.cjs 가 이 구간만 잘라(export 를 떼고) node:vm 에서 돌린다 — 타입 표기 · import 를 넣지 말 것.
//   ⚠️ OC_FORM_VER 는 화면 js/offering-consent.js 의 같은 이름 상수와 글자까지 같아야 한다 — 동의서 문구를 고치면 둘을 함께 올린다
//      (옛 화면이 옛 문구로 내지 못하게 서버가 old-form 으로 막는다).
export const OC_FORM_VER = "2026-12-v2";   // v2(2026-12-11 친구): 동의서 두 줄 이름을 짧게(목적 · 범위) · 귀중 자리 — 앱 js/offering-consent.js 와 글자까지 같아야 한다
export const OC_CONFIG_KEY = "offeringConsent";

// 전화번호 맞춤 — 숫자만 세어 10~11자리이고 01 로 시작하면 010-1234-5678 / 011-123-4567 꼴, 아니면 null
export function ocPhoneNorm(s) {
  if (typeof s !== "string") return null;
  let d = "";
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 48 && c <= 57) d += s.charAt(i);
  }
  if (d.length !== 10 && d.length !== 11) return null;
  if (d.slice(0, 2) !== "01") return null;
  if (d.length === 11) return d.slice(0, 3) + "-" + d.slice(3, 7) + "-" + d.slice(7);
  return d.slice(0, 3) + "-" + d.slice(3, 6) + "-" + d.slice(6);
}

// YYYY-MM-DD 꼴인가(글자 코드로 — 정규식 역슬래시를 안 쓴다)
function ocIsYmd(s) {
  if (typeof s !== "string" || s.length !== 10) return false;
  for (let i = 0; i < 10; i++) {
    const c = s.charCodeAt(i);
    if (i === 4 || i === 7) { if (c !== 45) return false; }
    else if (c < 48 || c > 57) return false;
  }
  return true;
}

// 받는 기간 안인가 — value 는 app_config 의 {"open","close"}(객체 또는 JSON 문자열) · todayYmd 는 KST 날짜 · 양 끝 포함.
//   설정이 없거나 꼴이 틀리거나 닫는 날이 여는 날보다 앞이면 닫힘(모르면 닫는다).
export function ocOpenNow(value, todayYmd) {
  let v = value;
  if (typeof v === "string") { try { v = JSON.parse(v); } catch (_) { return false; } }
  if (!v || typeof v !== "object") return false;
  if (!ocIsYmd(v.open) || !ocIsYmd(v.close) || !ocIsYmd(todayYmd)) return false;
  if (v.close < v.open) return false;
  return v.open <= todayYmd && todayYmd <= v.close;
}

// 「믿음교구 99목장」 — 계정 값 그대로 보여 주되 끝 글자는 두 번 안 붙인다
export function ocSoText(gu, mok) {
  let g = String(gu == null ? "" : gu).trim();
  let m = String(mok == null ? "" : mok).trim();
  if (g && !g.endsWith("교구")) g += "교구";
  if (m && !m.endsWith("목장")) m += "목장";
  return [g, m].filter(Boolean).join(" ");
}
// ── 헌금내역조회동의서 — 순수 함수 (여기까지) ──

// ── 헌금내역조회동의서 — 처리 함수 ──
export const OC_ACTION_NAMES = ["ocVisible", "ocStatus", "ocSubmit"];

// user_id → users 줄 · 기간 · 명단 줄 id. (확인 번호는 여기서 안 본다 — 부르는 쪽이 먼저 본다)
async function ocContext(b, deps) {
  const uid = deps.storeUid(b.user_id);
  if (!uid) return { error: "no-user" };
  const u = await deps.db.from("users").select("id,type,gu,mok,name,identity_key").eq("id", uid).maybeSingle();
  if (u.error) throw u.error;
  if (!u.data) return { error: "no-user" };
  const c = await deps.db.from("app_config").select("value").eq("key", OC_CONFIG_KEY).maybeSingle();
  if (c.error) throw c.error;
  const open = ocOpenNow(c.data ? c.data.value : null, deps.kstToday());
  let rid = null;
  if (open && u.data.type === "교구") {
    const f = await deps.db.rpc("oc_roster_find", { p_name: u.data.name || "", p_gu: u.data.gu || "", p_mok: u.data.mok || "" });
    if (f.error) throw f.error;
    rid = f.data == null ? null : f.data;
  }
  return { user: u.data, open, rid };
}

// 한 줄 기록 → 응답 꼴. 앱으로 낸 줄은 「낸 계정(mine)」일 때만 전화번호를 준다 — 다른 계정이면 번호를 통째로 가린다
//   (뒷자리 넷은 그 분의 교회 생활 확인 번호다). 낸 계정 = by_key 가 이 계정 identity_key 이거나, 계정 고치기 · 합치기로 키가 바뀐 같은 분
//   (user_identity_aliases 에서 by_key 의 user_id 가 이 계정). 종이 기록은 번호가 원래 없어 따지지 않는다. by_key 는 응답에 싣지 않는다.
async function ocRecord(deps, rid, user) {
  const r = await deps.db.from("offering_consent_records").select("via,phone,submitted_at,by_key").eq("roster_id", rid).maybeSingle();
  if (r.error) throw r.error;
  if (!r.data) return null;
  const via = r.data.via;
  let mine = true;
  if (via === "app") {
    const by = String(r.data.by_key || "");
    mine = by !== "" && by === String((user && user.identity_key) || "");
    if (!mine && by !== "" && user && user.id) {
      const a = await deps.db.from("user_identity_aliases").select("user_id").eq("identity_key", by).maybeSingle();
      if (a.error) throw a.error;
      mine = !!(a.data && a.data.user_id === user.id);
    }
  }
  return { via, at: new Date(r.data.submitted_at).toISOString(), phone: via === "app" && !mine ? "" : (r.data.phone || ""), mine };
}

// 확인 번호 → 계정 · 기간 · 명단 차례로 거른다. 통과하면 { ctx } · 아니면 { error }
async function ocGuard(b, deps) {
  const le = await deps.lifeError(b);
  if (le) return { error: le };
  const ctx = await ocContext(b, deps);
  if (ctx.error) return { error: ctx.error };
  if (!ctx.open) return { error: "closed" };
  if (ctx.rid == null) return { error: "not-listed" };
  return { ctx };
}

async function ocVisible(b, deps) {
  const ctx = await ocContext(b, deps);
  if (ctx.error) return { ok: false, error: ctx.error };
  return { ok: true, show: ctx.open && ctx.rid != null };
}

async function ocStatus(b, deps) {
  const g = await ocGuard(b, deps);
  if (g.error) return { ok: false, error: g.error };
  const { user, rid } = g.ctx;
  return {
    ok: true, open: true,
    who: { name: String(user.name || ""), so: ocSoText(user.gu, user.mok) },
    record: await ocRecord(deps, rid, user),
    formVer: OC_FORM_VER,
  };
}

// 앱으로 낸다 — 한 사람 한 줄. 이미 줄이 있으면 덮어쓰지 않는다(insert … on conflict (roster_id) do nothing → 다시 읽기).
//   두 번 눌림 · 통신 재시도 · 같은 분의 두 기기가 겹쳐도 먼저 든 줄이 남고, 그 줄을 그대로 돌려준다(at · phone 이 처음 그대로).
//   그 줄이 종이(담당자 「종이로 받음」)면 paper-done. 「제출 취소」는 없다 — 거두기 · 번호 고치기는 선관위 「빼기」 뒤 다시 내시게.
async function ocSubmit(b, deps) {
  const g = await ocGuard(b, deps);
  if (g.error) return { ok: false, error: g.error };
  const { user, rid } = g.ctx;
  if (b.formVer !== OC_FORM_VER) return { ok: false, error: "old-form" };
  if (b.agree !== true) return { ok: false, error: "need-agree" };
  const phone = ocPhoneNorm(b.phone);
  if (!phone) return { ok: false, error: "bad-phone" };
  const ins = await deps.db.from("offering_consent_records").upsert(
    { roster_id: rid, via: "app", phone, form_ver: OC_FORM_VER, by_key: String(user.identity_key || "") },
    { onConflict: "roster_id", ignoreDuplicates: true });   // submitted_at 은 DB 가 넣는다(default now()) — 동의 일시는 서버 시각
  if (ins.error) throw ins.error;
  const rec = await ocRecord(deps, rid, user);
  if (!rec) return { ok: false, error: "not-listed" };     // 그사이 명단에서 빠졌다(기록도 cascade)
  if (rec.via === "paper") return { ok: false, error: "paper-done" };
  return { ok: true, record: rec };
}

// 이름 → 처리 함수. ⚠️ OC_ACTION_NAMES 와 같은 열이어야 한다 — tests/oc-api.test.cjs ④⑤ 가 맞댄다.
const OC_HANDLERS = { ocVisible, ocStatus, ocSubmit };

export async function ocAction(name, b, deps) {
  const fn = Object.prototype.hasOwnProperty.call(OC_HANDLERS, name) ? OC_HANDLERS[name] : null;
  if (!fn) return { ok: false, error: "bad-op" };
  return await fn(b && typeof b === "object" ? b : {}, deps);
}
// ── 헌금내역조회동의서 — 처리 함수 (끝) ──
