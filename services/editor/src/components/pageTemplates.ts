// What a new page starts with (the "New page" dialog's Template choice). A template is data: a new one is a
// new entry in PAGE_TEMPLATES; the dialog does not change. Bodies are written exactly as the visual editor
// writes them, so a new page opens in the visual editor and saves back unchanged.
import type { FrontmatterFields } from '../frontmatter/yamlDoc.js';

export interface PageTemplate {
  id: string;
  /** Shown in the dialog. */
  label: string;
  /** One sentence under the choice. */
  hint: string;
  /** Frontmatter the template sets, besides the title and description from the dialog. */
  fields?: Partial<FrontmatterFields>;
  /** The page body (after the frontmatter) for a page with this title. */
  body(title: string): string;
}

export const BLANK_PAGE: PageTemplate = {
  id: 'blank',
  label: 'Blank',
  hint: 'A title and one paragraph.',
  body: (title) => `\n# ${title}\n\nWrite the page here.\n`,
};

const tab = (value: string, label: string, text: string, isDefault = false) =>
  `  <TabItem value="${value}" label="${label}"${isDefault ? ' default' : ''}>\n    ${text}\n  </TabItem>`;

/** The first version of a new feature (OKF Core: three numbers; 0.x while it is a draft). */
export const FIRST_FEATURE_VERSION = '0.1.0';

/**
 * A feature page: the header card (title, version, status, owner and description come from the frontmatter,
 * so the body has no title of its own), the tabs Overview, How to use, Technical, Testing and History, and
 * the "Latest change" line that OKF Core asks for.
 */
export const FEATURE_PAGE: PageTemplate = {
  id: 'feature',
  label: 'Feature page',
  hint: 'A header card and the tabs Overview, How to use, Technical, Testing and History.',
  fields: { type: 'feature', version: FIRST_FEATURE_VERSION, status: 'draft' },
  body: () => [
    '',
    '<Tabs>',
    tab('overview', 'Overview', 'Say what the feature does and who it is for, in two or three sentences.', true),
    '',
    tab('how-to-use', 'How to use', 'Explain how to use this feature, step by step.'),
    '',
    tab('technical', 'Technical', 'List the classes, methods, settings and limits of this feature.'),
    '',
    tab('testing', 'Testing', 'List what to check before a release, and how.'),
    '',
    tab('history', 'History', `${FIRST_FEATURE_VERSION} - First version.`),
    '</Tabs>',
    '',
    '# Latest change',
    '',
    `${FIRST_FEATURE_VERSION} - First version.`,
    '',
  ].join('\n'),
};

export const PAGE_TEMPLATES: readonly PageTemplate[] = [BLANK_PAGE, FEATURE_PAGE];
