# A one-minute design review

Open with the question a mechanical engineer needs answered. “What changed, what did we measure, and is that enough to choose a design?” Then show the brief.

> Design a lightweight 2:1 reducer on a single plate.

This is the [brief displayed in the workspace](../apps/web/src/widgets/agent-panel/ui/AgentPanel.tsx). [Start TendonAI](../README.md#run-the-demo) and open the printed URL. The workspace opens on the final design. Use the iteration menu at the bottom right of the viewport to rewind.

## 0–15 seconds · Establish the baseline

Choose **01 Solid gears** and press **Play**. The blue pinion has 16 teeth. The silver gear has 32. For every two turns of the input, the output turns once in the opposite direction. Pause or drag the timeline to inspect the mesh.

![Iteration 01 with solid gear webs on the base plate](solid.png)

## 15–35 seconds · Change one thing

Choose **02 Lightened wheel**. Playback resets to zero. Eight holes appear in the silver wheel. The blue pinion stays solid. Press **Play** again to show that the tooth pattern and motion are unchanged.

## 35–60 seconds · Decide what to test next

Choose **03 Lightened gear pair**. Select **Drive pinion** in the assembly tree and click **Focus selection** to inspect the six new holes. Click **Reset view** to return to the pair.

![Iteration 03 with cutouts in both gears](reducer.png)

The wheel alone removes 21.29% of the original combined profile area. Cutting both gears brings that to 23.66%. [Run the calculation](EXPERIMENTS.md) to verify those figures. They are calculated outside the UI.

**Would you machine six more holes for the last 2.37 percentage points?** The next experiment would compare the two designs under the same torque. Playback prescribes the motion, so it cannot tell us whether either design survives that load.

The brief gives no target mass or allowable stress, so the area comparison supports a tradeoff discussion without establishing a pass or fail. The three designs are presets. Sending another brief returns a [local preview message](GROK.md) and leaves the geometry unchanged.
