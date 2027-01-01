"use client";

import { useEffect, useRef, useState } from "react";

const POMODORO_CSS = `
.ft-pomodoro{display:grid;justify-items:center;gap:12px;width:min(100%,720px);margin-inline:auto;text-align:center}
.ft-pomodoro .ft-phase{margin:0;font-weight:700}
.ft-pomodoro .ft-disc{position:relative;width:min(100%,340px);aspect-ratio:1}
.ft-pomodoro .ft-svg{display:block;width:100%;height:100%}
.ft-pomodoro .ft-read{position:absolute;inset:0;display:grid;place-content:center;gap:4px}
.ft-pomodoro .ft-digits{font-variant-numeric:tabular-nums;font-size:clamp(2.5rem,8vw,4.5rem);font-weight:700;line-height:1}
.ft-pomodoro .ft-state{color:inherit}
.ft-pomodoro .ft-modes{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
.ft-pomodoro .ft-tab{min-height:44px;padding:8px 14px;border-radius:999px;border:1px solid transparent;background:transparent;color:inherit;font:inherit}
.ft-pomodoro .ft-tab[aria-pressed=true]{background:var(--accent);color:#10335e}
.ft-pomodoro .ft-presets{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
.ft-pomodoro .ft-chip{min-width:48px;min-height:48px;border-radius:999px;border:1px solid transparent;background:var(--surface);color:inherit;font:inherit}
.ft-pomodoro .ft-chip[aria-pressed=true]{outline:2px solid var(--accent)}
.ft-pomodoro .ft-actions{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
.ft-pomodoro .ft-more{display:grid;gap:12px;justify-items:center;width:min(100%,420px)}
.ft-pomodoro .ft-more label{display:flex;align-items:center;gap:8px}
.ft-pomodoro .ft-more input[type=number]{min-height:44px;padding:8px 12px;border-radius:10px;border:1px solid transparent;background:var(--surface);color:inherit;font:inherit;width:5.5rem}
.ft-pomodoro .ft-check{display:flex!important;align-items:center;gap:8px}
.ft-pomodoro .ft-error{color:#ffb4a8;margin:0}
@media (max-width:720px){.ft-pomodoro .ft-disc{width:min(100%,220px)}}
@media (prefers-reduced-motion:reduce){.ft-pomodoro *{animation:none!important;transition:none!important}}
`;

const FOCUS_PRESETS = [25, 15, 45, 5] as const;
type Phase = "focus" | "short" | "long";

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function clock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
}

/** Sector of remaining time, matching the home focus disc. */
function sectorPath(cx: number, cy: number, r: number, share: number): string {
  const clamped = Math.min(1, Math.max(0, share));
  if (clamped <= 0.0001) return "";
  if (clamped >= 0.9999) return `M ${cx} ${cy} m -${r} 0 a ${r} ${r} 0 1 1 ${r * 2} 0 a ${r} ${r} 0 1 1 -${r * 2} 0`;
  const angle = clamped * Math.PI * 2;
  const x = cx + r * Math.sin(angle);
  const y = cy - r * Math.cos(angle);
  const large = clamped > 0.5 ? 1 : 0;
  return `M ${cx} ${cy} L ${cx} ${cy - r} A ${r} ${r} 0 ${large} 1 ${x} ${y} Z`;
}

function playSoftChime() {
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;
  const ctx = new Ctx();
  const now = ctx.currentTime;
  [523.25, 659.25].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.02 + i * 0.18);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.7 + i * 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + i * 0.18);
    osc.stop(now + 0.8 + i * 0.18);
  });
  window.setTimeout(() => void ctx.close(), 1800);
}

