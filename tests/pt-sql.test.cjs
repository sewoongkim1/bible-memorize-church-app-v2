// 📿 나의 기도제목 SQL 꼴(2026-12-21 · 12-22 고침) — supabase/prayer_topics.sql 을 글자로 본다(DB 없이 · 꾸러미 없이)
//
//   node --test tests/pt-sql.test.cjs
//
// 무엇을 지키나
//   ① 표 셋 — RLS · public·anon·authenticated revoke · 서비스 키에만 grant · 정책 없음 · TO authenticated/anon 없음
//   ② prayer_topics 칸 — user_id FK(cascade) · 제목 1~100(줄바꿈 가능 · 이름 붙인 검사) · 분류 여섯(이름 붙인 검사) · 메모 500 · 상태 둘 · 응답 날짜와 상태가 맞물림 · 감사 메모 300
//   ③ prayer_checkins — 하루 한 줄: 기본키 (user_id, day) · 기도제목 번호가 없다(기도제목마다가 아니다) · cascade · 메모 200
//   ④ prayer_texts — 성도 한 분에 한 줄 · 4000자 · 하루 횟수 0~3
//   ⑤ 옛 판(prayer_days)에서 올라오는 길 — (성도, 날짜)로 합쳐 옮기고 옛 표를 지운다 · 옛 표가 없으면 아무것도 안 한다
//   ⑥ 개수 제한 트리거 — 활성 20 · 전체 300 · 잠금 7240930 · 이름이 trg_ 로 시작(redirect_merged_member_write 보다 뒤) · status 가 바뀔 때만
//   ⑦ 기도문 하루 3번 — claim(잠금 7240931 · 넘으면 prayer-text-day-limit) · release(돌려준다)
//   ⑧ prayer_list — user_id 를 싣지 않는다 · 칸 이름 · 주일(일)~토요일 일곱 칸 · 입력한 날(KST) · 기도문 · stable · search_path
//   ⑨ 함수 execute — public · anon · authenticated revoke · service_role 만 grant
//   ⑩ 지우면 정말 지운다 — deleted_at 칸이 없다
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');

const root = path.resolve(__dirname, '..');
const RAW = fs.readFileSync(path.join(root, 'supabase', 'prayer_topics.sql'), 'utf8').replace(/\r\n/g, '\n');
const SQL = RAW.split('\n').map((l) => l.replace(/--.*$/, '')).join('\n');   // 주석을 뗀다(주석 속 낱말을 세지 않게)

const TABLES = ['prayer_topics', 'prayer_checkins', 'prayer_texts'];
const tableText = (t) => {
  const a = SQL.indexOf('create table if not exists public.' + t + ' (');
  assert.ok(a >= 0, t + ' 를 만들지 않는다');
  return SQL.slice(a, SQL.indexOf('\n);', a) + 3);
};
const fnText = (f) => {
  const a = SQL.indexOf('create or replace function public.' + f + '(');
  assert.ok(a >= 0, f + ' 를 못 찾았다');
  const b = SQL.indexOf('$$;', SQL.indexOf('$$', a) + 2);
  assert.ok(b > a, f + ' 의 끝($$;)을 못 찾았다');
  return SQL.slice(a, b);
};

test('① 표 셋 — RLS · revoke · 정책 없음 · 공개 역할에 열지 않음', () => {
  for (const t of TABLES) {
    tableText(t);
    assert.match(SQL, new RegExp('alter table public\\.' + t + ' enable row level security;'), t + ' RLS');
    assert.match(SQL, new RegExp('revoke all on public\\.' + t + ' from public, anon, authenticated;'), t + ' revoke');
    assert.match(SQL, new RegExp('grant all on public\\.' + t + ' to service_role;'), t + ' service_role grant');
  }
  assert.doesNotMatch(SQL, /create policy/i, '정책을 만들지 않는다 — api(서비스 키)만 읽고 쓴다');
  assert.doesNotMatch(SQL, /\bto\s+(authenticated|anon|public)\b/i, '공개 역할에 아무것도 열지 않는다');
  assert.match(SQL, /^begin;\nset local lock_timeout = '5s';/m, '한 묶음 · 잠금을 오래 기다리지 않는다(앱 쓰기를 줄 세워 멈추지 않게)');
  assert.match(SQL.trimEnd(), /commit;$/);
});

