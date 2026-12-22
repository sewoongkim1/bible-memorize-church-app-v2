// 🧑‍🤝‍🧑 성경 인물 찾기(2026-12-22 · 문 peopleVisible 은 app.js · 필요할 때 받는다 — LAZY_JS.people)
//   자료 files/bible-people.json(500명 · tools/people-data-gen.py) — 이름 · 가족 · 나오는 구절 번호만. ⚠️ 개역개정 본문은 싣지 않는다.
//   자료 출처(Theographic · CC BY-SA 4.0)를 화면 아래에 밝힌다 — 지우지 말 것(라이선스 조건).
//   서버를 부르지 않는다(받은 뒤에는 오프라인도 된다) · 새로 모으는 개인정보 없음 · 검색어도 밖으로 안 나간다.
var PP_BOOKS = "창 출 레 민 신 수 삿 룻 삼상 삼하 왕상 왕하 대상 대하 스 느 에 욥 시 잠 전 아 사 렘 애 겔 단 호 욜 암 옵 욘 미 나 합 습 학 슥 말 마 막 눅 요 행 롬 고전 고후 갈 엡 빌 골 살전 살후 딤전 딤후 딛 몬 히 약 벧전 벧후 요일 요이 요삼 유 계".split(" ");
var ppData = null, ppById = {}, ppTick = 0;
function ppLoad(force) {
  if (ppData && !force) return Promise.resolve("ok");
  return fetch("files/bible-people.json", { cache: "no-cache" }).then((r) => { if (!r.ok) throw new Error("http"); return r.json(); }).then((d) => {
    ppData = d.p; ppById = {}; ppData.forEach((p) => { ppById[p.id] = p; });
    ppData.forEach((p) => { p._k = ppNorm([p.ko, p.en].concat(p.al || [], p.alt || []).join(" ")); p._kn = ppNorm(p.ko); });
    return "ok";
  }).catch(() => "fail");
}
function ppNorm(s) { return String(s || "").toLowerCase().replace(/\s+/g, ""); }
function ppEsc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
// 구절 번호(책*1000000+장*1000+절) → 「창 11:26-29」 같은 묶음. 한 책 안에서 이어진 절만 묶는다.
function ppRefs(codes) {
  const out = []; let i = 0;
  while (i < codes.length) {
    const c = codes[i], b = Math.floor(c / 1e6), ch = Math.floor(c / 1e3) % 1e3; let v = c % 1e3, j = i;
    while (j + 1 < codes.length && codes[j + 1] === codes[j] + 1) j++;   // 같은 장의 다음 절만(장이 바뀌면 번호가 1000 건너뛴다)
    const endV = codes[j] % 1e3;
    out.push({ b, text: PP_BOOKS[b - 1] + " " + ch + ":" + v + (j > i ? "-" + endV : "") });
    i = j + 1;
  }
  return out;
}
function ppSearch(q) {
  const k = ppNorm(q);
  if (!k) return ppData.slice(0, 40);   // 비었으면 많이 나오는 분 먼저
  const a = [], b = [];
  ppData.forEach((p) => { if (p._kn.indexOf(k) === 0) a.push(p); else if (p._k.indexOf(k) >= 0) b.push(p); });
  return a.concat(b).slice(0, 80);
}
function ppHint(p) {   // 같은 이름 가르는 줄 — 아버지 · 없으면 첫 구절
  const f = p.f && ppById[p.f];
  const bits = [p.en, f ? f.ko + "의 아들·딸" : ""].filter(Boolean);
  return bits.join(" · ") + " · 구절 " + p.n + "개";
}
function renderPeopleHome(preQ) {
  const app = document.getElementById("app"), u = loadUser();
  app.innerHTML = `
    <div class="pp-screen">
      <div class="nv-head"><h2 class="nv-title">🧑‍🤝‍🧑 성경 인물 찾기</h2>
        <p class="nv-lead">이름을 쓰면 그 분의 가족과 성경에 나오는 곳(장절)을 찾아 드려요.</p></div>
      <input id="pp-q" class="pp-q" type="search" inputmode="search" autocomplete="off" placeholder="예: 다윗 · 아브라함 · 바울" aria-label="인물 이름 검색" value="${ppEsc(preQ || "")}">
      <div class="pp-tree-go"><span class="pp-sub">족보 바로가기</span>${PP_TREES.map((t) => `<button class="pp-chip" data-tree="${t.id}" data-mode="${t.mode}">${t.label}</button>`).join("")}</div>
      <div id="pp-list" class="pp-list"><p class="vl-empty">불러오는 중…</p></div>
      <p class="pp-credit">인물 자료: Theographic Bible Metadata (CC BY-SA 4.0). 한글 이름은 개역개정을 따랐어요.</p>
      <button class="home-fab" id="pp-home" aria-label="첫 화면으로">${homeFabLabel(u, false)}</button>
    </div>`;
  window.scrollTo(0, 0);
  const my = ++ppTick;
  document.getElementById("pp-home").addEventListener("click", () => { renderSummary(); });
  app.querySelectorAll("[data-tree]").forEach((b) => b.addEventListener("click", () => ppLoad().then((st) => {
    if (st === "ok") renderPpTree(b.dataset.tree, b.dataset.mode, ""); else appAlert("지금 불러올 수 없어요. 통신 상태를 보고 다시 눌러 주세요.");
  })));
  ppLoad().then((st) => {
    if (my !== ppTick) return;
    const box = document.getElementById("pp-list"); if (!box) return;
    if (st !== "ok") {
      box.innerHTML = `<p class="vl-empty">지금 불러올 수 없어요. 통신 상태를 보고 다시 눌러 주세요.</p><button class="summary-help" id="pp-retry">다시 불러오기</button>`;
      document.getElementById("pp-retry").addEventListener("click", () => renderPeopleHome(preQ));
      return;
    }
    const inp = document.getElementById("pp-q");
    const draw = () => {
      const r = ppSearch(inp.value), q = inp.value.trim();
      box.innerHTML = r.length ? (q ? "" : `<p class="pp-sub">성경에 많이 나오는 분</p>`) + r.map((p) => `<button class="pp-row" data-id="${ppEsc(p.id)}"><span class="pp-name">${ppEsc(p.ko)}</span><span class="pp-meta">${ppEsc(ppHint(p))}</span></button>`).join("")
        : `<p class="vl-empty">찾는 분이 없어요. 이 자료에는 성경에 많이 나오는 500분만 들어 있어요.</p>`;
    };
    inp.addEventListener("input", draw);
    box.addEventListener("click", (e) => { const b = e.target.closest(".pp-row"); if (b) renderPersonDetail(b.dataset.id, inp.value); });
    draw();
  });
}
function ppRel(label, ids) {
  const l = (ids || []).map((i) => ppById[i]).filter(Boolean);
  if (!l.length) return "";
  return `<div class="pp-rel"><span class="pp-rel-l">${label}</span>${l.map((p) => `<button class="pp-chip" data-id="${ppEsc(p.id)}">${ppEsc(p.ko)}</button>`).join("")}</div>`;
}
function renderPersonDetail(id, backQ) {
  const p = ppById[id]; if (!p) return renderPeopleHome(backQ);
  const u = loadUser(), app = document.getElementById("app"), refs = ppRefs(p.v), byBook = {};
  refs.forEach((r) => { (byBook[r.b] = byBook[r.b] || []).push(r.text); });
  const alias = [p.en].concat(p.al || [], p.alt || []).filter(Boolean).join(" · ");
  app.innerHTML = `
    <div class="pp-screen">
      <button class="pp-back" id="pp-back">← 목록으로</button>
      <div class="nv-head"><h2 class="nv-title">${ppEsc(p.ko)}</h2><p class="nv-lead">${ppEsc(alias)}${p.g === "F" ? " · 여성" : p.g === "M" ? " · 남성" : ""}</p></div>
      ${ppRel("아버지", p.f ? [p.f] : [])}${ppRel("어머니", p.m ? [p.m] : [])}${ppRel("배우자", p.sp)}${ppRel("자녀", p.ch)}${ppRel("형제자매", p.sb)}
      <div class="pp-rel"><button class="pp-chip pp-chip-g" id="pp-up">⬆ 조상 족보 보기</button>${p.ch ? '<button class="pp-chip pp-chip-g" id="pp-down">⬇ 후손 보기</button>' : ""}</div>
      <p class="pp-sub">성경에 나오는 곳 (${p.n}절)</p>
      ${Object.keys(byBook).map((b) => `<div class="pp-book"><span class="pp-book-n">${PP_BOOKS[b - 1]}</span><span class="pp-refs">${byBook[b].map(ppEsc).join(" · ")}</span></div>`).join("")}
      <p class="pp-credit">인물 자료: Theographic Bible Metadata (CC BY-SA 4.0). 장절은 영어 킹제임스 번역 기준 자료라, 개역개정과 한두 절 다를 수 있어요.</p>
      <button class="home-fab" id="pp-home" aria-label="첫 화면으로">${homeFabLabel(u, false)}</button>
    </div>`;
  window.scrollTo(0, 0);
  document.getElementById("pp-back").addEventListener("click", () => renderPeopleHome(backQ));
  document.getElementById("pp-home").addEventListener("click", () => { renderSummary(); });
  app.querySelectorAll(".pp-chip[data-id]").forEach((b) => b.addEventListener("click", () => renderPersonDetail(b.dataset.id, backQ)));
  document.getElementById("pp-up").addEventListener("click", () => renderPpTree(p.id, "up", backQ));
  const dn = document.getElementById("pp-down"); if (dn) dn.addEventListener("click", () => renderPpTree(p.id, "down", backQ));
}

