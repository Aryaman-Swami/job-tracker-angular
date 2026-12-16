# Architecture

This document explains every major technology and pattern in the app and, more importantly, why it
was chosen. The app is a rewrite of a React SPA; behaviour and CSS class names are preserved 1:1.

## 1. Application shape

### Standalone components

There are no NgModules. Each component declares its own `imports`, so dependencies are explicit and
local, tree-shaking is precise, and lazy loading works per component (`loadComponent`). Components
are classes without a `Component` suffix (Angular 20+ style guide), one folder per component with
`name.ts`, `name.html`, `name.spec.ts`. Selector prefix is `app-` (lint-enforced).

### Zoneless change detection + signals

`provideZonelessChangeDetection()` removes zone.js entirely: smaller bundle, no monkey-patched
browser APIs, faster startup, cleaner stack traces. Change detection runs only when something tells
Angular it must: a signal read in a template changes, `markForCheck`, an event listener, or the
`async` pipe. This forces explicit reactivity, which is exactly what signals provide.

- `signal()` for state, `computed()` for derived values, `effect()` sparingly for side effects that
  must follow state (e.g. syncing `localStorage`/theme attribute).
- `input()`, `output()`, `model()` replace decorators; inputs are signals, so `computed` composes
  over them with no `ngOnChanges`.
- `linkedSignal`/`resource` are used where derived-but-writable state or async data is needed.

### OnPush everywhere

With signals and zoneless, `ChangeDetectionStrategy.OnPush` is the correct default: a component is
only re-checked when its inputs/signals change. It is enforced by the ESLint rule
`@angular-eslint/prefer-on-push-component-change-detection`, so a missing `OnPush` fails CI.

### Dependency injection with `inject()`

`inject()` is used instead of constructor parameters: it works in field initialisers, functional
guards/interceptors and helper functions, avoids constructor boilerplate and inheritance
pitfalls, and gives correct types for `InjectionToken`s. Enforced by `@angular-eslint/prefer-inject`.

### Functional interceptors and guards

`HttpInterceptorFn` (`provideHttpClient(withInterceptors([...]))`) and `CanActivateFn` are plain
functions: trivially composable and testable with `TestBed.runInInjectionContext`, no class
ceremony. Typical interceptors: attach the JWT, map 401 to logout, normalise errors. `authGuard`
redirects unauthenticated users to `/login`.

### Lazy routes and hash location

Routes use `loadComponent` so the jobs page, login and heavy modals are split into separate chunks
and the initial bundle stays small (guarded by budgets in `angular.json`). `withHashLocation()`
preserves the original `#/manual` behaviour and means static hosts need no rewrite rules for
deep links (we still add SPA fallbacks).

### Typed reactive forms

Forms use `FormGroup`/`FormControl` with `nonNullable` typing, so `form.getRawValue()` is fully
typed and mistakes in field names are compile errors. Template-driven forms were rejected: weaker
typing and harder to test. With `strictTemplates`, bindings are type-checked as well.

### State: signal store vs NgRx

`JobsStore` is a hand-written, signal-based service scoped to the jobs page: state as signals,
derived data as `computed`, handlers as methods named after the React handlers.

| Concern              | Signal service (chosen)        | NgRx (store/effects)                  |
| -------------------- | ------------------------------ | ------------------------------------- |
| Boilerplate          | Minimal                        | Actions, reducers, effects, selectors |
| Learning curve       | Low                            | High                                  |
| Devtools/time-travel | No                             | Yes                                   |
| Fits scale of app    | Single feature, one store      | Large multi-team apps                 |
| Testability          | Plain class, direct assertions | Needs store/mock setup                |

The app has one feature with modest cross-component state, so NgRx would be overhead. If state grew
across features, `@ngrx/signals` is a natural upgrade path because the shape (signals + methods)
already matches.

### RxJS only for real streams

Signals model state; RxJS models time and streams. We use RxJS for HTTP (cold, cancellable
observables) and polling the long-running Claude tasks (`timer`, `switchMap`, `takeWhile`,
`retry`, wake-up on `visibilitychange`). Everything else is signals. Observables are converted at
the boundary (`toSignal`) to avoid manual subscriptions and leaks (`takeUntilDestroyed`).

## 2. UI and accessibility

- **Dialogs**: the `appDialog` directive ports React's `useDialog`: focus trap, Escape to close,
  restore focus to the opener, `role="dialog"` and `aria-modal`. Centralising it means every modal
  is accessible by construction.
- `appFlip` (FLIP list animations) and `appIndicator` (sliding indicator) are directives, the
  Angular analogue of React hooks: they attach behaviour to existing elements.
