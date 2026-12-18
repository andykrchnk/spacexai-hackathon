import assert from 'node:assert/strict';
import test from 'node:test';

import { bestOf, feedback, experiment } from './agent.ts';
import { stepFile } from './cad.ts';
import { drop, rig } from './fixtures.ts';
import { simulate } from './simulation.ts';
import { criterion } from './scoring.ts';
import { standard, type Rule, type Plan } from './src/challenge.ts';

import type { Design, Attempt } from './src/contract.ts';

test('profile reaches the floor and STEP contains the assembly', async () => {

    const { playback, metrics } = simulate(drop);

    assert.ok(playback.meshes[0].triangles.length > 0);
    assert.ok(playback.frames.at(-1)![1] < 0.2 && metrics.groundFraction > 0.8);
    assert.match(await stepFile(rig()).text(), /ISO-10303-21/);
});
test('replays are deterministic and motion depends on motor torque', () => {

    const run = simulate(rig());

    assert.equal(run.playback.frames.length, 301);
    assert.deepEqual(run.playback.frames, simulate(rig()).playback.frames);
    assert.ok(run.metrics.passed && run.metrics.contacts.length === 4);

    const control = simulate(rig(false));

    assert.ok(!control.metrics.passed && Math.abs(control.metrics.displacement) < 0.01);
});
test('construction rejects invalid physical inputs', () => {

    const d = rig();

    d.parts[0].material = 'steel';
    assert.throws(() => simulate(d), /Mass/);

    const collide = rig();

    collide.parts[1].position = collide.parts[2].position;
    assert.throws(() => simulate(collide), /intersects/);

    const detached = rig();

    detached.joints.pop();
    assert.throws(() => simulate(detached), /connected/);

    const offset = rig();

    offset.parts[0].position.x = 2;
    assert.throws(() => simulate(offset), /start volume/);

    const extra = rig();

    extra.joints.push(extra.joints[0]);
    assert.throws(() => simulate(extra), /4 drives/);

    const power = rig();

    for (const j of power.joints) if (j.kind === 'revolute') j.motor = { speed: 30, torque: 5 };
    assert.throws(() => simulate(power), /Power/);
});

test('fixed joint holds a sphere and a bored block together', () => {

    const d: Design = {
        name: 'Fixture',
        main: 'base',
        parts: [
            {
                id: 'base',
                material: 'wood',
                geometry: { kind: 'boredBox', size: { x: 0.4, y: 0.2, z: 0.1 }, radius: 0.04 },
                position: { x: 0, y: 0.15, z: 0 },
                rotation: { x: 0, y: 0, z: 0 },
            },
            { id: 'ball', material: 'foam', geometry: { kind: 'sphere', radius: 0.08 }, position: { x: 0, y: 0.34, z: 0 }, rotation: { x: 0, y: 0, z: 0 } },
        ],
        joints: [{ kind: 'fixed', a: 'base', b: 'ball', anchor: { x: 0, y: 0.255, z: 0 } }],
    };

    const { playback } = simulate(d);

    const end = playback.frames.at(-1)!;

    assert.ok(Math.abs(Math.hypot(end[7] - end[0], end[8] - end[1], end[9] - end[2]) - 0.19) < 0.002);
});
test('feedback contains actual failures, excludes manual history, stops on pass', async () => {

    const records: Attempt[] = [];

    const invalid = rig();

    invalid.parts[0].position.y = -1;
    await experiment('trial', 1, records, new AbortController().signal, standard, async (_, previous) => {

        const history = previous.map(feedback);

        if (history.length === 1) assert.match(history[0].error ?? '', /start volume/);

        if (history.length === 2) assert.equal(history[1].metrics?.passed, false);

        return { output: { summary: 'test input', design: history.length === 0 ? invalid : rig(history.length === 2) }, tokens: 0 };
    });
    assert.equal(records.length, 3);
    assert.equal(bestOf(records)?.id, 2);
    assert.equal(records[2].metrics?.passed, true);
});
test('loop respects budget and cancellation', async () => {

    const records: Attempt[] = [];

    const invalid = rig();

    invalid.parts[0].position.y = -1;

    const stop = new AbortController();

    const generate = async () => ({ output: { summary: 'budget test', design: invalid }, tokens: 0 });

    await experiment('budget', 1, records, stop.signal, standard, generate);
    assert.equal(records.length, 10);
    assert.equal(bestOf(records), undefined);
    await experiment('cancel', 2, records, stop.signal, standard, async () => {

        stop.abort();

        return generate();
    });
    assert.equal(records.at(-1)?.error, 'Stopped by user');
});
test('rejects crossed outlines and accepts an offset profile origin below the floor', () => {

    const d = structuredClone(drop);

    const p = d.parts[0];

    if (p.geometry.kind !== 'profile') assert.fail();
    p.geometry.points.forEach((pt) => {

        pt.y += 0.4;
    });
    p.position.y = 0.3;
    p.rotation.z = 0;
    assert.ok(simulate(d).metrics.groundFraction > 0.8);
    p.geometry.points = [
        { x: 0, y: 0 },
        { x: 0.3, y: 0.3 },
        { x: 0, y: 0.3 },
        { x: 0.3, y: 0 },
    ];
    assert.throws(() => simulate(d), /Self-intersecting/);
});