// ── 족보(2026-12-22) — 아버지 관계를 따라 위로(조상) · 자녀를 따라 아래로(후손). 자료에 아버지가 적힌 만큼만 이어진다.
var PP_TREES = [
  { id: "jesus_905", mode: "up", label: "예수님의 족보" },
  { id: "david_994", mode: "up", label: "다윗의 족보" },
  { id: "abraham_58", mode: "down", label: "아브라함의 후손" },
  { id: "israel_682", mode: "down", label: "야곱의 열두 아들" },
];
function ppUp(id) {   // 이 분 → 아버지 → … (끊기거나 맴돌면 멈춘다) · 맨 위(조상)부터 차례로 돌려준다
  const out = []; let k = id;
  while (k && ppById[k] && out.indexOf(k) < 0) { out.push(k); k = ppById[k].f; }
  return out.reverse();
}
function ppDownHtml(id, depth, seen) {
  const p = ppById[id]; if (!p || seen[id]) return "";
  seen[id] = 1;
  const kids = (p.ch || []).filter((c) => ppById[c] && !seen[c]);
  const head = `<button class="pp-chip pp-node" data-id="${ppEsc(id)}">${ppEsc(p.ko)}</button>`;
  if (!kids.length || depth <= 0) return `<div class="pp-leaf">${head}${kids.length ? '<span class="pp-more">…</span>' : ""}</div>`;
  return `<details class="pp-dn"${depth >= 3 ? " open" : ""}><summary>${ppEsc(p.ko)} <span class="pp-more">(${kids.length})</span></summary><div class="pp-ind"><div class="pp-leaf">${head}</div>${kids.map((c) => ppDownHtml(c, depth - 1, seen)).join("")}</div></details>`;
}
function renderPpTree(id, mode, backQ) {
  const p = ppById[id]; if (!p) return renderPeopleHome(backQ);
  const u = loadUser(), app = document.getElementById("app");
  let body, lead;
  if (mode === "down") {
    lead = `${ppEsc(p.ko)}의 자녀와 그 자녀들이에요. 이름 옆 숫자는 자녀 수, 눌러서 펼쳐 보세요.`;
    body = `<div class="pp-tree-dn">${ppDownHtml(id, 3, {})}</div>`;
  } else {
    const chain = ppUp(id);
    lead = `${ppEsc(chain.length ? ppById[chain[0]].ko : p.ko)}에서 ${ppEsc(p.ko)}까지 ${chain.length}명이에요. 아버지 관계를 따라 이었어요.`;
    body = `<ol class="pp-chain">${chain.map((k, i) => { const q = ppById[k]; return `<li class="${k === id ? "pp-me" : ""}"><button class="pp-chip pp-node" data-id="${ppEsc(k)}">${ppEsc(q.ko)}</button><span class="pp-en">${ppEsc(q.en)}</span></li>`; }).join("")}</ol>`;
  }
  app.innerHTML = `
    <div class="pp-screen">
      <button class="pp-back" id="pp-back">← 돌아가기</button>
      <div class="nv-head"><h2 class="nv-title">${ppEsc(p.ko)}의 ${mode === "down" ? "후손" : "족보"}</h2><p class="nv-lead">${lead}</p></div>
      ${body}
      <p class="pp-credit">성경에 이름이 나오는 모든 분이 이어지는 것은 아니에요. 인물 자료(Theographic · CC BY-SA 4.0)에 아버지가 적힌 분만 이었어요. 마태복음과 누가복음의 예수님 족보는 이름이 다른 곳이 있어, 여기서는 마태복음 쪽을 따라 이었고 스룹바벨의 아버지는 역대상(브다야)대로 적혀 있어요.</p>
      <button class="home-fab" id="pp-home" aria-label="첫 화면으로">${homeFabLabel(u, false)}</button>
    </div>`;
  window.scrollTo(0, 0);
  document.getElementById("pp-back").addEventListener("click", () => renderPeopleHome(backQ));
  document.getElementById("pp-home").addEventListener("click", () => { renderSummary(); });
  app.querySelectorAll(".pp-node").forEach((b) => b.addEventListener("click", () => renderPersonDetail(b.dataset.id, backQ)));
}
