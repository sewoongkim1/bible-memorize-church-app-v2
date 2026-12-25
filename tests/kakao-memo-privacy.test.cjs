// 💬 카톡으로 묵상 받기 — 개인정보 안내 세 자리(공개 방침 · 앱 안 안내 · 도움말 🔒)가 같은 말을 하는지(2026-12 · 계획 T23 · 설계 「개인정보 안내 세 자리」)
//
//   node --test tests/kakao-memo-privacy.test.cjs
//
// ⚠️ 꾸러미를 쓰지 않는다(node:test · node:assert · node:fs · node:path 뿐) — tools/preflight.py PURE_TESTS 에 걸어 배포 앞에서 돈다.
// GATE 는 친구가 카카오에서 본 것이다(T21 0단계 1 · T22 관문 ① ②). 운영 🧪 첫 관문 ㉠(T25)에서 다르게 보이면 GATE 를 고치고 세 자리를 함께 고친다.
// 우리는 카카오 연결 끊기를 부르지 않는다 — 끄기는 『카카오톡 메시지 전송』 동의 철회 + 교회 서버 줄 삭제뿐이라 「카카오 연결까지 지워」라고 쓰지 않는다.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const GATE = {
  appName: '성경말씀 암송 (고척교회)',   // 카카오 동의 화면 · 연결된 서비스 관리에 보이는 앱 이름(0단계 1 · 개발 · 운영이 같은 앱)
  nickAsked: false,      // 처음 연결하는 분 동의 화면에 닉네임(별명) 동의가 함께 뜨나(관문 ② · 운영은 ㉠ · 0단계 닉네임 「사용 안 함」이라 기대 아니오)
  oneItemRevoke: true,   // 연결된 서비스 관리에서 『카카오톡 메시지 전송』 하나만 거둘 수 있나(관문 ①)
  // 카카오 쪽에서 『카카오톡 메시지 전송』을 거두면 앱이 그 목록에서 통째로 빠지나(관문 Step 8 1·2차 — 이 앱이 묻는 동의가 그것 하나라 예 · 서버엔 broken_token).
  // 우리 [끄기]는 동의만 거두고 앱 연결은 남긴다(관문 Step 10 offRevokes) — 그래서 「동의만 거두셔도」 · 「끄신 뒤에도 그 목록에는 남습니다」는 쓰지 않는다(T23 고침 1).
  revokeDropsApp: true,
};

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const NL = String.fromCharCode(10);
const CR = String.fromCharCode(13);
function fnSlice(src, head) {
  const s = src.indexOf(head);
  assert.ok(s >= 0, head + ' 를 못 찾았다 — 이 검사가 낡았다');
  // 함수 끝 = 맨 앞 칸의 「}」(다음 function 이 더 앞이면 거기까지) — 함수 뒤 상수(설명서 MANUAL 등)를 끌어들이지 않는다
  //   (T26 · 설명서 「매일 묵상」 장의 카톡 한 줄 때문에 MANUAL 의 아이폰 설명 「알려 드려요」가 카톡 안내 덩어리로 잡혔다)
  const f = src.indexOf(NL + 'function ', s + head.length);
  const c = src.indexOf(NL + '}', s + head.length);
  const ends = [f, c >= 0 ? c + 2 : -1].filter((x) => x > s);
  return src.slice(s, ends.length ? Math.min(...ends) : undefined);
}
function cut(src, a, b, where) {
  const s = src.indexOf(a);
  assert.ok(s >= 0, where + ' 에서 ' + a + ' 를 못 찾았다');
  const e = src.indexOf(b, s + a.length);
  assert.ok(e > s, where + ' 에서 ' + b + ' 를 못 찾았다');
  return src.slice(s, e);
}
// 태그를 벗기고 줄바꿈 · 들여쓰기를 빈칸 하나로(방침 HTML 은 문장 중간에서 줄을 바꾼다)
function plain(s) {
  const one = s.split(CR).join('').split(NL).map((l) => l.trim()).join(' ');
  return one.replace(/<[^>]+>/g, '').split('  ').join(' ');
}

const privacy = read('privacy/index.html');
const app = read('app.js');
const PI = fnSlice(app, 'function renderPrivacyInfo(');
assert.ok(!PI.includes('const MANUAL = ['), 'renderPrivacyInfo 자르기가 설명서(MANUAL)까지 들어갔다 — fnSlice 가 함수 끝에서 멈추지 않는다');
const HELP = cut(fnSlice(app, 'function renderHelp('), '<h3>🔒 개인정보 안내</h3>', '</section>', 'renderHelp');
const PLACES = [['privacy/index.html', privacy], ['app.js renderPrivacyInfo', PI], ['app.js renderHelp 🔒', HELP]];

