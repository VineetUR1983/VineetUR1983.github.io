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

## Release workflow
- `main` is production: whatever is on it is what the public sees. Do not commit to it directly.
- Make changes on a branch: `git switch -c feature/my-change`.
- Check locally: `npm test`, then preview with `python -m http.server 8000`.
- Push the branch and open a Pull Request. CI (`.github/workflows/ci.yml`) runs the tests; merging is blocked until they pass.
- Merging to `main` runs the tests again, then deploys to GitHub Pages (`.github/workflows/deploy.yml`). If tests fail, the previous version stays live.
- Tag releases: `git tag v1.1.0 && git push --tags`, and add a line to `CHANGELOG.md`.
- Roll back: `git revert -m 1 <merge-commit>` on a branch and merge that PR.
