# -*- coding: utf-8 -*-
"""
화면 전수 점검 — localhost(= 개발 DB)에서 주요 화면 52개(2026-10-06)를 **진짜 단추로** 열어 가며 잰다.
(2026-09-20 처음 만듦. 그날 이 도구로 쉴만한 물가 완료 화면·홈 화면 웹앱 여백 문제를 잡았다.)

재는 것(화면마다):
  · JS 오류(pageerror)·콘솔 오류·요청 실패·HTTP 4xx/5xx·대화상자(alert)
  · 화면 글에 undefined/NaN/null · 「불러오지 못」 같은 오류 문구 · 거의 빈 화면
  · 가로 넘침(문서가 옆으로 밀림)과 그 범인 · 깨진 그림
  · 아이폰 안전 영역 — 상태바(위)·홈 막대(아래)에 글·단추가 깔리는지.
    크롬 153 의 CDP `Emulation.setSafeAreaInsetsOverride` 로 **진짜 env() 값**을 넣는다(CSS 를 고쳐 쓰지 않는다).

조건(RUNS): 폭 320/390/430 · 글씨 크게/아주 크게 · 어두운 모드 · 아이폰 앱(app) · 홈 화면 웹앱(pwa)
  · app  = window.Capacitor 표식 + --app-safe-top:0 (AppDelegate 가 하는 일)을 흉내 낸다.
  · pwa  = apple-mobile-web-app-status-bar-style=black-translucent — 앱처럼 상태바 밑부터 그린다.

⚠️ 믿어도 되는 것과 아닌 것
  · fixed 요소는 **물리 화면 끝** 기준이다 — 앱의 🏠 단추(bottom:14px+env)가 실기기 스크린샷에서
    화면 끝 48pt(실측 49pt)에 있어 맞는 것을 확인했다.
  · ⚠️ app 모드의 「화면보다 짧은 페이지는 앱이 상태바 여백을 안 준다」 가정은 **반만 맞았다** —
    쉴만한 물가 첫 화면(딱 한 화면 높이)은 실기기에서 실제로 깔렸지만, 🔒 관리 페이지(짧음 ·
    로고 배너 있음)는 도구가 「깔림」이라 했는데 실기기는 멀쩡했다(2026-09-20 친구 확인).
    **app 모드에서 (fits) 로 나온 위쪽 경고는 실기기로 한 번 보고 믿을 것.**
  · 앱이 스스로 스크롤해 둔 화면(도전의 「단추 줄 건너뛰기」 등)은 흐름 속 요소를 안 본다(정상 동작).
  · 퀴즈 조작 줄처럼 투명도(opacity)가 **부모**에 걸린 것은 숨어 있어도 잡힌다.

준비물: pip 의 playwright(설치된 크롬을 channel="chrome" 으로 쓴다 — 따로 브라우저를 받지 않는다)
⚠️ 개발 DB 에 시험 회원 「화면점검」(믿음-99)이 생긴다. 운영은 건드리지 않는다(localhost → 개발).

사용법:
  python tools/screen-sweep.py                          전부(8조건 × 39화면, 8분 남짓)
  python tools/screen-sweep.py --runs app-390,pwa-390   조건만 골라서
  python tools/screen-sweep.py --steps 24-psalm-home,28-psalm-done
  python tools/screen-sweep.py --site <다른 폴더> --out tmp/sweep-old   고치기 전 판을 따로 잰다
  python tools/screen-sweep.py --seed --compare tmp/sweep-old/results.json
        배치 지문(요소 위치)을 앞 결과와 대조 — 「앱·사파리에서는 1px 도 안 움직였다」를 보일 때.
        --seed 는 Math.random 을 고정한다(카드 순서·도전 구절이 매번 바뀌어 지문이 달라지므로).
결과: <out>/results.json · 사진(web-390, web-320-xl, web-390-lg-dark) · 끝에 요약이 찍힌다.
"""
import argparse, datetime, json, os, subprocess, sys, time
from playwright.sync_api import sync_playwright

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

_ap = argparse.ArgumentParser(description="화면 전수 점검(개발 DB)")
_ap.add_argument("--site", default=os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")),
                 help="띄울 폴더(기본: 이 저장소)")
_ap.add_argument("--out", default=None, help="결과 폴더(기본: tmp/screen-sweep)")
_ap.add_argument("--port", type=int, default=8765)
_ap.add_argument("--runs", default="", help="쉼표로 조건 이름")
_ap.add_argument("--steps", default="", help="쉼표로 화면 이름")
_ap.add_argument("--seed", action="store_true", help="Math.random 고정")
_ap.add_argument("--compare", default="", help="앞 results.json — 배치 지문 대조")
ARGS = _ap.parse_args()
ROOT = ARGS.site
OUT = ARGS.out or os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tmp", "screen-sweep")
PORT = ARGS.port
ONLY_RUNS = set(ARGS.runs.split(",")) if ARGS.runs else None
ONLY_STEPS = set(ARGS.steps.split(",")) if ARGS.steps else None
BASE = f"http://localhost:{PORT}/"

USER = {"type": "교구", "gu": "믿음", "mok": "99", "name": "화면점검", "cid": "sweep-cid-1"}
BLESS = "memorize-blessing-seen::g|믿음|99|화면점검"

RUNS = [
    # name, w, h, safe(top,bottom), mode, fontscale, dark, dpr, shots
    dict(name="web-390", w=390, h=844, safe=None, mode="web", fs=None, dark=False, dpr=2, shots=True),
    dict(name="app-390", w=390, h=844, safe=(47, 34), mode="app", fs=None, dark=False, dpr=1, shots=False),
    dict(name="pwa-390", w=390, h=844, safe=(47, 34), mode="pwa", fs=None, dark=False, dpr=1, shots=False),
    dict(name="app-se", w=375, h=667, safe=(20, 0), mode="app", fs=None, dark=False, dpr=1, shots=False),
    dict(name="app-390-xl", w=390, h=844, safe=(47, 34), mode="app", fs="xl", dark=False, dpr=1, shots=False),
    dict(name="web-320-xl", w=320, h=568, safe=None, mode="web", fs="xl", dark=False, dpr=2, shots=True),
    dict(name="web-390-lg-dark", w=390, h=844, safe=None, mode="web", fs="lg", dark=True, dpr=2, shots=True),
    dict(name="web-430", w=430, h=932, safe=None, mode="web", fs=None, dark=False, dpr=1, shots=False),
]

HOME = ("try{ if(document.querySelector('.pr-full')) prayFullClose(); }catch(e){}"
        "try{ stopSpeaking(); }catch(e){}"
        "document.querySelectorAll('.modal-backdrop,.sd-modal,.daily-msg-overlay').forEach(function(m){m.remove()});"
        "try{ _psalmPreview=true; _passagesPreview=true; _songPreview=true; localStorage.setItem('event-open','1'); }catch(e){}"
        "try{ _naviPreview=true; }catch(e){}"   # 📚 네비게이토(2026-10-13 · 문 닫힘 — ?navi=1 과 같은 미리보기 · 옛 판에는 이름이 없어 try)
        "renderSummary(); window.scrollTo(0,0);")


# ── 봉사 당번 화면(44·45)에 넣는 지어낸 자료 — 이름·당번은 모두 가짜 ──
def _duty_m(i, date, service, task, start, end, **x):
    m = dict(id=i, boardId="b-1", board="식당 봉사", place="지하 1층 식당", contact="가상담당 집사 010-0000-0000", date=date, service=service, task=task, start=start, end=end,
             status="active", byStaff=False, staffAdded=False, off=False, dayOff=False, note="", locked=False, lockAt=date + "T10:00:00+00:00", asked=False, why=None,
             movedFrom=None, overlap=False, canCancel=True, canAsk=False)
    m.update(x)
    return m


def _duty_s(i, service, task, start, end, cap, names, **x):
    s = dict(id=i, service=service, task=task, start=start, end=end, capacity=cap, off=False, n=len(names), names=names, mine=None,
             why="full" if len(names) >= cap else "")
    s.update(x)
    return s


