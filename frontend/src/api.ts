import { useEffect, useState } from "react";

export type Mode = "general" | "intellicode" | "academic" | "personalized";
export type Preferences = Record<string, number>;
export type Stats = {
  words: number;
  nodes: number;
  capacity: number;
  build_ms: number;
  index_bytes: number;
  max_popularity: number;
  categories: Record<string, number>;
  languages: string[];
  frameworks: string[];
  tags: string[];
};
export type Parts = { popularity: number; context: number; preference: number };
export type Item = {
  display: string;
  tags: string[];
  word: string;
  popularity: number;
  category: string;
  description: string;
  language: string;
  framework: string;
  score: number;
  breakdown?: Parts;
};
export type Results = {
  prefix: string;
  items: Item[];
  matches: number;
  nodes: number;
  entries: number;
  elapsed_us: number;
  strategy: string;
};
export type Trace = {
  events: {
    kind: string;
    path: string;
    detail: string;
    step: number;
    current_node: string;
    matches: number;
    character: string;
    complete: boolean;
    terminal: boolean;
  }[];
  subtree: { path: string; terminal: boolean; matches: number }[];
  matches: number;
  nodes: number;
  cached: string[];
};
export type BenchRow = {
  algorithm: string;
  strategy: string;
  median_us: number;
  speedup: number | null;
  entries: number;
  nodes: number;
  matches: number;
  returned: number;
  build_ms: number;
  index_bytes: number;
};
export type BenchResult = {
  size: number;
  iterations: number;
  workload: string;
  rows: BenchRow[];
};
export type Explanation = { suggestion: Item; explanation: string };
export type Load<T> = { data?: T; error?: string; loading: boolean };

const base = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
export async function request<T>(
  path: string,
  body?: string,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(base + path, {
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(30000)])
      : AbortSignal.timeout(30000),
    method: body ? "POST" : "GET",
    body,
    headers: body ? { "Content-Type": "application/json" } : undefined,
  });
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    throw new Error(
      typeof detail.detail === "string"
        ? detail.detail
        : "Request failed (HTTP " + response.status + ").",
    );
  }
  return response.json();
}

// Key each response to its request so an old result is never selectable during debounce.
export function useData<T>(
  path: string | null,
  payload?: unknown,
  delay = 120,
): Load<T> {
  const body = payload === undefined ? undefined : JSON.stringify(payload);
  const key = JSON.stringify([path, body]);
  const [state, setState] = useState<{
    key: string;
    data?: T;
    error?: string;
  }>();
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      request<T>(path, body, controller.signal)
        .then((data) => {
          if (!controller.signal.aborted) setState({ key, data });
        })
        .catch((e) => {
          if (!controller.signal.aborted)
            setState({
              key,
              error: e.message || "Unable to connect to the engine.",
            });
        });
    }, delay);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [path, key, body, delay]);
  return state?.key === key && path
    ? { ...state, loading: false }
    : { loading: !!path };
}

export const fmt = (n: number) => n.toLocaleString("en-US");
export const micros = (us: number) =>
  us < 1000 ? us.toFixed(1) + " µs" : (us / 1000).toFixed(2) + " ms";
export const modeLabels: Record<Mode, string> = {
  general: "General",
  intellicode: "IntelliCode",
  academic: "Academic",
  personalized: "Personalized",
};
