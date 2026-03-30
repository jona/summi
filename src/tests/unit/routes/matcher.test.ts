import { describe, it, expect } from "vitest";
import { matchRoute } from "../../../routes/matcher.js";
import type { RoutesConfig } from "../../../routes/matcher.js";

const config: RoutesConfig = {
  rules: [
    { triggers: ["ai", "llm", "agents"], path: "AI" },
    { triggers: ["startup", "hiring", "recruiting"], path: "Startups" },
    { triggers: ["design", "ux", "ui"], path: "Design" },
  ],
  default_path: "Inbox",
};

describe("matchRoute", () => {
  it("matches keywords to the first matching rule", () => {
    expect(matchRoute(["ai", "startup"], config)).toBe("AI");
  });

  it("matches case-insensitively", () => {
    expect(matchRoute(["LLM"], config)).toBe("AI");
  });

  it("matches trigger case-insensitively", () => {
    const configUpper: RoutesConfig = {
      rules: [{ triggers: ["AI", "LLM"], path: "AI" }],
      default_path: "Inbox",
    };
    expect(matchRoute(["ai"], configUpper)).toBe("AI");
  });

  it("returns default_path when no rules match", () => {
    expect(matchRoute(["music", "cooking"], config)).toBe("Inbox");
  });

  it("returns null when no match and no default_path", () => {
    const noDefault: RoutesConfig = { rules: [], default_path: "" };
    expect(matchRoute(["anything"], noDefault)).toBeNull();
  });

  it("returns default_path when keywords are empty", () => {
    expect(matchRoute([], config)).toBe("Inbox");
  });

  it("matches on second rule when first doesn't match", () => {
    expect(matchRoute(["hiring"], config)).toBe("Startups");
  });

  it("matches on third rule", () => {
    expect(matchRoute(["ux"], config)).toBe("Design");
  });

  it("matches on classification values", () => {
    expect(
      matchRoute(["unrelated"], config, {
        sourceType: "",
        resourceType: "",
        contentType: "",
        sentiment: "",
        depth: "",
        audienceLevel: "",
        temporalRelevance: "",
        actionability: "",
        domain: "design",
      })
    ).toBe("Design");
  });

  it("keywords take priority over classification (first rule wins)", () => {
    expect(
      matchRoute(["ai"], config, {
        sourceType: "",
        resourceType: "",
        contentType: "",
        sentiment: "",
        depth: "",
        audienceLevel: "",
        temporalRelevance: "",
        actionability: "",
        domain: "design",
      })
    ).toBe("AI");
  });

  it("falls back to default when neither keywords nor classification match", () => {
    expect(
      matchRoute(["music"], config, {
        sourceType: "rss",
        resourceType: "page",
        contentType: "article",
        sentiment: "neutral",
        depth: "moderate",
        audienceLevel: "intermediate",
        temporalRelevance: "evergreen",
        actionability: "informational",
        domain: "cooking",
      })
    ).toBe("Inbox");
  });
});
