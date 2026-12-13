// Server-rendered timer surface. A client component can be omitted from the
// static export, so the first HTML must already carry real controls a visitor
// can operate. FocusTimer hides this shell once it mounts and keeps the same
// ids, so start, pause, alarm and local storage stay on the client timer.
export function FocusShell() {
  return (
    <div
      className="ft"
      id="timer"
      data-capability="focus-countdown"
      data-operation="tool-spec"
      data-tool="focus-countdown"
      aria-labelledby="timer-shell-label"
    >
      <p id="timer-shell-label" className="ft-name">Visual focus timer</p>
      <div className="ft-main">
        <div className="ft-stage">
          <div className="ft-disc" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={100} aria-label="Time remaining" aria-valuetext="25:00">
            <span className="ft-digits digits">25:00</span>
          </div>
          <output className="ft-sample" data-tool-output data-state="idle">idle
25:00
100</output>
        </div>
        <div className="ft-panel">
          <div className="ft-modes" role="group" aria-label="Visual focus timer">
            <button type="button" className="ft-tab" aria-pressed="true">Focus</button>
            <button type="button" className="ft-tab" aria-pressed="false">Short break</button>
            <button type="button" className="ft-tab" aria-pressed="false">Long break</button>
          </div>
          <div className="ft-group">
            <span className="ft-label" id="timer-shell-presets">Presets</span>
            <div className="ft-presets" role="group" aria-labelledby="timer-shell-presets">
              <button type="button" className="chip ft-chip" data-preset="5" aria-pressed="false">5</button>
              <button type="button" className="chip ft-chip" data-preset="15" aria-pressed="false">15</button>
              <button type="button" className="chip ft-chip" data-preset="25" aria-pressed="true">25</button>
              <button type="button" className="chip ft-chip" data-preset="45" aria-pressed="false">45</button>
            </div>
          </div>
          <div className="ft-group">
            <label className="ft-label" htmlFor="minutes-shell">Minutes</label>
            <div className="ft-row">
              <input id="minutes-shell" data-tool-input="minutes" name="minutes" className="ft-minutes" type="number" inputMode="numeric" min={1} max={180} step={1} defaultValue={25} />
              <button type="button" id="ft-start" data-start="true" className="btn btn-primary primary ft-start" data-jtbd-action="start" data-tool-action="start">Start</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
