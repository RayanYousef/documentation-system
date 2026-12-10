import { create, insert, search, save, load } from '@orama/orama';
import type { SearchHit } from '@platform/contracts';
import { listDocPages } from '../pages/pages.js';

const schema = { path: 'string', title: 'string', description: 'string', type: 'string', tags: 'string', body: 'string' } as const;

/** Build a serialisable Orama index over every doc page (header fields + first 2000 body chars). */
export async function buildSearchIndex(files: Record<string, string>): Promise<unknown> {
  const db = create({ schema });
  for (const p of listDocPages(files)) {
    await insert(db, { path: p.path, title: p.title, description: p.description, type: p.type, tags: p.tags.join(' '), body: p.body.slice(0, 2000) });
  }
  return save(db);
}

export async function searchRaw(raw: unknown, query: string): Promise<SearchHit[]> {
  const db = create({ schema });
  load(db, raw as Parameters<typeof load>[1]);
  const res = await search(db, { term: query, properties: ['title', 'description', 'tags', 'body'], limit: 20 });
  return res.hits.map((h) => ({ path: h.document.path, title: h.document.title, description: h.document.description, score: h.score }));
}
