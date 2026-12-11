// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { revealHashTarget } from './revealHashTarget';

/** The DOM Docusaurus renders for <Tabs>: a tab list, then one panel per tab, the closed ones hidden. */
function tabs(panels: string[], open = 0): string {
  return `<div class="tabs-container"><ul role="tablist">${panels.map((_, i) => `<li role="tab" data-i="${i}">T${i}</li>`).join('')}</ul>`
    + `<div class="margin-top--md">${panels.map((p, i) => `<div role="tabpanel"${i === open ? '' : ' hidden'}>${p}</div>`).join('')}</div></div>`;
}

function mount(html: string): HTMLElement {
  document.body.innerHTML = `<article>${html}</article>`;
  const root = document.querySelector('article') as HTMLElement;
  // Clicking a label opens its panel, like the real component.
  root.querySelectorAll<HTMLElement>('[role="tab"]').forEach((tab) => tab.addEventListener('click', () => {
    const container = tab.closest('.tabs-container')!;
    const index = Number(tab.dataset['i']);
    Array.from(container.querySelector(':scope > div')!.children).forEach((p, i) => { (p as HTMLElement).hidden = i !== index; });
  }));
  return root;
}

describe('revealHashTarget', () => {
  it('opens the closed tab that holds the heading', () => {
    const root = mount(tabs(['<h2 id="a">A</h2>', '<h2 id="testing">Testing</h2>']));
    expect(revealHashTarget(root, 'testing')).toEqual({ target: root.querySelector('#testing'), opened: true });
    expect((root.querySelector('#testing')!.closest('[role="tabpanel"]') as HTMLElement).hidden).toBe(false);
  });

  it('opens nested tabs from the outside in', () => {
    const inner = tabs(['<p>x</p>', '<h3 id="deep">Deep</h3>']);
    const root = mount(tabs(['<p>first</p>', inner]));
    revealHashTarget(root, 'deep');
    let p = root.querySelector('#deep')!.closest<HTMLElement>('[role="tabpanel"]');
    while (p) { expect(p.hidden).toBe(false); p = p.parentElement!.closest<HTMLElement>('[role="tabpanel"]'); }
  });

  it('clicks nothing when the heading is already visible or not in the page', () => {
    const root = mount(tabs(['<h2 id="a">A</h2>', '<p>b</p>']));
    const click = vi.fn();
    root.querySelectorAll('[role="tab"]').forEach((t) => t.addEventListener('click', click));
    expect(revealHashTarget(root, 'a')).toEqual({ target: root.querySelector('#a'), opened: false });
    expect(revealHashTarget(root, 'missing')).toBeNull();
    expect(revealHashTarget(root, '')).toBeNull();
    expect(click).not.toHaveBeenCalled();
  });
});
