const test = require('node:test');
const assert = require('node:assert/strict');
const { loadPage, readJSON, read } = require('./helpers');

const profile = readJSON('data/profile.json');
const projects = readJSON('data/projects.json');
const github = readJSON('data/github.json');

test('html: branding and key sections present', () => {
  const html = read('index.html');
  assert.match(html, /<title>[^<]*Data, Integration & AI[^<]*<\/title>/);
  assert.match(html, /vineet\.reddy<span>\/<\/span>data-integration-ai/);
  assert.doesNotMatch(html, /vr<span>\.<\/span>dev/);
  for (const id of ['projects', 'github', 'skills', 'process', 'experience', 'contact', 'metrics', 'main']) {
    assert.match(html, new RegExp(`id="${id}"`), `missing #${id}`);
  }
});

test('html: every nav link targets an existing section', () => {
  const html = read('index.html');
  const hrefs = [...html.matchAll(/<nav[\s\S]*?<\/nav>/g)][0][0].match(/href="#([\w-]+)"/g).map((h) => h.slice(7, -1));
  assert.ok(hrefs.length >= 5);
  for (const h of hrefs) assert.match(html, new RegExp(`id="${h}"`), `nav -> #${h}`);
});

test('html: external links use rel=noopener', () => {
  const html = read('index.html');
  for (const m of html.matchAll(/<a [^>]*target="_blank"[^>]*>/g)) assert.match(m[0], /rel="noopener"/);
});

test('render: metrics, skills, systems, experience, certs', async () => {
  const { document } = await loadPage();
  assert.equal(document.querySelectorAll('.metric').length, profile.metrics.length);
  assert.equal(document.querySelectorAll('.skill').length, profile.skills.length);
  assert.equal(document.querySelectorAll('#systems span').length, profile.systems.length);
  assert.equal(document.querySelectorAll('.job').length, profile.experience.length);
  assert.equal(document.querySelectorAll('#certs li').length, profile.certs.length);
  assert.match(document.querySelector('#yr').textContent, /^20\d\d$/);
});

test('render: social buttons get real URLs', async () => {
  const { document } = await loadPage();
  for (const id of ['#gh-link', '#gh-link2']) {
    assert.equal(document.querySelector(id).href, profile.github);
    assert.equal(document.querySelector(id).hidden, false);
  }
  for (const id of ['#li-link', '#li-link2']) assert.equal(document.querySelector(id).href, profile.linkedin);
});

test('render: social buttons hidden while URLs are placeholders', async () => {
  const p = { ...profile, github: 'https://github.com/YOUR-GITHUB-USERNAME', githubUser: 'YOUR-GITHUB-USERNAME', linkedin: 'https://www.linkedin.com/in/YOUR-LINKEDIN-HANDLE' };
  const { document } = await loadPage({ overrides: { 'data/profile.json': p } });
  for (const id of ['#gh-link', '#gh-link2', '#li-link', '#li-link2']) assert.equal(document.querySelector(id).hidden, true, id);
});

test('projects: one card per project plus All + category chips', async () => {
  const { document } = await loadPage();
  assert.equal(document.querySelectorAll('#projects-grid .card').length, projects.length);
  const cats = new Set(projects.flatMap((p) => p.category));
  const chips = [...document.querySelectorAll('#chips .chip')].map((c) => c.textContent);
  assert.equal(chips[0], 'All');
  assert.deepEqual(new Set(chips.slice(1)), cats);
  assert.equal(document.querySelector('#chips .chip[aria-pressed="true"]').textContent, 'All');
});

test('projects: filter chip narrows cards and updates pressed state', async () => {
  const { document } = await loadPage();
  const chip = [...document.querySelectorAll('#chips .chip')].find((c) => c.textContent === 'AI');
  chip.click();
  const expected = projects.filter((p) => p.category.includes('AI')).length;
  assert.equal(document.querySelectorAll('#projects-grid .card').length, expected);
  assert.ok(expected > 0 && expected < projects.length);
  assert.equal(document.querySelector('#chips .chip[aria-pressed="true"]').textContent, 'AI');
  [...document.querySelectorAll('#chips .chip')].find((c) => c.textContent === 'All').click();
  assert.equal(document.querySelectorAll('#projects-grid .card').length, projects.length);
});

test('projects: planned cards show "coming soon" and no repo link or API call', async () => {
  const { document, apiCalls } = await loadPage();
  assert.equal(document.querySelectorAll('#projects-grid .repo').length, 0);
  assert.ok([...document.querySelectorAll('#projects-grid .status')].every((s) => s.textContent === 'coming soon'));
  assert.equal(apiCalls.length, 0);
});

