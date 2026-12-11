// What the header card of a feature page shows, read from the page's frontmatter (OKF Core fields).
// Pure, so it is unit-tested in Node.

export interface FeatureHeaderInfo {
  title: string;
  version: string | null;
  status: 'draft' | 'stable' | 'deprecated' | null;
  owner: string | null;
  description: string | null;
}

const STATUSES = ['draft', 'stable', 'deprecated'] as const;
const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : typeof v === 'number' ? String(v) : null);

/** The card for a page with `type: feature`, or null for every other page. */
export function featureHeaderOf(frontMatter: Record<string, unknown>, title: string): FeatureHeaderInfo | null {
  if (frontMatter['type'] !== 'feature') return null;
  const status = STATUSES.find((s) => s === frontMatter['status']) ?? null;
  return { title, version: text(frontMatter['version']), status, owner: text(frontMatter['owner']), description: text(frontMatter['description']) };
}