def _duty_mine(i, **x):
    m = dict(id=i, status="active", byStaff=False, staffAdded=False, asked=False, why=None)
    m.update(x)
    return m


_DUTY_BOARDS = [
    dict(id="b-1", title="식당 봉사", place="지하 1층 식당", status="open", need=[dict(date="2026-10-18", need=1), dict(date="2026-11-08", need=5)]),
    dict(id="b-2", title="주차 봉사", place="교회 주차장", status="closed", need=[]),
    dict(id="b-3", title="김장 봉사", place="교육관 마당", status="open", need=[]),
]
_DUTY_MINE = [
    _duty_m(511, "2026-10-18", "1부", "설거지", "09:00", "10:00"),
    _duty_m(521, "2026-10-25", "1부", "설거지", "09:00", "10:00", locked=True, lockAt=None, movedFrom=7, overlap=True),
    _duty_m(522, "2026-10-25", "2부", "설거지", "11:30", "12:30", locked=True, lockAt=None, asked=True, why="cant"),
    _duty_m(523, "2026-10-25", "2부", "배식", "11:30", "12:30", status="removed", byStaff=True, locked=True, lockAt=None),
    _duty_m(531, "2026-11-01", "1부", "설거지", "09:00", "10:00", off=True, dayOff=True, note="교회 행사"),
    _duty_m(541, "2026-11-08", "1부", "설거지", "09:00", "10:00", staffAdded=True),
]
# 지난 봉사(2026-10-07) — 올해 것과 지난 해 것 · 긴 당번 이름 · 일이 없는 자리(모양은 api dutyPast = SQL duty_past 와 같다)
#   contact = 그 당번의 문의처(「지난 봉사」 화면 맨 아래에 당번마다 한 번 — 번호가 있는 것 · 긴 것 · 없는 것)
_DUTY_ASK = {"식당 봉사": "가상담당 집사 010-0000-0000", "교회 대청소와 주차 안내 봉사": "시설관리부 가상담당 권사 02-000-0000 (평일 낮)"}


def _duty_p(date, board="식당 봉사", service="2부", task="설거지", start="11:30", end="12:30"):
    return dict(date=date, board=board, service=service, task=task, start=start, end=end, contact=_DUTY_ASK.get(board, ""))


_DUTY_PAST = dict(total=9, year=6, rows=[
    _duty_p("2026-10-04"), _duty_p("2026-09-27"), _duty_p("2026-09-20", service="3부", task="배식", start="13:00", end="14:00"), _duty_p("2026-09-13"), _duty_p("2026-08-30"),
    _duty_p("2026-06-07", board="교회 대청소와 주차 안내 봉사", service="주차", task="안내와 정리", start="08:00", end="12:00"),
    _duty_p("2025-12-28"), _duty_p("2025-11-22", board="김장 봉사", service="김장", task="", start="09:00", end="12:00"), _duty_p("2025-03-02")])
_DUTY_PAST_JS = "dutyState.past=dutyPastOf(" + json.dumps(_DUTY_PAST, ensure_ascii=False) + "); dutyState.today='2026-10-12'; "
_DUTY_BOARD = dict(id="b-1", title="식당 봉사", description="예배 뒤 식당에서 함께 설거지해요.\n앞치마는 식당에 있어요.", place="지하 1층 식당",
                   contact="가상담당 집사 010-0000-0000", status="open", maxAhead=None)
_DUTY_DAYS = [
    dict(date="2026-10-12", off=False, note="", locked=True, lockAt=None, slots=[
        _duty_s(1, "1부", "설거지", "09:00", "10:00", 2, ["가상둘", "가상셋"], why="started"),
        _duty_s(2, "2부", "설거지", "11:30", "12:30", 2, ["가상넷"])]),
    dict(date="2026-10-18", off=False, note="추수감사주일 — 평소보다 손이 더 필요해요", locked=False, lockAt="2026-10-17T10:00:00+00:00", slots=[
        _duty_s(11, "1부", "설거지", "09:00", "10:00", 2, ["가상둘", "화면점검"], why="mine", mine=_duty_mine(511)),
        _duty_s(12, "2부", "설거지", "11:30", "12:30", 2, ["가상다섯"]),
        _duty_s(13, "2부", "배식", "11:30", "12:30", 1, ["가상여섯"])]),
    dict(date="2026-10-25", off=False, note="", locked=True, lockAt=None, slots=[
        _duty_s(21, "1부", "설거지", "09:00", "10:00", 2, ["화면점검", "가상일곱"], why="mine", mine=_duty_mine(521)),
        _duty_s(22, "2부", "설거지", "11:30", "12:30", 2, ["화면점검"], why="mine", mine=_duty_mine(522, asked=True, why="cant")),
        _duty_s(23, "2부", "배식", "11:30", "12:30", 1, [], why="removed", mine=_duty_mine(523, status="removed", byStaff=True))]),
    dict(date="2026-11-01", off=True, note="교회 행사", locked=False, lockAt="2026-10-31T10:00:00+00:00", slots=[
        _duty_s(31, "1부", "설거지", "09:00", "10:00", 2, ["화면점검"], why="mine", mine=_duty_mine(531)),
        _duty_s(32, "2부", "설거지", "11:30", "12:30", 2, [], why="off")]),
    dict(date="2026-11-08", off=False, note="", locked=False, lockAt="2026-11-07T10:00:00+00:00", slots=[
        _duty_s(41, "1부", "설거지", "09:00", "10:00", 2, ["화면점검"], why="mine", mine=_duty_mine(541, staffAdded=True)),
        _duty_s(42, "2부", "설거지", "11:30", "12:30", 2, []),
        _duty_s(43, "3부", "설거지", "14:00", "15:00", 2, ["가상여덟"], why="closed"),
        _duty_s(44, "2부", "배식", "11:30", "12:30", 1, [], off=True, why="off")]),
]


def _duty_eve(d):   # 전날 저녁 7시(한국) — 잠기는 때
    return (datetime.date.fromisoformat(d) - datetime.timedelta(days=1)).isoformat() + "T10:00:00+00:00"


# 달력(날짜가 넷 이상) — 위 다섯 날 + 주일마다 2027-01-10 까지(해를 넘는 앞뒤 달 단추까지)
_DUTY_CAL_DAYS = _DUTY_DAYS + [
    dict(date=d, off=False, note="", locked=False, lockAt=_duty_eve(d), slots=[
        _duty_s(900 + i * 2, "1부", "설거지", "09:00", "10:00", 2, ["가상둘"] if i % 3 else ["가상둘", "가상셋"]),
        _duty_s(901 + i * 2, "2부", "설거지", "11:30", "12:30", 2, [])])
    for i, d in enumerate(["2026-11-15", "2026-11-22", "2026-11-29", "2026-12-06", "2026-12-13", "2026-12-20", "2026-12-27", "2027-01-03", "2027-01-10"])]


# 첫 화면에 뜨는 알림 창(오늘의 묵상·공지 — id daily-message)은 이 단계들만 따로 돌리면 사진을 가린다(전부 돌릴 때는 앞 단계가 닫는다) — 그 창만 지운다
#   js/duty.js 는 2026-10-12 부터 첫 실행에 안 실린다(필요할 때 받는다 — docs/notes/lazy-load.md) — 화면을 직접 그리기 전에 먼저 받는다(옛 판 --site 에는 loadLazyJs 가 없어 건너뛴다).
# 🤝 사역신청·🗂️ 사역 이력 확인도 2026-10-12 부터 필요할 때 받는다(js/ministry.js) — 화면을 직접 그리거나(40~43) 단추가 없어 renderMinistry 를 부르기(30) 전에 먼저 받는다.
#   옛 판 --site(LAZY_JS 에 ministry 가 없다 · app.js 에 화면이 있다)에서는 건너뛴다.
_MIN_LOAD = "if (typeof LAZY_JS === 'object' && LAZY_JS.ministry) await loadLazyJs('ministry'); "
# 📚 네비게이토(2026-10-13)도 필요할 때 받는다(js/navi.js) — 화면을 직접 그리는 단계(52~54)는 먼저 받고 카드를 받아 둔다(nvLoad).
#   옛 판 --site(LAZY_JS 에 navi 가 없다)에서는 받지 않고, 아래 단계의 typeof 가 그리기를 건너뛴다.
_NAVI_LOAD = "if (typeof LAZY_JS === 'object' && LAZY_JS.navi) { await loadLazyJs('navi'); await nvLoad(); } "
_NAVI_PICK = "var _nv=(typeof nvByChapter==='function')?nvByChapter(nvVerses,%s):[]; if(!_nv.length) throw new Error('NOBTN 네비게이토 카드(개발 DB 에 supabase/navi_verses.sql)'); "
_DUTY_CLEAR = ("if (typeof loadLazyJs === 'function') await loadLazyJs('duty'); "
               "var _dm=document.getElementById('daily-message'); if(_dm) _dm.remove(); ")
