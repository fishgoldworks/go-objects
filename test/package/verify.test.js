'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { gunzipSync, gzipSync } = require('node:zlib');
const { createHash } = require('node:crypto');
const { npm: realNpm } = require('../../scripts/consumer-tools');
const root = path.resolve(__dirname, '../..');
let fixtureArchive;

// Exercise the real CLI and child-process boundary with controlled npm gate scripts.
function fixture(t, { mutateStage, failureStage, cleanupFailure = false, installedLink = false } = {}) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'go-objects verify-'));

  const cleanupTarget = path.join(directory, 'cleanup-target.txt');

  t.after(() => {
    if (fs.existsSync(cleanupTarget)) {
      const target = fs.readFileSync(cleanupTarget, 'utf8');

      assert.equal(fs.realpathSync(path.dirname(target)), fs.realpathSync(os.tmpdir()));
      assert.ok(path.basename(target).startsWith('go-objects-verify-'));
      fs.rmSync(target, { recursive: true, force: true });
    }

    fs.rmSync(directory, { recursive: true, force: true });
  });
  function write(file, contents) {
    const target = path.join(directory, file);

    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, contents);

    return target;
  }

  for (const name of ['verify.js', 'consumer-tools.js', 'release-candidate.js', 'package-layout.js']) {
    const source = path.join(root, 'scripts', name);

    if (fs.existsSync(source)) write('scripts/' + name, fs.readFileSync(source));
  }

  write('package.json', '{"name":"go-objects","version":"1.0.0","private":true,"type":"commonjs"}');
  write('checked/package.json', '{"name":"go-objects","version":"1.0.0"}');
  write('checked/README.md', 'candidate documentation');
  write('checked/src/runtime.js', 'module.exports = 1;');
  fs.cpSync(path.join(directory, 'checked'), path.join(directory, 'payload'), { recursive: true });
  if (!fixtureArchive) {
    const [packed] = JSON.parse(
      realNpm(
        ['pack', '--ignore-scripts', '--dry-run=false', '--json', '--pack-destination', directory],
        path.join(directory, 'checked')
      )
    );
    const packedFile = path.join(directory, packed.filename);

    fixtureArchive = fs.readFileSync(packedFile);
    fs.unlinkSync(packedFile);
  }

  const archive = write('retained candidate.tgz', fixtureArchive);
  const original = fs.readFileSync(archive);
  const preload = write(
    'cleanup.cjs',
    `const fs = require('node:fs'), path = require('node:path');
const remove = fs.rmSync;
fs.rmSync = (target, options) => {
  if (path.basename(target).startsWith('go-objects-verify-')) {
    fs.writeFileSync(${JSON.stringify(cleanupTarget)}, target);
    throw Error('controlled cleanup failure');
  }
  return remove(target, options);
};`
  );

  const steps = path.join(directory, 'steps.jsonl');
  const packageRoot = path.join(directory, 'package');
  const npm = write(
    'npm.cjs',
    [
      "const fs = require('node:fs'), path = require('node:path');",
      'const args = process.argv.slice(2);',
      "const stage = args[0] === 'install' ? 'install' : args[1];",
      'const record = (event) => fs.appendFileSync(' + JSON.stringify(steps) + ", JSON.stringify(event) + '\\n');",
      'record({ stage, args, cwd: process.cwd() });',
      "if (stage === 'build') fs.cpSync(" +
        JSON.stringify(path.join(directory, 'checked')) +
        ', ' +
        JSON.stringify(packageRoot) +
        ', { recursive: true });',
      "if (stage === 'install') fs.cpSync(" +
        JSON.stringify(path.join(directory, 'payload')) +
        ", path.join(process.cwd(), 'node_modules/go-objects'), { recursive: true });",
      "if (stage === 'install' && " +
        JSON.stringify(installedLink) +
        ') fs.symlinkSync(' +
        JSON.stringify(path.join(directory, 'checked/src')) +
        ", path.join(process.cwd(), 'node_modules/go-objects/linked'), 'junction');",
      'if (stage === ' +
        JSON.stringify(mutateStage) +
        ') fs.appendFileSync(' +
        JSON.stringify(archive) +
        ", 'changed');",
      'if (stage === ' +
        JSON.stringify(failureStage) +
        ") { console.error('controlled gate failure'); process.exit(19); }"
    ].join('\n')
  );

  write(
    'scripts/pack-package.js',
    [
      "const fs = require('node:fs');",
      'module.exports = () => {',
      '  fs.appendFileSync(' + JSON.stringify(steps) + ", JSON.stringify({ stage: 'pack' }) + '\\n');",
      '  fs.cpSync(' +
        JSON.stringify(path.join(directory, 'checked')) +
        ', ' +
        JSON.stringify(packageRoot) +
        ', { recursive: true });',
      '  return ' + JSON.stringify(archive) + ';',
      '};'
    ].join('\n')
  );

  return {
    directory,
    write,
    archive,
    original,
    packageRoot,
    run(args = []) {
      const env = { ...process.env, npm_execpath: npm };

      delete env.NODE_TEST_CONTEXT;
      const result = spawnSync(
        process.execPath,
        [...(cleanupFailure ? ['--require', preload] : []), 'scripts/verify.js', ...args],
        {
          cwd: directory,
          env,
          encoding: 'utf8',
          timeout: 30000
        }
      );

      assert.ifError(result.error);
      const events = fs.existsSync(steps)
        ? fs
            .readFileSync(steps, 'utf8')
            .trim()
            .split('\n')
            .filter(Boolean)
            .map((line) => JSON.parse(line))
        : [];
      const summary = result.stdout.split(/\r?\n/).find((line) => line.startsWith('{"verifiedTarball":'));

      return { ...result, events, stages: events.map((event) => event.stage), summary: summary && JSON.parse(summary) };
    }
  };
}

