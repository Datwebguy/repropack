import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "./api.js";

export function useLoad<T>(path: string | null, deps: unknown[] = [], poll?: (d: T) => number | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const pollRef = useRef(poll);
  pollRef.current = poll;
  const load = useCallback(async () => {
    if (!path) return;
    try {
      const d = await api<T>(path);
      setData(d);
      setError(null);
      return d;
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [path]);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let dead = false;
    setLoading(true);
    const tick = async () => {
      const d = await load();
      const ms = d && pollRef.current ? pollRef.current(d) : null;
      if (!dead && ms) timer = setTimeout(tick, ms);
    };
    void tick();
    return () => {
      dead = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, ...deps]);
  return { data, error, loading, reload: load };
}

export const Sev = ({ s }: { s: string }) => <span className={`sev ${s}`}>{s === "info" ? "Info" : s}</span>;

export const Basis = ({ b }: { b: string }) => <span className="basis" title="How this is known: observed = directly collected; correlated = linked by a deterministic rule; inferred = hypothesis; suggested = proposed action; unknown/unavailable = not collected or not connected">{b}</span>;

export function State({ loading, error, empty, emptyTitle, emptyText, children }: { loading: boolean; error: string | null; empty?: boolean; emptyTitle?: string; emptyText?: ReactNode; children: ReactNode }) {
  if (error) return <div className="callout warn err" role="alert">{error}</div>;
  if (loading) return <div className="empty" role="status">Loading…</div>;
  if (empty) return <div className="empty"><b>{emptyTitle}</b>{emptyText}</div>;
  return <>{children}</>;
}

export function Panel({ title, actions, children, flush }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; flush?: boolean }) {
  return (
    <section className="panel">
      {title ? (
        <div className="ph">
          <h2 style={{ margin: 0 }}>{title}</h2>
          <div className="row">{actions}</div>
        </div>
      ) : null}
      <div className={flush ? "" : "pb"}>{children}</div>
    </section>
  );
}

export function CopyBox({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <div style={{ position: "relative" }}>
      <pre className="code">{text}</pre>
      <button style={{ position: "absolute", right: 6, top: 6 }} onClick={() => navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); })}>
        {done ? "Copied" : "Copy"}
      </button>
    </div>
  );
}
