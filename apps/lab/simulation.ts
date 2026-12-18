import R from '@dimforge/rapier3d-compat';
import { Euler, Quaternion, Vector3 } from 'three';

import { build } from './cad.ts';
import { limits, materials, designSchema, type Design, type Vector, type Metrics, type Playback } from './src/contract.ts';

const vec = (v: Vector) => new Vector3(v.x, v.y, v.z);

const rotation = (b: R.RigidBody) => new Quaternion().copy(b.rotation());

const dt = 1 / limits.steps;

const up = new Vector3(0, 1, 0);

export class Violation extends Error {}
function check(valid: boolean, reason: string) {

    if (!valid) throw new Violation(reason);
}

function assemble(world: R.World, design: Design) {

    const drives = design.joints.flatMap((j) => (j.kind === 'revolute' && j.motor ? [j.motor] : []));

    const powerRating = drives.reduce((sum, m) => sum + Math.abs(m.speed) * m.torque, 0);

    check(drives.length <= limits.motors, 'At most four drives');
    check(powerRating <= limits.power, 'Power rating exceeds 120 W');

    const parts = design.parts.map((part) => {

        check(Math.max(...Object.values(part.rotation).map(Math.abs)) <= Math.PI * 2, 'Use XYZ radians within ±2π');

        const { mesh, desc } = build(part.geometry);

        const { position: p, rotation: r } = part;

        const material = materials[part.material];

        const q = new Quaternion().setFromEuler(new Euler(r.x, r.y, r.z));

        const vertex = new Vector3();

        for (let i = 0; i < mesh.vertices.length; i += 3) {

            vertex.fromArray(mesh.vertices, i).applyQuaternion(q).add(p);
            check(Math.abs(vertex.x) <= 1.00001 && Math.abs(vertex.z) <= 1.00001 && vertex.y >= -0.00001 && vertex.y <= 1.50001, part.id + ' outside start volume');
        }

        const b = world.createRigidBody(R.RigidBodyDesc.dynamic().setRotation(q).setTranslation(p.x, p.y, p.z).setCcdEnabled(true));

        const collider = world.createCollider(desc.setDensity(material.density).setFriction(material.friction), b);

        return { id: part.id, b, mesh, collider };
    });

    const byId = new Map(parts.map((p) => [p.id, p]));

    const main = byId.get(design.main);

    if (!main || byId.size !== parts.length) throw Error('Missing main or duplicate ID');

    const mass = parts.reduce((s, p) => s + p.b.mass(), 0);

    check(mass <= limits.mass, 'Mass ' + mass.toFixed(2) + ' kg exceeds 60 kg');

    for (const [i, part] of parts.entries()) {

        check(part.b.mass() >= 0.01, part.id + ' below minimum mass 0.01 kg');

        for (const other of parts.slice(0, i)) {

            const hit = part.collider.contactCollider(other.collider, 0);

            check(!hit || hit.distance >= -0.0001, part.id + ' intersects ' + other.id);
        }
    }

    const linked = new Set([main.id]);

    for (const _ of parts)
        for (const { a, b } of design.joints)
            if (linked.has(a) || linked.has(b)) {

                linked.add(a);
                linked.add(b);
            }

    check(
        parts.every((p) => linked.has(p.id)),
        'All parts must be connected to main',
    );

    const anchors = [];

    const motors = [];

    for (const j of design.joints) {

        const first = byId.get(j.a);

        const second = byId.get(j.b);

        if (!first || !second || first === second) throw Error('Invalid joint endpoints');

        for (const part of [first, second]) {

            const nearest = part.collider.projectPoint(j.anchor, true);

            check(!!nearest && vec(nearest.point).distanceTo(j.anchor) <= 0.04, 'Anchor must be within 4 cm of ' + part.id);
        }

        const a = first.b,
            b = second.b;

        const qa = rotation(a).invert(),
            qb = rotation(b).invert();

        const pa = vec(j.anchor).sub(a.translation()).applyQuaternion(qa);

        const pb = vec(j.anchor).sub(b.translation()).applyQuaternion(qb);

        anchors.push({ a, b, pa, pb });

        if (j.kind === 'fixed') {

            world.createImpulseJoint(R.JointData.fixed(pa, qa, pb, qb), a, b, true);
        } else {

            const axis = vec(j.axis).normalize();

            if (!axis.length()) throw Error('Zero joint axis');

            const local = axis.clone().applyQuaternion(qa);

            const joint = world.createImpulseJoint(R.JointData.revoluteWithAxes(pa, pb, local, axis.applyQuaternion(qb)), a, b, true);

            if (j.motor) {

                if (!(joint instanceof R.RevoluteImpulseJoint)) throw Error('Missing revolute motor');
                joint.configureMotorVelocity(j.motor.speed, 5);
                joint.setMotorMaxForce(j.motor.torque);
                motors.push({ joint, a, b, local, ...j.motor });
            }
        }
    }

    return { parts, main, motors, powerRating, mass, anchors };
}

