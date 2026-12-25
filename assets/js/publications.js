import { initTimeline } from './research-timeline.js';

(() => {
  const form = document.querySelector('#filters');
  if (!form) return;

  const { q, year, area, authorship } = form.elements;
  const scopes = [...form.querySelectorAll('[data-scope]')];
  const clear = form.querySelector('#clear');
  const count = form.querySelector('#result-count');
  const empty = document.querySelector('#empty');
  const normalize = value => value.normalize('NFKD').toLowerCase()
    .replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'").replace(/[‐‑–—]/g, '-');
  const papers = [...document.querySelectorAll('.paper')].map(node => ({
    node,
    text: normalize([...node.querySelectorAll('.byline, h2, .authors, .venue, .abstract p, textarea')]
      .map(element => element.textContent).join(' ')),
    year: node.dataset.year,
    area: node.dataset.area,
    roles: node.dataset.roles ? node.dataset.roles.split(' ') : ['other'],
    manuscript: node.hasAttribute('data-manuscript')
  }));
  let activeScope;
  let list;

  function filter() {
    const keywords = normalize(q.value.trim()).split(/\s+/);
    let total = 0;
    let manuscripts = 0;
    for (const paper of list) {
      paper.node.hidden = (year.value && paper.year !== year.value)
        || (area.value && paper.area !== area.value)
        || (authorship.value && !paper.roles.includes(authorship.value))
        || !keywords.every(word => paper.text.includes(word));
      if (!paper.node.hidden) {
        total++;
        if (paper.manuscript) manuscripts++;
      }
    }
    count.textContent = activeScope === 'combined'
      ? `${total} results · ${total - manuscripts} published · ${manuscripts} manuscript${manuscripts === 1 ? '' : 's'}`
      : total + ' of ' + list.length + (activeScope === 'manuscripts' ? ' manuscripts' : ' publications');
    empty.hidden = total !== 0;
    clear.disabled = !(q.value || year.value || area.value || authorship.value || activeScope === 'combined');
  }

  function setScope(scope) {
    activeScope = scope;
    scopes.forEach(button => {
      button.hidden = button.dataset.scope === 'combined' && scope !== 'combined';
      button.setAttribute('aria-pressed', button.dataset.scope === scope);
    });
    list = papers.filter(paper => scope === 'combined' || paper.manuscript === (scope === 'manuscripts'));
    papers.forEach(({ node }) => { node.hidden = true; });
    for (const field of [year, area]) {
      const available = new Set(list.map(paper => paper[field.name]));
      for (const option of field.options) {
        option.hidden = option.disabled = !!option.value && !available.has(option.value);
      }
      if (!available.has(field.value)) field.value = '';
    }
    filter();
  }

  function switchList(scope) {
    setScope(scope);
    history.replaceState(null, '', location.pathname + location.search + (scope === 'manuscripts' ? '#manuscripts' : ''));
  }

  // A plot selection can include both kinds of papers, unlike the two regular tabs.
  function showResults({ scope, field, value }) {
    form.reset();
    if (field) {
      const matches = papers.filter(p => field === 'authorship' ? p.roles.includes(value) : p[field] === value);
      scope = matches.some(p => p.manuscript)
        ? (matches.some(p => !p.manuscript) ? 'combined' : 'manuscripts')
        : 'all';
      form.elements[field].value = value;
    }
    switchList(scope);
    form.focus({ preventScroll: true });
    form.scrollIntoView({ block: 'start' });
  }

  function showPaper(paper) {
    form.reset();
    setScope(paper.manuscript ? 'manuscripts' : 'all');
    history.replaceState(null, '', '#' + paper.node.id);
    paper.node.focus({ preventScroll: true });
    paper.node.scrollIntoView({ block: 'start' });
  }

  scopes.forEach(button => button.addEventListener('click', () => switchList(button.dataset.scope)));
  form.addEventListener('input', filter);
  form.addEventListener('submit', event => event.preventDefault());
  clear.addEventListener('click', () => {
    form.reset();
    if (activeScope === 'combined') switchList('all');
    else filter();
    q.focus();
  });
  form.hidden = false;
  function syncScope() {
    const id = location.hash.slice(1);
    const paper = papers.find(p => p.node.id === id);
    if (paper) showPaper(paper);
    else setScope(id === 'manuscripts' || id === 'manuscript' ? 'manuscripts' : 'all');
  }
  initTimeline(papers, showResults, showPaper);
  window.addEventListener('hashchange', syncScope);
  syncScope();

  for (const { node } of papers) {
    const copy = node.querySelector('.copy');
    const citation = node.querySelector('.citation');
    const field = citation.querySelector('textarea');
    let timer;
    copy.hidden = false;
    citation.hidden = true;
    copy.addEventListener('click', async () => {
      clearTimeout(timer);
      try {
        await navigator.clipboard.writeText(field.value);
        copy.textContent = 'Copied ✓';
      } catch {
        // Clipboard access can be denied by the browser or unavailable over HTTP.
        citation.hidden = false;
        citation.open = true;
        field.focus();
        field.select();
        copy.textContent = 'Select & copy below';
        try {
          if (document.execCommand('copy')) copy.textContent = 'Copied ✓';
        } catch {
          // Leave the selected citation visible for manual copying.
        }
      }
      timer = setTimeout(() => { copy.textContent = 'Copy BibTeX'; }, 2400);
    });
  }

  const viewer = document.querySelector('#figure-viewer');
  if (!viewer?.showModal) return;
  const fullImage = viewer.querySelector('.full-image');
  const source = viewer.querySelector('.source-page');

  document.querySelectorAll('.paper-figure').forEach(link => {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const figure = link.closest('figure');
      const pdf = figure.querySelector('.source-page');
      const label = figure.querySelector('figcaption span').textContent;
      const title = figure.closest('.paper').querySelector('h2').textContent;
      viewer.querySelector('#figure-title').textContent = label + ' · ' + title;
      viewer.querySelector('#figure-caption').textContent = link.querySelector('img').alt;
      fullImage.href = link.href;
      viewer.querySelector('.original').href = link.href;
      source.href = pdf.href;
      source.textContent = pdf.textContent;
      const enlarged = new Image();
      enlarged.alt = '';
      enlarged.src = link.href;
      fullImage.replaceChildren(enlarged);
      viewer.showModal();
      viewer.scrollTop = 0;
    });
  });
  viewer.addEventListener('click', event => {
    if (event.target !== viewer) return;
    const box = viewer.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) viewer.close();
  });
  viewer.addEventListener('close', () => fullImage.replaceChildren());
})();
