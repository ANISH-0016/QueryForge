import { useEffect, useState } from "react";
import type { BenchResult } from "./api";
import { micros, fmt } from "./api";
const names: Record<string, string> = {
  linear: "Linear scan",
  trie: "Standard Trie",
  cached: "Cached Top-K",
};
export function Race({ result }: { result: BenchResult }) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [fraction, setFraction] = useState(reduced ? 1 : 0),
    [running, setRunning] = useState(!reduced);
  const max = Math.max(...result.rows.map((r) => r.median_us), 0.001);
  useEffect(() => {
    if (!running) return;
    let frame = 0,
      previous = performance.now();
    function tick(now: number) {
      const delta = (now - previous) / 3200;
      previous = now;
      setFraction((f) => Math.min(1, f + delta));
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running]);
  useEffect(() => {
    if (fraction >= 1) setRunning(false);
  }, [fraction]);
  const fastest = Math.min(...result.rows.map((r) => r.median_us));
  return (
    <section className="race">
      <div className="instrument-label">
        <span>MEDIAN TIME REPLAY</span>
        <strong>{micros(max * fraction)}</strong>
      </div>
      {result.rows.map((r) => {
        const position = Math.min(
          1,
          (fraction * max) / Math.max(0.001, r.median_us),
        );
        return (
          <div className="race-lane" key={r.algorithm}>
            <div>
              <b>{names[r.algorithm]}</b>
              <span>{micros(r.median_us)}</span>
            </div>
            <div className="track">
              <i
                className={"racer " + r.algorithm}
                style={{ left: position * 100 + "%" }}
              />
            </div>
            <small>
              {fmt(r.entries)} entries checked · {fmt(r.nodes)} nodes visited
            </small>
          </div>
        );
      })}
      <div className="race-tools">
        <button
          onClick={() => {
            if (fraction >= 1) setFraction(0);
            setRunning(!running);
          }}
        >
          {running
            ? "Pause race"
            : fraction >= 1
              ? "Replay race"
              : "Resume race"}
        </button>
        <input
          type="range"
          aria-label="Race replay time"
          min="0"
          max="1000"
          value={Math.round(fraction * 1000)}
          onChange={(e) => {
            setRunning(false);
            setFraction(+e.target.value / 1000);
          }}
        />
      </div>
      <p>
        Each lane finishes at its measured median. Playback stretches the
        slowest run to 3.2 seconds.
      </p>
      {fraction === 1 && result.rows.length > 1 && (
        <strong className="race-outcome">
          {fastest >= max * 0.95
            ? "Medians within 5%"
            : names[
                result.rows.find((r) => r.median_us === fastest)!.algorithm
              ] + " recorded the shorter median"}
        </strong>
      )}
    </section>
  );
}