export function simulate(input: Design) {

    const started = performance.now();

    const design = designSchema.parse(input);

    const world = new R.World({ x: 0, y: -9.81, z: 0 });

    try {

        world.timestep = dt;
        world.numSolverIterations = 12;

        const floor = world.createCollider(R.ColliderDesc.cuboid(200, 0.1, 200).setTranslation(0, -0.1, 0).setFriction(1));

        const { parts, main, motors, powerRating, mass, anchors } = assemble(world, design);

        for (const p of parts) check((floor.contactCollider(p.collider, 0)?.distance ?? 0) >= -0.0001, p.id + ' penetrates ground');

        const center = () => parts.reduce((s, p) => s + p.b.mass() * p.b.worldCom().x, 0) / mass;

        const initialCenter = center();

        const initialEnergy = parts.reduce((sum, p) => sum + p.b.mass() * 9.81 * p.b.worldCom().y, 0);

        const start = main.b.translation().x;

        const initialUp = up.clone().applyQuaternion(rotation(main.b));

        const playback: Playback = { meshes: parts.map((p) => p.mesh), fps: limits.fps, frames: [] };

        const contacts = new Set<string>();

        const motorTurns = motors.map(() => 0);

        const total = limits.seconds * limits.steps;

        let bestDistance = 0,
            displacement = 0,
            comDistance = 0,
            ground = 0,
            maxVelocity = 0,
            averageVelocity = 0,
            tiltDegrees = 0;

        let crossedAt: number | null = null;

        for (let i = 0; i <= total; i++) {

            if (i > 0) {

                world.step();

                for (const { a, b, pa, pb } of anchors) {

                    const left = pa.clone().applyQuaternion(rotation(a)).add(a.translation());

                    const right = pb.clone().applyQuaternion(rotation(b)).add(b.translation());

                    check(left.distanceTo(right) < 0.025, 'Joint drift exceeded 25 mm');
                }

                for (const [k, m] of motors.entries()) {

                    const axis = m.local.clone().applyQuaternion(rotation(m.a));

                    const speed = vec(m.b.angvel()).sub(m.a.angvel()).dot(axis);

                    motorTurns[k] += (Math.abs(speed) * dt) / (2 * Math.PI);
                }

                let grounded = false;

                let energy = 0;

                for (const { b, id, collider } of parts) {

                    const speed = vec(b.linvel()).length();

                    energy += b.mass() * (9.81 * b.worldCom().y + speed ** 2 / 2);

                    check(speed < 40 && vec(b.angvel()).length() < 150, 'Unstable motion of ' + id + ' at step ' + i);

                    if (b === main.b) {

                        maxVelocity = Math.max(maxVelocity, speed);
                        averageVelocity += speed / total;
                    }

                    const separation = floor.contactCollider(collider, 0.001)?.distance ?? Infinity;

                    check(separation >= -0.02, id + ' penetrates floor during motion');

                    if (separation <= 0.001) {

                        grounded = true;
                        contacts.add(id);
                    }
                }

                // Translational and potential energy alone cannot exceed the total available work.
                check(energy <= initialEnergy + powerRating * i * dt + mass * 0.1, 'Mechanical energy exceeds available work');

                if (grounded) ground++;
                displacement = main.b.translation().x - start;
                comDistance = center() - initialCenter;
                bestDistance = Math.max(bestDistance, displacement);
                tiltDegrees = Math.max(tiltDegrees, (initialUp.angleTo(up.clone().applyQuaternion(rotation(main.b))) * 180) / Math.PI);

                if (crossedAt === null && displacement >= limits.target && comDistance >= limits.target && ground > 0) crossedAt = i * dt;
            }

            if (i % (limits.steps / limits.fps) === 0) {

                playback.frames.push(
                    parts.flatMap(({ b }) => {

                        const { x, y, z } = b.translation();

                        const q = b.rotation();

                        return [x, y, z, q.x, q.y, q.z, q.w];
                    }),
                );
            }
        }

        const metrics: Metrics = {
            displacement,
            bestDistance,
            comDistance,
            crossedAt,
            maxVelocity,
            averageVelocity,
            tiltDegrees,
            finalRotation: rotation(main.b).toArray(),
            groundFraction: ground / total,
            contacts: [...contacts],
            motorCount: motors.length,
            powerRating,
            motorTurns,
            components: parts.length,
            mass,
            simulationMs: performance.now() - started,
            passed: crossedAt !== null,
        };

        return { metrics, playback };
    } finally {

        world.free();
    }
}
