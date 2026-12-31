// ============================================================
// 클라이언트 → API 미들웨어(Edge Function) 호출 래퍼
//   모든 데이터 요청은 이 함수를 통해 Edge Function 'api' 로 전달된다.
// ============================================================
//   opts.timeoutMs(2026-12-24 · 못 보낸 기록 — docs/notes/save-outbox.md): 주면 그 시간 뒤에 끊고 e.timeout = true 로 던진다.
//     암송·도전 저장만 쓴다(SAVE_CALL_OPTS) — 멈춘 요청이 기록을 붙잡고 있지 않게. 다른 부름은 지금처럼 끝까지 기다린다.
//   던지는 오류: e.status = 서버 응답 번호(응답을 받았을 때만) · e.timeout · 둘 다 없으면 통신이 끊긴 것(app.js saveFailWhy 가 가른다).
async function supaCall(action, payload = {}, opts) {
  // 교회 생활 확인 번호(2026-10-08) — 확인을 마친 기기 토큰을 모든 요청에 자동으로 싣는다(서버 lifeError 가 본다).
  //   payload 에 이미 device 가 있으면 그대로 둔다. 없거나 못 읽으면 안 싣는다(자물쇠가 꺼져 있으면 서버가 무시).
  let device = "";
  try { device = localStorage.getItem("life-device") || ""; } catch (_) {}
  const ms = Number(opts && opts.timeoutMs) || 0;
  const ctl = ms > 0 && typeof AbortController === "function" ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => { try { ctl.abort(); } catch (_) {} }, ms) : null;
  const timedOut = () => { const e = new Error("timeout"); e.timeout = true; return e; };
  let raceTimer = null;   // AbortController 가 없는 옛 기기 — 요청은 못 끊어도 기다리기는 그만둔다(안 그러면 다시 보내기가 그 화면에서 멈춘다)
  try {
    let res;
    try {
      const call = fetch(`${window.SUPA.URL}/functions/v1/api`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${window.SUPA.ANON}`,
          "apikey": window.SUPA.ANON,
        },
        body: JSON.stringify({ action, ...(device ? { device } : {}), ...payload }),
        ...(ctl ? { signal: ctl.signal } : {}),
        ...(opts && opts.keepalive ? { keepalive: true } : {}),   // 화면이 닫혀도 보내던 요청은 끝까지 간다(모르는 브라우저는 무시한다)
      });
      res = ms > 0 && !ctl
        ? await Promise.race([call, new Promise((_, rej) => { raceTimer = setTimeout(() => rej(timedOut()), ms); })])
        : await call;
    } catch (err) {
      if (err && err.timeout) throw err;
      if (ctl && ctl.signal.aborted) throw timedOut();
      throw err;
    }
    let data = {};
    try { data = await res.json(); } catch (_) {}
    if (ctl && ctl.signal.aborted) throw timedOut();   // 본문을 받다 끊겼다 — 빈 응답을 성공으로 읽지 않게
    if (!res.ok || data.error) { const e = new Error(data.error || `HTTP ${res.status}`); e.data = data; e.status = res.status; throw e; }   // e.data = 거절에 딸린 값(봉사 당번의 with·max)
    return data;
  } finally {
    if (timer) clearTimeout(timer);
    if (raceTimer) clearTimeout(raceTimer);
  }
}
const SAVE_CALL_OPTS = { timeoutMs: 20000, keepalive: true };
// 다시 보내기(late)는 keepalive 없이 — 아주 옛 크로미움은 「keepalive + 사전 요청」을 거절해 처음 보내기가 늘 실패할 수 있다. 그때도 이 길로는 들어간다.
const SAVE_RETRY_OPTS = { timeoutMs: 20000 };

// 흘려받기(2026-11-20 · 💬 「내게 주시는 말씀」 에이전트 — docs/superpowers/specs/2026-11-20-sermon-agent-design.md §1)
//   서버가 한 줄에 JSON 하나씩(NDJSON · content-type application/x-ndjson) 흘려보내면 받는 대로 onEvent(줄) — 끝나면 { ok:true }.
//   머리 · 기기 토큰은 supaCall 과 같다. HTTP 오류 · 흘려보내지 않은 응답(옛 서버의 { error })은 supaCall 처럼 던진다 → 부르는 쪽이 지금 길로.
//   흘려받기를 못 하는 기기(res.body.getReader 없음)는 끝까지 받은 뒤 한꺼번에 푼다(단계 줄만 늦게 뜨고 답은 같다).
//   줄 풀기는 js/sc-agent.js 의 scAgentParseChunk 하나 — 이 함수를 부르는 것은 그 파일뿐이라(받은 뒤에만 불린다) 늘 있다.
//   onEvent 가 던져도 다음 줄은 계속 받는다. ⚠️ 60초가 넘으면 끊는다(서버는 55초 안에 끝낸다 — AGENT_HARD_MS) — 통신이 멈춰도 「찾는 중…」에 갇히지 않게.
async function supaStream(action, payload = {}, onEvent, outerSignal) {
  if (typeof scAgentParseChunk !== "function") throw new Error("no-parser");
  let device = "";
  try { device = localStorage.getItem("life-device") || ""; } catch (_) {}
  const ctl = typeof AbortController === "function" ? new AbortController() : null;
  const timer = setTimeout(() => { try { if (ctl) ctl.abort(); } catch (_) {} }, 60000);
  // 바깥 signal(「새로 물어보기」) — 60초 시계와 함께, 어느 쪽이든 먼저 오면 끊는다
  if (ctl && outerSignal) {
    if (outerSignal.aborted) { try { ctl.abort(); } catch (_) {} }
    else if (outerSignal.addEventListener) outerSignal.addEventListener("abort", () => { try { ctl.abort(); } catch (_) {} }, { once: true });
  }
  const emit = (list) => {
    for (const ev of list) { try { if (onEvent) onEvent(ev); } catch (_) {} }
  };
  try {
    const res = await fetch(`${window.SUPA.URL}/functions/v1/api`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${window.SUPA.ANON}`,
        "apikey": window.SUPA.ANON,
      },
      body: JSON.stringify({ action, ...(device ? { device } : {}), ...payload }),
      ...(ctl ? { signal: ctl.signal } : {}),
    });
    const ct = String((res.headers && res.headers.get && res.headers.get("content-type")) || "");
    if (!res.ok || !/ndjson/i.test(ct)) {
      let data = {};
      try { data = JSON.parse(await res.text()) || {}; } catch (_) {}
      const e = new Error(data.error || (res.ok ? "not-stream" : `HTTP ${res.status}`));
      e.data = data;
      throw e;
    }
    let rest = "";
    if (res.body && typeof res.body.getReader === "function") {
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      for (;;) {
        const step = await reader.read();
        if (step.done) break;
        const got = scAgentParseChunk(rest, dec.decode(step.value, { stream: true }));
        rest = got.rest;
        emit(got.events);
      }
      emit(scAgentParseChunk(rest, dec.decode() + "\n").events);
    } else {
      emit(scAgentParseChunk("", (await res.text()) + "\n").events);
    }
    return { ok: true };
  } finally {
    clearTimeout(timer);
  }
}

