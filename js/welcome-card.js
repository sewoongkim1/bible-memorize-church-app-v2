// 🌱 새가족 환영카드(2026-12-29 · 설계 docs/superpowers/specs/2026-12-29-newfamily-welcome-card-design.md) — 지연 파일.
//   ⚠️ 새가족 목록은 기기에 저장하지 않는다(메모리에만).
var wcState = { people: [], blob: null, seq: 0 };
var WC_FONT = 'WcRound, "Noto Sans KR", sans-serif';
var wcFontsReady = null;

function wcNextSunday(ymd) {
  var d = new Date(ymd + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + (7 - d.getUTCDay() || 7));
  return d.toISOString().slice(0, 10);
}
function wcDayLabel(ymd) {
  var d = new Date(ymd + 'T00:00:00Z'), w = d.getUTCDay();
  var base = (d.getUTCMonth() + 1) + '월 ' + d.getUTCDate() + '일';
  return base + (w === 0 ? ' 주일' : ' (' + '일월화수목금토'[w] + ')');
}
function wcToday() { return new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10); }
function wcEsc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

function wcShell(title, back, body) {
  var app = document.getElementById('app');
  app.innerHTML = '<div class="wc-wrap"><button type="button" class="summary-help" id="wc-back">← 뒤로</button>' +
    '<h2>' + wcEsc(title) + '</h2>' + body + '</div>';
  document.getElementById('wc-back').addEventListener('click', back);
  window.scrollTo(0, 0);
}
function openWelcome() { return openMenuGate('welcome', renderWelcomeList); }

function renderWelcomeList() {
  var u = loadUser(); if (!u) return renderEntryScreen();
  var my = ++wcState.seq;
  wcShell('새가족 환영카드', renderSummary, '<p>불러오는 중이에요…</p>');
  api.welcomeList(u.user_id, menuDevice()).then(function (d) {
    if (my !== wcState.seq || !document.querySelector('.wc-wrap')) return;
    wcState.people = d.people || [];
    var rows = wcState.people.map(function (p, i) {
      return '<button type="button" class="summary-help wc-row" data-i="' + i + '"><b>' + wcEsc(p.name) + '</b> · ' + wcDayLabel(p.regDate) + ' 등록' +
        '<br><small>섬김이 ' + wcEsc(p.helper || '아직 없음') + (p.sentOn ? ' · ' + wcDayLabel(p.sentOn) + ' 보냄(' + wcEsc(p.sentBy) + ')' : '') + '</small></button>';
    }).join('');
    wcShell('새가족 환영카드', renderSummary, rows || '<p>최근 석 달 안에 등록한 새가족이 없어요.</p>');
    document.querySelectorAll('.wc-row').forEach(function (b) {
      b.addEventListener('click', function () { renderWelcomeCard(wcState.people[Number(b.dataset.i)]); });
    });
  }, function () {
    if (my !== wcState.seq || !document.querySelector('.wc-wrap')) return;
    wcShell('새가족 환영카드', renderSummary, '<p>지금은 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.</p>');
  });
}

function wcImg(src) {
  return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = src; });
}
// 고운돋움(OFL · files/fonts/GowunDodum-OFL.txt)은 카드 화면에서만 받는다(약 1.3MB). 못 받으면 기본 글꼴로 그리고 다음에 다시 받는다.
// 굵기가 하나뿐이라 굵은 글씨는 브라우저가 두껍게 만들어 그린다.
function wcFonts() {
  if (!wcFontsReady) {
    wcFontsReady = new FontFace('WcRound', 'url(files/fonts/GowunDodum-400.woff)').load()
      .then(function (face) { document.fonts.add(face); })
      .catch(function () { wcFontsReady = null; });
  }
  return wcFontsReady;
}
// E 시안(살구빛 들꽃) · 1080×1350 · 원본 자료/newfamily/welcome/welcome-E.html
function wcDraw(cv, v) {
  return Promise.all([wcImg('img/logo-gocheok.png'), wcImg('img/frame/leaf7.webp'), wcImg('img/frame/leaf4.webp'), wcFonts()]).then(function (r) {
    cv.width = 1080; cv.height = 1350;
    var c = cv.getContext('2d');
    // 햇살처럼 번지는 타원 바탕
    c.save(); c.translate(540, 594); c.scale(620, 760);
    var bg = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    bg.addColorStop(0.55, '#fffaf3'); bg.addColorStop(0.82, '#fdeadd'); bg.addColorStop(1, '#f8d9cb');
    c.fillStyle = bg; c.fillRect(-2, -2, 4, 4); c.restore();
    // 들꽃 — [그림, 왼쪽, 위, 높이, 돌리는 각]
    [[r[1], -135, 770, 640, 14], [r[2], null, 770, 640, -14], [r[1], null, -45, 360, 204], [r[2], -55, -45, 360, 156]].forEach(function (f) {
      var h = f[3], w = f[0].width * h / f[0].height;
      var left = f[1] !== null ? f[1] : 1080 - w + (h > 400 ? 135 : 55);
      c.save(); c.translate(left + w / 2, f[2] + h / 2); c.rotate(f[4] * Math.PI / 180);
      c.drawImage(f[0], -w / 2, -h / 2, w, h); c.restore();
    });
    var lw = r[0].width * 150 / r[0].height;
    c.drawImage(r[0], 540 - lw / 2, 170, lw, 150);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    // y 는 글줄의 가운데
    function text(s, y, size, color, bold) {
      var font = function () { c.font = (bold ? '700 ' : '400 ') + size + 'px ' + WC_FONT; };
      font();
      while (size > 20 && c.measureText(s).width > 780) { size -= 2; font(); }
      c.fillStyle = color; c.fillText(s, 540, y);
    }
    text(v.name + ' 님', 400, 46, '#5b443c');
    text('어서 오세요', 496, 96, '#b9634a', true);
    text('고척교회 가족이 되신 것을', 612, 34, '#5b443c');
    text('마음 다해 환영합니다.', 672, 34, '#5b443c');
    c.fillStyle = '#e9a993';
    [505, 540, 575].forEach(function (x) { c.beginPath(); c.arc(x, 754, 6.5, 0, Math.PI * 2); c.fill(); });
    text('함께할 섬김이', 825, 29, '#9a7a6c');
    text(v.helper, 882, 54, '#5b443c', true);
    text('만나는 곳', 972, 29, '#9a7a6c');
    text(v.place, 1029, 54, '#5b443c', true);
    text(v.day + (v.time ? ' · ' + v.time : ''), 1107, 34, '#5b443c');
    text('“너희도 서로 받으라” · 로마서 15장 7절', 1202, 28, '#9a7a6c');
    return new Promise(function (ok, no) { cv.toBlob(function (b) { if (b) ok(b); else no(new Error('blob')); }, 'image/png'); });
  });
}

