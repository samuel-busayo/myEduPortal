import type { NonTeachingBlock, NonTeachingBlockType } from "./constants";

export interface AcademicCalendarInput {
    termStartDate: Date | string;
    termEndDate?: Date | string | null;
    resumptionDate?: Date | string | null;
    officialWeekOneStartDate?: Date | string | null;
    weekOneVerified?: boolean;
    plannedTeachingWeeks?: number | null;
    nonTeachingBlocks?: NonTeachingBlock[] | null;
}

export interface ComputedTeachingWeek {
    weekNumber: number;
    effectiveStartDate: string; // YYYY-MM-DD
    effectiveEndDate: string;   // YYYY-MM-DD
    provisional: boolean;
    isCurrentWeek: boolean;
    isPastWeek: boolean;
    isUpcomingWeek: boolean;
    overlapsNonTeachingBlocks: NonTeachingBlock[];
    overdueAlertsSuppressed: boolean;
}

export interface ComputedTermSchedule {
    weekOneVerified: boolean;
    provisional: boolean;
    overdueAlertsSuppressed: boolean;
    resumptionDate: string;
    effectiveAnchorDate: string;
    plannedTeachingWeeks: number;
    activeExpectedWeeksToDate: number;
    currentVerifiedWeekNumber: number | null;
    weeks: ComputedTeachingWeek[];
    nonTeachingBlocks: NonTeachingBlock[];
}

const VALID_BLOCK_TYPES = new Set<NonTeachingBlockType>([
    "HOLIDAY",
    "MIDTERM_BREAK",
    "ORIENTATION",
    "EXAM",
    "REVISION",
    "CLOSURE",
]);

function parseDayStartUtc(input?: Date | string | null): Date | null {
    if (!input) return null;
    const raw =
        input instanceof Date ? input : new Date(String(input).trim());
    if (Number.isNaN(raw.getTime())) return null;
    return new Date(
        Date.UTC(raw.getUTCFullYear(), raw.getUTCMonth(), raw.getUTCDate())
    );
}

