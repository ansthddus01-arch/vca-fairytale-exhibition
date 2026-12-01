"""PSD → 부품 WebP + 레이아웃 JSON 추출.

사용법: python tools/extract.py [slug ...]   (생략 시 전체)
출력:
  assets/<slug>/<part>.webp        투명 배경, 내용 영역으로 잘라낸 부품 이미지
  assets/<slug>/_reference.webp    PSD 병합 이미지 (개발 중 겹쳐 보기용)
  assets/layout/<slug>.json        부품 좌표/깊이/피벗 + 텍스트 스타일
  tools/_inspect/<slug>_check.png  부품을 다시 합성한 검수용 이미지 (텍스트 제외)
"""
from __future__ import annotations

import fnmatch
import json
import sys
import time
from pathlib import Path

from PIL import Image
from psd_tools import PSDImage

from extract_config import BUTTON_TEXTS, CONFIG
from scenes import ROOT, psd_path

ASSETS = ROOT / "assets"
CHECK_CLIP = False  # --check-clip 이면 True (아래 __main__)
INSPECT = Path(__file__).resolve().parent / "_inspect"
JUSTIFY = {0: "left", 1: "right", 2: "center"}


# ── 레이어 인덱싱 ──────────────────────────────────────────────
class Index:
    def __init__(self, psd: PSDImage):
        self.psd = psd
        self.top_of: dict[int, int] = {}
        self.stack_of: dict[int, int] = {}  # PSD 전체 쌓임 순서 (아래=0)
        self.path_of: dict[int, str] = {}
        self.parent_of: dict[int, object] = {}
        self.layers: list = []  # 위→아래 무관, 전체 레이어
        for i, top in enumerate(psd):
            self._walk(top, i, top.name, None)
        # 클리핑 마스크: 클리핑된 레이어 → 기준(베이스) 레이어
        self.clip_base: dict[int, object] = {}
        for l in self.layers:
            if l.has_clip_layers():
                for c in l.clip_layers:
                    self.clip_base[id(c)] = l

    def _walk(self, layer, top_idx, path, parent):
        self.top_of[id(layer)] = top_idx
        self.stack_of[id(layer)] = len(self.stack_of)
        self.path_of[id(layer)] = path
        self.parent_of[id(layer)] = parent
        self.layers.append(layer)
        if layer.is_group():
            for child in layer:
                self._walk(child, top_idx, f"{path}/{child.name}", layer)

    def subtree(self, layer):
        yield layer
        if layer.is_group():
            yield from layer.descendants()

    def ancestors(self, layer):
        p = self.parent_of.get(id(layer))
        while p is not None:
            yield p
            p = self.parent_of.get(id(p))


def center_in(bbox, box):
    x1, y1, x2, y2 = bbox
    cx, cy = (x1 + x2) / 2, (y1 + y2) / 2
    return box[0] <= cx <= box[2] and box[1] <= cy <= box[3]


def visible_chain(idx: Index, layer) -> bool:
    return layer.visible and all(a.visible for a in idx.ancestors(layer))


# ── 텍스트 ────────────────────────────────────────────────────
def text_entry(idx: Index, layer) -> dict:
    entry = {"id": None, "text": layer.text.replace("\r", "\n").strip(), "bbox": list(layer.bbox), "path": idx.path_of[id(layer)]}
    try:
        fonts = [str(f.get("Name")).strip("'") for f in layer.resource_dict["FontSet"]]
        scale = float(layer.transform[3]) if layer.transform else 1.0
        sd = layer.engine_dict["StyleRun"]["RunArray"][0]["StyleSheet"]["StyleSheetData"]
        _, r, g, b = [float(v) for v in sd.get("FillColor", {}).get("Values", [1, 0, 0, 0])]
        entry.update(
            font=fonts[int(sd.get("Font", 0))],
            size=round(float(sd.get("FontSize", 0)) * scale, 2),
            color="#%02x%02x%02x" % (round(r * 255), round(g * 255), round(b * 255)),
            tracking=int(sd.get("Tracking", 0)),
            leading=round(float(sd["Leading"]) * scale, 2) if not sd.get("AutoLeading", True) and "Leading" in sd else None,
        )
        pr = layer.engine_dict["ParagraphRun"]["RunArray"][0]["ParagraphSheet"]["Properties"]
        entry["align"] = JUSTIFY.get(int(pr.get("Justification", 0)), "left")
    except Exception as e:  # noqa: BLE001
        entry["error"] = str(e)
    return entry


