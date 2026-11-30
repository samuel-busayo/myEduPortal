"use server";

import {
    completePasswordResetWithToken,
    requestPasswordResetByEmail,
    validatePasswordResetToken,
} from "@/lib/password-reset";

/**
 * Sends a password reset link to the given email address.
 * Works for Director, Admin, Teacher, and Parent accounts.
 * Students are excluded by design.
 */
export async function requestPasswordReset(email: string) {
    return requestPasswordResetByEmail(email);
}

/**
 * Validates a password reset token and sets the new password.
 */
export async function resetPassword(token: string, newPassword: string) {
    const res = await completePasswordResetWithToken(token, newPassword);
    return res.error ? { error: res.error } : { success: true };
}

/**
 * Validates a reset token without consuming it — used for page load checks.
 */
export async function validateResetToken(token: string) {
    const res = await validatePasswordResetToken(token);
    return { valid: res.valid };
}
