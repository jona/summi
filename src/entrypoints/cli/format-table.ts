export interface TableData {
  headers: string[];
  rows: string[][];
  footer?: string;
}

export function formatTable(table: TableData): string[] {
  const { headers, rows, footer } = table;

  const widths = headers.map((h, i) =>
    Math.max(h.length, ...rows.map((r) => (r[i] ?? "").length))
  );

  const pad = (str: string, len: number) =>
    str.length > len ? str.slice(0, len - 1) + "\u2026" : str.padEnd(len);

  const headerLine = headers.map((h, i) => pad(h, widths[i])).join("  ");
  const separator = "-".repeat(headerLine.length);

  const lines: string[] = [headerLine, separator];
  for (const row of rows) {
    lines.push(row.map((c, i) => pad(c, widths[i])).join("  "));
  }
  if (footer) {
    lines.push("");
    lines.push(footer);
  }

  return lines;
}
