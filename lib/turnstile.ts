import "server-only";

import { HttpError } from "@/lib/http";

const testSecret = "1x0000000000000000000000000000000AA";
const unavailable = "Human verification is temporarily unavailable. Please try again later.";

export async function verifyVoteChallenge(token: string, hostname: string) {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim() || (process.env.NODE_ENV === "development" ? testSecret : "");
  const isTestKey = /^[123]x0+[A-Z]{2}$/.test(secret);
  const allowedHosts = (process.env.TURNSTILE_ALLOWED_HOSTNAMES || "").split(",").map((host) => host.trim().toLowerCase()).filter(Boolean);
  if (!secret || (process.env.NODE_ENV !== "development" && isTestKey) || (!isTestKey && !allowedHosts.length)) {
    throw new HttpError(503, unavailable);
  }
  if (!token || token.length > 2048) throw new HttpError(400, "Complete the human verification before confirming your vote.");

  let result: { success?: boolean; hostname?: string; action?: string };
  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ secret, response: token }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error("Siteverify unavailable");
    result = await response.json();
    if (!result || typeof result !== "object") throw new Error("Invalid Siteverify response");
  } catch {
    throw new HttpError(503, unavailable);
  }

  // Cloudflare's dummy keys return example.com and omit action. Never allow them in production.
  const expectedContext = typeof result.hostname === "string" && (isTestKey
    ? result.hostname === "example.com"
    : result.action === "vote" && allowedHosts.includes(result.hostname.toLowerCase()) && result.hostname.toLowerCase() === hostname.toLowerCase());
  if (result.success !== true || !expectedContext) {
    throw new HttpError(403, "Human verification failed or expired. Please select your candidate and verify again.");
  }
}
