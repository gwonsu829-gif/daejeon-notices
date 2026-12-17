# 대전 창업공간 입주공고 — 마감 가까운 순

앰플랩 2026 동계 현장실습 선택과제(개발 V-3).
공개된 기관 게시판에서 입주 모집 공고의 접수 마감일을 찾아, 마감이 가까운 순서로 보여 줍니다.

## 실행

Node 20 이상. 설치할 패키지는 없습니다.

```
node --env-file-if-exists=.env collect.mjs        # 공고 수집 → public/notices.json (진흥원 요청 약 20번, 1분)
node --test test.mjs                              # 시험 13개
python -m http.server 8811 --directory public     # 화면: http://localhost:8811
```

## 파일

| 파일 | 하는 일 |
|---|---|
| `collect.mjs` | 수집기. 시작할 때 robots.txt 확인, 요청 사이 2초, 자료가 이상하면 중단 |
| `.github/workflows/collect.yml` | 매일 06시(한국 시간) 자동 수집 → 시험 → GitHub Pages에 올림. 실패하면 전날 화면 유지 |
| `kstartup.mjs` | 공식 창구: 공공데이터포털의 K-Startup 공고 자료에서 대전·접수 중·공간 관련 공고 받기. 열쇠는 `.env`의 `DATA_GO_KR_KEY`(저장소에는 올리지 않음), 없으면 건너뜀 |
| `parse.mjs` | 게시판 HTML → 공고 목록 |
| `public/deadline.mjs` | **핵심**: 마감일 해석, 접수 중/상시/못 찾음/지남/제외 나누기, 마감순 정렬 |
| `public/index.html` | 화면 한 장 |
| `robots.mjs` | robots.txt 허용 여부 판단 |
| `test.mjs`, `fixtures/` | 시험과 실제 게시판 조각 |
| `robots-probe.mjs`, `docs/robots/` | 후보 기관의 robots.txt 원문(2026-12-17) |
| `measure.mjs`, `docs/대조자료.json` | 공고기간과 본문 마감을 대조한 자료 |
| `docs/제출물.md` | 문제정의 · 막힘 일지 · 다음 단계 · AI 사용 기록 |

## 수집 대상과 지키는 것

- 대상: 대전일자리경제진흥원(www.djbea.or.kr) 사업공고·유관기관공고 게시판, 검색어 '입주'. 로그인 없이 보이는 화면만.
- 공식 자료: 창업진흥원 K-Startup 조회서비스(공공데이터포털, 이용허락범위 제한 없음). 하루 1~2번 조회.
- robots.txt가 금지한 대전테크노파크·대전정보문화산업진흥원·대전창조경제혁신센터·대전기업정보포털은 수집하지 않습니다.
- 담당자 이름은 저장하지 않고, 본문은 마감 관련 구절만 짧게 남깁니다.
- 이 화면은 기관이 만든 것이 아닙니다. 신청 전에는 원문과 첨부 파일을 확인하세요.
