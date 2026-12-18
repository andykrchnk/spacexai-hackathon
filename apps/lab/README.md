# Motion Lab

From the repository root with Node 24 and pnpm 9.0.2:

```sh
pnpm install --frozen-lockfile
pnpm --filter @repo/lab dev
```

Open [127.0.0.1:15430](http://127.0.0.1:15430). Start with **Overview** and **Play**. Switch between **Low torque** and **Torque revision** to compare the [offline trial](FEASIBILITY.md). Both are simulated again at startup. Compare the powered reference with its unpowered control. Drag to orbit, scroll to zoom, scrub to inspect a frame, or download the starting assembly as STEP.

For an agent run, copy missing entries from [the example](../../.env.example) to the root `.env`, set a personal `OPENAI_API_KEY` and restart. **Start agent** makes one planning request for a custom challenge, then up to ten design requests. Each design request includes this run’s previous results. Stop cancels an outstanding request but cannot undo charges. History stays in memory until restart.

## Custom challenges

Try “Push a 2 kg box forward 1 metre within 6 seconds, keeping the machine’s main body tilt below 12 degrees” or “Bolt a turntable to the bench and turn its output disk at least three positive revolutions about Y within four seconds.”

The agent translates the brief into a [test plan](src/challenge.ts) before seeing designs. Check the displayed thresholds, assumptions and time windows. Every design in that run faces the same test. The original five-metre prompt uses its original preset. Different runs have separate rankings.

- The environment supports up to 12 box fixtures, ramps, a bolted support, adjustable gravity and surface friction, and one free box or sphere payload. The payload must rest without assistance and the machine must touch it.
- Combine up to eight conditions on travel, position change, height, speed, tilt, rotations or contact. Use a threshold reached once, held throughout a window, checked at its end or averaged over it. All must pass. “Reach” events can occur at different times.
- Limits remain 1–30 seconds, 60 kg of machinery, four constant-speed drives and 120 W. The planner should decline unsupported requests such as stress or fluid analysis. The grader verifies the plan, so check that it captures your intent.
- Open **Assembly & measurements** for raw rules, results and geometry. An optional local replay file for `pnpm --filter @repo/lab dev --replay /absolute/path/to/file.json` contains an array of entries with `run`, `iteration`, `objective`, `plan`, `design` and `summary`. The lab recomputes each score without calling a model.

`AI_MODEL` selects a model. For another provider, set `OPENAI_BASE_URL` and replace the key with that provider's credential. It must support OpenAI-compatible Chat Completions with strict JSON schema. Never send an OpenAI key to a third party.

## Execution

- [server.ts](server.ts) runs Vite and the local API in one Node process. [agent.ts](agent.ts) sends the construction rules and [Zod schema](src/contract.ts) through the AI SDK. The model returns data only. Manual fixtures never enter the prompt or compete for best design.
- [cad.ts](cad.ts) produces Replicad solids, triangles and STEP. Parts use metres, kilograms and XYZ Euler radians. A cylinder's local axis is Y. Profiles extrude on Z. The bore operation cuts a centered Z hole through a box.
- [simulation.ts](simulation.ts) starts a fresh Rapier world per attempt. It transforms world anchors and axes to each body's frame, scores at 120 Hz and saves 30 poses per second. React Three Fiber replays those poses without stepping physics.
- Run `pnpm --filter @repo/lab test` headlessly or `pnpm verify` for the workspace. The build produces frontend assets only. Use the dev command for the API.
