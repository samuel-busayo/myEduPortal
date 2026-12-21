import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { recordPortalActivity } from "@/lib/activity-tracker";
import { normalizeAdminPermissions } from "@/lib/admin-rbac";
import { extractRequestMeta, recordAuditLog } from "@/lib/audit-log";
import { prisma } from "@/lib/db";
import { enforceSingleTenantApprovalDeadline } from "@/lib/saas-billing-server";
import { resolveTenant } from "@/lib/tenant";
import { decryptTotpSecret, matchAndConsumeBackupCode, verifyTotpCode } from "@/lib/totp";

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "text" },
        password: { label: "Password", type: "password" },
        subdomain: { label: "Subdomain", type: "text" },
        campusId: { label: "Campus ID", type: "text" },
        controlRoomOnly: { label: "Control Room", type: "text" },
        totpCode: { label: "2FA Code", type: "text" },
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Missing email or password");
        }
        const reqMeta = extractRequestMeta(req as any);

        const identifier = credentials.email.trim();
        const subdomain = credentials.subdomain?.trim() || null;
        const requestedCampusId = (credentials as any).campusId?.trim() || null;
        const controlRoomOnly = (credentials as any).controlRoomOnly === "true";

        // ── Tenant-scoped Lookup ────────────────────────────────────────────────
        // SECURITY: Every lookup MUST be scoped to the school or school-group
        // whose subdomain the user is logging in from.
        let user: any = null;

        if (subdomain) {
          const tenant = await resolveTenant(subdomain);

          if (!tenant) {
            console.warn(`[auth] Subdomain "${subdomain}" not found in system.`);
            throw new Error("Invalid school portal subdomain");
          }

          if (tenant.type === "GROUP") {
            // Multi-Campus Group root domain login (e.g. divinehope.schmgtportal.com)
            const groupId = tenant.group.id;
            const isEmail = identifier.includes("@");

            // 1. If email, first check if user is a School Director for this group
            if (isEmail) {
              const directorUser = await prisma.user.findFirst({
                where: {
                  email: { equals: identifier, mode: "insensitive" },
                  role: "DIRECTOR",
                  directorProfile: { groupId },
                },
                include: {
                  directorProfile: true,
                  school: true,
                },
              });

              if (directorUser) {
                user = directorUser;
              }
            }

            // 2. If not a director, user must be a campus-scoped user (Admin, Teacher, Student, Parent)
            if (!user) {
              let targetCampusId = requestedCampusId;

              // If no campus was explicitly chosen:
              if (!targetCampusId) {
                if (tenant.campuses.length === 1 && tenant.campuses[0]) {
                  // Exactly one campus exists in group — implicit selection
                  targetCampusId = tenant.campuses[0].id;
                } else if (tenant.campuses.length > 1) {
                  throw new Error("Please select your campus to sign in.");
                } else {
                  throw new Error("This institution has not yet provisioned an active campus.");
                }
              }

              // Verify the target campus belongs to this group and is active
              const validCampus = tenant.campuses.find((c) => c.id === targetCampusId);
              if (!validCampus) {
                throw new Error("Invalid campus selection for this institution.");
              }

              if (isEmail) {
                // Email match within the validated campus (or across group campuses for linked Parents)
                const candidate = await prisma.user.findFirst({
                  where: { email: { equals: identifier, mode: "insensitive" } },
                  include: {
                    school: true,
                    adminProfile: true,
                    parentProfile: {
                      include: {
                        students: {
                          where: { status: "ACTIVE" },
                          select: { schoolId: true },
                        },
                      },
                    },
                  },
                });
                const isDirectCampusUser = candidate && candidate.schoolId === targetCampusId;
                const isGroupParentWithWard =
                  candidate &&
                  candidate.role === "PARENT" &&
                  candidate.school?.groupId === groupId &&
                  Boolean(
                    candidate.parentProfile?.students?.some((s) => s.schoolId === targetCampusId)
                  );
                if (isDirectCampusUser || isGroupParentWithWard) {
                  user = candidate;
                }
              } else {
                // Student admission number lookup strictly scoped to target campus
                const studentProfile = await prisma.studentProfile.findFirst({
                  where: {
                    admissionNumber: { equals: identifier, mode: "insensitive" },
                    schoolId: targetCampusId,
                  },
                  include: {
                    user: {
                      include: {
                        school: true,
                        adminProfile: true,
                      },
                    },
                  },
                });

                if (studentProfile) {
                  user = studentProfile.user;
                }
              }
            }
          } else if (tenant.type === "CAMPUS_DIRECT") {
            // Direct campus subdomain login (e.g. divinehope-lekki.schmgtportal.com)
            const campusId = tenant.school.id;
            const groupId = tenant.group?.id;

            // Check if Director logging in directly on a campus subdomain
            if (identifier.includes("@") && groupId) {
              const directorUser = await prisma.user.findFirst({
                where: {
                  email: { equals: identifier, mode: "insensitive" },
                  role: "DIRECTOR",
                  directorProfile: { groupId },
                },
                include: {
                  directorProfile: true,
                  school: true,
                },
              });
              if (directorUser) user = directorUser;
            }

            if (!user) {
              const candidate = await prisma.user.findFirst({
                where: { email: { equals: identifier, mode: "insensitive" } },
                include: {
                  school: true,
                  adminProfile: true,
                  parentProfile: {
                    include: {
                      students: {
                        where: { status: "ACTIVE" },
                        select: { schoolId: true },
                      },
                    },
                  },
                },
              });
              if (
                candidate &&
                (candidate.schoolId === campusId ||
                  (candidate.role === "PARENT" &&
                    Boolean(groupId) &&
                    candidate.school?.groupId === groupId &&
                    Boolean(
                      candidate.parentProfile?.students?.some((s) => s.schoolId === campusId)
                    )))
              ) {
                user = candidate;
              }

              if (!user) {
                const studentProfile = await prisma.studentProfile.findFirst({
                  where: {
                    admissionNumber: { equals: identifier, mode: "insensitive" },
                    schoolId: campusId,
                  },
                  include: {
                    user: {
                      include: {
                        school: true,
                        adminProfile: true,
                      },
                    },
                  },
                });
                if (studentProfile) user = studentProfile.user;
              }
            }
          } else {
            // Single-Campus School login (backward-compatible)
            user = await prisma.user.findFirst({
              where: {
                email: { equals: identifier, mode: "insensitive" },
                school: { subdomain: { equals: subdomain, mode: "insensitive" } },
              },
              include: {
                school: true,
                adminProfile: true,
              },
            });

            if (!user) {
              const studentProfile = await prisma.studentProfile.findFirst({
                where: {
                  admissionNumber: { equals: identifier, mode: "insensitive" },
                  school: { subdomain: { equals: subdomain, mode: "insensitive" } },
                },
                include: {
                  user: {
                    include: {
                      school: true,
                      adminProfile: true,
                    },
                  },
                },
              });
              if (studentProfile) {
                user = studentProfile.user;
              }
            }
          }
        } else {
          // ── Global path (no subdomain — Control Room / platform login) ─────────
          user = await prisma.user.findFirst({
            where: controlRoomOnly
              ? { email: { equals: identifier, mode: "insensitive" }, role: "SUPERADMIN" }
              : { email: { equals: identifier, mode: "insensitive" } },
            select: {
              id: true,
              name: true,
              email: true,
              hashedPassword: true,
              role: true,
              schoolId: true,
              school: {
                select: {
                  id: true,
                  subdomain: true,
                  groupId: true,
                },
              },
              adminProfile: {
                select: { isApproved: true, permissionScope: true, permissions: true },
              },
              directorProfile: {
                select: { groupId: true },
              },
            },
          });
        }

        console.log(
          `[auth] Lookup for "${identifier}" on subdomain "${subdomain ?? "(none)"}": ` +
          `${user ? `Found (${user.role}, school: ${(user as any).school?.subdomain ?? "none"})` : "Not Found"}`
        );

        if (!user || !user.hashedPassword) {
          await recordAuditLog({
            schoolId: user?.schoolId ?? null,
            actorUserId: user?.id ?? null,
            actorEmail: identifier,
            actorRole: user?.role ?? "UNKNOWN",
            action: "AUTH_LOGIN_FAILED",
            resourceType: "AUTH_SESSION",
            resourceId: user?.id ?? null,
            ...reqMeta,
            metadata: { subdomain, reason: "ACCOUNT_NOT_FOUND_OR_NO_PASSWORD" },
          });
          throw new Error("Invalid credentials");
        }

        // Verify password
        const isValid = await bcrypt.compare(credentials.password, user.hashedPassword);
        console.log(`[auth] Password match for "${identifier}": ${isValid}`);

        if (!isValid) {
          await recordAuditLog({
            schoolId: user.schoolId ?? null,
            groupId: user.directorProfile?.groupId ?? user.school?.groupId ?? null,
            actorUserId: user.id,
            actorName: user.name,
            actorEmail: user.email,
            actorRole: user.role,
            action: "AUTH_LOGIN_FAILED",
            resourceType: "AUTH_SESSION",
            resourceId: user.id,
            ...reqMeta,
            metadata: { subdomain, reason: "INVALID_PASSWORD" },
          });
          throw new Error("Invalid credentials");
        }

        // Check if Admin requires approval in multi-campus mode
        if (user.role === "ADMIN" && user.adminProfile && user.adminProfile.isApproved === false) {
          await recordAuditLog({
            schoolId: user.schoolId ?? null,
            groupId: user.school?.groupId ?? null,
            actorUserId: user.id,
            actorName: user.name,
            actorEmail: user.email,
            actorRole: user.role,
            action: "AUTH_LOGIN_FAILED",
            resourceType: "AUTH_SESSION",
            resourceId: user.id,
            ...reqMeta,
            metadata: { subdomain, reason: "PENDING_DIRECTOR_APPROVAL" },
          });
          throw new Error("Your administrator account is pending approval by the School Director.");
        }

        // Verify tenant deletion state, account termination/suspension & RFC 6238 TOTP 2FA consistently across all login paths
        const secState = await prisma.user.findUnique({
          where: { id: user.id },
          select: {
            accessStatus: true,
            tokenVersion: true,
            revokedReason: true,
            suspendedUntil: true,
            totpEnabled: true,
            totpSecretEncrypted: true,
            totpBackupCodesHash: true,
            school: {
              select: {
                deletedAt: true,
                requireAdmin2FA: true,
                group: { select: { deletedAt: true, requireAdmin2FA: true } },
              },
            },
            directorProfile: {
              select: { group: { select: { deletedAt: true, requireAdmin2FA: true } } },
            },
          },
        });

        if (
          secState?.school?.deletedAt ||
          secState?.school?.group?.deletedAt ||
          secState?.directorProfile?.group?.deletedAt
        ) {
          throw new Error("This school portal is no longer active.");
        }

        const authNow = new Date();
        if (secState?.accessStatus === "TERMINATED") {
          await recordAuditLog({
            schoolId: user.schoolId ?? null,
            groupId: user.directorProfile?.groupId ?? user.school?.groupId ?? null,
            actorUserId: user.id,
            actorName: user.name,
            actorEmail: user.email,
            actorRole: user.role,
            action: "AUTH_LOGIN_FAILED",
            resourceType: "AUTH_SESSION",
            resourceId: user.id,
            ...reqMeta,
            metadata: { subdomain, reason: "ACCOUNT_TERMINATED" },
          });
          throw new Error(
            secState.revokedReason
              ? `Your portal access has been revoked: ${secState.revokedReason}`
              : "Your portal access has been terminated by your school administrator."
          );
        }

        if (secState?.accessStatus === "SUSPENDED") {
          if (secState.suspendedUntil && secState.suspendedUntil <= authNow) {
            await prisma.user.update({
              where: { id: user.id },
              data: { accessStatus: "ACTIVE", suspendedUntil: null },
            });
          } else {
            await recordAuditLog({
              schoolId: user.schoolId ?? null,
              groupId: user.directorProfile?.groupId ?? user.school?.groupId ?? null,
              actorUserId: user.id,
              actorName: user.name,
              actorEmail: user.email,
              actorRole: user.role,
              action: "AUTH_LOGIN_FAILED",
              resourceType: "AUTH_SESSION",
              resourceId: user.id,
              ...reqMeta,
              metadata: { subdomain, reason: "ACCOUNT_SUSPENDED" },
            });
            const untilTxt = secState.suspendedUntil
              ? ` until ${secState.suspendedUntil.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`
              : "";
            throw new Error(
              secState.revokedReason
                ? `Your account is suspended${untilTxt}: ${secState.revokedReason}`
                : `Your account is suspended${untilTxt}. Please contact your school administrator.`
            );
          }
        }

        if (secState?.totpEnabled && secState.totpSecretEncrypted) {
          const submittedCode = String((credentials as any).totpCode || "").trim();
          if (!submittedCode) {
            throw new Error("TWO_FACTOR_REQUIRED");
          }
          const secret = decryptTotpSecret(secState.totpSecretEncrypted);
          const totpOk = secret ? verifyTotpCode(secret, submittedCode) : false;
          const backupResult = totpOk
            ? { matched: false, remainingHashes: secState.totpBackupCodesHash }
            : matchAndConsumeBackupCode(submittedCode, secState.totpBackupCodesHash || []);

          if (!totpOk && !backupResult.matched) {
            await recordAuditLog({
              schoolId: user.schoolId ?? null,
              groupId: user.directorProfile?.groupId ?? user.school?.groupId ?? null,
              actorUserId: user.id,
              actorName: user.name,
              actorEmail: user.email,
              actorRole: user.role,
              action: "AUTH_LOGIN_FAILED",
              resourceType: "AUTH_SESSION",
              resourceId: user.id,
              ...reqMeta,
              metadata: { subdomain, reason: "INVALID_2FA_CODE" },
            });
            throw new Error("Invalid authenticator or backup recovery code.");
          }

          if (backupResult.matched) {
            await prisma.user.update({
              where: { id: user.id },
              data: { totpBackupCodesHash: backupResult.remainingHashes },
            });
          }

          await recordAuditLog({
            schoolId: user.schoolId ?? null,
            groupId: user.directorProfile?.groupId ?? user.school?.groupId ?? null,
            actorUserId: user.id,
            actorName: user.name,
            actorEmail: user.email,
            actorRole: user.role,
            action: "AUTH_2FA_VERIFIED",
            resourceType: "AUTH_SESSION",
            resourceId: user.id,
            ...reqMeta,
            metadata: { usedBackupCode: backupResult.matched, subdomain },
          });
        }

        const mustSetup2FA =
          user.role === "ADMIN" &&
          !secState?.totpEnabled &&
          Boolean(
            secState?.school?.requireAdmin2FA || secState?.school?.group?.requireAdmin2FA
          );

        // Resolve groupId & admin RBAC scopes for token
        const userGroupId = user.directorProfile?.groupId ?? user.school?.groupId ?? null;
        const adminPermissions =
          user.role === "ADMIN"
            ? normalizeAdminPermissions(
                user.adminProfile?.permissions,
                user.adminProfile?.permissionScope
              )
            : [];
        const adminPermissionScope =
          user.role === "ADMIN"
            ? user.adminProfile?.permissionScope || adminPermissions[0] || "FULL_ADMIN"
            : null;

        // Enforce 72-hour SuperAdmin onboarding approval deadline lazily on login
        const newlyExpired = await enforceSingleTenantApprovalDeadline({
          schoolId: user.schoolId ?? null,
          groupId: userGroupId,
        });
        if (newlyExpired) {
          throw new Error(
            "Onboarding verification window (72 hours) elapsed without approval. Free trial forfeited and portal suspended."
          );
        }

        await Promise.all([
          recordPortalActivity({
            userId: user.id,
            schoolId: user.schoolId ?? null,
            groupId: userGroupId,
            platform: controlRoomOnly ? "CONTROL_ROOM" : "WEB",
          }),
          recordAuditLog({
            schoolId: user.schoolId ?? null,
            groupId: userGroupId,
            actorUserId: user.id,
            actorName: user.name,
            actorEmail: user.email,
            actorRole: user.role,
            action: "AUTH_LOGIN_SUCCESS",
            resourceType: "AUTH_SESSION",
            resourceId: user.id,
            ...reqMeta,
            metadata: {
              channel: controlRoomOnly ? "CONTROL_ROOM" : "WEB_PORTAL",
              subdomain,
            },
          }),
        ]);

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          schoolId: user.schoolId ?? null,
          groupId: userGroupId,
          tv: secState?.tokenVersion ?? 1,
          adminPermissionScope,
          adminPermissions,
          mustSetup2FA,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as any).role as string;
        token.schoolId = (user as any).schoolId ?? null;
        token.groupId = (user as any).groupId ?? null;
        token.tv = typeof (user as any).tv === "number" ? (user as any).tv : 1;
        token.adminPermissionScope = (user as any).adminPermissionScope ?? null;
        token.adminPermissions = (user as any).adminPermissions ?? [];
        token.mustSetup2FA = Boolean((user as any).mustSetup2FA);
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = token.id;
        (session.user as any).role = token.role;
        (session.user as any).schoolId = token.schoolId ?? null;
        (session.user as any).groupId = token.groupId ?? null;
        (session.user as any).tv = typeof (token as any).tv === "number" ? (token as any).tv : 1;
        (session.user as any).adminPermissionScope = token.adminPermissionScope ?? null;
        (session.user as any).adminPermissions = token.adminPermissions ?? [];
        (session.user as any).mustSetup2FA = Boolean(token.mustSetup2FA);
      }
      return session;
    },
  },
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
  },
  secret:
    process.env.NEXTAUTH_SECRET?.trim() ||
    (process.env.NODE_ENV !== "production"
      ? "schmgt-dev-only-insecure-nextauth-secret-do-not-use-in-prod"
      : undefined),
};

