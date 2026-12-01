"""히어로_01 왼쪽 낮은 담벼락 (2026-12-01 사용자 지시 "오른쪽 담벼락 성 레퍼런스로 왼쪽도 맞춰줘").

PSD 는 좌우가 다름: 오른쪽 담벼락(사각형 152·158 …)은 성 날개 앞에서 x 1118 부터 날개 아래를 가리고,
왼쪽 담벼락(사각형 152 복사 2·158 복사 3)은 날개 뒤에서 x 646 에 끝나며 색·높이도 오른쪽과 다름.
→ 왼쪽 담벼락 전체를 "오른쪽 담벼락을 성 가운데(x 960) 기준 좌우로 뒤집은 것"으로 바꾼다.
   PSD 에서 왼쪽 담벼락보다 위에 있던 왼쪽 부품(기둥·덤불 등, 산·나무 묶음 안)은 그 위에 다시 그려 앞뒤 관계를 지킴.
출력: assets/intro/wall-l.webp + 자리 출력 (web/lib/scene-layout.ts INTRO_WALL_L 에 적음)
"""
import logging
import warnings

from PIL import Image, ImageOps
from psd_tools import PSDImage

from scenes import ROOT, psd_path

warnings.filterwarnings("ignore")
logging.disable(logging.WARNING)

RIGHT_WALL = {"사각형 152", "사각형 158 복사", "사각형 158", "사각형 152 복사", "사각형 157 복사 2"}
LEFT_WALL = {"사각형 152 복사 2", "사각형 158 복사 3"}
Y0, Y1 = 712, 790       # 담벼락 세로 구간
RX0 = 1118              # 오른쪽 담벼락 시작 → 뒤집으면 왼쪽 끝 x = 1920 - 1118 = 802
CASTLE_FROM = 89        # extract_config intro: 이 순서부터는 성 묶음 (날개는 담벼락 뒤로 가야 하므로 다시 그리지 않음)

psd = PSDImage.open(psd_path("intro"))
order = [l for l in psd.descendants()]
W = psd.width

right = [l for l in order if not l.is_group() and l.name in RIGHT_WALL and l.bbox[0] >= 1100]
left_idx = [i for i, l in enumerate(order) if not l.is_group() and l.name in LEFT_WALL]
lo = max(left_idx)
x1 = W - RX0  # 802
# 왼쪽 담벼락보다 위, 성 묶음보다 아래이면서 담벼락 구간에 걸치는 왼쪽 부품 (기둥·덤불 …)
over = [
    l for i, l in enumerate(order)
    if lo < i < CASTLE_FROM and not l.is_group() and l.is_visible()
    and l.bbox[0] < x1 and l.bbox[2] > 0 and l.bbox[1] < Y1 and l.bbox[3] > Y0
]
print("오른쪽 담벼락:", [l.name for l in right])
print("위에 다시 그릴 왼쪽 부품:", [(l.name, tuple(l.bbox)) for l in over])

def only(layers):
    ids = {id(l) for l in layers}
    return psd.composite(layer_filter=lambda l: id(l) in ids or l.is_group()).convert("RGBA")

wall = ImageOps.mirror(only(right).crop((RX0, Y0, W, Y1)))  # 폭 W-RX0 = 802 → 뒤집으면 x 0..802
# 2026-12-01 사용자 "얇은 담벼락을 오른쪽으로 살짝 더 옮겨서 비어있지 않게": 뒤집은 담벼락 윗선이 x 796 에서 끝나
# 성 가운데 기둥(x 806~)까지 8~9px 비었음 (오른쪽은 윗선이 기둥에 붙어 있음) → 담벼락만 SHIFT px 오른쪽으로, 왼쪽 끝은 첫 열을 늘려 채움
SHIFT = 9
x1 += SHIFT
moved = Image.new("RGBA", (x1, Y1 - Y0))
moved.paste(wall, (SHIFT, 0))
edge = wall.crop((0, 0, 1, Y1 - Y0))
for x in range(SHIFT):
    moved.paste(edge, (x, 0))
piece = Image.new("RGBA", (x1, Y1 - Y0))
piece.alpha_composite(moved)
if over:
    # 앞 부품(기둥·덤불 …)은 따로 그리면 맞닿은 도형 사이 안티앨리어싱 틈(1px)으로 뒤 담벼락이 비쳤음 (사용자 "전등받침대 도형끼리 1px씩 떨어져")
    # → 디자인 원래 렌더(성 묶음 아래 전부)에서 그 부품 모양(+1px)만 오려 붙임 → 틈은 디자인처럼 원래 뒤 그림으로 채워짐
    #   (+2px 로 하면 기둥 옆에 어두운 테두리가 살짝 보였음)
    from PIL import ImageFilter
    front_alpha = only(over).crop((0, Y0, x1, Y1)).getchannel("A").point(lambda v: 255 if v > 8 else 0).filter(ImageFilter.MaxFilter(3))
    below = [l for i, l in enumerate(order) if i < CASTLE_FROM and not l.is_group() and l.is_visible()]
    base = only(below).crop((0, Y0, x1, Y1))
    cut = Image.new("RGBA", base.size)
    cut.paste(base, (0, 0), front_alpha)
    piece.alpha_composite(cut)
bb = piece.getbbox()
piece = piece.crop(bb)
dst = ROOT / "assets" / "intro" / "wall-l.webp"
piece.save(dst, "WEBP", quality=90)
print(f"saved {dst} x={bb[0]} y={Y0 + bb[1]} w={piece.width} h={piece.height}")
