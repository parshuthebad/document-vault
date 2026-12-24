/**
 * Sanitize a filename for use in Content-Disposition headers.
 * Strips control characters, path separators, and quotes.
 */
export function sanitizeFilename(name, fallback = 'download') {
  if (!name || typeof name !== 'string') return fallback;
  const cleaned = name
    .replace(/[\x00-\x1f\x7f]/g, '') // control chars
    .replace(/[/\\?%*:|"<>]/g, '_')  // path / header-unsafe
    .replace(/"+/g, '')
    .trim()
    .slice(0, 200);
  return cleaned || fallback;
}

/**
 * Basic email shape check (not full RFC).
 */
export function isValidEmail(email) {
  if (!email || typeof email !== 'string') return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && email.length <= 254;
}
