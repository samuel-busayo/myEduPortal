"use client";

import React, { useState, useEffect } from "react";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Copy, Check, ShieldCheck, UserCircle, GraduationCap } from "lucide-react";

export function DemoCredentialsModal() {
    const [isOpen, setIsOpen] = useState(false);
    const [copiedField, setCopiedField] = useState<string | null>(null);

    useEffect(() => {
        // Automatically open the demo credentials modal on arrival
        setIsOpen(true);
    }, []);

    const copyToClipboard = (text: string, field: string) => {
        navigator.clipboard.writeText(text);
        setCopiedField(field);
        setTimeout(() => setCopiedField(null), 2000);
    };

    const credentials = [
        {
            role: "School Admin",
            icon: <ShieldCheck className="h-5 w-5 text-blue-500" />,
            email: "admin@demo.com",
            password: "password123",
            description: "Access full administrative controls."
        },
        {
            role: "Teacher",
            icon: <UserCircle className="h-5 w-5 text-emerald-500" />,
            email: "teacher@demo.com",
            password: "password123",
            description: "Manage specific subjects and upload scores."
        },
        {
            role: "Class Teacher",
            icon: <UserCircle className="h-5 w-5 text-indigo-500" />,
            email: "classteacher@demo.com",
            password: "password123",
            description: "Oversee a class, attendance, and reports."
        },
        {
            role: "Student",
            icon: <GraduationCap className="h-5 w-5 text-amber-500" />,
            email: "student@demo.com",
            password: "password123",
            description: "View results and student profile."
        }
    ];

    return (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogContent className="sm:max-w-[450px] h-[90vh] rounded-2xl border-none shadow-2xl p-0 overflow-hidden bg-white flex flex-col">
                <div className="bg-primary p-6 text-white text-center shrink-0">
                    <DialogHeader className="space-y-1">
                        <DialogTitle className="text-2xl font-bold tracking-tight text-white flex items-center justify-center gap-2">
                             Demo Credentials
                        </DialogTitle>
                        <DialogDescription className="text-blue-100 font-medium">
                            Use these mock accounts to explore the portal features.
                        </DialogDescription>
                    </DialogHeader>
                </div>

                <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
                    {credentials.map((cred) => (
                        <div key={cred.role} className="space-y-3 p-4 rounded-xl bg-slate-50 border border-slate-100 transition-all hover:shadow-md hover:bg-white group">
                            <div className="flex items-center gap-3">
                                {cred.icon}
                                <div>
                                    <h4 className="text-sm font-bold text-slate-900">{cred.role}</h4>
                                    <p className="text-[10px] text-slate-500 font-medium">{cred.description}</p>
                                </div>
                            </div>
                            
                            <div className="grid grid-cols-1 gap-2">
                                <div className="flex items-center justify-between bg-white border border-slate-200 rounded-lg px-3 py-1.5 transition-all hover:border-primary/20">
                                    <span className="text-[11px] font-medium text-slate-400 uppercase tracking-widest mr-2">Email</span>
                                    <div className="flex items-center gap-2 overflow-hidden flex-1">
                                        <code className="text-xs font-bold text-slate-700 truncate lowercase">{cred.email}</code>
                                    </div>
                                    <Button 
                                        variant="ghost" 
                                        size="icon" 
                                        className="h-7 w-7 text-slate-400 hover:text-primary shrink-0" 
                                        onClick={() => copyToClipboard(cred.email, `${cred.role}-email`)}
                                    >
                                        {copiedField === `${cred.role}-email` ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                                    </Button>
                                </div>

                                <div className="flex items-center justify-between bg-white border border-slate-200 rounded-lg px-3 py-1.5 transition-all hover:border-primary/20">
                                    <span className="text-[11px] font-medium text-slate-400 uppercase tracking-widest mr-2">Pass</span>
                                    <div className="flex items-center gap-2 overflow-hidden flex-1">
                                        <code className="text-xs font-bold text-slate-700 truncate">{cred.password}</code>
                                    </div>
                                    <Button 
                                        variant="ghost" 
                                        size="icon" 
                                        className="h-7 w-7 text-slate-400 hover:text-primary shrink-0" 
                                        onClick={() => copyToClipboard(cred.password, `${cred.role}-pass`)}
                                    >
                                        {copiedField === `${cred.role}-pass` ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                                    </Button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
                
                <div className="p-6 pt-0 mt-auto shrink-0">
                    <Button 
                        onClick={() => setIsOpen(false)} 
                        className="w-full bg-primary hover:bg-primary/90 text-white font-bold py-6 rounded-xl shadow-lg shadow-primary/20 active:scale-[0.98] transition-all"
                    >
                        Got it, let's explore!
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
