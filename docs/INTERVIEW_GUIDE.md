# Interview guide: which Angular feature is used where, and why

This is a map from Angular concepts to real files in this repo, written so you can answer
"show me where you used X" and "why X and not Y". Paths are relative to `src/app/`.
The app is a port of a React/Vite job tracker, so many answers include "what React did" vs
"what Angular does here".

## 0. The 30-second pitch

> A job-tracking SPA on Angular 22: standalone components, zoneless change detection, signals
> for all UI state, a signal-based store, functional interceptors and guards, lazy-loaded routes,
> typed reactive forms, RxJS only for real async streams (polling a long-running task), strict
> TypeScript, ESLint/Prettier/husky/commitlint, Vitest, CI and a Docker/nginx build.

## 1. Project setup and bootstrapping

| Concept                                          | Where                                                       | What and why                                                                                                                                                                |
| ------------------------------------------------ | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Standalone components** (no NgModules)         | every `@Component` has `imports: [...]`                     | Dependencies are declared on the component itself, so there is no hidden module graph and unused code is easier to tree-shake. Standalone is the default since v19.         |
| **`ApplicationConfig` + `bootstrapApplication`** | `main.ts`, `app.config.ts`                                  | Replaces `AppModule`. All app-wide providers (router, HTTP, initializers) are listed in one place.                                                                          |
| **Zoneless change detection**                    | scaffolded with `--zoneless`; no `zone.js` in the polyfills | Change detection runs when a signal read by a template changes or an event fires, not after every async task. Smaller bundle, fewer redundant checks, simpler stack traces. |
| **`provideBrowserGlobalErrorListeners()`**       | `app.config.ts`                                             | Routes uncaught errors and unhandled rejections to Angular's `ErrorHandler`. Needed in zoneless apps, because Zone.js used to do this.                                      |
| **`provideAppInitializer`**                      | `app.config.ts`                                             | Registers `sw.js` (PWA service worker) after load, only outside dev mode (`isDevMode()`).                                                                                   |
| **Environments / file replacement**              | `src/environments/*`, `angular.json`                        | `environment.backendUrl` differs in dev (empty, so the dev proxy is used) and prod (Render URL).                                                                            |
| **Dev proxy**                                    | `proxy.conf.json`, `serve` in `angular.json`                | `/api` is forwarded to Spring Boot on port 3000, which avoids CORS in development.                                                                                          |

## 2. Components

