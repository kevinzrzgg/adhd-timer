export function PomodoroShell() {
  return (
    <div className="ft" id="timer" data-tool="pomodoro-timer" aria-labelledby="pomodoro-shell-label">
      <p id="pomodoro-shell-label" className="ft-name">Pomodoro timer</p>
      <div className="ft-main">
        <div className="ft-stage">
          <div className="ft-disc" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={100} aria-label="Time remaining" aria-valuetext="25:00">
            <span className="ft-digits digits">25:00</span>
          </div>
          <output className="ft-sample" data-tool-output data-state="idle">idle
25:00
round 1 of 4
focus</output>
        </div>
        <div className="ft-panel">
          <p className="ft-phase">Round 1 of 4 · Focus</p>
          <div className="ft-modes" role="group" aria-label="Round lengths">
            <button type="button" className="ft-tab" aria-pressed="true">Focus 25</button>
            <button type="button" className="ft-tab" aria-pressed="false">Short break 5</button>
            <button type="button" className="ft-tab" aria-pressed="false">Long break 15</button>
          </div>
          <div className="ft-group">
            <label className="ft-label" htmlFor="pomodoro-start">Start a cycle</label>
            <div className="ft-row">
              <button type="button" id="pomodoro-start" className="btn btn-primary primary ft-start" data-jtbd-action="start">Start</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
