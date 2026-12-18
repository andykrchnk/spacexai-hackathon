import { z } from 'zod';

import { planSchema } from './challenge.ts';

export const materials = {
    foam: { density: 80, friction: 0.6, color: '#eeb843' },
    wood: { density: 550, friction: 0.6, color: '#cf8556' },
    rubber: { density: 1100, friction: 1.15, color: '#31363e' },
    aluminum: { density: 2700, friction: 0.4, color: '#9baabd' },
    steel: { density: 7850, friction: 0.45, color: '#647385' },
};

const number = z.number();

const coordinate = number.min(-10).max(10);

const vector = z.strictObject({ x: coordinate, y: coordinate, z: coordinate });

const dimension = number.min(0.01).max(2);

const point = z.strictObject({ x: number.min(-1).max(1), y: number.min(-1).max(1) });

const geometry = z.union([
    z.strictObject({ kind: z.literal('box'), size: vector }),
    z.strictObject({ kind: z.literal('cylinder'), radius: dimension, height: dimension }),
    z.strictObject({ kind: z.literal('sphere'), radius: dimension }),
    z.strictObject({ kind: z.literal('profile'), points: z.array(point).min(3).max(16), depth: dimension }),
    z.strictObject({ kind: z.literal('boredBox'), size: vector, radius: dimension }),
]);

const id = z.string().min(1).max(32);

const part = z.strictObject({ id, material: z.enum(materialsKeys()), position: vector, rotation: vector, geometry });

function materialsKeys() {

    return Object.keys(materials).filter((key): key is keyof typeof materials => Object.hasOwn(materials, key));
}

const ends = { a: id, b: id, anchor: vector };

const joint = z.union([
    z.strictObject({ kind: z.literal('fixed'), ...ends }),
    z.strictObject({ kind: z.literal('revolute'), ...ends, axis: vector, motor: z.strictObject({ speed: number.min(-30).max(30), torque: number.min(0.01).max(5) }).nullable() }),
]);

export const designSchema = z.strictObject({ name: z.string().min(1).max(60), main: id, parts: z.array(part).min(1).max(16), joints: z.array(joint).max(20) });
export type Design = z.infer<typeof designSchema>;
export type Part = z.infer<typeof part>;
export type Vector = z.infer<typeof vector>;
export type Playback = z.infer<typeof playbackSchema>;
export type MeshData = Playback['meshes'][number];

export const metricsSchema = z.strictObject({
    checks: z.array(z.strictObject({ value: number, passed: z.boolean(), at: number.nullable() })),
    score: number,
    touchedLoad: z.boolean(),
    displacement: number,
    bestDistance: number,
    comDistance: number,
    crossedAt: number.nullable(),
    maxVelocity: number,
    averageVelocity: number,
    tiltDegrees: number,
    finalRotation: z.array(number),
    groundFraction: number,
    contacts: z.array(z.string()),
    motorCount: number,
    powerRating: number,
    motorTurns: z.array(number),
    components: number,
    mass: number,
    simulationMs: number,
    passed: z.boolean(),
});
export type Metrics = z.infer<typeof metricsSchema>;

const playbackSchema = z.strictObject({
    meshes: z.array(z.strictObject({ vertices: z.array(number), triangles: z.array(number), normals: z.array(number) })),
    readings: z.array(number),
    frames: z.array(z.array(number)),
    fps: number,
});

export const recordSchema = z.strictObject({
    objective: z.string(),
    plan: planSchema.nullable(),
    id: number,
    name: z.string(),
    summary: z.string(),
    design: designSchema.nullable(),
    iteration: number,
    run: number,
    tokens: number.nullable(),
    elapsed: number,
    model: z.string(),
    error: z.string().nullable(),
    metrics: metricsSchema.nullable(),
    playback: playbackSchema.nullable(),
});
export type Attempt = z.infer<typeof recordSchema>;
export const stateSchema = z.strictObject({
    running: z.boolean(),
    activePlan: planSchema.nullable(),
    planningTokens: number.nullable(),
    model: z.string(),
    configured: z.boolean(),
    run: number,
    objective: z.string(),
    best: number.nullable(),
    records: z.array(recordSchema),
});
export type State = z.infer<typeof stateSchema>;
