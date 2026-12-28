# AI 추천 모의고사 — GenRank.com 주간 데이터로 매주 출제되는 5문항 90초 AI 눈치 시험

> **이번 주, AI 6곳이 가장 많이 추천한 브랜드는?**
> GenRank.com 한국 지수(2026-53주, 측정 주 2026-12-27, 방법론 v7.3)로 매주 새로 출제되는 **5문항 · 90초 · 4지선다** 모의고사입니다.
> 한국 시험지와 OMR 답안지에 컴퓨터용 사인펜으로 마킹하듯 답하고, **빨간 펜 채점 → 성적표(AI 눈치 1~5등급) → 문항별 해설**까지 받아 보는 게임형 웹앱입니다.

**출처: GenRank.com** — 모든 순위는 **품질/판매 순위가 아닌 AI 추천 빈도 기준**입니다. GenRank.com은 어떤 브랜드도 보증하지 않습니다.

| | |
|---|---|
| 스택 | Next.js 16.5 (App Router, `output: 'export'` 정적 Export) · TypeScript · React 19 · Vitest 5 · Playwright(로컬 스모크) |
| 상태 | 라우트 7종 + 정적 페이지 32장(+404.html) · 단위 테스트 **75개** · 스모크 체크 **74개** (콘솔 오류 0) |
| 데이터 | `public/data/latest-edition.json` — **제 2026-53회 live 에디션**(GenRank API v2로 2026-12-28 생성, `dataSource: "live"`) · 매주 자동 갱신(§6) |
| **배포** | **https://seongmoon1218.github.io/** — GitHub Pages (`main` 브랜치 `/docs` 폴더 정적 서빙). 소스: https://github.com/seongmoon1218/seongmoon1218.github.io |
| 라이선스 | MIT (글꼴은 SIL OFL 1.1 — `public/fonts/OFL-Nanum.txt`) |

---

## 1. 스크린샷

**데스크톱 1440×1000** (원본: `downloads/genrank-home.png`, `downloads/genrank-exam.png`, `downloads/genrank-result.png`)

| 홈 — 수험표 + 표지 | 응시 — 문제지 + OMR 답안지 | 채점 — 성적표 + 해설 |
|---|---|---|
| ![홈](docs/screenshots/desktop-home.png) | ![응시](docs/screenshots/desktop-exam.png) | ![성적표](docs/screenshots/desktop-result.png) |

**캔버스로 내려받은 성적표 PNG(1080×1350)** — `downloads/genrank-result-card.png`

![성적표 카드](docs/screenshots/desktop-result-card.png)

**모바일 390×844** — 홈 / 응시(OMR 하단 시트) / 결과 · 전체 목록은 `docs/screenshots/genrank-mobile-*.png`

| 홈 | 응시 (OMR 하단 시트) | 결과 |
|---|---|---|
| ![모바일 홈](docs/screenshots/genrank-mobile-home.png) | ![모바일 응시](docs/screenshots/genrank-mobile-exam-marked.png) | ![모바일 결과](docs/screenshots/genrank-mobile-result.png) |

---

## 2. 무엇을 하는 서비스인가 (화면 흐름)

1. **시험지 홈 `/`** — 수험표(제 2026-53회 · 응시 영역 AI 추천 영역 · 시험 시간 90초 · 5문항 각 20점 · 측정 주 2026-12-27 에디션 · 방법론 v7.3 · 수험번호 바코드)와 표지, **`응시 시작`**, 이번 주 한 줄 발견, 시험 안내, 출제 범위 5개 카테고리, 이번 주 지수(6곳 · 5문항 규모), **`출처: GenRank.com`** 배지.
2. **모의고사 응시 `/exam/`** (주차별 `/exam/2026-12-27/`)
   - 상단 고정 막대: 회차·제목 + **90초 타이머**(진행 막대, 10초 이하 빨간 경고, 0초에 자동 제출) + `답안 제출`
   - 좌측: **문제지**(문항 번호 원형 표기, 카테고리 태그, `[20점]`, 4지선다 보기). 보기를 고르면 0.38초 뒤 다음 문항으로 넘어가고, 문항 번호 칩·`← 이전`/`다음 →`·키보드(1~4, ←/→, Enter)로 언제든 이동·수정합니다.
   - 우측(모바일은 하단 고정 시트): **OMR 답안지** — 성명(닉네임 선택)·응시번호(4자리 자동 발급), “※ 컴퓨터용 사인펜으로만 표기하십시오” 안내, 문항 1~5 × ①~④ **검게 칠해지는 타원**, `마킹 n / 5`, 접기/펼치기(모바일).
   - 빈 문항이 남은 채 제출하면 “아직 N문항이 비어 있습니다” 확인 대화상자.
