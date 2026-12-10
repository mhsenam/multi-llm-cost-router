import { NextResponse } from "next/server";
import { routePrompt, fallbackModels } from "@/lib/router";
import { MOST_EXPENSIVE_MODEL } from "@/lib/models";
import { estimateCost, expectedOutputTokens } from "@/lib/cost";
import { mockChunks, mockOutputTokens, mockResponseText } from "@/lib/mock";
import { hasKeyFor, streamRealModel, availableProviders } from "@/lib/providers";
import { recordRun } from "@/lib/cache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteBody {
  prompt?: unknown;
  complexity?: unknown;
  simulateFailure?: unknown;
}

/** Stream text chunks with a small delay, like real token streaming. */
function mockStream(text: string): ReadableStream<string> {
  const chunks = mockChunks(text);
  return new ReadableStream<string>({
    async start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(chunk);
        await new Promise((r) => setTimeout(r, 25));
      }
      controller.close();
    },
  });
}

export async function POST(req: Request) {
  let body: RouteBody;
  try {
    body = (await req.json()) as RouteBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  const complexity =
    typeof body.complexity === "number" && body.complexity >= 1 && body.complexity <= 10
      ? Math.round(body.complexity)
      : 4;
  const simulateFailure = body.simulateFailure === true;

  if (!prompt) {
    return NextResponse.json({ error: "Prompt is required." }, { status: 400 });
  }

  // Demo mode = no real keys at all. Mock is always allowed as a fallback
  // for a model whose key is missing, so the app works with zero setup.
  const decision = routePrompt(prompt, complexity, {
    availableProviders: availableProviders(),
    allowMock: true,
  });
  const candidates = fallbackModels(decision, []);

  const tried: string[] = [];
  let lastError: unknown = null;

  for (const model of candidates) {
    tried.push(model.id);
    const isMock = !hasKeyFor(model);
    const forceFail = simulateFailure && tried.length === 1;

    try {
      if (forceFail) throw new Error("Simulated failure (demo toggle).");

      const text = isMock
        ? mockResponseText(prompt, model.id, complexity)
        : null;
      const source: ReadableStream<string> = isMock
        ? mockStream(text!)
        : await streamRealModel(model, prompt);

      const inputTokens = decision.inputTokens;
      const expectedOut = expectedOutputTokens(complexity);
      const expensiveCost = estimateCost(
        MOST_EXPENSIVE_MODEL,
        inputTokens,
        expectedOut,
      );
      const chosenCost = estimateCost(model, inputTokens, expectedOut);
      const savedUsd = Math.max(0, expensiveCost - chosenCost);
      const savedPct =
        expensiveCost > 0 ? (savedUsd / expensiveCost) * 100 : 0;

      // Wrap the source stream so we can record the run once it finishes.
      let streamedText = "";
      const recording = new ReadableStream<string>({
        async start(controller) {
          try {
            const reader = source.getReader();
            for (;;) {
              const { done, value } = await reader.read();
              if (done) break;
              if (typeof value === "string") {
                streamedText += value;
                controller.enqueue(value);
              }
            }
            controller.close();
          } catch (err) {
            controller.error(err);
            return;
          }
          const actualOut = isMock
            ? mockOutputTokens(streamedText)
            : Math.max(1, Math.round(streamedText.split(/\s+/).length * 1.3));
          const actualCost = estimateCost(model, inputTokens, actualOut);
          const actualSaved = Math.max(
            0,
            estimateCost(MOST_EXPENSIVE_MODEL, inputTokens, actualOut) -
              actualCost,
          );
          await recordRun({
            at: new Date().toISOString(),
            prompt: prompt.slice(0, 140),
            model: model.id,
            complexity,
            costUsd: actualCost,
            savedUsd: actualSaved,
            mock: isMock,
          });
        },
      });

      return new Response(recording, {
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "X-Model": model.id,
          "X-Model-Label": model.label,
          "X-Provider": isMock ? "mock" : model.provider,
          "X-Mock": isMock ? "1" : "0",
          "X-Input-Tokens": String(inputTokens),
          "X-Output-Tokens": String(expectedOut),
          "X-Cost-Usd": String(chosenCost),
          "X-Expensive-Cost-Usd": String(expensiveCost),
          "X-Saved-Usd": String(savedUsd),
          "X-Saved-Pct": String(savedPct),
          "X-Fallback-From": tried.length > 1 ? tried[0] : "",
          "X-Reason": encodeURIComponent(decision.reason),
        },
      });
    } catch (err) {
      lastError = err;
      // Fall through to the next-cheapest capable model.
      continue;
    }
  }

  console.error("All models failed:", lastError);
  return NextResponse.json(
    {
      error:
        "All capable models failed. Check your API keys, or try again — the mock provider needs no key.",
      tried,
    },
    { status: 502 },
  );
}
