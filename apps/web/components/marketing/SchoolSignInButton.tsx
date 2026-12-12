"use client";

import React, { useState } from "react";
import { LogIn } from "lucide-react";
import { SchoolPortalFinderModal } from "./SchoolPortalFinderModal";
import { cn } from "@/lib/utils";

interface SchoolSignInButtonProps {
  label?: string;
  className?: string;
  variant?: "inline" | "pill";
}

export function SchoolSignInButton({
  label = "Already registered? Find your school portal sign-in →",
  className,
  variant = "inline",
}: SchoolSignInButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          variant === "pill"
            ? "inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
            : "inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-primary hover:text-primary/80 underline underline-offset-4 decoration-slate-300 hover:decoration-primary transition-colors cursor-pointer",
          className
        )}
      >
        {variant === "pill" && <LogIn className="h-4 w-4 text-primary" />}
        <span>{label}</span>
      </button>

      <SchoolPortalFinderModal open={open} onOpenChange={setOpen} />
    </>
  );
}

