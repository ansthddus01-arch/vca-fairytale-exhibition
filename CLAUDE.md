# 반클리프 아펠 동화 전시관 — 작업 가이드 (CLAUDE.md)

> 이 파일은 Claude 가 이 폴더에서 작업을 시작할 때 자동으로 읽는다.
> **상세 기획·화면별 스펙은 `SPEC.md`** 에 있다. 작업 전에 반드시 `SPEC.md` 를 먼저 읽을 것.
> 이 파일은 (1) 작업 원칙 (2) 현재 진행 상태 (3) 지금까지의 결정 이력과 그 이유 (4) 실수했던 함정을 담는다.
> 결정이 바뀌면 `SPEC.md` 와 이 파일을 함께 고친다.
> 마지막 갱신 2026-12-02. 반응형 디자인 보정, 컬렉션 주소와 보드 판정, GitHub·Vercel 운영 배포를 반영했다.

---

## 0. 한 줄 요약

PSD 11개(반클리프 아펠 × 신데렐라·알라딘·인어공주·라푼젤 동화 전시관)를 **Next.js 16 + Three.js(2.5D 레이어) + GSAP + Lenis** 인터랙티브 웹으로 바이브 코딩 중.
PSD 레이어를 Python(psd-tools)으로 부품 이미지 + 좌표 JSON 으로 추출하고, 웹에서 PSD 와 똑같은 배치로 Three.js 평면에 올려 연출한다.

---

## 1. 작업 원칙 (사용자 요청 — 반드시 지킬 것)

00. **작업 지시를 받으면 무조건 PSD 파일(디자인)을 먼저 확인하고, 디자인과 똑같이 만든다** (2026-12-01 사용자). 지적받은 부분은 디자인 원본(`assets/<slug>/_reference.webp` = PSD 병합 이미지)을 같은 자리로 잘라 **직접 눈으로** 웹과 비교한 뒤 작업. PSD 에 없는 그림을 새로 만들거나 디자인과 다르게 바꾸지 않는다 — 디자인과 이미 같으면 그 사실과 비교 이미지를 보여 주고 어떻게 할지 묻는다
   - 실수 기록: 히어로01 왼쪽 담벼락을 PSD 레이어 구조만 보고 오른쪽 담벼락을 뒤집어 새로 만들었음 → 실제 PSD 디자인은 왼쪽이 원래 성이 앞(디자인과 같았음) → 되돌림. 이후 사용자가 직접 "오른쪽 담벼락 기준으로 왼쪽도 맞춰" 지시 → 그때 적용 (사용자가 명시적으로 디자인과 다르게 하라고 할 때만)
0. **항상 작업 전 새로 업데이트 되어 있는게 있는지 psd 파일을 확인 후에 작업 진행할 것.**
   - 확인 명령: `python tools/check_psd_updates.py` (마지막 추출 이후 **내용이 바뀐** PSD 를 ★ 로 표시)
   - 수정 시각이 더 최근이면 PSD 병합 이미지를 추출 때처럼 WebP 로 압축해 `_reference.webp` 와 픽셀 비교한다. 폴더 복사로 시각만 바뀐 PSD 는 "내용 같음"으로 나온다 (2026-11-26 폴더 이동 때 11개 전부 시각이 바뀌어 도입)
   - 사용자는 작업 중에도 포토샵에서 PSD 를 직접 고쳐 폴더에 덮어쓴다 (예: 2026-11-25 히어로_01·신데렐라_02 수정). 업데이트된 PSD 가 있으면 6장 19번 절차대로 반영한 뒤 작업한다
   - 사용자 캡처(루트의 `*.png`)도 새로 들어왔는지 함께 확인한다
1. **디자인 그대로 표현한다.** PSD 에 없는 요소는 넣지 않는다.
   - 실제로 넣었다가 사용자가 지우라고 한 것: 로고·장바구니 헤더, "Scroll to explore" 문구와 세로 라인, 별 주변 빛 번짐(halo), 성문 위 로고 등장 아이디어
   - 공용 UI(로고, 장바구니 아이콘, 진행 표시줄)는 디자인이 나오기 전까지 **만들지 않는다** (뒤로가기 버튼은 2026-11-30 사용자가 PSD 에 디자인해서 추가함 — SPEC 5장)
2. **이해가 안 되거나 애매하면 진행하기 전에 물어본다.** (사용자가 명시적으로 요청함. 추측으로 구현했다가 여러 번 되돌림)
3. **PSD 와 픽셀 단위로 맞춘다.** 추출 후 `tools/diff_check.py` 로 원본과 비교하고, 웹은 스크린샷으로 확인한다. 사용자는 캡처에 빨간/초록 박스를 그려 프로젝트 루트에 넣어 지적한다 (`캡처.PNG`, `제목 없음.png` 등) → 받으면 그 파일부터 열어 본다.
4. **수정 후에는 실제 사용처럼 검사한다.** 마우스 클릭·휠 스크롤로 끝까지 진행해 본다 (`node scripts/check-journey.mjs click|wheel`). `window.scrollTo` 같은 강제 이동으로 검사하면 실제 버그를 놓친다 (실제로 Lenis 휠 스크롤 고장을 놓쳤음).
5. **사용자가 보는 화면 비율로도 확인한다.** 사용자 모니터는 약 1906×925 (16:9 보다 넓음). `VW=1906 VH=925` 환경변수로 스크린샷.
6. 답변·문서는 **한국어**. 사용자는 디자이너(기획·PSD 작업자)이며 개발 용어보다 화면 기준 설명을 선호.
7. 코드·문서의 결정은 `SPEC.md` 에 기록한다. 사용자가 바꾼 결정은 이전 내용을 지우고 새 결정으로 고친다.
8. **사용자가 말한 결정은 md 에 바로 반영한다** (2026-11-29 사용자 요청 — 예전 "상의 후 수정" 규칙을 대체). 사용자의 요청·결정·피드백은 묻지 않고 즉시 `SPEC.md`·`CLAUDE.md` 에 고쳐 적고, 무엇을 고쳤는지 짧게 알린다. 내가 스스로 바꾸려는 결정(사용자가 말하지 않은 것)은 여전히 먼저 물어본다.
10. **글씨에는 움직임을 넣지 않는다.** 투명도로 은은하게 나타나는 정도만. 움직임은 제품·장식에만, 그것도 잔잔하게 (2026-11-27: 상세 글씨를 위아래로 움직였다가 "왜 텍스트에 인터렉션을 넣었어?" 지적. 컬렉션에서도 "글씨 움직임은 최대한 잔잔하게"). 새 연출에 글씨 움직임이 필요해 보이면 먼저 물어본다
11. **제품 이미지는 모두 공식 사이트에서 가져온다** (2026-11-29 사용자 요청 "작업하는 제품 이미지는 모두 공식 사이트에서 추출해와"). PSD 에 그려진 제품 그림을 그대로 쓰지 않고, 반클리프 아펠 공식 사이트(kr)의 같은 제품 사진으로 바꿔 PSD 자리·크기에 맞춘다 (인어공주 씬 이어링 방식). 받은 사진은 `reference/official/<동화>__<부품>/` + `manifest.json` 에 출처 기록, 같은 제품인지 PSD 와 나란히 비교해 확인
9. **쉽게 말한다.** 긴 표·전문 용어로 한꺼번에 설명하면 사용자가 이해하기 어려워한다("무슨말이야?"). 질문은 한 번에 1~2개, 화면에서 어떻게 보이는지로 짧게.

---

## 2. 폴더 구조

```
Downloads/PSD/                   (2026-11-29 폴더 다시 이동 — 아래 구조)
├─ PSD/                          원본 PSD 11개 (*.psd, *.psb — 수정 금지)
│                                 (tools/scenes.py 의 PSD_DIR 가 후보 폴더를 차례로 찾음: ../../PSD/PSD → ../PSD → 프로젝트 루트. 지금은 ../PSD)
└─ 반클리프 바이브코딩/          (프로젝트 루트 = 이 폴더)
├─ VAN CLEEF & ARPELS — FULL EDITABLE WIREFRAME.jpg   피그마 와이어프레임 (사용자가 "참고 취소" — 쓰지 않음, 6장 참고)
├─ 캡처.PNG, 제목 없음.png      사용자 지적용 캡처 (최신 파일 확인)
├─ SPEC.md                       상세 스펙 (화면별 연출, 추출 대상, 데이터, TODO)
├─ CLAUDE.md                     이 파일
├─ tools/                        Python 추출 도구
│  ├─ extract.py                 PSD → 부품 WebP + 레이아웃 JSON (메인)
│  ├─ extract_config.py          씬별 부품 규칙 (여기만 고쳐서 추출 조정)
│  ├─ scenes.py                  슬러그 ↔ PSD 파일명
│  ├─ diff_check.py              재합성 vs PSD 원본 픽셀 비교
│  ├─ sync_depths.py             config 의 depth/pivot 만 JSON 에 반영 (재렌더 없이)
│  ├─ prepare_products.py        공식 제품 사진 → 상세용 이미지 (라푼젤 펜던트 / 신데렐라 시계)
│  ├─ check_psd_updates.py       작업 전 PSD 업데이트 확인
│  ├─ inspect_psd.py / outline_psd.py / stack_psd.py / children_psd.py / render_range.py   PSD 조사 도구
│  └─ _inspect/                  조사·검수 이미지 (임시, 지워도 됨)
├─ assets/                       추출 결과 원본 (assets/<slug>/*.webp, assets/layout/<slug>.json, assets/products/<tale>/)
├─ reference/official/           공식 사이트 제품 사진 원본 + manifest.json (출처 URL)
├─ _archive/                     안 쓰는 파일 보관 (날짜별 폴더, README 에 이유) — 지워도 됨
└─ web/                          Next.js 16 프로젝트
   ├─ AGENTS.md                  Next 16 규칙: 코드 작성 전 node_modules/next/dist/docs/ 확인
   ├─ app/                       layout.tsx, page.tsx(여정), [tale]/page.tsx, [tale]/detail/page.tsx, fonts/
   ├─ components/
   │  ├─ three/                  3D: World(경로별 씬 고르기), JourneyWorld(여정), <동화>World(씬 4개), DetailWorld(상세 배경),
   │  │                          LayerPlane(PSD 부품 평면), CameraRig, GlowPlane, shared.tsx(씬 공용: 클릭 영역·부품 찾기·제품 클릭)
   │  │  └─ fx/                  StarField, waterMaterial, smokeMaterial, glsl.ts(셰이더 공용)
   │  ├─ journey/                Journey(여정 DOM·타임라인), JourneyClient(ssr:false 래퍼)
   │  ├─ tale/                   TaleScene(제품 클릭 → 상세), AladdinLabels(향수 호버 글씨)
   │  ├─ detail/                 DetailClient(상세 화면), DetailCta(장바구니·전화 주문 버튼), PhoneOrderDialog, detail.css
   │  ├─ stage/                  Stage(PSD 좌표 DOM 레이어), StageText(PSD 텍스트 재현)
   │  ├─ providers/SmoothScroll  Lenis + GSAP ticker 연결
   │  └─ ui/Preloader
   ├─ lib/                       math.ts(계산·이징), journey.ts(여정 상태), tale.ts(동화 상태), stage.ts, scene-layout.ts, scenes.ts, gsap.ts, store.ts
   ├─ data/products/<동화>.json  ★ 제품 정보 (이름·소재·설명·사진 경로) — 코드 없이 고치는 곳
   ├─ data/products.ts           위 JSON 을 읽어 타입만 붙임
   ├─ data/detail.ts             상세 화면 설정 (버튼·점 색, 제품 사진 상자)
   ├─ scripts/                   sync-assets, shots (2026-11-29 다시 작성)
   │                              (폴더 이동 때마다 scripts 폴더가 빠짐. prepare-*·check-journey·frames 는 지금 없음 — 필요할 때 다시 작성)
   └─ public/assets, public/layout   ← assets/ 에서 자동 복사 (직접 수정 금지)
```

