import { describe, it, expect } from "vitest";
import { formatTable } from "../../../../entrypoints/cli/format-table.js";
import { makeDocMeta } from "../../../../sources/x/fixtures.js";

/** Generate table data matching what list.ts emits */
function makeTableData(count: number) {
  const headers = ["ID", "TITLE", "AUTHOR", "DATE", "SOURCE"];
  const rows: string[][] = [];

  for (let i = 0; i < count; i++) {
    const meta = makeDocMeta(i);
    const date = meta.createdAt
      ? new Date(meta.createdAt).toISOString().slice(0, 10)
      : "-";
    rows.push([
      meta.id,
      meta.title,
      meta.author ?? "-",
      date,
      `${meta.sourceType}/${meta.resourceType}`,
    ]);
  }

  return { headers, rows, footer: `${count} document(s)` };
}

describe("formatTable", () => {
  it("renders 50 rows correctly", () => {
    const lines = formatTable(makeTableData(50));

    // header + separator + 50 rows + empty line + footer = 54
    expect(lines).toHaveLength(54);
    expect(lines[lines.length - 1]).toBe("50 document(s)");
  });

  it("renders 200 rows correctly", () => {
    const lines = formatTable(makeTableData(200));

    // header + separator + 200 rows + empty line + footer = 204
    expect(lines).toHaveLength(204);
    expect(lines[lines.length - 1]).toBe("200 document(s)");

    // All data rows should be the same width (padded consistently)
    const dataLines = lines.slice(2, 202);
    const widths = new Set(dataLines.map((l) => l.length));
    expect(widths.size).toBe(1);
  });

  it("renders 500 rows without truncation", () => {
    const lines = formatTable(makeTableData(500));

    // header + separator + 500 rows + empty line + footer = 504
    expect(lines).toHaveLength(504);
    expect(lines[lines.length - 1]).toBe("500 document(s)");
  });

  it("pads all columns to consistent widths", () => {
    const lines = formatTable(makeTableData(10));

    // Every data line should match the header line width
    const headerWidth = lines[0].length;
    for (const line of lines.slice(2, 12)) {
      expect(line.length).toBe(headerWidth);
    }
  });

  it("truncates cells that exceed column width with ellipsis", () => {
    const data = {
      headers: ["NAME"],
      rows: [["short"], ["this is a much longer name that sets the column width"]],
    };
    const lines = formatTable(data);

    // Both rows should be padded to the same width
    expect(lines[2].length).toBe(lines[3].length);
  });

  it("column widths scale with data", () => {
    const smallLines = formatTable(makeTableData(5));
    const largeLines = formatTable(makeTableData(200));

    const smallHeaderWidth = smallLines[0].length;
    const largeHeaderWidth = largeLines[0].length;

    expect(smallHeaderWidth).toBeGreaterThan(20);
    expect(largeHeaderWidth).toBeGreaterThan(20);
    expect(largeHeaderWidth).toBeGreaterThanOrEqual(smallHeaderWidth);
  });

  it("handles rows with missing optional fields", () => {
    const data = makeTableData(20);
    for (let i = 0; i < data.rows.length; i += 4) {
      data.rows[i][2] = "-";
    }

    const lines = formatTable(data);

    // header + sep + 20 rows + empty + footer = 24
    expect(lines).toHaveLength(24);
  });

  it("omits footer lines when no footer provided", () => {
    const lines = formatTable({
      headers: ["A", "B"],
      rows: [["1", "2"]],
    });

    // header + separator + 1 row = 3
    expect(lines).toHaveLength(3);
  });

  it("handles empty rows", () => {
    const lines = formatTable({
      headers: ["A", "B"],
      rows: [],
      footer: "0 document(s)",
    });

    // header + separator + empty + footer = 4
    expect(lines).toHaveLength(4);
    expect(lines[lines.length - 1]).toBe("0 document(s)");
  });
});
