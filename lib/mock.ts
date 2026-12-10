/** Mock provider: plausible streamed text + simulated token counts.
 * Used whenever no real API key exists for the chosen model, so the app
 * runs end-to-end with zero setup (demo mode). */

export function mockResponseText(
  prompt: string,
  modelId: string,
  complexity: number,
): string {
  const topic = prompt.trim().slice(0, 120);
  const detail =
    complexity <= 3
      ? "Here's the short version:"
      : complexity <= 6
        ? "Here's a structured take on it:"
        : "Here's a detailed, step-by-step breakdown:";
  return (
    `${detail}\n\n` +
    `On "${topic}" — this is a mock response from ${modelId} (demo mode, no API key configured). ` +
    `In a real run, the router would have called ${modelId} through the Vercel AI SDK and streamed the answer back token by token.\n\n` +
    `Key points:\n` +
    `1. The router picked ${modelId} because it was the cheapest model rated for this task's complexity (${complexity}/10).\n` +
    `2. A stronger model would have cost more for the same prompt — check the savings panel.\n` +
    `3. Add OPENAI_API_KEY and/or ANTHROPIC_API_KEY to .env.local to get real answers from real models.\n\n` +
    `That's the whole idea: same answer quality tier, lower bill, every time.`
  );
}

/** Split text into word chunks for streaming, like real token streaming. */
export function mockChunks(text: string): string[] {
  const words = text.split(/(?<=\s)/);
  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += 4) {
    chunks.push(words.slice(i, i + 4).join(""));
  }
  return chunks;
}

/** Simulated output token count for a mock run. */
export function mockOutputTokens(text: string): number {
  return Math.max(1, Math.round(text.trim().split(/\s+/).length * 1.3));
}
