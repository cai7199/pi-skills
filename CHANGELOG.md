# Changelog

## [0.1.1]

Packaging, before anything else gets added.

- `scripts/pack-check.mjs` (+ `npm run pack-check`, wired to `prepublishOnly`) — checks that the package
  can be published as-is: metadata complete, `pi.skills` resolves, each skill's frontmatter `name` matches
  its directory, no absolute paths or secrets in shipped files, and `npm pack` really contains every
  `SKILL.md`. Without the last check a wrong `files` entry ships a package that installs to nothing.
- `prompt-schema-contract`: tool guidelines are flat; a guideline that only makes sense for one tool must name it.
- `npm:` install path documented next to the `git:` one.
- `engines.node >= 22.19`; `bugs` URL.

## [0.1.0]

First cut: one skill, published alone so the shape of the package can be argued about before the content grows.

- `prompt-schema-contract` — prompt/schema audit rules plus the `scripts/prompt-check.mjs` reference scanner.
  - The scanner no longer throws when it cannot find its home repo: without `local/extensions/subagent/contract.ts` it reports `0 surfaces` and exits 0, so running it from an installed package is harmless.
  - Markdown collection falls back to the skill's own directory, so the skill can audit itself.
