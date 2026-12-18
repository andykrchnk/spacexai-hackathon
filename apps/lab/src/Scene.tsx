import { Grid, OrbitControls, Edges } from '@react-three/drei';
import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { BufferGeometry, Float32BufferAttribute } from 'three';

import { materials, type Design, type Playback, type MeshData, type Part } from './contract.ts';

import type { Plan } from './challenge.ts';

function Component({ mesh, part, pose }: { mesh: MeshData; part: Part; pose: number[] }) {

    const shape = useMemo(() => {

        const geometry = new BufferGeometry();

        geometry.setIndex(mesh.triangles);
        geometry.setAttribute('position', new Float32BufferAttribute(mesh.vertices, 3));
        geometry.setAttribute('normal', new Float32BufferAttribute(mesh.normals, 3));

        return geometry;
    }, [mesh]);

    useEffect(() => () => shape.dispose(), [shape]);

    const [x, y, z, qx, qy, qz, qw] = pose;

    const g = part.geometry;

    return (
        <mesh position={[x, y, z]} quaternion={[qx, qy, qz, qw]} castShadow receiveShadow geometry={shape}>
            <meshStandardMaterial color={materials[part.material].color} roughness={0.6} />
            <Edges threshold={25} color="#1e252e" opacity={0.45} transparent />
            {g.kind === 'cylinder' &&
                [-1, 1].map((side) => (
                    <group key={side} position={[0, side * (g.height / 2 + 0.0002), 0]} rotation={[(-side * Math.PI) / 2, 0, 0]} scale={g.radius}>
                        <mesh>
                            <ringGeometry args={[0.68, 0.7, 64]} />
                            <meshBasicMaterial color="#a6b0bd" />
                        </mesh>
                        <mesh>
                            <circleGeometry args={[0.27, 48]} />
                            <meshStandardMaterial color="#9faebe" />
                        </mesh>
                        <mesh position={[0, 0, 0.001]}>
                            <circleGeometry args={[0.14, 6]} />
                            <meshStandardMaterial color="#222832" />
                        </mesh>
                        <mesh position={[0.79, 0, 0.001]}>
                            <planeGeometry args={[0.34, 0.075]} />
                            <meshBasicMaterial color="#ffca55" />
                        </mesh>
                    </group>
                ))}
        </mesh>
    );
}

function Camera({ wide, span, height }: { wide: boolean; span: number; height: number }) {

    const { size, camera, invalidate } = useThree();

    useEffect(() => {

        camera.zoom = wide ? Math.min(size.width / span, size.height / height) : Math.min(size.width / 2.5, size.height / 1.55);
        camera.position.set(wide ? 0 : 3, wide ? 4 : 2.6, 5);
        camera.updateProjectionMatrix();
        invalidate();
    }, [camera, wide, span, height, size.width, size.height, invalidate]);

    return <OrbitControls makeDefault enablePan={false} target={[0, 0.25, 0]} maxPolarAngle={Math.PI / 2 - 0.025} minZoom={1} maxZoom={1400} />;
}

function Load({ load, pose }: { load: NonNullable<Plan['payload']>; pose: number[] }) {

    const [x, y, z, qx, qy, qz, qw] = pose;

    const g = load.shape;

    return (
        <mesh position={[x, y, z]} quaternion={[qx, qy, qz, qw]} castShadow receiveShadow>
            {g.kind === 'sphere' ? <sphereGeometry args={[g.radius, 32, 20]} /> : <boxGeometry args={[g.size.x, g.size.y, g.size.z]} />}
            <meshStandardMaterial color="#e56835" />
            <Edges color="#8f4022" />
        </mesh>
    );
}

export function Scene({ design, playback, frame, wide, plan }: { design: Design; playback: Playback; frame: number; wide: boolean; plan: Plan }) {

    const index = design.parts.findIndex((p) => p.id === design.main) * 7;

    const pose = playback.frames[frame];

    const start = playback.frames[0][index];

    const line = plan.rules.find((r) => r.measure === 'travel' || (r.measure === 'dx' && r.subject === 'payload'));

    const origin = line?.subject === 'payload' ? (plan.payload?.position.x ?? start) : start;

    const finish = line ? origin + line.target : null;

    const track = useMemo(() => {

        const xs = [start, finish ?? start],
            zs = [0],
            ys = [0];

        for (const row of playback.frames)
            for (let i = 0; i < row.length; i += 7) {

                xs.push(row[i]);
                ys.push(row[i + 1]);
                zs.push(row[i + 2]);
            }

        for (const f of plan.fixtures) {

            xs.push(f.position.x - f.size.x / 2, f.position.x + f.size.x / 2);
            ys.push(f.position.y + f.size.y / 2);
            zs.push(f.position.z - f.size.z / 2, f.position.z + f.size.z / 2);
        }

        const left = Math.min(...xs),
            right = Math.max(...xs),
            near = Math.min(...zs),
            far = Math.max(...zs),
            high = Math.max(...ys);

        return { x: (left + right) / 2, z: (near + far) / 2, y: high / 2, span: right - left + 3, height: high + 3 + (far - near) * 0.65 };
    }, [playback, plan, start, finish]);

    const offsetY = wide ? 0.25 - track.y : -Math.max(0, pose[index + 1] - 0.6);

    return (
        <Canvas orthographic shadows frameloop="demand" dpr={[1, 2]} camera={{ position: [3, 2.6, 5], near: 0.01, far: 200 }}>
            <Camera wide={wide} span={track.span} height={track.height} />
            <color attach="background" args={['#e3e7ea']} />
            <hemisphereLight intensity={1.9} />
            <directionalLight position={[3, 6, 3]} intensity={2.2} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0002} />
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, offsetY - 0.002, 0]} receiveShadow>
                <planeGeometry args={[180, 180]} />
                <meshStandardMaterial color="#dce1e6" />
            </mesh>
            <group position={[wide ? -track.x : -pose[index], offsetY, wide ? -track.z : -pose[index + 2]]}>
                <Grid args={[200, 200]} cellSize={0.2} sectionSize={1} cellColor="#aebbc4" sectionColor="#8495a2" fadeDistance={60} />
                {plan.fixtures.map(({ size, position, angle }, i) => (
                    <mesh key={i} position={[position.x, position.y, position.z]} rotation={[0, 0, (angle * Math.PI) / 180]} receiveShadow castShadow>
                        <boxGeometry args={[size.x, size.y, size.z]} />
                        <meshStandardMaterial color="#88969f" />
                        <Edges color="#586269" />
                    </mesh>
                ))}
                {plan.payload && <Load load={plan.payload} pose={pose.slice(-7)} />}
                {finish !== null && (
                    <>
                        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[origin, 0.001, 0]}>
                            <planeGeometry args={[0.014, 12]} />
                            <meshBasicMaterial color="#6e89aa" />
                        </mesh>
                        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[finish, 0.001, 0]}>
                            <planeGeometry args={[0.11, 12]} />
                            <meshBasicMaterial color="#078459" />
                        </mesh>
                        {[-1, 1].map((side) => (
                            <mesh key={side} position={[finish, 0.25, side * 1.35]}>
                                <boxGeometry args={[0.055, 0.5, 0.055]} />
                                <meshStandardMaterial color="#009866" />
                            </mesh>
                        ))}
                    </>
                )}
                {design.parts.map((part, i) => (
                    <Component key={part.id} mesh={playback.meshes[i]} part={part} pose={playback.frames[frame].slice(i * 7)} />
                ))}
            </group>
        </Canvas>
    );
}
