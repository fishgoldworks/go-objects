'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Objects = require('..');

for (const method of ['clone', 'deepClone']) {
  test(method + ' keeps a changing-prototype proxy within the unsupported-value policy', () => {
    function changingPrototype() {
      let reads = 0;
      const value = new Proxy(
        {},
        {
          getPrototypeOf() {
            reads++;

            return reads === 1 ? Date.prototype : null;
          }
        }
      );

      return { value, reads: () => reads };
    }

    const ordinary = changingPrototype();

    assert.equal(Objects[method](ordinary.value), ordinary.value);
    assert.ok(ordinary.reads() >= 2, 'The prototype changes between classification reads');
    const strict = changingPrototype();

    assert.throws(() => Objects[method](strict.value, { unsupported: 'throw' }), TypeError);
    assert.ok(strict.reads() >= 2);
    const input = Object.assign(Object.create(null), { answer: 42 });
    const copied = Objects[method](input);

    assert.notEqual(copied, input);
    assert.equal(Object.getPrototypeOf(copied), null);
    assert.equal(copied.answer, 42);
    const date = new Date(1234);
    const dateCopy = Objects[method](date);

    assert.notEqual(dateCopy, date);
    assert.equal(dateCopy.getTime(), date.getTime());
  });
}
