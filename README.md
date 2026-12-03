# pi-skills

Curated skills for the [pi coding agent](https://github.com/badlogic/pi-mono) — the ones we wrote ourselves and use daily. A skill earns a place here by changing what the model *does*, not by how it reads.

Only self-authored skills ship in this repo, so one MIT `LICENSE` covers everything. Third-party skills we build on (superpowers, anthropic/skills, ponytail) stay out for now: redistributing them would mean per-file attribution, and that is a separate decision.

## Install

```bash
pi install git:github.com/cai7199/pi-skills
```

Skills are installed under `~/.pi/agent/git/github.com/cai7199/pi-skills/skills/`. To update, run `pi update --extensions`; to remove, run `pi remove git:github.com/cai7199/pi-skills`.

Installation adds the skills to the skill list but does not specify when each skill applies. [`pi-skill-latch`](https://github.com/cai7199/pi-skill-latch) addresses this: it replaces Pi's always-on skill table with an on-demand one and selects the skill to surface by matching the user's wording against a trigger list you provide. Without it, Pi lists every installed skill to the model on every request, which consumes tokens on each turn.

## What's inside

| Skill | What it changes |
| --- | --- |
| `prompt-schema-contract` | How to audit and shorten model-facing text: each sentence once, in the layer the model actually reads; anything a schema, a type or code already guarantees gets deleted rather than reworded. Ships a scanner (`scripts/prompt-check.mjs`) that reports duplicate and schema-repeating lines across `contract.ts`, `SKILL.md`, `AGENTS.md` and prompt-diet configs. |

The scanner is a reference implementation, not a linter for your repo: run it outside its home repo and it reports `0 surfaces` instead of failing. Point it at your own collectors (see the skill's `references/adapt-to-project.md`) and it becomes useful.

## License

MIT — see `LICENSE`.

## Releasing

```bash
npm run pack-check   # 技能自洽性、无绝对路径与密钥、npm pack 清单完整性
```

`prepublishOnly` 跑同一个脚本，所以 `npm publish` 不会发一个空包出去。
