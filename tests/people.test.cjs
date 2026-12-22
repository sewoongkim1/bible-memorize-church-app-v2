// 🧑‍🤝‍🧑 성경 인물 찾기(2026-12-22) — js/bible-people.js 순수 함수 + 자료 파일 + 문(app.js) · 서버·DB 없음
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), vm = require("vm");
const SRC = fs.readFileSync("js/bible-people.js", "utf8"), APP = fs.readFileSync("app.js", "utf8");
const D = JSON.parse(fs.readFileSync("files/bible-people.json", "utf8"));
const ctx = {}; vm.createContext(ctx); vm.runInContext(SRC, ctx);
test("① 구절 번호 묶음 — 같은 장의 이어진 절만 묶는다", () => {
  const r = ctx.ppRefs([1011026, 1011027, 1011028, 1011030, 1012001, 40005003]);
  assert.deepEqual(Array.from(r, (x) => x.text), ["창 11:26-28", "창 11:30", "창 12:1", "마 5:3"]);
});
test("② 자료 — 500명 · 이름 · 가족 id 가 자료 안에 있다 · 본문 글자 없음", () => {
  assert.equal(D.p.length, 511);   // 500 + 족보에 빠진 열한 분(한글이름표_추가_족보.csv)
  const ids = new Set(D.p.map((p) => p.id));
  D.p.forEach((p) => { assert.ok(p.ko && p.en && p.v.length); ["f", "m"].forEach((k) => p[k] && assert.ok(ids.has(p[k]))); ["sp", "ch", "sb"].forEach((k) => (p[k] || []).forEach((i) => assert.ok(ids.has(i)))); });
  assert.match(D.src, /CC BY-SA 4\.0/);
});
test("③ 검색 — 이름 앞부분 먼저 · 별칭 · 영어", () => {
  ctx.ppData = D.p; D.p.forEach((p) => { p._k = ctx.ppNorm([p.ko, p.en].concat(p.al || [], p.alt || []).join(" ")); p._kn = ctx.ppNorm(p.ko); });
  assert.equal(ctx.ppSearch("아브라함")[0].id, "abraham_58");
  assert.ok(ctx.ppSearch("아브람").some((p) => p.id === "abraham_58"));
  assert.ok(ctx.ppSearch("david").some((p) => p.id === "david_994"));
  assert.equal(ctx.ppSearch("").length, 40);
});
test("③-2 족보 — 예수님에서 아담까지 아버지 관계로 이어진다 · 맴돌지 않는다", () => {
  ctx.ppById = {}; D.p.forEach((p) => { ctx.ppById[p.id] = p; });
  const up = ctx.ppUp("jesus_905");
  assert.equal(up[0], "adam_78"); assert.equal(up[up.length - 1], "jesus_905"); assert.ok(up.includes("david_994") && up.includes("abraham_58"));
  assert.equal(ctx.ppUp("david_994").length, 34);
  ctx.ppById.x1 = { id: "x1", f: "x2" }; ctx.ppById.x2 = { id: "x2", f: "x1" };
  assert.equal(ctx.ppUp("x1").length, 2);
});
test("④ 문 — 상수 닫힘 · 시험 참여자 · 미리보기 · 첫 화면 단추 · 출처 문구", () => {
  assert.match(APP, /const PEOPLE_LIVE = false;/);
  assert.match(APP, /function peopleVisible\(\) \{ return _peoplePreview \|\| PEOPLE_LIVE \|\| ministryTesterCached\(\); \}/);
  assert.match(APP, /\$\{peopleVisible\(\) \? '<button class="summary-help" id="open-people">/);
  assert.match(SRC, /CC BY-SA 4\.0/);
});
