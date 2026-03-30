import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { listDocuments } from "../../../store/store.js";
import { makeDocMeta } from "../../../sources/x/fixtures.js";


function createTempDocsDir(count: number): string {
  const base = join(
    tmpdir(),
    `sumi-test-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );

  for (let i = 0; i < count; i++) {
    const meta = makeDocMeta(i);
    const tweetId = meta.metadata.tweetId as string;
    const docDir = join(base, "x", "bookmarks", tweetId);
    mkdirSync(docDir, { recursive: true });
    writeFileSync(join(docDir, "meta.json"), JSON.stringify(meta, null, 2));
    writeFileSync(join(docDir, "raw.md"), `Test content for bookmark ${i}`);

    // Add analysis.md for some docs
    if (i % 3 === 0) {
      writeFileSync(
        join(docDir, "analysis.md"),
        `## Summary\nAnalysis for bookmark ${i}`
      );
    }

    // Add refs/ for some docs
    if (i % 5 === 0) {
      const refsDir = join(docDir, "refs");
      mkdirSync(refsDir, { recursive: true });
      writeFileSync(
        join(refsDir, `ref-${i}.md`),
        `Reference content for bookmark ${i}`
      );
    }
  }

  return base;
}

describe("listDocuments with large datasets", () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs) {
      rmSync(dir, { recursive: true, force: true });
    }
    tempDirs.length = 0;
  });

  it("lists 50 documents (simulating a single page of bookmarks)", () => {
    const dir = createTempDocsDir(50);
    tempDirs.push(dir);

    const docs = listDocuments(dir);

    expect(docs).toHaveLength(50);
    for (const doc of docs) {
      expect(doc.id).toMatch(/^x:\d+$/);
      expect(doc.sourceType).toBe("x");
      expect(doc.resourceType).toBe("bookmarks");
      expect(doc.title).toBeTruthy();
      expect(doc.path).toBeTruthy();
    }
  });

  it("lists 200 documents (multiple pages worth)", () => {
    const dir = createTempDocsDir(200);
    tempDirs.push(dir);

    const docs = listDocuments(dir);

    expect(docs).toHaveLength(200);
    // All IDs should be unique
    const ids = new Set(docs.map((d) => d.id));
    expect(ids.size).toBe(200);
  });

  it("lists 500 documents (5 full pages)", () => {
    const dir = createTempDocsDir(500);
    tempDirs.push(dir);

    const docs = listDocuments(dir);

    expect(docs).toHaveLength(500);
    const ids = new Set(docs.map((d) => d.id));
    expect(ids.size).toBe(500);
  });

  it("correctly detects analysis.md and ref counts at scale", () => {
    const dir = createTempDocsDir(150);
    tempDirs.push(dir);

    const docs = listDocuments(dir);

    const withAnalysis = docs.filter((d) => d.hasAnalysis);
    const withRefs = docs.filter((d) => d.refCount > 0);

    // Every 3rd doc has analysis (indices 0, 3, 6, ...)
    expect(withAnalysis.length).toBe(50);
    // Every 5th doc has refs (indices 0, 5, 10, ...)
    expect(withRefs.length).toBe(30);
  });

  it("handles empty directory", () => {
    const dir = join(
      tmpdir(),
      `sumi-test-empty-${Date.now()}`
    );
    mkdirSync(dir, { recursive: true });
    tempDirs.push(dir);

    const docs = listDocuments(dir);
    expect(docs).toHaveLength(0);
  });

  it("handles non-existent directory", () => {
    const docs = listDocuments("/tmp/sumi-nonexistent-dir-xyz");
    expect(docs).toHaveLength(0);
  });
});