# ── part 매칭 ─────────────────────────────────────────────────
def match_part(idx: Index, rule: dict, claimed: set[int]) -> list:
    roots = []
    if "range" in rule:
        rng = rule["range"]
        ranges = rng if isinstance(rng[0], list) else [rng]
        for top_i, top in enumerate(idx.psd):
            if any(a <= top_i < b for a, b in ranges):
                roots.append(top)
    for p in rule.get("paths", []):
        roots += [l for l in idx.layers if idx.path_of[id(l)] == p]
    for n in rule.get("names", []):
        hits = [l for l in idx.layers
                if fnmatch.fnmatchcase(l.name, n) and ("within" not in rule or center_in(l.bbox, rule["within"]))
                and visible_chain(idx, l)]
        if "*" not in n and len(hits) > 1:
            where = ", ".join(f"{idx.path_of[id(h)]}{tuple(h.bbox)}" for h in hits)
            print(f"   ? {rule['id']}: 이름 '{n}' 이 {len(hits)}개 레이어에 매칭 → {where}", flush=True)
        roots += hits
    if rule.get("rest"):
        roots = list(idx.psd)
    leaves = []
    for root in roots:
        for l in idx.subtree(root):
            if id(l) in claimed or l.is_group() or l.kind == "type":
                continue
            if not visible_chain(idx, l):
                continue
            leaves.append(l)
    return leaves


def button_parts(idx: Index, claimed: set[int]) -> dict[str, list]:
    """버튼 텍스트 레이어 주변의 같은 부모 도형(사각형 등)을 버튼 이미지로 묶는다."""
    out: dict[str, list] = {}
    for t in idx.layers:
        if t.kind != "type" or not visible_chain(idx, t):
            continue
        key = BUTTON_TEXTS.get(t.text.strip())
        if not key:
            continue
        parent = idx.parent_of.get(id(t)) or idx.psd
        siblings = [s for s in parent if s is not t and s.kind != "type" and id(s) not in claimed]
        tx = t.bbox
        frames = [s for s in siblings if center_in(tx, s.bbox) and (s.bbox[2] - s.bbox[0]) < 500 and (s.bbox[3] - s.bbox[1]) < 160]
        if not frames:
            continue
        fx1 = min(f.bbox[0] for f in frames); fy1 = min(f.bbox[1] for f in frames)
        fx2 = max(f.bbox[2] for f in frames); fy2 = max(f.bbox[3] for f in frames)
        inner = [s for s in siblings if s not in frames and center_in(s.bbox, (fx1, fy1, fx2, fy2))]
        leaves = []
        for root in frames + inner:
            leaves += [l for l in idx.subtree(root) if not l.is_group() and visible_chain(idx, l) and id(l) not in claimed]
        out[key] = leaves
        claimed.update(id(l) for l in leaves)
    return out


