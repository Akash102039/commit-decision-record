import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./fix-history.mjs', import.meta.url));
const env = {
  ...process.env,
  GIT_AUTHOR_NAME: 'test',
  GIT_AUTHOR_EMAIL: 'test@example.com',
  GIT_COMMITTER_NAME: 'test',
  GIT_COMMITTER_EMAIL: 'test@example.com',
};

let dir;
let outside;
// The subjects of the commits that changed src/long.txt, newest first.
const longSubjects = [];

function git(...args) {
  return execFileSync('git', args, { cwd: dir, env, encoding: 'utf8' }).trim();
}

function write(path, text) {
  mkdirSync(dirname(join(dir, path)), { recursive: true });
  writeFileSync(join(dir, path), text);
}

function commit(message) {
  git('add', '-A');
  git('-c', 'commit.gpgsign=false', 'commit', '-q', '-m', message);
}

function run(cwd, ...args) {
  return spawnSync(process.execPath, [script, ...args], { cwd, env, encoding: 'utf8' });
}

before(() => {
  dir = mkdtempSync(join(tmpdir(), 'review-design-'));
  outside = mkdtempSync(join(tmpdir(), 'review-design-outside-'));
  git('init', '-q');
  git('symbolic-ref', 'HEAD', 'refs/heads/main');
  git('config', 'core.autocrlf', 'false');
  write('src/a.txt', 'one\n');
  write('src/gone.txt', 'gone\n');
  commit('feat: add a');
  write('src/a.txt', 'one\ntwo\nthree\n');
  commit('docs: fix a\n\nWhy: the body is not in the output');
  git('rm', '-q', 'src/gone.txt');
  commit('refactor: delete gone');
  // A merge commit that is not the same as either parent at src/a.txt, so that Git lists it for the path.
  git('checkout', '-q', '-b', 'feature');
  write('src/a.txt', 'one\ntwo\nthree\nfour\n');
  commit('fix: add four');
  git('checkout', '-q', 'main');
  write('src/a.txt', 'ONE\ntwo\nthree\n');
  write('src/other.txt', 'other\n');
  commit('docs: upper one');
  git('-c', 'commit.gpgsign=false', 'merge', '-q', '--no-ff', '-m', 'Merge pull request #7', 'feature');
  // More commits than the limit that step 1 of the skill had.
  for (let i = 1; i <= 35; i++) {
    write('src/long.txt', `${i}\n`);
    const subject = `fix: long ${i}`;
    commit(subject);
    longSubjects.unshift(subject);
  }
});

after(() => {
  rmSync(dir, { recursive: true, force: true });
  rmSync(outside, { recursive: true, force: true });
});

// The subject of each commit line, without the hash.
function subjects(stdout) {
  return stdout
    .split('\n')
    .filter((line) => /^[0-9a-f]{7,} /.test(line))
    .map((line) => line.replace(/^\S+ /, ''));
}

test('prints the subject and the --numstat lines of each commit that changed the path', () => {
  const result = run(dir, 'src/a.txt');
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(subjects(result.stdout).sort(), [
    'Merge pull request #7',
    'docs: fix a',
    'docs: upper one',
    'feat: add a',
    'fix: add four',
  ]);
  assert.match(result.stdout, /^1\t0\tsrc\/a\.txt$/m);
  assert.match(result.stdout, /^2\t0\tsrc\/a\.txt$/m);
  assert.doesNotMatch(result.stdout, /Why:/);
});

test('a merge commit stays in the list with only its subject line', () => {
  const result = run(dir, 'src/a.txt');
  const lines = result.stdout.split('\n');
  const merge = lines.findIndex((line) => line.endsWith(' Merge pull request #7'));
  assert.notEqual(merge, -1, result.stdout);
  assert.match(lines[merge + 1], /^[0-9a-f]{7,} /, result.stdout);
});

test('a deleted path gives its history', () => {
  const result = run(dir, 'src/gone.txt');
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(subjects(result.stdout), ['refactor: delete gone', 'feat: add a']);
  assert.match(result.stdout, /^0\t1\tsrc\/gone\.txt$/m);
});

test('a folder gives the commits of the files under it', () => {
  const result = run(dir, 'src');
  assert.equal(result.status, 0, result.stderr);
  assert.ok(subjects(result.stdout).includes('docs: upper one'), result.stdout);
  assert.match(result.stdout, /^1\t0\tsrc\/other\.txt$/m);
});

test('the path starts at the repo root, also from a subfolder', () => {
  const result = run(join(dir, 'src'), 'src/a.txt');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(subjects(result.stdout).length, 5, result.stdout);
});

test('the script reads the whole history, with no limit', () => {
  const result = run(dir, 'src/long.txt');
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(subjects(result.stdout), longSubjects);
});

test('a path that no commit changed is an error', () => {
  const result = run(dir, 'src/missing.txt');
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /No commit changed src\/missing\.txt\. Check the path\./);
});

test('a path from the current folder, not from the repo root, is an error', () => {
  const result = run(join(dir, 'src'), 'a.txt');
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
});

test('a folder outside a Git repo is an error', () => {
  const result = run(outside, 'src/a.txt');
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.notEqual(result.stderr, '');
});

test('--help prints the usage, and a wrong argument is an error', () => {
  const help = run(dir, '--help');
  assert.equal(help.status, 0);
  assert.match(help.stdout, /^Usage: node tools\/review-design\/fix-history\.mjs <path>/);
  for (const args of [[], ['src/a.txt', 'src/gone.txt'], ['--max', '30'], ['']]) {
    const wrong = run(dir, ...args);
    assert.equal(wrong.status, 1, JSON.stringify(args));
    assert.equal(wrong.stdout, '', JSON.stringify(args));
    assert.match(wrong.stderr, /Give one <path>/, JSON.stringify(args));
  }
});
