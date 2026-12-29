// 새가족 등록식(2026-12-29 · 설계 docs/superpowers/specs/2026-12-29-newfamily-invite-card-design.md) — 지연 파일.
//   지금 「통합교육」 상태인 분께 통합교육 안내 · 환영식 초대 카드를 보낸다.
//   틀(wcShell · wcImg · wcFonts · wcPickDay)은 js/welcome-card.js 것을 쓴다.
//   카드 모양은 종류마다 셋(2026-12-29 친구) — 첫 번째가 처음 값.
//   ⚠️ 같은 분이 한 주 간격으로 둘 다 받으니 통합교육(밝은 바탕)과 환영식(진한 바탕 · 열매)은 모양을 함께 쓰지 않는다(친구). ⚠️ 새가족 목록은 기기에 저장하지 않는다.
// art: [잎, 높이, 가운데x, 가운데y, 돌리는 각, 좌우 뒤집기]
var NI_STYLES = {
  ivory: { label: '아이보리 잎', paper: ['#fffdf8', '#f7f0e2'], ink: '#1f1d18', title: '#24402e', gold: '#8c6a2c', sub: '#544933', frame: 'double',
    art: [[2, 480, 40, 110, 138, false], [3, 370, 190, -6, 108, true], [2, 500, 1030, 1350, -42, false], [3, 390, 900, 1500, -72, true]] },
  arch: { label: '살구 꽃', paper: ['#fbe9e1', '#f6dcd3'], inner: '#fffaf5', ink: '#2f1d19', title: '#80382a', gold: '#97703a', sub: '#62443a', frame: 'arch',
    art: [[7, 700, 56, 1170, 12, false], [4, 470, 20, 1330, -18, false], [7, 700, 1024, 1170, -12, true], [4, 470, 1060, 1330, 18, true]] },
  green: { label: '진초록', paper: ['#40564a', '#34473d'], inner: '#fbf8ef', ink: '#1f221d', title: '#24402e', gold: '#8c6a2c', sub: '#4f4a37', frame: 'card',
    art: [[8, 540, 26, 1270, 14, false], [9, 480, 1040, 1290, -16, true], [8, 400, 1034, 170, 208, false], [9, 320, 48, 160, 150, false]] },
  // 여기부터 환영식
  wine: { label: '연보라 석류', paper: ['#d9cbe0', '#bda8c8'], inner: '#fffaf6', ink: '#261c2b', title: '#5b2f66', gold: '#9c7a36', sub: '#54415a', frame: 'arch',
    art: [[12, 560, 60, 1290, -8, false], [10, 400, 40, 170, 20, false], [12, 500, 1026, 1320, 10, true], [10, 400, 1040, 170, -20, true]] },
  navy: { label: '남빛 포도', paper: ['#2a4272', '#152140'], inner: '#fbf9f3', ink: '#171d2e', title: '#1f3160', gold: '#b08c3e', sub: '#3f4660', frame: 'round',
    art: [[10, 460, 40, 150, 25, false], [10, 460, 1040, 150, -25, true], [10, 420, 60, 1350, -20, false], [10, 420, 1020, 1350, 20, true]] },
  gold: { label: '금빛 밀', paper: ['#ecd08a', '#c99a3e'], inner: '#fffbf0', ink: '#2b2210', title: '#6e4a0c', gold: '#a0761e', sub: '#5d4c28', frame: 'cut',
    art: [[11, 500, 30, 1290, -6, false], [6, 560, 1050, 1270, 10, false], [11, 360, 1052, 130, -30, true], [6, 420, 36, 190, -30, false]] }
};
var NI_KINDS = {
  class: { label: '통합교육 카드', head: ['INVITATION', '초대합니다'], title: '새가족 통합교육', time: '2부 또는 3부 예배 후', place: '4층 새가족실', hint: '예: 2부 또는 3부 예배 후',
    message: '그동안 새가족 교육을 받으시느라\n수고 많으셨습니다.\n마지막 통합교육의 자리에\n기쁜 마음으로 초대합니다.',
    verse: ['“그를 아는 지식에서 자라 가라”', '베드로후서 3장 18절'],
    styles: ['ivory', 'arch', 'green'] },
  ceremony: { label: '환영식 카드', head: ['WELCOME', '축하합니다'], title: '새가족 환영식', time: '10시 40분', place: '본당 2층 로비 새가족 데스크', hint: '예: 10시 40분',
    message: '새가족 교육을 모두 마치신 것을\n축하드립니다.\n한 가족이 된 기쁨을 함께 나누는 자리에\n소중한 마음으로 초대합니다.',
    verse: ['“하나님의 권속이라”', '에베소서 2장 19절'],
    styles: ['wine', 'navy', 'gold'] }
};
var niState = { people: [], seq: 0, blob: null };
// helper 가 null 이면 아직 내 이름을 넣기 전
var niFind = { helper: null, name: '' };
var niKeep = {};   // 종류별로 마지막에 적은 날짜 · 시간 · 장소 · 메시지 · 모양 — 한 분씩 보낼 때 다시 적지 않게(메모리에만)