test('criteria distinguish passing through, maintaining, averaging and finishing at a level', () => {

    function run(mode: Rule['mode'], comparison: Rule['comparison'] = 'atLeast') {

        const c = criterion({ ...standard.rules[0], measure: 'dy', subject: 'main', from: 1, until: 2, target: 2, mode, comparison });

        c.sample(1, 99);
        c.sample(120, 1);
        c.sample(180, 3);
        c.sample(240, 2);
        c.sample(241, 99);

        return c.result().check;
    }

    assert.deepEqual(run('reach'), { value: 3, passed: true, at: 1.5 });
    assert.equal(run('maintain').passed, false);
    assert.equal(run('maintain', 'atMost').value, 3);
    assert.equal(run('average').value, 2);
    assert.equal(run('end').passed, true);
    assert.equal(run('end', 'below').passed, false);
});

test('same machine gets a different verdict under a shorter challenge and physical obstruction', () => {

    const plan = { ...standard, duration: 3, rules: [{ ...standard.rules[0], target: 1, until: 3 }] };

    const { metrics, playback } = simulate(rig(), plan);

    assert.equal(metrics.passed, true);
    assert.equal(playback.frames.length, 91);
    assert.equal(playback.readings.length, 91);

    const wall = { position: { x: 1, y: 0.3, z: 0 }, size: { x: 0.2, y: 0.6, z: 4 }, angle: 0 };

    assert.equal(simulate(rig(), { ...plan, fixtures: [wall] }).metrics.passed, false);
    assert.throws(() => simulate(rig(), { ...plan, maxMotors: 2 }), /2 drives/);
    assert.throws(() => simulate(rig(), { ...plan, duration: 2 }), /window/);
    assert.throws(() => simulate(rig(), { ...plan, rules: [{ ...plan.rules[0], measure: 'tilt' }] }), /specific body/);
});

test('requires a separate load to move, contact the design and satisfy every rule', () => {

    const plan: Plan = {
        ...standard,
        duration: 6,
        payload: { shape: { kind: 'box', size: { x: 0.3, y: 0.3, z: 0.3 } }, mass: 2, position: { x: 1.3, y: 0.15, z: 0 } },
        rules: [
            { ...standard.rules[0], measure: 'dx', subject: 'payload', until: 6, target: 1 },
            { ...standard.rules[0], measure: 'tilt', subject: 'main', mode: 'maintain', until: 6, target: 12, comparison: 'below' },
        ],
    };

    const { metrics, playback } = simulate(rig(), plan);

    assert.equal(playback.frames[0].length, 42);
    assert.equal(metrics.passed, true);
    assert.ok(metrics.touchedLoad && metrics.checks[0].value >= 1);
    assert.equal(simulate(rig(false), plan).metrics.passed, false);
    assert.throws(() => simulate(rig(), { ...plan, payload: null }), /load/);
    plan.rules[1].target = 0;
    assert.equal(simulate(rig(), plan).metrics.passed, false);
});

test('mounted rotor scored by signed turns, independent of travel', () => {

    const zero = { x: 0, y: 0, z: 0 };

    const design: Design = {
        name: 'Bench',
        main: 'base',
        parts: [
            { id: 'base', geometry: { kind: 'box', size: { x: 0.5, y: 0.1, z: 0.5 } }, position: { ...zero, y: 0.05 }, rotation: zero, material: 'wood' },
            { id: 'tool', geometry: { kind: 'cylinder', radius: 0.17, height: 0.05 }, position: { ...zero, y: 0.14 }, rotation: zero, material: 'wood' },
        ],
        joints: [{ kind: 'revolute', a: 'base', b: 'tool', anchor: { ...zero, y: 0.11 }, axis: { ...zero, y: 1 }, motor: { speed: 8, torque: 3 } }],
    };

    const plan: Plan = { ...standard, duration: 4, mountBase: true, maxMotors: 1, rules: [{ ...standard.rules[0], subject: 'tool', measure: 'turnsY', target: 3, until: 4 }] };

    const { metrics } = simulate(design, plan);

    assert.ok(metrics.passed && Math.abs(metrics.displacement) < 0.001);
    assert.throws(() => simulate(rig(), { ...plan, maxMotors: 4 }), /bolted support/);
});

test('zero friction, suspended loads and contradictory criteria cannot yield a free pass', () => {

    const d = rig();

    for (const part of d.parts.slice(1)) part.material = 'foam';
    assert.equal(simulate(d, { ...standard, friction: 0 }).metrics.passed, false);

    const suspended: Plan = {
        ...standard,
        payload: { mass: 1, shape: { kind: 'sphere', radius: 0.1 }, position: { x: 0, y: 1, z: 0 } },
        rules: [{ ...standard.rules[0], measure: 'speed', target: 2, subject: 'payload', until: 1 }],
    };

    assert.throws(() => simulate(rig(false), suspended), /supported/);

    const early = criterion(suspended.rules[0]);

    early.sample(2, 5, false);
    early.sample(55, 0.2, true);
    assert.equal(early.result().check.passed, false);

    const r = standard.rules[0];

    assert.throws(
        () =>
            simulate(d, {
                ...standard,
                rules: [
                    { ...r, subject: 'machine', measure: 'dx', mode: 'maintain', comparison: 'atMost', target: 1 },
                    { ...r, measure: 'dx', target: 2 },
                ],
            }),
        /Conflicting/,
    );
});
