# Portfolio

Static site: no build step. Content lives in `data/`.

## Before publishing
Edit `data/profile.json`: set `github`, `githubUser` and `linkedin` (buttons stay hidden while the `YOUR-...` placeholders remain).

## Add a repo
In `data/projects.json`, set on the matching entry:
- `"repo": "your-repo-name"` (or `"user/repo"`)
- `"status": "live"` (or `"in-progress"`)

Language, stars and last-updated load from the GitHub API automatically. Add new entries by copying an existing one.

## Preview locally
```
cd portfolio
python -m http.server 8000
```
Open http://localhost:8000 (opening index.html directly will not load the JSON).

## Deploy (GitHub Pages)
1. Create a repo named `<username>.github.io` and push the contents of this folder to `main`.
2. Settings → Pages → Deploy from branch → `main` / root.
3. Site is live at `https://<username>.github.io`.

## Tests
```
npm install
npm test
```
28 tests (Node's built-in runner + jsdom): data schema and privacy checks, HTML structure, rendering, project filters, GitHub API enrichment and offline fallback, XSS escaping, and the theme toggle.
