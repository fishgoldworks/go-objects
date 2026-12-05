'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm'),
  fs = require('node:fs'),
  path = require('node:path'),
  { createRequire } = require('node:module');

test('cloning loads and preserves ordinary graphs without newer optional native constructors', () => {
  const filename = path.resolve(__dirname, '../src/internal/clone.js'),
    output = { exports: {} };
  const sandbox = {
    module: output,
    require: createRequire(filename),
    BigInt: undefined,
    BigInt64Array: undefined,
    BigUint64Array: undefined,
    AggregateError: undefined,
    Float16Array: undefined
  };

  vm.runInNewContext(fs.readFileSync(filename, 'utf8'), sandbox, { filename });
  const source = { value: 42 };

  source.self = source;
  const clone = output.exports.deepClone(source);

  assert.notEqual(clone, source);
  assert.equal(clone.self, clone);
  assert.equal(clone.value, 42);
  assert.equal(typeof globalThis.BigInt, 'function');
});

for (const failure of ['SyntaxError', 'TypeError']) {
  test('cloning handles a failed buffer probe and a RegExp probe throwing ' + failure, () => {
    const filename = path.resolve(__dirname, '../src/internal/clone.js'),
      output = { exports: {} };
    const context = vm.createContext({ assert, failure, module: output, require: createRequire(filename) });

    vm.runInContext(
      `
        delete ArrayBuffer.prototype.resizable;
        delete RegExp.prototype.hasIndices;
        const construct = Reflect.construct;
        Reflect.construct = (target, args, newTarget = target) => {
          if (target === ArrayBuffer) throw new TypeError('ArrayBuffer probe unavailable');
          if (target === RegExp && args[1] === 'd') throw new globalThis[failure]('RegExp probe unavailable');
          return construct(target, args, newTarget);
        };
      `,
      context
    );
    vm.runInContext(fs.readFileSync(filename, 'utf8'), context, { filename });
    vm.runInContext(
      `
        const buffer = new ArrayBuffer(8), pattern = /abc/gi;
        for (const copy of [module.exports.clone, module.exports.deepClone]) {
          assert.equal(copy(buffer), buffer);
          assert.throws(() => copy(buffer, { unsupported: 'throw' }), TypeError);
          if (failure === 'SyntaxError') {
            const result = copy(pattern, { unsupported: 'throw' });
            assert.notEqual(result, pattern);
            assert.equal(result.source, 'abc');
            assert.equal(result.flags, 'gi');
          } else {
            assert.equal(copy(pattern), pattern);
            assert.throws(() => copy(pattern, { unsupported: 'throw' }), TypeError);
          }
        }
      `,
      context
    );
  });
}

const { spawnSync } = require('node:child_process');
const optionalNames = ['BigInt', 'BigInt64Array', 'BigUint64Array', 'AggregateError', 'Float16Array', 'Buffer'];
const optionalMembers = [
  'Buffer.from',
  'Buffer.isBuffer',
  'ArrayBuffer.prototype.resizable',
  'RegExp.prototype.hasIndices',
  'RegExp.prototype.dotAll',
  'RegExp.prototype.unicodeSets'
];

for (const removed of [
  [],
  ...optionalNames.map((name) => [name]),
  ['BigInt', 'BigInt64Array', 'BigUint64Array'],
  optionalNames,
  ...optionalMembers.map((name) => [name]),
  ['Buffer.from', 'Buffer.isBuffer'],
  ['ArrayBuffer.prototype.resizable', 'ArrayBuffer.prototype.maxByteLength', 'ArrayBuffer.prototype.resize'],
  optionalMembers,
  [...optionalNames, ...optionalMembers]
]) {
  test('fresh package graphs with optional globals absent: ' + (removed.join(', ') || 'native controls'), () => {
    const child = spawnSync(
      process.execPath,
      [path.join(__dirname, 'fixtures/optional-capabilities.cjs'), JSON.stringify(removed)],
      {
        encoding: 'utf8',
        timeout: 30000
      }
    );

    assert.equal(child.status, 0, child.error?.message || child.stderr || child.stdout);
    assert.ok(child.stdout.includes('Optional capability imports completed: 11 surfaces'));
  });
}

test('cloning uses native readers captured before later removal', () => {
  const child = spawnSync(
    process.execPath,
    [
      '-e',
      String.raw`
        const assert = require('node:assert/strict');
        const { clone, deepClone } = require('./src/internal/clone');
        const resizable = new ArrayBuffer(4, { maxByteLength: 8 });
        const fixed = new Uint8Array([1, 2]).buffer;
        const pattern = /^.$/s;
        pattern.lastIndex = 2;
        Object.defineProperty(pattern, 'dotAll', { get() { throw Error('user getter'); } });
        delete RegExp.prototype.source;
        delete RegExp.prototype.dotAll;
        delete ArrayBuffer.prototype.resizable;

        for (const copy of [clone, deepClone]) {
          const result = copy(pattern, { unsupported: 'throw' });
          assert.notEqual(result, pattern);
          assert.equal(result.lastIndex, 2);
          assert.notEqual(RegExp.prototype.exec.call(result, '\n'), null);
          assert.notEqual(copy(fixed), fixed);
          assert.deepEqual(Array.from(new Uint8Array(copy(fixed))), [1, 2]);
          if (typeof ArrayBuffer.prototype.resize === 'function') {
            assert.equal(copy(resizable), resizable);
            assert.throws(() => copy(resizable, { unsupported: 'throw' }), TypeError);
          }
        }
      `
    ],
    { cwd: path.resolve(__dirname, '..'), encoding: 'utf8', timeout: 10000 }
  );

  assert.equal(child.status, 0, child.error?.message || child.stderr || child.stdout);
});
