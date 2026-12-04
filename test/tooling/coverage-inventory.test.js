'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');

function fixture(t, sources, body, args = ['--coverage'], extraTests = {}) {
  // The repository itself may live under temp: only repository-relative experiments are excluded.
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'go-objects-coverage-'));
  const directory = path.join(parent, 'temp', 'project');

  t.after(() => fs.rmSync(parent, { recursive: true, force: true }));
  function write(file, text) {
    const target = path.join(directory, file);

    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, text);
  }

  for (const script of ['test.js', 'coverage-inventory.js', 'test-completion.cjs']) {
    const source = path.join(root, 'scripts', script);

    if (fs.existsSync(source)) write('scripts/' + script, fs.readFileSync(source));
  }

  write('index.js', "module.exports = require('./src/a');");
  for (const [file, source] of Object.entries(sources)) write('src/' + file, source);
  write('test/runtime.test.js', "require('node:test')('runtime fixture', () => {" + body + '});');
  for (const [file, source] of Object.entries(extraTests)) write('test/' + file, source);
  const env = { ...process.env };

  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_TEST_WORKER_ID;
  const result = spawnSync(process.execPath, [path.join(directory, 'scripts/test.js'), ...args], {
    cwd: os.tmpdir(),
    encoding: 'utf8',
    timeout: 30000,
    env
  });

  assert.ifError(result.error);

  return { ...result, output: result.stdout + result.stderr };
}

test('coverage measures the public facade and nested modules under a temp parent', (t) => {
  const result = fixture(
    t,
    {
      'a.js': 'module.exports = 42;',
      'nested/b.cjs': 'module.exports = 43;',
      'nested/c.mjs': 'export default 44;',
      'temp/draft.js': 'invalid playground syntax',
      'nested/.tmp/draft.js': 'invalid playground syntax',
      'nested/temp/draft.js': 'invalid playground syntax'
    },
    "require('../'); require('../src/nested/b.cjs'); return import('../src/nested/c.mjs');"
  );

  assert.equal(result.status, 0, result.output);
  assert.match(result.output, /start of coverage report/);
});

test('native coverage accepts an unloaded nested module but the inventory gate rejects it', (t) => {
  const sources = { 'a.js': 'module.exports = 42;', 'nested/unloaded.js': 'module.exports = 43;' };
  const body = "require('../');";
  const native = fixture(t, sources, body, [
    '--experimental-test-coverage',
    '--test-reporter=tap',
    '--test-coverage-include=src/**',
    '--test-coverage-lines=100',
    '--test-coverage-branches=99',
    '--test-coverage-functions=100'
  ]);

  assert.equal(native.status, 0, native.output);
  const checked = fixture(t, sources, body);

  assert.notEqual(checked.status, 0, checked.output);
  assert.match(checked.output, /Missing source coverage entry: src\/nested\/unloaded\.js/);
});

test('coverage rejects a facade that no test loads', (t) => {
  const result = fixture(t, { 'a.js': 'module.exports = 42;' }, "require('../src/a');");

  assert.notEqual(result.status, 0, result.output);
  assert.match(result.output, /Missing source coverage entry: index\.js/);
});

test('coverage rejects premature zero exits even when another worker covers all source', (t) => {
  const result = fixture(t, { 'a.js': 'module.exports = 42;' }, "require('../');", ['--coverage'], {
    'unfinished.test.js': "require('node:test')('unfinished', () => process.exit(0));"
  });

  assert.notEqual(result.status, 0, result.output);
  assert.match(result.output, /test file exited without completing/i);
});

test('coverage rejects no loaded runtime modules', (t) => {
  const result = fixture(t, { 'a.js': 'module.exports = 42;' }, '');

  assert.notEqual(result.status, 0, result.output);
  assert.match(result.output, /Missing source coverage entry/);
});

test('coverage rejects uncalled functions and uncovered branches', (t) => {
  for (const [source, body, metric] of [
    ['module.exports = function unused() { return 42; };', "require('../');", 'function'],
    ['module.exports = value => value ? 1 : 2;', "require('../')(true);", 'branch']
  ]) {
    const result = fixture(t, { 'a.js': source }, body);

    assert.notEqual(result.status, 0, result.output);
    assert.match(result.output, new RegExp(metric + ' coverage.*threshold|threshold.*' + metric + ' coverage', 'i'));
  }
});

function report(metrics = '100 | 100 | 100', totals = '100 | 99 | 100') {
  return (
    '# start of coverage report\n' +
    '# file | line % | branch % | funcs % | uncovered lines\n' +
    '# index.js | 100 | 100 | 100 |\n' +
    '# src | | | |\n' +
    '#  a.js | ' +
    metrics +
    ' |\n' +
    '# all files | ' +
    totals +
    ' |\n' +
    '# end of coverage report'
  );
}

test('inventory requires complete file measurements, totals and report termination', () => {
  const { assertCoverageInventory } = require('../../scripts/coverage-inventory');
  const expected = ['index.js', 'src/a.js'];

  assert.doesNotThrow(() => assertCoverageInventory(report('100 | 70 | 100'), expected));
  for (const value of ['100 | | 100', '100 | unknown | 100', '100 | 100 | NaN', '101 | 100 | 100']) {
    assert.throws(() => assertCoverageInventory(report(value), expected), /Missing coverage measurements/);
  }

  assert.throws(() => assertCoverageInventory(report('99 | 100 | 100'), expected), /Incomplete line coverage/);
  assert.throws(() => assertCoverageInventory(report('100 | 100 | 99'), expected), /Incomplete function coverage/);
  assert.throws(() => assertCoverageInventory(report(undefined, '100 | 98.99 | 100'), expected), /branch coverage/);
  assert.throws(
    () => assertCoverageInventory(report().replace('# all files', '# absent totals'), expected),
    /coverage totals/
  );
  assert.throws(
    () => assertCoverageInventory(report().replace('# end of coverage report', ''), expected),
    /malformed coverage/
  );
  assert.throws(() => assertCoverageInventory('', expected), /malformed coverage/);
  assert.throws(() => assertCoverageInventory(report(), []), /No maintained runtime source/);
});
