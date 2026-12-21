# @siffralabs/numfmt

Spreadsheet number formats for JavaScript: give it a value and an Excel-style format code, and it gives you the
text a cell shows. It is what [Siffra](https://siffra.io) uses to draw numbers, dates and times.

- `src/excel/` is forked from [numfmt](https://github.com/borgar/numfmt) by Borgar Þorsteinsson (MIT, see
  `LICENSE`), at commit `02973440` (v4.1.1). It parses and runs Excel-style (ECMA-376) format codes: sections,
  `[Red]` colors, `[>=1000]` conditions, literals, dates, durations, fractions and locales. Its unit tests come
  along in `src/excel/tests/`.
- `src/presets.ts` holds the presets. A preset only writes a code (`presetCode`), and `presetOf` reads a stored
  code back as a preset.
- `src/format.ts` is what you call (`formatCode`, `formatText`): Automatic, the extensions below, section colors
  and the Accounting fill split.

## Install

Not on npm yet. Until it is, take it from git, pinned to a tag:

```json
{ "dependencies": { "@siffralabs/numfmt": "git+https://github.com/siffra-io/numfmt.git#v0.1.0" } }
```

The package ships TypeScript source (`src/index.ts`); a bundler such as Vite or esbuild compiles it.

```ts
import { formatCode, presetCode } from '@siffralabs/numfmt';

formatCode('#,##0.00', 1234.5).text; // '1,234.50'
formatCode('0;[Red]-0', -3, { colors: { red: '#C42B2B' } }); // { text: '-3', color: '#C42B2B' }
formatCode(presetCode('date', { date: 'iso' }), 46325).text; // '2026-10-30'
```

A `[Red]`, `[Blue]`… section color comes back as its lower-case name unless `colors` maps it to your own value.

## Extensions

| Code           | Shows                   | Why it is not plain Excel                                                                                                   |
| -------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `General`      | `12,500`, `3.141592654` | Automatic groups thousands from five whole digits and shows only the decimals the value needs, up to 10 significant digits. |
| `[Compact]0.0` | `1.2K`, `3.4M`, `5.6B`  | Picks the letter from the value. Excel can only do two steps with conditions.                                               |
| `[Relative]`   | `today`, `3 days ago`   | Excel has no relative dates.                                                                                                |

These are not Excel codes and have no Excel fallback.

## Differences from upstream

- `parseValue` (reading typed input into values) is left out: input parsing
  belongs to the engine.
- The large table-driven tests (`ssf-dates`, `ssf-times`, `ssf-cal`,
  `parseValue-excel`, about 95 MB of fixtures) are left out. Run them in an
  upstream checkout when porting a change.
- Formatted with Prettier, `format()` and `formatColor()` take `unknown`
  instead of `any`, the `@ts-ignore`s are gone, and array reads carry `!` for
  `noUncheckedIndexedAccess`. `eslint.config.js` relaxes a few strict rules
  for that folder only, so the logic stays line for line with upstream.

When porting an upstream fix, change `src/excel/` and keep its tests passing.
New behavior goes in `src/format.ts` or `src/presets.ts`.

## Development

```sh
pnpm install
pnpm check   # type check, lint, tests
```
