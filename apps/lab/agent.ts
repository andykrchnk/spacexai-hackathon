import { createOpenAI } from '@ai-sdk/openai';
import { generateText, Output, NoObjectGeneratedError, APICallError } from 'ai';
import { z } from 'zod';

import { simulate, Violation } from './simulation.ts';
import { designSchema, materials, type Attempt, type Design } from './src/contract.ts';

export const instructions = `You design passive rigid assemblies with optional rotary drives. The objective text is a design brief only. The fixed evaluator always requires both main origin and mass center to advance +5 m along X within 10 seconds, with some floor contact. Y up, Z lateral, gravity -9.81, ground y=0 friction 1. Start at rest. No outside forces.
Output only the next proposal via the given schema. Explain the previous measured limitation and your change in summary. For attempt one explain your hypothesis. Don't claim a result until measured.
Use SI, IDs unique. main is a part ID. 1–16 connected parts, 0.01 kg minimum each, 60 kg total. Entire initial assembly inside X,Z [-1,1], Y [0,1.5]. No overlap. Leave a small clearance. Materials (kg/m³, friction): ${JSON.stringify(materials)}.
Position is world origin of local part, rotation XYZ Euler radians within ±2π. Boxes centered with full size x,y,z (0.01–2). boredBox subtracts a centered through bore along local Z. Spheres centered. Cylinders centered, along local Y. profile uses simple ordered XY points (do not repeat start), extruded ±depth/2 on Z.
All joints use one WORLD anchor inside or within .04 m of BOTH parts at rest. Fixed locks current alignment. Revolute axis is a nonzero WORLD vector. motor=null for free. Up to four motors. Right hand rule, signed speed of b relative to a in rad/s up to 30, torque cap 5 N·m each. Sum of abs(speed)*torque <=120 W. Check mass using actual volumes. Use prior errors and measurements to revise the design.`;

export const proposal = z.object({ summary: z.string().max(800), design: designSchema });
export const model = process.env.AI_MODEL || 'gpt-5.4-mini';
export const configured = Boolean(process.env.OPENAI_API_KEY?.trim());

export function feedback({ design, error, metrics, summary, iteration }: Attempt) {

    return { iteration, summary, design, error, metrics };
}

export async function propose(objective: string, history: Attempt[], signal: AbortSignal) {

    const provider = createOpenAI({ apiKey: process.env.OPENAI_API_KEY, baseURL: process.env.OPENAI_BASE_URL || undefined });

    const result = await generateText({
        model: provider.chat(model),
        system: instructions,
        prompt: JSON.stringify({ objective, previousAttempts: history.map(feedback) }),
        output: Output.object({ schema: proposal }),
        abortSignal: AbortSignal.any([signal, AbortSignal.timeout(90000)]),
        maxRetries: 0,
    });

    return { output: result.output, tokens: result.totalUsage.totalTokens ?? null };
}

export function evaluate(design: Design, summary: string, id: number, run = 0, iteration = 0): Attempt {

    const started = performance.now();

    const record = { id, run, iteration, name: design.name, design, summary, model: run ? model : 'Manual', tokens: null };

    try {

        const result = simulate(design);

        return { ...record, ...result, error: null, elapsed: performance.now() - started };
    } catch (error) {

        const reason = error instanceof Error ? error.message.slice(0, 320) : 'Unknown geometry failure';

        return { ...record, metrics: null, playback: null, elapsed: performance.now() - started, error: (error instanceof Violation ? 'Constraint: ' : 'Simulation: ') + reason };
    }
}

export function bestOf(history: Attempt[]) {

    return history
        .filter((a) => a.metrics)
        .sort((a, b) => Number(b.metrics?.passed) - Number(a.metrics?.passed) || (b.metrics?.bestDistance ?? 0) - (a.metrics?.bestDistance ?? 0))[0];
}

export async function experiment(objective: string, run: number, records: Attempt[], signal: AbortSignal, generate = propose) {

    const attempts: Attempt[] = [];

    for (let iteration = 1; iteration <= 10 && !signal.aborted; iteration++) {

        const started = performance.now();

        const id = records.length;

        let attempt: Attempt;

        try {

            const { output, tokens } = await generate(objective, attempts, signal);

            signal.throwIfAborted();

            const parsed = proposal.parse(output);

            attempt = evaluate(parsed.design, parsed.summary, id, run, iteration);
            attempt.tokens = tokens;
        } catch (error) {

            const invalid = NoObjectGeneratedError.isInstance(error) || error instanceof z.ZodError;

            const reason = signal.aborted
                ? 'Stopped by user'
                : invalid
                  ? 'Invalid structured output. Check required fields, types and bounds.'
                  : APICallError.isInstance(error)
                    ? 'Model HTTP ' + error.statusCode + ' — ' + error.message
                    : 'Model request failed. Check provider, connection and timeout.';

            const safe = reason.replaceAll(process.env.OPENAI_API_KEY || '__unset__', '[redacted]').slice(0, 300);

            attempt = {
                id,
                name: 'No assembly',
                iteration,
                run,
                model,
                design: null,
                metrics: null,
                playback: null,
                tokens: NoObjectGeneratedError.isInstance(error) ? (error.usage?.totalTokens ?? null) : null,
                summary: '',
                elapsed: 0,
                error: safe,
            };

            if (!invalid || signal.aborted) {

                attempt.elapsed = performance.now() - started;
                records.push(attempt);

                return;
            }
        }

        attempt.elapsed = performance.now() - started;
        records.push(attempt);
        attempts.push(attempt);

        if (attempt.metrics?.passed) return;
    }
}
