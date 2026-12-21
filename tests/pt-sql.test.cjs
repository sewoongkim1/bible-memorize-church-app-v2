// 📿 나의 기도제목 SQL 꼴(2026-12-21) — supabase/prayer_topics.sql 을 글자로 본다(DB 없이 · 꾸러미 없이)
//
//   node --test tests/pt-sql.test.cjs
//
// 무엇을 지키나
//   ① 표 둘 — RLS · public·anon·authenticated revoke · 서비스 키에만 grant · 정책 없음 · TO authenticated/anon 없음
//   ② prayer_topics 칸 — user_id FK(cascade) · 제목 1~60 · 줄바꿈 없음 · 메모 500 · 상태 둘 · 응답 날짜와 상태가 맞물림 · 감사 메모 300
//   ③ prayer_days — (기도제목, 날짜)가 기본키 · 둘 다 cascade · 메모 200
//   ④ 개수 제한 트리거 — 활성 20 · 전체 300 · 잠금 7240930 · 이름이 trg_ 로 시작(redirect_merged_member_write 보다 뒤) · status 가 바뀔 때만
//   ⑤ prayer_list — user_id 를 싣지 않는다 · 칸 이름 · 최근 7일 · stable · search_path
//   ⑥ 함수 execute — public · anon · authenticated revoke · service_role 만 grant
//   ⑦ 지우면 정말 지운다 — deleted_at 칸이 없다
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');

const root = path.resolve(__dirname, '..');
const RAW = fs.readFileSync(path.join(root, 'supabase', 'prayer_topics.sql'), 'utf8').replace(/\r\n/g, '\n');
const SQL = RAW.split('\n').map((l) => l.replace(/--.*$/, '')).join('\n');   // 주석을 뗀다(주석 속 낱말을 세지 않게)

const TABLES = ['prayer_topics', 'prayer_days'];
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

test('① 표 둘 — RLS · revoke · 정책 없음 · 공개 역할에 열지 않음', () => {
  for (const t of TABLES) {
    tableText(t);
    assert.match(SQL, new RegExp('alter table public\\.' + t + ' enable row level security;'), t + ' RLS');
    assert.match(SQL, new RegExp('revoke all on public\\.' + t + ' from public, anon, authenticated;'), t + ' revoke');
    assert.match(SQL, new RegExp('grant all on public\\.' + t + ' to service_role;'), t + ' service_role grant');
  }
  assert.doesNotMatch(SQL, /create policy/i, '정책을 만들지 않는다 — api(서비스 키)만 읽고 쓴다');
  assert.doesNotMatch(SQL, /\bto\s+(authenticated|anon|public)\b/i, '공개 역할에 아무것도 열지 않는다');
});

test('② prayer_topics 칸', () => {
  const t = tableText('prayer_topics');
  assert.match(t, /id\s+uuid primary key default gen_random_uuid\(\)/);
  assert.match(t, /user_id\s+uuid not null references public\.users\(id\) on delete cascade/);
  assert.match(t, /title\s+text not null check \(char_length\(title\) between 1 and 60 and position\(chr\(10\) in title\) = 0\)/);
  assert.match(t, /note\s+text not null default '' check \(char_length\(note\) <= 500\)/);
  assert.match(t, /status\s+text not null default 'praying' check \(status in \('praying', 'answered'\)\)/);
  assert.match(t, /answered_at\s+date,/);
  assert.match(t, /answer_note\s+text not null default '' check \(char_length\(answer_note\) <= 300\)/);
  assert.match(t, /check \(\(status = 'answered'\) = \(answered_at is not null\)\)/, '응답받음일 때만 응답 날짜가 있다');
  assert.match(SQL, /create index if not exists prayer_topics_user on public\.prayer_topics\(user_id, created_at desc\);/);
});

test('③ prayer_days — 기본키 (topic_id, day) · cascade · 메모 200', () => {
  const t = tableText('prayer_days');
  assert.match(t, /topic_id\s+uuid not null references public\.prayer_topics\(id\) on delete cascade/);
  assert.match(t, /user_id\s+uuid not null references public\.users\(id\) on delete cascade/);
  assert.match(t, /day\s+date not null/);
  assert.match(t, /note\s+text not null default '' check \(char_length\(note\) <= 200\)/);
  assert.match(t, /primary key \(topic_id, day\)/, '같은 날 두 줄은 안 된다(하루 한 번)');
  assert.match(SQL, /create index if not exists prayer_days_user_day on public\.prayer_days\(user_id, day\);/);
});

test('④ 개수 제한 트리거 — 활성 20 · 전체 300 · 잠금 · 이름 차례 · status 가 바뀔 때만', () => {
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

test('⑤ prayer_list — user_id 없음 · 칸 이름 · 최근 7일', () => {
  const f = fnText('prayer_list');
  assert.match(f, /prayer_list\(p_user uuid, p_today date\)/);
  assert.match(f, /returns jsonb/);
  assert.match(f, /language sql stable/);
  assert.match(f, /set search_path = public/);
  for (const k of ['id', 'title', 'note', 'status', 'answeredAt', 'answerNote', 'days', 'week', 'todayDone', 'todayNote'])
    assert.match(f, new RegExp("'" + k + "',"), k + ' 칸');
  assert.doesNotMatch(f, /'user_id'/, '응답 칸에 user_id 를 싣지 않는다');
  assert.match(f, /generate_series\(0, 6\)/, '최근 7일');
  assert.match(f, /p_today - g/, '오늘이 맨 오른쪽(g = 0)');
  assert.match(f, /where t\.user_id = p_user/, '본인 줄만');
});

test('⑥ 함수 execute — service_role 만', () => {
  for (const sig of ['prayer_list(uuid, date)', 'prayer_topics_limit()']) {
    const esc = sig.replace(/[()]/g, '\\$&');
    assert.match(SQL, new RegExp('revoke execute on function public\\.' + esc + ' from public, anon, authenticated;'), sig + ' revoke');
    assert.match(SQL, new RegExp('grant execute on function public\\.' + esc + ' to service_role;'), sig + ' grant');
  }
});

test('⑦ 지우면 정말 지운다 — deleted_at 이 없다(개인정보 안내 「지우면 지워진다」)', () => {
  assert.doesNotMatch(SQL, /deleted_at/);
});
