import { readFileSync } from "node:fs";
import { writeDocument } from "../store/store.js";
import { bus } from "../events.js";
import type { Artifact } from "../types.js";

export async function storeDocument(options: {
  input?: string;
}): Promise<void> {
  let json: string;

  if (options.input) {
    json = readFileSync(options.input, "utf-8");
  } else {
    const chunks: Buffer[] = [];
    for await (const chunk of process.stdin) {
      chunks.push(chunk as Buffer);
    }
    json = Buffer.concat(chunks).toString("utf-8");
  }

  const doc = JSON.parse(json) as Artifact;

  if (!doc.id || !doc.sourceType || !doc.resourceType) {
    throw new Error(
      "Invalid document: missing required fields (id, sourceType, resourceType)"
    );
  }

  const folderPath = writeDocument(doc);
  bus.emit("output:message", { text: folderPath, style: "success" });
}
