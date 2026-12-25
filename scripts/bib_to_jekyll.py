#!/usr/bin/env python3
"""Merge bibliography/*.bib + _data/pub_*.yml -> _data/publications_generated.yml for Jekyll."""

from __future__ import annotations

import html
import re
import sys
from pathlib import Path

import bibtexparser
import yaml

ROOT = Path(__file__).resolve().parents[1]
BIB_DIR = ROOT / "bibliography"
DATA = ROOT / "_data"
OUT = DATA / "publications_generated.yml"


def initials(given: str) -> str:
    given = given.strip()
    if not given:
        return ""
    # Treat hyphens as word separators (e.g. Mi-Ok -> M.O.)
    tokens = [t for t in re.split(r"[\s\-]+", given) if t]
    return "".join(t[0] + "." for t in tokens)


def format_authors(raw: str) -> tuple[str, list[str]]:
    """Render the byline and record Huaqing Jin's roles from the same author list."""
    byline = []
    roles = []
    for author in re.split(r"\s+and\s+", raw.strip(), flags=re.IGNORECASE):
        family, comma, given = author.partition(",")
        if not comma:
            if author.casefold() != "huaqing jin":
                byline.append(html.escape(author))
                continue
            family, given = "Jin", "Huaqing"
        family, given = family.strip(), given.strip()
        name = family.rstrip("+*")
        markers = family[len(name):]
        if name.casefold() == "jin" and given.casefold().startswith("huaqing"):
            body = "<strong>Jin, H.</strong>"
            if not byline or "+" in markers:
                roles.append("first")
            if "*" in markers:
                roles.append("corresponding")
        else:
            body = f"{html.escape(name)}, {html.escape(initials(given))}"
        byline.append(body + "".join(f"<sup>{mark}</sup>" for mark in markers))
    return ", ".join(byline), roles


def venue_parts(entry: dict) -> tuple[str, str]:
    """Return (journal_or_booktitle, volume_pages_suffix)."""
    et = entry.get("ENTRYTYPE", "").lower()
    if et == "inproceedings":
        j = entry.get("booktitle", "").strip()
    else:
        j = entry.get("journal", "").strip()
    j = re.sub(r"\{([^}]+)\}", r"\1", j)
    vol = entry.get("volume", "").strip()
    num = entry.get("number", "").strip()
    pages = entry.get("pages", "").strip()
    bits = []
    if vol:
        bits.append(vol + (f"({num})" if num else ""))
    if pages:
        bits.append(pages)
    suffix = ", ".join(bits) if bits else ""
    return j, suffix


_MONTHS = {
    "jan": 1,
    "feb": 2,
    "mar": 3,
    "apr": 4,
    "may": 5,
    "jun": 6,
    "jul": 7,
    "aug": 8,
    "sep": 9,
    "oct": 10,
    "nov": 11,
    "dec": 12,
}


def chrono_key(entry: dict) -> tuple[int, int]:
    """(year, month). Missing month is 0 so it sorts after dated papers in that year."""
    year_s = re.sub(r"[{}]", "", str(entry.get("year", "")).strip())
    try:
        year = int(year_s)
    except ValueError:
        year = 0
    month_s = re.sub(r"[{}]", "", str(entry.get("month", "")).strip().lower())
    if month_s.isdigit():
        month = int(month_s)
    else:
        month = _MONTHS.get(month_s[:3], 0) if month_s else 0
    return year, month


def sort_keys_newest_first(keys: list, entries: dict[str, dict]) -> list:
    """Newest year first. Same year keeps the order in pub_categories.yml."""
    decorated = []
    for i, key in enumerate(keys):
        year, month = chrono_key(entries.get(str(key).lower(), {}))
        decorated.append((-year, -month, i, key))
    decorated.sort()
    return [key for *_, key in decorated]


def load_all_entries() -> dict[str, dict]:
    out: dict[str, dict] = {}
    for name in ("publications.bib", "manuscripts.bib"):
        path = BIB_DIR / name
        if not path.exists():
            continue
        with open(path, encoding="utf-8") as f:
            db = bibtexparser.loads(
                f.read(),
                bibtexparser.bparser.BibTexParser(
                    common_strings=True, ignore_nonstandard_types=False
                ),
            )
        for e in db.entries:
            out[e["ID"].lower()] = e
    return out


def citation(entry: dict, doi: str, url: str) -> str:
    """Export bibliographic fields, excluding CV annotations and author role markers."""
    fields = {k: entry[k] for k in (
        "author", "title", "journal", "booktitle", "year", "month", "volume",
        "number", "pages", "publisher", "organization", "issn"
    ) if entry.get(k)}
    fields["author"] = re.sub(r"[+*]+(?=,)", "", fields.get("author", ""))
    if doi:
        fields["doi"] = doi
    elif url:
        fields["url"] = url
    entry_type = entry["ENTRYTYPE"]
    if entry_type == "article" and not fields.get("journal"):
        entry_type = "unpublished"
        fields["note"] = "Manuscript"
    lines = [f"@{entry_type}{{{entry['ID']},"]
    lines.extend(f"  {k} = {{{v}}}," for k, v in fields.items())
    return "\n".join(lines + ["}"])


