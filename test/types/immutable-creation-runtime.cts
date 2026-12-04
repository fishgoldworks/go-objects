import O = require('go-objects');
import setImmutable = require('go-objects/setImmutable');
import updateImmutable = require('go-objects/updateImmutable');

function equal(actual: unknown, expected: unknown): void {
  if (!Object.is(actual, expected)) throw new Error('Immutable creation runtime/type mismatch');
}

type Row = { name: string; age: number };
const rows: Row[] = [];
const changedRows = setImmutable(rows, [0, 'name'], 'new');

equal(changedRows[0]!.name, 'new');
equal('age' in changedRows[0]!, false);
equal(rows.length, 0);
const users: Record<string, Row> = {};
const changedUsers = updateImmutable(users, ['new', 'name'], () => 'new');

equal(changedUsers.new!.name, 'new');
equal('age' in changedUsers.new!, false);
equal(O.has(users, ['new']), false);
const wrapped = O(rows).updateImmutable([0, 'name'], () => 'wrapped');

equal(wrapped.unwrap()[0]!.name, 'wrapped');
equal('age' in wrapped.unwrap()[0]!, false);
equal(wrapped.unwrap(), wrapped.result());
const present = O.setImmutable({ row: { name: 'old', age: 42 } }, ['row', 'name'], 'new');
const age: number = present.row.age;

equal(age.toFixed(), '42');
const indexed = O.setImmutable([1, 2], [0], false);

equal(indexed.map(String).join(','), 'false,2');
const named = O.setImmutable([1, 2], ['map'], false);

if (typeof named !== 'object' || named === null) throw new Error('Expected an array object');
equal(Reflect.get(named, 'map'), false);
const iterated = O([1]).setImmutable([Symbol.iterator], false).unwrap();

if (typeof iterated !== 'object' || iterated === null) throw new Error('Expected an array object');
equal(Reflect.get(iterated, Symbol.iterator), false);
function addOffset(this: { offset: number }, current: number | undefined): number {
  return this.offset + (current ?? 0);
}

const target = { count: 1 };

equal(O.update(target, 'count', addOffset.bind({ offset: 2 })), 1);
equal(target.count, 3);
const updated = updateImmutable(target, 'count', function (this: void, current) {
  equal(this, undefined);

  return (current ?? 0) + 1;
});

equal(updated.count, 4);
equal(target.count, 3);
equal(
  O(target)
    .update('count', (current) => (current ?? 0) + 1)
    .unwrap().count,
  4
);

// Noncanonical numeric-looking keys are literal strings at runtime.
const actual = { '01': 'leading zero', '-0': 'signed zero', '1e0': 'exponent', '1': 42 };
const numeric: Record<number, number> = actual;

for (const key of ['01', '-0', '1e0'] as const) {
  const value = O.get(numeric, [key]);

  if (typeof value !== 'string') throw new Error('Expected a literal string-keyed value');
  equal(value.length > 0, true);
}

equal(O.get(numeric, ['1']), 42);
