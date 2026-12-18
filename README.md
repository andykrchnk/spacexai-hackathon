# TendonAI

TendonAI is a mechanical design workspace for hardware teams. The goal is to help engineers test a requirement before investing in detailed CAD.

> Design a four-wheel rover that travels at least 5 metres within 10 seconds, climbs a 15° ramp and reaches a platform without tipping over.

In the proposed workflow, the engineer fixes the acceptance criteria first. Grok Build designs the assembly, a physics simulation measures its motion, and independent code decides whether it passes. If the rover tips, Grok gets the measurements and images for that attempt. It can revise the machine while the test stays fixed. [How the design loop would work](docs/GROK.md#planned-design-loop)

## What you can try today

This checkout demonstrates the design review step with a spur gear reducer. The browser tab still uses the former name, Axial. The three revisions are presets with scripted motion and a local chat response. The rover is an example requirement for the planned system.

**How much of the gear profiles can we remove while keeping a 2:1 reduction?** The assembly pairs a 16-tooth pinion with a 32-tooth gear on a single plate.

Switch between three designs, inspect individual parts and play the same ten seconds of motion. The final pair has **23.66% less combined gear profile area** than the solid pair. All three keep the same tooth counts and 2:1 reduction. [Reproduce the measurement](docs/EXPERIMENTS.md) directly from the geometry the viewport uses.

![TendonAI showing the blue drive pinion and steel driven gear with six and eight cutouts respectively](docs/reducer.png)

## Run the demo

From the checkout root with Git, Node 24 and pnpm 9.0.2 installed, run

```bash
pnpm setup:dev
pnpm --filter @repo/web dev
```

Open the local URL printed by Vite in a WebGL-capable browser. Choose **Iteration 01** below the viewport, press **Play**, then compare **02** and **03**. No API key or model account is required.

[Product brief](PRODUCT.md) · [One-minute walkthrough](docs/DEMO.md) · [Architecture](ARCHITECTURE.md) · [Grok Build and the design panel](docs/GROK.md)

## Contributing

Use Git, Node 24 (minimum 20.17), pnpm 9.0.2 and one coding agent. From the checkout root run

```bash
pnpm setup:dev
pnpm verify
```

Setup installs dependencies and hooks, creates `.env` if missing and runs `pnpm run doctor`. Plain `pnpm doctor` runs pnpm’s built-in check. No app variables required yet.

For tracked implementation work, ask your agent to implement an issue, for example **Implement SPA-14**. This includes push, draft PR and Linear updates. See [permissions](AGENTS.md).

## Personal setup

Install only the missing tools you need. On macOS with Homebrew:

```bash
brew install gh worktrunk agent-browser railway
wt config shell install
agent-browser install
gh auth login
railway login
```

Restart the shell after [Worktrunk](https://worktrunk.dev/) setup. Use [GitHub CLI](https://cli.github.com/) for PRs, [agent-browser](https://agent-browser.dev/installation) for UI and [Railway](https://docs.railway.com/cli) for deployments. Keep credentials in personal login stores.

| Client                                                           | Project instructions and skills                                       | Personal setup                      |
| ---------------------------------------------------------------- | --------------------------------------------------------------------- | ----------------------------------- |
| [Codex desktop/CLI](https://developers.openai.com/codex/skills/) | AGENTS.md and .agents/skills                                          | Register MCP in settings or CLI     |
| [Claude Code](https://code.claude.com/docs/en/memory)            | CLAUDE.md imports AGENTS.md, .claude/skills links to shared skills    | Approve project trust and MCP       |
| [Grok Build](https://docs.grok.com/build/agents-window/skills)   | AGENTS.md, .agents/skills in Agents Window, .grok/skills link for CLI | Configure MCP in the client you use |

If a client skips links or hides a skill, tell it to read [the catalog](.agents/skills/CATALOG.md) and the desired SKILL.md directly.

### MCP

Add only missing entries for your client. For [Linear](https://linear.app/docs/mcp) and [Context7](https://context7.com/docs/resources/all-clients), use personal OAuth.

```bash
# Codex
codex mcp add linear --url https://mcp.linear.app/mcp
codex mcp add context7 --url https://mcp.context7.com/mcp/oauth
codex mcp add railway -- railway mcp

# Claude Code
claude mcp add --scope user --transport http linear https://mcp.linear.app/mcp
claude mcp add --scope user --transport http context7 https://mcp.context7.com/mcp/oauth
claude mcp add --scope user railway -- railway mcp

# Grok CLI
grok mcp add --transport http linear https://mcp.linear.app/mcp
grok mcp add --transport http context7 https://mcp.context7.com/mcp/oauth
grok mcp add railway -- railway mcp
```

Restart your client and complete its sign-in prompts. In GUI settings use the same HTTP URLs and `railway mcp` as a local stdio command. Confirm you can read an issue in `spacexaivienna-hack`, look up a library and list accessible Railway projects. If Linear opens the wrong workspace, reconnect under a separate name. Doctor reports configuration hints only.

## Parallel work

Check `git worktree list` and open PRs. Resume existing work in place. Set `ISSUE_ID` to the Linear identifier and `SLUG` to a short kebab-case description. For new work with [Worktrunk](https://worktrunk.dev/switch/) run

```bash
issue_key=$(printf '%s' "${ISSUE_ID:?Set ISSUE_ID}" | tr '[:upper:]' '[:lower:]')
branch="feature/$issue_key-${SLUG:?Set SLUG}"
git fetch origin &&
base=$(gh repo view --json defaultBranchRef --jq '.defaultBranchRef.name') &&
test -n "$base" &&
git rev-parse --verify "origin/$base^{commit}" &&
wt switch --create "$branch" --base "origin/$base"
```

If the base check fails, stop. Without Worktrunk replace the last line with `git worktree add -b "$branch" "../$issue_key" "origin/$base"`. Track an existing remote task branch with `git worktree add --track -b "$branch" "../$issue_key" "origin/$branch"`. Enter the new directory, confirm `git branch --show-current`, run `pnpm setup:dev` and supply only required local values. Run every task command there.

Reserve ten ports per issue. Use the numeric suffix of `ISSUE_ID` to set the web port with `PORT=$((10000 + (${ISSUE_ID##*-} % 1000) * 10))`. Use the next port for the API. Check each with `lsof -nP -iTCP:"$PORT" -sTCP:LISTEN`. On collision add 10000 and recheck below 60000. Pass ports explicitly to each app's dev script and confirm the bound URLs. Point the UI at this worktree's API. Use a [worktree browser session](.agents/skills/browser-verification/SKILL.md).

Before handoff, fetch again and check for changes to shared contracts. Coordinate conflicts with the owner. After merge, check for unpushed or local changes and get approval before removing a worktree. Never force cleanup.

## Checks

- `pnpm dev` starts workspace dev scripts. For isolation run `pnpm --filter @repo/web dev` for a workspace named @repo/web with its own port options.
- `pnpm verify` checks formatting and runs lint, check-types, test and build through Turbo. Empty workspaces execute zero tasks. Each package must declare its own scripts.
- `pnpm lint`, `pnpm check-types` and `pnpm build` run individually. `pnpm format` rewrites files across the repository.
- If hooks or binaries are missing, rerun setup. If login fails, check `gh auth status` or `railway whoami`. For failed deployments follow [Railway diagnostics](.agents/skills/deployment/SKILL.md) with the [CLI or MCP](https://docs.railway.com/ai/mcp-server).
