# -*- coding: utf-8 -*-
"""배포 전 점검 — 문법이 깨진 판이나 캐시태그가 안 오른 판이 성도님께 나가는 것을 막는다.

    python tools/preflight.py

깃허브 Actions 의 배포(.github/workflows/deploy.yml)가 이것을 먼저 돌린다 —
여기서 실패하면 **배포가 아예 안 된다.** 푸시 전에 손으로도 한 번 돌려 볼 수 있다.

왜 필요한가: 이 저장소는 push 가 곧 배포다. app.js 10,000줄에 괄호 하나가 어긋나면
전 성도의 앱이 통째로 안 뜨는데, 오류창도 안 떠서(스플래시가 7초 뒤 닫히고 멈춘다)
제보가 올 때까지 아무도 모른다. 2026-09-12에 이 검사를 세웠다.
"""
import os, re, subprocess, sys, glob

# 윈도우 콘솔은 기본이 cp949 라 한글·— 이 깨지거나 아예 터진다.
try: sys.stdout.reconfigure(encoding="utf-8")
except Exception: pass

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
fail = []

def ok(msg):   print("  \033[32m통과\033[0m  " + msg)
def bad(msg):  fail.append(msg); print("  \033[31m실패\033[0m  " + msg)

def read(p):
    with open(os.path.join(ROOT, p), encoding="utf-8") as f: return f.read()

# ── 1) 자바스크립트 문법 ────────────────────────────────────────────
print("\n[1] 자바스크립트 문법 (node --check)")
targets = ["app.js", "sw.js"] + sorted(
    os.path.relpath(p, ROOT).replace("\\", "/") for p in glob.glob(os.path.join(ROOT, "js", "*.js")))
