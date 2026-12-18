import { readFileSync } from 'node:fs';

import { createServer } from 'vite';
import { z } from 'zod';

import { bestOf, configured, evaluate, experiment, model, proposal, prepare } from './agent.ts';
import { stepFile } from './cad.ts';
import { checkLoad } from './environment.ts';
import { drop, rig } from './fixtures.ts';
import trial from './revision.json' with { type: 'json' };
import { challenge, validatePlan, type Plan } from './src/challenge.ts';
import { recordSchema, type Attempt } from './src/contract.ts';

const port = z.coerce
    .number()
    .int()
    .min(1024)
    .max(65535)
    .parse(process.env.PORT ?? 15430);

const host = '127.0.0.1';

const origin = 'http://' + host + ':' + port;

// Re-evaluate the saved QA pair locally. Only fresh proposals enter experiment().
const revision = proposal.parse(trial);

const low = structuredClone(revision.design);

for (const joint of low.joints) if (joint.kind === 'revolute' && joint.motor) joint.motor.torque = 0.02;

const records: Attempt[] = [
    evaluate(drop, 'Concave extrusion dropped from 1.1 m to check contact and settling.', 0),
    evaluate(rig(false), 'Unpowered control. Same mass, geometry and free hinges as the reference.', 1),
    evaluate(rig(), 'Four driven hinges on a foam deck. Manual physics check, excluded from model history.', 2),
    { ...evaluate(low, 'Controlled failure on a separately generated assembly. Each drive is limited to 0.02 N·m.', 3), name: 'Low torque', model: 'Offline trial' },
    { ...evaluate(revision.design, revision.summary, 4), name: 'Torque revision', model: 'Offline trial' },
];

let run = 0;

// Optional local snapshots contain inputs only. Recompute all scores with this simulator.
if (process.argv[2] === '--replay') {

    const input = recordSchema.pick({ objective: true, plan: true, design: true, summary: true, iteration: true, run: true });

    const saved = z.array(input).parse(JSON.parse(readFileSync(process.argv[3], 'utf8')));

    for (const item of saved) {

        if (!item.plan || !item.design) continue;

        const plan = validatePlan(item.plan);

        checkLoad(plan);

        const replay = evaluate(item.design, item.summary, records.length, item.run, item.iteration, plan, item.objective);

        records.push({ ...replay, model: 'Local replay' });
        run = Math.max(run, item.run);
    }
}

let objective = records.at(-1)?.objective ?? challenge;

let active: AbortController | null = null;

let activePlan: Plan | null = null;

let planningTokens: number | null = null;

async function start(objective: string, run: number, signal: AbortSignal) {

    activePlan = null;
    planningTokens = null;

    const started = performance.now();

    try {

        const prepared = await prepare(objective, signal);

        signal.throwIfAborted();
        activePlan = prepared.plan;
        planningTokens = prepared.tokens;
        await experiment(objective, run, records, signal, activePlan);
    } catch (error) {

        const reason = error instanceof Error ? error.message : 'Unknown test planning failure';

        records.push({
            id: records.length,
            objective,
            plan: null,
            iteration: 0,
            run,
            model,
            name: 'Test planning',
            summary: '',
            metrics: null,
            playback: null,
            design: null,
            tokens: planningTokens,
            elapsed: performance.now() - started,
            error: signal.aborted ? 'Stopped by user' : reason.replaceAll(process.env.OPENAI_API_KEY || '__unset__', '[redacted]').slice(0, 400),
        });
    } finally {

        active = null;
    }
}

const app = await createServer({
    server: { host, port, strictPort: true, cors: false },
    plugins: [
        {
            name: 'lab',
            configureServer(server) {

                server.middlewares.use('/api', async (req, res) => {

                    const url = new URL(req.url ?? '/', origin);

                    function json(data: unknown, status = 200) {

                        res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
                        res.end(JSON.stringify(data));
                    }

                    if (req.headers.host !== new URL(origin).host || (req.headers.origin && req.headers.origin !== origin)) return json('Local requests only', 403);

                    try {

                        if (req.method === 'GET' && url.pathname === '/state') {

                            const after = z.coerce
                                .number()
                                .int()
                                .min(-1)
                                .parse(url.searchParams.get('after') ?? -1);

                            const best = bestOf(records.filter((a) => a.run === run && run > 0));

                            return json({
                                model,
                                run,
                                activePlan,
                                planningTokens,
                                running: !!active,
                                configured,
                                objective,
                                best: best?.id ?? null,
                                records: records.slice(after + 1),
                            });
                        }

                        if (req.method === 'GET' && url.pathname === '/step') {

                            const entry = records[Number(url.searchParams.get('id'))];

                            if (!entry?.design || !entry.metrics) return json('No validated assembly', 404);

                            const file = stepFile(entry.design);

                            res.writeHead(200, { 'Content-Type': 'application/step', 'Content-Disposition': 'attachment; filename="assembly-' + entry.id + '.step"' });
                            res.end(Buffer.from(await file.arrayBuffer()));

                            return;
                        }

                        if (req.method !== 'POST' || req.headers.origin !== origin || req.headers['content-type'] !== 'application/json')
                            return json('Expected same-origin JSON', 403);

                        if (url.pathname === '/stop') {

                            active?.abort();

                            return json(true);
                        }

                        if (url.pathname !== '/start') return json('Unknown endpoint', 404);

                        let body = '';

                        for await (const chunk of req.setEncoding('utf8')) {

                            body += chunk;

                            if (body.length > 5000) return json('Request too large', 413);
                        }

                        const request = z.object({ objective: z.string().trim().min(1).max(800) }).parse(JSON.parse(body));

                        if (!configured) return json('Set OPENAI_API_KEY in the root .env and restart the server.', 503);

                        if (active) return json('An experiment is already running.', 409);
                        active = new AbortController();
                        objective = request.objective;
                        void start(objective, ++run, active.signal);
                        json(run);
                    } catch (error) {

                        if (error instanceof z.ZodError || error instanceof SyntaxError) return json('Invalid request', 400);
                        json('Operation failed while processing assembly', 500);
                    }
                });
            },
        },
    ],
});

await app.listen();
app.printUrls();
