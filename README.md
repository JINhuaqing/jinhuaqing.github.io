Site: https://jinhuaqing.github.io/

This site was originally forked from [Academic Pages](https://github.com/academicpages/academicpages.github.io).

## Local setup and preview

**Requirements**

- **Ruby** and **Bundler** (the [`Gemfile`](Gemfile) uses the `github-pages` gem so your local Jekyll version matches GitHub Pages).
- **Python 3** is only needed if you regenerate publications from BibTeX (see [Publications (BibTeX)](#publications-bibtex) below).

**Install Ruby dependencies**

```bash
bundle install
```

**Run a local site with live reload**

```bash
make serve
```

This sets `LANG` and `LC_ALL` to UTF-8 and runs `bundle exec jekyll serve --livereload`. Open **http://127.0.0.1:4000/** (or the URL printed in the terminal).

**Alternative (without Make)**

```bash
export LANG=C.UTF-8 LC_ALL=C.UTF-8
bundle exec jekyll serve --livereload
```

If you change [`_config.yml`](_config.yml), stop the server (Ctrl+C) and start it again so Jekyll reloads configuration.

**What the site uses**

The shared layout is [`_layouts/journal.html`](_layouts/journal.html) with styles in [`assets/css/journal.css`](assets/css/journal.css). Page content lives under [`_pages/`](_pages/) (home, publications, teaching, talks, etc.), data under [`_data/`](_data/), and static files under [`files/`](files/) and [`images/`](images/). The Jekyll build does **not** read anything under `others/`; that directory is listed in `exclude` in [`_config.yml`](_config.yml) so it is not copied into `_site` if it exists in your clone.

## GitHub Pages deployment

This repository follows the usual **user site** pattern: **`username.github.io`** is built from the **default branch** (often `main`) with the site at the **repository root** (no `docs/` folder).

1. Push your commits to GitHub on the branch that Pages uses (check **Settings → Pages → Build and deployment → Branch**).
2. GitHub Pages runs Jekyll with the same stack as the `github-pages` gem. The live URL is **https://jinhuaqing.github.io/** when the build finishes (refresh after a minute if you do not see updates).

**Continuous integration**

The workflow [`.github/workflows/jekyll.yml`](.github/workflows/jekyll.yml) runs on pushes and pull requests: it installs Ruby and Python, runs `python scripts/bib_to_jekyll.py` after `pip install`, checks that [`_data/publications_generated.yml`](_data/publications_generated.yml) matches the committed file (`git diff --exit-code`), then runs `bundle exec jekyll build`. A failing workflow means the site would not build cleanly; fix errors before merging.

## News

The English and Chinese homepages show the five most recent eligible entries marked `featured: true`. [News](/news/) and its [Chinese edition](/zh/news/) show the full history, including unfeatured entries. Dates, categories and destinations are shared. Future dates are excluded at build time and become eligible at the first build on or after the date.

- **Talks** come directly from [`_data/talks.yml`](_data/talks.yml). Add `featured: true` to an appearance to nominate it for the homepage. Set `venue_zh` for a Chinese venue name. Use `published: false` to omit the appearance from News only.
- **Papers and preprints** become candidates automatically with `make pubs`. Dates use the available BibTeX year and month or the month encoded in an arXiv preprint ID. Manuscripts without a public link stay hidden. Do not edit generated candidates.
- **Editorial choices** go in [`_data/news.yml`](_data/news.yml). Add an entry to `items` with the citation key, category (`paper`, `preprint` or `accepted`), date and featured flag. It replaces the automatic candidate for that paper. For acceptance, supply the confirmed acceptance date and journal. To keep both a preprint and its later acceptance, list both events. Use `published: false` to suppress a candidate completely.

```yaml
  - paper: cai2027conformal
    category: accepted
    date: "2026-11"
    journal: Biometrics
    featured: true
```

Paper titles and links default to the Publications entry. Supply optional `en`, `zh` or `url` overrides. To enable manual news later, add the desired category (`award`, `recruitment` or `event`) to `enabled` and append a bilingual item:

```yaml
  - category: event
    date: "2026-12"
    en: Research workshop
    zh: 学术研讨会
    url: https://example.org/workshop
    featured: false
```

## Talks

Add one entry per appearance anywhere in [`_data/talks.yml`](_data/talks.yml). Only `title`, `date` and `venue` are required. Quote titles containing a colon. No HTML or `make pubs` step is needed.

```yaml
- title: "Dynamic Manifold Learning"
  date: "2026-12"
  venue: Conference Name
  location: Beijing, China
  language: Chinese
  slides: /files/slides/example.pdf
  video: https://example.org/video
  abstract: >-
    Write a short description of the talk here.
```

Use `online: true` for a remote presentation. Put slide files in `files/slides/` or supply a public URL. Use `abstract` for expandable text or `abstract_url` for a link. Omit resources that are unavailable.

Dates use Beijing time. A day (`YYYY-MM-DD`) stays upcoming through that day. A month (`YYYY-MM`) stays upcoming until the month begins. Give the exact day for a scheduled talk later this month.

Repeat the same title for each venue. The page filters appearances by year, separates upcoming and past dates, then groups identical titles within each section. Both groups and appearances are ordered newest first. Empty sections are hidden.

## Publications (BibTeX)

Sources:

- [`bibliography/publications.bib`](bibliography/publications.bib) and [`bibliography/manuscripts.bib`](bibliography/manuscripts.bib) — edit these to add or change papers.
- [`_data/pub_categories.yml`](_data/pub_categories.yml) — the All publications tab lists entries under `publications`, and the Manuscripts tab lists entries under `manuscripts`. The ordered `selected` list controls highlights on both homepages.
- [`_data/pub_overrides.yml`](_data/pub_overrides.yml) — optional PDF, supplement, code, and extra links keyed by BibTeX entry ID. A local `title_url` ending in `.pdf` doubles as the PDF link. Use `pdf` when the title goes to a different page. Use `area` to classify a manuscript and `home_label` to shorten a journal label.
- [`_data/pub_abstracts.yml`](_data/pub_abstracts.yml) — full text extracted from local paper PDFs, keyed by citation ID. This takes priority over the BibTeX abstract. Use `abstract_brief` in the overrides for a labeled summary when the full abstract is unavailable. The Abstract control appears only when there is text to display.

After changing any of the above, regenerate the Jekyll data file and commit it:

```bash
make pubs
```

The first run creates a local virtualenv `.venv-bib/`, installs `scripts/requirements-bib.txt`, then runs the generator. You do **not** need to install a separate Python distribution beyond the `python3` already on your Mac.

This writes [`_data/publications_generated.yml`](_data/publications_generated.yml), which [`_pages/publications.md`](_pages/publications.md) uses to render the list.

If you maintain BibTeX in a separate LaTeX CV project, copy updated `.bib` files into [`bibliography/`](bibliography/) here, then run `make pubs` again.

### Paper figures

[`_data/pub_figures.yml`](_data/pub_figures.yml) identifies one figure per paper by BibTeX ID, PDF page (counted from 1), original figure number and a short description. Crop coordinates are PDF points from the top left. Entries without a figure keep the text-only layout.

Commit the thumbnail and enlarged WebP files in `images/papers/`. The site builds without PDF tools. To regenerate one pair, install Poppler and WebP command-line tools, then run the following after `make pubs`.

```bash
.venv-bib/bin/python scripts/extract_figures.py jin2023dynamic
```

For a preprint, save the version specified in `source` as e.g. `2408.01582v1.pdf` outside the repository. Pass its parent directory via `--sources`. Omitting the paper IDs renders the entire collection. Check the axes, legends and page links whenever the PDF changes.
