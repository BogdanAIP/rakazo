import { useEffect, useState } from "react";

type OfflineReview =
  | { state: "no_record"; reviewPending: false }
  | {
      state: "stopping" | "offline" | "resumed_review_pending";
      stoppedAtUtc: string;
      resumedAtUtc: string | null;
      durationSeconds: number;
      reviewPending: true;
      stopTargetReview: "not_verified";
      fundingReview: "required";
      syntheticFills: false;
      mayAuthorizeEntries: false;
      accounts?: Array<{
        strategy: string;
        sessionStatus: "active" | "paused";
        phase: string;
        pendingOrders: number | null;
        protectivePlans: number | null;
      }>;
      accountsStatus?: "unavailable";
      marketReviews?: Array<{
        strategy: string;
        instrument: string;
        status:
          | "history_incomplete"
          | "no_threshold_observed"
          | "stop_possible"
          | "target_possible"
          | "both_possible"
          | "window_ambiguous";
        barsReviewed: number;
        executionVerified: false;
        fundingReviewRequired: true;
        newEntriesAuthorized: false;
      }>;
      marketReviewStatus?: "unavailable" | "awaiting_restart";
    };
type View =
  | { status: "loading" }
  | { status: "unavailable" }
  | { status: "ready"; data: OfflineReview };

function valid(value: unknown): value is OfflineReview {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  if (v.state === "no_record") return v.reviewPending === false;
  return (
    ["stopping", "offline", "resumed_review_pending"].includes(String(v.state)) &&
    typeof v.stoppedAtUtc === "string" &&
    (v.resumedAtUtc === null || typeof v.resumedAtUtc === "string") &&
    typeof v.durationSeconds === "number" &&
    v.durationSeconds >= 0 &&
    v.reviewPending === true &&
    v.stopTargetReview === "not_verified" &&
    v.fundingReview === "required" &&
    v.syntheticFills === false &&
    v.mayAuthorizeEntries === false
  );
}

export function PaperOfflineReviewPanel() {
  const [view, setView] = useState<View>({ status: "loading" });
  useEffect(() => {
    let active = true;
    const read = async () => {
      try {
        const response = await fetch("/linked-paper/offline-review", {
          credentials: "same-origin",
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Offline status not available");
        const data: unknown = await response.json();
        if (!valid(data)) throw new Error("Invalid offline status");
        if (active) setView({ status: "ready", data });
      } catch {
        if (active) setView({ status: "unavailable" });
      }
    };
    void read();
    const interval = window.setInterval(() => void read(), 600_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  if (view.status === "loading") return null;
  if (view.status === "unavailable")
    return (
      <aside
        className="shrink-0 border-b border-border px-4 py-2 text-sm text-muted-foreground"
        role="status"
      >
        Сведения о восстановлении PAPER пока недоступны. Это не подтверждает безопасность позиций.
      </aside>
    );
  if (view.data.state === "no_record")
    return (
      <aside
        className="shrink-0 border-b border-border px-4 py-2 text-sm text-muted-foreground"
        role="status"
      >
        Записанного периода офлайн нет. Это не подтверждает отсутствие пропущенных событий.
      </aside>
    );

  const data = view.data;
  const minutes = Math.ceil(data.durationSeconds / 60);
  const until = data.resumedAtUtc
    ? new Date(data.resumedAtUtc).toLocaleString("ru-RU")
    : "до сих пор";
  return (
    <aside
      className="shrink-0 border-b border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm"
      role="status"
      aria-live="polite"
    >
      <p className="font-semibold">
        PAPER: обнаружен период без локального исполнения — {minutes} мин.
      </p>
      <p className="mt-1">
        С {new Date(data.stoppedAtUtc).toLocaleString("ru-RU")} по {until}. Исторические стопы и
        цели не подтверждены. Funding требует сверки.
      </p>
      <p className="mt-1 text-muted-foreground">
        Новые сделки не разрешены этой проверкой. Пропущенные исполнения не создаются задним числом.
      </p>
      {data.marketReviews?.length ? (
        <div className="mt-2">
          <p className="font-semibold">Проверка закрытых H1-свечей за период офлайн:</p>
          <ul className="mt-1 list-disc pl-5">
            {data.marketReviews.map((item) => {
              const explanation = {
                history_incomplete: "история неполная, ничего не подтверждено",
                no_threshold_observed:
                  "пересечений уровней в имеющихся закрытых свечах не обнаружено",
                stop_possible: "возможно пересечение стопа",
                target_possible: "возможно достижение цели",
                both_possible: "стоп и цель внутри одной свечи — порядок неизвестен",
                window_ambiguous: "пересечение на границе периода — время неизвестно",
              }[item.status];
              return (
                <li key={item.strategy + item.instrument}>
                  {item.strategy}, {item.instrument}: {explanation}; проверено свечей:{" "}
                  {item.barsReviewed}. Исполнение не подтверждено.
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <p className="mt-1 text-muted-foreground">
          Исторические свечи ещё не проверены или открытых позиций в доступных данных нет.
        </p>
      )}
      {data.accounts?.length ? (
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1" aria-label="Состояние PAPER-счетов">
          {data.accounts.map((account) => (
            <li key={account.strategy}>
              <strong>{account.strategy}</strong>:{" "}
              {account.sessionStatus === "paused" ? "приостановлен" : "активен"}
              {account.phase === "protection_only" ? " (только защита)" : ""}; планов защиты:{" "}
              {account.protectivePlans ?? "неизвестно"}; ожидающих заявок:{" "}
              {account.pendingOrders ?? "неизвестно"}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-muted-foreground">
          Состояние отдельных счетов здесь не подтверждено; смотри актуальный журнал.
        </p>
      )}
    </aside>
  );
}