---

## 3. 환경 · 실행

- Windows 10, PowerShell 5.1 (`&&` 안 됨 → `;` / `if ($?)`), Node.js v26.13.1 (LTS), npm 11.20, Python 3.13.17
- 이 PC 에는 winget 이 없어 nodejs.org / python.org 공식 설치 파일로 설치했다
- 2026-11-26 폴더 이동 후 재세팅: Python 3.13.17 (사용자 설치, `%LOCALAPPDATA%\Programs\Python\Python313`), psd-tools 1.27.0, pillow 13.0.0, `web/npm install`
- **2026-11-27 폴더 다시 이동 (지금 PC)**: Node 는 있음. **Python 미설치** → `check_psd_updates.py`·추출 불가 (설치: python.org 3.13, "Add to PATH", `pip install psd-tools pillow`).
  복사 중 `node_modules` 일부 파일이 빠져 `next`·eslint 가 안 돌았음 → `Remove-Item node_modules` 후 `npm ci`. `web/scripts/`, `web/public/` 도 빠져 있었음 (public 은 sync-assets 가 만듦)
- **2026-11-29 폴더 다시 이동 (지금 상태)**: 또 Python 없음·`node_modules` 불완전·`web/scripts`·`web/public` 빠짐 → Python 3.13.17 사용자 설치(python.org 공식 설치 파일, 조용히 설치 `/quiet InstallAllUsers=0 PrependPath=1`) + `pip install psd-tools pillow`(1.27.0 / 13.0.0), `npm ci`, `scripts/sync-assets.mjs`·`shots.mjs` 재작성, `npx next typegen`. tsc·eslint 통과, 화면 확인 완료
  - 새 셸에서 `npm`·`python` 이 안 잡히면 아래 PATH 갱신 명령부터
  - 폴더 이동 후 점검 순서: Python → `check_psd_updates.py` → `npm ci` → scripts 확인 → `npm run dev` → 스크린샷
- **현재 PC**는 Node v26.14.0과 Python 3.13.17, psd-tools 1.27.0, Pillow 13.0.0을 사용한다. Git이 PATH에 없을 때는 Git for Windows의 MinGit을 사용했다. GitHub 인증은 Git Credential Manager에서 진행했고 Vercel 상태는 GitHub 커밋 상태와 운영 주소로 확인했다.
  - PSD 렌더(composite)에 그라디언트 채우기가 있으면 scipy 필요 → `pip install "psd-tools[composite]"` (2026-12-01 설치함)
  - PSD 쌓임 순서를 바꿔야 할 때(디자인과 다르게 하라는 지시): PSD 를 메모리에서 고쳐(PixelLayer.frompil 로 레이어 끼우기) 전체를 다시 렌더하고 원래 렌더와 달라진 픽셀만 뽑는 방식이 가장 정확 (`tools/make_gate_wall.py`). 앞 부품을 따로 그려 붙이면 맞닿은 도형 틈(1px)이 생김
  - PSD 의 11-30 뒤로가기 그룹은 추출 규칙에서 제외해야 함 (라푼젤02 는 `{"id": "back", "paths": ["뒤로가기"], "exclude": True}` 추가됨). 다른 PSD 를 재추출할 땐 같은 규칙을 먼저 넣을 것
  - 폴더 복사 중 11-30 작업본 위에 GitHub(11-29) 버전이 덮어써짐 → 복구 과정은 5장 "2026-12-01"
- Python 없이 이미지 처리가 필요하면 **puppeteer + Chrome canvas** 로 한다 (`scripts/prepare-mermaid-*.mjs` 참고: AVIF 디코드, 자르기, WebP 저장)
- `python` 이 Microsoft Store 안내만 띄우면 Python 이 없는 것 (WindowsApps 의 가짜 python.exe)
- PowerShell 세션에서 PATH 가 안 잡히면: `$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')`
- Python 출력 한글 깨짐 방지: `$env:PYTHONIOENCODING='utf-8'`

### 새 PC 에서 처음 세팅
1. Node.js LTS, Python 3.12+ 설치
2. `pip install psd-tools pillow` (numpy 는 psd-tools 의존성으로 같이 설치됨)
3. `cd web; npm install`
4. (assets/ 를 복사해 왔다면 추출 생략 가능) `npm run dev` → http://localhost:3000

### 자주 쓰는 명령
| 목적 | 명령 (루트 기준) |
|---|---|
| 개발 서버 | `cd web; npm run dev` (predev 에서 assets → public 자동 복사) |
| 에셋만 다시 복사 | `cd web; npm run sync-assets` |
| 씬 추출 | `python tools/extract.py intro gate` (생략 시 전체, intro·cinderella 는 4~6분) |
| 텍스트 정보만 갱신 | `python tools/extract.py --texts-only <slug>` |
| 깊이/피벗만 갱신 | `python tools/sync_depths.py <slug>` |
| **PSD 업데이트 확인 (작업 전 필수)** | `python tools/check_psd_updates.py` |
| 원본 대비 검사 | `python tools/diff_check.py <slug>` → `tools/_inspect/<slug>_diff.png` |
| 클리핑 분리 검사 (렌더 없음, 1초) | `python tools/extract.py --check-clip` (생략 시 전체) |
| 상세 제품 이미지 만들기 | `python tools/prepare_products.py rapunzel` → `assets/products/<tale>/` + `tools/_inspect/products_<tale>.png` (다른 동화는 파일 안 PRODUCTS 에 추가) |
| 인어공주 이미지 (Python 없이) | `cd web; node scripts/prepare-mermaid-jewels.mjs` (씬 이어링 한 짝, 출력값을 `MermaidWorld` SCENE_JEWELS/CENTER_JEWEL 에 옮겨 적음) / `node scripts/prepare-mermaid-products.mjs` (상세 두 짝) |
| 타입·린트 | `cd web; npx tsc --noEmit; npx eslint .` (작업 후 항상 통과시킬 것) |
| 여정 전체 흐름 검사 | `cd web; node scripts/check-journey.mjs` — 실제 휠로 끝까지·되감기·패널 클릭·뒤로 가기 (기본 1906×925, 2026-11-29 다시 작성) |
| 배포용 빌드 확인 | `cd web; npx next build` (개발 서버는 `.next/dev` 를 따로 써서 켜 둔 채로 가능) |
| 임의 경로 스크린샷 | `cd web; node scripts/shots.mjs /aladdin` → `tools/_inspect/shot_<OUT>.png` (환경변수 VW/VH(기본 1906×925), WAIT=추가 대기 ms, MX/MY=마우스 위치(호버), CLICK=1, AFTER="0,1500"=마우스 이동 후 찍을 시점들, SWEEP="x1,y1,x2,y2,ms,n"=마우스를 움직이는 중에 n장, OUT=파일 이름. `/?at=collection` 은 `WAIT=14000`) |
| 3D 연출 멈춘 화면 | 개발 모드 콘솔 `window.__tale.entering = "shell-l1"; window.__tale.enter = 0.8` (클릭 확대 중간 화면 확인용 — 헤드리스는 느려서 시간 기준 스크린샷이 어긋남) |
| 타입 생성 (새로 설치 후 tsc 가 PageProps 없다고 할 때) | `cd web; npx next typegen` |
| 애니메이션 프레임 | `cd web; node scripts/frames.mjs / 3 700 "x,y,w,h"` |
| 개발용 바로가기 | `/?at=gate` (성문 연출 자동 재생), `/?at=collection` |

- 스크린샷 도구는 `puppeteer-core` + 설치된 Chrome (`--use-angle=swiftshader`). 헤드리스는 소프트웨어 렌더라 프레임이 느림
- 개발 중 콘솔에서 `window.__journey` 로 여정 상태 확인 가능

---

## 4. 기술 스택 · 아키텍처 핵심

| 영역 | 사용 |
|---|---|
| 프레임워크 | Next.js 16.4 (App Router, TS, Turbopack, `cacheComponents: true`, `partialPrefetching: true`) |
| 스타일 | Tailwind CSS 4 (`app/globals.css` 의 `@theme` 색·폰트 토큰) |
| 3D | three 0.187, @react-three/fiber 9, @react-three/drei 10 |
| 애니메이션 | gsap 3.15 (+ ScrollTrigger, SplitText, CustomEase "vca", Flip), @gsap/react |
| 스크롤 | lenis 1.3 (`autoRaf:false`, GSAP ticker 가 lenis.raf 구동) |
| 상태 | zustand (useExperience: ready/transitioning, useCart: localStorage persist) |
| 스와이프 | swiper 12.2.0 (상세 제품 좌우 넘기기, `swiper/react`) |
| 예정 | Rive(@rive-app/react-canvas), Lottie(@lottiefiles/dotlottie-react) — 파일이 없어 아직 미사용, GSAP 로 대체 |
| 폰트 | Pretendard Variable(본문·버튼, `font-sans`), 마루 부리 Regular/Bold(제목·제품명, `font-serif`) — `web/app/fonts/` 에 woff2, next/font/local. 마루 부리는 네이버 한글 웹폰트 CDN 에서 받음 |

### 2.5D 좌표계 (`lib/stage.ts`, `LayerPlane.tsx`)
- 월드 단위 = PSD 픽셀. 카메라 FOV 35, `CAMERA_Z = 540 / tan(17.5°)` → z=0 평면에서 1080px 이 화면 높이
- `toWorld`: PSD (x,y) → 월드 (x−W/2, H/2−y). 깊이 z 인 평면은 `scale = (CAMERA_Z − z)/CAMERA_Z` 로 보정해 정지 상태에서 PSD 와 똑같이 보임
- **화면 프레임 (사용자 요청)**: 히어로_01·02 는 **1920×980 비율 유지**, 나머지 섹션은 **1920×1080 유지**. 장면마다 자기 프레임으로 cover
  - 3D: `camera.userData.frame` (`FRAME_HERO` / `FRAME_1080`) → `CameraRig` 가 `coverZoom(vw, vh, frame) = max(1080/frame.h, 1080·aspect/frame.w)` 로 zoom (프레임이 바뀌면 부드럽게). JourneyWorld 는 컬렉션 도착(화이트 플래시 중)에 1080 으로 전환, 동화·상세 씬은 SceneLayers 가 PSD 크기로 지정
  - DOM: `Stage` 가 `coverScale = max(vw/W, vh/H)` (W·H = PSD 캔버스) — 3D 와 같은 배율
  - 월드 단위 = PSD px 그대로 (예전엔 히어로를 1080 으로 늘리는 `fit` 배율을 썼으나 제거. `placeWorld` 의 fit 인자는 기본 1)
  - 예전 버그: coverZoom 을 반대로 계산(넓은 화면에서 양옆 빈칸), 그룹 전체 scale 로 z 까지 늘어나 먼 레이어가 작아짐
