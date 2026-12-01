"""히어로_02 왼쪽 낮은 담벼락 (2026-12-01 사용자 지시 "히어로02도 오른쪽 성 참고해서 왼쪽 성 수정해줘").

PSD 는 좌우 쌓임이 다름: 오른쪽 담벼락(사각형 25 복사 2 ×2, 위 작은 상자 사각형 152·158 복사, 윗선 사각형 158)은
성 기둥 레이어보다 위 → 담벼락이 기둥 아래를 가림. 왼쪽 담벼락(사각형 158 복사 4·사각형 25 등)은 성 기둥보다 아래 → 기둥이 앞.
→ PSD 안에서 오른쪽 담벼락을 성 가운데(x 960) 기준으로 뒤집은 레이어를 왼쪽 성 기둥 바로 위에 끼워 넣고 PSD 전체를 다시 렌더,
   원래 렌더와 달라진 픽셀만 그림으로 뽑음 → 담벼락 앞에 있던 덤불·빛 효과 등은 디자인 쌓임 그대로.
출력: assets/gate/wall-l.webp + 자리 출력 (web/lib/scene-layout.ts GATE_WALL_L 에 적음)
"""
import logging
import warnings

import numpy as np
from PIL import Image, ImageOps
from psd_tools import PSDImage
from psd_tools.api.layers import PixelLayer

from scenes import ROOT, psd_path

warnings.filterwarnings("ignore")
logging.disable(logging.WARNING)

# 오른쪽 담벼락 레이어 (이름, 오른쪽에 있는 것만 — 왼쪽 bbox 로 거름)
RIGHT_WALL = {"사각형 25 복사 2", "사각형 158 복사", "사각형 152 복사", "사각형 158"}
LEFT_CASTLE_TOP = "사각형 61"  # 왼쪽 성 기둥 레이어 중 가장 위 (그 바로 위에 끼움)

psd = PSDImage.open(psd_path("gate"))
W, H = psd.width, psd.height
order = list(psd.descendants())
right = [l for l in order if not l.is_group() and l.is_visible() and l.name in RIGHT_WALL and l.bbox[0] >= 1100]
print("오른쪽 담벼락:", [(l.name, tuple(l.bbox)) for l in right])

before = np.asarray(psd.composite(force=True).convert("RGB")).astype(int)

ids = {id(l) for l in right}
wall = psd.composite(force=True, layer_filter=lambda l: id(l) in ids or l.is_group()).convert("RGBA")
mirrored = ImageOps.mirror(wall)  # 성 가운데(x 960) 기준 좌우 → 캔버스 전체 뒤집기 (폭 1920 이라 축 960)
# 왼쪽 절반만 (오른쪽 절반은 원래 오른쪽 그대로)
left_only = Image.new("RGBA", (W, H))
left_only.paste(mirrored.crop((0, 0, W // 2, H)), (0, 0))

anchor = next(l for l in order if not l.is_group() and l.name == LEFT_CASTLE_TOP and l.bbox[0] < 960)
parent = anchor.parent
new_layer = PixelLayer.frompil(left_only, psd, "wall-l (뒤집은 오른쪽 담벼락)", 0, 0)
parent.insert(parent.index(anchor) + 1, new_layer)

after_img = psd.composite(force=True).convert("RGB")
after = np.asarray(after_img).astype(int)
changed = np.abs(after - before).max(axis=2) > 6
ys, xs = np.where(changed)
x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
print("바뀐 영역:", x0, y0, x1, y1, "픽셀", changed.sum())
rgba = np.dstack([after, changed.astype(int) * 255]).astype(np.uint8)
piece = Image.fromarray(rgba, "RGBA").crop((x0, y0, x1, y1))
dst = ROOT / "assets" / "gate" / "wall-l.webp"
piece.save(dst, "WEBP", quality=92)
print(f"saved {dst} x={x0} y={y0} w={x1 - x0} h={y1 - y0}")