test('github section: two dashed placeholder tiles with highlights', async () => {
  const { document } = await loadPage();
  const tiles = document.querySelectorAll('#github-grid .card');
  assert.equal(tiles.length, 2);
  tiles.forEach((t, i) => {
    assert.ok(t.classList.contains('placeholder'));
    assert.equal(t.querySelector('h3').textContent, github[i].title);
    assert.equal(t.querySelectorAll('.hl li').length, github[i].highlights.length);
    assert.equal(t.querySelector('.repo'), null);
  });
});

test('live repo: link rendered and enriched from GitHub API', async () => {
  const live = [{ ...projects[0], repo: 'pay-comparison', status: 'live' }, ...projects.slice(1)];
  const { document, apiCalls } = await loadPage({
    overrides: { 'data/projects.json': live },
    github: () => ({ ok: true, json: { language: 'Python', stargazers_count: 7, pushed_at: '2026-11-15T00:00:00Z' } }),
  });
  const link = document.querySelector('#projects-grid .repo');
  assert.equal(link.href, `https://github.com/${profile.githubUser}/pay-comparison`);
  assert.deepEqual(apiCalls, [`https://api.github.com/repos/${profile.githubUser}/pay-comparison`]);
  const meta = document.querySelector('#projects-grid .meta').textContent;
  assert.match(meta, /Python/);
  assert.match(meta, /★ 7/);
  assert.match(meta, /Nov 2026/);
});

test('live repo: owner/repo form is used verbatim', async () => {
  const live = [{ ...projects[0], repo: 'someone/else', status: 'in-progress' }];
  const { document } = await loadPage({ overrides: { 'data/projects.json': live }, github: () => ({ ok: false }) });
  assert.equal(document.querySelector('.repo').href, 'https://github.com/someone/else');
});

test('live repo: card still works when API is offline or rate-limited', async () => {
  const live = [{ ...projects[0], repo: 'x', status: 'live' }];
  for (const github of [undefined, () => ({ ok: false, json: {} })]) {
    const { document } = await loadPage({ overrides: { 'data/projects.json': live }, github });
    assert.equal(document.querySelectorAll('#projects-grid .card').length, 1);
    assert.ok(document.querySelector('.repo'));
    assert.equal(document.querySelector('.meta').textContent, '');
  }
});

test('live github tile: repo link and enrichment', async () => {
  const g = [{ ...github[0], repo: 'lakehouse', status: 'live' }, github[1]];
  const { document } = await loadPage({
    overrides: { 'data/github.json': g },
    github: () => ({ ok: true, json: { language: 'Python', stargazers_count: 1, pushed_at: '2026-12-01T00:00:00Z' } }),
  });
  const tiles = document.querySelectorAll('#github-grid .card');
  assert.ok(!tiles[0].classList.contains('placeholder'));
  assert.ok(tiles[1].classList.contains('placeholder'));
  assert.match(tiles[0].querySelector('.meta').textContent, /Python/);
});

test('security: project text is HTML-escaped (no injection)', async () => {
  const evil = [{ ...projects[0], title: '<img src=x onerror=window.__pwned=1>', tags: ['<script>window.__pwned=1</script>'] }];
  const { window, document } = await loadPage({ overrides: { 'data/projects.json': evil } });
  assert.equal(window.__pwned, undefined);
  assert.equal(document.querySelector('#projects-grid img'), null);
  assert.equal(document.querySelector('#projects-grid h3').textContent, '<img src=x onerror=window.__pwned=1>');
});

test('security: malicious repo value is rejected, no link rendered', async () => {
  const bad = [{ ...projects[0], repo: '"><script>alert(1)</script>', status: 'live' }];
  const { document, apiCalls } = await loadPage({ overrides: { 'data/projects.json': bad } });
  assert.equal(document.querySelector('.repo'), null);
  assert.equal(apiCalls.length, 0);
});

test('theme: toggle flips data-theme and persists it', async () => {
  const { window, document } = await loadPage();
  document.documentElement.dataset.theme = 'dark';
  document.querySelector('#theme').click();
  assert.equal(document.documentElement.dataset.theme, 'light');
  assert.equal(window.localStorage.getItem('theme'), 'light');
  document.querySelector('#theme').click();
  assert.equal(document.documentElement.dataset.theme, 'dark');
  assert.equal(window.localStorage.getItem('theme'), 'dark');
});

test('error handling: data load failure shows helpful message, does not throw', async () => {
  const { document } = await loadPage({ failData: true });
  assert.match(document.querySelector('#projects-grid').textContent, /Serve this folder over HTTP/);
});
