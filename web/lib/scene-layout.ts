// tools/extract.py 가 만든 public/layout/<slug>.json 타입과 로더
import sceneProducts from "@/data/scene-products.json";
import titleOverrides from "@/data/title-overrides.json";

export type LayoutPart = {
  id: string;
  file: string; // "<slug>/<id>.webp" (public/assets 기준)
  x: number;
  y: number;
  w: number;
  h: number;
  depth: number; // 0 = 기준면, 음수 = 뒤
  order: number; // PSD 쌓임 순서 (렌더 순서)
  layers: number;
  pivot?: [number, number];
  /** 셰이더 효과 ("water" = 물결) */
  effect?: "water";
  /** water 반짝임 세기 (기본 0.45). 웹에서만 지정 (인어공주 물결 = 0) */
  glint?: number;
  /** (웹에서만 지정) 캔버스 전체를 덮는 판의 3% 여유 확대를 끌 때 false — 다른 부품과 맞닿는 그림(신데렐라 room)은 키우면 어긋남 */
  bleed?: boolean;
  /** 이미지에서 지운 별 [x, y, 반지름, 밝기] (PSD 픽셀) → StarField 로 반짝임 */
  stars?: [number, number, number, number][];
  /** 마스크 부품 번호: 화면에 그리지 않고 모양만 스텐실에 찍는다 (컬렉션 패널 뒷판 모양) */
  mask?: number;
  /** 같은 번호 mask 모양 안쪽에만 그린다 (PSD 클리핑 마스크 재현, 안쪽 내용이 움직여도 틀 밖으로 안 나감) */
  clip?: number;
  /** (웹) 공식 사진으로 바꾸며 상자를 사방 pad px 넓힘 — 원래 PSD 상자는 x+pad … (향수병, 2026-11-30) */
  pad?: number;
};

export type LayoutText = {
  file?: string;
  id: string;
  text: string;
  bbox: [number, number, number, number];
  path: string;
  font?: string;
  size?: number;
  color?: string;
  tracking?: number;
  leading?: number | null;
  align?: "left" | "right" | "center";
};

export type SceneLayout = {
  scene: string;
  source: string;
  width: number;
  height: number;
  parts: LayoutPart[];
  texts: LayoutText[];
};

const cache = new Map<string, Promise<SceneLayout>>();

/**
 * 씬 제품 그림 → 공식 사이트 사진 (사용자 원칙 "제품 이미지는 모두 공식 사이트에서", 2026-11-29).
 * 표는 tools/prepare_scene_products.py 가 만든다. 부품 자리·크기는 PSD 그대로, 이미지 파일만 바꿈
 */
type Swap = string | { file: string; pad: number }; // pad: 공식 사진 캔버스가 PSD 부품보다 사방 pad px 넓음 (향수병)
const OFFICIAL_SWAP = sceneProducts as unknown as Record<string, Record<string, Swap>>;
const applySwap = (q: LayoutPart, s: Swap): LayoutPart =>
  typeof s === "string" ? { ...q, file: s } : { ...q, file: s.file, x: q.x - s.pad, y: q.y - s.pad, w: q.w + 2 * s.pad, h: q.h + 2 * s.pad, pad: s.pad };

/**
 * 컬렉션 패널 제목 투시를 "Jewelry" 기준으로 다시 그린 이미지 (2026-11-30 사용자 요청). 표는 tools/align_collection_titles.py 가 만든다.
 * 이미지와 상자(x·y·w·h)를 통째로 바꿈 (깊이·순서·클리핑은 PSD 그대로)
 */
const TITLE_OVERRIDES = titleOverrides as unknown as Record<string, Record<string, { file: string; x: number; y: number; w: number; h: number }>>;

