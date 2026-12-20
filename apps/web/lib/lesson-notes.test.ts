import assert from "node:assert/strict";
import test from "node:test";
import {
    getDefaultTemplateSections,
    normalizeTemplateSections,
} from "./lesson-notes/constants";
import {
    computeNextWorkflowStatus,
    resolveSubmitTargetStatus,
    sanitizeLessonNoteContent,
    validateRequiredSectionsForSubmission,
} from "./lesson-notes/workflow";
import {
    hasMeaningfulHtmlContent,
    sanitizeLessonNoteHtml,
    stripHtmlToPlainText,
} from "./lesson-notes/sanitize";

test("lesson note HTML sanitizer strips XSS scripts, event handlers, and keeps formulas/images", () => {
    const raw = `
        <p onclick="alert(1)">Photosynthesis formula:</p>
        <script>fetch('https://evil.test')</script>
        <span data-formula="6CO_2 + 6H_2O \\rightarrow C_6H_{12}O_6 + 6O_2">formula</span>
        <img src="/api/assets/files/clx123456" onerror="evil()" alt="Chloroplast" />
        <a href="javascript:alert(2)">Bad Link</a>
        <a href="https://nerdc.gov.ng/curriculum">Curriculum</a>
    `;
    const clean = sanitizeLessonNoteHtml(raw);
    assert.equal(clean.includes("<script"), false);
    assert.equal(clean.includes("onclick"), false);
    assert.equal(clean.includes("onerror"), false);
    assert.equal(clean.includes("javascript:"), false);
    assert.equal(clean.includes('data-formula="6CO_2'), true);
    assert.equal(clean.includes('src="/api/assets/files/clx123456"'), true);
    assert.equal(clean.includes('href="https://nerdc.gov.ng/curriculum"'), true);
    assert.equal(hasMeaningfulHtmlContent(clean), true);
    assert.equal(stripHtmlToPlainText(clean).includes("Photosynthesis formula:"), true);
});

test("default Nigerian template uses 5-column presentation table by default and validates required sections", () => {
    const sections = getDefaultTemplateSections(true);
    const tableSec = sections.find((s) => s.key === "presentationTable");
    assert.ok(tableSec);
    assert.equal(tableSec.enabled, true);
    assert.equal(tableSec.required, true);
    assert.equal(tableSec.kind, "presentation_table");

    const separatePres = sections.find((s) => s.key === "lessonPresentation");
    assert.equal(separatePres?.enabled, false);

    const normalized = normalizeTemplateSections([
        { key: "instructionalObjectives", label: "Specific Objectives", enabled: true, required: true, order: 1 },
    ]);
    assert.ok(normalized.length >= sections.length);
    assert.equal(normalized[0]?.label, "Specific Objectives");

    const emptyPayload = sanitizeLessonNoteContent({});
    const missing = validateRequiredSectionsForSubmission(emptyPayload, sections);
    assert.ok(missing.includes("Instructional / Behavioural Objectives"));
    assert.ok(missing.includes("Lesson Presentation Table (5-Column Nigerian Standard)"));

    const fullPayload = sanitizeLessonNoteContent({
        sections: {
            instructionalObjectives: "<p>Students should be able to solve fractions.</p>",
            previousKnowledge: "<p>Whole numbers division.</p>",
            instructionalMaterials: "<p>Fraction chart.</p>",
            introduction: "<p>Teacher shares orange halves.</p>",
            lessonContent: "<p>Proper vs improper fractions.</p>",
            evaluation: "<p>Classify 3/4 and 7/3.</p>",
            summary: "<p>Recap numerator/denominator.</p>",
            assignment: "<p>Exercise 4b Q1-5.</p>",
        },
        presentationRows: [
            {
                id: "step-1",
                step: "Step 1",
                durationMinutes: 10,
                teacherActivity: "<p>Defines proper fraction</p>",
                studentActivity: "<p>Listen and ask questions</p>",
                learningPoints: "<p>Numerator < Denominator</p>",
            },
        ],
    });
    assert.deepEqual(validateRequiredSectionsForSubmission(fullPayload, sections), []);
});

test("approval workflow routes cleanly across DIRECT_TO_ADMIN, HOD_THEN_ADMIN, and HOD_FINAL modes", () => {
    assert.equal(
        resolveSubmitTargetStatus({
            approvalMode: "HOD_THEN_ADMIN",
            subjectHodTeacherId: null,
            authorTeacherId: "t1",
        }),
        "SUBMITTED_ADMIN"
    );

    assert.equal(
        resolveSubmitTargetStatus({
            approvalMode: "HOD_THEN_ADMIN",
            subjectHodTeacherId: "t1",
            authorTeacherId: "t1",
        }),
        "SUBMITTED_ADMIN"
    );

    assert.equal(
        resolveSubmitTargetStatus({
            approvalMode: "HOD_THEN_ADMIN",
            subjectHodTeacherId: "hod-1",
            authorTeacherId: "t1",
        }),
        "SUBMITTED_HOD"
    );

    const step1 = computeNextWorkflowStatus({
        currentStatus: "SUBMITTED_HOD",
        approvalMode: "HOD_THEN_ADMIN",
        action: "APPROVE",
        actorIsHod: true,
        actorIsAdmin: false,
    });
    assert.deepEqual(step1, { ok: true, nextStatus: "SUBMITTED_ADMIN" });

    const finalHod = computeNextWorkflowStatus({
        currentStatus: "SUBMITTED_HOD",
        approvalMode: "HOD_FINAL",
        action: "APPROVE",
        actorIsHod: true,
        actorIsAdmin: false,
    });
    assert.deepEqual(finalHod, { ok: true, nextStatus: "APPROVED" });

    const blocked = computeNextWorkflowStatus({
        currentStatus: "SUBMITTED_ADMIN",
        approvalMode: "HOD_THEN_ADMIN",
        action: "APPROVE",
        actorIsHod: true,
        actorIsAdmin: false,
    });
    assert.equal(blocked.ok, false);
});
