/**
 * JSON for the <script type="application/ld+json"> tag. Every "<" is replaced by its unicode escape sequence (six
 * characters: backslash, u, 0, 0, 3, c), so a value containing "</script>" cannot close the tag to inject HTML.
 * JSON.parse still reads it back as "<".
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
