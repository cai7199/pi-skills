# Procedure

The tests in `SKILL.md` answer "should this exist"; this file answers "where to start and when to stop".

Three entry points: **new** tool, field or prompt layer → 0; **audit** of existing prose → 1; **batch** — a diet or bulk cleanup of many existing pieces → 3. For a batch, **say in one line which steps you run and which you skip**: skip 1 (those shapes are not yours to change) and skip 2 and 4 when the project already ships a scanner or a diet report — that report *is* the measurement, and rebuilding it is the friction that gets this skill skipped.

0. **Exposure.** Before any wording: does this capability belong in the prompt every turn, behind a catalog line, merged into an existing tool, or as a skill? Going straight to wording is how a cheap capability becomes an expensive one.
1. **Shape first.** Turn flexible constraints into structure (`enum` / `maxItems` / union / normalization); half the prose evaporates once the shape is fixed.
2. **Name the surface.** Which model-visible text is in play — run the project's scanner if it has one; else adapt `scripts/prompt-check.mjs` (`references/adapt-to-project.md`), or list them by hand. Never scope from memory.
3. **Classify and home**: norm / selection / filling / constraint / filler — filler goes (the biggest win), and each survivor goes where its class says: a norm that must hold before any tool is chosen is L0, duplicates deleted, cross-file repeats hoisted to constants, shape knowledge promoted to schema, restatements turned into pointers.
4. **Measure.** Scanner for the machine-checkable classes — duplicate field names, prose restating structure, derivable numbers, repeated sentences — plus whatever growth metric the harness exposes (the `<prompts …>` line inside a subagent result, else a diff against a baseline). Numbers come from tools, never from memory. **A hit is not an order to edit**: read the sentence — between two identically shaped fields, a boundary or routing sentence ("gaps go in `not_covered`") is the only divider there is. Which phrasings are exempt is the checker's call; never restate that list here.
5. **Verify.** The project's own checks green; no doc contradicting code; one line in the project's change record with the revert.

The usual drift stops between 1 and 2 ("just add a reminder"): confirm it is a shape problem before writing prose.