# ── 렌더 ──────────────────────────────────────────────────────
def render(idx: Index, leaves: list, unclip: bool = False, label: str = "") -> tuple[Image.Image | None, tuple[int, int, int, int] | None]:
    """leaves 만 합성. 클리핑된 레이어의 기준 레이어가 leaves 에 없으면(고아) 원래는 아무것도 안 그려진다.
    unclip=True 면 고아 레이어의 클리핑을 잠시 풀어 전체 모양 그대로 그린다 (웹에서 mask 부품으로 다시 자름)."""
    keep: set[int] = set()
    for l in leaves:
        keep.add(id(l))
        keep.update(id(a) for a in idx.ancestors(l))
    orphans = [l for l in leaves if id(l) in idx.clip_base and id(idx.clip_base[id(l)]) not in keep]
    if orphans and not unclip:
        print(f"   ! {label}: 클리핑 기준 레이어 없이 떨어진 레이어 {len(orphans)}개 → 그려지지 않음 "
              f"({', '.join(o.name for o in orphans[:4])}…). 규칙에 unclip+clip/mask 필요", flush=True)
    if unclip:
        for o in orphans:
            o.clipping = False
    try:
        return _composite(idx, leaves, keep)
    finally:
        for o in orphans if unclip else []:
            o.clipping = True


def _composite(idx: Index, leaves: list, keep: set[int]):
    W, H = idx.psd.width, idx.psd.height
    # 효과(그림자/글로우)가 bbox 밖으로 번질 수 있어 여유를 둔다
    pad = 120
    x1 = max(-pad, min(l.bbox[0] for l in leaves) - pad)
    y1 = max(-pad, min(l.bbox[1] for l in leaves) - pad)
    x2 = min(W + pad, max(l.bbox[2] for l in leaves) + pad)
    y2 = min(H + pad, max(l.bbox[3] for l in leaves) + pad)
    img = idx.psd.composite(viewport=(x1, y1, x2, y2), layer_filter=lambda l: id(l) in keep)
    if img is None:
        return None, None
    img = img.convert("RGBA")
    crop = img.getchannel("A").getbbox()
    if not crop:
        return None, None
    img = img.crop(crop)
    return img, (x1 + crop[0], y1 + crop[1], x1 + crop[2], y1 + crop[3])


def _overlap(a, b) -> bool:
    return a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]


def split_interleaved(idx: Index, planned: list[tuple[dict, list]]) -> list[tuple[dict, list]]:
    """부품 A 의 레이어 사이(쌓임 순서)에 다른 부품 B 의 레이어가 끼어 있고 영역이 겹치면,
    A 를 B 의 아래/위 조각으로 나눈다 → 웹에서 PSD 와 같은 겹침 순서가 된다.
    (예: 알라딘 램프 몸통 일부가 뚜껑 위에 있어야 함, 신데렐라 상세의 어두운 덮개가 호박마차 위에 있어야 함)
    나뉜 조각 id 는 "<id>", "<id>__2", "<id>__3" … (같은 깊이·피벗). 웹 애니메이션은 이름 접두사로 묶어 다룬다."""
    import bisect

    st = idx.stack_of
    owner: list[tuple[int, int, tuple]] = []  # (stack, part_no, bbox)
    for pno, (rule, leaves) in enumerate(planned):
        if rule.get("overlay"):  # 다른 부품 전체 위에 그려도 되는 부품(빛 등)은 나누기 이유가 되지 않음
            continue
        for l in leaves:
            owner.append((st[id(l)], pno, tuple(l.bbox)))
    owner.sort()
    keys = [o[0] for o in owner]

    out = []
    for pno, (rule, leaves) in enumerate(planned):
        sl = sorted(leaves, key=lambda l: st[id(l)])
        segs = [[sl[0]]]
        for prev, cur in zip(sl, sl[1:]):
            a, b = st[id(prev)], st[id(cur)]
            seg_box = (min(l.bbox[0] for l in segs[-1]), min(l.bbox[1] for l in segs[-1]),
                       max(l.bbox[2] for l in segs[-1]), max(l.bbox[3] for l in segs[-1]))
            cut = False
            for k in range(bisect.bisect_right(keys, a), bisect.bisect_left(keys, b)):
                _, other, obox = owner[k]
                # 끼어 있는 다른 부품 레이어가 아래 조각과 겹치고, 위로 올 레이어와도 겹치면 순서가 중요
                if other != pno and _overlap(obox, seg_box) and _overlap(obox, tuple(cur.bbox)):
                    cut = True
                    break
            if cut:
                segs.append([cur])
            else:
                segs[-1].append(cur)
        if len(segs) > 1:
            print(f"   ~ {rule['id']}: 다른 부품과 겹침 순서가 섞여 {len(segs)}조각으로 나눔", flush=True)
        for i, seg in enumerate(segs):
            r = dict(rule)
            if i:
                r["id"] = f"{rule['id']}__{i + 1}"
            out.append((r, seg))
    return out


