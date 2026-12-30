# Contributing to the template

## Report bugs, suggest features

Open an issue with one of the two forms under **Issues → New issue**: **Bug report** or **Feature request**. Blank issues
are disabled so there is enough information to review.

## Approval process

| Label              | Meaning                                                                 |
| ------------------ | ----------------------------------------------------------------------- |
| `pending-approval` | Added by the form on creation. The repo owner has not looked yet.       |
| `approved`         | The repo owner agrees. Only issues with this label can be taken.        |
| _(closed)_         | Not doing it: closed with a reason (`wontfix`, `duplicate`, `invalid`). |

The repo owner approves by removing `pending-approval` and adding `approved` (or closes the issue). If more information is
needed, they comment and keep `pending-approval`.

## Open a PR

1. Wait for the issue to be `approved`. PRs for unapproved issues may be closed.
2. Fork and create a branch `<type>/<name>` (for example `fix/init-gitignore`, `feat/stack-go`); do not push directly to `main`.
3. Run `node --test tools/*.test.mjs`; if you touched a stack, run `node tools/test-stack.mjs <stack>`.
4. Open a PR into `main` with `Closes #<issue number>` in the description. The repo owner reviews and merges.

Adding a stack: see `stacks/_mau/README.md`.
