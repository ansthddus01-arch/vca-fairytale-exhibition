"""작업 전 PSD 업데이트 확인: 마지막 추출 이후 내용이 바뀐 PSD 가 있는지 알려 준다.

사용법: python tools/check_psd_updates.py
기준: assets/<slug>/_reference.webp (추출할 때 만든 PSD 병합 이미지)
  1) PSD 수정 시각이 추출보다 오래됐으면 → 최신
  2) 더 최근이면 PSD 병합 이미지(psd.topil, 빠름)를 _reference.webp 와 픽셀 비교
     → 같으면 '시각만 바뀜'(복사·재저장), 다르면 ★ 업데이트됨
  (폴더를 복사하면 수정 시각이 전부 새로워지므로 2번으로 실제 변경만 골라낸다)
"""
import datetime as dt
import io
import warnings
import logging

import numpy as np
from PIL import Image
from psd_tools import PSDImage

from scenes import PSD_DIR, ROOT, SCENES, psd_path

warnings.filterwarnings("ignore")
logging.disable(logging.WARNING)  # psd-tools 'Unknown key' 경고 숨김

# 같은 압축을 거친 뒤에도 눈에 띄게(채널 차이 > 40) 다른 픽셀만 센다
PIXEL_TOL = 40
CHANGED_MIN = 50    # 이보다 많이 다르면 내용이 바뀐 것


def fmt(ts: float) -> str:
    return dt.datetime.fromtimestamp(ts).strftime("%Y-%m-%d %H:%M:%S")


def changed_pixels(psd_file, ref_file):
    merged = PSDImage.open(psd_file).topil()
    if merged is None:
        return None
    # 추출 때와 똑같이 WebP q85 로 압축한 뒤 비교 → 내용이 같으면 차이 0
    buf = io.BytesIO()
    merged.convert("RGB").save(buf, "WEBP", quality=85)
    buf.seek(0)
    a = np.asarray(Image.open(buf).convert("RGB"), dtype=np.int16)
    b = np.asarray(Image.open(ref_file).convert("RGB"), dtype=np.int16)
    if a.shape != b.shape:
        return -1
    return int((np.abs(a - b).max(axis=2) > PIXEL_TOL).sum())


print(f"PSD 폴더: {PSD_DIR}\n")
updated = []
for slug, name in SCENES.items():
    psd = psd_path(slug)
    ref = ROOT / "assets" / slug / "_reference.webp"
    if not psd.exists():
        print(f"  ?  {slug:<18} PSD 없음: {name}")
        continue
    if not ref.exists():
        print(f"  !  {slug:<18} 아직 추출 안 됨 ({name})")
        updated.append(slug)
        continue
    p, r = psd.stat().st_mtime, ref.stat().st_mtime
    if p <= r:
        print(f"  ✓  {slug:<18} 최신        PSD {fmt(p)}  /  추출 {fmt(r)}")
        continue
    n = changed_pixels(psd, ref)
    if n is None:
        print(f"  ★  {slug:<18} 확인 불가(병합 이미지 없음) — 수정 시각만 더 최근  ({name})")
        updated.append(slug)
    elif n == -1:
        print(f"  ★  {slug:<18} 업데이트됨  캔버스 크기 변경  ({name})")
        updated.append(slug)
    elif n >= CHANGED_MIN:
        print(f"  ★  {slug:<18} 업데이트됨  {n:,}px 다름  PSD {fmt(p)}  ({name})")
        updated.append(slug)
    else:
        print(f"  ✓  {slug:<18} 내용 같음   (수정 시각만 바뀜, 차이 {n}px)")

print()
if updated:
    print("다시 추출 필요:", " ".join(updated))
    print("→ CLAUDE.md 6장 19번 절차(레이어 목록 비교 → range 번호 보정 → 재추출 → diff_check → 웹 확인)대로 진행")
else:
    print("모든 PSD 가 마지막 추출과 같습니다.")