def apply_mirror(idx: Index, img: Image.Image, box, spec: dict):
    """PSD 에서 한쪽에만 있는 장식을 좌우 반전해 대칭 위치에 덧그린다.
    spec = {"names": [...], "axis": x}  → 레이어를 렌더해 x 를 2*axis - x 로 뒤집어 붙임."""
    from PIL import ImageOps

    leaves = [l for l in idx.layers if l.name in spec["names"] and not l.is_group() and visible_chain(idx, l)]
    if not leaves:
        print(f"   ! mirror: {spec['names']} 레이어 없음", flush=True)
        return img, box
    patch, pbox = render(idx, leaves)
    if patch is None:
        return img, box
    patch = ImageOps.mirror(patch)
    axis = spec["axis"]
    px1 = round(2 * axis - pbox[2])
    py1 = pbox[1]
    # 부품 이미지 영역 밖이면 캔버스를 넓힌다
    nx1, ny1 = min(box[0], px1), min(box[1], py1)
    nx2, ny2 = max(box[2], px1 + patch.width), max(box[3], py1 + patch.height)
    canvas = Image.new("RGBA", (nx2 - nx1, ny2 - ny1), (0, 0, 0, 0))
    canvas.alpha_composite(img, (box[0] - nx1, box[1] - ny1))
    canvas.alpha_composite(patch, (px1 - nx1, py1 - ny1))
    print(f"   mirror: {spec['names']} → x={px1}~{px1 + patch.width}, y={py1} (축 {axis})", flush=True)
    return canvas, (nx1, ny1, nx2, ny2)


def split_stars(img: Image.Image, box) -> tuple[Image.Image, list[list[float]]]:
    """밝고 작은 점(별)을 찾아 위치를 기록하고 이미지에서 지운다. 큰 영역(안개 등)은 남긴다.
    반환 별 좌표는 PSD 픽셀 기준 [x, y, 반지름, 밝기 0~1]."""
    import numpy as np

    arr = np.array(img)
    alpha = arr[..., 3].astype(np.int32)
    lum = arr[..., :3].mean(axis=2)
    mask = (alpha > 60) & (lum > 190)
    h, w = mask.shape
    seen = np.zeros_like(mask)
    stars = []
    ys, xs = np.nonzero(mask)
    for sy, sx in zip(ys, xs):
        if seen[sy, sx]:
            continue
        stack = [(sy, sx)]
        seen[sy, sx] = True
        pts = []
        while stack:
            y, x = stack.pop()
            pts.append((y, x))
            if len(pts) > 400:  # 큰 영역은 별이 아님
                break
            for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True
                    stack.append((ny, nx))
        if len(pts) > 400 or len(pts) < 2:
            continue
        py = np.array([p[0] for p in pts]); px = np.array([p[1] for p in pts])
        if px.max() - px.min() > 16 or py.max() - py.min() > 16:
            continue
        cy, cx = py.mean(), px.mean()
        r = max(1.0, float(np.sqrt(len(pts) / np.pi)))
        bright = float(alpha[py, px].max()) / 255
        stars.append([round(box[0] + cx, 1), round(box[1] + cy, 1), round(r, 2), round(bright, 2)])
        y1, y2 = max(0, py.min() - 3), min(h, py.max() + 4)
        x1, x2 = max(0, px.min() - 3), min(w, px.max() + 4)
        arr[y1:y2, x1:x2, 3] = np.where(lum[y1:y2, x1:x2] > 120, 0, arr[y1:y2, x1:x2, 3])
    return Image.fromarray(arr), stars