export function PomodoroTimer() {
  if (typeof document !== "undefined") {
    document.querySelectorAll("[data-tool='pomodoro-timer']:not([data-ft-live])").forEach((node) => node.remove());
  }
  const [focusMin, setFocusMin] = useState(25);
  const [shortMin, setShortMin] = useState(5);
  const [longMin, setLongMin] = useState(15);
  const [phase, setPhase] = useState<Phase>("focus");
  const [round, setRound] = useState(1);
  const [remaining, setRemaining] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [awaitingNext, setAwaitingNext] = useState(false);
  const [autoStart, setAutoStart] = useState(false);
  const [more, setMore] = useState(false);
  const [error, setError] = useState("");
  const endAt = useRef<number | null>(null);

  const phaseMinutes = phase === "focus" ? focusMin : phase === "short" ? shortMin : longMin;
  const total = Math.max(1, phaseMinutes) * 60;
  const fraction = Math.min(1, Math.max(0, remaining / total));

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      if (endAt.current == null) return;
      const left = (endAt.current - Date.now()) / 1000;
      if (left <= 0) {
        setRemaining(0);
        setRunning(false);
        endAt.current = null;
        playSoftChime();
        finishPhase();
      } else {
        setRemaining(left);
      }
    }, 200);
    return () => window.clearInterval(id);
    // finishPhase reads the latest phase and round from this render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, phase, round, autoStart, focusMin, shortMin, longMin]);

  function minutesFor(next: Phase): number {
    return next === "focus" ? focusMin : next === "short" ? shortMin : longMin;
  }

  function begin(next: Phase, nextRound: number) {
    const mins = minutesFor(next);
    setPhase(next);
    setRound(nextRound);
    setRemaining(mins * 60);
    setAwaitingNext(false);
    setError("");
    endAt.current = Date.now() + mins * 60 * 1000;
    setRunning(true);
  }

  function finishPhase() {
    let next: Phase = "short";
    let nextRound = round;
    if (phase === "focus") {
      next = round >= 4 ? "long" : "short";
    } else {
      next = "focus";
      nextRound = phase === "long" ? 1 : Math.min(4, round + 1);
    }
    if (autoStart) {
      begin(next, nextRound);
    } else {
      setPhase(next);
      setRound(nextRound);
      setRemaining(minutesFor(next) * 60);
      setAwaitingNext(true);
    }
  }

  function start() {
    setError("");
    if (focusMin < 1 || shortMin < 1 || longMin < 1) {
      setError("Each length needs at least 1 minute.");
      return;
    }
    endAt.current = Date.now() + remaining * 1000;
    setRunning(true);
    setAwaitingNext(false);
  }

  function pause() {
    if (endAt.current != null) setRemaining(Math.max(0, (endAt.current - Date.now()) / 1000));
    endAt.current = null;
    setRunning(false);
  }

  function resetCycle() {
    endAt.current = null;
    setRunning(false);
    setAwaitingNext(false);
    setPhase("focus");
    setRound(1);
    setRemaining(focusMin * 60);
    setError("");
  }

  function setFocus(mins: number) {
    setFocusMin(mins);
    if (!running && phase === "focus" && !awaitingNext) setRemaining(mins * 60);
  }

  const phaseLabel = phase === "focus" ? "Focus" : phase === "short" ? "Short break" : "Long break";
  const nextLabel = phase === "focus" ? "Start focus" : phase === "short" ? "Start short break" : "Start long break";
  const onBreak = phase !== "focus";
  return (
    <div className="ft ft-pomodoro" id="timer" data-ft-live="" data-tool="pomodoro-timer">
      <style>{POMODORO_CSS}</style>
      <p className="ft-phase" data-round={round}>
        Round {round} of 4 · {phaseLabel}
      </p>
      <div className="ft-disc" role="img" aria-label={`${phaseLabel}, round ${round} of 4, ${clock(remaining)} left`}>
        <svg viewBox="0 0 320 320" aria-hidden="true" className="ft-svg">
          <circle cx="160" cy="160" r="150" fill="#0b2447" />
          <path d={sectorPath(160, 160, 150, fraction)} fill={onBreak ? "#f4c86a" : "#8fd3ff"} />
        </svg>
        <div className="ft-read">
          <span className="ft-digits" data-tool-output="1">{clock(remaining)}</span>
          <span className="ft-state">{phaseLabel}</span>
        </div>
      </div>
      <div className="ft-modes" role="group" aria-label="Round type">
        {(["focus", "short", "long"] as Phase[]).map((item) => (
          <button key={item} type="button" className="ft-tab" aria-pressed={phase === item} disabled>
            {item === "focus" ? "Focus" : item === "short" ? "Short break" : "Long break"}
            <span> {item === "focus" ? focusMin : item === "short" ? shortMin : longMin}</span>
          </button>
        ))}
      </div>
      <div className="ft-presets" role="group" aria-label="Focus length">
        {FOCUS_PRESETS.map((mins) => (
          <button
            key={mins}
            type="button"
            className="ft-chip"
            aria-pressed={mins === focusMin}
            onClick={() => setFocus(mins)}
            disabled={running}
          >
            {mins}
          </button>
        ))}
      </div>
      <div className="ft-actions">
        {awaitingNext ? (
          <button type="button" className="btn btn-primary primary" onClick={() => begin(phase, round)}>
            {nextLabel}
          </button>
        ) : running ? (
          <button type="button" className="btn btn-primary primary" onClick={pause}>
            Pause
          </button>
        ) : (
          <button type="button" className="btn btn-primary primary" onClick={start}>
            Start
          </button>
        )}
        <button type="button" className="btn" onClick={resetCycle}>
          Reset
        </button>
        <button type="button" className="btn" aria-expanded={more} onClick={() => setMore((v) => !v)}>
          More options
        </button>
      </div>
      {error ? <p className="ft-error" role="alert">{error}</p> : null}
      {more ? (
        <div className="ft-more">
          <label>
            Short break
            <input
              type="number"
              min={1}
              max={60}
              value={shortMin}
              aria-label="Short break minutes"
              onChange={(e) => setShortMin(Math.max(1, Number(e.target.value) || 1))}
            />
            <span>minutes</span>
          </label>
          <label>
            Long break
            <input
              type="number"
              min={1}
              max={60}
              value={longMin}
              aria-label="Long break minutes"
              onChange={(e) => setLongMin(Math.max(1, Number(e.target.value) || 1))}
            />
            <span>minutes</span>
          </label>
          <label className="ft-check">
            <input type="checkbox" checked={autoStart} onChange={(e) => setAutoStart(e.target.checked)} />
            Start the next round automatically
          </label>
        </div>
      ) : null}
    </div>
  );
}