test('② prayer_topics 칸 — 제목 1~100 · 분류 여섯 · 이름 붙인 검사로 옛 표도 같은 규칙', () => {
  const t = tableText('prayer_topics');
  assert.match(t, /id\s+uuid primary key default gen_random_uuid\(\)/);
  assert.match(t, /user_id\s+uuid not null references public\.users\(id\) on delete cascade/);
  assert.match(t, /title\s+text not null,/, '제목 칸의 검사는 표 안이 아니라 아래 이름 붙인 검사로(옛 표도 같은 규칙이 되게)');
  assert.match(t, /category\s+text not null default 'me',/);
  assert.match(t, /note\s+text not null default '' check \(char_length\(note\) <= 500\)/);
  assert.match(t, /status\s+text not null default 'praying' check \(status in \('praying', 'answered'\)\)/);
  assert.match(t, /answered_at\s+date,/);
  assert.match(t, /answer_note\s+text not null default '' check \(char_length\(answer_note\) <= 300\)/);
  assert.match(t, /created_at\s+timestamptz not null default now\(\)/, '입력한 날');
  assert.match(t, /check \(\(status = 'answered'\) = \(answered_at is not null\)\)/, '응답받음일 때만 응답 날짜가 있다');
  // 이미 있는 표(옛 판)도 따라오게 — 칸 더하기 · 옛 검사 걷기 · 이름 붙인 검사
  assert.match(SQL, /alter table public\.prayer_topics add column if not exists category text not null default 'me';/);
  assert.match(SQL, /alter table public\.prayer_topics drop constraint if exists prayer_topics_title_check;/, '옛 판의 이름 없는 제목 검사(1~60 · 줄바꿈 없음)를 걷는다');
  assert.match(SQL, /alter table public\.prayer_topics drop constraint if exists prayer_topics_title_len;\nalter table public\.prayer_topics add constraint prayer_topics_title_len check \(char_length\(title\) between 1 and 100\);/);
  assert.match(SQL, /alter table public\.prayer_topics drop constraint if exists prayer_topics_category_chk;\nalter table public\.prayer_topics add constraint prayer_topics_category_chk check \(category in \('me', 'church', 'mission', 'family', 'friend', 'work', 'etc'\)\);/);
  assert.doesNotMatch(SQL, /position\(chr\(10\) in title\)/, '제목에 줄바꿈이 들어갈 수 있다(3줄 칸)');
  assert.doesNotMatch(SQL, /between 1 and 60/, '60자 제한은 없다');
  assert.match(SQL, /create index if not exists prayer_topics_user on public\.prayer_topics\(user_id, created_at desc\);/);
});

test('③ prayer_checkins — 하루 한 줄(기본키 (user_id, day)) · 기도제목 번호 없음 · cascade · 메모 200', () => {
  const t = tableText('prayer_checkins');
  assert.match(t, /user_id\s+uuid not null references public\.users\(id\) on delete cascade/);
  assert.match(t, /day\s+date not null/);
  assert.match(t, /note\s+text not null default '' check \(char_length\(note\) <= 200\)/);
  assert.match(t, /created_at\s+timestamptz not null default now\(\)/);
  assert.match(t, /primary key \(user_id, day\)/, '성도 한 분에 하루 한 줄(기도제목과 상관없이)');
  assert.doesNotMatch(t, /topic_id|prayer_topics/, '기도제목마다가 아니다 — 기도제목을 지워도 기도한 날은 남는다');
});

