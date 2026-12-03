---
name: prompt-schema-contract
description: "Audits and tightens model-facing prompts, tool descriptions, JSON schemas, SKILL.md descriptions, and AGENTS.md: eliminates cross-layer duplication and prose already enforced by code/schema. Not user docs; authoring full skills is writing-skills."
---

# The prompt/schema contract

**Not this skill:** user-facing docs, code comments, commit messages, or deciding what the product should do; authoring and testing a skill's body is `writing-skills`. This is about the words a model reads and the shape that enforces them.

## Three jobs

1. **No duplicate tool text.** Each sentence once, in the layer where the model reads it.
2. **Nothing a mechanism guarantees gets explained** — schema, type, hook, validator, lint/CI or runtime: prose about it is a second source with no decider behind it.
3. **Refine what remains.** Cut clauses whose removal changes no call; keep selection, boundary and effect lines. Decision density, not word count.

## Deciding

### One test

**A description is read while choosing; a schema is enforced while filling.** Which layer a sentence belongs to depends on when the model reads it, not on how important it is.

### The other axis: exposure

Layer picks *which words*; exposure decides *whether they are in the prompt at all*. Ask exposure first — a capability never declared has no layer to argue about.

| Exposure | Costs per turn | Use when |
|---|---|---|
| declared (`direct`) | description + params | frequent, small |
| merged into one ops tool | one shared description + param union | ≥3 actions on one object with overlapping params |
| not declared, callable as `tools.<name>` from a sandbox tool | a name only, plus a signature lookup on first use | infrequent, bulky |
| skill | one description line; body read on use | knowledge or procedure, not an action |

The `tools.<name>` row is harness-bound; re-bind it per host — see `references/adapt-to-project.md`.

- **A catalog line is not optional.** A capability the model cannot name is one it never reaches for; the saving is the catalog, not the hiding. Activating mid-conversation is a prefix re-bill — it pays only early, or when the same tool is then called many times; otherwise prefer the call-through path.
- **Merge is a shape decision.** It pays when the actions share a parameter and act on one object; otherwise the union schema grows and nothing is saved. If the merged description stops being readable, the ops were never one domain.

### Layers

| Layer | Read by | Holds only |
|---|---|---|
| L0 rules (`<rules>`) | every turn, before any tool is chosen | behavioural norms that must hold before a tool is picked — not a tool's own documentation |
| L1 tool description | has not chosen to use it | when to use / not use, incl. its boundary against siblings; what it yields; what it costs (blocking? background? concurrency?) |
| L2 parameter group | about to fill it | one-line identity + group policy (which role must supply what) |
| L3 field description | filling this field | meaning, relative to what, decision rule, example |
| L4 structure | enforced on submit | `required` / `enum` / `maxItems` / `maxLength` / unions / normalization |

**Tool guidelines are flat.** A tool's `promptGuidelines` are appended to `<rules>` as bare bullets, with no tool-name prefix, and only while that tool is active. If the guideline only makes sense for that tool, name it (`Use search_skills when...`), never "this tool" or "the tool". A norm for every tool belongs in extension-level guidelines, not one tool's list.

L1 never says how to fill a field; L2 never repeats field detail; L3 gives examples, not numbers.

**Homing a sentence** — the same words go to different places by timing: "folds context into summaries; body read only on use" → L1, while choosing; "`uncovered` names the surfaces the scanner cannot load, and why" → L3, while filling; "at most 3 tasks" → L4 `maxItems`. "Be careful with paths" → nowhere, unless it changes a choice before the call, and then it is a norm whose home is L0 or the work's skill.

L0 answers "how should you behave"; L1–L4 answer "what is this tool, how do I fill it". Promote only when both hold: it is a norm rather than documentation, and nothing already enforces it (rules are billed every turn; a hook or a `required` array only on violation). Environment facts — what exists, what a parameter honours, where an undeclared tool lives — are the one non-norm exception: nothing can enforce them, and guessing costs a detour. A field's semantics copied up, or receipt semantics in a parameter description, are this mistake and nothing else.

The L0-or-skill choice is decided by timing: a norm that must hold **before a tool is chosen** is L0 and pays every turn; one that binds only **while doing a kind of work** (writing a paper, running a simulation) is that work's skill and pays only when loaded. If the norm is about X, X is the skill.

### Inside a skill

A skill is read twice in different ways: its description while choosing, its body on every load. The body splits on one question — *is this needed on every use?*

| Part | Holds |
|---|---|
| body (`SKILL.md`) | everything a run needs every time: decision rules, thresholds, step order, the routing table |
| `references/…` | what a run needs sometimes: long examples, one-off recipes, host bindings, full samples |

- **Split by use, not by length.** A long passage every run reads stays in the body; a short table only one workflow opens is a reference. A body that sends the common path to a file has moved the wrong half.
- **Routing is the price of a reference.** A file under `references/` that no body line points at is invisible; the routing line names the trigger, not the file's topic — `| running the checks | scripts/prompt-check.mjs |`.
- **The description is L1, unchanged.** Read while choosing, it carries the trigger, the boundary against sibling skills, and what loading costs — never the procedure. The body may repeat a word from it; the description may not promise what the body does not deliver.
- **Dense means ordered, not compressed.** Each section answers one decision, in the order the run meets it; a body whose sections could be shuffled is notes, not a procedure. Why the skill exists belongs nowhere — it changes no call.
- **A tool is cited flat.** Name the tool and its fields on one line (`subagent {tasks}`, `compress {content}`); never redraw the shape or re-copy an enum. The schema is the authoritative copy, a second one rots, and a flat line survives a rename.

