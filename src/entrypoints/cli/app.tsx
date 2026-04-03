import React, { useState, useEffect } from "react";
import { Text, Box, useApp } from "ink";
import Spinner from "ink-spinner";
import { bus } from "../../events.js";
import { IngestView } from "./components/ingest-view.js";
import { LoginView } from "./components/login-view.js";
import { DeleteView } from "./components/delete-view.js";
import { formatTable } from "./format-table.js";

type ViewState =
  | { type: "idle" }
  | { type: "ingest"; source: string; resource: string }
  | { type: "login"; url?: string }
  | { type: "delete"; source: string; resource: string }
  | { type: "export"; exporter: string; total: number; exported: number; skipped: number; done: boolean }
  | { type: "analyze"; filepath: string; outputPath?: string }
  | { type: "json"; data: unknown }
  | { type: "text"; text: string }
  | { type: "table"; headers: string[]; rows: string[][]; footer?: string }
  | { type: "message"; text: string; style?: "success" | "warning" | "dim" }
  | { type: "error"; message: string };

export function App({ run }: { run: () => Promise<void> }) {
  const { exit } = useApp();
  const [view, setView] = useState<ViewState>({ type: "idle" });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Ingest events → switch to ingest view
    const onIngestFetching = (p: { source: string; resource: string }) =>
      setView({ type: "ingest", source: p.source, resource: p.resource });

    // Delete events → switch to delete view
    const onDeleteStart = (p: { source: string; resource: string; count: number }) =>
      setView({ type: "delete", source: p.source, resource: p.resource });

    // Auth events → switch to login view
    const onAuthStart = () => setView({ type: "login" });
    const onAuthAlreadyLoggedIn = () => setView({ type: "login" });
    const onAuthBrowserOpening = (p: { url: string }) =>
      setView((prev) =>
        prev.type === "login" ? { ...prev, url: p.url } : { type: "login", url: p.url }
      );

    // Auth simple events (logout, not-logged-in)
    const onAuthLogout = (p: { username: string }) =>
      setView({ type: "message", text: `Logged out. Credentials for @${p.username} removed.`, style: "success" });
    const onAuthNotLoggedIn = () =>
      setView({ type: "message", text: "Not currently logged in.", style: "warning" });

    // Export events
    const onExportStart = (p: { exporter: string; count: number }) =>
      setView({ type: "export", exporter: p.exporter, total: p.count, exported: 0, skipped: 0, done: false });
    const onExportItem = (p: { status: "exported" | "skipped"; title: string; reason?: string }) =>
      setView((prev) => {
        if (prev.type !== "export") return prev;
        return {
          ...prev,
          exported: p.status === "exported" ? prev.exported + 1 : prev.exported,
          skipped: p.status === "skipped" ? prev.skipped + 1 : prev.skipped,
        };
      });
    const onExportComplete = () =>
      setView((prev) => {
        if (prev.type !== "export") return prev;
        return { ...prev, done: true };
      });

    // Analyze events
    const onAnalyzeStart = (p: { filepath: string }) =>
      setView({ type: "analyze", filepath: p.filepath });
    const onAnalyzeComplete = (p: { outputPath: string }) =>
      setView((prev) => {
        if (prev.type !== "analyze") return prev;
        return { ...prev, outputPath: p.outputPath };
      });

    // Generic output events
    const onOutputJson = (p: { data: unknown }) =>
      setView({ type: "json", data: p.data });
    const onOutputText = (p: { text: string }) =>
      setView({ type: "text", text: p.text });
    const onOutputTable = (p: { headers: string[]; rows: string[][]; footer?: string }) =>
      setView({ type: "table", ...p });
    const onOutputMessage = (p: { text: string; style?: "success" | "warning" | "dim" }) =>
      setView({ type: "message", ...p });

    // Error + lifecycle
    const onError = (p: { message: string }) => setError(p.message);
    const onDone = (p: { exitCode: number }) => {
      // Small delay so the final render flushes
      setTimeout(() => exit(), 16);
    };

    bus.on("delete:start", onDeleteStart);
    bus.on("ingest:fetching", onIngestFetching);
    bus.on("auth:start", onAuthStart);
    bus.on("auth:already-logged-in", onAuthAlreadyLoggedIn);
    bus.on("auth:browser-opening", onAuthBrowserOpening);
    bus.on("auth:logout", onAuthLogout);
    bus.on("auth:not-logged-in", onAuthNotLoggedIn);
    bus.on("export:start", onExportStart);
    bus.on("export:item", onExportItem);
    bus.on("export:complete", onExportComplete);
    bus.on("analyze:start", onAnalyzeStart);
    bus.on("analyze:complete", onAnalyzeComplete);
    bus.on("output:json", onOutputJson);
    bus.on("output:text", onOutputText);
    bus.on("output:table", onOutputTable);
    bus.on("output:message", onOutputMessage);
    bus.on("error", onError);
    bus.on("done", onDone);

    // Execute command after all listeners are attached
    run()
      .then(() => {
        bus.emit("done", { exitCode: 0 });
      })
      .catch((err: unknown) => {
        bus.emit("error", {
          message: err instanceof Error ? err.message : String(err),
        });
        bus.emit("done", { exitCode: 1 });
      });

    return () => {
      bus.off("delete:start", onDeleteStart);
      bus.off("ingest:fetching", onIngestFetching);
      bus.off("auth:start", onAuthStart);
      bus.off("auth:already-logged-in", onAuthAlreadyLoggedIn);
      bus.off("auth:browser-opening", onAuthBrowserOpening);
      bus.off("auth:logout", onAuthLogout);
      bus.off("auth:not-logged-in", onAuthNotLoggedIn);
      bus.off("export:start", onExportStart);
      bus.off("export:item", onExportItem);
      bus.off("export:complete", onExportComplete);
      bus.off("analyze:start", onAnalyzeStart);
      bus.off("analyze:complete", onAnalyzeComplete);
      bus.off("output:json", onOutputJson);
      bus.off("output:text", onOutputText);
      bus.off("output:table", onOutputTable);
      bus.off("output:message", onOutputMessage);
      bus.off("error", onError);
      bus.off("done", onDone);
    };
  }, [exit]);

  return (
    <Box flexDirection="column">
      {error && <Text color="red">{error}</Text>}
      <ViewRenderer view={view} />
    </Box>
  );
}