// 섬김이 칸은 섬김이만, 이름 칸은 새가족 · 인도자 · 대표. 비우면 전체.
function niFilter(people, find) {
  function key(s) { return String(s || '').replace(/\s+/g, ''); }
  var h = key(find.helper), n = key(find.name);
  return people.filter(function (p) {
    return (!h || key(p.helper).indexOf(h) >= 0) &&
      (!n || [p.name, p.head].concat(p.guides || []).some(function (x) { return key(x).indexOf(n) >= 0; }));
  });
}
function niCardHtml(p, i, kin) {
  var sent = Object.keys(NI_KINDS).map(function (k) {
    var s = p.sent && p.sent[k];
    return s ? '<p class="wc-sent">✓ ' + wcDayLabel(s.on) + ' ' + NI_KINDS[k].label + ' 보냄 · ' + wcEsc(s.by) + '</p>' : '';
  }).join('');
  return '<article class="wc-card nfc-card' + (p.head ? ' wc-sub' : '') + '" data-i="' + i + '">' + wcCardTop(p, p.head, kin || '', '', p.regDate) +
    '<p class="wc-who"><span><i>섬김이</i>' + wcEsc(p.helper || '아직 없음') + '</span><span><i>인도자</i>' +
    wcEsc((p.guides || []).join(', ') || '없음') + '</span></p>' +
    sent + '<div class="wc-acts">' + Object.keys(NI_KINDS).map(function (k) {
      return '<button type="button" class="wc-act wc-make" data-kind="' + k + '">' + NI_KINDS[k].label + '</button>';
    }).join('') + '</div></article>';
}
function niShow() {
  var box = document.getElementById('ni-list'); if (!box) return;
  var found = niFilter(niState.people, niFind);
  document.getElementById('ni-count').textContent = '통합교육 ' + found.length + '명';
  // 대표와 가족을 한 덩이로 (서버는 이름 차례라 흩어져 온다)
  function key(p) { return p.regDate + '|' + (p.head || p.name); }
  var groups = wcGroups(found, key, function (p) { return p.head; });
  found = [].concat.apply([], groups);
  var size = {};
  found.forEach(function (p) { size[key(p)] = (size[key(p)] || 0) + 1; });
  box.innerHTML = wcFamiliesHtml(groups, function (p, i) { return niCardHtml(p, i, !p.head && size[key(p)] > 1 ? '대표' : ''); }) ||
    (niState.people.length ? '<p>조건에 맞는 새가족이 없어요.' + (niFind.helper ? ' 섬김이 칸을 비우면 모두 보여요.' : '') + '</p>' : '<p>지금 「통합교육」 상태인 분이 없어요. 「교육현황」에서 상태를 바꾸면 여기에 나와요.</p>');
  box.querySelectorAll('.wc-make').forEach(function (b) {
    b.addEventListener('click', function () { renderNfInviteCard(found[Number(b.closest('.wc-card').dataset.i)], b.dataset.kind); });
  });
}
function renderNfInvite() {
  var u = loadUser();
  if (!u) return renderEntryScreen();
  wcShell('새가족 등록식', renderSummary,
    '<section class="wc-panel wc-search" aria-label="조회 조건"><h3 class="wc-title">조회 조건</h3>' +
    wcHelperField('ni-helper', niFind.helper || '') +
    '<label class="wc-field wc-top"><span>새가족 · 인도자(전도자) 이름</span><input id="ni-name" type="search" maxlength="20" placeholder="이름 찾기" value="' + wcEsc(niFind.name) + '"></label></section>' +
    '<h3 class="wc-result" id="ni-count" aria-live="polite"></h3><div id="ni-list"><p>불러오는 중이에요…</p></div>');
  ['helper', 'name'].forEach(function (k) {
    document.getElementById('ni-' + k).addEventListener('input', function (e) {
      niFind[k] = e.target.value;
      if (document.getElementById('ni-count').textContent) niShow();
    });
  });
  wcMineBind('ni-helper');
  var my = ++niState.seq;
  api.nfInviteList(u.user_id, menuDevice()).then(function (d) {
    if (my !== niState.seq || !document.getElementById('ni-list')) return;
    niState.people = d.people || [];
    if (niFind.helper === null) {
      niFind.helper = d.me || '';
      var input = document.getElementById('ni-helper');
      input.value = niFind.helper;
      input.nextElementSibling.textContent = wcMineLabel(input.value);
    }
    niShow();
  }, function () {
    if (my !== niState.seq || !document.getElementById('ni-list')) return;
    document.getElementById('ni-list').innerHTML = '<p>지금은 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>';
  });
}
function openNfInvite() { return openMenuGate('welcome', renderNfInvite); }

