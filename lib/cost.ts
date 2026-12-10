import type { ModelInfo } from "./models";

/** Rough token estimate: ~1.3 tokens per word, minimum 1 token. */
export function estimateTokens(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words * 1.3));
}

/** Estimated USD cost of a call: input tokens + expected output tokens. */
export function estimateCost(
  model: ModelInfo,
  inputTokens: number,
  outputTokens: number,
): number {
  return (
    (inputTokens * model.inputPricePerMillion) / 1_000_000 +
    (outputTokens * model.outputPricePerMillion) / 1_000_000
  );
}

/** Expected output length grows with task complexity. */
export function expectedOutputTokens(complexity: number): number {
  if (complexity <= 3) return 150;
  if (complexity <= 6) return 300;
  return 600;
}

export interface Savings {
  chosenCost: number;
  expensiveCost: number;
  savedUsd: number;
  savedPct: number;
}

/** Savings vs. always using the most expensive model for the same prompt. */
export function computeSavings(
  chosen: ModelInfo,
  expensive: ModelInfo,
  inputTokens: number,
  outputTokens: number,
): Savings {
  const chosenCost = estimateCost(chosen, inputTokens, outputTokens);
  const expensiveCost = estimateCost(expensive, inputTokens, outputTokens);
  const savedUsd = Math.max(0, expensiveCost - chosenCost);
  const savedPct =
    expensiveCost > 0 ? (savedUsd / expensiveCost) * 100 : 0;
  return { chosenCost, expensiveCost, savedUsd, savedPct };
}

/** Format USD with enough precision for tiny per-request costs. */
export function formatUsd(n: number): string {
  if (n === 0) return "$0.00";
  if (n < 0.01) return `$${n.toFixed(5)}`;
  if (n < 1) return `$${n.toFixed(4)}`;
  return `$${n.toFixed(2)}`;
}
