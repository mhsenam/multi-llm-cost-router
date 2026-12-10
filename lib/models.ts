/** Candidate models the router can choose from.
 * Prices are USD per 1M tokens (public list prices at time of writing).
 * `capability` is a 1–10 score: the hardest task complexity the model can
 * handle well. `latencyMs` is a typical time-to-first-token. */

export type Provider = "openai" | "anthropic" | "mock";

export interface ModelInfo {
  id: string;
  label: string;
  provider: Provider;
  /** USD per 1M input tokens */
  inputPricePerMillion: number;
  /** USD per 1M output tokens */
  outputPricePerMillion: number;
  /** 1–10: hardest task complexity this model handles well */
  capability: number;
  /** Typical time-to-first-token, ms */
  latencyMs: number;
  /** True when this model needs a real API key (i.e. not the mock). */
  needsKey: boolean;
}

export const MODELS: ModelInfo[] = [
  {
    id: "gpt-4o-mini",
    label: "GPT-4o mini",
    provider: "openai",
    inputPricePerMillion: 0.15,
    outputPricePerMillion: 0.6,
    capability: 3,
    latencyMs: 350,
    needsKey: true,
  },
  {
    id: "claude-3-5-haiku",
    label: "Claude 3.5 Haiku",
    provider: "anthropic",
    inputPricePerMillion: 0.8,
    outputPricePerMillion: 4.0,
    capability: 5,
    latencyMs: 500,
    needsKey: true,
  },
  {
    id: "gpt-4o",
    label: "GPT-4o",
    provider: "openai",
    inputPricePerMillion: 2.5,
    outputPricePerMillion: 10.0,
    capability: 7,
    latencyMs: 900,
    needsKey: true,
  },
  {
    id: "claude-3-5-sonnet",
    label: "Claude 3.5 Sonnet",
    provider: "anthropic",
    inputPricePerMillion: 3.0,
    outputPricePerMillion: 15.0,
    capability: 9,
    latencyMs: 1200,
    needsKey: true,
  },
];

/** The most expensive candidate — the "what if you always used the best model" baseline. */
export const MOST_EXPENSIVE_MODEL: ModelInfo = MODELS.reduce((a, b) =>
  a.inputPricePerMillion + a.outputPricePerMillion >
  b.inputPricePerMillion + b.outputPricePerMillion
    ? a
    : b,
);

/** Complexity levels offered in the UI. */
export const COMPLEXITY_LEVELS = [
  { value: 2, label: "Simple", hint: "Summaries, rewrites, quick Q&A" },
  { value: 4, label: "Medium", hint: "Drafts, explanations, light code" },
  { value: 6, label: "Complex", hint: "Multi-step reasoning, real code" },
  { value: 9, label: "Expert", hint: "Hard reasoning, architecture, debugging" },
] as const;
