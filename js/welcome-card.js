// 🌱 새가족 환영카드(2026-12-29 · 설계 docs/superpowers/specs/2026-12-29-newfamily-welcome-card-design.md) — 지연 파일.
//   ⚠️ 새가족 목록은 기기에 저장하지 않는다(메모리에만).
var wcState = { people: [], blob: null, seq: 0 };
var WC_SERIF = '"Nanum Myeongjo", serif', WC_SANS = '"Noto Sans KR", sans-serif';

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
// B 시안(수채 잎사귀와 아치) · 1080×1350
function wcDraw(cv, v) {
  var want = ['44px ' + WC_SERIF, '800 92px ' + WC_SERIF, '33px ' + WC_SANS];
  var fonts = document.fonts && document.fonts.load
    ? Promise.all(want.map(function (f) { return document.fonts.load(f, Object.values(v).join('') + '님어서오세요함께할섬김이만나는곳').catch(function () {}); }))
    : Promise.resolve();
  return Promise.all([wcImg('img/logo-gocheok.png'), wcImg('img/frame/leaf2.webp'), wcImg('img/frame/leaf3.webp'), fonts]).then(function (r) {
    cv.width = 1080; cv.height = 1350;
    var c = cv.getContext('2d');
    c.fillStyle = '#eef0e8'; c.fillRect(0, 0, 1080, 1350);
    c.beginPath(); c.moveTo(110, 500); c.arc(540, 500, 430, Math.PI, 0);
    c.lineTo(970, 1252); c.arcTo(970, 1280, 942, 1280, 28); c.lineTo(138, 1280); c.arcTo(110, 1280, 110, 1252, 28); c.closePath();
    c.fillStyle = '#fffdf8'; c.fill(); c.strokeStyle = '#c9cfbd'; c.lineWidth = 2; c.stroke();
    var lw = r[0].width * 150 / r[0].height;
    c.drawImage(r[0], 540 - lw / 2, 170, lw, 150);
    c.textAlign = 'center';
    function text(s, y, font, color) {
      var size = Number(font.match(/(\d+)px/)[1]);
      c.font = font;
      while (size > 20 && c.measureText(s).width > 780) { size -= 2; c.font = font.replace(/\d+px/, size + 'px'); }
      c.fillStyle = color; c.fillText(s, 540, y);
    }
    text(v.name + ' 님', 418, '44px ' + WC_SERIF, '#2f3b30');
    text('어서 오세요', 532, '800 92px ' + WC_SERIF, '#3f5a3c');
    text('고척교회 가족이 되신 것을', 624, '33px ' + WC_SANS, '#2f3b30');
    text('마음 다해 환영합니다.', 682, '33px ' + WC_SANS, '#2f3b30');
    c.fillStyle = '#b9a46a'; c.fillRect(500, 742, 80, 3);
    text('함께할 섬김이', 830, '30px ' + WC_SANS, '#6b7563');
    text(v.helper, 900, '800 54px ' + WC_SERIF, '#2f3b30');
    text('만나는 곳', 986, '30px ' + WC_SANS, '#6b7563');
    text(v.place, 1056, '800 54px ' + WC_SERIF, '#2f3b30');
    text(v.day + (v.time ? ' · ' + v.time : ''), 1130, '34px ' + WC_SANS, '#2f3b30');
    text('“너희도 서로 받으라” · 로마서 15장 7절', 1224, '27px ' + WC_SERIF, '#7c8572');
    [[r[1], -35], [r[2], -1]].forEach(function (l, i) {
      var w = l[0].width * 430 / l[0].height;
      if (i === 0) { c.drawImage(l[0], l[1], 950, w, 430); return; }
      c.save(); c.translate(1115, 950); c.scale(-1, 1); c.drawImage(l[0], 0, 0, w, 430); c.restore();
    });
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
