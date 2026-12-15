// 📝 헌금내역조회동의서 SQL 꼴(2026-12-11) — supabase/offering_consent.sql 을 글자로 본다(DB 없이 · 꾸러미 없이)
//
//   node --test tests/oc-sql.test.cjs
//
// 무엇을 지키나
//   ① 표 둘 — 만들 때 RLS 를 켜고 public · anon · authenticated 를 revoke · 정책 없음 · TO authenticated / TO anon 없음 · 서비스 키에만 grant
//   ② 동의 기록 표에 user_id 칸이 없다(계정 합치기 표 member_merge.sql 에 넣을 일이 없게) · roster 지우면 기록이 따라 지워진다(cascade)
//   ③ 함수 넷 — 모두 있고 · search_path = public · execute revoke(public · anon · authenticated) · service_role 에만 grant
//   ④ oc_key 는 immutable · NFC · 모든 공백 · 「교구」 「목장」 떼기 · 앞 0 떼기 · 「0」 하나는 남김
//   ⑤ 열쇠는 트리거가 채운다(key 칸이 unique · 넣는 쪽은 name · gu · mok 만)
//   ⑥ oc_roster_list 가 plpgsql 이고 #variable_conflict use_column · 사용자 번호를 내보내지 않는다 · 교적 대조는 same / diff / none
//   ⑦ 맨 끝 확인 질의가 있다(all_ok · n)
//   ⑧ 교적 번호 없음 → none · oc_roster_find_many 권한
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');

const root = path.resolve(__dirname, '..');
const RAW = fs.readFileSync(path.join(root, 'supabase', 'offering_consent.sql'), 'utf8').replace(/\r\n/g, '\n');
const SQL = RAW.split('\n').map((l) => l.replace(/--.*$/, '')).join('\n');   // 주석을 뗀다(주석 속 낱말을 세지 않게)

const TABLES = ['offering_consent_roster', 'offering_consent_records'];
const FNS = {
  oc_key: 'text, text, text',
  oc_roster_set_key: '',
  oc_roster_find: 'text, text, text',
  oc_roster_list: '',
};
const fnText = (f) => {
  const a = SQL.indexOf('create or replace function public.' + f + '(');
  assert.ok(a >= 0, f + ' 를 못 찾았다');
  const b = SQL.indexOf('$$;', SQL.indexOf('$$', a) + 2);
  assert.ok(b > a, f + ' 의 끝($$;)을 못 찾았다');
  return SQL.slice(a, b);
};
const tableText = (t) => {
  const a = SQL.indexOf('create table if not exists public.' + t + ' (');
  assert.ok(a >= 0, t + ' 를 만들지 않는다');
  return SQL.slice(a, SQL.indexOf(');', a));
};

test('① 표 둘 — RLS · revoke · 정책 없음 · 공개 역할에 열지 않음', () => {
  for (const t of TABLES) {
    tableText(t);
    assert.match(SQL, new RegExp('alter table public\\.' + t + ' enable row level security;'), t + ' RLS');
    assert.match(SQL, new RegExp('revoke all on public\\.' + t + ' from public, anon, authenticated;'), t + ' revoke');
    assert.match(SQL, new RegExp('grant all on public\\.' + t + ' to service_role;'), t + ' service_role grant');
  }
  assert.match(SQL, /revoke all on sequence public\.offering_consent_roster_id_seq from public, anon, authenticated;/, 'id 시퀀스 revoke');
  assert.doesNotMatch(SQL, /create policy/i, '정책을 만들지 않는다 — 두 서버(api · church-admin)가 서비스 키로 읽고 쓴다');
  assert.doesNotMatch(SQL, /\bto\s+(authenticated|anon|public)\b/i, '공개 역할에 아무것도 열지 않는다');
});

