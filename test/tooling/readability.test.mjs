import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import * as prettier from 'prettier';
import ts from 'typescript';
import { readabilityFixRuleIds } from '../../scripts/readability.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const options = JSON.parse(fs.readFileSync(path.join(root, '.prettierrc.json'), 'utf8'));
const sample = `const Registry = (value) => ({ value });
/** First value. */
Registry.FIRST = Registry(1); // Keep the previous note.
/** Second value. */
Registry.SECOND = Registry(2);
/** Third value. */
Registry.THIRD = Registry(3);
`;

function checker(fix = false) {
  return new ESLint({
    cwd: root,
    cache: false,
    concurrency: 'off',
    fix: fix ? (message) => readabilityFixRuleIds.includes(message.ruleId) : false
  });
}

async function cycle(source, filename = 'src/readability-fixture.js') {
  const filepath = path.join(root, filename);
  const normalized = await prettier.format(source, { ...options, filepath });
  const [result] = await checker(true).lintText(normalized, { filePath: filepath });
  const output = result.output || normalized;

  assert.deepEqual(result.messages, []);
  assert.equal(await prettier.format(output, { ...options, filepath }), output);

  return output;
}

function temporaryProject(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'go-objects-readability-'));

  fs.mkdirSync(path.join(directory, 'scripts'));
  for (const name of ['eslint.config.mjs', '.prettierrc.json', '.prettierignore']) {
    fs.copyFileSync(path.join(root, name), path.join(directory, name));
  }

  for (const name of ['readability.mjs', 'format.mjs']) {
    fs.copyFileSync(path.join(root, 'scripts', name), path.join(directory, 'scripts', name));
  }

  const modules = path.join(directory, 'node_modules');

  fs.symlinkSync(path.join(root, 'node_modules'), modules, process.platform === 'win32' ? 'junction' : 'dir');
  t.after(() => {
    assert.equal(path.dirname(directory), path.resolve(os.tmpdir()));
    assert.ok(path.basename(directory).startsWith('go-objects-readability-'));
    fs.unlinkSync(modules);
    fs.rmSync(directory, { recursive: true, force: true });
  });

  return directory;
}

function runFormat(directory, cwd = directory, args = [], nodeArgs = []) {
  return spawnSync(process.execPath, [...nodeArgs, path.join(directory, 'scripts/format.mjs'), ...args], {
    cwd,
    encoding: 'utf8',
    timeout: 30000
  });
}

test('documented assignments preserve attachment and trailing comments across two formatting cycles', async () => {
  const [before] = await checker().lintText(sample, { filePath: path.join(root, 'src/readability-fixture.js') });

  assert.ok(before.messages.some((message) => message.ruleId === 'jsdoc/lines-before-block'));

  for (const source of [
    sample,
    sample.replace(/\/\*\* (First|Second|Third) value\. \*\//gu, '/**\n * $1 value.\n * @see Registry\n */')
  ]) {
    const output = await cycle(source);

    assert.match(output, /previous note\.\n\n\/\*\*/u);
    assert.match(output, /\*\/\nRegistry\.SECOND/u);
    assert.match(output, /Registry\(2\);\n\n\/\*\*/u);
    assert.equal(await cycle(output), output);
  }
});

test('effective JS, TS and declaration scopes enforce and stably fix spacing', async () => {
  for (const extension of ['js', 'cjs', 'mjs', 'jsx', 'ts', 'cts', 'mts', 'tsx', 'd.ts', 'd.cts', 'd.mts']) {
    const filename = 'test/types/readability-fixture.' + extension;
    const source = extension.startsWith('d.')
      ? 'export interface Pair {\n/** First. */\nfirst: number;\n/** Second. */\nsecond: number;\n}\n'
      : sample;
    const output = await cycle(source, filename);

    assert.equal(await cycle(output, filename), output);
    assert.match(output, extension.startsWith('d.') ? /first: number;\n\n\s*\/\*\* Second/u : /note\.\n\n\/\*\*/u);
  }

  const output = await cycle(
    "import Assert = require('node:assert');\nexport function value(input: number): number;\nexport function value(input: string): string;\nexport function value(input: number | string): number | string { return input; }\nvoid Assert;\n",
    'test/types/readability-fixture.ts'
  );

  assert.match(output, /number;\nexport function value\(input: string\)/u);
  assert.equal(await cycle(output, 'test/types/readability-fixture.ts'), output);
  assert.match(await cycle('const value = /** @type {number} */ (1);\nvoid value;\n'), /= \/\*\* @type/u);
});

test('setup declarations and assertions stay grouped while operations and returns are separated', async () => {
  const output = await cycle(
    "const assert = require('node:assert');\nconst actual = 1;\nconst expected = 1;\nassert.equal(actual, expected);\nassert.equal(expected, actual);\nfunction read() { const result = {}; result.ready = true; return result; }\nvoid read;\n"
  );

  assert.match(output, /const actual = 1;\nconst expected = 1;\n\nassert/u);
  assert.match(output, /assert.equal\(actual, expected\);\nassert.equal\(expected, actual\);/u);
  assert.match(output, /result.ready = true;\n\n\s+return result;/u);
  assert.match(output, /\}\n\nvoid read;/u);
});

