from __future__ import annotations

import json
from pathlib import Path



# chmod u+w src/assets src/repository
TARGETS = [
    {
        "root_dir": "src/assets",
        "out_file": "src/assets/manifest.json",
        "url_prefix": "/src/assets",
    },
    {
        "root_dir": "src/repository",
        "out_file": "src/repository/manifest.json",
        "url_prefix": "/src/repository",
    },
]

COMPLEX_TYPES = [
    (".scenes.json", "scene"),
    (".scene.json", "scene"),
    (".texture.json", "texture"),
    (".textures.json", "texture"),
    (".material.json", "material"),
    (".materials.json", "material"),
]

EXT_TYPES = {
    ".json": "json",
    ".mp3": "audio",
    ".ogg": "audio",
    ".wav": "audio",
    ".png": "image",
    ".jpg": "image",
    ".jpeg": "image",
    ".webp": "image",
    ".avif": "image",
    ".svg": "image",
    ".hdr": "hdr",
    ".exr": "hdr",
    ".gltf": "model",
    ".glb": "model",
    ".fbx": "model",
    ".txt": "text",
    ".local": "text",
}


def _detect_type_and_id(filename: str, rel_no_ext: str) -> tuple[str, str, str]:
    lower_name = filename.lower()
    for suffix, asset_type in COMPLEX_TYPES:
        if lower_name.endswith(suffix):
            clean_id = rel_no_ext[: -len(suffix)] if rel_no_ext.lower().endswith(suffix) else rel_no_ext
            return asset_type, suffix, clean_id

    ext = Path(filename).suffix.lower()
    asset_type = EXT_TYPES.get(ext, "blob")
    return asset_type, ext, rel_no_ext


def create_manifest(
    root_dir: str | Path,
    out_file: str | Path,
    url_prefix: str,
) -> list[dict]:
    root = Path(root_dir)
    out = Path(out_file)
    prefix = url_prefix.rstrip("/")

    items = []
    files = sorted(
        (p for p in root.rglob("*") if p.is_file() and not p.name.startswith(".")),
        key=lambda p: p.as_posix(),
    )

    for file_path in files:
        rel_posix = file_path.relative_to(root).as_posix()
        parts = rel_posix.split("/")
        category = parts[0] if len(parts) > 1 else "root"

        rel_without_last_ext = str(Path(rel_posix).with_suffix("")).replace("\\", "/")
        asset_type, ext, asset_id = _detect_type_and_id(file_path.name, rel_without_last_ext)

        items.append({
            "id": asset_id,
            "category": category,
            "type": asset_type,
            "path": f"{prefix}/{rel_posix}",
            "file_name": file_path.name,
            "ext": ext,
            "size": file_path.stat().st_size,
        })

    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(items, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return items


def run_manifests(targets: list[dict[str, str]]) -> None:
    for target in targets:
        create_manifest(
            root_dir=target["root_dir"],
            out_file=target["out_file"],
            url_prefix=target["url_prefix"],
        )


if __name__ == "__main__":
    run_manifests(TARGETS)

