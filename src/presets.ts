/**
 * The preset number formats. Every preset is a named Excel-style format code,
 * so a preset is only a way to write a code: the document stores the code.
 */

export type PresetId =
  | 'automatic'
  | 'number'
  | 'currency'
  | 'accounting'
  | 'percent'
  | 'compact'
  | 'scientific'
  | 'fraction'
  | 'date'
  | 'time'
  | 'duration'
  | 'text';

/** How negatives show: −1,234 · (1,234) · in red · in red with parentheses. */
export type Negative = 'minus' | 'parens' | 'red' | 'redParens';
/** Short 30/10/2026, Medium 30 Oct 2026 (the default), Long 30 October 2026, ISO, Relative. */
export type DateStyle = 'short' | 'medium' | 'long' | 'iso' | 'relative';
export type TimeStyle = '24h' | '12h';
/** A duration's unit: hours and minutes, or hours, minutes and seconds. */
export type DurationUnit = 'hm' | 'hms';

export interface PresetOptions {
  /**
   * 0 to 6. Number, currency and accounting default to 2; percent and compact to 1. FOLLOW_PLACES writes the
   * workbook's places: `placesCode` puts them in when the code is drawn.
   */
  readonly decimals?: number;
  /** The thousands separator; on unless turned off. */
  readonly thousands?: boolean;
  readonly negative?: Negative;
  /** Currency and accounting symbol, € by default. */
  readonly symbol?: string;
  /** Put the currency symbol after the number (1.234,50 €). */
  readonly symbolAfter?: boolean;
  readonly date?: DateStyle;
  readonly time?: TimeStyle;
  /** A time with seconds (14:05:09). */
  readonly seconds?: boolean;
  readonly unit?: DurationUnit;
}

export interface Preset {
  readonly id: PresetId;
  readonly label: string;
  /** What a compact control shows for it, like the action bar. */
  readonly short: string;
}

/** Most used first. */
export const PRESETS: readonly Preset[] = [
  { id: 'automatic', label: 'Automatic', short: '123' },
  { id: 'number', label: 'Number', short: '1.0' },
  { id: 'currency', label: 'Currency', short: '€' },
  { id: 'percent', label: 'Percent', short: '%' },
  { id: 'compact', label: 'Compact', short: '1.2K' },
  { id: 'date', label: 'Date', short: '31/12' },
  { id: 'time', label: 'Time', short: '14:05' },
  { id: 'duration', label: 'Duration', short: '3h' },
  { id: 'accounting', label: 'Accounting', short: '€ ·' },
  { id: 'scientific', label: 'Scientific', short: '1E3' },
  { id: 'fraction', label: 'Fraction', short: '½' },
  { id: 'text', label: 'Plain text', short: 'Abc' },
];

/** Decimals a preset shows when none are set; null when it has no decimals. */
export function defaultDecimals(id: PresetId): number | null {
  switch (id) {
    case 'number':
    case 'currency':
    case 'accounting':
    case 'scientific':
      return 2;
    case 'percent':
    case 'compact':
      return 1;
    default:
      return null;
  }
}

const clampDecimals = (n: number): number => Math.max(0, Math.min(6, Math.round(n)));
const zeros = (n: number): string => (n > 0 ? `.${'0'.repeat(n)}` : '');

/**
 * A number, currency or accounting code that follows the workbook's places holds PLACES where its
 * decimals go; `decimals: FOLLOW_PLACES` writes it. Like the currency's ¤, it is filled in only when drawn.
 */
export const FOLLOW_PLACES = -1;
export const PLACES = '¶';

/** Whether a code follows the workbook's places. */
export const followsPlaces = (code: string): boolean => code.includes(PLACES);

/** A code with the workbook's places put in: `places` decimals (an accounting dash gets as many ?). */
export function placesCode(code: string, places: number): string {
  if (!followsPlaces(code)) return code;
  const n = clampDecimals(places);
  return code.replaceAll(`${PLACES}?`, '?'.repeat(n)).replaceAll(PLACES, zeros(n));
}
const quote = (s: string): string => `"${s.replaceAll('"', '')}"`;

function withNegative(base: string, negative: Negative): string {
  switch (negative) {
    case 'minus':
      return base;
    case 'parens':
      return `${base}_);(${base})`;
    case 'red':
      return `${base};[Red]-${base}`;
    case 'redParens':
      return `${base}_);[Red](${base})`;
  }
}

const DATE_CODES: Readonly<Record<DateStyle, string>> = {
  short: 'dd/mm/yyyy',
  medium: 'd mmm yyyy',
  long: 'd mmmm yyyy',
  iso: 'yyyy-mm-dd',
  relative: '[Relative]',
};

