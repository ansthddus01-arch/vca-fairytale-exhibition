import type { CSSProperties } from "react";
import { assetUrl, type LayoutText } from "@/lib/scene-layout";

/** PSD 폰트명 → CSS (Pretendard 굵기, 마루 부리) */
function fontStyle(font = ""): CSSProperties {
  if (font.startsWith("MaruBuri")) {
    return { fontFamily: "var(--font-maruburi), serif", fontWeight: font.includes("Bold") ? 700 : 400 };
  }
  const weights: Record<string, number> = {
    Thin: 100, ExtraLight: 200, Light: 300, Regular: 400, Medium: 500, SemiBold: 600, Bold: 700, ExtraBold: 800, Black: 900,
  };
  const w = Object.entries(weights).find(([k]) => font.endsWith(`-${k}`))?.[1] ?? 400;
  return { fontFamily: "var(--font-pretendard), sans-serif", fontWeight: w };
}

/** PSD 텍스트 레이어를 같은 위치·크기·폰트로 렌더 */
export default function StageText({
  t,
  as: Tag = "p",
  className = "",
  style,
  ...rest
}: {
  t: LayoutText;
  as?: "p" | "h1" | "h2" | "span";
  className?: string;
  style?: CSSProperties;
} & React.HTMLAttributes<HTMLElement>) {
  const [x1, y1, x2, y2] = t.bbox;
  if (t.file) {
    return (
      <Tag {...rest} className={`absolute ${className}`} style={{ left: x1, top: y1, width: x2 - x1, height: y2 - y1, ...style }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={assetUrl(t.file)} alt={t.text.replace(/\s+/g, " ")} draggable={false} className="h-full w-full" />
      </Tag>
    );
  }
  const lines = t.text.split("\n").length;
  const size = t.size ?? 16;
  const align = t.align ?? "left";
  // bbox 는 글자 잉크 영역 → 정렬 기준점에 맞춰 넉넉한 박스로 배치
  const pad = 80;
  const left = align === "center" ? x1 - pad : align === "right" ? x1 - pad * 2 : x1;
  const width = x2 - x1 + (align === "left" ? pad : pad * 2);
  const lineHeight = lines > 1 ? (y2 - y1 + size * 0.3) / lines : size * 1.3;

  return (
    <Tag
      {...rest}
      className={`absolute whitespace-nowrap ${className}`}
      style={{
        left,
        top: y1 - (lineHeight - size) / 2 - size * 0.12,
        width,
        fontSize: size,
        lineHeight: `${lineHeight}px`,
        color: t.color,
        letterSpacing: `${(t.tracking ?? 0) / 1000}em`,
        textAlign: align,
        ...fontStyle(t.font),
        ...style,
      }}
    >
      {/* 줄마다 블록으로 (SplitText 가 줄바꿈 문자를 없애지 않도록) */}
      {t.text.split("\n").map((line, i) => (
        <span key={i} className="block">
          {line}
        </span>
      ))}
    </Tag>
  );
}
