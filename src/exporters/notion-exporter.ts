import type { Exporter, ExportItemResult } from "../types.js";
import { readDocument, readAnalysis } from "../store/store.js";

/**
 * Notion exporter — requires @notionhq/client (optional dependency).
 *
 * TODO: Implement when Notion integration is needed.
 * For now, this is a stub that validates config and returns what it would do.
 */
export class NotionExporter implements Exporter {
  readonly name = "notion";
  private token = "";
  private databaseId = "";

  async initialize(config: Record<string, unknown>): Promise<void> {
    this.token = config.token as string;
    this.databaseId = config.database as string;
    if (!this.token) throw new Error("--token is required for Notion export");
    if (!this.databaseId)
      throw new Error("--database is required for Notion export");
  }

  async export(docPath: string): Promise<ExportItemResult> {
    const doc = readDocument(docPath);
    readAnalysis(docPath);

    // TODO: Implement with @notionhq/client
    return { status: "skipped", title: doc.title, reason: "not yet implemented" };
  }

  async finalize(): Promise<void> {
    // No-op for Notion
  }
}
