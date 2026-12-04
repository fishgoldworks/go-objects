import O = require('go-objects');
import get = require('go-objects/get');

// Numeric index signatures cover canonical spellings, not arbitrary numeric-looking strings.
const actual = { '01': 'text', '-0': 'text', '1e0': 'text', '1.0': 'text', ' 1': 'text', '1 ': 'text' };
const numeric: Record<number, number> = actual;
const leadingZero = O.get(numeric, ['01']);

// @ts-expect-error the numeric index domain says nothing about this literal string property.
leadingZero?.toFixed();
// @ts-expect-error negative zero text is distinct from the numeric zero property.
get(numeric, ['-0'])?.toFixed();
// @ts-expect-error exponent text is not a canonical numeric property spelling.
O.get(numeric, ['1e0'])?.toFixed();
// @ts-expect-error a tuple keeps the decimal point literal rather than parsing a nested path.
O(numeric).get(['1.0']).result()?.toFixed();
// @ts-expect-error surrounding whitespace does not name the canonical numeric property.
O.get(numeric, [' 1'])?.toFixed();
// @ts-expect-error trailing whitespace is literal property data too.
O.get(numeric, ['1 '])?.toFixed();
const many = O.getEach(numeric, [['01'], ['-0']]);

// @ts-expect-error batched reads use the same canonical key-resolution rule.
many[0]?.toFixed();
// @ts-expect-error a typed numeric domain cannot validate a write to an unrelated string key.
O.set(numeric, ['01'], 3);
// @ts-expect-error updater writes must not infer an unrelated numeric destination.
O.update(numeric, ['1e0'], () => 3);
// @ts-expect-error batches must not bypass the numeric spelling boundary.
O.setEach(numeric, [['-0']], 3);
const picked = O.pick(numeric, ['01']);

// @ts-expect-error selecting an unrelated string does not select the numeric key domain.
picked[0]?.toFixed();
const omitted = O.omit(numeric, ['01']);
const retained: number = omitted[0]!;
const changed = O.setImmutable(numeric, ['01'], 'new');
const retainedNumeric: number | undefined = changed[0];
const changedText: string = changed['01'];
const canonicalZero: number | undefined = O.get(numeric, ['0']);
const canonicalOne: number | undefined = O.get(numeric, ['1']);
const canonicalNegative: number | undefined = O.get(numeric, ['-1']);
const numericZero: number | undefined = O.get(numeric, [0]);
const numericNegative: number | undefined = O.get(numeric, [-1]);

O.set(numeric, ['0'], 3);
O.update(numeric, ['-1'], (value) => (value ?? 0) + 1);
O.setEach(numeric, [['1'], [-1]], 3);
const exactLeading: string | undefined = O.get(actual, ['01']);
const exactNegative: string | undefined = O.get(actual, ['-0']);
const exactExponent: string | undefined = O.get(actual, ['1e0']);
const exactDecimal: string | undefined = O.get(actual, ['1.0']);
const exactWhitespace: string | undefined = O.get(actual, [' 1']);
const selectedExact: string = O.pick(actual, ['01'])['01'];

O.set(actual, ['01'], 'updated');

// A numeric template domain can also contain noncanonical spellings.
declare const numericText: `${number}`;

// @ts-expect-error a numeric-looking string domain is not a canonical numeric key guarantee.
O.get(numeric, [numericText])?.toFixed();
// @ts-expect-error dynamic numeric-looking strings must not validate a numeric-domain write.
O.set(numeric, [numericText], 3);
const numericStrings: Record<`${number}`, number> = {};

// An explicitly declared template index domain does cover its noncanonical members.
O.set(numericStrings, ['01'], 3);
const explicitPattern: number | undefined = O.get(numericStrings, ['01']);
