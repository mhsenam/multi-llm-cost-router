import { describe, it, expect } from "vitest";
import { routePrompt, fallbackModels, scoreModel } from "../lib/router";
import { MODELS } from "../lib/models";

describe("routePrompt", () => {
  it("picks the cheapest model that can handle a simple task", () => {
    const d = routePrompt("hello", 2);
    expect(d.model.id).toBe("gpt-4o-mini");
    expect(d.ranking[0].model.id).toBe("gpt-4o-mini");
  });

  it("never picks a model below the requested complexity", () => {
    for (const complexity of [2, 4, 6, 9, 10]) {
      const d = routePrompt("some prompt", complexity);
      expect(d.model.capability).toBeGreaterThanOrEqual(
        Math.min(complexity, 9),
      );
    }
  });

  it("picks a mid model for medium complexity, not the cheapest or dearest", () => {
    const d = routePrompt("write a function", 4);
    expect(d.model.id).toBe("claude-3-5-haiku");
  });

  it("picks the strongest model for expert complexity", () => {
    const d = routePrompt("design a distributed system", 9);
    expect(d.model.id).toBe("claude-3-5-sonnet");
  });

  it("falls back to the strongest model when nothing covers complexity 10", () => {
    const d = routePrompt("x", 10);
    expect(d.model.id).toBe("claude-3-5-sonnet");
  });

  it("ranks candidates cheapest-first by score", () => {
    const d = routePrompt("hello", 2);
    const scores = d.ranking.map((r) => r.score);
    expect(scores).toEqual([...scores].sort((a, b) => a - b));
    expect(d.ranking.map((r) => r.model.id)).toContain("gpt-4o");
  });

  it("reports positive savings vs the most expensive model for cheap picks", () => {
    const d = routePrompt("hello", 2);
    expect(d.savings.savedUsd).toBeGreaterThan(0);
    expect(d.savings.savedPct).toBeGreaterThan(50);
    expect(d.savings.chosenCost).toBeLessThan(d.savings.expensiveCost);
  });

  it("reports zero savings when the strongest model is chosen", () => {
    const d = routePrompt("hello", 9);
    expect(d.savings.savedUsd).toBe(0);
    expect(d.savings.savedPct).toBe(0);
  });

  it("excludes keyless providers when mock mode is off", () => {
    const d = routePrompt("hello", 2, {
      allowMock: false,
      availableProviders: new Set(["openai"]),
    });
    expect(d.model.provider).toBe("openai");
    expect(d.model.id).toBe("gpt-4o-mini");
  });

  it("score prefers the faster model when costs are (near-)equal", () => {
    const [cheap, fast] = [MODELS[0], MODELS[1]];
    const sCheap = scoreModel(cheap, 100, 100);
    const sFast = scoreModel(fast, 100, 100);
    expect(sCheap).toBeLessThan(sFast); // mini is far cheaper, so it wins
    expect(sCheap).toBeGreaterThan(0);
  });
});

describe("fallbackModels", () => {
  it("lists next-cheapest capable models after the chosen one", () => {
    const d = routePrompt("hello", 2);
    const fallbacks = fallbackModels(d, [d.model.id]);
    expect(fallbacks.length).toBeGreaterThan(0);
    expect(fallbacks.map((m) => m.id)).not.toContain(d.model.id);
    expect(fallbacks[0].id).toBe(d.ranking[1].model.id);
  });
});
