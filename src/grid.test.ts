import { describe, expect, it } from 'vitest';
import {
  automaticShorter,
  formatCode,
  formatText,
  isValidCode,
  presetCode,
  presetOf,
  PRESETS,
  type PresetId,
} from './index.ts';

// 30 Oct 2026 as a serial date.
const OCT_30 = 46325;

describe('presets', () => {
  const samples: [PresetId, number, string][] = [
    ['automatic', 12345.6, '12,345.6'],
    ['number', 1234.5, '1,234.50'],
    ['currency', 1234.5, '€1,234.50'],
    ['percent', 0.125, '12.5%'],
    ['compact', 1234, '1.2K'],
    ['date', OCT_30, '30 Oct 2026'],
    ['duration', 200 / 1440, '3h 20m'],
    ['time', 14 / 24 + 5 / 1440, '14:05'],
    ['scientific', 12345, '1.23E+04'],
    ['fraction', 1.5, '1 1/2'],
  ];
  it.each(samples)('%s shows its sample', (id, value, text) => {
    expect(formatText(presetCode(id), value)).toBe(text);
  });

  it('every preset writes a valid code that reads back as the same preset', () => {
    for (const { id } of PRESETS) {
      const code = presetCode(id);
      expect(isValidCode(code), code).toBe(true);
      expect(presetOf(code)?.id, code).toBe(id);
    }
  });

  it('takes decimals, thousands, symbol and its position', () => {
    expect(formatText(presetCode('number', { decimals: 0 }), 1234.5)).toBe('1,235');
    expect(formatText(presetCode('number', { decimals: 3, thousands: false }), 1234.5)).toBe('1234.500');
    expect(formatText(presetCode('currency', { symbol: '$' }), 1234.5)).toBe('$1,234.50');
    expect(formatText(presetCode('currency', { symbolAfter: true }), 1234.5, { locale: 'de-DE' })).toBe('1.234,50 €');
    expect(formatText(presetCode('percent', { decimals: 0 }), 0.125)).toBe('13%');
    expect(presetOf(presetCode('currency', { decimals: 0, symbol: '$' }))).toEqual({
      id: 'currency',
      options: { decimals: 0, negative: 'minus', thousands: true, symbol: '$', symbolAfter: false },
    });
    expect(presetOf('0.000"x"')).toBeNull();
    expect(presetOf('general')?.id).toBe('automatic');
  });

  it('Automatic: 10 significant digits, thousands from 5 whole digits', () => {
    const auto = presetCode('automatic');
    expect(formatText(auto, 2026)).toBe('2026');
    expect(formatText(auto, 1234.5)).toBe('1234.5');
    expect(formatText(auto, 12500)).toBe('12,500');
    expect(formatText(auto, Math.PI)).toBe('3.141592654');
    expect(formatText(auto, 0.1 + 0.2)).toBe('0.3');
    expect(formatText(auto, 1 / 3)).toBe('0.333333333');
  });

  it('Automatic gets shorter to fit: fewer places, then E notation, never # signs', () => {
    expect(automaticShorter(Math.PI).slice(0, 3)).toEqual(['3.14159265', '3.1415927', '3.141593']);
    expect(automaticShorter(Math.PI).at(-1)).toBe('3');
    expect(automaticShorter(123456789012)).toEqual(['1.2346E+11', '1.235E+11', '1.23E+11', '1.2E+11', '1E+11']);
    expect(automaticShorter(42)).toEqual([]);
  });

  it('shows negatives four ways', () => {
    expect(formatText(presetCode('number', { decimals: 0 }), -1234)).toBe('-1,234');
    expect(formatText(presetCode('number', { decimals: 0, negative: 'parens' }), -1234)).toBe('(1,234)');
    expect(formatText(presetCode('number', { decimals: 0, negative: 'parens' }), 1234)).toBe('1,234 ');
    const red = formatCode(presetCode('number', { decimals: 0, negative: 'red' }), -1234);
    expect(red).toEqual({ text: '-1,234', color: 'red' });
    expect(formatCode(presetCode('number', { decimals: 0, negative: 'redParens' }), -1234).text).toBe('(1,234)');
    expect(formatCode(presetCode('number', { negative: 'red' }), 1234).color).toBeUndefined();
  });

  it('dates: short, long, ISO', () => {
    expect(formatText(presetCode('date'), OCT_30)).toBe('30 Oct 2026');
    expect(formatText(presetCode('date', { date: 'short' }), OCT_30)).toBe('30/10/2026');
    expect(formatText(presetCode('date', { date: 'long' }), OCT_30)).toBe('30 October 2026');
    expect(formatText(presetCode('date', { date: 'iso' }), OCT_30)).toBe('2026-10-30');
    expect(formatText(presetCode('time', { time: '12h' }), 14 / 24 + 5 / 1440)).toBe('2:05 PM');
  });

  it('times with seconds, durations in h m or h m s', () => {
    const t = 14 / 24 + 5 / 1440 + 9 / 86400;
    expect(formatText(presetCode('time', { seconds: true }), t)).toBe('14:05:09');
    expect(formatText(presetCode('time', { time: '12h', seconds: true }), t)).toBe('2:05:09 PM');
    expect(presetOf('hh:mm:ss')).toEqual({ id: 'time', options: { time: '24h', seconds: true } });
    expect(formatText(presetCode('duration', { unit: 'hms' }), 3 / 24 + 20 / 1440 + 5 / 86400)).toBe('3h 20m 05s');
    expect(presetOf(presetCode('duration', { unit: 'hms' }))?.options).toEqual({ unit: 'hms' });
  });

  it('a typed currency symbol still reads as Currency', () => {
    const code = presetCode('currency', { symbol: 'R$', decimals: 2 });
    expect(formatText(code, 1234.5)).toBe('R$1,234.50');
    expect(presetOf(code)).toEqual({
      id: 'currency',
      options: { decimals: 2, negative: 'minus', thousands: true, symbol: 'R$', symbolAfter: false },
    });
    expect(presetOf('"abcde"0')).toBeNull();
  });

  it('plain text keeps what was typed', () => {
    expect(formatText(presetCode('text'), '007')).toBe('007');
  });
});

