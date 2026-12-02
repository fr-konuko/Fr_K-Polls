import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { enforceSameOrigin, getRequestOrigin } from "./http";

function request(origin: string | null, host = "localhost:3000", url = "http://0.0.0.0:3000/api/voter/session", extraHeaders = {}) {
  return new NextRequest(url, { method: "POST", headers: { host, ...(origin === null ? {} : { origin }), ...extraHeaders } });
}

describe("same-origin requests", () => {
  it.each(["localhost:3000", "127.0.0.1:3000", "192.168.1.20:3000"])("accepts the requested browser host %s when Next.js binds to all interfaces", (host) => {
    expect(() => enforceSameOrigin(request(`http://${host}`, host))).not.toThrow();
    expect(getRequestOrigin(request(`http://${host}`, host))).toBe(`http://${host}`);
  });

  it("accepts a public HTTPS host when Next.js uses an internal hostname", () => {
    expect(() => enforceSameOrigin(request("https://polls.example.com", "polls.example.com", "https://internal:3000/api/voter/session"))).not.toThrow();
  });

  it("uses nextUrl when there is no Host header", () => {
    const direct = new NextRequest("https://polls.example.com/api/voter/session", { method: "POST", headers: { origin: "https://polls.example.com" } });
    expect(() => enforceSameOrigin(direct)).not.toThrow();
  });

  it.each([null, "null", "invalid", "http://localhost:3001", "https://localhost:3000", "http://another-site.example", "http://localhost:3000.attacker.example", "http://localhost:3000/path", "http://user:password@localhost:3000"])("rejects a missing, invalid, or different origin: %s", (origin) => {
    expect(() => enforceSameOrigin(request(origin))).toThrow(expect.objectContaining({ status: 403 }));
  });

  it("rejects an internal URL match when the browser requested a different host", () => {
    expect(() => enforceSameOrigin(request("http://0.0.0.0:3000"))).toThrow(expect.objectContaining({ status: 403 }));
  });

  it("does not trust a supplied forwarded host to bypass the origin check", () => {
    expect(() => enforceSameOrigin(request("http://attacker.example", "localhost:3000", undefined, { "x-forwarded-host": "attacker.example" }))).toThrow(expect.objectContaining({ status: 403 }));
  });

  it.each(["localhost:3000/path", "user:password@localhost:3000", "localhost:3000,attacker.example"])("rejects an invalid Host header: %s", (host) => {
    expect(() => enforceSameOrigin(request("http://localhost:3000", host))).toThrow(expect.objectContaining({ status: 403 }));
  });
});