# 달력에서 날짜를 고른 뒤 그날 카드의 첫 단추가 🏠 단추 위로 보이는가 — 「달력을 맨 위로」만 하던 때 높이 640~740 화면에서 단추가 🏠 단추 밑에 깔렸다(2026-10-07).
#   다른 검사(가로 넘침·안전 영역)는 이것을 못 본다 — 깔리면 단계 실패로 남긴다(작은 화면 조건 app-se · web-320-xl 에서 걸린다).
_DUTY_SEEN = ("var f=document.querySelector('.home-fab'), b=document.querySelector('.duty-day button[data-act]'); if(!f||!b) throw new Error('NOBTN .duty-day button[data-act]');"
              " var ft=f.getBoundingClientRect().top, r=b.getBoundingClientRect();"
              " if(r.bottom>ft||r.top<0) throw new Error('지원 단추가 🏠 단추 밑(또는 화면 밖): 단추 '+Math.round(r.top)+'~'+Math.round(r.bottom)+' · 🏠 위끝 '+Math.round(ft));")


def _duty_board_js(days, sel=""):   # 당번 자세히를 지어낸 자료로 그린다 — sel = 달력에서 고른 날(빈 글이면 처음 규칙)
    return (_DUTY_CLEAR + _DUTY_PAST_JS + "dutyShell(loadUser()); dutyState.at='board'; dutyState.cur='b-1'; dutyState.first=''; dutyState.board=" + json.dumps(_DUTY_BOARD, ensure_ascii=False)
            + "; dutyState.days=" + json.dumps(days, ensure_ascii=False) + "; dutyState.me={why:''}; dutyState.calSel=" + json.dumps(sel)
            + "; dutyDrawBoard(loadUser(), '2026-10-12', {});")


def clk(sel):
    return ("var el=document.querySelector(%s); if(!el) throw new Error('NOBTN '+%s); el.click();"
            % (json.dumps(sel), json.dumps(sel)))


# ✍️ 릴레이 성경쓰기(2026-12) — 필요할 때 받는다(js/relay.js · LAZY_JS.relay). 화면 함수가 api.relay* 를 부르므로
#   지어낸 자료를 돌려주는 함수로 바꿔 끼운 뒤 화면 함수를 바로 부른다 — 개발 DB 의 표 · 문(relayOpen)과 상관없이 찍힌다.
#   이름 · 본문은 모두 지어낸 것(⚠️ 개역개정 본문을 저장소에 싣지 않는다 — 공개 저장소). 바꿔 끼운 api 는 그 조건(run)이 끝날 때까지 남는다(뒤 단계는 api.relay* 를 안 쓴다).
#   완주(r-0)는 「본 것」으로 표시해 둔다 — 안 하면 55 가 모임 카드 대신 완주 카드를 먼저 띄운다(끝난 지 14일 안 · 안 본 완주).
_RELAY_G = dict(
    id="g-1", name="사랑방 모임", code="K7MP-3QXA", owner=True, created_at="2026-12-01T01:00:00+00:00",
    run=dict(id="r-1", book="phil", title="빌립보서", short="빌", total=104, written=62, started_at="2026-12-01T01:00:00+00:00",
             chapters=[dict(ch=1, total=30, written=30), dict(ch=2, total=30, written=24), dict(ch=3, total=21, written=8), dict(ch=4, total=23, written=0)],
             baton=dict(name="가상하나", ch=3, vs=8, at="2026-12-02T03:00:00+00:00")),
    finished=[dict(run_id="r-0", book="jonah", title="요나", started_at="2026-11-20T01:00:00+00:00", finished_at="2026-11-28T09:00:00+00:00", total=48)],
    members=[dict(mid=1, name="화면점검", label="화면점검", count=20, today=True, me=True),
             dict(mid=2, name="가상하나", label="가상하나", count=30, today=True, me=False),
             dict(mid=3, name="가상둘", label="가상둘(화평)", count=12, today=False, me=False),
             dict(mid=4, name="가상둘", label="가상둘(중등부)", count=0, today=False, me=False)])
_RELAY_CLAIM = dict(ok=True, runId="r-1", until="2026-12-02T04:30:00+00:00", verses=[
    dict(idx=63, ch=3, vs=9, text="이것은 화면 점검을 위해 지어낸 첫째 글입니다. 띄어쓰기와 문장부호는 보지 않아요."),
    dict(idx=64, ch=3, vs=10, text="둘째 글도 지어낸 것이에요, 맞는 글자는 진하게 보여요!"),
    dict(idx=65, ch=3, vs=11, text="셋째 글까지 마치면 바통이 다음 분께 넘어가요.")])
_RELAY_LOAD = ("if (typeof LAZY_JS !== 'object' || !LAZY_JS.relay) throw new Error('NOBTN LAZY_JS.relay'); await loadLazyJs('relay'); "
               "var _dm=document.getElementById('daily-message'); if(_dm) _dm.remove(); "
               "var _G=" + json.dumps(_RELAY_G, ensure_ascii=False) + "; "
               "api.relayHome=function(){ return Promise.resolve({ok:true, groups:[JSON.parse(JSON.stringify(_G))]}); }; "
               "api.relayClaim=function(){ return Promise.resolve(" + json.dumps(_RELAY_CLAIM, ensure_ascii=False) + "); }; "
               "api.relayWrite=function(){ return Promise.resolve({ok:true, finished:false, written:63, total:104}); }; "
               "try{ localStorage.setItem('relay-seen:r-0','1'); }catch(e){} ")
# 따라 치기 — 첫 절을 앞부분만 치고 마지막 글자를 틀리게(맞음 · 틀림 · 남음 세 색이 한 장에 보이게)
_RELAY_TYPE = ("var t=document.querySelector('.rl-input'); if(!t) throw new Error('NOBTN .rl-input'); "
               "t.value=" + json.dumps("이것은 화면 점검을 위해 지어난", ensure_ascii=False) + "; t.dispatchEvent(new Event('input'));")


