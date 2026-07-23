#!/usr/bin/env python3
"""Build the optional lifestyle activity atlas and QA artifacts."""

from __future__ import annotations

import json
from collections import deque
from pathlib import Path

from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parents[1]
SOURCE_DIR = ROOT / "assets" / "activity" / "source"
PET_DIR = ROOT / "assets" / "pet"
QA_DIR = ROOT / "qa"
PREVIEW_DIR = QA_DIR / "activity-previews"

CELL_WIDTH = 192
CELL_HEIGHT = 208
FRAME_COUNT = 8
PADDING = 4
STATES = [
    ("nap", "小憩", 5.0, 10_000),
    ("doze", "打盹", 4.0, 12_000),
    ("tv", "看电视", 5.0, 14_000),
    ("feast", "吃大餐", 5.5, 12_000),
    ("nails", "做美甲", 5.0, 13_000),
]


def alpha_bbox(image: Image.Image) -> tuple[int, int, int, int]:
    alpha = image.getchannel("A").point(lambda value: 255 if value > 8 else 0)
    bbox = alpha.getbbox()
    if bbox is None:
        raise ValueError("empty activity frame")
    return bbox


def remove_small_components(image: Image.Image) -> Image.Image:
    """Drop narrow neighboring-slot fragments while preserving real props."""
    alpha = image.getchannel("A")
    width, height = image.size
    pixels = alpha.load()
    visited = bytearray(width * height)
    components: list[list[tuple[int, int]]] = []

    for y in range(height):
        for x in range(width):
            offset = y * width + x
            if visited[offset] or pixels[x, y] <= 16:
                continue
            visited[offset] = 1
            queue: deque[tuple[int, int]] = deque([(x, y)])
            component: list[tuple[int, int]] = []
            while queue:
                current_x, current_y = queue.popleft()
                component.append((current_x, current_y))
                for next_x, next_y in (
                    (current_x - 1, current_y),
                    (current_x + 1, current_y),
                    (current_x, current_y - 1),
                    (current_x, current_y + 1),
                ):
                    if next_x < 0 or next_x >= width or next_y < 0 or next_y >= height:
                        continue
                    next_offset = next_y * width + next_x
                    if visited[next_offset] or pixels[next_x, next_y] <= 16:
                        continue
                    visited[next_offset] = 1
                    queue.append((next_x, next_y))
            components.append(component)

    if not components:
        return image
    largest_component = max(components, key=len)
    largest = len(largest_component)
    minimum_area = max(48, round(largest * 0.08))
    cleaned = image.copy()
    cleaned_pixels = cleaned.load()
    for component in components:
        touches_slot_edge = any(x <= 1 or x >= width - 2 for x, _ in component)
        if component is largest_component or (
            len(component) >= minimum_area and not touches_slot_edge
        ):
            continue
        for x, y in component:
            red, green, blue, _ = cleaned_pixels[x, y]
            cleaned_pixels[x, y] = (red, green, blue, 0)
    return cleaned


def split_strip(path: Path) -> list[Image.Image]:
    with Image.open(path) as opened:
        strip = opened.convert("RGBA")

    frames: list[Image.Image] = []
    for index in range(FRAME_COUNT):
        left = round(index * strip.width / FRAME_COUNT)
        right = round((index + 1) * strip.width / FRAME_COUNT)
        frame = strip.crop((left, 0, right, strip.height))
        edge_guard = max(3, round(frame.width * 0.025))
        frame.paste((0, 0, 0, 0), (0, 0, edge_guard, frame.height))
        frame.paste((0, 0, 0, 0), (frame.width - edge_guard, 0, frame.width, frame.height))
        frames.append(remove_small_components(frame))
    return frames