- 렌더 순서: `depthTest=false` + `renderOrder = part.order`(PSD 전체 쌓임 순서). 씬 그룹끼리는 group renderOrder
- `<World/>` 는 `app/layout.tsx` 에 상시 마운트 (페이지가 바뀌어도 캔버스 유지). 경로 `/` 는 `JourneyWorld`, `/[tale]` 등은 `SceneLayers`
- 캔버스 전체를 덮는 배경판만 3% 크게(bleed) — 다른 부품과 맞닿는 레이어를 키우면 어긋남
- `CameraRig`: cover zoom + 마우스 패럴랙스(최대 28px). `camera.userData.parallax`(0~1) 로 씬이 끌 수 있음, `camera.userData.offset` 으로 카메라 연출
- 투명도·밝기 일괄 조정: `setGroupOpacity` / `setGroupTint` (셰이더 재질은 uOpacity/uTint 유니폼)
- 클릭 판정 전용 평면은 `HitMaterial`(colorWrite=false). 투명 재질로 만들면 setGroupOpacity 가 덮어써 흰 사각형이 보였던 버그가 있었음

### DOM ↔ 3D 정렬 (`components/stage`)
- `Stage`: PSD 캔버스 크기 div 를 3D 와 같은 cover 배율로 화면 중앙에 배치 → PSD 좌표 그대로 텍스트·버튼 배치
- CSS 변수 `--zoom/--tx/--ty` 로 3D 확대·이동을 따라갈 수 있음 (`scale(...) translate(...)` 순서 = 3D 의 (점+이동)×배율)
- `StageText`: 추출 JSON 의 폰트·크기·색·자간·정렬로 렌더. 줄은 `<span class="block">` 으로 (SplitText 가 `\n` 을 없애는 문제)

---

## 5. 현재 진행 상태 (2026-11-29 기준)

| 마일스톤 (SPEC 9장) | 상태 |
|---|---|
| 1 에셋 추출 | ✅ 11개 씬 전부 |
| 2 뼈대 | ✅ Next.js·Tailwind·Lenis·GSAP·R3F·폰트·프리로더 |
| 3 여정 | ✅ **스크롤 scrub 방식으로 재작업 + 컬렉션 heirest 호버 (2026-11-27)**. 사용자 피드백 대기 (템포·스크롤 길이·호버 세기) |
| 4 재추출 | ✅ 2026-11-27. PSD 수정 5건 + 컬렉션 패널 분리(마스크·스텐실) + 클리핑 버그 2건 수정. 11개 씬 원본 일치 |
| 5 제품 사진 | ✅ 4개 동화 모두 (`assets/products/<tale>/`, `web/data/products/<tale>.json`). 신데렐라 = 피에르 아펠 + 알함브라 + 레이디 아펠 |
| 6 동화 씬 + 상세 | ✅ **4개 동화 모두 코드 있음.** 신데렐라 씬(`CinderellaWorld.tsx`: 계단 윤슬·시계 클릭 유도 펄스·시계 클릭 확대 11:55→12:00)·상세(유리 케이스) — 2026-11-27 이후 구현됐으나 이 파일에 기록이 빠져 있었음 (2026-11-29 코드로 확인). 남은 것: 신데렐라 설명 문구(SPEC 상 임시), 인어공주 상세 비눗방울. 알라딘 씬·상세 ✅ (2026-11-27, SPEC 6-6·7장), 인어공주 씬·상세 ✅ (아래 "인어공주"). 라푼젤 씬 ✅ (2026-11-27, 둥실·호버 시 연기 휘감기·빛기둥·클릭 확대. 빛기둥+연기 조각 3개는 "평소 숨김, 호버한 풍등 주변에 나타남", 곡선 연기는 돌리지 말고 "그 자리에서 스멀스멀 피어오름", 넓은 연기는 항상 제자리 — 사용자 결정). 라푼젤 상세 ✅ (2026-11-27, 고정 확대·스크롤 전환·호버 다른 각도·장바구니·전화 주문). 다음: 인어공주·알라딘·신데렐라 |
| 7 다듬기 | ⏳ |

### 2026-11-30 작업 (사용자 요청 — 값·이유는 SPEC 5장, 6-3, 6-6, 7장 "2026-11-30 상세 공통 변경")
1. **세로 스크롤은 히어로_01·02 에서만** → 게이트에서 스크롤 끝, 컬렉션은 "전시관 입장" 클릭으로만 (`lib/journey.ts`, `Journey.tsx`). 컬렉션 → 게이트 뒤로가기는 사용자 "컬렉션엔 없어도"로 삭제
2. **컬렉션**: Fragrance 제목·향수를 Jewelry 보드 투시에 맞춤 (PSD 에 반영, 제목 이미지 `assets/titles/collection/`), Fragrance 향수 = **그림자 없는 디자인 이미지** (scene-products 표에서 뺌)
3. **인어공주_02**: 이어링 공식 사진을 **디자인 크기 그대로** (`DETAIL_IMAGE_BOX.mermaid`), 점은 버튼 아래 남색 영역 (`DOTS_BELOW_CTA`)
4. **뒤로가기 버튼**: 사용자가 라푼젤_02 PSD 에 그린 "뒤로가기" 그룹을 모든 PSD 에 복사 → 웹 `BackButton.tsx` + `assets/ui/back.webp`. **좌·상단 각 70px**, 히어로·컬렉션 제외 모두
5. **알라딘_01**: 향수 자리는 디자인 그대로·**그림자 없이**(scene-products `pad`), 호버 정보 글씨 삭제 → **인어공주_01 처럼 받침대·향수 뒤 금빛 연기** (`AladdinWorld` `HOVER_FOG`)
6. **닫기 X = 신데렐라_02 클로버 X 로 통일** (`scene-layout.ts` `CLOSE_ICON`), 원 안 화살표 다시 그림 (`assets/ui/nav-*.webp`)
7. **화면 맞춤 cover → contain** (디자인 전체 보이기, `lib/stage.ts`), 배경판 bleed·3.5% 확대 삭제
- 이때 만든 도구 `tools/align_collection_titles.py`(제목 투시), `tools/make_nav_arrows.py`(화살표), `prepare_scene_products.py` 의 pad·향수 변경분은 **12-01 복구 때 되찾지 못함** (결과 이미지는 있음). PSD 를 다시 추출하면 다시 만들어야 함

### 2026-12-01 폴더 이동 · 11-30 작업 복구
- 새 PC 로 복사하며 11-30 작업본(`web` 만 먼저) 위에 GitHub(11-29 커밋) 버전 폴더가 덮어써짐 → 코드 대부분이 11-29 로 돌아감
- 복구: `web/.next` 개발 빌드 캐시의 소스맵(`sourcesContent`)에서 원본 소스를 꺼냄. 덮어쓰기 전 파일 크기와 **바이트 단위로 같은 버전**만 골라 41개 복원, `DetailClient.tsx`(맞춤 확인), `Journey.tsx`(3바이트 차이 — 줄 위치는 같음), `scene-products.json`(CRLF·들여쓰기 2 로 같은 크기) 복원. 11-30 새 이미지 5개는 `web/public` → `assets` 로 복사
- 덮어쓰기 전 11-29 코드 백업: `_archive/2026-12-01_11-30복구전_web/`
- 확인: tsc·eslint 통과, 1906×925 스크린샷 (컬렉션·알라딘 램프 클릭·호버·신데렐라·상세 4개)
- **교훈**: 폴더를 옮길 땐 `web/public` 이 `assets` 보다 새로울 수 있음 → `npm run dev`(sync-assets 가 public 을 지우고 assets 로 다시 만듦) 전에 비교할 것. 작업이 끝나면 바로 commit·push 해 둘 것

### 2026-12-01 화면 채우기 (SPEC 5장 "화면 맞춤")
- 사용자 "요소를 꽉 채워줘. cover 로, 단 중요한 제품 나열되는 받침대는 확대하지 말고 배경 요소들만 확대해서 채워"
- 카메라·DOM 은 contain 그대로, **배경 부품만** `<Fill>`(object3D) 안에 넣어 `fillScale` 배율로 키움. 목록·기준점(anchor) `lib/scene-layout.ts` `FILL`, 각 씬은 `ScenePlanes` 로 배경/나머지 나눠 그림
- 히어로는 `FRAME_HERO.fit = "cover"` (카메라·게이트 Stage 둘 다 — Stage `fit` prop)
- 함정: Fill 을 `<group>` 으로 하면 three.js 가 안쪽 쌓임 순서(groupOrder)를 0 으로 끊음 → `<object3D>`. `partsOf`·DetailWorld 루프는 `userData.fill` 묶음 안까지 찾게 고침
- 함정: 배경에 붙은 연출(신데렐라 StairGlint·InviteGlow)은 `bgExtra` 로 같이 넣어야 계단과 안 어긋남. 라푼젤 lake-glow 를 빼 두었더니 수평선 위로 떠 보였음 → 배경에 포함
- 기준점: 받침대가 바닥 그림에 앉아 있는 씬은 그 바닥 높이(컬렉션 860, 인어공주 900), 신데렐라는 시계 가운데(345 — 시계가 벽 원 안에 그대로)
- 세로로 긴 화면의 아래 맞춤은 `stageDrop`을 사용한다. 3D의 `camera.setViewOffset`과 DOM의 `Stage`가 같은 값을 쓰고, `fillScale`도 그만큼 보이는 범위를 보정한다. 신데렐라 01은 화면 비율과 관계없이 방과 시계를 같은 `cover` 프레임에 맞춘다.
- 함정: 기준점을 아래 끝(1080)에 두면 fillScale 아래 항이 0 으로 나눠져 무한대 → 배경이 사라졌음. 아래 끝은 패럴랙스 여유도 빼고(배율이 튐), 분모가 작으면 건너뜀
- 함정: 기준점을 깊이 0 평면 기준 하나로 잡으면 먼 레이어(하늘 −600)가 키울 때 아래로 밀려 맨 위에 빈 띠 → `ScenePlanes` 가 깊이별 `Fill` 로 나누고 각자 그 깊이에서 기준점 계산
- 11-30 복구본의 함정: `scene-products.json` 은 11-30(향수 pad 21 등)인데 향수 이미지는 11-29(pad 없음)라 병이 늘어나 보였음 → 12-01 알라딘 향수는 디자인 그림으로 바꿔 해결
- 함정: **상세 뒷배경(backdrop)은 장면 그림이 통째로** (인어공주 바위, 라푼젤 전등까지) → 키우면 구도가 바뀜. `FILL.keep` 으로 원래 크기 사본을 위에 겹치고(LayerPlane `feather` alphaMap) 빈 쪽 가장자리만 섞음. 덮는 층(신데렐라 backdrop__2)까지 겹치면 두 번 어두워짐 → keep 은 id 정확히
- 함정: 라푼젤02 "lantern" 부품 = 별 몇 개 (전등은 backdrop 안). 전등 이동·분리는 재추출 필요
- `FILL.keep` 을 씬(알라딘)에도 사용: 키운 사본은 renderOrder −10000 (높은 순서의 키운 별·덤불이 원래 크기 그림 위에 겹치지 않게), 원래 크기 사본만 원래 순서. `fadeTop`(늘)·`fadeTall`(세로로 긴 화면만) = 윗부분 feather
- 디자인 그림으로 되돌린 씬 제품 (공식 사진 교체 표에서 뺌): 알라딘 향수 4, 컬렉션 Fragrance·Watches, 라푼젤 양옆 펜던트 4 — 원칙 11(공식 사진)보다 "디자인에 맞게"가 사용자 최신 요청
- 뒤로가기·닫기 = `navigateWithVeil` (lib/veil.ts, body 에 붙는 베일 — 페이지가 바뀌어도 남음), 새 장면 Suspense 가 풀리면 `WorldReady` 가 "vca:world-ready"
- 12-01 상세: X 는 DOM `CloseButton`(3D close 는 DetailWorld DOM_PARTS 로 숨김), 상세의 edgeShift 이동은 모두 삭제(contain 이라 잘리지 않음), 라푼젤 전등 `DETAIL_FRAME_SHIFT`·사진 자르기 `DETAIL_IMAGE_CLIP`·제품 `nudge`

