'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../..');

test('each deliberate mutation has exactly one maintained source target', () => {
  const file = path.join(root, 'scripts/test-mutations.js');
  const script = fs.readFileSync(file, 'utf8');
  const end = script.indexOf('function summariseTestRun(');

  assert.ok(end > 0, 'The mutation catalogue precedes its executor');
  const definitions = vm.runInNewContext(script.slice(0, end) + '\ndefinitions;', {
    require,
    __dirname: path.join(root, 'scripts')
  });

  assert.ok(definitions.length > 0);
  for (const [name, target, from, to, testFile] of definitions) {
    const source = fs.readFileSync(path.join(root, target), 'utf8');

    assert.ok(from.length > 0, name);
    assert.equal(source.split(from).length, 2, name + ' must match exactly once');
    assert.notEqual(from, to, name + ' must change runtime behaviour');
    assert.ok(fs.statSync(path.join(root, testFile)).isFile(), name + ' test owner');
  }
});
