import { parseDocument, isSeq, Document, Scalar } from 'yaml';

export interface FrontmatterFields {
  title: string; description: string; type: string; tags: string[]; resource: string; sidebar_position: number | null;
  /** OKF Core: the feature's version, three numbers ("1.2.0"); written in double quotes. Empty: no version. */
  version: string;
  /** OKF Core: draft, stable or deprecated. Empty: not set. */
  status: string;
  /** Who looks after the feature (a person or a team). Empty: not set. */
  owner: string;
}

/** Fields that are left out of the file when empty, instead of being written as an empty value. */
const OMIT_WHEN_EMPTY: ReadonlySet<string> = new Set(['version', 'status', 'owner']);

const FENCE = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

export function splitDocument(text: string): { head: string; body: string; hasFrontmatter: boolean } {
  const m = text.match(FENCE);
  if (!m) return { head: '', body: text, hasFrontmatter: false };
  return { head: m[1]!, body: text.slice(m[0].length), hasFrontmatter: true };
}

const str = (v: unknown): string => (v === undefined || v === null ? '' : String(v));

export function readFields(head: string): FrontmatterFields {
  const doc = parseDocument(head || '{}');
  const get = (k: string): unknown => doc.get(k, true) instanceof Object && 'toJSON' in (doc.get(k, true) as object) ? (doc.get(k, true) as { toJSON(): unknown }).toJSON() : doc.get(k);
  const tags = get('tags');
  const pos = get('sidebar_position');
  return {
    title: str(get('title')), description: str(get('description')), type: str(get('type')),
    tags: Array.isArray(tags) ? tags.map(str) : [], resource: str(get('resource')),
    sidebar_position: typeof pos === 'number' ? pos : pos === undefined || pos === null || pos === '' ? null : Number(pos),
    version: str(get('version')), status: str(get('status')), owner: str(get('owner')),
  };
}

const sameValue = (a: unknown, b: unknown): boolean =>
  Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((x, i) => x === b[i]) : a === b;

/**
 * Rewrite only the keys whose value changed; untouched lines, comments, quoting and scalar types survive.
 * When no value changed the text comes back byte for byte, so saving an untouched page does not rewrite it.
 */
export function applyFields(text: string, fields: Partial<FrontmatterFields>): string {
  const { head, body, hasFrontmatter } = splitDocument(text);
  const current: Partial<FrontmatterFields> = hasFrontmatter ? readFields(head) : {};
  const changed = Object.entries(fields).filter(([k, v]) => v !== undefined && !(hasFrontmatter && sameValue(current[k as keyof FrontmatterFields], v)));
  if (hasFrontmatter && changed.length === 0) return text;
  const doc: Document = hasFrontmatter ? parseDocument(head) : new Document({});
  for (const [k, v] of changed) {
    if (v === null || (Array.isArray(v) && v.length === 0 && k === 'tags' && !doc.has(k)) || (v === '' && OMIT_WHEN_EMPTY.has(k))) { if (doc.has(k)) doc.delete(k); continue; }
    if (k === 'version') {
      const node = new Scalar(String(v));
      node.type = 'QUOTE_DOUBLE';
      doc.set(k, node);
      continue;
    }
    if (Array.isArray(v)) {
      // Keep the list style the author used: `tags: [a, b]` stays a flow list instead of becoming a block list.
      const prev = doc.get(k, true);
      doc.set(k, doc.createNode(v, { flow: isSeq(prev) ? prev.flow === true : true }));
      continue;
    }
    doc.set(k, v);
  }
  // lineWidth: 0 disables folding: the content service's header reader takes only the first physical line of
  // a scalar, so a folded description would be cut short in page lists and search.
  // flowCollectionPadding: false writes `[a, b]`, the style the pages use (the library default is `[ a, b ]`).
  const yaml = doc.toString({ lineWidth: 0, flowCollectionPadding: false }).replace(/\n$/, '');
  return `---\n${yaml}\n---\n${body}`;
}
