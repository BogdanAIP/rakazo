import { useEffect, useState } from "react";

declare const __RAKAZO_LINKED_PAPER__: boolean;

// Defined by Vite only when this local deployment opts into its loopback gateway.
export const linkedPaperModeEnabled =
  typeof __RAKAZO_LINKED_PAPER__ !== "undefined" && __RAKAZO_LINKED_PAPER__;

export function linkedPaperSignInDestination(next: string | null): string | null {
  return linkedPaperModeEnabled && next === "/app/paper-journal" ? next : null;
}

export function useLinkedPaperJournal(revision = 0, enabled = linkedPaperModeEnabled) {
  const [state, setState] = useState<"checking" | "ready" | "unavailable">(
    enabled ? "checking" : "unavailable",
  );
  useEffect(() => {
    if (!enabled) return;
    let mounted = true;
    setState("checking");
    const controller = new AbortController();
    void fetch("/linked-paper/status", {
      credentials: "same-origin",
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => response.ok && (await response.json()).available === true)
      .then((available) => {
        if (mounted) setState(available ? "ready" : "unavailable");
      })
      .catch(() => {
        if (mounted) setState("unavailable");
      });
    return () => {
      mounted = false;
      controller.abort();
    };
  }, [enabled, revision]);
  return enabled ? state : "unavailable";
}
