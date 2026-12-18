import R from '@dimforge/rapier3d-compat';
import { Quaternion, Vector3 } from 'three';

import { limits, type Plan } from './src/challenge.ts';

export function environment(world: R.World, plan: Plan) {

    // Preserve Rapier's material mixing on ordinary surfaces. A frictionless
    // surface must override a grippy part instead of averaging with it.
    const mix = plan.friction === 0 ? R.CoefficientCombineRule.Min : R.CoefficientCombineRule.Average;

    const floor = world.createCollider(R.ColliderDesc.cuboid(200, 0.1, 200).setTranslation(0, -0.1, 0).setFriction(plan.friction).setFrictionCombineRule(mix));

    const terrain = [floor];

    for (const { size, position, angle } of plan.fixtures) {

        const box = R.ColliderDesc.cuboid(size.x / 2, size.y / 2, size.z / 2)
            .setTranslation(position.x, position.y, position.z)
            .setRotation(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), (angle * Math.PI) / 180))
            .setFriction(plan.friction)
            .setFrictionCombineRule(mix);

        terrain.push(world.createCollider(box));
    }

    if (!plan.payload) return { terrain, load: null };

    const { shape, position, mass } = plan.payload;

    const b = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(position.x, position.y, position.z).setCcdEnabled(true));

    const desc = shape.kind === 'sphere' ? R.ColliderDesc.ball(shape.radius) : R.ColliderDesc.cuboid(shape.size.x / 2, shape.size.y / 2, shape.size.z / 2);

    const collider = world.createCollider(desc.setMass(mass).setFriction(0.65), b);

    if (terrain.some((surface) => (surface.contactCollider(collider, 0)?.distance ?? 0) < -0.0001)) throw Error('Payload starts inside the terrain');

    if (!terrain.some((surface) => (surface.contactCollider(collider, 0.0001)?.distance ?? Infinity) <= 0.0001)) throw Error('Payload must start supported on terrain');

    return { terrain, load: { id: 'payload', b, collider } };
}

// Reject tests where the payload moves on its own before any design is tried.
export function checkLoad(plan: Plan) {

    if (!plan.payload) return;

    const world = new R.World({ x: 0, y: -plan.gravity, z: 0 });

    try {

        world.timestep = 1 / limits.steps;
        world.numSolverIterations = 12;

        const { load } = environment(world, plan);

        if (!load) return;

        const start = new Vector3().copy(load.b.translation());

        for (let i = 0; i < plan.duration * limits.steps; i++) {

            world.step();

            if (start.distanceTo(load.b.translation()) > 0.002) throw Error('Payload must remain at rest without the machine');
        }
    } finally {

        world.free();
    }
}