function renderWelcomeCard(p) {
  if (!p.helper) { appAlert('교회 어드민에서 섬김이를 먼저 배정해 주세요.'); return; }
  var day = wcNextSunday(wcToday());
  function field(id, label, value, type) {
    return '<label class="wc-field">' + label + '<input id="' + id + '" type="' + (type || 'text') + '" value="' + wcEsc(value) + '" maxlength="30"></label>';
  }
  wcShell(p.name + ' 님께 보내기', renderWelcomeList,
    field('wc-helper', '섬김이(직분을 붙일 수 있어요)', p.helper) + field('wc-place', '만나는 곳', '4층 새가족실') +
    field('wc-day', '만나는 날', day, 'date') + field('wc-time', '때', '2부 예배를 마친 뒤') +
    '<canvas id="wc-cv" style="width:100%;height:auto"></canvas>' +
    '<button type="button" class="summary-help" id="wc-share" disabled>카톡·문자로 보내기</button>' +
    '<button type="button" class="summary-help" id="wc-save" disabled>그림 저장</button>' +
    '<button type="button" class="summary-help" id="wc-done">보냈어요</button>');
  var el = function (id) { return document.getElementById(id); };
  var file = null, timer = 0, gen = 0;
  // ⚠️ 아이폰은 누른 손길 안에서만 공유 창이 열린다 — 그림은 미리 만들어 둔다.
  function redraw() {
    var my = ++gen; file = null; el('wc-share').disabled = true; el('wc-save').disabled = true;
    var cv = document.createElement('canvas');
    wcDraw(cv, { name: p.name, helper: el('wc-helper').value.trim() || p.helper, place: el('wc-place').value.trim() || '4층 새가족실',
      day: wcDayLabel(el('wc-day').value || day), time: el('wc-time').value.trim() }).then(function (blob) {
      if (my !== gen || !el('wc-cv')) return;
      var view = el('wc-cv'); view.width = 1080; view.height = 1350; view.getContext('2d').drawImage(cv, 0, 0);
      wcState.blob = blob; el('wc-save').disabled = false;
      try { file = new File([blob], '환영카드.png', { type: 'image/png' }); } catch (e) {}
      var can = false; try { can = !!(file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })); } catch (e) {}
      el('wc-share').hidden = !can; el('wc-share').disabled = !can;
    }, function () { if (my === gen) appAlert('카드를 만들지 못했어요. 잠시 뒤 다시 해 주세요.'); });
  }
  ['wc-helper', 'wc-place', 'wc-day', 'wc-time'].forEach(function (id) {
    el(id).addEventListener('input', function () { file = null; el('wc-share').disabled = true; clearTimeout(timer); timer = setTimeout(redraw, 400); });
  });
  function mark() {
    var u = loadUser();
    return api.welcomeSent(u.user_id, menuDevice(), p.id).then(function (d) {
      p.sentOn = d.sentOn; p.sentBy = d.sentBy; appAlert('보냄으로 적어 두었어요.');
    }, function () { appAlert('보낸 표시를 남기지 못했어요. 잠시 뒤 「보냈어요」를 눌러 주세요.'); });
  }
  el('wc-share').addEventListener('click', function () {
    if (!file) return;
    navigator.share({ files: [file] }).then(mark, function (e) { if (!e || e.name !== 'AbortError') appAlert('공유 창을 열지 못했어요. 「그림 저장」으로 보내 주세요.'); });
  });
  el('wc-save').addEventListener('click', function () {
    var a = document.createElement('a'); a.href = URL.createObjectURL(wcState.blob); a.download = '환영카드.png';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
  });
  el('wc-done').addEventListener('click', mark);
  redraw();
}