### 2026-12-01~02 디자인 그대로 맞추기 (거울·확대 → 디자인 원본)
- **사용자 원칙**: "배경 요소를 디자인 파일이랑 똑같이 만들어야지. 왜 재창조해?" — 화면이 디자인과 비율이 달라도 거울 사본·키운 사본으로 **없는 그림을 만들지 말 것**. 먼저 PSD 레이어가 캔버스 밖으로 더 그려져 있는지 확인(컬렉션 없음, 인어공주02 backdrop 위 120px 있음)
- `StageFrame.fit "coverWide"` + `keepW`·`pad` (`lib/stage.ts` coverScale): 넓은 화면 = 가로 맞춤(위아래만 잘림), 세로로 긴 화면 = keepW 폭이 보이는 데까지 높이에 맞춤. pad = 패럴랙스 여유만큼 더 키움
  - 컬렉션 `FRAME_COLL` (keepW 1500)은 JourneyWorld와 문구의 `Stage frame={FRAME_COLL}`이 공유한다. 위쪽 여백은 거울, `topShade`, 거울에 비친 로고를 가리는 패치로 처리한다.
  - 인어공주01 `MermaidWorld` (keepW 1600, pad 32)
  - 인어공주02: coverWide 는 아래 버튼이 잘려 실패 → 넓은 화면 = contain + backdrop 한 장만 키움(keep 없음 → 겹침 없음), 세로로 긴 화면 = `detailFrame` coverTall + keepW 1300, `FILL.keepTall`(원래 크기 사본은 세로로 긴 화면에서만). DOM 은 `Stage frame={...}` 로 3D 와 같은 프레임
  - `Fill.tsx` 는 카메라 프레임(cf)을 통째로 써야 keepW·pad 까지 같음
- 알라딘 01·02: 사용자 캡처의 좌우 반전 사본 제거. 01은 PSD 원본 레이어를 가로에 맞추고 마우스 패럴랙스 여유를 확보(`coverWide`, `pad: 16`). 02는 양탄자 전체가 보이도록 상세는 contain으로 맞추고 PSD 뒷배경 한 장만 화면을 채움.
- 알라딘 01 큰 전등의 사슬 연결 고리(PSD 최상위 `타원 13`)는 배경에서 빼고 `lantern-big`에 함께 추출해 전등과 같은 축으로 흔들리게 함.
- 알라딘 01 넓은 화면: 위쪽 구름과 두 전등은 세로 잘림을 보정해 화면 위쪽에 맞춤. PSD의 뒤로가기 그림은 배경에서 제외하고 화면의 실제 버튼만 표시. 02의 X는 01을 미리 불러오고 베일 없이 이동.
- 알라딘 01 상단 구름은 마우스 패럴랙스의 최대 세로 이동량만큼 위쪽으로 올려 마우스가 맨 위에 있어도 구름 위 경계가 드러나지 않게 함.
- 알라딘 01 전등 사슬은 가로 1440px 미만의 세로로 긴 화면에서만 위끝을 페이드 처리함.
- 알라딘 01 초승달(`모양 87`)은 하늘에서 별도로 추출하고, 넓은 화면에서는 달과 반짝이는 별을 PSD의 상단 여백에 맞춤.
- 알라딘 01은 넓은 화면에서 램프 받침 바위와 전등이 함께 보이도록 카메라를 아래로 맞추고, 하단 잘림 기준을 44 PSD px로 둠.
- 알라딘 01 전등과 하늘 장식의 리사이즈 보정은 PSD 원본 좌표에서 매번 계산해 누적 이동을 방지함.
- 알라딘 02 반응형에서 양탄자 위에 드러난 `모양 196`·`모양 196 복사`·`모양 197`은 배경 대신 양탄자에 포함해 추출함.
- 창 크기 변경 시 3D 카메라를 DOM과 같은 배율로 즉시 맞춰 리사이즈 직후의 덜컥거림을 줄임. 장면 전환의 배율 보간은 유지함.
- 라푼젤 01과 신데렐라 01·02의 거울 사본을 제거했다. 라푼젤 01과 신데렐라 02는 원본 배경을 화면에 맞추며, 신데렐라 02의 호박마차도 깃발과 함께 조정한다.
- 신데렐라 01 시계 테두리의 얇은 빛 조각(`삼각형 1` 계열)은 방 배경에서 빼고 시계 별 장식에 함께 추출함. PSD의 뒤로가기 그림은 방 배경에서 제외함.
- 신데렐라 01 벽과 방은 추출 단계에서 합쳐 깃발 아래 기둥 경계에 1px 색이 새어 보이는 현상을 막음.
- 신데렐라 01은 시계판과 벽 아치를 같은 배율로 맞춘다. `CinderellaWorld`의 `fit: "cover"`, `pad: 30`, `topInset: 18`을 사용한다. 넓은 화면에서는 시계 윗장식을 살리고 아래 계단 일부가 잘릴 수 있다. Chrome 1920×930과 1320×925에서 시계 표시를 확인했고, 좁은 화면에서 시계를 클릭해 상세 이동도 확인했다.
- 라푼젤 02도 원본 배경만 수평선 기준으로 화면에 맞춤. 컬렉션 클로버 아래 세 문구는 PSD에서 직접 추출하고 홀과 같은 `FRAME_COLL`로 표시함.
- 컬렉션은 `/collection`에서 바로 열리며 전시관 입장과 동화의 뒤로가기도 이 주소로 연결된다. `JourneyWorld` 보드 판정은 PSD 마스크 윤곽을 우선하고, 바깥쪽에 약 18 PSD px의 클릭 여유를 둔다. Chrome에서 네 보드의 호버와 이동을 확인했다.
- 알라딘 01 향수 호버 연기는 즉시 옅게 나타나고 상승 속도를 높임.
- 히어로01 왼쪽 담벼락 `tools/make_intro_wall.py`, 히어로02 왼쪽 담벼락 `tools/make_gate_wall.py`(PSD 안에 레이어를 끼워 다시 렌더 → 바뀐 픽셀만) — 둘 다 사용자 지시로 PSD 와 다르게
- 컬렉션 보드 이동 `PANEL_SHIFT` (High Jewelry +30, Jewelry −16) — 사용자 지시, 작은 유리 전시대 윗끝 가리기
- "전시관 입장" 버튼은 보이기 시작할 때부터 눌림 (`Journey.tsx`)

### 여정 `/` — 2026-11-27 스크롤 방식으로 바뀜
- 페이지 = 긴 스크롤 트랙(약 9.4화면), 캔버스·문구는 fixed. ScrollTrigger scrub 타임라인이 `journey.castle/gateIn/pass/coll` 을 정하고 3D 가 읽음. 위로 올리면 되감김
- 성문 클릭 / "전시관 입장" 클릭 = label `gate` / `collection` 까지 Lenis 자동 스크롤. 패널 클릭만 시간 기반 연출 후 이동
- 템포 조절: `lib/journey.ts` `JOURNEY` (seg 길이, scrub, autoScroll). 성 확대 곡선은 `JourneyWorld` `Math.pow(c, 1.7)` (easeIn 은 앞부분이 안 움직여 반응 없어 보였음)
- 함정: 클릭으로 멈추는 지점(label)보다 그 장면 tween 이 늦게 끝나면 단계가 안 바뀌어 다음 클릭이 무시됨 (gateIn 이 98% 에서 멈췄던 버그)
- 컬렉션 패널 호버 사용자 피드백 (2026-11-27): "글씨 움직임은 최대한 잔잔하게, 보드는 움직임 없이" → 제목 6px·1px, 패널 부유 제거. 이어서 "제품이랑 장식이 너무 울렁인다" → 확대 4%, 일렁임 2~3px, 속도 절반, 기울기 제거. 사용자는 **잔잔한 움직임**을 선호 — 새 연출도 약하게 시작할 것
- 컬렉션 가운데 순서 (사용자 요청): 도착 → ① 연기 띠가 클로버를 휘감으며 제자리(2.4초) → ② 나비 움직임 시작(2초~). 스크롤로 되감으면 다시 처음부터
- 상세 구조 (라푼젤부터): `DetailClient`(DOM, 스크롤 트랙·스냅) + `DetailWorld`(3D, World.tsx 에서 slug 로 고름 — 지금은 rapunzel-detail 만). 3D 에서 product·dots 는 숨기고 DOM 이 그림. 문구는 PSD 텍스트 위치·글꼴에 제품 데이터 내용을 넣음 (제품명=마루 부리, 그 아래 얇은 첫 줄=소재, 나머지=설명 — 내용으로 찾다가 설명 문장의 "18K…골드" 때문에 뒤바뀐 적 있음)
  - **2026-11-27 변경: 상세는 세로 스크롤 없음(한 화면, `h-svh overflow-hidden`), 넘기기는 Swiper 로 통일** — 옆으로 끌기·가로 휠 + Navigation(화살표)·Pagination(점). 세로 휠은 넘기지 않음 (사용자 요청). ScrollTrigger·Lenis scrollTo 코드는 삭제
  - 함정: swiper/react 에 `navigation={{}}`·`pagination={{}}` 처럼 **el 을 비워 두면 자기 화살표·점을 만들어** 우리 요소를 덮어씀 (onBeforeInit 로 넣어도 마운트 때 덮어씀) → `nextEl/prevEl/el` 을 **선택자**로 (`[data-swiper-next="<tale>"]` — 숨겨진 다른 상세와 안 겹치게 동화별)
  - 함정: **`globals.css` 를 고쳐도 개발 서버가 재시작 전까지 반영 안 함** (점 크기 0 → 클릭 안 됨, 넘김 타이밍 미적용 — 두 번 겪음) → 상세 전용 규칙은 `components/detail/detail.css` 로 분리. globals.css 를 고쳤다면 서버 종료·`.next` 삭제·재시작. CSS 를 고친 뒤엔 `document.styleSheets` 에 규칙이 있는지 확인
  - 함정: Swiper creative 의 `progressMultiplier` 는 **끄는 동안만** 먹음. 화살표·점·놓은 뒤 넘김은 CSS 전환이라 투명도가 일정 속도로 교차 → 겹침. `.vca-swiper` 의 `transition-timing-function: linear(...)` 로 사라짐/나타남 시점을 나눔 (겹침 측정 0 확인)
  - (예전) 함정: 페이지 높이가 바뀐 직후 `lenis.scrollTo` 는 예전 높이로 잘려 0 으로 감 → 다음 프레임에 `lenis.resize()` 후 `force: true`
  - 함정: 공식 사진은 **투명 배경 PNG** — 흰 배경으로 착각해 rembg·흰색 키로 지우다 제품까지 지웠었음. 원본 알파를 쓸 것 (rembg 는 투명도 없는 사진용 예비)
  - 프리로더 판별은 `[data-preloader]` (토스트도 role=status 라 검사 스크립트가 헷갈렸음)
  - 함정 (StrictMode): 개발 모드는 effect 를 두 번 실행한다 → "첫 렌더면 건너뛰기" 같은 ref 플래그가 두 번째에 풀려 버림. 상세 글씨가 새로고침 때 나타났다·사라졌다·다시 나타났던 원인. "이미 처리한 값과 같으면 건너뛰기"로 판단할 것
  - 새로고침 때 브라우저가 이전 스크롤을 복원 → 상세는 `history.scrollRestoration = "manual"` + 항상 시작 제품 위치로 맞춤
  - 검사: 0.1초 간격으로 투명도를 읽어 "줄어든 횟수 0" 확인 (스크래치 스크립트 방식)
  - 제품 넘기기: 스크롤 위치가 기준. 화살표·점 → `goTo(i)`(Lenis 스크롤) → ScrollTrigger → `switchTo` → 문구 교체 + `swiper.slideTo`. 스와이프(Swiper) → `onSlideChange` → `goTo`. 서로 무한 반복 안 되게 `shown.current` 와 비교
  - **제품 설명은 최대 2줄**, 각 상세 PSD 문구 길이(라푼젤: 한 줄 33~38자)에 맞춰 공식 사이트 설명을 요약 (사용자 요청). 공식 설명은 4문장 정도로 길고 앞 2문장은 컬렉션 공통 소개 — 소재·모티브 특징 위주로 줄일 것
  - 함정: 공식 사이트가 시즌 프로모션(홀리데이 패키지)으로 제품 페이지 문구가 바뀌어 있을 수 있음 → 2026-11-26 에 저장한 수집 결과(제품별 meta description)를 사용
  - **스와이프는 Swiper 라이브러리** (사용자 지정 "iswiper" = Swiper, `swiper@12.2.0`, 모듈 EffectCreative·Mousewheel·Keyboard). 직접 만든 드래그 코드는 교체됨
  - 함정: Swiper 기본 `longSwipesRatio` 0.5 → 천천히 끌면 폭 절반 넘게 끌어야 넘어감 (드래그가 안 되는 것처럼 보였음) → 0.15
  - 함정: 끄는 중엔 마우스가 제품 위라 호버(다른 각도 사진)가 겹쳐 잔상 → `.is-dragging`(onSliderMove/onTouchEnd) 동안 정면 고정 (Tailwind `in-[.is-dragging]:opacity-100!`)
  - React Compiler 린트: 렌더 중 `ref.current = 값` 금지 → effect 에서 동기화하거나 이미 있는 ref(`shown`) 사용
