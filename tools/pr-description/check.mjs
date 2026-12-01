// Checks that a PR body gives the reason of the PR. With the merge setting PR_BODY, the body becomes
// the message of the commit that goes into the base branch (Quick start in README.md).
// Input: the PR body in the environment variable PR_BODY.
// Exit codes: 0 the body gives a reason, 1 it gives none, 2 PR_BODY is not set.

const body = process.env.PR_BODY;
if (body === undefined) {
  console.error('PR_BODY is not set. Set it to the PR body, for example: PR_BODY="$(gh pr view <number> --json body --jq .body)"');
  process.exit(2);
}

// The reason is the text of a "Why" heading section, or of a "Why:" line in Message format, which
// `gh pr create --fill` copies from a commit. HTML comments and lines that only name issues do not
// count, so the PR template alone gives no reason.
const lines = body
  .replace(/\r\n?/g, '\n')
  .replace(/<!--[\s\S]*?-->/g, '')
  .split('\n');
const onlyIssues = /^\s*(?:[A-Za-z]+\s+)?#\d*(?:\s*,\s*#\d+)*\s*$/;
const reason = [];
// The heading level of the open Why section, or 0 outside it.
let level = 0;
for (const line of lines) {
  const heading = /^ {0,3}(#{1,6})(?:\s+(.*?))?(?:\s+#+)?\s*$/.exec(line);
  if (heading) {
    const depth = heading[1].length;
    if (depth <= level) level = 0;
    if (level === 0 && /^why$/i.test(heading[2] ?? '')) level = depth;
    continue;
  }
  const field = /^\s*Why:\s*(.*)$/i.exec(line);
  if (level > 0) reason.push(line);
  else if (field) reason.push(field[1]);
}

if (reason.every((line) => line.trim() === '' || onlyIssues.test(line))) {
  console.log(
    '::error::The PR body gives no reason. Write it in the "## Why" section, or in a "Why:" line. ' +
      'HTML comments and lines that only name issues, for example "Closes #12", do not count.',
  );
  process.exit(1);
}
console.log('The PR body gives a reason.');