test('conditional returns require braces without entering the automatic spacing fixes', async () => {
  const source = 'function read(ready) {\n  if (ready) return true;\n\n  return false;\n}\n\nmodule.exports = read;\n';
  const [result] = await checker(true).lintText(source, { filePath: path.join(root, 'src/readability-fixture.js') });

  assert.deepEqual(
    result.messages.map((message) => message.ruleId),
    ['no-restricted-syntax']
  );
  assert.equal(result.output || source, source);
  assert.deepEqual(readabilityFixRuleIds, ['jsdoc/lines-before-block', '@stylistic/padding-line-between-statements']);
});

test('Node, browser and portable-runtime globals are separated and existing strictness remains effective', async () => {
  for (const filename of ['index.js', 'src/get.js']) {
    const [result] = await checker().lintText('void process;\nvoid window;\nvoid Buffer;\n', {
      filePath: path.join(root, filename)
    });

    assert.equal(result.messages.filter((message) => message.ruleId === 'no-undef').length, 3);
  }

  for (const [filename, source] of [
    ['src/internal/clone.js', 'void Buffer;\n'],
    ['scripts/fixture.mjs', 'void process;\n'],
    ['test/tooling/fixture.mjs', 'void process;\n'],
    ['test/browser/bundles.test.js', 'void process;\nvoid require;\nvoid __dirname;\n'],
    ['test/browser/fixture.js', 'window.setTimeout(() => {}, 0);\n'],
    ['test/browser/bundle-contract.js', "if (typeof module === 'object') module.exports = window;\n"]
  ]) {
    const [result] = await checker().lintText(source, { filePath: path.join(root, filename) });

    assert.deepEqual(result.messages, [], filename);
  }

  const [browser] = await checker().lintText('void process;\nvoid require;\nvoid Buffer;\n', {
    filePath: path.join(root, 'test/browser/fixture.js')
  });

  assert.equal(browser.messages.filter((message) => message.ruleId === 'no-undef').length, 3);

  const [harness] = await checker().lintText('void window;\nvoid document;\n', {
    filePath: path.join(root, 'test/browser/bundles.test.js')
  });

  assert.equal(harness.messages.filter((message) => message.ruleId === 'no-undef').length, 2);

  const js = await checker().calculateConfigForFile(path.join(root, 'src/get.js'));
  const declaration = await checker().calculateConfigForFile(path.join(root, 'types/api.d.ts'));
  const fixture = await checker().calculateConfigForFile(path.join(root, 'test/types/fixture.ts'));

  assert.equal(js.rules['no-unused-vars'][1].argsIgnorePattern, '^_');
  assert.equal(js.rules['no-unused-vars'][1].caughtErrorsIgnorePattern, '^_');
  assert.equal(js.rules['no-unused-vars'][1].args, 'after-used');
  assert.equal(js.rules['no-unused-vars'][1].caughtErrors, 'all');
  assert.equal(declaration.rules['@typescript-eslint/no-explicit-any'][0], 2);
  assert.deepEqual(declaration.rules['@typescript-eslint/no-require-imports'], [2, { allowAsImport: true }]);
  assert.equal(fixture.rules['@typescript-eslint/no-unused-vars'][0], 0);
  assert.equal(fixture.rules['@typescript-eslint/no-unused-expressions'][0], 0);

  const [strict] = await checker().lintText('export const value: any = 1;\n', {
    filePath: path.join(root, 'test/types/fixture.ts')
  });

  assert.ok(strict.messages.some((message) => message.ruleId === '@typescript-eslint/no-explicit-any'));
});

