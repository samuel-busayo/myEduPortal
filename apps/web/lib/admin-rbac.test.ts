import test from "node:test";
import assert from "node:assert/strict";
import {
    hasAnyAdminScope,
    inferDefaultAdminPermissions,
    normalizeAdminPermissions,
    resolvePrimaryAdminScope,
} from "./admin-rbac";

test("inferDefaultAdminPermissions assigns least-privilege scopes by role title", () => {
    assert.deepEqual(inferDefaultAdminPermissions("School Bursar"), ["FINANCE_BILLS"]);
    assert.deepEqual(inferDefaultAdminPermissions("Exam Officer"), ["ACADEMICS_EXAMS"]);
    assert.deepEqual(inferDefaultAdminPermissions("School Nurse / Matron"), ["WELFARE_HEALTH"]);
    assert.deepEqual(inferDefaultAdminPermissions("Academic Registrar"), ["USERS_MANAGE"]);
    assert.deepEqual(inferDefaultAdminPermissions("Principal"), ["FULL_ADMIN"]);
});

test("hasAnyAdminScope isolates Bursar from grades, rosters, and welfare", () => {
    const bursar = {
        role: "ADMIN",
        adminPermissionScope: "FINANCE_BILLS",
        adminPermissions: ["FINANCE_BILLS"],
    };

    assert.equal(hasAnyAdminScope(bursar, ["FINANCE_BILLS"]), true);
    assert.equal(hasAnyAdminScope(bursar, ["ACADEMICS_EXAMS"]), false);
    assert.equal(hasAnyAdminScope(bursar, ["WELFARE_HEALTH"]), false);
    assert.equal(hasAnyAdminScope(bursar, ["USERS_MANAGE"]), false);
    assert.equal(hasAnyAdminScope(bursar, ["FULL_ADMIN"]), false);

    const welfare = {
        role: "ADMIN",
        adminPermissionScope: "WELFARE_HEALTH",
        adminPermissions: ["WELFARE_HEALTH"],
    };
    assert.equal(hasAnyAdminScope(welfare, ["WELFARE_HEALTH"]), true);
    assert.equal(hasAnyAdminScope(welfare, ["FINANCE_BILLS"]), false);

    const director = { role: "DIRECTOR" };
    assert.equal(hasAnyAdminScope(director, ["FINANCE_BILLS"]), true);
    assert.equal(hasAnyAdminScope(director, ["WELFARE_HEALTH"]), true);
});

test("normalizeAdminPermissions collapses FULL_ADMIN and computes primary scope", () => {
    assert.deepEqual(
        normalizeAdminPermissions(["finance_bills", "FULL_ADMIN", "invalid"]),
        ["FULL_ADMIN"]
    );
    assert.deepEqual(
        normalizeAdminPermissions(["FINANCE_BILLS", "USERS_MANAGE"]),
        ["FINANCE_BILLS", "USERS_MANAGE"]
    );
    assert.equal(resolvePrimaryAdminScope(["FINANCE_BILLS", "USERS_MANAGE"]), "FINANCE_BILLS");
});

