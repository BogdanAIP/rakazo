import { useState } from "react";
import { Link } from "react-router-dom";
import { useLinkedPaperJournal } from "../lib/use-linked-paper-journal";
import { PaperOfflineReviewPanel } from "./PaperOfflineReviewPanel";

export function LinkedPaperJournalPage() {
  const [revision, setRevision] = useState(0);
  const state = useLinkedPaperJournal(revision);
  return (
    <main className="flex h-dvh min-h-0 flex-col bg-background text-foreground">
      <header className="flex shrink-0 flex-wrap items-center gap-4 border-b border-border px-4 py-3">
        <Link to="/app" className="text-sm text-muted-foreground underline">
          ← Rakazo
        </Link>
        <h1 className="text-lg font-semibold">Журнал PAPER</h1>
      </header>
      {state === "ready" ? <PaperOfflineReviewPanel /> : null}
      {state === "ready" ? (
        <iframe
          src="/linked-paper/view"
          title="Журнал виртуальной торговли"
          className="min-h-0 w-full flex-1 border-0"
        />
      ) : (
        <section className="p-4 text-sm text-muted-foreground" aria-live="polite">
          <p role="status">
            {state === "checking" ? "Проверка доступа…" : "Журнал сейчас недоступен."}
          </p>
          {state === "unavailable" ? (
            <>
              <p className="mt-2">
                Проверьте срок действия разрешения PAPER и состояние локального сервиса журнала.
              </p>
              <button
                type="button"
                className="mt-4 rounded-md border border-border px-3 py-2 text-foreground"
                onClick={() => setRevision((value) => value + 1)}
              >
                Повторить проверку
              </button>
            </>
          ) : null}
        </section>
      )}
    </main>
  );
}
