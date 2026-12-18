import { Vector3, Quaternion } from 'three';

import { limits, type Rule } from './src/challenge.ts';

import type R from '@dimforge/rapier3d-compat';

// Reduce every step, including steps between recorded playback frames.
export function criterion(rule: Rule) {

    const sign = ['atLeast', 'above'].includes(rule.comparison) ? 1 : -1;

    const matches = (margin: number) => (['above', 'below'].includes(rule.comparison) ? margin > 0 : margin >= 0);

    let value = 0,
        count = 0;

    let at: number | null = null;

    let eligible = false;

    function sample(tick: number, reading: number, canScore = true) {

        const time = tick / limits.steps;

        if (time < rule.from - 1e-9 || time > rule.until + 1e-9) return;

        if (rule.mode === 'reach' && !canScore) return;
        eligible ||= canScore;

        const better = (reading - value) * sign > 0;

        count++;

        if (count === 1 || rule.mode === 'end' || (rule.mode === 'reach' && better) || (rule.mode === 'maintain' && !better)) value = reading;

        if (rule.mode === 'average') value += (reading - value) / count;

        if (rule.mode === 'reach' && at === null && matches((reading - rule.target) * sign)) at = time;
    }

    function result() {

        if (!Number.isFinite(value)) throw Error('Missing or non-finite measurement');

        const margin = (value - rule.target) * sign;

        const passed = eligible && matches(margin);

        const credit = !eligible ? 0 : passed ? 1 : 0.99 / (1 - margin / Math.max(0.01, Math.abs(rule.target)));

        return { credit, check: { value, passed, at: passed ? (at ?? rule.until) : null } };
    }

    return { sample, result };
}

export function trackBody(body: R.RigidBody) {

    const start = new Vector3().copy(body.worldCom());

    const initialUp = new Vector3(0, 1, 0).applyQuaternion(new Quaternion().copy(body.rotation()));

    const turns = new Vector3();

    return (tick: number) => {

        const position = new Vector3().copy(body.worldCom());

        const spin = new Vector3().copy(body.angvel());

        if (tick > 0) turns.addScaledVector(spin, 1 / (limits.steps * 2 * Math.PI));

        return {
            ...motion(position, start, new Vector3().copy(body.linvel()).length()),
            tilt: (initialUp.angleTo(new Vector3(0, 1, 0).applyQuaternion(new Quaternion().copy(body.rotation()))) * 180) / Math.PI,
            spin: spin.length(),
            turnsX: turns.x,
            turnsY: turns.y,
            turnsZ: turns.z,
        };
    };
}

export function motion(position: Vector3, start: Vector3, speed: number) {

    const { x: dx, y: dy, z: dz } = position.clone().sub(start);

    return { dx, dy, dz, height: position.y, distance: Math.hypot(dx, dz), speed };
}
