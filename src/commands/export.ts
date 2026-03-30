import { listDocuments } from "../store/store.js";
import { getExporter, registerExporter } from "../exporters/exporter.js";
import { JsonExporter } from "../exporters/json-exporter.js";
import { ObsidianExporter } from "../exporters/obsidian-exporter.js";
import { NotionExporter } from "../exporters/notion-exporter.js";
import { bus } from "../events.js";

// Register built-in exporters
registerExporter("json", () => new JsonExporter());
registerExporter("obsidian", () => new ObsidianExporter());
registerExporter("notion", () => new NotionExporter());

export async function exportDocs(
  exporterName: string,
  options: Record<string, unknown>
): Promise<void> {
  const docs = listDocuments();
  if (docs.length === 0) {
    bus.emit("output:message", { text: "No documents to export.", style: "dim" });
    return;
  }

  const exporter = getExporter(exporterName);
  await exporter.initialize(options);

  let exported = 0;
  let skipped = 0;

  bus.emit("export:start", { exporter: exporterName, count: docs.length });

  for (const doc of docs) {
    const result = await exporter.export(doc.path);
    if (result.status === "exported") {
      exported++;
    } else {
      skipped++;
    }
    bus.emit("export:item", {
      status: result.status,
      title: result.title,
      reason: result.status === "skipped" ? result.reason : undefined,
    });
  }

  if (exporter.finalize) {
    const finalResult = await exporter.finalize();
    if (finalResult?.output) {
      bus.emit("output:text", { text: finalResult.output });
    }
  }

  bus.emit("export:complete", { exporter: exporterName, exported, skipped });
}
