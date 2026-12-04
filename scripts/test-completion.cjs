'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const completionDirectory = 'FISHGOLD_TEST_COMPLETION_DIRECTORY';
const caseSelection = '--test[-_](?:name[-_]pattern|skip[-_]pattern|only|tag|skip[-_]tag|rerun[-_]failures)';

function monitorWorker(directory) {
  // A test may fork a normal program with the same preload. Only test workers
  // launched by the runner participate in completion tracking.
  delete process.env[completionDirectory];
  const { after, beforeEach } = require('node:test');
  const originalExit = process.exit;
  const file = path.relative(process.cwd(), process.argv[1]);
  let completed = false;
  let started = 0;
  let reported = false;

  function rejectIncompleteExit() {
    if (!reported) {
      reported = true;
      console.error('A test file exited without completing: ' + file);
    }

    if (!Number(process.exitCode)) process.exitCode = 1;
  }

  process.exit = function (...args) {
    if (args.length) process.exitCode = args[0];
    rejectIncompleteExit();

    return Reflect.apply(originalExit, this, [process.exitCode]);
  };

  beforeEach(() => {
    started++;
  });
  after(() => {
    completed = true;
  });
  process.once('exit', () => {
    if (!completed) rejectIncompleteExit();
    if (completed && !reported) {
      fs.writeFileSync(path.join(directory, process.pid + '.json'), JSON.stringify({ file, started }));
    }
  });
}

if (process.env.NODE_TEST_CONTEXT && process.env[completionDirectory]) {
  monitorWorker(process.env[completionDirectory]);
}

module.exports = function trackTestCompletion(args, environment, expectedFiles, launch) {
  for (let index = 0; index < args.length; index++) {
    const option = /^--(?:experimental[-_])?test[-_]isolation(?:=(.*))?$/.exec(args[index]);

    if (option && (option[1] ?? args[index + 1]) !== 'process') {
      throw Error('Test completion checks require process isolation.');
    }
  }

  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'fishgold-test-completion-'));
  const env = { ...environment, [completionDirectory]: directory };

  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_TEST_WORKER_ID;
  try {
    const result = launch(['--require', __filename, '--experimental-test-isolation=process'], env);
    const informational = args.some((arg) => ['--help', '-h', '--version', '-v'].includes(arg));

    if (result.status === 0 && !informational) {
      const results = fs.readdirSync(directory).map((name) => {
        return JSON.parse(fs.readFileSync(path.join(directory, name), 'utf8'));
      });

      if (!results.some(({ started }) => started > 0)) {
        throw Error('No test cases completed. Check the selected test options.');
      }

      if (expectedFiles) checkFiles(results, expectedFiles, args, env.NODE_OPTIONS || '');
    }

    return result;
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
};

function checkFiles(results, expectedFiles, args, inherited) {
  function hasOption(flag) {
    const option = new RegExp('^' + flag + '(?:=|$)');

    return args.some((arg) => option.test(arg)) || new RegExp('(?:^|\\s|")' + flag + '(?:[=\\s"]|$)').test(inherited);
  }

  // A shard selects files. A case filter still launches every selected file.
  if (!hasOption('--test[-_]shard')) {
    const completed = new Set(results.map(({ file }) => file));
    const unfinished = expectedFiles.find((file) => !completed.has(path.normalize(file)));

    if (unfinished) throw Error('A test file exited without completing: ' + unfinished);
  }

  if (!hasOption(caseSelection)) {
    const empty = results.find(({ started }) => !started);

    if (empty) throw Error('No test cases completed in: ' + empty.file);
  }
}
