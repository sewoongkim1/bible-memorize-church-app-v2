// 📿 나의 기도노트 사용현황(ptUsage · 2026-12-22) — 글자로 본다: 관리자 문 · 내부 키 묶음 · 기도제목 글은 읽지 않는다 · user_id 를 안 싣는다 · 어린 부서를 뺀다
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const INDEX = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'functions', 'api', 'index.ts'), 'utf8').replace(/\r\n/g, '\n');
const a = INDEX.indexOf('async function ptUsage(b) {');
const body = INDEX.slice(a, INDEX.indexOf('// ── 열람 기록 — vm 시험 구간 (여기까지) ──', a));

test('ptUsage — 관리자 문 먼저 · 내부 키 묶음 · switch 한 줄', () => {
  assert.ok(a > 0 && body.includes('const err = adminError(b); if (err) return { ok: false, error: err };'));
  const adm = INDEX.slice(INDEX.indexOf('const INTERNAL_ADMIN_OK = new Set(['), INDEX.indexOf(']);', INDEX.indexOf('const INTERNAL_ADMIN_OK = new Set([')));
  assert.ok(adm.includes('"ptUsage"'));
  assert.ok(/case "ptUsage":\s+return json\(await ptUsage\(body\)\)/.test(INDEX));
});

test('ptUsage — 기도제목 · 메모 · 응답 메모 · 기도문 글은 읽지 않고 user_id 는 응답에 없다 · 어린 부서는 뺀다', () => {
  const selects = [...body.matchAll(/\.select\(([^)]*)\)/g)].map((m) => m[1]);
  assert.equal(selects.length, 3);
  for (const s of selects) assert.ok(!/title|note|body|answer_note|source_hash/.test(s), '글 칸을 읽는다: ' + s);
  const ret = body.slice(body.indexOf('const byUser'));
  assert.ok(!/user_id/.test(ret), '응답에 user_id 가 있다');
  assert.equal((body.match(/needsGuardian\(u\)/g) || []).length, 3, '세 표 모두 어린 부서를 뺀다');
});
