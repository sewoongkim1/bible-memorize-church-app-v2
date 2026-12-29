// 암송앱 메뉴 권한(2026-12-29) — 설계 docs/superpowers/specs/2026-12-29-app-menu-access-design.md
// ⚠️ 타입 표기 · import 를 넣지 않는다 — tests/menu-access.test.cjs 가 파일을 통째로 node:vm 에서 돌린다.
// ⚠️ user_id · kakao_key · 회원번호는 어떤 응답에도 싣지 않는다. 카카오 연결을 끊는 주소는 부르지 않는다.
export const MA_ACTION_NAMES = ["menuList", "menuAuthStart", "menuAuthFinish", "menuState", "menuRequest", "menuTestData"];
export const MA_DEVICE_DAYS = 30;
export const MA_STATE_TTL_MS = 15 * 60 * 1000;
const MA_KAUTH = "https://kauth.kakao.com";
const MA_KAPI = "https://kapi.kakao.com";
const MA_FORM = { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" };

const maKey = (v) => (typeof v === "string" && /^[a-z][a-z0-9-]{0,29}$/.test(v) ? v : "");
const maNonce = (v) => (typeof v === "string" && /^[0-9a-f]{32}$/.test(v) ? v : "");
const maToken = (v) => (typeof v === "string" && /^[0-9a-f]{64}$/.test(v) ? v : "");

function maConf(env) {
  const g = (k) => String(env(k) || "").trim();
  const c = { rest: g("KAKAO_MEMO_REST_KEY"), secret: g("KAKAO_MEMO_CLIENT_SECRET"), redirect: g("KAKAO_MEMO_REDIRECT"), key: g("MENU_ACCESS_SECRET") };
  return c.rest && c.secret && c.redirect && c.key.length >= 32 ? c : null;
}
async function maHmac(key, msg) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(msg)));
  return Array.from(sig).map((x) => x.toString(16).padStart(2, "0")).join("");
}
// state = "mn.{base64url JSON}.{HMAC}" — 안에는 메뉴 이름 · nonce 해시 · 만든 때뿐(사람 정보 없음)
export async function maSealState(st, key) {
  const body = btoa(JSON.stringify({ m: st.menu, n: await maHmac(key, "nonce|" + st.nonce), iat: st.iat }))
    .split("+").join("-").split("/").join("_").split("=").join("");
  return "mn." + body + "." + await maHmac(key, "state|" + body);
}
export async function maOpenState(s, key, now, nonce) {
  const bad = { error: "bad-state" };
  const p = typeof s === "string" && s.length < 600 ? s.split(".") : [];
  if (p.length !== 3 || p[0] !== "mn" || p[2] !== await maHmac(key, "state|" + p[1])) return bad;
  let o = null;
  try { o = JSON.parse(atob(p[1].split("-").join("+").split("_").join("/"))); } catch (_) { return bad; }
  if (!o || !maKey(o.m) || typeof o.iat !== "number") return bad;
  if (now - o.iat > MA_STATE_TTL_MS) return { error: "expired" };
  if (!maNonce(nonce) || o.n !== await maHmac(key, "nonce|" + nonce)) return { error: "other-device" };
  return { menu: o.m };
}

// 문 값 — 읽기에 실패하면 닫힘
async function maDoor(deps) {
  const r = await deps.db.from("app_config").select("value").eq("key", "menuAccess").maybeSingle();
  const v = !r.error && r.data ? r.data.value : "";
  return v === "on" || v === "test" ? v : "";
}
async function maTester(deps, uid) {
  if (!uid) return false;
  try { return (await deps.ministryTesterIds()).has(uid); } catch (_) { return false; }
}
async function maOpen(deps, uid) {
  const d = await maDoor(deps);
  return d === "on" || (d === "test" && await maTester(deps, uid));
}
async function maMenu(deps, key, uid) {
  if (!maKey(key)) return null;
  const r = await deps.db.from("app_menus").select("key,label,test_only").eq("key", key).maybeSingle();
  if (r.error || !r.data) return null;
  return r.data.test_only && !(await maTester(deps, uid)) ? null : r.data;
}
// 확인을 마친 기기 → kakao_key(없거나 30일이 지났으면 "")
async function maWho(deps, conf, token) {
  if (!maToken(token)) return "";
  const r = await deps.db.from("app_menu_devices").select("kakao_key,created_at").eq("token_hash", await maHmac(conf.key, "dev|" + token)).maybeSingle();
  if (r.error || !r.data) return "";
  return deps.now() - Date.parse(r.data.created_at) > MA_DEVICE_DAYS * 86400000 ? "" : r.data.kakao_key;
}
async function maStatus(deps, key, who) {
  const r = await deps.db.from("app_menu_access").select("status").eq("menu_key", key).eq("kakao_key", who).maybeSingle();
  if (r.error) throw r.error;
  return r.data ? r.data.status : "";
}

// 권한 메뉴의 모든 데이터 액션 첫 줄. 모르면 막는다.
// ⚠️ 통과 값의 who(kakao_key)는 서버 안에서만 쓴다 — 이 값을 그대로 응답으로 돌려주지 말 것.
export async function maGuard(b, key, deps) {
  const uid = deps.storeUid(b.user_id);
  if (!(await maOpen(deps, uid))) return { ok: false, error: "closed" };
  const conf = maConf(deps.env);
  if (!conf) return { ok: false, error: "closed" };
  const who = await maWho(deps, conf, b.menu_device);
  if (!who) return { ok: false, error: "verify" };
  return (await maStatus(deps, key, who)) === "active" ? { ok: true, who } : { ok: false, error: "denied" };
}

