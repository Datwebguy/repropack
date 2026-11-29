import { useCallback, useEffect, useRef, useState } from "react";

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export async function api<T = any>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(path, { method: init.method ?? "GET", headers: init.body !== undefined ? { "content-type": "application/json" } : undefined, body: init.body !== undefined ? JSON.stringify(init.body) : undefined, credentials: "same-origin" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error ?? `Request failed (${res.status})`, res.status);
  return data as T;
}

/** Loads a resource from the API; optional polling while `poll(data)` returns a delay. */
export function useLoad<T>(path: string | null, poll?: (d: T) => number | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const pollRef = useRef(poll);
  pollRef.current = poll;
  const load = useCallback(async () => {
    if (!path) return null;
    try {
      const d = await api<T>(path);
      setData(d);
      setError(null);
      return d;
    } catch (e) {
      setError((e as Error).message);
      return null;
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
  }, [load]);
  return { data, error, loading, reload: load };
}
