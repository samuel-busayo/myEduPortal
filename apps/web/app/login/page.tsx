import Link from "next/link";
import Image from "next/image";
import { headers } from "next/headers";
import { prisma } from "@/lib/db";
import { LoginClientForm } from "./client-form";

export default async function LoginPage() {
    const headersList = await headers();
    const subdomain = headersList.get("x-subdomain");
    
    let schoolName = null;
    let title = "Log In";
    let subtitle = "Enter your account details to access the portal";
    let schoolLogoUrl: string | null = null;
    let themePrimary: string | null = null;
    let themeSecondary: string | null = null;

    if (subdomain) {
        // Query database to resolve school identity dynamically before paint
        const school = await prisma.school.findUnique({
            where: { subdomain },
            select: { name: true, logoUrl: true, themePrimary: true, themeSecondary: true }
        });
        
        if (school) {
            schoolName = school.name;
            title = `Log In to ${schoolName}`;
            subtitle = `Verify your credentials to access your dedicated portal`;
            schoolLogoUrl = school.logoUrl;
            themePrimary = school.themePrimary;
            themeSecondary = school.themeSecondary;
        }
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
        <div className="flex min-h-screen bg-white">
            {getThemeStyles()}
            {/* Left side: Form */}
            <div className="flex w-full flex-col justify-center px-4 sm:px-6 lg:flex-none lg:w-1/2 lg:px-20 xl:px-24">
                <div className="mx-auto w-full max-w-sm lg:w-[400px]">
                    <div className="flex flex-col">
                        <Link href="/" className="flex items-center gap-2 font-bold text-2xl tracking-tight text-primary mb-2">
                            {schoolLogoUrl ? (
                                <img src={schoolLogoUrl} alt={`${schoolName} Logo`} className="h-16 w-auto object-contain drop-shadow-sm" />
                            ) : (
                                <>
                                    <img src="/Myeduportal-logo.png" alt="MyEduPortal Logo" className="h-10 w-auto object-contain" />
                                    <span>myEduportal</span>
                                </>
                            )}
                        </Link>
                        <h2 className="mt-8 text-3xl font-bold tracking-tight text-slate-900 leading-tight">
                            {title}
                        </h2>
                        <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
                    </div>

                    <LoginClientForm />

                    <p className="mt-10 text-center text-sm text-slate-500">
                        {schoolName ? `Powered by myEduPortal Engine v1.0` : `MyEduPortal Engine v1.0`}
                    </p>
                </div>
            </div>

            {/* Right side: Image */}
            <div className="relative hidden w-0 flex-1 lg:block bg-slate-900">
                <img
                    className="absolute inset-0 h-full w-full object-cover"
                    src="https://images.unsplash.com/photo-1523050854058-8df90110c9f1?q=80&w=2000&auto=format&fit=crop"
                    alt="Students walking on campus"
                />
                <div className="absolute inset-0 bg-primary/60 mix-blend-multiply" />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/90 via-slate-900/40 to-transparent" />

                <div className="absolute bottom-16 left-16 right-16 text-white z-10 space-y-4">
                    <h2 className="text-5xl font-extrabold leading-tight">Elevate <br />Your Excellence</h2>
                    <p className="text-xl text-slate-200 max-w-lg leading-relaxed">
                        Access your courses, manage your classes, and track your academic progress all in one unified digital campus.
                    </p>
                </div>
            </div>
        </div>
    );
}
