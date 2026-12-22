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
    manuscript: node.hasAttribute('data-manuscript')
  }));
  let manuscriptsOnly = false;
  let list = papers;

  function filter() {
    const keywords = normalize(q.value.trim()).split(/\s+/);
    let total = 0;
    for (const { node, text, roles } of list) {
      node.hidden = (year.value && node.dataset.year !== year.value)
        || (area.value && node.dataset.area !== area.value)
        || (authorship.value && !roles.includes(authorship.value))
        || !keywords.every(word => text.includes(word));
      if (!node.hidden) total++;
    }
    count.textContent = total + ' of ' + list.length + (manuscriptsOnly ? ' manuscripts' : ' publications');
    empty.hidden = total !== 0;
    clear.disabled = !(q.value || year.value || area.value || authorship.value);
  }

  function setScope(scope) {
    manuscriptsOnly = scope === 'manuscripts';
    scopes.forEach(button => button.setAttribute('aria-pressed', button.dataset.scope === scope));
    list.forEach(({ node }) => { node.hidden = true; });
    list = papers.filter(paper => paper.manuscript === manuscriptsOnly);
    for (const field of [year, area]) {
      const available = new Set(list.map(paper => paper.node.dataset[field.name]));
      for (const option of field.options) {
        option.hidden = option.disabled = !!option.value && !available.has(option.value);
      }
      if (!available.has(field.value)) field.value = '';
    }
    filter();
  }
  function switchList(scope) {
    setScope(scope);
    history.replaceState(null, '', location.pathname + location.search + (manuscriptsOnly ? '#manuscripts' : ''));
  }
  scopes.forEach(button => button.addEventListener('click', () => switchList(button.dataset.scope)));
  form.addEventListener('input', filter);
  form.addEventListener('submit', event => event.preventDefault());
  clear.addEventListener('click', () => {
    form.reset();
    filter();
    q.focus();
  });
  form.hidden = false;
  function syncScope() {
    const id = location.hash.slice(1);
    const target = document.getElementById(id);
    const manuscript = id === 'manuscripts' || id === 'manuscript' || target?.hasAttribute('data-manuscript');
    setScope(manuscript ? 'manuscripts' : 'all');
  }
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
