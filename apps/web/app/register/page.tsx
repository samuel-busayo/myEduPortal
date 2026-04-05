import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function RegisterPage() {
    return (
        <div className="flex min-h-screen bg-white">
            {/* Left side: Form */}
            <div className="flex w-full flex-col justify-center px-4 sm:px-6 lg:flex-none lg:w-1/2 lg:px-20 xl:px-24">
                <div className="mx-auto w-full max-w-md lg:w-[450px]">
                    <div className="flex flex-col">
                        <Link href="/" className="flex items-center gap-2 font-bold text-2xl tracking-tight text-primary">
                            <Image src="/Myeduportal-logo.png" alt="MyEduPortal Logo" width={36} height={36} className="object-contain" style={{ height: '36px', width: 'auto' }} />
                            <span>myEduportal</span>
                        </Link>
                        <h2 className="mt-6 text-2xl font-bold tracking-tight text-slate-900">Register Your School</h2>
                        <p className="mt-1 text-sm text-muted-foreground">Instantly provision your bespoke MyEduPortal portal</p>
                    </div>

                    <form className="mt-6 space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="schoolName" className="text-sm text-slate-700">School Name</Label>
                                <Input id="schoolName" required placeholder="e.g. Springfield High" className="h-10 bg-slate-50" />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="subdomain" className="text-sm text-slate-700">Subdomain</Label>
                                <div className="flex items-center">
                                    <Input id="subdomain" required placeholder="springfield" className="h-10 bg-slate-50 rounded-r-none border-r-0" />
                                    <span className="inline-flex h-10 items-center rounded-r-md border border-l-0 border-slate-200 bg-slate-100 px-3 text-xs text-muted-foreground whitespace-nowrap">
                                        .myeduportal.app
                                    </span>
                                </div>
                            </div>
                        </div>
                        <div className="space-y-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="adminName" className="text-sm text-slate-700">Admin Full Name</Label>
                                <Input id="adminName" required placeholder="John Doe" className="h-10 bg-slate-50" />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="email" className="text-sm text-slate-700">Admin Email</Label>
                                <Input id="email" type="email" required placeholder="john@springfield.edu" className="h-10 bg-slate-50" />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="password" className="text-sm text-slate-700">Password</Label>
                                <Input id="password" type="password" required className="h-10 bg-slate-50" />
                            </div>
                        </div>

                        <Button type="button" className="w-full h-11 text-base font-semibold bg-gradient-to-r from-primary to-secondary text-white shadow-md hover:shadow-lg transition-all mt-2" asChild>
                            <Link href="/admin">Create Portal & Login</Link>
                        </Button>
                    </form>


                </div>
            </div>

            {/* Right side: Image */}
            <div className="relative hidden w-0 flex-1 lg:block bg-slate-900">
                <img
                    className="absolute inset-0 h-full w-full object-cover"
                    src="https://images.unsplash.com/photo-1577896851231-70ef18881754?q=80&w=2000&auto=format&fit=crop"
                    alt="Students analyzing data"
                />
                <div className="absolute inset-0 bg-primary/40 mix-blend-multiply" />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/90 via-slate-900/40 to-transparent" />

                <div className="absolute bottom-16 left-16 right-16 text-white z-10 space-y-4">
                    <h2 className="text-5xl font-extrabold leading-tight">Future-Proof <br />Your Institution</h2>
                    <p className="text-xl text-slate-200 max-w-lg leading-relaxed">
                        Join hundreds of forward-thinking schools that have streamlined their administration and empowered their educators.
                    </p>
                </div>
            </div>
        </div>
    );
}
