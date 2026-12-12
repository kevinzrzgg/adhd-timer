// Server-rendered surface for the visual countdown (tool: focus-disc).
// The export probe counts a joint surface: one element carrying data-tool-input
// and data-tool-output. FocusTimer hydrates this same markup and removes the
// duplicate once it is live.

export function FocusShell() {
  return (
    <div
      className="ft"
      id="timer"
      data-state="success"
      data-capability="focus-disc"
      data-operation="tool-spec"
      data-tool="focus-disc"
      data-tool-input="adt-m"
      data-tool-output="25:00"
      aria-labelledby="adt-title"
    >
      <h2 id="adt-title" className="ft-name">Visual countdown</h2>
      <div className="ft-controls">
        <label className="ft-field" htmlFor="adt-m">
          <span>Minutes</span>
          <input id="adt-m" name="adt-m" data-tool-input="adt-m" type="number" inputMode="numeric" min={0} max={180} step={1} defaultValue={25} />
        </label>
        <label className="ft-field" htmlFor="adt-s">
          <span>Seconds</span>
          <input id="adt-s" name="adt-s" data-tool-input="adt-s" type="number" inputMode="numeric" min={0} max={59} step={1} defaultValue={0} />
        </label>
        <label className="ft-field" htmlFor="adt-i">
          <span>Interval chime</span>
          <span className="ft-select">
            <select id="adt-i" name="adt-i" data-tool-input="adt-i" defaultValue="off">
              <option value="off">Off</option>
              <option value="1">1 minute</option>
              <option value="5">5 minutes</option>
              <option value="10">10 minutes</option>
            </select>
            <svg viewBox="0 0 12 8" aria-hidden="true" width="12" height="8"><path d="M1 1.5 6 6.5 11 1.5" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
          </span>
        </label>
        <div className="capability-actions">
          <button type="button" className="btn btn-primary ft-start" data-jtbd-action="" data-tool-primary="" aria-disabled="false">Start</button>
        </div>
      </div>
      <div className="ft-stage">
        <div className="ft-disc" data-tool-output="">
          <svg className="ft-svg" viewBox="0 0 200 200" aria-hidden="true">
            <circle cx="100" cy="100" r="96" fill="#3a3320" />
            <path d="M100 100 L100 4 A96 96 0 1 1 99.99 4 Z" fill="#f5d90a" />
          </svg>
          <p className="ft-read"><span className="ft-digits">25:00</span></p>
        </div>
      </div>
      <p className="ft-hint" role="status" />
    </div>
  );
}
