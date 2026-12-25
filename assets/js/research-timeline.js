const areas = new Map([
  ['Clinical trial', ['Clinical Trials', 'clay']],
  ['Neuroimaging', ['Neuroimaging', 'green']],
  ['Statistical methods', ['Statistical Methods', 'blue']],
  ['Others', ['Others', 'stone']]
]);
const roles = new Map([
  ['first', ['First / Co-first Author', 'green']],
  ['corresponding', ['Corresponding Author', 'clay']],
  ['other', ['Other Author', 'stone']]
]);

function button(label, action) {
  const el = document.createElement('button');
  el.type = 'button';
  el.textContent = label;
  el.addEventListener('click', action);
  return el;
}

function tooltip(tip) {
  function hide() { tip.hidden = true; }
  window.addEventListener('scroll', hide, true);
  window.addEventListener('resize', hide);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') hide();
  });
  return (el, title, detail) => {
    el.setAttribute('aria-label', title + '. ' + detail);
    function show() {
      const heading = document.createElement('strong');
      heading.textContent = title;
      tip.replaceChildren(heading, detail);
      tip.hidden = false;
      const rect = el.getBoundingClientRect();
      const x = rect.left + (rect.width - tip.offsetWidth) / 2;
      const y = rect.top - tip.offsetHeight - 10;
      tip.style.left = Math.max(8, Math.min(x, innerWidth - tip.offsetWidth - 12)) + 'px';
      tip.style.top = (y > 8 ? y : rect.bottom + 10) + 'px';
    }
    el.addEventListener('mouseenter', show);
    el.addEventListener('focus', show);
    for (const event of ['mouseleave', 'blur', 'click']) el.addEventListener(event, hide);
  };
}

export function initTimeline(papers, showResults, showPaper) {
  const root = document.querySelector('#research');
  if (!papers.length) return;
  const hint = tooltip(root.querySelector('#research-tip'));
  for (const metric of root.querySelectorAll('[data-metric]')) {
    const key = metric.dataset.metric;
    const isRole = roles.has(key);
    const matches = papers.filter(p => isRole ? p.roles.includes(key) : p.manuscript === (key === 'manuscripts'));
    const drafts = matches.filter(p => p.manuscript).length;
    const label = metric.textContent.trim();
    metric.querySelector('strong').textContent = matches.length;
    hint(metric, matches.length + ' ' + label,
      (matches.length - drafts) + ' published · ' + drafts + (drafts === 1 ? ' manuscript' : ' manuscripts'));
    metric.addEventListener('click', () => showResults(isRole ? { field: 'authorship', value: key } : { scope: key }));
  }

  const timeline = root.querySelector('#timeline');
  const toggle = root.querySelector('#timeline-toggle');
  const modes = root.querySelector('.timeline-modes');
  const chart = root.querySelector('.timeline-chart');
  const rows = root.querySelector('.timeline-rows');
  const plot = root.querySelector('.timeline-plot');
  const axis = root.querySelector('.timeline-years');
  const years = [...new Set(papers.map(p => p.year))].sort();
  chart.style.setProperty('--years', years.length);
  for (const value of years) {
    const tick = button(value, () => showResults({ field: 'year', value }));
    tick.setAttribute('aria-label', 'Filter by ' + value);
    tick.dataset.short = value.slice(-2);
    axis.append(tick);
  }

  const points = papers.map(paper => {
    const dot = button('', () => showPaper(paper));
    dot.className = 'paper-dot';
    dot.dataset.paper = paper.node.id;
    dot.classList.toggle('unpublished', paper.manuscript);
    dot.classList.toggle('dual-role', paper.roles.length > 1);
    const venue = paper.node.querySelector('.venue em')?.textContent || (paper.manuscript ? 'Manuscript' : 'Published');
    const role = paper.roles.map(key => roles.get(key)[0]).join(' + ');
    hint(dot, paper.node.querySelector('h2').textContent, [venue, paper.year, role].join(' · '));
    plot.append(dot);
    if (!areas.has(paper.area)) areas.set(paper.area, [paper.area, 'stone']);
    return { dot, paper, column: years.indexOf(paper.year) };
  });
  root.querySelector('.timeline-key .dual-role').hidden = !papers.some(p => p.roles.length > 1);

  // Keep the same button for each paper. Only its coordinates change between views.
  function position() {
    const cellWidth = plot.clientWidth / years.length;
    if (!cellWidth) return;
    rows.style.setProperty('--plot-width', plot.clientWidth + 'px');
    const step = 24;
    const columns = Math.max(1, Math.floor(cellWidth / step));
    let top = 0;
    for (const row of rows.children) {
      const cells = years.map(() => []);
      for (const point of points) {
        const { paper, dot, column } = point;
        // A dual-role paper occupies one site in the first-author row, marked with a ring.
        const key = row.dataset.field === 'area' ? paper.area : paper.roles.includes('first') ? 'first' : paper.roles[0];
        if (key !== row.value) continue;
        dot.dataset.color = row.dataset.color;
        cells[column].push(dot);
      }
      const depth = Math.ceil(Math.max(...cells.map(cell => cell.length)) / columns);
      // Keep the axis at the same height for four area rows or three role rows.
      const baseHeight = row.dataset.field === 'area' ? 48 : 64;
      row.style.minHeight = Math.max(baseHeight, depth * step + 14) + 'px';
      const mid = top + row.offsetHeight / 2;
      cells.forEach((cell, col) => {
        const lines = Math.ceil(cell.length / columns);
        cell.forEach((dot, index) => {
          const line = Math.floor(index / columns);
          const length = Math.min(columns, cell.length - line * columns);
          const x = (col + .5) * cellWidth + (index % columns - (length - 1) / 2) * step;
          const y = mid + (line - (lines - 1) / 2) * step;
          dot.style.transform = 'translate(' + x + 'px,' + y + 'px)';
        });
      });
      top += row.offsetHeight;
    }
  }

  function group() {
    const byArea = modes.querySelector(':checked').value === 'area';
    const field = byArea ? 'area' : 'authorship';
    rows.replaceChildren();
    for (const [value, [label, color]] of byArea ? areas : roles) {
      const row = button(label, () => showResults({ field, value }));
      row.value = value;
      row.dataset.field = field;
      row.dataset.color = color;
      rows.append(row);
    }
    position();
  }

  toggle.addEventListener('click', () => {
    timeline.hidden = modes.hidden = !timeline.hidden;
    toggle.setAttribute('aria-expanded', String(!timeline.hidden));
    toggle.setAttribute('aria-label', (timeline.hidden ? 'Expand' : 'Collapse') + ' research timeline');
    if (!timeline.hidden) position();
  });
  root.hidden = false;
  group();
  modes.addEventListener('change', () => {
    chart.classList.add('animated');
    group();
  });
  let width = plot.clientWidth;
  new ResizeObserver(() => {
    if (width === plot.clientWidth) return;
    chart.classList.remove('animated');
    width = plot.clientWidth;
    position();
  }).observe(plot);
}
