import { Building2, ClipboardCheck, FileSpreadsheet, Wifi } from "lucide-react";

const TRUST_PILLARS = [
  {
    icon: Wifi,
    value: "Cloud + Offline Sync",
    label: "Resilient Campus Delivery",
    detail: "Compose CA scores, lesson notes, and exams offline in UniPort and sync on reconnect.",
  },
  {
    icon: Building2,
    value: "Single & Multi-Campus",
    label: "Unified Governance",
    detail: "Manage standalone academies or grouped branches under one School Director view.",
  },
  {
    icon: ClipboardCheck,
    value: "CBT · CBP · CBE Engine",
    label: "Objective & Practical Suite",
    detail: "Proctored objective exams, Word/Spreadsheet/Slides practicals & installable Web CBT PWA.",
  },
  {
    icon: FileSpreadsheet,
    value: "6-Stage Cumulative Reports",
    label: "Error-Free Broadsheets",
    detail: "1st, 2nd & 3rd-term Nigerian cumulative averages with sealed batch PDF report cards.",
  },
];

export function TrustPillarsStrip() {
  return (
    <section
      aria-label="Core institutional capabilities"
      className="w-full bg-[#F5F7FA] border-y border-[#E2E8F0]"
    >
      <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E2E8F0]">
          {TRUST_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.label}
                className="py-6 sm:py-7 sm:px-6 first:sm:pl-0 last:sm:pr-0 space-y-2"
              >
                <div className="inline-flex items-center gap-2 text-[#092957]">
                  <span className="h-7 w-7 rounded-lg bg-[#FFF4CC] border border-[#F8C21A]/40 flex items-center justify-center shrink-0">
                    <Icon className="h-4 w-4 text-[#092957]" />
                  </span>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#16477F]">
                    {pillar.label}
                  </span>
                </div>
                <p className="font-[family-name:var(--font-marketing-display)] text-lg font-extrabold text-[#092957] tracking-tight">
                  {pillar.value}
                </p>
                <p className="text-xs text-[#607086] leading-relaxed">{pillar.detail}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

