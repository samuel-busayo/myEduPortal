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

        // Step 1: Try a direct email lookup (works for all roles)
        let user = await prisma.user.findFirst({
          where: { email: { equals: identifier, mode: 'insensitive' } },
          include: { school: true }
        });

        // Step 2: If no email match, try admission number lookup scoped to the school (students only)
        if (!user) {
          const admissionWhere: any = { admissionNumber: { equals: identifier, mode: 'insensitive' } };
          // Scope to school subdomain to prevent cross-school collisions
          if (subdomain) {
            admissionWhere.school = { subdomain: { equals: subdomain, mode: 'insensitive' } };
          }
          const studentProfile = await prisma.studentProfile.findFirst({
            where: admissionWhere,
            include: {
              user: { include: { school: true } }
            }
          });
          if (studentProfile) {
            user = studentProfile.user;
          }
        }

        console.log(`[auth] Lookup for "${identifier}": ${user ? `Found (${user.role})` : "Not Found"}`);

        if (!user || !user.hashedPassword) {
          throw new Error("Invalid credentials");
        }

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
