// ✍️ 릴레이 성경쓰기 SQL 꼴(2026-12-02) — supabase/relay.sql 을 글자로 본다(DB 없이 · 꾸러미 없이)
//
//   node --test tests/relay-sql.test.cjs
//
// 무엇을 지키나
//   ① 표 여섯 — 만들 때 RLS 를 켜고 public · anon · authenticated 를 revoke 한다 · 정책 없음 · TO authenticated / TO anon 없음
//   ② 함수 아홉 — 모두 있고 · plpgsql · search_path = public · execute revoke(public · anon · authenticated) · service_role 에만 grant
//   ③ relay_claim 이 for update skip locked 로 고른다(두 분이 같은 절을 받지 않는다) · 시한 30분
//   ④ relay_write 가 relay_runs 를 relay_cells 보다 먼저 잠근다(마지막 절 둘이 겹쳐도 완주 한 번)
//   ⑤ 상한 숫자가 relay.ts 의 RELAY_LIMITS 와 같다(SQL 이 지키고 TS 는 말에만 쓴다 — 둘이 갈리면 화면 말과 실제가 다르다)
//   ⑥ 처음 책 일곱(이름 표의 코드 · 제목 · 줄머리 · 차례) · 다시 돌려도 덮지 않는다
//   ⑦ 응답 jsonb 에 사용자 번호 칸을 싣지 않는다 · 쓰기가 암송 셈(challenge_log · daily_activity)에 들어가지 않는다
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const RAW = fs.readFileSync(path.join(root, 'supabase', 'relay.sql'), 'utf8');
const SQL = RAW.split(/\r?\n/).map((l) => l.replace(/--.*$/, '')).join('\n');   // 주석을 뗀다(주석 속 낱말을 세지 않게)

// relay.ts 순수 구간에서 RELAY_LIMITS 를 읽는다(tests/relay.test.cjs 와 같은 방식)
const TS = fs.readFileSync(path.join(root, 'supabase', 'functions', 'api', 'relay.ts'), 'utf8').replace(/\r\n/g, '\n');
const S = TS.indexOf('// ── 릴레이 성경쓰기 — 순수 함수 (여기부터) ──');
const E = TS.indexOf('// ── 릴레이 성경쓰기 — 순수 함수 (여기까지) ──');
assert.ok(S >= 0 && E > S, 'relay.ts 에서 순수 구간 표식을 못 찾았다');
const L = JSON.parse(JSON.stringify(vm.runInContext(TS.slice(S, E).replace(/^export /gm, '') + '\n;RELAY_LIMITS', vm.createContext({}))));

const TABLES = ['relay_books', 'bible_text', 'relay_groups', 'relay_members', 'relay_runs', 'relay_cells'];
const FNS = {
  relay_home: 'uuid',
  relay_create: 'uuid, text, text, text',
  relay_join: 'text, uuid',
  relay_leave: 'uuid, uuid',
  relay_manage: 'uuid, uuid, text, text, bigint, text',
  relay_start_run: 'uuid, text',
  relay_next: 'uuid, uuid, text',
  relay_claim: 'uuid, uuid, int',
  relay_write: 'uuid, uuid, int, uuid',
};
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const fnText = (f) => {
  const a = SQL.indexOf('create or replace function public.' + f + '(');
  assert.ok(a >= 0, f + ' 를 못 찾았다');
  const b = SQL.indexOf('$$;', SQL.indexOf('$$', a) + 2);
  return SQL.slice(a, b);
};
const bodyOf = (f) => { const t = fnText(f); return t.slice(t.indexOf('$$') + 2); };   // 머리(인자 · 돌려주는 꼴)를 뗀 몸

