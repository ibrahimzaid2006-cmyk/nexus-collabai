/**
 * Validates that a redirect target is a safe internal relative path.
 * Rejects absolute URLs, protocol-relative URLs (//host), backslashes,
 * and control characters to prevent open redirects.
 */
export function getSafeRedirectPath(
  candidate: string | null | undefined,
  fallback = "/dashboard"
): string {
  if (!candidate || typeof candidate !== "string") return fallback;
  const trimmed = candidate.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(trimmed)
  ) {
    return fallback;
  }
  return trimmed;
}