test('④ prayer_texts — 성도 한 분에 한 줄 · 4000자 · 하루 횟수 0~3', () => {
  const t = tableText('prayer_texts');
  assert.match(t, /user_id\s+uuid primary key references public\.users\(id\) on delete cascade/);
  assert.match(t, /body\s+text not null default '' check \(char_length\(body\) <= 4000\)/);
  assert.match(t, /source_hash\s+text not null default ''/);
  assert.match(t, /made_at\s+timestamptz,/);
  assert.match(t, /made_day\s+date,/);
  assert.match(t, /day_count\s+int not null default 0 check \(day_count between 0 and 3\)/);
});

test('⑤ 옛 판(prayer_days)에서 올라오는 길 — (성도, 날짜)로 합쳐 옮기고 옛 표를 지운다 · 없으면 아무것도 안 한다', () => {
  assert.doesNotMatch(SQL, /create table[^;]*prayer_days/i, '옛 표를 새로 만들지 않는다');
  const a = SQL.indexOf('do $mig$');
  assert.ok(a >= 0, '옮기는 do 블록이 없다');
  const b = SQL.indexOf('$mig$;', a + 8);
  assert.ok(b > a, 'do 블록의 끝을 못 찾았다');
  const m = SQL.slice(a, b);
  assert.match(m, /if to_regclass\('public\.prayer_days'\) is not null then/, '옛 표가 있을 때만(새 DB · 이미 옮긴 DB 는 아무것도 안 한다)');
  assert.match(m, /insert into public\.prayer_checkins \(user_id, day, note, created_at\)/);
  assert.match(m, /group by d\.user_id, d\.day/, '같은 날 여러 줄은 한 줄로');
  assert.match(m, /left\(coalesce\(string_agg\(nullif\(d\.note, ''\), ' \/ ' order by d\.created_at\), ''\), 200\)/, '메모는 이어 붙여 200자까지');
  assert.match(m, /on conflict \(user_id, day\) do nothing/, '두 번 돌려도 안전');
  assert.ok(m.indexOf('insert into') < m.indexOf('drop table public.prayer_days;'), '옮긴 뒤에 지운다');
  assert.ok(SQL.indexOf('create table if not exists public.prayer_checkins (') < a, '옮겨 담을 표를 먼저 만든다');
});

test('⑥ 개수 제한 트리거 — 활성 20 · 전체 300 · 잠금 · 이름 차례 · status 가 바뀔 때만', () => {
  const f = fnText('prayer_topics_limit');
  assert.match(f, /returns trigger/);
  assert.match(f, /set search_path = public/);
  assert.match(f, /pg_advisory_xact_lock\(7240930, hashtext\(new\.user_id::text\)\)/);
  assert.match(f, /if n >= 300 then raise exception 'prayer-limit-total'; end if;/);
  assert.match(f, /if n >= 20 then raise exception 'prayer-limit'; end if;/);
  assert.ok(f.indexOf('prayer-limit-total') < f.indexOf("'prayer-limit';"), '전체 상한을 먼저 본다(말이 prayer-limit 으로 시작해 api 가 total 을 먼저 가른다)');
  assert.match(f, /old\.status is distinct from 'praying'/, '다시 기도 중으로 돌릴 때도 센다');
  assert.match(SQL, /drop trigger if exists trg_prayer_topics_limit on public\.prayer_topics;/);
  assert.match(SQL, /create trigger trg_prayer_topics_limit before insert or update of status on public\.prayer_topics\s+for each row execute function public\.prayer_topics_limit\(\);/);
  assert.ok('trg_prayer_topics_limit' > 'redirect_merged_member_write', '트리거는 이름 차례로 돈다 — 합치기의 쓰기 연결(redirect_…)보다 뒤여야 한다');
});

