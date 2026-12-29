const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const readJSON = (p) => JSON.parse(read(p));

/**
 * Load index.html + js/main.js in jsdom.
 * overrides: { 'data/projects.json': <obj|string>, ... } replace file responses
 * github: (url) => ({ ok, json }) handler for api.github.com calls
 * Resolves once the page script has finished rendering.
 */
async function loadPage({ overrides = {}, github, failData = false, theme } = {}) {
  const html = read('index.html').replace(/<script src="js\/main.js"><\/script>/, '');
  const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'http://localhost/', pretendToBeVisual: true });
  const { window } = dom;
  if (theme) window.localStorage.setItem('theme', theme);
  window.matchMedia = window.matchMedia || (() => ({ matches: false }));
  const apiCalls = [];

  window.fetch = async (url) => {
    if (/^https:\/\/api\.github\.com/.test(url)) {
      apiCalls.push(url);
      if (!github) throw new Error('offline');
      const r = github(url);
      return { ok: r.ok, json: async () => r.json };
    }
    if (failData) throw new Error('file://');
    const rel = String(url);
    const body = rel in overrides ? overrides[rel] : readJSON(rel);
    return { ok: true, json: async () => JSON.parse(JSON.stringify(body)) };
  };

  // main.js is an async IIFE; capture its promise by wrapping.
  const src = read('js/main.js').replace(/^\(async function/, 'window.__done = (async function');
  window.eval(src);
  await window.__done;
  // let enrichment promises settle
  await new Promise((r) => setTimeout(r, 20));
  return { window, document: window.document, apiCalls };
}

module.exports = { read, readJSON, loadPage, root };
