'use strict';

const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { comparePackage } = require('./release-candidate');
const { run, npm } = require('./consumer-tools');
const { isTemporaryPath } = require('./package-layout');
const root = path.resolve(__dirname, '..');

function packPackage(destination = path.join(root, 'artifacts')) {
  destination = path.resolve(destination);
  run(process.execPath, [path.join(__dirname, 'build.js')], root, true);
  fs.mkdirSync(destination, { recursive: true });
  const temporary = fs.mkdtempSync(path.join(destination, '.go-objects-pack-'));
  const previous = path.join(temporary, 'previous.tgz');
  let tarball;
  let saved = false;
  let keepRecovery = false;
  let failed = false;
  let failure;

  try {
    const packageRoot = path.join(root, 'package');
    const consumer = path.join(temporary, 'package');
    const output = path.join(temporary, 'output');

    // Retained local experiments are not publishable inputs.
    fs.cpSync(packageRoot, consumer, {
      recursive: true,
      filter: (file) => !isTemporaryPath(path.relative(packageRoot, file))
    });
    fs.mkdirSync(output);
    const metadata = JSON.parse(fs.readFileSync(path.join(consumer, 'package.json'), 'utf8'));
    const filename = metadata.name.replace(/^@/, '').replace(/\//g, '-') + '-' + metadata.version + '.tgz';
    const reports = JSON.parse(
      npm(['pack', '--ignore-scripts', '--dry-run=false', '--json', '--pack-destination', output], consumer)
    );

    if (!Array.isArray(reports) || reports.length !== 1 || reports[0]?.filename !== filename)
      throw new Error('npm pack must report exactly one fresh archive: ' + filename);
    const staged = path.join(output, filename);

    assert.ok(fs.lstatSync(staged).isFile(), 'Packed archive must be a regular file: ' + staged);
    const project = path.join(temporary, 'consumer');

    fs.mkdirSync(project);
    fs.writeFileSync(path.join(project, 'package.json'), JSON.stringify({ private: true }));
    npm(
      [
        'install',
        '--offline',
        '--ignore-scripts',
        '--dry-run=false',
        '--no-audit',
        '--no-fund',
        '--package-lock=false',
        staged
      ],
      project
    );
    comparePackage(path.join(project, 'node_modules', metadata.name), consumer);
    tarball = path.join(destination, filename);
    const existing = fs.lstatSync(tarball, { throwIfNoEntry: false });

    if (existing) {
      assert.ok(existing.isFile(), 'Candidate target must be a regular file: ' + tarball);
      fs.renameSync(tarball, previous);
      saved = true;
    }

    fs.renameSync(staged, tarball);
  } catch (error) {
    failed = true;
    failure = error;
    if (saved) {
      try {
        fs.renameSync(previous, tarball);
      } catch (restoreError) {
        keepRecovery = true;
        failure = new AggregateError(
          [error, restoreError],
          'Packing rollback failed; recovery files retained at ' + temporary
        );
        failure.recoveryDirectory = temporary;
      }
    }
  }

  if (!keepRecovery) {
    try {
      assert.equal(path.dirname(temporary), destination);
      fs.rmSync(temporary, { recursive: true, force: true });
    } catch (cleanupError) {
      if (failed) {
        failure = new AggregateError([failure, cleanupError], 'Packing and staging cleanup failed at ' + temporary);
      } else {
        failure = new Error('Candidate installed at ' + tarball + '; staging cleanup failed at ' + temporary, {
          cause: cleanupError
        });
        failure.committed = true;
        failure.tarball = tarball;
      }

      failed = true;
    }
  }

  if (failed) throw failure;
  console.log('Packed consumer candidate: ' + tarball);

  return tarball;
}

module.exports = packPackage;
if (require.main === module) {
  const args = process.argv.slice(2);

  if (args.length && !(args.length === 2 && args[0] === '--destination' && args[1] && !args[1].startsWith('--')))
    throw Error('Usage: node scripts/pack-package.js [--destination DIRECTORY]');
  packPackage(args[1]);
}
