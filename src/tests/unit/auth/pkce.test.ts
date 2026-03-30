import { describe, it, expect } from "vitest";
import {
  generateCodeVerifier,
  generateCodeChallenge,
} from "../../../auth/pkce.js";

describe("generateCodeVerifier", () => {
  it("returns a base64url-encoded string", () => {
    const verifier = generateCodeVerifier();
    expect(verifier).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("returns 43 characters (32 random bytes → base64url)", () => {
    const verifier = generateCodeVerifier();
    expect(verifier.length).toBe(43);
  });

  it("generates unique values on each call", () => {
    const a = generateCodeVerifier();
    const b = generateCodeVerifier();
    expect(a).not.toBe(b);
  });
});

describe("generateCodeChallenge", () => {
  it("returns a base64url-encoded string", () => {
    const challenge = generateCodeChallenge("test-verifier");
    expect(challenge).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("returns 43 characters (sha256 → base64url)", () => {
    const challenge = generateCodeChallenge("test-verifier");
    expect(challenge.length).toBe(43);
  });

  it("is deterministic for the same input", () => {
    const a = generateCodeChallenge("same-input");
    const b = generateCodeChallenge("same-input");
    expect(a).toBe(b);
  });

  it("produces different output for different input", () => {
    const a = generateCodeChallenge("input-a");
    const b = generateCodeChallenge("input-b");
    expect(a).not.toBe(b);
  });

  it("does not contain +, /, or = (base64url, not base64)", () => {
    const verifier = generateCodeVerifier();
    const challenge = generateCodeChallenge(verifier);
    expect(challenge).not.toMatch(/[+/=]/);
  });
});
