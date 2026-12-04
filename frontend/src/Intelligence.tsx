import { useWorkspace } from "./workspace";
import { useState } from "react";
import {
  BrainCircuit,
  Check,
  Fingerprint,
  ListOrdered,
  RotateCcw,
  Scale,
} from "lucide-react";
import {
  useData,
  modeLabels,
  fmt,
  type Explanation,
  type Results,
  type Mode,
} from "./api";
import type { LearningState } from "./learning";
import { Field, MarkWord, PanelTitle, Statistic, Status } from "./shared";
import { Button } from "./components/ui/button";

export function Intelligence({ learning }: { learning: LearningState }) {
  const workspace = useWorkspace();
  const [prefix, setPrefix] = workspace.prefix;
  const [sharedMode, setMode] = workspace.mode;
  const mode = sharedMode === "general" ? "personalized" : sharedMode;
  const [before, setBefore] = useState<{
    prefix: string;
    mode: Mode;
    word: string;
    position: number;
  }>();
  const [word, setWord] = useState(""),
    [message, setMessage] = useState("");
  const body = { prefix, mode, limit: 6, preferences: learning.preferences };
  const baseline = useData<Results>(
    prefix.trim()
      ? "/api/autocomplete?" + new URLSearchParams({ prefix, limit: "6" })
      : null,
  );
  const adaptive = useData<Results>(
    prefix.trim() ? "/api/intelligence/rank" : null,
    body,
  );
  const explained = useData<Explanation>(word ? "/api/ranking/explain" : null, {
    ...body,
    compare_word: adaptive.data?.items.find((i) => i.word !== word)?.word || "",
    word,
  });
  return (
    <div className="column">
      <section className="panel padded">
        <PanelTitle icon={<Scale />} title="Ranking comparison">
          <Button
            variant="outline"
            onClick={() => {
              learning.reset();
              setBefore(undefined);
              setMessage("Learning history cleared.");
            }}
          >
            <RotateCcw size={14} />
            Reset learning
          </Button>
        </PanelTitle>
        <div className="compare-control">
          <Field
            value={prefix}
            onChange={(v) => {
              setPrefix(v);
              setWord("");
              setMessage("");
            }}
          />
          <select
            aria-label="Adaptive ranking mode"
            value={mode}
            onChange={(e) => setMode(e.target.value as Mode)}
          >
            {["personalized", "academic", "intellicode"].map((m) => (
              <option key={m} value={m}>
                {modeLabels[m as Mode]}
              </option>
            ))}
          </select>
        </div>
        <p>
          Choose a word to teach the engine, or inspect the score behind its
          position.
        </p>
        <div className="feedback" role="status">
          {message}{" "}
          {before &&
            before.prefix === prefix &&
            before.mode === mode &&
            adaptive.data && (
              <span>
                {before.word} moved from rank {before.position} to{" "}
                {adaptive.data.items.some((i) => i.word === before.word)
                  ? adaptive.data.items.findIndex(
                      (i) => i.word === before.word,
                    ) + 1
                  : "outside the top six"}
                .
              </span>
            )}
        </div>
      </section>
      <div className="spectrum-key" aria-label="Weighted score legend">
        <span>Signal components</span>
        <i />
        Popularity
        <i />
        Context
        <i />
        Preference
      </div>
      <div className="compare-grid">
        {[
          { name: "Global ranking", load: baseline, icon: <ListOrdered /> },
          {
            name: modeLabels[mode] + " ranking",
            load: adaptive,
            icon: <Fingerprint />,
          },
        ].map((col, index) => (
          <section className="panel" key={index}>
            <div className="padded">
              <PanelTitle title={col.name} icon={col.icon} />
            </div>
            {col.load.data?.items.length ? (
              col.load.data.items.map((item, i) => (
                <div className="lab-row" key={item.word}>
                  <span className="row-no">{i + 1}</span>
                  <MarkWord
                    word={item.display || item.word}
                    prefix={col.load.data!.prefix}
                  />
                  <small>
                    {index ? item.score.toFixed(3) : fmt(item.popularity)}
                  </small>
                  {index === 1 && item.breakdown && (
                    <span
                      className="spectrum"
                      aria-label={"Weighted score " + item.score.toFixed(3)}
                      title={
                        "Popularity " +
                        item.breakdown.popularity.toFixed(3) +
                        " · Context " +
                        item.breakdown.context.toFixed(3) +
                        " · Preference " +
                        item.breakdown.preference.toFixed(3)
                      }
                    >
                      {Object.entries(item.breakdown).map(([factor, value]) => (
                        <i
                          key={factor}
                          className={factor}
                          style={{ width: 100 * value + "%" }}
                        />
                      ))}
                    </span>
                  )}
                  {index === 1 && (
                    <>
                      <button
                        aria-label={"Learn " + item.word}
                        title={"Learn " + item.word}
                        className="icon-btn"
                        onClick={() => {
                          setBefore({
                            prefix,
                            mode,
                            word: item.word,
                            position: i + 1,
                          });
                          learning.select(item.word);
                          setMessage(
                            "Recorded a selection for " + item.word + ".",
                          );
                          setWord(item.word);
                        }}
                      >
                        <Check size={15} />
                      </button>
                      <button
                        aria-label={"Explain " + item.word}
                        title="Explain my ranking"
                        className="icon-btn"
                        onClick={() => setWord(item.word)}
                      >
                        <BrainCircuit size={16} />
                      </button>
                    </>
                  )}
                </div>
              ))
            ) : (
              <Status loading={col.load.loading} error={col.load.error}>
                {prefix ? "No matching words." : "Enter a prefix."}
              </Status>
            )}
          </section>
        ))}
      </div>
      <section className="panel padded">
        <PanelTitle icon={<BrainCircuit />} title="Explain my ranking" />
        {!word ? (
          <p>
            Use the explanation icon beside a ranked word to inspect its
            weighted score.
          </p>
        ) : explained.data ? (
          <>
            <p>{explained.data.explanation}</p>
            {Object.entries(explained.data.suggestion.breakdown || {}).map(
              ([k, v]) => (
                <div key={k} className="signal-channel">
                  <Statistic label={k} value={v.toFixed(4)} />
                  <meter
                    aria-label={k + " contribution"}
                    min={0}
                    max={1}
                    value={v}
                  />
                </div>
              ),
            )}
          </>
        ) : (
          <Status loading={explained.loading} error={explained.error} />
        )}
        <div className="formula">
          0.5 × normalized popularity + 0.3 × context + 0.2 × preference
        </div>
      </section>
    </div>
  );
}