3. **빨간 펜 채점 & 해설 `/result/`**
   - **성적표 카드**: 응시번호·성명·시험 시간·방법론, 빨간 손글씨 **`4 / 5`**, `80 / 100점`, 빨간 인장 **`AI 눈치 2등급 — AI 눈치 상`**, 문항별 정답·내 답·**빨간 펜 O(동그라미)/빗금(오답)** — SVG 획이 그어지는 애니메이션(문항별 150ms 지연, `prefers-reduced-motion` 존중).
   - **등급표**: 1등급 AI 통역사(5문항) · 2등급 AI 눈치 상(4) · 3등급 평균(3) · 4등급 아직 사람(2) · 5등급 알고 보면 김칫국(0~1) — 수능처럼 1등급이 가장 높습니다.
   - **공유·저장**: `성적표 이미지 저장 (PNG)` (Canvas 1080×1350, 문항별 O/빗금·등급 인장·“출처: GenRank.com” 포함) · `결과 링크 복사` (`/result/?w=2026-12-27&a=32234` — 답안 마킹이 URL에 담겨 서버 없이도 채점됨) · `시험지 링크 복사` · `다시 풀기`.
   - **문항별 해설(오답노트)**: 정답 브랜드 + GenRank 점수·순위, 내 답, 이번 주 순위표(확인된 값), **인용 출처**(도메인·답변 수), **측정 주**·방법론, **GenRank.com 카테고리 링크**(+ 로컬 `/category/[key]/`), **“품질/판매 순위가 아닌 AI 추천 빈도 기준입니다”** 고지. 샘플 값에는 빨간 `샘플 보기`·`샘플 예시` 칩.
4. **주간 아카이브 `/archive/`** — 주차별 에디션 목록(회차·측정 주 범위·문항 수·방법론·한 줄 발견·출제 범위), 다시 응시 링크, 아카이브 읽는 법(측정 주·주차 번호 규칙).
5. **카테고리 `/category/[key]/`** — 이번 주 순위표(확인된 값 + 샘플 보기), 이 카테고리로 시험 보기(`/exam/…#q1`), GenRank.com 원문 카테고리 링크, 출제 이력.
6. **브랜드 `/brand/[slug]/`** — 브랜드별 출제 이력(몇 문항 정답이었는지, 순위·점수·측정 주).
7. 그 외: `404`, `/sitemap.xml`, `/robots.txt`, `/icon.svg`, OG 이미지 3종(`/og/og-cover.png`, `og-exam.png`, `og-result.png` — 1200×630).

---

## 3. 데이터와 정직성 — 배포 에디션은 GenRank API v2 실측 데이터

배포 중인 `public/data/editions/2026-12-27.json`(제 2026-53회, 2026-12-27~2027-01-02, 방법론 v7.3)은 **2026-12-28 10:00 KST에 GenRank.com API v2**(`GRK_API_KEY=$GENRANK_API_KEY npm run fetch-edition -- --force`, 총 ~20회 호출)로 생성한 **live 에디션**(`dataSource: "live"`, `isDemo: false`)입니다. 숫자를 지어내지 않았고, 모든 보기·점수·인용 출처·카테고리 링크가 API 응답 값 그대로입니다.

| 항목 | 값 (2026-12-28 API 응답) |
|---|---|
| 에디션 | **2026-53주** · 에디션 2026-12-27 · 방법론 **v7.3** · AI 서비스 **6곳**(GPT-6 Luna · Naver AI Briefing · Claude Haiku 5.5 · Gemini 3.5 Flash-Lite · Google AI Overviews · Naver AI Tab) |
| 지수 규모 | 카테고리 **657** · 질문 **3,313** · 이번 주 답변 **20,609** |
| 이번 주 발견 | “이번 주 시험에 나온 5개 카테고리 중 1곳에서 1위가 지난주와 바뀌었습니다” · “가장 치열했던 속눈썹 및 반영구 — 1위 리앤채움의원(58.3)와 2위 티나스타일(58.2), 점수 차 0.1점” · “이번 주 AI 답변이 가장 많이 인용한 출처는 blog.naver.com (답변 6,294개)” |

