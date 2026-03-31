import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../store/store.js", () => ({
  listDocuments: vi.fn(),
}));

vi.mock("../../../events.js", () => ({
  bus: { emit: vi.fn() },
}));

import { list } from "../../../commands/list.js";
import { listDocuments } from "../../../store/store.js";
import { bus } from "../../../events.js";

const mockedListDocs = vi.mocked(listDocuments);
const mockedEmit = vi.mocked(bus.emit);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("list", () => {
  it("emits dim message when no documents found", async () => {
    mockedListDocs.mockReturnValue([]);

    await list();

    expect(mockedEmit).toHaveBeenCalledWith("output:message", {
      text: "No documents found.",
      style: "dim",
    });
  });

  it("emits table with correct headers and rows", async () => {
    mockedListDocs.mockReturnValue([
      {
        id: "x:100",
        title: "Test post",
        author: "alice",
        createdAt: "2026-03-20T12:00:00.000Z",
        sourceType: "x",
        resourceType: "bookmarks",
        path: "/docs/x/bookmarks/100",
        hasAnalysis: false,
        refCount: 0,
      },
    ]);

    await list();

    expect(mockedEmit).toHaveBeenCalledWith("output:table", {
      headers: ["ID", "TITLE", "AUTHOR", "DATE", "SOURCE"],
      rows: [["x:100", "Test post", "alice", "2026-03-20", "x/bookmarks"]],
      footer: "1 document(s)",
    });
  });

  it("shows dash for missing author and date", async () => {
    mockedListDocs.mockReturnValue([
      {
        id: "x:200",
        title: "No author post",
        author: undefined,
        createdAt: undefined,
        sourceType: "x",
        resourceType: "bookmarks",
        path: "/docs/x/bookmarks/200",
        hasAnalysis: false,
        refCount: 0,
      },
    ]);

    await list();

    const call = mockedEmit.mock.calls.find(([e]) => e === "output:table");
    expect(call).toBeDefined();
    const rows = (call![1] as { rows: string[][] }).rows;
    expect(rows[0][2]).toBe("-"); // author
    expect(rows[0][3]).toBe("-"); // date
  });

  it("includes correct footer count for multiple docs", async () => {
    mockedListDocs.mockReturnValue(
      Array.from({ length: 5 }, (_, i) => ({
        id: `x:${i}`,
        title: `Post ${i}`,
        author: "bob",
        createdAt: "2026-03-20T00:00:00.000Z",
        sourceType: "x",
        resourceType: "bookmarks",
        path: `/docs/x/bookmarks/${i}`,
        hasAnalysis: false,
        refCount: 0,
      }))
    );

    await list();

    const call = mockedEmit.mock.calls.find(([e]) => e === "output:table");
    expect((call![1] as { footer: string }).footer).toBe("5 document(s)");
  });
});
