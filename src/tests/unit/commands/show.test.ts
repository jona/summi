import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

// Must use a literal in vi.mock factory (hoisted above const declarations)
vi.mock("../../../env.js", () => {
  const path = require("node:path");
  const os = require("node:os");
  return {
    DOCS_DIR: path.join(os.tmpdir(), "nvelop-show-test-fixture"),
  };
});

const tempBase = join(tmpdir(), "nvelop-show-test-fixture");

vi.mock("../../../events.js", () => ({
  bus: { emit: vi.fn() },
}));

import { show } from "../../../commands/show.js";
import { bus } from "../../../events.js";

const mockedEmit = vi.mocked(bus.emit);

beforeEach(() => {
  mockedEmit.mockReset();
});

afterEach(() => {
  rmSync(tempBase, { recursive: true, force: true });
});

function setupDoc(docId: string, files: Record<string, string>) {
  const dir = join(tempBase, "x", "bookmarks", docId);
  mkdirSync(dir, { recursive: true });
  for (const [name, content] of Object.entries(files)) {
    if (name.includes("/")) {
      const subDir = join(dir, name.split("/")[0]);
      mkdirSync(subDir, { recursive: true });
      writeFileSync(join(dir, name), content, "utf-8");
    } else {
      writeFileSync(join(dir, name), content, "utf-8");
    }
  }
  return dir;
}

describe("show", () => {
  it("throws when document path does not exist", async () => {
    await expect(show("x/bookmarks/999", {})).rejects.toThrow(
      "Document not found"
    );
  });

  it("shows raw.md by default", async () => {
    setupDoc("100", { "raw.md": "Hello world", "meta.json": "{}" });

    await show("x/bookmarks/100", {});

    expect(mockedEmit).toHaveBeenCalledWith("output:text", {
      text: "Hello world",
    });
  });

  it("throws when raw.md is missing", async () => {
    setupDoc("101", { "meta.json": "{}" });

    await expect(show("x/bookmarks/101", {})).rejects.toThrow(
      "No raw.md found"
    );
  });

  it("shows meta.json with --meta", async () => {
    const meta = JSON.stringify({ id: "x:102" });
    setupDoc("102", { "raw.md": "content", "meta.json": meta });

    await show("x/bookmarks/102", { meta: true });

    expect(mockedEmit).toHaveBeenCalledWith("output:text", { text: meta });
  });

  it("throws when meta.json is missing with --meta", async () => {
    setupDoc("103", { "raw.md": "content" });

    await expect(show("x/bookmarks/103", { meta: true })).rejects.toThrow(
      "No meta.json found"
    );
  });

  it("shows analysis.md with --analysis", async () => {
    setupDoc("104", {
      "raw.md": "content",
      "meta.json": "{}",
      "analysis.md": "## Summary\nGreat post.",
    });

    await show("x/bookmarks/104", { analysis: true });

    expect(mockedEmit).toHaveBeenCalledWith("output:text", {
      text: "## Summary\nGreat post.",
    });
  });

  it("throws when analysis.md is missing with --analysis", async () => {
    setupDoc("105", { "raw.md": "content", "meta.json": "{}" });

    await expect(show("x/bookmarks/105", { analysis: true })).rejects.toThrow(
      "No analysis.md found"
    );
  });

  it("shows refs with --refs", async () => {
    setupDoc("106", {
      "raw.md": "content",
      "meta.json": "{}",
      "refs/ref-1.md": "Reference content",
    });

    await show("x/bookmarks/106", { refs: true });

    const call = mockedEmit.mock.calls.find(([e]) => e === "output:text");
    expect(call).toBeDefined();
    const text = (call![1] as { text: string }).text;
    expect(text).toContain("--- ref-1.md ---");
    expect(text).toContain("Reference content");
  });

  it("shows dim message when no refs exist", async () => {
    setupDoc("107", { "raw.md": "content", "meta.json": "{}" });

    await show("x/bookmarks/107", { refs: true });

    expect(mockedEmit).toHaveBeenCalledWith("output:message", {
      text: "No refs.",
      style: "dim",
    });
  });
});