# 📿 나의 기도제목 2027(2026-12-21 · 12-22 고침) — 필요할 때 받는다(js/pray-topics.js · LAZY_JS.prayTopics). 화면 함수가 api.ptList 를 부르므로
#   지어낸 자료를 돌려주는 함수로 바꿔 끼운 뒤 화면 함수를 바로 부른다 — 개발 DB 의 표 · 문(prayerTopicsOpen)과 상관없이 찍힌다. 이름 · 글은 모두 지어낸 것.
#   바꿔 끼운 api 는 그 조건(run)이 끝날 때까지 남는다(뒤 단계는 api.pt* 를 안 쓴다). 쓰기 액션(ptSave · ptDay · ptDelete · ptPrayer)은 바꿔 끼우지 않는다 —
#   이 단계는 저장 · 기도문 만들기 단추를 누르지 않는다(AI 도 안 부른다).
#   오늘 = 2027-01-06(수) → 한 주는 주일 01-03 ~ 토요일 01-09 · 앞 네 칸(주일 · 월 · 화 · 수)만 지난 날이고 목 · 금 · 토는 아직 안 온 날(흐리게).
_PT_DATA = dict(ok=True, today="2027-01-06", limits=dict(active=20, total=300), topics=[
    dict(id="t1", title="우리 가정에 평안을 주세요", note="아이들이 건강하게 자라고, 부부가 서로 더 많이 웃게 해 주세요.", category="family", status="praying",
         createdAt="2026-12-28", answeredAt=None, answerNote=""),
    dict(id="t2", title="아주 길고 긴 기도제목 한 줄 — 줄이 넘쳐도 화면이 옆으로 밀리지 않는지 살펴보려고 일부러 길게 적은 지어낸 제목입니다.\n둘째 줄에는 다른 내용을 적어 봅니다.\n셋째 줄까지 적을 수 있어요.",
         note="", category="work", status="praying", createdAt="2027-01-02", answeredAt=None, answerNote=""),
    dict(id="t3", title="교회 청년부 수련회가 은혜롭게 마쳐지게 해 주세요", note="", category="church", status="praying",
         createdAt="2026-12-20", answeredAt=None, answerNote=""),
    dict(id="t4", title="믿지 않는 친구가 마음을 열게 해 주세요", note="", category="friend", status="praying",
         createdAt="2026-12-15", answeredAt=None, answerNote=""),
    dict(id="t5", title="말씀을 꾸준히 암송하게 해 주세요", note="", category="me", status="praying",
         createdAt="2026-12-10", answeredAt=None, answerNote=""),
    dict(id="t6", title="새 직장을 허락해 주세요", note="", category="work", status="answered",
         createdAt="2026-11-30", answeredAt="2027-01-04", answerNote="면접에 합격했어요. 감사합니다!"),
    dict(id="t7", title="가족 여행을 안전하게 다녀오게 해 주세요", note="", category="etc", status="answered",
         createdAt="2026-12-01", answeredAt="2026-12-27", answerNote=""),
], daily=dict(total=12, week=[True, True, False, True, False, False, False], todayDone=True, todayNote="감사 기도를 드렸어요"),
   prayer=dict(has=True, madeAt="2027-01-05", fresh=False, left=2, max=3, canMake=True, reason="",
               body="사랑의 하나님 아버지,\n\n새해에도 우리 가정에 평안을 주시고 일터에서 맡은 일을 성실히 감당하게 해 주세요. 교회와 믿지 않는 친구를 위해서도 기도합니다.\n\n지난날 응답해 주신 은혜에 감사드리며 예수님의 이름으로 기도드립니다. 아멘."))
_PT_LOAD = ("if (typeof LAZY_JS !== 'object' || !LAZY_JS.prayTopics) throw new Error('NOBTN LAZY_JS.prayTopics'); await loadLazyJs('prayTopics'); "
            "var _dm=document.getElementById('daily-message'); if(_dm) _dm.remove(); "
            "api.ptList=function(){ return Promise.resolve(" + json.dumps(_PT_DATA, ensure_ascii=False) + "); }; ")
# 새 기도제목 팝업 — 3줄 제목을 채운 모습(입력 칸은 3줄 높이 · 글자 수 안내)
_PT_TYPE = ("var t=document.getElementById('pt-m-title'); if(!t) throw new Error('NOBTN #pt-m-title'); "
            "t.value=" + json.dumps("첫째 줄 기도제목입니다\n둘째 줄에는 이어서 적어요\n셋째 줄까지 적을 수 있어요", ensure_ascii=False) + "; t.dispatchEvent(new Event('input'));")
# 기도 중 첫 카드의 「고치기」 — 팝업(고치기)을 연다
_PT_EDIT = clk('.pt-card:not(.done) [data-act="edit"]')


# 💬 카톡으로 묵상 받기(2026-12-24) — 문을 이 브라우저에서만 열고(kakaoMemoOpen:v1 = on) 연결 상태를 지어낸 값(on · off · broken)으로 바꿔 끼운다.
#   api.kmStatus · kmStart · kmOff 를 가짜로 — 개발 api 도 카카오도 부르지 않는다(kmStart 는 늘 실패 → 카카오 주소로 넘어가지 않는다).
#   상태 칸 km-state:: 에도 같은 값을 미리 넣어 첫 그림부터 그 상태로 · 앞 단계가 남긴 창(daily-message · app-modal)과 격자 고정(home-grid:v1)은 걷는다.
#   user_id 는 개발 DB 로그인(「화면점검」)이 만든다 — 없으면 지어내지 않고 단계 실패(NOBTN)로 남긴다.
_KM_LOAD = ("if (typeof LAZY_JS !== 'object' || !LAZY_JS.kakaoMemo) throw new Error('NOBTN LAZY_JS.kakaoMemo'); await loadLazyJs('kakaoMemo'); "
            "var _u=loadUser(); if(!_u || !_u.user_id) throw new Error('NOBTN user_id(개발 DB 로그인 — 화면점검 회원)'); "
            "['daily-message','app-modal'].forEach(function(id){ var m=document.getElementById(id); if(m) m.remove(); }); "
            "localStorage.setItem('kakaoMemoOpen:v1','on'); localStorage.removeItem('km-nudge-snooze'); localStorage.removeItem('home-grid:v1'); "
            "api.kmStatus=function(){ return Promise.resolve({ok:true, link:'%(link)s'}); }; "
            "api.kmStart=function(){ return Promise.reject(new Error('retry')); }; "
            "api.kmOff=function(){ return Promise.resolve({ok:true}); }; "
            "localStorage.setItem('km-state::'+_u.user_id,'%(link)s'); ")
# 오늘의 묵상 창 — 지어낸 묵상 한 편(설교 칸이 있어야 보내기 줄 · 카톡 자리가 그려진다)
#   12-24 친구 「우선 첫화면에는 숨겨주시고 설정화면에만」 — 묵상 창 단추 · 첫 화면 띠는 app.js KM_ENTRY_MED · KM_ENTRY_HOME = false 로 숨김(T22c).
#   상수를 따라 본다: true 면 단추 · 띠가 있어야 하고(예전 그대로) false 면 없어야 한다(묵상 창은 보내기 줄 언저리 · 첫 화면은 맨 위를 찍는다).
_KM_MED = ("showMeditationModal([{heading:'화면 점검 묵상', message:'지어낸 묵상 글이에요. 화면 점검에만 씁니다.', question:'오늘 하루 무엇에 감사할까요?'}], 0, "
           "{no:1, refShort:'요 3:16', refFull:'요한복음 3장 16절'}, {title:'화면 점검 설교', preacher:'', date:''}, false, false, {}); "
           "await new Promise(function(r){ setTimeout(r, 500); }); "
           "var s=document.querySelector('#km-med-slot #med-km'); "
           "if((typeof KM_ENTRY_MED==='undefined')||KM_ENTRY_MED){ if(!s) throw new Error('NOBTN #km-med-slot #med-km'); s.scrollIntoView({block:'center'}); } "
           "else { if(document.querySelector('#km-med-slot *')) throw new Error('KM_ENTRY_MED=false 인데 #km-med-slot 에 무엇이 그려졌다'); "
           "var m=document.getElementById('med-share'); if(m) m.scrollIntoView({block:'center'}); }")
# 첫 화면을 격자(1) · 한 줄(0)로 고정해 다시 그린다 — 띠가 그려졌는지(숨김 상수면 안 그려졌는지)만 보고(자리는 사진으로 판단) 맨 위에서 찍는다
_KM_HOME = ("localStorage.setItem('home-grid:v1','%(grid)s'); renderSummary(); window.scrollTo(0,0); "
            "var _n=document.querySelector('#km-nudge .km-nudge'), _e=document.getElementById('km-nudge'); "
            "if((typeof KM_ENTRY_HOME==='undefined')||KM_ENTRY_HOME){ if(!_n) throw new Error('NOBTN #km-nudge .km-nudge'); } "
            "else if(_n || (_e && !_e.hidden)) throw new Error('KM_ENTRY_HOME=false 인데 #km-nudge 가 보인다');")


