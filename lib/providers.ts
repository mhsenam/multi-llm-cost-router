import { streamText, type LanguageModel } from "ai";
import { openai } from "@ai-sdk/openai";
import { anthropic } from "@ai-sdk/anthropic";
import type { ModelInfo } from "./models";

/** Which real providers have keys configured in this environment. */
export function availableProviders(): Set<string> {
  const s = new Set<string>();
  if (process.env.OPENAI_API_KEY) s.add("openai");
  if (process.env.ANTHROPIC_API_KEY) s.add("anthropic");
  return s;
}

/** True when the chosen model can be called for real (its key is set). */
export function hasKeyFor(model: ModelInfo): boolean {
  if (model.provider === "openai") return Boolean(process.env.OPENAI_API_KEY);
  if (model.provider === "anthropic")
    return Boolean(process.env.ANTHROPIC_API_KEY);
  return false;
}

function realModel(model: ModelInfo): LanguageModel {
  if (model.provider === "openai") return openai(model.id);
  return anthropic(model.id);
}

/**
 * Stream a real model response via the Vercel AI SDK.
 * Throws on provider failure so the caller can fall back to the next model.
 */
export async function streamRealModel(
  model: ModelInfo,
  prompt: string,
): Promise<ReadableStream<string>> {
  const result = streamText({ model: realModel(model), prompt });
  // Throws if the provider rejects the request (bad key, overload, ...).
  return result.textStream as unknown as ReadableStream<string>;
}
