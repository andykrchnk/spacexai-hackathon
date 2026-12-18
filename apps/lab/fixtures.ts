import type { Design } from './src/contract.ts';

const zero = { x: 0, y: 0, z: 0 };

export const drop: Design = {
    name: 'Profile drop',
    main: 'sample',
    parts: [
        {
            id: 'sample',
            material: 'wood',
            position: { x: 0, y: 1.1, z: 0 },
            rotation: { ...zero, z: 0.2 },
            geometry: {
                kind: 'profile',
                depth: 0.12,
                points: [
                    { x: -0.25, y: -0.18 },
                    { x: 0.25, y: -0.18 },
                    { x: 0.25, y: -0.06 },
                    { x: -0.1, y: -0.06 },
                    { x: -0.1, y: 0.18 },
                    { x: -0.25, y: 0.18 },
                ],
            },
        },
    ],
    joints: [],
};

export function rig(powered = true): Design {

    const parts: Design['parts'] = [
        { id: 'deck', position: { x: 0, y: 0.21, z: 0 }, rotation: zero, material: 'foam', geometry: { kind: 'box', size: { x: 0.94, y: 0.14, z: 0.48 } } },
    ];

    const joints: Design['joints'] = [];

    for (const x of [-0.32, 0.32])
        for (const side of [-1, 1]) {

            const id = 'rotor' + parts.length;

            parts.push({
                id,
                position: { x, y: 0.175, z: side * 0.28 },
                rotation: { ...zero, x: Math.PI / 2 },
                geometry: { kind: 'cylinder', height: 0.06, radius: 0.17 },
                material: 'rubber',
            });
            joints.push({
                kind: 'revolute',
                a: 'deck',
                b: id,
                anchor: { x, y: 0.175, z: side * 0.245 },
                axis: { ...zero, z: 1 },
                motor: powered ? { speed: -4, torque: 2 } : null,
            });
        }

    return { name: powered ? 'Four-wheel reference' : 'Coast control', main: 'deck', parts, joints };
}
