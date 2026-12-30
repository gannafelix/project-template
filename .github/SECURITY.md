# Report a security vulnerability

**Do not open a public issue** for a security vulnerability: anyone can read issues.

Report it privately under the repo's **Security → Report a vulnerability** tab
(https://github.com/gannafelix/project-template/security/advisories/new). Only the repo owner can read it.

Please include:

- The affected part (init, update, hook, script, CI, which stack).
- How to reproduce it and the impact (leaked secret, arbitrary command execution, bypassed branch protection hook…).
- The template version (`version` in `.template.json`, or the commit).

One person maintains the template, with no fixed response time: the repo owner tries to reply within 14 days.
Vulnerabilities are disclosed only after they are fixed.

Scope: the template itself (core, stacks, init/update). For a bug in a project you created from the template that the
template did not cause, report it to that project's owner.
