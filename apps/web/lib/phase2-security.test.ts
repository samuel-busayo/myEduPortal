import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
    SAFE_OPTION_SELECT,
    SAFE_QUESTION_FOR_STUDENT_SELECT,
    STUDENT_EXAM_SELECT,
} from "@repo/db";
import {
    ADMIN_ACTION_REQUIRED_SCOPES,
    ADMIN_VIEW_REQUIRED_SCOPES,
    hasAnyAdminScope,
} from "./admin-rbac";

test("STUDENT_EXAM_SELECT omits sensitive biodata PII fields", () => {
    const keys = Object.keys(STUDENT_EXAM_SELECT);
    for (const forbidden of [
        "dateOfBirth",
        "parentName",
        "parentPhone",
        "parentEmail",
        "parentAddress",
        "address",
        "passportPhoto",
    ]) {
        assert.equal(keys.includes(forbidden), false, `Unexpected PII field: ${forbidden}`);
    }
    assert.equal(keys.includes("id"), true);
    assert.equal(keys.includes("schoolId"), true);
    assert.equal(keys.includes("admissionNumber"), true);
});

test("SAFE_OPTION_SELECT and SAFE_QUESTION_FOR_STUDENT_SELECT omit isCorrect", () => {
    assert.equal("isCorrect" in SAFE_OPTION_SELECT, false);
    assert.equal(
        "isCorrect" in SAFE_QUESTION_FOR_STUDENT_SELECT.options.select,
        false
    );
});

test("Render CBT server and student question routes do not ship Option.isCorrect", () => {
    const root = path.resolve(process.cwd(), "../..");
    const webQuestionsRoute = fs.readFileSync(
        path.join(root, "apps/web/app/api/cbt/exams/[id]/questions/route.ts"),
        "utf8"
    );
    const webExamsRoute = fs.readFileSync(
        path.join(root, "apps/web/app/api/cbt/web/exams/route.ts"),
        "utf8"
    );
    const studentAssessmentsRoute = fs.readFileSync(
        path.join(root, "apps/web/app/api/portal/student/assessments/route.ts"),
        "utf8"
    );
    assert.match(webQuestionsRoute, /SAFE_OPTION_SELECT/);
    assert.match(webExamsRoute, /SAFE_QUESTION_FOR_STUDENT_SELECT/);
    assert.match(studentAssessmentsRoute, /SAFE_QUESTION_FOR_STUDENT_SELECT/);
});

test("RBAC scope matrix enforces module isolation for Bursar and Exam Officer", () => {
    const bursar = {
        role: "ADMIN",
        adminPermissionScope: "FINANCE_BILLS",
        adminPermissions: ["FINANCE_BILLS"],
    };

    assert.equal(
        hasAnyAdminScope(bursar, ADMIN_ACTION_REQUIRED_SCOPES.CREATE_BILLS_BATCH!),
        true
    );
    assert.equal(
        hasAnyAdminScope(bursar, ADMIN_ACTION_REQUIRED_SCOPES.UPSERT_STUDENT_HEALTH_RECORD!),
        false
    );
    assert.equal(
        hasAnyAdminScope(bursar, ADMIN_ACTION_REQUIRED_SCOPES.APPROVE_SCORE_SUBMISSION!),
        false
    );
    assert.equal(
        hasAnyAdminScope(bursar, ADMIN_VIEW_REQUIRED_SCOPES.broadsheet!),
        false
    );
});

