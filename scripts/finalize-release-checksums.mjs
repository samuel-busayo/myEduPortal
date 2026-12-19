import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const REPO_ROOT = path.resolve(import.meta.dirname, "..");
const DOWNLOADS_DIR = path.join(REPO_ROOT, "apps/web/public/downloads");
const SIGN_INVENTORY = "C:\\Users\\sammy_coord\\.schmgt-signing\\signing-secrets.json";
const SIGNTOOL = "C:\\Program Files (x86)\\Windows Kits\\10\\bin\\10.0.26100.0\\x64\\signtool.exe";
const APKSIGNER = "C:\\Users\\sammy_coord\\AppData\\Local\\Android\\Sdk\\build-tools\\36.0.0\\apksigner.bat";

const uniportPkg = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, "apps/uniport-app/package.json"), "utf8")
);
const cbtPkg = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, "apps/cbt-app/package.json"), "utf8")
);
const U_VER = String(uniportPkg.version).trim();
const C_VER = String(cbtPkg.version).trim();

function sha256File(filePath) {
    const hash = crypto.createHash("sha256");
    hash.update(fs.readFileSync(filePath));
    return hash.digest("hex");
}

function signWindowsBinary(filePath, pfxPath, pfxPassword) {
    if (!fs.existsSync(SIGNTOOL)) {
        throw new Error(`signtool.exe not found at ${SIGNTOOL}`);
    }
    const baseArgs = [
        "sign",
        "/f",
        pfxPath,
        "/p",
        pfxPassword,
        "/fd",
        "SHA256",
        "/d",
        "SchMgtPortal Release Installer",
        "/du",
        "https://schmgtportal.com",
    ];
    try {
        execFileSync(
            SIGNTOOL,
            [...baseArgs, "/tr", "http://timestamp.digicert.com", "/td", "SHA256", filePath],
            { stdio: "pipe" }
        );
    } catch {
        // Offline / timestamp server fallback: sign locally without RFC3161 network timestamp
        execFileSync(SIGNTOOL, [...baseArgs, filePath], { stdio: "pipe" });
    }
}

function verifyApkSignature(apkPath) {
    if (!fs.existsSync(APKSIGNER)) {
        throw new Error(`apksigner.bat not found at ${APKSIGNER}`);
    }
    const out = execFileSync("cmd.exe", ["/c", APKSIGNER, "verify", "--print-certs", apkPath], {
        encoding: "utf8",
    });
    if (/Android Debug/i.test(out)) {
        throw new Error(`APK is still signed with Android Debug key: ${apkPath}`);
    }
    return out;
}

