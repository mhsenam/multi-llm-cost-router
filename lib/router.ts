import { MODELS, type ModelInfo } from "./models";
import {
  computeSavings,
  estimateCost,
  estimateTokens,
  expectedOutputTokens,
  type Savings,
} from "./cost";

export interface RouteDecision {
  model: ModelInfo;
  /** Cheapest-first ranking of every capable model, with scores. */
  ranking: { model: ModelInfo; score: number; estimatedCost: number }[];
  inputTokens: number;
  outputTokens: number;
  savings: Savings;
  reason: string;
}

/**
 * Score a capable model: estimated cost dominates, with a small latency
 * penalty so that between two near-identically priced models the faster
 * one wins. Lower is better.
 */
export function scoreModel(
  model: ModelInfo,
  inputTokens: number,
  outputTokens: number,
): number {
  const cost = estimateCost(model, inputTokens, outputTokens);
  return cost * (1 + model.latencyMs / 20_000);
}

/**
 * Pick the cheapest model whose capability covers the requested
 * complexity. If no model covers it, fall back to the strongest model.
 * Models whose provider key is missing are excluded unless `allowMock`
 * is true (demo mode: every model is "available" via the mock provider).
 */
export function routePrompt(
  prompt: string,
  complexity: number,
  opts: { availableProviders?: Set<string>; allowMock?: boolean } = {},
): RouteDecision {
  const { availableProviders, allowMock = true } = opts;
  const inputTokens = estimateTokens(prompt);
  const outputTokens = expectedOutputTokens(complexity);

  let candidates = MODELS.filter((m) => m.capability >= complexity);
  if (candidates.length === 0) candidates = [MODELS[MODELS.length - 1]];

  // Exclude models we cannot actually call. In mock mode every model is
  // usable; with real keys only, keep models whose provider has a key.
  if (!allowMock && availableProviders) {
    const keyed = candidates.filter((m) =>
      availableProviders.has(m.provider),
    );
    if (keyed.length > 0) candidates = keyed;
  }

  const ranking = candidates
    .map((model) => ({
      model,
      estimatedCost: estimateCost(model, inputTokens, outputTokens),
      score: scoreModel(model, inputTokens, outputTokens),
    }))
    .sort((a, b) => a.score - b.score);

  const model = ranking[0].model;
  const expensive = MODELS.reduce((a, b) =>
    a.inputPricePerMillion + a.outputPricePerMillion >
    b.inputPricePerMillion + b.outputPricePerMillion
      ? a
      : b,
  );
  const savings = computeSavings(model, expensive, inputTokens, outputTokens);

  const reason =
    ranking.length === 1
      ? `${model.label} is the only model rated for complexity ${complexity}.`
      : `${model.label} is the cheapest model rated for complexity ${complexity} ` +
        `(capability ${model.capability}/10) — beating ${ranking[1].model.label} ` +
        `on estimated cost.`;

  return { model, ranking, inputTokens, outputTokens, savings, reason };
}

/** Next-cheapest capable models after `current`, for fallback on failure. */
export function fallbackModels(
  decision: RouteDecision,
  excludeIds: string[],
): ModelInfo[] {
  return decision.ranking
    .map((r) => r.model)
    .filter((m) => !excludeIds.includes(m.id));
}
