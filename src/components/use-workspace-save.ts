"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { WorkspaceData } from "../lib/workspace";

export function useWorkspaceSave(data: WorkspaceData, initialVersion: number) {
  const version = useRef(initialVersion);
  const saved = useRef(JSON.stringify(data));
  const latest = useRef(JSON.stringify(data));
  const running = useRef(false);
  const blocked = useRef(false);
  const [status, setStatus] = useState<"Saved" | "Saving" | "Error" | "Conflict">("Saved");
  const flush = useCallback(async () => {
    if (running.current || blocked.current) return false;
    running.current = true;
    try {
      while (saved.current !== latest.current) {
        const body = latest.current;
        setStatus("Saving");
        const response = await fetch("/api/workspace", { method: "PUT", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ version: version.current, data: JSON.parse(body) }) });
        if (response.status === 409) { blocked.current = true; setStatus("Conflict"); return false; }
        if (!response.ok) throw new Error();
        const result = await response.json();
        version.current = result.version; saved.current = body;
      }
      setStatus("Saved"); return true;
    } catch { blocked.current = true; setStatus("Error"); return false; }
    finally { running.current = false; }
  }, []);
  useEffect(() => {
    latest.current = JSON.stringify(data);
    if (blocked.current) return;
    if (latest.current === saved.current) {
      if (!running.current) void Promise.resolve().then(() => setStatus("Saved"));
      return;
    }
    void Promise.resolve().then(() => setStatus("Saving"));
    const timer = window.setTimeout(() => { void flush(); }, 500);
    return () => window.clearTimeout(timer);
  }, [data, flush]);
  useEffect(() => {
    function warn(event: BeforeUnloadEvent) {
      if (latest.current !== saved.current) { event.preventDefault(); event.returnValue = ""; }
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);
  function retry() { blocked.current = false; void flush(); }
  return { status, retry, flush };
}
