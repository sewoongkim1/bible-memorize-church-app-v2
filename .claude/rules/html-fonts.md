---
paths:
  - "/*.html"
  - "guide/**/*.html"
  - "privacy/**/*.html"
  - "quiz/**/*.html"
  - "cert/**/*.html"
  - "install/**/*.html"
  - "go/**/*.html"
  - "kakao/**/*.html"
---
## 첫 실행 속도 (2026-08-27 · 원문 `docs/notes/dev-deploy.md` 끝)
⚠️ **글꼴 CSS는 절대 `rel="stylesheet"`로 두지 말 것.** 한글 웹폰트 CSS 하나가 765KB 라 다 받을 때까지 **스플래시조차 안 뜬다.** `media="print" onload="this.media='all'"` + `<noscript>` 폴백 + `fonts.gstatic.com` **preconnect**, 쓰지 않는 굵기는 뺀다. 느리다는 제보가 오면 서버가 아니라 **글꼴부터** 볼 것.