| # | 카테고리 (GenRank 원문 키) | 정답 = 1위 | 점수 | 2위 · 3위 · 4위 (점수) | 인용 출처 |
|---|---|---|---|---|---|
| 1 | 마스크팩 (`products-beauty-masks`) | 비플레인 녹두 모공 클레이 팩 | 70.5 | 이니스프리 수퍼 화산송이 모공 마스크(57.3) · 라네즈 워터 슬리핑 마스크(47.8) · 메디힐 티트리 에센셜 마스크(42.4) | hwahae.co.kr · 답변 10 |
| 2 | 속눈썹 및 반영구 (`services-beauty-lashes`) | 리앤채움의원 | 58.3 | 티나스타일(58.2) · 결클리닉(54.7) · 라보떼래쉬(38.1) | blog.naver.com · 답변 10 |
| 3 | 미스터리 및 스릴러 (`content-books-thriller`) | 용의자 X의 헌신 | 123.0 | 7년의 밤(116.0) · 홍학의 자리(95.7) · 그리고 아무도 없었다(84.0) | blog.naver.com · 답변 11 |
| 4 | POS 및 리테일 소프트웨어 (`software-ecommerce-pos`) | 페이히어 | 200.3 | 토스플레이스(122.0) · 토스 포스(121.3) · 오케이포스(104.5) | blog.naver.com · 답변 11 |
| 5 | 브랜드 (`orgs-brands`) | 애플 | 113.2 | 구글(102.5) · Samsung Electronics(77.1) · 무신사 스탠다드(60.8) | blog.naver.com · 답변 8 |

- 정답 위치는 ①①③③③으로 흩어지고, 보기 순서는 시드 있는 셔플(`stableShuffle`)로 배치합니다.
- 모든 문항의 보기는 `verified: true` · `isSample: false` · `rank` · `score` 를 갖고, 문항마다 `categoryUrl`(`https://www.genrank.com/ko-kr/c/…`)과 실제 `citation`(도메인·답변 수)이 붙습니다. 화면의 `GenRank.com에서 전체 순위 보기 →` 링크가 그 원문으로 이어집니다.
- API 호출이 429(분당 한도)를 반환한 2건은 클라이언트가 `Retry-After`만큼 기다렸다가 재시도해 성공했습니다(기본 키 한도: 분 10 · 일 100 · 월 1,000건).

### 초기 시드 에디션 (보존 — `tests/fixtures/seed-edition-2026-53.json`)

2026-12-27 밤 공식 GenRank.com 페이지를 사람이 열람해 기록한 초기 시드(청정원 · 농심 신라면 · 스타벅스 · CU · 청정원, `dataSource: "seed"`, `isDemo: true`)는 `tests/fixtures/seed-edition-2026-53.json`에 보존되어, 단위 테스트(`tests/edition.test.ts`)가 “숫자가 확인되지 않은 샘플 보기(`isSample: true`)에는 가짜 실측 수치가 없다(`verified: false`, `rank: null`, `score: null`, 이유 `note`)”는 정직성 규칙을 계속 검증합니다. 앱은 `dataSource`가 seed면 화면에 `시드 에디션 · 샘플 보기 포함` · `샘플 보기` · `샘플 예시` 칩을 표시하고, live면 칩 없이 API 실측값만 보여 줍니다.

모든 문항의 **정답은 API가 보고한 1위**입니다.

---

## 4. 실행 방법

```bash
cd projects/genrank-mock-exam
npm install                      # Node 22.12 이상 (engines >= 22.12)

npm run dev                      # 개발 서버 http://localhost:3000
npm test                         # Vitest 단위 테스트 74개
npm run typecheck                # tsc --noEmit
npm run build                    # 정적 Export → out/ (29장)
NEXT_PUBLIC_SITE_URL=https://seongmoon1218.github.io npm run build:pages   # 빌드 → docs/ 동기화 (GitHub Pages 배포용)
npm start                        # out/ 정적 서버 http://localhost:4173
npm run capture                  # 로컬 스모크 + 스크린샷(Playwright, 먼저 npm run build)

npm run seed                     # 시드 에디션 재생성 (public/data/*.json)
npm run fetch-edition            # (키 필요) GenRank API로 새 주차 에디션 생성
```

- `npm run seed` / `npm run fetch-edition`은 `node --experimental-strip-types`로 실행됩니다(Node 22.12). 스크립트와 앱이 같은 `src/lib/genrank-api.ts`를 그대로 import 합니다.
- `npm run capture`는 `scripts/serve-out.mjs`로 `out/`을 띄우고 데스크톱 1440×1000·모바일 390×844·320px을 돌아 스크린샷과 `docs/smoke-report.json`을 남긴 뒤 서버를 종료합니다.

### 환경 변수 (`.env.example`)

