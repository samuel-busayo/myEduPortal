"use client";

import React, { useState } from "react";
import {
  ArrowRight,
  Building2,
  ExternalLink,
  Globe,
  Loader2,
  LogIn,
  MonitorCheck,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SchoolLogo } from "@/components/school-logo";

interface ResolvedPortalInfo {
  subdomain: string;
  name: string;
  logoUrl: string | null;
  isMultiCampus: boolean;
  campusCount: number;
}

interface SchoolPortalFinderModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function normalizeSchoolSubdomain(raw: string): string {
  let clean = raw.trim().toLowerCase();
  clean = clean.replace(/^https?:\/\//i, "").split(/[/?#]/)[0] || "";
  clean = clean.replace(/:\d+$/, "").replace(/^www\./, "");
  clean = clean.replace(/\.(?:schmgtportal\.com|schmgtportal\.vercel\.app|schmgtportal\.app|schmgtportal\.org|localhost)$/i, "");
  if (clean.includes(".")) clean = clean.split(".")[0] || clean;
  return clean.replace(/[^a-z0-9-]/g, "");
}

function buildTenantUrl(subdomain: string, path: string): string {
  if (typeof window !== "undefined") {
    const { hostname, protocol, port } = window.location;
    if (hostname === "localhost" || hostname.endsWith(".localhost")) {
      return `${protocol}//${subdomain}.localhost${port ? `:${port}` : ""}${path}`;
    }
    const baseDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "schmgtportal.com";
    return `https://${subdomain}.${baseDomain}${path}`;
  }
  const baseDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "schmgtportal.com";
  return `https://${subdomain}.${baseDomain}${path}`;
}

export function SchoolPortalFinderModal({
  open,
  onOpenChange,
}: SchoolPortalFinderModalProps) {
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resolved, setResolved] = useState<ResolvedPortalInfo | null>(null);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSub = normalizeSchoolSubdomain(query);
    if (!cleanSub) {
      setError("Please enter your school portal ID (for example: demo or greenfield).");
      return;
    }

    setIsLoading(true);
    setError(null);
    setResolved(null);

    try {
      const res = await fetch(`/api/portal/provision/${encodeURIComponent(cleanSub)}`, {
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.subdomain) {
        setError(
          data?.error ||
            `No active school portal found for "${cleanSub}". Check your school ID and try again.`
        );
        return;
      }

      setResolved({
        subdomain: String(data.subdomain),
        name: String(data.name || cleanSub.toUpperCase()),
        logoUrl: typeof data.logoUrl === "string" ? data.logoUrl : null,
        isMultiCampus: Boolean(data.isMultiCampus),
        campusCount: Array.isArray(data.campuses) ? data.campuses.length : 0,
      });
    } catch {
      setError("Network error while looking up your school portal. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[460px] rounded-2xl border-slate-200 p-0 overflow-hidden bg-white">
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-slate-100 bg-[#FAF9F5] text-left">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-primary mb-1">
            <LogIn className="h-3.5 w-3.5" />
            <span>Returning School Access</span>
          </div>
          <DialogTitle className="text-xl font-bold text-slate-900 tracking-tight">
            Find Your School Portal
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Enter your school&apos;s portal ID or domain prefix to jump straight to your login page or Web CBT Exam Room.
          </DialogDescription>
        </DialogHeader>

        <div className="p-6 space-y-5">
          <form onSubmit={handleLookup} className="space-y-3">
            <div className="flex items-stretch">
              <div className="relative flex-1">
                <Globe className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setError(null);
                  }}
                  placeholder="e.g. royalacademy"
                  aria-label="School portal ID or subdomain"
                  className="h-11 pl-10 rounded-r-none border-r-0 bg-slate-50 focus:bg-white text-sm font-medium"
                  disabled={isLoading}
                />
              </div>
              <span className="inline-flex items-center px-3 rounded-r-md border border-l-0 border-input bg-slate-100 text-[11px] font-semibold text-slate-500 whitespace-nowrap">
                .{process.env.NEXT_PUBLIC_ROOT_DOMAIN || "schmgtportal.com"}
              </span>
            </div>

            <Button
              type="submit"
              disabled={isLoading}
              className="w-full h-11 bg-primary hover:bg-primary/90 text-white font-semibold text-sm rounded-xl"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Locating School Portal...
                </>
              ) : (
                <>
                  <Search className="h-4 w-4 mr-2" />
                  Locate Portal
                </>
              )}
            </Button>
          </form>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          {resolved && (
            <div className="rounded-xl border border-slate-200 bg-[#FAF9F5] p-4 space-y-3.5">
              <div className="flex items-center gap-3">
                <div className="shrink-0 rounded-lg bg-white border border-slate-200 p-1">
                  <SchoolLogo
                    src={resolved.logoUrl}
                    schoolName={resolved.name}
                    variant="parent"
                    className="h-10 w-10 object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">{resolved.name}</p>
                  <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                    {resolved.isMultiCampus ? (
                      <>
                        <Building2 className="h-3.5 w-3.5 text-primary" />
                        <span>Multi-Campus Institution ({resolved.campusCount} campuses)</span>
                      </>
                    ) : (
                      <span>{resolved.subdomain}.schmgtportal.com</span>
                    )}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <Button asChild className="h-10 bg-primary hover:bg-primary/90 text-white text-xs font-semibold rounded-lg">
                  <a href={buildTenantUrl(resolved.subdomain, "/login")}>
                    School Login
                    <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
                  </a>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  className="h-10 border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-lg"
                >
                  <a href={buildTenantUrl(resolved.subdomain, "/cbt-app/index.html")}>
                    <MonitorCheck className="h-3.5 w-3.5 mr-1.5 text-primary" />
                    Web CBT Room
                  </a>
                </Button>
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
            <span>Just evaluating SchMgtPortal?</span>
            <a
              href="https://demo.schmgtportal.com"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-primary hover:underline inline-flex items-center gap-1"
            >
              Open Live Demo Sandbox
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

