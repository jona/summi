const BLOCKED_PATTERNS = [
  /\.(png|jpg|jpeg|gif|svg|webp|ico|mp4|mp3|pdf|zip)$/i,
  /x\.com\//,
  /twitter\.com\//,
  /t\.co\//,
  /pic\.x\.com/,
  /twimg\.com/,
];

export function isValidCrawlTarget(url: string): boolean {
  try {
    new URL(url);
  } catch {
    return false;
  }
  return !BLOCKED_PATTERNS.some((pattern) => pattern.test(url));
}

export function normalizeUrl(url: string): string {
  try {
    const parsed = new URL(url);
    parsed.hash = "";
    parsed.searchParams.delete("utm_source");
    parsed.searchParams.delete("utm_medium");
    parsed.searchParams.delete("utm_campaign");
    parsed.searchParams.delete("utm_content");
    parsed.searchParams.delete("utm_term");
    return parsed.href;
  } catch {
    return url;
  }
}
