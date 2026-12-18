import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';

import { Player } from './Player.tsx';
import { stateSchema, type Attempt, type State } from './contract.ts';
import './style.css';

async function request(path: string, body?: object): Promise<unknown> {

    const response = await fetch('/api/' + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});

    const data: unknown = await response.json();

    if (!response.ok) throw Error(typeof data === 'string' ? data : 'Lab request failed');

    return data;
}

function Results({ attempt: a }: { attempt: Attempt }) {

    const m = a.metrics;

    return (
        <section className="results">
            {m && (
                <div className="numbers">
                    {Object.entries({
                        Displacement: m.displacement.toFixed(2) + ' m',
                        'Top speed': m.maxVelocity.toFixed(2) + ' m/s',
                        'Avg speed': m.averageVelocity.toFixed(2) + ' m/s',
                        'Max tilt': m.tiltDegrees.toFixed(1) + '°',
                        'Total mass': m.mass.toFixed(2) + ' kg',
                        Finish: m.crossedAt === null ? 'Missed' : m.crossedAt.toFixed(2) + ' s',
                    }).map(([name, value]) => (
                        <div key={name}>
                            <small>{name}</small>
                            <b>{value}</b>
                        </div>
                    ))}
                </div>
            )}
            <div className="summary">
                <div className="row">
                    <small>{a.run ? 'Agent notes' : 'Reference notes'}</small>
                    {m && <a href={'/api/step?id=' + a.id}>Download STEP ↓</a>}
                </div>
                <p>{a.summary || a.error}</p>
                <div className="meta">
                    {a.model} · {(a.elapsed / 1000).toFixed(2)} s total {a.tokens !== null ? ' · ' + a.tokens + ' tokens' : ''}
                    {m ? ' · ' + m.simulationMs.toFixed(0) + ' ms simulation' : ''}
                </div>
                <details>
                    <summary>Assembly & measurements</summary>
                    {m && (
                        <p>
                            {m.components} parts · {m.motorCount} motors · {m.powerRating.toFixed(1)} W rated · {(m.groundFraction * 100).toFixed(1)}% ground contact
                        </p>
                    )}
                    <pre>{JSON.stringify({ metrics: m, design: a.design }, null, 2)}</pre>
                </details>
            </div>
        </section>
    );
}

function App() {

    const [state, setState] = useState<State>();

    const [selected, select] = useState<number | null>(null);

    const [objective, edit] = useState<string>();

    const [error, setError] = useState('');

    const [network, setNetwork] = useState('');

    const [pending, setPending] = useState(false);

    const [refresh, update] = useState(0);

    useEffect(() => {

        let cancelled = false;

        let timer: number | undefined;

        let after = state?.records.at(-1)?.id ?? -1;

        async function poll() {

            try {

                const next = stateSchema.parse(await request('state?after=' + after));

                if (cancelled) return;
                setNetwork('');
                after = next.records.at(-1)?.id ?? after;

                if (next.running) timer = window.setTimeout(poll, 1100);
                setState((prev) => ({ ...next, records: [...(prev?.records ?? []), ...next.records] }));
            } catch {

                if (!cancelled) {

                    setNetwork('Could not read lab state. Check the local server.');
                    timer = window.setTimeout(poll, 2500);
                }
            }
        }

        void poll();

        return () => {

            cancelled = true;
            clearTimeout(timer);
        };
    }, [refresh]);

    if (!state) return <main className="failed">{network || 'Loading simulation…'}</main>;

    const current = state.records.find((r) => r.id === selected) ?? state.records.at(-1);

    const running = state.running;

    const goal = objective ?? state.objective;

    async function toggle() {

        setPending(true);
        setError('');

        try {

            await request(running ? 'stop' : 'start', { objective: goal });

            if (!running) select(null);
            update((n) => n + 1);
        } catch (e) {

            setError(e instanceof Error ? e.message : 'Request failed');
        } finally {

            setPending(false);
        }
    }

    return (
        <>
            <header>
                <div className="brand">
                    <svg viewBox="0 0 32 32" width="31" height="31" fill="none" stroke="currentColor" strokeWidth="2.4">
                        <path d="M16 2 29 9v14l-13 7-13-7V9Zm0 28V16L3 9m26 0-13 7M10 6l12 7v7" />
                    </svg>
                    Motion Lab
                </div>
                <span className="engine">Replicad / Rapier 3D</span>
                <span className="status">
                    <i />
                    {running ? 'Experiment running' : 'Local session'}
                </span>
            </header>
            <main>
                <div className="workspace">
                    {current && (
                        <>
                            <Player attempt={current} key={current.id} />
                            <Results attempt={current} />
                        </>
                    )}
                </div>
                <aside>
                    <section className="task">
                        <div className="row">
                            <label htmlFor="goal">Objective</label>
                            <small>10 attempts max</small>
                        </div>
                        <textarea id="goal" value={goal} disabled={running} maxLength={800} onChange={(e) => edit(e.target.value)} />
                        <p className="rules">Fixed test · +5 m in 10 s · 4 motors · 60 kg · 120 W</p>
                        <button className={'start ' + (running ? 'stop' : '')} disabled={pending || (!running && !goal.trim())} onClick={toggle}>
                            {running ? 'Stop agent' : 'Start agent'}
                            <span aria-hidden>{running ? '■' : '→'}</span>
                        </button>
                        <div className="model">
                            {state.model}
                            {!state.configured ? ' · API key required' : ''}
                        </div>
                        {(error || network) && <p role="alert">{network || error}</p>}
                    </section>
                    <section className="history">
                        <div className="row">
                            <h3>Experiments</h3>
                            <span>{state.records.length}</span>
                        </div>
                        {running && <p role="status">Run {state.run} · Waiting for proposal…</p>}
                        {[...state.records].reverse().map((a) => (
                            <button key={a.id} onClick={() => select(a.id)} className={'record ' + (a.id === current?.id ? 'selected' : '')} aria-pressed={a.id === current?.id}>
                                <div className="row">
                                    <small>
                                        {a.run ? 'Run ' + a.run + ' / ' + String(a.iteration).padStart(2, '0') : a.model}
                                        {state.best === a.id ? ' · Best' : ''}
                                    </small>
                                    <span className={'badge ' + (a.metrics?.passed ? 'pass' : '')}>{a.metrics ? (a.metrics.passed ? 'Passed' : 'Missed') : 'Error'}</span>
                                </div>
                                <div className="row">
                                    <strong>{a.name}</strong>
                                    <b>{a.metrics ? a.metrics.displacement.toFixed(2) + ' m' : '—'}</b>
                                </div>
                                {a.metrics && (
                                    <div className="bar">
                                        <div style={{ width: Math.max(0, Math.min(100, a.metrics.bestDistance * 20)) + '%' }} />
                                    </div>
                                )}
                            </button>
                        ))}
                    </section>
                </aside>
            </main>
        </>
    );
}

const root = document.getElementById('root');

if (root) createRoot(root).render(<App />);
