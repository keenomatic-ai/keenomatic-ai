// =============================================================================
// Standardized error model
//
// All services and guards throw AppError subclasses. Route handlers catch them
// and convert to JSON via toErrorResponse(). No stack traces leak in production.
// =============================================================================

import { NextResponse } from "next/server";

export class AppError extends Error {
  public readonly code: string;
  public readonly status: number;
  public readonly details?: Record<string, unknown>;

  constructor(
    code: string,
    message: string,
    status: number,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

// ---------------------------------------------------------------------------
// Factory helpers
// ---------------------------------------------------------------------------

export function badRequest(message: string, details?: Record<string, unknown>): AppError {
  return new AppError("BAD_REQUEST", message, 400, details);
}

export function unauthorized(message = "Unauthorized"): AppError {
  return new AppError("UNAUTHORIZED", message, 401);
}

export function forbidden(message: string, details?: Record<string, unknown>): AppError {
  return new AppError("FORBIDDEN", message, 403, details);
}

export function notFound(message = "Not found"): AppError {
  return new AppError("NOT_FOUND", message, 404);
}

export function conflict(message: string): AppError {
  return new AppError("CONFLICT", message, 409);
}

export function paymentRequired(message: string, details?: Record<string, unknown>): AppError {
  return new AppError("PAYMENT_REQUIRED", message, 402, details);
}

export function tooManyRequests(retryAfterMs: number): AppError {
  return new AppError("TOO_MANY_REQUESTS", "Too many requests", 429, { retryAfterMs });
}

// ---------------------------------------------------------------------------
// Route-level error → Response converter
// ---------------------------------------------------------------------------

export function toErrorResponse(err: unknown): NextResponse {
  if (err instanceof AppError) {
    const body: Record<string, unknown> = {
      error: { code: err.code, message: err.message },
    };
    if (err.details) {
      body.error = { ...body.error as Record<string, unknown>, details: err.details };
    }

    const headers: Record<string, string> = {};
    if (err.status === 429 && err.details?.retryAfterMs) {
      headers["Retry-After"] = String(Math.ceil((err.details.retryAfterMs as number) / 1000));
    }

    return NextResponse.json(body, { status: err.status, headers });
  }

  // Unknown error — log and return generic 500
  console.error("[unhandled]", err);
  return NextResponse.json(
    { error: { code: "INTERNAL_ERROR", message: "Internal server error" } },
    { status: 500 }
  );
}
