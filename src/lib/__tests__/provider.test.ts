import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getLanguageModel, MockLanguageModel } from "../provider";

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  for (const name of [
    "OLLAMA_API_KEY",
    "OLLAMA_MODEL",
    "OLLAMA_BASE_URL",
    "ANTHROPIC_API_KEY",
  ]) {
    vi.stubEnv(name, "");
  }
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

test("uses the mock when no key is set", () => {
  expect(getLanguageModel()).toBeInstanceOf(MockLanguageModel);
});

test("treats a blank key as unset", () => {
  vi.stubEnv("OLLAMA_API_KEY", "  ");
  vi.stubEnv("ANTHROPIC_API_KEY", "  ");
  expect(getLanguageModel()).toBeInstanceOf(MockLanguageModel);
});

test("uses Claude when only the Anthropic key is set", () => {
  vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
  expect(getLanguageModel().modelId).toMatch(/^claude-/);
});

test("prefers Ollama when both keys are set", () => {
  vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
  vi.stubEnv("OLLAMA_API_KEY", "test-key");
  expect(getLanguageModel().modelId).toBe("gpt-oss:120b");
});

test("uses OLLAMA_MODEL when set", () => {
  vi.stubEnv("OLLAMA_API_KEY", "test-key");
  vi.stubEnv("OLLAMA_MODEL", "some-model");
  expect(getLanguageModel().modelId).toBe("some-model");
});
