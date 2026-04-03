import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { writeFileSync, readFileSync, rmSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

vi.mock("../../../llm/analyze.js", () => ({
  analyzeContent: vi.fn(),
  extractKeywords: vi.fn(() => ["test", "keyword"]),
  extractClassification: vi.fn(() => ({
    sourceType: "x",
    resourceType: "bookmarks",
    contentType: "opinion",
    sentiment: "positive",
    depth: "surface",
    audienceLevel: "general",
    temporalRelevance: "current",
    actionability: "low",
    domain: "tech",
  })),
}));

vi.mock("../../../store/store.js", () => ({
  writeKeywords: vi.fn(),
  writeClassification: vi.fn(),
}));

vi.mock("../../../events.js", () => ({
  bus: { emit: vi.fn() },
}));

import { analyze } from "../../../commands/analyze.js";
import { analyzeContent } from "../../../llm/analyze.js";
import { bus } from "../../../events.js";

const mockedAnalyze = vi.mocked(analyzeContent);
const mockedEmit = vi.mocked(bus.emit);

const tempDir = join(
  tmpdir(),
  `nvelop-analyze-test-${Date.now()}-${Math.random().toString(36).slice(2)}`
);

beforeEach(() => {
  vi.clearAllMocks();
  mkdirSync(tempDir, { recursive: true });
});

afterEach(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

describe("analyze", () => {
  it("throws when file does not exist", async () => {
    await expect(analyze("/nonexistent/file.md", {})).rejects.toThrow(
      "File not found"
    );
  });

  it("throws when file is empty", async () => {
    const filePath = join(tempDir, "empty.md");
    writeFileSync(filePath, "", "utf-8");

    await expect(analyze(filePath, {})).rejects.toThrow("File is empty");
  });

  it("analyzes file and writes output alongside it", async () => {
    const filePath = join(tempDir, "notes.md");
    writeFileSync(filePath, "Some content to analyze", "utf-8");
    mockedAnalyze.mockResolvedValue("## Analysis\nGood stuff.");

    await analyze(filePath, {});

    expect(mockedAnalyze).toHaveBeenCalledWith("Some content to analyze", {
      provider: undefined,
      model: undefined,
      promptFile: undefined,
    });

    const outputPath = join(tempDir, "notes.analysis.md");
    expect(readFileSync(outputPath, "utf-8")).toBe("## Analysis\nGood stuff.");

    expect(mockedEmit).toHaveBeenCalledWith("analyze:start", {
      filepath: filePath,
    });
    expect(mockedEmit).toHaveBeenCalledWith("analyze:complete", { outputPath });
  });

  it("writes to analysis.md when file is raw.md in a doc folder", async () => {
    const docDir = join(tempDir, "doc");
    mkdirSync(docDir, { recursive: true });
    writeFileSync(join(docDir, "raw.md"), "Tweet content", "utf-8");
    writeFileSync(join(docDir, "meta.json"), "{}", "utf-8");
    mockedAnalyze.mockResolvedValue("Analysis result");

    await analyze(join(docDir, "raw.md"), {});

    const outputPath = join(docDir, "analysis.md");
    expect(readFileSync(outputPath, "utf-8")).toBe("Analysis result");
    expect(mockedEmit).toHaveBeenCalledWith("analyze:complete", { outputPath });
  });

  it("passes provider and model options", async () => {
    const filePath = join(tempDir, "test.md");
    writeFileSync(filePath, "Content", "utf-8");
    mockedAnalyze.mockResolvedValue("Result");

    await analyze(filePath, { provider: "openai", model: "gpt-4" });

    expect(mockedAnalyze).toHaveBeenCalledWith("Content", {
      provider: "openai",
      model: "gpt-4",
      promptFile: undefined,
    });
  });
});
