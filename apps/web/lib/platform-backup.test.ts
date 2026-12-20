import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { isAuthorizedCronBearer } from "./cron-auth";

test("isAuthorizedCronBearer enforces exact Bearer CRON_SECRET and fails closed", () => {
    const secret = "a1b2c3d4e5f60718293a4b5c6d7e8f90";

    assert.equal(isAuthorizedCronBearer(`Bearer ${secret}`, secret), true);
    assert.equal(isAuthorizedCronBearer(`Bearer ${secret} `, ` ${secret} `), true);

    assert.equal(isAuthorizedCronBearer(null, secret), false);
    assert.equal(isAuthorizedCronBearer(undefined, secret), false);
    assert.equal(isAuthorizedCronBearer("", secret), false);
    assert.equal(isAuthorizedCronBearer(`Bearer ${secret}`, ""), false);
    assert.equal(isAuthorizedCronBearer(`Bearer ${secret}`, undefined), false);
    assert.equal(isAuthorizedCronBearer(secret, secret), false);
    assert.equal(isAuthorizedCronBearer(`Basic ${secret}`, secret), false);
    assert.equal(isAuthorizedCronBearer("Bearer wrong-secret", secret), false);
});

test("Cron backup route and Control Room health-check share platform-backup helper cleanly", () => {
    const root = path.resolve(process.cwd(), "../..");
    const cronRoute = fs.readFileSync(
        path.join(root, "apps/web/app/api/cron/backup/route.ts"),
        "utf8"
    );
    const healthRoute = fs.readFileSync(
        path.join(root, "apps/web/app/api/control-room/health-check/route.ts"),
        "utf8"
    );

    assert.match(cronRoute, /isAuthorizedCronBearer/);
    assert.match(cronRoute, /executeEncryptedPlatformBackup/);
    assert.match(healthRoute, /executeEncryptedPlatformBackup/);
    assert.match(healthRoute, /MANUAL_PLATFORM_BACKUP/);
});