/**
 * 히어로_01 왼쪽 낮은 담벼락 (2026-12-01 사용자 지시 "오른쪽 담벼락 성 레퍼런스로 왼쪽도 맞춰줘" — PSD 디자인과 일부러 다르게).
 * PSD 는 오른쪽 담벼락만 성 날개 앞(날개 아래를 가림), 왼쪽 담벼락은 날개 뒤에서 x 646 에 끝남.
 * 왼쪽 담벼락 전체(x 0~802)를 오른쪽 담벼락을 성 가운데(x 960) 기준 좌우로 뒤집은 그림으로 바꿈 (tools/make_intro_wall.py —
 * 일부만 붙였더니 원래 왼쪽 담벼락과 색·높이가 달라 이음매가 보였음). PSD 에서 왼쪽 담벼락보다 위였던 기둥·덤불·물가는 그림 안에 다시 그려 앞뒤 관계 유지.
 * 쌓임 순서 500 = 성(89)보다 위, 물가 띠(571)·다리·앞 덤불·등(719)보다 아래
 */
// (담벼락은 9px 오른쪽으로 — 윗선이 성 가운데 기둥에 붙게, 사용자 "얇은 담벼락을 오른쪽으로 살짝 더 옮겨서 비어있지 않게")
const INTRO_WALL_L: LayoutPart = { id: "wall-l", file: "intro/wall-l.webp", x: 0, y: 712, w: 811, h: 78, depth: 0, order: 500, layers: 5 };

/**
 * 히어로_02 왼쪽 낮은 담벼락 (2026-12-01 사용자 지시 "히어로02도 오른쪽 성 참고해서 왼쪽 성 수정해줘" — PSD 디자인과 일부러 다르게).
 * PSD 는 오른쪽 담벼락만 성 기둥 위(기둥 아래를 가림), 왼쪽은 기둥 아래. tools/make_gate_wall.py 가 PSD 안에 오른쪽 담벼락을 뒤집은 레이어를
 * 왼쪽 성 기둥 바로 위에 끼워 다시 렌더하고 달라진 픽셀만 뽑음 (앞 덤불·빛 효과는 디자인 쌓임 그대로).
 * 쌓임 순서 152.5 = 건물(0) 위, 앞 기둥(153)·바닥(170)·앞 장식(180)·문 아래
 */
const GATE_WALL_L: LayoutPart = { id: "wall-l", file: "gate/wall-l.webp", x: 0, y: 645, w: 537, h: 125, depth: 0, order: 152.5, layers: 5 };

/** 상세 닫기(X) 그림 = 신데렐라02 PSD 의 클로버 X (assets/layout/cinderella-detail.json close: 35×34) — 2026-11-30 알라딘 X → 신데렐라 X 로 바꿈 (사용자) */
const CLOSE_ICON = { file: "cinderella-detail/close.webp", w: 35, h: 34 };

/**
 * 보드 통째로 옮기기 [dx, dy] (PSD px) — 2026-12-02 사용자 지시 "보드를 클로버 전시대 쪽으로 옮겨서 전시대 위쪽 끊긴 부분이 보이지 않게 가려줘"
 * (PSD 디자인과 일부러 다름: 디자인도 보드 아래 작은 유리 전시대 윗끝이 보드 옆으로 삐져나와 잘려 보임). 보드의 모든 부품(-mask·-deco·-title·-product·-light·__2) 같이
 */
const PANEL_SHIFT: Record<string, Record<string, [number, number]>> = {
  collection: { "panel-highjewelry": [30, 0], "panel-jewelry": [-16, 0] },
};

