'use strict';

const fs = require('node:fs');
const path = require('node:path');

const thresholds = { lines: 100, branches: 99, functions: 100 };
const options = [
  '--experimental-test-coverage',
  '--test-reporter=tap',
  '--test-coverage-include=index.js',
  '--test-coverage-include=src/**',
  '--test-coverage-exclude=src/**/temp/**',
  '--test-coverage-exclude=src/**/.tmp/**',
  ...Object.entries(thresholds).map(([metric, value]) => '--test-coverage-' + metric + '=' + value)
];

function sourceFiles(root) {
  function walk(relative) {
    return fs.readdirSync(path.join(root, relative), { withFileTypes: true }).flatMap((entry) => {
      const file = path.posix.join(relative, entry.name);

      if (entry.name === 'temp' || entry.name === '.tmp') {
        return [];
      }

      if (entry.isSymbolicLink()) throw Error('Runtime source must not be a symbolic link: ' + file);
      if (entry.isDirectory()) {
        return walk(file);
      }

      return entry.isFile() && /\.(?:js|cjs|mjs)$/.test(entry.name) ? [file] : [];
    });
  }

  // Keep the public root facade in the same inventory as every canonical implementation.
  const files = walk('src');
  const facade = path.join(root, 'index.js');

  if (fs.existsSync(facade)) {
    if (!fs.lstatSync(facade).isFile()) throw Error('Runtime facade must be a regular file: index.js');
    files.push('index.js');
  }

  return files.sort();
}

function assertCoverageInventory(report, expectedFiles) {
  if (!expectedFiles.length) throw Error('No maintained runtime source files found.');
  const start = report.lastIndexOf('# start of coverage report');
  const end = start < 0 ? -1 : report.indexOf('# end of coverage report', start);

  if (start < 0 || end < 0) throw Error('Missing or malformed coverage report.');
  const covered = new Set();
  const directories = [];
  let totals = false;

  for (const line of report.slice(start, end).split(/\r?\n/)) {
    const match = /^#( +)([^|]+?)\s+\|([^|]*)\|([^|]*)\|([^|]*)\|/.exec(line);

    if (!match) continue;
    const [, spaces, rawName, lines, branches, functions] = match;
    const name = rawName.trim();

    if (name === 'file') continue;
    const measured = [lines, branches, functions].every(
      (value) => /^\s*\d+(?:\.\d+)?\s*$/.test(value) && Number(value) >= 0 && Number(value) <= 100
    );

    if (name === 'all files') {
      if (!measured) throw Error('Missing coverage totals.');
      for (const [metric, value] of Object.entries({ lines, branches, functions })) {
        if (Number(value) < thresholds[metric])
          throw Error('Incomplete ' + (metric === 'branches' ? 'branch' : metric) + ' coverage totals.');
      }

      totals = true;
      continue;
    }

    const depth = spaces.length;

    while (directories.length && directories.at(-1).depth >= depth) directories.pop();
    const fullName = [...directories.map((entry) => entry.name), name].join('/');

    if (/\.(?:js|cjs|mjs)$/.test(name)) {
      if (!measured) throw Error('Missing coverage measurements: ' + fullName);
      if (Number(lines) < thresholds.lines) throw Error('Incomplete line coverage: ' + fullName);
      if (Number(functions) < thresholds.functions) throw Error('Incomplete function coverage: ' + fullName);
      covered.add(fullName);
    } else directories.push({ depth, name });
  }

  if (!totals) throw Error('Missing coverage totals.');
  for (const file of expectedFiles) {
    if (!covered.has(file)) throw Error('Missing source coverage entry: ' + file);
  }
}

module.exports = { options, thresholds, sourceFiles, assertCoverageInventory };
