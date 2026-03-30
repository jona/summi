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
import { slugify } from "../store/slugify.js";
import {
  matchRoute,
  loadRoutes,
  type RoutesConfig,
} from "../routes/matcher.js";

export class ObsidianExporter implements Exporter {
  readonly name = "obsidian";
  private vaultPath = "";
  private tagPrefix = "sumi/";
  private routesConfig: RoutesConfig = { rules: [], default_path: "" };
  private exportedByPath = new Map<string, string[]>();
  private skipped: string[] = [];

  async initialize(config: Record<string, unknown>): Promise<void> {
    this.vaultPath = config.vault as string;
    if (!this.vaultPath)
      throw new Error("--vault is required for Obsidian export");
    this.tagPrefix = (config.tagPrefix as string) ?? "sumi/";
    this.routesConfig = loadRoutes();
  }

  async export(docPath: string): Promise<ExportItemResult> {
    const doc = readDocument(docPath);
    const analysis = readAnalysis(docPath);
    const refs = readRefs(docPath);
    const keywords = readKeywords(docPath);
    const classification = readClassification(docPath);

    const resolvedPath = matchRoute(keywords, this.routesConfig, classification);

    if (!resolvedPath) {
      this.skipped.push(doc.title);
      return {
        status: "skipped",
        title: doc.title,
        reason: "no matching route and no default_path configured",
      };
    }

    const outDir = join(this.vaultPath, resolvedPath);
    mkdirSync(outDir, { recursive: true });

    const filename = slugify(doc.title) + ".md";
    const tags = doc.tags.map((t) => `${this.tagPrefix}${t}`);

    let body = "";

    // Frontmatter
    body += "---\n";
    body += `source: "${doc.sourceUrl}"\n`;
    if (doc.author) body += `author: "${doc.author}"\n`;
    if (doc.createdAt) body += `created: "${doc.createdAt}"\n`;
    body += `captured: "${doc.capturedAt}"\n`;
    body += `tags: [${tags.map((t) => `"${t}"`).join(", ")}]\n`;
    if (keywords.length > 0)
      body += `keywords: [${keywords.map((k) => `"${k}"`).join(", ")}]\n`;
    if (classification.contentType)
      body += `content_type: "${classification.contentType}"\n`;
    if (classification.sourceType)
      body += `source_type: "${classification.sourceType}"\n`;
    if (classification.resourceType)
      body += `resource_type: "${classification.resourceType}"\n`;
    if (classification.sentiment)
      body += `sentiment: "${classification.sentiment}"\n`;
    if (classification.depth) body += `depth: "${classification.depth}"\n`;
    if (classification.audienceLevel)
      body += `audience_level: "${classification.audienceLevel}"\n`;
    if (classification.temporalRelevance)
      body += `temporal_relevance: "${classification.temporalRelevance}"\n`;
    if (classification.actionability)
      body += `actionability: "${classification.actionability}"\n`;
    if (classification.domain) body += `domain: "${classification.domain}"\n`;
    body += "---\n\n";

    // Content
    body += doc.content;

    // Analysis
    if (analysis) {
      body += "\n\n---\n\n## Analysis\n\n";
      body += analysis;
    }

    // References
    if (refs.length > 0) {
      body += "\n\n---\n\n## References\n\n";
      for (const ref of refs) {
        const refFilename = ref.filename.replace(/\.md$/, "");
        body += `- [[${refFilename}]]\n`;

        writeFileSync(join(outDir, ref.filename), ref.content, "utf-8");
      }
    }

    writeFileSync(join(outDir, filename), body, "utf-8");

    const titles = this.exportedByPath.get(resolvedPath) ?? [];
    titles.push(doc.title);
    this.exportedByPath.set(resolvedPath, titles);

    return { status: "exported", title: doc.title };
  }

  async finalize(): Promise<ExportFinalizeResult | void> {
    // Write MOC per path
    for (const [routePath, titles] of this.exportedByPath) {
      let moc = "# Sumi Index\n\n";
      for (const title of titles) {
        const filename = slugify(title);
        moc += `- [[${filename}|${title}]]\n`;
      }

      const outDir = join(this.vaultPath, routePath);
      writeFileSync(join(outDir, "_index.md"), moc, "utf-8");
    }

    if (this.skipped.length > 0) {
      return { skipped: this.skipped };
    }
  }
}
