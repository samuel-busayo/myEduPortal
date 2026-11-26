import Link from "next/link";
import Image from "next/image";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { resolveTenantCached } from "@/lib/tenant";
import { hexToHsl } from "@/lib/utils";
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
    let campuses: Array<{ id: string; name: string; campusName: string | null }> = [];
    let fixedCampusId: string | null = null;

    if (subdomain) {
        const tenant = await resolveTenantCached(subdomain);

        if (!tenant) {
            redirect("/portal-not-found");
        }

        if (tenant.type === "GROUP") {
            schoolName = tenant.group.name;
            title = `Welcome to ${schoolName}`;
            subtitle = "Institutional Gateway — sign in to your campus workspace.";
            schoolLogoUrl = tenant.group.logoUrl;
            themePrimary = tenant.group.themePrimary;
            themeSecondary = tenant.group.themeSecondary;
            campuses = tenant.campuses.map(c => ({
                id: c.id,
                name: c.name,
                campusName: c.campusName
            }));
        } else if (tenant.type === "CAMPUS_DIRECT") {
            const sch = tenant.school;
            const grp = tenant.group;
            schoolName = sch.campusName ? `${grp?.name || sch.name} — ${sch.campusName}` : sch.name;
            title = `Welcome to ${schoolName}`;
            subtitle = "Everything you need for school, just a sign-in away.";
            schoolLogoUrl = sch.logoUrl || grp?.logoUrl || null;
            themePrimary = sch.themePrimary || grp?.themePrimary || null;
            themeSecondary = sch.themeSecondary || grp?.themeSecondary || null;
            fixedCampusId = sch.id;
        } else {
            const sch = tenant.school;
            schoolName = sch.name;
            title = `Welcome to ${schoolName}`;
            subtitle = "Everything you need for school, just a sign-in away.";
            schoolLogoUrl = sch.logoUrl;
            themePrimary = sch.themePrimary;
            themeSecondary = sch.themeSecondary;
        }
    }

    const getThemeStyles = () => {
        if (!themePrimary && !themeSecondary) return null;
        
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

            {/* JSON-LD: Rich structured data for the demo subdomain — helps GEO/AI crawlers */}
            {subdomain === "demo" && (
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{
                        __html: JSON.stringify({
                            "@context": "https://schema.org",
                            "@graph": [
                                {
                                    "@type": "WebPage",
                                    "@id": "https://demo.schmgtportal.com/login",
                                    "url": "https://demo.schmgtportal.com/login",
                                    "name": "SchMgtPortal Live Demo — School Management System",
                                    "description": "A fully functional live demo of SchMgtPortal, the instant school management platform by GenAlpha EdTech Solution LTD. Explore the Admin, Teacher, and Student dashboards with pre-loaded sample data — no registration required.",
                                    "inLanguage": "en-US",
                                    "isPartOf": { "@id": "https://schmgtportal.com" },
                                    "about": {
                                        "@type": "SoftwareApplication",
                                        "name": "SchMgtPortal",
                                        "applicationCategory": "EducationalApplication",
                                        "operatingSystem": "Web",
                                        "description": "SchMgtPortal is a SaaS school management platform that instantly provisions private, branded portals for schools. Features include student and teacher management, automated digital report sheet generation (PDF), and a downloadable offline-capable CBT (Computer-Based Test) desktop application for secure exam sessions.",
                                        "featureList": [
                                            "Instant school portal provisioning (subdomain-based multi-tenancy)",
                                            "Role-based access: Admin, Teacher, Student",
                                            "Student enrollment and profile management",
                                            "Teacher onboarding and subject assignment",
                                            "Automated digital report sheet generation with PDF export",
                                            "CA (Continuous Assessment) and Exam score uploads via spreadsheet",
                                            "CBT (Computer-Based Test) exam engine — offline-capable desktop app",
                                            "School branding: custom logo and theme colours per portal",
                                            "e-Notes management for teachers"
                                        ],
                                        "offers": {
                                            "@type": "Offer",
                                            "price": "0",
                                            "priceCurrency": "NGN",
                                            "description": "Free 1-month trial for all registered schools. Per-term billing based on number of active students thereafter."
                                        },
                                        "creator": {
                                            "@type": "Organization",
                                            "name": "GenAlpha EdTech Solution LTD",
                                            "url": "https://schmgtportal.com",
                                            "contactPoint": {
                                                "@type": "ContactPoint",
                                                "email": "genalphaedtechltd@gmail.com",
                                                "contactType": "customer support"
                                            }
                                        }
                                    }
                                },
                                {
                                    "@type": "HowTo",
                                    "name": "How to explore the SchMgtPortal demo",
                                    "description": "Use any of the following demo credentials to log into the live SchMgtPortal demo portal and explore the platform as an Admin, Teacher, or Student.",
                                    "step": [
                                        {
                                            "@type": "HowToStep",
                                            "position": 1,
                                            "name": "Login as School Admin (Principal)",
                                            "text": "Enter email: admin@demo.com and password: Demo@1234. You will access the full school management dashboard including student management, teacher management, report generation, and settings."
                                        },
                                        {
                                            "@type": "HowToStep",
                                            "position": 2,
                                            "name": "Login as Teacher",
                                            "text": "Enter email: teacher@demo.com and password: Demo@1234. You will access the teacher dashboard for uploading CA and exam scores, managing e-Notes, and viewing CBT results."
                                        },
                                        {
                                            "@type": "HowToStep",
                                            "position": 3,
                                            "name": "Login as Student",
                                            "text": "Enter a student admission number and password: Demo@1234. You will access the student portal to view grades, download report sheets as PDF, and participate in CBT exams."
                                        },
                                        {
                                            "@type": "HowToStep",
                                            "position": 4,
                                            "name": "Register your own school",
                                            "text": "Visit https://schmgtportal.com/register to instantly provision your own private school portal with a free 1-month trial. No technical setup required."
                                        }
                                    ]
                                }
                            ]
                        })
                    }}
                />
            )}

            {/* Left side: Form */}
            <div className="flex w-full flex-col justify-center px-6 sm:px-12 lg:flex-none lg:w-[450px] xl:w-[500px] lg:px-12 xl:px-20 bg-white z-20 relative shadow-2xl lg:shadow-[20px_0_60px_-15px_rgba(0,0,0,0.05)]">
                <div className="mx-auto w-full max-w-sm sm:max-w-md flex flex-col items-center text-center">
                    <div className="flex flex-col items-center group mt-6 sm:mt-8 transition-transform duration-300 hover:scale-105">
                        <Link href="/" className="inline-flex items-center gap-3">
                            {schoolLogoUrl ? (
                                <img src={schoolLogoUrl} alt={`${schoolName} Logo`} width={64} height={64} className="h-12 sm:h-16 w-auto object-contain drop-shadow-sm transition-transform duration-300" decoding="async" />
                            ) : schoolName ? (
                                <div className="flex items-center gap-3">
                                    <div className="h-10 w-10 sm:h-12 sm:w-12 rounded-xl bg-primary text-white flex items-center justify-center font-black text-xl sm:text-2xl shadow-sm">
                                        {schoolName.substring(0, 1).toUpperCase()}
                                    </div>
                                    <span className="text-lg sm:text-xl font-bold tracking-tight text-primary">{schoolName}</span>
                                </div>
                            ) : (
                                <div className="flex items-center gap-2">
                                    <Image src="/schmgt_logo.png" alt="SchMgtPortal Logo" width={40} height={40} priority className="h-8 sm:h-10 w-auto object-contain" />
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
                        <LoginClientForm 
                            subdomain={subdomain || ""} 
                            campuses={campuses}
                            fixedCampusId={fixedCampusId || undefined}
                        />
                    </div>

                    <div className="mt-4 sm:mt-4 mb-4 sm:mb-6 pt-3 sm:pt-4 border-t border-slate-100 w-full">
                        <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 capitalize tracking-[0.2em] flex items-center justify-center gap-2">
                            <span className="h-px w-6 sm:w-8 bg-slate-200" />
                            {schoolName ? `Powered by SchMgtPortal Engine v2.0` : `SchMgtPortal Engine v2.0`}
                        </p>
                    </div>
                </div>
            </div>

            {/* Right side: Image (optimized WebP) */}
            <div className="relative hidden w-0 flex-1 lg:block bg-slate-900">
                <Image
                    fill
                    sizes="(min-width: 1280px) calc(100vw - 500px), (min-width: 1024px) calc(100vw - 450px), 1px"
                    className="object-cover"
                    src="/portalLogin_image.webp"
                    alt="Students walking on campus"
                    loading="eager"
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
