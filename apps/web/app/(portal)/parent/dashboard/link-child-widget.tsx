"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Plus, Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { linkChildToParentSelf } from "@/app/actions/parent";

const getSubdomain = (): string => {
    if (typeof window === "undefined") return "";
    const host = window.location.hostname;
    const parts = host.split(".");
    if (parts.length > 2) {
        return parts[0] || "";
    }
    if (parts.length === 2 && parts[1] === "localhost") {
        return parts[0] || "";
    }
    return "";
};

export function LinkChildSelfWidget({ parentId }: { parentId: string }) {
    const [isOpen, setIsOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [admissionNumber, setAdmissionNumber] = useState("");

    // Verification States
    const [verifiedStudent, setVerifiedStudent] = useState<{ id: string; name: string; alreadyLinked: boolean; parentId: string | null } | null>(null);
    const [isVerifying, setIsVerifying] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleInputChange = (val: string) => {
        setAdmissionNumber(val);
        setVerifiedStudent(null);
        setError(null);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const adNum = admissionNumber.trim();
        if (!adNum) return;

        // If not verified yet, fetch student details
        if (!verifiedStudent) {
            setIsVerifying(true);
            setError(null);
            try {
                const sub = getSubdomain();
                const res = await fetch(`/api/auth/resolve-student?admissionNumber=${encodeURIComponent(adNum)}&subdomain=${encodeURIComponent(sub)}`);
                const data = await res.json();

                if (!res.ok) {
                    throw new Error(data.error || "Failed to resolve student.");
                }

                const fullName = `${data.lastName}, ${data.firstName}${data.middleName ? " " + data.middleName : ""}`.toUpperCase();
                
                setVerifiedStudent({
                    id: data.id,
                    name: fullName,
                    alreadyLinked: data.parentId !== null,
                    parentId: data.parentId
                });
            } catch (err: any) {
                setError(err.message);
                toast.error(err.message || "Failed to resolve student.");
            } finally {
                setIsVerifying(false);
            }
            return;
        }

        // If verified, proceed with child linking action
        if (verifiedStudent.alreadyLinked) {
            if (verifiedStudent.parentId === parentId) {
                toast.error("This student is already linked to your profile.");
            } else {
                toast.error("This student is already linked to another parent account.");
            }
            return;
        }

        setIsLoading(true);
        try {
            const res = await linkChildToParentSelf(adNum);
            if (res.error) throw new Error(res.error);
            toast.success("Child profile linked successfully!");
            setIsOpen(false);
            setAdmissionNumber("");
            setVerifiedStudent(null);
            setError(null);
        } catch (e: any) {
            toast.error(e.message || "Failed to link child.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => {
            setIsOpen(open);
            if (!open) {
                setAdmissionNumber("");
                setVerifiedStudent(null);
                setError(null);
            }
        }}>
            <DialogTrigger asChild>
                <Button className="bg-primary hover:bg-primary/95 text-white font-bold rounded-xl shadow-lg shadow-primary/10 active:scale-95 flex items-center gap-1.5 h-10 px-4 text-xs transition-all">
                    <Plus className="h-4 w-4" /> Link Another Child
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md bg-white rounded-3xl p-6 border-none shadow-2xl">
                <DialogHeader>
                    <DialogTitle className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
                        <UserPlus className="h-5 w-5 text-primary" /> Link Another Child
                    </DialogTitle>
                    <DialogDescription className="text-slate-500 text-xs font-semibold">
                        Enter your child's registered Admission Number to integrate them into your dashboard.
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4 py-2 text-left">
                    <div className="space-y-1.5">
                        <Label htmlFor="admissionNumber" className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Student Admission Number</Label>
                        <Input
                            id="admissionNumber"
                            value={admissionNumber}
                            onChange={(e) => handleInputChange(e.target.value)}
                            required
                            placeholder="e.g. STD/26/0000"
                            className="h-10 bg-slate-50 border-slate-200 rounded-xl focus:bg-white text-sm font-medium uppercase"
                            disabled={isLoading || isVerifying}
                        />
                    </div>

                    {verifiedStudent && (
                        <div className={`p-4 rounded-2xl border text-slate-900 animate-in fade-in zoom-in-95 duration-200 ${
                            verifiedStudent.alreadyLinked 
                                ? (verifiedStudent.parentId === parentId ? "bg-amber-50 border-amber-100" : "bg-rose-50 border-rose-100") 
                                : "bg-emerald-50 border-emerald-100"
                        }`}>
                            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Resolved Student Name</p>
                            <p className="text-sm font-black mt-1 uppercase text-left">{verifiedStudent.name}</p>
                            {verifiedStudent.alreadyLinked ? (
                                verifiedStudent.parentId === parentId ? (
                                    <p className="text-[10px] font-bold text-amber-600 mt-2 text-left">
                                        ⚠ Already linked to your profile.
                                    </p>
                                ) : (
                                    <p className="text-[10px] font-bold text-rose-600 mt-2 text-left">
                                        ⚠ Already linked to another parent account.
                                    </p>
                                )
                            ) : (
                                <p className="text-[10px] font-bold text-emerald-600 mt-2 text-left">
                                    ✓ Please confirm this is your child before linking.
                                </p>
                            )}
                        </div>
                    )}

                    {error && (
                        <p className="text-[10px] font-bold text-rose-500 mt-1 text-left">
                            {error}
                        </p>
                    )}

                    <DialogFooter className="pt-4 flex gap-2 justify-end">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => {
                                setIsOpen(false);
                                setAdmissionNumber("");
                                setVerifiedStudent(null);
                                setError(null);
                            }}
                            className="rounded-xl border-slate-200 font-bold text-slate-500 h-10 hover:bg-slate-50 active:scale-95"
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            disabled={isLoading || isVerifying || (verifiedStudent?.alreadyLinked ?? false)}
                            className="rounded-xl bg-primary hover:bg-primary/90 text-white font-bold h-10 px-6 active:scale-95 shadow-md"
                        >
                            {isVerifying ? (
                                <>
                                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> Verifying...
                                </>
                            ) : isLoading ? (
                                <>
                                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> Linking...
                                </>
                            ) : !verifiedStudent ? (
                                "Verify Student"
                            ) : (
                                "Confirm & Link"
                            )}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

