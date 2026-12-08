export interface GradingRuleItem {
    minScore: number;
    maxScore: number;
    grade: string;
    remark: string;
}

export interface SubjectScore {
    subjectId: string;
    subjectName: string;
    ca: number | null;
    exam: number | null;
    total: number | null;
    grade: string;
    remark: string;
    classAvg: number | null;
    // Nigerian 3rd Term Cumulative breakdown
    firstTermTotal?: number | null;
    secondTermTotal?: number | null;
    cumulativeTotal?: number | null;
    cumulativeAverage?: number | null;
    cumulativeGrade?: string;
    cumulativeRemark?: string;
    cumulativeClassAvg?: number | null;
    termsCounted?: number;
}

export interface ManagementCommentItem {
    name: string;
    content: string | null;
    signatureUrl: string | null;
    commenterName: string | null;
}

export interface ReportSheetProps {
    student: {
        id?: string;
        firstName: string;
        lastName: string;
        middleName?: string | null;
        admissionNumber: string;
        gender: string;
        dateOfBirth?: any;
        passportPhoto?: string | null;
        className?: string | null;
        classArmName?: string | null;
    };
    subjectScores: SubjectScore[];
    attendance: {
        daysOpened: number;
        daysPresent: number | null;
        daysAbsent: number | null;
    };
    psychomotor: Record<string, number | null>;
    affective: Record<string, number | null>;
    clubs: string[];
    prefectRoles: string[];
    classPosition: string | null;
    teacherComment: string | null;
    managementComments?: ManagementCommentItem[];
    summary: {
        totalObtainable: number;
        totalObtained: number;
        percentage: number;
        grade: string;
        classPosition: number | null;
        classSize: number;
        isThirdTerm: boolean;
        isPromoted: boolean;
        firstTermAverage?: number | null;
        secondTermAverage?: number | null;
        thirdTermAverage?: number | null;
        annualAverage?: number | null;
        annualGrade?: string | null;
    };
    school: {
        name: string;
        logoUrl: string | null;
        address: string;
        telephone: string;
        email: string;
        slogan: string;
        nextTermDate: string;
        themePrimary: string;
        themeSecondary: string;
    };
    term: {
        id?: string;
        name: string;
        startDate?: any;
        endDate?: any;
        isThirdTerm: boolean;
    };
    session: {
        id?: string;
        name: string;
    };
    gradingRules: GradingRuleItem[];
}

export const PSYCHOMOTOR_LABELS = [
    { key: "psyNeatness", label: "Neatness" },
    { key: "psyHandwriting", label: "Handwriting" },
    { key: "psySports", label: "Sports & Games" },
    { key: "psyCreativity", label: "Creativity" },
    { key: "psyPoliteness", label: "Politeness" },
    { key: "psyPunctuality", label: "Punctuality" },
    { key: "psyVerbalFluency", label: "Speech Fluency" },
];

export const AFFECTIVE_LABELS = [
    { key: "affAttentiveness", label: "Attentiveness" },
    { key: "affHonesty", label: "Honesty" },
    { key: "affCooperation", label: "Cooperation" },
    { key: "affPerseverance", label: "Perseverance" },
];

export const RATING_INDICES = [
    { n: 5, text: "Excellent" },
    { n: 4, text: "High Level" },
    { n: 3, text: "Acceptable" },
    { n: 2, text: "Minimal" },
    { n: 1, text: "Needs Focus" },
];

export function fmtReportDate(date: any): string {
    if (!date) return "—";
    try {
        return new Date(date).toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });
    } catch {
        return "—";
    }
}

export function ordinal(n: number): string {
    const v = n % 100;
    const suffix = v >= 11 && v <= 13 ? "th" : [, "st", "nd", "rd"][n % 10] ?? "th";
    return `${n}${suffix}`;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || "");
    return result
        ? {
              r: parseInt(result[1]!, 16),
              g: parseInt(result[2]!, 16),
              b: parseInt(result[3]!, 16),
          }
        : { r: 30, g: 58, b: 95 };
}

export function withAlpha(hex: string, alpha: number): string {
    const { r, g, b } = hexToRgb(hex);
    return `rgba(${r},${g},${b},${alpha})`;
}

/**
 * Ensures bright secondary brand colors (such as gold #c8a84b) remain legible as text on light paper.
 */
export function getReadableAccentTextColor(hex: string): string {
    const { r, g, b } = hexToRgb(hex);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    if (luminance <= 0.52) return hex;
    const dr = Math.max(0, Math.round(r * 0.55));
    const dg = Math.max(0, Math.round(g * 0.52));
    const db = Math.max(0, Math.round(b * 0.45));
    return `rgb(${dr},${dg},${db})`;
}

export function getGradeBadgePalette(grade?: string | null): {
    bg: string;
    fg: string;
    border: string;
} {
    const g = String(grade || "").trim().toUpperCase();
    if (g.startsWith("A")) {
        return { bg: "#ecfdf5", fg: "#065f46", border: "#a7f3d0" };
    }
    if (g.startsWith("B")) {
        return { bg: "#eff6ff", fg: "#1e40af", border: "#bfdbfe" };
    }
    if (g.startsWith("C")) {
        return { bg: "#f5f3ff", fg: "#5b21b6", border: "#ddd6fe" };
    }
    if (g.startsWith("D") || g.startsWith("E")) {
        return { bg: "#fffbeb", fg: "#92400e", border: "#fde68a" };
    }
    if (g.startsWith("F")) {
        return { bg: "#fef2f2", fg: "#991b1b", border: "#fecaca" };
    }
    return { bg: "#f8fafc", fg: "#475569", border: "#cbd5e1" };
}

const KNOWN_SUBJECT_CODES: Record<string, string> = {
    mathematics: "MTH",
    "further mathematics": "F.MT",
    "english language": "ENG",
    "literature in english": "LIT",
    "basic science": "BSC",
    "basic technology": "BTH",
    "agricultural science": "AGR",
    "christian religious studies": "CRS",
    "islamic religious studies": "IRS",
    "social studies": "SOC",
    "civic education": "CIV",
    "security education": "SEC",
    "cultural & creative arts": "CCA",
    "cultural and creative arts": "CCA",
    "business studies": "BUS",
    "home economics": "HEC",
    "computer studies": "ICT",
    "data processing": "DATA",
    "physical & health education": "PHE",
    "physical and health education": "PHE",
    "french language": "FRN",
    "yoruba language": "YOR",
    "igbo language": "IGB",
    "hausa language": "HAU",
    economics: "ECON",
    physics: "PHY",
    chemistry: "CHM",
    biology: "BIO",
    geography: "GEO",
    government: "GOV",
    commerce: "COM",
    accounting: "ACC",
    "financial accounting": "FAC",
    history: "HST",
    music: "MUS",
};

export function abbreviateSubject(name: string): string {
    const clean = String(name || "").trim();
    if (!clean) return "SUB";
    const lower = clean.toLowerCase();
    for (const [key, code] of Object.entries(KNOWN_SUBJECT_CODES)) {
        if (lower === key || lower.startsWith(key)) {
            return code;
        }
    }
    const words = clean.replace(/[&/(),.-]+/g, " ").split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
        return words
            .slice(0, 4)
            .map((w) => w[0]!.toUpperCase())
            .join("");
    }
    return clean.slice(0, 4).toUpperCase();
}

