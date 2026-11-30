"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";

export function MobileNavSheet() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <Button variant="ghost" size="icon" aria-label="Toggle navigation menu">
        <Menu className="h-6 w-6" />
      </Button>
    );
  }

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon">
          <Menu className="h-6 w-6" />
          <span className="sr-only">Toggle navigation menu</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="flex flex-col gap-4">
        <Link href="#features" className="text-lg font-medium hover:text-primary">
          Features
        </Link>
        <Link href="#uniport" className="text-lg font-medium hover:text-primary">
          SchMgt UniPort
        </Link>
        <Link href="#how-it-works" className="text-lg font-medium hover:text-primary">
          How it works
        </Link>
        <div className="border-t my-4"></div>

        <Button
          className="w-full bg-primary text-primary-foreground hover:bg-primary/90 shadow rounded-md"
          asChild
        >
          <Link href="/register">Get Started</Link>
        </Button>
      </SheetContent>
    </Sheet>
  );
}
