import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "text" },
        password: { label: "Password", type: "password" },
        subdomain: { label: "Subdomain", type: "text" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Missing email or password");
        }

        const identifier = credentials.email.trim();
        const subdomain = credentials.subdomain?.trim() || null;

        // ── Tenant-scoped Lookup ────────────────────────────────────────────────
        // SECURITY: Every lookup MUST be scoped to the school whose subdomain
        // the user is logging in from. This prevents a user whose account belongs
        // to School A (divinehope.schmgtportal.com) from authenticating on
        // School B's login page (province.schmgtportal.com) simply because their
        // email/admission number happens to exist in the global User table.
        //
        // If no subdomain is present (e.g. the generic /login page), we fall back
        // to a global lookup so platform admins / demo accounts still work.

        let user = null;

        if (subdomain) {
          // ── Tenant-scoped path (normal school login) ──────────────────────────
          // First: try email match, BUT only within this school's tenant.
          user = await prisma.user.findFirst({
            where: {
              email: { equals: identifier, mode: "insensitive" },
              school: { subdomain: { equals: subdomain, mode: "insensitive" } },
            },
            include: { school: true },
          });

          // Second: try admission number within this school (students only).
          if (!user) {
            const studentProfile = await prisma.studentProfile.findFirst({
              where: {
                admissionNumber: { equals: identifier, mode: "insensitive" },
                school: { subdomain: { equals: subdomain, mode: "insensitive" } },
              },
              include: { user: { include: { school: true } } },
            });
            if (studentProfile) {
              user = studentProfile.user;
            }
          }
        } else {
          // ── Global path (no subdomain — platform admin / demo login) ──────────
          // Scope: email match only (admission numbers are school-specific).
          user = await prisma.user.findFirst({
            where: { email: { equals: identifier, mode: "insensitive" } },
            include: { school: true },
          });
        }

        console.log(
          `[auth] Lookup for "${identifier}" on subdomain "${subdomain ?? "(none)"}": ` +
          `${user ? `Found (${user.role}, school: ${(user as any).school?.subdomain ?? "none"})` : "Not Found"}`
        );

        if (!user || !user.hashedPassword) {
          throw new Error("Invalid credentials");
        }

        // Verify password
        const isValid = await bcrypt.compare(credentials.password, user.hashedPassword);
        console.log(`[auth] Password match for "${identifier}": ${isValid}`);

        if (!isValid) {
          throw new Error("Invalid credentials");
        }

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          schoolId: user.schoolId,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as any).role as string;
        token.schoolId = (user as any).schoolId;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = token.id;
        (session.user as any).role = token.role;
        (session.user as any).schoolId = token.schoolId;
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
  secret: process.env.NEXTAUTH_SECRET || "fallback_secret_for_local_dev_12345",
};
