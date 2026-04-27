// import { invoke } from "@tauri-apps/api/core";

export interface Student {
  id: string;
  name: string;
  admissionNumber: string;
  schoolName: string;
  class: string;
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
    const backendUrl = "https://api.myeduportal.app/api/cbt/auth"; // Production default
    
    const response = await fetch(backendUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ subdomain, admissionNumber, pin }),
    });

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
