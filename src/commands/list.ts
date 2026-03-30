import { listDocuments } from "../store/store.js";
import { bus } from "../events.js";

export async function list(): Promise<void> {
  const docs = listDocuments();

  if (docs.length === 0) {
    bus.emit("output:message", { text: "No documents found.", style: "dim" });
    return;
  }

  const headers = ["ID", "TITLE", "AUTHOR", "DATE", "SOURCE"];
  const rows = docs.map((doc) => {
    const date = doc.createdAt
      ? new Date(doc.createdAt).toISOString().slice(0, 10)
      : "-";
    return [
      doc.id,
      doc.title,
      doc.author ?? "-",
      date,
      `${doc.sourceType}/${doc.resourceType}`,
    ];
  });

  bus.emit("output:table", {
    headers,
    rows,
    footer: `${docs.length} document(s)`,
  });
}
