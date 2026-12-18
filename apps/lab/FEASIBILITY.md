# Mechanical feasibility

**Live OpenAI generation passed on attempt one.** With `gpt-6.2-sol`, the four-wheel traction rover crossed 5 m at 6.475 s and travelled 8.41 m in 10 s. It weighed 39.98 kg and used four motors rated at 60 W combined. A fresh simulation reproduced all 301 frames.

The iteration took 16.39 s including 150 ms for CAD, simulation and recording. The SDK reported 2,311 tokens. This single run ended on success, so it did not test a second live model call.

## Separate benchmarks and revision trial

| Trial                                  | Travel at 10 s | First crossing | Median simulation |
| -------------------------------------- | -------------: | -------------: | ----------------: |
| Manual, motors off                     |      0.00014 m |              — |             35 ms |
| Manual, four motors                    |         6.33 m |        8.175 s |            137 ms |
| Blind model proposal                   |        16.12 m |        3.950 s |            147 ms |
| Controlled failure, 0.02 N·m per drive |         2.33 m |              — |            149 ms |
| Model revision, 1.5 N·m per drive      |        16.12 m |        3.950 s |            146 ms |

Five warm runs per design on Apple silicon with Node 26.13. Timing includes CAD, colliders, physics and frame capture, excluding WASM startup and rendering. Two reference runs produced identical frames. The ten-second powered reference ran about 73 times faster than real time.

A separate model generated a passing design without seeing the reference assembly. For a separate diagnostic I reduced torque, keeping the course and geometry fixed. The second model used 3.09 turns, 0.12 m radius and 2.33 m travel to infer rolling with limited acceleration. Raising torque restored performance. This demonstrates one useful revision, not a measured autonomous success rate.

I replayed those two proposals through a local Chat Completions test endpoint. The SDK sent the failed measurement in request two and the loop stopped on success. This replay tested the feedback path independently of the live run.

## Evaluation limits

- All bodies start at rest within a 2 × 1.5 × 2 m volume. Maximum mass is 60 kg. Four drives share 120 W of rated power, calculated as the sum of torque cap times absolute target speed. This is not electrical consumption. Motors are velocity servos with capped torque.
- Both main origin and mass center must advance 5 m at the same tick after some ground contact. Contact uses 1 mm clearance. Peak tilt is relative to the starting local up axis. Joint drift, energy, overlap and speed checks screen obvious failures but do not prove physical realizability.
- Boxes, spheres and cylinders have analytic colliders. Convex decomposition approximates profiles and bored boxes, including mass and inertia. Small openings can close. The simulation omits material deformation, manufacturing tolerances, bearing losses and motor thermal limits.
- One local run at a time. CAD and physics briefly block the Node event loop. Stop takes effect between synchronous simulations or during model requests. Restart clears history.
