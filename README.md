# 4050 세금·연금 원클릭 웹 계산기 4종 (`calc.1ha2parks.co.kr`)

2026년 확정 법령 기준으로 제작된 4050·은퇴자 필수 무료 웹 계산기 4종입니다.

- **라이브 URL**: https://calc.1ha2parks.co.kr/
- **연계 블로그**: https://blog.1ha2parks.co.kr/ (Seoha's FaFa Blog)

## 포함 계산기
1. `#nhis` — 2026 은퇴자 건강보험료(7.19%) & 피부양자 탈락 판독기
2. `#basic-pension` — 2026 65세 기초연금(단독 247만 · 부부 395.2만) 탈락 자가진단기
3. `#us-tax` — 미국주식 양도소득세 22% · 12월 손익통산 · 배우자 6억 증여 시뮬레이터
4. `#nps-breakeven` — 국민연금 조기 vs 연기수령 실질 손익분기점 시뮬레이터 (SVG 곡선)

## Cloudflare Workers 자동 배포 (GitHub CI/CD)
- `main` 브랜치에 Push하면 Cloudflare Workers Builds가 `wrangler.jsonc`를 읽어 `./public` 정적 파일을 `https://calc.1ha2parks.co.kr/`에 자동 배포합니다.
- Build command: *(비워둠 — 정적 HTML)*
- Deploy command: `npx wrangler deploy`
