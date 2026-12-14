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

const SYSTEM_SANS = "system-ui, -apple-system, 'Segoe UI Variable', 'Segoe UI', Roboto, Ubuntu, Cantarell, 'Noto Sans', Helvetica, Arial, sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol'";
const LIGHT_GRADIENT = ['#00A89D', '#7348BD', '#E03E52'] as const;
const DARK_GRADIENT = ['#2DD4C8', '#A27EF5', '#F05264'] as const;

/** The PraxiLabs theme: crisp lab alabaster in light mode, virtual-lab twilight violet in dark mode, with teal, violet and coral accents. */
export const theme: Theme = {
  light: {
    bg: '#F7F5FC',
    surface: '#FFFFFF',
    text: '#1B1433',
    textMuted: '#5A4F7A',
    primary: '#6C42B5', // 6.4:1 on bg
    onPrimary: '#FFFFFF',
    link: '#007A73', // 4.9:1 on bg
    linkHover: '#005954',
    outline: '#DDD6EE',
    treasure: '#E6B800',
    footer: '#150E2B',
    gradient: LIGHT_GRADIENT,
    success: '#009E73',
    info: '#0097B2',
    warning: '#E5A000',
    danger: '#DF3140',
    onDanger: '#FFFFFF',
    highlight: '#FACC15',
    onHighlight: '#241900',
    code: { keyword: '#6C42B5', string: '#C82848', number: '#007A73', comment: '#7A7294', name: '#B8336A', type: '#00829B', punct: '#2F264A' },
  },
  dark: {
    bg: '#110C22',
    surface: '#1B1435',
    text: '#F4F2FA',
    textMuted: '#B2A8D1',
    primary: '#A27EF5', // 7.1:1 on bg
    onPrimary: '#110C22',
    link: '#2DD4C8', // 10.6:1 on bg (Oxi visor cyan)
    linkHover: '#6FECE2',
    outline: '#2F2454',
    treasure: '#F5CC27',
    footer: '#0B0717',
    gradient: DARK_GRADIENT,
    success: '#22C58B',
    info: '#38D2E0',
    warning: '#F5C229',
    danger: '#F25563',
    onDanger: '#FFFFFF',
    highlight: '#F5CC27',
    onHighlight: '#1E1500',
    code: { keyword: '#C792EA', string: '#FF758F', number: '#2DD4C8', comment: '#7C72A6', name: '#72F1B8', type: '#67E8F9', punct: '#E8E4F3' },
  },
  typography: {
    fontBase: SYSTEM_SANS,
    fontHeading: SYSTEM_SANS,
    fontMono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
    sizeBase: '100%',
    lineHeightBase: '1.68',
    headingWeight: '700',
    codeSize: '93%',
    tabLabelSize: '1.5rem',
  },
  radius: '0.6rem',
};
