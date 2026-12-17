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
