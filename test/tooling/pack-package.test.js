'use strict';

// Disposable builders isolate packing; npm still creates the actual archive.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { gunzipSync } = require('node:zlib');
const root = path.resolve(__dirname, '../..');
const filename = 'go-objects-pack-fixture-1.0.0.tgz';

function fixture(t, { mode = '', cleanup = false, replace = false, rollback = false } = {}) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'go-objects-pack-test-'));
  const destination = path.join(directory, 'artifacts');
  const tarball = path.join(destination, filename);
  const cleanupTarget = path.join(directory, 'cleanup-target.txt');

  t.after(() => {
    if (fs.existsSync(cleanupTarget)) {
      const target = path.resolve(fs.readFileSync(cleanupTarget, 'utf8'));

      assert.ok(path.basename(target).includes('go-objects-pack-'));
      assert.ok([path.resolve(os.tmpdir()), destination].includes(path.dirname(target)));
      fs.rmSync(target, { recursive: true, force: true });
    }

    assert.equal(path.dirname(directory), path.resolve(os.tmpdir()));
    fs.rmSync(directory, { recursive: true, force: true });
  });
  fs.mkdirSync(path.join(directory, 'scripts'));
  fs.mkdirSync(destination);
  for (const name of ['pack-package.js', 'package-layout.js', 'release-candidate.js'])
    fs.copyFileSync(path.join(root, 'scripts', name), path.join(directory, 'scripts', name));
  fs.writeFileSync(
    path.join(directory, 'scripts/build.js'),
    `const fs = require('node:fs');
const path = require('node:path');
const consumer = path.resolve(__dirname, '../package');
fs.mkdirSync(consumer, { recursive: true });
fs.writeFileSync(path.join(consumer, 'package.json'), JSON.stringify({ name: 'go-objects-pack-fixture', version: '1.0.0', files: ['index.js'] }));
fs.writeFileSync(path.join(consumer, 'index.js'), 'module.exports = 42;\\n');
`
  );
  fs.writeFileSync(
    path.join(directory, 'scripts/consumer-tools.js'),
    `const real = require(${JSON.stringify(path.join(root, 'scripts/consumer-tools.js'))});
const fs = require('node:fs');
const path = require('node:path');
const { gunzipSync, gzipSync } = require('node:zlib');
exports.run = real.run;
exports.npm = (...args) => {
  if (args[0][0] !== 'pack') return real.npm(...args);
  if (${JSON.stringify(mode)} === 'failure') throw new Error('controlled pack failure');
  const output = real.npm(...args);
  const reports = JSON.parse(output);
  const archive = path.join(args[0][args[0].indexOf('--pack-destination') + 1], reports[0].filename);
  if (${JSON.stringify(mode)} === 'missing') fs.unlinkSync(archive);
  if (${JSON.stringify(mode)} === 'gzip') fs.writeFileSync(archive, 'invalid gzip');
  if (${JSON.stringify(mode)} === 'tar') fs.writeFileSync(archive, gzipSync('invalid tar'));
  if (${JSON.stringify(mode)} === 'payload') {
    const bytes = gunzipSync(fs.readFileSync(archive));
    const start = bytes.indexOf('module.exports = 42;');
    if (start < 0) throw new Error('missing controlled payload');
    bytes.write('module.exports = 99;', start);
    fs.writeFileSync(archive, gzipSync(bytes));
  }
  if (${JSON.stringify(mode)} === 'filename') reports[0].filename = '../outside.tgz';
  if (${JSON.stringify(mode)} === 'multiple') reports.push(reports[0]);
  return JSON.stringify(reports);
};
`
  );
  fs.writeFileSync(
    path.join(directory, 'preload.cjs'),
    `const fs = require('node:fs');
const path = require('node:path');
const remove = fs.rmSync;
const rename = fs.renameSync;
fs.rmSync = (target, options) => {
  if (${cleanup} && path.basename(target).includes('go-objects-pack-')) {
    fs.writeFileSync(${JSON.stringify(cleanupTarget)}, target);
    throw new Error('controlled cleanup failure');
  }
  return remove(target, options);
};
fs.renameSync = (from, to) => {
  if (${replace} && path.basename(path.dirname(from)) === 'output') throw new Error('controlled replacement failure');
  if (${rollback} && path.basename(from) === 'previous.tgz') throw new Error('controlled rollback failure');
  return rename(from, to);
};
`
  );
  fs.writeFileSync(
    path.join(directory, 'launch.cjs'),
    `try {
  const packed = require('./scripts/pack-package.js')(process.argv[2]);
  console.log(JSON.stringify({ packed }));
} catch (error) {
  console.error(JSON.stringify({ name: error.name, message: error.message, errors: error.errors?.map(item => item.message), committed: error.committed, tarball: error.tarball, recoveryDirectory: error.recoveryDirectory }));
  process.exitCode = 1;
}
`
  );

  return {
    directory,
    destination,
    tarball,
    run(env = {}) {
      const result = spawnSync(
        process.execPath,
        ['--require', path.join(directory, 'preload.cjs'), path.join(directory, 'launch.cjs'), destination],
        { cwd: directory, encoding: 'utf8', timeout: 30000, env: { ...process.env, ...env } }
      );

      assert.equal(result.error, undefined);
      assert.equal(result.signal, null);

      return result;
    }
  };
}