# (이름, [동작 JS…]) — 각 단계는 첫 화면에서 새로 시작한다(HOME). "NOHOME" 이면 바로 앞 화면에 이어 간다.
STEPS = [
    ("01-summary", []),
    ("02-more", [clk("#more-toggle")]),
    ("03-weekly-test", [clk("#weekly-start")]),
    ("04-test-stage1", ["renderTestScreen(verses[0],1)"]),
    ("05-test-stage3", ["renderTestScreen(verses[0],3)"]),
    ("06-test-stage3-card", ["localStorage.setItem('input-card-mode','1'); renderTestScreen(verses[0],3); localStorage.setItem('input-card-mode','0');"]),
    ("07-verse-list", [clk("#go-list")]),
    ("08-challenge", [clk("#go-challenge")]),
    ("09-board", [clk("#open-board")]),
    ("10-prayer", [clk("#open-prayer")]),
    ("11-prayer-full", [clk("#open-prayer"), clk("#pr-big")]),
    ("12-prayer-full-rot", ["NOHOME", clk(".pr-f-rot")]),
    ("13-prayer-group", ["try{prayFullClose()}catch(e){}; try{ if(prayRot){ prayRot=false; } }catch(e){}", clk("#open-prayer"), clk(".pr-acc-item .pr-item"), clk("#pr-tolist")]),
    ("14-pilsa", [clk("#open-pilsa")]),
    ("15-meditation", [clk("#open-meditation")]),
    ("16-sermon-chat", [clk("#open-sermon-chat")]),
    ("17-album", [clk("#open-album")]),
    ("18-ranking", [clk("#open-ranking")]),
    ("19-my-record", [clk("#open-ranking"), clk("[data-m='mine']")]),
    ("20-manual", [clk("#open-help-summary")]),
    ("21-settings", [clk("#open-settings")]),
    ("22-privacy-info", [clk("#open-settings"), clk("#privacy-info")]),
    ("23-manage-menu", [clk("#open-settings"), clk("#open-manage")]),
    ("24-psalm-home", [clk("#open-psalm")]),
    ("25-psalm-stage0", [clk("#open-psalm"), clk(".ps-hn-btn.go")]),
    ("26-psalm-blank1", ["NOHOME", "renderPsalmBlank(psalmToday(),1)"]),
    ("27-psalm-blank3", ["NOHOME", "renderPsalmBlank(psalmToday(),3)"]),
    ("28-psalm-done", ["NOHOME", "renderPsalmDone(psalmToday(),false)"]),
    ("29-events", ["var b=document.querySelector('#open-event-list'); if(b) b.click(); else renderEventList(null);"]),
    ("30-ministry", [_MIN_LOAD + "var b=document.querySelector('#open-ministry'); if(b) b.click(); else renderMinistry();"]),
    ("31-passages", [clk("#open-passages")]),
    ("32-entry", ["renderEntryScreen()"]),
    ("33-intro", ["renderIntro(function(){})"]),
    ("34-login-help", ["renderLoginHelp(renderEntryScreen)"]),
    ("35-install-guide", ["renderInstallGuide()"]),
    ("36-blessing", ["renderBlessing(function(){})"]),
    ("37-review-typing", ["renderReview([verses[0]],0)"]),
    ("38-review-card", ["localStorage.setItem('input-card-mode','1'); renderReview([verses[0]],0); localStorage.setItem('input-card-mode','0');"]),
    # 오늘의 찬양(팝업) — 진입점이 묵상 창 맨 아래 단추뿐이라(서버 daily_song 이 있어야 뜬다)
    # openSongModal을 직접 불러야 DB 없이도 찍힌다. 2026-09-23 저녁 팝업으로 바뀌며 NOHOME을
    # 뗐다 — 뒤 화면(첫 화면) 위에 뜨는 모습이 실제와 같고, 「닫기」가 그 화면을 안 갈아끼우는지도
    # 사진으로 보인다.
    # ⚠️ HOME이 renderSummary()를 부르면 그 자리에서 「오늘의 묵상」 자동 팝업(하루 1회,
    #    서버 dailyMessage 조회 뒤)이 비동기로 뜰 수 있다 — 우리 모달과 같은 .cheer-overlay라
    #    먼저 뜨면 openSongModal의 자체 재시도 루프(다른 .cheer-overlay가 있으면 300ms 뒤 재시도)
    #    가 영영 못 이긴다(그 자동 팝업은 아무도 안 닫는다). 그래서 부르기 직전, 같은 동작
    #    안에서 떠 있는 .cheer-overlay를 지운다(그 사이 다른 코드가 끼어들 틈이 없다).
    ("39-song", ["document.querySelectorAll('.cheer-overlay').forEach(function(el){el.remove()}); "
                 "openSongModal({id:'y4I3e18fkI4',song:'변함없는 은혜',choir:'임마누엘찬양대',svc_date:'2026-03-22',duration:'3:40',thumbnail:''})"]),
    # 사역 이력 확인(2026-10-01) — 문(시험 참여자·기간)이 닫힌 개발 계정이라 단추 대신 화면을 직접 그린다.
    #   기록 있음 · 찾지 못함 · 정정 창. 자료는 지어낸 것(서버를 부르지 않는다 — mhLoaded=true 로 막는다).
    #   모양은 api mhRowOut·mhReqOut 과 같다 — 줄에 직분(position) 없음 · 빠진 사역은 두 칸(committee_text 부서 + team_text 팀 · 2026-10-02)
    ("40-ministry-history", [_MIN_LOAD + "mhLoaded=true; mhData={ok:true,who:{type:'교구',gu:'믿음',mok:'99',name:'화면점검'},found:true,"
                             "rows:[{id:1,year:2026,committee:'교육위원회',team:'유년부',role_title:'교사'},"
                             "{id:2,year:2026,committee:'찬양위원회',team:'시온성가대',role_title:''},"
                             "{id:3,year:2025,committee:'봉사위원회',team:'주차팀',role_title:''}],"
                             "requests:[{id:9,history_id:2,kind:'wrong_team',detail:'그해에는 호산나찬양대였어요',year:null,committee_text:null,team_text:'',status:'확인 중',answer:'',created_at:''},"
                             "{id:8,history_id:null,kind:'missing',detail:'',year:2023,committee_text:'찬양위원회',team_text:'호산나찬양대',status:'반영 안 함',answer:'2023 명단 원본에 없어 부서에 여쭤보고 있어요',created_at:''}]}; "
                             "renderMinistryHistory();"]),
    ("41-ministry-history-none", [_MIN_LOAD + "mhLoaded=true; mhData={ok:true,who:{type:'교구',gu:'믿음',mok:'99',name:'화면점검'},found:false,rows:[],requests:[]}; "
                                  "renderMinistryHistory();"]),
    ("42-ministry-history-ask", [_MIN_LOAD + "mhLoaded=true; mhData={ok:true,who:{type:'교구',gu:'믿음',mok:'99',name:'화면점검'},found:true,"
                                 "rows:[{id:1,year:2026,committee:'교육위원회',team:'유년부',role_title:'교사'}],requests:[]}; "
                                 "renderMinistryHistory(); mhAsk(loadUser(), mhData.rows[0], 'line');"]),
    # 빠진 사역(2026-10-02 두 칸) — 연도를 안 채운 채 신청을 눌러 .mh-err 가 뜨는 모습을 본다
    #   (스크롤 아래로 밀려 안 보이던 자리를 scrollIntoView 로 끌어온 수정과 맞춘 화면)
    ("43-ministry-history-missing", [_MIN_LOAD + "mhLoaded=true; mhData={ok:true,who:{type:'교구',gu:'믿음',mok:'99',name:'화면점검'},found:true,"
                                 "rows:[{id:1,year:2026,committee:'교육위원회',team:'유년부',role_title:'교사'}],requests:[]}; "
                                 "renderMinistryHistory(); mhAsk(loadUser(), null, 'missing');",
                                 clk("[data-ok]")]),
    # 🙋 봉사 당번(2026-10-06) — 문(dutyOpen·시험 참여자)이 닫힌 개발 계정이라 단추 대신 화면을 직접 그린다
    #   (서버를 부르지 않는다 — 자료는 지어낸 것 · 모양은 api dutyList·dutyBoard = SQL duty_list_view·duty_board_view 와 같다).
    #   내 줄의 여섯 모습(지원함 · 확정 · 당번표에 표시(못 가게 됐어요) · 담당자가 뺌 · 쉬는 날 · 담당자가 넣음)과 자리의 모습(빈 자리 · 다 참 · 쉼 · 담당자가 넣는 자리)이 한 화면에.
    #   지난 봉사(2026-10-07): 목록에는 「내 당번」 아래의 묶음(가까운 세 줄 · 「모두 보기」) · 당번표에는 달력 위의 한 줄 · 50 은 「지난 봉사」 화면(해마다 묶은 목록).
    ("44-duty-list", [_DUTY_CLEAR + _DUTY_PAST_JS + "dutyShell(loadUser()); dutyState.at='list'; dutyState.boards=" + json.dumps(_DUTY_BOARDS, ensure_ascii=False)
                      + "; dutyState.mine=" + json.dumps(_DUTY_MINE, ensure_ascii=False) + "; dutyState.me={why:''}; dutyDrawList('취소했어요.');"]),
    #   날짜가 셋 이하면 날짜 카드를 모두(한두 번짜리 모집의 모습) · 넷 이상이면 달력 + 고른 날 하나(2026-10-06 — 칸에 채워진 인원/필요 인원):
    #   처음 고른 날 · 쉬는 날 · 담당자가 넣어 준 날 · 진짜 단추로 다음 달 둘(해를 넘김)과 날짜 하나 — 고른 뒤 그날의 첫 단추가 🏠 단추 위로 보이는지도 본다(_DUTY_SEEN).
    ("45-duty-board", [_duty_board_js(_DUTY_DAYS[:3])]),
    ("46-duty-cal", [_duty_board_js(_DUTY_CAL_DAYS)]),
    ("47-duty-cal-off", [_duty_board_js(_DUTY_CAL_DAYS, "2026-11-01")]),
    ("48-duty-cal-staff", [_duty_board_js(_DUTY_CAL_DAYS, "2026-11-08")]),
    ("49-duty-cal-newyear", [_duty_board_js(_DUTY_CAL_DAYS, "2026-11-08"), clk('.duty-cal-nav[data-cal="next"]'), clk('.duty-cal-nav[data-cal="next"]'),
                             clk('.duty-cal-c[data-date="2027-01-10"]'), _DUTY_SEEN]),
    ("50-duty-past", [_DUTY_CLEAR + "dutyShell(loadUser()); dutyState.at='past'; dutyDrawPast(dutyPastBodyHtml(" + json.dumps(_DUTY_PAST, ensure_ascii=False) + ", '2026-10-12'));"]),
    # 📚 네비게이토(2026-10-13) — 첫 화면 단추 → 묶음 목록 · A 묶음(주제 칸·카드·이 묶음 듣기) · 1단계(빈칸 넷) · 3단계(가장 긴 축 C-12 시 119:9, 11)
    ("51-navi-home", [clk("#open-navi")]),
    ("52-navi-chapter", [_NAVI_LOAD + "if (typeof renderNaviChapter === 'function') renderNaviChapter('A');"]),
    ("53-navi-stage1", [_NAVI_LOAD + (_NAVI_PICK % "'A'") + "renderNaviTest(_nv[1], 1);"]),
    ("54-navi-stage3", [_NAVI_LOAD + (_NAVI_PICK % "'C'") + "renderNaviTest(_nv[_nv.length-1], 3);"]),
    # ✍️ 릴레이 성경쓰기(2026-12) — 첫 화면(모임 카드) · 모임 자세히(장 지도 · 들어온 차례) · 따라 치기(맞음 · 틀림 · 남음) · 완주 카드
    ("55-relay-home", [_RELAY_LOAD + "renderRelayHome();"]),
    ("56-relay-group", [_RELAY_LOAD + "renderRelayGroup('g-1');"]),
    ("57-relay-write", [_RELAY_LOAD + "renderRelayWrite('g-1');", _RELAY_TYPE]),
    ("58-relay-done", [_RELAY_LOAD + "renderRelayDone(_G, _G.finished[0]);"]),
    # 📿 나의 기도제목 2027(2026-12-21 · 12-22 고침) — 목록(기도한 날 · 이번 주 주일~토요일 · 기도문 단추 · 분류 칩 · 카드 · 응답받은 기도) ·
    #   기도문을 펼친 모습 · 팝업 넷(새 기도제목 3줄 · 고치기(메모가 있어 자세히 쓰기가 펴짐) · 응답 + 감사 메모 · 지움 경고)
    ("59-pray-topics", [_PT_LOAD + "renderPtHome();"]),
    ("60-pray-topics-prayer", [_PT_LOAD + "renderPtHome();"]),
    ("61-pray-topics-add", [_PT_LOAD + "renderPtHome();", clk('[data-act="add-open"]'), _PT_TYPE]),
    ("62-pray-topics-edit", [_PT_LOAD + "renderPtHome();", _PT_EDIT]),   # 첫 카드는 메모가 있어 「자세히 쓰기」가 이미 펴져 있다
    ("63-pray-topics-answered", [_PT_LOAD + "renderPtHome();", _PT_EDIT, clk('[data-act="m-status"][data-status="answered"]')]),
    ("64-pray-topics-delete", [_PT_LOAD + "renderPtHome();", _PT_EDIT, clk('[data-act="m-status"][data-status="delete"]')]),
    ("65-pray-topics-image", [_PT_LOAD + "renderPtHome();", clk('[data-act="prayer-image"]')]),   # 기도문을 그림에 넣어 보내는 판(배경 고르기)
    ("66-pray-topics-prayer-edit", [_PT_LOAD + "renderPtHome();", clk('[data-act="prayer-edit"]')]),   # 기도문 고치기(글 칸 + 저장 · 취소)
    ("67-pray-topics-image-long", [_PT_LOAD + "renderPtHome();", "withLazyJs('prayShare', function(){ openPtPrayerShare('사랑의 하나님 아버지, 새해에도 우리 가정에 평안을 주시고 건강하게 지켜 주세요. 일터에서 맡은 일을 성실히 감당하게 하시고 동료들과 좋은 관계를 맺게 해 주세요. 교회가 말씀과 기도로 든든히 서 가게 하시고 담임목사님과 사역자들에게 지혜와 건강을 주세요. 믿지 않는 친구에게 복음이 전해지게 하시고 힘든 시간을 보내는 이웃에게 위로를 주세요. 캄보디아의 선교사님 가정을 지켜 주시고 선교센터 건축에 필요한 재정을 채워 주세요. 지난날 응답해 주신 은혜에 감사드리며 오늘도 말씀 안에서 주님과 동행하게 해 주세요. 조급함 대신 감사와 평안으로 하루를 살게 하시고 시험과 중요한 결정 앞에서 지혜를 주세요. 나라와 사회를 위해 기도합니다. 정의와 평화를 주시고 어려운 이웃을 기억하게 해 주세요. 예수님의 이름으로 기도드립니다. 아멘.'); });"]),   # 아주 긴 기도문 — 글씨 크기
    # 💬 카톡으로 묵상 받기(2026-12-24) — 설정 칸(끊김: 「다시 연결」 · 「끄기」 둘) · 묵상 창 단추 · 첫 화면 띠(격자 · 한 줄) · 연결 판 · 끄기 확인 판
    #   묵상 창 단추 · 첫 화면 띠는 12-24 숨김(KM_ENTRY_MED · KM_ENTRY_HOME = false) — 61 · 62 · 62b 는 「안 보이는지」를 본다(상수를 true 로 되살리면 예전처럼 「보이는지」)
    ("60-km-settings", [_KM_LOAD % {"link": "broken"}, clk("#open-settings"),
                        "var b=document.getElementById('km-setting'); if(!b) throw new Error('NOBTN #km-setting'); b.scrollIntoView({block:'center'});"]),
    ("61-km-med", [_KM_LOAD % {"link": "off"}, _KM_MED]),
    ("62-km-nudge", [_KM_LOAD % {"link": "off"}, _KM_HOME % {"grid": "1"}]),        # 1월 1일부터의 격자 첫 화면 — 띠 자리 결정용
    ("62b-km-nudge-list", [_KM_LOAD % {"link": "off"}, _KM_HOME % {"grid": "0"}]),  # 지금의 한 줄 첫 화면
    ("63-km-panel", [_KM_LOAD % {"link": "off"},
                     "kmOpen('settings'); await new Promise(function(r){ setTimeout(r, 400); }); if(!document.querySelector('#app-modal .km-panel')) throw new Error('NOBTN #app-modal .km-panel');"]),
    ("64-km-off", [_KM_LOAD % {"link": "on"}, clk("#open-settings"),
                   "var b=document.getElementById('km-set-off'); if(!b) throw new Error('NOBTN #km-set-off'); b.scrollIntoView({block:'center'}); b.click(); "
                   "await new Promise(function(r){ setTimeout(r, 400); }); if(!document.getElementById('app-modal')) throw new Error('NOBTN #app-modal(끄기 확인)');"]),
    ("P4-kakao-cb", ["GOTO kakao/?code=sweep&state=sweep"]),   # 콜백 — 개발 api kmFinish 한 번(카카오 키가 없으면 no-key · 있으면 bad-state · 카카오 · DB 안 감)
    ("P5-kakao-cb-reload", ["GOTO kakao/"]),                   # 새로고침 꼴 — 주소에 code 가 없으면 보내지 않고 남겨 둔 결과만 다시
    ("P1-privacy-page", ["GOTO privacy/"]),
    ("P2-quiz-page", ["GOTO quiz/"]),
    ("P3-guide-page", ["GOTO guide/"]),
]