- 동화 씬 구조 (라푼젤부터): 동화마다 `components/three/<Tale>World.tsx` (World.tsx 에서 slug 로 고름) + 공용 DOM `components/tale/TaleScene.tsx`(제품 클릭 → `tale.enter` tween → 베일 → 상세). 공유 상태 `lib/tale.ts`. 등장 연출은 `useExperience.getState().ready` 이후 시작 (주소로 바로 들어오면 프리로더 뒤에서 끝나 버렸음)
- 컬렉션 가운데 받침대 (2026-11-27 사용자 요청 "나비가 날아다니거나 연기가 제품을 휘감는 인터렉션 살짝"): 나비·연기 띠·반짝이를 따로 추출(`center-*`), `JourneyWorld` 의 BUTTERFLIES/SWIRLS 루프. 값은 SPEC 6-3
- 컬렉션 패널 호버 구조: `JourneyWorld` 에서 `partsOf(id)` 의 이름 뒷부분(`-deco/-light/-product/-title`, 나머지는 틀)으로 역할을 나눠 움직임. 확대 중심 = `<id>-mask` 중심
- 함정: three.js 레이캐스트는 **숨긴(visible=false) 물체도 맞힌다** → 숨겨진 인트로 성문 클릭 영역의 pointerout 이 컬렉션 커서를 지웠음. 커서를 되돌리는 핸들러는 "내가 켠 경우에만" 끄게 할 것
- 스크린샷 함정: puppeteer `screenshot({clip})` 은 화면 크기를 잠깐 바꿔 R3F 호버가 풀린다 → 전체 화면을 찍고 잘라 쓸 것

### 인어공주 (2026-11-27) — 상세 값은 SPEC 6-7, 7장
- 씬 `components/three/MermaidWorld.tsx`, 상세는 라푼젤과 같은 `DetailClient`/`DetailWorld` (`app/[tale]/detail/page.tsx` 의 `DETAIL_READY`, `World.tsx`)
- 사용자 결정:
  - **옆 조개 4개를 가운데 조개+받침대 그림으로** (확대 시 깨짐 방지). 크기 = 각 자리 PSD 폭, 바닥 위치 그대로. 웹에서만 교체(`rebuildParts`) — PSD·추출 그대로
  - **이어링 5개 모두 공식 사진**, 디자인처럼 **한 짝씩**, 클로버 크기 = PSD. 옆 4개는 가운데 조개 속 이어링과 같은 자리에 앉힘
  - **조개 뒤 연기는 평소 숨김, 호버한 조개 뒤에만** (처음엔 가운데에만 → "5개 모두에 나와야" → 질문 후 "호버한 조개 뒤에만")
  - 인어공주_02 상세도 **한 짝** (2026-11-27 적용, 지금 PSD 이어링 한 짝 크기로 조개 가운데). 사용자가 PSD 를 한 짝으로 수정할 예정 → 오면 재추출 후 자리·크기 맞춤
- 함정: 공식 사진 파일은 확장자가 .png 여도 **실제는 AVIF** (`ftyp` 헤더) → System.Drawing·Read 로 안 열림, Chrome 으로 디코드
- 함정: 받아 둔 공식 사진이 PSD 와 **다른 제품**일 수 있음 (r2 VCARA44600 = 가운데 금구슬, PSD = 전체 파베 → 매직 알함브라 VCARN9ZR00). 교체 전 PSD 와 나란히 비교 이미지를 만들어 확인할 것
- 함정: 공식 사진은 두 짝 간격이 PSD 보다 좁음 → 두 짝을 한 번에 맞추면 작아지고 몰림. **한 짝씩** 맞출 것
- 함정: 물결 셰이더의 반짝임(glint)은 넓은 크림색 면에 가로 줄무늬를 만든다 → 인어공주는 `glint: 0` (LayoutPart.glint, 웹에서만 지정)
- 함정: 연기를 다른 조개로 옮길 때 PSD 쌓임 순서상 연기가 옆 조개보다 위 → 호버한 조개 바로 뒤로 renderOrder 조정 (라푼젤 빛기둥과 같은 방법)
- **화면 잘림 방지 `lib/stage.ts` `edgeShift`**: 1906×925 에서 인어공주 상세 버튼(1059px)·닫기(70px)가 잘렸음 → 하단 문구·버튼·점 함께 위로, 닫기는 아래로 (3D 닫기 이미지도 DetailWorld 가 같은 값). 문구가 가운데인 라푼젤은 점만
- 공식 사이트 접근: claude-in-chrome (사용자 Chrome "Browser 1"). 쿠키 창은 "기술적 쿠키 허용". 상품 목록은 "더 많은 결과 보기" 버튼을 눌러야 전부 나옴. 이미지 URL 은 Node fetch(브라우저 UA)로 받아짐(AVIF)

### 신데렐라 상세 제품 교체 (2026-11-29) — SPEC 7장 표
- 사용자 "같은 라인 말고 다른 라인으로" → 피에르 아펠(PSD) + 알함브라 워치 미디엄 WG(VCARF52700) + 레이디 아펠 퐁 데 자모르(VCARO8TY00)
- 이미지: `python tools/prepare_products.py cinderella` → `main_watches()` (시계 전용, `WATCHES` 표). 캔버스 999x1104 (= PSD 제품 233x368 ×3 + 좌우 150px 여유)
  - **다이얼 중심 고정 배치**: 사용자 "시계 위치를 1번 시계 위치로 통일" → "피에르 아펠 다른 각도도 정면 위치로" → "모두 맞춰 달라" (3번 지적). 모든 정면·다른 각도 사진의 **다이얼 중심(바늘 축)을 같은 점**(출력 498.7, 496.5)에 놓음. 다이얼 중심은 **공식 원본(1500px 축소본) 좌표로 직접 읽어** `WATCHES` 에 적음 (5배 확대 격자 `tools/_inspect/원본_중심_확대.png`). 레이디 아펠은 가운데 바늘이 없어 베젤 원 맞춤으로 피에르 아펠과의 차이만 사용
  - 웹 상자 `DETAIL_IMAGE_BOX.cinderella` = PSD 제품 자리 좌우 +50px (WATCH_PAD 150 / 3) — 둘은 항상 같이 바꿀 것
  - 크기: **모든 사진의 케이스를 피에르 아펠과 같은 크기로** (사용자 "알함브라도 피에르 워치랑 똑같은 위치로" — 4번째 지적. 사용자에게 "같은 위치" = 중심만이 아니라 **같은 자리를 같은 크기로 차지**). 기준 = 다이얼 중심→케이스 왼쪽 끝 거리(크라운·러그가 없는 쪽), 크기 = 피에르 값 ÷ 각 값 (`WATCHES` 의 정면 크기·다른 각도 크기)
    - 교훈: "위치를 맞춰 달라"는 디자이너 요청은 **중심 + 크기(차지하는 영역)** 를 같이 맞출 것. 애매하면 처음에 "크기까지 같게 할까요?" 물어볼 것
  - 원본 사진 위/아래 끝에서 잘린 스트랩만 끝 60px 페이드 (`fade_cut_edges`)
  - 받침대: 피에르 정면 스트랩 끝(진한 부분 맨 아래, 출력 y=1056)에서 다른 시계 스트랩을 자름 (`rest_on_pedestal`, 끝 6px 부드럽게). 크기를 맞추면 스트랩 길이가 달라 받침대 앞 테두리까지 내려왔었음 → 사용자 "모두 피에르처럼". 피에르 사진에만 있는 받침대 위 옅은 그림자는 다른 시계에 없음
  - 실패 기록 (같은 날 3번 지적받음):
    1. "케이스 폭"으로 중심을 자동 측정 → 크라운·넓은 핑크 스트랩·비스듬한 각도 때문에 틀림 ("위치가 안 맞는다")
    2. 결과 이미지(699 폭)를 옮겨 맞춤 → 피에르 아펠 3/4 가 114px 옮겨지며 스트랩이 상자 밖으로 나가 **좌우를 페이드로 지움** → "오른쪽이 왜 지워졌어?" (게다가 예전 3/4 파일 자체가 오른쪽이 잘려 있었음)
    → 교훈: 위치 맞춤은 **원본 좌표에서 한 번에 배치**(잘라낸 결과를 다시 옮기지 말 것), 내용이 잘리면 지우지 말고 **캔버스/상자를 넓힐 것**. 확인은 **반투명 겹쳐 보기**(`tools/_inspect/시계_겹쳐보기.png`)와 실제 화면 정면+호버 6장
  - rembg 는 투명도 없는 사진일 때만 불러옴 (지금 PC 에 미설치). scipy 설치됨 (원 맞춤 검사용)
- 브라우저: Chrome 이 2개 연결돼 있으면 고르라고 나옴 → 공식 사이트는 "Browser 1". 이미지 주소의 `?` 뒤는 확장 프로그램이 가려서 `URL.pathname` 으로 꺼낼 것
- 예전 로즈 골드 이미지(`pierre-arpels-38-rg*.webp`)는 assets 에 남아 있으나 사용 안 함 (백업 `tools/_inspect/_backup_20261129_cinderella_products/`)