// 1080×1500 — 자료/newfamily/welcome/invite-sample.html 과 같은 자리
var NI_W = 1080, NI_H = 1500;
function niDraw(cv, v) {
  var kind = NI_KINDS[v.kind], st = NI_STYLES[v.style] || NI_STYLES[kind.styles[0]];
  var imgs = [wcImg('img/logo-gocheok.png')].concat(st.art.map(function (a) { return wcImg('img/frame/leaf' + a[0] + '.webp'); }));
  return Promise.all([Promise.all(imgs), wcFonts(['WcBatang'])]).then(function (r) {
    var logo = r[0][0];
    cv.width = NI_W; cv.height = NI_H;
    var c = cv.getContext('2d');
    var bg = c.createLinearGradient(0, 0, 0, NI_H); bg.addColorStop(0, st.paper[0]); bg.addColorStop(1, st.paper[1]);
    c.fillStyle = bg; c.fillRect(0, 0, NI_W, NI_H);
    function line(w, color) { c.strokeStyle = color; c.lineWidth = w; c.stroke(); }
    function arch(i) { c.beginPath(); c.moveTo(i, NI_H - i); c.lineTo(i, 540); c.arc(540, 540, 540 - i, Math.PI, 0); c.lineTo(NI_W - i, NI_H - i); c.closePath(); }
    // 둥근 모서리(round) · 모서리를 딴(cut) 창
    function win(i, k, round) {
      var x = i, y = i, r = NI_W - i, b = NI_H - i;
      c.beginPath(); c.moveTo(x + k, y); c.lineTo(r - k, y);
      if (round) c.quadraticCurveTo(r, y, r, y + k); else c.lineTo(r, y + k);
      c.lineTo(r, b - k); if (round) c.quadraticCurveTo(r, b, r - k, b); else c.lineTo(r - k, b);
      c.lineTo(x + k, b); if (round) c.quadraticCurveTo(x, b, x, b - k); else c.lineTo(x, b - k);
      c.lineTo(x, y + k); if (round) c.quadraticCurveTo(x, y, x + k, y); else c.lineTo(x + k, y);
      c.closePath();
    }
    if (st.frame === 'round' || st.frame === 'cut') {
      var round = st.frame === 'round';
      win(52, round ? 130 : 100, round); c.fillStyle = st.inner; c.fill(); line(3, st.gold);
      win(66, round ? 118 : 94, round); line(1.5, st.gold);
    } else if (st.frame === 'arch') {
      arch(64); c.fillStyle = st.inner; c.fill(); line(3, st.gold);
      arch(80); line(1, st.gold);
    } else if (st.frame === 'card') {
      c.save(); c.shadowColor = 'rgba(0,0,0,.28)'; c.shadowBlur = 36; c.shadowOffsetY = 12;
      c.fillStyle = st.inner; c.fillRect(44, 44, NI_W - 88, NI_H - 88); c.restore();
      c.beginPath(); c.rect(62, 62, NI_W - 124, NI_H - 124); line(2, st.gold);
    } else {
      c.beginPath(); c.rect(48, 48, NI_W - 96, NI_H - 96); line(3, st.gold);
      c.beginPath(); c.rect(62, 62, NI_W - 124, NI_H - 124); line(1, st.gold);
    }
    st.art.forEach(function (a, i) {
      var img = r[0][i + 1], h = a[1], w = img.width * h / img.height;
      c.save(); c.translate(a[2], a[3]); if (a[5]) c.scale(-1, 1); c.rotate(a[4] * Math.PI / 180);
      c.drawImage(img, -w / 2, -h / 2, w, h); c.restore();
    });
    c.textAlign = 'center'; c.textBaseline = 'middle';
    // 글자는 모두 크고 굵게 — 폰에서 작게 보여도 한눈에 읽히게(2026-12-29 친구)
    function font(size) { c.font = '700 ' + size + 'px ' + WC_BATANG; }
    // space = 자간(없는 브라우저에서는 자간만 빠진다). 길면 테두리 안에 들도록 줄인다. heavy = 획을 덧그려 더 굵게
    function text(str, y, size, color, heavy, space) {
      c.letterSpacing = (space || 0) + 'px';
      font(size);
      while (size > 24 && c.measureText(str).width > 840) { size -= 2; font(size); }
      c.fillStyle = color; c.fillText(str, 540 + (space || 0) / 2, y);
      if (heavy) { c.strokeStyle = color; c.lineJoin = 'round'; c.lineWidth = size * 0.028; c.strokeText(str, 540 + (space || 0) / 2, y); }
      c.letterSpacing = '0px';
    }
    text(kind.head[0], 168, 32, st.gold, false, 12);
    text(kind.head[1], 242, 54, st.sub, true, 8);
    text(kind.title, 352, 102, st.title, true, 0);
    c.beginPath(); c.moveTo(370, 440); c.lineTo(514, 440); c.moveTo(566, 440); c.lineTo(710, 440); line(3, st.gold);
    c.beginPath(); c.moveTo(540, 428); c.lineTo(552, 440); c.lineTo(540, 452); c.lineTo(528, 440); c.closePath(); c.fillStyle = st.gold; c.fill();
    text(v.name + ' 님', 528, 70, st.ink, true, 2);
    // 인사말 — 다섯 줄까지
    var size = 46, lines;
    var wrap = function () {
      font(size);
      return wcWrap(v.message || kind.message, 840, function (s) { return c.measureText(s).width; });
    };
    while ((lines = wrap()).length > 4 && size > 34) size -= 2;
    lines = lines.slice(0, 5);
    var gap = lines.length > 4 ? 62 : 80;
    lines.forEach(function (l, i) { text(l, 632 + i * gap, size, st.ink); });
    c.beginPath(); c.moveTo(170, 912); c.lineTo(910, 912); c.moveTo(170, 1202); c.lineTo(910, 1202); line(3, st.gold);
    // 날짜 · 시간 · 장소는 값만(이름표 없음) · 시간과 장소는 같은 크기
    text(v.day, 972, 72, st.title, true);
    text(v.time || '○시 ○분', 1064, 58, st.ink, true);
    text(v.place || '○○○○○', 1150, 58, st.ink, true);
    text(kind.verse[0], 1252, 40, st.sub);
    text(kind.verse[1], 1298, 30, st.sub);
    var mh = 90, th = 47, mw = logo.width * mh / 487, tw = logo.width * th / 99, lx = 540 - (mw + 14 + tw) / 2, ly = 1334;
    c.drawImage(logo, 0, 0, logo.width, 487, lx, ly, mw, mh);
    c.drawImage(logo, 0, 506, logo.width, 99, lx + mw + 14, ly + (mh - th) / 2, tw, th);
    return new Promise(function (ok, no) { cv.toBlob(function (b) { if (b) ok(b); else no(new Error('blob')); }, 'image/png'); });
  });
}