CHECK_JS = r"""
(p) => {
  const T = p.T, B = p.B, mode = p.mode, H = innerHeight, W = innerWidth;
  const de = document.documentElement;
  const root = document.getElementById('app') || document.body;
  const txt = (root.innerText || '');
  const o = {};
  o.scrollY = Math.round(scrollY);
  // 위치 지문 — 고치기 전후로 앱·사파리 배치가 1px 도 안 움직였는지 대조한다
  o.fp = Array.from(document.querySelectorAll('#app *, .test-ref-sticky, .bar button')).filter(e => {
      const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== 'hidden';
    }).slice(0, 60).map(e => { const r = e.getBoundingClientRect(); return Math.round(r.top) + ',' + Math.round(r.left) + ',' + Math.round(r.height); }).join('|');
  o.appSafeTop = getComputedStyle(de).getPropertyValue('--app-safe-top').trim();
  o.textLen = txt.trim().length;
  o.weird = Array.from(new Set(txt.match(/\bundefined\b|\bNaN\b|\[object Object\]|\bnull\b|\bInvalid Date\b/g) || [])).slice(0, 5);
  o.errText = (txt.match(/[^\n]*(불러오지 못|오류가 |실패했|문제가 생)[^\n]*/g) || []).slice(0, 3).map(s => s.trim().slice(0, 80));
  const desc = (el, y) => {
    let s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    else if (typeof el.className === 'string' && el.className.trim()) s += '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.');
    const t = (el.innerText || el.getAttribute('aria-label') || el.getAttribute('alt') || '').trim().replace(/\s+/g, ' ').slice(0, 24);
    return s + (t ? ' 「' + t + '」' : '') + (y !== undefined ? ' @' + Math.round(y) : '');
  };
  const visible = el => {
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  };
  // 가로 넘침 — 문서 자체가 옆으로 밀리는가(성도님이 보는 증상)
  o.hScroll = de.scrollWidth > W + 1 ? de.scrollWidth : 0;
  if (o.hScroll) {
    const offs = [];
    document.querySelectorAll('body *').forEach(el => {
      if (offs.length >= 5 || !visible(el)) return;
      const r = el.getBoundingClientRect();
      if (r.right <= W + 1) return;
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        const ox = getComputedStyle(a).overflowX;
        if (ox !== 'visible') return;
      }
      offs.push(desc(el) + ' right=' + Math.round(r.right));
    });
    o.hOffenders = offs;
  }
  o.brokenImgs = Array.from(document.images).filter(i => i.complete && i.naturalWidth === 0 && i.getBoundingClientRect().width > 0)
                   .map(i => (i.getAttribute('src') || '').split('?')[0]).slice(0, 5);
  if (T || B) {
    const scrollable = de.scrollHeight > H + 1;
    o.scrollable = scrollable;
    const fixedLike = el => {
      for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
        const pos = getComputedStyle(e).position;
        if (pos === 'fixed') return 'fixed';
        if (pos === 'sticky') return 'sticky';
      }
      return '';
    };
    const isInter = el => /^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(el.tagName) || el.getAttribute('role') === 'button';
    const cands = Array.from(document.querySelectorAll('body *')).filter(el => {
      if (el.closest('#dev-env-mark')) return false;
      const hasText = Array.from(el.childNodes).some(n => n.nodeType === 3 && n.textContent.trim());
      const media = /^(IMG|SVG|CANVAS|VIDEO)$/i.test(el.tagName);
      return (isInter(el) || hasText || media) && visible(el);
    });
    const top = [], bot = [];
    const clipRect = el => {
      const r0 = el.getBoundingClientRect();
      let t = r0.top, b = r0.bottom;
      for (let a = el.parentElement; a && a !== document.body && a !== de; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (cs.overflow !== 'visible' || cs.overflowY !== 'visible') {
          const ar = a.getBoundingClientRect();
          t = Math.max(t, ar.top); b = Math.min(b, ar.bottom);
        }
      }
      return { top: t, bottom: b };
    };
    cands.forEach(el => {
      const r = clipRect(el);
      if (r.bottom - r.top < 1) return;
      if (r.bottom <= 0 || r.top >= H) return;
      const fx = fixedLike(el);
      let sTop = r.top, sBot = r.bottom;
      // 앱: 화면보다 긴 페이지만 UIKit 이 위 여백(T)을 준다 — fixed/sticky 는 물리 화면 기준
      if (mode === 'app' && !fx && scrollable) { sTop += T; sBot += T; }
      // 앱이 스스로 내려 둔 화면(도전의 단추 줄 건너뛰기 등)은 흐름 속 요소가 위로 밀려난 게 정상이다
      if (!fx && scrollY > 0) return;
      if (sTop < T - 0.5 && sBot > 0.5) top.push(desc(el, sTop) + (fx ? ' [' + fx + ']' : ''));
      if (B && isInter(el) && sBot > H - B + 0.5 && sTop < H) {
        // 앱에서 긴 페이지는 아래 여백(B)도 받아 끌어올릴 수 있다 · fixed 는 못 끌어올린다
        if (fx === 'fixed' || !scrollable || (mode === 'pwa' && (de.scrollHeight - (r.bottom + scrollY)) < B))
          bot.push(desc(el, sBot) + (fx ? ' [' + fx + ']' : ''));
      }
    });
    // 스크롤한 뒤 붙박이(sticky) 머리가 상태바 밑으로 들어가는가
    const sticky = [];
    if (scrollable) {
      window.scrollTo(0, Math.min(400, de.scrollHeight - H));
      cands.forEach(el => {
        if (fixedLike(el) !== 'sticky') return;
        const r = clipRect(el);
        if (r.bottom > 0.5 && r.top < T - 0.5 && r.top > -r.height) sticky.push(desc(el, r.top));
      });
      window.scrollTo(0, 0);
    }
    o.safeTop = top.slice(0, 6); o.safeTopN = top.length;
    o.safeBot = bot.slice(0, 6); o.safeBotN = bot.length;
    o.stickyTop = sticky.slice(0, 4);
  }
  return o;
}
"""


