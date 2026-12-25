---
name: update-homepage-publications
description: Add or synchronize papers on Huaqing Jin's Jekyll homepage from BibTeX and optional PDFs. Use for new publications, manuscript transitions, missing full texts, paper links, abstracts or original publication figures in jinhuaqing.github.io.
---

# Update homepage publications

Work from the root of the user's `jinhuaqing.github.io` checkout. Treat BibTeX as sufficient input. The user may paste entries, attach a file or edit the bibliography in place. Handle discovery, PDF retrieval, classification, metadata, figure selection, rendering and verification yourself. Follow narrower requests when given.

## Identify affected records

- Inspect the working tree, including staged and untracked files. Check both `bibliography/publications.bib` and `bibliography/manuscripts.bib`, the current `_data/pub_*.yml` files and `files/`. Preserve unrelated changes. A pasted or attached entry belongs in the appropriate bibliography exactly once.
- Use the site's `.venv-bib/bin/python`. If missing, create the venv with `python3 -m venv .venv-bib` and install `scripts/requirements-bib.txt` into it. Use `SKILL=skills/update-homepage-publications` below, or the directory of this SKILL.md if installed separately.
- Run `.venv-bib/bin/python "$SKILL/scripts/audit.py"` before editing. Compare the BibTeX diff as well. A preexisting warning about an unrelated record does not expand the request. For a general sync, include uncategorized entries even when already committed, newly supplied files, and changed records. For an explicit backfill, include the requested missing PDFs or figures.
- Match by normalized DOI, arXiv identifier and title plus author list. Check a changed title across versions before merging. The site lowercases citation IDs. Avoid duplicate keys and repeated rows. Preserve existing IDs and author role markers (`+`, `*`) when still applicable. On publication, migrate the manuscript, its metadata and links together. If an ID must change, also update selected IDs, image filenames and references.

## Resolve the paper and PDF

1. Check any supplied PDF, local file links, new files and existing paper URLs. Inspect the first page, even for a matching filename. Distinguish the main paper from supplements and unrelated versions.
2. **When the PDF is missing, actively search the web.** Check the DOI landing page, publisher open-access copy, public preprint records, PubMed Central and institutional or author repositories. Search by quoted title plus author surnames when identifiers are absent or inconclusive. Use public citation details only. Keep private attachments and unpublished text local. Respect an explicit request to stay offline.
3. Retrieve a candidate into a fresh scratch directory outside the checkout. Use a stable HTTPS URL, follow redirects and reject HTML login pages, expired links and unreadable downloads. For example:

```bash
work=$(mktemp -d)
curl -fLsS --max-time 90 --proto '=https' --proto-redir '=https' "$url" -o "$work/paper.pdf"
pdfinfo "$work/paper.pdf"
pdftotext -f 1 -l 1 "$work/paper.pdf" -
```

4. Verify title, authors, identifier and version against the entry. Allow for preprint and publication dates to differ. Prefer the published version when available. When relying on a preprint, identify it and pin the figure source to the exact version used. Preserve the journal citation. Check other legitimate sources if the first candidate fails.
5. Keep supplied site PDFs under `files/` with stable, case-correct names. For a web copy, prefer a direct public PDF link and use a temporary local copy for extraction. Only redistribute a downloaded file when permitted. Never bypass access controls. If no reliable public copy is available, finish the bibliographic update, link a verified landing page, omit unavailable fields and report the gap. Do not require a PDF to proceed or invent an abstract or illustration.

## Populate site data

- In `_data/pub_categories.yml`, assign each publication to exactly one existing research section based on its main contribution. Use `manuscripts` for work under review and set the research `area` for filtering in `_data/pub_overrides.yml`. Keep the ordered `selected` list for both homepages unchanged unless asked.
- Check the generated News candidate and any editorial entries in `_data/news.yml` for the affected key. Preserve existing announcements when a paper moves out of Manuscripts. Update references if the key changes. Only add an acceptance announcement with a confirmed date and journal. Keep featured choices unchanged unless requested.
- Keep bibliographic fields in BibTeX. Verify missing DOI, journal, publication details and status from primary sources. Never infer acceptance from a preprint. Retain existing author order, protected capitalization and useful links.
- In `_data/pub_overrides.yml`, set `title_url` and, where available, `pdf`, `supp`, `code` and extra `links`. A title URL ending in `.pdf` already creates a PDF action. For a DOI landing page or extensionless PDF, specify the PDF separately. Use root-relative URLs for local files. Verify code and supplements belong to the same work.
- Check the abstract in the entry against the paper. Prefer an accurate full abstract from the supplied paper in `_data/pub_abstracts.yml` when needed. Repair column interleaving, accidental line breaks, ligatures and math transcription errors. For an online source, use a concise original summary in `abstract_brief` if the full text cannot be reproduced. Remove a stale brief when adding a full abstract so the label remains accurate. Never present a one-line CV note as the paper's full abstract.

## Choose one original figure per available paper

Use Poppler and WebP tools. Run the helper with the matched local file and a previously unused directory under `$work`.

```bash
.venv-bib/bin/python "$SKILL/scripts/review_pdf.py" "$pdf" "$work/$key-pages"
```

Read the figure captions and inspect the page previews. Caption detection is heuristic. Check other pages using `--pages 3 5 8` with a fresh output directory when captions are split, missed or embedded as images. For scanned PDFs, inspect rendered pages directly. Choose the single figure that best communicates the main method or result at thumbnail size. A clear model diagram, a brain map with supporting analysis or a comparison of trial designs may each be appropriate. Judge the paper individually. Avoid cropped panels that change the meaning, boilerplate, identifying patient details and decorative publisher art. Preserve all relevant panels, scales, axes and legends. If no suitable figure can be used, retain a text-only entry.

Record the selection in `_data/pub_figures.yml` under the lowercase citation ID. Use the one-based PDF page index, original figure number and a brief accurate English description. The crop is `[left, top, right, bottom]` in points from the top left. At 72 dpi the helper's original PNG pixel coordinates equal points. Account for any scaling in the viewer. Exclude the printed caption, article text, headers and adjacent figures. For a remote PDF, set `source` to the exact stable PDF URL without a page fragment. Omit it for a local file and ensure the override points to that file.

```bash
.venv-bib/bin/python scripts/extract_figures.py "$key" --pdf "$pdf"
make pubs
.venv-bib/bin/python "$SKILL/scripts/audit.py" --check
bundle exec jekyll build --destination "$work/site"
```

Render only the affected keys. Inspect both WebPs in `images/papers/` and adjust the crop until clean. For paper revisions, confirm the original figure still exists at the specified coordinates. Reuse unchanged, verified assets on repeated runs. Never hand-edit `_data/publications_generated.yml`.

## Verify and report

- Compare the regenerated records with the requested inputs, including publication year, author markers and clean exported BibTeX. Check local link case, PDF page destinations, the generated HTML and the actual thumbnail and enlarged image. Confirm search and filters find each affected item and that the figure viewer works at desktop and phone widths. Verify that All publications and Manuscripts match their respective categories without overlap. Recheck both homepages if affected. Verify a second generation is stable.
- Review the diff and untracked files. Keep scratch PDFs, contact sheets and temporary builds outside the repository. Report updated keys, category, verified source and version, chosen figure and page, validation and unresolved gaps. Leave commit, push and deployment to explicit requests.
