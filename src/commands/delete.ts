import { loadCredentials, isTokenExpired } from "../auth/credentials.js";
import { fetchBookmarks } from "../sources/x/fetch-bookmarks.js";
import { deleteBookmark } from "../sources/x/x-api.js";
import { bus } from "../events.js";

const MAX_DELETE = 50;

export async function deleteXBookmarks(options: {
  limit?: number;
  since?: string;
}): Promise<void> {
  const creds = loadCredentials();
  if (!creds || isTokenExpired(creds)) {
    throw new Error("Not logged in or token expired. Run `nvelop login`.");
  }

  const limit = Math.min(options.limit ?? MAX_DELETE, MAX_DELETE);

  const docs = await fetchBookmarks(creds.user_id, creds.access_token, {
    limit,
    since: options.since,
  });

  if (docs.length === 0) {
    bus.emit("output:message", { text: "No bookmarks found.", style: "dim" });
    return;
  }

  bus.emit("delete:start", {
    source: "x",
    resource: "bookmarks",
    count: docs.length,
  });

  let deleted = 0;
  let failed = 0;

  for (const doc of docs) {
    const tweetId = (doc.metadata as { tweetId: string }).tweetId;
    try {
      await deleteBookmark(creds.user_id, tweetId, creds.access_token);
      deleted++;
    } catch {
      failed++;
    }
    bus.emit("delete:progress", {
      deleted,
      failed,
      total: docs.length,
      title: doc.title,
    });
  }

  bus.emit("delete:complete", { deleted, failed, total: docs.length });
}
