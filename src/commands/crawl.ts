import { crawlUrl } from "../crawl/crawler.js";
import { bus } from "../events.js";

export async function crawl(
  url: string,
  options: { depth?: number }
): Promise<void> {
  const result = await crawlUrl(url, options.depth ?? 1);
  bus.emit("output:json", { data: result });
}