def _box_sum(a, r: int):
    """(H,W[,C]) 배열의 (2r+1)² 상자 합 (가장자리는 잘림). 적분 영상으로 O(1)/픽셀"""
    import numpy as np
    pad = [(r + 1, r), (r + 1, r)] + [(0, 0)] * (a.ndim - 2)
    c = np.pad(a, pad).cumsum(0).cumsum(1)
    k = 2 * r + 1
    return c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k]


def bleed_alpha(img: Image.Image, max_r: int = 64) -> Image.Image:
    """완전히 투명한 픽셀의 RGB 를 가까운 보이는 픽셀 색으로 채운다 (알파·보이는 색은 그대로).
    웹에서 텍스처를 반 픽셀 위치로 샘플링할 때 투명한 자리 색이 가장자리에 섞이므로,
    그 색이 이웃 색과 같아야 흰/검은 테두리가 안 생긴다."""
    import numpy as np
    arr = np.asarray(img.convert("RGBA")).astype(np.float64)
    rgb, a = arr[..., :3], arr[..., 3]
    hole = a == 0
    if not hole.any() or hole.all():
        return img
    w = (~hole).astype(np.float64)
    src = rgb * w[..., None]
    todo = hole.copy()
    r = 1
    while todo.any() and r <= max_r:
        den = _box_sum(w, r)
        ok = todo & (den > 0)
        if ok.any():
            num = _box_sum(src, r)
            rgb[ok] = num[ok] / den[ok][:, None]
            todo &= ~ok
        r *= 2
    if todo.any():  # 아주 먼 자리는 전체 평균색
        rgb[todo] = src.sum((0, 1)) / w.sum()
    out = np.dstack([np.clip(rgb + 0.5, 0, 255), a]).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def merge_cinderella_room(parts: list[dict]) -> None:
    """PSD 벽과 방을 한 장으로 합쳐 확대할 때 기둥 경계에 색이 새지 않게 한다."""
    wall = next(p for p in parts if p["id"] == "wall")
    room = next(p for p in parts if p["id"] == "room")
    room_file = ASSETS / room["file"]
    offset = (wall["x"] - room["x"], wall["y"] - room["y"])
    with Image.open(ASSETS / wall["file"]) as wall_image, Image.open(room_file) as room_image:
        background = Image.new("RGBA", room_image.size)
        background.alpha_composite(wall_image.convert("RGBA"), offset)
        background.alpha_composite(room_image.convert("RGBA"))
    bleed_alpha(background).save(room_file, "WEBP", lossless=True, exact=True)
    room["order"] = wall["order"]
    room["layers"] += wall["layers"]
    parts.remove(wall)
    (ASSETS / wall["file"]).unlink()


