import { describe, it, expect } from "vitest";
import {
  mockResponseText,
  mockChunks,
  mockOutputTokens,
} from "../lib/mock";

describe("mock provider", () => {
  it("returns plausible text mentioning the model and prompt", () => {
    const text = mockResponseText("explain recursion", "gpt-4o-mini", 2);
    expect(text).toContain("gpt-4o-mini");
    expect(text).toContain("explain recursion");
    expect(text.length).toBeGreaterThan(100);
  });

  it("gives more detail for complex tasks", () => {
    const simple = mockResponseText("x", "gpt-4o-mini", 2);
    const expert = mockResponseText("x", "claude-3-5-sonnet", 9);
    expect(expert).toContain("step-by-step");
    expect(simple).toContain("short version");
  });

  it("streams in chunks that reassemble to the full text", () => {
    const text = mockResponseText("hello world", "gpt-4o", 6);
    expect(mockChunks(text).join("")).toBe(text);
    expect(mockChunks(text).length).toBeGreaterThan(1);
  });

  it("simulates a positive token count", () => {
    expect(mockOutputTokens("hello world foo bar")).toBeGreaterThan(0);
  });
});
