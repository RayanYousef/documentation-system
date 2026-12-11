// The design lives in one place: packages/theme/src/theme.ts. This check fails when a color or a font is
// written anywhere else in the code that draws the product, so a change to the theme always reaches the
// whole project. Everything else uses the --theme-* CSS variables (or the Infima variables that the site
// links to them in site/src/css/custom.css).
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(__dirname, '..');

/** The folders whose code draws something a person sees. */
const STYLED = ['site/src', 'site/plugins', 'site/docusaurus.config.js', 'services/editor/src', 'services/comments/src', 'services/server/src', 'packages/viewers/src'];
const EXTENSIONS = ['.css', '.pcss', '.ts', '.tsx', '.js', '.mjs'];
const SKIP = [/\.test\.tsx?$/, /[\\/]__fixtures__[\\/]/, /[\\/]__tests__[\\/]/];

/** Files that may hold a literal, each with its reason. Keep this list short. */
const ALLOWED: Record<string, string> = {
  // Black is used as an opaque mask in scroll-fade gradients (vendored shadcn utilities): a mask, not a color of the design.
  'services/editor/src/theme-inpage/shadcn-variants.css': 'mask gradients',
};

const HEX = /#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/g;
const FUNCTION = /\b(?:rgba?|hsla?|oklch|oklab)\(\s*[\d.]/g;
const FONT = /font-family\s*:\s*(?!\s|var\(|inherit)[^;}]+/g;

function files(target: string): string[] {
  const abs = path.join(root, target);
  if (statSync(abs).isFile()) return [abs];
  return readdirSync(abs).flatMap((name) => {
    const rel = `${target}/${name}`;
    return statSync(path.join(root, rel)).isDirectory() ? files(rel) : EXTENSIONS.includes(path.extname(name)) ? [path.join(root, rel)] : [];
  });
}

/** Literal colors and fonts in one file's text (URL-encoded SVG data and code comments about issue numbers do not count). */
export function designLiterals(text: string): string[] {
  const cleaned = text
    .replace(/url\("data:image[^"]*"\)/g, '') // an inline SVG icon: its shape, tinted by a theme variable
    .replace(/&#\d+;/g, ''); // HTML character references such as &#39;
  return [...cleaned.matchAll(HEX), ...cleaned.matchAll(FUNCTION), ...cleaned.matchAll(FONT)].map((m) => m[0]);
}

describe('the theme is the only place that holds colors and fonts', () => {
  it('finds a literal color, a color function and a font, and accepts theme variables', () => {
    expect(designLiterals('a { color: #fff; background: rgba(0, 0, 0, 0.5); font-family: Arial, sans-serif; }')).toEqual(['#fff', 'rgba(0', 'font-family: Arial, sans-serif']);
    expect(designLiterals('a { color: var(--theme-text); background: color-mix(in srgb, var(--theme-primary) 18%, transparent); font-family: var(--theme-font-base); }')).toEqual([]);
  });

  it('no file outside packages/theme writes a color or a font', () => {
    const found: string[] = [];
    for (const file of STYLED.flatMap(files)) {
      const rel = path.relative(root, file).split(path.sep).join('/');
      if (ALLOWED[rel] || SKIP.some((s) => s.test(file))) continue;
      const literals = designLiterals(readFileSync(file, 'utf8'));
      if (literals.length) found.push(`${rel}: ${[...new Set(literals)].join(', ')}`);
    }
    expect(found, 'Move these values into packages/theme/src/theme.ts and use a --theme-* variable').toEqual([]);
  });
});
