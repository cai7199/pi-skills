# pi-skills

Curated skills for the [pi coding agent](https://github.com/badlogic/pi-mono) — the ones we wrote ourselves and use daily. A skill earns a place here by changing what the model *does*, not by how it reads.

Only self-authored skills ship in this repo, so one MIT `LICENSE` covers everything. Third-party skills we build on (superpowers, anthropic/skills, ponytail) stay out for now: redistributing them would mean per-file attribution, and that is a separate decision.

## Install

```bash
pi install git:github.com/cai7199/pi-skills
```

Or straight from npm, once you prefer a versioned artifact over a moving branch:

```bash
pi install npm:pi-skills
```

Skills land under `~/.pi/agent/git/github.com/cai7199/pi-skills/skills/` (or `~/.pi/agent/npm/node_modules/pi-skills/skills/`). Update with `pi update --extensions`, remove with `pi remove git:github.com/cai7199/pi-skills`.

Installing only adds them to the skill list — it does not describe when to use them. That is what [`pi-skill-latch`](https://github.com/cai7199/pi-skill-latch) is for: it replaces pi's always-on skill table with an on-demand one, and decides which skill gets surfaced by matching the user's own words against a trigger list you write. Without it, pi shows every installed skill to the model on every request (fine, just costs bytes).

## What's inside

| Skill | What it changes |
| --- | --- |
| `prompt-schema-contract` | How to audit and shorten model-facing text: each sentence once, in the layer the model actually reads; anything a schema, a type or code already guarantees gets deleted rather than reworded. Ships a scanner (`scripts/prompt-check.mjs`) that reports duplicate and schema-repeating lines across `contract.ts`, `SKILL.md`, `AGENTS.md` and prompt-diet configs. |

The scanner is a reference implementation, not a linter for your repo: run it outside its home repo and it reports `0 surfaces` instead of failing. Point it at your own collectors (see the skill's `references/adapt-to-project.md`) and it becomes useful.

## License

MIT — see `LICENSE`.

## Releasing

```bash
npm run pack-check   # 技能自洽 + 无绝对路径/密钥 + npm pack 清单完整
```

`prepublishOnly` 跑同一个脚本，所以 `npm publish` 不会发一个空包出去。