test('② 동의 기록 — user_id 칸 없음 · cascade · via 두 값', () => {
  const roster = tableText('offering_consent_roster'), rec = tableText('offering_consent_records');
  assert.doesNotMatch(roster + rec, /user_id/, '두 표 어디에도 user_id 칸을 두지 않는다');
  assert.match(rec, /roster_id\s+bigint primary key references public\.offering_consent_roster\(id\) on delete cascade/);
  assert.match(rec, /via\s+text not null check \(via in \('app', 'paper'\)\)/);
  assert.match(rec, /phone\s+text not null default ''/);
  assert.match(rec, /form_ver\s+text not null default ''/);
  assert.match(rec, /by_key\s+text not null default ''/);
  assert.match(rec, /submitted_at\s+timestamptz not null default now\(\)/);
  assert.match(roster, /key\s+text not null unique/);
  assert.match(roster, /id\s+bigserial primary key/);
});

test('③ 함수 넷 — search_path · revoke · service_role 에만', () => {
  for (const [f, args] of Object.entries(FNS)) {
    const t = fnText(f);
    assert.match(t, /set search_path = public/, f + ' search_path');
    const sig = 'public.' + f + '(' + args + ')';
    assert.ok(SQL.includes('revoke all on function ' + sig + ' from public, anon, authenticated;'), f + ' revoke');
    assert.ok(SQL.includes('grant execute on function ' + sig + ' to service_role;'), f + ' service_role grant');
  }
  for (const f of ['oc_roster_find', 'oc_roster_list']) assert.match(fnText(f), /security definer/, f + ' 는 security definer');
  assert.doesNotMatch(fnText('oc_key'), /security definer/, 'oc_key 는 invoker');
});

test('④ oc_key — immutable · NFC · 공백 · 교구 · 목장 · 앞 0', () => {
  const t = fnText('oc_key');
  assert.match(t, /\bimmutable\b/);
  assert.match(t, /normalize\(coalesce\(p_name, ''\), NFC\)/, 'NFC 로 모은다');
  assert.match(t, /regexp_replace\([^;]*'\[\\s\\u00a0\\u3000\]'[^;]*'g'\)/, '모든 공백(NBSP · 전각 포함)을 없앤다');
  assert.match(t, /'교구\$'/, '교구 끝 「교구」 뗌');
  assert.match(t, /'목장\$'/, '목장 끝 「목장」 뗌');
  assert.match(t, /'\^\[0-9\]\+\$'/, '숫자뿐인 목장만 앞 0 을 뗀다');
  assert.match(t, /ltrim\(m, '0'\)/);
  assert.match(t, /m := '0'/, '0 하나는 남긴다');
  assert.match(t, /n \|\| '\|' \|\| g \|\| '\|' \|\| m/, '이름|교구|목장 꼴');
});

test('④b 남성 목장 — 남성 · 남성1 · 남성2 는 모두 「남성」', () => {
  assert.match(fnText('oc_key'), /if m ~ '\^남성\[0-9\]\*\$' then m := '남성'; end if;/);
  assert.match(RAW, /oc_key\('가', '소망', '남성1'\) = '가\|소망\|남성'/);
  assert.match(RAW, /oc_key\('가', '소망교구', '남성2목장'\) = '가\|소망\|남성'/);
});

test('⑤ 열쇠는 트리거가 채운다', () => {
  assert.match(fnText('oc_roster_set_key'), /new\.key := public\.oc_key\(new\.name, new\.gu, new\.mok\);/);
  assert.match(SQL, /drop trigger if exists oc_roster_set_key on public\.offering_consent_roster;/);
  assert.match(SQL, /create trigger oc_roster_set_key before insert or update of name, gu, mok on public\.offering_consent_roster\s+for each row execute function public\.oc_roster_set_key\(\);/);
});

