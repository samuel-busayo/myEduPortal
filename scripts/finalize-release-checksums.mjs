import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const REPO_ROOT = path.resolve(import.meta.dirname, "..");
const DOWNLOADS_DIR = path.join(REPO_ROOT, "apps/web/public/downloads");
const SIGN_INVENTORY = "C:\\Users\\sammy_coord\\.schmgt-signing\\signing-secrets.json";
const UNIPORT_LINEAGE = "C:\\Users\\sammy_coord\\.schmgt-signing\\uniport-debug-to-release.lineage";
const DEBUG_KEYSTORE = path.join(os.homedir(), ".android", "debug.keystore");
const SIGNTOOL = "C:\\Program Files (x86)\\Windows Kits\\10\\bin\\10.0.26100.0\\x64\\signtool.exe";
const BUILD_TOOLS_DIR = "C:\\Users\\sammy_coord\\AppData\\Local\\Android\\Sdk\\build-tools\\36.0.0";
const APKSIGNER = path.join(BUILD_TOOLS_DIR, "apksigner.bat");
const ZIPALIGN = path.join(BUILD_TOOLS_DIR, "zipalign.exe");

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

function verifyApkSignature(apkPath, options = {}) {
    if (!fs.existsSync(APKSIGNER)) {
        throw new Error(`apksigner.bat not found at ${APKSIGNER}`);
    }
    const out = execFileSync("cmd.exe", ["/c", APKSIGNER, "verify", "--verbose", "--print-certs", apkPath], {
        encoding: "utf8",
    });
    if (/Android Debug/i.test(out)) {
        throw new Error(`APK active signer is still Android Debug: ${apkPath}`);
    }
    if (options.expectLineageCompat) {
        execFileSync(
            "cmd.exe",
            ["/c", APKSIGNER, "verify", "--min-sdk-version", "24", "--max-sdk-version", "27", apkPath],
            { stdio: "pipe" }
        );
        execFileSync("cmd.exe", ["/c", APKSIGNER, "verify", "--min-sdk-version", "28", apkPath], {
            stdio: "pipe",
        });
        if (fs.existsSync(ZIPALIGN)) {
            execFileSync(ZIPALIGN, ["-c", "-P", "16", "4", apkPath], { stdio: "pipe" });
        }
    }
    return out;
}

/**
 * Ensure an official APK Signature Scheme v3 lineage delegating trust from the legacy
 * local debug keystore (used through UniPort v0.0.7) to `uniport-release.jks`, then
 * zipalign and sign `schmgt-uniport-android-*.apk` so both clean installs and in-place
 * updates from debug-signed (`<=0.0.7`) and release-signed (`0.0.8+`) builds succeed.
 */
