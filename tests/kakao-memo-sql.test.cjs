// 💬 카톡으로 묵상 받기 SQL 꼴(2026-12-24) — supabase/kakao_memo.sql · member_merge.sql(T2) · kakao_memo_cron.sql(T3)을 글자로 본다(DB 없이 · 꾸러미 없이)
//
//   node --test tests/kakao-memo-sql.test.cjs
//
// 무엇을 지키나
//   ① 표 — 만드는 자리 바로 아래 RLS · public·anon·authenticated revoke · service_role grant · 정책 · 뷰 없음 · TO authenticated/anon/public 없음 ·
//          users 에 칸 없음 · security definer 없음 · 지우면 정말 지운다(deleted_at 없음) · 한 트랜잭션(begin … commit · lock_timeout)
//   ② 칸 — 이름표 그대로 열둘(user_id 기본키 · cascade · kakao_id unique · 암호문 · IV · 키 판 · 시각 · sent_on date · 끊김 코드 셋)
//   ③ kakao_memo_claim — 끊김 아님 · 오늘 안 보냄 · 10분 · p_all · 빈 · null 명단 = 아무도 없음 · skip locked · uuid[]
//   ④ kakao_memo_link — 다른 계정이면 linked-elsewhere(먼저 보고 · unique 충돌도) · 다시 연결은 덮어쓰되 sent_on 은 늘 그대로
//   ⑤ kakao_memo_cleanup — 끊김 7일 · 보내기 없이 60일(한 번도 못 보낸 줄은 연결한 날의 KST 날짜) · 지운 수
//   ⑥ 함수 셋 — 이 셋뿐 · revoke all(public · anon · authenticated) · service_role 에만 execute
//   ⑦ (T2) 기록 합치기 — member_merge.sql 네 자리 + 본체(둘 다면 남는 쪽 줄 · 원본에만 있으면 옮기고 끊김 — 토큰 AAD 가 user_id 에 묶임)
//   ⑧ (T3) 크론 SQL — 두 작업 · 05:00 · 05:20 KST · 액션 · 회차 · Vault 이름 · 자리표 주소 · 키 없음 · 개발이면 알리기만
//   ⑨ (T3) Vault 키를 읽는 작업 수 — 「열하나」
// ⚠️ 이 파일은 정규식에 역빗금이 많다 — heredoc 가 아니라 Write 도구로 만든다(계획서 Global Constraints 도구 함정 ②).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8').replace(/\r\n/g, '\n');
const strip = (t) => t.split('\n').map((l) => l.replace(/--.*$/, '')).join('\n');   // 주석을 뗀다(주석 속 낱말을 세지 않게)

const RAW = read('supabase', 'kakao_memo.sql');
const SQL = strip(RAW);

const tableText = () => {
  const a = SQL.indexOf('create table if not exists public.kakao_memo_links (');
  assert.ok(a >= 0, 'kakao_memo_links 를 만들지 않는다');
  return SQL.slice(a, SQL.indexOf('\n);', a) + 3);
};
const fnText = (f) => {
  const a = SQL.indexOf('create or replace function public.' + f + '(');
  assert.ok(a >= 0, f + ' 를 못 찾았다');
  const b = SQL.indexOf('$$;', SQL.indexOf('$$', a) + 2);
  assert.ok(b > a, f + ' 의 끝($$;)을 못 찾았다');
  return SQL.slice(a, b);
};

test('① 표 — 만드는 자리 바로 아래 RLS · revoke · grant · 정책 · 뷰 없음 · 공개 역할에 안 엶', () => {
  const t = tableText();
  const after = SQL.slice(SQL.indexOf(t) + t.length).trimStart();
  assert.ok(after.startsWith(
    'alter table public.kakao_memo_links enable row level security;\n' +
    'revoke all on public.kakao_memo_links from public, anon, authenticated;\n' +
    'grant all on public.kakao_memo_links to service_role;'), '표를 만든 바로 아래 세 줄(RLS · revoke · grant)이 와야 한다');
  assert.doesNotMatch(SQL, /create policy/i, '정책을 만들지 않는다 — api(서비스 키)만 읽고 쓴다');
  assert.doesNotMatch(SQL, /create (or replace )?view/i, '뷰를 만들지 않는다(뷰는 RLS 를 지나간다)');
  assert.doesNotMatch(SQL, /\bto\s+(authenticated|anon|public)\b/i, '공개 역할에 아무것도 열지 않는다(TO authenticated 금지)');
  assert.doesNotMatch(SQL, /alter table (public\.)?users\b/i, 'users 에 칸을 더하지 않는다(login 응답이 users 줄을 통째로 돌려준다)');
  assert.doesNotMatch(SQL, /security definer/i, '함수는 invoker');
  assert.doesNotMatch(SQL, /deleted_at/, '끄기 = 정말 지운다(개인정보 안내 「지우면 지워진다」)');
  assert.match(SQL, /^begin;\nset local lock_timeout = '5s';/m, '한 트랜잭션 · 잠금 5초');
  assert.match(SQL, /\ncommit;\s*$/, '끝에 commit');
});