const commonChecks = [
  'lint',
  'format:check',
  'test:docs',
  'coverage',
  'test:types',
  'test:build',
  'test:tooling',
  'test:artifacts',
  'test:release',
  'test:tree-shaking',
  'test:package',
  'test:runtime',
  'test:mutations'
];

for (const all of [false, true]) {
  test('retained verification accepts one exact archive ' + (all ? 'with browsers' : 'without browsers'), (t) => {
    const f = fixture(t);
    const args = all ? ['--tarball', f.archive, '--all'] : ['--tarball', path.basename(f.archive)];

    const result = f.run(args);

    assert.equal(result.status, 0, result.stderr + result.stdout);
    assert.deepEqual(result.stages, [
      'build',
      'install',
      ...commonChecks,
      ...(all ? Array(6).fill('test:browser') : [])
    ]);
    assert.deepEqual(fs.readFileSync(f.archive), f.original);
    assert.deepEqual(result.summary, {
      verifiedTarball: f.archive,
      sha256: createHash('sha256').update(f.original).digest('hex'),
      browser: all
    });
    const installed = result.events.find((event) => event.stage === 'install');

    assert.equal(installed.args.at(-1), f.archive);
    assert.equal(fs.existsSync(installed.cwd), false, 'Temporary consumer must be cleaned after success');
    for (const name of ['test:types', 'test:package', 'test:runtime']) {
      const event = result.events.find((event) => event.stage === name);

      assert.deepEqual(event.args.slice(2, 5), ['--', '--tarball', f.archive]);
    }

    const runtime = result.events.find((event) => event.stage === 'test:runtime');
    const treeShaking = result.events.find((event) => event.stage === 'test:tree-shaking');

    assert.equal(runtime.args.at(-1), '--esm');
    assert.equal(treeShaking.args.at(-1), path.join(installed.cwd, 'node_modules/go-objects'));
    if (all) {
      const matrix = result.events.filter((event) => event.stage === 'test:browser');

      assert.deepEqual(
        matrix.map((event) => event.args.slice(-3)),
        ['chromium', 'firefox', 'webkit'].flatMap((browser) =>
          ['go-objects.js', 'go-objects.min.js'].map((bundle) => [browser, '--bundle', bundle])
        )
      );
      for (const event of matrix) assert.equal(event.args[4], treeShaking.args.at(-1));
    }
  });

  test('default verification packs once ' + (all ? 'with browsers' : 'without browsers'), (t) => {
    const f = fixture(t);

    const result = f.run(all ? ['--all'] : []);

    assert.equal(result.status, 0, result.stderr + result.stdout);
    assert.deepEqual(result.stages, [
      'pack',
      'install',
      ...commonChecks,
      ...(all ? Array(6).fill('test:browser') : [])
    ]);
    assert.equal(result.summary.verifiedTarball, f.archive);
    assert.equal(result.summary.browser, all);
  });
}