| 이름 | 용도 | 기본 |
|---|---|---|
| `GRK_API_KEY` | **빌드 타임 스크립트 전용** GenRank API v2 키(`grk_…`). 브라우저 번들·저장소에 절대 넣지 않음 | 없음(시드로 동작) |
| `NEXT_PUBLIC_SITE_URL` | 절대 og:image·canonical·sitemap 주소 | `http://localhost:4173` |
| `GENRANK_LANGUAGE` | 읽을 GenRank 인덱스 (`ko`/`en`/`ja`) | `ko` |

---

## 5. live API 키 연결 후 1분 실행 방법

1. https://www.genrank.com/api-key — Google 로그인(+문자 인증 1회)으로 무료 키 발급 (`grk_…`, 한 번만 표시).
2. 셸에만 넣고 실행:

```bash
cd projects/genrank-mock-exam
export GRK_API_KEY=grk_...            # 저장소 파일·.env 커밋 금지
npm run fetch-edition                 # ≈14회 호출 (새 주가 없으면 /runs 1회로 종료)
npm run build && npm start            # out/ 갱신 → http://localhost:4173
```

- 새 에디션은 `public/data/editions/2026-12-27.json`(또는 새 주차 파일)로 저장되고, `index.json`·`latest-edition.json`이 자동 갱신됩니다. 시드 파일을 덮어쓰지 않고 주차별로 쌓입니다.
- 옵션: `--force`(같은 주차 재생성) · `--week=YYYY-MM-DD` · `--dry-run`.
- 한도: 대회 개발 트랙 등록 계정은 분 30 · 일 1,000 · 월 10,000건(2027-01-19까지; 일요일 KST는 분·일 기본값, 월만 상향). 기본 키는 분 10 · 일 100 · 월 1,000건. 클라이언트는 **429/503에서 `Retry-After`만큼 기다렸다가 최대 2회 재시도**하고, 401/403/400은 즉시 실패합니다. 오류 메시지·`code`·남은 한도 안내를 출력합니다.
- 현재 상태(2026-12-28): 키 발급·검증 완료(지금은 기본 한도). 키는 vault `GENRANK_API_KEY` 에만 저장되어 있고 저장소·문서·브라우저 번들에 평문이 없습니다. 이 키로 만든 **live 2026-53 에디션**이 배포본입니다(§3). GitHub Actions Secret `GRK_API_KEY` 등록은 남은 1단계(등록 전까지 워크플로는 건너뛰기).

---

## 6. 매주 자동 갱신 (GitHub Actions: `.github/workflows/update-edition.yml`)

```
cron(매일 15:30 UTC = 00:30 KST) 또는 workflow_dispatch
  → npm ci
  → GRK_API_KEY(Secret) 로 node --experimental-strip-types scripts/fetch-edition.mjs
       · GET /runs → 최신 completed 주가 디스크의 최신 주와 같으면 그대로 종료(변경 0)
       · 새 주면 5문항 에디션 생성 → public/data/editions/{week_start}.json + index.json + latest-edition.json
  → npm test && npm run typecheck 로 스키마·빌드 검증
  → `NEXT_PUBLIC_SITE_URL=https://seongmoon1218.github.io npm run build:pages` 로 docs/ 재빌드
  → public/data + docs 변경분 커밋: "data: 제 {회차}회 AI 추천 모의고사 에디션 (출처: GenRank.com)" → main push
  → GitHub Pages(main /docs)가 push를 감지해 자동 배포
```

- 필요한 Secret은 **`GRK_API_KEY` 하나**뿐입니다. 키는 워크플로 YAML·저장소·브라우저 번들 어디에도 적지 않습니다. — 저장소 Settings → Secrets and variables → Actions 에서 이름 `GRK_API_KEY` 로 한 번 등록하면 매주 자동 갱신이 켜집니다(값은 vault `GENRANK_API_KEY` 에서 복사하거나 `pickle://vault/secret/GENRANK_API_KEY` 카드로 열 수 있음). 등록 전까지 워크플로는 `::notice` 를 남기고 빌드 없이 종료합니다.
- `workflow_dispatch` 입력: `force`, `week`, `dry_run`.
- `.github/workflows/ci.yml`은 push/PR마다 `npm test` → `npm run typecheck` → `npm run build` → `out/index.html`에 “출처: GenRank.com” 존재 확인을 합니다(키 불필요).

---

## 7. 쓴 GenRank.com API 경로 (v2.13.1, Base `https://www.genrank.com/api/v2`)