async function menuList(b, deps) {
  const uid = deps.storeUid(b.user_id);
  if (!(await maOpen(deps, uid))) return { ok: true, menus: [] };
  const r = await deps.db.from("app_menus").select("key,label,sort,test_only").order("sort");
  if (r.error) return { ok: false, error: "db" };
  const tester = await maTester(deps, uid);
  return { ok: true, menus: (r.data || []).filter((m) => tester || !m.test_only).map((m) => ({ key: m.key, label: m.label })) };
}
async function menuAuthStart(b, deps) {
  const uid = deps.storeUid(b.user_id);
  if (!(await maOpen(deps, uid))) return { ok: false, error: "closed" };
  const conf = maConf(deps.env);
  if (!conf) return { ok: false, error: "no-key" };
  const nonce = maNonce(b.nonce);
  if (!nonce || !(await maMenu(deps, b.menu, uid))) return { ok: false, error: "bad-op" };
  const state = await maSealState({ menu: b.menu, nonce, iat: deps.now() }, conf.key);
  const q = new URLSearchParams({ response_type: "code", client_id: conf.rest, redirect_uri: conf.redirect, state });
  return { ok: true, url: MA_KAUTH + "/oauth/authorize?" + q.toString() };
}
async function maKakao(deps, url, init) {
  try {
    const res = await deps.fetch(url, Object.assign({ signal: AbortSignal.timeout(8000) }, init));
    return res.status === 200 ? await res.json() : null;
  } catch (_) { return null; }
}
// 콜백에는 user_id 가 없다 — 문이 아주 닫혔는지만 본다. 토큰은 「누구인지」일 뿐 권한은 maGuard 가 따로 본다.
async function menuAuthFinish(b, deps) {
  if (!(await maDoor(deps))) return { ok: false, error: "closed" };
  const conf = maConf(deps.env);
  if (!conf) return { ok: false, error: "no-key" };
  const s = await maOpenState(b.state, conf.key, deps.now(), b.nonce);
  if (s.error) return { ok: false, error: s.error };
  const code = typeof b.code === "string" ? b.code : "";
  if (!code) return { ok: false, error: "exchange" };
  const form = "grant_type=authorization_code&client_id=" + encodeURIComponent(conf.rest) +
    "&redirect_uri=" + encodeURIComponent(conf.redirect) + "&code=" + encodeURIComponent(code) +
    "&client_secret=" + encodeURIComponent(conf.secret);
  const t = await maKakao(deps, MA_KAUTH + "/oauth/token", { method: "POST", headers: MA_FORM, body: form });
  if (!t || !t.access_token) return { ok: false, error: "exchange" };
  const me = await maKakao(deps, MA_KAPI + "/v2/user/me?property_keys=" + encodeURIComponent('["has_signed_up"]'),
    { method: "GET", headers: { Authorization: "Bearer " + t.access_token } });
  const id = me ? Number(me.id) : NaN;
  if (!Number.isSafeInteger(id) || id <= 0) return { ok: false, error: "exchange" };
  const who = await maHmac(conf.key, "kakao|" + id);
  const token = Array.from(crypto.getRandomValues(new Uint8Array(32))).map((x) => x.toString(16).padStart(2, "0")).join("");
  await deps.db.from("app_menu_devices").delete().lt("created_at", new Date(deps.now() - MA_DEVICE_DAYS * 86400000).toISOString());
  const ins = await deps.db.from("app_menu_devices").insert({ kakao_key: who, token_hash: await maHmac(conf.key, "dev|" + token), created_at: new Date(deps.now()).toISOString() });
  if (ins.error) return { ok: false, error: "db" };
  return { ok: true, token, menu: s.menu };
}
async function menuState(b, deps) {
  const uid = deps.storeUid(b.user_id);
  if (!(await maOpen(deps, uid)) || !(await maMenu(deps, b.menu, uid))) return { ok: false, error: "closed" };
  const conf = maConf(deps.env);
  if (!conf) return { ok: false, error: "no-key" };
  const who = await maWho(deps, conf, b.menu_device);
  if (!who) return { ok: true, state: "verify" };
  const st = await maStatus(deps, b.menu, who);
  return { ok: true, state: st === "active" ? "ok" : st || "none" };
}
async function menuRequest(b, deps) {
  const uid = deps.storeUid(b.user_id);
  if (!uid) return { ok: false, error: "no-user" };
  const cur = await menuState(b, deps);
  if (!cur.ok || cur.state !== "none") return cur;
  if (!(await deps.lifeDeviceOk(uid, b.device))) return { ok: false, error: "pin-needed" };   // 남의 이름으로 요청하지 못하게
  const conf = maConf(deps.env);
  const who = await maWho(deps, conf, b.menu_device);
  const ins = await deps.db.from("app_menu_access").insert({ menu_key: b.menu, kakao_key: who, user_id: uid, status: "pending" });
  if (ins.error) return { ok: false, error: "db" };
  return { ok: true, state: "pending" };
}
async function menuTestData(b, deps) {
  const g = await maGuard(b, "test", deps);
  return g.ok ? { ok: true, message: "권한이 확인됐어요" } : g;
}

const MA_HANDLERS = { menuList, menuAuthStart, menuAuthFinish, menuState, menuRequest, menuTestData };
export async function maAction(name, b, deps) {
  const fn = Object.prototype.hasOwnProperty.call(MA_HANDLERS, name) ? MA_HANDLERS[name] : null;
  if (!fn) return { ok: false, error: "bad-op" };
  try { return await fn(b && typeof b === "object" ? b : {}, deps); } catch (_) { return { ok: false, error: "db" }; }
}