def normalize_row(frames: list[Image.Image]) -> list[Image.Image]:
    contents = [frame.crop(alpha_bbox(frame)) for frame in frames]
    viewport_width = max(content.width for content in contents) + PADDING * 2
    viewport_height = max(content.height for content in contents) + PADDING * 2
    scale = min(
        (CELL_WIDTH - PADDING * 2) / viewport_width,
        (CELL_HEIGHT - PADDING * 2) / viewport_height,
    )
    scaled_width = max(1, round(viewport_width * scale))
    scaled_height = max(1, round(viewport_height * scale))

    normalized: list[Image.Image] = []
    for content in contents:
        viewport = Image.new("RGBA", (viewport_width, viewport_height), (0, 0, 0, 0))
        x = (viewport_width - content.width) // 2
        y = viewport_height - content.height - PADDING
        viewport.alpha_composite(content, (x, y))
        resized = viewport.resize((scaled_width, scaled_height), Image.Resampling.LANCZOS)
        cell = Image.new("RGBA", (CELL_WIDTH, CELL_HEIGHT), (0, 0, 0, 0))
        cell.alpha_composite(
            resized,
            ((CELL_WIDTH - scaled_width) // 2, CELL_HEIGHT - scaled_height - PADDING),
        )
        normalized.append(cell)
    return normalized


def checkerboard(size: tuple[int, int], block: int = 12) -> Image.Image:
    image = Image.new("RGB", size, "#eef1f5")
    draw = ImageDraw.Draw(image)
    for y in range(0, size[1], block):
        for x in range(0, size[0], block):
            if (x // block + y // block) % 2:
                draw.rectangle((x, y, x + block - 1, y + block - 1), fill="#dfe4ea")
    return image


def compose_preview(frame: Image.Image) -> Image.Image:
    background = checkerboard(frame.size)
    background.paste(frame, (0, 0), frame)
    return background


def count_visible_blue(image: Image.Image) -> int:
    count = 0
    for red, green, blue, alpha in image.getdata():
        if alpha > 16 and blue > 220 and red < 35 and green < 45:
            count += 1
    return count


def build() -> None:
    PET_DIR.mkdir(parents=True, exist_ok=True)
    QA_DIR.mkdir(parents=True, exist_ok=True)
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)

    atlas = Image.new(
        "RGBA",
        (CELL_WIDTH * FRAME_COUNT, CELL_HEIGHT * len(STATES)),
        (0, 0, 0, 0),
    )
    manifest_states: dict[str, dict[str, object]] = {}
    validation_rows: list[dict[str, object]] = []
    contact = checkerboard(atlas.size)

    for row, (state, label, fps, duration_ms) in enumerate(STATES):
        source = SOURCE_DIR / f"{state}-transparent.png"
        frames = normalize_row(split_strip(source))
        cell_reports: list[dict[str, int]] = []

        for column, frame in enumerate(frames):
            x = column * CELL_WIDTH
            y = row * CELL_HEIGHT
            atlas.alpha_composite(frame, (x, y))
            contact.paste(frame, (x, y), frame)
            alpha = frame.getchannel("A")
            visible = sum(1 for value in alpha.getdata() if value > 0)
            edge = sum(1 for value in alpha.crop((0, 0, CELL_WIDTH, 1)).getdata() if value > 0)
            edge += sum(1 for value in alpha.crop((0, CELL_HEIGHT - 1, CELL_WIDTH, CELL_HEIGHT)).getdata() if value > 0)
            edge += sum(1 for value in alpha.crop((0, 0, 1, CELL_HEIGHT)).getdata() if value > 0)
            edge += sum(1 for value in alpha.crop((CELL_WIDTH - 1, 0, CELL_WIDTH, CELL_HEIGHT)).getdata() if value > 0)
            cell_reports.append(
                {
                    "column": column,
                    "visible_pixels": visible,
                    "edge_pixels": edge,
                    "visible_blue_pixels": count_visible_blue(frame),
                }
            )

        preview_frames = [compose_preview(frame) for frame in frames]
        frame_duration = round(1000 / fps)
        preview_frames[0].save(
            PREVIEW_DIR / f"{state}.gif",
            save_all=True,
            append_images=preview_frames[1:],
            duration=frame_duration,
            loop=0,
            disposal=2,
        )
        manifest_states[state] = {
            "label": label,
            "row": row,
            "frames": FRAME_COUNT,
            "fps": fps,
            "durationMs": duration_ms,
            "loop": True,
        }
        validation_rows.append({"state": state, "row": row, "cells": cell_reports})

    atlas_path = PET_DIR / "activities.webp"
    atlas.save(atlas_path, "WEBP", lossless=True, method=6)
    contact.save(QA_DIR / "activity-contact-sheet.png")

    manifest = {
        "version": 1,
        "atlas": "activities.webp",
        "cellWidth": CELL_WIDTH,
        "cellHeight": CELL_HEIGHT,
        "columns": FRAME_COUNT,
        "rows": len(STATES),
        "inactivityMs": 10_000,
        "states": manifest_states,
    }
    (PET_DIR / "activity-manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    errors: list[str] = []
    for row in validation_rows:
        for cell in row["cells"]:
            if cell["visible_pixels"] < 500:
                errors.append(f"{row['state']}:{cell['column']} is nearly empty")
            if cell["edge_pixels"]:
                errors.append(f"{row['state']}:{cell['column']} touches a cell edge")
            if cell["visible_blue_pixels"] > 12:
                errors.append(f"{row['state']}:{cell['column']} retains blue spill")

    validation = {
        "ok": not errors,
        "atlas": str(atlas_path),
        "width": atlas.width,
        "height": atlas.height,
        "mode": atlas.mode,
        "errors": errors,
        "rows": validation_rows,
    }
    (QA_DIR / "activity-validation.json").write_text(
        json.dumps(validation, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    with Image.open(PET_DIR / "spritesheet.webp") as opened:
        idle = opened.convert("RGBA").crop((0, 0, CELL_WIDTH, CELL_HEIGHT))
    icon = Image.new("RGBA", (256, 256), (0, 0, 0, 0))
    idle.thumbnail((184, 200), Image.Resampling.LANCZOS)
    icon.alpha_composite(idle, ((256 - idle.width) // 2, 256 - idle.height - 12))
    icon.save(PET_DIR / "icon.png")
    icon.save(PET_DIR / "icon.ico", sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])

    print(json.dumps({"ok": not errors, "atlas": str(atlas_path), "errors": errors}, ensure_ascii=False, indent=2))
    if errors:
        raise SystemExit(1)


if __name__ == "__main__":
    build()
