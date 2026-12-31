/**
 * Prevents open-redirect vulnerabilities in login/signup/callback `next` params.
 * Allows ONLY relative single-slash application paths.
 */
export function sanitizeNextPath(
  candidate: string | null | undefined,
  fallback = "/projects"
): string {
  if (!candidate) return fallback;
  const trimmed = candidate.trim();
  if (!trimmed.startsWith("/")) return fallback;
  // Block protocol-relative URLs like //evil.com and backslash tricks like /\evil.com
  if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return fallback;
  if (/[\r\n]/.test(trimmed)) return fallback;
  return trimmed;
}
