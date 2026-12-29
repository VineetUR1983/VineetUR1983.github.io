const test = require('node:test');
const assert = require('node:assert/strict');
const { readJSON, read } = require('./helpers');

const profile = readJSON('data/profile.json');
const projects = readJSON('data/projects.json');
const github = readJSON('data/github.json');
const STATUSES = ['live', 'in-progress', 'planned'];

test('profile: required top-level fields', () => {
  for (const k of ['name', 'github', 'githubUser', 'linkedin', 'metrics', 'skills', 'systems', 'experience', 'certs']) {
    assert.ok(profile[k], `missing ${k}`);
  }
});

test('profile: social links are absolute https URLs on the right hosts', () => {
  assert.match(profile.github, /^https:\/\/github\.com\/[\w-]+$/);
  assert.match(profile.linkedin, /^https:\/\/(www\.)?linkedin\.com\/in\/[\w-]+\/?$/);
  assert.ok(profile.github.endsWith('/' + profile.githubUser), 'githubUser must match github URL');
});

test('profile: metrics, skills and experience are well formed', () => {
  for (const m of profile.metrics) assert.ok(m.value && m.unit && m.label);
  assert.equal(profile.metrics.length, 6);
  for (const g of profile.skills) assert.ok(g.group && g.items.length > 0);
  for (const j of profile.experience) {
    assert.ok(j.role && j.org && j.period && j.points.length > 0);
  }
  for (const c of profile.certs) assert.ok(c.name && c.date);
});

test('projects: schema and valid status', () => {
  assert.ok(projects.length > 0);
  for (const p of projects) {
    for (const k of ['title', 'status', 'problem', 'approach', 'outcome']) assert.ok(p[k], `${p.title}: missing ${k}`);
    assert.ok(STATUSES.includes(p.status), `${p.title}: bad status ${p.status}`);
    assert.ok(Array.isArray(p.category) && p.category.length > 0, `${p.title}: category`);
    assert.ok(Array.isArray(p.tags) && p.tags.length > 0, `${p.title}: tags`);
  }
});

test('github tiles: schema and valid status', () => {
  assert.equal(github.length, 2);
  for (const p of github) {
    for (const k of ['title', 'status', 'summary']) assert.ok(p[k], `${p.title}: missing ${k}`);
    assert.ok(STATUSES.includes(p.status));
    assert.ok(p.tags.length > 0 && p.highlights.length > 0);
  }
});

test('projects: a non-planned entry must name a repo', () => {
  for (const p of [...projects, ...github]) {
    if (p.status !== 'planned') assert.ok(p.repo, `${p.title} is ${p.status} but has no repo`);
  }
});

test('projects: repo values are safe owner/repo or bare names', () => {
  for (const p of [...projects, ...github]) {
    if (p.repo) assert.match(p.repo, /^[\w.-]+(\/[\w.-]+)?$/, p.title);
  }
});

test('titles are unique', () => {
  const t = [...projects, ...github].map((p) => p.title);
  assert.equal(new Set(t).size, t.length);
});

test('privacy: no phone number or email in any public file', () => {
  const files = ['index.html', 'js/main.js', 'css/style.css', 'data/profile.json', 'data/projects.json', 'data/github.json'];
  for (const f of files) {
    const s = read(f);
    assert.doesNotMatch(s, /0468\s?922\s?483/, f);
    assert.doesNotMatch(s, /[\w.+-]+@[\w-]+\.[\w.]+/, f);
  }
});

test('content: resume claims are not inflated', () => {
  const text = JSON.stringify(profile);
  assert.match(text, /\$30–50K/);
  assert.match(text, /~10,000/);
  assert.equal(profile.metrics.find((m) => m.value === '8').unit, 'customers');
  assert.equal(profile.metrics.find((m) => m.value === '4').unit, 'partners');
});
