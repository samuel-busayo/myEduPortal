import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import {
    completePasswordResetWithToken,
    validatePasswordResetToken,
} from "@/lib/password-reset";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET(req: Request) {
    const { searchParams } = new URL(req.url);
    const token = searchParams.get("token") || "";
    const result = await validatePasswordResetToken(token);
    if (!result.valid) {
        return portalJson(
            { valid: false, error: "Invalid or expired reset token." },
            { status: 400 }
        );
    }
    return portalJson({ valid: true, email: result.email });
}

export async function POST(req: Request) {
    try {
        const body = await req.json().catch(() => ({}));
        const token = String(body?.token || "").trim();
        const newPassword = String(body?.newPassword || body?.password || "");

        const result = await completePasswordResetWithToken(token, newPassword);
        if (result.error) {
            return portalJson({ error: result.error }, { status: 400 });
        }

        return portalJson({
            success: true,
            email: result.email || null,
            message: "Password updated successfully. You can now sign in with your new password.",
        });
    } catch (error) {
        console.error("[portal/reset-password] Error:", error);
        return portalJson(
            { error: "Unable to complete password reset right now." },
            { status: 500 }
        );
    }
}

