import { describe, it, expect } from "vitest";
import {
  estimateTokens,
  estimateCost,
  expectedOutputTokens,
  computeSavings,
  formatUsd,
} from "../lib/cost";
import { MODELS } from "../lib/models";

const mini = MODELS[0]; // gpt-4o-mini: $0.15 / $0.60 per 1M
const sonnet = MODELS[MODELS.length - 1]; // claude-3-5-sonnet: $3 / $15 per 1M

describe("estimateTokens", () => {
  it("estimates ~1.3 tokens per word", () => {
    expect(estimateTokens("one two three four")).toBe(5); // 4 words * 1.3
  });
  it("never returns zero", () => {
    expect(estimateTokens("")).toBe(1);
    expect(estimateTokens("   ")).toBe(1);
  });
});

describe("estimateCost", () => {
  it("charges input and output at their own rates", () => {
    // 1M in + 1M out on mini = $0.15 + $0.60
    expect(estimateCost(mini, 1_000_000, 1_000_000)).toBeCloseTo(0.75);
    // 1M in + 1M out on sonnet = $3 + $15
    expect(estimateCost(sonnet, 1_000_000, 1_000_000)).toBeCloseTo(18);
  });
  it("is zero for zero tokens", () => {
    expect(estimateCost(mini, 0, 0)).toBe(0);
  });
});

describe("expectedOutputTokens", () => {
  it("grows with complexity", () => {
    expect(expectedOutputTokens(2)).toBeLessThan(expectedOutputTokens(5));
    expect(expectedOutputTokens(5)).toBeLessThan(expectedOutputTokens(9));
  });
});

describe("computeSavings", () => {
  it("computes dollars and percent saved vs the expensive model", () => {
    const s = computeSavings(mini, sonnet, 1_000, 500);
    const expensive = estimateCost(sonnet, 1_000, 500);
    const cheap = estimateCost(mini, 1_000, 500);
    expect(s.expensiveCost).toBeCloseTo(expensive);
    expect(s.chosenCost).toBeCloseTo(cheap);
    expect(s.savedUsd).toBeCloseTo(expensive - cheap);
    expect(s.savedPct).toBeCloseTo(
      ((expensive - cheap) / expensive) * 100,
    );
  });
  it("never reports negative savings", () => {
    const s = computeSavings(sonnet, mini, 100, 100);
    expect(s.savedUsd).toBe(0);
    expect(s.savedPct).toBe(0);
  });
});

describe("formatUsd", () => {
  it("keeps precision for tiny per-request costs", () => {
    expect(formatUsd(0)).toBe("$0.00");
    expect(formatUsd(0.00012)).toBe("$0.00012");
    expect(formatUsd(0.05)).toBe("$0.0500");
    expect(formatUsd(2.5)).toBe("$2.50");
  });
});
