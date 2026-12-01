// 라우트 ↔ 씬(추출 슬러그) 매핑

export const TALES = ["cinderella", "aladdin", "mermaid", "rapunzel"] as const;
export type Tale = (typeof TALES)[number];

export const TALE_LABEL: Record<Tale, string> = {
  cinderella: "신데렐라",
  aladdin: "알라딘",
  mermaid: "인어공주",
  rapunzel: "라푼젤",
};

/** 컬렉션 패널 → 동화 (SPEC 6-3 기본값) */
export const PANEL_TO_TALE: Record<string, Tale> = {
  "panel-watches": "cinderella",
  "panel-fragrance": "aladdin",
  "panel-jewelry": "mermaid",
  "panel-highjewelry": "rapunzel",
};

export type SceneSlug =
  | "intro"
  | "gate"
  | "collection"
  | Tale
  | `${Tale}-detail`;

export function isTale(v: string): v is Tale {
  return (TALES as readonly string[]).includes(v);
}

/** 현재 경로에서 3D 월드가 그릴 씬 */
export function sceneFromPath(pathname: string): SceneSlug {
  const [first, second] = pathname.split("/").filter(Boolean);
  if (first === "collection") return "collection";
  if (first && isTale(first)) return second === "detail" ? `${first}-detail` : first;
  return "intro";
}
