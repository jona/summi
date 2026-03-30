import {
  mkdirSync,
  writeFileSync,
  readFileSync,
  readdirSync,
  existsSync,
  statSync,
} from "node:fs";
import { join, basename } from "node:path";
import { DOCS_DIR } from "../env.js";
import type {
  Artifact,
  DocumentReference,
  ContentClassification,
} from "../types.js";
import { EMPTY_CLASSIFICATION } from "../types.js";
export function writeDocument(
  doc: Artifact,
  basePath: string = DOCS_DIR
): string {
  const docId = doc.id.split(":").pop()!;
  const folderPath = join(basePath, doc.sourceType, doc.resourceType, docId);
  mkdirSync(folderPath, { recursive: true });

  writeFileSync(join(folderPath, "raw.md"), doc.content, "utf-8");

  const meta = {
    id: doc.id,
    sourceUrl: doc.sourceUrl,
    sourceType: doc.sourceType,
    resourceType: doc.resourceType,
    title: doc.title?.replace(/\n/g, " ").trim(),
    author: doc.author,
    createdAt: doc.createdAt,
    capturedAt: doc.capturedAt,
    tags: doc.tags,
    keywords: [] as string[],
    classification: { ...EMPTY_CLASSIFICATION },
    outboundLinks: doc.outboundLinks,
    references: doc.references,
    metadata: doc.metadata,
    status: "pending" as const,
  };
  writeFileSync(
    join(folderPath, "meta.json"),
    JSON.stringify(meta, null, 2),
    "utf-8"
  );

  return folderPath;
}

export function readDocument(docPath: string): Artifact {
  const meta = JSON.parse(readFileSync(join(docPath, "meta.json"), "utf-8"));
  const content = readFileSync(join(docPath, "raw.md"), "utf-8");

  return {
    id: meta.id,
    sourceUrl: meta.sourceUrl,
    sourceType: meta.sourceType,
    resourceType: meta.resourceType,
    title: meta.title,
    author: meta.author,
    createdAt: meta.createdAt,
    capturedAt: meta.capturedAt,
    content,
    tags: meta.tags ?? [],
    outboundLinks: meta.outboundLinks ?? [],
    references: meta.references ?? [],
    metadata: meta.metadata ?? {},
  };
}

export function readAnalysis(docPath: string): string | null {
  const path = join(docPath, "analysis.md");
  if (!existsSync(path)) return null;
  return readFileSync(path, "utf-8");
}

export function readKeywords(docPath: string): string[] {
  const metaPath = join(docPath, "meta.json");
  if (!existsSync(metaPath)) return [];
  const meta = JSON.parse(readFileSync(metaPath, "utf-8"));
  return Array.isArray(meta.keywords) ? meta.keywords : [];
}

export function updateDocStatus(
  docPath: string,
  status: "pending" | "done" | "failed"
): void {
  const metaPath = join(docPath, "meta.json");
  const meta = JSON.parse(readFileSync(metaPath, "utf-8"));
  meta.status = status;
  writeFileSync(metaPath, JSON.stringify(meta, null, 2), "utf-8");
}

export function writeKeywords(docPath: string, keywords: string[]): void {
  const metaPath = join(docPath, "meta.json");
  const meta = JSON.parse(readFileSync(metaPath, "utf-8"));
  meta.keywords = keywords;
  writeFileSync(metaPath, JSON.stringify(meta, null, 2), "utf-8");
}

export function readClassification(docPath: string): ContentClassification {
  const metaPath = join(docPath, "meta.json");
  if (!existsSync(metaPath)) return { ...EMPTY_CLASSIFICATION };
  const meta = JSON.parse(readFileSync(metaPath, "utf-8"));
  return meta.classification && typeof meta.classification === "object"
    ? { ...EMPTY_CLASSIFICATION, ...meta.classification }
    : { ...EMPTY_CLASSIFICATION };
}

export function writeClassification(
  docPath: string,
  classification: ContentClassification
): void {
  const metaPath = join(docPath, "meta.json");
  const meta = JSON.parse(readFileSync(metaPath, "utf-8"));
  meta.classification = classification;
  writeFileSync(metaPath, JSON.stringify(meta, null, 2), "utf-8");
}

export function readRefs(
  docPath: string
): { filename: string; content: string }[] {
  const refsDir = join(docPath, "refs");
  if (!existsSync(refsDir)) return [];
  return readdirSync(refsDir)
    .filter((f) => f.endsWith(".md"))
    .map((f) => ({
      filename: f,
      content: readFileSync(join(refsDir, f), "utf-8"),
    }));
}

export function listDocuments(basePath: string = DOCS_DIR) {
  const results: {
    id: string;
    title: string;
    author?: string;
    createdAt?: string;
    sourceType: string;
    resourceType: string;
    path: string;
    hasAnalysis: boolean;
    refCount: number;
  }[] = [];

  if (!existsSync(basePath)) return results;

  for (const sourceType of readdirSync(basePath)) {
    const sourcePath = join(basePath, sourceType);
    if (!isDir(sourcePath)) continue;

    for (const resourceType of readdirSync(sourcePath)) {
      const resourcePath = join(sourcePath, resourceType);
      if (!isDir(resourcePath)) continue;

      for (const docId of readdirSync(resourcePath)) {
        const docPath = join(resourcePath, docId);
        const metaPath = join(docPath, "meta.json");
        if (!existsSync(metaPath)) continue;

        const meta = JSON.parse(readFileSync(metaPath, "utf-8"));
        const refsDir = join(docPath, "refs");

        results.push({
          id: meta.id,
          title: meta.title,
          author: meta.author,
          createdAt: meta.createdAt,
          sourceType: meta.sourceType,
          resourceType: meta.resourceType,
          path: docPath,
          hasAnalysis: existsSync(join(docPath, "analysis.md")),
          refCount: existsSync(refsDir)
            ? readdirSync(refsDir).filter((f) => f.endsWith(".md")).length
            : 0,
        });
      }
    }
  }

  return results;
}

function isDir(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}
