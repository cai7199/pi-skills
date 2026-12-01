# Adapting the example scanner to another project

`scripts/prompt-check.mjs` is a snapshot of a real project's prompt gate (tool-contract module, tool description override, entry markdown). To use it elsewhere: keep the universal half, re-bind the project half.

## Keep as-is (universal)

- The severity policy: **error** only where the machine can prove the fact; judgment calls stay **warn**. The script states it once, in its rule section and `RULES` table — edit it there.
- The `Surface` shape: `{ source, where, kind: "field"|"prose", text, siblings?, required?, enums? }` — new collectors emit this shape.
- `collectSchema` (any JSON-schema / TypeBox-shaped object) and `runRules` with its exemptions: pointer forms are exempt in r1; r5 compares **within a source only** — role-dispatch repeats are a necessary cost, not defects — and skips pairs across configured `nearDuplicate.rolePrefixes`.
- The output contract Procedure reads: text mode = total surfaces, per-source counts, the **uncovered** list, then findings; `--json` mirrors it under `surfaces`. Flags `--json` / `--only` / `--fail-on`; exit 0/1/2.
- The fallback posture: r5 config missing or broken → defaults, never block the scan.

## Re-bind per project

- **Surface collectors.** The example's four are project-bound: `loadContract` + `collectPromptFnOutputs` call *that* module's prompt functions with fixed args; `collectPromptDiet` is its override-file layout; `collectMarkdown` is one directory filtered to entry markdown. Point each at this project's sources.
- **`UNCOVERED`.** Name what cannot be scanned yet and why (e.g. schemas inlined where the module will not load without stubs); the procedure reads this list, so it must exist even when empty.
- **Config location** for r5 thresholds and `rolePrefixes`.
- **New rules** only for a machine-checkable class no existing rule covers; add it to `RULES` and `runRules` in the project's own scanner.

## Harness-bound lines in SKILL.md

Three lines are harness-bound; re-bind, don't delete — a model cannot derive any of them.

- The `tools.<name>` row under `Deciding > The other axis: exposure` is this host's sandbox call-through path — here `codemode.inlineBudget` is `0`, so the name lives in a skill body.
- The L0 dedup line under `Cost > Rules are a cache prefix`: here `buildRules` merges a tool's `guidelines` and extension-level `promptGuidelines` into `<rules>`, compares only strings destined for `<rules>`, by **exact trimmed text**, first occurrence wins, later duplicates vanish **silently**, and sections are never compared. If the host differs, keep the cost argument and replace this paragraph, not that line.
- The description rule under `Inside a skill` (`The description is L1, unchanged.`): routing is two hops — the `skill-suggest.json` word table into the hint, then the model takes or drops each hit by its `<description>`. So a description is one capability line plus the boundary a model must know *before* loading (`file mechanics only — the skill that owns the content drives it`); the trigger list is the word table's job.

## Which rule makes which skill test executable

| rule | skill test |
|---|---|
| r1 dup-field | "Find the field" |
| r2 schema-repeat | single source / mechanism-owned |
| r3 countable-number | the number exception |
| r4 dup-sentence | single source (exact, across surfaces) |
| r5 near-duplicate | single source (near, within one source) |
| r6 orphan-reference | "Routing is the price of a reference" |

Test definitions live in SKILL.md; a hit is a report, not an order to edit (Procedure step 4).

## This project's two blind spots

Both are project-bound, not part of porting: unvalidated override keys (a renamed tool silently drops its override) and third-party tool declarations outside the collected sources. Mechanism, detection habits and the decision to leave them in place: `docs/prompt-budget.md`, "扫描盲区".
