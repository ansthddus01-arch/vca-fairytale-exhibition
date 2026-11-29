# Van Cleef & Arpels — 동화 전시관 (포트폴리오)

반클리프 아펠 × 신데렐라·알라딘·인어공주·라푼젤을 주제로 한 인터랙티브 웹 전시관.
PSD 디자인을 레이어 단위로 추출해 **Next.js 16 + Three.js(2.5D) + GSAP + Lenis** 로 재현했습니다.

> **안내** — 개인 포트폴리오 작업이며 Van Cleef & Arpels 와 관련 없는 비공식 사이트입니다.
> 제품 사진·제품명·브랜드는 Van Cleef & Arpels 의 저작물·상표이며 시연 목적으로만 사용했습니다. 판매·주문 기능은 동작하지 않습니다(전화번호 등은 더미).

## 구성
| 폴더 | 내용 |
|---|---|
| `web/` | Next.js 사이트 (배포 대상) |
| `assets/` | PSD 에서 추출한 부품 이미지·좌표 JSON (빌드 때 `web/public` 으로 복사) |
| `tools/` | PSD 추출·검수, 공식 사진 정리 도구 (Python) |
| `reference/official/manifest.json` | 사용한 공식 사이트 사진의 출처 |
| `SPEC.md` / `CLAUDE.md` | 화면별 스펙 / 작업 기록·규칙 |

## 실행
```bash
cd web
npm ci
npm run dev        # http://localhost:3000  (assets → public 자동 복사)
npm run build      # 배포용 빌드
```

## 배포 (Vercel)
- Root Directory: `web` (빌드 전 `../assets` 를 복사하므로 저장소 전체가 필요)
- Framework: Next.js, 기본 빌드 명령
