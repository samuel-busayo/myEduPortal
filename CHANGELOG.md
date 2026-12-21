# Changelog — SchMgtPortal Suite

All notable releases, security improvements, and platform updates for **SchMgt UniPort** (Desktop & Android), **SchMgtPortal CBT** (Desktop, Android & Web PWA), and **SchMgtPortal Web** are documented in this file.

Published installers ship with **SHA-256 Authenticode (`.exe` / `.msi`)** or **Android v2/v3 release keystore (`.apk`)** signatures, verified SHA-256 checksums in `apps/web/public/downloads/SHA256SUMS.txt`, and public publisher certificate `genalpha-codesign.cer`.

---

## SchMgt UniPort — v0.1.2 (2026-12-21)

- **Curriculum & Scheme of Work Hub (Phases 1–3):** Delivered full Curriculum Repository (National/State/School-Adapted tags, Excel imports, private signed docs), HOD Scheme Builder with non-self-approval controls, Official Week 1 Verification (`AcademicTermCalendar`), Lesson Note linking + deviation tracking, 3-Metric Compliance Monitor, Director multi-campus oversight, offline SQLite replay (`CURRICULUM_*`), and strictly filtered Student/Parent Syllabus views.
- **Personnel Termination, Handover & Portal Access Revocation:** Enforced instant `tokenVersion` revocation across Web and UniPort, atomic Subject/Class/HOD handover, remote wipe of terminated offline workspaces/credentials, configurable `offlineAuthMaxDays` heartbeat timeout, and automatic termination of Windows/Android background notification pollers.
- **In-App Updater & Billing UX Upgrades:** Added download size, live throughput speed, ETA, and Pause/Resume support to Windows and Android in-app updates, in-app school subscription payment receipt upload & SuperAdmin verification, and highest-layer End-Session modal prioritization.
- **Signed Release & Verification:** Built and signed Windows x64/x86 Authenticode installers and slim ARM-only v2/v3 lineage-signed Android APK (`schmgt-uniport-android-0.1.2.apk`) with refreshed SHA-256 checksums.

---

## SchMgt UniPort — v0.1.1 (2026-12-20)

- **Android MediaStore Storage & Active-Term Assessment Scoping:** Fixed Android document/E-Note saving via chunked MediaStore writes and SAF fallback, defaulted Assessment Hubs & Analytics to the active term with session/term filters, removed confusing student assessment count stats, added compact Class/Arm audience chips, refined mobile Left-to-Right headers + circular spinners, and removed redundant sync buttons.

---

## SchMgt UniPort — v0.1.0 (2026-12-20)

- **Lesson Note Studio (Offline-First MVP):** Launched structured Nigerian 5-column Lesson Note Studio in UniPort with Bloom's Taxonomy helpers, KaTeX equations, A4 PDF/Word (`.docx`) exports, HOD/Admin review queues, Feature Awareness walkthrough, R8-shrunk ~12 MB ARM APK, and APK Signature Scheme v3 key-rotation lineage.

---

## SchMgt UniPort — v0.0.9 (2026-12-20)

- **CBT Session & Answer Security:** Added signed Bearer JWT authentication for CBT engine API calls and stripped `isCorrect` answer keys from student payloads in favor of server-authoritative grading.
- **NDPA Data Protection Alignment:** Switched student passports, school signatures, and notes to private tenant-scoped signed URLs and blocked student default PIN self-changes.
- **Signed Release & Verification:** Distributed Authenticode-signed Windows x64/x86 installers, release-signed Android APK (v2/v3), and updated SHA-256 verification manifests.

---

## SchMgt UniPort — v0.0.8 (2026-12-19)

### Release Security & Integrity
- **Signed Desktop & Android Binaries:** Windows `.exe` setups signed with SHA-256 Authenticode (`GenAlpha EdTech Solution LTD`); Android release APKs signed with permanent release keystore (`uniport-release.jks`, v1/v2/v3).
- **Cryptographic In-App Updater Verification:** Both Windows Rust (`download_and_install_update` via `sha2`) and Android foreground updater (`UpdateDownloadService.kt` via `MessageDigest`) verify the installer's exact SHA-256 digest before launching installation.
- **Checksums Manifest:** Added automated `SHA256SUMS.txt` generation and version API `checksums` metadata (`/api/uniport/version`).

