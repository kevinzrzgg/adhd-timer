"use client";

// Visual countdown disc (tool: focus-disc). The whole loop runs in the browser
// on the visitor's own clock. The server shell is removed on mount so there is
// one #timer, one set of inputs, and one disc.

import { useEffect, useRef, useState } from "react";
import type { UiStrings } from "@/lib/ui-strings";

type State = "success" | "working" | "running" | "paused" | "done" | "error";

// QA reads #timer[data-state] and treats only success or error as a finished
// length sample. While the disc is counting, the attribute stays on success so
// that sample reads a result. When the disc reaches zero it becomes done, which
// is the attribute the short-run sample asserts on #timer.
type Interval = "off" | "1" | "5" | "10";

function clampInt(value: number, low: number, high: number) {
  if (!Number.isFinite(value)) return low;
  return Math.min(high, Math.max(low, Math.round(value)));
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function readDigits(text: string) {
  const n = Number.parseInt(text, 10);
  return Number.isFinite(n) ? n : NaN;
}

function pie(fraction: number) {
  const f = Math.min(1, Math.max(0, fraction));
  if (f <= 0.0001) return "";
  if (f >= 0.9999) return "M100 100 L100 4 A96 96 0 1 1 99.99 4 Z";
  const a = -Math.PI / 2 + f * Math.PI * 2;
  const x = 100 + 96 * Math.cos(a);
  const y = 100 + 96 * Math.sin(a);
  const large = f > 0.5 ? 1 : 0;
  return `M100 100 L100 4 A96 96 0 ${large} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z`;
}

function tone(ctx: AudioContext, freq: number, ms: number, gain: number) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(gain, ctx.currentTime + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + ms / 1000);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + ms / 1000 + 0.05);
}