test('① 표 여섯 — RLS · revoke · 정책 없음 · 공개 역할에 열지 않음', () => {
  for (const t of TABLES) {
    assert.match(SQL, new RegExp('create table if not exists public\\.' + t + ' \\('), t + ' 를 만들지 않는다');
    assert.match(SQL, new RegExp('alter table public\\.' + t + ' enable row level security;'), t + ' RLS');
    assert.match(SQL, new RegExp('revoke all on public\\.' + t + ' from public, anon, authenticated;'), t + ' revoke');
  }
  assert.match(SQL, /revoke all on sequence public\.relay_members_mid_seq from public, anon, authenticated;/, 'mid 시퀀스 revoke');
  assert.doesNotMatch(SQL, /create policy/i, '정책을 만들지 않는다 — 앱은 api(service_role)로만');
  assert.doesNotMatch(SQL, /\bto\s+(authenticated|anon|public)\b/i, '공개 역할(anon · authenticated · public)에 아무것도 열지 않는다');
  assert.doesNotMatch(SQL, /security definer/i, '함수는 invoker — service_role 권한으로 돈다');
  assert.match(SQL, /create unique index if not exists relay_runs_one_active on public\.relay_runs\(group_id\) where finished_at is null;/, '진행 중인 책은 모임당 하나');
  assert.match(SQL, /create index if not exists relay_cells_open on public\.relay_cells\(run_id, idx\) where written_at is null;/, '빈 칸 색인');
});

test('② 함수 아홉 — plpgsql · search_path · revoke · service_role grant', () => {
  const made = [...SQL.matchAll(/create or replace function public\.(relay_[a-z_]+)\(/g)].map((m) => m[1]).sort();
  assert.deepEqual(made, Object.keys(FNS).sort(), '함수는 이름 표의 아홉 개만');
  for (const [f, sig] of Object.entries(FNS)) {
    const head = fnText(f).slice(0, fnText(f).indexOf('$$'));
    assert.match(head, /language plpgsql/, f + ' 는 plpgsql');
    assert.match(head, /set search_path = public/, f + ' search_path');
    assert.match(SQL, new RegExp('revoke execute on function public\\.' + f + '\\(' + esc(sig) + '\\) from public, anon, authenticated;'), f + ' revoke 줄(인자형까지)');
    assert.match(SQL, new RegExp('grant execute on function public\\.' + f + '\\(' + esc(sig) + '\\) to service_role;'), f + ' service_role grant');
  }
});

test('③ relay_claim — 맡은 칸 먼저 · skip locked · 30분', () => {
  const b = bodyOf('relay_claim');
  assert.match(b, /for update skip locked/, '두 분이 같은 칸을 받지 않게 — for update skip locked');
  const mine = b.indexOf('c.claimed_by = p_user');
  const pick = b.indexOf('for update skip locked');
  assert.ok(mine >= 0 && mine < pick, '이미 맡은 칸이 있는지 먼저 본다(두 기기 · 새로고침에도 같은 절)');
  assert.match(b, /order by c2\.idx/, '빈 칸은 idx 차례로(화면이 절을 고르지 않는다)');
  assert.match(b, /m\.left_at is null and g\.closed_at is null/, '들어가 있는 멤버 · 열린 모임만');
});

test('④ relay_write — run 줄을 칸보다 먼저 잠근다 · 두 번 눌러도 같은 답 · 완주 한 번', () => {
  const b = bodyOf('relay_write');
  const runLock = b.search(/from relay_runs[^;]*for update of x;/);
  const firstCell = b.indexOf('relay_cells');
  assert.ok(runLock >= 0, 'relay_runs 줄을 for update 로 잡지 않는다');
  assert.ok(firstCell > runLock, 'relay_cells 를 relay_runs 잠금보다 먼저 건드린다 — 마지막 절 둘이 겹치면 완주를 두 번(또는 못) 적는다');
  assert.match(b, /if c\.written_by is distinct from p_user then return jsonb_build_object\('ok', false, 'error', 'taken'\)/, '남이 쓴 칸은 taken');
  assert.match(b, /if c\.claimed_by is distinct from p_user then return jsonb_build_object\('ok', false, 'error', 'taken'\)/, '남이 맡은 칸은 taken');
  assert.match(b, /if v_written = v_total then\s+update relay_runs set finished_at = now\(\) where id = p_run;/, '남은 칸이 0 이면 finished_at');
  for (const e of ['no-run', 'no-cell', 'taken', 'finished']) assert.match(b, new RegExp("'error', '" + e + "'"), e);
});

test('⑤ 상한 숫자 — relay.sql 과 relay.ts RELAY_LIMITS 가 같다', () => {
  const nums = (re, what, count) => {
    const all = [...SQL.matchAll(re)].map((m) => m.slice(1).map(Number));
    assert.ok(all.length > 0, what + ' 를 relay.sql 에서 못 찾았다 — 이 검사가 낡았다');
    if (count) assert.equal(all.length, count, what + ' 가 ' + count + '곳이어야 한다');
    return all.flat();
  };
  for (const n of nums(/if n >= (\d+) then return jsonb_build_object\('ok', false, 'error', 'full'\)/g, 'full', 1)) assert.equal(n, L.members, '모임당 인원');
  for (const n of nums(/if n >= (\d+) then return jsonb_build_object\('ok', false, 'error', 'limit-own'\)/g, 'limit-own', 1)) assert.equal(n, L.own, '만든 열린 모임');
  for (const n of nums(/if n >= (\d+) then return jsonb_build_object\('ok', false, 'error', 'limit-join'\)/g, 'limit-join', 2)) assert.equal(n, L.join, '들어간 열린 모임(만들기 · 들어가기 두 곳)');
  for (const n of nums(/char_length\(name\) between 1 and (\d+)/g, '모임 이름 CHECK', 1)) assert.equal(n, L.name, '모임 이름 글자 수');
  for (const n of nums(/least\(greatest\(coalesce\(p_n, (\d+)\), 1\), (\d+)\)/g, '한 번에 맡는 절', 1)) assert.equal(n, L.claim, '한 번에 맡는 절');
  for (const n of nums(/interval '(\d+) minutes'/g, '맡는 시간', 1)) assert.equal(n, L.minutes, '맡는 시간(분)');
});

test('⑥ 처음 책 일곱 — 코드 · 제목 · 줄머리 · 차례 · 덮지 않기', () => {
  const rows = [...SQL.matchAll(/\('([a-z0-9]+)', '([^']+)', '([^']+)', 0, (\d+), true\)/g)].map((m) => [m[1], m[2], m[3], Number(m[4])]);
  assert.deepEqual(rows, [
    ['ruth', '룻기', '룻', 1], ['jonah', '요나', '욘', 2], ['mark', '마가복음', '막', 3], ['eph', '에베소서', '엡', 4],
    ['phil', '빌립보서', '빌', 5], ['jas', '야고보서', '약', 6], ['1john', '요한일서', '요일', 7],
  ]);
  assert.match(SQL, /\) on conflict \(book\) do nothing;|\n\s*on conflict \(book\) do nothing;/, '다시 돌려도 켬/끔 · 차례를 덮지 않는다');
});

