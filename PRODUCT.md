# TendonAI

Mechanical engineers need to know whether a mechanism can meet a requirement before spending time on detailed CAD. TendonAI aims to make each design revision answer three questions. **What changed? What did the simulation measure? Did it pass?**

## Target workflow

Consider a four-wheel rover that must travel at least 5 metres within 10 seconds, climb a 15° ramp and reach a platform without tipping over.

1. Turn the written requirement into a fixed test before generating CAD. Keep the criteria outside the design workspace.
2. Have Grok Build write the assembly, joints and motors. Run the design in a headless physics simulation and let independent evaluation code determine the verdict.
3. If an attempt fails, give Grok Build its measurements and images. Allow up to three attempts against the same test.
4. Let the engineer open any result in the viewport, focus on the relevant part and replay the recorded motion. Keep the verdict linked to that exact revision.

A rover could reach the distance target and still fail by tipping over. The engineer needs to see both results to understand why another revision is warranted.

## What the current demo demonstrates

| Review question    | Evidence in the gear reducer demo                                                                                                                                            |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What changed?      | Switch between the [three presets](apps/web/src/entities/simulation/model/playback.ts). The wheel gains eight cutouts, then the pinion gains six.                            |
| What was measured? | The [profile calculation](docs/EXPERIMENTS.md) runs separately from playback. Combined gear profile area falls by 23.66% from the first revision to the last.                |
| Did it pass?       | The brief specifies a 2:1 ratio but gives no mass threshold. The tooth counts establish the ratio. The area measurement alone cannot establish a weight or strength verdict. |

The [walkthrough](docs/DEMO.md) uses local geometry and scripted playback. The [Grok Build design loop](docs/GROK.md#planned-design-loop), live tool events, recorded physics runs and STEP export are unavailable in this checkout.
