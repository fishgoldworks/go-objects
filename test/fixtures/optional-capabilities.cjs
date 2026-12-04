'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');
const root = path.resolve(__dirname, '../..');
const removed = JSON.parse(process.argv[2]);
const values = new Map();

for (const name of ['BigInt', 'BigInt64Array', 'BigUint64Array', 'AggregateError', 'Float16Array', 'Buffer']) {
  const Native = globalThis[name];

  if (typeof Native !== 'function') continue;
  const value =
    name === 'BigInt'
      ? Object(Native(3))
      : name === 'AggregateError'
        ? new Native([{ n: 1 }], 'many')
        : name === 'Buffer'
          ? Native.from([1, 2])
          : name.startsWith('Big')
            ? new Native([3n])
            : new Native([1, 2]);

  values.set(name, value);
}

const foreignDate = vm.runInNewContext('new Date(4)');
const foreignBigInt = vm.runInNewContext('Object(3n)');
const resizableBuffers =
  typeof ArrayBuffer.prototype.resize === 'function'
    ? [new ArrayBuffer(4, { maxByteLength: 8 }), new ArrayBuffer(4, { maxByteLength: 4 })]
    : [];
const resizableStorage = resizableBuffers.flatMap((buffer) => [buffer, new DataView(buffer), new Uint8Array(buffer)]);
const fixedStorage = new Uint8Array([1, 2, 3]).buffer;
const unknownResizability = resizableBuffers.length > 0 && removed.includes('ArrayBuffer.prototype.resizable');

function forbiddenRead() {
  throw new Error('Cloning must use native buffer and view readers.');
}

for (const buffer of resizableBuffers) {
  Object.defineProperty(buffer, 'resizable', { get: forbiddenRead });
  Object.defineProperty(buffer, 'maxByteLength', { get: forbiddenRead });
}

for (const view of resizableStorage.filter(ArrayBuffer.isView)) {
  Object.defineProperty(view, 'buffer', { get: forbiddenRead });
}

const optionalRegexFlags = [
  ['hasIndices', 'd'],
  ['dotAll', 's'],
  ['unicodeSets', 'v']
].filter(([name]) => typeof Object.getOwnPropertyDescriptor(RegExp.prototype, name)?.get === 'function');
const unreadableRegexFlags = optionalRegexFlags.filter(([name]) => removed.includes('RegExp.prototype.' + name));
const retainedPatterns = unreadableRegexFlags.map(([, flag]) => new RegExp('^.$', flag));

function removeCapabilities(removed, scope) {
  for (const name of removed) {
    if (name.startsWith('Buffer.')) continue;
    const parts = name.split('.');

    if (parts.length === 1) scope[name] = undefined;
    else {
      const owner = parts.slice(0, -1).reduce((value, key) => value[key], scope);

      Reflect.deleteProperty(owner, parts[parts.length - 1]);
    }
  }

  if (!scope.Buffer || !removed.some((name) => name.startsWith('Buffer.'))) {
    return;
  }

  // Keep Node's own Buffer intact while simulating an incomplete host global.
  const native = scope.Buffer;

  function PartialBuffer() {}

  Object.setPrototypeOf(PartialBuffer, Object.getPrototypeOf(native));
  PartialBuffer.prototype = native.prototype;
  if (!removed.includes('Buffer.from')) PartialBuffer.from = native.from;
  if (!removed.includes('Buffer.isBuffer')) PartialBuffer.isBuffer = native.isBuffer;
  scope.Buffer = PartialBuffer;
}

removeCapabilities(removed, globalThis);

