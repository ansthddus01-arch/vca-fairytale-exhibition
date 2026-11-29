"""extract_config.py 의 depth/pivot 을 기존 레이아웃 JSON 에 반영 (이미지 재렌더 없이).

사용법: python tools/sync_depths.py [slug ...]   (생략 시 전체)
"""
import json
import sys
from pathlib import Path

from extract_config import CONFIG

ROOT = Path(__file__).resolve().parent.parent

for slug in sys.argv[1:] or list(CONFIG):
    path = ROOT / "assets" / "layout" / f"{slug}.json"
    if not path.exists():
        continue
    layout = json.loads(path.read_text(encoding="utf-8"))
    rules = {r["id"]: r for r in CONFIG[slug]}
    for part in layout["parts"]:
        rule = rules.get(part["id"])
        if rule is None and part["id"].startswith("btn-"):
            rule = next((r for r in CONFIG[slug] if r.get("buttons")), None)
        if rule:
            part["depth"] = rule["depth"]
            if "pivot" in rule:
                part["pivot"] = rule["pivot"]
    path.write_text(json.dumps(layout, ensure_ascii=False, indent=2), encoding="utf-8")
    print(slug, [(p["id"], p["depth"]) for p in layout["parts"]])
