"""List probable figure captions and render candidate pages for visual selection."""

import argparse
import re
import subprocess
from pathlib import Path

CAPTION = re.compile(r"^\s*f\s*i\s*g\s*(?:u\s*r\s*e|\.)\s*(?:s\s*)?\d+\b", re.I)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pdf", type=Path)
    parser.add_argument("output", type=Path, help="Fresh scratch directory outside the site")
    parser.add_argument("--pages", nargs="+", type=int, help="Override the automatic page selection")
    args = parser.parse_args()
    pdf = args.pdf.resolve()
    text = subprocess.check_output(["pdftotext", "-layout", pdf, "-"]).decode("utf-8")
    pages = text.split("\f")
    if pages and not pages[-1].strip():
        pages.pop()
    print("First page:", " ".join(text.split("\f")[0].split())[:500])
    candidates = set()
    for number, page in enumerate(pages, 1):
        for line in page.splitlines():
            if CAPTION.match(line):
                candidates.add(number)
                print(f"p. {number}: {' '.join(line.split())[:160]}")
    selected = sorted(set(args.pages or candidates))
    if not selected:
        print("No obvious captions. Inspect the PDF visually and rerun with --pages.")
        return
    if selected[0] < 1 or selected[-1] > len(pages):
        parser.error(f"Page outside 1–{len(pages)}")
    args.output.mkdir(parents=True, exist_ok=False)
    for number in selected:
        subprocess.run(["pdftoppm", "-f", str(number), "-l", str(number), "-singlefile",
                        "-r", "72", "-png", pdf, args.output / f"p{number:03}"], check=True)
    print(f"Rendered {len(selected)} pages at 72 dpi in {args.output}")


if __name__ == "__main__":
    main()