test('⑦ 응답에 사용자 번호 없음 · 암송 셈에 안 들어감 · 시작 run 의 칸 차례', () => {
  const home = bodyOf('relay_home');
  for (const k of ['user_id', 'owner_id', 'claimed_by', 'written_by'])
    assert.doesNotMatch(home, new RegExp("'" + k + "'"), 'relay_home 이 ' + k + ' 를 jsonb 에 싣는다');
  assert.match(home, /\(now\(\) at time zone 'Asia\/Seoul'\)::date/, '「오늘」은 KST');
  for (const f of Object.keys(FNS)) {
    const t = bodyOf(f);
    for (const k of ["'user_id'", "'owner_id'"]) assert.ok(!t.includes(k), f + ' 가 ' + k + ' 를 돌려준다');
  }
  assert.doesNotMatch(SQL, /challenge_log|daily_activity/, '쓰기를 암송 순위 · 「오늘 N회」 · 가을 동행 셈에 넣지 않는다');
  const start = bodyOf('relay_start_run');
  assert.match(start, /raise exception 'relay-active'/);
  assert.match(start, /raise exception 'relay-no-text'/);
  assert.match(start, /row_number\(\) over \(order by t\.ch, t\.vs\)/, '칸 idx 는 장 · 절 차례로 1부터');
});
