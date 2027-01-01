export function KidsShell() {
  return (
    <div className="ft" id="timer" data-tool="kids-timer" aria-labelledby="kids-shell-label">
      <p id="kids-shell-label" className="ft-name">Kids timer</p>
      <div className="ft-main">
        <div className="ft-stage">
          <div className="ft-disc" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={100} aria-label="Time remaining" aria-valuetext="10 minutes left">
            <span className="ft-digits digits">10:00</span>
          </div>
          <output className="ft-sample" data-tool-output data-state="idle">idle
10:00
100</output>
        </div>
        <div className="ft-panel">
          <div className="ft-modes" role="group" aria-label="How long">
            <button type="button" className="ft-tab" aria-pressed="false">5</button>
            <button type="button" className="ft-tab" aria-pressed="true">10</button>
            <button type="button" className="ft-tab" aria-pressed="false">15</button>
            <button type="button" className="ft-tab" aria-pressed="false">20</button>
          </div>
          <div className="ft-group">
            <label className="ft-label" htmlFor="kids-start">Start</label>
            <div className="ft-row">
              <button type="button" id="kids-start" className="btn btn-primary primary ft-start" data-jtbd-action="start">Start</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