function main() {
    if (!fs.existsSync(SIGN_INVENTORY)) {
        throw new Error(`Signing inventory missing: ${SIGN_INVENTORY}`);
    }
    const secrets = JSON.parse(fs.readFileSync(SIGN_INVENTORY, "utf8").replace(/^\uFEFF/, ""));
    const pfxPath = secrets.windows.pfxPath;
    const pfxPassword = secrets.windows.pfxPassword;

    const releaseFiles = [
        `schmgt-uniport-setup-x64-${U_VER}.exe`,
        `schmgt-uniport-setup-x86-${U_VER}.exe`,
        `schmgt-uniport-android-${U_VER}.apk`,
        `schmgtportal-cbt-setup-x64-${C_VER}.exe`,
        `schmgtportal-cbt-setup-x64-${C_VER}.msi`,
        `schmgtportal-cbt-setup-x86-${C_VER}.exe`,
        `schmgtportal-cbt-setup-x86-${C_VER}.msi`,
        `schmgtportal-cbt-android-${C_VER}.apk`,
        `genalpha-codesign.cer`,
    ];

    // Also keep synced mirror filenames used by copy-cbt-installers.bat
    const mirrorPairs = [
        [`schmgtportal-cbt-setup-x64-${C_VER}.exe`, `SchMgtPortal CBT_${C_VER}_x64-setup.exe`],
        [`schmgtportal-cbt-setup-x64-${C_VER}.msi`, `SchMgtPortal CBT_${C_VER}_x64_en-US.msi`],
        [`schmgtportal-cbt-setup-x86-${C_VER}.exe`, `SchMgtPortal CBT_${C_VER}_x86-setup.exe`],
        [`schmgtportal-cbt-setup-x86-${C_VER}.msi`, `SchMgtPortal CBT_${C_VER}_x86_en-US.msi`],
        [`schmgtportal-cbt-android-${C_VER}.apk`, `schmgtportal-cbt-android.apk`],
    ];

    const missing = releaseFiles.filter((f) => !fs.existsSync(path.join(DOWNLOADS_DIR, f)));
    if (missing.length > 0) {
        throw new Error(`Missing release artifacts in downloads/: ${missing.join(", ")}`);
    }

    // 1. Sign all Windows installers (.exe & .msi) and sync mirror copies
    for (const f of releaseFiles) {
        const fullPath = path.join(DOWNLOADS_DIR, f);
        if (/\.(exe|msi)$/i.test(f)) {
            console.log(`Signing Windows package: ${f}`);
            signWindowsBinary(fullPath, pfxPath, pfxPassword);
        } else if (/\.apk$/i.test(f)) {
            console.log(`Verifying Android release APK signature: ${f}`);
            const certOut = verifyApkSignature(fullPath);
            const subjLine = certOut
                .split(/\r?\n/)
                .find((l) => /Signer #1 certificate DN:/i.test(l));
            console.log(`  ${subjLine ? subjLine.trim() : "APK verified"}`);
        }
    }

    for (const [primary, mirror] of mirrorPairs) {
        fs.copyFileSync(path.join(DOWNLOADS_DIR, primary), path.join(DOWNLOADS_DIR, mirror));
    }

    // 2. Compute final SHA-256 digests AFTER signing
    const hashes = {};
    const lines = [];
    for (const f of releaseFiles) {
        const fullPath = path.join(DOWNLOADS_DIR, f);
        const digest = sha256File(fullPath);
        hashes[f] = digest;
        lines.push(`${digest} *${f}`);
    }

    const sumsPath = path.join(DOWNLOADS_DIR, "SHA256SUMS.txt");
    fs.writeFileSync(sumsPath, `${lines.join("\n")}\n`, "utf8");
    console.log(`\nWrote ${sumsPath}`);

    // 3. Patch apps/web/lib/uniport-releases.ts
    const uniportReleasesPath = path.join(REPO_ROOT, "apps/web/lib/uniport-releases.ts");
    let uSrc = fs.readFileSync(uniportReleasesPath, "utf8");
    uSrc = uSrc.replace(
        /checksums:\s*\{[\s\S]*?\},/,
        `checksums: {\n        x64: "${hashes[`schmgt-uniport-setup-x64-${U_VER}.exe`]}",\n        x86: "${hashes[`schmgt-uniport-setup-x86-${U_VER}.exe`]}",\n        android: "${hashes[`schmgt-uniport-android-${U_VER}.apk`]}",\n    },`
    );
    fs.writeFileSync(uniportReleasesPath, uSrc, "utf8");

    // 4. Patch apps/web/lib/cbt-releases.ts
    const cbtReleasesPath = path.join(REPO_ROOT, "apps/web/lib/cbt-releases.ts");
    let cSrc = fs.readFileSync(cbtReleasesPath, "utf8");
    cSrc = cSrc.replace(
        /checksums:\s*\{[\s\S]*?\},/,
        `checksums: {\n        x64Exe: "${hashes[`schmgtportal-cbt-setup-x64-${C_VER}.exe`]}",\n        x64Msi: "${hashes[`schmgtportal-cbt-setup-x64-${C_VER}.msi`]}",\n        x86Exe: "${hashes[`schmgtportal-cbt-setup-x86-${C_VER}.exe`]}",\n        x86Msi: "${hashes[`schmgtportal-cbt-setup-x86-${C_VER}.msi`]}",\n        android: "${hashes[`schmgtportal-cbt-android-${C_VER}.apk`]}",\n    },`
    );
    fs.writeFileSync(cbtReleasesPath, cSrc, "utf8");

    console.log("\n=== FINAL SIGNED SHA-256 CHECKSUMS ===");
    console.log(JSON.stringify(hashes, null, 2));
}

main();