test('canonical checker retains correctness diagnostics while excluding externally owned formatting', async () => {
  const filename = path.join(root, 'scripts/lib/check-library-readme.cjs');
  const config = await checker().calculateConfigForFile(filename);

  for (const id of [...readabilityFixRuleIds, 'no-restricted-syntax']) {
    assert.equal(config.rules[id][0], 0);
  }

  const [result] = await checker().lintText('const ready = missing;\nif (!!ready) module.exports = ready;\n', {
    filePath: filename
  });

  assert.deepEqual(result.messages.map((message) => message.ruleId).sort(), ['no-extra-boolean-cast', 'no-undef']);
});

test('actual formatter anchors its root, preserves exclusions and stays byte-identical on a second cycle', (t) => {
  const directory = temporaryProject(t);
  const excluded = ['package/generated.js', 'artifacts/generated.js', '.tmp/broken.js', 'nested/temp/broken.js'];
  const bytes = 'intentionally   unformatted( );\n';

  fs.writeFileSync(path.join(directory, 'sample.js'), sample);
  for (const name of excluded) {
    fs.mkdirSync(path.dirname(path.join(directory, name)), { recursive: true });
    fs.writeFileSync(path.join(directory, name), bytes);
  }

  fs.mkdirSync(path.join(directory, 'nested'), { recursive: true });

  const first = runFormat(directory, path.join(directory, 'nested'));

  assert.equal(first.status, 0, first.stdout + first.stderr);

  const output = fs.readFileSync(path.join(directory, 'sample.js'), 'utf8');

  assert.match(output, /note\.\n\n\/\*\*/u);
  for (const name of excluded) {
    assert.equal(fs.readFileSync(path.join(directory, name), 'utf8'), bytes);
  }

  const second = runFormat(directory);

  assert.equal(second.status, 0, second.stdout + second.stderr);
  assert.equal(fs.readFileSync(path.join(directory, 'sample.js'), 'utf8'), output);
});

test('formatter reports unrelated fixable errors and unused suppressions without applying their fixes', (t) => {
  const directory = temporaryProject(t);

  fs.writeFileSync(
    path.join(directory, 'sample.js'),
    '/* eslint-disable-next-line no-undef */\nconst ready = true;\nif (!!ready) { module.exports = ready; }\n'
  );

  const result = runFormat(directory);
  const output = fs.readFileSync(path.join(directory, 'sample.js'), 'utf8');

  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /no-extra-boolean-cast/u);
  assert.match(result.stdout, /Unused eslint-disable directive/u);
  assert.match(result.stdout, /Checking formatting/u);
  assert.match(output, /if \(!!ready\)/u);
  assert.match(output, /eslint-disable-next-line no-undef/u);
});

test('next-line directives keep their targets, complete comment chains and TypeScript meaning', async (t) => {
  for (const comment of [
    '// eslint-disable-next-line no-undef',
    '/* first note */ /* eslint-disable-next-line no-undef */ // trailing note'
  ]) {
    const source = 'function read() {\nconst before = 1; ' + comment + '\nreturn before + missing;\n}\nvoid read;\n';
    const output = await cycle(source);

    assert.match(output, /const before = 1;\n\n\s*(?:\/\* first note \*\/ )?(?:\/\/|\/\*) eslint-disable-next-line/u);
    assert.equal(await cycle(output), output);

    const [control] = await checker().lintText(output.replace(comment, ''), {
      filePath: path.join(root, 'src/readability-fixture.js')
    });

    assert.ok(control.messages.some((message) => message.ruleId === 'no-undef'));
  }

  const source =
    'export function read(): string {\nconst before = 1; // @ts-expect-error Intentional mismatch.\nreturn before;\n}\n';
  const output = await cycle(source, 'test/types/readability-fixture.ts');
  const directory = temporaryProject(t);
  const file = path.join(directory, 'directive.ts');
  const diagnostics = (text) => {
    fs.writeFileSync(file, text);

    const program = ts.createProgram([file], { strict: true, noEmit: true, target: ts.ScriptTarget.ES2017, types: [] });

    return ts.getPreEmitDiagnostics(program).map((diagnostic) => diagnostic.code);
  };

  assert.deepEqual(diagnostics(source), []);
  assert.deepEqual(diagnostics(output), []);
  assert.ok(diagnostics(output.replace('// @ts-expect-error Intentional mismatch.\n', '')).includes(2322));
  assert.ok(diagnostics(output.replace('read(): string', 'read(): number')).includes(2578));
});