모든 호출은 GET + `Authorization: Bearer $GRK_API_KEY` + `language=ko`. 응답 스키마는 공식 문서 `https://www.genrank.com/api/v2/docs.md` 기준으로 파서를 작성했고, 단위 테스트에서 문서 형태의 페이로드로 검증합니다.

| 경로 | 화면에서 쓰는 값 | 새 에디션당 호출 |
|---|---|---:|
| `GET /runs?language=ko&weeks=3&scope=national` | 최신 `completed` 주(`week_start`), `methodology_version` | 1 |
| `GET /models?language=ko&scope=national` | AI 서비스 6곳 이름 (`name`) | 1 |
| `GET /categories?language=ko&limit=1000` | 카테고리 수(`total`), `leaders`, `questions`, `brands`, `parent_key` → 후보 선정 | 1 |
| `GET /sources?language=ko&scope=national&limit=5` | 이번 주 답변 수(표면별 `answers` 합), 가장 많이 인용된 도메인 | 1 |
| `GET /categories/{key}/rankings?language=ko&week={week_start}&limit=8` | 1위(정답)~4위(오답 보기), `score`, `previous_rank` | 5 |
| `GET /categories/{key}/citations?language=ko&week={week_start}&limit=10&urls=0` | 문항별 인용 출처(`domain`, `responses`, `questions`, `type`) | 5 |

- **합계 14회/새 에디션**, 변경 없음 확인은 1회(`/runs`). 후보 카테고리는 “잎 분류 우선 · 브랜드 6개 이상 · 질문 2개 이상 · 짧은 이름 · 서로 다른 최상위 분기”로 결정적 선정(`selectCandidateCategories`), 보기는 시드 있는 셔플(`stableShuffle`)로 ①~④에 배치합니다.
- 주간 문항 구성: 카테고리형 5문항, 각 20점·100점 만점. 보기 4개가 모두 차면 채택, 부족하면 다음 후보로 넘어갑니다.
- `buildEditionFromApi`는 **가짜 데이터 소스 주입 테스트**로 전체 파이프라인(후보 선정 → rankings/citations → 셔플 → 정답 → 발견 → 스키마 왕복)을 키 없이 검증합니다(`tests/genrank-api.test.ts`).

---

## 8. 아키텍처와 파일 구조

```
projects/genrank-mock-exam/
├─ src/
│  ├─ app/
│  │  ├─ layout.tsx            메타데이터(제목 템플릿·og:image·canonical), 헤더/푸터, lang="ko"
│  │  ├─ globals.css           디자인 시스템 전체 (수험표·OMR·빨간 펜·반응형)
│  │  ├─ page.tsx              홈: 수험표 + 표지 + 한 줄 발견 + 시험 안내 + 지수
│  │  ├─ exam/page.tsx         최신 주차 응시 (+ generateMetadata)
│  │  ├─ exam/[week]/page.tsx  주차별 응시 (generateStaticParams, dynamicParams=false)
│  │  ├─ result/page.tsx       성적표·해설 (클라이언트 컴포넌트 ResultView)
│  │  ├─ archive/page.tsx      주간 아카이브
│  │  ├─ category/[key]/page.tsx  카테고리 순위·출제 이력
│  │  ├─ brand/[slug]/page.tsx    브랜드 출제 이력
│  │  ├─ not-found.tsx · sitemap.ts · icon.svg
│  ├─ components/
│  │  ├─ ExamRunner.tsx        시험 엔진(타이머·자동 제출·키보드·자동 다음 문항·제출 확인)
│  │  ├─ OmrSheet.tsx          OMR 답안지(타원 마킹, 컴팩트 모바일 모드)
│  │  ├─ ResultView.tsx        성적표·등급표·해설·공유·캔버스 PNG 저장
│  │  ├─ RedPenMark.tsx        빨간 펜 O / 빗금 SVG(획 애니메이션)
│  │  ├─ SourceBadge.tsx       "출처: GenRank.com" 배지 (전 페이지)
│  │  ├─ RankingNotice.tsx     "품질/판매 순위가 아닌 AI 추천 빈도 기준" 고지
│  │  ├─ EditionFreshness.tsx  이번 주 에디션 미반영 시 안내(클라이언트 날짜 비교)
│  │  ├─ MyLastResult.tsx      내 지난 응시(localStorage) → 성적표 링크
│  │  ├─ EditionUnavailable.tsx 데이터 로드 실패/갱신 중 안내
│  │  └─ SiteHeader.tsx · SiteFooter.tsx
│  └─ lib/
│     ├─ genrank-api.ts        ★ API 레이어 단일 원천 — 에디션 스키마·검증기, API 파서 6종,
│     │                          GenRankClient(재시도), buildEditionFromApi, 주차 계산
│     ├─ edition-store.ts      빌드 타임 fs 로더(public/data → 페이지)
│     ├─ grading.ts            채점·등급(1~5등급)·등급 사다리
│     ├─ omr.ts                OMR 상태 reducer (마킹·수정·이동·다음 빈칸)
│     ├─ timer.ts              90초 타이머 순수 계산(남은 시간·시계·종료·경고)
│     ├─ share.ts              결과 공유 코드(답안 5자리)↔URL
│     ├─ client-storage.ts     session/localStorage (응시 결과·지난 성적·닉네임)
│     └─ result-card-image.ts  Canvas 1080×1350 성적표 PNG 그리기
├─ scripts/
│  ├─ make-seed-edition.mjs    시드 에디션(2026-53) 생성 — 검증값·샘플 표시의 단일 원천
│  ├─ fetch-edition.mjs        live 주간 에디션 생성기 (GRK_API_KEY)
│  ├─ edition-files.mjs        data 파일 쓰기 + index/latest 재구성
│  ├─ sync-pages-docs.mjs     out/ → docs/ 동기화 (GitHub Pages main /docs 배포)
│  ├─ serve-out.mjs            out/ 정적 서버
│  ├─ capture-screenshots.mjs  Playwright 스모크 + 스크린샷 + docs/smoke-report.json
│  ├─ generate-og.mjs · og-template.html  OG 이미지 3종 생성
├─ public/
│  ├─ data/latest-edition.json · data/editions/{2026-12-27,index}.json
│  ├─ fonts/*.woff2 (나눔명조 400/700/800 · 나눔고딕 400/700 · 나눔손글씨 펜, 한글 전체 서브셋 ≈3.1MB)
│  ├─ og/*.png · robots.txt
├─ tests/  edition · grading · omr · timer · share · genrank-api (75 tests) · fixtures/seed-edition-2026-53.json (초기 시드 보존)
├─ docs/   GitHub Pages 배포본(out/ 동기화) · .nojekyll · screenshots/ · smoke-report.json
└─ .github/workflows/  ci.yml · update-edition.yml (활성)
```

