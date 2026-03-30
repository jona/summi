import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname, basename } from "node:path";
import {
  analyzeContent,
  extractKeywords,
  extractClassification,
} from "../llm/analyze.js";
import { writeKeywords, writeClassification } from "../store/store.js";
import { bus } from "../events.js";

export async function analyze(
  filepath: string,
  options: {
    provider?: string;
    model?: string;
    promptFile?: string;
  }
): Promise<void> {
  if (!existsSync(filepath)) {
    throw new Error(`File not found: ${filepath}`);
  }

  const content = readFileSync(filepath, "utf-8");
  if (!content.trim()) {
    throw new Error("File is empty");
  }

  bus.emit("analyze:start", { filepath });

  const analysis = await analyzeContent(content, {
    provider: options.provider,
    model: options.model,
    promptFile: options.promptFile,
  });

  // Determine output path
  const dir = dirname(filepath);
  const name = basename(filepath);
  let outputPath: string;

  const isDocFolder = name === "raw.md" && existsSync(join(dir, "meta.json"));

  if (isDocFolder) {
    outputPath = join(dir, "analysis.md");
  } else {
    const base = name.replace(/\.md$/, "");
    outputPath = join(dir, `${base}.analysis.md`);
  }

  writeFileSync(outputPath, analysis, "utf-8");

  if (isDocFolder) {
    writeKeywords(dir, extractKeywords(analysis));
    writeClassification(dir, extractClassification(analysis));
  }
  bus.emit("analyze:complete", { outputPath });
}
