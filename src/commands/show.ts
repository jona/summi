import { join } from "node:path";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { DOCS_DIR } from "../env.js";
import { bus } from "../events.js";

export async function show(
  path: string,
  options: { meta?: boolean; analysis?: boolean; refs?: boolean }
): Promise<void> {
  const docPath = join(DOCS_DIR, path);

  if (!existsSync(docPath)) {
    throw new Error(`Document not found: ${path}`);
  }

  if (options.meta) {
    const metaPath = join(docPath, "meta.json");
    if (!existsSync(metaPath)) {
      throw new Error("No meta.json found");
    }
    bus.emit("output:text", { text: readFileSync(metaPath, "utf-8") });
    return;
  }

  if (options.analysis) {
    const analysisPath = join(docPath, "analysis.md");
    if (!existsSync(analysisPath)) {
      throw new Error("No analysis.md found");
    }
    bus.emit("output:text", { text: readFileSync(analysisPath, "utf-8") });
    return;
  }

  if (options.refs) {
    const refsDir = join(docPath, "refs");
    if (!existsSync(refsDir)) {
      bus.emit("output:message", { text: "No refs.", style: "dim" });
      return;
    }
    const files = readdirSync(refsDir).filter((f) => f.endsWith(".md"));
    if (files.length === 0) {
      bus.emit("output:message", { text: "No refs.", style: "dim" });
      return;
    }

    const parts: string[] = [];
    for (const file of files) {
      parts.push(`--- ${file} ---`);
      parts.push(readFileSync(join(refsDir, file), "utf-8"));
      parts.push("");
    }
    bus.emit("output:text", { text: parts.join("\n") });
    return;
  }

  const rawPath = join(docPath, "raw.md");
  if (!existsSync(rawPath)) {
    throw new Error("No raw.md found");
  }
  bus.emit("output:text", { text: readFileSync(rawPath, "utf-8") });
}
