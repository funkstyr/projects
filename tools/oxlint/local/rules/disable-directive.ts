/**
 * A lint-disable comment (`eslint-disable…` / `oxlint-disable…`, line or block) must say why
 * after ` -- `. The text of a comment, without its delimiters, is all this reads.
 */

// The directive at the start of a comment (after any block-comment `*`), and what follows it.
const DIRECTIVE = /^[\s*]*(?:eslint|oxlint)-disable(?:-next-line|-line)?(?=\s|$)(.*)$/s;

// The reason: whatever follows the first ` --` after the rule list.
const REASON = /\s--(.*)$/s;

export function lacksReason(comment: string): boolean {
  const directive = DIRECTIVE.exec(comment);

  if (directive === null) {
    return false;
  }

  const reason = REASON.exec(directive[1] ?? "");

  return reason === null || (reason[1] ?? "").trim() === "";
}
