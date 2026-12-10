"use client";

import { useCallback, useEffect, useState } from "react";
import SavingsPanel, { type SavingsData } from "@/components/SavingsPanel";
import { COMPLEXITY_LEVELS } from "@/lib/models";
import { formatUsd } from "@/lib/cost";

interface HistoryEntry {
  at: string;
  prompt: string;
  model: string;
  complexity: number;
  costUsd: number;
  savedUsd: number;
  mock: boolean;
}

interface Stats {
  requests: number;
  totalCostUsd: number;
  totalSavedUsd: number;
  history: HistoryEntry[];
  demoMode: boolean;
  redis: boolean;
  providers: string[];
}

const EXAMPLES = [
  "Summarize this in one sentence: the router picks the cheapest capable model.",
  "Write a TypeScript function that retries a failed fetch with exponential backoff.",
  "Design a rate-limiting strategy for a multi-tenant API with per-customer quotas and burst handling.",
];

export default function Home() {
  const [prompt, setPrompt] = useState("");
  const [complexity, setComplexity] = useState(4);
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState("");
  const [savings, setSavings] = useState<SavingsData | null>(null);
  const [error, setError] = useState("");
  const [stats, setStats] = useState<Stats | null>(null);
  const [statsError, setStatsError] = useState(false);

  const loadStats = useCallback(async () => {
    try {
      const res = await fetch("/api/stats");
      if (!res.ok) throw new Error("stats failed");
      setStats((await res.json()) as Stats);
    } catch {
      setStatsError(true);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!prompt.trim() || loading) return;
    setLoading(true);
    setError("");
    setAnswer("");
    setSavings(null);
    try {
      const res = await fetch("/api/route", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, complexity, simulateFailure }),
      });
      if (!res.ok || !res.body) {
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(data.error ?? `Request failed (${res.status}).`);
      }
      const h = res.headers;
      setSavings({
        modelLabel: h.get("X-Model-Label") ?? h.get("X-Model") ?? "unknown",
        provider: h.get("X-Provider") ?? "mock",
        mock: h.get("X-Mock") === "1",
        fallbackFrom: h.get("X-Fallback-From") ?? "",
        costUsd: Number(h.get("X-Cost-Usd") ?? 0),
        expensiveCostUsd: Number(h.get("X-Expensive-Cost-Usd") ?? 0),
        savedUsd: Number(h.get("X-Saved-Usd") ?? 0),
        savedPct: Number(h.get("X-Saved-Pct") ?? 0),
        inputTokens: Number(h.get("X-Input-Tokens") ?? 0),
        outputTokens: Number(h.get("X-Output-Tokens") ?? 0),
        reason: decodeURIComponent(h.get("X-Reason") ?? ""),
      });
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        setAnswer((prev) => prev + decoder.decode(value, { stream: true }));
      }
      await loadStats();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  const level = COMPLEXITY_LEVELS.find((l) => l.value === complexity);

  return (
    <main>
      <h1>Multi-LLM Cost Router</h1>
      <p className="lede">
        Routes each prompt to the cheapest model that can handle it — and shows
        the savings live.{" "}
        {stats?.demoMode && (
          <span className="badge">demo mode — no API key, mock provider</span>
        )}
        {stats && !stats.demoMode && (
          <span className="badge live">
            live · {stats.providers.join(" + ")}
          </span>
        )}
      </p>

      {error && <div className="error">{error}</div>}

      <form className="card" onSubmit={handleSubmit}>
        <label htmlFor="prompt">Your prompt</label>
        <textarea
          id="prompt"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Ask anything — e.g. explain recursion, draft an email, debug some code…"
        />
        <div className="row">
          <div>
            <label htmlFor="complexity">Task complexity</label>
            <select
              id="complexity"
              value={complexity}
              onChange={(e) => setComplexity(Number(e.target.value))}
            >
              {COMPLEXITY_LEVELS.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label} — {l.hint}
                </option>
              ))}
            </select>
          </div>
          <label className="check">
            <input
              type="checkbox"
              checked={simulateFailure}
              onChange={(e) => setSimulateFailure(e.target.checked)}
            />
            Simulate first-model failure (tests fallback)
          </label>
          <button className="primary" type="submit" disabled={loading || !prompt.trim()}>
            {loading ? "Routing & streaming…" : "Route & run"}
          </button>
        </div>
        <p className="hint">
          Try:{" "}
          {EXAMPLES.map((ex, i) => (
            <span key={ex}>
              {i > 0 && " · "}
              <a
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  setPrompt(ex);
                  setComplexity(i === 0 ? 2 : i === 1 ? 4 : 9);
                }}
              >
                {i === 0 ? "simple" : i === 1 ? "medium" : "expert"}
              </a>
            </span>
          ))}
        </p>
      </form>

      {savings && <SavingsPanel data={savings} />}

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Answer</h2>
        {answer ? (
          <pre className="answer">{answer}</pre>
        ) : loading ? (
          <p className="empty">Streaming…</p>
        ) : (
          <p className="empty">
            No answer yet — send a prompt and the routed model&apos;s streamed
            reply will appear here.
          </p>
        )}
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Session totals</h2>
        {statsError ? (
          <p className="empty">Couldn&apos;t load totals.</p>
        ) : !stats ? (
          <p className="empty">Loading totals…</p>
        ) : (
          <>
            <div className="stats">
              <div className="stat">
                <b>{stats.requests}</b>
                <span>routed prompts</span>
              </div>
              <div className="stat">
                <b>{formatUsd(stats.totalCostUsd)}</b>
                <span>total estimated spend</span>
              </div>
              <div className="stat">
                <b style={{ color: "var(--green)" }}>
                  {formatUsd(stats.totalSavedUsd)}
                </b>
                <span>total saved vs. most expensive model</span>
              </div>
              <div className="stat">
                <b>{stats.redis ? "Redis" : "In-memory"}</b>
                <span>history store</span>
              </div>
            </div>
            {stats.history.length === 0 ? (
              <p className="empty">
                No routing history yet — your runs will show up here with the
                model picked, cost, and savings for each.
              </p>
            ) : (
              <table className="history">
                <thead>
                  <tr>
                    <th>Prompt</th>
                    <th>Model</th>
                    <th>Cost</th>
                    <th>Saved</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.history.map((h, i) => (
                    <tr key={`${h.at}-${i}`}>
                      <td>{h.prompt}</td>
                      <td>
                        {h.model}
                        {h.mock ? " (mock)" : ""}
                      </td>
                      <td className="num">{formatUsd(h.costUsd)}</td>
                      <td className="num">{formatUsd(h.savedUsd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}
      </div>

      <footer>
        {level && (
          <>
            Complexity {complexity}/10 ({level.label}): the router only
            considers models rated {complexity} or higher, then picks the
            cheapest.{" "}
          </>
        )}
        Prices are public list prices per 1M tokens; costs are estimates.
      </footer>
    </main>
  );
}
