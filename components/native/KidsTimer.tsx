"use client";

import { useEffect, useRef, useState } from "react";

const KIDS_CSS = `
.ft-kids{display:grid;justify-items:center;gap:12px;width:min(100%,720px);margin-inline:auto;text-align:center}
.ft-kids .kids-shape{position:relative;width:min(100%,280px);aspect-ratio:1;border-radius:28px;overflow:hidden;background:#0b2447;display:grid;place-items:center}
.ft-kids .kids-fill{position:absolute;left:0;right:0;bottom:0;background:#8fd3ff;transition:height .25s linear}
.ft-kids .kids-shape[data-state=done] .kids-fill{background:#ffb4a8;height:100%!important}
.ft-kids .kids-word,.ft-kids .ft-clock{position:relative;z-index:1;font-weight:700;font-size:clamp(1.6rem,5vw,2.4rem);color:#10335e}
.ft-kids .ft-clock{font-variant-numeric:tabular-nums}
.ft-kids .ft-meta{margin:0}
.ft-kids .ft-presets{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
.ft-kids .ft-chip{min-width:48px;min-height:48px;border-radius:999px;border:1px solid transparent;background:var(--surface);color:inherit;font:inherit}
.ft-kids .ft-chip[aria-pressed=true]{outline:2px solid var(--accent)}
.ft-kids .ft-actions{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
.ft-kids .ft-more{display:grid;gap:12px;justify-items:center}
.ft-kids .ft-more label{display:flex;align-items:center;gap:8px}
.ft-kids .ft-more input[type=number]{min-height:44px;padding:8px 12px;border-radius:10px;border:1px solid transparent;background:var(--surface);color:inherit;font:inherit;width:5.5rem}
.ft-kids .ft-check{display:flex!important;align-items:center;gap:8px}
.ft-kids .ft-error{color:#ffb4a8;margin:0}
@media (prefers-reduced-motion:reduce){.ft-kids *{animation:none!important;transition:none!important}}
`;

const PRESETS = [5, 10, 15, 20] as const;

function playSoftAlarm() {
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;
  const ctx = new Ctx();
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(392, now);
  osc.frequency.linearRampToValueAtTime(523.25, now + 0.45);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.06, now + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 1.15);
  window.setTimeout(() => void ctx.close(), 1600);
}

export function KidsTimer() {
  if (typeof document !== "undefined") {
    document.querySelectorAll("[data-tool='kids-timer']:not([data-ft-live])").forEach((node) => node.remove());
  }
  const [minutes, setMinutes] = useState(10);
  const [remaining, setRemaining] = useState(10 * 60);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);
  const [showDigits, setShowDigits] = useState(false);
  const [more, setMore] = useState(false);
  const [custom, setCustom] = useState("10");
  const [error, setError] = useState("");
  const endAt = useRef<number | null>(null);

  const total = Math.max(1, minutes) * 60;
  const fraction = done ? 0 : Math.min(1, Math.max(0, remaining / total));

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      if (endAt.current == null) return;
      const left = (endAt.current - Date.now()) / 1000;
      if (left <= 0) {
        setRemaining(0);
        setRunning(false);
        setDone(true);
        endAt.current = null;
        playSoftAlarm();
      } else {
        setRemaining(left);
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [running]);

  function applyMinutes(mins: number) {
    const next = Math.min(180, Math.max(1, Math.round(mins)));
    setMinutes(next);
    setCustom(String(next));
    if (!running) {
      setRemaining(next * 60);
      setDone(false);
    }
  }

  function start() {
    if (minutes < 1) {
      setError("Pick at least 1 minute.");
      return;
    }
    setError("");
    setDone(false);
    const left = remaining > 0 && remaining < total ? remaining : total;
    setRemaining(left);
    endAt.current = Date.now() + left * 1000;
    setRunning(true);
  }

  function pause() {
    if (endAt.current != null) setRemaining(Math.max(0, (endAt.current - Date.now()) / 1000));
    endAt.current = null;
    setRunning(false);
  }

  function reset() {
    endAt.current = null;
    setRunning(false);
    setDone(false);
    setRemaining(minutes * 60);
    setError("");
  }

  const clock = `${String(Math.floor(Math.max(0, remaining) / 60)).padStart(2, "0")}:${String(Math.ceil(Math.max(0, remaining) % 60)).padStart(2, "0")}`;

  return (
    <div className="ft ft-kids" id="timer" data-ft-live="" data-tool="kids-timer">
      <style>{KIDS_CSS}</style>
      <div
        className="kids-shape"
        role="img"
        aria-label={done ? "Time is up" : running ? "Time is running" : "Timer ready"}
        data-state={done ? "done" : running ? "running" : "idle"}
      >
        <span className="kids-fill" style={{ height: `${Math.round(fraction * 100)}%` }} />
        {showDigits ? <span className="ft-clock">{clock}</span> : <span className="kids-word">{done ? "Done" : running ? "Go" : "Ready"}</span>}
      </div>
      <p className="ft-meta" data-tool-output="1">
        {done ? "Time is up" : `${minutes} minute shape`}
      </p>
      <div className="ft-presets" role="group" aria-label="Length">
        {PRESETS.map((mins) => (
          <button
            key={mins}
            type="button"
            className="ft-chip"
            aria-pressed={mins === minutes}
            disabled={running}
            onClick={() => applyMinutes(mins)}
          >
            {mins}
          </button>
        ))}
      </div>
      <div className="ft-actions">
        {running ? (
          <button type="button" className="btn btn-primary primary" onClick={pause}>Pause</button>
        ) : (
          <button type="button" className="btn btn-primary primary" onClick={start}>{done ? "Start again" : "Start"}</button>
        )}
        <button type="button" className="btn" onClick={reset}>Reset</button>
        <button type="button" className="btn" aria-expanded={more} onClick={() => setMore((v) => !v)}>More options</button>
      </div>
      {error ? <p className="ft-error" role="alert">{error}</p> : null}
      {more ? (
        <div className="ft-more">
          <label>
            Minutes
            <input
              type="number"
              min={1}
              max={180}
              value={custom}
              aria-label="Minutes"
              onChange={(e) => {
                setCustom(e.target.value);
                const n = Number(e.target.value);
                if (n >= 1) applyMinutes(n);
              }}
            />
          </label>
          <label className="ft-check">
            <input type="checkbox" checked={showDigits} onChange={(e) => setShowDigits(e.target.checked)} />
            Show numbers
          </label>
        </div>
      ) : null}
    </div>
  );
}
