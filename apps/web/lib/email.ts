import { Resend } from "resend";

// Lazy-loaded so the Resend client is never instantiated at build time
function getResend() {
  if (!process.env.RESEND_API_KEY) {
    console.warn("[Email] RESEND_API_KEY is not set — emails will be skipped.");
    return null;
  }
  return new Resend(process.env.RESEND_API_KEY);
}
const FROM = "SchMgtPortal <noreply@schmgtportal.com>";
const ROOT_DOMAIN = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "schmgtportal.com";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatPlainTextAsHtml(value: string): string {
  return escapeHtml(value).replace(/\r?\n/g, "<br/>");
}

export async function sendBreachNotificationEmail({
  recipientName,
  recipientEmail,
  schoolNames,
  severity,
  title,
  summary,
  affectedDataTypes,
  recommendedActions,
  discoveredAtIso,
  ndpcDeadlineIso,
}: {
  recipientName: string;
  recipientEmail: string;
  schoolNames: string[];
  severity: "CRITICAL" | "HIGH" | "MODERATE";
  title: string;
  summary: string;
  affectedDataTypes: string[];
  recommendedActions: string;
  discoveredAtIso: string;
  ndpcDeadlineIso: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const resend = getResend();
    if (!resend) {
      return { ok: false, error: "RESEND_API_KEY is not configured" };
    }
    const safeRecipient = escapeHtml(recipientName || "School Controller");
    const safeTitle = escapeHtml(title);
    const safeSchools = escapeHtml(schoolNames.join(", ") || "Your SchMgtPortal Workspace");
    const safeSummaryHtml = formatPlainTextAsHtml(summary);
    const safeActionsHtml = formatPlainTextAsHtml(recommendedActions);
    const safeCategories = affectedDataTypes.map((c) => `<li style="margin:3px 0;">${escapeHtml(c)}</li>`).join("");
    const severityColor =
      severity === "CRITICAL" ? "#b91c1c" : severity === "HIGH" ? "#c2410c" : "#1d4ed8";

    const result = await resend.emails.send({
      from: FROM,
      to: [recipientEmail],
      subject: `[NDPA 72h Security Notice · ${severity}] ${title}`,
      html: `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>NDPA 72-Hour Security Notice</title></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;padding:32px 12px;">
    <tr><td align="center">
      <table width="620" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #fecdd3;box-shadow:0 6px 24px rgba(15,23,42,0.06);">
        <tr><td style="background:${severityColor};padding:28px 36px;">
          <p style="color:#fee2e2;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.14em;margin:0 0 6px;">NDPA 72-Hour Controller Notification</p>
          <h1 style="color:#ffffff;margin:0;font-size:21px;font-weight:800;line-height:1.3;">${safeTitle}</h1>
        </td></tr>
        <tr><td style="padding:32px 36px;color:#334155;font-size:14px;line-height:1.65;">
          <p style="margin:0 0 16px;">Dear <strong>${safeRecipient}</strong>,</p>
          <p style="margin:0 0 18px;">This urgent notice is issued by <strong>GenAlpha EdTech Solution LTD</strong> (Data Processor) pursuant to our Data Processing Agreement and the Nigeria Data Protection Act (NDPA) 2023 regarding: <strong>${safeSchools}</strong>.</p>

          <table width="100%" cellpadding="0" cellspacing="0" style="background:#fff1f2;border:1px solid #fecdd3;border-radius:12px;margin:0 0 22px;">
            <tr><td style="padding:16px 20px;font-size:13px;color:#881337;">
              <div style="margin-bottom:6px;"><strong>Severity Classification:</strong> ${escapeHtml(severity)}</div>
              <div style="margin-bottom:6px;"><strong>Incident Discovered (UTC):</strong> ${escapeHtml(discoveredAtIso)}</div>
              <div><strong>NDPA 72-Hour NDPC Clock Deadline (UTC):</strong> ${escapeHtml(ndpcDeadlineIso)}</div>
            </td></tr>
          </table>

          <h3 style="color:#0f172a;font-size:14px;margin:0 0 8px;">Incident Summary &amp; Scope</h3>
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px 18px;margin:0 0 20px;">${safeSummaryHtml}</div>

          <h3 style="color:#0f172a;font-size:14px;margin:0 0 8px;">Potentially Affected Data Categories</h3>
          <ul style="margin:0 0 20px;padding-left:20px;color:#475569;">${safeCategories}</ul>

          <h3 style="color:#0f172a;font-size:14px;margin:0 0 8px;">Recommended Action for Your School (Data Controller)</h3>
          <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:14px 18px;margin:0 0 22px;color:#1e3a8a;">${safeActionsHtml}</div>

          <p style="color:#64748b;font-size:12px;margin:0;">As Data Controller under the NDPA, your institution should assess notification obligations to the Nigeria Data Protection Commission (NDPC) within 72 hours of discovery and notify affected data subjects where high risk applies. Direct security contact: <strong>genalphaedtechltd@gmail.com</strong>.</p>
        </td></tr>
        <tr><td style="background:#f8fafc;padding:20px 36px;border-top:1px solid #e2e8f0;text-align:center;">
          <p style="color:#94a3b8;font-size:11px;margin:0;">© ${new Date().getFullYear()} SchMgtPortal · GenAlpha EdTech Solution LTD</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
    });

    if (result?.error) {
      return { ok: false, error: result.error.message || "Email provider error" };
    }
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown email error";
    console.error("[Email] sendBreachNotificationEmail failed:", err);
    return { ok: false, error: message };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Welcome email for a newly registered School Admin (self-service signup)
// ─────────────────────────────────────────────────────────────────────────────
export async function sendSchoolWelcomeEmail({
  adminName,
  adminEmail,
  schoolName,
  subdomain,
  loginUrl,
}: {
  adminName: string;
  adminEmail: string;
  schoolName: string;
  subdomain: string;
  loginUrl: string;
}) {
  try {
    await getResend()?.emails.send({
      from: FROM,
      to: [adminEmail],
      subject: `🎉 Your ${schoolName} Portal is Ready!`,
      html: buildSchoolWelcomeHtml({ adminName, schoolName, subdomain, loginUrl }),
    });
  } catch (err) {
    console.error("[Email] sendSchoolWelcomeEmail failed:", err);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Welcome email for a newly registered School Director (multi-campus signup)
// ─────────────────────────────────────────────────────────────────────────────
export async function sendDirectorWelcomeEmail({
  directorName,
  directorEmail,
  institutionName,
  subdomain,
  loginUrl,
}: {
  directorName: string;
  directorEmail: string;
  institutionName: string;
  subdomain: string;
  loginUrl: string;
}) {
  try {
    await getResend()?.emails.send({
      from: FROM,
      to: [directorEmail],
      subject: `🏛️ Welcome Director — ${institutionName} Multi-Campus Portal is Ready!`,
      html: buildDirectorWelcomeHtml({ directorName, institutionName, subdomain, loginUrl }),
    });
  } catch (err) {
    console.error("[Email] sendDirectorWelcomeEmail failed:", err);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Welcome email for a new Teacher added by admin
// ─────────────────────────────────────────────────────────────────────────────
export async function sendTeacherWelcomeEmail({
  teacherName,
  teacherEmail,
  schoolName,
  subdomain,
  tempPassword,
  setupLink,
}: {
  teacherName: string;
  teacherEmail: string;
  schoolName: string;
  subdomain: string;
  tempPassword?: string;
  setupLink?: string;
}) {
  const loginUrl = `https://${subdomain}.${ROOT_DOMAIN}/login`;
  try {
    await getResend()?.emails.send({
      from: FROM,
      to: [teacherEmail],
      subject: `Welcome to ${schoolName} — Activate Your Account`,
      html: buildTeacherWelcomeHtml({ teacherName, schoolName, loginUrl, tempPassword, setupLink }),
    });
  } catch (err) {
    console.error("[Email] sendTeacherWelcomeEmail failed:", err);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Password reset email (applies to Admins & Teachers)
// ─────────────────────────────────────────────────────────────────────────────
export async function sendPasswordResetEmail({
  recipientEmail,
  recipientName,
  resetLink,
}: {
  recipientEmail: string;
  recipientName: string;
  resetLink: string;
}) {
  try {
    await getResend()?.emails.send({
      from: FROM,
      to: [recipientEmail],
      subject: "Reset Your SchMgtPortal Password",
      html: buildPasswordResetHtml({ recipientName, resetLink }),
    });
  } catch (err) {
    console.error("[Email] sendPasswordResetEmail failed:", err);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// School Suspension Notification
// ─────────────────────────────────────────────────────────────────────────────
export async function sendSchoolSuspensionEmail({
  adminName,
  adminEmail,
  schoolName,
  campusName,
  reason,
}: {
  adminName: string;
  adminEmail: string;
  schoolName: string;
  campusName?: string | null;
  reason: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const resend = getResend();
    if (!resend) {
      return { ok: false, error: "RESEND_API_KEY is not configured" };
    }
    const displaySchool = campusName ? `${schoolName} (${campusName})` : schoolName;
    const result = await resend.emails.send({
      from: FROM,
      to: [adminEmail],
      subject: `Action Required: ${displaySchool} Portal Suspended`,
      html: buildSchoolSuspensionHtml({ adminName, schoolName, campusName, reason }),
    });
    if (result?.error) {
      console.error("[Email] sendSchoolSuspensionEmail error:", result.error);
      return { ok: false, error: result.error.message || "Email provider error" };
    }
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown email error";
    console.error("[Email] sendSchoolSuspensionEmail failed:", err);
    return { ok: false, error: message };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// School Un-Suspension (Reactivation) Notice
// ─────────────────────────────────────────────────────────────────────────────
export async function sendSchoolUnsuspendEmail({
  adminName,
  adminEmail,
  schoolName,
  campusName,
  loginUrl,
}: {
  adminName: string;
  adminEmail: string;
  schoolName: string;
  campusName?: string | null;
  loginUrl: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const resend = getResend();
    if (!resend) {
      return { ok: false, error: "RESEND_API_KEY is not configured" };
    }
    const displaySchool = campusName ? `${schoolName} (${campusName})` : schoolName;
    const result = await resend.emails.send({
      from: FROM,
      to: [adminEmail],
      subject: `Good News: ${displaySchool} Portal Reactivated`,
      html: buildSchoolUnsuspendHtml({ adminName, schoolName, campusName, loginUrl }),
    });
    if (result?.error) {
      console.error("[Email] sendSchoolUnsuspendEmail error:", result.error);
      return { ok: false, error: result.error.message || "Email provider error" };
    }
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown email error";
    console.error("[Email] sendSchoolUnsuspendEmail failed:", err);
    return { ok: false, error: message };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Profile Update Notice
// ─────────────────────────────────────────────────────────────────────────────
export async function sendProfileUpdateEmail({
  userName,
  userEmail,
  emailChanged,
  passwordChanged,
}: {
  userName: string;
  userEmail: string;
  emailChanged: boolean;
  passwordChanged: boolean;
}) {
  try {
    let updateSubject = "Security Alert: Your Profile was Updated";
    if (emailChanged && passwordChanged) {
      updateSubject = "Security Alert: Your Email & Password were Updated";
    } else if (emailChanged) {
      updateSubject = "Security Alert: Your Email was Updated";
    } else if (passwordChanged) {
      updateSubject = "Security Alert: Your Password was Updated";
    }

    await getResend()?.emails.send({
      from: FROM,
      to: [userEmail],
      subject: updateSubject,
      html: buildProfileUpdateHtml({ userName, emailChanged, passwordChanged }),
    });
  } catch (err) {
    console.error("[Email] sendProfileUpdateEmail failed:", err);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// School Deletion Notice
// ─────────────────────────────────────────────────────────────────────────────
export async function sendSchoolDeletionEmail({
  adminName,
  adminEmail,
  schoolName,
}: {
  adminName: string;
  adminEmail: string;
  schoolName: string;
}) {
  try {
    await getResend()?.emails.send({
      from: FROM,
      to: [adminEmail],
      subject: `Notice: ${schoolName} Portal Deleted`,
      html: buildSchoolDeletionHtml({ adminName, schoolName }),
    });
  } catch (err) {
    console.error("[Email] sendSchoolDeletionEmail failed:", err);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Bulk Newsletter / Announcement
// ─────────────────────────────────────────────────────────────────────────────
export async function sendNewsletterEmail({
  recipientEmail,
  recipientName,
  subject,
  htmlContent,
}: {
  recipientEmail: string;
  recipientName: string;
  subject: string;
  htmlContent: string;
}) {
  try {
    await getResend()?.emails.send({
      from: FROM,
      to: [recipientEmail],
      subject: subject,
      html: buildNewsletterHtml({ recipientName, htmlContent }),
    });
  } catch (err) {
    console.error("[Email] sendNewsletterEmail failed:", err);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// HTML templates
// ─────────────────────────────────────────────────────────────────────────────

function buildSchoolWelcomeHtml({
  adminName,
  schoolName,
  subdomain,
  loginUrl,
}: {
  adminName: string;
  schoolName: string;
  subdomain: string;
  loginUrl: string;
}) {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Welcome to ${schoolName} Portal</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:40px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.06);">
        <!-- Header -->
        <tr><td style="background:linear-gradient(135deg,#6d28d9,#4f46e5);padding:40px 48px;text-align:center;">
          <h1 style="color:#ffffff;margin:0;font-size:24px;font-weight:800;letter-spacing:-0.5px;">SchMgtPortal</h1>
          <p style="color:#c4b5fd;margin:6px 0 0;font-size:13px;letter-spacing:0.1em;text-transform:uppercase;">School Management System</p>
        </td></tr>
        <!-- Body -->
        <tr><td style="padding:48px;">
          <h2 style="color:#1e293b;font-size:22px;font-weight:700;margin:0 0 8px;">🎉 Your portal is live!</h2>
          <p style="color:#475569;font-size:15px;line-height:1.7;margin:0 0 24px;">Hi <strong>${adminName}</strong>, congratulations! <strong>${schoolName}</strong>'s school management portal has been successfully provisioned and is ready to use.</p>
          
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:24px;margin:0 0 28px;">
            <p style="color:#64748b;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.1em;margin:0 0 12px;">Your Portal Details</p>
            <table width="100%" cellpadding="0" cellspacing="0">
              <tr><td style="padding:6px 0;color:#94a3b8;font-size:13px;width:120px;">School Name</td><td style="padding:6px 0;color:#1e293b;font-size:13px;font-weight:600;">${schoolName}</td></tr>
              <tr><td style="padding:6px 0;color:#94a3b8;font-size:13px;">Subdomain</td><td style="padding:6px 0;color:#6d28d9;font-size:13px;font-weight:600;">${subdomain}.${ROOT_DOMAIN}</td></tr>
            </table>
          </div>

          <div style="text-align:center;margin:0 0 28px;">
            <a href="${loginUrl}" style="display:inline-block;background:linear-gradient(135deg,#6d28d9,#4f46e5);color:#ffffff;text-decoration:none;padding:14px 36px;border-radius:10px;font-size:14px;font-weight:700;letter-spacing:0.05em;">Access Your Portal →</a>
          </div>

          <p style="color:#94a3b8;font-size:12px;line-height:1.6;margin:0;">If you did not create this account, please disregard this email. For support, contact us at support@schmgtportal.com</p>
        </td></tr>
        <!-- Footer -->
        <tr><td style="background:#f8fafc;padding:24px 48px;border-top:1px solid #e2e8f0;text-align:center;">
          <p style="color:#94a3b8;font-size:11px;margin:0;">© ${new Date().getFullYear()} SchMgtPortal · All rights reserved</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function buildDirectorWelcomeHtml({
  directorName,
  institutionName,
  subdomain,
  loginUrl,
}: {
  directorName: string;
  institutionName: string;
  subdomain: string;
  loginUrl: string;
}): string {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>Welcome to SchMgtPortal</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:40px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.06);">
        <!-- Header -->
        <tr><td style="background:linear-gradient(135deg,#0f172a,#1e3a8a);padding:40px 48px;text-align:center;">
          <h1 style="color:#ffffff;margin:0;font-size:24px;font-weight:800;letter-spacing:-0.5px;">SchMgtPortal Executive</h1>
          <p style="color:#93c5fd;margin:6px 0 0;font-size:13px;letter-spacing:0.1em;text-transform:uppercase;">Multi-Campus Institution Management</p>
        </td></tr>
        <!-- Body -->
        <tr><td style="padding:48px;">
          <h2 style="color:#0f172a;font-size:22px;font-weight:700;margin:0 0 8px;">🏛️ Welcome, School Director!</h2>
          <p style="color:#475569;font-size:15px;line-height:1.7;margin:0 0 24px;">Hi <strong>${directorName}</strong>, congratulations on setting up <strong>${institutionName}</strong>'s institutional multi-campus network on SchMgtPortal.</p>
          
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:24px;margin:0 0 28px;">
            <p style="color:#64748b;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.1em;margin:0 0 12px;">Executive Gateway Details</p>
            <table width="100%" cellpadding="0" cellspacing="0">
              <tr><td style="padding:6px 0;color:#94a3b8;font-size:13px;width:140px;">Institution Name</td><td style="padding:6px 0;color:#0f172a;font-size:13px;font-weight:600;">${institutionName}</td></tr>
              <tr><td style="padding:6px 0;color:#94a3b8;font-size:13px;">Executive Subdomain</td><td style="padding:6px 0;color:#2563eb;font-size:13px;font-weight:600;">${subdomain}.${ROOT_DOMAIN}</td></tr>
              <tr><td style="padding:6px 0;color:#94a3b8;font-size:13px;">Your Role</td><td style="padding:6px 0;color:#0f172a;font-size:13px;font-weight:600;">School Director (Cross-Campus Oversight)</td></tr>
            </table>
          </div>

          <div style="background:#eff6ff;border-left:4px solid #3b82f6;padding:16px;border-radius:8px;margin:0 0 28px;">
            <p style="color:#1e40af;font-size:13px;font-weight:600;margin:0 0 6px;">Next Recommended Step:</p>
            <p style="color:#1e3a8a;font-size:13px;line-height:1.6;margin:0;">Sign in to your Executive Portal to create your campuses (e.g. <strong>Primary School</strong> and <strong>Secondary School</strong>, or geographic branches) and invite each Campus Administrator.</p>
          </div>

          <div style="text-align:center;margin:0 0 28px;">
            <a href="${loginUrl}" style="display:inline-block;background:linear-gradient(135deg,#0f172a,#2563eb);color:#ffffff;text-decoration:none;padding:14px 36px;border-radius:10px;font-size:14px;font-weight:700;letter-spacing:0.05em;">Access Director Portal →</a>
          </div>

          <p style="color:#94a3b8;font-size:12px;line-height:1.6;margin:0;">If you did not initiate this registration, please disregard this email or contact support@schmgtportal.app.</p>
        </td></tr>
        <!-- Footer -->
        <tr><td style="background:#f8fafc;padding:24px 48px;border-top:1px solid #e2e8f0;text-align:center;">
          <p style="color:#94a3b8;font-size:11px;margin:0;">© ${new Date().getFullYear()} SchMgtPortal · All rights reserved</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function buildTeacherWelcomeHtml({
  teacherName,
  schoolName,
  loginUrl,
  tempPassword,
  setupLink,
}: {
  teacherName: string;
  schoolName: string;
  loginUrl: string;
  tempPassword?: string;
  setupLink?: string;
}) {
  const actionHref = setupLink || loginUrl;
  const actionLabel = setupLink ? "Set Password & Activate &rarr;" : "Sign In Now &rarr;";
  const credentialBlock = setupLink
    ? `<div style="background:#faf5ff;border:1px solid #e9d5ff;border-radius:12px;padding:24px;margin:0 0 28px;">
            <p style="color:#6d28d9;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.1em;margin:0 0 10px;">One-Time Account Activation</p>
            <p style="color:#475569;font-size:14px;line-height:1.6;margin:0;">For your account security, we no longer send passwords over email. Click the button below within <strong>72 hours</strong> to set your personal password, then sign in at <a href="${loginUrl}" style="color:#6d28d9;font-weight:600;">${loginUrl}</a>.</p>
          </div>`
    : `<div style="background:#faf5ff;border:1px solid #e9d5ff;border-radius:12px;padding:24px;margin:0 0 28px;">
            <p style="color:#6d28d9;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.1em;margin:0 0 16px;">Your Login Credentials</p>
            <table width="100%" cellpadding="0" cellspacing="0">
              <tr><td style="padding:8px 0;color:#94a3b8;font-size:13px;width:140px;">Temporary Password</td>
                  <td style="padding:8px 0;">
                    <code style="background:#ffffff;border:1px solid #e9d5ff;border-radius:6px;padding:4px 10px;font-size:14px;font-weight:700;color:#6d28d9;letter-spacing:0.05em;">${tempPassword || "Use password reset link"}</code>
                  </td>
              </tr>
            </table>
          </div>
          <div style="background:#fef3c7;border:1px solid #fcd34d;border-radius:10px;padding:16px 20px;margin:0 0 28px;">
            <p style="color:#92400e;font-size:13px;margin:0;font-weight:600;">You will be prompted to change this password after your first login.</p>
          </div>`;

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Welcome to ${schoolName}</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:40px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.06);">
        <tr><td style="background:linear-gradient(135deg,#6d28d9,#4f46e5);padding:40px 48px;text-align:center;">
          <h1 style="color:#ffffff;margin:0;font-size:24px;font-weight:800;letter-spacing:-0.5px;">${schoolName}</h1>
          <p style="color:#c4b5fd;margin:6px 0 0;font-size:13px;letter-spacing:0.1em;text-transform:uppercase;">Staff Onboarding</p>
        </td></tr>
        <tr><td style="padding:48px;">
          <h2 style="color:#1e293b;font-size:22px;font-weight:700;margin:0 0 8px;">Welcome aboard, ${teacherName}!</h2>
          <p style="color:#475569;font-size:15px;line-height:1.7;margin:0 0 24px;">Your account on <strong>${schoolName}'s</strong> school management portal has been created.</p>
          ${credentialBlock}
          <div style="text-align:center;margin:0 0 28px;">
            <a href="${actionHref}" style="display:inline-block;background:linear-gradient(135deg,#6d28d9,#4f46e5);color:#ffffff;text-decoration:none;padding:14px 36px;border-radius:10px;font-size:14px;font-weight:700;letter-spacing:0.05em;">${actionLabel}</a>
          </div>
          <p style="color:#94a3b8;font-size:12px;line-height:1.6;margin:0;">If you believe this email was sent in error, please contact your school administrator immediately.</p>
        </td></tr>
        <tr><td style="background:#f8fafc;padding:24px 48px;border-top:1px solid #e2e8f0;text-align:center;">
          <p style="color:#94a3b8;font-size:11px;margin:0;">&copy; ${new Date().getFullYear()} SchMgtPortal · Powered by SchMgtPortal Engine</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function buildPasswordResetHtml({
  recipientName,
  resetLink,
}: {
  recipientName: string;
  resetLink: string;
}) {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Reset Your Password</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:40px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.06);">
        <!-- Header -->
        <tr><td style="background:linear-gradient(135deg,#6d28d9,#4f46e5);padding:40px 48px;text-align:center;">
          <h1 style="color:#ffffff;margin:0;font-size:24px;font-weight:800;letter-spacing:-0.5px;">SchMgtPortal</h1>
          <p style="color:#c4b5fd;margin:6px 0 0;font-size:13px;letter-spacing:0.1em;text-transform:uppercase;">Password Reset Request</p>
        </td></tr>
        <!-- Body -->
        <tr><td style="padding:48px;">
          <h2 style="color:#1e293b;font-size:22px;font-weight:700;margin:0 0 8px;">Reset your password 🔐</h2>
          <p style="color:#475569;font-size:15px;line-height:1.7;margin:0 0 24px;">Hi <strong>${recipientName}</strong>, we received a request to reset the password for your SchMgtPortal account. Click the button below to choose a new password.</p>

          <div style="text-align:center;margin:0 0 28px;">
            <a href="${resetLink}" style="display:inline-block;background:linear-gradient(135deg,#6d28d9,#4f46e5);color:#ffffff;text-decoration:none;padding:14px 36px;border-radius:10px;font-size:14px;font-weight:700;letter-spacing:0.05em;">Reset My Password →</a>
          </div>

          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:16px 20px;margin:0 0 24px;">
            <p style="color:#64748b;font-size:13px;margin:0;">â±ï¸ This link is valid for <strong>1 hour</strong>. After that, you'll need to request a new one.</p>
          </div>

          <p style="color:#94a3b8;font-size:12px;line-height:1.6;margin:0;">If you didn't request a password reset, you can safely ignore this email. Your password will not be changed.</p>
        </td></tr>
        <!-- Footer -->
        <tr><td style="background:#f8fafc;padding:24px 48px;border-top:1px solid #e2e8f0;text-align:center;">
          <p style="color:#94a3b8;font-size:11px;margin:0;">© ${new Date().getFullYear()} SchMgtPortal · All rights reserved</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function buildSchoolSuspensionHtml({
  adminName,
  schoolName,
  campusName,
  reason,
}: {
  adminName: string;
  schoolName: string;
  campusName?: string | null;
  reason: string;
}) {
  const safeAdminName = escapeHtml(adminName);
  const safeSchoolName = escapeHtml(campusName ? `${schoolName} (${campusName})` : schoolName);
  const formattedReason = formatPlainTextAsHtml(reason);

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Portal Suspended</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:40px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.06);">
        <tr><td style="background:linear-gradient(135deg,#b91c1c,#991b1b);padding:36px 48px;text-align:center;">
          <h1 style="color:#ffffff;margin:0;font-size:24px;font-weight:800;letter-spacing:-0.5px;">Action Required</h1>
          <p style="color:#fca5a5;margin:6px 0 0;font-size:12px;letter-spacing:0.12em;text-transform:uppercase;font-weight:700;">Portal Suspension Notice</p>
        </td></tr>
        <tr><td style="padding:40px 48px;">
          <h2 style="color:#1e293b;font-size:22px;font-weight:700;margin:0 0 8px;">Your portal has been suspended ⚠️</h2>
          <p style="color:#475569;font-size:15px;line-height:1.7;margin:0 0 24px;">Hi <strong>${safeAdminName}</strong>, this is an official notice from SchMgtPortal Administration that access for <strong>${safeSchoolName}</strong> has been temporarily suspended.</p>

          <div style="background:#fef2f2;border:1px solid #fecaca;border-left:4px solid #dc2626;border-radius:12px;padding:20px 24px;margin:0 0 24px;">
            <p style="color:#991b1b;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.12em;margin:0 0 10px;">Reason for Suspension</p>
            <p style="color:#7f1d1d;font-size:14px;line-height:1.65;margin:0;">${formattedReason}</p>
          </div>

          <p style="color:#475569;font-size:14px;line-height:1.7;margin:0 0 24px;">While suspended, administrators, teachers, parents, and students will not be able to sign in. Please reach out to our support team promptly to resolve this issue and restore full portal access — all institutional data remains safely preserved.</p>

          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:16px 20px;">
            <p style="color:#334155;font-size:13px;font-weight:600;margin:0 0 4px;">Need assistance restoring your portal?</p>
            <p style="color:#64748b;font-size:13px;margin:0;">Contact Support: <a href="mailto:genalphaedtechltd@gmail.com" style="color:#1d4ed8;text-decoration:none;font-weight:600;">genalphaedtechltd@gmail.com</a></p>
          </div>
        </td></tr>
        <tr><td style="background:#f8fafc;padding:22px 48px;border-top:1px solid #e2e8f0;text-align:center;">
          <p style="color:#94a3b8;font-size:11px;margin:0;">© ${new Date().getFullYear()} SchMgtPortal · GenAlpha EdTech Solution LTD</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function buildSchoolUnsuspendHtml({
  adminName,
  schoolName,
  campusName,
  loginUrl,
}: {
  adminName: string;
  schoolName: string;
  campusName?: string | null;
  loginUrl: string;
}) {
  const safeAdminName = escapeHtml(adminName);
  const safeSchoolName = escapeHtml(campusName ? `${schoolName} (${campusName})` : schoolName);
  const safeLoginUrl = escapeHtml(loginUrl);

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Portal Reactivated</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:40px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.06);">
        <tr><td style="background:linear-gradient(135deg,#059669,#047857);padding:36px 48px;text-align:center;">
          <h1 style="color:#ffffff;margin:0;font-size:24px;font-weight:800;letter-spacing:-0.5px;">Portal Reactivated</h1>
          <p style="color:#a7f3d0;margin:6px 0 0;font-size:12px;letter-spacing:0.12em;text-transform:uppercase;font-weight:700;">Service Restored</p>
        </td></tr>
        <tr><td style="padding:40px 48px;">
          <h2 style="color:#0f172a;font-size:20px;font-weight:700;margin:0 0 12px;">Your access has been restored</h2>
          <p style="color:#475569;font-size:15px;line-height:1.7;margin:0 0 24px;">Hi <strong>${safeAdminName}</strong>, the suspension on SchMgtPortal for <strong>${safeSchoolName}</strong> has been officially lifted.</p>

          <p style="color:#475569;font-size:14px;line-height:1.7;margin:0 0 28px;">You, your educators, and your students can now sign in and resume normal operations. All records and portal data remained safely preserved during the pause.</p>

          <div style="text-align:center;margin:0 0 28px;">
            <a href="${safeLoginUrl}" style="display:inline-block;background:linear-gradient(135deg,#059669,#047857);color:#ffffff;text-decoration:none;padding:14px 36px;border-radius:10px;font-size:14px;font-weight:700;letter-spacing:0.05em;">Log In Now &rarr;</a>
          </div>

          <p style="color:#94a3b8;font-size:12px;line-height:1.6;margin:0;">If you have any questions, contact our support team at genalphaedtechltd@gmail.com</p>
        </td></tr>
        <tr><td style="background:#f8fafc;padding:22px 48px;border-top:1px solid #e2e8f0;text-align:center;">
          <p style="color:#94a3b8;font-size:11px;margin:0;">© ${new Date().getFullYear()} SchMgtPortal · GenAlpha EdTech Solution LTD</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function buildSchoolDeletionHtml({
  adminName,
  schoolName,
}: {
  adminName: string;
  schoolName: string;
}) {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Portal Deleted</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:40px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.06);">
        <tr><td style="background:#0f172a;padding:40px 48px;text-align:center;">
          <h1 style="color:#ffffff;margin:0;font-size:24px;font-weight:800;letter-spacing:-0.5px;">Service Terminated</h1>
        </td></tr>
        <tr><td style="padding:48px;">
          <h2 style="color:#1e293b;font-size:22px;font-weight:700;margin:0 0 8px;">Portal permanently deleted</h2>
          <p style="color:#475569;font-size:15px;line-height:1.7;margin:0 0 24px;">Hi <strong>${adminName}</strong>, this is an automated notice that the SchMgtPortal for <strong>${schoolName}</strong> has been permanently purged from our systems.</p>

          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:16px 20px;margin:0 0 24px;">
            <p style="color:#64748b;font-size:13px;margin:0;">All data including student records, exams, and staff profiles have been securely erased and cannot be recovered.</p>
          </div>

          <p style="color:#475569;font-size:14px;line-height:1.7;margin:0 0 24px;">If you believe this action was taken in error or if you wish to register a new school in the future, please reach out to our team.</p>
          <p style="color:#94a3b8;font-size:12px;line-height:1.6;margin:0;">Contact: genalphaedtechltd@gmail.com</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function buildNewsletterHtml({
  recipientName,
  htmlContent,
}: {
  recipientName: string;
  htmlContent: string;
}) {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>SchMgtPortal Update</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:40px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.06);">
        <tr><td style="background:linear-gradient(135deg,#6d28d9,#4f46e5);padding:30px 48px;text-align:left;">
          <h1 style="color:#ffffff;margin:0;font-size:20px;font-weight:800;letter-spacing:-0.5px;">SchMgtPortal Update</h1>
        </td></tr>
        <tr><td style="padding:40px 48px;">
          <p style="color:#1e293b;font-size:15px;line-height:1.7;margin:0 0 24px;font-weight:600;">Hi ${recipientName},</p>
          
          <div style="color:#475569;font-size:15px;line-height:1.7;margin:0 0 24px;">
            ${htmlContent.replace(/\n/g, '<br/>')}
          </div>

          <hr style="border:0;border-top:1px solid #e2e8f0;margin:32px 0;" />
          <p style="color:#94a3b8;font-size:12px;line-height:1.6;margin:0;">This email was sent to you because you are an administrator of a registered school on SchMgtPortal.</p>
        </td></tr>
        <tr><td style="background:#f8fafc;padding:24px 48px;border-top:1px solid #e2e8f0;text-align:center;">
          <p style="color:#94a3b8;font-size:11px;margin:0;">© ${new Date().getFullYear()} SchMgtPortal · All rights reserved</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function buildProfileUpdateHtml({
  userName,
  emailChanged,
  passwordChanged,
}: {
  userName: string;
  emailChanged: boolean;
  passwordChanged: boolean;
}) {
  const changes: string[] = [];
  if (emailChanged) changes.push("Email Address");
  if (passwordChanged) changes.push("Password");

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Profile Updated</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:40px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.06);">
        <tr><td style="background:linear-gradient(135deg,#3b82f6,#2563eb);padding:40px 48px;text-align:center;">
          <h1 style="color:#ffffff;margin:0;font-size:24px;font-weight:800;letter-spacing:-0.5px;">Security Notice</h1>
          <p style="color:#bfdbfe;margin:6px 0 0;font-size:13px;letter-spacing:0.1em;text-transform:uppercase;">Account Update</p>
        </td></tr>
        <tr><td style="padding:48px;">
          <h2 style="color:#1e293b;font-size:22px;font-weight:700;margin:0 0 8px;">Your profile was recently updated</h2>
          <p style="color:#475569;font-size:15px;line-height:1.7;margin:0 0 24px;">Hi <strong>${userName}</strong>, this is an automated security notice to let you know that changes were recently made to your SchMgtPortal account.</p>

          <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:12px;padding:24px;margin:0 0 28px;">
            <p style="color:#1e3a8a;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.1em;margin:0 0 12px;">What was changed:</p>
            <ul style="color:#1e40af;font-size:14px;margin:0;padding-left:20px;">
              ${changes.map(change => `<li><strong>${change}</strong></li>`).join('')}
            </ul>
          </div>

          <p style="color:#475569;font-size:14px;line-height:1.7;margin:0 0 24px;">If you made these changes, you can safely ignore this email. If you did <strong>not</strong> authorize these changes, please reset your password and contact your school administrator or our support team immediately.</p>

          <p style="color:#94a3b8;font-size:12px;line-height:1.6;margin:0;">Contact Support: genalphaedtechltd@gmail.com</p>
        </td></tr>
        <tr><td style="background:#f8fafc;padding:24px 48px;border-top:1px solid #e2e8f0;text-align:center;">
          <p style="color:#94a3b8;font-size:11px;margin:0;">© ${new Date().getFullYear()} SchMgtPortal</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// ─────────────────────────────────────────────────────────────────────────────
// Welcome email for a newly registered Parent
// ─────────────────────────────────────────────────────────────────────────────
export async function sendParentWelcomeEmail({
  parentName,
  parentEmail,
  schoolName,
  subdomain,
  childrenNames,
}: {
  parentName: string;
  parentEmail: string;
  schoolName: string;
  subdomain: string;
  childrenNames: string[];
}) {
  const loginUrl = `https://${subdomain}.${ROOT_DOMAIN}/login`;
  try {
    await getResend()?.emails.send({
      from: FROM,
      to: [parentEmail],
      subject: `ðŸ‘¨â€ðŸ‘©â€ðŸ‘§â€ðŸ‘¦ Welcome to ${schoolName} Parent Portal!`,
      html: buildParentWelcomeHtml({ parentName, schoolName, loginUrl, childrenNames }),
    });
  } catch (err) {
    console.error("[Email] sendParentWelcomeEmail failed:", err);
  }
}

function buildParentWelcomeHtml({
  parentName,
  schoolName,
  loginUrl,
  childrenNames,
}: {
  parentName: string;
  schoolName: string;
  loginUrl: string;
  childrenNames: string[];
}) {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Welcome to ${schoolName} Parent Portal</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:40px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.06);">
        <!-- Header -->
        <tr><td style="background:linear-gradient(135deg,#6d28d9,#4f46e5);padding:40px 48px;text-align:center;">
          <h1 style="color:#ffffff;margin:0;font-size:24px;font-weight:800;letter-spacing:-0.5px;">${schoolName}</h1>
          <p style="color:#c4b5fd;margin:6px 0 0;font-size:13px;letter-spacing:0.1em;text-transform:uppercase;">Parent Portal Onboarding</p>
        </td></tr>
        <!-- Body -->
        <tr><td style="padding:48px;">
          <h2 style="color:#1e293b;font-size:22px;font-weight:700;margin:0 0 8px;">Registration Confirmed! 🎉</h2>
          <p style="color:#475569;font-size:15px;line-height:1.7;margin:0 0 24px;">Hi <strong>${parentName}</strong>, welcome! Your parent account has been successfully registered and linked to your children's profiles on <strong>${schoolName}'s</strong> portal.</p>
 
          <div style="background:#faf5ff;border:1px solid #e9d5ff;border-radius:12px;padding:24px;margin:0 0 28px;">
            <p style="color:#6d28d9;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.1em;margin:0 0 12px;">🔗 Linked Children Profiles</p>
            <ul style="color:#475569;font-size:14px;margin:0;padding-left:20px;line-height:1.6;">
              ${childrenNames.map(name => `<li><strong>${name}</strong></li>`).join('')}
            </ul>
          </div>

          <div style="text-align:center;margin:0 0 28px;">
            <a href="${loginUrl}" style="display:inline-block;background:linear-gradient(135deg,#6d28d9,#4f46e5);color:#ffffff;text-decoration:none;padding:14px 36px;border-radius:10px;font-size:14px;font-weight:700;letter-spacing:0.05em;">Access Parent Portal →</a>
          </div>
 
          <p style="color:#94a3b8;font-size:12px;line-height:1.6;margin:0;">If you did not authorize this registration, please contact the school administration immediately.</p>
        </td></tr>
        <!-- Footer -->
        <tr><td style="background:#f8fafc;padding:24px 48px;border-top:1px solid #e2e8f0;text-align:center;">
          <p style="color:#94a3b8;font-size:11px;margin:0;">© ${new Date().getFullYear()} SchMgtPortal · Powered by SchMgtPortal Engine</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// ─────────────────────────────────────────────────────────────────────────────
// Welcome email for a new Admin added by another admin
// ─────────────────────────────────────────────────────────────────────────────
export async function sendAdminWelcomeEmail({
  adminName,
  adminEmail,
  schoolName,
  subdomain,
  onboarderName,
  onboarderRole,
  tempPassword,
  setupLink,
}: {
  adminName: string;
  adminEmail: string;
  schoolName: string;
  subdomain: string;
  onboarderName: string;
  onboarderRole: string;
  tempPassword?: string;
  setupLink?: string;
}) {
  const loginUrl = `https://${subdomain}.${ROOT_DOMAIN}/login`;
  try {
    await getResend()?.emails.send({
      from: FROM,
      to: [adminEmail],
      subject: `Welcome to ${schoolName} Admin Portal`,
      html: buildAdminWelcomeHtml({ adminName, schoolName, loginUrl, onboarderName, onboarderRole, tempPassword, setupLink }),
    });
  } catch (err) {
    console.error("[Email] sendAdminWelcomeEmail failed:", err);
  }
}

function buildAdminWelcomeHtml({
  adminName,
  schoolName,
  loginUrl,
  onboarderName,
  onboarderRole,
  tempPassword,
  setupLink,
}: {
  adminName: string;
  schoolName: string;
  loginUrl: string;
  onboarderName: string;
  onboarderRole: string;
  tempPassword?: string;
  setupLink?: string;
}) {
  const actionHref = setupLink || loginUrl;
  const actionLabel = setupLink ? "Set Password & Access Admin Portal &rarr;" : "Access Admin Portal &rarr;";
  const credentialBlock = setupLink
    ? `<div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:12px;padding:24px;margin:0 0 28px;">
            <p style="color:#1e3a8a;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.1em;margin:0 0 10px;">One-Time Admin Activation</p>
            <p style="color:#475569;font-size:14px;line-height:1.6;margin:0 0 8px;"><strong>Login URL:</strong> <a href="${loginUrl}" style="color:#3b82f6;text-decoration:none;font-weight:600;">${loginUrl}</a></p>
            <p style="color:#475569;font-size:14px;line-height:1.6;margin:0;">For your security, passwords are never emailed or vaulted for administrators. Click below within <strong>72 hours</strong> to set your personal password.</p>
          </div>`
    : `<div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:12px;padding:24px;margin:0 0 28px;">
            <p style="color:#1e3a8a;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.1em;margin:0 0 12px;">Your Portal Login Details</p>
            <p style="color:#475569;font-size:14px;margin:0 0 8px;"><strong>Login URL:</strong> <a href="${loginUrl}" style="color:#3b82f6;text-decoration:none;font-weight:600;">${loginUrl}</a></p>
            <p style="color:#475569;font-size:14px;margin:0 0 8px;"><strong>Temporary Password:</strong> <code style="font-family:monospace;font-size:15px;font-weight:700;background:#e0f2fe;padding:2px 6px;border-radius:4px;color:#0369a1;">${tempPassword || "Use password reset link"}</code></p>
          </div>
          <div style="background:#fff7ed;border:1px solid #ffedd5;border-radius:12px;padding:24px;margin:0 0 28px;">
            <p style="color:#c2410c;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.1em;margin:0 0 6px;">Mandatory Security Step</p>
            <p style="color:#ea580c;font-size:13px;line-height:1.6;margin:0;font-weight:600;">For security purposes, you are required to change this temporary password immediately after your first login.</p>
          </div>`;

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Welcome to ${schoolName} Admin Portal</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:40px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.06);">
        <tr><td style="background:linear-gradient(135deg,#1e3a8a,#3b82f6);padding:40px 48px;text-align:center;">
          <h1 style="color:#ffffff;margin:0;font-size:24px;font-weight:800;letter-spacing:-0.5px;">${schoolName}</h1>
          <p style="color:#93c5fd;margin:6px 0 0;font-size:13px;letter-spacing:0.1em;text-transform:uppercase;">Administrative Portal Onboarding</p>
        </td></tr>
        <tr><td style="padding:48px;">
          <h2 style="color:#1e293b;font-size:22px;font-weight:700;margin:0 0 8px;">Welcome, Administrator!</h2>
          <p style="color:#475569;font-size:15px;line-height:1.7;margin:0 0 24px;">Hi <strong>${adminName}</strong>,</p>
          <p style="color:#475569;font-size:15px;line-height:1.7;margin:0 0 24px;">You have been onboarded as an administrator for <strong>${schoolName}</strong> by <strong>${onboarderName} (${onboarderRole})</strong>.</p>
          ${credentialBlock}
          <div style="text-align:center;margin:0 0 28px;">
            <a href="${actionHref}" style="display:inline-block;background:linear-gradient(135deg,#1e3a8a,#3b82f6);color:#ffffff;text-decoration:none;padding:14px 36px;border-radius:10px;font-size:14px;font-weight:700;letter-spacing:0.05em;">${actionLabel}</a>
          </div>
          <p style="color:#94a3b8;font-size:12px;line-height:1.6;margin:0;">If you did not expect this administrative account setup, please contact the school management or SchMgtPortal support immediately.</p>
        </td></tr>
        <tr><td style="background:#f8fafc;padding:24px 48px;border-top:1px solid #e2e8f0;text-align:center;">
          <p style="color:#94a3b8;font-size:11px;margin:0;">&copy; ${new Date().getFullYear()} SchMgtPortal · Powered by SchMgtPortal Engine</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// ─────────────────────────────────────────────────────────────────────────────
// 6-Digit School Email OTP Verification (Anti-Abuse Onboarding Gate)
// ─────────────────────────────────────────────────────────────────────────────
export async function sendRegistrationOtpEmail({
  schoolEmail,
  schoolName,
  subdomain,
  code,
  expiresMinutes = 10,
}: {
  schoolEmail: string;
  schoolName: string;
  subdomain: string;
  code: string;
  expiresMinutes?: number;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const resend = getResend();
    if (!resend) {
      return { ok: false, error: "RESEND_API_KEY is not configured" };
    }
    const safeSchool = escapeHtml(schoolName || "Your School");
    const safeDomain = escapeHtml(`${subdomain}.${ROOT_DOMAIN}`);
    const safeCode = escapeHtml(code);

    const result = await resend.emails.send({
      from: FROM,
      to: [schoolEmail],
      subject: `Verify your school email (${safeCode}) — SchMgtPortal Onboarding`,
      html: `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Verify School Email</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:36px 12px;">
    <tr><td align="center">
      <table width="580" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
        <tr><td style="background:linear-gradient(135deg,#092957,#16477F);padding:32px 40px;text-align:center;">
          <h1 style="color:#ffffff;margin:0;font-size:22px;font-weight:800;">SchMgtPortal Verification</h1>
          <p style="color:#fde68a;margin:6px 0 0;font-size:12px;letter-spacing:0.12em;text-transform:uppercase;">Domain Provisioning Security Code</p>
        </td></tr>
        <tr><td style="padding:36px 40px;color:#334155;">
          <p style="font-size:15px;line-height:1.6;margin:0 0 16px;">Hello <strong>${safeSchool}</strong>,</p>
          <p style="font-size:14px;line-height:1.65;margin:0 0 24px;">Enter the 6-digit verification code below to confirm your official school email and complete provisioning for <strong>${safeDomain}</strong>:</p>
          <div style="background:#f8fafc;border:2px dashed #cbd5e1;border-radius:14px;padding:24px;text-align:center;margin:0 0 24px;">
            <span style="font-family:monospace;font-size:36px;font-weight:800;letter-spacing:0.28em;color:#092957;">${safeCode}</span>
          </div>
          <p style="font-size:13px;color:#b45309;font-weight:600;margin:0 0 16px;">This code expires in ${expiresMinutes} minutes and can only be used once.</p>
          <p style="font-size:12px;color:#94a3b8;line-height:1.6;margin:0;">If you did not request a SchMgtPortal workspace for ${safeDomain}, you can safely ignore this message.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
    });
    if (result?.error) {
      return { ok: false, error: result.error.message || "Email provider error" };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to send verification code",
    };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// SuperAdmin Alert Email on New School Onboarding (72-Hour Approval Gate)
// ─────────────────────────────────────────────────────────────────────────────
export async function sendSuperAdminOnboardingNoticeEmail({
  recipients,
  schoolName,
  subdomain,
  campusType,
  schoolEmail,
  adminName,
  adminEmail,
  deadlineIso,
  controlRoomUrl,
}: {
  recipients: string[];
  schoolName: string;
  subdomain: string;
  campusType: string;
  schoolEmail: string;
  adminName: string;
  adminEmail: string;
  deadlineIso: string;
  controlRoomUrl: string;
}) {
  const cleanRecipients = Array.from(
    new Set(recipients.map((r) => r.trim().toLowerCase()).filter((r) => r.includes("@")))
  );
  if (cleanRecipients.length === 0) return;

  try {
    const resend = getResend();
    if (!resend) return;

    await resend.emails.send({
      from: FROM,
      to: cleanRecipients,
      subject: `[Action Required · 72h Gate] New School Onboarding: ${schoolName}`,
      html: `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>New School Pending Approval</title></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #fde68a;">
        <tr><td style="background:#0f172a;padding:28px 36px;">
          <p style="color:#facc15;font-size:11px;font-weight:800;letter-spacing:0.14em;text-transform:uppercase;margin:0 0 6px;">Control Room · 72-Hour Approval Required</p>
          <h1 style="color:#ffffff;margin:0;font-size:20px;font-weight:800;">New School Onboarded: ${escapeHtml(schoolName)}</h1>
        </td></tr>
        <tr><td style="padding:32px 36px;color:#334155;font-size:14px;line-height:1.6;">
          <p style="margin:0 0 18px;">A new institution verified its school email via 6-digit OTP and provisioned a portal. Please review and approve within <strong>72 hours</strong> so its 1-month free trial activates:</p>
          <table width="100%" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:16px;margin:0 0 22px;font-size:13px;">
            <tr><td style="padding:4px 0;color:#64748b;width:150px;">Institution</td><td style="padding:4px 0;font-weight:700;color:#0f172a;">${escapeHtml(schoolName)}</td></tr>
            <tr><td style="padding:4px 0;color:#64748b;">Subdomain</td><td style="padding:4px 0;font-weight:700;color:#2563eb;">${escapeHtml(subdomain)}.${ROOT_DOMAIN}</td></tr>
            <tr><td style="padding:4px 0;color:#64748b;">Architecture</td><td style="padding:4px 0;font-weight:600;">${escapeHtml(campusType)}</td></tr>
            <tr><td style="padding:4px 0;color:#64748b;">School Email (OTP OK)</td><td style="padding:4px 0;">${escapeHtml(schoolEmail)}</td></tr>
            <tr><td style="padding:4px 0;color:#64748b;">Primary Account</td><td style="padding:4px 0;">${escapeHtml(adminName)} (${escapeHtml(adminEmail)})</td></tr>
            <tr><td style="padding:4px 0;color:#b45309;font-weight:700;">72h Deadline (UTC)</td><td style="padding:4px 0;color:#b45309;font-weight:700;">${escapeHtml(deadlineIso)}</td></tr>
          </table>
          <div style="text-align:center;">
            <a href="${escapeHtml(controlRoomUrl)}" style="display:inline-block;background:#0f172a;color:#facc15;text-decoration:none;padding:13px 28px;border-radius:10px;font-size:13px;font-weight:800;">Open Control Room &amp; Approve &rarr;</a>
          </div>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
    });
  } catch (err) {
    console.error("[Email] sendSuperAdminOnboardingNoticeEmail failed:", err);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Onboarding Approved -> 30-Day Free Trial Activated
// ─────────────────────────────────────────────────────────────────────────────
export async function sendOnboardingApprovedEmail({
  recipients,
  schoolName,
  subdomain,
  loginUrl,
  trialEndsAtIso,
}: {
  recipients: Array<{ name: string; email: string }>;
  schoolName: string;
  subdomain: string;
  loginUrl: string;
  trialEndsAtIso: string;
}) {
  const resend = getResend();
  if (!resend) return;
  const trialDateFormatted = new Date(trialEndsAtIso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  await Promise.allSettled(
    recipients.map((r) =>
      resend.emails.send({
        from: FROM,
        to: [r.email],
        subject: `Verified & Approved: ${schoolName} 30-Day Free Trial Active`,
        html: `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>Onboarding Approved</title></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px;">
    <tr><td align="center">
      <table width="580" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #bbf7d0;">
        <tr><td style="background:linear-gradient(135deg,#059669,#10b981);padding:32px 36px;text-align:center;">
          <h1 style="color:#ffffff;margin:0;font-size:22px;font-weight:800;">Institution Verified!</h1>
          <p style="color:#d1fae5;margin:6px 0 0;font-size:12px;letter-spacing:0.1em;text-transform:uppercase;">${escapeHtml(schoolName)}</p>
        </td></tr>
        <tr><td style="padding:32px 36px;color:#334155;font-size:14px;line-height:1.65;">
          <p style="margin:0 0 14px;">Hello <strong>${escapeHtml(r.name)}</strong>,</p>
          <p style="margin:0 0 18px;">Your onboarding on SchMgtPortal has been reviewed and approved. Your <strong>1-month (30-day) free institutional trial</strong> for <strong>${escapeHtml(subdomain)}.${ROOT_DOMAIN}</strong> is now active through <strong>${escapeHtml(trialDateFormatted)}</strong>.</p>
          <div style="text-align:center;margin:24px 0;">
            <a href="${escapeHtml(loginUrl)}" style="display:inline-block;background:#092957;color:#ffffff;text-decoration:none;padding:12px 30px;border-radius:10px;font-size:13px;font-weight:700;">Open Portal Login &rarr;</a>
          </div>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
      })
    )
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Trial Expiry Reminder & Termly SaaS Invoice Notification
// ─────────────────────────────────────────────────────────────────────────────
export async function sendTrialExpiryReminderEmail({
  recipients,
  schoolName,
  trialEndsAtIso,
  billingUrl,
}: {
  recipients: Array<{ name: string; email: string }>;
  schoolName: string;
  trialEndsAtIso: string;
  billingUrl: string;
}) {
  const resend = getResend();
  if (!resend) return;
  const endDateStr = new Date(trialEndsAtIso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  await Promise.allSettled(
    recipients.map((r) =>
      resend.emails.send({
        from: FROM,
        to: [r.email],
        subject: `Reminder: ${schoolName} Free Trial Ends ${endDateStr}`,
        html: `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>Trial Ending Soon</title></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px;">
    <tr><td align="center">
      <table width="580" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #fde68a;">
        <tr><td style="background:#092957;padding:28px 36px;">
          <h1 style="color:#ffffff;margin:0;font-size:20px;font-weight:800;">Free Trial Ending Soon</h1>
          <p style="color:#F8C21A;margin:6px 0 0;font-size:12px;">${escapeHtml(schoolName)}</p>
        </td></tr>
        <tr><td style="padding:32px 36px;color:#334155;font-size:14px;line-height:1.65;">
          <p style="margin:0 0 14px;">Hello <strong>${escapeHtml(r.name)}</strong>,</p>
          <p style="margin:0 0 20px;">Your 30-day complimentary trial on SchMgtPortal concludes on <strong>${escapeHtml(endDateStr)}</strong>. Please visit your <strong>Subscription &amp; Invoices</strong> page to view your active student count, billing summary, and payment instructions.</p>
          <div style="text-align:center;">
            <a href="${escapeHtml(billingUrl)}" style="display:inline-block;background:#F8C21A;color:#092957;text-decoration:none;padding:12px 28px;border-radius:10px;font-size:13px;font-weight:800;">View Subscription &amp; Invoices &rarr;</a>
          </div>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
      })
    )
  );
}

export async function sendSaaSInvoiceIssuedEmail({
  recipients,
  schoolName,
  invoiceNumber,
  title,
  currency,
  totalAmount,
  dueDateIso,
  billingUrl,
}: {
  recipients: Array<{ name: string; email: string }>;
  schoolName: string;
  invoiceNumber: string;
  title: string;
  currency: string;
  totalAmount: string;
  dueDateIso: string;
  billingUrl: string;
}) {
  const resend = getResend();
  if (!resend) return;
  const dueStr = new Date(dueDateIso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  await Promise.allSettled(
    recipients.map((r) =>
      resend.emails.send({
        from: FROM,
        to: [r.email],
        subject: `New Invoice ${invoiceNumber} (${currency} ${totalAmount}) — ${schoolName}`,
        html: `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>Subscription Invoice</title></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px;">
    <tr><td align="center">
      <table width="580" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #cbd5e1;">
        <tr><td style="background:#092957;padding:28px 36px;">
          <p style="color:#F8C21A;margin:0 0 6px;font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;">Invoice ${escapeHtml(invoiceNumber)}</p>
          <h1 style="color:#ffffff;margin:0;font-size:20px;font-weight:800;">${escapeHtml(title)}</h1>
        </td></tr>
        <tr><td style="padding:32px 36px;color:#334155;font-size:14px;line-height:1.65;">
          <p style="margin:0 0 14px;">Hello <strong>${escapeHtml(r.name)}</strong>,</p>
          <p style="margin:0 0 18px;">An institutional subscription invoice has been issued for <strong>${escapeHtml(schoolName)}</strong>:</p>
          <table width="100%" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:16px;margin:0 0 22px;font-size:13px;">
            <tr><td style="padding:4px 0;color:#64748b;">Invoice Number</td><td style="padding:4px 0;font-weight:700;">${escapeHtml(invoiceNumber)}</td></tr>
            <tr><td style="padding:4px 0;color:#64748b;">Amount Due</td><td style="padding:4px 0;font-weight:800;color:#092957;">${escapeHtml(currency)} ${escapeHtml(totalAmount)}</td></tr>
            <tr><td style="padding:4px 0;color:#64748b;">Due Date</td><td style="padding:4px 0;font-weight:600;">${escapeHtml(dueStr)}</td></tr>
          </table>
          <div style="text-align:center;">
            <a href="${escapeHtml(billingUrl)}" style="display:inline-block;background:#092957;color:#ffffff;text-decoration:none;padding:12px 28px;border-radius:10px;font-size:13px;font-weight:700;">Open Subscription &amp; Invoices &rarr;</a>
          </div>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
      })
    )
  );
}

export async function sendLessonNoteStatusEmail({
  recipients,
  schoolName,
  topic,
  subjectName,
  className,
  weekNumber,
  statusLabel,
  actorName,
  comment,
}: {
  recipients: Array<{ email: string; name: string }>;
  schoolName: string;
  topic: string;
  subjectName: string;
  className: string;
  weekNumber: number;
  statusLabel: string;
  actorName: string;
  comment?: string | null;
}): Promise<void> {
  if (!recipients.length) return;
  const resend = getResend();
  if (!resend) return;

  await Promise.allSettled(
    recipients.slice(0, 8).map((r) =>
      resend.emails.send({
        from: FROM,
        to: [r.email],
        subject: `Lesson Note ${statusLabel}: ${subjectName} (Week ${weekNumber}) — ${schoolName}`,
        html: `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>Lesson Note Update</title></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:28px 12px;">
    <tr><td align="center">
      <table width="580" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #cbd5e1;">
        <tr><td style="background:#092957;padding:24px 32px;">
          <p style="color:#F8C21A;margin:0 0 4px;font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;">Lesson Note Studio</p>
          <h1 style="color:#ffffff;margin:0;font-size:18px;font-weight:800;">${escapeHtml(statusLabel)} — Week ${weekNumber}</h1>
        </td></tr>
        <tr><td style="padding:28px 32px;color:#334155;font-size:14px;line-height:1.6;">
          <p style="margin:0 0 12px;">Hello <strong>${escapeHtml(r.name)}</strong>,</p>
          <table width="100%" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px;margin:0 0 16px;font-size:13px;">
            <tr><td style="padding:4px 0;color:#64748b;">Subject &amp; Class</td><td style="padding:4px 0;font-weight:700;">${escapeHtml(subjectName)} (${escapeHtml(className)})</td></tr>
            <tr><td style="padding:4px 0;color:#64748b;">Topic</td><td style="padding:4px 0;font-weight:700;">${escapeHtml(topic)}</td></tr>
            <tr><td style="padding:4px 0;color:#64748b;">Updated By</td><td style="padding:4px 0;font-weight:600;">${escapeHtml(actorName)}</td></tr>
          </table>
          ${
            comment
              ? `<div style="background:#fff7ed;border-left:4px solid #f59e0b;padding:12px 14px;border-radius:6px;margin:0 0 16px;font-size:13px;"><strong>Reviewer Feedback:</strong><br/>${formatPlainTextAsHtml(comment)}</div>`
              : ""
          }
          <p style="margin:0;color:#64748b;font-size:12px;">Sign in to SchMgt UniPort or your school portal to review full details and export.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
      })
    )
  );
}

export async function sendSaaSPaymentProofSubmittedEmail({
  recipients,
  schoolName,
  invoiceNumber,
  title,
  currency,
  totalAmount,
  paymentReference,
  submittedProofNote,
  receiptFileName,
  controlRoomUrl,
}: {
  recipients: string[];
  schoolName: string;
  invoiceNumber: string;
  title: string;
  currency: string;
  totalAmount: string;
  paymentReference?: string | null;
  submittedProofNote?: string | null;
  receiptFileName?: string | null;
  controlRoomUrl: string;
}) {
  const cleanRecipients = Array.from(
    new Set(recipients.map((r) => r.trim().toLowerCase()).filter((r) => r.includes("@")))
  );
  if (cleanRecipients.length === 0) return;

  const resend = getResend();
  if (!resend) return;

  await resend.emails
    .send({
      from: FROM,
      to: cleanRecipients,
      subject: `[Payment Proof] ${invoiceNumber} (${currency} ${totalAmount}) — ${schoolName}`,
      html: `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>Payment Proof Uploaded</title></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px;">
    <tr><td align="center">
      <table width="580" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #bfdbfe;">
        <tr><td style="background:#0f172a;padding:28px 36px;">
          <p style="color:#60a5fa;margin:0 0 6px;font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;">Control Room · Billing Approval Needed</p>
          <h1 style="color:#ffffff;margin:0;font-size:20px;font-weight:800;">Payment Receipt Submitted — ${escapeHtml(invoiceNumber)}</h1>
        </td></tr>
        <tr><td style="padding:32px 36px;color:#334155;font-size:14px;line-height:1.65;">
          <p style="margin:0 0 14px;"><strong>${escapeHtml(schoolName)}</strong> uploaded payment confirmation for institutional invoice <strong>${escapeHtml(invoiceNumber)}</strong> (${escapeHtml(title)}):</p>
          <table width="100%" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:16px;margin:0 0 22px;font-size:13px;">
            <tr><td style="padding:4px 0;color:#64748b;width:155px;">Amount</td><td style="padding:4px 0;font-weight:800;color:#0f172a;">${escapeHtml(currency)} ${escapeHtml(totalAmount)}</td></tr>
            <tr><td style="padding:4px 0;color:#64748b;">Transfer Reference</td><td style="padding:4px 0;font-weight:700;">${escapeHtml(paymentReference || "Not provided")}</td></tr>
            <tr><td style="padding:4px 0;color:#64748b;">Attached Receipt</td><td style="padding:4px 0;font-weight:600;color:#2563eb;">${escapeHtml(receiptFileName || "Reference only (no file)")}</td></tr>
            ${submittedProofNote ? `<tr><td style="padding:4px 0;color:#64748b;">School Note</td><td style="padding:4px 0;">${escapeHtml(submittedProofNote)}</td></tr>` : ""}
          </table>
          <div style="text-align:center;">
            <a href="${escapeHtml(controlRoomUrl)}" style="display:inline-block;background:#0f172a;color:#F8C21A;text-decoration:none;padding:12px 28px;border-radius:10px;font-size:13px;font-weight:800;">Inspect Receipt &amp; Approve Plan &rarr;</a>
          </div>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
    })
    .catch((err) => {
      console.error("[Email] sendSaaSPaymentProofSubmittedEmail failed:", err);
    });
}

export async function sendSaaSPaymentApprovedEmail({
  recipients,
  schoolName,
  invoiceNumber,
  planTier,
  currency,
  totalAmount,
  periodEndIso,
  billingUrl,
}: {
  recipients: Array<{ name: string; email: string }>;
  schoolName: string;
  invoiceNumber: string;
  planTier: string;
  currency: string;
  totalAmount: string;
  periodEndIso: string;
  billingUrl: string;
}) {
  const resend = getResend();
  if (!resend || recipients.length === 0) return;
  const endStr = new Date(periodEndIso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  await Promise.allSettled(
    recipients.map((r) =>
      resend.emails.send({
        from: FROM,
        to: [r.email],
        subject: `Payment Approved & Plan Active: ${invoiceNumber} — ${schoolName}`,
        html: `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>Subscription Activated</title></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px;">
    <tr><td align="center">
      <table width="580" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #bbf7d0;">
        <tr><td style="background:linear-gradient(135deg,#059669,#10b981);padding:28px 36px;">
          <p style="color:#d1fae5;margin:0 0 6px;font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;">Payment Verified · ${escapeHtml(invoiceNumber)}</p>
          <h1 style="color:#ffffff;margin:0;font-size:20px;font-weight:800;">Subscription Plan Activated!</h1>
        </td></tr>
        <tr><td style="padding:32px 36px;color:#334155;font-size:14px;line-height:1.65;">
          <p style="margin:0 0 14px;">Hello <strong>${escapeHtml(r.name)}</strong>,</p>
          <p style="margin:0 0 18px;">SuperAdmin has verified payment for invoice <strong>${escapeHtml(invoiceNumber)}</strong>. Your <strong>${escapeHtml(schoolName)}</strong> subscription is now active:</p>
          <table width="100%" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:16px;margin:0 0 22px;font-size:13px;">
            <tr><td style="padding:4px 0;color:#64748b;">Plan Tier</td><td style="padding:4px 0;font-weight:800;color:#059669;">${escapeHtml(planTier)} · ACTIVE</td></tr>
            <tr><td style="padding:4px 0;color:#64748b;">Settled Amount</td><td style="padding:4px 0;font-weight:700;">${escapeHtml(currency)} ${escapeHtml(totalAmount)}</td></tr>
            <tr><td style="padding:4px 0;color:#64748b;">Valid Until</td><td style="padding:4px 0;font-weight:700;">${escapeHtml(endStr)}</td></tr>
          </table>
          <div style="text-align:center;">
            <a href="${escapeHtml(billingUrl)}" style="display:inline-block;background:#092957;color:#ffffff;text-decoration:none;padding:12px 28px;border-radius:10px;font-size:13px;font-weight:700;">View Subscription &amp; Receipt &rarr;</a>
          </div>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
      })
    )
  );
}

export async function sendSaaSPaymentRejectedEmail({
  recipients,
  schoolName,
  invoiceNumber,
  reason,
  billingUrl,
}: {
  recipients: Array<{ name: string; email: string }>;
  schoolName: string;
  invoiceNumber: string;
  reason: string;
  billingUrl: string;
}) {
  const resend = getResend();
  if (!resend || recipients.length === 0) return;

  await Promise.allSettled(
    recipients.map((r) =>
      resend.emails.send({
        from: FROM,
        to: [r.email],
        subject: `Action Required: Re-upload Receipt for ${invoiceNumber} — ${schoolName}`,
        html: `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>Receipt Re-upload Required</title></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px;">
    <tr><td align="center">
      <table width="580" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #fecdd3;">
        <tr><td style="background:#9f1239;padding:28px 36px;">
          <p style="color:#fecdd3;margin:0 0 6px;font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;">Verification Update · ${escapeHtml(invoiceNumber)}</p>
          <h1 style="color:#ffffff;margin:0;font-size:20px;font-weight:800;">Payment Receipt Declined</h1>
        </td></tr>
        <tr><td style="padding:32px 36px;color:#334155;font-size:14px;line-height:1.65;">
          <p style="margin:0 0 14px;">Hello <strong>${escapeHtml(r.name)}</strong>,</p>
          <p style="margin:0 0 16px;">Your submitted payment confirmation for <strong>${escapeHtml(schoolName)}</strong> (${escapeHtml(invoiceNumber)}) requires correction before your plan can be activated:</p>
          <div style="background:#fff1f2;border-left:4px solid #e11d48;padding:12px 14px;border-radius:6px;margin:0 0 20px;font-size:13px;color:#881337;">
            <strong>Reviewer Feedback:</strong><br/>${escapeHtml(reason)}
          </div>
          <div style="text-align:center;">
            <a href="${escapeHtml(billingUrl)}" style="display:inline-block;background:#092957;color:#ffffff;text-decoration:none;padding:12px 28px;border-radius:10px;font-size:13px;font-weight:700;">Re-upload Payment Receipt &rarr;</a>
          </div>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
      })
    )
  );
}

export async function sendDirectorPersonnelAlertEmail({
  recipients,
  groupName,
  campusName,
  actorName,
  targetName,
  targetEmail,
  actionLabel,
  reason,
}: {
  recipients: Array<{ name: string; email: string }>;
  groupName: string;
  campusName: string;
  actorName: string;
  targetName: string;
  targetEmail: string;
  actionLabel: string;
  reason?: string | null;
}) {
  const resend = getResend();
  if (!resend || recipients.length === 0) return;

  await Promise.allSettled(
    recipients.map((r) =>
      resend.emails.send({
        from: FROM,
        to: [r.email],
        subject: `[Staff Governance] ${actionLabel}: ${targetName} (${campusName})`,
        html: `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>Staff Access Governance Alert</title></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:28px 12px;">
    <tr><td align="center">
      <table width="580" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #cbd5e1;">
        <tr><td style="background:#0f172a;padding:24px 32px;">
          <p style="color:#facc15;margin:0 0 4px;font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;">${escapeHtml(groupName)} · Staff Access Governance</p>
          <h1 style="color:#ffffff;margin:0;font-size:18px;font-weight:800;">${escapeHtml(actionLabel)}</h1>
        </td></tr>
        <tr><td style="padding:28px 32px;color:#334155;font-size:14px;line-height:1.6;">
          <p style="margin:0 0 12px;">Hello <strong>${escapeHtml(r.name)}</strong>,</p>
          <p style="margin:0 0 16px;">A campus administrator performed a staff access lifecycle action:</p>
          <table width="100%" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px;margin:0 0 16px;font-size:13px;">
            <tr><td style="padding:4px 0;color:#64748b;width:140px;">Campus</td><td style="padding:4px 0;font-weight:700;">${escapeHtml(campusName)}</td></tr>
            <tr><td style="padding:4px 0;color:#64748b;">Staff Member</td><td style="padding:4px 0;font-weight:700;">${escapeHtml(targetName)} (${escapeHtml(targetEmail)})</td></tr>
            <tr><td style="padding:4px 0;color:#64748b;">Action Taken</td><td style="padding:4px 0;font-weight:700;color:#be123c;">${escapeHtml(actionLabel)}</td></tr>
            <tr><td style="padding:4px 0;color:#64748b;">Executed By</td><td style="padding:4px 0;font-weight:600;">${escapeHtml(actorName)}</td></tr>
          </table>
          ${
            reason
              ? `<div style="background:#fff1f2;border-left:4px solid #e11d48;padding:12px 14px;border-radius:6px;margin:0 0 16px;font-size:13px;"><strong>Reason / Notes:</strong><br/>${escapeHtml(reason)}</div>`
              : ""
          }
          <p style="margin:0;color:#64748b;font-size:12px;">All existing exams, lesson notes, E-Notes, and student score submissions authored by this account remain preserved cleanly.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
      })
    )
  );
}
