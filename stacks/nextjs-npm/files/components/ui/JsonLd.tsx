import { serializeJsonLd } from "@/lib/json-ld";

/** Structured data for search engines. The only place allowed to insert raw HTML (see eslint.config.mjs). */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}
