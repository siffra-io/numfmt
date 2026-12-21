import { format as excelFormat, formatColor, getLocale, isValidFormat } from './excel/index.ts';

/** A value as a spreadsheet sees it: numbers include dates and times as serials. */
export type FormatInput = number | string | boolean | null | undefined;

export interface GridFormatOptions {
  /** A BCP 47 tag, like en-US or de-DE. English when empty. */
  readonly locale?: string;
  /**
   * Automatic's most decimals when the value needs them. Left out, up to 10 significant digits, as Excel's General
   * (PI shows 3.141592654).
   */
  readonly maximumFractionDigits?: number;
  /** Automatic's thousands separator; on by default. */
  readonly grouping?: boolean;
  /** Automatic shows the number as a percentage (0.125 → 12.5%). */
  readonly percent?: boolean;
  /** "Now" for [Relative] dates, as a serial date. Today by default. */
  readonly now?: number;
  /**
   * The colour each of a code's named section colours ([Red], [Blue]…) shows as, keyed by the lower-case name, so
   * codes stay on your palette. A name left out comes back as written in lower case (`red`); an indexed colour
   * ([Color10]) comes back as a hex value.
   */
  readonly colors?: Readonly<Partial<Record<SectionColor, string>>>;
}

/** Excel's eight named section colours. */
export type SectionColor = 'black' | 'white' | 'red' | 'green' | 'blue' | 'yellow' | 'magenta' | 'cyan';
const NAMED: ReadonlySet<string> = new Set(['black', 'white', 'red', 'green', 'blue', 'yellow', 'magenta', 'cyan']);

/** Display text for a value, with what the cell needs to draw it. */
export interface Display {
  readonly text: string;
  /** A [Red], [Blue]… section colour, from `colors` when it names one. */
  readonly color?: string;
  /**
   * Set when the code has a `*` fill (Accounting): `before` is pinned to the
   * cell's left edge and `after` to its right; `text` is both joined by a space.
   */
  readonly fill?: { readonly before: string; readonly after: string };
}

const FILL = '';
const COMPACT = /^\[compact\]/i;
const RELATIVE = /^\[relative\]$/i;
/** Unix epoch as a serial date (1900 date system). */
export const UNIX_EPOCH_SERIAL = 25569;

/** The extensions are not Excel codes, so check them here first. */
export function isValidCode(code: string): boolean {
  if (RELATIVE.test(code.trim())) return true;
  return isValidFormat(code.replace(COMPACT, ''));
}

const STEPS = [
  [1e12, 'T'],
  [1e9, 'B'],
  [1e6, 'M'],
  [1e3, 'K'],
] as const;