describe('Automatic', () => {
  it('groups thousands from 5 whole digits and shows only the decimals the value needs', () => {
    expect(formatText('General', 1234)).toBe('1234');
    expect(formatText('General', 12345)).toBe('12,345');
    expect(formatText('General', 12345.5)).toBe('12,345.5');
    expect(formatText('General', 0.125)).toBe('0.125');
    expect(formatText('General', -0.00001)).toBe('-0.00001');
    expect(formatText('General', -1e-12)).toBe('0');
    expect(formatText('General', -1234.5)).toBe('-1234.5');
    expect(formatText('', 1234.5)).toBe('1234.5');
  });
  it('follows the view precision, grouping, percent and locale', () => {
    expect(formatText('General', 1.23456, { maximumFractionDigits: 4 })).toBe('1.2346');
    expect(formatText('General', 12345.5, { grouping: false })).toBe('12345.5');
    expect(formatText('General', 0.125, { percent: true })).toBe('12.5%');
    expect(formatText('General', 12345.5, { locale: 'de-DE' })).toBe('12.345,5');
    expect(formatText('General', 1234, { locale: 'de-DE' })).toBe('1234');
  });
  it('falls back to Excel General for huge numbers', () => {
    expect(formatText('General', 1e20)).toBe('1E+20');
  });
});

describe('extensions', () => {
  it('[Compact] picks K, M, B or T', () => {
    const code = presetCode('compact');
    expect(formatText(code, 999)).toBe('999.0');
    expect(formatText(code, 3_400_000)).toBe('3.4M');
    expect(formatText(code, 5_600_000_000)).toBe('5.6B');
    expect(formatText(code, 7.2e12)).toBe('7.2T');
    expect(formatText(code, -1234)).toBe('-1.2K');
    expect(formatText(presetCode('compact', { negative: 'parens' }), -1234)).toBe('(1.2K)');
    // Rounding up crosses into the next letter.
    expect(formatText(code, 999_960)).toBe('1.0M');
    expect(formatText(presetCode('compact', { decimals: 0 }), 1500, { locale: 'de-DE' })).toBe('2K');
  });

  it('[Relative] counts whole days from now', () => {
    const now = OCT_30 + 0.5;
    const code = presetCode('date', { date: 'relative' });
    expect(formatText(code, OCT_30, { now })).toBe('today');
    expect(formatText(code, OCT_30 - 1, { now })).toBe('yesterday');
    expect(formatText(code, OCT_30 - 3, { now })).toBe('3 days ago');
    expect(formatText(code, OCT_30 + 14, { now })).toBe('in 2 weeks');
    expect(formatText(code, OCT_30 - 400, { now })).toBe('last year');
  });

  it('accounting pins the symbol left and lines numbers up on the decimal', () => {
    const code = presetCode('accounting');
    expect(formatCode(code, 1234.5)).toEqual({
      text: '€ 1,234.50',
      fill: { before: ' €', after: '1,234.50 ' },
    });
    expect(formatCode(code, -1234.5).fill).toEqual({ before: ' €', after: '(1,234.50)' });
    expect(formatCode(code, 0).fill?.after).toBe('-   ');
  });

  it('maps section colors through the colors option', () => {
    const colors = { blue: '#2B59F0', green: '#1F7A3A' };
    expect(formatCode('[Blue]0', 1, { colors }).color).toBe('#2B59F0');
    expect(formatCode('[Green]0', 1, { colors }).color).toBe('#1F7A3A');
    expect(formatCode('[Magenta]0', 1, { colors }).color).toBe('magenta');
    expect(formatCode('[Magenta]0', 1).color).toBe('magenta');
    expect(formatCode('[Color10]0', 1).color).toMatch(/^#[0-9A-F]{6}$/i);
  });

  it('an invalid code shows ###### instead of throwing', () => {
    expect(isValidCode('0.0.0"')).toBe(false);
    expect(formatText('0.0.0"', 1)).toBe('######');
  });
});
