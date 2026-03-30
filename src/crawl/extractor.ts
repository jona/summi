/**
 * Extract readable content from an agent-browser snapshot.
 *
 * The snapshot is an accessibility tree. For now, we do a simple extraction:
 * strip role annotations, collapse whitespace, and return as markdown-ish text.
 *
 * TODO: Improve once we test actual agent-browser snapshot format.
 */
export function extractFromSnapshot(
  snapshot: string,
  url: string
): { title: string; content: string; links: string[] } {
  const lines = snapshot.split("\n");

  // Try to find a title from the snapshot
  let title = "";
  for (const line of lines.slice(0, 20)) {
    const trimmed = line.trim();
    if (trimmed.length > 10 && trimmed.length < 200) {
      title = trimmed;
      break;
    }
  }
  if (!title) {
    title = new URL(url).hostname;
  }

  // Extract links (URLs that appear in the snapshot)
  const urlPattern = /https?:\/\/[^\s"'<>)\]]+/g;
  const links = [...new Set(snapshot.match(urlPattern) ?? [])].filter(
    (link) => link !== url
  );

  // Clean up the snapshot into readable content
  const content = lines
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join("\n");

  return { title, content, links };
}
