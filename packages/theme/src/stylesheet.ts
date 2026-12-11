// Turns the theme into CSS variables. Every stylesheet in the project uses these names and never a color,
// font or size of its own:
//   --theme-bg, --theme-surface, --theme-text, --theme-text-muted, --theme-primary, --theme-on-primary,
//   --theme-link, --theme-link-hover, --theme-outline, --theme-treasure, --theme-footer, --theme-gradient,
//   --theme-success, --theme-info, --theme-warning, --theme-danger, --theme-on-danger,
//   --theme-highlight, --theme-on-highlight, --theme-code-<part>,
//   --theme-font-base, --theme-font-heading, --theme-font-mono, --theme-size-base, --theme-line-height-base,
//   --theme-heading-weight, --theme-code-size, --theme-tab-label-size, --theme-radius
import type { Palette, Theme } from './theme.js';

const kebab = (s: string): string => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/** The CSS variables of one mode. */
export function paletteVariables(p: Palette): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(p)) {
    if (key === 'gradient') out['--theme-gradient'] = `linear-gradient(135deg, ${p.gradient[0]} 0%, ${p.gradient[1]} 50%, ${p.gradient[2]} 100%)`;
    else if (key === 'code') for (const [part, color] of Object.entries(p.code)) out[`--theme-code-${part}`] = color;
    else out[`--theme-${kebab(key)}`] = value as string;
  }
  return out;
}

/** The CSS variables that are the same in both modes: fonts, sizes, the corner radius. */
export function sharedVariables(t: Theme): Record<string, string> {
  const y = t.typography;
  return {
    '--theme-font-base': y.fontBase,
    '--theme-font-heading': y.fontHeading,
    '--theme-font-mono': y.fontMono,
    '--theme-size-base': y.sizeBase,
    '--theme-line-height-base': y.lineHeightBase,
    '--theme-heading-weight': y.headingWeight,
    '--theme-code-size': y.codeSize,
    '--theme-tab-label-size': y.tabLabelSize,
    '--theme-radius': t.radius,
  };
}

const block = (selector: string, vars: Record<string, string>): string =>
  `${selector} { ${Object.entries(vars).map(([k, v]) => `${k}: ${v};`).join(' ')} }`;

/**
 * How a page switches to dark mode:
 * - `{ selector }`: an attribute or class on the page, for example `[data-theme='dark']` (the docs site);
 * - `'system'`: the reader's system setting (pages with no switch of their own, like the sign-in page).
 */
export type DarkMode = { selector: string } | 'system';

/** The stylesheet that defines every theme variable, for light mode and for dark mode. */
export function themeStylesheet(t: Theme, dark: DarkMode): string {
  const light = block(':root', { ...sharedVariables(t), ...paletteVariables(t.light) });
  const darkVars = paletteVariables(t.dark);
  return dark === 'system'
    ? `:root { color-scheme: light dark; }\n${light}\n@media (prefers-color-scheme: dark) { ${block(':root', darkVars)} }\n`
    : `${light}\n${block(dark.selector, darkVars)}\n`;
}
