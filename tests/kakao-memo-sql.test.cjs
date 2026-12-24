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
//      · 여섯째 인자 p_guardian(카톡 판 보호자 확인 · 새 줄은 그 값 · 있는 줄은 greatest) · 옛 다섯 인자 꼴은 먼저 drop(T20c 고친 판)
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
    /broken_reason\s+text check \(broken_reason in \('token', 'scope', 'not-talk-user', 'decrypt'\)\),/,
    /updated_at\s+timestamptz not null default now\(\)\s*\n\);/,
  ];
  for (const re of want) assert.match(t, re);
  const cols = t.split('\n').slice(1, -1).map((l) => (l.trim().match(/^([a-z_]+)\s/) || [])[1]).filter(Boolean);
  assert.deepEqual(cols, ['user_id', 'kakao_id', 'token_enc', 'token_iv', 'key_ver', 'connected_at', 'last_ok_at',
    'claimed_at', 'sent_on', 'broken_at', 'broken_reason', 'updated_at'], '칸은 이 열둘뿐(이름 · 차례)');
  // T20c 고친 판 — 카톡 판 보호자 확인 칸은 칸 더하기로(표가 이미 있는 DB 에도 붙게 · 여러 번 돌려도 안전) · users 에는 칸을 더하지 않는다
  const add = 'alter table public.kakao_memo_links add column if not exists guardian_ok_at timestamptz;';
  assert.ok(SQL.includes(add), add + ' 가 없다');
  assert.ok(SQL.indexOf(add) > SQL.indexOf('grant all on public.kakao_memo_links to service_role;'), '칸 더하기는 표 · 권한 세 줄 뒤');
  assert.ok(SQL.indexOf(add) < SQL.indexOf('create or replace function public.kakao_memo_link('), '칸 더하기는 그 칸을 쓰는 kakao_memo_link 보다 앞');
  assert.doesNotMatch(SQL, /alter table public\.users/, 'users 에 칸을 더하지 않는다(login 응답이 users 줄을 통째로 돌려준다)');
  // 끊김 까닭 'decrypt'(최종 검토 daily-5 — 풀 수 없는 줄) — 표가 이미 있는 DB 에도 붙도록 CHECK 를 지우고 다시 단다(여러 번 돌려도 안전)
  const dropC = 'alter table public.kakao_memo_links drop constraint if exists kakao_memo_links_broken_reason_check;';
  const addC = "alter table public.kakao_memo_links add constraint kakao_memo_links_broken_reason_check check (broken_reason in ('token', 'scope', 'not-talk-user', 'decrypt'));";
  assert.ok(SQL.includes(dropC), dropC + ' 가 없다');
  assert.ok(SQL.includes(addC), addC + ' 가 없다');
  assert.ok(SQL.indexOf(dropC) < SQL.indexOf(addC) && SQL.indexOf(dropC) > SQL.indexOf('grant all on public.kakao_memo_links to service_role;'), '지우고 → 달기 · 표 · 권한 세 줄 뒤');
  // 허용 목록 세 곳 — api 가 적는 끊김 까닭은 모두 CHECK 안에(화면은 까닭을 보이지 않는다 — kmStatus 는 on · off · broken 만)
  const KM = read('supabase', 'functions', 'api', 'kakao-memo.ts');
  for (const why of ['token', 'scope', 'not-talk-user', 'decrypt']) assert.ok(KM.includes('"' + why + '"'), 'kakao-memo.ts 에 끊김 까닭 ' + why);
  assert.ok(KM.includes('reason: "decrypt"'), 'kmDaily 가 풀 수 없는 줄을 decrypt 로 적는다');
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
  assert.match(f, /kakao_memo_link\(p_user uuid, p_kakao_id bigint, p_enc text, p_iv text, p_ver smallint, p_guardian timestamptz default null\)/,
    '여섯째 인자 p_guardian(카톡 판 보호자 확인 · 기본 null — 다섯 인자로 부르는 옛 api 도 그대로 돈다)');
  assert.match(f, /returns text language plpgsql security invoker set search_path = public as \$\$/);
  // 옛 다섯 인자 꼴은 먼저 지운다(create or replace 는 겹치기 꼴을 하나 더 만든다) — 만들기 바로 앞
  const drop = 'drop function if exists public.kakao_memo_link(uuid, bigint, text, text, smallint);';
  assert.ok(SQL.includes(drop), drop + ' 가 없다');
  assert.ok(SQL.indexOf(drop) < SQL.indexOf('create or replace function public.kakao_memo_link('), '옛 꼴 지우기는 만들기 앞');
  assert.match(f, /insert into kakao_memo_links\(user_id, kakao_id, token_enc, token_iv, key_ver, guardian_ok_at\)\s+values \(p_user, p_kakao_id, p_enc, p_iv, p_ver, p_guardian\)/,
    '새 줄은 p_guardian 그대로');
  const iElse = f.indexOf('where kakao_id = p_kakao_id and user_id <> p_user');
  const iIns = f.indexOf('insert into kakao_memo_links');
  assert.ok(iElse > 0 && iElse < iIns, '다른 계정 줄을 넣기 전에 본다');
  assert.match(f.slice(iElse, iIns), /return 'linked-elsewhere';/);
  // 같은 카카오가 다른 계정의 끊긴 줄에 있으면 그 줄을 지우고 새 연결을 받는다(최종 검토 server-4) — 끊기지 않은 줄이면 그대로 linked-elsewhere
  const delB = 'delete from kakao_memo_links where kakao_id = p_kakao_id and user_id <> p_user and broken_at is not null;';
  assert.ok(f.includes(delB), delB + ' 가 없다');
  assert.ok(f.indexOf(delB) < f.indexOf('if exists (select 1 from kakao_memo_links where kakao_id = p_kakao_id and user_id <> p_user) then'), '끊긴 줄 지우기가 「다른 계정 줄 있음」 판정보다 앞');
  assert.match(f, /on conflict \(user_id\) do update set/);
  const upd = f.slice(f.indexOf('on conflict (user_id) do update set'), f.indexOf("return 'ok';"));
  for (const c of ['kakao_id = excluded.kakao_id', 'token_enc = excluded.token_enc', 'token_iv = excluded.token_iv', 'key_ver = excluded.key_ver',
    'connected_at = now()', 'last_ok_at = now()', 'updated_at = now()', 'claimed_at = null', 'broken_at = null', 'broken_reason = null',
    'guardian_ok_at = greatest(kakao_memo_links.guardian_ok_at, excluded.guardian_ok_at)'])
    assert.ok(upd.includes(c), '다시 연결 때 ' + c);
  assert.ok(!/guardian_ok_at = excluded\.guardian_ok_at/.test(upd), '카톡 판 확인을 덮어쓰지 않는다 — greatest(null 은 건너뜀)');
  assert.ok(!/sent_on/.test(upd), 'sent_on 은 늘 그대로(같은 날 두 통을 막는다 — 스펙과 다른 점 2)');
  assert.match(f, /exception when unique_violation then\s+return 'linked-elsewhere';/, '동시에 넣어 unique 에 걸려도 같은 답 · 아무것도 안 바꿈');
  const outs = (f.match(/return '([a-z-]+)'/g) || []).map((x) => x.slice(8, -1)).sort().join(',');
  assert.equal(outs, 'linked-elsewhere,linked-elsewhere,ok', "돌려주는 값은 'ok' · 'linked-elsewhere' 둘뿐");
});

