"""PSD 구조 조사: 미리보기 PNG + 레이어 트리(텍스트 폰트 포함)를 tools/_inspect/ 에 저장.

사용법: python tools/inspect_psd.py [slug ...]   (생략 시 전체)
"""
import sys
from pathlib import Path

from psd_tools import PSDImage

from scenes import SCENES, psd_path

OUT = Path(__file__).resolve().parent / "_inspect"
OUT.mkdir(exist_ok=True)


def text_info(layer):
    try:
        fonts = [f.get("Name") for f in layer.resource_dict["FontSet"]]
        runs = layer.engine_dict["StyleRun"]["RunArray"]
        styles = []
        scale = 1.0
        if layer.transform:
            scale = float(layer.transform[3])  # yy scale
        for r in runs:
            sd = r["StyleSheet"]["StyleSheetData"]
            size = float(sd.get("FontSize", 0)) * scale
            font = fonts[int(sd.get("Font", 0))] if fonts else "?"
            color = sd.get("FillColor", {}).get("Values")
            if color is not None:
                a, rr, g, b = [float(v) for v in color]
                color = "#%02x%02x%02x" % (round(rr * 255), round(g * 255), round(b * 255))
            styles.append(f"{font} {size:.1f}px {color} track={sd.get('Tracking', 0)}")
        return " | ".join(dict.fromkeys(styles))
    except Exception as e:  # noqa: BLE001
        return f"(text info error: {e})"


def walk(group, depth, lines):
    for layer in reversed(list(group)):  # 위 레이어부터
        vis = "" if layer.visible else " (hidden)"
        b = layer.bbox
        ind = "  " * depth
        if layer.is_group():
            lines.append(f"{ind}[G] {layer.name}{vis}  bbox={b}")
            walk(layer, depth + 1, lines)
        else:
            extra = ""
            if layer.kind == "type":
                extra = f'  "{layer.text.strip()[:60]}"  {text_info(layer)}'
            blend = getattr(layer, "blend_mode", None)
            blend = f" blend={blend.name}" if blend is not None and blend.name != "NORMAL" else ""
            op = f" op={layer.opacity}" if layer.opacity != 255 else ""
            lines.append(f"{ind}- {layer.name} [{layer.kind}]{vis} bbox={b}{blend}{op}{extra}")


def main(slugs):
    for slug in slugs:
        path = psd_path(slug)
        print(f"== {slug}: {path.name}", flush=True)
        psd = PSDImage.open(path)
        lines = [f"{path.name}  {psd.width}x{psd.height}"]
        walk(psd, 0, lines)
        (OUT / f"{slug}.tree.txt").write_text("\n".join(lines), encoding="utf-8")
        img = psd.topil()  # 저장된 병합 이미지 (빠름)
        if img is not None:
            img = img.convert("RGB")
            img.thumbnail((1280, 1280))
            img.save(OUT / f"{slug}.png")
        print(f"   layers={len(lines) - 1}", flush=True)


if __name__ == "__main__":
    main(sys.argv[1:] or list(SCENES))
