import Link from "next/link";
import Image from "next/image";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { LoginClientForm } from "./client-form";
import { DemoCredentialsModal } from "./demo-credentials-modal";

import { Metadata } from "next";

export const metadata: Metadata = {
    title: "Login to your Portal",
    description: "Access your school portal to manage students, classes, and academic reports.",
    alternates: {
        canonical: "/login",
    },
};

export default async function LoginPage() {
    const headersList = await headers();
    const subdomain = headersList.get("x-subdomain");
    
    let schoolName = null;
    let title = "Ready to Learn?";
    let subtitle = "Sign in to your portal to access your classes and reports.";
    let schoolLogoUrl: string | null = null;
    let themePrimary: string | null = null;
    let themeSecondary: string | null = null;

    if (subdomain) {
        // Query database to resolve school identity dynamically before paint
        const school = await prisma.school.findFirst({
            where: { 
                subdomain: { equals: subdomain, mode: "insensitive" }
            },
            select: { name: true, logoUrl: true, themePrimary: true, themeSecondary: true }
        });
        
        if (!school) {
            // Subdomain does not map to any registered school — show 404 portal page
            redirect("/portal-not-found");
        }

        schoolName = school.name;
        title = `Welcome to ${schoolName}`;
        subtitle = "Everything you need for school, just a sign-in away.";
        schoolLogoUrl = school.logoUrl;
        themePrimary = school.themePrimary;
        themeSecondary = school.themeSecondary;
    }

    const getThemeStyles = () => {
        if (!themePrimary && !themeSecondary) return null;
        const { hexToHsl } = require("@/lib/utils");
        
        let styles = "";
        if (themePrimary) styles += `--primary: ${hexToHsl(themePrimary)};\n--ring: ${hexToHsl(themePrimary)};\n`;
        if (themeSecondary) styles += `--secondary: ${hexToHsl(themeSecondary)};\n--accent: ${hexToHsl(themeSecondary)};\n`;
        
        return (
            <style dangerouslySetInnerHTML={{ __html: `
                :root {
                    ${styles}
                }
                .dark {
                    ${styles}
                }
            ` }} />
        );
    };

    return (
        <div className="h-screen w-full bg-white overflow-hidden flex">
            {getThemeStyles()}
            {subdomain === "demo" && <DemoCredentialsModal />}
            {/* Left side: Form */}
            <div className="flex w-full flex-col justify-center px-6 sm:px-12 lg:flex-none lg:w-[450px] xl:w-[500px] lg:px-12 xl:px-20 bg-white z-20 relative shadow-2xl lg:shadow-[20px_0_60px_-15px_rgba(0,0,0,0.05)]">
                <div className="mx-auto w-full max-w-sm sm:max-w-md animate-in fade-in slide-in-from-left-8 duration-700 delay-150 fill-mode-both flex flex-col items-center text-center">
                    <div className="flex flex-col items-center group mt-6 sm:mt-8 transition-all duration-500 hover:scale-105">
                        <Link href="/" className="inline-flex items-center gap-3">
                            {schoolLogoUrl ? (
                                <img src={schoolLogoUrl} alt={`${schoolName} Logo`} className="h-12 sm:h-16 w-auto object-contain drop-shadow-sm transition-transform duration-300" />
                            ) : schoolName ? (
                                <div className="flex items-center gap-3">
                                    <div className="h-10 w-10 sm:h-12 sm:w-12 rounded-xl bg-primary text-white flex items-center justify-center font-black text-xl sm:text-2xl shadow-sm">
                                        {schoolName.substring(0, 1).toUpperCase()}
                                    </div>
                                    <span className="text-lg sm:text-xl font-bold tracking-tight text-primary">{schoolName}</span>
                                </div>
                            ) : (
                                <div className="flex items-center gap-2">
                                    <img src="/schmgt_logo.png" alt="SchMgtPortal Logo" className="h-8 sm:h-10 w-auto object-contain" />
                                    <span className="text-lg sm:text-xl font-bold tracking-tight text-primary">SchMgtPortal</span>
                                </div>
                            )}
                        </Link>
                    </div>
                    
                    <div className="mt-6 sm:mt-6">
                        <h2 className="text-[19px] sm:text-[22px] font-bold text-primary tracking-tight leading-tight capitalize">
                            {title}
                        </h2>
                        <p className="mt-1 sm:mt-1 text-[11px] sm:text-[12px] font-medium text-slate-500 leading-relaxed max-w-full truncate whitespace-nowrap">
                            {subtitle}
                        </p>
                    </div>

                    <div className="py-2 w-full text-left">
                        <LoginClientForm subdomain={subdomain || ""} />
                    </div>

                    <div className="mt-4 sm:mt-4 mb-4 sm:mb-6 pt-3 sm:pt-4 border-t border-slate-100 w-full">
                        <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 capitalize tracking-[0.2em] flex items-center justify-center gap-2">
                            <span className="h-px w-6 sm:w-8 bg-slate-200" />
                            {schoolName ? `Powered by SchMgtPortal Engine V1.20` : `SchMgtPortal Engine V1.20`}
                        </p>
                    </div>
                </div>
            </div>

            {/* Right side: Image (Reverted to original) */}
            <div className="relative hidden w-0 flex-1 lg:block bg-slate-900">
                <img
                    className="absolute inset-0 h-full w-full object-cover"
                    src="/portalLogin_image.png"
                    alt="Students walking on campus"
                />
                <div className="absolute inset-0 bg-primary/60 mix-blend-multiply" />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/90 via-slate-900/40 to-transparent" />

                <div className="absolute bottom-16 left-16 right-16 text-white z-10 space-y-4">
                    <h2 className="text-5xl font-extrabold leading-tight">The Future of <br />Education, Delivered</h2>
                    <p className="text-xl text-slate-200 max-w-lg leading-relaxed">
                        Join a new era of digital-first schools using our intelligent engine to automate administration and amplify learning outcomes.
                    </p>
                </div>
            </div>
        </div>
    );
}
