import { useState } from "react";
import type { Preferences } from "./api";
type Learning = { preferences: Preferences; recent: string[] };
const key = "queryforge.learning.v1";
function empty(): Learning {
  return { preferences: Object.create(null), recent: [] };
}
function read(): Learning {
  try {
    const raw = JSON.parse(localStorage.getItem(key) || "null");
    if (!raw || !raw.preferences || !Array.isArray(raw.recent)) return empty();
    const state = empty();
    for (const [word, count] of Object.entries(raw.preferences).slice(-1000)) {
      if (
        word.length <= 128 &&
        typeof count === "number" &&
        Number.isInteger(count) &&
        count > 0
      )
        state.preferences[word] = Math.min(count, 1000000);
    }
    state.recent = raw.recent
      .filter((v: unknown) => typeof v === "string" && v.length <= 128)
      .slice(0, 8);
    return state;
  } catch {
    return empty();
  }
}
export function useLearning() {
  const [data, setData] = useState(read);
  function save(next: Learning) {
    setData(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* In-memory learning remains available. */
    }
  }
  function select(word: string) {
    const preferences = Object.assign(
      Object.create(null),
      data.preferences,
    ) as Preferences;
    const count = preferences[word] || 0;
    delete preferences[word];
    preferences[word] = Math.min(count + 1, 1000000);
    if (Object.keys(preferences).length > 1000)
      delete preferences[Object.keys(preferences)[0]];
    save({
      preferences,
      recent: [word, ...data.recent.filter((w) => w !== word)].slice(0, 8),
    });
  }
  return { ...data, select, reset: () => save(empty()) };
}
export type LearningState = ReturnType<typeof useLearning>;
