import { formatUsd } from "@/lib/cost";

export interface SavingsData {
  modelLabel: string;
  provider: string;
  mock: boolean;
  fallbackFrom: string;
  costUsd: number;
  expensiveCostUsd: number;
  savedUsd: number;
  savedPct: number;
  inputTokens: number;
  outputTokens: number;
  reason: string;
}

export default function SavingsPanel({ data }: { data: SavingsData }) {
  return (
    <div className="card" aria-live="polite">
      <h2 style={{ marginTop: 0 }}>Savings — live</h2>
      <div className="stats">
        <div className="stat">
          <b>{data.modelLabel}</b>
          <span>
            chosen model{" "}
            {data.mock ? (
              <span className="badge">mock · demo</span>
            ) : (
              <span className="badge live">{data.provider} · live</span>
            )}
          </span>
        </div>
        <div className="stat">
          <b>{formatUsd(data.costUsd)}</b>
          <span>
            estimated cost ({data.inputTokens} in / ~{data.outputTokens} out
            tokens)
          </span>
        </div>
        <div className="stat">
          <b>{formatUsd(data.expensiveCostUsd)}</b>
          <span>most expensive model would have cost</span>
        </div>
        <div className="stat">
          <b style={{ color: "var(--green)" }}>
            {formatUsd(data.savedUsd)} ({data.savedPct.toFixed(0)}%)
          </b>
          <span>saved on this prompt</span>
        </div>
      </div>
      <p className="hint" style={{ marginBottom: 0 }}>
        {data.reason}
        {data.fallbackFrom && (
          <>
            {" "}
            Fallback: {data.fallbackFrom} failed, so the router moved to the
            next-cheapest model.
          </>
        )}
      </p>
    </div>
  );
}
