# Project owner preferences

The taste and ways of working the project owner wants, drawn from their corrections and choices. Purpose: AI agents (and newcomers) get it right the first time, instead of fixing the same thing every session.

## How to use

- The session-start hook (`scripts/hooks/after-compact.mjs`) puts every rule line below into the agent's context when a session starts, after `/clear` and after compaction; `reviewer` and the `finish` skill check the diff against them. Reread the whole file before building a new feature or UI, or writing a spec (the `spec` skill).
- When the project owner corrects you with "no, I prefer X", or picks one option among several, and it will still hold next time: add a line to the right group below, with the reason if they gave one. Ask if you are unsure whether it is a general preference or only for this time.
- Rules the project owner states go here, not only into the agent's own memory: that memory exists on one machine, and other people and CI cannot see it. Keep each line short (the hook prints it in full in every session).
- Things a machine can check (lint, tests, `check-*` scripts in CI) go into the tools instead of here: a rule forgotten a second time should become a check. Business rules go in `docs/14`, not here.
- Delete lines that no longer hold; do not leave contradictions.

## UI

- <example: minimal, lots of whitespace; no decorative icons; like the style of site X>

## Wording and tone

- <example: short messages, address the user as "you"; buttons use verbs ("Save", not "OK")>

## Features and scope

- <example: prefer working early over complete; do not add social login unless asked>

## Code and tools

- <example: do not add a library for something a few lines of code can do>

## Working with the project owner

- The project owner's answers are often still ambiguous: if unclear, ask back with concrete readings; do not guess. If the project owner forgets to answer a question, keep it and ask again; do not choose for them.
- <example: multiple-choice questions with a recommendation; short reports, results first, details after>
