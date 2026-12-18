# Motion Lab

From the repository root with Node 24 and pnpm 9.0.2:

```sh
pnpm install --frozen-lockfile
pnpm --filter @repo/lab dev
```

Open [127.0.0.1:15430](http://127.0.0.1:15430). Start with **Track** and **Play**. Switch between **Low torque** and **Torque revision** to compare the [offline trial](FEASIBILITY.md). Both are simulated again at startup. Compare the powered reference with its unpowered control. Drag to orbit, scroll to zoom, scrub to inspect a frame, or download the starting assembly as STEP.

For an agent run, copy missing entries from [the example](../../.env.example) to the root `.env`, set a personal `OPENAI_API_KEY` and restart. **Start agent** sends your brief and prior attempts in this run to the provider, up to ten billable requests. Stop cancels a pending request, but cannot undo charges. Edit the brief to change the design strategy. The five-metre test stays fixed. History lives in server memory until restart.

`AI_MODEL` selects a model. For another provider, set `OPENAI_BASE_URL` and replace the key with that provider's credential. It must support OpenAI-compatible Chat Completions with strict JSON schema. Never send an OpenAI key to a third party.

## Execution

- [server.ts](server.ts) runs Vite and the local API in one Node process. [agent.ts](agent.ts) sends the construction rules and [Zod schema](src/contract.ts) through the AI SDK. The model returns data only. Manual fixtures never enter the prompt or compete for best design.
- [cad.ts](cad.ts) produces Replicad solids, triangles and STEP. Parts use metres, kilograms and XYZ Euler radians. A cylinder's local axis is Y. Profiles extrude on Z. The bore operation cuts a centered Z hole through a box.
- [simulation.ts](simulation.ts) starts a fresh Rapier world per attempt. It transforms world anchors and axes to each body's frame, scores at 120 Hz and saves 30 poses per second. React Three Fiber replays those poses without stepping physics.
- Run `pnpm --filter @repo/lab test` headlessly or `pnpm verify` for the workspace. The build produces frontend assets only. Use the dev command for the API.
