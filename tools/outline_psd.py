"""최상위(및 지정 깊이) 레이어 요약: 이름, 종류, bbox, 하위 레이어 수.

사용법: python tools/outline_psd.py <slug> [depth=1]
"""
import sys

from psd_tools import PSDImage

from scenes import psd_path


def count(layer):
    return sum(1 for _ in layer.descendants()) if layer.is_group() else 0


def show(group, depth, maxdepth):
    for layer in reversed(list(group)):
        vis = "" if layer.visible else " (hidden)"
        n = count(layer)
        sub = f" ({n})" if layer.is_group() else ""
        print(f"{'  ' * depth}{'[G] ' if layer.is_group() else '- '}{layer.name}{sub} [{layer.kind}] {layer.bbox}{vis}")
        if layer.is_group() and depth + 1 < maxdepth:
            show(layer, depth + 1, maxdepth)


if __name__ == "__main__":
    slug = sys.argv[1]
    md = int(sys.argv[2]) if len(sys.argv) > 2 else 1
    show(PSDImage.open(psd_path(slug)), 0, md)
