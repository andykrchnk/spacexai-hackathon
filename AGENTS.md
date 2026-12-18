# Working here

For `Implement <issue-id>`, follow [implement-task](.agents/skills/implement-task/SKILL.md) through PR and handoff. For narrower requests use the relevant [skill](.agents/skills/CATALOG.md). Read files directly if discovery fails.

- Follow explicit developer decisions, nearest repository instructions, executable config, then local examples. Linear owns tracked requirements and progress.
- Use one owner and worktree per task. Agree on shared interfaces and file ownership before splitting work. Coordinate root and lockfile edits. Preserve other people's changes.
- Read [applicable patterns](.agents/patterns/CATALOG.md). Extend the existing owner. Justify new dependencies or abstractions against a simpler option.
- The primary agent owns delivery. Give [delegates](.agents/roles/CATALOG.md) a goal, evidence, file limits and expected result. No nested delegation. Review every implementation.
- Resolve routine decisions locally. For blockers, report impact, attempts and the smallest decision needed. Continue independent work.

## Permissions

Implementation authorizes issue claims and updates, local work, testing, scoped delegation, commits, feature branch push and PR creation or updates. A question, plan or issue link alone grants no writes. Respect client permissions.

Ask separately before destructive actions, production changes, secret management, paid provisioning, merges, shared history rewrites, integration branch pushes or scope changes.

## Workspace

`apps/*` holds apps and `packages/*` shared code. Run `pnpm setup:dev` per checkout, `pnpm run doctor` for diagnostics and `pnpm verify` before handoff. See [onboarding](README.md).

## Checking the TendonAI demo

Follow the [walkthrough](docs/DEMO.md) for the UI and the [profile calculation](docs/EXPERIMENTS.md) for the numerical result. When changing gear geometry or iteration mapping, rerun the calculation and check the screenshots against the viewport. Keep preset playback separate from measured physics and distinguish [Grok Build tooling](docs/GROK.md) from runtime behavior.

## Web architecture

Run `pnpm --filter @repo/web dev` with Node 24. For static hosting serve
`apps/web/dist/client` and rewrite unmatched paths to `/index.html`.
The included `_redirects` handles hosts supporting that format.

- In `apps/web/src`, import downwards through app → pages → widgets → features → entities → shared. Keep file routes thin. Compose providers in app and create Query clients per router. Keep asynchronous server data in Query and interactive state in the owning Zustand slice.
- Use `@/` for src. Import a slice through its `index.ts`, use relative imports inside it and avoid peer slice imports. Direct shared imports such as `@/shared/ui/button` are fine. Create segments only as needed.
- Keep framework-independent domain contracts in `@repo/types`. Keep rendering, fixtures and browser types in web. The assembly and simulation stores own the local preview. The viewport accepts selection via `useAssembly.getState().select(id)` and camera commands via `focusCamera(id)`. Pass null to clear or reset.
- Install Base UI components from apps/web with `npx shadcn@latest add @fluid/base/button`. Review diffs before overwriting. The registry hard-codes some targets, so `src/components` links to `shared/components` and its `ui` links to `shared/ui`. Keep symlinks enabled. Normalize generated imports to `@/shared/ui`. Keep theme overrides in `shared/theme.css`.
