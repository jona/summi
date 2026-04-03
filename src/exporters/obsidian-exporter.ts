import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type {
  Exporter,
  ExportItemResult,
  ExportFinalizeResult,
} from "../types.js";
import {
  readDocument,
  readAnalysis,
  readRefs,
  readKeywords,
  readClassification,
} from "../store/store.js";
import {
  matchRoute,
  loadRoutes,
  type RoutesConfig,
} from "../routes/matcher.js";

const MAX_FOLDER_NAME_LENGTH = 100;

function sanitizeTitle(title: string): string {
  return title
    .replace(/[<>:"/\\|?*]+/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_FOLDER_NAME_LENGTH);
}

export class ObsidianExporter implements Exporter {
  readonly name = "obsidian";
  private vaultPath = "";
  private tagPrefix = "nvelop/";
  private routesConfig: RoutesConfig = { rules: [], default_path: "" };
  private exportedByPath = new Map<string, string[]>();
  private skipped: string[] = [];

  async initialize(config: Record<string, unknown>): Promise<void> {
    this.vaultPath = config.vault as string;
    if (!this.vaultPath)
      throw new Error("--vault is required for Obsidian export");
    this.tagPrefix = (config.tagPrefix as string) ?? "nvelop/";
    this.routesConfig = loadRoutes();
  }

  async export(docPath: string): Promise<ExportItemResult> {
    const doc = readDocument(docPath);
    const analysis = readAnalysis(docPath);
    const refs = readRefs(docPath);
    const keywords = readKeywords(docPath);
    const classification = readClassification(docPath);

    const resolvedPath = matchRoute(
      keywords,
      this.routesConfig,
      classification
    );

    if (!resolvedPath) {
      this.skipped.push(doc.title);
      return {
        status: "skipped",
        title: doc.title,
        reason: "no matching route and no default_path configured",
      };
    }

    const folderName = sanitizeTitle(doc.title);
    const docDir = join(this.vaultPath, resolvedPath, folderName);
    mkdirSync(docDir, { recursive: true });

    const tags = doc.tags.map((t) => `${this.tagPrefix}${t}`);

    // Build frontmatter
    let frontmatter = "---\n";
    frontmatter += `source: "${doc.sourceUrl}"\n`;
    if (doc.author) frontmatter += `author: "${doc.author}"\n`;
    if (doc.createdAt) frontmatter += `created: "${doc.createdAt}"\n`;
    frontmatter += `captured: "${doc.capturedAt}"\n`;
    frontmatter += `tags: [${tags.map((t) => `"${t}"`).join(", ")}]\n`;
    if (keywords.length > 0)
      frontmatter += `keywords: [${keywords.map((k) => `"${k}"`).join(", ")}]\n`;
    if (classification.contentType)
      frontmatter += `content_type: "${classification.contentType}"\n`;
    if (classification.sourceType)
      frontmatter += `source_type: "${classification.sourceType}"\n`;
    if (classification.resourceType)
      frontmatter += `resource_type: "${classification.resourceType}"\n`;
    if (classification.sentiment)
      frontmatter += `sentiment: "${classification.sentiment}"\n`;
    if (classification.depth)
      frontmatter += `depth: "${classification.depth}"\n`;
    if (classification.audienceLevel)
      frontmatter += `audience_level: "${classification.audienceLevel}"\n`;
    if (classification.temporalRelevance)
      frontmatter += `temporal_relevance: "${classification.temporalRelevance}"\n`;
    if (classification.actionability)
      frontmatter += `actionability: "${classification.actionability}"\n`;
    if (classification.domain)
      frontmatter += `domain: "${classification.domain}"\n`;
    frontmatter += "---\n\n";

    // raw.md — frontmatter + content
    writeFileSync(join(docDir, "raw.md"), frontmatter + doc.content, "utf-8");

    // analysis.md
    if (analysis) {
      writeFileSync(
        join(docDir, "analysis.md"),
        frontmatter + analysis,
        "utf-8"
      );
    }

    // References
    if (refs.length > 0) {
      for (const ref of refs) {
        writeFileSync(join(docDir, ref.filename), ref.content, "utf-8");
      }
    }

    const titles = this.exportedByPath.get(resolvedPath) ?? [];
    titles.push(doc.title);
    this.exportedByPath.set(resolvedPath, titles);

    return { status: "exported", title: doc.title };
  }

  async finalize(): Promise<ExportFinalizeResult | void> {
    // Write MOC per path
    for (const [routePath, titles] of this.exportedByPath) {
      let moc = "# Summi Index\n\n";
      for (const title of titles) {
        const folderName = sanitizeTitle(title);
        moc += `- [[${folderName}/analysis|${title}]]\n`;
      }

      const outDir = join(this.vaultPath, routePath);
      writeFileSync(join(outDir, "_index.md"), moc, "utf-8");
    }

    if (this.skipped.length > 0) {
      return { skipped: this.skipped };
    }
  }
}
