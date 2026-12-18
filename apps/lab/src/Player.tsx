import { useEffect, useState } from 'react';

import { measures } from './challenge.ts';
import { Scene } from './Scene.tsx';

import type { Attempt } from './contract.ts';

export function Player({ attempt }: { attempt: Attempt }) {

    const { design, playback, plan } = attempt;

    const [wide, setWide] = useState(Boolean(plan?.payload || plan?.fixtures.length));

    const [time, setTime] = useState(0);

    const [playing, setPlaying] = useState(false);

    const duration = playback ? (playback.frames.length - 1) / playback.fps : 0;

    useEffect(() => {

        if (!playing) return;

        const start = performance.now();

        const offset = time;

        let id: number;

        function tick(now: number) {

            const t = Math.min(duration, offset + (now - start) / 1000);

            setTime(t);

            if (t === duration) setPlaying(false);
            else id = requestAnimationFrame(tick);
        }

        id = requestAnimationFrame(tick);

        return () => cancelAnimationFrame(id);
    }, [playing, duration]);

    if (!design || !playback || !plan)
        return (
            <div className="failed">
                <strong>{!plan ? 'Could not plan this test' : 'Attempt failed'}</strong>
                <p>{attempt.error}</p>
            </div>
        );

    const frame = Math.round(time * playback.fps);

    const rule = plan.rules[0];

    const [label, unit] = measures[rule.measure];

    const line = plan.rules.some((r) => r.measure === 'travel' || (r.measure === 'dx' && r.subject === 'payload'));

    return (
        <>
            <div className="viewport">
                <Scene plan={plan} design={design} playback={playback} frame={frame} wide={wide} />
                <div className="hud">
                    <div>
                        <small>{attempt.run ? 'Run ' + attempt.run + ' / Attempt ' + attempt.iteration : attempt.model}</small>
                        <h2>{attempt.name}</h2>
                    </div>
                    <div className="switch">
                        <button aria-pressed={!wide} onClick={() => setWide(false)}>
                            Follow
                        </button>
                        <button aria-pressed={wide} onClick={() => setWide(true)}>
                            Overview
                        </button>
                    </div>
                </div>
                <div className="readout">
                    <b>
                        {label} {playback.readings[frame].toFixed(2)} {unit}
                    </b>
                </div>
                <span className="legend">{wide && line ? 'Blue start · Green finish' : 'Drag to orbit · Scroll to zoom'}</span>
            </div>
            <div className="playbar">
                <button
                    className="play"
                    aria-label={playing ? 'Pause' : time === duration ? 'Replay' : 'Play'}
                    onClick={() => {

                        if (time === duration) setTime(0);
                        setPlaying(!playing);
                    }}
                >
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <path d={playing ? 'M3 2h3v12H3zm7 0h3v12h-3z' : 'M3 1L15 8L3 15Z'} />
                    </svg>
                    {playing ? 'Pause' : time === duration ? 'Replay' : 'Play'}
                </button>
                <button
                    className="reset"
                    aria-label="Reset"
                    title="Reset"
                    onClick={() => {

                        setPlaying(false);
                        setTime(0);
                    }}
                >
                    ↺
                </button>
                <input
                    aria-label="Seek"
                    type="range"
                    min={0}
                    max={duration}
                    value={time}
                    step={0.01}
                    onChange={(e) => {

                        setPlaying(false);
                        setTime(e.target.valueAsNumber);
                    }}
                />
                <output>
                    {time.toFixed(2)} / {duration} s
                </output>
            </div>
        </>
    );
}
