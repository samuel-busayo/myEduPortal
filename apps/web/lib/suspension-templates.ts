export type SuspensionCategory =
    | "Billing"
    | "Trial"
    | "Compliance"
    | "Security"
    | "Administrative";

export interface SuspensionReasonTemplate {
    id: string;
    label: string;
    category: SuspensionCategory;
    summary: string;
    reasonText: string;
}

export const SUSPENSION_REASON_TEMPLATES: readonly SuspensionReasonTemplate[] = [
    {
        id: "overdue-subscription",
        label: "Overdue Subscription",
        category: "Billing",
        summary: "Unpaid term renewal invoice past grace period",
        reasonText:
            "Your institution's active subscription term has expired and renewal payment remains overdue. Portal access will be restored promptly once billing settlement is confirmed with our finance team.",
    },
    {
        id: "trial-expired",
        label: "Trial Period Ended",
        category: "Trial",
        summary: "Complimentary onboarding trial concluded",
        reasonText:
            "Your complimentary onboarding trial period has concluded. Please select an institutional plan and complete activation with our team to restore access for administrators, staff, and students.",
    },
    {
        id: "verification-hold",
        label: "Verification Hold",
        category: "Compliance",
        summary: "Missing school authorization or ownership check",
        reasonText:
            "Portal temporarily placed on hold pending verification of school authorization documents and designated Principal/Director contact records. Please respond to our compliance notice to reactivate.",
    },
    {
        id: "policy-security",
        label: "Usage / Security Violation",
        category: "Security",
        summary: "Abnormal automated load or acceptable-use breach",
        reasonText:
            "Access has been temporarily paused due to abnormal traffic or a platform acceptable-use policy issue affecting system stability. Contact technical support to review incident details and restore service.",
    },
    {
        id: "requested-hold",
        label: "Requested Hold / Maintenance",
        category: "Administrative",
        summary: "Paused at school management's request",
        reasonText:
            "Portal temporarily placed on hold at the request of school management during term transition or internal administrative audit. Contact support whenever your team is ready to resume operations.",
    },
] as const;

export function getSuspensionTemplateById(id: string): SuspensionReasonTemplate | undefined {
    return SUSPENSION_REASON_TEMPLATES.find((template) => template.id === id);
}

