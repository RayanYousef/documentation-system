// THE design of the whole project: every color, font, size and corner radius is written here and nowhere
// else. Change a value here and the site, the editor, the comments, the search window and the server's
// sign-in page all change with it (they read the CSS variables that stylesheet.ts makes from this file).

/** The colors of one mode (light or dark). */
export interface Palette {
  /** The page background. */
  bg: string;
  /** Panels on the page: cards, sidebars, the search window, dialogs. */
  surface: string;
  /** Body text and headings. */
  text: string;
  /** Secondary text: hints, labels, captions. */
  textMuted: string;
  /** The brand color: buttons, the active menu item, focus rings. */
  primary: string;
  /** Text on a primary-colored button. */
  onPrimary: string;
  /** Links. */
  link: string;
  linkHover: string;
  /** Lines between and around things. */
  outline: string;
  /** Decorative gold (badges). */
  treasure: string;
  /** The page footer. */
  footer: string;
  /** The three stops of the title gradient. */
  gradient: readonly [string, string, string];
  /** Status colors: admonitions, alerts, the status pill of a feature. */
  success: string;
  info: string;
  warning: string;
  danger: string;
  /** Text on a danger-colored button. */
  onDanger: string;
  /** The marker color of commented text. */
  highlight: string;
  /** Text on a highlight-colored badge. */
  onHighlight: string;
  /** Syntax colors of code in the editor (they follow the code blocks of the read pages). */
  code: { keyword: string; string: string; number: string; comment: string; name: string; type: string; punct: string };
}

export interface Typography {
  /** Body text. */
  fontBase: string;
  /** Headings and tab labels. */
  fontHeading: string;
  /** Code. */
  fontMono: string;
  /** The size of body text; every other size follows it. */
  sizeBase: string;
  lineHeightBase: string;
  headingWeight: string;
  /** The size of code inside text, relative to the text around it. */
  codeSize: string;
  /** The size of a tab label (1.5rem is a third-level heading). */
  tabLabelSize: string;
}

export interface Theme {
  light: Palette;
  dark: Palette;
  typography: Typography;
  /** Rounded corners of buttons, cards, inputs and panels. */
  radius: string;
}

const SYSTEM_SANS = "system-ui, -apple-system, 'Segoe UI', Roboto, Ubuntu, Cantarell, 'Noto Sans', Helvetica, Arial, sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol'";
const GRADIENT = ['#8F8AE8', '#5C88D8', '#43C8BE'] as const;
const STATUS = { success: '#00A400', info: '#54C7EC', warning: '#FFBA00', danger: '#FA383E', onDanger: '#FFFFFF' };
const HIGHLIGHT = { highlight: '#FFC400', onHighlight: '#2B1D00' };

/** The arcade theme: cream paper in light mode, deep navy in dark mode, violet and teal accents. */
export const theme: Theme = {
  light: {
    bg: '#F4EEDF',
    surface: '#EFE7D2',
    text: '#131B3F',
    textMuted: '#55608A',
    primary: '#6357C9', // 4.86:1 on bg
    onPrimary: '#F4EEDF',
    link: '#217770', // 4.61:1 on bg
    linkHover: '#164E49',
    outline: '#D3D8E4',
    treasure: '#D9A441',
    footer: '#0C1230',
    gradient: GRADIENT,
    ...STATUS,
    ...HIGHLIGHT,
    code: { keyword: '#00009F', string: '#E3116C', number: '#36ACAA', comment: '#999988', name: '#D73A49', type: '#00A4DB', punct: '#393A34' },
  },
  dark: {
    bg: '#0C1230',
    surface: '#131B3F',
    text: '#F4EEDF',
    textMuted: '#9FB1E0',
    primary: '#8F8AE8',
    onPrimary: '#0C1230',
    link: '#43C8BE',
    linkHover: '#83DCD5',
    outline: '#1B2447',
    treasure: '#D9A441',
    footer: '#0C1230',
    gradient: GRADIENT,
    ...STATUS,
    ...HIGHLIGHT,
    code: { keyword: '#FF79C6', string: '#F1FA8C', number: '#BD93F9', comment: '#6272A4', name: '#50FA7B', type: '#8BE9FD', punct: '#F8F8F2' },
  },
  typography: {
    fontBase: SYSTEM_SANS,
    fontHeading: SYSTEM_SANS,
    fontMono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
    sizeBase: '100%',
    lineHeightBase: '1.65',
    headingWeight: '700',
    codeSize: '95%',
    tabLabelSize: '1.5rem',
  },
  radius: '0.4rem',
};
