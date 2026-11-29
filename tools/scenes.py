"""PSD 파일명 ↔ 씬 슬러그 매핑 (tools 공용)."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# 원본 PSD 폴더 후보 (앞에서부터, 히어로_02 PSD 가 들어 있는 첫 폴더):
#   2026-11-27 이후: Downloads/PSD/PSD/PSD  (프로젝트 = Downloads/PSD/반클리프 바이브코딩/반클리프 바이브코딩)
#   2026-11-26 구조: 프로젝트 옆 PSD/
#   그 이전: 프로젝트 루트
_CANDIDATES = [ROOT.parent.parent / "PSD" / "PSD", ROOT.parent / "PSD", ROOT]
PSD_DIR = next((d for d in _CANDIDATES if (d / "반클리프 마이크로 히어로_02.psd").is_file()), ROOT)

SCENES = {
    "intro": "반클리프 마이크로 히어로_01.psb",
    "gate": "반클리프 마이크로 히어로_02.psd",
    "collection": "반클리프 제품 컬렉션.psd",
    "cinderella": "반클리프 신데렐라_01.psd",
    "cinderella-detail": "반클리프 신데렐라_02.psd",
    "aladdin": "반클리프 알라딘_01.psd",
    "aladdin-detail": "반클리프 알라딘_02.psd",
    "mermaid": "반클리프 인어공주_01.psd",
    "mermaid-detail": "반클리프 인어공주_02.psd",
    "rapunzel": "반클리프_라푼젤_01.psd",
    "rapunzel-detail": "반클리프 라푼젤_02.psd",
}


def psd_path(slug: str) -> Path:
    return PSD_DIR / SCENES[slug]
