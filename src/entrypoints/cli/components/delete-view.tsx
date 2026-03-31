import React, { useState, useEffect } from "react";
import { Text, Box } from "ink";
import Spinner from "ink-spinner";
import { bus } from "../../../events.js";

interface DeleteViewProps {
  source: string;
  resource: string;
}

export function DeleteView({ source, resource }: DeleteViewProps) {
  const [total, setTotal] = useState<number | null>(null);
  const [deleted, setDeleted] = useState(0);
  const [failed, setFailed] = useState(0);
  const [currentTitle, setCurrentTitle] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const onStart = (p: { count: number }) => {
      setTotal(p.count);
    };

    const onProgress = (p: {
      deleted: number;
      failed: number;
      total: number;
      title: string;
    }) => {
      setDeleted(p.deleted);
      setFailed(p.failed);
      setCurrentTitle(p.title);
    };

    const onComplete = () => {
      setDone(true);
    };

    bus.on("delete:start", onStart);
    bus.on("delete:progress", onProgress);
    bus.on("delete:complete", onComplete);

    return () => {
      bus.off("delete:start", onStart);
      bus.off("delete:progress", onProgress);
      bus.off("delete:complete", onComplete);
    };
  }, []);

  const processed = deleted + failed;

  if (done) {
    return (
      <Box flexDirection="column">
        <Text color="green">
          {"\u2713"} Deleted {deleted} bookmark(s)
        </Text>
        {failed > 0 && (
          <Text color="red">
            {"\u2717"} {failed} failed
          </Text>
        )}
      </Box>
    );
  }

  if (total === null) {
    return (
      <Text>
        <Spinner type="dots" /> Fetching {source} {resource}...
      </Text>
    );
  }

  const clean = currentTitle
    ? currentTitle.replace(/\n/g, " ").trim()
    : "";
  const label = clean.length > 60 ? clean.slice(0, 59) + "\u2026" : clean;

  return (
    <Box flexDirection="column">
      <Text>
        <Spinner type="dots" /> Deleting {processed}/{total}...
      </Text>
      {label && <Text dimColor>  {label}</Text>}
    </Box>
  );
}
