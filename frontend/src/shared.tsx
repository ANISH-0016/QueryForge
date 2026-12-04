import { useEffect, useRef } from "react";
import type { KeyboardEventHandler, ReactNode } from "react";
import {
  Search,
  X,
  Globe2,
  Braces,
  GraduationCap,
  Fingerprint,
  LoaderCircle,
  AlertCircle,
} from "lucide-react";
import { modeLabels, type Mode } from "./api";
export function Field({
  value,
  onChange,
  onKeyDown,
  placeholder = "Enter a prefix…",
  activeId,
  listId,
}: {
  value: string;
  onChange: (v: string) => void;
  onKeyDown?: KeyboardEventHandler<HTMLInputElement>;
  placeholder?: string;
  activeId?: string;
  listId?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        !e.ctrlKey &&
        !e.metaKey &&
        !(
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement ||
          e.target instanceof HTMLSelectElement
        )
      ) {
        e.preventDefault();
        ref.current?.focus();
        ref.current?.select();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return (
    <div className="query-field">
      <Search size={19} />
      <input
        ref={ref}
        aria-label="Search prefix"
        spellCheck={false}
        autoComplete="off"
        role={listId ? "combobox" : undefined}
        aria-controls={listId}
        aria-expanded={listId ? true : undefined}
        aria-autocomplete={listId ? "list" : undefined}
        aria-activedescendant={activeId}
        maxLength={128}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
      />
      {value && (
        <button
          type="button"
          className="icon-btn"
          aria-label="Clear prefix"
          onClick={() => {
            onChange("");
            ref.current?.focus();
          }}
        >
          <X size={15} />
        </button>
      )}
      <kbd>/</kbd>
    </div>
  );
}
export function ModePicker({
  value,
  onChange,
}: {
  value: Mode;
  onChange: (m: Mode) => void;
}) {
  const icons = {
    general: Globe2,
    intellicode: Braces,
    academic: GraduationCap,
    personalized: Fingerprint,
  };
  return (
    <div className="mode-picker" aria-label="Ranking mode">
      {(Object.keys(modeLabels) as Mode[]).map((mode) => {
        const Icon = icons[mode];
        return (
          <button
            type="button"
            key={mode}
            aria-pressed={mode === value}
            onClick={() => onChange(mode)}
          >
            <Icon size={15} />
            {modeLabels[mode]}
          </button>
        );
      })}
    </div>
  );
}
export function PanelTitle({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="panel-title">
      <span className="panel-icon">{icon}</span>
      <h2>{title}</h2>
      {children && <div className="title-extra">{children}</div>}
    </div>
  );
}
export function Status({
  error,
  loading,
  children,
}: {
  error?: string;
  loading?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className={"empty " + (error ? "error" : "")} role="status">
      {error ? (
        <AlertCircle />
      ) : loading ? (
        <LoaderCircle className="spin" />
      ) : (
        <Search />
      )}
      <span>{error || (loading ? "Querying the index…" : children)}</span>
    </div>
  );
}
export function Statistic({
  label,
  value,
}: {
  label: string;
  value: ReactNode;
}) {
  return (
    <div className="stat-line">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
export function MarkWord({ word, prefix }: { word: string; prefix: string }) {
  return (
    <span className="word">
      <em>{word.slice(0, prefix.length)}</em>
      {word.slice(prefix.length)}
    </span>
  );
}
