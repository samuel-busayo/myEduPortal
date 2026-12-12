/**
 * Converts a 0-based rendered option position into a sequential uppercase letter
 * (`0 -> "A"`, `1 -> "B"`, ..., `25 -> "Z"`, `26 -> "AA"`), keeping displayed
 * option lettering ordered even when options are auto-shuffled.
 */
export function getOptionDisplayLetter(index: number): string {
  if (!Number.isFinite(index) || index < 0) return "";
  let n = Math.floor(index);
  let label = "";
  while (n >= 0) {
    label = String.fromCharCode(65 + (n % 26)) + label;
    n = Math.floor(n / 26) - 1;
  }
  return label;
}

