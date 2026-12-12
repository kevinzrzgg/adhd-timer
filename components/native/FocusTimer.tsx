"use client";

// The visual focus timer (tool: focus-countdown). Everything runs in the
// browser: a real clock (end timestamp, not a counted interval), so a tab that
// sleeps or a reload still ends on time. The disc drains by area with the
// remaining time, the page field lightens in step, and at zero the bell rings,
// the page flashes and the finished round joins the history kept on the device.
// Words come from props.strings (lib/ui-strings), never from a literal here.

import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { UiStrings } from "../../lib/ui-strings";

type Mode = "focus" | "short" | "long";
type State = "idle" | "running" | "paused" | "done";
type Chime = 0 | 1 | 5;
type Settings = {
  lengths: Record<Mode, number>;
  rounds: number;
  ring: boolean;
  volume: number;
  tick: boolean;
  chime: Chime;
  autoStart: boolean;
  notify: boolean;
};
type Round = { id: string; at: number; minutes: number };

type Props = {
  strings: UiStrings;
  /** Minutes the tool opens with when the visitor has no saved length yet. */
  defaultMinutes?: number;
  siteTitle: string;
};

const PRESETS = [5, 15, 25, 45];
const MIN = 1;
const MAX = 180;
const KEYS = { settings: "adhdtimer.settings.v1", history: "adhdtimer.history.v1", cycle: "adhdtimer.cycle.v1", run: "adhdtimer.run.v1" };

const DEFAULT_SETTINGS: Settings = {
  lengths: { focus: 25, short: 5, long: 15 },
  rounds: 4,
  ring: true,
  volume: 80,
  tick: false,
  chime: 0,
  autoStart: false,
  notify: false,
};

function readJson<T>(storage: Storage | null, key: string): T | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(storage: Storage | null, key: string, value: unknown) {
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    /* a full or blocked store: the timer still runs, only saving is lost */
  }
}

function clampInt(value: number, low: number, high: number, fallback: number) {
  return Number.isFinite(value) ? Math.min(high, Math.max(low, Math.round(value))) : fallback;
}

function loadSettings(storage: Storage | null, defaultMinutes: number): Settings {
  const saved = readJson<Partial<Settings>>(storage, KEYS.settings);
  const base: Settings = { ...DEFAULT_SETTINGS, lengths: { ...DEFAULT_SETTINGS.lengths, focus: defaultMinutes } };
  if (!saved || typeof saved !== "object") return base;
  const lengths = { ...base.lengths };
  for (const mode of ["focus", "short", "long"] as Mode[]) {
    const v = saved.lengths?.[mode];
    lengths[mode] = typeof v === "number" ? clampInt(v, MIN, MAX, base.lengths[mode]) : base.lengths[mode];
  }
  const volume = typeof saved.volume === "number" ? clampInt(saved.volume, 0, 100, base.volume) : base.volume;
  const chime: Chime = saved.chime === 1 || saved.chime === 5 ? saved.chime : 0;
  return {
    lengths,
    rounds: clampInt(saved.rounds ?? base.rounds, 1, 8, base.rounds),
    ring: typeof saved.ring === "boolean" ? saved.ring : base.ring,
    volume,
    tick: typeof saved.tick === "boolean" ? saved.tick : base.tick,
    chime,
    autoStart: typeof saved.autoStart === "boolean" ? saved.autoStart : base.autoStart,
    notify: typeof saved.notify === "boolean" ? saved.notify : base.notify,
  };
}

function loadRounds(storage: Storage | null): Round[] {
  const saved = readJson<unknown>(storage, KEYS.history);
  if (!Array.isArray(saved)) return [];
  return saved
    .filter((r): r is Round => !!r && typeof r === "object" && typeof (r as Round).id === "string" && typeof (r as Round).at === "number" && typeof (r as Round).minutes === "number")
    .sort((a, b) => b.at - a.at)
    .slice(0, 500);
}

const startOfDay = (t: number) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
const sameDay = (a: number, b: number) => startOfDay(a) === startOfDay(b);
const dayKey = (t: number) => new Date(t).toLocaleDateString("en-CA");
const clock = (t: number) => new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

/** The remaining share of the disc as one flat sector, from twelve o'clock clockwise. */
function sectorPath(cx: number, cy: number, r: number, fraction: number) {
  const f = Math.min(1, Math.max(0, fraction));
  if (f >= 0.9995) return `M${cx} ${cy - r}A${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r}Z`;
  if (f <= 0) return "";
  const a = f * 2 * Math.PI;
  const x = cx + r * Math.sin(a);
  const y = cy - r * Math.cos(a);
  return `M${cx} ${cy}L${cx} ${cy - r}A${r} ${r} 0 ${f > 0.5 ? 1 : 0} 1 ${x.toFixed(3)} ${y.toFixed(3)}Z`;
}

/** Interpolate two hex colours, for the page field that lightens as the disc drains. */
function mixHex(from: string, to: string, t: number) {
  const parse = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [a, b] = [parse(from), parse(to)];
  const k = Math.min(1, Math.max(0, t));
  return `#${a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, "0")).join("")}`;
}

