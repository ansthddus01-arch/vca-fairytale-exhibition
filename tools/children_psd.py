"""지정한 최상위 그룹들의 하위 구조 출력.

사용법: python tools/children_psd.py <slug> <depth> "그룹명" ["그룹명" ...]
"""
import sys

from psd_tools import PSDImage

from scenes import psd_path


def show(group, depth, maxdepth):
    for layer in reversed(list(group)):
        vis = "" if layer.visible else " (hidden)"
        n = f" ({sum(1 for _ in layer.descendants())})" if layer.is_group() else ""
        print(f"{'  ' * depth}{'[G] ' if layer.is_group() else '- '}{layer.name}{n} [{layer.kind}] {layer.bbox}{vis}")
        if layer.is_group() and depth + 1 < maxdepth:
            show(layer, depth + 1, maxdepth)


slug, maxdepth, names = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
psd = PSDImage.open(psd_path(slug))
for layer in psd:
    if layer.name in names:
        print(f"[G] {layer.name} {layer.bbox}")
        show(layer, 1, maxdepth + 1)
