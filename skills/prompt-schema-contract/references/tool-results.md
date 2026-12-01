# Tool results

A result is read *after* the call, when the model decides what to do next: it answers what happened, what the caller can act on, and on failure which field broke. Nothing else earns a place.

- **Structure what downstream reads.** A value the next step branches on (an id, a count, a resolved path) belongs in a field; prose is for the part no consumer parses.
- **Never echo the input.** The model supplied those arguments one turn ago — the loudest tax in the contract. Echo only a value the result changed (a resolved path, a clamped number).
- **No receipts.** "Done", "Successfully updated": the absence of an error already says it.
- **Failure names the breaker.** Which field, which limit, what was passed, what is allowed — a failure the model cannot map back to an edit is a guess it will retry. This is "rejection that teaches" from the Strength ladder, where every call lands.
- **Separate the two readers.** The person's half (praise, emoji, aligned tables) belongs in a renderer, not in the field the model reads — there it is paid for and skipped.

The strip-and-run test carries over: delete a line and name what the next call gets wrong. Nothing → it was noise.