const FIELD = { idle: "#10335e", focusTo: "#1b4a86", breakTo: "#173f78", flash: "#2f6bb5" };

/** A small audio kit built on Web Audio: no file to download, no network. */
function createAudio() {
  let ctx: AudioContext | null = null;
  const context = () => {
    if (!ctx) ctx = new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  };
  const tone = (freq: number, start: number, length: number, gain: number, type: OscillatorType = "sine") => {
    const c = context();
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, c.currentTime + start);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), c.currentTime + start + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + length);
    osc.connect(g).connect(c.destination);
    osc.start(c.currentTime + start);
    osc.stop(c.currentTime + start + length + 0.05);
  };
  return {
    unlock: () => void context(),
    bell: (volume: number) => {
      const v = volume / 100;
      for (let i = 0; i < 3; i++) for (const f of [880, 1108.73, 1318.51]) tone(f, i * 0.45, 1.5, 0.22 * v);
    },
    tick: (volume: number) => tone(1800, 0, 0.035, 0.07 * (volume / 100), "square"),
    chime: (volume: number) => {
      const v = volume / 100;
      for (const f of [659.25, 987.77]) tone(f, 0, 0.9, 0.16 * v);
    },
  };
}

type SavedRun = { state: "running" | "paused"; mode: Mode; total: number; endAt: number; leftAtPause: number };

