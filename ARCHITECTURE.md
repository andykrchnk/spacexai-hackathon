# How TendonAI renders a revision

This page describes the running browser preview. See the [product brief](PRODUCT.md) for the planned simulation and evaluation workflow.

The [workspace](apps/web/src/pages/workspace/ui/Workspace.tsx) puts the assembly tree, 3D viewport, timeline and design panel around two local Zustand stores. One owns part visibility and selection. The other owns the active revision and playback clock.

## Follow a switch from 02 to 03

1. The [timeline](apps/web/src/widgets/simulation-timeline/ui/SimulationTimeline.tsx) maps the selected label to a zero-based index. [Playback](apps/web/src/entities/simulation/model/playback.ts) sets the index to 2, pauses and resets time to zero.
2. The [drive](apps/web/src/widgets/viewport/ui/Drive.tsx) keeps the wheel lightened and switches the pinion to its cutout profile. The [profile generator](apps/web/src/widgets/viewport/lib/gear.ts) repeats a tooth outline at equal angular intervals and subtracts circular paths. React Three Fiber extrudes the resulting Three.js shape.
3. The [design panel](apps/web/src/widgets/agent-panel/ui/AgentPanel.tsx) reads the same index to display the matching description. Switching revisions requires no model call.
4. On playback the [scene](apps/web/src/widgets/viewport/ui/Scene.tsx) advances the clock. At time `t` seconds, the pinion angle is `π/16 − 2t` radians and the wheel angle is `t` radians. The initial offset aligns the teeth. The slopes prescribe opposite rotation at a 2:1 speed ratio.

Because both angles depend on the same clock, seeking to the same time restores the same pose across revisions. The animation does not solve contact forces. The [area experiment](docs/EXPERIMENTS.md) measures the input profiles independently of playback.

## Follow a part selection

The [shared types](packages/types/src/index.ts) describe groups and components. The [local assembly](apps/web/src/entities/assembly/model/drive.ts) supplies the seven entries and their IDs. Clicking a part in the [tree](apps/web/src/widgets/assembly-tree/ui/AssemblyTree.tsx) or the scene selects the same ID. Hiding a selected part clears selection. Selecting a hidden part reveals it.

Run `pnpm --filter @repo/web test` to check [visibility and selection](apps/web/src/entities/assembly/model/drive.test.ts) and [playback timing and resets](apps/web/src/entities/simulation/model/playback.test.ts). For the runtime limits of the design panel, see [Grok and TendonAI](docs/GROK.md).
