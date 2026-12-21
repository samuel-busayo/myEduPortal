import test from "node:test";
import assert from "node:assert/strict";
import {
    buildPreservedRecordSummary,
    canActorManagePersonnel,
    evaluateUserAccessState,
} from "./personnel-policy";

test("canActorManagePersonnel blocks self-revocation and non-staff targets", () => {
    const selfRes = canActorManagePersonnel({
        actorUserId: "u1",
        actorRole: "DIRECTOR",
        actorPermissions: ["FULL_ADMIN"],
        isMultiCampusSchool: true,
        targetUserId: "u1",
        targetRole: "TEACHER",
    });
    assert.equal(selfRes.ok, false);
    assert.equal(selfRes.status, 400);

    const studentRes = canActorManagePersonnel({
        actorUserId: "u1",
        actorRole: "DIRECTOR",
        actorPermissions: ["FULL_ADMIN"],
        isMultiCampusSchool: true,
        targetUserId: "u2",
        targetRole: "STUDENT",
    });
    assert.equal(studentRes.ok, false);
    assert.equal(studentRes.status, 403);
});

test("canActorManagePersonnel enforces Campus Admin vs Director governance boundaries", () => {
    // Campus USERS_MANAGE or FULL_ADMIN may terminate/suspend Teachers
    assert.deepEqual(
        canActorManagePersonnel({
            actorUserId: "adm_1",
            actorRole: "ADMIN",
            actorPermissions: ["USERS_MANAGE"],
            isMultiCampusSchool: true,
            targetUserId: "tch_1",
            targetRole: "TEACHER",
        }),
        { ok: true }
    );

    // Bursar / Academics admin cannot terminate Teachers
    const bursarOnTeacher = canActorManagePersonnel({
        actorUserId: "adm_bursar",
        actorRole: "ADMIN",
        actorPermissions: ["FINANCE_BILLS"],
        isMultiCampusSchool: false,
        targetUserId: "tch_1",
        targetRole: "TEACHER",
    });
    assert.equal(bursarOnTeacher.ok, false);
    assert.equal(bursarOnTeacher.status, 403);

    // Multi-campus Campus Admin cannot terminate another Admin — only Director/SuperAdmin can
    const multiCampusCoAdmin = canActorManagePersonnel({
        actorUserId: "adm_1",
        actorRole: "ADMIN",
        actorPermissions: ["FULL_ADMIN"],
        isMultiCampusSchool: true,
        targetUserId: "adm_2",
        targetRole: "ADMIN",
    });
    assert.equal(multiCampusCoAdmin.ok, false);
    assert.equal(multiCampusCoAdmin.status, 403);

    // Director can manage Co-Admin in multi-campus institution
    assert.deepEqual(
        canActorManagePersonnel({
            actorUserId: "dir_1",
            actorRole: "DIRECTOR",
            actorPermissions: ["FULL_ADMIN"],
            isMultiCampusSchool: true,
            targetUserId: "adm_2",
            targetRole: "ADMIN",
        }),
        { ok: true }
    );

    // Standalone single-campus FULL_ADMIN can manage sub-admins, non-FULL_ADMIN cannot
    assert.deepEqual(
        canActorManagePersonnel({
            actorUserId: "adm_1",
            actorRole: "ADMIN",
            actorPermissions: ["FULL_ADMIN"],
            isMultiCampusSchool: false,
            targetUserId: "adm_2",
            targetRole: "ADMIN",
        }),
        { ok: true }
    );
    const partialOnAdmin = canActorManagePersonnel({
        actorUserId: "adm_1",
        actorRole: "ADMIN",
        actorPermissions: ["USERS_MANAGE"],
        isMultiCampusSchool: false,
        targetUserId: "adm_2",
        targetRole: "ADMIN",
    });
    assert.equal(partialOnAdmin.ok, false);
    assert.equal(partialOnAdmin.status, 403);
});

test("buildPreservedRecordSummary disables hard delete whenever any institutional record exists", () => {
    const empty = buildPreservedRecordSummary({});
    assert.equal(empty.totalPreservedRecords, 0);
    assert.equal(empty.canHardDelete, true);

    const withLessonNote = buildPreservedRecordSummary({
        lessonNotesAuthored: 1,
        scoreSubmissions: 3,
        examsCreated: 2,
    });
    assert.equal(withLessonNote.totalPreservedRecords, 6);
    assert.equal(withLessonNote.canHardDelete, false);

    const withVerifiedHod = buildPreservedRecordSummary({
        verifiedTeachingProgress: 1,
    });
    assert.equal(withVerifiedHod.totalPreservedRecords, 1);
    assert.equal(withVerifiedHod.canHardDelete, false);
});

test("evaluateUserAccessState enforces TERMINATED, SUSPENDED auto-lift, and SESSION_REVOKED tokenVersion", () => {
    const terminated = evaluateUserAccessState({
        accessStatus: "TERMINATED",
        revokedReason: "Contract concluded",
        dbTokenVersion: 2,
        claimTokenVersion: 2,
    });
    assert.equal(terminated.ok, false);
    if (!terminated.ok) {
        assert.equal(terminated.status, 401);
        assert.equal(terminated.code, "ACCOUNT_TERMINATED");
        assert.match(terminated.error, /Contract concluded/);
    }

    const now = new Date("2026-12-20T12:00:00Z");
    const activeSuspension = evaluateUserAccessState({
        accessStatus: "SUSPENDED",
        revokedReason: "Pending query",
        suspendedUntil: new Date("2026-12-25T23:59:59Z"),
        dbTokenVersion: 2,
        claimTokenVersion: 2,
        now,
    });
    assert.equal(activeSuspension.ok, false);
    if (!activeSuspension.ok) {
        assert.equal(activeSuspension.status, 401);
        assert.equal(activeSuspension.code, "ACCOUNT_SUSPENDED");
        assert.match(activeSuspension.error, /Pending query/);
    }

    const expiredSuspension = evaluateUserAccessState({
        accessStatus: "SUSPENDED",
        suspendedUntil: new Date("2026-12-19T23:59:59Z"),
        dbTokenVersion: 2,
        claimTokenVersion: 2,
        now,
    });
    assert.deepEqual(expiredSuspension, { ok: true, autoLiftSuspension: true });

    const staleToken = evaluateUserAccessState({
        accessStatus: "ACTIVE",
        dbTokenVersion: 3,
        claimTokenVersion: 2,
        now,
    });
    assert.equal(staleToken.ok, false);
    if (!staleToken.ok) {
        assert.equal(staleToken.status, 401);
        assert.equal(staleToken.code, "SESSION_REVOKED");
    }

    const valid = evaluateUserAccessState({
        accessStatus: "ACTIVE",
        dbTokenVersion: 3,
        claimTokenVersion: 3,
        now,
    });
    assert.deepEqual(valid, { ok: true });
});
