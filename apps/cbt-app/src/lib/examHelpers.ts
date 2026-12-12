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

function parseExamTimestamp(raw: unknown): number | null {
  if (!raw) return null;
  const ms = raw instanceof Date ? raw.getTime() : new Date(String(raw)).getTime();
  return Number.isNaN(ms) ? null : ms;
}

/**
 * Returns true when an assessment's scheduled closing time has already elapsed.
 */
export function isExamWindowClosed(exam: any, now: number = Date.now()): boolean {
  const end = parseExamTimestamp(exam?.endAt ?? exam?.endTime ?? null);
  if (end === null) return false;
  return end < now;
}

/**
 * Returns true when an assessment has a scheduled start time still in the future.
 */
export function isExamNotStarted(exam: any, now: number = Date.now()): boolean {
  if (isExamWindowClosed(exam, now)) return false;
  const start = parseExamTimestamp(exam?.startAt ?? exam?.startTime ?? null);
  if (start === null) return false;
  return start > now;
}

export function formatExamStartCountdown(exam: any, now: number = Date.now()): string | null {
  const start = parseExamTimestamp(exam?.startAt ?? exam?.startTime ?? null);
  if (start === null || start <= now) return null;
  const diff = start - now;
  const mins = Math.ceil(diff / 60_000);
  if (mins < 60) return `Opens in ${mins}m`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hours < 24) {
    return remMins > 0 ? `Opens in ${hours}h ${remMins}m` : `Opens in ${hours}h`;
  }
  const days = Math.floor(hours / 24);
  return `Opens in ${days}d`;
}

export function formatExamScheduleDate(raw: unknown): string {
  const ms = parseExamTimestamp(raw);
  if (ms === null) return "Scheduled Time";
  return new Date(ms).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}


