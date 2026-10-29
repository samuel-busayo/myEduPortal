import { fetch } from "@tauri-apps/plugin-http";
import { ENDPOINTS } from "./config";

export interface Student {
  id: string;
  name: string;
  admissionNumber: string;
  schoolName: string;
  schoolId: string;
  classId: string;
  classArmId: string | null;
  class: string;
}

export interface SchoolConfig {
    subdomain: string;
    name: string;
    logoUrl?: string;
    themePrimary?: string;
}

export async function getSchoolConfig(): Promise<SchoolConfig | null> {
    try {
        const { Store } = await import("@tauri-apps/plugin-store");
        const store = await Store.load("settings.json");
        const config = await store.get<SchoolConfig>("schoolConfig");
        return config || null;
    } catch {
        return null;
    }
}

export async function saveSchoolConfig(config: SchoolConfig) {
    const { Store } = await import("@tauri-apps/plugin-store");
    const store = await Store.load("settings.json");
    await store.set("schoolConfig", config);
    await store.save();
}

export async function getStoredAuth(): Promise<{ student: Student; token: string } | null> {
  try {
    const { Store } = await import("@tauri-apps/plugin-store");
    const store = await Store.load("settings.json");
    const student = await store.get<Student>("student");
    const token = await store.get<string>("token");
    if (student && token) return { student, token };
    return null;
  } catch {
    return null;
  }
}

/**
 * Robust authentication handler for the CBT Desktop engine.
 * Communicates with the portal backend via the Tauri HTTP plugin.
 */
export async function loginStudent(
  subdomain: string,
  admissionNumber: string,
  pin: string,
  onStatus?: (status: string) => void
): Promise<{ success: boolean; student?: Student; error?: string }> {
  const cleanSubdomain = (subdomain || "").trim().toLowerCase();
  const cleanAdmission = (admissionNumber || "").trim();
  const cleanPin = (pin || "").trim();

  if (!cleanSubdomain || !cleanAdmission || !cleanPin) {
    return { success: false, error: "Please enter your admission number and PIN." };
  }

  const maxAttempts = 3;
  let lastErrorMsg = "Network connection lost.";

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      if (attempt > 1) {
        onStatus?.(`Verifying credentials (attempt ${attempt}/${maxAttempts})...`);
      } else {
        onStatus?.("Authenticating...");
      }

      const response = await fetch(ENDPOINTS.auth, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subdomain: cleanSubdomain, admissionNumber: cleanAdmission, pin: cleanPin }),
        connectTimeout: 25000,
      } as any);

      // If credentials rejected, return immediately without retrying
      if (response.status === 401 || response.status === 400) {
        const data = await response.json().catch(() => ({}));
        return { success: false, error: data.error || "Incorrect admission number or password." };
      }

      const data = await response.json();
      if (!response.ok) {
        return { success: false, error: data.error || "Authentication failed." };
      }

      const { Store } = await import("@tauri-apps/plugin-store");
      const store = await Store.load("settings.json");
      await store.set("student", data.student);
      await store.set("token", data.token);
      await store.save();

      return { success: true, student: data.student };
    } catch (error: any) {
      console.warn(`[CBT] Login attempt ${attempt} error:`, error);
      lastErrorMsg = error?.message || "Connection timed out.";
      if (attempt < maxAttempts) {
        onStatus?.("Connecting to school server (waking up cloud service)...");
        await new Promise((r) => setTimeout(r, 1500 * attempt));
      }
    }
  }

  return { success: false, error: `Connection failed: ${lastErrorMsg}. Please check your internet connection.` };
}

export async function fetchSchoolMetadata(
  subdomain: string,
  onStatus?: (status: string) => void
): Promise<{ success: boolean; config?: SchoolConfig; error?: string }> {
  const cleanSubdomain = (subdomain || "").trim().toLowerCase();
  if (!cleanSubdomain) {
    return { success: false, error: "Please enter your School ID." };
  }

  const maxAttempts = 3;
  let lastErrorMsg = "Unable to connect to server.";

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      if (attempt > 1) {
        onStatus?.(`Connecting to school portal (attempt ${attempt}/${maxAttempts})...`);
      } else {
        onStatus?.("Connecting to school portal...");
      }

      const response = await fetch(ENDPOINTS.provision(cleanSubdomain), {
        method: "GET",
        connectTimeout: 30000,
      } as any);

      // If 404, don't retry — the school genuinely doesn't exist
      if (response.status === 404) {
        return { success: false, error: `School "${cleanSubdomain}" was not found. Please verify your School ID.` };
      }

      const data = await response.json();
      if (!response.ok) {
        return { success: false, error: data.error || "School not found." };
      }

      return {
        success: true,
        config: {
          subdomain: data.subdomain,
          name: data.name,
          logoUrl: data.logoUrl,
          themePrimary: data.themePrimary,
        },
      };
    } catch (err: any) {
      console.warn(`[CBT] Provisioning attempt ${attempt} failed:`, err);
      lastErrorMsg = err?.message || "Connection timed out";
      if (attempt < maxAttempts) {
        onStatus?.("Waking up cloud service, please wait a moment...");
        await new Promise((r) => setTimeout(r, 2000 * attempt));
      }
    }
  }

  return {
    success: false,
    error: `Cloud connection failed (${lastErrorMsg}). The server may be waking up — please try again in a moment.`,
  };
}

export async function logSecurityEvent(student: Student, action: string, details: Record<string, any> = {}) {
    try {
        await fetch(ENDPOINTS.logs, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                studentId: student.id,
                studentName: student.name,
                action,
                details,
            }),
            connectTimeout: 5000,
        } as any);
    } catch (e) {
        // Fail silently so it doesn't block the actual exit action
        console.warn("Could not push security log to cloud:", e);
    }
}