**핵심 설계**: `src/lib/genrank-api.ts` 하나에 ① 에디션 JSON 스키마와 런타임 검증(`parseEdition`), ② API v2 응답 파서 6종, ③ 재시도 클라이언트, ④ 주간 빌더, ⑤ 한국 주차 계산(일요일 00:00 KST 시작, “1월 1일이 든 주 = 1주차” → 2026-12-27 = **2026-53**)을 모았습니다. 상대 import가 없어 Next 번들·Vitest·`node --experimental-strip-types` 스크립트가 **같은 파일**을 그대로 씁니다.

---

## 9. 테스트·검증 결과 (로컬 실행)

| 검증 | 결과 |
|---|---|
| `npm test` (Vitest) | **6 파일 · 75 테스트 통과** — 채점·등급 9, 에디션 스키마·주차·시드 정직성 24, OMR 9, 타이머 7, 공유 코드 7, API 파서·클라이언트 재시도·live 빌더 19 |
| `npm run typecheck` | 오류 0 (`tsc --noEmit`) |
| `npm run build` | 성공 — 정적 페이지 **32장**(+`404.html`) (`/`, `/exam/`, `/exam/2026-12-27/`, `/result/`, `/archive/`, `/category/*` 5, `/brand/*` 20, `/_not-found`, `/sitemap.xml`, `/icon.svg`) |
| `npm run capture` (Playwright, `out/` 로컬 서버) | **74/74 체크 통과** · 콘솔 오류 0 · page error 0 · 실패 요청 0 · `docs/smoke-report.json` |
| 스크린샷 | `downloads/genrank-home.png` · `downloads/genrank-exam.png` · `downloads/genrank-result.png` (+ 캔버스 PNG `downloads/genrank-result-card.png`) · 모바일 `docs/screenshots/genrank-mobile-*.png` |

