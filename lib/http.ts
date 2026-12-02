import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";

export function getRequestOrigin(request: NextRequest) {
  // Next.js can construct nextUrl using its listening address (for example
  // 0.0.0.0). Host identifies the address actually requested by the browser.
  const host = request.headers.get("host") ?? request.nextUrl.host;
  try {
    const url = new URL(`${request.nextUrl.protocol}//${host}`);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
      throw new Error("Invalid request host");
    }
    return url.origin;
  } catch {
    throw new HttpError(403, "Cross-origin request rejected.");
  }
}

export function enforceSameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== getRequestOrigin(request)) {
    throw new HttpError(403, "Cross-origin request rejected.");
  }
}

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function apiError(error: unknown) {
  if (error instanceof HttpError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: "Invalid request.", details: error.issues },
      { status: 400 },
    );
  }

  console.error(error);
  return NextResponse.json({ error: "Unexpected server error." }, { status: 500 });
}