export function loadLayout(slug: string): Promise<SceneLayout> {
  let p = cache.get(slug);
  if (!p) {
    p = fetch(`/layout/${slug}.json`).then(async (r) => {
      if (!r.ok) throw new Error(`layout ${slug}: ${r.status}`);
      const layout = (await r.json()) as SceneLayout;
      const swap = OFFICIAL_SWAP[slug];
      if (swap) layout.parts = layout.parts.map((q) => (swap[q.id] ? applySwap(q, swap[q.id]) : q));
      // 상세 닫기(X) = 신데렐라02 클로버 X 로 통일 (2026-11-30 사용자 요청). 자리(가운데)는 각 PSD 그대로, 그림·크기만
      if (slug.endsWith("-detail"))
        layout.parts = layout.parts.map((q) =>
          q.id === "close" ? { ...q, file: CLOSE_ICON.file, x: q.x + q.w / 2 - CLOSE_ICON.w / 2, y: q.y + q.h / 2 - CLOSE_ICON.h / 2, w: CLOSE_ICON.w, h: CLOSE_ICON.h } : q,
        );
      // 원 안 꺾쇠 화살표(신데렐라02·인어공주02 같은 그림) = 선명하게 다시 그린 그림 (2026-11-30 사용자 "화살표 끝이 이상").
      // PSD 48px 그림은 키우면 꺾인 끝이 뭉개지고 꺾쇠가 1~2px 비켜 있었음. 자리·크기는 PSD 그대로 (tools/make_nav_arrows.py)
      if (slug === "cinderella-detail" || slug === "mermaid-detail")
        layout.parts = layout.parts.map((q) => (q.id === "nav-prev" || q.id === "nav-next" ? { ...q, file: `ui/${q.id}.webp` } : q));
      if (slug === "intro") layout.parts = [...layout.parts, INTRO_WALL_L];
      if (slug === "gate") layout.parts = [...layout.parts, GATE_WALL_L];
      const titles = TITLE_OVERRIDES[slug];
      if (titles) layout.parts = layout.parts.map((q) => (titles[q.id] ? { ...q, ...titles[q.id] } : q));
      const shift = PANEL_SHIFT[slug];
      if (shift)
        layout.parts = layout.parts.map((q) => {
          const k = Object.keys(shift).find((pre) => q.id === pre || q.id.startsWith(pre + "-") || q.id.startsWith(pre + "__"));
          return k ? { ...q, x: q.x + shift[k][0], y: q.y + shift[k][1] } : q;
        });
      return layout;
    });
    cache.set(slug, p);
  }
  return p;
}

export const assetUrl = (file: string) => `/assets/${file}`;

/**
 * 화면 채우기 (2026-12-01 사용자 "요소를 꽉 채워줘. cover 로, 단 중요한 제품 나열되는 받침대는 확대하지 말고 배경 요소들만 확대해서 채워").
 * 화면 비율이 디자인과 달라 남는 곳은 여기 적은 **배경 부품만** 키워서 채운다 (components/three/Fill.tsx, lib/stage.ts fillScale).
 * 여기 없는 부품(제품·받침대·전시대·패널·프레임)은 디자인 배율 그대로.
 *   bg: 부품 id (`<id>__2` 같은 조각도 함께)
 *   anchor: 배경을 키우는 기준점 (PSD px) — 제품이 놓인 바닥 근처로 두면 배경과 받침대가 덜 어긋난다
 *   margin: 패럴랙스 여유를 둘지 (상세는 패럴랙스가 꺼져 있어 false)
 * 히어로_01·02 는 제품이 없어 통째로 cover (lib/stage.ts FRAME_HERO)
 */
export const FILL: Record<
  string,
  // (intro = 히어로_01 — 아래 표 맨 위)
  {
    bg: string[];
    anchor: [number, number];
    margin: boolean;
    /** 원래 크기 사본을 위에 겹칠 배경 id (디자인 영역 안은 디자인 그대로, 빈 쪽 가장자리만 섞음) */
    keep?: string[];
    /** 넓은 화면의 양옆 빈 곳 = 배경(bg)을 디자인 끝에서 거울처럼 뒤집어 이어 붙임 (키운 그림이 겹쳐 보이지 않게). 세로로 긴 화면은 keep 방식 */
    mirror?: boolean;
    /** 가로 화면은 원본 레이어를 그대로 그리고, 세로 화면의 위쪽만 채운다. */
    fillTallOnly?: boolean;
    /** 세로로 긴 화면에서도 거울 방식 (장면 전체 cover 라 빈 곳이 없고 패럴랙스 여유만 필요할 때 — 신데렐라) */
    mirrorAlways?: boolean;
    /** 윗부분을 늘 부드럽게 사라지게 할 부품 (디자인 맨 위에서 잘린 그림 — 위가 보이면 잘린 선이 드러남) */
    fadeTop?: string[];
    /**
     * 키운 배경에서 지울 원 [x, y, 반지름] (PSD px) + 그 자리를 덮을 같은 그림의 무늬 없는 곳 [x, y] (patch)
     * — 키운 배경 속 로고가 빈 곳에 하나 더 보이지 않게
     */
    holes?: [number, number, number][];
    patchFrom?: [number, number][];
    /** 세로로 긴 화면에서만 윗부분을 부드럽게 (맨 위에 매달린 장식·위끝이 잘린 구름·연기) */
    fadeTall?: string[];
    /** 좁고 세로로 긴 화면에서만 위끝을 부드럽게 처리하는 레이어. */
    fadeNarrow?: string[];
    /**
     * 세로로 긴 화면에서 위 빈 곳을 채울 키운 배경 (이것만). 없으면 bg 전부.
     * 알라딘: 달·언덕이 든 하늘 조각까지 키우면 위 빈 곳에 달이 하나 더 보였음 → 무늬 없는 하늘·별만
     */
    tallBg?: string[];
    /** keep 을 세로로 긴 화면에서만 (넓은 화면은 키운 배경만) */
    keepTall?: boolean;
    /** 거울 방식일 때 디자인 윗끝 위(위 거울 사본)를 위로 갈수록 어둡게 — 뒤집힌 깃발 클로버가 하나 더 보이지 않게 (컬렉션) */
    topShade?: boolean;
  }