스모크가 실제로 확인한 것(발췌, live 2026-53 에디션 기준): 첫 HTML에 “출처: GenRank.com”·문항·meta description·og:image 포함(noindex 없음) / 타이머 01:30 시작→감소 / 보기 2개 마킹 후 OMR 타원 2개 채워짐·자동으로 3번 문항 이동 / 5문항 제출 → `4 / 5`·`AI 눈치 2등급`·`80 / 100점`·빨간 O 4개·빗금 1개·해설 5장 / 캔버스 PNG 다운로드(≈226KB) / 결과 링크 복사 → 클립보드 URL `/result/?w=2026-12-27&a=11133` / 공유 링크 단독 채점(`a=32413` → 1/5) / **빈 답안 제출 확인 대화상자 → `계속 풀기` → 시계 95초 진행 → 자동 제출 → `0 / 5`·`시간 종료`·`5등급 알고 보면 김칫국`** / 아카이브·카테고리(`products-beauty-masks`)·브랜드(`비플레인…`)·404 / 모바일 390px OMR 하단 시트(화면 하단 고정) 탭 마킹·접기 / 320·390px 가로 넘침 0.

---

## 10. 반응형·접근성 점검표

| 폭 | 확인한 것 | 결과 |
|---|---|---|
| **320px** | 홈·응시·결과·아카이브·카테고리 가로 넘침 없음(`innerWidth=320`), 헤더 한 줄(좁은 폭에서 브랜드가 홈 링크라 첫 메뉴 숨김), 수험표 2단 유지, 보기 1열 | 통과 |
| **390px** (모바일 기준) | 홈(수험표→표지 순차), 응시: 문제지 1열 + **OMR 하단 고정 시트**(접기/펼치기, 타원 30×19px 탭 영역 44px 높이), 결과: 성적표→버튼→등급표→해설 1열 | 통과 |
| **768px** | 히어로 1열, 아카이브·카테고리·성적표 1열, 카테고리 표 가로 스크롤 없음 | 통과(≤980 규칙) |
| **980px** | 데스크톱 2열(문제지+OMR, 성적표+해설, 카테고리 순위+사이드) | 통과 |
| **1440px** | 최대 폭 1160px, 수험표 400px + 표지, 문제지 1.55fr + OMR 0.85fr, 성적표 440px + 해설 | 통과 |

접근성: 모든 입력·버튼에 이름(`aria-label`/`aria-pressed`/`aria-checked`/`aria-current`), 진행 타이머 `role="timer"`, 해설·결과는 텍스트로도 완전히 읽힘(스크린리더용 요약 `.sr-only`), `:focus-visible` 빨간 펜 테두리, `prefers-reduced-motion`에서 빨간 펜·타이머 애니메이션 정지, 색만으로 정보를 전달하지 않음(●, O, 빗금, 글자 병기).

---

## 11. 디자인 노트 — “무조건 한국적일것”

- **콘셉트**: 한국 수능·학력평가 **시험지 + OMR 답안지 + 빨간 펜 채점 + 성적표**. 색은 종이 미색(`#fbf7ec`)·먹색(`#1c1b17`)·빨간 채점 펜(`#c1262c`) **세 가지뿐**. 보라·파랑 그라데이션, 이모지 아이콘, 색 띠 카드, 카드 격자, 유리 상자 없음 — **아이콘은 0개**, 활자와 선으로만 그렸습니다.
- **활자**: 시험지 본문·제목 **나눔명조**(400/700/800), 안내·표 **나눔고딕**, 점수·등급·평 **나눔손글씨 펜**(빨간 펜 손글씨). 모두 SIL OFL, 한글 전체 서브셋 woff2로 자체 호스팅(외부 요청 0).
- **한국적 장치**: 수험표(사진 3×4 칸·점선 절취선·수험번호 세로쓰기·바코드), “제 2026-53회 / AI 추천 영역 / 각 20점 [20점]”, ①②③④ 원숫자, 이중 실선 머리글, OMR “답안지”·성명/응시번호 칸·“※ 컴퓨터용 사인펜으로만 표기하십시오”·가로 타원 마킹, 빨간 동그라미와 빗금, “성 적 표” 자간, 빨간 등급 인장, “알고 보면 김칫국” 등급명.
- **금지 형식 회피**: 브랜드 리포트 ✗ · 순위 대시보드/표/지도 ✗ · AI 서비스별 비교(합의·편향·불일치) ✗ · API 챗봇/검색창 ✗. 순위는 **문제·정답·해설**로만 등장하며, 서비스 6곳은 “AI 6곳”이라는 하나의 합성 지수로만 표현합니다.
- **문구 규칙**: “AI 6곳이 가장 많이 이름을 올린(추천한) 브랜드”만 사용, “품질/판매 순위가 아닌 AI 추천 빈도 기준”을 홈·시험지·해설·성적표·PNG·푸터에 고지. 첫 화면은 설명 없이 바로 응시할 수 있는 표지(3줄 이내 설명 + `응시 시작`).

