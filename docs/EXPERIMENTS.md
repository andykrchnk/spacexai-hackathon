# How much does each set of cutouts remove?

The [design brief](DEMO.md) asks for a lightweight reducer. To compare the three presets, measure the combined area of the two flat gear profiles before extrusion. The ratio stays fixed because the outer tooth profiles stay the same.

| Iteration                | Wheel cutouts | Pinion cutouts | Combined area (scene units²) | Reduction from 01 |
| ------------------------ | ------------: | -------------: | ---------------------------: | ----------------: |
| 01 · Solid gears         |             0 |              0 |                      16.4639 |             0.00% |
| 02 · Lightened wheel     |             8 |              0 |                      12.9585 |            21.29% |
| 03 · Lightened gear pair |             8 |              6 |                      12.5688 |            23.66% |

**The wheel accounts for about 90% of the area removed.** Cutting the pinion adds only 2.37 percentage points. If machining six extra holes is expensive, iteration 02 is worth testing under load alongside 03.

## Reproduce from the checkout root

After [setup](../README.md#run-the-demo), run this in a POSIX shell with Node 24. It imports the actual [profile generator](../apps/web/src/widgets/viewport/lib/gear.ts). The tooth counts, cutout switches and 24 curve segments mirror [Drive.tsx](../apps/web/src/widgets/viewport/ui/Drive.tsx).

```sh
(
cd apps/web || exit 1
node --experimental-strip-types --input-type=module -e '
import { ShapeUtils } from "three";
import { gearProfile } from "./src/widgets/viewport/lib/gear.ts";

function area(teeth, lightened) {
    const { shape, holes } = gearProfile(teeth, lightened).extractPoints(24);
    const size = path => Math.abs(ShapeUtils.area(path));
    return size(shape) - holes.reduce((sum, hole) => sum + size(hole), 0);
}

const baseline = area(16, false) + area(32, false);
for (const iteration of [1, 2, 3]) {
    const total = area(16, iteration === 3) + area(32, iteration >= 2);
    console.log(iteration, total.toFixed(4), (100 * (1 - total / baseline)).toFixed(2) + "%");
}
'
)
```

Each line gives the iteration, area and percentage reduction. The calculation subtracts the center bore and all cutouts from each sampled outline. It divides the area removed by the combined area in 01. Curves are polygonal approximations.

This measures the flat profiles only. Bevels, hubs, shafts and the plate are outside the calculation. The gears also have [different material labels](../apps/web/src/entities/assembly/model/drive.ts). A mass estimate would need finished volumes and densities. A strength claim would need load and stress data.