SEED_JS = ("(function(){var x=12345;Math.random=function(){x=(x*1103515245+12345)%2147483648;return x/2147483648;};})();"
           if ARGS.seed else "")


def init_script(run):
    ls = {
        "memorize-user": json.dumps(USER, ensure_ascii=False),
        "privacy-consent": "1",
        "memorize-intro-seen": "1",
        BLESS: "1",
        "promo-newfeat": json.dumps({"dismissed": True}),
        "sc-promo-seen-v1": "1",
        "theme": "dark" if run["dark"] else "light",
    }
    js = "try{var s=%s; for(var k in s){ if(localStorage.getItem(k)===null || k==='theme') localStorage.setItem(k,s[k]); }" % json.dumps(ls, ensure_ascii=False)
    js += ("localStorage.setItem('fontscale',%s);" % json.dumps(run["fs"])) if run["fs"] else "localStorage.removeItem('fontscale');"
    js += "}catch(e){}"
    js += SEED_JS
    if run["mode"] == "app":
        # 앱 껍데기가 하는 일 두 가지를 흉내 낸다 — Capacitor 표식, --app-safe-top:0
        js += "window.Capacitor={isNativePlatform:function(){return true}};"
        js += ("(function f(){ if(document.documentElement) document.documentElement.style.setProperty('--app-safe-top','0px');"
               " else setTimeout(f,0); })();"
               "document.addEventListener('DOMContentLoaded',function(){document.documentElement.style.setProperty('--app-safe-top','0px')});")
    return js


