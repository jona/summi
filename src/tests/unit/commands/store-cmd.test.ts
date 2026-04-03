import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { writeFileSync, rmSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

vi.mock("../../../store/store.js", () => ({
  writeDocument: vi.fn(),
}));

vi.mock("../../../events.js", () => ({
  bus: { emit: vi.fn() },
}));

import { storeDocument } from "../../../commands/store-cmd.js";
import { writeDocument } from "../../../store/store.js";
import { bus } from "../../../events.js";

const mockedWriteDoc = vi.mocked(writeDocument);
const mockedEmit = vi.mocked(bus.emit);

const tempDir = join(tmpdir(), `nvelop-store-cmd-test-${Date.now()}`);

beforeEach(() => {
  vi.clearAllMocks();
  mkdirSync(tempDir, { recursive: true });
});

afterEach(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

const validDoc = {
  id: "x:123",
  sourceUrl: "https://x.com/u/status/123",
  sourceType: "x",
  resourceType: "bookmarks",
  title: "Test",
  content: "Hello",
  capturedAt: "2026-03-20T00:00:00.000Z",
  tags: [],
  outboundLinks: [],
  references: [],
  metadata: {},
};

describe("storeDocument", () => {
  it("reads from file and stores document", async () => {
    const filePath = join(tempDir, "doc.json");
    writeFileSync(filePath, JSON.stringify(validDoc), "utf-8");
    mockedWriteDoc.mockReturnValue("/docs/x/bookmarks/123");

    await storeDocument({ input: filePath });

    expect(mockedWriteDoc).toHaveBeenCalledWith(
      expect.objectContaining({ id: "x:123" })
    );
    expect(mockedEmit).toHaveBeenCalledWith("output:message", {
      text: "/docs/x/bookmarks/123",
      style: "success",
    });
  });

  it("throws on invalid JSON", async () => {
    const filePath = join(tempDir, "bad.json");
    writeFileSync(filePath, "not json", "utf-8");

    await expect(storeDocument({ input: filePath })).rejects.toThrow();
  });

  it("throws when required fields are missing", async () => {
    const filePath = join(tempDir, "partial.json");
    writeFileSync(filePath, JSON.stringify({ title: "no id" }), "utf-8");

    await expect(storeDocument({ input: filePath })).rejects.toThrow(
      "Invalid document: missing required fields"
    );
  });
});
