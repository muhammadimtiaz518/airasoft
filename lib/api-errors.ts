/**
 * User-friendly API error responses.
 * Log detailed errors server-side; return safe messages to clients.
 */
import { NextResponse } from "next/server";

const GENERIC_MESSAGE = "Something went wrong. Please try again.";

export function apiError(
  message: string,
  status: number = 500,
  logError?: unknown
): NextResponse {
  if (logError !== undefined) {
    console.error(`[API Error ${status}]`, logError);
  }
  return NextResponse.json({ error: message }, { status });
}

export function api500(logError: unknown, userMessage: string = GENERIC_MESSAGE): NextResponse {
  console.error("[API 500]", logError);
  return NextResponse.json({ error: userMessage }, { status: 500 });
}
