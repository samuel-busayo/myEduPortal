"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { addTeacher } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, CheckCircle2, AlertCircle, Mail, ArrowRight } from "lucide-react";
import Link from "next/link";

export function TeacherRegistrationForm() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [successData, setSuccessData] = useState<{ email: string; teacherProfileId: string } | null>(null);

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setLoading(true);
        setError(null);

        const formData = new FormData(e.currentTarget);
        const submittedEmail = String(formData.get("email") || "").trim();

        try {
            const res = await addTeacher(formData);

            if (res?.error) {
                setError(res.error);
                setLoading(false);
            } else if (res?.success) {
                setSuccessData({
                    email: submittedEmail,
                    teacherProfileId: res.teacherProfileId!
                });
                setLoading(false);
            }
        } catch (err: any) {
            setError("Something went wrong. Please try again.");
            setLoading(false);
        }
    }

    if (successData) {
        return (
            <div className="flex flex-col items-center justify-center p-8 text-center animate-in fade-in zoom-in duration-500">
                <div className="h-16 w-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mb-6">
                    <CheckCircle2 className="h-8 w-8" />
                </div>
                <h2 className="text-2xl font-extrabold text-slate-900 mb-2">Teacher Created Successfully!</h2>
                <p className="text-slate-500 max-w-md mb-8">
                    A secure one-time password setup link has been emailed to this teacher so they can choose their own private password (expires in 72 hours).
                </p>

                <div className="w-full max-w-sm bg-slate-50 border border-slate-200 rounded-2xl p-6 mb-8 relative group">
                    <Label className="text-[10px] uppercase tracking-widest font-bold text-slate-400 mb-2 block">Activation Email Sent To</Label>
                    <div className="flex items-center justify-center gap-2 text-primary font-mono font-bold text-sm break-all">
                        <Mail className="h-4 w-4 shrink-0" />
                        <span>{successData.email}</span>
                    </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 w-full max-w-sm">
                    <Button
                        asChild
                        className="flex-1 bg-primary text-white hover:bg-primary/95 h-12 rounded-xl font-bold gap-2 shadow-lg shadow-primary/20"
                    >
                        <Link href={`/admin/teachers/${successData.teacherProfileId}/assignments`}>
                            Assign Now <ArrowRight className="h-4 w-4" />
                        </Link>
                    </Button>
                    <Button
                        variant="outline"
                        asChild
                        className="flex-1 h-12 rounded-xl font-bold border-slate-200"
                    >
                        <Link href="/admin/teachers">Back to List</Link>
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-8">
            {error && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 p-4 rounded-xl flex items-start gap-3 animate-in fade-in">
                    <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                    <span className="font-medium text-sm">{error}</span>
                </div>
            )}

            <div className="space-y-6">
                <div className="grid gap-6 md:grid-cols-2">
                    <div className="space-y-2">
                        <Label htmlFor="firstName" className="text-slate-700 font-bold text-sm">First Name</Label>
                        <Input id="firstName" name="firstName" required placeholder="e.g. Samuel" className="h-12 bg-slate-50/50 border-slate-200" />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="lastName" className="text-slate-700 font-bold text-sm">Last Name</Label>
                        <Input id="lastName" name="lastName" required placeholder="e.g. Adeyemi" className="h-12 bg-slate-50/50 border-slate-200" />
                    </div>
                </div>

                <div className="grid gap-6 md:grid-cols-2">
                    <div className="space-y-2">
                        <Label htmlFor="email" className="text-slate-700 font-bold text-sm">Email Address</Label>
                        <Input id="email" name="email" type="email" required placeholder="s.adeyemi@school.com" className="h-12 bg-slate-50/50 border-slate-200" />
                        <p className="text-[10px] text-slate-400 font-medium italic">This will be the username for logging in.</p>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="phone" className="text-slate-700 font-bold text-sm">Phone Number</Label>
                        <Input id="phone" name="phone" required placeholder="e.g. 08123456789" className="h-12 bg-slate-50/50 border-slate-200" />
                    </div>
                </div>

                <div className="grid gap-6 md:grid-cols-2">
                    <div className="space-y-2">
                        <Label htmlFor="gender" className="text-slate-700 font-bold text-sm">Gender (Optional)</Label>
                        <Select name="gender">
                            <SelectTrigger className="h-12 bg-slate-50/50 border-slate-200">
                                <SelectValue placeholder="Select gender" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="MALE">Male</SelectItem>
                                <SelectItem value="FEMALE">Female</SelectItem>
                                <SelectItem value="OTHER">Other</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                <div className="space-y-2">
                    <Label htmlFor="address" className="text-slate-700 font-bold text-sm">Residential Address (Optional)</Label>
                    <Textarea id="address" name="address" placeholder="Enter teacher's home address..." className="min-h-[100px] bg-slate-50/50 border-slate-200 resize-none" />
                </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-6 border-t border-slate-100">
                <Button type="button" variant="ghost" asChild className="font-bold text-slate-500">
                    <Link href="/admin/teachers">Cancel</Link>
                </Button>
                <Button
                    type="submit"
                    disabled={loading}
                    className="bg-primary text-white hover:bg-primary/95 h-12 px-10 rounded-xl font-bold shadow-lg shadow-primary/20 transition-all active:scale-95"
                >
                    {loading ? (
                        <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Creating...
                        </>
                    ) : (
                        "Create Teacher"
                    )}
                </Button>
            </div>
        </form>
    );
}
