(() => {
  const list = document.querySelector('#talk-list');
  const year = document.querySelector('#talk-year');
  // Keep the server-rendered groups readable even when scripting is disabled.
  const appearances = [...list.querySelectorAll('.talk > ul > li')].map(item => ({
    item,
    title: item.closest('.talk').querySelector('summary').textContent.trim(),
    date: item.querySelector('time').dateTime
  })).sort((a, b) => b.date.localeCompare(a.date));

  const activity = document.querySelector('#talk-activity');
  const readout = activity.querySelector('.activity-readout');
  const counts = new Map();
  let selectedMonth = null;
  for (const { date } of appearances) {
    const month = date.slice(0, 7);
    counts.set(month, (counts.get(month) || 0) + 1);
  }

  function selectMonth(button) {
    selectedMonth?.setAttribute('aria-pressed', 'false');
    selectedMonth = button;
    button?.setAttribute('aria-pressed', 'true');
    readout.textContent = button?.ariaLabel || '';
    render();
  }

  const columns = activity.querySelectorAll('thead th');
  const body = activity.querySelector('tbody');
  for (const value of new Set(appearances.map(entry => entry.date.slice(0, 4)))) {
    year.add(new Option(value, value));
    const row = body.insertRow();
    const heading = document.createElement('th');
    heading.scope = 'row';
    heading.textContent = value;
    row.append(heading);
    for (let i = 1; i <= 12; i++) {
      const key = value + '-' + String(i).padStart(2, '0');
      const count = counts.get(key);
      const cell = row.insertCell();
      if (!count) {
        cell.textContent = '·';
        continue;
      }
      const button = document.createElement('button');
      button.type = 'button';
      button.value = key;
      button.dataset.level = Math.min(count, 4);
      button.ariaLabel = columns[i].textContent + ' ' + value + ' · ' + count + (count === 1 ? ' talk' : ' talks');
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => {
        const reset = selectedMonth === button;
        year.value = reset ? '' : value;
        selectMonth(reset ? null : button);
      });
      for (const event of ['mouseenter', 'focus']) {
        button.addEventListener(event, () => { readout.textContent = button.ariaLabel; });
      }
      for (const event of ['mouseleave', 'blur']) {
        button.addEventListener(event, () => { readout.textContent = selectedMonth?.ariaLabel || ''; });
      }
      cell.append(button);
    }
  }
  activity.hidden = !counts.size;
  year.hidden = false;

  const clock = new Intl.DateTimeFormat('sv-SE', {
    timeZone: list.dataset.timezone, year: 'numeric', month: '2-digit', day: '2-digit'
  });

  function render() {
    const today = clock.format(new Date());
    const upcoming = new Map();
    const past = new Map();
    // Filter before grouping so a repeat talk can move in the order or span both sections.
    const prefix = selectedMonth?.value || year.value;
    for (const { item, title, date } of appearances) {
      if (!date.startsWith(prefix)) continue;
      // A month without a day sorts before today once that month has begun.
      const groups = date >= today ? upcoming : past;
      if (!groups.has(title)) groups.set(title, []);
      groups.get(title).push(item);
    }
    list.replaceChildren();
    appendSection('Upcoming Talks', upcoming);
    appendSection('Past Talks', past);
  }

  function appendSection(label, groups) {
    if (!groups.size) return;
    const section = document.createElement('section');
    const heading = document.createElement('h2');
    heading.textContent = label;
    section.append(heading);
    for (const [title, items] of groups) {
      const talk = document.createElement('details');
      talk.className = 'talk';
      const summary = document.createElement('summary');
      summary.textContent = title;
      const venues = document.createElement('ul');
      venues.append(...items);
      talk.append(summary, venues);
      section.append(talk);
    }
    list.append(section);
  }

  year.addEventListener('change', () => selectMonth(null));
  activity.addEventListener('toggle', () => {
    if (!activity.open && selectedMonth) selectMonth(null);
  });
  function revealAppearance() {
    const id = decodeURIComponent(location.hash.slice(1));
    const match = appearances.find(({ item }) => item.id === id);
    if (!match) return;
    if (!list.contains(match.item)) {
      year.value = '';
      selectMonth(null);
    }
    match.item.closest('.talk').open = true;
    match.item.scrollIntoView({ block: 'center' });
  }
  render();
  revealAppearance();
  window.addEventListener('hashchange', revealAppearance);
})();
