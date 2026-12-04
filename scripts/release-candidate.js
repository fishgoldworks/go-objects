'use strict';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { gunzipSync } = require('node:zlib');
const { isTemporaryPath } = require('./package-layout');

function readCandidate(file, validateStructure = true) {
  const tarball = path.resolve(file);

  assert.ok(fs.lstatSync(tarball).isFile(), 'Expected a regular file for the candidate: ' + tarball);
  const bytes = fs.readFileSync(tarball);

  assert.ok(
    /\.tgz$/i.test(tarball) && bytes[0] === 0x1f && bytes[1] === 0x8b && bytes[2] === 0x08,
    'Expected an npm .tgz archive: ' + tarball
  );

  if (validateStructure) validateArchive(bytes, tarball);

  return { tarball, sha256: createHash('sha256').update(bytes).digest('hex') };
}

// Read the same npm tar header and entry layout as the Go Equality release gate.
function validateArchive(bytes, filename) {
  let tar;

  try {
    tar = gunzipSync(bytes);
  } catch (error) {
    throw new Error('Candidate is not valid gzip: ' + filename, { cause: error });
  }

  function invalid(reason, cause) {
    throw new Error('Candidate is not a valid npm tarball: ' + reason, { cause });
  }

  function octal(header, offset, length) {
    const bytes = header.subarray(offset, offset + length);

    if (bytes.some((byte) => byte > 127)) {
      invalid('non-ASCII numeric header');
    }

    const text = bytes.toString('ascii').replace(/\0.*$/, '').trim();

    if (!/^[0-7]+$/.test(text)) {
      invalid('invalid numeric header');
    }

    const value = Number.parseInt(text, 8);

    if (!Number.isSafeInteger(value)) {
      invalid('oversized entry');
    }

    return value;
  }

  if (tar.length < 1024 || tar.length % 512 !== 0) {
    invalid('incomplete blocks');
  }

  const paths = new Set();
  const files = new Set();
  const ustar = Buffer.from('ustar\0' + '00');
  let manifest;
  let ended = false;

  for (let offset = 0; offset < tar.length;) {
    const header = tar.subarray(offset, offset + 512);

    if (header.every((byte) => byte === 0)) {
      if (tar.length - offset < 1024 || !tar.subarray(offset).every((byte) => byte === 0)) {
        invalid('invalid end blocks');
      }

      ended = true;
      break;
    }

    let checksum = 0;

    for (let index = 0; index < 512; index++) {
      checksum += index >= 148 && index < 156 ? 32 : header[index];
    }

    // npm reads past the checksum field if it lacks a numeric terminator.
    if (!header.subarray(148, 156).includes(0) && header[155] !== 32) {
      invalid('unterminated header checksum');
    }

    if (checksum !== octal(header, 148, 8)) {
      invalid('header checksum mismatch');
    }

    const size = octal(header, 124, 12);
    const data = offset + 512;
    const next = data + Math.ceil(size / 512) * 512;

    if (next > tar.length) {
      invalid('truncated entry');
    }

    const text = (start, length) =>
      header
        .subarray(start, start + length)
        .toString('utf8')
        .replace(/\0.*$/, '');
    const prefix = header.subarray(257, 265).equals(ustar) ? text(345, header[475] === 0 ? 130 : 155) : '';
    const name = (prefix ? prefix + '/' : '') + text(0, 100);
    const directory = header[156] === 53;
    const canonical = directory ? name.replace(/\/$/, '') : name;

    if (
      (!directory && header[156] !== 0 && header[156] !== 48) ||
      (directory && size !== 0) ||
      (!canonical.startsWith('package/') && canonical !== 'package')
    ) {
      invalid('unsupported entry: ' + name);
    }

    if (canonical.includes('\\') || canonical.split('/').some((part) => !part || part === '.' || part === '..')) {
      invalid('invalid path: ' + name);
    }

    if (paths.has(canonical)) {
      invalid('duplicate entry: ' + name);
    }

    paths.add(canonical);
    if (!directory) {
      const relative = canonical.slice('package/'.length);

      if (!relative) {
        invalid('empty file path');
      }

      files.add(relative);
      if (relative === 'package.json') {
        try {
          manifest = JSON.parse(tar.subarray(data, data + size).toString('utf8'));
        } catch (error) {
          invalid('invalid package.json', error);
        }
      }
    }

    offset = next;
  }

  if (!ended) {
    invalid('missing end blocks');
  }

  for (const name of paths) {
    for (let parent = path.posix.dirname(name); parent.startsWith('package/'); parent = path.posix.dirname(parent)) {
      if (files.has(parent.slice('package/'.length))) {
        invalid('file used as directory: ' + parent);
      }
    }
  }

  const metadata = require('../package.json');

  if (!manifest || manifest.name !== metadata.name || manifest.version !== metadata.version) {
    invalid('package identity mismatch');
  }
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
  assert.equal(
    readCandidate(candidate.tarball, false).sha256,
    candidate.sha256,
    'Candidate changed during verification'
  );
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
