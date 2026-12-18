import R from '@dimforge/rapier3d-compat';
import { isShape3D, draw, makeBox, makeCylinder, makeSphere, setOC, exportSTEP } from 'replicad';
import init from 'replicad-opencascadejs';

import type { Design, Part, MeshData } from './src/contract.ts';
import type { Shape3D } from 'replicad';

setOC(await init());
await R.init();

type Point = { x: number; y: number };

function validateOutline(points: Point[]) {

    const cross = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

    const next = (i: number) => points[(i + 1) % points.length];

    const separate = (a: number, b: number, c: number, d: number) => Math.max(a, b) < Math.min(c, d) || Math.max(c, d) < Math.min(a, b);

    for (const [i, a] of points.entries()) {

        const b = next(i);

        if (Math.abs(cross(a, b, next(i + 1))) < 1e-8) throw Error('Remove duplicate or collinear profile points');

        for (let j = i + 2; j < points.length; j++) {

            if (i === 0 && j === points.length - 1) continue;

            const c = points[j],
                d = next(j);

            if (separate(a.x, b.x, c.x, d.x) || separate(a.y, b.y, c.y, d.y)) continue;

            if (cross(a, b, c) * cross(a, b, d) <= 0 && cross(c, d, a) * cross(c, d, b) <= 0) throw Error('Self-intersecting profile');
        }
    }
}

function solid(g: Part['geometry']): Shape3D {

    switch (g.kind) {
        case 'box':
        case 'boredBox': {

            const { x, y, z } = g.size;

            if ([x, y, z].some((side) => side < 0.01 || side > 2)) throw Error('Box sides must be 0.01–2 m');

            const box = makeBox([-x / 2, -y / 2, -z / 2], [x / 2, y / 2, z / 2]);

            if (g.kind === 'box') return box;

            if (g.radius >= Math.min(x, y) / 2 - 0.005) throw Error('Bore leaves insufficient wall');

            return box.cut(makeCylinder(g.radius, z + 0.02, [0, 0, -z / 2 - 0.01]));
        }

        case 'sphere':
            return makeSphere(g.radius);
        case 'cylinder':
            return makeCylinder(g.radius, g.height, [0, -g.height / 2, 0], [0, 1, 0]);
        case 'profile': {

            validateOutline(g.points);

            const [start, ...rest] = g.points;

            const pen = draw([start.x, start.y]);

            for (const p of rest) pen.lineTo([p.x, p.y]);

            const prism = pen
                .close()
                .sketchOnPlane('XY', -g.depth / 2)
                .extrude(g.depth);

            if (!isShape3D(prism)) throw Error('Invalid profile');

            return prism;
        }
    }
}

export function build(g: Part['geometry']) {

    const shape = solid(g);

    try {

        const { vertices, triangles, normals } = shape.mesh({ tolerance: 0.001, angularTolerance: 0.18 });

        const mesh: MeshData = { vertices, triangles, normals };

        if (!triangles.length || !vertices.every(Number.isFinite)) throw Error('Invalid CAD mesh');

        const C = R.ColliderDesc;

        switch (g.kind) {
            case 'box':
                return { mesh, desc: C.cuboid(g.size.x / 2, g.size.y / 2, g.size.z / 2) };
            case 'sphere':
                return { mesh, desc: C.ball(g.radius) };
            case 'cylinder':
                return { mesh, desc: C.cylinder(g.height / 2, g.radius) };
            default: {

                const desc = C.convexDecomposition(new Float32Array(vertices), new Uint32Array(triangles), { resolution: 32, maxConvexHulls: 24 });

                if (!desc) throw Error('CAD decomposition failed');

                return { mesh, desc };
            }
        }
    } finally {

        shape.delete();
    }
}

export function stepFile(design: Design) {

    const shapes = design.parts.map(({ id, geometry, position: p, rotation: r }) => {

        const deg = 180 / Math.PI;

        const shape = solid(geometry)
            .rotate(r.z * deg, [0, 0, 0], [0, 0, 1])
            .rotate(r.y * deg, [0, 0, 0], [0, 1, 0])
            .rotate(r.x * deg, [0, 0, 0], [1, 0, 0])
            .translate([p.x, p.y, p.z]);

        return { name: id, shape };
    });

    try {

        return exportSTEP(shapes, { modelUnit: 'm', unit: 'mm' });
    } finally {

        for (const { shape } of shapes) shape.delete();
    }
}
