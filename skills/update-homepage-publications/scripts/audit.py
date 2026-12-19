"""Compare this homepage's BibTeX inputs, category lists and rendered data. Read only."""

import argparse
import re
import subprocess
from collections import Counter, defaultdict
from pathlib import Path

import bibtexparser
import yaml


def read_data(name):
    path = Path("_data", name + ".yml")
    return yaml.safe_load(path.read_text(encoding="utf-8")) if path.exists() else {}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Fail on unresolved inconsistencies")
    args = parser.parse_args()
    if not Path("scripts/bib_to_jekyll.py").is_file():
        parser.error("Run from the jinhuaqing.github.io checkout root")
    errors = []
    entries = {}
    matches = defaultdict(list)
    for group in ("publications", "manuscripts"):
        text = Path(f"bibliography/{group}.bib").read_text(encoding="utf-8")
        db = bibtexparser.loads(text, parser=bibtexparser.bparser.BibTexParser(
            common_strings=True, ignore_nonstandard_types=False))
        for row in db.entries:
            key = row["ID"].lower()
            if key in entries:
                errors.append(f"Duplicate citation key: {key}")
            entries[key] = (group, row)
            title = re.sub(r"[\W_]", "", row.get("title", "").casefold())
            doi = re.sub(r"^https?://(?:dx\.)?doi\.org/", "", row.get("doi", "").lower())
            if title:
                matches["title", title].append(key)
            if doi:
                matches["doi", doi].append(key)
    for (kind, _), keys in matches.items():
        if len(keys) > 1:
            print(f"Review matching {kind}: {', '.join(keys)}")

    categories = read_data("pub_categories")
    generated = read_data("publications_generated")
    configured = list(categories.get("manuscripts", []))
    for section in categories.get("publications", []):
        configured.extend(section["keys"])
    counts = Counter(configured)
    rows = list(generated.get("manuscripts", []))
    for section in generated.get("publications", []):
        rows.extend(section["items"])
    rendered = Counter(row["id"] for row in rows)
    for key, (group, entry) in entries.items():
        if not counts[key]:
            errors.append(f"Needs category: {key} ({group}) {entry.get('title', '')}")
        elif counts[key] != 1:
            errors.append(f"Listed {counts[key]} times: {key}")
        if counts[key] and (key in categories.get("manuscripts", [])) != (group == "manuscripts"):
            errors.append(f"Check manuscript/publication status: {key}")
    for key in set(counts) - entries.keys():
        errors.append(f"Missing BibTeX: {key}")
    if counts != rendered:
        errors.append("Generated IDs differ from configured IDs. Regenerate with make pubs.")
    for key in categories.get("selected", []):
        if not counts[key]:
            errors.append(f"Unknown selected ID: {key}")

    # Use the Git spelling on case-insensitive Macs, including newly added files.
    paths = subprocess.check_output(
        ["git", "ls-files", "--cached", "--others", "--exclude-standard", "-z",
         "--", "files", "images/papers"], text=True).split("\0")
    paths = {p for p in paths if p and Path(p).is_file()}
    figures = read_data("pub_figures")
    linked = set()
    for row in rows:
        key = row["id"]
        links = [link["url"] for link in row["links"]]
        for url in links + [row.get("title_url") or ""]:
            if url.startswith("/files/"):
                path = url[1:].split("#")[0]
                linked.add(path)
                if path not in paths:
                    errors.append(f"Missing file or wrong case: {key} {path}")
        citations = bibtexparser.loads(row["bibtex"]).entries
        if len(citations) != 1 or citations[0]["ID"].lower() != key:
            errors.append(f"Invalid exported BibTeX: {key}")
        pdf = next((link["url"] for link in row["links"] if link["label"] == "PDF"), None)
        if not pdf:
            print(f"No PDF link: {key}")
        elif key not in figures:
            print(f"No figure: {key}")
        if key in figures:
            fig = figures[key]
            if not (pdf or fig.get("source")):
                errors.append(f"Missing figure source: {key}")
            left, top, right, bottom = fig["crop"]
            if not (0 <= left < right and 0 <= top < bottom and fig["page"] > 0
                    and fig.get("number") and fig.get("caption")):
                errors.append(f"Invalid figure metadata: {key}")
            for suffix in ("-thumb.webp", ".webp"):
                name = f"images/papers/{key}{suffix}"
                if name not in paths or not Path(name).stat().st_size:
                    errors.append(f"Missing image: {name}")
    for name in sorted(paths - linked):
        if name.startswith("files/") and name.lower().endswith(".pdf"):
            print(f"Unlinked PDF: {name}")
    for message in errors:
        print(message)
    print(f"{len(entries)} BibTeX entries, {len(rows)} generated rows, {len(figures)} figure records")
    return 1 if args.check and errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