### 신데렐라 (2026-11-29 계단 윤슬 수정) — SPEC 6-5
- 함정: **캔버스 전체를 덮는 판은 LayerPlane 이 3% 키운다(bleed)** → 그 판 위에 따로 얹는 효과 평면(윤슬 등)은 안 커져서 위치가 어긋남 (room 계단 아래쪽에서 12px). 또 room 처럼 다른 부품(클로버·시계)과 맞닿는 큰 그림을 키우면 그 부품과도 어긋남 → `LayoutPart.bleed = false` (웹에서만 지정) 로 끔. room 은 원래 캔버스보다 커서 가장자리 문제 없음 (마우스 양 끝 확인)
- 함정: 셰이더로 텍스처 색을 고를 땐 **알파(c.a)를 곱할 것** — WebP 투명한 자리에도 RGB 가 남아 있어 이상한 얼룩이 됨
- 색 조건으로 고를 땐 먼저 Python 으로 선택 영역 미리보기(`tools/_inspect/계단_빛_선택_미리보기.png` 방식)를 만들어 의도한 곳만 잡히는지 확인
- 검사: `VW=1920 VH=1080` 으로 찍어 `_reference.webp` 와 같은 영역을 잘라 2배 확대 비교

### 씬 제품 → 공식 사진 교체 (2026-11-29, 원칙 11)
- 도구 `python tools/prepare_scene_products.py [slug]` → `assets/scene-products/<slug>/<부품>.webp` (PSD 부품과 같은 캔버스) + `web/data/scene-products.json` 표. 웹 `lib/scene-layout.ts` `loadLayout` 이 표를 보고 부품 이미지 파일만 바꿈 (자리·크기·깊이·클리핑은 PSD 그대로) → **씬 코드 수정 없이 모든 씬에 적용**
- 교체한 것: 알라딘 향수 4, 라푼젤 펜던트 5, 컬렉션 패널 4(알함브라 워치 스몰 YG VCARD22000 · 상탈 블랑 EDP VCARPNCA00 · 스노우플레이크 네크리스 VCARPJEF00(공식 Detail 컷) · 빈티지 알함브라 이어링 YG MOP) + 가운데 받침대 클로버(`pedestal-clover` 로 따로 추출). 인어공주 씬은 예전부터 MermaidWorld 에서 교체. 상세 4개는 원래 공식 사진
- 맞춤 방식(fit): width_top(향수병 — 공식 사진 아래 반사광 때문에 높이 대신 폭·뚜껑 위끝) / clover(펜던트 — 아래 25% 클로버 기준, 잘린 사슬 끝 페이드) / pair·box(원근으로 납작한 이어링 — 짝별 가로세로) / case(시계 — 케이스 폭, 아래 20% 바닥빛 제외) / quad(비스듬한 향수병 — 네 모서리 원근 변형, 공식 정면은 오른쪽 아래를 세 모서리로 정함: 병 옆면 때문) / rotbox(누운 목걸이 — 기울기 맞춘 뒤 box)
- 검수 `tools/_inspect/scene_products_<slug>.png` (PSD | 공식 | 겹침). **PSD 를 재추출하면 이 도구도 다시 돌릴 것** (부품 크기 기준이 바뀜)
- 9개 씬 재추출(투명한 자리 색 개선) 완료 — 재추출 전후 diff_check 값이 같음(남은 차이는 원래부터 빼둔 글씨·버튼 등)

### 알라딘 전시대 불빛 (2026-11-29) — SPEC 6-6
- 사용자 "연기 뒤 불빛들은 연기 나오면서 같이 등장" → PSD `타원 1`(스마트 오브젝트, 바위 윗면 `모양 15`/`모양 98` 에 클리핑)을 `light-display-N` 으로 추출 (unclip + clip/mask 5~8), 웹 `AladdinWorld` `LIGHTS` 투명도 = 자욱한 연기 퍼짐(fogIn)
- 함정 1: 클리핑 묶음 중간 레이어를 빼면 그 위의 클리핑 레이어(금빛 테두리)가 조각으로 떨어져 사라짐 → extract 규칙 **`overlay: True`** 추가 (그 부품은 다른 부품을 조각내는 이유가 안 됨)
- 함정 2: 그러면 불빛이 전시대 전체 위에 그려져 **원판까지 덮어 빛바램** → 원판을 `display-N-disc` 로 따로 빼서 쌓임 순서(바위 < 불빛 < 원판) 복구. 확인은 웹 화면 vs `_reference.webp` 픽셀 차이 히트맵 (`tools/_inspect/알라딘_불빛분리_검수.png`)
- 스마트 오브젝트·클리핑 레이어는 `layer.composite()` 로 따로 그리면 안 나옴 → `extract.render(idx, 레이어 + 클리핑 기준)` 으로 확인
- 이번 재추출로 알라딘도 투명한 자리 색 개선(bleed_alpha) 적용 — 이후 나머지 9개 씬도 같은 날 재추출 완료

### 알라딘 (2026-11-27) — 상세 값은 SPEC 6-6, 7장
- 씬 `AladdinWorld.tsx` + 호버 글씨 DOM `components/tale/AladdinLabels.tsx` (`app/[tale]/page.tsx` 에서 알라딘만). 3D → DOM 위치는 `lib/tale.ts` `aladdinLabels` (매 프레임 화면 좌표로 투영 — 패럴랙스까지 정확)
- 사용자 결정: 자욱한 연기는 **코드로 생성** (`fx/smokeMaterial.ts`, 상세 양탄자 등장에도 사용) / 호버 글씨 = 이름 + "오 드 퍼퓸" / 상세 향수 아래 점 = **같은 향수 사진 넘기기**(정면·꽃 클로즈업·병과 상자)
- 상세 `DetailWorld`: 알라딘은 양탄자를 잘게 나눈 평면 + 물결 셰이더(`CarpetPlane`), 술은 양탄자와 함께 부유해야 이음새가 안 벌어짐
- 함정: 호버 글씨(남색)가 하이라이트 밖으로 넘치면 남색 하늘에 묻혀 잘린 것처럼 보임 → 글씨 크기를 하이라이트 크기에 비례
- 함정: 상세 제품 점 색을 버튼 색(남색)으로 하면 어두운 배경에 안 보임 → PSD 점 색 뽑아 `CTA.theme.<tale>.dots`
- 함정: 상세 PSD 문구가 "왼쪽 정렬"인데 실제론 가운데 모여 있음 → 내용이 바뀌면 어긋남. `DetailClient` 가 이름과 세로축이 같은 문구는 가운데 정렬로 바꿈
- React 린트: `useMemo` 로 만든 ShaderMaterial 의 uniform 을 useFrame 에서 직접 바꾸면 `react-hooks/immutability` 에러 → `<primitive ref>` 로 받은 ref 로 바꿀 것

### (이전) 클릭 단계 방식 동작 — 아래 설명 중 3D 요소(펄스·DoorShade·빛·패널 호버)는 그대로 재사용
1. **프리로더**: 금색 라인 + 퍼센트 (drei useProgress). 끝나면 사라짐
2. **히어로_01 (성)**: 성 전경 고정, 마우스 패럴랙스(하늘만 깊이 차이). 별 124개 반짝임(PSD 별과 같은 크기, 밝기만 깜빡임), 호수 물결
   - 성 정문이 은은하게 펄스, 호버 시 강해지고 커서 pointer
3. **성문 클릭 또는 아래로 스크롤(휠·↓·Space·Enter·터치 스와이프)** → 같은 연출 1회:
   성문 쪽으로 확대 + 성문 문짝 2개가 **바깥(관람자 쪽)** 으로 열림(1.15rad) + 문틈 빛 **은은하게**
   (PSD 의 문 안쪽 레이어가 밝은 금색 판이라 `DoorShade` 로 금색 테두리만 남기고 안쪽을 남색으로 덮음)
   → 옅은 빛(불투명도 0.28) 속에서 히어로_02 와 겹쳐 전환 → **도착과 동시에** "반클리프 아펠의 세계로 초대합니다."(글자 단위) + "전시관 입장" 등장
4. **"전시관 입장"** → 아치로 통과 + 화이트 플래시 → 컬렉션 도착, 문구 3개 등장
5. **컬렉션**: 패널 4개 부유, 호버 시 앞으로 떠오름 + 밝아짐(나머지 어둡게), 클릭 시 패널 속으로 진입 → `/[tale]`
   - Watches→신데렐라, Fragrance→알라딘, Jewelry→인어공주, High Jewelry→라푼젤 (`lib/scenes.ts` PANEL_TO_TALE)
- 단계: `journey.stage` = intro → entering → opened → passing → collection
- 여정 페이지는 스크롤 영역이 없다(h-screen, Lenis stop). 휠 등은 인트로에서만 성문 클릭과 같은 트리거
- 코드: `lib/journey.ts`(상태·상수), `components/three/JourneyWorld.tsx`(3D), `components/journey/Journey.tsx`(GSAP 타임라인·DOM)
- 3D → DOM 은 `window` CustomEvent: `vca:enter-castle`, `vca:pass-gate`, `vca:enter-panel`
- 조절 포인트: `CASTLE_SWING`(성문 각도), JourneyWorld 의 castleGlow opacity 계수(문틈 빛), Journey 의 `[data-glow]` opacity 0.28(전환 빛), 타임라인 시간

---

## 6. 결정 이력 (왜 이렇게 되었는지)

순서대로. 바뀐 결정은 최종안만 유효.

1. 구조: 원페이지 → 사용자가 **Next.js + Tailwind, GSAP/Lenis/Lottie/Rive/Three.js** 지정
2. 레퍼런스: storytelling.noomoagency.com (Three.js 월드 + 스크롤 카메라, 번들 분석으로 확인), ciaoenergy.com (제품 호버 시 움직임, 클릭 시 확대, 고정 제품 전환 — 사이트가 자동 접근 차단해 텍스트 구조만 확인)
3. 탐색: 스크롤 + 클릭 혼합 → 여정은 최종적으로 **클릭 단계**(인트로만 스크롤도 같은 동작)
4. Three.js: **2.5D 레이어 공간** (3D 모델 없음)
5. Rive/Lottie: 파일 없으면 GSAP 로 대체, 자리만
6. 사운드: 보류
7. 피그마 와이어프레임(층별 스크롤 전시, 백설공주·비밀의 방 등)을 한때 반영했으나 **사용자가 "와이어프레임 확인 취소, 기존대로"** → 쓰지 않는다
8. 컬렉션 구조 유지 (컬렉션에서 동화 선택), 상세는 `/[tale]/detail` 스크롤 고정 제품 전환 (SPEC 7장)
9. 상세 CTA: 4개 모두 **[장바구니 추가](외곽선) + [전화 주문](채움)** 통일, DOM 버튼 (PSD 버튼 이미지는 추출 제외). 신데렐라의 "18K 로즈 골드" 옵션 버튼 → 전화 주문으로 대체, 옵션 선택 없음. 색은 `web/data/detail.ts` CTA
10. 추출 제외(디자인 수정 예정): 라푼젤_01 가운데 전등 뒤 연기(`그룹 2`). 신데렐라_02 는 사용자가 PSD 를 수정(클로버 프레임 삭제, X 만 남김, 옵션 버튼 → "전화 주문")해서 X 를 추출에 포함
11. 헤더(로고·장바구니), 스크롤 힌트 → 디자인에 없어 삭제
12. 별: 처음엔 빛 번짐을 키웠으나 **"디자인대로"** → PSD 별 크기 그대로, 밝기만 깜빡
13. 성문 위 로고 등장 → 디자인에 없어 안 함
14. 게이트 문 연출 변천: 스크롤로 문 열림 → 문 펄스 + 클릭 → (게이트 문을 따로 클릭) → **최종: 성문 클릭 한 번으로 히어로_02 도착 + 문구·CTA 바로**. 게이트 문은 디자인대로 살짝 열린 상태 유지, 사라지지 않게
15. 성문 열림 방향: **바깥쪽(관람자 쪽)**
16. 빛: 문틈 빛·전환 빛 모두 **은은하게** (사용자: "너무 쎄")
17. 인트로 오른쪽 2층 탑: 사용자가 "비어 보인다" 지적 → PSD 에서 왼쪽 탑 지붕(`모양 87`)에만 있는 장식(`레이어 34`, `삼각형 18`)을 오른쪽(`모양 87 복사`)에 반전해 채웠으나(`mirror` 규칙), 다시 확인 후 사용자가 **"디자인(PSD) 그대로"** 로 결정 → 보완 제거. 현재 PSD 와 픽셀 일치 (`mirror` 규칙 코드는 남아 있으나 미사용).
    교훈: 지적을 받으면 **디자인과 1:1 로 나란히 놓은 비교 이미지**(예: `비교_오른쪽탑.png` 방식)를 만들어 보여 주고 무엇을 맞출지 먼저 확인한다. PSD 와 다르게 "개선"하지 않는다
    → 그래도 비어 보인다는 지적이 계속돼, PSD 를 성 중심축(x=965)으로 좌우 반전해 비교(`비교_대칭.png`)한 결과 **원본 자체가 오른쪽에 작은 첨탑·지붕 장식이 없음**을 보여 줬고, **사용자가 포토샵에서 직접 수정**(오른쪽 탑 지붕 아랫단 레이어 3개 추가, 22:43). 재추출해 반영.
    교훈 2: "디자인과 똑같이"인데 계속 어색하다고 하면 원본 자체의 문제일 수 있다 → 대칭 비교 등 근거 이미지를 만들어 보여 주고, 웹에서 임의로 고치기보다 PSD 수정을 제안
