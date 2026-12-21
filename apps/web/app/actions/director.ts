"use server";

import { AdminPermissionScope, normalizeAdminPermissions, resolvePrimaryAdminScope } from "@/lib/admin-rbac";
import { recordAuditLog } from "@/lib/audit-log";
import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { assertActiveServerUserSession } from "@/lib/server-session";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { sendAdminWelcomeEmail } from "@/lib/email";
import { decryptPassword } from "@/lib/password-vault";
import { executePersonnelLifecycleAction } from "@/lib/personnel-lifecycle";
import { resolveAssessmentCategory } from "@/lib/cbt-category";
import { uploadBrandingLogoAsset } from "@/lib/logo-storage";

/**
 * Validates the current user is a DIRECTOR (or SUPERADMIN)
 * and resolves their associated SchoolGroup.
 */

function checkDynamicBailout(error: any) {
    if (
        error?.digest === "DYNAMIC_SERVER_USAGE" ||
        error?.message?.includes("Dynamic server usage") ||
        error?.digest?.startsWith("NEXT_REDIRECT") ||
        error?.message?.includes("NEXT_REDIRECT")
    ) {
        throw error;
    }
}

async function authenticateDirector() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) throw new Error("Unauthorized");

    const user = session.user as any;

    if (user.role !== "DIRECTOR" && user.role !== "SUPERADMIN") {
        throw new Error("Forbidden: Requires School Director privileges");
    }

    await assertActiveServerUserSession(user.id, user.tv);

    // Lookup Director Profile
    const directorProfile = await db.directorProfile.findUnique({
        where: { userId: user.id },
        include: { group: true }
    });

    if (!directorProfile || !directorProfile.group) {
        throw new Error("Director profile or School Group not found");
    }

    return {
        userId: user.id,
        groupId: directorProfile.groupId,
        group: directorProfile.group
    };
}

/**
 * Fetch Executive Dashboard Overview for School Director
 */
export async function getDirectorDashboardData() {
    try {
        const { group } = await authenticateDirector();

        const campuses = await db.school.findMany({
            where: { groupId: group.id },
            orderBy: { createdAt: "asc" },
            include: {
                users: {
                    where: { role: "ADMIN" },
                    include: { adminProfile: true },
                    take: 1
                },
                _count: {
                    select: {
                        classes: true,
                        sessions: true
                    }
                }
            }
        });

        const campusIds = campuses.map(c => c.id);

        // Cross-campus student count
        const totalStudents = await db.studentProfile.count({
            where: { schoolId: { in: campusIds } }
        });

        // Cross-campus teacher count
        const totalTeachers = await db.user.count({
            where: { schoolId: { in: campusIds }, role: "TEACHER" }
        });

        // Pending co-admin approvals count
        const pendingApprovalsCount = await db.adminProfile.count({
            where: {
                isApproved: false,
                schoolId: { in: campusIds }
            }
        });

        // Per-campus student and teacher stats
        const campusStats = await Promise.all(
            campuses.map(async (campus) => {
                const studentCount = await db.studentProfile.count({
                    where: { schoolId: campus.id }
                });
                const teacherCount = await db.user.count({
                    where: { schoolId: campus.id, role: "TEACHER" }
                });

                // Find active session
                const activeSession = await db.academicSession.findFirst({
                    where: { schoolId: campus.id, isActive: true },
                    include: {
                        terms: {
                            where: { isActive: true },
                            take: 1
                        }
                    }
                });

                const primaryAdmin = campus.users[0] || null;

                return {
                    id: campus.id,
                    name: campus.name,
                    campusName: campus.campusName || "Main Campus",
                    status: campus.status,
                    createdAt: campus.createdAt.toISOString(),
                    studentCount,
                    teacherCount,
                    classesCount: campus._count.classes,
                    activeSessionName: activeSession?.name || "Not Configured",
                    activeTermName: activeSession?.terms[0]?.name || "None",
                    adminName: primaryAdmin?.name || "Unassigned",
                    adminEmail: primaryAdmin?.email || "N/A",
                    adminRoleTitle: primaryAdmin?.adminProfile?.roleTitle || "Campus Administrator"
                };
            })
        );

        return {
            success: true,
            group: {
                id: group.id,
                name: group.name,
                subdomain: group.subdomain,
                logoUrl: group.logoUrl,
                themePrimary: group.themePrimary,
                themeSecondary: group.themeSecondary,
                maxCampuses: group.maxCampuses,
                status: group.status
            },
            kpis: {
                totalCampuses: campuses.length,
                maxCampuses: group.maxCampuses,
                totalStudents,
                totalTeachers,
                pendingApprovals: pendingApprovalsCount
            },
            campuses: campusStats
        };
    } catch (error: any) {
        checkDynamicBailout(error);
        console.error("Director Dashboard Fetch Error:", error);
        return { success: false, error: error.message || "Failed to load executive overview" };
    }
}

