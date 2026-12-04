'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const O = require('..');
const foreign = vm.runInNewContext('[Boolean.prototype, Number.prototype, String.prototype]');
const cases = [
  ['Boolean', Boolean, false],
  ['Number', Number, 0],
  ['String', String, '']
];

for (const method of ['clone', 'deepClone']) {
  for (const [index, [name, Native, expected]] of cases.entries()) {
    for (const [realm, source] of [
      ['local', Native.prototype],
      ['foreign', foreign[index]]
    ]) {
      test(`${method} preserves native boxed state when copying ${realm} ${name}.prototype`, () => {
        const copy = O[method](source);

        assert.notEqual(copy, source);
        assert.equal(Native.prototype.valueOf.call(copy), expected);
        assert.deepEqual(Object.getOwnPropertyDescriptors(copy), Object.getOwnPropertyDescriptors(source));
        assert.equal(Native.prototype.valueOf.call(source), expected);
        if (method === 'clone')
          assert.equal(Native.prototype.valueOf.call(O.clone(source, { unsupported: 'throw' })), expected);
      });
    }

    test(`${method} retains ordinary ${name} wrapper state`, () => {
      const source = new Native(expected);
      const copy = O[method](source, { unsupported: 'throw' });

      assert.notEqual(copy, source);
      assert.equal(Native.prototype.valueOf.call(copy), expected);
    });
  }

  test(`${method} keeps records with native constructor data as records`, () => {
    for (const Native of [Boolean, Number, String]) {
      const source = { constructor: Native, n: 1 };
      const copy = O[method](source);

      assert.notEqual(copy, source);
      assert.equal(Object.getPrototypeOf(copy), Object.prototype);
      assert.deepEqual(copy, source);
    }

    const source = Object.assign(Object.create(null), { constructor: Number, n: 1 });
    const copy = O[method](source);

    assert.equal(Object.getPrototypeOf(copy), null);
    assert.deepEqual(copy, source);
  });

  test(`${method} preserves an ordinary record's constructor accessor without evaluating it`, () => {
    let reads = 0;
    const source = Object.defineProperty({}, 'constructor', {
      get() {
        reads++;
        throw new Error('constructor getter');
      },
      enumerable: true
    });
    const copy = O[method](source, { unsupported: 'throw' });

    assert.notEqual(copy, source);
    assert.equal(Object.getPrototypeOf(copy), Object.prototype);
    assert.deepEqual(
      Object.getOwnPropertyDescriptor(copy, 'constructor'),
      Object.getOwnPropertyDescriptor(source, 'constructor')
    );
    assert.equal(reads, 0);
  });
}