for t in targets:
    r = subprocess.run(["node", "--check", t], cwd=ROOT,
                       stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    if r.returncode == 0:
        ok(t)
    else:
        bad("%s — 문법이 깨졌다\n%s" % (t, r.stdout.decode("utf-8", "replace").rstrip()))

# ── 2) 캐시태그가 함께 올랐나 ───────────────────────────────────────
# ⚠️ 그림(logo3.png 등)은 bump.py 가 안 건드린다 — 코드 파일만 본다.
print("\n[2] 캐시태그 (python tools/bump.py 를 돌렸나)")
html = read("index.html")
tags = {}
for m in re.finditer(r'(?:src|href)="((?:app\.js|style\.css|js/[^"?]+\.js))\?v=([0-9a-z]+)"', html):
    tags[m.group(1)] = m.group(2)
if not tags:
    bad("index.html 에서 ?v= 태그를 하나도 못 찾았다 — 이 검사 자체가 낡았을 수 있다")
else:
    vals = set(tags.values())
    if len(vals) > 1:
        lines = "\n".join("        %-18s ?v=%s" % (k, v) for k, v in sorted(tags.items()))
        bad("index.html 안의 ?v= 가 서로 다르다 — bump.py 가 일부만 올렸다\n%s" % lines)
    else:
        tag = vals.pop()
        ok("index.html 코드 태그 %d개가 모두 ?v=%s" % (len(tags), tag))
        m = re.search(r'APP_BUILD\s*=\s*"([0-9a-z]+)"', read("app.js"))
        if not m:
            bad("app.js 에서 APP_BUILD 를 못 찾았다")
        elif m.group(1) != tag:
            bad("app.js 의 APP_BUILD(\"%s\") 가 index.html 의 ?v=%s 와 다르다 — "
                "브라우저가 새 주소로 옛 파일을 받아 한 번 더 새로고침하게 된다.\n"
                "        → python tools/bump.py 를 돌리고 다시 커밋할 것" % (m.group(1), tag))
        else:
            ok('app.js 의 APP_BUILD 도 "%s" 로 같다' % tag)

# ── 2-1) bump.py 가 index.html 의 코드 태그를 다 아는가 ─────────────
# 2026-10-05: index.html 에 js/edu.js?v= 를 더하고 bump.py 의 TAGGED 에는 안 넣었다 — bump 가 그 태그만
# 옛 날짜로 두고, 위 [2] 가 「서로 다르다」로 걸려 **모든 세션의 배포가 막힌다.** 그래서 목록 둘을 맞대 본다.
# bump.py 는 `if __name__ == "__main__"` 뒤에서만 돌므로 불러오기만 해서는 파일을 안 고친다(꾸러미 없음).
print("\n[2-1] bump.py 의 TAGGED 가 index.html 의 코드 태그와 같은가")
try:
    import importlib.util
    sys.dont_write_bytecode = True                # tools/__pycache__ 를 남기지 않게
    _spec = importlib.util.spec_from_file_location("_bump", os.path.join(ROOT, "tools", "bump.py"))
    _bump = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(_bump)
    bump_tagged = set(_bump.TAGGED)
except Exception as e:
    bump_tagged = None
    bad("tools/bump.py 에서 TAGGED 를 못 읽었다 — %s" % e)
if bump_tagged is not None:
    missing = sorted(set(tags) - bump_tagged)     # index.html 에는 있는데 bump 가 모른다 → bump 뒤 이 태그만 옛것
    stale = sorted(bump_tagged - set(tags))       # bump 는 아는데 index.html 에 없다 → bump 가 「찾지 못했습니다」로 멈춘다
    if missing:
        bad("index.html 이 ?v= 로 부르는데 tools/bump.py 의 TAGGED 에 없다: %s\n"
            "        → bump.py 의 TAGGED 에 더할 것(안 그러면 bump 뒤 이 태그만 옛것으로 남아 배포가 막힌다)" % ", ".join(missing))
    if stale:
        bad("tools/bump.py 의 TAGGED 에 있는데 index.html 이 ?v= 로 부르지 않는다: %s\n"
            "        → 파일을 뺐으면 TAGGED 에서도 뺄 것(안 그러면 bump.py 가 멈춘다)" % ", ".join(stale))
    if not missing and not stale:
        ok("index.html 코드 태그 %d개를 bump.py 가 모두 안다" % len(tags))

# ── 3) 순수 함수 검사 (꾸러미 없이 도는 것만) ───────────────────────
# ⚠️ 여기에는 **npm 꾸러미가 필요 없는** 검사만 적는다. tests/member-*.test.cjs 는
#    PGlite·jsdom·typescript 가 있어야 해서 못 넣는다 — 넣으면 Actions 러너에
#    node_modules 가 없어 배포가 통째로 멈춘다. 새 검사를 더할 때도 기준은 같다:
#    node 내장(node:test·node:assert·node:fs·node:path·node:vm)만 쓰는가.
PURE_TESTS = ["tests/ranking-scope.test.cjs", "tests/send-push-opts.test.cjs",
              "tests/evening-push.test.cjs", "tests/ministry-history.test.cjs"]

# 게시판 신고(2026-10-01) — 까닭 목록 세 곳(앱·서버·SQL CHECK)과 보관 90일(개인정보 안내)이 서로 맞나.
# (위 목록 줄을 고치지 않고 따로 더한다 — 다른 세션도 그 줄에 더하고 있어 합칠 때 부딪힌다)
PURE_TESTS += ["tests/board-report.test.cjs"]

# 구글 출시 심사 전(2026-10-01) — 보호자 확인 부서 두 곳 · 이용 규칙 날짜 · AI 답 까닭 세 곳 ·
# 개인정보 세 곳(privacy/ · 앱 안 두 곳)이 같은 것을 말하나 · 새 표의 잠금 · 스토어 문구.
# (위 줄들을 고치지 않고 따로 더한다 — 다른 세션도 이 목록에 더하고 있어 합칠 때 부딪힌다)
PURE_TESTS += ["tests/store-review.test.cjs"]

# 기록 합치기(2026-10-01) — supabase/*.sql 에서 users 를 가리키는 표를 member_merge.sql 이 다 아는가.
# 모르는 표가 생기면 그 기능을 한 번이라도 쓴 계정은 합치기가 조용히 멈춘다(가리기·신고·AI 답 알림이 그랬다).
# 글자만 본다(꾸러미 없음). 실제로 합쳐 보는 것은 tests/member-merge.test.cjs(PGlite — 여기 못 넣는다).
# (위 줄들을 고치지 않고 따로 더한다 — 다른 세션도 이 목록에 더하고 있어 합칠 때 부딪힌다)
PURE_TESTS += ["tests/member-merge-coverage.test.cjs"]

# 가을 말씀 동행 — v2_event_weeks 의 p_per_day(하루 합 문턱)(2026-10-03). 4-인자 서명이 안 남고,
# HAVING 없이 filter 로 거르는지, first_day 부분식에 p_per_day 가 안 섞였는지를 글자로 본다.
PURE_TESTS += ["tests/event-perday.test.cjs"]

# 가을 말씀 동행 — 신청 없이 「자동 대상」(needs.auto · 2026-10-03 · 설계 §9). 도장판 끝 문구 고르기(evtAutoTail)·
# 화면·서버 evtAuto 가 같은지·서버 순서(시험 회차 비테스터 not-found 가 먼저)·개인정보 세 곳이 같은 문장인지.
# (위 줄들을 고치지 않고 따로 더한다 — 다른 세션도 이 목록에 더하고 있어 합칠 때 부딪힌다)
PURE_TESTS += ["tests/event-auto.test.cjs"]

# 교육신청(2026-10-05) — 화면 순수 함수(상태 줄·신청 결과 말·오류 말)
PURE_TESTS += ["tests/edu-front.test.cjs"]

# 봉사 당번(2026-10-06) — duty.sql 의 함수마다 권한 줄이 있는가 · 공개 역할에 여는 줄·뷰가 없는가 · 기록 합치기가 duty_signups 를 아는가(글자만)
# (위 줄들을 고치지 않고 따로 더한다 — 다른 세션도 이 목록에 더하고 있어 합칠 때 부딪힌다)
PURE_TESTS += ["tests/duty-sql.test.cjs"]
# 봉사 당번 2단계 — 화면 순수 함수(자리 한 칸·내 줄·확인 창·오류 말) · api 순수 구간(이름 검사·겹침 답·못 가요 까닭)
PURE_TESTS += ["tests/duty-front.test.cjs"]
# 봉사 당번 화면 흐름 — js/duty.js 전체를 가짜 DOM·가짜 api 위에서(늦게 온 응답이 다른 화면을 덮지 않는가 · 다시 받기 실패 · 계정 번호 없음 · 잠긴 날 확인)
PURE_TESTS += ["tests/duty-flow.test.cjs"]
# 봉사 당번 알림 — 보내는 길을 끝까지(api 의 보내기 함수들을 글자 그대로 떼어 가짜 DB·가짜 푸시 위에서 · 꾸러미 없음). 개발 계정에는 받는 기기가 없어
#   「같은 글 묶음 안의 죽은 기기」·「옛 SQL 을 만난 새 api」를 개발 서버로는 못 본다(node 22.13 미만이면 스스로 건너뛴다 · 2026-10-07).
PURE_TESTS += ["tests/duty-send.test.cjs"]
# 필요할 때 받는 화면 코드(2026-10-12) — 교육·당번 js 를 첫 실행에 안 받는다 · 로더(한 번만 · 실패하면 다시 · ?v= 는 app.js 의 것) · 알림 주소 · 배선 ·
#   app.js 가 두 파일의 전역을 새로 부르기 시작하면 걸린다(첫 화면이 동기로 부르면 파일이 아직 없다 — docs/notes/lazy-load.md)
PURE_TESTS += ["tests/lazy-load.test.cjs"]
# api 파일 나누기(2026-10-12) — index.ts 가 영역 파일에서 들여오는 이름이 export 돼 있나 · 두 번 선언·고리·공용 중복이 없나 ·
#   떼어 낸 영역의 순수 규칙(쉴만한 물가 열린 편수). deno 가 없어도 「이름 하나 어긋나 첫 요청에서 함수가 죽는」 것을 막는다.
PURE_TESTS += ["tests/api-split.test.cjs"]
# 화면 오류 모으기(2026-10-12 · 문 errorLogOn 닫힌 채) — 앱이 보내는 몸이 일곱 칸뿐이고 개인 값(이름·소속·계정 번호·전화·주소의 ? 뒤·UA 원문·기기 토큰)이 안 실리나 ·
#   문이 닫히거나 모르면 안 보내나 · 앱과 서버의 거름 규칙이 같은 글자인가 · 표 잠금(docs/notes/client-errors.md)
PURE_TESTS += ["tests/client-errors.test.cjs"]
# 감시의 감시(GitHub 60일 멈춤 대비 · 2026-10-12) — 흔적의 나이·멈춤 메일 · monitor·internalMonitorWatch·크론 SQL·monitor.yml 배선(교회 어드민 점검 포함)
PURE_TESTS += ["tests/monitor-guard.test.cjs"]
# 크론 여섯을 Vault 내부 키로(2026-10-12) — 크론 SQL 의 꼴 · 옛 넷 멈춤 · api 의 크론 문(INTERNAL_CRON_OK · cronOnly) · weeklyReport 안쪽 표 · 알림 주소
# (위 줄들을 고치지 않고 따로 더한다 — 다른 세션도 이 목록에 더하고 있어 합칠 때 부딪힌다)
PURE_TESTS += ["tests/push-report-cron.test.cjs"]
# 📚 네비게이토 성경암송(2026-10-13) — 번호대(물가 1001~1999 · 복습에서 뺌은 1000 초과 · 앱·서버 같은 값) · getVerses navi 갈래 ·
#   시드 SQL 꼴(73줄 · 다시 돌려도 is_active 안 덮음) · 화면 순수 함수(세 값 · 주제 칸 · 「다음」 · 쓰면 안 되는 말 — docs/notes/navigators.md)
PURE_TESTS += ["tests/navi.test.cjs"]
# 첫 화면 A안 묶음표(HA_GROUPS)와 템플릿 단추가 짝이 맞는가(2026-10-13 「암송 과정」 옮김) — 빠지면 그 단추가 띠 밖에 옛 모양으로 남는다 ·
#   묶음 차례 · 설명서 쉴만한 물가 줄의 두 꼴(docs/notes/home-screen.md)
PURE_TESTS += ["tests/home-groups.test.cjs"]
# 📱 안드로이드 플레이 앱 위 띠(상태바) 색 맞추기(2026-10-13) — 색 읽기·겹치기 순수 함수 · 문(플레이 앱에서만 · STATUSBAR_FOLLOW_OPEN) · theme-color 를 만지는 곳은 한 곳
PURE_TESTS += ["tests/statusbar-follow.test.cjs"]
# 🧩 돌려 보기 위젯(아이폰 1.1.1 · 안드로이드 versionCode 5 · 2026-10-13) — 두 폰 이름·설명·머리글·30분이 같은가 · 설명서 안드로이드 장은 스위치(ANDROID_ROTATE_GUIDE) 안에서만 말한다
PURE_TESTS += ["tests/widget-rotate.test.cjs"]
# 🐑 이번주 말씀 위젯 머리말(2026-10-13) — 머리말 셈·이모지 목록(서버 순수) · SQL 꼴 · index.ts 배선 · 위젯 두 폰(아이폰 두 벌이 같은가)
PURE_TESTS += ["tests/verse-badge.test.cjs"]
# 🔊 듣기 숫자(2026-11-01) — 「17장」을 「열일곱 장」이 아니라 「십칠장」으로 · 한국어 음성에만 · 음성을 만드는 곳은 speakText · speakLong 둘
PURE_TESTS += ["tests/tts-ko-num.test.cjs"]
# 📤 가정 축복 기도문 보내기(2026-11-04) — 그림 배치(104편 × 배경 넷 × 이름 셋 · 상자 안 · 조사 · 글자 안 잃기) · 배선(지연 · 문 · 미리 만든 Blob)
PURE_TESTS += ["tests/pray-share.test.cjs"]
# 📤 보내기 · 💬 게시판 이용 기록(2026-11-06) — logFeature 어린 부서 거르기 · 게시판 한 줄 · shareLink 종류 코드(공유 창 · 복사) · 묵상 미리보기 표식 · 교육 수료증
PURE_TESTS += ["tests/usage-log.test.cjs"]
# 📤💬 보내기 · 게시판 이용 기록(누가 · 2026-11-06) — api featureLog 어린 부서 거르기(rpc 앞 · 모르면 안 남김) · featureUsage(관리자 문 · 다섯 값만 · user_id 없음 · 어린 부서 뺌 · 차례 · 빈 결과)
PURE_TESTS += ["tests/feature-usage.test.cjs"]
# 💬 「내게 주시는 말씀」 에이전트(2026-11-20) — 서버 순수 규칙(상한 · 문 세 값 · 보이는 묶음 · give_answer 검증 · 억지 고르기) · 도구 · index.ts 이음
PURE_TESTS += ["tests/sermon-agent.test.cjs"]
# 🌿 묵상 창 날마다 바뀌는 배경 · 제목 글꼴(2026-11-23) — 사진 파일이 다 있는가 · 철 · 이틀 잇달아 같지 않게 · 글꼴이 요일에 굳지 않게 · 문 · 어두운 모드 짝
PURE_TESTS += ["tests/med-look.test.cjs"]
# 2027년 사역신청 현황(2026-11-30 · 문 ministryView2027 닫힌 채) — 서버 순수 규칙(허용 칸 · 상태 거름 · 문) · index.ts 배선 · 화면 순수 함수(js/ministry-view.js)
PURE_TESTS += ["tests/ministry-view.test.cjs", "tests/ministry-view-front.test.cjs"]
# ✍️ 릴레이 성경쓰기(2026-12-02 · 문 relayOpen 닫힌 채) — 서버 순수 규칙(문 세 값 · 모임 이름 · 초대 코드 · 따라 치기 견주기 · 같은 이름 꼬리표 · 역슬래시 없음)
PURE_TESTS += ["tests/relay.test.cjs"]
# ✍️ 릴레이 성경쓰기 SQL — 표마다 RLS·revoke · TO authenticated 없음 · 함수 아홉 revoke · relay_claim skip locked · relay_write 가 run 을 먼저 잠금 · 상한 숫자가 relay.ts 와 같음
PURE_TESTS += ["tests/relay-sql.test.cjs"]
# 📿 나의 기도제목(2026-12-21 · 문 prayerTopicsOpen 닫힌 채) — SQL 꼴: 표 둘 RLS·revoke · TO authenticated 없음 · 20·300 제한 트리거(잠금 · trg_ 이름) · prayer_list 에 user_id 없음 · deleted_at 없음
PURE_TESTS += ["tests/pt-sql.test.cjs"]
# 📿 나의 기도제목(2026-12-21 · 문 prayerTopicsOpen 닫힌 채) — 서버: 문 세 값 · 제목 · 메모 · 응답 줄 · 파일 꼴(역슬래시 · import 없음) · SQL 숫자와 PT_LIMITS · 처리 함수(가짜 db) · index.ts 이음
PURE_TESTS += ["tests/pt-api.test.cjs"]
# 📿 나의 기도제목(2026-12-21 · 문 prayerTopicsOpen 닫힌 채) — 화면 쪽: app.js 배선(문 · 단추 · 「내 기록」 · NEW 가드 · 누름) · 문 판정 · js/api.js 메서드 넷 · js/pray-topics.js(순수 함수 · HTML 조각 · 파일 꼴 · 동작) · CSS(.dark 짝)
PURE_TESTS += ["tests/pt-front.test.cjs"]
# 📿 나의 기도제목(2026-12-22) — 개인정보 안내 세 자리(공개 방침 · 앱 안 안내 · 도움말)가 같은 말을 하는지 · 연락처를 받는다는 말이 없는지 · 마지막 수정 날짜
PURE_TESTS += ["tests/pt-privacy.test.cjs"]
# 📝 헌금내역조회동의서 SQL(2026-12-11) — 표 둘 RLS·revoke · user_id 칸 없음 · 함수 넷 revoke · oc_key 규칙 · 열쇠 트리거 · 현황 목록
PURE_TESTS += ["tests/oc-sql.test.cjs"]
# 📝 헌금내역조회동의서(2026-12-11) — 서버 순수 규칙(전화번호 맞춤 · 받는 기간 · 소속 글) · 처리 함수(가짜 db: 세 조건 · 오류 차례 · 다시 내도 덮어쓰지 않음 · 경쟁 · 종이) · index.ts 이음 · 응답에 user_id 없음
PURE_TESTS += ["tests/oc-api.test.cjs"]

# ✍️ 릴레이 성경쓰기(2026-12-02 · 문 relayOpen 닫힌 채) — 화면 쪽: app.js 배선(문 · 단추 · 「함께」 · 초대 링크 ?relay=) · js/api.js 메서드 열 · js/relay.js 순수 함수(따라 치기 표시 · 서버 relayNorm 과 같은 결과)
PURE_TESTS += ["tests/relay-front.test.cjs"]
PURE_TESTS += ["tests/people.test.cjs"]   # 🧑‍🤝‍🧑 성경 인물 찾기(2026-12-22)
# 📝 헌금내역조회동의서(2026-12-11) — 문(캐시 "1" 만 참 · 못 물으면 그대로) · 첫 화면 배선 · 순수 함수 · 「동의 확인」 화면 · OC_FORM_VER 가 서버 상수와 글자까지 같은가(docs/superpowers/specs/2026-12-11-offering-consent-design.md)
PURE_TESTS += ["tests/offering-consent-front.test.cjs"]
# 📝 헌금내역조회동의서 개인정보 안내(2026-12-11) — 공개 방침 · renderPrivacyInfo · renderHelp 세 자리가 같은 말(선관위 담당자만 · 교적 번호 맞대기 · 앱 계정 있음/없음 · 선거가 끝나면 지움 · 지우는 길은 담당자 「빼기」 — 「제출 취소」 없음) · 방침 마지막 수정
PURE_TESTS += ["tests/offering-consent-privacy.test.cjs"]

# 🤝 사역신청 알림(2026-12-04) — 알림 글 순수 함수 · 받는 분 명단 키가 옛 ministryAdmins 가 아닌가 · 아이폰 앱 길(eduPushDevices) · 응답 뒤에 보내는가
PURE_TESTS += ["tests/ministry-apply-notify.test.cjs"]

# 💬 카톡으로 묵상 받기(2026-12-24 · 문 kakaoMemoOpen 닫힌 채) — SQL 꼴: 표 RLS·revoke(만든 자리 바로 아래) · TO authenticated 없음 · 함수 셋(claim · link · cleanup) invoker·revoke · 빈 명단 = 아무도 · 다시 연결에 sent_on 그대로 · 합치기 네 자리(T2) · 크론 둘 · Vault 작업 수 열하나(T3)
PURE_TESTS += ["tests/kakao-memo-sql.test.cjs"]

# 💬 카톡으로 묵상 받기(2026-12-24 · 문 kakaoMemoOpen 닫힌 채) — 서버 순수 부품: 파일 꼴(역슬래시 · import · 연결 끊기 주소 없음 · 금지 낱말) · 문 · env 아홉 · 암호(state · 토큰) · 카카오 글 · 결과 나누기 · 차단기 · note · 감시 판정
PURE_TESTS += ["tests/kakao-memo-pure.test.cjs"]

# 💬 카톡 묵상(2026-12-24) — 카드 그림 kmDayBg 가 앱 medDayLook 과 800일 같은가 · KM_BG · KM_BG_OPEN 이 app.js 사본과 같은가 · kmYmdDay(app.js 를 고치면 여기가 빨개진다)
PURE_TESTS += ["tests/kakao-memo-bg.test.cjs"]
# 💬 카톡으로 묵상 받기(2026-12-24) — 서버 처리(가짜 db · 가짜 카카오): 액션 앞단 · kmStatus · kmOff · kmPurge · kmFinish · index.ts 이음 · 응답에 uuid · 토큰 · 회원번호 없음
PURE_TESTS += ["tests/kakao-memo-api.test.cjs"]
# 💬 카톡 묵상 매일 회차 kmDaily(가짜 시계 · 가짜 db · 가짜 카카오) — 정리 먼저 · 문 셋 · 잡기 되풀이 · 새 토큰 먼저 저장 · 결과 나누기 · 차단기 · 시간 한도 · push_log kakao-daily(건수만)
PURE_TESTS += ["tests/kakao-memo-daily.test.cjs"]
# 💬 카톡 묵상(2026-12-24) — 콜백 페이지 kakao/: CSP · referrer · 스크립트 둘 · textContent 만 · replaceState 가 fetch 앞 · 결과 글 = 설계서 표 · 돌아가기 단추(PLAY_APP_ID) · 새로 고침 · kakao.js 문법(preflight [1] 은 이 파일을 안 본다)
PURE_TESTS += ["tests/kakao-memo-callback.test.cjs"]
# 💬 카톡 묵상(2026-12-24) — 앱 화면: 문(kakaoMemoOpen · 「모름」은 닫힘) · 사람별 상태 캐시 · ?w=kmed · meditation-kakao · 공용 기기 지우기 · api 메서드 셋(T18 판 · T19 자리 셋 · CSS 가 이어 붙인다)
PURE_TESTS += ["tests/kakao-memo-front.test.cjs"]
# 💬 카톡으로 묵상 받기 — 개인정보 안내 세 자리(privacy/ · renderPrivacyInfo · renderHelp 🔒)가 같은 말 · 스토어 바깥 주소 표(2026-12 · 계획 T23)
PURE_TESTS += ["tests/kakao-memo-privacy.test.cjs"]

print("\n[3] 순수 함수 검사 (node --test)")
for t in PURE_TESTS:
    if not os.path.exists(os.path.join(ROOT, t)):
        bad("%s — 파일이 없다 (지웠으면 preflight.py 의 PURE_TESTS 에서도 뺄 것)" % t)
        continue
    r = subprocess.run(["node", "--test", t], cwd=ROOT,
                       stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    out = r.stdout.decode("utf-8", "replace")
    if r.returncode == 0:
        # node --test 의 끝 셈은 판마다 꼴이 다르다 — 22 까지는 TAP(「# pass 6」 · 건너뛴 줄 「# SKIP 까닭」), 23 부터는 spec(「ℹ pass 6」 · 건너뛴 줄 「﹣ 이름 (0.4ms) # 까닭」).
        #   두 꼴을 다 읽는다 — TAP 만 읽으면 23 이상에서는 모두 건너뛴 시험이 「?가지 통과」로 찍힌다(독립 검토 반영 2026-10-07). 색 글자(FORCE_COLOR)는 먼저 걷어 낸다.
        #   ℹ = U+2139 · ﹣ = U+FE63 — 닮은 글자와 섞이지 않게 이스케이프로 적는다.
        plain = re.sub(r"\x1b\[[0-9;]*m", "", out)
        m = re.search(r"^(?:# |\u2139 )pass (\d+)", plain, re.M)
        sk = re.search(r"^(?:# |\u2139 )skipped (\d+)", plain, re.M)
        if m and m.group(1) == "0" and sk and int(sk.group(1)) > 0:
            # 하나도 돌지 않았다(예: 이 node 로는 못 도는 시험) — 떨어뜨리지는 않되 「통과」로 읽히지 않게 적는다(회귀 확인 반영 2026-10-07)
            why = re.search(r"# SKIP (.+)$", plain, re.M) or re.search(r"^\s*\uFE63 .+? # (.+)$", plain, re.M)
            print("  \033[33m건너뜀\033[0m  %s — %s가지를 돌리지 못했다(통과 0)%s" % (t, sk.group(1), " · " + why.group(1).strip()[:120] if why else ""))
        else:
            ok("%s — %s가지 통과" % (t, m.group(1) if m else "?"))
    else:
        hits = [ln for ln in out.splitlines()
                if ln.startswith("not ok") or "AssertionError" in ln or "Error:" in ln]
        detail = "\n".join("        " + ln.strip() for ln in hits[:12])
        if not detail:
            detail = "        " + out.strip()[:400]
        bad("%s — 검사가 떨어졌다\n%s\n        → node --test %s 로 자세히 볼 것" % (t, detail, t))

# ── 4) 화면이 부르는 파일이 사이트로 나가나 ─────────────────────────
# 사이트에는 tools/site.py 의 목록만 나간다(2026-10-08). 화면이 목록 밖의 파일을 부르면
# localhost 에서는 열리고 운영에서만 404 가 난다 — 여기서 미리 잡는다.
# ⚠️ src·href 에 그대로 적힌 주소와 manifest 의 src 만 본다. 코드가 조립하는 주소("img/verse/" + 번호)는 못 본다.
print("\n[4] 화면이 부르는 파일이 사이트 목록 안에 있나 (tools/site.py)")
import importlib.util as _ilu   # 이름이 표준 모듈 site 와 같아서 경로로 부른다
_sp = _ilu.spec_from_file_location("site_list", os.path.join(ROOT, "tools", "site.py"))
_site_mod = _ilu.module_from_spec(_sp); _sp.loader.exec_module(_site_mod)
_site = set(_site_mod.site_files())
_missing = []
_pages = [f for f in sorted(_site) if f.endswith(".html")] + ["manifest.json"]
for pg in _pages:
    src = re.sub(r"<!--.*?-->", " ", read(pg), flags=re.S)
    pat = r'"src"\s*:\s*"([^"]+)"' if pg.endswith(".json") else r'(?:src|href)\s*=\s*"([^"]+)"'
    for u in set(re.findall(pat, src)):
        if re.match(r"(?:[a-z][a-z0-9+.-]*:|//|#)", u, re.I) or "${" in u or "'" in u or "+" in u or "{{" in u:
            continue
        u = u.split("#")[0].split("?")[0]
        if not u or not u.strip("."):   # 빈 주소 · 글자로 적은 "..."
            continue
        t = os.path.normpath(os.path.join(os.path.dirname(pg), u)).replace("\\", "/") if not u.startswith("/") else u.lstrip("/")
        if t in (".", ""):
            t = "index.html"
        elif u.endswith("/") or os.path.isdir(os.path.join(ROOT, t)):
            t = t.rstrip("/") + "/index.html"
        if t not in _site:
            _missing.append("%s → %s" % (pg, u))
if _missing:
    bad("화면이 부르는데 사이트로 안 나가는 파일 %d개 — tools/site.py 의 목록(SITE_DIRS·ROOT_EXT)에 넣거나 화면 폴더로 옮길 것\n%s"
        % (len(_missing), "\n".join("        " + m for m in _missing[:20])))
else:
    ok("화면 %d개의 src·href 가 모두 사이트 목록(%d개) 안" % (len(_pages), len(_site)))

# ── CLAUDE.md 길이 ─────────────────────────────────────────────────
# 매 세션이 통째로 읽는 지도라 짧게 둔다(2026-12-16 상한 18000 · 2026-12-22 표를 docs/notes/README.md 로 옮기며 8000).
# 넘으면 자세한 것을 docs/notes/ 로 옮긴다 — 색인은 docs/notes/README.md, 할 일은 docs/backlog.md 6장.
print("\n[길이] CLAUDE.md 상한")
_cm = len(read("CLAUDE.md"))
if _cm > 8000:
    bad("CLAUDE.md 가 %d자 — 8000자를 넘었다. 설명은 docs/notes/(색인은 docs/notes/README.md), 할 일은 docs/backlog.md 6장으로 옮길 것" % _cm)
else:
    ok("CLAUDE.md %d자 (상한 8000)" % _cm)

# ── 경로 조건 규칙(.claude/rules/) ──────────────────────────────────
# 경로에 묶이는 주의는 CLAUDE.md 가 아니라 .claude/rules/*.md 에 둔다(2026-12-25) — 머리말 paths 에 맞는 파일을 읽을 때만 붙는다.
#  ① 머리말(--- … ---)이나 paths 목록이 없으면 **오류 없이 세션마다 통째로 읽힌다**(조건 없는 규칙이 된다)
#  ② paths 의 패턴에 맞는 파일이 하나도 없으면(파일 이름을 바꿨다) 규칙이 **조용히 죽는다**
#  ③ 상한이 없으면 CLAUDE.md 에서 줄인 글이 여기서 다시 자란다 — 파일 하나 1000자(친구 2026-12-25)
# 패턴 읽는 법(새 세션의 기록으로 확인 · 2026-12-25): 빗금이 없으면 어느 폴더든 맞고("*.html" 은 자료/ 아래에도),
# 빗금이 있으면 뿌리부터다("/*.html" · "js/relay.js" · "supabase/**"). 검사가 넘어지면 배포는 막지 않는다(검사 버그).
RULE_MAX = 1000

def _rule_glob(frag):
    out, i = "", 0
    while i < len(frag):
        c = frag[i]
        if frag.startswith("**/", i): out += "(?:.*/)?"; i += 3
        elif frag.startswith("**", i): out += ".*"; i += 2
        elif c == "*": out += "[^/]*"; i += 1
        elif c == "?": out += "[^/]"; i += 1
        elif c == "{" and "}" in frag[i:]:
            j = frag.index("}", i)
            out += "(?:" + "|".join(_rule_glob(x) for x in frag[i + 1:j].split(",")) + ")"; i = j + 1
        else: out += re.escape(c); i += 1
    return out

def _rule_re(pat):
    p = pat.strip()
    rooted = p.startswith("/") or "/" in p.strip("/")
    p = p.lstrip("/")
    if p.endswith("/"): p += "**"
    return re.compile(("" if rooted else "(?:.*/)?") + _rule_glob(p) + r"\Z")

def _rule_paths(text):
    """머리말의 paths 목록. 머리말이 없으면 None, paths 가 없으면 []."""
    lines = text.split("\n")
    if not lines or lines[0].strip() != "---": return None
    try: end = [l.strip() for l in lines[1:]].index("---") + 1
    except ValueError: return None
    pats, inside = [], False
    for l in lines[1:end]:
        m = re.match(r"paths\s*:\s*(.*)$", l)
        if m:
            inside, rest = True, m.group(1).strip()
            if rest.startswith("["): pats += [x.strip().strip("\"'") for x in rest.strip("[]").split(",") if x.strip()]
            elif rest: pats.append(rest.strip("\"'"))
        elif inside and re.match(r"\s*-\s+\S", l): pats.append(l.split("-", 1)[1].strip().strip("\"'"))
        elif l.strip() and not l.startswith((" ", "\t")): inside = False
    return pats

def _repo_files():
    try:
        r = subprocess.run(["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
                           cwd=ROOT, capture_output=True, timeout=60)
        if r.returncode == 0 and r.stdout:
            return [f for f in r.stdout.decode("utf-8", "replace").split("\0") if f]
    except Exception: pass
    out = []                                  # git 이 없으면 폴더를 직접 훑는다
    for d, dirs, names in os.walk(ROOT):
        dirs[:] = [x for x in dirs if x not in (".git", "node_modules")]
        out += [os.path.relpath(os.path.join(d, n), ROOT).replace(os.sep, "/") for n in names]
    return out

print("\n[규칙] .claude/rules/")
try:
    _rules = sorted(glob.glob(os.path.join(ROOT, ".claude", "rules", "**", "*.md"), recursive=True))
    _files, _nbad, _npat, _longest = None, len(fail), 0, (0, "")
    for _p in _rules:
        _name = os.path.relpath(_p, ROOT).replace(os.sep, "/")
        _text = read(_name)
        _pats = _rule_paths(_text)
        if _pats is None:
            bad("%s — 머리말이 없다(첫 줄 --- 로 열고 --- 로 닫는다). 이대로면 조건 없이 세션마다 읽힌다" % _name)
        elif not _pats:
            bad("%s — 머리말에 paths 목록이 없다. 이대로면 조건 없이 세션마다 읽힌다(늘 읽혀야 하는 말은 CLAUDE.md 에)" % _name)
        else:
            if _files is None: _files = _repo_files()
            for _pat in _pats:
                _npat += 1
                _rx = _rule_re(_pat)
                if not any(_rx.match(f) for f in _files):
                    bad("%s — paths 의 \"%s\" 에 맞는 파일이 없다(이름을 바꿨나 · 규칙이 조용히 죽는다)" % (_name, _pat))
        if len(_text) > RULE_MAX:
            bad("%s 가 %d자 — %d자를 넘었다. 사연은 docs/notes/ 로 옮기고 여기에는 주의 한두 줄과 노트 경로만" % (_name, len(_text), RULE_MAX))
        _longest = max(_longest, (len(_text), _name))
    if len(fail) == _nbad:
        if _rules: ok("규칙 파일 %d개 — 머리말 · 경로 패턴 %d개에 맞는 파일 · 길이(가장 긴 것 %s %d자 · 상한 %d)"
                      % (len(_rules), _npat, os.path.basename(_longest[1]), _longest[0], RULE_MAX))
        else: ok("규칙 파일 없음")
except Exception as _e:
    print("  \033[33m건너뜀\033[0m  규칙 검사가 넘어졌다(검사 버그 — 배포는 막지 않는다): %r" % (_e,))

# ── 노트 색인 ──────────────────────────────────────────────────────
# 「어디에 무엇이 적혀 있나」 표를 CLAUDE.md 에서 docs/notes/README.md 로 옮겼다(2026-12-22).
# 새 노트가 그 표에 빠지면 아무도 못 찾으니, 노트마다 표에 한 줄이 있는지 본다.
print("\n[색인] docs/notes/README.md")
if not os.path.exists(os.path.join(ROOT, "docs", "notes", "README.md")):
    bad("docs/notes/README.md 가 없다 — 노트 색인이다(옛 표는 커밋 04d5709 의 CLAUDE.md 에 있다)")
else:
    _idx = read("docs/notes/README.md")
    _notes = sorted(os.path.basename(p) for p in glob.glob(os.path.join(ROOT, "docs", "notes", "*.md")))
    _lost = [n for n in _notes if n != "README.md" and ("docs/notes/" + n) not in _idx]
    if _lost:
        bad("docs/notes/README.md 표에 없는 노트 %d개 — 맞는 갈래에 한 줄(무엇을 손댈 때 | 읽을 것)을 더할 것: %s" % (len(_lost), ", ".join(_lost)))
    else:
        ok("노트 %d개가 모두 docs/notes/README.md 표에 있다" % (len(_notes) - 1))

# ── 결과 ────────────────────────────────────────────────────────────
print()
if fail:
    print("\033[31m배포를 멈춘다 — %d가지가 걸렸다.\033[0m 위 내용을 고치고 다시 푸시할 것.\n" % len(fail))
    sys.exit(1)
print("\033[32m모두 통과 — 배포해도 된다.\033[0m\n")