test('⑥ oc_roster_list — 변수 충돌 · 사용자 번호 없음 · 교적 대조 세 값', () => {
  const t = fnText('oc_roster_list'), body = t.slice(t.indexOf('$$') + 2);
  assert.match(t, /language plpgsql/);
  assert.match(body, /#variable_conflict use_column/, '돌려주는 칸 이름(id · name · phone …)이 변수로 겹쳐 모호해지지 않게');
  assert.doesNotMatch(t, /returns table\([^)]*user_id/, '돌려주는 칸에 user_id 가 없다');
  assert.match(t, /returns table\(id bigint, name text, gu text, mok text, via text, phone text, submitted_at timestamptz, has_app boolean, phone_check text, app_accounts int\)/);
  assert.match(body, /count\(\*\)::int as n from public\.users u where u\.type = '교구' group by 1/, '같은 열쇠의 앱 계정 수');
  assert.match(body, /coalesce\(\(select ukeys\.n from ukeys where ukeys\.k = r\.key\), 0\) > 0/, 'has_app');
  assert.match(RAW, /drop function if exists public\.oc_roster_list\(\);\s*create or replace function public\.oc_roster_list/, '반환 꼴이 바뀌어 먼저 지운다');
  for (const v of ["'same'", "'diff'", "'none'"]) assert.ok(body.includes(v), v + ' 값');
  assert.match(body, /split_part\(p\.mok3, '-', 1\)/);
  assert.match(body, /split_part\(p\.mok3, '-', 2\)/);
  assert.match(body, /p\.phone_digits as digits/);
  assert.match(body, /string_to_array\(cp\.digits, ' '\)/);
  assert.match(body, /u\.type = '교구'/, '앱 계정은 교구 계정만 센다');
});

test('⑦ 맨 끝 확인 질의 — all_ok 와 n', () => {
  const tail = SQL.slice(SQL.lastIndexOf('select bool_and(ok) as all_ok'));
  assert.match(tail, /count\(\*\) as n/);
  assert.match(tail, /oc_key\('홍 길동', '믿음교구', '099목장'\) = '홍길동\|믿음\|99'/, '설계서 사례(꾸민 값)');
  assert.match(tail, /normalize\('홍길동', NFD\)/, 'NFD 이름');
  assert.match(tail, /'0목장'/, '「0목장」');
  assert.match(tail, /relrowsecurity/, 'RLS 켜짐 확인');
  assert.match(tail, /has_table_privilege\('anon'/, '공개 키 권한 없음 확인');
});

test('⑧ 교적 번호 없음은 none · 종이 일괄 등록용 oc_roster_find_many(서비스 키만) — 2026-12-11', () => {
  assert.match(SQL, /when not exists \(select 1 from cp where cp\.k = r\.key and coalesce\(cp\.digits, ''\) <> ''\) then 'none'/);
  assert.match(SQL, /create or replace function public\.oc_roster_find_many\(p_rows jsonb\)/);
  assert.match(SQL, /returns table\(i int, id bigint\)/);
  assert.match(SQL, /revoke all on function public\.oc_roster_find_many\(jsonb\) from public, anon, authenticated;/);
  assert.match(SQL, /grant execute on function public\.oc_roster_find_many\(jsonb\) to service_role;/);
  assert.ok(RAW.slice(0, RAW.indexOf('create or replace function public.oc_key')).includes('oc_roster_find_many(jsonb)'), '되돌리는 법(머리 주석)에도 이 함수');
});

// ───────── ⑨ 현황 보기(2026-12-12 친구 「조회화면을 앱에 · 조회할 수 있는 대상자는 어드민에」) — supabase/offering_consent_viewers.sql ─────────
//   볼 분 표 하나 · 함수 셋(oc_viewer_find · oc_viewer_list · oc_view_list). 열쇠는 명단과 같은 트리거 함수(oc_roster_set_key).
//   앱에 가는 현황(oc_view_list)은 이름 · 교구 · 목장 · 동의한 곳 · 동의일(KST 날짜)만 — 번호 · by_key · id 없음 · 한 덩이 jsonb(max_rows 에 안 잘림)
const VRAW = fs.readFileSync(path.join(root, 'supabase', 'offering_consent_viewers.sql'), 'utf8').replace(/\r\n/g, '\n');
const VSQL = VRAW.split('\n').map((l) => l.replace(/--.*$/, '')).join('\n');
const vFn = (f) => {
  const a = VSQL.indexOf('create or replace function public.' + f + '(');
  assert.ok(a >= 0, f + ' 를 못 찾았다');
  const b = VSQL.indexOf('$$;', VSQL.indexOf('$$', a) + 2);
  assert.ok(b > a, f + ' 의 끝($$;)을 못 찾았다');
  return VSQL.slice(a, b);
};

test('⑨-1 볼 분 표 — RLS · revoke · 서비스 키에만 · 열쇠 unique · user_id 없음 · TO anon/authenticated 없음', () => {
  const a = VSQL.indexOf('create table if not exists public.offering_consent_viewers (');
  assert.ok(a >= 0, '볼 분 표를 만들지 않는다');
  const t = VSQL.slice(a, VSQL.indexOf(');', a));
  assert.match(t, /key\s+text not null unique/);
  assert.doesNotMatch(t, /user_id/);
  assert.match(VSQL, /alter table public\.offering_consent_viewers enable row level security;/);
  assert.match(VSQL, /revoke all on public\.offering_consent_viewers from public, anon, authenticated;/);
  assert.match(VSQL, /grant all on public\.offering_consent_viewers to service_role;/);
  assert.match(VSQL, /revoke all on sequence public\.offering_consent_viewers_id_seq from public, anon, authenticated;/);
  assert.doesNotMatch(VSQL, /\bto (anon|authenticated)\b/i, 'TO anon / TO authenticated 금지');
  assert.doesNotMatch(VSQL, /create policy/i, '정책 없음(서비스 키로만)');
  assert.match(VSQL, /drop trigger if exists oc_viewer_set_key on public\.offering_consent_viewers;/);
  assert.match(VSQL, /create trigger oc_viewer_set_key before insert or update of name, gu, mok on public\.offering_consent_viewers\s+for each row execute function public\.oc_roster_set_key\(\);/, '열쇠는 명단과 같은 트리거 함수');
  assert.match(VRAW, /^begin;$/m); assert.match(VRAW, /^commit;$/m);
});

test('⑨-2 함수 셋 — search_path · security definer · 실행은 서비스 키에만', () => {
  const sigs = { oc_viewer_find: 'text, text, text', oc_viewer_list: '', oc_view_list: '' };
  for (const [f, sig] of Object.entries(sigs)) {
    const t = vFn(f);
    assert.match(t, /set search_path = public/, f + ' search_path');
    assert.match(t, /security definer/, f + ' security definer(RLS 표를 서비스 키 대신 읽는다)');
    assert.ok(VSQL.includes('revoke all on function public.' + f + '(' + sig + ') from public, anon, authenticated;'), f + ' revoke');
    assert.ok(VSQL.includes('grant execute on function public.' + f + '(' + sig + ') to service_role;'), f + ' grant');
  }
  assert.match(vFn('oc_viewer_find'), /v\.key = public\.oc_key\(p_name, p_gu, p_mok\)/, '맞대기는 oc_key 한 곳');
  const vl = vFn('oc_viewer_list');
  assert.match(vl, /returns table\(id bigint, name text, gu text, mok text, app_accounts int\)/);
  assert.match(vl, /#variable_conflict use_column/);
  assert.match(vl, /u\.type = '교구'/, '앱 계정은 교구 계정만 센다');
});

test('⑨-3 oc_view_list — 한 덩이 jsonb · 이름 · 교구 · 목장 · via · day(KST 날짜)만 · 번호 · by_key · id 없음', () => {
  const t = vFn('oc_view_list');
  assert.match(t, /returns jsonb/);
  assert.match(t, /coalesce\(jsonb_agg\(/, '줄이 없으면 빈 배열');
  assert.match(t, /'\[\]'::jsonb/);
  for (const k of ["'name'", "'gu'", "'mok'", "'via'", "'day'"]) assert.ok(t.includes(k), k + ' 칸');
  assert.match(t, /at time zone 'Asia\/Seoul', 'YYYY-MM-DD'/, '동의일은 KST 날짜(시각은 안 보낸다)');
  for (const bad of ['phone', 'by_key', "'id'", 'form_ver']) assert.ok(!t.includes(bad), bad + ' 를 앱에 보내지 않는다');
  assert.match(t, /left join public\.offering_consent_records c on c\.roster_id = r\.id/, '아직 안 낸 분도 줄로(동의 여부로 거른다)');
});

test('⑨-5 oc_view_list 직분(2026-12-12 친구 「교인명부에서 저절로」 → 「목록에는 교인명부 직분 그대로」) — church_people · 열쇠는 oc_roster_list 와 같은 법(mok3) · 한 열쇠에 갈리면 빈칸', () => {
  const t = vFn('oc_view_list');
  assert.ok(t.includes("'pos'"), 'pos 칸');
  assert.ok(t.includes("'sex'") && t.includes('p.gender') && t.includes('pk.glo = pk.ghi') && t.includes('coalesce(r.sex,'), 'sex 칸 — 명단 구분이 앞서고 · 없으면 교인명부 · 갈리면 빈칸');
  assert.ok(t.includes("'birth', r.birth_year"), 'birth 칸 — 명단 줄의 생년');
  assert.ok(t.includes("'pos', coalesce(nullif(btrim(r.pos), '')"), '직분은 명단 줄의 값이 앞선다');
  assert.match(t, /from public\.church_people p/);
  assert.match(t, /public\.oc_key\(p\.name, split_part\(p\.mok3, '-', 1\), split_part\(p\.mok3, '-', 2\)\)/, '교적 열쇠는 oc_roster_list 와 같은 법');
  const ROSTER = SQL.slice(SQL.indexOf('create or replace function public.oc_roster_list('));
  assert.match(ROSTER, /public\.oc_key\(p\.name, split_part\(p\.mok3, '-', 1\), split_part\(p\.mok3, '-', 2\)\)/, '두 곳이 같은 법이어야 한다');
  assert.match(t, /min\(btrim\(p\.position\)\) as lo/);
  assert.match(t, /max\(btrim\(p\.position\)\) as hi/);
  assert.match(t, /when pk\.lo = pk\.hi then coalesce\(pk\.lo, ''\) else '' end/, '한 가지일 때만 그대로(장로 · 목사 …도) · 갈리면 빈칸');
  assert.ok(!t.includes("'안수집사'"), '넷으로 거르지 않는다(친구 2026-12-12 「2」 — 고르기만 넷)');
  assert.match(t, /left join pk on pk\.k = r\.key/, '교적을 못 찾아도 줄은 남는다');
  for (const bad of ['phone_digits', 'person_id', 'p.birth', 'address']) assert.ok(!t.includes(bad), bad + ' 를 읽지 않는다');   // 생년은 명단 줄(r.birth_year)만 — 교인명부에서는 안 읽는다
});

test('⑨-4 맨 끝 확인 질의 · 되돌리는 법', () => {
  const tail = VSQL.slice(VSQL.lastIndexOf('select bool_and(ok) as all_ok'));
  assert.match(tail, /count\(\*\) as n/);
  assert.match(tail, /relrowsecurity/);
  assert.match(tail, /has_table_privilege\('anon', 'public\.offering_consent_viewers'/);
  assert.match(tail, /has_function_privilege\('anon', 'public\.oc_view_list\(\)'/);
  assert.match(tail, /jsonb_typeof\(public\.oc_view_list\(\)\) = 'array'/);
  const head = VRAW.slice(0, VRAW.indexOf('begin;'));
  for (const w of ['drop table offering_consent_viewers', 'oc_viewer_find(text,text,text)', 'oc_viewer_list()', 'oc_view_list()', 'ocWipe']) assert.ok(head.includes(w), '머리 주석에 ' + w);
});
