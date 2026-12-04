import { BranchBank } from "./BranchBank";
import { MachinePlate } from "./MachinePlate";
import { useWorkspace } from "./workspace";
import { useEffect, useState } from "react";
import {
  Binary,
  Boxes,
  ChevronLeft,
  ChevronRight,
  GitFork,
  Pause,
  Play,
  RotateCcw,
  Timer,
} from "lucide-react";
import { fmt, useData, type Trace } from "./api";
import { Field, PanelTitle, Statistic, Status } from "./shared";
import { Button } from "./components/ui/button";

function Subtree({
  nodes,
  explore,
}: {
  nodes: Trace["subtree"];
  explore: (path: string) => void;
}) {
  if (!nodes.length) return <Status>No subtree at this prefix.</Status>;
  const base = Array.from(nodes[0].path).length;
  const levels: Trace["subtree"][] = [];
  for (const n of nodes)
    (levels[Array.from(n.path).length - base] ??= []).push(n);
  const height = Math.max(130, Math.max(...levels.map((l) => l.length)) * 30);
  const width = Math.max(500, levels.length * 85);
  const positions = new Map<string, { x: number; y: number }>();
  levels.forEach((level, i) =>
    level.forEach((n, j) =>
      positions.set(n.path, {
        x: 35 + (i * (width - 75)) / Math.max(1, levels.length - 1),
        y: ((j + 0.5) * height) / level.length,
      }),
    ),
  );
  return (
    <div className="tree-scroll">
      <svg
        role="group"
        aria-label="Matching Trie subtree, up to 24 actual nodes"
        viewBox={"0 0 " + width + " " + height}
        style={{
          minWidth: Math.min(width, 750),
          height: Math.min(height, 440),
        }}
      >
        {nodes.slice(1).map((n) => {
          const p = positions.get(Array.from(n.path).slice(0, -1).join(""))!,
            q = positions.get(n.path)!;
          return (
            <path
              key={n.path}
              d={`M${p.x} ${p.y} C${(p.x + q.x) / 2} ${p.y},${(p.x + q.x) / 2} ${q.y},${q.x} ${q.y}`}
              fill="none"
              stroke="#686458"
            />
          );
        })}
        {nodes.map((n) => {
          const p = positions.get(n.path)!;
          return (
            <g
              key={n.path}
              role="button"
              tabIndex={0}
              aria-label={"Explore prefix " + (n.path || "root")}
              onClick={() => explore(n.path)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  explore(n.path);
                }
              }}
            >
              <title>
                {n.path || "Root"} · {fmt(n.matches)} matching words
              </title>
              <circle
                cx={p.x}
                cy={p.y}
                r="11"
                fill={n.terminal ? "#282921" : "#eeeadd"}
                stroke="#302e27"
              />
              <text
                x={p.x}
                y={p.y + 4}
                textAnchor="middle"
                fill={n.terminal ? "#faf6e8" : "#191a17"}
                fontSize="12"
              >
                {Array.from(n.path).at(-1) || "∅"}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function Xray() {
  const [prefix, setPrefix] = useWorkspace().prefix;
  const trace = useData<Trace>(
    "/api/trie/trace?" + new URLSearchParams({ prefix }),
  );
  const [step, setStep] = useState(0),
    [playing, setPlaying] = useState(false),
    [speed, setSpeed] = useState(1);
  const events = trace.data?.events ?? [];
  useEffect(() => {
    if (!playing || !events.length) return;
    if (step >= events.length - 1) {
      setPlaying(false);
      return;
    }
    const timer = setTimeout(() => setStep((i) => i + 1), 900 / speed);
    return () => clearTimeout(timer);
  }, [playing, step, speed, events.length]);
  const current = events[step];
  function jump(i: number) {
    setPlaying(false);
    setStep(i);
  }
  return (
    <div className="studio-layout">
      <div className="column">
        <section className="panel padded">
          <PanelTitle icon={<GitFork />} title="Traversal replay" />
          <Field
            value={prefix}
            onChange={(v) => {
              setPrefix(v);
              jump(0);
            }}
          />
          {!trace.data ? (
            <Status loading={trace.loading} error={trace.error} />
          ) : (
            <>
              <MachinePlate trace={trace.data} step={step} jump={jump} />
              <div className="event-read">
                <small>
                  EVENT {step + 1} / {events.length}
                </small>
                <p>{current?.detail}</p>
                {current && (
                  <small>
                    Node {current.current_node || "root"} · {current.matches}{" "}
                    matches · {current.terminal ? "terminal" : "branch"} ·{" "}
                    {current.complete ? "complete" : "in progress"}
                  </small>
                )}
              </div>
              <div className="playback">
                <Button
                  variant="outline"
                  aria-label="Restart"
                  onClick={() => jump(0)}
                >
                  <RotateCcw size={16} />
                </Button>
                <Button
                  variant="outline"
                  aria-label="Previous"
                  disabled={!step}
                  onClick={() => jump(step - 1)}
                >
                  <ChevronLeft size={16} />
                </Button>
                <Button
                  onClick={() => {
                    if (step === events.length - 1) setStep(0);
                    setPlaying(!playing);
                  }}
                >
                  {playing ? <Pause size={15} /> : <Play size={15} />}{" "}
                  {playing ? "Pause" : "Play"}
                </Button>
                <Button
                  variant="outline"
                  aria-label="Next"
                  disabled={step === events.length - 1}
                  onClick={() => jump(step + 1)}
                >
                  <ChevronRight size={16} />
                </Button>
                <select
                  aria-label="Playback speed"
                  value={speed}
                  onChange={(e) => setSpeed(+e.target.value)}
                >
                  {[0.5, 1, 2, 4].map((n) => (
                    <option key={n} value={n}>
                      {n}×
                    </option>
                  ))}
                </select>
              </div>
              <BranchBank
                trace={trace.data}
                step={step}
                explore={(path) => {
                  setPrefix(path);
                  jump(0);
                }}
              />
            </>
          )}
        </section>
        <section className="panel padded">
          <PanelTitle icon={<GitFork />} title="Matching subtree">
            <span className="tiny-label">
              {trace.data?.subtree.length ?? 0} NODES
            </span>
          </PanelTitle>
          {trace.data && (
            <Subtree
              nodes={trace.data.subtree}
              explore={(path) => {
                setPrefix(path);
                jump(0);
              }}
            />
          )}
          <p className="muted">
            Breadth-first preview of up to 24 nodes. Select a node to explore
            its prefix. Filled nodes terminate a word.
          </p>
        </section>
      </div>
      <aside className="column">
        <section className="panel padded">
          <PanelTitle icon={<Boxes />} title="Node cache" />
          <Statistic label="Nodes visited" value={trace.data?.nodes ?? "—"} />
          <Statistic
            label="Matching words"
            value={trace.data ? fmt(trace.data.matches) : "—"}
          />
          <p>
            The prefix node stores its highest-popularity terms in ranked order.
          </p>
          <div className="chips">
            {trace.data?.cached.map((w) => (
              <span className="chip" key={w}>
                {w}
              </span>
            ))}
          </div>
        </section>
        <section className="panel padded">
          <PanelTitle icon={<Timer />} title="Time complexity" />
          <Statistic label="Cached lookup" value="O(P + K)" />
          <p>
            P is the prefix length and K is the number of suggestions returned.
            Full retrieval also visits the subtree and sorts its matches.
          </p>
        </section>
      </aside>
    </div>
  );
}
