"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";

interface TurnstileApi {
  render(container: HTMLElement, options: {
    sitekey: string;
    action: string;
    size: "flexible" | "compact";
    callback: (token: string) => void;
    "expired-callback": () => void;
    "error-callback": () => void;
    "timeout-callback": () => void;
  }): string;
  remove(id: string): void;
  reset(id: string): void;
}

declare global {
  interface Window { turnstile?: TurnstileApi }
}

const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || (process.env.NODE_ENV === "development" ? "3x00000000000000000000FF" : "");

export function VoteVerification({ onToken }: { onToken: (token: string) => void }) {
  const container = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!siteKey || ready) return;
    const timer = window.setTimeout(() => setError("Verification could not load. Check your connection, then reload this page."), 20_000);
    return () => window.clearTimeout(timer);
  }, [ready]);

  useEffect(() => {
    const api = window.turnstile;
    if (!ready || !api || !container.current) return;
    let active = true;
    function failed(message: string) {
      if (!active) return;
      onToken("");
      setError(message);
    }
    try {
      widget.current = api.render(container.current, {
        sitekey: siteKey,
        action: "vote",
        size: container.current.clientWidth < 300 ? "compact" : "flexible",
        callback: (token) => { if (active) { onToken(token); setError(""); } },
        "expired-callback": () => failed("Verification expired. Please verify again."),
        "error-callback": () => failed("Verification failed. Check your connection and try again."),
        "timeout-callback": () => failed("Verification timed out. Please try again."),
      });
    } catch {
      // Run asynchronously so render failures can update the interface after this effect.
      queueMicrotask(() => failed("Verification could not start. Please reload this page."));
    }
    return () => {
      active = false;
      if (widget.current !== null) api.remove(widget.current);
      widget.current = null;
    };
  }, [ready, onToken]);

  return (
    <div className="vote-verification">
      <p id="vote-verification-label"><strong>Verify you are human</strong></p>
      <p className="muted">Complete the security check before confirming your vote.</p>
      {siteKey ? <>
        <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" onReady={() => setReady(true)} onError={() => setError("Verification could not load. Check your connection, then reload this page.")} />
        <div ref={container} aria-labelledby="vote-verification-label" />
      </> : <p role="alert">Human verification is temporarily unavailable. Please try again later.</p>}
      {error && <div role="alert"><p>{error}</p><button type="button" className="button button-secondary" onClick={() => {
        if (widget.current !== null && window.turnstile) {
          onToken("");
          setError("");
          window.turnstile.reset(widget.current);
        } else window.location.reload();
      }}>Try again</button></div>}
    </div>
  );
}
