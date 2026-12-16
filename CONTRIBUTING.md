# Contributing

## Setup

```bash
npm ci        # also installs git hooks via husky (skipped safely if not a git checkout)
npm start
```

## Workflow

1. Branch from `main`: `feat/short-name`, `fix/short-name`.
2. Keep changes small and focused; add or update specs next to the code (`name.spec.ts`).
3. Before pushing run `npm run lint && npm run format:check && npm run test:ci && npm run build:prod`.
4. Open a PR using the template; CI must be green.

## Commit messages

[Conventional Commits](https://www.conventionalcommits.org/), enforced by commitlint:
`feat(jobs): add pipeline filter`, `fix(auth): clear token on 401`, `docs: update README`.
Types: feat, fix, docs, style, refactor, perf, test, build, ci, chore, revert.

Pre-commit runs lint-staged (ESLint + Prettier on staged files).

## Code conventions

- Standalone components only, `ChangeDetectionStrategy.OnPush` (lint-enforced), selector prefix `app-`.
- Class names without `Component` suffix; one folder per component: `name.ts`, `name.html`, `name.spec.ts`.
- State with signals/`computed`; `inject()` instead of constructor injection; `input()`/`output()`/`model()`.
- No `any`, no non-null assertions in app code. Typed reactive forms.
- RxJS only for real streams (polling, HTTP); convert to signals at the edge.
- Accessibility: dialogs use `appDialog` (focus trap, Escape, focus restore); interactive elements need labels.
