import { readFileSync, existsSync } from "node:fs";
import { CONFIG_PATH } from "../env.js";
import { getProvider } from "./provider.js";
import { BASE_ANALYSIS_PROMPT } from "./prompts.js";
import { EMPTY_CLASSIFICATION, type ContentClassification } from "../types.js";

export async function analyzeContent(
  content: string,
  options: {
    provider?: string;
    model?: string;
    promptFile?: string;
  } = {}
): Promise<string> {
  const config = loadConfig();

  const providerName = options.provider ?? config.provider ?? "anthropic";
  assertApiKey(providerName);
  const model = options.model ?? config.model ?? getDefaultModel(providerName);
  const promptFile = options.promptFile ?? config.promptFile ?? null;

  const prompt = promptFile
    ? readFileSync(promptFile, "utf-8")
    : BASE_ANALYSIS_PROMPT;

  const provider = getProvider(providerName);
  return provider.analyze(content, prompt, model);
}

function getDefaultModel(providerName: string): string {
  if (providerName === "anthropic") return "claude-sonnet-4-6";
  if (providerName === "openai") return "gpt-4o";
  return "claude-sonnet-4-6";
}

const API_KEY_ENV: Record<string, string> = {
  anthropic: "ANTHROPIC_API_KEY",
  openai: "OPENAI_API_KEY",
};

function assertApiKey(providerName: string): void {
  const envVar = API_KEY_ENV[providerName];
  if (!envVar) return;
  if (!process.env[envVar]) {
    throw new Error(
      `Missing ${envVar} environment variable.\n` +
        `Set it to use the ${providerName} provider:\n` +
        `  export ${envVar}=your_api_key`
    );
  }
}

export function extractKeywords(analysisText: string): string[] {
  const match = analysisText.match(/## Keywords\s*\n+(.+)/);
  if (!match) return [];
  return match[1]
    .split(",")
    .map((k) => k.replace(/^[-*\s]+/, "").trim().toLowerCase())
    .filter(Boolean);
}

const CLASSIFICATION_KEYS: Record<string, keyof ContentClassification> = {
  source_type: "sourceType",
  resource_type: "resourceType",
  content_type: "contentType",
  sentiment: "sentiment",
  depth: "depth",
  audience_level: "audienceLevel",
  temporal_relevance: "temporalRelevance",
  actionability: "actionability",
  domain: "domain",
};

export function extractClassification(
  analysisText: string
): ContentClassification {
  const section = analysisText.match(
    /## Classification\s*\n+([\s\S]*?)(?=\n## |\n*$)/
  );
  if (!section) return { ...EMPTY_CLASSIFICATION };

  const result: ContentClassification = { ...EMPTY_CLASSIFICATION };
  for (const line of section[1].split("\n")) {
    const m = line.match(/^[-*\s]*(\w+)\s*:\s*(.+)/);
    if (!m) continue;
    const key = CLASSIFICATION_KEYS[m[1].trim()];
    if (key) {
      result[key] = m[2].trim().toLowerCase();
    }
  }
  return result;
}

function loadConfig(): {
  provider?: string;
  model?: string;
  promptFile?: string;
} {
  try {
    if (!existsSync(CONFIG_PATH)) return {};
    const config = JSON.parse(readFileSync(CONFIG_PATH, "utf-8"));
    return config.analyze ?? {};
  } catch {
    return {};
  }
}
