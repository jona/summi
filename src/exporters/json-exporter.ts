import type {
  Exporter,
  ExportItemResult,
  ExportFinalizeResult,
} from "../types.js";
import { readDocument, readAnalysis, readRefs } from "../store/store.js";

export class JsonExporter implements Exporter {
  readonly name = "json";
  private docs: Record<string, unknown>[] = [];
  private outputFile: string | null = null;
  private pretty = true;

  async initialize(config: Record<string, unknown>): Promise<void> {
    this.outputFile = (config.output as string) ?? null;
    this.pretty = config.pretty !== false;
  }

  async export(docPath: string): Promise<ExportItemResult> {
    const doc = readDocument(docPath);
    const analysis = readAnalysis(docPath);
    const refs = readRefs(docPath);

    this.docs.push({
      ...doc,
      analysis: analysis ?? undefined,
      refs: refs.length > 0 ? refs : undefined,
    });

    return { status: "exported", title: doc.title };
  }

  async finalize(): Promise<ExportFinalizeResult | void> {
    const json = this.pretty
      ? JSON.stringify(this.docs, null, 2)
      : JSON.stringify(this.docs);

    if (this.outputFile) {
      const { writeFileSync } = await import("node:fs");
      writeFileSync(this.outputFile, json, "utf-8");
      return;
    }

    return { output: json };
  }
}