- Template a11y lint rules (`angular.configs.templateAccessibility`) catch missing labels, click
  handlers without keyboard support, positive tabindex, etc.
- Global CSS is ported as-is, keeping class names identical, which makes the migration verifiable
  visually and avoids a risky styling rewrite.

## 3. Language and quality tooling

- **Strict TypeScript**: `strict`, `noImplicitReturns`, `noFallthroughCasesInSwitch`,
  `noPropertyAccessFromIndexSignature`, `noImplicitOverride`; Angular `strictTemplates`,
  `strictInjectionParameters`, `strictInputAccessModifiers`. Bugs surface at compile time.
- **ESLint** (flat config): `typescript-eslint` strict + stylistic, `angular-eslint` recommended,
  `no-explicit-any`, `prefer-inject`, OnPush, template a11y. `eqeqeq` allows `== null`.
- **Prettier** owns formatting so reviews never argue about style; `.editorconfig` aligns editors.
- **husky + lint-staged**: pre-commit lints/formats only staged files (fast). `prepare` is
  `husky || true`, so install works with no git repo or remote (CI, Docker).
- **commitlint** (Conventional Commits) gives a machine-readable history and enables automated
  changelogs/releases later.
- **Vitest + jsdom** (Angular's `unit-test` builder): fast, Jest-compatible API, native ESM, no
  Karma/browser dependency in CI. Coverage via `@vitest/coverage-v8` (`npm run test:ci`).
- **Budgets** in `angular.json` fail the production build if the initial bundle exceeds 750 kB or a
  component style exceeds 12 kB, preventing silent size regressions.

## 4. CI/CD and delivery

- **GitHub Actions** (`.github/workflows/ci.yml`): `npm ci` (reproducible), lint, format check,
  tests with coverage, production build, artifact upload. One Node version (from `.nvmrc`) keeps
  CI and local identical. Concurrency cancels superseded runs; permissions are read-only.
- **Dependabot** groups Angular and lint packages and updates Actions and Docker base images.
- **Docker**: multi-stage. Stage 1 (`node:24-alpine`) builds; stage 2
  (`nginxinc/nginx-unprivileged`) serves static files only: tiny, no Node runtime, non-root, port 8080. nginx config is a template: `API_UPSTREAM`/`API_HOST` are substituted at container start,
  so one image works across environments.
- **nginx**: SPA fallback (`try_files ... /index.html`), gzip, `Cache-Control: immutable` for
  content-hashed assets and `no-cache` for `index.html`/`sw.js` (so deploys propagate), `/api`
  reverse proxy (same-origin from the browser: no CORS, JWT never needs cross-site config).
- **CSP**: `default-src 'self'`, no inline/eval scripts (`script-src 'self'`), `object-src 'none'`,
  `frame-ancestors 'none'`, `frame-src 'self' blob:` (PDF preview), `img-src` allows `data:`/`blob:`.
  `style-src` keeps `'unsafe-inline'` because Angular inlines critical CSS and component styles.
  Plus `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`.
- **Netlify**: `netlify.toml` mirrors the previous setup: `/api/*` proxied to Render, SPA fallback,
  immutable caching for assets.

## 5. React to Angular migration map

| React                                | Angular                                             |
| ------------------------------------ | --------------------------------------------------- |
| Function component                   | Standalone `@Component` class, OnPush               |
| JSX                                  | Template with `@if` / `@for` / `@switch`            |
| `props`                              | `input()` / `input.required()`                      |
| Callback props (`onClose`)           | `output()` (`close`)                                |
| Two-way props                        | `model()`                                           |
| `useState`                           | `signal()`                                          |
| `useMemo` / derived values           | `computed()`                                        |
| `useEffect`                          | `effect()` / `afterNextRender` / `DestroyRef`       |
| `useRef`                             | `viewChild()` / `ElementRef`                        |
| Custom hook (`useDialog`, `useFlip`) | Attribute directive (`appDialog`, `appFlip`)        |
| Context / provider                   | Injectable service (`providedIn: 'root'` or scoped) |
| `useReducer` / store                 | Signal store service (`JobsStore`)                  |
| `fetch` wrapper (`api.js`)           | `HttpClient` + service + functional interceptors    |
| React Router                         | `provideRouter` + lazy `loadComponent` + guards     |
| Controlled inputs                    | Typed reactive forms                                |
| `utils.js`                           | Pure functions in `core/utils/job-utils.ts`         |
| Vite dev proxy                       | `proxy.conf.json` via `ng serve`                    |
| Vitest/RTL                           | Vitest + Angular `TestBed`                          |
| `key` in lists                       | `@for (...; track item.id)` (required)              |
