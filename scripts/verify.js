'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const { npm } = require('./consumer-tools');
const { root, packageRoot } = require('./package-layout');
const {
  readCandidate,
  assertCandidateOutsideBuild,
  assertCandidateUnchanged,
  comparePackage
} = require('./release-candidate');

function verify() {
  const args = process.argv.slice(2);
  const usage = 'Usage: node scripts/verify.js [--all] [--tarball <path>]';
  let includeBrowser = false;
  let supplied;

  for (let index = 0; index < args.length; index++) {
    const arg = args[index];

    if (arg === '--all' && !includeBrowser) {
      includeBrowser = true;
    } else if (arg === '--tarball' && supplied === undefined && args[index + 1] && !args[index + 1].startsWith('--')) {
      supplied = args[++index];
    } else {
      throw Error(usage);
    }
  }

  let candidate = supplied === undefined ? undefined : readCandidate(supplied);

  if (candidate) {
    assertCandidateOutsideBuild(candidate, packageRoot);
  }

  function phase(check) {
    if (candidate) assertCandidateUnchanged(candidate);
    check();
    if (candidate) assertCandidateUnchanged(candidate);
  }

  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'go-objects-verify-'));
  const errors = [];

  try {
    if (candidate) {
      phase(() => npm(['run', 'build'], root, true));
    } else {
      candidate = readCandidate(require('./pack-package')());
    }

    console.log('Verification candidate: ' + candidate.tarball + ' SHA-256 ' + candidate.sha256);
    const consumer = path.join(temporary, 'consumer');

    fs.mkdirSync(consumer);
    fs.writeFileSync(path.join(consumer, 'package.json'), JSON.stringify({ private: true }));
    phase(() =>
      npm(
        [
          'install',
          '--offline',
          '--ignore-scripts',
          '--no-audit',
          '--no-fund',
          '--package-lock=false',
          candidate.tarball
        ],
        consumer,
        true
      )
    );
    const installed = path.join(consumer, 'node_modules/go-objects');

    // Establish payload provenance before treating checkout checks as candidate evidence.
    phase(() => comparePackage(installed, packageRoot));
    for (const name of ['lint', 'format:check', 'test:docs', 'coverage']) {
      phase(() => npm(['run', name], root, true));
    }

    phase(() => npm(['run', 'test:types', '--', '--tarball', candidate.tarball], root, true));
    for (const name of ['test:build', 'test:tooling', 'test:artifacts', 'test:release']) {
      phase(() => npm(['run', name], root, true));
    }

    phase(() => npm(['run', 'test:tree-shaking', '--', '--package', installed], root, true));
    for (const name of ['test:package', 'test:runtime']) {
      phase(() =>
        npm(
          ['run', name, '--', '--tarball', candidate.tarball, ...(name === 'test:runtime' ? ['--esm'] : [])],
          root,
          true
        )
      );
    }

    phase(() => npm(['run', 'test:mutations'], root, true));
    if (includeBrowser) {
      for (const browser of ['chromium', 'firefox', 'webkit']) {
        for (const bundle of ['go-objects.js', 'go-objects.min.js']) {
          phase(() =>
            npm(
              ['run', 'test:browser', '--', '--package', installed, '--browser', browser, '--bundle', bundle],
              root,
              true
            )
          );
        }
      }
    }

    assertCandidateUnchanged(candidate);
  } catch (error) {
    errors.push(error);
  }

  try {
    assert.equal(path.dirname(temporary), path.resolve(os.tmpdir()));
    fs.rmSync(temporary, { recursive: true, force: true });
  } catch (error) {
    errors.push(error);
  }

  if (errors.length > 1) console.error('Verification cleanup failed after the original error:', errors[1]);
  if (errors.length) throw errors[0];

  console.log(
    JSON.stringify({ verifiedTarball: candidate.tarball, sha256: candidate.sha256, browser: includeBrowser })
  );
}

try {
  verify();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
