export interface ContentClassification {
  sourceType: string;
  resourceType: string;
  contentType: string;
  sentiment: string;
  depth: string;
  audienceLevel: string;
  temporalRelevance: string;
  actionability: string;
  domain: string;
}

export const EMPTY_CLASSIFICATION: ContentClassification = {
  sourceType: "",
  resourceType: "",
  contentType: "",
  sentiment: "",
  depth: "",
  audienceLevel: "",
  actionability: "",
  temporalRelevance: "",
  domain: "",
};

export interface Artifact {
  id: string;
  sourceUrl: string;
  sourceType: string;
  resourceType: string;
  title: string;
  author?: string;
  createdAt?: string;
  capturedAt: string;
  content: string;
  tags: string[];
  outboundLinks: string[];
  references: DocumentReference[];
  metadata: Record<string, unknown>;
}

export interface DocumentReference {
  url: string;
  title: string;
  excerpt: string;
  depth: number;
  crawledAt: string;
}

export interface CrawlResult {
  url: string;
  title: string;
  content: string;
  links: string[];
}

export interface ThreadResult {
  threadId: string;
  status: "done" | "failed" | "skipped";
  docId?: string;
  docPath?: string;
  error?: string;
  retries: number;
  linksCrawled: number;
  analyzed: boolean;
  deleted: boolean;
  startedAt: string;
  completedAt?: string;
  failedAt?: string;
}

export interface Run {
  runId: string;
  command: string;
  startedAt: string;
  completedAt?: string;
  status: "running" | "completed" | "partial";
  summary: { total: number; done: number; failed: number; skipped: number };
  threads: ThreadResult[];
}

export interface IngestResult {
  run: Run;
}

export interface LLMProvider {
  readonly name: string;
  analyze(content: string, prompt: string, model: string): Promise<string>;
}

export type ExportItemResult =
  | { status: "exported"; title: string }
  | { status: "skipped"; title: string; reason: string };

export interface ExportFinalizeResult {
  output?: string;
  skipped?: string[];
}

export interface Exporter {
  readonly name: string;
  initialize(config: Record<string, unknown>): Promise<void>;
  export(docPath: string): Promise<ExportItemResult>;
  finalize?(): Promise<ExportFinalizeResult | void>;
}
