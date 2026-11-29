"""최상위 레이어 인덱스 구간별로 합성 렌더 (깊이 분리 경계 확인용).

사용법: python tools/render_range.py <slug> a:b [c:d ...]
결과: tools/_inspect/<slug>_range_<a>-<b>.png (투명 배경, 1280px 축소)
"""
import sys
from pathlib import Path

from psd_tools import PSDImage

from scenes import psd_path

OUT = Path(__file__).resolve().parent / "_inspect"


def main():
    slug = sys.argv[1]
    psd = PSDImage.open(psd_path(slug))
    top_of = {}
    for i, top in enumerate(psd):
        top_of[id(top)] = i
        if top.is_group():
            for d in top.descendants():
                top_of[id(d)] = i
    for spec in sys.argv[2:]:
        a, b = (int(v) for v in spec.split(":"))
        img = psd.composite(
            viewport=(0, 0, psd.width, psd.height),
            layer_filter=lambda l, a=a, b=b: l.is_visible() and a <= top_of.get(id(l), -1) < b,
        )
        img.thumbnail((1280, 1280))
        out = OUT / f"{slug}_range_{a}-{b}.png"
        img.save(out)
        print(out.name, flush=True)


if __name__ == "__main__":
    main()
