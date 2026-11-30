'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const coverage = require('./coverage-inventory.js');
const root = path.resolve(__dirname, '..');
const separateOwners = new Set(['docs', 'tooling', 'package', 'types', 'browser', 'fixtures', 'helpers']);
const separateSuites = new Set(['test/artifacts.test.js', 'test/build.test.js']);

function runtimeFiles(relative = 'test') {
  return fs.readdirSync(path.join(root, relative), { withFileTypes: true }).flatMap((entry) => {
    const file = path.posix.join(relative, entry.name);

    if (entry.name === 'temp' || entry.name === '.tmp') {
      return [];
    }

    if (entry.isDirectory()) {
      return relative === 'test' && separateOwners.has(entry.name) ? [] : runtimeFiles(file);
    }

    if (entry.isSymbolicLink()) throw Error('Runtime test must not be a symbolic link: ' + file);

    return entry.isFile() && entry.name.endsWith('.test.js') && !separateSuites.has(file) ? [file] : [];
  });
}

const args = process.argv.slice(2);
const coverageSwitches = args.filter((arg) => arg === '--coverage');

if (coverageSwitches.length > 1) throw Error('Duplicate --coverage option.');
for (const arg of args) {
  if (arg.startsWith('--coverage') && arg !== '--coverage') throw Error('Invalid runtime runner option: ' + arg);
}

const measure = coverageSwitches.length === 1;
const forwarded = args.filter((arg) => arg !== '--coverage');

if (measure) {
  for (const arg of forwarded) {
    if (
      /^--(?:(?:no-)?experimental-test-coverage(?:=|$)|test-coverage-|test-reporter(?:-destination)?(?:=|$))/.test(arg)
    ) {
      throw Error(arg + ' cannot be combined with --coverage; coverage thresholds and TAP reporting are fixed.');
    }
  }
}

const files = runtimeFiles().sort();

if (!files.length) throw Error('No runtime test files found under test/ (expected *.test.js).');
const expectedSources = measure ? coverage.sourceFiles(root) : [];
const env = { ...process.env };

// A nested runner needs a fresh Node test context instead of inheriting its parent's worker identity.
delete env.NODE_TEST_CONTEXT;
delete env.NODE_TEST_WORKER_ID;
const result = spawnSync(process.execPath, ['--test', ...(measure ? coverage.options : []), ...forwarded, ...files], {
  cwd: root,
  env,
  stdio: measure ? ['inherit', 'pipe', 'inherit'] : 'inherit',
  encoding: 'utf8',
  maxBuffer: 16 * 1024 * 1024
});

if (result.error) throw result.error;
if (measure) {
  process.stdout.write(result.stdout);
  if (result.status === 0) coverage.assertCoverageInventory(result.stdout, expectedSources);
}

process.exitCode = result.status ?? 1;
if (result.signal) process.kill(process.pid, result.signal);
