import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useLocation } from "react-router-dom";
import type { Item, Mode } from "./api";

function useWorkspaceState() {
  const { search } = useLocation();
  const initial = new URLSearchParams(search).get("prefix")?.slice(0, 128);
  const prefix = useState(initial ?? "re");
  const setPrefix = prefix[1];
  useEffect(() => {
    if (initial !== undefined) setPrefix(initial);
  }, [initial, setPrefix]);
  return {
    prefix,
    mode: useState<Mode>("general"),
    selected: useState<Item>(),
    history: useState<string[]>([]),
    size: useState("full"),
    limit: useState(6),
    iterations: useState(20),
    workload: useState("top-k"),
    selection: useState("both"),
  };
}
const Context = createContext<ReturnType<typeof useWorkspaceState> | null>(
  null,
);
export function Workspace({ children }: { children: ReactNode }) {
  return (
    <Context.Provider value={useWorkspaceState()}>{children}</Context.Provider>
  );
}
export function useWorkspace() {
  const state = useContext(Context);
  if (!state) throw Error("Workspace provider is required");
  return state;
}
