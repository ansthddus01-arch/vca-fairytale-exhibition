"""공식 사이트 제품 사진 → 상세 화면용 이미지 (PSD 구도 맞춤).

사용법: python tools/prepare_products.py rapunzel     (라푼젤 펜던트 — PRODUCTS 표)
        python tools/prepare_products.py cinderella   (신데렐라 시계 — WATCHES 표, 다이얼 중심 고정 배치)
        (생략 시 전부)
입력: reference/official/<폴더>/<n>.png (공식 갤러리 3000px, 대부분 투명 배경 — 확장자가 .png 여도 실제는 AVIF)
출력: assets/products/<tale>/<id>.webp        정면
      assets/products/<tale>/<id>-angle.webp  호버·자동 전환용 다른 각도
      tools/_inspect/products_<tale>.png       검수용 (남색 배경 위)
다음: 웹 data/products/<tale>.json 에 이미지 경로·제품 정보를 적고 `cd web; npm run sync-assets`

배경: 공식 사진의 원본 투명도를 그대로 씀. 투명도 없는 사진만 rembg "isnet-general-use" (미설치 시 pip install rembg)
구도(펜던트): 상세 PSD 제품 이미지(assets/<tale>-detail/product.webp)가 공식 사진 중 하나(템플릿)를 잘라 만든 것이므로,
      그 사진에서 PSD 와 같은 영역을 찾아 모든 정면 사진에 같은 영역을 적용한다 → 같은 촬영 구도의 제품은 같은 크기로 보임.
구도(시계): main_watches() 설명 참고 — 다이얼 중심·케이스 크기·스트랩 끝(받침대)을 모두 피에르 아펠에 맞춤.
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OFFICIAL = ROOT / "reference" / "official"
WORK = 1500  # 배경 제거 작업 해상도 (3000 원본의 절반)
SCALE_OUT = 2  # 출력 = PSD 상자 × 2 (선명하게)

# tale: (템플릿 제품 id, [(id, 공식 폴더, 정면 번호, 다른 각도 번호)])
PRODUCTS = {
    "rapunzel": ("magic-alhambra-pendant", [
        ("magic-alhambra-pendant", "rapunzel__jewel-center", 0, 3),
        ("vintage-alhambra-pendant-yg-mop", "rapunzel__jewel-l2", 0, 4),
        ("vintage-alhambra-pendant-rg-mop", "rapunzel__jewel-r2", 0, 4),
        ("vintage-alhambra-pendant-wg-chalcedony", "rapunzel__jewel-l1", 0, 3),
        ("vintage-alhambra-pendant-wg-mop", "rapunzel__jewel-r1", 0, 4),
    ]),
}

# ── 시계 (신데렐라): 다이얼 중심 고정 배치 ──────────────────────────────────────────────
# 2026-11-29 사용자 결정: 같은 라인(피에르 아펠 3종) 말고 다른 라인 → 피에르 아펠(PSD) + 알함브라 + 레이디 아펠.
# 사용자 "시계 위치를 1번 시계 위치로 통일", "피에르 아펠 다른 각도도 정면 위치로", "모두 맞춰 달라":
#   모든 사진(정면·다른 각도)의 **다이얼 중심(바늘 축)** 을 캔버스의 같은 점(DIAL_AT)에 놓는다.
#   - 다이얼 중심은 공식 원본(WORK=1500px 축소본) 좌표로 직접 잰 값 (tools/_inspect/원본_중심_확대.png, 5배 확대 격자).
#     레이디 아펠은 가운데 바늘이 없어 베젤 원 맞춤으로 피에르 아펠과의 차이(-6, -1)를 적용
#   - 배율: 정면 = 피에르 아펠 상세 PSD 구도에서 구한 배율(같은 촬영 배율이라 실제 크기 비율 유지),
#     다른 각도 = 정면 배율 × size (알함브라 3/4 는 원본이 훨씬 가까이 찍혀 0.42 = 클로버가 정면과 같은 크기)
#   - 캔버스를 좌우로 PAD 만큼 넓혀 스트랩이 잘리지 않게 (예전: 옮긴 뒤 상자 밖으로 나간 스트랩을 지워 "오른쪽이 지워졌다" 지적)
#     → 웹 data/products.ts DETAIL_IMAGE_BOX.cinderella 도 같은 만큼 넓힘 (PAD/3 PSD px)
#   - 원본 사진 끝에서 잘린 스트랩(위·아래)만 끝을 서서히 사라지게
# 크기 (2026-11-29 사용자 "알함브라도 피에르 워치랑 똑같은 위치로"): 실제 크기 비율 대신 **케이스가 피에르 아펠과 같은 크기**.
#   기준 = 다이얼 중심 → 케이스 왼쪽 끝 거리 (원본 1500px 기준): 피에르 정면 361 / 알함브라 정면 285 / 레이디 348,
#   피에르 3/4 291 / 알함브라 3/4 336 → 크기 = 피에르 값 ÷ 각 값
# (id, 공식 폴더, 정면 번호, 정면 다이얼 중심, 정면 크기, 다른 각도 번호, 다른 각도 다이얼 중심, 다른 각도 크기)
WATCH_TEMPLATE = "pierre-arpels-38-wg"
WATCHES = [
    ("pierre-arpels-38-wg", "cinderella__watch", 0, (745.6, 723.6), 1.0, 2, (590.4, 719.0), 1.0),
    ("alhambra-watch-medium-wg", "cinderella__watch-alhambra", 0, (746.4, 745.0), 361 / 285, 3, (666.0, 734.0), 291 / 336),
    # 정면 대체컷(두 연인이 만난 장면)은 정면과 같은 구도 → 같은 중심·같은 크기
    ("lady-arpels-pont-des-amoureux", "cinderella__watch-lady-arpels", 0, (740.0, 723.3), 361 / 348, 1, (740.0, 723.3), 361 / 348),
]
WATCH_PAD = 150  # 출력 px (= PSD 50px) 좌우 여유

_session = None


def cutout(path: Path, deshadow: bool = False) -> Image.Image:
    """공식 사진은 대부분 **배경이 이미 투명한 PNG** (그림자는 반투명으로 들어 있음) → 원본 알파를 그대로 쓴다.
    투명도가 없는 사진(JPEG 착용 컷 등)만 rembg 로 배경 제거.
    deshadow: 반투명 그림자 제거 (알파 120 이하 → 0, 200 이상 그대로, 사이는 부드럽게)."""
    global _session
    im = Image.open(path)
    im.thumbnail((WORK, WORK))
    has_alpha = im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info)
    if has_alpha and im.convert("RGBA").getchannel("A").getextrema()[0] < 250:
        out = im.convert("RGBA")
    else:
        from rembg import new_session, remove  # 투명도 없는 사진에만 필요 (pip install rembg)

        _session = _session or new_session("isnet-general-use")
        out = remove(im.convert("RGB"), session=_session, post_process_mask=True).convert("RGBA")
    if deshadow:
        a = np.asarray(out.getchannel("A")).astype(np.float32)
        t = np.clip((a - 120) / 80, 0, 1)
        out.putalpha(Image.fromarray((a * t * t * (3 - 2 * t)).astype(np.uint8), "L"))
    return out


# (remove_shadow: rembg 로 배경을 지우던 때의 그림자 제거 — 공식 사진 원본 투명도를 쓰게 되면서 안 씀, 2026-11-29 삭제)


def solid_bbox(im: Image.Image, thr: int = 200):
    a = np.asarray(im.getchannel("A")) >= thr
    ys, xs = np.nonzero(a)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def place(src: Image.Image, pivot: tuple[float, float], k: float, at: tuple[float, float], size: tuple[int, int]) -> Image.Image:
    """src(WORK 좌표)를 배율 k 로 키워 pivot 이 출력의 at 에 오도록 size 캔버스에 놓는다 (밖은 투명)"""
    W, H = size
    box = (pivot[0] - at[0] / k, pivot[1] - at[1] / k, pivot[0] + (W - at[0]) / k, pivot[1] + (H - at[1]) / k)
    return src.transform((W, H), Image.EXTENT, box, Image.BICUBIC)


def fade_cut_edges(src: Image.Image, F: int = 60) -> Image.Image:
    """원본 사진 위/아래 끝에서 잘린 내용(스트랩)을 끝 F px 에서 서서히 사라지게"""
    al = np.asarray(src.getchannel("A")).astype(np.float32)
    ramp = np.ones(src.height, np.float32)
    if al[:2].max() > 10:
        ramp[:F] = np.linspace(0, 1, F)
    if al[-2:].max() > 10:
        ramp[-F:] = np.linspace(1, 0, F)
    if ramp.min() == 1:
        return src
    out = src.copy()
    out.putalpha(Image.fromarray((al * ramp[:, None]).astype(np.uint8), "L"))
    return out


def main_watches(tale: str = "cinderella"):
    psd = Image.open(ROOT / "assets" / f"{tale}-detail" / "product.webp").convert("RGBA")
    PW, PH = psd.size
    out_dir = ROOT / "assets" / "products" / tale
    out_dir.mkdir(parents=True, exist_ok=True)
    k_out = 3  # 상세 PSD 제품(233x368) × 3 = 699x1104 (예전 이미지와 같은 해상도)
    OW, OH = PW * k_out + 2 * WATCH_PAD, PH * k_out

    # 배율·다이얼 위치: 템플릿(피에르 아펠) 정면을 PSD 제품 자리와 같은 구도로 맞춘 값
    t = next(w for w in WATCHES if w[0] == WATCH_TEMPLATE)
    t_front = cutout(OFFICIAL / t[1] / f"{t[2]}.png")  # t = (id, 폴더, 정면 번호, 정면 다이얼 중심, …)
    px0, py0, px1, py1 = solid_bbox(psd)
    ox0, oy0, ox1, oy1 = solid_bbox(t_front)
    s = (py1 - py0) / (oy1 - oy0) * k_out  # WORK px → 출력 px
    # PSD 구도에서 템플릿 다이얼이 놓이는 자리 (+ 좌우 여유)
    at = (WATCH_PAD + (t[3][0] - ox0) * s + px0 * k_out, (t[3][1] - oy0) * s + py0 * k_out)
    print(f"  배율 {s:.4f}, 다이얼 중심 → 출력 ({at[0]:.1f}, {at[1]:.1f}) / 캔버스 {OW}x{OH}", flush=True)

    # 받침대 (2026-11-29 사용자 "피에르 워치만 받침대 위치랑 안 맞는다" → "모두 피에르처럼"):
    # 피에르 아펠(PSD) 스트랩 끝은 받침대 윗면 위에 놓임. 다른 시계는 스트랩이 길어 받침대 앞 테두리까지 내려왔음
    # → 피에르 정면 스트랩 끝 높이(진한 부분의 맨 아래)에서 다른 시계 스트랩을 자름 (끝 6px 만 부드럽게)
    t_out = place(fade_cut_edges(t_front), t[3], s, at, (OW, OH))
    rest_y = int(np.nonzero((np.asarray(t_out.getchannel("A")) > 200).any(1))[0].max()) + 1
    print(f"  받침대 윗면(피에르 스트랩 끝) y = {rest_y}", flush=True)

    def rest_on_pedestal(im: Image.Image) -> Image.Image:
        al = np.asarray(im.getchannel("A")).astype(np.float32)
        ramp = np.ones(im.height, np.float32)
        ramp[rest_y:] = 0
        ramp[rest_y - 6: rest_y] = np.linspace(1, 0, 6)
        out = im.copy()
        out.putalpha(Image.fromarray((al * ramp[:, None]).astype(np.uint8), "L"))
        return out

    tiles = [("PSD", psd)]
    for pid, folder, fn, fpiv, fsize, an, apiv, size in WATCHES:
        front = cutout(OFFICIAL / folder / f"{fn}.png")
        f = place(fade_cut_edges(front), fpiv, s * fsize, at, (OW, OH))
        if pid != WATCH_TEMPLATE:
            f = rest_on_pedestal(f)
        f.save(out_dir / f"{pid}.webp", "WEBP", quality=90, method=6)
        same_shot = (an == fn) or (apiv == fpiv and size == fsize)
        angle = cutout(OFFICIAL / folder / f"{an}.png", deshadow=not same_shot)
        a = place(fade_cut_edges(angle), apiv, s * size, at, (OW, OH))
        if pid != WATCH_TEMPLATE:
            a = rest_on_pedestal(a)
        a.save(out_dir / f"{pid}-angle.webp", "WEBP", quality=90, method=6)
        tiles += [(pid, f), (pid + " (angle)", a)]
        print(f"  {pid}: {OW}x{OH}", flush=True)

    T = 300
    sheet = Image.new("RGB", (T * len(tiles), int(T * OH / OW) + 20), (22, 48, 95))
    d = ImageDraw.Draw(sheet)
    for i, (n, im) in enumerate(tiles):
        c = im.copy()
        c.thumbnail((T - 6, sheet.height - 20))
        sheet.paste(c, (i * T + (T - c.width) // 2, 20), c)
        d.text((i * T + 4, 3), n[:34], fill="white")
        if n != "PSD":  # 다이얼 중심 표시
            sx = c.width / OW
            cx, cy = i * T + (T - c.width) // 2 + at[0] * sx, 20 + at[1] * sx
            d.line((cx - 8, cy, cx + 8, cy), fill=(255, 60, 60)); d.line((cx, cy - 8, cx, cy + 8), fill=(255, 60, 60))
    sheet.save(ROOT / "tools" / "_inspect" / f"products_{tale}.png")
    print(f"== {tale}: {len(WATCHES)}개 → assets/products/{tale}/ (DETAIL_IMAGE_BOX 좌우 +{WATCH_PAD // k_out}px)", flush=True)


def main(tale: str):
    if tale == "cinderella":
        return main_watches(tale)
    template_id, items = PRODUCTS[tale]
    psd = Image.open(ROOT / "assets" / f"{tale}-detail" / "product.webp").convert("RGBA")
    PW, PH = psd.size
    out_dir = ROOT / "assets" / "products" / tale
    out_dir.mkdir(parents=True, exist_ok=True)

    cut = {}
    for pid, folder, front, angle in items:
        print(f"  배경 제거: {pid}", flush=True)
        cut[pid] = (cutout(OFFICIAL / folder / f"{front}.png"), cutout(OFFICIAL / folder / f"{angle}.png", deshadow=True))

    # 템플릿: PSD 제품(진한 부분) 상자 ↔ 공식 사진(진한 부분) 상자 → PSD 영역이 공식 사진의 어디인지
    px0, py0, px1, py1 = solid_bbox(psd)
    ox0, oy0, ox1, oy1 = solid_bbox(cut[template_id][0])
    s = (py1 - py0) / (oy1 - oy0)  # 공식 px → PSD px
    crop = (ox0 - px0 / s, oy0 - py0 / s, ox0 + (PW - px0) / s, oy0 + (PH - py0) / s)
    print(f"  구도: 배율 {s:.3f}, 공식 사진 영역 {tuple(round(v) for v in crop)}", flush=True)

    OW, OH = PW * SCALE_OUT, PH * SCALE_OUT
    tiles = []
    for pid, *_ in items:
        front, angle = cut[pid]
        f = front.crop(tuple(round(v) for v in crop)).resize((OW, OH), Image.LANCZOS)
        f.save(out_dir / f"{pid}.webp", "WEBP", quality=90, method=6)
        # 다른 각도: 내용을 상자 안에 맞춤(contain), 아래쪽 정렬은 정면 제품 바닥과 맞춤
        a = angle.crop(angle.getchannel("A").getbbox())
        fb = solid_bbox(f, 128)
        box_h = fb[3] - fb[1]
        k = min(OW * 0.9 / a.width, box_h * 1.05 / a.height)
        a = a.resize((max(1, round(a.width * k)), max(1, round(a.height * k))), Image.LANCZOS)
        canvas = Image.new("RGBA", (OW, OH), (0, 0, 0, 0))
        canvas.alpha_composite(a, ((OW - a.width) // 2, max(0, fb[3] - a.height)))
        canvas.save(out_dir / f"{pid}-angle.webp", "WEBP", quality=90, method=6)
        tiles += [(pid, f), (pid + " (angle)", canvas)]
        print(f"  {pid}: {OW}x{OH}", flush=True)

    # 검수 이미지
    T = 260
    sheet = Image.new("RGB", (T * 2 * 3, (T + 18) * ((len(tiles) + 5) // 6) + 18), (22, 48, 95))
    d = ImageDraw.Draw(sheet)
    for i, (n, im) in enumerate([("PSD", psd)] + tiles):
        x, y = (i % 6) * T, (i // 6) * (T + 18)
        t = im.copy()
        t.thumbnail((T - 10, T - 10))
        sheet.paste(t, (x + (T - t.width) // 2, y + 18), t)
        d.text((x + 4, y + 3), n[:38], fill="white")
    (ROOT / "tools" / "_inspect").mkdir(exist_ok=True)
    sheet.save(ROOT / "tools" / "_inspect" / f"products_{tale}.png")
    print(f"== {tale}: {len(items)}개 → assets/products/{tale}/", flush=True)


if __name__ == "__main__":
    for t in sys.argv[1:] or [*PRODUCTS, "cinderella"]:
        main(t)