/**
 * Fetch List of Campuses for Director
 */
export async function getDirectorCampuses() {
    try {
        const { group } = await authenticateDirector();

        const campuses = await db.school.findMany({
            where: { groupId: group.id },
            orderBy: { createdAt: "asc" },
            include: {
                users: {
                    where: { role: "ADMIN" },
                    include: { adminProfile: true }
                }
            }
        });

        const detailedCampuses = await Promise.all(
            campuses.map(async (campus) => {
                const studentCount = await db.studentProfile.count({ where: { schoolId: campus.id } });
                const teacherCount = await db.user.count({ where: { schoolId: campus.id, role: "TEACHER" } });
                const classesCount = await db.class.count({ where: { schoolId: campus.id } });

                return {
                    id: campus.id,
                    name: campus.name,
                    campusName: campus.campusName || "Main Campus",
                    status: campus.status,
                    createdAt: campus.createdAt.toISOString(),
                    studentCount,
                    teacherCount,
                    classesCount,
                    admins: campus.users.map(u => ({
                        id: u.id,
                        name: u.name,
                        email: u.email,
                        roleTitle: u.adminProfile?.roleTitle || "Administrator",
                        isApproved: u.adminProfile?.isApproved ?? true
                    }))
                };
            })
        );

        return {
            success: true,
            maxCampuses: group.maxCampuses,
            campuses: detailedCampuses
        };
    } catch (error: any) {
        return { success: false, error: error.message };
    }
}

/**
 * Provision a New Campus under the Director's Group
 */
export async function createCampus(data: {
    campusName: string;
    adminName: string;
    adminEmail: string;
    adminPassword: string;
    roleTitle?: string;
}) {
    try {
        const { group } = await authenticateDirector();

        const campusName = data.campusName.trim();
        const adminName = data.adminName.trim();
        const adminEmail = data.adminEmail.trim().toLowerCase();
        const adminPassword = data.adminPassword.trim();
        const roleTitle = (data.roleTitle || "Campus Administrator").trim();

        if (!campusName || !adminName || !adminEmail || !adminPassword) {
            return { success: false, error: "All required fields must be filled." };
        }

        // Validate Quota
        const currentCampusCount = await db.school.count({
            where: { groupId: group.id }
        });

        if (currentCampusCount >= group.maxCampuses) {
            return {
                success: false,
                error: `Campus quota reached (${group.maxCampuses}/${group.maxCampuses}). Please contact Platform Support/SuperAdmin to upgrade your campus quota.`
            };
        }

        // Validate Admin Email uniqueness
        const existingUser = await db.user.findUnique({
            where: { email: adminEmail }
        });

        if (existingUser) {
            return {
                success: false,
                error: "The specified administrator email is already registered on the platform."
            };
        }

        const hashedPassword = await bcrypt.hash(adminPassword, 12);

        // Transactionally create Campus School + Initial Campus Admin (never vault Admin passwords)
        const campusSlug = `${group.subdomain}-${campusName.toLowerCase().replace(/[^a-z0-9]/g, "")}-${Date.now().toString(36)}`;

        const newCampus = await db.$transaction(async (tx) => {
            const school = await tx.school.create({
                data: {
                    name: group.name,
                    campusName: campusName,
                    subdomain: campusSlug,
                    groupId: group.id,
                    logoUrl: group.logoUrl,
                    themePrimary: group.themePrimary,
                    themeSecondary: group.themeSecondary,
                    status: "ACTIVE"
                }
            });

            const adminUser = await tx.user.create({
                data: {
                    name: adminName,
                    email: adminEmail,
                    hashedPassword,
                    encryptedPassword: null,
                    role: "ADMIN",
                    schoolId: school.id
                }
            });

            await tx.adminProfile.create({
                data: {
                    userId: adminUser.id,
                    schoolId: school.id,
                    roleTitle: roleTitle,
                    isApproved: true // Direct creation by School Director is auto-approved
                }
            });

            return school;
        });

        // Send Welcome Email to the new Campus Admin
        try {
            await sendAdminWelcomeEmail({
                adminName,
                adminEmail,
                schoolName: `${group.name} (${campusName})`,
                subdomain: group.subdomain,
                onboarderName: "School Director",
                onboarderRole: "Executive Directorate",
                tempPassword: adminPassword
            });
        } catch (emailErr) {
            console.error("Failed to send welcome email to new campus admin:", emailErr);
        }

        revalidatePath("/director");
        const { updateTag } = await import("next/cache");
        updateTag("tenant-branding");
        revalidatePath("/director/campuses");
        return { success: true, campusId: newCampus.id };
    } catch (error: any) {
        checkDynamicBailout(error);
        console.error("Create Campus Error:", error);
        return { success: false, error: error.message || "Failed to create campus." };
    }
}