// 정리 숫자는 SQL 에서 읽는다(supabase/kakao_memo.sql kakao_memo_cleanup — 매일 05:00 · 05:20 회차 첫머리에 늘 돈다).
//   마지막으로 보낸 날 · 연결한 날(다시 연결 포함) 가운데 늦은 날이 D 이면 「D < 오늘 - STALE」 → D+(STALE+1) 날 새벽에 지운다.
//   「두 달」은 2월이 끼면 59~60일이라 그보다 짧다 — 예: 2027-01-01 에 보낸 뒤 거두면 두 달 = 3/1, 지우는 날 = 3/3(T23 고침 2)
const CLEAN = cut(read('supabase/kakao_memo.sql'), 'create or replace function public.kakao_memo_cleanup(', '$$;', 'supabase/kakao_memo.sql');
const STALE = Number((CLEAN.match(/greatest\(sent_on, [^;]*< p_today - ([0-9]+);/) || [])[1]);   // 최종 검토 daily-4 — 기준이 greatest(마지막으로 보낸 날, 연결한 날)
const BROKEN = Number((CLEAN.match(/broken_at < now\(\) - interval '([0-9]+) days'/) || [])[1]);

const K = {
  FIVE: '카카오 회원번호·메시지를 보내는 권한 토큰(암호화해 보관)·연결한 때·보낸 날·끊긴 때와 그 까닭',
  // 카톡 판 보호자 확인은 kakao_memo_links.guardian_ok_at 에 남는다(T20c) · 「…뿐」은 카카오 연결 정보로 좁힌다 — 카드로 연 묵상은 열람 기록(feature_log meditation-kakao)에 남는다(T23 고침 1)
  ONLY: '카카오 연결 정보로 교회가 저장하는 것은 이 다섯(과 그것을 처리한 시각 · 어린이 부서는 켤 때 받은 보호자 확인 시각)뿐',
  // 연결 판을 열면(켜기 전에도) 카카오 SDK(t1.kakaocdn.net)를 받는다(js/kakao-memo.js renderKmPanel → kmSdkLoad → pshKakaoLoad) — 📤 보내기 판과 같은 말(T23 고침 1)
  //   어린 부서는 보호자 확인 뒤 서버가 동의 주소를 준 다음에만 받는다(최종 검토 고침 B privacy-2) — 글이 「남을 수 있어요」라 그대로 참
  SDK: '카카오 기능을 불러오느라',
  SDK_PANEL: '⚙️ 설정에서 연결 판을 여실 때',
  GONE: '통째로 빠',              // 카카오 쪽에서 거두면 그 목록에서 앱이 빠진다(GATE.revokeDropsApp)
  KEEP_LINK: '앱 연결은 끊지 않',  // 우리 [끄기]는 앱 연결을 끊지 않는다(관문 Step 10) — 5항
  LOG: '열람 기록에 남아요',      // 카드로 연 묵상(?w=kmed → meditation-kakao) — 앱 안 카톡 묵상 절
  NICK: '카카오가 별명 동의를 함께 물을 수 있으나',
  DROP: '저장하지 않고 바로 버',
  SENT_LEFT: '이미 보낸 메시지는 카톡에 남고 교회가 지울 수 없',
  // 카카오 쪽에서 거둔 뒤 남은 연결 정보가 저절로 지워지는 기한(세 자리 다섯 곳) · 방침 3항 괄호의 차례(끊김 · 오래됨) — 숫자는 SQL 에서(T23 고침 2)
  AUTO_DEL: (STALE + 1) + '일 안에 저절로 지워',
  // 저절로 지워지는 경우 모두(T23 고침 3 F4) — 끊김 · 오래됨(SQL kakao_memo_cleanup) · 보호자 확인이 모자란 어린이(kakao-memo.ts 매일 회차 one() — 잡힌 줄을 보내기 전에 철회 + 삭제 ·
  //   묵상이 준비되지 않은 날 · 끊긴 줄 · 시험 명단 밖은 잡지 않으니 「다음 새벽」이 아니라 「보내려던 새벽」) · 거두기(kmPurge all) — 끝 글자 「지」까지만(방침 지웁니다 · 앱 지워요)
  HOW: '다만 끊긴 연결은 ' + BROKEN + '일이 지난 뒤 새벽에, ' + STALE + '일 동안 한 번도 보내지 못한 연결은 ' + (STALE + 1) + '일째 새벽에, 보호자 확인이 모자란 어린이 부서 연결은 묵상을 보내려던 새벽에 보내지 않고 지',
  ALL_GONE: '교회가 이 기능을 거두면 모두 지',
  // 연결 직후 확인 메시지(kakao-memo.ts kmWelcomeTemplate · kmFinish 의 kmSend · 콜백 「방금 … 확인 메시지를 보냈어요」 · T23 고침 3 F2)
  WELCOME: '확인 메시지 한 통',
  WELCOME_WHEN: '연결하신 그때',
  // 카카오 회원번호를 모으는 까닭(supabase/kakao_memo.sql kakao_id unique · kakao_memo_link 의 linked-elsewhere · T23 고침 3 F3)
  KID_USE: '한 카카오 계정이 두 이름으로 받지 않게 맞대 보는 데만',
  // 설정 칸이 안 보일 때의 끄기 길(설정 칸은 문 닫힘 · 🧪 명단 밖이고 그 기기에 연결 상태 기억이 없으면 숨는다 — app.js kmSlotShown · T23 고침 3 F5)
  NO_ROW: '칸이 보이지 않으면',
  // 그때 말씀하실 것 — 카톡 묵상만 끄는 요청(「기록을 모두 지우고 싶을 때」 상자는 되돌릴 수 없는 계정 삭제라 그리로 보내지 않는다 · 최종 검토 고침 B privacy-1)
  OFF_ONLY: '「카톡 묵상만 꺼 주세요」라고 말씀해 주세요',
  KEEP_REC: '다른 기록은 지우지 않',
  // 연결 정보는 화면에 안 나오고 본인 설정에는 상태만(app.js kmSettingHtml 「켜져 있어요 · 꺼져 있어요 · 카톡 연결이 끊겼어요」 · T23 고침 3 F6)
  HIDDEN: '카카오 회원번호·권한 토큰 같은 연결 정보는 어느 화면에도 나오지 않',
  STATE_ONLY: '켜짐·끊김 같은 상태만 보',
  // 옛 보호자 확인의 기준은 교회 서버에 남은 기록(users · kakao_memo_links 의 guardian_ok_at 이 KM_GUARDIAN_SINCE 앞 · T23 고침 3 F7)
  KIDS_REC: '교회 서버에 남은 보호자 확인 기록이 개인정보 안내에 카톡으로 묵상 받기가 들어가기 전 것이면',
  OFF: '교회 서버의 연결 정보가 바로 지워',
  CHAT: '나와의 채팅',
  NO_NAME: '이름·소속은 넣지 않',
  WHERE: '연결된 서비스 관리',
  KIDS: '보호자(부모님) 확인을 마친 뒤에',
  KIDS_AGAIN: '보호자(부모님) 확인을 한 번 더 받',   // 카카오 항목이 든 안내 전에 확인을 마친 어린이(친구 12-24 (가) · T20c 보호자 확인 판 · KM_GUARDIAN_SINCE)
  // 앱은 나이를 묻지 않고 소속으로만 가린다(친구 12-24 밤 「가」(만 14세)) — 6항 카톡 묵상 줄 · 앱 안 「카톡으로 묵상 받기」 절에 함께
  AGE: '다른 소속으로 로그인한 만 14세 미만 어린이도 보호자(부모님)와 함께',
};
// 옛 보호자 확인(카카오 항목이 없던 안내)만으로 켤 수 있다는 말 — (가)로 풀린 뒤에는 쓰지 않는다
const OLD_OK = ['바로 켤', '바로 켜', '다시 받지 않', '그대로 켤'];
const REVOKE = GATE.oneItemRevoke ? '『카카오톡 메시지 전송』 동의를 거두시면' : '「연결 끊기」 하셔도';
const APP = '『' + GATE.appName + '』';
// 「동의만 거두」 · 「끄신 뒤에도 그 목록에는」 — 관문 Step 8(거두면 앱째 빠짐)과 어긋난 옛 글(T23 고침 1)
// 「두 달」 — 달력의 두 달은 59~62일이라 SQL 정리(STALE+1 일째)보다 짧을 때가 있다(T23 고침 2)
// 「설정에서 언제든」 — 설정 칸이 숨을 때가 있어 늘 참은 아니다 · 「확인을 마쳤다면」 — 옛 확인의 기준은 사람의 기억이 아니라 교회 서버의 기록(T23 고침 3 F5 · F7)
// 칸이 안 보일 때 계정 삭제 길(「기록을 모두 지우고 싶을 때」 · 「기록 삭제를 원합니다」)로 보내던 옛 글 — 최종 검토 고침 B privacy-1
const BAD = ['카카오 연결까지 지워', '카톡 알림', '카카오톡 알림', '알려 드려요', '알려드려요', '내일 새벽 5시부터', '연결도 끊', '어드민', '이 기능을 쓰지 않', '연결하지 않', '동의만 거두', '끄신 뒤에도 그 목록에는', '두 달', '설정에서 언제든', '확인을 마쳤다면',
  '삭제 요청 방법(게시판·이메일·교회 사무실 등)으로 말씀', '「🗑 계정·기록 삭제 요청 방법」으로 말씀', '「변경·삭제」의 방법으로 알려', '기록 삭제를 원합니다'];
const MARK = ['카톡으로 묵상 받기', '카카오 회원번호', '카카오 연결 정보', '나와의 채팅', '카카오톡 메시지 전송'];
const ENDS = ['</li>', '</tr>', '</p>', '</section>'];
// 카톡 묵상 이야기를 하는 덩어리(목록 한 줄 · 표 한 줄 · 문단 하나)만
function kmChunks(s) {
  let parts = [s];
  for (const e of ENDS) parts = parts.flatMap((p) => p.split(e));
  return parts.filter((c) => MARK.some((m) => c.includes(m)));
}

test('⓪ 관문 값(GATE)이 채워져 있다 — 0단계 km-stage0.md · 관문 km-gates.md', () => {
  assert.equal(typeof GATE.appName, 'string');
  assert.ok(GATE.appName.length > 0 && !GATE.appName.includes('『'), 'appName 은 『 』 없이 이름만');
  assert.equal(typeof GATE.nickAsked, 'boolean');
  assert.equal(typeof GATE.oneItemRevoke, 'boolean');
  assert.equal(typeof GATE.revokeDropsApp, 'boolean');
  // 정리 숫자를 SQL 에서 읽었는지(못 읽으면 K.AUTO_DEL 이 「NaN일」이 된다)
  assert.ok(Number.isInteger(STALE) && STALE > 0, 'kakao_memo_cleanup 의 「greatest(sent_on, …) < p_today - N」 을 못 읽었다 — 이 검사가 낡았다');
  assert.ok(Number.isInteger(BROKEN) && BROKEN > 0 && BROKEN < STALE, 'kakao_memo_cleanup 의 「broken_at < now() - interval \'N days\'」 를 못 읽었다');
});

test('① 세 자리가 같은 말 — 다섯 · 이 다섯뿐 · 받아도 버림 · 나와의 채팅 · 이름·소속 없음 · 앱 이름 · 끄면 바로 지움 · 카카오 쪽 거두기 · 61일(SQL 정리 숫자) · 남는 메시지 · 별명 동의는 관문대로', () => {
  for (const [where, s] of PLACES) {
    const t = kmChunks(s).map(plain).join(' | ');
    const must = { FIVE: K.FIVE, ONLY: K.ONLY, DROP: K.DROP, CHAT: K.CHAT, NO_NAME: K.NO_NAME, OFF: K.OFF, WHERE: K.WHERE, AUTO_DEL: K.AUTO_DEL, SENT_LEFT: K.SENT_LEFT, APP, REVOKE, SDK: K.SDK, SDK_PANEL: K.SDK_PANEL,
      WELCOME: K.WELCOME, WELCOME_WHEN: K.WELCOME_WHEN, KID_USE: K.KID_USE, NO_ROW: K.NO_ROW, OFF_ONLY: K.OFF_ONLY, KEEP_REC: K.KEEP_REC };
    for (const [k, w] of Object.entries(must)) assert.ok(t.includes(w), where + ' 에 ' + k + '(' + w + ') 가 없다');
    assert.equal(t.includes(K.NICK), GATE.nickAsked, where + ' — 별명 동의 문장은 관문 ②에서 뜰 때만(GATE.nickAsked=' + GATE.nickAsked + ')');
    assert.equal(t.includes(K.GONE), GATE.revokeDropsApp, where + ' — 카카오 쪽에서 거두면 목록에서 앱이 빠진다는 말은 관문대로(GATE.revokeDropsApp=' + GATE.revokeDropsApp + ')');
  }
});

test('② 공개 방침 — 1항 · 2항(카카오 줄) · 3항 · 4항(건수만) · 5항(앱 끄기 먼저) · 지워지는 것 · 6항(보호자 확인을 마친 어린이도 · 카카오 안내 전 확인이면 한 번 더 받은 뒤에 · 옛 확인으로 바로 켠다는 말 없음 · 다른 소속 만 14세 미만도 보호자와 함께 · 보호자가 끄거나 지울 수 있음) · 마지막 수정', () => {
  const s1 = plain(cut(privacy, '<h2>1. 무엇을 모으나</h2>', '<h2>2. 어디에 보관하나</h2>', '1항'));
  assert.ok(s1.includes(K.FIVE) && s1.includes(K.ONLY), '1항 표에 모으는 것 다섯과 「이 다섯뿐」이 없다');
  const r1 = cut(privacy, '<h2>1. 무엇을 모으나</h2>', '<h2>2. 어디에 보관하나</h2>', '1항').split('</tr>').find((r) => r.includes('카톡으로 묵상 받기 연결 정보'));
  assert.ok(r1, '1항 표에 카톡으로 묵상 받기 연결 정보 줄이 없다');
  const purpose = plain((r1.split('</td>')[2] || ''));   // 셋째 칸 = 목적
  assert.ok(purpose.includes('카카오 회원번호는 ' + K.KID_USE), '1항 카톡 묵상 줄 목적 칸에 회원번호를 모으는 까닭(「' + K.KID_USE + '」)이 없다');
  assert.ok(s1.includes('카톡 묵상 카드로 연 묵상'), '1항 열람 기록 예시에 「카톡 묵상 카드로 연 묵상」(?w=kmed → meditation-kakao)이 없다');
  const p2 = cut(privacy, '<h2>2. 어디에 보관하나</h2>', '<h2>3. 얼마나 보관하나</h2>', '2항');
  const row = p2.split('</tr>').map(plain).find((r) => r.includes('카톡으로 묵상 받기'));
  assert.ok(row, '2항 표에 카카오(카톡으로 묵상 받기) 줄이 없다');
  for (const w of ['그날의 묵상', K.CHAT, K.NO_NAME, APP, K.SDK_PANEL, '켜지 않고 닫으셔도', K.SDK + ' 접속 IP·기기(브라우저) 정보', K.WELCOME_WHEN + ' 보내는 ' + K.WELCOME]) assert.ok(row.includes(w), '2항 카카오 줄에 ' + w + ' 가 없다');
  const s3 = plain(cut(privacy, '<h2>3. 얼마나 보관하나</h2>', '<h2>4. 누가 볼 수 있나</h2>', '3항'));
  for (const w of [K.AUTO_DEL, K.HOW + '웁니다', K.ALL_GONE + '웁니다', K.OFF, K.SENT_LEFT]) assert.ok(s3.includes(w), '3항에 ' + w + ' 가 없다');
  assert.equal(s3.split(STALE + '일 동안 한 번도 보내지 못한').length, 2, '3항 — 「' + STALE + '일 동안 한 번도 보내지 못한 연결」은 한 번만(고침 2 의 괄호와 겹치지 않게 · T23 고침 3 F4)');
  const s4 = cut(privacy, '<h2>4. 누가 볼 수 있나</h2>', '<h2 id="delete">', '4항').split('</li>').map(plain).find((x) => x.includes('카톡으로 묵상 받기'));
  assert.ok(s4 && s4.includes('건수'), '4항에 「운영진은 건수만 본다」가 없다');
  assert.ok(s4.includes(K.HIDDEN) && s4.includes('본인 ⚙️ 설정에는 ' + K.STATE_ONLY), '4항 카톡 묵상 줄 — 「' + K.HIDDEN + '」 · 「본인 ⚙️ 설정에는 ' + K.STATE_ONLY + '」가 없다(설정에 상태는 보인다 · T23 고침 3 F6)');
  const p5 = cut(privacy, '<h2 id="delete">', '<h2 id="children">', '5항');
  const s5 = plain(p5);
  const iOff = s5.indexOf(K.OFF);
  const iRev = s5.indexOf(REVOKE);
  assert.ok(iOff >= 0 && iRev > iOff, '5항 — 「앱에서 끄기」를 카카오 쪽 거두기보다 먼저 안내해야 한다');
  assert.ok(s5.includes(K.SENT_LEFT), '5항에 「이미 보낸 메시지는 남는다」가 없다');
  // 거두기 줄 — 카카오 쪽에서 거두면 목록에서 앱째 빠짐(관문 Step 8) · 앱에서 끄면 앱 연결은 남아 있을 수 있음(관문 Step 10 · 이미 끊김이었으면 없다)
  //   REVOKE 가 든 li 하나만 본다(뒤따르는 줄의 낱말로 통과하지 않게 — s4 · s6 꼴 · T23 고침 3 F8)
  const revLis = p5.split('</li>').map(plain).filter((x) => x.includes(REVOKE));
  assert.equal(revLis.length, 1, '5항에 「' + REVOKE + '」가 든 줄은 하나');
  const rev = revLis[0];
  assert.ok(rev.includes(K.GONE) && rev.includes(K.KEEP_LINK) && rev.includes('남아 있을 수 있습니다'), '5항 거두기 줄 — 「통째로 빠」 · 「앱 연결은 끊지 않」 · 「남아 있을 수 있습니다」가 없다');
  // 끄기 줄 — 설정 칸이 숨을 때의 길(T23 고침 3 F5) · 칸 이름이 설정 화면 글자 그대로(F8)
  const offLi = p5.split('</li>').map(plain).find((x) => x.includes('카톡으로 묵상 받기 끄기'));
  assert.ok(offLi, '5항에 카톡으로 묵상 받기 끄기 줄이 없다');
  assert.ok(offLi.includes('「💬 카톡으로 묵상 받기」 ' + K.NO_ROW), '5항 끄기 줄 — 「설정에 「💬 카톡으로 묵상 받기」 칸이 보이지 않으면 …」이 없다');
  // 칸이 안 보이면 — 연락처는 아래 삭제 요청 방법의 것을 쓰되, 말씀하실 것은 「카톡 묵상만 꺼 주세요」 · 다른 기록은 지우지 않는다(계정 삭제 상자로 보내지 않는다 · 최종 검토 고침 B privacy-1)
  assert.ok(offLi.includes('게시판·이메일·교회 사무실(아래 삭제 요청 방법에 적힌 연락처)로 ' + K.OFF_ONLY) && offLi.includes(K.KEEP_REC + '습니다'),
    '5항 끄기 줄 — 「게시판·이메일·교회 사무실(아래 삭제 요청 방법에 적힌 연락처)로 「카톡 묵상만 꺼 주세요」라고 … 다른 기록은 지우지 않습니다」가 없다');
  assert.ok(app.includes('<div class="setting-label">💬 카톡으로 묵상 받기</div>') && s5.includes('「💬 카톡으로 묵상 받기」'), '5항의 칸 이름 「💬 카톡으로 묵상 받기」가 설정 화면(setting-label)과 다르다 — 칸 이름을 바꾸면 5항도 함께');
  const del = plain(cut(privacy, '<th>지워지는 것</th>', '</table>', '5항 지워지는 것 표'));
  assert.ok(del.includes('카카오 연결 정보'), '지워지는 것 표에 카카오 연결 정보가 없다');
  const s6 = cut(privacy, '<h2 id="children">', '<h2>7. 문의</h2>', '6항').split('</li>').map(plain).find((x) => x.includes('카톡으로 묵상 받기'));
  assert.ok(s6, '6항에 카톡으로 묵상 받기 줄이 없다');
  for (const w of [K.KIDS, '쓸 수 있습니다', '카카오 회원번호', '끄시거나']) assert.ok(s6.includes(w), '6항 카톡 묵상 줄에 ' + w + ' 가 없다');
  // 옛 보호자 확인(카카오 항목이 없던 안내)만 마친 아이는 켤 때 보호자 확인을 한 번 더 받는다(친구 12-24 (가) · T20c 보호자 확인 판 · KM_GUARDIAN_SINCE) — 옛 확인으로 바로 켤 수 있다고 쓰지 않는다
  assert.ok(s6.includes(K.KIDS_AGAIN), '6항 카톡 묵상 줄에 「' + K.KIDS_AGAIN + '」(카카오 안내 전 확인을 마친 어린이는 한 번 더)가 없다');
  assert.ok(s6.includes(K.KIDS_REC), '6항 카톡 묵상 줄에 「' + K.KIDS_REC + '」(옛 확인의 기준은 교회 서버의 기록 · T23 고침 3 F7)가 없다');
  assert.ok(s6.includes(K.AGE), '6항 카톡 묵상 줄에 「' + K.AGE + '」(나이를 모르니 다른 소속 어린이도 보호자와 함께)가 없다');
  for (const w of OLD_OK) assert.ok(!s6.includes(w), '6항 카톡 묵상 줄이 옛 보호자 확인으로 충분하다고 한다: ' + w);
  const m = privacy.match(/마지막 수정: ([0-9]{4})년 ([0-9]{1,2})월 ([0-9]{1,2})일/);
  assert.ok(m, '마지막 수정 날짜를 못 찾았다');
  const ymd = Number(m[1]) * 10000 + Number(m[2]) * 100 + Number(m[3]);
  assert.ok(ymd >= 20261224, '마지막 수정 날짜를 고치지 않았다: ' + m[0]);
});

test('③ 앱 안 안내(renderPrivacyInfo) — 수집 항목 · 「카톡으로 묵상 받기」 절(어린이는 확인 뒤 · 카카오 안내 전 확인이면 한 번 더 · 다른 소속 만 14세 미만도 보호자와 함께) · 이용 목적 · 보관 기간 · 카톡 공유 문장은 그대로', () => {
  const sec = (h) => plain(cut(PI, h, '</section>', 'renderPrivacyInfo'));
  const got = sec('<h3>수집 항목</h3>');
  assert.ok(got.includes(K.FIVE), '수집 항목에 카톡 묵상 다섯이 없다');
  assert.ok(got.includes('카카오 회원번호는 ' + K.KID_USE), '수집 항목 카톡 묵상 괄호에 회원번호를 모으는 까닭이 없다(T23 고침 3 F3)');
  const km = sec('<h3>「카톡으로 묵상 받기」</h3>');
  for (const w of [K.CHAT, K.NO_NAME, APP, K.OFF, REVOKE, K.WHERE, K.SENT_LEFT, K.AUTO_DEL, '알림 소리는 나지 않아요', K.KIDS, K.KIDS_AGAIN, K.SDK, K.SDK_PANEL, K.GONE, K.LOG,
    K.WELCOME_WHEN + ' ' + K.WELCOME, K.HIDDEN, '본인 ⚙️ 설정에는 ' + K.STATE_ONLY, K.KIDS_REC, '「💬 카톡으로 묵상 받기」 ' + K.NO_ROW]) assert.ok(km.includes(w), '「카톡으로 묵상 받기」 절에 ' + w + ' 가 없다');
  for (const w of OLD_OK) assert.ok(!km.includes(w), '「카톡으로 묵상 받기」 절이 옛 보호자 확인으로 충분하다고 한다: ' + w);
  assert.ok(km.includes('게시판·이메일·교회 사무실(아래 「🗑 계정·기록 삭제 요청 방법」에 적힌 연락처)로 ' + K.OFF_ONLY) && km.includes(K.KEEP_REC + '아요'),
    '「카톡으로 묵상 받기」 절 끄기 줄 — 칸이 안 보이면 연락처로 「카톡 묵상만 꺼 주세요」 · 다른 기록은 지우지 않아요(최종 검토 고침 B privacy-1)');
  assert.ok(km.includes(K.AGE), '「카톡으로 묵상 받기」 절에 「' + K.AGE + '」(나이를 모르니 다른 소속 어린이도 보호자와 함께)가 없다');
  assert.ok(sec('<h3>이용 목적</h3>').includes('카톡으로 묵상 받기'), '이용 목적에 카톡 묵상이 없다');
  const keep = sec('<h3>보관 기간</h3>');
  assert.ok(keep.includes(K.AUTO_DEL) && keep.includes(K.OFF), '보관 기간에 「' + K.AUTO_DEL + '」 · 「바로 지워」가 없다');
  for (const w of [K.HOW + '워요', K.ALL_GONE + '워요']) assert.ok(keep.includes(w), '보관 기간에 「' + w + '」가 없다(저절로 지워지는 경우 모두 · T23 고침 3 F4)');
  assert.ok(PI.includes('이름·소속·진도는 카카오로 가지 않아요'), '카카오톡 공유 절의 「이름·소속·진도는 카카오로 가지 않아요」가 사라졌다');
});

test('④ 도움말(renderHelp 🔒) — 카톡 묵상 한 줄이 다섯 · 끄기 · 거두기 · 61일 · 남는 메시지를 말하고 「변경·삭제」 앞에 있다', () => {
  const li = HELP.split('</li>').find((x) => x.includes('카톡으로 묵상 받기'));
  assert.ok(li, '도움말 🔒 절에 카톡으로 묵상 받기 줄이 없다');
  const t = plain(li);
  for (const w of [K.FIVE, K.ONLY, K.DROP, K.CHAT, K.NO_NAME, APP, K.OFF, REVOKE, K.WHERE, K.AUTO_DEL, K.SENT_LEFT, K.SDK, K.SDK_PANEL, K.GONE,
    K.WELCOME_WHEN + ' ' + K.WELCOME, '카카오 회원번호는 ' + K.KID_USE, K.NO_ROW,
    '게시판·이메일·교회 사무실(아래 「변경·삭제」의 개인정보 안내에 적힌 연락처)로 ' + K.OFF_ONLY, K.KEEP_REC + '아요']) assert.ok(t.includes(w), '도움말 카톡 묵상 줄에 ' + w + ' 가 없다');
  assert.ok(HELP.indexOf('카톡으로 묵상 받기') < HELP.indexOf('<b>변경·삭제</b>'), '카톡 묵상 줄은 「변경·삭제」 앞에 둔다');
});

test('⑤ 금지 낱말 — 카톡 묵상 안내 어디에도 「알림」류 · 「카카오 연결까지 지워」 · 「연결도 끊」 · 「어드민」 · 어린 부서를 막는 옛 문장(「이 기능을 쓰지 않」 · 「연결하지 않」)이 없다', () => {
  for (const [where, s] of PLACES) {
    const chunks = kmChunks(s).map(plain);
    assert.ok(chunks.length > 0, where + ' 에 카톡 묵상 안내가 없다');
    for (const c of chunks) for (const w of BAD) assert.ok(!c.includes(w), where + ' 카톡 묵상 안내에 「' + w + '」: ' + c.slice(0, 80));
  }
});

test('⑥ 스토어 — 바깥 주소 표에서 카카오 두 주소가 방침 2항 줄로 옮겨졌고 · 스토어 README 에 판단 줄 · 아이폰 확인 줄', () => {
  const sr = read('tests/store-review.test.cjs');
  const inPol = cut(sr, 'const OUTBOUND_IN_POLICY = {', '};', 'store-review');
  const noData = cut(sr, 'const OUTBOUND_NO_MEMBER_DATA = {', '};', 'store-review');
  for (const h of ["'kauth.kakao.com'", "'kapi.kakao.com'"]) {
    assert.ok(inPol.includes(h), h + ' 가 OUTBOUND_IN_POLICY 에 없다');
    assert.ok(!noData.includes(h), h + ' 가 아직 OUTBOUND_NO_MEMBER_DATA 에 남아 있다');
  }
  const rd = read('자료/store/README.md');
  assert.ok(rd.split('카톡으로 묵상 받기').length - 1 >= 2, '자료/store/README.md 에 플레이 판단 줄 · 아이폰 확인 줄이 없다');
  assert.ok(rd.includes('tests/kakao-memo-privacy.test.cjs'), '판단 줄이 이 시험을 가리키지 않는다');
  // 최종 검토 고침 B privacy-3 — ① 아이폰 App Privacy 「사용자 ID」 확인은 빌드와 상관없이 T26 전에(카톡 묵상은 웹이라 새 빌드 없이 아이폰 앱 사용자에게 나간다)
  //   ② 세 자리가 같은 말인 범위는 모으는 것 · 끄기 · 거두기 · 61일(도움말 🔒 은 요약 — 6항 어린이 규칙 · 3항 저절로 지움 전부는 없다)
  //   ③ App Review 메모 자리 — 카카오 연결은 메시지 권한(talk_message)만 받는 것이고 앱 계정 로그인이 아니다(애플 4.8 질문 대비)
  assert.ok(rd.includes('카톡으로 묵상 받기 — T26(모두에게 열기) 전에 App Store Connect 에서 볼 것(빌드와 상관없음'), '아이폰 확인 줄의 때가 「T26 전 · 빌드와 상관없음」이 아니다');
  assert.ok(!rd.includes('카톡으로 묵상 받기 — 다음 아이폰 판을 제출할 때'), '아이폰 확인 줄이 아직 「다음 아이폰 판을 제출할 때」다');
  assert.ok(rd.includes('모으는 것 · 끄기 · 거두기 · ' + (STALE + 1) + '일은 세 자리가 같다(도움말은 요약)'), '판단 줄의 「세 자리 같은 말」 범위가 좁혀지지 않았다');
  const kmLine = rd.split(NL).find((l) => l.includes('**2026-12 카톡으로 묵상 받기:**'));
  assert.ok(kmLine && !kmLine.includes('앱 안 두 곳과 같은 말이다'), '판단 줄에 「1~6항 · 앱 안 두 곳과 같은 말이다」(과한 말)가 남았다');
  const rv = cut(rd, '### 6. App Review 정보', '### 7.', '자료/store/README.md');
  assert.ok(rv.includes('메시지 권한(talk_message)만 받는 것이고 앱 계정 로그인이 아니다'), 'App Review 메모 자리에 「카카오 연결은 talk_message 만 · 앱 계정 로그인이 아니다」가 없다');
});

// 보호자 다시 받기 판(js/kakao-memo.js kmGuardianHtml)은 만 14세 미만의 동의를 받는 화면 — 보관 기간의 날 수가 SQL 정리 셈 · 방침 3항과 같아야 한다(최종 검토 고침 B front-6)
test('⑩ 보호자 판 — 보관 기간(끊김 ' + BROKEN + '일 · ' + STALE + '일 못 보냄 → ' + (STALE + 1) + '일째) · 거부해도 다른 기능 그대로 · 전체 안내(privacy/)', () => {
  const g = fnSlice(read('js/kakao-memo.js'), 'function kmGuardianHtml(');
  const keep = '연결이 끊기면 ' + BROKEN + '일 뒤, ' + STALE + '일 동안 한 번도 보내지 못하면 ' + (STALE + 1) + '일째에 저절로 지워요';
  assert.ok(g.includes('켜 두신 동안 보관해요. 끄면 바로, ' + keep), '보호자 판에 보관 기간(「' + keep + '」)이 없다 — SQL 정리 셈과 다르면 판 글을 고친다');
  assert.ok(g.includes('확인하지 않으셔도 앱의 다른 기능은 그대로 쓰실 수 있어요'), '보호자 판에 「거부해도 다른 기능 그대로」가 없다');
  assert.ok(g.includes('href="privacy/"'), '보호자 판에 전체 안내(privacy/) 링크가 없다');
  const s3 = plain(cut(privacy, '<h2>3. 얼마나 보관하나</h2>', '<h2>4. 누가 볼 수 있나</h2>', '3항'));
  assert.ok(s3.includes('끊긴 연결은 ' + BROKEN + '일이 지난 뒤') && s3.includes(STALE + '일 동안 한 번도 보내지 못한 연결은 ' + (STALE + 1) + '일째'), '방침 3항의 날 수가 보호자 판과 다르다');
  for (const w of BAD) assert.ok(!g.includes(w), '보호자 판에 「' + w + '」');
});

test('⑦ 로그인 화면 요약(privacy-box)에 「카톡으로 묵상 받기」 · 「자세히 보기」와 보호자 확인 화면의 「개인정보 안내 자세히 보기」는 앱 안 안내(renderPrivacyInfo)를 연다 — since 뒤의 앱 전체 보호자 확인이 카카오 항목을 덮는 근거', () => {
  const box = plain(cut(app, '<div class="privacy-box">', '</p>', '로그인 화면 privacy-box'));
  assert.ok(box.includes('카톡으로 묵상 받기'), '로그인 화면 요약 글에 「카톡으로 묵상 받기」가 없다 — 보호자 체크(「위 안내를 함께 읽어 주세요」)가 카카오 항목을 덮지 못한다');
  for (const id of ['privacy-more', 'gd-more']) assert.ok(app.includes('getElementById("' + id + '").addEventListener("click", () => renderPrivacyInfo('), id + ' 가 앱 안 안내(renderPrivacyInfo)를 열지 않는다 — 「위 안내」에 카톡 묵상 절이 빠진다');
});

// 어린 부서 보호자 확인 기준 시각 — 카카오 항목이 든 방침(6항 K.KIDS_AGAIN)이 운영에 나간 뒤로만 채운다(T24 Step 10b · T23 고침 2).
//   빈 값은 「모름은 닫힘」(어린 부서 모두 막힘)이라 괜찮다. 이 방침 글을 처음 쓴 날(2026-12-24 KST)보다 앞이면 나가기 전이 확실하다 — 그 사이 옛 안내로 확인한 어린이가 새 확인으로 인정된다.
//   (「마지막 수정」 날과 견주지 않는다 — 방침을 다른 까닭으로 고치면 그 날이 since 뒤로 가는 것이 맞다)
const KM_POLICY_WRITTEN = '2026-12-24T00:00:00+09:00';
function sinceOk(since) {
  if (since === '') return true;
  const t = Date.parse(since);
  return !Number.isNaN(t) && t >= Date.parse(KM_POLICY_WRITTEN);
}
// ⚠️ 아래 한계만 본다 — 운영에 나간 뒤인지는 T24 Step 10b · T25 Step 1 이 본다(T23 고침 3 F8).
test('⑧ KM_GUARDIAN_SINCE — 비었거나 카카오 항목이 든 방침을 쓴 날(2026-12-24 KST) 뒤의 시각 · 판정 자체도(아래 한계만 본다 — 운영에 나간 뒤인지는 T24 Step 10b · T25 Step 1 이 본다)', () => {
  assert.equal(sinceOk(''), true);
  assert.equal(sinceOk('2026-12-23T23:00:00+09:00'), false);
  assert.equal(sinceOk('2026-12-23T23:00:00Z'), true);   // = 12-24 08:00 KST
  assert.equal(sinceOk('2026-12-24T15:00:00+09:00'), true);
  assert.equal(sinceOk('엉뚱한 글'), false);
  const m = read('supabase/functions/api/kakao-memo.ts').match(/export const KM_GUARDIAN_SINCE = "([^"]*)";/);
  assert.ok(m, 'KM_GUARDIAN_SINCE 줄을 못 찾았다 — 이 검사가 낡았다');
  assert.ok(sinceOk(m[1]), 'KM_GUARDIAN_SINCE(' + m[1] + ')가 카카오 항목이 든 방침보다 앞이다 — 그 사이 옛 안내로 확인한 어린이가 새 확인으로 인정된다(T24 Step 10b)');
  assert.ok(privacy.includes(K.KIDS_AGAIN), 'since 의 근거 문장(6항 「' + K.KIDS_AGAIN + '」)이 방침에 없다');
});

// 연결 자리는 ⚙️ 설정 하나(친구 12-24) — 세 자리의 「⚙️ 설정에서 연결 판을 여실 때」(K.SDK_PANEL) · 켜는 곳 글이 그 결정에 기댄다(T23 고침 3 F8).
test('⑨ 숨긴 두 자리(첫 화면 띠 · 묵상 창 단추)가 숨은 채다 — 되살리면 세 자리 글도 함께', () => {
  for (const line of ['const KM_ENTRY_HOME = false;', 'const KM_ENTRY_MED = false;']) {
    assert.ok(app.includes(line), 'app.js 에 「' + line + '」가 없다 — 되살리면 세 자리의 연결 판 SDK 문장 · 켜는 곳 글을 함께 고친다');
  }
});
