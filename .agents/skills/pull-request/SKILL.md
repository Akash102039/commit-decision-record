---
name: pull-request
description: Use before you write a PR or an issue, and before you merge a PR.
---

# Pull request and issue

The rules are in `CONTRIBUTING.md`: Branches and PRs, Text for outside readers, Pull requests and Issues. The reader has only the repo and your text. The reader did not see the conversation. This skill gives the procedure.

## Before you open

1. Make sure that the commits are done.
2. Check the scope. The PR must hold one group of decisions that a reviewer can judge alone. If it holds two groups, split it into two PRs.

## Write the text

- For a PR, follow Pull requests in `CONTRIBUTING.md`. Also write the comment for the reviewer now, and run the cold-read check on it. Ask the user for both actions in one request: to open the PR and to post the comment.
- For an issue, follow Issues in `CONTRIBUTING.md`.
- Write a commit hash as plain text. Do not put it in backticks. GitHub links a plain hash to its commit, but it does not link a hash in a code span.

## Cold-read check

Run this check on the title and the body before you submit.

1. Read the text again. Use only the diff and the repo. Do not use the conversation.
2. Find each phrase that points to the conversation. Examples: "as you said", "earlier", "the above", "option B", "this time", "as discussed". Rewrite it with the fact that it points to, or link a commit, an issue or a doc section.
3. Find each name or abbreviation that you or the user made up in the conversation. Replace it with the term in `docs/design/GLOSSARY.md`. If no term exists, write the full description.
4. Check each claim. The diff, the repo or a linked source must support it.

## Labels

If you have triage access or more, add labels when you open the issue or the PR (`gh issue create --label`, `gh pr create --label`).

- Run `gh label list` and read the descriptions. The descriptions define the labels.
- Add one `type/` label. An issue template adds it to a new issue. Make sure that it is correct.

## After you open

1. For a PR, post the comment for the reviewer.
2. Report the PR or issue number and the branch.

## Before the merge

Branches and PRs in `CONTRIBUTING.md` says how the PR body becomes the message of the landing commit, also in a merge of a stack.

1. For each PR that the merge includes, compare the PR body with the final diff of that PR (`gh pr diff <number>`). Find each change that the body names and the diff does not make. Find each main change of the diff that the body does not name.
2. If a body does not agree with its diff, write a new body and run the cold-read check on it. Ask the user before you change the PR, then update it (`gh pr edit <number> --body-file <file>`).
3. Merge one time: the PR, or the stack from its top PR. Do not merge the PRs of a stack one by one. Use the PR body as the message. The person who merges can change it. If you give a different message, keep the Why, Breaking change and Supersedes sections of the body.
4. After the merge, get the landing commit of each merged PR from GitHub: `gh pr view <number> --json mergeCommit --jq .mergeCommit.oid`. A merge on GitHub does not update the local clone. Read the message with `gh api repos/{owner}/{repo}/commits/<hash> --jq .commit.message`. Make sure that it holds the Why, Breaking change and Supersedes sections of its PR body. After a merge commit of a stack, all PRs of the stack have the same landing commit, and its message holds only the top PR. Then check the sections of the top PR only. If a section is missing, tell the user. Do not rewrite `main` to fix it.