test('② 칸 — 이름표 그대로 열둘', () => {
  const t = tableText();
  const want = [
    /user_id\s+uuid primary key references public\.users\(id\) on delete cascade,/,
    /kakao_id\s+bigint not null unique,/,
    /token_enc\s+text not null,/,
    /token_iv\s+text not null,/,
    /key_ver\s+smallint not null default 1,/,
    /connected_at\s+timestamptz not null default now\(\),/,
    /last_ok_at\s+timestamptz not null default now\(\),/,
    /claimed_at\s+timestamptz,/,
    /sent_on\s+date,/,
    /broken_at\s+timestamptz,/,
    /broken_reason\s+text check \(broken_reason in \('token', 'scope', 'not-talk-user'\)\),/,
    /updated_at\s+timestamptz not null default now\(\)\s*\n\);/,
  ];
  for (const re of want) assert.match(t, re);
  const cols = t.split('\n').slice(1, -1).map((l) => (l.trim().match(/^([a-z_]+)\s/) || [])[1]).filter(Boolean);
  assert.deepEqual(cols, ['user_id', 'kakao_id', 'token_enc', 'token_iv', 'key_ver', 'connected_at', 'last_ok_at',
    'claimed_at', 'sent_on', 'broken_at', 'broken_reason', 'updated_at'], '칸은 이 열둘뿐(이름 · 차례)');
});

test('③ kakao_memo_claim — 끊김 아님 · 오늘 안 보냄 · 10분 · 명단 · skip locked · uuid[]', () => {
  const f = fnText('kakao_memo_claim');
  assert.match(f, /kakao_memo_claim\(p_day date, p_limit int, p_all boolean, p_only uuid\[\]\)/);
  assert.match(f, /returns uuid\[\] language plpgsql security invoker set search_path = public as \$\$/);
  assert.match(f, /if p_day is null or coalesce\(p_limit, 0\) <= 0 then return '\{\}'::uuid\[\]; end if;/, '날짜가 없거나 수가 0 이면 아무도');
  assert.match(f, /k\.broken_at is null/);
  assert.match(f, /k\.sent_on is distinct from p_day/, '오늘 보낸 줄은 다시 안 잡는다');
  assert.match(f, /k\.claimed_at is null or k\.claimed_at < now\(\) - interval '10 minutes'/, '잡은 지 10분이 지나면 다시 잡는다');
  assert.match(f, /p_all is true or k\.user_id = any\(coalesce\(p_only, '\{\}'::uuid\[\]\)\)/, '빈 · null 명단 = 아무도 없음(null 로 「모두」를 뜻하지 않는다)');
  assert.match(f, /for update skip locked/, '두 회차가 겹쳐도 같은 줄을 둘이 잡지 않는다');
  assert.match(f, /update kakao_memo_links k set claimed_at = now\(\)/);
  assert.match(f, /coalesce\(array_agg\(took\.user_id\), '\{\}'::uuid\[\]\)/);
  assert.doesNotMatch(f, /returns (table|setof)/i, '표로 돌려주면 PostgREST 가 1,000줄에서 자른다');
});

test('④ kakao_memo_link — 다른 계정이면 linked-elsewhere · 넣거나 덮어쓰기 · sent_on 은 늘 그대로', () => {
  const f = fnText('kakao_memo_link');
  assert.match(f, /kakao_memo_link\(p_user uuid, p_kakao_id bigint, p_enc text, p_iv text, p_ver smallint\)/);
  assert.match(f, /returns text language plpgsql security invoker set search_path = public as \$\$/);
  const iElse = f.indexOf('where kakao_id = p_kakao_id and user_id <> p_user');
  const iIns = f.indexOf('insert into kakao_memo_links');
  assert.ok(iElse > 0 && iElse < iIns, '다른 계정 줄을 넣기 전에 본다');
  assert.match(f.slice(iElse, iIns), /return 'linked-elsewhere';/);
  assert.match(f, /on conflict \(user_id\) do update set/);
  const upd = f.slice(f.indexOf('on conflict (user_id) do update set'), f.indexOf("return 'ok';"));
  for (const c of ['kakao_id = excluded.kakao_id', 'token_enc = excluded.token_enc', 'token_iv = excluded.token_iv', 'key_ver = excluded.key_ver',
    'connected_at = now()', 'last_ok_at = now()', 'updated_at = now()', 'claimed_at = null', 'broken_at = null', 'broken_reason = null'])
    assert.ok(upd.includes(c), '다시 연결 때 ' + c);
  assert.ok(!/sent_on/.test(upd), 'sent_on 은 늘 그대로(같은 날 두 통을 막는다 — 스펙과 다른 점 2)');
  assert.match(f, /exception when unique_violation then\s+return 'linked-elsewhere';/, '동시에 넣어 unique 에 걸려도 같은 답 · 아무것도 안 바꿈');
  const outs = (f.match(/return '([a-z-]+)'/g) || []).map((x) => x.slice(8, -1)).sort().join(',');
  assert.equal(outs, 'linked-elsewhere,linked-elsewhere,ok', "돌려주는 값은 'ok' · 'linked-elsewhere' 둘뿐");
});

