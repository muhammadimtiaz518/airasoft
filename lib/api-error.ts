/**
 * Centralized API error handling - never expose server errors to users.
 * Log technical errors internally, return generic messages.
 */

export function handleApiError(error: unknown, context = ""): { message: string; status: number } {
  const err = error instanceof Error ? error : new Error(String(error));
  const msg = err.message;

  console.error("[API Error" + (context ? " " + context : "") + "]", err);

  if (msg === "UNAUTHORIZED") return { message: "Unauthorized", status: 401 };
  if (msg === "FORBIDDEN_OWNER_ONLY" || msg === "FORBIDDEN_KHATA") return { message: "Access denied", status: 403 };

  return { message: "An error occurred. Please try again.", status: 500 };
}