function renderNfInviteCard(p, kindKey) {
  var kind = NI_KINDS[kindKey];
  var keep = niKeep[kindKey] || (niKeep[kindKey] = { day: '', time: kind.time, place: kind.place, message: kind.message, style: kind.styles[0] });
  if (!keep.day || keep.day < wcToday()) keep.day = wcNextSunday(wcToday());
  function field(id, label, value, hint) {
    return '<label class="wc-field"><span>' + label + '</span><input id="' + id + '" type="text" value="' + wcEsc(value) + '" maxlength="30" placeholder="' + wcEsc(hint) + '"></label>';
  }
  wcShell(p.name + ' 님 ' + kind.label, renderNfInvite,
    '<section class="wc-panel"><h3 class="wc-title">카드에 적을 내용</h3><label class="wc-field"><span>날짜</span><button type="button" class="wc-pick" id="ni-day" value="' + keep.day +
    '" aria-haspopup="dialog">' + wcDayLabel(keep.day) + '</button></label>' +
    field('ni-time', '시간', keep.time, kind.hint) + field('ni-place', '장소', keep.place, '예: 4층 새가족실') +
    '<label class="wc-field wc-top"><span>메시지</span><textarea id="ni-msg" rows="4" maxlength="120">' + wcEsc(keep.message) + '</textarea></label>' +
    '</section><h3 class="wc-title wc-step">카드 모양 고르고 보내기</h3><div class="wc-themes" role="group" aria-label="카드 모양">' + kind.styles.map(function (k) {
      return '<button type="button" data-style="' + k + '" aria-pressed="' + (k === keep.style) + '">' + NI_STYLES[k].label + '</button>';
    }).join('') + '</div>' +
    '<canvas id="ni-cv" style="width:100%;height:auto"></canvas>' +
    '<p class="wc-count" id="ni-need">시간과 장소를 적으면 보낼 수 있어요.</p>' +
    '<div class="wc-send"><button type="button" class="wc-primary" id="ni-share" disabled>카톡·문자로 보내기</button>' +
    '<button type="button" class="wc-second" id="ni-save" disabled>그림 저장</button>' +
    '<button type="button" class="wc-second" id="ni-done" disabled>보냈어요</button></div>');
  var el = function (id) { return document.getElementById(id); };
  var file = null, timer = 0, gen = 0;
  function ready() { return !!(keep.time.trim() && keep.place.trim()); }
  function stale() {
    gen++; file = null; clearTimeout(timer);
    el('ni-share').disabled = true; el('ni-save').disabled = true;
    el('ni-done').disabled = !ready(); el('ni-need').hidden = ready();
  }
  // ⚠️ 아이폰은 누른 손길 안에서만 공유 창이 열린다 — 그림은 미리 만들어 둔다.
  function redraw() {
    stale();
    var my = gen, cv = document.createElement('canvas');
    niDraw(cv, { kind: kindKey, style: keep.style, name: p.name, day: wcDayLabel(keep.day), time: keep.time.trim(),
      place: keep.place.trim(), message: keep.message.trim() }).then(function (blob) {
      if (my !== gen || !el('ni-cv')) return;
      var view = el('ni-cv'); view.width = NI_W; view.height = NI_H; view.getContext('2d').drawImage(cv, 0, 0);
      niState.blob = blob; el('ni-save').disabled = !ready();
      try { file = new File([blob], kind.label + '.png', { type: 'image/png' }); } catch (e) {}
      var can = false; try { can = !!(file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })); } catch (e) {}
      el('ni-share').hidden = !can; el('ni-share').disabled = !can || !ready();
    }, function () { if (my === gen) appAlert('카드를 만들지 못했어요. 잠시 뒤 다시 해 주세요.'); });
  }
  [['ni-time', 'time'], ['ni-place', 'place'], ['ni-msg', 'message']].forEach(function (f) {
    el(f[0]).addEventListener('input', function (e) { keep[f[1]] = e.target.value; stale(); timer = setTimeout(redraw, 400); });
  });
  el('ni-day').addEventListener('click', function () {
    wcPickDay(keep.day, function (d) {
      keep.day = d;
      var b = el('ni-day'); b.value = d; b.textContent = wcDayLabel(d); redraw(); b.focus();
    }, { min: wcToday() });
  });
  var picks = document.querySelectorAll('.wc-themes button');
  picks.forEach(function (b) {
    b.addEventListener('click', function () {
      keep.style = b.dataset.style;
      picks.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      redraw();
    });
  });
  function mark() {
    var u = loadUser();
    return api.nfInviteSent(u.user_id, menuDevice(), p.id, kindKey).then(function (d) {
      p.sent[kindKey] = { on: d.on, by: d.by }; appAlert('보냄으로 적어 두었어요.');
    }, function (e) {
      if (e && (e.code || e.message) === 'bad-op') { appAlert('이분은 지금 「통합교육」 상태가 아니어서 보냄 표시를 남기지 않았어요.'); return; }
      appAlert('보낸 표시를 남기지 못했어요. 잠시 뒤 「보냈어요」를 눌러 주세요.');
    });
  }
  el('ni-share').addEventListener('click', function () {
    if (!file) return;
    navigator.share({ files: [file] }).then(mark, function (e) { if (!e || e.name !== 'AbortError') appAlert('공유 창을 열지 못했어요. 「그림 저장」으로 보내 주세요.'); });
  });
  el('ni-save').addEventListener('click', function () {
    var a = document.createElement('a'); a.href = URL.createObjectURL(niState.blob); a.download = kind.label + '.png';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
  });
  el('ni-done').addEventListener('click', mark);
  redraw();
}
