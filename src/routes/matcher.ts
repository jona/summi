import { readFileSync, existsSync } from "node:fs";
import { CONFIG_PATH } from "../env.js";
import type { ContentClassification } from "../types.js";
import { EMPTY_CLASSIFICATION } from "../types.js";

export interface RouteRule {
  triggers: string[];
  path: string;
}

export interface RoutesConfig {
  rules: RouteRule[];
  default_path: string;
}

export function matchRoute(
  keywords: string[],
  config: RoutesConfig,
  classification: ContentClassification = EMPTY_CLASSIFICATION
): string | null {
  const lower = keywords.map((k) => k.toLowerCase());
  const classValues = Object.values(classification)
    .filter(Boolean)
    .map((v) => v.toLowerCase());

  for (const rule of config.rules) {
    const match = rule.triggers.some((t) => {
      const tl = t.toLowerCase();
      return lower.includes(tl) || classValues.includes(tl);
    });
    if (match) return rule.path;
  }

  return config.default_path || null;
}

export function loadRoutes(): RoutesConfig {
  if (!existsSync(CONFIG_PATH)) return { rules: [], default_path: "" };

  try {
    const config = JSON.parse(readFileSync(CONFIG_PATH, "utf-8"));
    const routes = config.export?.obsidian?.routes;
    if (!routes) return { rules: [], default_path: "" };

    return {
      rules: Array.isArray(routes.rules) ? routes.rules : [],
      default_path: routes.default_path ?? "",
    };
  } catch {
    return { rules: [], default_path: "" };
  }
}
