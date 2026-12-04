'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');

function fixture(t, files, args = []) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'go-objects-discovery-'));

  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  function write(file, text) {
    const target = path.join(directory, file);

    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, text);
  }

  for (const script of ['test.js', 'coverage-inventory.js', 'test-completion.cjs']) {
    const source = path.join(root, 'scripts', script);

    if (fs.existsSync(source)) write('scripts/' + script, fs.readFileSync(source));
  }

  for (const [file, source] of Object.entries(files)) write('test/' + file, source);
  const env = { ...process.env };

  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_TEST_WORKER_ID;
  const result = spawnSync(process.execPath, [path.join(directory, 'scripts/test.js'), ...args], {
    cwd: os.tmpdir(),
    env,
    encoding: 'utf8',
    timeout: 30000
  });

  assert.ifError(result.error);

  return { ...result, output: result.stdout + result.stderr };
}

const passing = "require('node:test')('selected runtime', () => {});";
const failing = "require('node:test')('must not run', () => { throw Error('unowned suite ran'); });";

test('runtime discovery recursively includes maintained suites and excludes separate owners and experiments', (t) => {
  const files = { 'nested/deeper/runtime.test.js': passing };

  for (const owner of ['docs', 'tooling', 'package', 'types', 'browser', 'fixtures', 'helpers']) {
    files[owner + '/invalid.test.js'] = failing;
    files['nested/' + owner + '/runtime.test.js'] = passing;
  }

  files['compatibility/runtime.test.js'] = passing;
  files['temp/invalid.test.js'] = failing;
  files['.tmp/invalid.test.js'] = failing;
  files['nested/temp/invalid.test.js'] = failing;
  files['nested/deeper/.tmp/invalid.test.js'] = failing;
  files['build.test.js'] = failing;
  files['artifacts.test.js'] = failing;
  files['nested/deeper/support.js'] = failing;
  const result = fixture(t, files, ['--test-reporter=tap']);

  assert.equal(result.status, 0, result.output);
  assert.match(result.output, /selected runtime/);
  assert.match(result.output, /# tests 9\b/);
  assert.doesNotMatch(result.output, /must not run/);
});

test('runtime discovery fails when only separately owned or temporary suites exist', (t) => {
  const result = fixture(t, { 'tooling/check.test.js': passing, 'nested/temp/check.test.js': passing });

  assert.notEqual(result.status, 0);
  assert.match(result.output, /No runtime test files found/);
});

test('runtime runner forwards valid Node options and preserves a failing test exit', (t) => {
  const files = {
    'runtime.test.js': passing + "require('node:test')('excluded failing test', () => { throw Error('filtered'); });"
  };
  const selected = fixture(t, files, ['--test-reporter=tap', '--test-name-pattern=selected runtime']);

  assert.equal(selected.status, 0, selected.output);
  const failure = fixture(t, { 'runtime.test.js': failing });

  assert.notEqual(failure.status, 0, failure.output);
  assert.match(failure.output, /unowned suite ran/);
});

test('runtime runner accepts a partial name match and rejects zero executed cases', (t) => {
  const files = {
    'selected.test.js': passing,
    'nested/excluded.test.js': failing
  };
  const selected = fixture(t, files, ['--test-name-pattern=^selected runtime$']);

  assert.equal(selected.status, 0, selected.output);
  const missing = fixture(t, files, ['--test-name-pattern=^missing case$']);

  assert.notEqual(missing.status, 0, missing.output);
  assert.match(missing.output, /No test cases completed/);
});

test('runtime runner rejects a premature zero exit alongside a completed file', (t) => {
  const result = fixture(t, {
    'completed.test.js': passing,
    'nested/unfinished.test.js': "require('node:test')('unfinished case', () => process.exit(0));"
  });

  assert.notEqual(result.status, 0, result.output);
  assert.match(result.output, /test file exited without completing/i);
});

test('the full runtime runner rejects a discovered file that registers no tests', (t) => {
  const result = fixture(t, { 'completed.test.js': passing, 'nested/empty.test.js': '// no tests' });

  assert.notEqual(result.status, 0, result.output);
  assert.match(result.output, /No test cases completed in: test[/\\]nested[/\\]empty\.test\.js/);
});

test('runtime runner rejects duplicate coverage switches, malformed switches and invalid Node flags', (t) => {
  for (const [args, diagnostic] of [
    [['--coverage', '--coverage'], /Duplicate --coverage/],
    [['--coverage=true'], /Invalid runtime runner option/],
    [['--coverage', '--test-coverage-lines=0'], /cannot be combined with --coverage/],
    [['--coverage', '--test-coverage-branches=0'], /cannot be combined with --coverage/],
    [['--coverage', '--test-coverage-functions=0'], /cannot be combined with --coverage/],
    [['--coverage', '--test-coverage-include=other/**'], /cannot be combined with --coverage/],
    [['--coverage', '--test-coverage-exclude=src/**'], /cannot be combined with --coverage/],
    [['--coverage', '--test-reporter=json'], /cannot be combined with --coverage/],
    [['--not-a-node-option'], /bad option|unknown option/i]
  ]) {
    const result = fixture(t, { 'runtime.test.js': passing }, args);

    assert.notEqual(result.status, 0, result.output);
    assert.match(result.output, diagnostic);
  }
});

test('runtime runner forwards spawn errors and child termination signals', () => {
  const source = fs.readFileSync(path.join(root, 'scripts/test.js'), 'utf8');
  const error = new Error('spawn fixture failure');

  function execute(result) {
    const signals = [];
    const childProcess = {
      ...process,
      argv: [process.execPath, 'scripts/test.js'],
      env: {},
      kill: (...args) => signals.push(args)
    };
    const sandbox = {
      __dirname: path.join(root, 'scripts'),
      process: childProcess,
      require(name) {
        if (name === 'node:child_process') {
          return { spawnSync: () => result };
        }

        if (name === './coverage-inventory.js') {
          return require('../../scripts/coverage-inventory');
        }

        if (name === './test-completion.cjs') {
          return require('../../scripts/test-completion.cjs');
        }

        return require(name);
      }
    };

    vm.runInNewContext(source, sandbox, { filename: 'scripts/test.js' });

    return { signals, childProcess };
  }

  assert.throws(
    () => execute({ error }),
    (received) => received === error
  );
  const terminated = execute({ status: null, signal: 'SIGTERM' });

  assert.deepEqual(terminated.signals, [[process.pid, 'SIGTERM']]);
  assert.notEqual(terminated.childProcess.exitCode, 0);
  assert.equal(execute({ status: 7 }).childProcess.exitCode, 7);
});