def build_item(key: str, entries: dict[str, dict], overrides: dict, area: str) -> dict | None:
    k = key.lower()
    if k not in entries:
        print(f"Warning: missing bib entry for key {key!r}", file=sys.stderr)
        return None
    e = entries[k]
    ovr = overrides.get(k, overrides.get(key, {}))
    auth, roles = format_authors(e.get("author", ""))
    title = html.escape(re.sub(r"\{([^}]+)\}", r"\1", e.get("title", "").replace("\n", " ")))
    journal, volpages = venue_parts(e)
    journal_esc = html.escape(journal)
    year = str(e.get("year", "")).strip()
    doi = re.sub(r"^https?://(?:dx\.)?doi\.org/", "", ovr.get("doi") or e.get("doi", "").strip())
    doi_url = f"https://doi.org/{doi}" if doi else ""
    url = (ovr.get("title_url") or e.get("url") or doi_url).replace(r"\_", "_")
    pdf = ovr.get("pdf") or (url if url.lower().endswith(".pdf") else "")
    status = ovr.get("status", "").strip()
    abstract = ovr.get("abstract_brief") or e.get("abstract", "")
    links = []
    for label, href in (("PDF", pdf), ("Code", ovr.get("code")),
                        ("Supplement", ovr.get("supp")), ("DOI", doi_url)):
        if href:
            links.append({"label": label, "url": href})
    for extra in ovr.get("links") or []:
        if isinstance(extra, dict) and extra.get("url"):
            links.append({"label": str(extra.get("label", "link")), "url": str(extra["url"])})

    venue_bits = []
    if journal_esc:
        venue_bits.append(f"<em>{journal_esc}</em>")
    if volpages:
        venue_bits.append(html.escape(volpages.replace("--", "–")))
    if year:
        venue_bits.append(html.escape(year))
    venue_html = ", ".join(venue_bits)

    return {
        "id": k,
        "authors_html": auth,
        "author_roles": roles,
        "title": title,
        "title_url": url or pdf or None,
        "year": year,
        "area": ovr.get("area", area),
        "home_label": ovr.get("home_label") or " · ".join(filter(None, (journal, year))),
        "abstract": " ".join(abstract.split()),
        "brief": bool(ovr.get("abstract_brief")),
        "bibtex": citation(e, doi, url if not url.startswith("/") else ""),
        "venue_html": venue_html,
        "status": status or None,
        "links": links,
    }


def news_candidate(item: dict, entry: dict, manuscript: bool) -> dict:
    """Keep the precision of the source date. Acceptance is a separate editorial fact."""
    year, month = chrono_key(entry)
    url = item["title_url"] or ""
    if manuscript:
        arxiv = re.search(r"arxiv\.org/(?:abs|pdf)/(\d{2})(\d{2})\.", url)
        if arxiv:
            year, month = 2000 + int(arxiv[1]), int(arxiv[2])
    date = str(year) if year else ""
    if date and 1 <= month <= 12:
        date += f"-{month:02d}"
    news = {"paper": item["id"], "category": "preprint" if manuscript else "paper", "date": date}
    if manuscript and not url:
        news["published"] = False
    return news


def main() -> None:
    entries = load_all_entries()
    with open(DATA / "pub_categories.yml", encoding="utf-8") as f:
        cats = yaml.safe_load(f)
    ovr_path = DATA / "pub_overrides.yml"
    overrides_all = {}
    if ovr_path.exists():
        with open(ovr_path, encoding="utf-8") as f:
            overrides_all = {str(k).lower(): v for k, v in yaml.safe_load(f).items()}

    manuscripts = []
    for key in sort_keys_newest_first(cats.get("manuscripts", []), entries):
        item = build_item(key, entries, overrides_all, "Manuscripts")
        if item:
            manuscripts.append(item)

    pub_sections = []
    for block in cats.get("publications", []):
        title = block.get("title", "")
        items = []
        for key in sort_keys_newest_first(block.get("keys", []), entries):
            item = build_item(key, entries, overrides_all, title)
            if item:
                items.append(item)
        pub_sections.append({"title": title, "items": items})

    ids = {item["id"] for group in pub_sections for item in group["items"]}
    ids.update(item["id"] for item in manuscripts)
    missing = set(cats.get("selected", [])) - ids
    if missing:
        raise ValueError(f"Unknown selected papers: {sorted(missing)}")
    candidates = [news_candidate(item, entries[item["id"]], True) for item in manuscripts]
    for group in pub_sections:
        candidates.extend(news_candidate(item, entries[item["id"]], False) for item in group["items"])
    out_doc = {"manuscripts": manuscripts, "publications": pub_sections, "news_candidates": candidates}
    with open(OUT, "w", encoding="utf-8") as f:
        yaml.dump(
            out_doc,
            f,
            allow_unicode=True,
            default_flow_style=False,
            sort_keys=False,
            width=4096,
        )
    print(f"Wrote {OUT.relative_to(ROOT)} ({len(manuscripts)} manuscripts, {len(pub_sections)} publication sections)")


if __name__ == "__main__":
    main()
