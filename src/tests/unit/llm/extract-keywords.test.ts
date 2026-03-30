import { describe, it, expect } from "vitest";
import { extractKeywords, extractClassification } from "../../../llm/analyze.js";
import { EMPTY_CLASSIFICATION } from "../../../types.js";

describe("extractKeywords", () => {
  it("parses comma-separated keywords after ## Keywords header", () => {
    const text = [
      "## Summary",
      "Some summary text.",
      "",
      "## Keywords",
      "ai, agents, startup, llm",
    ].join("\n");

    expect(extractKeywords(text)).toEqual(["ai", "agents", "startup", "llm"]);
  });

  it("lowercases keywords", () => {
    const text = "## Keywords\nAI, Machine Learning, NLP";
    expect(extractKeywords(text)).toEqual(["ai", "machine learning", "nlp"]);
  });

  it("strips leading dashes and bullets from keywords", () => {
    const text = "## Keywords\n- ai, * agents, startup";
    expect(extractKeywords(text)).toEqual(["ai", "agents", "startup"]);
  });

  it("trims whitespace from keywords", () => {
    const text = "## Keywords\n  ai ,  agents ,  startup  ";
    expect(extractKeywords(text)).toEqual(["ai", "agents", "startup"]);
  });

  it("filters out empty keywords", () => {
    const text = "## Keywords\nai,,,startup,,";
    expect(extractKeywords(text)).toEqual(["ai", "startup"]);
  });

  it("returns empty array when no Keywords section exists", () => {
    const text = "## Summary\nSome text without keywords section.";
    expect(extractKeywords(text)).toEqual([]);
  });

  it("returns empty array for empty string", () => {
    expect(extractKeywords("")).toEqual([]);
  });

  it("handles Keywords header with extra blank lines before content", () => {
    const text = "## Keywords\n\nai, startup";
    // The \n+ in the regex spans blank lines, so keywords are still found
    expect(extractKeywords(text)).toEqual(["ai", "startup"]);
  });
});

describe("extractClassification", () => {
  it("parses all classification fields from analysis text", () => {
    const text = [
      "## Summary",
      "Some summary.",
      "",
      "## Keywords",
      "ai, startup",
      "",
      "## Classification",
      "source_type: twitter",
      "resource_type: thread",
      "content_type: opinion",
      "sentiment: advocating",
      "depth: deep",
      "audience_level: expert",
      "temporal_relevance: evergreen",
      "actionability: informational",
      "domain: tech",
    ].join("\n");

    expect(extractClassification(text)).toEqual({
      sourceType: "twitter",
      resourceType: "thread",
      contentType: "opinion",
      sentiment: "advocating",
      depth: "deep",
      audienceLevel: "expert",
      temporalRelevance: "evergreen",
      actionability: "informational",
      domain: "tech",
    });
  });

  it("returns empty classification when no section exists", () => {
    const text = "## Summary\nSome text.";
    expect(extractClassification(text)).toEqual(EMPTY_CLASSIFICATION);
  });

  it("returns empty classification for empty string", () => {
    expect(extractClassification("")).toEqual(EMPTY_CLASSIFICATION);
  });

  it("lowercases values", () => {
    const text = "## Classification\nsource_type: Twitter\ndomain: Tech";
    const result = extractClassification(text);
    expect(result.sourceType).toBe("twitter");
    expect(result.domain).toBe("tech");
  });

  it("handles leading dashes/bullets on lines", () => {
    const text = [
      "## Classification",
      "- source_type: blog",
      "* content_type: tutorial",
      "  depth: deep",
    ].join("\n");

    const result = extractClassification(text);
    expect(result.sourceType).toBe("blog");
    expect(result.contentType).toBe("tutorial");
    expect(result.depth).toBe("deep");
  });

  it("ignores unknown keys", () => {
    const text = [
      "## Classification",
      "source_type: rss",
      "unknown_field: something",
      "domain: science",
    ].join("\n");

    const result = extractClassification(text);
    expect(result.sourceType).toBe("rss");
    expect(result.domain).toBe("science");
  });

  it("handles partial classification gracefully", () => {
    const text = [
      "## Classification",
      "content_type: article",
      "sentiment: neutral",
    ].join("\n");

    const result = extractClassification(text);
    expect(result.contentType).toBe("article");
    expect(result.sentiment).toBe("neutral");
    expect(result.depth).toBe("");
    expect(result.domain).toBe("");
  });
});
