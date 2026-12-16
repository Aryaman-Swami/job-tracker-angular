# Job Tracker (Angular)

A job-application tracker: collect postings from scrapers, move them through a pipeline
(new, applied, interview, offer, ...), tailor your LaTeX resume per job with Claude, score it
against the posting (ATS), preview/generate PDFs and draft referral messages.

This is an industry-grade Angular rewrite of the original React frontend. The Spring Boot backend
(`/api/*`) is unchanged; the UI keeps the same UX and CSS class names.

## Stack

- Angular 22: standalone components, **zoneless** change detection, signals, new control flow
- TypeScript strict mode, `strictTemplates`
- RxJS only where streams are real (polling for long-running Claude tasks)
- Vitest + jsdom for unit tests (`ng test`)
- ESLint (angular-eslint + typescript-eslint strict, template a11y), Prettier
- husky + lint-staged + commitlint (Conventional Commits)
- GitHub Actions CI, Docker (nginx unprivileged), Netlify

## Quick start

```bash
nvm use            # Node 24 (see .nvmrc); Node >= 22.12 works
npm ci
npm start          # http://localhost:4200, /api proxied to http://localhost:3000 (proxy.conf.json)
```

Start the backend (`../Job Tracker/backend`, Spring Boot on :3000) for real data.

## Scripts

| Script                 | Purpose                                    |
| ---------------------- | ------------------------------------------ |
| `npm start`            | Dev server with API proxy                  |
| `npm run build:prod`   | Production build to `dist/`                |
| `npm test`             | Vitest in watch mode                       |
| `npm run test:ci`      | Single run with coverage (`coverage/`)     |
| `npm run lint`         | ESLint (TS + templates)                    |
| `npm run format`       | Prettier write                             |
| `npm run format:check` | Prettier check (used in CI)                |
| `npm run typecheck`    | `tsc --noEmit` for app and specs           |
| `npm run analyze`      | Bundle composition via source-map-explorer |

## Configuration

- `src/environments/environment*.ts`: `backendUrl` (empty in dev so the proxy is used; same-origin
  `/api` in prod behind nginx/Netlify).
- `proxy.conf.json`: dev proxy of `/api` to the local backend.
- Docker: `API_UPSTREAM` (backend origin) and `API_HOST` (its Host header) are templated into nginx.

## Deployment

**Netlify**: `netlify.toml` builds with `npm run build:prod`, publishes
`dist/job-tracker-angular/browser`, proxies `/api/*` to the Render backend and falls back to
`index.html`.

**Docker**:

```bash
docker build -t job-tracker-angular .
docker run -p 8080:8080 -e API_UPSTREAM=https://your-backend.example.com \
  -e API_HOST=your-backend.example.com job-tracker-angular
```

Runs as non-root on port 8080 with gzip, immutable caching for hashed assets, security headers
(including CSP) and an `/api` reverse proxy. Health endpoint: `/healthz`.

## Project structure

```
src/app/
  core/        models, API/auth/theme services, interceptors, guards, utils, tokens
  features/
    auth/      login
    jobs/      store (signals), jobs page, list, detail panel, tailor/ATS/referral sections
    modals/    job form, resume editor, PDF preview
  shared/      ui components, directives (dialog focus trap, flip, indicator)
docs/          CONTRACT.md (build contract), ARCHITECTURE.md
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the why behind each choice and
[CONTRIBUTING.md](CONTRIBUTING.md) for workflow. Licensed under [MIT](LICENSE).