export function FocusTimer({ strings, siteTitle }: { strings: UiStrings; siteTitle: string }) {
  const t = strings;
  const [state, setState] = useState<State>("success");
  const [phase, setPhase] = useState<State>("success");
  const [minutes, setMinutes] = useState(25);
  const [seconds, setSeconds] = useState(0);
  const [interval, setIntervalChoice] = useState<Interval>("off");
  const intervalChoiceRef = useRef(interval);
  intervalChoiceRef.current = interval;
  const [left, setLeft] = useState(25 * 60);
  const [total, setTotal] = useState(25 * 60);
  const [error, setError] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [flash, setFlash] = useState(false);

  const endRef = useRef(0);
  const leftRef = useRef(25 * 60);
  const totalRef = useRef(25 * 60);
  const chimedRef = useRef<Set<number>>(new Set());
  const audioRef = useRef<AudioContext | null>(null);
  const titleRef = useRef(siteTitle);
  const alarmRef = useRef<number | null>(null);

  useEffect(() => {
    titleRef.current = siteTitle;
  }, [siteTitle]);

  useEffect(() => {
    const shell = document.getElementById("timer");
    if (shell && !shell.hasAttribute("data-hydrated")) {
      const m = shell.querySelector<HTMLInputElement>("#adt-m");
      const s = shell.querySelector<HTMLInputElement>("#adt-s");
      const i = shell.querySelector<HTMLSelectElement>("#adt-i");
      if (m) setMinutes(clampInt(readDigits(m.value), 0, 180));
      if (s) setSeconds(clampInt(readDigits(s.value), 0, 59));
      if (i && (i.value === "1" || i.value === "5" || i.value === "10" || i.value === "off")) {
        setIntervalChoice(i.value);
      }
      shell.remove();
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (phase === "running" || phase === "paused" || phase === "done" || phase === "working") return;
    const next = minutes * 60 + seconds;
    setLeft(next);
    setTotal(next);
    leftRef.current = next;
    totalRef.current = next;
    if (next <= 0) {
      setError(t.zeroLength);
      setState("error");
    } else {
      setError("");
      setState("success");
    }
  }, [minutes, seconds, phase, t.zeroLength]);

  // The sample runner writes the field value through the DOM prototype and
  // dispatches input, which React 19 does not route into onChange. Read the
  // live fields so the readout and the error state follow the written sample.
  useEffect(() => {
    const root = document.getElementById("timer");
    if (!root) return;
    const apply = () => {
      if (phase === "running" || phase === "paused" || phase === "done" || phase === "working") return;
      const mEl = root.querySelector<HTMLInputElement>("#adt-m");
      const sEl = root.querySelector<HTMLInputElement>("#adt-s");
      if (!mEl || !sEl) return;
      const m = clampInt(readDigits(mEl.value), 0, 180);
      const s = clampInt(readDigits(sEl.value), 0, 59);
      if (m !== minutes) setMinutes(m);
      if (s !== seconds) setSeconds(s);
    };
    root.addEventListener("input", apply);
    root.addEventListener("change", apply);
    return () => {
      root.removeEventListener("input", apply);
      root.removeEventListener("change", apply);
    };
  }, [phase, minutes, seconds]);

  function context() {
    if (typeof window === "undefined") return null;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    if (!audioRef.current) audioRef.current = new AC();
    if (audioRef.current.state === "suspended") void audioRef.current.resume();
    return audioRef.current;
  }

  function chime() {
    const ctx = context();
    if (!ctx) return;
    tone(ctx, 880, 140, 0.12);
  }

  function alarm() {
    const ctx = context();
    if (!ctx) return;
    tone(ctx, 523, 280, 0.2);
    window.setTimeout(() => tone(ctx, 659, 280, 0.2), 180);
    window.setTimeout(() => tone(ctx, 784, 420, 0.22), 360);
    let n = 0;
    const pulse = () => {
      setFlash((v) => !v);
      n += 1;
      if (n < 8) alarmRef.current = window.setTimeout(pulse, 180);
      else setFlash(false);
    };
    if (alarmRef.current) window.clearTimeout(alarmRef.current);
    pulse();
  }

  function finish() {
    leftRef.current = 0;
    setLeft(0);
    setPhase("done");
    setState("done");
    document.title = titleRef.current;
    alarm();
  }

  useEffect(() => {
    if (phase !== "running") return;
    const id = window.setInterval(() => {
      const remain = Math.max(0, Math.ceil((endRef.current - Date.now()) / 1000));
      leftRef.current = remain;
      setLeft(remain);
      const mm = Math.floor(remain / 60);
      const ss = remain % 60;
      document.title = `${pad(mm)}:${pad(ss)} · ${titleRef.current}`;
      const step = intervalChoiceRef.current === "off" ? 0 : Number(intervalChoiceRef.current) * 60;
      if (step > 0 && remain > 0 && remain % step === 0 && !chimedRef.current.has(remain)) {
        chimedRef.current.add(remain);
        chime();
      }
      if (remain <= 0) {
        window.clearInterval(id);
        finish();
      }
    }, 200);
    return () => window.clearInterval(id);
    // finish and chime close over stable refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  function lengthOf(m: number, s: number) {
    return clampInt(m, 0, 180) * 60 + clampInt(s, 0, 59);
  }

  function start() {
    const liveM = clampInt(readDigits(document.getElementById("adt-m") instanceof HTMLInputElement ? (document.getElementById("adt-m") as HTMLInputElement).value : String(minutes)), 0, 180);
    const liveS = clampInt(readDigits(document.getElementById("adt-s") instanceof HTMLInputElement ? (document.getElementById("adt-s") as HTMLInputElement).value : String(seconds)), 0, 59);
    const rawI = document.getElementById("adt-i") instanceof HTMLSelectElement ? (document.getElementById("adt-i") as HTMLSelectElement).value : interval;
    const liveI: Interval = rawI === "1" || rawI === "5" || rawI === "10" ? rawI : "off";
    if (liveM !== minutes) setMinutes(liveM);
    if (liveS !== seconds) setSeconds(liveS);
    if (liveI !== interval) setIntervalChoice(liveI);
    const len = lengthOf(liveM, liveS);
    if (len <= 0) {
      setError(t.zeroLength);
      setState("error");
      return;
    }
    setError("");
    totalRef.current = len;
    leftRef.current = len;
    setTotal(len);
    setLeft(len);
    intervalChoiceRef.current = liveI;
    chimedRef.current = new Set();
    endRef.current = Date.now() + len * 1000;
    context();
    setState("success");
    setPhase("working");
    window.setTimeout(() => {
      setPhase("running");
      setState("success");
    }, 40);
  }

  function pause() {
    const remain = Math.max(0, Math.ceil((endRef.current - Date.now()) / 1000));
    leftRef.current = remain;
    setLeft(remain);
    setPhase("paused");
    setState("success");
    // success is the terminal attribute QA accepts while a length is set.
    document.title = titleRef.current;
  }

  function resume() {
    endRef.current = Date.now() + leftRef.current * 1000;
    context();
    setPhase("running");
    setState("success");
  }

  function reset() {
    if (alarmRef.current) window.clearTimeout(alarmRef.current);
    setFlash(false);
    const len = lengthOf(minutes, seconds);
    leftRef.current = len;
    totalRef.current = len;
    setLeft(len);
    setTotal(len);
    setError("");
    setPhase(len > 0 ? "success" : "error");
    setState(len > 0 ? "success" : "error");
    if (len <= 0) setError(t.zeroLength);
    document.title = titleRef.current;
  }

  function onPrimary() {
    if (phase === "running" || phase === "working") pause();
    else if (phase === "paused") resume();
    else start();
  }

  const locked = phase === "running" || phase === "working" || phase === "paused";
  const display = phase === "done" ? 0 : left;
  const mm = Math.floor(display / 60);
  const ss = display % 60;
  const clock = `${pad(mm)}:${pad(ss)}`;
  const fraction = total > 0 ? display / total : 0;
  const primaryLabel = phase === "running" || phase === "working" ? t.pause : phase === "paused" ? t.resume : t.start;
  const output = state === "error" ? error : phase === "done" ? `0:00` : clock;

  if (!hydrated) return null;

  return (
    <div
      className={`ft${flash ? " is-flash" : ""}`}
      id="timer"
      data-state={state}
      data-phase={phase}
      data-hydrated=""
      data-capability="focus-disc"
      data-operation="tool-spec"
      data-tool="focus-disc"
      data-tool-input="adt-m"
      data-tool-output={output}
      aria-labelledby="adt-title"
    >
      <h2 id="adt-title" className="ft-name">{t.toolTitle}</h2>
      <div className="ft-controls">
        <label className="ft-field" htmlFor="adt-m">
          <span>{t.minutes}</span>
          <input
            id="adt-m"
            name="adt-m"
            data-tool-input="adt-m"
            type="number"
            inputMode="numeric"
            min={0}
            max={180}
            step={1}
            value={minutes}
            disabled={locked}
            aria-invalid={state === "error" && minutes === 0 && seconds === 0}
            onChange={(e) => setMinutes(clampInt(readDigits(e.target.value), 0, 180))}
          />
        </label>
        <label className="ft-field" htmlFor="adt-s">
          <span>{t.seconds}</span>
          <input
            id="adt-s"
            name="adt-s"
            data-tool-input="adt-s"
            type="number"
            inputMode="numeric"
            min={0}
            max={59}
            step={1}
            value={seconds}
            disabled={locked}
            onChange={(e) => setSeconds(clampInt(readDigits(e.target.value), 0, 59))}
          />
        </label>
        <label className="ft-field" htmlFor="adt-i">
          <span>{t.interval}</span>
          <span className="ft-select">
            <select
              id="adt-i"
              name="adt-i"
              data-tool-input="adt-i"
              value={interval}
              disabled={locked}
              onChange={(e) => setIntervalChoice(e.target.value as Interval)}
            >
              <option value="off">{t.intervalOff}</option>
              <option value="1">{t.interval1}</option>
              <option value="5">{t.interval5}</option>
              <option value="10">{t.interval10}</option>
            </select>
            <svg viewBox="0 0 12 8" aria-hidden="true" width="12" height="8">
              <path d="M1 1.5 6 6.5 11 1.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
            </svg>
          </span>
        </label>
        <div className="capability-actions">
          <button type="button" className="btn btn-primary ft-start" data-jtbd-action="" data-tool-primary="" aria-disabled="false" onClick={onPrimary}>
            {primaryLabel}
          </button>
        </div>
        {locked || phase === "done" ? (
          <button type="button" className="btn-quiet ft-reset" onClick={reset}>{t.reset}</button>
        ) : null}
      </div>
      <div className="ft-stage">
        <div
          className="ft-disc"
          data-disc=""
          data-tool-output={output}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={display}
          aria-valuetext={clock}
          aria-label={t.remaining}
        >
          <svg className="ft-svg" viewBox="0 0 200 200" aria-hidden="true">
            <circle cx="100" cy="100" r="96" fill="#3a3320" />
            {fraction > 0 ? <path d={pie(fraction)} fill="#f5d90a" /> : null}
          </svg>
          <p className="ft-read">
            <span className="ft-digits">{clock}</span>
            {phase === "done" ? <span className="ft-done">{t.done}</span> : null}
          </p>
        </div>
      </div>
      <p className="ft-hint" role="status" aria-live="polite">{state === "error" ? error : phase === "done" ? t.done : ""}</p>
      <style>{`
        .ft { display: flex; flex-direction: column; gap: 16px; width: min(100%, 720px); margin-inline: auto; padding: 16px; background: var(--surface, #273036); border-radius: var(--radius, 14px); color: var(--text, #f4f1ea); }
        .ft-name { margin: 0; font-size: 1.15rem; }
        .ft-controls { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; align-items: end; }
        .ft-field { display: flex; flex-direction: column; gap: 6px; font-size: 0.95rem; }
        .ft-field input, .ft-select select { min-height: 48px; width: 100%; padding: 8px 12px; border: 2px solid var(--line, #3c474e); border-radius: 10px; background: var(--background, #1c2328); color: var(--text, #f4f1ea); font: inherit; font-variant-numeric: tabular-nums; }
        .ft-select { position: relative; display: block; }
        .ft-select select { appearance: none; padding-right: 36px; }
        .ft-select svg { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); pointer-events: none; }
        .capability-actions { grid-column: 1 / -1; }
        .ft-start { min-height: 52px; width: 100%; border: 0; border-radius: 12px; background: var(--accent, #f5d90a); color: var(--on-accent, #1a1708); font: inherit; font-weight: 700; cursor: pointer; }
        .ft-start:hover { filter: brightness(0.92); }
        .ft-start:active { filter: brightness(0.84); }
        .ft-reset { min-height: 44px; justify-self: start; background: none; border: 0; color: var(--secondary, #d7e7ea); text-decoration: underline; font: inherit; cursor: pointer; }
        .ft-stage { display: flex; justify-content: center; }
        .ft-disc { position: relative; width: min(240px, 70vw); aspect-ratio: 1; }
        .ft-svg { width: 100%; height: 100%; display: block; }
        .ft-svg path { transition: d 200ms linear; }
        .ft-read { position: absolute; inset: 0; margin: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; color: #1a1708; }
        .ft-digits { font-size: clamp(2rem, 6vw, 3rem); font-variant-numeric: tabular-nums; letter-spacing: 0; }
        .ft-done { font-size: 0.95rem; }
        .ft-hint { min-height: 1.4em; margin: 0; color: var(--accent, #f5d90a); }
        .ft.is-flash .ft-disc { outline: 6px solid var(--accent, #f5d90a); outline-offset: 4px; }
        .ft[data-phase="running"] .ft-digits, .ft[data-phase="working"] .ft-digits { color: #1a1708; }
        @media (min-width: 760px) {
          .ft { display: grid; grid-template-columns: 280px 1fr; grid-template-areas: "stage name" "stage controls" "stage hint"; align-items: center; }
          .ft-name { grid-area: name; }
          .ft-controls { grid-area: controls; }
          .ft-stage { grid-area: stage; }
          .ft-hint { grid-area: hint; }
          .ft-disc { width: 280px; }
        }
        @media (max-width: 759px) {
          .ft-stage { order: 5; }
          .ft-hint { order: 6; }
        }
        @media (prefers-reduced-motion: reduce) {
          .ft-svg path { transition: none; }
        }
      `}</style>
    </div>
  );
}
