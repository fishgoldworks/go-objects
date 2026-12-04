import O = require('go-objects');
import setImmutable = require('go-objects/setImmutable');
import updateImmutable = require('go-objects/updateImmutable');
import unsetImmutable = require('go-objects/unsetImmutable');
import update = require('go-objects/update');

// Missing intermediate entries can create a partial child, even with a declared element schema.
type Row = { readonly name: string; readonly age: number; active?: boolean };
const rows: Row[] = [];
const changedRows = O.setImmutable(rows, [0, 'name'], 'new');
const rowName: string = changedRows[0]!.name;

// @ts-expect-error a newly created element has no age.
changedRows[0]!.age.toFixed();
if ('age' in changedRows[0]!) {
  const oldAge: number = changedRows[0]!.age;

  // @ts-expect-error a retained sibling keeps its readonly declaration.
  changedRows[0]!.age = 1;
}

const nested = O.updateImmutable({ rows, stable: true }, ['rows', '0', 'name'], () => 'new');
const stable: boolean = nested.stable;

// @ts-expect-error numeric string indices can create a partial child too.
nested.rows[0]!.age.toFixed();
const users: Record<string, Row> = {};
const changedUsers = setImmutable(users, ['new', 'name'], 'new');
const userName: string = changedUsers.new!.name;

// @ts-expect-error an absent dictionary entry has no uncreated age.
changedUsers.new!.age.toFixed();
// @ts-expect-error reads through the covering index domain may find the changed child.
changedUsers['other']!.age.toFixed();
const numbered: Record<number, Row> = {};
const changedNumbered = updateImmutable(numbered, ['0', 'name'], () => 'new');

// @ts-expect-error canonical string keys address the numeric index domain.
changedNumbered[0]!.age.toFixed();
const id = Symbol('selected');
const symbols: Record<symbol, Row> = {};
const changedSymbols = O.setImmutable(symbols, [id, 'name'], 'new');

// @ts-expect-error an absent symbol entry has no age.
changedSymbols[id]!.age.toFixed();
const patterned: Record<`user_${string}`, Row> = {};
const changedPattern = O(patterned).setImmutable(['user_new', 'name'], 'new').unwrap();

// @ts-expect-error matching a template index domain does not guarantee an existing entry.
changedPattern.user_new!.age.toFixed();
const readonlyRows: readonly Row[] = rows;
const changedReadonly = O(readonlyRows)
  .updateImmutable([0, 'name'], () => 'new')
  .unwrap();

// @ts-expect-error possible no-ops retain readonly array constraints.
changedReadonly.push({ name: 'new', age: 1 });
// @ts-expect-error readonly arrays can contain a newly created partial element.
changedReadonly[0]!.age.toFixed();
const optional: { row?: Row; readonly stable: number } = { stable: 1 };
const changedOptional = O.setImmutable(optional, ['row', 'name'], 'new');

// @ts-expect-error optional parents can be created without age.
changedOptional.row.age.toFixed();
// @ts-expect-error unrelated readonly fields remain readonly.
changedOptional.stable = 2;
const present: { readonly row: Row; readonly optional?: boolean } = { row: { name: 'old', age: 1 } };
const changedPresent = O.setImmutable(present, ['row', 'name'], 'new');
const presentAge: number = changedPresent.row.age;
const presentOptional: boolean | undefined = changedPresent.optional;

// @ts-expect-error guaranteed readonly siblings retain their modifiers.
changedPresent.row.age = 2;
const fixed: { fixed: Row; [key: string]: Row } = { fixed: { name: 'old', age: 1 } };
const changedFixed = O.setImmutable(fixed, ['fixed', 'name'], 'new');
const fixedAge: number = changedFixed.fixed.age;
const tuple: readonly [Row, Row] = [
  { name: 'first', age: 1 },
  { name: 'second', age: 2 }
];
const changedTuple = O.setImmutable(tuple, [0, 'name'], 'new');
const tupleAge: number = changedTuple[0]!.age;
const numeric = O.setImmutable([1, 2], [0], false);
const numericValues: (number | boolean)[] = numeric.map((value) => value);
const numericString = O.setImmutable([1, 2], ['0'], false);
const numericStringValues: (number | boolean)[] = numericString.map((value) => value);
const deletedIndex = unsetImmutable([1, 2], [0]);
const deletedValues: (number | undefined)[] = deletedIndex.map((value) => value);

// Non-index array writes can replace native methods or the iterator itself.
const changedMethod = O.setImmutable([1, 2], ['map'], false);

// @ts-expect-error map was replaced, so the result cannot promise a callable native method.
changedMethod.map((value) => value);
const changedIterator = updateImmutable([1, 2], [Symbol.iterator], () => false);

// @ts-expect-error the iterator may have been replaced by non-callable data.
for (const value of changedIterator) void value;
const deletedMethod = O([1, 2]).unsetImmutable(['map']).unwrap();

// @ts-expect-error own method overrides and inherited methods require a conservative result.
deletedMethod.map((value) => value);
const changedExtra = setImmutable([1, 2], ['01'], false);

// @ts-expect-error noncanonical numeric-looking properties are array extras.
changedExtra.map((value) => value);

// Updaters are invoked without a receiver; binding supplies one explicitly.
function needsReceiver(this: { offset: number }, value: number | undefined) {
  return (value ?? 0) + this.offset;
}

const input = { n: 1 };

// @ts-expect-error the immutable updater receives no object receiver.
O.updateImmutable(input, 'n', needsReceiver);
// @ts-expect-error focused immutable imports enforce the same receiver contract.
updateImmutable(input, 'n', needsReceiver);
// @ts-expect-error immutable wrappers do not bind the updater receiver.
O(input).updateImmutable('n', needsReceiver);
// @ts-expect-error mutable updaters receive no object receiver.
O.update(input, 'n', needsReceiver);
// @ts-expect-error focused mutable imports enforce the same receiver contract.
update(input, 'n', needsReceiver);
// @ts-expect-error mutable wrappers do not bind the updater receiver.
O(input).update('n', needsReceiver);
const bound = needsReceiver.bind({ offset: 1 });

O.updateImmutable(input, 'n', bound);
updateImmutable(input, 'n', (value) => (value ?? 0) + 1);
O(input).updateImmutable('n', function (value) {
  return (value ?? 0) + 1;
});
O.update(input, 'n', bound);
update(input, 'n', (value) => (value ?? 0) + 1);
O(input).update('n', function (value) {
  return (value ?? 0) + 1;
});
