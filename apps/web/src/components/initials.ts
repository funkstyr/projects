// A phone's header has room for two letters, not a whole name: the first two words' initials.
export function initials(name: string): string {
  const letters = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase());

  return letters.join("") || "?";
}