function failure(result) {
  assert.notEqual(result.status, 0, 'Packing must fail instead of reporting a candidate');
  assert.doesNotMatch(result.stdout, /Packed consumer candidate:/);

  return JSON.parse(result.stderr.trim().split(/\r?\n/).at(-1));
}

for (const retained of [false, true]) {
  test('packing creates fresh bytes despite inherited npm dry-run, retained=' + retained, (t) => {
    const f = fixture(t);

    if (retained) fs.writeFileSync(f.tarball, 'retained old candidate');
    const result = f.run({ npm_config_dry_run: 'true' });

    assert.equal(result.status, 0, result.stderr);
    assert.ok(fs.existsSync(f.tarball), 'A successful pack must create its archive');
    assert.ok(gunzipSync(fs.readFileSync(f.tarball)).includes(Buffer.from('module.exports = 42;')));
    assert.deepEqual(fs.readdirSync(f.destination), [filename]);
  });
}

for (const mode of ['missing', 'gzip', 'tar', 'payload', 'filename', 'multiple']) {
  test('packing rejects ' + mode + ' output before replacing a retained candidate', (t) => {
    const f = fixture(t, { mode });
    const retained = Buffer.from('retained previous candidate');

    fs.writeFileSync(f.tarball, retained);
    failure(f.run());
    assert.deepEqual(fs.readFileSync(f.tarball), retained);
    assert.deepEqual(fs.readdirSync(f.destination), [filename]);
  });
}

test('packing reports both its primary failure and a concurrent cleanup failure', (t) => {
  const f = fixture(t, { mode: 'failure', cleanup: true });
  const error = failure(f.run());

  assert.equal(error.name, 'AggregateError');
  assert.deepEqual(error.errors, ['controlled pack failure', 'controlled cleanup failure']);
});

test('post-install cleanup failure identifies the committed archive without reporting success', (t) => {
  const f = fixture(t, { cleanup: true });
  const error = failure(f.run());

  assert.equal(error.committed, true);
  assert.equal(error.tarball, f.tarball);
  assert.ok(gunzipSync(fs.readFileSync(f.tarball)).includes(Buffer.from('module.exports = 42;')));
});

test('failed candidate replacement restores the retained bytes', (t) => {
  const f = fixture(t, { replace: true });
  const retained = Buffer.from('retained previous candidate');

  fs.writeFileSync(f.tarball, retained);
  const error = failure(f.run());

  assert.match(error.message, /controlled replacement failure/);
  assert.deepEqual(fs.readFileSync(f.tarball), retained);
  assert.deepEqual(fs.readdirSync(f.destination), [filename]);
});

test('failed candidate rollback preserves recovery bytes and both failures', (t) => {
  const f = fixture(t, { replace: true, rollback: true });
  const retained = Buffer.from('retained previous candidate');

  fs.writeFileSync(f.tarball, retained);
  const error = failure(f.run());

  assert.equal(error.name, 'AggregateError');
  assert.deepEqual(error.errors, ['controlled replacement failure', 'controlled rollback failure']);
  assert.equal(path.dirname(error.recoveryDirectory), f.destination);
  assert.deepEqual(fs.readFileSync(path.join(error.recoveryDirectory, 'previous.tgz')), retained);
});
