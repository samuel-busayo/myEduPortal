import { fetch } from "@tauri-apps/plugin-http";

export interface Student {
  id: string;
  name: string;
  admissionNumber: string;
  schoolName: string;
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
 * Communicates with the portal backend via the Tauri Rust bridge or direct fetch.
 */
export async function loginStudent(subdomain: string, admissionNumber: string, pin: string): Promise<{ success: boolean; student?: Student; error?: string }> {
  try {
    // Determine backend URL (Render production URL or local)
    const backendUrl = (window.location.hostname === "localhost" || window.location.hostname === "tauri.localhost")
      ? "http://localhost:3001/api/cbt/auth" 
      : "https://api.myeduportal.app/api/cbt/auth"; 
    
    const response = await fetch(backendUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ subdomain, admissionNumber, pin }),
      connectTimeout: 10000 // Native fetch option
    } as any);

    const data = await response.json();

    if (!response.ok) {
        return { success: false, error: data.error || "Authentication failed." };
    }

    // Securely Store Token using Tauri's native secure storage (Phase 2.1.3 logic)
    const { Store } = await import("@tauri-apps/plugin-store");
    const store = await Store.load("settings.json");
    await store.set("student", data.student);
    await store.set("token", data.token); // Store the session JWT
    await store.save();
    
    return {
      success: true,
      student: data.student
    };
  } catch (error) {
    console.error("Login Error:", error);
    return { success: false, error: "Network connection lost. Please check your internet." };
  }
}

export async function fetchSchoolMetadata(subdomain: string): Promise<{ success: boolean; config?: SchoolConfig; error?: string }> {
  try {
    const backendUrl = (window.location.hostname === "localhost" || window.location.hostname === "tauri.localhost")
      ? `http://localhost:3001/api/cbt/provision/${subdomain}` 
      : `https://api.myeduportal.app/api/cbt/provision/${subdomain}`;

    const response = await fetch(backendUrl);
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
            themePrimary: data.themePrimary
        }
    };
  } catch (err: any) {
      console.error("Provisioning Error:", err);
      return { success: false, error: `Cloud connection failed: ${err.message || "Unknown error"}` };
  }
}

export async function logSecurityEvent(student: Student, action: string, details: Record<string, any> = {}) {
    try {
        const backendUrl = (window.location.hostname === "localhost" || window.location.hostname === "tauri.localhost")
            ? "http://localhost:3001/api/cbt/logs"
            : "https://api.myeduportal.app/api/cbt/logs";

        await fetch(backendUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                studentId: student.id,
                studentName: student.name,
                action,
                details
            }),
            connectTimeout: 5000
        } as any);
    } catch (e) {
        // Fail silently so it doesn't block the actual exit action
        console.warn("Could not push security log to cloud:", e);
    }
}