> = {
  // 히어로_01 (2026-12-01 사용자 "마우스 좌·우로 움직일 때 공간이 비어. 성 제외 배경요소들을 조절해서 비지 않게"):
  //   화면 끝에 닿는 배경(하늘·별·구름·호수·물가)만 패럴랙스 여유만큼(약 3%) 키움. 성·다리·앞 장식·언덕(이미 화면보다 넓음)은 그대로 → 성문 높이 기준
  //   → 2026-12-01 다시: 3% 키운 물가 띠(작은 나무·덤불)가 성 날개를 더 가리고(사용자 "앞 성을 가림"), 마우스 끝에선 왼쪽 끝이 비었음
  //     → 키우지 않고 거울 이어 붙이기 (히어로는 cover 라 빈 곳 없이 마우스 여유만 필요 → mirrorAlways). 모든 부품이 디자인 자리 그대로
  //   다리·가운데 길(bridge·deck)도 (2026-12-01 "반응형일 때 하단 길이 들떠" — 길 그림이 디자인 아래 끝에서 끝나 마우스를 아래로 내리면 밑이 비었음)
  intro: {
    bg: ["sky", "stars", "clouds", "hills", "lake", "castle-b", "castle-front", "bridge", "deck"],
    anchor: [960, 700],
    margin: true,
    mirror: true,
    mirrorAlways: true,
  },
  // 홀 배경·바닥. 패널 4개와 가운데 받침대(클로버·나비·연기 띠)는 그대로 → 받침대 아래 바닥 원 기준.
  // keep (2026-12-01 사용자 "기둥이 사라지고, 클로버 모양이랑 클로버 아래 텍스트 간격이 디자인과 안 맞아"): 홀 그림에 기둥·로고 클로버가 들어 있어
  //   통째로 키우면 기둥이 밖으로 밀리고 로고가 글씨에서 떨어졌음 → 디자인 영역은 원래 크기 홀, 키운 홀은 바깥 빈 곳만
  //   holes: 키운 홀 속 로고 클로버(디자인 950~1004, 221~278)는 지우고 같은 높이 오른쪽 무늬 없는 유리(1068,250 — 밝기 비슷)로 덮음
  //   — 세로로 긴 화면 위 빈 곳에 로고가 하나 더 보였음 (아래 글씨 자리 유리는 더 어두워 둥근 얼룩이 보였음)
  //   mirror: 넓은 화면 양옆 = 홀을 디자인 끝에서 거울처럼 이어 붙임 (키운 홀을 섞었더니 깃발·기둥이 겹쳐 보였음 — 사용자 캡처)
  collection: {
    bg: ["hall"],
    anchor: [977, 860],
    margin: true,
    keep: ["hall", "hall__2"],
    mirror: true,
    // 세로로 긴 화면도 거울 (2026-12-02 "클로버 천막이 두개로 보여" — 키운 홀의 깃발이 위 빈 곳에 하나 더 보였음).
    // 화면 맞춤(lib/stage.ts FRAME_COLL)이 높이에 거의 맞춰 위 빈 곳은 아주 좁음 → 디자인 윗끝(천장·깃발 끈)만 이어짐
    mirrorAlways: true,
    topShade: true,
    holes: [[977, 250, 50]],
    patchFrom: [[1068, 250]],
  },
  // 방(벽·계단·난간) 전체 + 난간 기둥 클로버·깃발 호박마차(방 그림에 붙어 있음). 시계는 그대로 → 시계 가운데 기준(시계가 벽 원 안에 그대로)
  // (세로로 긴 화면은 장면 전체 cover — CinderellaWorld frame.fit "coverTall")
  cinderella: {
    bg: ["room", "clover-1", "clover-2", "clover-3", "clover-4", "clover-5", "clover-6", "carriage-l", "carriage-r"],
    anchor: [960, 345],
    margin: true,
  },
  // 하늘·구름·별 + 아래 양쪽 모서리 덤불. 램프·바위 전시대·향수·전등은 그대로 → 화면 아래(바닥) 기준.
  // keep (2026-12-01 사용자 "알라딘01 반응형이랑 브라우저 웹 크기로 볼 때 배경 요소가 안 맞네" — 키운 언덕·구름·덤불이 램프 바위·전시대와 어긋났음):
  //   디자인 영역 안은 원래 크기 배경 그대로, 키운 배경은 바깥 빈 곳만. 전등은 키우지 않고 세로로 긴 화면에서만 사슬 위끝을 부드럽게
  //   바위 전시대(display-N)도 같은 방식 — 디자인 영역은 원래 크기, 바깥은 키운 바위가 이어져 오른쪽 끝 잘린 면이 안 보이게. 원형 받침대(-disc)는 그대로
  aladdin: {
    bg: ["sky", "cloud-tl", "stars", "deco-bl", "deco-br", "display-1", "display-2", "display-3", "display-6", "lamp-base"],
    anchor: [960, 1000],
    margin: true,
    keep: ["sky", "sky__2", "cloud-tl", "stars", "deco-bl", "deco-br", "display-1", "display-2", "display-2__2", "display-3", "display-6", "display-6__2", "lamp-base"],
    // 가로 화면은 AladdinWorld의 coverWide 프레임으로 원본 레이어를 화면 끝까지 표시한다.
    fillTallOnly: true,
    // 세로로 긴 화면 (2026-12-01 "반응형일 때 달이랑 연기 부분이 끊겨있고 달이 두개"): 위 빈 곳 = 무늬 없는 하늘·별만 키워 채움,
    // 위끝이 잘린 그림(왼쪽 위 구름 cloud-tl, 램프 연기 smoke, 금빛 가루 ribbon, 전등 사슬)은 위로 갈수록 부드럽게
    tallBg: ["sky", "stars"],
    // (기본 하늘 sky 도 — 원래 크기 하늘 위끝(진한 남색)과 키운 하늘이 만나는 가로선이 보였음)
    fadeTall: ["sky", "cloud-tl", "smoke", "ribbon"],
    fadeNarrow: ["lantern-small", "lantern-big"],
  },
  // 바다·빛줄기·수면·모래·양옆 바위·물방울. 조개(받침 포함)·이어링·조개 뒤 연기는 그대로 → 조개 바닥 높이 기준
  mermaid: {
    bg: ["sea", "floor", "spot-c", "spot-l", "spot-r", "surface", "rock-l", "rock-r", "rock-bl", "rock-br",
      ...Array.from({ length: 12 }, (_, i) => `bubble-${i + 1}`)],
    anchor: [960, 900],
    margin: true,
    // 넓은 화면 = 거울 이어 붙이기 (키우면 디자인 비율에서도 빛줄기·바위가 3% 어긋났음). 세로로 긴 화면 = 디자인 영역은 원래 크기,
    // 위 빈 곳은 바다만 키워 채우고 위끝이 잘린 빛줄기·수면·양옆 바위는 위로 갈수록 부드럽게 (2026-12-01 디자인 대조 점검)
    mirror: true,
    keep: ["sea", "sea__2", "floor", "spot-c", "spot-l", "spot-r", "surface", "rock-l", "rock-r", "rock-bl", "rock-br",
      ...Array.from({ length: 12 }, (_, i) => `bubble-${i + 1}`)],
    tallBg: ["sea"],
    fadeTall: ["sea", "spot-c", "spot-l", "spot-r", "surface", "rock-l", "rock-r"],
  },
  // 밤하늘·별·구름·달·넓은 연기·호수 + 수평선 빛 번짐(lake-glow — 호수와 따로 두면 수평선 위로 떠 보였음). 풍등·펜던트·빛기둥은 그대로
  // → 수평선 기준 (세로로 긴 화면에서 호수가 화면 아래로 밀려나지 않게)
  // 호버 빛기둥은 화면 맨 위까지 늘림 (RapunzelWorld — 세로로 긴 화면도). fadeTop: 위 연기 조각은 디자인 맨 위에서 잘린 그림이라 위끝을 부드럽게
  rapunzel: {
    bg: ["sky", "stars", "clouds", "moon", "smoke", "lake", "lake-glow"],
    anchor: [960, 826],
    margin: true,
    fadeTop: ["wisp-top"],
    // 세로로 긴 화면은 수평선을 유지하고 위쪽만 밤하늘로 채운다.
    keepTall: true,
    keep: ["sky", "stars", "clouds", "moon", "smoke", "lake", "lake-glow"],
    tallBg: ["sky", "stars"],
    fadeTall: ["sky", "clouds"],
  },
  // 상세: 뒷배경만. 기준 = 프레임이 놓인 바닥 (양탄자는 떠 있어 가운데).
  // keep (2026-12-01 사용자 "인어공주02 텍스트 위치가 디자인과 달라", "라푼젤02 전등이 위로 올라가 가려짐"):
  //   상세 뒷배경 그림에는 조개 받침 바위·라푼젤 전등까지 한 장으로 들어 있어, 통째로 키우면 글씨·제품과의 관계가 디자인과 달라졌음
  //   → 디자인 영역 안은 원래 크기 뒷배경을 그대로 겹치고(가장자리 120px 에서 부드럽게 사라짐), 키운 뒷배경은 바깥 빈 곳만 채움
  //   keep = 원래 크기로 겹칠 부품 id (정확히 이 id 만 — 신데렐라 backdrop__2 는 위에 덮는 어두운 층이라 겹치면 두 번 어두워졌음.
  //   신데렐라 호박마차는 원래 크기 배경의 깃발에 붙어 있어야 해서 키우지 않음)
  //   mirror: 넓은 화면 양옆 = 거울 이어 붙이기 (키운 뒷배경을 섞으면 깃발·기둥·산호가 겹쳐 보였음 — 컬렉션과 같은 문제)
  "aladdin-detail": { bg: ["backdrop"], anchor: [960, 540], margin: false },
  "cinderella-detail": { bg: ["backdrop", "carriage-l", "carriage-r"], anchor: [960, 1041], margin: false },
  // 인어공주02 (2026-12-02 사용자 "좌우 요소들을 복사 붙여넣기해서 좌우반전한 걸로 되어 있어 … 배경요소를 꼭 똑같이"): 거울·원래 크기 겹침 없이
  //   배경 그림(PSD 한 장)만 조개 받침 바위 기준으로 키움 → 디자인 배경 그대로(조금 크게), 조개·제품·글씨·버튼은 디자인 자리·크기 그대로
  //   세로로 긴 화면은 높이 맞춤(lib/stage.ts detailFrame) + 남은 위 빈 곳만 원래 크기 배경 위로 부드럽게 (keepTall)
  "mermaid-detail": { bg: ["backdrop"], anchor: [960, 650], margin: false, keep: ["backdrop"], keepTall: true },
  "rapunzel-detail": { bg: ["backdrop"], anchor: [960, 910], margin: false },
};

/** 이 부품이 화면 채우기 배경인지 (`<id>__2` 조각 포함) */
export function isFillBg(slug: string, id: string) {
  return !!FILL[slug]?.bg.includes(id.replace(/__\d+$/, ""));
}
