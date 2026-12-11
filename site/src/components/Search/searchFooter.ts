// The search window's footer shows "Powered by" and the Orama logo, which it loads from an Orama web
// address. When that address does not answer (an office network, no internet) the logo is a broken image
// with oversized text. This client module shows the name as text in its place, so the search window never
// depends on another website. The footer is drawn inside the shadow root of the search box, where a rule
// of the page cannot reach, so the rule is added to that root.
import ExecutionEnvironment from '@docusaurus/ExecutionEnvironment';

const SEARCH_BOX_TAG = 'orama-search-box';
const MARK = 'data-platform-search-footer';
const CSS = `
.logo { display: none; }
.logo-link::after { content: 'Orama'; font-weight: 600; font-size: 0.8rem; color: var(--text-color-primary); }
`;

/** Adds the rule to one search box (once). Returns false while the box has no shadow root yet. */
export function patchSearchBox(box: Element): boolean {
  const root = box.shadowRoot;
  if (!root) return false;
  if (root.querySelector(`style[${MARK}]`)) return true;
  const style = box.ownerDocument.createElement('style');
  style.setAttribute(MARK, '');
  style.textContent = CSS;
  root.appendChild(style);
  return true;
}

/** Patches every search box in the document, now and whenever one is added. Returns the undo function. */
export function watchSearchBoxes(doc: Document): () => void {
  const patchAll = (): void => {
    doc.querySelectorAll(SEARCH_BOX_TAG).forEach((box) => { patchSearchBox(box); });
  };
  patchAll();
  const observer = new MutationObserver(patchAll);
  observer.observe(doc.documentElement, { childList: true, subtree: true });
  return () => observer.disconnect();
}

if (ExecutionEnvironment.canUseDOM) {
  // The box gets its shadow root when its element is defined, so wait for that before the first pass.
  void customElements.whenDefined(SEARCH_BOX_TAG).then(() => watchSearchBoxes(document));
}
