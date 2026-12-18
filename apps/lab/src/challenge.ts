import { z } from 'zod';

export const challenge = 'Design a mechanical machine capable of travelling at least five metres across a flat surface within ten seconds.';
export const limits = { mass: 60, power: 120, motors: 4, steps: 120, fps: 30 };

const coordinate = z.number().min(-50).max(50);

const size = z.number().min(0.02).max(20);

const dimensions = z.strictObject({ x: size, y: size, z: size });

const position = z.strictObject({ x: coordinate, y: coordinate.min(0), z: coordinate });

const seconds = z.number().min(0).max(30);

const payload = z.strictObject({
    shape: z.union([z.strictObject({ kind: z.literal('box'), size: dimensions }), z.strictObject({ kind: z.literal('sphere'), radius: z.number().min(0.02).max(2) })]),
    position,
    mass: z.number().min(0.01).max(100),
});

export const measures = {
    travel: ['Travel', 'm'],
    dx: ['ΔX', 'm'],
    dy: ['Lift', 'm'],
    dz: ['ΔZ', 'm'],
    height: ['Height', 'm'],
    distance: ['Horizontal range', 'm'],
    speed: ['Speed', 'm/s'],
    tilt: ['Tilt', '°'],
    spin: ['Spin', 'rad/s'],
    turnsX: ['Turns X', 'rev'],
    turnsY: ['Turns Y', 'rev'],
    turnsZ: ['Turns Z', 'rev'],
    grounded: ['Ground contact', 'fraction'],
    payloadContact: ['Load contact', 'fraction'],
} as const;

const rule = z.strictObject({
    subject: z.enum(['machine', 'main', 'tool', 'payload']),
    measure: z.enum(Object.keys(measures).filter((k): k is keyof typeof measures => Object.hasOwn(measures, k))),
    mode: z.enum(['reach', 'maintain', 'average', 'end']),
    comparison: z.enum(['atLeast', 'atMost', 'above', 'below']),
    target: z.number().min(-1000).max(1000),
    from: seconds,
    until: seconds,
});

export const planSchema = z.strictObject({
    duration: seconds.min(0.5).int(),
    gravity: z.number().min(0.1).max(25),
    friction: z.number().min(0).max(2),
    maxMass: z.number().min(0.01).max(limits.mass),
    maxMotors: z.number().int().min(0).max(limits.motors),
    maxPower: z.number().min(0).max(limits.power),
    mountBase: z.boolean(),
    fixtures: z.array(z.strictObject({ position, size: dimensions, angle: z.number().min(-90).max(90) })).max(12),
    payload: payload.nullable(),
    rules: z.array(rule).min(1).max(8),
});
export type Plan = z.infer<typeof planSchema>;
export type Rule = z.infer<typeof rule>;
export const standard: Plan = {
    duration: 10,
    gravity: 9.81,
    friction: 1,
    maxMass: 60,
    maxPower: 120,
    maxMotors: 4,
    mountBase: false,
    fixtures: [],
    payload: null,
    rules: [{ subject: 'machine', measure: 'travel', mode: 'reach', comparison: 'atLeast', target: 5, from: 0, until: 10 }],
};

export function describe(r: Rule) {

    const [name, unit] = measures[r.measure];

    const time = r.from + '–' + r.until + ' s';

    const window = { reach: r.from ? 'during ' + time : 'by ' + r.until + ' s', maintain: 'throughout ' + time, average: 'average over ' + time, end: 'at ' + r.until + ' s' }[
        r.mode
    ];

    return [r.subject, name, { atLeast: '≥', atMost: '≤', above: '>', below: '<' }[r.comparison], r.target, unit, window].filter(Boolean).join(' ');
}

export function validatePlan(input: unknown) {

    const plan = planSchema.parse(input);

    if (plan.payload && !plan.rules.some((r) => r.subject === 'payload' || r.measure === 'payloadContact')) throw Error('Missing payload test');

    for (const r of plan.rules) {

        for (const bound of plan.rules) {

            if (bound === r || r.measure !== bound.measure || r.subject !== bound.subject || bound.mode !== 'maintain' || bound.from > r.from || bound.until < r.until) continue;

            const lower = ['above', 'atLeast'].includes(r.comparison);

            if (lower === ['above', 'atLeast'].includes(bound.comparison)) continue;

            const margin = (r.target - bound.target) * (lower ? 1 : -1);

            if (margin > 0 || (margin === 0 && [r.comparison, bound.comparison].some((c) => c === 'above' || c === 'below'))) throw Error('Conflicting limits on ' + r.measure);
        }

        if (r.until > plan.duration || r.from >= r.until || r.until * limits.steps - r.from * limits.steps < 0.99999) throw Error('Invalid evaluation window');

        if ((r.subject === 'payload' || r.measure === 'payloadContact') && !plan.payload) throw Error('A load is required for this measurement');

        if ((r.measure === 'grounded' || r.measure === 'payloadContact' || r.measure === 'travel') && r.subject !== 'machine')
            throw Error('Travel and contact require the machine subject');

        if (r.subject === 'machine' && (['tilt', 'spin'].includes(r.measure) || r.measure.startsWith('turns'))) throw Error('Choose a specific body to measure rotation');

        if (r.measure === 'travel' && (r.target <= 0 || !['above', 'atLeast'].includes(r.comparison))) throw Error('Travel requires a positive forward distance');

        if (['grounded', 'payloadContact'].includes(r.measure) && (r.target < 0 || r.target > 1)) throw Error('Contact must be a fraction between 0 and 1');
    }

    return plan;
}