/** [Compact]: scale to K, M, B or T and put the letter after the last digit. */
function compact(code: string, value: number, locale: string): string {
  const rest = code.replace(COMPACT, '');
  const abs = Math.abs(value);
  const places = /\.([0#?]+)/.exec(rest)?.[1]?.length ?? 0;
  for (let i = 0; i < STEPS.length; i++) {
    const [step, letter] = STEPS[i] ?? STEPS[0];
    if (abs < step) continue;
    // 999,960 at one decimal reads 1000.0K; the next step up reads 1.0M.
    const bigger = STEPS[i - 1];
    const rounded = Math.round((abs / step) * 10 ** places) / 10 ** places;
    const [by, mark] = bigger && rounded >= 1000 ? bigger : [step, letter];
    return withLetter(excelFormat(rest, value / by, { locale, throws: false }), mark);
  }
  return excelFormat(rest, value, { locale, throws: false });
}

function withLetter(text: string, letter: string): string {
  const last = text.search(/\d(?!.*\d)/);
  return last < 0 ? text + letter : text.slice(0, last + 1) + letter + text.slice(last + 1);
}

const DAY = 86400000;

/** [Relative]: "today", "3 days ago", "in 2 weeks", from whole days. */
function relative(value: number, options: GridFormatOptions): string {
  const now = options.now ?? Date.now() / DAY + UNIX_EPOCH_SERIAL - new Date().getTimezoneOffset() / 1440;
  const days = Math.floor(value) - Math.floor(now);
  const rtf = new Intl.RelativeTimeFormat(options.locale || 'en', { numeric: 'auto' });
  const abs = Math.abs(days);
  if (abs < 7) return rtf.format(days, 'day');
  if (abs < 30) return rtf.format(Math.trunc(days / 7), 'week');
  if (abs < 365) return rtf.format(Math.trunc(days / 30), 'month');
  return rtf.format(Math.trunc(days / 365), 'year');
}

/** How many digits a number has before its point, 1 for less than 1. */
const intDigits = (abs: number): number => (abs < 1 ? 1 : Math.floor(Math.log10(abs)) + 1);
/** The most significant digits Automatic shows. */
const SIGNIFICANT = 10;
/** Automatic groups thousands only from this many digits before the point (2026, 12,500). */
const GROUPS_FROM = 10_000;

/**
 * Automatic: only the decimals the value needs, up to 10 significant digits (or
 * `maximumFractionDigits`), and the thousands separator from 5 whole digits up. Very large or tiny numbers fall
 * back to General.
 */
function automatic(value: number, options: GridFormatOptions, decimals?: number): string {
  const locale = options.locale ?? '';
  const scaled = options.percent ? value * 100 : value;
  const abs = Math.abs(scaled);
  if (abs >= 1e15) {
    return excelFormat('General', value, { locale });
  }
  const most =
    decimals ??
    (options.maximumFractionDigits === undefined ? SIGNIFICANT - intDigits(abs) : options.maximumFractionDigits);
  const max = Math.max(0, Math.min(10, most));
  const int = options.grouping === false || abs < GROUPS_FROM ? '0' : '#,##0';
  const code = `${int}${max > 0 ? `.${'#'.repeat(max)}` : ''}${options.percent ? '%' : ''}`;
  const decimal = getLocale(locale)?.decimal ?? '.';
  const text = excelFormat(code, value, { locale });
  // `0.##` leaves the point behind on whole numbers (1,234.); drop it.
  const trimmed = text.replace(new RegExp(`\\${decimal}(?=%?$)`), '');
  return /^-0(\D|$)/.test(trimmed) && !/[1-9]/.test(trimmed) ? trimmed.slice(1) : trimmed;
}

/**
 * Shorter ways to show an Automatic number, longest first, for a cell too narrow for it: fewer decimals, down to none, then the number in E notation (1.2E+10). Never # signs.
 */
export function automaticShorter(value: number, options: GridFormatOptions = {}): string[] {
  const full = automatic(value, options);
  const point = getLocale(options.locale ?? '')?.decimal ?? '.';
  const shown = full.replace(/%$/, '').split(point)[1]?.length ?? 0;
  const out: string[] = [];
  for (let d = shown - 1; d >= 0; d--) out.push(automatic(value, options, d));
  const scaled = options.percent ? value * 100 : value;
  const whole = out.at(-1) ?? full;
  for (let d = 4; d >= 0; d--) {
    const [mantissa = '', power = '0'] = scaled.toExponential(d).split('e');
    const exponent = Number(power);
    const text = `${mantissa}E${exponent < 0 ? '-' : '+'}${String(Math.abs(exponent)).padStart(2, '0')}${options.percent ? '%' : ''}`;
    // E notation only when it is shorter than the whole number.
    if (text.length < whole.length) out.push(text);
  }
  return [...new Set(out)].filter((t) => t !== full);
}

function sectionColor(code: string, value: FormatInput, colors: GridFormatOptions['colors']): string | undefined {
  const found = formatColor(code, value, { throws: false, indexColors: true });
  if (typeof found !== 'string') return undefined;
  const name = found.toLowerCase();
  if (!NAMED.has(name)) return found;
  return colors?.[name as SectionColor] ?? name;
}

/** Format a value with a code, the way the cell shows it. */
export function formatCode(code: string, value: FormatInput, options: GridFormatOptions = {}): Display {
  const locale = options.locale ?? '';
  const trimmed = code.trim();
  if (value === null || value === undefined) return { text: '' };
  if (typeof value === 'number') {
    if (trimmed === '' || trimmed.toLowerCase() === 'general') return { text: automatic(value, options) };
    if (RELATIVE.test(trimmed)) return { text: relative(value, options) };
    if (COMPACT.test(trimmed)) {
      const tint = sectionColor(trimmed.replace(COMPACT, ''), value, options.colors);
      return { text: compact(trimmed, value, locale), ...(tint ? { color: tint } : {}) };
    }
  }
  if (RELATIVE.test(trimmed)) return { text: String(value) };
  const excel = trimmed.replace(COMPACT, '');
  const raw = excelFormat(excel, value, { locale, throws: false, fillChar: FILL });
  const tint = sectionColor(excel, value, options.colors);
  const at = raw.indexOf(FILL);
  if (at < 0) return { text: raw, ...(tint ? { color: tint } : {}) };
  // The character after the marker is the fill character itself.
  const before = raw.slice(0, at);
  const after = raw.slice(at + 2).replaceAll(FILL, '');
  return { text: `${before} ${after}`.trim(), fill: { before, after }, ...(tint ? { color: tint } : {}) };
}

/** Just the text. */
export function formatText(code: string, value: FormatInput, options: GridFormatOptions = {}): string {
  return formatCode(code, value, options).text;
}
