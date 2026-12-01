# Changelog

## [0.1.0]

First cut: one skill, published alone so the shape of the package can be argued about before the content grows.

- `prompt-schema-contract` — prompt/schema audit rules plus the `scripts/prompt-check.mjs` reference scanner.
  - The scanner no longer throws when it cannot find its home repo: without `local/extensions/subagent/contract.ts` it reports `0 surfaces` and exits 0, so running it from an installed package is harmless.
  - Markdown collection falls back to the skill's own directory, so the skill can audit itself.