test('⑤ kakao_memo_cleanup — 끊김 7일 · 보내기 없이 60일(연결한 날은 KST) · 지운 수', () => {
  const f = fnText('kakao_memo_cleanup');
  assert.match(f, /kakao_memo_cleanup\(p_today date\)/);
  assert.match(f, /returns int language plpgsql security invoker set search_path = public as \$\$/);
  assert.match(f, /if p_today is null then return 0; end if;/);
  assert.match(f, /delete from kakao_memo_links/);
  assert.match(f, /broken_at < now\(\) - interval '7 days'/);
  assert.match(f, /coalesce\(sent_on, \(connected_at at time zone 'Asia\/Seoul'\)::date\) < p_today - 60/);
  assert.match(f, /get diagnostics n = row_count;/);
  assert.doesNotMatch(f, /last_ok_at/, '정리 기준은 보내기 성공(sent_on)이지 토큰 갱신이 아니다');
});

test('⑥ 함수 셋 — 이 셋뿐 · revoke all(public 까지) · service_role 만', () => {
  const made = [...SQL.matchAll(/create or replace function public\.([a-z_]+)\(/g)].map((m) => m[1]).sort();
  assert.deepEqual(made, ['kakao_memo_claim', 'kakao_memo_cleanup', 'kakao_memo_link'], '함수는 이 셋뿐');
  for (const sig of ['kakao_memo_claim(date, int, boolean, uuid[])', 'kakao_memo_link(uuid, bigint, text, text, smallint)', 'kakao_memo_cleanup(date)']) {
    const esc = sig.replace(/[()[\]]/g, '\\$&');
    assert.match(SQL, new RegExp('revoke all on function public\\.' + esc + ' from public, anon, authenticated;'), sig + ' revoke');
    assert.match(SQL, new RegExp('grant execute on function public\\.' + esc + ' to service_role;'), sig + ' grant');
  }
});

test('⑦ 기록 합치기(member_merge.sql) — 네 자리 + 본체 · 표가 있을 때만 · 둘 다면 남는 쪽 줄 · 원본에만 있으면 옮기고 끊김', () => {
  const RAWM = read('supabase', 'member_merge.sql');
  const M = strip(RAWM);
  const trig = M.slice(M.indexOf('create or replace function public.redirect_merged_member_write'), M.indexOf('create or replace function public.member_merge_counts'));
  assert.match(trig, /'kakao_memo_links'\] loop[\s\S]*?redirect_merged_member_write\(''user_id''\)/, '① 쓰기 연결 트리거(user_id)');
  const counts = M.slice(M.indexOf('create or replace function public.member_merge_counts'), M.indexOf('create or replace function public.admin_preview_member_merge'));
  assert.match(counts, /'kakao_memo_links'\] loop/, '② member_merge_counts(미리보기 · before/after)');
  const body = M.slice(M.indexOf('create or replace function public.admin_merge_members'));
  assert.match(body, /ref\.tbl::text not in \([^)]*'kakao_memo_links'\) then/, '③ FK 허용 목록');
  assert.match(body, /c\.table_name not in \([^)]*'kakao_memo_links'\)\s+loop/, '④ user_id 허용 목록');
  const at = body.indexOf("if to_regclass('public.kakao_memo_links') is not null then");
  assert.ok(at > 0, '본체에 표가 있을 때만 도는 덩이가 없다');
  assert.ok(at < body.indexOf('delete from public.users where id=s.id'), '원본 사용자를 지우기 전에 옮긴다(아니면 cascade 로 조용히 사라진다)');
  const k = body.slice(at);
  const blk = k.slice(0, k.indexOf('\n  end if;') + 10);
  assert.match(blk, /if exists \(select 1 from public\.kakao_memo_links where user_id=t\.id\) then/, '남는 쪽에 줄이 있는지로 가른다');
  assert.match(blk, /update public\.kakao_memo_links w set sent_on=greatest\(w\.sent_on, l\.sent_on\)/, '둘 다면 보낸 날은 늦은 쪽(한 계정 하루 한 통)');
  assert.ok(blk.includes('delete from public.kakao_memo_links where user_id=s.id;'), '둘 다면 원본 줄을 지운다');
  assert.ok(!blk.includes('delete from public.kakao_memo_links where user_id=t.id;'), '남는 쪽 줄은 지우지 않는다(원본 토큰은 옮겨도 풀리지 않는다)');
  assert.match(blk, /set user_id=t\.id, broken_at=now\(\), broken_reason='token', claimed_at=null/,
    '원본에만 있으면 옮기되 끊김(token) — 토큰 AAD 가 user_id 에 묶여 옮긴 암호문은 api 가 풀지 못한다(system:decrypt 로 매일 회차가 멈추지 않게)');
  assert.doesNotMatch(blk, /kakao\.com|unlink|logout/, 'SQL 안 — 카카오를 부르지 않는다');
  assert.ok(RAWM.includes('kakao_memo.sql (2026-12-24') && RAWM.includes('supabase/tests/member_merge_kakao.dev.sql'), '머리 「실행 순서」 두 줄');
});