def main():
    os.makedirs(OUT, exist_ok=True)
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"], cwd=ROOT,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1.2)
    results = []
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel="chrome", headless=True)
            for run in RUNS:
                if ONLY_RUNS and run["name"] not in ONLY_RUNS:
                    continue
                t0 = time.time()
                ctx = browser.new_context(viewport={"width": run["w"], "height": run["h"]},
                                          device_scale_factor=run["dpr"], is_mobile=True, has_touch=True,
                                          locale="ko-KR", service_workers="block")
                ctx.add_init_script(init_script(run))
                page = ctx.new_page()
                if run["safe"]:
                    cdp = ctx.new_cdp_session(page)
                    cdp.send("Emulation.setSafeAreaInsetsOverride",
                             {"insets": {"top": run["safe"][0], "bottom": run["safe"][1]}})
                cur = []
                page.on("pageerror", lambda e: cur.append(("pageerror", str(e)[:200])))
                page.on("console", lambda m: cur.append(("console", m.text[:200])) if m.type == "error" else None)
                page.on("requestfailed", lambda r: cur.append(("reqfail", r.url[:120] + " " + str(r.failure)[:60])))
                page.on("response", lambda r: cur.append(("http" + str(r.status), r.url[:140])) if r.status >= 400 else None)
                page.on("dialog", lambda d: (cur.append(("dialog", d.message[:120])), d.dismiss()))
                page.goto(BASE, wait_until="networkidle")
                page.wait_for_timeout(1500)
                boot = list(cur)
                shotdir = os.path.join(OUT, run["name"])
                if run["shots"]:
                    os.makedirs(shotdir, exist_ok=True)
                for name, acts in STEPS:
                    if ONLY_STEPS and name not in ONLY_STEPS:
                        continue
                    cur.clear()
                    rec = {"run": run["name"], "step": name}
                    try:
                        acts = list(acts)
                        if acts and acts[0].startswith("GOTO "):
                            page.goto(BASE + acts[0][5:], wait_until="networkidle")
                        else:
                            if page.url.rstrip("/") != BASE.rstrip("/"):
                                page.goto(BASE, wait_until="networkidle")
                                page.wait_for_timeout(1200)
                            if acts and acts[0] == "NOHOME":
                                acts = acts[1:]
                            else:
                                page.evaluate("() => {" + HOME + "}")
                                page.wait_for_timeout(350)
                            for a in acts:
                                page.evaluate("async () => {" + a + "}")
                                try:
                                    page.wait_for_load_state("networkidle", timeout=4000)
                                except Exception:
                                    pass
                                page.wait_for_timeout(600)
                        page.wait_for_timeout(400)
                        T, B = run["safe"] if run["safe"] else (0, 0)
                        rec.update(page.evaluate(CHECK_JS, {"T": T, "B": B, "mode": run["mode"]}))
                        if run["shots"]:
                            page.screenshot(path=os.path.join(shotdir, name + ".png"))
                    except Exception as e:
                        msg = str(e)
                        rec["fail"] = ("단추 없음: " + msg.split("NOBTN ")[1].split("\n")[0]) if "NOBTN" in msg else msg[:240]
                    rec["events"] = list(cur)
                    results.append(rec)
                    flag = any(rec.get(k) for k in ("weird", "errText", "hScroll", "brokenImgs", "safeTop", "safeBot", "stickyTop", "fail", "events"))
                    print(("!! " if flag else "   ") + run["name"] + " " + name, flush=True)
                results.append({"run": run["name"], "step": "00-boot", "events": boot})
                print("== %s done in %.0fs" % (run["name"], time.time() - t0), flush=True)
                ctx.close()
            browser.close()
    finally:
        srv.terminate()
        with open(os.path.join(OUT, "results.json"), "w", encoding="utf-8") as f:
            json.dump(results, f, ensure_ascii=False, indent=1)
    report(results)
    if ARGS.compare:
        compare(results, ARGS.compare)


def report(R):
    def show(title, rows):
        print("\n### " + title + " (%d)" % len(rows))
        for r in rows:
            print("  - " + r)
    
    fails, events, weird, errtext, hs, imgs, stop, sbot, sticky, blank = ([] for _ in range(10))
    noise = set()
    for r in R:
        tag = "%s %s" % (r["run"], r["step"])
        if r.get("fail"):
            fails.append(tag + " → " + r["fail"])
        for kind, msg in r.get("events", []):
            # 개발 DB 에는 말씀 아카이브(sermon) 함수가 없다(js/config.js SUPA_PROD 주석) — 운영과 무관한 소음
            if "ktpwthwqzgcqcrmsafdo.supabase.co/functions/v1/sermon" in msg or (kind == "console" and msg == "Failed to load resource: net::ERR_FAILED" and r["step"] == "00-boot"):
                noise.add(kind)
                continue
            events.append("%s [%s] %s" % (tag, kind, msg))
        if r.get("weird"):
            weird.append(tag + " → " + ", ".join(r["weird"]))
        if r.get("errText"):
            errtext.append(tag + " → " + " / ".join(r["errText"]))
        if r.get("hScroll"):
            hs.append(tag + " → scrollWidth %s · %s" % (r["hScroll"], "; ".join(r.get("hOffenders", []))))
        if r.get("brokenImgs"):
            imgs.append(tag + " → " + ", ".join(r["brokenImgs"]))
        if r.get("safeTop"):
            stop.append(tag + (" (scroll)" if r.get("scrollable") else " (fits)") + " → " + "; ".join(r["safeTop"][:4]) + (" …+%d" % (r["safeTopN"] - 4) if r["safeTopN"] > 4 else ""))
        if r.get("safeBot"):
            sbot.append(tag + " → " + "; ".join(r["safeBot"][:4]))
        if r.get("stickyTop"):
            sticky.append(tag + " → " + "; ".join(r["stickyTop"]))
        if r["step"] != "00-boot" and not r.get("fail") and r.get("textLen", 999) < 30 and not r["step"].startswith("P"):
            blank.append(tag + " → text %s" % r.get("textLen"))
    
    show("단계 실패(단추 없음·예외)", fails)
    show("JS 오류·콘솔 오류·요청 실패·HTTP 4xx/5xx·대화상자", events)
    show("화면 글에 undefined/NaN/null", weird)
    show("화면에 오류 문구", errtext)
    show("가로 넘침(문서가 옆으로 밀림)", hs)
    show("깨진 그림", imgs)
    show("상태바에 가림(위)", stop)
    show("홈 막대에 걸림(아래, 누르는 것)", sbot)
    show("스크롤 뒤 붙박이 머리가 상태바 밑", sticky)
    show("거의 빈 화면", blank)
    if noise:
        print("\n(알려진 개발 전용 소음은 뺐다: 개발 DB 에 sermon 함수가 없어 첫 로딩 때 CORS 오류 — 운영 무관)")


def compare(R, prev_path):
    prev = {(r["run"], r["step"]): r for r in json.load(open(prev_path, encoding="utf-8"))}
    diff = []
    for r in R:
        k = (r["run"], r["step"])
        if r["step"] == "00-boot" or k not in prev:
            continue
        if prev[k].get("fp") != r.get("fp"):
            diff.append("%s %s" % k)
    print("\n### 배치 지문이 달라진 화면 (%d)" % len(diff))
    for d in diff:
        print("  - " + d)


if __name__ == "__main__":
    main()