test('counted coverage spans remain effective and unsafe spacing remains reported', async (t) => {
  const directory = temporaryProject(t);
  const file = path.join(directory, 'coverage-target.cjs');
  const coverage = (source) => {
    fs.writeFileSync(file, source);

    const env = { ...process.env };

    delete env.NODE_TEST_CONTEXT;
    delete env.NODE_V8_COVERAGE;

    return spawnSync(
      process.execPath,
      [
        '--test',
        '--experimental-test-coverage',
        '--test-coverage-branches=100',
        '--test-coverage-include=coverage-target.cjs',
        file
      ],
      { cwd: directory, env, encoding: 'utf8', timeout: 30000 }
    );
  };

  for (const body of [
    'const before = ready; /* node:coverage ignore next */\nreturn before ? before : false;',
    '/* node:coverage ignore next 2 */\nconst before = ready;\nreturn before ? before : false;',
    'const before = ready;\n/* node:coverage ignore next 2 */\n/** Preserve branch. */\nreturn before ? before : false;'
  ]) {
    const source =
      "const assert = require('node:assert/strict');\nfunction read(ready) {\n" +
      body +
      '\n}\nassert.equal(read(true), true);\n';
    const filepath = path.join(root, 'scripts/readability-fixture.js');
    const normalized = await prettier.format(source, { ...options, filepath });
    const [result] = await checker(true).lintText(normalized, { filePath: filepath });
    const output = result.output || normalized;
    const before = coverage(normalized);
    const after = coverage(output);
    const control = coverage(output.replace(/\/\* node:coverage ignore next(?: 2)? \*\//u, ''));

    assert.ok(result.messages.length > 0);
    assert.ok(result.messages.every((message) => readabilityFixRuleIds.includes(message.ruleId)));
    assert.equal(before.status, 0, before.stdout + before.stderr);
    assert.equal(after.status, 0, after.stdout + after.stderr);
    assert.equal(control.status, 1, control.stdout + control.stderr);
    assert.match(control.stdout + control.stderr, /branch coverage does not meet threshold/u);

    const [again] = await checker(true).lintText(output, { filePath: filepath });

    assert.equal(again.output || output, output);
    assert.equal(await prettier.format(output, { ...options, filepath }), output);
  }
});

test('actual CLI supports junctions, rejects arguments before writing and imports harmlessly from stdin', (t) => {
  const directory = temporaryProject(t);
  const alias = directory + '-alias';
  const file = path.join(directory, 'sample.js');

  fs.symlinkSync(directory, alias, process.platform === 'win32' ? 'junction' : 'dir');
  t.after(() => fs.unlinkSync(alias));
  fs.writeFileSync(file, sample);

  const rejected = runFormat(directory, directory, ['--check']);

  assert.equal(rejected.status, 1, rejected.stdout + rejected.stderr);
  assert.match(rejected.stderr, /accepts no arguments/u);
  assert.equal(fs.readFileSync(file, 'utf8'), sample);

  const url = pathToFileURL(path.join(directory, 'scripts/format.mjs')).href;
  const imported = spawnSync(process.execPath, ['--input-type=module', '-'], {
    cwd: directory,
    input: 'const formatter = await import(' + JSON.stringify(url) + '); console.log(typeof formatter.formatProject);',
    encoding: 'utf8',
    timeout: 30000
  });

  assert.equal(imported.status, 0, imported.stdout + imported.stderr);
  assert.equal(imported.stdout.trim(), 'function');
  assert.equal(fs.readFileSync(file, 'utf8'), sample);

  for (const nodeArgs of [[], ['--preserve-symlinks-main']]) {
    fs.writeFileSync(file, sample);

    const result = runFormat(alias, alias, [], nodeArgs);

    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /Checking formatting/u);
    assert.match(fs.readFileSync(file, 'utf8'), /note\.\n\n\/\*\*/u);
  }
});