/**
 * Toggle Campus Activation Status (ACTIVE <-> SUSPENDED)
 */
export async function toggleCampusStatus(campusId: string) {
    try {
        const { group } = await authenticateDirector();

        const campus = await db.school.findFirst({
            where: { id: campusId, groupId: group.id }
        });

        if (!campus) {
            return { success: false, error: "Campus not found or unauthorized." };
        }

        const nextStatus = campus.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";

        await db.school.update({
            where: { id: campusId },
            data: { status: nextStatus }
        });

        revalidatePath("/director");
        const { updateTag } = await import("next/cache");
        updateTag("tenant-branding");
        revalidatePath("/director/campuses");
        return { success: true, status: nextStatus };
    } catch (error: any) {
        return { success: false, error: error.message };
    }
}

/**
 * Update Campus Name
 */
export async function updateCampusName(data: { campusId: string; campusName: string }) {
    try {
        const { group } = await authenticateDirector();

        const campusId = data.campusId;
        const campusName = data.campusName.trim();

        if (!campusName) {
            return { success: false, error: "Campus name cannot be blank." };
        }

        const campus = await db.school.findFirst({
            where: { id: campusId, groupId: group.id }
        });

        if (!campus) {
            return { success: false, error: "Campus not found or unauthorized." };
        }

        await db.school.update({
            where: { id: campusId },
            data: { campusName }
        });

        revalidatePath("/director");
        const { updateTag } = await import("next/cache");
        updateTag("tenant-branding");
        revalidatePath("/director/campuses");
        revalidatePath("/login");
        return { success: true };
    } catch (error: any) {
        checkDynamicBailout(error);
        console.error("Update Campus Name Error:", error);
        return { success: false, error: error.message || "Failed to update campus name." };
    }
}

/**
 * Update Group Institution Settings (Branding & Theme)
 * Writes through to all campuses under the group.
 */
export async function updateDirectorSettings(data: {
    name: string;
    themePrimary?: string;
    themeSecondary?: string;
    logoUrl?: string;
}) {
    try {
        const { group } = await authenticateDirector();

        const name = data.name.trim();
        if (!name) return { success: false, error: "Institution name cannot be blank." };

        await db.$transaction(async (tx) => {
            // 1. Update Group
            await tx.schoolGroup.update({
                where: { id: group.id },
                data: {
                    name,
                    ...(data.themePrimary ? { themePrimary: data.themePrimary } : {}),
                    ...(data.themeSecondary ? { themeSecondary: data.themeSecondary } : {}),
                    ...(data.logoUrl !== undefined ? { logoUrl: data.logoUrl } : {})
                }
            });

            // 2. Cascade brand to all member campuses
            await tx.school.updateMany({
                where: { groupId: group.id },
                data: {
                    name,
                    ...(data.themePrimary ? { themePrimary: data.themePrimary } : {}),
                    ...(data.themeSecondary ? { themeSecondary: data.themeSecondary } : {}),
                    ...(data.logoUrl !== undefined ? { logoUrl: data.logoUrl } : {})
                }
            });
        });

        revalidatePath("/director");
        const { updateTag } = await import("next/cache");
        updateTag("tenant-branding");
        revalidatePath("/director/settings");
        return { success: true };
    } catch (error: any) {
        return { success: false, error: error.message };
    }
}

/**
 * Upload Institution Logo for Director
 */
export async function uploadDirectorLogo(formData: FormData) {
    try {
        const { group } = await authenticateDirector();

        const file = formData.get("file") as File | null;
        if (!file) return { success: false, error: "No file uploaded" };

        const uploaded = await uploadBrandingLogoAsset(file, `group-${group.id}`);
        if (uploaded.error || !uploaded.url) {
            return { success: false, error: uploaded.error || "Failed to upload logo" };
        }

        const logoUrl = uploaded.url;

        // Cascade logo to group and all schools
        await db.$transaction([
            db.schoolGroup.update({
                where: { id: group.id },
                data: { logoUrl }
            }),
            db.school.updateMany({
                where: { groupId: group.id },
                data: { logoUrl }
            })
        ]);

        const { updateTag } = await import("next/cache");
        updateTag("tenant-branding");
        revalidatePath("/login");
        revalidatePath("/director");
        revalidatePath("/director/settings");
        revalidatePath("/");
        return { success: true, logoUrl };
    } catch (error: any) {
        return { success: false, error: error.message };
    }
}

