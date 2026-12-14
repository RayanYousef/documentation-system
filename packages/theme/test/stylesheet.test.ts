import { describe, it, expect } from 'vitest';
import { theme, themeStylesheet, paletteVariables, sharedVariables } from '../src/index.js';

describe('themeStylesheet', () => {
  it('defines every variable for light mode on :root and the colors again for dark mode', () => {
    const css = themeStylesheet(theme, { selector: "[data-theme='dark']" });
    const [light, dark] = css.trim().split('\n');
    expect(light!.startsWith(':root { ')).toBe(true);
    expect(light).toContain(`--theme-bg: ${theme.light.bg};`);
    expect(light).toContain(`--theme-font-base: ${theme.typography.fontBase};`);
    expect(light).toContain(`--theme-radius: ${theme.radius};`);
    expect(dark!.startsWith("[data-theme='dark'] { ")).toBe(true);
    expect(dark).toContain(`--theme-bg: ${theme.dark.bg};`);
    expect(dark).not.toContain('--theme-font-base');
  });

  it('follows the system setting on a page with no switch', () => {
    const css = themeStylesheet(theme, 'system');
    expect(css).toContain('color-scheme: light dark');
    expect(css).toContain(`@media (prefers-color-scheme: dark) { :root { --theme-bg: ${theme.dark.bg};`);
  });

  it('names nested and multi-word values with hyphens', () => {
    const vars = paletteVariables(theme.light);
    expect(vars['--theme-text-muted']).toBe(theme.light.textMuted);
    expect(vars['--theme-code-keyword']).toBe(theme.light.code.keyword);
    expect(vars['--theme-gradient']).toBe(`linear-gradient(135deg, ${theme.light.gradient[0]} 0%, ${theme.light.gradient[1]} 50%, ${theme.light.gradient[2]} 100%)`);
    expect(sharedVariables(theme)['--theme-tab-label-size']).toBe('1.5rem');
  });

  it('gives light and dark the same set of variables, so no variable is missing in one mode', () => {
    expect(Object.keys(paletteVariables(theme.dark))).toEqual(Object.keys(paletteVariables(theme.light)));
  });
});
