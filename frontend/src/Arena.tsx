import { Race } from "./Race";
import { useWorkspace } from "./workspace";
import { useEffect, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartNoAxesColumnIncreasing,
  Cpu,
  Play,
  Settings2,
} from "lucide-react";
import { fmt, micros, request, type BenchResult, type Stats } from "./api";
import { Field, PanelTitle, Status } from "./shared";
import { Button } from "./components/ui/button";

export default function Arena({ stats }: { stats?: Stats }) {
  const {
    prefix: [prefix, setPrefix],
    size: [size, setSize],
    limit: [limit, setLimit],
    iterations: [iterations, setIterations],
    workload: [workload, setWorkload],
    selection: [selection, setSelection],
  } = useWorkspace();
  const [result, setResult] = useState<BenchResult>(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [measured, setMeasured] = useState("");
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const optimized = workload === "all" ? "trie" : "cached";
  const algorithms =
    selection === "both"
      ? ["linear", optimized]
      : [selection === "linear" ? "linear" : optimized];
  async function run() {
    controller.current?.abort();
    const task = new AbortController();
    controller.current = task;
    setBusy(true);
    setError("");
    setResult(undefined);
    try {
      const data = await request<BenchResult>(
        "/api/benchmark",
        JSON.stringify({
          prefix,
          size: size === "full" ? Math.min(stats!.words, 100000) : Number(size),
          limit,
          iterations,
          workload,
          algorithms,
        }),
        task.signal,
      );
      if (!task.signal.aborted) {
        setResult(data);
        setMeasured(prefix || "∅");
      }
    } catch (e) {
      if (!task.signal.aborted) setError((e as Error).message);
    } finally {
      if (!task.signal.aborted) setBusy(false);
    }
  }
  return (
    <div className="arena-console">
      <section className="panel padded">
        <PanelTitle icon={<Settings2 />} title="Benchmark configuration" />
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run();
          }}
        >
          <div className="bench-controls">
            <label>
              Prefix
              <Field value={prefix} onChange={setPrefix} />
            </label>
            <label>
              Workload
              <select
                value={workload}
                onChange={(e) => setWorkload(e.target.value)}
              >
                <option value="top-k">Top-K suggestions</option>
                <option value="all">All matches</option>
              </select>
            </label>
            <label>
              Dataset size
              <select value={size} onChange={(e) => setSize(e.target.value)}>
                {[1000, 5000, 10000, 50000]
                  .filter((n) => stats && n < stats.words)
                  .map((n) => (
                    <option value={n} key={n}>
                      {fmt(n)}
                    </option>
                  ))}
                <option value="full">
                  Full index
                  {stats ? " · " + fmt(Math.min(stats.words, 100000)) : ""}
                </option>
              </select>
            </label>
            <label>
              Algorithm selection
              <select
                value={selection}
                onChange={(e) => setSelection(e.target.value)}
              >
                <option value="both">Both algorithms</option>
                <option value="linear">Linear scan</option>
                <option value="optimized">
                  {workload === "all" ? "Standard Trie" : "Cached Trie"}
                </option>
              </select>
            </label>
            <label>
              Suggestion limit
              <input
                type="number"
                min="1"
                max="200"
                required
                disabled={workload === "all"}
                value={limit || ""}
                onChange={(e) => setLimit(+e.target.value)}
              />
            </label>
            <label>
              Iterations
              <input
                required
                type="number"
                min="1"
                max="100"
                value={iterations || ""}
                onChange={(e) => setIterations(+e.target.value)}
              />
            </label>
          </div>
          <Button type="submit" disabled={busy || !stats}>
            <Play size={15} />
            {busy ? "Measuring…" : "Run benchmark"}
          </Button>
        </form>
      </section>
      <section className="panel padded">
        <PanelTitle
          icon={<ChartNoAxesColumnIncreasing />}
          title="Benchmark results"
        />
        {!result ? (
          <div className="starting-grid">
            <div className="instrument-label">
              <span>STARTING GRID</span>
              <span>{algorithms.length} LANES</span>
            </div>
            {algorithms.map((name) => (
              <div className="race-lane" key={name}>
                <b>
                  {name === "linear"
                    ? "Linear scan"
                    : name === "trie"
                      ? "Standard Trie"
                      : "Cached Top-K"}
                </b>
                <div className="track">
                  <i className={"racer " + name} />
                </div>
                <small>
                  {name === "linear"
                    ? "Checks every dictionary entry"
                    : name === "trie"
                      ? "Visits the matching subtree"
                      : "Reads the prefix node’s ranked cache, with subtree fallback"}
                </small>
              </div>
            ))}
            <Status loading={busy} error={error}>
              Run a benchmark to start the measured race.
            </Status>
          </div>
        ) : (
          <>
            <p className="bench-caption">
              Prefix <b>{measured}</b> · {fmt(result.size)} terms ·{" "}
              {result.iterations} iterations ·{" "}
              {result.workload === "all" ? "all matches" : "top-K"}
            </p>
            <Race result={result} />
            <h3>Median query time (µs)</h3>
            <div style={{ height: 130 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={result.rows}
                  layout="vertical"
                  margin={{ right: 20, left: 5, bottom: 0, top: 4 }}
                >
                  <CartesianGrid
                    horizontal={false}
                    stroke="#26303e"
                    strokeDasharray="3 5"
                  />
                  <XAxis type="number" stroke="#909dae" fontSize={12} />
                  <YAxis
                    type="category"
                    dataKey="algorithm"
                    stroke="#acb6c5"
                    fontSize={12}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "#111b2a",
                      borderColor: "#34475f",
                    }}
                    cursor={{ fill: "#192332" }}
                  />
                  <Bar
                    dataKey="median_us"
                    name="Median µs"
                    fill="#acf56e"
                    radius={[0, 3, 3, 0]}
                    barSize={16}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    {[
                      "Algorithm",
                      "Median",
                      "Speedup",
                      "Entries checked",
                      "Nodes visited",
                      "Matches",
                      "Returned",
                      "Index build",
                      "Index memory",
                    ].map((s) => (
                      <th key={s}>{s}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map((r) => (
                    <tr key={r.algorithm}>
                      <td>{r.strategy}</td>
                      <td>{micros(r.median_us)}</td>
                      <td>
                        {r.speedup === null ? "—" : r.speedup.toFixed(1) + "×"}
                      </td>
                      <td>{fmt(r.entries)}</td>
                      <td>{fmt(r.nodes)}</td>
                      <td>{fmt(r.matches)}</td>
                      <td>{fmt(r.returned)}</td>
                      <td>{r.build_ms.toFixed(1)} ms</td>
                      <td>{(r.index_bytes / 1048576).toFixed(2)} MiB</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
      <section className="panel padded">
        <PanelTitle icon={<Cpu />} title="Measurement notes" />
        <p>
          Each algorithm receives the same sample and prefix. The engine
          verifies matching output, warms each query, then times its iterations.
          Speedup uses the linear median as its baseline. Index memory estimates
          cover node objects, child maps and cache lists, excluding shared word
          records. Index build time is measured separately from lookup.
        </p>
      </section>
    </div>
  );
}
