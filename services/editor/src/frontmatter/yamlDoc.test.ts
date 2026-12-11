import { describe, it, expect } from 'vitest';
import { splitDocument, readFields, applyFields } from './yamlDoc.js';

const doc = `---
title: Inventory
description: Explains how items are stored.
type: system
tags: [inventory, items]
resource: https://github.com/o/r/blob/main/x
sources:
  - resource: https://github.com/o/r/blob/main/x/y.cs
sidebar_position: 2
---

Body text.
`;

describe('yamlDoc', () => {
  it('reads fields with real scalar types', () => {
    const f = readFields(splitDocument(doc).head);
    expect(f).toEqual({ title: 'Inventory', description: 'Explains how items are stored.', type: 'system', tags: ['inventory', 'items'], resource: 'https://github.com/o/r/blob/main/x', sidebar_position: 2, version: '', status: '', owner: '' });
  });
  it('rewrites only the changed keys and keeps numbers unquoted', () => {
    const out = applyFields(doc, { title: 'Inventory v2', sidebar_position: 3 });
    expect(out).toContain('title: Inventory v2\n');
    expect(out).toContain('sidebar_position: 3\n');
    expect(out).not.toContain('"3"');
    expect(out).toContain('sources:\n  - resource: https://github.com/o/r/blob/main/x/y.cs\n');
    expect(out.endsWith('\nBody text.\n')).toBe(true);
  });
  it('adds a fence to a document without frontmatter', () => {
    const out = applyFields('Just body\n', { title: 'T', type: 'guide' });
    expect(out.startsWith('---\ntitle: T\ntype: guide\n---\n')).toBe(true);
  });
  it('returns an untouched document byte for byte', () => {
    const odd = doc.replace('tags: [inventory, items]', "tags: [ inventory, 'items' ]  # kept");
    expect(applyFields(odd, readFields(splitDocument(odd).head))).toBe(odd);
  });
  it('keeps the other keys as written when one key changes', () => {
    const out = applyFields(doc, { ...readFields(splitDocument(doc).head), title: 'Inventory v2' });
    expect(out).toBe(doc.replace('title: Inventory\n', 'title: Inventory v2\n'));
  });
  it('writes tags as a list', () => {
    const out = applyFields(doc, { tags: ['a', 'b'] });
    expect(readFields(splitDocument(out).head).tags).toEqual(['a', 'b']);
  });
});

describe('yamlDoc feature fields (version, status, owner)', () => {
  const feature = '---\ntitle: Crafting\ntype: feature\nversion: "1.2.0"\nstatus: stable\nowner: Crafting team\n---\n\nBody.\n';
  it('reads them', () => {
    expect(readFields(splitDocument(feature).head)).toMatchObject({ version: '1.2.0', status: 'stable', owner: 'Crafting team' });
  });
  it('writes a version in double quotes, as OKF Core asks', () => {
    expect(applyFields(feature, { version: '1.3.0' })).toContain('version: "1.3.0"\n');
    expect(applyFields('---\ntitle: T\n---\n', { version: '0.1.0' })).toContain('version: "0.1.0"\n');
  });
  it('removes a field that is cleared', () => {
    const out = applyFields(feature, { status: '', owner: '' });
    expect(out).not.toContain('status');
    expect(out).not.toContain('owner');
    expect(out).toContain('version: "1.2.0"');
  });
  it('does not add empty fields to a page that has none', () => {
    const page = '---\ntitle: T\n---\n\nBody.\n';
    expect(applyFields(page, { ...readFields(splitDocument(page).head), title: 'U' })).toBe('---\ntitle: U\n---\n\nBody.\n');
  });
});

describe('yamlDoc long scalars', () => {
  const long = 'Explains how item stacks are stored, merged and moved, and which service API mutates a container.';
  it('keeps a description longer than 80 columns on a single physical line', () => {
    const out = applyFields(doc, { description: long });
    const lines = splitDocument(out).head.split('\n');
    const descLines = lines.filter((l) => l.startsWith('description:'));
    expect(descLines).toEqual([`description: ${long}`]);
    const next = lines[lines.indexOf(descLines[0]!) + 1]!;
    expect(next.startsWith('type:')).toBe(true);
    expect(readFields(splitDocument(out).head).description).toBe(long);
  });
});

describe('yamlDoc list style and quoting', () => {
  it('keeps a flow tag list as a flow list', () => {
    const out = applyFields(doc, { tags: ['a', 'b'] });
    expect(splitDocument(out).head).toMatch(/^tags: \[a, b\]$/m);
  });
  it('keeps a block tag list as a block list', () => {
    const block = '---\ntitle: T\ntags:\n  - a\n---\n\nBody.\n';
    const out = applyFields(block, { tags: ['c', 'd'] });
    expect(splitDocument(out).head).toBe('title: T\ntags:\n  - c\n  - d');
  });
  it('un-quotes a sidebar_position that an older editor wrote as a string', () => {
    const quoted = '---\ntitle: T\nsidebar_position: "3"\n---\n\nBody.\n';
    const out = applyFields(quoted, { sidebar_position: 4 });
    expect(splitDocument(out).head).toContain('sidebar_position: 4');
    expect(out).not.toContain('"4"');
  });
  it('quotes a description that needs it so the header reader still reads one physical line', () => {
    const out = applyFields(doc, { description: 'Has a colon: here and # a hash' });
    const line = splitDocument(out).head.split('\n').find((l) => l.startsWith('description:'))!;
    expect(line).toBe('description: "Has a colon: here and # a hash"');
    expect(readFields(splitDocument(out).head).description).toBe('Has a colon: here and # a hash');
  });
});
