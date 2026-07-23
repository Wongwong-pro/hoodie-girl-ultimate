from __future__ import annotations

import json
from pathlib import Path

from PIL import Image, ImageFilter


ROOT = Path(__file__).resolve().parents[1]
CELL_SIZE = (192, 208)
SCALE = 2


def upscale_cell(cell: Image.Image) -> Image.Image:
    size = (CELL_SIZE[0] * SCALE, CELL_SIZE[1] * SCALE)
    resized = cell.convert("RGBA").resize(size, Image.Resampling.LANCZOS)
    red, green, blue, alpha = resized.split()
    rgb = Image.merge("RGB", (red, green, blue)).filter(
        ImageFilter.UnsharpMask(radius=1.15, percent=115, threshold=2)
    )
    sharp_red, sharp_green, sharp_blue = rgb.split()
    return Image.merge("RGBA", (sharp_red, sharp_green, sharp_blue, alpha))


def build(source_name: str, output_name: str) -> dict[str, object]:
    source_path = ROOT / "assets" / "pet" / source_name
    output_path = ROOT / "assets" / "pet" / output_name
    with Image.open(source_path) as source_image:
        source = source_image.convert("RGBA")

    if source.width % CELL_SIZE[0] or source.height % CELL_SIZE[1]:
        raise ValueError(f"{source_name} does not use {CELL_SIZE[0]}x{CELL_SIZE[1]} cells")

    columns = source.width // CELL_SIZE[0]
    rows = source.height // CELL_SIZE[1]
    output = Image.new("RGBA", (source.width * SCALE, source.height * SCALE), (0, 0, 0, 0))

    for row in range(rows):
        for column in range(columns):
            left = column * CELL_SIZE[0]
            top = row * CELL_SIZE[1]
            cell = source.crop((left, top, left + CELL_SIZE[0], top + CELL_SIZE[1]))
            output.alpha_composite(upscale_cell(cell), (left * SCALE, top * SCALE))

    output.save(output_path, "WEBP", lossless=True, quality=100, method=6, exact=True)
    return {
        "source": source_name,
        "output": output_name,
        "width": output.width,
        "height": output.height,
        "cellWidth": CELL_SIZE[0] * SCALE,
        "cellHeight": CELL_SIZE[1] * SCALE,
        "columns": columns,
        "rows": rows,
        "bytes": output_path.stat().st_size,
    }


def main() -> None:
    atlases = [
        build("spritesheet.webp", "spritesheet-hd.webp"),
        build("activities.webp", "activities-hd.webp"),
    ]
    report = {
        "ok": True,
        "scale": SCALE,
        "resampling": "per-cell LANCZOS plus light unsharp mask",
        "atlases": atlases,
    }
    report_path = ROOT / "qa" / "hd-atlas-validation.json"
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