for (const invalid of [
  'missing file',
  'directory',
  'empty',
  'text',
  'extension',
  'missing argument',
  'flag as path',
  'duplicate tarball',
  'duplicate all',
  'unknown',
  'positional'
]) {
  test('verification rejects ' + invalid + ' before running commands', (t) => {
    const f = fixture(t);
    const args = {
      'missing file': ['--tarball', path.join(f.directory, 'missing.tgz')],
      directory: ['--tarball', f.directory],
      empty: ['--tarball', f.write('empty.tgz', '')],
      text: ['--tarball', f.write('text.tgz', 'not an archive')],
      extension: ['--tarball', f.write('archive.zip', f.original)],
      'missing argument': ['--tarball'],
      'flag as path': ['--tarball', '--all'],
      'duplicate tarball': ['--tarball', f.archive, '--tarball', f.archive],
      'duplicate all': ['--all', '--all'],
      unknown: ['--unknown'],
      positional: [f.archive]
    }[invalid];

    const result = f.run(args);

    assert.notEqual(result.status, 0);
    assert.deepEqual(result.events, []);
    assert.equal(result.summary, undefined);
    assert.deepEqual(fs.readFileSync(f.archive), f.original);
  });
}

for (const [name, corrupt] of [
  ['truncated gzip', () => Buffer.from([0x1f, 0x8b, 0x08])],
  ['gzip containing plain text', () => gzipSync('invalid tar data')],
  ['empty tar', () => gzipSync(Buffer.alloc(1024))],
  [
    'wrong header checksum',
    (tar) => {
      tar[8] ^= 1;

      return gzipSync(tar);
    }
  ],
  [
    'wrong package identity',
    (tar) => {
      const name = tar.indexOf('"name":"go-objects"');

      assert.ok(name >= 0);
      tar.write('"name":"unrelated!"', name);

      return gzipSync(tar);
    }
  ]
]) {
  test('retained verification rejects ' + name + ' before install or build', (t) => {
    const f = fixture(t);
    const bytes = corrupt(gunzipSync(f.original));
    const archive = f.write('malformed.tgz', bytes);
    const sentinel = f.write('package/previous.txt', 'previous complete output');
    const result = f.run(['--tarball', archive]);

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /not valid gzip|not a valid npm tarball/);
    assert.deepEqual(result.events, []);
    assert.equal(result.summary, undefined);
    assert.deepEqual(fs.readFileSync(archive), bytes);
    assert.equal(fs.readFileSync(sentinel, 'utf8'), 'previous complete output');
  });
}

for (const all of [false, true]) {
  test(
    'verification rejects an archive inside generated output ' + (all ? 'with browsers' : 'without browsers'),
    (t) => {
      const f = fixture(t);
      const archive = f.write('package/nested/retained.tgz', f.original);

      const result = f.run([...(all ? ['--all'] : []), '--tarball', archive]);

      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /outside.*generated package directory/);
      assert.deepEqual(result.events, []);
      assert.deepEqual(fs.readFileSync(archive), f.original);
    }
  );
}

test('verification rejects an archive reached through an alias of generated output', (t) => {
  const f = fixture(t);

  f.write('package/nested/retained.tgz', f.original);
  fs.symlinkSync(f.packageRoot, path.join(f.directory, 'alias'), 'junction');
  const archive = path.join(f.directory, 'alias/nested/retained.tgz');

  const result = f.run(['--tarball', archive]);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /outside.*generated package directory/);
  assert.deepEqual(result.events, []);
});