export function formatIsoDateUtc(date: Date): string {
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, "0");
    const d = String(date.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

function addDaysUtc(date: Date, days: number): Date {
    return new Date(date.getTime() + days * 86_400_000);
}

function countWeekdaysInRange(
    start: Date,
    end: Date,
    blockedDays: Set<string>
): number {
    let teachingDays = 0;
    let cursor = start;
    while (cursor.getTime() <= end.getTime()) {
        const dow = cursor.getUTCDay();
        const iso = formatIsoDateUtc(cursor);
        if (dow >= 1 && dow <= 5 && !blockedDays.has(iso)) {
            teachingDays += 1;
        }
        cursor = addDaysUtc(cursor, 1);
    }
    return teachingDays;
}

export function sanitizeNonTeachingBlocks(raw: unknown): NonTeachingBlock[] {
    if (!Array.isArray(raw)) return [];
    const out: NonTeachingBlock[] = [];
    for (const item of raw) {
        if (!item || typeof item !== "object") continue;
        const rec = item as Record<string, unknown>;
        const start = parseDayStartUtc(
            typeof rec.startDate === "string" || rec.startDate instanceof Date
                ? rec.startDate
                : null
        );
        const end = parseDayStartUtc(
            typeof rec.endDate === "string" || rec.endDate instanceof Date
                ? rec.endDate
                : null
        );
        if (!start) continue;
        const resolvedEnd = end && end.getTime() >= start.getTime() ? end : start;
        const rawType = String(rec.type || "HOLIDAY")
            .trim()
            .toUpperCase() as NonTeachingBlockType;
        out.push({
            id: typeof rec.id === "string" ? rec.id : undefined,
            startDate: formatIsoDateUtc(start),
            endDate: formatIsoDateUtc(resolvedEnd),
            label:
                String(rec.label || "").trim().slice(0, 120) ||
                "Non-Teaching Period",
            type: VALID_BLOCK_TYPES.has(rawType) ? rawType : "HOLIDAY",
        });
    }
    return out.sort((a, b) => a.startDate.localeCompare(b.startDate));
}

/**
 * Computes effective teaching dates per week (preserving Week 1..N numbering) while skipping
 * full non-teaching break weeks and suppressing overdue alerts until Official Week 1 is verified.
 */
export function computeTermTeachingSchedule(
    input: AcademicCalendarInput,
    nowInput: Date | string = new Date()
): ComputedTermSchedule {
    const termStart =
        parseDayStartUtc(input.termStartDate) ||
        parseDayStartUtc(new Date())!;
    const resumption = parseDayStartUtc(input.resumptionDate) || termStart;
    const officialStart = parseDayStartUtc(input.officialWeekOneStartDate);
    const verified = Boolean(input.weekOneVerified && officialStart);
    const plannedWeeks = Math.max(
        1,
        Math.min(20, Math.round(Number(input.plannedTeachingWeeks || 12)))
    );

    const nowDay = parseDayStartUtc(nowInput) || parseDayStartUtc(new Date())!;
    const blocks = sanitizeNonTeachingBlocks(input.nonTeachingBlocks);

    // Map full-day blocked calendar dates caused by breaks/closures/exams
    const blockedDaySet = new Set<string>();
    for (const blk of blocks) {
        const bs = parseDayStartUtc(blk.startDate);
        const be = parseDayStartUtc(blk.endDate);
        if (!bs || !be) continue;
        let cur = bs;
        let guard = 0;
        while (cur.getTime() <= be.getTime() && guard < 180) {
            blockedDaySet.add(formatIsoDateUtc(cur));
            cur = addDaysUtc(cur, 1);
            guard += 1;
        }
    }

    const anchor = (verified && officialStart) || officialStart || resumption;
    const weeks: ComputedTeachingWeek[] = [];

    let weekCursor = anchor;
    let allocated = 0;
    let safetyLoops = 0;

    while (allocated < plannedWeeks && safetyLoops < 52) {
        safetyLoops += 1;
        const wkStart = weekCursor;
        const wkEnd = addDaysUtc(wkStart, 4); // Monday-Friday or 5-day teaching window
        const overlaps = blocks.filter((blk) => {
            const bs = parseDayStartUtc(blk.startDate)!;
            const be = parseDayStartUtc(blk.endDate)!;
            return (
                bs.getTime() <= wkEnd.getTime() &&
                be.getTime() >= wkStart.getTime()
            );
        });

        // If an entire week contains 0 unblocked teaching weekdays (e.g., Mid-Term Break or full closure),
        // shift teaching commencement forward while keeping syllabus Week 1..N contiguous.
        const availableWeekdays = countWeekdaysInRange(
            wkStart,
            wkEnd,
            blockedDaySet
        );
        if (availableWeekdays === 0 && safetyLoops < 48) {
            weekCursor = addDaysUtc(weekCursor, 7);
            continue;
        }

        allocated += 1;
        const wkNum = allocated;
        const isCurrentWeek =
            nowDay.getTime() >= wkStart.getTime() &&
            nowDay.getTime() <= addDaysUtc(wkStart, 6).getTime();
        const isPastWeek = nowDay.getTime() > addDaysUtc(wkStart, 6).getTime();
        const isUpcomingWeek = nowDay.getTime() < wkStart.getTime();

        weeks.push({
            weekNumber: wkNum,
            effectiveStartDate: formatIsoDateUtc(wkStart),
            effectiveEndDate: formatIsoDateUtc(wkEnd),
            provisional: !verified,
            isCurrentWeek,
            isPastWeek,
            isUpcomingWeek,
            overlapsNonTeachingBlocks: overlaps,
            overdueAlertsSuppressed: !verified || !isPastWeek,
        });

        weekCursor = addDaysUtc(weekCursor, 7);
    }

    const currentWeekRow = weeks.find((w) => w.isCurrentWeek) || null;
    const activeExpectedWeeksToDate = verified
        ? weeks.filter((w) => w.isPastWeek || w.isCurrentWeek).length
        : 0;

    return {
        weekOneVerified: verified,
        provisional: !verified,
        overdueAlertsSuppressed: !verified,
        resumptionDate: formatIsoDateUtc(resumption),
        effectiveAnchorDate: formatIsoDateUtc(anchor),
        plannedTeachingWeeks: plannedWeeks,
        activeExpectedWeeksToDate,
        currentVerifiedWeekNumber: verified
            ? currentWeekRow?.weekNumber ??
              (weeks.every((w) => w.isPastWeek) ? plannedWeeks : null)
            : null,
        weeks,
        nonTeachingBlocks: blocks,
    };
}

/**
 * Overdue preparation/delivery warnings must stay suppressed until Official Week 1 is confirmed
 * AND the target week's effective teaching window has started.
 */
export function isWeekOverdueAlertSuppressed(
    schedule: ComputedTermSchedule,
    weekNumber: number
): boolean {
    if (!schedule.weekOneVerified) return true;
    const row = schedule.weeks.find((w) => w.weekNumber === weekNumber);
    if (!row) return true;
    return !row.isPastWeek && !row.isCurrentWeek;
}

