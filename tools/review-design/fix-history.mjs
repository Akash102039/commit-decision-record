#!/usr/bin/env node
// Lists the commits that changed a path, for step 1 of the review-design skill. See --help.
import { spawnSync } from 'node:child_process';

const HELP = `Usage: node tools/review-design/fix-history.mjs <path>

Prints each commit that changed <path>, newest first. It reads the whole history of HEAD.

  <path>  Path of a file or a folder, from the repo root. It can be a deleted path.
  --help  Print this text.

Output: for each commit, a line "<hash> <subject>", then one --numstat line for each changed
file under <path>: "<added> <deleted> <file>". A merge commit has only its subject line.

Exit codes:
  0  At least one commit changed <path>.
  1  Wrong input: no commit changed <path>, a wrong argument, or no Git repo.
     The script prints the error and nothing on stdout.

Example:
  node tools/review-design/fix-history.mjs .agents/skills/review-design/SKILL.md
`;

function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
}

// Returns stdout, or undefined after it reports the error of Git.
function git(args) {
  const result = spawnSync('git', args, { encoding: 'utf8', maxBuffer: Infinity });
  if (result.error) {
    fail(`Could not run git: ${result.error.message}`);
    return undefined;
  }
  if (result.status !== 0) {
    fail(result.stderr.trim() || `git ${args[0]} failed with exit code ${result.status}.`);
    return undefined;
  }
  return result.stdout;
}

function main(args) {
  if (args.length === 1 && (args[0] === '--help' || args[0] === '-h')) {
    process.stdout.write(HELP);
    return;
  }
  if (args.length !== 1 || args[0] === '' || args[0].startsWith('-')) {
    fail('Give one <path>. Run the script with --help.');
    return;
  }
  const top = git(['rev-parse', '--show-toplevel']);
  if (top === undefined) return;
  // Without quotePath=false, Git quotes the --numstat paths with non-ASCII characters.
  const log = git([
    '-C', top.trim(), '-c', 'core.quotePath=false',
    'log', '--no-color', '--format=%h %s', '--numstat', '--', args[0],
  ]);
  if (log === undefined) return;
  if (log.trim() === '') {
    fail(`No commit changed ${args[0]}. Check the path. It starts at the repo root.`);
    return;
  }
  process.stdout.write(log);
}

// process.exitCode, not process.exit(): on a pipe, process.exit() can end the process before stdout is written.
main(process.argv.slice(2));