19. PSD 수정 시 절차: 파일 수정 시각 확인 → 최상위 레이어 목록을 예전과 비교(추가·삭제·이동) → 인덱스 구간(`range`)을 쓰는 씬은 경계 레이어 이름이 같은지 확인하고 번호 보정 → 재추출 → `diff_check` → 웹 스크린샷
18. 제품: 씬 PSD 에 그려진 제품을 그대로 사용 (알라딘 향수 4, 인어공주 5, 라푼젤 5, 신데렐라 3). 이름·소재는 **공식 사이트 표기** (SPEC 7장 표)
20. **2026-11-26 폴더 이동**: PSD 가 프로젝트 옆 `../PSD/` 로 옮겨짐 → `tools/scenes.py` 의 `PSD_DIR`. 복사로 수정 시각이 전부 바뀌어 `check_psd_updates.py` 를 픽셀 비교 방식으로 보강
21. **진행 방식 → tigris 식 스크롤** (2026-11-26): 사용자가 tigris.lorolabs.ai 의 "전체 스크롤 흐름, 화면 고정 확대, 전환 템포"를 선택. 레이아웃·색·서체는 PSD 그대로. 결정 사항:
    - 성 → 게이트 → 컬렉션은 scrub (되감김). 성문은 **확대되며 문 열림** 유지
    - 컬렉션에서 동화별로 **갈라짐** (한 줄로 잇는 안은 사용자가 선택 안 함)
    - 동화: 등장 연출 → 호버·클릭 → **제품 클릭 시 그 자리로 고정 확대** → 상세(스크롤로 제품 전환)
    - 상세 호버 = **다른 각도 사진 전환 + 살짝 떠오름**. 3D 기울기·클릭 줌은 삭제 (겹친다는 제안에 사용자 동의)
    - 인어공주 조개 열림·비눗방울 터뜨리기 삭제, 알라딘 드래그 게이지 삭제
    - 섹션별 세부는 사용자 메모 `세부 인터렉션 구성 내용.txt` → SPEC 6~7장
22. **공식 사이트 제품 사진** (2026-11-26): "다른 각도 사진은 공식 사이트에서 추출" 요청 → kr 공식 사이트(Chrome 으로 접근, 단순 요청은 403)에서 15개 + 신데렐라 로즈 골드 2개 수집, PSD 제품과 동일 제품으로 판단했으나 **인어공주 r2 는 다른 제품이었음** (2026-11-27 발견·교체, 23번). `reference/official/` (assets 와 분리). 향수는 다른 각도가 없어 **꽃 그림 클로즈업**. 신데렐라 더미 → 로즈 골드 2종. 저작물이라 시연용으로만
    - 함정: 향수 "Fleur de Nuit" 한국 표기는 "플레르 드 뉘" ("플뢰르"로 찾으면 안 나옴)
23. **인어공주 (2026-11-27)**: 옆 조개 → 가운데 조개 그림, 이어링 5개 → 공식 사진 한 짝씩, 연기 → 호버한 조개 뒤에만, r2 → 매직 알함브라 파베 (5장 "인어공주")
24. **폴더 다시 이동 (2026-11-27)**: PSD 는 `Downloads/PSD/PSD/PSD`, 프로젝트는 `Downloads/PSD/반클리프 바이브코딩/반클리프 바이브코딩`. `scenes.py` PSD_DIR 를 후보 폴더 탐색으로 바꿈 (2장)

---

## 7. 추출 파이프라인 규칙 · 함정

`tools/extract_config.py` 규칙 키: `id, depth, range, paths, names, within, pivot, rest, exclude, buttons, stars, effect, mirror, unclip, clip, mask` (파일 상단 주석에 설명)

- **클리핑 마스크 함정 (2026-11-27)**: 클리핑된 레이어가 기준 레이어와 다른 부품/조각으로 떨어지면 **아무것도 안 그려진다** (렌더 결과 비어 있음, 또는 빛이 사라짐). 컬렉션 패널 제품·제목, 인어공주 조개 안쪽 빛이 이걸로 사라졌었다
  - 검사: `python tools/extract.py --check-clip` (추출 로그에도 `! ...클리핑 기준 레이어 없이` 경고)
  - 해결 1: 기준 레이어와 같은 부품에 넣기 (인어공주 `shell` + `레이어 25`)
  - 해결 2: 내용을 따로 움직여야 하면 `unclip: True, clip: n` (클리핑 풀고 전체 모양) + `mask: n` 부품(기준 모양, 레이어를 차지하지 않음). 웹 `LayerPlane` 이 스텐실로 mask 모양 안쪽만 그림 (`World` Canvas `stencil: true` 필요). `recompose()`(검수·diff_check)도 같은 규칙
- **사고 기록 (2026-11-27)**: `--check-clip` 을 처음 만들 때 "이전 이미지 삭제"가 검사보다 앞에 있어 **전체 씬 이미지를 지웠다** → 11개 재추출로 복구. 지금은 실제 렌더 직전에만 삭제. 추출 도구에 모드를 추가할 때는 파일을 지우는 코드 위치부터 확인할 것

- **투명한 자리 색 (2026-11-29)**: WebP 손실 압축은 기본으로 완전히 투명한 픽셀의 RGB 를 마음대로(흰색 블록 등) 바꾼다 → 웹에서 패럴랙스로 반 픽셀씩 움직이면 텍스처 보간에 그 색이 섞여 **가장자리에 흰 줄**이 번쩍임 (신데렐라 오른쪽 벽 커튼 사이, 사용자 지적). `extract.py` 가 저장 전 `bleed_alpha()`(투명한 자리를 이웃 색으로 채움) + `exact=True` 로 저장하도록 고침. **2026-11-29 기준 신데렐라만 이 방식으로 재추출** — 다른 씬도 같은 증상이 보이면 재추출하면 됨 (diff_check 영향 없음: 신데렐라 75px)
  - 정지 화면에선 안 보이고 움직일 때만 보임 → `SWEEP="x1,y1,x2,y2,ms,n"` (shots.mjs) 로 마우스를 움직이는 중에 찍어 확인
- **깊이 규칙**: 서로 맞닿는 부품은 반드시 같은 깊이. 다르면 패럴랙스로 이음새가 미끄러진다 (인트로 난간·등불·돌담·지붕이 어긋났던 원인). 깊이 차이는 공중에 뜬 요소(하늘, 패널, 풍등)에만
- **연속 구간 규칙**: 그룹 없이 레이어가 섞인 PSD(인트로 919개)는 **쌓임 순서를 지키는 연속 인덱스 구간**으로만 나눈다. 구간을 건너뛰어 합치면 순서가 뒤바뀐다 (전등 창문이 다리 밑에 깔렸던 원인)
- **이름 중복**: 같은 이름 레이어가 여러 개일 수 있음 → `within` 으로 위치 한정 (알라딘 상세 `모양 30` 이 좌하단 장식에도 있어 구름이 화살표로 딸려 왔던 버그). 추출 로그의 `?` 경고 확인
- **order**: 부품 렌더 순서 = PSD 전체 쌓임 순서(stack index) 최소값. 최상위 인덱스로 하면 같은 그룹 안 부품(시계판/바늘)이 구분 안 됨
- **겹침 순서 자동 분할 (`split_interleaved`)**: 한 부품의 레이어 사이(쌓임 순서)에 다른 부품 레이어가 끼어 있고 영역이 겹치면 그 부품을 아래/위 조각 `<id>`, `<id>__2`, … 로 자동 분할한다. 추출 로그 `~` 줄로 표시.
  예전엔 부품 하나를 한 장으로 합쳐 순서가 틀어졌다 (신데렐라 상세: 화면 전체 어두운 덮개 `레이어 102` 가 배경판에 들어가 호박마차보다 아래 → 호박마차가 밝게 보임 / 알라딘: 램프 몸통 일부가 뚜껑 아래로 깔림).
  → **웹에서 부품을 이름으로 애니메이션할 때는 `<id>` 와 `<id>__N` 조각을 함께 움직여야 한다** (동화 씬 작업 시 주의)
- 텍스트(type) 레이어는 이미지에서 빠지고 JSON texts 로 (폰트명은 psd-tools String 객체라 `str()` 필요)
- 숨김 레이어 제외. 각 PSD 최상단 UUID 이름 smart object(숨김)는 시안 참고용
- 히어로 PSD 2개는 1920×**980**, 나머지 1080
- 검수: `diff_check.py` (인트로는 셰이더로 다시 그리는 별 자리 5,640px 외 0px 차이)
- 웹 화면을 PSD 와 1:1 로 비교하려면 뷰포트 = PSD 크기: 히어로 `VW=1920 VH=980`, 1080 씬 `VW=1920 VH=1080`. 다른 크기에선 배율 = max(화면폭/1920, 화면높이/PSD높이) (cover)
- **설정 파일 일괄 치환 주의**: PowerShell 로 `extract_config.py` 를 치환하다 주석이 쉼표 앞에 들어가 SyntaxError 가 두 번 났다. 고친 뒤 `python -c "import sys; sys.path.insert(0,'tools'); import extract_config"` 로 문법 확인
- 추출 종료 코드 255 는 Pillow deprecation 경고가 stderr 로 나가서이며 실제 오류 아님
- 추출이 도는 중에 config 를 바꾸면 그 실행은 옛 설정을 쓴다 → 끝난 뒤 해당 씬만 다시 추출
- 여러 씬은 병렬 실행 가능 (CPU 12 스레드). 단, 다른 실행을 죽이는 `Stop-Process python` 을 병렬 명령에 넣지 말 것

