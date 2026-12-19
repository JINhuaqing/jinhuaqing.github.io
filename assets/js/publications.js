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
    roles: node.dataset.roles.split(' '),
    selected: Number(node.dataset.selected)
  }));

  function filter() {
    const keywords = normalize(q.value.trim()).split(/\s+/);
    const selectedOnly = form.querySelector('[data-scope=selected]').getAttribute('aria-pressed') === 'true';
    let total = 0;
    for (const { node, text, roles, selected } of papers) {
      const matchesYear = year.value === 'manuscript'
        ? node.hasAttribute('data-manuscript')
        : !year.value || node.dataset.year === year.value;
      node.hidden = (selectedOnly && !selected)
        || !matchesYear
        || (area.value && node.dataset.area !== area.value)
        || (authorship.value && !roles.includes(authorship.value))
        || !keywords.every(word => text.includes(word));
      if (!node.hidden) total++;
    }
    count.textContent = total + ' of ' + papers.length + ' publications';
    empty.hidden = total !== 0;
    clear.disabled = !(q.value || year.value || area.value || authorship.value || selectedOnly);
  }

  function setScope(scope) {
    const ordered = scope === 'selected'
      ? [...papers].sort((a, b) => (a.selected || Infinity) - (b.selected || Infinity))
      : papers;
    const library = document.querySelector('#library');
    ordered.forEach(({node}) => library.append(node));
    scopes.forEach(button => button.setAttribute('aria-pressed', button.dataset.scope === scope));
    filter();
  }
  function switchList(scope) {
    setScope(scope);
    history.replaceState(null, '', location.pathname + location.search + (scope === 'selected' ? '#selected' : ''));
  }
  scopes.forEach(button => button.addEventListener('click', () => switchList(button.dataset.scope)));
  form.addEventListener('input', filter);
  form.addEventListener('submit', event => event.preventDefault());
  clear.addEventListener('click', () => {
    form.reset();
    switchList('all');
    q.focus();
  });
  form.hidden = false;
  setScope(location.hash === '#selected' ? 'selected' : 'all');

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
