"""Publish an index of all Markdown profiles under templates."""
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
templates = root / "templates"
paths = sorted(
    path.relative_to(templates).as_posix()
    for path in templates.rglob("*.md")
    if path.read_text(encoding="utf-8-sig").startswith("---")
)
(templates / "index.json").write_text(
    json.dumps(paths, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
)
