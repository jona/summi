import type { CrawlResult } from "../types.js";
import { fetchPageContent } from "./browser.js";
import { extractFromSnapshot } from "./extractor.js";
import { isValidCrawlTarget, normalizeUrl } from "./link-resolver.js";

export async function crawlUrl(
  url: string,
  depth: number = 1
): Promise<CrawlResult> {
  const normalizedUrl = normalizeUrl(url);
  const page = await fetchPageContent(normalizedUrl);

  if (!page) {
    return {
      url: normalizedUrl,
      title: new URL(normalizedUrl).hostname,
      content: "",
      links: [],
    };
  }

  const extracted = extractFromSnapshot(page.snapshot, normalizedUrl);

  // At depth > 1, we could recurse into extracted.links
  // For now, just return the direct crawl result
  const childLinks =
    depth > 1 ? extracted.links.filter(isValidCrawlTarget) : [];

  return {
    url: normalizedUrl,
    title: extracted.title,
    content: extracted.content,
    links: childLinks,
  };
}
