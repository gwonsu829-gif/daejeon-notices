# 대전 창업공간 입주공고 — 마감 가까운 순

앰플랩 2026 동계 현장실습 선택과제(개발 V-3).
공개된 기관 게시판에서 입주 모집 공고의 접수 마감일을 찾아, 마감이 가까운 순서로 보여 줍니다.

## 실행

Node 24와 Python 3.12에서 검증했습니다. 첨부를 분석할 Python 경로는 BOARD_PYTHON으로 지정할 수 있습니다. K-Startup을 사용하려면 DATA_GO_KR_KEY를 로컬 .env에만 설정합니다.

```
python -m pip install -r requirements.txt
node --env-file-if-exists=.env serve.mjs         # http://127.0.0.1:8864/
node --test test.mjs map-test.mjs                # 시험 31개
node --env-file-if-exists=.env collect.mjs       # 선택 사항. 정적 배포용 일괄 수집
```

‘기관 공고 가져오기’는 로컬 전용입니다. 정적 검토본은 공개 JSON을 조회합니다. 실행 중 /progress에서 진행 단계를 확인할 수 있습니다. 같은 폴더에서 두 수집기를 동시에 돌리지 마세요. 보존한 notices.json을 기준으로 최근 변경 100개를 비교합니다. CI에서 이전 데이터 복원 없이 실행할 경우 기준은 저장소에 커밋한 데이터입니다.

## 파일

| 파일 | 하는 일 |
|---|---|
| `collect.mjs` | 수집기. 시작할 때 robots.txt 확인, 요청 사이 2초, 자료가 이상하면 중단 |
| `.github/workflows/collect.yml` | 매일 06시(한국 시간) 자동 수집 → 시험 → GitHub Pages에 올림. 실패하면 전날 화면 유지 |
| `kstartup.mjs` | 공식 창구: 공공데이터포털의 K-Startup 공고 자료에서 대전·접수 중·공간 관련 공고 받기. 열쇠는 `.env`의 `DATA_GO_KR_KEY`(저장소에는 올리지 않음), 없으면 건너뜀 |
| `parse.mjs` | 게시판 HTML → 공고 목록 |
| `public/deadline.mjs` | **핵심**: 마감일 해석, 접수 중/상시/못 찾음/지남/제외 나누기, 마감순 정렬 |
| `public/index.html`, `board.mjs`, `board.css` | 마감판 화면(목록·상세·필터) |
| `channels.mjs`, `channels.json` | 진흥원 외 기관 공개 목록(구청·대학·기업마당 등 31곳) 읽기, 다중 검색어 |
| `sources-http.mjs` | 모든 기관 요청의 공통 통로: 기관마다 robots.txt 먼저 확인(금지면 "수집 제한"으로 기록하고 건너뜀), 같은 기관 요청 사이 2초 |
| `combine.mjs` | 여러 출처에 실린 같은 공고 묶기(어느 쪽을 남겼는지 `source.joins`에 기록) |
| `geocode.mjs`, `daejeon.gz`, `index-daejeon.py` | 공고 주소 → 지도 위 건물 맞추기(OSM 주소 색인) |
| `public/city.mjs`, `city.css`, `sites.mjs`, `block*.json`, `relief.webp` | 3D 건물 지도. 근거는 `MAP.md` |
| `robots.mjs` | robots.txt 허용 여부 판단 |
| `attachments.mjs`, `document.py` | 공개 HWP·HWPX·PDF 문구 추출. 이미지 스캔, 암호 문서, 인식하지 못한 기간은 원문 확인 |
| `test.mjs`, `fixtures/` | 자동 시험과 실제 게시판 조각 |
| `browser-qa.cjs` | Chrome과 Playwright를 이용한 보조 검수. 2026-12-18 저장본 기준 |
| `robots-probe.mjs`, `docs/robots/` | 후보 기관의 robots.txt 원문(2026-12-17) |
| `measure.mjs`, `docs/대조자료.json` | 공고기간과 본문 마감을 대조한 자료 |
| `docs/제출물.md` | 문제정의 · 막힘 일지 · 다음 단계 · AI 사용 기록 |

## 수집 대상과 지키는 것

- 대상: 대전일자리경제진흥원(www.djbea.or.kr) 사업공고·유관기관공고 게시판(검색어 8개: 입주·보육실·공실·입점·입실·임대공장·창업공간·잔여호실) + `channels.json`의 기관 공개 목록. 로그인 없이 보이는 화면만.
- 공식 자료: 창업진흥원 K-Startup 조회서비스(공공데이터포털, 이용허락범위 제한 없음). 하루 1~2번 조회.
- robots.txt가 금지한 곳(대전테크노파크·대전정보문화산업진흥원·대전창조경제혁신센터·대전기업정보포털·대전창업온라인·특구진흥재단 등)은 robots.txt만 읽고 게시판은 열지 않습니다. 그 기관 공고는 기업마당·K-Startup 같은 다른 공개 출처에 실린 것만 보입니다.
- 원문 사이트들이 다른 홈페이지 안에 끼워 보이기를 막아 두어(X-Frame-Options·CSP), 상세 창의 "원문 미리보기"는 수집할 때 읽은 본문을 1500자까지 글로 보여 줍니다. 메일·전화·담당자는 가리고, 아직 열려 있는 공고만 본문을 읽습니다.
- 이 화면은 기관이 만든 것이 아닙니다. 신청 전에는 원문과 첨부 파일을 확인하세요.
