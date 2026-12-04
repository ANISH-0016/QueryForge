import { useWorkspace } from "./workspace";
import { useEffect, useState, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  Binary,
  Braces,
  Check,
  ChevronRight,
  Clock3,
  CornerDownLeft,
  Database,
  GitFork,
  Layers3,
  ListOrdered,
  ScanLine,
  SlidersHorizontal,
  Terminal,
  Zap,
} from "lucide-react";
import {
  fmt,
  micros,
  useData,
  type Item,
  type Results,
  type Stats,
  type Trace,
} from "./api";
import type { LearningState } from "./learning";
import {
  Field,
  MarkWord,
  ModePicker,
  PanelTitle,
  Statistic,
  Status,
} from "./shared";

export function Studio({
  stats,
  learning,
  developer = false,
}: {
  stats?: Stats;
  learning: LearningState;
  developer?: boolean;
}) {
  const workspace = useWorkspace();
  const [query, setQuery] = workspace.prefix;
  const [studioMode, setMode] = workspace.mode;
  const mode = developer ? "intellicode" : studioMode;
  const [tag, setTag] = useState("");
  const [history, setHistory] = workspace.history;
  const [limit, setLimit] = useState(6);
  const [language, setLanguage] = useState("");
  const [framework, setFramework] = useState("");
  const [active, setActive] = useState(-1);
  const [selected, setSelected] = workspace.selected;
  const trimmed = query.trim();
  const adaptive = developer || mode !== "general";
  const path = !trimmed
    ? null
    : adaptive
      ? "/api/intelligence/rank"
      : "/api/autocomplete?" +
        new URLSearchParams({ prefix: trimmed, limit: String(limit) });
  const search = useData<Results>(
    path,
    adaptive
      ? {
          prefix: trimmed,
          limit,
          mode,
          tag,
          language,
          framework,
          developer_only: developer,
          preferences: learning.preferences,
        }
      : undefined,
  );
  const trace = useData<Trace>(
    trimmed
      ? "/api/trie/trace?" + new URLSearchParams({ prefix: trimmed })
      : null,
  );
  const data = search.data;
  useEffect(() => {
    if (data?.prefix)
      setHistory((prev) =>
        [data.prefix, ...prev.filter((v) => v !== data.prefix)].slice(0, 8),
      );
  }, [data, setHistory]);
  const items = data?.items || [];
  function change(v: string) {
    setQuery(v);
    setActive(-1);
    setSelected(undefined);
  }
  function choose(item: Item) {
    learning.select(item.word);
    setSelected(item);
    setActive(-1);
  }
  function keyboard(e: KeyboardEvent<HTMLInputElement>) {
    if (!items.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) =>
        e.key === "ArrowDown"
          ? (i + 1) % items.length
          : i <= 0
            ? items.length - 1
            : i - 1,
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(items[active >= 0 && active < items.length ? active : 0]);
    } else if (e.key === "Escape") setActive(-1);
  }
  return (
    <div className="studio-layout">
      <div className="column">
        <section className="panel search-panel">
          <div className="search-controls">
            <PanelTitle
              icon={developer ? <Braces /> : <Terminal />}
              title={developer ? "Symbol lookup" : "Dictionary lookup"}
            >
              <label className="limit-select">
                <span className="sr-only">Suggestion limit</span>
                <select
                  value={limit}
                  onChange={(e) => {
                    setLimit(+e.target.value);
                    setActive(-1);
                  }}
                >
                  {[3, 6, 10, 20].map((n) => (
                    <option key={n} value={n}>
                      Top {n}
                    </option>
                  ))}
                </select>
              </label>
            </PanelTitle>
            <Field
              value={query}
              onChange={change}
              onKeyDown={keyboard}
              activeId={
                active >= 0 && items[active]
                  ? "suggestion-" + active
                  : undefined
              }
              listId="suggestions"
            />
            {developer ? (
              <div className="filters">
                <label>
                  Developer category
                  <select
                    aria-label="Developer category"
                    value={tag}
                    onChange={(e) => {
                      setTag(e.target.value);
                      setSelected(undefined);
                    }}
                  >
                    <option value="">All categories</option>
                    {stats?.tags?.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Language
                  <select
                    value={language}
                    onChange={(e) => {
                      setLanguage(e.target.value);
                      setSelected(undefined);
                    }}
                  >
                    <option value="">All languages</option>
                    {stats?.languages.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Framework / library
                  <select
                    value={framework}
                    onChange={(e) => {
                      setFramework(e.target.value);
                      setSelected(undefined);
                    }}
                  >
                    <option value="">All frameworks</option>
                    {stats?.frameworks.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
              </div>
            ) : (
              <ModePicker
                value={mode}
                onChange={(m) => {
                  setMode(m);
                  setSelected(undefined);
                  setActive(-1);
                }}
              />
            )}
          </div>
          {developer && (
            <div className="terminal-command">
              <span>λ</span> prefix.find({JSON.stringify(trimmed)}){" "}
              <small>
                {data
                  ? "// " + data.matches + " symbols matched"
                  : "// waiting"}
              </small>
            </div>
          )}
          <div className="results-head">
            <span>
              <ListOrdered size={15} /> Ranked suggestions
            </span>
            <small>{data ? fmt(data.matches) + " matches" : "—"}</small>
          </div>
          <div role="listbox" id="suggestions" aria-label="Ranked suggestions">
            {items.map((item, i) => (
              <button
                role="option"
                aria-selected={active === i || selected?.word === item.word}
                id={"suggestion-" + i}
                className={"result-row " + (active === i ? "highlight" : "")}
                key={item.word}
                onClick={() => choose(item)}
              >
                <span className="row-no">{String(i + 1).padStart(2, "0")}</span>
                <span className="word-cell">
                  <MarkWord
                    word={item.display || item.word}
                    prefix={data!.prefix}
                  />
                  <span className="category">
                    {developer
                      ? item.framework || item.language || "Developer"
                      : item.category}
                  </span>
                </span>
                <span
                  className="pop-block"
                  title={"Global popularity " + fmt(item.popularity)}
                >
                  <span className="bars" aria-hidden="true">
                    {Array.from({ length: 12 }, (_, j) => (
                      <i
                        key={j}
                        className={
                          j <
                          Math.ceil(
                            (item.popularity /
                              (stats?.max_popularity || 10000)) *
                              12,
                          )
                            ? "lit"
                            : ""
                        }
                      />
                    ))}
                  </span>
                  <span>{fmt(item.popularity)}</span>
                </span>
                <ChevronRight className="row-end" size={15} />
              </button>
            ))}
          </div>
          {!items.length && (
            <Status error={search.error} loading={search.loading}>
              {trimmed
                ? "No matching terms. Try a shorter prefix or another filter."
                : "Type a prefix to explore the index."}
            </Status>
          )}
          <div className="panel-foot">
            <span>
              <kbd>↑</kbd>
              <kbd>↓</kbd> Navigate
            </span>
            <span>
              <kbd>
                <CornerDownLeft size={10} />
              </kbd>{" "}
              Select
            </span>
            <small>Synthetic popularity</small>
          </div>
        </section>
        {selected &&
          selected.word.startsWith(trimmed.toLowerCase()) &&
          (!developer || selected.category === "developer") && (
            <section className="panel detail">
              <PanelTitle
                icon={<Check />}
                title={selected.display || selected.word}
              >
                <span className="chip">Selected</span>
              </PanelTitle>
              <p>{selected.description || "No description supplied."}</p>
              <Statistic
                label="Global popularity"
                value={fmt(selected.popularity)}
              />
              <div className="chips">
                {[
                  selected.category,
                  selected.language,
                  selected.framework,
                  ...(selected.tags || []),
                ]
                  .filter(Boolean)
                  .map((v, i) => (
                    <span className="chip" key={i}>
                      {v}
                    </span>
                  ))}
              </div>
            </section>
          )}
        <section className="panel recent">
          <PanelTitle icon={<Clock3 />} title="Search history" />
          <div className="chips">
            {history.map((v) => (
              <button
                className="chip"
                key={v}
                aria-label={"Search prefix " + v}
                onClick={() => change(v)}
              >
                {v}
              </button>
            ))}
          </div>
          <PanelTitle icon={<Clock3 />} title="Recent selections" />
          {learning.recent.length ? (
            <div className="chips">
              {learning.recent.map((w) => (
                <button key={w} className="chip" onClick={() => change(w)}>
                  {w}
                </button>
              ))}
            </div>
          ) : (
            <p>Your selected words will appear here.</p>
          )}
        </section>
      </div>
      <aside className="column">
        <section className="panel telemetry">
          <PanelTitle icon={<Activity />} title="Query metrics">
            <span className="tiny-label">LIVE</span>
          </PanelTitle>
          <div className="latency">
            <span>
              <Zap size={15} /> Search latency
            </span>
            <strong>{data ? micros(data.elapsed_us) : "—"}</strong>
          </div>
          <Statistic
            label="Nodes visited"
            value={data ? fmt(data.nodes) : "—"}
          />
          <Statistic
            label="Matching words"
            value={data ? fmt(data.matches) : "—"}
          />
          <Statistic
            label="Dictionary entries scanned"
            value={data ? fmt(data.entries) : "—"}
          />
          <div className="metric-method">
            <Layers3 size={14} />
            {data?.strategy ?? "Awaiting query"}
          </div>
          {data && stats && (
            <p className="baseline-note">
              A linear scan checks all {fmt(stats.words)} entries.
            </p>
          )}
        </section>
        <section className="panel path-panel">
          <PanelTitle icon={<GitFork />} title="Prefix traversal" />
          <div className="path-preview">
            {trace.data ? (
              <div className="path-chain">
                {trace.data.events
                  .filter((e) => e.kind !== "cache")
                  .slice(-5)
                  .map((e, i) => (
                    <span
                      className={
                        "path-node " + (e.kind === "miss" ? "miss" : "")
                      }
                      key={i}
                    >
                      {e.kind === "root" ? (
                        <Binary size={14} />
                      ) : (
                        e.path.slice(-1)
                      )}
                    </span>
                  ))}
              </div>
            ) : (
              <span>
                {trace.error ? "Trace unavailable" : "Awaiting prefix"}
              </span>
            )}
          </div>
          <p>
            {trace.data
              ? fmt(trace.data.matches) + " words beneath this prefix."
              : "Explore the characters visited by the engine."}
          </p>
          <Link
            className="panel-link"
            to={"/xray?prefix=" + encodeURIComponent(trimmed)}
          >
            <ScanLine size={15} />
            Open Algorithm X-Ray
            <ChevronRight size={14} />
          </Link>
        </section>
        <section className="panel index-panel">
          <PanelTitle icon={<Database />} title="Index overview" />
          <Statistic
            label="Indexed terms"
            value={stats ? fmt(stats.words) : "—"}
          />
          <Statistic
            label="Cache capacity"
            value={stats ? "Top " + stats.capacity : "—"}
          />
          <Link
            className="panel-link"
            to={"/arena?prefix=" + encodeURIComponent(trimmed)}
          >
            <SlidersHorizontal size={14} />
            Benchmark this prefix
            <ChevronRight size={14} />
          </Link>
        </section>
      </aside>
    </div>
  );
}