def extract(slug: str):
    t0 = time.time()
    psd = PSDImage.open(psd_path(slug))
    idx = Index(psd)
    out_dir = ASSETS / slug

    claimed: set[int] = set()
    planned: list[tuple[dict, list]] = []
    masks: list[tuple[dict, list]] = []
    for rule in CONFIG[slug]:
        if "mask" in rule:
            # 클리핑 기준 모양(패널 뒷판 등)을 마스크로만 내보낸다. 레이어를 차지하지 않음 (보이는 부품에도 그대로 들어감)
            masks.append((rule, match_part(idx, rule, set())))
            continue
        if rule.get("buttons"):
            for key, leaves in button_parts(idx, claimed).items():
                if rule.get("exclude"):
                    print(f"   - {key}: 제외 (DOM 버튼으로 구현, layers={len(leaves)})", flush=True)
                    continue
                planned.append(({"id": key, "depth": rule["depth"]}, leaves))
            continue
        leaves = match_part(idx, rule, claimed)
        if not leaves:
            print(f"   ! {rule['id']}: 매칭 레이어 없음", flush=True)
            continue
        claimed.update(id(l) for l in leaves)
        if rule.get("exclude"):
            print(f"   - {rule['id']}: 제외 (layers={len(leaves)})", flush=True)
            continue
        planned.append((rule, leaves))

    planned = split_interleaved(idx, planned)

    if CHECK_CLIP:
        # 렌더 없이 "클리핑 기준 레이어와 떨어진 레이어"만 검사
        bad = 0
        for rule, leaves in planned:
            keep = {id(l) for l in leaves} | {id(a) for l in leaves for a in idx.ancestors(l)}
            orphans = [l for l in leaves if id(l) in idx.clip_base and id(idx.clip_base[id(l)]) not in keep]
            if orphans and not rule.get("unclip"):
                bad += 1
                print(f"   ! {rule['id']}: 떨어진 클리핑 레이어 {len(orphans)}개 → "
                      + ", ".join(f"{o.name}(기준 {idx.clip_base[id(o)].name}){tuple(o.bbox)}" for o in orphans[:6]), flush=True)
        print(f"== {slug}: 클리핑 검사 {'문제 ' + str(bad) + '건' if bad else '이상 없음'} ({time.time() - t0:.0f}s)", flush=True)
        return

    # 이전 결과 삭제는 실제로 렌더할 때만 (검사 모드에서 지웠다가 전체 이미지가 사라진 적 있음, 2026-11-27)
    out_dir.mkdir(parents=True, exist_ok=True)
    for old in out_dir.glob("*.webp"):
        old.unlink()

    parts = []
    for rule, leaves in masks:
        img, box = render(idx, leaves, label=rule["id"]) if leaves else (None, None)
        if img is None:
            print(f"   ! {rule['id']}: 마스크 레이어 없음", flush=True)
            continue
        solid = Image.new("RGBA", img.size, (255, 255, 255, 0))
        solid.putalpha(img.getchannel("A"))
        file = f"{rule['id']}.webp"
        solid.save(out_dir / file, "WEBP", lossless=True)
        order = min(idx.stack_of[id(l)] for l in leaves)
        parts.append({"id": rule["id"], "file": f"{slug}/{file}", "x": box[0], "y": box[1], "w": box[2] - box[0], "h": box[3] - box[1],
                      "depth": rule["depth"], "order": order, "layers": len(leaves), "mask": rule["mask"]})
        print(f"   {rule['id']:<24} {img.width}x{img.height} @({box[0]},{box[1]}) 마스크 #{rule['mask']}", flush=True)

    for rule, leaves in planned:
        img, box = render(idx, leaves, unclip=rule.get("unclip", False), label=rule["id"])
        if img is None:
            print(f"   ! {rule['id']}: 렌더 결과 비어 있음", flush=True)
            continue
        if rule.get("mirror"):
            img, box = apply_mirror(idx, img, box, rule["mirror"])
        stars = None
        if rule.get("stars"):
            img, stars = split_stars(img, box)
            print(f"   {rule['id']}: 별 {len(stars)}개 검출 → 이미지에서 제거, 좌표 기록", flush=True)
        file = f"{rule['id']}.webp"
        # 투명한 자리 색을 이웃 색으로 채우고(bleed_alpha) exact=True 로 그대로 저장.
        # 안 하면 WebP 가 투명한 자리 색을 흰색 등으로 바꿔, 웹에서 패럴랙스로 반 픽셀씩 움직일 때
        # 가장자리에 흰 줄이 번졌다 (2026-11-29 신데렐라 오른쪽 벽·커튼 사이)
        bleed_alpha(img).save(out_dir / file, "WEBP", quality=90, method=6, exact=True)
        # 같은 그룹 안의 부품(시계판/바늘 등)도 구분되도록 PSD 전체 쌓임 순서 기준
        order = min(idx.stack_of[id(l)] for l in leaves)
        part = {"id": rule["id"], "file": f"{slug}/{file}", "x": box[0], "y": box[1], "w": box[2] - box[0], "h": box[3] - box[1],
                "depth": rule["depth"], "order": order, "layers": len(leaves)}
        if "pivot" in rule:
            part["pivot"] = rule["pivot"]
        if "effect" in rule:
            part["effect"] = rule["effect"]
        if "clip" in rule:
            part["clip"] = rule["clip"]  # 같은 번호의 mask 부품 모양 안쪽만 보임 (웹: 스텐실)
        if stars is not None:
            part["stars"] = stars
        parts.append(part)
        print(f"   {rule['id']:<24} {part['w']}x{part['h']} @({part['x']},{part['y']}) layers={len(leaves)}", flush=True)

    if slug == "cinderella":
        merge_cinderella_room(parts)
    texts = collect_texts(idx, out_dir if slug == "collection" else None)

    parts.sort(key=lambda p: p["order"])
    layout = {"scene": slug, "source": psd_path(slug).name, "width": psd.width, "height": psd.height, "parts": parts, "texts": texts}
    (ASSETS / "layout").mkdir(parents=True, exist_ok=True)
    (ASSETS / "layout" / f"{slug}.json").write_text(json.dumps(layout, ensure_ascii=False, indent=2), encoding="utf-8")

    ref = psd.topil()
    if ref is not None:
        ref.convert("RGB").save(out_dir / "_reference.webp", "WEBP", quality=85)

    # 검수용: 부품을 순서대로 다시 합성
    check = recompose(parts, psd.width, psd.height)
    check.thumbnail((1280, 1280))
    INSPECT.mkdir(exist_ok=True)
    check.save(INSPECT / f"{slug}_check.png")
    print(f"== {slug}: parts={len(parts)} texts={len(texts)} ({time.time() - t0:.0f}s)", flush=True)


