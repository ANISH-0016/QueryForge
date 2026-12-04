import { Specimen } from "./Specimen";
import "./worlds.css";
import { lazy, Suspense, useEffect, useState } from "react";
import {
  BrowserRouter,
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import {
  Activity,
  Braces,
  BrainCircuit,
  ChevronRight,
  CircuitBoard,
  Database,
  GitFork,
  Layers3,
  Menu,
  PanelLeft,
  Search,
  Terminal,
  X,
  Zap,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Blueprint } from "./Blueprint";
import { fmt, useData, type Stats } from "./api";
import { useLearning } from "./learning";
import { Studio } from "./Studio";
import { Xray } from "./Xray";
import { Intelligence } from "./Intelligence";
import { Status } from "./shared";
const Arena = lazy(() => import("./Arena"));
const pages = [
  {
    path: "/",
    title: "Search Studio",
    icon: Search,
    group: "Workspace",
    label: "AUTOCOMPLETE ENGINE",
    description:
      "Explore ranked suggestions and watch your prefix move through the index.",
  },
  {
    path: "/intellicode",
    title: "IntelliCode Search",
    icon: Braces,
    group: "Workspace",
    label: "DEVELOPER INDEX",
    description:
      "Find developer terms, functions, and libraries in the same prefix index.",
  },
  {
    path: "/xray",
    title: "Algorithm X-Ray",
    icon: GitFork,
    group: "Analysis",
    label: "TRIE INSPECTOR",
    description: "Replay a real lookup, one edge and cache read at a time.",
  },
  {
    path: "/arena",
    title: "Performance Arena",
    icon: Activity,
    group: "Analysis",
    label: "BENCHMARK ENGINE",
    description:
      "Measure the cost of scanning the dictionary against an indexed lookup.",
  },
  {
    path: "/intelligence",
    title: "Intelligence Lab",
    icon: BrainCircuit,
    group: "Analysis",
    label: "RANKING ENGINE",
    description:
      "Compare global and adaptive suggestions, then inspect the scores.",
  },
];
import { Workspace } from "./workspace";
const worlds = ["Archive", "Terminal", "Machine", "Arena", "Observatory"];
const headlines = [
  "Words, found faster.",
  "Developer terminal.",
  "The prefix machine.",
  "Performance arena.",
  "Ranking observatory.",
];
function Shell() {
  const loc = useLocation();
  const page = pages.find((p) => p.path === loc.pathname);
  const index = pages.findIndex((p) => p.path === loc.pathname);
  const world = worlds[index] || "Index";
  const stats = useData<Stats>("/api/stats", undefined, 0);
  const learning = useLearning();
  const [nav, setNav] = useState(false);
  const reduce = useReducedMotion();
  useEffect(() => {
    setNav(false);
    document.title = (page?.title || "Page not found") + " · QueryForge";
    window.scrollTo(0, 0);
  }, [loc.pathname, page]);
  useEffect(() => {
    if (!nav) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNav(false);
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [nav]);
  return (
    <div className={"app lexicon " + world.toLowerCase()}>
      <a href="#main" className="skip">
        Skip to content
      </a>
      {nav && (
        <button
          aria-label="Close navigation"
          className="backdrop"
          onClick={() => setNav(false)}
        />
      )}
      <aside className={"sidebar " + (nav ? "open" : "")}>
        <div className="brand-wrap">
          <Link to="/" className="brand">
            <img src="/mark.svg" alt="" />
            <span>
              Query<span>Forge</span>
            </span>
          </Link>
          <button
            className="mobile-close icon-btn"
            aria-label="Close menu"
            onClick={() => setNav(false)}
          >
            <X size={18} />
          </button>
        </div>
        <nav aria-label="Main navigation">
          <span className="index-name">THE INDEX</span>
          {pages.map((p, i) => (
            <NavLink
              aria-label={p.title}
              key={p.path}
              to={p.path}
              end={p.path === "/"}
            >
              <small>0{i + 1}</small>
              {worlds[i]}
            </NavLink>
          ))}
        </nav>
        <span className="edition-mark">ED. 03</span>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <button
            className="mobile-menu icon-btn"
            aria-label="Open navigation"
            aria-expanded={nav}
            onClick={() => setNav(true)}
          >
            <Menu size={19} />
          </button>
          <PanelLeft className="desktop-icon" size={16} />
          <span className="crumb">The Living Lexicon</span>
          <ChevronRight size={13} />
          <strong>{world}</strong>
          <div className={"online " + (stats.data ? "ready" : "")}>
            <i />
            {stats.data
              ? "Engine online"
              : stats.error
                ? "Engine offline"
                : "Connecting"}
          </div>
        </header>
        <main id="main">
          {page && (
            <section className="hero">
              <div className="hero-copy">
                <div className="eyebrow">
                  <span />
                  WORLD 0{index + 1} / THE {world.toUpperCase()}
                </div>
                <h1 aria-label={page.title}>
                  {index === 0 ? (
                    <>
                      Words, found <em>faster.</em>
                    </>
                  ) : (
                    headlines[index]
                  )}
                </h1>
                <p>{page.description}</p>
              </div>
              {index === 0 ? (
                <Specimen stats={stats.data} />
              ) : index === 1 ? (
                <div className="hero-art">
                  <Blueprint />
                </div>
              ) : (
                <div className="world-readout">
                  <small>
                    {index === 2
                      ? "TRIE ASSEMBLY"
                      : index === 3
                        ? "DICTIONARY SIZE"
                        : "GLOBAL BASELINE"}
                  </small>
                  <strong>
                    {stats.data
                      ? fmt(index === 2 ? stats.data.nodes : stats.data.words)
                      : "—"}
                  </strong>
                  <small>{index === 2 ? "NODES" : "INDEXED TERMS"}</small>
                </div>
              )}
            </section>
          )}
          {stats.error && (
            <div className="error-banner" role="alert">
              Engine connection failed. {stats.error}{" "}
              <button onClick={() => window.location.reload()}>
                Reconnect
              </button>
            </div>
          )}
          <motion.div
            key={loc.pathname}
            initial={reduce ? false : { opacity: 0.65, y: 3 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduce ? 0 : 0.42 }}
          >
            <Routes>
              <Route
                path="/"
                element={<Studio stats={stats.data} learning={learning} />}
              />
              <Route
                path="/intellicode"
                element={
                  <Studio
                    key="dev"
                    stats={stats.data}
                    learning={learning}
                    developer
                  />
                }
              />
              <Route path="/xray" element={<Xray />} />
              <Route
                path="/arena"
                element={
                  <Suspense fallback={<Status loading />}>
                    <Arena stats={stats.data} />
                  </Suspense>
                }
              />
              <Route
                path="/intelligence"
                element={<Intelligence learning={learning} />}
              />
              <Route
                path="*"
                element={
                  <section className="panel padded">
                    <h1>Page not found</h1>
                    <Link to="/">Return to Search Studio</Link>
                  </section>
                }
              />
            </Routes>
          </motion.div>
          {index === 0 && (
            <nav aria-label="Explore the other worlds" className="world-links">
              {pages.slice(1).map((p, i) => (
                <Link to={p.path} key={p.path}>
                  <p.icon size={21} />
                  <small>
                    0{i + 2} / {worlds[i + 1]}
                  </small>
                  <strong>{p.title}</strong>
                </Link>
              ))}
            </nav>
          )}
          <footer>
            <span>
              <CircuitBoard size={14} />
              QueryForge Engine
            </span>
            <span>
              <Layers3 size={13} /> Trie index <i /> <Zap size={13} /> Top-K
              cache
            </span>
          </footer>
        </main>
      </div>
    </div>
  );
}
export default function App() {
  return (
    <BrowserRouter>
      <Workspace>
        <Shell />
      </Workspace>
    </BrowserRouter>
  );
}
