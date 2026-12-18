import assert from 'node:assert/strict';
import test from 'node:test';

import { bestOf, feedback, experiment } from './agent.ts';
import { stepFile } from './cad.ts';
import { drop, rig } from './fixtures.ts';
import { simulate } from './simulation.ts';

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
    assert.throws(() => simulate(extra), /four drives/);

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
    await experiment('trial', 1, records, new AbortController().signal, async (_, previous) => {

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

    await experiment('budget', 1, records, stop.signal, generate);
    assert.equal(records.length, 10);
    assert.equal(bestOf(records), undefined);
    await experiment('cancel', 2, records, stop.signal, async () => {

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