def recompose(parts: list[dict], W: int, H: int) -> Image.Image:
    """부품을 쌓임 순서대로 다시 합성 (웹과 같은 규칙: mask 부품은 그리지 않고, clip 부품은 같은 번호 mask 안쪽만)."""
    masks = {}
    for p in parts:
        if "mask" in p:
            m = Image.new("L", (W, H), 0)
            im = Image.open(ASSETS / p["file"]).convert("RGBA").getchannel("A")
            m.paste(im, (p["x"], p["y"]))
            masks[p["mask"]] = m
    out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    for p in sorted(parts, key=lambda p: p["order"]):
        if "mask" in p:
            continue
        layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        im = Image.open(ASSETS / p["file"]).convert("RGBA")
        layer.paste(im, (p["x"], p["y"]))  # 빈 레이어에 그대로 복사 (마스크 인자 없이: 알파가 두 번 곱해지지 않게)
        if p.get("clip") in masks:
            from PIL import ImageChops
            layer.putalpha(ImageChops.multiply(layer.getchannel("A"), masks[p["clip"]]))
        out.alpha_composite(layer)
    return out


def collect_texts(idx: Index, image_dir: Path | None = None) -> list[dict]:
    texts = []
    for l in idx.layers:
        if l.kind == "type" and visible_chain(idx, l):
            e = text_entry(idx, l)
            e["id"] = f"text-{len(texts) + 1}"
            if image_dir is not None:
                image = l.topil()
                if image is not None:
                    file = f"{e['id']}.webp"
                    image.save(image_dir / file, "WEBP", lossless=True)
                    e["file"] = f"{image_dir.name}/{file}"
            texts.append(e)
    return texts


def update_texts(slug: str):
    """텍스트 레이아웃과 컬렉션의 텍스트 이미지만 갱신."""
    path = ASSETS / "layout" / f"{slug}.json"
    layout = json.loads(path.read_text(encoding="utf-8"))
    layout["texts"] = collect_texts(Index(PSDImage.open(psd_path(slug))), ASSETS / slug if slug == "collection" else None)
    path.write_text(json.dumps(layout, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"== {slug}: texts={len(layout['texts'])}", flush=True)


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    texts_only = "--texts-only" in sys.argv
    CHECK_CLIP = "--check-clip" in sys.argv  # 렌더 없이 클리핑 분리 문제만 검사
    for s in args or list(CONFIG):
        print(f"== {s}", flush=True)
        update_texts(s) if texts_only else extract(s)
