/**
 * Utility: suggests the next class in the academic hierarchy.
 * Hierarchy: Nursery/KG/Prep -> Basic/Primary -> JSS/Junior/Year -> SS/Senior
 * This is a pure client-safe utility (not a server action).
 */

const TIERS = [
    { level: 0, re: /\b(NURSERY|CRECHE|TODDLER|KG|KINDERGARTEN|PREP|PREPARATORY|RECEPTION)\b/ },
    { level: 1, re: /\b(BASIC|PRIMARY|PRI|GRADE)\b/ },
    { level: 2, re: /\b(JSS|J\.S\.S|JNR|JUNIOR|YEAR|YR)\b/ },
    { level: 3, re: /\b(SSS|SS|SNR|SENIOR)\b/ },
];

export function suggestNextClassId(
    currentClassName: string,
    allClasses: Array<{ id: string; name: string }>
): string | null {
    const up = currentClassName.toUpperCase().trim();
    let curLevel = -1;
    for (const t of TIERS) {
        if (t.re.test(up)) { curLevel = t.level; break; }
    }
    const numMatch = up.match(/\d+/);
    const curNum = numMatch ? parseInt(numMatch[0]) : 0;
    if (curLevel === -1 || curNum === 0) return null;

    // Same tier, next number
    const sameNext = allClasses.find((c) => {
        const cn = c.name.toUpperCase().trim();
        if (!TIERS[curLevel].re.test(cn)) return false;
        const nm = cn.match(/\d+/);
        return nm && parseInt(nm[0]) === curNum + 1;
    });
    if (sameNext) return sameNext.id;

    // Try next tier starting from 1
    if (curLevel < 3) {
        const nextTier = allClasses.find((c) => {
            const cn = c.name.toUpperCase().trim();
            if (!TIERS[curLevel + 1].re.test(cn)) return false;
            const nm = cn.match(/\d+/);
            return nm && parseInt(nm[0]) === 1;
        });
        if (nextTier) return nextTier.id;
    }
    return null;
}