function check(api, label) {
  assert.equal(api.get({ a: { b: 42 } }, 'a.b'), 42, label);
  const original = { n: 1 };

  original.self = original;
  const copy = api.deepClone(original);

  assert.notEqual(copy, original, label);
  assert.equal(copy.self, copy, label);
  assert.equal(copy.n, 1, label);
  const date = api.deepClone(foreignDate);

  assert.notEqual(date, foreignDate, label);
  assert.equal(Date.prototype.getTime.call(date), 4, label);
  for (const [name, value] of values) {
    const missing =
      removed.includes(name) ||
      (name === 'Buffer' && removed.some((item) => item.startsWith('Buffer.'))) ||
      (unknownResizability && ArrayBuffer.isView(value));

    if (missing) {
      assert.equal(api.deepClone(value), value, label + ':' + name);
      assert.throws(() => api.deepClone(value, { unsupported: 'throw' }), { name: 'TypeError' });
    } else {
      assert.notEqual(api.deepClone(value), value, label + ':' + name);
    }
  }

  if (removed.includes('BigInt')) {
    assert.equal(api.deepClone(foreignBigInt), foreignBigInt);
    assert.throws(() => api.deepClone(foreignBigInt, { unsupported: 'throw' }), { name: 'TypeError' });
  } else assert.notEqual(api.deepClone(foreignBigInt), foreignBigInt);

  for (const storage of resizableStorage) {
    for (const clone of [api.clone, api.deepClone]) {
      assert.equal(clone(storage), storage, label + ': retained resizable storage');
      assert.throws(() => clone(storage, { unsupported: 'throw' }), { name: 'TypeError' });
    }
  }

  for (const clone of [api.clone, api.deepClone]) {
    if (unknownResizability) {
      assert.equal(clone(fixedStorage), fixedStorage, label + ': fixedness is unknown without a reader');
      assert.throws(() => clone(fixedStorage, { unsupported: 'throw' }), { name: 'TypeError' });
    } else {
      const fixedCopy = clone(fixedStorage, { unsupported: 'throw' });

      assert.notEqual(fixedCopy, fixedStorage, label + ': fixed storage is cloned');
      assert.deepEqual(Array.from(new Uint8Array(fixedCopy)), [1, 2, 3]);
    }
  }

  if (resizableStorage.length) {
    const [buffer, view] = resizableStorage;
    const container = { buffer, view, alias: buffer };
    const result = api.deepClone(container);

    assert.notEqual(result, container);
    assert.equal(result.buffer, buffer);
    assert.equal(result.view, view);
    assert.equal(result.alias, buffer);
    assert.throws(() => api.deepClone(container, { unsupported: 'throw' }), { name: 'TypeError' });
  }

  const regex = /legacy/gimy;

  if (retainedPatterns.length) {
    for (const pattern of [regex, ...retainedPatterns]) {
      for (const clone of [api.clone, api.deepClone]) {
        assert.equal(clone(pattern), pattern, label + ': unreadable native regex flag');
        assert.throws(() => clone(pattern, { unsupported: 'throw' }), { name: 'TypeError' });
      }
    }
  } else {
    const regexCopy = api.deepClone(regex);

    assert.notEqual(regexCopy, regex);
    assert.equal(regexCopy.source, regex.source);
    assert.equal(regexCopy.flags, regex.flags);
  }

  let reads = 0;
  const fake = Object.create(Date.prototype);

  Object.defineProperty(fake, Symbol.toStringTag, {
    get() {
      reads++;
      throw Error('tag');
    }
  });
  assert.equal(api.deepClone(fake), fake);
  assert.throws(() => api.deepClone(fake, { unsupported: 'throw' }), { name: 'TypeError' });
  const record = Object.defineProperty({}, Symbol.toStringTag, {
    get() {
      reads++;
      throw Error('tag');
    }
  });

  assert.notEqual(api.deepClone(record), record);
  assert.equal(reads, 0);
}

async function main() {
  const importFile = async (file) => (await import(pathToFileURL(path.join(root, file)).href)).default;

  // Focused imports precede root imports so their own transitive graph is exercised.
  check(
    { get: require('../../src/get'), clone: require('../../src/clone'), deepClone: require('../../src/deepClone') },
    'source focused'
  );
  check(require('../..'), 'source root');
  check(
    {
      get: require('../../package/get'),
      clone: require('../../package/clone'),
      deepClone: require('../../package/deepClone')
    },
    'CJS focused'
  );
  check(require('../../package/index.js'), 'CJS root');
  check(
    {
      get: await importFile('package/esm/get.mjs'),
      clone: await importFile('package/esm/clone.mjs'),
      deepClone: await importFile('package/esm/deepClone.mjs')
    },
    'ESM focused'
  );
  check(await importFile('package/index.mjs'), 'ESM root');
  check(await importFile('package/dist/go-objects.mjs'), 'ESM bundle');
  for (const bundle of ['go-objects.js', 'go-objects.min.js']) {
    check(require('../../package/dist/' + bundle), 'UMD CommonJS:' + bundle);
    const sandbox = { Buffer: globalThis.Buffer };

    vm.createContext(sandbox);
    sandbox.removedCapabilities = removed;
    vm.runInContext(
      'const remove = ' + removeCapabilities.toString() + '; remove(removedCapabilities, globalThis);',
      sandbox
    );
    vm.runInContext(fs.readFileSync(path.join(root, 'package/dist', bundle), 'utf8'), sandbox);
    check(sandbox.goObjects, 'UMD global:' + bundle);
  }

  console.log('Optional capability imports completed: 11 surfaces');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
