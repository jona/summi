import { describe, it, expect, afterEach } from "vitest";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  writeDocument,
  readDocument,
  readAnalysis,
  readKeywords,
  writeKeywords,
  readClassification,
  writeClassification,
  readRefs,
} from "../../../store/store.js";
import type { Artifact } from "../../../types.js";
import { EMPTY_CLASSIFICATION } from "../../../types.js";

function makeArtifact(overrides: Partial<Artifact> = {}): Artifact {
  return {
    id: "x:123456",
    sourceUrl: "https://x.com/user/status/123456",
    sourceType: "x",
    resourceType: "bookmarks",
    title: "Test bookmark title",
    author: "testuser",
    createdAt: "2026-03-27T00:00:00.000Z",
    capturedAt: "2026-03-27T00:00:00.000Z",
    content: "This is test content.",
    tags: ["x", "bookmarks"],
    outboundLinks: ["https://example.com"],
    references: [],
    metadata: { tweetId: "123456", lang: "en" },
    ...overrides,
  };
}

function tmpBase(): string {
  return join(
    tmpdir(),
    `nvelop-store-test-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
}

describe("writeDocument + readDocument", () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const d of dirs) rmSync(d, { recursive: true, force: true });
    dirs.length = 0;
  });

  it("writes and reads back an artifact with matching fields", () => {
    const base = tmpBase();
    dirs.push(base);
    const doc = makeArtifact();

    const docPath = writeDocument(doc, base);
    const read = readDocument(docPath);

    expect(read.id).toBe(doc.id);
    expect(read.sourceUrl).toBe(doc.sourceUrl);
    expect(read.title).toBe(doc.title);
    expect(read.author).toBe(doc.author);
    expect(read.content).toBe(doc.content);
    expect(read.tags).toEqual(doc.tags);
    expect(read.outboundLinks).toEqual(doc.outboundLinks);
  });

  it("creates the correct folder structure", () => {
    const base = tmpBase();
    dirs.push(base);
    const doc = makeArtifact({ id: "x:789" });

    const docPath = writeDocument(doc, base);
    expect(docPath).toBe(join(base, "x", "bookmarks", "789"));
  });

  it("strips newlines from title in meta.json", () => {
    const base = tmpBase();
    dirs.push(base);
    const doc = makeArtifact({ title: "line one\nline two\nline three" });

    const docPath = writeDocument(doc, base);
    const read = readDocument(docPath);
    expect(read.title).toBe("line one line two line three");
  });
});

describe("readAnalysis", () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const d of dirs) rmSync(d, { recursive: true, force: true });
    dirs.length = 0;
  });

  it("returns analysis content when analysis.md exists", () => {
    const base = tmpBase();
    dirs.push(base);
    const doc = makeArtifact();
    const docPath = writeDocument(doc, base);

    writeFileSync(join(docPath, "analysis.md"), "## Summary\nTest analysis");
    expect(readAnalysis(docPath)).toBe("## Summary\nTest analysis");
  });

  it("returns null when analysis.md does not exist", () => {
    const base = tmpBase();
    dirs.push(base);
    const doc = makeArtifact();
    const docPath = writeDocument(doc, base);

    expect(readAnalysis(docPath)).toBeNull();
  });
});

describe("readKeywords + writeKeywords", () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const d of dirs) rmSync(d, { recursive: true, force: true });
    dirs.length = 0;
  });

  it("returns empty array when no keywords set", () => {
    const base = tmpBase();
    dirs.push(base);
    const doc = makeArtifact();
    const docPath = writeDocument(doc, base);

    expect(readKeywords(docPath)).toEqual([]);
  });

  it("writes and reads back keywords", () => {
    const base = tmpBase();
    dirs.push(base);
    const doc = makeArtifact();
    const docPath = writeDocument(doc, base);

    writeKeywords(docPath, ["ai", "agents", "startup"]);
    expect(readKeywords(docPath)).toEqual(["ai", "agents", "startup"]);
  });

  it("returns empty array when meta.json does not exist", () => {
    expect(readKeywords("/tmp/nonexistent-path")).toEqual([]);
  });
});

describe("readClassification + writeClassification", () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const d of dirs) rmSync(d, { recursive: true, force: true });
    dirs.length = 0;
  });

  it("returns empty classification when freshly created", () => {
    const base = tmpBase();
    dirs.push(base);
    const doc = makeArtifact();
    const docPath = writeDocument(doc, base);

    expect(readClassification(docPath)).toEqual(EMPTY_CLASSIFICATION);
  });

  it("writes and reads back classification", () => {
    const base = tmpBase();
    dirs.push(base);
    const doc = makeArtifact();
    const docPath = writeDocument(doc, base);

    const classification = {
      sourceType: "twitter",
      resourceType: "thread",
      contentType: "opinion",
      sentiment: "advocating",
      depth: "deep",
      audienceLevel: "expert",
      temporalRelevance: "evergreen",
      actionability: "informational",
      domain: "tech",
    };

    writeClassification(docPath, classification);
    expect(readClassification(docPath)).toEqual(classification);
  });

  it("returns empty classification when meta.json does not exist", () => {
    expect(readClassification("/tmp/nonexistent-path")).toEqual(
      EMPTY_CLASSIFICATION
    );
  });

  it("fills missing fields with defaults when reading partial classification", () => {
    const base = tmpBase();
    dirs.push(base);
    const doc = makeArtifact();
    const docPath = writeDocument(doc, base);

    writeClassification(docPath, {
      ...EMPTY_CLASSIFICATION,
      domain: "tech",
      contentType: "article",
    });

    const result = readClassification(docPath);
    expect(result.domain).toBe("tech");
    expect(result.contentType).toBe("article");
    expect(result.sentiment).toBe("");
  });
});

describe("readRefs", () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const d of dirs) rmSync(d, { recursive: true, force: true });
    dirs.length = 0;
  });

  it("returns empty array when refs/ does not exist", () => {
    const base = tmpBase();
    dirs.push(base);
    const doc = makeArtifact();
    const docPath = writeDocument(doc, base);

    expect(readRefs(docPath)).toEqual([]);
  });

  it("reads markdown files from refs/", () => {
    const base = tmpBase();
    dirs.push(base);
    const doc = makeArtifact();
    const docPath = writeDocument(doc, base);

    const refsDir = join(docPath, "refs");
    mkdirSync(refsDir, { recursive: true });
    writeFileSync(join(refsDir, "article.md"), "Article content");
    writeFileSync(join(refsDir, "readme.md"), "Readme content");

    const refs = readRefs(docPath);
    expect(refs).toHaveLength(2);
    expect(refs.map((r) => r.filename).sort()).toEqual([
      "article.md",
      "readme.md",
    ]);
  });

  it("ignores non-.md files in refs/", () => {
    const base = tmpBase();
    dirs.push(base);
    const doc = makeArtifact();
    const docPath = writeDocument(doc, base);

    const refsDir = join(docPath, "refs");
    mkdirSync(refsDir, { recursive: true });
    writeFileSync(join(refsDir, "article.md"), "content");
    writeFileSync(join(refsDir, "image.png"), "binary");

    const refs = readRefs(docPath);
    expect(refs).toHaveLength(1);
    expect(refs[0].filename).toBe("article.md");
  });
});