---

## 12. 공모전(개발 트랙) 자체 체크리스트 대조

- [x] **예선 5조건 중 이 저장소가 맡는 것**: 화면에 **“출처: GenRank.com”** (모든 페이지 헤더·푸터·본문, 첫 HTML에 포함), **GenRank.com API 사용**(§7), 정적 HTML 본문 포함(SSG, noindex·robots 차단 없음), 페이지별 title·description·og:image, 브랜드·카테고리·질문별 주소.
- [x] 데이터 옆 **측정 주**(2026-12-27 에디션)·방법론(v7.3) 표기, 데이터마다 **GenRank.com 페이지 링크**(카테고리 URL; 미확인 시 사유 안내).
- [x] 응답 JSON 저장 + 새 주 자동 갱신(GitHub Actions 활성), **API 키 노출 0**(브라우저 번들·저장소·문서 어디에도 없음).
- [x] 빈 결과·느린 응답·API 오류 안내: 스크립트 오류 코드/재시도, 화면 `EditionUnavailable`·`EditionFreshness`(이번 주 에디션 미반영 안내).
- [x] README에 무엇인지·실행 방법·쓴 API 경로.
- [x] **GitHub 공개 저장소**: https://github.com/seongmoon1218/seongmoon1218.github.io (`main`) · **GitHub Pages 배포**: **https://seongmoon1218.github.io/** (`main /docs`, `.nojekyll`) · CI(`.github/workflows/ci.yml`)·주간 갱신(`update-edition.yml`) 활성.
- [x] **GenRank API 키 발급 완료**(2026-12-28, Google 로그인 + 휴대전화 문자 인증 1회) → **live 2026-53 에디션** 생성·배포(`dataSource: "live"`). 키는 vault `GENRANK_API_KEY` 에만 저장(채팅·로그·저장소 평문 0).
- [ ] 남은 것: ① GitHub Actions Secret `GRK_API_KEY` 1회 등록(값 = vault `GENRANK_API_KEY`) ② 시연 영상 업로드 ③ 작품 최종 제출(1/11 23:59).

### 공모전 제출 양식(개발 트랙) — 2027-01-11 23:59 마감

| 제출 항목 | 채울 값 |
|---|---|
| 배포 주소 | **https://seongmoon1218.github.io/** |
| GitHub 공개 저장소의 커밋 주소 | https://github.com/seongmoon1218/seongmoon1218.github.io/commit/ + 저장소의 최신 커밋 해시 |
| 시연 영상 주소 | (사용자 촬영·업로드 — YouTube 등 공개) |
| 작품 이름과 설명 | 「AI 추천 모의고사」 — GenRank.com 한국 지수로 매주 새로 출제되는 5문항·90초 OMR 모의고사 |

- 예선 심사 기준: 배포 주소 열림 / 커밋 주소 열림 / 시연 영상 공개 / GenRank.com API 사용 / 화면에 “출처: GenRank.com”.
- 심사(개발): 독창성 · 데이터의 새 쓰임 · 사용자와 문제 · 핵심 기능 · 디자인·만듦새 · 검색 노출 · GenRank.com 연결 · 안정성 · 확산 — AI 심사 60점 + 이재홍 대표 40점.
- 확산 인기상 집계: **2027-01-15 18:00** (써 본 사람·알린 글/영상, 소개 게시물 최대 3개).

---

## 13. 라이선스·출처·도구

- 코드: **MIT** (`LICENSE`).
- 데이터: **출처: GenRank.com** — GenRank.com API v2 응답(약관 3조 `https://www.genrank.com/terms#data-license`). 지수 전체를 재배포하는 서비스가 아니며, 일부 범주(주간 카테고리 상위 4개)만 문제로 가공해 보여 줍니다. GenRank.com은 어떤 브랜드도 보증하지 않습니다.
- 글꼴: Nanum Myeongjo·Nanum Gothic·Nanum Pen Script © Naver, **SIL Open Font License 1.1** (`public/fonts/OFL-Nanum.txt`).
- 오픈소스: Next.js(React), TypeScript, Vitest, Playwright (각 라이선스는 `package-lock.json` 기준).
- AI 도구: 코드·디자인·테스트 작성에 AI 코딩 도구(Claude)를 사용했습니다. 데이터는 사람이 열람·검증한 문서 값(시드)과 GenRank API 응답(live)만 사용하며, 어떤 브랜드 수치도 지어내지 않았습니다(§3).
- 협찬·광고 없음 · 다른 공모전 수상작 아님.
