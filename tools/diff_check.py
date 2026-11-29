"""부품 재합성 vs PSD 원본 픽셀 비교.

사용법: python tools/diff_check.py <slug>
결과: tools/_inspect/<slug>_diff.png (차이 나는 곳을 빨갛게 표시), 차이 영역 bbox 목록 출력
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
slug = sys.argv[1]
layout = json.loads((ROOT / "assets" / "layout" / f"{slug}.json").read_text(encoding="utf-8"))
W, H = layout["width"], layout["height"]

ref = Image.open(ROOT / "assets" / slug / "_reference.webp").convert("RGB")
from extract import recompose  # noqa: E402  (mask/clip 규칙을 웹과 똑같이 적용)

comp = Image.new("RGBA", (W, H), (0, 0, 0, 255))
comp.alpha_composite(recompose(layout["parts"], W, H))
comp = comp.convert("RGB")

diff = ImageChops.difference(ref, comp).convert("L")
mask = diff.point(lambda v: 255 if v > 40 else 0).filter(ImageFilter.MaxFilter(5))
print(f"diff pixels: {sum(1 for v in mask.getdata() if v)} / {W * H}")

# 차이 영역 묶음 (격자 단위)
cell = 40
cells = []
for y in range(0, H, cell):
    for x in range(0, W, cell):
        box = mask.crop((x, y, min(W, x + cell), min(H, y + cell)))
        n = sum(1 for v in box.getdata() if v)
        if n > cell * cell * 0.05:
            cells.append((x, y))
print("diff cells (x,y):", cells[:80])

overlay = ref.copy()
red = Image.new("RGB", (W, H), (255, 0, 0))
overlay.paste(red, (0, 0), mask)
side = Image.new("RGB", (W, H * 2))
side.paste(overlay, (0, 0))
side.paste(comp, (0, H))
side.thumbnail((1600, 1600))
side.save(ROOT / "tools" / "_inspect" / f"{slug}_diff.png")
