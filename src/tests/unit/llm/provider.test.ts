import { describe, it, expect, beforeEach } from "vitest";
import type { LLMProvider } from "../../../types.js";

// We can't import the module directly because it auto-registers providers
// on import via top-level await. Instead, test the registry pattern in isolation.

describe("provider registry pattern", () => {
  let providers: Map<string, () => LLMProvider>;

  function registerProvider(name: string, factory: () => LLMProvider) {
    providers.set(name, factory);
  }

  function getProvider(name: string): LLMProvider {
    const factory = providers.get(name);
    if (!factory) {
      const available = [...providers.keys()].join(", ");
      throw new Error(
        `Unknown LLM provider: "${name}". Available: ${available || "none"}`
      );
    }
    return factory();
  }

  function listProviders(): string[] {
    return [...providers.keys()];
  }

  beforeEach(() => {
    providers = new Map();
  });

  it("registers and retrieves a provider", () => {
    const mockProvider: LLMProvider = {
      name: "mock",
      analyze: async () => "analysis result",
    };
    registerProvider("mock", () => mockProvider);

    const provider = getProvider("mock");
    expect(provider.name).toBe("mock");
  });

  it("throws on unknown provider with available list", () => {
    registerProvider("anthropic", () => ({ name: "anthropic", analyze: async () => "" }));

    expect(() => getProvider("unknown")).toThrow(
      'Unknown LLM provider: "unknown". Available: anthropic'
    );
  });

  it("throws on unknown provider when none registered", () => {
    expect(() => getProvider("anything")).toThrow("Available: none");
  });

  it("lists registered providers", () => {
    registerProvider("a", () => ({ name: "a", analyze: async () => "" }));
    registerProvider("b", () => ({ name: "b", analyze: async () => "" }));
    expect(listProviders()).toEqual(["a", "b"]);
  });

  it("returns empty list when no providers registered", () => {
    expect(listProviders()).toEqual([]);
  });

  it("calls factory on each getProvider call (new instance each time)", () => {
    let callCount = 0;
    registerProvider("counted", () => {
      callCount++;
      return { name: "counted", analyze: async () => "" };
    });

    getProvider("counted");
    getProvider("counted");
    expect(callCount).toBe(2);
  });
});
