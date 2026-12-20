import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createMultipartUploader, del, list, put } from "@vercel/blob";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "../..");
const DOWNLOADS_DIR = path.join(REPO_ROOT, "apps/web/public/downloads");

const PART_SIZE_BYTES = 6 * 1024 * 1024; // >= 5 MB Vercel Blob minimum
const MAX_PART_RETRIES = 5;

/**
 * Loads BLOB_READ_WRITE_TOKEN from environment variables or untracked local env files.
 */
function resolveBlobToken() {
    const direct = process.env.BLOB_READ_WRITE_TOKEN?.trim();
    if (direct) return direct;

    const envCandidates = [
        path.join(REPO_ROOT, "apps/web/.env.local"),
        path.join(REPO_ROOT, "apps/web/.env"),
        path.join(REPO_ROOT, ".env.local"),
        path.join(REPO_ROOT, ".env"),
    ];

    for (const envPath of envCandidates) {
        if (!fs.existsSync(envPath)) continue;
        const raw = fs.readFileSync(envPath, "utf8");
        for (const line of raw.split(/\r?\n/)) {
            const trimmed = line.trim();
            if (!trimmed || trimmed.startsWith("#")) continue;
            const match = /^BLOB_READ_WRITE_TOKEN=(.*)$/.exec(trimmed);
            if (!match) continue;
            const val = match[1].trim().replace(/^(['"])(.*)\1$/, "$2");
            if (val) return val;
        }
    }

    throw new Error(
        "Missing BLOB_READ_WRITE_TOKEN. Set it in env or apps/web/.env.local before uploading."
    );
}

/**
 * Resolves the target UniPort release version from CLI args (--version x.y.z) or package.json.
 */
function resolveReleaseVersion() {
    const idx = process.argv.indexOf("--version");
    if (idx !== -1 && process.argv[idx + 1]) {
        return process.argv[idx + 1].trim();
    }
    const pkgPath = path.join(__dirname, "package.json");
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
    return String(pkg.version).trim();
}

/**
 * Uploads a single release artifact to Vercel Blob, using sequential 6 MB multipart chunks
 * with retries for large binaries so slow links never hit single-request timeouts.
 */
async function uploadArtifact({ token, localPath, blobPathname, contentType }) {
    const stat = await fsp.stat(localPath);
    const buffer = await fsp.readFile(localPath);
    const sizeMb = (stat.size / (1024 * 1024)).toFixed(2);
    console.log(`\nUploading ${path.basename(localPath)} (${sizeMb} MiB) -> ${blobPathname}`);

    const commonOpts = {
        access: "public",
        addRandomSuffix: false,
        allowOverwrite: true,
        cacheControlMaxAge: 86400,
        contentType,
        token,
    };

    if (stat.size <= PART_SIZE_BYTES) {
        const result = await put(blobPathname, buffer, commonOpts);
        console.log(`  Uploaded in single request: ${result.url}`);
        return result;
    }

    const uploader = await createMultipartUploader(blobPathname, commonOpts);
    const totalParts = Math.ceil(buffer.byteLength / PART_SIZE_BYTES);
    const parts = [];

    for (let partNumber = 1; partNumber <= totalParts; partNumber++) {
        const start = (partNumber - 1) * PART_SIZE_BYTES;
        const end = Math.min(start + PART_SIZE_BYTES, buffer.byteLength);
        const slice = buffer.subarray(start, end);

        let uploadedPart = null;
        let lastErr = null;
        for (let attempt = 1; attempt <= MAX_PART_RETRIES; attempt++) {
            try {
                uploadedPart = await uploader.uploadPart(partNumber, slice);
                break;
            } catch (err) {
                lastErr = err;
                const backoffMs = Math.min(15000, attempt * 2000);
                console.warn(
                    `  Part ${partNumber}/${totalParts} attempt ${attempt} failed (${err?.message || err}); retrying in ${backoffMs}ms...`
                );
                await new Promise((r) => setTimeout(r, backoffMs));
            }
        }

        if (!uploadedPart) {
            throw lastErr || new Error(`Failed uploading part ${partNumber}/${totalParts}`);
        }

        parts.push(uploadedPart);
        const pct = Math.round((end / buffer.byteLength) * 100);
        console.log(
            `  Part ${partNumber}/${totalParts} uploaded (${(end / (1024 * 1024)).toFixed(2)}/${sizeMb} MiB, ${pct}%)`
        );
    }

    const result = await uploader.complete(parts);
    console.log(`  Completed multipart upload: ${result.url}`);
    return result;
}

async function prunePreviousInstallers({ token, keepPathnames }) {
    const staleUrls = [];
    let reclaimedBytes = 0;
    let cursor;

    do {
        const res = await list({ token, prefix: "releases/uniport/", cursor, limit: 100 });
        for (const blob of res.blobs) {
            if (!/\.(apk|msi|exe)$/i.test(blob.pathname)) continue;
            if (keepPathnames.has(blob.pathname)) continue;
            staleUrls.push(blob.url);
            reclaimedBytes += Number(blob.size || 0);
            console.log(
                `Pruning previous release binary: ${blob.pathname} (${(Number(blob.size || 0) / (1024 * 1024)).toFixed(2)} MiB)`
            );
        }
        cursor = res.hasMore ? res.cursor : undefined;
    } while (cursor);

    if (staleUrls.length > 0) {
        await del(staleUrls, { token });
    }

    return {
        prunedCount: staleUrls.length,
        reclaimedMiB: Number((reclaimedBytes / (1024 * 1024)).toFixed(2)),
    };
}

async function main() {
    const token = resolveBlobToken();
    const version = resolveReleaseVersion();
    const onlyAndroid = process.argv.includes("--only-android");
    const onlyDesktop = process.argv.includes("--only-desktop");
    if (onlyAndroid && onlyDesktop) {
        throw new Error("Pass at most one of --only-android or --only-desktop");
    }

    const allArtifacts = [
        {
            key: "x64",
            file: `schmgt-uniport-setup-x64-${version}.exe`,
            contentType: "application/vnd.microsoft.portable-executable",
        },
        {
            key: "x86",
            file: `schmgt-uniport-setup-x86-${version}.exe`,
            contentType: "application/vnd.microsoft.portable-executable",
        },
        {
            key: "android",
            file: `schmgt-uniport-android-${version}.apk`,
            contentType: "application/vnd.android.package-archive",
        },
    ];

    const artifacts = onlyAndroid
        ? allArtifacts.filter((item) => item.key === "android")
        : onlyDesktop
          ? allArtifacts.filter((item) => item.key !== "android")
          : allArtifacts;

    const manifest = { version, onlyAndroid, onlyDesktop, uploadedAt: new Date().toISOString(), downloads: {} };

    for (const item of artifacts) {
        const localPath = path.join(DOWNLOADS_DIR, item.file);
        if (!fs.existsSync(localPath)) {
            throw new Error(`Installer not found: ${localPath}`);
        }
        const blobPathname = `releases/uniport/${item.file}`;
        const result = await uploadArtifact({
            token,
            localPath,
            blobPathname,
            contentType: item.contentType,
        });
        manifest.downloads[item.key] = {
            url: result.url,
            downloadUrl: result.downloadUrl,
            pathname: result.pathname,
        };
    }

    const keepPathnames = new Set(allArtifacts.map((item) => `releases/uniport/${item.file}`));

    const extraFiles = [
        { file: "SHA256SUMS.txt", contentType: "text/plain; charset=utf-8" },
        { file: "genalpha-codesign.cer", contentType: "application/pkix-cert" },
    ];
    for (const extra of extraFiles) {
        const localExtra = path.join(DOWNLOADS_DIR, extra.file);
        if (fs.existsSync(localExtra)) {
            const extraPath = `releases/uniport/${extra.file}`;
            const uploaded = await uploadArtifact({
                token,
                localPath: localExtra,
                blobPathname: extraPath,
                contentType: extra.contentType,
            });
            manifest[extra.file] = uploaded.url;
        }
    }

    const cleanup = await prunePreviousInstallers({ token, keepPathnames });
    manifest.prunedPreviousReleases = cleanup;

    console.log("\n=== UPLOAD SUMMARY ===");
    console.log(JSON.stringify(manifest, null, 2));
}

main().catch((err) => {
    console.error("Upload failed:", err);
    process.exit(1);
});

