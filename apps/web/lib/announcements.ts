export type AnnouncementTarget =
  | "CLASS_TEACHERS"
  | "TEACHERS"
  | "STUDENTS"
  | "PARENTS";

export interface AnnouncementAttachment {
  fileUrl: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
}

export interface ParsedAnnouncementPayload {
  body: string;
  targets: AnnouncementTarget[];
  attachment: AnnouncementAttachment | null;
  senderName: string;
}

export interface FormattedAnnouncement {
  id: string;
  title: string;
  body: string;
  targets: AnnouncementTarget[];
  attachment: AnnouncementAttachment | null;
  senderName: string;
  createdAt: string;
  readCount?: number;
}

export const ANNOUNCEMENT_TARGET_OPTIONS: {
  id: AnnouncementTarget;
  label: string;
  shortLabel: string;
  description: string;
  badgeClass: string;
}[] = [
  {
    id: "CLASS_TEACHERS",
    label: "Class Teachers",
    shortLabel: "Class Teachers",
    description: "Form & class teachers managing class arms and report sheets",
    badgeClass: "bg-indigo-50 text-indigo-800 border-indigo-200",
  },
  {
    id: "TEACHERS",
    label: "Subject Teachers",
    shortLabel: "Teachers",
    description: "Academic staff teaching subjects across classes",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  {
    id: "STUDENTS",
    label: "Students",
    shortLabel: "Students",
    description: "All active enrolled students in the school portal",
    badgeClass: "bg-blue-50 text-blue-800 border-blue-200",
  },
  {
    id: "PARENTS",
    label: "Parents & Guardians",
    shortLabel: "Parents",
    description: "Registered parents and guardians on the parent portal",
    badgeClass: "bg-purple-50 text-purple-800 border-purple-200",
  },
];

export const MAX_ANNOUNCEMENT_FILE_BYTES = 20 * 1024 * 1024; // 20 MB

export function serializeAnnouncementContent(payload: ParsedAnnouncementPayload): string {
  return JSON.stringify({
    __announcementV2: true,
    body: payload.body || "",
    targets:
      Array.isArray(payload.targets) && payload.targets.length > 0
        ? payload.targets
        : ["PARENTS"],
    attachment: payload.attachment || null,
    senderName: payload.senderName || "School Administration",
  });
}

export function parseAnnouncementContent(rawContent: string): ParsedAnnouncementPayload {
  if (!rawContent) {
    return {
      body: "",
      targets: ["PARENTS"],
      attachment: null,
      senderName: "School Administration",
    };
  }

  const trimmed = rawContent.trim();
  if (trimmed.startsWith("{") && trimmed.includes('"__announcementV2"')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && parsed.__announcementV2) {
        const validTargets: AnnouncementTarget[] = Array.isArray(parsed.targets)
          ? parsed.targets.filter((t: string) =>
              ["CLASS_TEACHERS", "TEACHERS", "STUDENTS", "PARENTS"].includes(t)
            )
          : ["PARENTS"];
        return {
          body: typeof parsed.body === "string" ? parsed.body : "",
          targets: validTargets.length > 0 ? validTargets : ["PARENTS"],
          attachment:
            parsed.attachment &&
            typeof parsed.attachment.fileUrl === "string" &&
            typeof parsed.attachment.fileName === "string"
              ? {
                  fileUrl: parsed.attachment.fileUrl,
                  fileName: parsed.attachment.fileName,
                  fileSize: Number(parsed.attachment.fileSize || 0),
                  mimeType:
                    typeof parsed.attachment.mimeType === "string"
                      ? parsed.attachment.mimeType
                      : "application/octet-stream",
                }
              : null,
          senderName:
            typeof parsed.senderName === "string" && parsed.senderName.trim()
              ? parsed.senderName.trim()
              : "School Administration",
        };
      }
    } catch {
      // Fall through to legacy plain-text handling
    }
  }

  return {
    body: rawContent,
    targets: ["PARENTS"],
    attachment: null,
    senderName: "School Administration",
  };
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