// 말씀 아카이브(형제 앱) Edge Function 'sermon' 호출 — 설교 요약 참조용(읽기 전용).
async function sermonCall(action, payload = {}) {
  const res = await fetch(`${window.SUPA.URL}/functions/v1/sermon`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${window.SUPA.ANON}`,
      "apikey": window.SUPA.ANON,
    },
    body: JSON.stringify({ action, ...payload }),
  });
  let data = {};
  try { data = await res.json(); } catch (_) {}
  if (!res.ok || data.error) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

const api = {
  // 식별→진도·복습 동기화. u = {type, gu, mok, bu, grade, name}
  login: (u) => supaCall("login", u),
  saveProgress: (user_id, verse_no, stage, mode, lang, x) => supaCall("saveProgress", { user_id, verse_no, stage, mode, lang, ...(x || {}) }, x && x.late ? SAVE_RETRY_OPTS : SAVE_CALL_OPTS),   // x = { cid } 또는 다시 보낼 때 { cid, at, late, why }(app.js 못 보낸 기록)
  saveHeart: (user_id, verse_no, hearted, lang) => supaCall("saveHeart", { user_id, verse_no, hearted, lang }),   // 내 마음에 두었나이다 체크/해제
  getConfig: (key) => supaCall("getConfig", { key }),                    // 앱 설정 읽기(공개 키)
  saveConfig: (pw, key, value) => supaCall("saveConfig", { pw, key, value }),   // 앱 설정 저장(관리자)
  challenge: (user_id, verse_no, mode, score, x) => supaCall("challenge", { user_id, verse_no, mode, score, ...(x || {}) }, x ? (x.late ? SAVE_RETRY_OPTS : SAVE_CALL_OPTS) : undefined),   // x 는 saveProgress 와 같다(긴 본문 활동은 x 없이 — 지금처럼)
  advanceReview: (user_id, verse_no) => supaCall("advanceReview", { user_id, verse_no }),
  ranking: (from, to, includeLearn, me) => supaCall("ranking", { from, to, includeLearn, me }),   // 날짜(YYYY-MM-DD), includeLearn=학습 포함, me=내 user_id(응원 표시용)
  guRanking: (from, to) => supaCall("guRanking", { from, to }),   // 교구별 순위 { ok, list:[{rank,gu,count,people,avg}] }
  mydays: (user_id, from, to) => supaCall("mydays", { user_id, from, to }),
  verseCounts: (user_id) => supaCall("verseCounts", { user_id }),   // { ok, counts:{ verse_no:n } } 암송·도전·복습 전부
  savePush: (user_id, subscription, hour) => supaCall("savePush", { user_id, subscription, hour }),
  updateIosPushHour: (user_id, hour) => supaCall("updateIosPushHour", { user_id, hour }),  // 네이티브(iOS) 앱에서 알림 시간만 바꿀 때
  updatePushEvening: (user_id, on) => supaCall("updatePushEvening", { user_id, on }),  // 저녁 알림만 켜고 끄기(사람 단위)
  removePush: (endpoint) => supaCall("removePush", { endpoint }),
  removeIosPush: (user_id) => supaCall("removeIosPush", { user_id }),  // 아이폰 앱 「내 정보 지우기」 — 그 계정의 기기 토큰을 지운다
  testPush: (endpoint, hour, preview) => supaCall("testPush", { endpoint, hour, preview }),
  testIosPush: (user_id) => supaCall("testPush", { user_id }),  // 네이티브(iOS) 앱 — 본인의 최근 등록 기기로
  boardList: (user_id) => supaCall("boardList", { user_id }),
  // 공감 이모지 — on=false면 취소, boardReactors는 누른 사람 이름
  boardReact: (target, target_id, user_id, who, emoji, on) =>
    supaCall("boardReact", { target, target_id, user_id, who, emoji, on }),
  boardReactors: (target, target_id, emoji) =>
    supaCall("boardReactors", { target, target_id, emoji }),
  // 순위 응원(👏) — 대상은 화면에 보이는 네 조각으로 지목한다(서버가 user_id로 되짚는다)
  rankCheer: (gubun, sosok, sebu, name, user_id, who, on) =>
    supaCall("rankCheer", { gubun, sosok, sebu, name, user_id, who, on }),
  // 나를 응원한 사람 이름만 — 남의 명단은 물어볼 수 없다(숫자만 보인다)
  rankCheerers: (user_id, from, to) => supaCall("rankCheerers", { user_id, from, to }),
  // 최근 7일(또는 since 이후) 새 글/답글 개수 { ok, recent } — user_id 를 주면 내가 가린 분의 글·답글은 빼고 센다
  boardCheck: (since, user_id) => supaCall("boardCheck", { since, user_id }),
  boardPost: (name, content, user_id, images) => supaCall("boardPost", { name, content, user_id, images }),
  // 사진은 브라우저에서 줄인 뒤 한 장씩 보낸다(한 번에 보내면 요청이 너무 커지고,
  // 몇 장째 올라가는 중인지 알려 줄 수도 없다).
  boardUpload: (mime, data, user_id) => supaCall("boardUpload", { mime, data, user_id }),   // user_id — 서버가 로그인한 분만 받는다(2026-10-08)
  boardReply: (post_id, name, content, user_id) => supaCall("boardReply", { post_id, name, content, user_id }),
  boardDeleteMine: (kind, id, user_id, who) => supaCall("boardDeleteMine", { kind, id, user_id, who }),
  // 🚩 신고(2026-10-01) — kind 가 "reply" 면 답글, 아니면 글. 이미 신고한 글이면 { ok, already:true }
  boardReport: (kind, id, user_id, reason, note) => supaCall("boardReport",
    kind === "reply" ? { reply_id: id, user_id, reason, note } : { post_id: id, user_id, reason, note }),
  // 구글 출시 심사 전(2026-10-01) — 이용 규칙 동의 · 이분 글 가리기(내 화면에서만) · AI 답 알리기
  //   ⚠️ 가리기는 글·답글 번호만 보낸다 — 글쓴 분은 서버가 찾고, 응답에 그분의 user_id 는 실리지 않는다.
  boardRulesAccept: (user_id) => supaCall("boardRulesAccept", { user_id }),
  // 교회 생활 확인 번호(2026-10-08) — 정하기·맞히기 성공 시 응답 device 를 앱이 localStorage 에 저장한다.
  lifeGate: (user_id) => supaCall("lifeGate", { user_id }),
  lifePinSet: (user_id, pin) => supaCall("lifePinSet", { user_id, pin }),
  lifePinCheck: (user_id, pin) => supaCall("lifePinCheck", { user_id, pin }),
  lifeResetRequest: (user_id) => supaCall("lifeResetRequest", { user_id }),
  // 사역신청에서 교적과 안 맞은 분이 남기는 연락처(2026-10-08 Plan 5) — supaCall 이 기기 토큰을 저절로 붙인다
  lifeContactSave: (user_id, phone) => supaCall("lifeContactSave", { user_id, phone }),
  boardBlock: (kind, id, user_id) => supaCall("boardBlock", { kind, id, user_id }),
  boardBlocks: (user_id) => supaCall("boardBlocks", { user_id }),           // { ok, list:[{ id, name, created_at }] }
  boardUnblock: (user_id, block_id) => supaCall("boardUnblock", { user_id, block_id }),
  // agent — 💬 에이전트 답이면 true(2026-11-20 · 서버가 sermon_ai_cache kind "agent" 를 먼저 찾는다) · 아니면 본문이 전과 똑같다
  sermonAnswerReport: (user_id, question, answer, reason, note, agent) =>
    supaCall("sermonAnswerReport", { user_id, question, answer, reason, note, ...(agent ? { agent: true } : {}) }),
  // track 을 안 주면 지금과 똑같이 주간 35구절. "psalm" 이면 시편 말씀 액자(열린 것만).
  getVerses: (track) => supaCall("getVerses", track ? { track } : {}),
  getSermons: () => sermonCall("getSermons"),   // 말씀 아카이브 설교 목록 { ok, sermons:[{memVerseNo,scripture,summary,title,...}] }
  saveVerse: (pw, verse) => supaCall("saveVerse", { pw, verse }),
  seedVerses: (pw) => supaCall("seedVerses", { pw }),
  getPassages: () => supaCall("getPassages", {}),
  getBlessings: () => supaCall("getBlessings", {}),
  blessingLog: (p) => supaCall("blessingLog", p),
  featureLog: (p) => supaCall("featureLog", p),          // 열람 기록 — 응답을 기다리지 않는다
  savePassage: (pw, passage) => supaCall("savePassage", { pw, passage }),
  deletePassage: (pw, id) => supaCall("deletePassage", { pw, id }),
  savePassageProgress: (user_id, passage_id, doneSeq, completed) =>
    supaCall("savePassageProgress", { user_id, passage_id, doneSeq, completed }),
  getPassageProgress: (user_id) => supaCall("getPassageProgress", { user_id }),     // 내 마디 진행(기기 동기화용)
  passageHelp: (passage_id, idx) => supaCall("passageHelp", { passage_id, idx }),   // 마디 도우미 { ok, easy, tip, en }
  passageHelpAll: (passage_id) => supaCall("passageHelpAll", { passage_id }),       // 전체 도우미 { ok, items:[{easy,tip,en}|null] }
  // 설교말씀 도우미(RAG 챗봇) — 성도는 user_id로 인가·로깅된다.
  sermonChat: (message, user_id) => supaCall("sermonChat", { message, user_id }),
  sermonSummary: (sermonId, user_id) => supaCall("sermonSummary", { sermonId, user_id }),
  // 말씀 이벤트 — 응모 기록/조회(성도), 응모자 명단(관리자)
  eventEnter: (event_id, user_id) => supaCall("eventEnter", { event_id, user_id }),
  eventStatus: (event_id, user_id) => supaCall("eventStatus", { event_id, user_id }),
  eventBoard: (event_id) => supaCall("eventBoard", { event_id }),
  eventEntrants: (pw, event_id) => supaCall("eventEntrants", { pw, event_id }),
  // 성경필사 노트 신청 — 내 신청(최근 1건)·신청/수정·취소, 관리자 명단·상태변경
  pilsaMine: (user_id) => supaCall("pilsaMine", { user_id }),
  pilsaApply: (order) => supaCall("pilsaApply", order),
  pilsaCancel: (user_id, id) => supaCall("pilsaCancel", { user_id, id }),
  pilsaList: (pw) => supaCall("pilsaList", { pw }),
  pilsaSetStatus: (pw, id, status) => supaCall("pilsaSetStatus", { pw, id, status }),
  // 사역신청 — 사역팀 목록·내 신청·신청/수정·취소, 관리자 명단·상태변경
  //   ⚠️ choices 는 팀 id 배열(최대 3). 순위는 없다(2026-09-08 결정).
  ministryCatalog: () => supaCall("ministryCatalog", {}),
  ministryMine: (user_id) => supaCall("ministryMine", { user_id }),
  ministryTester: (user_id) => supaCall("ministryTester", { user_id }),   // 시험 참여자인가(2026-09-30)
  // 사역 이력 확인 · 정정 신청(2026-10-01) — pw 는 관리자 미리보기만(minPw). req = { kind, history_id, detail, year, team_text }
  ministryHistoryMine: (user_id, pw) => supaCall("ministryHistoryMine", { user_id, pw }),
  ministryHistoryRequest: (user_id, req, pw) => supaCall("ministryHistoryRequest", { ...req, user_id, pw }),
  ministryHistoryCancel: (user_id, id, pw) => supaCall("ministryHistoryCancel", { id, user_id, pw }),   // 낸 정정 신청 취소(2026-10-25)
  ministryApply: (order) => supaCall("ministryApply", order),
  ministryCancel: (user_id, pw, phone, preview) => supaCall("ministryCancel", { user_id, pw, phone, preview }),
  ministryList: (pw) => supaCall("ministryList", { pw }),
  ministrySetStatus: (pw, id, status) => supaCall("ministrySetStatus", { pw, id, status }),

  // ---- 이벤트 플랫폼 (분기 회차) ----
  //  ⚠️ 위 event* 넷(eventEnter/Status/Board/Entrants)은 옛 「말씀 이벤트」(퀴즈형)
  //     것이다. 이름이 비슷하지만 표도 흐름도 다르다 — 섞지 말 것.
  eventOpenList: (user_id) => supaCall("eventOpenList", { user_id }),
  eventStamps: (user_id, event_id) => supaCall("eventStamps", { user_id, event_id }),
  eventSignup: (payload) => supaCall("eventSignup", payload),
  // 🎓 교육(2026-10-05) — supaCall 은 응답에 error 가 있으면 Error(코드)로 throw 한다
  eduList: (user_id) => supaCall("eduList", { user_id }),
  eduCourse: (id, user_id) => supaCall("eduCourse", { id, user_id }),
  eduApply: (id, user_id) => supaCall("eduApply", { id, user_id }),
  eduCancel: (enrollment_id, user_id) => supaCall("eduCancel", { enrollment_id, user_id }),
  eduMine: (user_id) => supaCall("eduMine", { user_id }),
  // 📝 헌금내역조회동의서(2026-12-11 · 화면 js/offering-consent.js) — 문은 서버가 판정한다(받는 기간 + 교구 계정 + 명단). supaCall 은 응답에 error 가 있으면 Error(코드)로 던진다(코드 = e.message → ocErrMsg).
  //   ocVisible 만 확인 번호를 안 본다(첫 화면 단추용) · ocStatus · ocSubmit 은 교회 생활 확인 번호(device — supaCall 이 싣는다)를 서버가 본다. 서버는 user_id 를 응답에 싣지 않는다.
  //   취소 액션은 없다(친구 2026-12-11) — 이미 앱으로 낸 분의 ocSubmit 은 서버가 덮어쓰지 않고 그 기록을 돌려준다. 거두기·번호 고치기는 선거관리위원회(교회 어드민 「빼기」).
  ocVisible: (user_id) => supaCall("ocVisible", { user_id }),
  ocStatus: (user_id) => supaCall("ocStatus", { user_id }),
  ocSubmit: (user_id, phone, formVer) => supaCall("ocSubmit", { user_id, phone, agree: true, formVer }),
  ocCancel: (user_id) => supaCall("ocCancel", { user_id }),
  // 📋 현황(2026-12-12) — 선거관리위원회가 교회 어드민에서 정한 「볼 분」만 받는다(서버가 확인 번호 → 계정 → 볼 분 차례로 본다 · 번호 없이 이름 · 교구 · 목장 · 동의한 곳 · 동의일)
  ocViewList: (user_id) => supaCall("ocViewList", { user_id }),
  ministryView2027: (user_id) => supaCall("ministryView2027", { user_id }),   // 📋 2027년 사역신청 현황(2026-11-30 · 읽기 전용 · 문 ministryView2027)
  // ✍️ 릴레이 성경쓰기(2026-12-02 · 문 relayOpen · 화면 js/relay.js) — supaCall 은 응답에 error 가 있으면 Error(코드)로 throw 한다(코드 = e.message → rlErrMsg)
  relayHome: (user_id) => supaCall("relayHome", { user_id }),
  relayBooks: (user_id) => supaCall("relayBooks", { user_id }),   // 사람을 싣는다 — 문이 "test" 일 때 서버가 시험 참여자를 가른다(없으면 closed → 🧪 기간에 만들기 · 다음 책이 막힌다)
  relayCreate: (user_id, name, book) => supaCall("relayCreate", { user_id, name, book }),
  relayPeek: (user_id, code) => supaCall("relayPeek", { user_id, code }),   // 로그인 전이면 user_id 없이(모임 이름 · 책 · 인원만 — 멤버 이름은 안 온다)
  relayJoin: (user_id, code) => supaCall("relayJoin", { user_id, code }),
  relayLeave: (user_id, group) => supaCall("relayLeave", { user_id, group }),
  relayClaim: (user_id, group) => supaCall("relayClaim", { user_id, group }),
  relayWrite: (user_id, group, runId, idx, typed) => supaCall("relayWrite", { user_id, group, runId, idx, typed }),   // typed 는 서버가 견주기만 한다(저장 안 함)
  relayNext: (user_id, group, book) => supaCall("relayNext", { user_id, group, book }),
  relayManage: (user_id, group, op, extra) => supaCall("relayManage", { user_id, group, op, name: extra && extra.name, mid: extra && extra.mid }),   // op rename{name} · kick{mid} · recode · close
  // 📿 나의 기도제목 2027(2026-12-21 · 12-22 고침 — 분류 · 팝업 · 하루 한 줄 · 기도문 · 문 prayerTopicsOpen · 화면 js/pray-topics.js) — 본인 것만(서버가 user_id 로 가른다) · supaCall 은 응답에 error 가 있으면 Error(코드)로 throw 한다(ptErrMsg)
  ptList: (user_id) => supaCall("ptList", { user_id }),
  ptSave: (user_id, op, f) => supaCall("ptSave", { user_id, op, id: f && f.id, title: f && f.title, note: f && f.note, category: f && f.category, status: f && f.status, answerNote: f && f.answerNote }),   // op add · edit — 정해 둔 칸만 싣는다(status 는 상태를 바꿀 때만 · praying | answered)
  ptDelete: (user_id, id) => supaCall("ptDelete", { user_id, id }),
  ptDay: (user_id, on, note) => supaCall("ptDay", { user_id, on: on === true, note }),   // 하루 한 줄(기도제목과 상관없이) — on = 오늘 기도했어요(true) · 지우기(false) · note 를 안 주면 옛 메모를 그대로 두고 "" 이면 메모만 지운다
  ptMonth: (user_id, month) => supaCall("ptDay", { user_id, month }),   // 📅 달력 — 그 달에 기도한 날(읽기만 · 2026-12-22 친구)
  ptPrayer: (user_id, op, text) => supaCall("ptPrayer", text === undefined ? { user_id, op } : { user_id, op, text }),   // 기도문(AI) — op make(하루 3번까지 · 기도제목이 바뀌었을 때만) · delete
  // 💬 카톡으로 묵상 받기(2026-12-24) — 상태(on · off · broken) · 연결 시작(카카오 동의 주소) · 끄기(동의 철회 + 우리 줄 삭제).
  //   연결 끝내기는 여기 없다 — 콜백 페이지 kakao/ 가 fetch 로 직접 부른다(이 파일은 그 페이지에 안 실린다).
  kmStatus: (user_id) => supaCall("kmStatus", { user_id }),
  kmStart: (user_id, env, guardian) => supaCall("kmStart", guardian ? { user_id, env, guardian: true } : { user_id, env }),   // env = pushEnv() 아홉 값 · device(확인 번호)는 supaCall 이 저절로 싣는다 · guardian = 보호자 확인 판에서 확인함(옛 확인 다시 받기 · T20c)
  kmOff: (user_id) => supaCall("kmOff", { user_id }),
  // 수료(3단계 · 2026-10-05) — eduCert 는 내 줄·수료·안 취소일 때만 수료증 자료 · eduVerify 는 로그인 없이(cert/ 진위 확인 페이지 · 가린 이름만)
  eduCert: (enrollment_id, user_id) => supaCall("eduCert", { enrollment_id, user_id }),
  eduVerify: (no) => supaCall("eduVerify", { no }),
  // 🙋 봉사 당번(2026-10-06) — 문이 닫혔으면 읽기는 {ok:true, open:false}, 쓰기는 not-open. 정원·겹침·잠금은 서버(SQL)가 정한다.
  // 🔒 메뉴 권한(2026-12-29) — device(확인 번호)는 supaCall 이 저절로 싣는다. menu_device = 카카오 확인을 마친 기기.
  menuList: (user_id) => supaCall("menuList", { user_id }),
  menuAuthStart: (user_id, menu, nonce) => supaCall("menuAuthStart", { user_id, menu, nonce }),
  menuState: (user_id, menu, menu_device) => supaCall("menuState", { user_id, menu, menu_device }),
  menuTestData: (user_id, menu_device) => supaCall("menuTestData", { user_id, menu_device }),
  // 🌱 새가족 환영카드(2026-12-29 · 권한 메뉴 welcome)
  welcomeList: (user_id, menu_device, from, to) => supaCall("welcomeList", { user_id, menu_device, from, to }),
  // ✅ 새가족 교육현황(2026-12-29 · 권한은 환영카드와 같다)
  nfCheckList: (user_id, menu_device) => supaCall("nfCheckList", { user_id, menu_device }),
  nfCheckSet: (user_id, menu_device, person_id, status) => supaCall("nfCheckSet", { user_id, menu_device, person_id, status }),
  nfCardList: (user_id, menu_device) => supaCall("nfCardList", { user_id, menu_device }),
  nfCardGet: (user_id, menu_device, card_id) => supaCall("nfCardGet", { user_id, menu_device, card_id }),
  nfCardSave: (user_id, menu_device, card) => supaCall("nfCardSave", { user_id, menu_device, ...card }),
  nfInfoSave: (user_id, menu_device, info) => supaCall("nfInfoSave", { user_id, menu_device, ...info }),
  nfInviteList: (user_id, menu_device) => supaCall("nfInviteList", { user_id, menu_device }),
  nfInviteSent: (user_id, menu_device, person_id, kind) => supaCall("nfInviteSent", { user_id, menu_device, person_id, kind }),
  welcomeSent: (user_id, menu_device, person_id) => supaCall("welcomeSent", { user_id, menu_device, person_id }),
  welcomeAssign: (user_id, menu_device, person_id, helper_id, from) => supaCall("welcomeAssign", { user_id, menu_device, person_id, helper_id, from }),
  dutyList: (user_id) => supaCall("dutyList", { user_id }),
  dutyBoard: (id, user_id) => supaCall("dutyBoard", { id, user_id }),
  dutyApply: (slot_id, user_id, ack_locked) => supaCall("dutyApply", { slot_id, user_id, ack_locked: ack_locked === true }),
  dutyCancel: (signup_id, user_id) => supaCall("dutyCancel", { signup_id, user_id }),
  dutyMine: (user_id) => supaCall("dutyMine", { user_id }),
  dutyPast: (user_id) => supaCall("dutyPast", { user_id }),
  dutyAsk: (signup_id, user_id, why) => supaCall("dutyAsk", { signup_id, user_id, why: why || null }),
  eventDrop: (user_id, id) => supaCall("eventDrop", { user_id, id }),
  // user_id 는 시험 회차(testOnly) 판정에만 쓴다(2026-10-03) — 응답에는 안 실린다.
  eventRosterPublic: (event_id, user_id) => supaCall("eventRosterPublic", { event_id, user_id }),
  eventRoster: (pw, event_id) => supaCall("eventRoster", { pw, event_id }),
  eventSetNote: (pw, id, note) => supaCall("eventSetNote", { pw, id, note }),
  eventExcuse: (pw, id, excused, reason) => supaCall("eventExcuse", { pw, id, excused, reason }),
  eventSave: (pw, event) => supaCall("eventSave", { pw, event }),

  // ---- 오늘의 찬양 (2026-09-23) ----
  //  ⚠️ getTodaySong 은 입력이 없다 — 날짜를 열면 쓰는 액션이라 미리 태울 수 있다(서버 주석 참고).
  getTodaySong: () => supaCall("getTodaySong", {}),
  logSongClick: (user_id, song_id) => supaCall("logSongClick", { user_id, song_id }),

  // ---- 오늘의 기도 (2026-09-26) — 아이폰 위젯과 같은 액션 · 매일 묵상 창 한 줄 ----
  //  읽기 전용이라 date 를 넘겨도 안전하다. 앱 prayToday 와 같은 날을 보도록 todayYmd() 를 넘긴다.
  getTodayBlessing: (date) => supaCall("getTodayBlessing", { date }),
};

window.api = api;