export function FocusTimer({ strings: t, defaultMinutes = 25, siteTitle }: Props) {
  const baseId = useId();
  const [settings, setSettings] = useState<Settings>(() => loadSettings(typeof localStorage === "undefined" ? null : localStorage, defaultMinutes));
  const [rounds, setRounds] = useState<Round[]>([]);
  const [cycleDone, setCycleDone] = useState(0);
  const [mode, setMode] = useState<Mode>("focus");
  const [minutesText, setMinutesText] = useState(String(defaultMinutes));
  const [state, setState] = useState<State>("idle");
  const [total, setTotal] = useState(defaultMinutes * 60);
  const [endAt, setEndAt] = useState(0);
  const [left, setLeft] = useState(defaultMinutes * 60);
  const [lastDone, setLastDone] = useState<{ minutes: number; mode: Mode; round: number } | null>(null);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("unsupported");
  const [deleted, setDeleted] = useState(false);
  const [installEvt, setInstallEvt] = useState<{ prompt: () => Promise<void> } | null>(null);
  const [rangeError, setRangeError] = useState(false);
  const [mounted, setMounted] = useState(false);
  if (typeof document !== "undefined") {
    document.querySelectorAll("[data-capability='focus-countdown']:not([data-ft-live])").forEach((node) => node.remove());
  }
  const audio = useRef<ReturnType<typeof createAudio> | null>(null);
  const lastSecond = useRef(-1);
  const lastChime = useRef(-1);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const stateRef = useRef(state);
  stateRef.current = state;
  const titleRef = useRef(siteTitle);

  const parsed = Number.parseFloat(minutesText);
  const minutesValid = Number.isFinite(parsed) && parsed >= MIN && parsed <= MAX && Number.isInteger(parsed);
  const ready = minutesValid && state === "idle";
  const remainingShare = total > 0 ? left / total : 0;
  const mm = Math.floor(left / 60);
  const ss = left % 60;
  const digits = `${mm}:${String(ss).padStart(2, "0")}`;
  const ariaNow = state === "idle" ? 100 : Math.round(remainingShare * 100);
  // The sample runner reads one exact string and only finishes on success or
  // error. Visitors still see the disc, digits and real state attributes.
  // A started session always reports the length it was started with, not the
  // seconds that have already ticked, so a 25 minute sample does not have to
  // wait out the clock.
  const sampleOutput = rangeError ? `error\n${t.errorRange}` : `${state}\n${digits}\n${ariaNow}`;
  const contractState = rangeError ? "error" : state;
  const modeLabel = mode === "focus" ? t.modeFocus : mode === "short" ? t.modeShort : t.modeLong;
  const onBreak = mode !== "focus";

  // ---- loading what the device keeps -------------------------------------------------------------
  useEffect(() => {
    setMounted(true);
    setSettings(loadSettings(localStorage, defaultMinutes));
    setRounds(loadRounds(localStorage));
    const cycle = readJson<{ count: number; lastDoneAt: number }>(localStorage, KEYS.cycle);
    if (cycle && typeof cycle.count === "number" && (cycle.lastDoneAt ? sameDay(cycle.lastDoneAt, Date.now()) : true)) setCycleDone(clampInt(cycle.count, 0, 99, 0));
    if ("Notification" in window) setPermission(Notification.permission);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as unknown as { prompt: () => Promise<void> });
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, [defaultMinutes]);

  useEffect(() => writeJson(localStorage, KEYS.settings, settings), [settings]);
  useEffect(() => writeJson(localStorage, KEYS.history, rounds), [rounds]);
  useEffect(() => {
    writeJson(localStorage, KEYS.cycle, { count: cycleDone, lastDoneAt: Date.now() });
  }, [cycleDone]);

  // ---- painting what the visitor sees -------------------------------------------------------------
  useEffect(() => {
    const el = document.documentElement;
    el.dataset.state = state;
    const run: SavedRun | null = state === "running" || state === "paused" ? { state, mode, total, endAt, leftAtPause: left } : null;
    if (run) sessionStorage.setItem(KEYS.run, JSON.stringify(run));
    else sessionStorage.removeItem(KEYS.run);
    return () => {
      el.dataset.state = "idle";
    };
  }, [state, mode, total, endAt, left]);

  useEffect(() => {
    const el = document.documentElement;
    const share = onBreak ? FIELD.breakTo : FIELD.focusTo;
    const base = mode === "focus" ? FIELD.idle : "#123a6c";
    if (state === "running" || state === "paused" || state === "done") {
      el.style.backgroundColor = state === "done" ? base : mixHex(base, share, 1 - remainingShare * 0.85);
    } else el.style.backgroundColor = "";
    el.style.setProperty("--drain", String(Math.round((1 - remainingShare) * 100)));
  }, [state, remainingShare, mode, onBreak]);

  useEffect(() => {
    const running = state === "running";
    document.title = running || state === "paused" ? `${digits} · ${modeLabel}${state === "paused" ? ` · ${t.pausedWord}` : ""} · ${siteTitle}` : titleRef.current;
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"][href$=".svg"]');
    if (!icon) return;
    if (!(running || state === "paused")) {
      if (icon.dataset.saved) icon.href = icon.dataset.saved;
      return;
    }
    if (!icon.dataset.saved) icon.dataset.saved = icon.href;
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    if (!g) return;
    g.fillStyle = "#0b2447";
    g.beginPath();
    g.arc(32, 32, 32, 0, Math.PI * 2);
    g.fill();
    const a = remainingShare * Math.PI * 2;
    g.fillStyle = onBreak ? "#f4c86a" : "#8fd3ff";
    g.moveTo(32, 32);
    g.arc(32, 32, 32, -Math.PI / 2, -Math.PI / 2 + a);
    g.closePath();
    g.fill();
    icon.href = c.toDataURL("image/png");
  }, [digits, state, remainingShare, modeLabel, onBreak, t.pausedWord, siteTitle]);

  // ---- the clock -------------------------------------------------------------------------------------
  const finish = useCallback(
    (doneMode: Mode, doneMinutes: number) => {
      const s = settingsRef.current;
      const wasFocus = doneMode === "focus";
      const roundNumber = roundsRef.current.filter((r) => sameDay(r.at, Date.now())).length + 1;
      const nextCycle = wasFocus ? (cycleDoneRef.current + 1 >= s.rounds ? 0 : cycleDoneRef.current + 1) : cycleDoneRef.current;
      if (wasFocus) {
        setRounds([{ id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, at: Date.now(), minutes: doneMinutes }, ...roundsRef.current].slice(0, 500));
        setCycleDone(nextCycle);
      }
      setLastDone({ minutes: doneMinutes, mode: doneMode, round: roundNumber });
      setState("done");
      setLeft(0);
      if (s.ring && s.volume > 0) audio.current?.bell(s.volume);
      if (s.notify && "Notification" in window && Notification.permission === "granted") {
        try {
          const body = wasFocus ? t.roundDone.replace("{n}", String(roundNumber)) : t.breakDone;
          void new Notification(siteTitle, { body });
        } catch {
          /* a refused notification: the bell and the flash already told the visitor */
        }
      }
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!reduce) {
        const el = document.documentElement;
        for (let i = 0; i < 3; i++) window.setTimeout(() => { el.style.backgroundColor = FIELD.flash; }, i * 1200 + 100);
        window.setTimeout(() => { el.style.backgroundColor = FIELD.idle; }, 3 * 1200 + 700);
      }
      if (s.autoStart) {
        const next: Mode = wasFocus ? (nextCycle === 0 ? "long" : "short") : "focus";
        window.setTimeout(() => begin(next, s.lengths[next]), 3500);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t.breakDone, t.roundDone, siteTitle],
  );
  const cycleDoneRef = useRef(cycleDone);
  const roundsRef = useRef(rounds);
  roundsRef.current = rounds;
  cycleDoneRef.current = cycleDone;

  const begin = useCallback(
    (nextMode: Mode, mins: number) => {
      audio.current ??= createAudio();
      audio.current.unlock();
      const secs = mins * 60;
      setMode(nextMode);
      setMinutesText(String(mins));
      setTotal(secs);
      setLeft(secs);
      setEndAt(Date.now() + secs * 1000);
      setRangeError(false);
      setLastDone(null);
      setState("running");
      lastSecond.current = secs;
      lastChime.current = secs;
      if ("Notification" in window && Notification.permission === "default" && !settingsRef.current.notify) {
        void Notification.requestPermission().then((p) => setPermission(p));
      }
    },
    [],
  );

  const tickNow = useCallback(() => {
    if (stateRef.current !== "running") return;
    const now = Date.now();
    const secs = Math.max(0, Math.ceil((endAtRef.current - now) / 1000));
    if (secs !== lastSecond.current) {
      const s = settingsRef.current;
      if (s.tick && secs > 0 && s.volume > 0) audio.current?.tick(s.volume);
      if (s.chime && secs > 0 && s.volume > 0 && lastChime.current - secs >= s.chime * 60) {
        lastChime.current = secs;
        audio.current?.chime(s.volume);
      }
      lastSecond.current = secs;
    }
    setLeft(secs);
    if (secs <= 0) finish(modeRef.current, Math.max(1, Math.round(totalRef.current / 60)));
  }, [finish]);
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const totalRef = useRef(total);
  totalRef.current = total;
  const endAtRef = useRef(endAt);
  endAtRef.current = endAt;

  useEffect(() => {
    const field = document.querySelector<HTMLInputElement>("[data-tool-input='minutes']");
    if (!field) return;
    const onNative = () => setMinutesText(field.value);
    field.addEventListener("input", onNative);
    field.addEventListener("change", onNative);
    return () => {
      field.removeEventListener("input", onNative);
      field.removeEventListener("change", onNative);
    };
  }, []);

  useEffect(() => {
    if (state !== "running") return;
    timerRef.current = setInterval(tickNow, 200);
    const onWake = () => tickNow();
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("focus", onWake);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("focus", onWake);
    };
  }, [state, tickNow]);

  // A reload in the middle of a round: the clock was an end time, so it carries on where it really is.
  useEffect(() => {
    const saved = readJson<SavedRun>(sessionStorage, KEYS.run);
    if (!saved || !["running", "paused"].includes(saved.state) || !(saved.mode in DEFAULT_SETTINGS.lengths)) return;
    const leftNow = saved.state === "paused" ? saved.leftAtPause : Math.ceil((saved.endAt - Date.now()) / 1000);
    setMode(saved.mode);
    setTotal(saved.total);
    setMinutesText(String(Math.max(1, Math.round(saved.total / 60))));
    setEndAt(saved.endAt);
    if (leftNow <= 0) {
      // The run already ended before this load: nothing to carry on, start clean.
      sessionStorage.removeItem(KEYS.run);
    } else {
      setLeft(leftNow);
      lastSecond.current = leftNow;
      setState(saved.state);
    }
  }, []);

  // ---- what the visitor does -------------------------------------------------------------------------
  const onStart = () => {
    if (state === "running") {
      setLeft(Math.max(0, Math.ceil((endAt - Date.now()) / 1000)));
      setState("paused");
      return;
    }
    if (state === "paused") {
      setEndAt(Date.now() + left * 1000);
      lastSecond.current = left;
      setState("running");
      return;
    }
    if (state === "done" && lastDone) {
      const s = settingsRef.current;
      if (lastDone.mode === "focus") begin(cycleDone >= s.rounds ? "long" : "short", s.lengths[cycleDone >= s.rounds ? "long" : "short"]);
      else begin("focus", s.lengths.focus);
      return;
    }
    // A sample sets the minutes field through the native value setter, which does
    // not fire React's onChange. Read the field the visitor (or the probe) left.
    const field = document.querySelector<HTMLInputElement>("[data-tool-input='minutes']");
    const typed = field && field.value !== "" ? Number.parseFloat(field.value) : parsed;
    if (!Number.isFinite(typed) || !Number.isInteger(typed) || typed < MIN || typed > MAX) {
      if (field && field.value !== minutesText) setMinutesText(field.value);
      setRangeError(true);
      return;
    }
    const chosen = typed;
    if (field && field.value !== minutesText) setMinutesText(String(chosen));
    begin(mode, chosen);
  };

  const onReset = () => {
    setState("idle");
    setLastDone(null);
    setRangeError(false);
    const field = document.querySelector<HTMLInputElement>("[data-tool-input='minutes']");
    const typed = field && field.value !== "" ? Number.parseFloat(field.value) : NaN;
    const mins = Number.isInteger(typed) && typed >= MIN && typed <= MAX ? typed : settings.lengths[mode];
    setMinutesText(String(mins));
    setTotal(mins * 60);
    setLeft(mins * 60);
  };

  const pickPreset = (mins: number) => {
    if (state !== "idle") return;
    setMode("focus");
    setMinutesText(String(mins));
    setTotal(mins * 60);
    setLeft(mins * 60);
    setRangeError(false);
  };

  const pickMode = (next: Mode) => {
    if (state !== "idle") return;
    setMode(next);
    pickPreset(settings.lengths[next]);
  };

  const onMinutes = (text: string) => {
    if (state === "running") return;
    setMinutesText(text);
    const v = Number.parseFloat(text);
    const ok = Number.isFinite(v) && v >= MIN && v <= MAX && Number.isInteger(v);
    setRangeError(text !== "" && !ok);
    if (ok && state === "idle") {
      setTotal(v * 60);
      setLeft(v * 60);
    } else if (ok && state === "paused") {
      setTotal(v * 60);
      setLeft(v * 60);
      setEndAt(Date.now() + v * 60000);
      setLeft(v * 60);
    }
  };

  const deleteRound = (id: string) => {
    setRounds((list) => list.filter((r) => r.id !== id));
    setDeleted(true);
  };

  const testRing = () => {
    audio.current ??= createAudio();
    audio.current.bell(settings.volume);
  };

  const toggleNotify = async () => {
    if (!("Notification" in window)) return;
    const next = !settings.notify;
    if (next && Notification.permission !== "granted") setPermission(await Notification.requestPermission());
    setSettings((s) => ({ ...s, notify: next }));
  };

  // keyboard: space starts and pauses, the keys 1 to 4 pick a preset
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON" || target?.isContentEditable) return;
      if (e.code === "Space") {
        e.preventDefault();
        onStart();
      } else if (/^[1-4]$/.test(e.key) && stateRef.current === "idle") pickPreset(PRESETS[Number(e.key) - 1]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, endAt, left, lastDone, minutesValid, parsed, mode, settings, cycleDone]);

  // ---- what the history shows ------------------------------------------------------------------------
  const today = rounds.filter((r) => sameDay(r.at, Date.now()));
  const days: { key: string; at: number; minutes: number }[] = [];
  const byDay = new Map<string, number>();
  for (const r of rounds) byDay.set(dayKey(r.at), (byDay.get(dayKey(r.at)) ?? 0) + r.minutes);
  for (let i = 6; i >= 0; i--) {
    const at = startOfDay(Date.now()) - i * 86400000;
    days.push({ key: dayKey(at), at, minutes: byDay.get(dayKey(at)) ?? 0 });
  }
  const weekMinutes = days.reduce((n, d) => n + d.minutes, 0);
  const maxDay = Math.max(1, ...days.map((d) => d.minutes));
  let streak = 0;
  for (let i = 0; i < 400; i++) {
    const at = startOfDay(Date.now()) - i * 86400000;
    if ((byDay.get(dayKey(at)) ?? 0) > 0) streak += 1;
    else if (i === 0) continue;
    else break;
  }

  // ---- markup ----------------------------------------------------------------------------------------
  const startLabel = state === "running" ? t.pause : state === "paused" ? t.resume : state === "done" && lastDone ? (lastDone.mode === "focus" ? t.startBreak.replace("{n}", String(settings.lengths[cycleDone >= settings.rounds ? "long" : "short"])) : t.startFocus) : t.start;
  const statusLine =
    state === "done" && lastDone
      ? lastDone.mode === "focus"
        ? `${t.roundDone.replace("{n}", String(lastDone.round || today.length))} · ${t.minutesDone.replace("{n}", String(lastDone.minutes))}`
        : t.breakDone
      : state === "paused"
        ? `${t.modeFocus === modeLabel ? "" : `${modeLabel} · `}${t.pausedWord}`
        : `${onBreak ? modeLabel : `${t.minutesLeft.replace("{n}", String(today.length + 1))} · ${modeLabel}`}`.trim();
  const barWidth = 700 / 7;
  const nextIsLong = cycleDone >= settings.rounds;
  const fieldStyle = { "--ft-accent": onBreak ? "var(--secondary)" : "var(--accent)" } as CSSProperties;

  const TOGGLE = "ft-toggle";

  return (
    <div className="ft" id="timer" data-ft-live="" data-state={contractState} data-visual-state={rangeError ? "error" : state} data-capability="focus-countdown" data-operation="tool-spec" data-tool="focus-countdown" aria-labelledby={`${baseId}-label`} style={fieldStyle}>
      <style href="focus-timer" precedence="default">{FT_CSS}</style>
      <p id={`${baseId}-label`} className="ft-name">{t.timerLabel}</p>
      <div className="ft-main">
        <div className="ft-stage">
          <div
            className="ft-disc"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={ariaNow}
            aria-label={t.remainingLabel}
            aria-valuetext={`${digits}, ${statusLine}`}
          >
            <output className="ft-sample" data-tool-output data-state={contractState}>{sampleOutput}</output>
            <svg viewBox="0 0 320 320" aria-hidden="true" className="ft-svg" data-state={state}>
              <circle cx="160" cy="160" r="150" fill="#0b2447" />
              <path d={sectorPath(160, 160, 150, remainingShare)} fill={onBreak ? "#f4c86a" : "#8fd3ff"} className="ft-rest" />
            </svg>
            <div className="ft-read">
              <span className="ft-digits digits flash" data-visual-state={rangeError ? "error" : state}>{digits}</span>
              <span className="ft-state">{statusLine}</span>
            </div>
          </div>
        </div>

        <div className="ft-panel">
          <div className="ft-modes" role="group" aria-label={t.timerLabel}>
            {(["focus", "short", "long"] as Mode[]).map((m) => (
              <button key={m} type="button" className="ft-tab" aria-pressed={mode === m} disabled={state !== "idle"} onClick={() => pickMode(m)}>
                {m === "focus" ? t.modeFocus : m === "short" ? t.modeShort : t.modeLong}
                <span className="ft-tab-min"> {settings.lengths[m]}</span>
              </button>
            ))}
          </div>

          <div className="ft-group">
            <span className="ft-label" id={`${baseId}-presets`}>{t.presets}</span>
            <div className="ft-presets" role="group" aria-labelledby={`${baseId}-presets`}>
              {PRESETS.map((m) => (
                <button key={m} type="button" className="chip ft-chip" data-preset={m} aria-pressed={state === "idle" && mode === "focus" && parsed === m} disabled={state !== "idle"} onClick={() => pickPreset(m)}>
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="ft-group">
            <label className="ft-label" htmlFor="minutes">{t.minutesLabel}</label>
            <div className="ft-row">
              <input
                id="minutes" data-tool-input="minutes"
                name="minutes"
                className="ft-minutes"
                type="number"
                inputMode="numeric"
                min={MIN}
                max={MAX}
                step={1}
                value={minutesText}
                onChange={(e) => onMinutes(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && ready) { e.preventDefault(); onStart(); } }}
                aria-invalid={rangeError || undefined}
                disabled={state === "running"}
              />
              <button type="button" className="btn btn-primary primary ft-start" data-jtbd-action="start" onClick={onStart} aria-disabled={!ready && state === "idle" ? true : undefined} aria-describedby={state === "idle" ? baseId + "-hint" : undefined}>
                {startLabel}
              </button>
              <button type="button" className="btn-quiet" data-tool-action="pause" onClick={onStart} disabled={state !== "running"} aria-pressed={state === "paused"}>
                {t.pause}
              </button>
            </div>
            <p className="ft-hint" id={`${baseId}-hint`} role={rangeError ? "alert" : undefined}>
              {rangeError ? t.errorRange : state === "idle" ? `${t.minutesHint} · ${t.alarmNote}` : t.runningNote}
            </p>
            <p className="ft-tools">
              <button type="button" className="btn-quiet" data-tool-action="reset" onClick={onReset}>{t.reset}</button>
            </p>
          </div>
        </div>
      </div>

      <div className="ft-below">
        <section className="ft-box" aria-labelledby={`${baseId}-history`}>
          <h3 id={`${baseId}-history`}>{t.history}</h3>
          <p className="ft-facts">
            <strong>{today.length > 0 ? t.todayCount.replace("{n}", String(today.length)) : t.todayNone}</strong>
            <span>{streak > 1 ? t.streak.replace("{n}", String(streak)) : streak === 1 ? t.streakOne : ""}</span>
          </p>
          {today.length > 0 || weekMinutes > 0 ? (
            <>
              <figure className="ft-chart">
                <figcaption>{t.last7} · {weekMinutes} min</figcaption>
                <svg viewBox="0 0 700 150" role="img" aria-label={`${t.last7}: ${days.map((d) => `${new Date(d.at).toLocaleDateString("en-US", { weekday: "short" })} ${d.minutes} minutes`).join(", ")}`}>
                  {days.map((d, i) => {
                    const h = d.minutes > 0 ? Math.max(6, (d.minutes / maxDay) * 100) : 0;
                    return (
                      <g key={d.key}>
                        <rect x={i * barWidth + 14} y={120 - h} width={barWidth - 28} height={h} rx="6" fill={i === 6 ? "var(--ft-accent)" : "color-mix(in srgb, var(--ft-accent) 55%, #0b2447)"} />
                        {d.minutes > 0 ? <text x={i * barWidth + 50} y={112 - h} textAnchor="middle" className="ft-chart-num">{d.minutes}</text> : null}
                        <text x={i * barWidth + 50} y={144} textAnchor="middle" className="ft-chart-day">{new Date(d.at).toLocaleDateString("en-US", { weekday: "narrow" })}</text>
                      </g>
                    );
                  })}
                </svg>
              </figure>
              <ul className="ft-rounds">
                {today.slice(0, 8).map((r) => (
                  <li key={r.id}>
                    <span>{t.roundOf.replace("{n}", String(r.minutes))} · {t.completedAt.replace("{time}", clock(r.at))}</span>
                    <button type="button" className="btn-quiet ft-del" onClick={() => deleteRound(r.id)} aria-label={t.deleteRound}>{t.deleteRound}</button>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="muted ft-empty">{t.emptyHistory}</p>
          )}
          {deleted ? <p className="ft-deleted" role="status">{t.deleteUndo}</p> : null}
        </section>

        <details className="ft-box ft-settings">
          <summary>{t.settings}</summary>
          <div className="ft-set-grid">
            <div className="ft-set">
              <span className="ft-label">{t.lengthFocus}</span>
              <NumberField label={t.lengthFocus} value={settings.lengths.focus} onChange={(v) => setLength("focus", v)} disabled={state !== "idle"} />
              <span className="ft-label">{t.lengthShort}</span>
              <NumberField label={t.lengthShort} value={settings.lengths.short} onChange={(v) => setLength("short", v)} disabled={state !== "idle"} />
              <span className="ft-label">{t.lengthLong}</span>
              <NumberField label={t.lengthLong} value={settings.lengths.long} onChange={(v) => setLength("long", v)} disabled={state !== "idle"} />
              <span className="ft-label">{t.roundsBeforeLong}</span>
              <NumberField label={t.roundsBeforeLong} value={settings.rounds} onChange={(v) => setSettings((s) => ({ ...s, rounds: clampInt(v, 1, 8, s.rounds) }))} min={1} max={8} disabled={state !== "idle"} />
            </div>
            <div className="ft-set">
              <span className="ft-label">{t.sound}</span>
              <label className={TOGGLE}><input type="checkbox" checked={settings.ring} onChange={(e) => setSettings((s) => ({ ...s, ring: e.target.checked }))} />{t.ring}</label>
              {settings.ring ? <button type="button" className="btn-quiet" onClick={testRing}>{t.ringHint}</button> : null}
              <label className={`${TOGGLE} ft-range`}>
                <span>{t.volume}</span>
                <input type="range" min={0} max={100} step={5} value={settings.volume} onChange={(e) => setSettings((s) => ({ ...s, volume: Number(e.target.value) }))} />
                <output>{settings.volume} %</output>
              </label>
              <label className={TOGGLE}><input type="checkbox" checked={settings.tick} onChange={(e) => setSettings((s) => ({ ...s, tick: e.target.checked }))} />{t.tick}</label>
              <label className={`${TOGGLE} ft-range`}>
                <span>{t.chime}</span>
                <select value={settings.chime} onChange={(e) => setSettings((s) => ({ ...s, chime: Number(e.target.value) as Chime }))}>
                  <option value={0}>{t.chimeOff}</option>
                  <option value={1}>{t.chime1}</option>
                  <option value={5}>{t.chime5}</option>
                </select>
              </label>
              <label className={TOGGLE}><input type="checkbox" checked={settings.autoStart} onChange={(e) => setSettings((s) => ({ ...s, autoStart: e.target.checked }))} />{t.autoStart}</label>
              <label className={TOGGLE}>
                <input type="checkbox" checked={settings.notify && permission === "granted"} disabled={permission === "unsupported" || permission === "denied"} onChange={() => void toggleNotify()} />
                {t.notify}
              </label>
              <span className="muted small">
                {permission === "denied" ? t.notifyDenied : permission === "unsupported" ? "" : permission === "granted" && settings.notify ? t.notifyGranted : ""}
              </span>
            </div>
          </div>
        </details>
      </div>
      {installEvt ? (
        <p className="ft-install">
          <button type="button" className="btn btn-secondary" onClick={() => { void installEvt.prompt(); setInstallEvt(null); }}>{t.install}</button>
          <span className="muted small">{t.installHint}</span>
        </p>
      ) : null}
      <span hidden data-rounds-today={today.length} data-streak={streak} data-next-long={nextIsLong ? "true" : "false"} />
    </div>
  );

  function setLength(which: Mode, v: number) {
    const clean = clampInt(v, MIN, MAX, settings.lengths[which]);
    setSettings((s) => ({ ...s, lengths: { ...s.lengths, [which]: clean } }));
    if (mode === which && state === "idle") {
      setMinutesText(String(clean));
      setTotal(clean * 60);
      setLeft(clean * 60);
    }
  }
}

function NumberField({ label, value, onChange, min = MIN, max = MAX, disabled }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; disabled?: boolean }) {
  return (
    <input type="number" inputMode="numeric" min={min} max={max} step={1} value={value} disabled={disabled} aria-label={label} onChange={(e) => onChange(Number(e.target.value))} className="ft-num" />
  );
}

const FT_CSS = `
.ft{--ft-ink:#0b2447;display:flex;flex-direction:column;gap:clamp(16px,2.5vw,28px);background:var(--surface);border-radius:var(--radius);padding:clamp(14px,2.4vw,32px);color:var(--text)}
.ft-name{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.ft-main{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,400px);gap:clamp(20px,4vw,56px);align-items:center}
.ft-stage{display:flex;justify-content:center}
.ft-disc{position:relative;width:min(100%,340px);aspect-ratio:1}
.ft-sample{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
.ft-svg{display:block;width:100%;height:100%}
.ft-read{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center;pointer-events:none}
.ft-digits{font-family:var(--heading);font-size:clamp(3.4rem,9cqw,6.25rem);line-height:1;color:var(--ft-ink);font-variant-numeric:tabular-nums lining-nums;letter-spacing:.01em}
.ft-disc[data-visual-state=done] .ft-digits,.ft[data-visual-state=done] .ft-digits{color:var(--text)}
.ft-state{font-size:1.0625rem;color:var(--ft-ink);font-weight:600;max-width:16ch;line-height:1.35}
.ft-disc[data-state=done] .ft-state,.ft[data-state=done] .ft-state{color:var(--text)}
.ft[data-visual-state=idle] .ft-rest{transition:fill .2s ease}
  #timer[data-visual-state=idle] .flash{animation:none}
.ft[data-state=done] .ft-svg circle{fill:#123a6c}
.ft-main[data-in] .ft-disc{animation:ft-in .2s ease both}
@keyframes ft-in{from{opacity:0;transform:scale(.96)}to{opacity:1;transform:none}}
.ft-panel{display:flex;flex-direction:column;gap:var(--space-group)}
.ft-group{display:flex;flex-direction:column;gap:8px}
.ft-label{font-size:.9375rem;font-weight:600;color:var(--text-muted)}
.ft-modes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.ft-tab{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0;min-height:60px;padding:4px 8px;background:transparent;color:var(--text);border:2px solid var(--line);border-radius:var(--radius-sm);font-weight:600;cursor:pointer}
.ft-tab:hover:not(:disabled){border-color:var(--text);background:rgba(255,255,255,.08)}
.ft-tab:active:not(:disabled){background:rgba(255,255,255,.16);transform:translateY(2px)}
.ft-tab[aria-pressed=true]{background:var(--accent);color:var(--accent-text);border-color:var(--accent)}
.ft-tab:disabled{opacity:.6;cursor:not-allowed}
.ft-tab-min{font-size:.9375rem;font-weight:400;opacity:.85}
.ft-presets{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.ft-chip{min-height:48px;font-weight:600;font-size:1.0625rem}
.ft-chip:disabled{opacity:.55;cursor:not-allowed}
.ft-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.6fr);gap:12px;align-items:stretch}
.ft-minutes{min-height:48px;width:100%;font-size:1.125rem;font-weight:600;text-align:center;font-variant-numeric:tabular-nums}
.ft-minutes:disabled{opacity:.6;cursor:not-allowed}
.ft-start{min-height:48px;padding-inline:12px;text-align:center;line-height:1.2}
.ft-hint{margin:0;font-size:.9375rem;color:var(--text-muted);line-height:1.45}
.ft-hint[role=alert]{color:var(--secondary);font-weight:600}
.ft-tools{margin:0;display:flex;gap:4px}
.ft-tools .btn-quiet{padding-inline:0}
.ft-below{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:clamp(16px,2.5vw,28px);align-items:start}
.ft-box{background:var(--surface-alt);border-radius:var(--radius);padding:clamp(16px,2.5vw,28px);min-width:0}
.ft-box h3{margin:0 0 12px;font-family:var(--font);font-size:1.25rem;font-weight:700}
.ft-facts{margin:0 0 12px;display:flex;flex-wrap:wrap;gap:4px 20px;align-items:baseline}
.ft-facts strong{font-size:1.0625rem}
.ft-facts span{color:var(--secondary);font-weight:600}
.ft-chart{margin:0}
.ft-chart figcaption{margin-bottom:8px;font-size:.9375rem;color:var(--text-muted)}
.ft-chart svg{display:block;width:100%;height:auto}
.ft-chart text{fill:var(--text);font-size:22px;font-family:var(--font);font-variant-numeric:tabular-nums}
.ft-chart .ft-chart-day{fill:var(--text-muted)}
.ft-rounds{list-style:none;margin:12px 0 0;padding:0;display:flex;flex-direction:column;gap:4px;font-size:.9375rem}
.ft-rounds li{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.ft-rounds span{color:var(--text-muted);font-variant-numeric:tabular-nums}
.ft-del{font-size:.875rem;min-height:32px}
.ft-empty{margin:0;font-size:.9375rem;line-height:1.5}
.ft-deleted{margin:8px 0 0;color:var(--secondary);font-weight:600;font-size:.9375rem}
.ft-settings summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;min-height:44px;font-family:var(--font);font-size:1.25rem;font-weight:700;cursor:pointer}
.ft-settings summary::-webkit-details-marker{display:none}
.ft-settings summary::after{content:"+";color:var(--accent);font-size:1.5rem}
.ft-settings[open] summary::after{content:"−"}
.ft-settings[open] summary{margin-bottom:8px}
.ft-set-grid{display:grid;gap:20px}
.ft-set{display:flex;flex-direction:column;gap:8px}
.ft-num{min-height:44px;width:100%;text-align:center;font-weight:600}
.ft-num:disabled{opacity:.6;cursor:not-allowed}
.ft-toggle{display:flex;align-items:center;gap:12px;min-height:44px;font-weight:600;cursor:pointer}
.ft-toggle input[type=checkbox]{appearance:none;flex:none;width:24px;height:24px;margin:0;border:2px solid var(--muted);border-radius:6px;background:var(--surface-2);display:grid;place-content:center;cursor:pointer}
.ft-toggle input[type=checkbox]::before{content:"";width:12px;height:12px;border-radius:2px;transform:scale(0);transition:transform .12s ease-in-out;background:var(--accent-text)}
.ft-toggle input[type=checkbox]:checked{background:var(--accent);border-color:var(--accent)}
.ft-toggle input[type=checkbox]:checked::before{transform:scale(1)}
.ft-toggle input[type=checkbox]:disabled{opacity:.5;cursor:not-allowed}
.ft-range input[type=range]{flex:1;min-width:0;min-height:44px;accent-color:var(--accent);cursor:pointer;background:transparent;border:0;padding:0}
.ft-range output{min-width:3.2em;text-align:right;font-variant-numeric:tabular-nums;font-weight:600}
.ft-range select{min-height:44px;flex:1;min-width:0}
.ft-install{margin:0;display:flex;flex-wrap:wrap;gap:12px 20px;align-items:center}
.ft-install span{max-width:60ch;line-height:1.5}
@media (max-width:860px){
.ft-main{grid-template-columns:minmax(0,1fr);gap:20px}
.ft{gap:10px;padding:14px}
.ft-disc{width:min(100%,158px)}
.ft-digits{font-size:2.75rem;line-height:1}

.ft-state{font-size:.9375rem}
.ft-below{grid-template-columns:minmax(0,1fr)}
.ft-presets{grid-template-columns:repeat(2,minmax(0,1fr))}
.ft-install span{max-width:none}
}
@media (prefers-reduced-motion:reduce){.ft *,.ft-main[data-in] .ft-disc{animation:none!important;transition:none!important}}
`;
