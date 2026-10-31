"use client";

import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Sidebar } from "./sidebar";
import { Menu } from "lucide-react";
import { Button } from "./ui/button";

export function MobileSidebar({ role, schoolLogoUrl }: { role: "admin" | "director" | "teacher" | "student" | "super" | "class-teacher" | "guest" | "parent" | string, schoolLogoUrl?: string | null }) {
    return (
        <Sheet>
            <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="md:hidden">
                    <Menu className="h-5 w-5" />
                    <span className="sr-only">Toggle navigation menu</span>
                </Button>
            </SheetTrigger>
            <SheetContent side="left" className="p-0 w-64 bg-primary border-r-0">
                <div className="h-full [&>div]:w-full [&>div>button]:hidden">
                    <Sidebar role={role} schoolLogoUrl={schoolLogoUrl} />
                </div>
            </SheetContent>
        </Sheet>
    );
}