function signUniportApkWithLineage(apkPath, uniportCfg) {
    if (!uniportCfg?.keystore || !fs.existsSync(uniportCfg.keystore)) {
        throw new Error(`UniPort release keystore missing: ${uniportCfg?.keystore}`);
    }
    if (!fs.existsSync(DEBUG_KEYSTORE)) {
        throw new Error(`Legacy Android debug keystore missing for lineage rotation: ${DEBUG_KEYSTORE}`);
    }
    if (!fs.existsSync(ZIPALIGN)) {
        throw new Error(`zipalign.exe not found at ${ZIPALIGN}`);
    }
    if (!fs.existsSync(UNIPORT_LINEAGE)) {
        execFileSync(
            "cmd.exe",
            [
                "/c",
                APKSIGNER,
                "rotate",
                "--out",
                UNIPORT_LINEAGE,
                "--old-signer",
                "--ks",
                DEBUG_KEYSTORE,
                "--ks-key-alias",
                "androiddebugkey",
                "--ks-pass",
                "pass:android",
                "--key-pass",
                "pass:android",
                "--set-installed-data",
                "true",
                "--set-shared-uid",
                "true",
                "--set-permission",
                "true",
                "--set-rollback",
                "false",
                "--set-auth",
                "true",
                "--new-signer",
                "--ks",
                uniportCfg.keystore,
                "--ks-key-alias",
                uniportCfg.alias,
                "--ks-pass",
                `pass:${uniportCfg.storePassword}`,
                "--key-pass",
                `pass:${uniportCfg.keyPassword}`,
            ],
            { stdio: "pipe" }
        );
    }

    const alignedTmp = `${apkPath}.aligned.tmp`;
    if (fs.existsSync(alignedTmp)) fs.unlinkSync(alignedTmp);
    execFileSync(ZIPALIGN, ["-f", "-P", "16", "4", apkPath, alignedTmp], { stdio: "pipe" });
    fs.renameSync(alignedTmp, apkPath);

    execFileSync(
        "cmd.exe",
        [
            "/c",
            APKSIGNER,
            "sign",
            "--v1-signing-enabled",
            "true",
            "--v2-signing-enabled",
            "true",
            "--v3-signing-enabled",
            "true",
            "--v4-signing-enabled",
            "false",
            "--rotation-min-sdk-version",
            "28",
            "--lineage",
            UNIPORT_LINEAGE,
            "--ks",
            DEBUG_KEYSTORE,
            "--ks-key-alias",
            "androiddebugkey",
            "--ks-pass",
            "pass:android",
            "--key-pass",
            "pass:android",
            "--next-signer",
            "--ks",
            uniportCfg.keystore,
            "--ks-key-alias",
            uniportCfg.alias,
            "--ks-pass",
            `pass:${uniportCfg.storePassword}`,
            "--key-pass",
            `pass:${uniportCfg.keyPassword}`,
            apkPath,
        ],
        { stdio: "pipe" }
    );
}

function main() {
    if (!fs.existsSync(SIGN_INVENTORY)) {
        throw new Error(`Signing inventory missing: ${SIGN_INVENTORY}`);
    }
    const onlyApk = process.argv.includes("--only-apk");
    const secrets = JSON.parse(fs.readFileSync(SIGN_INVENTORY, "utf8").replace(/^\uFEFF/, ""));
    const pfxPath = secrets.windows.pfxPath;
    const pfxPassword = secrets.windows.pfxPassword;
    const uniportApkName = `schmgt-uniport-android-${U_VER}.apk`;

    const releaseFiles = [
        `schmgt-uniport-setup-x64-${U_VER}.exe`,
        `schmgt-uniport-setup-x86-${U_VER}.exe`,
        uniportApkName,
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

    // 1. Sign all Windows installers (.exe & .msi) unless --only-apk, and sign/verify Android APKs
    for (const f of releaseFiles) {
        const fullPath = path.join(DOWNLOADS_DIR, f);
        if (/\.(exe|msi)$/i.test(f)) {
            if (!onlyApk) {
                console.log(`Signing Windows package: ${f}`);
                signWindowsBinary(fullPath, pfxPath, pfxPassword);
            }
        } else if (f === uniportApkName) {
            console.log(`Aligning & signing UniPort APK with v3 key-rotation lineage: ${f}`);
            signUniportApkWithLineage(fullPath, secrets.android?.uniport);
            const certOut = verifyApkSignature(fullPath, { expectLineageCompat: true });
            const subjLine = certOut
                .split(/\r?\n/)
                .find((l) => /Signer #1 certificate DN:/i.test(l));
            console.log(`  ${subjLine ? subjLine.trim() : "APK verified"} (v3 lineage active)`);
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

    // 2. Compute final SHA-256 digests and exact file sizes AFTER signing
    const hashes = {};
    const sizes = {};
    const lines = [];
    for (const f of releaseFiles) {
        const fullPath = path.join(DOWNLOADS_DIR, f);
        const digest = sha256File(fullPath);
        hashes[f] = digest;
        sizes[f] = fs.statSync(fullPath).size;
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
    if (/sizes:\s*\{[\s\S]*?\},/.test(uSrc)) {
        uSrc = uSrc.replace(
            /sizes:\s*\{[\s\S]*?\},/,
            `sizes: {\n        x64: ${sizes[`schmgt-uniport-setup-x64-${U_VER}.exe`]},\n        x86: ${sizes[`schmgt-uniport-setup-x86-${U_VER}.exe`]},\n        android: ${sizes[`schmgt-uniport-android-${U_VER}.apk`]},\n    },`
        );
    }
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

