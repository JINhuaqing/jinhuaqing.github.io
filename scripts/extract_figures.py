"""Render the selected figure regions with Poppler and encode lossless WebP files."""

import argparse
import subprocess
import tempfile
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "images" / "papers"


def data(name):
    return yaml.safe_load((ROOT / "_data" / name).read_text(encoding="utf-8"))


def render(key, figure, pdf):
    x0, y0, x1, y1 = figure["crop"]
    width, height = x1 - x0, y1 - y0
    page = str(figure["page"])
    if not pdf.is_file():
        raise FileNotFoundError(pdf)
    with tempfile.TemporaryDirectory() as folder:
        stem = Path(folder) / "figure"
        # Render directly from the PDF at both densities to keep fine text sharp.
        for suffix, edge in [("-thumb", 720), ("", 2100)]:
            dpi = round(72 * edge / max(width, height))
            x, y, w, h = (str(round(v * dpi / 72)) for v in (x0, y0, width, height))
            subprocess.run([
                "pdftoppm", "-png", "-singlefile", "-f", page, "-l", page,
                "-r", str(dpi), "-x", x, "-y", y, "-W", w, "-H", h, pdf, stem
            ], check=True)
            subprocess.run([
                "cwebp", "-quiet", "-lossless", stem.with_suffix(".png"),
                "-o", OUT / f"{key}{suffix}.webp"
            ], check=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("keys", nargs="*", help="BibTeX IDs, defaults to all figures")
    parser.add_argument("--sources", type=Path, help="Folder with versioned arXiv PDFs")
    parser.add_argument("--pdf", type=Path, help="Use this local PDF for one key")
    args = parser.parse_args()
    if args.pdf and (len(args.keys) != 1 or args.sources):
        parser.error("--pdf requires exactly one key and cannot be combined with --sources")
    figures = data("pub_figures.yml")
    overrides = data("pub_overrides.yml")
    OUT.mkdir(parents=True, exist_ok=True)
    for key in args.keys or figures:
        fig = figures[key]
        if args.pdf:
            pdf = args.pdf
        elif "source" in fig:
            if not args.sources:
                parser.error("Provide --sources with local copies of the linked preprints")
            pdf = args.sources / (fig["source"].split("/")[-1] + ".pdf")
        else:
            entry = overrides[key]
            pdf = ROOT / (entry.get("pdf") or entry["title_url"]).lstrip("/")
        render(key, fig, pdf)
