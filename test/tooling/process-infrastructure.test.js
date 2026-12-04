'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { run, assertCompleted, parseConsumerArgs } = require('../../scripts/consumer-tools');

function temporary(prefix, check) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), prefix));

  try {
    return check(directory);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}

function child(args, cwd, additions = {}) {
  const env = { ...process.env, ...additions };

  delete env.NODE_TEST_CONTEXT;

  return spawnSync(process.execPath, args, { cwd, env, encoding: 'utf8', timeout: 15000 });
}

function discovered(files, args, check) {
  temporary('go-objects-discovery-', (directory) => {
    fs.mkdirSync(path.join(directory, 'scripts'));
    fs.mkdirSync(path.join(directory, 'test'));
    fs.copyFileSync(path.join(__dirname, '../../scripts/test.js'), path.join(directory, 'scripts/test.js'));
    fs.copyFileSync(
      path.join(__dirname, '../../scripts/test-completion.cjs'),
      path.join(directory, 'scripts/test-completion.cjs')
    );
    fs.copyFileSync(
      path.join(__dirname, '../../scripts/coverage-inventory.js'),
      path.join(directory, 'scripts/coverage-inventory.js')
    );
    for (const [name, code] of Object.entries(files)) {
      const file = path.join(directory, 'test', name);

      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, code);
    }

    check(child([path.join(directory, 'scripts/test.js'), '--test-reporter=tap', ...args], os.tmpdir()));
  });
}

test('runtime discovery executes top-level tests from its root and excludes fixtures and tooling', () => {
  discovered(
    {
      'b.test.js': "require('node:test').test('second',()=>{});",
      'a.test.js': "require('node:test').test('first',()=>{});",
      'helper.js': "throw Error('Do not discover helpers');",
      'fixtures/hidden.test.js': "throw Error('Do not discover fixtures');"
    },
    [],
    (result) => {
      assert.ifError(result.error);
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, /# pass 2\b/);
      assert.match(result.stdout, /ok \d+ - first/);
      assert.match(result.stdout, /ok \d+ - second/);
    }
  );
});
test('runtime discovery fails for an empty suite', () => {
  discovered({}, [], (result) => {
    assert.equal(result.status, 1);
    assert.match(result.stderr, /No runtime test files found/);
  });
});
for (const [name, code] of [
  ['assertion', "require('node:test').test('failure',()=>require('node:assert/strict').equal(1,2));"],
  ['terminated worker', 'process.kill(process.pid, "SIGTERM");']
])
  test('runtime runner propagates ' + name, () => {
    discovered({ 'failure.test.js': code }, [], (result) => {
      assert.ifError(result.error);
      assert.equal(result.status, 1);
    });
  });
test('consumer process helper propagates nonzero exits, signals and spawn errors', () => {
  assert.equal(run(process.execPath, ['-e', "process.stdout.write('control')"]), 'control');
  assert.throws(
    () => run(process.execPath, ['-e', 'process.exit(7)']),
    (error) => error.status === 7
  );
  assert.throws(
    () => run(process.execPath, ['-e', 'process.kill(process.pid,"SIGTERM")']),
    (error) =>
      // Windows reports self-termination as an unsuccessful exit, not a POSIX signal.
      process.platform === 'win32' ? error.status === 1 && error.signal === null : error.signal === 'SIGTERM'
  );
  assert.throws(
    () => run(path.join(os.tmpdir(), 'go-objects-nonexistent-executable'), []),
    (error) => error.code === 'ENOENT'
  );
});
test('completion markers require an exact line and do not accept empty or partial output', () => {
  assert.doesNotThrow(() => assertCompleted('before\r\nDONE\r\nafter', 'DONE', 'control'));
  for (const output of ['', 'almost DONE', 'DONE but pending'])
    assert.throws(() => assertCompleted(output, 'DONE', 'control'), /completion marker/);
});
test('consumer argument parsing preserves explicit candidate identity and rejects invalid inputs', () => {
  temporary('go-objects-consumer-args-', (directory) => {
    const file = path.join(directory, 'candidate with spaces.tgz');

    fs.writeFileSync(file, 'fixture only');
    assert.equal(parseConsumerArgs(['--tarball', file]).tarball, file);
    assert.throws(() => parseConsumerArgs(['--tarball', directory]), /must be a file/);
    assert.throws(() => parseConsumerArgs(['--tarball']), /requires a path/);
    assert.throws(() => parseConsumerArgs(['--unexpected']), /Unknown/);
  });
});

// Verifier routing, candidate mutation and cleanup controls are owned by test/package/verify.test.js.