Refinement and Single source apply here as everywhere; a skill adds a bill of its own — the body is re-read on every load, so a paragraph costs its length on every run, not once.

### Naming

A name is the shortest catalog line there is: read before any description, remembered after it is gone, never billed separately. The cheapest place to buy a correct decision — and the most expensive place to be vague.

- **The name carries the routing.** `compress` says it folds context; `acp_compress_v2` says nothing. A description can rescue a bad name only after the model has already decided whether to look.
- **A name is a prediction.** The model fills a field from its name before reading the description, and picks an enum value by the word alone: `error` and `fatal` must be separable without a paragraph. Two values that need one are a shape problem.
- **One name everywhere.** Tool, parameter and result field agree on what the thing is called — three synonyms are three chances to miss the link.

## Mechanism-owned

If a mechanism already guarantees the fact, no sentence about it is needed — description, field, rule or result; schema, type, hook, validator, lint/CI or runtime, same test. Four cases, opposite ways.

- **Derivable numbers** — a count the model can compute (chars, lines, items, tokens) is never written; give an example. A limit it cannot derive (tasks per call, concurrent runs) stays in prose until `maxItems` enforces it, then the number goes.
- **Enforcement** — a limit, shape or rejection the mechanism already applies: delete the sentence. Nothing observable changes, and a copy of a rule the code enforces rots when the code moves.
- **Expensive refusal** — a rejection heard only *after* the payload (a written summary, a generated diff, a long brief) costs the payload, not the retry. Move the check ahead of the payload, or keep the precondition where the model reads it before it starts writing.
- **Effect** — what comes back, whether the call blocks, what it costs: keep exactly the line needed *before* calling, because it cannot be observed until the call is spent.

Name the enforcer before deleting: `enum`, `required`, `maxItems`, a type, a hook, a validator, lint/CI, or the runtime call. If you cannot name one, the sentence is a norm, not a copy. The tell is **strip and run** — it says whether behaviour changes, not what a late refusal already cost.

## Cost

### Rules are a cache prefix

A tool's guidelines and extension-level prompt guidelines are L0: read every turn, before any tool is chosen. What they cost is not the characters but the prefix: `<rules>` sits at the front of every request, so a rule set that changes mid-session invalidates the cache from that point on. **A rule that appears only sometimes, or gets reworded between turns, buys a few dozen characters and pays a full re-bill.** Keep the set fixed for the session; what must vary belongs in a tool result or a skill body, read at a different time anyway. Deduplication never crosses sections: the same requirement in a tool `description` and in `<rules>` is billed twice however identically worded. Within `<rules>` only exact copies collapse; how they are compared is harness-bound — see `references/adapt-to-project.md`.

L1 shares that cache line. A tool's `description` and schema travel with every request, so a description is **not** billed per call — it sits in front of every turn exactly like a rule, and editing it mid-session costs what editing `<rules>` costs. A description rebuilt from state (a count, the current list, an active mode) changes between turns and pays the same re-bill a flickering rule does: build it from constants, and put what varies in the result or in a parameter the model fills.

## Doing

### Strength ladder

**prose < field description < structural constraint < tolerant normalization < rejection that teaches** — use the rightmost that fits.

- `paths` at the wrong level is not thin prose but an ambiguous shape: accepting it at task level and inside `brief` (normalization) beats one more sentence.
- A constraint that cannot be structural is rejected item by item in `execute`, naming the field or limit that failed; never truncate quietly, never default quietly.

### Three self-checks

- **Delete the description**: strip it — still callable correctly? Yes → those words were selection and the layer is right. No → shape knowledge leaked in; promote it to schema.
- **Find the field**: a field name in prose — in the schema? Yes, yet you wrote it → duplicate, delete. No → shape knowledge in the wrong place; promote it.
- **Strip and run**: delete the sentence, run the call. Unchanged → a mechanism enforces it, so it was a copy; delete. Timing, output or cost now guessed wrong → it was an effect, keep one line.

### Refinement

Refine by deletion, not paraphrase: strip a clause — nothing changes → filler; a choice, boundary or effect changes → keep it. Filler, in the order it shows up: a restatement of a sibling field or another rule; a limit the model can derive or a mechanism enforces; a receipt, an echo of the arguments, a human-only flourish in a result; generic advice ("be careful", "use good judgement") that leaves the next call unchanged. Keep selection, boundary and effect lines even when they look verbose: they are the only divider between identically shaped fields, and the only warning before the model spends a call.

### Single source

Say a rule once; elsewhere point at it ("see the `paths` description"). Written twice it rots twice — and needing it twice usually means the shape is ambiguous, which is the schema's job. Cross-file repeats at the dispatch surface (tool description vs receipt copy) belong in one constant; hand-aligning two copies does not hold.

### Procedure

Judging one sentence ends here: run the three self-checks and stop. Anything bigger starts with one of these:

| Work | Read |
|---|---|
| a new tool, a full audit, or a bulk diet | `references/procedure.md` |
| reviewing a tool result | `references/tool-results.md` |
| a rule still feels abstract | `references/examples.md` |
| adapting the scanner, or moving this skill to another harness | `references/adapt-to-project.md` |
| running the checks | `node scripts/prompt-check.mjs` |