### 씬별 주요 부품 (assets/layout/*.json)
- intro: sky, stars(별 좌표), clouds, hills, lake(water), deck, castle-door-l/r(피벗 924/1005), castle-door-seam, castle-door-inner, castle, castle-b, bridge, castle-front
- gate: building, pillars, ground, front, door-l/r(피벗 536/1384). 텍스트 2개(DOM)
- collection: hall, panel-watches/fragrance/highjewelry/jewelry, pedestal. 텍스트 3개(DOM)
- cinderella: clock-hand-minute/hour(피벗 960,345 — 11:55 → 12:00 연출용), clock-sparkles, clock-face, clover-1~6, carriage-l/r, wall, room
- aladdin: lamp-lid, lamp, lamp-base, perfume-*(4종+glow), display-1/2/3/6, smoke, stars, cloud-tl, lantern-big/small(진자 피벗), deco, ribbon, sky
- mermaid: jewel-*(5), shell-*-top/base(5개 조개), spot-l/c/r, bubble-1~12, surface, floor, fog, rock-*, sea
- rapunzel: jewel-*(5), lantern-*(+ -sun), smoke, stars, moon, clouds, lake, lake-glow, sky (swirl 제외)
- *-detail: product, nav-prev/next, dots, close(신데렐라 제외), 테마 프레임(case/carpet+tassels/shell/lantern), backdrop. 버튼은 DOM

---

## 8. Next.js 16 · React 19 함정

- **코드 작성 전 `web/node_modules/next/dist/docs/` 해당 문서를 읽는다** (web/AGENTS.md)
- `params` 는 Promise. 페이지에서 `params`/`searchParams` 는 `<Suspense>` 안 컴포넌트에서 await (instant navigation 경고)
- `cacheComponents` 라 `dynamicParams` 사용 불가 → 없는 동화 경로는 soft 404 (200 + noindex)
- 페이지 이동 시 이전 페이지는 `<Activity hidden>` 으로 남는다 (state 유지, effect 정리). 여정 상태(`journey`)도 유지됨
- 브라우저 전용(Three.js, 레이아웃 JSON fetch)은 Client Component 안에서 `dynamic(..., { ssr:false })` (`WorldClient`, `JourneyClient`). 서버에서 `/layout/*.json` 상대 fetch 하면 실패했었음
- React Compiler 린트(eslint react-hooks) 규칙:
  - 훅이 반환한 값(camera, texture, lenis 등) 직접 수정 금지 → useFrame 의 `state.camera`, ref(`ref.current.material`), useTexture onLoad 콜백 사용
  - 렌더 중 `Math.random` 금지 → 인덱스 해시
  - effect 안 동기 setState 금지 → useSyncExternalStore 등
  - 컴포넌트 안에서 모듈 변수(journey) 수정하는 람다 생성 금지 → 이벤트 핸들러/모듈 함수/effect 안에서
  - `contextSafe` 로 감싼 함수를 렌더 중 넘기면 refs 경고 → 타임라인은 effect 안 이벤트 리스너로
- **Lenis**: `autoRaf:false` 이면 GSAP ticker 연결이 필수. 연결은 `useLenis()` 로 인스턴스가 생긴 뒤에 (`SmoothScroll.tsx` 의 `LenisGsapSync`). 처음엔 ref 로 한 번만 시도해 휠 스크롤이 전혀 안 됐었다
- **Tailwind**: git 저장소가 아니라 `.gitignore` 가 안 먹음 → `globals.css` 에 `@source not "../public"` 등. Turbopack 파일 잠금 오류 후 새 클래스가 생성 안 된 적 있음 → 개발 서버 재시작 + `.next` 삭제. 동작에 필수인 크기(트랙 높이 등)는 인라인 style 로
- R3F 포인터: `eventSource=document.body`. 클릭 가능해지기 전부터 위에 있던 마우스는 pointerover 가 다시 안 오므로 `onPointerMove` 로도 호버 처리

---

## 8-0. 저장소·배포 (2026-11-29 사용자 결정)
- GitHub **공개(Public)** 레포 `vca-fairytale-exhibition`, Vercel 배포 **누구나 접속**(포트폴리오용). 공식 사진·브랜드가 들어 있다는 점은 안내 후 사용자가 공개로 결정 (README 에 비공식·저작권 안내)
- 레포: https://github.com/ansthddus01-arch/vca-fairytale-exhibition (브랜치 `main`, 저장소 루트 = 이 폴더)
- 배포: **https://vca-fairytale-exhibition.vercel.app** (Vercel 팀 `ansthddus`, 프로젝트 `vca-fairytale-exhibition`, Root Directory `web`, Next.js, 루트 밖 파일 허용 — 빌드 전 `../assets` 복사)
- GitHub `main`에 커밋을 푸시하면 Vercel이 운영 배포한다. GitHub 커밋의 Vercel 상태가 `success`인지 본 뒤 운영 주소와 변경된 페이지를 확인한다.
- 2026-12-02 운영 배포 기록. `7bfb8d2`에서 컬렉션과 동화 화면 수정분을 배포하고 `/collection` 및 변경된 레이아웃 데이터를 확인했다. `a286d04`에서 신데렐라 01의 시계와 아치 배율을 수정해 재배포했고 운영 `/cinderella` 응답을 확인했다.
- 레포에서 빠지는 것(.gitignore): node_modules·.next·public/assets·layout(빌드 때 생성), tools/_inspect, _archive, reference/official 원본 사진(출처는 manifest.json 에)
- 커밋 작성자 = GitHub 계정명 + GitHub noreply 이메일 (개인 이메일 노출 안 함, 레포 로컬 설정)
- 설치: Git 2.56.1, GitHub CLI 2.104.0 (`C:\Program Files\GitHub CLI\gh.exe`), Vercel CLI 65.16.0 (npm 전역). 사용자 입력창(`!`)에서 쓸 땐 PATH 갱신 먼저: `$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')`
- 운영 컬렉션은 `/collection`에서 확인한다. `/?at=collection`과 `window.__journey`는 개발 환경용이다. 운영에서 성문부터 확인할 때는 실제 스크롤과 입장 버튼을 사용한다.

## 8-1. 어디를 고치면 되나 (2026-11-29 코드 정리 후)

| 하고 싶은 것 | 고칠 곳 |
|---|---|
| 제품 이름·소재·설명 문구 | `web/data/products/<동화>.json` (설명은 줄마다 한 항목. 파일 맨 위 `note` 에 줄 수 규칙) |
| 제품 추가·순서 바꾸기 | 같은 JSON. **씬 제품 순서와 같아야 함** (note 에 어느 씬 파일의 어느 표와 맞추는지 적혀 있음) |
| 제품 사진 새로 만들기 | `tools/prepare_products.py` → `cd web; npm run sync-assets` |
| 상세 버튼·점 색, 사진 상자 위치 | `web/data/detail.ts` |
| 전화 주문 번호·운영시간 | `web/components/detail/PhoneOrderDialog.tsx` 맨 위 |
| 여정 스크롤 길이·템포 | `web/lib/journey.ts` `JOURNEY` |
| 동화 씬 연출 (흔들림·빛·호버) | `web/components/three/<동화>World.tsx` 맨 위 상수 |
| 상세 넘김 속도·사진 자동 전환 간격 | `web/components/detail/DetailClient.tsx` 맨 위 `SLIDE_MS`, `PHOTO_MS` |
| 씬 공용 동작 (클릭 영역·제품 호버/클릭) | `web/components/three/shared.tsx` |

### 코드 정리 기록 (2026-11-29 사용자 "유지보수가 편하도록 코드 정리" → 범위 "프로젝트 전체")
- 원칙: **화면 동작은 그대로**, 구조만 정리. 안 쓰는 파일은 지우지 않고 `_archive/2026-11-29_코드정리/` 로 (README 에 이유)
- 제품 정보: `data/products.ts` 한 파일 → 동화별 JSON 4개 + 화면 설정 `data/detail.ts` 분리. 안 쓰던 `placeholder` 필드 삭제, `tone`·`ref` 는 기록용으로 남김
- 반복 코드: 씬 5개에 복사돼 있던 클릭 영역 재질·부품 찾기·처음 위치·셰이더·제품 호버/클릭 → `components/three/shared.tsx`, `fx/glsl.ts`. 계산 함수(seg·lerp·ease·hash) → `lib/math.ts` (예전엔 여정 상태 파일에 섞여 있었음)
- 상세: 장바구니·전화 주문 버튼 → `DetailCta.tsx`, 전화 주문 팝업 → `PhoneOrderDialog.tsx`
- 도구: `prepare_products.py` 에서 안 쓰던 그림자 제거 함수 삭제, 설명 갱신. 낡은 `tools/shot.ps1` → 보관
- 오래된 주석(없는 스크립트 경로, "약 3초" 등) 바로잡음
- 검사: tsc·eslint·pyflakes 통과, 10개 화면 + 씬 클릭 4개 + 전화 주문·장바구니 실제 클릭 확인
- 장바구니 토스트("장바구니에 담았습니다")가 상세 버튼 위에 겹쳐 나타남 → 사용자 요청으로 **토스트 삭제** (담기 카운트는 유지)
- 알라딘 씬 "램프를 클릭하세요!" 안내 추가 (사용자 요청, SPEC 6-6) — PSD 에 없는 글씨지만 사용자 지정. 글씨는 투명도만

## 9. 다음 할 일 (SPEC 9장 순서)

1. ~~재추출~~ ✅ 2026-11-27
2. ~~여정 스크롤 재작업~~ ✅ 2026-11-27 → 사용자 피드백(템포·길이) 반영, 컬렉션 heirest 호버 구현
3. ~~제품 사진~~ ✅ 4개 동화 모두
4. **동화 씬 + 상세**: ✅ 라푼젤 → ✅ 인어공주 → ✅ 알라딘 → ✅ 신데렐라 (설명 문구 정리 남음). 공용 효과(StarField, water)는 `extract_config` 에 `stars` / `effect` 만 추가하면 재사용 (신데렐라 계단 윤슬도 water 응용). Python 없으면 웹에서 `effect` 지정(인어공주 방식)
   - 인어공주 남은 것: 02 이어링 한 짝 PSD 반영, 상세 비눗방울(배경에서 추출 필요), 1906×925 점 위치 사용자 확인
4-1. **환경 복구**: ✅ Python·npm·sync-assets·shots·check-journey (2026-11-29)
4-2. **남은 것 (2026-11-29 점검)**: 인어공주_02 한 짝 PSD 수정본(사용자) → 재추출 / 인어공주 상세 비눗방울 / ~~인어공주 상세 점 위치~~ ✅ 11-30 / 공용 UI·사운드·Rive·Lottie(디자인·파일 없음) / 성능·모바일 가로 점검
4-3. **2026-12-02**: 복구분과 이번 수정분을 GitHub `main`에 반영하고 Vercel 운영 배포를 확인했다. PSD를 다시 추출할 때는 `check_psd_updates.py`로 최신 여부를 확인하고, 별도 웹 버튼을 쓰는 화면의 PSD 뒤로가기 그림이 배경에 들어가지 않도록 추출 규칙을 확인한다.
4-4. **2026-12-02 저녁**: 사용자가 신데렐라_02·알라딘_02 PSD 의 X 를 오른쪽 위 모서리로 옮기고 키움(1809~1850, 70~113 = 41×43, 라푼젤02 와 같은 자리). 신데렐라_02 에 뒤로가기 그룹 추가 → `extract_config` close `within` 변경·back 제외, 두 상세 재추출(diff_check: X 자리 차이 0, 남은 차이는 제외한 뒤로가기·버튼뿐), 웹 `CloseButton` 41×43·오른쪽 70·위 70. 1920×1080 디자인 비교 `tools/_inspect/X_디자인_웹_비교.png`. 이 PC 에 Python 3.13.17 + psd-tools 1.27.0 재설치(Git 은 없음)
5. SPEC 10장 TODO: 제품 설명 문구, 공용 UI, Rive/Lottie, 사운드
