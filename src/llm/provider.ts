import type { LLMProvider } from "../types.js";

const providers = new Map<string, () => LLMProvider>();

export function registerProvider(
  name: string,
  factory: () => LLMProvider
): void {
  providers.set(name, factory);
}

export function getProvider(name: string): LLMProvider {
  const factory = providers.get(name);
  if (!factory) {
    const available = [...providers.keys()].join(", ");
    throw new Error(
      `Unknown LLM provider: "${name}". Available: ${available || "none (install @anthropic-ai/sdk or openai)"}`
    );
  }
  return factory();
}

export function listProviders(): string[] {
  return [...providers.keys()];
}

// Auto-register providers if their SDKs are available
try {
  const { AnthropicProvider } = await import("./anthropic-provider.js");
  registerProvider("anthropic", () => new AnthropicProvider());
} catch {
  // @anthropic-ai/sdk not installed
}

try {
  const { OpenAIProvider } = await import("./openai-provider.js");
  registerProvider("openai", () => new OpenAIProvider());
} catch {
  // openai not installed
}