/**
 * Fetch Pending Co-Admin Approvals across all campuses in the group
 */
export async function getPendingCoAdmins() {
    try {
        const { group } = await authenticateDirector();

        const pendingAdmins = await db.adminProfile.findMany({
            where: {
                isApproved: false,
                school: { groupId: group.id }
            },
            include: {
                user: { select: { id: true, name: true, email: true, createdAt: true } },
                school: { select: { id: true, name: true, campusName: true } }
            },
            orderBy: { createdAt: "desc" }
        });

        return {
            success: true,
            admins: pendingAdmins.map(a => ({
                id: a.id,
                userId: a.user.id,
                name: a.user.name,
                email: a.user.email,
                roleTitle: a.roleTitle,
                campusId: a.school.id,
                campusName: a.school.campusName || "Main Campus",
                createdAt: a.createdAt.toISOString()
            }))
        };
    } catch (error: any) {
        return { success: false, error: error.message };
    }
}

/**
 * Approve a Co-Admin
 */
export async function approveCoAdmin(adminProfileId: string) {
    try {
        const { userId, group } = await authenticateDirector();

        const profile = await db.adminProfile.findFirst({
            where: {
                id: adminProfileId,
                school: { groupId: group.id }
            }
        });

        if (!profile) {
            return { success: false, error: "Administrator record not found or unauthorized." };
        }

        await db.adminProfile.update({
            where: { id: adminProfileId },
            data: { isApproved: true }
        });

        await recordAuditLog({
            schoolId: profile.schoolId,
            groupId: group.id,
            actorUserId: userId,
            actorRole: "DIRECTOR",
            action: "ADMIN_APPROVE",
            resourceType: "ADMIN_PROFILE",
            resourceId: profile.id,
            metadata: { targetUserId: profile.userId, roleTitle: profile.roleTitle },
        });

        revalidatePath("/director/approvals");
        return { success: true };
    } catch (error: any) {
        return { success: false, error: error.message };
    }
}

/**
 * Update a Campus Co-Admin's capability scopes & optional designation
 */
export async function updateCoAdminPermissions(data: {
    adminProfileId: string;
    permissions: AdminPermissionScope[] | string[];
    roleTitle?: string;
}) {
    try {
        const { userId, group } = await authenticateDirector();
        const profile = await db.adminProfile.findFirst({
            where: {
                id: data.adminProfileId,
                school: { groupId: group.id },
            },
            select: { id: true, schoolId: true, userId: true },
        });
        if (!profile) {
            return { success: false, error: "Administrator record not found or unauthorized." };
        }

        const cleanPerms = normalizeAdminPermissions(data.permissions);
        const primaryScope = resolvePrimaryAdminScope(cleanPerms);
        const cleanTitle = data.roleTitle?.trim();

        await db.adminProfile.update({
            where: { id: profile.id },
            data: {
                permissionScope: primaryScope,
                permissions: cleanPerms,
                ...(cleanTitle ? { roleTitle: cleanTitle } : {}),
            },
        });

        await recordAuditLog({
            schoolId: profile.schoolId,
            groupId: group.id,
            actorUserId: userId,
            actorRole: "DIRECTOR",
            action: "ADMIN_PERMISSIONS_UPDATE",
            resourceType: "ADMIN_PROFILE",
            resourceId: profile.id,
            metadata: {
                targetUserId: profile.userId,
                permissionScope: primaryScope,
                permissions: cleanPerms,
                roleTitle: cleanTitle ?? null,
            },
        });

        revalidatePath("/director/administrators");
        revalidatePath("/director/approvals");
        return { success: true, permissionScope: primaryScope, permissions: cleanPerms };
    } catch (error: any) {
        return { success: false, error: error.message || "Failed to update administrator permissions." };
    }
}

/**
 * Reject / Delete a Co-Admin
 */
export async function rejectCoAdmin(adminProfileId: string) {
    try {
        const { userId, group } = await authenticateDirector();

        const profile = await db.adminProfile.findFirst({
            where: {
                id: adminProfileId,
                school: { groupId: group.id }
            }
        });

        if (!profile) {
            return { success: false, error: "Administrator record not found or unauthorized." };
        }

        const res = await executePersonnelLifecycleAction({
            actor: {
                userId,
                name: "School Director",
                role: "DIRECTOR",
                permissions: ["FULL_ADMIN"],
            },
            targetUserId: profile.userId,
            groupId: group.id,
            mode: "HARD_DELETE",
        });

        if (!res.ok) {
            return { success: false, error: res.error };
        }

        revalidatePath("/director/approvals");
        revalidatePath("/director/administrators");
        return { success: true };
    } catch (error: any) {
        return { success: false, error: error.message };
    }
}

