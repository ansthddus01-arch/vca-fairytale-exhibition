"""씬(동화 01·컬렉션)의 제품 그림 → 공식 사이트 사진으로 교체 이미지 만들기.

사용자 원칙 (2026-11-29): "작업하는 제품 이미지는 모두 공식 사이트에서 추출해와" — PSD 에 그려진 제품 대신 공식 사진.

사용법: python tools/prepare_scene_products.py            (전부)
        python tools/prepare_scene_products.py aladdin    (씬 하나)
입력:  assets/<slug>/<부품>.webp            (PSD 추출 부품 — 자리·크기 기준)
       reference/official/<폴더>/<n>.png    (공식 사진)
출력:  assets/scene-products/<slug>/<부품>.webp   PSD 부품과 **같은 크기 캔버스**(x·y·w·h 그대로)에 공식 사진을 맞춰 넣음
       web/data/scene-products.json                웹이 이 표를 보고 부품 이미지를 바꿔 그림 (lib/scene-layout.ts)
       tools/_inspect/scene_products_<slug>.png    검수 (PSD | 공식 | 겹침)
맞춤: PSD 부품의 진한 부분 상자 ↔ 공식 사진의 진한 부분 상자를 fit 기준(높이/폭)으로 같은 크기, 가운데 정렬.
      half="left"/"right" 는 두 짝 사진에서 한 짝만 씀 (이어링)
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OFFICIAL = ROOT / "reference" / "official"
WORK = 1500

# slug: [(부품 id, 공식 폴더, 사진 번호, fit, half)]
SWAPS: dict[str, list[tuple[str, str, str, str, str | None]]] = {
    "aladdin": [
        ("perfume-gardenia", "aladdin__perfume-gardenia", "0", "width_top", None),
        ("perfume-fleur", "aladdin__perfume-fleur", "0", "width_top", None),
        ("perfume-california", "aladdin__perfume-california", "0", "width_top", None),
        ("perfume-rose", "aladdin__perfume-rose", "0", "width_top", None),
    ],
    "rapunzel": [
        ("jewel-center", "rapunzel__jewel-center", "0", "clover", None),
        ("jewel-l1", "rapunzel__jewel-l1", "0", "clover", None),
        ("jewel-l2", "rapunzel__jewel-l2", "0", "clover", None),
        ("jewel-r1", "rapunzel__jewel-r1", "0", "clover", None),
        ("jewel-r2", "rapunzel__jewel-r2", "0", "clover", None),
    ],
    "collection": [
        # 패널 제품 (PSD 에서 패널 각도에 맞춰 비스듬히 그려져 있음 → box/quad 로 모양 맞춤)
        ("panel-watches-product", "collection__watch-alhambra-small", "0", "case", None),  # 알함브라 워치 스몰 YG 마더오브펄 VCARD22000
        ("panel-fragrance-product", "collection__fragrance-santal-blanc", "0", "quad", None),  # 상탈 블랑 오 드 퍼퓸 VCARPNCA00
        ("panel-highjewelry-product", "collection__hj-snowflake-pjef", "1", "rotbox", None),  # 스노우플레이크 네크리스 VCARPJEF00 (공식 Detail = 비스듬히 누운 컷)
        ("panel-jewelry-product", "mermaid__jewel-l1", "0", "pair", None),  # 빈티지 알함브라 이어링 YG 마더오브펄 VCARA44100
        ("pedestal-clover", "mermaid__jewel-l1", "0", "box", "left"),  # 가운데 받침대 클로버 = 같은 이어링 한 짝
    ],
}


def load_official(folder: str, n: str) -> Image.Image:
    im = Image.open(OFFICIAL / folder / f"{n}.png")
    im.thumbnail((WORK, WORK))
    return im.convert("RGBA")


def solid_bbox(im: Image.Image, thr: int = 200):
    a = np.asarray(im.getchannel("A")) >= thr
    ys, xs = np.nonzero(a)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def half_of(im: Image.Image, side: str) -> Image.Image:
    """두 짝 사진에서 한 짝: 진한 부분의 가로 가운데 빈 줄로 나눔"""
    a = np.asarray(im.getchannel("A")) >= 128
    cols = a.any(0)
    x0, x1 = np.nonzero(cols)[0][[0, -1]]
    mid = (x0 + x1) // 2
    gap = np.nonzero(~cols[x0:x1])[0]
    cut = x0 + gap[np.argmin(np.abs(gap + x0 - mid))] if len(gap) else mid
    out = im.copy()
    al = np.asarray(out.getchannel("A")).copy()
    if side == "left":
        al[:, cut:] = 0
    else:
        al[:, :cut] = 0
    out.putalpha(Image.fromarray(al))
    return out


def lower_bbox(im: Image.Image, frac: float = 0.25):
    """진한 부분의 아래쪽 frac 구간(펜던트의 클로버)만의 상자"""
    x0, y0, x1, y1 = solid_bbox(im)
    a = np.asarray(im.getchannel("A")) >= 200
    top = int(y1 - (y1 - y0) * frac)
    ys, xs = np.nonzero(a[top:y1])
    return xs.min(), top + ys.min(), xs.max() + 1, top + ys.max() + 1


def case_bbox(im: Image.Image, frac: float = 0.7):
    """시계 케이스 상자: 폭이 가장 넓은 줄의 frac 이상인 줄들 (스트랩은 좁아서 빠짐)"""
    a = np.asarray(im.getchannel("A")) >= 200
    ys = np.nonzero(a.any(1))[0]
    a[int(ys.min() + (ys.max() - ys.min()) * 0.8):] = False  # 아래 20% 는 빼기 (바닥 빛·그림자가 케이스보다 넓음)
    w = np.array([np.ptp(np.nonzero(r)[0]) + 1 if r.any() else 0 for r in a])
    rows = np.nonzero(w >= frac * w.max())[0]
    xs = np.nonzero(a[rows.min(): rows.max() + 1].any(0))[0]
    return xs.min(), rows.min(), xs.max() + 1, rows.max() + 1


def angle_of(im: Image.Image) -> float:
    """진한 부분의 긴 축 기울기(도) — 2차 모멘트"""
    a = np.asarray(im.getchannel("A")) >= 200
    ys, xs = np.nonzero(a)
    x, y = xs - xs.mean(), ys - ys.mean()
    return float(np.degrees(0.5 * np.arctan2(2 * (x * y).mean(), (x * x).mean() - (y * y).mean())))


def body_corners(im: Image.Image, skip_top: float = 0.3, thr: int = 250):
    """병 몸통의 네 모서리 [좌상, 우상, 우하, 좌하] — 위쪽 skip_top(뚜껑)은 빼고 진한 부분의 극점으로.
    thr 250: 공식 사진의 옆 그림자(반투명)는 빼야 병 폭이 맞음"""
    a = np.asarray(im.getchannel("A")) >= thr
    ys, xs = np.nonzero(a)
    y0, y1 = ys.min(), ys.max()
    keep = ys >= y0 + (y1 - y0) * skip_top
    xs, ys = xs[keep].astype(float), ys[keep].astype(float)
    pick = lambda v: (xs[np.argmin(v)], ys[np.argmin(v)])  # noqa: E731
    return [pick(xs + ys), pick(-(xs - ys)), pick(-(xs + ys)), pick(xs - ys)]


def perspective_coeffs(dst, src):
    """PIL PERSPECTIVE 계수: 출력 점 dst[i] → 입력 점 src[i]"""
    A, b = [], []
    for (x, y), (u, v) in zip(dst, src):
        A.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.append(u)
        A.append([0, 0, 0, x, y, 1, -v * x, -v * y]); b.append(v)
    return np.linalg.solve(np.array(A, float), np.array(b, float)).tolist()


def fade_top(im: Image.Image, F: int = 120) -> Image.Image:
    """사진 위끝에 닿은 내용(펜던트 사슬)을 위쪽 F px(작업 해상도 기준)에서 서서히 사라지게"""
    al = np.asarray(im.getchannel("A")).astype(np.float32)
    if al[:2].max() <= 10:
        return im
    ramp = np.ones(im.height, np.float32)
    ramp[:F] = np.linspace(0, 1, F) ** 1.5
    out = im.copy()
    out.putalpha(Image.fromarray((al * ramp[:, None]).astype(np.uint8), "L"))
    return out


def place(off: Image.Image, k: float, src_pt, dst_pt, size) -> Image.Image:
    """off 를 배율 k 로, off 의 src_pt 가 출력 dst_pt 에 오도록 size 캔버스에 (밖은 투명)"""
    W, H = size
    box = (src_pt[0] - dst_pt[0] / k, src_pt[1] - dst_pt[1] / k, src_pt[0] + (W - dst_pt[0]) / k, src_pt[1] + (H - dst_pt[1]) / k)
    return off.transform((W, H), Image.EXTENT, box, Image.BICUBIC)


def fit_into(psd_part: Image.Image, off: Image.Image, fit: str) -> Image.Image:
    """fit: height(높이·가운데) / width_top(폭, 위끝·가로 가운데 — 아래 반사광이 있는 향수병) /
            clover(아래 25% = 클로버 폭·가운데 — 사슬 길이·벌어짐이 다른 펜던트) / box(가로·세로 따로) /
            pair(두 짝을 각각 box — PSD 에서 원근으로 크기·납작함이 다른 이어링)"""
    size = psd_part.size
    if fit == "pair":
        out = Image.new("RGBA", size, (0, 0, 0, 0))
        for side in ("left", "right"):
            out.alpha_composite(fit_into(half_of(psd_part, side), half_of(off, side), "box"))
        return out
    if fit == "case":  # 시계: 케이스 폭·가운데 (스트랩 길이가 달라도 시계판 자리가 맞게)
        px0, py0, px1, py1 = case_bbox(psd_part)
        ox0, oy0, ox1, oy1 = case_bbox(off)
        k = (px1 - px0) / (ox1 - ox0)
        return place(fade_top(off), k, ((ox0 + ox1) / 2, (oy0 + oy1) / 2), ((px0 + px1) / 2, (py0 + py1) / 2), size)
    if fit == "rotbox":  # 기울기 맞춘 뒤 가로·세로 (비스듬히 누운 목걸이)
        off = off.rotate(angle_of(off) - angle_of(psd_part), resample=Image.BICUBIC, expand=True)
        return fit_into(psd_part, off, "box")
    if fit == "quad":  # 네 모서리 맞춤 (원근 변형) — PSD 에서 패널 각도에 맞춰 비스듬히 그린 향수병
        dst = body_corners(psd_part)  # 출력(PSD) 모서리
        tl, tr, _, bl = body_corners(off)  # 입력(공식) 모서리 — 정면 사진이라 앞면은 직사각형:
        src = [tl, tr, (tr[0], bl[1]), bl]  # 오른쪽 아래는 옆면 끝에 잡히므로(병 두께) 세 모서리로 정함
        return off.transform(size, Image.PERSPECTIVE, perspective_coeffs(dst, src), Image.BICUBIC)
    if fit == "box":  # 가로·세로 따로 맞춤 — PSD 에서 비스듬히 눕혀(원근) 납작하게 그린 제품
        px0, py0, px1, py1 = solid_bbox(psd_part)
        ox0, oy0, ox1, oy1 = solid_bbox(off)
        kx, ky = (px1 - px0) / (ox1 - ox0), (py1 - py0) / (oy1 - oy0)
        W, H = size
        box = (ox0 - px0 / kx, oy0 - py0 / ky, ox0 + (W - px0) / kx, oy0 + (H - py0) / ky)
        return off.transform((W, H), Image.EXTENT, box, Image.BICUBIC)
    if fit == "clover":
        px0, py0, px1, py1 = lower_bbox(psd_part)
        ox0, oy0, ox1, oy1 = lower_bbox(off)
        off = fade_top(off)  # 사진 위끝에서 잘린 사슬이 공중에서 뚝 끊겨 보이지 않게
    else:
        px0, py0, px1, py1 = solid_bbox(psd_part)
        ox0, oy0, ox1, oy1 = solid_bbox(off)
    if fit == "height":
        k = (py1 - py0) / (oy1 - oy0)
    else:
        k = (px1 - px0) / (ox1 - ox0)
    if fit == "width_top":  # 위끝(뚜껑) 맞춤
        return place(off, k, ((ox0 + ox1) / 2, oy0), ((px0 + px1) / 2, py0), size)
    return place(off, k, ((ox0 + ox1) / 2, (oy0 + oy1) / 2), ((px0 + px1) / 2, (py0 + py1) / 2), size)


def main(slug: str, table: dict):
    lay = {p["id"]: p for p in json.load(open(ROOT / "assets" / "layout" / f"{slug}.json", encoding="utf-8"))["parts"]}
    out_dir = ROOT / "assets" / "scene-products" / slug
    out_dir.mkdir(parents=True, exist_ok=True)
    tiles = []
    for pid, folder, n, fit, half in SWAPS[slug]:
        part = lay[pid]
        psd_im = Image.open(ROOT / "assets" / part["file"]).convert("RGBA")
        off = load_official(folder, n)
        if half:
            off = half_of(off, half)
        res = fit_into(psd_im, off, fit)
        res.save(out_dir / f"{pid}.webp", "WEBP", quality=92, method=6, exact=True)
        table.setdefault(slug, {})[pid] = f"scene-products/{slug}/{pid}.webp"
        tiles.append((pid, psd_im, res))
        print(f"  {slug}/{pid}: {psd_im.size} ← {folder}/{n}.png", flush=True)

    # 검수: PSD | 공식 | 겹침 (남색 위)
    T = 220
    sheet = Image.new("RGB", (T * 3, (T + 20) * len(tiles)), (22, 48, 95))
    d = ImageDraw.Draw(sheet)
    for i, (pid, a, b) in enumerate(tiles):
        bg = Image.new("RGBA", a.size, (22, 48, 95, 255))
        ov = Image.blend(Image.alpha_composite(bg, a), Image.alpha_composite(bg, b), 0.5)
        for j, im in enumerate((a, b, ov)):
            t = im.copy()
            t.thumbnail((T - 8, T - 8))
            sheet.paste(t, (j * T + (T - t.width) // 2, i * (T + 20) + 20), t if t.mode == "RGBA" else None)
        d.text((4, i * (T + 20) + 3), f"{pid}  (PSD | 공식 | 겹침)", fill="white")
    sheet.save(ROOT / "tools" / "_inspect" / f"scene_products_{slug}.png")


if __name__ == "__main__":
    table_path = ROOT / "web" / "data" / "scene-products.json"
    table = json.loads(table_path.read_text(encoding="utf-8")) if table_path.exists() else {}
    table.pop("_note", None)
    for s in sys.argv[1:] or list(SWAPS):
        table.pop(s, None)
        main(s, table)
    out = {"_note": "씬 제품 그림 → 공식 사진 교체 표 (tools/prepare_scene_products.py 가 만듦, 직접 고치지 말 것). 부품 자리·크기는 PSD 그대로"}
    out.update(dict(sorted(table.items())))
    table_path.write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"== {table_path.relative_to(ROOT)}", flush=True)