test('⑦ 기도문 하루 3번 — claim 은 AI 부르기 전에 센다(잠금 · 넘으면 오류) · release 는 돌려준다', () => {
  const c = fnText('prayer_text_claim');
  assert.match(c, /prayer_text_claim\(p_user uuid, p_today date\) returns int/);
  assert.match(c, /set search_path = public/);
  assert.match(c, /pg_advisory_xact_lock\(7240931, hashtext\(p_user::text\)\)/, '두 기기가 동시에 눌러도 3번을 넘지 않게');
  assert.match(c, /used := case when found and r\.made_day = p_today then r\.day_count else 0 end;/, '오늘이 아닌 줄은 0 부터');
  assert.match(c, /if used >= 3 then raise exception 'prayer-text-day-limit'; end if;/);
  assert.match(c, /on conflict \(user_id\) do update set made_day = p_today, day_count = used \+ 1/, '줄이 없어도 센다');
  assert.match(c, /return used \+ 1;/);
  const r = fnText('prayer_text_release');
  assert.match(r, /prayer_text_release\(p_user uuid, p_today date\) returns void/);
  assert.match(r, /set search_path = public/);
  assert.match(r, /day_count = greatest\(day_count - 1, 0\) where user_id = p_user and made_day = p_today/, '오늘 센 것만 돌려준다 · 0 밑으로 안 간다');
  assert.ok(SQL.indexOf('7240930') !== SQL.indexOf('7240931'), '두 잠금 번호는 다르다');
});

test('⑧ prayer_list — user_id 없음 · 칸 이름 · 주일~토요일 일곱 칸 · 입력한 날(KST) · 기도문', () => {
  const f = fnText('prayer_list');
  assert.match(f, /prayer_list\(p_user uuid, p_today date\)/);
  assert.match(f, /returns jsonb/);
  assert.match(f, /language sql stable/);
  assert.match(f, /set search_path = public/);
  for (const k of ['topics', 'daily', 'prayer', 'id', 'title', 'note', 'category', 'status', 'createdAt', 'answeredAt', 'answerNote', 'total', 'week', 'todayDone', 'todayNote', 'body', 'hash', 'madeAt', 'usedToday'])
    assert.match(f, new RegExp("'" + k + "',"), k + ' 칸');
  assert.doesNotMatch(f, /'user_id'/, '응답 칸에 user_id 를 싣지 않는다');
  assert.doesNotMatch(f, /'days'|topic_id/, '기도제목마다의 기도한 날은 없다');
  assert.match(f, /generate_series\(0, 6\)/, '일곱 칸');
  assert.match(f, /c\.day = p_today - extract\(dow from p_today\)::int \+ g/, '한 주는 주일(일요일 · dow 0)부터 — 맨 앞 칸 = 주일');
  assert.match(f, /order by g\)/, '칸 차례');
  assert.match(f, /'createdAt', \(t\.created_at at time zone 'Asia\/Seoul'\)::date/, '입력한 날은 한국 날짜');
  assert.match(f, /order by t\.created_at desc, t\.id/, '새것 먼저');
  assert.match(f, /where t\.user_id = p_user/, '본인 줄만');
  assert.match(f, /where x\.user_id = p_user/, '본인 기도문만');
  assert.match(f, /'usedToday', case when x\.made_day = p_today then x\.day_count else 0 end/, '오늘 센 횟수(날이 바뀌면 0)');
  assert.match(f, /'madeAt', case when x\.made_at is null then null else \(x\.made_at at time zone 'Asia\/Seoul'\)::date end/, '만든 날도 한국 날짜(지운 줄은 null)');
});

test('⑨ 함수 execute — service_role 만', () => {
  for (const sig of ['prayer_list(uuid, date)', 'prayer_topics_limit()', 'prayer_text_claim(uuid, date)', 'prayer_text_release(uuid, date)']) {
    const esc = sig.replace(/[()]/g, '\\$&');
    assert.match(SQL, new RegExp('revoke execute on function public\\.' + esc + ' from public, anon, authenticated;'), sig + ' revoke');
    assert.match(SQL, new RegExp('grant execute on function public\\.' + esc + ' to service_role;'), sig + ' grant');
  }
});

test('⑩ 지우면 정말 지운다 — deleted_at 이 없다(개인정보 안내 「지우면 지워진다」)', () => {
  assert.doesNotMatch(SQL, /deleted_at/);
});
