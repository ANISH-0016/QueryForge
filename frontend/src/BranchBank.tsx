import { useData, fmt, type Trace } from "./api";
type Props = { trace: Trace; step: number; explore: (s: string) => void };
export function BranchBank({ trace, step, explore }: Props) {
  const event = trace.events[step],
    path = event.current_node;
  const same = trace.subtree[0]?.path === path;
  const lookup = useData<Trace>(
    same ? null : "/api/trie/trace?" + new URLSearchParams({ prefix: path }),
    undefined,
    0,
  );
  const branches =
    (same ? trace.subtree : lookup.data?.subtree)?.filter(
      (n) => Array.from(n.path).length === Array.from(path).length + 1,
    ) ?? [];
  const visible = branches.slice(0, 6);
  const next = trace.events[step + 1];
  if (next?.kind === "visit" && !visible.some((n) => n.path === next.path)) {
    visible.splice(5, 1, {
      path: next.path,
      terminal: next.terminal,
      matches: next.matches,
    });
  }
  const left = 52,
    right = 496,
    top = 21,
    bottom = 122;
  return (
    <div className="branch-bank">
      <div className="instrument-label">
        <span>CHILD SELECTOR</span>
        <span>
          {path || "ROOT"} · {fmt(event.matches)} MATCHES
        </span>
      </div>
      {lookup.error ? (
        <p role="alert">{lookup.error}</p>
      ) : !visible.length ? (
        <p>{lookup.loading ? "Reading child nodes…" : "No outgoing edges."}</p>
      ) : (
        <svg
          viewBox="0 0 550 148"
          role="group"
          aria-label="Outgoing Trie edges"
        >
          <path
            d="M 29 32 H 180 l 14 15 H 244"
            fill="none"
            stroke="#818071"
            strokeWidth="1"
          />
          <text x="29" y="27" fontSize="10">
            CURRENT NODE
          </text>
          <rect x="244" y={top} width="65" height="35" rx="3" fill="#33352c" />
          <text x="276" y="44" textAnchor="middle" fill="#f5f1e4" fontSize="15">
            {path.length > 7 ? "…" + path.slice(-6) : path || "∅"}
          </text>
          {visible.map((n, i) => {
            const x =
              visible.length === 1
                ? 276
                : left + (i * (right - left)) / (visible.length - 1);
            const selected = n.path === next?.path;
            return (
              <g key={n.path}>
                <path
                  d={`M276 56 V70 H${x} V96`}
                  fill="none"
                  stroke={selected ? "#24251f" : "#8c8a7b"}
                  strokeWidth={selected ? 2.6 : 1}
                />
                <circle cx={x} cy="70" r="2.3" fill="#46473c" />
              <g
                role="button"
                tabIndex={0}
                aria-label={"Follow edge " + n.path}
                onClick={() => explore(n.path)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    explore(n.path);
                  }
                }}
              >
                <rect
                  x={x - 19}
                  y={bottom - 25}
                  width="38"
                  height="28"
                  rx="3"
                  fill={n.terminal ? "#3b3d33" : "#f7f4e8"}
                  stroke="#5c5d50"
                />
                <text
                  x={x}
                  y={bottom - 6}
                  textAnchor="middle"
                  fontSize="16"
                  fill={n.terminal ? "#fff9e9" : "#292b24"}
                >
                  {Array.from(n.path).at(-1)}
                </text>
                <text x={x} y="141" textAnchor="middle" fontSize="10">
                  {fmt(n.matches)}
                </text>
              </g></g>
            );
          })}
        </svg>
      )}
      <small>
        Select a child to search its prefix. Counts show words beneath each
        node.
      </small>
    </div>
  );
}
