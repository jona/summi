import { createServer, type Server } from "node:http";
import { loadAuthConfig } from "./config.js";

const TIMEOUT_MS = 120_000;

const SUCCESS_HTML = `<!DOCTYPE html><html><body>
<h1>Authorization successful!</h1>
<p>You can close this tab and return to the terminal.</p>
</body></html>`;

const ERROR_HTML = (msg: string) => `<!DOCTYPE html><html><body>
<h1>Authorization failed</h1>
<p>${msg}</p>
</body></html>`;

export function waitForCallback(expectedState: string): Promise<string> {
  const { callbackPort } = loadAuthConfig();

  return new Promise((resolve, reject) => {
    let server: Server;

    const timeout = setTimeout(() => {
      server?.close();
      server?.closeAllConnections();
      reject(
        new Error(
          "Authorization timed out. No callback received within 2 minutes."
        )
      );
    }, TIMEOUT_MS);

    server = createServer((req, res) => {
      const url = new URL(req.url ?? "/", `http://127.0.0.1:${callbackPort}`);

      if (url.pathname !== "/callback") {
        res.writeHead(404);
        res.end("Not found");
        return;
      }

      const code = url.searchParams.get("code");
      const state = url.searchParams.get("state");
      const error = url.searchParams.get("error");

      if (error) {
        const description = url.searchParams.get("error_description") ?? error;
        res.writeHead(400, { "Content-Type": "text/html", Connection: "close" });
        res.end(ERROR_HTML(description), () => server.closeAllConnections());
        clearTimeout(timeout);
        server.close();
        reject(new Error(`Authorization denied: ${description}`));
        return;
      }

      if (state !== expectedState) {
        res.writeHead(400, { "Content-Type": "text/html", Connection: "close" });
        res.end(ERROR_HTML("State mismatch — possible CSRF attack."), () => server.closeAllConnections());
        clearTimeout(timeout);
        server.close();
        reject(new Error("State mismatch — possible CSRF attack."));
        return;
      }

      if (!code) {
        res.writeHead(400, { "Content-Type": "text/html", Connection: "close" });
        res.end(ERROR_HTML("No authorization code received."), () => server.closeAllConnections());
        clearTimeout(timeout);
        server.close();
        reject(new Error("No authorization code received."));
        return;
      }

      res.writeHead(200, { "Content-Type": "text/html", Connection: "close" });
      res.end(SUCCESS_HTML, () => server.closeAllConnections());
      clearTimeout(timeout);
      server.close();
      resolve(code);
    });

    server.listen(callbackPort, () => {});

    server.on("error", (err: NodeJS.ErrnoException) => {
      clearTimeout(timeout);
      if (err.code === "EADDRINUSE") {
        reject(
          new Error(
            `Port ${callbackPort} is already in use. Free it and try again.`
          )
        );
      } else {
        reject(err);
      }
    });
  });
}