| Concept                                          | Where                                                                                                      | What and why                                                                                                                                                                                                                |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`ChangeDetectionStrategy.OnPush`**             | every component                                                                                            | A component re-renders only when its signal inputs or signals it reads change. An ESLint rule enforces this, so nobody can forget it.                                                                                       |
| **Signal inputs `input()` / `input.required()`** | `features/jobs/job-card`, `job-list`, `ats-section`, `pipeline-strip`, ...                                 | Inputs are signals, so `computed()` values derived from them update automatically. This replaces `@Input()` plus `ngOnChanges`. `input.required` fails at compile time if the parent forgets it.                            |
| **`output()`**                                   | `detail-panel`, `job-form-modal`, `confirm-dialog`, ...                                                    | Typed event emitters (`close`, `submit`, `jobUpdated`). React's `onFoo` callback props map to outputs named `foo`.                                                                                                          |
| **`computed()`**                                 | `ats-score-card`, `detail-panel` (`posted`, `rows`), `job-form-modal` (`uniqueRoles`, `roleMode`)          | Cached, lazily evaluated derived state. This is what `useMemo` does in React, but dependencies are tracked automatically with no dependency array.                                                                          |
| **`effect()`**                                   | `jobs.store.ts` (debounced reload), `app.ts` (redirect on logout), `shared/directives/dialog.ts`           | For side effects only: DOM, timers, navigation. The `onCleanup` callback removes listeners and timers (as `useEffect`'s return value did). `untracked()` stops an effect from re-running because of signals read inside it. |
| **`linkedSignal()`**                             | `features/jobs/detail-panel/detail-panel.ts` (`atsResult`, `prevScore`, `atsError`, `pdfError`, `closing`) | A writable signal that **resets when a source signal changes**. When the user opens a different job, the local ATS and error state resets. In React this was `key={job.id}` or a reset effect.                              |
| **`viewChild()`**                                | `detail-panel` (heading focus), `toolbar`                                                                  | Signal-based query for a template element. It replaces `@ViewChild` and `ElementRef` timing problems.                                                                                                                       |
| **`toSignal()` / `takeUntilDestroyed()`**        | `job-form-modal.ts`                                                                                        | Bridges RxJS and signals. `valueChanges` becomes a signal that `computed` can read. `takeUntilDestroyed` unsubscribes automatically.                                                                                        |
| **`DestroyRef`**                                 | `app.ts`, `jobs.store.ts`, `detail-panel.ts`                                                               | Modern cleanup hook that works in any injection context. It replaces `ngOnDestroy` and is used to clear intervals and listeners.                                                                                            |
| **`inject()` function**                          | everywhere, e.g. `private readonly api = inject(JobsApiService)`                                           | Constructor-free DI. It works inside guards, interceptors and field initialisers, which makes functional guards and interceptors possible.                                                                                  |

### New control flow in templates

- `@if`, `@for (... ; track job.id)`, `@switch`: `job-list.html`, `jobs-page.html`, `detail-panel.html`.
  They are built into the compiler, faster than `*ngIf` and `*ngFor`, and need no `CommonModule` import.
  `track` is mandatory, which prevents rebuilding the DOM on every change.
- `@let`: `jobs-page.html` (`@let f = store.finding()`) and `pipeline-strip.html`. It declares a template-local variable once instead of repeating a call.
  `@switch (f.kind)` then renders each variant of a **discriminated union** (`loading`, `error`, `empty`, ...). TypeScript narrows each branch.

## 3. State management: the signal store

**`features/jobs/jobs.store.ts`** is a plain `@Injectable()` class holding `signal()` state,
`computed()` derived values and methods (the old App.jsx handlers).

- **Scoped provider:** it is **not** `providedIn: 'root'`. It is listed in the route's `providers`
  (`app.routes.ts`), so its lifetime is the jobs page. Logging out destroys it, with no stale data left behind.
- **Debounced search:** one `effect()` watches the query signals and calls `loadJobs()`.
  With a search term it waits 300 ms and cancels the timer in `onCleanup`.
  `untracked()` keeps the load itself from becoming a dependency.
- **Stale response protection:** `loadSeq` is a counter, so a slow older response cannot overwrite a newer one.
- **Hash routing:** a `hashchange` listener is removed through `DestroyRef.onDestroy`.
- **Why not NgRx?** One feature, one store. NgRx adds actions, reducers and effects for a problem
  signals already solve. If the app grew to many features with cross-feature state, `@ngrx/signals` is the natural next step.

`core/services/auth.service.ts` and `theme.service.ts` use the same pattern, with a private writable
signal exposed through `.asReadonly()`, so outsiders can read but not mutate.

## 4. Routing

`app.routes.ts` and `app.config.ts`

- **Lazy loading with `loadComponent: () => import(...)`:** Login and JobsPage are separate chunks
  (see the build output: `jobs-page` about 133 kB, `login` about 3 kB). The first load only ships what the route needs.
- **`withHashLocation()`:** the original app used `#/manual` and `#/resume` links, so this keeps URLs working with no server rewrite rules.
- **Custom `matcher` (`jobsMatcher`):** one route handles every URL except `/login`, so `#/manual`,
  `#/jobs/manual` and `#/resume` share one page and one `JobsStore` instance. It is the escape hatch when `path` patterns are not enough.
- **Route-level `providers: [JobsStore]`:** an environment injector per route, giving the store its scope (see section 3).
- **`canActivate: [authGuard]`**, a functional guard (next section).
- **`path: '**'` redirect:** unknown URLs go home, and the guard decides whether that means login.

## 5. HTTP, interceptors and guards (all functional)

| Item                                                      | File                                     | Behaviour                                                                                                                                                                               |
| --------------------------------------------------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `provideHttpClient(withFetch(), withInterceptors([...]))` | `app.config.ts`                          | `withFetch()` uses the Fetch API instead of XHR. Interceptors are plain functions, not classes.                                                                                         |
| `authInterceptor`                                         | `core/interceptors/auth.interceptor.ts`  | Attaches `Authorization: Bearer` to `/api/` calls only (never third-party URLs), skips the login call, and logs out and redirects on 401. It replaces React's hand-written `authFetch`. |
| `errorInterceptor`                                        | `core/interceptors/error.interceptor.ts` | Turns any `HttpErrorResponse` into a typed `ApiError(message, status, body)` with a readable message. UI code never parses raw HTTP errors.                                             |
| **Ordering**                                              | `app.config.ts`                          | `[errorInterceptor, authInterceptor]`: the first is outermost, so the auth interceptor sees the raw 401 before the error interceptor rewrites it. A good detail to mention.             |
| `authGuard` (`CanActivateFn`)                             | `core/guards/auth.guard.ts`              | Returns `true`, or a `UrlTree` for `/login`. Returning a `UrlTree` is preferred over calling `navigate()` inside a guard, because the router handles the redirect atomically.           |
| `InjectionToken` `BACKEND_URL`                            | `core/tokens/backend-url.ts`             | The base URL is injected, not imported, so tests can override it. It has a `providedIn: 'root'` factory default.                                                                        |

## 6. RxJS: used only where it earns its place

**`core/services/jobs-api.service.ts`** returns `Observable`s (HttpClient's native type, and cancellable).

The interesting part is `runAsync` / `poll`, which handles long Claude-backed tasks (tailor resume, ATS score):

1. `POST /api/async/...` returns a `taskId`.
2. `exhaustMap` switches into polling.
3. `merge(timer(0, 3000), visibilitychange$)` polls every 3 s **and immediately when a phone screen wakes**.
4. An inner `exhaustMap` ignores a new tick while a request is in flight, so requests never pile up.
5. `catchError` on each poll: a network blip returns `null` and polling continues; 404 means "Task expired"; 401 propagates.
6. `takeWhile(res => !res?.done, true)` plus `filter` completes the stream when the task is done (`true` makes it inclusive, so the final value is emitted).
7. `timeout({ first: 10 min })` bounds the whole thing.

This is the one place signals are the wrong tool: it is a time-based stream with cancellation, retry and
event merging. `recoverBody()` is a custom operator that turns certain non-2xx responses with a JSON body into normal values.

Rule of thumb to say in the interview: **signals for state, RxJS for events over time.**

## 7. Forms

**`features/modals/job-form-modal/job-form-modal.ts`**

- **Typed reactive forms** with `NonNullableFormBuilder`: `form.value.company` is a `string`, never `string | null`.
- **Custom validators:** `notBlank`, `optionalUrl`, `optionalEmail`.
- **A group-level validator** `roleValidator(...)` for a rule spanning several controls (pick an existing role or type a new one).
- `toSignal(valueChanges)` feeds `computed` state (`roleMode`), and the `effect()`s reset the form when the modal opens.
- Why reactive and not template-driven: validation rules are testable in plain TypeScript, and the form is complex and dynamic.

The login form is intentionally simpler: two signals bound with `(input)` handlers.

## 8. Directives: porting React hooks to Angular

`shared/directives/`

| Directive                       | Replaces (React) | Angular features used                                                                                                                                                            |
| ------------------------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `appDialog` (`dialog.ts`)       | `useDialog`      | Host `ElementRef`, `effect()` with `onCleanup`, `output()`. It focuses the first control, traps Tab, closes on Escape, restores focus to the opener, and locks body scroll.      |
| `appFlip` (`flip.ts`)           | `useFlip`        | `afterRenderEffect()` runs **after** the DOM updates, so positions are measured post-render. Rows animate with the Web Animations API and `prefers-reduced-motion` is respected. |
| `appIndicator` (`indicator.ts`) | `useIndicator`   | `exportAs: 'appIndicator'`, so a template can read it with `#ind="appIndicator"`. Uses `ResizeObserver` for a sliding tab/nav indicator.                                         |

`core/services/media-query.ts` wraps `matchMedia` as a signal (`useMediaQuery` equivalent).

Interview angle: directives are Angular's reuse unit for **behaviour**, components for **UI**. Hooks map to directives and services.

## 9. Accessibility

- `appDialog` implements focus trap, Escape, and focus restore (WAI-ARIA dialog pattern).
- ESLint runs `@angular-eslint/template/accessibility` rules (e.g. click handlers need key handlers and focusability), which caught real issues during the port.
- Modal backdrops are `role="presentation"`, because the real keyboard path is Escape handled by `appDialog`.
- The pipeline strip uses `role="tablist"`/`tab` with arrow-key handling, and `prefers-reduced-motion` is honoured.

## 10. Theming

`core/services/theme.service.ts` + the inline script in `src/index.html`.

- The inline script sets `data-theme` on `<html>` **before first paint**, which prevents a flash of the wrong theme.
- `ThemeService` then owns the state as a signal, persists to `localStorage`, and updates `<meta name="theme-color">`.
- Colours are CSS variables, so the theme switch is pure CSS and no component re-renders.
- It uses `DOCUMENT` injection instead of the global `document`, which is SSR- and test-safe.

## 11. Types and strictness

- `tsconfig`: `strict`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noPropertyAccessFromIndexSignature`; Angular `strictTemplates`, `strictInjectionParameters`.
- `core/models/job.model.ts`: `Job`, `JobStatus` union, `JobPage`, `AtsResult`, `ApiError`, discriminated unions for the page "finding".
- No `any` (ESLint `no-explicit-any` is an error).

## 12. Testing

- **Vitest** (the Angular CLI default in this version) with jsdom: 132 tests, about 91% line coverage.
- Services: `HttpTestingController`-style tests for `jobs-api.service` (the polling logic) and `auth.service`; interceptor tests; store tests.
- Components: each has a spec using `TestBed`, signal inputs set via `fixture.componentRef.setInput(...)`.
- Zoneless tests use `await fixture.whenStable()` instead of `fixture.detectChanges()` loops.

## 13. Tooling and delivery

| Tool                                        | Purpose                                                                                                                        |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `angular-eslint` + `typescript-eslint`      | Static checks, including OnPush enforcement, `prefer-inject` and template a11y rules.                                          |
| Prettier                                    | One formatting style, enforced in CI (`format:check`).                                                                         |
| husky + lint-staged                         | Pre-commit runs only on staged files, so commits stay fast.                                                                    |
| commitlint                                  | Conventional Commits (`feat:`, `fix:`...), which keeps history readable and enables automated changelogs.                      |
| Bundle budgets in `angular.json`            | The build fails if the initial bundle grows past the limit (currently about 333 kB raw, about 90 kB transferred).              |
| GitHub Actions (`.github/workflows/ci.yml`) | `npm ci`, lint, format check, tests with coverage, production build.                                                           |
| Dependabot                                  | Automated dependency PRs.                                                                                                      |
| Dockerfile + `nginx.conf`                   | Multi-stage build (node, then non-root nginx). Gzip, immutable caching for hashed assets, SPA fallback, security headers, CSP. |
| `netlify.toml`                              | Alternative hosting: `/api/*` proxy to the backend and SPA fallback.                                                           |

## 14. React to Angular cheat sheet

| React                      | Angular (this repo)                                |
| -------------------------- | -------------------------------------------------- |
| `useState`                 | `signal()`                                         |
| `useMemo`                  | `computed()`                                       |
| `useEffect` (+ cleanup)    | `effect((onCleanup) => ...)` / `DestroyRef`        |
| `useRef` (DOM)             | `viewChild()` / `inject(ElementRef)`               |
| key-based state reset      | `linkedSignal()`                                   |
| props / callback props     | `input()` / `output()`                             |
| custom hook                | service, or directive if it touches a host element |
| Context                    | DI, with route-level or root `providers`           |
| `fetch` wrapper            | `HttpClient` + functional interceptors             |
| `React.lazy`               | `loadComponent: () => import(...)`                 |
| `{cond && <X/>}`, `.map()` | `@if`, `@for (...; track ...)`                     |
| controlled form inputs     | Reactive Forms                                     |

## 15. Likely interview questions, with answers anchored in this code

1. **Why zoneless?** Fewer change-detection passes, smaller bundle, and it forces explicit reactivity through signals. Here every component is OnPush and signal-driven, so there was nothing to lose.
2. **`computed` vs `effect`?** `computed` is pure derived state. `effect` is for side effects and should not set state that another effect depends on. Example: `uniqueRoles` is a `computed`, while resetting the form on open is an `effect`.
3. **What is `linkedSignal` and when would you use it?** A writable signal derived from a source that resets when the source changes. Example: the detail panel's ATS result and errors reset per job.
4. **Why `untracked` inside effects?** To read a signal without making it a dependency. In the store, `loadJobs()` reads many signals and would otherwise re-trigger the effect.
5. **Interceptor order?** The array order is outermost first. Error normalisation wraps auth, so auth sees the raw 401.
6. **How did you avoid race conditions in search?** A debounce in the effect (cleared in `onCleanup`) plus a sequence number so stale responses are ignored.
7. **Why RxJS for polling and not signals or `async/await`?** Merging a timer with a `visibilitychange` event, preventing overlap (`exhaustMap`), a timeout, and cancellation on unsubscribe are native RxJS operations.
8. **Why does the store not use `providedIn: 'root'`?** Scope and lifetime: it is created with the jobs route and destroyed with it.
9. **How do you secure the token and API calls?** The interceptor adds the token only to this API's URLs, and 401 clears the session. The token is stored in `localStorage` (a tradeoff: XSS-exposed, though a strict CSP in nginx mitigates it). An HttpOnly cookie would be the stronger option, but it needs backend changes.
10. **How would you scale this?** Split features into lazy route trees, move to `@ngrx/signals` if shared cross-feature state appears, add `@defer` for heavy modals (PDF preview), and add SSR or hydration if SEO mattered (it does not for an authed dashboard).
11. **What would you improve?** E2E tests (Playwright), `@defer` for the PDF modal, an `httpResource`/`resource()` experiment for read-only loads, and moving the token to an HttpOnly cookie.

## 16. Honest caveats (better to say them than be caught)

- This is a port of a working React app, so structure follows the original screens. The directives in section 8 are direct ports of React hooks.
- It has not been exercised end to end against the live backend, and the tests are unit and component tests.
- `@defer`, `NgOptimizedImage`, SSR, and `httpResource` are **not** used. Don't claim them.
