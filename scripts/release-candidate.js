'use strict';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { isTemporaryPath } = require('./package-layout');

function readCandidate(file) {
  const tarball = path.resolve(file);

  assert.ok(fs.lstatSync(tarball).isFile(), 'Expected a regular file for the candidate: ' + tarball);
  const bytes = fs.readFileSync(tarball);

  assert.ok(
    /\.tgz$/i.test(tarball) && bytes[0] === 0x1f && bytes[1] === 0x8b && bytes[2] === 0x08,
    'Expected an npm .tgz archive: ' + tarball
  );

  return { tarball, sha256: createHash('sha256').update(bytes).digest('hex') };
}

function assertCandidateOutsideBuild(candidate, directory) {
  const destination = path.resolve(directory);

  function assertOutside(file, build) {
    const relative = path.relative(build, file);

    assert.ok(
      relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative),
      'Retained candidate must be outside the generated package directory: ' +
        destination +
        '. Move it to artifacts/ or an external folder before verification.'
    );
  }

  // Build replacement must not own the supplied pathname or an alias of its directory.
  assertOutside(candidate.tarball, destination);
  if (fs.existsSync(destination)) {
    assertOutside(fs.realpathSync(candidate.tarball), fs.realpathSync(destination));
  }
}

function assertCandidateUnchanged(candidate) {
  assert.equal(readCandidate(candidate.tarball).sha256, candidate.sha256, 'Candidate changed during verification');
}

function inventory(directory, excludeExperiments, relative = '') {
  const current = path.join(directory, relative);

  assert.ok(fs.lstatSync(current).isDirectory(), 'Expected a package directory: ' + current);

  return fs
    .readdirSync(current, { withFileTypes: true })
    .flatMap((entry) => {
      const file = path.posix.join(relative, entry.name);

      if (excludeExperiments && isTemporaryPath(file)) {
        return [];
      }

      assert.ok(!entry.isSymbolicLink(), 'Unexpected package symbolic link: ' + file);
      if (entry.isDirectory()) {
        return inventory(directory, excludeExperiments, file);
      }

      assert.ok(entry.isFile(), 'Unexpected non-file package entry: ' + file);

      return [file];
    })
    .sort();
}

function comparePackage(installed, build) {
  // Build replacement preserves local experiments; packing explicitly excludes them.
  const expected = inventory(build, true);
  const actual = inventory(installed, false);

  assert.deepEqual(actual, expected, 'Candidate inventory differs from the checked build');
  for (const file of expected) {
    assert.ok(
      fs.readFileSync(path.join(installed, file)).equals(fs.readFileSync(path.join(build, file))),
      'Candidate file differs from the checked build: ' + file
    );
  }
}

module.exports = { readCandidate, assertCandidateOutsideBuild, assertCandidateUnchanged, comparePackage };