function ViewRenderer({ view }: { view: ViewState }) {
  switch (view.type) {
    case "idle":
      return null;

    case "ingest":
      return <IngestView source={view.source} resource={view.resource} />;

    case "login":
      return <LoginView url={view.url} />;

    case "delete":
      return <DeleteView source={view.source} resource={view.resource} />;

    case "export":
      if (view.done) {
        return (
          <Box flexDirection="column">
            <Text color="green">
              Exported {view.exported} document(s) via {view.exporter}
            </Text>
            {view.skipped > 0 && (
              <Text color="yellow">
                {view.skipped} document(s) skipped
              </Text>
            )}
          </Box>
        );
      }
      return (
        <Text>
          <Spinner type="dots" />{" "}
          Exporting {view.exported + view.skipped}/{view.total}...
        </Text>
      );

    case "analyze":
      if (view.outputPath) {
        return (
          <Box flexDirection="column">
            <Text color="green">Analysis complete</Text>
            <Text>{view.outputPath}</Text>
          </Box>
        );
      }
      return (
        <Text>
          <Spinner type="dots" /> Analyzing content...
        </Text>
      );

    case "json":
      return <Text>{JSON.stringify(view.data, null, 2)}</Text>;

    case "text":
      return <Text>{view.text}</Text>;

    case "table":
      return <TableView headers={view.headers} rows={view.rows} footer={view.footer} />;

    case "message": {
      const color =
        view.style === "success" ? "green" :
        view.style === "warning" ? "yellow" :
        undefined;
      const dim = view.style === "dim";
      return <Text color={color} dimColor={dim}>{view.text}</Text>;
    }

    case "error":
      return <Text color="red">{view.message}</Text>;
  }
}

function TableView({
  headers,
  rows,
  footer,
}: {
  headers: string[];
  rows: string[][];
  footer?: string;
}) {
  const lines = formatTable({ headers, rows, footer });
  const headerLine = lines[0];
  const separator = lines[1];
  const dataLines = lines.slice(2, 2 + rows.length);
  const footerLines = footer ? lines.slice(2 + rows.length) : [];

  return (
    <Box flexDirection="column">
      <Text bold>{headerLine}</Text>
      <Text>{separator}</Text>
      {dataLines.map((line, i) => (
        <Text key={i}>{line}</Text>
      ))}
      {footerLines.length > 0 && (
        <Text dimColor>{footerLines.join("\n")}</Text>
      )}
    </Box>
  );
}
