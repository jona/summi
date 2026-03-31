import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Exporter, ExportItemResult } from "../../../types.js";

vi.mock("../../../store/store.js", () => ({
  listDocuments: vi.fn(),
}));

// Mock the exporter module — avoid importing real exporters which have side effects
vi.mock("../../../exporters/exporter.js", () => ({
  getExporter: vi.fn(),
  registerExporter: vi.fn(),
}));

vi.mock("../../../exporters/json-exporter.js", () => ({
  JsonExporter: vi.fn(),
}));

vi.mock("../../../exporters/obsidian-exporter.js", () => ({
  ObsidianExporter: vi.fn(),
}));

vi.mock("../../../exporters/notion-exporter.js", () => ({
  NotionExporter: vi.fn(),
}));

vi.mock("../../../events.js", () => ({
  bus: { emit: vi.fn() },
}));

import { exportDocs } from "../../../commands/export.js";
import { listDocuments } from "../../../store/store.js";
import { getExporter } from "../../../exporters/exporter.js";
import { bus } from "../../../events.js";

const mockedListDocs = vi.mocked(listDocuments);
const mockedGetExporter = vi.mocked(getExporter);
const mockedEmit = vi.mocked(bus.emit);

function makeMockExporter(results: ExportItemResult[]): Exporter {
  let callIndex = 0;
  return {
    name: "test",
    initialize: vi.fn(),
    export: vi.fn(async () => results[callIndex++]),
    finalize: vi.fn(async () => undefined),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("exportDocs", () => {
  it("emits dim message when no documents to export", async () => {
    mockedListDocs.mockReturnValue([]);

    await exportDocs("json", {});

    expect(mockedEmit).toHaveBeenCalledWith("output:message", {
      text: "No documents to export.",
      style: "dim",
    });
  });

  it("exports all documents and emits correct events", async () => {
    mockedListDocs.mockReturnValue([
      { id: "x:1", title: "Post 1", sourceType: "x", resourceType: "bookmarks", path: "/docs/x/bookmarks/1", hasAnalysis: false, refCount: 0 },
      { id: "x:2", title: "Post 2", sourceType: "x", resourceType: "bookmarks", path: "/docs/x/bookmarks/2", hasAnalysis: false, refCount: 0 },
    ] as any);

    const exporter = makeMockExporter([
      { status: "exported", title: "Post 1" },
      { status: "exported", title: "Post 2" },
    ]);
    mockedGetExporter.mockReturnValue(exporter);

    await exportDocs("json", { output: "out.json" });

    expect(exporter.initialize).toHaveBeenCalledWith({ output: "out.json" });
    expect(exporter.export).toHaveBeenCalledTimes(2);
    expect(mockedEmit).toHaveBeenCalledWith("export:start", { exporter: "json", count: 2 });
    expect(mockedEmit).toHaveBeenCalledWith("export:item", {
      status: "exported",
      title: "Post 1",
      reason: undefined,
    });
    expect(mockedEmit).toHaveBeenCalledWith("export:complete", {
      exporter: "json",
      exported: 2,
      skipped: 0,
    });
  });

  it("tracks skipped documents separately", async () => {
    mockedListDocs.mockReturnValue([
      { id: "x:1", title: "P1", sourceType: "x", resourceType: "bookmarks", path: "/d/1", hasAnalysis: false, refCount: 0 },
      { id: "x:2", title: "P2", sourceType: "x", resourceType: "bookmarks", path: "/d/2", hasAnalysis: false, refCount: 0 },
      { id: "x:3", title: "P3", sourceType: "x", resourceType: "bookmarks", path: "/d/3", hasAnalysis: false, refCount: 0 },
    ] as any);

    const exporter = makeMockExporter([
      { status: "exported", title: "P1" },
      { status: "skipped", title: "P2", reason: "already exists" },
      { status: "exported", title: "P3" },
    ]);
    mockedGetExporter.mockReturnValue(exporter);

    await exportDocs("obsidian", {});

    expect(mockedEmit).toHaveBeenCalledWith("export:item", {
      status: "skipped",
      title: "P2",
      reason: "already exists",
    });
    expect(mockedEmit).toHaveBeenCalledWith("export:complete", {
      exporter: "obsidian",
      exported: 2,
      skipped: 1,
    });
  });

  it("calls finalize and emits output if provided", async () => {
    mockedListDocs.mockReturnValue([
      { id: "x:1", title: "P1", sourceType: "x", resourceType: "bookmarks", path: "/d/1", hasAnalysis: false, refCount: 0 },
    ] as any);

    const exporter = makeMockExporter([
      { status: "exported", title: "P1" },
    ]);
    (exporter.finalize as ReturnType<typeof vi.fn>).mockResolvedValue({
      output: "/path/to/output.json",
    });
    mockedGetExporter.mockReturnValue(exporter);

    await exportDocs("json", {});

    expect(exporter.finalize).toHaveBeenCalled();
    expect(mockedEmit).toHaveBeenCalledWith("output:text", {
      text: "/path/to/output.json",
    });
  });
});