/**
 * Fetch Cross-Campus Analytics Data
 */
export async function getCrossCampusAnalytics(section: "students" | "academics" | "cbt" | "reports" | "staff") {
    try {
        const { group } = await authenticateDirector();

        const campuses = await db.school.findMany({
            where: { groupId: group.id },
            select: { id: true, name: true, campusName: true, status: true }
        });

        const campusIds = campuses.map(c => c.id);

        if (section === "students") {
            const data = await Promise.all(
                campuses.map(async (campus) => {
                    const students = await db.studentProfile.findMany({
                        where: { schoolId: campus.id },
                        select: { gender: true, class: { select: { name: true } } }
                    });

                    const total = students.length;
                    const maleCount = students.filter(s => s.gender?.toUpperCase() === "MALE").length;
                    const femaleCount = students.filter(s => s.gender?.toUpperCase() === "FEMALE").length;

                    // Class distribution
                    const classMap: Record<string, number> = {};
                    students.forEach(s => {
                        const cName = s.class?.name || "Unassigned";
                        classMap[cName] = (classMap[cName] || 0) + 1;
                    });

                    return {
                        campusId: campus.id,
                        campusName: campus.campusName || "Main Campus",
                        total,
                        maleCount,
                        femaleCount,
                        classes: classMap
                    };
                })
            );

            return { success: true, section, data };
        }

        if (section === "academics") {
            const data = await Promise.all(
                campuses.map(async (campus) => {
                    const currentSession = await db.academicSession.findFirst({
                        where: { schoolId: campus.id, isActive: true },
                        include: { terms: true }
                    });

                    const totalClasses = await db.class.count({ where: { schoolId: campus.id } });
                    const totalSubjects = await db.subject.count({ where: { class: { schoolId: campus.id } } });

                    return {
                        campusId: campus.id,
                        campusName: campus.campusName || "Main Campus",
                        currentSessionName: currentSession?.name || "Not Configured",
                        currentTermName: currentSession?.terms.find((t: any) => t.isActive)?.name || "None",
                        totalClasses,
                        totalSubjects
                    };
                })
            );

            return { success: true, section, data };
        }

        if (section === "cbt") {
            const data = await Promise.all(
                campuses.map(async (campus) => {
                    const totalExams = await db.exam.count({ where: { schoolId: campus.id } });
                    const activeExams = await db.exam.count({ where: { schoolId: campus.id, status: "ACTIVE" } });
                    const totalSubmissions = await db.examSubmission.count({
                        where: { exam: { schoolId: campus.id } }
                    });

                    return {
                        campusId: campus.id,
                        campusName: campus.campusName || "Main Campus",
                        totalExams,
                        activeExams,
                        totalSubmissions
                    };
                })
            );

            return { success: true, section, data };
        }

        if (section === "reports") {
            const data = await Promise.all(
                campuses.map(async (campus) => {
                    const totalScores = await db.score.count({
                        where: { term: { session: { schoolId: campus.id } } }
                    });
                    const studentCount = await db.studentProfile.count({ where: { schoolId: campus.id } });

                    return {
                        campusId: campus.id,
                        campusName: campus.campusName || "Main Campus",
                        studentCount,
                        totalScoresRecorded: totalScores
                    };
                })
            );

            return { success: true, section, data };
        }

        if (section === "staff") {
            const data = await Promise.all(
                campuses.map(async (campus) => {
                    const teachers = await db.teacherProfile.findMany({
                        where: { user: { schoolId: campus.id } },
                        include: { user: { select: { name: true, email: true } } }
                    });

                    const admins = await db.adminProfile.findMany({
                        where: { schoolId: campus.id },
                        include: { user: { select: { name: true, email: true } } }
                    });

                    return {
                        campusId: campus.id,
                        campusName: campus.campusName || "Main Campus",
                        admins: admins.map(a => ({
                            name: a.user.name,
                            email: a.user.email,
                            roleTitle: a.roleTitle,
                            isApproved: a.isApproved
                        })),
                        teachers: teachers.map(t => ({
                            name: t.user?.name || `${t.firstName} ${t.lastName}`.trim(),
                            email: t.user?.email || "N/A",
                            phone: t.phone || null
                        }))
                    };
                })
            );

            return { success: true, section, data };
        }

        return { success: false, error: "Invalid analytics section requested." };
    } catch (error: any) {
        return { success: false, error: error.message };
    }
}