test('verification rejects a symbolic link in place of a regular candidate', (t) => {
  const f = fixture(t);
  const archive = path.join(f.directory, 'linked.tgz');

  try {
    fs.symlinkSync(f.archive, archive, 'file');
  } catch (error) {
    if (error.code !== 'EPERM') throw error;
    t.skip('Creating file symbolic links requires Windows developer mode or elevation');

    return;
  }

  const result = f.run(['--tarball', archive]);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /regular file/);
  assert.deepEqual(result.events, []);
});

for (const difference of ['runtime bytes', 'missing file', 'extra file', 'packaged experiment']) {
  test('verification rejects ' + difference + ' before broader checks', (t) => {
    const f = fixture(t);

    if (difference === 'runtime bytes') f.write('payload/src/runtime.js', 'module.exports = 2;');
    if (difference === 'missing file') fs.unlinkSync(path.join(f.directory, 'payload/src/runtime.js'));
    if (difference === 'extra file') f.write('payload/extra.js', 'extra');
    if (difference === 'packaged experiment') f.write('payload/src/.tmp/experiment.js', 'experiment');
    const result = f.run(['--tarball', f.archive]);

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /differs from the checked build/);
    assert.deepEqual(result.stages, ['build', 'install']);
    assert.equal(result.summary, undefined);
    assert.equal(fs.existsSync(result.events.at(-1).cwd), false);
  });
}

test('verification compares maintained output while preserving nested generated experiments', (t) => {
  const f = fixture(t);

  f.write('package/src/temp/deep/local.js', 'local experiment');
  f.write('package/docs/.tmp/nested/local.md', 'local notes');
  const result = f.run(['--all', '--tarball', f.archive]);

  assert.equal(result.status, 0, result.stderr + result.stdout);
  assert.equal(fs.readFileSync(path.join(f.packageRoot, 'src/temp/deep/local.js'), 'utf8'), 'local experiment');
  assert.equal(fs.readFileSync(path.join(f.packageRoot, 'docs/.tmp/nested/local.md'), 'utf8'), 'local notes');
});

for (const stage of ['build', 'install', ...commonChecks, 'test:browser']) {
  test('verification stops when the candidate changes during ' + stage, (t) => {
    const f = fixture(t, { mutateStage: stage });

    const result = f.run(['--all', '--tarball', f.archive]);

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /changed during verification/);
    assert.equal(result.stages.at(-1), stage);
    assert.equal(result.summary, undefined);
    const installed = result.events.find((event) => event.stage === 'install');

    if (installed) assert.equal(fs.existsSync(installed.cwd), false, 'Consumer cleanup must survive a changed archive');
  });
}

for (const stage of ['build', 'install', ...commonChecks, 'test:browser']) {
  test('verification propagates ' + stage + ' failure and cleans its consumer', (t) => {
    const f = fixture(t, { failureStage: stage });

    const result = f.run(['--all', '--tarball', f.archive]);

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /controlled gate failure/);
    assert.equal(result.stages.at(-1), stage);
    assert.equal(result.summary, undefined);
    const installed = result.events.find((event) => event.stage === 'install');

    if (installed) assert.equal(fs.existsSync(installed.cwd), false);
  });
}

for (const owner of ['package', 'installed']) {
  test('verification rejects a symbolic directory in ' + owner + ' output before broader checks', (t) => {
    const f = fixture(t, { installedLink: owner === 'installed' });

    if (owner === 'package') {
      fs.mkdirSync(f.packageRoot, { recursive: true });
      fs.symlinkSync(path.join(f.directory, 'checked/src'), path.join(f.packageRoot, 'linked'), 'junction');
    }

    const result = f.run(['--tarball', f.archive]);

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /symbolic link/);
    assert.deepEqual(result.stages, ['build', 'install']);
    assert.equal(result.summary, undefined);
  });
}

for (const failureStage of [undefined, 'coverage']) {
  test(
    'verification preserves gate errors and delays success until cleanup for ' + (failureStage || 'valid gates'),
    (t) => {
      const f = fixture(t, { failureStage, cleanupFailure: true });
      const result = f.run(['--tarball', f.archive]);

      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /controlled cleanup failure/);
      assert.doesNotMatch(result.stdout, /verifiedTarball/);
      if (failureStage) {
        assert.match(result.stderr, /status: 19/);
      }
    }
  );
}
