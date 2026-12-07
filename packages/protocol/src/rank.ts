/**
 * Fractional ranks for ordering cards inside a board column.
 * Ranks are base-36 strings compared lexicographically. `rankBetween(a, b)` returns a key
 * strictly between `a` and `b` (null = open end). Generated keys never end in "0",
 * which keeps a key strictly between any two existing keys always available.
 */
const DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz";
const BASE = DIGITS.length;
const digit = (s: string, i: number) => (i < s.length ? DIGITS.indexOf(s[i]!) : 0);

export function rankBetween(before: string | null, after: string | null): string {
  const a = before ?? "";
  if (after !== null && a >= after) throw new Error(`rankBetween: "${a}" must be < "${after}"`);
  let prefix = "";
  let i = 0;
  // Walk the common prefix.
  for (;;) {
    const da = digit(a, i);
    const db = after !== null && i < after.length ? DIGITS.indexOf(after[i]!) : BASE;
    if (da === db) {
      prefix += DIGITS[da];
      i++;
      continue;
    }
    if (db - da > 1) return prefix + DIGITS[Math.floor((da + db) / 2)];
    // Adjacent digits: keep a's digit, then find something above a's tail with no upper bound.
    prefix += DIGITS[da];
    i++;
    for (;;) {
      const t = digit(a, i);
      if (t < BASE - 1) return prefix + DIGITS[Math.ceil((t + BASE) / 2)];
      prefix += DIGITS[t];
      i++;
    }
  }
}

export const FIRST_RANK = "i";
