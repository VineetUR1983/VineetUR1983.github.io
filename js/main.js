(async function () {
  const $ = (s) => document.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  $('#yr').textContent = new Date().getFullYear();
  $('#theme').addEventListener('click', () => {
    const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = t;
    localStorage.setItem('theme', t);
  });

  let profile, projects;
  try {
    [profile, projects] = await Promise.all([
      fetch('data/profile.json').then((r) => r.json()),
      fetch('data/projects.json').then((r) => r.json()),
    ]);
  } catch (e) {
    $('#projects-grid').innerHTML = '<p class="err">Could not load data. Serve this folder over HTTP (e.g. python -m http.server) rather than opening the file directly.</p>';
    return;
  }

  // links
  const placeholder = (u) => /YOUR-/.test(u);
  [['#gh-link', profile.github], ['#gh-link2', profile.github], ['#li-link', profile.linkedin], ['#li-link2', profile.linkedin]].forEach(([s, u]) => {
    const a = $(s);
    if (placeholder(u)) a.hidden = true; else a.href = u;
  });

  // metrics
  $('#metrics').innerHTML = profile.metrics.map((m) =>
    `<div class="metric"><b>${esc(m.value)}</b><em>${esc(m.unit)}</em><p>${esc(m.label)}</p></div>`).join('');

  // skills
  $('#skills-grid').innerHTML = profile.skills.map((g) =>
    `<div class="skill"><h3>${esc(g.group)}</h3><div class="tags">${g.items.map((i) => `<span>${esc(i)}</span>`).join('')}</div></div>`).join('');
  $('#systems').innerHTML = profile.systems.map((s) => `<span>${esc(s)}</span>`).join('');

  // experience
  $('#timeline').innerHTML = profile.experience.map((j) =>
    `<article class="job"><h3>${esc(j.role)} · ${esc(j.org)}</h3><div class="when">${esc(j.period)} · ${esc(j.place)}</div>` +
    (j.blurb ? `<p>${esc(j.blurb)}</p>` : '') +
    `<ul>${j.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></article>`).join('');
  $('#certs').innerHTML = profile.certs.map((c) => `<li>${esc(c.name)}<small>${esc(c.date)}</small></li>`).join('');

  // projects
  const cats = ['All', ...new Set(projects.flatMap((p) => p.category))];
  let active = 'All';
  const grid = $('#projects-grid');
  const chips = $('#chips');

  const safeRepo = (r) => /^[\w.-]+\/[\w.-]+$/.test(r || '') ? r : (/^[\w.-]+$/.test(r || '') && profile.githubUser && !placeholder(profile.githubUser) ? `${profile.githubUser}/${r}` : '');

  function render() {
    chips.innerHTML = '';
    cats.forEach((c) => {
      const b = el('button', 'chip', esc(c));
      b.setAttribute('aria-pressed', c === active);
      b.onclick = () => { active = c; render(); };
      chips.appendChild(b);
    });
    grid.innerHTML = '';
    projects.filter((p) => active === 'All' || p.category.includes(active)).forEach((p) => {
      const repo = safeRepo(p.repo);
      const card = el('article', 'card');
      const label = { live: 'live', 'in-progress': 'in progress', planned: 'coming soon' }[p.status] || p.status;
      card.innerHTML =
        `<span class="status ${esc(p.status)}">${esc(label)}</span><h3>${esc(p.title)}</h3>` +
        `<dl><dt>Problem</dt><dd>${esc(p.problem)}</dd><dt>Approach</dt><dd>${esc(p.approach)}</dd><dt>Outcome</dt><dd>${esc(p.outcome)}</dd></dl>` +
        `<div class="tags">${p.tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>` +
        (repo && p.status !== 'planned' ? `<div class="meta" data-repo="${esc(repo)}"></div><a class="repo" href="https://github.com/${esc(repo)}" target="_blank" rel="noopener">View repository →</a>` : '');
      grid.appendChild(card);
      const meta = card.querySelector('.meta');
      if (meta) enrich(repo, meta);
    });
  }

  async function enrich(repo, meta) {
    try {
      const r = await fetch(`https://api.github.com/repos/${repo}`);
      if (!r.ok) return;
      const d = await r.json();
      const upd = new Date(d.pushed_at).toLocaleDateString('en-AU', { month: 'short', year: 'numeric' });
      meta.innerHTML = [d.language && esc(d.language), `★ ${Number(d.stargazers_count) || 0}`, `updated ${upd}`].filter(Boolean).map((x) => `<span>${x}</span>`).join('');
    } catch (_) { /* offline or rate-limited: card still works */ }
  }

  render();

  // GitHub projects (placeholder tiles until repos exist)
  try {
    const gh = await fetch('data/github.json').then((r) => r.json());
    const gg = $('#github-grid');
    gh.forEach((p) => {
      const repo = safeRepo(p.repo);
      const live = repo && p.status !== 'planned';
      const card = el('article', 'card' + (live ? '' : ' placeholder'));
      card.innerHTML =
        `<span class="status ${esc(p.status)}">${live ? esc(p.status) : 'coming soon'}</span><h3>${esc(p.title)}</h3>` +
        `<p class="desc">${esc(p.summary)}</p>` +
        `<ul class="hl">${p.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>` +
        `<div class="tags">${p.tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>` +
        (live ? `<div class="meta"></div><a class="repo" href="https://github.com/${esc(repo)}" target="_blank" rel="noopener">View repository →</a>` : '');
      gg.appendChild(card);
      if (live) enrich(repo, card.querySelector('.meta'));
    });
  } catch (_) { /* optional section */ }
})();
