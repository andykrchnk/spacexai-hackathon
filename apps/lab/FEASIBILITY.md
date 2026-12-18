# Mechanical feasibility

**The mechanical loop works locally. Live OpenAI generation remains unverified.** No API key was available. A separate model generated a design from the schema and construction instructions without seeing the reference assembly. A second model revised a deliberately weakened version using measured feedback.

| Trial                                  | Travel at 10 s | First crossing | Median simulation |
| -------------------------------------- | -------------: | -------------: | ----------------: |
| Manual, motors off                     |      0.00014 m |              — |             35 ms |
| Manual, four motors                    |         6.33 m |        8.175 s |            137 ms |
| Blind model proposal                   |        16.12 m |        3.950 s |            147 ms |
| Controlled failure, 0.02 N·m per drive |         2.33 m |              — |            149 ms |
| Model revision, 1.5 N·m per drive      |        16.12 m |        3.950 s |            146 ms |

Five warm runs per design on Apple silicon with Node 26.13. Timing includes CAD, colliders, physics and frame capture, excluding WASM startup and rendering. Two reference runs produced identical frames. The ten-second powered reference ran about 73 times faster than real time.

The first proposal already passed. For a separate diagnostic I reduced torque, keeping the course and geometry fixed. The second model used 3.09 turns, 0.12 m radius and 2.33 m travel to infer rolling with limited acceleration. Raising torque restored performance. This demonstrates one useful revision, not a measured autonomous success rate.

I replayed those two proposals through a local Chat Completions test endpoint. The SDK sent the failed measurement in request two and the loop stopped on success. Live request latency, provider acceptance and token usage were not measured. The UI reports total iteration time, simulation time and available token counts on each run.

## Evaluation limits

- All bodies start at rest within a 2 × 1.5 × 2 m volume. Maximum mass is 60 kg. Four drives share 120 W of rated power, calculated as the sum of torque cap times absolute target speed. This is not electrical consumption. Motors are velocity servos with capped torque.
- Both main origin and mass center must advance 5 m at the same tick after some ground contact. Contact uses 1 mm clearance. Peak tilt is relative to the starting local up axis. Joint drift, energy, overlap and speed checks screen obvious failures but do not prove physical realizability.
- Boxes, spheres and cylinders have analytic colliders. Convex decomposition approximates profiles and bored boxes, including mass and inertia. Small openings can close. The simulation omits material deformation, manufacturing tolerances, bearing losses and motor thermal limits.
- One local run at a time. CAD and physics briefly block the Node event loop. Stop takes effect between synchronous simulations or during model requests. Restart clears history.
