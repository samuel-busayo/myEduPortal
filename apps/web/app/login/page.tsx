import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Image from "next/image";

export default function LoginPage() {
    return (
        <div className="flex min-h-screen bg-white">
            {/* Left side: Form */}
            <div className="flex w-full flex-col justify-center px-4 sm:px-6 lg:flex-none lg:w-1/2 lg:px-20 xl:px-24">
                <div className="mx-auto w-full max-w-sm lg:w-[400px]">
                    <div className="flex flex-col">
                        <Link href="/" className="flex items-center gap-2 font-bold text-2xl tracking-tight text-primary mb-2">
                            <Image src="/Myeduportal-logo.png" alt="MyEduPortal Logo" width={40} height={40} className="object-contain" style={{ height: '40px', width: 'auto' }} />
                            <span>myEduportal</span>
                        </Link>
                        <h2 className="mt-8 text-3xl font-bold tracking-tight text-slate-900">Log In</h2>
                        <p className="mt-2 text-sm text-muted-foreground">Enter your account details to access the portal</p>
                    </div>

                    <form className="mt-8 space-y-6">
                        <div className="space-y-5">
                            <div className="space-y-2">
                                <Label htmlFor="email" className="text-slate-700">Email Address</Label>
                                <Input id="email" type="email" required placeholder="admin@school.myeduportal.app" className="h-12 bg-slate-50 border-slate-200" />
                            </div>
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <Label htmlFor="password" className="text-slate-700">Password</Label>
                                </div>
                                <Input id="password" type="password" required className="h-12 bg-slate-50 border-slate-200" />
                                <div className="flex justify-end pt-1">
                                    <Link href="#" className="text-sm font-medium text-primary hover:underline">Forgot Password?</Link>
                                </div>
                            </div>
                        </div>
                        <Button type="button" className="w-full h-12 text-base font-semibold bg-gradient-to-r from-primary to-secondary text-white shadow-md hover:shadow-lg transition-all" asChild>
                            <Link href="/admin">Login</Link>
                        </Button>
                    </form>

                    <p className="mt-10 text-center text-sm text-slate-500">
                        MyEduPortal Engine v1.0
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
