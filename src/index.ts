/**
 * Spreadsheet number formats: Excel-style format codes (forked from numfmt, see ./excel) plus presets and a few
 * extensions ([Compact], [Relative], Automatic).
 */
export {
  automaticShorter,
  formatCode,
  formatText,
  isValidCode,
  UNIX_EPOCH_SERIAL,
  type Display,
  type FormatInput,
  type GridFormatOptions,
  type SectionColor,
} from './format.ts';
export {
  FOLLOW_PLACES,
  PLACES,
  PRESETS,
  defaultDecimals,
  followsPlaces,
  placesCode,
  presetCode,
  presetOf,
  type DateStyle,
  type DurationUnit,
  type Negative,
  type Preset,
  type PresetId,
  type PresetMatch,
  type PresetOptions,
  type TimeStyle,
} from './presets.ts';
export { dateFromSerial, dateToSerial, isDateFormat, isPercentFormat, isTextFormat } from './excel/index.ts';