test('⑤ kakao_memo_cleanup — 끊김 7일 · 보내기 없이 60일(마지막으로 보낸 날 · 연결한 날(KST) 가운데 늦은 날부터) · 지운 수', () => {
  const f = fnText('kakao_memo_cleanup');
  assert.match(f, /kakao_memo_cleanup\(p_today date\)/);
  assert.match(f, /returns int language plpgsql security invoker set search_path = public as \$\$/);
  assert.match(f, /if p_today is null then return 0; end if;/);
  assert.match(f, /delete from kakao_memo_links/);
  assert.match(f, /broken_at < now\(\) - interval '7 days'/);
  // greatest(최종 검토 daily-4) — 다시 연결하면 연결한 날부터 다시 센다(옛 sent_on 때문에 새 연결이 며칠 만에 지워지지 않게) · null 은 greatest 가 건너뛴다
  assert.match(f, /greatest\(sent_on, \(connected_at at time zone 'Asia\/Seoul'\)::date\) < p_today - 60/);
  assert.doesNotMatch(f, /coalesce\(sent_on/, '옛 기준 coalesce(sent_on, …) 는 다시 연결한 줄을 일찍 지운다');
  assert.match(f, /get diagnostics n = row_count;/);
  assert.doesNotMatch(f, /last_ok_at/, '정리 기준은 보내기 성공(sent_on)이지 토큰 갱신이 아니다');
});

test('⑥ 함수 셋 — 이 셋뿐 · revoke all(public 까지) · service_role 만', () => {
  const made = [...SQL.matchAll(/create or replace function public\.([a-z_]+)\(/g)].map((m) => m[1]).sort();
  assert.deepEqual(made, ['kakao_memo_claim', 'kakao_memo_cleanup', 'kakao_memo_link'], '함수는 이 셋뿐');
  for (const sig of ['kakao_memo_claim(date, int, boolean, uuid[])', 'kakao_memo_link(uuid, bigint, text, text, smallint, timestamptz)', 'kakao_memo_cleanup(date)']) {
    const esc = sig.replace(/[()[\]]/g, '\\$&');
    assert.match(SQL, new RegExp('revoke all on function public\\.' + esc + ' from public, anon, authenticated;'), sig + ' revoke');
    assert.match(SQL, new RegExp('grant execute on function public\\.' + esc + ' to service_role;'), sig + ' grant');
  }
  assert.ok(!/(revoke|grant)[^;]*kakao_memo_link\(uuid, bigint, text, text, smallint\)/.test(SQL), '권한 줄은 여섯 인자 꼴로(옛 다섯 인자 꼴은 지웠다)');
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
  assert.match(blk, /update public\.kakao_memo_links w set [^;]*guardian_ok_at=greatest\(w\.guardian_ok_at, l\.guardian_ok_at\)[^;]*from public\.kakao_memo_links l where w\.user_id=t\.id and l\.user_id=s\.id;/,
    '둘 다면 카톡 판 보호자 확인도 늦은 쪽(T20c 고친 판 · 원본에서 받은 확인을 잃지 않게)');
  assert.ok(blk.includes('delete from public.kakao_memo_links where user_id=s.id;'), '둘 다면 원본 줄을 지운다');
  assert.ok(!blk.includes('delete from public.kakao_memo_links where user_id=t.id;'), '남는 쪽 줄은 지우지 않는다(원본 토큰은 옮겨도 풀리지 않는다)');
  assert.match(blk, /set user_id=t\.id, broken_at=now\(\), broken_reason='token', claimed_at=null/,
    '원본에만 있으면 옮기되 끊김(token) — 토큰 AAD 가 user_id 에 묶여 옮긴 암호문은 api 가 풀지 못한다(system:decrypt 로 매일 회차가 멈추지 않게)');
  assert.doesNotMatch(blk, /kakao\.com|unlink|logout/, 'SQL 안 — 카카오를 부르지 않는다');
  assert.ok(RAWM.includes('kakao_memo.sql (2026-12-24') && RAWM.includes('supabase/tests/member_merge_kakao.dev.sql'), '머리 「실행 순서」 두 줄');
});

test('⑧ 크론 SQL(kakao_memo_cron.sql · 운영 전용) — 두 작업 · 시각 · 액션 · 회차 · Vault 이름 · 자리표 주소 · 키 없음 · 개발이면 알리기만', () => {
  const c = read('supabase', 'kakao_memo_cron.sql');
  const code = strip(c);
  assert.ok(c.includes("v_url text := 'YOUR_API_URL';"), '주소는 자리표로 커밋');
  assert.ok(!/sb_secret_|sb_publishable_|eyJ[A-Za-z0-9_-]{10,}/.test(c), '키 모양이 없다');
  assert.ok(!/v_key|YOUR_SERVICE_ROLE_KEY/.test(code), '키 자리표 · 변수가 없다(키는 Vault)');
  const iUn = c.indexOf("perform cron.unschedule(jobid) from cron.job where jobname in ('kakao-memo-5', 'kakao-memo-5b');");
  const iA = c.indexOf("perform cron.schedule('kakao-memo-5', '0 20 * * *',");
  const iB = c.indexOf("perform cron.schedule('kakao-memo-5b', '20 20 * * *',");
  assert.ok(iUn > 0 && iUn < iA && iA < iB, '지우고 다시 건다 — 20:00 · 20:20 UTC = 05:00 · 05:20 KST');
  const iNotice = c.indexOf('raise notice');
  assert.ok(c.indexOf("extname = 'pg_cron'") < iNotice && c.indexOf("extname = 'pg_net'") < iNotice && iNotice < iUn, 'pg_cron · pg_net 이 없으면(개발) 알리기만');
  assert.match(c, /raise notice '[^']*';\s+return;/, '알린 뒤 아무것도 걸지 않고 끝난다');
  const iNoKey = c.indexOf("raise exception 'Vault 에 edu_remind_service_key");
  assert.ok(iNotice < iNoKey && iNoKey < iUn && c.slice(c.lastIndexOf('if not exists', iNoKey), iNoKey).includes("from vault.decrypted_secrets where name = 'edu_remind_service_key'"),
    'Vault 에 그 이름이 없으면 걸지 않고 멈춘다(개발은 그 전에 알리고 끝)');
  assert.ok(c.indexOf("raise exception 'YOUR_API_URL") > 0 && c.indexOf("raise exception 'YOUR_API_URL") < iUn, '주소 자리표 그대로면 멈춘다');
  const cmds = c.split('format($cmd$').slice(1).map((x) => x.slice(0, x.indexOf('$cmd$, v_url))')));
  assert.equal(cmds.length, 2, '명령은 둘(05:00 · 05:20)');
  [['a', cmds[0]], ['b', cmds[1]]].forEach(([run, cmd]) => {
    assert.ok(cmd.includes("'x-internal-key',(select decrypted_secret from vault.decrypted_secrets where name = 'edu_remind_service_key'))"),
      '명령은 돌 때마다 Vault 에서 이름으로 읽는다(키를 명령에 박지 않는다) — ' + run);
    assert.ok(cmd.includes("body := jsonb_build_object('action','internalKakaoMemoDaily','run','" + run + "')"), '액션 · 회차 ' + run);
    assert.ok(cmd.includes('timeout_milliseconds := 120000'), '응답이 net._http_response 에 남게(회차 한도 100초보다 길게) — ' + run);
    assert.equal((cmd.match(/%L/g) || []).length, 1, '명령에 끼우는 값은 주소 하나뿐 — ' + run);
  });
  assert.ok(!/'daily'|sendPush|latestVerse|dailyPushContent|INTERNAL_CRON_OK|cronOnly/.test(code), '아침 알림 · latestVerse · cronOnly 와 무관');
});

test('⑨ Vault 키(edu_remind_service_key)를 읽는 작업 수 — 다섯 파일 여섯 자리 + 새 크론 파일이 「열하나」 · 카톡 크론 이름이 적혀 있다', () => {
  const files = [
    ['supabase', 'duty_remind_cron.sql'], ['supabase', 'edu_remind_cron.sql'], ['supabase', 'monitor_watch_cron.sql'],
    ['supabase', 'push_report_cron.sql'], ['docs', 'notes', 'security-check.md'], ['supabase', 'kakao_memo_cron.sql'],
  ];
  for (const f of files) {
    const t = read(...f);
    const name = f.join('/');
    assert.ok(!t.includes('아홉'), name + ' 에 「아홉」이 남았다 — 크론 둘을 더해 「열하나」');
    assert.ok(t.includes('열하나'), name + ' 에 「열하나」가 없다');
    assert.ok(t.includes('kakao-memo-5'), name + ' 에 카톡 크론 이름이 없다(서비스 키를 바꾸는 날 빠뜨리지 않게)');
  }
  const edu = read('supabase', 'edu_remind_cron.sql');
  assert.equal(edu.split('열하나').length - 1 >= 3, true, 'edu_remind_cron.sql 은 두 자리(머리 · 해제) 모두');
});