/** The format code a preset and its options write. */
export function presetCode(id: PresetId, options: PresetOptions = {}): string {
  const follows = options.decimals === FOLLOW_PLACES && (id === 'number' || id === 'currency' || id === 'accounting');
  const decimals = clampDecimals(follows ? 0 : (options.decimals ?? defaultDecimals(id) ?? 0));
  const places = (n: number): string => (follows ? PLACES : zeros(n));
  const int = options.thousands === false ? '0' : '#,##0';
  const negative = options.negative ?? 'minus';
  const symbol = quote(options.symbol ?? '€');
  switch (id) {
    case 'automatic':
      return 'General';
    case 'number':
      return withNegative(int + places(decimals), negative);
    case 'currency': {
      const n = int + places(decimals);
      return withNegative(options.symbolAfter ? `${n} ${symbol}` : symbol + n, negative);
    }
    case 'accounting': {
      // Symbol pinned left by the * fill; numbers line up on the decimal.
      const n = `#,##0${places(decimals)}`;
      const dash = follows ? `"-"${PLACES}?` : `"-"${'?'.repeat(decimals)}`;
      return `_(${symbol}* ${n}_);_(${symbol}* (${n});_(${symbol}* ${dash}_);_(@_)`;
    }
    case 'percent':
      return withNegative(`${int}${zeros(decimals)}%`, negative);
    case 'compact':
      return `[Compact]${withNegative(`0${zeros(decimals)}`, negative)}`;
    case 'scientific':
      return `0${zeros(decimals)}E+00`;
    case 'fraction':
      return '# ?/?';
    case 'date':
      return DATE_CODES[options.date ?? 'medium'];
    case 'time': {
      const s = options.seconds ? ':ss' : '';
      return options.time === '12h' ? `h:mm${s} AM/PM` : `hh:mm${s}`;
    }
    case 'duration':
      return options.unit === 'hms' ? '[h]"h" mm"m" ss"s"' : '[h]"h" mm"m"';
    case 'text':
      return '@';
  }
}

export interface PresetMatch {
  readonly id: PresetId;
  readonly options: PresetOptions;
}

const SYMBOLS = ['€', '$', '£', '¥', '₩', '₺', 'CHF', 'kr'];
const NEGATIVES: readonly Negative[] = ['minus', 'parens', 'red', 'redParens'];
let known: Map<string, PresetMatch> | undefined;

function* candidates(): Generator<PresetMatch> {
  for (const id of ['automatic', 'fraction', 'text'] as const) yield { id, options: {} };
  for (const unit of ['hm', 'hms'] as const) yield { id: 'duration', options: { unit } };
  for (const date of ['medium', 'short', 'long', 'iso', 'relative'] as const) yield { id: 'date', options: { date } };
  for (const time of ['24h', '12h'] as const)
    for (const seconds of [false, true]) yield { id: 'time', options: { time, seconds } };
  for (const decimals of [0, 1, 2, 3, 4, 5, 6, FOLLOW_PLACES]) {
    if (decimals !== FOLLOW_PLACES) yield { id: 'scientific', options: { decimals } };
    for (const symbol of SYMBOLS) yield { id: 'accounting', options: { decimals, symbol } };
    for (const negative of NEGATIVES) {
      if (decimals !== FOLLOW_PLACES) yield { id: 'compact', options: { decimals, negative } };
      for (const thousands of [true, false]) {
        if (decimals !== FOLLOW_PLACES) yield { id: 'percent', options: { decimals, negative, thousands } };
        yield { id: 'number', options: { decimals, negative, thousands } };
        for (const symbol of SYMBOLS)
          for (const symbolAfter of [false, true])
            yield { id: 'currency', options: { decimals, negative, thousands, symbol, symbolAfter } };
      }
    }
  }
}

/**
 * The preset a code was written by, so a picker can show "Number · 2" for a
 * stored code. Null for any other code: the picker shows it as Custom.
 */
export function presetOf(code: string): PresetMatch | null {
  if (!known) {
    known = new Map();
    for (const match of candidates()) {
      const key = presetCode(match.id, match.options);
      if (!known.has(key)) known.set(key, match);
    }
  }
  const trimmed = code.trim();
  const hit = known.get(trimmed);
  if (hit) return hit;
  if (trimmed.toLowerCase() === 'general') return { id: 'automatic', options: {} };
  // A currency with a typed symbol (up to four characters): read it as € and put the symbol back.
  const typed = /"([^"]{1,4})"/.exec(trimmed)?.[1];
  if (typed === undefined || SYMBOLS.includes(typed)) return null;
  const asEuro = known.get(trimmed.replaceAll(`"${typed}"`, '"€"'));
  if (asEuro?.id !== 'currency' && asEuro?.id !== 'accounting') return null;
  return { id: asEuro.id, options: { ...asEuro.options, symbol: typed } };
}