### Features & Improvements
- **WhatsApp-Style Offline-First Architecture:** Persistent local SQLite workspace caching (`uniport_portal.db`) across all 6 user roles so navigating between previously loaded tabs opens instantaneously without re-fetching.
- **Background Delta Sync & Offline Queue Drawer:** Incremental background sync keeps local views fresh automatically; offline score edits, attendance, reports, e-notes, and user enrollments queue in SQLite and sync automatically upon reconnect via the new Sync Queue Drawer (`OfflineSyncDrawer`).
- **System Notifications (Windows Tray & Android Background):** Native background notification polling and OS tray/push alerts via Windows Toast notifications + Android `JobScheduler` and boot persistence (`UniPortBootReceiver`).
- **Unified Left-to-Right Hero Headers:** Redesigned portal and UniPort dashboard banners with consistent left-to-right alignment (`PortalHeroHeader`, `DirectorSectionHero`).
- **Teacher Subject Allocations UX:** Cleaner compact pill summary + expandable allocation drawer (`SubjectAllocationsCell`) for teachers assigned across many classes/arms.
- **Report Sheet Controls & Broadsheet Branding:** Switched Student and Parent report access to clean preview-only viewing (faster parent inspect), and upgraded Master/Normal PDF broadsheet exports with full school header branding.
- **Sanitized Error Reporting:** Replaced raw cloud storage quota errors on client uploads with user-friendly messages while forwarding diagnostics to Control Room `SystemAlert`.

---

## SchMgtPortal CBT & Web CBT PWA — v2.0.7 (2026-12-19)

> **Final Standalone Release Notice:** **SchMgtPortal CBT v2.0.7** is the **final standalone release** for Windows Desktop (`.exe` / `.msi`) and Android (`.apk`). All standalone installs now guide students cleanly to **SchMgt UniPort v0.0.8** while the browser-based **Web CBT PWA (`/cbt-app`)** remains actively supported.

### Mandatory Standalone Transition (Desktop & Android)
- **UniPort Migration Gate (`UniPortMigrationGate`):** When opened in native desktop or Android standalone mode, v2.0.7 automatically flushes any pending offline exam submissions (`SyncQueue.processQueue()`), verifies **SchMgt UniPort v0.0.8** availability/SHA-256 digests via `/api/uniport/version`, and provides 1-click **Install & Launch SchMgt UniPort** (`download_and_install_update` with `launch_uniport: true`) on Windows or direct signed `.apk` download on Android, alongside a fallback link to **Web CBT Player (`/cbt-app`)**.
- **Web CBT PWA Continues:** Running `/cbt-app` in a browser (`!isTauriRuntime()`) bypasses the transition gate and operates normally as an installable PWA.

### Release Security & Integrity
- **Signed Desktop & Android Installers:** Windows `.exe` and `.msi` packages signed with SHA-256 Authenticode (`GenAlpha EdTech Solution LTD`); Android APK signed with permanent release keystore (`cbt-release.jks`, v1/v2/v3).
- **In-App SHA-256 Verification:** Rust updater (`download_and_install_update`) enforces SHA-256 verification against `/api/cbt/version` checksums before running silent setup or launching UniPort.

### Fixes & Updates
- **Practical Upload Failover Sync:** Updated CBT `SyncQueue` attachment upload pipeline to pass `supportsBlobFailover`, signed upload headers, and unified URL extraction so CBP/CBE practical attachments upload cleanly even during storage provider failover.
- **Web CBT PWA Cache Refresh:** Bumped service worker shell cache (`schmgt-cbt-pwa-v3`) for deterministic client updates.

---

## SchMgt UniPort — v0.0.7 (2026-12-12)
- Enforced strict assessment `startAt` scheduling across UniPort, Web Portal, and CBT Exam Room (`Scheduled` vs `Active Now` vs `Closed`).
- Fixed CBP/CBE assessment authoring validation, teacher subject scoping, and sequential `A/B/C/D` option lettering under shuffle mode.
- Added Bulk Reset (`Reset All`) support for assessments and synced installers to Vercel Blob with automated pruning of prior binaries.

---

## SchMgtPortal CBT — v2.0.6 (2026-12-12)
- Launched standalone **Web CBT App (`/cbt-app`)** with installable PWA manifest, Service Worker, Remember Login, full-screen anti-cheat enforcement, and accelerated submission pipeline.
- Added seamless in-app Windows auto-updater progress UI without console window popups and fixed multi-campus logo rendering.

