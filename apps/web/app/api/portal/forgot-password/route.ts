import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { requestPasswordResetByEmail } from "@/lib/password-reset";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function POST(req: Request) {
    try {
        const body = await req.json().catch(() => ({}));
        const rawInput = String(body?.email || body?.identifier || "").trim();

        if (!rawInput) {
            return portalJson(
                { error: "Please enter your registered account email address." },
                { status: 400 }
            );
        }

        if (!rawInput.includes("@")) {
            return portalJson(
                {
                    error: "Students reset their PIN/password through their School Administrator. Directors, Admins, Teachers, and Parents should enter their registered email address.",
                },
                { status: 400 }
            );
        }

        const result = await requestPasswordResetByEmail(rawInput);
        if (result.error) {
            return portalJson({ error: result.error }, { status: 400 });
        }

        return portalJson({
            success: true,
            message:
                "If an eligible account with that email exists, we've sent a 1-hour password reset link to your inbox.",
        });
    } catch (error) {
        console.error("[portal/forgot-password] Error:", error);
        return portalJson(
            { error: "Unable to send password reset email right now." },
            { status: 500 }
        );
    }
}

