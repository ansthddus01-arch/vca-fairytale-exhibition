"""최상위 레이어를 아래→위 순서 인덱스와 함께 출력 (큰 레이어/그룹만).

사용법: python tools/stack_psd.py <slug> [min_area_ratio=0.01]
"""
import sys

from psd_tools import PSDImage

from scenes import psd_path

slug = sys.argv[1]
ratio = float(sys.argv[2]) if len(sys.argv) > 2 else 0.01
psd = PSDImage.open(psd_path(slug))
total = psd.width * psd.height
for i, layer in enumerate(psd):  # 아래(0) → 위
    x1, y1, x2, y2 = layer.bbox
    area = max(0, x2 - x1) * max(0, y2 - y1)
    if layer.is_group() or area / total >= ratio:
        vis = "" if layer.visible else " (hidden)"
        print(f"{i:4d} {'[G] ' if layer.is_group() else ''}{layer.name} [{layer.kind}] {layer.bbox}{vis}")
print(f"total top-level: {len(psd)}")
