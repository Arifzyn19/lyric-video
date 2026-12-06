// Header keamanan + CORS allowlist (murni).
export const securityHeaders = (): Record<string, string> => ({
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "no-referrer",
  "cross-origin-resource-policy": "same-site",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
  "content-security-policy": "default-src 'self'; frame-ancestors 'none'",
});

/** CORS: hanya origin di allowlist; preflight ditangani terpisah. */
export const corsAllowed = (origin: string | undefined, allowed: string[]): boolean => {
  if (!origin) return true; // non-browser (curl) diperbolehkan
  return allowed.includes(origin);
};

export const corsHeaders = (origin: string | undefined, allowed: string[]): Record<string, string> => {
  if (!corsAllowed(origin, allowed)) return {};
  return {
    "access-control-allow-origin": origin!,
    "access-control-allow-methods": "GET,POST,OPTIONS",
    "access-control-allow-headers": "content-type",
    vary: "Origin",
  };
};