# Worked examples

One pair, with the rule that decided it — the rule lines in `SKILL.md` are the rest, and `Mechanism-owned` carries its cases as its own examples. Read this when a rule still feels abstract; it is an illustration, not a citation of current text.

## A refusal you only hear after the work

**Before** — the `op` enum named the four ops and how they differ, nothing about file types. That a PDF takes only `office_read` and `office_render` surfaced as `unsupported_op` from the call itself — after the model had written the whole markdown body it wanted to write.

**After** — one clause, where the model reads it before choosing the op: `a PDF only office_read and office_render`.

**Rule** — expensive refusal: a validation error costs a retry, a refused payload costs the payload.

**The test it generalises to** — each change removed words **without removing a decision**: if a sentence does not change what the reader would do, it was paying rent on space someone else needed.
