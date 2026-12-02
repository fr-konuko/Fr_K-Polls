import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { verifyVoteChallenge } from "./turnstile";

describe("vote human verification", () => {
  const fetchMock = vi.fn();
  const validResponse = { success: true, action: "vote", hostname: "polls.example.com" };

  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("TURNSTILE_SECRET_KEY", "production-secret");
    vi.stubEnv("TURNSTILE_ALLOWED_HOSTNAMES", "polls.example.com,www.polls.example.com");
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
    fetchMock.mockResolvedValue({ ok: true, json: async () => validResponse });
  });

  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it("sends the token to Cloudflare with the server secret and accepts the expected action and host", async () => {
    await expect(verifyVoteChallenge("signed-token", "polls.example.com")).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith("https://challenges.cloudflare.com/turnstile/v0/siteverify", expect.objectContaining({
      method: "POST", cache: "no-store", signal: expect.any(AbortSignal),
      body: JSON.stringify({ secret: "production-secret", response: "signed-token" }),
    }));
  });

  it.each([
    { success: false, "error-codes": ["invalid-input-response"] },
    { success: false, "error-codes": ["timeout-or-duplicate"] },
    { ...validResponse, action: "login" },
    { ...validResponse, hostname: "attacker.example" },
    { ...validResponse, hostname: "www.polls.example.com" },
    { success: true },
    { ...validResponse, hostname: 123 },
    { ...validResponse, success: "true" },
  ])("rejects invalid, reused or out-of-context Cloudflare responses: %j", async (body) => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => body });
    await expect(verifyVoteChallenge("token", "polls.example.com")).rejects.toMatchObject({ status: 403 });
  });

  it("rejects hosts missing from the configured allowlist", async () => {
    vi.stubEnv("TURNSTILE_ALLOWED_HOSTNAMES", "another.example");
    await expect(verifyVoteChallenge("token", "polls.example.com")).rejects.toMatchObject({ status: 403 });
  });

  it.each(["network", "http", "json"])("fails closed when Cloudflare has a %s error", async (failure) => {
    if (failure === "network") fetchMock.mockRejectedValue(new Error("Timeout"));
    else fetchMock.mockResolvedValue({ ok: failure !== "http", json: async () => { throw new Error("Invalid JSON"); } });
    await expect(verifyVoteChallenge("token", "polls.example.com")).rejects.toMatchObject({ status: 503 });
  });

  it.each(["", "1x0000000000000000000000000000000AA", "2x0000000000000000000000000000000AA", "3x0000000000000000000000000000000AA"])("blocks missing or test production secrets", async (secret) => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", secret);
    await expect(verifyVoteChallenge("token", "polls.example.com")).rejects.toMatchObject({ status: 503 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("requires an explicit hostname allowlist for real keys", async () => {
    vi.stubEnv("TURNSTILE_ALLOWED_HOSTNAMES", "");
    await expect(verifyVoteChallenge("token", "polls.example.com")).rejects.toMatchObject({ status: 503 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(["", "x".repeat(2049)])("does not contact Cloudflare for malformed tokens", async (token) => {
    await expect(verifyVoteChallenge(token, "polls.example.com")).rejects.toMatchObject({ status: 400 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("uses documented dummy responses only in local development", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("TURNSTILE_SECRET_KEY", "");
    vi.stubEnv("TURNSTILE_ALLOWED_HOSTNAMES", "");
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ success: true, hostname: "example.com" }) });
    await expect(verifyVoteChallenge("XXXX.DUMMY.TOKEN.XXXX", "localhost")).resolves.toBeUndefined();
  });
});
