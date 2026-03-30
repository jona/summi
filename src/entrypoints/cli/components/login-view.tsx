import React, { useState, useEffect } from "react";
import { Text, Box } from "ink";
import Spinner from "ink-spinner";
import { bus } from "../../../events.js";

type Step = {
  label: string;
  status: "pending" | "active" | "done";
};

export function LoginView() {
  const [steps, setSteps] = useState<Step[]>([]);
  const [alreadyLoggedIn, setAlreadyLoggedIn] = useState<string | null>(null);
  const [authUrl, setAuthUrl] = useState<string | null>(null);
  const [result, setResult] = useState<{
    username: string;
    expiresInMinutes: number;
  } | null>(null);

  useEffect(() => {
    const onAlreadyLoggedIn = (p: { username: string }) =>
      setAlreadyLoggedIn(p.username);

    const onBrowserOpening = (p: { url: string }) => {
      setAuthUrl(p.url);
      setSteps([{ label: "Opening browser", status: "done" }]);
    };

    const onWaiting = () =>
      setSteps((prev) => [
        ...prev.map((s) => ({ ...s, status: "done" as const })),
        { label: "Waiting for authorization", status: "active" },
      ]);

    const onCodeReceived = () =>
      setSteps((prev) =>
        prev.map((s) =>
          s.status === "active" ? { ...s, status: "done" } : s
        )
      );

    const onExchanging = () =>
      setSteps((prev) => [
        ...prev.map((s) => ({ ...s, status: "done" as const })),
        { label: "Exchanging code for tokens", status: "active" },
      ]);

    const onSuccess = (p: {
      username: string;
      expiresInMinutes: number;
    }) => {
      setSteps((prev) =>
        prev.map((s) => ({ ...s, status: "done" as const }))
      );
      setResult(p);
    };

    bus.on("auth:already-logged-in", onAlreadyLoggedIn);
    bus.on("auth:browser-opening", onBrowserOpening);
    bus.on("auth:waiting", onWaiting);
    bus.on("auth:code-received", onCodeReceived);
    bus.on("auth:exchanging", onExchanging);
    bus.on("auth:success", onSuccess);

    return () => {
      bus.off("auth:already-logged-in", onAlreadyLoggedIn);
      bus.off("auth:browser-opening", onBrowserOpening);
      bus.off("auth:waiting", onWaiting);
      bus.off("auth:code-received", onCodeReceived);
      bus.off("auth:exchanging", onExchanging);
      bus.off("auth:success", onSuccess);
    };
  }, []);

  if (alreadyLoggedIn) {
    return <Text color="green">Already logged in as @{alreadyLoggedIn}</Text>;
  }

  return (
    <Box flexDirection="column">
      {authUrl && (
        <Text dimColor>If browser doesn't open, visit: {authUrl}</Text>
      )}
      {steps.map((step, i) => (
        <Text key={i}>
          {step.status === "active" ? (
            <>
              <Spinner type="dots" /> {step.label}...
            </>
          ) : (
            <Text color="green">✓ {step.label}</Text>
          )}
        </Text>
      ))}
      {result && (
        <Box flexDirection="column">
          <Text color="green">Logged in as @{result.username}</Text>
          <Text dimColor>
            Token expires in {result.expiresInMinutes} minutes.
          </Text>
        </Box>
      )}
    </Box>
  );
}
