import { useEffect, useRef } from "react";
import type { Trace } from "./api";
export function MachinePlate({
  trace,
  step,
  jump,
}: {
  trace: Trace;
  step: number;
  jump: (n: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const active = ref.current?.querySelector<HTMLElement>(
      '[aria-current="step"]',
    );
    if (active && ref.current)
      ref.current.scrollLeft =
        active.offsetLeft -
        ref.current.offsetLeft -
        ref.current.clientWidth / 2 +
        active.offsetWidth / 2;
  }, [step]);
  return (
    <div className="machine-plate">
      <div className="instrument-label">
        <span>SECTION A—A / PREFIX DRIVE</span>
        <span>{trace.events.length} EVENTS</span>
      </div>
      <div className="carriage" ref={ref}>
        {trace.events.map((e, i) => (
          <button
            key={i}
            aria-label={"Inspect event " + e.step + " " + e.detail}
            aria-current={step === i ? "step" : undefined}
            onClick={() => jump(i)}
            className={
              "piston " + (step === i ? "engaged" : i < step ? "passed" : "")
            }
          >
            <span className="engrav">
              {e.kind === "root"
                ? "ROOT"
                : e.kind === "cache"
                  ? "CACHE"
                  : e.kind === "miss"
                    ? "MISS"
                    : "EDGE"}
            </span>
            <strong>{e.character || (e.kind === "cache" ? "K" : "∅")}</strong>
            <i />
            <small>{String(e.step).padStart(2, "0")}</small>
          </button>
        ))}
      </div>
      <label className="scrubber">
        Event timeline
        <input
          type="range"
          min={0}
          max={trace.events.length - 1}
          value={step}
          onChange={(e) => jump(+e.target.value)}
        />
      </label>
    </div>
  );
}
